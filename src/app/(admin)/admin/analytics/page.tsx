import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getOrganizationAnalytics } from "@/modules/analytics/registrations";
import { PageIntro } from "../listing";

export default async function AnalyticsPage() {
  const session = await auth();
  if (!session?.organizationId) redirect("/admin/elegir");

  const analytics = await getOrganizationAnalytics(session.organizationId);
  const maxEventCount = Math.max(1, ...analytics.byEvent.map((item) => item.count));
  const maxSponsorCount = Math.max(1, ...analytics.bySponsor.map((item) => item.count));
  const title = session.role === "organizer" ? "Analítica Organizador" : "Analítica";

  return (
    <div className="stack">
      <PageIntro
        title={title}
        lede="Contador de participantes por evento y comparación de inscritos que llegaron por el link de un patrocinador."
      />

      <section className="card">
        <div className="stats">
          <p className="stat">
            <strong>{analytics.totalParticipants}</strong>
            <span>Participantes totales</span>
          </p>
          <p className="stat">
            <strong>{analytics.eventsWithParticipants}</strong>
            <span>Eventos con inscritos</span>
          </p>
          <p className="stat">
            <strong>{analytics.totalSponsorParticipants}</strong>
            <span>Inscritos vía patrocinador</span>
          </p>
        </div>
      </section>

      <section className="card stack">
        <h2>Participantes por evento</h2>
        {analytics.byEvent.length === 0 ? (
          <p className="empty">Aún no hay eventos registrados en la organización.</p>
        ) : (
          <div className="analytics-bars" role="list" aria-label="Gráfica de participantes por evento">
            {analytics.byEvent.map((item) => {
              const pct = Math.round((item.count / maxEventCount) * 100);
              return (
                <div key={item.eventId} className="analytics-bar-row" role="listitem">
                  <div className="analytics-bar-head">
                    <span>{item.eventName}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <div className="analytics-bar-track">
                    <div
                      className="analytics-bar-fill"
                      style={{ width: `${item.count > 0 ? Math.max(pct, 4) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>Comparativa de inscritos por patrocinador</h2>
        {analytics.bySponsor.length === 0 ? (
          <p className="empty">
            Todavía no hay inscripciones registradas desde el link de un patrocinador (?sponsor=&lt;id&gt;).
          </p>
        ) : (
          <div className="analytics-bars" role="list" aria-label="Gráfica de inscritos por patrocinador">
            {analytics.bySponsor.map((item) => {
              const pct = Math.round((item.count / maxSponsorCount) * 100);
              return (
                <div
                  key={`${item.eventId}:${item.sponsorId}`}
                  className="analytics-bar-row"
                  role="listitem"
                >
                  <div className="analytics-bar-head">
                    <span>
                      {item.sponsorName} <span className="hint">· {item.eventName}</span>
                    </span>
                    <strong>{item.count}</strong>
                  </div>
                  <div className="analytics-bar-track">
                    <div
                      className="analytics-bar-fill is-sponsor"
                      style={{ width: `${Math.max(pct, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
