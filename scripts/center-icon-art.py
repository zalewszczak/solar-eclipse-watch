#!/usr/bin/env python3
"""
Centres the visible art of every per-icon PNG inside its own canvas, so the C code can draw each icon cell at the
same spot (left edge of the layout box, vertically centred in the row) with no per-icon offsets.

  python3 scripts/center-icon-art.py      (then: python3 scripts/generate-icon-atlas.py)

Folders: resources/images/{fullcolor,simple,hollow}/*.png. Idempotent. When the free space is odd
the extra pixel goes right / below. Forecast glyphs are left alone (they are half-icons by design).
"""
import glob
import os
import sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "resources")
moved = 0
for d in ("",):
    for style in ("fullcolor", "simple", "hollow"):
        for f in sorted(glob.glob(os.path.join(ROOT, "images", style, "*.png"))):
            im = Image.open(f).convert("RGBA")
            bb = im.getchannel("A").getbbox()
            if not bb:
                continue
            w, h = im.size
            nx = (w - (bb[2] - bb[0])) // 2
            ny = (h - (bb[3] - bb[1])) // 2
            if nx == bb[0] and ny == bb[1]:
                continue
            art = im.crop(bb)
            out = Image.new("RGBA", im.size, (0, 0, 0, 0))
            out.paste(art, (nx, ny))
            out.save(f)
            moved += 1
print("re-centred %d icon PNG(s)" % moved)
