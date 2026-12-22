const PUBLIC_PREFIXES = ["events/", "site/", "news/", "event-sponsors/"] as const;

export function isPublicObjectKey(key: string): boolean {
  const value = key.trim();
  return PUBLIC_PREFIXES.some((prefix) => value.startsWith(prefix)) && !value.includes("..");
}

export function publicObjectUrl(value: string | null | undefined): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^(data:|https?:\/\/|\/)/i.test(raw)) return raw;
  if (isPublicObjectKey(raw)) return `/api/files?key=${encodeURIComponent(raw)}`;
  return raw;
}

export function objectKeyFromStoredValue(value: string): string {
  const raw = value.trim();
  if (!raw.startsWith("/api/files?")) return raw;
  try {
    const url = new URL(raw, "https://local.invalid");
    return url.searchParams.get("key")?.trim() || raw;
  } catch {
    return raw;
  }
}
