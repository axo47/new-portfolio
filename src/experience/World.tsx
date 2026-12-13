import { useEffect, useMemo, useRef } from "react";
import type { L } from "@/data/content";
import { useLang } from "@/hooks/useLang";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { LiveCanvas, type PieceId } from "./cells";
import { gsap, prefersReduced } from "./gsap";
import "./world.css";

/**
 * Chapter 2 — the computational world.
 *  A) the Codrops "type 3" fly-through: 48 live cells set deep in z, the grid wrap pushed through the camera by scroll (GSAP scrub, native scroll).
 *  (the captioned plates live in ./Plates.tsx, not rendered)
 * Every cell is a real computation (see src/experience/pieces). Nothing here is an image.
 */
const copy = {
  label: { fr: "Le monde computationnel", en: "The computational world" } as L<string>,
  title: { fr: "Quatre disciplines, une méthode : des règles simples, calculées en direct.", en: "Four disciplines, one method: simple rules, computed live." } as L<string>,
  sub: {
    fr: "Chaque cellule traverse l'écran est une vraie simulation : une croissance, un entraînement, une jointure, une file d'attente. Rien n'est un enregistrement.",
    en: "Every cell that flew past is a real simulation: a growth, a training run, a join, a queue. Nothing is a recording.",
  } as L<string>,
  skipNote: { fr: "Cliquez ou touchez les planches : certaines sont interactives.", en: "Click or touch the plates: some are interactive." } as L<string>,
  hint: { fr: "Le monde se traverse en défilant", en: "Scroll to move through it" } as L<string>,
};

const DISC = { math: "I", ai: "II", db: "III", sw: "IV" } as const;
type Disc = keyof typeof DISC;

const CELLS = 72;
const SPAN = 6.4; // viewport heights of document the fly-through occupies (one of them is the pinned stage itself)
const A_CELLS: { p: PieceId; d: Disc; dark: boolean }[] = (() => {
  const order: [PieceId, Disc][] = [
    ["growth", "math"], ["latent", "ai"], ["hashjoin", "db"], ["astar", "sw"], ["surface", "math"], ["attention", "ai"], ["btree", "db"], ["sorting", "sw"],
    ["landscape", "math"], ["forward", "ai"], ["pipeline", "sw"], ["hashjoin", "db"], ["phyllotaxis", "math"], ["uncertainty", "ai"], ["btree", "db"], ["astar", "sw"],
    ["walks", "math"], ["latent", "ai"], ["sorting", "sw"], ["btree", "db"], ["surface", "math"], ["forward", "ai"], ["pipeline", "sw"], ["hashjoin", "db"],
    ["growth", "math"], ["uncertainty", "ai"], ["astar", "sw"], ["btree", "db"], ["landscape", "math"], ["attention", "ai"], ["sorting", "sw"], ["hashjoin", "db"],
    ["phyllotaxis", "math"], ["latent", "ai"], ["pipeline", "sw"], ["btree", "db"], ["walks", "math"], ["forward", "ai"], ["astar", "sw"], ["hashjoin", "db"],
    ["surface", "math"], ["uncertainty", "ai"], ["sorting", "sw"], ["btree", "db"], ["growth", "math"], ["attention", "ai"], ["pipeline", "sw"], ["landscape", "math"],
  ];
  const all = Array.from({ length: CELLS }, (_, i) => order[(i * 5) % order.length] ?? order[i % order.length]);
  return all.map(([p, d], i) => ({ p, d, dark: (i * 5 + (i >> 2)) % 7 === 0 }));
})();

const names: Record<PieceId, L<string>> = {
  growth: { fr: "Croissance différentielle d'une ligne fermée, en direct", en: "Differential growth of a closed line, live" },
  surface: { fr: "Surface z = f(x, y) tournante", en: "A turning surface z = f(x, y)" },
  landscape: { fr: "Descente de gradient sur un paysage d'optimisation", en: "Gradient descent on an optimisation landscape" },
  walks: { fr: "Marches aléatoires et loi gaussienne", en: "Random walks and the Gaussian they approach" },
  phyllotaxis: { fr: "Phyllotaxie à l'angle d'or", en: "Golden-angle phyllotaxis" },
  latent: { fr: "Un réseau s'entraîne sur deux spirales : son espace latent", en: "A network trains on two spirals: its latent space" },
  attention: { fr: "Matrice d'attention softmax(QKᵀ/√d)", en: "An attention matrix softmax(QKᵀ/√d)" },
  uncertainty: { fr: "Régression gaussienne et incertitude", en: "Gaussian-process regression and uncertainty" },
  forward: { fr: "Passe avant dans un petit réseau", en: "A forward pass through a small network" },
  hashjoin: { fr: "Jointure par hachage exécutée", en: "A hash join, executed" },
  btree: { fr: "Insertions dans un B-arbre", en: "Insertions into a B-tree" },
  sorting: { fr: "Tri fusion rejoué sur un cercle", en: "Merge sort replayed on a ring" },
  astar: { fr: "A* sur des obstacles aléatoires", en: "A* across random obstacles" },
  pipeline: { fr: "Pipeline de données et files d'attente", en: "A data pipeline and its queues" },
};

