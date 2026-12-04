"use client";
import { animate } from "framer-motion";
import { Bed, Briefcase, Coffee, Footprints, Lamp, Layers, Shirt, Umbrella, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { TOTES, type Icon, type Product, type Tote } from "@/lib/model";
import { money } from "@/lib/settle";

const tones = {
  plain: "bg-white border border-ink/15 hover:border-ink/40",
  primary: "bg-teal-800 text-white border border-teal-900 hover:bg-teal-900",
  ghost: "hover:bg-ink/5",
  danger: "bg-white text-rose-800 border border-rose-200 hover:bg-rose-50",
};

export function Btn({ tone = "plain", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }) {
  return (
    <button
      type="button"
      {...p}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700
        disabled:pointer-events-none disabled:opacity-40 ${tones[tone]} ${className}`}
    />
  );
}

export function Card({ className = "", ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={`rounded-2xl border border-ink/10 bg-white shadow-[0_1px_0_#1f1c170d] ${className}`} />;
}

export function Heading({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase tracking-wide">{title}</h1>
        <p className="text-sm text-ink/60">{sub}</p>
      </div>
      {children}
    </div>
  );
}

export function ToteChip({ tote }: { tote: Tote }) {
  return <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${TOTES[tote].tone}`}>{TOTES[tote].label}</span>;
}

const ICONS: Record<Icon, LucideIcon> = { shirt: Shirt, socks: Layers, shoe: Footprints, bag: Briefcase, cup: Coffee, coat: Umbrella, throw: Bed, lamp: Lamp };

export function Swatch({ p, size = 44 }: { p: Product; size?: number }) {
  const I = ICONS[p.icon];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl"
      style={{ width: size, height: size, background: `hsl(${p.hue} 60% 92%)`, color: `hsl(${p.hue} 45% 30%)` }}
      aria-hidden
    >
      <I size={size * 0.5} />
    </span>
  );
}

/** Currency that rolls to its new value. */
export function Money({ v, className = "" }: { v: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(v);
  useEffect(() => {
    const from = prev.current;
    prev.current = v;
    if (from === v || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (ref.current) ref.current.textContent = money(v);
      return;
    }
    const c = animate(from, v, { duration: 0.5, ease: "easeOut", onUpdate: (x) => { if (ref.current) ref.current.textContent = money(x); } });
    return () => c.stop();
  }, [v]);
  return <span ref={ref} className={`tabular-nums ${className}`}>{money(v)}</span>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 p-8 text-center">
      <p className="font-display text-xl font-semibold uppercase">{title}</p>
      {children && <div className="mt-2 text-sm text-ink/60">{children}</div>}
    </div>
  );
}
