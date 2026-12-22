import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { memberships, users } from "@/db/schema/access";
import { hashPassword, verifyPassword } from "@/modules/access/password";
import { INVALID_CREDENTIALS } from "@/modules/access/rules";
import { normalizeEmail } from "@/modules/access/tokens";

export { INVALID_CREDENTIALS, hashPassword };

let dummyHash: string | null = null;

async function placeholderHash(): Promise<string> {
  if (!dummyHash) {
    dummyHash = await hashPassword("placeholder-not-a-user");
  }
  return dummyHash;
}

export async function verifyLogin(
  email: string,
  password: string,
): Promise<
  | { ok: true; userId: string; email: string; name: string }
  | { ok: false; message: string; code?: "pending" | "invalid" }
> {
  const db = getDb();
  const normalized = normalizeEmail(email);
  const [user] = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
  const passwordHash = user?.passwordHash ?? (await placeholderHash());
  const matches = await verifyPassword(passwordHash, password);
  if (!user || !user.passwordHash || !matches) {
    return { ok: false, message: INVALID_CREDENTIALS, code: "invalid" };
  }

  const [activeMembership] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")))
    .limit(1);
  if (!activeMembership) {
    return {
      ok: false,
      message: "Tu cuenta está pendiente de aprobación.",
      code: "pending",
    };
  }

  return { ok: true, userId: user.id, email: user.email, name: user.name };
}
