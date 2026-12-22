import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listTeam, removeMember } from "@/modules/access/invitations";

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if (!session?.organizationId || session.role !== "admin") redirect("/admin");
  const organizationId = session.organizationId;
  const params = await searchParams;
  const team = await listTeam(organizationId);

  async function remove(formData: FormData) {
    "use server";
    const current = await auth();
    if (!current?.organizationId || current.role !== "admin") redirect("/admin");
    const result = await removeMember({
      organizationId: current.organizationId,
      membershipId: String(formData.get("membershipId") ?? ""),
      actorRole: "admin",
    });
    if (!result.ok) redirect(`/admin/settings/team?error=${encodeURIComponent(result.message)}`);
    redirect("/admin/settings/team");
  }

  return (
    <>
      <h2>Usuarios</h2>
      {params.error ? <p className="error">{params.error}</p> : null}
      <table>
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Correo</th>
            <th>Rol</th>
            <th>Estado</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {team.map((member) => (
            <tr key={member.membershipId}>
              <td>{member.name}</td>
              <td>{member.email}</td>
              <td>{member.role === "organizer" ? "organizador" : member.role}</td>
              <td>{member.status}</td>
              <td>
                <form action={remove}>
                  <input type="hidden" name="membershipId" value={member.membershipId} />
                  <button type="submit">Quitar</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
