import { mulberry32 } from "./rng";

/**
 * Venation by space colonisation (Runions et al. 2005; the same family of rules as Inconvergent's "hyphae"):
 * scattered attractors pull the nearest vein tip towards them; a tip that is pulled grows one step; an attractor that
 * a vein reaches is removed. Branching, spacing and the last-leaf-first order all come out of that one loop.
 */
export interface VeinNode { x: number; y: number; parent: number; t: number; leaves: number }
export interface Venation { nodes: VeinNode[]; maxT: number; maxLeaves: number }

export interface VenationOpts {
  seed: number;
  w: number;
  h: number;
  roots: [number, number][];
  /** step length, attractor spacing, influence radius, kill radius */
  D: number;
  spacing: number;
  dI: number;
  dK: number;
  /** 0..1 density of attractors at a point: shapes the outline of the whole network */
  mask: (x: number, y: number) => number;
  maxIter?: number;
}

export function* venationSteps(o: VenationOpts): Generator<number, Venation, void> {
  const rnd = mulberry32(o.seed);
  // attractors: dart throwing with a minimum spacing, thinned by the mask
  const cs = o.spacing, gw = Math.ceil(o.w / cs) + 1, gh = Math.ceil(o.h / cs) + 1;
  const dart = new Int32Array(gw * gh).fill(-1);
  const A: { x: number; y: number; alive: boolean; age: number }[] = [];
  for (let k = 0; k < 90000; k++) {
    const x = rnd() * o.w, y = rnd() * o.h;
    if (rnd() > o.mask(x, y)) continue;
    const gx = (x / cs) | 0, gy = (y / cs) | 0;
    let ok = true;
    for (let j = Math.max(0, gy - 1); j <= Math.min(gh - 1, gy + 1) && ok; j++) for (let i = Math.max(0, gx - 1); i <= Math.min(gw - 1, gx + 1); i++) {
      const q = dart[j * gw + i];
      if (q >= 0 && (A[q].x - x) ** 2 + (A[q].y - y) ** 2 < cs * cs) { ok = false; break; }
    }
    if (!ok) continue;
    dart[gy * gw + gx] = A.length; A.push({ x, y, alive: true, age: 0 });
  }

  const nodes: VeinNode[] = o.roots.map(([x, y]) => ({ x, y, parent: -1, t: 0, leaves: 0 }));
  const cell = o.dI, nw = Math.ceil(o.w / cell) + 1, nh = Math.ceil(o.h / cell) + 1;
  const bins: number[][] = Array.from({ length: nw * nh }, () => []);
  const put = (i: number) => { const n = nodes[i]; bins[Math.min(nh - 1, Math.max(0, (n.y / cell) | 0)) * nw + Math.min(nw - 1, Math.max(0, (n.x / cell) | 0))].push(i); };
  nodes.forEach((_, i) => put(i));
  const near = (x: number, y: number, r: number, f: (i: number) => void) => {
    const gx = (x / cell) | 0, gy = (y / cell) | 0, c = Math.ceil(r / cell);
    for (let j = Math.max(0, gy - c); j <= Math.min(nh - 1, gy + c); j++) for (let i = Math.max(0, gx - c); i <= Math.min(nw - 1, gx + c); i++) for (const q of bins[j * nw + i]) f(q);
  };

  let t = 0;
  const maxIter = o.maxIter ?? 1400;
  for (; t < maxIter; t++) {
    const pull = new Map<number, [number, number]>();
    let any = false;
    for (const a of A) {
      if (!a.alive) continue;
      let best = -1, bd = o.dI * o.dI;
      near(a.x, a.y, o.dI, (i) => { const d = (nodes[i].x - a.x) ** 2 + (nodes[i].y - a.y) ** 2; if (d < bd) { bd = d; best = i; } });
      if (best < 0) continue;
      const d = Math.sqrt(bd) || 1, p = pull.get(best) ?? [0, 0];
      if (++a.age > 70) { a.alive = false; continue; }
      p[0] += (a.x - nodes[best].x) / d; p[1] += (a.y - nodes[best].y) / d; pull.set(best, p); any = true;
    }
    if (!any) break;
    const born: number[] = [];
    for (const [i, p] of pull) {
      const L = Math.hypot(p[0], p[1]);
      let dx = L < 1e-6 ? rnd() - 0.5 : p[0] / L, dy = L < 1e-6 ? rnd() - 0.5 : p[1] / L;
      dx += (rnd() - 0.5) * 0.18; dy += (rnd() - 0.5) * 0.18;
      const m = Math.hypot(dx, dy) || 1;
      const n = { x: nodes[i].x + (dx / m) * o.D, y: nodes[i].y + (dy / m) * o.D, parent: i, t: t + 1, leaves: 0 };
      if (n.x < 0 || n.y < 0 || n.x > o.w || n.y > o.h) continue;
      nodes.push(n); born.push(nodes.length - 1); put(nodes.length - 1);
    }
    for (const a of A) {
      if (!a.alive) continue;
      for (const i of born) if ((nodes[i].x - a.x) ** 2 + (nodes[i].y - a.y) ** 2 < o.dK * o.dK) { a.alive = false; break; }
    }
    if (t % 200 === 0 && (globalThis as { __dbg?: boolean }).__dbg) console.log(t, nodes.length, A.filter((a) => a.alive).length, pull.size);
    if (t % 6 === 5) yield t / maxIter;
  }
  // pipe model: a segment carries as much as everything downstream of it
  const kids = new Int32Array(nodes.length);
  for (let i = 1; i < nodes.length; i++) if (nodes[i].parent >= 0) kids[nodes[i].parent]++;
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (kids[i] === 0) nodes[i].leaves = 1;
    if (nodes[i].parent >= 0) nodes[nodes[i].parent].leaves += nodes[i].leaves;
  }
  return { nodes, maxT: Math.max(1, t), maxLeaves: Math.max(1, nodes[0].leaves) };
}

