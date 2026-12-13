// Verifies the sheet's claimed isometry numerically, independent of any rendering.
import { makeCurve, updateCurve, sheetAt, S, H, W } from '../../prototypes/specimen-lab/src/sheet.js';
const curve = makeCurve();
const P = (s, h) => { const [x, y, z] = sheetAt(curve, s, h); return [x, y, z]; };
const d3 = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const lambdas = [0, 0.25, 0.55, 0.8, 1];
const A = [0.8, -0.1], B = [S * 0.6, 0.9];   // two FIXED material points, in chart coordinates
console.log(`S = ${S.toFixed(4)}, H = ${H}, samples W = ${W}`);
console.log('\n(a) centre-line length vs S, and first fundamental form (should be 1, 0, 1)');
for (const l of lambdas) {
  updateCurve(curve, l);
  let len = 0, prev = P(0, 0);
  for (let k = 1; k <= 20000; k++) { const p = P(S * k / 20000, 0); len += d3(prev, p); prev = p; }
  // finite differences for E = |Ps|^2, F = Ps.Ph, G = |Ph|^2 at random interior points
  let maxE = 0, maxF = 0, maxG = 0; const e = 1e-3;
  for (let i = 0; i < 400; i++) { const s = 0.2 + Math.random() * (S - 0.4), h = (Math.random() * 2 - 1) * (H - 0.1);
    const a = P(s - e, h), b = P(s + e, h), c = P(s, h - e), d = P(s, h + e);
    const Ps = [0,1,2].map(i => (b[i]-a[i])/(2*e)), Ph = [0,1,2].map(i => (d[i]-c[i])/(2*e));
    const dot = (u,v) => u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
    maxE = Math.max(maxE, Math.abs(dot(Ps,Ps)-1)); maxF = Math.max(maxF, Math.abs(dot(Ps,Ph))); maxG = Math.max(maxG, Math.abs(dot(Ph,Ph)-1)); }
  console.log(`  lambda=${l.toFixed(2)}  length=${len.toFixed(5)}  rel.err=${(Math.abs(len-S)/S).toExponential(1)}   max|E-1|=${maxE.toExponential(1)} max|F|=${maxF.toExponential(1)} max|G-1|=${maxG.toExponential(1)}`);
}
console.log(`\n(b) the SAME two material points A=(${A}) B=(${B[0].toFixed(3)},${B[1]}) tracked through the deformation`);
console.log('    intrinsic = length of the image of the straight chart segment, measured by summing 3-D segment lengths');
for (const l of lambdas) {
  updateCurve(curve, l);
  let len = 0, prev = P(...A);
  for (let k = 1; k <= 20000; k++) { const t = k / 20000; const p = P(A[0] + (B[0]-A[0])*t, A[1] + (B[1]-A[1])*t); len += d3(prev, p); prev = p; }
  console.log(`  lambda=${l.toFixed(2)}  intrinsic (measured) = ${len.toFixed(4)}   chord in R^3 = ${d3(P(...A), P(...B)).toFixed(4)}`);
}
console.log(`    chart distance (definition) = ${Math.hypot(A[0]-B[0], A[1]-B[1]).toFixed(4)}`);
