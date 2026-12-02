import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { loginFailure } from "@/lib/account-policy";
import {
  DUMMY_PASSWORD_HASH,
  checkPassword,
  foldPasswordLetters,
  hashPartnerPassword,
  hashPassword,
  passwordAccepted,
  verifyPassword,
} from "@/lib/passwords";
import { validateManagedPassword, validateOwnPassword, validatePassword } from "@/lib/validators";

function sampleInitial(): string {
  return `K${randomBytes(2).toString("hex")}9`;
}

function flipFirstLetter(value: string): string {
  const first = value.charAt(0);
  const flipped = first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase();
  return flipped + value.slice(1);
}

function changeLast(value: string): string {
  const last = value.charAt(value.length - 1);
  return value.slice(0, -1) + (last === "9" ? "8" : "9");
}

function lettersThenDigits(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const first = alphabet[randomBytes(1)[0] % alphabet.length];
  const second = alphabet[randomBytes(1)[0] % alphabet.length].toLowerCase();
  const digits = String(100 + (randomBytes(1)[0] % 900));
  return `${first}${second}${digits}`;
}

function caseSpellings(value: string): { lower: string; upper: string; mixed: string } {
  let lower = "";
  let upper = "";
  let mixed = "";
  let letterIndex = 0;
  for (const char of value) {
    const letter = (char >= "A" && char <= "Z") || (char >= "a" && char <= "z");
    if (!letter) {
      lower += char;
      upper += char;
      mixed += char;
      continue;
    }
    lower += char.toLowerCase();
    upper += char.toUpperCase();
    mixed += letterIndex % 2 === 0 ? char.toUpperCase() : char.toLowerCase();
    letterIndex += 1;
  }
  return { lower, upper, mixed };
}

test("letter case of the initial password is accepted only while that hash is current", () => {
  const initial = sampleInitial();
  const stored = hashPassword(initial);
  const folded = flipFirstLetter(initial);
  const other = hashPassword(`${initial}x`);

  assert.equal(verifyPassword(initial, stored), true);
  assert.equal(verifyPassword(folded, stored), false);
  assert.equal(passwordAccepted(initial, stored, initial), true);
  assert.equal(passwordAccepted(folded, stored, initial), true);
  assert.equal(passwordAccepted(folded, stored, undefined), false);
  assert.equal(passwordAccepted(changeLast(initial), stored, initial), false);
  assert.equal(passwordAccepted(`${initial}0`, stored, initial), false);
  assert.equal(passwordAccepted(initial.slice(0, -1), stored, initial), false);
  assert.equal(passwordAccepted(folded, other, initial), false);
  assert.equal(passwordAccepted(`${flipFirstLetter(initial.slice(0, -1))}!`, hashPassword(`${initial.slice(0, -1)}!`), `${initial.slice(0, -1)}!`), true);
});

