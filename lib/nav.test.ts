import assert from "node:assert/strict";
import test from "node:test";
import { appNavItems, DOCUMENT_DOWNLOAD_HREF, DOCUMENT_DOWNLOAD_LABEL } from "@/lib/nav";
import type { AppNavItem } from "@/lib/nav";

function documents(items: AppNavItem[]) {
  return items.find((item) => item.key === "documents");
}

test("文件下載 sits directly above 轄下, or above 設定 when there is no 轄下", () => {
  const partner = appNavItems({ role: "agent", jobRank: null, district: null });
  const partnerInDistrict = appNavItems({ role: "agent", jobRank: "CA", district: "欣樺區" });
  const supervisor = appNavItems({ role: "agent", jobRank: "DM", district: "秋藝區" });
  const admin = appNavItems({ role: "admin", jobRank: null, district: null });
  const adminSupervisor = appNavItems({ role: "admin", jobRank: "UM", district: "佳區" });

  for (const items of [partner, partnerInDistrict, supervisor, admin, adminSupervisor]) {
    const item = documents(items);
    assert.ok(item);
    assert.equal(item.label, DOCUMENT_DOWNLOAD_LABEL);
    assert.equal(item.label, "文件下載");
    assert.equal(item.href, DOCUMENT_DOWNLOAD_HREF);
    assert.equal(
      item.href,
      "https://www.fubon.com/insurance/home/policyholder/others/document-download/index.html",
    );
    assert.equal(item.external, true);
    assert.equal(
      items.some((entry) => /富邦|fubon/i.test(entry.label)),
      false,
    );
    assert.deepEqual(items.slice(0, 4).map((entry) => entry.label), ["總覽", "客戶", "車禍理賠追蹤", "車險預約報價單"]);
    const docIndex = items.findIndex((entry) => entry.key === "documents");
    const teamIndex = items.findIndex((entry) => entry.key === "team");
    const settingsIndex = items.findIndex((entry) => entry.key === "settings");
    if (teamIndex >= 0) assert.equal(docIndex, teamIndex - 1);
    else assert.equal(docIndex, settingsIndex - 1);
  }

  assert.deepEqual(
    partner.map((item) => item.key),
    ["home", "clients", "claims", "quotes", "documents", "settings"],
  );
  assert.equal(partner.find((item) => item.key === "claims")?.label, "車禍理賠追蹤");
  assert.equal(partner.find((item) => item.key === "claims")?.href, "/claims");
  const quotes = partner.find((item) => item.key === "quotes");
  assert.equal(quotes?.label, "車險預約報價單");
  assert.equal(quotes?.href, "/quotes");
  assert.equal(partner.findIndex((item) => item.key === "quotes"), partner.findIndex((item) => item.key === "claims") + 1);
  assert.equal(partner.some((item) => item.key === "team" || item.key === "admin"), false);
  assert.deepEqual(
    supervisor.map((item) => item.key),
    ["home", "clients", "claims", "quotes", "documents", "team", "settings"],
  );
  assert.deepEqual(
    admin.map((item) => item.key),
    ["home", "clients", "claims", "quotes", "documents", "settings", "admin"],
  );
  assert.deepEqual(
    adminSupervisor.map((item) => item.key),
    ["home", "clients", "claims", "quotes", "documents", "team", "settings", "admin"],
  );
});
