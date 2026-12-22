import type { ResolvedEventBranding } from "@/modules/events/branding";

export function EventSponsorsAndFooter({ branding }: { branding: ResolvedEventBranding }) {
  const hasSponsors = branding.sponsors.length > 0;
  const hasContact = Boolean(branding.contactPhone || branding.contactEmail);
  const socials = [
    { label: "Instagram", href: branding.socialInstagram },
    { label: "Facebook", href: branding.socialFacebook },
    { label: "YouTube", href: branding.socialYoutube },
    { label: "TikTok", href: branding.socialTiktok },
  ].filter((item) => item.href);

  if (!hasSponsors && !hasContact && socials.length === 0) return null;

  return (
    <div className="stack">
      {hasSponsors ? (
        <section className="card stack" aria-label="Patrocinadores">
          <h2>🤝 Patrocinadores</h2>
          <div className="sponsor-grid public-sponsors">
            {branding.sponsors.map((sponsor, index) => {
              const content = (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sponsor.imageDataUrl}
                  alt={sponsor.name || `Patrocinador ${index + 1}`}
                  loading="lazy"
                  decoding="async"
                />
              );
              return sponsor.url ? (
                <a key={`${sponsor.name}-${index}`} href={sponsor.url} target="_blank" rel="noreferrer">
                  {content}
                  {sponsor.name ? <span className="hint">{sponsor.name}</span> : null}
                </a>
              ) : (
                <div key={`${sponsor.name}-${index}`}>
                  {content}
                  {sponsor.name ? <span className="hint">{sponsor.name}</span> : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {hasContact || socials.length > 0 ? (
        <section className="card stack" aria-label="Contacto del evento">
          <h2>📞 Contacto</h2>
          {branding.contactPhone ? <p>Tel: {branding.contactPhone}</p> : null}
          {branding.contactEmail ? (
            <p>
              Correo: <a href={`mailto:${branding.contactEmail}`}>{branding.contactEmail}</a>
            </p>
          ) : null}
          {socials.length > 0 ? (
            <ul className="feature-list">
              {socials.map((item) => (
                <li key={item.label}>
                  <a href={item.href} target="_blank" rel="noreferrer">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
