import { useEffect, useRef, useState } from "react";
import { ui } from "@/data/content";
import { useLang } from "@/hooks/useLang";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SectionLabel } from "@/components/portfolio/shared";
import { ScrollTrigger } from "./gsap";
import { LeftPage, RightPage } from "./book/Spread";
import { canAnimateBook, spreadBox } from "./book/layout";
import type { BookHandle } from "./book/bookScene";

/**
 * Contact: a hardcover book that opens as you scroll and settles on a correspondence spread.
 *  - left page: email, LinkedIn, GitHub, CV (real links); right page: contact.tex, the LaTeX source
 *  - the book is a lazy Three.js chunk drawn on a canvas (decor, aria-hidden); the pages are HTML laid over it
 *  - `#contact` points to the end of the scroll range: a link to Contact lands on the open spread, no animation to wait for
 *  - focusing any link jumps to that open state, so keyboard users never tab into an invisible page
 *  - reduced motion, phones, short windows and no WebGL: the same two pages as a plain static book (below)
 */

const RANGE = 2.1; // scroll distance of the opening, in screen heights
const OPEN_AT = 0.84; // progress at which the pages are fully readable

const Credit = ({ className = "" }: { className?: string }) => (
  <p className={`font-mono-math text-[11px] leading-snug text-muted-foreground ${className}`}>
    3D: “MacBook Pro M3 16-inch 2024” by{" "}
    <a href="https://sketchfab.com/3d-models/macbook-pro-m3-16-inch-2024-8e34fc2b303144f78490007d91ff57c4" target="_blank" rel="noopener noreferrer" className="underline decoration-primary/40 underline-offset-2 hover:text-primary">jackbaeten</a>{" "}
    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline decoration-primary/40 underline-offset-2 hover:text-primary">CC BY 4.0</a>), rigged by William Laverty (MIT), modified.
  </p>
);

const StaticBook = () => {
  const { t } = useLang();
  return (
    <footer id="contact" className="relative py-10 md:py-14">
      <div className="container mx-auto px-6 md:px-12">
        <SectionLabel label={t(ui.contact.label)} />
        <div className="mx-auto max-w-5xl overflow-hidden rounded-[3px] border border-border border-t-[6px] border-t-primary bg-[#FBF9F4] shadow-[0_18px_40px_-24px_rgba(25,25,25,0.45)]">
          <div className="grid text-[15px] md:grid-cols-2 sm:text-[16px]">
            <div className="min-w-0 md:min-h-[34em] md:border-r md:border-border md:bg-[linear-gradient(to_left,rgba(60,40,30,0.08),transparent_9%)]">
              <LeftPage />
            </div>
            <div className="min-w-0 border-t border-border md:border-t-0 md:bg-[linear-gradient(to_right,rgba(60,40,30,0.08),transparent_9%)]">
              <RightPage />
            </div>
          </div>
        </div>
        <Credit className="mx-auto mt-6 max-w-5xl text-center" />
      </div>
    </footer>
  );
};

const AnimatedBook = ({ onFail }: { onFail: () => void }) => {
  const { lang } = useLang();
  const outer = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const handle = useRef<BookHandle | null>(null);
  const st = useRef<ScrollTrigger | null>(null);
  const [box, setBox] = useState(() => spreadBox(window.innerWidth, window.innerHeight));
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const openedRef = useRef(false);
  const langRef = useRef(lang);
  langRef.current = lang;

  const paintOverlay = (p: number) => {
    const o = overlay.current; if (!o) return;
    const k = Math.min(1, Math.max(0, (p - OPEN_AT) / 0.08));
    o.style.opacity = String(k * k * (3 - 2 * k));
    o.style.pointerEvents = p >= OPEN_AT ? "auto" : "none";
    const now = p >= OPEN_AT + 0.05;
    if (now !== openedRef.current) { openedRef.current = now; setOpened(now); }
  };

  useEffect(() => {
    const el = outer.current!;
    let dead = false;
    let io: IntersectionObserver | null = null;

    const trigger = ScrollTrigger.create({
      trigger: el, start: "top top", end: "bottom bottom",
      onUpdate: (self) => { if (handle.current) handle.current.setProgress(self.progress); else paintOverlay(self.progress); },
    });
    st.current = trigger;

    const boot = async () => {
      try {
        const { createBook } = await import("./book/bookScene");
        if (dead) return;
        const h = await createBook({ canvas: canvas.current!, lang: langRef.current, onFrame: paintOverlay });
        if (dead) { h.dispose(); return; }
        handle.current = h;
        h.jump(trigger.progress);
        setReady(true);
      } catch {
        if (!dead) onFail();
      }
    };
    io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io?.disconnect(); const idle = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback; if (idle) idle(() => void boot(), { timeout: 2500 }); else setTimeout(() => void boot(), 400); } }, { rootMargin: "300% 0px 300% 0px" });
    io.observe(el);

    const onResize = () => {
      setBox(spreadBox(window.innerWidth, window.innerHeight));
      requestAnimationFrame(() => handle.current?.resize());
    };
    window.addEventListener("resize", onResize);
    const cv = canvas.current!;
    const lost = (e: Event) => { e.preventDefault(); onFail(); };
    cv.addEventListener("webglcontextlost", lost);
    return () => {
      dead = true; io?.disconnect(); trigger.kill(); st.current = null;
      window.removeEventListener("resize", onResize);
      cv.removeEventListener("webglcontextlost", lost);
      handle.current?.dispose(); handle.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { handle.current?.setLang(lang); }, [lang, ready]);

  // keyboard: reaching a link means the book must already be open
  const onFocus = () => {
    const s = st.current; if (!s || s.progress >= OPEN_AT) return;
    window.scrollTo({ top: s.end, behavior: "instant" as ScrollBehavior });
  };

  return (
    <section ref={outer} className="relative" style={{ height: `${100 + RANGE * 100}svh` }} aria-label="Contact">
      <div className="sticky top-0 h-svh w-full overflow-hidden">
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        <div
          ref={overlay}
          onFocusCapture={onFocus}
          className={`absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 grid-cols-2 ${ready ? "" : "border border-border bg-[#FBF9F4]"}`}
          style={{ width: box.w, height: box.h, fontSize: box.w / 68, opacity: 0, pointerEvents: "none" }}
        >
          <div className="min-w-0 overflow-hidden"><LeftPage /></div>
          <div className="min-w-0 overflow-hidden"><RightPage reveal={opened} /></div>
        </div>
        <Credit className="absolute inset-x-0 bottom-3 px-6 text-center" />
      </div>
      {/* the end of the scroll range: where an in-page link to Contact lands, with the book already open */}
      <span id="contact" aria-hidden="true" className="pointer-events-none absolute left-0 h-px w-px" style={{ top: `calc(100% - 106svh)`, scrollMarginTop: "-6.5rem" }} />
    </section>
  );
};

export const ContactBook = () => {
  const reduced = useReducedMotion();
  const [fit, setFit] = useState(canAnimateBook);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const on = () => setFit(canAnimateBook());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  if (reduced || !fit || failed) return <StaticBook />;
  return <AnimatedBook onFail={() => setFailed(true)} />;
};
