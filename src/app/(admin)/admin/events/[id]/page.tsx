import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canManageOrgContent } from "@/modules/access/rules";
import { listCompetitions } from "@/modules/events/competitions";
import { deleteEvent, getOwnedEvent, updateEvent } from "@/modules/events/crud";
import { eventBannerPath, storeEventBanner, validateEventImage } from "@/modules/events/event-image";
import {
  cancelEvent,
  describePublishBlockers,
  getPublishBlockers,
  publishEvent,
  setRegistrationOpen,
} from "@/modules/events/publish";
import { DangerSubmitButton } from "../danger-submit-button";
import { EventNav } from "../event-nav";
import { EventPageMenu } from "../event-page-menu";
import { RichHtmlEditor } from "../rich-html-editor";

function toLocalInput(value: Date | null | undefined) {
  if (!value) return "";
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export default async function EventEditPage({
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
  const comps = await listCompetitions(id);
  const blockers = await getPublishBlockers(id);
  const blockerMessages = describePublishBlockers(blockers);
  const canEdit = canManageOrgContent(session.role);

  async function save(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || (!canManageOrgContent(current.role))) {
      redirect("/admin");
    }
    const deadlineRaw = String(formData.get("registrationDeadline") ?? "");
    const imageFile = formData.get("coverImage");
    let imageKey: string | undefined;
    if (imageFile instanceof File && imageFile.size > 0) {
      const bytes = new Uint8Array(await imageFile.arrayBuffer());
      const checked = validateEventImage(bytes);
      if (!checked.ok) redirect(`/admin/events/${id}?error=${encodeURIComponent(checked.message)}`);
      imageKey = await storeEventBanner(id, bytes, checked.ext);
    }
    const currentEvent = await getOwnedEvent(id, current.organizationId);
    if (!currentEvent) redirect("/admin/events");
    const result = await updateEvent(id, current.organizationId, {
      name: String(formData.get("name") ?? ""),
      venue: String(formData.get("venue") ?? ""),
      venueMapsUrl: String(formData.get("venueMapsUrl") ?? ""),
      eventDate: new Date(String(formData.get("eventDate") ?? "")),
      description: String(formData.get("description") ?? ""),
      noticeHtml: currentEvent.noticeHtml,
      registrationDeadline: deadlineRaw ? new Date(deadlineRaw) : null,
      isFree: formData.get("isFree") === "on",
      bibScope: formData.get("bibScope") === "event" ? "event" : "competition",
      bibStart: Number(formData.get("bibStart") ?? 1),
      bibPrefix: String(formData.get("bibPrefix") ?? ""),
      autoAssignBib: formData.get("autoAssignBib") === "on",
      showBibOnConfirmation: formData.get("showBibOnConfirmation") === "on",
      imageKey,
    });
    if (!result.ok) redirect(`/admin/events/${id}?error=${encodeURIComponent(result.message)}`);
    redirect(`/admin/events/${id}?saved=1`);
  }

  async function publish() {
    "use server";
    const current = await auth();
    if (!current?.organizationId || (!canManageOrgContent(current.role))) {
      redirect("/admin");
    }
    const result = await publishEvent(id, current.organizationId);
    if (!result.ok) redirect(`/admin/events/${id}?error=${encodeURIComponent(result.message)}`);
    redirect(`/admin/events/${id}?saved=1`);
  }

  async function openRegistration() {
    "use server";
    const current = await auth();
    if (!current?.organizationId || (!canManageOrgContent(current.role))) {
      redirect("/admin");
    }
    const result = await setRegistrationOpen(id, current.organizationId, true);
    if (!result.ok) redirect(`/admin/events/${id}?error=${encodeURIComponent(result.message)}`);
    redirect(`/admin/events/${id}?saved=1`);
  }

  async function closeRegistration() {
    "use server";
    const current = await auth();
    if (!current?.organizationId || (!canManageOrgContent(current.role))) {
      redirect("/admin");
    }
    const result = await setRegistrationOpen(id, current.organizationId, false);
    if (!result.ok) redirect(`/admin/events/${id}?error=${encodeURIComponent(result.message)}`);
    redirect(`/admin/events/${id}?saved=1`);
  }

  async function cancel() {
    "use server";
    const current = await auth();
    if (!current?.organizationId || (!canManageOrgContent(current.role))) {
      redirect("/admin");
    }
    await cancelEvent(id, current.organizationId);
    redirect(`/admin/events/${id}?saved=1`);
  }

  async function remove() {
    "use server";
    const current = await auth();
    if (!current?.organizationId || (!canManageOrgContent(current.role))) {
      redirect("/admin");
    }
    const result = await deleteEvent(id, current.organizationId);
    if (!result.ok) redirect(`/admin/events/${id}?error=${encodeURIComponent(result.message)}`);
    redirect("/admin/events");
  }

  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <p className="hint">
            <Link href="/admin/events">Eventos</Link>
          </p>
          <h1>{event.name}</h1>
          <p className="lede">
            Estado: {event.status}. Inscripción: {event.registrationOpen ? "abierta" : "cerrada"}.
          </p>
        </div>
        <EventPageMenu href={`/eventos/${event.id}`} />
      </header>

      <EventNav eventId={id} current="" />

      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p className="notice">Cambios guardados.</p> : null}

      <section className="card">
        <h2>Resumen</h2>
        <ul className="feature-list">
          <li>
            <span>Fecha</span>
            <span>{event.eventDate.toLocaleString("es-MX", { timeZone: "America/Mexico_City" })}</span>
          </li>
          <li>
            <span>Cierre de inscripción</span>
            <span>
              {event.registrationDeadline
                ? event.registrationDeadline.toLocaleString("es-MX", { timeZone: "America/Mexico_City" })
                : "Sin fecha límite"}
            </span>
          </li>
          <li>
            <span>Inscripción abierta</span>
            <span>{event.registrationOpen ? "Sí" : "No"}</span>
          </li>
          <li>
            <span>Competencias</span>
            <span>{comps.length}</span>
          </li>
          <li>
            <span>Medios de pago</span>
            <span>{event.isFree ? "Gratuito" : "Mercado Pago / transferencia (ver Pagos)"}</span>
          </li>
        </ul>
        {blockerMessages.length > 0 && event.status === "draft" ? (
          <p className="hint">Para publicar: {blockerMessages.join(" ")}</p>
        ) : null}
        {canEdit ? (
          <div className="inline-actions">
            {event.status === "draft" ? (
              <form action={publish}>
                <button type="submit">Publicar</button>
              </form>
            ) : null}
            {event.status === "published" && !event.registrationOpen ? (
              <form action={openRegistration}>
                <button type="submit">Abrir inscripción</button>
              </form>
            ) : null}
            {event.status === "published" && event.registrationOpen ? (
              <form action={closeRegistration}>
                <button type="submit" className="ghost">
                  Cerrar inscripción
                </button>
              </form>
            ) : null}
            {event.status !== "cancelled" ? (
              <form action={cancel}>
                <button type="submit" className="ghost">
                  Cancelar evento
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
        {canEdit ? (
          <form action={remove} className="danger-zone">
            <DangerSubmitButton>Eliminar</DangerSubmitButton>
            <p className="hint">Quita el evento de forma permanente. Pide confirmación para no pulsarlo por error.</p>
          </form>
        ) : null}
      </section>

      <section className="card">
        <h2>Información</h2>
        <form action={save} className="stack" encType="multipart/form-data">
          <label>
            Nombre
            <input name="name" defaultValue={event.name} required disabled={!canEdit} />
          </label>
          <label>
            Fecha
            <input
              name="eventDate"
              type="datetime-local"
              defaultValue={toLocalInput(event.eventDate)}
              required
              disabled={!canEdit}
            />
          </label>
          <label>
            ¿Dónde?
            <input name="venue" defaultValue={event.venue} required disabled={!canEdit} />
          </label>
          <label>
            Inserta link a google maps
            <input
              name="venueMapsUrl"
              type="url"
              defaultValue={event.venueMapsUrl ?? ""}
              placeholder="https://maps.google.com/..."
              inputMode="url"
              disabled={!canEdit}
            />
          </label>
          <label>
            Imagen del evento
            <input
              name="coverImage"
              type="file"
              accept="image/png,image/jpeg,image/gif,.png,.jpg,.jpeg,.gif"
              disabled={!canEdit}
            />
          </label>
          <p className="hint">
            Dimensiones recomendadas: 1200×630 px (proporción 1.91:1) o superior, manteniendo una
            proporción similar. Máximo 3 MB. PNG, JPG o GIF.
          </p>
          {event.imageKey ? (
            <img
              className="event-cover"
              src={
                event.imageKey.startsWith("data:")
                  ? event.imageKey
                  : (eventBannerPath(id, event.imageKey) ?? event.imageKey)
              }
              alt={event.name}
            />
          ) : null}
          <RichHtmlEditor
            name="description"
            label="Descripción"
            defaultValue={event.description}
            disabled={!canEdit}
            tall
          />
          <label>
            Fin de inscripción
            <input
              name="registrationDeadline"
              type="datetime-local"
              defaultValue={toLocalInput(event.registrationDeadline)}
              disabled={!canEdit}
            />
          </label>
          <label className="switch-row">
            <input name="isFree" type="checkbox" defaultChecked={event.isFree} disabled={!canEdit} />
            Evento gratuito
          </label>
          <label>
            Alcance del folio
            <select name="bibScope" defaultValue={event.bibScope} disabled={!canEdit}>
              <option value="competition">Por competencia</option>
              <option value="event">Todo el evento</option>
            </select>
          </label>
          <label>
            Folio inicial
            <input name="bibStart" type="number" min={1} defaultValue={event.bibStart} disabled={!canEdit} />
          </label>
          <label>
            Prefijo de folio
            <input name="bibPrefix" defaultValue={event.bibPrefix} disabled={!canEdit} />
          </label>
          <label className="switch-row">
            <input
              name="autoAssignBib"
              type="checkbox"
              defaultChecked={event.autoAssignBib}
              disabled={!canEdit}
            />
            Asignar folio automáticamente al confirmar
          </label>
          <label className="switch-row">
            <input
              name="showBibOnConfirmation"
              type="checkbox"
              defaultChecked={event.showBibOnConfirmation}
              disabled={!canEdit}
            />
            Mostrar folio en la confirmación
          </label>
          {canEdit ? <button type="submit">Guardar</button> : null}
        </form>
      </section>
    </div>
  );
}
