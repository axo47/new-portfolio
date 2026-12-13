import { motion, useTransform, type MotionValue } from "framer-motion";
import { useLang } from "@/hooks/useLang";
import { plates } from "@/data/gallery";

/**
 * The words of each beat, set on the stage in viewport fractions. They are not captions of a figure: they are the typographic layer
 * of the composition, at their own scale, entering and leaving on their own schedule, overlapped by the figures.
 */
interface Place { x: number; y: number; w: number }
interface BeatLayout {
  word: { x: number; y: number; size: number; italic?: boolean; w?: number; max: number };
  stand: Place & { size: number };
  copy: Place;
  /** progress at which the words fade in / hold / out */
  t: [number, number, number, number];
  /** how far the words drift across the beat, in viewport widths (parallax against the figures) */
  drift: number;
}
export const BEATS: BeatLayout[] = [
  { word: { x: 0.035, y: 0.075, size: 232, max: 0.94 }, stand: { x: 0.045, y: 0.47, w: 0.29, size: 36 }, copy: { x: 0.045, y: 0.745, w: 0.27 }, t: [0.115, 0.17, 0.29, 0.335], drift: -0.07 },
  { word: { x: 0.035, y: 0.055, size: 124, italic: true, max: 0.9 }, stand: { x: 0.04, y: 0.79, w: 0.4, size: 34 }, copy: { x: 0.6, y: 0.8, w: 0.34 }, t: [0.325, 0.375, 0.48, 0.525], drift: -0.06 },
  { word: { x: 0.03, y: 0.045, size: 192, max: 0.5 }, stand: { x: 0.64, y: 0.09, w: 0.33, size: 36 }, copy: { x: 0.64, y: 0.315, w: 0.3 }, t: [0.53, 0.575, 0.69, 0.735], drift: -0.06 },
  { word: { x: 0.035, y: 0.06, size: 118, w: 0.9, max: 0.9 }, stand: { x: 0.04, y: 0.78, w: 0.3, size: 36 }, copy: { x: 0.67, y: 0.8, w: 0.27 }, t: [0.725, 0.775, 0.9, 0.945], drift: -0.06 },
];

const Fade = ({ prog, t, drift, vw, style, children }: { prog: MotionValue<number>; t: [number, number, number, number]; drift: number; vw: number; style: React.CSSProperties; children: React.ReactNode }) => {
  const o = useTransform(prog, t, [0, 1, 1, 0]);
  const x = useTransform(prog, [t[0], t[3]], [-drift * vw * 0.6, drift * vw * 0.4]);
  const y = useTransform(prog, [t[0], t[1]], [26, 0]);
  return <motion.div style={{ ...style, opacity: o, x, y, position: "absolute" }}>{children}</motion.div>;
};

export const BeatWords = ({ i, prog, u, vw, vh }: { i: number; prog: MotionValue<number>; u: number; vw: number; vh: number }) => {
  const { t } = useLang();
  const L = BEATS[i], p = plates[i];
  return (
    <>
      <Fade prog={prog} t={L.t} drift={L.drift * 1.5} vw={vw} style={{ left: L.word.x * vw, top: L.word.y * vh, zIndex: 8, pointerEvents: "none", width: L.word.w ? L.word.w * vw : undefined }}>
        <p className="label mb-3 text-primary" style={{ fontSize: `${Math.max(0.62, 0.72 * u)}rem` }}>[ {p.roman} · {t(p.kind)} ]</p>
        <h3 className={`font-display leading-[0.9] ${L.word.italic ? "italic" : ""}`} style={{ fontSize: Math.min(L.word.size * u, (L.word.max * vw) / (t(p.name).length * 0.4)) }}>{t(p.name)}</h3>
      </Fade>
      <Fade prog={prog} t={L.t} drift={L.drift} vw={vw} style={{ left: L.stand.x * vw, top: L.stand.y * vh, width: L.stand.w * vw, zIndex: 9, pointerEvents: "none" }}>
        <p className="stand text-foreground" style={{ fontSize: L.stand.size * u }}>{t(p.stand)}</p>
      </Fade>
      <Fade prog={prog} t={L.t} drift={L.drift * 0.6} vw={vw} style={{ left: L.copy.x * vw, top: L.copy.y * vh, width: L.copy.w * vw, zIndex: 9, pointerEvents: "none" }}>
        <p className="prose-body text-foreground/85" style={{ fontSize: 17.5 * u, lineHeight: 1.42 }}>{t(p.text)}</p>
        <p className="mt-2.5 text-foreground/60" style={{ fontSize: 14 * u, lineHeight: 1.42 }}>{t(p.caption)}</p>
      </Fade>
    </>
  );
};
