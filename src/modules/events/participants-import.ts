import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions, events } from "@/db/schema/events";
import { isCategoryFormField } from "@/modules/events/category-eligibility";
import { fieldsForCompetition, listFormFields } from "@/modules/events/form";
import { createManualRegistration } from "@/modules/events/register";
import type { ParticipantGender } from "@/modules/events/types";
import { parseParticipantWorkbook } from "@/modules/participants/excel";

function normalizeName(value: string) {
  return value.trim().toLowerCase();
}

export function matchCompetitionByDistance<T extends { id: string; name: string }>(
  rows: T[],
  distance: string | null | undefined,
): T | null {
  if (rows.length === 1) return rows[0] ?? null;
  const needle = normalizeName(distance ?? "");
  if (!needle) return null;
  return (
    rows.find((row) => normalizeName(row.name) === needle) ??
    rows.find((row) => normalizeName(row.name).includes(needle) || needle.includes(normalizeName(row.name))) ??
    null
  );
}

/** Carga masiva al evento. Ignora el folio del Excel y asigna el consecutivo. */
export async function importRegistrationsToEvent(
  eventId: string,
  organizationId: string,
  buffer: Buffer,
): Promise<{ ok: true; imported: number; skipped: number } | { ok: false; message: string }> {
  const parsed = parseParticipantWorkbook(buffer);
  if (!parsed.ok) return parsed;

  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event || event.organizationId !== organizationId) {
    return { ok: false, message: "No se encontró el evento." };
  }
  const competitionRows = await db.select().from(competitions).where(eq(competitions.eventId, eventId));
  if (competitionRows.length === 0) {
    return { ok: false, message: "El evento no tiene competencias." };
  }
  const formFields = await listFormFields(eventId);

  let imported = 0;
  let skipped = parsed.skipped;
  for (const row of parsed.rows) {
    const competition = matchCompetitionByDistance(competitionRows, row.meta?.distance ?? null);
    if (!competition || !row.gender || !row.birthDate) {
      skipped += 1;
      continue;
    }
    const categoryFields = fieldsForCompetition(formFields, competition.id).filter((field) =>
      isCategoryFormField(field),
    );
    const wanted = (row.lastCategory ?? "").trim().toLowerCase();
    const match = categoryFields
      .flatMap((field) => field.options.map((option) => ({ fieldId: field.id, option })))
      .find((item) => item.option.trim().toLowerCase() === wanted);
    const result = await createManualRegistration({
      eventId,
      organizationId,
      competitionId: competition.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      birthDate: row.birthDate,
      gender: row.gender as ParticipantGender,
      categoryFieldId: match?.fieldId,
      categoryValue: match?.option,
    });
    if (!result.ok) {
      skipped += 1;
      continue;
    }
    imported += 1;
  }

  if (imported === 0) {
    return {
      ok: false,
      message: "No se importó ningún participante. Revisa correo, nombre, nacimiento, género y que Distance coincida con una competencia.",
    };
  }
  return { ok: true, imported, skipped };
}
