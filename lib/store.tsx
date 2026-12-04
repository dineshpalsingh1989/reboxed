"use client";
import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { seed, type State } from "./model";

const KEY = "reboxed:v1";
const MAX_UNDO = 40;

type H = { s: State; past: State[] };
type A = { type: "commit"; text: string; fn: (d: State) => void } | { type: "undo" } | { type: "load"; s: State; undoable: boolean };

function reducer(h: H, a: A): H {
  switch (a.type) {
    case "commit": {
      const d = structuredClone(h.s);
      a.fn(d);
      d.log = [{ at: new Date().toISOString(), text: a.text }, ...d.log].slice(0, 50);
      return { s: d, past: [...h.past.slice(-MAX_UNDO + 1), h.s] };
    }
    case "undo":
      return h.past.length ? { s: h.past[h.past.length - 1], past: h.past.slice(0, -1) } : h;
    case "load":
      return { s: a.s, past: a.undoable ? [...h.past, h.s] : [] };
  }
}

interface Store {
  s: State;
  commit: (text: string, fn: (d: State) => void) => void;
  undo: () => void;
  canUndo: boolean;
  load: (s: State) => void;
  reset: () => void;
  toast: { id: number; text: string } | null;
  say: (text: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [h, dispatch] = useReducer(reducer, undefined, () => ({ s: seed(), past: [] }));
  const [toast, setToast] = useState<Store["toast"]>(null);
  const ready = useRef(false);

  const say = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) dispatch({ type: "load", s: JSON.parse(raw), undoable: false });
    } catch { /* corrupt storage: keep demo data */ }
    ready.current = true;
  }, []);

  useEffect(() => {
    if (!ready.current) return;
    try { localStorage.setItem(KEY, JSON.stringify(h.s)); }
    catch { say("Browser storage is full. Export your data to keep it."); }
  }, [h.s, say]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const value: Store = {
    s: h.s,
    canUndo: h.past.length > 0,
    toast,
    say,
    commit: useCallback((text, fn) => { dispatch({ type: "commit", text, fn }); say(text); }, [say]),
    undo: useCallback(() => { dispatch({ type: "undo" }); say("Undone"); }, [say]),
    load: useCallback((s) => { dispatch({ type: "load", s, undoable: true }); say("Data imported"); }, [say]),
    reset: useCallback(() => { dispatch({ type: "load", s: seed(), undoable: false }); say("Demo data restored"); }, [say]),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

export const productOf = (s: State, id: string) => s.products.find((p) => p.id === id)!;
export const caseOf = (s: State, id: string | null) => s.cases.find((c) => c.id === id);
