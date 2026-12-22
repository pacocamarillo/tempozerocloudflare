import Link from "next/link";
import { T } from "@/marketing/components/t";
import { site } from "@/marketing/content/site";
import { getPageCopy } from "@/marketing/lib/cms";
import type { MessageId } from "@/marketing/lib/i18n";
import { buildMetadata } from "@/marketing/lib/seo";

export const metadata = buildMetadata({
  title: "Trifecta del Valle | LambdaScore",
  description:
    "Serial de MTB en Atlixco, Tochimilco y San Juan Epatlán. Organizamos lo que cronometramos.",
  path: "/trifecta",
});

const categories: MessageId[] = [
  "trifecta.cat.juvenilMen",
  "trifecta.cat.master20",
  "trifecta.cat.master30",
  "trifecta.cat.master40",
  "trifecta.cat.master50",
  "trifecta.cat.master60",
  "trifecta.cat.womenAdvanced",
  "trifecta.cat.womenOpen",
];

const dates: { name: string; detail: MessageId; when: MessageId }[] = [
  {
    name: "Xonacayucan / Atlixco",
    detail: "trifecta.date1.detail",
    when: "trifecta.date1.when",
  },
  {
    name: "Tochimilco",
    detail: "trifecta.date2.detail",
    when: "trifecta.date2.when",
  },
  {
    name: "San Juan Epatlán",
    detail: "trifecta.date3.detail",
    when: "trifecta.date3.when",
  },
];

export default async function TrifectaPage() {
  const pageCopy = await getPageCopy("trifecta");

  return (
    <section className="section">
      <div className="container">
        <h1 className="display section-title">
          {pageCopy?.h1 || <T id="trifecta.title" />}
        </h1>
        <p className="max-w-3xl text-lg muted">
          {pageCopy?.lead || <T id="trifecta.lead" />}
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {dates.map((date) => (
            <article key={date.name} className="surface p-5">
              <p className="text-sm uppercase tracking-[0.16em] text-[color:var(--brand-deep)]">
                <T id={date.when} />
              </p>
              <h2 className="display mt-2 text-3xl">{date.name}</h2>
              <p className="muted mt-2">
                <T id={date.detail} />
              </p>
            </article>
          ))}
        </div>

        <h2 className="display mt-14 text-3xl">
          <T id="trifecta.categories" />
        </h2>
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {categories.map((item) => (
            <li key={item} className="surface px-4 py-3">
              <T id={item} />
            </li>
          ))}
        </ul>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="bg-[color:var(--bg-deep)] p-6 text-white">
            <h2 className="display text-3xl">
              <T id="trifecta.registration" />
            </h2>
            <p className="mt-3 text-white/75">
              <T id="trifecta.registrationBody" />
            </p>
            <a
              href={site.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary mt-6"
            >
              <T id="trifecta.whatsapp" />
            </a>
          </div>
          <div className="surface p-6">
            <h2 className="display text-3xl">
              <T id="trifecta.results" />
            </h2>
            <p className="muted mt-3">
              <T id="trifecta.resultsBody" />
            </p>
            <Link
              href="/resultados-eventos-lambdascore"
              className="btn btn-ghost-dark mt-6"
            >
              <T id="trifecta.viewResults" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
