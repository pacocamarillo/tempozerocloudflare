"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  filterCategoryOptions,
  isCategoryFormField,
  type Gender,
} from "@/modules/events/category-eligibility";
import { isMinorBirthDate } from "@/modules/events/minor";
import { isCategoryFieldLabel, isPhoneFieldLabel } from "@/modules/participants/helpers";

type CompetitionOption = {
  id: string;
  name: string;
  priceCents: number;
  full: boolean;
  mode?: "individual" | "team";
};

type ApparelOption = {
  code: string;
  label: string;
  sizes: string[];
};

type FormFieldOption = {
  id: string;
  label: string;
  fieldType: string;
  required: boolean;
  options: string[];
  section?: string;
};

type AddOnOption = {
  id: string;
  name: string;
  priceCents: number;
  required: boolean;
  options: string[];
};

type DraftParticipant = {
  email: string;
  firstName: string;
  lastName: string;
  gender: string;
  birthDate: string;
  guardianName: string;
  photoKey: string;
  category: string;
  fields: Record<string, string>;
  addOns: Record<string, string>;
  apparel: Record<string, string>;
};

type ProfileSuggestion = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  phone: string | null;
  gender: Gender | null;
  lastCategory: string | null;
};

export function RegistrationForm({
  eventId,
  eventDateIso,
  competitions,
  selectedCompetitionId,
  fields,
  paymentFields = [],
  paymentHtml = null,
  addOns,
  apparelItems = [],
  action,
}: {
  eventId: string;
  eventDateIso: string;
  competitions: CompetitionOption[];
  selectedCompetitionId: string;
  fields: FormFieldOption[];
  paymentFields?: FormFieldOption[];
  paymentHtml?: string | null;
  addOns: AddOnOption[];
  apparelItems?: ApparelOption[];
  action: (formData: FormData) => void | Promise<void>;
}) {
  const eventDate = useMemo(() => new Date(eventDateIso), [eventDateIso]);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [birthDate, setBirthDate] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fileStatus, setFileStatus] = useState<Record<string, "idle" | "uploading" | "ready" | "error">>({});
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});
  const [suggestions, setSuggestions] = useState<ProfileSuggestion[]>([]);
  const [lookupState, setLookupState] = useState<"idle" | "loading" | "done">("idle");
  const [lookupHint, setLookupHint] = useState("");
  const [photoKey, setPhotoKey] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoStatus, setPhotoStatus] = useState<"idle" | "uploading" | "ready" | "error">("idle");
  const [photoError, setPhotoError] = useState("");
  const [step, setStep] = useState<"participant" | "legal">("participant");
  const [drafts, setDrafts] = useState<DraftParticipant[]>([]);
  const [formError, setFormError] = useState("");
  const [formEpoch, setFormEpoch] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const skippedFocus = useRef(false);

  const categoryReady = Boolean(gender && birthDate);
  const minor = isMinorBirthDate(birthDate);

  useEffect(() => {
    if (!skippedFocus.current) {
      skippedFocus.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step]);
  const formFields = fields.filter((field) => field.section !== "payment");
  const categoryFields = formFields.filter((field) => isCategoryFormField(field));
  const otherFields = formFields.filter((field) => !isCategoryFormField(field));
  const uploadingFiles = Object.values(fileStatus).some((status) => status === "uploading");

  useEffect(() => {
    const normalized = email.trim().toLowerCase();
    if (!normalized.includes("@") || !normalized.includes(".")) {
      setSuggestions([]);
      setLookupState("idle");
      setLookupHint("");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLookupState("loading");
      try {
        const response = await fetch(`/api/participantes?email=${encodeURIComponent(normalized)}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as { ok?: boolean; profiles?: ProfileSuggestion[] };
        if (!response.ok || !data.ok) {
          setSuggestions([]);
          setLookupHint("No se pudo buscar participantes con este correo.");
          setLookupState("done");
          return;
        }
        const profiles = data.profiles ?? [];
        setSuggestions(profiles);
        if (profiles.length === 0) {
          setLookupHint("Correo nuevo: completa los datos del participante.");
        } else if (profiles.length === 1) {
          applyProfile(profiles[0]!);
          setLookupHint("Datos recuperados de un participante previo.");
        } else {
          setLookupHint(`Hay ${profiles.length} participantes con este correo. Elige uno.`);
        }
        setLookupState("done");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setSuggestions([]);
        setLookupHint("No se pudo buscar participantes con este correo.");
        setLookupState("done");
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // applyProfile is stable enough via closure over setters; intentionally omit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  function applyProfile(profile: ProfileSuggestion) {
    setFirstName((current) => current || profile.firstName);
    setLastName((current) => current || profile.lastName);
    setBirthDate((current) => current || profile.birthDate || "");
    setGender((current) => current || profile.gender || "");

    setFieldValues((current) => {
      const next = { ...current };
      for (const field of [...formFields, ...paymentFields]) {
        if (field.fieldType === "heading" || field.fieldType === "file") continue;
        if (current[field.id]) continue;
        if (profile.phone && isPhoneFieldLabel(field.label)) {
          next[field.id] = profile.phone;
        }
        if (profile.lastCategory && isCategoryFieldLabel(field.label)) {
          if (field.options.length === 0 || field.options.includes(profile.lastCategory)) {
            next[field.id] = profile.lastCategory;
          } else {
            const match = field.options.find(
              (option) => option.toLowerCase() === profile.lastCategory!.toLowerCase(),
            );
            if (match) next[field.id] = match;
          }
        }
      }
      return next;
    });
  }

  async function uploadAttachment(fieldId: string, file: File | null, required: boolean) {
    setFileErrors((current) => ({ ...current, [fieldId]: "" }));
    if (!file) {
      setFieldValues((current) => ({ ...current, [fieldId]: "" }));
      setFileStatus((current) => ({ ...current, [fieldId]: required ? "idle" : "idle" }));
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setFileStatus((current) => ({ ...current, [fieldId]: "error" }));
      setFileErrors((current) => ({
        ...current,
        [fieldId]: "Usa un archivo PDF, JPG, PNG o WebP.",
      }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileStatus((current) => ({ ...current, [fieldId]: "error" }));
      setFileErrors((current) => ({
        ...current,
        [fieldId]: "El archivo no puede superar 5 MB.",
      }));
      return;
    }

    setFileStatus((current) => ({ ...current, [fieldId]: "uploading" }));
    try {
      const signedResponse = await fetch("/api/uploads/registration-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, contentLength: file.size }),
      });
      const signed = (await signedResponse.json()) as {
        ok?: boolean;
        message?: string;
        uploadUrl?: string;
        key?: string;
      };
      if (!signedResponse.ok || !signed.ok || !signed.uploadUrl || !signed.key) {
        throw new Error(signed.message || "No se pudo preparar la carga.");
      }
      const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("No se pudo subir el archivo.");
      setFieldValues((current) => ({ ...current, [fieldId]: signed.key! }));
      setFileStatus((current) => ({ ...current, [fieldId]: "ready" }));
    } catch (error) {
      setFileStatus((current) => ({ ...current, [fieldId]: "error" }));
      setFileErrors((current) => ({
        ...current,
        [fieldId]: error instanceof Error ? error.message : "No se pudo subir el archivo.",
      }));
      setFieldValues((current) => ({ ...current, [fieldId]: "" }));
    }
  }

  function renderField(field: FormFieldOption, full = true) {
    if (field.fieldType === "heading") {
      return (
        <h3 key={field.id} className="full">
          {field.label}
        </h3>
      );
    }

    const categoryField = isCategoryFormField(field);
    const options = categoryField
      ? filterCategoryOptions({
          label: field.label,
          options: field.options,
          gender: gender || null,
          birthDate,
          eventDate,
        })
      : field.options;

    if (categoryField && options.length === 0) return null;
    const className = full ? "full" : undefined;
    const value = fieldValues[field.id] ?? "";

    if (field.fieldType === "file") {
      return (
        <div key={field.id} className={className ? `${className} stack` : "stack"}>
          <label>
            {field.label}
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              required={field.required && !value}
              onChange={(event) => {
                void uploadAttachment(field.id, event.target.files?.[0] ?? null, field.required);
              }}
            />
          </label>
          <input type="hidden" name={`field_${field.id}`} value={value} />
          <p className="hint">PDF, JPG, PNG o WebP · máximo 5 MB</p>
          {fileStatus[field.id] === "uploading" ? <p className="hint">Subiendo archivo…</p> : null}
          {fileStatus[field.id] === "ready" ? <p className="hint">Archivo listo.</p> : null}
          {fileErrors[field.id] ? <p className="error">{fileErrors[field.id]}</p> : null}
        </div>
      );
    }

    if (field.fieldType === "textarea") {
      return (
        <label key={field.id} className={className}>
          {field.label}
          <textarea
            name={`field_${field.id}`}
            required={field.required}
            value={value}
            onChange={(event) =>
              setFieldValues((current) => ({ ...current, [field.id]: event.target.value }))
            }
          />
        </label>
      );
    }

    if (field.fieldType === "select" || field.fieldType === "radio") {
      return (
        <label key={field.id} className={className}>
          {field.label}
          <select
            name={`field_${field.id}`}
            required={field.required && options.length > 0}
            value={value}
            onChange={(event) =>
              setFieldValues((current) => ({ ...current, [field.id]: event.target.value }))
            }
            key={`${field.id}-${gender}-${birthDate}-${options.join("|")}`}
          >
            <option value="" disabled>
              Elige
            </option>
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      );
    }

    return (
      <label key={field.id} className={className}>
        {field.label}
        <input
          name={`field_${field.id}`}
          type={field.fieldType === "number" ? "number" : "text"}
          required={field.required}
          value={value}
          onChange={(event) =>
            setFieldValues((current) => ({ ...current, [field.id]: event.target.value }))
          }
        />
      </label>
    );
  }

  async function uploadPhoto(file: File | null) {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
    setPhotoKey("");
    setPhotoError("");
    if (!file) {
      setPhotoStatus("idle");
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setPhotoStatus("error");
      setPhotoError("Usa una foto JPG, PNG o WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoStatus("error");
      setPhotoError("La foto no puede superar 5 MB.");
      return;
    }

    setPhotoStatus("uploading");
    setPhotoPreview(URL.createObjectURL(file));
    try {
      const signedResponse = await fetch("/api/uploads/registration-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, contentLength: file.size }),
      });
      const signed = (await signedResponse.json()) as {
        ok?: boolean;
        message?: string;
        uploadUrl?: string;
        key?: string;
      };
      if (!signedResponse.ok || !signed.ok || !signed.uploadUrl || !signed.key) {
        throw new Error(signed.message || "No se pudo preparar la carga.");
      }
      const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("No se pudo subir la foto a almacenamiento.");
      setPhotoKey(signed.key);
      setPhotoStatus("ready");
    } catch (error) {
      setPhotoStatus("error");
      setPhotoError(error instanceof Error ? error.message : "No se pudo subir la foto.");
      setPhotoKey("");
    }
  }

  const visibleCategories = categoryReady
    ? categoryFields.map((field) => renderField(field)).filter(Boolean)
    : [];

  function readDraft(form: HTMLFormElement): DraftParticipant | null {
    if (!form.reportValidity()) return null;
    const data = new FormData(form);
    const next: DraftParticipant = {
      email: String(data.get("email") ?? "").trim(),
      firstName: String(data.get("firstName") ?? "").trim(),
      lastName: String(data.get("lastName") ?? "").trim(),
      gender: String(data.get("gender") ?? "").trim(),
      birthDate: String(data.get("birthDate") ?? "").trim(),
      guardianName: String(data.get("guardianName") ?? "").trim(),
      photoKey,
      category: "",
      fields: {},
      addOns: {},
      apparel: {},
    };
    if (isMinorBirthDate(next.birthDate) && !next.guardianName) {
      setFormError("El participante es menor de edad. Indica el nombre del padre o tutor.");
      return null;
    }
    for (const [key, value] of data.entries()) {
      const text = String(value);
      if (key.startsWith("field_")) next.fields[key.slice("field_".length)] = text;
      if (key.startsWith("addon_")) next.addOns[key.slice("addon_".length)] = text;
      if (key.startsWith("apparel_")) next.apparel[key.slice("apparel_".length)] = text;
    }
    next.category = categoryFields.map((field) => next.fields[field.id]?.trim()).find(Boolean) ?? "";
    setFormError("");
    return next;
  }

  function clearPerson() {
    setEmail("");
    setFirstName("");
    setLastName("");
    setGender("");
    setBirthDate("");
    setFieldValues({});
    setPhotoKey("");
    setPhotoPreview(null);
    setPhotoStatus("idle");
    setPhotoError("");
    setFileStatus({});
    setFileErrors({});
    setSuggestions([]);
    setLookupHint("");
    setFormEpoch((value) => value + 1);
  }

  function addParticipant(form: HTMLFormElement) {
    const draft = readDraft(form);
    if (!draft) return;
    setDrafts((current) => [...current, draft]);
    clearPerson();
  }

  function continueToLegal(form: HTMLFormElement) {
    const currentBlank = !email.trim() && !firstName.trim() && !lastName.trim();
    if (currentBlank && drafts.length > 0) {
      setFormError("");
      setStep("legal");
      return;
    }
    const draft = readDraft(form);
    if (!draft) return;
    setDrafts((current) => [...current, draft]);
    clearPerson();
    setStep("legal");
  }

  async function downloadDrafts() {
    const response = await fetch(`/eventos/${eventId}/carta`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ competitionId: selectedCompetitionId, participants: drafts }),
    });
    if (!response.ok) {
      setFormError("No se pudo generar la carta.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
  }

  return (
    <form
      action={action}
      className="stack register-form"
      onSubmit={(event) => {
        if (step !== "legal") {
          event.preventDefault();
          continueToLegal(event.currentTarget);
        }
      }}
    >
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="photoKey" value={photoKey} />
      <input type="hidden" name="competitionId" value={selectedCompetitionId} />
      <input type="hidden" name="participantsJson" value={step === "legal" ? JSON.stringify(drafts) : ""} />

      <nav aria-label="Progreso de la inscripción">
        <ol className="progress-tracker">
          <li aria-current={step === "participant" ? "step" : undefined}>1. Participante</li>
          <li aria-current={step === "legal" ? "step" : undefined}>2. Carta y aceptación</li>
        </ol>
      </nav>

      {step === "participant" ? (
      <div className="register-grid" key={formEpoch}>
      <h2 ref={headingRef} tabIndex={-1} className="full">
        Datos del participante
      </h2>
        <label className="full">
          Competencia
          <select
            name="competitionId"
            defaultValue={selectedCompetitionId}
            required
            onChange={(event) => {
              const chosen = competitions.find((competition) => competition.id === event.target.value);
              if (!chosen) return;
              if (chosen.mode === "team") {
                window.location.assign(
                  `/eventos/${eventId}/inscripcion/team?competitionId=${encodeURIComponent(chosen.id)}`,
                );
                return;
              }
              window.location.assign(
                `/eventos/${eventId}/inscripcion?competitionId=${encodeURIComponent(chosen.id)}`,
              );
            }}
          >
            {competitions.map((competition) => (
              <option key={competition.id} value={competition.id} disabled={competition.full}>
                {competition.name}
                {competition.mode === "team" ? " · Equipo" : ""}
                {competition.full ? " (sin cupo)" : ` · $${(competition.priceCents / 100).toFixed(2)}`}
              </option>
            ))}
          </select>
        </label>

        <label className="full">
          Correo
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {lookupState === "loading" ? <p className="hint full">Buscando participantes…</p> : null}
        {lookupHint ? <p className="hint full">{lookupHint}</p> : null}
        {suggestions.length > 1 ? (
          <div className="full stack">
            {suggestions.map((profile) => (
              <button
                key={profile.id}
                type="button"
                className="button"
                onClick={() => {
                  applyProfile(profile);
                  setLookupHint(`Datos de ${profile.firstName} ${profile.lastName} aplicados.`);
                }}
              >
                {profile.firstName} {profile.lastName}
                {profile.birthDate ? ` · ${profile.birthDate}` : ""}
              </button>
            ))}
          </div>
        ) : null}

        <label>
          Nombre
          <input
            name="firstName"
            required
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </label>
        <label>
          Apellido
          <input
            name="lastName"
            required
            autoComplete="family-name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </label>

        <label>
          Género
          <select
            name="gender"
            required
            value={gender}
            onChange={(event) => setGender(event.target.value as Gender | "")}
          >
            <option value="" disabled>
              Elige
            </option>
            <option value="male">Varonil</option>
            <option value="female">Femenil</option>
          </select>
        </label>

        <label>
          Fecha de nacimiento
          <input
            name="birthDate"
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
            <input name="guardianName" required autoComplete="section-guardian name" />
          </label>
        ) : null}

        {categoryFields.length > 0 ? (
          <p className="hint full">
            Primero elige género y fecha de nacimiento. La categoría se filtra con esos datos y con la
            competencia seleccionada.
          </p>
        ) : null}

        {!categoryReady && categoryFields.length > 0 ? (
          <label className="full">
            Categoría
            <select disabled defaultValue="">
              <option value="">Completa género y fecha de nacimiento</option>
            </select>
          </label>
        ) : null}
        {categoryReady && categoryFields.length > 0 && visibleCategories.length === 0 ? (
          <p className="hint full">No hay categoría para tu género, edad o competencia.</p>
        ) : null}
        {visibleCategories}

        {otherFields.map((field) => renderField(field))}

        {addOns.map((addOn) => (
          <label
            key={addOn.id}
            className={addOn.options.length === 0 ? "switch-row full" : "full"}
          >
            {addOn.options.length === 0 ? (
              <>
                <input name={`addon_${addOn.id}`} type="checkbox" required={addOn.required} />
                {addOn.name} (+${(addOn.priceCents / 100).toFixed(2)})
              </>
            ) : (
              <>
                {addOn.name} (+${(addOn.priceCents / 100).toFixed(2)})
                <select name={`addon_${addOn.id}`} required={addOn.required} defaultValue="">
                  <option value="">{addOn.required ? "Elige" : "Sin adicional"}</option>
                  {addOn.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </>
            )}
          </label>
        ))}

        {apparelItems.length > 0 ? (
          <fieldset className="full stack">
            <legend>Artículos incluidos · tallas</legend>
            <p className="hint">Elige una talla por artículo. La selección es obligatoria.</p>
            {apparelItems.map((item) => (
              <div key={item.code} className="stack">
                <p className="hint">{item.label}</p>
                <div className="size-grid mtb-grid" role="radiogroup" aria-label={item.label}>
                  {item.sizes.map((size) => (
                    <label key={size} className="switch-row">
                      <input type="radio" name={`apparel_${item.code}`} value={size} required />
                      {size}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
        ) : null}

        <label className="full">
          Queremos conocerte (opcional)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="user"
            onChange={(event) => {
              void uploadPhoto(event.target.files?.[0] ?? null);
            }}
          />
        </label>
        <p className="hint full">
          Puedes subir una foto tuya (JPG, PNG o WebP, máximo 5 MB). Si la agregas, se incluirá en el correo de
          confirmación. No es obligatoria para completar la inscripción.
        </p>
        {photoStatus === "uploading" ? <p className="hint full">Subiendo foto…</p> : null}
        {photoStatus === "ready" ? <p className="hint full">Foto lista.</p> : null}
        {photoError ? <p className="error full">{photoError}</p> : null}
        {photoPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoPreview}
            alt="Vista previa de tu foto"
            className="full"
            style={{ maxWidth: 220, borderRadius: 12 }}
          />
        ) : null}

        {paymentHtml || paymentFields.length > 0 ? (
          <section className="full stack" aria-labelledby="payment-heading">
            <h2 id="payment-heading">Pagos</h2>
            {paymentHtml ? (
              <div className="card" dangerouslySetInnerHTML={{ __html: paymentHtml }} />
            ) : null}
            {paymentFields.map((field) => renderField(field))}
          </section>
        ) : null}

        {drafts.length > 0 ? (
          <ul className="full">
            {drafts.map((draft, index) => (
              <li key={`${draft.email}-${index}`}>
                {draft.firstName} {draft.lastName}
                {isMinorBirthDate(draft.birthDate) ? " · menor" : ""}
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setDrafts((current) => current.filter((_, item) => item !== index))}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {formError ? <p className="error full">{formError}</p> : null}
        <div className="register-actions full">
          <button
            type="button"
            className="ghost"
            enterKeyHint="next"
            disabled={photoStatus === "uploading" || uploadingFiles}
            onClick={(event) => addParticipant(event.currentTarget.form!)}
          >
            Agregar participante
          </button>
          <button
            type="button"
            enterKeyHint="next"
            disabled={photoStatus === "uploading" || uploadingFiles}
            onClick={(event) => continueToLegal(event.currentTarget.form!)}
          >
            Continuar
          </button>
        </div>
      </div>
      ) : (
      <div className="stack">
        <h2 ref={headingRef} tabIndex={-1}>
          Carta y aceptación
        </h2>
        <p className="lede">Estos datos quedan en la carta de exoneración.</p>
        <ul>
          {drafts.map((draft, index) => (
            <li key={`${draft.email}-${index}`}>
              {draft.firstName} {draft.lastName} · {draft.email}
              {draft.guardianName ? ` · Tutor: ${draft.guardianName}` : ""}
            </li>
          ))}
        </ul>
        <label className="switch-row">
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
        <label className="switch-row">
          <input name="acceptedWaiver" type="checkbox" required />
          Acepto la carta de exoneración
        </label>
        <div className="register-actions">
          <button type="button" className="ghost" onClick={() => void downloadDrafts()}>
            Descargar carta de exoneración (PDF)
          </button>
          <button type="button" className="ghost" enterKeyHint="previous" onClick={() => setStep("participant")}>
            Volver
          </button>
          <button type="submit" enterKeyHint="done" disabled={drafts.length === 0}>
            Enviar inscripción
          </button>
        </div>
        {formError ? <p className="error">{formError}</p> : null}
      </div>
      )}
    </form>
  );
}
