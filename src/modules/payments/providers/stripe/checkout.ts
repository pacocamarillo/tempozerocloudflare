import type { CheckoutInput, CheckoutResult, PaymentResult, RefundResult } from "@/modules/payments/domain/types";
import { stripeForm } from "./client";

type StripeSession = {
  id: string;
  url?: string | null;
  payment_status?: string;
  status?: string;
  amount_total?: number | null;
  currency?: string | null;
  payment_intent?: string | { id?: string } | null;
  client_reference_id?: string | null;
};

type StripePaymentIntent = {
  id: string;
  status?: string;
  amount?: number;
  currency?: string;
};

type StripeRefund = {
  id: string;
  status?: string;
};

export async function createStripeCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", input.successUrl);
  body.set("cancel_url", input.failureUrl);
  body.set("customer_email", input.payerEmail);
  body.set("client_reference_id", input.paymentId);
  body.set("metadata[payment_id]", input.paymentId);
  body.set("metadata[purchase_id]", input.purchaseId);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
  body.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
  body.set("line_items[0][price_data][product_data][name]", input.title);
  body.set("line_items[0][price_data][product_data][description]", input.description);

  const session = await stripeForm<StripeSession>("/v1/checkout/sessions", {
    method: "POST",
    accessToken: input.accessToken,
    body,
  });
  if (!session.url) throw new Error("Stripe no devolvió URL de checkout.");
  return { checkoutUrl: session.url, providerCheckoutId: session.id };
}

function mapSessionStatus(session: StripeSession): PaymentResult["status"] {
  if (session.payment_status === "paid" || session.payment_status === "no_payment_required") return "approved";
  if (session.status === "expired") return "rejected";
  return "pending";
}

function mapIntentStatus(status: string | undefined): PaymentResult["status"] {
  if (status === "succeeded") return "approved";
  if (status === "canceled") return "rejected";
  if (status === "requires_payment_method") return "failed";
  return "pending";
}

export async function getStripePayment(
  providerPaymentId: string,
  accessToken: string,
): Promise<PaymentResult> {
  if (providerPaymentId.startsWith("pi_")) {
    const intent = await stripeForm<StripePaymentIntent>(`/v1/payment_intents/${providerPaymentId}`, {
      method: "GET",
      accessToken,
    });
    return {
      providerPaymentId: intent.id,
      status: mapIntentStatus(intent.status),
      amountCents: Number(intent.amount ?? 0),
      currency: String(intent.currency || "mxn").toUpperCase(),
      collectorId: null,
      raw: intent as unknown as Record<string, unknown>,
    };
  }

  const session = await stripeForm<StripeSession>(`/v1/checkout/sessions/${providerPaymentId}`, {
    method: "GET",
    accessToken,
  });
  const intentId =
    typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  return {
    providerPaymentId: intentId || session.id,
    status: mapSessionStatus(session),
    amountCents: Number(session.amount_total ?? 0),
    currency: String(session.currency || "mxn").toUpperCase(),
    collectorId: null,
    raw: session as unknown as Record<string, unknown>,
  };
}

export async function refundStripePayment(
  providerPaymentId: string,
  accessToken: string,
  amountCents?: number,
): Promise<RefundResult> {
  const paymentIntent = providerPaymentId.startsWith("pi_")
    ? providerPaymentId
    : await paymentIntentFromSession(providerPaymentId, accessToken);
  if (!paymentIntent) throw new Error("Stripe no tiene un pago que reembolsar.");
  const body = new URLSearchParams();
  body.set("payment_intent", paymentIntent);
  if (amountCents != null) body.set("amount", String(amountCents));
  const refund = await stripeForm<StripeRefund>("/v1/refunds", {
    method: "POST",
    accessToken,
    body,
  });
  return { providerRefundId: refund.id, status: String(refund.status || "unknown") };
}

async function paymentIntentFromSession(sessionId: string, accessToken: string): Promise<string> {
  const session = await stripeForm<StripeSession>(`/v1/checkout/sessions/${sessionId}`, {
    method: "GET",
    accessToken,
  });
  if (typeof session.payment_intent === "string") return session.payment_intent;
  return session.payment_intent?.id ?? "";
}
