import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { payments, purchases } from "@/db/schema/payments";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const db = getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) {
    return NextResponse.json({ ok: false, message: "Pago no encontrado." }, { status: 404 });
  }
  const [purchase] = await db.select().from(purchases).where(eq(purchases.id, payment.purchaseId)).limit(1);
  return NextResponse.json({
    ok: true,
    payment: {
      id: payment.id,
      status: payment.status,
      method: payment.method,
      amountCents: payment.amountCents,
      currency: payment.currency,
    },
    purchase: purchase
      ? {
          id: purchase.id,
          status: purchase.status,
          registrationId: purchase.registrationId,
        }
      : null,
  });
}
