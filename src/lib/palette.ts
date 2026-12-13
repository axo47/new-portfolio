/** The five approved colours. Hex for canvas and WebGL; CSS uses the matching HSL tokens in index.css. */
export const C = {
  ivory: "#F8F5EF",
  ink: "#191919",
  oxblood: "#962438",
  stone: "#C8B9AC",
  rose: "#E7D0D2",
} as const;

/** rgba() string from a palette hex and an alpha. */
export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Accent as "r,g,b", read by the canvases on every frame (oxblood). */
export const ink = { rgb: "150,36,56" };
