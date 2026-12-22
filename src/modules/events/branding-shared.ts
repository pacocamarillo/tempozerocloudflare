/** Client-safe branding constants (no DB / Node imports). */
export const MAX_SPONSORS = 36;

export const SPONSOR_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const MAX_SPONSOR_IMAGE_BYTES = 2 * 1024 * 1024;
export const SPONSOR_ANSWER_KEY = "_sponsorId";

export type EventSponsorDraft = {
  id?: string;
  name: string;
  url: string;
  imageDataUrl: string;
};

export function createSponsorId(): string {
  return `sp_${crypto.randomUUID()}`;
}

export function sponsorRegistrationPath(eventId: string, sponsorId: string): string {
  return `/eventos/${encodeURIComponent(eventId)}/inscripcion?sponsor=${encodeURIComponent(sponsorId)}`;
}

export function findSponsorById<T extends { id?: string }>(
  sponsors: T[],
  sponsorId: string | null | undefined,
): T | null {
  const needle = String(sponsorId ?? "").trim();
  if (!needle) return null;
  return sponsors.find((item) => item.id?.trim() === needle) ?? null;
}
