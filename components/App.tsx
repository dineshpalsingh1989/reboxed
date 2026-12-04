"use client";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Archive, Download, PackageOpen, Receipt, RotateCcw, Truck, Undo2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isState } from "@/lib/model";
import { blocker } from "@/lib/settle";
import { StoreProvider, useStore } from "@/lib/store";
import { Btn } from "./ui";
import { Bench } from "./views/Bench";
import { Inbound } from "./views/Inbound";
import { Refunds } from "./views/Refunds";
import { Shelves } from "./views/Shelves";

const VIEWS = [
  { id: "inbound", label: "Inbound", icon: Truck },
  { id: "bench", label: "Bench", icon: PackageOpen },
  { id: "shelves", label: "Shelves", icon: Archive },
  { id: "refunds", label: "Refunds", icon: Receipt },
] as const;
export type View = (typeof VIEWS)[number]["id"];

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <Desk />
      </StoreProvider>
    </MotionConfig>
  );
}

function Desk() {
  const { s, undo, canUndo, load, reset, toast, say } = useStore();
  const [view, setView] = useState<View>("inbound");
  const file = useRef<HTMLInputElement>(null);

  const counts: Record<View, number> = {
    inbound: s.parcels.filter((p) => p.stage === "dock").length,
    bench: s.parcels.filter((p) => p.stage === "bench").length,
    shelves: s.cases.flatMap((c) => c.items).filter((i) => i.tote === "hold" || i.state === "missing").length,
    refunds: s.cases.filter((c) => !blocker(c)).length,
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const v = VIEWS[Number(e.key) - 1];
      if (v) setView(v.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "reboxed-returns.json" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data: unknown = JSON.parse(await f.text());
      if (isState(data)) load(data);
      else say("That file isn't a Reboxed export.");
    } catch { say("Couldn't read that file as JSON."); }
  };

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-2 flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-ink font-display text-xl font-bold text-kraft">R</span>
            <div className="leading-tight">
              <p className="font-display text-xl font-bold uppercase tracking-wide">Reboxed</p>
              <p className="text-[11px] text-ink/50">Returns desk · demo data</p>
            </div>
          </div>

          <nav aria-label="Views" className="order-3 flex w-full gap-1 overflow-x-auto rounded-xl bg-ink/5 p-1 sm:order-none sm:w-auto">
            {VIEWS.map((v, i) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                aria-current={view === v.id ? "page" : undefined}
                title={`${v.label} (${i + 1})`}
                className="relative flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold
                  focus-visible:outline-2 focus-visible:outline-teal-700 sm:flex-none"
              >
                {view === v.id && <motion.span layoutId="tab" className="absolute inset-0 rounded-lg bg-white shadow-sm" />}
                <v.icon size={16} className="relative" />
                <span className="relative">{v.label}</span>
                {counts[v.id] > 0 && (
                  <span className="relative rounded-full bg-ink px-1.5 text-[11px] text-white tabular-nums">{counts[v.id]}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex gap-1">
            <Btn tone="ghost" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)"><Undo2 size={16} /><span className="hidden md:inline">Undo</span></Btn>
            <Btn tone="ghost" onClick={exportJson} title="Export JSON"><Download size={16} /><span className="hidden md:inline">Export</span></Btn>
            <Btn tone="ghost" onClick={() => file.current?.click()} title="Import JSON"><Upload size={16} /><span className="hidden md:inline">Import</span></Btn>
            <Btn tone="ghost" title="Restore demo data" onClick={() => confirm("Replace everything with the demo data? Export first if you want to keep it.") && reset()}>
              <RotateCcw size={16} />
            </Btn>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <AnimatePresence mode="wait">
          <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            {view === "inbound" && <Inbound go={setView} />}
            {view === "bench" && <Bench go={setView} />}
            {view === "shelves" && <Shelves />}
            {view === "refunds" && <Refunds />}
          </motion.div>
        </AnimatePresence>
        <p className="mt-10 text-center text-xs text-ink/40">Keys 1–4 switch views · Ctrl+Z undoes · Everything stays in this browser</p>
      </main>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
              className="pointer-events-auto flex items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white shadow-lg"
            >
              {toast.text}
              {canUndo && toast.text !== "Undone" && (
                <button type="button" onClick={undo} className="font-semibold text-kraft underline-offset-2 hover:underline">Undo</button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
