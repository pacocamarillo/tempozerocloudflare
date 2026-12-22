type FieldRow = {
  id: string;
  label: string;
  fieldType: string;
  required: boolean;
  uniqueInEvent: boolean;
  options: string[];
  competitionIds: string[] | null;
  section: string;
  sortOrder: number;
};

type CompetitionOption = { id: string; name: string };

/** Lista de campos con eliminar (sin EDITAR — revertido el issue #19). */
export function FormFieldsTable({
  fields,
  competitions,
  canEdit,
  removeAction,
}: {
  fields: FieldRow[];
  competitions: CompetitionOption[];
  canEdit: boolean;
  removeAction: (formData: FormData) => void | Promise<void>;
}) {
  if (fields.length === 0) {
    return <p className="empty">Sin campos propios. El formulario público usa solo los datos base.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Etiqueta</th>
            <th scope="col">Tipo</th>
            <th scope="col">Obligatorio</th>
            <th scope="col">Único</th>
            <th scope="col">Sección</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => (
            <tr key={field.id}>
              <td>
                {field.label}
                {field.options.length > 0 ? <div className="hint">{field.options.join(", ")}</div> : null}
                {field.competitionIds && field.competitionIds.length > 0 ? (
                  <div className="hint">
                    Competencias:{" "}
                    {field.competitionIds
                      .map((id) => competitions.find((c) => c.id === id)?.name ?? id)
                      .join(", ")}
                  </div>
                ) : null}
              </td>
              <td>{field.fieldType}</td>
              <td>{field.required ? "Sí" : "No"}</td>
              <td>{field.uniqueInEvent ? "Sí" : "No"}</td>
              <td>{field.section === "payment" ? "Pagos" : "Formulario"}</td>
              <td>
                {canEdit ? (
                  <form action={removeAction}>
                    <input type="hidden" name="fieldId" value={field.id} />
                    <button type="submit" className="ghost">
                      Eliminar
                    </button>
                  </form>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
