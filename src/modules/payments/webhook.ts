import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { paymentAccounts, payments, purchases } from "@/db/schema/payments";
import { applyPaymentStatus } from "@/modules/payments/confirm";
import { decryptSecret } from "@/modules/payments/crypto";
import { resolveCheckoutCredentials } from "@/modules/payments/accounts";
import { getPaymentProvider } from "@/modules/payments/providers/registry";
import { platformAccessToken } from "@/modules/payments/providers/mercadopago";
import { stripeSignatureValid } from "@/modules/payments/providers/stripe";
import { stripeWebhookSecret } from "@/modules/payments/providers/stripe/client";

export async function handleMercadoPagoWebhook(request: Request): Promise<Response> {
  const provider = getPaymentProvider("mercadopago");
  const valid = await provider.verifyWebhook(request);
  if (!valid) {
    return Response.json({ ok: false, message: "Firma inválida" }, { status: 401 });
  }

  const url = new URL(request.url);
  let providerPaymentId =
    url.searchParams.get("data.id") || url.searchParams.get("id") || "";

  if (!providerPaymentId) {
    try {
      const body = (await request.json()) as { data?: { id?: string | number }; id?: string | number };
      providerPaymentId = String(body.data?.id ?? body.id ?? "");
    } catch {
      providerPaymentId = "";
    }
  }

  if (!providerPaymentId) {
    return Response.json({ ok: true, ignored: true });
  }

  const topic = url.searchParams.get("topic") || url.searchParams.get("type") || "payment";
  if (topic !== "payment" && topic !== "merchant_order") {
    return Response.json({ ok: true, ignored: true });
  }

  // Look up payment by external_reference after fetching from MP.
  // First try platform token; if the payment belongs to a connected account we may need org token.
  let accessToken = platformAccessToken();
  let result;
  try {
    result = await provider.getPayment(providerPaymentId, accessToken);
  } catch {
    // Fall through — try matching pending payments and use their org token.
    result = null;
  }

  const db = getDb();
  const externalRef =
    result && typeof result.raw.external_reference === "string"
      ? result.raw.external_reference
      : null;

  let paymentRow = externalRef
    ? (
        await db.select().from(payments).where(eq(payments.id, externalRef)).limit(1)
      )[0]
    : undefined;

  if (!paymentRow) {
    const [byProvider] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerPaymentId, providerPaymentId))
      .limit(1);
    paymentRow = byProvider;
  }

  if (!paymentRow) {
    return Response.json({ ok: true, ignored: true, reason: "payment_not_found" });
  }

  const [purchase] = await db
    .select()
    .from(purchases)
    .where(eq(purchases.id, paymentRow.purchaseId))
    .limit(1);
  if (!purchase) {
    return Response.json({ ok: false, message: "purchase_missing" }, { status: 404 });
  }

  const [account] = await db
    .select()
    .from(paymentAccounts)
    .where(eq(paymentAccounts.organizationId, purchase.organizationId))
    .limit(1);

  if (account?.accessTokenEnc) {
    accessToken = decryptSecret(account.accessTokenEnc);
    result = await provider.getPayment(providerPaymentId, accessToken);
  } else if (!result) {
    result = await provider.getPayment(providerPaymentId, accessToken);
  }

  const applied = await applyPaymentStatus({
    paymentId: paymentRow.id,
    status: result.status,
    providerPaymentId: result.providerPaymentId,
    amountCents: result.amountCents,
    currency: result.currency,
    collectorId: result.collectorId,
    expectedCollectorId: account?.externalAccountId ?? null,
    raw: result.raw,
  });

  if (!applied.ok) {
    return Response.json({ ok: false, message: applied.message }, { status: 409 });
  }
  return Response.json({ ok: true, alreadyHandled: applied.alreadyHandled });
}

export async function handleStripeWebhook(request: Request): Promise<Response> {
  const raw = await request.text();
  const secret = stripeWebhookSecret();
  const header = request.headers.get("stripe-signature") || "";
  if (!secret || !stripeSignatureValid(raw, header, secret)) {
    return Response.json({ ok: false, message: "Firma inválida" }, { status: 401 });
  }

  let event: {
    type?: string;
    data?: { object?: { id?: string; client_reference_id?: string | null } };
  };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return Response.json({ ok: false, message: "JSON inválido" }, { status: 400 });
  }
  if (!event.type?.startsWith("checkout.session.")) {
    return Response.json({ ok: true, ignored: true });
  }
  const sessionId = event.data?.object?.id ?? "";
  const paymentId = event.data?.object?.client_reference_id ?? "";
  if (!sessionId || !paymentId) return Response.json({ ok: true, ignored: true });

  const db = getDb();
  const [paymentRow] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!paymentRow) return Response.json({ ok: true, ignored: true, reason: "payment_not_found" });
  const [purchase] = await db.select().from(purchases).where(eq(purchases.id, paymentRow.purchaseId)).limit(1);
  if (!purchase) return Response.json({ ok: false, message: "purchase_missing" }, { status: 404 });

  const credentials = await resolveCheckoutCredentials(purchase.organizationId, "stripe");
  const provider = getPaymentProvider("stripe");
  const result = await provider.getPayment(sessionId, credentials.accessToken);
  const applied = await applyPaymentStatus({
    paymentId: paymentRow.id,
    status: result.status,
    providerPaymentId: result.providerPaymentId,
    amountCents: result.amountCents,
    currency: result.currency,
    collectorId: result.collectorId,
    expectedCollectorId: credentials.collectorId,
    raw: result.raw,
  });
  if (!applied.ok) {
    return Response.json({ ok: false, message: applied.message }, { status: 409 });
  }
  return Response.json({ ok: true, alreadyHandled: applied.alreadyHandled });
}
