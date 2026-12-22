import Link from "next/link";
import { T } from "@/marketing/components/t";
import { getPageCopy } from "@/marketing/lib/cms";
import type { MessageId } from "@/marketing/lib/i18n";
import { buildMetadata } from "@/marketing/lib/seo";

export const metadata = buildMetadata({
  title: "Nosotros | LambdaScore",
  description:
    "Empresa mexicana All-in-One de cronometraje RFID, infraestructura e inscripción para carreras en el centro de México.",
  path: "/nosotros",
});

const trust: { title: MessageId; body: MessageId }[] = [
  { title: "about.trust1.title", body: "about.trust1.body" },
  { title: "about.trust2.title", body: "about.trust2.body" },
  { title: "about.trust3.title", body: "about.trust3.body" },
];

export default async function NosotrosPage() {
  const pageCopy = await getPageCopy("nosotros");

  return (
    <section className="section">
      <div className="container">
        <h1 className="display section-title">
          {pageCopy?.h1 || <T id="about.title" />}
        </h1>
        <p className="max-w-3xl text-lg muted">
          {pageCopy?.lead || <T id="about.lead" />}
        </p>

        <div className="mt-12 grid gap-8 md:grid-cols-2">
          <div className="surface p-6">
            <h2 className="display text-3xl">
              <T id="about.mission" />
            </h2>
            <p className="muted mt-3">
              <T id="about.missionBody" />
            </p>
          </div>
          <div className="surface p-6">
            <h2 className="display text-3xl">
              <T id="about.what" />
            </h2>
            <p className="muted mt-3">
              <T id="about.whatBody" />
            </p>
          </div>
        </div>

        <p className="mt-10 max-w-3xl muted">
          <T id="about.coverage" />
        </p>

        <h2 className="display mt-14 text-3xl">
          <T id="about.trust" />
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {trust.map((item) => (
            <article key={item.title} className="border-t-4 border-[color:var(--brand)] surface p-5">
              <h3 className="text-xl font-bold">
                <T id={item.title} />
              </h3>
              <p className="muted mt-2">
                <T id={item.body} />
              </p>
            </article>
          ))}
        </div>

        <div className="mt-12">
          <p className="text-lg font-semibold">
            <T id="about.quotePrompt" />
          </p>
          <Link href="/quiero-cotizar" className="btn btn-primary mt-4">
            <T id="about.quote" />
          </Link>
        </div>
      </div>
    </section>
  );
}
