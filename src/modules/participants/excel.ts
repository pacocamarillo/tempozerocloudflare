import * as XLSX from "xlsx";
import type { ParticipantProfileMeta } from "@/db/schema/participants";
import {
  inferGenderFromCategory,
  normalizePersonName,
} from "@/modules/participants/helpers";
import type { ParticipantGender } from "@/modules/events/types";
import type { ParticipantProfileInput } from "@/modules/participants/profile";

/** Layout Tempozero unificado (Import / Export + participantes). Columnas A–T. */
export const TEMPOZERO_HEADERS = [
  "Bib",
  "Chip ID",
  "Name",
  "Last Name",
  "Gender",
  "Distance",
  "Email",
  "Category",
  "Wave",
  "Chip ID2",
  "Team name",
  "Bib (alphanumeric)",
  "Info 1",
  "Info 2",
  "Info 3",
  "Info 4",
  "Info 5",
  "PLAYERAS · Unisex (LAMBDA_01)",
  "PLAYERAS · Dama (LAMBDA_02)",
  "JERSEY MTB · MTB (LAMBDA_03)",
] as const;

const COLUMN_ALIASES = {
  bib: ["bib"],
  chipId: ["chip id", "chip_id", "chipid"],
  firstName: ["name", "nombre", "first_name", "firstname"],
  lastName: ["last name", "apellido", "apellidos", "last_name", "lastname"],
  gender: ["gender", "genero", "género"],
  distance: ["distance", "distancia"],
  email: ["email", "correo", "e-mail", "mail"],
  category: ["category", "categoria", "categoría"],
  wave: ["wave", "ola"],
  chipId2: ["chip id2", "chip_id2", "chipid2"],
  teamName: ["team name", "team_name", "equipo"],
  bibAlphanumeric: ["bib (alphanumeric)", "bib alphanumeric", "bib_alphanumeric"],
  birthDate: ["info 1", "fecha de nacimiento", "fecha_nacimiento", "birthdate", "birth_date", "nacimiento"],
  emergencyPhone: ["info 2", "telefono", "teléfono", "phone", "celular", "whatsapp"],
  emergencyContact: ["info 3", "contacto de emergencia", "emergency contact"],
  photoUrl: ["info 4", "foto", "photo", "photograph"],
  paymentProof: ["info 5", "comprobante", "payment proof"],
} as const;

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function pickColumn(headers: string[], aliases: readonly string[]): string | null {
  for (const alias of aliases) {
    const normalizedAlias = normalizeHeader(alias);
    const found = headers.find((header) => normalizeHeader(header) === normalizedAlias);
    if (found) return found;
  }
  return null;
}

function cellString(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  const value = String(raw).trim();
  return value || null;
}

export function parseGenderCell(raw: unknown): ParticipantGender | null {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (!value) return null;
  if (["male", "m", "varonil", "masculino", "hombre", "h"].includes(value)) return "male";
  if (["female", "f", "femenil", "femenino", "mujer"].includes(value)) return "female";
  return null;
}

