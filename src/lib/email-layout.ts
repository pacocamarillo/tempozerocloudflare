import { appUrl } from "@/lib/email";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const FOOTER = {
  web: "www.lambdascore.com.mx",
  webUrl: "https://www.lambdascore.com.mx",
  email: "contacto@lambdascore.com.mx",
  phone: "2441442188",
} as const;

/** Plantilla HTML de bienvenida / avisos Tempozero + pie Lambda Score. */
export function brandedEmailHtml(input: {
  title: string;
  greetingHtml: string;
  bodyHtml: string;
  cta?: { label: string; url: string };
}): string {
  const logoUrl = appUrl("/brand/tempozero.jpg");
  const ctaHtml = input.cta
    ? `<tr>
        <td style="padding:8px 24px 20px;text-align:center;">
          <a href="${escapeHtml(input.cta.url)}" style="display:inline-block;background:#1e4d5c;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px;">${escapeHtml(input.cta.label)}</a>
        </td>
      </tr>`
    : "";

  return `
  <div style="margin:0;padding:0;background:#0b1220;font-family:Segoe UI,Arial,sans-serif;color:#e8eef7;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#101a2e;">
      <tr>
        <td style="padding:20px 20px 8px;text-align:center;">
          <img src="${escapeHtml(logoUrl)}" alt="Tempozero" width="520" style="max-width:100%;height:auto;border:0;display:block;margin:0 auto;" />
        </td>
      </tr>
      <tr>
        <td style="padding:8px 24px 4px;">
          <p style="margin:0;font-size:20px;font-weight:700;color:#7dffb3;">${escapeHtml(input.title)}</p>
          <div style="margin:12px 0 0;color:#d7e2f0;font-size:15px;line-height:1.55;">${input.greetingHtml}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:12px 24px;">
          <div style="background:#0b1220;border:1px solid #24324a;border-radius:12px;padding:16px;color:#d7e2f0;font-size:14px;line-height:1.55;">
            ${input.bodyHtml}
          </div>
        </td>
      </tr>
      ${ctaHtml}
      <tr>
        <td style="padding:0 24px 28px;">
          <div style="border-top:1px solid #24324a;padding-top:16px;color:#9db0c7;font-size:13px;line-height:1.6;text-align:center;">
            <strong style="color:#e8eef7;">Tempozero</strong> · Lambda Score<br />
            <a href="${escapeHtml(FOOTER.webUrl)}" style="color:#5ad0ff;text-decoration:none;">${escapeHtml(FOOTER.web)}</a><br />
            <a href="mailto:${escapeHtml(FOOTER.email)}" style="color:#5ad0ff;text-decoration:none;">${escapeHtml(FOOTER.email)}</a><br />
            ${escapeHtml(FOOTER.phone)}
          </div>
        </td>
      </tr>
    </table>
  </div>`;
}

export { escapeHtml as escapeEmailHtml };
