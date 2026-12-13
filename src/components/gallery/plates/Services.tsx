import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/hooks/useLang";
import { C, rgba } from "@/lib/palette";
import { mulberry32 } from "@/lib/gen/rng";
import { useOnChange } from "../pieces/useOnChange";
import type { PlateProps } from "./types";

/**
 * A generic request path (gateway → tier A → tier B → store) as a discrete-time queueing simulation:
 * each node serves one request at a time at a fixed rate, holds a bounded queue, and routes to the least-loaded healthy
 * node of the next tier. Taking a node down drops what it held; its siblings absorb the traffic until their queues fill.
 * Illustration of the pattern only, not a model of any real system.
 */
const SCALE = 1.5;
interface N { id: string; label: string; fx: number; fy: number; x: number; y: number; tier: number; mu: number; cap: number; up: boolean; queue: Tok[]; serving: Tok | null; remain: number }
interface Tok { fid: string; wait: number; enter: number; id: number; from: { x: number; y: number }; to: string; u: number; born: number; node: string | null; dead: number; tier: number }
const mk = (id: string, label: string, fx: number, fy: number, tier: number, mu: number, cap: number) => ({ id, label, fx, fy, tier, mu, cap });
const SPEC: Omit<N, "x" | "y" | "up" | "queue" | "serving" | "remain">[] = [
  mk("G", "gateway", 0.15, 0.5, 0, 260, 30),
  mk("A1", "A·1", 0.37, 0.12, 1, 42, 12), mk("A2", "A·2", 0.4, 0.38, 1, 42, 12), mk("A3", "A·3", 0.36, 0.64, 1, 42, 12), mk("A4", "A·4", 0.41, 0.9, 1, 42, 12),
  mk("B1", "B·1", 0.63, 0.2, 2, 42, 12), mk("B2", "B·2", 0.6, 0.45, 2, 42, 12), mk("B3", "B·3", 0.65, 0.7, 2, 42, 12), mk("B4", "B·4", 0.61, 0.92, 2, 42, 12),
  mk("S1", "store", 0.88, 0.34, 3, 150, 30), mk("S2", "replica", 0.9, 0.7, 3, 150, 30),
];
const CLIENT_F = { x: 0.015, y: 0.5 };
const TRAVEL = 0.6;
const EDGES: [string, string][] = SPEC.flatMap((a) => SPEC.filter((b) => b.tier === a.tier + 1).map((b) => [a.id, b.id] as [string, string]));

const fresh = (W: number, H: number) => SPEC.map((s) => ({ ...s, x: s.fx * W, y: s.fy * H, up: true, queue: [] as Tok[], serving: null as Tok | null, remain: 0 }));

