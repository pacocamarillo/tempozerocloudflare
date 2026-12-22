import { normalizeEmail } from "@/modules/access/tokens";

export const INVALID_CREDENTIALS = "Correo o contraseña incorrectos";

export type PasswordCheck =
  | { ok: true }
  | { ok: false; message: string };

export function validateNewPassword(password: string, confirmation: string): PasswordCheck {
  if (password.length < 8) {
    return { ok: false, message: "La contraseña debe tener al menos 8 caracteres." };
  }
  if (password !== confirmation) {
    return { ok: false, message: "Las contraseñas no coinciden." };
  }
  return { ok: true };
}

/** Solo estos correos pueden ser admin y aprobar solicitudes de /signup. */
export const PLATFORM_ADMIN_EMAILS = ["paco.camarillo@gmail.com", "rodrigo.pablo77@gmail.com"] as const;

export function isPlatformAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  return (PLATFORM_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function canRemoveAdmin(activeAdminCount: number): boolean {
  return activeAdminCount > 1;
}

export type OrgRole = "admin" | "organizer";

export function canManageOrgContent(role: OrgRole | null | undefined): boolean {
  return role === "admin" || role === "organizer";
}

/** Organizador: solo Eventos/Cupones organizador, sus destinos y perfil. */
export function isOrganizerBlockedSection(pathname: string): boolean {
  if (!pathname || pathname === "/admin" || pathname === "/admin/elegir") return false;
  const allowed = [
    "/admin/organizer",
    "/admin/profile",
    "/admin/events",
    "/admin/coupons",
    "/admin/import-export",
    "/admin/analytics",
  ];
  return !allowed.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
