#!/usr/bin/env python3
"""
Tovi Theme Store - Arbitrary GUI Watch Dial Compiler v3.0 (XTC RTOS Compatible)
Compiles free-form GUI widget layouts (digital HH:MM, analog hands with custom pivot,
date, weekday EN/ZH, battery styles, steps, shortcuts, shapes, bezels, text, stickers,
solid/gradient/custom-photo/multi-bg) into firmware-valid flat ZIP + DialConf.txt.
Also preserves backwards compatibility with simple watch-side preset cfg payloads.
"""
import base64
import io
import json
import math
import os
import random
import re
import zipfile
from PIL import Image, ImageDraw, ImageFont, ImageSequence

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT_DIR = os.path.dirname(_BASE_DIR)
_OEM_INTER = os.path.join(_ROOT_DIR, "seed_oem", "PingFang_Inter_Latin.ttf")

SANS_FONTS = [
    _OEM_INTER,
    
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
]

MONO_FONTS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeMonoBold.ttf",
    r"C:\Windows\Fonts\consolab.ttf",
    r"C:\Windows\Fonts\lucon.ttf",
] + SANS_FONTS

SERIF_FONTS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf",
    r"C:\Windows\Fonts\georgiab.ttf",
    r"C:\Windows\Fonts\timesbd.ttf",
] + SANS_FONTS

ROUNDED_FONTS = [
    r"C:\Windows\Fonts\Noto Sans SC Bold (TrueType).otf",
    r"C:\Windows\Fonts\Dengb.ttf",
    os.path.join(_ROOT_DIR, "storage", "_font_cache", "9321.ttf"),
] + SANS_FONTS

CJK_FONTS = [
    os.path.join(_ROOT_DIR, "storage", "_font_cache", "9321.ttf"),
    os.path.join(_ROOT_DIR, "storage", "_font_cache", "9321.ttf"),
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",
    r"C:\Windows\Fonts\Noto Sans SC Bold (TrueType).otf",
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
]

PALETTES = {
    "obsidian": {
        "bg1": (10, 12, 16),
        "bg2": (18, 28, 34),
        "glow": (36, 98, 92),
        "tick": (72, 86, 94),
        "accent": (90, 213, 192),
        "num": (244, 247, 250),
        "sub": (162, 174, 186),
        "variants": [
            ((10, 12, 16), (18, 28, 34), (36, 98, 92)),
            ((12, 14, 22), (24, 34, 54), (48, 84, 138)),
            ((16, 14, 18), (34, 24, 40), (96, 56, 120)),
        ],
    },
    "titanium": {
        "bg1": (18, 17, 16),
        "bg2": (36, 33, 28),
        "glow": (122, 88, 34),
        "tick": (94, 88, 78),
        "accent": (242, 184, 75),
        "num": (248, 244, 236),
        "sub": (188, 178, 162),
        "variants": [
            ((18, 17, 16), (36, 33, 28), (122, 88, 34)),
            ((22, 16, 16), (48, 28, 24), (138, 66, 48)),
            ((16, 20, 22), (28, 36, 40), (88, 108, 114)),
        ],
    },
    "midnight": {
        "bg1": (8, 12, 24),
        "bg2": (18, 32, 58),
        "glow": (48, 96, 168),
        "tick": (66, 86, 120),
        "accent": (124, 196, 255),
        "num": (240, 246, 255),
        "sub": (164, 188, 222),
        "variants": [
            ((8, 12, 24), (18, 32, 58), (48, 96, 168)),
            ((14, 10, 28), (34, 24, 66), (92, 64, 164)),
            ((8, 18, 24), (16, 42, 54), (44, 118, 144)),
        ],
    },
    "warm_paper": {
        "bg1": (238, 232, 222),
        "bg2": (218, 210, 198),
        "glow": (248, 244, 238),
        "tick": (168, 158, 144),
        "accent": (214, 78, 52),
        "num": (26, 28, 32),
        "sub": (96, 90, 82),
        "variants": [
            ((238, 232, 222), (218, 210, 198), (248, 244, 238)),
            ((228, 234, 232), (202, 214, 210), (244, 248, 246)),
            ((236, 226, 228), (214, 198, 204), (248, 240, 242)),
        ],
    },
    "retro_crt": {
        "bg1": (10, 14, 12),
        "bg2": (14, 24, 18),
        "glow": (26, 76, 48),
        "tick": (42, 74, 54),
        "accent": (104, 232, 148),
        "num": (222, 250, 232),
        "sub": (124, 182, 144),
        "variants": [
            ((10, 14, 12), (14, 24, 18), (26, 76, 48)),
            ((14, 12, 16), (26, 20, 32), (72, 46, 104)),
            ((14, 12, 10), (28, 22, 14), (88, 64, 28)),
        ],
    },
}

PALETTE_ALIASES = {
    "md3_teal": "obsidian",
    "amber_dark": "titanium",
    "aurora": "midnight",
    "sakura_dark": "warm_paper",
    "pixel_grid": "retro_crt",
}

ACCENT_MAP = {
    "teal": (90, 213, 192),
    "amber": (242, 184, 75),
    "blue": (124, 196, 255),
    "coral": (232, 108, 96),
    "white": (240, 244, 248),
}

APP_SHORTCUT_MAP = {
    "wechat": ("com.xtc.weichat", "微聊"),
    "weichat": ("com.xtc.weichat", "微聊"),
    "weather": ("com.xtc.weather", "天气"),
    "sport": ("com.xtc.sport", "运动"),
    "alarm": ("com.xtc.alarmclock", "闹钟"),
    "alarmclock": ("com.xtc.alarmclock", "闹钟"),
    "setting": ("com.xtc.setting", "设置"),
    "camera": ("com.xtc.camera", "相机"),
    "phone": ("com.xtc.call", "电话"),
    "call": ("com.xtc.call", "电话"),
    "step": ("com.xtc.step", "步数"),
    "stopwatch": ("com.xtc.stopclock", "秒表"),
    "album": ("com.xtc.album", "相册"),
}


def _has_cjk(text):
    return any(ord(c) > 0x2E80 for c in str(text or ""))


def _discover_cache_ttf():
    for d in (os.path.join(_ROOT_DIR, "storage", "_font_cache"), os.path.join(_ROOT_DIR, "storage", "_font_cache")):
        if os.path.isdir(d):
            for fn in sorted(os.listdir(d)):
                if fn.lower().endswith((".ttf", ".otf")):
                    yield os.path.join(d, fn)


def _load_font(size, family="sans", needs_cjk=False):
    size = max(8, int(size))
    if needs_cjk:
        candidates = list(CJK_FONTS) + list(_discover_cache_ttf()) + SANS_FONTS
    elif family == "mono":
        candidates = MONO_FONTS
    elif family == "serif":
        candidates = SERIF_FONTS
    elif family == "rounded":
        candidates = ROUNDED_FONTS
    else:
        candidates = SANS_FONTS
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def load_font(size):
    return _load_font(size, "sans", False)


