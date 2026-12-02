import assert from "node:assert/strict";
import test from "node:test";
import {
  addCalendarMonths,
  canonicalizeAccidentAt,
  formatAccident,
  openPreliminaryNotices,
  parseClaimFields,
  preliminaryDueDate,
  preliminaryEligible,
  taipeiCalendarDate,
} from "@/lib/claims";
import type { ClaimRecord } from "@/lib/types";

const claim = (overrides: Partial<ClaimRecord>): ClaimRecord => ({
  id: 1,
  userId: 1,
  clientId: null,
  clientName: null,
  clientPlate: null,
  accidentPerson: "王小明",
  accidentAt: "2026-10-15T09:30:00+08:00",
  adjusterName: "",
  adjusterPhone: "",
  status: "處理中",
  progress: "",
  preliminaryAppliedAt: null,
  createdAt: "2026-10-15T01:30:00.000Z",
  updatedAt: "2026-10-15T01:30:00.000Z",
  ...overrides,
});

test("calendar months clamp to the last day and cross the year", () => {
  assert.equal(addCalendarMonths("2026-01-15", 1), "2026-02-15");
  assert.equal(addCalendarMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addCalendarMonths("2024-01-31", 1), "2024-02-29");
  assert.equal(addCalendarMonths("2026-03-31", 1), "2026-04-30");
  assert.equal(addCalendarMonths("2026-12-15", 1), "2027-01-15");
  assert.equal(addCalendarMonths("2026-02-31", 1), null);
});

test("accident instants use the Asia/Taipei calendar date", () => {
  assert.equal(canonicalizeAccidentAt("2026-11-02T10:00"), "2026-11-02T10:00:00+08:00");
  assert.equal(taipeiCalendarDate("2026-11-02T16:30:00.000Z"), "2026-11-03");
  assert.equal(preliminaryDueDate("2026-11-02T16:30:00.000Z"), "2026-12-03");
  assert.equal(formatAccident("2026-11-02T16:30:00.000Z"), "2026/11/03 00:30");
  assert.equal(preliminaryEligible("2026-11-02T16:30:00.000Z", "2026-12-02"), false);
  assert.equal(preliminaryEligible("2026-11-02T16:30:00.000Z", "2026-12-03"), true);
  assert.equal(preliminaryEligible("2026-01-31T10:00", "2026-02-27"), false);
  assert.equal(preliminaryEligible("2026-01-31T10:00", "2026-02-28"), true);
});

test("a full month opens a preliminary notice until it is marked applied", () => {
  const today = "2026-12-02";
  const rows = [
    claim({ id: 2, accidentPerson: "李小姐", accidentAt: "2026-11-20T18:00:00+08:00" }),
    claim({ id: 1, accidentPerson: "王小明", accidentAt: "2026-10-15T09:30:00+08:00" }),
    claim({
      id: 3,
      accidentPerson: "已申請",
      accidentAt: "2026-09-01T08:00:00+08:00",
      preliminaryAppliedAt: "2026-11-01T00:00:00.000Z",
    }),
  ];
  assert.deepEqual(
    openPreliminaryNotices(rows, today).map((item) => item.accidentPerson),
    ["王小明"],
  );
});

test("claim fields require the person and a Taipei accident time", () => {
  const saved = parseClaimFields({
    accidentPerson: " 王小明 ",
    accidentAt: "2026-10-15T09:30",
    adjusterName: "陳理賠",
    adjusterPhone: "0912-000-111",
    status: "",
    progress: "等待初判",
    clientId: "",
  });
  assert.equal(saved.ok, true);
  if (saved.ok) {
    assert.equal(saved.value.accidentAt, "2026-10-15T09:30:00+08:00");
    assert.equal(saved.value.status, "處理中");
    assert.equal(saved.value.clientId, null);
  }
  assert.equal(parseClaimFields({
    accidentPerson: "",
    accidentAt: "2026-10-15T09:30",
    adjusterName: "",
    adjusterPhone: "",
    status: "處理中",
    progress: "",
    clientId: "",
  }).ok, false);
  assert.equal(parseClaimFields({
    accidentPerson: "王小明",
    accidentAt: "2026-02-31T09:30",
    adjusterName: "",
    adjusterPhone: "",
    status: "處理中",
    progress: "",
    clientId: "",
  }).ok, false);
  assert.equal(parseClaimFields({
    accidentPerson: "王小明",
    accidentAt: "2026-10-15T09:30",
    adjusterName: "",
    adjusterPhone: "不是電話",
    status: "處理中",
    progress: "",
    clientId: "",
  }).ok, false);
});
