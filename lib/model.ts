export type Check = "ok" | "issue" | null;
export type CheckKey = "tags" | "packaging" | "damage";
export type Checks = Record<CheckKey, Check>;
export type Tote = "restock" | "refurb" | "hold" | "maker" | "dispose";
export type Reason = "changed-mind" | "wrong-size" | "defective" | "wrong-item";
export type ItemState = "expected" | "received" | "missing" | "lost";
export type Kind = "refund" | "credit" | "exchange";
export type Icon = "shirt" | "socks" | "shoe" | "bag" | "cup" | "coat" | "throw" | "lamp";

export interface Product { id: string; sku: string; name: string; maker: string; price: number; icon: Icon; hue: number }
export interface Item {
  id: string; productId: string; reason: Reason; state: ItemState; checks: Checks;
  tote?: Tote; photo?: string; note?: string; shipped?: string;
}
export interface Settlement {
  kind: Kind; total: number; adjustment: number; adjustReason?: string;
  exchangeFor?: string; code?: string; at: string;
}
export interface Case {
  id: string; rma: string; shop: string; customer: string; email: string; city: string;
  order: string; items: Item[]; settlement?: Settlement; opened: string;
}
export interface Parcel { id: string; caseId: string | null; sender: string; label: string; stage: "dock" | "bench" | "done"; opened: boolean }
/** An outgoing order (or exchange replacement) packed at the packing station. */
export interface Shipment {
  id: string; order: string; shop: string; customer: string; city: string;
  lines: string[];      // product ids ordered
  packed: string[];     // product ids scanned into the box
  photo?: string; sealedAt?: string; tracking?: string; by?: string; forCaseId?: string;
}
export interface LogEntry { at: string; text: string; by?: string }
export interface State { v: 1; products: Product[]; cases: Case[]; parcels: Parcel[]; shipments: Shipment[]; log: LogEntry[] }

export const CHECKS: { key: CheckKey; label: string }[] = [
  { key: "tags", label: "Tags attached" },
  { key: "packaging", label: "Original packaging" },
  { key: "damage", label: "Free of damage" },
];

export const TOTES: Record<Tote, { label: string; hint: string; tone: string }> = {
  restock: { label: "Restock", hint: "Back on sale as new", tone: "bg-emerald-50 text-emerald-900 border-emerald-300" },
  refurb: { label: "Refurbish", hint: "Re-tag or repack, sell as open box", tone: "bg-sky-50 text-sky-900 border-sky-300" },
  hold: { label: "Hold", hint: "Needs a second look on the shelves", tone: "bg-amber-50 text-amber-900 border-amber-300" },
  maker: { label: "To maker", hint: "Goes on the return-to-maker pallet", tone: "bg-violet-50 text-violet-900 border-violet-300" },
  dispose: { label: "Dispose", hint: "Not resellable", tone: "bg-rose-50 text-rose-900 border-rose-300" },
};

export const REASONS: Record<Reason, string> = {
  "changed-mind": "Changed mind",
  "wrong-size": "Wrong size",
  defective: "Defective",
  "wrong-item": "Sent wrong item",
};

const blank: Checks = { tags: null, packaging: null, damage: null };
const ok: Checks = { tags: "ok", packaging: "ok", damage: "ok" };

