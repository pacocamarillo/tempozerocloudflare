import { describe, expect, it } from "vitest";
import { fieldsForCompetition } from "@/modules/events/form";

describe("fieldsForCompetition", () => {
  it("incluye campos globales y los de la competencia elegida", () => {
    const fields = [
      { id: "1", competitionIds: null as string[] | null },
      { id: "2", competitionIds: ["a"] },
      { id: "3", competitionIds: ["b"] },
      { id: "4", competitionIds: [] as string[] },
    ];
    expect(fieldsForCompetition(fields, "a").map((field) => field.id)).toEqual(["1", "2", "4"]);
  });
});
