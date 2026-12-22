import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema/access";
import { hashPassword, verifyPassword } from "@/modules/access/password";
import { validateNewPassword } from "@/modules/access/rules";

export async function changePassword(input: {
  userId: string;
  currentPassword: string;
  password: string;
  confirmation: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const next = validateNewPassword(input.password, input.confirmation);
  if (!next.ok) return next;
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  if (!user?.passwordHash) return { ok: false, message: "La contraseña actual no es correcta." };
  const matches = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!matches) return { ok: false, message: "La contraseña actual no es correcta." };
  await db.update(users).set({ passwordHash: await hashPassword(input.password) }).where(eq(users.id, user.id));
  return { ok: true };
}
