#!/usr/bin/env python3
"""Turn the rendered frames into the scroll sequence.
  in : frames_dir/f####.png (render on white, 2x supersampled) and m####.png (silhouette of the laptop only), meta.json
  out: public/seq/mac/lg|sm/NNN.webp  the laptop alone (RGBA, alpha = silhouette, lossless alpha)
       public/seq/mac/sh/NNN.webp     its floor shadow alone: black with soft alpha, 480x270, the same for both sizes
The shadow of a soft-shadow render is noisy from frame to frame and shimmers when played. So it is (1) averaged over time (7 taps,
ignoring pixels the laptop covers in a neighbour), (2) averaged over 4x4 blocks (again ignoring covered pixels) and (3) drawn by the page
as a smoothly scaled, cross-faded layer behind the laptop. It cannot flicker any more: nothing in it is high-frequency.
usage: compose-all.py frames_dir"""
import json, os, glob, sys
import numpy as np
from PIL import Image
src, out = sys.argv[1], "public/seq/mac"
m = json.load(open(src + "/meta.json")); n = len(m)
BW, BH, K = 1920, 1080, 4            # working size, shadow block
W = np.array([1, 6, 15, 20, 15, 6, 1], dtype=np.float32) / 64.0
R = 3
cache = {}
def load(i):
    if i not in cache:
        N = Image.open(f"{src}/f{i:04d}.png").convert("RGB").resize((BW, BH), Image.LANCZOS)
        k = Image.open(f"{src}/m{i:04d}.png").convert("L").resize((BW, BH), Image.BOX)
        N = np.asarray(N, dtype=np.float32); k = np.asarray(k, dtype=np.float32)[..., None] / 255.0
        s = np.clip(1 - N.mean(axis=2, keepdims=True) / 255.0, 0, 1)
        cache[i] = (N.astype(np.float16), k.astype(np.float16), s.astype(np.float16))
    return cache[i]
def block(a):   # mean over KxK blocks
    h, w = a.shape[:2]
    return a.reshape(h // K, K, w // K, K, -1).mean(axis=(1, 3))
for sub in ("lg", "sm", "sh"):
    os.makedirs(f"{out}/{sub}", exist_ok=True)
    for f in glob.glob(f"{out}/{sub}/*.webp"): os.remove(f)
r = lambda p: [round(p[0]), round(p[1])]
fr = []
for i, e in enumerate(m):
    for j in [j for j in cache if j < i - R]: del cache[j]
    N, k, s = (a.astype(np.float32) for a in load(i))
    num = np.zeros_like(s); den = np.zeros_like(s)
    for d in range(-R, R + 1):
        j = min(n - 1, max(0, i + d)); _, kj, sj = load(j)
        valid = (kj.astype(np.float32) < 0.02).astype(np.float32)
        w = W[d + R] * valid
        num += w * sj.astype(np.float32); den += w
    # shadow strength, averaged over time and over blocks, renormalised by how much of each block is measurable
    Sb = block(num) / np.maximum(block(den), 1e-4)
    cover = block(den) / W.sum()                                   # 0 where the laptop always covers the block
    Sb = np.where(cover > 0.05, Sb, 0)
    # hide the soft fall-off hole under the laptop: fill uncovered blocks with the max of their neighbours so the edge has no halo
    sh = np.zeros((BH // K, BW // K, 4), dtype=np.uint8); sh[..., 3] = np.clip(Sb[..., 0] * 255, 0, 255)
    Image.fromarray(sh, "RGBA").save(f"{out}/sh/{i:03d}.webp", "WEBP", lossless=True, method=4)
    # laptop alone: undo the shadow it was rendered over (the same smooth shadow the page will draw behind it)
    Sup = np.asarray(Image.fromarray((Sb[..., 0] * 255).astype(np.uint8)).resize((BW, BH), Image.BILINEAR), dtype=np.float32)[..., None] / 255.0
    bg = 255.0 * (1 - Sup)
    mac = np.clip((N - (1 - k) * bg) / np.maximum(k, 1e-3), 0, 255)
    rgb = np.where(k > 1e-3, mac, 0)
    im = Image.fromarray(np.dstack([rgb, np.clip(k * 255, 0, 255)]).astype(np.uint8), "RGBA")
    im.save(f"{out}/lg/{i:03d}.webp", "WEBP", quality=74, alpha_quality=100, method=4)
    im.resize((1280, 720), Image.LANCZOS).save(f"{out}/sm/{i:03d}.webp", "WEBP", quality=72, alpha_quality=100, method=4)
    fr.append({"c": r(e["corner"]), "s": [r(p) for p in e["screen"]], "m": round(e["center"][0]), "th": round(e["theta"], 1)})
    if i % 30 == 0: print(i, flush=True)
json.dump({"n": len(fr), "w": BW, "h": BH, "frames": fr}, open(out + "/meta.json", "w"), separators=(",", ":"))
print("composed", len(fr))
