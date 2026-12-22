"use client";

import { RichHtmlEditor } from "./rich-html-editor";

export function PaymentHtmlForm({
  action,
  defaultValue,
  disabled = false,
}: {
  action: (formData: FormData) => void | Promise<void>;
  defaultValue: string;
  disabled?: boolean;
}) {
  return (
    <form
      action={action}
      className="stack"
      onSubmit={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        const form = event.currentTarget;
        const editor = form.querySelector<HTMLDivElement>(".rich-editor");
        const hidden = form.querySelector<HTMLInputElement>('input[name="paymentHtml"]');
        if (editor && hidden) hidden.value = editor.innerHTML;
      }}
    >
      <RichHtmlEditor
        name="paymentHtml"
        label="Texto e instrucciones de pago"
        defaultValue={defaultValue}
        disabled={disabled}
      />
      {disabled ? (
        <p className="hint">
          Activa solo “Transferencia / instrucciones HTML” para editar este texto. Mercado Pago y Stripe no muestran
          estas instrucciones en la inscripción.
        </p>
      ) : null}
      <button type="submit" disabled={disabled}>
        Guardar texto de pagos
      </button>
    </form>
  );
}
