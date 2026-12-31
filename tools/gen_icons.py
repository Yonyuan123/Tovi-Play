#!/usr/bin/env python3
"""
Generate XTC watch launcher icons + 12 NovaBili x MD3 24x24 UI icons (3x supersampled RGBA PNG).
"""
import math
import os
from PIL import Image, ImageDraw

BASE_IMG_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "watch-app",
    "common",
    "img",
)
IC_DIR = os.path.join(BASE_IMG_DIR, "ic")


def draw_tovi_icon(size, radius=10, forbidden=False):
    """Draw 4x supersampled Scheme B (Vermilion Fold Monogram) unified brand LOGO."""
    s = 4
    sz = size * s
    im = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    k = sz / 128.0
    bg = (68, 72, 78, 255) if forbidden else (232, 73, 42, 255)
    fg = (232, 234, 238, 255) if forbidden else (255, 255, 255, 255)
    fold = (188, 192, 198, 255) if forbidden else (255, 212, 196, 255)

    # Outer squircle (matches logo_b.svg rx=28 / 128)
    sq_r = int(round((28.0 / 128.0) * sz))
    d.rounded_rectangle([0, 0, sz - 1, sz - 1], radius=sq_r, fill=bg)

    # White T crossbar clipped diagonally at top-right: (32,25)->(78,25)->(101,48)->(26,48)
    # Build cleanly using polygon + left rounded caps
    d.rounded_rectangle([26 * k, 25 * k, 78 * k, 48 * k], radius=6 * k, fill=fg)
    d.polygon([
        (72 * k, 25 * k),
        (78 * k, 25 * k),
        (101 * k, 48 * k),
        (72 * k, 48 * k),
    ], fill=fg)

    # Solid white stem seamlessly joined
    d.rounded_rectangle([53 * k, 41 * k, 75 * k, 103 * k], radius=6 * k, fill=fg)

    # Folded skin-layer triangle at top-right corner
    d.polygon([
        (78 * k, 25 * k),
        (78 * k, 48 * k),
        (101 * k, 48 * k),
    ], fill=fold)

    # Lower-right circular ring forming subtle 'To' monogram
    cx, cy, r_ring, sw = 92 * k, 88 * k, 10.5 * k, max(2, int(round(6 * k)))
    d.ellipse([cx - r_ring - sw / 2, cy - r_ring - sw / 2, cx + r_ring + sw / 2, cy + r_ring + sw / 2],
              outline=fg, width=sw)

    return im.resize((size, size), Image.Resampling.LANCZOS)


def make_ui_icon(draw_fn, out_name):
    # Render at 72x72 (3x) and downsample cleanly to 24x24 for crisp anti-aliasing
    s = 72
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    draw_fn(d, s)
    out = im.resize((24, 24), Image.Resampling.LANCZOS)
    p = os.path.join(IC_DIR, out_name)
    out.save(p, format="PNG", optimize=True)
    return os.path.getsize(p)


def ic_back(d, s):
    c = (229, 229, 234, 255)
    d.line([(44, 16), (22, 36), (44, 56)], fill=c, width=7, joint="curve")
    d.line([(24, 36), (54, 36)], fill=c, width=7)


def ic_arrow_r(d, s):
    c = (138, 138, 144, 255)
    d.line([(26, 16), (48, 36), (26, 56)], fill=c, width=7, joint="curve")


def ic_search(d, s):
    c = (229, 229, 234, 255)
    d.ellipse([12, 12, 46, 46], outline=c, width=6)
    d.line([(42, 42), (59, 59)], fill=c, width=7)


def ic_person(d, s):
    c = (229, 229, 234, 255)
    d.ellipse([24, 12, 48, 36], outline=c, width=6)
    d.arc([13, 38, 59, 70], 195, 345, fill=c, width=6)


