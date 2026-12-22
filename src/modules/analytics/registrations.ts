import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competitions, events, registrations, type EventBranding } from "@/db/schema/events";
import { resolveEventBranding } from "@/modules/events/branding";
import { SPONSOR_ANSWER_KEY } from "@/modules/events/branding-shared";

export type EventParticipantStat = {
  eventId: string;
  eventName: string;
  count: number;
};

export type SponsorParticipantStat = {
  eventId: string;
  eventName: string;
  sponsorId: string;
  sponsorName: string;
  count: number;
};

export type OrganizationAnalytics = {
  totalParticipants: number;
  eventsWithParticipants: number;
  totalSponsorParticipants: number;
  byEvent: EventParticipantStat[];
  bySponsor: SponsorParticipantStat[];
};

export function summarizeRegistrationAnalytics(
  eventRows: Array<{ id: string; name: string; branding: EventBranding | null }>,
  registrationRows: Array<{ eventId: string; answers: Record<string, unknown> | null }>,
): OrganizationAnalytics {
  const eventMap = new Map<string, { name: string; sponsors: Map<string, string>; count: number }>();
  for (const row of eventRows) {
    const sponsors = new Map<string, string>();
    for (const sponsor of resolveEventBranding(row.branding).sponsors) {
      if (sponsor.id) sponsors.set(sponsor.id, sponsor.name || sponsor.id);
    }
    eventMap.set(row.id, { name: row.name, sponsors, count: 0 });
  }

  const sponsorCounts = new Map<string, SponsorParticipantStat>();
  let totalParticipants = 0;
  let totalSponsorParticipants = 0;

  for (const reg of registrationRows) {
    const eventEntry = eventMap.get(reg.eventId);
    if (!eventEntry) continue;
    eventEntry.count += 1;
    totalParticipants += 1;

    const rawSponsorId = reg.answers?.[SPONSOR_ANSWER_KEY];
    const sponsorId = typeof rawSponsorId === "string" ? rawSponsorId.trim() : "";
    if (!sponsorId) continue;

    totalSponsorParticipants += 1;
    const key = `${reg.eventId}::${sponsorId}`;
    const existing = sponsorCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      sponsorCounts.set(key, {
        eventId: reg.eventId,
        eventName: eventEntry.name,
        sponsorId,
        sponsorName: eventEntry.sponsors.get(sponsorId) || sponsorId,
        count: 1,
      });
    }
  }

  const byEvent: EventParticipantStat[] = Array.from(eventMap.entries())
    .map(([eventId, entry]) => ({ eventId, eventName: entry.name, count: entry.count }))
    .sort((a, b) => b.count - a.count || a.eventName.localeCompare(b.eventName, "es"));

  const bySponsor: SponsorParticipantStat[] = Array.from(sponsorCounts.values()).sort(
    (a, b) => b.count - a.count || a.sponsorName.localeCompare(b.sponsorName, "es"),
  );

  return {
    totalParticipants,
    eventsWithParticipants: byEvent.filter((item) => item.count > 0).length,
    totalSponsorParticipants,
    byEvent,
    bySponsor,
  };
}

export async function getOrganizationAnalytics(organizationId: string): Promise<OrganizationAnalytics> {
  const db = getDb();
  const eventRows = await db
    .select({ id: events.id, name: events.name, branding: events.branding })
    .from(events)
    .where(eq(events.organizationId, organizationId));

  if (eventRows.length === 0) {
    return {
      totalParticipants: 0,
      eventsWithParticipants: 0,
      totalSponsorParticipants: 0,
      byEvent: [],
      bySponsor: [],
    };
  }

  const registrationRows = await db
    .select({
      eventId: competitions.eventId,
      answers: registrations.answers,
    })
    .from(registrations)
    .innerJoin(competitions, eq(registrations.competitionId, competitions.id))
    .innerJoin(events, eq(competitions.eventId, events.id))
    .where(and(eq(events.organizationId, organizationId), ne(registrations.status, "cancelled")));

  return summarizeRegistrationAnalytics(eventRows, registrationRows);
}
