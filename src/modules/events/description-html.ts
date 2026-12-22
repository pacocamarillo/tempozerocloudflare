const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "a",
  "div",
  "span",
]);

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function looksLikeHtml(value: string): boolean {
  return /<[a-z][\s\S]*>/i.test(value);
}

/** Convierte texto plano legacy a HTML de párrafos. */
export function plainTextToDescriptionHtml(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replaceAll("\n", "<br>")}</p>`)
    .join("");
}

/** Sanitiza HTML del editor de descripción (lista blanca mínima). */
export function sanitizeDescriptionHtml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (!looksLikeHtml(trimmed)) return plainTextToDescriptionHtml(trimmed);

  let html = trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");

  html = html.replace(/<\/?([a-z0-9]+)(\s[^>]*)?>/gi, (full, tagName: string, attrs = "") => {
    const tag = tagName.toLowerCase();
    const closing = full.startsWith("</");
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (closing) return `</${tag}>`;
    if (tag === "br") return "<br>";
    if (tag === "a") {
      const hrefMatch = attrs.match(/\shref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = (hrefMatch?.[2] ?? hrefMatch?.[3] ?? hrefMatch?.[4] ?? "").trim();
      if (!href || !/^https?:\/\//i.test(href)) return "<a>";
      return `<a href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">`;
    }
    if (tag === "p" || tag === "div") {
      const align = attrs.match(/text-align\s*:\s*(left|center|right|justify)/i);
      if (align?.[1]) {
        return `<${tag} style="text-align: ${align[1].toLowerCase()}">`;
      }
    }
    return `<${tag}>`;
  });

  return html.trim();
}

/** HTML listo para mostrar en la ficha pública (soporta texto plano legado). */
export function descriptionHtmlForDisplay(raw: string | null | undefined): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  return sanitizeDescriptionHtml(value);
}

/** Genera una plantilla HTML inicial con los datos relevantes del evento. */
export function buildEventDescriptionTemplate(input: {
  name: string;
  eventDate: Date;
  venue: string;
}): string {
  const name = escapeHtml(input.name.trim() || "Nuestro evento");
  const venue = escapeHtml(input.venue.trim() || "Por confirmar");
  const validDate = !Number.isNaN(input.eventDate.getTime());
  const dateLabel = validDate
    ? new Intl.DateTimeFormat("es-MX", {
        timeZone: "America/Mexico_City",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(input.eventDate)
    : "Por confirmar";
  const timeLabel = validDate
    ? new Intl.DateTimeFormat("es-MX", {
        timeZone: "America/Mexico_City",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).format(input.eventDate)
    : "Por confirmar";

  return [
    `<p><strong>✨ ¡${name}! 🏃‍♂️</strong></p>`,
    `<p>¿Listo para vivir esta experiencia con la mejor energía? Ponte los tenis y únete a nosotros. ¡No importa si corres, trotas o caminas: cada zancada cuenta!</p>`,
    `<p><strong>📍 Detalles del evento:</strong></p>`,
    `<ul>`,
    `<li>📅 <strong>Fecha:</strong> ${escapeHtml(dateLabel)}</li>`,
    `<li>⏰ <strong>Hora de arranque:</strong> ${escapeHtml(timeLabel)}</li>`,
    `<li>🏟️ <strong>Lugar:</strong> ${venue}</li>`,
    `<li>🏁 <strong>Distancias:</strong> Agrega aquí tus distancias y categorías</li>`,
    `</ul>`,
    `<p><strong>🎒 ¿Qué incluye tu kit de corredor?</strong></p>`,
    `<ul>`,
    `<li>👕 Playera conmemorativa</li>`,
    `<li>🏅 Medalla de finalista</li>`,
    `<li>🔢 Número de competidor</li>`,
    `<li>💧 Hidratación en ruta y meta</li>`,
    `</ul>`,
    `<p><strong>⚠️ ¡Cupo limitado!</strong></p>`,
    `<p>Asegura tu lugar hoy mismo y prepárate para disfrutar de un ambiente increíble.</p>`,
    `<p>👉 ¡Inscríbete ahora en tempozero.site! ✨</p>`,
  ].join("");
}
