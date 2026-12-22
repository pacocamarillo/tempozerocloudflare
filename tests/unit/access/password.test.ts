import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/access/password";

describe("hash de contraseña", () => {
  it("genera un hash argon2id y lo verifica", async () => {
    const hash = await hashPassword("clave-segura");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "clave-segura")).toBe(true);
    expect(await verifyPassword(hash, "otra-clave")).toBe(false);
  });
});
