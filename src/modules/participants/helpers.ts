import type { ParticipantGender } from "@/modules/events/types";

export function normalizePersonName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function participantNameKey(firstName: string, lastName: string): string {
  return `${normalizePersonName(firstName).toLowerCase()}|${normalizePersonName(lastName).toLowerCase()}`;
}

export function birthDateToIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
  }
  if (Number.isNaN(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
}

export function parseGenderValue(value: unknown): ParticipantGender | null {
  if (value === "male" || value === "female") return value;
  return null;
}

export function inferGenderFromCategory(category: string | null | undefined): ParticipantGender | null {
  const c = String(category ?? "").toUpperCase();
  if (/FEMENIL|FEMENIN/.test(c)) return "female";
  if (/VARONIL|MASCULIN/.test(c)) return "male";
  return null;
}

/** Completa solo campos vacíos del perfil existente con datos nuevos. */
export function fillMissingProfileFields<T extends Record<string, unknown>>(
  existing: T,
  incoming: Partial<T>,
  keys: Array<keyof T>,
): { next: T; changed: boolean } {
  const next = { ...existing };
  let changed = false;
  for (const key of keys) {
    const current = next[key];
    const value = incoming[key];
    const currentEmpty =
      current == null ||
      current === "" ||
      (typeof current === "string" && current.trim() === "");
    const incomingEmpty =
      value == null || value === "" || (typeof value === "string" && value.trim() === "");
    if (currentEmpty && !incomingEmpty) {
      next[key] = value as T[keyof T];
      changed = true;
    }
  }
  return { next, changed };
}

export function isPhoneFieldLabel(label: string): boolean {
  return /tel[eé]fono|phone|celular|whatsapp|m[oó]vil/i.test(label);
}

export function isCategoryFieldLabel(label: string): boolean {
  return /categor/i.test(label);
}
