import { describe, expect, it } from "vitest";
import {
  fillMissingProfileFields,
  inferGenderFromCategory,
  isCategoryFieldLabel,
  isPhoneFieldLabel,
  participantNameKey,
} from "@/modules/participants/helpers";

describe("directorio de participantes", () => {
  it("permite varias personas con el mismo correo vía nameKey", () => {
    expect(participantNameKey("Pablo", "Aburto García")).toBe("pablo|aburto garcía");
    expect(participantNameKey("Ezequiel", "Aburto Meza")).toBe("ezequiel|aburto meza");
    expect(participantNameKey("  Ana  ", "  López ")).toBe("ana|lópez");
  });

  it("solo rellena campos vacíos al completar el registro", () => {
    const { next, changed } = fillMissingProfileFields(
      {
        birthDate: null as string | null,
        phone: "2213301352" as string | null,
        gender: null as string | null,
        lastCategory: "MAMUT" as string | null,
      },
      {
        birthDate: "1989-03-07",
        phone: "9999999999",
        gender: "male",
        lastCategory: "LIBRE VARONIL",
      },
      ["birthDate", "phone", "gender", "lastCategory"],
    );

    expect(changed).toBe(true);
    expect(next.birthDate).toBe("1989-03-07");
    expect(next.phone).toBe("2213301352");
    expect(next.gender).toBe("male");
    expect(next.lastCategory).toBe("MAMUT");
  });

  it("no marca cambios si no hay datos nuevos útiles", () => {
    const { changed } = fillMissingProfileFields(
      { phone: "2213301352" as string | null, birthDate: "1989-03-07" as string | null },
      { phone: null, birthDate: "" },
      ["phone", "birthDate"],
    );
    expect(changed).toBe(false);
  });

  it("infiere género desde la categoría histórica", () => {
    expect(inferGenderFromCategory("LIBRE FEMENIL")).toBe("female");
    expect(inferGenderFromCategory("PRINCIPIANTE VARONIL")).toBe("male");
    expect(inferGenderFromCategory("MTB")).toBeNull();
  });

  it("reconoce etiquetas de teléfono y categoría", () => {
    expect(isPhoneFieldLabel("Teléfono")).toBe(true);
    expect(isPhoneFieldLabel("Celular / WhatsApp")).toBe(true);
    expect(isPhoneFieldLabel("Correo")).toBe(false);
    expect(isCategoryFieldLabel("Categoría")).toBe(true);
    expect(isCategoryFieldLabel("Talla")).toBe(false);
  });
});
