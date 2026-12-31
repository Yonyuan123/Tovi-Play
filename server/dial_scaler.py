#!/usr/bin/env python3
"""
Multi-Resolution Xiaotiancai RTOS Dial Scaler (v3.8.2).
Verified from ND06A (320x360) & ND02 (240x240) firmware XTC_DIAL_ThemeStore_ParseConfData:
Firmware draws DialConf.txt coordinates in raw hardware pixels with zero built-in auto-scaling.
This module cleanly rescales any dial ZIP (PNG sprites, animated GIFs, pointer hands,
background layers, preview_launcher, and DialConf.txt coordinates) to any target screen WxH.
"""
import io
import json
import os
import re
import zipfile
from PIL import Image, ImageOps, ImageSequence

from diy_engine import write_flat_zip

PRESET_SCREENS = (
    (320, 360),  # ND06A / ND10 / ND10-C
    (360, 320),  # Wide landscape watches
    (240, 320),  # Tall 240x320 watches
)

MODEL_DEFAULT_SCREEN = {
    "ND06A": (320, 360),
    "ND10": (320, 360),
    "ND10-C": (320, 360),
}

_BG_MODULES = frozenset({"BG", "MULTI_BG"})
_POINTER_MODULES = frozenset({"TIME_POINTER_HOUR", "TIME_POINTER_MINUTE", "TIME_POINTER_SECOND"})


def parse_resolution(raw_res):
    if not raw_res:
        return None
    m = re.match(r"^\s*(\d{3})\s*[xX×]\s*(\d{3})\s*$", str(raw_res))
    if not m:
        return None
    w, h = int(m.group(1)), int(m.group(2))
    if 160 <= w <= 512 and 160 <= h <= 512:
        return (w, h)
    return None


def _clean_rgba_png(im):
    rgba = im.convert("RGBA")
    clean = Image.new("RGBA", rgba.size, (0, 0, 0, 0))
    clean.paste(rgba, (0, 0))
    buf = io.BytesIO()
    clean.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def _resize_gif_bytes(raw_bytes, dst_size, cover=True, max_bytes=610000):
    with Image.open(io.BytesIO(raw_bytes)) as im:
        frames = []
        durations = []
        loop = int(im.info.get("loop", 0) or 0)
        for idx, fr in enumerate(ImageSequence.Iterator(im)):
            if idx >= 40:
                break
            dur = int(fr.info.get("duration", im.info.get("duration", 100)) or 100)
            rgba = fr.convert("RGBA")
            if cover:
                scaled = ImageOps.fit(rgba, dst_size, method=Image.Resampling.LANCZOS)
            else:
                scaled = rgba.resize(dst_size, Image.Resampling.LANCZOS)
            frames.append(scaled.convert("P", palette=Image.Palette.ADAPTIVE, colors=255))
            durations.append(max(40, min(5000, dur)))
    if not frames:
        return raw_bytes
    for q_step in range(3):
        use_frames = frames if q_step == 0 else frames[::2]
        use_durs = durations if q_step == 0 else [d * 2 for d in durations[::2]]
        if q_step == 2:
            use_frames = [f.convert("RGB").convert("P", palette=Image.Palette.ADAPTIVE, colors=128) for f in use_frames]
        buf = io.BytesIO()
        use_frames[0].save(
            buf,
            format="GIF",
            save_all=True,
            append_images=use_frames[1:],
            duration=use_durs,
            loop=loop,
            optimize=True,
        )
        out = buf.getvalue()
        if len(out) <= max_bytes or q_step == 2:
            return out
    return raw_bytes


