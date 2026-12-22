import { redirect } from "next/navigation";

/** La sección Página web se eliminó (#23). */
export default function WebsiteRemovedPage() {
  redirect("/admin");
}
