import { beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.fn();

vi.mock("@/db/client", () => ({
  getDb: () => ({ execute }),
}));

const { hashPassword, verifyPassword } = await import("@/modules/access/password");

describe("hash de contraseña", () => {
  beforeEach(() => {
    execute.mockReset();
  });

  it("genera un hash bcrypt con pgcrypto y lo verifica", async () => {
    const stored = "$2a$10$abcdefghijklmnopqrstuuC8examplehashvalueforunitest12";
    execute.mockResolvedValueOnce([{ hash: stored }]);
    const hash = await hashPassword("clave-segura");
    expect(hash).toBe(stored);
    expect(execute).toHaveBeenCalledTimes(1);

    execute.mockResolvedValueOnce([{ matches: true }]);
    expect(await verifyPassword(hash, "clave-segura")).toBe(true);

    execute.mockResolvedValueOnce([{ matches: false }]);
    expect(await verifyPassword(hash, "otra-clave")).toBe(false);
  });

  it("rechaza hashes que no son bcrypt", async () => {
    expect(await verifyPassword("$argon2id$v=19$m=19456,t=2,p=1$abc$def", "clave-segura")).toBe(false);
    expect(execute).not.toHaveBeenCalled();
  });
});
