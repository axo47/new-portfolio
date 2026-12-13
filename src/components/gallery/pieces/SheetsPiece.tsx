import { useEffect, useRef, useState } from "react";
import type { MotionValue } from "framer-motion";
import { C, rgba } from "@/lib/palette";
import { DiffLine } from "@/lib/gen/growth";
import { drawSheets, type Sheets } from "@/lib/gen/paperlayers";
import { useLang } from "@/hooks/useLang";
import { useDriven } from "./useDriven";

export const SHEETS = { w: 900, h: 900 };
const FRAMES = 36;
const SET: Sheets = {
  colors: [C.stone, "#DCCFC5", C.rose, "#F3E8E8", C.ivory, C.oxblood],
  widths: [34, 28, 22, 15, 9, 2.6],
  edge: rgba(C.ink, 0.6), shadow: rgba(C.ink, 0.14),
};

/** Differential growth, rendered as stacked cut paper: the growth curve itself, cut at six widths and lifted apart as you scroll. */
const cache = new Map<number, Float32Array[]>();
const waiting = new Map<number, ((f: Float32Array[]) => void)[]>();

export const SheetsPiece = ({ drive, size, on, maxLift = 9, seed = 5 }: { drive?: MotionValue<number>; size: number; on: boolean; maxLift?: number; seed?: number }) => {
  const { t } = useLang();
  const cv = useRef<HTMLCanvasElement>(null);
  const [frames, setFrames] = useState<Float32Array[] | null>(null);
  useEffect(() => {
    if (!on || frames) return;
    const hit = cache.get(seed);
    if (hit) { setFrames(hit); return; }
    const q = waiting.get(seed);
    if (q) { q.push(setFrames); return; }
    waiting.set(seed, [setFrames]);
    const { w, h } = SHEETS;
    const g = new DiffLine({ seed, w, h, cx: w / 2, cy: h / 2, r0: 60, n0: 40, L0: 9, R: 40, maxNodes: 2600, growth: 10, margin: 20 });
    const out: Float32Array[] = [];
    let steps = 0, stop = false;
    const slice = () => {
      if (stop) return;
      const t0 = performance.now();
      while (performance.now() - t0 < 8 && !g.done && steps < 3200) { g.step(); if (++steps % 60 === 0) out.push(g.snapshot()); }
      if (g.done || steps >= 3200) { while (out.length < FRAMES) out.push(g.snapshot()); const done = out.slice(-FRAMES); cache.set(seed, done); (waiting.get(seed) ?? []).forEach((f) => f(done)); waiting.delete(seed); return; }
      setTimeout(slice, 0);
    };
    setTimeout(slice, 0);
    return () => { stop = true; };
  }, [on, frames, seed]);
  useDriven(cv, drive, SHEETS.w, SHEETS.h, size, (ctx, d) => {
    if (!frames) return;
    const f = frames[Math.min(frames.length - 1, Math.max(0, Math.round(Math.min(1, d * 1.5) * (frames.length - 1))))];
    const lift = Math.max(0, (d - 0.35) / 0.65) * maxLift;
    drawSheets(ctx, f, SET, { lift, ox: 0, oy: 40, s: 1, light: [3, 5] });
  }, [frames]);
  return <canvas ref={cv} className="block h-full w-full" role="img" aria-label={t({ fr: "Une courbe qui croît par repliements, découpée en six feuilles de papier de largeurs décroissantes et soulevées les unes au-dessus des autres.", en: "A curve that grows by folding, cut as six sheets of paper of decreasing width and lifted one above another." })} />;
};
