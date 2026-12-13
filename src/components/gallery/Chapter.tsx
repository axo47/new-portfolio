import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cubicBezier, motion, motionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useLang } from "@/hooks/useLang";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { chapter, plates } from "@/data/gallery";
import { C, rgba } from "@/lib/palette";
import { tracePath } from "@/lib/gen/growth";
import { FILM_FRAMES, useGrowthFilm } from "./useGrowthFilm";
import { BEATS, BeatWords } from "./Beats";
import { VeinPiece, VEIN } from "./pieces/VeinPiece";
import { SheetsPiece, SHEETS } from "./pieces/SheetsPiece";
import { Latent } from "./plates/Latent";
import { Plan } from "./plates/Plan";
import { Services } from "./plates/Services";

/**
 * One stage, four beats. The pieces below never leave: each one enters on its own schedule, grows, drifts, shrinks to a margin and
 * fades while the next arrives, so at any moment two or three of them overlap at different scales. Nothing is a slide.
 * Native scroll only: the page is a tall section with a sticky stage, and the scroll position drives every transform.
 */
const ease = cubicBezier(0.65, 0, 0.35, 1);
const CHAPTER_VH = 740;
const GROW_END = 0.1;

/** [progress, x, y (centre, fraction of the viewport), scale, rotation°, opacity] */
type Key = [number, number, number, number, number, number];
interface PieceCfg { w: number; h: number; arm: number; drive: [number, number]; keys: Key[]; z: number }
const PIECES: Record<"vein" | "sheets" | "latent" | "plan" | "services", PieceCfg> = {
  vein: {
    w: VEIN.w, h: VEIN.h, arm: 0.04, drive: [0.12, 0.3], z: 1,
    keys: [[0.1, 0.5, 0.45, 0.94, 0, 0], [0.16, 0.5, 0.43, 1, 0, 1], [0.32, 0.5, 0.43, 1.04, 0, 1], [0.44, 0.44, 0.52, 1.22, 0, 0.22], [0.6, 0.36, 0.6, 1.4, 0, 0.05], [0.8, 0.3, 0.7, 1.55, 0, 0]],
  },
  sheets: {
    w: SHEETS.w, h: SHEETS.h, arm: 0.08, drive: [0.14, 0.31], z: 2,
    keys: [[0.13, 1.15, 0.9, 0.6, -20, 0], [0.2, 0.83, 0.62, 1.08, -6, 1], [0.32, 0.8, 0.6, 1.16, 0, 1], [0.38, 0.97, 0.16, 0.5, 9, 0.9], [0.55, 1.0, 0.08, 0.4, 14, 0.3], [0.72, 1.1, 0.02, 0.34, 18, 0]],
  },
  latent: {
    w: 1500, h: 620, arm: 0.26, drive: [0.36, 0.52], z: 3,
    keys: [[0.31, 0.62, 1.15, 0.7, 4, 0], [0.39, 0.5, 0.57, 1.08, 0, 1], [0.5, 0.5, 0.55, 1.1, 0, 1], [0.55, 0.42, 0.28, 0.9, -2, 0.3], [0.62, 0.3, 0.06, 0.62, -4, 0]],
  },
  plan: {
    w: 1640, h: 640, arm: 0.44, drive: [0.5, 0.72], z: 3,
    keys: [[0.49, 0.9, 1.15, 0.8, -4, 0], [0.57, 0.59, 0.58, 1, 0, 1], [0.7, 0.59, 0.56, 1.02, 0, 1], [0.78, 0.6, 0.82, 0.7, 2, 0.28], [0.9, 0.6, 1.02, 0.55, 2, 0]],
  },
  services: {
    w: 1250, h: 740, arm: 0.62, drive: [0.74, 0.9], z: 3,
    keys: [[0.68, 0.55, 1.2, 0.75, 3, 0], [0.77, 0.5, 0.56, 0.97, 0, 1], [0.9, 0.5, 0.55, 0.99, 0, 1], [0.95, 0.5, 0.42, 1.1, 0, 0]],
  },
};
const STOPS = [0.255, 0.445, 0.63, 0.835];