def ic_settings(d, s):
    c = (229, 229, 234, 255)
    cx = cy = 36
    for a in range(0, 360, 45):
        r = math.radians(a)
        x1, y1 = cx + 19 * math.cos(r), cy + 19 * math.sin(r)
        x2, y2 = cx + 26 * math.cos(r), cy + 26 * math.sin(r)
        d.line([(x1, y1), (x2, y2)], fill=c, width=7)
    d.ellipse([18, 18, 54, 54], fill=(0, 0, 0, 0), outline=c, width=7)


def ic_diy(d, s):
    c = (139, 242, 223, 255)
    # Spark / wand + palette dot
    d.line([(16, 56), (48, 24)], fill=c, width=7)
    d.polygon([(46, 12), (52, 20), (60, 22), (52, 27), (50, 34), (44, 26), (36, 24), (44, 19)], fill=(242, 193, 78, 255))
    d.ellipse([14, 18, 26, 30], fill=c)


def ic_refresh(d, s):
    c = (229, 229, 234, 255)
    d.arc([14, 14, 58, 58], 35, 315, fill=c, width=6)
    d.polygon([(52, 14), (60, 28), (44, 26)], fill=c)


def ic_download(d, s):
    c = (0, 55, 48, 255)
    d.line([(36, 14), (36, 44)], fill=c, width=7)
    d.line([(21, 32), (36, 47), (51, 32)], fill=c, width=7, joint="curve")
    d.line([(16, 56), (56, 56)], fill=c, width=7)


def ic_check(d, s):
    c = (139, 242, 223, 255)
    d.line([(16, 37), (30, 52), (56, 20)], fill=c, width=7, joint="curve")


def ic_delete(d, s):
    c = (255, 180, 171, 255)
    d.line([(15, 22), (57, 22)], fill=c, width=6)
    d.line([(28, 14), (44, 14)], fill=c, width=6)
    d.rounded_rectangle([20, 22, 52, 58], radius=6, outline=c, width=6)
    d.line([(30, 31), (30, 49)], fill=c, width=5)
    d.line([(42, 31), (42, 49)], fill=c, width=5)


def ic_qr(d, s):
    c = (229, 229, 234, 255)
    d.rectangle([12, 12, 32, 32], outline=c, width=5)
    d.rectangle([40, 12, 60, 32], outline=c, width=5)
    d.rectangle([12, 40, 32, 60], outline=c, width=5)
    d.rectangle([42, 42, 50, 50], fill=c)
    d.rectangle([52, 52, 60, 60], fill=c)


def ic_spark(d, s):
    c = (242, 193, 78, 255)
    d.polygon([(36, 8), (43, 29), (64, 36), (43, 43), (36, 64), (29, 43), (8, 36), (29, 29)], fill=c)


def main():
    os.makedirs(BASE_IMG_DIR, exist_ok=True)
    os.makedirs(IC_DIR, exist_ok=True)
    specs = [
        ("icon.png", 86, 10, False),
        ("small_icon.png", 76, 10, False),
        ("forbidden_icon.png", 86, 10, True),
    ]
    for fn, sz, rad, forb in specs:
        p = os.path.join(BASE_IMG_DIR, fn)
        im = draw_tovi_icon(sz, rad, forb)
        im.save(p, format="PNG", optimize=True)
        print(f"App icon {fn}: {im.size} ({os.path.getsize(p)} B)")

    ui_specs = [
        (ic_back, "back.png"),
        (ic_arrow_r, "arrow_r.png"),
        (ic_search, "search.png"),
        (ic_person, "person.png"),
        (ic_settings, "settings.png"),
        (ic_diy, "diy.png"),
        (ic_refresh, "refresh.png"),
        (ic_download, "download.png"),
        (ic_check, "check.png"),
        (ic_delete, "delete.png"),
        (ic_qr, "qr.png"),
        (ic_spark, "spark.png"),
    ]
    total_ui = 0
    for fn, name in ui_specs:
        sz = make_ui_icon(fn, name)
        total_ui += sz
        print(f"UI icon ic/{name}: 24x24 RGBA ({sz} B)")
    print(f"Total UI icons size: {total_ui} B")


if __name__ == "__main__":
    main()
