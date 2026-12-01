import assert from "node:assert/strict";
import test from "node:test";
import { renderTemplate } from "@/lib/template";

test("fills renewal template tokens and leaves unknown tokens blank", () => {
  const text = renderTemplate("{{ name }} 的 {{plate}} 於 {{expiry}} 到期 {{missing}}", {
    name: "陳怡君",
    plate: "ABC-1234",
    expiry: "2026年12月20日",
  });
  assert.equal(text, "陳怡君 的 ABC-1234 於 2026年12月20日 到期 ");
});
