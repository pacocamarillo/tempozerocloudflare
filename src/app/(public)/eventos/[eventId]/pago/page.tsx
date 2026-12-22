import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { events, registrations } from "@/db/schema/events";
import { startCheckout } from "@/modules/payments/checkout";
import { computeRegistrationTotal, ensureDefaultEventMethods, listEnabledEventMethods } from "@/modules/payments/totals";

export default async function EventPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ registrationId?: string; result?: string; error?: string; others?: string }>;
}) {
  const { eventId } = await params;
  const query = await searchParams;
  if (!query.registrationId) notFound();

  const db = getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) notFound();

  const [registration] = await db
    .select()
    .from(registrations)
    .where(eq(registrations.id, query.registrationId))
    .limit(1);
  if (!registration) notFound();

  const breakdown = await computeRegistrationTotal(registration.id);
  if (!breakdown || breakdown.eventId !== eventId) notFound();

  await ensureDefaultEventMethods(eventId);
  const methods = await listEnabledEventMethods(eventId);

  async function payWithStripe() {
    "use server";
    const result = await startCheckout({
      registrationId: query.registrationId!,
      method: "stripe",
    });
    if (!result.ok) {
      redirect(
        `/eventos/${eventId}/pago?registrationId=${encodeURIComponent(query.registrationId!)}&error=${encodeURIComponent(result.message)}`,
      );
    }
    redirect(result.checkoutUrl);
  }

  async function payWithMercadoPago() {
    "use server";
    const result = await startCheckout({
      registrationId: query.registrationId!,
      method: "mercadopago",
    });
    if (!result.ok) {
      redirect(
        `/eventos/${eventId}/pago?registrationId=${encodeURIComponent(query.registrationId!)}&error=${encodeURIComponent(result.message)}`,
      );
    }
    redirect(result.checkoutUrl);
  }

  if (registration.status === "confirmed") {
    return (
      <div className="stack register-page">
        <h1>Pago confirmado</h1>
        <p className="lede">Tu inscripción ya está confirmada.</p>
        <Link href={`/eventos/${eventId}/confirmacion/${registration.id}`}>Ver confirmación</Link>
      </div>
    );
  }

  return (
    <div className="stack register-page">
      <header>
        <p className="hint">
          <Link href={`/eventos/${eventId}`}>{event.name}</Link>
        </p>
        <h1>Pagar inscripción</h1>
        <p className="lede">
          {breakdown.competitionName} · Total{" "}
          <strong>
            ${(breakdown.totalCents / 100).toFixed(2)} {breakdown.currency}
          </strong>
        </p>
      </header>

      {query.error ? <p className="error">{query.error}</p> : null}
      {query.result === "failure" ? (
        <p className="error">El pago no se completó. Puedes intentar de nuevo.</p>
      ) : null}
      {query.result === "pending" ? (
        <p className="notice">Tu pago está pendiente. Te confirmaremos cuando Mercado Pago lo apruebe.</p>
      ) : null}
      {query.result === "success" ? (
        <p className="notice">Recibimos la respuesta del proveedor. Si el pago fue aprobado, la inscripción se confirma en segundos.</p>
      ) : null}

      <ul className="feature-list">
        <li>
          <span>Competencia</span>
          <span>${(breakdown.competitionCents / 100).toFixed(2)}</span>
        </li>
        <li>
          <span>Adicionales</span>
          <span>${(breakdown.addOnsCents / 100).toFixed(2)}</span>
        </li>
      </ul>

      {methods.includes("mercadopago") ? (
        <form action={payWithMercadoPago}>
          <button type="submit" className="full">
            Pagar con Mercado Pago
          </button>
        </form>
      ) : null}
      {methods.includes("stripe") ? (
        <form action={payWithStripe}>
          <button type="submit" className="full">
            Pagar con Stripe
          </button>
        </form>
      ) : null}
      {!methods.includes("mercadopago") && !methods.includes("stripe") ? (
        <p className="empty">Este evento no tiene medios de pago en línea habilitados.</p>
      ) : null}

      {query.others ? (
        <div className="stack">
          <p className="hint">También quedaron inscripciones pendientes de pago.</p>
          {query.others.split(",").filter(Boolean).map((id) => (
            <Link key={id} href={`/eventos/${eventId}/pago?registrationId=${encodeURIComponent(id)}`}>
              Pagar otra inscripción
            </Link>
          ))}
        </div>
      ) : null}
      <p className="hint">
        El precio se calcula en el servidor. Si ya estás inscrito en esta competencia con el mismo correo, no se
        permite un segundo cobro.
      </p>
      <Link href={`/eventos/${eventId}`}>Volver al evento</Link>
    </div>
  );
}
