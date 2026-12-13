import { mulberry32 } from "./rng";

/**
 * Differential line growth (after Anders Hoff / Inconvergent, "differential line", itself inspired by Nervous System's Floraform).
 *
 * A closed polyline of nodes.  Three local rules and nothing else:
 *   1. neighbours along the line are held at a rest length by springs      (the line stays a line)
 *   2. every node repels every other node inside a radius                   (the line cannot touch itself)
 *   3. an edge that gets too long receives a new node at its middle         (the line gains material)
 * The line has to fold to fit in the space; the folds are the picture.
 *
 * Optional rectangles act as obstacles the line grows around (used to compose the figure with the page's own layout).
 */
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export interface DiffLineOpts {
  seed: number;
  /** domain, in whatever unit the caller draws in */
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** radius of the initial circle and number of nodes it starts with */
  r0: number;
  n0: number;
  /** rest edge length, repulsion radius */
  L0: number;
  R: number;
  maxNodes: number;
  /** random extra insertions per step (0..1), keeps growth going when the line is relaxed */
  growth?: number;
  /** 0 = insert anywhere, 1 = insert only where the line bends sharply */
  curvatureBias?: number;
  obstacles?: Rect[];
  /** keep the line this far from the domain border and from obstacles */
  margin?: number;
}

export interface Pointer { x: number; y: number; radius: number; strength: number }

export class DiffLine {
  x: number[] = [];
  y: number[] = [];
  readonly o: Required<Omit<DiffLineOpts, "obstacles">> & { obstacles: Rect[] };
  stepCount = 0;
  private rnd: () => number;
  private head: Int32Array;
  private nxt: Int32Array;
  private gw: number;
  private gh: number;
  private fx: Float64Array;
  private fy: Float64Array;

  constructor(opts: DiffLineOpts) {
    this.o = { growth: 2, curvatureBias: 0.85, obstacles: [], margin: 6, ...opts } as DiffLine["o"];
    this.rnd = mulberry32(opts.seed);
    const { n0, r0, cx, cy } = this.o;
    for (let i = 0; i < n0; i++) {
      const a = (i / n0) * Math.PI * 2;
      // a slightly irregular circle: the irregularity seeds where the first folds appear
      const r = r0 * (1 + 0.06 * Math.sin(3 * a + this.rnd() * 6) + 0.03 * (this.rnd() - 0.5));
      this.x.push(cx + Math.cos(a) * r);
      this.y.push(cy + Math.sin(a) * r);
    }
    this.gw = Math.ceil(this.o.w / this.o.R) + 2;
    this.gh = Math.ceil(this.o.h / this.o.R) + 2;
    this.head = new Int32Array(this.gw * this.gh);
    const cap = this.o.maxNodes + 64;
    this.nxt = new Int32Array(cap);
    this.fx = new Float64Array(cap);
    this.fy = new Float64Array(cap);
  }

  get n() { return this.x.length; }
  get done() { return this.n >= this.o.maxNodes; }

