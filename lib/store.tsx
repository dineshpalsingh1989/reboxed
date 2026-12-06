"use client";
import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { normalize, seed, type State } from "./model";
import type { Remote } from "./supabase";

const KEY = "reboxed:v1";
const MAX_UNDO = 40;

export const emptyState = (): State => ({ v: 1, products: [], cases: [], parcels: [], shipments: [], log: [] });

type H = { s: State; past: State[] };
type A =
  | { type: "commit"; text: string; by?: string; fn: (d: State) => void }
  | { type: "undo" }
  | { type: "load"; s: State; undoable: boolean };

function reducer(h: H, a: A): H {
  switch (a.type) {
    case "commit": {
      const d = structuredClone(h.s);
      a.fn(d);
      d.log = [{ at: new Date().toISOString(), text: a.text, by: a.by }, ...d.log].slice(0, 200);
      return { s: d, past: [...h.past.slice(-MAX_UNDO + 1), h.s] };
    }
    case "undo":
      return h.past.length ? { s: h.past[h.past.length - 1], past: h.past.slice(0, -1) } : h;
    case "load":
      return { s: a.s, past: a.undoable ? [...h.past, h.s] : [] };
  }
}

export type Sync = "local" | "loading" | "saved" | "saving" | "error";

interface Store {
  s: State;
  commit: (text: string, fn: (d: State) => void) => void;
  undo: () => void;
  canUndo: boolean;
  load: (s: State, text?: string) => void;
  reset: () => void;
  toast: { id: number; text: string } | null;
  say: (text: string) => void;
  sync: Sync;
  user: string | null;
  /** Store a photo: inline in browser mode, uploaded to storage in shared mode. */
  photo: (dataUrl: string) => Promise<string>;
}

const Ctx = createContext<Store | null>(null);

/** A change waiting to reach the server. `fn` is replayed on top of a teammate's newer save; null = can't replay (undo, import). */
type Op = { text: string; fn: ((d: State) => void) | null };

export function StoreProvider({ children, remote }: { children: ReactNode; remote: Remote | null }) {
  const [h, dispatch] = useReducer(reducer, undefined, () => ({ s: remote ? emptyState() : seed(), past: [] }));
  const [toast, setToast] = useState<Store["toast"]>(null);
  const [sync, setSync] = useState<Sync>(remote ? "loading" : "local");
  const ready = useRef(false);
  const latest = useRef(h.s);
  latest.current = h.s;
  const version = useRef(0);
  const pending = useRef<Op[]>([]);
  const saving = useRef(false);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  // ---- shared mode: load, live updates, version-checked saves ----
  const flush = useCallback(async () => {
    if (!remote || saving.current || !pending.current.length) return;
    saving.current = true;
    setSync("saving");
    const sent = pending.current.length;
    try {
      const r = await remote.save(latest.current, version.current);
      if (r.ok) {
        version.current = r.version;
        pending.current = pending.current.slice(sent);
      } else {
        // Someone saved first: replay our unsaved changes on top of theirs.
        const ops = pending.current;
        const base = normalize(r.state ?? emptyState());
        version.current = r.version;
        if (ops.every((o) => o.fn)) {
          const d = structuredClone(base);
          for (const o of ops) {
            o.fn!(d);
            d.log.unshift({ at: new Date().toISOString(), text: o.text, by: remote.user });
          }
          dispatch({ type: "load", s: d, undoable: false });
          latest.current = d;
        } else {
          pending.current = [];
          dispatch({ type: "load", s: base, undoable: false });
          say("A teammate changed the desk at the same time. Loaded their version.");
        }
      }
      setSync(pending.current.length ? "saving" : "saved");
    } catch {
      setSync("error");
      say("Couldn't save to the server. Will retry.");
      setTimeout(() => { saving.current = false; flush(); }, 4000);
      return;
    }
    saving.current = false;
    if (pending.current.length) flush();
  }, [remote, say]);

  const queue = useCallback((op: Op) => {
    if (!remote) return;
    pending.current.push(op);
    if (flushTimer.current) clearTimeout(flushTimer.current);
    flushTimer.current = setTimeout(flush, 250);
  }, [remote, flush]);

  useEffect(() => {
    if (!remote) return;
    let alive = true;
    remote.load().then(({ state, version: v }) => {
      if (!alive) return;
      version.current = v;
      dispatch({ type: "load", s: normalize(state ?? emptyState()), undoable: false });
      setSync("saved");
      ready.current = true;
    }).catch(() => { setSync("error"); say("Couldn't load the desk from the server."); });
    const off = remote.subscribe((state, v) => {
      if (v <= version.current || saving.current || pending.current.length) return;
      version.current = v;
      dispatch({ type: "load", s: normalize(state), undoable: false });
    });
    return () => { alive = false; off(); };
  }, [remote, say]);

  // ---- browser mode: localStorage, synced across tabs ----
  useEffect(() => {
    if (remote) return;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) dispatch({ type: "load", s: normalize(JSON.parse(raw)), undoable: false });
    } catch { /* corrupt storage: keep demo data */ }
    ready.current = true;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return;
      try { dispatch({ type: "load", s: normalize(JSON.parse(e.newValue)), undoable: false }); } catch { /* ignore */ }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [remote]);

  useEffect(() => {
    if (remote || !ready.current) return;
    try { localStorage.setItem(KEY, JSON.stringify(h.s)); }
    catch { say("Browser storage is full. Export your data to keep it."); }
  }, [h.s, remote, say]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const user = remote?.user ?? null;
  const value: Store = {
    s: h.s,
    canUndo: h.past.length > 0,
    toast,
    say,
    sync,
    user,
    commit: useCallback((text, fn) => { dispatch({ type: "commit", text, fn, by: user ?? undefined }); queue({ text, fn }); say(text); }, [say, queue, user]),
    undo: useCallback(() => { dispatch({ type: "undo" }); queue({ text: "Undo", fn: null }); say("Undone"); }, [say, queue]),
    load: useCallback((s, text = "Data imported") => { dispatch({ type: "load", s: normalize(s), undoable: true }); queue({ text, fn: null }); say(text); }, [say, queue]),
    reset: useCallback(() => { dispatch({ type: "load", s: remote ? emptyState() : seed(), undoable: !!remote }); queue({ text: "Reset", fn: null }); say(remote ? "Desk cleared" : "Demo data restored"); }, [say, queue, remote]),
    photo: useCallback(async (dataUrl) => (remote ? remote.photo(dataUrl) : dataUrl), [remote]),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

export const productOf = (s: State, id: string) =>
  s.products.find((p) => p.id === id) ?? { id, sku: id, name: "Unknown product", maker: "Unknown", price: 0, icon: "bag" as const, hue: 0 };
export const caseOf = (s: State, id: string | null) => s.cases.find((c) => c.id === id);
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
