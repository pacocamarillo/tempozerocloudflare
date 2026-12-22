import { describe, expect, it } from "vitest";
import {
  validateRegistrationAttachmentKey,
  validateRegistrationPhotoKey,
} from "@/lib/r2";

describe("clave de foto en R2", () => {
  it("acepta keys de registrations con uuid y extensión válida", () => {
    expect(
      validateRegistrationPhotoKey("registrations/550e8400-e29b-41d4-a716-446655440000.jpg"),
    ).toBe(true);
    expect(
      validateRegistrationPhotoKey("registrations/550e8400-e29b-41d4-a716-446655440000.png"),
    ).toBe(true);
    expect(
      validateRegistrationPhotoKey("registrations/550e8400-e29b-41d4-a716-446655440000.webp"),
    ).toBe(true);
  });

  it("rechaza rutas ajenas o extensiones no permitidas", () => {
    expect(validateRegistrationPhotoKey("../secret.jpg")).toBe(false);
    expect(validateRegistrationPhotoKey("other/550e8400-e29b-41d4-a716-446655440000.jpg")).toBe(
      false,
    );
    expect(
      validateRegistrationPhotoKey("registrations/550e8400-e29b-41d4-a716-446655440000.gif"),
    ).toBe(false);
    expect(validateRegistrationPhotoKey("")).toBe(false);
  });
});

describe("clave de archivo de pago en R2", () => {
  it("acepta PDF e imágenes bajo registration-files", () => {
    expect(
      validateRegistrationAttachmentKey(
        "registration-files/550e8400-e29b-41d4-a716-446655440000.pdf",
      ),
    ).toBe(true);
    expect(
      validateRegistrationAttachmentKey(
        "registration-files/550e8400-e29b-41d4-a716-446655440000.jpg",
      ),
    ).toBe(true);
  });

  it("rechaza keys de foto u otras rutas", () => {
    expect(
      validateRegistrationAttachmentKey("registrations/550e8400-e29b-41d4-a716-446655440000.jpg"),
    ).toBe(false);
    expect(validateRegistrationAttachmentKey("")).toBe(false);
  });
});
