#!/usr/bin/env python3
"""
Strict Xiaotiancai RTOS Firmware Compliance Validator, Auto-Hardener & Repackager.
Every uploaded / seeded dial / icon / font / headframe / wallpaper is verified and
re-encoded against real firmware constraints (05_USR_IMG.bin) before storage & COS sync.
"""
import base64
import io
import json
import math
import os
import re
import struct
import zipfile
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps, ImageSequence

from diy_engine import write_flat_zip

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT_DIR = os.path.dirname(_BASE_DIR)
_FALLBACK_ICON_DIR = os.path.join(_ROOT_DIR, "seed_oem", "Icon_600")
_FALLBACK_ICON_37_DIR = os.path.join(_ROOT_DIR, "seed_oem", "Icon_37")

MAX_ZIP_BYTES = 3_600_000
MAX_UNPACK_BYTES = 4_500_000
MAX_FILES = 120
MAX_GIF_BYTES = 614_400
MAX_GIF_FRAMES = 40
MAX_GIF_DIAL_ZIP_BYTES = 1_572_864

# Exact 26 ModuleName whitelist from XTC_DIAL_ThemeStore_ParseConfData (05_USR_IMG.bin)
VALID_DIAL_MODULES = (
    "OTHER",
    "BG",
    "MULTI_BG",
    "WEEK",
    "DATE_MONTH_BIT1",
    "DATE_MONTH_BIT0",
    "DATE_SEPARATOR",
    "DATE_DAY_BIT1",
    "DATE_DAY_BIT0",
    "DATE_NUM",
    "DATE_MON",
    "TIME_HOUR_BIT1",
    "TIME_HOUR_BIT0",
    "TIME_SEPARATOR",
    "TIME_MINUTE_BIT1",
    "TIME_MINUTE_BIT0",
    "TIME_POINTER_HOUR",
    "TIME_POINTER_MINUTE",
    "TIME_POINTER_SECOND",
    "DATA_STEP",
    "DATA_BATTERY",
    "STEP",
    "CALORIE",
    "DURATION",
    "BATTERY",
    "APP_ENTRY",
)
VALID_DIAL_MODULES_SET = frozenset(VALID_DIAL_MODULES)
MULTI_ALLOWED_DIAL_MODULES = frozenset({"OTHER", "BG", "APP_ENTRY", "MULTI_BG"})
SINGLETON_DIAL_MODULES = VALID_DIAL_MODULES_SET - MULTI_ALLOWED_DIAL_MODULES
VALID_DIAL_TYPES = frozenset({"PNG", "GIF", "TXT", "LAYER"})
NUMBERED_SERIES_MODULES = frozenset({
    "TIME_HOUR_BIT1", "TIME_HOUR_BIT0", "TIME_MINUTE_BIT1", "TIME_MINUTE_BIT0",
    "DATE_MONTH_BIT1", "DATE_MONTH_BIT0", "DATE_DAY_BIT1", "DATE_DAY_BIT0",
    "DATE_NUM", "DATE_MON", "WEEK", "BATTERY", "DATA_BATTERY",
    "DATA_STEP", "STEP", "CALORIE", "DURATION", "MULTI_BG",
})
EXTRA_CROSS_MODEL_ICONS = (
    "ic_ts_calendar.png",
    "ic_ts_cardpack.png",
    "ic_ts_migration.png",
    "ic_ts_personalcenter.png",
    "ic_ts_carousel.png",
    "ic_ts_integralsign.png",
    "ic_ts_stickerCam.png",
    "ic_ts_contact.png",
    "ic_ts_sport.png",
    "ic_ts_healthcheck.png",
)


def _chk(name, ok, detail):
    return {"name": name, "ok": bool(ok), "detail": str(detail)}


