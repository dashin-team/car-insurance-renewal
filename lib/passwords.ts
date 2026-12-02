import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LEN = 32;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

type Scheme = "scrypt" | "scrypt-fold";

function scryptHash(password: string, scheme: Scheme): string {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(password, salt, KEY_LEN, SCRYPT).toString("base64url");
  return `${scheme}$${salt}$${hash}`;
}

/** Case-sensitive hash. Used for admin passwords and passwords a person sets for themselves. */
export function hashPassword(password: string): string {
  return scryptHash(password, "scrypt");
}

function isAsciiLetter(char: string): boolean {
  return (char >= "A" && char <= "Z") || (char >= "a" && char <= "z");
}

/** Lowercase ASCII letters. Digits and every other character stay as they are. */
export function foldPasswordLetters(password: string): string {
  let folded = "";
  for (const char of password) {
    folded += isAsciiLetter(char) ? char.toLowerCase() : char;
  }
  return folded;
}

/**
 * Partner password hash. ASCII letters are folded before hashing, and the
 * scheme records that, so later checks can fold again without treating every
 * lowercase password as case-insensitive.
 */
export function hashPartnerPassword(password: string): string {
  return scryptHash(foldPasswordLetters(password), "scrypt-fold");
}

function verifyScheme(password: string, stored: string, scheme: Scheme): boolean {
  const [found, salt, encoded] = stored.split("$");
  if (found !== scheme || !salt || !encoded) return false;
  const expected = Buffer.from(encoded, "base64url");
  const actual = scryptSync(password, salt, expected.length, SCRYPT);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function verifyPassword(password: string, stored: string): boolean {
  if (stored.startsWith("scrypt-fold$")) {
    return verifyScheme(foldPasswordLetters(password), stored, "scrypt-fold");
  }
  return verifyScheme(password, stored, "scrypt");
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

export type PasswordCheck = {
  ok: boolean;
  /**
   * Set when a legacy scrypt hash of the shared initial password should be
   * replaced with a folded partner hash. Null when nothing should be written.
   */
  upgradeHash: string | null;
};

/**
 * Accept the typed password.
 * `scrypt-fold` hashes compare folded letters, so any letter case works and digits stay exact.
 * Legacy `scrypt` hashes stay case-sensitive, except a letter-case variant of the
 * shared initial password is accepted while that exact hash is still stored.
 * A match against that legacy initial hash also returns a folded upgrade hash.
 */
export function checkPassword(
  typed: string,
  storedHash: string,
  initialPassword: string | undefined,
): PasswordCheck {
  if (storedHash.startsWith("scrypt-fold$")) {
    return { ok: verifyPassword(typed, storedHash), upgradeHash: null };
  }
  if (verifyPassword(typed, storedHash)) {
    const upgradeHash =
      initialPassword !== undefined && typed === initialPassword
        ? hashPartnerPassword(initialPassword)
        : null;
    return { ok: true, upgradeHash };
  }
  if (
    initialPassword &&
    samePasswordLetters(typed, initialPassword) &&
    verifyPassword(initialPassword, storedHash)
  ) {
    return { ok: true, upgradeHash: hashPartnerPassword(initialPassword) };
  }
  return { ok: false, upgradeHash: null };
}

export function passwordAccepted(
  typed: string,
  storedHash: string,
  initialPassword: string | undefined,
): boolean {
  return checkPassword(typed, storedHash, initialPassword).ok;
}

export const DUMMY_PASSWORD_HASH = hashPassword("not-a-real-password");
