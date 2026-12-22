import * as XLSX from "xlsx";
import { createCoupon } from "@/modules/coupons/crud";
import { createEvent, listOrganizationEvents } from "@/modules/events/crud";

export type ParsedEventRow = {
  name: string;
  eventDate: Date;
  venue: string;
  venueMapsUrl: string;
  isFree: boolean;
  description: string;
};

export type ParsedCouponRow = {
  code: string;
  discountType: "percent" | "fixed";
  percent: string;
  amount: string;
  description: string;
  limitUses: boolean;
  usageLimit: string;
  hasExpiry: boolean;
  expiresOn: string;
};

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function readCell(row: Record<string, unknown>, aliases: string[]): string {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const target = normalizeHeader(alias);
    const found = entries.find(([key]) => normalizeHeader(key) === target);
    if (found && found[1] != null && String(found[1]).trim() !== "") {
      return String(found[1]).trim();
    }
  }
  return "";
}

export function excelUploadError(file: FormDataEntryValue | null): string | null {
  if (!(file instanceof File) || file.size === 0) {
    return "Selecciona un archivo Excel (.xlsx).";
  }
  const name = file.name.toLowerCase();
  if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
    return "El archivo debe ser .xlsx o .xls.";
  }
  if (file.size > 8 * 1024 * 1024) {
    return "El archivo no puede superar 8 MB.";
  }
  return null;
}

export async function excelBufferFromForm(
  file: FormDataEntryValue | null,
): Promise<{ ok: true; buffer: Buffer } | { ok: false; message: string }> {
  const error = excelUploadError(file);
  if (error) return { ok: false, message: error };
  return { ok: true, buffer: Buffer.from(await (file as File).arrayBuffer()) };
}

function parseBoolCell(raw: string): boolean {
  const value = normalizeHeader(raw);
  return value === "si" || value === "yes" || value === "true" || value === "1";
}

function parseDateCell(raw: unknown): Date | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.H || 12, parsed.M || 0));
    }
  }
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseEventsWorkbook(
  buffer: Buffer,
): { ok: true; rows: ParsedEventRow[]; skipped: number } | { ok: false; message: string } {
  try {
    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return { ok: false, message: "El archivo no contiene hojas." };
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    const rows: ParsedEventRow[] = [];
    let skipped = 0;

    for (const raw of rawRows) {
      const name = readCell(raw, ["Nombre", "Name", "Evento"]);
      const venue = readCell(raw, ["Lugar", "Venue", "Donde"]);
      const dateEntry = Object.entries(raw).find(([key]) =>
        ["fecha", "date", "eventdate", "fecha del evento"].includes(normalizeHeader(key)),
      );
      const eventDate = parseDateCell(dateEntry?.[1]);
      if (!name || !venue || !eventDate) {
        skipped += 1;
        continue;
      }
      rows.push({
        name,
        eventDate,
        venue,
        venueMapsUrl: readCell(raw, ["Google Maps", "Maps", "Venue Maps Url"]),
        isFree: parseBoolCell(readCell(raw, ["Gratuito", "Free", "Gratis"])),
        description: readCell(raw, ["Descripcion", "Description"]),
      });
    }

    if (rows.length === 0) {
      return {
        ok: false,
        message: "No se encontraron eventos válidos. Columnas requeridas: Nombre, Fecha, Lugar.",
      };
    }
    return { ok: true, rows, skipped };
  } catch {
    return { ok: false, message: "No se pudo leer el archivo Excel de eventos." };
  }
}

export async function buildEventsExcel(organizationId: string): Promise<{
  filename: string;
  body: Buffer;
}> {
  const rows = await listOrganizationEvents(organizationId, { status: "all" });
  const data = rows.map((row) => ({
    Nombre: row.name,
    Fecha: row.eventDate.toISOString(),
    Lugar: row.venue,
    Estado: row.status,
    Inscripciones: row.registrationCount,
  }));
  const sheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Eventos");
  const body = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return { filename: "eventos-tempozero.xlsx", body };
}

