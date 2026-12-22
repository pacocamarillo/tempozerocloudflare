import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { paymentAccounts, paymentOauthStates } from "@/db/schema/payments";
import { appUrl } from "@/lib/email";
import { encryptSecret } from "@/modules/payments/crypto";
import { mercadopagoEnv } from "./client";

const STATE_TTL_MS = 15 * 60 * 1000;

function signState(raw: string): string {
  const secret = mercadopagoEnv().oauthStateSecret;
  if (!secret) throw new Error("MP_OAUTH_STATE_SECRET or AUTH_SECRET is required");
  return createHmac("sha256", secret).update(raw).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function mercadopagoRedirectUri(): string {
  return appUrl("/api/integrations/mercadopago/callback");
}

export async function beginMercadoPagoConnect(organizationId: string): Promise<{ url: string }> {
  const env = mercadopagoEnv();
  if (!env.clientId || !env.clientSecret) {
    throw new Error("Mercado Pago OAuth no está configurado (MP_CLIENT_ID / MP_CLIENT_SECRET).");
  }
  const nonce = randomBytes(24).toString("base64url");
  const signature = signState(nonce);
  const state = `${nonce}.${signature}`;
  const db = getDb();
  await db.insert(paymentOauthStates).values({
    state,
    organizationId,
    provider: "mercadopago",
    expiresAt: new Date(Date.now() + STATE_TTL_MS),
  });
  const params = new URLSearchParams({
    client_id: env.clientId,
    response_type: "code",
    platform_id: "mp",
    state,
    redirect_uri: mercadopagoRedirectUri(),
  });
  return { url: `https://auth.mercadopago.com.mx/authorization?${params.toString()}` };
}

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  public_key?: string;
  user_id?: number | string;
};

export async function completeMercadoPagoConnect(input: {
  code: string;
  state: string;
}): Promise<{ ok: true; organizationId: string } | { ok: false; message: string }> {
  const env = mercadopagoEnv();
  const [nonce, signature] = input.state.split(".");
  if (!nonce || !signature || !safeEqual(signature, signState(nonce))) {
    return { ok: false, message: "Estado OAuth inválido." };
  }

  const db = getDb();
  const [row] = await db
    .select()
    .from(paymentOauthStates)
    .where(eq(paymentOauthStates.state, input.state))
    .limit(1);
  if (!row) return { ok: false, message: "Estado OAuth desconocido." };
  if (row.usedAt) return { ok: false, message: "El código OAuth ya fue utilizado." };
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, message: "El estado OAuth expiró." };

  await db
    .update(paymentOauthStates)
    .set({ usedAt: new Date() })
    .where(eq(paymentOauthStates.id, row.id));

  const tokenRes = await fetch("https://api.mercadopago.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: env.clientId,
      client_secret: env.clientSecret,
      grant_type: "authorization_code",
      code: input.code,
      redirect_uri: mercadopagoRedirectUri(),
    }),
  });
  if (!tokenRes.ok) {
    const body = await tokenRes.text();
    return {
      ok: false,
      message: `No se pudo intercambiar el código OAuth (${tokenRes.status}). ${body.slice(0, 200)}`,
    };
  }
  const tokens = (await tokenRes.json()) as TokenResponse;
  if (!tokens.access_token) {
    return { ok: false, message: "Mercado Pago no devolvió access_token." };
  }

  const now = new Date();
  const values = {
    organizationId: row.organizationId,
    provider: "mercadopago",
    externalAccountId: tokens.user_id != null ? String(tokens.user_id) : null,
    accessTokenEnc: encryptSecret(tokens.access_token),
    refreshTokenEnc: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
    publicKey: tokens.public_key ?? null,
    chargesEnabled: true,
    connectedAt: now,
    disconnectedAt: null,
  };

  await db
    .insert(paymentAccounts)
    .values(values)
    .onConflictDoUpdate({
      target: [paymentAccounts.organizationId, paymentAccounts.provider],
      set: {
        externalAccountId: values.externalAccountId,
        accessTokenEnc: values.accessTokenEnc,
        refreshTokenEnc: values.refreshTokenEnc,
        publicKey: values.publicKey,
        chargesEnabled: values.chargesEnabled,
        connectedAt: values.connectedAt,
        disconnectedAt: values.disconnectedAt,
      },
    });

  return { ok: true, organizationId: row.organizationId };
}

export async function disconnectMercadoPago(organizationId: string): Promise<void> {
  const db = getDb();
  await db
    .update(paymentAccounts)
    .set({
      chargesEnabled: false,
      disconnectedAt: new Date(),
      accessTokenEnc: null,
      refreshTokenEnc: null,
    })
    .where(
      and(eq(paymentAccounts.organizationId, organizationId), eq(paymentAccounts.provider, "mercadopago")),
    );
}
