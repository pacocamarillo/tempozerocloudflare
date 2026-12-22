import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { paymentAccounts } from "@/db/schema/payments";
import { decryptSecret } from "@/modules/payments/crypto";
import type { PaymentProviderId } from "@/modules/payments/domain/types";
import { platformAccessToken } from "@/modules/payments/providers/mercadopago";
import { stripeSecretKey } from "@/modules/payments/providers/stripe";

export type OrgPaymentAccount = {
  id: string;
  organizationId: string;
  provider: PaymentProviderId;
  externalAccountId: string | null;
  chargesEnabled: boolean;
  connectedAt: Date | null;
  publicKey: string | null;
};

export async function listOrgPaymentAccounts(organizationId: string): Promise<OrgPaymentAccount[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(paymentAccounts)
    .where(and(eq(paymentAccounts.organizationId, organizationId), isNull(paymentAccounts.disconnectedAt)));
  return rows
    .filter((row) => row.chargesEnabled)
    .map((row) => ({
      id: row.id,
      organizationId: row.organizationId,
      provider: row.provider as PaymentProviderId,
      externalAccountId: row.externalAccountId,
      chargesEnabled: row.chargesEnabled,
      connectedAt: row.connectedAt,
      publicKey: row.publicKey,
    }));
}

export async function getOrgProviderAccount(
  organizationId: string,
  provider: PaymentProviderId,
): Promise<(OrgPaymentAccount & { accessToken: string }) | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(paymentAccounts)
    .where(
      and(
        eq(paymentAccounts.organizationId, organizationId),
        eq(paymentAccounts.provider, provider),
        eq(paymentAccounts.chargesEnabled, true),
      ),
    )
    .limit(1);
  if (!row?.accessTokenEnc) return null;
  return {
    id: row.id,
    organizationId: row.organizationId,
    provider: row.provider as PaymentProviderId,
    externalAccountId: row.externalAccountId,
    chargesEnabled: row.chargesEnabled,
    connectedAt: row.connectedAt,
    publicKey: row.publicKey,
    accessToken: decryptSecret(row.accessTokenEnc),
  };
}

/**
 * Resolves the access token that receives funds for an organization.
 * Connected org account wins; otherwise Tempozero platform token (own organizer).
 */
export async function resolveCheckoutCredentials(
  organizationId: string,
  provider: PaymentProviderId,
): Promise<{ accessToken: string; collectorId: string | null; accountId: string | null }> {
  const orgAccount = await getOrgProviderAccount(organizationId, provider);
  if (orgAccount) {
    return {
      accessToken: orgAccount.accessToken,
      collectorId: orgAccount.externalAccountId,
      accountId: orgAccount.id,
    };
  }
  if (provider === "mercadopago") {
    return { accessToken: platformAccessToken(), collectorId: null, accountId: null };
  }
  if (provider === "stripe") {
    return { accessToken: stripeSecretKey(), collectorId: null, accountId: null };
  }
  throw new Error(`No hay cuenta de ${provider} conectada para esta organización.`);
}
