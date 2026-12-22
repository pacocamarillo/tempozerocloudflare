import { QuoteForm } from "@/marketing/components/quote-form";
import { T } from "@/marketing/components/t";
import { getPageCopy } from "@/marketing/lib/cms";
import { buildMetadata } from "@/marketing/lib/seo";

export const metadata = buildMetadata({
  title: "Quiero cotizar | LambdaScore",
  description:
    "Cotiza cronometraje RFID, arcos, vallas y kits. Respuesta en menos de 24 horas en el centro de México.",
  path: "/quiero-cotizar",
});

export default async function QuieroCotizarPage() {
  const pageCopy = await getPageCopy("cotizar");

  return (
    <section className="section">
      <div className="container grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h1 className="display section-title">
            {pageCopy?.h1 || <T id="quote.title" />}
          </h1>
          <p className="text-lg muted">
            {pageCopy?.lead || <T id="quote.lead" />}
          </p>
          <p className="mt-6 rounded-xl bg-[color:var(--bg-deep)] p-5 text-white">
            <T id="quote.response" />
          </p>
        </div>
        <QuoteForm />
      </div>
    </section>
  );
}
