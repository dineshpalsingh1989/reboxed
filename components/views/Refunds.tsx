"use client";
import { motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { customerMessage } from "@/lib/messages";
import type { Case, Kind } from "@/lib/model";
import { POLICY, blocker, money, quote } from "@/lib/settle";
import { caseOf, newId, productOf, useStore } from "@/lib/store";
import { Btn, Card, Empty, Heading, Money, ToteChip } from "../ui";

const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "refund", label: "Refund", hint: "Back to original payment" },
  { id: "credit", label: "Store credit", hint: `+${POLICY.creditBonus * 100}% bonus` },
  { id: "exchange", label: "Exchange", hint: "Value toward another item" },
];

// Sample code only; not valid anywhere.
const sampleCode = () => "SC-" + Array.from({ length: 2 }, () => Math.random().toString(36).slice(2, 6).toUpperCase()).join("-");

export function Refunds() {
  const { s } = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const groups = {
    Ready: s.cases.filter((c) => !blocker(c)),
    Waiting: s.cases.filter((c) => !c.settlement && blocker(c)),
    Settled: s.cases.filter((c) => c.settlement),
  };
  const current = caseOf(s, sel) ?? groups.Ready[0] ?? groups.Settled[0];

  return (
    <>
      <Heading title="Refunds" sub="What the example policy owes, and how the customer gets it back." />
      <div className="grid gap-5 lg:grid-cols-[240px_1fr] xl:grid-cols-[240px_1fr_280px]">
        <nav aria-label="Cases" className="grid content-start gap-5">
          {Object.entries(groups).map(([name, list]) => (
            <div key={name}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink/50">{name} · {list.length}</p>
              <ul className="grid gap-1">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSel(c.id)}
                      aria-current={current?.id === c.id ? "true" : undefined}
                      className={`w-full rounded-xl px-3 py-2 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                        current?.id === c.id ? "bg-white shadow-sm ring-1 ring-ink/10" : "hover:bg-white/60"
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold">{c.rma}</span> <span>{c.customer}</span>
                      {name === "Waiting" && <span className="block text-xs text-amber-800">{blocker(c)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {current ? <Settle key={current.id} c={current} /> : <Empty title="No cases yet" />}
        {current && <Receipt c={current} />}
      </div>
    </>
  );
}

function Settle({ c }: { c: Case }) {
  const { s, commit, say } = useStore();
  const st = c.settlement;
  const [kind, setKind] = useState<Kind>(st?.kind ?? "refund");
  const [adj, setAdj] = useState(st ? String(st.adjustment || "") : "");
  const [why, setWhy] = useState(st?.adjustReason ?? "");
  const [swap, setSwap] = useState(st?.exchangeFor ?? c.items[0].productId);
  const [copied, setCopied] = useState(false);

  const adjustment = Number(adj) || 0;
  const q = quote(c, s.products, kind, adjustment);
  const blocked = blocker(c);
  const locked = !!st;
  const needsWhy = adjustment !== 0 && !why.trim();
  const swapPrice = productOf(s, swap).price;
  const message = customerMessage(c, s.products);

  const record = () => commit(`${c.rma} settled as ${KINDS.find((k) => k.id === kind)!.label.toLowerCase()}`, (d) => {
    d.cases.find((x) => x.id === c.id)!.settlement = {
      kind, total: q.total, adjustment, adjustReason: why.trim() || undefined,
      exchangeFor: kind === "exchange" ? swap : undefined,
      code: kind === "credit" ? sampleCode() : undefined,
      at: new Date().toISOString(),
    };
    // An exchange sends something back out: queue the replacement at the packing station.
    if (kind === "exchange") {
      d.shipments.unshift({ id: newId("o"), order: `${c.order}-X`, shop: c.shop, customer: c.customer, city: c.city, lines: [swap], packed: [], forCaseId: c.id });
    }
  });

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-semibold text-teal-800">{c.rma}</p>
          <h2 className="font-display text-3xl font-semibold uppercase">{c.customer}</h2>
          <p className="text-sm text-ink/60">{c.shop} · Order {c.order} · {c.email}</p>
        </div>
        {blocked && blocked !== "Settled" && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">{blocked}</span>}
        {st && <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">Settled {new Date(st.at).toLocaleDateString("en-GB")}</span>}
      </div>

      <table className="w-full text-sm">
        <caption className="sr-only">Policy breakdown</caption>
        <tbody className="divide-y divide-ink/10">
          {q.lines.map((l) => {
            const item = c.items.find((i) => i.id === l.itemId)!;
            return (
              <tr key={l.itemId}>
                <td className="py-2 pr-2">
                  <p className="font-semibold">{l.name}</p>
                  <p className="text-xs text-ink/60">{l.note}</p>
                </td>
                <td className="py-2">{item.tote && <ToteChip tote={item.tote} />}</td>
                <td className="py-2 text-right text-ink/50 line-through decoration-ink/30">{l.owed !== l.price && money(l.price)}</td>
                <td className="py-2 text-right font-semibold"><Money v={l.owed} /></td>
              </tr>
            );
          })}
          {q.fee > 0 && <tr><td className="py-2" colSpan={3}>Return shipping fee</td><td className="py-2 text-right">−{money(q.fee)}</td></tr>}
          {q.bonus > 0 && <tr><td className="py-2" colSpan={3}>Store credit bonus</td><td className="py-2 text-right text-emerald-800">+<Money v={q.bonus} /></td></tr>}
          {adjustment !== 0 && <tr><td className="py-2" colSpan={3}>Manual adjustment</td><td className="py-2 text-right">{adjustment > 0 ? "+" : ""}{money(adjustment)}</td></tr>}
        </tbody>
      </table>

      <fieldset disabled={locked || !!blocked} className="mt-5 grid gap-4 disabled:opacity-70">
        <div role="radiogroup" aria-label="Outcome" className="grid gap-2 sm:grid-cols-3">
          {KINDS.map((k) => (
            <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)}
              className={`rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-teal-700 ${kind === k.id ? "border-teal-800 bg-teal-50 ring-1 ring-teal-800" : "border-ink/15 hover:border-ink/40"}`}>
              <p className="text-sm font-semibold">{k.label}</p>
              <p className="text-xs text-ink/60">{k.hint}</p>
            </button>
          ))}
        </div>

        {kind === "exchange" && (
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Replacement item</span>
            <select value={swap} onChange={(e) => setSwap(e.target.value)} className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2">
              {s.products.map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.price)}</option>)}
            </select>
            <span className="mt-1 block text-xs text-ink/60">
              {swapPrice > q.total ? `Customer pays ${money(swapPrice - q.total)} more` : `Leftover ${money(q.total - swapPrice)} goes back as a refund`}
            </span>
          </label>
        )}

        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Adjustment (£)</span>
            <input inputMode="decimal" value={adj} onChange={(e) => setAdj(e.target.value)} placeholder="0.00"
              className="w-full rounded-lg border border-ink/15 px-3 py-2 outline-none focus:border-teal-700" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Reason {adjustment !== 0 && <span className="text-rose-700">(required)</span>}</span>
            <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. goodwill for slow courier"
              aria-invalid={needsWhy} className="w-full rounded-lg border border-ink/15 px-3 py-2 outline-none focus:border-teal-700" />
          </label>
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">{locked ? "Recorded" : "Owed"}</p>
          <Money v={st ? st.total : q.total} className="font-display text-4xl font-bold" />
          {st?.code && <p className="font-mono text-sm">Code {st.code} <span className="text-xs text-ink/50">(sample)</span></p>}
        </div>
        {!locked && (
          <Btn tone="primary" disabled={!!blocked || needsWhy || Number.isNaN(Number(adj))} onClick={record}>
            Record {KINDS.find((k) => k.id === kind)!.label.toLowerCase()}
          </Btn>
        )}
      </div>

      {locked && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Customer message</p>
            <Btn onClick={async () => {
              try { await navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 1500); }
              catch { say("Clipboard blocked. Select the text and copy it."); }
            }}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}</Btn>
          </div>
          <pre className="whitespace-pre-wrap rounded-xl bg-paper p-4 font-sans text-sm">{message}</pre>
          <p className="mt-1 text-xs text-ink/50">Prepared for copying. Nothing is sent from here.</p>
        </div>
      )}
    </Card>
  );
}

/** Receipt printer: the slip feeds out of the slot when a case is settled. */
function Receipt({ c }: { c: Case }) {
  const { s } = useStore();
  const st = c.settlement;
  const fresh = !!st && Date.now() - Date.parse(st.at) < 5000;
  const q = st ? quote(c, s.products, st.kind, st.adjustment) : null;
  const title = { refund: "REFUND", credit: "STORE CREDIT", exchange: "EXCHANGE" };
  const row = (a: string, b: string, strong = false) => (
    <div className={`flex justify-between gap-2 ${strong ? "font-bold" : ""}`}><span>{a}</span><span>{b}</span></div>
  );
  return (
    <div className="self-start lg:col-start-2 xl:sticky xl:top-24 xl:col-start-auto">
      <div className="relative z-10 rounded-xl bg-ink p-2.5 text-white shadow-lg">
        <div className="flex items-center justify-between px-1 text-xs">
          <span className="font-semibold">Receipt printer</span>
          <span className={`size-2 rounded-full ${st ? "bg-emerald-400" : "bg-white/30"}`} />
        </div>
        <div className="mx-3 mt-2 h-2 rounded-full bg-black shadow-[inset_0_1px_2px_#000]" />
      </div>
      <div className="mx-5 -mt-2 overflow-hidden pb-3">
        {st && q ? (
          <motion.div
            key={st.at}
            initial={fresh ? { y: "-100%" } : false}
            animate={{ y: 0 }}
            transition={{ duration: 1.8, ease: [0.45, 0, 0.25, 1] }}
            className="receipt bg-[#fffdf8] px-4 pt-6 pb-8 font-mono text-[11px] leading-relaxed text-ink shadow-md"
          >
            <p className="text-center text-xs font-bold uppercase">{c.shop}</p>
            <p className="mb-3 text-center text-[10px] tracking-widest text-ink/60">{title[st.kind]}</p>
            {row("Return", c.rma)}
            {row("Order", c.order)}
            {row("Customer", c.customer)}
            {row("Date", new Date(st.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))}
            <div className="my-2 border-t border-dashed border-ink/30" />
            {q.lines.map((l) => <div key={l.itemId}>{row(l.name, money(l.owed))}</div>)}
            {q.fee > 0 && row("Return fee", `−${money(q.fee)}`)}
            {q.bonus > 0 && row("Credit bonus", `+${money(q.bonus)}`)}
            {st.adjustment !== 0 && row("Adjustment", money(st.adjustment))}
            <div className="my-2 border-t border-dashed border-ink/30" />
            <div className="flex items-baseline justify-between"><span className="font-bold">TOTAL</span><span className="font-display text-2xl font-bold">{money(st.total)}</span></div>
            {st.code && (
              <div className="mt-3 rounded border-2 border-dashed border-ink/40 py-2 text-center">
                <p className="text-[9px] tracking-widest text-ink/50">CODE (SAMPLE)</p>
                <p className="text-base font-bold tracking-wider">{st.code}</p>
              </div>
            )}
            {st.kind === "exchange" && st.exchangeFor && row("Replacement", productOf(s, st.exchangeFor).name)}
            <div className="barcode mx-auto mt-4 h-6 w-3/4" />
            <p className="mt-1 text-center text-[9px] text-ink/50">Demo receipt · not a real transaction</p>
          </motion.div>
        ) : (
          <p className="rounded-b-lg bg-white/60 px-4 py-6 text-center text-xs text-ink/50">Nothing printed for {c.rma} yet.</p>
        )}
      </div>
    </div>
  );
}
