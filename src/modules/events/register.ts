import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions, events, registrations } from "@/db/schema/events";
import { persistRegistrationAddOns } from "@/modules/events/add-ons";
import { assignBib } from "@/modules/events/bib";
import { capacityAvailable, countActiveRegistrations } from "@/modules/events/capacity";
import { registrationIsOpen } from "@/modules/events/crud";
import { GENDER_ANSWER_KEY, parseGender } from "@/modules/events/category-eligibility";
import { sendRegistrationConfirmationEmail } from "@/modules/events/confirmation-email";
import { fieldsForCompetition, listFormFields, validateCustomAnswers } from "@/modules/events/form";
import { APPAREL_ANSWER_KEY } from "@/modules/events/included-items";
import type { ActionResult, DocumentType, ParticipantGender, ParticipantInput } from "@/modules/events/types";
import { GUARDIAN_ANSWER_KEY, isMinorBirthDate } from "@/modules/events/minor";
import { waiverDataFromRegistration } from "@/modules/events/waiver-data";
import { validateRegistrationPhotoKey } from "@/lib/r2";
import { isCategoryFieldLabel, isPhoneFieldLabel } from "@/modules/participants/helpers";
import { upsertParticipantProfile } from "@/modules/participants/profile";

const DOCUMENT_TYPES: DocumentType[] = ["ine", "curp", "rfc", "other"];

type ParsedParticipant = {
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: ParticipantGender;
  documentType: DocumentType;
  documentNumber: string;
  answers: Record<string, unknown>;
  photoKey: string | null;
};

