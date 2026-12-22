import { describe, expect, it } from "vitest";
import { isSignupApplicantRole } from "@/modules/access/signup-approvals";

describe("solicitudes pendientes", () => {
  it("acepta organizer y roles legacy tras homologación", () => {
    expect(isSignupApplicantRole("organizer")).toBe(true);
    expect(isSignupApplicantRole("admin")).toBe(true);
    expect(isSignupApplicantRole("owner")).toBe(true);
    expect(isSignupApplicantRole("staff")).toBe(false);
  });
});
