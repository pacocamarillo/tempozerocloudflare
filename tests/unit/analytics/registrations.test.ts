import { describe, expect, it } from "vitest";
import { summarizeRegistrationAnalytics } from "@/modules/analytics/registrations";
import { SPONSOR_ANSWER_KEY } from "@/modules/events/branding-shared";

describe("analítica de participantes", () => {
  it("cuenta participantes por evento y compara inscritos por patrocinador", () => {
    const result = summarizeRegistrationAnalytics(
      [
        {
          id: "ev-1",
          name: "Carrera 10K",
          branding: {
            sponsors: [
              { id: "sp_a", name: "Marca A", url: "", imageDataUrl: "data:image/png;base64,a" },
              { id: "sp_b", name: "Marca B", url: "", imageDataUrl: "data:image/png;base64,b" },
            ],
          },
        },
        { id: "ev-2", name: "Trail 21K", branding: {} },
      ],
      [
        { eventId: "ev-1", answers: { [SPONSOR_ANSWER_KEY]: "sp_a" } },
        { eventId: "ev-1", answers: { [SPONSOR_ANSWER_KEY]: "sp_a" } },
        { eventId: "ev-1", answers: { [SPONSOR_ANSWER_KEY]: "sp_b" } },
        { eventId: "ev-1", answers: {} },
        { eventId: "ev-2", answers: null },
      ],
    );

    expect(result.totalParticipants).toBe(5);
    expect(result.eventsWithParticipants).toBe(2);
    expect(result.totalSponsorParticipants).toBe(3);
    expect(result.byEvent[0]).toEqual({ eventId: "ev-1", eventName: "Carrera 10K", count: 4 });
    expect(result.byEvent[1]).toEqual({ eventId: "ev-2", eventName: "Trail 21K", count: 1 });
    expect(result.bySponsor[0]?.sponsorName).toBe("Marca A");
    expect(result.bySponsor[0]?.count).toBe(2);
    expect(result.bySponsor[1]?.sponsorName).toBe("Marca B");
    expect(result.bySponsor[1]?.count).toBe(1);
  });
});
