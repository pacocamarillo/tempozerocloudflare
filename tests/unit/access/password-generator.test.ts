import { describe, expect, it } from "vitest";
import { generateSecurePassword } from "@/modules/access/password-generator";

describe("generateSecurePassword", () => {
  it("genera al menos 16 caracteres distintos entre llamadas", () => {
    const first = generateSecurePassword();
    const second = generateSecurePassword(20);
    expect(first.length).toBeGreaterThanOrEqual(16);
    expect(second.length).toBe(20);
    expect(first).not.toBe(second);
  });
});
