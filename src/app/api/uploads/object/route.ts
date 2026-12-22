import { NextResponse } from "next/server";
import {
  isAllowedAttachmentContentType,
  isAllowedPhotoContentType,
  isStoredObjectKey,
  putObject,
  r2Configured,
  REGISTRATION_PHOTO_MAX_BYTES,
  validateRegistrationAttachmentKey,
  validateRegistrationPhotoKey,
  verifyObjectUpload,
} from "@/lib/r2";
import { isPublicObjectKey } from "@/lib/stored-image";

export async function PUT(request: Request) {
  if (!(await r2Configured())) {
    return NextResponse.json({ ok: false, message: "La carga no está configurada." }, { status: 503 });
  }

  const url = new URL(request.url);
  const key = String(url.searchParams.get("key") ?? "").trim();
  const contentType = String(url.searchParams.get("contentType") ?? "").trim();
  const exp = String(url.searchParams.get("exp") ?? "");
  const sig = String(url.searchParams.get("sig") ?? "");

  if (!isStoredObjectKey(key) || !verifyObjectUpload({ key, contentType, exp, sig })) {
    return NextResponse.json({ ok: false, message: "La carga no es válida o ya caducó." }, { status: 403 });
  }

  const allowedType = validateRegistrationPhotoKey(key)
    ? isAllowedPhotoContentType(contentType)
    : validateRegistrationAttachmentKey(key)
      ? isAllowedAttachmentContentType(contentType)
      : isPublicObjectKey(key) && contentType.startsWith("image/");
  if (!allowedType) {
    return NextResponse.json({ ok: false, message: "Formato no permitido." }, { status: 400 });
  }

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength <= 0 || bytes.byteLength > REGISTRATION_PHOTO_MAX_BYTES) {
    return NextResponse.json({ ok: false, message: "El archivo no puede superar 5 MB." }, { status: 400 });
  }

  try {
    await putObject({ key, body: bytes, contentType });
    return NextResponse.json({ ok: true, key });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo guardar el archivo.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
