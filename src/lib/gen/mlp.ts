import { gauss, mulberry32 } from "./rng";

/**
 * A small fully-connected network trained by full-batch Adam on binary cross-entropy. Written out in plain loops so the
 * figure on the page is the real training run, not a recording: tanh hidden layers, sigmoid output, and a 2-unit
 * "latent" layer before the output so the learned embedding can be drawn.
 */
export class Net {
  readonly sizes: number[];
  private W: Float64Array[] = [];
  private b: Float64Array[] = [];
  private gW: Float64Array[] = [];
  private gb: Float64Array[] = [];
  private mW: Float64Array[] = [];
  private vW: Float64Array[] = [];
  private mb: Float64Array[] = [];
  private vb: Float64Array[] = [];
  private t = 0;
  private a: Float64Array[][] = []; // activations per layer per sample (training)
  private scratch: Float64Array[];
  /** pre-activations of the last forward pass through predict/embed (before tanh) */
  private preScratch: Float64Array[];

  constructor(sizes: number[], seed: number) {
    this.sizes = sizes;
    const rnd = mulberry32(seed);
    for (let l = 0; l < sizes.length - 1; l++) {
      const nin = sizes[l], nout = sizes[l + 1];
      const w = new Float64Array(nin * nout);
      const s = Math.sqrt(1.4 / nin);
      for (let i = 0; i < w.length; i++) w[i] = gauss(rnd) * s;
      this.W.push(w); this.b.push(new Float64Array(nout));
      this.gW.push(new Float64Array(w.length)); this.gb.push(new Float64Array(nout));
      this.mW.push(new Float64Array(w.length)); this.vW.push(new Float64Array(w.length));
      this.mb.push(new Float64Array(nout)); this.vb.push(new Float64Array(nout));
    }
    this.scratch = sizes.map((n) => new Float64Array(n));
    this.preScratch = sizes.map((n) => new Float64Array(n));
  }

  get nParams() { return this.W.reduce((s, w, l) => s + w.length + this.b[l].length, 0); }

  getParams(): Float32Array {
    const out = new Float32Array(this.nParams);
    let o = 0;
    for (let l = 0; l < this.W.length; l++) { out.set(this.W[l], o); o += this.W[l].length; out.set(this.b[l], o); o += this.b[l].length; }
    return out;
  }
  setParams(p: Float32Array) {
    let o = 0;
    for (let l = 0; l < this.W.length; l++) {
      for (let i = 0; i < this.W[l].length; i++) this.W[l][i] = p[o++];
      for (let i = 0; i < this.b[l].length; i++) this.b[l][i] = p[o++];
    }
  }

  /** forward pass writing into the given activation buffers; returns the output probability */
  private fwd(x0: number, x1: number, A: Float64Array[], pre?: Float64Array[]) {
    A[0][0] = x0; A[0][1] = x1;
    const L = this.W.length;
    for (let l = 0; l < L; l++) {
      const nin = this.sizes[l], nout = this.sizes[l + 1], W = this.W[l], b = this.b[l], ain = A[l], aout = A[l + 1];
      for (let j = 0; j < nout; j++) {
        let s = b[j];
        const o = j * nin;
        for (let i = 0; i < nin; i++) s += W[o + i] * ain[i];
        if (pre) pre[l + 1][j] = s;
        aout[j] = l === L - 1 ? 1 / (1 + Math.exp(-s)) : Math.tanh(s);
      }
    }
    return A[L][0];
  }

  predict(x0: number, x1: number) { return this.fwd(x0, x1, this.scratch); }
  /** the 2-D latent coordinates: the pre-activation of the layer before the output (tanh would pin them to the corners) */
  embed(x0: number, x1: number): [number, number] {
    this.fwd(x0, x1, this.scratch, this.preScratch);
    const u = this.preScratch[this.sizes.length - 2];
    return [u[0], u[1]];
  }

  /** one full-batch Adam step; returns mean loss */
  epoch(X: Float64Array, y: Uint8Array, lr: number) {
    const n = y.length, L = this.W.length;
    if (!this.a.length) this.a = Array.from({ length: n }, () => this.sizes.map((s) => new Float64Array(s)));
    for (let l = 0; l < L; l++) { this.gW[l].fill(0); this.gb[l].fill(0); }
    let loss = 0;
    const delta = this.sizes.map((s) => new Float64Array(s));
    for (let s = 0; s < n; s++) {
      const A = this.a[s];
      const p = this.fwd(X[2 * s], X[2 * s + 1], A);
      loss -= y[s] ? Math.log(p + 1e-9) : Math.log(1 - p + 1e-9);
      delta[L][0] = p - y[s];
      for (let l = L - 1; l >= 0; l--) {
        const nin = this.sizes[l], nout = this.sizes[l + 1], W = this.W[l], gW = this.gW[l], gb = this.gb[l], d = delta[l + 1], ain = A[l];
        if (l > 0) delta[l].fill(0);
        for (let j = 0; j < nout; j++) {
          const dj = d[j], o = j * nin;
          gb[j] += dj;
          for (let i = 0; i < nin; i++) { gW[o + i] += dj * ain[i]; if (l > 0) delta[l][i] += W[o + i] * dj; }
        }
        if (l > 0) for (let i = 0; i < nin; i++) delta[l][i] *= 1 - ain[i] * ain[i];
      }
    }
    this.t++;
    const b1 = 0.9, b2 = 0.999, c1 = 1 - Math.pow(b1, this.t), c2 = 1 - Math.pow(b2, this.t);
    const upd = (P: Float64Array, G: Float64Array, M: Float64Array, V: Float64Array) => {
      for (let i = 0; i < P.length; i++) {
        const g = G[i] / n;
        M[i] = b1 * M[i] + (1 - b1) * g; V[i] = b2 * V[i] + (1 - b2) * g * g;
        P[i] -= (lr * (M[i] / c1)) / (Math.sqrt(V[i] / c2) + 1e-8);
      }
    };
    for (let l = 0; l < L; l++) { upd(this.W[l], this.gW[l], this.mW[l], this.vW[l]); upd(this.b[l], this.gb[l], this.mb[l], this.vb[l]); }
    return loss / n;
  }
}

/** Two interleaved spirals, `n` points per class, coordinates in about [-1, 1]. */
export const spirals = (nPer: number, seed: number) => {
  const rnd = mulberry32(seed);
  const X = new Float64Array(nPer * 4), y = new Uint8Array(nPer * 2);
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < nPer; i++) {
      const t = 0.18 + (i / (nPer - 1)) * 0.82;
      const ang = t * 3.2 * Math.PI + c * Math.PI;
      const r = t * 0.95;
      const k = c * nPer + i;
      X[2 * k] = r * Math.cos(ang) + gauss(rnd) * 0.012;
      X[2 * k + 1] = r * Math.sin(ang) + gauss(rnd) * 0.012;
      y[k] = c;
    }
  }
  return { X, y, n: nPer * 2 };
};
