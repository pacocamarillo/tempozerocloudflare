import type { CheckoutInput, CheckoutResult, PaymentResult, RefundResult } from "./types";

/**
 * Provider-agnostic payment adapter.
 * Registration/checkout code must depend on this interface, never on a vendor SDK.
 */
export interface PaymentProvider {
  readonly id: "mercadopago" | "stripe";

  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;

  getPayment(providerPaymentId: string, accessToken: string): Promise<PaymentResult>;

  refundPayment(
    providerPaymentId: string,
    accessToken: string,
    amountCents?: number,
  ): Promise<RefundResult>;

  verifyWebhook(request: Request): Promise<boolean>;
}
