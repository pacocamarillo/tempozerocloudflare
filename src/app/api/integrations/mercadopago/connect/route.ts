import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { beginMercadoPagoConnect } from "@/modules/payments/providers/mercadopago";

export async function POST() {
  const session = await auth();
  if (!session?.organizationId || session.role !== "admin") {
    return NextResponse.json({ ok: false, message: "No autorizado." }, { status: 401 });
  }
  try {
    const { url } = await beginMercadoPagoConnect(session.organizationId);
    return NextResponse.json({ ok: true, url });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message : "No se pudo iniciar OAuth." },
      { status: 400 },
    );
  }
}
