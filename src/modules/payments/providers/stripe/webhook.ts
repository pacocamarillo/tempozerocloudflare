import { createHmac, timingSafeEqual } from "node:crypto";
import { stripeWebhookSecret } from "./client";

export function stripeSignatureValid(payload: string, header: string, secret: string): boolean {
  const timestamp = header
    .split(",")
    .map((part) => part.trim())
    .find((part) => part.startsWith("t="))
    ?.slice(2);
  const signatures = header
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  const expectedBuffer = Buffer.from(expected);
  return signatures.some((signature) => {
    const actual = Buffer.from(signature);
    if (actual.length !== expectedBuffer.length) return false;
    return timingSafeEqual(expectedBuffer, actual);
  });
}

export async function verifyStripeWebhook(request: Request): Promise<boolean> {
  const secret = stripeWebhookSecret();
  if (!secret) return false;
  const header = request.headers.get("stripe-signature") || "";
  const payload = await request.clone().text();
  return stripeSignatureValid(payload, header, secret);
}
