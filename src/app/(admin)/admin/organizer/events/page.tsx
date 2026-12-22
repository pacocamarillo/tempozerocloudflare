import { redirect } from "next/navigation";

/** Entrada de nav “Eventos Organizador”; reutiliza la lista de eventos. */
export default function OrganizerEventsEntry() {
  redirect("/admin/events");
}