  step(ptr?: Pointer | null) {
    const { R, L0, w, h, margin, obstacles } = this.o;
    const n = this.n;
    const X = this.x, Y = this.y, fx = this.fx, fy = this.fy;
    const R2 = R * R;
    // spatial hash
    this.head.fill(-1);
    for (let i = 0; i < n; i++) {
      const c = ((X[i] / R) | 0) + 1 + (((Y[i] / R) | 0) + 1) * this.gw;
      if (c < 0 || c >= this.head.length) continue;
      this.nxt[i] = this.head[c];
      this.head[c] = i;
    }
    for (let i = 0; i < n; i++) {
      const px = X[i], py = Y[i];
      const p = i === 0 ? n - 1 : i - 1;
      const q = i === n - 1 ? 0 : i + 1;
      let ax = 0, ay = 0;
      // 1. springs to the two neighbours, plus a little smoothing so the line does not kink
      for (const j of [p, q]) {
        const dx = X[j] - px, dy = Y[j] - py;
        const d = Math.hypot(dx, dy) || 1e-6;
        const f = (0.55 * (d - L0)) / d;
        ax += dx * f; ay += dy * f;
      }
      ax += 0.18 * ((X[p] + X[q]) / 2 - px);
      ay += 0.18 * ((Y[p] + Y[q]) / 2 - py);
      // 2. repulsion from everything within R (except the two neighbours)
      const cxi = ((px / R) | 0) + 1, cyi = ((py / R) | 0) + 1;
      for (let gy = cyi - 1; gy <= cyi + 1; gy++) {
        if (gy < 0 || gy >= this.gh) continue;
        for (let gx = cxi - 1; gx <= cxi + 1; gx++) {
          if (gx < 0 || gx >= this.gw) continue;
          for (let j = this.head[gx + gy * this.gw]; j !== -1; j = this.nxt[j]) {
            if (j === i || j === p || j === q) continue;
            const dx = px - X[j], dy = py - Y[j];
            const d2 = dx * dx + dy * dy;
            if (d2 >= R2 || d2 < 1e-9) continue;
            const d = Math.sqrt(d2);
            const t = 1 - d / R;
            const f = (1.9 * t * t) / d;
            ax += dx * f; ay += dy * f;
          }
        }
      }
      // 3. domain border and obstacles push the line away (soft walls)
      const wall = (dist: number) => (dist < margin ? (margin - dist) * 0.6 : 0);
      ax += wall(px) - wall(w - px);
      ay += wall(py) - wall(h - py);
      for (const r of obstacles) {
        const nx = Math.max(r.x0, Math.min(px, r.x1));
        const ny = Math.max(r.y0, Math.min(py, r.y1));
        let dx = px - nx, dy = py - ny;
        let d = Math.hypot(dx, dy);
        if (d === 0) {
          // inside: push out through the nearest face
          const l = px - r.x0, rr = r.x1 - px, t = py - r.y0, b = r.y1 - py;
          const m = Math.min(l, rr, t, b);
          dx = m === l ? -1 : m === rr ? 1 : 0;
          dy = m === t ? -1 : m === b ? 1 : 0;
          d = 0.001;
          ax += dx * (m + margin) * 0.8; ay += dy * (m + margin) * 0.8;
        } else if (d < margin * 2.2) {
          const f = ((margin * 2.2 - d) / d) * 0.7;
          ax += dx * f; ay += dy * f;
        }
      }
      // 4. the pointer, if any, is a soft repeller
      if (ptr) {
        const dx = px - ptr.x, dy = py - ptr.y;
        const d = Math.hypot(dx, dy);
        if (d < ptr.radius && d > 0.01) {
          const t = 1 - d / ptr.radius;
          const f = (ptr.strength * t * t) / d;
          ax += dx * f; ay += dy * f;
        }
      }
      fx[i] = ax; fy[i] = ay;
    }
    const maxMove = L0 * 0.35;
    for (let i = 0; i < n; i++) {
      let mx = fx[i] * 0.28, my = fy[i] * 0.28;
      const m = Math.hypot(mx, my);
      if (m > maxMove) { mx *= maxMove / m; my *= maxMove / m; }
      X[i] += mx; Y[i] += my;
    }
    // growth: split edges that have become too long, plus insertions weighted toward high curvature
    // (Hoff: "prioritising parts of the line where the curvature is greater" gives fronds instead of a uniform maze)
    if (this.n < this.o.maxNodes) {
      const Lmax = L0 * 1.45;
      const extra = new Set<number>();
      const tries = Math.round(this.o.growth);
      for (let k = 0; k < tries + (this.rnd() < this.o.growth - tries ? 1 : 0); k++) {
        const i = (this.rnd() * n) | 0;
        const p = i === 0 ? n - 1 : i - 1, q = i === n - 1 ? 0 : i + 1;
        const ax = X[i] - X[p], ay = Y[i] - Y[p], bx = X[q] - X[i], by = Y[q] - Y[i];
        const cos = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1);
        const curv = (1 - cos) * 0.5; // 0 straight … 1 hairpin
        if (this.rnd() < this.o.curvatureBias * curv + (1 - this.o.curvatureBias) * 0.5) extra.add(i);
      }
      const nx: number[] = [], ny: number[] = [];
      for (let i = 0; i < n; i++) {
        nx.push(X[i]); ny.push(Y[i]);
        const q = i === n - 1 ? 0 : i + 1;
        const d = Math.hypot(X[q] - X[i], Y[q] - Y[i]);
        if ((d > Lmax || extra.has(i)) && nx.length < this.o.maxNodes) {
          nx.push((X[i] + X[q]) / 2); ny.push((Y[i] + Y[q]) / 2);
        }
      }
      this.x = nx; this.y = ny;
    }
    this.stepCount++;
  }

  /** Copy of the current outline. */
  snapshot(): Float32Array {
    const out = new Float32Array(this.n * 2);
    for (let i = 0; i < this.n; i++) { out[2 * i] = this.x[i]; out[2 * i + 1] = this.y[i]; }
    return out;
  }
}

/** Draws a closed smooth curve through the points (midpoint quadratic smoothing). */
export const tracePath = (ctx: CanvasRenderingContext2D, pts: ArrayLike<number>) => {
  const n = pts.length / 2;
  if (n < 3) return;
  ctx.beginPath();
  let mx = (pts[0] + pts[2 * (n - 1)]) / 2, my = (pts[1] + pts[2 * (n - 1) + 1]) / 2;
  ctx.moveTo(mx, my);
  for (let i = 0; i < n; i++) {
    const x = pts[2 * i], y = pts[2 * i + 1];
    const nx = pts[2 * ((i + 1) % n)], ny = pts[2 * ((i + 1) % n) + 1];
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.closePath();
};
