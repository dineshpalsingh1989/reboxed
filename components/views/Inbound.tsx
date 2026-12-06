"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Check, ScanLine, Search, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { caseOf, newId, productOf, useStore } from "@/lib/store";
import { Scanner } from "../media";
import { Box } from "../Box";
import { Btn, Card, Empty } from "../ui";
import type { View } from "../App";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type ScanResult = { id: string; ok: boolean; title: string; sub: string };

export function Inbound({ go }: { go: (v: View) => void }) {
  const { s, commit, say } = useStore();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [shift, setShift] = useState<{ id: string; x: number } | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const busy = useRef(false);
  const [camera, setCamera] = useState(false);
  const [unknown, setUnknown] = useState<string | null>(null);
  const scanner = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());

  const dock = s.parcels.filter((p) => p.stage === "dock");
  const bench = s.parcels.filter((p) => p.stage === "bench");
  const next = dock[0];
  const selected = dock.find((p) => p.id === sel) ?? null;
  const needle = q.trim().toLowerCase().replace(/\s+/g, "");
  const hits = needle.length >= 2 ? s.cases.filter((c) => c.rma.toLowerCase().includes(needle)).slice(0, 5) : [];
  const parcelFor = (caseId: string) => s.parcels.find((p) => p.caseId === caseId);
  const unmatched = s.cases.filter((c) => !parcelFor(c.id) && !c.settlement && c.items.every((i) => i.state === "expected"));

  /** Slide a parcel under the scanner, read it, then send it on to the bench. */
  const scan = async (id: string) => {
    if (busy.current) return;
    busy.current = true;
    const p = s.parcels.find((x) => x.id === id)!;
    const c = caseOf(s, p.caseId);
    const el = els.current.get(id)?.getBoundingClientRect();
    const sc = scanner.current?.getBoundingClientRect();
    setResult(null);
    setShift({ id, x: el && sc ? sc.left + sc.width / 2 - (el.left + el.width / 2) : 0 });
    await sleep(750);
    const r: ScanResult = c
      ? { id, ok: true, title: c.rma, sub: `${c.customer}, ${c.items.length} item${c.items.length > 1 ? "s" : ""}` }
      : { id, ok: false, title: "No number", sub: `From ${p.sender}` };
    setResult(r);
    await sleep(700);
    if (c) {
      commit(`${c.rma} on the bench`, (d) => { d.parcels.find((x) => x.id === id)!.stage = "bench"; });
      setSel(null);
      await sleep(600);
    } else {
      setSel(id);
      say("No return number. Match it to its sender below.");
    }
    setShift(null);
    busy.current = false;
    await sleep(1400);
    setResult((cur) => (cur === r ? null : cur));
  };

  /** A real label was scanned: find its return (by return number or original tracking number). */
  const onLabel = (raw: string) => {
    setCamera(false);
    setUnknown(null);
    const code = raw.trim().toUpperCase();
    const viaTracking = s.shipments.find((x) => x.tracking?.toUpperCase() === code && !x.forCaseId);
    const c = s.cases.find((x) => x.rma.toUpperCase() === code) ?? (viaTracking && s.cases.find((x) => x.order === viaTracking.order && !x.settlement));
    if (!c) return setUnknown(raw.trim());
    const p = parcelFor(c.id);
    if (p?.stage === "dock") return scan(p.id);
    if (p) return say(`${c.rma} is already ${p.stage === "bench" ? "on the bench" : "inspected"}.`);
    commit(`${c.rma} arrived, on the bench`, (d) => {
      d.parcels.push({ id: newId("k"), caseId: c.id, sender: `${c.customer}, ${c.city}`, label: c.rma, stage: "bench", opened: false });
    });
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="font-display text-4xl font-bold uppercase tracking-wide">Dock door 1</h1>
          <p className="text-sm text-ink/60">{dock.length} parcel{dock.length === 1 ? "" : "s"} waiting on the conveyor</p>
        </div>
        <label className="flex w-full items-center gap-2 rounded-xl border border-ink/15 bg-white px-3 py-2 sm:w-64">
          <Search size={16} className="text-ink/50" />
          <span className="sr-only">Find by return number</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Return number, e.g. 24081" className="w-full bg-transparent text-sm outline-none" />
        </label>
        <Btn className="px-4 py-2" onClick={() => setCamera(true)}><Camera size={17} /> Scan a label</Btn>
        <Btn tone="primary" className="px-4 py-2" disabled={!next || !!shift} onClick={() => next && scan(next.id)}>
          <ScanLine size={17} /> Scan next {next && <span className="font-mono text-xs text-white/70">{next.label === "No return slip" ? "no slip" : next.label}</span>}
        </Btn>
      </div>

      {unknown && (
        <Card className="mb-4 flex flex-wrap items-center gap-3 border-orange-300 p-4">
          <TriangleAlert className="text-orange-600" />
          <p className="flex-1 text-sm">No open return matches <span className="font-mono font-semibold">{unknown}</span>.</p>
          <Btn onClick={() => { commit("Unnumbered parcel logged on the dock", (d) => { d.parcels.push({ id: newId("k"), caseId: null, sender: unknown, label: "No return slip", stage: "dock", opened: false }); }); setUnknown(null); }}>
            Log as unnumbered parcel
          </Btn>
          <Btn tone="ghost" onClick={() => setUnknown(null)}>Dismiss</Btn>
        </Card>
      )}

      {hits.length > 0 && (
        <Card className="mb-4 divide-y divide-ink/10">
          {hits.map((c) => {
            const p = parcelFor(c.id);
            const status = c.settlement ? "Settled" : !p ? "Not arrived" : p.stage === "dock" ? "On the dock" : p.stage === "bench" ? "On the bench" : "Inspected";
            return (
              <div key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="font-mono text-sm font-semibold">{c.rma}</span>
                <span className="text-sm">{c.customer}, {c.city}</span>
                <span className="ml-auto rounded-full bg-ink/5 px-2 py-0.5 text-xs font-semibold">{status}</span>
                {p?.stage === "dock" && <Btn onClick={() => { setQ(""); scan(p.id); }}>Scan it</Btn>}
              </div>
            );
          })}
        </Card>
      )}

      {/* Conveyor */}
      <div className="relative mt-16">
      <div className="relative -mx-4 overflow-hidden border-y-[6px] border-[#55504a] bg-[#26231f] sm:mx-0 sm:rounded-xl">
        <div className="belt-ribs absolute inset-0 opacity-90" aria-hidden />
        <div className="relative flex h-[120px] items-center justify-end gap-3 pr-[130px] pl-4 sm:h-[150px] sm:gap-4 sm:pr-[230px]">
          <AnimatePresence initial={false} mode="popLayout">
            {[...dock].reverse().map((p) => {
              const moving = shift?.id === p.id;
              return (
                <motion.button
                  key={p.id}
                  ref={(el: HTMLButtonElement | null) => { if (el) els.current.set(p.id, el); else els.current.delete(p.id); }}
                  layout
                  type="button"
                  onClick={() => setSel(p.id)}
                  aria-label={`Parcel ${p.label}${p.caseId ? "" : ", no return number"}`}
                  aria-pressed={sel === p.id}
                  initial={{ x: -200, opacity: 0 }}
                  animate={{ x: moving ? shift.x : 0, opacity: 1 }}
                  exit={{ x: (shift?.id === p.id ? shift.x : 0) + 340, opacity: 0, transition: { duration: 0.7, ease: "easeIn" } }}
                  transition={{ x: { duration: moving ? 0.75 : 0.5, ease: "easeInOut" }, layout: { type: "spring", stiffness: 140, damping: 20 } }}
                  className={`relative w-[104px] shrink-0 rounded-sm sm:w-[150px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-kraft ${moving ? "z-[5]" : ""} ${sel === p.id ? "outline-2 outline-offset-4 outline-kraft" : ""}`}
                >
                  <Box rma={p.caseId ? p.label : "NO NUMBER"} name={p.sender} warn={!p.caseId} />
                </motion.button>
              );
            })}
          </AnimatePresence>
          {dock.length === 0 && <p className="absolute inset-0 grid place-items-center pr-[130px] text-sm text-white/60 sm:pr-[230px]">The dock is clear.</p>}
        </div>
      </div>

        {/* Scanner gantry */}
        <div ref={scanner} className="absolute top-1/2 right-[24px] z-10 h-[140px] w-[84px] -translate-y-1/2 sm:right-[90px] sm:h-[176px] sm:w-[104px]">
          <div aria-hidden className={`relative h-full overflow-hidden rounded-xl border-2 shadow-xl backdrop-blur-[1px] transition-colors duration-300 ${
            result?.id && shift ? (result.ok ? "border-emerald-500 bg-emerald-600/35" : "border-orange-400 bg-orange-500/35") : "border-[#4a4540] bg-[#1b1916]/55"
          }`}>
            <p className="bg-[#3a3631] py-0.5 text-center text-[10px] font-bold tracking-[0.2em] text-white/70">SCAN</p>
            <motion.div
              className={`absolute top-6 bottom-6 w-[3px] rounded-full shadow-[0_0_12px_3px] ${result?.ok === false && shift ? "bg-orange-400 shadow-orange-400/70" : result && shift ? "bg-emerald-400 shadow-emerald-400/70" : "bg-red-500 shadow-red-500/70"}`}
              animate={{ left: ["14%", "82%", "14%"] }}
              transition={{ duration: shift ? 0.7 : 2.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <span className={`absolute bottom-2 left-1/2 size-2 -translate-x-1/2 rounded-full ${shift ? "animate-pulse bg-amber-400" : "bg-emerald-400"}`} />
          </div>
          <AnimatePresence>
            {result && (
              <motion.div
                key={result.id + result.ok}
                initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
                className="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-white shadow-lg"
                role="status"
              >
                <span className={`grid size-6 place-items-center rounded-full ${result.ok ? "bg-emerald-500" : "bg-orange-500"}`}>
                  {result.ok ? <Check size={14} strokeWidth={3} /> : <TriangleAlert size={13} />}
                </span>
                <span className="leading-tight">
                  <span className="block font-mono text-xs font-semibold">{result.title}</span>
                  <span className="block text-[11px] text-white/70">{result.sub}</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs text-ink/50"><span>From the dock door</span><span>To the bench →</span></div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div>
          {!selected ? (
            <Empty title="Pick a parcel">Click a parcel on the belt to see its case, or press Scan next.</Empty>
          ) : selected.caseId ? (
            <SelectedCase caseId={selected.caseId} sender={selected.sender} onScan={() => scan(selected.id)} disabled={!!shift} />
          ) : (
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-700">No return number</p>
              <h2 className="font-display text-2xl font-semibold uppercase">Match this parcel to its sender</h2>
              <p className="mb-4 text-sm text-ink/60">Label reads <span className="font-mono text-ink">{selected.sender}</span>. Pick the open return it belongs to.</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {unmatched.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-xl border border-ink/10 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{c.customer}, {c.city}</p>
                      <p className="truncate text-xs text-ink/60">{c.rma} · {c.items.map((i) => productOf(s, i.productId).name).join(", ")}</p>
                    </div>
                    <Btn onClick={() => commit(`Parcel matched to ${c.rma}`, (d) => {
                      const p = d.parcels.find((x) => x.id === selected.id)!;
                      p.caseId = c.id;
                      p.label = c.rma;
                    })}>Match</Btn>
                  </li>
                ))}
                {unmatched.length === 0 && <li className="text-sm text-ink/60">No open returns are waiting for a parcel.</li>}
              </ul>
            </Card>
          )}
        </div>

        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="font-semibold">On the bench <span className="text-ink/40">{bench.length}</span></p>
            <Btn onClick={() => go("bench")} disabled={!bench.length}>Open the bench</Btn>
          </div>
          <ul className="grid gap-1">
            <AnimatePresence initial={false}>
              {bench.map((p) => {
                const c = caseOf(s, p.caseId);
                return (
                  <motion.li key={p.id} layout initial={{ opacity: 0, x: 20, backgroundColor: "#d1fae5" }} animate={{ opacity: 1, x: 0, backgroundColor: "#ffffff00" }} exit={{ opacity: 0 }}
                    transition={{ backgroundColor: { duration: 1.6 } }} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                    <div className="kraft h-6 w-9 rounded-[2px]" />
                    <div className="text-sm leading-tight">
                      <p><span className="font-mono text-xs font-semibold">{p.label}</span> {c?.customer}</p>
                      <p className="text-xs text-ink/50">{c?.items.length} item{c && c.items.length > 1 ? "s" : ""}</p>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
            {bench.length === 0 && <li className="text-sm text-ink/50">Nothing waiting.</li>}
          </ul>
        </Card>
      </div>
      <InboundScanner open={camera} onResult={onLabel} onClose={() => setCamera(false)} />
    </>
  );
}

export function InboundScanner(props: { open: boolean; onResult: (t: string) => void; onClose: () => void }) {
  return <Scanner {...props} title="Scan a return label" hint="Or type a return number, e.g. RMA-24083" />;
}

function SelectedCase({ caseId, sender, onScan, disabled }: { caseId: string; sender: string; onScan: () => void; disabled: boolean }) {
  const { s } = useStore();
  const c = caseOf(s, caseId);
  if (!c) return <Empty title="Unknown case" />;
  return (
    <Card className="flex flex-wrap items-center gap-5 p-5">
      <div className="min-w-0 flex-1">
        <p className="font-mono text-sm font-semibold text-teal-800">{c.rma}</p>
        <h2 className="font-display text-2xl font-semibold uppercase">{c.customer}</h2>
        <p className="text-sm text-ink/60">From {sender} · {c.shop} · Order {c.order}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {c.items.map((i) => <li key={i.id} className="rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold">{productOf(s, i.productId).name}</li>)}
        </ul>
      </div>
      <Btn tone="primary" onClick={onScan} disabled={disabled}>Scan to bench <ArrowRight size={16} /></Btn>
    </Card>
  );
}
