import Link from "next/link";
import { auth } from "@/lib/auth";
import { listOrganizationEvents } from "@/modules/events/crud";

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  published: "Publicado",
  cancelled: "Cancelado",
};

const included = [
  { href: "/admin/settings/measurement", label: "Medición de visitas y conversiones" },
  { href: "/admin/settings#dominio", label: "Dominio propio" },
  { href: "/admin/analytics", label: "Analítica" },
  { href: "/admin/communications", label: "Comunicaciones" },
  { href: "/admin/events", label: "Cronometraje" },
  { href: "/admin/events", label: "Fotos del evento" },
];

const extras = [
  ["Cuentas de pago por evento", "Una cuenta distinta para cobrar ese evento."],
  ["Cargo por participante", "Se suma en el formulario de inscripción."],
  ["Eventos privados", "La inscripción pide un código de acceso."],
  ["Lotes de cupones", "Varios códigos con las mismas condiciones, para copiar o exportar."],
];

export default async function AdminHomePage() {
  const session = await auth();
  const name = session?.user?.name?.split(" ")[0] ?? "";
  const role = session?.role;
  const actions =
    role === "organizer"
      ? [
          { href: "/admin/organizer/events", label: "Eventos Organizador" },
          { href: "/admin/organizer/coupons", label: "Cupones Organizador" },
        ]
      : [
          { href: "/admin/events", label: "Crear evento" },
          { href: "/admin/settings", label: "Configuración" },
          { href: "/admin/administracion", label: "Administración" },
          { href: "/admin/coupons", label: "Cupones Admin" },
        ];
  const recentEvents = session?.organizationId
    ? (await listOrganizationEvents(session.organizationId)).slice(0, 5)
    : [];

  return (
    <div className="dashboard">
      <section className="card welcome-card">
        <h1>{name ? `Bienvenido de nuevo, ${name}` : "Bienvenido de nuevo"}</h1>
        <p className="lede">Esto es lo que está pasando con tus eventos hoy.</p>
      </section>
      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Eventos recientes</h2>
            <Link href={role === "organizer" ? "/admin/organizer/events" : "/admin/events"}>Ver todos</Link>
          </div>
          {recentEvents.length === 0 ? (
            <p className="empty">No hay eventos recientes. El primero lleva nombre, fecha, lugar y al menos una competencia.</p>
          ) : (
            <ul className="recent-list">
              {recentEvents.map((event) => (
                <li key={event.id}>
                  <span>
                    <Link href={`/admin/events/${event.id}`}>{event.name}</Link>
                    <span className="detail">
                      {event.eventDate.toLocaleString("es-MX", { timeZone: "America/Mexico_City" })} · {event.venue}
                    </span>
                  </span>
                  <span className="badge">{STATUS_LABEL[event.status] ?? event.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="stack">
          <section className="card">
            <h2>Acciones rápidas</h2>
            <div className="quick">
              {actions.map((action) => (
                <Link key={action.href + action.label} href={action.href}>
                  {action.label}
                </Link>
              ))}
            </div>
          </section>
          {role === "admin" ? (
            <section className="card">
              <h2>Funciones avanzadas</h2>
              <h3>Al habilitarlas</h3>
              <ul className="feature-list">
                {included.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href}>{item.label}</Link>
                    <span className="badge">De pago</span>
                  </li>
                ))}
              </ul>
              <h3>Adicionales</h3>
              <p className="hint">Se suman a las anteriores. Siguen apagadas.</p>
              <ul className="feature-list">
                {extras.map(([title, detail]) => (
                  <li key={title}>
                    <span>
                      {title}
                      <span className="detail">{detail}</span>
                    </span>
                    <span className="badge">Adicional</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
