import { useEffect, useRef, useState } from "react";
import { useLang } from "@/hooks/useLang";
import { clamp, clean, gsap, lerp, prefersReduced, smooth } from "./gsap";
import photo from "@/assets/profile-photo.jpeg";

/**
 * Chapter 1. The MacBook is the introduction.
 * A pre-rendered image sequence (public/seq/mac, 120 frames, rendered offline from a procedural model) is drawn to a canvas and scrubbed by
 * native scroll with the GSAP imageSequenceScrub technique: a fractional `playhead.frame` tween (neighbouring frames cross-faded), driven by ScrollTrigger scrub.
 * Scrolling down advances, up reverses, stopping stops. Reduced motion: one still frame, nothing pinned.
 */
const SCROLL = 6.4; // viewport heights of scroll that the sequence is spread over
interface Meta { n: number; w: number; h: number; frames: { c: number[]; s: number[][]; m: number; th: number }[] }

/** The intro says one thing: the name, centred at the top. Everything else (photograph, summary, links) comes after, in the page. */
export const IntroCopy = () => (
  <h1 className="font-academic text-center text-[2.7rem] leading-[1] tracking-tight min-[400px]:text-[3.2rem] sm:text-6xl xl:text-7xl 2xl:text-[6rem]">Kevin Ezzedine</h1>
);

