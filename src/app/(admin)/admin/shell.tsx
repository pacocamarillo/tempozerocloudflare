"use client";

import { useEffect, useRef, useState } from "react";
import { AccountMenu } from "./account-menu";

const DESKTOP_NAV = "(min-width: 901px)";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function AppShell(props: {
  organizationName?: string;
  userName?: string;
  logoUrl?: string | null;
  nav: React.ReactNode;
  logout: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const sideRef = useRef<HTMLElement>(null);
  const logoSrc = props.logoUrl || "/brand/tempozero.jpg";

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_NAV);
    const apply = () => {
      setDesktop(mq.matches);
      setOpen(mq.matches);
    };
    apply();
    setHydrated(true);
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const el = sideRef.current;
    if (!el || typeof el.showPopover !== "function") return;
    if (desktop) {
      if (el.matches(":popover-open")) el.hidePopover();
      return;
    }
    if (open) {
      if (!el.matches(":popover-open")) el.showPopover();
    } else if (el.matches(":popover-open")) {
      el.hidePopover();
    }
  }, [open, desktop]);

  useEffect(() => {
    if (desktop || !open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [desktop, open]);

  return (
    <div className={`app-shell${open ? "" : " is-collapsed"}${hydrated ? " is-hydrated" : ""}`}>
      <aside
        ref={sideRef}
        id="admin-nav"
        className="side"
        {...(!desktop ? { popover: "manual" as const, role: "dialog" } : {})}
        aria-label="Navegación"
      >
        {!desktop ? (
          <button
            type="button"
            className="ghost"
            aria-label="Cerrar menú"
            autoFocus={open}
            onClick={() => setOpen(false)}
          >
            Cerrar
          </button>
        ) : null}
        <div className="side-brand">
          <img className="side-logo" src={logoSrc} alt={props.organizationName ?? "Organización"} />
          <strong>{props.organizationName ?? "Organización"}</strong>
          <span>Panel de organización</span>
        </div>
        <div onClick={() => { if (!desktop) setOpen(false); }}>{props.nav}</div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            type="button"
            className="ghost"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="admin-nav"
            onClick={() => setOpen((value) => !value)}
          >
            Menú
          </button>
          <img className="topbar-logo" src={logoSrc} alt={props.organizationName ?? "Organización"} />
          <span className="org">{props.organizationName}</span>
          <span className="spacer" />
          <AccountMenu
            name={props.userName || "Cuenta"}
            initials={initials(props.userName || "?")}
            logout={props.logout}
          />
        </header>
        <main>{props.children}</main>
      </div>
    </div>
  );
}
