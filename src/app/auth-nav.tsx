import Link from "next/link";

type AuthNavProps = {
  /** Extra links before the shared home link. */
  links: Array<{ href: string; label: string }>;
};

/** Secondary auth destinations (signup/login/home) with touch-friendly targets. */
export function AuthNav({ links }: AuthNavProps) {
  return (
    <nav className="auth-nav" aria-label="Otras opciones">
      <ul className="auth-nav-list" role="list">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}>{link.label}</Link>
          </li>
        ))}
        <li>
          <Link href="/">Volver al inicio</Link>
        </li>
      </ul>
    </nav>
  );
}
