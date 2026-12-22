import Link from "next/link";
import { T } from "@/marketing/components/t";
import { serviceFaqs, servicesPage } from "@/marketing/content/services";
import { site } from "@/marketing/content/site";
import { getPageCopy } from "@/marketing/lib/cms";
import type { MessageId } from "@/marketing/lib/i18n";
import { buildMetadata } from "@/marketing/lib/seo";

export const metadata = buildMetadata({
  title: servicesPage.seoTitle,
  description: servicesPage.seoDescription,
  path: "/servicios",
});

const blocks: {
  id: string;
  title: MessageId;
  problem: MessageId;
  body: MessageId;
}[] = [
  {
    id: "integral",
    title: "services.block.integral.title",
    problem: "services.block.integral.problem",
    body: "services.block.integral.body",
  },
  {
    id: "rfid",
    title: "services.block.rfid.title",
    problem: "services.block.rfid.problem",
    body: "services.block.rfid.body",
  },
  {
    id: "kits",
    title: "services.block.kits.title",
    problem: "services.block.kits.problem",
    body: "services.block.kits.body",
  },
  {
    id: "arco",
    title: "services.block.arco.title",
    problem: "services.block.arco.problem",
    body: "services.block.arco.body",
  },
  {
    id: "vallas",
    title: "services.block.vallas.title",
    problem: "services.block.vallas.problem",
    body: "services.block.vallas.body",
  },
  {
    id: "inscripcion",
    title: "services.block.inscripcion.title",
    problem: "services.block.inscripcion.problem",
    body: "services.block.inscripcion.body",
  },
];

const disciplines: MessageId[] = [
  "services.discipline.cycling",
  "services.discipline.running",
  "services.discipline.triathlon",
  "services.discipline.swimming",
];

const faqs: { question: MessageId; answer: MessageId }[] = [
  { question: "services.faq1.q", answer: "services.faq1.a" },
  { question: "services.faq2.q", answer: "services.faq2.a" },
  { question: "services.faq3.q", answer: "services.faq3.a" },
  { question: "services.faq4.q", answer: "services.faq4.a" },
  { question: "services.faq5.q", answer: "services.faq5.a" },
];

export default async function ServiciosPage() {
  const pageCopy = await getPageCopy("servicios");
  // Structured data stays in Spanish (site default locale) for search engines.
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: serviceFaqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <section className="section">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <div className="container">
        <h1 className="display section-title">
          {pageCopy?.h1 || <T id="services.h1" />}
        </h1>
        <p className="max-w-3xl text-lg muted">
          {pageCopy?.lead || <T id="services.lead" />}
        </p>

        <div className="mt-12 grid gap-8">
          {blocks.map((block) => (
            <article
              key={block.id}
              className="grid gap-3 border-l-4 border-[color:var(--brand)] surface p-6 md:grid-cols-[1fr_1.4fr]"
            >
              <div>
                <h2 className="display text-3xl">
                  <T id={block.title} />
                </h2>
                <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-[color:var(--brand-deep)]">
                  <T id={block.problem} />
                </p>
              </div>
              <p className="muted text-lg">
                <T id={block.body} />
              </p>
            </article>
          ))}
        </div>

        <div className="mt-14">
          <h2 className="display text-3xl">
            <T id="services.disciplines" />
          </h2>
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {disciplines.map((item) => (
              <li key={item} className="surface px-4 py-3">
                <T id={item} />
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-14">
          <h2 className="display text-3xl">
            <T id="services.faq" />
          </h2>
          <dl className="mt-6 grid gap-4">
            {faqs.map((faq) => (
              <div key={faq.question} className="surface p-5">
                <dt className="font-bold">
                  <T id={faq.question} />
                </dt>
                <dd className="muted mt-2">
                  <T id={faq.answer} />
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link href="/quiero-cotizar" className="btn btn-primary">
            <T id="services.quote" />
          </Link>
          <a
            href={site.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost-dark"
          >
            <T id="services.whatsapp" />
          </a>
        </div>
      </div>
    </section>
  );
}
