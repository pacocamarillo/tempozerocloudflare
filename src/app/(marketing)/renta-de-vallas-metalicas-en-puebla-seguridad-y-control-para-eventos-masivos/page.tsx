import { QuoteForm } from "@/marketing/components/quote-form";
import { T } from "@/marketing/components/t";
import { rentalPages } from "@/marketing/content/rental";
import type { MessageId } from "@/marketing/lib/i18n";
import { buildMetadata } from "@/marketing/lib/seo";

export const metadata = buildMetadata({
  title: rentalPages.vallas.seoTitle,
  description: rentalPages.vallas.seoDescription,
  path: "/renta-de-vallas-metalicas-en-puebla-seguridad-y-control-para-eventos-masivos",
});

const bullets: MessageId[] = [
  "rental.vallas.b1",
  "rental.vallas.b2",
  "rental.vallas.b3",
  "rental.vallas.b4",
];

export default function VallasPage() {
  return (
    <section className="section">
      <div className="container grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h1 className="display section-title">
            <T id="rental.vallas.h1" />
          </h1>
          <p className="text-lg muted">
            <T id="rental.vallas.lead" />
          </p>
          <ul className="muted mt-6 list-disc space-y-2 pl-5">
            {bullets.map((id) => (
              <li key={id}>
                <T id={id} />
              </li>
            ))}
          </ul>
        </div>
        <QuoteForm preselectedServices={["vallas"]} />
      </div>
    </section>
  );
}
