import { revalidateTag } from "next/cache";

export const PUBLIC_EVENT_REVALIDATE_SECONDS = 60;

export function publicEventTag(eventId: string): string {
  return `public-event:${eventId}`;
}

export function revalidatePublicEvent(eventId: string) {
  revalidateTag(publicEventTag(eventId));
}
