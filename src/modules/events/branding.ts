import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events, type EventBranding, type EventSponsor } from "@/db/schema/events";
import { storePublicImage } from "@/lib/r2";
import { objectKeyFromStoredValue, publicObjectUrl } from "@/lib/stored-image";
import {
  createSponsorId,
  MAX_SPONSOR_IMAGE_BYTES,
  MAX_SPONSORS,
  SPONSOR_IMAGE_TYPES,
} from "@/modules/events/branding-shared";
import { revalidatePublicEvent } from "@/modules/events/public-event-tag";
import type { ActionResult } from "@/modules/events/types";

export { MAX_SPONSORS } from "@/modules/events/branding-shared";

export const DEFAULT_EVENT_BRANDING = {
  theme: "tempozero",
  primaryColor: "#1e4d5c",
  secondaryColor: "#1d7a46",
  successColor: "#22b957",
  sponsors: [] as EventSponsor[],
  contactPhone: "",
  contactEmail: "",
  socialInstagram: "",
  socialFacebook: "",
  socialYoutube: "",
  socialTiktok: "",
} as const;

export type ResolvedEventBranding = {
  theme: string;
  primaryColor: string;
  secondaryColor: string;
  successColor: string;
  sponsors: EventSponsor[];
  contactPhone: string;
  contactEmail: string;
  socialInstagram: string;
  socialFacebook: string;
  socialYoutube: string;
  socialTiktok: string;
};

export function resolveEventBranding(raw: EventBranding | null | undefined): ResolvedEventBranding {
  const seenIds = new Set<string>();
  const sponsors = Array.isArray(raw?.sponsors)
    ? raw!.sponsors
        .filter((row) => row && typeof row === "object" && String(row.imageDataUrl ?? "").trim())
        .slice(0, MAX_SPONSORS)
        .map((row) => {
          const rawId = String(row.id ?? "").trim();
          const id = rawId && !seenIds.has(rawId) ? rawId : createSponsorId();
          seenIds.add(id);
          return {
            id,
            name: String(row.name ?? "").trim(),
            url: String(row.url ?? "").trim(),
            imageDataUrl: publicObjectUrl(String(row.imageDataUrl ?? "").trim()),
          };
        })
    : [];

  return {
    theme: String(raw?.theme ?? DEFAULT_EVENT_BRANDING.theme).trim() || DEFAULT_EVENT_BRANDING.theme,
    primaryColor:
      String(raw?.primaryColor ?? DEFAULT_EVENT_BRANDING.primaryColor).trim() ||
      DEFAULT_EVENT_BRANDING.primaryColor,
    secondaryColor:
      String(raw?.secondaryColor ?? DEFAULT_EVENT_BRANDING.secondaryColor).trim() ||
      DEFAULT_EVENT_BRANDING.secondaryColor,
    successColor:
      String(raw?.successColor ?? DEFAULT_EVENT_BRANDING.successColor).trim() ||
      DEFAULT_EVENT_BRANDING.successColor,
    sponsors,
    contactPhone: String(raw?.contactPhone ?? "").trim(),
    contactEmail: String(raw?.contactEmail ?? "").trim(),
    socialInstagram: String(raw?.socialInstagram ?? "").trim(),
    socialFacebook: String(raw?.socialFacebook ?? "").trim(),
    socialYoutube: String(raw?.socialYoutube ?? "").trim(),
    socialTiktok: String(raw?.socialTiktok ?? "").trim(),
  };
}

export function brandingCssVars(branding: ResolvedEventBranding): Record<string, string> {
  return {
    "--event-primary": branding.primaryColor,
    "--event-secondary": branding.secondaryColor,
    "--event-success": branding.successColor,
  };
}

export async function saveEventBranding(
  eventId: string,
  organizationId: string,
  formData: FormData,
): Promise<ActionResult> {
  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event || event.organizationId !== organizationId) {
    return { ok: false, message: "No se encontró el evento." };
  }

  const sponsorCountRaw = Number(formData.get("sponsorCount") ?? MAX_SPONSORS);
  const sponsorCount = Number.isFinite(sponsorCountRaw)
    ? Math.min(Math.max(Math.trunc(sponsorCountRaw), 0), MAX_SPONSORS)
    : MAX_SPONSORS;
  const sponsors: EventSponsor[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < sponsorCount; i += 1) {
    const file = formData.get(`sponsorImage_${i}`);
    let imageDataUrl = String(formData.get(`sponsorImageExisting_${i}`) ?? "").trim();
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_SPONSOR_IMAGE_BYTES) {
        return { ok: false, message: `La imagen del patrocinador ${i + 1} supera 2 MB.` };
      }
      const type = file.type;
      if (!SPONSOR_IMAGE_TYPES.includes(type as (typeof SPONSOR_IMAGE_TYPES)[number])) {
        return { ok: false, message: "Usa JPG, PNG, WebP o GIF en patrocinadores." };
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : type === "image/gif" ? "gif" : "jpg";
      const stored = await storePublicImage({
        key: `event-sponsors/${eventId}/${createSponsorId()}.${ext}`,
        bytes,
        contentType: type,
      });
      imageDataUrl = stored ?? `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
    } else {
      imageDataUrl = objectKeyFromStoredValue(imageDataUrl);
    }
    const name = String(formData.get(`sponsorName_${i}`) ?? "").trim();
    const url = String(formData.get(`sponsorUrl_${i}`) ?? "").trim();
    if (!imageDataUrl) continue;
    const rawId = String(formData.get(`sponsorId_${i}`) ?? "").trim();
    const id = rawId && !seenIds.has(rawId) ? rawId : createSponsorId();
    seenIds.add(id);
    sponsors.push({ id, name, url, imageDataUrl });
  }

  const branding: EventBranding = {
    theme: String(formData.get("theme") ?? DEFAULT_EVENT_BRANDING.theme).trim() || DEFAULT_EVENT_BRANDING.theme,
    primaryColor:
      String(formData.get("primaryColor") ?? DEFAULT_EVENT_BRANDING.primaryColor).trim() ||
      DEFAULT_EVENT_BRANDING.primaryColor,
    secondaryColor:
      String(formData.get("secondaryColor") ?? DEFAULT_EVENT_BRANDING.secondaryColor).trim() ||
      DEFAULT_EVENT_BRANDING.secondaryColor,
    successColor:
      String(formData.get("successColor") ?? DEFAULT_EVENT_BRANDING.successColor).trim() ||
      DEFAULT_EVENT_BRANDING.successColor,
    sponsors,
    contactPhone: String(formData.get("contactPhone") ?? "").trim(),
    contactEmail: String(formData.get("contactEmail") ?? "").trim(),
    socialInstagram: String(formData.get("socialInstagram") ?? "").trim(),
    socialFacebook: String(formData.get("socialFacebook") ?? "").trim(),
    socialYoutube: String(formData.get("socialYoutube") ?? "").trim(),
    socialTiktok: String(formData.get("socialTiktok") ?? "").trim(),
  };

  await db.update(events).set({ branding }).where(eq(events.id, eventId));
  revalidatePublicEvent(eventId);
  return { ok: true };
}
