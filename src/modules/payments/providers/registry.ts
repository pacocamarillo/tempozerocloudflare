import type { PaymentProvider } from "@/modules/payments/domain/provider";
import type { PaymentProviderId } from "@/modules/payments/domain/types";
import { MercadoPagoProvider } from "./mercadopago";
import { StripeProvider } from "./stripe";

const providers: Record<PaymentProviderId, PaymentProvider | null> = {
  mercadopago: new MercadoPagoProvider(),
  stripe: new StripeProvider(),
};

export function getPaymentProvider(id: PaymentProviderId): PaymentProvider {
  const provider = providers[id];
  if (!provider) {
    throw new Error(`Proveedor de pago "${id}" aún no está implementado.`);
  }
  return provider;
}
