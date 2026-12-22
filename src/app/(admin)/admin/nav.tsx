"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { OrgRole } from "@/modules/access/rules";

const items: Array<{ href: string; label: string; paid?: boolean; roles: OrgRole[] }> = [
  { href: "/admin", label: "Panel", roles: ["admin"] },
  { href: "/admin/contacts", label: "Contactos", roles: ["admin"] },
  { href: "/admin/import-export", label: "Import / Export", roles: ["admin", "organizer"] },
  { href: "/admin/events", label: "Eventos Admin", roles: ["admin"] },
  { href: "/admin/coupons", label: "Cupones Admin", roles: ["admin"] },
  {
    href: "/admin/organizer/events",
    label: "Eventos Organizador",
    roles: ["organizer"],
  },
  {
    href: "/admin/organizer/coupons",
    label: "Cupones Organizador",
    roles: ["organizer"],
  },
  { href: "/admin/administracion", label: "Administración", roles: ["admin"] },
  { href: "/admin/communications", label: "Comunicaciones", paid: true, roles: ["admin"] },
  { href: "/admin/analytics", label: "Analítica", paid: true, roles: ["admin"] },
  {
    href: "/admin/organizer/analytics",
    label: "Analítica Organizador",
    roles: ["organizer"],
  },
  { href: "/admin/billing", label: "Facturación", roles: ["admin"] },
  { href: "/admin/settings", label: "Configuración", roles: ["admin"] },
  {
    href: "/admin/profile",
    label: "Perfil",
    roles: ["admin", "organizer"],
  },
];

export function AdminNav({ role }: { role: OrgRole }) {
  const pathname = usePathname();
  return (
    <nav>
      {items
        .filter((item) => item.roles.includes(role))
        .map((item) => {
          const current = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link key={`${item.href}:${item.label}`} href={item.href} aria-current={current ? "page" : undefined}>
              <span>{item.label}</span>
              {item.paid ? <span className="badge">De pago</span> : null}
            </Link>
          );
        })}
    </nav>
  );
}
