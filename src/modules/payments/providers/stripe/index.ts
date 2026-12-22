import type { PaymentProvider } from "@/modules/payments/domain/provider";
import type { CheckoutInput, CheckoutResult, PaymentResult, RefundResult } from "@/modules/payments/domain/types";
import { createStripeCheckout, getStripePayment, refundStripePayment } from "./checkout";
import { verifyStripeWebhook } from "./webhook";

export class StripeProvider implements PaymentProvider {
  readonly id = "stripe" as const;

  createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    return createStripeCheckout(input);
  }

  getPayment(providerPaymentId: string, accessToken: string): Promise<PaymentResult> {
    return getStripePayment(providerPaymentId, accessToken);
  }

  refundPayment(
    providerPaymentId: string,
    accessToken: string,
    amountCents?: number,
  ): Promise<RefundResult> {
    return refundStripePayment(providerPaymentId, accessToken, amountCents);
  }

  verifyWebhook(request: Request): Promise<boolean> {
    return verifyStripeWebhook(request);
  }
}

export { stripeConfigured, stripeSecretKey } from "./client";
export { stripeSignatureValid } from "./webhook";