export const growVenation = (o: VenationOpts): Venation => {
  const g = venationSteps(o);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
};

/** the same growth, a few milliseconds at a time, so the page never stalls while it computes */
export const growVenationAsync = (o: VenationOpts, done: (v: Venation) => void, budget = 7) => {
  const g = venationSteps(o);
  let stop = false;
  const run = () => {
    if (stop) return;
    const t0 = performance.now();
    for (;;) {
      const r = g.next();
      if (r.done) { done(r.value); return; }
      if (performance.now() - t0 > budget) break;
    }
    setTimeout(run, 0);
  };
  setTimeout(run, 0);
  return () => { stop = true; };
};

/** draw the network as it stood at time `upTo` (0..1 of its growth) */
export const drawVenation = (
  ctx: CanvasRenderingContext2D, v: Venation, upTo: number,
  st: { ink: string; tip: string; w0: number; w1: number; ox: number; oy: number; s: number },
) => {
  const tmax = upTo * v.maxT, N = v.nodes;
  const buckets = new Map<number, Path2D>();
  let tips: [number, number][] = [];
  const hasChild = new Uint8Array(N.length);
  for (let i = 0; i < N.length; i++) if (N[i].parent >= 0 && N[i].t <= tmax) hasChild[N[i].parent] = 1;
  for (let i = 0; i < N.length; i++) {
    const n = N[i]; if (n.t > tmax) break;
    if (n.parent < 0) continue;
    const p = N[n.parent];
    const w = Math.round((st.w0 + (st.w1 - st.w0) * Math.sqrt(n.leaves / v.maxLeaves)) * 4) / 4;
    let path = buckets.get(w); if (!path) { path = new Path2D(); buckets.set(w, path); }
    path.moveTo(st.ox + p.x * st.s, st.oy + p.y * st.s); path.lineTo(st.ox + n.x * st.s, st.oy + n.y * st.s);
    if (!hasChild[i]) tips.push([st.ox + n.x * st.s, st.oy + n.y * st.s]);
  }
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = st.ink;
  for (const [w, path] of buckets) { ctx.lineWidth = w * st.s; ctx.stroke(path); }
  ctx.fillStyle = st.tip;
  const r = Math.max(1.1, st.w0 * 1.9 * st.s);
  ctx.beginPath(); for (const [x, y] of tips) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.fill();
};