export function parseParticipant(raw: ParticipantInput): ActionResult<ParsedParticipant> {
  const email = raw.email.trim().toLowerCase();
  const firstName = raw.firstName.trim();
  const lastName = raw.lastName.trim();
  const documentNumber = (raw.documentNumber ?? "").trim();
  const documentType: DocumentType =
    raw.documentType && DOCUMENT_TYPES.includes(raw.documentType) ? raw.documentType : "other";
  const birthDate = raw.birthDate;
  const gender = parseGender(raw.gender) as ParticipantGender | null;
  const photoKeyRaw = raw.photoKey?.trim() || null;

  if (!email || !email.includes("@")) return { ok: false, message: "El correo no es válido." };
  if (!firstName) return { ok: false, message: "Falta el nombre." };
  if (!lastName) return { ok: false, message: "Falta el apellido." };
  if (!gender) return { ok: false, message: "Selecciona el género." };
  const birth = new Date(`${birthDate}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return { ok: false, message: "La fecha de nacimiento no es válida." };
  if (photoKeyRaw && !validateRegistrationPhotoKey(photoKeyRaw)) {
    return { ok: false, message: "La foto subida no es válida. Vuelve a cargarla." };
  }

  const answers = { ...(raw.answers ?? {}) };
  const guardianName = String(answers[GUARDIAN_ANSWER_KEY] ?? "").trim();
  if (guardianName) answers[GUARDIAN_ANSWER_KEY] = guardianName;
  else delete answers[GUARDIAN_ANSWER_KEY];
  if (isMinorBirthDate(birthDate) && !guardianName) {
    return {
      ok: false,
      message: "El participante es menor de edad. Indica el nombre del padre o tutor.",
    };
  }

  return {
    ok: true,
    email,
    firstName,
    lastName,
    birthDate,
    gender,
    documentType,
    documentNumber,
    answers,
    photoKey: photoKeyRaw,
  };
}

export type RegisterInput = {
  eventId: string;
  competitionId: string;
  participant: ParticipantInput;
  acceptedTerms: boolean;
  acceptedWaiver: boolean;
  addOnSelections?: Array<{ addOnId: string; option?: string }>;
  teamId?: string | null;
};

export async function registerParticipant(
  input: RegisterInput,
): Promise<ActionResult<{ registrationId: string; status: string; bib: string | null }>> {
  if (!input.acceptedTerms || !input.acceptedWaiver) {
    return { ok: false, message: "Debes aceptar los términos y la renuncia de responsabilidad." };
  }

  const participant = parseParticipant(input.participant);
  if (!participant.ok) return participant;

  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, input.eventId)).limit(1);
  if (!event) return { ok: false, message: "No se encontró el evento." };
  if (!registrationIsOpen(event)) {
    return { ok: false, message: "La inscripción de este evento está cerrada." };
  }

  const answersCheck = await validateCustomAnswers({
    eventId: input.eventId,
    competitionId: input.competitionId,
    answers: participant.answers ?? {},
    gender: participant.gender,
    birthDate: participant.birthDate,
    eventDate: event.eventDate,
  });
  if (!answersCheck.ok) return answersCheck;
  const answersWithGender: Record<string, unknown> = {
    ...answersCheck.answers,
    [GENDER_ANSWER_KEY]: participant.gender,
  };
  const apparelAnswer = participant.answers?.[APPAREL_ANSWER_KEY];
  if (apparelAnswer && typeof apparelAnswer === "object") {
    answersWithGender[APPAREL_ANSWER_KEY] = apparelAnswer;
  }
  const guardianName = participant.answers?.[GUARDIAN_ANSWER_KEY];
  if (typeof guardianName === "string" && guardianName.trim()) {
    answersWithGender[GUARDIAN_ANSWER_KEY] = guardianName.trim();
  }

  try {
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select id from "competition" where id = ${input.competitionId} for update`);

      const [competition] = await tx
        .select()
        .from(competitions)
        .where(and(eq(competitions.id, input.competitionId), eq(competitions.eventId, input.eventId)))
        .limit(1);
      if (!competition) throw new Error("NO_COMPETITION");

      const used = await countActiveRegistrations(tx, competition.id);
      if (!capacityAvailable(competition.capacity, used)) {
        throw new Error("FULL");
      }

      const [duplicate] = await tx
        .select({ id: registrations.id })
        .from(registrations)
        .where(
          and(
            eq(registrations.competitionId, competition.id),
            eq(registrations.email, participant.email),
            ne(registrations.status, "cancelled"),
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new Error("DUPLICATE");
      }

      const status = event.isFree || competition.priceCents === 0 ? "confirmed" : "pending_payment";
      const now = new Date();
      const [row] = await tx
        .insert(registrations)
        .values({
          competitionId: competition.id,
          teamId: input.teamId ?? null,
          email: participant.email,
          firstName: participant.firstName,
          lastName: participant.lastName,
          birthDate: new Date(`${participant.birthDate}T12:00:00`),
          documentType: participant.documentType,
          documentNumber: participant.documentNumber,
          status,
          origin: "public",
          photoKey: participant.photoKey,
          answers: answersWithGender,
          acceptedTermsAt: now,
          acceptedWaiverAt: now,
        })
        .returning({ id: registrations.id, status: registrations.status });

      if (!row) throw new Error("INSERT_FAILED");
      return { registrationId: row.id, status: row.status, competition };
    });

    const addOnsResult = await persistRegistrationAddOns({
      registrationId: created.registrationId,
      competitionId: input.competitionId,
      eventId: input.eventId,
      selections: input.addOnSelections ?? [],
    });
    if (!addOnsResult.ok) {
      await db
        .update(registrations)
        .set({ status: "cancelled" })
        .where(eq(registrations.id, created.registrationId));
      return addOnsResult;
    }

    let bib: string | null = null;
    if (created.status === "confirmed" && event.autoAssignBib) {
      const assigned = await assignBib(created.registrationId);
      if (assigned.ok) bib = assigned.bib;
    }

    try {
      const waiver = await waiverDataFromRegistration(input.eventId, created.registrationId, event);
      if (waiver) {
        await sendRegistrationConfirmationEmail({
          to: participant.email,
          eventId: input.eventId,
          registrationId: created.registrationId,
          status: created.status,
          bib,
          waiver,
          photoKey: participant.photoKey,
        });
      }
    } catch (mailError) {
      console.error("No se pudo enviar el correo de confirmación de inscripción.", mailError);
    }

    try {
      const fields = fieldsForCompetition(await listFormFields(input.eventId), input.competitionId);
      let phone: string | null = null;
      let lastCategory: string | null = null;
      for (const field of fields) {
        const raw = answersWithGender[field.id];
        if (raw == null || raw === "") continue;
        if (!phone && isPhoneFieldLabel(field.label)) phone = String(raw);
        if (!lastCategory && isCategoryFieldLabel(field.label)) lastCategory = String(raw);
      }
      await upsertParticipantProfile({
        email: participant.email,
        firstName: participant.firstName,
        lastName: participant.lastName,
        birthDate: participant.birthDate,
        gender: participant.gender,
        phone,
        lastCategory,
      });
    } catch (profileError) {
      console.error("No se pudo actualizar el directorio de participantes.", profileError);
    }

    return { ok: true, registrationId: created.registrationId, status: created.status, bib };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "FULL") return { ok: false, message: "Esta competencia ya no tiene cupo." };
    if (message === "NO_COMPETITION") return { ok: false, message: "No se encontró la competencia." };
    if (message === "DUPLICATE") {
      return {
        ok: false,
        message: "Ya tienes una inscripción activa en esta competencia con ese correo. No puedes registrar y pagar de nuevo.",
      };
    }
    return { ok: false, message: "No se pudo consultar el cupo. Intenta de nuevo." };
  }
}

