import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  buildParticipantProfilesExcel,
  parseExcelBirthDate,
  parseParticipantWorkbook,
  TEMPOZERO_HEADERS,
} from "@/modules/participants/excel";

describe("import Excel de contactos", () => {
  it("parsea fechas M/D/YY y seriales de Excel", () => {
    expect(parseExcelBirthDate("3/7/89")).toBe("1989-03-07");
    expect(parseExcelBirthDate("4/28/85")).toBe("1985-04-28");
    expect(parseExcelBirthDate("28/4/85")).toBe("1985-04-28");
    expect(parseExcelBirthDate(33600)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("lee columnas Nombre/Apellido/Email del libro", () => {
    const sheet = XLSX.utils.json_to_sheet([
      {
        Nombre: "Pablo",
        Apellido: "Aburto García",
        "Fecha de nacimiento": "3/7/89",
        Telefono: "2213301352",
        Email: "servicioautomotrizj@hotmail.com",
        Categoria: "MAMUT",
      },
      {
        Nombre: "Ezequiel",
        Apellido: "Aburto Meza",
        "Fecha de nacimiento": "11/8/13",
        Telefono: "2213301352",
        Email: "servicioautomotrizj@hotmail.com",
        Categoria: "PRINCIPIANTE VARONIL",
      },
      {
        Nombre: "Sin",
        Apellido: "Correo",
        Email: null,
        Categoria: "LIBRE",
      },
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Base unificada");
    const buffer = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const parsed = parseParticipantWorkbook(buffer);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.skipped).toBe(1);
    expect(parsed.rows[0]?.email).toBe("servicioautomotrizj@hotmail.com");
    expect(parsed.rows[0]?.firstName).toBe("Pablo");
    expect(parsed.rows[1]?.gender).toBe("male");
  });

  it("lee layout Tempozero (Name/Last Name/Info 1…)", () => {
    const sheet = XLSX.utils.json_to_sheet([
      {
        Bib: "101",
        "Chip ID": "C1",
        Name: "Ana",
        "Last Name": "López",
        Gender: "Female",
        Distance: "10K",
        Email: "ana@example.com",
        Category: "LIBRE FEMENIL",
        Wave: "A",
        "Chip ID2": "C2",
        "Team name": "Rojos",
        "Bib (alphanumeric)": "A101",
        "Info 1": "4/28/85",
        "Info 2": "5551112222",
        "Info 3": "Pedro",
        "Info 4": "https://example.com/foto.jpg",
        "Info 5": "proof.pdf",
      },
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Tempozero");
    const buffer = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const parsed = parseParticipantWorkbook(buffer);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]?.firstName).toBe("Ana");
    expect(parsed.rows[0]?.gender).toBe("female");
    expect(parsed.rows[0]?.birthDate).toBe("1985-04-28");
    expect(parsed.rows[0]?.meta?.bib).toBe("101");
    expect(parsed.rows[0]?.meta?.emergencyContact).toBe("Pedro");
    expect(parsed.rows[0]?.meta?.paymentProof).toBe("proof.pdf");
  });

  it("exporta con headers Tempozero", () => {
    const excel = buildParticipantProfilesExcel([
      {
        firstName: "Ana",
        lastName: "López",
        email: "ana@example.com",
        birthDate: "1985-04-28",
        phone: "555",
        gender: "female",
        lastCategory: "LIBRE",
        meta: { bib: "101", distance: "10K" },
      },
    ]);
    for (const header of TEMPOZERO_HEADERS) {
      expect(excel.body).toContain(header);
    }
    expect(excel.body).toContain("Ana");
    expect(excel.body).toContain("101");
  });
});