export async function importEventsFromExcel(
  organizationId: string,
  buffer: Buffer,
): Promise<{ ok: true; imported: number; skipped: number } | { ok: false; message: string }> {
  const parsed = parseEventsWorkbook(buffer);
  if (!parsed.ok) return parsed;

  let imported = 0;
  let skipped = parsed.skipped;
  for (const row of parsed.rows) {
    const result = await createEvent(organizationId, {
      name: row.name,
      eventDate: row.eventDate,
      venue: row.venue,
      venueMapsUrl: row.venueMapsUrl || null,
      isFree: row.isFree,
      description: row.description,
    });
    if (!result.ok) {
      skipped += 1;
      continue;
    }
    imported += 1;
  }

  if (imported === 0) {
    return { ok: false, message: "No se pudo importar ningún evento." };
  }
  return { ok: true, imported, skipped };
}

export function parseCouponsWorkbook(
  buffer: Buffer,
): { ok: true; rows: ParsedCouponRow[]; skipped: number } | { ok: false; message: string } {
  try {
    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return { ok: false, message: "El archivo no contiene hojas." };
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    const rows: ParsedCouponRow[] = [];
    let skipped = 0;

    for (const raw of rawRows) {
      const code = readCell(raw, ["Codigo", "Code", "Cupon"]);
      const typeRaw = normalizeHeader(readCell(raw, ["Tipo", "Type", "Descuento"]));
      const isFixed = typeRaw === "fixed" || typeRaw === "fijo" || typeRaw === "monto" || typeRaw === "monto fijo";
      const discountType: "percent" | "fixed" = isFixed ? "fixed" : "percent";
      const value = readCell(raw, ["Valor", "Value", "Porcentaje", "Monto", "Amount", "Percent"]);
      if (!code || !value) {
        skipped += 1;
        continue;
      }
      const usageLimit = readCell(raw, ["Limite", "Limite de usos", "Usage Limit", "Max Uses"]);
      const expiresRaw = readCell(raw, ["Vence", "Vigencia", "Expires", "Expires On"]);
      const expiresDate = parseDateCell(expiresRaw);
      const expiresOn = expiresDate ? expiresDate.toISOString().slice(0, 10) : "";

      rows.push({
        code,
        discountType,
        percent: discountType === "percent" ? value : "",
        amount: discountType === "fixed" ? value : "",
        description: readCell(raw, ["Descripcion", "Description"]),
        limitUses: Boolean(usageLimit),
        usageLimit,
        hasExpiry: Boolean(expiresOn),
        expiresOn,
      });
    }

    if (rows.length === 0) {
      return {
        ok: false,
        message: "No se encontraron cupones válidos. Columnas requeridas: Código, Tipo (percent/fixed), Valor.",
      };
    }
    return { ok: true, rows, skipped };
  } catch {
    return { ok: false, message: "No se pudo leer el archivo Excel de cupones." };
  }
}

export async function importCouponsFromExcel(
  organizationId: string,
  buffer: Buffer,
): Promise<{ ok: true; imported: number; skipped: number } | { ok: false; message: string }> {
  const parsed = parseCouponsWorkbook(buffer);
  if (!parsed.ok) return parsed;

  let imported = 0;
  let skipped = parsed.skipped;
  for (const row of parsed.rows) {
    const result = await createCoupon(organizationId, {
      code: row.code,
      discountType: row.discountType,
      percent: row.percent,
      amount: row.amount,
      description: row.description,
      appliesToRegistration: true,
      appliesToAddOns: false,
      allEvents: true,
      eventIds: [],
      includeFutureCompetitions: true,
      limitUses: row.limitUses,
      usageLimit: row.usageLimit,
      hasExpiry: row.hasExpiry,
      expiresOn: row.expiresOn,
      knownEventIds: [],
    });
    if (!result.ok) {
      skipped += 1;
      continue;
    }
    imported += 1;
  }

  if (imported === 0) {
    return { ok: false, message: "No se pudo importar ningún cupón (pueden estar duplicados o inválidos)." };
  }
  return { ok: true, imported, skipped };
}
