import { handleStripeWebhook } from "@/modules/payments/webhook";

export async function POST(request: Request) {
  return handleStripeWebhook(request);
}
