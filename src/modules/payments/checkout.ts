import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions, registrations } from "@/db/schema/events";
import { payments, purchases } from "@/db/schema/payments";
import { capacityAvailable, countActiveRegistrations } from "@/modules/events/capacity";
import { appUrl } from "@/lib/email";
import { resolveCheckoutCredentials } from "@/modules/payments/accounts";
import type { PaymentMethodId, PaymentProviderId } from "@/modules/payments/domain/types";
import { getPaymentProvider } from "@/modules/payments/providers/registry";
import { computeRegistrationTotal, listEnabledEventMethods } from "@/modules/payments/totals";

function isProviderMethod(method: PaymentMethodId): method is PaymentProviderId {
  return method === "mercadopago" || method === "stripe";
}

export async function startCheckout(input: {
  registrationId: string;
  method: PaymentMethodId;
}): Promise<{ ok: true; checkoutUrl: string; paymentId: string } | { ok: false; message: string }> {
  const breakdown = await computeRegistrationTotal(input.registrationId);
  if (!breakdown) return { ok: false, message: "No se encontró la inscripción." };
  if (breakdown.totalCents <= 0) {
    return { ok: false, message: "Esta inscripción no requiere pago en línea." };
  }

  const enabled = await listEnabledEventMethods(breakdown.eventId);
  if (!enabled.includes(input.method)) {
    return { ok: false, message: "Ese medio de pago no está habilitado para el evento." };
  }
  if (!isProviderMethod(input.method)) {
    return { ok: false, message: "Ese medio aún no admite checkout automático." };
  }

  const db = getDb();
  const [registration] = await db
    .select()
    .from(registrations)
    .where(eq(registrations.id, input.registrationId))
    .limit(1);
  if (!registration) return { ok: false, message: "Inscripción no encontrada." };
  if (registration.status === "confirmed") {
    return { ok: false, message: "Esta inscripción ya está pagada y confirmada." };
  }
  if (registration.status === "cancelled") {
    return { ok: false, message: "Esta inscripción está cancelada." };
  }

  const [competition] = await db
    .select()
    .from(competitions)
    .where(eq(competitions.id, registration.competitionId))
    .limit(1);
  if (!competition) return { ok: false, message: "Competencia no encontrada." };
  const used = await countActiveRegistrations(db, competition.id);
  if (!capacityAvailable(competition.capacity, used)) {
    return { ok: false, message: "Ya no hay cupo disponible." };
  }

  const existingPurchases = await db
    .select()
    .from(purchases)
    .where(eq(purchases.registrationId, registration.id));

  for (const purchase of existingPurchases) {
    if (purchase.status === "paid") {
      return { ok: false, message: "Esta inscripción ya tiene un pago aprobado." };
    }
    const openPayments = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.purchaseId, purchase.id),
          inArray(payments.status, ["pending", "approved"]),
        ),
      );
    const approved = openPayments.find((p) => p.status === "approved");
    if (approved) return { ok: false, message: "Esta inscripción ya tiene un pago aprobado." };
    const pending = openPayments.find((p) => p.status === "pending");
    if (pending && pending.method !== input.method) {
      return { ok: false, message: "Ya hay un pago pendiente con otro medio. Completa o cancela ese intento." };
    }
  }

  let purchase = existingPurchases.find((p) => p.status === "open");
  if (!purchase) {
    const [created] = await db
      .insert(purchases)
      .values({
        organizationId: breakdown.organizationId,
        eventId: breakdown.eventId,
        registrationId: registration.id,
        amountCents: breakdown.totalCents,
        currency: breakdown.currency,
        status: "open",
        breakdown: {
          competitionCents: breakdown.competitionCents,
          addOnsCents: breakdown.addOnsCents,
          competitionName: breakdown.competitionName,
          eventName: breakdown.eventName,
        },
      })
      .returning();
    purchase = created;
  } else if (purchase.amountCents !== breakdown.totalCents) {
    await db
      .update(purchases)
      .set({
        amountCents: breakdown.totalCents,
        breakdown: {
          competitionCents: breakdown.competitionCents,
          addOnsCents: breakdown.addOnsCents,
          competitionName: breakdown.competitionName,
          eventName: breakdown.eventName,
        },
      })
      .where(eq(purchases.id, purchase.id));
    purchase = { ...purchase, amountCents: breakdown.totalCents };
  }

  if (!purchase) return { ok: false, message: "No se pudo crear la compra." };

  const [payment] = await db
    .insert(payments)
    .values({
      purchaseId: purchase.id,
      method: input.method,
      amountCents: purchase.amountCents,
      currency: purchase.currency,
      status: "pending",
    })
    .returning();
  if (!payment) return { ok: false, message: "No se pudo crear el intento de pago." };

  let credentials;
  try {
    credentials = await resolveCheckoutCredentials(breakdown.organizationId, input.method);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "No hay cuenta de cobro configurada.",
    };
  }

  const provider = getPaymentProvider(input.method);
  const successUrl = appUrl(
    `/eventos/${breakdown.eventId}/pago?registrationId=${registration.id}&result=success`,
  );
  const failureUrl = appUrl(
    `/eventos/${breakdown.eventId}/pago?registrationId=${registration.id}&result=failure`,
  );
  const pendingUrl = appUrl(
    `/eventos/${breakdown.eventId}/pago?registrationId=${registration.id}&result=pending`,
  );

  try {
    const checkout = await provider.createCheckout({
      paymentId: payment.id,
      purchaseId: purchase.id,
      amountCents: purchase.amountCents,
      currency: purchase.currency,
      title: `${breakdown.eventName} — ${breakdown.competitionName}`,
      description: `Inscripción Tempozero`,
      payerEmail: registration.email,
      successUrl,
      failureUrl,
      pendingUrl,
      notificationUrl: appUrl(`/api/payments/webhook/${input.method}`),
      accessToken: credentials.accessToken,
      collectorId: credentials.collectorId,
    });
    await db
      .update(payments)
      .set({
        providerPayload: { preferenceId: checkout.providerCheckoutId },
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));
    return { ok: true, checkoutUrl: checkout.checkoutUrl, paymentId: payment.id };
  } catch (error) {
    await db
      .update(payments)
      .set({ status: "failed", updatedAt: new Date() })
      .where(eq(payments.id, payment.id));
    return {
      ok: false,
      message: error instanceof Error ? error.message : "No se pudo iniciar el checkout.",
    };
  }
}
