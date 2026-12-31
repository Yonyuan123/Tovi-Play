#!/usr/bin/env python3
"""
Tovi Theme Store v3.4.0 Unit & Schema Verification Suite
Covers:
  1. validator.validate_dial_conf_schema strict rejections (// comments, bad ModuleName,
     DispPriority > 8, duplicate singletons, LayerNumSum > 5, invalid GIFs)
  2. GIF Dial round-trip: diy_engine.build_layout_dial_package -> validator.validate_and_pack_dial
  3. validator.sanitize_icon_entries (108B blank mask fix, 240x240 ic_ts_bg.png preserved,
     cross-model ic_ts_* padding)
  4. diy_engine widgets: line, polygon, radial_ticks, arc, customSprites (with '-'),
     APP_ENTRY (ic_entry_*.png), and rawMode / rawParams
"""
import base64
import io
import json
import os
import sys
import tempfile
import zipfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "server"))

import validator
import diy_engine


def _make_sample_gif_bytes(frames=4, size=(120, 120)):
    imgs = []
    colors = [(255, 107, 74), (90, 213, 192), (245, 184, 65), (88, 166, 255)]
    for i in range(frames):
        im = Image.new("RGB", size, colors[i % len(colors)])
        imgs.append(im)
    buf = io.BytesIO()
    imgs[0].save(buf, format="GIF", save_all=True, append_images=imgs[1:], duration=150, loop=0)
    return buf.getvalue()


def _make_png_bytes(size=(64, 64), color=(255, 107, 74, 255)):
    buf = io.BytesIO()
    Image.new("RGBA", size, color).save(buf, format="PNG")
    return buf.getvalue()


def test_1_dial_conf_schema_rejections():
    ok, errs, _ = validator.validate_dial_conf_schema('// comment\n{"DialName":"Test","DialType":"DIGITAL","LayerNumSum":1,"ParamList":[]}')
    assert not ok, "Expected // comment to be rejected"

    bad_mod = {
        "DialName": "BadMod",
        "LayerNumSum": 1,
        "ParamList": [
            {"ModuleName": "CustomImage", "Type": "PNG", "DispPriority": 1, "LayerLocate": 1, "ResNamePrefix": "a"}
        ],
    }
    ok, errs, _ = validator.validate_dial_conf_schema(bad_mod, {"a.png"})
    assert not ok, "Expected CustomImage ModuleName to be rejected"

    bad_pri = {
        "DialName": "BadPri",
        "LayerNumSum": 1,
        "ParamList": [
            {"ModuleName": "BG", "Type": "PNG", "DispPriority": 9, "LayerLocate": 1, "ResNamePrefix": "bg"}
        ],
    }
    ok, errs, _ = validator.validate_dial_conf_schema(bad_pri, {"bg.png"})
    assert not ok and any("DispPriority" in e.get("field", "") for e in errs), f"Expected DispPriority=9 error, got {errs}"

    dup_single = {
        "DialName": "DupSingle",
        "LayerNumSum": 1,
        "ParamList": [
            {"ModuleName": "STEP", "Type": "PNG", "DispPriority": 3, "LayerLocate": 1, "ResNamePrefix": "step_"},
            {"ModuleName": "STEP", "Type": "PNG", "DispPriority": 4, "LayerLocate": 1, "ResNamePrefix": "step_"},
        ],
    }
    ok, errs, _ = validator.validate_dial_conf_schema(dup_single, {"step_0.png"})
    assert not ok and any("重复" in e.get("message", "") for e in errs), f"Expected duplicate STEP error, got {errs}"

    bad_layer = {
        "DialName": "BadLayer",
        "LayerNumSum": 6,
        "ParamList": [
            {"ModuleName": "BG", "Type": "PNG", "DispPriority": 0, "LayerLocate": 1, "ResNamePrefix": "bg"}
        ],
    }
    ok, errs, _ = validator.validate_dial_conf_schema(bad_layer, {"bg.png"})
    assert not ok and any("LayerNumSum" in e.get("field", "") for e in errs), f"Expected LayerNumSum=6 error, got {errs}"

    checks = []
    bad_gif_ok, _ = validator._verify_all_gifs({"anim.gif": b"NOT_A_GIF_BYTES"}, checks)
    assert not bad_gif_ok, "Expected invalid GIF bytes to be rejected"

    checks2 = []
    big_gif = _make_sample_gif_bytes(frames=2, size=(520, 520))
    big_ok, _ = validator._verify_all_gifs({"big.gif": big_gif}, checks2)
    assert not big_ok, "Expected >480px GIF to be rejected"
    print("[PASS] test_1_dial_conf_schema_rejections")


