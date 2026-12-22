import { describe, expect, it } from "vitest";
import { PUBLIC_EVENT_REVALIDATE_SECONDS, publicEventTag } from "@/modules/events/public-event-tag";

describe("cache de páginas públicas de evento", () => {
  it("expone un tag estable por evento y un revalidate de 60s", () => {
    expect(publicEventTag("abc")).toBe("public-event:abc");
    expect(PUBLIC_EVENT_REVALIDATE_SECONDS).toBe(60);
  });
});
