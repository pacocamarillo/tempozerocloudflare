import { NextResponse } from "next/server";
import { startCheckout } from "@/modules/payments/checkout";
import type { PaymentMethodId } from "@/modules/payments/domain/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    registrationId?: string;
    method?: string;
  } | null;
  if (!body?.registrationId || !body.method) {
    return NextResponse.json({ ok: false, message: "registrationId y method son obligatorios." }, { status: 400 });
  }
  const method = body.method as PaymentMethodId;
  const result = await startCheckout({ registrationId: body.registrationId, method });
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result);
}
