import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { appUrl } from "@/lib/email";
import { canManageOrgContent } from "@/modules/access/rules";
import {
  DEFAULT_EVENT_BRANDING,
  resolveEventBranding,
  saveEventBranding,
} from "@/modules/events/branding";
import { getOwnedEvent } from "@/modules/events/crud";
import { EventNav } from "../../event-nav";
import { SponsorListEditor } from "../../sponsor-list-editor";

export default async function PersonalizarEventoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const session = await auth();
  if (!session?.organizationId) redirect("/admin/elegir");
  const { id } = await params;
  const query = await searchParams;
  const event = await getOwnedEvent(id, session.organizationId);
  if (!event) redirect("/admin/events");
  const canEdit = canManageOrgContent(session.role);
  const branding = resolveEventBranding(event.branding);

  async function save(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || !canManageOrgContent(current.role)) redirect("/admin");
    const result = await saveEventBranding(id, current.organizationId, formData);
    if (!result.ok) {
      redirect(`/admin/events/${id}/personalizar?error=${encodeURIComponent(result.message)}`);
    }
    redirect(`/admin/events/${id}/personalizar?saved=1`);
  }

  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <p className="hint">
            <Link href={`/admin/events/${id}`}>{event.name}</Link>
          </p>
          <h1>Personalizar evento</h1>
          <p className="lede">
            Tema y colores (página e inscripción), parrilla de patrocinadores y pie de contacto.
          </p>
        </div>
      </header>
      <EventNav eventId={id} current="/personalizar" />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p className="notice">Cambios guardados.</p> : null}

      {canEdit ? (
        <form action={save} className="stack" encType="multipart/form-data">
          <section className="card stack">
            <h2>Sección A — Tema y colores</h2>
            <p className="hint">Afecta la página del evento y la inscripción. Por defecto usa Tempozero.</p>
            <label>
              Tema
              <select name="theme" defaultValue={branding.theme}>
                <option value="tempozero">Tempozero</option>
                <option value="claro">Claro</option>
                <option value="oscuro">Oscuro</option>
              </select>
            </label>
            <div className="filters">
              <label>
                Primario
                <input name="primaryColor" type="color" defaultValue={branding.primaryColor} />
              </label>
              <label>
                Secundario
                <input name="secondaryColor" type="color" defaultValue={branding.secondaryColor} />
              </label>
              <label>
                Éxito
                <input name="successColor" type="color" defaultValue={branding.successColor} />
              </label>
            </div>
          </section>

          <section className="card stack">
            <h2>Sección B — Patrocinadores</h2>
            <SponsorListEditor
              eventId={id}
              baseUrl={appUrl("")}
              initialSponsors={branding.sponsors}
            />
          </section>

          <section className="card stack">
            <h2>Sección C — Pie de página</h2>
            <label>
              Teléfono
              <input name="contactPhone" defaultValue={branding.contactPhone} autoComplete="tel" />
            </label>
            <label>
              Correo
              <input
                name="contactEmail"
                type="email"
                defaultValue={branding.contactEmail}
                autoComplete="email"
              />
            </label>
            <label>
              Instagram
              <input name="socialInstagram" defaultValue={branding.socialInstagram} placeholder="https://" />
            </label>
            <label>
              Facebook
              <input name="socialFacebook" defaultValue={branding.socialFacebook} placeholder="https://" />
            </label>
            <label>
              YouTube
              <input name="socialYoutube" defaultValue={branding.socialYoutube} placeholder="https://" />
            </label>
            <label>
              TikTok
              <input name="socialTiktok" defaultValue={branding.socialTiktok} placeholder="https://" />
            </label>
          </section>

          <button type="submit">Guardar personalización</button>
          <p className="hint">
            Valores por defecto Tempozero: {DEFAULT_EVENT_BRANDING.primaryColor} /{" "}
            {DEFAULT_EVENT_BRANDING.secondaryColor} / {DEFAULT_EVENT_BRANDING.successColor}
          </p>
        </form>
      ) : (
        <p className="empty">No tienes permiso para editar la personalización.</p>
      )}
    </div>
  );
}
