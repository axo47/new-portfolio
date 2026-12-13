import { useEffect } from "react";
import { companion, leap } from "./companion";

/**
 * After the gallery, the companion stays in the empty band that separates two sections (negative space only, never over text).
 * It is attached to the section boundary, so it travels with the page; as a boundary crosses the viewport it does one
 * crouch → jump → landing, a pure function of that boundary's screen position (reverses with the scroll).
 * At the last boundary (Contact) it waves. Desktop and tablet only; not shown under reduced motion.
 */
const BOUNDARIES = ["education", "research", "experience", "skills", "awards", "contact"];

export const Trail = () => {
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, mine = false, dead = false;
    const run = () => {
      raf = 0;
      if (dead) return;
      const vh = innerHeight;
      let drawn = false;
      if (!mq.matches && innerWidth >= 768) {
        BOUNDARIES.forEach((id, i) => {
          if (drawn) return;
          const el = document.getElementById(id); if (!el) return;
          const top = el.getBoundingClientRect().top;       // boundary position on screen
          const last = i === BOUNDARIES.length - 1;
          if (top < (last ? -vh * 0.02 : vh * 0.12) || top > vh * 0.92) return;
          const cont = el.querySelector<HTMLElement>(".container");
          const left = cont ? cont.getBoundingClientRect().left + parseFloat(getComputedStyle(cont).paddingLeft) : 36;
          const x = Math.max(36, left + 24), y = top + 54;
          const u = Math.min(1, Math.max(0, (vh * 0.86 - top) / (vh * 0.3)));
          const p = leap(u, { x, y: y + 14 }, { x, y }, 44);
          companion.set({ x, y, alpha: 1, scale: 1, flip: false, ...p, ...(last && u >= 1 ? { pose: "wave" as const } : {}) });
          drawn = mine = true;
        });
      }
      if (!drawn && mine) { companion.hide(); mine = false; }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(run); };
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    on();
    return () => { dead = true; removeEventListener("scroll", on); removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); if (mine) companion.hide(); };
  }, []);
  return null;
};
