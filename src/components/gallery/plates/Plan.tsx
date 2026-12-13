import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOnChange } from "../pieces/useOnChange";
import { useLang } from "@/hooks/useLang";
import { C, rgba } from "@/lib/palette";
import { measureChainJoin } from "@/lib/gen/relational";
import type { PlateProps } from "./types";

const SCALE = 1.5, N = 300;
const MINW = 3;
const REF = measureChainJoin(N, 8, 7); // the largest case fixes the width scale, so widths stay comparable between the two forms

/** node positions as fractions of the figure; the result ribbon leaves the figure on the right */
interface Node { id: string; label: string; fx: number; fy: number }
const NODES: Node[] = [
  { id: "R", label: "R", fx: 0.02, fy: 0.17 },
  { id: "S", label: "S", fx: 0.02, fy: 0.43 },
  { id: "T", label: "T", fx: 0.02, fy: 0.84 },
  { id: "J1", label: "R⋈S", fx: 0.34, fy: 0.27 },
  { id: "J2", label: "⋈T", fx: 0.62, fy: 0.5 },
  { id: "O", label: "", fx: 1.04, fy: 0.64 },
];
const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
const EDGES = [["R", "J1"], ["S", "J1"], ["J1", "J2"], ["T", "J2"], ["J2", "O"]] as const;
const sm = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

/**
 * A chain join drawn as threads. Every ribbon is a bundle of strands, and the number of strands in a ribbon is the number of values
 * it carries (fixed scale, as the cube root). One form is the flat join, the other the factorised one; the bundles thin out between them.
 */
