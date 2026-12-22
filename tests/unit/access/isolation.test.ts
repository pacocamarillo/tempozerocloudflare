import { describe, expect, it } from "vitest";
import { INVALID_CREDENTIALS } from "@/modules/access/login";
import {
  canRemoveAdmin,
  isPlatformAdminEmail,
  validateNewPassword,
} from "@/modules/access/rules";
import { belongsToOrganization, subdomainFromOrganizationName, validateSubdomain } from "@/modules/access/subdomain";
import { tokenUsable } from "@/modules/access/tokens";

describe("aislamiento y acceso", () => {
  it("no mezcla dos organizaciones", () => {
    expect(belongsToOrganization("org-a", "org-b")).toBe(false);
    expect(belongsToOrganization("org-a", "org-a")).toBe(true);
  });

  it("rechaza subdominios reservados o cortos", () => {
    expect(validateSubdomain("admin").ok).toBe(false);
    expect(validateSubdomain("ab").ok).toBe(false);
    expect(validateSubdomain("carrera-norte")).toEqual({ ok: true, subdomain: "carrera-norte" });
  });

  it("deriva una clave interna del nombre y evita palabras reservadas", () => {
    expect(subdomainFromOrganizationName("Carrera Norte")).toBe("carrera-norte");
    expect(subdomainFromOrganizationName("Admin")).toBe("admin-org");
    expect(subdomainFromOrganizationName("Á")).toBe("organizacion");
  });

  it("usa un solo mensaje de credenciales", () => {
    expect(INVALID_CREDENTIALS).toBe("Correo o contraseña incorrectos");
  });

  it("exige contraseña de 8 caracteres repetida", () => {
    expect(validateNewPassword("corta", "corta").ok).toBe(false);
    expect(validateNewPassword("12345678", "otra-clave").ok).toBe(false);
    expect(validateNewPassword("12345678", "12345678").ok).toBe(true);
  });

  it("impide borrar al último administrador", () => {
    expect(canRemoveAdmin(1)).toBe(false);
    expect(canRemoveAdmin(2)).toBe(true);
  });

  it("solo permite admins de plataforma conocidos", () => {
    expect(isPlatformAdminEmail("paco.camarillo@gmail.com")).toBe(true);
    expect(isPlatformAdminEmail("rodrigo.pablo77@gmail.com")).toBe(true);
    expect(isPlatformAdminEmail("otro@example.com")).toBe(false);
  });

  it("un enlace usado o vencido no sirve", () => {
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    expect(tokenUsable({ usedAt: null, expiresAt: future })).toBe(true);
    expect(tokenUsable({ usedAt: new Date(), expiresAt: future })).toBe(false);
    expect(tokenUsable({ usedAt: null, expiresAt: past })).toBe(false);
  });
});
