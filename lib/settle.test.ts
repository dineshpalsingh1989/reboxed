import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, seed } from "./model.ts";
import { blocker, leftToPack, quote, suggestTote } from "./settle.ts";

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

test("leftToPack counts duplicates", () => {
  const sh = { id: "x", order: "#1", shop: "", customer: "", city: "", lines: ["p1", "p1", "p2"], packed: ["p1"] };
  assert.deepEqual(leftToPack(sh), ["p1", "p2"]);
  assert.deepEqual(leftToPack({ ...sh, packed: ["p1", "p2", "p1"] }), []);
  assert.deepEqual(leftToPack({ ...sh, packed: ["p9"] }), ["p1", "p1", "p2"]);
});

test("demo data: every return has its packing record; open orders to pack", () => {
  for (const c of s.cases) assert.ok(s.shipments.some((x) => x.order === c.order && x.sealedAt), c.rma);
  assert.equal(s.shipments.filter((x) => !x.sealedAt).length, 3);
});

test("normalize upgrades an old save", () => {
  const old = JSON.parse(JSON.stringify(seed()));
  delete old.shipments;
  for (const c of old.cases) delete c.opened;
  for (const p of old.products) delete p.sku;
  const n = normalize(old);
  assert.deepEqual(n.shipments, []);
  assert.ok(n.cases.every((c) => typeof c.opened === "string"));
  assert.equal(n.products[0].sku, "P1");
});
