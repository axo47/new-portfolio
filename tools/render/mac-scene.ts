/**
 * Offline renderer for the MacBook scroll sequence. Procedural model (no third-party mesh, no trademarks: the lid is blank),
 * studio-lit with PBR aluminium, rendered frame by frame in a real browser (tools/render/render-mac.mjs) to WebP.
 * Deterministic: frame(t) with t in 0..1 is a pure function of t.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const IVORY = "#F8F5EF", INK = "#191919", OX = "#962438", STONE = "#C8B9AC", ROSE = "#E7D0D2";
const W = 1920, H = 1080;
const BW = 35.6, BD = 24.2, BH = 1.0;          // base: width, depth, height (cm)
const INSET_T = 34;   // px of the 2400-wide screen canvas hidden under the model's top bezel
const LT = 0.4;                                   // lid thickness
const SW = 34.8, SH = 22.4, S_BOTTOM = 1.1;       // active screen
const sm = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

let renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera;
let lid: THREE.Group, screenMat: THREE.MeshStandardMaterial, screenCtx: CanvasRenderingContext2D, screenTex: THREE.CanvasTexture;
let floorObj: THREE.Object3D, blobObj: THREE.Object3D;
let slides: HTMLImageElement[] = [];
let slideT = 0;

/* ---------- screen content: the same procedural wall as the site, building up ---------- */
const GLYPHS = ["∫", "∑", "π", "∞", "∂", "∇", "λ", "θ", "σ", "⋈", "∈", "∀", "∃", "≈", "√", "Δ", "φ", "ψ", "Ω", "ℝ"];
const FORMULAS = ["σ_p(R) ⋈ S", "Attention(Q,K,V) = softmax(QKᵀ/√dₖ)V", "A = UΣVᵀ", "θ̂ = argmax ℓ(θ)", "O(n log n)", "P(A|B) = P(B|A)P(A)/P(B)", "∇f(x*) = 0", "KL(P‖Q) = ΣP(x)log(P(x)/Q(x))", "R ⋈ S = σ_{R.a=S.a}(R × S)", "π_A(R ∪ S)"];
const rng = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }
/** a desktop, as on any laptop: wallpaper, menu bar, a window with the profile, a dock. No third-party marks. */
function drawScreen(reveal: number) {
  const c = screenCtx, w = c.canvas.width, h = c.canvas.height - INSET_T;
  // the model's bezel covers the top of the display mesh: the whole desktop is laid out below that edge so the menu bar and notch are not clipped
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.save(); c.translate(0, INSET_T); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  // wallpaper
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#EAD6D6"); g.addColorStop(0.5, IVORY); g.addColorStop(1, "#D9CCC0");
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = rng(47);
  c.textAlign = "center"; c.textBaseline = "middle";
  for (let i = 0; i < 90; i++) {
    const x = r() * w, y = r() * h, s = 40 + r() * 120, k = r(), on = sm(reveal, k * 0.5, k * 0.5 + 0.25);
    if (on <= 0) continue;
    const deg = (Math.sin(x * 0.0021 + y * 0.0015) * 1.1 + Math.cos(y * 0.0026 - x * 0.0011) * 0.8) * 38;
    c.save(); c.translate(x, y); c.rotate((deg * Math.PI) / 180); c.globalAlpha = 0.12 * on * (0.6 + 0.8 * k);
    c.fillStyle = OX; c.font = `${s}px "EB Garamond", serif`; c.fillText(GLYPHS[i % GLYPHS.length], 0, 0); c.restore();
  }
  c.textAlign = "left";
  // menu bar
  const mOn = sm(reveal, 0.0, 0.18), mh = 46;
  c.globalAlpha = mOn; c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(0, 0, w, mh);
  c.fillStyle = "rgba(25,25,25,.12)"; c.fillRect(0, mh, w, 1.5);
  c.textBaseline = "middle"; c.fillStyle = INK;
  c.font = '28px -apple-system, "SF Pro Display", system-ui'; c.fillStyle = INK; c.fillText("\uF8FF", 34, mh / 2 + 2);
  c.fillStyle = INK; c.font = 'bold 22px "JetBrains Mono", monospace'; c.fillText("Portfolio", 80, mh / 2 + 1);
  c.font = '22px "JetBrains Mono", monospace'; ["File", "Edit", "View", "Window", "Help"].forEach((m, i) => c.fillText(m, 250 + i * 110, mh / 2 + 1));
  c.textAlign = "right"; c.fillText("Mon 9:41", w - 34, mh / 2 + 1);
  c.strokeStyle = INK; c.lineWidth = 2.5; rr(c, w - 250, mh / 2 - 8, 34, 16, 4); c.stroke(); c.fillStyle = INK; c.fillRect(w - 246, mh / 2 - 5, 22, 10); c.fillRect(w - 215, mh / 2 - 3, 3, 6);
  c.beginPath(); c.arc(w - 300, mh / 2 + 4, 3, 0, 7); c.fill(); c.textAlign = "left"; c.globalAlpha = 1;
  // a browser window showing the previous version of the site, as slides (crossfade); the first slide is the hero with the photograph
  const wOn = sm(reveal, 0.58, 0.92);
  if (wOn > 0 && slides.length) {
    const ww = 1850, bar = 62, wh = Math.round((ww * slides[0].height) / slides[0].width) + bar, wx = (w - ww) / 2, wy = mh + (h - mh - 190 - wh) / 2 + 16;
    c.save(); c.globalAlpha = wOn; const sc = 0.92 + 0.08 * wOn; c.translate(w / 2, wy + wh / 2); c.scale(sc, sc); c.translate(-w / 2, -(wy + wh / 2));
    c.shadowColor = "rgba(25,25,25,.3)"; c.shadowBlur = 60; c.shadowOffsetY = 24; c.fillStyle = "#FBF9F4"; rr(c, wx, wy, ww, wh, 22); c.fill(); c.shadowColor = "transparent";
    c.save(); rr(c, wx, wy, ww, wh, 22); c.clip();
    c.fillStyle = "rgba(235,230,222,1)"; c.fillRect(wx, wy, ww, bar);
    [OX, STONE, ROSE].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(wx + 38 + i * 36, wy + bar / 2, 10, 0, 7); c.fill(); });
    c.fillStyle = "rgba(255,255,255,.8)"; rr(c, wx + ww / 2 - 330, wy + 14, 660, 34, 17); c.fill();
    c.fillStyle = "rgba(25,25,25,.6)"; c.font = '20px "JetBrains Mono", monospace'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("kevin-ezzedine", wx + ww / 2, wy + bar / 2 + 1); c.textAlign = "left";
    // slide position: 0 .. n-1, held for most of each step, crossfaded briefly between
    const pos = slideT * (slides.length - 1), i0 = Math.floor(Math.min(pos, slides.length - 1)), f = sm(pos - i0, 0.62, 1);
    c.drawImage(slides[i0], wx, wy + bar, ww, wh - bar);
    if (i0 + 1 < slides.length && f > 0) { c.globalAlpha = wOn * f; c.drawImage(slides[i0 + 1], wx, wy + bar, ww, wh - bar); }
    c.restore();
    c.strokeStyle = "rgba(25,25,25,.16)"; c.lineWidth = 2; rr(c, wx, wy, ww, wh, 22); c.stroke();
    c.restore();
  }
  // dock
  const dOn = sm(reveal, 0.14, 0.42);
  if (dOn > 0) {
    const n = 7, is = 104, gap = 22, dw = n * is + (n + 1) * gap, dx = w / 2 - dw / 2, dy = h - is - 2 * gap - 8 + (1 - dOn) * 40;
    c.save(); c.globalAlpha = dOn; c.fillStyle = "rgba(255,255,255,.5)"; rr(c, dx, dy, dw, is + 2 * gap * 0.8, 38); c.fill(); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 2; c.stroke();
    const cols = [OX, INK, ROSE, STONE, IVORY, OX, INK], gl = ["∫", "∇", "⋈", "λ", "σ", "π", "∂"];
    for (let i = 0; i < n; i++) { const x = dx + gap + i * (is + gap), y = dy + gap * 0.8; c.fillStyle = cols[i]; rr(c, x, y, is, is, 24); c.fill(); c.strokeStyle = "rgba(25,25,25,.15)"; c.lineWidth = 2; c.stroke(); c.fillStyle = [OX, INK].includes(cols[i]) ? IVORY : INK; c.font = '60px "EB Garamond", serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(gl[i], x + is / 2, y + is / 2 + 4); }
    c.restore();
  }
  c.textAlign = "left"; c.textBaseline = "alphabetic";
  // notch and rounded display corners
  c.fillStyle = "#050505"; const nw = 330, nh = mh; c.beginPath(); c.roundRect((w - nw) / 2, -INSET_T, nw, nh + INSET_T, [0, 0, 18, 18]); c.fill();
  const R = 34; c.fillStyle = "#050505";
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]] as const) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + sx * R, cy); c.arc(cx + sx * R, cy + sy * R, R, sy > 0 ? -Math.PI / 2 : Math.PI / 2, sx > 0 ? Math.PI : 0, sx * sy > 0); c.closePath(); c.fill(); }
  c.restore();
  // the strip hidden under the bezel continues the first visible row (menu bar, notch), so nothing odd can show through it
  c.drawImage(c.canvas, 0, INSET_T, c.canvas.width, 1, 0, 0, c.canvas.width, INSET_T);
  screenTex.needsUpdate = true;
}

