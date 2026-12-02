import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LEN = 32;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(password, salt, KEY_LEN, SCRYPT).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, encoded] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !encoded) return false;
  const expected = Buffer.from(encoded, "base64url");
  const actual = scryptSync(password, salt, expected.length, SCRYPT);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function isAsciiLetter(char: string): boolean {
  return (char >= "A" && char <= "Z") || (char >= "a" && char <= "z");
}

/** Same length. ASCII letters may differ in case. Digits and every other character must match. */
export function samePasswordLetters(typed: string, expected: string): boolean {
  if (typed.length !== expected.length) return false;
  for (let i = 0; i < typed.length; i += 1) {
    const a = typed.charAt(i);
    const b = expected.charAt(i);
    if (isAsciiLetter(a) || isAsciiLetter(b)) {
      if (!isAsciiLetter(a) || !isAsciiLetter(b) || a.toLowerCase() !== b.toLowerCase()) return false;
      continue;
    }
    if (a !== b) return false;
  }
  return true;
}

/**
 * Accept the typed password when it matches the stored hash.
 * If that fails and an initial password is configured, also accept a
 * letter-case variant, but only while the stored hash is still that initial password.
 */
export function passwordAccepted(
  typed: string,
  storedHash: string,
  initialPassword: string | undefined,
): boolean {
  if (verifyPassword(typed, storedHash)) return true;
  if (!initialPassword) return false;
  if (!samePasswordLetters(typed, initialPassword)) return false;
  return verifyPassword(initialPassword, storedHash);
}

export const DUMMY_PASSWORD_HASH = hashPassword("not-a-real-password");
