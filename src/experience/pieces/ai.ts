import { Net, spirals } from "@/lib/gen/mlp";
import { mulberry32 } from "@/lib/gen/rng";
import { clear, label, lerp, sm, theme, type PieceFactory } from "./kit";

/** A real network (2→12→12→2→1) trained live on two spirals; the 2-D layer before the output is the picture. */
export const latent: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark);
  const { X, y, n } = spirals(70, o.seed);
  let net = new Net([2, 12, 12, 2, 1], o.seed), epoch = 0, hold = 0;
  const trail: number[][][] = Array.from({ length: n }, () => []);
  const embedAll = () => { const e: number[][] = []; for (let i = 0; i < n; i++) e.push(net.embed(X[2 * i], X[2 * i + 1])); return e; };
  let emb = embedAll();
  const reset = () => { net = new Net([2, 12, 12, 2, 1], o.seed + (epoch % 5)); epoch = 0; hold = 0; trail.forEach((t) => (t.length = 0)); emb = embedAll(); };
  if (o.reduced) { for (let e = 0; e < 320; e++) net.epoch(X, y, 0.014); epoch = 320; emb = embedAll(); }
  return {
    frame(_t, dt) {
      if (!o.reduced) {
        if (epoch < 360) { for (let i = 0; i < 2; i++) { net.epoch(X, y, 0.014); epoch++; } emb = embedAll(); if (epoch % 6 === 0) emb.forEach((p, i) => { const t = trail[i]; t.push(p); if (t.length > 18) t.shift(); }); }
        else { hold += dt; if (hold > 2.6) reset(); }
      }
      clear(c, w, h, K.bg);
      let mx = 1e-6; emb.forEach(([a, b]) => { mx = Math.max(mx, Math.abs(a), Math.abs(b)); });
      const S = (Math.min(w, h) * 0.42) / mx, cx = w / 2, cy = h / 2;
      for (let i = 0; i < n; i++) {
        const cls = y[i], t = trail[i];
        if (t.length > 1) { c.beginPath(); t.forEach(([a, b], k) => (k ? c.lineTo(cx + a * S, cy + b * S) : c.moveTo(cx + a * S, cy + b * S))); c.strokeStyle = cls ? K.ox : K.soft; c.globalAlpha = 0.35; c.lineWidth = 0.9; c.stroke(); c.globalAlpha = 1; }
        c.beginPath(); c.arc(cx + emb[i][0] * S, cy + emb[i][1] * S, 2.6, 0, 7); c.fillStyle = cls ? K.ox : K.fg; c.fill();
      }
      label(c, `epoch ${epoch}  ·  latent z ∈ ℝ²`, 14, h - 14, K.soft);
    },
  };
};

/** Scaled dot-product attention weights, A = softmax(QKᵀ/√d), over a small sentence whose queries drift. */
export const attention: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), toks = ["the", "query", "planner", "reorders", "joins", "to", "avoid", "huge", "intermediates"], T = toks.length, D = 6;
  const rnd = mulberry32(o.seed), Q0 = Array.from({ length: T }, () => Array.from({ length: D }, () => rnd() * 2 - 1)), Kk = Array.from({ length: T }, () => Array.from({ length: D }, () => rnd() * 2 - 1)), Qd = Array.from({ length: T }, () => Array.from({ length: D }, () => rnd() * 2 - 1));
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const ph = o.reduced ? 0.7 : t * 0.35, cell = Math.min((w - 90) / T, (h - 120) / T), x0 = 76, y0 = 44;
      for (let i = 0; i < T; i++) {
        const q = Q0[i].map((v, d) => v * Math.cos(ph + i) + Qd[i][d] * Math.sin(ph + i * 0.7));
        const sc = Kk.map((k) => (q.reduce((s, v, d) => s + v * k[d], 0) / Math.sqrt(D)) * 1.8), mxs = Math.max(...sc), ex = sc.map((s) => Math.exp(s - mxs)), z = ex.reduce((a, b) => a + b, 0);
        for (let j = 0; j < T; j++) {
          const a = ex[j] / z; c.fillStyle = K.ox; c.globalAlpha = 0.07 + 0.93 * Math.min(1, a * 2.4); c.fillRect(x0 + j * cell + 1, y0 + i * cell + 1, cell - 2, cell - 2);
        }
        c.globalAlpha = 1; label(c, toks[i], x0 - 8, y0 + i * cell + cell * 0.62, K.soft, 10, "right");
      }
      c.save(); toks.forEach((tk, j) => { c.save(); c.translate(x0 + j * cell + cell * 0.6, y0 - 8); c.rotate(-Math.PI / 3); label(c, tk, 0, 0, K.soft, 10); c.restore(); }); c.restore();
      label(c, "softmax(QKᵀ / √d)", 14, h - 14, K.soft);
    },
  };
};

