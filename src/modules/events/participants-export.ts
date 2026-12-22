import { inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { teams } from "@/db/schema/events";
import { resolveRegistrationFileUrl } from "@/lib/r2";
import { GENDER_ANSWER_KEY, isCategoryFormField, parseGender } from "@/modules/events/category-eligibility";
import { listFormFields } from "@/modules/events/form";
import { APPAREL_ANSWER_KEY } from "@/modules/events/included-items";
import { listEventRegistrations } from "@/modules/events/register";
import { TEMPOZERO_HEADERS } from "@/modules/participants/excel";
import { isPhoneFieldLabel } from "@/modules/participants/helpers";

function genderExport(value: unknown) {
  const gender = parseGender(value);
  if (gender === "male") return "Male";
  if (gender === "female") return "Female";
  return "";
}

function toDateCell(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function xmlEscape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function cellXml(value: string) {
  return `<Cell><Data ss:Type="String">${xmlEscape(value)}</Data></Cell>`;
}

function answerByLabel(
  answers: Record<string, unknown>,
  fields: Array<{ id: string; label: string; fieldType: string }>,
  matcher: (label: string) => boolean,
): string {
  const field = fields.find((item) => matcher(item.label));
  if (!field) return "";
  return String(answers[field.id] ?? "");
}

function categoryAnswer(
  answers: Record<string, unknown>,
  fields: Array<{ id: string; label: string; options: string[] }>,
): string {
  const field = fields.find((item) => isCategoryFormField(item));
  if (!field) return "";
  return String(answers[field.id] ?? "");
}

function paymentProofKey(
  answers: Record<string, unknown>,
  fields: Array<{ id: string; label: string; fieldType: string; section?: string | null }>,
): string {
  const paymentFile = fields.find(
    (field) => field.fieldType === "file" && (field.section === "payment" || /comprobante|pago/i.test(field.label)),
  );
  if (!paymentFile) return "";
  return String(answers[paymentFile.id] ?? "");
}

/** Genera un libro Excel 2003 XML (.xls) con layout Tempozero A–T. */
export async function buildParticipantsExcel(
  eventId: string,
  organizationId: string,
): Promise<{ ok: true; filename: string; body: string } | { ok: false; message: string }> {
  const rows = await listEventRegistrations(eventId, organizationId);
  const fields = (await listFormFields(eventId)).filter((field) => field.fieldType !== "heading");
  const db = getDb();
  const teamIds = [...new Set(rows.map((row) => row.teamId).filter(Boolean))] as string[];
  const teamRows =
    teamIds.length > 0
      ? await db.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, teamIds))
      : [];
  const teamNameById = new Map(teamRows.map((team) => [team.id, team.name]));

  const dataRows = await Promise.all(
    rows.map(async (row) => {
      const answers = (row.answers ?? {}) as Record<string, unknown>;
      const apparel =
        answers[APPAREL_ANSWER_KEY] && typeof answers[APPAREL_ANSWER_KEY] === "object"
          ? (answers[APPAREL_ANSWER_KEY] as Record<string, string>)
          : {};
      const photoUrl = await resolveRegistrationFileUrl(row.photoKey);
      const paymentUrl = await resolveRegistrationFileUrl(paymentProofKey(answers, fields));
      const emergencyPhone =
        answerByLabel(answers, fields, (label) => isPhoneFieldLabel(label) || /emergencia/i.test(label)) || "";
      const emergencyContact = answerByLabel(answers, fields, (label) =>
        /contacto de emergencia|emergencia/i.test(label),
      );

      return [
        row.bib ?? "",
        "",
        row.firstName,
        row.lastName,
        genderExport(answers[GENDER_ANSWER_KEY]),
        row.competitionName,
        row.email,
        categoryAnswer(answers, fields),
        "",
        "",
        row.teamId ? (teamNameById.get(row.teamId) ?? "") : "",
        row.bib ?? "",
        toDateCell(row.birthDate),
        emergencyPhone,
        emergencyContact,
        photoUrl,
        paymentUrl,
        apparel.LAMBDA_01 ?? "",
        apparel.LAMBDA_02 ?? "",
        apparel.LAMBDA_03 ?? "",
      ];
    }),
  );

  const headers = [...TEMPOZERO_HEADERS];
  const sheetRows = [headers, ...dataRows]
    .map((cells) => `<Row>${cells.map((cell) => cellXml(String(cell))).join("")}</Row>`)
    .join("");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Worksheet ss:Name="Participantes">
  <Table>
${sheetRows}
  </Table>
 </Worksheet>
</Workbook>
`;

  const stamp = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    filename: `participantes-${eventId.slice(0, 8)}-${stamp}.xls`,
    body,
  };
}
