import { useEffect, useRef, useState, type ReactNode } from "react";
import { plates } from "@/data/gallery";
import type { L } from "@/data/content";
import { useLang } from "@/hooks/useLang";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Latent } from "@/components/gallery/plates/Latent";
import { Plan } from "@/components/gallery/plates/Plan";
import { Services } from "@/components/gallery/plates/Services";
import { LiveCanvas } from "./cells";
import { gsap } from "./gsap";
import { companion } from "./companion";
import "./world.css";

/**
 * The eight captioned plates (Staggered3DGridAnimations choreography). NOT rendered on the page since 2026-12-13:
 * the owner wants the previous site (hero, intersection, education…) straight after the fly-through grid.
 * Kept here, working, so they can be brought back: render <Plates /> after <World />.
 */
const DISC = { math: "I", ai: "II", db: "III", sw: "IV" } as const;
type Disc = keyof typeof DISC;

/* ---------- B: the plates ---------- */
interface Plate { id: string; disc: Disc; kind: "big" | "small"; place: string; node: (a: { active: boolean; reduced: boolean }) => ReactNode; ratio: string; title: L<string>; sub?: L<string>; cap: L<string>; honest?: L<string> }
const big = (id: "math" | "ai" | "db" | "sw") => plates.find((p) => p.id === id)!;

const PLATES: Plate[] = [
  { id: "p1", disc: "math", kind: "big", place: "md:col-span-7", ratio: "5 / 4",
    node: () => <LiveCanvas piece="growth" w={900} h={720} seed={11} label="Differential line growth" />,
    title: big("math").name, sub: big("math").kind, cap: big("math").text,
    honest: { fr: "Croissance différentielle d'une ligne (d'après Inconvergent et Nervous System) : trois règles locales, calculées ici, pas dessinées. Rien n'est dessiné à la main.", en: "Differential line growth (after Inconvergent and Nervous System): three local rules, computed here, not drawn. Nothing here is drawn by hand." } },
  { id: "p2", disc: "math", kind: "small", place: "md:col-span-4 md:col-start-9 md:mt-28", ratio: "4 / 5",
    node: () => <LiveCanvas piece="landscape" w={480} h={600} seed={3} label="Gradient descent on Himmelblau's function" />,
    title: { fr: "Paysage d'optimisation", en: "Optimisation landscape" },
    cap: { fr: "Quatre descentes de gradient avec moment sur la fonction de Himmelblau ; les bandes sont des lignes de niveau de log(1+f). Calculé en direct : une illustration, pas un résultat.", en: "Four momentum gradient-descent runs on Himmelblau's function; bands are level sets of log(1+f). Computed live: an illustration, not a result." } },
  { id: "p3", disc: "ai", kind: "big", place: "md:col-span-7 md:col-start-6", ratio: "9 / 7",
    node: ({ active, reduced }) => <div className="absolute inset-0"><Latent active={active} reduced={reduced} w={900} h={700} /></div>,
    title: big("ai").name, sub: big("ai").kind, cap: big("ai").text, honest: big("ai").caption },
  { id: "p4", disc: "ai", kind: "small", place: "md:col-span-4 md:col-start-1 md:mt-16", ratio: "4 / 5",
    node: () => <LiveCanvas piece="uncertainty" w={480} h={600} seed={5} label="Gaussian process regression" />,
    title: { fr: "Incertitude", en: "Uncertainty" },
    cap: { fr: "Régression par processus gaussien (noyau RBF) : la bande est μ ± 2σ de la loi a posteriori, et elle se resserre autour de chaque observation. Démonstration, pas un résultat de recherche.", en: "Gaussian-process regression (RBF kernel): the band is μ ± 2σ of the posterior, and it closes around each observation. A demonstration, not a research result." } },
  { id: "p5", disc: "db", kind: "big", place: "md:col-span-7", ratio: "9 / 7.6",
    node: ({ active, reduced }) => <div className="absolute inset-0"><Plan active={active} reduced={reduced} w={900} h={760} /></div>,
    title: big("db").name, sub: big("db").kind, cap: big("db").text, honest: big("db").caption },
  { id: "p6", disc: "db", kind: "small", place: "md:col-span-4 md:col-start-9 md:mt-32", ratio: "4 / 5",
    node: () => <LiveCanvas piece="hashjoin" w={480} h={600} seed={9} label="A hash join" />,
    title: { fr: "Jointure par hachage", en: "Hash join" },
    cap: { fr: "Une jointure par hachage exécutée pour de vrai sur de petites relations générées : table construite sur S, sondée par chaque ligne de R. Illustration générique ; aucun détail de FFX.", en: "A hash join actually executed on small generated relations: a table built on S, probed by every row of R. A generic illustration; no FFX internals." } },
  { id: "p7", disc: "sw", kind: "big", place: "md:col-span-7 md:col-start-6", ratio: "9 / 7.6",
    node: ({ active, reduced }) => <div className="absolute inset-0"><Services active={active} reduced={reduced} w={900} h={760} /></div>,
    title: big("sw").name, sub: big("sw").kind, cap: big("sw").text, honest: big("sw").caption },
  { id: "p8", disc: "sw", kind: "small", place: "md:col-span-4 md:col-start-1 md:mt-12", ratio: "4 / 5",
    node: () => <LiveCanvas piece="astar" w={480} h={600} seed={21} label="A* search" />,
    title: { fr: "Algorithmes", en: "Algorithms" },
    cap: { fr: "A* avec heuristique de Manhattan sur des obstacles aléatoires : l'ordre d'expansion est celui de l'algorithme, rejoué. Un algorithme, pas un système réel.", en: "A* with a Manhattan heuristic across random obstacles: the expansion order is the algorithm's own, replayed. An algorithm, not a real system." } },
];

