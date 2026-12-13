import { C } from "@/lib/palette";

export interface PieceOpts { reduced: boolean; seed: number; dark: boolean }
export interface PieceInstance { frame(t: number, dt: number): void }
export type PieceFactory = (c: CanvasRenderingContext2D, w: number, h: number, o: PieceOpts) => PieceInstance;

/** theme colours: dark cells are ink with ivory line work, light cells ivory with ink and oxblood */
export const theme = (dark: boolean) => dark
  ? { bg: C.ink, fg: C.ivory, soft: "rgba(248,245,239,.28)", faint: "rgba(248,245,239,.1)", ox: "#C9566B", stone: C.stone, rose: C.rose }
  : { bg: C.ivory, fg: C.ink, soft: "rgba(25,25,25,.3)", faint: "rgba(25,25,25,.08)", ox: C.oxblood, stone: C.stone, rose: C.rose };

export const clear = (c: CanvasRenderingContext2D, w: number, h: number, bg: string) => { c.setTransform(c.getTransform()); c.fillStyle = bg; c.fillRect(0, 0, w, h); };
export const mono = (px: number) => `${px}px "JetBrains Mono Variable", "JetBrains Mono", monospace`;
export const sm = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const label = (c: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, px = 11, align: CanvasTextAlign = "left") => {
  c.font = mono(px); c.fillStyle = col; c.textAlign = align; c.textBaseline = "alphabetic"; c.fillText(s, x, y);
};
