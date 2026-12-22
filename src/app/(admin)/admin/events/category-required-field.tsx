/** Toggle obligatorio para bloques de categorías (MTB / Running / Especiales). */
export function CategoryRequiredField({
  name = "categoryRequired",
  defaultChecked = true,
}: {
  name?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="switch-row">
      <input name={name} type="checkbox" defaultChecked={defaultChecked} />
      Obligatorio en la inscripción
    </label>
  );
}
