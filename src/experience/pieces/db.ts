import { mulberry32 } from "@/lib/gen/rng";
import { clear, label, lerp, sm, theme, type PieceFactory } from "./kit";

/** A hash join, run for real on small generated relations: build a table on S, probe it with each row of R. */
export const hashjoin: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark), rnd = mulberry32(o.seed), B = 6;
  const R = Array.from({ length: 11 }, () => Math.floor(rnd() * 8)), S = Array.from({ length: 13 }, () => Math.floor(rnd() * 8));
  const buckets: number[][] = Array.from({ length: B }, () => []); S.forEach((k, i) => buckets[k % B].push(i));
  const out: [number, number][] = []; R.forEach((k, i) => buckets[k % B].forEach((j) => { if (S[j] === k) out.push([i, j]); }));
  const T = 0.8;
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const tt = o.reduced ? 99 : t % (R.length * T + 3);
      const cur = Math.min(R.length - 1, Math.floor(tt / T)), u = (tt / T) % 1, done = tt >= R.length * T;
      const rx = 40, bx = w * 0.5, ry = (i: number) => 40 + i * ((h - 100) / R.length), bw = 28, byy = (b: number) => 40 + b * ((h - 100) / B);
      // buckets (the build side)
      for (let b = 0; b < B; b++) {
        c.strokeStyle = K.soft; c.lineWidth = 1; c.strokeRect(bx, byy(b), bw * 4.2, ((h - 100) / B) - 6);
        buckets[b].forEach((j, q) => { c.fillStyle = K.fg; c.globalAlpha = 0.85; c.fillRect(bx + 4 + q * (bw * 0.9 - 2), byy(b) + 6, bw * 0.8, ((h - 100) / B) - 18); c.globalAlpha = 1; label(c, String(S[j]), bx + 4 + q * (bw * 0.9 - 2) + bw * 0.4, byy(b) + ((h - 100) / B) * 0.58, K.bg, 10, "center"); });
        label(c, `h=${b}`, bx - 8, byy(b) + 18, K.soft, 10, "right");
      }
      // probe rows
      R.forEach((k, i) => {
        const on = !done && i === cur, past = done || i < cur;
        c.fillStyle = on ? K.ox : K.fg; c.globalAlpha = on ? 1 : past ? 0.35 : 0.8; c.fillRect(rx, ry(i), 34, 14); c.globalAlpha = 1;
        label(c, String(k), rx + 17, ry(i) + 11, K.bg, 10, "center");
      });
      // probe arc + matches
      const emit = (i: number, p: number) => {
        const b = R[i] % B, x0 = rx + 34, y0 = ry(i) + 7, x1 = bx, y1 = byy(b) + 14;
        c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0 + 60, y0, x1 - 60, y1, lerp(x0, x1, p), lerp(y0, y1, p)); c.strokeStyle = K.ox; c.lineWidth = 1.6; c.stroke();
      };
      if (!done) emit(cur, sm(u, 0, 0.5));
      for (let i = 0; i < (done ? R.length : cur); i++) { const b = R[i] % B; c.beginPath(); c.moveTo(rx + 34, ry(i) + 7); c.bezierCurveTo(rx + 94, ry(i) + 7, bx - 60, byy(b) + 14, bx, byy(b) + 14); c.strokeStyle = K.ox; c.globalAlpha = 0.18; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1; }
      const nOut = out.filter(([i]) => (done ? true : i < cur || (i === cur && u > 0.6))).length;
      label(c, `R ⋈ S  →  ${nOut} rows`, 14, h - 14, K.soft);
    },
  };
};

/** B-tree insertion (order 4) with node splits, drawn level by level. */
interface BN { keys: number[]; kids: BN[] }
export const btree: PieceFactory = (c, w, h, o) => {
  const K = theme(o.dark);
  const MAXK = 3;
  const insert = (root: BN, k: number): BN => {
    const split = (n: BN): [number, BN] => { const m = Math.floor(n.keys.length / 2), up = n.keys[m], r: BN = { keys: n.keys.slice(m + 1), kids: n.kids.slice(m + 1) }; n.keys = n.keys.slice(0, m); n.kids = n.kids.slice(0, m + 1); return [up, r]; };
    const ins = (n: BN): [number, BN] | null => {
      let i = 0; while (i < n.keys.length && k > n.keys[i]) i++;
      if (n.kids.length) { const s = ins(n.kids[i]); if (s) { n.keys.splice(i, 0, s[0]); n.kids.splice(i + 1, 0, s[1]); } } else n.keys.splice(i, 0, k);
      return n.keys.length > MAXK ? split(n) : null;
    };
    const s = ins(root); return s ? { keys: [s[0]], kids: [root, s[1]] } : root;
  };
  const rnd = mulberry32(o.seed), order = Array.from({ length: 26 }, (_, i) => i + 1).sort(() => rnd() - 0.5);
  const build = (n: number) => { let r: BN = { keys: [], kids: [] }; for (let i = 0; i < n; i++) r = insert(r, order[i]); return r; };
  return {
    frame(t) {
      clear(c, w, h, K.bg);
      const n = o.reduced ? 22 : 1 + (Math.floor(t / 0.55) % 30), cnt = Math.min(n, 26), hot = order[cnt - 1], root = build(cnt);
      const levels: BN[][] = []; const walk = (nd: BN, d: number) => { (levels[d] ||= []).push(nd); nd.kids.forEach((k) => walk(k, d + 1)); }; walk(root, 0);
      const D = levels.length, kw = 17;
      const pos = new Map<BN, number>();
      const leaves = levels[D - 1]; const slot = (w - 36) / Math.max(leaves.length, 1);
      leaves.forEach((l, i) => pos.set(l, 18 + slot * (i + 0.5)));
      for (let d = D - 2; d >= 0; d--) levels[d].forEach((nd) => pos.set(nd, nd.kids.reduce((s, k) => s + pos.get(k)!, 0) / nd.kids.length));
      const ly = (d: number) => 54 + d * ((h - 120) / Math.max(D - 1, 3));
      levels.forEach((L, d) => L.forEach((nd) => {
        const x = pos.get(nd)!, nw = nd.keys.length * kw + 6;
        nd.kids.forEach((k) => { c.beginPath(); c.moveTo(x, ly(d) + 11); c.lineTo(pos.get(k)!, ly(d + 1) - 11); c.strokeStyle = K.soft; c.lineWidth = 1; c.stroke(); });
        c.fillStyle = K.bg; c.strokeStyle = K.fg; c.lineWidth = 1.2; c.beginPath(); c.rect(x - nw / 2, ly(d) - 11, nw, 22); c.fill(); c.stroke();
        nd.keys.forEach((k, i) => { const kx = x - nw / 2 + 3 + i * kw + kw / 2; if (k === hot) { c.fillStyle = K.ox; c.fillRect(kx - kw / 2 + 1, ly(d) - 10, kw - 2, 20); } label(c, String(k), kx, ly(d) + 4, k === hot ? "#fff" : K.fg, 10, "center"); });
      }));
      label(c, `insert(${hot})  ·  height ${D}`, 14, h - 14, K.soft);
    },
  };
};
