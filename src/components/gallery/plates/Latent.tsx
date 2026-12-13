import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/hooks/useLang";
import { C, rgba } from "@/lib/palette";
import { Net, spirals } from "@/lib/gen/mlp";
import { pointerIn } from "../pieces/pointerIn";
import { useOnChange } from "../pieces/useOnChange";
import type { PlateProps } from "./types";

const SCALE = 1.5;
const ENSEMBLE = 5, MAX_EPOCH = 360, EVERY = 3, LR = 0.012, GRID = 44;
const SIZES = [2, 16, 16, 2, 1];

/** which stored epoch to show: the scroll position when driven, the slider when scrubbing, otherwise the live run (-1) */
const viewOf = (s: { drive?: PlateProps["drive"]; view: number }) => (s.drive ? Math.round(Math.min(1, Math.max(0, s.drive.get())) * (MAX_EPOCH / EVERY)) : s.view);

/** marching squares: line segments (grid units) where the field crosses `level` */
const contour = (v: Float32Array, g: number, level: number, out: number[]) => {
  const at = (i: number, j: number) => v[j * (g + 1) + i];
  for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
    const idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
    if (idx === 0 || idx === 15) continue;
    const e = (k: number): [number, number] => {
      if (k === 0) return [i + (level - a) / (b - a), j];
      if (k === 1) return [i + 1, j + (level - b) / (c - b)];
      if (k === 2) return [i + (level - d) / (c - d), j + 1];
      return [i, j + (level - a) / (d - a)];
    };
    const T: Record<number, number[][]> = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]] };
    for (const [p, q] of T[idx]) { const A = e(p), B = e(q); out.push(A[0], A[1], B[0], B[1]); }
  }
};

