import { useEffect, useRef } from "react";
import { DiffLine, type Rect } from "@/lib/gen/growth";

export interface Film { frames: Float32Array[]; done: boolean }
export const FILM_FRAMES = 112;

/**
 * Runs a differential-line simulation in small time slices after first paint and keeps a snapshot every few steps,
 * so the chapter can scrub through the growth with the scroll position. Deterministic for a given seed and size.
 */
export const useGrowthFilm = (w: number, h: number, obstacles: Rect[], enabled: boolean, onFrame: () => void) => {
  const film = useRef<Film>({ frames: [], done: false });
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const obs = JSON.stringify(obstacles);

  useEffect(() => {
    if (!enabled || w < 200 || h < 200) return;
    const f: Film = { frames: [], done: false };
    film.current = f;
    const L0 = Math.min(15, Math.max(7, w / 105));
    const g = new DiffLine({
      seed: 47, w, h, cx: w * 0.72, cy: h * 0.52, r0: L0 * 5, n0: 36, L0, R: L0 * 2.6,
      maxNodes: 3600, growth: 10, margin: 14, obstacles: JSON.parse(obs),
    });
    let steps = 0, stop = false;
    const slice = () => {
      if (stop) return;
      const t0 = performance.now();
      while (performance.now() - t0 < 9 && !g.done && steps < 2600) {
        g.step();
        if (++steps % 20 === 0 && f.frames.length < FILM_FRAMES) f.frames.push(g.snapshot());
      }
      cb.current();
      if (g.done || steps >= 2600) { f.frames.push(g.snapshot()); f.done = true; cb.current(); return; }
      setTimeout(slice, 0);
    };
    const start = setTimeout(slice, 400);
    return () => { stop = true; clearTimeout(start); };
  }, [w, h, obs, enabled]);

  return film;
};