def test_2_gif_dial_roundtrip():
    gif_raw = _make_sample_gif_bytes(frames=4, size=(120, 120))
    gif_b64 = "data:image/gif;base64," + base64.b64encode(gif_raw).decode("ascii")
    layout = {
        "bgType": "solid",
        "bgColor": "#0D0E13",
        "widgets": [
            {
                "id": "w_gif",
                "type": "gif",
                "x": 60,
                "y": 40,
                "width": 120,
                "height": 120,
                "gifBase64": gif_b64,
                "period": 120,
                "dispPriority": 2,
                "visible": True,
            },
            {
                "id": "w_time",
                "type": "digital_time",
                "x": 120,
                "y": 195,
                "fontSize": 32,
                "color": "#FFFFFF",
                "visible": True,
            },
        ],
    }
    with tempfile.TemporaryDirectory() as td:
        out_zip = os.path.join(td, "gif_dial.zip")
        out_prev = os.path.join(td, "gif_prev.png")
        info = diy_engine.build_layout_dial_package("GIFTest", "GIFTest", layout, out_zip, out_prev)
        assert os.path.isfile(out_zip) and os.path.getsize(out_zip) > 0

        out_val_zip = os.path.join(td, "val_gif.zip")
        out_val_thumb = os.path.join(td, "val_thumb.png")
        with open(out_zip, "rb") as f:
            raw_zip = f.read()
        ok, checks, meta = validator.validate_and_pack_dial(raw_zip, "989999", out_val_zip, out_val_thumb)
        assert ok, f"GIF dial validation failed: {checks}"

        with zipfile.ZipFile(out_val_zip, "r") as zf:
            names = zf.namelist()
            assert any(n.lower().endswith(".gif") for n in names), f"Missing .gif in ZIP: {names}"
            dc = json.loads(zf.read("DialConf.txt").decode("utf-8"))
            assert dc.get("IsHaveDynamic") == 1, f"Expected IsHaveDynamic=1, got {dc}"
            gif_mods = [p for p in dc.get("ParamList", []) if str(p.get("Type") or "").upper() == "GIF"]
            assert len(gif_mods) >= 1, "Expected at least one GIF module in ParamList"
    print("[PASS] test_2_gif_dial_roundtrip")


def test_3_sanitize_icon_entries():
    blank_mask = _make_png_bytes((86, 86), (0, 0, 0, 0))
    bg_240 = _make_png_bytes((240, 240), (16, 20, 32, 255))
    sample_ic = _make_png_bytes((86, 86), (255, 107, 74, 255))
    entries = {
        "IconInfo.txt": b'{"IconName":"TestIcon"}',
        "ic_ts_bg.png": bg_240,
        "ic_ts_cover.png": blank_mask,
        "ic_ts_black_cover.png": blank_mask,
        "ic_ts_forbid.png": blank_mask,
        "icts_chat.png": sample_ic,
        "preview_main.png": bg_240,
    }
    hardened, notes = validator.sanitize_icon_entries(entries)
    assert "IconInfo.txt" in hardened, "IconInfo.txt must be preserved"
    assert "ic_ts_chat.png" in hardened, "icts_chat.png typo must be normalized"
    assert "icts_chat.png" not in hardened

    with Image.open(io.BytesIO(hardened["ic_ts_bg.png"])) as im_bg:
        assert im_bg.size == (240, 240), f"ic_ts_bg.png size crushed to {im_bg.size}"

    for mk in ("ic_ts_cover.png", "ic_ts_black_cover.png", "ic_ts_forbid.png"):
        assert mk in hardened, f"Missing mask {mk}"
        assert validator._is_valid_nonempty_mask(hardened[mk]), f"Mask {mk} still degenerate!"

    for req in ("ic_ts_calendar.png", "ic_ts_contact.png", "ic_ts_sport.png", "ic_ts_stickerCam.png"):
        assert req in hardened, f"Missing padded cross-model icon {req}"
    print(f"[PASS] test_3_sanitize_icon_entries (total entries={len(hardened)})")


