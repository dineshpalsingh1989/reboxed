"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, PackageCheck, Printer, ScanLine, Undo2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Product, Shipment } from "@/lib/model";
import { leftToPack } from "@/lib/settle";
import { caseOf, productOf, useStore } from "@/lib/store";
import { Box } from "../Box";
import { Barcode, Photo, Scanner, shrinkPhoto } from "../media";
import { Btn, Card, Empty, Heading, Swatch } from "../ui";


export function Packing() {
  const { s } = useStore();
  const open = s.shipments.filter((x) => !x.sealedAt);
  const sent = s.shipments.filter((x) => x.sealedAt).sort((a, b) => b.sealedAt!.localeCompare(a.sealedAt!)).slice(0, 6);
  const [sel, setSel] = useState<string | null>(null);
  const current = s.shipments.find((x) => x.id === sel) ?? open[0] ?? null;
  // Pin the shown order, so sealing it plays out here instead of jumping to the next one.
  useEffect(() => { if (!sel && open[0]) setSel(open[0].id); }, [sel, open]);
  const nextOpen = open.find((x) => x.id !== current?.id);

  return (
    <>
      <Heading title="Packing" sub="Scan every item into the box, photograph it, seal it. If it comes back, the bench shows what went out." />
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Orders" className="grid content-start gap-5">
          <List title="To pack" list={open} current={current} onPick={setSel} />
          <List title="Recently sealed" list={sent} current={current} onPick={setSel} />
        </nav>
        {current ? <Station key={current.id} sh={current} onNext={nextOpen ? () => setSel(nextOpen.id) : undefined} /> : <Empty title="Nothing to pack">New orders and exchange replacements show up here.</Empty>}
      </div>
    </>
  );
}

