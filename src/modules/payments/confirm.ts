import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { events, registrations } from "@/db/schema/events";
import { payments, purchases } from "@/db/schema/payments";
import { assignBib } from "@/modules/events/bib";
import { sendRegistrationConfirmationEmail } from "@/modules/events/confirmation-email";
import { waiverDataFromRegistration } from "@/modules/events/waiver-data";
import type { PaymentStatus } from "@/modules/payments/domain/types";

/**
 * Idempotent approval: confirm registration + assign bib once.
 * Repeated webhooks with the same approved payment do not duplicate side effects.
 */
export async function applyPaymentStatus(input: {
  paymentId: string;
  status: PaymentStatus;
  providerPaymentId: string;
  amountCents: number;
  currency: string;
  collectorId?: string | null;
  expectedCollectorId?: string | null;
  raw: Record<string, unknown>;
}): Promise<{ ok: true; alreadyHandled: boolean } | { ok: false; message: string }> {
  const db = getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, input.paymentId)).limit(1);
  if (!payment) return { ok: false, message: "Pago no encontrado." };

  const [purchase] = await db.select().from(purchases).where(eq(purchases.id, payment.purchaseId)).limit(1);
  if (!purchase) return { ok: false, message: "Compra no encontrada." };

  if (payment.status === "approved" && purchase.status === "paid") {
    return { ok: true, alreadyHandled: true };
  }

  if (input.status === "approved") {
    if (input.amountCents !== purchase.amountCents || input.currency !== purchase.currency) {
      return { ok: false, message: "El monto o moneda del proveedor no coinciden con la orden." };
    }
    if (
      input.expectedCollectorId &&
      input.collectorId &&
      input.expectedCollectorId !== input.collectorId
    ) {
      return { ok: false, message: "La cuenta receptora no coincide con la organización." };
    }
  }

  await db
    .update(payments)
    .set({
      status: input.status,
      providerPaymentId: input.providerPaymentId,
      providerPayload: input.raw,
      updatedAt: new Date(),
    })
    .where(eq(payments.id, payment.id));

  if (input.status !== "approved") {
    return { ok: true, alreadyHandled: false };
  }

  await db.update(purchases).set({ status: "paid" }).where(eq(purchases.id, purchase.id));

  const [registration] = await db
    .select()
    .from(registrations)
    .where(eq(registrations.id, purchase.registrationId))
    .limit(1);
  if (!registration) return { ok: false, message: "Inscripción no encontrada." };

  if (registration.status !== "confirmed") {
    await db
      .update(registrations)
      .set({ status: "confirmed" })
      .where(eq(registrations.id, registration.id));
  }

  const [event] = await db.select().from(events).where(eq(events.id, purchase.eventId)).limit(1);
  let bib = registration.bib;
  if (event?.autoAssignBib && !bib) {
    const assigned = await assignBib(registration.id);
    if (assigned.ok) bib = assigned.bib;
  }

  // Confirm teammates on the same team purchase path (single registration today).
  if (registration.teamId) {
    await db
      .update(registrations)
      .set({ status: "confirmed" })
      .where(
        and(eq(registrations.teamId, registration.teamId), inArray(registrations.status, ["pending_payment"])),
      );
  }

  if (event) {
    try {
      const waiver = await waiverDataFromRegistration(event.id, registration.id, event);
      if (waiver) {
        await sendRegistrationConfirmationEmail({
          to: registration.email,
          eventId: event.id,
          registrationId: registration.id,
          status: "confirmed",
          bib,
          waiver,
          photoKey: registration.photoKey,
        });
      }
    } catch {
      // Email failure must not roll back an approved payment.
    }
  }

  return { ok: true, alreadyHandled: false };
}
