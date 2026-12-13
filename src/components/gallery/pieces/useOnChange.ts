import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";

/** subscribe to a motion value that may not exist */
export const useOnChange = (mv: MotionValue<number> | undefined, cb: (v: number) => void) => {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => (mv ? mv.on("change", (v) => ref.current(v)) : undefined), [mv]);
};