/** Fictional demo data: shops, people and products are made up. */
export function seed(): State {
  let n = 0;
  const it = (productId: string, reason: Reason, extra: Partial<Item> = {}): Item =>
    ({ id: `i${++n}`, productId, reason, state: "expected", checks: { ...blank }, ...extra });
  const got = (productId: string, reason: Reason, checks: Checks, tote: Tote, extra: Partial<Item> = {}) =>
    it(productId, reason, { state: "received", checks: { ...checks }, tote, ...extra });
  const day = 864e5;
  const ago = (days: number, h = 10) => new Date(Math.floor(Date.now() / day) * day - days * day + h * 36e5).toISOString();
  let back = 0;
  const person = (id: string, rma: string, shop: string, customer: string, city: string, items: Item[], extra: Partial<Case> = {}): Case => ({
    id, rma, shop, customer, city, items, opened: ago([1, 1, 2, 3, 3, 5, 6, 8, 9, 12][back++ % 10], 9 + (back % 7)),
    email: `${customer.split(" ")[0].toLowerCase()}@example.com`,
    order: `#${rma.slice(4)}-W`, ...extra,
  });
  const F = "Fernhill Outfitters", K = "Kettle & Pine Home";

  const s: State = {
    v: 1,
    log: [],
    products: [
      { id: "p1", sku: "HM-LOS-01", name: "Linen overshirt", maker: "Holloway Mills", price: 68, icon: "shirt", hue: 205 },
      { id: "p2", sku: "HM-MSX-03", name: "Merino socks, 3 pack", maker: "Holloway Mills", price: 24, icon: "socks", hue: 150 },
      { id: "p3", sku: "OF-TR2-42", name: "Trail runner II", maker: "Ostrava Footwear", price: 129, icon: "shoe", hue: 15 },
      { id: "p4", sku: "BG-CWK-01", name: "Canvas weekender", maker: "Brackwater Goods", price: 95, icon: "bag", hue: 40 },
      { id: "p5", sku: "KR-POV-01", name: "Stoneware pour-over", maker: "Kiln Row Ceramics", price: 42, icon: "cup", hue: 25 },
      { id: "p6", sku: "BG-WRJ-M", name: "Waxed rain jacket", maker: "Brackwater Goods", price: 159, icon: "coat", hue: 95 },
      { id: "p7", sku: "AL-WTH-01", name: "Wool throw", maker: "Ashby Loom", price: 88, icon: "throw", hue: 330 },
      { id: "p8", sku: "LC-HDL-01", name: "Hinged desk lamp", maker: "Lumen & Co", price: 74, icon: "lamp", hue: 55 },
    ],
    cases: [
      person("c1", "RMA-24081", F, "Amara Okafor", "Leeds", [it("p1", "wrong-size"), it("p2", "changed-mind")]),
      person("c2", "RMA-24082", F, "Theo Lindqvist", "Bristol", [it("p3", "defective")]),
      person("c3", "RMA-24083", K, "Priya Raman", "Glasgow", [it("p5", "defective"), it("p7", "changed-mind")]),
      person("c4", "RMA-24084", K, "Jonah Weller", "Norwich", [it("p8", "changed-mind")]),
      person("c4b", "RMA-24085", K, "Pia Rasmussen", "Glasgow", [it("p4", "wrong-size")]),
      person("c5", "RMA-24079", F, "Sofia Marchetti", "York", [
        got("p6", "changed-mind", { ...ok, damage: "issue" }, "hold", { note: "Tear near left pocket" }),
      ]),
      person("c9", "RMA-24078", F, "Nadia Haddad", "Hull", [
        got("p6", "wrong-size", { tags: "issue", packaging: "ok", damage: "issue" }, "hold", { note: "Wax scuffed on sleeve" }),
        got("p2", "wrong-size", ok, "restock"),
      ]),
      person("c6", "RMA-24077", F, "Ewan Baird", "Cardiff", [got("p1", "changed-mind", ok, "restock"), it("p2", "changed-mind", { state: "missing" })]),
      person("c7", "RMA-24075", K, "Hana Sato", "Bath", [
        got("p5", "changed-mind", { ...ok, packaging: "issue" }, "refurb"),
        got("p8", "defective", ok, "maker", { note: "Hinge spring snapped" }),
      ]),
      person("c8", "RMA-24072", F, "Luis Ortega", "Exeter", [got("p3", "wrong-size", ok, "restock")], {
        settlement: { kind: "refund", total: 124.05, adjustment: 0, at: "2026-12-02T10:14:00.000Z" },
      }),
    ],
    shipments: [],
    parcels: [
      { id: "k1", caseId: "c1", sender: "Amara Okafor, Leeds", label: "RMA-24081", stage: "dock", opened: false },
      { id: "k2", caseId: "c2", sender: "Theo Lindqvist, Bristol", label: "RMA-24082", stage: "dock", opened: false },
      { id: "k3", caseId: null, sender: "P. Raman, Glasgow G12", label: "No return slip", stage: "dock", opened: false },
      { id: "k5", caseId: "c5", sender: "Sofia Marchetti, York", label: "RMA-24079", stage: "done", opened: true },
      { id: "k9", caseId: "c9", sender: "Nadia Haddad, Hull", label: "RMA-24078", stage: "done", opened: true },
      { id: "k6", caseId: "c6", sender: "Ewan Baird, Cardiff", label: "RMA-24077", stage: "done", opened: true },
      { id: "k7", caseId: "c7", sender: "Hana Sato, Bath", label: "RMA-24075", stage: "done", opened: true },
      { id: "k8", caseId: "c8", sender: "Luis Ortega, Exeter", label: "RMA-24072", stage: "done", opened: true },
    ],
  };
  // What went out originally: one sealed shipment per returned order (the packing record).
  s.shipments = s.cases.map((c, i) => {
    const lines = c.items.map((it) => it.productId);
    return {
      id: `s${i + 1}`, order: c.order, shop: c.shop, customer: c.customer, city: c.city, lines, packed: [...lines],
      sealedAt: ago(20 + i, 15), tracking: `TRK${(48213 + i * 37).toString().padStart(6, "0")}`, by: "packing@demo",
    };
  });
  const open = (id: string, order: string, shop: string, customer: string, city: string, lines: string[]): Shipment =>
    ({ id, order, shop, customer, city, lines, packed: [] });
  s.shipments.push(
    open("o1", "#24101-W", F, "Maya Chen", "Leeds", ["p1", "p4"]),
    open("o2", "#24102-W", K, "Omar Farouk", "Hove", ["p5", "p7", "p8"]),
    open("o3", "#24103-W", F, "Ines Duarte", "Brighton", ["p3"]),
  );
  return s;
}

/** Fill fields added after v1 so older saves and imports keep working. */
export function normalize(s: State): State {
  s.shipments ??= [];
  for (const c of s.cases) c.opened ??= s.log.at(-1)?.at ?? new Date().toISOString();
  for (const p of s.products) p.sku ??= p.id.toUpperCase();
  return s;
}

/** Light shape check for imported JSON (trust boundary). */
export function isState(x: unknown): x is State {
  const s = x as State;
  return !!s && s.v === 1 && [s.products, s.cases, s.parcels, s.log].every(Array.isArray)
    && (s.shipments === undefined || Array.isArray(s.shipments))
    && s.cases.every((c) => typeof c.id === "string" && Array.isArray(c.items));
}
