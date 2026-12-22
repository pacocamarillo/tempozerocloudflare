import { NextResponse } from "next/server";
import { listProfilesByEmail } from "@/modules/participants/profile";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = String(searchParams.get("email") ?? "").trim();
  if (!email || !email.includes("@")) {
    return NextResponse.json({ ok: true, profiles: [] });
  }

  try {
    const profiles = await listProfilesByEmail(email);
    return NextResponse.json({ ok: true, profiles });
  } catch (error) {
    console.error("No se pudo consultar el directorio de participantes.", error);
    return NextResponse.json(
      { ok: false, message: "No se pudo consultar el directorio.", profiles: [] },
      { status: 500 },
    );
  }
}
