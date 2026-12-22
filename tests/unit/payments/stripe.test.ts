import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { CheckoutInput } from "@/modules/payments/domain/types";
import { createStripeCheckout, getStripePayment } from "@/modules/payments/providers/stripe/checkout";
import { readStripeSecretKey, readStripeWebhookSecret } from "@/modules/payments/providers/stripe/client";
import { stripeSignatureValid } from "@/modules/payments/providers/stripe/webhook";

const checkoutInput: CheckoutInput = {
  paymentId: "pay_1",
  purchaseId: "purchase_1",
  amountCents: 15000,
  currency: "MXN",
  title: "Carrera — 10K",
  description: "Inscripción Tempozero",
  payerEmail: "ana@example.com",
  successUrl: "https://tempozero.site/ok",
  failureUrl: "https://tempozero.site/fail",
  pendingUrl: "https://tempozero.site/pending",
  notificationUrl: "https://tempozero.site/api/payments/webhook/stripe",
  accessToken: "sk_test_example",
};

describe("stripe", () => {
  it("crea una sesión de Checkout y mapea el pago aprobado", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const href = String(url);
      if (href.endsWith("/v1/checkout/sessions") && init?.method === "POST") {
        const body = decodeURIComponent(String(init.body));
        expect(body).toContain("unit_amount]=15000");
        expect(body).toContain("currency]=mxn");
        expect(body).toContain("client_reference_id=pay_1");
        expect(init.headers).toMatchObject({ Authorization: "Bearer sk_test_example" });
        return Response.json({ id: "cs_test", url: "https://checkout.stripe.com/c/pay/cs_test" });
      }
      if (href.endsWith("/v1/checkout/sessions/cs_test")) {
        return Response.json({
          id: "cs_test",
          payment_status: "paid",
          status: "complete",
          amount_total: 15000,
          currency: "mxn",
          payment_intent: "pi_test",
          client_reference_id: "pay_1",
        });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    try {
      const created = await createStripeCheckout(checkoutInput);
      expect(created).toEqual({
        checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test",
        providerCheckoutId: "cs_test",
      });
      const payment = await getStripePayment("cs_test", "sk_test_example");
      expect(payment.status).toBe("approved");
      expect(payment.amountCents).toBe(15000);
      expect(payment.providerPaymentId).toBe("pi_test");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("usa la clave live de Vercel en producción y la de sandbox fuera", () => {
    expect(
      readStripeSecretKey({
        VERCEL_ENV: "production",
        STRIPE_SECRET_KEY_LIVE: "sk_live_example",
        STRIPE_SECRET_KEY: "sk_test_example",
      }),
    ).toBe("sk_live_example");
    expect(
      readStripeSecretKey({
        VERCEL_ENV: "preview",
        STRIPE_SECRET_KEY_LIVE: "sk_live_example",
        STRIPE_SECRET_KEY: "sk_test_example",
      }),
    ).toBe("sk_test_example");
    expect(readStripeWebhookSecret({ VERCEL_ENV: "production", STRIPE_WEBHOOK_SECRET_LIVE: "whsec_live" })).toBe(
      "whsec_live",
    );
  });

  it("acepta la firma del webhook y rechaza una alterada", () => {
    const payload = JSON.stringify({ type: "checkout.session.completed" });
    const secret = "whsec_test";
    const signature = createHmac("sha256", secret).update(`1700000000.${payload}`).digest("hex");
    expect(stripeSignatureValid(payload, `t=1700000000,v1=${signature}`, secret)).toBe(true);
    expect(stripeSignatureValid(payload, "t=1700000000,v1=00", secret)).toBe(false);
    expect(stripeSignatureValid(payload, `t=1700000000,v1=${signature}`, "")).toBe(false);
  });
});