import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { memberships, organizations, sessions, users } from "@/db/schema/access";
import { isPlatformAdminEmail } from "@/modules/access/rules";

export type ActiveOrganizer = {
  membershipId: string;
  organizationId: string;
  organizationName: string;
  subdomain: string;
  name: string;
  email: string;
  status: string;
};

/** Organizadores de organizaciones ya autorizadas (todas las orgs). */
export async function listActiveOrganizers(): Promise<ActiveOrganizer[]> {
  const db = getDb();
  const rows = await db
    .select({
      membershipId: memberships.id,
      organizationId: organizations.id,
      organizationName: organizations.name,
      subdomain: organizations.subdomain,
      name: users.name,
      email: users.email,
      status: memberships.status,
    })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.role, "organizer"), eq(organizations.status, "active")));

  return rows.sort((a, b) => a.organizationName.localeCompare(b.organizationName, "es") || a.email.localeCompare(b.email, "es"));
}

export async function setOrganizerAccess(input: {
  membershipId: string;
  actorEmail: string | null | undefined;
  status: "active" | "suspended";
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isPlatformAdminEmail(input.actorEmail)) {
    return { ok: false, message: "Solo un administrador de plataforma puede cambiar el acceso." };
  }
  const db = getDb();
  const [target] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, input.membershipId), eq(memberships.role, "organizer")))
    .limit(1);
  if (!target) return { ok: false, message: "No encontramos al organizador." };

  await db.update(memberships).set({ status: input.status }).where(eq(memberships.id, target.id));
  if (input.status === "suspended") {
    await db.delete(sessions).where(eq(sessions.membershipId, target.id));
  }
  return { ok: true };
}

export async function removeOrganizerAccess(input: {
  membershipId: string;
  actorEmail: string | null | undefined;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isPlatformAdminEmail(input.actorEmail)) {
    return { ok: false, message: "Solo un administrador de plataforma puede eliminar organizadores." };
  }
  const db = getDb();
  const [target] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, input.membershipId), eq(memberships.role, "organizer")))
    .limit(1);
  if (!target) return { ok: false, message: "No encontramos al organizador." };

  await db.delete(sessions).where(eq(sessions.membershipId, target.id));
  await db.delete(memberships).where(eq(memberships.id, target.id));
  return { ok: true };
}