def parse_hex_color(val, fallback=(90, 213, 192)):
    if not val:
        return fallback
    if isinstance(val, (tuple, list)) and len(val) >= 3:
        return (int(val[0]) & 255, int(val[1]) & 255, int(val[2]) & 255)
    s = str(val).strip()
    if s in ACCENT_MAP:
        return ACCENT_MAP[s]
    if s.startswith("#"):
        h = s[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        if len(h) >= 6:
            try:
                return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
            except ValueError:
                return fallback
    return fallback


def _clamp_int(val, lo, hi, default):
    try:
        return max(lo, min(hi, int(round(float(val)))))
    except Exception:
        return default


def _clamp_float(val, lo, hi, default):
    try:
        return max(lo, min(hi, float(val)))
    except Exception:
        return default


def _resolve_palette(bg_style):
    key = PALETTE_ALIASES.get(bg_style, bg_style)
    if key not in PALETTES:
        key = "obsidian"
    return key, PALETTES[key]


def _decode_b64_bytes(b64_data):
    raw = str(b64_data or "").split(",", 1)[-1]
    return base64.b64decode(raw)


def _decode_image_b64(b64_data):
    return Image.open(io.BytesIO(_decode_b64_bytes(b64_data)))


def make_gradient_bg(size, c1, c2, angle_deg=145):
    w, h = size
    im = Image.new("RGB", (w, h), c1)
    px = im.load()
    rad = math.radians(angle_deg)
    ux, uy = math.sin(rad), -math.cos(rad)
    cx, cy = (w - 1) * 0.5, (h - 1) * 0.5
    span = abs(w * ux) + abs(h * uy)
    span = max(1.0, span)
    for y in range(h):
        dy = y - cy
        for x in range(w):
            proj = ((x - cx) * ux + dy * uy) / span + 0.5
            t = max(0.0, min(1.0, proj))
            px[x, y] = (
                int(c1[0] * (1.0 - t) + c2[0] * t),
                int(c1[1] * (1.0 - t) + c2[1] * t),
                int(c1[2] * (1.0 - t) + c2[2] * t),
            )
    return im


def make_atmospheric_bg(size, c1, c2, glow_col, tick_col, style="obsidian", variant_idx=0):
    """Smooth radial studio lighting dial canvas."""
    w, h = size
    im = Image.new("RGB", (w, h), c1)
    px = im.load()
    cx = w * (0.5 + (variant_idx - 1) * 0.08 if variant_idx else 0.5)
    cy = h * 0.44
    max_r = math.hypot(w * 0.72, h * 0.72)

    for y in range(h):
        ty = y / float(max(1, h - 1))
        br = c1[0] * (1.0 - ty) + c2[0] * ty
        bg = c1[1] * (1.0 - ty) + c2[1] * ty
        bb = c1[2] * (1.0 - ty) + c2[2] * ty
        dy2 = (y - cy) ** 2
        for x in range(w):
            dist = math.sqrt((x - cx) ** 2 + dy2) / max_r
            g = max(0.0, 1.0 - dist * 1.45) ** 2.2
            scan = 0.92 if (style == "retro_crt" and (y % 4 == 0)) else 1.0
            r = int(max(0, min(255, (br * (1.0 - g * 0.55) + glow_col[0] * g * 0.55) * scan)))
            gr = int(max(0, min(255, (bg * (1.0 - g * 0.55) + glow_col[1] * g * 0.55) * scan)))
            b = int(max(0, min(255, (bb * (1.0 - g * 0.55) + glow_col[2] * g * 0.55) * scan)))
            px[x, y] = (r, gr, b)

    if style == "retro_crt":
        d = ImageDraw.Draw(im)
        for gx in range(24, w - 16, 24):
            for gy in range(24, h - 16, 24):
                d.point((gx, gy), fill=tick_col)
    return im


def make_custom_photo_bg(b64_data, dim=0.28, size=(240, 240)):
    tw, th = max(240, min(480, int(size[0]))), max(240, min(480, int(size[1])))
    src = _decode_image_b64(b64_data).convert("RGB")
    sw, sh = src.size
    ratio_src = sw / max(1, sh)
    ratio_tgt = tw / max(1, th)
    if ratio_src > ratio_tgt:
        crop_h = sh
        crop_w = max(1, int(round(crop_h * ratio_tgt)))
    else:
        crop_w = sw
        crop_h = max(1, int(round(crop_w / ratio_tgt)))
    left = max(0, (sw - crop_w) // 2)
    top = max(0, (sh - crop_h) // 2)
    cropped = src.crop((left, top, left + crop_w, top + crop_h)).resize((tw, th), Image.Resampling.LANCZOS)
    dim = _clamp_float(dim, 0.0, 0.85, 0.28)
    if dim <= 0.001:
        return cropped
    scrim = Image.new("RGBA", (tw, th), (8, 10, 14, int(round(dim * 255))))
    return Image.alpha_composite(cropped.convert("RGBA"), scrim).convert("RGB")


def render_char_img(ch, size, color, shadow=(0, 0, 0, 110), font_size=48, family="sans", stroke_w=0, stroke_col=(0, 0, 0)):
    """4x supersampled glyph sprite for sharp sub-pixel anti-aliasing."""
    w, h = max(4, int(size[0])), max(4, int(size[1]))
    s = 4
    hi = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(hi)
    font = _load_font(font_size * s, family=family, needs_cjk=_has_cjk(ch))
    bbox = draw.textbbox((0, 0), ch, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (w * s - tw) // 2 - bbox[0]
    y = (h * s - th) // 2 - bbox[1]
    if shadow and len(shadow) >= 4 and shadow[3] > 0:
        draw.text((x + s, y + s + 2), ch, font=font, fill=tuple(shadow))
    sw_px = max(0, int(stroke_w)) * s
    if sw_px > 0:
        draw.text((x, y), ch, font=font, fill=color + (255,), stroke_width=sw_px, stroke_fill=stroke_col + (255,))
    else:
        draw.text((x, y), ch, font=font, fill=color + (255,))
    return hi.resize((w, h), Image.Resampling.LANCZOS)


def render_week_img(idx, text_col, font_size=12, lang="en_short", pill_style="pill", pill_bg=(28, 34, 42), family="sans"):
    labels = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] if lang == "zh" else ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]
    txt = labels[idx % 7]
    s = 4
    h = max(16, int(round(font_size * 1.65)))
    w = max(36, int(round(font_size * (3.0 if lang == "zh" else 3.4))))
    hi = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    if pill_style == "pill":
        d.rounded_rectangle([0, 0, w * s - 1, h * s - 1], radius=(h // 2) * s, fill=pill_bg + (225,))
    elif pill_style == "outline":
        d.rounded_rectangle([s, s, w * s - s - 1, h * s - s - 1], radius=(h // 2) * s, outline=text_col + (200,), width=max(2, s))
    font = _load_font(font_size * s, family=family, needs_cjk=(lang == "zh"))
    bb = d.textbbox((0, 0), txt, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((w * s - tw) // 2 - bb[0], (h * s - th) // 2 - bb[1]), txt, font=font, fill=text_col + (255,))
    return hi.resize((w, h), Image.Resampling.LANCZOS), (w, h)


def render_battery_img(level, width=36, height=14, style="capsule", track_col=(84, 94, 106), fill_col=(90, 213, 192), low_col=(240, 88, 88)):
    """4x supersampled battery indicator supporting capsule / bar / segments."""
    s = 4
    w = _clamp_int(width, 20, 120, 36)
    h = _clamp_int(height, 8, 40, 14)
    hi = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    pct = max(0.0, min(1.0, level / 10.0))
    active_col = (low_col + (255,)) if level <= 2 else (fill_col + (255,))

    if style == "bar":
        rad = (h // 2) * s
        d.rounded_rectangle([0, 0, w * s - 1, h * s - 1], radius=rad, fill=track_col + (180,))
        if pct > 0:
            iw = max(h * s, int(round(w * s * pct)))
            d.rounded_rectangle([0, 0, min(w * s - 1, iw), h * s - 1], radius=rad, fill=active_col)
    elif style == "segments":
        segs = 5
        gap = max(2, w // 18) * s
        seg_w = max(2 * s, (w * s - gap * (segs - 1)) // segs)
        filled = int(math.ceil(pct * segs)) if level > 0 else 0
        rad = max(2 * s, (h * s) // 4)
        for i in range(segs):
            x0 = i * (seg_w + gap)
            col = active_col if i < filled else (track_col + (140,))
            d.rounded_rectangle([x0, 0, x0 + seg_w - 1, h * s - 1], radius=rad, fill=col)
    else:
        body_w = max(12 * s, (w - 4) * s)
        rad = max(2 * s, (h // 3) * s)
        d.rounded_rectangle([0, 0, body_w, h * s - 1], radius=rad, fill=track_col + (190,))
        d.rounded_rectangle([body_w + s, int(h * 0.28 * s), w * s - 1, int(h * 0.72 * s)], radius=s, fill=track_col + (190,))
        if pct > 0:
            pad = max(s, int(round(h * 0.14 * s)))
            max_fill = max(4 * s, body_w - pad * 2)
            iw = max(4 * s, int(round(max_fill * pct)))
            d.rounded_rectangle([pad, pad, pad + iw, h * s - 1 - pad], radius=max(s, rad - pad), fill=active_col)

    return hi.resize((w, h), Image.Resampling.LANCZOS)


def render_pointer_hand(radius, width, color, tip_accent=None, is_second=False, hub_bg=(16, 18, 22), hand_style="dauphine", is_hour=False):
    """4x supersampled watch hand pointing straight up (12 o'clock) on square (2*radius, 2*radius) RGBA canvas."""
    s = 4
    radius = _clamp_int(radius, 24, 236, 96)
    sz_px = radius * 2
    sz = sz_px * s
    hi = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    cx = cy = sz // 2
    length = int(radius * (0.62 if is_hour else (0.94 if is_second else 0.86)))

    if is_second:
        w = max(2, int(width)) * s
        d.line([(cx, cy + int(radius * 0.20) * s), (cx, cy - length * s)], fill=color + (255,), width=w)
        d.ellipse([cx - 5 * s, cy - 5 * s, cx + 5 * s, cy + 5 * s], fill=color + (255,))
        d.ellipse([cx - 2 * s, cy - 2 * s, cx + 2 * s, cy + 2 * s], fill=hub_bg + (255,))
    elif hand_style == "baton":
        hw = max(3, int(width)) * s
        d.rounded_rectangle([cx - hw // 2, cy - length * s, cx + hw // 2, cy + 6 * s], radius=hw // 2, fill=color + (255,))
        if tip_accent:
            d.rounded_rectangle([cx - hw // 4, cy - length * s + 4 * s, cx + hw // 4, cy - 12 * s], radius=s, fill=tip_accent + (240,))
        d.ellipse([cx - 6 * s, cy - 6 * s, cx + 6 * s, cy + 6 * s], fill=color + (255,))
        d.ellipse([cx - 3 * s, cy - 3 * s, cx + 3 * s, cy + 3 * s], fill=hub_bg + (255,))
    elif hand_style == "minimal":
        w = max(2, int(width)) * s
        d.line([(cx, cy), (cx, cy - length * s)], fill=color + (255,), width=w)
        d.ellipse([cx - 5 * s, cy - 5 * s, cx + 5 * s, cy + 5 * s], fill=color + (255,))
    elif hand_style == "hollow":
        hw = max(4, int(width)) * s
        d.rounded_rectangle([cx - hw // 2, cy - length * s, cx + hw // 2, cy + 6 * s], radius=hw // 2, fill=color + (255,))
        inner = max(s, hw // 4)
        d.rounded_rectangle([cx - inner, cy - length * s + 6 * s, cx + inner, cy - 12 * s], radius=inner, fill=(0, 0, 0, 0))
        d.ellipse([cx - 7 * s, cy - 7 * s, cx + 7 * s, cy + 7 * s], fill=color + (255,))
        d.ellipse([cx - 3 * s, cy - 3 * s, cx + 3 * s, cy + 3 * s], fill=hub_bg + (255,))
    else:
        hw = max(3, int(width)) * s
        sh_poly = [
            (cx - hw // 2 + 2, cy + 8 * s + 3),
            (cx + hw // 2 + 2, cy + 8 * s + 3),
            (cx + max(s, hw // 4) + 2, cy - length * s + 3),
            (cx - max(s, hw // 4) + 2, cy - length * s + 3),
        ]
        d.polygon(sh_poly, fill=(0, 0, 0, 75))
        poly = [
            (cx - hw // 2, cy + 8 * s),
            (cx + hw // 2, cy + 8 * s),
            (cx + max(s, hw // 4), cy - length * s),
            (cx - max(s, hw // 4), cy - length * s),
        ]
        d.polygon(poly, fill=color + (255,))
        if tip_accent:
            d.rounded_rectangle(
                [cx - max(s, hw // 5), cy - length * s + 6 * s, cx + max(s, hw // 5), cy - 14 * s],
                radius=s,
                fill=tip_accent + (245,),
            )
        d.ellipse([cx - 7 * s, cy - 7 * s, cx + 7 * s, cy + 7 * s], fill=color + (255,))
        d.ellipse([cx - 3 * s, cy - 3 * s, cx + 3 * s, cy + 3 * s], fill=hub_bg + (255,))

    return hi.resize((sz_px, sz_px), Image.Resampling.LANCZOS)


def _draw_bezel_layer(target_rgba, cx, cy, radius, style, color, accent, opacity=1.0):
    s = 4
    cw, ch = target_rgba.size
    hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    hcx, hcy, hr = cx * s, cy * s, radius * s
    alpha_main = int(round(_clamp_float(opacity, 0.05, 1.0, 1.0) * 235))
    alpha_sub = int(round(_clamp_float(opacity, 0.05, 1.0, 1.0) * 145))

    if style == "ring":
        d.ellipse([hcx - hr, hcy - hr, hcx + hr, hcy + hr], outline=color + (alpha_main,), width=2 * s)
        ir = int(hr * 0.92)
        d.ellipse([hcx - ir, hcy - ir, hcx + ir, hcy + ir], outline=accent + (alpha_sub,), width=s)
    elif style == "dots12":
        for i in range(12):
            rad = math.radians(i * 30)
            is_card = (i % 3 == 0)
            dr = (4 if is_card else 2) * s
            px = hcx + hr * math.sin(rad)
            py = hcy - hr * math.cos(rad)
            col = accent + (alpha_main,) if is_card else color + (alpha_sub,)
            d.ellipse([px - dr, py - dr, px + dr, py + dr], fill=col)
    elif style == "numbers12":
        fnt = _load_font(max(9, int(radius * 0.14)) * s, family="sans")
        nr = hr * 0.88
        for i in range(1, 13):
            rad = math.radians(i * 30)
            px = hcx + nr * math.sin(rad)
            py = hcy - nr * math.cos(rad)
            txt = str(i)
            bb = d.textbbox((0, 0), txt, font=fnt)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            col = accent + (alpha_main,) if i in (12, 3, 6, 9) else color + (alpha_sub,)
            d.text((px - tw / 2 - bb[0], py - th / 2 - bb[1]), txt, font=fnt, fill=col)
    elif style == "ticks12":
        for i in range(12):
            rad = math.radians(i * 30)
            is_card = (i % 3 == 0)
            r_in = hr - (12 if is_card else 8) * s
            col = accent + (alpha_main,) if is_card else color + (alpha_main,)
            d.line([(hcx + r_in * math.sin(rad), hcy - r_in * math.cos(rad)),
                    (hcx + hr * math.sin(rad), hcy - hr * math.cos(rad))], fill=col, width=(3 if is_card else 2) * s)
    else:  # ticks60
        for step in range(60):
            rad = math.radians(step * 6)
            is_maj = step % 5 == 0
            is_card = step % 15 == 0
            r_in = hr - (13 if is_card else (9 if is_maj else 5)) * s
            w = (3 if is_card else (2 if is_maj else 1)) * s
            col = accent + (alpha_main,) if is_card else (color + (alpha_main if is_maj else alpha_sub,))
            d.line([(hcx + r_in * math.sin(rad), hcy - r_in * math.cos(rad)),
                    (hcx + hr * math.sin(rad), hcy - hr * math.cos(rad))], fill=col, width=w)

    return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))


def _draw_static_widget_into(target_rgba, wobj):
    wtype = str(wobj.get("type") or "")
    s = 4
    cw, ch = target_rgba.size
    max_dim = max(cw, ch)
    opacity = _clamp_float(wobj.get("opacity", 1.0), 0.05, 1.0, 1.0)
    alpha_mul = int(round(opacity * 255))

    if wtype == "bezel":
        cx = _clamp_int(wobj.get("cx", cw // 2), 20, cw - 20, cw // 2)
        cy = _clamp_int(wobj.get("cy", ch // 2), 20, ch - 20, ch // 2)
        rad = _clamp_int(wobj.get("radius", min(cw, ch) // 2 - 14), 30, min(cw, ch) // 2 - 2, min(cw, ch) // 2 - 14)
        col = parse_hex_color(wobj.get("color"), (220, 226, 234))
        acc = parse_hex_color(wobj.get("accentColor"), (232, 73, 42))
        return _draw_bezel_layer(target_rgba, cx, cy, rad, str(wobj.get("style") or "ticks60"), col, acc, opacity)

    if wtype == "shape":
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        x = _clamp_int(wobj.get("x", 40), -100, cw, 40) * s
        y = _clamp_int(wobj.get("y", 40), -100, ch, 40) * s
        w = _clamp_int(wobj.get("w", 80), 4, cw, 80) * s
        h = _clamp_int(wobj.get("h", 40), 4, ch, 40) * s
        st = str(wobj.get("shapeType") or "rect")
        fill_col = parse_hex_color(wobj.get("fillColor"), (255, 255, 255))
        fill_a = int(round(_clamp_float(wobj.get("fillOpacity", 0.18), 0.0, 1.0, 0.18) * 255 * opacity))
        str_col = parse_hex_color(wobj.get("strokeColor"), (255, 255, 255))
        sw = _clamp_int(wobj.get("strokeWidth", 0), 0, 16, 0) * s
        str_a = int(round(opacity * 235))
        rad = _clamp_int(wobj.get("radius", 12), 0, max_dim // 2, 12) * s

        if st == "circle":
            d.ellipse([x, y, x + w, y + h], fill=(fill_col + (fill_a,)) if fill_a > 0 else None,
                      outline=(str_col + (str_a,)) if sw > 0 else None, width=max(1, sw))
        elif st == "ring":
            rw = max(s * 2, sw if sw > 0 else 4 * s)
            d.ellipse([x, y, x + w, y + h], outline=str_col + (str_a,), width=rw)
        elif st == "line":
            lw = max(s, sw if sw > 0 else 2 * s)
            d.line([(x, y + h // 2), (x + w, y + h // 2)], fill=fill_col + (max(fill_a, str_a),), width=lw)
        else:
            d.rounded_rectangle([x, y, x + w, y + h], radius=min(rad, w // 2, h // 2),
                                fill=(fill_col + (fill_a,)) if fill_a > 0 else None,
                                outline=(str_col + (str_a,)) if sw > 0 else None, width=max(1, sw))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    if wtype == "text":
        txt = str(wobj.get("text") or "Tovi").strip()[:40]
        if not txt:
            return target_rgba
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        x = _clamp_int(wobj.get("x", 24), -40, cw - 10, 24) * s
        y = _clamp_int(wobj.get("y", 24), -40, ch - 10, 24) * s
        fsize = _clamp_int(wobj.get("fontSize", 16), 9, 64, 16)
        col = parse_hex_color(wobj.get("color"), (244, 247, 250))
        fam = str(wobj.get("fontFamily") or "sans")
        fnt = _load_font(fsize * s, family=fam, needs_cjk=_has_cjk(txt))
        bb = d.textbbox((0, 0), txt, font=fnt)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        bg_a = int(round(_clamp_float(wobj.get("bgOpacity", 0.0), 0.0, 1.0, 0.0) * 255 * opacity))
        px = _clamp_int(wobj.get("paddingX", 8), 0, 24, 8) * s
        py = _clamp_int(wobj.get("paddingY", 4), 0, 20, 4) * s
        if bg_a > 0:
            bg_col = parse_hex_color(wobj.get("bgColor"), (20, 24, 30))
            rad = _clamp_int(wobj.get("radius", 8), 0, 30, 8) * s
            d.rounded_rectangle([x, y, x + tw + px * 2, y + th + py * 2], radius=rad, fill=bg_col + (bg_a,))
            d.text((x + px - bb[0], y + py - bb[1]), txt, font=fnt, fill=col + (alpha_mul,))
        else:
            if wobj.get("shadow", True):
                d.text((x + s, y + s - bb[1]), txt, font=fnt, fill=(0, 0, 0, min(140, alpha_mul)))
            d.text((x - bb[0], y - bb[1]), txt, font=fnt, fill=col + (alpha_mul,))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    if wtype == "sticker":
        b64 = wobj.get("imageBase64") or ""
        if not b64:
            return target_rgba
        try:
            sim = _decode_image_b64(b64).convert("RGBA")
        except Exception:
            return target_rgba
        x = _clamp_int(wobj.get("x", 60), -120, cw - 4, 60)
        y = _clamp_int(wobj.get("y", 60), -120, ch - 4, 60)
        w = _clamp_int(wobj.get("w", 80), 12, cw, 80)
        h = _clamp_int(wobj.get("h", 80), 12, ch, 80)
        rot = _clamp_float(wobj.get("rotation", 0), -180, 180, 0)
        sim = sim.resize((w, h), Image.Resampling.LANCZOS)
        if abs(rot) > 0.5:
            sim = sim.rotate(-rot, resample=Image.Resampling.BICUBIC, expand=True)
        if opacity < 0.99:
            r, g, b, a = sim.split()
            a = a.point(lambda v: int(v * opacity))
            sim = Image.merge("RGBA", (r, g, b, a))
        layer = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        dx = x + (w - sim.width) // 2
        dy = y + (h - sim.height) // 2
        layer.paste(sim, (dx, dy), sim)
        return Image.alpha_composite(target_rgba, layer)

    if wtype == "arc":
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        cx = _clamp_int(wobj.get("cx", cw // 2), 20, cw - 20, cw // 2) * s
        cy = _clamp_int(wobj.get("cy", ch // 2), 20, ch - 20, ch // 2) * s
        rad = _clamp_int(wobj.get("radius", min(cw, ch) // 2 - 24), 16, min(cw, ch) // 2 - 2, min(cw, ch) // 2 - 24) * s
        sw = _clamp_int(wobj.get("strokeWidth", 10), 2, 28, 10) * s
        st_deg = _clamp_float(wobj.get("startAngle", -135), -360, 360, -135) - 90
        ed_deg = _clamp_float(wobj.get("endAngle", 90), -360, 360, 90) - 90
        col = parse_hex_color(wobj.get("color"), (255, 107, 74))
        show_trk = wobj.get("showTrack", True) is not False
        trk = parse_hex_color(wobj.get("trackColor"), (48, 56, 70))
        trk_a = int(round(_clamp_float(wobj.get("trackOpacity", 0.35), 0.0, 1.0, 0.35) * 255 * opacity)) if show_trk else 0
        box = [cx - rad, cy - rad, cx + rad, cy + rad]
        if trk_a > 0:
            d.arc(box, start=0, end=360, fill=trk + (trk_a,), width=sw)
        d.arc(box, start=st_deg, end=ed_deg, fill=col + (alpha_mul,), width=sw)
        if str(wobj.get("cap") or "round").lower() == "round" and abs(ed_deg - st_deg) < 359.5:
            r_mid = max(1.0, rad - sw / 2.0)
            cap_r = max(1.0, sw / 2.0)
            for deg in (st_deg, ed_deg):
                a_rad = math.radians(deg)
                px = cx + r_mid * math.cos(a_rad)
                py = cy + r_mid * math.sin(a_rad)
                d.ellipse([px - cap_r, py - cap_r, px + cap_r, py + cap_r], fill=col + (alpha_mul,))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    if wtype == "line":
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        x1_raw = wobj.get("x1") if wobj.get("x1") is not None else wobj.get("x", 30)
        y1_raw = wobj.get("y1") if wobj.get("y1") is not None else wobj.get("y", ch // 2)
        x1 = _clamp_int(x1_raw, -40, cw + 20, 30) * s
        y1 = _clamp_int(y1_raw, -40, ch + 20, ch // 2) * s
        x2 = _clamp_int(wobj.get("x2", cw - 30), -40, cw + 20, cw - 30) * s
        y2 = _clamp_int(wobj.get("y2", ch // 2), -40, ch + 20, ch // 2) * s
        sw = _clamp_int(wobj.get("strokeWidth", 3), 1, 24, 3) * s
        col = parse_hex_color(wobj.get("color"), (255, 107, 74))
        d.line([(x1, y1), (x2, y2)], fill=col + (alpha_mul,), width=sw)
        if str(wobj.get("cap") or "round").lower() == "round":
            cap_r = max(1.0, sw / 2.0)
            for px, py in ((x1, y1), (x2, y2)):
                d.ellipse([px - cap_r, py - cap_r, px + cap_r, py + cap_r], fill=col + (alpha_mul,))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    if wtype == "polygon":
        pts_raw = wobj.get("points")
        if isinstance(pts_raw, (list, tuple)) and len(pts_raw) >= 3:
            pts = [(int(_clamp_float(pt[0], -80, cw + 80, cw // 2) * s), int(_clamp_float(pt[1], -80, ch + 80, ch // 2) * s))
                   for pt in pts_raw if isinstance(pt, (list, tuple)) and len(pt) >= 2]
        else:
            cx_p = _clamp_float(wobj.get("cx", cw // 2), 0, cw, cw // 2) * s
            cy_p = _clamp_float(wobj.get("cy", ch // 2), 0, ch, ch // 2) * s
            rad_p = _clamp_float(wobj.get("radius", 56), 6, min(cw, ch) // 2, 56) * s
            sides = _clamp_int(wobj.get("sides", 6), 3, 24, 6)
            rot_deg = _clamp_float(wobj.get("rotation", 0), -360, 360, 0)
            pts = []
            for k in range(sides):
                a_rad = math.radians(rot_deg + k * (360.0 / sides) - 90.0)
                pts.append((int(round(cx_p + math.cos(a_rad) * rad_p)), int(round(cy_p + math.sin(a_rad) * rad_p))))
        if len(pts) < 3:
            return target_rgba
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        fill_col = parse_hex_color(wobj.get("fillColor"), (90, 213, 192))
        fill_a = int(round(_clamp_float(wobj.get("fillOpacity", 0.3), 0.0, 1.0, 0.3) * 255 * opacity))
        str_col = parse_hex_color(wobj.get("strokeColor"), (255, 255, 255))
        sw = _clamp_int(wobj.get("strokeWidth", 2), 0, 16, 2) * s
        d.polygon(pts, fill=fill_col + (fill_a,) if fill_a > 0 else None,
                  outline=str_col + (alpha_mul,) if sw > 0 else None, width=max(1, sw))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    if wtype == "radial_ticks":
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        cx = _clamp_int(wobj.get("cx", cw // 2), 20, cw - 20, cw // 2) * s
        cy = _clamp_int(wobj.get("cy", ch // 2), 20, ch - 20, ch // 2) * s
        rad = _clamp_int(wobj.get("outerR") if wobj.get("outerR") is not None else wobj.get("radius", min(cw, ch) // 2 - 14), 24, min(cw, ch) // 2 - 2, min(cw, ch) // 2 - 14) * s
        cnt = _clamp_int(wobj.get("count", 60), 4, 120, 60)
        inner_r_raw = wobj.get("innerR")
        if inner_r_raw is not None:
            inner_r = _clamp_int(inner_r_raw, 4, min(cw, ch) // 2 - 4, min(cw, ch) // 2 - 26) * s
            tlen = max(2 * s, rad - inner_r)
        else:
            tlen = _clamp_int(wobj.get("tickLen", 8), 2, 48, 8) * s
        sw = _clamp_int(wobj.get("strokeWidth", 2), 1, 10, 2) * s
        maj_w = _clamp_int(wobj.get("majorWidth", max(2, int(round((sw // s) * 1.4)))), 1, 16, max(2, int(round((sw // s) * 1.4)))) * s
        col = parse_hex_color(wobj.get("minorColor") or wobj.get("color"), (148, 163, 184))
        acc_every_raw = wobj.get("majorEvery") if wobj.get("majorEvery") is not None else wobj.get("accentEvery", 5)
        acc_every = max(1, _clamp_int(acc_every_raw, 1, 30, 5))
        acc_col = parse_hex_color(wobj.get("majorColor") or wobj.get("accentColor"), (255, 107, 74))
        for ti in range(cnt):
            a_rad = math.radians(ti * (360.0 / cnt) - 90.0)
            is_acc = (ti % acc_every == 0)
            l_cur = tlen * (1.35 if is_acc else 1.0)
            r0 = max(4, rad - l_cur)
            p0 = (cx + math.cos(a_rad) * r0, cy + math.sin(a_rad) * r0)
            p1 = (cx + math.cos(a_rad) * rad, cy + math.sin(a_rad) * rad)
            d.line([p0, p1], fill=(acc_col if is_acc else col) + (alpha_mul,), width=(maj_w if is_acc else sw))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    if wtype == "shortcut":
        hi = Image.new("RGBA", (cw * s, ch * s), (0, 0, 0, 0))
        d = ImageDraw.Draw(hi)
        x = _clamp_int(wobj.get("x", cw - 56), 0, cw - 16, cw - 56) * s
        y = _clamp_int(wobj.get("y", ch - 48), 0, ch - 16, ch - 48) * s
        w = _clamp_int(wobj.get("w", 44), 24, 160, 44) * s
        h = _clamp_int(wobj.get("h", 32), 20, 80, 32) * s
        rad = _clamp_int(wobj.get("radius", 12), 0, 40, 12) * s
        app = str(wobj.get("app") or "wechat").lower()
        _, def_lbl = APP_SHORTCUT_MAP.get(app, ("com.xtc.weichat", "APP"))
        lbl = str(wobj.get("label") or def_lbl).strip()[:8] or def_lbl
        bg_col = parse_hex_color(wobj.get("bgColor"), (26, 32, 42))
        bg_a = int(round(_clamp_float(wobj.get("bgOpacity", 0.84), 0.0, 1.0, 0.84) * 255))
        fg_col = parse_hex_color(wobj.get("fgColor"), (255, 255, 255))
        d.rounded_rectangle([x, y, x + w, y + h], radius=min(rad, w // 2, h // 2),
                            fill=bg_col + (bg_a,), outline=fg_col + (90,), width=s)
        fnt = _load_font(max(9, min(16, int(h / s * 0.44))) * s, family="sans", needs_cjk=_has_cjk(lbl))
        bb = d.textbbox((0, 0), lbl, font=fnt)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        d.text((x + (w - tw) // 2 - bb[0], y + (h - th) // 2 - bb[1]), lbl, font=fnt, fill=fg_col + (255,))
        return Image.alpha_composite(target_rgba, hi.resize((cw, ch), Image.Resampling.LANCZOS))

    return target_rgba


def _round_rgba_mask(im_rgb, size=(144, 178), radius=20):
    s = 4
    w, h = size
    cropped = im_rgb.resize((w, h), Image.Resampling.LANCZOS).convert("RGBA")
    hi_m = Image.new("L", (w * s, h * s), 0)
    ImageDraw.Draw(hi_m).rounded_rectangle([0, 0, w * s - 1, h * s - 1], radius=radius * s, fill=255)
    mask = hi_m.resize((w, h), Image.Resampling.LANCZOS)
    cropped.putalpha(mask)
    return cropped


def _render_shortcut_badge_rgba(wobj):
    s = 4
    sw_px = _clamp_int(wobj.get("w", 44), 24, 160, 44)
    sh_px = _clamp_int(wobj.get("h", 32), 20, 80, 32)
    rad = _clamp_int(wobj.get("radius", 12), 0, 40, 12) * s
    app = str(wobj.get("app") or "wechat").lower()
    _, def_lbl = APP_SHORTCUT_MAP.get(app, ("com.xtc.weichat", "APP"))
    lbl = str(wobj.get("labelText") or wobj.get("label") or def_lbl).strip()[:8] or def_lbl
    bg_col = parse_hex_color(wobj.get("bgColor"), (26, 32, 42))
    bg_a = int(round(_clamp_float(wobj.get("bgOpacity", 0.84), 0.0, 1.0, 0.84) * 255))
    fg_col = parse_hex_color(wobj.get("fgColor"), (255, 255, 255))
    hi = Image.new("RGBA", (sw_px * s, sh_px * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    d.rounded_rectangle([0, 0, sw_px * s - 1, sh_px * s - 1], radius=min(rad, (sw_px * s) // 2, (sh_px * s) // 2),
                        fill=bg_col + (bg_a,), outline=fg_col + (90,), width=s)
    fnt = _load_font(max(9, min(16, int(sh_px * 0.44))) * s, family="sans", needs_cjk=_has_cjk(lbl))
    bb = d.textbbox((0, 0), lbl, font=fnt)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((sw_px * s - tw) // 2 - bb[0], (sh_px * s - th) // 2 - bb[1]), lbl, font=fnt, fill=fg_col + (255,))
    return hi.resize((sw_px, sh_px), Image.Resampling.LANCZOS)


def png_bytes(im, optimize=True):
    rgba = im.convert("RGBA")
    clean = Image.new("RGBA", rgba.size, (0, 0, 0, 0))
    clean.paste(rgba, (0, 0))
    buf = io.BytesIO()
    clean.save(buf, format="PNG", optimize=optimize)
    return buf.getvalue()


def write_flat_zip(out_zip_path, files_map):
    """Write standard ZIP with strictly ASCII names, explicit dir entries, and GP flag = 0."""
    os.makedirs(os.path.dirname(out_zip_path), exist_ok=True)
    dirs = set()
    for name in files_map.keys():
        parts = name.split("/")
        for idx in range(1, len(parts)):
            dirs.add("/".join(parts[:idx]) + "/")
    with zipfile.ZipFile(out_zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for d in sorted(dirs):
            zi = zipfile.ZipInfo(d, date_time=(2026, 12, 12, 12, 0, 0))
            zi.flag_bits = 0
            zi.compress_type = zipfile.ZIP_STORED
            zi.external_attr = 0x10
            zf.writestr(zi, b"")
        for name in sorted(files_map.keys()):
            zi = zipfile.ZipInfo(name, date_time=(2026, 12, 12, 12, 0, 0))
            zi.flag_bits = 0
            zi.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(zi, files_map[name])


def _draw_hands_into_preview(prev_rgba, pointer_specs):
    out = prev_rgba
    cw, ch = prev_rgba.size
    for spec in pointer_specs:
        cx, cy = spec["cx"], spec["cy"]
        for hand_im, angle in spec["hands"]:
            rot = hand_im.rotate(angle, resample=Image.Resampling.BICUBIC)
            layer = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
            layer.paste(rot, (cx - rot.width // 2, cy - rot.height // 2), rot)
            out = Image.alpha_composite(out, layer)
    return out


def _build_raw_dialconf_package(ascii_name, raw_conf, layout, out_zip_path, out_preview_path=None):
    import validator

    files = {}
    raw_sprites = layout.get("customSprites")
    if isinstance(raw_sprites, dict):
        for sk, sb64 in list(raw_sprites.items())[:48]:
            sname = os.path.basename(str(sk or "").strip())
            if not sname or not sb64:
                continue
            if not sname.lower().endswith(".png"):
                sname += ".png"
            if not re.match(r"^[A-Za-z0-9_-]+\.png$", sname):
                continue
            sim = _decode_image_b64(sb64).convert("RGBA")
            if sim.width > 480 or sim.height > 480:
                sim.thumbnail((480, 480), Image.Resampling.LANCZOS)
            files[sname] = png_bytes(sim)

    raw_gifs = layout.get("customGifs")
    if isinstance(raw_gifs, dict):
        for gk, gb64 in list(raw_gifs.items())[:8]:
            gname = os.path.basename(str(gk or "").strip())
            if not gname or not gb64:
                continue
            if not gname.lower().endswith(".gif"):
                gname += ".gif"
            if not re.match(r"^[A-Za-z0-9_-]+\.gif$", gname):
                continue
            files[gname] = _decode_b64_bytes(gb64)

    gchecks = []
    g_ok, gif_names = validator._verify_all_gifs(files, gchecks)
    if not g_ok:
        raise ValueError(next((c["detail"] for c in gchecks if not c["ok"]), "GIF 校验失败"))

    conf = dict(raw_conf)
    if not str(conf.get("DialName") or "").strip():
        conf["DialName"] = ascii_name

    bg_im = None
    for cand in ("preview_main.png", "ic_bg.png", "ic_bg_0.png"):
        if cand in files:
            bg_im = Image.open(io.BytesIO(files[cand])).convert("RGBA")
            break
    if bg_im is None:
        bg_im = Image.new("RGBA", (240, 240), (16, 20, 28, 255))
        if gif_names and gif_names[0] in files:
            with Image.open(io.BytesIO(files[gif_names[0]])) as gim:
                fr = gim.convert("RGBA")
                bg_im.paste(fr, (0, 0), fr)
    if "preview_main.png" not in files:
        files["preview_main.png"] = png_bytes(bg_im.resize((240, 240), Image.Resampling.LANCZOS))
    if "preview_launcher.png" not in files:
        files["preview_launcher.png"] = png_bytes(_round_rgba_mask(bg_im.convert("RGB"), (144, 178), radius=20))

    max_dim = max(240, int(layout.get("canvasWidth") or 240), int(layout.get("canvasHeight") or 240))
    schema_ok, errs, _ = validator.validate_dial_conf_schema(conf, asset_names=set(files.keys()), max_dim=max_dim)
    if not schema_ok:
        raise ValueError("DialConf 固件校验失败: " + "；".join(f"{e['field']}: {e['message']}" for e in errs[:4]))

    files["DialConf.txt"] = json.dumps(conf, ensure_ascii=True, indent=2).encode("utf-8")
    write_flat_zip(out_zip_path, files)
    if gif_names and os.path.getsize(out_zip_path) > validator.MAX_GIF_DIAL_ZIP_BYTES:
        os.remove(out_zip_path)
        raise ValueError("GIF 表盘输出体积超出 1.5MB 安全上限")

    if out_preview_path:
        os.makedirs(os.path.dirname(out_preview_path), exist_ok=True)
        prev_rgb = Image.open(io.BytesIO(files["preview_main.png"])).convert("RGB")
        thumb = prev_rgb.resize((120, 120), Image.Resampling.LANCZOS)
        tbytes = png_bytes(thumb, optimize=True)
        if len(tbytes) > 24000:
            thumb = prev_rgb.resize((96, 96), Image.Resampling.LANCZOS)
            tbytes = png_bytes(thumb, optimize=True)
        with open(out_preview_path, "wb") as fp:
            fp.write(tbytes)

    return {
        "zipSize": os.path.getsize(out_zip_path),
        "previewSize": os.path.getsize(out_preview_path) if out_preview_path else 0,
        "fileCount": len(files),
        "mode": "raw",
        "widgetCount": len(conf.get("ParamList") or []),
        "dialConf": conf,
    }


def build_layout_dial_package(name, ascii_name, layout, out_zip_path, out_preview_path=None):
    """Compile arbitrary GUI widget layout JSON v4 (including GIF, Raw ParamList, and hybrid DialConf overrides) into firmware-valid flat ZIP + DialConf.txt."""
    import validator

    raw_conf_override = layout.get("rawDialConf") if (layout.get("rawMode") and isinstance(layout.get("rawDialConf"), dict)) else None
    widgets = [w for w in (layout.get("widgets") or []) if isinstance(w, dict) and w.get("visible", True) is not False]
    standalone_raw = bool(layout.get("standaloneRaw")) or (
        raw_conf_override is not None
        and len(widgets) == 0
        and not layout.get("imageBase64")
        and not layout.get("bgColor")
    )
    if standalone_raw and raw_conf_override is not None:
        return _build_raw_dialconf_package(ascii_name, raw_conf_override, layout, out_zip_path, out_preview_path)

    cw = _clamp_int(layout.get("canvasWidth", 240), 240, 480, 240)
    ch = _clamp_int(layout.get("canvasHeight", 240), 240, 480, 240)

    bg_type = str(layout.get("bgType") or "gradient").lower()
    c1 = parse_hex_color(layout.get("bgColor"), (15, 23, 42))
    c2 = parse_hex_color(layout.get("bgColor2"), (17, 24, 39))
    ang = _clamp_float(layout.get("gradientAngle", 145), 0, 360, 145)
    multi_bg = bool(layout.get("multiBg", False)) and bg_type != "image"

    if bg_type == "image" and layout.get("imageBase64"):
        base_bg = make_custom_photo_bg(layout["imageBase64"], dim=layout.get("imageDim", 0.28), size=(cw, ch))
    elif bg_type == "solid":
        base_bg = Image.new("RGB", (cw, ch), c1)
    else:
        base_bg = make_gradient_bg((cw, ch), c1, c2, ang)

    dynamic_types = {"time_hhmm", "analog_hands", "date", "week", "battery", "step", "gif"}
    static_types = {"shape", "bezel", "text", "sticker", "arc", "line", "polygon", "radial_ticks"}
    raw_params_list = layout.get("rawParams") if isinstance(layout.get("rawParams"), list) else []
    raw_has_pointer = any("POINTER" in str(rp.get("ModuleName") or "") for rp in raw_params_list if isinstance(rp, dict))
    will_have_pointer = any(w.get("type") == "analog_hands" for w in widgets) or raw_has_pointer

    last_dyn_idx = -1
    for i, w in enumerate(widgets):
        if w.get("type") in dynamic_types:
            last_dyn_idx = i

    files = {}
    params = []

    raw_sprites = layout.get("customSprites")
    if isinstance(raw_sprites, dict):
        for sk, sb64 in list(raw_sprites.items())[:36]:
            sname = os.path.basename(str(sk or "").strip())
            if sname and not sname.lower().endswith(".png"):
                sname += ".png"
            if not sname or not re.match(r"^[A-Za-z0-9_-]+\.png$", sname) or not sb64:
                continue
            try:
                sim = _decode_image_b64(sb64).convert("RGBA")
                if sim.width > cw or sim.height > ch:
                    sim.thumbnail((cw, ch), Image.Resampling.LANCZOS)
                files[sname] = png_bytes(sim)
            except Exception:
                pass

    raw_gifs = layout.get("customGifs")
    if isinstance(raw_gifs, dict):
        for gk, gb64 in list(raw_gifs.items())[:8]:
            gname = os.path.basename(str(gk or "").strip())
            if gname and not gname.lower().endswith(".gif"):
                gname += ".gif"
            if not gname or not re.match(r"^[A-Za-z0-9_-]+\.gif$", gname) or not gb64:
                continue
            try:
                files[gname] = _decode_b64_bytes(gb64)
            except Exception:
                pass

    bg_overlay = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    top_overlay = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    has_bg_overlay = False
    has_top_overlay = False

    for idx, w in enumerate(widgets):
        if w.get("type") not in static_types:
            continue
        if will_have_pointer or idx <= last_dyn_idx or last_dyn_idx == -1:
            bg_overlay = _draw_static_widget_into(bg_overlay, w)
            has_bg_overlay = True
        else:
            top_overlay = _draw_static_widget_into(top_overlay, w)
            has_top_overlay = True

    if multi_bg:
        for i in range(3):
            if i == 0:
                vb = base_bg
            elif bg_type == "solid":
                shift = ((c1[0] + i * 18) % 255, (c1[1] + i * 24) % 255, (c1[2] + i * 32) % 255)
                vb = Image.new("RGB", (cw, ch), shift)
            else:
                vb = make_gradient_bg((cw, ch), c1 if i == 1 else c2, c2 if i == 1 else c1, (ang + i * 45) % 360)
            files[f"ic_bg_{i}.png"] = png_bytes(vb.convert("RGBA"))
        params.append({
            "ModuleName": "MULTI_BG",
            "Type": "PNG",
            "LayerLocate": 1,
            "ResNamePrefix": "ic_bg",
            "Bg_Num": 3,
            "PNG_FinalPoint_X": 0,
            "PNG_FinalPoint_Y": 0,
            "DispPriority": 1,
            "DispMode": 1,
        })
        if has_bg_overlay:
            files["ic_bg_mask.png"] = png_bytes(bg_overlay.convert("RGBA"))
            params.append({
                "ModuleName": "BG",
                "Type": "PNG",
                "LayerLocate": 1,
                "ResNamePrefix": "ic_bg_mask",
                "PNG_FinalPoint_X": 0,
                "PNG_FinalPoint_Y": 0,
                "DispPriority": 2,
                "DispMode": 1,
            })
        prev_rgba = Image.alpha_composite(base_bg.convert("RGBA"), bg_overlay) if has_bg_overlay else base_bg.convert("RGBA")
    else:
        comp_bg = Image.alpha_composite(base_bg.convert("RGBA"), bg_overlay).convert("RGBA") if has_bg_overlay else base_bg.convert("RGBA")
        files["ic_bg.png"] = png_bytes(comp_bg)
        params.append({
            "ModuleName": "BG",
            "Type": "PNG",
            "LayerLocate": 1,
            "ResNamePrefix": "ic_bg",
            "PNG_FinalPoint_X": 0,
            "PNG_FinalPoint_Y": 0,
            "DispPriority": 1,
            "DispMode": 1,
        })
        prev_rgba = comp_bg

    has_pointer = False
    has_app_entry = False
    has_dynamic = False
    change_timer_period = 0
    pointer_specs = []
    pointer_params = []
    preview_sprites = []
    seen_singleton_widgets = set()
    gif_count = 0
    shortcut_count = 0

    for idx, w in enumerate(widgets):
        wtype = str(w.get("type") or "")

        if wtype == "time_hhmm":
            if "time_hhmm" in seen_singleton_widgets:
                continue
            seen_singleton_widgets.add("time_hhmm")
            t_pref = "ic_number"
            fsize = _clamp_int(w.get("fontSize", 44), 14, 90, 44)
            fam = str(w.get("fontFamily") or "sans")
            col = parse_hex_color(w.get("color"), (248, 250, 252))
            acc_col = parse_hex_color(w.get("accentColor"), col)
            colon_col = parse_hex_color(w.get("colonColor"), col)
            sh = (0, 0, 0, 110) if w.get("shadow", True) else (0, 0, 0, 0)
            sw = _clamp_int(w.get("strokeWidth", 0), 0, 4, 0)
            sc = parse_hex_color(w.get("strokeColor"), (0, 0, 0))
            lmode = str(w.get("layoutMode") or "inline")
            x = _clamp_int(w.get("x", 32), -20, cw - 15, 32)
            y = _clamp_int(w.get("y", 48), -20, ch - 15, 48)
            lsp = _clamp_int(w.get("letterSpacing", 0), -8, 16, 0)
            lgap = _clamp_int(w.get("lineGap", -4), -20, 32, -4)
            show_colon = bool(w.get("showColon", True))

            char_w = max(10, int(round(fsize * 0.64)))
            char_h = max(14, int(round(fsize * 1.18)))
            adv = max(8, int(round(fsize * 0.58)) + lsp)

            for d in range(10):
                files[f"{t_pref}_{d}.png"] = png_bytes(render_char_img(str(d), (char_w, char_h), col, sh, fsize, fam, sw, sc))
            if lmode == "stacked" and acc_col != col:
                m_pref = f"{t_pref}_m"
                for d in range(10):
                    files[f"{m_pref}_{d}.png"] = png_bytes(render_char_img(str(d), (char_w, char_h), acc_col, sh, fsize, fam, sw, sc))
            else:
                m_pref = t_pref

            if lmode == "inline":
                col_w = max(6, int(round(fsize * 0.30)))
                col_adv = max(5, int(round(fsize * 0.26)) + max(-2, lsp // 2))
                cx_cur = x
                entries = [("TIME_HOUR_BIT1", t_pref, cx_cur, y, "1"), ("TIME_HOUR_BIT0", t_pref, cx_cur + adv, y, "0")]
                cx_cur += adv * 2
                if show_colon:
                    sep_pref = f"{t_pref}_sep"
                    files[f"{sep_pref}.png"] = png_bytes(render_char_img(":", (col_w, char_h), colon_col, sh, int(fsize * 0.9), fam, sw, sc))
                    entries.append(("TIME_SEPARATOR", sep_pref, cx_cur, y, None))
                    cx_cur += col_adv
                entries.extend([("TIME_MINUTE_BIT1", m_pref, cx_cur, y, "0"), ("TIME_MINUTE_BIT0", m_pref, cx_cur + adv, y, "9")])
            elif lmode == "stacked":
                ox = _clamp_int(w.get("stackOffsetX", 0), -60, 80, 0)
                y2 = y + char_h + lgap
                entries = [
                    ("TIME_HOUR_BIT1", t_pref, x, y, "1"),
                    ("TIME_HOUR_BIT0", t_pref, x + adv, y, "0"),
                    ("TIME_MINUTE_BIT1", m_pref, x + ox, y2, "0"),
                    ("TIME_MINUTE_BIT0", m_pref, x + ox + adv, y2, "9"),
                ]
            elif lmode == "hour_only":
                entries = [("TIME_HOUR_BIT1", t_pref, x, y, "1"), ("TIME_HOUR_BIT0", t_pref, x + adv, y, "0")]
            else:
                entries = [("TIME_MINUTE_BIT1", t_pref, x, y, "0"), ("TIME_MINUTE_BIT0", t_pref, x + adv, y, "9")]

            for mod, pref, px_x, px_y, sample_d in entries:
                params.append({
                    "ModuleName": mod,
                    "Type": "PNG",
                    "LayerLocate": 2,
                    "ResNamePrefix": pref,
                    "PNG_FinalPoint_X": int(px_x),
                    "PNG_FinalPoint_Y": int(px_y),
                    "DispPriority": 1,
                    "DispMode": 1,
                })
                fk = f"{pref}_{sample_d}.png" if sample_d is not None else f"{pref}.png"
                preview_sprites.append((fk, int(px_x), int(px_y)))

        elif wtype == "analog_hands" and not has_pointer:
            has_pointer = True
            cx = _clamp_int(w.get("cx", cw // 2), 30, cw - 30, cw // 2)
            cy = _clamp_int(w.get("cy", ch // 2), 30, ch - 30, ch // 2)
            rad = _clamp_int(w.get("radius", min(cw, ch) // 2 - 24), 36, min(cw, ch) // 2 - 4, min(cw, ch) // 2 - 24)
            hst = str(w.get("handStyle") or "dauphine")
            hcol = parse_hex_color(w.get("hourColor"), (244, 247, 250))
            mcol = parse_hex_color(w.get("minuteColor"), (90, 213, 192))
            scol = parse_hex_color(w.get("secondColor"), (232, 73, 42))
            hub = parse_hex_color(w.get("hubColor"), (16, 18, 24))
            hw = _clamp_int(w.get("hourWidth", 8), 3, 14, 8)
            mw = _clamp_int(w.get("minuteWidth", 5), 2, 12, 5)
            show_sec = bool(w.get("showSecond", True))

            hour_im = render_pointer_hand(rad, hw, hcol, mcol, is_second=False, hub_bg=hub, hand_style=hst, is_hour=True)
            min_im = render_pointer_hand(rad, mw, mcol, hcol, is_second=False, hub_bg=hub, hand_style=hst, is_hour=False)
            files["ic_clock_hour.png"] = png_bytes(hour_im)
            files["ic_clock_minute.png"] = png_bytes(min_im)

            pointer_params.append({"ModuleName": "TIME_POINTER_HOUR", "Type": "PNG", "LayerLocate": 3, "ResNamePrefix": "ic_clock_hour", "PNG_FinalPoint_X": cx, "PNG_FinalPoint_Y": cy, "DispPriority": 1, "DispMode": 1})
            pointer_params.append({"ModuleName": "TIME_POINTER_MINUTE", "Type": "PNG", "LayerLocate": 4, "ResNamePrefix": "ic_clock_minute", "PNG_FinalPoint_X": cx, "PNG_FinalPoint_Y": cy, "DispPriority": 1, "DispMode": 1})
            hands_prev = [(hour_im, -305), (min_im, -54)]

            if show_sec:
                sec_im = render_pointer_hand(rad, 2, scol, is_second=True, hub_bg=hub, hand_style=hst)
                files["ic_clock_second.png"] = png_bytes(sec_im)
                pointer_params.append({"ModuleName": "TIME_POINTER_SECOND", "Type": "PNG", "LayerLocate": 5, "ResNamePrefix": "ic_clock_second", "PNG_FinalPoint_X": cx, "PNG_FinalPoint_Y": cy, "DispPriority": 1, "DispMode": 1})
                hands_prev.append((sec_im, -150))

            pointer_specs.append({"cx": cx, "cy": cy, "hands": hands_prev})

        elif wtype == "date":
            if "date" in seen_singleton_widgets:
                continue
            seen_singleton_widgets.add("date")
            x = _clamp_int(w.get("x", 24), -10, cw - 15, 24)
            y = _clamp_int(w.get("y", ch - 42), -10, ch - 15, ch - 42)
            fsize = _clamp_int(w.get("fontSize", 15), 10, 48, 15)
            fam = str(w.get("fontFamily") or "sans")
            col = parse_hex_color(w.get("color"), (214, 222, 232))
            scol = parse_hex_color(w.get("sepColor"), (232, 73, 42))
            sep_ch = str(w.get("sepChar") or "/")[:1]
            fmt = str(w.get("format") or "MM/DD")
            lsp = _clamp_int(w.get("letterSpacing", 0), -4, 10, 0)
            sh = (0, 0, 0, 95) if w.get("shadow", True) else (0, 0, 0, 0)
            char_w = max(8, int(round(fsize * 0.68)))
            char_h = max(12, int(round(fsize * 1.25)))
            adv = max(7, int(round(fsize * 0.62)) + lsp)
            for d in range(10):
                files[f"ic_date_{d}.png"] = png_bytes(render_char_img(str(d), (char_w, char_h), col, sh, fsize, fam))
            if fmt == "DD":
                for mod, dx, sd in [("DATE_DAY_BIT1", x, "1"), ("DATE_DAY_BIT0", x + adv, "2")]:
                    params.append({"ModuleName": mod, "Type": "PNG", "LayerLocate": 2, "ResNamePrefix": "ic_date", "PNG_FinalPoint_X": dx, "PNG_FinalPoint_Y": y, "DispPriority": 2, "DispMode": 1})
                    preview_sprites.append((f"ic_date_{sd}.png", dx, y))
            else:
                sw_px = max(6, int(round(fsize * 0.45)))
                s_adv = max(6, int(round(fsize * 0.42)))
                files["ic_date_separator.png"] = png_bytes(render_char_img(sep_ch, (sw_px, char_h), scol, sh, fsize, fam))
                seq = [
                    ("DATE_MONTH_BIT1", "ic_date", x, "1"),
                    ("DATE_MONTH_BIT0", "ic_date", x + adv, "2"),
                    ("DATE_SEPARATOR", "ic_date_separator", x + adv * 2, None),
                    ("DATE_DAY_BIT1", "ic_date", x + adv * 2 + s_adv, "1"),
                    ("DATE_DAY_BIT0", "ic_date", x + adv * 3 + s_adv, "2"),
                ]
                for mod, pref, dx, sd in seq:
                    params.append({"ModuleName": mod, "Type": "PNG", "LayerLocate": 2, "ResNamePrefix": pref, "PNG_FinalPoint_X": dx, "PNG_FinalPoint_Y": y, "DispPriority": 2, "DispMode": 1})
                    preview_sprites.append((f"{pref}_{sd}.png" if sd is not None else f"{pref}.png", dx, y))

        elif wtype == "week":
            if "week" in seen_singleton_widgets:
                continue
            seen_singleton_widgets.add("week")
            x = _clamp_int(w.get("x", cw - 78), -10, cw - 20, cw - 78)
            y = _clamp_int(w.get("y", 14), -10, ch - 20, 14)
            fsize = _clamp_int(w.get("fontSize", 12), 9, 28, 12)
            col = parse_hex_color(w.get("color"), (236, 240, 246))
            lang = "zh" if w.get("lang") == "zh" else "en_short"
            pst = str(w.get("pillStyle") or "pill")
            pbg = parse_hex_color(w.get("pillBg"), (28, 34, 44))
            fam = str(w.get("fontFamily") or "sans")
            for wd in range(7):
                wim, _ = render_week_img(wd, col, fsize, lang, pst, pbg, fam)
                files[f"ic_week_{wd}.png"] = png_bytes(wim)
            params.append({"ModuleName": "WEEK", "Type": "PNG", "LayerLocate": 2, "ResNamePrefix": "ic_week", "PNG_FinalPoint_X": x, "PNG_FinalPoint_Y": y, "DispPriority": 2, "DispMode": 1})
            preview_sprites.append(("ic_week_5.png", x, y))

        elif wtype == "battery":
            if "battery" in seen_singleton_widgets:
                continue
            seen_singleton_widgets.add("battery")
            x = _clamp_int(w.get("x", 18), 0, cw - 20, 18)
            y = _clamp_int(w.get("y", 18), 0, ch - 15, 18)
            bw = _clamp_int(w.get("width", 36), 20, 120, 36)
            bh = _clamp_int(w.get("height", 14), 8, 40, 14)
            bst = str(w.get("style") or "capsule")
            fcol = parse_hex_color(w.get("fillColor"), (90, 213, 192))
            lcol = parse_hex_color(w.get("lowColor"), (240, 88, 88))
            tcol = parse_hex_color(w.get("trackColor"), (84, 94, 106))
            for lvl in range(11):
                files[f"ic_battery_{lvl}.png"] = png_bytes(render_battery_img(lvl, bw, bh, bst, tcol, fcol, lcol))
            params.append({"ModuleName": "BATTERY", "Type": "PNG", "LayerLocate": 2, "ResNamePrefix": "ic_battery", "PNG_FinalPoint_X": x, "PNG_FinalPoint_Y": y, "DispPriority": 2, "DispMode": 1})
            preview_sprites.append(("ic_battery_9.png", x, y))

        elif wtype == "step":
            if "step" in seen_singleton_widgets:
                continue
            seen_singleton_widgets.add("step")
            x = _clamp_int(w.get("x", cw // 2), 0, cw - 15, cw // 2)
            y = _clamp_int(w.get("y", ch - 42), 0, ch - 15, ch - 42)
            fsize = _clamp_int(w.get("fontSize", 15), 10, 36, 15)
            fam = str(w.get("fontFamily") or "sans")
            col = parse_hex_color(w.get("color"), (90, 213, 192))
            lsp = _clamp_int(w.get("letterSpacing", 1), -4, 10, 1)
            align = _clamp_int(w.get("alignment", 1), 0, 2, 1)
            sh = (0, 0, 0, 95) if w.get("shadow", True) else (0, 0, 0, 0)
            char_w = max(8, int(round(fsize * 0.68)))
            char_h = max(12, int(round(fsize * 1.25)))
            for d in range(10):
                files[f"ic_step_{d}.png"] = png_bytes(render_char_img(str(d), (char_w, char_h), col, sh, fsize, fam))
            params.append({
                "ModuleName": "DATA_STEP",
                "Type": "PNG",
                "LayerLocate": 2,
                "ResNamePrefix": "ic_step",
                "PNG_FinalPoint_X": x,
                "PNG_FinalPoint_Y": y,
                "Step_IMGWidth_PX": char_w,
                "Step_IMGInterval_PX": lsp,
                "Alignment": align,
                "DispPriority": 2,
                "DispMode": 1,
            })
            for si, ch_d in enumerate("6842"):
                preview_sprites.append((f"ic_step_{ch_d}.png", x + si * (char_w + lsp), y))

        elif wtype == "shortcut":
            sx = _clamp_int(w.get("x", cw - 56), 0, cw - 16, cw - 56)
            sy = _clamp_int(w.get("y", ch - 48), 0, ch - 16, ch - 48)
            sw_px = _clamp_int(w.get("w", 44), 24, 160, 44)
            sh_px = _clamp_int(w.get("h", 32), 20, 80, 32)
            app = str(w.get("app") or "wechat").lower()
            pkg, _ = APP_SHORTCUT_MAP.get(app, ("com.xtc.weichat", "微聊"))
            has_app_entry = True
            entry_pref = f"ic_entry_{shortcut_count}"
            shortcut_count += 1
            badge_im = _render_shortcut_badge_rgba(w)
            files[f"{entry_pref}.png"] = png_bytes(badge_im)
            preview_sprites.append((f"{entry_pref}.png", sx, sy))
            params.append({
                "ModuleName": "APP_ENTRY",
                "Type": "PNG",
                "LayerLocate": 2,
                "ResNamePrefix": entry_pref,
                "PNG_FinalPoint_X": sx,
                "PNG_FinalPoint_Y": sy,
                "Rect_Left": sx,
                "Rect_Top": sy,
                "Rect_Right": min(cw, sx + sw_px),
                "Rect_Bottom": min(ch, sy + sh_px),
                "PackageName": pkg,
                "DispPriority": 3,
                "DispMode": 1,
            })

        elif wtype == "gif":
            gb64 = w.get("gifBase64") or ""
            g_ref = str(w.get("resNamePrefix") or "").strip()
            gif_bytes = None
            if gb64:
                gif_bytes = _decode_b64_bytes(gb64)
            elif g_ref and f"{g_ref}.gif" in files:
                gif_bytes = files[f"{g_ref}.gif"]
            if not gif_bytes:
                continue
            gif_pref = g_ref if (g_ref and re.match(r"^[A-Za-z0-9_-]+$", g_ref)) else f"ic_gif_{gif_count}"
            gif_count += 1
            gif_fname = f"{gif_pref}.gif"
            gchecks = []
            g_ok, _ = validator._verify_all_gifs({gif_fname: gif_bytes}, gchecks)
            if not g_ok:
                raise ValueError(next((c["detail"] for c in gchecks if not c["ok"]), "GIF 动图校验未通过"))
            files[gif_fname] = gif_bytes
            gl = _clamp_int(w.get("GIF_FinalRect_Left") if w.get("GIF_FinalRect_Left") is not None else w.get("x", 0), 0, cw - 2, 0)
            gt = _clamp_int(w.get("GIF_FinalRect_Top") if w.get("GIF_FinalRect_Top") is not None else w.get("y", 0), 0, ch - 2, 0)
            gw = _clamp_int(w.get("w", 120), 2, cw, 120)
            gh = _clamp_int(w.get("h", 120), 2, ch, 120)
            gr = _clamp_int(w.get("GIF_FinalRect_Right") if w.get("GIF_FinalRect_Right") is not None else min(cw, gl + gw), gl + 1, cw, min(cw, gl + gw))
            gb = _clamp_int(w.get("GIF_FinalRect_Bottom") if w.get("GIF_FinalRect_Bottom") is not None else min(ch, gt + gh), gt + 1, ch, min(ch, gt + gh))
            mod = str(w.get("moduleName") or "OTHER").strip().upper()
            if mod not in ("BG", "OTHER"):
                mod = "OTHER"
            loc = 1 if mod == "BG" else _clamp_int(w.get("layerLocate", 2), 1, 2 if will_have_pointer else 5, 2)
            prio = _clamp_int(w.get("dispPriority", 2 if mod == "BG" else 4), 0, 8, 2 if mod == "BG" else 4)
            has_dynamic = True
            period = _clamp_int(w.get("changeTimerPeriod", 120), 50, 5000, 120)
            change_timer_period = period if not change_timer_period else min(change_timer_period, period)
            params.append({
                "ModuleName": mod,
                "Type": "GIF",
                "LayerLocate": loc,
                "ResNamePrefix": gif_pref,
                "GIF_FinalRect_Left": gl,
                "GIF_FinalRect_Top": gt,
                "GIF_FinalRect_Right": gr,
                "GIF_FinalRect_Bottom": gb,
                "DispPriority": prio,
                "DispMode": 1,
            })
            try:
                with Image.open(io.BytesIO(gif_bytes)) as gim:
                    gfr = gim.convert("RGBA").resize((max(1, gr - gl), max(1, gb - gt)), Image.Resampling.LANCZOS)
                    prev_rgba.paste(gfr, (gl, gt), gfr)
            except Exception:
                pass

    for fk, px_x, px_y in preview_sprites:
        if fk in files:
            sp = Image.open(io.BytesIO(files[fk]))
            prev_rgba.paste(sp, (px_x, px_y), sp)

    if pointer_params:
        params.extend(pointer_params)

    if pointer_specs:
        prev_rgba = _draw_hands_into_preview(prev_rgba, pointer_specs)

    if has_top_overlay and not has_pointer:
        cur_max = max([1] + [int(p.get("LayerLocate") or 1) for p in params])
        top_layer = min(5, cur_max + 1)
        files["ic_top_mask.png"] = png_bytes(top_overlay.convert("RGBA"))
        params.append({
            "ModuleName": "OTHER",
            "Type": "PNG",
            "LayerLocate": top_layer,
            "ResNamePrefix": "ic_top_mask",
            "PNG_FinalPoint_X": 0,
            "PNG_FinalPoint_Y": 0,
            "DispPriority": 1,
            "DispMode": 1,
        })
        prev_rgba = Image.alpha_composite(prev_rgba, top_overlay)

    raw_params = layout.get("rawParams")
    if isinstance(raw_params, list):
        for rp in raw_params[:20]:
            if not isinstance(rp, dict):
                continue
            rpref = str(rp.get("ResNamePrefix") or "").strip()
            mod = str(rp.get("ModuleName") or "OTHER").strip()[:32]
            if mod not in validator.VALID_DIAL_MODULES_SET:
                raise ValueError(f"Raw 参数含非法 ModuleName '{mod}'")
            if not rpref or not re.match(r"^[A-Za-z0-9_-]+$", rpref):
                raise ValueError(f"Raw 参数 {mod} 缺少纯 ASCII ResNamePrefix")
            if "POINTER" in mod and will_have_pointer:
                loc = _clamp_int(rp.get("LayerLocate", 3), 3, 5, 3)
                has_pointer = True
            else:
                loc = _clamp_int(rp.get("LayerLocate", 2), 1, 2 if will_have_pointer else 5, 2)
            entry = dict(rp)
            entry["ModuleName"] = mod
            entry["LayerLocate"] = loc
            entry["ResNamePrefix"] = rpref
            entry.setdefault("Type", "PNG")
            entry.setdefault("DispPriority", 1)
            entry.setdefault("DispMode", 1)
            if str(entry.get("Type")).upper() == "GIF":
                has_dynamic = True
                change_timer_period = change_timer_period or _clamp_int(layout.get("changeTimerPeriod", 120), 50, 5000, 120)
            params.append(entry)
        if has_pointer:
            params.sort(key=lambda item: int(item.get("LayerLocate") or 2))

    deduped = []
    seen_mods = set()
    for p in params:
        m = str(p.get("ModuleName") or "")
        if m in validator.SINGLETON_DIAL_MODULES:
            if m in seen_mods:
                continue
            seen_mods.add(m)
        deduped.append(p)
    params = deduped

    exact_layer_sum = min(5, max([1] + [int(p.get("LayerLocate") or 1) for p in params]))
    if has_pointer:
        exact_layer_sum = min(5, max(4, exact_layer_sum))

    prev_rgba_out = prev_rgba.convert("RGBA")
    prev_rgb = prev_rgba_out.convert("RGB")
    files["preview_main.png"] = png_bytes(prev_rgba_out)
    pl_w = max(144, int(round(cw * 0.6)))
    pl_h = max(178, int(round(ch * 0.74)))
    files["preview_launcher.png"] = png_bytes(_round_rgba_mask(prev_rgb, (pl_w, pl_h), radius=20))

    dial_conf = {
        "DialName": ascii_name,
        "IsPointerDial": 1 if has_pointer else 0,
        "IsHaveDynamic": 1 if has_dynamic else 0,
        "LayerNumSum": exact_layer_sum,
        "ParamList": params,
    }
    if has_dynamic:
        dial_conf["ChangeTimerPeriod"] = change_timer_period or 120
    if multi_bg:
        dial_conf["IsHaveMultiBg"] = 1
    if has_app_entry:
        dial_conf["IsHaveAppEntry"] = 1

    if raw_conf_override is not None:
        dial_conf = dict(raw_conf_override)
        if not str(dial_conf.get("DialName") or "").strip():
            dial_conf["DialName"] = ascii_name
        has_dynamic = bool(dial_conf.get("IsHaveDynamic")) or any(
            str(p.get("Type") or "").upper() == "GIF"
            for p in (dial_conf.get("ParamList") or [])
            if isinstance(p, dict)
        )
        has_pointer = bool(dial_conf.get("IsPointerDial")) or any(
            str(p.get("ModuleName") or "").startswith("TIME_POINTER_")
            for p in (dial_conf.get("ParamList") or [])
            if isinstance(p, dict)
        )

    schema_ok, errs, _ = validator.validate_dial_conf_schema(dial_conf, asset_names=set(files.keys()), max_dim=max(240, cw, ch))
    if not schema_ok:
        raise ValueError("表盘固件校验失败: " + "；".join(f"{e['field']}: {e['message']}" for e in errs[:4]))

    # Validate ALL .gif assets in files (including customGifs referenced via rawParams/rawDialConf)
    gif_entries = {k: v for k, v in files.items() if str(k).lower().endswith(".gif")}
    if gif_entries:
        gchecks_all = []
        g_all_ok, _ = validator._verify_all_gifs(gif_entries, gchecks_all)
        if not g_all_ok:
            raise ValueError(next((c["detail"] for c in gchecks_all if not c["ok"]), "GIF 动图固件安全校验未通过"))

    files["DialConf.txt"] = json.dumps(dial_conf, ensure_ascii=True, indent=2).encode("utf-8")

    write_flat_zip(out_zip_path, files)
    if has_dynamic and os.path.getsize(out_zip_path) > validator.MAX_GIF_DIAL_ZIP_BYTES:
        os.remove(out_zip_path)
        raise ValueError("GIF 表盘打包体积超出 1.5MB 安全上限")

    if out_preview_path:
        os.makedirs(os.path.dirname(out_preview_path), exist_ok=True)
        thumb = prev_rgb.copy()
        thumb.thumbnail((144, 144), Image.Resampling.LANCZOS)
        tbytes = png_bytes(thumb, optimize=True)
        if len(tbytes) > 24000:
            thumb = prev_rgb.copy()
            thumb.thumbnail((108, 108), Image.Resampling.LANCZOS)
            tbytes = png_bytes(thumb, optimize=True)
        with open(out_preview_path, "wb") as fp:
            fp.write(tbytes)

    return {
        "zipSize": os.path.getsize(out_zip_path),
        "previewSize": os.path.getsize(out_preview_path) if out_preview_path else 0,
        "fileCount": len(files),
        "files": sorted(files.keys()),
        "mode": "hybrid_conf" if raw_conf_override is not None else ("gif" if has_dynamic else ("pointer" if has_pointer else "layout")),
        "widgetCount": len(widgets),
        "resolution": f"{cw}x{ch}",
        "dialConf": dial_conf,
    }


def _legacy_cfg_to_layout(cfg):
    """Convert legacy watch-app simple cfg into v3 layout so everything shares 1 verified compiler."""
    raw_mode = str(cfg.get("mode") or "digital").lower()
    mode = raw_mode if raw_mode in ("digital", "pointer", "hybrid") else "digital"
    raw_style = str(cfg.get("bgStyle") or "obsidian")
    is_custom_bg = raw_style == "custom" and bool(cfg.get("customBgBase64"))
    style_key, pal = _resolve_palette(raw_style)
    accent = parse_hex_color(cfg.get("accentColor"), pal["accent"])
    accent_hex = "#%02x%02x%02x" % accent
    num_hex = "#f4f7fa" if is_custom_bg else ("#%02x%02x%02x" % pal["num"])
    sub_hex = "#d2dae4" if is_custom_bg else ("#%02x%02x%02x" % pal["sub"])
    tick_hex = "#788492" if is_custom_bg else ("#%02x%02x%02x" % pal["tick"])
    is_light_bg = (not is_custom_bg) and (sum(pal["bg1"]) // 3 > 140)
    pill_hex = "#d2cabe" if is_light_bg else "#1c222a"
    track_hex = "#8c8478" if is_light_bg else "#545e6a"
    hub_hex = "#eee8de" if is_light_bg else ("#%02x%02x%02x" % pal["bg1"])

    layout = {
        "bgType": "image" if is_custom_bg else "gradient",
        "bgColor": "#%02x%02x%02x" % pal["bg1"],
        "bgColor2": "#%02x%02x%02x" % pal["bg2"],
        "gradientAngle": 155,
        "imageBase64": cfg.get("customBgBase64") or "",
        "imageDim": 0.28,
        "multiBg": bool(cfg.get("multiBg", False)) and not is_custom_bg,
        "widgets": [],
    }
    w = layout["widgets"]

    if mode in ("pointer", "hybrid"):
        w.append({
            "type": "bezel",
            "cx": 120,
            "cy": 120,
            "radius": 108,
            "style": "ticks60",
            "color": tick_hex,
            "accentColor": accent_hex,
            "opacity": 1.0,
        })

    if bool(cfg.get("showBattery", True)):
        bx, by = (18, 16) if mode == "digital" else (102, 30)
        w.append({"type": "battery", "x": bx, "y": by, "width": 34, "height": 14, "style": "capsule", "fillColor": accent_hex, "trackColor": track_hex})

    if bool(cfg.get("showWeek", True)):
        wx, wy = (174, 13) if mode == "digital" else (96, 52)
        w.append({"type": "week", "x": wx, "y": wy, "fontSize": 12, "color": sub_hex, "lang": "en_short", "pillStyle": "pill", "pillBg": pill_hex})

    if mode == "hybrid":
        w.append({"type": "time_hhmm", "x": 80, "y": 154, "fontSize": 24, "color": num_hex, "colonColor": accent_hex, "layoutMode": "inline", "showColon": True, "shadow": not is_light_bg})
    elif mode == "digital":
        w.append({"type": "time_hhmm", "x": 44, "y": 42, "fontSize": 66, "color": num_hex, "accentColor": accent_hex, "layoutMode": "stacked", "stackOffsetX": 42, "lineGap": -4, "shadow": not is_light_bg})

    if bool(cfg.get("showDate", True)):
        dx, dy = (20, 202) if mode == "digital" else ((91, 132) if mode == "pointer" else (91, 184))
        w.append({"type": "date", "x": dx, "y": dy, "fontSize": 15, "color": sub_hex, "sepColor": accent_hex, "sepChar": "/", "format": "MM/DD", "shadow": not is_light_bg})

    if bool(cfg.get("showStep", False)):
        sx, sy = (118, 203) if mode == "digital" else (98, 204)
        w.append({"type": "step", "x": sx, "y": sy, "fontSize": 14, "color": accent_hex, "alignment": 1, "shadow": not is_light_bg})

    app_shortcut = str(cfg.get("appShortcut") or "none").lower()
    if app_shortcut in APP_SHORTCUT_MAP:
        w.append({"type": "shortcut", "x": 188, "y": 194, "w": 40, "h": 30, "radius": 10, "app": app_shortcut, "bgColor": pill_hex, "fgColor": accent_hex})

    if mode in ("pointer", "hybrid"):
        w.append({
            "type": "analog_hands",
            "cx": 120,
            "cy": 120,
            "radius": 96,
            "handStyle": "dauphine",
            "hourColor": num_hex,
            "minuteColor": accent_hex,
            "secondColor": "#f2784b",
            "hubColor": hub_hex,
            "hourWidth": 8,
            "minuteWidth": 5,
            "showSecond": True,
        })
    return layout


def build_dial_package(cfg, out_zip_path, out_preview_path=None):
    """Build a complete firmware-compatible watch dial ZIP + <24KB preview PNG."""
    name = str(cfg.get("name") or "ToviDIY")[:28]
    ascii_name = re.sub(r"[^A-Za-z0-9_ -]", "", str(cfg.get("asciiName") or name)).strip() or "ToviDIY"
    layout = cfg.get("layout") if isinstance(cfg.get("layout"), dict) else _legacy_cfg_to_layout(cfg)
    return build_layout_dial_package(name, ascii_name, layout, out_zip_path, out_preview_path)


def gen_short_code(length=6):
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(random.choice(alphabet) for _ in range(length))


if __name__ == "__main__":
    test_dir = os.path.join(os.path.dirname(__file__), "_test_diy")
    os.makedirs(test_dir, exist_ok=True)
    res_layout = build_dial_package(
        {
            "name": "GUI自由测试表盘",
            "layout": {
                "bgType": "gradient",
                "bgColor": "#141824",
                "bgColor2": "#1f293d",
                "gradientAngle": 140,
                "widgets": [
                    {"type": "bezel", "cx": 120, "cy": 120, "radius": 110, "style": "ticks60", "color": "#64748b", "accentColor": "#e8492a"},
                    {"type": "shape", "x": 64, "y": 146, "w": 112, "h": 28, "shapeType": "rect", "fillColor": "#0f172a", "fillOpacity": 0.72, "strokeColor": "#334155", "strokeWidth": 1, "radius": 14},
                    {"type": "text", "x": 86, "y": 24, "text": "TOVI STUDIO", "fontSize": 11, "color": "#e2e8f0"},
                    {"type": "battery", "x": 18, "y": 14, "width": 34, "height": 12, "style": "segments", "fillColor": "#34d399"},
                    {"type": "week", "x": 168, "y": 12, "fontSize": 11, "lang": "zh", "pillStyle": "pill", "pillBg": "#1e293b", "color": "#f8fafc"},
                    {"type": "time_hhmm", "x": 74, "y": 146, "fontSize": 22, "layoutMode": "inline", "color": "#f8fafc", "colonColor": "#e8492a"},
                    {"type": "date", "x": 88, "y": 182, "fontSize": 14, "color": "#cbd5e1", "sepColor": "#e8492a"},
                    {"type": "step", "x": 96, "y": 204, "fontSize": 13, "color": "#38bdf8"},
                    {"type": "shortcut", "x": 188, "y": 196, "w": 42, "h": 30, "app": "wechat", "bgColor": "#e8492a", "fgColor": "#ffffff"},
                    {"type": "analog_hands", "cx": 120, "cy": 120, "radius": 104, "handStyle": "dauphine", "hourColor": "#ffffff", "minuteColor": "#38bdf8", "secondColor": "#e8492a"},
                ],
            },
        },
        os.path.join(test_dir, "test_gui_v3.zip"),
        os.path.join(test_dir, "test_gui_v3.png"),
    )
    print("DIY v3 layout sanity build:", res_layout)
