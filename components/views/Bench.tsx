"use client";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { Camera, Check, PackageCheck, PackageOpen, PackageX, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CHECKS, REASONS, TOTES, type Case, type Item, type Parcel, type State, type Tote } from "@/lib/model";
import { line, suggestTote } from "@/lib/settle";
import { caseOf, productOf, useStore } from "@/lib/store";
import { Box } from "../Box";
import { Photo, shrinkPhoto } from "../media";
import { Btn, Empty, Money, Swatch } from "../ui";
import type { View } from "../App";

const findItem = (d: State, caseId: string, itemId: string) => d.cases.find((c) => c.id === caseId)!.items.find((i) => i.id === itemId)!;

export const TOTE_ORDER: Tote[] = ["restock", "refurb", "hold", "maker", "dispose"];
export const TOTE_PAINT: Record<Tote, { front: string; back: string; ring: string; letter: string }> = {
  restock: { front: "#22a05a", back: "#17703f", ring: "border-emerald-500", letter: "R" },
  refurb: { front: "#3b7ff0", back: "#2154b8", ring: "border-sky-500", letter: "F" },
  hold: { front: "#f07a2e", back: "#b5501a", ring: "border-amber-500", letter: "H" },
  maker: { front: "#8a5cf0", back: "#5e36b8", ring: "border-violet-500", letter: "M" },
  dispose: { front: "#e0445f", back: "#a82a40", ring: "border-rose-400", letter: "D" },
};

