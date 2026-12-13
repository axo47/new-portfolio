import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";
import { useOnChange } from "./useOnChange";

/** Redraws a canvas when a scroll-driven value changes, at most once per frame. `draw` receives the context scaled to the piece's logical size. */
export const useDriven = (
  cv: React.RefObject<HTMLCanvasElement>, drive: MotionValue<number> | undefined, lw: number, lh: number, size: number,
  draw: (ctx: CanvasRenderingContext2D, d: number) => void, deps: unknown[],
) => {
  const raf = useRef(0);
  const run = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const c = cv.current, ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.setTransform(c.width / lw, 0, 0, c.height / lh, 0, 0);
      draw(ctx, drive ? drive.get() : 1);
    });
  };
  useOnChange(drive, run);
  useEffect(() => {
    const c = cv.current;
    if (c) { const dpr = Math.min(1.5, devicePixelRatio || 1); c.width = Math.round(lw * size * dpr); c.height = Math.round(lh * size * dpr); }
    run();
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lw, lh, size, ...deps]);
};
