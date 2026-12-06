"use client";
import type { Session } from "@supabase/supabase-js";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Archive, Database, Download, LayoutDashboard, LogOut, PackageCheck, PackageOpen, Receipt, Truck, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { blocker } from "@/lib/settle";
import { StoreProvider, useStore, type Sync } from "@/lib/store";
import { remoteFor, supabase } from "@/lib/supabase";
import { DataMenu } from "./DataMenu";
import { Btn } from "./ui";
import { Bench } from "./views/Bench";
import { Dashboard } from "./views/Dashboard";
import { Inbound } from "./views/Inbound";
import { Packing } from "./views/Packing";
import { Refunds } from "./views/Refunds";
import { Shelves } from "./views/Shelves";

const VIEWS = [
  { id: "inbound", label: "Inbound", icon: Truck },
  { id: "bench", label: "Bench", icon: PackageOpen },
  { id: "shelves", label: "Shelves", icon: Archive },
  { id: "refunds", label: "Refunds", icon: Receipt },
  { id: "packing", label: "Packing", icon: PackageCheck },
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
] as const;
export type View = (typeof VIEWS)[number]["id"];

/** Offline cache for the installed app (production builds only). */
function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const base = process.env.NEXT_PUBLIC_BASE ?? "";
    navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {});
  }, []);
}

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Chrome and Edge offer an install prompt; show our own button for it. Safari: Share → Add to Home Screen. */
function useInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const done = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", done); };
  }, []);
  return prompt ? async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); } : null;
}

export default function App() {
  useServiceWorker();
  return (
    <MotionConfig reducedMotion="user">
      {supabase ? <Authed /> : <StoreProvider remote={null}><Desk /></StoreProvider>}
    </MotionConfig>
  );
}

/** Shared mode: staff sign in, then everyone works on the same desk. */
function Authed() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase!.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const remote = useMemo(() => (session ? remoteFor(session) : null), [session]);
  if (session === undefined) return <p className="grid min-h-dvh place-items-center text-sm text-ink/50">Loading…</p>;
  if (!session || !remote) return <Login />;
  return <StoreProvider key={session.user.id} remote={remote}><Desk /></StoreProvider>;
}

function Login() {
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    // Only invited staff: no account is created for unknown emails.
    const { error } = await supabase!.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.href } });
    if (error) setErr("That email isn't on the staff list, or sign-in failed. Ask an admin to invite you.");
    else { setErr(null); setSent(true); }
  };
  return (
    <main className="bench-grid grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
        <span className="grid size-10 place-items-center rounded-lg bg-ink font-display text-2xl font-bold text-kraft">R</span>
        <h1 className="mt-3 font-display text-3xl font-bold uppercase">Reboxed</h1>
        <p className="mb-4 text-sm text-ink/60">Staff sign-in. We&apos;ll email you a sign-in link.</p>
        {sent ? (
          <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Check your inbox and open the link on this device.</p>
        ) : (
          <>
            <label className="grid gap-1 text-sm"><span className="font-semibold">Work email</span>
              <input name="email" type="email" required autoComplete="email" className="rounded-lg border border-ink/15 px-3 py-2 outline-none focus:border-teal-700" />
            </label>
            {err && <p role="alert" className="mt-2 text-sm text-rose-700">{err}</p>}
            <Btn tone="primary" type="submit" className="mt-4 w-full py-2">Email me a link</Btn>
          </>
        )}
      </form>
    </main>
  );
}

const SYNC: Record<Sync, [string, string]> = {
  local: ["bg-ink/30", "This browser only"],
  loading: ["bg-amber-400 animate-pulse", "Loading…"],
  saving: ["bg-amber-400 animate-pulse", "Saving…"],
  saved: ["bg-emerald-500", "Saved"],
  error: ["bg-rose-500", "Not saved, retrying"],
};

