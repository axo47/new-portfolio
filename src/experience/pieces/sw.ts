import { mulberry32 } from "@/lib/gen/rng";
import { clear, label, lerp, sm, theme, type PieceFactory } from "./kit";

/** Merge sort, recorded as its real sequence of writes and replayed on a ring: every value a line, angle = position, length = value. */
export const sorting: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), N = 96, rnd = mulberry32(o.seed);
  const base = Array.from({ length: N }, (_, i) => (i + 1) / N).sort(() => rnd() - 0.5);
  const writes: [number, number][] = [];
  const msort = (a: number[], lo: number, hi: number) => { if (hi - lo < 2) return; const mid = (lo + hi) >> 1; msort(a, lo, mid); msort(a, mid, hi); const t: number[] = []; let i = lo, j = mid; while (i < mid || j < hi) t.push(j >= hi || (i < mid && a[i] <= a[j]) ? a[i++] : a[j++]); t.forEach((v, k) => { a[lo + k] = v; writes.push([lo + k, v]); }); };
  msort(base.slice(), 0, N);
  const total = writes.length;
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const prog = o.reduced ? 1 : Math.min(1, (t % 13) / 10), n = Math.floor(prog * total);
      const a = base.slice(); for (let i = 0; i < n; i++) a[writes[i][0]] = writes[i][1];
      const cx = w / 2, cy = h / 2 - 6, r0 = Math.min(w, h) * 0.1, r1 = Math.min(w, h) * 0.44;
      const sorted = (i: number) => a[i] <= (a[i + 1] ?? 9) ;
      a.forEach((v, i) => {
        const ang = (i / N) * Math.PI * 2 - Math.PI / 2, hot = n > 0 && n < total && i === writes[n - 1]?.[0];
        c.beginPath(); c.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0); c.lineTo(cx + Math.cos(ang) * (r0 + v * (r1 - r0)), cy + Math.sin(ang) * (r0 + v * (r1 - r0)));
        c.strokeStyle = hot ? K.ox : sorted(i) ? K.fg : K.ox; c.globalAlpha = hot ? 1 : sorted(i) ? 0.85 : 0.5; c.lineWidth = hot ? 3 : 1.6; c.stroke();
      });
      c.globalAlpha = 1; label(c, `merge sort · ${n}/${total} writes`, 14, h - 14, K.soft);
    },
  };
};