def _detect_source_canvas(entries, conf):
    params = conf.get("ParamList") or []
    bg_prefixes = set()
    for p in params:
        if isinstance(p, dict) and str(p.get("ModuleName") or "").upper() in _BG_MODULES:
            pref = str(p.get("ResNamePrefix") or "").strip()
            if pref:
                bg_prefixes.add(pref.lower())
    best = None
    for name, raw in entries.items():
        low = name.lower()
        if not low.endswith((".png", ".gif")):
            continue
        stem = os.path.splitext(low)[0]
        is_bg = any(stem == bp or stem.startswith(bp + "_") for bp in bg_prefixes)
        if not is_bg:
            continue
        try:
            with Image.open(io.BytesIO(raw)) as im:
                if im.width >= 180 and im.height >= 180:
                    best = (im.width, im.height)
                    break
        except Exception:
            pass
    if best:
        return best
    # Fallback: check max coordinate or largest image
    max_w, max_h = 240, 240
    for name, raw in entries.items():
        low = name.lower()
        if low.startswith("preview") or not low.endswith((".png", ".gif")):
            continue
        try:
            with Image.open(io.BytesIO(raw)) as im:
                if im.width >= 200 and im.height >= 200 and (im.width * im.height) > (max_w * max_h):
                    max_w, max_h = im.width, im.height
        except Exception:
            pass
    return (max_w, max_h)


def _match_prefix(fname, prefix):
    if not prefix:
        return False
    stem = os.path.splitext(os.path.basename(fname))[0]
    if stem == prefix:
        return True
    if stem.startswith(prefix + "_"):
        return True
    # Some OEM dials use prefix + digits directly (e.g. bg0.png or num0.png)
    if stem.startswith(prefix) and len(stem) > len(prefix) and stem[len(prefix):].isdigit():
        return True
    return False


