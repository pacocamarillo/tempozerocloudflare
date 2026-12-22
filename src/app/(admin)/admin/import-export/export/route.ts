import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { exportParticipantProfilesExcel } from "@/modules/participants/directory";

export async function GET() {
  const session = await auth();
  if (!session?.organizationId) {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  const exported = await exportParticipantProfilesExcel();
  return new NextResponse(exported.body, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exported.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
