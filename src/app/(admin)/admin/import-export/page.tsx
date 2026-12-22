import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canManageOrgContent } from "@/modules/access/rules";
import { listOrganizationEvents } from "@/modules/events/crud";
import { importRegistrationsToEvent } from "@/modules/events/participants-import";
import {
  excelBufferFromForm,
  importCouponsFromExcel,
  importEventsFromExcel,
} from "@/modules/import-export/master-data";
import {
  countParticipantProfiles,
  importParticipantProfilesFromExcel,
} from "@/modules/participants/directory";
import { PageIntro } from "../listing";

export default async function ImportExportPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; imported?: string; skipped?: string }>;
}) {
  const session = await auth();
  if (!session?.organizationId) redirect("/admin/elegir");
  if (!canManageOrgContent(session.role)) {
    redirect("/admin");
  }
  const isAdmin = session.role === "admin";

  const query = await searchParams;
  const total = isAdmin ? await countParticipantProfiles() : 0;
  const activeEvents = (await listOrganizationEvents(session.organizationId, { status: "published" })).concat(
    await listOrganizationEvents(session.organizationId, { status: "draft" }),
  );

  async function importEventExcel(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || !canManageOrgContent(current.role)) redirect("/admin");
    const eventId = String(formData.get("eventId") ?? "");
    if (!eventId) {
      redirect(`/admin/import-export?error=${encodeURIComponent("Selecciona el evento.")}`);
    }
    const upload = await excelBufferFromForm(formData.get("file"));
    if (!upload.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(upload.message)}`);
    }
    const result = await importRegistrationsToEvent(eventId, current.organizationId, upload.buffer);
    if (!result.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(result.message)}`);
    }
    redirect(
      `/admin/import-export?ok=1&imported=${encodeURIComponent(String(result.imported))}&skipped=${encodeURIComponent(String(result.skipped))}`,
    );
  }

  async function importEventsMasterExcel(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || !canManageOrgContent(current.role)) redirect("/admin");
    const upload = await excelBufferFromForm(formData.get("file"));
    if (!upload.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(upload.message)}`);
    }
    const result = await importEventsFromExcel(current.organizationId, upload.buffer);
    if (!result.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(result.message)}`);
    }
    redirect(
      `/admin/import-export?ok=1&imported=${encodeURIComponent(String(result.imported))}&skipped=${encodeURIComponent(String(result.skipped))}`,
    );
  }

  async function importCouponsMasterExcel(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || !canManageOrgContent(current.role)) redirect("/admin");
    const upload = await excelBufferFromForm(formData.get("file"));
    if (!upload.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(upload.message)}`);
    }
    const result = await importCouponsFromExcel(current.organizationId, upload.buffer);
    if (!result.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(result.message)}`);
    }
    redirect(
      `/admin/import-export?ok=1&imported=${encodeURIComponent(String(result.imported))}&skipped=${encodeURIComponent(String(result.skipped))}`,
    );
  }

  async function importExcel(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || current.role !== "admin") {
      redirect("/admin");
    }

    const upload = await excelBufferFromForm(formData.get("file"));
    if (!upload.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(upload.message)}`);
    }
    const result = await importParticipantProfilesFromExcel(upload.buffer);
    if (!result.ok) {
      redirect(`/admin/import-export?error=${encodeURIComponent(result.message)}`);
    }
    redirect(
      `/admin/import-export?ok=1&imported=${encodeURIComponent(String(result.imported))}&skipped=${encodeURIComponent(String(result.skipped))}`,
    );
  }

  return (
    <div className="stack">
      <PageIntro
        title="Import / Export"
        lede="Importa y exporta datos maestros (contactos, eventos y cupones) o carga participantes a un evento."
      />

      {query.error ? <p className="error">{query.error}</p> : null}
      {query.ok ? (
        <p className="hint">
          Importación lista: {query.imported ?? "0"} filas procesadas
          {query.skipped && query.skipped !== "0" ? ` (${query.skipped} omitidas)` : ""}.
        </p>
      ) : null}

      <section className="card stack">
        <h2>Carga masiva a un evento</h2>
        <p className="hint">
          Usa el mismo layout de Import / Export (Name, Last Name, Gender, Distance, Email, Category, Info 1). El
          sistema ignora el Bib del archivo y asigna el folio consecutivo. Distance debe coincidir con el nombre de
          la competencia cuando el evento tiene varias.
        </p>
        <form action={importEventExcel} className="stack" encType="multipart/form-data">
          <label>
            Evento
            <select name="eventId" required defaultValue="">
              <option value="" disabled>
                Selecciona un evento
              </option>
              {activeEvents.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                  {event.status === "draft" ? " (borrador)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Archivo Excel
            <input
              name="file"
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              required
            />
          </label>
          <button type="submit">Cargar participantes al evento</button>
        </form>
      </section>

      <div className="cards-2">
        <section className="card stack">
          <h2>Eventos</h2>
          <p className="hint">
            Exporta tus eventos o importa nuevos borradores desde Excel. Columnas: Nombre, Fecha, Lugar, Google Maps,
            Gratuito (si/no), Descripción.
          </p>
          <div className="inline-actions">
            <a className="button ghost" href="/admin/import-export/events/export">
              Exportar eventos (.xlsx)
            </a>
          </div>
          <form action={importEventsMasterExcel} className="stack" encType="multipart/form-data">
            <label>
              Archivo Excel de eventos
              <input
                name="file"
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                required
              />
            </label>
            <button type="submit">Importar eventos</button>
          </form>
        </section>

        <section className="card stack">
          <h2>Cupones</h2>
          <p className="hint">
            Exporta los cupones actuales o importa nuevos desde Excel. Columnas: Código, Tipo (percent/fixed), Valor,
            Descripción, Límite, Vence (YYYY-MM-DD).
          </p>
          <div className="inline-actions">
            <a className="button ghost" href="/admin/coupons/export">
              Exportar cupones (.xls)
            </a>
          </div>
          <form action={importCouponsMasterExcel} className="stack" encType="multipart/form-data">
            <label>
              Archivo Excel de cupones
              <input
                name="file"
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                required
              />
            </label>
            <button type="submit">Importar cupones</button>
          </form>
        </section>
      </div>

      {isAdmin ? (
      <>
      <section className="card stack">
        <h2>Directorio actual</h2>
        <p className="lede">
          {total} contacto{total === 1 ? "" : "s"} en la base (correo + nombre; un correo puede tener varias personas).
        </p>
        <div className="inline-actions">
          <a className="button" href="/admin/import-export/export">
            Exportar Excel
          </a>
        </div>
      </section>

      <section className="card stack">
        <h2>Importar contactos</h2>
        <p className="hint">
          Layout Tempozero A–T: Bib, Chip ID, Name, Last Name, Gender, Distance, Email, Category, Wave, Chip ID2, Team
          name, Bib (alphanumeric), Info 1 (nacimiento), Info 2 (tel. emergencia), Info 3 (contacto emergencia), Info
          4 (foto / URL Cloudflare), Info 5 (comprobante / URL Cloudflare), PLAYERAS Unisex, PLAYERAS Dama, JERSEY MTB.
          También se aceptan columnas en español (Nombre/Apellido/Correo). Si el contacto ya existe, solo se completan
          los campos vacíos.
        </p>
        <form action={importExcel} className="stack" encType="multipart/form-data">
          <label>
            Archivo Excel
            <input name="file" type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" required />
          </label>
          <button type="submit">Cargar contactos</button>
        </form>
      </section>
      </>
      ) : null}
    </div>
  );
}