/** Gaussian-process regression: the band is the model's own uncertainty, and it closes around each observation. */
export const uncertainty: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), rnd = mulberry32(o.seed), f = (x: number) => Math.sin(3.1 * x) * 0.8 + 0.35 * x, ell = 0.32, noise = 0.012, M = 90;
  const k = (a: number, b: number) => Math.exp(-((a - b) ** 2) / (2 * ell * ell));
  let xs: number[] = [], ys: number[] = [], last = 0;
  const addPoint = () => { const x = rnd() * 2 - 1; xs.push(x); ys.push(f(x) + (rnd() - 0.5) * 0.08); };
  const post = () => {
    const n = xs.length, grid = Array.from({ length: M }, (_, i) => -1 + (2 * i) / (M - 1));
    if (!n) return grid.map((x) => ({ x, m: 0, s: 1 }));
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => k(xs[i], xs[j]) + (i === j ? noise : 0)));
    const L = A.map((r) => r.map(() => 0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j][j]; }
    const solve = (b: number[]) => { const z = new Array(n).fill(0); for (let i = 0; i < n; i++) { let s = b[i]; for (let q = 0; q < i; q++) s -= L[i][q] * z[q]; z[i] = s / L[i][i]; } return z; };
    const alpha = (() => { const z = solve(ys), a = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = z[i]; for (let q = i + 1; q < n; q++) s -= L[q][i] * a[q]; a[i] = s / L[i][i]; } return a; })();
    return grid.map((x) => { const kv = xs.map((xi) => k(x, xi)), m = kv.reduce((s, v, i) => s + v * alpha[i], 0), v = solve(kv); return { x, m, s: Math.sqrt(Math.max(1 - v.reduce((s, q) => s + q * q, 0), 0)) }; });
  };
  for (let i = 0; i < (o.reduced ? 9 : 2); i++) addPoint();
  let P = post();
  return {
    frame(t) {
      if (!o.reduced && t - last > 1.0) { last = t; if (xs.length >= 11) { xs = []; ys = []; } addPoint(); P = post(); }
      clear(c, w, h, K.bg);
      const X = (x: number) => 18 + ((x + 1) / 2) * (w - 36), Y = (y: number) => h * 0.5 - y * h * 0.2;
      c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.m + 2 * p.s)) : c.moveTo(X(p.x), Y(p.m + 2 * p.s)))); for (let i = M - 1; i >= 0; i--) c.lineTo(X(P[i].x), Y(P[i].m - 2 * P[i].s)); c.closePath();
      c.fillStyle = o.dark ? "rgba(201,86,107,.2)" : "rgba(150,36,56,.12)"; c.fill();
      c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(f(p.x))) : c.moveTo(X(p.x), Y(f(p.x))))); c.strokeStyle = K.faint; c.setLineDash([3, 4]); c.lineWidth = 1; c.stroke(); c.setLineDash([]);
      c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.m)) : c.moveTo(X(p.x), Y(p.m)))); c.strokeStyle = K.ox; c.lineWidth = 1.8; c.stroke();
      xs.forEach((x, i) => { c.beginPath(); c.arc(X(x), Y(ys[i]), 3.4, 0, 7); c.fillStyle = K.fg; c.fill(); });
      label(c, `n = ${xs.length}  ·  μ ± 2σ`, 14, h - 14, K.soft);
    },
  };
};

/** A real forward pass through a 4-6-6-3 network; edge width is |weight|, node fill is the activation. */
export const forward: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), sizes = [4, 6, 6, 3], rnd = mulberry32(o.seed);
  const W = sizes.slice(1).map((n, l) => Array.from({ length: n }, () => Array.from({ length: sizes[l] }, () => (rnd() * 2 - 1) * 1.3)));
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const tt = o.reduced ? 1.3 : t, x = [Math.sin(tt * 0.9), Math.cos(tt * 0.7), Math.sin(tt * 0.45 + 1), Math.cos(tt * 1.1 + 2)];
      const acts: number[][] = [x]; W.forEach((Wl, l) => acts.push(Wl.map((row) => Math.tanh(row.reduce((s, wv, i) => s + wv * acts[l][i], 0)))));
      const px = (l: number) => w * 0.12 + (l / (sizes.length - 1)) * w * 0.76, py = (l: number, i: number) => h * 0.5 + (i - (sizes[l] - 1) / 2) * (h * 0.11);
      W.forEach((Wl, l) => Wl.forEach((row, j) => row.forEach((wv, i) => { c.beginPath(); c.moveTo(px(l), py(l, i)); c.lineTo(px(l + 1), py(l + 1, j)); c.strokeStyle = wv > 0 ? K.ox : K.fg; c.globalAlpha = Math.min(0.9, 0.08 + Math.abs(wv * acts[l][i]) * 0.6); c.lineWidth = 0.4 + Math.abs(wv) * 1.1; c.stroke(); })));
      c.globalAlpha = 1;
      acts.forEach((a, l) => a.forEach((v, i) => { c.beginPath(); c.arc(px(l), py(l, i), 7, 0, 7); c.fillStyle = K.bg; c.fill(); c.lineWidth = 1.2; c.strokeStyle = K.fg; c.stroke(); c.beginPath(); c.arc(px(l), py(l, i), 7 * Math.abs(v), 0, 7); c.fillStyle = v > 0 ? K.ox : K.fg; c.fill(); }));
      label(c, "a⁽ˡ⁾ = tanh(W⁽ˡ⁾ a⁽ˡ⁻¹⁾)", 14, h - 14, K.soft);
    },
  };
};
