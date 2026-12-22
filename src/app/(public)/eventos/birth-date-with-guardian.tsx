"use client";

import { useState } from "react";
import { isMinorBirthDate } from "@/modules/events/minor";

export function BirthDateWithGuardian({
  dateName,
  guardianName,
}: {
  dateName: string;
  guardianName: string;
}) {
  const [birthDate, setBirthDate] = useState("");
  const minor = isMinorBirthDate(birthDate);

  return (
    <>
      <label>
        Fecha de nacimiento
        <input
          name={dateName}
          type="date"
          required
          autoComplete="bday"
          value={birthDate}
          onChange={(event) => setBirthDate(event.target.value)}
        />
      </label>
      {minor ? (
        <label className="full">
          Nombre del padre o tutor
          <input name={guardianName} required autoComplete="section-guardian name" />
        </label>
      ) : null}
    </>
  );
}
