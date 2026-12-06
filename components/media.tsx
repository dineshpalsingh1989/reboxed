"use client";
import { AnimatePresence, motion } from "framer-motion";
import JsBarcode from "jsbarcode";
import { Camera, Keyboard, ScanLine, X } from "lucide-react";
import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { signedPhoto } from "@/lib/supabase";
import { Btn } from "./ui";

/** Shows a stored photo: inline data URL in browser mode, signed URL from private storage in shared mode. */
export function Photo({ src, ...img }: { src: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const [url, setUrl] = useState(src.startsWith("sb:") ? "" : src);
  useEffect(() => {
    let alive = true;
    if (src.startsWith("sb:")) signedPhoto(src).then((u) => alive && setUrl(u)).catch(() => {});
    else setUrl(src);
    return () => { alive = false; };
  }, [src]);
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return url ? <img src={url} {...img} /> : <span className={`block animate-pulse bg-ink/10 ${img.className ?? ""}`} />;
}

/** Shrink a photo so it stays small in storage. */
export async function shrinkPhoto(file: File, max = 640): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.78);
}

/** A real, scannable Code 128 barcode. */
export function Barcode({ value, height = 40, className = "" }: { value: string; height?: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    try {
      JsBarcode(el, value, { format: "CODE128", height, margin: 0, displayValue: false, background: "transparent", lineColor: "#1f1c17" });
      // Let CSS size it: keep the drawing, drop the fixed pixel size.
      el.setAttribute("viewBox", `0 0 ${parseFloat(el.getAttribute("width") ?? "0")} ${parseFloat(el.getAttribute("height") ?? "0")}`);
      el.removeAttribute("width");
      el.removeAttribute("height");
      el.setAttribute("preserveAspectRatio", "none");
    } catch { /* unsupported characters: leave blank */ }
  }, [value, height]);
  return <svg ref={ref} className={className} role="img" aria-label={`Barcode ${value}`} />;
}

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
async function makeDetector(): Promise<Detector> {
  // Native BarcodeDetector where the browser has it (Android, macOS); a WebAssembly fallback elsewhere (Windows, iOS).
  // shortcut: the fallback fetches its wasm from a CDN, self-host it via prepareZXingModule for offline use.
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: ["code_128", "qr_code", "ean_13", "upc_a", "code_39"] });
}

/** Camera scanner in a sheet. Always offers typed entry, for when there is no camera or no permission. */
export function Scanner({ open, title, hint, onResult, onClose }: { open: boolean; title: string; hint?: string; onResult: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [hit, setHit] = useState(false);
  const done = useRef(onResult);
  done.current = onResult;

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let alive = true;
    setErr(null);
    setTyped("");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
        if (!alive) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const det = await makeDetector();
        const tick = async () => {
          if (!alive) return;
          try {
            const [code] = v.readyState >= 2 ? await det.detect(v) : [];
            if (code?.rawValue && alive) {
              setHit(true);
              navigator.vibrate?.(60);
              setTimeout(() => { setHit(false); done.current(code.rawValue.trim()); }, 350);
              return;
            }
          } catch { /* frame not ready */ }
          timer = setTimeout(tick, 180);
        };
        tick();
      } catch (e) {
        setErr(e instanceof DOMException && e.name === "NotAllowedError" ? "Camera permission was denied." : "No camera available here.");
      }
    })();
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose} role="dialog" aria-modal aria-label={title}>
          <motion.div className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3">
              <p className="flex items-center gap-2 font-semibold"><ScanLine size={18} /> {title}</p>
              <Btn tone="ghost" aria-label="Close scanner" onClick={onClose}><X size={18} /></Btn>
            </div>
            <div className="relative aspect-[4/3] bg-black">
              <video ref={video} playsInline muted className="h-full w-full object-cover" />
              {!err && (
                <>
                  <div className={`absolute inset-x-[12%] top-1/2 h-[30%] -translate-y-1/2 rounded-xl border-2 transition-colors ${hit ? "border-emerald-400 bg-emerald-400/20" : "border-white/70"}`} />
                  <motion.div className="absolute inset-x-[14%] h-0.5 bg-red-500 shadow-[0_0_10px_2px] shadow-red-500/70" animate={{ top: ["38%", "62%", "38%"] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }} />
                </>
              )}
              {err && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/80"><span><Camera className="mx-auto mb-2" />{err}<br />Type the code below instead.</span></p>}
            </div>
            <form className="flex gap-2 p-4" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onResult(typed.trim()); }}>
              <label className="flex flex-1 items-center gap-2 rounded-lg border border-ink/15 px-3">
                <Keyboard size={16} className="text-ink/50" />
                <span className="sr-only">Type a code</span>
                <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={hint ?? "Or type the code"} className="w-full py-2 text-sm outline-none" autoComplete="off" />
              </label>
              <Btn tone="primary" type="submit">Use</Btn>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
