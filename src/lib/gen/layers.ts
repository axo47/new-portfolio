import { DiffLine } from "./growth";

/** Node counts at which the growing curve is cut into a layer. Earliest first. */
export const LAYER_NODES = [120, 220, 380, 640, 1000, 1400, 1800];
export const LAYER_SPAN = 600;

let cache: Promise<Float32Array[]> | null = null;

/**
 * One differential-line run, snapshotted whenever it reaches each node count in LAYER_NODES.
 * Time-sliced so it never blocks a frame; the result is cached for the page's lifetime.
 */
export const computeLayers = (): Promise<Float32Array[]> => {
  if (cache) return cache;
  cache = new Promise((resolve) => {
    const g = new DiffLine({
      seed: 47, w: LAYER_SPAN, h: LAYER_SPAN, cx: LAYER_SPAN / 2, cy: LAYER_SPAN / 2,
      r0: 16, n0: 28, L0: 6, R: 15.6, maxNodes: LAYER_NODES[LAYER_NODES.length - 1], growth: 10, margin: 20,
    });
    const out: Float32Array[] = [];
    let steps = 0;
    const slice = () => {
      const t0 = performance.now();
      while (performance.now() - t0 < 8 && out.length < LAYER_NODES.length && steps < 6000) {
        g.step();
        steps++;
        if (g.n >= LAYER_NODES[out.length]) out.push(g.snapshot());
      }
      if (out.length >= LAYER_NODES.length || steps >= 6000) {
        while (out.length < LAYER_NODES.length) out.push(g.snapshot());
        resolve(out);
      } else setTimeout(slice, 0);
    };
    setTimeout(slice, 60);
  });
  return cache;
};
