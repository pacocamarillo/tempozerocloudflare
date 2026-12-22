"use client";

const DEFAULT_FIELDS = {
  firstName: "firstName",
  lastName: "lastName",
  birthDate: "birthDate",
  email: "email",
  competitionId: "competitionId",
  gender: "gender",
};

export function WaiverDownloadButton({
  eventId,
  categoryFieldIds = [],
  fields = DEFAULT_FIELDS,
}: {
  eventId: string;
  categoryFieldIds?: string[];
  fields?: typeof DEFAULT_FIELDS;
}) {
  return (
    <button
      type="button"
      className="ghost"
      onClick={(event) => {
        const form = event.currentTarget.form;
        if (!form) return;
        const data = new FormData(form);
        if (data.has("firstName_0")) {
          const participants = [];
          for (let index = 0; index < 30; index += 1) {
            const firstName = String(data.get(`firstName_${index}`) ?? "").trim();
            const email = String(data.get(`email_${index}`) ?? "").trim();
            if (!firstName && !email) break;
            participants.push({
              firstName,
              lastName: String(data.get(`lastName_${index}`) ?? ""),
              email,
              birthDate: String(data.get(`birthDate_${index}`) ?? ""),
              gender: String(data.get(`gender_${index}`) ?? ""),
              guardianName: String(data.get(`guardianName_${index}`) ?? ""),
            });
          }
          void fetch(`/eventos/${eventId}/carta`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              competitionId: String(data.get("competitionId") ?? ""),
              participants,
            }),
          })
            .then(async (response) => {
              if (!response.ok) return;
              const blob = await response.blob();
              window.open(URL.createObjectURL(blob), "_blank", "noopener");
            })
            .catch(() => undefined);
          return;
        }
        const params = new URLSearchParams();
        params.set("firstName", String(data.get(fields.firstName) ?? ""));
        params.set("lastName", String(data.get(fields.lastName) ?? ""));
        params.set("birthDate", String(data.get(fields.birthDate) ?? ""));
        params.set("email", String(data.get(fields.email) ?? ""));
        params.set("competitionId", String(data.get(fields.competitionId) ?? ""));
        params.set("gender", String(data.get(fields.gender) ?? ""));
        const category = categoryFieldIds
          .map((fieldId) => String(data.get(`field_${fieldId}`) ?? "").trim())
          .find(Boolean);
        if (category) params.set("category", category);
        const guardianField = fields.birthDate.replace("birthDate", "guardianName");
        const guardian = String(data.get(guardianField) || data.get("guardianName") || "").trim();
        if (guardian) params.set("guardianName", guardian);
        window.open(`/eventos/${eventId}/carta?${params.toString()}`, "_blank", "noopener");
      }}
    >
      Descargar carta de exoneración (PDF)
    </button>
  );
}
