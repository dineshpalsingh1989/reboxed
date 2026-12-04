import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "./model.ts";
import { blocker, quote, suggestTote } from "./settle.ts";

const s = seed();
const byId = (id: string) => s.cases.find((c) => c.id === id)!;

test("rules suggest a tote", () => {
  assert.equal(suggestTote({ tags: "ok", packaging: "ok", damage: null }, "changed-mind"), null);
  assert.equal(suggestTote({ tags: "ok", packaging: "ok", damage: "ok" }, "changed-mind"), "restock");
  assert.equal(suggestTote({ tags: "issue", packaging: "ok", damage: "ok" }, "wrong-size"), "refurb");
  assert.equal(suggestTote({ tags: "ok", packaging: "ok", damage: "ok" }, "defective"), "maker");
  assert.equal(suggestTote({ tags: "ok", packaging: "ok", damage: "issue" }, "defective"), "hold");
});

test("quote: wear deduction, defect in full, return fee, credit bonus", () => {
  // c7: pour-over £42 packaging issue (-15%) + lamp £74 defective (full), fee for customer-choice item
  const q = quote(byId("c7"), s.products, "refund");
  assert.equal(q.lines[0].owed, 35.7);
  assert.equal(q.lines[1].owed, 74);
  assert.equal(q.fee, 4.95);
  assert.equal(q.total, 104.75);
  const c = quote(byId("c7"), s.products, "credit");
  assert.equal(c.bonus, 10.48);
  assert.equal(c.total, 115.23);
  assert.equal(quote(byId("c7"), s.products, "refund", -500).total, 0);
});

test("blocker", () => {
  assert.equal(blocker(byId("c7")), null);
  assert.equal(blocker(byId("c1")), "Awaiting inspection");
  assert.equal(blocker(byId("c6")), "An item is missing");
  assert.equal(blocker(byId("c5")), "An item is on hold");
  assert.equal(blocker(byId("c8")), "Settled");
});
