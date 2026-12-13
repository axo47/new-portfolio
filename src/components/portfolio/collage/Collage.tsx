import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useVisible } from "@/hooks/useVisible";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { VeinPiece, VEIN } from "@/components/gallery/pieces/VeinPiece";
import { SheetsPiece, SHEETS } from "@/components/gallery/pieces/SheetsPiece";

/** The viewport width, kept in sync (forms are sized from it). */
export const useVw = () => {
  const [vw, set] = useState(() => (typeof window === "undefined" ? 1440 : window.innerWidth));
  useEffect(() => {
    const f = () => set(window.innerWidth);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return vw;
};

/**
 * A mathematical form that lives in the page itself. It is placed like a cut-out in a collage (any size, any corner, behind or in front of the words),
 * scrolls at its own speed against the text, and its growth is scrubbed by where it is on the screen: it is not pinned to anything.
 * Without motion it is the finished form, still.
 */
export const ScrollForm = ({
  kind, seed, frac, max, style, drift = 60, className = "", front = false, holes,
}: {
  kind: "vein" | "sheets";
  seed?: number;
  /** width as a fraction of the viewport width, capped at `max` px */
  frac: number;
  max: number;
  /** left/top/right/bottom inside the section */
  style: CSSProperties;
  /** vertical travel against the page, px (positive = drifts up faster than the text) */
  drift?: number;
  className?: string;
  front?: boolean;
  holes?: [number, number, number, number][];
}) => {
  const vw = useVw();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [wrap, armed] = useVisible<HTMLDivElement>({ amount: 0, bottom: -500, top: -500, once: true });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const drive = useTransform(scrollYProgress, [0.08, 0.5], [0, 1], { clamp: true });
  const y = useTransform(scrollYProgress, [0, 1], [drift, -drift]);
  const w = Math.min(max, frac * vw);
  const native = kind === "vein" ? VEIN : SHEETS;
  const size = w / native.w;
  const setRefs = (el: HTMLDivElement | null) => { (ref as React.MutableRefObject<HTMLDivElement | null>).current = el; (wrap as React.MutableRefObject<HTMLDivElement | null>).current = el; };
  return (
    <motion.div
      ref={setRefs}
      aria-hidden={false}
      className={`pointer-events-none absolute ${front ? "z-20" : "z-0"} ${className}`}
      style={{ ...style, width: w, height: w * (native.h / native.w), y: reduced ? 0 : y }}
    >
      {kind === "vein"
        ? <VeinPiece drive={reduced ? undefined : drive} size={size} on={armed} seed={seed} holes={holes} />
        : <SheetsPiece drive={reduced ? undefined : drive} size={size} on={armed} seed={seed} />}
    </motion.div>
  );
};

/** The plain word of a section label ("§ 1 — Recherche" → "Recherche"). */
export const plain = (label: string) => label.replace(/^§\s*[\d.]+\s*—\s*/, "");

/** A giant section word, set as part of the composition: it scrolls a little slower than the text that overlaps it. */
export const SectionWord = ({ children, className = "", size = "clamp(4.2rem, 15.5vw, 15rem)", style, drift = 40 }: { children: ReactNode; className?: string; size?: string; style?: CSSProperties; drift?: number }) => {
  const ref = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [drift, -drift]);
  return (
    <motion.h2 ref={ref} className={`font-display relative pointer-events-none select-none leading-[0.82] tracking-[-0.01em] ${className}`} style={{ fontSize: size, y: reduced ? 0 : y, ...style }}>
      {children}
    </motion.h2>
  );
};
