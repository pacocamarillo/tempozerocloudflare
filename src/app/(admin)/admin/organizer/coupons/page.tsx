import { redirect } from "next/navigation";

/** Entrada de nav “Cupones Organizador”; reutiliza cupones. */
export default function OrganizerCouponsEntry() {
  redirect("/admin/coupons");
}
