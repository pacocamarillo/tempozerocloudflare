import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

/** Genera una contraseña aleatoria de al menos 16 caracteres. */
export function generateSecurePassword(length = 16): string {
  const size = Math.max(16, length);
  const bytes = randomBytes(size);
  let password = "";
  for (let i = 0; i < size; i += 1) {
    password += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return password;
}
