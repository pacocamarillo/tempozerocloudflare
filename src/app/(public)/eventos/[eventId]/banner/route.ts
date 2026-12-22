import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { events } from "@/db/schema/events";
import { eq } from "drizzle-orm";
import { getObjectBytes } from "@/lib/r2";
import { isPublicObjectKey } from "@/lib/stored-image";
import { parseEventImageDataUrl } from "@/modules/events/event-image";

export async function GET(
  _request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  const { eventId } = await context.params;
  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event?.imageKey || event.status !== "published") {
    return new NextResponse("Not found", { status: 404 });
  }

  const embedded = parseEventImageDataUrl(event.imageKey);
  if (embedded) {
    return new NextResponse(new Uint8Array(embedded.bytes), {
      status: 200,
      headers: {
        "Content-Type": embedded.contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  if (isPublicObjectKey(event.imageKey)) {
    const object = await getObjectBytes(event.imageKey);
    if (!object) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(new Uint8Array(object.bytes), {
      status: 200,
      headers: {
        "Content-Type": object.contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  return new NextResponse("Not found", { status: 404 });
}
