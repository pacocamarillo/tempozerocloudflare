import { readImageSize } from "@/modules/events/event-image";
import type { ActionResult } from "@/modules/events/types";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const COVER_MIN_WIDTH = 1200;
const COVER_MIN_HEIGHT = 630;

const MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
} as const;

type SiteImage = { ext: keyof typeof MIME_BY_EXT; width: number; height: number };

/** Detecta PNG o JPG por su contenido (no por la extensión del archivo). */
function detectSiteImage(bytes: Uint8Array): SiteImage | null {
  const size = readImageSize(bytes);
  if (!size || size.ext === "gif") return null;
  return { ext: size.ext, width: size.width, height: size.height };
}

function checkImage(bytes: Uint8Array, noun: "logo" | "imagen"): ActionResult<{ image: SiteImage }> {
  const article = noun === "logo" ? "El" : "La";
  if (bytes.byteLength === 0) return { ok: false, message: `Selecciona ${noun === "logo" ? "un" : "una"} ${noun} PNG o JPG.` };
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { ok: false, message: `${article} ${noun} no puede superar 2 MB.` };
  const image = detectSiteImage(bytes);
  if (!image) return { ok: false, message: `${article} ${noun} debe ser PNG o JPG.` };
  return { ok: true, image };
}

export function toSiteImageDataUrl(bytes: Uint8Array) {
  const mime = MIME_BY_EXT[detectSiteImage(bytes)?.ext ?? "png"];
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

export function siteImageExt(bytes: Uint8Array): "png" | "jpg" {
  return detectSiteImage(bytes)?.ext ?? "png";
}

export async function storeSiteImage(key: string, bytes: Uint8Array): Promise<string> {
  const image = detectSiteImage(bytes);
  const mime = MIME_BY_EXT[image?.ext ?? "png"];
  const { storePublicImage } = await import("@/lib/r2");
  const stored = await storePublicImage({ key, bytes, contentType: mime });
  return stored ?? toSiteImageDataUrl(bytes);
}

export function validateSiteLogo(bytes: Uint8Array): ActionResult {
  const check = checkImage(bytes, "logo");
  return check.ok ? { ok: true } : check;
}

export function validateCoverImage(bytes: Uint8Array): ActionResult {
  const check = checkImage(bytes, "imagen");
  if (!check.ok) return check;
  const { width, height } = check.image;
  if (width < COVER_MIN_WIDTH || height < COVER_MIN_HEIGHT) {
    return {
      ok: false,
      message: `La imagen debe medir al menos ${COVER_MIN_WIDTH}×${COVER_MIN_HEIGHT} px. Esta mide ${width}×${height} px.`,
    };
  }
  return { ok: true };
}
