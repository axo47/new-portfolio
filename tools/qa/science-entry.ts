import { isomap, procrustesRms } from "../../src/science/isomap";
import { posterior } from "../../src/science/gp";
import { run, loss } from "../../src/science/descent";
import { instance, build } from "../../src/science/collapse";
import { newSim, step } from "../../src/science/dataflow";
import { makeCurveData, fillCurve, sheetAt, S, H, measure } from "../../src/stage/sheetMath";
import { rng } from "../../src/science/rng";

let fails = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fails++; };

// --- sheet: pinned-point measurement
const data = makeCurveData();
const A: [number, number] = [0.8, -0.1], B: [number, number] = [S * 0.6, 0.9];
let worst = 0;
for (const l of [0, 0.3, 0.7, 1]) { fillCurve(data, l); const m = measure(data, A, B); worst = Math.max(worst, Math.abs(m.paper - m.chart)); }
ok(worst < 2e-3, `sheet: measured path length equals the chart distance at every λ (worst |Δ| = ${worst.toExponential(1)})`);
fillCurve(data, 1);
const far = measure(data, [0.5, 0], [6, 0]);
ok(far.chord < 0.2 * far.chart && Math.abs(far.paper - far.chart) < 2e-3, `sheet: rolled, points ${far.chart.toFixed(2)} apart along the paper are ${far.chord.toFixed(2)} apart through space`);

// --- Isomap on points sampled from the rolled sheet
const r = rng(5);
const N = 600;
const pts = new Float64Array(N * 3), truth = new Float64Array(N * 2);
for (let i = 0; i < N; i++) { const s = r() * S, h = (r() * 2 - 1) * H; const p = sheetAt(data, s, h); pts.set([p[0], p[1], p[2]], i * 3); truth.set([s, h], i * 2); }
for (const k of [6, 10, 12, 40, 80]) {
  const t0 = performance.now();
  const res = isomap(pts, 3, k);
  const rms = procrustesRms(res.y, truth);
  console.log(`      k=${k}: components=${res.components} RMS=${rms.toFixed(3)} (sheet is ${S.toFixed(2)} × ${(2 * H).toFixed(1)}) ${(performance.now() - t0).toFixed(0)} ms`);
  if (k === 10) ok(res.components === 1 && rms < 0.35, `isomap k=10 recovers the chart (RMS ${rms.toFixed(3)} vs sheet length ${S.toFixed(2)})`);
  if (k === 80) ok(rms > 0.8, `isomap k=80 shortcuts across layers and fails (RMS ${rms.toFixed(3)})`);
}

// --- GP
const g = posterior([0], [1], [0, 3], { ell: 0.8, sf: 1, sn: 0.05 });
ok(Math.abs(g.mean[0] - 1) < 0.02 && g.sd[0] < 0.1 && g.sd[1] > 0.95, "gp: interpolates the datum, sd ≈ 0 there and ≈ σf far away");

// --- descent
const gd = run("gd", 60, 0.07, 12, 0, 1), sgd = run("sgd", 60, 0.07, 12, 1.2, 1);
const L = (p: [number, number][]) => loss(p[p.length - 1][0], p[p.length - 1][1], 12);
ok(L(gd) < 0.05 && L(sgd) > L(gd), `descent: GD converges (${L(gd).toExponential(1)}), SGD plateaus at a noise floor (${L(sgd).toExponential(1)})`);

// --- collapse: flat count equals brute-force join; DAG ≤ tree
for (const skew of [0, 0.5, 1]) {
  const I = instance(skew), M = build(I);
  let brute = 0;
  for (const [, b] of I.R) for (const [b2, c] of I.S) if (b2 === b) for (const [c2] of I.T) if (c2 === c) brute++;
  const dist = new Set<string>(); let bruteFact = 0;
  void dist; void bruteFact;
  ok(brute === M.flatTuples && M.canonNodes <= M.nodes.length, `collapse skew=${skew}: flat tuples ${M.flatTuples} = brute force ${brute}; tree ${M.nodes.length} → DAG ${M.canonNodes}; flat ${M.flatValues} values vs factorised ${M.factorisedValues}`);
}

// --- dataflow: throughput → 1 / bottleneck; Little's law
{
  const s = newSim(); for (let i = 0; i < 20000; i++) step(s, [2, 5, 3], 2, 4);
  const thr = s.done / s.t, Lbar = s.area / s.t, W = s.latSum / s.done;
  ok(Math.abs(thr - 0.2) < 0.01, `dataflow: throughput ${thr.toFixed(3)} ≈ 1/bottleneck = 0.200`);
  ok(Math.abs(Lbar - thr * W) / Lbar < 0.02, `dataflow: Little's law L=${Lbar.toFixed(3)} vs λW=${(thr * W).toFixed(3)}`);
}
process.exit(fails ? 1 : 0);
