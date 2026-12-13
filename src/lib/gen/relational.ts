import { mulberry32 } from "./rng";

/**
 * A chain join  R(a,b) ⋈ S(b,c) ⋈ T(c,d)  on random relations, measured two ways.
 *  - flat: every intermediate tuple is materialised; size counted in values (cells) = tuples × arity
 *  - factorised: the same result as a nested union/product over the variable order  b → { a , c → d }.
 *    The union of d-values under a given c is computed once and shared by every b that reaches that c
 *    (that sharing is the "reuse" in factorised representations). Size is counted in singleton values.
 * Both numbers come from actually running the join on the generated data. This is a generic textbook illustration.
 */
export interface Measure {
  scan: number;       // cells in each scanned relation (rows × 2)
  flatRS: number; flatRST: number;     // cells of R⋈S and R⋈S⋈T, materialised
  factRS: number; factRST: number;     // singleton values in their factorised representations
  rowsRS: number; rowsRST: number;     // tuple counts, for the labels
}

export const measureChainJoin = (n: number, domain: number, seed: number): Measure => {
  const rnd = mulberry32(seed);
  const R: number[] = [], S: [number, number][] = [], T: number[] = [];
  const Rb = new Map<number, number>(), Tc = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const b = (rnd() * domain) | 0; Rb.set(b, (Rb.get(b) ?? 0) + 1); R.push(b);
    S.push([(rnd() * domain) | 0, (rnd() * domain) | 0]);
    const c = (rnd() * domain) | 0; Tc.set(c, (Tc.get(c) ?? 0) + 1); T.push(c);
  }
  const Sb = new Map<number, number>();
  for (const [b] of S) Sb.set(b, (Sb.get(b) ?? 0) + 1);
  // flat sizes by actually joining (counting, without storing)
  let rowsRS = 0, rowsRST = 0;
  for (const [b, c] of S) { const r = Rb.get(b) ?? 0; rowsRS += r; rowsRST += r * (Tc.get(c) ?? 0); }
  // factorised sizes
  let factRS = 0;
  for (const [b, r] of Rb) { const s = Sb.get(b) ?? 0; if (s) factRS += 1 + r + s; }
  const validCperB = new Map<number, Set<number>>();
  for (const [b, c] of S) if (Rb.has(b) && Tc.has(c)) { let s = validCperB.get(b); if (!s) validCperB.set(b, (s = new Set())); s.add(c); }
  let factRST = 0; const seen = new Set<number>();
  for (const [b, cs] of validCperB) {
    factRST += 1 + (Rb.get(b) ?? 0) + cs.size;
    for (const c of cs) if (!seen.has(c)) { seen.add(c); factRST += Tc.get(c) ?? 0; }
  }
  return { scan: n * 2, flatRS: rowsRS * 3, flatRST: rowsRST * 4, factRS, factRST, rowsRS, rowsRST };
};
