"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { REASONS, isState, seed, type Icon, type Reason } from "@/lib/model";
import { newId, useStore } from "@/lib/store";
import { Btn } from "./ui";

const ICONS: Icon[] = ["shirt", "socks", "shoe", "bag", "cup", "coat", "throw", "lamp"];
const input = "w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700";

/** Data entry for real use: products, returns, outgoing orders, plus import/export. */
export function DataMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<"return" | "order" | "product" | "file">("return");
  const tabs = [["return", "New return"], ["order", "New order"], ["product", "Product"], ["file", "Import / export"]] as const;
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex justify-end bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside role="dialog" aria-modal aria-label="Data" className="flex h-full w-full max-w-md flex-col bg-paper shadow-2xl"
            initial={{ x: 60 }} animate={{ x: 0 }} exit={{ x: 60 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
              <p className="font-display text-2xl font-bold uppercase">Data</p>
              <Btn tone="ghost" aria-label="Close" onClick={onClose}><X size={18} /></Btn>
            </div>
            <div className="flex gap-1 overflow-x-auto px-4 pt-3" role="tablist">
              {tabs.map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === id ? "bg-ink text-white" : "hover:bg-ink/5"}`}>{label}</button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {tab === "return" && <NewReturn done={onClose} />}
              {tab === "order" && <NewOrder done={onClose} />}
              {tab === "product" && <NewProduct />}
              {tab === "file" && <Files done={onClose} />}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1 text-sm"><span className="font-semibold">{label}</span>{children}</label>;
}

function useShops() {
  const { s } = useStore();
  return [...new Set([...s.cases.map((c) => c.shop), ...s.shipments.map((x) => x.shop)])];
}

function NewReturn({ done }: { done: () => void }) {
  const { s, commit } = useStore();
  const shops = useShops();
  const [picked, setPicked] = useState<Record<string, Reason | undefined>>({});
  const [err, setErr] = useState<string | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const rma = f.rma.trim().toUpperCase();
    const lines = Object.entries(picked).filter(([, r]) => r) as [string, Reason][];
    if (!rma || !f.customer.trim() || !f.order.trim()) return setErr("Return number, customer and order are required.");
    if (s.cases.some((c) => c.rma === rma)) return setErr(`${rma} already exists.`);
    if (!lines.length) return setErr("Pick at least one item.");
    commit(`Return ${rma} created`, (d) => {
      d.cases.unshift({
        id: newId("c"), rma, shop: f.shop.trim() || "My shop", customer: f.customer.trim(), email: f.email.trim(), city: f.city.trim(),
        order: f.order.trim(), opened: new Date().toISOString(),
        items: lines.map(([productId, reason]) => ({ id: newId("i"), productId, reason, state: "expected", checks: { tags: null, packaging: null, damage: null } })),
      });
    });
    done();
  };
  if (!s.products.length) return <p className="text-sm text-ink/60">Add a product first.</p>;
  return (
    <form onSubmit={submit} className="grid gap-3">
      <Field label="Return number"><input name="rma" className={`${input} font-mono`} defaultValue={`RMA-${String(Date.now()).slice(-5)}`} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer"><input name="customer" className={input} /></Field>
        <Field label="City"><input name="city" className={input} /></Field>
      </div>
      <Field label="Email (for your records)"><input name="email" type="email" className={input} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Order"><input name="order" className={input} placeholder="#1001" /></Field>
        <Field label="Shop"><input name="shop" list="shops" className={input} defaultValue={shops[0]} /></Field>
      </div>
      <datalist id="shops">{shops.map((x) => <option key={x} value={x} />)}</datalist>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-sm font-semibold">Items being returned</legend>
        {s.products.map((p) => (
          <div key={p.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" id={`r-${p.id}`} checked={!!picked[p.id]} onChange={(e) => setPicked({ ...picked, [p.id]: e.target.checked ? "changed-mind" : undefined })} />
            <label htmlFor={`r-${p.id}`} className="flex-1">{p.name} <span className="font-mono text-[11px] text-ink/50">{p.sku}</span></label>
            {picked[p.id] && (
              <select aria-label={`Reason for ${p.name}`} value={picked[p.id]} onChange={(e) => setPicked({ ...picked, [p.id]: e.target.value as Reason })} className="rounded-md border border-ink/15 bg-white px-1 py-1 text-xs">
                {(Object.keys(REASONS) as Reason[]).map((r) => <option key={r} value={r}>{REASONS[r]}</option>)}
              </select>
            )}
          </div>
        ))}
      </fieldset>
      {err && <p role="alert" className="text-sm text-rose-700">{err}</p>}
      <Btn tone="primary" type="submit">Create return</Btn>
    </form>
  );
}

function NewOrder({ done }: { done: () => void }) {
  const { s, commit } = useStore();
  const shops = useShops();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [err, setErr] = useState<string | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const lines = Object.entries(qty).flatMap(([id, n]) => Array<string>(n).fill(id));
    if (!f.order.trim() || !f.customer.trim()) return setErr("Order and customer are required.");
    if (!lines.length) return setErr("Add at least one item.");
    commit(`Order ${f.order.trim()} ready to pack`, (d) => {
      d.shipments.unshift({ id: newId("o"), order: f.order.trim(), shop: f.shop.trim() || "My shop", customer: f.customer.trim(), city: f.city.trim(), lines, packed: [] });
    });
    done();
  };
  if (!s.products.length) return <p className="text-sm text-ink/60">Add a product first.</p>;
  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Order"><input name="order" className={input} placeholder="#1001" /></Field>
        <Field label="Shop"><input name="shop" list="shops2" className={input} defaultValue={shops[0]} /></Field>
      </div>
      <datalist id="shops2">{shops.map((x) => <option key={x} value={x} />)}</datalist>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer"><input name="customer" className={input} /></Field>
        <Field label="City"><input name="city" className={input} /></Field>
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-sm font-semibold">Items</legend>
        {s.products.map((p) => (
          <div key={p.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">{p.name} <span className="font-mono text-[11px] text-ink/50">{p.sku}</span></span>
            <input type="number" min={0} max={20} aria-label={`Quantity of ${p.name}`} value={qty[p.id] ?? 0}
              onChange={(e) => setQty({ ...qty, [p.id]: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} className="w-16 rounded-md border border-ink/15 px-2 py-1" />
          </div>
        ))}
      </fieldset>
      {err && <p role="alert" className="text-sm text-rose-700">{err}</p>}
      <Btn tone="primary" type="submit">Add to packing</Btn>
    </form>
  );
}

function NewProduct() {
  const { s, commit } = useStore();
  const [err, setErr] = useState<string | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const sku = f.sku.trim().toUpperCase();
    const price = Number(f.price);
    if (!f.name.trim() || !sku) return setErr("Name and SKU are required.");
    if (!/^[\x20-\x7e]+$/.test(sku)) return setErr("SKU must be plain letters, numbers and symbols, so it can be a barcode.");
    if (s.products.some((p) => p.sku === sku)) return setErr(`SKU ${sku} already exists.`);
    if (!(price >= 0)) return setErr("Price must be a number.");
    commit(`Product ${f.name.trim()} added`, (d) => {
      d.products.push({ id: newId("p"), sku, name: f.name.trim(), maker: f.maker.trim() || "Unknown maker", price, icon: f.icon as Icon, hue: Math.floor(Math.random() * 360) });
    });
    form.reset();
    setErr(null);
  };
  return (
    <form onSubmit={submit} className="grid gap-3">
      <Field label="Name"><input name="name" className={input} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="SKU (printed as barcode)"><input name="sku" className={`${input} font-mono`} /></Field>
        <Field label="Price (£)"><input name="price" inputMode="decimal" className={input} defaultValue="0" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Maker"><input name="maker" className={input} /></Field>
        <Field label="Icon"><select name="icon" className={input}>{ICONS.map((i) => <option key={i}>{i}</option>)}</select></Field>
      </div>
      {err && <p role="alert" className="text-sm text-rose-700">{err}</p>}
      <Btn tone="primary" type="submit">Add product</Btn>
      <p className="text-xs text-ink/50">{s.products.length} products in the catalogue.</p>
    </form>
  );
}

function Files({ done }: { done: () => void }) {
  const { s, load, reset, say, user } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "reboxed-desk.json" }).click();
    URL.revokeObjectURL(url);
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data: unknown = JSON.parse(await f.text());
      if (isState(data)) { load(data); done(); } else say("That file isn't a Reboxed export.");
    } catch { say("Couldn't read that file as JSON."); }
  };
  return (
    <div className="grid gap-3">
      <Btn onClick={exportJson}><Download size={16} /> Export everything as JSON</Btn>
      <Btn onClick={() => file.current?.click()}><Upload size={16} /> Import a JSON export</Btn>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { importJson(e.target.files?.[0]); e.target.value = ""; }} />
      {user && <Btn onClick={() => { if (confirm("Load the demo data into the shared desk? Everyone will see it. You can undo.")) { load(seed(), "Demo data loaded"); done(); } }}>Load demo data</Btn>}
      <Btn tone="danger" onClick={() => {
        if (confirm(user ? "Clear the shared desk for everyone? Export first to keep a copy." : "Replace everything with the demo data? Export first to keep it.")) { reset(); done(); }
      }}><RotateCcw size={16} /> {user ? "Clear the desk" : "Restore demo data"}</Btn>
    </div>
  );
}
