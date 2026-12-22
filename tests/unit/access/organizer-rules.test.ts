import { describe, expect, it } from "vitest";
import { canManageOrgContent, isOrganizerBlockedSection } from "@/modules/access/rules";

describe("rol organizador", () => {
  it("puede gestionar eventos y cupones", () => {
    expect(canManageOrgContent("organizer")).toBe(true);
    expect(canManageOrgContent("admin")).toBe(true);
    expect(canManageOrgContent(null)).toBe(false);
  });

  it("bloquea secciones ajenas y permite organizer/events/coupons", () => {
    expect(isOrganizerBlockedSection("/admin/settings")).toBe(true);
    expect(isOrganizerBlockedSection("/admin/administracion")).toBe(true);
    expect(isOrganizerBlockedSection("/admin/organizer/events")).toBe(false);
    expect(isOrganizerBlockedSection("/admin/events/123")).toBe(false);
    expect(isOrganizerBlockedSection("/admin/coupons")).toBe(false);
    expect(isOrganizerBlockedSection("/admin/import-export")).toBe(false);
    expect(isOrganizerBlockedSection("/admin/analytics")).toBe(false);
    expect(isOrganizerBlockedSection("/admin/organizer/analytics")).toBe(false);
    expect(isOrganizerBlockedSection("/admin")).toBe(false);
  });
});
