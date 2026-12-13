import * as THREE from "three";
import { W, H, spreadBox } from "./layout";

/**
 * The contact book: a hardcover that opens as the page scrolls. Written for this site (Three.js only, no model files).
 *
 * Construction (units: one page is W x H):
 *  - back board and right page block lie still; the front board and the left page block are one "leaf" made of
 *    32 slices chained from the spine. Each slice is rotated by an angle that leads near the spine and trails at the
 *    free edge, so the cover and its pages bend as they swing over, then settle flat.
 *  - the page blocks are thinner at the gutter than at the fore-edge (pages dip into the binding), which is what
 *    shades the open spread like a real book.
 *  - the camera starts at three quarters above the closed book and ends straight above the spread, framed so that the
 *    spread covers exactly the rectangle where the HTML pages are laid out.
 * The scene renders only while the scroll progress is changing (no idle loop).
 */

const CB = 0.022; // board thickness
const TS = 0.07; // page block thickness, per side
const N = 32; // slices over the page width
const NC = N + 1; // the board overhangs the pages by one slice
const DX = W / N;
const HC = H / 2 + 0.03; // board half height
const HS = H / 2; // page half height
const DIP = 0.032; // how far the pages sink into the gutter
const DIPLEN = 0.12;
const FOV = 26;

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x: number) => { const t = cl(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const thickAt = (j: number, dip: number) => {
  const x = j * DX;
  return TS - dip * Math.exp(-x / DIPLEN) - 0.01 * sm((x - 0.93) / 0.07);
};

/** A slab bent along a curve: top, bottom, two long edges and the free end, with one material group each. */
class Ribbon {
  readonly geo = new THREE.BufferGeometry();
  private pos: Float32Array;
  private cols: number;
  private half: number;
  private off: number[];
  constructor(cols: number, half: number) {
    this.cols = cols; this.half = half;
    const k = (cols + 1) * 2;
    this.off = [0, k, 2 * k, 3 * k, 4 * k];
    const nv = 4 * k + 4;
    this.pos = new Float32Array(nv * 3);
    const uv = new Float32Array(nv * 2);
    const idx: number[] = [];
    const strip = (o: number, flip: boolean, mat: number) => {
      const start = idx.length;
      for (let j = 0; j < cols; j++) {
        const a = o + 2 * j, b = a + 1, c = a + 2, d = a + 3;
        if (!flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
      this.geo.addGroup(start, idx.length - start, mat);
    };
    strip(this.off[0], false, 0); // top
    strip(this.off[1], true, 1); // bottom
    strip(this.off[2], false, 2); // +z edge
    strip(this.off[3], true, 3); // -z edge
    const cap = 4 * k;
    const s = idx.length;
    idx.push(cap, cap + 2, cap + 1, cap + 1, cap + 2, cap + 3);
    this.geo.addGroup(s, 6, 4);
    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      for (let q = 0; q < 4; q++) {
        const o = this.off[q] + 2 * j;
        if (q < 2) { uv[o * 2] = u; uv[o * 2 + 1] = 1; uv[(o + 1) * 2] = u; uv[(o + 1) * 2 + 1] = 0; }
        else { uv[o * 2] = u; uv[o * 2 + 1] = 1; uv[(o + 1) * 2] = u; uv[(o + 1) * 2 + 1] = 0; }
      }
    }
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], i) => { uv[(cap + i) * 2] = u; uv[(cap + i) * 2 + 1] = v; });
    this.geo.setIndex(idx);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  /** cx, cy: the curve; nx, ny: its normal; top and bot: signed offsets along the normal */
  update(cx: number[], cy: number[], nx: number[], ny: number[], top: number[], bot: number[]) {
    const p = this.pos, h = this.half, o = this.off;
    const put = (i: number, x: number, y: number, z: number) => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
    for (let j = 0; j <= this.cols; j++) {
      const tx = cx[j] + nx[j] * top[j], ty = cy[j] + ny[j] * top[j];
      const bx = cx[j] + nx[j] * bot[j], by = cy[j] + ny[j] * bot[j];
      put(o[0] + 2 * j, tx, ty, -h); put(o[0] + 2 * j + 1, tx, ty, h);
      put(o[1] + 2 * j, bx, by, -h); put(o[1] + 2 * j + 1, bx, by, h);
      put(o[2] + 2 * j, tx, ty, h); put(o[2] + 2 * j + 1, bx, by, h);
      put(o[3] + 2 * j, tx, ty, -h); put(o[3] + 2 * j + 1, bx, by, -h);
    }
    const j = this.cols, cap = o[4];
    const tx = cx[j] + nx[j] * top[j], ty = cy[j] + ny[j] * top[j];
    const bx = cx[j] + nx[j] * bot[j], by = cy[j] + ny[j] * bot[j];
    put(cap, tx, ty, -h); put(cap + 1, tx, ty, h); put(cap + 2, bx, by, -h); put(cap + 3, bx, by, h);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
}

/** The rounded cloth spine, a ribbon and two fan caps, from the back board up to the front board. */
class Spine {
  readonly ribbon = new THREE.BufferGeometry();
  readonly caps = new THREE.BufferGeometry();
  private M = 18;
  private rp: Float32Array;
  private cp: Float32Array;
  constructor() {
    const M = this.M;
    this.rp = new Float32Array((M + 1) * 2 * 3);
    this.cp = new Float32Array((M + 1) * 2 * 3);
    const ri: number[] = [], ci: number[] = [];
    for (let k = 0; k < M; k++) { const a = 2 * k; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let k = 1; k < M; k++) { ci.push(0, k, k + 1); const o = M + 1; ci.push(o, o + k + 1, o + k); }
    this.ribbon.setIndex(ri); this.ribbon.setAttribute("position", new THREE.BufferAttribute(this.rp, 3));
    this.caps.setIndex(ci); this.caps.setAttribute("position", new THREE.BufferAttribute(this.cp, 3));
  }
  update(bulge: number, top: number) {
    const M = this.M;
    for (let k = 0; k <= M; k++) {
      const s = k / M, x = -bulge * Math.sin(Math.PI * s), y = top * s;
      this.rp.set([x, y, -HC, x, y, HC], k * 6);
      this.cp.set([x, y, -HC], k * 3);
      this.cp.set([x, y, HC], (M + 1) * 3 + k * 3);
    }
    (this.ribbon.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.caps.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.ribbon.computeVertexNormals(); this.caps.computeVertexNormals();
    this.ribbon.computeBoundingSphere(); this.caps.computeBoundingSphere();
  }
}

/* ---------- textures, all drawn here (no image files) ---------- */

const canvas2d = (w: number, h: number) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, aniso = 8) => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
};
const rand = (() => { let s = 20261213; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

const paperTexture = () => {
  const [c, g] = canvas2d(1024, 64);
  g.fillStyle = "#F8F5EF"; g.fillRect(0, 0, 1024, 64);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(120,100,80,${rand() * 0.035})`; g.fillRect(rand() * 1024, rand() * 64, 1 + rand() * 2, 1); }
  // the page darkens toward the binding and, very slightly, at the fore-edge
  const grad = g.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, "rgba(60,40,30,0.30)"); grad.addColorStop(0.05, "rgba(60,40,30,0.12)"); grad.addColorStop(0.22, "rgba(60,40,30,0.02)");
  grad.addColorStop(0.9, "rgba(60,40,30,0)"); grad.addColorStop(1, "rgba(60,40,30,0.07)");
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 64);
  return tex(c);
};
const edgeTexture = () => {
  const [c, g] = canvas2d(8, 96);
  for (let y = 0; y < 96; y++) { const v = 232 + Math.round(rand() * 18) - (y % 2 ? 10 : 0); g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.fillRect(0, y, 8, 1); }
  return tex(c, 4);
};
const clothTexture = (title?: { top: string; name: string; sub: string }) => {
  const w = 1024, h = 1400;
  const [c, g] = canvas2d(w, h);
  g.fillStyle = "#7c1d2d"; g.fillRect(0, 0, w, h);
  // woven cloth: faint crossed threads and fibre noise
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.035 + rand() * 0.03})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,230,230,${0.012 + rand() * 0.02})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 14000; i++) { g.fillStyle = rand() > 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,220,220,0.04)"; g.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 1); }
  if (title) {
    const foil = "#E9DCCD";
    const stamp = (draw: () => void) => { g.save(); g.fillStyle = "rgba(0,0,0,0.38)"; g.strokeStyle = "rgba(0,0,0,0.38)"; g.translate(1.5, 2); draw(); g.restore(); g.fillStyle = foil; g.strokeStyle = foil; draw(); };
    const cx = w * 0.53;
    g.textAlign = "center";
    stamp(() => { g.lineWidth = 3; g.strokeRect(w * 0.1, h * 0.06, w * 0.82, h * 0.88); });
    stamp(() => { g.lineWidth = 1.5; g.strokeRect(w * 0.12, h * 0.075, w * 0.78, h * 0.85); });
    g.font = "400 34px 'JetBrains Mono Variable','JetBrains Mono',monospace";
    stamp(() => g.fillText(title.top, cx, h * 0.17));
    g.font = "400 104px 'Libre Caslon Condensed','EB Garamond Variable',serif";
    stamp(() => g.fillText(title.name, cx, h * 0.46));
    stamp(() => { g.fillRect(cx - 90, h * 0.51, 180, 3); });
    g.font = "italic 400 56px 'Libre Caslon Condensed','EB Garamond Variable',serif";
    stamp(() => g.fillText("Kevin Ezzedine", cx, h * 0.585));
    g.font = "400 100px 'EB Garamond Variable',serif";
    stamp(() => g.fillText("∎", cx, h * 0.86));
    g.font = "400 26px 'JetBrains Mono Variable','JetBrains Mono',monospace";
    stamp(() => g.fillText(title.sub, cx, h * 0.91));
  }
  return tex(c, 16);
};

/* ---------- the scene ---------- */

export interface BookOptions {
  canvas: HTMLCanvasElement;
  lang: "fr" | "en";
  /** called after every drawn frame with the eased progress, to drive the HTML overlay */
  onFrame: (p: number) => void;
}
export interface BookHandle {
  setProgress(p: number): void;
  jump(p: number): void;
  setLang(l: "fr" | "en"): void;
  resize(): void;
  dispose(): void;
}

const coverText = (l: "fr" | "en") => ({ top: "§ 5", name: l === "fr" ? "Correspondance" : "Correspondence", sub: "contact.tex" });

export const createBook = async ({ canvas, lang, onFrame }: BookOptions): Promise<BookHandle> => {
  try { await Promise.all([document.fonts.load("120px 'Libre Caslon Condensed'"), document.fonts.load("italic 40px 'Libre Caslon Condensed'"), document.fonts.load("30px 'JetBrains Mono Variable'")]); } catch { /* the cover falls back to the system serif */ }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4ce, 2.15));
  const sun = new THREE.DirectionalLight(0xfff6ec, 1.3);
  sun.position.set(-1.6, 4, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 9 });
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ color: 0x191919, opacity: 0.2 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; ground.receiveShadow = true;
  scene.add(ground);

  const paperT = paperTexture(), edgeT = edgeTexture();
  let coverT = clothTexture(coverText(lang));
  const clothPlain = clothTexture();
  const mk = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...p });
  const paper = mk({ map: paperT, roughness: 0.92, metalness: 0 });
  const edges = mk({ map: edgeT, roughness: 0.95 });
  const endpaper = mk({ color: 0xddd3c6, roughness: 0.95 });
  const clothFront = mk({ map: coverT, roughness: 0.82, metalness: 0 });
  const cloth = mk({ map: clothPlain, roughness: 0.84 });

  const book = new THREE.Group();
  scene.add(book);

  const backR = new Ribbon(NC, HC);
  const rightR = new Ribbon(N, HS);
  const coverR = new Ribbon(NC, HC);
  const leftR = new Ribbon(N, HS);
  const spine = new Spine();
  const meshes = [
    new THREE.Mesh(backR.geo, [endpaper, cloth, cloth, cloth, cloth]),
    new THREE.Mesh(rightR.geo, [paper, paper, edges, edges, edges]),
    new THREE.Mesh(coverR.geo, [clothFront, endpaper, cloth, cloth, cloth]),
    new THREE.Mesh(leftR.geo, [paper, paper, edges, edges, edges]),
    new THREE.Mesh(spine.ribbon, cloth),
    new THREE.Mesh(spine.caps, cloth),
  ];
  for (const m of meshes) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; book.add(m); }
  // the cover must not shadow itself on its own face
  meshes[2].receiveShadow = false;

  const ix = (n: number) => Array.from({ length: n + 1 }, (_, j) => j);
  const zeros = (n: number) => new Array(n + 1).fill(0);
  const ones = (n: number) => new Array(n + 1).fill(1);
  const jx = ix(NC).map((j) => j * DX);

  let dClosed = 4, dOpen = 3;

  const layout = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const tan = Math.tan((FOV * Math.PI) / 360);
    const box = spreadBox(w, h);
    dOpen = (W * h) / (box.w * tan);
    // closed book: a comfortable size, limited by width and by height
    const bookPx = Math.min(w * 0.44, h * 0.62);
    dClosed = h / (2 * tan * (bookPx / (NC * DX)));
  };

  const draw = (p: number) => {
    const u = cl((p - 0.05) / 0.64);
    const lag = 0.28;
    const psi = (s: number) => Math.PI * sm(cl(u * (1 + lag) - lag * s));
    const op = sm(u);
    const originY = CB + 2 * TS * (1 - op);
    const dip = DIP * sm(u * 1.15);

    // chain of slices from the spine
    const cx = [0], cy = [originY];
    for (let j = 0; j < NC; j++) {
      const a = psi((j + 0.5) / NC);
      cx.push(cx[j] + DX * Math.cos(a)); cy.push(cy[j] + DX * Math.sin(a));
    }
    const nx: number[] = [], ny: number[] = [];
    for (let j = 0; j <= NC; j++) { const a = psi(j / NC); nx.push(-Math.sin(a)); ny.push(Math.cos(a)); }
    const th = ix(NC).map((j) => thickAt(j, dip));

    backR.update(jx, zeros(NC), zeros(NC), ones(NC), new Array(NC + 1).fill(CB), zeros(NC));
    rightR.update(jx.slice(0, N + 1), new Array(N + 1).fill(CB), zeros(N), ones(N), th.slice(0, N + 1), zeros(N));
    coverR.update(cx, cy, nx, ny, new Array(NC + 1).fill(CB), zeros(NC));
    leftR.update(cx.slice(0, N + 1), cy.slice(0, N + 1), nx.slice(0, N + 1), ny.slice(0, N + 1), zeros(N), th.slice(0, N + 1).map((t) => -t));
    spine.update(0.004 + 0.04 * (1 - op), originY + CB);

    // the closed book sits centred; the open spread is centred on the binding
    book.position.x = -0.5 * W * (1 - sm(u * 1.2));
    book.rotation.y = -0.2 * (1 - sm((p - 0.0) / 0.45));

    const c = sm((p - 0.28) / 0.6);
    const el = lerp(34, 89.6, c) * (Math.PI / 180);
    const d = lerp(dClosed, dOpen, c);
    const topY = CB + TS;
    const ty = lerp(0.08, topY, c);
    camera.position.set(0, ty + d * Math.sin(el), d * Math.cos(el));
    camera.lookAt(0, ty, 0);
    renderer.render(scene, camera);
    onFrame(p);
  };

  let target = 0, cur = 0, raf = 0, last = 0, dead = false;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    cur += (target - cur) * (1 - Math.exp(-dt * 8));
    if (Math.abs(target - cur) < 2e-4) cur = target;
    draw(cur);
    raf = cur !== target && !dead ? requestAnimationFrame(tick) : 0;
  };

  layout();
  draw(0);

  return {
    setProgress(p) { target = cl(p); if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    jump(p) { target = cur = cl(p); draw(cur); },
    setLang(l) {
      coverT.dispose();
      coverT = clothTexture(coverText(l));
      clothFront.map = coverT; clothFront.needsUpdate = true;
      draw(cur);
    },
    resize() { layout(); draw(cur); },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      for (const m of meshes) m.geometry.dispose();
      [paper, edges, endpaper, clothFront, cloth].forEach((m) => m.dispose());
      [paperT, edgeT, coverT, clothPlain].forEach((t) => t.dispose());
      ground.geometry.dispose(); (ground.material as THREE.Material).dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
};
