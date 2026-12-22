import { describe, expect, it } from "vitest";
import {
  EXTRA_OPTIONS,
  includedItemEmoji,
  includedItemLabels,
  includedItemsFromFormData,
  parseIncludedItems,
  serializeIncludedItems,
  validateApparelSelections,
} from "@/modules/events/included-items";

describe("included-items", () => {
  it("mezcla extras del catálogo y personalizados", () => {
    const form = new FormData();
    form.append("includedExtra", "Medalla");
    form.set("includedExtraCustom", "Gorra\nCalcetas");
    form.set("apparel_LAMBDA_01", "on");
    form.append("apparel_size_LAMBDA_01", "M");
    form.append("apparel_size_LAMBDA_01", "L");
    const raw = includedItemsFromFormData(form);
    const parsed = parseIncludedItems(raw);
    expect(parsed.extras).toEqual(["Medalla", "Gorra", "Calcetas"]);
    expect(parsed.apparel[0]).toEqual({ code: "LAMBDA_01", sizes: ["M", "L"] });
    expect(EXTRA_OPTIONS).toContain("Medalla");
  });

  it("asigna emoji y lista Incluye", () => {
    expect(includedItemEmoji("Medalla")).toBe("🏅");
    const labels = includedItemLabels(
      serializeIncludedItems({
        extras: ["Chip"],
        apparel: [{ code: "LAMBDA_02", sizes: ["S"] }],
      }),
    );
    expect(labels.map((item) => item.label)).toEqual(["Chip", "PLAYERAS Dama"]);
  });

  it("exige una talla válida por prenda", () => {
    const items = {
      extras: [],
      apparel: [{ code: "LAMBDA_01", sizes: ["S", "M"] }],
    };
    expect(validateApparelSelections(items, {}).ok).toBe(false);
    expect(validateApparelSelections(items, { LAMBDA_01: "XL" }).ok).toBe(false);
    expect(validateApparelSelections(items, { LAMBDA_01: "M" })).toEqual({
      ok: true,
      apparel: { LAMBDA_01: "M" },
    });
  });
});
