"use client";

import { useRef, useState } from "react";
import {
  createSponsorId,
  MAX_SPONSOR_IMAGE_BYTES,
  MAX_SPONSORS,
  SPONSOR_IMAGE_TYPES,
  sponsorRegistrationPath,
  type EventSponsorDraft,
} from "@/modules/events/branding-shared";

type DraftSponsor = {
  id: string;
  name: string;
  url: string;
  imageDataUrl: string;
};

function toDraft(sponsors: EventSponsorDraft[]): DraftSponsor[] {
  return sponsors.map((sponsor) => ({
    id: sponsor.id?.trim() || createSponsorId(),
    name: sponsor.name,
    url: sponsor.url,
    imageDataUrl: sponsor.imageDataUrl,
  }));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

export function SponsorListEditor({
  eventId,
  baseUrl,
  initialSponsors,
}: {
  eventId: string;
  baseUrl: string;
  initialSponsors: EventSponsorDraft[];
}) {
  const [rows, setRows] = useState<DraftSponsor[]>(() =>
    initialSponsors.length > 0 ? toDraft(initialSponsors) : [],
  );
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const cleanBase = baseUrl.replace(/\/$/, "");

  async function copySponsorLink(id: string, shareUrl: string) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 2000);
    } catch {
      // Fallback: user can select and copy directly from the read-only input.
    }
  }

  function addRow() {
    if (rows.length >= MAX_SPONSORS) return;
    setBulkMessage(null);
    setRows((current) => [
      ...current,
      { id: createSponsorId(), name: "", url: "", imageDataUrl: "" },
    ]);
  }

  function removeRow(id: string) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  async function handleBulkFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const available = MAX_SPONSORS - rows.length;
    if (available <= 0) {
      setBulkMessage(`Ya alcanzaste el máximo de ${MAX_SPONSORS} patrocinadores.`);
      return;
    }

    const accepted: DraftSponsor[] = [];
    let skipped = 0;

    for (const file of files) {
      if (accepted.length >= available) {
        skipped += 1;
        continue;
      }
      if (
        !SPONSOR_IMAGE_TYPES.includes(file.type as (typeof SPONSOR_IMAGE_TYPES)[number]) ||
        file.size > MAX_SPONSOR_IMAGE_BYTES
      ) {
        skipped += 1;
        continue;
      }
      try {
        const imageDataUrl = await readFileAsDataUrl(file);
        if (!imageDataUrl) {
          skipped += 1;
          continue;
        }
        accepted.push({
          id: createSponsorId(),
          name: "",
          url: "",
          imageDataUrl,
        });
      } catch {
        skipped += 1;
      }
    }

    if (accepted.length > 0) {
      setRows((current) => [...current, ...accepted].slice(0, MAX_SPONSORS));
    }

    if (skipped > 0) {
      setBulkMessage(
        `Se agregaron ${accepted.length} logotipo(s). Se omitieron ${skipped} (formato no permitido, mayores a 2 MB o por superar el límite de ${MAX_SPONSORS}).`,
      );
    } else {
      setBulkMessage(`Se agregaron ${accepted.length} logotipo(s). Completa sus datos y guarda los cambios.`);
    }
  }

  return (
    <div className="stack">
      <p className="hint">
        Agrega o quita patrocinadores según necesites. Solo se publican los que tengan imagen. Máximo{" "}
        {MAX_SPONSORS}.
      </p>
      <input type="hidden" name="sponsorCount" value={rows.length} />
      <input
        ref={bulkInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif"
        style={{ display: "none" }}
        onChange={handleBulkFiles}
      />
      {bulkMessage ? <p className="hint">{bulkMessage}</p> : null}
      <div className="sponsor-grid">
        {rows.map((row, index) => (
          <div key={row.id} className="stack card" style={{ padding: 12 }}>
            <div className="inline-actions" style={{ justifyContent: "space-between" }}>
              <p className="hint">Patrocinador {index + 1}</p>
              <button type="button" className="ghost" onClick={() => removeRow(row.id)}>
                Eliminar
              </button>
            </div>
            <p className="hint" style={{ fontSize: 12, wordBreak: "break-all" }}>
              ID: {row.id}
            </p>
            <label>
              Link de registro con fondo de patrocinador
              <input
                type="text"
                readOnly
                value={`${cleanBase}${sponsorRegistrationPath(eventId, row.id)}`}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
            <div className="inline-actions">
              <button
                type="button"
                className="ghost"
                onClick={() =>
                  copySponsorLink(row.id, `${cleanBase}${sponsorRegistrationPath(eventId, row.id)}`)
                }
              >
                {copiedId === row.id ? "Link copiado" : "Copiar link"}
              </button>
              <a
                className="hint"
                href={sponsorRegistrationPath(eventId, row.id)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir registro
              </a>
            </div>
            <input type="hidden" name={`sponsorId_${index}`} value={row.id} />
            {row.imageDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={row.imageDataUrl} alt="" style={{ maxWidth: "100%", maxHeight: 72 }} />
            ) : null}
            <input type="hidden" name={`sponsorImageExisting_${index}`} value={row.imageDataUrl} />
            <label>
              Imagen
              <input
                name={`sponsorImage_${index}`}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
              />
            </label>
            <label>
              Nombre
              <input
                name={`sponsorName_${index}`}
                defaultValue={row.name}
                onChange={(event) => {
                  const value = event.target.value;
                  setRows((current) =>
                    current.map((item) => (item.id === row.id ? { ...item, name: value } : item)),
                  );
                }}
              />
            </label>
            <label>
              URL
              <input
                name={`sponsorUrl_${index}`}
                type="url"
                defaultValue={row.url}
                placeholder="https://"
                onChange={(event) => {
                  const value = event.target.value;
                  setRows((current) =>
                    current.map((item) => (item.id === row.id ? { ...item, url: value } : item)),
                  );
                }}
              />
            </label>
          </div>
        ))}
      </div>
      {rows.length === 0 ? <p className="empty">Aún no hay patrocinadores. Agrega el primero.</p> : null}
      <div className="inline-actions">
        <button type="button" className="ghost" onClick={addRow} disabled={rows.length >= MAX_SPONSORS}>
          Agregar patrocinador
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => bulkInputRef.current?.click()}
          disabled={rows.length >= MAX_SPONSORS}
        >
          Carga masiva de patrocinadores
        </button>
      </div>
    </div>
  );
}