test("partner passwords accept every letter case and reject a different digit", () => {
  const initial = lettersThenDigits();
  const spellings = caseSpellings(initial);
  assert.notEqual(spellings.lower, spellings.upper);
  assert.equal(spellings.lower, foldPasswordLetters(initial));
  const variants = [initial, spellings.lower, spellings.upper, spellings.mixed];
  const wrongDigit = changeLast(spellings.lower);

  const legacy = hashPassword(initial);
  for (const typed of variants) {
    const checked = checkPassword(typed, legacy, initial);
    assert.equal(checked.ok, true);
    assert.equal(checked.upgradeHash?.startsWith("scrypt-fold$"), true);
    assert.equal(verifyPassword(spellings.lower, checked.upgradeHash ?? ""), true);
    assert.equal(verifyPassword(wrongDigit, checked.upgradeHash ?? ""), false);
    const upgraded = checkPassword(typed, checked.upgradeHash ?? "", undefined);
    assert.equal(upgraded.ok, true);
    assert.equal(upgraded.upgradeHash, null);
  }
  assert.equal(checkPassword(wrongDigit, legacy, initial).ok, false);
  assert.equal(checkPassword(wrongDigit, legacy, initial).upgradeHash, null);
  assert.equal(checkPassword(`${spellings.lower}0`, legacy, initial).ok, false);
  assert.equal(checkPassword(spellings.lower.slice(0, -1), legacy, initial).ok, false);
  assert.equal(checkPassword(spellings.upper, legacy, undefined).ok, false);
  assert.equal(passwordAccepted(spellings.mixed, legacy, initial), true);

  const folded = hashPartnerPassword(initial);
  for (const typed of variants) {
    const checked = checkPassword(typed, folded, undefined);
    assert.equal(checked.ok, true);
    assert.equal(checked.upgradeHash, null);
    assert.equal(verifyPassword(typed, folded), true);
  }
  assert.equal(checkPassword(wrongDigit, folded, initial).ok, false);
  assert.equal(verifyPassword(wrongDigit, folded), false);
  assert.equal(verifyPassword(`${spellings.lower.slice(0, 2)}+${spellings.lower.slice(2)}`, folded), false);

  const marked = `${spellings.lower.slice(0, 2)}-${spellings.lower.slice(2)}`;
  const markedHash = hashPartnerPassword(marked);
  assert.equal(verifyPassword(marked.toUpperCase(), markedHash), true);
  assert.equal(verifyPassword(marked.replace("-", "+"), markedHash), false);

  const custom = `Qw${spellings.lower.slice(-3)}z`;
  const customHash = hashPassword(custom);
  assert.notEqual(foldPasswordLetters(custom), custom);
  assert.equal(checkPassword(custom, customHash, initial).ok, true);
  assert.equal(checkPassword(custom, customHash, initial).upgradeHash, null);
  assert.equal(checkPassword(foldPasswordLetters(custom), customHash, initial).ok, false);
  assert.equal(verifyPassword(custom.toUpperCase(), customHash), false);

  const lowerLegacy = hashPassword(spellings.lower);
  const fromLower = checkPassword(spellings.lower, lowerLegacy, spellings.lower);
  assert.equal(fromLower.ok, true);
  assert.equal(fromLower.upgradeHash?.startsWith("scrypt-fold$"), true);
  assert.equal(checkPassword(spellings.upper, fromLower.upgradeHash ?? "", undefined).ok, true);
  assert.equal(checkPassword(wrongDigit, fromLower.upgradeHash ?? "", spellings.lower).ok, false);
});

test("login rejects a disabled account after the password matches", () => {
  const initial = sampleInitial();
  const stored = hashPassword(initial);
  const folded = flipFirstLetter(initial);
  assert.equal(
    loginFailure({
      found: true,
      typed: folded,
      storedHash: stored,
      canLogin: true,
      initialPassword: initial,
    }),
    null,
  );
  assert.equal(
    loginFailure({
      found: true,
      typed: folded,
      storedHash: stored,
      canLogin: false,
      initialPassword: initial,
    }),
    "這個帳號已停用，目前無法登入。請聯絡管理員。",
  );
  assert.equal(
    loginFailure({
      found: false,
      typed: folded,
      storedHash: DUMMY_PASSWORD_HASH,
      canLogin: false,
      initialPassword: initial,
    }),
    "帳號或密碼不正確。",
  );
  assert.equal(
    loginFailure({
      found: true,
      typed: changeLast(initial),
      storedHash: stored,
      canLogin: true,
      initialPassword: initial,
    }),
    "帳號或密碼不正確。",
  );
});

test("managed passwords may use a short env value and own-password rules differ by role", () => {
  const previous = process.env.PARTNER_INITIAL_PASSWORD;
  try {
    const short = sampleInitial();
    assert.equal(short.length < 8, true);
    process.env.PARTNER_INITIAL_PASSWORD = short;
    assert.equal(validateManagedPassword(short), null);
    assert.ok(validatePassword(short));
    assert.equal(validateManagedPassword(flipFirstLetter(short)), null);
    assert.equal(validateManagedPassword(short.toLowerCase()), null);
    assert.equal(validateManagedPassword(short.toUpperCase()), null);
    assert.ok(validateManagedPassword(changeLast(short)));
    assert.equal(validateManagedPassword("a".repeat(8)), null);
    assert.ok(validateManagedPassword("a".repeat(7)));
    assert.equal(validateOwnPassword(short, "admin"), null);
    assert.ok(validateOwnPassword(short, "agent"));
    assert.equal(validateOwnPassword("a".repeat(8), "agent"), null);
    assert.ok(validateOwnPassword("", "admin"));
    assert.ok(validateOwnPassword("a".repeat(73), "admin"));
  } finally {
    if (previous === undefined) delete process.env.PARTNER_INITIAL_PASSWORD;
    else process.env.PARTNER_INITIAL_PASSWORD = previous;
  }
});
