import { describe, expect, it } from "vitest";
import { matchCompetitionByDistance } from "@/modules/events/participants-import";

describe("carga masiva de participantes", () => {
  const competitions = [
    { id: "a", name: "10K" },
    { id: "b", name: "21K" },
  ];

  it("elige la única competencia aunque Distance venga vacío", () => {
    expect(matchCompetitionByDistance([{ id: "a", name: "10K" }], null)?.id).toBe("a");
  });

  it("empareja Distance con el nombre de la competencia", () => {
    expect(matchCompetitionByDistance(competitions, "21K")?.id).toBe("b");
    expect(matchCompetitionByDistance(competitions, "")).toBeNull();
  });
});