function List({ title, list, current, onPick }: { title: string; list: Shipment[]; current: Shipment | null; onPick: (id: string) => void }) {
  const { s } = useStore();
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink/50">{title} · {list.length}</p>
      <ul className="grid gap-1">
        {list.map((x) => (
          <li key={x.id}>
            <button type="button" onClick={() => onPick(x.id)} aria-current={current?.id === x.id ? "true" : undefined}
              className={`w-full rounded-xl px-3 py-2 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-teal-700 ${current?.id === x.id ? "bg-white shadow-sm ring-1 ring-ink/10" : "hover:bg-white/60"}`}>
              <span className="font-mono text-xs font-semibold">{x.order}</span> <span>{x.customer}</span>
              <span className="block text-xs text-ink/50">
                {x.sealedAt ? `Sealed · ${x.tracking}` : `${x.packed.length} of ${x.lines.length} packed`}
                {x.forCaseId && <> · exchange for {caseOf(s, x.forCaseId)?.rma}</>}
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 text-sm text-ink/40">None</li>}
      </ul>
    </div>
  );
}

function Station({ sh, onNext }: { sh: Shipment; onNext?: () => void }) {
  const { s, commit, say, photo } = useStore();
  const [scanning, setScanning] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const left = leftToPack(sh);
  const sealed = !!sh.sealedAt;
  const ready = left.length === 0 && sh.lines.length > 0;
  const edit = (text: string, fn: (x: Shipment) => void) => commit(text, (d) => fn(d.shipments.find((x) => x.id === sh.id)!));

  useEffect(() => { if (!wrong) return; const t = setTimeout(() => setWrong(null), 2200); return () => clearTimeout(t); }, [wrong]);

  const pack = (p: Product) => {
    if (sealed) return;
    if (!left.includes(p.id)) {
      setWrong(sh.lines.includes(p.id) ? `${p.name} is already packed` : `${p.name} isn't on this order`);
      navigator.vibrate?.([80, 60, 80]);
      return;
    }
    edit(`${p.name} packed`, (x) => { x.packed.push(p.id); });
  };

  const onCode = (code: string) => {
    setScanning(false);
    const c = code.trim().toLowerCase();
    const p = s.products.find((x) => x.sku.toLowerCase() === c || x.id.toLowerCase() === c);
    if (!p) return setWrong(`No product with code ${code}`);
    pack(p);
  };

  const seal = () => edit(`${sh.order} sealed`, (x) => {
    x.sealedAt = new Date().toISOString();
    x.tracking = `TRK${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}`;
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 px-4 py-3">
        <span className="rounded-md bg-ink/5 px-2 py-1 font-mono text-xs font-semibold">{sh.order}</span>
        <div className="leading-tight">
          <p className="font-semibold">{sh.customer}</p>
          <p className="text-xs text-ink/60">{sh.city} · {sh.shop}{sh.forCaseId && <> · replacement for {caseOf(s, sh.forCaseId)?.rma}</>}</p>
        </div>
        <span className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ${sealed ? "bg-emerald-100 text-emerald-900" : "bg-ink text-white"}`}>
          {sealed ? "Sealed" : `${sh.packed.length} of ${sh.lines.length} packed`}
        </span>
      </div>

      <div className="grid gap-5 p-4 md:grid-cols-[1fr_1fr]">
        <div className="bench-grid relative grid min-h-[300px] place-items-center overflow-hidden rounded-xl px-4 py-16">
          <motion.div className="w-[min(320px,80%)]" animate={sealed ? { y: [0, -6, 0] } : {}} transition={{ delay: 1.1, duration: 0.4 }}>
            <Box open={!sealed} tag="SHIP TO" rma={sealed ? sh.tracking : undefined} name={`${sh.customer}, ${sh.city}`}>
              <AnimatePresence>
                {sh.packed.map((id, i) => (
                  <motion.div key={`${id}-${i}`} initial={{ y: -120, scale: 1.4, opacity: 0, rotate: -20 }} animate={{ y: 0, scale: 1, opacity: 1, rotate: (i % 2 ? 6 : -6) }}
                    exit={{ y: -80, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
                    <Swatch p={productOf(s, id)} size={44} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </Box>
          </motion.div>
          <AnimatePresence>
            {wrong && (
              <motion.p role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, x: [0, -8, 8, -5, 5, 0] }} exit={{ opacity: 0 }}
                className="absolute bottom-3 rounded-lg bg-rose-700 px-3 py-1.5 text-sm font-semibold text-white shadow">{wrong}</motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="flex flex-col">
          <ul className="grid gap-2">
            {sh.lines.map((id, i) => {
              const p = productOf(s, id);
              const done = sh.lines.slice(0, i + 1).filter((x) => x === id).length <= sh.packed.filter((x) => x === id).length;
              return (
                <li key={`${id}-${i}`} className={`flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${done ? "border-emerald-300 bg-emerald-50/60" : "border-ink/10"}`}>
                  <Swatch p={p} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{p.name}</p>
                    <div className="flex items-center gap-2">
                      <Barcode value={p.sku} className="h-6 w-36" />
                      <span className="font-mono text-[11px] text-ink/50">{p.sku}</span>
                    </div>
                  </div>
                  {done ? (
                    <span className="flex items-center gap-1">
                      <span className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white"><Check size={15} strokeWidth={3} /></span>
                      {!sealed && <Btn tone="ghost" aria-label={`Take ${p.name} out`} title="Take out" onClick={() => edit(`${p.name} taken out`, (x) => { x.packed.splice(x.packed.lastIndexOf(id), 1); })}><Undo2 size={15} /></Btn>}
                    </span>
                  ) : (
                    !sealed && <Btn onClick={() => pack(p)}>Pack</Btn>
                  )}
                </li>
              );
            })}
          </ul>

          {!sealed && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Btn tone="primary" onClick={() => setScanning(true)}><ScanLine size={16} /> Scan item</Btn>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 py-1.5 text-sm font-semibold hover:border-ink/40 focus-within:outline-2 focus-within:outline-teal-700">
                <Camera size={16} /> {sh.photo ? "Retake photo" : "Photo of contents"}
                <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f?.type.startsWith("image/")) return;
                  try { const ref = await photo(await shrinkPhoto(f)); edit("Packing photo saved", (x) => { x.photo = ref; }); }
                  catch { say("Couldn't save that photo."); }
                }} />
              </label>
            </div>
          )}
          {sh.photo && (
            <div className="relative mt-3 w-fit">
              <Photo src={sh.photo} alt={`Contents of ${sh.order} before sealing`} className="h-24 w-32 rounded-lg object-cover" />
              {!sealed && <button type="button" aria-label="Remove photo" onClick={() => edit("Packing photo removed", (x) => { x.photo = undefined; })}
                className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-ink text-white"><X size={12} /></button>}
            </div>
          )}

          <div className="mt-auto pt-4">
            {sealed ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-paper p-3">
                <PackageCheck className="text-emerald-700" />
                <div className="text-sm">
                  <p className="font-semibold">Sealed {new Date(sh.sealedAt!).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{sh.by && ` by ${sh.by}`}</p>
                  <p className="font-mono text-xs">{sh.tracking}</p>
                </div>
                <Btn className="ml-auto" onClick={() => window.print()}><Printer size={16} /> Print label</Btn>
                {onNext && <Btn tone="primary" onClick={onNext}>Next order</Btn>}
              </div>
            ) : (
              <>
                <Btn tone="primary" className="w-full py-2.5" disabled={!ready} onClick={seal}><PackageCheck size={17} /> Seal box</Btn>
                {!ready && <p className="mt-1 text-center text-xs text-ink/50">{left.length} item{left.length === 1 ? "" : "s"} left to pack{!sh.photo && " · a photo is recommended"}</p>}
              </>
            )}
          </div>
        </div>
      </div>

      {sealed && (
        <div className="print-label hidden">
          <p style={{ fontSize: 12 }}>{sh.shop}</p>
          <p style={{ fontSize: 28, fontWeight: 700 }}>{sh.customer}</p>
          <p style={{ fontSize: 18 }}>{sh.city}</p>
          <p style={{ fontSize: 12, marginTop: 8 }}>Order {sh.order}</p>
          <Barcode value={sh.tracking!} height={80} className="mt-2 block h-20 w-full" />
          <p style={{ fontFamily: "monospace", fontSize: 16 }}>{sh.tracking}</p>
        </div>
      )}

      <Scanner open={scanning} title="Scan an item" hint="Or type a SKU, e.g. HM-LOS-01" onResult={onCode} onClose={() => setScanning(false)} />
    </div>
  );
}