export function Bench({ go }: { go: (v: View) => void }) {
  const { s } = useStore();
  const queue = s.parcels.filter((p) => p.stage === "bench");
  const [pick, setPick] = useState<string | null>(null);
  const parcel = queue.find((p) => p.id === pick) ?? queue[0];
  const c = caseOf(s, parcel?.caseId ?? null);

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_240px]">
      <div className="min-w-0">
        {queue.length > 1 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink/50">Queue</span>
            {queue.map((p) => (
              <button key={p.id} type="button" onClick={(e) => { setPick(p.id); e.currentTarget.blur(); }} aria-pressed={p.id === parcel?.id}
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold focus-visible:outline-2 focus-visible:outline-teal-700 ${p.id === parcel?.id ? "bg-ink text-white" : "bg-white hover:bg-ink/5"}`}>
                {p.label}
              </button>
            ))}
          </div>
        )}
        {parcel && c ? (
          <ParcelDesk key={parcel.id} parcel={parcel} c={c} />
        ) : (
          <div className="bench-grid grid min-h-[460px] place-items-center rounded-2xl p-8">
            <Empty title="Bench is empty">
              <p>Scan a parcel at the dock to bring it here.</p>
              <Btn className="mt-3" onClick={() => go("inbound")}>Go to Inbound</Btn>
            </Empty>
          </div>
        )}
      </div>
      <Totes />
    </div>
  );
}

function ParcelDesk({ parcel, c }: { parcel: Parcel; c: Case }) {
  const { s, commit } = useStore();
  const [stage, setStage] = useState<"closed" | "opening" | "open">(parcel.opened ? "open" : "closed");
  const [dealt, setDealt] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Undo of "Parcel opened" closes the box again.
  useEffect(() => { if (!parcel.opened && stage === "open") setStage("closed"); }, [parcel.opened, stage]);

  const openIt = () => {
    if (stage !== "closed") return;
    setStage("opening");
    timer.current = setTimeout(() => {
      commit(`Parcel opened · ${c.items.length} items listed`, (d) => { d.parcels.find((p) => p.id === parcel.id)!.opened = true; });
      setDealt(true);
      setStage("open");
    }, 1250);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target as HTMLElement).closest("input, textarea, select, button")) openIt();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const decided = c.items.filter((i) => i.tote || i.state === "missing").length;
  const inBox = c.items.filter((i) => i.state !== "missing").length;
  const price = (i: Item) => productOf(s, i.productId).price;
  const owed = c.items.filter((i) => i.state === "received" && i.tote && i.tote !== "hold").reduce((a, i) => a + line(i, productOf(s, i.productId)).owed, 0);
  const held = c.items.filter((i) => i.tote === "hold").reduce((a, i) => a + price(i), 0);
  const expected = c.items.filter((i) => i.state === "missing").reduce((a, i) => a + price(i), 0);
  const done = decided === c.items.length;

  const close = () => commit(`${c.rma} inspected`, (d) => { d.parcels.find((p) => p.id === parcel.id)!.stage = "done"; });
  const back = () => commit("Parcel sent back to the dock", (d) => { d.parcels.find((p) => p.id === parcel.id)!.stage = "dock"; });

  return (
    <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 px-4 py-3">
        <span className="rounded-md bg-ink/5 px-2 py-1 font-mono text-xs font-semibold">{c.rma}</span>
        <div className="leading-tight">
          <p className="font-semibold">{c.customer}</p>
          <p className="text-xs text-ink/60">Order {c.order}, {c.city} · {c.shop}</p>
        </div>
        <span className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ${done ? "bg-emerald-100 text-emerald-900" : "bg-ink text-white"}`}>
          {done ? "Ready to settle" : stage === "open" ? "Inspecting" : "On the bench"}
        </span>
      </div>

      <SentRecord c={c} />

      <LayoutGroup>
        {stage !== "open" ? (
          <div className="bench-grid flex min-h-[540px] flex-col items-center justify-center overflow-hidden px-4 py-10">
            <motion.div layoutId={`box-${parcel.id}`} className="my-24 w-[min(360px,64vw)]" transition={{ type: "spring", stiffness: 120, damping: 20 }}>
              <Box open={stage === "opening"} rma={c.rma} name={`From ${c.customer}, ${c.city}`} />
            </motion.div>
            <Btn tone="primary" onClick={openIt} disabled={stage === "opening"} className="px-4 py-2 text-base">
              <PackageOpen size={18} /> Open parcel <kbd className="ml-1 rounded bg-white/15 px-1.5 font-mono text-[11px]">Enter</kbd>
            </Btn>
            <p className="mt-2 text-xs text-ink/60">{c.items.length} item{c.items.length > 1 ? "s" : ""} listed on the return form</p>
          </div>
        ) : (
          <div className="bench-grid px-4 pb-5">
            <div className="flex items-center gap-2">
              <motion.div layoutId={`box-${parcel.id}`} className="mx-12 my-14 w-36 shrink-0" transition={{ type: "spring", stiffness: 120, damping: 20 }}>
                <Box open rma={c.rma} />
              </motion.div>
              <motion.div initial={dealt ? { opacity: 0, x: -10 } : false} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>
                <p className="font-display text-5xl font-bold tabular-nums">{inBox} <span className="text-ink/30">/ {c.items.length}</span></p>
                <p className="text-sm text-ink/60">in the box · {decided} decided</p>
              </motion.div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {c.items.map((item, n) => (
                <motion.div
                  key={item.id}
                  initial={dealt ? { opacity: 0, x: -140 + n * -30, y: -170, rotate: -14 + n * 6, scale: 0.55 } : false}
                  animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 150, damping: 19, delay: 0.12 + n * 0.1 }}
                >
                  <ItemCard c={c} item={item} letter={String.fromCharCode(65 + n)} />
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </LayoutGroup>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-ink/10 px-4 py-3">
        <Stat label="Received"><span className="tabular-nums">{c.items.filter((i) => i.state === "received").length} of {c.items.length}</span></Stat>
        <Stat label="Owed now"><Money v={owed} className="text-emerald-800" /></Stat>
        <Stat label="Held"><Money v={held} /></Stat>
        <Stat label="Still expected"><Money v={expected} className="text-amber-700" /></Stat>
        <div className="ml-auto flex gap-2">
          <Btn tone="ghost" onClick={back}>Back to dock</Btn>
          <Btn tone="primary" disabled={!done} onClick={close}>Close parcel</Btn>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="leading-tight">
      <p className="text-[11px] text-ink/50">{label}</p>
      <p className="text-lg font-semibold">{children}</p>
    </div>
  );
}

function ItemCard({ c, item, letter }: { c: Case; item: Item; letter: string }) {
  const { s, commit, say, photo } = useStore();
  const p = productOf(s, item.productId);
  const edit = (text: string, fn: (i: Item) => void) => commit(text, (d) => fn(findItem(d, c.id, item.id)));
  const suggested = suggestTote(item.checks, item.reason);

  if (item.state === "missing") {
    return (
      <div className="flex h-full flex-col rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50/40 p-4">
        <div className="flex justify-between text-sm"><Letter>{letter}</Letter><span className="text-ink/50">£{p.price}</span></div>
        <div className="my-3 grid place-items-center opacity-50"><Swatch p={p} size={72} /></div>
        <p className="font-semibold">{p.name}</p>
        <p className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">● Not in the box</p>
        <p className="mt-2 text-sm text-ink/60">Listed on the return form. It may come in its own parcel, or not at all. Settle it from Shelves.</p>
        <Btn className="mt-auto" onClick={() => edit(`${p.name} is in the box after all`, (i) => { i.state = "expected"; })}>It&apos;s here after all</Btn>
      </div>
    );
  }

  const pick = (t: Tote) => edit(`${p.name} → ${TOTES[t].label}`, (i) => { i.tote = t; i.state = "received"; });

  return (
    <div className={`flex h-full flex-col rounded-2xl border-2 bg-white p-4 shadow-sm transition-colors ${item.tote ? TOTE_PAINT[item.tote].ring : "border-ink/10"}`}>
      <div className="flex items-center justify-between">
        <Letter>{letter}</Letter>
        <span className="text-sm font-semibold">£{p.price}</span>
      </div>

      <div className="relative my-2 grid h-24 place-items-center rounded-xl bg-paper/60">
        {item.photo ? (
          <>
            <Photo src={item.photo} alt={`Photo of returned ${p.name}`} className="h-full w-full rounded-xl object-cover" />
            <button type="button" aria-label="Remove photo" onClick={() => edit("Photo removed", (i) => { i.photo = undefined; })}
              className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-ink/80 text-white"><X size={13} /></button>
          </>
        ) : (
          <Swatch p={p} size={64} />
        )}
        <label className="absolute bottom-1.5 left-1.5 grid size-8 cursor-pointer place-items-center rounded-full bg-white shadow-sm hover:bg-paper focus-within:outline-2 focus-within:outline-teal-700" title="Attach photo">
          <Camera size={15} />
          <input type="file" accept="image/*" capture="environment" className="sr-only" aria-label={`Attach photo of ${p.name}`} onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (!f.type.startsWith("image/")) return say("That isn't an image.");
            try { const ref = await photo(await shrinkPhoto(f)); edit("Photo attached", (i) => { i.photo = ref; }); }
            catch { say("Couldn't read that image."); }
          }} />
        </label>
        <AnimatePresence>
          {item.tote && (
            <motion.span key={item.tote} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 18 }}
              className="absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-full text-white" style={{ background: TOTE_PAINT[item.tote].front }}>
              <Check size={15} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold">{p.name}</p>
        <span className="font-mono text-[10px] text-ink/40">{p.id.toUpperCase()}</span>
      </div>
      <p className="text-xs text-ink/60">{p.maker} · {REASONS[item.reason]}</p>

      <div className="mt-3 grid gap-1.5">
        {CHECKS.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-2 text-sm">
            <span className="text-ink/75">{label}</span>
            <div className="flex gap-1" role="group" aria-label={label}>
              {(["ok", "issue"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={item.checks[key] === v} aria-label={`${label}: ${v === "ok" ? "yes" : "no"}`}
                  onClick={() => edit(`${label}: ${v === "ok" ? "yes" : "no"}`, (i) => { i.checks[key] = i.checks[key] === v ? null : v; })}
                  className={`grid size-7 place-items-center rounded-md border transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    item.checks[key] === v ? (v === "ok" ? "border-emerald-700 bg-emerald-700 text-white" : "border-rose-700 bg-rose-700 text-white") : "border-ink/15 hover:bg-ink/5"
                  }`}>
                  {v === "ok" ? <Check size={14} /> : <X size={14} />}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <input
        key={item.note ?? ""}
        defaultValue={item.note}
        placeholder="What you see"
        aria-label={`Note for ${p.name}`}
        onBlur={(e) => { const v = e.target.value.trim(); if (v !== (item.note ?? "")) edit("Note saved", (i) => { i.note = v || undefined; }); }}
        className="mt-3 w-full rounded-lg border border-ink/15 px-3 py-1.5 text-sm outline-none focus:border-teal-700"
      />

      <p className="mt-3 flex min-h-5 items-center gap-1.5 text-xs text-ink/70">
        <Sparkles size={13} />
        {suggested ? <>Suggests <b style={{ color: TOTE_PAINT[suggested].back }}>{TOTES[suggested].label}</b></> : "Answer the checks for a suggestion"}
      </p>
      <div className="mt-1.5 grid grid-cols-5 gap-1" role="group" aria-label="Choose tote">
        {TOTE_ORDER.map((t) => (
          <button key={t} type="button" aria-pressed={item.tote === t} onClick={() => pick(t)} title={TOTES[t].hint}
            className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
              item.tote === t ? "text-white" : suggested === t ? "bg-ink/5 ring-2 ring-inset ring-ink/20" : "hover:bg-ink/5"
            }`}
            style={item.tote === t ? { background: TOTE_PAINT[t].front } : undefined}>
            <span className="grid size-5 place-items-center rounded text-[11px] text-white" style={{ background: item.tote === t ? "rgb(255 255 255 / .25)" : TOTE_PAINT[t].front }}>{TOTE_PAINT[t].letter}</span>
            {TOTES[t].label}
          </button>
        ))}
      </div>

      <button type="button" onClick={() => edit(`${p.name} marked not in the box`, (i) => { i.state = "missing"; i.tote = undefined; })}
        className="mt-3 inline-flex items-center gap-1 self-start text-xs font-semibold text-rose-800 hover:underline">
        <PackageX size={13} /> Not in the box
      </button>
    </div>
  );
}

function Letter({ children }: { children: React.ReactNode }) {
  return <span className="grid size-6 place-items-center rounded-full bg-ink/5 text-xs font-bold">{children}</span>;
}

/** Tote bins: items drop in and the count pops. */
function Totes() {
  const { s } = useStore();
  const all = s.cases.flatMap((c) => c.items).filter((i) => i.tote && i.state === "received" && !i.shipped);
  return (
    <aside aria-label="Totes" className="grid content-start gap-5">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-xl font-semibold uppercase">Totes</p>
        <p className="text-xs text-ink/50">{all.length} sorted</p>
      </div>
      {TOTE_ORDER.map((t) => {
        const list = all.filter((i) => i.tote === t);
        const paint = TOTE_PAINT[t];
        return (
          <div key={t} className="relative h-[84px]">
            <div className="absolute inset-x-3 top-1 h-10 rounded-t-xl" style={{ background: paint.back }} />
            <div className="absolute inset-x-6 top-0 flex h-10 items-end gap-1 overflow-hidden px-1">
              <AnimatePresence initial={false}>
                {list.slice(-5).map((i) => (
                  <motion.div key={i.id} layout initial={{ y: -50, opacity: 0, rotate: -20 }} animate={{ y: 8, opacity: 1, rotate: 0 }} exit={{ y: -30, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16 }}>
                    <Swatch p={productOf(s, i.productId)} size={30} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex h-[54px] items-center px-4 pt-2"
              style={{ background: `linear-gradient(${paint.front}, ${paint.back})`, clipPath: "polygon(0 16%, 100% 16%, 96% 100%, 4% 100%)", borderRadius: 10 }}>
              <div className="flex w-full items-center gap-2 rounded-lg bg-white/95 px-2 py-1 text-sm">
                <span className="grid size-5 place-items-center rounded text-[11px] font-bold text-white" style={{ background: paint.front }}>{paint.letter}</span>
                <span className="font-semibold">{TOTES[t].label}</span>
                <motion.span key={list.length} initial={{ scale: 1.8, color: paint.front }} animate={{ scale: 1, color: "#1f1c17" }}
                  transition={{ type: "spring", stiffness: 300, damping: 14 }} className="ml-auto font-display text-xl font-bold tabular-nums">
                  {list.length}
                </motion.span>
              </div>
            </div>
          </div>
        );
      })}
    </aside>
  );
}

/** The packing record for this order: what we sealed in the box, compared with what came back. */
function SentRecord({ c }: { c: Case }) {
  const { s } = useStore();
  const sh = s.shipments.find((x) => x.order === c.order && x.sealedAt && !x.forCaseId);
  if (!sh) return null;
  const disputed = c.items.filter((i) => i.state === "missing" && sh.packed.includes(i.productId));
  return (
    <div className={`flex flex-wrap items-center gap-3 border-b px-4 py-2.5 text-sm ${disputed.length ? "border-rose-200 bg-rose-50" : "border-ink/10 bg-paper/50"}`}>
      <PackageCheck size={18} className={disputed.length ? "text-rose-700" : "text-emerald-700"} />
      <span className="font-semibold">What we sent</span>
      <span className="text-xs text-ink/60">sealed {new Date(sh.sealedAt!).toLocaleDateString("en-GB")}{sh.by && ` by ${sh.by}`} · {sh.tracking}</span>
      <ul className="flex flex-wrap gap-1.5">
        {sh.packed.map((id, n) => {
          const back = c.items.find((i) => i.productId === id);
          const tone = !back ? "bg-ink/5 text-ink/60" : back.state === "missing" ? "bg-rose-600 text-white" : back.state === "received" ? "bg-emerald-100 text-emerald-900" : "bg-white text-ink ring-1 ring-ink/15";
          return <li key={id + n} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{productOf(s, id).name}{back?.state === "received" && " ✓"}</li>;
        })}
      </ul>
      {sh.photo && <Photo src={sh.photo} alt={`Contents of ${sh.order} when it was packed`} className="ml-auto h-10 w-14 rounded object-cover" />}
      {disputed.length > 0 && (
        <p className="w-full text-xs font-semibold text-rose-800">
          {disputed.map((i) => productOf(s, i.productId).name).join(", ")} {disputed.length > 1 ? "were" : "was"} packed and sealed on our side, but {disputed.length > 1 ? "aren't" : "isn't"} in the return.{sh.photo ? " Packing photo on record." : ""}
        </p>
      )}
    </div>
  );
}