/** A* with a Manhattan heuristic across random obstacles: the real expansion order, replayed. */
export const astar: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark);
  const GW = 26, GH = Math.max(14, Math.round((GW * h) / w));
  let gen = 0, grid: Uint8Array, order: number[], path: number[], t0 = 0;
  const run = (seed: number) => {
    const r = mulberry32(seed); grid = new Uint8Array(GW * GH); for (let i = 0; i < grid.length; i++) grid[i] = r() < 0.27 ? 1 : 0;
    const S = 1 * GW + 1, E = (GH - 2) * GW + GW - 2; grid[S] = grid[E] = 0;
    const hh = (i: number) => Math.abs((i % GW) - (E % GW)) + Math.abs(Math.floor(i / GW) - Math.floor(E / GW));
    const g = new Map<number, number>([[S, 0]]), from = new Map<number, number>(), open: [number, number][] = [[hh(S), S]], closed = new Set<number>(); order = []; path = [];
    while (open.length) {
      open.sort((a, b) => a[0] - b[0]); const [, cur] = open.shift()!; if (closed.has(cur)) continue; closed.add(cur); order.push(cur);
      if (cur === E) { for (let p: number | undefined = E; p !== undefined; p = from.get(p)) path.unshift(p); break; }
      const x = cur % GW, y = Math.floor(cur / GW);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const ni = ny * GW + nx; if (grid[ni] || closed.has(ni)) continue; const ng = g.get(cur)! + 1; if (ng < (g.get(ni) ?? 1e9)) { g.set(ni, ng); from.set(ni, cur); open.push([ng + hh(ni), ni]); } }
    }
    return path.length > 0;
  };
  let s0 = o.seed; while (!run(s0)) s0++;
  return {
    frame(t) {
      if (!o.reduced && t - t0 > 11) { t0 = t; gen++; s0 += 3; while (!run(s0)) s0++; }
      clear(c, w, h, K.bg);
      const cw = (w - 28) / GW, ch = (h - 54) / GH, ex = o.reduced ? order.length : Math.min(order.length, Math.floor(((t - t0) / 6) * order.length)), pathOn = o.reduced || (t - t0) / 6 > 1;
      for (let i = 0; i < GW * GH; i++) if (grid[i]) { c.fillStyle = K.fg; c.globalAlpha = 0.9; c.fillRect(14 + (i % GW) * cw + 0.5, 14 + Math.floor(i / GW) * ch + 0.5, cw - 1, ch - 1); }
      c.globalAlpha = 1;
      for (let i = 0; i < ex; i++) { const p = order[i]; c.fillStyle = K.rose; c.globalAlpha = o.dark ? 0.4 : 1; c.fillRect(14 + (p % GW) * cw + 0.5, 14 + Math.floor(p / GW) * ch + 0.5, cw - 1, ch - 1); }
      c.globalAlpha = 1;
      if (pathOn) { c.beginPath(); path.forEach((p, i) => { const x = 14 + (p % GW) * cw + cw / 2, y = 14 + Math.floor(p / GW) * ch + ch / 2; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.strokeStyle = K.ox; c.lineWidth = 2.4; c.stroke(); }
      label(c, `A* · expanded ${ex} · path ${path.length - 1}`, 14, h - 14, K.soft);
    },
  };
};

/** A tiny discrete-event pipeline: tokens flow src → parse → {validate | enrich} → join → sink; the slow stage queues up. */
export const pipeline: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), rnd = mulberry32(o.seed);
  const st = [{ n: "src", x: 0.1, y: 0.5, rate: 1 }, { n: "parse", x: 0.3, y: 0.5, rate: 0.9 }, { n: "validate", x: 0.54, y: 0.3, rate: 0.7 }, { n: "enrich", x: 0.54, y: 0.7, rate: 0.42 }, { n: "join", x: 0.76, y: 0.5, rate: 0.8 }, { n: "sink", x: 0.92, y: 0.5, rate: 2 }];
  const E = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]];
  const q = st.map(() => [] as number[]), busy = st.map(() => 0), fly: { e: number; u: number; id: number }[] = [];
  let id = 0, acc = 0, last = -1;
  const step = (dt: number) => {
    acc += dt; if (acc > 0.5) { acc = 0; q[0].push(id++); }
    st.forEach((s, i) => {
      if (i === 0) { if (q[0].length) { const t = q[0].shift()!; fly.push({ e: 0, u: 0, id: t }); } return; }
      if (i === 5) { q[5].length = 0; return; }
      busy[i] -= dt; if (busy[i] <= 0 && q[i].length) { const t = q[i].shift()!; busy[i] = (1 / s.rate) * (0.6 + rnd() * 0.5) * 0.9; const outs = E.map((e, k) => [e, k] as const).filter(([e]) => e[0] === i); const [, k] = outs[Math.floor(rnd() * outs.length)]; fly.push({ e: k, u: 0, id: t }); }
    });
    for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.u += dt * 1.8; if (f.u >= 1) { q[E[f.e][1]].push(f.id); fly.splice(i, 1); } }
  };
  if (o.reduced) { for (let i = 0; i < 700; i++) step(0.03); }
  return {
    frame(t) {
      if (!o.reduced) { const dt = last < 0 ? 0.016 : Math.min(0.05, t - last); last = t; step(dt); }
      clear(c, w, h, K.bg);
      E.forEach(([a, b]) => { c.beginPath(); c.moveTo(st[a].x * w, st[a].y * h); c.lineTo(st[b].x * w, st[b].y * h); c.strokeStyle = K.soft; c.lineWidth = 1.2; c.stroke(); });
      fly.forEach((f) => { const [a, b] = E[f.e], x = lerp(st[a].x, st[b].x, f.u) * w, y = lerp(st[a].y, st[b].y, f.u) * h; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fillStyle = K.ox; c.fill(); });
      st.forEach((s, i) => {
        const x = s.x * w, y = s.y * h; c.fillStyle = K.bg; c.strokeStyle = K.fg; c.lineWidth = 1.3; c.beginPath(); c.rect(x - 28, y - 14, 56, 28); c.fill(); c.stroke();
        label(c, s.n, x, y + 4, K.fg, 10, "center");
        const n = Math.min(q[i].length, 12); for (let k = 0; k < n; k++) { c.fillStyle = q[i].length > 8 ? K.ox : K.fg; c.fillRect(x - 28 + k * 5, y + 20, 3.4, 9); }
      });
      label(c, "queues ∝ service time", 14, h - 14, K.soft);
    },
  };
};
