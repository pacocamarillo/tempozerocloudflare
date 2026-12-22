"use client";

import { useState } from "react";

type CompetitionOption = { id: string; name: string };

/** Checkbox "Competencia específica" + multi-select de competencias del evento. */
export function CompetitionScopeField({
  competitions,
  selectedIds = [],
  name = "competitionIds",
}: {
  competitions: CompetitionOption[];
  selectedIds?: string[];
  name?: string;
}) {
  const [specific, setSpecific] = useState(selectedIds.length > 0);

  return (
    <div className="stack">
      <label className="switch-row">
        <input
          type="checkbox"
          checked={specific}
          onChange={(event) => setSpecific(event.target.checked)}
        />
        Competencia específica
      </label>
      {specific ? (
        <fieldset className="stack">
          <legend className="hint">Aplica a estas competencias</legend>
          {competitions.length === 0 ? (
            <p className="hint">Todavía no hay competencias en este evento.</p>
          ) : (
            competitions.map((competition) => (
              <label key={competition.id} className="switch-row">
                <input
                  type="checkbox"
                  name={name}
                  value={competition.id}
                  defaultChecked={selectedIds.includes(competition.id)}
                />
                {competition.name}
              </label>
            ))
          )}
        </fieldset>
      ) : null}
    </div>
  );
}
