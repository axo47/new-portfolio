"""Original pixel-art companion ("Sprout"): a small leaf-hatted creature. Authored here as ASCII, exported as a sprite sheet.
Frames are derived from one base drawing (squash, stretch, eye shifts, a waving arm), so every pose shares one silhouette language.
Swap public/companion/sheet.png (same 20x24 grid, same frame order) to change the character."""
from PIL import Image
import json, sys

PAL = {'.': None, 'K': (25,25,25), 'G': (63,165,100), 'D': (38,112,74), 'L': (155,217,160), 'C': (246,238,220), 'S': (217,203,176),
       'P': (229,154,166), 'W': (255,255,255)}
W, H = 20, 24
BASE = [
"..........KK........",
".........KLGK.......",
"........KLGGGK......",
".......KLGGGGGK.....",
"......KLGGGGGGDK....",
".....KLGGGGGGGGDK...",
"....KGGGGGGGGGGDK...",
"...KGGGGGGGGGGGDDK..",
"..KKKKKKKKKKKKKKKK..",
"..KCCCCCCCCCCCCCCK..",
"..KCCCKKCCCCKKCCCK..",
"..KCCCKWCCCCKWCCCK..",
"..KCPPCCCCCCCCPPCK..",
"..KCCCCCCKKCCCCCCK..",
"...KSCCCCCCCCCCSK...",
"...KGGGGGGGGGGGGK...",
"..KGGDGGGGGGGGDGGK..",
"..KGGGGGGGGGGGGGGK..",
"..KGDGGGGGGGGGGDGK..",
"...KGGGGGGGGGGGGK...",
"...KDDKK....KKDDK...",
"...KKKK......KKKK...",
]
def grid(rows):
    g = [[c for c in r.ljust(W, '.')[:W]] for r in rows]
    while len(g) < H: g.insert(0, ['.'] * W)   # anchor feet to bottom
    return g
def rows_of(g): return [''.join(r) for r in g]

base = grid(BASE)
def drop_rows(g, idx):  # remove body rows (squash), keep feet on the ground
    g = [r[:] for r in g]
    for i in sorted(idx, reverse=True): del g[i]
    return [['.'] * W for _ in range(H - len(g))] + g
def dup_rows(g, idx):   # duplicate rows (stretch)
    g = [r[:] for r in g]
    for i in sorted(idx, reverse=True): g.insert(i, g[i][:])
    return [r for r in g][len(g) - H:]
def widen(g, rows, by=1):  # squash sideways: add a column in the middle of given rows
    g = [r[:] for r in g]
    for i in rows:
        r = g[i]; mid = W // 2
        r.insert(mid, r[mid]); r.pop(0) if r[0] == '.' else r.pop()
    return g
def set_px(g, pts, c):
    g = [r[:] for r in g]
    for x, y in pts:
        if 0 <= x < W and 0 <= y < H: g[y][x] = c
    return g
def shift_eyes(g, dx):
    g = [r[:] for r in g]
    for y in (12, 13):  # eye rows in the 24-row canvas (rows 10,11 + 2 padding)
        row = g[y]
        for x in range(W): 
            if row[x] in 'KW' and 5 <= x <= 14: row[x] = 'C'
    for ex in (7, 12):
        g[12][ex + dx] = 'K'; g[13][ex + dx] = 'K'; g[13][ex + dx + 1 if dx >= 0 else ex + dx - 1] = 'W'
    return g

OFF = H - len(BASE)  # padding rows on top
idle1 = base
idle2 = [r[:] for r in base]; idle2 = [['.'] * W] + idle2[:-1]  # body bob: whole sprite 1px down? keep feet: shift hat only
idle2 = [r[:] for r in base]
for y in range(0, 10):  # hat rises 1px, body stays
    idle2[y - 1 + OFF] = base[y + OFF][:] if y + OFF - 1 >= 0 else idle2[y - 1 + OFF]
blink = [r[:] for r in base]
for y in (OFF + 10, OFF + 11):
    for x in range(W):
        if blink[y][x] in 'KW' and 5 <= x <= 14: blink[y][x] = 'C'
for x in (6, 7, 12, 13): blink[OFF + 11][x] = 'K'
crouch = drop_rows(base, [OFF + 17, OFF + 18, OFF + 3])
squash = widen(drop_rows(base, [OFF + 17, OFF + 18, OFF + 4]), range(H - 12, H - 2))
stretch = dup_rows(drop_rows(base, [OFF + 20]), [OFF + 16, OFF + 17, OFF + 14])
stretch = set_px(stretch, [(1, OFF + 15), (0, OFF + 14), (18, OFF + 15), (19, OFF + 14)], 'K')
rise = set_px(stretch, [(2, OFF + 14), (17, OFF + 14)], 'G')
fall = set_px(base, [(0, OFF + 12), (1, OFF + 13), (19, OFF + 12), (18, OFF + 13)], 'K')
look_l = shift_eyes(base, -1); look_r = shift_eyes(base, 1)
def arm(g, top):  # a raised arm: dark outline, green sleeve, cream hand on top
    g = set_px(g, [(18, top + 3), (19, top + 3), (19, top + 4), (18, top + 5)], 'K')
    g = set_px(g, [(18, top + 4), (19, top + 5)], 'G')
    g = set_px(g, [(18, top + 2), (19, top + 2), (18, top + 1), (19, top + 1)], 'K')
    g = set_px(g, [(18, top + 2)], 'C')
    return g
wave1 = arm(base, OFF + 7)
wave2 = arm(set_px(base, [(17, OFF + 14)], 'K'), OFF + 9)
sit = drop_rows(base, [OFF + 17, OFF + 18, OFF + 19])
frames = [('idle1', idle1), ('idle2', idle2), ('blink', blink), ('crouch', crouch), ('rise', stretch), ('fall', fall),
          ('land', squash), ('lookL', look_l), ('lookR', look_r), ('wave1', wave1), ('wave2', wave2), ('sit', sit)]
sheet = Image.new('RGBA', (W * len(frames), H), (0, 0, 0, 0))
for i, (name, g) in enumerate(frames):
    for y in range(H):
        for x in range(W):
            c = PAL[g[y][x]]
            if c: sheet.putpixel((i * W + x, y), c + (255,))
out = sys.argv[1] if len(sys.argv) > 1 else 'public/companion/sheet.png'
sheet.save(out)
json.dump({'w': W, 'h': H, 'frames': [n for n, _ in frames]}, open(out.replace('.png', '.json'), 'w'))
sheet.resize((sheet.width * 6, sheet.height * 6), Image.NEAREST).save('/private/tmp/claude-501/s/439401051270/scratchpad/sheet_preview.png')
print('ok', sheet.size)
