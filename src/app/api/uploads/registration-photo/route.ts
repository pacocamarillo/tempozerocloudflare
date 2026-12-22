import { NextResponse } from "next/server";
import {
  createRegistrationPhotoUploadUrl,
  isAllowedPhotoContentType,
  r2Configured,
  REGISTRATION_PHOTO_MAX_BYTES,
} from "@/lib/r2";

export async function POST(request: Request) {
  if (!(await r2Configured())) {
    return NextResponse.json(
      { ok: false, message: "La carga de fotos no está configurada." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "JSON inválido." }, { status: 400 });
  }

  const contentType = String((body as { contentType?: unknown })?.contentType ?? "");
  const contentLength = Number((body as { contentLength?: unknown })?.contentLength ?? 0);

  if (!isAllowedPhotoContentType(contentType)) {
    return NextResponse.json(
      { ok: false, message: "Formato no permitido. Usa JPG, PNG o WebP." },
      { status: 400 },
    );
  }

  try {
    const signed = await createRegistrationPhotoUploadUrl({ contentType, contentLength });
    return NextResponse.json({
      ok: true,
      uploadUrl: signed.uploadUrl,
      key: signed.key,
      maxBytes: REGISTRATION_PHOTO_MAX_BYTES,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo preparar la carga.";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
