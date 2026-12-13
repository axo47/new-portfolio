import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { gsap } from "./gsap";

/**
 * What follows the fly-through grid. It does not scroll up from below the grid: it overlaps the grid's last screen and
 * appears in place (opacity scrubbed by scroll) just as the last cells have flown past, so there is no visible seam.
 * Reduced motion: plain flow, no overlap, no fade. Everything stays readable and reachable by anchor.
 */
export const AfterGrid = ({ children }: { children: ReactNode }) => {
  const el = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const node = el.current!;
    const ctx = gsap.context(() => {
      gsap.fromTo(node, { opacity: 0 }, { opacity: 1, ease: "none", duration: 1,
        scrollTrigger: { trigger: node, start: "top 26%", end: "top 2%", scrub: true,
          onUpdate: (s) => { node.style.pointerEvents = s.progress < 0.3 ? "none" : ""; } } });
    }, el);
    return () => ctx.revert();
  }, [reduced]);
  return <div ref={el} className="relative z-30" style={reduced ? undefined : { marginTop: "-100svh" }}>{children}</div>;
};
