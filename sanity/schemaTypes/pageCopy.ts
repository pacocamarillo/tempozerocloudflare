import { defineField, defineType } from "sanity";

export const pageCopy = defineType({
  name: "pageCopy",
  title: "Copy de página",
  type: "document",
  fields: [
    defineField({
      name: "key",
      title: "Clave",
      type: "string",
      options: {
        list: [
          { title: "Inicio", value: "home" },
          { title: "Nosotros", value: "nosotros" },
          { title: "Servicios", value: "servicios" },
          { title: "Cotizar", value: "cotizar" },
          { title: "Trifecta", value: "trifecta" },
        ],
      },
      validation: (r) => r.required(),
    }),
    defineField({ name: "h1", title: "H1 / promesa", type: "string" }),
    defineField({ name: "lead", title: "Lead", type: "text" }),
    defineField({ name: "seoTitle", title: "SEO title", type: "string" }),
    defineField({ name: "seoDescription", title: "SEO description", type: "text" }),
    defineField({
      name: "blocks",
      title: "Bloques libres (JSON / notas)",
      type: "array",
      of: [
        {
          type: "object",
          fields: [
            defineField({ name: "title", type: "string", title: "Título" }),
            defineField({ name: "body", type: "text", title: "Cuerpo" }),
          ],
        },
      ],
    }),
  ],
  preview: {
    select: { title: "key", subtitle: "h1" },
  },
});

/** Sobrescribe textos de marketing (claves i18n) por idioma. No afecta /admin. */
export const messageBundle = defineType({
  name: "messageBundle",
  title: "Textos UI (marketing)",
  type: "document",
  fields: [
    defineField({
      name: "locale",
      title: "Idioma",
      type: "string",
      options: {
        list: [
          { title: "Español", value: "es" },
          { title: "English", value: "en" },
          { title: "Português", value: "pt" },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "entries",
      title: "Textos",
      type: "array",
      of: [
        {
          type: "object",
          fields: [
            defineField({
              name: "key",
              title: "Clave (ej. home.promise)",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "value",
              title: "Texto",
              type: "text",
              validation: (rule) => rule.required(),
            }),
          ],
          preview: {
            select: { title: "key", subtitle: "value" },
          },
        },
      ],
    }),
  ],
  preview: {
    select: { title: "locale" },
    prepare: ({ title }) => ({ title: `Textos ${String(title || "").toUpperCase()}` }),
  },
});

export const siteSettings = defineType({
  name: "siteSettings",
  title: "Configuración del sitio",
  type: "document",
  fields: [
    defineField({ name: "phoneDisplay", title: "Teléfono", type: "string" }),
    defineField({ name: "marketingPhoneDisplay", title: "Teléfono marketing", type: "string" }),
    defineField({ name: "email", title: "Correo", type: "string" }),
    defineField({ name: "whatsappUrl", title: "WhatsApp URL", type: "url" }),
    defineField({
      name: "social",
      title: "Redes",
      type: "array",
      of: [
        {
          type: "object",
          fields: [
            defineField({ name: "label", type: "string", title: "Nombre" }),
            defineField({ name: "href", type: "url", title: "URL" }),
          ],
        },
      ],
    }),
  ],
});