export const MacIntro = () => {
  const { t } = useLang();
  const root = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(() => prefersReduced());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduced = prefersReduced();
    setStill(reduced);
    const canvas = cv.current!, ctx = canvas.getContext("2d")!;
    const small = innerWidth < 900;
    const dir = `${import.meta.env.BASE_URL}seq/mac/${small ? "sm" : "lg"}/`;
    let meta: Meta | null = null, N = 180, dead = false, shown = "";
    const shDir = `${import.meta.env.BASE_URL}seq/mac/sh/`;
    const imgs: (HTMLImageElement | undefined)[] = [], shadows: (HTMLImageElement | undefined)[] = [];
    const loaded: boolean[] = [];
    let cw = 0, ch = 0, dpr = 1;

    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5, 2000 / Math.max(canvas.clientWidth, 1));   // frames are 1920 px wide: more backing pixels only cost fill-rate
      cw = canvas.clientWidth; ch = canvas.clientHeight;
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
      shown = "";
    };

    /** frame pixel → viewport pixel, with the cover fit and (on tall screens) a crop that follows the MacBook */
    const mapper = (i: number) => {
      const W = meta?.w ?? 1920, H = meta?.h ?? 1080;
      const s = Math.max(cw / W, ch / H), tall = clamp((1.35 - cw / ch) / 0.5);
      const f0 = Math.min(N - 1, Math.max(0, Math.floor(i))), f1 = Math.min(N - 1, f0 + 1);   // the playhead is fractional: interpolate the Mac's x between frames
      const mx = meta ? lerp(meta.frames[f0]?.m ?? W / 2, meta.frames[f1]?.m ?? W / 2, i - f0) : W / 2;
      const focus = lerp(W / 2, mx, tall);
      const pull = -0.2 * cw * (1 - tall) * (1 - smooth(i / Math.max(1, N - 1), 0, 0.5)); // base pose: the laptop sits nearer the middle of the page
      const lift = -0.13 * ch * (1 - smooth(i / Math.max(1, N - 1), 0, 0.5)); // base pose: also nearer the vertical middle, under the name
      const ox = -clamp(focus * s - cw / 2, 0, Math.max(0, W * s - cw)) + pull, oy = -(H * s - ch) / 2 + lift;
      return { s, ox, oy, P: (p: number[]) => ({ x: p[0] * s + ox, y: p[1] * s + oy }) };
    };

    const nearest = (i: number) => { for (let d = 0; d < N; d++) { if (loaded[i - d]) return i - d; if (loaded[i + d]) return i + d; } return -1; };

    /* The laptop is always one single, sharp frame (the nearest one): cross-fading two renders of a moving lid shows a double edge when the
       scroll is slow. Only the soft floor shadow is blended between neighbours, where a blend cannot be seen. */
    const paint = (f: number) => {
      const f0 = Math.floor(f), f1 = Math.min(N - 1, f0 + 1), a = f - f0;
      const k0 = nearest(f0), k1 = nearest(f1), kl = nearest(Math.round(f)); if (k0 < 0 || kl < 0) return;
      const mix = k1 !== k0 && a > 0.015 ? Math.round(a * 32) / 32 : 0;
      const key = `${kl}|${k0}|${k1}|${mix}|${Math.round(f * 20)}`;
      if (key === shown) return;
      shown = key;
      const m = mapper(f), W = meta?.w ?? 1920, H = meta?.h ?? 1080;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      const s0 = shadows[k0], s1 = shadows[k1];
      if (s0) { ctx.globalAlpha = 1 - mix; ctx.drawImage(s0, m.ox, m.oy, W * m.s, H * m.s); }
      if (s1 && mix > 0) { ctx.globalAlpha = mix; ctx.drawImage(s1, m.ox, m.oy, W * m.s, H * m.s); }
      ctx.globalAlpha = 1;
      ctx.drawImage(imgs[kl]!, m.ox, m.oy, W * m.s, H * m.s);
    };

    const choreo = (frame: number) => {
      const p = frame / (N - 1);
      // overlay copy leaves as the lid starts to rise
      if (copy.current) {
        const o = 1 - smooth(p, 0.07, 0.2);
        copy.current.style.opacity = String(o); copy.current.style.transform = `translate3d(${(-50 * (1 - o)).toFixed(1)}px,0,0)`;
        copy.current.style.visibility = o < 0.01 ? "hidden" : "visible";
      }
      cv.current!.style.opacity = String(1 - smooth(p, 0.93, 1));
    };

    const state = { frame: 0 };
    const cleanups: (() => void)[] = [];
    const render = () => { paint(state.frame); choreo(state.frame); };

    /* Every time the page is opened at the top: play the opening once on its own (lid up, desktop, the previous site's window), then come
       back to this closed base, so the beginning can always be seen again. Time-driven, never moves the page; any scroll, key, touch or
       click hands control back at once. Skipped for deep links, when the page is already scrolled, and under reduced motion. */
    const firstVisitDemo = () => {
      if (scrollY > 4 || location.hash) return;
      const d = { f: 0 }, peak = 0.7 * (N - 1);
      const put = () => { state.frame = d.f; render(); };
      const tl = gsap.timeline({ delay: 0.5, onUpdate: put })
        .to(d, { f: peak, duration: 3.6, ease: "power2.inOut" })
        .to(d, { f: peak, duration: 0.7 })
        .to(d, { f: 0, duration: 1.8, ease: "power2.inOut" });
      const stop = () => { tl.kill(); off(); };
      const back = () => { tl.kill(); off(); if (scrollY < 2 && d.f > 0.5) gsap.to(d, { f: 0, duration: 0.5, ease: "power2.out", onUpdate: put }); };
      const onScroll = () => { if (scrollY > 2) stop(); };
      const off = () => { for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) removeEventListener(ev, back); removeEventListener("scroll", onScroll); };
      for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(ev, back, { passive: true });
      addEventListener("scroll", onScroll, { passive: true });
      tl.eventCallback("onComplete", off);
      cleanups.push(() => { tl.kill(); off(); });
    };
    const loadOrder = (n: number) => { const o: number[] = [0, n - 1]; for (let step = 32; step >= 1; step = step >> 1) for (let i = 0; i < n; i += step) if (!o.includes(i)) o.push(i); return o; };
    const loadImg = (url: string) => new Promise<HTMLImageElement | undefined>((res) => { const im = new Image(); im.decoding = "async"; im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => res(im)); }; im.onerror = () => res(undefined); im.src = url; });
    const load = async (i: number) => { const n = String(i).padStart(3, "0"); const [a, b] = await Promise.all([loadImg(`${dir}${n}.webp`), loadImg(`${shDir}${n}.webp`)]); if (a) { imgs[i] = a; loaded[i] = true; } shadows[i] = b; };

    size();
    const ro = new ResizeObserver(() => { size(); render(); });
    ro.observe(canvas);

    const metaReady = fetch(`${import.meta.env.BASE_URL}seq/mac/meta.json`).then((r) => r.json()).then((m: Meta) => { meta = m; N = m.n; shown = ""; render(); }).catch(() => {});
    let ctxG: gsap.Context | null = null;
    (async () => {
      await load(0); await metaReady; if (dead) return; setReady(true); render();
      if (reduced) { const f = Math.round(0.7 * (N - 1)); state.frame = f; await load(f); render(); return; }
      ctxG = gsap.context(() => {
        gsap.to(state, { frame: N - 1, ease: "none", onUpdate: render,
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.6 } });
      }, root);
      const order = loadOrder(N);
      let demoStarted = false, count = 1;
      for (let j = 0; j < order.length; j += 6) {   // six at a time, coarse frames first
        if (dead) return;
        const batch = order.slice(j, j + 6).filter((i) => !loaded[i]);
        await Promise.all(batch.map((i) => load(i)));
        count += batch.length; render();
        if (!demoStarted && count >= Math.ceil(N / 8)) { demoStarted = true; firstVisitDemo(); }
      }
      render();
    })();

    return () => { dead = true; ro.disconnect(); ctxG?.revert(); cleanups.forEach((c) => c()); };
  }, []);

  return (
    <section ref={root} id="top" aria-label="Kevin Ezzedine" className="relative" style={still ? undefined : { height: `${(1 + SCROLL) * 100}svh` }}>
      <div className={still ? "relative min-h-svh overflow-hidden" : "sticky top-0 h-svh overflow-hidden"}>
        <canvas ref={cv} aria-hidden="true" className="absolute inset-0 h-full w-full" style={{ opacity: ready ? 1 : 0 }} />
        <div className="container pointer-events-none relative z-10 mx-auto flex h-full justify-center px-6 pt-[9svh] md:px-12 md:pt-[7svh]">
          <div ref={copy} className="pointer-events-auto will-change-transform"><IntroCopy /></div>
        </div>
      </div>
    </section>
  );
};
