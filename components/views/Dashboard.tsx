"use client";
import { Table2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { REASONS, TOTES, type Reason, type Tote } from "@/lib/model";
import { blocker } from "@/lib/settle";
import { productOf, useStore } from "@/lib/store";
import { Card, Heading, Money } from "../ui";
import { TOTE_ORDER, TOTE_PAINT } from "./Bench";

const SERIES = "#0f766e"; // single-series hue (teal, matches the app's primary)

type Row = { key: string; label: string; value: number; color?: string; note?: string };

export function Dashboard() {
  const { s } = useStore();
  const items = s.cases.flatMap((c) => c.items.map((i) => ({ c, i })));
  const settled = s.cases.filter((c) => c.settlement);
  const day = 864e5;
  const today = Math.floor(Date.now() / day);

  const perDay: Row[] = Array.from({ length: 14 }, (_, k) => {
    const d = today - 13 + k;
    const date = new Date(d * day);
    return {
      key: String(d),
      label: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      value: s.cases.filter((c) => Math.floor(Date.parse(c.opened) / day) === d).length,
    };
  });
  const reasons: Row[] = (Object.keys(REASONS) as Reason[])
    .map((r) => ({ key: r, label: REASONS[r], value: items.filter((x) => x.i.reason === r).length }))
    .sort((a, b) => b.value - a.value);
  const byProduct = new Map<string, number>();
  for (const x of items) byProduct.set(x.i.productId, (byProduct.get(x.i.productId) ?? 0) + 1);
  const products: Row[] = [...byProduct].sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([id, n]) => { const p = productOf(s, id); return { key: id, label: p.name, value: n, note: p.maker }; });
  const totes: Row[] = TOTE_ORDER.map((t: Tote) => ({ key: t, label: TOTES[t].label, value: items.filter((x) => x.i.tote === t && x.i.state === "received").length, color: TOTE_PAINT[t].front }));

  const open = s.cases.filter((c) => !c.settlement).length;
  const waitingInspect = items.filter((x) => x.i.state === "expected").length;
  const refunded = settled.reduce((a, c) => a + c.settlement!.total, 0);
  const onHold = items.filter((x) => x.i.tote === "hold").reduce((a, x) => a + productOf(s, x.i.productId).price, 0);
  const ready = s.cases.filter((c) => !blocker(c)).length;

  return (
    <>
      <Heading title="Dashboard" sub="How returns are flowing through the desk." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label="Open returns" value={<span className="tabular-nums">{open}</span>} />
        <Tile label="Items to inspect" value={<span className="tabular-nums">{waitingInspect}</span>} />
        <Tile label="Ready to settle" value={<span className="tabular-nums">{ready}</span>} />
        <Tile label="Value on hold" value={<Money v={onHold} />} />
        <Tile label="Paid back so far" value={<Money v={refunded} />} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ChartCard title="Returns opened, last 14 days" rows={perDay} unit="returns">
          <Columns rows={perDay} />
        </ChartCard>
        <ChartCard title="Why customers return" rows={reasons} unit="items">
          <Bars rows={reasons} />
        </ChartCard>
        <ChartCard title="Most returned products" rows={products} unit="items">
          <Bars rows={products} />
        </ChartCard>
        <ChartCard title="Where inspected items went" rows={totes} unit="items">
          <Bars rows={totes} />
        </ChartCard>
      </div>
    </>
  );
}

function Tile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-ink/60">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
    </Card>
  );
}

/** Chart with a table view, so no value depends on hover or color. */
function ChartCard({ title, rows, unit, children }: { title: string; rows: Row[]; unit: string; children: ReactNode }) {
  const [table, setTable] = useState(false);
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" aria-pressed={table} onClick={() => setTable(!table)}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-teal-700 ${table ? "bg-ink text-white" : "text-ink/60 hover:bg-ink/5"}`}>
          <Table2 size={14} /> Table
        </button>
      </div>
      {table ? (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-ink/50"><th className="py-1 font-medium"> </th><th className="py-1 text-right font-medium">{unit}</th></tr></thead>
          <tbody className="divide-y divide-ink/10">
            {rows.map((r) => <tr key={r.key}><td className="py-1.5">{r.label}{r.note && <span className="text-ink/50"> · {r.note}</span>}</td><td className="py-1.5 text-right tabular-nums">{r.value}</td></tr>)}
          </tbody>
        </table>
      ) : children}
    </Card>
  );
}

/** Horizontal bars with direct labels; color only where it names a tote. */
function Bars({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="grid gap-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3 text-sm" title={`${r.label}: ${r.value}`}>
          <span className="truncate">{r.label}{r.note && <span className="block truncate text-[11px] text-ink/50">{r.note}</span>}</span>
          <span className="h-3 rounded-r-[4px] bg-ink/[.04]">
            <span className="block h-full origin-left rounded-r-[4px] transition-[width] duration-500" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? SERIES }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Columns over time with a hover/focus tooltip; bars sit on a shared baseline. */
function Columns({ rows }: { rows: Row[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const ticks = [0, Math.ceil(max / 2), max];
  return (
    <div className="relative">
      <div className="relative ml-6 h-40 border-b border-ink/30">
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-ink/[.07]" style={{ bottom: `${(t / max) * 100}%` }}>
            <span className="absolute -left-6 -translate-y-1/2 text-[10px] text-ink/50 tabular-nums">{t}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {rows.map((r, i) => (
            <button key={r.key} type="button" aria-label={`${r.label}: ${r.value} returns`}
              onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
              className="group flex h-full flex-1 items-end focus-visible:outline-2 focus-visible:outline-teal-700">
              <span className="block w-full rounded-t-[4px] transition-opacity" style={{ height: `${(r.value / max) * 100}%`, minHeight: r.value ? 3 : 0, background: SERIES, opacity: hover === null || hover === i ? 1 : 0.45 }} />
            </button>
          ))}
        </div>
        {hover !== null && (
          <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow"
            style={{ left: `${((hover + 0.5) / rows.length) * 100}%` }}>
            <b className="tabular-nums">{rows[hover].value}</b> returns · {rows[hover].label}
          </div>
        )}
      </div>
      <div className="ml-6 mt-1 flex justify-between text-[10px] text-ink/50">
        <span>{rows[0].label}</span><span>{rows[Math.floor(rows.length / 2)].label}</span><span>{rows[rows.length - 1].label}</span>
      </div>
    </div>
  );
}