def _save_thumb_local(im, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    rgb = im.convert("RGB").resize((120, 120), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    rgb.save(buf, format="PNG", optimize=True)
    data = buf.getvalue()
    if len(data) > 24000:
        rgb = im.convert("RGB").resize((96, 96), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        rgb.save(buf, format="PNG", optimize=True)
        data = buf.getvalue()
    with open(out_path, "wb") as fp:
        fp.write(data)


def _clean_rgba_bytes(im, size=None):
    """Strip all ancillary PNG chunks (pHYs/iTXt/tEXt/iCCP) and force 8-bit RGBA interlace=0."""
    src = im.convert("RGBA")
    if size and src.size != tuple(size):
        src = src.resize(size, Image.Resampling.LANCZOS)
    # Rebuilding onto a fresh Image strips any PIL .info metadata chunks cleanly
    clean = Image.new("RGBA", src.size, (0, 0, 0, 0))
    clean.paste(src, (0, 0))
    buf = io.BytesIO()
    clean.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def _make_icon_mask_bytes(kind):
    s = 4
    hi = Image.new("RGBA", (86 * s, 86 * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    if kind == "black":
        d.rounded_rectangle([2 * s, 2 * s, 84 * s, 84 * s], radius=18 * s, fill=(0, 0, 0, 76))
    elif kind == "forbid":
        d.rounded_rectangle([2 * s, 2 * s, 84 * s, 84 * s], radius=18 * s, fill=(18, 20, 24, 148))
        d.ellipse([28 * s, 28 * s, 58 * s, 58 * s], outline=(235, 238, 242, 220), width=4 * s)
        d.line([(33 * s, 53 * s), (53 * s, 33 * s)], fill=(235, 238, 242, 220), width=4 * s)
    else:
        d.rounded_rectangle([1 * s, 1 * s, 85 * s, 85 * s], radius=18 * s, outline=(255, 255, 255, 40), width=2 * s)
    return _clean_rgba_bytes(hi.resize((86, 86), Image.Resampling.LANCZOS))


def _is_valid_nonempty_mask(raw_bytes, min_bytes=200):
    if not raw_bytes or len(raw_bytes) < min_bytes:
        return False
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im.load()
            if im.width < 32 or im.height < 32:
                return False
            rgba = im.convert("RGBA")
            if rgba.getbbox() is None:
                return False
            return True
    except Exception:
        return False


def _make_cross_model_icon_bytes(fn):
    s = 4
    hi = Image.new("RGBA", (86 * s, 86 * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(hi)
    palette = {
        "ic_ts_calendar.png": ((236, 94, 84, 248), "cal"),
        "ic_ts_cardpack.png": ((64, 156, 245, 248), "card"),
        "ic_ts_migration.png": ((84, 198, 178, 248), "sync"),
        "ic_ts_personalcenter.png": ((142, 128, 242, 248), "user"),
        "ic_ts_contact.png": ((78, 194, 134, 248), "user"),
    }
    bg_c, kind = palette.get(fn, ((84, 152, 232, 248), "dot"))
    d.rounded_rectangle([4 * s, 4 * s, 81 * s, 81 * s], radius=22 * s, fill=bg_c, outline=(255, 255, 255, 96), width=2 * s)
    cx, cy = 43 * s, 43 * s
    fg = (255, 255, 255, 248)
    if kind == "cal":
        d.rounded_rectangle([22 * s, 24 * s, 64 * s, 64 * s], radius=8 * s, fill=fg)
        d.rounded_rectangle([22 * s, 24 * s, 64 * s, 36 * s], radius=6 * s, fill=(196, 52, 46, 255))
    elif kind == "card":
        d.rounded_rectangle([20 * s, 28 * s, 66 * s, 58 * s], radius=7 * s, fill=fg)
        d.rectangle([20 * s, 36 * s, 66 * s, 43 * s], fill=bg_c)
    elif kind == "sync":
        d.arc([23 * s, 23 * s, 63 * s, 63 * s], 30, 175, fill=fg, width=5 * s)
        d.arc([23 * s, 23 * s, 63 * s, 63 * s], 210, 355, fill=fg, width=5 * s)
    elif kind == "user":
        d.ellipse([33 * s, 22 * s, 53 * s, 42 * s], fill=fg)
        d.chord([22 * s, 45 * s, 64 * s, 72 * s], 180, 360, fill=fg)
    else:
        d.ellipse([28 * s, 28 * s, 58 * s, 58 * s], fill=fg)
    return _clean_rgba_bytes(hi.resize((86, 86), Image.Resampling.LANCZOS))


def sanitize_icon_entries(entries, fallback_dir=None):
    """
    Harden desktop icon pack entries against non-ND02 launcher crashes:
    - Fix icts_*.png typo -> ic_ts_*.png
    - Preserve ic_ts_bg.png at 240x240 (NEVER crush to 86x86) & preserve IconInfo.txt
    - Re-encode ic_ts_*.png to clean 86x86 8-bit RGBA (chunk-free) and sanitize preview_main.png
    - Require non-empty non-degenerate ic_ts_cover.png / ic_ts_black_cover.png / ic_ts_forbid.png
    - Backfill missing cross-model system ic_ts_*.png entries from Icon_600 / Icon_37 / built-ins
    Returns (hardened_entries, report_notes)
    """
    fb_dir = fallback_dir or _FALLBACK_ICON_DIR
    fb_37 = _FALLBACK_ICON_37_DIR
    notes = []
    out = {}
    typo_fixes = 0
    reencoded = 0

    for fn, raw in entries.items():
        fl = fn.lower()
        if fl == "iconinfo.txt":
            txt = raw.decode("utf-8-sig", errors="ignore").strip()
            try:
                parsed_info = json.loads(txt)
                out["IconInfo.txt"] = json.dumps(parsed_info, ensure_ascii=True).encode("utf-8")
            except Exception:
                notes.append("移除损坏的 IconInfo.txt 防崩溃")
            continue
        if not fl.endswith(".png"):
            continue
        if fl == "preview_main.png":
            with Image.open(io.BytesIO(raw)) as im:
                im.load()
                if im.width > 240 or im.height > 240:
                    im.thumbnail((240, 240), Image.Resampling.LANCZOS)
                out["preview_main.png"] = _clean_rgba_bytes(im)
            continue
        target_name = fn
        if fl.startswith("icts_"):
            target_name = "ic_ts_" + fn[5:]
            typo_fixes += 1
        elif not fl.startswith("ic_ts_"):
            continue
        if target_name.lower() == "ic_ts_bg.png":
            with Image.open(io.BytesIO(raw)) as im:
                im.load()
                tgt_sz = (240, 240) if (im.width != 240 or im.height != 240) else None
                out["ic_ts_bg.png"] = _clean_rgba_bytes(im, size=tgt_sz)
            notes.append("保留 240×240 ic_ts_bg.png")
            continue
        with Image.open(io.BytesIO(raw)) as im:
            im.load()
            out[target_name] = _clean_rgba_bytes(im, size=(86, 86))
            reencoded += 1

    if typo_fixes:
        notes.append(f"修复 {typo_fixes} 枚 icts_->ic_ts_ 命名")
    if reencoded:
        notes.append(f"全部 {reencoded} 枚重编码为纯净 86×86 RGBA")

    repaired_masks = []
    for mname, mkind in (
        ("ic_ts_cover.png", "cover"),
        ("ic_ts_black_cover.png", "black"),
        ("ic_ts_forbid.png", "forbid"),
    ):
        cur = out.get(mname)
        if not _is_valid_nonempty_mask(cur):
            fb_p = os.path.join(fb_dir, mname) if os.path.isdir(fb_dir) else ""
            cand = b""
            if fb_p and os.path.isfile(fb_p):
                with Image.open(fb_p) as fim:
                    fim.load()
                    cand = _clean_rgba_bytes(fim, size=(86, 86))
            if not _is_valid_nonempty_mask(cand):
                cand = _make_icon_mask_bytes(mkind)
            out[mname] = cand
            repaired_masks.append(mname)
    if repaired_masks:
        notes.append("修复/补齐防崩遮罩: " + ", ".join(repaired_masks))

    filled_core = 0
    for sdir in (fb_dir, fb_37):
        if os.path.isdir(sdir):
            for fn in sorted(os.listdir(sdir)):
                norm_fn = ("ic_ts_" + fn[5:]) if fn.lower().startswith("icts_") else fn
                if norm_fn.lower().startswith("ic_ts_") and norm_fn.lower().endswith(".png") and norm_fn not in out:
                    fb_p = os.path.join(sdir, fn)
                    if os.path.isfile(fb_p):
                        with Image.open(fb_p) as fim:
                            fim.load()
                            out[norm_fn] = _clean_rgba_bytes(fim, size=(86, 86))
                        filled_core += 1
    for fn in EXTRA_CROSS_MODEL_ICONS:
        if fn not in out:
            out[fn] = _make_cross_model_icon_bytes(fn)
            filled_core += 1
    if filled_core:
        notes.append(f"补全 {filled_core} 枚跨机型系统图标")

    return out, notes


def _extract_ascii_zip(raw_bytes):
    checks = []
    if len(raw_bytes) > MAX_ZIP_BYTES:
        checks.append(_chk("压缩包体积", False, f"{len(raw_bytes)//1024}KB 超出 3.5MB 手表固件限制"))
        return False, checks, {}
    checks.append(_chk("压缩包体积", True, f"{max(1, len(raw_bytes)//1024)}KB <= 3.5MB"))

    try:
        zf = zipfile.ZipFile(io.BytesIO(raw_bytes), "r")
    except Exception as e:
        checks.append(_chk("ZIP格式", False, f"无效的 ZIP 压缩包: {e}"))
        return False, checks, {}

    with zf:
        raw_entries = []
        total_unpack = 0
        for info in zf.infolist():
            fn = info.filename.replace("\\", "/")
            if info.is_dir() or "__MACOSX" in fn or fn.endswith("/"):
                continue
            if ".." in fn.split("/") or fn.startswith("/"):
                checks.append(_chk("路径安全", False, f"非法路径: {fn}"))
                return False, checks, {}
            total_unpack += info.file_size
            raw_entries.append((fn.lstrip("./"), zf.read(info)))

    if not raw_entries:
        checks.append(_chk("文件清单", False, "压缩包内没有任何文件"))
        return False, checks, {}
    if len(raw_entries) > MAX_FILES:
        checks.append(_chk("文件数量", False, f"{len(raw_entries)}个文件超出上限 {MAX_FILES}"))
        return False, checks, {}
    if total_unpack > MAX_UNPACK_BYTES:
        checks.append(_chk("解压后体积", False, f"{total_unpack//1024}KB 超出 4.5MB 解压上限"))
        return False, checks, {}
    checks.append(_chk("解压与文件数", True, f"{len(raw_entries)}个文件，解压 {max(1, total_unpack//1024)}KB"))

    first_parts = {fn.split("/")[0] for fn, _ in raw_entries if "/" in fn}
    all_have_slash = all("/" in fn for fn, _ in raw_entries)
    entries = {}
    for fn, data in raw_entries:
        rel = fn.split("/", 1)[1] if (all_have_slash and len(first_parts) == 1) else fn
        base = os.path.basename(rel)
        if not base:
            continue
        if not all(32 <= ord(c) <= 126 for c in base):
            checks.append(_chk("纯ASCII文件名", False, f"包含非ASCII字符(实机固件拒载): {base}"))
            return False, checks, {}
        entries[base] = data

    checks.append(_chk("纯ASCII文件名", True, "全部文件名纯ASCII合规"))
    return True, checks, entries


def _verify_all_pngs(entries, checks):
    png_names = [n for n in entries if n.lower().endswith(".png")]
    if not png_names:
        checks.append(_chk("PNG贴图校验", False, "未检测到任何 .png 贴图文件"))
        return False, png_names
    for pn in png_names:
        try:
            with Image.open(io.BytesIO(entries[pn])) as im:
                im.verify()
        except Exception as e:
            checks.append(_chk("PNG贴图校验", False, f"{pn} 损坏或格式异常: {e}"))
            return False, png_names
    checks.append(_chk("PNG贴图校验", True, f"{len(png_names)}张 PNG 全部通过解码校验"))
    return True, png_names


def _verify_all_gifs(entries, checks):
    gif_names = [n for n in entries if n.lower().endswith(".gif")]
    if not gif_names:
        return True, []
    for gn in gif_names:
        raw = entries[gn]
        if len(raw) > MAX_GIF_BYTES:
            checks.append(_chk("GIF动图体积", False, f"{gn} 体积 {len(raw)//1024}KB 超出 600KB OOM 安全上限"))
            return False, gif_names
        try:
            with Image.open(io.BytesIO(raw)) as gim:
                if gim.format != "GIF":
                    checks.append(_chk("GIF动图解码", False, f"{gn} 并非标准 GIF 格式"))
                    return False, gif_names
                if gim.width > 480 or gim.height > 480:
                    checks.append(_chk("GIF动图分辨率", False, f"{gn} 尺寸 {gim.width}x{gim.height} 超出 480×480 手表上限"))
                    return False, gif_names
                frames = 0
                for frame in ImageSequence.Iterator(gim):
                    frame.load()
                    frames += 1
                    if frames > MAX_GIF_FRAMES:
                        checks.append(_chk("GIF动图帧数", False, f"{gn} 帧数超出 {MAX_GIF_FRAMES} 帧 OOM 安全上限"))
                        return False, gif_names
                if frames < 1:
                    checks.append(_chk("GIF动图帧数", False, f"{gn} 不包含有效图像帧"))
                    return False, gif_names
        except Exception as e:
            checks.append(_chk("GIF动图解码", False, f"{gn} 解码异常: {e}"))
            return False, gif_names
    checks.append(_chk("GIF动图安全校验", True, f"{len(gif_names)}个 GIF 动图均通过 <=600KB / <=40帧 / <=480px 校验"))
    return True, gif_names


def validate_dial_conf_schema(conf_input, asset_names=None, max_dim=240):
    """
    Strictly validate DialConf.txt against XTC_DIAL_ThemeStore_ParseConfData (05_USR_IMG.bin).
    Returns (ok: bool, errors: list[dict{field, line, message}], parsed_conf: dict|None)
    """
    max_bound = max(240, min(480, int(max_dim or 240)))
    errors = []
    if isinstance(conf_input, (bytes, bytearray)):
        try:
            conf_text = bytes(conf_input).decode("utf-8")
        except UnicodeDecodeError as e:
            return False, [{"field": "DialConf.txt", "line": 1, "message": f"非 UTF-8 编码: {e}"}], None
    elif isinstance(conf_input, str):
        conf_text = conf_input
    elif isinstance(conf_input, dict):
        conf_text = None
        dc = conf_input
    else:
        return False, [{"field": "DialConf.txt", "line": 1, "message": "DialConf 配置格式无效"}], None

    if conf_text is not None:
        if not conf_text.strip():
            return False, [{"field": "DialConf.txt", "line": 1, "message": "DialConf.txt 内容为空"}], None
        try:
            dc = json.loads(conf_text)
        except json.JSONDecodeError as e:
            return False, [{"field": "DialConf.txt", "line": e.lineno, "message": f"严格 cJSON 语法错误 (第 {e.lineno} 行第 {e.colno} 列): {e.msg}"}], None

    if not isinstance(dc, dict):
        return False, [{"field": "DialConf.txt", "line": 1, "message": "根节点必须为 JSON 对象"}], None

    if not str(dc.get("DialName") or "").strip():
        errors.append({"field": "DialName", "line": 2, "message": "缺少必填字段 DialName"})

    for bf in ("IsPointerDial", "IsHaveDynamic", "IsHaveMultiBg", "IsHaveAppEntry"):
        if bf in dc and dc[bf] not in (0, 1, False, True):
            errors.append({"field": bf, "line": 3, "message": f"{bf} 必须为 0 或 1"})

    try:
        layer_sum = int(dc.get("LayerNumSum"))
    except Exception:
        layer_sum = -1
    if layer_sum < 1 or layer_sum > 5:
        errors.append({"field": "LayerNumSum", "line": 4, "message": f"LayerNumSum={dc.get('LayerNumSum')} 无效，固件仅支持 1~5 层"})

    plist = dc.get("ParamList")
    if not isinstance(plist, list) or not plist:
        errors.append({"field": "ParamList", "line": 5, "message": "ParamList 必须为非空数组"})
        return False, errors, dc

    asset_set = set(asset_names) if asset_names is not None else None
    asset_lower = {n.lower(): n for n in asset_set} if asset_set is not None else None
    seen_singletons = set()
    has_gif = False
    is_ptr = int(bool(dc.get("IsPointerDial", 0)))
    is_dyn = int(bool(dc.get("IsHaveDynamic", 0)))

    for idx, p in enumerate(plist):
        pfx = f"ParamList[{idx}]"
        ln = 6 + idx
        if not isinstance(p, dict):
            errors.append({"field": pfx, "line": ln, "message": "ParamList 元素必须为对象"})
            continue

        mod = str(p.get("ModuleName") or "").strip()
        if mod not in VALID_DIAL_MODULES_SET:
            errors.append({"field": f"{pfx}.ModuleName", "line": ln, "message": f"非法 ModuleName '{mod}'（固件仅识别 26 个官方模块）"})
            continue

        if mod in SINGLETON_DIAL_MODULES:
            if mod in seen_singletons:
                errors.append({"field": f"{pfx}.ModuleName", "line": ln, "message": f"重复的唯一 ModuleName '{mod}'"})
            seen_singletons.add(mod)

        ptype = str(p.get("Type") or "").strip()
        if ptype not in VALID_DIAL_TYPES:
            errors.append({"field": f"{pfx}.Type", "line": ln, "message": f"非法 Type '{ptype}'（仅支持 PNG / GIF / TXT / LAYER）"})

        try:
            loc = int(p.get("LayerLocate"))
        except Exception:
            loc = -1
        if loc < 1 or loc > 5 or (1 <= layer_sum <= 5 and loc > layer_sum):
            errors.append({"field": f"{pfx}.LayerLocate", "line": ln, "message": f"LayerLocate={p.get('LayerLocate')} 超出 1~{max(1, min(5, layer_sum))} 范围"})

        if mod.startswith("TIME_POINTER_"):
            if not is_ptr:
                errors.append({"field": "IsPointerDial", "line": 3, "message": f"包含指针 {mod} 时 IsPointerDial 必须为 1"})
            if loc < 3 or loc > 5:
                errors.append({"field": f"{pfx}.LayerLocate", "line": ln, "message": f"指针 {mod} 必须位于第 3~5 层"})

        try:
            prio = int(p.get("DispPriority"))
        except Exception:
            prio = -1
        if prio < 0 or prio > 8:
            errors.append({"field": f"{pfx}.DispPriority", "line": ln, "message": f"DispPriority={p.get('DispPriority')} 越界（固件允许 0~8，禁止 >=9）"})

        rpref = str(p.get("ResNamePrefix") or "").strip()
        if ptype in ("PNG", "GIF") and not rpref:
            errors.append({"field": f"{pfx}.ResNamePrefix", "line": ln, "message": "Type 为 PNG/GIF 时缺少 ResNamePrefix"})

        if ptype == "GIF":
            has_gif = True
            if mod not in ("BG", "OTHER"):
                errors.append({"field": f"{pfx}.ModuleName", "line": ln, "message": f"GIF 控件 ModuleName 仅允许 BG 或 OTHER（当前为 {mod}）"})
            if not is_dyn:
                errors.append({"field": "IsHaveDynamic", "line": 4, "message": "包含 GIF 控件时 IsHaveDynamic 必须为 1"})
            try:
                period = int(dc.get("ChangeTimerPeriod"))
            except Exception:
                period = -1
            if period < 50 or period > 5000:
                errors.append({"field": "ChangeTimerPeriod", "line": 4, "message": f"GIF 表盘需设置 ChangeTimerPeriod（50~5000 ms），当前={dc.get('ChangeTimerPeriod')}"})
            try:
                gl = int(p.get("GIF_FinalRect_Left"))
                gt = int(p.get("GIF_FinalRect_Top"))
                gr = int(p.get("GIF_FinalRect_Right"))
                gb = int(p.get("GIF_FinalRect_Bottom"))
                if not (0 <= gl < gr <= max_bound and 0 <= gt < gb <= max_bound):
                    errors.append({"field": f"{pfx}.GIF_FinalRect", "line": ln, "message": f"GIF_FinalRect [{gl},{gt},{gr},{gb}] 必须满足 0<=L<R<={max_bound} 且 0<=T<B<={max_bound}"})
            except Exception:
                errors.append({"field": f"{pfx}.GIF_FinalRect", "line": ln, "message": "GIF 控件缺少完整的 GIF_FinalRect_Left/Top/Right/Bottom"})
            if asset_set is not None and rpref:
                gname = f"{rpref}.gif"
                if gname not in asset_set and gname.lower() not in asset_lower:
                    errors.append({"field": f"{pfx}.ResNamePrefix", "line": ln, "message": f"缺少 GIF 文件 {gname}"})
        elif ptype == "PNG" and asset_set is not None and rpref:
            exact = f"{rpref}.png"
            has_exact = exact in asset_set or exact.lower() in asset_lower
            prefix_under = f"{rpref.lower()}_"
            has_series = any(k.lower().startswith(prefix_under) and k.lower().endswith(".png") for k in asset_set)
            if mod in NUMBERED_SERIES_MODULES:
                if not (has_series or has_exact):
                    errors.append({"field": f"{pfx}.ResNamePrefix", "line": ln, "message": f"缺少序列化 PNG 贴图 {rpref}_*.png"})
            else:
                if not (has_exact or has_series):
                    errors.append({"field": f"{pfx}.ResNamePrefix", "line": ln, "message": f"缺少 PNG 贴图 {exact}"})

    if has_gif and not is_dyn:
        errors.append({"field": "IsHaveDynamic", "line": 4, "message": "存在 GIF 图层时 IsHaveDynamic 必须为 1"})

    return (len(errors) == 0), errors, dc


def _repair_dial_entries(entries, checks):
    """Sanitize EVERY PNG (strict 8-bit RGBA, <=240px), validate GIFs, repair DialConf safely, then enforce strict schema."""
    lower_map = {k.lower(): k for k in entries}
    conf_key = lower_map.get("dialconf.txt")
    if conf_key and conf_key != "DialConf.txt":
        entries["DialConf.txt"] = entries.pop(conf_key)

    repairs = []
    max_bg_dim = 240
    # 1. Sanitize EVERY PNG in dial package (chunk-free 8-bit RGBA, enforce <=480px)
    for fn in list(entries.keys()):
        fl = fn.lower()
        if not fl.endswith(".png"):
            continue
        with Image.open(io.BytesIO(entries[fn])) as im:
            im.load()
            needs_fix = (im.mode != "RGBA") or bool(im.info.get("interlace")) or bool(im.info)
            if fl == "preview_main.png" and (im.width > 480 or im.height > 480):
                im_copy = im.copy()
                im_copy.thumbnail((480, 480), Image.Resampling.LANCZOS)
                entries[fn] = _clean_rgba_bytes(im_copy)
                repairs.append(f"{fn}缩放至{im_copy.width}x{im_copy.height} RGBA")
            elif fl == "ic_bg.png":
                if im.width < 120 or im.height < 120 or im.width > 480 or im.height > 480:
                    nw = max(240, min(480, im.width))
                    nh = max(240, min(480, im.height))
                    entries[fn] = _clean_rgba_bytes(im, size=(nw, nh))
                    repairs.append(f"ic_bg.png规范为{nw}x{nh} RGBA")
                    max_bg_dim = max(max_bg_dim, nw, nh)
                else:
                    entries[fn] = _clean_rgba_bytes(im)
                    max_bg_dim = max(max_bg_dim, im.width, im.height)
                    if needs_fix:
                        repairs.append(f"ic_bg.png({im.width}x{im.height})转纯净8位RGBA")
            elif fl.startswith("ic_clock_") and (im.width > 480 or im.height > 480):
                sz = (min(360, im.width), min(360, im.height))
                entries[fn] = _clean_rgba_bytes(im, size=sz)
                repairs.append(f"{fn}缩放至{sz[0]}x{sz[1]} RGBA")
            elif im.width > 480 or im.height > 480:
                checks.append(_chk("PNG分辨率上限", False, f"{fn} 尺寸 {im.width}x{im.height} 超出 480×480 手表上限"))
                return False
            else:
                entries[fn] = _clean_rgba_bytes(im)
                if needs_fix:
                    repairs.append(f"{fn}转纯净8位RGBA")

    # 2. Strict JSON parse + safe pointer pivot/layer normalization BEFORE strict schema verification
    try:
        dc = json.loads(entries["DialConf.txt"].decode("utf-8"))
    except Exception as e:
        checks.append(_chk("DialConf.txt 严格JSON", False, f"无效的 cJSON 语法（固件拒载）: {e}"))
        return False

    if not isinstance(dc, dict) or not isinstance(dc.get("ParamList"), list):
        checks.append(_chk("DialConf.txt 结构", False, "DialConf.txt 必须包含有效 ParamList 数组"))
        return False

    plist = dc["ParamList"]
    has_ptr = False
    ptr_layer_map = {"TIME_POINTER_HOUR": 3, "TIME_POINTER_MINUTE": 4, "TIME_POINTER_SECOND": 5}
    max_ptr_layer = 2
    for p in plist:
        if not isinstance(p, dict):
            continue
        mod = str(p.get("ModuleName") or "")
        if mod in ptr_layer_map:
            has_ptr = True
            dc["IsPointerDial"] = 1
            tgt_layer = ptr_layer_map[mod]
            if int(p.get("LayerLocate") or 0) != tgt_layer:
                p["LayerLocate"] = tgt_layer
                repairs.append(f"{mod}分层->{tgt_layer}")
            max_ptr_layer = max(max_ptr_layer, tgt_layer)
            px = int(p.get("PNG_FinalPoint_X") or 0)
            py = int(p.get("PNG_FinalPoint_Y") or 0)
            if px == 0 and py == 0:
                p["PNG_FinalPoint_X"] = 120
                p["PNG_FinalPoint_Y"] = 120
                repairs.append(f"{mod}圆心修正(120,120)")
    if has_ptr:
        dc["LayerNumSum"] = min(5, max(4, max_ptr_layer))

    schema_ok, schema_errs, _ = validate_dial_conf_schema(dc, asset_names=set(entries.keys()), max_dim=max_bg_dim)
    if not schema_ok:
        first = schema_errs[0]
        checks.append(_chk("DialConf 固件白名单", False, f"{first['field']}: {first['message']}"))
        return False

    entries["DialConf.txt"] = json.dumps(dc, ensure_ascii=True, indent=2).encode("utf-8")
    if repairs:
        checks.append(_chk("贴图与配置自修复", True, "；".join(repairs[:5])))
    else:
        checks.append(_chk("贴图与固件规范", True, "全量8位RGBA + DialConf 26模块白名单合规"))
    return True


def validate_and_pack_dial(raw_bytes, rk, out_zip, out_thumb):
    ok, checks, entries = _extract_ascii_zip(raw_bytes)
    if not ok:
        return False, checks, {}

    lower_map = {k.lower(): k for k in entries}
    conf_key = lower_map.get("dialconf.txt")
    if not conf_key:
        checks.append(_chk("表盘配置 DialConf.txt", False, "缺少必需的 DialConf.txt 配置文件"))
        return False, checks, {}
    conf_txt = entries[conf_key].decode("utf-8", errors="ignore").strip()
    if len(conf_txt) < 4:
        checks.append(_chk("表盘配置 DialConf.txt", False, "DialConf.txt 内容为空"))
        return False, checks, {}
    checks.append(_chk("表盘配置 DialConf.txt", True, "DialConf.txt 存在"))

    gif_ok, gif_names = _verify_all_gifs(entries, checks)
    if not gif_ok:
        return False, checks, {}
    if gif_names and len(raw_bytes) > MAX_GIF_DIAL_ZIP_BYTES:
        checks.append(_chk("GIF 表盘总大小", False, f"GIF 表盘压缩包 {len(raw_bytes)//1024}KB 超出 1.5MB 手表安全上限"))
        return False, checks, {}

    png_names = [n for n in entries if n.lower().endswith(".png")]
    if png_names:
        png_ok, png_names = _verify_all_pngs(entries, checks)
        if not png_ok:
            return False, checks, {}
    elif not gif_names:
        checks.append(_chk("表盘贴图校验", False, "未检测到任何 .png 或 .gif 贴图"))
        return False, checks, {}

    if not _repair_dial_entries(entries, checks):
        return False, checks, {}

    lower_map = {k.lower(): k for k in entries}
    prev_key = None
    for cand in ("preview_main.png", "preview_launcher.png", "ic_bg.png", "ic_bg_0.png"):
        if cand in lower_map and lower_map[cand] in entries:
            prev_key = lower_map[cand]
            break
    if not prev_key:
        prev_key = png_names[0] if png_names else gif_names[0]

    write_flat_zip(out_zip, entries)
    if gif_names and os.path.getsize(out_zip) > MAX_GIF_DIAL_ZIP_BYTES:
        if os.path.isfile(out_zip):
            os.remove(out_zip)
        checks.append(_chk("GIF 表盘总大小", False, f"输出 ZIP 体积超出 1.5MB OOM 安全上限"))
        return False, checks, {}
    with Image.open(io.BytesIO(entries[prev_key])) as pim:
        _save_thumb_local(pim, out_thumb)
    checks.append(_chk("重打包GP=0平铺ZIP", True, f"输出 {os.path.getsize(out_zip)//1024}KB 合规包"))
    return True, checks, {"zipSize": os.path.getsize(out_zip), "files": len(entries), "hasGif": bool(gif_names)}


def validate_and_pack_icon(raw_bytes, rk, out_zip, out_thumb):
    ok, checks, entries = _extract_ascii_zip(raw_bytes)
    if not ok:
        return False, checks, {}

    png_ok, png_names = _verify_all_pngs(entries, checks)
    if not png_ok:
        return False, checks, {}

    ic_matches = [n for n in png_names if n.lower().startswith(("ic_ts_", "icts_"))]
    if len(ic_matches) < 3:
        checks.append(_chk("桌面图标命名规范", False, f"仅找到 {len(ic_matches)} 枚 ic_ts_*.png（至少需 3 枚系统图标）"))
        return False, checks, {}
    checks.append(_chk("桌面图标命名规范", True, f"识别到 {len(ic_matches)} 枚系统图标"))

    hardened, notes = sanitize_icon_entries(entries)
    grid = Image.new("RGB", (240, 240), (24, 26, 32))
    sample = [
        k for k in sorted(hardened.keys())
        if k.lower().endswith(".png")
        and k not in ("ic_ts_cover.png", "ic_ts_black_cover.png", "ic_ts_forbid.png", "ic_ts_bg.png", "preview_main.png")
    ][:9]
    for idx, fn in enumerate(sample):
        r, c = divmod(idx, 3)
        with Image.open(io.BytesIO(hardened[fn])) as im:
            cell = im.convert("RGBA").resize((64, 64), Image.Resampling.LANCZOS)
            grid.paste(cell, (16 + c * 72, 16 + r * 72), cell)
    if "preview_main.png" not in hardened:
        hardened["preview_main.png"] = _clean_rgba_bytes(grid, size=(240, 240))
        notes.append("自动补齐 240×240 preview_main.png")
    checks.append(_chk("老机型防崩溃护盾", True, "；".join(notes) if notes else "全部 86×86 纯净 RGBA + 遮罩齐全"))

    write_flat_zip(out_zip, hardened)
    if os.path.getsize(out_zip) > 1_850_000:
        if os.path.isfile(out_zip):
            os.remove(out_zip)
        checks.append(_chk("图标包体积上限", False, "图标包体积超出 1.8MB 手表 OOM 安全上限"))
        return False, checks, {}
    _save_thumb_local(grid, out_thumb)
    checks.append(_chk("重打包GP=0平铺ZIP", True, f"输出 {os.path.getsize(out_zip)//1024}KB 合规包"))
    return True, checks, {"zipSize": os.path.getsize(out_zip), "icons": len(hardened)}


def _sfnt_has_glyf(font_bytes):
    if len(font_bytes) < 12:
        return False
    try:
        _, num_tables = struct.unpack(">4sH", font_bytes[:6])
        off = 12
        for _ in range(min(num_tables, 64)):
            if off + 16 > len(font_bytes):
                break
            tag = font_bytes[off:off + 4]
            if tag == b"glyf":
                return True
            off += 16
    except Exception:
        return False
    return False


def validate_and_pack_font(raw_bytes, filename, title, rk, out_zip, out_thumb, storage_dir):
    from seed_assets import render_font_specimen_thumb, subset_ttf_for_watch
    from sfon_compiler import MAX_HAN_SFON_BYTES, compile_han_sfon_bounded, compile_ttf_to_sfon, verify_sfon

    checks = []
    lower_fn = str(filename or "").lower()
    tmp_dir = os.path.join(storage_dir, "_tmp_upload")
    os.makedirs(tmp_dir, exist_ok=True)
    dir_name = f"ToviCommFont_{rk}"

    if lower_fn.endswith((".ttf", ".otf")) or raw_bytes[:4] in (b"\x00\x01\x00\x00", b"true", b"OTTO"):
        if len(raw_bytes) < 1024 or raw_bytes[:4] not in (b"\x00\x01\x00\x00", b"true", b"OTTO"):
            checks.append(_chk("TTF/OTF文件头", False, "无效的 TrueType/OpenType 字体文件"))
            return False, checks, {}
        if not _sfnt_has_glyf(raw_bytes):
            checks.append(_chk("TrueType glyf 轮廓表", False, "该 OTF 字体仅含 CFF 轮廓且无 TrueType glyf 字形表，请转换为 TrueType (.ttf) 后再上传"))
            return False, checks, {}
        checks.append(_chk("TTF/OTF文件头", True, f"识别有效字库 ({len(raw_bytes)//1024}KB)"))

        src_tmp = os.path.join(tmp_dir, f"{rk}_raw.ttf")
        sub_tmp = os.path.join(tmp_dir, f"{rk}_sub.ttf")
        try:
            with open(src_tmp, "wb") as fp:
                fp.write(raw_bytes)
            if len(raw_bytes) <= 3_850_000:
                use_ttf = src_tmp
                checks.append(_chk("快应用字库体积", True, "原生体积小于 3.85MB，无需裁剪"))
            else:
                subset_ttf_for_watch(src_tmp, sub_tmp, level=2)
                if not os.path.exists(sub_tmp) or os.path.getsize(sub_tmp) > 3_850_000:
                    subset_ttf_for_watch(src_tmp, sub_tmp, level=1)
                use_ttf = sub_tmp
                if not os.path.exists(use_ttf) or os.path.getsize(use_ttf) > 3_950_000:
                    checks.append(_chk("快应用字库体积", False, "裁剪后仍超过手表 3.9MB 上限"))
                    return False, checks, {}
                checks.append(_chk("快应用字库裁剪", True, f"已自动精简至 {os.path.getsize(use_ttf)//1024}KB"))

            with open(use_ttf, "rb") as fp:
                js_bytes = fp.read()
            latin_bytes = compile_ttf_to_sfon(use_ttf, script="latn")
            vl = verify_sfon(latin_bytes)
            checks.append(_chk("SPML英文 sfon编译", True, f"latin.lib {vl['glyphs']}字模通过固件校验"))

            han_bytes = compile_han_sfon_bounded(use_ttf, target_chars=7200, max_bytes=MAX_HAN_SFON_BYTES)
            vh = verify_sfon(han_bytes)
            checks.append(_chk("SPML中文 sfon编译", True, f"han.lib {vh['glyphs']}字 ({len(han_bytes)/1024/1024:.2f}MB ≤ 3.6MB) 通过固件校验"))

            write_flat_zip(out_zip, {
                f"{dir_name}/js.ttf": js_bytes,
                f"{dir_name}/latin.lib": latin_bytes,
                f"{dir_name}/han.lib": han_bytes,
            })
            if os.path.getsize(out_zip) > 7_800_000:
                if os.path.isfile(out_zip):
                    os.remove(out_zip)
                checks.append(_chk("全局字体包体积", False, "编译后字体包超出 7.8MB 手表闪存上限"))
                return False, checks, {}
            render_font_specimen_thumb(title, rk, use_ttf, out_thumb, latin_ttf_path=use_ttf)
            checks.append(_chk("全局字体包校验", True, f"最终包 {os.path.getsize(out_zip)//1024}KB"))
            return True, checks, {"zipSize": os.path.getsize(out_zip), "hanGlyphs": vh["glyphs"]}
        except Exception as e:
            checks.append(_chk("字体编译校验", False, str(e)))
            return False, checks, {}
        finally:
            for p in (src_tmp, sub_tmp):
                if os.path.exists(p):
                    try:
                        os.remove(p)
                    except Exception:
                        pass

    ok, zchecks, entries = _extract_ascii_zip(raw_bytes)
    checks.extend(zchecks)
    if not ok:
        return False, checks, {}

    lower_map = {k.lower(): k for k in entries}
    js_key = lower_map.get("js.ttf")
    if not js_key:
        checks.append(_chk("js.ttf 校验", False, "字体 ZIP 缺少 js.ttf"))
        return False, checks, {}
    js_bytes = entries[js_key]
    if len(js_bytes) > 3_950_000 or js_bytes[:4] not in (b"\x00\x01\x00\x00", b"true", b"OTTO"):
        checks.append(_chk("js.ttf 校验", False, "js.ttf 文件头无效或超出 3.95MB"))
        return False, checks, {}
    if not _sfnt_has_glyf(js_bytes):
        checks.append(_chk("TrueType glyf 轮廓表", False, "ZIP 中的 js.ttf 仅含 CFF 轮廓且无 glyf 字形表，请先转为 TrueType (.ttf)"))
        return False, checks, {}
    checks.append(_chk("js.ttf 校验", True, f"有效字体 ({len(js_bytes)//1024}KB)"))

    tmp_ttf = os.path.join(tmp_dir, f"{rk}_z.ttf")
    try:
        with open(tmp_ttf, "wb") as fp:
            fp.write(js_bytes)
        if "latin.lib" in lower_map:
            latin_bytes = entries[lower_map["latin.lib"]]
            vl = verify_sfon(latin_bytes)
            checks.append(_chk("latin.lib 校验", True, f"{vl['glyphs']}字模通过校验"))
        else:
            latin_bytes = compile_ttf_to_sfon(tmp_ttf, script="latn")
            vl = verify_sfon(latin_bytes)
            checks.append(_chk("latin.lib 补全", True, f"自动编译 {vl['glyphs']}字模"))

        if "han.lib" in lower_map:
            han_bytes = entries[lower_map["han.lib"]]
            vh = verify_sfon(han_bytes)
            if vh["glyphs"] < 7000:
                try:
                    up_han = compile_han_sfon_bounded(tmp_ttf, target_chars=7200, max_bytes=MAX_HAN_SFON_BYTES)
                    up_vh = verify_sfon(up_han)
                    if up_vh["glyphs"] > vh["glyphs"]:
                        han_bytes, vh = up_han, up_vh
                        checks.append(_chk("han.lib 7000+字清洗升级", True, f"已自动扩展至 {vh['glyphs']}字 ({len(han_bytes)/1024/1024:.2f}MB ≤ 3.6MB)"))
                    else:
                        checks.append(_chk("han.lib 校验", True, f"{vh['glyphs']}汉字通过校验"))
                except Exception:
                    checks.append(_chk("han.lib 校验", True, f"{vh['glyphs']}汉字通过校验"))
            else:
                checks.append(_chk("han.lib 校验", True, f"{vh['glyphs']}汉字通过校验"))
        else:
            han_bytes = compile_han_sfon_bounded(tmp_ttf, target_chars=7200, max_bytes=MAX_HAN_SFON_BYTES)
            vh = verify_sfon(han_bytes)
            checks.append(_chk("han.lib 补全", True, f"自动编译 {vh['glyphs']}字 ({len(han_bytes)/1024/1024:.2f}MB ≤ 3.6MB)"))

        write_flat_zip(out_zip, {
            f"{dir_name}/js.ttf": js_bytes,
            f"{dir_name}/latin.lib": latin_bytes,
            f"{dir_name}/han.lib": han_bytes,
        })
        if os.path.getsize(out_zip) > 7_800_000:
            if os.path.isfile(out_zip):
                os.remove(out_zip)
            checks.append(_chk("全局字体包体积", False, "编译后字体包超出 7.8MB 手表闪存上限"))
            return False, checks, {}
        render_font_specimen_thumb(title, rk, tmp_ttf, out_thumb, latin_ttf_path=tmp_ttf)
        checks.append(_chk("全局字体包校验", True, f"最终包 {os.path.getsize(out_zip)//1024}KB"))
        return True, checks, {"zipSize": os.path.getsize(out_zip), "hanGlyphs": vh["glyphs"]}
    except Exception as e:
        checks.append(_chk("sfon 结构校验", False, str(e)))
        return False, checks, {}
    finally:
        if os.path.exists(tmp_ttf):
            try:
                os.remove(tmp_ttf)
            except Exception:
                pass


def _compose_headframe_outputs(hf_img, out_zip, out_thumb, checks):
    rgba = hf_img.convert("RGBA")
    if rgba.width < 64 or rgba.height < 64:
        checks.append(_chk("头像框分辨率", False, f"尺寸 {rgba.width}x{rgba.height} 过小（需 >= 64x64）"))
        return False, checks, {}
    checks.append(_chk("头像框透明通道", True, f"原始尺寸 {rgba.width}x{rgba.height} {hf_img.mode}"))

    b1 = _clean_rgba_bytes(rgba, size=(130, 130))
    b2 = _clean_rgba_bytes(rgba, size=(88, 88))
    write_flat_zip(out_zip, {
        "ic_head_frame.png": b1,
        "ic_mc_head_frame.png": b2,
    })
    checks.append(_chk("固件双尺寸封装", True, "已生成 130x130 + 88x88 纯净 RGBA 头像框"))

    prev = Image.new("RGBA", (240, 240), (22, 26, 32, 255))
    d = ImageDraw.Draw(prev)
    d.ellipse([64, 64, 176, 176], fill=(44, 52, 64, 255), outline=(72, 82, 98, 255), width=2)
    d.ellipse([104, 88, 136, 120], fill=(104, 118, 136, 255))
    d.chord([84, 124, 156, 182], 195, 345, fill=(104, 118, 136, 255))
    big = rgba.resize((164, 164), Image.Resampling.LANCZOS)
    prev.paste(big, (38, 38), big)
    _save_thumb_local(prev.convert("RGB"), out_thumb)
    return True, checks, {"zipSize": os.path.getsize(out_zip)}


def validate_and_pack_headframe(raw_bytes, filename, rk, out_zip, out_thumb):
    checks = []
    if str(filename or "").lower().endswith(".png") or raw_bytes[:8] == b"\x89PNG\r\n\x1a\n":
        try:
            with Image.open(io.BytesIO(raw_bytes)) as im:
                im.load()
                return _compose_headframe_outputs(im, out_zip, out_thumb, checks)
        except Exception as e:
            checks.append(_chk("PNG读取", False, f"无效的 PNG 图片: {e}"))
            return False, checks, {}

    ok, zchecks, entries = _extract_ascii_zip(raw_bytes)
    checks.extend(zchecks)
    if not ok:
        return False, checks, {}
    png_ok, png_names = _verify_all_pngs(entries, checks)
    if not png_ok:
        return False, checks, {}
    lower_map = {k.lower(): k for k in entries}
    hk = lower_map.get("ic_head_frame.png") or png_names[0]
    with Image.open(io.BytesIO(entries[hk])) as im:
        im.load()
        return _compose_headframe_outputs(im, out_zip, out_thumb, checks)


def _compose_bubble_outputs(bubble_img, out_zip, out_thumb, checks):
    rgba = bubble_img.convert("RGBA")
    if rgba.width < 32 or rgba.height < 32:
        checks.append(_chk("气泡分辨率", False, f"尺寸 {rgba.width}x{rgba.height} 过小（需 >= 32x32）"))
        return False, checks, {}
    checks.append(_chk("气泡透明通道", True, f"原始尺寸 {rgba.width}x{rgba.height} {bubble_img.mode}"))
    b_card = _clean_rgba_bytes(rgba, size=(160, 72))
    b_prev = _clean_rgba_bytes(rgba, size=(240, 240))
    write_flat_zip(out_zip, {
        "ic_bubble_left.png": b_card,
        "ic_bubble_right.png": b_card,
        "ic_bubble_bg.png": b_card,
        "preview_main.png": b_prev,
        "BubbleInfo.txt": json.dumps({"BubbleName": "ToviBubble", "Version": 1}, ensure_ascii=True).encode("utf-8"),
    })
    checks.append(_chk("聊天气泡封包", True, "已生成纯 RGBA 左/右/底图及 BubbleInfo.txt"))
    prev = Image.new("RGBA", (240, 240), (18, 22, 28, 255))
    big = rgba.resize((180, 90), Image.Resampling.LANCZOS)
    prev.paste(big, (30, 75), big)
    _save_thumb_local(prev.convert("RGB"), out_thumb)
    return True, checks, {"zipSize": os.path.getsize(out_zip)}


def validate_and_pack_bubble(raw_bytes, filename, rk, out_zip, out_thumb):
    checks = []
    if str(filename or "").lower().endswith(".png") or raw_bytes[:8] == b"\x89PNG\r\n\x1a\n":
        try:
            with Image.open(io.BytesIO(raw_bytes)) as im:
                im.load()
                return _compose_bubble_outputs(im, out_zip, out_thumb, checks)
        except Exception as e:
            checks.append(_chk("PNG读取", False, f"无效的 PNG 图片: {e}"))
            return False, checks, {}

    ok, zchecks, entries = _extract_ascii_zip(raw_bytes)
    checks.extend(zchecks)
    if not ok:
        return False, checks, {}
    png_ok, png_names = _verify_all_pngs(entries, checks)
    if not png_ok:
        return False, checks, {}
    out_entries = {}
    for k in png_names:
        with Image.open(io.BytesIO(entries[k])) as pim:
            pim.load()
            out_entries[k] = _clean_rgba_bytes(pim)
    lower_map = {k.lower(): k for k in out_entries}
    for req in ("ic_bubble_left.png", "ic_bubble_right.png", "ic_bubble_bg.png", "preview_main.png"):
        if req not in lower_map:
            out_entries[req] = out_entries[png_names[0]]
    out_entries["BubbleInfo.txt"] = entries.get(
        next((k for k in entries if k.lower() == "bubbleinfo.txt"), ""),
        json.dumps({"BubbleName": f"ToviBubble_{rk}", "Version": 1}, ensure_ascii=True).encode("utf-8"),
    )
    write_flat_zip(out_zip, out_entries)
    prev_k = next((k for k in out_entries if k.lower().endswith(".png")), png_names[0])
    with Image.open(io.BytesIO(out_entries[prev_k])) as pv:
        _save_thumb_local(pv.convert("RGB"), out_thumb)
    checks.append(_chk("聊天气泡包校验", True, f"气泡包 {os.path.getsize(out_zip)//1024}KB"))
    return True, checks, {"zipSize": os.path.getsize(out_zip)}


def validate_and_pack_wallpaper(raw_bytes, rk, out_zip, out_thumb, out_album_jpg, target_size=(240, 240)):
    checks = []
    if len(raw_bytes) > 6 * 1024 * 1024:
        checks.append(_chk("原图体积", False, "图片不能超过 6MB"))
        return False, checks, {}
    tw = max(240, min(480, int(target_size[0])))
    th = max(240, min(480, int(target_size[1])))
    try:
        with Image.open(io.BytesIO(raw_bytes)) as src:
            src.load()
            src = ImageOps.exif_transpose(src)
            if src.width < 120 or src.height < 120:
                checks.append(_chk("分辨率要求", False, f"分辨率 {src.width}x{src.height} 过低（需 >= 120x120）"))
                return False, checks, {}
            checks.append(_chk("原图解码", True, f"原始分辨率 {src.width}x{src.height}"))
            rgb = src.convert("RGB")
            ratio_src = rgb.width / max(1, rgb.height)
            ratio_tgt = tw / max(1, th)
            if ratio_src > ratio_tgt:
                crop_h = rgb.height
                crop_w = max(1, int(round(crop_h * ratio_tgt)))
            else:
                crop_w = rgb.width
                crop_h = max(1, int(round(crop_w / ratio_tgt)))
            left = max(0, (rgb.width - crop_w) // 2)
            top = max(0, (rgb.height - crop_h) // 2)
            cropped = rgb.crop((left, top, left + crop_w, top + crop_h))
            wp_im = cropped.resize((tw, th), Image.Resampling.LANCZOS)

            jbytes = b""
            for q in (86, 78, 70, 62):
                jb = io.BytesIO()
                wp_im.save(jb, format="JPEG", quality=q, progressive=False, subsampling=2)
                jbytes = jb.getvalue()
                if len(jbytes) <= 55000:
                    break
            checks.append(_chk("Baseline YUV 4:2:0 转码", True, f"生成 {len(jbytes)//1024}KB {tw}×{th} 非渐进式 JPEG"))

            pbytes = _clean_rgba_bytes(wp_im, size=(tw, th))
            write_flat_zip(out_zip, {
                "preview_main.png": pbytes,
                "preview_main.jpg": jbytes,
                "wallpaper.png": pbytes,
                "wallpaper.jpg": jbytes,
                "1.png": pbytes,
                "1.jpg": jbytes,
                "ic_bg.png": pbytes,
                "WallPaperInfo.txt": f'{{"WallPaperName":"ToviComm_{rk}","Version":1}}'.encode("utf-8"),
            })
            os.makedirs(os.path.dirname(out_album_jpg), exist_ok=True)
            with open(out_album_jpg, "wb") as fp:
                fp.write(jbytes)
            _save_thumb_local(wp_im, out_thumb)
            checks.append(_chk("壁纸包封包校验", True, f"壁纸包 {os.path.getsize(out_zip)//1024}KB"))
            return True, checks, {"zipSize": os.path.getsize(out_zip)}
    except Exception as e:
        checks.append(_chk("壁纸转码", False, f"无效的图片文件: {e}"))
        return False, checks, {}


def validate_and_pack_personal_bg(raw_bytes, rk, out_zip, out_thumb, out_bg_png, target_size=(320, 360)):
    """Pack Personal Center Home Background aligned with official com.xtc.personalcenter 8:9 ratio
    and watch-native 320x360 RGBA PNG (bit_depth=8, color_type=6, interlace=0, <= 140KB) — zero lag / zero black screen."""
    checks = []
    if len(raw_bytes) > 8 * 1024 * 1024:
        checks.append(_chk("原图体积", False, "背景图片不能超过 8MB"))
        return False, checks, {}
    tw, th = int(target_size[0]), int(target_size[1])
    try:
        with Image.open(io.BytesIO(raw_bytes)) as src:
            src.load()
            src = ImageOps.exif_transpose(src)
            if src.width < 160 or src.height < 180:
                checks.append(_chk("分辨率要求", False, f"分辨率 {src.width}x{src.height} 过低（需 >= 160x180）"))
                return False, checks, {}
            checks.append(_chk("原图解码", True, f"原始分辨率 {src.width}x{src.height}"))
            rgb = src.convert("RGB")
            ratio_src = rgb.width / max(1, rgb.height)
            ratio_tgt = tw / max(1, th)
            if ratio_src > ratio_tgt:
                crop_h = rgb.height
                crop_w = max(1, int(round(crop_h * ratio_tgt)))
            else:
                crop_w = rgb.width
                crop_h = max(1, int(round(crop_w / ratio_tgt)))
            left = max(0, (rgb.width - crop_w) // 2)
            top = max(0, (rgb.height - crop_h) // 2)
            cropped = rgb.crop((left, top, left + crop_w, top + crop_h))
            bg_im = cropped.resize((tw, th), Image.Resampling.LANCZOS)

            # Save as true 8-bit RGBA PNG (color_type=6, interlace=0) matching official bg_boy.png IHDR
            pbuf = io.BytesIO()
            bg_im.convert("RGBA").save(pbuf, format="PNG", optimize=True, compress_level=9)
            pbytes = pbuf.getvalue()
            if len(pbytes) > 140 * 1024:
                qbuf = io.BytesIO()
                bg_im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGBA").save(
                    qbuf, format="PNG", optimize=True, compress_level=9
                )
                if len(qbuf.getvalue()) < len(pbytes):
                    pbytes = qbuf.getvalue()
            checks.append(_chk("8:9 轻量化防卡顿转码", True, f"已转码为 {tw}×{th} 官方同规格 RGBA PNG（{len(pbytes)//1024}KB · 防黑屏防卡顿）"))

            os.makedirs(os.path.dirname(out_bg_png), exist_ok=True)
            with open(out_bg_png, "wb") as fp:
                fp.write(pbytes)

            write_flat_zip(out_zip, {
                "bg_boy.png": pbytes,
                "bg_girl.png": pbytes,
                "PersonalBgInfo.txt": f'{{"PersonalBgName":"ToviPbg_{rk}","Ratio":"8:9","Width":{tw},"Height":{th}}}'.encode("utf-8"),
            })
            thumb_im = bg_im.resize((240, 270), Image.Resampling.LANCZOS)
            os.makedirs(os.path.dirname(out_thumb), exist_ok=True)
            thumb_im.save(out_thumb, format="PNG", optimize=True)
            checks.append(_chk("背景封包校验", True, f"背景直写图 {len(pbytes)//1024}KB · 压缩包 {os.path.getsize(out_zip)//1024}KB"))
            return True, checks, {"zipSize": len(pbytes), "resolution": f"{tw}x{th}"}
    except Exception as e:
        checks.append(_chk("背景转码", False, f"无效的图片文件: {e}"))
        return False, checks, {}


def _render_font_inspect_sprite(ttf_bytes, label="Tovi 字体预览 12:30"):
    try:
        im = Image.new("RGBA", (360, 84), (18, 22, 28, 255))
        d = ImageDraw.Draw(im)
        fnt = ImageFont.truetype(io.BytesIO(ttf_bytes), 28)
        d.text((16, 24), label, font=fnt, fill=(244, 247, 250, 255))
        buf = io.BytesIO()
        im.save(buf, format="PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:
        return ""


def inspect_upload_preview(kind, raw_bytes, filename):
    """Non-destructive pre-flight firmware inspection returning checks + visual sprite thumbnails."""
    sprites = []
    if kind in ("dial", "icon", "bubble"):
        if kind == "bubble" and (str(filename or "").lower().endswith(".png") or raw_bytes[:8] == b"\x89PNG\r\n\x1a\n"):
            pass
        else:
            ok, checks, entries = _extract_ascii_zip(raw_bytes)
            if not ok:
                return {"ok": False, "checks": checks, "sprites": []}
            gif_names = [n for n in entries if n.lower().endswith(".gif")]
            if kind == "dial" and gif_names:
                gif_ok, _ = _verify_all_gifs(entries, checks)
                if not gif_ok:
                    return {"ok": False, "checks": checks, "sprites": []}
            png_names = [n for n in entries if n.lower().endswith(".png")]
            if png_names or kind != "dial" or not gif_names:
                png_ok, png_names = _verify_all_pngs(entries, checks)
                if not png_ok:
                    return {"ok": False, "checks": checks, "sprites": []}
            if kind == "dial":
                lower_map = {k.lower(): k for k in entries}
                if "dialconf.txt" not in lower_map:
                    checks.append(_chk("表盘配置 DialConf.txt", False, "缺少 DialConf.txt"))
                    return {"ok": False, "checks": checks, "sprites": []}
                checks.append(_chk("表盘配置 DialConf.txt", True, "存在配置文件"))
                if not _repair_dial_entries(entries, checks):
                    return {"ok": False, "checks": checks, "sprites": []}
            elif kind == "icon":
                ic_matches = [n for n in png_names if n.lower().startswith(("ic_ts_", "icts_"))]
                if len(ic_matches) < 3:
                    checks.append(_chk("桌面图标数量", False, f"仅 {len(ic_matches)} 枚，至少需 3 枚"))
                    return {"ok": False, "checks": checks, "sprites": []}
                entries, notes = sanitize_icon_entries(entries)
                checks.append(_chk("老机型防崩溃护盾", True, "；".join(notes) if notes else "规范"))
            else:
                checks.append(_chk("气泡切图检测", True, f"含 {len(png_names)} 枚 RGBA 切图"))

            for fn in sorted(k for k in entries if k.lower().endswith((".png", ".gif")))[:36]:
                try:
                    with Image.open(io.BytesIO(entries[fn])) as im:
                        im.load()
                        w, h = im.size
                        th = im.convert("RGBA")
                        th.thumbnail((64, 64), Image.Resampling.LANCZOS)
                        buf = io.BytesIO()
                        th.save(buf, format="PNG")
                        sprites.append({
                            "name": fn,
                            "w": w,
                            "h": h,
                            "kb": max(1, (len(entries[fn]) + 1023) // 1024),
                            "dataUrl": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii"),
                        })
                except Exception:
                    pass
            return {"ok": True, "checks": checks, "sprites": sprites}

    if kind == "font":
        lower_fn = str(filename or "").lower()
        checks = []
        if lower_fn.endswith((".ttf", ".otf")) or raw_bytes[:4] in (b"\x00\x01\x00\x00", b"true", b"OTTO"):
            valid = len(raw_bytes) >= 1024 and raw_bytes[:4] in (b"\x00\x01\x00\x00", b"true", b"OTTO")
            has_glyf = _sfnt_has_glyf(raw_bytes) if valid else False
            checks.append(_chk("TTF/OTF文件头", valid, f"字库大小 {len(raw_bytes)//1024}KB" if valid else "无效字体文件"))
            if valid:
                checks.append(_chk("TrueType glyf 轮廓表", has_glyf, "含 TrueType glyf 字形表" if has_glyf else "缺少 glyf 轮廓表，请先转为 .ttf"))
            valid = valid and has_glyf
            if valid and len(raw_bytes) > 3_850_000:
                checks.append(_chk("体积智能裁剪", True, "超出 3.85MB，上传时将自动精简至 GB2312 集"))
            prev_url = _render_font_inspect_sprite(raw_bytes) if valid else ""
            return {"ok": valid, "checks": checks, "sprites": sprites, "specimenDataUrl": prev_url}
        ok, checks, entries = _extract_ascii_zip(raw_bytes)
        if not ok:
            return {"ok": False, "checks": checks, "sprites": []}
        js_key = next((k for k in entries if k.lower() == "js.ttf"), "")
        has_js = bool(js_key) and _sfnt_has_glyf(entries[js_key])
        checks.append(_chk("js.ttf 校验", has_js, "存在有效 TrueType js.ttf" if has_js else "缺少 js.ttf 或非 glyf 字库"))
        prev_url = _render_font_inspect_sprite(entries[js_key]) if has_js else ""
        return {"ok": has_js, "checks": checks, "sprites": sprites, "specimenDataUrl": prev_url}

    # Headframe, bubble PNG, or wallpaper single image preview
    checks = []
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im.load()
            im = ImageOps.exif_transpose(im)
            w, h = im.size
            if kind == "headframe":
                ok = (w >= 64 and h >= 64)
            elif kind == "bubble":
                ok = (w >= 32 and h >= 32)
            elif kind == "personal_bg":
                ok = (w >= 160 and h >= 180)
            else:
                ok = (w >= 120 and h >= 120)
            checks.append(_chk("图片尺寸", ok, f"{w}×{h} ({im.mode})"))
            if kind == "personal_bg":
                checks.append(_chk("官方个人中心规格", ok, "将自动按 8:9 居中裁剪并转码为 320×360 官方同规格 RGBA PNG（防黑屏防卡顿）" if ok else "分辨率过低，需 >= 160×180"))
                th = ImageOps.fit(im.convert("RGBA"), (107, 120), method=Image.Resampling.LANCZOS)
            else:
                th = im.convert("RGBA")
                th.thumbnail((120, 120), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            th.save(buf, format="PNG")
            sprites.append({"name": filename or "preview.png", "w": w, "h": h, "kb": max(1, len(raw_bytes) // 1024),
                            "dataUrl": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")})
            return {"ok": ok, "checks": checks, "sprites": sprites}
    except Exception as e:
        checks.append(_chk("图片解码", False, str(e)))
        return {"ok": False, "checks": checks, "sprites": []}


# ---------------------------------------------------------------------------
# Unified Studio Builders (Icon Pack / Wallpaper / HeadFrame) — Firmware Exact
# ---------------------------------------------------------------------------

def _b64_to_rgba(b64_str):
    raw = str(b64_str or "").strip()
    if "," in raw and raw.startswith("data:"):
        raw = raw.split(",", 1)[1]
    data = base64.b64decode(raw)
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        return ImageOps.exif_transpose(im).convert("RGBA")


def _parse_hex_rgba(hx, default=(30, 41, 59), alpha=255):
    s = str(hx or "").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) >= 6:
        try:
            return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), alpha)
        except Exception:
            pass
    return default + (alpha,)


def _apply_icon_frame(im_rgba, style):
    """Apply uniform icon mask shape, padding, background plate, border, and brightness/saturation."""
    shape = str(style.get("shape") or "squircle").lower()
    radius = max(0, min(43, int(style.get("radius", 18) or 18)))
    pad = max(0, min(28, int(style.get("padding", 6) or 6)))
    bw = max(0, min(8, int(style.get("borderWidth", 0) or 0)))
    bg_alpha = max(0, min(255, int(round(float(style.get("bgOpacity", 1.0) if style.get("bgOpacity") is not None else 1.0) * 255))))
    bg_col = _parse_hex_rgba(style.get("bgColor"), (20, 26, 36), bg_alpha)
    bd_col = _parse_hex_rgba(style.get("borderColor"), (255, 255, 255), 220)
    bri = max(0.3, min(2.0, float(style.get("brightness", 1.0) or 1.0)))
    sat = max(0.0, min(2.0, float(style.get("saturation", 1.0) or 1.0)))

    src = im_rgba.convert("RGBA")
    if abs(bri - 1.0) > 0.02:
        src = ImageEnhance.Brightness(src).enhance(bri)
    if abs(sat - 1.0) > 0.02:
        src = ImageEnhance.Color(src).enhance(sat)

    s = 4
    sz = 86 * s
    canvas = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    if bg_alpha > 0:
        d = ImageDraw.Draw(canvas)
        if shape == "circle":
            d.ellipse([0, 0, sz - 1, sz - 1], fill=bg_col)
        elif shape == "square":
            d.rectangle([0, 0, sz - 1, sz - 1], fill=bg_col)
        else:
            r_px = (26 if shape == "squircle" and style.get("radius") is None else radius) * s
            d.rounded_rectangle([0, 0, sz - 1, sz - 1], radius=min(r_px, sz // 2), fill=bg_col)

    inner = max(16 * s, sz - pad * 2 * s)
    fg = src.resize((inner, inner), Image.Resampling.LANCZOS)
    canvas.paste(fg, ((sz - inner) // 2, (sz - inner) // 2), fg)

    if shape != "raw":
        mask = Image.new("L", (sz, sz), 0)
        dm = ImageDraw.Draw(mask)
        if shape == "circle":
            dm.ellipse([0, 0, sz - 1, sz - 1], fill=255)
        elif shape == "square":
            dm.rectangle([0, 0, sz - 1, sz - 1], fill=255)
        else:
            r_px = (26 if shape == "squircle" and style.get("radius") is None else radius) * s
            dm.rounded_rectangle([0, 0, sz - 1, sz - 1], radius=min(r_px, sz // 2), fill=255)
        cur_a = canvas.getchannel("A")
        from PIL import ImageChops
        canvas.putalpha(ImageChops.darker(cur_a, mask))

    if bw > 0:
        db = ImageDraw.Draw(canvas)
        if shape == "circle":
            db.ellipse([0, 0, sz - 1, sz - 1], outline=bd_col, width=bw * s)
        elif shape == "square":
            db.rectangle([0, 0, sz - 1, sz - 1], outline=bd_col, width=bw * s)
        else:
            r_px = (26 if shape == "squircle" and style.get("radius") is None else radius) * s
            db.rounded_rectangle([0, 0, sz - 1, sz - 1], radius=min(r_px, sz // 2), outline=bd_col, width=bw * s)

    return canvas.resize((86, 86), Image.Resampling.LANCZOS)


def build_studio_icon_pack(spec_dict, rk, out_zip, out_thumb, dry_run=False):
    """Build firmware-compliant Icon Pack ZIP from Studio JSON spec (slots + style + IconInfo.txt)."""
    checks = []
    spec = spec_dict if isinstance(spec_dict, dict) else {}
    slots = spec.get("slots") if isinstance(spec.get("slots"), dict) else {}
    style = spec.get("style") if isinstance(spec.get("style"), dict) else {}
    icon_info = spec.get("iconInfo")
    if isinstance(icon_info, str):
        try:
            icon_info = json.loads(icon_info)
        except Exception as e:
            checks.append(_chk("IconInfo.txt 语法", False, f"JSON 解析错误: {e}"))
            return False, checks, {}
    if icon_info is None:
        icon_info = {"IconName": str(spec.get("name") or f"ToviIcon_{rk}")[:32], "Version": 1}
    if not isinstance(icon_info, dict):
        checks.append(_chk("IconInfo.txt 结构", False, "IconInfo 必须为 JSON 对象"))
        return False, checks, {}
    checks.append(_chk("IconInfo.txt 语法", True, f"有效 JSON 配置（{len(icon_info)} 字段）"))

    entries = {"IconInfo.txt": json.dumps(icon_info, ensure_ascii=True, indent=2).encode("utf-8")}
    raw_slots_used = 0
    for fn, val in slots.items():
        bn = os.path.basename(str(fn or "").strip())
        if not bn.lower().endswith(".png"):
            bn += ".png"
        if not re.match(r"^ic_ts_[A-Za-z0-9_]+\.png$", bn):
            checks.append(_chk("图标槽位命名", False, f"非法图标文件名 {bn}（需为 ic_ts_*.png）"))
            return False, checks, {}
        b64 = val.get("imageBase64") if isinstance(val, dict) else val
        if not b64:
            continue
        try:
            im = _b64_to_rgba(b64)
        except Exception as e:
            checks.append(_chk(f"图标解码 {bn}", False, str(e)))
            return False, checks, {}
        if bn.lower() == "ic_ts_bg.png":
            entries["ic_ts_bg.png"] = _clean_rgba_bytes(im, size=(240, 240))
        elif bn.lower() in ("ic_ts_cover.png", "ic_ts_black_cover.png", "ic_ts_forbid.png"):
            entries[bn] = _clean_rgba_bytes(im, size=(86, 86))
        else:
            slot_style = dict(style)
            if isinstance(val, dict) and isinstance(val.get("style"), dict):
                slot_style.update(val["style"])
            if slot_style and slot_style.get("shape") != "raw":
                framed = _apply_icon_frame(im, slot_style)
                entries[bn] = _clean_rgba_bytes(framed, size=(86, 86))
            else:
                entries[bn] = _clean_rgba_bytes(im, size=(86, 86))
        raw_slots_used += 1

    # Also copy from base OEM seed icon_600 / Icon_37 if user customized style globally & requested autoStyledTemplate
    if raw_slots_used < 3 and not spec.get("baseTemplate"):
        checks.append(_chk("自定义图标数量", False, f"至少需上传或配置 3 枚 ic_ts_*.png（当前 {raw_slots_used} 枚）"))
        return False, checks, {}
    if raw_slots_used < 3 and spec.get("baseTemplate"):
        tmpl_dir = os.path.join(_ROOT_DIR, "seed_oem", str(spec.get("baseTemplate")))
        if not os.path.isdir(tmpl_dir):
            tmpl_dir = _FALLBACK_ICON_DIR
        for fn in sorted(os.listdir(tmpl_dir)):
            if fn.lower().endswith(".png") and fn.lower().startswith(("ic_ts_", "icts_")):
                norm = ("ic_ts_" + fn[5:]) if fn.lower().startswith("icts_") else fn
                if norm not in entries:
                    with Image.open(os.path.join(tmpl_dir, fn)) as fim:
                        fim.load()
                        if norm.lower() == "ic_ts_bg.png":
                            entries[norm] = _clean_rgba_bytes(fim, size=(240, 240))
                        elif norm.lower() in ("ic_ts_cover.png", "ic_ts_black_cover.png", "ic_ts_forbid.png") or style.get("shape") == "raw":
                            entries[norm] = _clean_rgba_bytes(fim, size=(86, 86))
                        else:
                            entries[norm] = _clean_rgba_bytes(_apply_icon_frame(fim, style), size=(86, 86))
                    raw_slots_used += 1

    checks.append(_chk("桌面图标命名规范", True, f"已处理 {raw_slots_used} 枚用户/模板图标（86×86 RGBA）"))
    hardened, notes = sanitize_icon_entries(entries)
    grid = Image.new("RGB", (240, 240), (24, 26, 32))
    if "ic_ts_bg.png" in hardened:
        with Image.open(io.BytesIO(hardened["ic_ts_bg.png"])) as bgim:
            grid = bgim.convert("RGB").resize((240, 240), Image.Resampling.LANCZOS)
    sample = [
        k for k in sorted(hardened.keys())
        if k.lower().endswith(".png")
        and k not in ("ic_ts_cover.png", "ic_ts_black_cover.png", "ic_ts_forbid.png", "ic_ts_bg.png", "preview_main.png")
    ][:9]
    for idx, fn in enumerate(sample):
        r, c = divmod(idx, 3)
        with Image.open(io.BytesIO(hardened[fn])) as im:
            cell = im.convert("RGBA").resize((64, 64), Image.Resampling.LANCZOS)
            grid.paste(cell, (16 + c * 72, 16 + r * 72), cell)
    hardened["preview_main.png"] = _clean_rgba_bytes(grid, size=(240, 240))
    checks.append(_chk("老机型防崩溃护盾", True, "；".join(notes) if notes else "全部 86×86 纯净 RGBA + 遮罩齐全"))

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for fn in sorted(hardened.keys()):
            zi = zipfile.ZipInfo(fn, date_time=(2026, 12, 12, 12, 0, 0))
            zi.flag_bits = 0
            zi.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(zi, hardened[fn])
    zbytes = buf.getvalue()
    if len(zbytes) > 1_850_000:
        checks.append(_chk("图标包体积上限", False, f"打包后 {len(zbytes)//1024}KB 超出 1.8MB 手表安全上限"))
        return False, checks, {}
    checks.append(_chk("重打包GP=0平铺ZIP", True, f"预计输出 {len(zbytes)//1024}KB（共 {len(hardened)} 文件）"))

    if not dry_run:
        write_flat_zip(out_zip, hardened)
        _save_thumb_local(grid, out_thumb)
    return True, checks, {
        "zipSize": len(zbytes),
        "icons": len(hardened),
        "files": sorted(hardened.keys()),
        "iconInfo": icon_info,
    }


def build_studio_wallpaper(spec_dict, rk, out_zip, out_thumb, out_album_jpg, dry_run=False):
    """Build firmware-compliant Wallpaper ZIP + baseline YUV420 album JPG from Studio JSON spec."""
    checks = []
    spec = spec_dict if isinstance(spec_dict, dict) else {}
    tw = max(240, min(480, int(spec.get("width", 240) or 240)))
    th = max(240, min(480, int(spec.get("height", 240) or 240)))
    wp_info = spec.get("wallPaperInfo")
    if isinstance(wp_info, str):
        try:
            wp_info = json.loads(wp_info)
        except Exception as e:
            checks.append(_chk("WallPaperInfo.txt 语法", False, f"JSON 解析错误: {e}"))
            return False, checks, {}
    if wp_info is None:
        wp_info = {"WallPaperName": str(spec.get("name") or f"ToviWP_{rk}")[:32], "Version": 1}
    if not isinstance(wp_info, dict) or not str(wp_info.get("WallPaperName") or "").strip():
        checks.append(_chk("WallPaperInfo.txt 结构", False, "必须包含有效 WallPaperName"))
        return False, checks, {}
    checks.append(_chk("WallPaperInfo.txt 语法", True, f"WallPaperName={wp_info.get('WallPaperName')}"))

    b64 = spec.get("imageBase64") or ""
    if b64:
        try:
            src = _b64_to_rgba(b64).convert("RGB")
        except Exception as e:
            checks.append(_chk("壁纸原图解码", False, str(e)))
            return False, checks, {}
        zoom = max(0.5, min(4.0, float(spec.get("zoom", 1.0) or 1.0)))
        pan_x = max(-1.0, min(1.0, float(spec.get("panX", 0.0) or 0.0)))
        pan_y = max(-1.0, min(1.0, float(spec.get("panY", 0.0) or 0.0)))
        ratio_src = src.width / max(1, src.height)
        ratio_tgt = tw / max(1, th)
        if ratio_src > ratio_tgt:
            base_h = src.height
            base_w = max(1, int(round(base_h * ratio_tgt)))
        else:
            base_w = src.width
            base_h = max(1, int(round(base_w / ratio_tgt)))
        cw = max(16, int(round(base_w / zoom)))
        ch = max(16, int(round(base_h / zoom)))
        cx = src.width / 2.0 + pan_x * max(0.0, (src.width - cw) / 2.0)
        cy = src.height / 2.0 + pan_y * max(0.0, (src.height - ch) / 2.0)
        left = int(round(max(0.0, min(src.width - cw, cx - cw / 2.0))))
        top = int(round(max(0.0, min(src.height - ch, cy - ch / 2.0))))
        wp_im = src.crop((left, top, min(src.width, left + cw), min(src.height, top + ch))).resize((tw, th), Image.Resampling.LANCZOS)
        checks.append(_chk("裁剪与缩放", True, f"{src.width}×{src.height} -> {tw}×{th}"))
    else:
        from diy_engine import make_gradient_bg, parse_hex_color
        c1 = parse_hex_color(spec.get("bgColor"), (20, 30, 48))
        c2 = parse_hex_color(spec.get("bgColor2"), (36, 59, 85))
        ang = float(spec.get("gradientAngle", 145) or 145)
        wp_im = make_gradient_bg((tw, th), c1, c2, ang)
        checks.append(_chk("渐变背景生成", True, f"生成 {tw}×{th} 渐变壁纸"))

    flt = spec.get("filters") if isinstance(spec.get("filters"), dict) else {}
    bri = max(0.3, min(2.0, float(flt.get("brightness", 1.0) or 1.0)))
    con = max(0.3, min(2.0, float(flt.get("contrast", 1.0) or 1.0)))
    sat = max(0.0, min(2.0, float(flt.get("saturation", 1.0) or 1.0)))
    blur_r = max(0.0, min(16.0, float(flt.get("blur", 0.0) or 0.0)))
    vig = max(0.0, min(0.9, float(flt.get("vignette", 0.0) or 0.0)))
    if abs(bri - 1.0) > 0.02:
        wp_im = ImageEnhance.Brightness(wp_im).enhance(bri)
    if abs(con - 1.0) > 0.02:
        wp_im = ImageEnhance.Contrast(wp_im).enhance(con)
    if abs(sat - 1.0) > 0.02:
        wp_im = ImageEnhance.Color(wp_im).enhance(sat)
    if blur_r > 0.2:
        wp_im = wp_im.filter(ImageFilter.GaussianBlur(radius=blur_r))
    if vig > 0.02:
        ov = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        dv = ImageDraw.Draw(ov)
        steps = 12
        for i in range(steps):
            a = int(round(vig * 170 * ((i + 1) / steps) ** 2))
            pad = int(round((1.0 - (i + 1) / steps) * min(tw, th) * 0.42))
            dv.rectangle([0, 0, tw - 1, th - 1], outline=(0, 0, 0, a), width=max(4, pad // 4 + 4))
        wp_im = Image.alpha_composite(wp_im.convert("RGBA"), ov).convert("RGB")

    cap = str(spec.get("captionText") or "").strip()[:24]
    if cap:
        from diy_engine import _has_cjk, _load_font, parse_hex_color
        rgba_wp = wp_im.convert("RGBA")
        dc = ImageDraw.Draw(rgba_wp)
        fsize = max(10, min(32, int(spec.get("captionSize", 15) or 15)))
        fnt = _load_font(fsize, family="sans", needs_cjk=_has_cjk(cap))
        ccol = parse_hex_color(spec.get("captionColor"), (255, 255, 255))
        cy = max(8, min(th - fsize - 8, int(spec.get("captionY", th - 30) or (th - 30))))
        bb = dc.textbbox((0, 0), cap, font=fnt)
        cx = (tw - (bb[2] - bb[0])) // 2 - bb[0]
        dc.text((cx + 1, cy + 1 - bb[1]), cap, font=fnt, fill=(0, 0, 0, 140))
        dc.text((cx, cy - bb[1]), cap, font=fnt, fill=ccol + (245,))
        wp_im = rgba_wp.convert("RGB")

    req_q = max(55, min(92, int(spec.get("jpgQuality", 86) or 86)))
    jbytes = b""
    used_q = req_q
    for q in [req_q, 78, 70, 62, 54]:
        if q > req_q:
            continue
        jb = io.BytesIO()
        wp_im.save(jb, format="JPEG", quality=q, progressive=False, subsampling=2)
        jbytes = jb.getvalue()
        used_q = q
        if len(jbytes) <= 55000:
            break
    checks.append(_chk("Baseline YUV 4:2:0 转码", True, f"生成 {len(jbytes)//1024}KB JPEG (Q={used_q}, 非渐进式)"))

    pbytes = _clean_rgba_bytes(wp_im, size=(tw, th))
    entries = {
        "preview_main.png": pbytes,
        "preview_main.jpg": jbytes,
        "wallpaper.png": pbytes,
        "wallpaper.jpg": jbytes,
        "1.png": pbytes,
        "1.jpg": jbytes,
        "ic_bg.png": pbytes,
        "WallPaperInfo.txt": json.dumps(wp_info, ensure_ascii=True, indent=2).encode("utf-8"),
    }
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for fn in sorted(entries.keys()):
            zi = zipfile.ZipInfo(fn, date_time=(2026, 12, 12, 12, 0, 0))
            zi.flag_bits = 0
            zi.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(zi, entries[fn])
    zlen = len(buf.getvalue())
    checks.append(_chk("壁纸包封包校验", True, f"预计 ZIP {zlen//1024}KB + 相册直装 JPG {len(jbytes)//1024}KB"))

    if not dry_run:
        write_flat_zip(out_zip, entries)
        os.makedirs(os.path.dirname(out_album_jpg), exist_ok=True)
        with open(out_album_jpg, "wb") as fp:
            fp.write(jbytes)
        _save_thumb_local(wp_im, out_thumb)
    return True, checks, {
        "zipSize": zlen,
        "jpgSize": len(jbytes),
        "resolution": f"{tw}x{th}",
        "files": sorted(entries.keys()),
        "wallPaperInfo": wp_info,
    }


def build_studio_headframe(spec_dict, rk, out_zip, out_thumb, dry_run=False):
    """Build firmware-compliant HeadFrame ZIP (130x130 ic_head_frame.png + 88x88 ic_mc_head_frame.png)."""
    checks = []
    spec = spec_dict if isinstance(spec_dict, dict) else {}
    s = 4
    sz = 130 * s
    canvas = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))

    # Optional vector ring / glow / badge layers
    ring_style = str(spec.get("ringStyle") or "solid").lower()
    if ring_style != "none":
        ring_w = max(2, min(28, int(spec.get("ringWidth", 10) or 10))) * s
        c1 = _parse_hex_rgba(spec.get("primaryColor"), (232, 73, 42), 255)
        c2 = _parse_hex_rgba(spec.get("secondaryColor"), (251, 191, 36), 255)
        glow = max(0, min(12, int(spec.get("glowWidth", 0) or 0))) * s
        pad = max(2 * s, glow + 2 * s)
        if glow > 0:
            gl_im = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
            dg = ImageDraw.Draw(gl_im)
            dg.ellipse([pad, pad, sz - pad - 1, sz - pad - 1], outline=(c1[0], c1[1], c1[2], 180), width=ring_w + glow)
            gl_im = gl_im.filter(ImageFilter.GaussianBlur(radius=max(2, glow // 2)))
            canvas = Image.alpha_composite(canvas, gl_im)
        dr = ImageDraw.Draw(canvas)
        if ring_style == "double":
            dr.ellipse([pad, pad, sz - pad - 1, sz - pad - 1], outline=c1, width=max(s * 2, ring_w // 2))
            in_p = pad + ring_w
            dr.ellipse([in_p, in_p, sz - in_p - 1, sz - in_p - 1], outline=c2, width=max(s, ring_w // 3))
        elif ring_style == "dashed":
            for deg in range(0, 360, 20):
                dr.arc([pad, pad, sz - pad - 1, sz - pad - 1], start=deg, end=deg + 12, fill=(c1 if (deg // 20) % 2 == 0 else c2), width=ring_w)
        else:
            dr.arc([pad, pad, sz - pad - 1, sz - pad - 1], start=-90, end=90, fill=c1, width=ring_w)
            dr.arc([pad, pad, sz - pad - 1, sz - pad - 1], start=90, end=270, fill=c2, width=ring_w)

    # Optional custom overlay transparent frame PNG
    b64 = spec.get("imageBase64") or ""
    if b64:
        try:
            ov = _b64_to_rgba(b64)
            scale = max(0.5, min(1.5, float(spec.get("imageScale", 1.0) or 1.0)))
            rot = max(-180.0, min(180.0, float(spec.get("imageRotation", 0.0) or 0.0)))
            tgt = max(64, int(round(sz * scale)))
            ov = ov.resize((tgt, tgt), Image.Resampling.LANCZOS)
            if abs(rot) > 0.5:
                ov = ov.rotate(-rot, resample=Image.Resampling.BICUBIC, expand=True)
            layer = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
            layer.paste(ov, ((sz - ov.width) // 2, (sz - ov.height) // 2), ov)
            canvas = Image.alpha_composite(canvas, layer)
            checks.append(_chk("自定义透明框图层", True, "已合成透明叠加框"))
        except Exception as e:
            checks.append(_chk("自定义透明框解码", False, str(e)))
            return False, checks, {}

    # Optional corner tag / crown text badge
    badge_txt = str(spec.get("badgeText") or "").strip()[:6]
    if badge_txt:
        from diy_engine import _has_cjk, _load_font, parse_hex_color
        db = ImageDraw.Draw(canvas)
        fnt = _load_font(12 * s, family="sans", needs_cjk=_has_cjk(badge_txt))
        bb = db.textbbox((0, 0), badge_txt, font=fnt)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        bw = tw + 14 * s
        bh = th + 8 * s
        bx = (sz - bw) // 2
        by = sz - bh - 4 * s
        bcol = _parse_hex_rgba(spec.get("badgeBg"), (232, 73, 42), 245)
        tcol = parse_hex_color(spec.get("badgeColor"), (255, 255, 255)) + (255,)
        db.rounded_rectangle([bx, by, bx + bw, by + bh], radius=bh // 2, fill=bcol)
        db.text((bx + (bw - tw) // 2 - bb[0], by + (bh - th) // 2 - bb[1]), badge_txt, font=fnt, fill=tcol)

    out_130 = canvas.resize((130, 130), Image.Resampling.LANCZOS)
    alpha_box = out_130.getchannel("A").getbbox()
    if not alpha_box:
        checks.append(_chk("头像框有效像素", False, "头像框画布全透明，请至少启用圆环或上传 PNG 框图"))
        return False, checks, {}

    checks.append(_chk("头像框透明通道", True, "130×130 + 88×88 纯净 RGBA 透明框体"))
    if not dry_run:
        return _compose_headframe_outputs(out_130, out_zip, out_thumb, checks)

    b1 = _clean_rgba_bytes(out_130, size=(130, 130))
    b2 = _clean_rgba_bytes(out_130, size=(88, 88))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for fn, data in (("ic_head_frame.png", b1), ("ic_mc_head_frame.png", b2)):
            zi = zipfile.ZipInfo(fn, date_time=(2026, 12, 12, 12, 0, 0))
            zi.flag_bits = 0
            zi.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(zi, data)
    checks.append(_chk("固件双尺寸封装", True, f"预计输出 {len(buf.getvalue())//1024}KB (130x130 + 88x88 RGBA)"))
    return True, checks, {"zipSize": len(buf.getvalue()), "files": ["ic_head_frame.png", "ic_mc_head_frame.png"]}