/** Carga manual: queda pagada y recibe el folio consecutivo (el usuario no lo elige). */
export async function createManualRegistration(input: {
  eventId: string;
  organizationId: string;
  competitionId: string;
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: ParticipantGender;
  categoryFieldId?: string;
  categoryValue?: string;
}): Promise<ActionResult<{ registrationId: string; bib: string | null }>> {
  const participant = parseParticipant({
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    birthDate: input.birthDate,
    gender: input.gender,
    documentType: "other",
    documentNumber: "",
    answers: {},
  });
  if (!participant.ok) return participant;

  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, input.eventId)).limit(1);
  if (!event || event.organizationId !== input.organizationId) {
    return { ok: false, message: "No se encontró el evento." };
  }
  const [competition] = await db
    .select()
    .from(competitions)
    .where(and(eq(competitions.id, input.competitionId), eq(competitions.eventId, input.eventId)))
    .limit(1);
  if (!competition) return { ok: false, message: "No se encontró la competencia." };

  const answers: Record<string, unknown> = { [GENDER_ANSWER_KEY]: participant.gender };
  if (input.categoryFieldId && input.categoryValue?.trim()) {
    const fields = fieldsForCompetition(await listFormFields(input.eventId), input.competitionId);
    const field = fields.find((item) => item.id === input.categoryFieldId);
    if (!field) return { ok: false, message: "La categoría no corresponde a esta competencia." };
    if (field.options.length > 0 && !field.options.includes(input.categoryValue)) {
      return { ok: false, message: "La categoría elegida no está disponible." };
    }
    answers[field.id] = input.categoryValue.trim();
  }

  try {
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select id from "competition" where id = ${competition.id} for update`);
      const [duplicate] = await tx
        .select({ id: registrations.id })
        .from(registrations)
        .where(
          and(
            eq(registrations.competitionId, competition.id),
            eq(registrations.email, participant.email),
            ne(registrations.status, "cancelled"),
          ),
        )
        .limit(1);
      if (duplicate) throw new Error("DUPLICATE");
      const used = await countActiveRegistrations(tx, competition.id);
      if (!capacityAvailable(competition.capacity, used)) throw new Error("FULL");
      const [row] = await tx
        .insert(registrations)
        .values({
          competitionId: competition.id,
          email: participant.email,
          firstName: participant.firstName,
          lastName: participant.lastName,
          birthDate: new Date(`${participant.birthDate}T12:00:00`),
          documentType: "other",
          documentNumber: "",
          status: "confirmed",
          origin: "manual",
          answers,
          acceptedTermsAt: new Date(),
          acceptedWaiverAt: new Date(),
        })
        .returning({ id: registrations.id });
      if (!row) throw new Error("INSERT_FAILED");
      return row;
    });

    const assigned = await assignBib(created.id, { force: true });
    return { ok: true, registrationId: created.id, bib: assigned.ok ? assigned.bib : null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "DUPLICATE") {
      return { ok: false, message: "Ese correo ya tiene una inscripción activa en la competencia." };
    }
    if (message === "FULL") return { ok: false, message: "Esta competencia ya no tiene cupo." };
    return { ok: false, message: "No se pudo guardar el participante." };
  }
}

export async function listEventRegistrations(eventId: string, organizationId: string) {
  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event || event.organizationId !== organizationId) return [];

  const comps = await db.select().from(competitions).where(eq(competitions.eventId, eventId));
  if (comps.length === 0) return [];
  const byId = new Map(comps.map((c) => [c.id, c]));

  const rows = await db
    .select()
    .from(registrations)
    .where(and(inArray(registrations.competitionId, comps.map((c) => c.id)), ne(registrations.status, "cancelled")));

  return rows.map((row) => ({
    ...row,
    competitionName: byId.get(row.competitionId)?.name ?? "",
    gender: parseGender(row.answers?.[GENDER_ANSWER_KEY]) as ParticipantGender | null,
  }));
}

export async function getEventRegistration(
  eventId: string,
  organizationId: string,
  registrationId: string,
) {
  const rows = await listEventRegistrations(eventId, organizationId);
  return rows.find((row) => row.id === registrationId) ?? null;
}

export type AdminRegistrationUpdate = {
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: ParticipantGender;
  documentType: DocumentType;
  documentNumber: string;
  competitionId: string;
  answers: Record<string, unknown>;
  status?: "pending_payment" | "confirmed" | "cancelled";
};

/** Actualiza una inscripción desde el panel; el organizador puede corregir categoría y datos. */
export async function updateEventRegistration(
  eventId: string,
  organizationId: string,
  registrationId: string,
  input: AdminRegistrationUpdate,
): Promise<ActionResult> {
  const participant = parseParticipant({
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    birthDate: input.birthDate,
    gender: input.gender,
    documentType: input.documentType,
    documentNumber: input.documentNumber,
    answers: input.answers,
  });
  if (!participant.ok) return participant;

  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event || event.organizationId !== organizationId) {
    return { ok: false, message: "No se encontró el evento." };
  }

  const existing = await getEventRegistration(eventId, organizationId, registrationId);
  if (!existing) return { ok: false, message: "No se encontró la inscripción." };

  const [competition] = await db
    .select()
    .from(competitions)
    .where(and(eq(competitions.id, input.competitionId), eq(competitions.eventId, eventId)))
    .limit(1);
  if (!competition) return { ok: false, message: "No se encontró la competencia." };

  if (input.competitionId !== existing.competitionId) {
    const used = await countActiveRegistrations(db, input.competitionId);
    if (!capacityAvailable(competition.capacity, used)) {
      return { ok: false, message: "Esta competencia ya no tiene cupo." };
    }
  }

  const fields = fieldsForCompetition(await listFormFields(eventId), input.competitionId);
  const cleanedAnswers: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.fieldType === "heading") continue;
    const raw = input.answers[field.id];
    const empty =
      raw == null ||
      (typeof raw === "string" && raw.trim() === "") ||
      (Array.isArray(raw) && raw.length === 0);
    if (field.required && empty) {
      return { ok: false, message: `Falta completar: ${field.label}.` };
    }
    if (empty) continue;
    if (field.fieldType === "number") {
      const number = Number(raw);
      if (Number.isNaN(number)) return { ok: false, message: `${field.label} debe ser un número.` };
      cleanedAnswers[field.id] = number;
    } else if (field.fieldType === "select" || field.fieldType === "radio") {
      const value = String(raw);
      if (field.options.length > 0 && !field.options.includes(value)) {
        return { ok: false, message: `Opción no válida en ${field.label}.` };
      }
      cleanedAnswers[field.id] = value;
    } else {
      cleanedAnswers[field.id] = String(raw).trim();
    }
  }

  const status = input.status ?? existing.status;
  if (status !== "pending_payment" && status !== "confirmed" && status !== "cancelled") {
    return { ok: false, message: "Estado de inscripción no válido." };
  }

  await db
    .update(registrations)
    .set({
      competitionId: input.competitionId,
      email: participant.email,
      firstName: participant.firstName,
      lastName: participant.lastName,
      birthDate: new Date(`${participant.birthDate}T12:00:00`),
      documentType: participant.documentType,
      documentNumber: participant.documentNumber,
      status,
      answers: {
        ...cleanedAnswers,
        [GENDER_ANSWER_KEY]: participant.gender,
      },
    })
    .where(eq(registrations.id, registrationId));

  return { ok: true };
}

/** Reenvía el correo de confirmación (con QR) a la inscripción actual. */
export async function resendRegistrationConfirmation(
  eventId: string,
  organizationId: string,
  registrationId: string,
): Promise<ActionResult> {
  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event || event.organizationId !== organizationId) {
    return { ok: false, message: "No se encontró el evento." };
  }

  const existing = await getEventRegistration(eventId, organizationId, registrationId);
  if (!existing) return { ok: false, message: "No se encontró la inscripción." };
  if (!existing.email?.includes("@")) {
    return { ok: false, message: "La inscripción no tiene un correo válido." };
  }

  const waiver = await waiverDataFromRegistration(eventId, registrationId, event);
  if (!waiver) {
    return { ok: false, message: "No se pudo armar la confirmación para este participante." };
  }

  try {
    await sendRegistrationConfirmationEmail({
      to: existing.email,
      eventId,
      registrationId,
      status: existing.status,
      bib: existing.bib,
      waiver,
      photoKey: existing.photoKey,
    });
  } catch (mailError) {
    console.error("No se pudo reenviar el correo de confirmación.", mailError);
    return { ok: false, message: "No se pudo enviar el correo. Revisa la configuración de correo." };
  }

  return { ok: true };
}

/** Exportado para pruebas de cupo sin UI. */
export async function tryReserveSlot(
  competitionId: string,
): Promise<{ ok: true; used: number } | { ok: false; reason: "full" | "missing" }> {
  const db = getDb();
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select id from "competition" where id = ${competitionId} for update`);
      const [competition] = await tx
        .select()
        .from(competitions)
        .where(eq(competitions.id, competitionId))
        .limit(1);
      if (!competition) return { ok: false as const, reason: "missing" as const };
      const used = await countActiveRegistrations(tx, competitionId);
      if (!capacityAvailable(competition.capacity, used)) {
        return { ok: false as const, reason: "full" as const };
      }
      return { ok: true as const, used };
    });
  } catch {
    return { ok: false, reason: "missing" };
  }
}

export { listFormFields };
