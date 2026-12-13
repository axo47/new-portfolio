import { DiffLine, tracePath } from "@/lib/gen/growth";
import { mulberry32 } from "@/lib/gen/rng";
import { clear, label, lerp, sm, theme, type PieceFactory } from "./kit";

/** Differential line growth (Inconvergent / Nervous System): three local rules, running live. */
export const growth: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark);
  let seed = o.seed, g: DiffLine, steps = 0, hold = 0;
  const make = () => { g = new DiffLine({ seed, w, h, cx: w / 2, cy: h / 2, r0: w * 0.09, n0: 28, L0: 5, R: 26, maxNodes: 1500, growth: 6, margin: 14 }); steps = 0; hold = 0; };
  make();
  if (o.reduced) while (!g.done && steps < 1500) { g.step(); steps++; }
  return {
    frame(_t, dt) {
      if (!o.reduced) {
        if (g.done || steps > 2300) { hold += dt; if (hold > 3.2) { seed += 7; make(); } }
        else { const t0 = performance.now(); for (let i = 0; i < 4 && performance.now() - t0 < 6; i++) { g.step(); steps++; } }
      }
      clear(c, w, h, K.bg);
      const pts = g.snapshot();
      tracePath(c, pts); c.fillStyle = o.dark ? "rgba(201,86,107,.16)" : "rgba(150,36,56,.09)"; c.fill();
      c.lineWidth = 1.3; c.strokeStyle = K.ox; c.lineJoin = "round"; c.stroke();
      label(c, `n = ${g.n}`, 14, h - 14, K.soft);
    },
  };
};

/** A saddle-and-ripple surface z = f(x, y), hidden-line rendered, turning. */
export const surface: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), N = 30;
  const f = (x: number, y: number, t: number) => 0.26 * (x * x - y * y) + 0.22 * Math.sin(3.2 * Math.hypot(x, y) - t * 1.2) / (1 + 2 * Math.hypot(x, y));
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const yaw = o.reduced ? 0.6 : 0.6 + t * 0.22, cy = Math.cos(yaw), sy = Math.sin(yaw), pitch = 0.95, cp = Math.cos(pitch), sp = Math.sin(pitch), S = w * 0.31;
      const P = (i: number, j: number) => {
        const x = (i / N - 0.5) * 3.2, y = (j / N - 0.5) * 3.2, z = f(x, y, o.reduced ? 0 : t) * 2.2;
        const rx = x * cy - y * sy, ry = x * sy + y * cy;
        return [w / 2 + rx * S, h * 0.54 + (ry * cp - z * sp * 1.4) * S * 0.9, ry * sp + z * cp, z] as const;
      };
      const cells: { d: number; q: (readonly number[])[]; z: number }[] = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
        cells.push({ d: q.reduce((s, p) => s + p[2], 0), q, z: q.reduce((s, p) => s + p[3], 0) / 4 });
      }
      cells.sort((a, b) => b.d - a.d);
      c.lineWidth = 0.7; c.lineJoin = "round";
      for (const { q, z } of cells) {
        c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) c.lineTo(q[k][0], q[k][1]); c.closePath();
        c.fillStyle = K.bg; c.fill();
        c.strokeStyle = z > 0.05 ? K.ox : K.soft; c.globalAlpha = z > 0.05 ? 0.9 : 0.8; c.stroke(); c.globalAlpha = 1;
      }
      label(c, "z = ¼(x² − y²) + ripple", 14, h - 14, K.soft);
    },
  };
};

