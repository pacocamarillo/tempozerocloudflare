import { asc, count, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { participantProfiles } from "@/db/schema/participants";
import {
  birthDateToIso,
  parseGenderValue,
  participantNameKey,
} from "@/modules/participants/helpers";
import {
  buildParticipantProfilesExcel,
  parseParticipantWorkbook,
} from "@/modules/participants/excel";
import {
  type ParticipantProfileInput,
  upsertParticipantProfile,
} from "@/modules/participants/profile";

const BATCH_SIZE = 100;

export async function countParticipantProfiles(): Promise<number> {
  const db = getDb();
  const [row] = await db.select({ value: count() }).from(participantProfiles);
  return Number(row?.value ?? 0);
}

export async function listAllParticipantProfiles() {
  const db = getDb();
  const rows = await db
    .select()
    .from(participantProfiles)
    .orderBy(asc(participantProfiles.email), asc(participantProfiles.firstName));
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    birthDate: birthDateToIso(row.birthDate),
    phone: row.phone,
    gender: parseGenderValue(row.gender),
    lastCategory: row.lastCategory,
    meta: row.meta ?? {},
  }));
}

export async function importParticipantProfiles(
  rows: ParticipantProfileInput[],
): Promise<{ imported: number; skipped: number }> {
  const db = getDb();
  let imported = 0;
  let skipped = 0;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const values = [];
    for (const row of chunk) {
      const email = row.email.trim().toLowerCase();
      const firstName = row.firstName.trim();
      const lastName = row.lastName.trim();
      if (!email.includes("@") || !firstName || !lastName) {
        skipped += 1;
        continue;
      }
      const birthDate = row.birthDate?.trim() || null;
      values.push({
        email,
        firstName,
        lastName,
        nameKey: participantNameKey(firstName, lastName),
        birthDate: birthDate ? new Date(`${birthDate}T12:00:00`) : null,
        phone: row.phone?.trim() || null,
        gender: row.gender ?? null,
        lastCategory: row.lastCategory?.trim() || null,
        meta: row.meta ?? {},
        updatedAt: new Date(),
      });
    }
    if (values.length === 0) continue;

    await db
      .insert(participantProfiles)
      .values(values)
      .onConflictDoUpdate({
        target: [participantProfiles.email, participantProfiles.nameKey],
        set: {
          birthDate: sql`coalesce(${participantProfiles.birthDate}, excluded.birth_date)`,
          phone: sql`coalesce(nullif(${participantProfiles.phone}, ''), excluded.phone)`,
          gender: sql`coalesce(nullif(${participantProfiles.gender}, ''), excluded.gender)`,
          lastCategory: sql`coalesce(nullif(${participantProfiles.lastCategory}, ''), excluded.last_category)`,
          meta: sql`${participantProfiles.meta} || excluded.meta`,
          updatedAt: sql`now()`,
        },
      });
    imported += values.length;
  }

  return { imported, skipped };
}

export async function importParticipantProfilesFromExcel(buffer: ArrayBuffer | Buffer) {
  const parsed = parseParticipantWorkbook(buffer);
  if (!parsed.ok) return parsed;
  const result = await importParticipantProfiles(parsed.rows);
  return {
    ok: true as const,
    imported: result.imported,
    skipped: result.skipped + parsed.skipped,
    total: parsed.rows.length,
  };
}

export async function exportParticipantProfilesExcel() {
  const rows = await listAllParticipantProfiles();
  return buildParticipantProfilesExcel(rows);
}

/** Conservado para herramientas CLI puntuales. */
export async function upsertProfilesSequentially(rows: ParticipantProfileInput[]) {
  let imported = 0;
  let skipped = 0;
  for (const row of rows) {
    const result = await upsertParticipantProfile(row);
    if (result) imported += 1;
    else skipped += 1;
  }
  return { imported, skipped };
}
