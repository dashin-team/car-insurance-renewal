import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { loginFailure } from "@/lib/account-policy";
import { DUMMY_PASSWORD_HASH, hashPassword, passwordAccepted, verifyPassword } from "@/lib/passwords";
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
    assert.ok(validateManagedPassword(flipFirstLetter(short)));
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
