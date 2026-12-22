import Link from "next/link";
import { notFound } from "next/navigation";
import { brandingCssVars, resolveEventBranding } from "@/modules/events/branding";
import { eventBannerPath } from "@/modules/events/event-image";
import { descriptionHtmlForDisplay } from "@/modules/events/description-html";
import { includedItemLabels } from "@/modules/events/included-items";
import { getCachedCompetitions, getCachedPublicEvent } from "@/modules/events/public-cache";
import { registrationIsOpen } from "@/modules/events/crud";
import { EventSponsorsAndFooter } from "../event-branding-blocks";

export const revalidate = 60;

function formatEventDateTimeMx(value: Date) {
  return value.toLocaleString("es-MX", { timeZone: "America/Mexico_City" });
}

export default async function PublicEventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = await getCachedPublicEvent(eventId);
  if (!event) notFound();
  const comps = await getCachedCompetitions(eventId);
  const open = registrationIsOpen(event);
  const bannerSrc = eventBannerPath(eventId, event.imageKey);
  const branding = resolveEventBranding(event.branding);

  return (
    <div
      className={`stack event-public event-theme-${branding.theme}`}
      style={brandingCssVars(branding)}
    >
      {bannerSrc ? (
        <div className="event-banner-frame">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="event-banner"
            src={bannerSrc}
            alt={`Banner de ${event.name}`}
            fetchPriority="high"
            decoding="async"
          />
        </div>
      ) : null}
      <article className="stack event-public-body">
        <header>
          <h1>{event.name}</h1>
          {event.description?.trim() ? (
            <div
              className="lede rich-content"
              dangerouslySetInnerHTML={{ __html: descriptionHtmlForDisplay(event.description) }}
            />
          ) : (
            <p className="lede">Evento publicado.</p>
          )}
        </header>
        <section className="card">
          <p>
            <strong>📅 Fecha:</strong> {formatEventDateTimeMx(event.eventDate)}
          </p>
          <p>
            <strong>📍 ¿Dónde?:</strong> {event.venue}
            {event.venueMapsUrl ? (
              <>
                {" · "}
                <a href={event.venueMapsUrl} target="_blank" rel="noreferrer">
                  Ver en Google Maps
                </a>
              </>
            ) : null}
          </p>
          {event.registrationDeadline ? (
            <p>
              <strong>⏳ Cierre de inscripción:</strong>{" "}
              {formatEventDateTimeMx(event.registrationDeadline)}
            </p>
          ) : null}
          <p className="hint">
            {open
              ? "✅ La inscripción está abierta."
              : "🔒 La ficha sigue visible, pero la inscripción está cerrada."}
          </p>
        </section>

        <section className="card">
          <h2>🏁 Competencias</h2>
          {comps.length === 0 ? (
            <p className="empty">Sin competencias publicadas.</p>
          ) : (
            <ul className="feature-list">
              {comps.map((competition) => {
                const includes = includedItemLabels(competition.includedItems);
                return (
                  <li key={competition.id}>
                    <span>
                      {competition.name}
                      <span className="detail">
                        ${(competition.priceCents / 100).toFixed(2)} MXN
                        {competition.full ? " · Sin cupo" : ""}
                        {competition.mode === "team" ? " · Equipo" : ""}
                      </span>
                      {includes.length > 0 ? (
                        <span className="included-list">
                          Incluye:
                          {includes.map((item) => (
                            <span key={`${competition.id}-${item.label}`}>
                              {item.emoji} {item.label}
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </span>
                    {open && !competition.full ? (
                      <Link
                        className="button ghost"
                        href={
                          competition.mode === "team"
                            ? `/eventos/${eventId}/inscripcion/team?competitionId=${competition.id}`
                            : `/eventos/${eventId}/inscripcion?competitionId=${competition.id}`
                        }
                      >
                        Inscribirse
                      </Link>
                    ) : (
                      <span className="badge">{competition.full ? "Llena" : "Cerrada"}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <EventSponsorsAndFooter branding={branding} />

        {open ? (
          <p>
            <Link className="button event-primary-button" href={`/eventos/${eventId}/inscripcion`}>
              ✍️ Ir a inscripción
            </Link>
          </p>
        ) : null}
      </article>
    </div>
  );
}