const useViewport = () => {
  const [v, setV] = useState({ w: typeof innerWidth === "undefined" ? 1440 : innerWidth, h: typeof innerHeight === "undefined" ? 900 : innerHeight });
  useEffect(() => {
    const on = () => setV({ w: innerWidth, h: innerHeight });
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  return v;
};

const Piece = ({ cfg, prog, vw, vh, u, children }: { cfg: PieceCfg; prog: MotionValue<number>; vw: number; vh: number; u: number; children: (s: { armed: boolean; live: boolean; drive: MotionValue<number>; size: number }) => ReactNode }) => {
  const ps = cfg.keys.map((k) => k[0]);
  const x = useTransform(prog, ps, cfg.keys.map((k) => k[1] * vw - (cfg.w * u) / 2), { ease });
  const y = useTransform(prog, ps, cfg.keys.map((k) => k[2] * vh - (cfg.h * u) / 2), { ease });
  const scale = useTransform(prog, ps, cfg.keys.map((k) => k[3]), { ease });
  const rotate = useTransform(prog, ps, cfg.keys.map((k) => k[4]), { ease });
  const opacity = useTransform(prog, ps, cfg.keys.map((k) => k[5]), { ease });
  const drive = useTransform(prog, cfg.drive, [0, 1], { clamp: true });
  const [armed, setArmed] = useState(prog.get() >= cfg.arm);
  const [live, setLive] = useState(false);
  useMotionValueEvent(prog, "change", (p) => { if (p >= cfg.arm) setArmed(true); });
  useMotionValueEvent(opacity, "change", (o) => setLive(o > 0.03));
  return (
    <motion.div className="absolute left-0 top-0" style={{ width: cfg.w * u, height: cfg.h * u, x, y, scale, rotate, opacity, zIndex: cfg.z, pointerEvents: live ? "auto" : "none", willChange: "transform, opacity" }}>
      {children({ armed, live, drive, size: u })}
    </motion.div>
  );
};

export const Chapter = () => {
  const { t } = useLang();
  const reduced = useReducedMotion();
  const { w: vw, h: vh } = useViewport();
  const spatial = vw >= 1000 && vh >= 620 && !reduced;
  const u = Math.min(1.6, Math.min(vw / 1440, vh / 900));
  const ref = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(-1);
  const [obstacle, setObstacle] = useState<{ x0: number; y0: number; x1: number; y1: number }[]>([]);

  const { scrollYProgress: prog } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useMotionValueEvent(prog, "change", (p) => {
    const idx = BEATS.findIndex((b) => p > (b.t[0] + b.t[1]) / 2 && p < b.t[3] - 0.02);
    setActive((a) => (a === idx ? a : idx));
  });

  const jump = useCallback((i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY + STOPS[i] * (el.offsetHeight - innerHeight);
    scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  }, [reduced]);
  const skip = () => document.getElementById("intersection")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });

  /* the opening: a line grows around the title, scrubbed by scroll */
  useEffect(() => {
    if (!spatial || !titleRef.current) return;
    const r = titleRef.current.getBoundingClientRect();
    setObstacle([{ x0: r.left - 24, y0: r.top - 24, x1: r.right + 24, y1: r.bottom + 24 }]);
  }, [spatial, vw, vh]);
  const draw = useCallback(() => {
    const cv = cvRef.current;
    if (!cv || !spatial) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const frames = film.current.frames;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!frames.length) return;
    const p = Math.min(1, Math.max(0, prog.get() / GROW_END));
    const f = frames[Math.min(frames.length - 1, Math.round(p * (FILM_FRAMES - 1)))];
    const dpr = cv.width / vw;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tracePath(ctx, f);
    ctx.fillStyle = rgba(C.rose, 0.7);
    ctx.fill();
    ctx.strokeStyle = rgba(C.oxblood, 0.85);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spatial, vw, prog]);
  const film = useGrowthFilm(vw, vh, obstacle, spatial && obstacle.length > 0, () => requestAnimationFrame(draw));
  useMotionValueEvent(prog, "change", () => requestAnimationFrame(draw));
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = vw * dpr; cv.height = vh * dpr;
    draw();
  }, [vw, vh, draw]);

  const titleO = useTransform(prog, [0, 0.02, GROW_END, 0.125], [0, 1, 1, 0]);
  const titleY = useTransform(prog, [GROW_END, 0.125], [0, -40]);
  const filmO = useTransform(prog, [0.09, 0.19], [1, 0]);
  const navO = useTransform(prog, [0.17, 0.23, 0.9, 0.94], [0, 1, 1, 0]);
  const outroO = useTransform(prog, [0.94, 0.985], [0, 1]);
  const outroY = useTransform(prog, [0.94, 0.985], [30, 0]);

  /* negative space for the veins: they grow around the first beat's words (in the vein piece's own coordinates) */
  const holes = useMemo<[number, number, number, number][]>(() => {
    const k = PIECES.vein.keys[1], ox = k[1] * vw - (VEIN.w * u) / 2, oy = k[2] * vh - (VEIN.h * u) / 2;
    const D = (x: number, y: number): [number, number] => [(x - ox) / u, (y - oy) / u];
    const a = D(0.03 * vw, 0.06 * vh), b = D(0.74 * vw, 0.36 * vh), c = D(0.03 * vw, 0.44 * vh), d = D(0.35 * vw, 0.96 * vh);
    return [[a[0], a[1], b[0], b[1]], [c[0], c[1], d[0], d[1]]];
  }, [vw, vh, u]);

  /* ── stacked layout: phones, short screens, reduced motion ───────────────────────────── */
  if (!spatial) {
    return (
      <section id="gallery" ref={ref} aria-label={t(chapter.title)} className="relative z-10 border-y border-foreground/80 bg-background/70 backdrop-blur-[1px]">
        <div className="container mx-auto px-6 py-12 md:px-12 md:py-16">
          <p className="label label-b text-primary">{t(chapter.label)}</p>
          <h2 className="font-display mt-3 max-w-[18ch] text-[clamp(2.4rem,7vw,4.4rem)] leading-[0.98]">{t(chapter.title)}</h2>
          <p className="prose-body mt-4 text-muted-foreground">{t(chapter.sub)}</p>
          <ol className="font-mono-math mt-4 space-y-1 text-[0.78rem] text-muted-foreground">
            {t(chapter.rules).map((r, i) => <li key={i}><span className="text-primary">{i + 1}.</span> {r}</li>)}
          </ol>
          <button onClick={skip} className="btn-b mt-6">{t(chapter.skip)}</button>
          <div className="mt-12 flex flex-col gap-20">
            {plates.map((p, i) => <StackedBeat key={p.id} i={i} />)}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="gallery" ref={ref} aria-label={t(chapter.title)} className="relative z-10" style={{ height: `${CHAPTER_VH}vh` }}>
      <div className="sticky top-0 h-screen overflow-hidden border-y border-foreground/80 bg-background/55">
        <motion.canvas ref={cvRef} aria-hidden="true" className="absolute inset-0 h-full w-full" style={{ opacity: filmO }} />

        {/* the opening: where the line grows around the text */}
        <motion.div ref={titleRef} style={{ opacity: titleO, y: titleY }} className="absolute left-[8vw] top-1/2 w-[min(34rem,42vw)] -translate-y-1/2">
          <p className="label label-b text-primary">{t(chapter.label)}</p>
          <h2 className="font-display mt-3 text-[clamp(2.6rem,4.6vw,4.6rem)] leading-[0.98]">{t(chapter.title)}</h2>
          <p className="prose-body mt-4 text-foreground/80">{t(chapter.sub)}</p>
          <ol className="font-mono-math mt-4 space-y-1 text-[0.78rem] text-muted-foreground">
            {t(chapter.rules).map((r, i) => <li key={i}><span className="text-primary">{i + 1}.</span> {r}</li>)}
          </ol>
          <p className="label mt-6 text-primary">{t(chapter.cue)} ↓</p>
        </motion.div>

        {/* the pieces */}
        <Piece cfg={PIECES.vein} prog={prog} vw={vw} vh={vh} u={u}>
          {({ armed, drive, size }) => <VeinPiece on={armed} drive={drive} size={size} holes={holes} />}
        </Piece>
        <Piece cfg={PIECES.sheets} prog={prog} vw={vw} vh={vh} u={u}>
          {({ armed, drive, size }) => <SheetsPiece on={armed} drive={drive} size={size} />}
        </Piece>
        <Piece cfg={PIECES.latent} prog={prog} vw={vw} vh={vh} u={u}>
          {({ armed, live, drive }) => armed ? <div className="scene absolute inset-0"><Latent active={live} reduced={reduced} w={PIECES.latent.w} h={PIECES.latent.h} drive={drive} /></div> : null}
        </Piece>
        <Piece cfg={PIECES.plan} prog={prog} vw={vw} vh={vh} u={u}>
          {({ armed, live, drive }) => armed ? <div className="scene absolute inset-0"><Plan active={live} reduced={reduced} w={PIECES.plan.w} h={PIECES.plan.h} drive={drive} /></div> : null}
        </Piece>
        <Piece cfg={PIECES.services} prog={prog} vw={vw} vh={vh} u={u}>
          {({ armed, live, drive }) => armed ? <div className="scene absolute inset-0"><Services active={live} reduced={reduced} w={PIECES.services.w} h={PIECES.services.h} drive={drive} /></div> : null}
        </Piece>

        {/* the words */}
        {plates.map((p, i) => <BeatWords key={p.id} i={i} prog={prog} u={u} vw={vw} vh={vh} />)}

        {/* the way back */}
        <motion.div style={{ opacity: outroO, y: outroY }} className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center">
          <p className="label label-b text-primary">{t(chapter.label)}</p>
          <p className="font-display mt-3 text-[clamp(2.4rem,5vw,4.6rem)] leading-none">{t(chapter.back)}</p>
          <p className="prose-body mt-4 max-w-[34ch] text-foreground/75">{t(chapter.backSub)}</p>
          <p className="label mt-6 text-primary">↓</p>
        </motion.div>

        {/* title strip: direct navigation to each beat */}
        <motion.nav aria-label={t(chapter.title)} style={{ opacity: navO }} className="absolute inset-x-0 top-0 z-20 flex items-baseline justify-center gap-8 px-6 pt-3">
          {plates.map((p, i) => (
            <button key={p.id} onClick={() => jump(i)} aria-current={active === i} className={`font-display text-[1.9rem] leading-none transition-opacity ${active === i ? "text-foreground" : "italic text-foreground/45 hover:text-foreground/80"}`}>
              {t(p.name)}
            </button>
          ))}
        </motion.nav>
        <motion.button onClick={skip} style={{ opacity: navO }} className="label absolute bottom-4 left-6 z-20 text-muted-foreground hover:text-foreground">[ {t(chapter.skip)} ]</motion.button>
      </div>
    </section>
  );
};

