import type { MotionValue } from "framer-motion";

export interface PlateProps {
  /** true only while this figure is on screen and meant to run */
  active: boolean;
  reduced: boolean;
  /** logical drawing size of the figure; the canvas scales to its container */
  w: number;
  h: number;
  /** when given, the scroll position (0..1 across this figure's own beat) drives the figure instead of buttons */
  drive?: MotionValue<number>;
}
