import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

type HashRow = { hash: string | null };
type MatchRow = { matches: boolean | null };

function firstRow<T>(result: unknown): T | undefined {
  if (Array.isArray(result)) return result[0] as T | undefined;
  if (result && typeof result === "object" && "rows" in result) {
    const rows = (result as { rows?: T[] }).rows;
    return rows?.[0];
  }
  return undefined;
}

function isBcryptHash(passwordHash: string): boolean {
  return passwordHash.startsWith("$2a$") || passwordHash.startsWith("$2b$") || passwordHash.startsWith("$2y$");
}

export async function hashPassword(password: string): Promise<string> {
  const result = await getDb().execute(
    sql`select crypt(${password}::text, gen_salt('bf', 10)) as hash`,
  );
  const hash = firstRow<HashRow>(result)?.hash?.trim() ?? "";
  if (!isBcryptHash(hash)) {
    throw new Error("No se pudo generar el hash de la contraseña");
  }
  return hash;
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  if (!isBcryptHash(passwordHash)) return false;
  try {
    const result = await getDb().execute(
      sql`select (crypt(${password}::text, ${passwordHash}) = ${passwordHash}) as matches`,
    );
    return firstRow<MatchRow>(result)?.matches === true;
  } catch {
    return false;
  }
}
