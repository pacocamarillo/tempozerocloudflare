import { afterEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/modules/payments/crypto";

describe("payment credential crypto", () => {
  const previous = process.env.AUTH_SECRET;

  afterEach(() => {
    process.env.AUTH_SECRET = previous;
  });

  it("round-trips secrets", () => {
    process.env.AUTH_SECRET = "test-auth-secret-for-payments";
    const enc = encryptSecret("APP_USR-test-token");
    expect(enc.split(".")).toHaveLength(3);
    expect(decryptSecret(enc)).toBe("APP_USR-test-token");
  });
});
