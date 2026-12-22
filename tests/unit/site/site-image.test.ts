import { describe, expect, it } from "vitest";
import { toSiteImageDataUrl, validateCoverImage, validateSiteLogo } from "@/modules/site/site-image";

function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
  bytes[16] = (width >>> 24) & 255;
  bytes[17] = (width >>> 16) & 255;
  bytes[18] = (width >>> 8) & 255;
  bytes[19] = width & 255;
  bytes[20] = (height >>> 24) & 255;
  bytes[21] = (height >>> 16) & 255;
  bytes[22] = (height >>> 8) & 255;
  bytes[23] = height & 255;
  return bytes;
}

/** JPEG mínimo: SOI + APP0 + SOF0 con las medidas indicadas. */
function jpeg(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(40);
  bytes.set([0xff, 0xd8], 0);
  bytes.set([0xff, 0xe0, 0x00, 0x10], 2);
  bytes.set([0xff, 0xc0, 0x00, 0x11, 0x08], 20);
  bytes[25] = (height >>> 8) & 255;
  bytes[26] = height & 255;
  bytes[27] = (width >>> 8) & 255;
  bytes[28] = width & 255;
  return bytes;
}

function gif(): Uint8Array {
  const bytes = new Uint8Array(16);
  bytes.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x40, 0x06, 0x76, 0x03], 0);
  return bytes;
}

describe("logo y portada del sitio", () => {
  it("acepta logos PNG y JPG", () => {
    expect(validateSiteLogo(png(300, 100)).ok).toBe(true);
    expect(validateSiteLogo(jpeg(300, 100)).ok).toBe(true);
  });

  it("rechaza archivos que no son PNG ni JPG", () => {
    const text = validateSiteLogo(new Uint8Array([1, 2, 3, 4]));
    const animated = validateSiteLogo(gif());
    expect(text.ok).toBe(false);
    expect(animated.ok).toBe(false);
    if (!text.ok) expect(text.message).toContain("PNG o JPG");
  });

  it("rechaza archivos vacíos y de más de 2 MB", () => {
    expect(validateSiteLogo(new Uint8Array()).ok).toBe(false);
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(png(300, 100), 0);
    const result = validateSiteLogo(big);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("2 MB");
  });

  it("acepta una portada PNG o JPG de al menos 1200×630", () => {
    expect(validateCoverImage(png(1200, 630)).ok).toBe(true);
    expect(validateCoverImage(jpeg(1600, 900)).ok).toBe(true);
  });

  it("rechaza una portada menor a 1200×630", () => {
    const png800 = validateCoverImage(png(800, 400));
    const jpg800 = validateCoverImage(jpeg(800, 400));
    expect(png800.ok).toBe(false);
    expect(jpg800.ok).toBe(false);
    if (!jpg800.ok) expect(jpg800.message).toContain("800×400");
  });

  it("guarda cada imagen con su tipo MIME real", () => {
    expect(toSiteImageDataUrl(png(10, 10))).toMatch(/^data:image\/png;base64,/);
    expect(toSiteImageDataUrl(jpeg(10, 10))).toMatch(/^data:image\/jpeg;base64,/);
  });
});
