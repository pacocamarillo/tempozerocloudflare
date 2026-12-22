export type PaymentProviderId = "mercadopago" | "stripe";

export type PaymentMethodId = PaymentProviderId | "transfer" | "cash_on_event";

export type PaymentStatus = "pending" | "approved" | "failed" | "rejected";

export type PurchaseStatus = "open" | "paid" | "cancelled";

export type CheckoutInput = {
  /** Internal payment row id — also used as external reference. */
  paymentId: string;
  purchaseId: string;
  amountCents: number;
  currency: string;
  title: string;
  description: string;
  payerEmail: string;
  successUrl: string;
  failureUrl: string;
  pendingUrl: string;
  notificationUrl: string;
  /** Decrypted seller access token (org account). Falls back to platform token. */
  accessToken: string;
  /** MP collector / connected account id when marketplace. */
  collectorId?: string | null;
};

export type CheckoutResult = {
  checkoutUrl: string;
  providerCheckoutId: string;
};

export type PaymentResult = {
  providerPaymentId: string;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  collectorId?: string | null;
  raw: Record<string, unknown>;
};

export type RefundResult = {
  providerRefundId: string;
  status: string;
};
