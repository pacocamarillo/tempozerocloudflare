import { customCategoryNames, mergeCategoryOptions, parseCustomCategoryNames } from "@/modules/events/custom-categories";

export type ApparelCatalogItem = {
  code: string;
  category: string;
  label: string;
  sizes: string[];
};

/** Catálogo fijo de playeras y jersey con tallas ofrecibles. */
export const APPAREL_CATALOG: ApparelCatalogItem[] = [
  {
    code: "LAMBDA_01",
    category: "PLAYERAS",
    label: "Unisex",
    sizes: ["XS", "S", "M", "L", "XL", "2X", "3X"],
  },
  {
    code: "LAMBDA_02",
    category: "PLAYERAS",
    label: "Dama",
    sizes: ["S", "M", "L", "XL", "2X"],
  },
  {
    code: "LAMBDA_03",
    category: "JERSEY MTB",
    label: "MTB",
    sizes: ["S", "M", "L", "XL", "2X"],
  },
];

export const EXTRA_OPTIONS = ["Medalla", "Chip", "Bolsa del corredor"] as const;

export const APPAREL_ANSWER_KEY = "_apparel";

export type IncludedApparelSelection = {
  code: string;
  sizes: string[];
};

export type IncludedItemsValue = {
  extras: string[];
  apparel: IncludedApparelSelection[];
};

export function emptyIncludedItems(): IncludedItemsValue {
  return { extras: [], apparel: [] };
}

export function parseIncludedItems(raw: string | null | undefined): IncludedItemsValue {
  if (!raw?.trim()) return emptyIncludedItems();
  try {
    const parsed = JSON.parse(raw) as IncludedItemsValue;
    if (!parsed || typeof parsed !== "object") return emptyIncludedItems();
    return {
      extras: Array.isArray(parsed.extras) ? parsed.extras.map(String).filter(Boolean) : [],
      apparel: Array.isArray(parsed.apparel)
        ? parsed.apparel
            .filter((item) => item && typeof item.code === "string")
            .map((item) => ({
              code: item.code,
              sizes: Array.isArray(item.sizes) ? item.sizes.map(String) : [],
            }))
        : [],
    };
  } catch {
    const extras = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    return { extras, apparel: [] };
  }
}

export function serializeIncludedItems(value: IncludedItemsValue): string | null {
  const extras = value.extras.map((item) => item.trim()).filter(Boolean);
  const apparel = value.apparel
    .map((item) => ({
      code: item.code,
      sizes: [...new Set(item.sizes.map((size) => size.trim()).filter(Boolean))],
    }))
    .filter((item) => item.sizes.length > 0);

  if (extras.length === 0 && apparel.length === 0) return null;
  return JSON.stringify({ extras, apparel });
}

export function catalogItem(code: string): ApparelCatalogItem | undefined {
  return APPAREL_CATALOG.find((item) => item.code === code);
}

export function formatApparelLabel(item: ApparelCatalogItem): string {
  return `${item.category} · ${item.label} (${item.code})`;
}

export function includedItemEmoji(label: string): string {
  const key = label
    .toLocaleLowerCase("es-MX")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (key.includes("medalla")) return "🏅";
  if (key.includes("chip")) return "🏷️";
  if (key.includes("bolsa") || key.includes("morral")) return "🎒";
  if (key.includes("playera") || key.includes("jersey")) return "👕";
  if (key.includes("gorra")) return "🧢";
  if (key.includes("calceta")) return "🧦";
  if (key.includes("buff") || key.includes("panoleta")) return "🧣";
  return "✅";
}

/** Etiquetas para listar bajo "Incluye:" (sin tallas). */
export function includedItemLabels(raw: string | null | undefined): Array<{ emoji: string; label: string }> {
  const value = parseIncludedItems(raw);
  const items: Array<{ emoji: string; label: string }> = [];
  for (const extra of value.extras) {
    items.push({ emoji: includedItemEmoji(extra), label: extra });
  }
  for (const selection of value.apparel) {
    const item = catalogItem(selection.code);
    if (!item) continue;
    const label = `${item.category} ${item.label}`;
    items.push({ emoji: includedItemEmoji(label), label });
  }
  return items;
}

export function formatIncludedItemsSummary(raw: string | null | undefined): string {
  const value = parseIncludedItems(raw);
  const parts: string[] = [...value.extras];
  for (const selection of value.apparel) {
    const item = catalogItem(selection.code);
    if (!item) continue;
    parts.push(`${item.category} ${item.label} (${selection.sizes.join(", ")})`);
  }
  return parts.join(" · ") || "—";
}

/** Lee el formulario del editor de competencias. */
export function includedItemsFromFormData(formData: FormData): string | null {
  const catalogSelected = formData.getAll("includedExtra").map(String);
  const customRaw = String(formData.get("includedExtraCustom") ?? "");
  const extras = mergeCategoryOptions(catalogSelected, customRaw, EXTRA_OPTIONS);
  const apparel: IncludedApparelSelection[] = [];

  for (const item of APPAREL_CATALOG) {
    if (formData.get(`apparel_${item.code}`) !== "on") continue;
    const sizes = formData.getAll(`apparel_size_${item.code}`).map(String);
    apparel.push({ code: item.code, sizes });
  }

  return serializeIncludedItems({ extras, apparel });
}

export function customIncludedExtras(extras: string[]): string[] {
  return customCategoryNames(extras, EXTRA_OPTIONS);
}

export function apparelSelectionsFromFormData(
  formData: FormData,
  competitionItems: IncludedItemsValue,
): Record<string, string> {
  const selected: Record<string, string> = {};
  for (const item of competitionItems.apparel) {
    const size = String(formData.get(`apparel_${item.code}`) ?? "").trim();
    if (size) selected[item.code] = size;
  }
  return selected;
}

export function validateApparelSelections(
  competitionItems: IncludedItemsValue,
  selected: Record<string, string>,
): { ok: true; apparel: Record<string, string> } | { ok: false; message: string } {
  const apparel: Record<string, string> = {};
  for (const item of competitionItems.apparel) {
    const catalog = catalogItem(item.code);
    if (!catalog) continue;
    const size = selected[item.code]?.trim() ?? "";
    if (!size) {
      return {
        ok: false,
        message: `Elige una talla para ${formatApparelLabel(catalog)}.`,
      };
    }
    if (!item.sizes.includes(size) || !catalog.sizes.includes(size)) {
      return {
        ok: false,
        message: `La talla ${size} no está disponible para ${formatApparelLabel(catalog)}.`,
      };
    }
    apparel[item.code] = size;
  }
  return { ok: true, apparel };
}

export { parseCustomCategoryNames };
