"use client";

import { useId, useMemo, useState } from "react";

type ContactRow = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  birthDate?: string | null;
  gender?: string | null;
  lastCategory?: string | null;
  events: Array<{ id: string; name: string }>;
  source: "directory" | "registration" | "both";
};

function isDirectoryId(id: string) {
  return !id.startsWith("reg:");
}

export function ContactsTable({
  contacts,
  canEdit,
  updateAction,
  deleteAction,
}: {
  contacts: ContactRow[];
  canEdit: boolean;
  updateAction: (formData: FormData) => void | Promise<void>;
  deleteAction: (formData: FormData) => void | Promise<void>;
}) {
  const selectAllId = useId();
  const [selected, setSelected] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const directoryIds = useMemo(
    () => contacts.filter((contact) => isDirectoryId(contact.id)).map((contact) => contact.id),
    [contacts],
  );
  const selectedDirectory = selected.filter(isDirectoryId);
  const editing = contacts.find((contact) => contact.id === editingId) ?? null;
  const allDirectorySelected =
    directoryIds.length > 0 && directoryIds.every((id) => selected.includes(id));

  function toggleAll(checked: boolean) {
    setSelected(checked ? directoryIds : []);
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((current) => {
      if (checked) return current.includes(id) ? current : [...current, id];
      return current.filter((value) => value !== id);
    });
  }

  if (contacts.length === 0) {
    return (
      <p className="empty">
        Todavía no hay contactos. Impórtalos en Import / Export o espera a que alguien se inscriba.
      </p>
    );
  }

  return (
    <div className="stack">
      {canEdit ? (
        <div className="toolbar inline-actions" role="toolbar" aria-label="Acciones de contactos">
          <button
            type="button"
            className="ghost"
            disabled={selectedDirectory.length !== 1}
            onClick={() => {
              const id = selectedDirectory[0];
              if (id) setEditingId(id);
            }}
          >
            Editar
          </button>
          <form action={deleteAction}>
            {selectedDirectory.map((id) => (
              <input key={id} type="hidden" name="contactIds" value={id} />
            ))}
            <button type="submit" className="ghost" disabled={selectedDirectory.length === 0}>
              Eliminar ({selectedDirectory.length})
            </button>
          </form>
          {selected.some((id) => !isDirectoryId(id)) ? (
            <p className="hint">
              Las filas solo de inscripción no se pueden editar ni eliminar desde Contactos.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {canEdit ? (
                <th scope="col">
                  <label htmlFor={selectAllId} className="switch-row">
                    <input
                      id={selectAllId}
                      type="checkbox"
                      checked={allDirectorySelected}
                      onChange={(event) => toggleAll(event.target.checked)}
                      disabled={directoryIds.length === 0}
                    />
                    <span className="sr-only">Seleccionar todos los del directorio</span>
                  </label>
                </th>
              ) : null}
              <th scope="col">Nombre</th>
              <th scope="col">Correo</th>
              <th scope="col">Teléfono</th>
              <th scope="col">Eventos en los que participó</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((contact) => {
              const directory = isDirectoryId(contact.id);
              const checked = selected.includes(contact.id);
              const rowId = `contact-${contact.id}`;
              return (
                <tr
                  key={contact.id}
                  style={editingId === contact.id ? { outline: "2px solid #c62828" } : undefined}
                >
                  {canEdit ? (
                    <td>
                      <label htmlFor={rowId} className="switch-row">
                        <input
                          id={rowId}
                          type="checkbox"
                          checked={checked}
                          disabled={!directory}
                          onChange={(event) => toggleOne(contact.id, event.target.checked)}
                        />
                        <span className="sr-only">
                          Seleccionar {contact.firstName} {contact.lastName}
                        </span>
                      </label>
                    </td>
                  ) : null}
                  <td>
                    {contact.firstName} {contact.lastName}
                    {!directory ? <div className="hint">Solo inscripción</div> : null}
                  </td>
                  <td>{contact.email}</td>
                  <td>{contact.phone || "—"}</td>
                  <td>
                    {contact.events.length > 0
                      ? contact.events.map((event) => event.name).join(", ")
                      : "Sin eventos aún"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && canEdit ? (
        <form
          action={async (formData) => {
            await updateAction(formData);
            setEditingId(null);
            setSelected([]);
          }}
          className="stack card"
        >
          <h3>Editar contacto</h3>
          <input type="hidden" name="contactId" value={editing.id} />
          <label>
            Nombre
            <input name="firstName" required defaultValue={editing.firstName} autoComplete="given-name" />
          </label>
          <label>
            Apellido
            <input name="lastName" required defaultValue={editing.lastName} autoComplete="family-name" />
          </label>
          <label>
            Correo
            <input
              name="email"
              type="email"
              required
              defaultValue={editing.email}
              autoComplete="email"
            />
          </label>
          <label>
            Teléfono
            <input name="phone" defaultValue={editing.phone ?? ""} autoComplete="tel" />
          </label>
          <label>
            Fecha de nacimiento
            <input name="birthDate" type="date" defaultValue={editing.birthDate ?? ""} />
          </label>
          <label>
            Género
            <select name="gender" defaultValue={editing.gender ?? ""}>
              <option value="">Sin especificar</option>
              <option value="male">Varonil</option>
              <option value="female">Femenil</option>
            </select>
          </label>
          <label>
            Categoría
            <input name="lastCategory" defaultValue={editing.lastCategory ?? ""} />
          </label>
          <div className="inline-actions">
            <button type="button" className="ghost" onClick={() => setEditingId(null)}>
              Cancelar
            </button>
            <button type="submit">Guardar</button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
