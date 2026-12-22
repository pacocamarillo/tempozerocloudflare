import { describe, expect, it } from "vitest";
import { getPaymentProvider } from "@/modules/payments/providers/registry";

describe("payment provider registry", () => {
  it("returns Mercado Pago without coupling callers to the SDK", () => {
    const provider = getPaymentProvider("mercadopago");
    expect(provider.id).toBe("mercadopago");
    expect(typeof provider.createCheckout).toBe("function");
    expect(typeof provider.verifyWebhook).toBe("function");
  });

  it("returns Stripe through the same provider interface", () => {
    const provider = getPaymentProvider("stripe");
    expect(provider.id).toBe("stripe");
    expect(typeof provider.createCheckout).toBe("function");
    expect(typeof provider.verifyWebhook).toBe("function");
  });
});
