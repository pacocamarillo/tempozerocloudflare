import type { CheckoutInput, CheckoutResult, PaymentResult, RefundResult } from "@/modules/payments/domain/types";
import { mpFetch } from "./client";

type PreferenceResponse = {
  id: string;
  init_point?: string;
  sandbox_init_point?: string;
};

export async function createMercadoPagoCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const amount = Number((input.amountCents / 100).toFixed(2));
  const body = {
    external_reference: input.paymentId,
    notification_url: input.notificationUrl,
    auto_return: "approved",
    back_urls: {
      success: input.successUrl,
      failure: input.failureUrl,
      pending: input.pendingUrl,
    },
    payer: { email: input.payerEmail },
    items: [
      {
        id: input.purchaseId,
        title: input.title,
        description: input.description,
        quantity: 1,
        unit_price: amount,
        currency_id: input.currency,
      },
    ],
    metadata: {
      payment_id: input.paymentId,
      purchase_id: input.purchaseId,
    },
  };

  const preference = await mpFetch<PreferenceResponse>("/checkout/preferences", {
    method: "POST",
    accessToken: input.accessToken,
    body: JSON.stringify(body),
  });

  const checkoutUrl = preference.init_point || preference.sandbox_init_point;
  if (!checkoutUrl) {
    throw new Error("Mercado Pago no devolvió URL de checkout.");
  }
  return { checkoutUrl, providerCheckoutId: preference.id };
}

function mapStatus(status: string | undefined): PaymentResult["status"] {
  switch (status) {
    case "approved":
      return "approved";
    case "rejected":
    case "cancelled":
      return "rejected";
    case "refunded":
    case "charged_back":
      return "failed";
    default:
      return "pending";
  }
}

export async function getMercadoPagoPayment(
  providerPaymentId: string,
  accessToken: string,
): Promise<PaymentResult> {
  const data = await mpFetch<{
    id: number | string;
    status?: string;
    transaction_amount?: number;
    currency_id?: string;
    collector_id?: number | string;
  }>(`/v1/payments/${providerPaymentId}`, {
    method: "GET",
    accessToken,
  });

  return {
    providerPaymentId: String(data.id),
    status: mapStatus(data.status),
    amountCents: Math.round(Number(data.transaction_amount ?? 0) * 100),
    currency: String(data.currency_id || "MXN"),
    collectorId: data.collector_id != null ? String(data.collector_id) : null,
    raw: data as unknown as Record<string, unknown>,
  };
}

export async function refundMercadoPagoPayment(
  providerPaymentId: string,
  accessToken: string,
  amountCents?: number,
): Promise<RefundResult> {
  const body =
    amountCents != null
      ? JSON.stringify({ amount: Number((amountCents / 100).toFixed(2)) })
      : undefined;
  const data = await mpFetch<{ id: number | string; status?: string }>(
    `/v1/payments/${providerPaymentId}/refunds`,
    {
      method: "POST",
      accessToken,
      body,
    },
  );
  return { providerRefundId: String(data.id), status: String(data.status || "unknown") };
}
