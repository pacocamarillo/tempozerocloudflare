import { describe, expect, it } from "vitest";
import {
  buildEventDescriptionTemplate,
  descriptionHtmlForDisplay,
  plainTextToDescriptionHtml,
  sanitizeDescriptionHtml,
} from "@/modules/events/description-html";

describe("description-html", () => {
  it("convierte texto plano a párrafos", () => {
    expect(plainTextToDescriptionHtml("Hola\n\nMundo")).toBe("<p>Hola</p><p>Mundo</p>");
  });

  it("elimina scripts y mantiene formato básico", () => {
    const html = sanitizeDescriptionHtml(
      '<p>Hola</p><script>alert(1)</script><strong>ok</strong><img src=x onerror=alert(1)>',
    );
    expect(html).toContain("<p>Hola</p>");
    expect(html).toContain("<strong>ok</strong>");
    expect(html).not.toContain("script");
    expect(html).not.toContain("img");
    expect(html).not.toContain("onerror");
  });

  it("permite enlaces http(s) seguros", () => {
    const html = sanitizeDescriptionHtml('<a href="https://example.com">web</a><a href="javascript:alert(1)">x</a>');
    expect(html).toContain('href="https://example.com"');
    expect(html).not.toContain("javascript:");
  });

  it("muestra texto plano legado en la ficha pública", () => {
    expect(descriptionHtmlForDisplay("Línea 1\n\nLínea 2")).toContain("<p>Línea 1</p>");
  });

  it("genera una plantilla con los datos relevantes del evento", () => {
    const html = buildEventDescriptionTemplate({
      name: "Santa Carrera <2026>",
      eventDate: new Date("2026-12-05T23:00:00Z"),
      venue: "Unidad Deportiva",
    });
    expect(html).toContain("Santa Carrera &lt;2026&gt;");
    expect(html).toContain("Unidad Deportiva");
    expect(html).toContain("Detalles del evento");
    expect(html).toContain("kit de corredor");
    expect(html).toContain("tempozero.site");
    expect(sanitizeDescriptionHtml(html)).toContain("Unidad Deportiva");
  });
});
