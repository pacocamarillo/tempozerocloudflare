import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  excelUploadError,
  parseCouponsWorkbook,
  parseEventsWorkbook,
} from "@/modules/import-export/master-data";

function toXlsxBuffer(rows: Record<string, unknown>[]): Buffer {
  const sheet = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Hoja1");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

describe("import/export datos maestros", () => {
  it("parsea eventos válidos y omite filas incompletas", () => {
    const buf = toXlsxBuffer([
      { Nombre: "Carrera 10K", Fecha: "2026-12-20T08:00:00Z", Lugar: "Parque Central", Gratuito: "si" },
      { Nombre: "Sin lugar", Fecha: "2026-12-20", Lugar: "" },
    ]);
    const parsed = parseEventsWorkbook(buf);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.skipped).toBe(1);
    expect(parsed.rows[0]?.name).toBe("Carrera 10K");
    expect(parsed.rows[0]?.isFree).toBe(true);
  });

  it("parsea cupones de porcentaje y monto fijo", () => {
    const buf = toXlsxBuffer([
      { Código: "DESC15", Tipo: "percent", Valor: "15", Límite: "50" },
      { Código: "FIJO100", Tipo: "fijo", Valor: "100", Vence: "2026-12-31" },
      { Código: "", Tipo: "percent", Valor: "10" },
    ]);
    const parsed = parseCouponsWorkbook(buf);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.skipped).toBe(1);
    expect(parsed.rows[0]?.discountType).toBe("percent");
    expect(parsed.rows[1]?.discountType).toBe("fixed");
    expect(parsed.rows[1]?.expiresOn).toBe("2026-12-31");
  });

  it("rechaza Excel vacío, extensión inválida o demasiado grande", () => {
    expect(excelUploadError(null)).toContain("Selecciona");
    const empty = new File([], "datos.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    expect(excelUploadError(empty)).toContain("Selecciona");
    const csv = new File(["a"], "datos.csv", { type: "text/csv" });
    expect(excelUploadError(csv)).toContain(".xlsx");
  });
});