export const Plan = ({ active, reduced, w: W, h: H, drive }: PlateProps) => {
  const { t } = useLang();
  const cv = useRef<HTMLCanvasElement>(null);
  const [fact, setFact] = useState(false);
  const userTouched = useRef(false);
  const [domain, setDomain] = useState(24);
  const m = useMemo(() => measureChainJoin(N, domain, 7), [domain]);
  const MAXW = H * 0.4;
  const widthOf = (cells: number) => Math.max(MINW, MAXW * Math.pow(cells / Math.max(REF.flatRST, 1), 0.36));
  const S = useRef({ active, fact, m, mix: 0, dirty: true, reduced, over: false, drive });
  Object.assign(S.current, { active, fact, m, reduced, drive });
  S.current.dirty = true;
  useOnChange(drive, () => { S.current.dirty = true; });

  const draw = useCallback((now: number) => {
    const cvs = cv.current, ctx = cvs?.getContext("2d");
    if (!cvs || !ctx) return;
    const s = S.current;
    const flat = [s.m.scan, s.m.scan, s.m.flatRS, s.m.scan, s.m.flatRST], fz = [s.m.scan, s.m.scan, s.m.factRS, s.m.scan, s.m.factRST];
    const target = s.drive ? sm(s.drive.get(), 0.45, 0.8) : s.fact ? 1 : 0;
    let moving = false;
    if (Math.abs(target - s.mix) > 0.002) { s.mix += (target - s.mix) * (s.drive ? 0.25 : 0.1); moving = true; } else s.mix = target;
    const mix = s.mix;
    const ws = flat.map((c, i) => widthOf(c) * (1 - mix) + widthOf(fz[i]) * mix);
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const X = (n: Node) => n.fx * W, Y = (n: Node) => n.fy * H;
    const time = now / 1000;
    EDGES.forEach(([a, b], i) => {
      const A = byId[a], B = byId[b], wd = ws[i];
      const x0 = X(A), y0 = Y(A), x1 = X(B), y1 = Y(B);
      const cx = (x1 - x0) * 0.55;
      const edge = (off: number, c = false) => { // one strand, offset across the ribbon
        ctx.beginPath(); ctx.moveTo(x0, y0 + off); ctx.bezierCurveTo(x0 + cx, y0 + off, x1 - cx, y1 + off, x1, y1 + off); if (c) ctx.stroke();
      };
      // the body of the ribbon, barely there
      ctx.beginPath();
      ctx.moveTo(x0, y0 - wd / 2); ctx.bezierCurveTo(x0 + cx, y0 - wd / 2, x1 - cx, y1 - wd / 2, x1, y1 - wd / 2);
      ctx.lineTo(x1, y1 + wd / 2); ctx.bezierCurveTo(x1 - cx, y1 + wd / 2, x0 + cx, y0 + wd / 2, x0, y0 + wd / 2); ctx.closePath();
      ctx.fillStyle = rgba(mix > 0.5 ? C.rose : C.stone, 0.26); ctx.fill();
      // strands
      const n = Math.max(3, Math.round(wd / 2.6));
      ctx.lineCap = "butt";
      for (let j = 0; j < n; j++) {
        const v = ((j + 0.5) / n - 0.5) * wd + (hash(i, j) - 0.5) * 1.4;
        ctx.setLineDash([]); ctx.lineWidth = 0.7;
        ctx.strokeStyle = rgba(C.ink, 0.42 * (1 - mix)); if (mix < 0.98) edge(v, true);
        ctx.strokeStyle = rgba(C.oxblood, 0.7 * mix); if (mix > 0.02) edge(v, true);
        if (j % 3 === 0) { // every third strand carries a travelling mark
          const len = 18 + hash(j, i) * 40, gap = 60 + hash(i + 3, j) * 120, sp = 40 + hash(j, i + 7) * 70;
          ctx.setLineDash([len, gap]); ctx.lineDashOffset = s.reduced ? 0 : -time * sp; ctx.lineWidth = 1.5;
          ctx.strokeStyle = rgba(C.ink, 0.85 * (1 - mix)); if (mix < 0.98) edge(v, true);
          ctx.strokeStyle = rgba(C.oxblood, mix); if (mix > 0.02) edge(v, true);
        }
      }
      ctx.setLineDash([]);
      // the two outer edges, in ink
      ctx.strokeStyle = rgba(C.ink, 0.5); ctx.lineWidth = 0.8; edge(-wd / 2, true); edge(wd / 2, true);
    });
    // operators: a small node and a name in the page's own italic
    ctx.textBaseline = "middle";
    NODES.forEach((n) => {
      if (n.id === "O") return;
      const x = X(n), y = Y(n);
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = C.ink; ctx.fill();
      ctx.fillStyle = C.ink; ctx.font = "italic 400 26px 'Libre Caslon Condensed', serif"; ctx.textAlign = n.id.length === 1 ? "left" : "center";
      ctx.fillText(n.label, n.id.length === 1 ? x + 14 : x, n.id.length === 1 ? y - 26 : n.id === "J2" ? y + Math.max(ws[2], ws[3]) / 2 + 34 : y - Math.max(ws[0], ws[1]) / 2 - 22);
    });
    // numbers appear only when the visitor is over the figure
    if (s.over) {
      const sizes = flat.map((c, i) => c * (1 - mix) + fz[i] * mix);
      ctx.font = "500 12px 'JetBrains Mono Variable', monospace"; ctx.textAlign = "center";
      EDGES.forEach(([, b], i) => {
        const x0 = X(byId[EDGES[i][0]]), y0 = Y(byId[EDGES[i][0]]), x1 = X(byId[b]), y1 = Y(byId[b]);
        const mx = (x0 + x1) / 2 + (b === "O" ? 40 : 0), my = (y0 + y1) / 2;
        const txt = `${Math.round(sizes[i]).toLocaleString("en")}`;
        const tw2 = ctx.measureText(txt).width;
        ctx.fillStyle = rgba(C.ivory, 0.92); ctx.fillRect(mx - tw2 / 2 - 5, my - 10, tw2 + 10, 20);
        ctx.fillStyle = C.ink; ctx.fillText(txt, mx, my);
      });
      const totF = s.m.scan * 3 + s.m.flatRS + s.m.flatRST, totQ = s.m.scan * 3 + s.m.factRS + s.m.factRST;
      ctx.textAlign = "left"; ctx.font = "12px 'JetBrains Mono Variable', monospace"; ctx.fillStyle = rgba(C.ink, 0.8);
      ctx.fillText(t({ fr: `valeurs transportées : à plat ${totF.toLocaleString("en")}, factorisé ${totQ.toLocaleString("en")} · ${N} lignes par relation · ${domain} valeurs de jointure`, en: `values carried: flat ${totF.toLocaleString("en")}, factorised ${totQ.toLocaleString("en")} · ${N} rows per relation · ${domain} join values` }), W * 0.17, H - 8);
    }
    s.dirty = moving || (!s.reduced && s.active);
  }, [t, domain, W, H]);

  // without a scroll drive, the first visit shows its own point: flat first, then the factorised form
  useEffect(() => {
    if (drive || !active || reduced || userTouched.current) return;
    const id = setTimeout(() => { if (!userTouched.current) setFact(true); }, 2600);
    return () => clearTimeout(id);
  }, [active, reduced, drive]);

  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => { raf = requestAnimationFrame(loop); const s = S.current; if (s.active || s.dirty) draw(now); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  const mixNow = fact ? 1 : 0;
  return (
    <div className="absolute inset-0" onPointerEnter={() => { S.current.over = true; S.current.dirty = true; }} onPointerLeave={() => { S.current.over = false; S.current.dirty = true; }}>
      <canvas ref={cv} width={W * SCALE} height={H * SCALE} className="h-full w-full" style={{ WebkitMaskImage: "linear-gradient(to right, #000 93%, transparent 100%)", maskImage: "linear-gradient(to right, #000 93%, transparent 100%)" }} role="img"
        aria-label={t({ fr: "Plan d'exécution d'une jointure en chaîne dessiné en fils : le nombre de fils de chaque ruban est le nombre de valeurs transportées, à plat ou en représentation factorisée", en: "Execution plan of a chain join drawn as threads: the number of strands in each ribbon is the number of values it carries, flat or in a factorised representation" })} />
      {!drive && (
        <p className="stand absolute bottom-[1%] left-0 text-[1.7rem] text-foreground" role="group" aria-label={t({ fr: "Représentation", en: "Representation" })}>
          <button type="button" aria-pressed={!fact} className={`italic underline-offset-4 ${!fact ? "underline decoration-primary decoration-2" : "text-foreground/55 hover:text-foreground"}`} onClick={() => { userTouched.current = true; setFact(false); }}>{t({ fr: "à plat", en: "flat" })}</button>
          <span className="mx-3 text-foreground/40">/</span>
          <button type="button" aria-pressed={fact} className={`italic underline-offset-4 ${fact ? "underline decoration-primary decoration-2" : "text-foreground/55 hover:text-foreground"}`} onClick={() => { userTouched.current = true; setFact(true); }}>{t({ fr: "factorisé", en: "factorised" })}</button>
        </p>
      )}
      {!drive && mixNow >= 0 && (
        <label className="rh label absolute right-0 top-[2%] flex items-center gap-2 text-foreground">
          {t({ fr: "multiplication", en: "fan-out" })}
          <input type="range" className="range-b w-28" min={8} max={150} step={1} value={158 - domain}
            onChange={(e) => { userTouched.current = true; setDomain(158 - +e.target.value); }} aria-label={t({ fr: "Nombre de valeurs distinctes de la clé de jointure", en: "Number of distinct join-key values" })} />
        </label>
      )}
    </div>
  );
};
