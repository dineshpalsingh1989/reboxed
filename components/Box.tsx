"use client";
import { motion } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { Barcode } from "./media";

/**
 * Top-down cardboard box. When `open` flips to true: the tape is cut along the seam,
 * the two long flaps fold outward, then the two short flaps under them.
 * Sizes scale with the box's own width (container query units).
 */
type Side = "top" | "bottom" | "left" | "right";
const FLAPS: Record<Side, { cls: string; origin: string; axis: "rotateX" | "rotateY"; to: number; z: number; delay: number }> = {
  top: { cls: "inset-x-0 top-0 h-1/2", origin: "50% 0%", axis: "rotateX", to: 158, z: 0, delay: 0.32 },
  bottom: { cls: "inset-x-0 bottom-0 h-1/2", origin: "50% 100%", axis: "rotateX", to: -158, z: 0, delay: 0.4 },
  left: { cls: "inset-y-0 left-0 w-[34%]", origin: "0% 50%", axis: "rotateY", to: -160, z: -1.5, delay: 0.68 },
  right: { cls: "inset-y-0 right-0 w-[34%]", origin: "100% 50%", axis: "rotateY", to: 160, z: -1.5, delay: 0.74 },
};

function Flap({ side, open, children }: { side: Side; open: boolean; children?: ReactNode }) {
  const f = FLAPS[side];
  const face = { backfaceVisibility: "hidden" as const, WebkitBackfaceVisibility: "hidden" as const };
  return (
    <motion.div
      className={`absolute ${f.cls}`}
      style={{ transformOrigin: f.origin, transformStyle: "preserve-3d", z: f.z }}
      initial={false}
      animate={{ [f.axis]: open ? f.to : 0 }}
      transition={{ type: "spring", stiffness: 80, damping: 13, delay: open ? f.delay : 0.9 - f.delay }}
    >
      <div className="kraft absolute inset-0 shadow-[inset_0_0_0_1px_rgb(120_80_35/.35)]" style={face}>{children}</div>
      <div className="kraft-in absolute inset-0 shadow-[inset_0_0_0_1px_rgb(120_80_35/.25)]" style={{ ...face, transform: `${f.axis}(180deg)` }} />
    </motion.div>
  );
}

export function Box({ open = false, rma, name, warn = false, tag = "RETURN", className = "", children }: { open?: boolean; rma?: string; name?: string; warn?: boolean; tag?: string; className?: string; children?: ReactNode }) {
  const bornOpen = useRef(open).current; // already open on mount: no knife cut to play
  return (
    <div className={`relative aspect-[3/2] [container-type:inline-size] ${className}`} style={{ perspective: 1000 }} role="img" aria-label={open ? "Opened parcel" : `Sealed parcel ${rma ?? ""}`}>
      <div className="absolute inset-0 rounded-[2px] shadow-[0_16px_28px_-14px_rgb(60_40_10/.55)]" style={{ transformStyle: "preserve-3d" }}>
        <div className="box-floor absolute inset-0 rounded-[2px]" style={{ transform: "translateZ(-3px)" }} />
        {children && <div className="absolute inset-[9%] flex flex-wrap content-center items-center justify-center gap-[2cqw]" style={{ transform: "translateZ(-2px)" }}>{children}</div>}
        <Flap side="left" open={open} />
        <Flap side="right" open={open} />
        <Flap side="top" open={open}>
          <span className="absolute right-[5%] top-[10%] font-mono font-semibold tracking-widest text-ink/30" style={{ fontSize: "3cqw" }}>THIS SIDE UP</span>
          {warn && <span className="absolute left-[4%] top-[10%] grid size-[9cqw] place-items-center rounded-full bg-orange-500 font-bold text-white" style={{ fontSize: "5cqw" }}>!</span>}
          <div className="tape absolute inset-x-0 bottom-0 h-[24%]" />
        </Flap>
        <Flap side="bottom" open={open}>
          <div className="tape absolute inset-x-0 top-0 h-[24%]" />
          {rma !== undefined && (
            <div className="absolute left-[7%] top-[32%] w-[44%] rounded-[1cqw] bg-[#fbf8f1] p-[2.2cqw] shadow-sm" style={{ fontSize: "3.2cqw" }}>
              <p className="font-semibold leading-none text-ink/60" style={{ fontSize: "2.4cqw" }}>{tag}</p>
              <p className="mt-[0.8cqw] font-mono font-bold leading-none" style={{ fontSize: "5.2cqw" }}>{rma}</p>
              {/^[ -~]+$/.test(rma) && rma !== "NO NUMBER" ? <Barcode value={rma} className="mt-[1.2cqw] block h-[6cqw] w-full" /> : <div className="barcode mt-[1.2cqw] h-[6cqw] opacity-30" />}
              {name && <p className="mt-[0.8cqw] truncate leading-none text-ink/70" style={{ fontSize: "2.6cqw" }}>{name}</p>}
            </div>
          )}
        </Flap>
        {/* knife along the seam */}
        {!bornOpen && <motion.div
          className="absolute inset-x-[2%] top-1/2 h-[1.5px] origin-left bg-ink/70"
          style={{ z: 2 }}
          initial={false}
          animate={open ? { scaleX: [0, 1, 1], opacity: [1, 1, 0] } : { scaleX: 0, opacity: 0 }}
          transition={{ duration: 0.5, times: [0, 0.6, 1] }}
        />}
      </div>
    </div>
  );
}