export const Latent = ({ active, reduced, w: W, h: H, drive }: PlateProps) => {
  // two figures at different scales: the input space is small, the latent space large
  const sl = Math.min(H * 0.74, W * 0.36), sr = Math.min(H * 0.93, W * 0.5);
  const G = { l: { cx: W * 0.235, cy: H * 0.56, s: sl }, r: { cx: W * 0.69, cy: H * 0.5, s: sr } };
  const { t } = useLang();
  const cv = useRef<HTMLCanvasElement>(null);
  const haze = useRef<HTMLCanvasElement | null>(null);
  const [seed, setSeed] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [view, setView] = useState(-1); // -1 = follow the live run
  const [nSnap, setNSnap] = useState(0);
  const S = useRef({
    data: spirals(90, 5), nets: [] as Net[], disp: [] as Net[], epoch: 0, loss: 1, acc: 0,
    snaps: [] as Float32Array[][], Z: [] as Float32Array[], dirty: true, hover: -1, over: false, drive: undefined as PlateProps["drive"], view: -1, playing: true, active: false, mouse: null as null | { x: number; y: number },
  });
  Object.assign(S.current, { view, playing, active, drive });
  useOnChange(drive, () => { S.current.dirty = true; });

  const reset = useCallback((sd: number) => {
    const s = S.current;
    s.nets = Array.from({ length: ENSEMBLE }, (_, i) => new Net(SIZES, sd * 101 + i * 17 + 3));
    s.disp = Array.from({ length: ENSEMBLE }, (_, i) => new Net(SIZES, 1 + i));
    s.epoch = 0; s.loss = 0.7; s.acc = 0.5; s.snaps = []; s.Z = []; s.dirty = true;
    record(s);
    setNSnap(s.snaps.length);
  }, []);
  const record = (s: typeof S.current) => {
    s.snaps.push(s.nets.map((n) => n.getParams()));
    const z = new Float32Array(s.data.n * 2);
    for (let i = 0; i < s.data.n; i++) { const e = s.nets[0].embed(s.data.X[2 * i], s.data.X[2 * i + 1]); z[2 * i] = e[0]; z[2 * i + 1] = e[1]; }
    s.Z.push(z);
  };
  useEffect(() => { reset(seed); }, [seed, reset]);

  /* draw */
  const draw = useCallback(() => {
    const cvs = cv.current, ctx = cvs?.getContext("2d");
    if (!cvs || !ctx) return;
    const s = S.current;
    if (!s.snaps.length) return;
    const vw = viewOf(s);
    const sn = vw >= 0 ? Math.min(vw, s.snaps.length - 1) : s.snaps.length - 1;
    // networks to show: live ones, or the stored parameters of the scrubbed snapshot
    let nets = s.nets;
    if (vw >= 0) { s.disp.forEach((n, i) => n.setParams(s.snaps[sn][i])); nets = s.disp; }
    const ep = vw >= 0 ? sn * EVERY : s.epoch;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const k = G.l.s / 2.3, lx = G.l.cx, ly = G.l.cy;
    const P = (v: number, c: number) => c + v * k;

    // uncertainty + decision boundaries (left)
    const vals = nets.map(() => new Float32Array((GRID + 1) * (GRID + 1)));
    const std = new Float32Array(GRID * GRID);
    const cell = G.l.s / GRID, ext = 1.15, gx0 = lx - G.l.s / 2, gy0 = ly - G.l.s / 2;
    for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) {
      const x = (i / GRID * 2 - 1) * ext, y = (j / GRID * 2 - 1) * ext;
      for (let n = 0; n < nets.length; n++) vals[n][j * (GRID + 1) + i] = nets[n].predict(x, y);
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(lx, ly, G.l.s / 2, 0, 7); ctx.clip();
    const off = (haze.current ??= Object.assign(document.createElement("canvas"), { width: GRID, height: GRID }));
    const oc = off.getContext("2d")!, img = oc.createImageData(GRID, GRID);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      let m = 0, q = 0;
      for (let n = 0; n < nets.length; n++) { const v = (vals[n][j * (GRID + 1) + i] + vals[n][j * (GRID + 1) + i + 1] + vals[n][(j + 1) * (GRID + 1) + i] + vals[n][(j + 1) * (GRID + 1) + i + 1]) / 4; m += v; q += v * v; }
      m /= nets.length; const sd = Math.sqrt(Math.max(0, q / nets.length - m * m));
      std[j * GRID + i] = sd;
      const o = (j * GRID + i) * 4; img.data[o] = 150; img.data[o + 1] = 36; img.data[o + 2] = 56; const rr = Math.hypot((i / GRID - 0.5) * 2, (j / GRID - 0.5) * 2); img.data[o + 3] = Math.min(150, sd * 520) * Math.max(0, Math.min(1, (1 - rr) / 0.45));
    }
    oc.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(off, gx0, gy0, G.l.s, G.l.s);
    for (let n = 0; n < nets.length; n++) {
      const seg: number[] = []; contour(vals[n], GRID, 0.5, seg);
      ctx.beginPath();
      for (let q = 0; q < seg.length; q += 4) { ctx.moveTo(gx0 + seg[q] * cell, gy0 + seg[q + 1] * cell); ctx.lineTo(gx0 + seg[q + 2] * cell, gy0 + seg[q + 3] * cell); }
      ctx.strokeStyle = rgba(C.ink, 0.8); ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.restore();

    const { X, y, n } = s.data;
    const Z = s.Z[sn];
    let zmax = 1e-6; for (let q = 0; q <= sn; q++) { const zz = s.Z[q]; for (let i = 0; i < zz.length; i++) zmax = Math.max(zmax, Math.abs(zz[i])); }
    const zk = (G.r.s / 2 - 8) / zmax; // latent → px, fitted to the current spread
    const ZX = (v: number) => G.r.cx + v * zk, ZY = (v: number) => G.r.cy + v * zk;
    // trajectories in latent space (right): every point's path through training
    ctx.save();
    const stepEvery = Math.max(1, Math.round(sn / 40));
    const passes = [[0, 0.55, 0.45], [0.55, 0.85, 0.75], [0.85, 1, 1]];
    for (const [qa, qb, al] of passes) {
      const q1 = Math.min(sn, Math.max(1, Math.floor(sn * qb))), q0 = Math.min(Math.floor(sn * qa), q1 - 1 < 0 ? 0 : q1 - 1);
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        for (let q = q0; q <= q1; q += stepEvery) { const z = s.Z[Math.min(q, sn)]; const px = ZX(z[2 * i]), py = ZY(z[2 * i + 1]); q === q0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
        ctx.lineTo(ZX(s.Z[q1][2 * i]), ZY(s.Z[q1][2 * i + 1]));
        ctx.strokeStyle = y[i] ? rgba(C.oxblood, 0.34 * al) : rgba(C.ink, 0.26 * al); ctx.lineWidth = 0.75; ctx.stroke();
      }
    }
    const dot = (px: number, py: number, cls: number, r: number) => {
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7);
      if (cls) { ctx.fillStyle = C.ivory; ctx.fill(); ctx.strokeStyle = C.oxblood; ctx.lineWidth = 1.6; ctx.stroke(); }
      else { ctx.fillStyle = C.ink; ctx.fill(); }
    };
    for (let i = 0; i < n; i++) { dot(P(X[2 * i], lx), P(X[2 * i + 1], ly), y[i], 3.4); dot(ZX(Z[2 * i]), ZY(Z[2 * i + 1]), y[i], 3.8); }
    // hovered point: its whole path
    if (s.hover >= 0) {
      const i = s.hover;
      ctx.beginPath();
      for (let q = 0; q <= sn; q++) { const z = s.Z[q]; const px = ZX(z[2 * i]), py = ZY(z[2 * i + 1]); q === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
      ctx.strokeStyle = C.oxblood; ctx.lineWidth = 2; ctx.stroke();
      for (const [px, py] of [[P(X[2 * i], lx), P(X[2 * i + 1], ly)], [ZX(Z[2 * i]), ZY(Z[2 * i + 1])]]) { ctx.beginPath(); ctx.arc(px, py, 8, 0, 7); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.stroke(); }
    }
    ctx.restore();
    // measurements appear only while the visitor is over the figure
    if (s.over) {
      const acc = (() => { let ok = 0; for (let i = 0; i < n; i++) ok += (nets[0].predict(X[2 * i], X[2 * i + 1]) > 0.5 ? 1 : 0) === y[i] ? 1 : 0; return ok / n; })();
      ctx.fillStyle = rgba(C.ink, 0.8); ctx.font = "12px 'JetBrains Mono Variable', monospace";
      ctx.fillText(t({ fr: "espace d'entrée", en: "input space" }), gx0, ly - G.l.s / 2 - 10);
      ctx.fillText(t({ fr: "espace latent, réseau 1", en: "latent space, net 1" }), G.r.cx - G.r.s / 2, G.r.cy - G.r.s / 2 - 8);
      ctx.fillText(`epoch ${ep}/${MAX_EPOCH} · ${t({ fr: "précision", en: "accuracy" })} ${(acc * 100).toFixed(0)}% · ${ENSEMBLE} ${t({ fr: "réseaux", en: "nets" })}`, gx0, ly + G.l.s / 2 + 22);
      ctx.fillStyle = rgba(C.oxblood, 0.95);
      ctx.fillText(t({ fr: "ombre : désaccord entre les réseaux", en: "haze: the networks disagree" }), gx0, ly + G.l.s / 2 + 40);
      ctx.fillText(t({ fr: "trait : trajet d'un point pendant l'entraînement", en: "line: one point's path through training" }), G.r.cx - G.r.s / 2, G.r.cy + G.r.s / 2 + 20);
    }
    s.dirty = false;
  }, [t]);

  /* loop: train in small slices while active, redraw when something changed */
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const s = S.current;
      const run = (s.active || reduced) && (s.playing || s.drive) && s.epoch < MAX_EPOCH && s.view < 0;
      if (run) {
        const t0 = performance.now(), budget = reduced ? 14 : 7;
        while (performance.now() - t0 < budget && s.epoch < MAX_EPOCH) {
          for (const n of s.nets) s.loss = n.epoch(s.data.X, s.data.y, LR);
          s.epoch++;
          if (s.epoch % EVERY === 0) { record(s); }
        }
        setNSnap(s.snaps.length);
        s.dirty = true;
      }
      if (s.dirty) draw();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw, reduced]);
  useEffect(() => { S.current.dirty = true; draw(); }, [draw, t]);

  const onMove = (e: React.PointerEvent) => {
    const s = S.current;
    if (!cv.current) return;
    const p = pointerIn(cv.current, e, W, H);
    const k = G.l.s / 2.3, ly = G.l.cy, lx = G.l.cx;
    if (!s.snaps.length) return;
    const vw = viewOf(s);
    const sn = vw >= 0 ? Math.min(vw, s.snaps.length - 1) : s.snaps.length - 1;
    let zmax = 1e-6; for (let q = 0; q <= sn; q++) { const zz = s.Z[q]; for (let i = 0; i < zz.length; i++) zmax = Math.max(zmax, Math.abs(zz[i])); }
    const zk = (G.r.s / 2 - 8) / zmax;
    let best = -1, bd = 14 * 14;
    for (let i = 0; i < s.data.n; i++) {
      for (const [px, py] of [[lx + s.data.X[2 * i] * k, ly + s.data.X[2 * i + 1] * k], [G.r.cx + s.Z[sn][2 * i] * zk, G.r.cy + s.Z[sn][2 * i + 1] * zk]]) {
        const d = (px - p.x) ** 2 + (py - p.y) ** 2; if (d < bd) { bd = d; best = i; }
      }
    }
    if (best !== s.hover) { s.hover = best; s.dirty = true; }
  };

  const trained = nSnap - 1;
  return (
    <div className="absolute inset-0" onPointerMove={onMove} onPointerEnter={() => { S.current.over = true; S.current.dirty = true; }} onPointerLeave={() => { S.current.hover = -1; S.current.over = false; S.current.dirty = true; }}>
      <canvas ref={cv} width={W * SCALE} height={H * SCALE} className="h-full w-full" role="img" aria-label={t({ fr: "Cinq réseaux entraînés sur deux spirales : frontières de décision à gauche, trajectoires des plongements à droite", en: "Five networks trained on two spirals: decision boundaries on the left, embedding trajectories on the right" })} />
      {!drive && <div className="rh absolute right-0 top-[1%] flex items-center gap-5 text-foreground">
        <button type="button" className="text-link" aria-pressed={playing} onClick={() => { setView(-1); setPlaying((p) => !p); }}>{playing ? t({ fr: "pause", en: "pause" }) : t({ fr: "entraîner", en: "train" })}</button>
        <button type="button" className="text-link" onClick={() => { setView(-1); setPlaying(true); setSeed((x) => x + 1); }}>{t({ fr: "nouvelle graine", en: "new seed" })}</button>
        <label className="label flex items-center gap-2">
          {t({ fr: "époque", en: "epoch" })}
          <input type="range" className="range-b w-28" min={0} max={Math.max(1, trained)} step={1}
            value={view < 0 ? trained : Math.min(view, trained)} onChange={(e) => { setPlaying(false); setView(+e.target.value); S.current.dirty = true; }}
            aria-label={t({ fr: "Revoir l'entraînement à une époque donnée", en: "Review the training at a given epoch" })} />
        </label>
      </div>}
    </div>
  );
};