def test_4_diy_engine_widgets_and_raw_mode():
    sprite_b64 = "data:image/png;base64," + base64.b64encode(_make_png_bytes((32, 32), (90, 213, 192, 255))).decode("ascii")
    layout = {
        "bgType": "gradient",
        "bgColor": "#0D1B2A",
        "bgColor2": "#1B263B",
        "gradientAngle": 135,
        "customSprites": {
            "my-badge-1": sprite_b64,
        },
        "rawParams": [
            {
                "ModuleName": "OTHER",
                "Type": "PNG",
                "DispPriority": 5,
                "LayerLocate": 2,
                "DispMode": 1,
                "ResNamePrefix": "my-badge-1",
                "XCoordinate": 180,
                "YCoordinate": 16,
            }
        ],
        "widgets": [
            {"id": "w_line", "type": "line", "x": 20, "y": 20, "x2": 220, "y2": 20, "color": "#5AD5C0", "strokeWidth": 3, "visible": True},
            {"id": "w_poly", "type": "polygon", "x": 120, "y": 120, "radius": 40, "sides": 6, "color": "#F5B841", "filled": False, "strokeWidth": 2, "visible": True},
            {"id": "w_ticks", "type": "radial_ticks", "x": 120, "y": 120, "radius": 108, "count": 12, "tickLength": 8, "color": "#FFFFFF", "visible": True},
            {"id": "w_arc", "type": "arc", "x": 120, "y": 120, "radius": 92, "startAngle": -90, "endAngle": 90, "color": "#FF6B4A", "strokeWidth": 4, "visible": True},
            {"id": "w_time", "type": "digital_time", "x": 120, "y": 100, "fontSize": 36, "color": "#FFFFFF", "visible": True},
            {"id": "w_app", "type": "shortcut", "x": 60, "y": 195, "app": "alarm", "label": "闹钟", "visible": True},
        ],
    }
    with tempfile.TemporaryDirectory() as td:
        out_zip = os.path.join(td, "widgets_dial.zip")
        out_prev = os.path.join(td, "widgets_prev.png")
        diy_engine.build_layout_dial_package("WidgetTest", "WidgetTest", layout, out_zip, out_prev)
        with zipfile.ZipFile(out_zip, "r") as zf:
            names = set(zf.namelist())
            assert "my-badge-1.png" in names, f"Hyphenated customSprite missing: {names}"
            assert any(n.startswith("ic_entry_") and n.endswith(".png") for n in names), f"Dedicated ic_entry_*.png missing: {names}"
            dc = json.loads(zf.read("DialConf.txt").decode("utf-8"))
            ok, errs, _ = validator.validate_dial_conf_schema(dc, names)
            assert ok, f"Compiled widget dial failed schema validation: {errs}"
            app_mods = [p for p in dc["ParamList"] if p.get("ModuleName") == "APP_ENTRY"]
            assert len(app_mods) == 1 and app_mods[0].get("PackageName") == "com.xtc.alarmclock", f"Unexpected APP_ENTRY: {app_mods}"

        raw_layout = {
            "rawMode": True,
            "customSprites": {
                "raw-bg": "data:image/png;base64," + base64.b64encode(_make_png_bytes((240, 240), (15, 20, 30, 255))).decode("ascii"),
            },
            "rawDialConf": {
                "DialName": "RawModeTest",
                "LayerNumSum": 1,
                "ParamList": [
                    {"ModuleName": "BG", "Type": "PNG", "DispPriority": 0, "LayerLocate": 1, "DispMode": 1, "ResNamePrefix": "raw-bg", "XCoordinate": 0, "YCoordinate": 0}
                ],
            },
        }
        raw_zip = os.path.join(td, "raw_dial.zip")
        raw_prev = os.path.join(td, "raw_prev.png")
        diy_engine.build_layout_dial_package("RawModeTest", "RawModeTest", raw_layout, raw_zip, raw_prev)
        with zipfile.ZipFile(raw_zip, "r") as zf2:
            rnames = set(zf2.namelist())
            assert "raw-bg.png" in rnames
            rdc = json.loads(zf2.read("DialConf.txt").decode("utf-8"))
            ok2, errs2, _ = validator.validate_dial_conf_schema(rdc, rnames)
            assert ok2, f"Raw mode dial failed schema validation: {errs2}"
    print("[PASS] test_4_diy_engine_widgets_and_raw_mode")


if __name__ == "__main__":
    test_1_dial_conf_schema_rejections()
    test_2_gif_dial_roundtrip()
    test_3_sanitize_icon_entries()
    test_4_diy_engine_widgets_and_raw_mode()
    print("ALL v3.4.0 TESTS PASSED!")