const useNear = (rootMargin = "200px") => {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => { const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin }); io.observe(ref.current!); return () => io.disconnect(); }, [rootMargin]);
  return [ref, on] as const;
};

const PlateFigure = ({ p }: { p: Plate }) => {
  const { t } = useLang();
  const reduced = useReducedMotion();
  const [ref, on] = useNear();
  return (
    <figure className={`w-plate ${p.place}`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="font-mono-math text-sm uppercase tracking-[0.16em] text-primary">[ {DISC[p.disc]} · {t(p.title)} ]</p>
        {p.sub && <p className="font-mono-math hidden text-xs uppercase tracking-[0.12em] text-muted-foreground sm:block">{t(p.sub)}</p>}
      </div>
      <div ref={ref} className="relative w-full overflow-hidden border border-border bg-background/70" style={{ aspectRatio: p.ratio }}>
        {p.node({ active: on, reduced })}
      </div>
      <figcaption className={`font-mono-math mt-3 leading-relaxed text-muted-foreground ${p.kind === "big" ? "max-w-[44rem] text-[0.95rem]" : "text-sm"}`}>
        {t(p.cap)}
        {p.honest && <span className="mt-2 block text-[0.85rem] text-foreground/65">{t(p.honest)}</span>}
      </figcaption>
    </figure>
  );
};


export const Plates = () => {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(root.current!.querySelectorAll(".w-plate")).forEach((el) => {
        const left = el.getBoundingClientRect().left + el.offsetWidth / 2 < innerWidth / 2;
        gsap.timeline({ scrollTrigger: { trigger: el, start: "top bottom+=10%", end: "bottom top-=25%", scrub: true } })
          .from(el, { startAt: { filter: "blur(0px)" }, z: 220, rotateX: 38, rotateZ: left ? 3 : -3, xPercent: left ? -14 : 14, skewX: left ? -9 : 9, yPercent: 28, opacity: 0, filter: "blur(6px)", ease: "sine" })
          .to(el, { z: 120, rotateX: -22, rotateZ: left ? -1 : 1, xPercent: left ? -8 : 8, skewX: left ? 5 : -5, opacity: 0.0, filter: "blur(4px)", ease: "sine.in" });
      });
    }, root);
    const tick = () => {
      const r = root.current!.getBoundingClientRect(), vh = innerHeight;
      const inside = r.top < vh * 0.4 && r.bottom > vh * 0.6 && innerWidth > 900;
      if (inside) companion.set({ x: 36, y: vh - 10, pose: "idle", alpha: 1, flip: false, scale: 1 });
      else if (companion.state.x === 36 && r.top > 0) companion.hide();
    };
    addEventListener("scroll", tick, { passive: true });
    return () => { ctx.revert(); removeEventListener("scroll", tick); };
  }, [reduced]);
  return (
    <div id="plates" ref={root} className="container mx-auto grid grid-cols-1 gap-x-8 gap-y-24 px-6 pb-24 pt-8 md:grid-cols-12 md:gap-y-28 md:px-12" style={{ perspective: "1500px" }}>
      {PLATES.map((p) => <PlateFigure key={p.id} p={p} />)}
    </div>
  );
};
