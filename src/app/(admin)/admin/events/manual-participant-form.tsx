"use client";

import { useMemo, useState } from "react";

type CategoryOption = { fieldId: string; value: string };
type CompetitionOption = { id: string; name: string; categories: CategoryOption[] };

export function ManualParticipantForm({
  competitions,
  action,
}: {
  competitions: CompetitionOption[];
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [competitionId, setCompetitionId] = useState(competitions[0]?.id ?? "");
  const categories = useMemo(
    () => competitions.find((item) => item.id === competitionId)?.categories ?? [],
    [competitions, competitionId],
  );

  if (competitions.length === 0) {
    return <p className="empty">Agrega una competencia antes de cargar participantes.</p>;
  }

  return (
    <form action={action} className="stack">
      <div className="filters">
        <label>
          Nombre
          <input name="firstName" required autoComplete="given-name" />
        </label>
        <label>
          Apellido
          <input name="lastName" required autoComplete="family-name" />
        </label>
        <label>
          Correo
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Género
          <select name="gender" required defaultValue="male">
            <option value="male">Varonil</option>
            <option value="female">Femenil</option>
          </select>
        </label>
        <label>
          Nacimiento
          <input name="birthDate" type="date" required />
        </label>
        <label>
          Competencia
          <select
            name="competitionId"
            required
            value={competitionId}
            onChange={(event) => setCompetitionId(event.target.value)}
          >
            {competitions.map((competition) => (
              <option key={competition.id} value={competition.id}>
                {competition.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Categoría
          <select
            key={competitionId}
            name="category"
            required={categories.length > 0}
            defaultValue={categories[0] ? `${categories[0].fieldId}::${categories[0].value}` : ""}
          >
            {categories.length === 0 ? <option value="">Sin categorías</option> : null}
            {categories.map((category) => (
              <option key={`${category.fieldId}:${category.value}`} value={`${category.fieldId}::${category.value}`}>
                {category.value}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estado
          <input value="Pagada" readOnly />
        </label>
        <label>
          Folio
          <input value="Consecutivo automático" readOnly />
        </label>
      </div>
      <div className="actions">
        <button type="submit">Guardar</button>
      </div>
    </form>
  );
}
