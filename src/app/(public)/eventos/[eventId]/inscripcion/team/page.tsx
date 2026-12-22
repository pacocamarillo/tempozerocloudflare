import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LegalIntroLinks } from "@/components/legal-links";
import { registrationIsOpen } from "@/modules/events/crud";
import { getCachedCompetitions, getCachedPublicEvent } from "@/modules/events/public-cache";
import { registerTeam } from "@/modules/events/teams";
import type { ParticipantGender, ParticipantInput } from "@/modules/events/types";
import { GUARDIAN_ANSWER_KEY } from "@/modules/events/minor";
import { WaiverDownloadButton } from "../../../waiver-download-button";
import { BirthDateWithGuardian } from "../../../birth-date-with-guardian";

export const revalidate = 60;

function memberFromForm(formData: FormData, index: number): ParticipantInput {
  const guardianName = String(formData.get(`guardianName_${index}`) ?? "").trim();
  return {
    email: String(formData.get(`email_${index}`) ?? ""),
    firstName: String(formData.get(`firstName_${index}`) ?? ""),
    lastName: String(formData.get(`lastName_${index}`) ?? ""),
    birthDate: String(formData.get(`birthDate_${index}`) ?? ""),
    gender: String(formData.get(`gender_${index}`) ?? "") as ParticipantGender,
    documentType: "other",
    documentNumber: "",
    answers: guardianName ? { [GUARDIAN_ANSWER_KEY]: guardianName } : undefined,
  };
}

export default async function TeamInscripcionPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ competitionId?: string; error?: string; ok?: string; status?: string; registrationId?: string; registrationIds?: string }>;
}) {
  const { eventId } = await params;
  const query = await searchParams;
  const event = await getCachedPublicEvent(eventId);
  if (!event) notFound();
  if (!registrationIsOpen(event)) {
    return (
      <div className="stack auth-card">
        <h1>Inscripción cerrada</h1>
        <Link href={`/eventos/${eventId}`}>Volver al evento</Link>
      </div>
    );
  }

  const comps = (await getCachedCompetitions(eventId)).filter((c) => c.mode === "team");
  const selectedId = query.competitionId ?? comps[0]?.id ?? "";
  const selected = comps.find((c) => c.id === selectedId) ?? null;
  const slots = selected?.teamMinSize ?? 2;

  async function submit(formData: FormData) {
    "use server";
    const competitionId = String(formData.get("competitionId") ?? "");
    const memberCount = Number(formData.get("memberCount") ?? slots);
    const members = Array.from({ length: memberCount }, (_, index) => memberFromForm(formData, index));
    const result = await registerTeam({
      eventId,
      competitionId,
      teamName: String(formData.get("teamName") ?? ""),
      members,
      acceptedTerms: formData.get("acceptedTerms") === "on",
      acceptedWaiver: formData.get("acceptedWaiver") === "on",
    });
    if (!result.ok) {
      redirect(
        `/eventos/${eventId}/inscripcion/team?competitionId=${encodeURIComponent(competitionId)}&error=${encodeURIComponent(result.message)}`,
      );
    }
    const registrationId = result.registrationIds[0] ?? "";
    redirect(
      `/eventos/${eventId}/inscripcion/team?ok=1&status=${encodeURIComponent(result.status)}&registrationId=${encodeURIComponent(registrationId)}&registrationIds=${encodeURIComponent(result.registrationIds.join(","))}`,
    );
  }

  if (query.ok) {
    return (
      <div className="stack register-page">
        <h1>Equipo inscrito</h1>
        <p className="lede">
          {query.status === "confirmed"
            ? "El equipo quedó confirmado."
            : "El equipo quedó pendiente de pago."}
        </p>
        {query.registrationIds || query.registrationId ? (
          <a
            className="button"
            href={`/eventos/${eventId}/carta?${query.registrationIds ? `registrationIds=${encodeURIComponent(query.registrationIds)}` : `registrationId=${encodeURIComponent(query.registrationId ?? "")}`}`}
          >
            Descargar carta de exoneración (PDF)
          </a>
        ) : null}
        <Link href={`/eventos/${eventId}`}>Volver al evento</Link>
      </div>
    );
  }

  return (
    <div className="stack register-page">
      <header>
        <p className="hint">
          <Link href={`/eventos/${eventId}`}>{event.name}</Link>
        </p>
        <h1>Inscripción de equipo</h1>
        <p className="lede">
          {selected
            ? `Mínimo ${selected.teamMinSize ?? 2} integrantes${selected.teamNameRequired ? " y nombre de equipo" : ""}.`
            : "Elige una competencia de equipo."}
        </p>
        <LegalIntroLinks />
      </header>
      {query.error ? <p className="error">{query.error}</p> : null}

      {comps.length === 0 ? (
        <p className="empty">No hay competencias de equipo en este evento.</p>
      ) : (
        <form action={submit} className="stack register-form">
          <div className="register-grid">
            <label className="full">
              Competencia
              <select name="competitionId" defaultValue={selectedId} required>
                {comps.map((competition) => (
                  <option key={competition.id} value={competition.id} disabled={competition.full}>
                    {competition.name}
                    {competition.full ? " (sin cupo)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <input type="hidden" name="memberCount" value={slots} />
            <label className="full">
              Nombre del equipo
              <input name="teamName" required={Boolean(selected?.teamNameRequired)} />
            </label>
          </div>

          {Array.from({ length: slots }, (_, index) => (
            <fieldset key={index} className="stack">
              <legend>Integrante {index + 1}</legend>
              <div className="register-grid">
                <label>
                  Nombre
                  <input name={`firstName_${index}`} required autoComplete="given-name" />
                </label>
                <label>
                  Apellido
                  <input name={`lastName_${index}`} required autoComplete="family-name" />
                </label>
                <label>
                  Género
                  <select name={`gender_${index}`} required defaultValue="">
                    <option value="" disabled>
                      Elige
                    </option>
                    <option value="male">Varonil</option>
                    <option value="female">Femenil</option>
                  </select>
                </label>
                <BirthDateWithGuardian dateName={`birthDate_${index}`} guardianName={`guardianName_${index}`} />
                <label className="full">
                  Correo
                  <input name={`email_${index}`} type="email" required autoComplete="email" inputMode="email" />
                </label>
              </div>
            </fieldset>
          ))}

          <div className="register-grid">
            <label className="switch-row full">
              <input name="acceptedTerms" type="checkbox" required />
              Acepto los{" "}
              <Link href="/terminos" target="_blank">
                términos y condiciones
              </Link>{" "}
              y el{" "}
              <Link href="/aviso-de-privacidad" target="_blank">
                aviso de privacidad
              </Link>
            </label>
            <label className="switch-row full">
              <input name="acceptedWaiver" type="checkbox" required />
              Acepto la carta de exoneración
            </label>
            <div className="register-actions full">
              <div className="stack">
                <WaiverDownloadButton
                  eventId={eventId}
                  fields={{
                    firstName: "firstName_0",
                    lastName: "lastName_0",
                    birthDate: "birthDate_0",
                    email: "email_0",
                    competitionId: "competitionId",
                    gender: "gender_0",
                  }}
                />
                <p className="hint">El PDF incluye a los integrantes capturados en este formulario.</p>
              </div>
              <button type="submit">Inscribir equipo</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
