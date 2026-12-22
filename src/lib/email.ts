import { Resend } from "resend";

type MailKind = "magic" | "reset" | "invite";

const subjects: Record<MailKind, string> = {
  magic: "Tu enlace de acceso",
  reset: "Restablece tu contraseña",
  invite: "Invitación al equipo",
};

export async function sendAccessEmail(input: { to: string; kind: MailKind; url: string }): Promise<void> {
  const subject = subjects[input.kind];
  const text = [
    "Hola.",
    "",
    input.kind === "invite"
      ? "Te invitaron a un equipo. Abre este enlace para crear tu contraseña. Caduca en 24 horas y solo puede usarse una vez."
      : "Abre este enlace para continuar. Caduca en 24 horas y solo puede usarse una vez.",
    "",
    input.url,
  ].join("\n");

  await sendHtmlEmail({ to: input.to, subject, text });
}

export type EmailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
  contentId?: string;
};

export async function sendHtmlEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: EmailAttachment[];
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.info(`[correo] para ${input.to}\n${input.subject}\n${input.text}`);
    return;
  }

  const resend = new Resend(apiKey);
  await resend.emails.send({
    from: process.env.EMAIL_FROM ?? "avisos@example.com",
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    attachments: input.attachments?.map((attachment) => ({
      filename: attachment.filename,
      content: attachment.content,
      content_type: attachment.contentType,
      content_id: attachment.contentId,
    })),
  });
}

export function appUrl(path: string): string {
  const configured = process.env.APP_URL?.trim() || process.env.URL?.trim();
  const hosted =
    process.env.CF_PAGES_URL?.trim() ||
    process.env.WORKERS_CI_BRANCH_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim() ||
    "";
  const base =
    configured ||
    (hosted ? `https://${hosted.replace(/^https?:\/\//, "")}` : "http://localhost:3000");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base.replace(/\/$/, "")}${suffix}`;
}
