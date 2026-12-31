#!/usr/bin/env python3
"""
Tovi Play - Font Subsetting & Specimen Thumbnail Utilities.
"""
import os
from PIL import Image, ImageDraw, ImageFont


def subset_ttf_for_watch(src_path, dst_path, level=2):
    from fontTools.subset import Subsetter, Options, load_font as ft_load_font, save_font as ft_save_font
    from sfon_compiler import HANI_PUNCT_CODEPOINTS, extended_han_ordered_codepoints, gb2312_codepoints
    unicodes = set(HANI_PUNCT_CODEPOINTS)
    unicodes.update(range(0xFF00, 0xFFF0))
    if level == 1:
        unicodes.update(gb2312_codepoints(1))
    else:
        unicodes.update(extended_han_ordered_codepoints()[:7500])
    opts = Options()
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    if level == 1:
        opts.hinting = False
        opts.desubroutinize = True
    font = ft_load_font(src_path, opts)
    subsetter = Subsetter(opts)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    ft_save_font(font, dst_path, opts)


def render_font_specimen_thumb(title, rk, ttf_path, out_thumb, latin_ttf_path=None):
    word = (str(title or "字体")[:2]) or "字体"
    bg_c, acc_c = (20, 24, 30), (90, 213, 192)
    s = 4
    hi = Image.new("RGB", (240 * s, 240 * s), bg_c)
    d = ImageDraw.Draw(hi)
    latin_src = latin_ttf_path if (latin_ttf_path and os.path.isfile(latin_ttf_path)) else ttf_path
    try:
        f_hero = ImageFont.truetype(ttf_path, 76 * s)
        f_num = ImageFont.truetype(latin_src, 22 * s)
        f_sub = ImageFont.truetype(latin_src, 16 * s)
    except Exception:
        f_hero = ImageFont.load_default()
        f_num = ImageFont.load_default()
        f_sub = ImageFont.load_default()
    d.text((22 * s, 18 * s), "10:09", font=f_num, fill=acc_c)
    bb = d.textbbox((0, 0), word, font=f_hero)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((240 * s - tw) // 2 - bb[0], (232 * s - th) // 2 - bb[1]), word, font=f_hero, fill=(242, 245, 250))
    d.text((22 * s, 200 * s), "Aa Bb 1234", font=f_sub, fill=(162, 172, 184))
    os.makedirs(os.path.dirname(out_thumb), exist_ok=True)
    hi.resize((240, 240), Image.Resampling.LANCZOS).save(out_thumb, format="PNG")