/* ---------- studio environment (reflections for the aluminium) ---------- */
function studioEnv(): THREE.Texture {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 p; void main(){ float h = normalize(p).y; vec3 top = vec3(.95,.93,.89)*1.1, mid = vec3(.80,.76,.71)*.9, low = vec3(.20,.18,.17)*.5;
      vec3 c = h>0. ? mix(mid, top, smoothstep(0.,.9,h)) : mix(mid, low, smoothstep(0.,-.5,h)); gl_FragColor = vec4(c,1.); }`,
  }));
  s.add(dome);
  const box = (w: number, h: number, pos: number[], look: number[], k: number, tint = "#ffffff") => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(pos[0], pos[1], pos[2]); m.lookAt(look[0], look[1], look[2]); s.add(m);
  };
  // overhead softbox with a falloff across it: the lid then carries a long gradient instead of one flat reflection
  { const g = new THREE.PlaneGeometry(40, 24, 24, 1), col: number[] = []; const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const u = (pos.getX(i) + 20) / 40, k = 0.55 + 9.5 * Math.pow(1 - u, 1.6); col.push(k, k * 0.98, k * 0.94); }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(-4, 30, 10); m.lookAt(0, 0, 0); s.add(m); }
  box(5, 30, [-34, 14, 10], [0, 0, 0], 9);                // left strip
  box(8, 26, [34, 10, -6], [0, 0, 0], 4, "#fff1dc");      // right warm strip
  box(26, 4, [0, 7, 40], [0, 0, 0], 3.2);                 // front low strip
  // the back wall is what a closed lid reflects from a raised camera: a tall panel that falls off from top to bottom
  { const g = new THREE.PlaneGeometry(110, 70, 1, 28), col: number[] = []; const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const v = (pos.getY(i) + 35) / 70, k = 0.25 + 8.5 * Math.pow(v, 2.2); col.push(k, k * 0.985, k * 0.95); }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(0, 36, -62); m.lookAt(0, 0, 0); s.add(m); }
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture; pm.dispose(); return tex;
}

const noiseTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!; const id = x.createImageData(256, 256); const r = rng(9);
  for (let i = 0; i < 256 * 256; i++) { const v = 150 + r() * 70; id.data.set([v, v, v, 255], i * 4); }
  x.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); return t;
};

/** The package's own seating rule: LidPivot.rotation.x runs from 1.94 (shut) to 0 (open); the pivot is lifted so the screen bottom never goes under the deck. */
const LID_CLOSED_X = 1.94, HINGE_Y = -0.5, REL_Y = 1.25 - -0.5, REL_Z = -13.2 - -12.2, SEAT_TARGET_Y = 0.7;
function setLid(open: number) {
  const th = LID_CLOSED_X * (1 - open);
  pivot.rotation.x = th;
  const bottom = HINGE_Y + REL_Y * Math.cos(th) - REL_Z * Math.sin(th);
  pivot.position.y = HINGE_Y + Math.max(0, SEAT_TARGET_Y - bottom);
}
let pivot: THREE.Object3D, screenMesh: THREE.Mesh, lidObj: THREE.Object3D, modelRoot: THREE.Object3D;
let screenLocal: THREE.Vector3[] = [];
let BASE_TOP = 1.43;

/** The MacBook is the rigged glTF from the `rigged-macbook-3d` package (MIT) built on "MacBook Pro M3 16-inch 2024" by jackbaeten (CC BY 4.0); see CREDITS in the site. */
async function build() {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync("/node_modules/rigged-macbook-3d/assets/macbook-rigged.glb");
  modelRoot = gltf.scene; scene.add(modelRoot);
  pivot = modelRoot.getObjectByName("LidPivot")!; lidObj = modelRoot.getObjectByName("Lid")!; screenMesh = modelRoot.getObjectByName("Screen") as THREE.Mesh;
  // stand the model on the floor
  setLid(0); modelRoot.updateMatrixWorld(true);
  const box0 = new THREE.Box3().setFromObject(modelRoot.getObjectByName("Base")!); modelRoot.position.y = -box0.min.y; modelRoot.updateMatrixWorld(true);
  BASE_TOP = new THREE.Box3().setFromObject(modelRoot.getObjectByName("Base")!).max.y;
  modelRoot.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; const mat = m.material as THREE.MeshStandardMaterial; if (mat && "envMapIntensity" in mat) mat.envMapIntensity = 1.2; } });
  // the display: the site's own wall and slides drawn on a canvas
  const cv = document.createElement("canvas"); cv.width = 2400; cv.height = Math.round((2400 * SH) / SW); screenCtx = cv.getContext("2d")!;
  screenTex = new THREE.CanvasTexture(cv); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 8;
  screenMat = new THREE.MeshStandardMaterial({ color: "#000", roughness: 0.1, metalness: 0, emissive: "#fff", emissiveMap: screenTex, emissiveIntensity: 0, envMapIntensity: 0.6 });
  screenMesh.material = screenMat;
  // the screen rectangle in the mesh's own space, for projecting its corners later
  const gb = new THREE.Box3().setFromBufferAttribute(screenMesh.geometry.attributes.position as THREE.BufferAttribute);
  const sz = gb.getSize(new THREE.Vector3()), ct = gb.getCenter(new THREE.Vector3());
  const thin = sz.x < sz.y && sz.x < sz.z ? "x" : sz.y < sz.z ? "y" : "z";
  const ax = (["x", "y", "z"] as const).filter((k) => k !== thin);
  screenLocal = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => { const p = ct.clone(); p[ax[0]] += (u * sz[ax[0]]) / 2; p[ax[1]] += (v * sz[ax[1]]) / 2; return p; });
  lid = pivot as unknown as THREE.Group;

  // floor: shadow catcher + contact blob
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const bc = document.createElement("canvas"); bc.width = bc.height = 256; const bx = bc.getContext("2d")!; const g = bx.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, "rgba(25,20,18,.55)"); g.addColorStop(0.55, "rgba(25,20,18,.16)"); g.addColorStop(1, "rgba(25,20,18,0)"); bx.fillStyle = g; bx.fillRect(0, 0, 256, 256);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.35, BD * 1.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false, toneMapped: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; scene.add(blob);
  floorObj = floor; blobObj = blob;
}

export async function init(slideUrls: string[]) {
  const canvas = document.createElement("canvas"); document.body.appendChild(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2); renderer.setSize(W, H, false); // 2x supersampling: edges, key legends and the grille stop crawling from one frame to the next
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(new THREE.Color("#ffffff"), 1);
  scene = new THREE.Scene(); scene.environment = studioEnv();
  camera = new THREE.PerspectiveCamera(30, W / H, 5, 600);
  const sun = new THREE.DirectionalLight("#fff4e6", 2.1); sun.position.set(-26, 60, 30); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 150 }); sun.shadow.radius = 14; sun.shadow.blurSamples = 20; sun.shadow.bias = -0.0004;
  scene.add(sun);
  await Promise.all(["400 1em 'Libre Caslon Condensed'", "400 1em 'EB Garamond'", "400 1em 'JetBrains Mono'", "bold 1em 'JetBrains Mono'"].map((f) => document.fonts.load(f, "Aa∫")));
  slides = await Promise.all(slideUrls.map(async (u) => { const im = new Image(); im.src = u; await im.decode(); return im; }));
  await build();
}

/** Lid angle (deg), screen emissive, reveal, camera. All smooth functions of t. */
export function frame(t: number) {
  const open = sm(t, 0.07, 0.52);
  const theta = 104 * open;
  setLid(theta / 104);
  const lit = sm(theta, 22, 52), reveal = sm(t, 0.46, 0.8);
  screenMat.emissiveIntensity = lit * 1.0; screenMat.envMapIntensity = mix(0.9, 0.35, lit);
  slideT = sm(t, 0.78, 0.98);
  drawScreen(reveal);

  // screen centre / normal in world space for the closing dolly
  modelRoot.updateMatrixWorld(true);
  const C = new THREE.Box3().setFromObject(screenMesh).getCenter(new THREE.Vector3());
  const n = new THREE.Vector3(0, 0, 1);   // the open screen of the rigged model faces straight at +z
  const fill = 41; // distance at which the screen overfills the 16:9 frame
  const e = sm(t, 0.38, 1.0), e2 = sm(t, 0.0, 0.5);
  const yaw = mix(0.52, 0, sm(t, 0.3, 0.78)) * (Math.PI / 1) * (1 - 0) * 0.7;
  const pitch = mix(0.40, Math.asin(n.y), sm(t, 0.15, 0.9));
  const dist = mix(104, fill, sm(t, 0.34, 1.0));
  const T0 = new THREE.Vector3(0, 10, 0);
  const target = T0.clone().lerp(C, e);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  camera.position.copy(target).addScaledVector(dir, dist);
  camera.lookAt(target);
  const shift = mix(0.2, 0, sm(t, 0.0, 0.5)) * W;
  camera.setViewOffset(W, H, -shift, 0, W, H);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);

  const P = (v: THREE.Vector3) => { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H]; };
  const corner = P(new THREE.Vector3(BW / 2 - 1.2, BASE_TOP, BD / 2 - 0.6));
  const q = screenLocal.map((v) => P(v.clone().applyMatrix4(screenMesh.matrixWorld)));
  const lidTR = P(new THREE.Box3().setFromObject(lidObj).max.clone());
  return { t, theta, corner, lidTR, screen: q, center: P(new THREE.Vector3(0, BASE_TOP / 2, 0)) };
}
/** silhouette of the laptop only (no floor, no shadow), for compositing it opaque over the page */
export function mask() {
  const prev = renderer.getClearColor(new THREE.Color()).clone();
  floorObj.visible = false; blobObj.visible = false;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
  renderer.setClearColor(new THREE.Color("#000000"), 1);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  scene.overrideMaterial = null; floorObj.visible = true; blobObj.visible = true; renderer.setClearColor(prev, 1);
  return url;
}
/** dev helper: structure of the rigged GLB */
async function inspect() {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  const g = await l.loadAsync("/node_modules/rigged-macbook-3d/assets/macbook-rigged.glb");
  g.scene.updateMatrixWorld(true);
  const f = (v: THREE.Vector3) => v.toArray().map((x) => +x.toFixed(3)).join(", ");
  const out: string[] = [];
  g.scene.traverse((o) => { const b = new THREE.Box3().setFromObject(o); out.push(`${o.type} ${o.name || "-"} pos ${f(o.position)} rot ${[o.rotation.x, o.rotation.y, o.rotation.z].map((x) => +x.toFixed(3)).join(",")} scl ${f(o.scale)} bbox ${b.isEmpty() ? "-" : f(b.min) + " -> " + f(b.max)}`); });
  const pv = g.scene.getObjectByName("LidPivot")!;
  const sc = g.scene.getObjectByName("Screen") as THREE.Mesh;
  for (let a = 0; a <= 2.5; a += 0.25) { pv.rotation.x = a; g.scene.updateMatrixWorld(true); const gb = new THREE.Box3().setFromBufferAttribute(sc.geometry.attributes.position as THREE.BufferAttribute); const c = gb.getCenter(new THREE.Vector3()).applyMatrix4(sc.matrixWorld);
    const n = new THREE.Vector3(); const sz = gb.getSize(new THREE.Vector3()); const th = sz.x < sz.y && sz.x < sz.z ? "x" : sz.y < sz.z ? "y" : "z"; const e = new THREE.Vector3(); e[th] = 1; n.copy(e).transformDirection(sc.matrixWorld);
    out.push(`rot ${a.toFixed(2)}: thin ${th} centre ${f(c)} normal ${f(n)}`); }
  const scr = g.scene.getObjectByName("Screen")!;
  scr.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const uv = m.geometry.attributes.uv; const mn = [1e9, 1e9], mx = [-1e9, -1e9]; for (let i = 0; i < uv.count; i++) { mn[0] = Math.min(mn[0], uv.getX(i)); mx[0] = Math.max(mx[0], uv.getX(i)); mn[1] = Math.min(mn[1], uv.getY(i)); mx[1] = Math.max(mx[1], uv.getY(i)); } out.push(`screen ${m.name} verts ${m.geometry.attributes.position.count} uv ${mn} .. ${mx} mat ${(m.material as THREE.Material).name}`); } });
  return out;
}
(window as unknown as Record<string, unknown>).MAC = { init, frame, mask, inspect };
