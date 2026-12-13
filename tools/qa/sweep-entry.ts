import { isomap, procrustesRms } from "../../src/science/isomap";
import { makeCurveData, fillCurve, sheetAt, S, H, measure } from "../../src/stage/sheetMath";
import { rng } from "../../src/science/rng";
const data = makeCurveData(); fillCurve(data, 1);
for (const N of [400, 600]) {
  for (const k of [7, 8, 10, 12, 14, 16]) {
    const rs: string[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = rng(seed); const pts = new Float64Array(N * 3), truth = new Float64Array(N * 2);
      for (let i = 0; i < N; i++) { const s = r() * S, h = (r() * 2 - 1) * H; const p = sheetAt(data, s, h); pts.set([p[0], p[1], p[2]], i * 3); truth.set([s, h], i * 2); }
      const res = isomap(pts, 3, k); rs.push(procrustesRms(res.y, truth).toFixed(2));
    }
    console.log(`N=${N} k=${k}: ${rs.join(" ")}`);
  }
}
for (const sA of [0.5, 1, 2]) for (const sB of [3, 4, 5, 6]) { const m = measure(data, [sA, 0], [sB, 0]); console.log(`s ${sA}→${sB}: chart ${m.chart.toFixed(2)} paper ${m.paper.toFixed(2)} chord ${m.chord.toFixed(2)}`); }
