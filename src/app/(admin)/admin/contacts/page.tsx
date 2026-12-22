import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listOrganizationContacts } from "@/modules/contacts/list";
import { listOrganizationEvents } from "@/modules/events/crud";
import {
  deleteParticipantProfiles,
  updateParticipantProfile,
} from "@/modules/participants/profile";
import type { ParticipantGender } from "@/modules/events/types";
import { PageIntro } from "../listing";
import { ContactsTable } from "./contacts-table";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; event?: string; error?: string; saved?: string }>;
}) {
  const session = await auth();
  if (!session?.organizationId) redirect("/admin/elegir");
  const params = await searchParams;
  const eventId = params.event && params.event !== "all" ? params.event : "all";
  const canEdit = session.role === "admin";
  const [contacts, events] = await Promise.all([
    listOrganizationContacts(session.organizationId, { q: params.q, eventId }),
    listOrganizationEvents(session.organizationId),
  ]);

  async function updateContact(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || current.role !== "admin") {
      redirect("/admin");
    }
    const contactId = String(formData.get("contactId") ?? "");
    const genderRaw = String(formData.get("gender") ?? "");
    const result = await updateParticipantProfile(contactId, {
      email: String(formData.get("email") ?? ""),
      firstName: String(formData.get("firstName") ?? ""),
      lastName: String(formData.get("lastName") ?? ""),
      phone: String(formData.get("phone") ?? "") || null,
      birthDate: String(formData.get("birthDate") ?? "") || null,
      gender: (genderRaw === "male" || genderRaw === "female"
        ? genderRaw
        : null) as ParticipantGender | null,
      lastCategory: String(formData.get("lastCategory") ?? "") || null,
    });
    if (!result.ok) {
      redirect(`/admin/contacts?error=${encodeURIComponent(result.message)}`);
    }
    redirect("/admin/contacts?saved=1");
  }

  async function deleteContacts(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || current.role !== "admin") {
      redirect("/admin");
    }
    const ids = formData.getAll("contactIds").map(String);
    const result = await deleteParticipantProfiles(ids);
    if (!result.ok) {
      redirect(`/admin/contacts?error=${encodeURIComponent(result.message)}`);
    }
    redirect("/admin/contacts?saved=1");
  }

  return (
    <div className="stack">
      <PageIntro
        title="Contactos"
        lede="Directorio de participantes (importados e inscritos). Un correo puede aparecer varias veces si hay distintas personas."
      />
      {params.error ? <p className="error">{params.error}</p> : null}
      {params.saved ? <p className="notice">Cambios guardados.</p> : null}
      <section className="card stack">
        <form className="filters" action="/admin/contacts">
          <label>
            Búsqueda
            <input
              name="q"
              type="search"
              placeholder="Buscar por nombre, correo o teléfono"
              defaultValue={params.q ?? ""}
            />
          </label>
          <label>
            Eventos en los que participó
            <select name="event" defaultValue={eventId}>
              <option value="all">Todos los eventos</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </label>
          <div className="inline-actions">
            <button type="submit">Buscar</button>
            <a className="button ghost" href="/admin/contacts">
              Limpiar filtros
            </a>
          </div>
        </form>
        <div className="toolbar">
          <p className="hint">
            {contacts.length} contacto{contacts.length === 1 ? "" : "s"} encontrado
            {contacts.length === 1 ? "" : "s"}
          </p>
        </div>
        <ContactsTable
          contacts={contacts}
          canEdit={canEdit}
          updateAction={updateContact}
          deleteAction={deleteContacts}
        />
      </section>
    </div>
  );
}
