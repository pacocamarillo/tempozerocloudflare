import { SurveyForm } from "@/marketing/components/survey-form";
import { T } from "@/marketing/components/t";
import { buildMetadata } from "@/marketing/lib/seo";

export const metadata = buildMetadata({
  title: "Encuesta LambdaScore",
  description:
    "Evalúa el servicio de cronometraje y logística de LambdaScore en tu evento.",
  path: "/encuesta-lambdascore",
});

export default function EncuestaPage() {
  return (
    <section className="section">
      <div className="container max-w-3xl">
        <h1 className="display section-title">
          <T id="survey.title" />
        </h1>
        <p className="text-lg muted">
          <T id="survey.lead" />
        </p>
        <div className="mt-8">
          <SurveyForm />
        </div>
      </div>
    </section>
  );
}
