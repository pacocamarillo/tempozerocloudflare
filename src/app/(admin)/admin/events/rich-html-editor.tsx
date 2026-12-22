"use client";

import { useEffect, useRef } from "react";

/** Editor HTML reutilizable (toolbar + contentEditable) para descripción / pagos. */
export function RichHtmlEditor({
  name,
  label,
  defaultValue = "",
  disabled = false,
  tall = false,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  disabled?: boolean;
  /** Área de trabajo más alta para textos largos del evento. */
  tall?: boolean;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const htmlRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editorRef.current && !editorRef.current.innerHTML) {
      editorRef.current.innerHTML = defaultValue;
    }
    if (htmlRef.current) htmlRef.current.value = defaultValue;
  }, [defaultValue]);

  useEffect(() => {
    const form = editorRef.current?.closest("form");
    if (!form) return;
    const onSubmit = () => syncHtml();
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, []);

  function run(command: string, value?: string) {
    if (disabled) return;
    document.execCommand(command, false, value);
    editorRef.current?.focus();
    syncHtml();
  }

  function syncHtml() {
    if (htmlRef.current && editorRef.current) {
      htmlRef.current.value = editorRef.current.innerHTML;
    }
  }

  return (
    <div className="stack">
      <p className="hint" id={`${name}-label`}>
        {label}
      </p>
      {!disabled ? (
        <div className="editor-toolbar" role="toolbar" aria-label={`Formato de ${label}`}>
          <button type="button" className="ghost" onClick={() => run("bold")}>
            Negrita
          </button>
          <button type="button" className="ghost" onClick={() => run("italic")}>
            Cursiva
          </button>
          <button type="button" className="ghost" onClick={() => run("underline")}>
            Subrayado
          </button>
          <button type="button" className="ghost" onClick={() => run("formatBlock", "h2")}>
            Subtítulo
          </button>
          <button type="button" className="ghost" onClick={() => run("insertUnorderedList")}>
            Viñetas
          </button>
          <button type="button" className="ghost" onClick={() => run("insertOrderedList")}>
            Numeración
          </button>
          <button type="button" className="ghost" onClick={() => run("justifyLeft")}>
            Izquierda
          </button>
          <button type="button" className="ghost" onClick={() => run("justifyCenter")}>
            Centro
          </button>
          <button type="button" className="ghost" onClick={() => run("justifyRight")}>
            Derecha
          </button>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              const url = window.prompt("URL del enlace");
              if (url) run("createLink", url);
            }}
          >
            Enlace
          </button>
        </div>
      ) : null}
      <div
        ref={editorRef}
        className={`rich-editor${tall ? " rich-editor--tall" : ""}`}
        contentEditable={!disabled}
        role="textbox"
        aria-multiline="true"
        aria-labelledby={`${name}-label`}
        aria-readonly={disabled || undefined}
        onInput={syncHtml}
        suppressContentEditableWarning
      />
      <input ref={htmlRef} type="hidden" name={name} defaultValue={defaultValue} />
    </div>
  );
}
