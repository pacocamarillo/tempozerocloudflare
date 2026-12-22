import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { memberships, organizations, users } from "@/db/schema/access";
import { subdomainFromOrganizationName, validateSubdomain } from "@/modules/access/subdomain";
import { normalizeEmail } from "@/modules/access/tokens";

export async function createOrganization(input: {
  organizationName: string;
  name: string;
  email: string;
}): Promise<{ ok: true; email: string } | { ok: false; message: string }> {
  if (!input.organizationName.trim() || !input.name.trim()) {
    return { ok: false, message: "El nombre de la organización y el tuyo son obligatorios." };
  }

  const db = getDb();
  const email = normalizeEmail(input.email);
  const subdomain = await uniqueSubdomain(db, input.organizationName);
  if (!subdomain) {
    return { ok: false, message: "No se pudo crear la organización." };
  }
  const [existingUser] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existingUser) {
    return { ok: false, message: "Ese correo ya tiene cuenta. Entra o restablece la contraseña." };
  }

  const [user] = await db.insert(users).values({ email, name: input.name.trim(), passwordHash: null }).returning();
  const [organization] = await db
    .insert(organizations)
    .values({
      name: input.organizationName.trim(),
      subdomain,
      country: "MX",
      currency: "MXN",
      status: "pending",
    })
    .returning();
  if (!user || !organization) {
    return { ok: false, message: "No se pudo crear la organización." };
  }
  await db.insert(memberships).values({
    userId: user.id,
    organizationId: organization.id,
    role: "organizer",
    status: "pending",
  });
  return { ok: true, email };
}

async function uniqueSubdomain(
  db: ReturnType<typeof getDb>,
  organizationName: string,
): Promise<string | null> {
  const base = subdomainFromOrganizationName(organizationName);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`.slice(0, 63);
    const validated = validateSubdomain(candidate);
    if (!validated.ok) continue;
    const [existingOrg] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.subdomain, validated.subdomain))
      .limit(1);
    if (!existingOrg) return validated.subdomain;
  }
  return null;
}

export async function updateOrganizationDetails(input: {
  organizationId: string;
  name: string;
  description: string;
}): Promise<void> {
  const db = getDb();
  await db
    .update(organizations)
    .set({ name: input.name.trim(), description: input.description.trim() })
    .where(eq(organizations.id, input.organizationId));
}