/** Acepta M/D/YY, D/M/YY ambiguo y fechas Excel serial. Prefiere M/D cuando ambos son válidos y day>12. */
export function parseExcelBirthDate(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (!parsed) return null;
    const iso = `${String(parsed.y).padStart(4, "0")}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    return Number.isNaN(new Date(`${iso}T12:00:00Z`).getTime()) ? null : iso;
  }

  const s = String(raw).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return s;

  const slash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!slash) return null;
  let a = Number(slash[1]);
  let b = Number(slash[2]);
  let year = Number(slash[3]);
  if (year < 100) year += year >= 50 ? 1900 : 2000;

  // Si el primer número > 12, es D/M; si el segundo > 12, es M/D; si no, asumimos M/D (formato del Excel adjunto).
  let month: number;
  let day: number;
  if (a > 12 && b <= 12) {
    day = a;
    month = b;
  } else {
    month = a;
    day = b;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return Number.isNaN(new Date(`${iso}T12:00:00Z`).getTime()) ? null : iso;
}

export function parseParticipantWorkbook(buffer: ArrayBuffer | Buffer): {
  ok: true;
  rows: ParticipantProfileInput[];
  skipped: number;
} | { ok: false; message: string } {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
  } catch {
    return { ok: false, message: "No se pudo leer el archivo Excel." };
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return { ok: false, message: "El Excel no tiene hojas." };
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return { ok: false, message: "No se encontró la primera hoja del Excel." };

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });
  if (rawRows.length === 0) {
    return { ok: false, message: "El Excel no tiene filas de datos." };
  }

  const headers = Object.keys(rawRows[0] ?? {});
  const emailCol = pickColumn(headers, COLUMN_ALIASES.email);
  const firstCol = pickColumn(headers, COLUMN_ALIASES.firstName);
  const lastCol = pickColumn(headers, COLUMN_ALIASES.lastName);
  const birthCol = pickColumn(headers, COLUMN_ALIASES.birthDate);
  const phoneCol = pickColumn(headers, COLUMN_ALIASES.emergencyPhone);
  const categoryCol = pickColumn(headers, COLUMN_ALIASES.category);
  const genderCol = pickColumn(headers, COLUMN_ALIASES.gender);
  const bibCol = pickColumn(headers, COLUMN_ALIASES.bib);
  const chipIdCol = pickColumn(headers, COLUMN_ALIASES.chipId);
  const distanceCol = pickColumn(headers, COLUMN_ALIASES.distance);
  const waveCol = pickColumn(headers, COLUMN_ALIASES.wave);
  const chipId2Col = pickColumn(headers, COLUMN_ALIASES.chipId2);
  const teamNameCol = pickColumn(headers, COLUMN_ALIASES.teamName);
  const bibAlphaCol = pickColumn(headers, COLUMN_ALIASES.bibAlphanumeric);
  const emergencyContactCol = pickColumn(headers, COLUMN_ALIASES.emergencyContact);
  const photoUrlCol = pickColumn(headers, COLUMN_ALIASES.photoUrl);
  const paymentProofCol = pickColumn(headers, COLUMN_ALIASES.paymentProof);

  if (!emailCol || !firstCol || !lastCol) {
    return {
      ok: false,
      message: "El Excel debe incluir columnas Email, Name y Last Name (o Nombre/Apellido/Correo).",
    };
  }

  const rows: ParticipantProfileInput[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  for (const raw of rawRows) {
    const email = String(raw[emailCol] ?? "")
      .trim()
      .toLowerCase();
    const firstName = normalizePersonName(String(raw[firstCol] ?? ""));
    const lastName = normalizePersonName(String(raw[lastCol] ?? ""));
    if (!email.includes("@") || !firstName || !lastName) {
      skipped += 1;
      continue;
    }
    const key = `${email}|${firstName.toLowerCase()}|${lastName.toLowerCase()}`;
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);

    const category = categoryCol ? cellString(raw[categoryCol]) : null;
    const gender =
      (genderCol ? parseGenderCell(raw[genderCol]) : null) ?? inferGenderFromCategory(category);
    const emergencyPhone = phoneCol ? cellString(raw[phoneCol]) : null;
    const meta: ParticipantProfileMeta = {
      bib: bibCol ? cellString(raw[bibCol]) : null,
      chipId: chipIdCol ? cellString(raw[chipIdCol]) : null,
      distance: distanceCol ? cellString(raw[distanceCol]) : null,
      wave: waveCol ? cellString(raw[waveCol]) : null,
      chipId2: chipId2Col ? cellString(raw[chipId2Col]) : null,
      teamName: teamNameCol ? cellString(raw[teamNameCol]) : null,
      bibAlphanumeric: bibAlphaCol ? cellString(raw[bibAlphaCol]) : null,
      emergencyPhone,
      emergencyContact: emergencyContactCol ? cellString(raw[emergencyContactCol]) : null,
      photoUrl: photoUrlCol ? cellString(raw[photoUrlCol]) : null,
      paymentProof: paymentProofCol ? cellString(raw[paymentProofCol]) : null,
    };

    rows.push({
      email,
      firstName,
      lastName,
      birthDate: birthCol ? parseExcelBirthDate(raw[birthCol]) : null,
      phone: emergencyPhone,
      gender,
      lastCategory: category,
      meta,
    });
  }

  if (rows.length === 0) {
    return { ok: false, message: "No se encontraron filas válidas con correo y nombre." };
  }

  return { ok: true, rows, skipped };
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

function genderExport(value: string | null | undefined): string {
  if (value === "male") return "Male";
  if (value === "female") return "Female";
  return "";
}

export function buildParticipantProfilesExcel(
  rows: Array<{
    firstName: string;
    lastName: string;
    email: string;
    birthDate: string | null;
    phone: string | null;
    gender: string | null;
    lastCategory: string | null;
    meta?: ParticipantProfileMeta | null;
  }>,
): { filename: string; body: string } {
  const headers = [...TEMPOZERO_HEADERS];
  const dataRows = rows.map((row) => {
    const meta = row.meta ?? {};
    return [
      meta.bib ?? "",
      meta.chipId ?? "",
      row.firstName,
      row.lastName,
      genderExport(row.gender),
      meta.distance ?? "",
      row.email,
      row.lastCategory ?? "",
      meta.wave ?? "",
      meta.chipId2 ?? "",
      meta.teamName ?? "",
      meta.bibAlphanumeric ?? "",
      row.birthDate ?? "",
      meta.emergencyPhone ?? row.phone ?? "",
      meta.emergencyContact ?? "",
      meta.photoUrl ?? "",
      meta.paymentProof ?? "",
      "",
      "",
      "",
    ];
  });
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
 <Worksheet ss:Name="Tempozero">
  <Table>
${sheetRows}
  </Table>
 </Worksheet>
</Workbook>
`;

  const stamp = new Date().toISOString().slice(0, 10);
  return { filename: `tempozero-contacts-${stamp}.xls`, body };
}
