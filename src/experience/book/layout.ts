/** Shared geometry of the contact book: a page is W wide and H tall (world units); the open spread is two pages. */
export const W = 1;
export const H = 1.32;

/** Size in CSS px of the open spread on screen: it fills the width on a laptop, and is capped by the height. */
export const spreadBox = (vw: number, vh: number) => {
  const w = Math.min(vw * 0.94, 1240, vh * 0.86 * ((2 * W) / H));
  return { w, h: (w * H) / (2 * W) };
};

/** The animated book needs room for a readable spread; below this the same content is laid out as plain pages. */
export const canAnimateBook = () =>
  typeof window !== "undefined" && window.innerWidth >= 960 && window.innerHeight >= 680;
