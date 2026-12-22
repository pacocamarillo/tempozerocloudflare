import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  participantProfiles,
  type ParticipantProfileMeta,
} from "@/db/schema/participants";
import { normalizeEmail } from "@/modules/access/tokens";
import type { ParticipantGender } from "@/modules/events/types";
import {
  birthDateToIso,
  fillMissingProfileFields,
  normalizePersonName,
  parseGenderValue,
  participantNameKey,
} from "@/modules/participants/helpers";

export type ParticipantProfileInput = {
  email: string;
  firstName: string;
  lastName: string;
  birthDate?: string | null;
  phone?: string | null;
  gender?: ParticipantGender | null;
  lastCategory?: string | null;
  meta?: ParticipantProfileMeta | null;
};

export type ParticipantProfileView = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  phone: string | null;
  gender: ParticipantGender | null;
  lastCategory: string | null;
  meta: ParticipantProfileMeta;
};

function toView(row: typeof participantProfiles.$inferSelect): ParticipantProfileView {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    birthDate: birthDateToIso(row.birthDate),
    phone: row.phone,
    gender: parseGenderValue(row.gender),
    lastCategory: row.lastCategory,
    meta: row.meta ?? {},
  };
}

function mergeMeta(
  existing: ParticipantProfileMeta | null | undefined,
  incoming: ParticipantProfileMeta | null | undefined,
): ParticipantProfileMeta {
  const next: ParticipantProfileMeta = { ...(existing ?? {}) };
  if (!incoming) return next;
  for (const [key, value] of Object.entries(incoming) as Array<
    [keyof ParticipantProfileMeta, string | null | undefined]
  >) {
    const current = next[key];
    const currentEmpty = current == null || String(current).trim() === "";
    const incomingEmpty = value == null || String(value).trim() === "";
    if (currentEmpty && !incomingEmpty) next[key] = value;
  }
  return next;
}

export async function listProfilesByEmail(email: string): Promise<ParticipantProfileView[]> {
  const normalized = normalizeEmail(email);
  if (!normalized.includes("@")) return [];
  const db = getDb();
  const rows = await db
    .select()
    .from(participantProfiles)
    .where(eq(participantProfiles.email, normalized))
    .orderBy(asc(participantProfiles.firstName), asc(participantProfiles.lastName));
  return rows.map(toView);
}

export async function upsertParticipantProfile(input: ParticipantProfileInput): Promise<ParticipantProfileView | null> {
  const email = normalizeEmail(input.email);
  const firstName = normalizePersonName(input.firstName);
  const lastName = normalizePersonName(input.lastName);
  if (!email.includes("@") || !firstName || !lastName) return null;

  const nameKey = participantNameKey(firstName, lastName);
  const birthDate = birthDateToIso(input.birthDate ?? null);
  const phone = input.phone?.trim() || null;
  const gender = input.gender ?? null;
  const lastCategory = input.lastCategory?.trim() || null;
  const meta = input.meta ?? null;
  const db = getDb();

  const [existing] = await db
    .select()
    .from(participantProfiles)
    .where(and(eq(participantProfiles.email, email), eq(participantProfiles.nameKey, nameKey)))
    .limit(1);

  if (!existing) {
    const [created] = await db
      .insert(participantProfiles)
      .values({
        email,
        firstName,
        lastName,
        nameKey,
        birthDate: birthDate ? new Date(`${birthDate}T12:00:00`) : null,
        phone,
        gender,
        lastCategory,
        meta: meta ?? {},
      })
      .returning();
    return created ? toView(created) : null;
  }

  const filled = fillMissingProfileFields(
    {
      firstName: existing.firstName,
      lastName: existing.lastName,
      birthDate: birthDateToIso(existing.birthDate),
      phone: existing.phone,
      gender: parseGenderValue(existing.gender),
      lastCategory: existing.lastCategory,
    },
    {
      firstName,
      lastName,
      birthDate,
      phone,
      gender,
      lastCategory,
    },
    ["firstName", "lastName", "birthDate", "phone", "gender", "lastCategory"],
  );
  const nextMeta = mergeMeta(existing.meta, meta);
  const metaChanged = JSON.stringify(nextMeta) !== JSON.stringify(existing.meta ?? {});

  if (!filled.changed && !metaChanged) return toView(existing);

  const [updated] = await db
    .update(participantProfiles)
    .set({
      firstName: filled.next.firstName,
      lastName: filled.next.lastName,
      birthDate: filled.next.birthDate ? new Date(`${filled.next.birthDate}T12:00:00`) : null,
      phone: filled.next.phone,
      gender: filled.next.gender,
      lastCategory: filled.next.lastCategory,
      meta: nextMeta,
      updatedAt: new Date(),
    })
    .where(eq(participantProfiles.id, existing.id))
    .returning();

  return updated ? toView(updated) : toView(existing);
}

export async function updateParticipantProfile(
  profileId: string,
  input: {
    email: string;
    firstName: string;
    lastName: string;
    birthDate?: string | null;
    phone?: string | null;
    gender?: ParticipantGender | null;
    lastCategory?: string | null;
  },
): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = normalizeEmail(input.email);
  const firstName = normalizePersonName(input.firstName);
  const lastName = normalizePersonName(input.lastName);
  if (!email.includes("@") || !firstName || !lastName) {
    return { ok: false, message: "Correo, nombre y apellido son obligatorios." };
  }
  const birthDate = birthDateToIso(input.birthDate ?? null);
  const db = getDb();
  const [existing] = await db
    .select()
    .from(participantProfiles)
    .where(eq(participantProfiles.id, profileId))
    .limit(1);
  if (!existing) return { ok: false, message: "No se encontró el contacto." };

  await db
    .update(participantProfiles)
    .set({
      email,
      firstName,
      lastName,
      nameKey: participantNameKey(firstName, lastName),
      birthDate: birthDate ? new Date(`${birthDate}T12:00:00`) : null,
      phone: input.phone?.trim() || null,
      gender: input.gender ?? null,
      lastCategory: input.lastCategory?.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(participantProfiles.id, profileId));

  return { ok: true };
}

export async function deleteParticipantProfiles(
  profileIds: string[],
): Promise<{ ok: true; deleted: number } | { ok: false; message: string }> {
  const ids = [...new Set(profileIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return { ok: false, message: "Selecciona al menos un contacto del directorio." };
  if (ids.some((id) => id.startsWith("reg:"))) {
    return {
      ok: false,
      message: "Solo se pueden eliminar contactos del directorio (no filas solo de inscripción).",
    };
  }
  const db = getDb();
  const deleted = await db
    .delete(participantProfiles)
    .where(inArray(participantProfiles.id, ids))
    .returning({ id: participantProfiles.id });
  return { ok: true, deleted: deleted.length };
}

export {
  fillMissingProfileFields,
  inferGenderFromCategory,
  isCategoryFieldLabel,
  isPhoneFieldLabel,
  normalizePersonName,
  participantNameKey,
} from "@/modules/participants/helpers";
