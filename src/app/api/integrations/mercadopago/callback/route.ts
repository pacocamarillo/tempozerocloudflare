import { redirect } from "next/navigation";
import { completeMercadoPagoConnect } from "@/modules/payments/providers/mercadopago";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state) {
    redirect("/admin/settings/payments?error=" + encodeURIComponent("Faltó code o state de Mercado Pago."));
  }
  const result = await completeMercadoPagoConnect({ code, state });
  if (!result.ok) {
    redirect(`/admin/settings/payments?error=${encodeURIComponent(result.message)}`);
  }
  redirect("/admin/settings/payments?connected=mercadopago");
}
