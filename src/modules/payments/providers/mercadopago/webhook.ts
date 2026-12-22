import { createHmac, timingSafeEqual } from "node:crypto";
import { mercadopagoEnv } from "./client";

/**
 * Verifies Mercado Pago webhook authenticity.
 * Prefer x-signature when MP_WEBHOOK_SECRET is set; otherwise accept only when secret is unset (dev).
 */
export async function verifyMercadoPagoWebhook(request: Request): Promise<boolean> {
  const secret = mercadopagoEnv().webhookSecret;
  if (!secret) {
    // Dev/local without secret: still require a recognizable MP notification shape.
    const url = new URL(request.url);
    return Boolean(url.searchParams.get("data.id") || url.searchParams.get("id"));
  }

  const signatureHeader = request.headers.get("x-signature") || "";
  const requestId = request.headers.get("x-request-id") || "";
  const url = new URL(request.url);
  const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || "";
  if (!signatureHeader || !dataId) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [k, v] = part.trim().split("=");
      return [k, v];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
  } catch {
    return false;
  }
}
