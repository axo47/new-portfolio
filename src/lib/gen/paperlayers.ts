import { tracePath } from "./growth";

/**
 * A closed growth curve rendered as laser-cut paper: the curve is stroked at decreasing widths, each stroke one sheet,
 * every sheet lifted a little further from the page and casting a short shadow on the one below.
 * With lift = 0 this is a set of offset contours of the curve (the "flat" drawing); the relief is the same drawing pulled apart in height.
 */
export interface Sheets { colors: string[]; widths: number[]; edge: string; shadow: string }

export const drawSheets = (
  ctx: CanvasRenderingContext2D, pts: ArrayLike<number>, sh: Sheets,
  o: { lift: number; ox: number; oy: number; s: number; light: [number, number] },
) => {
  ctx.save();
  ctx.translate(o.ox, o.oy); ctx.scale(o.s, o.s);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  const K = sh.widths.length;
  for (let k = 0; k < K; k++) {
    const lift = k * o.lift;
    tracePath(ctx, pts);
    ctx.save();
    ctx.translate(0, -lift);
    // contact shadow on the sheet below: the same sheet pushed away from the light
    ctx.save(); ctx.translate(o.light[0] * (0.4 + o.lift * 0.5), o.light[1] * (0.4 + o.lift * 0.5)); ctx.strokeStyle = sh.shadow; ctx.lineWidth = sh.widths[k] + 2; ctx.stroke(); ctx.restore();
    ctx.strokeStyle = sh.edge; ctx.lineWidth = sh.widths[k] + 1.3; ctx.stroke();
    ctx.strokeStyle = sh.colors[k]; ctx.lineWidth = sh.widths[k]; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
};
