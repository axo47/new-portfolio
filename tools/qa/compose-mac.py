#!/usr/bin/env python3
"""Composite one rendered frame (on white) and its silhouette mask into an RGBA image:
the laptop is fully opaque, the floor shadow becomes a soft black alpha. usage: compose-mac.py frames_dir index out.png"""
import sys
import numpy as np
from PIL import Image
d, i, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
N = np.asarray(Image.open(f"{d}/f{i:04d}.png").convert("RGB"), dtype=np.float32)
m = np.asarray(Image.open(f"{d}/m{i:04d}.png").convert("L"), dtype=np.float32)[..., None] / 255.0
lum = N.mean(axis=2, keepdims=True) / 255.0
s = np.clip(1.0 - lum, 0, 1)                      # shadow strength where there is no laptop
A = m + (1 - m) * s
mac = np.clip((N - (1 - m) * 255.0) / np.maximum(m, 1e-3), 0, 255)
prem = m * mac                                     # shadow is black: contributes 0
rgb = np.where(A > 1e-3, prem / np.maximum(A, 1e-3), 0)
Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(A * 255, 0, 255)]).astype(np.uint8), "RGBA").save(out)
