import { redirect } from "next/navigation";

/** Entrada de nav “Analítica Organizador”; reutiliza la analítica de la organización. */
export default function OrganizerAnalyticsEntry() {
  redirect("/admin/analytics");
}