/* ---------- the section ---------- */
export const World = () => {
  const { t } = useLang();
  const root = useRef<HTMLElement>(null);
  const gridA = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced()) return;
    const ctx = gsap.context(() => {
      /* Codrops "Scroll3DGrid", type 3, adapted: the stage is pinned (CSS sticky, native scroll) and one scrubbed timeline flies the whole
         grid through the camera. Items start deep in z, tilted, at random offsets; the wrap is pushed toward the viewer while each item's canvas
         scales 2 → 1. Ivory fog (opacity) replaces the demo's black. Every duration is explicit so the scrub maps to the full range. */
      const grid = gridA.current; if (!grid) return;
      const wrap = grid.querySelector<HTMLElement>(".w-grid-wrap")!;
      const items = gsap.utils.toArray<HTMLElement>(grid.querySelectorAll(".w-item")), inner = items.map((i) => i.querySelector("canvas")!);
      const rnd = gsap.utils.random;
      /* "Near" cells: about one in eight is set closer to the lens, larger, and swept far to the side, so it passes the camera and leaves
         through the edge of the screen instead of staying inside the grid. They fade out last, once they have left. */
      const near = (i: number) => (i * 7 + 3) % 8 === 0;
      const sideOf = items.map(() => (Math.random() < 0.5 ? -1 : 1));
      const nearItems = items.filter((_, i) => near(i)), restItems = items.filter((_, i) => !near(i));
      /* The grid starts while the MacBook is still on screen. Its cells should come out at the SIDES of the laptop, not over its screen:
         the outer columns appear first and start pushed outward; the central ones only appear once the laptop has faded. */
      const vw = window.innerWidth;
      const edge = items.map((it) => { const r = it.getBoundingClientRect(); return Math.min(1, Math.abs(r.left + r.width / 2 - vw / 2) / (vw / 2)); });
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.5 } });
      // the starting pose is applied now (not when the scrub first moves), so nothing shows un-transformed while the stage scrolls into view
      gsap.set(items, { transformOrigin: "50% 0%", z: (i) => (near(i) ? rnd(-3300, -2500) : edge[i] > 0.45 ? rnd(-3200, -1800) : rnd(-5200, -1800)), scale: (i) => (near(i) ? rnd(1.25, 1.6) : 1), rotationX: () => rnd(-65, -25), opacity: 0, xPercent: (i) => (edge[i] > 0.45 ? (items[i].getBoundingClientRect().left + 1 < vw / 2 ? -1 : 1) * rnd(140, 260) : 0) });
      tl.to(items, { xPercent: (i) => (near(i) ? sideOf[i] * rnd(260, 460) : rnd(-150, 150)), yPercent: (i) => (near(i) ? rnd(-220, 220) : rnd(-300, 300)), rotationX: 0, duration: 1 }, 0);
      items.forEach((it, i) => tl.to(it, { opacity: 1, duration: 0.14 }, 0.02 + (1 - edge[i]) * 0.17));
      tl.to(restItems, { opacity: 0, duration: 0.12 }, 0.88)
        .to(nearItems, { opacity: 0, duration: 0.06 }, 0.94)
        .to(wrap, { z: 6500, duration: 1 }, 0)
        .fromTo(inner, { scale: 2 }, { scale: 1, duration: 1 }, 0);
    }, root);
    return () => ctx.revert();
  }, []);

  const cellsA = useMemo(() => A_CELLS, []);
  return (
    <section ref={root} id="world" aria-label={t(copy.label)} className={`relative z-20 ${reduced ? "" : "-mt-[170svh]"}`} style={reduced ? undefined : { height: `${SPAN * 100}svh` }}>
      {!reduced && <div className="sticky top-0 h-svh overflow-hidden"><div ref={gridA} aria-hidden="true" className="w-grid h-svh" style={{ ["--grid-width" as string]: "105%", ["--grid-columns" as string]: 8, ["--perspective" as string]: "1500px" }}>
        <div className="w-grid-wrap">
          {cellsA.map((c, i) => (
            <div key={i} className={`w-item ${c.dark ? "dark" : ""}`}>
              <LiveCanvas piece={c.p} w={380} h={447} dark={c.dark} seed={i + 2} label={t(names[c.p])} />
              <span className="w-chip">{DISC[c.d]} · {String(i + 1).padStart(2, "0")}</span>
            </div>
          ))}
        </div>
      </div></div>}

      <h2 className="sr-only">{t(copy.title)}</h2>
    </section>
  );
};
