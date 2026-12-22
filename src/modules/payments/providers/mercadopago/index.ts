import type { PaymentProvider } from "@/modules/payments/domain/provider";
import type { CheckoutInput, CheckoutResult, PaymentResult, RefundResult } from "@/modules/payments/domain/types";
import { createMercadoPagoCheckout, getMercadoPagoPayment, refundMercadoPagoPayment } from "./checkout";
import { verifyMercadoPagoWebhook } from "./webhook";

export class MercadoPagoProvider implements PaymentProvider {
  readonly id = "mercadopago" as const;

  createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
    return createMercadoPagoCheckout(input);
  }

  getPayment(providerPaymentId: string, accessToken: string): Promise<PaymentResult> {
    return getMercadoPagoPayment(providerPaymentId, accessToken);
  }

  refundPayment(
    providerPaymentId: string,
    accessToken: string,
    amountCents?: number,
  ): Promise<RefundResult> {
    return refundMercadoPagoPayment(providerPaymentId, accessToken, amountCents);
  }

  verifyWebhook(request: Request): Promise<boolean> {
    return verifyMercadoPagoWebhook(request);
  }
}

export { beginMercadoPagoConnect, completeMercadoPagoConnect, disconnectMercadoPago } from "./oauth";
export { mercadopagoConfigured, mercadopagoEnv, platformAccessToken } from "./client";