export const Services = ({ active, reduced, w: W, h: H, drive }: PlateProps) => {
  const { t } = useLang();
  const CLIENT = { x: CLIENT_F.x * W, y: CLIENT_F.y * H };
  const cv = useRef<HTMLCanvasElement>(null);
  const [load, setLoad] = useState(100);
  const [playing, setPlaying] = useState(!reduced);
  const [down, setDown] = useState<Record<string, boolean>>({});
  const sim = useRef({
    nodes: fresh(W, H), toks: [] as Tok[], time: 0, nextId: 1, rnd: mulberry32(11), done: [] as { t: number; lat: number }[], dropped: [] as number[], arrived: [] as number[],
    rate: 100, playing: !reduced, active, dirty: true, over: false, drive: undefined as PlateProps["drive"], touched: false, edge: {} as Record<string, number>,
  });
  Object.assign(sim.current, { playing, active, drive, rate: load });
  useOnChange(drive, () => { sim.current.dirty = true; });

  /** least-loaded healthy node of a tier; load counts what is queued, in service, and already on its way */
  const route = (tier: number): N | null => {
    const s = sim.current, inflight: Record<string, number> = {};
    for (const k of s.toks) if (k.node === null && !k.dead) inflight[k.to] = (inflight[k.to] ?? 0) + 1;
    let best: N | null = null, bl = 1e9;
    for (const n of s.nodes) if (n.tier === tier && n.up) { const l = n.queue.length + (n.serving ? 1 : 0) + (inflight[n.id] ?? 0); if (l < bl) { bl = l; best = n; } }
    return best;
  };

  const step = useCallback((dt: number) => {
    const s = sim.current, by = (id: string) => s.nodes.find((n) => n.id === id)!;
    s.time += dt;
    for (const k in s.edge) s.edge[k] *= 0.993;
    // arrivals: Poisson (a whole number of requests per tick plus a Bernoulli remainder)
    const lam = s.rate * dt;
    let arrivals = Math.floor(lam);
    if (s.rnd() < lam - arrivals) arrivals++;
    for (let a = 0; a < arrivals; a++) { s.toks.push({ id: s.nextId++, fid: "C", from: CLIENT, to: "G", u: 0, born: s.time, node: null, dead: 0, tier: 0, wait: 0, enter: 0 }); s.arrived.push(s.time); }
    for (const k of s.toks) {
      if (k.dead) continue;
      if (k.node === null) {
        k.u += dt / TRAVEL;
        if (k.u >= 1) {
          const n = by(k.to);
          if (!n.up || n.queue.length >= n.cap) { k.dead = s.time; s.dropped.push(s.time); }
          else { n.queue.push(k); k.node = n.id; k.enter = s.time; }
        }
      }
    }
    for (const n of s.nodes) {
      if (!n.up) continue;
      if (!n.serving && n.queue.length) { n.serving = n.queue.shift()!; n.remain = 1 / n.mu; }
      if (!n.serving) continue;
      n.remain -= dt;
      // a fast node can finish several requests in one tick: carry the leftover time over
      while (n.serving && n.remain <= 0) {
        const k = n.serving;
        k.wait += s.time - k.enter;
        if (n.tier === 3) { k.dead = -1; s.done.push({ t: s.time, lat: k.wait }); }
        else {
          const nx = route(n.tier + 1);
          if (!nx) { k.dead = s.time; s.dropped.push(s.time); }
          else { k.from = { x: n.x, y: n.y }; k.fid = n.id; k.to = nx.id; k.u = 0; k.node = null; const key = `${n.id}>${nx.id}`; s.edge[key] = (s.edge[key] ?? 0) + 1; }
        }
        if (n.queue.length) { n.serving = n.queue.shift()!; n.remain += 1 / n.mu; } else { n.serving = null; n.remain = 0; }
      }
    }
    s.toks = s.toks.filter((k) => k.dead === 0 || (k.dead > 0 && s.time - k.dead < 0.6));
    const cut = s.time - 5;
    s.done = s.done.filter((d) => d.t > cut); s.dropped = s.dropped.filter((d) => d > cut); s.arrived = s.arrived.filter((d) => d > cut);
    s.dirty = true;
  }, [CLIENT.x, CLIENT.y]);

  /** a request on its way: along a gentle curve, with a short tail */
  const bend = (a: { x: number; y: number }, b: { x: number; y: number }, sgn: number) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    return { x: mx - dy * 0.16 * sgn, y: my + dx * 0.16 * sgn };
  };
  const at = (a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, u: number) => {
    const k = 1 - u; return { x: k * k * a.x + 2 * k * u * c.x + u * u * b.x, y: k * k * a.y + 2 * k * u * c.y + u * u * b.y };
  };

  const draw = useCallback(() => {
    const cvs = cv.current, ctx = cvs?.getContext("2d");
    if (!cvs || !ctx) return;
    const s = sim.current, by = (id: string) => s.nodes.find((n) => n.id === id)!;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const dr = s.drive ? s.drive.get() : 1;
    const grow = s.drive ? Math.min(1, dr / 0.25) : 1; // the graph draws itself in at the start of its beat
    const sg = (i: number) => (i % 2 ? 1 : -1) * (0.7 + (i % 5) * 0.14);
    // edges, weighted by how much has recently travelled along them
    const gate = by("G");
    ctx.lineCap = "round";
    ctx.strokeStyle = rgba(C.ink, 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(CLIENT.x, CLIENT.y); ctx.lineTo(gate.x, gate.y); ctx.stroke();
    EDGES.forEach(([a, b], i) => {
      const A = by(a), B = by(b), dead = !A.up || !B.up, e = s.edge[`${a}>${b}`] ?? 0;
      const stop = Math.max(0, Math.min(1, grow * 1.25 - A.tier * 0.15));
      if (stop <= 0) return;
      for (let h = 0; h < 3; h++) { // each link is a small bundle of hairlines with slightly different bends
        const c = bend(A, B, sg(i) * (0.55 + h * 0.5));
        ctx.strokeStyle = dead ? rgba(C.oxblood, 0.55) : rgba(C.ink, 0.1 + Math.min(0.36, e * 0.03)); ctx.lineWidth = dead ? 0.8 : 0.55 + Math.min(1.5, e * 0.07); ctx.setLineDash(dead ? [2, 6] : []);
        ctx.beginPath(); ctx.moveTo(A.x, A.y);
        const q = at(A, c, B, stop);
        ctx.quadraticCurveTo(A.x + (c.x - A.x) * stop, A.y + (c.y - A.y) * stop, q.x, q.y); ctx.stroke();
      }
    });
    ctx.setLineDash([]);
    // requests, each with a short tail
    for (const k of s.toks) {
      if (k.node !== null || k.dead) {
        if (k.dead > 0) { const a = 1 - (s.time - k.dead) / 0.6; const n = by(k.to); ctx.strokeStyle = rgba(C.oxblood, a); ctx.lineWidth = 1.6; const r = 5 + (1 - a) * 12; ctx.beginPath(); ctx.moveTo(n.x - r, n.y - r - 30); ctx.lineTo(n.x + r, n.y + r - 30); ctx.moveTo(n.x + r, n.y - r - 30); ctx.lineTo(n.x - r, n.y + r - 30); ctx.stroke(); }
        continue;
      }
      const B = by(k.to), A = k.fid === "C" ? CLIENT : by(k.fid);
      const ei = EDGES.findIndex(([a, b]) => a === k.fid && b === k.to);
      const c = k.fid === "C" ? { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 } : bend(A, B, sg(Math.max(0, ei)) * 1.05);
      const ease = (u: number) => u * u * (3 - 2 * u);
      const u = ease(k.u);
      for (let q = 0; q < 5; q++) {
        const p = at(A, c, B, Math.max(0, ease(Math.max(0, k.u - q * 0.035))));
        ctx.fillStyle = rgba(C.ink, 0.85 - q * 0.17); ctx.beginPath(); ctx.arc(p.x, p.y, 2.3 - q * 0.3, 0, 7); ctx.fill();
      }
      void u;
    }
    // services: a dot, a halo that swells with its queue
    ctx.textBaseline = "alphabetic";
    for (const n of s.nodes) {
      const fill = n.queue.length / n.cap, hot = fill > 0.7;
      const R0 = n.tier === 0 || n.tier === 3 ? 13 : 8, appear = Math.max(0, Math.min(1, grow * 1.4 - n.tier * 0.18));
      if (appear <= 0) continue;
      ctx.globalAlpha = appear;
      if (n.up) {
        ctx.beginPath(); ctx.arc(n.x, n.y, R0 + 4 + n.queue.length * 2.1, 0, 7); ctx.fillStyle = rgba(hot ? C.oxblood : C.ink, 0.07 + fill * 0.12); ctx.fill();
        ctx.strokeStyle = hot ? C.oxblood : rgba(C.ink, 0.5); ctx.lineWidth = hot ? 1.6 : 0.8; ctx.stroke();
        ctx.beginPath(); ctx.arc(n.x, n.y, R0, 0, 7); ctx.fillStyle = hot ? C.oxblood : C.ink; ctx.fill();
        if (n.serving) { ctx.beginPath(); ctx.arc(n.x, n.y, R0 * 0.38, 0, 7); ctx.fillStyle = C.ivory; ctx.fill(); }
      } else {
        ctx.beginPath(); ctx.arc(n.x, n.y, R0 + 6, 0, 7); ctx.setLineDash([3, 4]); ctx.strokeStyle = C.oxblood; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(n.x - 6, n.y - 6); ctx.lineTo(n.x + 6, n.y + 6); ctx.moveTo(n.x + 6, n.y - 6); ctx.lineTo(n.x - 6, n.y + 6); ctx.stroke();
      }
      if (n.tier === 0 || n.id === "S1" || s.over) { ctx.textAlign = "center"; ctx.fillStyle = rgba(C.ink, 0.9); ctx.font = "italic 400 23px 'Libre Caslon Condensed', serif"; ctx.fillText(n.label, n.x, n.y - R0 - 16 - n.queue.length * 1.2); }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = rgba(C.ink, 0.9); ctx.font = "italic 400 23px 'Libre Caslon Condensed', serif"; ctx.textAlign = "left"; ctx.fillText(t({ fr: "requêtes", en: "requests" }), CLIENT.x, CLIENT.y - 18);
    // one sentence instead of a metrics panel: shown on hover, and whenever something is down
    const anyDown = s.nodes.some((n) => !n.up);
    if (s.over || anyDown) {
      const thr = s.done.length / 5, drop = s.dropped.length, arr = Math.max(1, s.arrived.length), lost = Math.round((drop / arr) * 100);
      ctx.textAlign = "left"; ctx.fillStyle = lost > 4 ? C.oxblood : rgba(C.ink, 0.85);
      ctx.font = "italic 400 26px 'Libre Caslon Condensed', serif";
      const line = lost > 4
        ? t({ fr: `${lost} % des requêtes sont perdues : les files qui restent sont pleines.`, en: `${lost}% of requests are being lost: the queues that remain are full.` })
        : t({ fr: `${thr.toFixed(0)} requêtes par seconde passent, aucune n'est perdue.`, en: `${thr.toFixed(0)} requests a second get through, none are lost.` });
      let row = "", yy = H * 0.1;
      for (const word of line.split(" ")) { const tryRow = row ? row + " " + word : word; if (ctx.measureText(tryRow).width > W * 0.25 && row) { ctx.fillText(row, 0, yy); yy += 30; row = word; } else row = tryRow; }
      ctx.fillText(row, 0, yy);
    }
    s.dirty = false;
  }, [t, W, H, CLIENT.x, CLIENT.y]);

  useEffect(() => {
    // a few seconds of warm-up so the first frame already shows queues, not an empty graph
    const s = sim.current;
    if (s.time === 0) for (let i = 0; i < 300; i++) step(1 / 60);
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (s.drive && !s.touched) { // scripted: services go down one after another in the middle of the beat, then come back
        const d = s.drive.get(), plan: [string, number, number][] = [["A1", 0.34, 0.86], ["B3", 0.5, 0.86], ["A3", 0.62, 0.86]];
        for (const [id, on, off] of plan) { const n = s.nodes.find((x) => x.id === id)!, want = d > on && d < off; if (want === n.up) toggleRef.current(id); }
      }
      if (s.active && s.playing) { for (let n = Math.ceil(dt * 60); n > 0; n--) step(1 / 60); }
      if (s.dirty) draw();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [step, draw]);
  useEffect(() => { sim.current.dirty = true; }, [t]);

  const toggle = (id: string) => {
    const n = sim.current.nodes.find((x) => x.id === id)!;
    n.up = !n.up;
    if (!n.up) { for (const k of n.queue) { k.dead = sim.current.time; sim.current.dropped.push(sim.current.time); } n.queue = []; if (n.serving) { n.serving.dead = sim.current.time; sim.current.dropped.push(sim.current.time); n.serving = null; } }
    setDown((d) => ({ ...d, [id]: !n.up }));
    sim.current.dirty = true;
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  const reset = () => { const s = sim.current; s.nodes = fresh(W, H); s.toks = []; s.done = []; s.dropped = []; s.arrived = []; s.edge = {}; s.time = 0; for (let i = 0; i < 300; i++) step(1 / 60); setDown({}); s.dirty = true; };

  return (
    <div className="absolute inset-0" onPointerEnter={() => { sim.current.over = true; sim.current.dirty = true; }} onPointerLeave={() => { sim.current.over = false; sim.current.dirty = true; }}>
      <canvas ref={cv} width={W * SCALE} height={H * SCALE} className="h-full w-full" role="img"
        aria-label={t({ fr: "Simulation générique d'un chemin de requêtes à travers une passerelle, deux services A, deux services B et un stockage. Illustration d'un motif, pas le système d'une entreprise.", en: "Generic simulation of a request path through a gateway, two A services, two B services and a store. An illustration of a pattern, not any company's system." })} />
      {SPEC.filter((n) => n.tier > 0 && n.tier < 3).map((n) => (
        <button key={n.id} type="button" aria-pressed={!!down[n.id]}
          aria-label={`${down[n.id] ? t({ fr: "Remettre en service", en: "Bring back up" }) : t({ fr: "Mettre hors service", en: "Take down" })} ${n.label}`}
          onClick={() => { sim.current.touched = true; toggle(n.id); }} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-offset-4"
          style={{ left: `${n.fx * 100}%`, top: `${n.fy * 100}%`, width: "6%", aspectRatio: "1", cursor: "pointer" }} />
      ))}
      {!drive && (
        <div className="rh absolute left-0 top-0 flex flex-wrap items-center gap-x-5 gap-y-1 text-foreground">
          <button type="button" className="text-link" aria-pressed={playing} onClick={() => setPlaying((p) => !p)}>{playing ? t({ fr: "pause", en: "pause" }) : t({ fr: "lecture", en: "play" })}</button>
          <button type="button" className="text-link" onClick={reset}>{t({ fr: "réinitialiser", en: "reset" })}</button>
          <label className="label flex items-center gap-2">
            {t({ fr: "charge", en: "load" })}
            <input type="range" className="range-b w-28" min={20} max={110} step={1} value={load} onChange={(e) => setLoad(+e.target.value)} aria-label={t({ fr: "Requêtes par seconde", en: "Requests per second" })} />
          </label>
        </div>
      )}
    </div>
  );
};
