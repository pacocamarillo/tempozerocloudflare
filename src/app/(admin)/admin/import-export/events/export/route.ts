import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canManageOrgContent } from "@/modules/access/rules";
import { buildEventsExcel } from "@/modules/import-export/master-data";

export async function GET() {
  const session = await auth();
  if (!session?.organizationId || !canManageOrgContent(session.role)) {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }

  const exported = await buildEventsExcel(session.organizationId);
  return new NextResponse(new Uint8Array(exported.body), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${exported.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