def scale_dial_zip_bytes(src_zip_bytes, dst_w, dst_h):
    """
    Scale a valid XTC dial ZIP cleanly to (dst_w, dst_h).
    Returns (scaled_zip_bytes, info_dict).
    """
    dst_w, dst_h = int(dst_w), int(dst_h)
    entries = {}
    with zipfile.ZipFile(io.BytesIO(src_zip_bytes), "r") as zin:
        for zi in zin.infolist():
            if zi.is_dir():
                continue
            bn = os.path.basename(zi.filename.replace("\\", "/"))
            if bn:
                entries[bn] = zin.read(zi.filename)

    conf_key = next((k for k in entries if k.lower() == "dialconf.txt"), None)
    if not conf_key:
        raise ValueError("Dial ZIP missing DialConf.txt")

    conf_raw = entries[conf_key].decode("utf-8", errors="ignore").lstrip("\ufeff")
    conf = json.loads(conf_raw)
    src_w, src_h = _detect_source_canvas(entries, conf)

    if src_w == dst_w and src_h == dst_h:
        return src_zip_bytes, {"src": f"{src_w}x{src_h}", "dst": f"{dst_w}x{dst_h}", "unchanged": True}

    scale = min(dst_w / float(src_w), dst_h / float(src_h))
    off_x = (dst_w - src_w * scale) / 2.0
    off_y = (dst_h - src_h * scale) / 2.0

    params = conf.get("ParamList") or []
    # Classify every file by module role
    full_canvas_files = set()
    pointer_files = set()
    gif_file_sizes = {}

    for p in params:
        if not isinstance(p, dict):
            continue
        mod = str(p.get("ModuleName") or "").upper()
        ptype = str(p.get("Type") or "PNG").upper()
        pref = str(p.get("ResNamePrefix") or "").strip()
        if not pref:
            continue
        matched = [fn for fn in entries.keys() if fn.lower().endswith((".png", ".gif")) and _match_prefix(fn, pref)]
        is_bg_mod = mod in _BG_MODULES
        is_ptr_mod = mod in _POINTER_MODULES
        px0 = int(p.get("PNG_FinalPoint_X") or 0)
        py0 = int(p.get("PNG_FinalPoint_Y") or 0)
        for fn in matched:
            if is_ptr_mod:
                pointer_files.add(fn)
            elif is_bg_mod:
                full_canvas_files.add(fn)
            elif px0 == 0 and py0 == 0 and fn.lower().endswith(".png"):
                # Full-canvas overlay mask (e.g. ic_top_mask / ic_bg_mask)
                try:
                    with Image.open(io.BytesIO(entries[fn])) as im:
                        if abs(im.width - src_w) <= 2 and abs(im.height - src_h) <= 2:
                            full_canvas_files.add(fn)
                except Exception:
                    pass
            if ptype == "GIF" and fn.lower().endswith(".gif"):
                if is_bg_mod:
                    gif_file_sizes[fn] = ((dst_w, dst_h), True)
                else:
                    gl = int(p.get("GIF_FinalRect_Left") or 0)
                    gt = int(p.get("GIF_FinalRect_Top") or 0)
                    gr = int(p.get("GIF_FinalRect_Right") or (src_w - 1))
                    gb = int(p.get("GIF_FinalRect_Bottom") or (src_h - 1))
                    gw = max(8, int(round((gr - gl + 1) * scale)))
                    gh = max(8, int(round((gb - gt + 1) * scale)))
                    gif_file_sizes[fn] = ((min(dst_w, gw), min(dst_h, gh)), False)

    # Update DialConf.txt coordinates
    new_params = []
    for p in params:
        if not isinstance(p, dict):
            new_params.append(p)
            continue
        np = dict(p)
        mod = str(np.get("ModuleName") or "").upper()
        ptype = str(np.get("Type") or "PNG").upper()
        pref = str(np.get("ResNamePrefix") or "").strip()
        is_full = mod in _BG_MODULES or any(fn in full_canvas_files and _match_prefix(fn, pref) for fn in full_canvas_files)

        if is_full:
            if "PNG_FinalPoint_X" in np:
                np["PNG_FinalPoint_X"] = 0
            if "PNG_FinalPoint_Y" in np:
                np["PNG_FinalPoint_Y"] = 0
            if ptype == "GIF" or "GIF_FinalRect_Left" in np:
                np["GIF_FinalRect_Left"] = 0
                np["GIF_FinalRect_Top"] = 0
                np["GIF_FinalRect_Right"] = dst_w - 1
                np["GIF_FinalRect_Bottom"] = dst_h - 1
        else:
            if "PNG_FinalPoint_X" in np:
                np["PNG_FinalPoint_X"] = max(0, min(dst_w - 1, int(round(float(np["PNG_FinalPoint_X"]) * scale + off_x))))
            if "PNG_FinalPoint_Y" in np:
                np["PNG_FinalPoint_Y"] = max(0, min(dst_h - 1, int(round(float(np["PNG_FinalPoint_Y"]) * scale + off_y))))
            if "GIF_FinalRect_Left" in np:
                gl = max(0, min(dst_w - 2, int(round(float(np["GIF_FinalRect_Left"]) * scale + off_x))))
                gt = max(0, min(dst_h - 2, int(round(float(np["GIF_FinalRect_Top"]) * scale + off_y))))
                gr = max(gl + 1, min(dst_w - 1, int(round(float(np["GIF_FinalRect_Right"]) * scale + off_x))))
                gb = max(gt + 1, min(dst_h - 1, int(round(float(np["GIF_FinalRect_Bottom"]) * scale + off_y))))
                np["GIF_FinalRect_Left"] = gl
                np["GIF_FinalRect_Top"] = gt
                np["GIF_FinalRect_Right"] = gr
                np["GIF_FinalRect_Bottom"] = gb
            if "Rect_Left" in np:
                rl = max(0, min(dst_w - 2, int(round(float(np["Rect_Left"]) * scale + off_x))))
                rt = max(0, min(dst_h - 2, int(round(float(np["Rect_Top"]) * scale + off_y))))
                rr = max(rl + 1, min(dst_w - 1, int(round(float(np["Rect_Right"]) * scale + off_x))))
                rb = max(rt + 1, min(dst_h - 1, int(round(float(np["Rect_Bottom"]) * scale + off_y))))
                np["Rect_Left"] = rl
                np["Rect_Top"] = rt
                np["Rect_Right"] = rr
                np["Rect_Bottom"] = rb
            for wk in ("Step_IMGWidth_PX", "Seperator_IMGWidth_PX"):
                if wk in np and int(np[wk] or 0) > 0:
                    np[wk] = max(1, int(round(float(np[wk]) * scale)))
            for ik in ("Step_IMGInterval_PX", "Seperator_IMGInterval_PX"):
                if ik in np and int(np[ik] or 0) > 0:
                    np[ik] = max(1, int(round(float(np[ik]) * scale)))
            if "TXT_FinalPoint_X" in np:
                np["TXT_FinalPoint_X"] = max(0, min(dst_w - 1, int(round(float(np["TXT_FinalPoint_X"]) * scale + off_x))))
            if "TXT_FinalPoint_Y" in np:
                np["TXT_FinalPoint_Y"] = max(0, min(dst_h - 1, int(round(float(np["TXT_FinalPoint_Y"]) * scale + off_y))))
            if "TXT_Font" in np and int(np["TXT_Font"] or 0) > 0:
                np["TXT_Font"] = max(10, int(round(float(np["TXT_Font"]) * scale)))
        new_params.append(np)

    conf["ParamList"] = new_params
    out_files = {}
    out_files["DialConf.txt"] = json.dumps(conf, ensure_ascii=True, indent=2).encode("utf-8")

    for fn, raw in entries.items():
        if fn == conf_key:
            continue
        low = fn.lower()
        if low.endswith(".gif"):
            target_sz, is_cov = gif_file_sizes.get(fn, ((dst_w, dst_h), True))
            out_files[fn] = _resize_gif_bytes(raw, target_sz, cover=is_cov)
        elif low.endswith(".png"):
            try:
                with Image.open(io.BytesIO(raw)) as im:
                    im.load()
                    if low == "preview.png":
                        scaled_im = ImageOps.fit(im.convert("RGBA"), (dst_w, dst_h), method=Image.Resampling.LANCZOS)
                    elif low == "preview_launcher.png":
                        pl_w = min(200, max(120, int(round(im.width * scale))))
                        pl_h = min(220, max(120, int(round(im.height * scale))))
                        scaled_im = ImageOps.fit(im.convert("RGBA"), (pl_w, pl_h), method=Image.Resampling.LANCZOS)
                    elif fn in full_canvas_files:
                        scaled_im = ImageOps.fit(im.convert("RGBA"), (dst_w, dst_h), method=Image.Resampling.LANCZOS)
                    elif fn in pointer_files:
                        nw = max(2, int(round(im.width * scale)))
                        nh = max(2, int(round(im.height * scale)))
                        if nw % 2 == 1:
                            nw += 1
                        if nh % 2 == 1:
                            nh += 1
                        scaled_im = im.convert("RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
                    else:
                        nw = max(1, int(round(im.width * scale)))
                        nh = max(1, int(round(im.height * scale)))
                        scaled_im = im.convert("RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
                    out_files[fn] = _clean_rgba_png(scaled_im)
            except Exception:
                out_files[fn] = raw
        else:
            out_files[fn] = raw

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zout:
        for fn in sorted(out_files.keys()):
            base = os.path.basename(fn.replace("\\", "/"))
            if not base:
                continue
            zi = zipfile.ZipInfo(base, date_time=(2024, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.flag_bits = 0
            zi.external_attr = 0o644 << 16
            zout.writestr(zi, out_files[fn])
    out_bytes = buf.getvalue()
    return out_bytes, {
        "src": f"{src_w}x{src_h}",
        "dst": f"{dst_w}x{dst_h}",
        "scale": round(scale, 4),
        "sizeBytes": len(out_bytes),
        "files": len(out_files),
    }


def scale_dial_zip_file(src_path, dst_path, dst_w, dst_h):
    with open(src_path, "rb") as fp:
        src_bytes = fp.read()
    out_bytes, info = scale_dial_zip_bytes(src_bytes, dst_w, dst_h)
    os.makedirs(os.path.dirname(os.path.abspath(dst_path)), exist_ok=True)
    with open(dst_path, "wb") as fp:
        fp.write(out_bytes)
    return info
