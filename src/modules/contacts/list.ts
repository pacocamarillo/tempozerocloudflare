import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions, events, registrations } from "@/db/schema/events";
import { participantProfiles } from "@/db/schema/participants";
import {
  birthDateToIso,
  participantNameKey,
  parseGenderValue,
} from "@/modules/participants/helpers";

export type OrganizationContact = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  birthDate: string | null;
  gender: string | null;
  lastCategory: string | null;
  events: Array<{ id: string; name: string }>;
  source: "directory" | "registration" | "both";
};

type MutableContact = OrganizationContact & {
  seen: Set<string>;
  latest: number;
};

export function contactKey(email: string, firstName: string, lastName: string): string {
  return `${email.trim().toLowerCase()}|${participantNameKey(firstName, lastName)}`;
}

/** Une perfiles del directorio con inscripciones (misma persona = correo + nombre). */
export function mergeContacts(
  directory: Array<{
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    birthDate: string | null;
    gender: string | null;
    lastCategory: string | null;
  }>,
  registrationRows: Array<{
    email: string;
    firstName: string;
    lastName: string;
    createdAt: Date;
    eventId: string;
    eventName: string;
  }>,
): OrganizationContact[] {
  const byKey = new Map<string, MutableContact>();

  for (const row of directory) {
    const email = row.email.trim().toLowerCase();
    const key = contactKey(email, row.firstName, row.lastName);
    byKey.set(key, {
      id: row.id,
      email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      birthDate: row.birthDate,
      gender: row.gender,
      lastCategory: row.lastCategory,
      events: [],
      source: "directory",
      seen: new Set(),
      latest: 0,
    });
  }

  for (const row of registrationRows) {
    const email = row.email.trim().toLowerCase();
    const key = contactKey(email, row.firstName, row.lastName);
    const current = byKey.get(key) ?? {
      id: `reg:${key}`,
      email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: null,
      birthDate: null,
      gender: null,
      lastCategory: null,
      events: [],
      source: "registration" as const,
      seen: new Set<string>(),
      latest: 0,
    };

    const created = row.createdAt.getTime();
    if (created >= current.latest) {
      current.latest = created;
      // Preferir nombres del registro más reciente si solo venía de inscripción.
      if (current.source === "registration") {
        current.firstName = row.firstName;
        current.lastName = row.lastName;
        current.email = email;
      }
    }
    if (current.source === "directory") current.source = "both";
    if (!current.seen.has(row.eventId)) {
      current.seen.add(row.eventId);
      current.events.push({ id: row.eventId, name: row.eventName });
    }
    byKey.set(key, current);
  }

  return [...byKey.values()].map(({ seen: _seen, latest: _latest, ...contact }) => ({
    ...contact,
    events: contact.events.sort((a, b) => a.name.localeCompare(b.name, "es")),
  }));
}

export function filterOrganizationContacts(
  contacts: OrganizationContact[],
  filters: { q?: string; eventId?: string } = {},
): OrganizationContact[] {
  const q = filters.q?.trim().toLowerCase() ?? "";
  const eventId = filters.eventId && filters.eventId !== "all" ? filters.eventId : "";

  return contacts
    .filter((contact) => {
      if (eventId && !contact.events.some((event) => event.id === eventId)) return false;
      if (!q) return true;
      const name = `${contact.firstName} ${contact.lastName}`.toLowerCase();
      const phone = (contact.phone ?? "").toLowerCase();
      return name.includes(q) || contact.email.includes(q) || phone.includes(q);
    })
    .sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName, "es") || a.firstName.localeCompare(b.firstName, "es"),
    );
}

export async function listOrganizationContacts(
  organizationId: string,
  filters: { q?: string; eventId?: string } = {},
): Promise<OrganizationContact[]> {
  const db = getDb();
  const [directory, registrationRows] = await Promise.all([
    db.select().from(participantProfiles),
    db
      .select({
        email: registrations.email,
        firstName: registrations.firstName,
        lastName: registrations.lastName,
        createdAt: registrations.createdAt,
        eventId: events.id,
        eventName: events.name,
      })
      .from(registrations)
      .innerJoin(competitions, eq(competitions.id, registrations.competitionId))
      .innerJoin(events, eq(events.id, competitions.eventId))
      .where(and(eq(events.organizationId, organizationId), ne(registrations.status, "cancelled"))),
  ]);

  const merged = mergeContacts(
    directory.map((row) => ({
      id: row.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      birthDate: birthDateToIso(row.birthDate),
      gender: parseGenderValue(row.gender),
      lastCategory: row.lastCategory,
    })),
    registrationRows,
  );

  return filterOrganizationContacts(merged, filters);
}
