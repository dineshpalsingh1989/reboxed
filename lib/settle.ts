import type { Case, Checks, Item, Kind, Product, Reason, Shipment, Tote } from "./model";

/** Example policy. Edit these numbers to match a real shop. */
export const POLICY = { returnFee: 4.95, wearDeduct: 0.15, damageDeduct: 0.5, creditBonus: 0.1 };

const r2 = (x: number) => Math.round(x * 100) / 100;
const fmtGBP = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
export const money = (x: number) => fmtGBP.format(x);

export function suggestTote(checks: Checks, reason: Reason): Tote | null {
  if (checks.tags === null || checks.packaging === null || checks.damage === null) return null;
  if (checks.damage === "issue") return "hold";
  if (reason === "defective") return "maker";
  if (checks.tags === "issue" || checks.packaging === "issue") return "refurb";
  return "restock";
}

export interface Line { itemId: string; name: string; price: number; owed: number; note: string }

export function line(item: Item, p: Product): Line {
  const base = { itemId: item.id, name: p.name, price: p.price };
  if (item.state === "lost") return { ...base, owed: p.price, note: "Lost on our prepaid label" };
  if (item.reason === "defective" || item.reason === "wrong-item") return { ...base, owed: p.price, note: "Our fault, full value" };
  if (item.checks.damage === "issue") return { ...base, owed: r2(p.price * (1 - POLICY.damageDeduct)), note: "Damaged, 50% deducted" };
  if (item.checks.tags === "issue" || item.checks.packaging === "issue")
    return { ...base, owed: r2(p.price * (1 - POLICY.wearDeduct)), note: "Tags or packaging missing, 15% deducted" };
  return { ...base, owed: p.price, note: "As new" };
}

export function quote(c: Case, products: Product[], kind: Kind, adjustment = 0) {
  const lines = c.items.map((i) => line(i, products.find((p) => p.id === i.productId)!));
  const customerChoice = c.items.some((i) => i.state !== "lost" && (i.reason === "changed-mind" || i.reason === "wrong-size"));
  const fee = customerChoice ? POLICY.returnFee : 0;
  const subtotal = r2(Math.max(0, lines.reduce((a, l) => a + l.owed, 0) - fee));
  const bonus = kind === "credit" ? r2(subtotal * POLICY.creditBonus) : 0;
  const total = r2(Math.max(0, subtotal + bonus + adjustment));
  return { lines, fee, subtotal, bonus, total };
}

/** Why a case can't be settled yet, or null when it can. */
export function blocker(c: Case): string | null {
  if (c.settlement) return "Settled";
  for (const i of c.items) {
    if (i.state === "expected") return "Awaiting inspection";
    if (i.state === "missing") return "An item is missing";
    if (i.tote === "hold") return "An item is on hold";
  }
  return null;
}

/** Products still to scan into a shipment. Count-aware: an order can list the same product twice. */
export function leftToPack(sh: Shipment): string[] {
  const left = [...sh.lines];
  for (const id of sh.packed) { const i = left.indexOf(id); if (i >= 0) left.splice(i, 1); }
  return left;
}
