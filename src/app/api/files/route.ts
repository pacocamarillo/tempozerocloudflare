import { NextResponse } from "next/server";
import {
  getObjectBytes,
  isStoredObjectKey,
  r2Configured,
  validateRegistrationAttachmentKey,
  validateRegistrationPhotoKey,
  verifyPrivateObjectRead,
} from "@/lib/r2";
import { isPublicObjectKey } from "@/lib/stored-image";

export async function GET(request: Request) {
  if (!(await r2Configured())) {
    return new NextResponse("Not found", { status: 404 });
  }

  const url = new URL(request.url);
  const key = String(url.searchParams.get("key") ?? "").trim();
  if (!isStoredObjectKey(key)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const isPrivate = validateRegistrationPhotoKey(key) || validateRegistrationAttachmentKey(key);
  if (isPrivate) {
    const exp = String(url.searchParams.get("exp") ?? "");
    const sig = String(url.searchParams.get("sig") ?? "");
    if (!verifyPrivateObjectRead({ key, exp, sig })) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  } else if (!isPublicObjectKey(key)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const object = await getObjectBytes(key);
  if (!object) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(new Uint8Array(object.bytes), {
    status: 200,
    headers: {
      "Content-Type": object.contentType,
      "Cache-Control": isPrivate ? "private, max-age=300" : "public, max-age=86400",
    },
  });
}
