import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions, events, registrationAddOns, registrations } from "@/db/schema/events";
import { eventPaymentMethods } from "@/db/schema/payments";

export type PurchaseBreakdown = {
  competitionCents: number;
  addOnsCents: number;
  totalCents: number;
  currency: string;
  competitionId: string;
  competitionName: string;
  eventName: string;
  organizationId: string;
  eventId: string;
};

/** Server-side price only — never trust browser-submitted amounts. */
export async function computeRegistrationTotal(registrationId: string): Promise<PurchaseBreakdown | null> {
  const db = getDb();
  const [row] = await db
    .select({
      registrationId: registrations.id,
      competitionId: competitions.id,
      competitionName: competitions.name,
      priceCents: competitions.priceCents,
      eventId: events.id,
      eventName: events.name,
      isFree: events.isFree,
      organizationId: events.organizationId,
    })
    .from(registrations)
    .innerJoin(competitions, eq(competitions.id, registrations.competitionId))
    .innerJoin(events, eq(events.id, competitions.eventId))
    .where(eq(registrations.id, registrationId))
    .limit(1);

  if (!row) return null;

  const addOnRows = await db
    .select({ priceCents: registrationAddOns.priceCents })
    .from(registrationAddOns)
    .where(eq(registrationAddOns.registrationId, registrationId));

  const competitionCents = row.isFree ? 0 : row.priceCents;
  const addOnsCents = addOnRows.reduce((sum, item) => sum + item.priceCents, 0);
  return {
    competitionCents,
    addOnsCents,
    totalCents: competitionCents + addOnsCents,
    currency: "MXN",
    competitionId: row.competitionId,
    competitionName: row.competitionName,
    eventName: row.eventName,
    organizationId: row.organizationId,
    eventId: row.eventId,
  };
}

export async function listEnabledEventMethods(eventId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(eventPaymentMethods)
    .where(and(eq(eventPaymentMethods.eventId, eventId), eq(eventPaymentMethods.enabled, true)));
  return rows.map((row) => row.method);
}

export async function ensureDefaultEventMethods(eventId: string): Promise<void> {
  const db = getDb();
  const existing = await listEnabledEventMethods(eventId);
  if (existing.length > 0) return;
  await db
    .insert(eventPaymentMethods)
    .values({ eventId, method: "mercadopago", enabled: true })
    .onConflictDoNothing();
}

export async function setEventPaymentMethod(input: {
  eventId: string;
  method: string;
  enabled: boolean;
}): Promise<void> {
  const db = getDb();
  await db
    .insert(eventPaymentMethods)
    .values({ eventId: input.eventId, method: input.method, enabled: input.enabled })
    .onConflictDoUpdate({
      target: [eventPaymentMethods.eventId, eventPaymentMethods.method],
      set: { enabled: input.enabled },
    });
}
