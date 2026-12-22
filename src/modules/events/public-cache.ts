import { unstable_cache } from "next/cache";
import { cache } from "react";
import { listAddOns } from "@/modules/events/add-ons";
import { listCompetitionsWithAvailability } from "@/modules/events/competitions";
import { getPublicEvent } from "@/modules/events/crud";
import { listFormFields } from "@/modules/events/form";
import { PUBLIC_EVENT_REVALIDATE_SECONDS, publicEventTag } from "@/modules/events/public-event-tag";
import { listEnabledEventMethods } from "@/modules/payments/totals";

export { PUBLIC_EVENT_REVALIDATE_SECONDS, publicEventTag, revalidatePublicEvent } from "@/modules/events/public-event-tag";

function reviveDates<T extends { eventDate?: Date | string; registrationDeadline?: Date | string | null; createdAt?: Date | string; updatedAt?: Date | string; startTime?: Date | string | null }>(
  value: T,
): T {
  const next = { ...value };
  if (next.eventDate) next.eventDate = new Date(next.eventDate);
  if (next.registrationDeadline) next.registrationDeadline = new Date(next.registrationDeadline);
  if (next.createdAt) next.createdAt = new Date(next.createdAt);
  if (next.updatedAt) next.updatedAt = new Date(next.updatedAt);
  if (next.startTime) next.startTime = new Date(next.startTime);
  return next;
}

export const getCachedPublicEvent = cache(async (eventId: string) => {
  const cached = await unstable_cache(
    async () => getPublicEvent(eventId),
    ["public-event", eventId],
    { revalidate: PUBLIC_EVENT_REVALIDATE_SECONDS, tags: [publicEventTag(eventId)] },
  )();
  return cached ? reviveDates(cached) : null;
});

export const getCachedCompetitions = cache(async (eventId: string) => {
  const rows = await unstable_cache(
    async () => listCompetitionsWithAvailability(eventId),
    ["public-event-competitions", eventId],
    { revalidate: PUBLIC_EVENT_REVALIDATE_SECONDS, tags: [publicEventTag(eventId)] },
  )();
  return rows.map((row) => reviveDates(row));
});

export const getCachedFormFields = cache(async (eventId: string) =>
  unstable_cache(
    async () => listFormFields(eventId),
    ["public-event-fields", eventId],
    { revalidate: PUBLIC_EVENT_REVALIDATE_SECONDS, tags: [publicEventTag(eventId)] },
  )(),
);

export const getCachedAddOns = cache(async (eventId: string) =>
  unstable_cache(
    async () => listAddOns(eventId),
    ["public-event-addons", eventId],
    { revalidate: PUBLIC_EVENT_REVALIDATE_SECONDS, tags: [publicEventTag(eventId)] },
  )(),
);

export const getCachedEnabledMethods = cache(async (eventId: string) =>
  unstable_cache(
    async () => listEnabledEventMethods(eventId),
    ["public-event-methods", eventId],
    { revalidate: PUBLIC_EVENT_REVALIDATE_SECONDS, tags: [publicEventTag(eventId)] },
  )(),
);
