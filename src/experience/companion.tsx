import { useEffect, useRef } from "react";
import { lerp } from "./gsap";

/**
 * A small pixel-art companion. One sprite sheet (20×24 cells, `public/companion/sheet.png`), drawn with nearest-neighbour scaling.
 * Scenes drive it from scroll: `companion.set({...})` with a feet position in viewport pixels and a pose. Nothing here loops a
 * GIF: a jump is `leap(u, from, to, height)`, a pure function of scroll progress u, so it reverses with the scroll.
 */
export type Pose = "idle" | "blink" | "crouch" | "rise" | "fall" | "land" | "lookL" | "lookR" | "wave" | "sit";
const FRAME: Record<Exclude<Pose, "idle" | "wave">, number> = { blink: 2, crouch: 3, rise: 4, fall: 5, land: 6, lookL: 7, lookR: 8, sit: 11 };
export const CELL = { w: 20, h: 24, scale: 2 };

export interface CState { x: number; y: number; pose: Pose; flip: boolean; alpha: number; scale: number }
const state: CState = { x: -200, y: -200, pose: "idle", flip: false, alpha: 0, scale: 1 };
let reducedNow = false;

export const companion = {
  state,
  set(p: Partial<CState>) { Object.assign(state, p); },
  hide() { state.alpha = 0; },
};

/** the jump: crouch (anticipation) → stretch up → arc → fall → squash on landing → settle. u in 0..1, reversible. */
export const leap = (u: number, a: { x: number; y: number }, b: { x: number; y: number }, h: number): Partial<CState> => {
  const C = 0.2, A = 0.84;
  if (u <= 0) return { x: a.x, y: a.y, pose: "idle" };
  if (u < C) return { x: a.x, y: a.y, pose: "crouch" };
  if (u < A) {
    const k = (u - C) / (A - C);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - 4 * h * k * (1 - k), pose: k < 0.5 ? "rise" : "fall", flip: b.x < a.x };
  }
  const k = (u - A) / (1 - A);
  if (k < 0.55) return { x: b.x, y: b.y, pose: "land" };
  return { x: b.x, y: b.y - Math.sin(((k - 0.55) / 0.45) * Math.PI) * 2.5, pose: "idle" };
};

export const Companion = () => {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    reducedNow = mq.matches;
    const on = () => (reducedNow = mq.matches);
    mq.addEventListener("change", on);
    let raf = 0, last = "";
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const node = el.current; if (!node) return;
      const s = state, t = now / 1000;
      let f: number;
      if (s.pose === "idle") {
        // idle: breathe between two frames, blink now and then, glance around every so often
        const bob = reducedNow ? 0 : Math.floor(t * 1.6) % 2;
        const cyc = t % 9;
        f = reducedNow ? 0 : cyc > 4.1 && cyc < 4.25 ? FRAME.blink : cyc > 6.2 && cyc < 7.0 ? (cyc < 6.6 ? FRAME.lookL : FRAME.lookR) : bob;
      } else if (s.pose === "wave") f = reducedNow ? 9 : 9 + (Math.floor(t * 3.5) % 2);
      else f = FRAME[s.pose];
      const key = `${Math.round(s.x)}|${Math.round(s.y)}|${f}|${s.flip}|${s.alpha.toFixed(2)}|${s.scale.toFixed(2)}`;
      if (key === last) return;
      last = key;
      const W = CELL.w * CELL.scale, H = CELL.h * CELL.scale;
      node.style.opacity = String(s.alpha);
      node.style.visibility = s.alpha < 0.01 ? "hidden" : "visible";
      node.style.transform = `translate3d(${Math.round(s.x - W / 2)}px, ${Math.round(s.y - H)}px, 0) scale(${s.flip ? -s.scale : s.scale}, ${s.scale})`;
      node.style.backgroundPosition = `${-f * W}px 0`;
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); mq.removeEventListener("change", on); };
  }, []);
  const W = CELL.w * CELL.scale, H = CELL.h * CELL.scale;
  return (
    <div
      ref={el}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[60]"
      style={{ width: W, height: H, backgroundImage: `url(${import.meta.env.BASE_URL}companion/sheet.png)`, backgroundSize: `${W * 12}px ${H}px`, imageRendering: "pixelated", transformOrigin: "50% 100%", visibility: "hidden", willChange: "transform" }}
    />
  );
};
