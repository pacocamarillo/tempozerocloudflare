import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions } from "@/db/schema/events";
import { getPublicEvent } from "@/modules/events/crud";
import {
  clip,
  formatBirthInput,
  formatDateTime,
  genderLabel,
  waiverDataFromRegistration,
} from "@/modules/events/waiver-data";
import { isMinorBirthDate } from "@/modules/events/minor";
import { buildWaiverPdf, waiverLines, type WaiverData } from "@/modules/events/waiver-pdf";

export async function GET(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params;
  const event = await getPublicEvent(eventId);
  if (!event) return new Response("No se encontró el evento.", { status: 404 });

  const url = new URL(request.url);
  const many = url.searchParams.get("registrationIds");
  if (many) {
    const lines: string[] = [];
    for (const registrationId of many.split(",").map((id) => id.trim()).filter(Boolean).slice(0, 30)) {
      const data = await waiverDataFromRegistration(eventId, registrationId, event);
      if (!data) continue;
      if (lines.length > 0) lines.push("", "");
      lines.push(...waiverLines(data));
    }
    if (lines.length === 0) return new Response("No se encontró la inscripción.", { status: 404 });
    return pdfResponse(lines);
  }

  const registrationId = url.searchParams.get("registrationId");
  const data = registrationId
    ? await waiverDataFromRegistration(eventId, registrationId, event)
    : await waiverFromQuery(eventId, url.searchParams, event);

  if (!data) return new Response("No se encontró la inscripción.", { status: 404 });
  return pdfResponse(waiverLines(data));
}

type DraftBody = {
  competitionId?: string;
  participants?: Array<{
    firstName?: string;
    lastName?: string;
    email?: string;
    birthDate?: string;
    gender?: string;
    guardianName?: string;
    category?: string;
  }>;
};

export async function POST(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params;
  const event = await getPublicEvent(eventId);
  if (!event) return new Response("No se encontró el evento.", { status: 404 });

  let body: DraftBody;
  try {
    body = (await request.json()) as DraftBody;
  } catch {
    return new Response("Solicitud inválida.", { status: 400 });
  }
  const participants = (body.participants ?? []).slice(0, 30);
  if (participants.length === 0) return new Response("Agrega al menos un participante.", { status: 400 });

  const lines: string[] = [];
  for (const person of participants) {
    const params = new URLSearchParams({
      competitionId: body.competitionId ?? "",
      firstName: person.firstName ?? "",
      lastName: person.lastName ?? "",
      email: person.email ?? "",
      birthDate: person.birthDate ?? "",
      gender: person.gender ?? "",
      guardianName: person.guardianName ?? "",
      category: person.category ?? "",
    });
    if (lines.length > 0) lines.push("", "");
    lines.push(...waiverLines(await waiverFromQuery(eventId, params, event)));
  }
  return pdfResponse(lines);
}

function pdfResponse(lines: string[]): Response {
  const pdf = buildWaiverPdf(lines);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="carta-exoneracion.pdf"',
      "Cache-Control": "no-store",
    },
  });
}

async function waiverFromQuery(
  eventId: string,
  params: URLSearchParams,
  event: { name: string; eventDate: Date; venue: string },
): Promise<WaiverData> {
  const competitionId = clip(params.get("competitionId") ?? "");
  let competitionName = "";
  if (competitionId) {
    const db = getDb();
    const [competition] = await db
      .select()
      .from(competitions)
      .where(and(eq(competitions.id, competitionId), eq(competitions.eventId, eventId)))
      .limit(1);
    competitionName = competition?.name ?? "";
  }

  const birthRaw = clip(params.get("birthDate") ?? "");
  const guardianName = clip(params.get("guardianName") ?? "");
  return {
    eventName: event.name,
    eventDate: formatDateTime(event.eventDate),
    venue: event.venue,
    competitionName,
    firstName: clip(params.get("firstName") ?? ""),
    lastName: clip(params.get("lastName") ?? ""),
    gender: genderLabel(clip(params.get("gender") ?? "")),
    birthDate: formatBirthInput(birthRaw),
    email: clip(params.get("email") ?? ""),
    category: clip(params.get("category") ?? ""),
    issuedAt: formatDateTime(new Date()),
    guardianName,
    minor: isMinorBirthDate(birthRaw),
  };
}
