import { useEffect, useRef } from "react";
import type { PieceFactory, PieceInstance } from "./pieces/kit";
import { growth, landscape, phyllotaxis, surface, walks } from "./pieces/math";
import { attention, forward, latent, uncertainty } from "./pieces/ai";
import { btree, hashjoin } from "./pieces/db";
import { astar, pipeline, sorting } from "./pieces/sw";
import { prefersReduced } from "./gsap";

export const PIECES = { growth, surface, landscape, walks, phyllotaxis, latent, attention, uncertainty, forward, hashjoin, btree, sorting, astar, pipeline } satisfies Record<string, PieceFactory>;
export type PieceId = keyof typeof PIECES;

/**
 * One scheduler for every live cell: pieces are created when first near the viewport, run at 30 fps only while on screen and the tab is
 * visible, and draw a single still frame under reduced motion. Cells inside 3D-transformed grid items are measured by their projected box.
 */
interface Cell { phase: number; el: HTMLCanvasElement; make: PieceFactory; w: number; h: number; dark: boolean; seed: number; inst?: PieceInstance; ctx?: CanvasRenderingContext2D; active: boolean; t0: number; last: number; drawn: boolean }
const cells = new Set<Cell>();
let raf = 0, nextCheck = 0, tick = 0, prevNow = 0, slow = 0, fast = 0, every = 2;   // `every`: a cell draws once per `every` frames (2 = 30 fps), raised while frames are late
const DPR = () => 1;   // cells are small on screen and there are many of them (fill-rate and texture uploads): one backing pixel per CSS pixel

const farCell = new WeakMap<HTMLElement, boolean>();
const near = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  farCell.set(el, r.width < 90);
  return r.width > 20 && r.width < innerWidth * 2.5 && r.bottom > -80 && r.top < innerHeight + 80 && r.right > -80 && r.left < innerWidth + 80;
};

const loop = (now: number) => {
  raf = requestAnimationFrame(loop);
  if (document.hidden) return;
  const reduced = prefersReduced();
  if (now > nextCheck) { nextCheck = now + 140; cells.forEach((c) => (c.active = near(c.el))); }
  tick++;
  // adaptive budget: if frames come late, the cells give way (30 -> 20 -> 15 fps) so the scroll itself stays smooth; they recover when there is room
  if (prevNow) { const d = now - prevNow; if (d > 21) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow - 1); } }
  prevNow = now;
  if (slow > 6 && every < 4) { every++; slow = 0; } else if (fast > 240 && every > 2) { every--; fast = 0; }
  cells.forEach((c) => {
    if (!c.active) return;
    if (!c.inst) {
      const k = DPR(); c.el.width = Math.round(c.w * k); c.el.height = Math.round(c.h * k);
      c.ctx = c.el.getContext("2d")!; c.ctx.setTransform(k, 0, 0, k, 0, 0); c.ctx.lineJoin = "round";
      try { c.inst = c.make(c.ctx, c.w, c.h, { reduced, seed: c.seed, dark: c.dark }); } catch { c.active = false; return; }
      c.t0 = now; c.last = now;
    }
    if (reduced) { if (!c.drawn) { c.inst.frame(0, 0); c.drawn = true; } return; }
    // interleaved groups: an even cost on every frame; small (far) cells, which cannot show detail, run at the slowest rate
    const n = farCell.get(c.el) ? Math.max(every, 4) : every;
    if ((tick + c.phase) % n) return;
    const dt = Math.min(0.1, (now - c.last) / 1000); c.last = now;
    c.inst.frame((now - c.t0) / 1000, dt);
  });
};

export const LiveCanvas = ({ piece, w, h, dark = false, seed = 1, label, className = "" }: { piece: PieceId; w: number; h: number; dark?: boolean; seed?: number; label: string; className?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const c: Cell = { phase: cells.size % 12, el, make: PIECES[piece], w, h, dark, seed, active: false, t0: 0, last: 0, drawn: false };
    cells.add(c);
    if (!raf) raf = requestAnimationFrame(loop);
    return () => { cells.delete(c); if (!cells.size) { cancelAnimationFrame(raf); raf = 0; } };
  }, [piece, w, h, dark, seed]);
  return <canvas ref={ref} role="img" aria-label={label} className={`block h-full w-full ${className}`} />;
};