/** Gradient descent with momentum on Himmelblau's function: four runs, contour bands underneath. */
export const landscape: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark);
  const F = (x: number, y: number) => (x * x + y - 11) ** 2 + (x + y * y - 7) ** 2;
  const G = (x: number, y: number) => [4 * x * (x * x + y - 11) + 2 * (x + y * y - 7), 2 * (x * x + y - 11) + 4 * y * (x + y * y - 7)];
  const X0 = -5.6, X1 = 5.6, Y0 = -5.6 * (h / w), Y1 = 5.6 * (h / w);
  const gw = 90, gh = Math.round((90 * h) / w);
  const off = document.createElement("canvas"); off.width = gw; off.height = gh;
  const oc = off.getContext("2d")!, id = oc.createImageData(gw, gh);
  const ramp = o.dark ? [[25, 25, 25], [44, 33, 36], [70, 40, 48], [110, 42, 58], [150, 36, 56]] : [[248, 245, 239], [243, 232, 230], [231, 208, 210], [214, 196, 186], [190, 170, 158]];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const v = Math.log(1 + F(lerp(X0, X1, i / gw), lerp(Y0, Y1, j / gh))) / Math.log(1 + 900);
    const band = Math.floor(Math.min(1, v) * 10) / 10, s = Math.min(3.999, band * 4), k = Math.floor(s), r = s - k;
    const col = [0, 1, 2].map((m) => lerp(ramp[k][m], ramp[k + 1][m], r));
    id.data.set([col[0], col[1], col[2], 255], (j * gw + i) * 4);
  }
  oc.putImageData(id, 0, 0);
  const rnd = mulberry32(o.seed);
  const starts = [[-4.8, 3.9], [4.6, 4.2], [-3.9, -4.4], [4.8, -3.6]].map(([x, y]) => [x + (rnd() - 0.5) * 0.9, y * (h / w) * 1.4 + (rnd() - 0.5) * 0.4]);
  const runs = starts.map(([sx, sy]) => { const pts: number[][] = [[sx, sy]]; let x = sx, y = sy, vx = 0, vy = 0; for (let i = 0; i < 260; i++) { const [gx, gy] = G(x, y); vx = 0.9 * vx - 0.0011 * gx; vy = 0.9 * vy - 0.0011 * gy; const sp = Math.hypot(vx, vy); if (sp > 0.16) { vx *= 0.16 / sp; vy *= 0.16 / sp; } x += vx; y += vy; pts.push([x, y]); } return pts; });
  const X = (x: number) => ((x - X0) / (X1 - X0)) * w, Y = (y: number) => ((y - Y0) / (Y1 - Y0)) * h;
  return {
    frame(t) {
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(off, 0, 0, w, h);
      const prog = o.reduced ? 1 : (t % 9) / 7.2, n = Math.min(260, Math.floor(prog * 260));
      runs.forEach((r, k) => {
        c.beginPath(); for (let i = 0; i <= n; i++) if (i) c.lineTo(X(r[i][0]), Y(r[i][1])); else c.moveTo(X(r[i][0]), Y(r[i][1]));
        c.strokeStyle = o.dark ? K.fg : K.fg; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); c.arc(X(r[n][0]), Y(r[n][1]), 4.2, 0, 7); c.fillStyle = k % 2 ? K.fg : K.ox; c.fill(); c.strokeStyle = K.bg; c.lineWidth = 1.4; c.stroke();
      });
      label(c, "θ ← θ − η∇f + β·v", 14, h - 14, o.dark ? "rgba(248,245,239,.7)" : "rgba(25,25,25,.55)");
    },
  };
};

/** An ensemble of random walks and the Gaussian that their endpoints approach. */
export const walks: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), rnd = mulberry32(o.seed), N = 46, STEPS = 140, plotW = w * 0.7;
  const inc = Array.from({ length: N }, () => Array.from({ length: STEPS }, () => (rnd() < 0.5 ? -1 : 1) + (rnd() - 0.5) * 0.6));
  const paths = inc.map((a) => { let s = 0; return a.map((d) => (s += d)); });
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const n = o.reduced ? STEPS : Math.min(STEPS, Math.floor(((t % 12) / 9) * STEPS));
      const sc = h * 0.034, y0 = h / 2;
      c.strokeStyle = K.faint; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0); c.lineTo(plotW, y0); c.stroke();
      paths.forEach((p, k) => { c.beginPath(); for (let i = 0; i < n; i++) { const x = (i / STEPS) * plotW, y = y0 + p[i] * sc * 0.5; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = k % 5 === 0 ? K.ox : K.soft; c.lineWidth = k % 5 === 0 ? 1.5 : 0.8; c.stroke(); });
      const bins = new Array(26).fill(0);
      paths.forEach((p) => { const v = p[Math.max(0, n - 1)] * 0.5; const b = Math.floor((v / (h * 0.46 / sc)) * 13 + 13); if (b >= 0 && b < 26) bins[b]++; });
      bins.forEach((b, i) => { const y = ((i + 0.5) / 26) * h; c.fillStyle = K.ox; c.globalAlpha = 0.55; c.fillRect(plotW + 10, y - h / 52 + 1, b * 8, h / 26 - 2); c.globalAlpha = 1; });
      c.beginPath(); for (let i = 0; i <= 60; i++) { const yy = (i / 60) * h, z = (yy - y0) / (sc * Math.sqrt(Math.max(n, 1)) * 0.5 * 1.1), x = plotW + 10 + Math.exp(-0.5 * z * z) * 62; if (i) c.lineTo(x, yy); else c.moveTo(x, yy); }
      c.strokeStyle = K.fg; c.lineWidth = 1.2; c.stroke();
      label(c, `n = ${n}  ·  Σ ξᵢ`, 14, h - 14, K.soft);
    },
  };
};

/** Vogel's phyllotaxis: one rule (golden angle), a sunflower. */
export const phyllotaxis: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), GA = Math.PI * (3 - Math.sqrt(5)), N = 900;
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const n = o.reduced ? N : Math.floor(sm((t % 14) / 14, 0.03, 0.8) * N), sc = Math.min(w, h) * 0.46 / Math.sqrt(N), rot = o.reduced ? 0 : t * 0.05;
      for (let i = 1; i <= n; i++) {
        const r = sc * Math.sqrt(i), a = i * GA + rot, x = w / 2 + r * Math.cos(a), y = h / 2 + r * Math.sin(a), k = i / N;
        c.beginPath(); c.arc(x, y, 0.9 + k * 3.6, 0, 7);
        c.fillStyle = k > 0.6 ? K.ox : K.fg; c.globalAlpha = 0.25 + 0.7 * k; c.fill();
      }
      c.globalAlpha = 1; label(c, "θₙ = n·137.508°", 14, h - 14, K.soft);
    },
  };
};