/* the same four pieces, one under another, each finished and still: phones, short screens, reduced motion */
const StackedBeat = ({ i }: { i: number }) => {
  const { t } = useLang();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const full = useMemo(() => motionValue(1), []);
  useEffect(() => {
    const check = () => { const r = ref.current?.getBoundingClientRect(); if (r) setOn(r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.15); };
    check();
    addEventListener("scroll", check, { passive: true }); addEventListener("resize", check);
    return () => { removeEventListener("scroll", check); removeEventListener("resize", check); };
  }, []);
  const p = plates[i];
  const w = Math.min(900, (typeof innerWidth === "undefined" ? 400 : innerWidth) - 48);
  const frame = (lw: number, lh: number, body: ReactNode) => <div className="scene relative mx-auto w-full max-w-[960px]" style={{ aspectRatio: `${lw} / ${lh}` }}>{body}</div>;
  const fig = [
    <>{<div style={{ WebkitMaskImage: "radial-gradient(ellipse at 42% 56%, #000 45%, transparent 78%)", maskImage: "radial-gradient(ellipse at 42% 56%, #000 45%, transparent 78%)" }}>{frame(1500, 1100, <VeinPiece on={on} drive={full} size={w / 1500} />)}</div>}{frame(900, 900, <SheetsPiece on={on} drive={full} size={w / 900} />)}</>,
    frame(900, 700, <Latent active={on} reduced={reduced} w={900} h={700} />),
    frame(900, 760, <Plan active={on} reduced={reduced} w={900} h={760} />),
    frame(900, 760, <Services active={on} reduced={reduced} w={900} h={760} />),
  ][i];
  return (
    <div ref={ref} className="flex flex-col gap-4">
      <p className="label text-primary">[ {p.roman} · {t(p.kind)} ]</p>
      <h3 className={`font-display leading-[0.92] ${i === 1 ? "italic" : ""}`} style={{ fontSize: "clamp(2.6rem, 11vw, 4.4rem)" }}>{t(p.name)}</h3>
      <p className="stand text-foreground" style={{ fontSize: "clamp(1.5rem, 6vw, 2.1rem)" }}>{t(p.stand)}</p>
      {fig}
      <p className="prose-body text-foreground/85">{t(p.text)}</p>
      <p className="text-foreground/60" style={{ fontSize: 14, lineHeight: 1.45 }}>{t(p.caption)}</p>
    </div>
  );
};
