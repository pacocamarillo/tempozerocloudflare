import { describe, expect, it } from "vitest";
import { isPublicObjectKey, objectKeyFromStoredValue, publicObjectUrl } from "@/lib/stored-image";

describe("imágenes públicas en R2", () => {
  it("arma la URL del Worker para una clave pública", () => {
    expect(isPublicObjectKey("events/abc/banner.jpg")).toBe(true);
    expect(publicObjectUrl("events/abc/banner.jpg")).toBe(
      "/api/files?key=events%2Fabc%2Fbanner.jpg",
    );
  });

  it("deja intactas las data URL y recupera la clave desde la ruta pública", () => {
    expect(publicObjectUrl("data:image/png;base64,xx")).toBe("data:image/png;base64,xx");
    expect(objectKeyFromStoredValue("/api/files?key=site%2Forg%2Fcover.png")).toBe(
      "site/org/cover.png",
    );
  });
});
