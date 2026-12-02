import assert from "node:assert/strict";
import test from "node:test";
import { bucketOf, daysUntil, formatTaipeiLogin, parseFlexibleDate, reminderLevel } from "@/lib/dates";

test("login time is shown in Taipei without a leading zero on the day", () => {
  assert.equal(formatTaipeiLogin("2026-12-01T16:23:00.000Z"), "2026/12/2 00:23");
  assert.equal(formatTaipeiLogin(new Date("2026-12-01T16:23:00.000Z")), "2026/12/2 00:23");
});

test("parses western, slashed, and ROC dates", () => {
  assert.equal(parseFlexibleDate("2026-12-01"), "2026-12-01");
  assert.equal(parseFlexibleDate("2026/1/5"), "2026-01-05");
  assert.equal(parseFlexibleDate("115/12/31"), "2026-12-31");
  assert.equal(parseFlexibleDate("民國115年12月1日"), "2026-12-01");
  assert.equal(parseFlexibleDate("2026-02-31"), null);
});

test("buckets and reminder levels use Taipei date differences", () => {
  const today = "2026-12-01";
  assert.equal(daysUntil("2026-11-15", today), -16);
  assert.equal(bucketOf(-16), "expired");
  assert.equal(reminderLevel(-1), "expired");
  assert.equal(bucketOf(0), "d30");
  assert.equal(reminderLevel(0), "d7");
  assert.equal(reminderLevel(7), "d7");
  assert.equal(reminderLevel(8), "d30");
  assert.equal(bucketOf(30), "d30");
  assert.equal(bucketOf(31), "d60");
  assert.equal(reminderLevel(31), "d60");
  assert.equal(reminderLevel(60), "d60");
  assert.equal(reminderLevel(61), null);
  assert.equal(bucketOf(90), "d90");
  assert.equal(bucketOf(91), "later");
});
