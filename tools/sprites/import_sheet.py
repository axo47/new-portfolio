#!/usr/bin/env python3
"""Turn a PNG or GIF supplied (and licensed) by the owner into public/companion/sheet.png.

    python3 tools/sprites/import_sheet.py path/to/character.gif
    python3 tools/sprites/import_sheet.py path/to/character.png [--cell 20x24]

Inputs
  * a 12-frame sheet already in the project order (width = 12 * cell width): copied as is;
  * a GIF (animation): frames are cropped to one common box and fitted into a cell;
    the first two distinct frames become idle1/idle2, the rest of the loop becomes the wave;
  * a single PNG: used as the base pose.
Missing poses (crouch, rise, fall, land, look, sit) are derived from the base pose with
squash/stretch/flip/shift, so the scroll choreography keeps working with any single sprite.

The script never downloads anything and does not ship any character: the asset must be
provided by the owner, who is responsible for the rights to it.
"""
import json, sys
from PIL import Image, ImageSequence

ORDER = ["idle1", "idle2", "blink", "crouch", "rise", "fall", "land", "lookL", "lookR", "wave1", "wave2", "sit"]


def bbox_union(frames):
    box = None
    for f in frames:
        b = f.getchannel("A").getbbox()
        if b:
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    return box


def fit(img, cw, ch):
    """crop already applied; scale (nearest) to fit the cell, feet on the bottom edge"""
    s = min((cw - 1) / img.width, (ch - 1) / img.height)
    w, h = max(1, round(img.width * s)), max(1, round(img.height * s))
    img = img.resize((w, h), Image.NEAREST)
    cell = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    cell.paste(img, ((cw - w) // 2, ch - h), img)
    return cell


def warp(cell, sx, sy, dx=0, dy=0, flip=False):
    """squash/stretch around the feet, then shift"""
    cw, ch = cell.size
    b = cell.getchannel("A").getbbox() or (0, 0, cw, ch)
    sprite = cell.crop(b)
    if flip:
        sprite = sprite.transpose(Image.FLIP_LEFT_RIGHT)
    w, h = max(1, round(sprite.width * sx)), max(1, round(sprite.height * sy))
    sprite = sprite.resize((w, h), Image.NEAREST)
    out = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    out.paste(sprite, (max(0, min(cw - w, (cw - w) // 2 + dx)), max(0, min(ch - h, ch - h + dy))), sprite)
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    cw, ch = 20, 24
    if "--cell" in sys.argv:
        cw, ch = map(int, sys.argv[sys.argv.index("--cell") + 1].lower().split("x"))
        args = [a for a in args if "x" not in a.lower() or "." in a]
    if not args:
        sys.exit(__doc__)
    src = Image.open(args[0])
    frames = [f.convert("RGBA") for f in ImageSequence.Iterator(src)]

    if len(frames) == 1 and src.width == cw * len(ORDER) and src.height == ch:
        sheet = frames[0]
    else:
        box = bbox_union(frames)
        if not box:
            sys.exit("the image is fully transparent (a GIF needs a transparent background)")
        cells = [fit(f.crop(box), cw, ch) for f in frames]
        # keep distinct poses only (GIFs repeat frames)
        uniq = []
        for c in cells:
            if not any(c.tobytes() == u.tobytes() for u in uniq):
                uniq.append(c)
        base = uniq[0]
        idle2 = uniq[1] if len(uniq) > 1 else warp(base, 1, 0.96)
        loop = uniq[2:] or [base, idle2]
        wave1, wave2 = loop[0], loop[min(1, len(loop) - 1)]
        poses = {
            "idle1": base, "idle2": idle2,
            "blink": warp(base, 1, 0.97),
            "crouch": warp(base, 1.12, 0.78),
            "rise": warp(base, 0.9, 1.1),
            "fall": warp(base, 0.92, 1.06),
            "land": warp(base, 1.14, 0.84),
            "lookL": base, "lookR": warp(base, 1, 1, flip=True),
            "wave1": wave1, "wave2": wave2,
            "sit": warp(base, 1, 0.82),
        }
        sheet = Image.new("RGBA", (cw * len(ORDER), ch), (0, 0, 0, 0))
        for i, k in enumerate(ORDER):
            sheet.paste(poses[k], (i * cw, 0))
    sheet.save("public/companion/sheet.png")
    json.dump({"w": cw, "h": ch, "frames": ORDER}, open("public/companion/sheet.json", "w"))
    print(f"wrote public/companion/sheet.png ({sheet.width}x{sheet.height}), cell {cw}x{ch}")
    if (cw, ch) != (20, 24):
        print("cell size changed: update CELL in src/experience/companion.tsx")


main()
