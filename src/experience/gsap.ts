import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
// phones resize the viewport as the URL bar collapses; do not re-measure every time
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger };
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const prefersReduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** the site's section labels carry a legacy "§ n.n — " prefix; the book direction drops that chrome */
export const clean = (s: string) => s.replace(/^§\s*[\d.]+\s*—\s*/, "");
