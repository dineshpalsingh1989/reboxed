"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Truck } from "lucide-react";
import { TOTES, type Case, type Item, type Tote } from "@/lib/model";
import { productOf, useStore } from "@/lib/store";
import { Btn, Card, Empty, Heading, Money, Swatch } from "../ui";

type Row = { c: Case; i: Item };

export function Shelves() {
  const { s, commit } = useStore();
  const rows: Row[] = s.cases.flatMap((c) => c.items.map((i) => ({ c, i })));
  const edit = (r: Row, text: string, fn: (i: Item) => void) =>
    commit(text, (d) => fn(d.cases.find((x) => x.id === r.c.id)!.items.find((x) => x.id === r.i.id)!));

  const held = group(rows.filter((r) => r.i.tote === "hold"), (r) => r.i.productId);
  const pallets = group(rows.filter((r) => r.i.tote === "maker" && !r.i.shipped && r.i.state === "received"), (r) => productOf(s, r.i.productId).maker);
  const missing = rows.filter((r) => r.i.state === "missing");

  return (
    <>
      <Heading title="Shelves" sub="Held items get a second look. Defects build up on return-to-maker pallets." />

      <section aria-labelledby="held" className="mb-8">
        <h2 id="held" className="mb-3 font-display text-2xl font-semibold uppercase">On hold</h2>
        {held.length === 0 && <Empty title="Nothing on hold" />}
        <div className="grid gap-4 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {held.map(([productId, list]) => {
              const p = productOf(s, productId);
              return (
                <motion.div key={productId} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
                  <Card className="p-4">
                    <div className="mb-3 flex items-center gap-3">
                      <Swatch p={p} />
                      <div>
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-xs text-ink/60">{p.maker} · {list.length} held</p>
                      </div>
                    </div>
                    <ul className="grid gap-2">
                      {list.map((r) => (
                        <li key={r.i.id} className="rounded-xl bg-paper/70 p-3">
                          <div className="flex gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {r.i.photo && <img src={r.i.photo} alt={`Photo of ${p.name}`} className="size-12 rounded-lg object-cover" />}
                            <div className="min-w-0 flex-1 text-sm">
                              <p className="font-mono text-xs font-semibold">{r.c.rma} · {r.c.customer}</p>
                              <p className="text-ink/70">{r.i.note || "No note"}</p>
                              <p className="text-xs text-ink/50">
                                {(["tags", "packaging", "damage"] as const).filter((k) => r.i.checks[k] === "issue").join(", ") || "no issues"} flagged
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(["restock", "refurb", "maker", "dispose"] as Tote[]).map((t) => (
                              <button key={t} type="button" onClick={() => edit(r, `${p.name} → ${TOTES[t].label}`, (i) => { i.tote = t; })}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold hover:brightness-95 focus-visible:outline-2 focus-visible:outline-teal-700 ${TOTES[t].tone}`}>
                                {TOTES[t].label}
                              </button>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </section>

      <section aria-labelledby="pallets" className="mb-8">
        <h2 id="pallets" className="mb-3 font-display text-2xl font-semibold uppercase">Return-to-maker pallets</h2>
        {pallets.length === 0 && <Empty title="No open pallets">Items sent to the maker tote collect here.</Empty>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pallets.map(([maker, list]) => (
            <Card key={maker} className="p-4">
              <p className="font-display text-xl font-semibold uppercase">{maker}</p>
              <div className="my-3 flex flex-wrap gap-1.5 rounded-xl bg-[repeating-linear-gradient(0deg,#c8a575_0_6px,#b08b5a_6px_8px)] p-2">
                {list.map((r) => <Swatch key={r.i.id} p={productOf(s, r.i.productId)} size={36} />)}
              </div>
              <p className="text-sm text-ink/70">{list.length} item{list.length > 1 ? "s" : ""} · <Money v={list.reduce((a, r) => a + productOf(s, r.i.productId).price, 0)} /> at retail</p>
              <Btn className="mt-3 w-full" onClick={() => commit(`Pallet for ${maker} sealed`, (d) => {
                const at = new Date().toISOString();
                for (const r of list) d.cases.find((x) => x.id === r.c.id)!.items.find((x) => x.id === r.i.id)!.shipped = at;
              })}><Truck size={16} /> Seal &amp; ship pallet</Btn>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="missing">
        <h2 id="missing" className="mb-3 font-display text-2xl font-semibold uppercase">Missing items</h2>
        {missing.length === 0 && <Empty title="Nothing missing" />}
        <div className="grid gap-2">
          {missing.map((r) => {
            const p = productOf(s, r.i.productId);
            return (
              <Card key={r.i.id} className="flex flex-wrap items-center gap-3 p-3">
                <Swatch p={p} size={36} />
                <div className="flex-1 text-sm">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-xs text-ink/60">{r.c.rma} · {r.c.customer}</p>
                </div>
                <Btn onClick={() => edit(r, `${p.name} found, held for a look`, (i) => { i.state = "received"; i.tote = "hold"; })}>Found</Btn>
                <Btn tone="danger" onClick={() => edit(r, `${p.name} marked lost`, (i) => { i.state = "lost"; })}>Lost</Btn>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}

function group<T>(list: T[], key: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return [...m];
}