function Desk() {
  const { s, undo, canUndo, toast, sync, user } = useStore();
  const [view, setView] = useState<View>("inbound");
  const [data, setData] = useState(false);
  const install = useInstall();

  const counts: Partial<Record<View, number>> = {
    inbound: s.parcels.filter((p) => p.stage === "dock").length,
    bench: s.parcels.filter((p) => p.stage === "bench").length,
    shelves: s.cases.flatMap((c) => c.items).filter((i) => i.tote === "hold" || i.state === "missing").length,
    refunds: s.cases.filter((c) => !blocker(c)).length,
    packing: s.shipments.filter((x) => !x.sealedAt).length,
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const v = VIEWS[Number(e.key) - 1];
      if (v) setView(v.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  return (
    <div className="min-h-dvh pb-20 lg:pb-0">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-ink font-display text-xl font-bold text-kraft">R</span>
            <div className="leading-tight">
              <p className="font-display text-xl font-bold uppercase tracking-wide">Reboxed</p>
              <p className="flex items-center gap-1.5 text-[11px] text-ink/50"><span className={`size-1.5 rounded-full ${SYNC[sync][0]}`} />{SYNC[sync][1]}</p>
            </div>
          </div>

          <nav aria-label="Views" className="hidden gap-1 rounded-xl bg-ink/5 p-1 lg:flex">
            {VIEWS.map((v, i) => <Tab key={v.id} v={v} i={i} active={view === v.id} count={counts[v.id]} onClick={() => setView(v.id)} />)}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            {install && <Btn tone="ghost" onClick={install} title="Install Reboxed as an app"><Download size={16} /><span className="hidden md:inline">Install app</span></Btn>}
            <Btn tone="ghost" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)"><Undo2 size={16} /><span className="hidden md:inline">Undo</span></Btn>
            <Btn tone="ghost" onClick={() => setData(true)} title="Add returns, orders, products; import and export"><Database size={16} /><span className="hidden md:inline">Data</span></Btn>
            {user && (
              <Btn tone="ghost" title={`Signed in as ${user}. Sign out`} onClick={() => supabase!.auth.signOut()}>
                <LogOut size={16} /><span className="hidden max-w-32 truncate md:inline">{user}</span>
              </Btn>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:py-6">
        <AnimatePresence mode="wait">
          <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            {view === "inbound" && <Inbound go={setView} />}
            {view === "bench" && <Bench go={setView} />}
            {view === "shelves" && <Shelves />}
            {view === "refunds" && <Refunds />}
            {view === "packing" && <Packing />}
            {view === "dashboard" && <Dashboard />}
          </motion.div>
        </AnimatePresence>
        <p className="mt-10 hidden text-center text-xs text-ink/40 lg:block">Keys 1–6 switch views · Ctrl+Z undoes · {user ? "Shared desk, saved to the server" : "Everything stays in this browser"}</p>
      </main>

      {/* Phone and tablet: bottom tab bar */}
      <nav aria-label="Views" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-ink/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" onClick={() => setView(v.id)} aria-current={view === v.id ? "page" : undefined}
            className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${view === v.id ? "text-teal-800" : "text-ink/55"}`}>
            <v.icon size={20} />
            {v.label}
            {!!counts[v.id] && <span className="absolute top-1 left-1/2 ml-2 rounded-full bg-ink px-1 text-[9px] text-white tabular-nums">{counts[v.id]}</span>}
          </button>
        ))}
      </nav>

      <DataMenu open={data} onClose={() => setData(false)} />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 lg:bottom-5">
        <AnimatePresence>
          {toast && (
            <motion.div key={toast.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
              className="pointer-events-auto flex items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
              {toast.text}
              {canUndo && toast.text !== "Undone" && <button type="button" onClick={undo} className="font-semibold text-kraft underline-offset-2 hover:underline">Undo</button>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Tab({ v, i, active, count, onClick }: { v: (typeof VIEWS)[number]; i: number; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} title={`${v.label} (${i + 1})`}
      className="relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-teal-700">
      {active && <motion.span layoutId="tab" className="absolute inset-0 rounded-lg bg-white shadow-sm" />}
      <v.icon size={16} className="relative" />
      <span className="relative">{v.label}</span>
      {!!count && <span className="relative rounded-full bg-ink px-1.5 text-[11px] text-white tabular-nums">{count}</span>}
    </button>
  );
}
