import { handleMercadoPagoWebhook } from "@/modules/payments/webhook";

export async function POST(request: Request) {
  return handleMercadoPagoWebhook(request);
}

export async function GET(request: Request) {
  return handleMercadoPagoWebhook(request);
}
