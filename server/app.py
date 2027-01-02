#!/usr/bin/env python3
"""
Tovi Theme Store Backend Service (aiohttp)
Listens on 127.0.0.1:8852, proxied by Nginx at https://tovi.xfane.com:8452.
"""
import asyncio
import base64
from datetime import datetime, timedelta, timezone
import hashlib
import io
import json
import os
import re
import secrets
import shutil
import threading
import time
import traceback
import uuid
import zipfile
from aiohttp import web
from PIL import Image, ImageDraw, ImageFont, ImageOps
import qrcode

import account_sanctions
import admin_routes
import admin_store
import ai_assistant
import beta_channel
import cos_sync
from cos_sync import cos_enabled, upload_file_to_cos
import credit_engine
import dial_scaler
from diy_engine import build_dial_package, gen_short_code, write_flat_zip
import ephemeral_files
import feedback_store
import icon_compat
import i18n_service
import legal_docs
import qq_bot
import relay_health
import report_store
import rpk_engine
import rpk_routes
import sandbox_routes
import safety_engine
import link_inspector
import pm_routes
import pm_store
from seed_assets import render_font_specimen_thumb, subset_ttf_for_watch
from sfon_compiler import MAX_HAN_SFON_BYTES, compile_font_pair, compile_han_sfon_bounded, compile_ttf_to_sfon, gb2312_codepoints, verify_sfon
import validator
import vision_safety
import watch_store

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STORAGE_DIR = os.environ.get("TOVI_STORAGE_DIR", os.path.join(os.path.dirname(BASE_DIR), "storage"))
PUBLIC_BASE = os.environ.get("TOVI_PUBLIC_BASE", "https://play.tovistudio.top").rstrip("/")
WATCH_RELAY_BASE = os.environ.get("TOVI_WATCH_RELAY_BASE", "https://static.tovistudio.top:8445").rstrip("/")
SH_HTTP_DL_BASE = os.environ.get("TOVI_SH_HTTP_DL_BASE", "").rstrip("/")
STATIC_CDN_BASE = os.environ.get("TOVI_STATIC_CDN_BASE", "").rstrip("/")
MEDIA_CDN_BASE = os.environ.get("TOVI_MEDIA_CDN_BASE", "").rstrip("/")
API_RELAY_BASE = (
    os.environ.get("TOVI_API_RELAY_BASE", "").strip().rstrip("/")
    or (STATIC_CDN_BASE[:-len("/play-assets")] + "/play-api" if STATIC_CDN_BASE.endswith("/play-assets") else "")
)
DL_BASE = os.environ.get("TOVI_DL_BASE", "https://tovi-1464017249.cos.ap-shanghai.myqcloud.com/z").rstrip("/")
COS_PUBLIC_BASE = DL_BASE[:-2] if DL_BASE.endswith("/z") else DL_BASE
WEB_DIR = os.path.join(BASE_DIR, "web")

CATALOG_PATH = os.path.join(STORAGE_DIR, "catalog.json")
DIY_INDEX_PATH = os.path.join(STORAGE_DIR, "diy_index.json")
DIAG_LOG_PATH = os.path.join(STORAGE_DIR, "diag.log")
RPK_DIR = os.path.join(STORAGE_DIR, "rpk")
STORE_VERSION = "5.8.7"
STORE_VERSION_CODE = 587
STORE_FORCE_UPDATE = (os.environ.get("TOVI_FORCE_UPDATE", "1") == "1")
STORE_CHANGELOG = (
    "1. 【双管齐下彻底救活手表极速下载】新增上海边缘 80 端口免跳转极速直连下载通道（25ms 国内低延迟，实测 400KB 资源 0.67 秒下完）+ 香港 443 纯净无参短链秒切兜底，同时将手表超时放宽至 90-180 秒，彻底终结 28 秒提前超时冤杀；\n"
    "2. 【独立微信/B站风全屏私信工作台 + 手表端私信重写】官网抽离独立「私信」顶级页面（零原生 Emoji、全高清 Noto PNG 富文本输入、零浏览器原生控件、5 分钟时间胶囊、右键/悬停菜单、右侧详情抽屉、输入 @ 弹成员）；手表端彻底重写并复用评论区原生输入器（100 枚高清表情），修复发送报服务器繁忙 Bug；\n"
    "3. 【全端上线 B站/抖音式创作者模糊搜索】官网搜索框实时联想 + 搜索页「综合/创作者/应用/主题」大卡片展示（头像框/认证徽章/粉丝/代表作/直接关注与私信），手表首页搜索同步置顶展示相似创作者！"
)
RPK_COS_URL = f"{COS_PUBLIC_BASE}/rpk/tovi_play_5.8.7.rpk"

# Targeted beta rollout (aligned with v5.8.7 stable global rollout)
BETA_VERSION = os.environ.get("TOVI_BETA_VERSION", "5.8.7").strip()
BETA_VERSION_CODE = int(os.environ.get("TOVI_BETA_VERSION_CODE", "587") or 587)
BETA_TARGET_TOKENS = {
    watch_store.normalize_token(t)
    for t in os.environ.get("TOVI_BETA_TARGETS", "FB36QNQD").split(",")
    if watch_store.normalize_token(t)
}
BETA_RPK_FILENAME = os.environ.get("TOVI_BETA_RPK_FILE", "tovi_play_5.8.6.rpk").strip()


def _resolve_latest_rpk_path():
    """Always resolve exact STORE_VERSION binary first so stale latest.rpk can never cause infinite update loops."""
    ver_p = os.path.join(RPK_DIR, f"tovi_play_{STORE_VERSION}.rpk")
    if os.path.isfile(ver_p):
        return ver_p
    for cand in (os.path.join(RPK_DIR, "latest.rpk"), os.path.join(RPK_DIR, "tovi_play_latest.rpk")):
        if os.path.isfile(cand):
            return cand
    return ver_p
BETA_CHANGELOG = STORE_CHANGELOG


def _release_meta_fields(ver_name, size_bytes, force_beta=False):
    v = str(ver_name or "").strip()
    vl = v.lower()
    is_beta = bool(force_beta or ("beta" in vl) or ("alpha" in vl) or ("rc" in vl) or ("test" in vl))
    sz = max(0, int(size_bytes or 0))
    if sz >= 1048576:
        sz_lbl = f"{sz / 1048576:.2f} MB"
    elif sz > 0:
        sz_lbl = f"{max(1, round(sz / 1024))} KB"
    else:
        sz_lbl = "未知大小"
    return {
        "isBeta": is_beta,
        "releaseChannel": "beta" if is_beta else "stable",
        "releaseChannelLabel": "测试版" if is_beta else "正式版",
        "sizeBytes": sz,
        "sizeLabel": sz_lbl,
    }

_APP_LOCK = threading.RLock()

COMPAT_GUIDE_DATA = {
    "version": 382,
    "updatedAt": "2026-12-15",
    "summary": "基于实机固件逆向(05_USR_IMG.bin / I31 3.9.7 / i23 PAC / ND06A / 官方个性主题 3.1.5)与真机遥测整理的跨机型兼容清单。",
    "models": [
        {
            "model": "ND02 / ND02-SN",
            "firmware": "3.0.9 ~ 3.3.4",
            "dial": True,
            "gifDial": True,
            "icon": "safe",
            "font": True,
            "headframe": True,
            "wallpaper": True,
            "themeBuiltIn": True,
            "themeCombo": True,
            "album": True,
            "notes": "主战兼容机型，支持全套下载接口(type=8/9/10/13/15/19)与一键组合套装；图标包已验证安全。",
        },
        {
            "model": "ND06A / ND10 / ND10-C",
            "firmware": "2.5.0 ~ 2.6.1 (320×360)",
            "dial": True,
            "gifDial": True,
            "icon": "warn",
            "font": True,
            "headframe": True,
            "wallpaper": True,
            "themeBuiltIn": True,
            "themeCombo": True,
            "album": True,
            "notes": "大屏 320×360 已对齐官方 @MEDIA(width:320) 适配，支持表盘/GIF/字体/头像框/壁纸/套装；应用图标包前请确认已过遮罩护盾校验。",
        },
        {
            "model": "ND06D",
            "firmware": "ThemeStore 3.1.5",
            "dial": True,
            "gifDial": True,
            "icon": "warn",
            "font": True,
            "headframe": True,
            "wallpaper": True,
            "themeBuiltIn": True,
            "themeCombo": True,
            "album": True,
            "notes": "支持可下载主题包(resType=14 storeThemeList)；注意同类主题资源配额上限为 2 个。",
        },
        {
            "model": "I31 / I31-Z",
            "firmware": "3.5.5 ~ 3.9.7",
            "dial": True,
            "gifDial": True,
            "icon": "warn",
            "font": False,
            "headframe": True,
            "wallpaper": True,
            "themeBuiltIn": False,
            "themeCombo": False,
            "album": True,
            "notes": "实机固件不支持 font(19)（返回 202），无 addThemeListener 与内置 watchThemeList；壁纸通过相册直装生效；非 ND02 图标包存在点按重启风险。",
        },
        {
            "model": "I23 / I23-D",
            "firmware": "UWS6131E V5.9.3",
            "dial": False,
            "gifDial": False,
            "icon": False,
            "font": False,
            "headframe": False,
            "wallpaper": False,
            "themeBuiltIn": True,
            "themeCombo": False,
            "album": True,
            "notes": "固件无 downloadThemeRes 接口，仅支持系统内置主题(setTheme)及「相册直装」JPG 表盘/壁纸。",
        },
    ],
    "guides": [
        {
            "title": "1. 非 ND02 机型图标包安全提醒",
            "body": "部分非 ND02 机型桌面点击图标时强制校验 ic_ts_cover / ic_ts_black_cover / ic_ts_forbid 与 ic_ts_bg(240x240) 及全套 ic_ts_* 贴图。Tovi 已全量重洗线上图标包，但非 ND02 机型应用图标包仍会弹出风险确认，请谨慎使用。",
        },
        {
            "title": "2. GIF 动态表盘固件硬性规范",
            "body": "GIF 表盘必须满足 DialConf.txt 中 IsHaveDynamic=1、ChangeTimerPeriod(50~5000ms)、ModuleName 仅限 BG 或 OTHER、Type=\"GIF\" 及合法 GIF_FinalRect；单 GIF <=600KB、<=40 帧、标准 240x240（实验性大屏画布上限 <=480x480）、整包 <=1.5MB，防止手表内存 OOM 黑屏。",
        },
        {
            "title": "3. 常见错误码与相册直装方案",
            "body": "返回 code=202(Invalid parameter) 代表当前手表固件明确不支持该 resType（例如 I31 下载字体）；聊天气泡(resType=7) 因固件无 ic_bubble* 处理器已全面下线。I23 等老机型请在表盘/壁纸详情页使用「相册直装」。",
        },
        {
            "title": "4. 连续安装多套主题后点开闪退/重启防治",
            "body": "单套组合含全量字体约 3.5MB，连续安装 2 套极易耗尽小分区手表剩余闪存，并引发系统/三方商店打开 getTheme() 时闪退重启。v3.4.0 已升级 1.5MB+2.2x 强空间防线与图标蒙版清洗；若已触发，请先进入「清理」删除 1 个旧资源。",
        },
    ],
}

SAFE_NAME_RE = re.compile(r"^[A-Za-z0-9._-]+$")
ALLOWED_CATS = {"dial", "icon", "font", "headframe", "wallpaper", "personal_bg", "bubble", "diy", "comm", "comments", "cfeedback", "pbg", "avatars"}
CN_TZ = timezone(timedelta(hours=8))


def _fmt_cn_ts(ts):
    try:
        return datetime.fromtimestamp(int(ts), CN_TZ).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return datetime.now(CN_TZ).strftime("%Y-%m-%d %H:%M")

CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, X-Watch-Token, X-Watch-Device, X-Watch-Screen, X-Web-Session, X-Admin-Token, X-Admin-Session, X-Tovi-Client, X-Ephemeral-Auth-Code, X-Tovi-AI-Ticket, X-Tovi-Lang, X-Tovi-Raw",
}


_AVATAR_LEAK_RE = re.compile(r'https?://[^"\\\s]*?avatars/(U_[A-Za-z0-9]+|[A-Za-z0-9]{8})_\d+\.png[^"\\\s]*')


@web.middleware
async def privacy_scrub_middleware(request, handler):
    resp = await handler(request)
    try:
        if (request.path.startswith("/api/") and isinstance(resp, web.Response)
                and resp.content_type == "application/json" and resp.body):
            txt = resp.body.decode("utf-8")
            if "avatars/" in txt:
                def _sub(m):
                    raw_id = m.group(1).upper()
                    pid = raw_id if raw_id.startswith("U_") else watch_store.public_id_for_token(STORAGE_DIR, raw_id)
                    return _watch_avatar_url(pid)
                new = _AVATAR_LEAK_RE.sub(_sub, txt)
                if new != txt:
                    resp.body = new.encode("utf-8")
    except Exception:
        traceback.print_exc()
    return resp


_I18N_SKIP_PREFIXES = (
    "/api/v1/i18n/",
    "/api/admin/v1/i18n/",
    "/api/internal/",
    "/api/v1/ai/chat/stream",
    "/api/diag",
    "/api/v1/qqbot/",
)


@web.middleware
async def i18n_response_middleware(request, handler):
    resp = await handler(request)
    try:
        if request.method == "OPTIONS" or not request.path.startswith("/api/"):
            return resp
        if request.headers.get("X-Tovi-Raw") == "1":
            return resp
        raw_lang = request.headers.get("X-Tovi-Lang") or request.query.get("lang") or ""
        if not raw_lang:
            return resp
        lang = i18n_service.normalize_lang(raw_lang)
        if lang == "zh-CN":
            return resp
        for pfx in _I18N_SKIP_PREFIXES:
            if request.path.startswith(pfx):
                return resp
        if not isinstance(resp, web.Response) or resp.content_type != "application/json" or not resp.body:
            return resp
        if len(resp.body) > 512 * 1024:
            return resp
        payload = json.loads(resp.body.decode("utf-8"))
        translated, changed = await i18n_service.translate_json_payload(STORAGE_DIR, lang, payload, budget_sec=2.2)
        if changed:
            resp.body = json.dumps(translated, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            resp.headers["X-Tovi-Translated"] = lang
            existing_vary = resp.headers.get("Vary", "")
            if "X-Tovi-Lang" not in existing_vary:
                resp.headers["Vary"] = f"{existing_vary}, X-Tovi-Lang".strip(", ")
    except Exception:
        pass
    return resp


@web.middleware
async def cors_middleware(request, handler):
    if request.method == "OPTIONS":
        return web.Response(status=204, headers=CORS_HEADERS)
    try:
        resp = await handler(request)
    except web.HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        if request.path.startswith("/api/"):
            return web.json_response(
                {"ok": False, "error": f"服务器内部错误: {e}"},
                status=500,
                headers=CORS_HEADERS,
            )
        raise
    for hk, hv in CORS_HEADERS.items():
        resp.headers.setdefault(hk, hv)
    return resp


def read_json(path, default):
    with _APP_LOCK:
        if not os.path.exists(path):
            return default
        try:
            with open(path, "r", encoding="utf-8") as fp:
                return json.load(fp)
        except Exception:
            return default


def write_json(path, obj):
    with _APP_LOCK:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = f"{path}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
        with open(tmp, "wb") as fp:
            fp.write(json.dumps(obj, ensure_ascii=False, indent=2).encode("utf-8", errors="replace"))
        os.replace(tmp, path)


def _resolve_official_ts(x, catalog_ts):
    if x.get("createdAt"):
        return int(x["createdAt"])
    cat = str(x.get("category") or "").strip()
    rk = str(x.get("resKey") or "").strip()
    if cat and rk and not x.get("isCombo"):
        zp = os.path.join(STORAGE_DIR, "z", cat, f"{rk}.zip")
        if os.path.exists(zp):
            try:
                return int(os.path.getmtime(zp))
            except Exception:
                pass
    return int(catalog_ts)


def load_catalog_items():
    data = read_json(CATALOG_PATH, {"items": []})
    cat_ts = data.get("updatedAt")
    if not cat_ts and os.path.exists(CATALOG_PATH):
        try:
            cat_ts = int(os.path.getmtime(CATALOG_PATH))
        except Exception:
            cat_ts = 0
    if not cat_ts:
        cat_ts = int(time.time())
    items = data.get("items", [])
    out = []
    for x in items:
        if isinstance(x, dict) and not x.get("createdAt"):
            x = dict(x)
            x["createdAt"] = _resolve_official_ts(x, cat_ts)
        out.append(x)
    return out


def load_diy_state():
    with _APP_LOCK:
        data = read_json(DIY_INDEX_PATH, {"nextResKey": 980001, "items": []})
        items = [x for x in data.get("items", []) if str(x.get("resKey", "")).isdigit()]
        nxt = int(data.get("nextResKey") or 980001)
        max_existing = max([int(x["resKey"]) for x in items], default=980000)
        nxt = max(nxt, max_existing + 1, 980001)
        return items, nxt


def reserve_diy_slot():
    """Atomically reserve next DIY resKey and unique 6-char short code BEFORE compilation."""
    with _APP_LOCK:
        items, nxt = load_diy_state()
        existing_codes = {str(x.get("id") or "").upper() for x in items}
        code = gen_short_code(6)
        while code in existing_codes:
            code = gen_short_code(6)
        res_key = str(nxt)
        save_diy_state(items, nxt + 1)
        return res_key, code


def load_diy_index():
    return load_diy_state()[0]


def save_diy_state(items, next_res_key):
    with _APP_LOCK:
        write_json(DIY_INDEX_PATH, {"nextResKey": int(next_res_key), "items": list(items)[:2000]})


def build_album_img_pair(x):
    explicit = str(x.get("albumImgUrl") or "").strip()
    if explicit.startswith(("http://", "https://")):
        return resolve_url_pair(explicit)
    try:
        rt = int(x.get("resType") or 0)
    except Exception:
        rt = 0
    if not x.get("isCombo") and rt in (9, 15):
        cat = x.get("category") or ("wallpaper" if rt == 15 else "dial")
        return resolve_url_pair(f"{PUBLIC_BASE}/img/{cat}/{x['resKey']}.jpg")
    return "", ""


def build_album_img_url(x):
    return build_album_img_pair(x)[0]


LEGACY_PUBLIC_PREFIXES = (
    "https://tovi-1464017249.cos.ap-shanghai.myqcloud.com/",
    "http://tovi-1464017249.cos.ap-shanghai.myqcloud.com/",
)


def resolve_url_pair(u):
    s = str(u or "").strip()
    if not s:
        return "", ""
    for legacy_prefix in ("https://tovi.s3.bitiful.net/", "http://tovi.s3.bitiful.net/"):
        if s.startswith(legacy_prefix):
            s = f"{COS_PUBLIC_BASE}/{s[len(legacy_prefix):]}"
            break
    for prefix in ("http://127.0.0.1/tovi-z/", "https://tovi.xfane.com:8452/z/", "https://play.tovistudio.top/z/"):
        if s.startswith(prefix):
            s = f"{DL_BASE}/{s[len(prefix):]}"
            break
    # Watch-safe canonical URLs (verified on real ND02 firmware 3.3.4 logs):
    # 1. If Bitiful S3 public-read rules are active (4.5+ MB/s CN multi-line CDN, port 443 RSA TLS1.2),
    #    serve direct query-free Bitiful S3 URL as primary.
    # 2. Preview images (/p/, /img/) are fetched by JS/image loader which supports Shanghai :8445 BGP (32ms).
    # 3. Native C++ downloaders (downloadThemeRes for /z/, installApp for /rpk/) REJECT non-443 ports
    #    (:8452/:8445 -> 0 hits, st=0 after 16s), while standard port 443 succeeds directly (dial_601 in 2s).
    #    Always serve port-443 Dual-Cert HK origin as PRIMARY for /z/ & /rpk/, with Bitiful S3 port-443
    #    Presigned V2 (East China 4.5MB/s, TLS 1.2 RSA-2048, <=160B) as fast fallback!
    s_key = cos_sync.extract_storage_key(s)
    if s_key and s_key.startswith(("z/", "rpk/", "p/", "img/")):
        hk_u = f"{PUBLIC_BASE}/{s_key}"
        relay_u = f"{WATCH_RELAY_BASE}/{s_key}" if WATCH_RELAY_BASE else hk_u
        if cos_sync.s3_enabled() and cos_sync.is_s3_public_ready_nonblocking():
            s3_pub = cos_sync.s3_public_url_for_key(s_key)
            if s3_pub:
                return s3_pub, hk_u
        if s_key.startswith(("p/", "img/")):
            return relay_u, (hk_u if hk_u != relay_u else "")
        if s_key.startswith("z/"):
            # Dual-path fast watch download:
            # Primary: Shanghai domestic port-80 zero-TLS SSD-cached relay (25ms RTT, ~0.67s for 400KB)
            # Fallback: HK standard port-443 clean query-free Dual-Cert origin (auto-switched on HTTP-80 block)
            if SH_HTTP_DL_BASE and SH_HTTP_DL_BASE.startswith("http"):
                sh_u = f"{SH_HTTP_DL_BASE}/tovi-z/{s_key[2:]}"
                return sh_u, hk_u
            return hk_u, ""
        if s_key.startswith("rpk/"):
            if SH_HTTP_DL_BASE and SH_HTTP_DL_BASE.startswith("http"):
                sh_r = f"{SH_HTTP_DL_BASE}/tovi-rpk/{s_key[4:]}"
                return hk_u, sh_r
            return hk_u, ""
    p, fb = cos_sync.build_dual_urls(s)
    return (p or s), fb


def _to_watch_thumb_url(preview_url):
    """Map canonical /p/{cat}/{filename} preview URL to tiny 72x72 cached /p/thumb/{cat}/{filename} via Dual-Cert Primary."""
    s = str(preview_url or "").strip()
    if not s:
        return ""
    no_qs = s.split("?", 1)[0]
    m = re.search(r"/p/([a-z0-9_]+)/([A-Za-z0-9_.-]+\.(?:png|jpg|jpeg|webp))$", no_qs, re.I)
    if not m:
        return s
    cat = m.group(1).lower()
    fn = m.group(2)
    if cat == "thumb":
        return s
    return f"{PUBLIC_BASE}/p/thumb/{cat}/{fn}"


def normalize_public_url(u):
    return resolve_url_pair(u)[0]


def _current_rpk_cos_pair():
    return resolve_url_pair(RPK_COS_URL)


def _current_rpk_cos_url():
    return _current_rpk_cos_pair()[0]


def _present_profile(prof):
    if not isinstance(prof, dict):
        return prof
    out = dict(prof)
    for k in ("avatarUrl", "coverUrl", "headframeUrl"):
        if out.get(k):
            p, fb = resolve_url_pair(out[k])
            out[k] = p
            out[k + "Fallback"] = fb
    if out.get("webBgMode") == "image" and out.get("webBgValue"):
        wp, wfb = resolve_url_pair(out["webBgValue"])
        out["webBgValue"] = wp
        out["webBgValueFallback"] = wfb
    return out


def normalize_res_url(u):
    return resolve_url_pair(u)[0]


def _resolve_work_author(x, publisher=""):
    own_tok = watch_store.normalize_token(x.get("ownerToken"))
    raw = str(x.get("workAuthor") or x.get("author") or "").strip()[:24]
    if raw and raw != own_tok:
        return raw
    return str(publisher or "Tovi 创作者")


def _resolve_author_meta(x, watches_map=None):
    raw_owner = str(x.get("ownerToken") or "").strip().upper()
    if raw_owner.startswith("ADM_"):
        adm_rec = admin_store.get_admin_by_studio_id(STORAGE_DIR, raw_owner)
        publisher = (adm_rec.get("displayName") if adm_rec else "") or "Tovi管理员"
        avatar, avatar_fb = resolve_url_pair(str((adm_rec.get("avatarUrl") if adm_rec else "") or f"{PUBLIC_BASE}/assets/logo_128.png"))
        author_raw = raw_owner
        author_pub = raw_owner
        author_badge = watch_store.get_badge_info(STORAGE_DIR, raw_owner) or {
            "tier": 1, "code": "official_l1", "label": "官方管理员", "shortLabel": "官方",
            "desc": "Tovi Play 官方管理员", "color": "#F59E0B", "bg": "#FEF3C7", "icon": "badge_official", "verified": True,
        }
        created_ts = int(x.get("createdAt") or int(time.time()))
        return publisher, avatar, avatar_fb, created_ts, _fmt_cn_ts(created_ts), author_pub, author_badge
    is_user = bool(x.get("isCommunity") or x.get("category") == "diy" or x.get("ownerToken"))
    own_tok = watch_store.normalize_token(x.get("ownerToken"))
    if is_user:
        wmap = watches_map if watches_map is not None else watch_store.load_watches_map(STORAGE_DIR)
        rec = wmap.get(own_tok) if own_tok else None
        prof = watch_store._public_profile_view(rec) if rec else {}
        pub_nick = str(prof.get("nickname") or "").strip()
        if pub_nick and pub_nick != own_tok:
            publisher = pub_nick
        else:
            raw_auth = str(x.get("author") or "").strip()
            publisher = raw_auth if (raw_auth and raw_auth != own_tok and not x.get("customAuthor")) else "Tovi 创作者"
        avatar, avatar_fb = resolve_url_pair(str(prof.get("avatarUrl") or x.get("authorAvatar") or ""))
        author_raw = own_tok
    else:
        publisher = str(x.get("author") or "Tovi工作室")
        avatar, avatar_fb = f"{PUBLIC_BASE}/assets/logo_128.png", ""
        author_raw = "OFFICIAL"
    author_pub = watch_store.public_id_for_token(STORAGE_DIR, author_raw) or "OFFICIAL"
    author_badge = watch_store.get_badge_info(STORAGE_DIR, author_raw)
    created_ts = int(x.get("createdAt") or int(time.time()))
    created_txt = _fmt_cn_ts(created_ts)
    return publisher, avatar, avatar_fb, created_ts, created_txt, author_pub, author_badge


def _avatar_cache_ver(author_ref):
    raw = str(author_ref or "").strip().upper()
    if not raw or raw in ("OFFICIAL", "SAFETY_BOT"):
        return 0
    cache_dir = os.path.join(STORAGE_DIR, "_avatar_cache")
    resolved = watch_store.resolve_author_ref(STORAGE_DIR, raw) or raw
    for cand in (resolved, raw):
        p = os.path.join(cache_dir, f"{cand}.png")
        if os.path.isfile(p):
            try:
                return int(os.path.getmtime(p))
            except Exception:
                return 1
    return 0


def _watch_avatar_url(author_ref):
    raw = str(author_ref or "").strip().upper()
    if raw in ("OFFICIAL", "SAFETY_BOT") or raw.startswith("ADM_"):
        aid = raw
    elif raw.startswith("U_") and len(raw) >= 6:
        aid = raw
    else:
        aid = watch_store.public_id_for_token(STORAGE_DIR, raw) or "OFFICIAL"
    ver = _avatar_cache_ver(aid)
    qs = f"?v={ver}" if ver > 0 else ""
    media_base = MEDIA_CDN_BASE or PUBLIC_BASE
    return f"{media_base}/api/v1/avatar/{aid}.png{qs}"


def _enrich_self_watch(w):
    if not isinstance(w, dict) or not w.get("token"):
        return w
    tok = w["token"]
    out = dict(w)
    out["bindCode"] = f"{tok[:4]}-{tok[4:]}" if len(tok) == 8 else tok
    out["publicId"] = watch_store.public_id_for_token(STORAGE_DIR, tok)
    out["badge"] = watch_store.get_badge_info(STORAGE_DIR, tok)
    out["muteStatus"] = safety_engine.get_mute_status(STORAGE_DIR, tok)
    out["uploadBan"] = account_sanctions.check_upload_banned(STORAGE_DIR, watch_token=tok, device_id=str(w.get("deviceId") or ""))
    return out


def _suspension_block_response(sus: dict):
    return web.json_response(
        {
            "ok": False,
            "accountSuspended": True,
            "suspension": sus,
            "error": f"您的账号已被暂停访问（{sus.get('expiresAtText') or '永久'}）：{sus.get('reason') or '违反社区规范'}",
        },
        status=403,
    )


def _upload_ban_block_response(ub: dict):
    return web.json_response(
        {
            "ok": False,
            "uploadBanned": True,
            "uploadBan": ub,
            "error": f"您的上传接口已被限制（{ub.get('expiresAtText') or '永久'}）：{ub.get('reason') or '违规上传'}",
        },
        status=403,
    )


async def _enforce_safety(tok, scene, text, item_id="", item_name=""):
    if not tok or not str(text or "").strip():
        return None
    # Official / Tier-1 & Tier-2 core accounts editing their own profile bio/nick still pass local redline check without AI impersonation false positives
    if scene == "profile":
        try:
            bdg = watch_store.get_badge_info(STORAGE_DIR, tok)
            if isinstance(bdg, dict) and int(bdg.get("tier") or 0) in (1, 2):
                safe_l, _ = safety_engine._local_fallback_verdict(text)
                if safe_l:
                    return None
        except Exception:
            pass
    res = await safety_engine.check_and_enforce(
        STORAGE_DIR,
        tok,
        scene,
        text,
        item_id=item_id,
        item_name=item_name,
        notify_cb=watch_store.push_notification,
    )
    if res.get("allowed"):
        return None
    return web.json_response({
        "ok": False,
        "error": res.get("error") or "内容未通过安全审查",
        "blocked": True,
        "muted": bool(res.get("muted")),
        "muteUntil": int(res.get("muteUntil") or 0),
        "muteHours": int(res.get("muteHours") or 0),
        "violationCount": int(res.get("violationCount") or 0),
    }, status=int(res.get("status") or 400))


def _resolve_target_screen(request, model=""):
    raw_hdr = (request.headers.get("X-Watch-Screen") or request.query.get("screen") or "").strip()
    parsed = dial_scaler.parse_resolution(raw_hdr)
    if parsed:
        return parsed
    sw = request.query.get("sw")
    sh = request.query.get("sh")
    if sw and sh:
        parsed = dial_scaler.parse_resolution(f"{sw}x{sh}")
        if parsed:
            return parsed
    mdl = str(model or request.query.get("model") or "").strip().upper()
    if mdl in dial_scaler.MODEL_DEFAULT_SCREEN:
        return dial_scaler.MODEL_DEFAULT_SCREEN[mdl]
    for pref, res in dial_scaler.MODEL_DEFAULT_SCREEN.items():
        if mdl.startswith(pref):
            return res
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if tok:
        w = watch_store.get_watch_by_token(STORAGE_DIR, tok)
        wmdl = str((w or {}).get("model") or "").strip().upper()
        for pref, res in dial_scaler.MODEL_DEFAULT_SCREEN.items():
            if wmdl.startswith(pref):
                return res
    return None


_SCALED_DIALS_CACHE = {"mtime": -1.0, "data": {}}


def _load_scaled_dials_index():
    p = os.path.join(STORAGE_DIR, "scaled_dials.json")
    try:
        mt = os.path.getmtime(p) if os.path.isfile(p) else -1.0
    except OSError:
        mt = -1.0
    if mt == _SCALED_DIALS_CACHE["mtime"]:
        return _SCALED_DIALS_CACHE["data"]
    data = {}
    if mt > 0:
        try:
            with open(p, "r", encoding="utf-8") as fp:
                raw = json.load(fp)
            if isinstance(raw, dict):
                data = raw
        except Exception:
            data = {}
    _SCALED_DIALS_CACHE["mtime"] = mt
    _SCALED_DIALS_CACHE["data"] = data
    return data


def _scaled_dial_url_pair(item_id, res_tag):
    """Return (primary, fallback) URL for a scaled dial variant."""
    iid = str(item_id or "").strip()
    sidx = _load_scaled_dials_index()
    has_cloud = bool(res_tag in (sidx.get(iid) or []))
    dyn_u = f"{PUBLIC_BASE}/api/v1/dial-scaled/{res_tag}/{iid}.zip"
    if has_cloud:
        rel = f"z/dial_s/{res_tag}/{iid}.zip"
        p_u, fb_u = resolve_url_pair(f"{COS_PUBLIC_BASE}/{rel}")
        if not fb_u:
            fb_u = dyn_u
        return p_u, fb_u
    return dyn_u, ""


def _apply_dial_scaling_to_dict(d, src_item, target_screen):
    if not target_screen or int(d.get("resType") or 0) != 9 or d.get("isCombo"):
        return
    dw, dh = target_screen
    native_res = dial_scaler.parse_resolution(src_item.get("resolution") or "240x240") or (240, 240)
    if (dw, dh) == native_res:
        return
    res_tag = f"{dw}x{dh}"
    sp, sfb = _scaled_dial_url_pair(d.get("id") or src_item.get("id"), res_tag)
    if sp:
        d["resUrl"] = sp
        d["resUrlFallback"] = sfb or d.get("resUrlFallback", "")
        d["scaledFor"] = res_tag


def _hydrate_combo_parts(parts, target_screen=None):
    out = []
    for p in parts or []:
        if not isinstance(p, dict):
            continue
        pp, pfb = resolve_url_pair(p.get("resUrl", ""))
        pvp, pvfb = resolve_url_pair(p.get("previewUrl", ""))
        alb_p, alb_fb = build_album_img_pair(p)
        row = {
            "id": p.get("id") or "",
            "name": p.get("name") or "",
            "category": p.get("category") or "",
            "resType": p.get("resType"),
            "resKey": p.get("resKey") or "",
            "resUrl": pp,
            "resUrlFallback": pfb,
            "previewUrl": pvp,
            "previewUrlFallback": pvfb,
            "albumImgUrl": alb_p,
            "albumImgUrlFallback": alb_fb,
            "sizeKb": p.get("sizeKb", 0),
            "author": p.get("author") or "",
        }
        _apply_dial_scaling_to_dict(row, p, target_screen)
        out.append(row)
    return out


# =============================================================================
# Cross-Model Icon-Pack Compatibility Layer (v5.2.0)
# ND02 & ND06 series use original full icon packs; I31 / I23 / legacy TS_RESHANDLE
# models transparently receive firmware-safe recompiled 8-bit RGBA lightweight icon ZIPs
# (ic_ts_black_cover.png stripped + PNG size reduced by 60%-80% to prevent BLOCK_MEM_POOL_MMI_3D_SIZE crash).
# =============================================================================
ICON_SAFE_MODEL_PREFIXES = ("ND02", "ND06", "W2302", "W2406")
ICON_COMPAT_NOTE = "已为当前机型自动启用固件级安全兼容图标包（移除不兼容黑底遮罩并优化内存池占用）"


def _extract_watch_model_for_token(tok, watches_map=None):
    nt = watch_store.normalize_token(tok)
    if not nt:
        return ""
    wmap = watches_map if watches_map is not None else watch_store.load_watches_map(STORAGE_DIR)
    rec = wmap.get(nt) if isinstance(wmap, dict) else None
    if not isinstance(rec, dict):
        return ""
    snap = rec.get("deviceSnapshot") if isinstance(rec.get("deviceSnapshot"), dict) else {}
    for cand in (rec.get("model"), snap.get("internalModel"), snap.get("model"), snap.get("watchType"), snap.get("productModel")):
        s = str(cand or "").strip().upper()
        if s and s not in ("UNKNOWN", "NONE", "NULL"):
            return s
    return ""


def _is_icon_safe_model(model_str):
    m = str(model_str or "").strip().upper()
    if not m:
        return False
    return any(m.startswith(p) for p in ICON_SAFE_MODEL_PREFIXES)


def _item_is_or_has_icon(x):
    if not isinstance(x, dict):
        return False
    if str(x.get("category") or "").lower() == "icon":
        return True
    try:
        if int(x.get("resType") or 0) == 10:
            return True
    except Exception:
        pass
    for pt in (x.get("parts") or []):
        if isinstance(pt, dict):
            if str(pt.get("category") or "").lower() == "icon":
                return True
            try:
                if int(pt.get("resType") or 0) == 10:
                    return True
            except Exception:
                pass
    return False


def _is_icon_allowed_for_token(tok, watches_map=None):
    return _is_icon_safe_model(_extract_watch_model_for_token(tok, watches_map=watches_map))


def _apply_icon_safety_gate(out_dict, raw_item, caller_tok="", watches_map=None):
    """Route non-ND02/ND06 models to firmware-safe recompiled lightweight icon ZIPs."""
    if not _item_is_or_has_icon(raw_item):
        return
    if _is_icon_allowed_for_token(caller_tok, watches_map=watches_map):
        return
    if out_dict.get("locked") or out_dict.get("webDownloadBlocked"):
        return
    is_direct_icon = (str(raw_item.get("category") or "").lower() == "icon") or (str(raw_item.get("resType") or "") == "10")
    if is_direct_icon and raw_item.get("id"):
        out_dict["resUrl"] = f"{PUBLIC_BASE}/z/icon-compat/{raw_item['id']}.zip"
        out_dict["resUrlFallback"] = f"{WATCH_RELAY_BASE}/z/icon-compat/{raw_item['id']}.zip"
        out_dict["iconCompatMode"] = True
        out_dict["iconCompatNote"] = ICON_COMPAT_NOTE
        out_dict["iconBlocked"] = False
    if isinstance(out_dict.get("parts"), list):
        safe_parts = []
        for idx, pt in enumerate(out_dict["parts"]):
            if isinstance(pt, dict) and (str(pt.get("category") or "").lower() == "icon" or str(pt.get("resType") or "") == "10"):
                pt2 = dict(pt)
                part_id = str(pt2.get("itemId") or pt2.get("id") or f"{raw_item.get('id')}_p{idx}")
                pt2["resUrl"] = f"{PUBLIC_BASE}/z/icon-compat/{part_id}.zip"
                pt2["resUrlFallback"] = f"{WATCH_RELAY_BASE}/z/icon-compat/{part_id}.zip"
                pt2["iconCompatMode"] = True
                pt2["iconBlocked"] = False
                safe_parts.append(pt2)
            else:
                safe_parts.append(pt)
        out_dict["parts"] = safe_parts


def _is_web_browser_request(request):
    if request is None:
        return False
    if str(request.headers.get("X-Tovi-Client") or "").strip().lower() == "watch":
        return False
    if request.headers.get("Sec-Fetch-Mode") or request.headers.get("Sec-Fetch-Site"):
        return True
    ua = str(request.headers.get("User-Agent") or "")
    return ("Mozilla/" in ua) and ("QuickApp" not in ua) and ("XTC" not in ua)


def normalize_item(x, caller_tok="", stats_map=None, watches_map=None, comments_map=None, feedback_map=None, target_screen=None, is_web_browser=False):
    out = {k: v for k, v in x.items() if k not in ("ownerToken", "targetTokens")}
    res_p, res_fb = resolve_url_pair(out.get("resUrl", ""))
    prev_p, prev_fb = resolve_url_pair(out.get("previewUrl", ""))
    alb_p, alb_fb = build_album_img_pair(out)
    out["resUrl"] = res_p
    out["resUrlFallback"] = res_fb
    out["previewUrl"] = prev_p
    out["previewUrlFallback"] = prev_fb
    out["thumbUrl"] = _to_watch_thumb_url(prev_p) or prev_p
    if out.get("parts"):
        out["parts"] = _hydrate_combo_parts(out["parts"], target_screen=target_screen)
    _apply_dial_scaling_to_dict(out, x, target_screen)
    out["albumImgUrl"] = alb_p
    out["albumImgUrlFallback"] = alb_fb
    if out.get("category") == "diy":
        out["diyCode"] = str(out.get("id") or "")
    is_owner = bool(caller_tok and watch_store.normalize_token(x.get("ownerToken")) == watch_store.normalize_token(caller_tok))
    if is_owner:
        out["canDelete"] = True
        out["canEdit"] = bool(x.get("projectKey") or x.get("layout") or x.get("isCombo"))
    out["allowRemix"] = bool(x.get("allowRemix", True))
    out["hasProject"] = bool(x.get("projectKey") or x.get("layout") or x.get("isCombo"))
    out["canRemix"] = bool(out["hasProject"] and (is_owner or (x.get("visibility", "public") == "public" and out["allowRemix"])))
    out["tags"] = list(x.get("tags") or [])
    if x.get("remixedFromId"):
        out["remixedFromId"] = str(x.get("remixedFromId"))
        out["remixedFromAuthor"] = str(x.get("remixedFromAuthor") or "")
    st = (stats_map or {}).get(x["id"], {})
    fb = (feedback_map or {}).get(x["id"]) or watch_store.get_item_feedback(STORAGE_DIR, x["id"], viewer_token=caller_tok)
    rs = watch_store.compute_rating_summary(st, caller_tok=caller_tok)
    fav_cnt = int(st.get("favCount") or 0)
    out["downloads"] = int(st.get("downloads") or 0)
    out["likes"] = int(st.get("likes") or 0)
    out["liked"] = bool(caller_tok and caller_tok in (st.get("likedBy") or []))
    out["ratingAvg"] = rs["ratingAvg"]
    out["ratingCount"] = rs["ratingCount"]
    out["ratingBreakdown"] = rs.get("breakdown") or {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}
    out["myRating"] = rs["myRating"]
    out["urgeCount"] = int(st.get("urgeCount") or 0)
    out["hotScore"] = watch_store.compute_hot_score(st, fb=fb, fav_count=fav_cnt)
    author, avatar, avatar_fb, cts, ctxt, author_pub, author_badge = _resolve_author_meta(x, watches_map=watches_map)
    work_author = _resolve_work_author(x, publisher=author)
    own_tok_n = watch_store.normalize_token(x.get("ownerToken"))
    wmap_loc = watches_map if watches_map is not None else watch_store.load_watches_map(STORAGE_DIR)
    own_rec = wmap_loc.get(own_tok_n) if own_tok_n else None
    out["author"] = author
    out["publisher"] = author
    out["workAuthor"] = work_author
    out["authorToken"] = author_pub
    out["authorBadge"] = author_badge
    out["authorLevel"] = watch_store.compute_level_info(int((own_rec or {}).get("xp") or 0))
    out["authorAvatar"] = avatar
    out["authorAvatarFallback"] = avatar_fb
    out["watchAvatarUrl"] = _watch_avatar_url(author_pub)
    out["createdAt"] = cts
    out["createdAtText"] = ctxt
    cmap = comments_map if comments_map is not None else watch_store.get_comments_map(STORAGE_DIR)
    out["commentsCount"] = len(cmap.get(x["id"], []))
    out["relatedLinks"] = list(x.get("relatedLinks") or [])[:watch_store.MAX_RELATED_LINKS]
    out["compatSummary"] = fb
    _ncp = max(0, int(x.get("creditPrice") or 0))
    _nunlocked = credit_engine.has_unlocked_work(
        STORAGE_DIR, caller_tok, "theme", x["id"],
        author_token=x.get("ownerToken") or "", price=_ncp,
    )
    out["creditPrice"] = _ncp
    out["isPaid"] = _ncp > 0
    out["isOwner"] = is_owner
    out["unlocked"] = bool(_nunlocked)
    out["locked"] = bool(_ncp > 0 and not _nunlocked)
    allow_web_dl = bool(x.get("allowWebDownload", True))
    out["allowWebDownload"] = allow_web_dl
    web_dl_blocked = bool(is_web_browser and not allow_web_dl and not is_owner)
    out["webDownloadBlocked"] = web_dl_blocked
    _nbeta = beta_channel.get_beta_info(STORAGE_DIR, x["id"], viewer_token=caller_tok)
    out["isBeta"] = bool(_nbeta and _nbeta.get("enabled"))
    out["betaInfo"] = _nbeta
    if out["locked"] or web_dl_blocked:
        out["resUrl"] = ""
        out["resUrlFallback"] = ""
        out["albumImgUrl"] = ""
        out["albumImgUrlFallback"] = ""
        if isinstance(out.get("parts"), list):
            for _pt in out["parts"]:
                if isinstance(_pt, dict):
                    _pt["resUrl"] = ""
                    _pt["resUrlFallback"] = ""
    _apply_icon_safety_gate(out, x, caller_tok=caller_tok, watches_map=wmap_loc)
    return out


def compact_item(x, caller_tok="", stats_map=None, watches_map=None, comments_map=None, feedback_map=None, target_screen=None, is_web_browser=False):
    if x.get("store") == "rpk" or str(x.get("id") or "").startswith("rpk_"):
        return rpk_routes._compact_rpk_app(
            x, caller_tok=caller_tok, stats_map=stats_map, watches_map=watches_map,
            comments_map=comments_map, feedback_map=feedback_map, public_base=PUBLIC_BASE,
            resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR,
            is_web_browser=is_web_browser,
        )
    st = (stats_map or {}).get(x["id"], {})
    author, avatar, avatar_fb, cts, ctxt, author_pub, author_badge = _resolve_author_meta(x, watches_map=watches_map)
    cmap = comments_map if comments_map is not None else watch_store.get_comments_map(STORAGE_DIR)
    res_p, res_fb = resolve_url_pair(x.get("resUrl", ""))
    prev_p, prev_fb = resolve_url_pair(x.get("previewUrl", ""))
    alb_p, alb_fb = build_album_img_pair(x)
    fb = (feedback_map or {}).get(x["id"]) or {"okCount": 0, "failCount": 0, "crashFailCount": 0, "riskLevel": "normal", "riskBanner": "", "byModel": []}
    is_owner = bool(caller_tok and watch_store.normalize_token(x.get("ownerToken")) == watch_store.normalize_token(caller_tok))
    allow_remix = bool(x.get("allowRemix", True))
    has_proj = bool(x.get("projectKey") or x.get("layout") or x.get("isCombo"))
    d = {
        "id": x["id"],
        "resKey": x["resKey"],
        "resType": x["resType"],
        "category": x["category"],
        "name": x["name"],
        "desc": x.get("desc", ""),
        "sizeKb": x.get("sizeKb", 0),
        "resUrl": res_p,
        "resUrlFallback": res_fb,
        "previewUrl": prev_p,
        "previewUrlFallback": prev_fb,
        "thumbUrl": _to_watch_thumb_url(prev_p) or prev_p,
        "albumImgUrl": alb_p,
        "albumImgUrlFallback": alb_fb,
        "isCombo": bool(x.get("isCombo", False)),
        "partsCount": len(x.get("parts", [])) if x.get("isCombo") else 0,
        "isCommunity": bool(x.get("isCommunity", False)),
        "visibility": x.get("visibility", "public"),
        "createdAt": cts,
        "createdAtText": ctxt,
        "author": author,
        "publisher": author,
        "workAuthor": _resolve_work_author(x, publisher=author),
        "authorToken": author_pub,
        "authorBadge": author_badge,
        "authorAvatar": avatar,
        "authorAvatarFallback": avatar_fb,
        "watchAvatarUrl": _watch_avatar_url(author_pub),
        "resolution": str(x.get("resolution") or "240x240"),
        "downloads": int(st.get("downloads") or 0),
        "likes": int(st.get("likes") or 0),
        "liked": bool(caller_tok and caller_tok in (st.get("likedBy") or [])),
        "ratingAvg": watch_store.compute_rating_summary(st, caller_tok=caller_tok)["ratingAvg"],
        "ratingCount": watch_store.compute_rating_summary(st, caller_tok=caller_tok)["ratingCount"],
        "myRating": watch_store.compute_rating_summary(st, caller_tok=caller_tok)["myRating"],
        "urgeCount": int(st.get("urgeCount") or 0),
        "hotScore": watch_store.compute_hot_score(st, fb=fb),
        "commentsCount": len(cmap.get(x["id"], [])),
        "hasLayout": bool(x.get("layout")),
        "hasProject": has_proj,
        "allowRemix": allow_remix,
        "canRemix": bool(has_proj and (is_owner or (x.get("visibility", "public") == "public" and allow_remix))),
        "tags": list(x.get("tags") or []),
        "relatedLinks": list(x.get("relatedLinks") or [])[:watch_store.MAX_RELATED_LINKS],
        "compatSummary": fb,
        "creditPrice": max(0, int(x.get("creditPrice") or 0)),
        "isPaid": max(0, int(x.get("creditPrice") or 0)) > 0,
        "isOwner": is_owner,
    }
    _cprice = d["creditPrice"]
    _unlocked = credit_engine.has_unlocked_work(
        STORAGE_DIR, caller_tok, "theme", x["id"],
        author_token=x.get("ownerToken") or "", price=_cprice,
    )
    d["unlocked"] = bool(_unlocked)
    d["locked"] = bool(_cprice > 0 and not _unlocked)
    allow_web_dl = bool(x.get("allowWebDownload", True))
    d["allowWebDownload"] = allow_web_dl
    web_dl_blocked = bool(is_web_browser and not allow_web_dl and not is_owner)
    d["webDownloadBlocked"] = web_dl_blocked
    _cbeta = beta_channel.get_beta_info(STORAGE_DIR, x["id"], viewer_token=caller_tok)
    d["isBeta"] = bool(_cbeta and _cbeta.get("enabled"))
    d["betaInfo"] = _cbeta
    if d["locked"] or web_dl_blocked:
        d["resUrl"] = ""
        d["resUrlFallback"] = ""
    if x.get("category") == "diy":
        d["diyCode"] = str(x["id"])
    _apply_icon_safety_gate(d, x, caller_tok=caller_tok, watches_map=watches_map)
    if x.get("remixedFromId"):
        d["remixedFromId"] = str(x.get("remixedFromId"))
        d["remixedFromAuthor"] = str(x.get("remixedFromAuthor") or "")
    if x.get("isCombo") and x.get("parts"):
        d["parts"] = _hydrate_combo_parts(x["parts"], target_screen=target_screen)
        if d["locked"] or web_dl_blocked:
            for _pt in d["parts"]:
                _pt["resUrl"] = ""
                _pt["resUrlFallback"] = ""
    _apply_dial_scaling_to_dict(d, x, target_screen)
    if is_owner:
        d["canDelete"] = True
        d["canEdit"] = has_proj
    return d


def _is_owner_suspended(owner_tok, sus_idx=None, watches_map=None):
    nt = watch_store.normalize_token(owner_tok)
    if not nt or nt in ("OFFICIAL", "SAFETY_BOT") or str(nt).startswith("ADM_"):
        return None
    idx = sus_idx if sus_idx is not None else account_sanctions.get_active_suspension_index(STORAGE_DIR)
    wmap = watches_map if watches_map is not None else watch_store.load_watches_map(STORAGE_DIR)
    return account_sanctions.lookup_suspension_in_index(idx, watch_token=nt, watches_map=wmap)


def _public_catalog_pool():
    sus_idx = account_sanctions.get_active_suspension_index(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR) if (sus_idx.get("tokens") or sus_idx.get("deviceIds")) else None
    comm = [
        x for x in watch_store.load_public_community_items(STORAGE_DIR)
        if not _is_owner_suspended(x.get("ownerToken"), sus_idx=sus_idx, watches_map=wmap)
    ]
    return load_catalog_items() + comm


def _public_diy_pool():
    sus_idx = account_sanctions.get_active_suspension_index(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR) if (sus_idx.get("tokens") or sus_idx.get("deviceIds")) else None
    return [
        x for x in load_diy_index()
        if x.get("visibility", "public") == "public"
        and not _is_owner_suspended(x.get("ownerToken"), sus_idx=sus_idx, watches_map=wmap)
    ]


def _all_items_map():
    m = {}
    for x in load_catalog_items() + watch_store.load_community_items(STORAGE_DIR) + load_diy_index():
        m[x["id"]] = x
    st_rpk = rpk_engine.load_rpk_state(STORAGE_DIR, readonly=True)
    for aid, app_obj in (st_rpk.get("apps") or {}).items():
        if app_obj.get("status", "published") == "published":
            m[aid] = app_obj
    return m


def _category_counts(items, diy_items):
    counts = {}
    for it in items:
        c = it.get("category", "other")
        counts[c] = counts.get(c, 0) + 1
    counts["diy"] = len(diy_items)
    return counts


def _can_caller_view_item(x, caller_tok=""):
    if x.get("visibility", "public") == "public":
        return True
    if not caller_tok:
        return False
    if watch_store.normalize_token(x.get("ownerToken")) == caller_tok:
        return True
    targets = [watch_store.normalize_token(t) for t in (x.get("targetTokens") or [])]
    if caller_tok in targets:
        return True
    watches = watch_store.load_watches_map(STORAGE_DIR)
    if caller_tok in watches and x.get("id") in (watches[caller_tok].get("inbox") or []):
        return True
    return False


def _is_item_compat_for_caps(x, model="", caps_set=None):
    rt = int(x.get("resType") or 0)
    m = str(model or "").upper()
    caps = caps_set or set()
    if m.startswith("I23"):
        caps = caps | {"no_theme", "no_font", "no_icon", "no_headframe"}
        if rt not in (9, 15):
            return False
    elif m.startswith("I31"):
        caps = caps | {"no_font", "no_theme"}
    if "no_font" in caps and rt == 19:
        return False
    if "no_icon" in caps and rt == 10:
        return False
    if "no_headframe" in caps and rt == 8:
        return False
    if "no_theme" in caps and (rt == 13 or x.get("isCombo")):
        return False
    if "no_dial" in caps and rt == 9 and "no_album" in caps:
        return False
    if rt == 15 and "no_wallpaper" in caps and "no_album" in caps:
        return False
    if x.get("isCombo") and x.get("parts"):
        return any(_is_item_compat_for_caps(p, m, caps) for p in x["parts"] if isinstance(p, dict))
    return True


TOPIC_DEFS = [
    {"id": "official_pick", "title": "官方严选", "desc": "官方原厂与跨机型稳定验证", "tag": "官方精选"},
    {"id": "global_zh_font", "title": "全局中文字体", "desc": "已编译 SPML 字模，支持系统级换字", "tag": "全局中文"},
    {"id": "handwriting_font", "title": "手写 / 文艺字体", "desc": "手写体、楷体与特色美术字体合集", "tag": "手写体"},
    {"id": "combo_sets", "title": "整套主题搭配", "desc": "表盘 + 图标 + 字体一键协同", "tag": "整套主题"},
    {"id": "community_diy", "title": "社区创作工坊", "desc": "玩家自制 GUI 表盘、图标与壁纸", "tag": "DIY原创"},
    {"id": "verified_ok", "title": "实测零异常", "desc": "收到实机验证可用且暂无异常报告", "special": "verified"},
]


async def handle_topics(request):
    items = _public_catalog_pool() + _public_diy_pool()
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR)
    tag_counts = {}
    for x in items:
        for tg in (x.get("tags") or []):
            t = str(tg or "").strip()
            if t:
                tag_counts[t] = tag_counts.get(t, 0) + 1
    topics = []
    for td in TOPIC_DEFS:
        if td.get("special") == "verified":
            cnt = sum(1 for x in items if (fb_map.get(x["id"]) or {}).get("okCount", 0) > 0 and (fb_map.get(x["id"]) or {}).get("failCount", 0) == 0)
        else:
            tg = td.get("tag") or ""
            cnt = tag_counts.get(tg, 0)
        topics.append(dict(td, count=cnt))
    top_tags = [{"tag": k, "count": v} for k, v in sorted(tag_counts.items(), key=lambda kv: (-kv[1], kv[0]))[:24]]
    return web.json_response({"ok": True, "topics": topics, "tags": top_tags})


async def handle_health(request):
    items = _public_catalog_pool()
    diy_items = _public_diy_pool()
    counts = _category_counts(items, diy_items)
    return web.json_response({
        "ok": True,
        "service": "tovi-themestore",
        "version": STORE_VERSION,
        "dlBase": DL_BASE,
        "cosEnabled": cos_enabled(),
        "counts": counts,
        "total": len(items) + len(diy_items),
        "time": int(time.time()),
    })


_PUBLIC_STATS_CACHE = {"ts": 0.0, "data": None}


def _compute_public_aggregate_stats():
    """
    Zero-PII public aggregate ecosystem metrics (60s cached).
    Contains ONLY anonymized aggregate counts, hardware model bucket percentages,
    and latest RPK SHA-256 checksum for independent verification.
    """
    now = time.time()
    if _PUBLIC_STATS_CACHE["data"] and (now - _PUBLIC_STATS_CACHE["ts"]) < 60.0:
        return _PUBLIC_STATS_CACHE["data"]

    items = _public_catalog_pool()
    diy_items = _public_diy_pool()
    counts = _category_counts(items, diy_items)
    rpk_st = rpk_engine.load_rpk_state(STORAGE_DIR) or {}
    rpk_apps = [
        a for a in ((rpk_st.get("apps") or {}).values())
        if isinstance(a, dict) and a.get("status", "published") == "published"
    ]
    wmap = watch_store.load_watches_map(STORAGE_DIR) or {}
    stats_map = watch_store.get_all_stats(STORAGE_DIR) or {}
    cmap = watch_store.get_comments_map(STORAGE_DIR) or {}

    total_downloads = sum(int((v or {}).get("downloads") or 0) for v in stats_map.values() if isinstance(v, dict))
    total_likes = sum(len((v or {}).get("likedBy") or []) for v in stats_map.values() if isinstance(v, dict))
    total_comments = sum(len(v) for v in cmap.values() if isinstance(v, list))

    # Anonymized hardware model family distribution (suppress singleton models <2 into "Other")
    model_buckets = {}
    for w in wmap.values():
        if not isinstance(w, dict):
            continue
        raw_m = str(w.get("model") or "").strip()
        if not raw_m or raw_m.lower() in ("unknown", "watch", "手表", "default"):
            continue
        # Keep only safe alphanumeric/dash/space hardware model code (<=20 chars)
        clean_m = re.sub(r"[^A-Za-z0-9 _-]", "", raw_m).strip()[:20]
        if clean_m:
            model_buckets[clean_m] = model_buckets.get(clean_m, 0) + 1
    total_modeled = sum(model_buckets.values())
    top_models = []
    other_cnt = 0
    for m_name, cnt in sorted(model_buckets.items(), key=lambda kv: (-kv[1], kv[0])):
        if cnt >= 2 and len(top_models) < 8:
            top_models.append({
                "model": m_name,
                "sharePct": round((cnt * 100.0) / max(1, total_modeled), 1),
            })
        else:
            other_cnt += cnt
    if other_cnt > 0 and total_modeled > 0:
        top_models.append({
            "model": "Other",
            "sharePct": round((other_cnt * 100.0) / max(1, total_modeled), 1),
        })

    rpk_path = _resolve_latest_rpk_path()
    rpk_sha256 = ""
    rpk_size = 0
    if os.path.isfile(rpk_path):
        try:
            rb = open(rpk_path, "rb").read()
            rpk_size = len(rb)
            rpk_sha256 = hashlib.sha256(rb).hexdigest()
        except Exception:
            pass

    payload = {
        "ok": True,
        "privacyNotice": "Aggregated ecosystem counts only; zero personal user records, tokens, emails, or IP addresses.",
        "transparencyNote": "3 of the registered watch accounts are internal maintainer test devices used for multi-model QA.",
        "updatedAt": int(now),
        "ecosystem": {
            "registeredWatches": len(wmap),
            "internalTestWatches": 3,
            "publishedRpkApps": len(rpk_apps),
            "publishedThemes": len(items),
            "publishedDiyWorks": len(diy_items),
            "totalPublishedWorks": len(rpk_apps) + len(items) + len(diy_items),
            "totalDownloads": total_downloads,
            "totalLikes": total_likes,
            "totalComments": total_comments,
        },
        "categoryBreakdown": counts,
        "anonymizedModelDistribution": top_models,
        "latestWatchClient": {
            "versionName": STORE_VERSION,
            "versionCode": STORE_VERSION_CODE,
            "sizeBytes": rpk_size,
            "sha256": rpk_sha256,
        },
    }
    _PUBLIC_STATS_CACHE["ts"] = now
    _PUBLIC_STATS_CACHE["data"] = payload
    return payload


async def handle_public_stats(request):
    return web.json_response(
        _compute_public_aggregate_stats(),
        headers={"Cache-Control": "public, max-age=60"},
    )


async def handle_public_stats_badge(request):
    metric = (request.match_info.get("metric") or "").strip().lower()
    st = _compute_public_aggregate_stats()
    eco = st.get("ecosystem") or {}
    mapping = {
        "watches": ("Registered Watches", f"{eco.get('registeredWatches', 0)}", "10b981"),
        "apps": ("RPK QuickApps", f"{eco.get('publishedRpkApps', 0)}", "2563eb"),
        "themes": ("Themes & DIY", f"{int(eco.get('publishedThemes', 0)) + int(eco.get('publishedDiyWorks', 0))}", "7c3aed"),
        "downloads": ("Total Downloads", f"{eco.get('totalDownloads', 0):,}", "f59e0b"),
        "comments": ("Community Comments", f"{eco.get('totalComments', 0)}", "0ea5e9"),
    }
    if metric not in mapping:
        return web.json_response({"schemaVersion": 1, "label": "Tovi Play", "message": "unknown", "color": "lightgrey"}, status=404)
    lbl, msg, clr = mapping[metric]
    return web.json_response(
        {"schemaVersion": 1, "label": lbl, "message": msg, "color": clr},
        headers={"Cache-Control": "public, max-age=300"},
    )


async def handle_meta(request):
    items = _public_catalog_pool()
    diy_items = _public_diy_pool()
    counts = _category_counts(items, diy_items)
    cat_defs = [
        {"id": "all", "label": "推荐", "resType": 0, "count": len(items)},
        {"id": "dial", "label": "表盘", "resType": 9, "count": counts.get("dial", 0)},
        {"id": "icon", "label": "图标", "resType": 10, "count": counts.get("icon", 0)},
        {"id": "font", "label": "字体", "resType": 19, "count": counts.get("font", 0)},
        {"id": "headframe", "label": "头像框", "resType": 8, "count": counts.get("headframe", 0)},
        {"id": "wallpaper", "label": "壁纸", "resType": 15, "count": counts.get("wallpaper", 0)},
        {"id": "personal_bg", "label": "个人中心背景", "resType": 21, "count": counts.get("personal_bg", 0)},
        {"id": "diy", "label": "DIY", "resType": 9, "count": counts.get("diy", 0)},
        {"id": "theme", "label": "套装", "resType": 13, "count": counts.get("theme", 0)},
    ]
    latest_path = _resolve_latest_rpk_path()
    rpk_p, rpk_fb = _current_rpk_cos_pair()
    latest_sz = os.path.getsize(latest_path) if os.path.isfile(latest_path) else 0
    rpk_info = {
        "versionName": STORE_VERSION,
        "versionCode": STORE_VERSION_CODE,
        "forceUpdate": STORE_FORCE_UPDATE,
        "changelog": STORE_CHANGELOG,
        "available": os.path.isfile(latest_path),
        "downloadUrl": f"{PUBLIC_BASE}/rpk/latest.rpk",
        "cosUrl": rpk_p,
        "cosUrlFallback": rpk_fb,
        **_release_meta_fields(STORE_VERSION, latest_sz, force_beta=False),
    }
    caller_tok_meta = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    caller_dev_meta = (request.headers.get("X-Watch-Device") or request.headers.get("X-Device-Id") or request.query.get("deviceId") or "").strip()
    meta_sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=caller_tok_meta, device_id=caller_dev_meta) if (caller_tok_meta or caller_dev_meta) else None
    return web.json_response({
        "ok": True,
        "service": "tovi-play",
        "brandName": "Tovi Play",
        "accountSuspension": meta_sus,
        "version": STORE_VERSION,
        "termsVersion": rpk_engine.TERMS_VERSION,
        "rpkCategories": rpk_engine.RPK_CATEGORIES,
        "rpkCount": len([a for a in (rpk_engine.load_rpk_state(STORAGE_DIR, readonly=True).get("apps") or {}).values() if a.get("status", "published") == "published"]),
        "compatGuideVersion": COMPAT_GUIDE_DATA["version"],
        "publicBase": PUBLIC_BASE,
        "dlBase": DL_BASE,
        "cosEnabled": cos_enabled(),
        "storageStatus": cos_sync.get_storage_status(),
        "relayHint": relay_health.get_public_hint(STORAGE_DIR),
        "counts": counts,
        "total": len(items) + len(diy_items),
        "categories": cat_defs,
        "badgeTiers": list(watch_store.BADGE_TIERS.values()),
        "rpk": rpk_info,
        "diySchema": {
            "editorVersion": 6,
            "studioKinds": ["dial", "icon", "wallpaper", "headframe", "combo"],
            "widgetTypes": [
                "time_hhmm", "analog_hands", "date", "week", "battery",
                "step", "shortcut", "text", "shape", "bezel", "sticker",
                "arc", "line", "polygon", "radial_ticks", "gif",
            ],
            "validDialModules": list(validator.VALID_DIAL_MODULES),
            "oemIconSlots": list(validator.EXTRA_CROSS_MODEL_ICONS),
            "modes": ["digital", "pointer", "hybrid"],
            "bgStyles": ["obsidian", "titanium", "midnight", "warm_paper", "retro_crt"],
            "accentPresets": ["#E8492A", "#2563EB", "#0F9D8A", "#F59E0B", "#7C3AED"],
            "maxFontUploadMb": 18,
            "maxCustomImageMb": 2,
            "maxGifKb": 600,
            "maxGifFrames": 40,
        },
        "time": int(time.time()),
    })


async def handle_catalog(request):
    cat = (request.query.get("category") or "all").strip().lower()
    q = (request.query.get("q") or "").strip().lower()
    model = (request.query.get("model") or "").strip().upper()
    tag = (request.query.get("tag") or "").strip()
    topic = (request.query.get("topic") or "").strip()
    compat_only = (request.query.get("compatOnly") or "").strip() in ("1", "true", "yes")
    caps_raw = (request.query.get("caps") or "").strip().lower()
    caps_set = {c.strip() for c in caps_raw.split(",") if c.strip()}
    sort_by = (request.query.get("sort") or "default").strip().lower()
    price_filter = (request.query.get("price") or "all").strip().lower()
    if price_filter not in ("all", "free", "paid"):
        price_filter = "all"
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    try:
        page = max(1, int(request.query.get("page") or 1))
    except ValueError:
        page = 1
    raw_ps = request.query.get("pageSize") or request.query.get("limit") or 20
    try:
        page_size = min(100, max(1, int(raw_ps)))
    except ValueError:
        page_size = 20

    items = [x for x in _public_catalog_pool() if not beta_channel.is_beta_hidden_for(STORAGE_DIR, x.get("id"), caller_tok)]
    diy_items = [x for x in _public_diy_pool() if not beta_channel.is_beta_hidden_for(STORAGE_DIR, x.get("id"), caller_tok)]
    sus_idx_cat = account_sanctions.get_active_suspension_index(STORAGE_DIR)
    wmap_cat = watch_store.load_watches_map(STORAGE_DIR) if (sus_idx_cat.get("tokens") or sus_idx_cat.get("deviceIds")) else None
    all_diy = [x for x in load_diy_index() if not _is_owner_suspended(x.get("ownerToken"), sus_idx=sus_idx_cat, watches_map=wmap_cat)]
    all_comm = [x for x in watch_store.load_community_items(STORAGE_DIR) if not _is_owner_suspended(x.get("ownerToken"), sus_idx=sus_idx_cat, watches_map=wmap_cat)]
    counts = _category_counts(items, diy_items)

    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=caller_tok)
    if cat == "diy":
        pool = list(diy_items)
    elif cat == "fav" and caller_tok:
        fav_set = set(watch_store.get_favorites(STORAGE_DIR, caller_tok) or [])
        pool_all = items + [x for x in all_comm if _can_caller_view_item(x, caller_tok)] + [x for x in all_diy if _can_caller_view_item(x, caller_tok)]
        seen_f = set()
        pool = []
        for x in pool_all:
            if x["id"] in fav_set and x["id"] not in seen_f:
                seen_f.add(x["id"])
                pool.append(x)
    elif cat == "all":
        pool = list(items)
    else:
        pool = [x for x in items if x.get("category") == cat]

    if topic:
        tdef = next((t for t in TOPIC_DEFS if t["id"] == topic), None)
        if tdef:
            if tdef.get("special") == "verified":
                pool = [x for x in (items + diy_items) if (fb_map.get(x["id"]) or {}).get("okCount", 0) > 0 and (fb_map.get(x["id"]) or {}).get("failCount", 0) == 0]
            elif tdef.get("tag"):
                tag = tdef["tag"]
                pool = list(items + diy_items)

    if tag:
        base_pool = (items + diy_items) if (cat == "all" and not topic) else pool
        pool = [x for x in base_pool if tag in (x.get("tags") or [])]

    if q:
        visible_diy = [x for x in all_diy if _can_caller_view_item(x, caller_tok)]
        diy_match = [x for x in visible_diy if x["id"].lower() == q or q in x["name"].lower() or q in " ".join(x.get("tags") or []).lower()]
        base_match = [x for x in pool if q in x["name"].lower() or q in x.get("desc", "").lower() or q == x["id"].lower() or q in " ".join(x.get("tags") or []).lower()]
        seen = set()
        merged = []
        for x in diy_match + base_match:
            if x["id"] not in seen:
                seen.add(x["id"])
                merged.append(x)
        pool = merged

    if compat_only:
        pool = [x for x in pool if _is_item_compat_for_caps(x, model=model, caps_set=caps_set)]

    if price_filter == "free":
        pool = [x for x in pool if max(0, int(x.get("creditPrice") or 0)) == 0]
    elif price_filter == "paid":
        pool = [x for x in pool if max(0, int(x.get("creditPrice") or 0)) > 0]

    fav_counts = watch_store.get_fav_counts_map(STORAGE_DIR)
    if sort_by == "hot":
        pool = sorted(pool, key=lambda x: watch_store.compute_hot_score(stats_map.get(x["id"]) or {}, fb=fb_map.get(x["id"]) or {}, fav_count=fav_counts.get(x["id"], 0)), reverse=True)
    elif sort_by == "rating":
        pool = sorted(pool, key=lambda x: (watch_store.compute_rating_summary(stats_map.get(x["id"]) or {})["ratingAvg"], watch_store.compute_rating_summary(stats_map.get(x["id"]) or {})["ratingCount"], watch_store.compute_hot_score(stats_map.get(x["id"]) or {}, fb=fb_map.get(x["id"]) or {}, fav_count=fav_counts.get(x["id"], 0))), reverse=True)
    elif sort_by == "downloads":
        pool = sorted(pool, key=lambda x: int((stats_map.get(x["id"]) or {}).get("downloads") or 0), reverse=True)
    elif sort_by == "newest":
        pool = sorted(pool, key=lambda x: int(x.get("createdAt") or 0), reverse=True)
    elif sort_by == "size_asc":
        pool = sorted(pool, key=lambda x: int(x.get("sizeKb") or 0))
    elif sort_by == "size_desc":
        pool = sorted(pool, key=lambda x: int(x.get("sizeKb") or 0), reverse=True)
    elif sort_by == "name":
        pool = sorted(pool, key=lambda x: str(x.get("name") or ""))

    total = len(pool)
    start = (page - 1) * page_size
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    t_screen = _resolve_target_screen(request, model=model)
    is_web_req = _is_web_browser_request(request)
    sliced = [compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen, is_web_browser=is_web_req) for x in pool[start:start + page_size]]

    return web.json_response({
        "ok": True,
        "category": cat,
        "model": model,
        "tag": tag,
        "topic": topic,
        "compatOnly": compat_only,
        "sort": sort_by,
        "price": price_filter,
        "page": page,
        "pageSize": page_size,
        "limit": page_size,
        "totalPages": max(1, (total + page_size - 1) // page_size),
        "hasMore": (start + len(sliced)) < total,
        "total": total,
        "counts": counts,
        "items": sliced,
    })


async def handle_item_detail(request):
    item_id = request.match_info.get("item_id", "").strip()
    if not item_id:
        return web.json_response({"ok": False, "error": "missing id"}, status=400)
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    pub_pool = _public_catalog_pool()
    all_items = pub_pool + watch_store.load_community_items(STORAGE_DIR) + load_diy_index()
    seen = set()
    uniq = []
    for x in all_items:
        if x["id"] not in seen:
            seen.add(x["id"])
            uniq.append(x)
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=caller_tok)
    t_screen = _resolve_target_screen(request)
    is_web_req = _is_web_browser_request(request)
    for x in uniq:
        if x["id"].lower() == item_id.lower() or str(x["resKey"]).lower() == item_id.lower():
            if _is_owner_suspended(x.get("ownerToken")):
                return web.json_response({"ok": False, "error": "该作品暂不可访问"}, status=404)
            if not _can_caller_view_item(x, caller_tok):
                return web.json_response({"ok": False, "error": "私密作品仅作者及被推送设备可查看"}, status=403)
            if beta_channel.is_beta_hidden_for(STORAGE_DIR, x["id"], caller_tok):
                return web.json_response({"ok": False, "error": "该作品正在创作者灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
            related = [
                compact_item(r, caller_tok=caller_tok, stats_map=stats_map, feedback_map=fb_map, target_screen=t_screen, is_web_browser=is_web_req) for r in pub_pool
                if r.get("category") == x.get("category")
                and r["id"] != x["id"]
                and not beta_channel.is_beta_hidden_for(STORAGE_DIR, r["id"], caller_tok)
            ][:6]
            try:
                watch_store.record_traffic_event(STORAGE_DIR, x["id"], x.get("ownerToken") or "", "views", 1)
            except Exception:
                pass
            return web.json_response({"ok": True, "item": normalize_item(x, caller_tok=caller_tok, stats_map=stats_map, feedback_map=fb_map, target_screen=t_screen, is_web_browser=is_web_req), "related": related})
    rpk_apps = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
    rpk_obj = rpk_apps.get(item_id)
    if not rpk_obj:
        for rk, rv in rpk_apps.items():
            if rk.lower() == item_id.lower():
                rpk_obj = rv
                break
    if rpk_obj and rpk_obj.get("status", "published") == "published":
        if _is_owner_suspended(rpk_obj.get("ownerToken")):
            return web.json_response({"ok": False, "error": "该 RPK 应用暂不可访问"}, status=404)
        if beta_channel.is_beta_hidden_for(STORAGE_DIR, rpk_obj.get("id") or item_id, caller_tok):
            return web.json_response({"ok": False, "error": "该 RPK 应用正在创作者灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
        try:
            watch_store.record_traffic_event(STORAGE_DIR, rpk_obj.get("id") or item_id, rpk_obj.get("ownerToken") or "", "views", 1)
        except Exception:
            pass
        wmap = watch_store.load_watches_map(STORAGE_DIR)
        cmap = watch_store.get_comments_map(STORAGE_DIR)
        return web.json_response({
            "ok": True,
            "item": rpk_routes._compact_rpk_app(
                rpk_obj, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap,
                comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE,
                resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR,
                is_web_browser=is_web_req,
            ),
            "related": [],
        })
    return web.json_response({"ok": False, "error": "not found"}, status=404)


def _record_scaled_variant(item_id, res_tag):
    p = os.path.join(STORAGE_DIR, "scaled_dials.json")
    with _APP_LOCK:
        try:
            data = json.load(open(p, "r", encoding="utf-8")) if os.path.isfile(p) else {}
        except Exception:
            data = {}
        arr = list(data.get(item_id) or [])
        if res_tag not in arr:
            arr.append(res_tag)
            data[item_id] = arr
            tmp = p + ".tmp"
            with open(tmp, "w", encoding="utf-8") as fp:
                json.dump(data, fp, ensure_ascii=False)
            os.replace(tmp, p)


async def handle_dial_scaled_zip(request):
    import urllib.request
    res_raw = request.match_info.get("res", "").strip()
    item_id = request.match_info.get("item_id", "").strip()
    parsed = dial_scaler.parse_resolution(res_raw)
    if not parsed or not item_id or not SAFE_NAME_RE.match(item_id):
        return web.json_response({"ok": False, "error": "invalid resolution or item"}, status=400)
    dw, dh = parsed
    res_tag = f"{dw}x{dh}"
    item = _all_items_map().get(item_id)
    if not item:
        for cand_it in _all_items_map().values():
            for part in (cand_it.get("parts") or []):
                if isinstance(part, dict) and str(part.get("id") or "") == item_id:
                    item = part
                    break
            if item:
                break
    if not item or int(item.get("resType") or 0) != 9:
        return web.json_response({"ok": False, "error": "dial not found"}, status=404)
    # Enforce suspension, visibility, beta, paywall & web download protection before serving cached or generated ZIP
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    own_tok = watch_store.normalize_token(item.get("ownerToken"))
    is_owner = bool(caller_tok and own_tok == caller_tok)
    if _is_owner_suspended(own_tok) and not is_owner:
        return web.json_response({"ok": False, "error": "该作品暂不可访问"}, status=404)
    if not _can_caller_view_item(item, caller_tok):
        return web.json_response({"ok": False, "error": "私密作品仅作者及被推送设备可查看"}, status=403)
    if beta_channel.is_beta_hidden_for(STORAGE_DIR, item.get("id") or item_id, caller_tok):
        return web.json_response({"ok": False, "error": "该作品正在灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
    if _is_web_browser_request(request) and not bool(item.get("allowWebDownload", True)) and not is_owner:
        return web.json_response({"ok": False, "error": "作者已关闭官网公开下载，请前往手表端安装"}, status=403)
    _cp = max(0, int(item.get("creditPrice") or 0))
    if _cp > 0 and not credit_engine.has_unlocked_work(STORAGE_DIR, caller_tok, "theme", item.get("id") or item_id, author_token=own_tok, price=_cp):
        return web.json_response({"ok": False, "creditRequired": True, "error": f"该作品需先使用 {_cp} Credit 解锁"}, status=402)
    _is_restricted_dial = bool(_cp > 0 or not bool(item.get("allowWebDownload", True)) or item.get("visibility", "public") != "public")
    _dial_cc = "private, no-store" if _is_restricted_dial else "public, max-age=86400"
    cache_path = os.path.join(STORAGE_DIR, "z", "dial_s", res_tag, f"{item_id}.zip")
    if os.path.isfile(cache_path) and os.path.getsize(cache_path) > 100:
        return web.FileResponse(cache_path, headers={"Content-Type": "application/zip", "Cache-Control": _dial_cc})

    def _build_once():
        raw_zip = None
        cat = str(item.get("category") or "dial")
        rkey = str(item.get("resKey") or "")
        for cand in (
            os.path.join(STORAGE_DIR, "z", cat, f"{rkey}.zip"),
            os.path.join(STORAGE_DIR, "z", "comm", f"{rkey}.zip"),
            os.path.join(STORAGE_DIR, "z", "diy", f"{rkey}.zip"),
            os.path.join(STORAGE_DIR, "z", "dial", f"{rkey}.zip"),
        ):
            if rkey and os.path.isfile(cand):
                raw_zip = open(cand, "rb").read()
                break
        if not raw_zip and cos_enabled():
            import tempfile
            cand_keys = []
            raw_u = str(item.get("resUrl") or "").strip()
            if raw_u:
                try:
                    import urllib.parse
                    pp = urllib.parse.urlparse(raw_u).path.lstrip("/")
                    if pp.startswith("static/"):
                        pp = pp[len("static/"):]
                    if pp.endswith(".zip"):
                        cand_keys.append(pp)
                except Exception:
                    pass
            if rkey:
                for sub in (cat, "dial", "diy", "comm"):
                    k = f"z/{sub}/{rkey}.zip"
                    if k not in cand_keys:
                        cand_keys.append(k)
            for ck in cand_keys:
                fd, tmp_dl = tempfile.mkstemp(prefix="tovi_sc_", suffix=".zip")
                os.close(fd)
                try:
                    n = cos_sync.download_active_object(ck, tmp_dl)
                    if n and n > 100:
                        with open(tmp_dl, "rb") as fp:
                            raw_zip = fp.read()
                        if raw_zip[:2] == b"PK":
                            break
                        raw_zip = None
                except Exception:
                    pass
                finally:
                    if os.path.isfile(tmp_dl):
                        try:
                            os.remove(tmp_dl)
                        except OSError:
                            pass
        if not raw_zip:
            p_u, fb_u = resolve_url_pair(item.get("resUrl", ""))
            for u in (p_u, fb_u):
                if not u or not u.startswith("http"):
                    continue
                try:
                    req = urllib.request.Request(u, headers={"User-Agent": "ToviDialScaler/1.0"})
                    with urllib.request.urlopen(req, timeout=15) as r:
                        raw_zip = r.read()
                    if raw_zip and len(raw_zip) > 100:
                        break
                except Exception:
                    continue
        if not raw_zip:
            return None
        out_bytes, _ = dial_scaler.scale_dial_zip_bytes(raw_zip, dw, dh)
        os.makedirs(os.path.dirname(cache_path), exist_ok=True)
        with open(cache_path, "wb") as fp:
            fp.write(out_bytes)
        if cos_enabled():
            rel_key = f"z/dial_s/{res_tag}/{item_id}.zip"
            try:
                ok_c, _ = upload_file_to_cos(cache_path, rel_key, "application/zip")
                if ok_c:
                    _record_scaled_variant(item_id, res_tag)
            except Exception:
                pass
        return cache_path

    built = await asyncio.to_thread(_build_once)
    if not built or not os.path.isfile(built):
        return web.json_response({"ok": False, "error": "scale failed"}, status=502)
    return web.FileResponse(built, headers={"Content-Type": "application/zip", "Cache-Control": "public, max-age=86400"})


async def handle_compat_guide(request):
    return web.json_response({"ok": True, **COMPAT_GUIDE_DATA})


def _dry_run_diy_validate(body):
    layout = body.get("layout") if isinstance(body.get("layout"), dict) else None
    if "rawDialConf" in body and body.get("rawDialConf") is not None and (not layout or not layout.get("widgets")):
        raw_conf = body.get("rawDialConf")
        sprites = body.get("customSprites") if isinstance(body.get("customSprites"), dict) else {}
        gifs = body.get("customGifs") if isinstance(body.get("customGifs"), dict) else {}
        assets = set()
        for sk in sprites.keys():
            sn = os.path.basename(str(sk or "").strip())
            if sn:
                assets.add(sn if sn.lower().endswith(".png") else f"{sn}.png")
        for gk in gifs.keys():
            gn = os.path.basename(str(gk or "").strip())
            if gn:
                assets.add(gn if gn.lower().endswith(".gif") else f"{gn}.gif")
        max_dim = max(240, int((layout or {}).get("canvasWidth") or 240), int((layout or {}).get("canvasHeight") or 240))
        ok, errs, parsed = validator.validate_dial_conf_schema(raw_conf, asset_names=assets if assets else None, max_dim=max_dim)
        if not ok:
            return {"ok": False, "errors": errs, "dialConf": parsed, "layerCount": int((parsed or {}).get("LayerNumSum") or 1), "warnings": []}

    layout = body.get("layout") if isinstance(body.get("layout"), dict) else None
    if not layout and body.get("rawDialConf"):
        layout = {
            "rawMode": True,
            "rawDialConf": body.get("rawDialConf") if isinstance(body.get("rawDialConf"), dict) else json.loads(str(body.get("rawDialConf"))),
            "customSprites": body.get("customSprites") or {},
            "customGifs": body.get("customGifs") or {},
        }
    if not layout:
        return {"ok": False, "errors": [{"field": "layout", "line": 1, "message": "缺少 layout 或 rawDialConf"}], "dialConf": None, "layerCount": 1, "warnings": []}

    tmp_dir = os.path.join(STORAGE_DIR, "_tmp_validate")
    os.makedirs(tmp_dir, exist_ok=True)
    tmp_zip = os.path.join(tmp_dir, f"val_{int(time.time()*1000)}_{os.getpid()}.zip")
    try:
        info = build_dial_package({
            "name": str(body.get("name") or "ToviValidate")[:24],
            "asciiName": "ToviValidate",
            "customBgBase64": body.get("customBgBase64") or "",
            "layout": layout,
        }, tmp_zip, None)
        dc = info.get("dialConf") or {}
        return {
            "ok": True,
            "errors": [],
            "dialConf": dc,
            "layerCount": int(dc.get("LayerNumSum") or 1),
            "zipSize": info.get("zipSize", 0),
            "mode": info.get("mode", "layout"),
            "warnings": [],
        }
    except Exception as e:
        return {
            "ok": False,
            "errors": [{"field": "DialConf", "line": 1, "message": str(e)}],
            "dialConf": None,
            "layerCount": 1,
            "warnings": [],
        }
    finally:
        if os.path.isfile(tmp_zip):
            try:
                os.remove(tmp_zip)
            except Exception:
                pass


async def handle_diy_validate(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "errors": [{"field": "body", "line": 1, "message": "invalid json"}]}, status=400)
    res = await asyncio.to_thread(_dry_run_diy_validate, body)
    return web.json_response(res)


async def handle_diy_create(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)

    raw_owner = watch_store.normalize_token(body.get("ownerToken") or request.headers.get("X-Watch-Token"))
    if raw_owner:
        auth_tok, _, auth_err = _check_actor_auth(request, explicit_token=raw_owner)
        if auth_err:
            return auth_err
        owner_token = auth_tok
        ub = account_sanctions.check_upload_banned(STORAGE_DIR, watch_token=owner_token)
        if ub:
            return _upload_ban_block_response(ub)
    else:
        owner_token = ""

    custom_b64 = body.get("customBgBase64") or ""
    layout = body.get("layout") if isinstance(body.get("layout"), dict) else None
    raw_len = len(custom_b64) + (len(json.dumps(layout)) if layout else 0)
    if raw_len > 3_800_000:
        return web.json_response({"ok": False, "error": "payload/images too large (max 3.5MB)"}, status=413)

    res_key, code = reserve_diy_slot()
    raw_name = str(body.get("name") or f"DIY {code}").strip()[:24] or f"DIY {code}"
    if owner_token:
        s_err = await _enforce_safety(owner_token, "diy", raw_name, item_id=code, item_name=raw_name)
        if s_err:
            return s_err

    # Backward compatible watch-app simple payload normalization:
    w_list = body.get("widgets") if isinstance(body.get("widgets"), list) else []
    s_list = body.get("shortcuts") if isinstance(body.get("shortcuts"), list) else []
    show_step = bool(body.get("showStep", False)) or ("step" in w_list)
    show_battery = bool(body.get("showBattery", True)) if "showBattery" in body else (("battery" in w_list) if "widgets" in body else True)
    show_date = bool(body.get("showDate", True)) if "showDate" in body else (("date" in w_list) if "widgets" in body else True)
    show_week = bool(body.get("showWeek", True)) if "showWeek" in body else (("week" in w_list) if "widgets" in body else True)
    app_sc = str(body.get("appShortcut") or (s_list[0] if s_list else "none") or "none")

    cfg = {
        "name": raw_name,
        "asciiName": f"ToviDIY_{res_key}",
        "mode": body.get("mode") if body.get("mode") in ("digital", "pointer", "hybrid") else "digital",
        "bgStyle": str(body.get("bgStyle") or body.get("bg") or "obsidian"),
        "accentColor": str(body.get("accentColor") or body.get("accent") or "#5AD5C0"),
        "multiBg": bool(body.get("multiBg", False)),
        "showDate": show_date,
        "showWeek": show_week,
        "showBattery": show_battery,
        "showStep": show_step,
        "appShortcut": app_sc,
        "customBgBase64": custom_b64,
        "layout": layout,
    }

    out_zip = os.path.join(STORAGE_DIR, "z", "diy", f"{res_key}.zip")
    out_png = os.path.join(STORAGE_DIR, "p", "diy", f"{res_key}.png")

    try:
        info = await asyncio.to_thread(build_dial_package, cfg, out_zip, out_png)
    except Exception as e:
        return web.json_response({"ok": False, "error": f"render failed: {e}"}, status=400)

    preview_url = f"{PUBLIC_BASE}/p/diy/{res_key}.png"
    if cos_enabled():
        cos_ok, cos_res = await asyncio.to_thread(upload_file_to_cos, out_zip, f"z/diy/{res_key}.zip")
        if not cos_ok:
            for lp in (out_zip, out_png):
                if os.path.isfile(lp):
                    try:
                        os.remove(lp)
                    except Exception:
                        pass
            return web.json_response({"ok": False, "error": f"cos upload failed: {cos_res}"}, status=502)
        p_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_png, f"p/diy/{res_key}.png", "image/png")
        if p_ok:
            preview_url = f"{COS_PUBLIC_BASE}/p/diy/{res_key}.png"
        # Keep local hot-cache copies (out_zip, out_png) on disk for zero cold-miss watch download latency.

    visibility = body.get("visibility") if body.get("visibility") in ("public", "private") else "public"
    target_tokens = body.get("targetTokens") or []
    if visibility == "private" and not target_tokens and owner_token:
        target_tokens = [owner_token]

    prof = watch_store.get_profile(STORAGE_DIR, owner_token) if owner_token else None
    default_pub = (prof.get("nickname") if prof else "") or "Tovi 创作者"
    custom_auth_in = str(body.get("author") or "").strip()[:24]
    author_name = custom_auth_in or default_pub
    is_custom_author = bool(custom_auth_in and custom_auth_in != default_pub)

    project_key = ""
    if layout is not None and cos_enabled():
        project_key = f"proj/work/{code}.json"
        proj_blob = json.dumps({"kind": "dial", "name": raw_name, "layout": layout}, ensure_ascii=False).encode("utf-8")
        await asyncio.to_thread(cos_sync.upload_bytes_to_cos, proj_blob, project_key, "application/json")

    if layout is not None:
        wcount = len([w for w in (layout.get("widgets") or []) if isinstance(w, dict) and w.get("visible", True) is not False])
        desc_str = f"自由编排表盘（{wcount} 个控件）· 口令 {code}"
        compact_layout = {k: v for k, v in layout.items() if k not in ("imageBase64", "customSprites", "customGifs")}
        compact_layout["widgets"] = [{k: v for k, v in w.items() if k not in ("imageBase64", "gifBase64")} for w in (layout.get("widgets") or []) if isinstance(w, dict)]
    else:
        mode_label = {"pointer": "指针", "hybrid": "双显"}.get(cfg["mode"], "数字")
        desc_str = f"{mode_label}DIY表盘 · 口令 {code}"
        compact_layout = None

    raw_tags = body.get("tags") if isinstance(body.get("tags"), list) else []
    tags = [str(t).strip()[:16] for t in raw_tags if str(t).strip()][:8] or ["DIY原创"]
    allow_remix = bool(body.get("allowRemix", True))
    allow_web_dl = bool(body.get("allowWebDownload", True))
    remixed_from_id = str(body.get("remixedFromId") or "").strip()[:32]
    remixed_from_author = str(body.get("remixedFromAuthor") or "").strip()[:32]
    ok_pr, credit_price, err_pr = credit_engine.validate_work_price(STORAGE_DIR, owner_token, body.get("creditPrice", 0))
    if not ok_pr:
        return web.json_response({"ok": False, "error": err_pr}, status=400)
    ok_lk, rel_links, removed_links, err_lk = await link_inspector.inspect_and_filter_links(body.get("relatedLinks"))
    if not ok_lk:
        return web.json_response({"ok": False, "error": err_lk}, status=400)
    if rel_links:
        lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links)
        s_lk_err = await _enforce_safety(owner_token, "related_links", lk_txt, item_name=raw_name)
        if s_lk_err:
            return s_lk_err

    item = {
        "id": code,
        "diyCode": code,
        "resKey": res_key,
        "resType": 9,
        "category": "diy",
        "name": raw_name,
        "desc": desc_str,
        "author": author_name,
        "workAuthor": author_name,
        "customAuthor": is_custom_author,
        "sizeKb": max(1, (info["zipSize"] + 1023) // 1024),
        "resUrl": f"{DL_BASE}/diy/{res_key}.zip",
        "previewUrl": preview_url,
        "resolution": str(info.get("resolution") or "240x240"),
        "isCombo": False,
        "visibility": visibility,
        "ownerToken": owner_token,
        "targetTokens": target_tokens,
        "layout": compact_layout,
        "projectKey": project_key,
        "allowRemix": allow_remix,
        "allowWebDownload": allow_web_dl,
        "remixedFromId": remixed_from_id,
        "remixedFromAuthor": remixed_from_author,
        "tags": tags,
        "relatedLinks": rel_links,
        "creditPrice": credit_price,
        "createdAt": int(time.time()),
    }
    with _APP_LOCK:
        diy_list, next_rk = load_diy_state()
        diy_list.insert(0, item)
        save_diy_state(diy_list, max(next_rk, int(res_key) + 1))
    if visibility == "public" and owner_token:
        _fanout_new_work_to_followers(owner_token, item)

    push_results = []
    if target_tokens:
        push_results = watch_store.push_item_to_watches(STORAGE_DIR, item["id"], target_tokens)
        watch_store.record_download(STORAGE_DIR, item["id"], len(target_tokens))
        watch_store.append_push_history(STORAGE_DIR, owner_token, [{"itemId": item["id"], "itemName": raw_name, "category": "diy", "targetTokens": target_tokens}])

    return web.json_response({
        "ok": True,
        "code": code,
        "item": normalize_item(item, caller_tok=owner_token),
        "pushResults": push_results,
    })


def _compile_diy_font_sync(raw_bytes, raw_name, res_key, out_zip, out_png):
    tmp_dir = os.path.join(STORAGE_DIR, "_tmp_font")
    os.makedirs(tmp_dir, exist_ok=True)
    src_tmp = os.path.join(tmp_dir, f"{res_key}_raw.ttf")
    sub_tmp = os.path.join(tmp_dir, f"{res_key}_sub.ttf")
    try:
        with open(src_tmp, "wb") as fp:
            fp.write(raw_bytes)
        if len(raw_bytes) <= 3_850_000:
            use_ttf = src_tmp
        else:
            subset_ttf_for_watch(src_tmp, sub_tmp, level=2)
            if not os.path.exists(sub_tmp) or os.path.getsize(sub_tmp) > 3_850_000:
                subset_ttf_for_watch(src_tmp, sub_tmp, level=1)
            use_ttf = sub_tmp
        with open(use_ttf, "rb") as fp:
            js_bytes = fp.read()
        if len(js_bytes) > 3_950_000:
            raise ValueError("subset font still exceeds 3.9MB watch limit")

        dir_name = f"ToviFont_{res_key}"
        files = {f"{dir_name}/js.ttf": js_bytes}
        latin_bytes = compile_ttf_to_sfon(use_ttf, script="latn")
        vl = verify_sfon(latin_bytes)
        files[f"{dir_name}/latin.lib"] = latin_bytes

        han_glyphs = 0
        han_ttf_for_prev = use_ttf
        try:
            han_bytes = compile_han_sfon_bounded(use_ttf, target_chars=7200, max_bytes=MAX_HAN_SFON_BYTES)
            vh = verify_sfon(han_bytes)
            han_glyphs = vh["glyphs"]
            files[f"{dir_name}/han.lib"] = han_bytes
        except Exception:
            fallback_han = os.path.join(STORAGE_DIR, "_font_cache", "9321.ttf")
            if os.path.isfile(fallback_han):
                han_bytes = compile_han_sfon_bounded(fallback_han, target_chars=7200, max_bytes=MAX_HAN_SFON_BYTES)
                vh = verify_sfon(han_bytes)
                han_glyphs = vh["glyphs"]
                files[f"{dir_name}/han.lib"] = han_bytes
                han_ttf_for_prev = fallback_han

        write_flat_zip(out_zip, files)
        if os.path.getsize(out_zip) > 7_800_000:
            os.remove(out_zip)
            raise ValueError("编译后字体包超出 7.8MB 手表闪存上限")
        render_font_specimen_thumb(raw_name, res_key, han_ttf_for_prev, out_png, latin_ttf_path=use_ttf)
        return {
            "zipSize": os.path.getsize(out_zip),
            "latinGlyphs": vl["glyphs"],
            "hanGlyphs": han_glyphs,
        }
    finally:
        for p in (src_tmp, sub_tmp):
            try:
                if os.path.exists(p):
                    os.remove(p)
            except Exception:
                pass


async def handle_diy_font(request):
    raw_name = ""
    font_bytes = b""
    visibility = "public"
    target_tokens = []
    author_override = ""
    ctype = (request.content_type or "").lower()
    if "multipart/" in ctype:
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name == "name":
                raw_name = (await part.text()).strip()[:20]
            elif part.name == "visibility":
                v = (await part.text()).strip()
                if v in ("public", "private"):
                    visibility = v
            elif part.name == "author":
                author_override = (await part.text()).strip()[:24]
            elif part.name == "file":
                chunks = []
                total = 0
                while True:
                    chunk = await part.read_chunk(65536)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > 18 * 1024 * 1024:
                        return web.json_response({"ok": False, "error": "font file too large (max 18MB)"}, status=413)
                    chunks.append(chunk)
                font_bytes = b"".join(chunks)
    else:
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid payload"}, status=400)
        raw_name = str(body.get("name") or "").strip()[:20]
        if body.get("visibility") in ("public", "private"):
            visibility = body["visibility"]
        if isinstance(body.get("targetTokens"), list):
            target_tokens = [watch_store.normalize_token(x) for x in body["targetTokens"] if watch_store.normalize_token(x)]
        author_override = str(body.get("author") or "").strip()[:24]
        b64 = str(body.get("fontBase64") or "").split(",", 1)[-1]
        if len(b64) > 25_000_000:
            return web.json_response({"ok": False, "error": "font file too large (max 18MB)"}, status=413)
        try:
            font_bytes = base64.b64decode(b64)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid base64"}, status=400)
        if len(font_bytes) > 18 * 1024 * 1024:
            return web.json_response({"ok": False, "error": "font file too large (max 18MB)"}, status=413)

    raw_owner = watch_store.normalize_token(request.headers.get("X-Watch-Token"))
    if raw_owner:
        auth_tok, _, auth_err = _check_actor_auth(request, explicit_token=raw_owner)
        if auth_err:
            return auth_err
        owner_token = auth_tok
        ub = account_sanctions.check_upload_banned(STORAGE_DIR, watch_token=owner_token)
        if ub:
            return _upload_ban_block_response(ub)
    else:
        owner_token = ""

    if owner_token and (raw_name or author_override):
        s_err = await _enforce_safety(owner_token, "font", f"{raw_name}\n{author_override}".strip(), item_name=raw_name)
        if s_err:
            return s_err

    if len(font_bytes) < 1024 or font_bytes[:4] not in (b"\x00\x01\x00\x00", b"true", b"OTTO"):
        return web.json_response({"ok": False, "error": "请上传有效的 .ttf / .otf 字体文件"}, status=400)
    if not validator._sfnt_has_glyf(font_bytes):
        return web.json_response({"ok": False, "error": "该字体不含 TrueType glyf 字形表（可能为 CFF OpenType），请先转为 .ttf 后上传"}, status=400)

    res_key, code = reserve_diy_slot()
    if not raw_name:
        raw_name = f"DIY字体 {code}"

    out_zip = os.path.join(STORAGE_DIR, "z", "diy", f"{res_key}.zip")
    out_png = os.path.join(STORAGE_DIR, "p", "diy", f"{res_key}.png")
    try:
        import font_worker
        info = await font_worker.run_compile_diy_font(font_bytes, raw_name, res_key, out_zip, out_png, STORAGE_DIR)
    except Exception as e:
        st_code = 429 if e.__class__.__name__ == "FontQueueBusyError" else 400
        return web.json_response({"ok": False, "error": str(e) if st_code == 429 else f"font compile failed: {e}"}, status=st_code)

    preview_url = f"{PUBLIC_BASE}/p/diy/{res_key}.png"
    if cos_enabled():
        cos_ok, cos_res = await asyncio.to_thread(upload_file_to_cos, out_zip, f"z/diy/{res_key}.zip")
        if not cos_ok:
            for lp in (out_zip, out_png):
                if os.path.isfile(lp):
                    try:
                        os.remove(lp)
                    except Exception:
                        pass
            return web.json_response({"ok": False, "error": f"cos upload failed: {cos_res}"}, status=502)
        p_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_png, f"p/diy/{res_key}.png", "image/png")
        if p_ok:
            preview_url = f"{COS_PUBLIC_BASE}/p/diy/{res_key}.png"
        # Keep local hot-cache copies (out_zip, out_png) on disk for zero cold-miss watch download latency.

    if visibility == "private" and not target_tokens and owner_token:
        target_tokens = [owner_token]
    prof = watch_store.get_profile(STORAGE_DIR, owner_token) if owner_token else None
    default_pub = (prof.get("nickname") if prof else "") or "Tovi 创作者"
    custom_auth_in = str(author_override or "").strip()[:24]
    author_name = custom_auth_in or default_pub
    is_custom_author = bool(custom_auth_in and custom_auth_in != default_pub)

    item = {
        "id": code,
        "diyCode": code,
        "resKey": res_key,
        "resType": 19,
        "category": "diy",
        "name": raw_name,
        "desc": f"自定义全局字体({info['hanGlyphs']}字) · 口令 {code}",
        "author": author_name,
        "workAuthor": author_name,
        "customAuthor": is_custom_author,
        "sizeKb": max(1, (info["zipSize"] + 1023) // 1024),
        "resUrl": f"{DL_BASE}/diy/{res_key}.zip",
        "previewUrl": preview_url,
        "ownerToken": owner_token,
        "targetTokens": target_tokens,
        "visibility": visibility,
        "tags": ["全局中文", "DIY原创"],
        "isCombo": False,
        "createdAt": int(time.time()),
    }
    with _APP_LOCK:
        diy_list, next_rk = load_diy_state()
        diy_list.insert(0, item)
        save_diy_state(diy_list, max(next_rk, int(res_key) + 1))
    if visibility == "public" and owner_token:
        _fanout_new_work_to_followers(owner_token, item)
    return web.json_response({"ok": True, "code": code, "item": normalize_item(item, caller_tok=owner_token), "stats": info})


async def handle_diy_list(request):
    kind = (request.query.get("type") or "all").strip().lower()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    try:
        page = max(1, int(request.query.get("page") or 1))
    except ValueError:
        page = 1
    try:
        page_size = min(80, max(1, int(request.query.get("pageSize") or request.query.get("limit") or 20)))
    except ValueError:
        page_size = 20

    pool = [x for x in _public_diy_pool() if not beta_channel.is_beta_hidden_for(STORAGE_DIR, x.get("id"), caller_tok)]
    if kind == "dial":
        pool = [x for x in pool if int(x.get("resType") or 0) == 9]
    elif kind == "font":
        pool = [x for x in pool if int(x.get("resType") or 0) == 19]

    total = len(pool)
    start = (page - 1) * page_size
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=caller_tok)
    sliced = [compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map) for x in pool[start:start + page_size]]
    return web.json_response({
        "ok": True,
        "type": kind,
        "page": page,
        "pageSize": page_size,
        "hasMore": (start + len(sliced)) < total,
        "total": total,
        "items": sliced,
    })


async def handle_diy_lookup(request):
    code = request.match_info.get("code", "").strip().upper()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=caller_tok)
    if code == "RECENT":
        visible = [x for x in load_diy_index() if _can_caller_view_item(x, caller_tok)][:15]
        return web.json_response({"ok": True, "items": [compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map) for x in visible]})
    for x in load_diy_index():
        if x["id"].upper() == code:
            if not _can_caller_view_item(x, caller_tok):
                return web.json_response({"ok": False, "error": "私密 DIY 口令仅作者及推送手表可查看"}, status=403)
            return web.json_response({"ok": True, "item": normalize_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map)})
    return web.json_response({"ok": False, "error": "diy code not found"}, status=404)


def _maybe_browser_s3_redirect(request, s3_key: str):
    """For standard web browsers (GET + Mozilla UA), 302-redirect heavy binary downloads
    directly to Bitiful/S3 CDN (presigned V2 URL if private, public URL if public) at 4.5+ MB/s,
    offloading origin bandwidth 100% for smartwatch clients (xtc/XTCWatch/empty UA stay direct 200)."""
    if request.method != "GET" or not cos_sync.s3_enabled():
        return None
    if request.query.get("direct") == "1":
        return None
    ua = str(request.headers.get("User-Agent") or "")
    ua_low = ua.lower()
    if "mozilla/" not in ua_low or "xtc" in ua_low or "tovi" in ua_low:
        return None
    key = str(s3_key or "").lstrip("/")
    if not key:
        return None
    try:
        if cos_sync.is_s3_public_ready_nonblocking() or not cos_sync.s3_is_private():
            target_url = cos_sync.s3_public_url_for_key(key)
        else:
            target_url = cos_sync.sign_s3_get_url(key, expires=3600, quantize_sec=600)
        if not target_url:
            return None
        return web.Response(
            status=302,
            headers={
                "Location": target_url,
                "Cache-Control": "no-store",
                "Access-Control-Allow-Origin": "*",
                "X-Offload-CDN": "s3-302",
            },
        )
    except Exception:
        return None


async def handle_static_asset(request, kind):
    cat = request.match_info.get("cat", "").strip().lower()
    fn = request.match_info.get("filename", "").strip()
    if cat not in ALLOWED_CATS or not SAFE_NAME_RE.match(fn):
        return web.Response(status=404, text="not found")
    if kind == "z":
        redir = _maybe_browser_s3_redirect(request, f"z/{cat}/{fn}")
        if redir is not None:
            return redir
    target = os.path.join(STORAGE_DIR, kind, cat, fn)
    if not os.path.isfile(target) and cos_enabled():
        try:
            os.makedirs(os.path.dirname(target), exist_ok=True)
            await asyncio.to_thread(cos_sync.download_active_object, f"{kind}/{cat}/{fn}", target)
        except Exception:
            pass
    if not os.path.isfile(target):
        if kind == "p":
            fb_logo = os.path.join(WEB_DIR, "assets", "logo_128.png")
            if os.path.isfile(fb_logo):
                resp = web.FileResponse(fb_logo)
                resp.headers["Cache-Control"] = "public, max-age=300"
                resp.headers["Content-Type"] = "image/png"
                return resp
        return web.Response(status=404, text="not found")
    resp = web.FileResponse(target)
    resp.headers["Cache-Control"] = "public, max-age=3600"
    if kind == "z":
        resp.headers["Content-Type"] = "application/zip"
    elif kind == "p":
        resp.headers["Content-Type"] = "image/png"
    return resp


def _ensure_watch_thumb(cat, fn):
    thumb_dir = os.path.join(STORAGE_DIR, "p", "_thumb", cat)
    thumb_path = os.path.join(thumb_dir, fn)
    src_path = os.path.join(STORAGE_DIR, "p", cat, fn)
    if os.path.isfile(thumb_path):
        try:
            if not os.path.isfile(src_path) or os.path.getmtime(thumb_path) >= os.path.getmtime(src_path):
                return thumb_path
        except Exception:
            return thumb_path
    if not os.path.isfile(src_path) and cos_enabled():
        try:
            os.makedirs(os.path.dirname(src_path), exist_ok=True)
            cos_sync.download_active_object(f"p/{cat}/{fn}", src_path)
        except Exception:
            pass
    use_src = src_path if os.path.isfile(src_path) else os.path.join(WEB_DIR, "assets", "logo_128.png")
    if not os.path.isfile(use_src):
        return ""
    try:
        from PIL import Image
        os.makedirs(thumb_dir, exist_ok=True)
        with Image.open(use_src) as im:
            im = im.convert("RGBA")
            w, h = im.size
            if w != h:
                side = min(w, h)
                left = (w - side) // 2
                top = (h - side) // 2
                im = im.crop((left, top, left + side, top + side))
            im = im.resize((72, 72), Image.Resampling.LANCZOS)
            try:
                im_q = im.quantize(colors=128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            except Exception:
                im_q = im
            tmp_p = thumb_path + f".{os.getpid()}.tmp"
            im_q.save(tmp_p, format="PNG", optimize=True)
            os.replace(tmp_p, thumb_path)
        return thumb_path
    except Exception:
        return use_src


async def handle_static_thumb(request):
    cat = request.match_info.get("cat", "").strip().lower()
    fn = request.match_info.get("filename", "").strip()
    if cat not in ALLOWED_CATS or not SAFE_NAME_RE.match(fn):
        return web.Response(status=404, text="not found")
    target = await asyncio.to_thread(_ensure_watch_thumb, cat, fn)
    if not target or not os.path.isfile(target):
        return web.Response(status=404, text="not found")
    resp = web.FileResponse(target)
    resp.headers["Cache-Control"] = "public, max-age=86400"
    resp.headers["Content-Type"] = "image/png"
    return resp


def _render_album_jpg(cat, stem, out_jpg):
    os.makedirs(os.path.dirname(out_jpg), exist_ok=True)
    zip_candidates = [
        os.path.join(STORAGE_DIR, "z", cat, f"{stem}.zip"),
        os.path.join(STORAGE_DIR, "z", "comm", f"{stem}.zip"),
        os.path.join(STORAGE_DIR, "z", "diy", f"{stem}.zip"),
    ]
    png_candidates = [
        os.path.join(STORAGE_DIR, "p", cat, f"{stem}.png"),
        os.path.join(STORAGE_DIR, "p", "comm", f"{stem}.png"),
        os.path.join(STORAGE_DIR, "p", "diy", f"{stem}.png"),
    ]
    zip_path = next((p for p in zip_candidates if os.path.isfile(p)), "")
    png_path = next((p for p in png_candidates if os.path.isfile(p)), "")

    tmp_dl = ""
    if not zip_path and not png_path and cos_enabled():
        tmp_dir = os.path.join(STORAGE_DIR, "_tmp_album")
        os.makedirs(tmp_dir, exist_ok=True)
        for obj_key in (f"z/{cat}/{stem}.zip", f"z/comm/{stem}.zip", f"z/diy/{stem}.zip"):
            try:
                cand_tmp = os.path.join(tmp_dir, f"{cat}_{stem}.zip")
                cos_sync.download_active_object(obj_key, cand_tmp)
                if os.path.isfile(cand_tmp):
                    zip_path = cand_tmp
                    tmp_dl = cand_tmp
                    break
            except Exception:
                pass
        if not zip_path:
            for obj_key in (f"p/{cat}/{stem}.png", f"p/comm/{stem}.png", f"p/diy/{stem}.png"):
                try:
                    cand_tmp = os.path.join(tmp_dir, f"{cat}_{stem}.png")
                    cos_sync.download_active_object(obj_key, cand_tmp)
                    if os.path.isfile(cand_tmp):
                        png_path = cand_tmp
                        tmp_dl = cand_tmp
                        break
                except Exception:
                    pass

    raw_bytes = None
    if zip_path and os.path.isfile(zip_path):
        try:
            with zipfile.ZipFile(zip_path, "r") as zf:
                names = zf.namelist()
                lower_map = {n.lower(): n for n in names}
                candidates = [
                    "wallpaper.jpg",
                    "wallpaper.png",
                    "preview_main.jpg",
                    "preview_main.png",
                    "ic_bg.png",
                    "ic_bg_0.png",
                    "bg.png",
                    "bg.jpg",
                ]
                chosen = None
                for c in candidates:
                    if c in lower_map:
                        chosen = lower_map[c]
                        break
                if not chosen:
                    for n in names:
                        if n.lower().endswith((".jpg", ".jpeg", ".png")):
                            chosen = n
                            break
                if chosen:
                    raw_bytes = zf.read(chosen)
        except Exception:
            raw_bytes = None
    try:
        if raw_bytes is not None:
            im = Image.open(io.BytesIO(raw_bytes))
        elif png_path and os.path.isfile(png_path):
            im = Image.open(png_path)
        else:
            return False
        im = im.convert("RGB")
        if im.size != (240, 240):
            im = ImageOps.fit(im, (240, 240), method=Image.Resampling.LANCZOS)
        tmp = out_jpg + ".tmp"
        im.save(tmp, format="JPEG", quality=84, optimize=False, progressive=False, subsampling=2)
        os.replace(tmp, out_jpg)
        return True
    finally:
        if tmp_dl and os.path.isfile(tmp_dl):
            try:
                os.remove(tmp_dl)
            except Exception:
                pass


async def handle_album_image(request):
    cat = request.match_info.get("cat", "").strip().lower()
    fn = request.match_info.get("filename", "").strip()
    is_direct_media = cat in ("comments", "cfeedback", "pbg")
    if cat not in ALLOWED_CATS or not SAFE_NAME_RE.match(fn):
        return web.Response(status=404, text="not found")
    if is_direct_media:
        if not fn.lower().endswith((".jpg", ".jpeg", ".png")):
            return web.Response(status=404, text="not found")
        cache_path = os.path.join(STORAGE_DIR, "img", cat, fn)
        if not os.path.isfile(cache_path) and cos_enabled():
            try:
                os.makedirs(os.path.dirname(cache_path), exist_ok=True)
                await asyncio.to_thread(cos_sync.download_active_object, f"img/{cat}/{fn}", cache_path)
            except Exception:
                pass
        if not os.path.isfile(cache_path):
            return web.Response(status=404, text="not found")
        resp = web.FileResponse(cache_path)
        resp.headers["Cache-Control"] = "public, max-age=86400"
        resp.headers["Content-Type"] = "image/png" if fn.lower().endswith(".png") else "image/jpeg"
        return resp
    if not fn.endswith(".jpg"):
        return web.Response(status=404, text="not found")
    stem = fn[:-4]
    cache_path = os.path.join(STORAGE_DIR, "img", cat, fn)
    if not os.path.isfile(cache_path):
        ok = await asyncio.to_thread(_render_album_jpg, cat, stem, cache_path)
        if not ok or not os.path.isfile(cache_path):
            return web.Response(status=404, text="not found")
    resp = web.FileResponse(cache_path)
    resp.headers["Cache-Control"] = "public, max-age=3600"
    resp.headers["Content-Type"] = "image/jpeg"
    return resp


async def handle_watch_register(request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    req_did = str(body.get("watchId") or body.get("deviceId") or request.headers.get("X-Watch-Device") or "").strip()
    sus_pre = account_sanctions.check_account_suspended(STORAGE_DIR, device_id=req_did) if req_did else None
    if sus_pre:
        return _suspension_block_response(sus_pre)
    w = watch_store.register_watch(
        STORAGE_DIR,
        watch_id=req_did,
        model=body.get("model") or "W317",
        firmware=body.get("firmware") or "",
    )
    sus_post = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=w.get("token"), device_id=w.get("deviceId") or req_did)
    if sus_post:
        return _suspension_block_response(sus_post)
    return web.json_response({"ok": True, "watch": _enrich_self_watch(w)})


def _check_web_auth(request):
    """Verify X-Watch-Token + X-Web-Session for Web mutations."""
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if not tok or not watch_store.get_watch_by_token(STORAGE_DIR, tok):
        return "", None, web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
    sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=tok)
    if sus:
        return "", None, _suspension_block_response(sus)
    sid = (request.headers.get("X-Web-Session") or "").strip()
    if not watch_store.verify_web_session(STORAGE_DIR, tok, sid):
        return "", None, web.json_response(
            {"ok": False, "requireAuth": True, "error": "登录会话已过期或未验证，请重新绑定验证"},
            status=401,
        )
    return tok, sid, None


def _check_actor_auth(request, explicit_token=""):
    """Verify caller identity: valid X-Web-Session OR matching X-Watch-Device OR non-MFA watch token."""
    tok = watch_store.normalize_token(explicit_token or request.headers.get("X-Watch-Token") or request.query.get("token"))
    dev = (request.headers.get("X-Watch-Device") or request.headers.get("X-Device-Id") or request.query.get("deviceId") or "").strip()
    w = watch_store.get_watch_by_token(STORAGE_DIR, tok) if tok else None
    sus = account_sanctions.check_account_suspended(
        STORAGE_DIR,
        watch_token=tok,
        device_id=dev or (str(w.get("deviceId") or "") if w else ""),
    )
    if sus:
        return "", None, _suspension_block_response(sus)
    if not tok or not w:
        return "", None, web.json_response({"ok": False, "error": "请先绑定有效手表令牌"}, status=401)
    sid = (request.headers.get("X-Web-Session") or "").strip()
    if sid and watch_store.verify_web_session(STORAGE_DIR, tok, sid):
        return tok, sid, None
    if dev and watch_store.verify_watch_device(STORAGE_DIR, tok, dev):
        return tok, None, None
    has_email, _, has_totp, _ = watch_store.get_watch_security_flags(STORAGE_DIR, tok)
    if has_email or has_totp:
        return "", None, web.json_response(
            {"ok": False, "requireAuth": True, "error": "该手表已开启安全保护，请先完成身份验证"},
            status=401,
        )
    return tok, None, None


async def handle_watch_bind(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    raw_tok = watch_store.normalize_token(body.get("token") or "")
    sid = str(body.get("sessionToken") or request.headers.get("X-Web-Session") or "").strip()
    qr_ticket = str(body.get("qrTicket") or "").strip()

    # Path 1: Resume existing verified web session
    if raw_tok and sid and watch_store.verify_web_session(STORAGE_DIR, raw_tok, sid):
        sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=raw_tok)
        if sus:
            return _suspension_block_response(sus)
        w = watch_store.get_watch_by_token(STORAGE_DIR, raw_tok)
        if not w:
            return web.json_response({"ok": False, "error": "手表账号不存在"}, status=404)
        return web.json_response({"ok": True, "watch": _enrich_self_watch(w), "sessionToken": sid})

    # Path 2: Mandatory 1-Minute Rotating QR Ticket (raw manual token input is strictly forbidden!)
    if not qr_ticket:
        return web.json_response({
            "ok": False,
            "qrRequired": True,
            "error": "出于安全考量已禁止手动输入识别令牌登录，请使用摄像头扫描手表端 1 分钟动态二维码，或使用已设置的账号密码登录",
        }, status=403)

    ok_t, err_t, tok = watch_store.consume_qr_ticket(STORAGE_DIR, qr_ticket, expected_token=raw_tok)
    if not ok_t:
        return web.json_response({"ok": False, "qrExpired": True, "error": err_t}, status=401)
    w = watch_store.get_watch_by_token(STORAGE_DIR, tok)
    if not w:
        return web.json_response({"ok": False, "error": "未找到对应手表账号"}, status=404)
    sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=tok, device_id=str(w.get("deviceId") or ""))
    if sus:
        return _suspension_block_response(sus)
    has_email, _, has_totp, _ = watch_store.get_watch_security_flags(STORAGE_DIR, tok)
    if has_email or has_totp:
        ch = watch_store.create_login_challenge(STORAGE_DIR, tok)
        prof_m = watch_store.get_profile(STORAGE_DIR, tok) or {}
        w_name = str(prof_m.get("nickname") or w.get("alias") or "").strip()
        w_model = str(w.get("model") or "").strip()
        w_disp = f"{w_name} ({w_model})" if (w_name and w_model and w_model not in w_name) else (w_name or w_model or watch_store.public_id_for_token(STORAGE_DIR, tok))
        return web.json_response({
            "ok": False,
            "requireAuth": True,
            "challengeId": ch["challengeId"],
            "watchName": w_disp,
            "publicId": watch_store.public_id_for_token(STORAGE_DIR, tok),
            "requireEmail": ch["requireEmail"],
            "maskedEmail": ch["maskedEmail"],
            "requireTotp": ch["requireTotp"],
            "error": "扫码通过，该手表已开启安全保护，请完成身份验证",
        })
    new_sid = watch_store.create_web_session(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "watch": _enrich_self_watch(w), "sessionToken": new_sid})


async def handle_watch_qr_ticket(request):
    """Watch calls this every 60s to rotate the 1-minute one-time QR verification code (watch token stays unchanged)."""
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    tinfo = watch_store.create_qr_ticket(STORAGE_DIR, tok, ttl_sec=60)
    if not tinfo:
        return web.json_response({"ok": False, "error": "手表账号未注册"}, status=404)
    ticket = tinfo["ticket"]
    return web.json_response({
        "ok": True,
        "ticket": ticket,
        "ttl": tinfo["ttl"],
        "expiresAt": tinfo["expiresAt"],
        "qrUrl": f"{PUBLIC_BASE}/api/v1/qr-dynamic/{ticket}.png",
    })


async def handle_qr_dynamic_png(request):
    ticket = request.match_info.get("ticket", "").replace(".png", "").strip()
    if not ticket or len(ticket) < 8:
        return web.Response(status=404, text="invalid ticket")
    url = f"{PUBLIC_BASE}/?qrb={ticket}"

    def _render():
        qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=6, border=2)
        qr.add_data(url)
        qr.make(fit=True)
        img = qr.make_image(fill_color="#111115", back_color="#FFFFFF").convert("RGB")
        img = img.resize((180, 180), Image.Resampling.NEAREST)
        buf = io.BytesIO()
        img.save(buf, format="PNG", optimize=True)
        return buf.getvalue()

    png_data = await asyncio.to_thread(_render)
    return web.Response(body=png_data, content_type="image/png", headers={"Cache-Control": "no-store, max-age=0"})


async def handle_profile_password_set(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    acc = str(body.get("accountName") or "").strip()
    pwd = str(body.get("password") or "")
    ok, msg = watch_store.set_account_password(STORAGE_DIR, tok, acc, pwd)
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    prof = watch_store.get_profile(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "message": msg, "profile": _present_profile(prof)})


async def handle_auth_password_login(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    ident = str(body.get("account") or body.get("identifier") or "").strip()
    pwd = str(body.get("password") or "")
    ip = (request.headers.get("X-Forwarded-For") or request.remote or "").split(",")[0].strip()
    ok, msg, w = watch_store.verify_account_password(STORAGE_DIR, ident, pwd, ip=ip)
    if not ok or not w:
        return web.json_response({"ok": False, "error": msg or "登录失败"}, status=401)
    tok = w["token"]
    sus = account_sanctions.check_account_suspended(
        STORAGE_DIR, watch_token=tok, device_id=str(w.get("deviceId") or ""), username=ident, email=ident
    )
    if sus:
        return _suspension_block_response(sus)
    has_email, _, has_totp, _ = watch_store.get_watch_security_flags(STORAGE_DIR, tok)
    if has_email or has_totp:
        ch = watch_store.create_login_challenge(STORAGE_DIR, tok)
        prof_m = watch_store.get_profile(STORAGE_DIR, tok) or {}
        w_name = str(prof_m.get("nickname") or w.get("alias") or "").strip()
        w_model = str(w.get("model") or "").strip()
        w_disp = f"{w_name} ({w_model})" if (w_name and w_model and w_model not in w_name) else (w_name or w_model or watch_store.public_id_for_token(STORAGE_DIR, tok))
        return web.json_response({
            "ok": False,
            "requireAuth": True,
            "challengeId": ch["challengeId"],
            "watchName": w_disp,
            "publicId": watch_store.public_id_for_token(STORAGE_DIR, tok),
            "requireEmail": ch["requireEmail"],
            "maskedEmail": ch["maskedEmail"],
            "requireTotp": ch["requireTotp"],
            "error": "账号密码验证通过，请继续完成邮箱/2FA 二次验证",
        })
    new_sid = watch_store.create_web_session(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "watch": _enrich_self_watch(w), "sessionToken": new_sid})


async def handle_watch_login_request(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    raw_tok = body.get("token") or body.get("bindCode") or ""
    sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=raw_tok)
    if sus:
        return _suspension_block_response(sus)
    ip = (request.headers.get("X-Forwarded-For") or request.remote or "").split(",")[0].strip()
    ua = request.headers.get("User-Agent") or ""
    ok, msg, info = watch_store.create_watch_login_request(STORAGE_DIR, raw_tok, ip=ip, user_agent=ua, ttl_sec=90)
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    return web.json_response({"ok": True, "message": msg, **info})


async def handle_watch_login_poll(request):
    req_id = (request.query.get("reqId") or "").strip()
    raw_tok = (request.query.get("token") or "").strip()
    status, msg, tok = watch_store.poll_watch_login_request(STORAGE_DIR, req_id, raw_token=raw_tok)
    if status == "pending":
        return web.json_response({"ok": True, "status": "pending", "message": msg})
    if status != "approved" or not tok:
        return web.json_response({"ok": False, "status": status, "error": msg})
    w = watch_store.get_watch_by_token(STORAGE_DIR, tok)
    if not w:
        return web.json_response({"ok": False, "status": "expired", "error": "手表账号不存在"}, status=404)
    has_email, _, has_totp, _ = watch_store.get_watch_security_flags(STORAGE_DIR, tok)
    if has_email or has_totp:
        ch = watch_store.create_login_challenge(STORAGE_DIR, tok)
        prof_m = watch_store.get_profile(STORAGE_DIR, tok) or {}
        w_name = str(prof_m.get("nickname") or w.get("alias") or "").strip()
        w_model = str(w.get("model") or "").strip()
        w_disp = f"{w_name} ({w_model})" if (w_name and w_model and w_model not in w_name) else (w_name or w_model or watch_store.public_id_for_token(STORAGE_DIR, tok))
        return web.json_response({
            "ok": False,
            "status": "approved",
            "requireAuth": True,
            "challengeId": ch["challengeId"],
            "watchName": w_disp,
            "publicId": watch_store.public_id_for_token(STORAGE_DIR, tok),
            "requireEmail": ch["requireEmail"],
            "maskedEmail": ch["maskedEmail"],
            "requireTotp": ch["requireTotp"],
            "error": "手表已确认授权，该账号开启了邮箱/2FA 安全保护，请继续完成验证",
        })
    new_sid = watch_store.create_web_session(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "status": "approved", "watch": _enrich_self_watch(w), "sessionToken": new_sid})


async def handle_watch_login_pending(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    req = watch_store.get_pending_watch_login_request(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "pending": req})


async def handle_watch_login_respond(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    req_id = str(body.get("reqId") or "").strip()
    approve = bool(body.get("approve"))
    lock_5m = bool(body.get("lock5m"))
    ok, msg = watch_store.respond_watch_login_request(STORAGE_DIR, tok, req_id, approve=approve, lock_5m=lock_5m)
    return web.json_response({"ok": ok, "message": msg, "error": "" if ok else msg})


def _extract_headframe_overlay_png_sync(item_obj):
    item_id = str(item_obj.get("id") or "")
    rk = str(item_obj.get("resKey") or "")
    cat = str(item_obj.get("category") or "headframe")
    cache_dir = os.path.join(STORAGE_DIR, "_hf_cache")
    os.makedirs(cache_dir, exist_ok=True)
    cache_path = os.path.join(cache_dir, f"{re.sub(r'[^A-Za-z0-9_.-]', '_', item_id)}.png")
    if os.path.isfile(cache_path) and os.path.getsize(cache_path) > 100:
        return cache_path
    zip_bytes = None
    for cand in (
        os.path.join(STORAGE_DIR, "z", cat, f"{rk}.zip"),
        os.path.join(STORAGE_DIR, "z", "headframe", f"{rk}.zip"),
        os.path.join(STORAGE_DIR, "z", "comm", f"{rk}.zip"),
        os.path.join(STORAGE_DIR, "z", "diy", f"{rk}.zip"),
    ):
        if os.path.isfile(cand):
            with open(cand, "rb") as fp:
                zip_bytes = fp.read()
            break
    if not zip_bytes:
        raw_u = str(item_obj.get("resUrl") or "")
        if raw_u:
            u1, u2 = resolve_url_pair(raw_u)
            for u in (u1, u2):
                if not u:
                    continue
                try:
                    req = urllib.request.Request(u, headers={"User-Agent": "ToviHF/4.5"})
                    with urllib.request.urlopen(req, timeout=12) as resp:
                        zip_bytes = resp.read()
                    if zip_bytes:
                        break
                except Exception:
                    continue
    if not zip_bytes:
        # Fallback: try local/remote preview PNG directly (e.g. community headframes)
        for pcand in (
            os.path.join(STORAGE_DIR, "p", cat, f"{rk}.png"),
            os.path.join(STORAGE_DIR, "p", "headframe", f"{rk}.png"),
            os.path.join(STORAGE_DIR, "p", "comm", f"{rk}.png"),
            os.path.join(STORAGE_DIR, "p", "diy", f"{rk}.png"),
        ):
            if os.path.isfile(pcand):
                try:
                    with Image.open(pcand) as pim:
                        pim = pim.convert("RGBA").resize((130, 130), Image.Resampling.LANCZOS)
                        pim.save(cache_path, format="PNG", optimize=True)
                        return cache_path
                except Exception:
                    pass
        prev_u = str(item_obj.get("previewUrl") or item_obj.get("thumbUrl") or "")
        if prev_u:
            pu1, pu2 = resolve_url_pair(prev_u)
            for pu in (pu1, pu2):
                if not pu:
                    continue
                try:
                    req = urllib.request.Request(pu, headers={"User-Agent": "ToviHF/4.5"})
                    with urllib.request.urlopen(req, timeout=12) as resp:
                        pbytes = resp.read()
                    if pbytes:
                        with Image.open(io.BytesIO(pbytes)) as pim:
                            pim = pim.convert("RGBA").resize((130, 130), Image.Resampling.LANCZOS)
                            pim.save(cache_path, format="PNG", optimize=True)
                            return cache_path
                except Exception:
                    continue
        return ""
    try:
        with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
            pngs = [n for n in zf.namelist() if n.lower().endswith(".png") and not n.startswith("__MACOSX/")]
            if not pngs:
                return ""
            best_im = None
            best_area = -1
            for pn in pngs:
                try:
                    with Image.open(io.BytesIO(zf.read(pn))) as im:
                        im.load()
                        w, h = im.size
                        if w * h > best_area:
                            best_area = w * h
                            best_im = im.convert("RGBA")
                except Exception:
                    continue
            if not best_im:
                return ""
            best_im = best_im.resize((130, 130), Image.Resampling.LANCZOS)
            best_im.save(cache_path, format="PNG", optimize=True)
            return cache_path
    except Exception:
        return ""


async def handle_headframe_overlay_png(request):
    raw_id = request.match_info.get("item_id", "").replace(".png", "").strip()
    amap = _all_items_map()
    it = amap.get(raw_id)
    if not it:
        for cand in amap.values():
            if int(cand.get("resType") or 0) == 8 and str(cand.get("resKey") or "") == raw_id:
                it = cand
                break
    if not it or int(it.get("resType") or 0) != 8:
        return web.Response(status=404, text="headframe not found")
    cp = await asyncio.to_thread(_extract_headframe_overlay_png_sync, it)
    if not cp or not os.path.isfile(cp):
        return web.Response(status=404, text="overlay unavailable")
    return web.FileResponse(cp, headers={"Content-Type": "image/png", "Cache-Control": "public, max-age=604800"})


async def handle_headframes_list(request):
    amap = _all_items_map()
    out = []
    for iid, it in amap.items():
        if int(it.get("resType") or 0) != 8:
            continue
        if it.get("visibility", "public") != "public":
            continue
        p_u, _ = resolve_url_pair(str(it.get("previewUrl") or it.get("thumbUrl") or ""))
        out.append({
            "id": iid,
            "resKey": str(it.get("resKey") or ""),
            "name": str(it.get("name") or "头像框"),
            "frameUrl": f"{PUBLIC_BASE}/api/v1/headframe/overlay/{iid}.png",
            "thumbUrl": p_u,
        })
    out.sort(key=lambda x: x["name"])
    return web.json_response({"ok": True, "items": out})


async def handle_profile_headframe_post(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "请求数据格式异常，请重试"}, status=400)
    source = str(body.get("source") or "manual").strip()[:24]
    mode = str(body.get("mode") or "").strip().lower()
    cur_prof = watch_store.get_profile(STORAGE_DIR, tok) or {}
    cur_mode = str(cur_prof.get("headframeMode") or "official")

    # 1. Explicit turn-off headframe
    if body.get("clear") or mode == "off":
        prof = watch_store.update_profile(
            STORAGE_DIR, tok, headframe_id="", headframe_url="", headframe_name="", headframe_source="off", headframe_mode="off"
        )
        return web.json_response({"ok": True, "message": "已关闭头像框显示", "profile": _present_profile(prof)})

    # 2. Restore official XTC default headframe
    if mode == "official":
        off_u = str(cur_prof.get("officialHeadframeUrl") or "")
        prof = watch_store.update_profile(
            STORAGE_DIR,
            tok,
            headframe_id="official_xtc" if off_u else "",
            headframe_url=off_u,
            headframe_name="手表系统默认头像框" if off_u else "",
            headframe_source="official",
            headframe_mode="official",
        )
        return web.json_response({
            "ok": True,
            "message": "已恢复手表系统默认头像框（打开手表将自动同步最新系统头像框）",
            "profile": _present_profile(prof),
        })

    # If watch auto-sync fires while user explicitly disabled headframes, respect user's off preference
    if source == "watch_sync" and cur_mode == "off":
        return web.json_response({"ok": True, "synced": False, "profile": _present_profile(cur_prof)})

    req_id = str(body.get("itemId") or "").strip()
    req_rk = str(body.get("resKey") or "").strip()
    amap = _all_items_map()
    target = amap.get(req_id) if req_id else None
    if not target and req_rk:
        for cand in amap.values():
            if int(cand.get("resType") or 0) == 8 and str(cand.get("resKey") or "") == req_rk:
                target = cand
                break
    if not target or int(target.get("resType") or 0) != 8:
        if source == "watch_sync":
            return web.json_response({"ok": True, "synced": False, "profile": _present_profile(cur_prof)})
        return web.json_response({"ok": False, "error": "未找到对应的商店头像框"}, status=404)
    iid = str(target.get("id") or "")
    hf_url = f"{PUBLIC_BASE}/api/v1/headframe/overlay/{iid}.png"
    hf_name = str(target.get("name") or "头像框")
    await asyncio.to_thread(_extract_headframe_overlay_png_sync, target)
    prof = watch_store.update_profile(
        STORAGE_DIR,
        tok,
        headframe_id=iid,
        headframe_url=hf_url,
        headframe_name=hf_name,
        headframe_source=source,
        headframe_mode="manual",
    )
    return web.json_response({
        "ok": True,
        "synced": True,
        "message": f"已佩戴头像框「{hf_name}」",
        "headframeUrl": hf_url,
        "headframeId": iid,
        "headframeName": hf_name,
        "profile": _present_profile(prof),
    })


async def handle_profile_official_headframe_upload(request):
    """Receive the user's native XTC official headframe PNG from xtcMod.getAvatarFrame and cache it for global display."""
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    cur_prof = watch_store.get_profile(STORAGE_DIR, tok) or {}
    cur_mode = str(cur_prof.get("headframeMode") or "official")
    raw_bytes = b""
    ctype = (request.content_type or "").lower()
    if "multipart/" in ctype:
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name in ("file", "image", "frame"):
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > 2 * 1024 * 1024:
                        return web.json_response({"ok": False, "error": "官方头像框文件过大"}, status=400)
                    chunks.append(ch)
                raw_bytes = b"".join(chunks)
                break
    else:
        try:
            body = await _read_json_body(request)
        except Exception:
            return web.json_response({"ok": False, "error": "官方头像框数据解析失败"}, status=400)
        b64 = str(body.get("imageBase64") or body.get("data") or "").strip()
        if "," in b64 and b64.startswith("data:"):
            b64 = b64.split(",", 1)[1]
        if b64:
            try:
                raw_bytes = base64.b64decode(b64)
            except Exception:
                return web.json_response({"ok": False, "error": "官方头像框编码无效"}, status=400)
    if not raw_bytes or len(raw_bytes) < 64:
        return web.json_response({"ok": False, "error": "未收到有效的官方头像框图片"}, status=400)
    odir = os.path.join(STORAGE_DIR, "_hf_official")
    os.makedirs(odir, exist_ok=True)
    pub_id = watch_store.public_id_for_token(STORAGE_DIR, tok)
    safe_fn = f"{re.sub(r'[^A-Za-z0-9_-]', '_', pub_id)}.png"
    out_path = os.path.join(odir, safe_fn)
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im = im.convert("RGBA").resize((130, 130), Image.Resampling.LANCZOS)
            im.save(out_path, format="PNG", optimize=True)
    except Exception:
        return web.json_response({"ok": False, "error": "无法解析官方头像框 PNG"}, status=400)
    ver_tag = int(time.time())
    off_url = f"{PUBLIC_BASE}/api/v1/headframe/official/{safe_fn}?v={ver_tag}"
    if cur_mode == "official":
        prof = watch_store.update_profile(
            STORAGE_DIR,
            tok,
            headframe_id="official_xtc",
            headframe_url=off_url,
            headframe_name="手表系统默认头像框",
            headframe_source="official",
            headframe_mode="official",
            official_headframe_url=off_url,
        )
    else:
        prof = watch_store.update_profile(
            STORAGE_DIR, tok, official_headframe_url=off_url
        )
    return web.json_response({
        "ok": True,
        "applied": cur_mode == "official",
        "officialHeadframeUrl": off_url,
        "profile": _present_profile(prof),
    })


async def handle_official_headframe_png(request):
    fname = os.path.basename(request.match_info.get("fname", "").strip())
    if not fname.endswith(".png") or not SAFE_NAME_RE.match(fname):
        return web.Response(status=404, text="not found")
    p = os.path.join(STORAGE_DIR, "_hf_official", fname)
    if not os.path.isfile(p):
        return web.Response(status=404, text="not found")
    return web.FileResponse(p, headers={"Content-Type": "image/png", "Cache-Control": "public, max-age=3600"})


async def handle_reports_meta(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token") or "")
    if not tok:
        sid = (request.headers.get("X-Web-Session") or request.cookies.get("tovi_session") or "").strip()
        if sid:
            sess = watch_store.get_web_session(STORAGE_DIR, sid)
            if sess:
                tok = watch_store.normalize_token(sess.get("activeToken") or "")
    credit = report_store.get_report_credit(STORAGE_DIR, tok) if tok else {"maliciousCount": 0, "banned": False}
    return web.json_response({
        "ok": True,
        "themeReasons": report_store.THEME_REPORT_REASONS,
        "rpkReasons": report_store.RPK_REPORT_REASONS,
        "appealCategories": report_store.APPEAL_CATEGORIES,
        "credit": credit,
    })


async def handle_report_evidence_upload(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    raw_bytes = b""
    ctype = (request.content_type or "").lower()
    if "multipart/" in ctype:
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name in ("file", "image", "evidence"):
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > 6 * 1024 * 1024:
                        return web.json_response({"ok": False, "error": "证据图片不能超过 6MB"}, status=400)
                    chunks.append(ch)
                raw_bytes = b"".join(chunks)
                break
    else:
        try:
            body = await _read_json_body(request)
        except Exception:
            return web.json_response({"ok": False, "error": "图片数据解析失败"}, status=400)
        b64 = str(body.get("imageBase64") or body.get("data") or "").strip()
        if "," in b64 and b64.startswith("data:"):
            b64 = b64.split(",", 1)[1]
        if b64:
            try:
                raw_bytes = base64.b64decode(b64)
            except Exception:
                return web.json_response({"ok": False, "error": "图片编码无效"}, status=400)
    if not raw_bytes or len(raw_bytes) < 64:
        return web.json_response({"ok": False, "error": "请选择有效的证据截图"}, status=400)
    edir = os.path.join(STORAGE_DIR, "report_evidence")
    os.makedirs(edir, exist_ok=True)
    fname = f"ev_{int(time.time())}_{uuid.uuid4().hex[:8]}.jpg"
    out_p = os.path.join(edir, fname)
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
            im.save(out_p, format="JPEG", quality=85, optimize=True)
    except Exception:
        return web.json_response({"ok": False, "error": "无法解析图片文件，请换一张 JPG/PNG 截图"}, status=400)
    return web.json_response({
        "ok": True,
        "url": f"{PUBLIC_BASE}/api/v1/reports/evidence/{fname}",
        "filename": fname,
    })


async def handle_report_evidence_get(request):
    fname = os.path.basename(request.match_info.get("fname", "").strip())
    if not SAFE_NAME_RE.match(fname):
        return web.Response(status=404, text="not found")
    p = os.path.join(STORAGE_DIR, "report_evidence", fname)
    if not os.path.isfile(p):
        return web.Response(status=404, text="not found")
    return web.FileResponse(p, headers={"Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800"})


async def handle_reports_submit(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "举报内容格式有误，请重新提交"}, status=400)
    item_id = str(body.get("itemId") or "").strip()
    if not item_id:
        return web.json_response({"ok": False, "error": "缺少被举报作品编号"}, status=400)
    amap = _all_items_map()
    target = amap.get(item_id)
    itype = "rpk" if item_id.startswith("rpk_") else "theme"
    if not target and itype == "rpk":
        target = (rpk_engine.load_rpk_state(STORAGE_DIR).get("apps") or {}).get(item_id)
    if not target:
        return web.json_response({"ok": False, "error": "被举报的作品不存在或已被下架"}, status=404)
    if target.get("store") == "rpk" or target.get("packageName"):
        itype = "rpk"
    item_name = str(target.get("name") or item_id)
    author_tok = watch_store.normalize_token(target.get("ownerToken") or target.get("authorToken") or "")
    author_name = str(target.get("author") or "创作者")
    reasons = body.get("reasons") if isinstance(body.get("reasons"), list) else []
    custom_reason = str(body.get("customReason") or "").strip()
    detail = str(body.get("detail") or "").strip()
    evidence_urls = body.get("evidenceUrls") if isinstance(body.get("evidenceUrls"), list) else []
    source = str(body.get("source") or ("watch" if "xtc" in (request.headers.get("User-Agent") or "").lower() else "web"))

    credit = report_store.get_report_credit(STORAGE_DIR, tok)
    ai_ctx = {
        "itemId": item_id,
        "itemType": itype,
        "itemName": item_name,
        "itemDesc": str(target.get("desc") or "")[:300],
        "authorName": author_name,
        "reasons": reasons,
        "customReason": custom_reason,
        "detail": detail[:500],
        "evidenceCount": len(evidence_urls),
        "reporterMaliciousHistory": credit.get("maliciousCount", 0),
        "rpkStaticScan": (target.get("staticScan") or {}) if itype == "rpk" else {},
    }
    try:
        ai_pre = await safety_engine.ai_precheck_report(ai_ctx)
    except Exception:
        ai_pre = {"priority": "medium", "suspectedMalicious": False, "suggestedVerdict": "dismiss", "summary": "待人工复核"}

    ok, msg, rep = report_store.create_report(
        STORAGE_DIR,
        tok,
        item_id,
        itype,
        item_name,
        author_tok,
        author_name,
        reasons,
        custom_reason=custom_reason,
        detail=detail,
        evidence_urls=evidence_urls,
        source=source,
        ai_precheck=ai_pre,
    )
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    return web.json_response({"ok": True, "message": msg, "report": rep})


async def handle_reports_mine(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    my_submitted = report_store.list_reports(STORAGE_DIR, reporter_token=tok, limit=50)
    against_me = [
        r for r in report_store.list_reports(STORAGE_DIR, author_token=tok, limit=50)
        if r.get("status") in ("upheld",)
    ]
    credit = report_store.get_report_credit(STORAGE_DIR, tok)
    return web.json_response({
        "ok": True,
        "submitted": my_submitted,
        "againstMe": against_me,
        "credit": credit,
    })


async def handle_work_appeals_submit(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "申诉内容格式有误，请重新提交"}, status=400)
    item_id = str(body.get("itemId") or "").strip()
    report_id = str(body.get("reportId") or "").strip()
    if not item_id and report_id:
        rep = report_store.get_report(STORAGE_DIR, report_id)
        if rep:
            item_id = str(rep.get("itemId") or "")
    if not item_id:
        return web.json_response({"ok": False, "error": "请选择要申诉的作品"}, status=400)
    # Verify caller is owner of item (check quarantine OR live catalog OR report author)
    q_item = admin_store.get_takedown(STORAGE_DIR, item_id)
    item_name = str(body.get("itemName") or item_id)
    itype = "rpk" if item_id.startswith("rpk_") else "theme"
    owner_ok = False
    if q_item:
        item_name = str((q_item.get("item") or {}).get("name") or item_name)
        q_owner = watch_store.normalize_token((q_item.get("item") or {}).get("ownerToken") or "")
        if q_owner == tok:
            owner_ok = True
    if not owner_ok:
        amap = _all_items_map()
        live = amap.get(item_id) or ((rpk_engine.load_rpk_state(STORAGE_DIR).get("apps") or {}).get(item_id) if itype == "rpk" else None)
        if live:
            item_name = str(live.get("name") or item_name)
            l_owner = watch_store.normalize_token(live.get("ownerToken") or live.get("authorToken") or "")
            if l_owner == tok:
                owner_ok = True
    if not owner_ok and report_id:
        rep = report_store.get_report(STORAGE_DIR, report_id)
        if rep and rep.get("authorToken") == tok:
            owner_ok = True
            item_name = str(rep.get("itemName") or item_name)
            itype = str(rep.get("itemType") or itype)
    if not owner_ok or not report_id:
        # Also look up upheld report where caller is authorToken for item_id so originalReporterToken is linked
        for r in report_store.list_reports(STORAGE_DIR, author_token=tok, limit=60):
            if r.get("itemId") == item_id:
                owner_ok = True
                item_name = str(r.get("itemName") or item_name)
                itype = str(r.get("itemType") or itype)
                if not report_id:
                    report_id = r.get("id") or ""
                break
    if not owner_ok:
        return web.json_response({"ok": False, "error": "仅作品原作者有权对该作品发起申诉"}, status=403)

    ok, msg, ap = report_store.create_appeal(
        STORAGE_DIR,
        tok,
        item_id,
        itype,
        item_name,
        report_id=report_id,
        category=str(body.get("category") or "original_proof"),
        rebuttal=str(body.get("rebuttal") or ""),
        evidence_summary=str(body.get("evidenceSummary") or ""),
        fix_statement=str(body.get("fixStatement") or ""),
        contact_qq=str(body.get("contactQq") or ""),
        pledge_confirmed=bool(body.get("pledgeConfirmed")),
        evidence_urls=body.get("evidenceUrls") if isinstance(body.get("evidenceUrls"), list) else [],
        source=str(body.get("source") or ("watch" if "xtc" in (request.headers.get("User-Agent") or "").lower() else "web")),
    )
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    return web.json_response({"ok": True, "message": msg, "appeal": ap})


async def handle_work_appeals_mine(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    appeals = report_store.list_appeals(STORAGE_DIR, author_token=tok, limit=50)
    upheld_reports = [
        r for r in report_store.list_reports(STORAGE_DIR, author_token=tok, limit=50)
        if r.get("status") == "upheld"
    ]
    # Also include quarantined/taken-down items belonging to caller (Themes + RPKs)
    q_list = []
    seen_q = set()
    try:
        for qi in admin_store.list_takedowns(STORAGE_DIR, include_restored=False):
            raw_it = qi.get("item") or {}
            if watch_store.normalize_token(raw_it.get("ownerToken") or "") == tok:
                qid = str(qi.get("id") or qi.get("itemId") or raw_it.get("id") or "")
                if qid and qid not in seen_q:
                    seen_q.add(qid)
                    q_list.append({
                        "itemId": qid,
                        "itemName": raw_it.get("name") or qid,
                        "itemType": "rpk" if qid.startswith("rpk_") else "theme",
                        "reason": qi.get("reason") or "",
                        "takenDownAtText": qi.get("takenDownAtText") or "",
                    })
    except Exception:
        pass
    try:
        rpk_st_q = rpk_engine.load_rpk_state(STORAGE_DIR)
        for aid, aobj in (rpk_st_q.get("apps") or {}).items():
            if aobj.get("status", "published") != "published" and watch_store.normalize_token(aobj.get("ownerToken") or "") == tok:
                if aid not in seen_q:
                    seen_q.add(aid)
                    q_list.append({
                        "itemId": aid,
                        "itemName": aobj.get("name") or aid,
                        "itemType": "rpk",
                        "reason": aobj.get("takedownReason") or "经平台审核下架",
                        "takenDownAtText": aobj.get("updatedAtText") or "",
                    })
    except Exception:
        pass
    # Also include all Theme & RPK works owned by caller so Watch/Web Appeal page offers a full visual picker
    my_works = []
    seen_mw = set()
    for qi in q_list:
        qid = str(qi.get("itemId") or "")
        if qid and qid not in seen_mw:
            seen_mw.add(qid)
            my_works.append({
                "itemId": qid,
                "itemName": qi.get("itemName") or qid,
                "itemType": qi.get("itemType") or "theme",
                "status": "quarantined",
                "statusLabel": "已下架/隔离",
                "reason": qi.get("reason") or "",
            })
    try:
        rpk_st = rpk_engine.load_rpk_state(STORAGE_DIR) or {}
        for aid, aobj in (rpk_st.get("apps") or {}).items():
            if watch_store.normalize_token(aobj.get("ownerToken") or "") == tok and aid not in seen_mw:
                seen_mw.add(aid)
                st_v = str(aobj.get("status") or "published")
                st_lbl = {"published": "已上架", "pending": "待审核", "rejected": "未过审", "takedown": "已下架", "quarantined": "已隔离"}.get(st_v, st_v)
                my_works.append({
                    "itemId": aid,
                    "itemName": str(aobj.get("name") or aid),
                    "itemType": "rpk",
                    "status": st_v,
                    "statusLabel": f"应用 · {st_lbl}",
                    "reason": str(aobj.get("takedownReason") or aobj.get("rejectReason") or ""),
                })
        for x in (watch_store.load_community_items(STORAGE_DIR) + load_diy_index()):
            xid = str(x.get("id") or "")
            if watch_store.normalize_token(x.get("ownerToken") or "") == tok and xid and xid not in seen_mw:
                seen_mw.add(xid)
                my_works.append({
                    "itemId": xid,
                    "itemName": str(x.get("name") or xid),
                    "itemType": "theme",
                    "status": "published",
                    "statusLabel": "主题 · 已上架",
                    "reason": "",
                })
    except Exception:
        pass
    return web.json_response({
        "ok": True,
        "appeals": appeals,
        "upheldReports": upheld_reports,
        "quarantinedWorks": q_list,
        "myWorks": my_works[:60],
    })


async def handle_item_rate(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    item_id = request.match_info.get("item_id", "").strip()
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    stars = int(body.get("stars") or 0)
    if stars < 1 or stars > 5:
        return web.json_response({"ok": False, "error": "评分需为 1~5 星"}, status=400)
    res = watch_store.rate_item(STORAGE_DIR, item_id, tok, stars)
    if not res:
        return web.json_response({"ok": False, "error": "评分失败"}, status=400)
    target_item = _all_items_map().get(item_id) or {}
    own_tok = watch_store.normalize_token(target_item.get("ownerToken"))
    try:
        watch_store.record_traffic_event(STORAGE_DIR, item_id, own_tok, "ratings", 1)
    except Exception:
        pass
    if own_tok and own_tok != tok:
        try:
            watch_store.push_notification(
                STORAGE_DIR,
                own_tok,
                "rate",
                actor_tok=tok,
                item_id=item_id,
                item_name=target_item.get("name") or item_id,
                snippet=f"给你的作品「{target_item.get('name') or item_id}」打了 {stars} 星评分",
            )
        except Exception:
            pass
    return web.json_response(dict({"ok": True, "itemId": item_id}, **res))


async def handle_item_urge(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    item_id = request.match_info.get("item_id", "").strip()
    amap = _all_items_map()
    it = amap.get(item_id)
    if not it:
        return web.json_response({"ok": False, "error": "作品不存在"}, status=404)
    own_tok = watch_store.normalize_token(it.get("ownerToken"))
    ok, msg, extra = watch_store.urge_item(STORAGE_DIR, item_id, tok, own_tok, item_name=it.get("name") or item_id)
    if ok:
        try:
            watch_store.record_traffic_event(STORAGE_DIR, item_id, own_tok, "urges", 1)
        except Exception:
            pass
    # Return HTTP 200 with ok:false for business limits (self-urge / 24h cooldown) so XTC watch system.fetch
    # delivers the exact human-readable error text instead of swallowing non-2xx bodies.
    return web.json_response(dict({"ok": ok, "message": msg, "error": "" if ok else msg}, **extra), status=200)


async def handle_notifications_urge_get(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    items, unread = watch_store.get_urge_notifications(STORAGE_DIR, tok, limit=60)
    for it in items:
        if it.get("actorToken"):
            it["actorWatchAvatar"] = _watch_avatar_url(it["actorToken"])
    return web.json_response({"ok": True, "unreadCount": unread, "items": items})


async def handle_notifications_urge_read(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    changed = watch_store.mark_urge_read(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "marked": changed})


async def handle_leaderboard(request):
    store = (request.query.get("store") or "rpk").strip().lower()
    tab = (request.query.get("tab") or "weekly").strip().lower()
    if tab not in ("weekly", "hot", "newest", "rating"):
        tab = "weekly"
    try:
        page = max(1, int(request.query.get("page") or 1))
        page_size = min(50, max(1, int(request.query.get("pageSize") or 20)))
    except ValueError:
        page, page_size = 1, 20
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=caller_tok)
    fav_counts = watch_store.get_fav_counts_map(STORAGE_DIR)

    def _weekly_key(obj):
        aid = obj["id"]
        return (
            watch_store.compute_weekly_hot_score(
                stats_map.get(aid) or {},
                fb=fb_map.get(aid) or {},
                fav_count=fav_counts.get(aid, 0),
                created_ts=int(obj.get("createdAt") or 0),
                updated_ts=int(obj.get("updatedAt") or obj.get("createdAt") or 0),
            ),
            watch_store.compute_hot_score(stats_map.get(aid) or {}, fb=fb_map.get(aid) or {}, fav_count=fav_counts.get(aid, 0)),
        )

    def _decorate_rank(d, raw_obj, rank_num):
        aid = raw_obj["id"]
        d["rank"] = rank_num
        d["weeklyHotScore"] = _weekly_key(raw_obj)[0]
        d["displayHotScore"] = d["weeklyHotScore"] if tab == "weekly" else float(d.get("hotScore") or 0)
        return d

    if store == "rpk":
        rpk_st = rpk_engine.load_rpk_state(STORAGE_DIR)
        sus_idx_rk = account_sanctions.get_active_suspension_index(STORAGE_DIR)
        pool = [
            a for a in (rpk_st.get("apps") or {}).values()
            if a.get("status", "published") == "published"
            and not _is_owner_suspended(a.get("ownerToken"), sus_idx=sus_idx_rk, watches_map=wmap)
            and not beta_channel.is_beta_hidden_for(STORAGE_DIR, a.get("id"), caller_tok)
        ]
        weekly_sorted = sorted(pool, key=_weekly_key, reverse=True)
        if tab == "weekly":
            pool = weekly_sorted
        elif tab == "newest":
            pool.sort(key=lambda a: int(a.get("updatedAt") or a.get("createdAt") or 0), reverse=True)
        elif tab == "rating":
            pool.sort(key=lambda a: (watch_store.compute_rating_summary(stats_map.get(a["id"]) or {})["ratingAvg"], watch_store.compute_rating_summary(stats_map.get(a["id"]) or {})["ratingCount"], watch_store.compute_hot_score(stats_map.get(a["id"]) or {}, fb=fb_map.get(a["id"]) or {}, fav_count=fav_counts.get(a["id"], 0))), reverse=True)
        else:
            pool.sort(key=lambda a: watch_store.compute_hot_score(stats_map.get(a["id"]) or {}, fb=fb_map.get(a["id"]) or {}, fav_count=fav_counts.get(a["id"], 0)), reverse=True)
        total = len(pool)
        start = (page - 1) * page_size
        items = [
            _decorate_rank(
                rpk_routes._compact_rpk_app(a, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE, resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR),
                a, start + idx + 1,
            )
            for idx, a in enumerate(pool[start:start + page_size])
        ]
        weekly_top3 = [
            _decorate_rank(
                rpk_routes._compact_rpk_app(a, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE, resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR),
                a, idx + 1,
            )
            for idx, a in enumerate(weekly_sorted[:3])
        ]
    else:
        pool = [
            x for x in (_public_catalog_pool() + _public_diy_pool())
            if not beta_channel.is_beta_hidden_for(STORAGE_DIR, x.get("id"), caller_tok)
        ]
        weekly_sorted = sorted(pool, key=_weekly_key, reverse=True)
        if tab == "weekly":
            pool = weekly_sorted
        elif tab == "newest":
            pool.sort(key=lambda x: int(x.get("createdAt") or 0), reverse=True)
        elif tab == "rating":
            pool.sort(key=lambda x: (watch_store.compute_rating_summary(stats_map.get(x["id"]) or {})["ratingAvg"], watch_store.compute_rating_summary(stats_map.get(x["id"]) or {})["ratingCount"], watch_store.compute_hot_score(stats_map.get(x["id"]) or {}, fb=fb_map.get(x["id"]) or {}, fav_count=fav_counts.get(x["id"], 0))), reverse=True)
        else:
            pool.sort(key=lambda x: watch_store.compute_hot_score(stats_map.get(x["id"]) or {}, fb=fb_map.get(x["id"]) or {}, fav_count=fav_counts.get(x["id"], 0)), reverse=True)
        total = len(pool)
        start = (page - 1) * page_size
        t_screen = _resolve_target_screen(request)
        items = [
            _decorate_rank(
                compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen),
                x, start + idx + 1,
            )
            for idx, x in enumerate(pool[start:start + page_size])
        ]
        weekly_top3 = [
            _decorate_rank(
                compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen),
                x, idx + 1,
            )
            for idx, x in enumerate(weekly_sorted[:3])
        ]
    total_pages = max(1, (total + page_size - 1) // page_size)
    return web.json_response({"ok": True, "store": store, "tab": tab, "page": page, "pageSize": page_size, "total": total, "totalPages": total_pages, "weeklyTop3": weekly_top3, "items": items})


async def handle_watch_bind_email_send(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    cid = str(body.get("challengeId") or "").strip()
    ok, msg, email, code = watch_store.send_login_challenge_email(STORAGE_DIR, cid)
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    try:
        await asyncio.to_thread(watch_store.send_qq_smtp_code, email, code, "重新绑定登录")
    except Exception as e:
        watch_store.rollback_login_challenge_email(STORAGE_DIR, cid)
        return web.json_response({"ok": False, "error": f"邮件发送失败: {e}"}, status=502)
    return web.json_response({"ok": True, "message": f"登录验证码已发送至 {watch_store._mask_email(email)}，10 分钟内有效"})


async def handle_watch_bind_verify(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    cid = str(body.get("challengeId") or "").strip()
    email_code = str(body.get("emailCode") or "").strip()
    totp_code = str(body.get("totpCode") or "").strip()
    ok, msg, w, sid = watch_store.verify_login_challenge(STORAGE_DIR, cid, email_code, totp_code)
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=(w.get("token") if isinstance(w, dict) else ""), device_id=(str(w.get("deviceId") or "") if isinstance(w, dict) else ""))
    if sus:
        return _suspension_block_response(sus)
    return web.json_response({"ok": True, "watch": _enrich_self_watch(w), "sessionToken": sid})


async def handle_watch_logout(request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    sid = str(body.get("sessionToken") or request.headers.get("X-Web-Session") or "").strip()
    if sid:
        watch_store.revoke_web_session(STORAGE_DIR, sid)
    return web.json_response({"ok": True})


async def _read_json_body(request):
    """Parse JSON body tolerantly for XTC Watch JerryScript CESU-8 surrogate pairs (4-byte Emojis)."""
    raw = await request.read()
    if not raw:
        return {}
    # 1. Standard UTF-8 fast path
    try:
        obj = json.loads(raw.decode("utf-8"))
        return obj if isinstance(obj, dict) else {}
    except Exception:
        pass
    # 2. CESU-8 / JerryScript UTF-16 surrogate pairs (\xed\xa0\xbd\xed\xb8\x80 -> 😀)
    try:
        s_surr = raw.decode("utf-8", errors="surrogatepass")
        s_fixed = s_surr.encode("utf-16", errors="surrogatepass").decode("utf-16", errors="replace")
        obj = json.loads(s_fixed)
        return obj if isinstance(obj, dict) else {}
    except Exception:
        pass
    # 3. Fallback UTF-8 replace
    try:
        obj = json.loads(raw.decode("utf-8", errors="replace"))
        return obj if isinstance(obj, dict) else {}
    except Exception as ex:
        print(
            f"[JSON_PARSE_FAIL] path={request.path} ct={request.content_type} len={len(raw)} hex={raw[:160].hex()} err={ex}",
            flush=True,
        )
        raise


async def handle_watch_rename(request):
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    tok, _, err = _check_actor_auth(request, explicit_token=body.get("token") or "")
    if err:
        return err
    alias = str(body.get("alias") or "").strip()
    s_err = await _enforce_safety(tok, "rename", alias)
    if s_err:
        return s_err
    w = watch_store.rename_watch(STORAGE_DIR, tok, alias)
    if not w:
        return web.json_response({"ok": False, "error": "无效令牌或名称为空"}, status=400)
    return web.json_response({"ok": True, "watch": _enrich_self_watch(w)})


async def handle_watch_rotate(request):
    return web.json_response({"ok": False, "error": "已禁止手动更改手表绑定识别码"}, status=403)


async def handle_watch_inbox_get(request):
    tok = request.match_info.get("token", "")
    try:
        page = max(1, int(request.query.get("page") or 1))
    except ValueError:
        page = 1
    try:
        page_size = min(50, max(1, int(request.query.get("pageSize") or request.query.get("limit") or 5)))
    except ValueError:
        page_size = 5
    lookup = _all_items_map()
    w, total, raw_items = watch_store.get_watch_inbox(STORAGE_DIR, tok, page, page_size, lookup)
    if not w:
        return web.json_response({"ok": False, "error": "invalid watch token"}, status=404)
    norm_tok = watch_store.normalize_token(tok)
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    t_screen = _resolve_target_screen(request, model=w.get("model", ""))
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=norm_tok)
    items = [compact_item(x, caller_tok=norm_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen) for x in raw_items]
    total_pages = max(1, (total + page_size - 1) // page_size)
    return web.json_response({
        "ok": True,
        "watch": w,
        "page": page,
        "pageSize": page_size,
        "total": total,
        "totalPages": total_pages,
        "hasMore": ((page - 1) * page_size + len(items)) < total,
        "items": items,
    })


async def handle_watch_inbox_push(request):
    tok = request.match_info.get("token", "")
    _, _, err = _check_actor_auth(request, explicit_token=request.headers.get("X-Watch-Token") or tok)
    if err:
        return err
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    item_id = str(body.get("itemId") or "").strip()
    amap = _all_items_map()
    if item_id not in amap:
        return web.json_response({"ok": False, "error": "resource not found"}, status=404)
    it = amap[item_id]
    _ib_price = max(0, int(it.get("creditPrice") or 0))
    _ib_kind = "rpk" if (it.get("store") == "rpk" or str(item_id).startswith("rpk_")) else "theme"
    if _ib_price > 0 and not credit_engine.has_unlocked_work(STORAGE_DIR, tok, _ib_kind, item_id, author_token=it.get("ownerToken") or "", price=_ib_price):
        return web.json_response({"ok": False, "creditRequired": True, "creditPrice": _ib_price, "error": f"该作品需先使用 {_ib_price} Credit 兑换解锁"}, status=402)
    res = watch_store.push_item_to_watches(STORAGE_DIR, item_id, [tok])
    if not res or not res[0].get("ok"):
        return web.json_response({"ok": False, "error": "invalid watch token"}, status=404)
    watch_store.record_download(STORAGE_DIR, item_id, 1, owner_token=it.get("ownerToken") or "", item_name=it.get("name") or item_id)
    actor = watch_store.normalize_token(request.headers.get("X-Watch-Token"))
    watch_store.append_push_history(STORAGE_DIR, actor, [{"itemId": item_id, "itemName": it.get("name", ""), "category": it.get("category", ""), "targetTokens": [tok]}])
    return web.json_response({"ok": True, "pushResults": res})


async def handle_watch_inbox_delete(request):
    tok = request.match_info.get("token", "")
    _, _, err = _check_actor_auth(request, explicit_token=request.headers.get("X-Watch-Token") or tok)
    if err:
        return err
    item_id = request.match_info.get("item_id", "").strip()
    ok = watch_store.remove_from_inbox(STORAGE_DIR, tok, item_id)
    if not ok:
        return web.json_response({"ok": False, "error": "not found"}, status=404)
    return web.json_response({"ok": True})


async def handle_push_many(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token"))
    targets = body.get("targetTokens") or body.get("tokens") or []
    auth_tok, _, err = _check_actor_auth(request, explicit_token=caller_tok or (targets[0] if targets else ""))
    if err:
        return err
    item_id = str(body.get("itemId") or "").strip()
    amap = _all_items_map()
    if not item_id or item_id not in amap:
        return web.json_response({"ok": False, "error": "resource not found"}, status=404)
    if not isinstance(targets, list) or not targets:
        return web.json_response({"ok": False, "error": "请选择至少一台绑定手表"}, status=400)
    it = amap[item_id]
    _it_price = max(0, int(it.get("creditPrice") or 0))
    _it_kind = "rpk" if (it.get("store") == "rpk" or str(item_id).startswith("rpk_")) else "theme"
    if _it_price > 0 and not credit_engine.has_unlocked_work(STORAGE_DIR, auth_tok, _it_kind, item_id, author_token=it.get("ownerToken") or "", price=_it_price):
        return web.json_response({
            "ok": False,
            "creditRequired": True,
            "creditPrice": _it_price,
            "itemId": item_id,
            "itemName": it.get("name") or item_id,
            "error": f"该作品需先使用 {_it_price} Credit 积分兑换解锁后方可推送",
        }, status=402)
    res = watch_store.push_item_to_watches(STORAGE_DIR, item_id, targets)
    ok_cnt = len([r for r in res if r.get("ok")])
    if ok_cnt:
        watch_store.record_download(STORAGE_DIR, item_id, ok_cnt)
        watch_store.append_push_history(STORAGE_DIR, auth_tok, [{"itemId": item_id, "itemName": it.get("name", ""), "category": it.get("category", ""), "targetTokens": targets}])
    return web.json_response({"ok": True, "pushResults": res})


async def handle_push_batch(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token"))
    targets = body.get("targetTokens") or body.get("tokens") or []
    auth_tok, _, err = _check_actor_auth(request, explicit_token=caller_tok or (targets[0] if targets else ""))
    if err:
        return err
    item_ids = body.get("itemIds") or []
    if not isinstance(item_ids, list) or not item_ids:
        return web.json_response({"ok": False, "error": "请至少选择一项资源"}, status=400)
    if not isinstance(targets, list) or not targets:
        return web.json_response({"ok": False, "error": "请选择至少一台绑定手表"}, status=400)
    amap = _all_items_map()
    pushed = 0
    hist_entries = []
    for iid in item_ids[:40]:
        it = amap.get(str(iid).strip())
        if not it:
            continue
        _bp = max(0, int(it.get("creditPrice") or 0))
        _bk = "rpk" if (it.get("store") == "rpk" or str(it.get("id") or "").startswith("rpk_")) else "theme"
        if _bp > 0 and not credit_engine.has_unlocked_work(STORAGE_DIR, auth_tok, _bk, it["id"], author_token=it.get("ownerToken") or "", price=_bp):
            return web.json_response({
                "ok": False,
                "creditRequired": True,
                "creditPrice": _bp,
                "itemId": it["id"],
                "itemName": it.get("name") or it["id"],
                "error": f"作品「{it.get('name') or it['id']}」需先使用 {_bp} Credit 兑换解锁后方可推送",
            }, status=402)
        res = watch_store.push_item_to_watches(STORAGE_DIR, it["id"], targets)
        ok_cnt = len([r for r in res if r.get("ok")])
        if ok_cnt:
            pushed += 1
            watch_store.record_download(STORAGE_DIR, it["id"], ok_cnt)
            hist_entries.append({"itemId": it["id"], "itemName": it.get("name", ""), "category": it.get("category", ""), "targetTokens": targets})
    if hist_entries:
        watch_store.append_push_history(STORAGE_DIR, auth_tok, hist_entries)
    return web.json_response({"ok": True, "pushedCount": pushed})


def _fanout_new_work_to_followers(owner_token, item):
    otok = watch_store.normalize_token(owner_token)
    if not otok or not isinstance(item, dict):
        return
    followers = watch_store.get_follower_tokens(STORAGE_DIR, otok)
    if not followers:
        return
    iname = str(item.get("name") or item.get("id") or "新作品")
    iid = str(item.get("id") or "")
    for ft in followers:
        watch_store.push_notification(
            STORAGE_DIR, ft, "new_work", actor_tok=otok, item_id=iid, item_name=iname,
            snippet=f"发布了新作品「{iname}」",
        )


async def handle_item_like(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    amap = _all_items_map()
    if item_id not in amap:
        return web.json_response({"ok": False, "error": "not found"}, status=404)
    target_item = amap[item_id]
    res = watch_store.toggle_like(STORAGE_DIR, item_id, tok)
    if res and res.get("liked"):
        try:
            watch_store.record_traffic_event(STORAGE_DIR, item_id, target_item.get("ownerToken") or "", "likes", 1)
        except Exception:
            pass
    if res and res.get("liked") and target_item.get("ownerToken"):
        watch_store.push_notification(
            STORAGE_DIR,
            target_item.get("ownerToken"),
            "like",
            actor_tok=tok,
            item_id=item_id,
            item_name=target_item.get("name") or "",
            snippet=f"赞了你的作品「{target_item.get('name') or item_id}」",
        )
    return web.json_response(dict({"ok": True}, **(res or {})))


async def handle_item_download(request):
    item_id = request.match_info.get("item_id", "").strip()
    amap = _all_items_map()
    if item_id not in amap:
        return web.json_response({"ok": False, "error": "not found"}, status=404)
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    _dl_it = amap[item_id]
    _dl_kind = "rpk" if (str(_dl_it.get("store") or "") == "rpk" or item_id.startswith("rpk_")) else "theme"
    _dl_price = max(0, int(_dl_it.get("creditPrice") or 0))
    if _dl_price > 0 and not credit_engine.has_unlocked_work(STORAGE_DIR, caller_tok, _dl_kind, item_id, author_token=_dl_it.get("ownerToken") or "", price=_dl_price):
        return web.json_response({
            "ok": False,
            "creditRequired": True,
            "creditPrice": _dl_price,
            "itemId": item_id,
            "itemName": _dl_it.get("name") or item_id,
            "error": f"该作品需先使用 {_dl_price} Credit 积分兑换解锁",
        }, status=402)
    watch_store.record_download(STORAGE_DIR, item_id, 1, owner_token=_dl_it.get("ownerToken") or "", item_name=_dl_it.get("name") or item_id)
    try:
        watch_store.record_traffic_event(STORAGE_DIR, item_id, amap[item_id].get("ownerToken") or "", "downloads", 1)
    except Exception:
        pass
    st = watch_store.get_all_stats(STORAGE_DIR).get(item_id, {})
    return web.json_response({"ok": True, "itemId": item_id, "downloads": int(st.get("downloads") or 0), "likes": int(st.get("likes") or 0), "hotScore": watch_store.compute_hot_score(st)})


async def handle_item_lookup_res(request):
    rt = str(request.query.get("resType") or "").strip()
    rk = str(request.query.get("resKey") or "").strip()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if not rt or not rk:
        return web.json_response({"ok": False, "error": "missing resType or resKey"}, status=400)
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    for x in _all_items_map().values():
        if str(x.get("resType") or "") == rt and str(x.get("resKey") or "") == rk:
            return web.json_response({"ok": True, "item": normalize_item(x, caller_tok=caller_tok, stats_map=stats_map)})
    return web.json_response({"ok": False, "error": "not found"}, status=404)


async def handle_comments_get(request):
    item_id = request.match_info.get("item_id", "").strip()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    admin_env = os.environ.get("TOVI_ADMIN_TOKEN", "").strip()
    admin_ok = bool(admin_env and request.headers.get("X-Admin-Token", "").strip() == admin_env)
    if not admin_ok:
        _asid = request.cookies.get("tovi_admin_sid") or ""
        if _asid and admin_store.get_session(STORAGE_DIR, _asid):
            admin_ok = True
    target_item = _all_items_map().get(item_id)
    if not target_item:
        rpk_apps_c = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
        rpk_c = rpk_apps_c.get(item_id)
        if rpk_c and rpk_c.get("status", "published") == "published":
            if (not admin_ok) and _is_owner_suspended(rpk_c.get("ownerToken")):
                return web.json_response({"ok": False, "error": "该应用暂不可访问"}, status=404)
            if (not admin_ok) and beta_channel.is_beta_hidden_for(STORAGE_DIR, item_id, caller_tok):
                return web.json_response({"ok": False, "error": "该应用正在灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
            target_item = rpk_c
        else:
            target_item = {}
    else:
        if (not admin_ok) and _is_owner_suspended(target_item.get("ownerToken")):
            return web.json_response({"ok": False, "error": "该作品暂不可访问"}, status=404)
        if (not admin_ok) and (not _can_caller_view_item(target_item, caller_tok)):
            return web.json_response({"ok": False, "error": "私密作品仅作者及被推送设备可查看"}, status=403)
        if (not admin_ok) and beta_channel.is_beta_hidden_for(STORAGE_DIR, item_id, caller_tok):
            return web.json_response({"ok": False, "error": "该作品正在灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
    item_owner_tok = target_item.get("ownerToken") or ""
    rows = watch_store.get_comments(STORAGE_DIR, item_id, item_owner_tok=item_owner_tok)
    sus_idx = account_sanctions.get_active_suspension_index(STORAGE_DIR)
    wmap_c = watch_store.load_watches_map(STORAGE_DIR) if (sus_idx.get("tokens") or sus_idx.get("deviceIds")) else None
    out = []
    for c in rows:
        item_c = {k: v for k, v in c.items() if k != "ownerToken"}
        c_owner = watch_store.normalize_token(c.get("ownerToken"))
        c_sus = (not admin_ok) and _is_owner_suspended(c_owner, sus_idx=sus_idx, watches_map=wmap_c)
        if c_sus:
            item_c["author"] = account_sanctions.display_name_for_suspended(item_c.get("author") or "Tovi 用户", c_owner, c_sus)
            item_c["avatarUrl"] = ""
            item_c["avatarUrlFallback"] = ""
            item_c["authorAvatar"] = ""
            item_c["authorAvatarFallback"] = ""
            item_c["watchAvatarUrl"] = ""
            item_c["headframeUrl"] = ""
            item_c["headframeUrlFallback"] = ""
            item_c["headframeName"] = ""
            item_c["authorBadge"] = None
            item_c["authorLevel"] = None
            item_c["authorSuspended"] = True
        else:
            for av_k in ("avatarUrl", "authorAvatar", "headframeUrl"):
                if item_c.get(av_k):
                    ap, afb = resolve_url_pair(item_c[av_k])
                    item_c[av_k] = ap
                    item_c[av_k + "Fallback"] = afb
            if item_c.get("authorToken"):
                item_c["watchAvatarUrl"] = _watch_avatar_url(item_c["authorToken"])
        # If replying to a permanently suspended user, mask their @replyToAuthor name consistently too
        if (not admin_ok) and item_c.get("replyToToken"):
            r_tok_real = watch_store.resolve_author_ref(STORAGE_DIR, item_c.get("replyToToken"))
            r_sus = _is_owner_suspended(r_tok_real, sus_idx=sus_idx, watches_map=wmap_c) if r_tok_real else None
            if r_sus and r_sus.get("isPermanent"):
                item_c["replyToAuthor"] = account_sanctions.permanent_ban_alias(r_tok_real)
        if admin_ok or (caller_tok and c.get("ownerToken") == caller_tok):
            item_c["canDelete"] = True
        out.append(item_c)
    return web.json_response({"ok": True, "itemId": item_id, "comments": out})


async def handle_comments_post(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    amap = _all_items_map()
    if item_id not in amap:
        return web.json_response({"ok": False, "error": "not found"}, status=404)
    target_item = amap[item_id]
    if _is_owner_suspended(target_item.get("ownerToken")):
        return web.json_response({"ok": False, "error": "该作品暂不可评论"}, status=404)
    if not _can_caller_view_item(target_item, tok):
        return web.json_response({"ok": False, "error": "无权访问该私密作品"}, status=403)
    if beta_channel.is_beta_hidden_for(STORAGE_DIR, item_id, tok):
        return web.json_response({"ok": False, "error": "该作品正在灰度内测中，请先输入内测邀请码加入后再评论", "betaLocked": True}, status=403)
    item_owner_tok = watch_store.normalize_token(target_item.get("ownerToken"))
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    text = watch_store.normalize_watch_emojis(body.get("text") or "").strip()
    raw_imgs = body.get("images") if isinstance(body.get("images"), list) else []
    clean_imgs = [
        str(u).strip() for u in raw_imgs
        if isinstance(u, str) and ("/img/comments/" in u)
    ][:3]
    if not text and not clean_imgs:
        return web.json_response({"ok": False, "error": "评论内容或图片不能同时为空"}, status=400)
    iname = target_item.get("name") or item_id
    if text:
        s_err = await _enforce_safety(tok, "comment", text, item_id=item_id, item_name=iname)
        if s_err:
            return s_err
    r_id = str(body.get("replyToId") or "").strip()
    r_author = str(body.get("replyToAuthor") or "").strip()
    r_tok = watch_store.resolve_author_ref(STORAGE_DIR, body.get("replyToToken"))
    entry = watch_store.add_comment(
        STORAGE_DIR,
        item_id,
        tok,
        text,
        reply_to_id=r_id,
        reply_to_author=r_author,
        reply_to_token=r_tok,
        item_owner_tok=item_owner_tok,
        images=clean_imgs,
    )
    if isinstance(entry, dict):
        entry = dict(entry)
        for av_k in ("avatarUrl", "authorAvatar", "headframeUrl"):
            if entry.get(av_k):
                ap, afb = resolve_url_pair(entry[av_k])
                entry[av_k] = ap
                entry[av_k + "Fallback"] = afb
        if entry.get("authorToken"):
            entry["watchAvatarUrl"] = _watch_avatar_url(entry["authorToken"])
    snip_preview = text[:60] if text else ("[图片]" if clean_imgs else "")
    if r_tok and r_tok != tok and r_tok not in ("OFFICIAL", "SAFETY_BOT"):
        watch_store.push_notification(
            STORAGE_DIR, r_tok, "reply", actor_tok=tok, item_id=item_id, item_name=iname,
            snippet=f"在「{iname}」回复了你: {snip_preview}",
        )
    if item_owner_tok and item_owner_tok != tok and item_owner_tok != r_tok:
        watch_store.push_notification(
            STORAGE_DIR, item_owner_tok, "comment", actor_tok=tok, item_id=item_id, item_name=iname,
            snippet=f"评论了「{iname}」: {snip_preview}",
        )
    try:
        watch_store.record_traffic_event(STORAGE_DIR, item_id, item_owner_tok, "comments", 1)
    except Exception:
        pass
    return web.json_response({"ok": True, "comment": entry})


async def handle_comments_delete(request):
    item_id = request.match_info.get("item_id", "").strip()
    cid = request.match_info.get("comment_id", "").strip()
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    admin_env = os.environ.get("TOVI_ADMIN_TOKEN", "").strip()
    admin_ok = bool(admin_env and request.headers.get("X-Admin-Token", "").strip() == admin_env)
    ok, reason = watch_store.delete_comment(STORAGE_DIR, item_id, cid, tok, admin_ok=admin_ok)
    if not ok:
        return web.json_response({"ok": False, "error": reason}, status=404 if reason == "not_found" else 403)
    return web.json_response({"ok": True})


async def handle_christmas_card(request):
    """Return personalized 2026 Christmas greeting card payload (works for both bound users & guests)."""
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    now_dt = datetime.now(CN_TZ)
    today_cn = now_dt.strftime("%Y年%m月%d日")
    watches = watch_store.load_watches_map(STORAGE_DIR) or {}
    rec = watches.get(tok) if tok else None

    if not rec:
        return web.json_response({
            "ok": True,
            "bound": False,
            "cardNo": "TOVI-XMAS-2026-GUEST",
            "nickname": "亲爱的表友",
            "avatarUrl": "/assets/logo_128.png",
            "model": "智能手表探索者",
            "badge": None,
            "level": {"level": 1, "title": "冬日新朋友"},
            "joinedDateText": f"{today_cn}（初次相遇）",
            "joinedDays": 1,
            "memberRank": len(watches) + 1,
            "totalMembers": len(watches),
            "stats": {"works": 0, "downloads": 0, "likes": 0, "credits": 0, "checkins": 0},
            "greetingTitle": "初雪落腕间，很高兴在圣诞夜遇见你",
            "paragraphs": [
                f"在 {today_cn} 这个飘雪的冬日，欢迎你来到 Tovi Play。无论你是第一次翻阅这里的表盘与快应用，还是经由表友推荐而来，这一刻的相遇本身就是一份珍贵的圣诞礼物。",
                "在这里，每一款精心打磨的表盘、每一套纯净清爽的字体、每一个由社区开发者亲手写出的快应用，都寄托着大家让方寸屏幕变得更有趣、更有温度的心意。",
                "绑定你的智能手表后，不仅能解锁专属会员编号、真实加入纪念日与全站 Credit 活动福利，还能把喜爱的作品一键送达腕间。",
                "愿这个圣诞夜的星光与初雪，为你带去满满的好运、顺遂的学业与生活，以及一整年永不掉线的灵感与好心情！"
            ],
            "signature": "Tovi Play 全体成员 & AA永远a",
            "issueDate": today_cn,
        })

    prof = _present_profile(watch_store.get_profile(STORAGE_DIR, tok) or {})
    badge = watch_store.get_badge_info(STORAGE_DIR, tok)
    created_ts = int(rec.get("createdAt") or 0)
    joined_days, _ = watch_store.compute_joined_days(created_ts)
    if created_ts > 0:
        c_dt = datetime.fromtimestamp(created_ts, CN_TZ)
        joined_text = c_dt.strftime("%Y年%m月%d日 %H:%M")
    else:
        joined_text = f"{today_cn}（早期先驱）"

    # Compute real registration rank among all watches
    ordered = sorted(
        watches.items(),
        key=lambda kv: (int((kv[1] or {}).get("createdAt") or 0) or 10**12, kv[0])
    )
    rank = len(ordered)
    for idx, (k, _) in enumerate(ordered, 1):
        if k == tok:
            rank = idx
            break

    # Aggregate real user works (themes + DIY + RPKs) using ownerToken & live stats_map
    works_cnt = 0
    rpk_cnt = 0
    theme_cnt = 0
    dl_total = 0
    like_total = 0
    stats_map = watch_store.get_all_stats(STORAGE_DIR) or {}
    seen_ids = set()
    for it in (watch_store.load_community_items(STORAGE_DIR) + load_diy_index()):
        iid = str(it.get("id") or "")
        own = watch_store.normalize_token(it.get("ownerToken") or it.get("authorToken") or "")
        if own == tok and iid and iid not in seen_ids and it.get("status", "published") == "published":
            seen_ids.add(iid)
            works_cnt += 1
            theme_cnt += 1
            st_i = stats_map.get(iid) or {}
            dl_total += max(int(it.get("downloads") or 0), int(st_i.get("downloads") or 0))
            like_total += max(int(it.get("likes") or 0), int(st_i.get("likes") or 0))
    rpk_apps = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
    for app_it in rpk_apps.values():
        iid = str(app_it.get("id") or "")
        own = watch_store.normalize_token(app_it.get("ownerToken") or app_it.get("authorToken") or "")
        if own == tok and iid and iid not in seen_ids and app_it.get("status", "published") == "published":
            seen_ids.add(iid)
            works_cnt += 1
            rpk_cnt += 1
            st_i = stats_map.get(iid) or {}
            dl_total += max(int(app_it.get("downloads") or 0), int(st_i.get("downloads") or 0))
            like_total += max(int(app_it.get("likes") or 0), int(st_i.get("likes") or 0))

    # Credit balance & check-in days
    cred_bal = 0
    checkin_days = 0
    try:
        cst = credit_engine._load_state(STORAGE_DIR) or {}
        acct = (cst.get("accounts") or {}).get(tok) or {}
        cred_bal = int(acct.get("balance") or 0)
        checkin_days = int(credit_engine._count_user_checkin_days(STORAGE_DIR, cst, tok) or 0)
    except Exception:
        pass

    nick = str(prof.get("nickname") or rec.get("alias") or "亲爱的表友")
    model_str = str(rec.get("model") or "智能手表")
    lvl_info = prof.get("level") or {"level": 1, "title": "表友"}
    is_cert = bool(badge and badge.get("tier"))

    # Tailored warm multi-paragraph Christmas letter
    p1 = (
        f"还记得 {joined_text} 吗？那是你作为第 {rank} 位表友，带着你的「{model_str}」正式加入 Tovi Play 的时刻。"
        f"不知不觉，我们已经携手走过了 {joined_days} 个日夜，每一次点亮表盘的微光里，都有你留下的足迹。"
    )
    if works_cnt > 0:
        kind_desc = []
        if theme_cnt > 0:
            kind_desc.append(f"{theme_cnt} 件个性主题作品")
        if rpk_cnt > 0:
            kind_desc.append(f"{rpk_cnt} 款快应用")
        badge_note = f"作为社区备受尊敬的「{badge.get('label')}」，" if is_cert else "作为社区里闪闪发光的创作者，"
        p2 = (
            f"{badge_note}你一共在 Tovi Play 发布了 {' 与 '.join(kind_desc)}，"
            f"累计被表友们下载了 {dl_total} 次、收获了 {like_total} 份真诚点赞。"
            f"正是因为你倾注的热爱与巧思，让无数块小小的手表屏幕拥有了独一无二的灵魂。"
        )
    elif joined_days >= 14:
        p2 = (
            f"在这相伴的 {joined_days} 天里，你一步步成长为 Lv.{lvl_info.get('level', 1)}「{lvl_info.get('title', '探索者')}」，"
            f"当前账户已积累 {cred_bal} Credit 积分。无论是浏览新上架的创意表盘，还是在评论区留下一句鼓励，你的每一次陪伴都在让这个小小的社区变得更温暖、更有活力。"
        )
    else:
        p2 = (
            f"虽然我们相识的时间还不算长（已并肩走过 {joined_days} 天），但能够在 2026 年的圣诞节与你相逢，实在是一件特别美好的事。"
            f"别忘了去积分中心领取圣诞节 100 Credit 专属福利，也可以在首页的积雪里滚几个雪球、堆一个小雪人哦！"
        )

    p3 = (
        "这一年，我们一起迭代过无数版本、排查过奇奇怪怪的固件细节，也见证了越来越多新朋友在这里找到志同道合的伙伴。"
        "感谢你的每一份信任、包容与宝贵建议，让 Tovi Play 得以稳步成长。"
    )
    p4 = (
        "铃儿响叮当，冬夜正温柔。祝你 2026 圣诞快乐！愿新的一年里，你的学业与生活顺风顺水、所念皆如愿，手表永远流畅常亮、灵感永远满格在线，岁岁常欢愉，万事皆胜意！"
    )

    return web.json_response({
        "ok": True,
        "bound": True,
        "cardNo": f"TOVI-XMAS-2026-{rank:04d}",
        "nickname": nick,
        "avatarUrl": str(prof.get("avatarUrl") or "/assets/logo_128.png"),
        "model": model_str,
        "badge": badge,
        "level": lvl_info,
        "joinedAt": created_ts,
        "joinedDateText": joined_text,
        "joinedDays": joined_days,
        "memberRank": rank,
        "totalMembers": len(ordered),
        "stats": {
            "works": works_cnt,
            "downloads": dl_total,
            "likes": like_total,
            "credits": cred_bal,
            "checkins": checkin_days,
        },
        "greetingTitle": "致一路同行的你 · 2026 圣诞专属纪念贺卡",
        "paragraphs": [p1, p2, p3, p4],
        "signature": "Tovi Play 全体成员 & AA永远a",
        "issueDate": today_cn,
    })


async def handle_profile_get(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    prof = watch_store.get_profile(STORAGE_DIR, tok)
    if not prof:
        return web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
    p_out = _present_profile(prof)
    p_out["publicId"] = watch_store.public_id_for_token(STORAGE_DIR, tok)
    p_out["bindCode"] = f"{tok[:4]}-{tok[4:]}" if len(tok) == 8 else tok
    p_out["badge"] = watch_store.get_badge_info(STORAGE_DIR, tok)
    p_out["muteStatus"] = safety_engine.get_mute_status(STORAGE_DIR, tok)
    elig, elig_reason, elig_pct = _check_web_v2_eligibility(request, tok)
    p_out["webV2Eligible"] = elig
    p_out["webV2Reason"] = elig_reason
    p_out["webV2RolloutPct"] = elig_pct
    return web.json_response({"ok": True, "token": tok, "publicId": p_out["publicId"], "profile": p_out})


def _nk(s):
    return watch_store._nick_key(s)


async def handle_profile_post(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    nick = body.get("nickname")
    if nick is not None and not str(nick).strip():
        return web.json_response({"ok": False, "error": "昵称不能为空"}, status=400)
    if nick is not None:
        cur_prof = watch_store.get_profile(STORAGE_DIR, tok) if hasattr(watch_store, "get_profile") else None
        cur_nick = str((cur_prof or {}).get("nickname") or "").strip()
        new_nick = str(nick).strip()[:20]
        if _nk(new_nick) != _nk(cur_nick) and watch_store.nickname_taken(STORAGE_DIR, tok, new_nick):
            return web.json_response({"ok": False, "error": "这个昵称已被使用，请换一个名字"}, status=409)
    bio_val = body.get("bio")
    txt_parts = []
    if nick is not None:
        txt_parts.append(str(nick).strip())
    if bio_val is not None and str(bio_val).strip():
        txt_parts.append(str(bio_val).strip())
    if txt_parts:
        s_err = await _enforce_safety(tok, "profile", "\n".join(txt_parts))
        if s_err:
            return s_err
    prof = watch_store.update_profile(
        STORAGE_DIR,
        tok,
        nickname=nick,
        bio=body.get("bio"),
        cover_url=body.get("coverUrl"),
        cover_preset=body.get("coverPreset"),
        web_bg_mode=body.get("webBgMode"),
        web_bg_value=body.get("webBgValue"),
        web_bg_dim=body.get("webBgDim"),
        web_glass_blur=body.get("webGlassBlur"),
        web_card_opacity=body.get("webCardOpacity"),
        web_prefs=body.get("webPrefs"),
        show_following_public=body.get("showFollowingPublic"),
        show_followers_public=body.get("showFollowersPublic"),
    )
    return web.json_response({"ok": True, "profile": _present_profile(prof)})


async def _handle_profile_bg_upload(request, kind):
    tok, _, err_resp = _check_web_auth(request)
    if err_resp:
        return err_resp
    ctype = (request.content_type or "").lower()
    raw_bytes = b""
    if "multipart/" in ctype:
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name == "file":
                chunks = []
                total = 0
                while True:
                    chunk = await part.read_chunk(65536)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > 2 * 1024 * 1024:
                        return web.json_response({"ok": False, "error": "背景图片不能超过 2MB"}, status=413)
                    chunks.append(chunk)
                raw_bytes = b"".join(chunks)
    else:
        try:
            body = await request.json()
            b64 = str(body.get("dataUrl") or body.get("imageBase64") or "").strip()
            if "," in b64:
                b64 = b64.split(",", 1)[1]
            raw_bytes = base64.b64decode(b64) if b64 else b""
            if len(raw_bytes) > 2 * 1024 * 1024:
                return web.json_response({"ok": False, "error": "背景图片不能超过 2MB"}, status=413)
        except Exception:
            raw_bytes = b""
    if not raw_bytes:
        return web.json_response({"ok": False, "error": "请选择背景图片"}, status=400)
    tmp_dir = os.path.join(STORAGE_DIR, "_tmp_avatar")
    os.makedirs(tmp_dir, exist_ok=True)
    ts = int(time.time())
    tmp_jpg = os.path.join(tmp_dir, f"{kind}_{tok}_{ts}.jpg")
    try:
        max_w = 1440 if kind == "web_bg" else 1200
        def _prep():
            with Image.open(io.BytesIO(raw_bytes)) as im:
                im.load()
                rgb = im.convert("RGB")
                if rgb.width > max_w:
                    nh = max(1, int(rgb.height * (max_w / rgb.width)))
                    rgb = rgb.resize((max_w, nh), Image.Resampling.LANCZOS)
                rgb.save(tmp_jpg, format="JPEG", quality=86, optimize=True)
        await asyncio.to_thread(_prep)
        if not cos_enabled():
            return web.json_response({"ok": False, "error": "对象存储未配置"}, status=503)
        cos_key = f"backgrounds/{kind}_{tok}_{ts}.jpg"
        cos_ok, cos_res = await asyncio.to_thread(upload_file_to_cos, tmp_jpg, cos_key, "image/jpeg")
        if not cos_ok:
            return web.json_response({"ok": False, "error": f"存储上传失败: {cos_res}"}, status=502)
        bg_url = f"{COS_PUBLIC_BASE}/{cos_key}"
        if kind == "cover":
            prof = watch_store.update_profile(STORAGE_DIR, tok, cover_url=bg_url)
        else:
            prof = watch_store.update_profile(STORAGE_DIR, tok, web_bg_mode="image", web_bg_value=bg_url)
        up, ufb = resolve_url_pair(bg_url)
        return web.json_response({"ok": True, "url": up, "urlFallback": ufb, "profile": _present_profile(prof)})
    except Exception as e:
        return web.json_response({"ok": False, "error": f"背景处理失败: {e}"}, status=400)
    finally:
        if os.path.isfile(tmp_jpg):
            try:
                os.remove(tmp_jpg)
            except Exception:
                pass


async def handle_profile_cover(request):
    return await _handle_profile_bg_upload(request, "cover")


async def handle_profile_web_bg(request):
    return await _handle_profile_bg_upload(request, "web_bg")


async def handle_author_search(request):
    q = (request.query.get("q") or "").strip()
    key = watch_store._nick_key(q)
    if len(key) < 1:
        return web.json_response({"ok": True, "authors": []})
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    pool_items = watch_store.load_community_items(STORAGE_DIR) + load_diy_index()
    works_cnt = {}
    for x in pool_items:
        if x.get("visibility", "public") != "public":
            continue
        ot = watch_store.normalize_token(x.get("ownerToken"))
        if ot:
            works_cnt[ot] = works_cnt.get(ot, 0) + 1
    hits = []
    if key in watch_store._nick_key("Tovi工作室") or watch_store._nick_key("Tovi工作室") in key:
        hits.append((0, "OFFICIAL"))
    sus_idx = account_sanctions.get_active_suspension_index(STORAGE_DIR)
    for t, rec in wmap.items():
        n = ((rec or {}).get("profile") or {}).get("nickname")
        t_sus = _is_owner_suspended(t, sus_idx=sus_idx, watches_map=wmap)
        cand_names = []
        if n:
            cand_names.append(n)
        if t_sus and t_sus.get("isPermanent"):
            cand_names.append(account_sanctions.permanent_ban_alias(t))
        if not cand_names:
            continue
        best_rank = None
        for cn in cand_names:
            nk = watch_store._nick_key(cn)
            if nk == key:
                best_rank = 0
                break
            elif key in nk:
                best_rank = 1 if best_rank is None else min(best_rank, 1)
        if best_rank is not None:
            hits.append((best_rank, t))
    hits.sort(key=lambda h: (h[0], -works_cnt.get(h[1], 0)))
    out = []
    for _, t in hits[:5]:
        view = await handle_author_detail_data(t)
        if view:
            out.append(view)
    return web.json_response({"ok": True, "authors": out})


async def handle_author_detail_data(aid_raw):
    aid = watch_store.resolve_author_ref(STORAGE_DIR, aid_raw)
    if not aid:
        return None
    if aid == "OFFICIAL":
        nick, bio = "Tovi工作室", "Tovi Play 官方团队"
        avatar = f"{PUBLIC_BASE}/assets/logo_128.png"
        headframe_url = ""
        pub_id = "OFFICIAL"
    else:
        wm = watch_store.load_watches_map(STORAGE_DIR)
        w_rec = wm.get(aid) or {}
        prof = watch_store._public_profile_view(w_rec)
        pub_id = watch_store.public_id_for_token(STORAGE_DIR, aid)
        nick = prof.get("nickname") or "Tovi 创作者"
        bio = prof.get("bio") or ""
        t_sus = _is_owner_suspended(aid, watches_map=wm)
        if t_sus:
            return {
                "token": pub_id,
                "nickname": account_sanctions.display_name_for_suspended(nick, aid, t_sus),
                "bio": bio,
                "avatarUrl": "",
                "watchAvatarUrl": "",
                "headframeUrl": "",
                "badge": None,
                "worksCount": 0,
                "followersCount": 0,
                "accountSuspended": True,
                "isPermanentSuspension": bool(t_sus.get("isPermanent")),
            }
        avatar = _watch_avatar_url(pub_id) if (prof.get("avatarUrl") or _avatar_cache_ver(aid) > 0) else ""
        headframe_url = prof.get("headframeUrl") or ""
    works = 0
    for x in watch_store.load_community_items(STORAGE_DIR) + load_diy_index():
        if watch_store.normalize_token(x.get("ownerToken")) == aid and x.get("visibility", "public") == "public":
            works += 1
    fc = watch_store.get_follow_counts(STORAGE_DIR, aid)
    return {
        "token": pub_id,
        "nickname": nick,
        "bio": bio,
        "avatarUrl": avatar,
        "watchAvatarUrl": _watch_avatar_url(pub_id),
        "headframeUrl": headframe_url,
        "badge": watch_store.get_badge_info(STORAGE_DIR, aid),
        "worksCount": works,
        "followersCount": fc.get("followersCount", 0),
    }


async def handle_author_detail(request):
    raw_aid = request.match_info.get("token", "").strip()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if raw_aid.upper() == "SELF":
        aid = caller_tok or ""
    else:
        aid = watch_store.resolve_author_ref(STORAGE_DIR, raw_aid)
    if not aid:
        return web.json_response({"ok": False, "error": "invalid author"}, status=400)
    try:
        works_limit = max(1, min(60, int(request.query.get("limit") or 60)))
    except ValueError:
        works_limit = 60
    slim_mode = (request.query.get("slim") or "").strip() in ("1", "true", "yes")
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=caller_tok)
    t_screen = _resolve_target_screen(request)
    fc = watch_store.get_follow_counts(STORAGE_DIR, aid)

    def _slim_work(item_dict):
        if not slim_mode:
            return item_dict
        return {
            "id": item_dict.get("id"),
            "name": item_dict.get("name"),
            "category": item_dict.get("category"),
            "resType": item_dict.get("resType"),
            "resKey": item_dict.get("resKey"),
            "sizeKb": item_dict.get("sizeKb"),
            "thumbUrl": item_dict.get("thumbUrl"),
            "previewUrl": item_dict.get("previewUrl"),
            "downloads": item_dict.get("downloads", 0),
            "likes": item_dict.get("likes", 0),
            "author": item_dict.get("author"),
            "authorToken": item_dict.get("authorToken"),
            "authorBadge": item_dict.get("authorBadge"),
            "isCombo": item_dict.get("isCombo", False),
            "scaledFor": item_dict.get("scaledFor", ""),
        }

    if aid == "OFFICIAL":
        pool = load_catalog_items()
        works = [_slim_work(compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen)) for x in pool[:works_limit]]
        total_likes = sum(int((stats_map.get(x["id"]) or {}).get("likes") or 0) for x in pool)
        total_downloads = sum(int((stats_map.get(x["id"]) or {}).get("downloads") or 0) for x in pool)
        off_prof = admin_store.get_official_studio_profile(STORAGE_DIR)
        off_av, _ = resolve_url_pair(off_prof.get("avatarUrl") or "") if off_prof.get("avatarUrl") else (f"{PUBLIC_BASE}/assets/logo_128.png", "")
        author_obj = {
            "token": "OFFICIAL",
            "nickname": "Tovi工作室",
            "avatarUrl": off_av or f"{PUBLIC_BASE}/assets/logo_128.png",
            "watchAvatarUrl": _watch_avatar_url("OFFICIAL"),
            "bio": off_prof.get("bio") or "Tovi Play 官方团队 · 精选原厂表盘、全局字体与手表快应用",
            "coverUrl": off_prof.get("coverUrl") or "",
            "coverPreset": off_prof.get("coverPreset") or "official",
            "badge": watch_store.get_badge_info(STORAGE_DIR, "OFFICIAL"),
            "officialPerks": ["官方原厂表盘与字体保障", "全机型固件兼容校验", "社区安全与版本持续维护"],
            "isOfficial": True,
            "followersCount": fc["followersCount"],
            "followingCount": 0,
            "totalLikes": total_likes,
            "totalDownloads": total_downloads,
            "worksCount": len(pool),
            "isFollowing": bool(caller_tok and watch_store.is_following(STORAGE_DIR, caller_tok, "OFFICIAL")),
            "isSelf": False,
            "canViewFollowing": False,
            "canViewFollowers": True,
            "showFollowingPublic": False,
            "showFollowersPublic": True,
        }
        return web.json_response({"ok": True, "author": author_obj, "works": works})

    if aid == "SAFETY_BOT":
        author_obj = {
            "token": "SAFETY_BOT",
            "nickname": "Tovi安全助手",
            "avatarUrl": f"{PUBLIC_BASE}/assets/safety_bot_128.png",
            "watchAvatarUrl": _watch_avatar_url("SAFETY_BOT"),
            "bio": "Tovi 社区 AI 内容安全审查与违规通知官方助手 · 守护健康友善的儿童手表主题社区",
            "coverUrl": "",
            "coverPreset": "safety",
            "badge": watch_store.get_badge_info(STORAGE_DIR, "SAFETY_BOT"),
            "isOfficialBot": True,
            "followersCount": fc["followersCount"],
            "followingCount": 0,
            "totalLikes": 0,
            "totalDownloads": 0,
            "worksCount": 0,
            "isFollowing": bool(caller_tok and watch_store.is_following(STORAGE_DIR, caller_tok, "SAFETY_BOT")),
            "isSelf": False,
            "canViewFollowing": False,
            "canViewFollowers": True,
            "showFollowingPublic": False,
            "showFollowersPublic": True,
        }
        return web.json_response({"ok": True, "author": author_obj, "works": []})

    if aid.startswith("ADM_"):
        adm_rec = admin_store.get_admin_by_studio_id(STORAGE_DIR, aid)
        if not adm_rec:
            return web.json_response({"ok": False, "error": "管理员主页不存在"}, status=404)
        pool = [x for x in watch_store.load_community_items(STORAGE_DIR) if str(x.get("ownerToken") or "").upper() == aid]
        pool.sort(key=lambda r: int(r.get("createdAt") or 0), reverse=True)
        works = [_slim_work(compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen)) for x in pool[:works_limit]]
        total_likes = sum(int((stats_map.get(x["id"]) or {}).get("likes") or 0) for x in pool)
        av_u, av_fb = resolve_url_pair(adm_rec.get("avatarUrl") or "") if adm_rec.get("avatarUrl") else (f"{PUBLIC_BASE}/assets/logo_128.png", "")
        author_obj = {
            "token": aid,
            "nickname": adm_rec.get("displayName") or "Tovi管理员",
            "avatarUrl": av_u or f"{PUBLIC_BASE}/assets/logo_128.png",
            "avatarUrlFallback": av_fb,
            "watchAvatarUrl": _watch_avatar_url(aid),
            "bio": adm_rec.get("bio") or "Tovi Play 官方管理员",
            "coverUrl": "",
            "coverPreset": "official",
            "badge": watch_store.get_badge_info(STORAGE_DIR, aid) or {
                "tier": 1, "code": "official_l1", "label": "官方管理员", "shortLabel": "官方",
                "desc": "Tovi Play 官方管理员", "color": "#F59E0B", "bg": "#FEF3C7", "icon": "badge_official", "verified": True,
            },
            "isOfficial": True,
            "followersCount": fc["followersCount"],
            "followingCount": 0,
            "totalLikes": total_likes,
            "worksCount": len(pool),
            "isFollowing": bool(caller_tok and watch_store.is_following(STORAGE_DIR, caller_tok, aid)),
            "isSelf": False,
            "canViewFollowing": False,
            "canViewFollowers": True,
            "showFollowingPublic": False,
            "showFollowersPublic": True,
        }
        return web.json_response({"ok": True, "author": author_obj, "works": works})

    rec = wmap.get(aid)
    is_self = bool(caller_tok and caller_tok == aid)
    store_filter = (request.query.get("store") or "rpk").strip().lower()
    if store_filter not in ("rpk", "theme", "all"):
        store_filter = "rpk"
    try:
        w_page = max(1, int(request.query.get("page") or 1))
        w_ps = min(100, max(1, int(request.query.get("pageSize") or works_limit or 60)))
    except ValueError:
        w_page, w_ps = 1, 60

    # Douyin / TikTok style suspended profile masking: wipe everything except bio, restore 100% on lift
    target_sus = _is_owner_suspended(aid, watches_map=wmap)
    if target_sus:
        prof_s = _present_profile(watch_store._public_profile_view(rec)) if rec else {}
        orig_nick = prof_s.get("nickname") or "Tovi 创作者"
        pub_id_s = watch_store.public_id_for_token(STORAGE_DIR, aid)
        masked_nick = account_sanctions.display_name_for_suspended(orig_nick, aid, target_sus)
        author_obj = {
            "token": pub_id_s,
            "bindCode": "",
            "nickname": masked_nick,
            "avatarUrl": "",
            "avatarUrlFallback": "",
            "watchAvatarUrl": "",
            "headframeId": "",
            "headframeUrl": "",
            "headframeName": "",
            "headframeMode": "off",
            "bio": str(prof_s.get("bio") or ""),
            "coverUrl": "",
            "coverUrlFallback": "",
            "coverPreset": "suspended",
            "badge": None,
            "level": None,
            "joinedDays": 0,
            "joinedDate": "",
            "followersCount": 0,
            "followingCount": 0,
            "totalLikes": 0,
            "worksCount": 0,
            "themeCount": 0,
            "rpkCount": 0,
            "isFollowing": False,
            "isSelf": False,
            "canViewFollowing": False,
            "canViewFollowers": False,
            "showFollowingPublic": False,
            "showFollowersPublic": False,
            "accountSuspended": True,
            "isPermanentSuspension": bool(target_sus.get("isPermanent")),
            "suspendedHint": "该账号因违反社区规定已被封禁",
        }
        return web.json_response({
            "ok": True,
            "author": author_obj,
            "store": store_filter,
            "page": 1,
            "pageSize": w_ps,
            "total": 0,
            "totalPages": 1,
            "works": [],
            "themeWorks": [],
            "rpkWorks": [],
        })
    pool = []
    for x in watch_store.load_community_items(STORAGE_DIR) + load_diy_index():
        if watch_store.normalize_token(x.get("ownerToken")) == aid:
            if is_self or (x.get("visibility", "public") == "public" and not beta_channel.is_beta_hidden_for(STORAGE_DIR, x.get("id"), caller_tok)):
                pool.append(x)
    pool.sort(key=lambda r: int(r.get("createdAt") or 0), reverse=True)
    rpk_st = rpk_engine.load_rpk_state(STORAGE_DIR)
    rpk_pool = [
        a for a in (rpk_st.get("apps") or {}).values()
        if a.get("status", "published") == "published"
        and watch_store.normalize_token(a.get("ownerToken")) == aid
        and (is_self or not beta_channel.is_beta_hidden_for(STORAGE_DIR, a.get("id"), caller_tok))
    ]
    rpk_pool.sort(key=lambda r: int(r.get("updatedAt") or r.get("createdAt") or 0), reverse=True)
    if not rec and not pool and not rpk_pool:
        return web.json_response({"ok": False, "error": "作者不存在"}, status=404)
    if rec:
        prof = _present_profile(watch_store._public_profile_view(rec))
    else:
        fallback_nick = str(((pool or rpk_pool)[0] or {}).get("author") or "").strip()
        if not fallback_nick or watch_store.normalize_token(fallback_nick) == aid:
            fallback_nick = "Tovi 创作者"
        prof = {"nickname": fallback_nick, "avatarUrl": "", "bio": "Tovi Play 创作者", "coverPreset": "sunset", "showFollowingPublic": False, "showFollowersPublic": True}
    pub_id = watch_store.public_id_for_token(STORAGE_DIR, aid)
    show_fg = bool(prof.get("showFollowingPublic", False))
    show_fr = bool(prof.get("showFollowersPublic", True))
    st_idx = (w_page - 1) * w_ps
    if store_filter == "rpk":
        active_total = len(rpk_pool)
        rpk_slice = rpk_pool[st_idx:st_idx + w_ps]
        theme_slice = pool[:w_ps] if request.query.get("page") is None else []
    elif store_filter == "theme":
        active_total = len(pool)
        theme_slice = pool[st_idx:st_idx + w_ps]
        rpk_slice = rpk_pool[:w_ps] if request.query.get("page") is None else []
    else:
        active_total = len(pool) + len(rpk_pool)
        theme_slice = pool[st_idx:st_idx + w_ps]
        rpk_slice = rpk_pool[st_idx:st_idx + w_ps]
    total_pages = max(1, (active_total + w_ps - 1) // w_ps)
    theme_works = [_slim_work(compact_item(x, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen)) for x in theme_slice]
    rpk_works = [
        rpk_routes._compact_rpk_app(
            a, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap,
            comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE,
            resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR,
        )
        for a in rpk_slice
    ]
    works = rpk_works if store_filter == "rpk" else theme_works
    total_likes = sum(int((stats_map.get(x["id"]) or {}).get("likes") or 0) for x in pool) + sum(int((stats_map.get(a["id"]) or {}).get("likes") or 0) for a in rpk_pool)
    author_obj = {
        "token": pub_id,
        "bindCode": (f"{aid[:4]}-{aid[4:]}" if len(aid) == 8 else aid) if is_self else "",
        "nickname": prof.get("nickname") or "Tovi 创作者",
        "avatarUrl": prof.get("avatarUrl") or "",
        "avatarUrlFallback": prof.get("avatarUrlFallback") or "",
        "watchAvatarUrl": _watch_avatar_url(pub_id),
        "headframeId": prof.get("headframeId") or "",
        "headframeUrl": prof.get("headframeUrl") or "",
        "headframeName": prof.get("headframeName") or "",
        "bio": prof.get("bio") or "",
        "coverUrl": prof.get("coverUrl") or "",
        "coverUrlFallback": prof.get("coverUrlFallback") or "",
        "coverPreset": prof.get("coverPreset") or "sunset",
        "badge": watch_store.get_badge_info(STORAGE_DIR, aid),
        "level": prof.get("level") or watch_store.compute_level_info(int((rec or {}).get("xp") or 0)),
        "joinedDays": int(prof.get("joinedDays") or 1),
        "joinedDate": str(prof.get("joinedDate") or ""),
        "followersCount": fc["followersCount"],
        "followingCount": fc["followingCount"],
        "totalLikes": total_likes,
        "worksCount": len(pool) + len(rpk_pool),
        "themeCount": len(pool),
        "rpkCount": len(rpk_pool),
        **(
            watch_store.get_relation_state(STORAGE_DIR, caller_tok, aid)
            if caller_tok and not is_self
            else {"isFollowing": False, "isFollowedBy": False, "isMutual": False, "isBlockedByMe": False, "hasBlockedMe": False}
        ),
        "isSelf": is_self,
        "canViewFollowing": is_self or show_fg,
        "canViewFollowers": is_self or show_fr,
        "showFollowingPublic": show_fg,
        "showFollowersPublic": show_fr,
    }
    if is_self:
        author_obj["muteStatus"] = safety_engine.get_mute_status(STORAGE_DIR, aid)
    return web.json_response({
        "ok": True,
        "author": author_obj,
        "store": store_filter,
        "page": w_page,
        "pageSize": w_ps,
        "total": active_total,
        "totalPages": total_pages,
        "works": works,
        "themeWorks": theme_works,
        "rpkWorks": rpk_works,
    })


async def handle_author_follow(request):
    raw_aid = request.match_info.get("token", "").strip()
    aid = watch_store.resolve_author_ref(STORAGE_DIR, raw_aid)
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    if not aid or aid == tok:
        return web.json_response({"ok": False, "error": "不能关注自己"}, status=400)
    if _is_owner_suspended(aid) and not watch_store.is_following(STORAGE_DIR, tok, aid):
        return web.json_response({"ok": False, "error": "该账号因违反社区规定已被封禁，暂不可关注"}, status=403)
    res = watch_store.toggle_follow(STORAGE_DIR, tok, aid)
    if not res:
        return web.json_response({"ok": False, "error": "操作失败"}, status=400)
    if res.get("error"):
        return web.json_response({"ok": False, "error": res["error"], "blocked": bool(res.get("blocked"))}, status=403)
    if res.get("following") and aid not in ("OFFICIAL", "SAFETY_BOT"):
        watch_store.push_notification(
            STORAGE_DIR, aid, "follow", actor_tok=tok, snippet="关注了你",
        )
    return web.json_response(dict({"ok": True, "targetToken": watch_store.public_id_for_token(STORAGE_DIR, aid)}, **res))


async def handle_author_list_rel(request, kind):
    raw_aid = request.match_info.get("token", "").strip()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    aid = caller_tok if raw_aid.upper() == "SELF" else watch_store.resolve_author_ref(STORAGE_DIR, raw_aid)
    if not aid:
        return web.json_response({"ok": False, "error": "invalid author"}, status=400)
    is_self = bool(caller_tok and caller_tok == aid)
    if _is_owner_suspended(aid):
        return web.json_response({"ok": False, "private": True, "accountSuspended": True, "error": "该账号因违反社区规定已被封禁", "users": []}, status=403)
    if aid in ("OFFICIAL", "SAFETY_BOT") or aid.startswith("ADM_"):
        if kind == "following":
            return web.json_response({"ok": False, "private": True, "error": "官方账号不公开关注列表", "users": []}, status=403)
    else:
        prof = watch_store.get_profile(STORAGE_DIR, aid)
        if not prof:
            if kind == "following":
                return web.json_response({"ok": False, "private": True, "error": "该创作者未公开关注列表", "users": []}, status=403)
        else:
            if kind == "following" and not (is_self or bool(prof.get("showFollowingPublic", False))):
                return web.json_response({"ok": False, "private": True, "error": "该创作者已设置仅本人可见关注列表", "users": []}, status=403)
            if kind == "followers" and not (is_self or bool(prof.get("showFollowersPublic", True))):
                return web.json_response({"ok": False, "private": True, "error": "该创作者已隐藏粉丝列表", "users": []}, status=403)
    toks = watch_store.get_following_tokens(STORAGE_DIR, aid) if kind == "following" else watch_store.get_follower_tokens(STORAGE_DIR, aid)
    users = watch_store.resolve_user_cards(STORAGE_DIR, toks, viewer_tok=caller_tok)
    sus_idx = account_sanctions.get_active_suspension_index(STORAGE_DIR)
    wmap_rel = watch_store.load_watches_map(STORAGE_DIR) if (sus_idx.get("tokens") or sus_idx.get("deviceIds")) else None
    for u in users:
        u_real = watch_store.resolve_author_ref(STORAGE_DIR, u.get("token"))
        u_sus = _is_owner_suspended(u_real, sus_idx=sus_idx, watches_map=wmap_rel) if u_real else None
        if u_sus:
            u["nickname"] = account_sanctions.display_name_for_suspended(u.get("nickname") or "Tovi 创作者", u_real, u_sus)
            u["avatarUrl"] = ""
            u["avatarUrlFallback"] = ""
            u["watchAvatarUrl"] = ""
            u["headframeUrl"] = ""
            u["headframeName"] = ""
            u["badge"] = None
            u["followersCount"] = 0
            u["accountSuspended"] = True
            u["isPermanentSuspension"] = bool(u_sus.get("isPermanent"))
            continue
        u["watchAvatarUrl"] = _watch_avatar_url(u.get("token"))
        if u.get("avatarUrl") and not str(u["avatarUrl"]).startswith("/assets/"):
            ap, afb = resolve_url_pair(u["avatarUrl"])
            u["avatarUrl"] = ap
            u["avatarUrlFallback"] = afb
        elif str(u.get("avatarUrl") or "").startswith("/assets/"):
            u["avatarUrl"] = f"{PUBLIC_BASE}{u['avatarUrl']}"
    return web.json_response({"ok": True, "kind": kind, "users": users, "total": len(users)})


async def handle_avatar_png(request):
    import urllib.request
    raw_aid = request.match_info.get("token", "").strip()
    aid = watch_store.resolve_author_ref(STORAGE_DIR, raw_aid) or "OFFICIAL"
    logo_path = os.path.join(WEB_DIR, "assets", "logo_128.png")
    if aid == "OFFICIAL" and os.path.isfile(logo_path):
        return web.FileResponse(logo_path, headers={"Cache-Control": "public, max-age=86400"})
    bot_path = os.path.join(WEB_DIR, "assets", "safety_bot_128.png")
    if aid == "SAFETY_BOT" and os.path.isfile(bot_path):
        return web.FileResponse(bot_path, headers={"Cache-Control": "public, max-age=86400"})

    # For non-admin viewers, return neutral blank silhouette avatar if user is suspended
    _av_adm_env = os.environ.get("TOVI_ADMIN_TOKEN", "").strip()
    _av_adm_sid = request.cookies.get("tovi_admin_sid") or ""
    is_admin_viewer = bool(
        (_av_adm_env and request.headers.get("X-Admin-Token", "").strip() == _av_adm_env)
        or (_av_adm_sid and admin_store.get_session(STORAGE_DIR, _av_adm_sid))
    )
    if (not is_admin_viewer) and _is_owner_suspended(aid):
        im = Image.new("RGBA", (88, 88), (42, 44, 52, 255))
        d = ImageDraw.Draw(im)
        d.ellipse([28, 18, 60, 50], fill=(142, 148, 160, 255))
        d.chord([14, 52, 74, 96], 180, 360, fill=(142, 148, 160, 255))
        buf = io.BytesIO()
        im.save(buf, format="PNG")
        return web.Response(body=buf.getvalue(), content_type="image/png", headers={"Cache-Control": "no-store, max-age=0"})

    cache_dir = os.path.join(STORAGE_DIR, "_avatar_cache")
    os.makedirs(cache_dir, exist_ok=True)
    cached_png = os.path.join(cache_dir, f"{aid}.png")
    pub_png = os.path.join(cache_dir, f"{raw_aid.upper()}.png") if raw_aid else ""
    has_v = bool(request.query.get("v") or request.query.get("t"))
    cc_real = "public, max-age=86400" if has_v else "no-cache, max-age=300"
    for cp in (cached_png, pub_png):
        if cp and os.path.isfile(cp) and os.path.getsize(cp) > 100:
            return web.FileResponse(cp, headers={"Cache-Control": cc_real})

    if aid.startswith("ADM_"):
        adm_rec = admin_store.get_admin_by_studio_id(STORAGE_DIR, aid)
        raw_url = str((adm_rec or {}).get("avatarUrl") or "").strip()
        if not raw_url and os.path.isfile(logo_path):
            return web.FileResponse(logo_path, headers={"Cache-Control": "public, max-age=3600"})
    else:
        prof = watch_store.get_profile(STORAGE_DIR, aid) if aid != "OFFICIAL" else None
        raw_url = str((prof or {}).get("avatarUrl") or "").strip()
    if raw_url and not raw_url.startswith("/assets/"):
        p_url, fb_url = resolve_url_pair(raw_url)
        for u in (p_url, fb_url):
            if not u or not u.startswith("http"):
                continue
            try:
                def _fetch_resize(target_u):
                    req = urllib.request.Request(target_u, headers={"User-Agent": "ToviAvatarProxy/1.0"})
                    with urllib.request.urlopen(req, timeout=6) as resp:
                        data = resp.read()
                    with Image.open(io.BytesIO(data)) as im:
                        im.load()
                        sq = im.convert("RGBA").resize((160, 160), Image.Resampling.LANCZOS)
                        sq.save(cached_png, format="PNG", optimize=True)
                await asyncio.to_thread(_fetch_resize, u)
                if os.path.isfile(cached_png):
                    return web.FileResponse(cached_png, headers={"Cache-Control": cc_real})
            except Exception:
                continue

    default_ic = os.path.join(os.path.dirname(BASE_DIR), "watch-app", "common", "img", "ic", "person.png")
    if os.path.isfile(default_ic):
        return web.FileResponse(default_ic, headers={"Cache-Control": "no-cache, max-age=60"})
    im = Image.new("RGBA", (88, 88), (38, 40, 48, 255))
    d = ImageDraw.Draw(im)
    d.ellipse([28, 18, 60, 50], fill=(160, 168, 180, 255))
    d.chord([14, 52, 74, 96], 180, 360, fill=(160, 168, 180, 255))
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return web.Response(body=buf.getvalue(), content_type="image/png", headers={"Cache-Control": "no-cache, max-age=60"})


async def handle_items_lookup_batch(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    reqs = body.get("items") or []
    if not isinstance(reqs, list):
        return web.json_response({"ok": False, "error": "items must be array"}, status=400)
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    by_pair = {}
    for x in _all_items_map().values():
        key = f"{x.get('resType')}:{x.get('resKey')}"
        if key not in by_pair:
            by_pair[key] = x
    out_map = {}
    for entry in reqs[:60]:
        if not isinstance(entry, dict):
            continue
        k = f"{entry.get('resType')}:{entry.get('resKey')}"
        if k in by_pair and k not in out_map:
            out_map[k] = compact_item(by_pair[k], caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap)
    return web.json_response({"ok": True, "items": list(out_map.values()), "map": out_map})


async def handle_notifications_get(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    allow_guest = (request.query.get("guest") or "").strip() in ("1", "true", "yes")
    has_watch = bool(tok and watch_store.get_watch_by_token(STORAGE_DIR, tok))
    if not has_watch:
        if not allow_guest:
            return web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
        ann_meta = watch_store.get_announcements_meta(STORAGE_DIR, "")
        return web.json_response({"ok": True, "guest": True, "unreadCount": 0, "directUnreadCount": 0, "announcementsMeta": ann_meta, "notifications": []})
    try:
        limit = int(request.query.get("limit") or 60)
    except ValueError:
        limit = 60
    items, unread = watch_store.get_notifications(STORAGE_DIR, tok, limit=limit, exclude_releases=True)
    wmap_n = watch_store.load_watches_map(STORAGE_DIR)
    for it in items:
        if it.get("actorToken"):
            it["actorWatchAvatar"] = _watch_avatar_url(it["actorToken"])
            a_raw = watch_store.resolve_author_ref(STORAGE_DIR, it["actorToken"])
            if a_raw and a_raw in wmap_n:
                ahf = watch_store._public_profile_view(wmap_n[a_raw]).get("headframeUrl") or ""
                if ahf:
                    it["actorHeadframe"] = ahf
        raw_av = str(it.get("actorAvatar") or "")
        if raw_av.startswith("/assets/"):
            it["actorAvatar"] = f"{PUBLIC_BASE}{raw_av}"
        elif raw_av:
            ap, afb = resolve_url_pair(raw_av)
            it["actorAvatar"] = ap
            it["actorAvatarFallback"] = afb
    ann_meta = watch_store.get_announcements_meta(STORAGE_DIR, tok)
    urge_items, urge_unread = watch_store.get_urge_notifications(STORAGE_DIR, tok, limit=1)
    urge_meta = {
        "totalCount": len(watch_store.get_urge_notifications(STORAGE_DIR, tok, limit=100)[0]),
        "unreadCount": urge_unread,
        "latestSnippet": urge_items[0]["snippet"] if urge_items else "暂无催更通知",
        "latestTime": urge_items[0]["createdAtText"] if urge_items else "",
    }
    total_unread = unread + int(ann_meta.get("unreadCount") or 0) + urge_unread
    return web.json_response({
        "ok": True,
        "unreadCount": total_unread,
        "directUnreadCount": unread,
        "announcementsMeta": ann_meta,
        "urgeMeta": urge_meta,
        "notifications": items,
    })


async def handle_notification_body(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    nid = request.match_info.get("nid", "").strip()
    if nid.startswith("ann_"):
        ann = watch_store.get_announcement(STORAGE_DIR, nid, reader_tok=tok)
        if not ann:
            return web.json_response({"ok": False, "error": "公告不存在"}, status=404)
        ann["actorWatchAvatar"] = _watch_avatar_url(ann.get("actorToken") or "OFFICIAL")
        if str(ann.get("actorAvatar") or "").startswith("/assets/"):
            ann["actorAvatar"] = f"{PUBLIC_BASE}{ann['actorAvatar']}"
        return web.json_response({"ok": True, **ann})
    if not tok or not watch_store.get_watch_by_token(STORAGE_DIR, tok):
        return web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
    r = watch_store.get_notification_body(STORAGE_DIR, tok, nid)
    if not r:
        return web.json_response({"ok": False, "error": "消息不存在"}, status=404)
    if r.get("actorToken"):
        r["actorWatchAvatar"] = _watch_avatar_url(r["actorToken"])
    if str(r.get("actorAvatar") or "").startswith("/assets/"):
        r["actorAvatar"] = f"{PUBLIC_BASE}{r['actorAvatar']}"
    watch_store.mark_notifications_read(STORAGE_DIR, tok, notif_ids=[nid])
    return web.json_response({"ok": True, **r})


async def handle_announcements_list(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    try:
        limit = int(request.query.get("limit") or 40)
    except ValueError:
        limit = 40
    items, unread = watch_store.list_announcements(STORAGE_DIR, reader_tok=tok, limit=limit)
    for it in items:
        it["actorWatchAvatar"] = _watch_avatar_url(it.get("actorToken") or "OFFICIAL")
        if str(it.get("actorAvatar") or "").startswith("/assets/"):
            it["actorAvatar"] = f"{PUBLIC_BASE}{it['actorAvatar']}"
    return web.json_response({"ok": True, "unreadCount": unread, "announcements": items})


async def handle_announcement_detail(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    ann_id = request.match_info.get("ann_id", "").strip()
    ann = watch_store.get_announcement(STORAGE_DIR, ann_id, reader_tok=tok)
    if not ann:
        return web.json_response({"ok": False, "error": "公告不存在"}, status=404)
    ann["actorWatchAvatar"] = _watch_avatar_url(ann.get("actorToken") or "OFFICIAL")
    if str(ann.get("actorAvatar") or "").startswith("/assets/"):
        ann["actorAvatar"] = f"{PUBLIC_BASE}{ann['actorAvatar']}"
    return web.json_response({"ok": True, "announcement": ann, **ann})


async def handle_announcements_read(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if not tok or not watch_store.get_watch_by_token(STORAGE_DIR, tok):
        return web.json_response({"ok": True, "marked": 0})
    aids = None
    try:
        body = await request.json()
        if isinstance(body, dict) and isinstance(body.get("ids"), list):
            aids = body.get("ids")
    except Exception:
        pass
    changed = watch_store.mark_announcements_read(STORAGE_DIR, tok, ann_ids=aids)
    return web.json_response({"ok": True, "marked": changed, "unreadCount": watch_store.get_unread_count(STORAGE_DIR, tok)})


async def handle_notifications_read(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if not tok or not watch_store.get_watch_by_token(STORAGE_DIR, tok):
        return web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
    nids = None
    try:
        body = await request.json()
        if isinstance(body, dict) and isinstance(body.get("ids"), list):
            nids = body.get("ids")
    except Exception:
        pass
    changed = watch_store.mark_notifications_read(STORAGE_DIR, tok, notif_ids=nids)
    if nids is None:
        changed += watch_store.mark_announcements_read(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "marked": changed, "unreadCount": watch_store.get_unread_count(STORAGE_DIR, tok)})


async def handle_watch_binding_status(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if not tok or not watch_store.get_watch_by_token(STORAGE_DIR, tok):
        return web.json_response({"ok": True, "bound": False, "deviceCount": 0})
    cnt = watch_store.count_active_watch_sessions(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "bound": cnt > 0, "deviceCount": cnt})


async def handle_watch_sessions_revoke(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    removed = watch_store.revoke_all_watch_sessions(STORAGE_DIR, tok)
    return web.json_response({"ok": True, "revoked": removed, "deviceCount": 0})


async def _save_processed_avatar(tok, raw_bytes):
    if not raw_bytes:
        return web.json_response({"ok": False, "error": "请选择头像图片"}, status=400)
    if len(raw_bytes) > 6 * 1024 * 1024:
        return web.json_response({"ok": False, "error": "头像图片不能超过 6MB"}, status=413)
    tmp_dir = os.path.join(STORAGE_DIR, "_tmp_avatar")
    os.makedirs(tmp_dir, exist_ok=True)
    ts = int(time.time())
    pub_id = watch_store.public_id_for_token(STORAGE_DIR, tok)
    tmp_png = os.path.join(tmp_dir, f"{tok}_{ts}.png")
    try:
        def _prep():
            with Image.open(io.BytesIO(raw_bytes)) as im:
                im.load()
                im = ImageOps.exif_transpose(im)
                rgb = im.convert("RGBA")
                side = min(rgb.width, rgb.height)
                left = (rgb.width - side) // 2
                top = (rgb.height - side) // 2
                sq = rgb.crop((left, top, left + side, top + side)).resize((160, 160), Image.Resampling.LANCZOS)
                sq.save(tmp_png, format="PNG", optimize=True)
        await asyncio.to_thread(_prep)
        cache_dir = os.path.join(STORAGE_DIR, "_avatar_cache")
        os.makedirs(cache_dir, exist_ok=True)
        shutil.copyfile(tmp_png, os.path.join(cache_dir, f"{tok}.png"))
        shutil.copyfile(tmp_png, os.path.join(cache_dir, f"{pub_id}.png"))
        avatar_url = f"{PUBLIC_BASE}/api/v1/avatar/{pub_id}.png?t={ts}"
        if cos_enabled():
            cos_key = f"avatars/{pub_id}_{ts}.png"
            cos_ok, cos_res = await asyncio.to_thread(upload_file_to_cos, tmp_png, cos_key, "image/png")
            if cos_ok:
                avatar_url = f"{COS_PUBLIC_BASE}/{cos_key}"
        prof = watch_store.update_profile(STORAGE_DIR, tok, avatar_url=avatar_url)
        av_p, av_fb = resolve_url_pair(avatar_url)
        return web.json_response({"ok": True, "avatarUrl": av_p, "avatarUrlFallback": av_fb, "watchAvatarUrl": f"{PUBLIC_BASE}/api/v1/avatar/{pub_id}.png?t={ts}", "profile": _present_profile(prof)})
    except Exception as e:
        print(f"[avatar] process error for {tok}: {e}", flush=True)
        return web.json_response({"ok": False, "error": f"头像处理失败: {e}"}, status=400)
    finally:
        if os.path.isfile(tmp_png):
            try:
                os.remove(tmp_png)
            except Exception:
                pass


async def handle_profile_avatar(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    ctype = (request.content_type or "").lower()
    raw_bytes = b""
    if "multipart/" in ctype:
        try:
            reader = await request.multipart()
            while True:
                part = await reader.next()
                if part is None:
                    break
                if part.name == "file" or part.filename:
                    chunks = []
                    total = 0
                    while True:
                        chunk = await part.read_chunk(65536)
                        if not chunk:
                            break
                        total += len(chunk)
                        if total > 6 * 1024 * 1024:
                            return web.json_response({"ok": False, "error": "头像图片不能超过 6MB"}, status=413)
                        chunks.append(chunk)
                    if chunks:
                        raw_bytes = b"".join(chunks)
                        break
        except Exception as exc:
            print(f"[avatar] multipart parse error for {tok}: {exc}", flush=True)
            return web.json_response({"ok": False, "error": f"头像传输解析失败: {exc}"}, status=400)
    elif ctype.startswith("image/") or ctype == "application/octet-stream":
        raw_bytes = await request.read()
    else:
        try:
            body = await request.json()
            b64 = str(body.get("imageBase64") or body.get("data") or "").strip()
            if "," in b64 and b64.lower().startswith("data:"):
                b64 = b64.split(",", 1)[1]
            if b64:
                import base64 as _b64
                raw_bytes = _b64.b64decode(b64)
        except Exception as exc:
            print(f"[avatar] json decode error for {tok}: {exc}", flush=True)
            return web.json_response({"ok": False, "error": "头像数据格式无效"}, status=400)
    return await _save_processed_avatar(tok, raw_bytes)


async def handle_profile_avatar_chunk(request):
    """Chunked Base64 avatar upload fallback for legacy watch firmwares with tight fetch body limits."""
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    b64 = str(body.get("data") or "").strip()
    reset = bool(body.get("reset"))
    finish = bool(body.get("finish"))
    stage_dir = os.path.join(STORAGE_DIR, "_tmp_avatar_chunks")
    os.makedirs(stage_dir, exist_ok=True)
    fpath = os.path.join(stage_dir, f"{tok}.bin")
    if b64:
        try:
            import base64 as _b64
            raw = _b64.b64decode(b64)
        except Exception:
            return web.json_response({"ok": False, "error": "分片编码无效"}, status=400)
        cur_sz = 0 if (reset or not os.path.isfile(fpath)) else os.path.getsize(fpath)
        if cur_sz + len(raw) > 6 * 1024 * 1024:
            return web.json_response({"ok": False, "error": "头像图片不能超过 6MB"}, status=413)
        with open(fpath, "wb" if reset else "ab") as fp:
            fp.write(raw)
    if not finish:
        return web.json_response({"ok": True, "received": os.path.getsize(fpath) if os.path.isfile(fpath) else 0})
    if not os.path.isfile(fpath):
        return web.json_response({"ok": False, "error": "未收到头像分片"}, status=400)
    with open(fpath, "rb") as fp:
        all_bytes = fp.read()
    try:
        os.remove(fpath)
    except Exception:
        pass
    return await _save_processed_avatar(tok, all_bytes)


def _transcode_personal_bg_png_bytes(raw_bytes):
    """Transcode any watch photo (JPG/PNG/WebP/HEIF-like) into official com.xtc.personalcenter
    watch-native 320x360 RGBA PNG (bit_depth=8, color_type=6, interlace=0, <= 140KB) —
    exact IHDR match with official bg_boy.png to eliminate black screen & decode lag."""
    with Image.open(io.BytesIO(raw_bytes)) as src:
        src.load()
        src = ImageOps.exif_transpose(src)
        rgb = src.convert("RGB")
        tw, th = 320, 360
        ratio_src = rgb.width / max(1, rgb.height)
        ratio_tgt = tw / float(th)
        if ratio_src > ratio_tgt:
            crop_h = rgb.height
            crop_w = max(1, int(round(crop_h * ratio_tgt)))
        else:
            crop_w = rgb.width
            crop_h = max(1, int(round(crop_w / ratio_tgt)))
        left = max(0, (rgb.width - crop_w) // 2)
        top = max(0, (rgb.height - crop_h) // 2)
        bg_im = rgb.crop((left, top, left + crop_w, top + crop_h)).resize((tw, th), Image.Resampling.LANCZOS)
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
        return pbytes


async def _save_ephemeral_pbg_png(tok, raw_bytes):
    if not raw_bytes:
        return web.json_response({"ok": False, "error": "请选择背景图片"}, status=400)
    if len(raw_bytes) > 8 * 1024 * 1024:
        return web.json_response({"ok": False, "error": "背景图片不能超过 8MB"}, status=413)
    tmp_dir = os.path.join(STORAGE_DIR, "_tmp_pbg")
    os.makedirs(tmp_dir, exist_ok=True)
    # Auto-clean expired ephemeral files (> 30 min old)
    now_ts = time.time()
    try:
        for fn in os.listdir(tmp_dir):
            fp = os.path.join(tmp_dir, fn)
            if os.path.isfile(fp) and now_ts - os.path.getmtime(fp) > 1800:
                os.remove(fp)
    except Exception:
        pass
    try:
        pbytes = await asyncio.to_thread(_transcode_personal_bg_png_bytes, raw_bytes)
        pid = f"{tok[:4].lower()}_{int(now_ts)}_{uuid.uuid4().hex[:6]}"
        out_path = os.path.join(tmp_dir, f"{pid}.png")
        with open(out_path, "wb") as fp:
            fp.write(pbytes)
        return web.json_response({
            "ok": True,
            "id": pid,
            "width": 320,
            "height": 360,
            "sizeBytes": len(pbytes),
            "sizeKb": max(1, round(len(pbytes) / 1024)),
            "pngUrl": f"{PUBLIC_BASE}/api/v1/pbg/tmp/{pid}.png",
        })
    except Exception as exc:
        print(f"[pbg-transcode] error for {tok}: {exc}", flush=True)
        return web.json_response({"ok": False, "error": f"背景转码失败: {exc}"}, status=400)


async def handle_pbg_transcode(request):
    """Private ephemeral watch photo -> 320x360 official RGBA PNG transcoder (never published to lobby)."""
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    ctype = (request.content_type or "").lower()
    raw_bytes = b""
    if "multipart/" in ctype:
        try:
            reader = await request.multipart()
            while True:
                part = await reader.next()
                if part is None:
                    break
                if part.name == "file" or part.filename:
                    chunks = []
                    total = 0
                    while True:
                        chunk = await part.read_chunk(65536)
                        if not chunk:
                            break
                        total += len(chunk)
                        if total > 8 * 1024 * 1024:
                            return web.json_response({"ok": False, "error": "背景图片不能超过 8MB"}, status=413)
                        chunks.append(chunk)
                    if chunks:
                        raw_bytes = b"".join(chunks)
                        break
        except Exception as exc:
            return web.json_response({"ok": False, "error": f"传输解析失败: {exc}"}, status=400)
    elif ctype.startswith("image/") or ctype == "application/octet-stream":
        raw_bytes = await request.read()
    else:
        try:
            body = await request.json()
            b64 = str(body.get("imageBase64") or body.get("data") or "").strip()
            if "," in b64 and b64.lower().startswith("data:"):
                b64 = b64.split(",", 1)[1]
            if b64:
                raw_bytes = base64.b64decode(b64)
        except Exception:
            return web.json_response({"ok": False, "error": "背景数据格式无效"}, status=400)
    return await _save_ephemeral_pbg_png(tok, raw_bytes)


async def handle_pbg_transcode_chunk(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    b64 = str(body.get("data") or "").strip()
    reset = bool(body.get("reset"))
    finish = bool(body.get("finish"))
    stage_dir = os.path.join(STORAGE_DIR, "_tmp_pbg_chunks")
    os.makedirs(stage_dir, exist_ok=True)
    fpath = os.path.join(stage_dir, f"{tok}.bin")
    if b64:
        try:
            raw = base64.b64decode(b64)
        except Exception:
            return web.json_response({"ok": False, "error": "分片编码无效"}, status=400)
        cur_sz = 0 if (reset or not os.path.isfile(fpath)) else os.path.getsize(fpath)
        if cur_sz + len(raw) > 8 * 1024 * 1024:
            return web.json_response({"ok": False, "error": "背景图片不能超过 8MB"}, status=413)
        with open(fpath, "wb" if reset else "ab") as fp:
            fp.write(raw)
    if not finish:
        return web.json_response({"ok": True, "received": os.path.getsize(fpath) if os.path.isfile(fpath) else 0})
    if not os.path.isfile(fpath):
        return web.json_response({"ok": False, "error": "未收到背景分片"}, status=400)
    with open(fpath, "rb") as fp:
        all_bytes = fp.read()
    try:
        os.remove(fpath)
    except Exception:
        pass
    return await _save_ephemeral_pbg_png(tok, all_bytes)


async def handle_pbg_tmp_png(request):
    pid = re.sub(r"[^A-Za-z0-9_-]", "", str(request.match_info.get("pid") or ""))
    if not pid:
        return web.Response(status=404, text="not found")
    fpath = os.path.join(STORAGE_DIR, "_tmp_pbg", f"{pid}.png")
    if not os.path.isfile(fpath):
        return web.Response(status=404, text="expired")
    return web.FileResponse(fpath, headers={"Content-Type": "image/png", "Cache-Control": "no-store"})


async def handle_checkin_calendar(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        y = int(request.query.get("year") or 0) or None
        m = int(request.query.get("month") or 0) or None
    except ValueError:
        y, m = None, None
    res = watch_store.get_checkin_calendar(STORAGE_DIR, tok, year=y, month=m)
    return web.json_response(res, status=200 if res.get("ok") else 404)


async def handle_checkin_do(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    res = watch_store.do_daily_checkin(STORAGE_DIR, tok)
    if res.get("ok"):
        res["calendar"] = watch_store.get_checkin_calendar(STORAGE_DIR, tok)
    try:
        cres = await credit_engine.do_credit_checkin(STORAGE_DIR, tok)
        res["creditReward"] = int(cres.get("reward") or 0) if cres.get("ok") else 0
        if "balance" in cres:
            res["creditBalance"] = int(cres.get("balance") or 0)
        res["creditAlreadyChecked"] = bool(cres.get("alreadyCheckedIn") or cres.get("alreadyChecked"))
        res["creditMessage"] = cres.get("message") or cres.get("error") or ""
    except Exception:
        pass
    return web.json_response(res, status=200 if res.get("ok") else 400)


async def handle_watch_device_info_get(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    snap = watch_store.get_device_snapshot(STORAGE_DIR, tok)
    w = watch_store.get_watch_by_token(STORAGE_DIR, tok) or {}
    return web.json_response({
        "ok": True,
        "snapshot": snap,
        "hasSnapshot": bool(snap.get("updatedAt")),
        "watch": {
            "model": w.get("model") or "",
            "firmware": w.get("firmware") or "",
            "createdAt": int(w.get("createdAt") or 0),
        },
    })


async def handle_watch_device_info_post(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    snap = watch_store.save_device_snapshot(STORAGE_DIR, tok, body if isinstance(body, dict) else {})
    if snap is None:
        return web.json_response({"ok": False, "error": "account not found"}, status=404)
    return web.json_response({"ok": True, "snapshot": snap})


async def handle_profile_email_send(request):
    tok, _, err_resp = _check_web_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    email = str(body.get("email") or "").strip().lower()
    ok, msg, otp = watch_store.create_email_code(STORAGE_DIR, tok, email)
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    try:
        await asyncio.to_thread(watch_store.send_qq_smtp_code, email, otp)
    except Exception as e:
        watch_store.clear_email_code(STORAGE_DIR, tok)
        return web.json_response({"ok": False, "error": f"邮件发送失败: {e}"}, status=502)
    return web.json_response({"ok": True, "message": f"验证码已发送至 {email}，10 分钟内有效"})


async def handle_profile_email_verify(request):
    tok, sid, err_resp = _check_web_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    email = str(body.get("email") or "").strip().lower()
    code = str(body.get("code") or "").strip()
    ok, msg, prof = watch_store.verify_email_code(STORAGE_DIR, tok, email, code)
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    return web.json_response({"ok": True, "message": msg, "profile": _present_profile(prof), "sessionToken": sid})


async def handle_profile_2fa_setup(request):
    tok, _, err_resp = _check_web_auth(request)
    if err_resp:
        return err_resp
    res = watch_store.setup_pending_totp(STORAGE_DIR, tok)
    if not res:
        return web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
    def _qr_b64():
        import base64
        qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=5, border=2)
        qr.add_data(res["otpauthUrl"])
        qr.make(fit=True)
        img = qr.make_image(fill_color="#111115", back_color="#FFFFFF").convert("RGB").resize((180, 180), Image.Resampling.NEAREST)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    qr_url = await asyncio.to_thread(_qr_b64)
    return web.json_response({"ok": True, "secret": res["secret"], "otpauthUrl": res["otpauthUrl"], "qrDataUrl": qr_url})


async def handle_profile_2fa_verify(request):
    tok, sid, err_resp = _check_web_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    ok, msg, prof = watch_store.verify_and_enable_totp(STORAGE_DIR, tok, body.get("code") or "")
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    return web.json_response({"ok": True, "message": msg, "profile": _present_profile(prof), "sessionToken": sid})


async def handle_profile_2fa_disable(request):
    tok, _, err_resp = _check_web_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    ok, msg, prof = watch_store.disable_totp(STORAGE_DIR, tok, body.get("code") or "")
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    return web.json_response({"ok": True, "message": msg, "profile": _present_profile(prof)})


async def handle_watch_favorites_get(request):
    tok = request.match_info.get("token", "")
    favs = watch_store.get_favorites(STORAGE_DIR, tok)
    if favs is None:
        return web.json_response({"ok": False, "error": "invalid watch token"}, status=404)
    amap = _all_items_map()
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    norm_tok = watch_store.normalize_token(tok)
    store_filter = (request.query.get("store") or "all").strip().lower()
    t_screen = _resolve_target_screen(request)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=norm_tok)
    theme_items = []
    rpk_items = []
    for i in favs:
        obj = amap.get(i)
        if not obj:
            continue
        if obj.get("store") == "rpk" or str(i).startswith("rpk_"):
            rpk_items.append(rpk_routes._compact_rpk_app(
                obj, caller_tok=norm_tok, stats_map=stats_map, watches_map=wmap,
                comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE,
                resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR,
            ))
        elif _can_caller_view_item(obj, norm_tok):
            theme_items.append(compact_item(obj, caller_tok=norm_tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen))
    if store_filter == "rpk":
        items = rpk_items
    elif store_filter == "theme":
        items = theme_items
    else:
        items = theme_items + rpk_items
    return web.json_response({
        "ok": True,
        "favorites": favs,
        "store": store_filter,
        "themeCount": len(theme_items),
        "rpkCount": len(rpk_items),
        "themeItems": theme_items,
        "rpkItems": rpk_items,
        "items": items,
    })


async def handle_watch_favorites_post(request):
    tok = request.match_info.get("token", "")
    auth_tok, _, err = _check_actor_auth(request, explicit_token=tok)
    if err:
        return err
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    iid = str(body.get("itemId") or "").strip()
    amap_fav = _all_items_map()
    if not iid or iid not in amap_fav:
        return web.json_response({"ok": False, "error": "作品不存在"}, status=404)
    active = body.get("active", True)
    res = watch_store.set_favorite(STORAGE_DIR, auth_tok, iid, active=bool(active))
    if not res:
        return web.json_response({"ok": False, "error": "invalid watch or item"}, status=400)
    if active:
        try:
            fav_it = amap_fav.get(iid) or {}
            fav_cnt = watch_store.count_item_favorites(STORAGE_DIR, iid)
            watch_store.check_and_notify_work_milestone(
                STORAGE_DIR, iid, "favorites", fav_cnt,
                owner_token=fav_it.get("ownerToken") or "",
                item_name=fav_it.get("name") or iid,
            )
        except Exception:
            pass
    return web.json_response(dict({"ok": True}, **res))


async def handle_watch_favorites_delete(request):
    tok = request.match_info.get("token", "")
    auth_tok, _, err = _check_actor_auth(request, explicit_token=tok)
    if err:
        return err
    iid = request.match_info.get("item_id", "").strip()
    res = watch_store.set_favorite(STORAGE_DIR, auth_tok, iid, active=False)
    if not res:
        return web.json_response({"ok": False, "error": "invalid watch or item"}, status=400)
    return web.json_response(dict({"ok": True}, **res))


async def handle_watch_history_get(request):
    tok = request.match_info.get("token", "")
    hist = watch_store.get_push_history(STORAGE_DIR, tok)
    if hist is None:
        return web.json_response({"ok": False, "error": "invalid watch token"}, status=404)
    return web.json_response({"ok": True, "history": hist})


async def handle_app_update(request):
    try:
        client_code = int(request.query.get("versionCode") or 0)
    except ValueError:
        client_code = 0
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))

    beta_path = os.path.join(RPK_DIR, BETA_RPK_FILENAME)
    if caller_tok and caller_tok in BETA_TARGET_TOKENS and BETA_VERSION_CODE > STORE_VERSION_CODE and os.path.isfile(beta_path):
        has_upd = BETA_VERSION_CODE > client_code
        sz_b = os.path.getsize(beta_path)
        beta_s3 = ""
        if cos_sync.s3_enabled():
            if cos_sync.is_s3_public_ready_nonblocking():
                beta_s3 = cos_sync.s3_public_url_for_key(f"rpk/{BETA_RPK_FILENAME}")
            elif not cos_sync.s3_is_private():
                beta_s3 = cos_sync.s3_public_url_for_key(f"rpk/{BETA_RPK_FILENAME}")
        direct_u = f"{PUBLIC_BASE}/rpk/{BETA_RPK_FILENAME}"
        rm_beta = _release_meta_fields(BETA_VERSION, sz_b, force_beta=False)
        return web.json_response({
            "ok": True,
            "hasUpdate": has_upd,
            "forceUpdate": bool(has_upd and STORE_FORCE_UPDATE) if not rm_beta["isBeta"] else False,
            "versionName": BETA_VERSION,
            "versionCode": BETA_VERSION_CODE,
            "changelog": BETA_CHANGELOG,
            "cosUrl": beta_s3 or direct_u,
            "cosUrlFallback": direct_u,
            "directUrl": direct_u,
            **rm_beta,
        })

    latest_path = _resolve_latest_rpk_path()
    sz = os.path.getsize(latest_path) if os.path.isfile(latest_path) else 0
    has_upd = STORE_VERSION_CODE > client_code
    rpk_p, rpk_fb = _current_rpk_cos_pair()
    fast_s3 = ""
    if cos_sync.s3_enabled():
        s3_rpk_key = f"rpk/tovi_play_{STORE_VERSION}.rpk"
        fast_s3 = (
            cos_sync.s3_public_url_for_key(s3_rpk_key)
            if (cos_sync.is_s3_public_ready_nonblocking() or not cos_sync.s3_is_private())
            else cos_sync.sign_s3_get_url(s3_rpk_key, expires=86400, quantize_sec=14400)
        )
    rm_pub = _release_meta_fields(STORE_VERSION, sz, force_beta=False)
    return web.json_response({
        "ok": True,
        "hasUpdate": has_upd,
        "forceUpdate": bool(has_upd and STORE_FORCE_UPDATE),
        "versionName": STORE_VERSION,
        "versionCode": STORE_VERSION_CODE,
        "changelog": STORE_CHANGELOG,
        "cosUrl": rpk_p,
        "cosUrlFallback": rpk_fb,
        "fastS3Url": fast_s3,
        "directUrl": f"{PUBLIC_BASE}/rpk/latest.rpk",
        **rm_pub,
    })


def _render_font_live_png(item, text):
    txt = str(text or "Tovi Play 12:34").strip()[:32] or "Tovi Play"
    rk = str(item.get("resKey") or "")
    cat = str(item.get("category") or "font")
    zip_candidates = [
        os.path.join(STORAGE_DIR, "z", cat, f"{rk}.zip"),
        os.path.join(STORAGE_DIR, "z", "comm", f"{rk}.zip"),
        os.path.join(STORAGE_DIR, "z", "diy", f"{rk}.zip"),
        os.path.join(STORAGE_DIR, "z", "font", f"{rk}.zip"),
    ]
    ttf_bytes = None
    for zp in zip_candidates:
        if os.path.isfile(zp):
            try:
                with zipfile.ZipFile(zp, "r") as zf:
                    for n in zf.namelist():
                        if n.lower().endswith((".ttf", ".otf")):
                            ttf_bytes = zf.read(n)
                            break
            except Exception:
                pass
        if ttf_bytes:
            break

    prev_cache_dir = os.path.join(STORAGE_DIR, "_font_preview_cache")
    os.makedirs(prev_cache_dir, exist_ok=True)
    prev_ttf_path = os.path.join(prev_cache_dir, f"{rk}.ttf")
    cache_ttf = os.path.join(STORAGE_DIR, "_font_cache", f"{rk}.ttf")

    if not ttf_bytes and os.path.isfile(cache_ttf):
        try:
            with open(cache_ttf, "rb") as fp:
                ttf_bytes = fp.read()
        except Exception:
            pass
    if not ttf_bytes and os.path.isfile(prev_ttf_path):
        try:
            with open(prev_ttf_path, "rb") as fp:
                ttf_bytes = fp.read()
        except Exception:
            pass

    if not ttf_bytes and cos_enabled():
        obj_key = cos_sync.extract_storage_key(item.get("resUrl") or "") or f"z/{cat}/{rk}.zip"
        tmp_zip = os.path.join(prev_cache_dir, f"{rk}_{os.getpid()}.zip")
        for candidate_key in [obj_key, f"z/comm/{rk}.zip", f"z/diy/{rk}.zip", f"z/font/{rk}.zip"]:
            if not candidate_key:
                continue
            try:
                cos_sync.download_active_object(candidate_key, tmp_zip)
                if os.path.isfile(tmp_zip):
                    with zipfile.ZipFile(tmp_zip, "r") as zf:
                        for n in zf.namelist():
                            if n.lower().endswith((".ttf", ".otf")):
                                ttf_bytes = zf.read(n)
                                break
                if ttf_bytes:
                    with open(prev_ttf_path, "wb") as fp:
                        fp.write(ttf_bytes)
                    # Trim preview cache to latest 40 fonts (~80MB max)
                    cached_files = sorted(
                        [os.path.join(prev_cache_dir, f) for f in os.listdir(prev_cache_dir) if f.endswith(".ttf")],
                        key=lambda p: os.path.getmtime(p),
                        reverse=True,
                    )
                    for old_p in cached_files[40:]:
                        try:
                            os.remove(old_p)
                        except Exception:
                            pass
                    break
            except Exception:
                pass
            finally:
                if os.path.isfile(tmp_zip):
                    try:
                        os.remove(tmp_zip)
                    except Exception:
                        pass

    font_obj = None
    if ttf_bytes:
        try:
            font_obj = ImageFont.truetype(io.BytesIO(ttf_bytes), 30)
        except Exception:
            font_obj = None
    if font_obj is None:
        font_obj = ImageFont.load_default()

    im = Image.new("RGB", (540, 110), (20, 22, 28))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([1, 1, 538, 108], radius=16, outline=(52, 58, 72), width=1)
    bb = d.textbbox((0, 0), txt, font=font_obj)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    tx = max(16, (540 - tw) // 2 - bb[0])
    ty = (110 - th) // 2 - bb[1]
    d.text((tx, ty), txt, font=font_obj, fill=(244, 246, 250))
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


async def handle_font_preview(request):
    iid = (request.query.get("id") or "").strip()
    txt = (request.query.get("text") or "Tovi 个性主题商店 10:09").strip()
    amap = _all_items_map()
    item = amap.get(iid)
    if not item or int(item.get("resType") or 0) != 19:
        item = next((x for x in amap.values() if int(x.get("resType") or 0) == 19 and str(x.get("resKey")) == iid), None)
    if not item or int(item.get("resType") or 0) != 19:
        return web.Response(status=404, text="font not found")
    png_data = await asyncio.to_thread(_render_font_live_png, item, txt)
    return web.Response(body=png_data, content_type="image/png", headers={"Cache-Control": "public, max-age=300"})


async def handle_upload_inspect(request):
    ctype = (request.content_type or "").lower()
    if "multipart/" not in ctype:
        return web.json_response({"ok": False, "error": "require multipart"}, status=400)
    kind = "font"
    filename = ""
    raw_bytes = b""
    reader = await request.multipart()
    while True:
        part = await reader.next()
        if part is None:
            break
        if part.name == "kind":
            kind = (await part.text()).strip().lower()
        elif part.name == "file":
            filename = str(part.filename or "")
            chunks = []
            total = 0
            while True:
                chunk = await part.read_chunk(65536)
                if not chunk:
                    break
                total += len(chunk)
                if total > 18 * 1024 * 1024:
                    return web.json_response({"ok": False, "error": "file > 18MB"}, status=413)
                chunks.append(chunk)
            raw_bytes = b"".join(chunks)
    if not raw_bytes:
        return web.json_response({"ok": False, "error": "empty file"}, status=400)
    res = await asyncio.to_thread(validator.inspect_upload_preview, kind, raw_bytes, filename)
    return web.json_response(res)


async def handle_web_manifest(request):
    mf = os.path.join(WEB_DIR, "manifest.webmanifest")
    if not os.path.isfile(mf):
        return web.Response(status=404, text="not found")
    resp = web.FileResponse(mf)
    resp.headers["Content-Type"] = "application/manifest+json; charset=utf-8"
    return resp


async def handle_qr_png(request):
    raw_name = request.match_info.get("token", "")
    tok = watch_store.normalize_token(raw_name.replace(".png", ""))
    if not tok:
        return web.Response(status=404, text="invalid token")
    url = f"{PUBLIC_BASE}/?bind={tok}"

    def _render():
        qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=6, border=2)
        qr.add_data(url)
        qr.make(fit=True)
        img = qr.make_image(fill_color="#111115", back_color="#FFFFFF").convert("RGB")
        img = img.resize((180, 180), Image.Resampling.NEAREST)
        buf = io.BytesIO()
        img.save(buf, format="PNG", optimize=True)
        return buf.getvalue()

    png_data = await asyncio.to_thread(_render)
    return web.Response(body=png_data, content_type="image/png", headers={"Cache-Control": "public, max-age=3600"})


async def handle_upload(request):
    ctype = (request.content_type or "").lower()
    if "multipart/" not in ctype:
        return web.json_response({"ok": False, "error": "请使用 multipart/form-data 上传文件"}, status=400)

    fields = {}
    filename = ""
    raw_bytes = b""
    reader = await request.multipart()
    while True:
        part = await reader.next()
        if part is None:
            break
        if part.name == "file":
            filename = str(part.filename or "")
            chunks = []
            total = 0
            while True:
                chunk = await part.read_chunk(65536)
                if not chunk:
                    break
                total += len(chunk)
                if total > 18 * 1024 * 1024:
                    return web.json_response({"ok": False, "error": "文件体积不能超过 18MB"}, status=413)
                chunks.append(chunk)
            raw_bytes = b"".join(chunks)
        else:
            fields[part.name] = (await part.text()).strip()

    kind = (fields.get("kind") or "").lower()
    if kind not in ("dial", "icon", "font", "headframe", "bubble", "wallpaper", "personal_bg"):
        return web.json_response({"ok": False, "error": f"不支持的资源类型: {kind}"}, status=400)
    if not raw_bytes:
        return web.json_response({"ok": False, "error": "请先选择要上传的资源文件"}, status=400)

    owner_token = watch_store.normalize_token(fields.get("ownerToken") or request.headers.get("X-Watch-Token"))
    owner_token, _, auth_err = _check_actor_auth(request, explicit_token=owner_token)
    if auth_err:
        return auth_err
    ub = account_sanctions.check_upload_banned(STORAGE_DIR, watch_token=owner_token)
    if ub:
        return _upload_ban_block_response(ub)

    if str(fields.get("termsAccepted") or "").lower() in ("1", "true", "yes"):
        rpk_engine.record_terms_acceptance(STORAGE_DIR, owner_token, fields.get("termsVersion") or rpk_engine.TERMS_VERSION)
    elif not rpk_engine.get_terms_acceptance(STORAGE_DIR, owner_token):
        return web.json_response({"ok": False, "error": "上传作品前请先阅读并同意《Tovi Play 主题与应用上传分发管理办法》"}, status=400)

    visibility = "private" if fields.get("visibility") == "private" else "public"
    target_tokens = []
    raw_targets = fields.get("targetTokens") or ""
    if raw_targets:
        try:
            parsed_t = json.loads(raw_targets)
            if isinstance(parsed_t, list):
                target_tokens = [watch_store.normalize_token(x) for x in parsed_t if watch_store.normalize_token(x)]
        except Exception:
            target_tokens = [watch_store.normalize_token(x) for x in raw_targets.split(",") if watch_store.normalize_token(x)]
    if visibility == "private" and not target_tokens:
        target_tokens = [owner_token]

    res_key, _ = watch_store.next_community_res_key(STORAGE_DIR)
    name = (fields.get("name") or os.path.splitext(filename)[0] or f"用户作品 {res_key}").strip()[:24]
    desc = (fields.get("desc") or "").strip()[:120]
    author_field = (fields.get("author") or "").strip()[:24]
    s_err = await _enforce_safety(owner_token, "upload", f"{name}\n{desc}\n{author_field}".strip(), item_name=name)
    if s_err:
        return s_err
    prof = watch_store.get_profile(STORAGE_DIR, owner_token)
    default_pub = (prof.get("nickname") if prof else "") or "Tovi 创作者"
    author_name = author_field or default_pub
    is_custom_author = bool(author_field and author_field != default_pub)

    out_zip = os.path.join(STORAGE_DIR, "z", "comm", f"{res_key}.zip")
    out_png = os.path.join(STORAGE_DIR, "p", "comm", f"{res_key}.png")
    out_jpg = os.path.join(STORAGE_DIR, "img", "wallpaper", f"{res_key}.jpg")
    out_pbg = os.path.join(STORAGE_DIR, "img", "pbg", f"{res_key}.png")
    os.makedirs(os.path.dirname(out_zip), exist_ok=True)
    os.makedirs(os.path.dirname(out_png), exist_ok=True)

    type_map = {"dial": 9, "icon": 10, "font": 19, "headframe": 8, "bubble": 7, "wallpaper": 15, "personal_bg": 21}
    if kind == "dial":
        ok, checks, info = await asyncio.to_thread(validator.validate_and_pack_dial, raw_bytes, res_key, out_zip, out_png)
    elif kind == "icon":
        ok, checks, info = await asyncio.to_thread(validator.validate_and_pack_icon, raw_bytes, res_key, out_zip, out_png)
    elif kind == "font":
        import font_worker
        ok, checks, info = await font_worker.run_validate_and_pack_font(raw_bytes, filename, name, res_key, out_zip, out_png, STORAGE_DIR)
    elif kind == "headframe":
        ok, checks, info = await asyncio.to_thread(validator.validate_and_pack_headframe, raw_bytes, filename, res_key, out_zip, out_png)
    elif kind == "bubble":
        ok, checks, info = await asyncio.to_thread(validator.validate_and_pack_bubble, raw_bytes, filename, res_key, out_zip, out_png)
    elif kind == "personal_bg":
        ok, checks, info = await asyncio.to_thread(validator.validate_and_pack_personal_bg, raw_bytes, res_key, out_zip, out_png, out_pbg)
    else:
        ok, checks, info = await asyncio.to_thread(validator.validate_and_pack_wallpaper, raw_bytes, res_key, out_zip, out_png, out_jpg)

    if not ok:
        for p in (out_zip, out_png, out_jpg, out_pbg):
            if os.path.isfile(p):
                try:
                    os.remove(p)
                except Exception:
                    pass
        fail_msg = next((c["detail"] for c in checks if not c["ok"]), "固件校验未通过")
        st_fail = 429 if isinstance(info, dict) and info.get("queueBusy") else (413 if isinstance(info, dict) and info.get("tooLarge") else 400)
        return web.json_response({"ok": False, "error": fail_msg, "checks": checks}, status=st_fail)

    # Vision AI safety check on rendered work preview / wallpaper / personal_bg image
    for _vp in (out_png, out_jpg, out_pbg):
        if os.path.isfile(_vp):
            with open(_vp, "rb") as _vfp:
                _vbytes = _vfp.read()
            vres = await vision_safety.moderate_image_bytes(STORAGE_DIR, _vbytes, scene=f"work_{kind}", actor_token=owner_token, target_id=res_key)
            if not vres.get("allowed", True):
                for _dp in (out_zip, out_png, out_jpg, out_pbg):
                    if os.path.isfile(_dp):
                        try:
                            os.remove(_dp)
                        except Exception:
                            pass
                return web.json_response({"ok": False, "error": f"作品视觉画面未通过 AI 内容安全审核：{vres.get('reason', '包含违规画面')}"}, status=400)
            break

    preview_url = f"{PUBLIC_BASE}/p/comm/{res_key}.png"
    album_img_url = f"{PUBLIC_BASE}/img/pbg/{res_key}.png" if kind == "personal_bg" else ""
    if cos_enabled():
        cos_ok, cos_res = await asyncio.to_thread(upload_file_to_cos, out_zip, f"z/comm/{res_key}.zip")
        if not cos_ok:
            return web.json_response({"ok": False, "error": f"COS上传失败: {cos_res}", "checks": checks}, status=502)
        p_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_png, f"p/comm/{res_key}.png", "image/png")
        if p_ok:
            preview_url = f"{COS_PUBLIC_BASE}/p/comm/{res_key}.png"
        if kind == "wallpaper" and os.path.isfile(out_jpg):
            j_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_jpg, f"img/comm/{res_key}.jpg", "image/jpeg")
            if j_ok:
                album_img_url = f"{COS_PUBLIC_BASE}/img/comm/{res_key}.jpg"
        if kind == "personal_bg" and os.path.isfile(out_pbg):
            bg_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_pbg, f"img/pbg/{res_key}.png", "image/png")
            if bg_ok:
                album_img_url = f"{COS_PUBLIC_BASE}/img/pbg/{res_key}.png"
        # Keep local hot-cache copies on disk for zero cold-miss watch download latency.

    default_desc_map = {
        "dial": "用户上传自定义表盘 · 已通过固件校验",
        "icon": "用户上传桌面图标包 · 已通过固件校验",
        "font": f"用户上传全局字体({info.get('hanGlyphs', 0)}字) · 已通过sfon校验",
        "headframe": "用户上传微聊头像框 · 已规范130x130+88x88",
        "bubble": "用户上传聊天气泡 · 已规范纯RGBA切图",
        "wallpaper": "用户上传壁纸 · 已转码240x240规范格式",
        "personal_bg": "手表个人中心背景 · 已按官方 8:9 比例(320×360 RGBA PNG)等比无失真裁剪",
    }
    raw_tags_str = fields.get("tags") or ""
    tags = []
    if raw_tags_str:
        try:
            pt = json.loads(raw_tags_str)
            if isinstance(pt, list):
                tags = [str(t).strip()[:16] for t in pt if str(t).strip()][:8]
        except Exception:
            tags = [t.strip()[:16] for t in raw_tags_str.split(",") if t.strip()][:8]
    if not tags:
        cat_tag_map = {"dial": "表盘", "icon": "图标包", "font": "全局中文", "headframe": "头像框", "wallpaper": "壁纸", "personal_bg": "个人中心背景"}
        tags = [cat_tag_map.get(kind, "社区作品"), "DIY原创"]
    ok_pr, credit_price, err_pr = credit_engine.validate_work_price(STORAGE_DIR, owner_token, fields.get("creditPrice", 0))
    if not ok_pr:
        return web.json_response({"ok": False, "error": err_pr}, status=400)
    ok_lk, rel_links, removed_links, err_lk = await link_inspector.inspect_and_filter_links(fields.get("relatedLinks"))
    if not ok_lk:
        return web.json_response({"ok": False, "error": err_lk}, status=400)
    if rel_links:
        lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links)
        s_lk_err = await _enforce_safety(owner_token, "related_links", lk_txt, item_name=name)
        if s_lk_err:
            return s_lk_err
    raw_allow_wd = fields.get("allowWebDownload")
    allow_web_dl = True if raw_allow_wd is None else (str(raw_allow_wd).strip().lower() not in ("0", "false", "no", "off"))
    item = {
        "id": f"comm_{res_key}",
        "resKey": res_key,
        "resType": type_map[kind],
        "category": kind,
        "name": name,
        "desc": desc or default_desc_map[kind],
        "author": author_name,
        "workAuthor": author_name,
        "customAuthor": is_custom_author,
        "sizeKb": max(1, (info.get("zipSize", 1024) + 1023) // 1024),
        "resUrl": f"{DL_BASE}/comm/{res_key}.zip",
        "previewUrl": preview_url,
        "albumImgUrl": album_img_url,
        "isCombo": False,
        "isCommunity": True,
        "visibility": visibility,
        "ownerToken": owner_token,
        "targetTokens": target_tokens,
        "tags": tags,
        "relatedLinks": rel_links,
        "checks": checks,
        "creditPrice": credit_price,
        "allowWebDownload": allow_web_dl,
        "createdAt": int(time.time()),
    }
    watch_store.add_community_item(STORAGE_DIR, item)
    want_beta = str(fields.get("isBeta") or "0").strip().lower() in ("1", "true", "yes", "on")
    beta_wl_raw = str(fields.get("betaWhitelist") or "").strip()
    beta_note_raw = str(fields.get("betaNote") or "").strip()[:160]
    beta_info_created = None
    if want_beta and owner_token:
        beta_info_created = beta_channel.enable_beta(
            STORAGE_DIR, item["id"], "theme", owner_token, whitelist_tokens=beta_wl_raw, note=beta_note_raw
        )
    if owner_token:
        try:
            watch_store.grant_xp(STORAGE_DIR, owner_token, 40, reason="theme_upload", daily_cap=200, daily_key="upload")
        except Exception:
            pass
    if visibility == "public" and owner_token and not want_beta:
        _fanout_new_work_to_followers(owner_token, item)
    if visibility == "public":
        for _pl in i18n_service.CORE_LLM_LANGS:
            i18n_service.enqueue_background_translate(STORAGE_DIR, _pl, [item.get("name"), item.get("desc")])

    async def _bg_theme_ai_assist(it_snap):
        try:
            ares = await safety_engine.ai_assist_theme_check("theme_upload", {
                "id": it_snap["id"], "category": it_snap["category"],
                "name": it_snap["name"], "desc": it_snap["desc"], "tags": it_snap.get("tags") or [],
            })
            if ares.get("aiAvailable") or ares.get("verdict") != "SAFE":
                rpk_engine.append_ai_trace(STORAGE_DIR, {
                    "scene": "theme_ai_assist",
                    "kind": "theme",
                    "itemId": it_snap["id"],
                    "itemName": it_snap["name"],
                    "ownerToken": it_snap.get("ownerToken") or "",
                    "verdict": ares.get("verdict", "SAFE"),
                    "riskScore": ares.get("riskScore", 0),
                    "promptInjectionDetected": ares.get("promptInjectionDetected", False),
                    "reasons": ares.get("notes") or [],
                    "model": ares.get("model") or "",
                    "aiAvailable": bool(ares.get("aiAvailable")),
                    "actionTaken": "advisory_logged",
                    "canRollback": False,
                })
        except Exception:
            pass

    try:
        asyncio.create_task(_bg_theme_ai_assist(dict(item)))
    except Exception:
        pass

    push_results = []
    if target_tokens:
        push_results = watch_store.push_item_to_watches(STORAGE_DIR, item["id"], target_tokens)
        watch_store.record_download(STORAGE_DIR, item["id"], len(target_tokens))
        watch_store.append_push_history(STORAGE_DIR, owner_token, [{"itemId": item["id"], "itemName": name, "category": kind, "targetTokens": target_tokens}])

    return web.json_response({
        "ok": True,
        "item": normalize_item(item, caller_tok=owner_token),
        "betaInfo": beta_info_created,
        "checks": checks,
        "pushResults": push_results,
    })


async def handle_uploads_mine(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=tok)
    raw_mine = [
        x for x in (watch_store.load_community_items(STORAGE_DIR) + load_diy_index())
        if watch_store.normalize_token(x.get("ownerToken")) == tok
    ]
    raw_mine.sort(key=lambda r: int(r.get("createdAt") or 0), reverse=True)
    mine = [compact_item(x, caller_tok=tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map) for x in raw_mine]
    td_mine = []
    try:
        for qi in admin_store.list_takedowns(STORAGE_DIR, include_restored=False):
            raw_it = qi.get("item") or {}
            qid = str(qi.get("id") or raw_it.get("id") or "")
            if qid and not qid.startswith("rpk_") and watch_store.normalize_token(raw_it.get("ownerToken") or "") == tok:
                td_mine.append({
                    "id": qid,
                    "name": raw_it.get("name") or qid,
                    "category": raw_it.get("category") or "theme",
                    "previewUrl": normalize_public_url(raw_it.get("previewUrl") or ""),
                    "status": "takedown",
                    "takedownReason": qi.get("reason") or "经平台审核下架",
                    "takenDownAtText": qi.get("takenDownAtText") or "",
                })
    except Exception:
        pass
    return web.json_response({"ok": True, "total": len(mine), "items": mine, "takedown": td_mine})


async def handle_upload_delete(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    admin_env = os.environ.get("TOVI_ADMIN_TOKEN", "").strip()
    admin_ok = bool(admin_env and request.headers.get("X-Admin-Token", "").strip() == admin_env)
    if not admin_ok:
        tok, _, err_resp = _check_actor_auth(request)
        if err_resp:
            return err_resp
    ok, reason, deleted_item = watch_store.delete_community_item(STORAGE_DIR, item_id, tok, admin_ok=admin_ok)
    if ok and deleted_item:
        rk = str(deleted_item.get("resKey") or "")
        for key in (
            f"z/comm/{rk}.zip", f"p/comm/{rk}.png",
            f"img/comm/{rk}.jpg", f"img/wallpaper/{rk}.jpg",
            str(deleted_item.get("projectKey") or ""),
        ):
            if key:
                await asyncio.to_thread(cos_sync.delete_object_from_storage, key)
        return web.json_response({"ok": True})
    if reason == "not_found":
        with _APP_LOCK:
            diy_list, next_rk = load_diy_state()
            for idx, dit in enumerate(diy_list):
                if dit.get("id") == item_id or dit.get("resKey") == item_id:
                    if admin_ok or (tok and watch_store.normalize_token(dit.get("ownerToken")) == tok):
                        diy_list.pop(idx)
                        save_diy_state(diy_list, next_rk)
                        watch_store.scrub_item_references(STORAGE_DIR, dit["id"])
                        rk = str(dit.get("resKey") or "")
                        for lp in (
                            os.path.join(STORAGE_DIR, "z", "diy", f"{rk}.zip"),
                            os.path.join(STORAGE_DIR, "p", "diy", f"{rk}.png"),
                        ):
                            if os.path.isfile(lp):
                                try:
                                    os.remove(lp)
                                except Exception:
                                    pass
                        for key in (f"z/diy/{rk}.zip", f"p/diy/{rk}.png", str(dit.get("projectKey") or "")):
                            if key:
                                await asyncio.to_thread(cos_sync.delete_object_from_storage, key)
                        return web.json_response({"ok": True})
                    return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    code = 404 if reason == "not_found" else 403
    return web.json_response({"ok": False, "error": reason}, status=code)


async def handle_rpk_meta(request):
    latest = _resolve_latest_rpk_path()
    exists = os.path.isfile(latest)
    sz = os.path.getsize(latest) if exists else 0
    rpk_p, rpk_fb = _current_rpk_cos_pair()
    return web.json_response({
        "ok": True,
        "versionName": STORE_VERSION,
        "versionCode": STORE_VERSION_CODE,
        "forceUpdate": STORE_FORCE_UPDATE,
        "changelog": STORE_CHANGELOG,
        "available": exists,
        "downloadUrl": f"{PUBLIC_BASE}/rpk/latest.rpk",
        "cosUrl": rpk_p,
        "cosUrlFallback": rpk_fb,
        **_release_meta_fields(STORE_VERSION, sz, force_beta=False),
    })


async def handle_rpk_download(request):
    fn = (request.match_info.get("filename") or "latest.rpk").strip()
    if not SAFE_NAME_RE.match(fn) or not fn.endswith(".rpk"):
        return web.Response(status=404, text="not found")
    target = _resolve_latest_rpk_path() if fn in ("latest.rpk", "tovi_play_latest.rpk") else os.path.join(RPK_DIR, fn)
    if not os.path.isfile(target):
        return web.Response(status=404, text="rpk not found")
    s3_fn = os.path.basename(target) if fn in ("latest.rpk", "tovi_play_latest.rpk") else fn
    redir = _maybe_browser_s3_redirect(request, f"rpk/{s3_fn}")
    if redir is not None:
        return redir
    resp = web.FileResponse(target)
    resp.headers["Content-Type"] = "application/octet-stream"
    resp.headers["Content-Disposition"] = f'attachment; filename="{fn}"'
    resp.headers["Cache-Control"] = "public, max-age=300"
    return resp


async def handle_schema(request):
    return web.json_response({
        "ok": True,
        "version": STORE_VERSION,
        "apiBase": f"{PUBLIC_BASE}/api/v1",
        "cors": True,
        "endpoints": [
            {"method": "GET", "path": "/api/v1/meta", "desc": "Store metadata, category counts, DIY schema, latest RPK info"},
            {"method": "GET", "path": "/api/v1/catalog", "query": ["category", "q", "model", "sort", "page", "pageSize"]},
            {"method": "GET", "path": "/api/v1/items/{item_id}", "desc": "Full item detail + related items"},
            {"method": "GET", "path": "/api/v1/diy", "query": ["type=all|dial|font", "page", "pageSize"]},
            {"method": "POST", "path": "/api/v1/diy/dial", "desc": "Render & publish custom watch dial"},
            {"method": "POST", "path": "/api/v1/diy/font", "desc": "Compile TTF/OTF -> sfon global watch font"},
            {"method": "GET", "path": "/api/v1/diy/{code}", "desc": "Lookup 6-char DIY code"},
            {"method": "GET", "path": "/api/v1/rpk/latest", "desc": "Latest watch RPK metadata"},
            {"method": "GET", "path": "/rpk/latest.rpk", "desc": "Download latest watch RPK package"},
            {"method": "POST", "path": "/api/v1/watch/register", "desc": "Register watch and return 8-char identity token"},
            {"method": "POST", "path": "/api/v1/watch/bind", "desc": "Bind 8-char watch token from web"},
            {"method": "GET", "path": "/api/v1/watch/{token}/inbox", "desc": "Paginated watch private push inbox"},
            {"method": "POST", "path": "/api/v1/push", "desc": "Push resource ID to bound watches"},
            {"method": "POST", "path": "/api/v1/upload", "desc": "Upload resource with strict firmware verification"},
            {"method": "GET", "path": "/api/v1/uploads/mine", "desc": "List uploads owned by X-Watch-Token"},
            {"method": "DELETE", "path": "/api/v1/uploads/{item_id}", "desc": "Delete uploaded resource"},
        ],
    })


_HTML_CDN_CACHE = {}
_COMPAT_ASSET_SET_CACHE = {"ts": 0.0, "files": set()}


def _get_compat_asset_rel_set():
    now = time.time()
    if (now - _COMPAT_ASSET_SET_CACHE["ts"]) < 30.0 and _COMPAT_ASSET_SET_CACHE["files"]:
        return _COMPAT_ASSET_SET_CACHE["files"]
    compat_root = os.path.join(WEB_DIR, "assets", "compat")
    out = set()
    if os.path.isdir(compat_root):
        for r, _, fns in os.walk(compat_root):
            for fn in fns:
                if fn.endswith(".js"):
                    rel = os.path.relpath(os.path.join(r, fn), compat_root).replace("\\", "/")
                    out.add(rel)
    _COMPAT_ASSET_SET_CACHE["ts"] = now
    _COMPAT_ASSET_SET_CACHE["files"] = out
    return out


def _is_legacy_browser_request(request) -> bool:
    if request is None:
        return False
    try:
        q = request.query
        if q.get("compat") == "1":
            return True
        if q.get("compat") == "0":
            return False
        ua = request.headers.get("User-Agent") or ""
        if not ua:
            return False
        # Chromium / Chrome / CriOS < 90
        m_chr = re.search(r"(?:Chrome|CriOS|Chromium)/(\d+)\.", ua)
        if m_chr:
            if int(m_chr.group(1)) < 90:
                return True
        else:
            # Safari < 14
            m_saf = re.search(r"Version/(\d+)\.", ua)
            if m_saf and "Safari/" in ua and int(m_saf.group(1)) < 14:
                return True
        # Android < 10 often ships old system WebView
        m_and = re.search(r"Android\s+(\d+)", ua)
        if m_and and int(m_and.group(1)) < 10:
            return True
        # Legacy WebViews / TBS / X5 / IE
        if any(tok in ua for tok in ("TBS/", "X5/", "Trident/", "MSIE ", "UCBrowser/12", "UCBrowser/13")):
            return True
    except Exception:
        pass
    return False


def render_html_with_cdn(html_path, request=None):
    """
    Serve W3C-valid HTML with:
      - Zero scripts injected before <meta charset="utf-8"> and <meta name="viewport">
      - Automatic Chrome 66+ ES2017 compat bundle routing for older Chromium/WebView/Safari (?compat=1 or UA)
      - Direct Same-Origin escape hatch (?nocdn=1)
      - Compact China Multi-CDN loader (Tencent COS 443 gzip+CORS -> Same-Origin 443 -> Shanghai CDN)
      - Clean HTML attributes (no stray '/ onerror=') & ordered script fallback recovery
    """
    st = os.stat(html_path)
    nocdn = bool(request is not None and request.query.get("nocdn") == "1")
    compat_mode = _is_legacy_browser_request(request)
    via_relay_host = bool(request is not None and (request.headers.get("X-Tovi-Relay-Host") or "").strip())
    relay_hint = relay_health.get_public_hint(STORAGE_DIR)
    relay_mode = "same_origin_relay" if via_relay_host else ("hk_direct" if nocdn else str(relay_hint.get("preferredMode") or "sh_relay"))
    cos_ok = (not nocdn) and (bool(cos_sync.is_cos_healthy_nonblocking()) if hasattr(cos_sync, "is_cos_healthy_nonblocking") else False)
    ck = (html_path, st.st_mtime_ns, STATIC_CDN_BASE, API_RELAY_BASE, cos_ok, nocdn, compat_mode, relay_mode)
    hit = _HTML_CDN_CACHE.get(ck)
    if hit is not None:
        return hit
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()

    # Step 1: If legacy browser / ?compat=1, route ES2020+ JS files to pre-compiled Chrome 66+ compat copies
    if compat_mode:
        compat_set = _get_compat_asset_rel_set()
        if compat_set:
            def _to_compat_script(m):
                orig = m.group(2)  # /assets/foo.js?v=...
                rel_full = orig[8:]
                rel_no_qs, qs = (rel_full.split("?", 1) + [""])[:2]
                if rel_no_qs in compat_set:
                    new_orig = "/assets/compat/" + rel_no_qs + (("?" + qs) if qs else "")
                    return f"{m.group(1)}{new_orig}{m.group(3)}"
                return m.group(0)

            html = re.sub(r'(<script\b[^>]*\bsrc=")(/assets/[^"]+)("[^>]*></script>)', _to_compat_script, html)

    # Step 2: Determine primary static CDN base (COS 443 preferred; fallback #1 is ALWAYS Same-Origin /assets/ on port 443!)
    cb, cr, _, _, _ = cos_sync._get_cos_config() if hasattr(cos_sync, "_get_cos_config") else ("", "", "", "", "")
    cos_base = ""
    if (not nocdn) and cos_ok and cb and cr and os.environ.get("TOVI_COS_STATIC_ENABLED", "1").strip() != "0":
        cos_base = f"https://{cb}.cos.{cr}.myqcloud.com/play-assets"

    sh_base = "" if nocdn else str(STATIC_CDN_BASE or "").rstrip("/")
    pri_base = cos_base or sh_base
    has_cdn = bool(pri_base and not nocdn)

    if has_cdn:
        def _cdn_url(orig_path):
            rel = orig_path[8:]  # strip '/assets/'
            # Keep compat_polyfill.js & relay_accel.js ALWAYS same-origin so polyfills + relay engine never depend on external CDN
            if rel.startswith("compat_polyfill.js") or rel.startswith("relay_accel.js"):
                return orig_path, False
            return f"{pri_base}/{rel}", True

        def _rw_link(m):
            orig = m.group(2)
            pri, changed = _cdn_url(orig)
            if not changed:
                return m.group(0)
            attrs = m.group(3).rstrip()
            return f'{m.group(1)}{pri}{attrs} onerror="__TOVI_CDN_FB__(this,\'{orig}\')">'

        def _rw_script(m):
            orig = m.group(2)
            pri, changed = _cdn_url(orig)
            if not changed:
                return m.group(0)
            tail_attrs = m.group(3)  # preserves defer / async / crossorigin attributes!
            return f'{m.group(1)}{pri}" onerror="__TOVI_CDN_FB__(this,\'{orig}\')"{tail_attrs}</script>'

        def _rw_img(m):
            orig = m.group(2)
            pri, changed = _cdn_url(orig)
            if not changed:
                return m.group(0)
            attrs = m.group(3).rstrip()
            return f'{m.group(1)}{pri}{attrs} onerror="__TOVI_CDN_FB__(this,\'{orig}\')">'

        html = re.sub(r'(<link\b[^>]*\bhref=")(/assets/[^"]+)("[^>]*?)(?:\s*/)?\s*>', _rw_link, html)
        html = re.sub(r'(<script\b[^>]*\bsrc=")(/assets/[^"]+)"([^>]*>)\s*</script>', _rw_script, html)
        html = re.sub(r'(<img\b[^>]*\bsrc=")(/assets/[^"]+)("[^>]*?)(?:\s*/)?\s*>', _rw_img, html)

    # Compact boot script (<900 bytes, pure ES5) placed AFTER </title> so <meta charset> stays within first 100 bytes!
    cdn_boot = (
        '<script>(function(w,d){'
        f'w.__TOVI_CDN_BASE__={json.dumps(pri_base if has_cdn else "")};'
        f'w.__TOVI_SH_CDN_BASE__={json.dumps(sh_base)};'
        f'w.__TOVI_API_RELAY__={json.dumps("" if (nocdn or via_relay_host) else API_RELAY_BASE)};'
        f'w.__TOVI_RELAY_MODE__={json.dumps(relay_mode)};'
        f'w.__TOVI_COMPAT_MODE__={"true" if compat_mode else "false"};'
        'w.__TOVI_CDN_Q__=[];'
        'function fbList(orig){var out=[orig];var sh=w.__TOVI_SH_CDN_BASE__;'
        'if(sh&&orig.indexOf("/assets/")===0){var u=sh+"/"+orig.slice(8);if(u!==orig)out.push(u);}return out;}'
        'w.__TOVI_CDN_FB__=function(el,orig){if(!el)return;'
        'var list=fbList(orig);var idx=Number((el.getAttribute("data-fb-idx"))||0);'
        'if(idx>=list.length)return;var nextUrl=list[idx];el.setAttribute("data-fb-idx",String(idx+1));'
        'if(el.tagName==="LINK"){el.href=nextUrl;}'
        'else if(el.tagName==="IMG"){el.src=nextUrl;}'
        'else if(el.tagName==="SCRIPT"){w.__TOVI_CDN_Q__.push({orig:orig,idx:idx,list:list});}};'
        'w.__TOVI_RECOVER_ORIGIN__=function(){if(w.__TOVI_RECOVERING__)return;w.__TOVI_RECOVERING__=true;'
        'var q=w.__TOVI_CDN_Q__||[];if(!q.length)return;'
        'function run(i){if(i>=q.length)return;var it=q[i];'
        'function step(j){if(j>=it.list.length){run(i+1);return;}'
        'var s=d.createElement("script");s.src=it.list[j];s.async=false;'
        's.onload=function(){run(i+1);};s.onerror=function(){step(j+1);};d.body.appendChild(s);}'
        'step(it.idx);}run(0);};'
        '})(window,document);</script>'
    )
    cdn_flush = (
        '<script>(function(){if(window.__TOVI_CDN_Q__&&window.__TOVI_CDN_Q__.length&&'
        'typeof window.__TOVI_RECOVER_ORIGIN__==="function"){window.__TOVI_RECOVER_ORIGIN__();}})();</script>'
    )
    if "</title>" in html:
        html = html.replace("</title>", "</title>\n  " + cdn_boot, 1)
    else:
        html = html.replace("<head>", "<head>\n  " + cdn_boot, 1)
    html = html.replace("</body>", "  " + cdn_flush + "\n</body>", 1)

    if len(_HTML_CDN_CACHE) > 24:
        _HTML_CDN_CACHE.clear()
    _HTML_CDN_CACHE[ck] = html
    return html


async def handle_web_assets(request):
    tail = (request.match_info.get("tail") or "").lstrip("/")
    if not tail or ".." in tail:
        return web.Response(status=404, text="not found")
    assets_root = os.path.abspath(os.path.join(WEB_DIR, "assets"))
    target = os.path.abspath(os.path.join(assets_root, tail))
    if not target.startswith(assets_root + os.sep) or not os.path.isfile(target):
        return web.Response(status=404, text="not found")
    has_ver = bool(request.query.get("v"))
    is_vendor = tail.startswith("vendor/") or tail in ("mdui.css", "mdui.global.js", "jsQR.min.js")
    if has_ver or is_vendor or not tail.endswith((".js", ".css")):
        hdrs = {
            "Cache-Control": "public, max-age=2592000, immutable",
            "Access-Control-Allow-Origin": "*",
        }
    else:
        hdrs = {
            "Cache-Control": "no-cache, must-revalidate",
            "Access-Control-Allow-Origin": "*",
        }
    return web.FileResponse(target, headers=hdrs)


async def handle_internal_relay_health(request):
    """Authenticated endpoint for Shanghai Edge Monitor Daemon to push live link telemetry."""
    expected = (os.environ.get("TOVI_RELAY_TRUST_SECRET") or "").strip()
    got = (request.headers.get("X-Tovi-Edge-Relay") or "").strip()
    if not expected or got != expected:
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    if not isinstance(payload, dict):
        return web.json_response({"ok": False, "error": "invalid payload"}, status=400)

    def _notify_supers(title, body):
        try:
            st_adm = admin_store._load_admins(STORAGE_DIR)
            sent = set()
            for a in (st_adm.get("admins") or {}).values():
                if a.get("role") == "super_admin" and a.get("status") == "active":
                    wt = watch_store.normalize_token(a.get("boundWatchToken"))
                    if wt and wt not in sent:
                        sent.add(wt)
                        watch_store.push_notification(
                            STORAGE_DIR,
                            wt,
                            "system_alert",
                            title,
                            body,
                            extra={"kind": "relay_health"},
                        )
        except Exception:
            pass

    st = relay_health.record_probe(STORAGE_DIR, payload, notify_super_cb=_notify_supers)
    return web.json_response({
        "ok": True,
        "mode": st.get("mode"),
        "effectiveRoute": st.get("effectiveRoute"),
        "degraded": bool(st.get("degraded")),
    })


def _check_web_v2_eligibility(request, explicit_tok=""):
    """
    General Availability rollout for Tovi Play Web 2.0 (default 100% open to all users).
    Admins, official accounts, and opted-in users always remain eligible; TOVI_WEB_V2_ROLLOUT_PCT
    can still override the percentage if an operator ever wants to throttle rollout.
    """
    try:
        rollout_pct = int(os.environ.get("TOVI_WEB_V2_ROLLOUT_PCT", "100") or 100)
    except Exception:
        rollout_pct = 100
    rollout_pct = max(0, min(100, rollout_pct))

    tok = watch_store.normalize_token(
        explicit_tok
        or (request.headers.get("X-Watch-Token") if request else "")
        or (request.query.get("token") if request else "")
    )

    # 1. Active admin session cookie -> ALWAYS eligible
    if request is not None:
        adm_sid = (request.cookies.get("tovi_admin_sid") or "").strip()
        if adm_sid:
            try:
                ip = (request.headers.get("X-Real-IP") or request.remote or "").strip()
                ua = (request.headers.get("User-Agent") or "").strip()
                sess, rec, _err = admin_store.verify_admin_session(STORAGE_DIR, adm_sid, ip, ua)
                if sess and rec:
                    return True, "admin", rollout_pct
            except Exception:
                pass
        if (request.cookies.get("tovi_ui_ver") or "").strip().lower() == "v2":
            return True, "opted_in", rollout_pct

    # 2. Bound watch belongs to any active super_admin / sub_admin -> ALWAYS eligible
    if tok:
        wl = {x.strip().upper() for x in os.environ.get("TOVI_WEB_V2_WHITELIST", "").split(",") if x.strip()}
        if tok in wl:
            return True, "whitelist", rollout_pct
        try:
            st_adm = admin_store.load_accounts(STORAGE_DIR)
            for a in (st_adm.get("admins") or {}).values():
                if a.get("status") == "active" and watch_store.normalize_token(a.get("boundWatchToken")) == tok:
                    return True, "admin", rollout_pct
        except Exception:
            pass
        # 3. Official gold badge -> ALWAYS eligible
        try:
            b = watch_store.get_badge_info(STORAGE_DIR, tok) or {}
            tier = str(b.get("tier") or b.get("level") or "").lower()
            if tier in ("gold", "official"):
                return True, "official", rollout_pct
        except Exception:
            pass

    # 4. Deterministic random bucket per user (watch token, or persistent random cookie for guests)
    if rollout_pct <= 0:
        return False, "holdout", rollout_pct
    if rollout_pct >= 100:
        return True, "ga_all", rollout_pct

    if tok:
        digest = hashlib.sha256(f"tovi_web_v2_canary_2026:{tok}".encode("utf-8")).digest()
        bucket = int.from_bytes(digest[:4], "big") % 100
    else:
        bkt_raw = (request.cookies.get("tovi_v2_bkt") if request else "") or ""
        try:
            bucket = int(bkt_raw) % 100
        except Exception:
            bucket = secrets.randbelow(100)
    if bucket < rollout_pct:
        return True, "canary_lucky", rollout_pct
    return False, "holdout", rollout_pct


async def handle_web_v2_eligibility(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    bkt_cookie = (request.cookies.get("tovi_v2_bkt") or "").strip()
    new_bkt = None
    if not tok and not bkt_cookie.isdigit():
        new_bkt = str(secrets.randbelow(100))
    # Compute using existing or newly rolled guest bucket
    if new_bkt is not None:
        try:
            rollout_pct = max(0, min(100, int(os.environ.get("TOVI_WEB_V2_ROLLOUT_PCT", "100") or 100)))
        except Exception:
            rollout_pct = 100
        # Check admin cookie / opted_in / GA first
        elig, reason, pct = _check_web_v2_eligibility(request, "")
        if reason not in ("admin", "opted_in", "ga_all"):
            elig = int(new_bkt) < rollout_pct
            reason = "canary_lucky" if elig else "holdout"
            pct = rollout_pct
    else:
        elig, reason, pct = _check_web_v2_eligibility(request, tok)

    resp = web.json_response(
        {"ok": True, "eligible": bool(elig), "reason": reason, "rolloutPct": pct},
        headers={"Cache-Control": "no-store"},
    )
    if new_bkt is not None:
        resp.set_cookie("tovi_v2_bkt", new_bkt, max_age=2592000, path="/", samesite="Lax")
    return resp


async def handle_web_index(request):
    ui_q = (request.query.get("ui") or "").strip().lower()
    embed = (request.query.get("embed") or "").strip().lower()
    cookie_ui = (request.cookies.get("tovi_ui_ver") or "v2").strip().lower()
    eff_ui = ui_q if ui_q in ("v1", "v2") else cookie_ui
    is_diy_route = (request.path or "").rstrip("/") == "/diy"
    v2_idx = os.path.join(WEB_DIR, "v2", "index.html")
    use_v2 = (
        eff_ui == "v2"
        and not is_diy_route
        and embed not in ("diy", "sandbox")
        and not _is_legacy_browser_request(request)
        and os.path.isfile(v2_idx)
    )
    if use_v2:
        resp = web.Response(
            text=render_html_with_cdn(v2_idx, request=request),
            content_type="text/html",
            charset="utf-8",
            headers={"Cache-Control": "no-store, must-revalidate", "Vary": "Cookie, User-Agent"},
        )
    else:
        idx = os.path.join(WEB_DIR, "index.html")
        if not os.path.isfile(idx):
            return web.Response(status=404, text="Web DIY page missing")
        resp = web.Response(
            text=render_html_with_cdn(idx, request=request),
            content_type="text/html",
            charset="utf-8",
            headers={"Cache-Control": "no-store, must-revalidate", "Vary": "Cookie, User-Agent"},
        )
    if ui_q in ("v1", "v2") and embed not in ("diy", "sandbox"):
        resp.set_cookie("tovi_ui_ver", ui_q, max_age=31536000, path="/", samesite="Lax")
    return resp


async def handle_web_v2(request):
    v2_idx = os.path.join(WEB_DIR, "v2", "index.html")
    if _is_legacy_browser_request(request) or not os.path.isfile(v2_idx):
        if os.path.isfile(os.path.join(WEB_DIR, "index.html")):
            raise web.HTTPFound("/?ui=v1")
        return web.Response(status=404, text="Tovi Play 2.0 missing")
    resp = web.Response(
        text=render_html_with_cdn(v2_idx, request=request),
        content_type="text/html",
        charset="utf-8",
        headers={"Cache-Control": "no-store, must-revalidate", "Vary": "Cookie, User-Agent"},
    )
    if (request.query.get("set") or "").strip() == "1":
        resp.set_cookie("tovi_ui_ver", "v2", max_age=31536000, path="/", samesite="Lax")
    return resp


async def handle_web_v2_assets(request):
    tail = (request.match_info.get("tail") or "").lstrip("/")
    if not tail or ".." in tail:
        return web.Response(status=404, text="not found")
    assets_root = os.path.abspath(os.path.join(WEB_DIR, "v2", "assets"))
    target = os.path.abspath(os.path.join(assets_root, tail))
    if not target.startswith(assets_root + os.sep) or not os.path.isfile(target):
        return web.Response(status=404, text="not found")
    has_ver = bool(request.query.get("v"))
    hdrs = {
        "Cache-Control": "public, max-age=2592000, immutable" if (has_ver or not tail.endswith((".js", ".css"))) else "no-cache, must-revalidate",
        "Access-Control-Allow-Origin": "*",
    }
    return web.FileResponse(target, headers=hdrs)


async def handle_diag(request):
    tag = (request.query.get("t") or "").strip()
    data = (request.query.get("d") or "").strip()
    parsed_payload = None
    watch_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if request.method == "POST":
        try:
            body = await request.json()
            tag = str(body.get("t") or tag)
            dval = body.get("d")
            if isinstance(dval, dict):
                parsed_payload = dval
                watch_tok = watch_tok or watch_store.normalize_token(dval.get("token") or body.get("token"))
                data = json.dumps(dval, ensure_ascii=False)
            else:
                data = str(dval or "")
                watch_tok = watch_tok or watch_store.normalize_token(body.get("token"))
                try:
                    p = json.loads(data)
                    if isinstance(p, dict):
                        parsed_payload = p
                        watch_tok = watch_tok or watch_store.normalize_token(p.get("token"))
                except Exception:
                    pass
        except Exception:
            try:
                data = (await request.text())[:2048]
            except Exception:
                pass
    else:
        if data.startswith("{"):
            try:
                p = json.loads(data)
                if isinstance(p, dict):
                    parsed_payload = p
                    watch_tok = watch_tok or watch_store.normalize_token(p.get("token"))
            except Exception:
                pass
    rec = {
        "ts": int(time.time()),
        "ip": request.headers.get("X-Real-IP") or request.remote or "",
        "t": tag[:48],
        "d": data[:2048],
    }
    try:
        with _APP_LOCK:
            os.makedirs(STORAGE_DIR, exist_ok=True)
            lines = []
            if os.path.exists(DIAG_LOG_PATH):
                with open(DIAG_LOG_PATH, "r", encoding="utf-8") as fp:
                    lines = [ln.rstrip("\n") for ln in fp if ln.strip()]
            lines.append(json.dumps(rec, ensure_ascii=False))
            lines = lines[-100:]
            tmp = f"{DIAG_LOG_PATH}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
            with open(tmp, "w", encoding="utf-8") as fp:
                fp.write("\n".join(lines) + "\n")
            os.replace(tmp, DIAG_LOG_PATH)
        if watch_tok:
            watch_store.record_watch_diag(STORAGE_DIR, watch_tok, tag, parsed_payload, data)
    except Exception:
        pass
    return web.json_response({"ok": True})


async def handle_diag_recent(request):
    admin_env = os.environ.get("TOVI_ADMIN_TOKEN", "").strip()
    admin_ok = bool(admin_env and request.headers.get("X-Admin-Token", "").strip() == admin_env)
    if not admin_ok:
        return web.json_response({"ok": False, "error": "admin required"}, status=403)
    items = []
    with _APP_LOCK:
        if os.path.exists(DIAG_LOG_PATH):
            try:
                with open(DIAG_LOG_PATH, "r", encoding="utf-8") as fp:
                    for ln in fp:
                        ln = ln.strip()
                        if ln:
                            try:
                                obj = json.loads(ln)
                                if not admin_ok and isinstance(obj, dict) and "ip" in obj:
                                    obj = {k: v for k, v in obj.items() if k != "ip"}
                                items.append(obj)
                            except Exception:
                                items.append({"raw": ln})
            except Exception:
                pass
    return web.json_response({"ok": True, "count": len(items), "items": items[-30:]})


async def handle_watch_diag_get(request):
    tok = request.match_info.get("token", "")
    auth_tok, _, err = _check_actor_auth(request, explicit_token=tok)
    if err:
        return err
    w = watch_store.get_watch_by_token(STORAGE_DIR, auth_tok)
    diag = watch_store.get_watch_diag(STORAGE_DIR, auth_tok)
    return web.json_response({"ok": True, "watch": w, "diag": diag})


# ---------- Unified 5-Workbench Studio, Cloud Drafts, Remix & Per-Model Feedback ----------

def _validate_combo_parts(part_ids, caller_tok=""):
    if not isinstance(part_ids, list):
        return False, [], [{"name": "套装部件", "ok": False, "detail": "parts 必须为作品 ID 数组"}]
    amap = _all_items_map()
    clean_parts = []
    seen_cats = set()
    total_kb = 0
    for pid in part_ids[:5]:
        it = amap.get(str(pid or "").strip())
        if not it:
            return False, [], [{"name": "部件校验", "ok": False, "detail": f"未找到作品 {pid}"}]
        if it.get("isCombo") or it.get("category") == "theme":
            return False, [], [{"name": "部件类型", "ok": False, "detail": f"{it.get('name')} 本身是套装，不能嵌套"}]
        if not _can_caller_view_item(it, caller_tok):
            return False, [], [{"name": "部件权限", "ok": False, "detail": f"无权引用私密作品 {it.get('name')}"}]
        c = "dial" if it.get("category") == "diy" and int(it.get("resType") or 9) == 9 else str(it.get("category") or "")
        if it.get("category") == "diy" and int(it.get("resType") or 0) == 19:
            c = "font"
        if c in seen_cats:
            return False, [], [{"name": "部件分类去重", "ok": False, "detail": f"同类部件（{c}）最多只能选 1 个"}]
        seen_cats.add(c)
        res_p, res_fb = resolve_url_pair(it.get("resUrl", ""))
        prev_p, prev_fb = resolve_url_pair(it.get("previewUrl", ""))
        alb_p, alb_fb = build_album_img_pair(it)
        clean_parts.append({
            "id": it["id"],
            "resKey": it["resKey"],
            "resType": int(it.get("resType") or 9),
            "category": it.get("category") or "dial",
            "name": it.get("name") or it["id"],
            "resUrl": res_p,
            "resUrlFallback": res_fb,
            "previewUrl": prev_p,
            "previewUrlFallback": prev_fb,
            "albumImgUrl": alb_p,
            "albumImgUrlFallback": alb_fb,
            "sizeKb": int(it.get("sizeKb") or 0),
            "author": it.get("author") or "Tovi 创作者",
        })
        total_kb += int(it.get("sizeKb") or 0)
    if len(clean_parts) < 2:
        return False, [], [{"name": "套装部件数量", "ok": False, "detail": "个人套装至少需组合 2 个不同分类的作品"}]
    checks = [
        {"name": "跨分类组合校验", "ok": True, "detail": f"已通过 {len(clean_parts)} 部件去重检查（总计 {total_kb}KB）"},
        {"name": "套装部件链接", "ok": True, "detail": "已补齐预览图与壁纸相册直装元数据"},
    ]
    return True, clean_parts, checks


def _studio_validate_sync(kind, body, caller_tok=""):
    k = str(kind or "dial").strip().lower()
    if k == "dial":
        if isinstance(body.get("spec"), dict) and "layout" not in body:
            body = dict(body, layout=body["spec"])
        res = _dry_run_diy_validate(body)
        checks = [{"name": "DialConf 固件校验", "ok": bool(res.get("ok")), "detail": f"共 {res.get('layerCount', 1)} 层 · {(res.get('zipSize', 0)//1024) or 0}KB" if res.get("ok") else "; ".join(f"{e.get('field')}: {e.get('message')}" for e in (res.get("errors") or [])[:3])}]
        return dict(res, kind="dial", checks=checks)
    tmp_dir = os.path.join(STORAGE_DIR, "_tmp_validate")
    os.makedirs(tmp_dir, exist_ok=True)
    rk = "999999"
    spec = body.get("spec") if isinstance(body.get("spec"), dict) else body
    if k == "icon":
        ok, checks, info = validator.build_studio_icon_pack(spec, rk, "", "", dry_run=True)
    elif k == "wallpaper":
        ok, checks, info = validator.build_studio_wallpaper(spec, rk, "", "", "", dry_run=True)
    elif k == "headframe":
        ok, checks, info = validator.build_studio_headframe(spec, rk, "", "", dry_run=True)
    elif k == "combo":
        part_ids = spec.get("partIds") or [p.get("id") for p in (spec.get("parts") or []) if isinstance(p, dict)]
        ok, clean_parts, checks = _validate_combo_parts(part_ids, caller_tok=caller_tok)
        info = {"parts": clean_parts, "zipSize": sum(int(p.get("sizeKb") or 0) * 1024 for p in clean_parts)}
    else:
        return {"ok": False, "kind": k, "checks": [{"name": "类型校验", "ok": False, "detail": f"未知工坊类型: {k}"}]}
    return {"ok": ok, "kind": k, "checks": checks, "info": info}


async def handle_studio_validate(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    kind = str(body.get("kind") or "dial").strip().lower()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    res = await asyncio.to_thread(_studio_validate_sync, kind, body, caller_tok)
    return web.json_response(res)


async def handle_studio_drafts_list(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    drafts = watch_store.list_drafts(STORAGE_DIR, tok)
    for d in drafts:
        if d.get("thumbnailUrl"):
            tp, tfb = resolve_url_pair(d["thumbnailUrl"])
            d["thumbnailUrl"] = tp
            d["thumbnailUrlFallback"] = tfb
    return web.json_response({"ok": True, "drafts": drafts})


async def handle_studio_draft_save(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    kind = str(body.get("kind") or "dial").strip().lower()
    if kind not in ("dial", "icon", "wallpaper", "headframe", "combo"):
        return web.json_response({"ok": False, "error": "invalid kind"}, status=400)
    name = str(body.get("name") or "未命名草稿").strip()[:40]
    proj = body.get("project") if isinstance(body.get("project"), dict) else body
    proj_bytes = json.dumps({"kind": kind, "name": name, "project": proj}, ensure_ascii=False).encode("utf-8")
    if len(proj_bytes) > 6 * 1024 * 1024:
        return web.json_response({"ok": False, "error": "草稿工程体积不能超过 6MB"}, status=413)

    did = str(body.get("draftId") or "").strip() or ("dr_" + uuid.uuid4().hex[:10])
    proj_key = f"proj/draft/{tok}_{did}.json"
    local_dir = os.path.join(STORAGE_DIR, "_proj_cache")
    os.makedirs(local_dir, exist_ok=True)
    with open(os.path.join(local_dir, f"{tok}_{did}.json"), "wb") as fp:
        fp.write(proj_bytes)
    if cos_enabled():
        ok_u, res_u = await asyncio.to_thread(cos_sync.upload_bytes_to_cos, proj_bytes, proj_key, "application/json")
        if not ok_u:
            return web.json_response({"ok": False, "error": f"云端草稿上传失败: {res_u}"}, status=502)

    thumb_url = ""
    tb64 = str(body.get("thumbnailDataUrl") or "").strip()
    if tb64.startswith("data:image/") and "," in tb64 and cos_enabled():
        try:
            tbytes = base64.b64decode(tb64.split(",", 1)[1])
            if 16 < len(tbytes) < 250000:
                tkey = f"proj/draft/{tok}_{did}.png"
                t_ok, _ = await asyncio.to_thread(cos_sync.upload_bytes_to_cos, tbytes, tkey, "image/png")
                if t_ok:
                    thumb_url = f"{COS_PUBLIC_BASE}/{tkey}"
        except Exception:
            pass

    rec = watch_store.upsert_draft(STORAGE_DIR, tok, kind, name, proj_key, draft_id=did, thumbnail_url=thumb_url)
    return web.json_response({"ok": True, "draft": rec})


def _load_project_blob_sync(proj_key):
    if not proj_key:
        return None
    local_name = os.path.basename(proj_key)
    local_p = os.path.join(STORAGE_DIR, "_proj_cache", local_name)
    if os.path.isfile(local_p):
        try:
            with open(local_p, "r", encoding="utf-8") as fp:
                return json.load(fp)
        except Exception:
            pass
    if cos_enabled():
        os.makedirs(os.path.dirname(local_p), exist_ok=True)
        try:
            cos_sync.download_active_object(proj_key, local_p)
            if os.path.isfile(local_p):
                with open(local_p, "r", encoding="utf-8") as fp:
                    return json.load(fp)
        except Exception:
            pass
    return None


async def handle_studio_draft_get(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    did = request.match_info.get("draft_id", "").strip()
    rec = watch_store.get_draft(STORAGE_DIR, tok, did)
    if not rec:
        return web.json_response({"ok": False, "error": "草稿不存在"}, status=404)
    blob = await asyncio.to_thread(_load_project_blob_sync, rec.get("projectKey"))
    if not blob:
        return web.json_response({"ok": False, "error": "草稿工程文件已失效"}, status=404)
    return web.json_response({"ok": True, "draft": rec, "project": blob.get("project") if "project" in blob else blob})


async def handle_studio_draft_delete(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    did = request.match_info.get("draft_id", "").strip()
    rec = watch_store.delete_draft(STORAGE_DIR, tok, did)
    if not rec:
        return web.json_response({"ok": False, "error": "草稿不存在"}, status=404)
    pkey = rec.get("projectKey") or ""
    if pkey:
        local_p = os.path.join(STORAGE_DIR, "_proj_cache", os.path.basename(pkey))
        if os.path.isfile(local_p):
            try:
                os.remove(local_p)
            except Exception:
                pass
        await asyncio.to_thread(cos_sync.delete_object_from_storage, pkey)
    return web.json_response({"ok": True})


async def handle_studio_project_get(request):
    item_id = request.match_info.get("item_id", "").strip()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    it = _all_items_map().get(item_id)
    if not it:
        return web.json_response({"ok": False, "error": "作品不存在"}, status=404)
    is_owner = bool(caller_tok and watch_store.normalize_token(it.get("ownerToken")) == caller_tok)
    allow_remix = bool(it.get("allowRemix", True))
    if not is_owner and not (it.get("visibility", "public") == "public" and allow_remix):
        return web.json_response({"ok": False, "error": "原作者已关闭该作品的工程复刻与源码查看权限"}, status=403)

    proj = None
    if it.get("projectKey"):
        blob = await asyncio.to_thread(_load_project_blob_sync, it["projectKey"])
        if isinstance(blob, dict):
            proj = blob.get("project") or blob.get("layout") or blob
    if proj is None and it.get("isCombo") and it.get("parts"):
        proj = {"partIds": [p.get("id") for p in it["parts"] if p.get("id")], "name": it.get("name"), "desc": it.get("desc")}
    if proj is None and isinstance(it.get("layout"), dict):
        proj = it["layout"]
    if proj is None:
        return web.json_response({"ok": False, "error": "该作品无在线工坊工程数据"}, status=404)

    kind = "combo" if it.get("isCombo") else ("dial" if it.get("category") in ("diy", "dial") else str(it.get("category") or "dial"))
    return web.json_response({
        "ok": True,
        "kind": kind,
        "item": compact_item(it, caller_tok=caller_tok),
        "project": proj,
        "isOwner": is_owner,
    })


async def handle_item_remix_policy(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    allow = bool(body.get("allowRemix", True))

    with _APP_LOCK:
        diy_list, next_rk = load_diy_state()
        for dit in diy_list:
            if dit.get("id") == item_id:
                if watch_store.normalize_token(dit.get("ownerToken")) != tok:
                    return web.json_response({"ok": False, "error": "仅原作者可修改复刻权限"}, status=403)
                dit["allowRemix"] = allow
                save_diy_state(diy_list, next_rk)
                return web.json_response({"ok": True, "itemId": item_id, "allowRemix": allow})

    cpath = watch_store._community_path(STORAGE_DIR)
    with watch_store._STORE_LOCK:
        cdata = watch_store._read_json(cpath, {"nextResKey": 970001, "items": []})
        for cit in cdata.get("items") or []:
            if cit.get("id") == item_id:
                if watch_store.normalize_token(cit.get("ownerToken")) != tok:
                    return web.json_response({"ok": False, "error": "仅原作者可修改复刻权限"}, status=403)
                cit["allowRemix"] = allow
                watch_store._write_json(cpath, cdata)
                return web.json_response({"ok": True, "itemId": item_id, "allowRemix": allow})
    return web.json_response({"ok": False, "error": "未找到可设置的作品"}, status=404)


async def handle_studio_publish(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    ub = account_sanctions.check_upload_banned(STORAGE_DIR, watch_token=tok)
    if ub:
        return _upload_ban_block_response(ub)
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)

    kind = str(body.get("kind") or "dial").strip().lower()
    if kind not in ("dial", "icon", "wallpaper", "headframe", "combo"):
        return web.json_response({"ok": False, "error": f"不支持的工坊类型: {kind}"}, status=400)

    edit_id = str(body.get("editItemId") or "").strip()
    existing_item = _all_items_map().get(edit_id) if edit_id else None
    if edit_id:
        if not existing_item:
            return web.json_response({"ok": False, "error": "未找到要更新的源作品"}, status=404)
        if watch_store.normalize_token(existing_item.get("ownerToken")) != tok:
            return web.json_response({"ok": False, "error": "仅原作者可二次编辑此作品"}, status=403)

    if kind == "dial" and not edit_id:
        # Delegate new dial publish cleanly via unified studio metadata
        body = dict(body)
        if "spec" in body and isinstance(body["spec"], dict) and "layout" not in body:
            body["layout"] = body["spec"]
        # Fall through to build using diy_engine + full project persistence
    spec = body.get("spec") if isinstance(body.get("spec"), dict) else (body.get("layout") if isinstance(body.get("layout"), dict) else body)
    if len(json.dumps(spec, ensure_ascii=False)) > 6 * 1024 * 1024:
        return web.json_response({"ok": False, "error": "工程数据超出 6MB 上限"}, status=413)

    raw_name = str(body.get("name") or spec.get("name") or f"Tovi{kind}").strip()[:28] or f"Tovi{kind}"
    desc = str(body.get("desc") or "").strip()[:120]
    visibility = "private" if body.get("visibility") == "private" else "public"
    target_tokens = [watch_store.normalize_token(t) for t in (body.get("targetTokens") or []) if watch_store.normalize_token(t)]
    if visibility == "private" and not target_tokens:
        target_tokens = [tok]
    raw_tags = body.get("tags") if isinstance(body.get("tags"), list) else []
    tags = [str(t).strip()[:16] for t in raw_tags if str(t).strip()][:8]
    allow_remix = bool(body.get("allowRemix", True))
    s_err = await _enforce_safety(tok, "studio", f"{raw_name}\n{desc}\n{' '.join(tags)}".strip(), item_id=edit_id, item_name=raw_name)
    if s_err:
        return s_err
    remixed_from_id = str(body.get("remixedFromId") or (existing_item.get("remixedFromId") if existing_item else "") or "").strip()[:32]
    remixed_from_author = str(body.get("remixedFromAuthor") or (existing_item.get("remixedFromAuthor") if existing_item else "") or "").strip()[:32]
    if remixed_from_id and not remixed_from_author:
        src_it = _all_items_map().get(remixed_from_id)
        if src_it:
            remixed_from_author = _resolve_author_meta(src_it)[0]

    prof = watch_store.get_profile(STORAGE_DIR, tok)
    author_name = (prof.get("nickname") if (prof and prof.get("hasCustomNickname")) else "") or (prof.get("nickname") if prof else "Tovi 创作者")

    # Combo build
    if kind == "combo":
        part_ids = spec.get("partIds") or [p.get("id") for p in (spec.get("parts") or []) if isinstance(p, dict)]
        ok_c, clean_parts, checks = _validate_combo_parts(part_ids, caller_tok=tok)
        if not ok_c:
            return web.json_response({"ok": False, "error": checks[0]["detail"], "checks": checks}, status=400)
        res_key = str(existing_item["resKey"]) if existing_item else watch_store.next_community_res_key(STORAGE_DIR)[0]
        item_id = existing_item["id"] if existing_item else f"comm_{res_key}"
        hero = clean_parts[0]
        proj_key = f"proj/work/{item_id}.json"
        proj_blob = json.dumps({"kind": "combo", "name": raw_name, "project": {"partIds": [p["id"] for p in clean_parts], "name": raw_name, "desc": desc}}, ensure_ascii=False).encode("utf-8")
        os.makedirs(os.path.join(STORAGE_DIR, "_proj_cache"), exist_ok=True)
        with open(os.path.join(STORAGE_DIR, "_proj_cache", f"{item_id}.json"), "wb") as fp:
            fp.write(proj_blob)
        if cos_enabled():
            await asyncio.to_thread(cos_sync.upload_bytes_to_cos, proj_blob, proj_key, "application/json")
        if not tags:
            tags = ["整套主题", "DIY原创"]
        item = {
            "id": item_id,
            "resKey": res_key,
            "resType": 13,
            "category": "theme",
            "name": raw_name,
            "desc": desc or (" + ".join(p["name"] for p in clean_parts))[:120],
            "author": author_name,
            "sizeKb": sum(int(p.get("sizeKb") or 0) for p in clean_parts),
            "resUrl": hero["resUrl"],
            "previewUrl": hero["previewUrl"],
            "isCombo": True,
            "isCommunity": True,
            "parts": clean_parts,
            "visibility": visibility,
            "ownerToken": tok,
            "targetTokens": target_tokens,
            "projectKey": proj_key,
            "allowRemix": allow_remix,
            "remixedFromId": remixed_from_id,
            "remixedFromAuthor": remixed_from_author,
            "tags": tags,
            "checks": checks,
            "createdAt": int(time.time()),
        }
        cpath = watch_store._community_path(STORAGE_DIR)
        with watch_store._STORE_LOCK:
            cdata = watch_store._read_json(cpath, {"nextResKey": 970001, "items": []})
            arr = [x for x in (cdata.get("items") or []) if x.get("id") != item_id]
            arr.insert(0, item)
            cdata["items"] = arr
            watch_store._write_json(cpath, cdata)
        if not existing_item and visibility == "public":
            _fanout_new_work_to_followers(tok, item)
        push_results = []
        if target_tokens:
            push_results = watch_store.push_item_to_watches(STORAGE_DIR, item_id, target_tokens)
            watch_store.record_download(STORAGE_DIR, item_id, len(target_tokens))
            watch_store.append_push_history(STORAGE_DIR, tok, [{"itemId": item_id, "itemName": raw_name, "category": "theme", "targetTokens": target_tokens}])
        return web.json_response({"ok": True, "item": normalize_item(item, caller_tok=tok), "checks": checks, "pushResults": push_results})

    # Dial / Icon / Wallpaper / HeadFrame build
    if kind == "dial":
        if existing_item:
            res_key = str(existing_item["resKey"])
            item_id = str(existing_item["id"])
        else:
            res_key, item_id = reserve_diy_slot()
        sub_dir = "diy"
        out_zip = os.path.join(STORAGE_DIR, "z", "diy", f"{res_key}.zip")
        out_png = os.path.join(STORAGE_DIR, "p", "diy", f"{res_key}.png")
        out_jpg = ""
        try:
            info = await asyncio.to_thread(build_dial_package, {
                "name": raw_name,
                "asciiName": f"ToviDIY_{res_key}",
                "customBgBase64": body.get("customBgBase64") or "",
                "layout": spec,
            }, out_zip, out_png)
        except Exception as e:
            return web.json_response({"ok": False, "error": f"表盘编译失败: {e}"}, status=400)
        checks = [{"name": "表盘固件编译", "ok": True, "detail": f"输出 {info.get('zipSize', 0)//1024}KB ({info.get('resolution', '240x240')})"}]
        res_type = 9
        category = "diy"
        if not tags:
            tags = ["DIY原创", "表盘"]
        if str(info.get("resolution") or "240x240") != "240x240" and "大屏适配" not in tags:
            tags.append("大屏适配")
    else:
        if existing_item:
            res_key = str(existing_item["resKey"])
            item_id = str(existing_item["id"])
        else:
            res_key, _ = watch_store.next_community_res_key(STORAGE_DIR)
            item_id = f"comm_{res_key}"
        sub_dir = "comm"
        out_zip = os.path.join(STORAGE_DIR, "z", "comm", f"{res_key}.zip")
        out_png = os.path.join(STORAGE_DIR, "p", "comm", f"{res_key}.png")
        out_jpg = os.path.join(STORAGE_DIR, "img", "wallpaper", f"{res_key}.jpg")
        os.makedirs(os.path.dirname(out_zip), exist_ok=True)
        os.makedirs(os.path.dirname(out_png), exist_ok=True)
        if kind == "icon":
            ok_b, checks, info = await asyncio.to_thread(validator.build_studio_icon_pack, spec, res_key, out_zip, out_png, False)
            res_type, category = 10, "icon"
            if not tags:
                tags = ["图标包", "DIY原创"]
        elif kind == "wallpaper":
            ok_b, checks, info = await asyncio.to_thread(validator.build_studio_wallpaper, spec, res_key, out_zip, out_png, out_jpg, False)
            res_type, category = 15, "wallpaper"
            if not tags:
                tags = ["壁纸", "DIY原创"]
        else:
            ok_b, checks, info = await asyncio.to_thread(validator.build_studio_headframe, spec, res_key, out_zip, out_png, False)
            res_type, category = 8, "headframe"
            if not tags:
                tags = ["头像框", "DIY原创"]
        if not ok_b:
            for lp in (out_zip, out_png, out_jpg):
                if lp and os.path.isfile(lp):
                    try:
                        os.remove(lp)
                    except Exception:
                        pass
            return web.json_response({"ok": False, "error": next((c["detail"] for c in checks if not c["ok"]), "校验失败"), "checks": checks}, status=400)

    preview_url = f"{PUBLIC_BASE}/p/{sub_dir}/{res_key}.png"
    album_img_url = ""
    if cos_enabled():
        cos_ok, cos_res = await asyncio.to_thread(upload_file_to_cos, out_zip, f"z/{sub_dir}/{res_key}.zip")
        if not cos_ok:
            return web.json_response({"ok": False, "error": f"对象存储上传失败: {cos_res}"}, status=502)
        p_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_png, f"p/{sub_dir}/{res_key}.png", "image/png")
        if p_ok:
            preview_url = f"{COS_PUBLIC_BASE}/p/{sub_dir}/{res_key}.png"
        if kind == "wallpaper" and out_jpg and os.path.isfile(out_jpg):
            j_ok, _ = await asyncio.to_thread(upload_file_to_cos, out_jpg, f"img/comm/{res_key}.jpg", "image/jpeg")
            if j_ok:
                album_img_url = f"{COS_PUBLIC_BASE}/img/comm/{res_key}.jpg"
        # Keep local hot-cache copies on disk for zero cold-miss watch download latency.

    proj_key = f"proj/work/{item_id}.json"
    proj_blob = json.dumps({"kind": kind, "name": raw_name, "project": spec}, ensure_ascii=False).encode("utf-8")
    os.makedirs(os.path.join(STORAGE_DIR, "_proj_cache"), exist_ok=True)
    with open(os.path.join(STORAGE_DIR, "_proj_cache", f"{item_id}.json"), "wb") as fp:
        fp.write(proj_blob)
    if cos_enabled():
        await asyncio.to_thread(cos_sync.upload_bytes_to_cos, proj_blob, proj_key, "application/json")

    if kind == "dial":
        wcount = len([w for w in (spec.get("widgets") or []) if isinstance(w, dict) and w.get("visible", True) is not False])
        compact_layout = {k2: v2 for k2, v2 in spec.items() if k2 not in ("imageBase64", "customSprites", "customGifs")}
        compact_layout["widgets"] = [{k2: v2 for k2, v2 in w.items() if k2 not in ("imageBase64", "gifBase64")} for w in (spec.get("widgets") or []) if isinstance(w, dict)]
        item = {
            "id": item_id,
            "diyCode": item_id,
            "resKey": res_key,
            "resType": 9,
            "category": "diy",
            "name": raw_name,
            "desc": desc or f"自由编排表盘（{wcount} 个控件）· 口令 {item_id}",
            "author": author_name,
            "sizeKb": max(1, (info["zipSize"] + 1023) // 1024),
            "resUrl": f"{DL_BASE}/diy/{res_key}.zip",
            "previewUrl": preview_url,
            "resolution": str(info.get("resolution") or "240x240"),
            "isCombo": False,
            "visibility": visibility,
            "ownerToken": tok,
            "targetTokens": target_tokens,
            "layout": compact_layout,
            "projectKey": proj_key,
            "allowRemix": allow_remix,
            "remixedFromId": remixed_from_id,
            "remixedFromAuthor": remixed_from_author,
            "tags": tags,
            "createdAt": int((existing_item or {}).get("createdAt") or time.time()),
            "updatedAt": int(time.time()),
        }
        with _APP_LOCK:
            diy_list, next_rk = load_diy_state()
            diy_list = [x for x in diy_list if x.get("id") != item_id]
            diy_list.insert(0, item)
            save_diy_state(diy_list, max(next_rk, int(res_key) + 1))
    else:
        desc_def = {
            "icon": f"工坊图标包（{info.get('icons', 0)} 枚防崩溃规范图标）",
            "wallpaper": f"工坊壁纸（{info.get('resolution', '240x240')} + 相册直装）",
            "headframe": "工坊微聊头像框（130x130 + 88x88 RGBA）",
        }[kind]
        item = {
            "id": item_id,
            "resKey": res_key,
            "resType": res_type,
            "category": category,
            "name": raw_name,
            "desc": desc or desc_def,
            "author": author_name,
            "sizeKb": max(1, (info.get("zipSize", 1024) + 1023) // 1024),
            "resUrl": f"{DL_BASE}/comm/{res_key}.zip",
            "previewUrl": preview_url,
            "albumImgUrl": album_img_url,
            "resolution": str(info.get("resolution") or "240x240"),
            "isCombo": False,
            "isCommunity": True,
            "visibility": visibility,
            "ownerToken": tok,
            "targetTokens": target_tokens,
            "projectKey": proj_key,
            "allowRemix": allow_remix,
            "remixedFromId": remixed_from_id,
            "remixedFromAuthor": remixed_from_author,
            "tags": tags,
            "checks": checks,
            "createdAt": int((existing_item or {}).get("createdAt") or time.time()),
            "updatedAt": int(time.time()),
        }
        cpath = watch_store._community_path(STORAGE_DIR)
        with watch_store._STORE_LOCK:
            cdata = watch_store._read_json(cpath, {"nextResKey": 970001, "items": []})
            arr = [x for x in (cdata.get("items") or []) if x.get("id") != item_id]
            arr.insert(0, item)
            cdata["items"] = arr
            watch_store._write_json(cpath, cdata)

    if not existing_item and visibility == "public":
        _fanout_new_work_to_followers(tok, item)
    push_results = []
    if target_tokens:
        push_results = watch_store.push_item_to_watches(STORAGE_DIR, item_id, target_tokens)
        watch_store.record_download(STORAGE_DIR, item_id, len(target_tokens))
        watch_store.append_push_history(STORAGE_DIR, tok, [{"itemId": item_id, "itemName": raw_name, "category": item["category"], "targetTokens": target_tokens}])
    return web.json_response({"ok": True, "code": item_id, "item": normalize_item(item, caller_tok=tok), "checks": checks, "pushResults": push_results})


async def handle_item_feedback_get(request):
    item_id = request.match_info.get("item_id", "").strip()
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if item_id not in _all_items_map():
        return web.json_response({"ok": False, "error": "作品不存在"}, status=404)
    summary = watch_store.get_item_feedback(STORAGE_DIR, item_id, viewer_token=caller_tok)
    return web.json_response({"ok": True, "itemId": item_id, "summary": summary})


async def handle_item_feedback_post(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    it = _all_items_map().get(item_id)
    if not it:
        return web.json_response({"ok": False, "error": "作品不存在"}, status=404)
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    status = "fail" if str(body.get("status") or "").lower() == "fail" else "ok"
    reason = str(body.get("reason") or "").strip()[:24]
    model = str(body.get("model") or "").strip()[:24]
    firmware = str(body.get("firmware") or "").strip()[:32]
    install_method = str(body.get("installMethod") or "").strip()[:8]
    note = str(body.get("note") or "").strip()[:120]
    if note:
        s_err = await _enforce_safety(tok, "feedback", note, item_id=item_id, item_name=it.get("name") or item_id)
        if s_err:
            return s_err
    summary = watch_store.submit_item_feedback(
        STORAGE_DIR,
        item_id,
        tok,
        status,
        reason=reason,
        model=model,
        firmware=firmware,
        note=note,
        owner_token=it.get("ownerToken") or "",
        item_name=it.get("name") or item_id,
        install_method=install_method,
    )
    return web.json_response({"ok": True, "itemId": item_id, "summary": summary})


async def handle_badges_tiers(request):
    return web.json_response({"ok": True, "tiers": list(watch_store.BADGE_TIERS.values())})


async def handle_safety_status(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    if not tok or not watch_store.get_watch_by_token(STORAGE_DIR, tok):
        return web.json_response({"ok": False, "error": "请先绑定手表"}, status=401)
    return web.json_response({"ok": True, "muteStatus": safety_engine.get_mute_status(STORAGE_DIR, tok)})


_SUSPENSION_EXEMPT_EXACT = {
    "/health",
    "/api/meta",
    "/api/v1/meta",
    "/api/app/update",
    "/api/v1/app/update",
    "/api/v1/account/suspension-status",
    "/api/v1/account/suspension-appeal",
    "/api/v1/account/suspension-export",
    "/api/v1/watch/web-logout",
}
_WATCH_PATH_TOK_RE = re.compile(r"^/api/v1/watch/([A-Za-z0-9]{6,12})(?:/|$)")


@web.middleware
async def suspension_enforcement_middleware(request, handler):
    """Global hard-block for suspended accounts across EVERY read/download/write /api/ endpoint."""
    path = request.path or ""
    if (
        request.method != "OPTIONS"
        and path.startswith("/api/")
        and path not in _SUSPENSION_EXEMPT_EXACT
        and not path.startswith("/api/admin/")
        and not path.startswith("/api/qqbot/")
    ):
        tok = watch_store.normalize_token(
            request.headers.get("X-Watch-Token") or request.query.get("token")
        )
        if not tok:
            m_wt = _WATCH_PATH_TOK_RE.match(path)
            if m_wt:
                cand = watch_store.normalize_token(m_wt.group(1))
                if cand and cand not in ("REGISTER", "SYNC", "BIND", "LOGIN", "LOGOUT"):
                    tok = cand
        did = (
            request.headers.get("X-Watch-Device")
            or request.headers.get("X-Device-Id")
            or request.query.get("deviceId")
            or ""
        ).strip()
        if tok or did:
            sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=tok, device_id=did)
            if sus:
                return _suspension_block_response(sus)
    return await handler(request)


def create_app():
    app = web.Application(
        client_max_size=60 * 1024 * 1024,
        middlewares=[cors_middleware, suspension_enforcement_middleware, privacy_scrub_middleware, i18n_response_middleware],
    )
    app.router.add_get("/", handle_web_index)
    app.router.add_get("/diy", handle_web_index)
    app.router.add_get("/v2", handle_web_v2)
    app.router.add_get("/v2/", handle_web_v2)
    app.router.add_get("/v2/assets/{tail:.*}", handle_web_v2_assets)
    app.router.add_get("/api/v1/web-v2/eligibility", handle_web_v2_eligibility)
    app.router.add_get("/manifest.webmanifest", handle_web_manifest)
    app.router.add_get("/assets/{tail:.*}", handle_web_assets)
    app.router.add_get("/health", handle_health)
    app.router.add_get("/api/app/update", handle_app_update)
    app.router.add_get("/api/v1/app/update", handle_app_update)

    # Legacy watch-compatible routes
    app.router.add_get("/api/meta", handle_meta)
    app.router.add_get("/api/schema", handle_schema)
    app.router.add_get("/api/catalog", handle_catalog)
    app.router.add_get("/api/item/{item_id}", handle_item_detail)
    app.router.add_get("/api/v1/items/lookup", handle_item_lookup_res)
    app.router.add_get("/api/diy", handle_diy_list)
    app.router.add_post("/api/diy/dial", handle_diy_create)
    app.router.add_post("/api/diy/font", handle_diy_font)
    app.router.add_get("/api/diy/{code}", handle_diy_lookup)
    app.router.add_get("/api/diag", handle_diag)
    app.router.add_post("/api/diag", handle_diag)
    app.router.add_get("/api/v1/diag", handle_diag)
    app.router.add_post("/api/v1/diag", handle_diag)
    app.router.add_get("/api/diag/recent", handle_diag_recent)
    app.router.add_get("/api/v1/watch/{token}/diag", handle_watch_diag_get)
    app.router.add_get("/api/v1/topics", handle_topics)
    app.router.add_post("/api/v1/studio/validate", handle_studio_validate)
    app.router.add_post("/api/v1/studio/publish", handle_studio_publish)
    app.router.add_get("/api/v1/studio/drafts", handle_studio_drafts_list)
    app.router.add_post("/api/v1/studio/drafts", handle_studio_draft_save)
    app.router.add_get("/api/v1/studio/drafts/{draft_id}", handle_studio_draft_get)
    app.router.add_delete("/api/v1/studio/drafts/{draft_id}", handle_studio_draft_delete)
    app.router.add_get("/api/v1/studio/project/{item_id}", handle_studio_project_get)
    app.router.add_post("/api/v1/items/{item_id}/remix-policy", handle_item_remix_policy)
    app.router.add_get("/api/v1/items/{item_id}/feedback", handle_item_feedback_get)
    app.router.add_post("/api/v1/items/{item_id}/feedback", handle_item_feedback_post)

    # Reserved v1 Web APIs for redesigned Web frontend
    app.router.add_get("/api/v1/meta", handle_meta)
    app.router.add_get("/api/v1/public-stats", handle_public_stats)
    app.router.add_get("/api/v1/public-stats/badge/{metric}", handle_public_stats_badge)
    app.router.add_post("/api/internal/v1/relay-health", handle_internal_relay_health)
    app.router.add_get("/api/v1/schema", handle_schema)
    app.router.add_get("/api/v1/compat-guide", handle_compat_guide)
    app.router.add_get("/api/compat-guide", handle_compat_guide)
    app.router.add_get("/api/v1/catalog", handle_catalog)
    app.router.add_get("/api/v1/items/{item_id}", handle_item_detail)
    app.router.add_get("/api/v1/diy", handle_diy_list)
    app.router.add_post("/api/v1/diy/validate", handle_diy_validate)
    app.router.add_post("/api/v1/diy/dial", handle_diy_create)
    app.router.add_post("/api/v1/diy/font", handle_diy_font)
    app.router.add_get("/api/v1/diy/{code}", handle_diy_lookup)
    app.router.add_get("/api/v1/rpk/latest", handle_rpk_meta)
    app.router.add_get("/rpk/latest.rpk", handle_rpk_download)
    app.router.add_get("/rpk/{filename}", handle_rpk_download)

    # Watch binding, QR & inbox endpoints
    app.router.add_post("/api/v1/watch/register", handle_watch_register)
    app.router.add_post("/api/watch/register", handle_watch_register)
    app.router.add_post("/api/v1/watch/bind", handle_watch_bind)
    app.router.add_post("/api/watch/bind", handle_watch_bind)
    app.router.add_get("/api/v1/watch/qr-ticket", handle_watch_qr_ticket)
    app.router.add_get("/api/v1/qr-dynamic/{ticket}", handle_qr_dynamic_png)
    app.router.add_post("/api/v1/profile/password", handle_profile_password_set)
    app.router.add_post("/api/v1/auth/password-login", handle_auth_password_login)
    app.router.add_post("/api/v1/auth/watch-login/request", handle_watch_login_request)
    app.router.add_get("/api/v1/auth/watch-login/poll", handle_watch_login_poll)
    app.router.add_get("/api/v1/watch/login-pending", handle_watch_login_pending)
    app.router.add_post("/api/v1/watch/login-respond", handle_watch_login_respond)
    app.router.add_get("/api/v1/headframes", handle_headframes_list)
    app.router.add_get("/api/v1/headframe/overlay/{item_id}.png", handle_headframe_overlay_png)
    app.router.add_get("/api/v1/headframe/official/{fname}", handle_official_headframe_png)
    app.router.add_post("/api/v1/profile/headframe", handle_profile_headframe_post)
    app.router.add_post("/api/v1/profile/headframe/official-upload", handle_profile_official_headframe_upload)
    app.router.add_get("/api/v1/reports/meta", handle_reports_meta)
    app.router.add_post("/api/v1/reports/evidence", handle_report_evidence_upload)
    app.router.add_get("/api/v1/reports/evidence/{fname}", handle_report_evidence_get)
    app.router.add_post("/api/v1/reports", handle_reports_submit)
    app.router.add_get("/api/v1/reports/mine", handle_reports_mine)
    app.router.add_post("/api/v1/work-appeals", handle_work_appeals_submit)
    app.router.add_get("/api/v1/work-appeals/mine", handle_work_appeals_mine)
    app.router.add_post("/api/v1/items/{item_id}/rate", handle_item_rate)
    app.router.add_post("/api/v1/items/{item_id}/urge", handle_item_urge)
    app.router.add_get("/api/v1/notifications/urge", handle_notifications_urge_get)
    app.router.add_post("/api/v1/notifications/urge/read", handle_notifications_urge_read)
    app.router.add_get("/api/v1/leaderboard", handle_leaderboard)
    app.router.add_post("/api/v1/watch/bind/email-send", handle_watch_bind_email_send)
    app.router.add_post("/api/v1/watch/bind/verify", handle_watch_bind_verify)
    app.router.add_post("/api/v1/watch/logout", handle_watch_logout)
    app.router.add_post("/api/v1/watch/rename", handle_watch_rename)
    app.router.add_post("/api/watch/rename", handle_watch_rename)
    app.router.add_post("/api/v1/watch/rotate", handle_watch_rotate)
    app.router.add_post("/api/watch/rotate", handle_watch_rotate)
    app.router.add_get("/api/v1/watch/{token}/inbox", handle_watch_inbox_get)
    app.router.add_get("/api/watch/{token}/inbox", handle_watch_inbox_get)
    app.router.add_post("/api/v1/watch/{token}/inbox", handle_watch_inbox_push)
    app.router.add_delete("/api/v1/watch/{token}/inbox/{item_id}", handle_watch_inbox_delete)
    app.router.add_post("/api/v1/push", handle_push_many)
    app.router.add_post("/api/v1/push/batch", handle_push_batch)
    app.router.add_post("/api/v1/items/{item_id}/like", handle_item_like)
    app.router.add_post("/api/v1/items/{item_id}/download", handle_item_download)
    app.router.add_get("/api/v1/items/{item_id}/comments", handle_comments_get)
    app.router.add_post("/api/v1/items/{item_id}/comments", handle_comments_post)
    app.router.add_delete("/api/v1/items/{item_id}/comments/{comment_id}", handle_comments_delete)
    app.router.add_post("/api/v1/items/{item_id}/comments/{comment_id}/delete", handle_comments_delete)
    app.router.add_get("/api/v1/badges/tiers", handle_badges_tiers)
    app.router.add_get("/api/v1/safety/status", handle_safety_status)
    app.router.add_get("/api/v1/christmas/card", handle_christmas_card)
    app.router.add_get("/api/v1/profile", handle_profile_get)
    app.router.add_post("/api/v1/profile", handle_profile_post)
    app.router.add_post("/api/v1/profile/avatar", handle_profile_avatar)
    app.router.add_post("/api/v1/profile/avatar/chunk", handle_profile_avatar_chunk)
    app.router.add_post("/api/v1/pbg/transcode", handle_pbg_transcode)
    app.router.add_post("/api/v1/pbg/transcode/chunk", handle_pbg_transcode_chunk)
    app.router.add_get("/api/v1/pbg/tmp/{pid}.png", handle_pbg_tmp_png)
    app.router.add_post("/api/v1/profile/cover", handle_profile_cover)
    app.router.add_post("/api/v1/profile/web-bg", handle_profile_web_bg)
    # /api/v1/authors/search is registered by pm_routes.register_pm_routes (fuzzy creator search + sample works)
    app.router.add_get("/api/v1/authors/{token}", handle_author_detail)
    app.router.add_post("/api/v1/authors/{token}/follow", handle_author_follow)
    app.router.add_get("/api/v1/authors/{token}/following", lambda r: handle_author_list_rel(r, "following"))
    app.router.add_get("/api/v1/authors/{token}/followers", lambda r: handle_author_list_rel(r, "followers"))
    app.router.add_get("/api/v1/avatar/{token}.png", handle_avatar_png)
    app.router.add_post("/api/v1/items/lookup-batch", handle_items_lookup_batch)
    app.router.add_get("/api/v1/notifications", handle_notifications_get)
    app.router.add_post("/api/v1/notifications/read", handle_notifications_read)
    app.router.add_get("/api/v1/notifications/{nid}", handle_notification_body)
    app.router.add_get("/api/v1/announcements", handle_announcements_list)
    app.router.add_post("/api/v1/announcements/read", handle_announcements_read)
    app.router.add_get("/api/v1/announcements/{ann_id}", handle_announcement_detail)
    app.router.add_get("/api/v1/dial-scaled/{res}/{item_id}.zip", handle_dial_scaled_zip)
    app.router.add_get("/api/v1/watch/binding-status", handle_watch_binding_status)
    app.router.add_post("/api/v1/watch/sessions/revoke", handle_watch_sessions_revoke)
    app.router.add_get("/api/v1/checkin/calendar", handle_checkin_calendar)
    app.router.add_post("/api/v1/checkin", handle_checkin_do)
    app.router.add_get("/api/v1/watch/device-info", handle_watch_device_info_get)
    app.router.add_post("/api/v1/watch/device-info", handle_watch_device_info_post)
    app.router.add_post("/api/v1/profile/email/send", handle_profile_email_send)
    app.router.add_post("/api/v1/profile/email/verify", handle_profile_email_verify)
    app.router.add_post("/api/v1/profile/2fa/setup", handle_profile_2fa_setup)
    app.router.add_post("/api/v1/profile/2fa/verify", handle_profile_2fa_verify)
    app.router.add_post("/api/v1/profile/2fa/disable", handle_profile_2fa_disable)
    app.router.add_get("/api/v1/watch/{token}/favorites", handle_watch_favorites_get)
    app.router.add_post("/api/v1/watch/{token}/favorites", handle_watch_favorites_post)
    app.router.add_delete("/api/v1/watch/{token}/favorites/{item_id}", handle_watch_favorites_delete)
    app.router.add_get("/api/v1/watch/{token}/history", handle_watch_history_get)
    app.router.add_get("/api/v1/font/preview", handle_font_preview)
    app.router.add_post("/api/v1/upload/inspect", handle_upload_inspect)
    app.router.add_get("/api/v1/qr/{token}", handle_qr_png)
    app.router.add_get("/api/qr/{token}", handle_qr_png)

    # Firmware-validated uploads & owner management
    app.router.add_post("/api/v1/upload", handle_upload)
    app.router.add_post("/api/upload", handle_upload)
    app.router.add_get("/api/v1/uploads/mine", handle_uploads_mine)
    app.router.add_delete("/api/v1/uploads/{item_id}", handle_upload_delete)

    def _get_force_upd():
        return STORE_FORCE_UPDATE

    def _set_force_upd(val):
        global STORE_FORCE_UPDATE
        STORE_FORCE_UPDATE = bool(val)

    def _qqbot_rpk_loader():
        st = rpk_engine.load_rpk_state(STORAGE_DIR) or {}
        apps_raw = st.get("apps") or {}
        vals = apps_raw.values() if isinstance(apps_raw, dict) else apps_raw
        sus_idx = account_sanctions.get_active_suspension_index(STORAGE_DIR)
        wmap = watch_store.load_watches_map(STORAGE_DIR) if (sus_idx.get("tokens") or sus_idx.get("deviceIds")) else None
        return [
            a for a in vals
            if isinstance(a, dict)
            and a.get("status", "published") == "published"
            and not _is_owner_suspended(a.get("ownerToken"), sus_idx=sus_idx, watches_map=wmap)
        ]

    def _qqbot_rpk_pusher(iid, toks):
        res = watch_store.push_item_to_watches(STORAGE_DIR, iid, toks)
        try:
            watch_store.record_download(STORAGE_DIR, iid, len(toks or [1]))
            st = rpk_engine.load_rpk_state(STORAGE_DIR) or {}
            app_obj = (st.get("apps") or {}).get(iid) or {}
            if toks:
                watch_store.append_push_history(STORAGE_DIR, toks[0], [{
                    "itemId": iid,
                    "itemName": str(app_obj.get("name") or iid),
                    "category": "rpk",
                    "targetTokens": list(toks),
                }])
        except Exception:
            pass
        return res

    def _qqbot_release_info():
        rpk_p = os.path.join(RPK_DIR, f"tovi_play_{STORE_VERSION}.rpk")
        sz = os.path.getsize(rpk_p) if os.path.isfile(rpk_p) else 0
        meta = _release_meta_fields(STORE_VERSION, sz)
        return {
            "versionName": STORE_VERSION,
            "versionCode": STORE_VERSION_CODE,
            "sizeLabel": meta["sizeLabel"],
            "changelog": STORE_CHANGELOG,
            "cosUrl": _current_rpk_cos_url(),
        }

    qqbot_ctx = {
        "check_web_auth": _check_web_auth,
        "compat_builder": lambda w: _build_watch_compat_report(w),
        "compat_guide": lambda: COMPAT_GUIDE_DATA,
        "catalog_loader": _public_catalog_pool,
        "diy_loader": _public_diy_pool,
        "rpk_loader": _qqbot_rpk_loader,
        "rpk_pusher": _qqbot_rpk_pusher,
        "release_info": _qqbot_release_info,
    }

    admin_routes.register_admin_routes(app, {
        "storage_dir": lambda: STORAGE_DIR,
        "web_dir": WEB_DIR,
        "render_html": render_html_with_cdn,
        "qqbot_ctx": qqbot_ctx,
        "catalog_path": lambda: CATALOG_PATH,
        "diy_index_path": lambda: DIY_INDEX_PATH,
        "public_base": PUBLIC_BASE,
        "load_catalog_items": load_catalog_items,
        "load_diy_index": load_diy_index,
        "load_diy_state": load_diy_state,
        "save_diy_state": save_diy_state,
        "all_items_map": _all_items_map,
        "compact_item": compact_item,
        "check_actor_auth": _check_actor_auth,
        "resolve_url_pair": resolve_url_pair,
        "write_json": write_json,
        "read_json": read_json,
        "get_force_update": _get_force_upd,
        "set_force_update": _set_force_upd,
    })

    ephemeral_files.register_ephemeral_routes(app, {
        "storage_dir": lambda: STORAGE_DIR,
        "check_actor_auth": _check_actor_auth,
    })

    rpk_routes.register_rpk_routes(app, {
        "storage_dir": lambda: STORAGE_DIR,
        "public_base": PUBLIC_BASE,
        "check_actor_auth": _check_actor_auth,
        "enforce_safety": _enforce_safety,
        "resolve_author_meta": _resolve_author_meta,
        "fanout_new_work": _fanout_new_work_to_followers,
        "load_catalog_items": load_catalog_items,
        "load_diy_index": load_diy_index,
        "load_diy_state": load_diy_state,
        "save_diy_state": save_diy_state,
    })

    sandbox_routes.register_sandbox_routes(app, {
        "storage_dir": lambda: STORAGE_DIR,
        "check_actor_auth": _check_actor_auth,
    })

    app.router.add_get("/api/v1/creator/analytics", handle_creator_analytics)
    app.router.add_get("/api/v1/i18n/langs", handle_i18n_langs)
    app.router.add_get("/api/v1/i18n/ui-pack", handle_i18n_ui_pack)
    app.router.add_post("/api/v1/i18n/translate-batch", handle_i18n_translate_batch)
    app.router.add_get("/api/v1/partner/novastore", handle_partner_novastore_meta)
    app.router.add_get("/dl/partner/NovaStore_1.0.9.rpk", handle_partner_novastore_dl)
    app.router.add_get("/api/v1/minor-protection/status", handle_minor_protection_status)

    # Credit Community Points & Unified Legal Center (v5.2.0)
    app.router.add_get("/api/v1/credits/me", handle_credits_me)
    app.router.add_post("/api/v1/credits/checkin", handle_credits_checkin)
    app.router.add_post("/api/v1/credits/purchase", handle_credits_purchase)
    app.router.add_get("/api/v1/credits/events", handle_credits_events)
    app.router.add_post("/api/v1/credits/events/claim", handle_credits_event_claim)
    app.router.add_get("/api/v1/credits/ledger", handle_credits_ledger)
    app.router.add_post("/api/v1/items/{item_id}/price", handle_item_price_update)
    app.router.add_post("/api/v1/items/{item_id}/links", handle_item_links_update)
    app.router.add_post("/api/v1/items/{item_id}/download-policy", handle_item_download_policy)
    app.router.add_get("/api/v1/watch/compat-check", handle_watch_compat_check)
    app.router.add_get("/api/v1/album-jpg", handle_watch_album_jpg_proxy)
    # Account Suspension self-serve endpoints (Claude-style restricted workflow)
    app.router.add_get("/api/v1/account/suspension-status", handle_account_suspension_status)
    app.router.add_post("/api/v1/account/suspension-appeal", handle_account_suspension_appeal)
    app.router.add_get("/api/v1/account/suspension-export", handle_account_suspension_export)
    # Comment Images (Vision AI screened)
    app.router.add_post("/api/v1/comments/image", handle_comment_image_upload)
    # Independent Creator Feedback System (Web + Watch)
    app.router.add_get("/api/v1/creator-feedback/meta", handle_creator_feedback_meta)
    app.router.add_post("/api/v1/creator-feedback/screenshot", handle_creator_feedback_screenshot)
    app.router.add_post("/api/v1/creator-feedback", handle_creator_feedback_create)
    app.router.add_get("/api/v1/creator-feedback/mine", handle_creator_feedback_mine)
    app.router.add_post("/api/v1/creator-feedback/{fb_id}/reply", handle_creator_feedback_reply)
    # Creator Beta / Early-Access Channel (Theme + RPK)
    app.router.add_post("/api/v1/beta/{item_id}/config", handle_beta_config)
    app.router.add_post("/api/v1/beta/redeem", handle_beta_redeem)
    app.router.add_get("/api/v1/beta/mine", handle_beta_mine)
    ai_assistant.register_ai_routes(
        app,
        STORAGE_DIR,
        compat_builder=lambda w: _build_watch_compat_report(w),
        catalog_loader=_public_catalog_pool,
        diy_loader=_public_diy_pool,
        url_resolver=normalize_public_url,
    )
    qq_bot.register_qqbot_routes(app, STORAGE_DIR, qqbot_ctx)
    app.router.add_post("/api/v1/links/inspect", handle_links_inspect)
    app.router.add_get("/api/v1/legal/documents", handle_legal_index)
    app.router.add_get("/api/v1/legal/documents/{doc_id}", handle_legal_detail)
    app.router.add_get("/api/v1/legal/all", handle_legal_all)
    app.router.add_get("/api/v1/ecosystem/tovi-chat", handle_ecosystem_tovi_chat)
    app.router.add_post("/api/v1/watch/sso-ticket", handle_watch_sso_ticket)

    # Initialize encrypted PM & Collaboration Group DB + encrypt any legacy plaintext comments at rest
    try:
        pm_store.init_db(STORAGE_DIR)
        watch_store.migrate_comments_encryption(STORAGE_DIR)
    except Exception as _e_pm_init:
        print(f"[pm_init] warning: {_e_pm_init}")

    def _pm_check_admin(request):
        sid = admin_routes._extract_admin_sid(request)
        ip = admin_routes._client_ip(request)
        ua = request.headers.get("User-Agent", "")
        sess, rec, err = admin_store.verify_admin_session(STORAGE_DIR, sid, ip, ua)
        if err or not sess or not rec:
            return None, web.json_response({"ok": False, "error": err or "未登录管理后台"}, status=401)
        return rec, None

    def _pm_admin_audit(adm, action, target_type, target_id, summary=""):
        try:
            admin_store.append_audit(
                STORAGE_DIR,
                admin_id=str(adm.get("adminId") or ""),
                admin_name=str(adm.get("displayName") or adm.get("username") or "admin"),
                action=action,
                target_type=target_type,
                target_id=target_id,
                summary=summary,
            )
        except Exception:
            pass

    pm_routes.register_pm_routes(app, {
        "storage_dir": STORAGE_DIR,
        "check_actor_auth": _check_actor_auth,
        "public_base": PUBLIC_BASE,
        "resolve_author_meta": _resolve_author_meta,
        "public_catalog_pool": _public_catalog_pool,
        "public_diy_pool": _public_diy_pool,
        "check_admin_auth": _pm_check_admin,
        "record_admin_audit": _pm_admin_audit,
    })

    app.router.add_get("/z/icon-compat/{item_id}.zip", handle_icon_compat_zip)

    app.router.add_get("/z/{cat}/{filename}", lambda r: handle_static_asset(r, "z"))
    app.router.add_get("/p/thumb/{cat}/{filename}", handle_static_thumb)
    app.router.add_get("/p/{cat}/{filename}", lambda r: handle_static_asset(r, "p"))
    app.router.add_get("/img/{cat}/{filename}", handle_album_image)
    return app


async def handle_ecosystem_tovi_chat(request):
    """Discovery & readiness metadata for Tovi Chat (掌上QQRT) companion watch app."""
    return web.json_response({
        "ok": True,
        "app": {
            "id": "tovi-chat",
            "brandName": "Tovi Chat（掌上QQRT）",
            "targetPackage": "com.tovi.chat",
            "legacyPackage": "com.qqbot.watch",
            "status": "preparing",
            "ssoSupported": True,
            "ssoEndpoint": "/api/v1/watch/sso-ticket",
            "recommendedClient": "QQRT 4.0+ (deflate ~241KB)",
            "minToviPlayVersion": "5.8.5",
        },
    })


async def handle_watch_sso_ticket(request):
    """Issue a short-lived HMAC-signed SSO ticket so Tovi Chat (掌上QQRT) can reuse Tovi Play watch login."""
    tok, wrec, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        body = {}
    target_app = str((body or {}).get("targetApp") or "tovi-chat").strip()[:32]
    now_ts = int(time.time())
    exp_ts = now_ts + 300
    nonce = secrets.token_hex(12)
    secret_key = (os.environ.get("TOVI_SSO_SECRET") or os.environ.get("TOVI_ADMIN_SECRET") or "tovi_chat_sso_dev_key").encode("utf-8")
    payload_str = f"{target_app}|{tok}|{exp_ts}|{nonce}"
    sig = hmac.new(secret_key, payload_str.encode("utf-8"), hashlib.sha256).hexdigest()
    nick = str(((wrec or {}).get("profile") or {}).get("nickname") or (wrec or {}).get("nickname") or "Tovi 用户").strip()
    return web.json_response({
        "ok": True,
        "ticket": {
            "targetApp": target_app,
            "watchToken": tok,
            "nickname": nick,
            "issuedAt": now_ts,
            "expiresAt": exp_ts,
            "nonce": nonce,
            "sig": sig,
        },
    })


async def handle_creator_analytics(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    rng = (request.query.get("range") or "7d").strip().lower()
    channel = (request.query.get("channel") or "all").strip().lower()  # all | theme | rpk
    days = 30 if rng in ("30d", "month", "30") else 7
    owned_all = []
    seen = set()
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    my_rec = wmap.get(tok) or {}
    my_nick = str((my_rec.get("profile") or {}).get("nickname") or my_rec.get("nickname") or "").strip()
    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=tok)

    def _is_owned_by_me(obj):
        if not isinstance(obj, dict):
            return False
        for k in ("ownerToken", "authorToken", "watchToken", "creatorToken", "uploaderToken"):
            v = obj.get(k)
            if v and watch_store.normalize_token(v) == tok:
                return True
        # Match verified creator's archived catalog themes if author matches uniquely & no conflicting ownerToken
        if my_nick and not obj.get("ownerToken") and str(obj.get("author") or "").strip() == my_nick:
            return True
        return False

    rpk_st = rpk_engine.load_rpk_state(STORAGE_DIR) or {}
    for aid, aobj in (rpk_st.get("apps") or {}).items():
        if _is_owned_by_me(aobj) and aid not in seen:
            seen.add(aid)
            item = rpk_routes._compact_rpk_app(
                aobj, caller_tok=tok, stats_map=stats_map, watches_map=wmap,
                comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE,
                resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR,
            )
            item["store"] = "rpk"
            item["category"] = item.get("category") or "rpk"
            owned_all.append(item)

    # Include ALL theme sources: community_index + diy_index + archived catalog.json!
    theme_pool = list(watch_store.load_community_items(STORAGE_DIR)) + list(load_diy_index()) + list(load_catalog_items())
    for x in theme_pool:
        xid = str(x.get("id") or "")
        if not xid or xid in seen:
            continue
        if _is_owned_by_me(x):
            seen.add(xid)
            item = compact_item(x, caller_tok=tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map)
            item["store"] = "theme"
            owned_all.append(item)

    rpk_owned = [it for it in owned_all if it.get("store") == "rpk"]
    theme_owned = [it for it in owned_all if it.get("store") != "rpk"]
    if channel == "theme":
        filtered = theme_owned
    elif channel == "rpk":
        filtered = rpk_owned
    else:
        filtered = owned_all

    analytics = watch_store.get_creator_analytics(STORAGE_DIR, tok, filtered, days=days)
    # Enrich each work with real Credit pricing, sales count, incentive earned, compat pass rate, open feedback & Beta status
    c_stats = credit_engine.get_creator_work_credit_stats(STORAGE_DIR, tok)
    by_work = c_stats.get("byWork") or {}
    price_map = {str(x.get("id") or ""): max(0, int(x.get("creditPrice") or 0)) for x in owned_all}
    paid_works_cnt = sum(1 for p in price_map.values() if p > 0)

    # Real creator-feedback open/bug aggregation per work & per reporter watch model
    cfb_all = feedback_store._load(STORAGE_DIR).get("items") or []
    cfb_by_work = {}
    cfb_by_model = {}
    owned_id_set = {str(x.get("id") or "") for x in filtered}
    for cf in cfb_all:
        if not isinstance(cf, dict):
            continue
        cid = str(cf.get("itemId") or "")
        if cid not in owned_id_set:
            continue
        st_cf = str(cf.get("status") or "open")
        cat_cf = str(cf.get("category") or "bug")
        wb = cfb_by_work.setdefault(cid, {"total": 0, "open": 0, "bugs": 0})
        wb["total"] += 1
        if st_cf in ("open", "acknowledged"):
            wb["open"] += 1
        if cat_cf in ("bug", "layout", "compat"):
            wb["bugs"] += 1
        rep_tok = watch_store.normalize_token(cf.get("reporterToken"))
        rep_w = wmap.get(rep_tok) or {}
        rep_model = str(rep_w.get("model") or "未知机型").strip().upper() or "未知机型"
        mb = cfb_by_model.setdefault(rep_model, {"bugs": 0, "total": 0, "topWork": str(cf.get("itemName") or cid)})
        mb["total"] += 1
        if cat_cf in ("bug", "layout", "compat"):
            mb["bugs"] += 1

    # Aggregate real per-model compatibility matrix across all filtered creator works
    model_agg = {}
    total_compat_ok = 0
    total_compat_fail = 0
    for w in (analytics.get("works") or []):
        wid = str(w.get("id") or "")
        ws = by_work.get(wid) or {}
        w["creditPrice"] = price_map.get(wid, 0)
        w["creditSales"] = int(ws.get("salesCount") or 0)
        w["creditEarned"] = int(ws.get("creatorEarned") or 0)
        w["creditLastSoldAt"] = int(ws.get("lastSoldAt") or 0)
        ratio = credit_engine.compute_creator_incentive_ratio(STORAGE_DIR, tok, {
            "ratingAvg": w.get("ratingAvg") or 0,
            "ratingCount": w.get("ratingCount") or 0,
            "likes": w.get("likes") or 0,
            "downloads": w.get("downloads") or 0,
        })
        w["incentiveRatioPct"] = int(round(ratio * 100))

        # Per-work compatibility & conversion funnel & beta status
        fb_w = fb_map.get(wid) or {}
        w_ok = int(fb_w.get("okCount") or 0)
        w_fail = int(fb_w.get("failCount") or 0)
        total_compat_ok += w_ok
        total_compat_fail += w_fail
        w["compatOk"] = w_ok
        w["compatFail"] = w_fail
        w["compatPassRatePct"] = round(w_ok * 100.0 / (w_ok + w_fail), 1) if (w_ok + w_fail) > 0 else None
        w["openFeedbackCount"] = int((cfb_by_work.get(wid) or {}).get("open") or 0)
        w["totalFeedbackCount"] = int((cfb_by_work.get(wid) or {}).get("total") or 0)
        w_views = max(0, int(w.get("views") or 0))
        w_dls = max(0, int(w.get("downloads") or 0))
        w["dlConvPct"] = round(min(100.0, w_dls * 100.0 / w_views), 1) if w_views > 0 else None
        w["paidConvPct"] = round(min(100.0, w["creditSales"] * 100.0 / w_views), 1) if (w["creditPrice"] > 0 and w_views > 0) else None
        w["betaInfo"] = beta_channel.get_beta_info(STORAGE_DIR, wid, viewer_token=tok)

        for bm in (fb_w.get("byModel") or []):
            if not isinstance(bm, dict):
                continue
            mname = str(bm.get("model") or "未知机型").strip().upper() or "未知机型"
            ma = model_agg.setdefault(mname, {
                "model": mname, "okCount": 0, "failCount": 0, "crashFailCount": 0,
                "feedbackBugCount": 0, "works": set(), "topFailWork": "", "topFailCnt": 0,
            })
            bok = int(bm.get("ok") or bm.get("okCount") or 0)
            bfail = int(bm.get("fail") or bm.get("failCount") or 0)
            bcrash = int(bm.get("crashFail") or bm.get("crashFailCount") or 0)
            ma["okCount"] += bok
            ma["failCount"] += bfail
            ma["crashFailCount"] += bcrash
            ma["works"].add(wid)
            if bfail > ma["topFailCnt"]:
                ma["topFailCnt"] = bfail
                ma["topFailWork"] = str(w.get("name") or wid)

    for mname, mb in cfb_by_model.items():
        ma = model_agg.setdefault(mname, {
            "model": mname, "okCount": 0, "failCount": 0, "crashFailCount": 0,
            "feedbackBugCount": 0, "works": set(), "topFailWork": mb.get("topWork") or "", "topFailCnt": 0,
        })
        ma["feedbackBugCount"] += int(mb.get("bugs") or 0)
        if not ma["topFailWork"]:
            ma["topFailWork"] = mb.get("topWork") or ""

    model_matrix = []
    alert_models = []
    for ma in model_agg.values():
        tests_tot = ma["okCount"] + ma["failCount"]
        pass_pct = round(ma["okCount"] * 100.0 / tests_tot, 1) if tests_tot > 0 else None
        risk = "ok"
        if (pass_pct is not None and pass_pct < 60.0 and ma["failCount"] >= 1) or ma["crashFailCount"] >= 2 or ma["feedbackBugCount"] >= 2:
            risk = "high"
        elif (pass_pct is not None and pass_pct < 80.0 and ma["failCount"] >= 1) or ma["feedbackBugCount"] >= 1:
            risk = "warn"
        row_m = {
            "model": ma["model"],
            "okCount": ma["okCount"],
            "failCount": ma["failCount"],
            "crashFailCount": ma["crashFailCount"],
            "feedbackBugCount": ma["feedbackBugCount"],
            "totalSignals": tests_tot + ma["feedbackBugCount"],
            "workCount": len(ma["works"]),
            "passRatePct": pass_pct,
            "riskLevel": risk,
            "topFailWork": ma["topFailWork"],
        }
        model_matrix.append(row_m)
        if risk in ("high", "warn"):
            alert_models.append(row_m)
    model_matrix.sort(key=lambda r: (0 if r["riskLevel"] == "high" else (1 if r["riskLevel"] == "warn" else 2), -r["failCount"], -r["feedbackBugCount"], -r["totalSignals"]))
    alert_models.sort(key=lambda r: (-r["failCount"], -r["feedbackBugCount"]))

    tot_obj = analytics.get("totals") or {}
    t_views = max(0, int(tot_obj.get("views") or 0))
    t_dls = max(0, int(tot_obj.get("downloads") or 0))
    t_likes = max(0, int(tot_obj.get("likes") or 0))
    t_sales = int(c_stats.get("totalSales") or 0)
    paid_views = sum(int(w.get("views") or 0) for w in (analytics.get("works") or []) if int(w.get("creditPrice") or 0) > 0)
    analytics["modelCompatMatrix"] = model_matrix[:20]
    analytics["alertModels"] = alert_models[:6]
    analytics["compatTotals"] = {
        "okCount": total_compat_ok,
        "failCount": total_compat_fail,
        "passRatePct": round(total_compat_ok * 100.0 / (total_compat_ok + total_compat_fail), 1) if (total_compat_ok + total_compat_fail) > 0 else None,
        "openFeedbackTotal": sum(int(v.get("open") or 0) for v in cfb_by_work.values()),
    }
    analytics["conversionFunnel"] = {
        "views": t_views,
        "downloads": t_dls,
        "likes": t_likes,
        "paidViews": paid_views,
        "paidUnlocks": t_sales,
        "dlRatePct": round(min(100.0, t_dls * 100.0 / t_views), 1) if t_views > 0 else 0.0,
        "likeRatePct": round(min(100.0, t_likes * 100.0 / t_dls), 1) if t_dls > 0 else 0.0,
        "paidConvPct": round(min(100.0, t_sales * 100.0 / paid_views), 1) if paid_views > 0 else 0.0,
    }

    c_summary = await credit_engine.get_account_summary(STORAGE_DIR, tok)
    analytics["creditSummary"] = {
        "totalSales": int(c_stats.get("totalSales") or 0),
        "totalCreatorEarned": int(c_stats.get("totalCreatorEarned") or 0),
        "totalGrossSpent": int(c_stats.get("totalGrossSpent") or 0),
        "paidWorksCount": paid_works_cnt,
        "isCertified": bool(c_summary.get("isCertified")),
        "maxPrice": int(c_summary.get("maxPrice") or 50),
        "balance": int(c_summary.get("balance") or 0),
    }

    # Build per-channel breakdown summary so UI shows Themes + RPKs side-by-side!
    cat_counts = {}
    for it in theme_owned:
        c = str(it.get("category") or "theme")
        cat_counts[c] = cat_counts.get(c, 0) + 1
    analytics["channel"] = channel
    analytics["breakdown"] = {
        "totalWorks": len(owned_all),
        "themeCount": len(theme_owned),
        "rpkCount": len(rpk_owned),
        "themeCategories": cat_counts,
        "themeDownloads": sum(int(x.get("downloads") or 0) for x in theme_owned),
        "rpkDownloads": sum(int(x.get("downloads") or 0) for x in rpk_owned),
        "themeLikes": sum(int(x.get("likes") or 0) for x in theme_owned),
        "rpkLikes": sum(int(x.get("likes") or 0) for x in rpk_owned),
    }
    return web.json_response({"ok": True, **analytics})


async def handle_i18n_langs(request):
    return web.json_response({
        "ok": True,
        "defaultLang": "zh-CN",
        "langs": i18n_service.LANG_REGISTRY,
    }, headers={"Cache-Control": "public, max-age=3600"})


async def handle_i18n_ui_pack(request):
    lang = i18n_service.normalize_lang(request.query.get("lang") or request.headers.get("X-Tovi-Lang") or "zh-CN")
    pack = i18n_service.get_ui_pack(STORAGE_DIR, lang)
    inm = (request.headers.get("If-None-Match") or "").strip().strip('"')
    if inm and inm == pack.get("etag"):
        return web.Response(status=304, headers={"ETag": f'"{pack["etag"]}"', "Cache-Control": "public, max-age=300"})
    return web.json_response(
        {"ok": True, **pack},
        headers={"ETag": f'"{pack["etag"]}"', "Cache-Control": "public, max-age=300"},
    )


async def handle_i18n_translate_batch(request):
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    lang = i18n_service.normalize_lang(body.get("lang") or "zh-CN")
    texts = body.get("texts")
    if not isinstance(texts, list):
        return web.json_response({"ok": False, "error": "texts must be a list"}, status=400)
    ip = request.headers.get("X-Real-IP") or request.remote or "local"
    tr_map = await i18n_service.translate_batch(STORAGE_DIR, lang, texts, client_ip=ip)
    return web.json_response({"ok": True, "lang": lang, "translations": tr_map})


def _partner_novastore_path():
    cand1 = os.path.join(STORAGE_DIR, "partner", "NovaStore_1.0.9.rpk")
    if os.path.exists(cand1):
        return cand1
    cand2 = os.path.join(BASE_DIR, "storage", "partner", "NovaStore_1.0.9.rpk")
    return cand2


async def handle_partner_novastore_meta(request):
    p = _partner_novastore_path()
    sz = os.path.getsize(p) if os.path.exists(p) else 126743
    dl_url = f"{PUBLIC_BASE}/dl/partner/NovaStore_1.0.9.rpk"
    return web.json_response({
        "ok": True,
        "partner": {
            "id": "partner_novastore",
            "name": "NovaStore",
            "tagline": "轻量纯净的智能手表第三方快应用商店",
            "desc": "NovaStore 是由独立开发者「小猪」打造的第三方智能手表快应用商店，界面简洁流畅、资源丰富、下载高效，与 Tovi Play 共同推动手表快应用生态建设。",
            "author": "小猪",
            "authorAvatar": f"{PUBLIC_BASE}/assets/img/about_xz.jpg",
            "logoUrl": f"{PUBLIC_BASE}/assets/novastore_logo.png",
            "website": "https://rtos.xnn.lol/",
            "packageName": "com.xtc.nova.store",
            "altPackageNames": ["com.xtc.nova.store", "com.xtc.nova.rpkstore"],
            "versionName": "1.0.9",
            "versionCode": 10,
            "sizeBytes": sz,
            "sizeKb": max(1, (sz + 1023) // 1024),
            "rpkUrl": dl_url,
            "rpkFallbackUrl": dl_url,
            "qqGroup": "133474092",
        },
    })


async def handle_partner_novastore_dl(request):
    p = _partner_novastore_path()
    if not os.path.exists(p):
        return web.json_response({"ok": False, "error": "安装包暂未就绪"}, status=404)
    return web.FileResponse(p, headers={
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="NovaStore_1.0.9.rpk"',
        "Cache-Control": "public, max-age=3600",
    })


async def handle_minor_protection_status(request):
    return web.json_response({"ok": True, **safety_engine.MINOR_PROTECTION_CHARTER})


# ==================== Credit Community Points & Unified Legal Center (v5.2.0) ====================

async def handle_credits_me(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    summary = await credit_engine.get_account_summary(STORAGE_DIR, tok)
    events = credit_engine.list_public_events(STORAGE_DIR, token=tok)
    raw_unlocked = credit_engine.get_unlocked_works_for_token(STORAGE_DIR, tok)
    unlocked_works = []
    if raw_unlocked:
        amap = _all_items_map()
        rpk_apps = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
        for rw in raw_unlocked[:60]:
            tid = rw.get("targetId") or ""
            k = rw.get("kind") or "theme"
            preview = "/assets/logo_128.png"
            author = "社区创作者"
            cat_lbl = "RPK 快应用" if k == "rpk" else "个性主题"
            if k == "rpk":
                ao = rpk_apps.get(tid) or {}
                preview = ao.get("iconUrl") or preview
                author = ao.get("author") or author
                if ao.get("name"):
                    rw["title"] = ao["name"]
            else:
                it = amap.get(tid) or {}
                p_url, _ = resolve_url_pair(it.get("previewUrl", ""))
                preview = p_url or preview
                author = it.get("author") or author
                if it.get("name"):
                    rw["title"] = it["name"]
            unlocked_works.append({
                **rw,
                "previewUrl": preview,
                "author": author,
                "categoryLabel": cat_lbl,
            })
    return web.json_response({"ok": True, "credits": summary, "events": events, "unlockedWorks": unlocked_works})


async def handle_credits_checkin(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    # Keep watch_store daily calendar synchronized as well
    try:
        watch_store.do_daily_checkin(STORAGE_DIR, tok)
    except Exception:
        pass
    cres = await credit_engine.do_credit_checkin(STORAGE_DIR, tok)
    if not cres.get("ok"):
        return web.json_response(cres, status=400)
    summary = await credit_engine.get_account_summary(STORAGE_DIR, tok)
    return web.json_response({**cres, "credits": summary})


async def handle_credits_events(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    events = credit_engine.list_public_events(STORAGE_DIR, token=tok)
    return web.json_response({"ok": True, "events": events})


async def handle_credits_event_claim(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    event_id = str(body.get("eventId") or "").strip()
    code = str(body.get("code") or "").strip()
    res = await credit_engine.claim_event(STORAGE_DIR, tok, event_id=event_id, code=code)
    if not res.get("ok"):
        return web.json_response(res, status=400)
    summary = await credit_engine.get_account_summary(STORAGE_DIR, tok)
    return web.json_response({**res, "credits": summary})


async def handle_credits_ledger(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    summary = await credit_engine.get_account_summary(STORAGE_DIR, tok)
    if request.query.get("page") or request.query.get("pageSize"):
        try:
            page = max(1, int(request.query.get("page") or 1))
        except ValueError:
            page = 1
        try:
            page_size = max(1, min(100, int(request.query.get("pageSize") or 10)))
        except ValueError:
            page_size = 10
        paged = credit_engine.get_ledger_page_for_token(STORAGE_DIR, tok, page=page, page_size=page_size)
        return web.json_response({"ok": True, "credits": summary, **paged})
    try:
        limit = max(1, min(200, int(request.query.get("limit") or 40)))
    except ValueError:
        limit = 40
    entries = credit_engine.get_ledger_for_token(STORAGE_DIR, tok, limit=limit)
    return web.json_response({
        "ok": True,
        "credits": summary,
        "entries": entries,
        "page": 1,
        "pageSize": limit,
        "total": len(entries),
        "totalPages": 1,
    })


async def handle_credits_purchase(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    kind = str(body.get("kind") or "").strip().lower()
    target_id = str(body.get("targetId") or body.get("itemId") or body.get("appId") or "").strip()
    confirmed = bool(body.get("confirmed", True))
    if not confirmed:
        return web.json_response({"ok": False, "error": "请先在二次确认弹窗中确认兑换"}, status=400)
    if not target_id:
        return web.json_response({"ok": False, "error": "缺少作品 ID"}, status=400)

    # Auto-detect kind if omitted
    if kind not in ("theme", "rpk"):
        kind = "rpk" if target_id.startswith("rpk_") else "theme"

    stats_map = watch_store.get_all_stats(STORAGE_DIR)
    st = stats_map.get(target_id) or {}
    rs = watch_store.compute_rating_summary(st, caller_tok=tok)

    item_obj = None
    author_tok = ""
    title = ""
    price = 0

    if kind == "rpk":
        rpk_apps = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
        app_obj = rpk_apps.get(target_id)
        if not app_obj or app_obj.get("status", "published") != "published":
            return web.json_response({"ok": False, "error": "应用不存在或未上架"}, status=404)
        item_obj = app_obj
        author_tok = watch_store.normalize_token(app_obj.get("ownerToken"))
        title = str(app_obj.get("name") or target_id)
        price = max(0, int(app_obj.get("creditPrice") or 0))
    else:
        amap = _all_items_map()
        it = amap.get(target_id)
        if not it:
            return web.json_response({"ok": False, "error": "作品不存在"}, status=404)
        item_obj = it
        author_tok = watch_store.normalize_token(it.get("ownerToken"))
        title = str(it.get("name") or target_id)
        price = max(0, int(it.get("creditPrice") or 0))

    meta = {
        "ratingAvg": rs.get("ratingAvg") or 0,
        "ratingCount": rs.get("ratingCount") or 0,
        "likes": int(st.get("likes") or 0),
        "downloads": int(st.get("downloads") or 0),
    }

    res = await credit_engine.purchase_work(
        STORAGE_DIR, tok, kind, target_id, price,
        author_token=author_tok, title=title, item_meta=meta,
    )
    if not res.get("ok"):
        status_code = 402 if res.get("insufficient") else 400
        return web.json_response(res, status=status_code)

    # Notify creator when real incentive was credited
    inc = int(res.get("creatorIncentive") or 0)
    if inc > 0 and author_tok and author_tok != tok:
        try:
            pct = int(res.get("creatorRatioPct") or 70)
            watch_store.push_notification(
                STORAGE_DIR, author_tok, "credit_incentive",
                actor_tok=tok, item_id=target_id, item_name=title,
                snippet=f"兑换了您的作品「{title}」，您获得 +{inc} Credit 创作者激励（优秀度分成 {pct}%）",
            )
        except Exception:
            pass

    # Return hydrated unlocked item so client can immediately download/install without extra round-trip
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    cmap = watch_store.get_comments_map(STORAGE_DIR)
    fb_map = watch_store.get_all_feedback_summaries(STORAGE_DIR, viewer_token=tok)
    is_web_req = _is_web_browser_request(request)
    if kind == "rpk":
        hydrated = rpk_routes._compact_rpk_app(
            item_obj, caller_tok=tok, stats_map=stats_map, watches_map=wmap,
            comments_map=cmap, feedback_map=fb_map, public_base=PUBLIC_BASE,
            resolve_author_meta=_resolve_author_meta, storage_dir=STORAGE_DIR,
            is_web_browser=is_web_req,
        )
    else:
        t_screen = _resolve_target_screen(request)
        hydrated = normalize_item(item_obj, caller_tok=tok, stats_map=stats_map, watches_map=wmap, comments_map=cmap, feedback_map=fb_map, target_screen=t_screen, is_web_browser=is_web_req)

    summary = await credit_engine.get_account_summary(STORAGE_DIR, tok)
    return web.json_response({**res, "item": hydrated, "credits": summary})


async def handle_item_price_update(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    ok_pr, new_price, err_pr = credit_engine.validate_work_price(STORAGE_DIR, tok, body.get("creditPrice", 0))
    if not ok_pr:
        return web.json_response({"ok": False, "error": err_pr}, status=400)

    updated = False
    with watch_store._STORE_LOCK:
        citems = watch_store.load_community_items(STORAGE_DIR)
        for it in citems:
            if it.get("id") == item_id:
                if watch_store.normalize_token(it.get("ownerToken")) != tok:
                    return web.json_response({"ok": False, "error": "仅作品作者可修改定价"}, status=403)
                it["creditPrice"] = new_price
                updated = True
                break
        if updated:
            watch_store.save_community_items(STORAGE_DIR, citems)

    if not updated:
        with _APP_LOCK:
            diy_list, next_rk = load_diy_state()
            for it in diy_list:
                if it.get("id") == item_id:
                    if watch_store.normalize_token(it.get("ownerToken")) != tok:
                        return web.json_response({"ok": False, "error": "仅作品作者可修改定价"}, status=403)
                    it["creditPrice"] = new_price
                    updated = True
                    break
            if updated:
                save_diy_state(diy_list, next_rk)

    if not updated:
        return web.json_response({"ok": False, "error": "未找到您名下的该主题作品"}, status=404)
    return web.json_response({"ok": True, "itemId": item_id, "creditPrice": new_price, "message": f"作品定价已更新为 {'免费' if new_price == 0 else f'{new_price} Credit'}"})


async def handle_links_inspect(request):
    """Live preview parser: extracts circular website logo, title & screens malicious links."""
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    ok_lk, kept, removed, err_lk = await link_inspector.inspect_and_filter_links(body.get("relatedLinks"))
    if not ok_lk:
        return web.json_response({"ok": False, "error": err_lk}, status=400)
    return web.json_response({"ok": True, "relatedLinks": kept, "removedLinks": removed})


async def handle_item_links_update(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    ok_lk, rel_links, removed_links, err_lk = await link_inspector.inspect_and_filter_links(body.get("relatedLinks"))
    if not ok_lk:
        return web.json_response({"ok": False, "error": err_lk}, status=400)
    if rel_links:
        lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links)
        s_lk_err = await _enforce_safety(tok, "related_links", lk_txt, item_name=item_id)
        if s_lk_err:
            return s_lk_err

    updated = False
    with watch_store._STORE_LOCK:
        citems = watch_store.load_community_items(STORAGE_DIR)
        for it in citems:
            if it.get("id") == item_id:
                if watch_store.normalize_token(it.get("ownerToken")) != tok:
                    return web.json_response({"ok": False, "error": "仅作品作者可修改相关链接"}, status=403)
                it["relatedLinks"] = rel_links
                updated = True
                break
        if updated:
            watch_store.save_community_items(STORAGE_DIR, citems)

    if not updated:
        with _APP_LOCK:
            diy_list, next_rk = load_diy_state()
            for it in diy_list:
                if it.get("id") == item_id:
                    if watch_store.normalize_token(it.get("ownerToken")) != tok:
                        return web.json_response({"ok": False, "error": "仅作品作者可修改相关链接"}, status=403)
                    it["relatedLinks"] = rel_links
                    updated = True
                    break
            if updated:
                save_diy_state(diy_list, next_rk)

    if not updated:
        return web.json_response({"ok": False, "error": "未找到您名下的该主题作品"}, status=404)
    msg = f"相关链接已解析并更新（保留 {len(rel_links)} 个）"
    if removed_links:
        msg += f"，已自动拦截并删除 {len(removed_links)} 个恶意链接"
    return web.json_response({"ok": True, "itemId": item_id, "relatedLinks": rel_links, "removedLinks": removed_links, "message": msg})


async def handle_legal_index(request):
    return web.json_response(legal_docs.get_legal_index())


async def handle_legal_detail(request):
    doc_id = request.match_info.get("doc_id", "").strip().lower()
    res = legal_docs.get_legal_document(doc_id)
    if not res or not res.get("ok") or not res.get("document"):
        return web.json_response({"ok": False, "error": "未找到指定法律条款文档"}, status=404)
    return web.json_response({
        "ok": True,
        "version": legal_docs.LEGAL_VERSION,
        "updatedAt": legal_docs.LEGAL_UPDATED_AT,
        "document": res["document"],
    })


async def handle_legal_all(request):
    return web.json_response(legal_docs.get_all_legal_documents())


async def handle_icon_compat_zip(request):
    """Serve firmware-safe recompiled lightweight 8-bit RGBA icon pack for I31/I23/legacy watches."""
    item_id = request.match_info.get("item_id", "").strip()
    if not item_id:
        return web.Response(status=400, text="missing item_id")
    amap = _all_items_map()
    raw_item = amap.get(item_id)
    src_url = ""
    fb_url = ""
    if not raw_item and "_p" in item_id:
        # Handle combo part reference like "{combo_id}_p{idx}"
        base_id, _, p_idx = item_id.rpartition("_p")
        parent = amap.get(base_id)
        if parent and p_idx.isdigit():
            pts = parent.get("parts") or []
            i = int(p_idx)
            if 0 <= i < len(pts) and isinstance(pts[i], dict):
                raw_item = pts[i]
    if not raw_item:
        return web.Response(status=404, text="icon pack not found")
    # Enforce suspension, visibility, beta, paywall & web download protection on compat icon ZIP
    caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    own_tok = watch_store.normalize_token(raw_item.get("ownerToken"))
    is_owner = bool(caller_tok and own_tok == caller_tok)
    if _is_owner_suspended(own_tok) and not is_owner:
        return web.json_response({"ok": False, "error": "该作品暂不可访问"}, status=404)
    if not _can_caller_view_item(raw_item, caller_tok):
        return web.json_response({"ok": False, "error": "私密作品仅作者及被推送设备可查看"}, status=403)
    if beta_channel.is_beta_hidden_for(STORAGE_DIR, raw_item.get("id") or item_id, caller_tok):
        return web.json_response({"ok": False, "error": "该作品正在灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
    if _is_web_browser_request(request) and not bool(raw_item.get("allowWebDownload", True)) and not is_owner:
        return web.json_response({"ok": False, "error": "作者已关闭官网公开下载，请前往手表端安装"}, status=403)
    _icp = max(0, int(raw_item.get("creditPrice") or 0))
    if _icp > 0 and not credit_engine.has_unlocked_work(STORAGE_DIR, caller_tok, "theme", raw_item.get("id") or item_id, author_token=own_tok, price=_icp):
        return web.json_response({"ok": False, "creditRequired": True, "error": f"该作品需先使用 {_icp} Credit 解锁"}, status=402)

    src_url, fb_url = resolve_url_pair(raw_item.get("resUrl", ""))
    out_path, err = await asyncio.to_thread(
        icon_compat.ensure_compat_icon_zip, STORAGE_DIR, item_id, raw_item, src_url, fb_url,
    )
    if err or not out_path or not os.path.isfile(out_path):
        return web.Response(status=502, text=err or "icon compat build failed")
    _is_restricted_ic = bool(_icp > 0 or not bool(raw_item.get("allowWebDownload", True)) or raw_item.get("visibility", "public") != "public")
    return web.FileResponse(
        out_path,
        headers={
            "Content-Type": "application/zip",
            "Cache-Control": "private, no-store" if _is_restricted_ic else "public, max-age=86400",
        },
    )


async def handle_item_download_policy(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    allow_wd = bool(body.get("allowWebDownload", True))

    updated = False
    with watch_store._STORE_LOCK:
        citems = watch_store.load_community_items(STORAGE_DIR)
        for it in citems:
            if it.get("id") == item_id:
                if watch_store.normalize_token(it.get("ownerToken")) != tok:
                    return web.json_response({"ok": False, "error": "仅作品作者可修改公开下载权限"}, status=403)
                it["allowWebDownload"] = allow_wd
                updated = True
                break
        if updated:
            watch_store.save_community_items(STORAGE_DIR, citems)

    if not updated:
        with _APP_LOCK:
            diy_list, next_rk = load_diy_state()
            for it in diy_list:
                if it.get("id") == item_id:
                    if watch_store.normalize_token(it.get("ownerToken")) != tok:
                        return web.json_response({"ok": False, "error": "仅作品作者可修改公开下载权限"}, status=403)
                    it["allowWebDownload"] = allow_wd
                    updated = True
                    break
            if updated:
                save_diy_state(diy_list, next_rk)

    if not updated:
        return web.json_response({"ok": False, "error": "未找到该作品或不可修改下载权限"}, status=404)

    return web.json_response({
        "ok": True,
        "itemId": item_id,
        "allowWebDownload": allow_wd,
        "message": "已开启官网公开下载原包" if allow_wd else "已关闭官网公开下载（仅限手表端安装，保护开发者权益）",
    })


def _build_watch_compat_report(w, model_override="", firmware_override=""):
    """Build sanitized watch compatibility report dict (shared by compat-check API & Tovi AI)."""
    snap = (w.get("deviceSnapshot") or {}) if isinstance(w, dict) else {}
    model = str(model_override or snap.get("model") or (w.get("model") if isinstance(w, dict) else "") or "").strip()
    firmware = str(firmware_override or snap.get("osVersionName") or snap.get("firmware") or (w.get("firmware") if isinstance(w, dict) else "") or "").strip()
    sw = int(snap.get("screenWidth") or 0)
    sh = int(snap.get("screenHeight") or 0)
    screen = f"{sw}×{sh}" if (sw > 0 and sh > 0) else str(snap.get("screen") or "240×240")
    mu = model.upper()

    is_nd02 = mu.startswith("ND02")
    is_nd06a = mu.startswith("ND06A") or mu.startswith("ND06") and not mu.startswith("ND06D")
    is_nd06d = mu.startswith("ND06D")
    is_i31 = mu.startswith("I31")
    is_i23 = mu.startswith("I23")
    icon_safe = _is_icon_safe_model(model)

    if is_nd02:
        tier, score = "旗舰全功能", 98
    elif is_nd06a:
        tier, score = "全功能兼容", 95
    elif is_nd06d:
        tier, score = "标准兼容（双槽限额）", 84
    elif is_i31:
        tier, score = "部分受限（缺字体/套装）", 74
    elif is_i23:
        tier, score = "基础兼容（相册直装为主）", 60
    elif mu:
        tier, score = "通用适配（以实测为准）", 82
    else:
        tier, score = "未检测到绑定设备", 0

    def _row(key, name, status, badge, detail):
        return {"key": key, "name": name, "status": status, "badge": badge, "detail": detail}

    matrix = [
        _row("dial", "个性表盘（静态/GIF）", "ok" if not is_i23 else "warn", "完美支持" if not is_i23 else "相册直装",
             "支持原厂及社区静态/动态 GIF 表盘直接安装" if not is_i23 else "缺少 downloadThemeRes 接口，建议走相册直装表盘"),
        _row("diy", "DIY 创作工坊表盘", "ok" if not is_i23 else "warn", "完美支持" if not is_i23 else "相册直装",
             "支持自由画布 DIY 表盘与 6 位口令直装" if not is_i23 else "可通过网页导出高清预览图后相册直装"),
        _row("icon", "桌面应用图标包", "ok" if icon_safe else "warn", "原生支持" if icon_safe else "兼容模式",
             "ND02/ND06 实测稳定，原生通道安全可用" if icon_safe else "已自动切换 8-bit 轻量防崩兼容图标包；建议应用前确认并牢记「急救还原默认」"),
        _row("font", "全局中文字体 (19类)", "no" if (is_i31 or is_i23) else "ok", "固件不支持" if (is_i31 or is_i23) else "完美支持",
             "当前机型固件未开放 19 类字体通道（会报 code=202）" if (is_i31 or is_i23) else "支持 7000+ 扩展中文字体包直接下载安装"),
        _row("headframe", "微聊与系统头像框", "no" if is_i23 else "ok", "固件不支持" if is_i23 else "完美支持",
             "老款 I23 固件无头像框接口" if is_i23 else "支持原生头像框下载与评论区佩戴展示"),
        _row("wallpaper", "高清壁纸 / 相册直装", "ok", "完美支持", "全机型支持通过相册直装保存高清壁纸"),
        _row("personal_bg", "个人中心 8:9 背景", "warn" if (is_i23 or is_i31) else "ok", "按权限生效" if (is_i23 or is_i31) else "支持本地替换",
             "依赖 D:/quickapp 目录写权限，首次替换自动备份原图，随时可还原"),
        _row("theme", "组合整套主题", "no" if (is_i31 or is_i23) else ("warn" if is_nd06d else "ok"),
             "固件不支持" if (is_i31 or is_i23) else ("双槽位限额" if is_nd06d else "完美支持"),
             "I31/I23 建议拆分为单件分别安装" if (is_i31 or is_i23) else ("单套含字体体积较大，建议定期清理旧槽位" if is_nd06d else "支持整套主题与单件拆装")),
        _row("rpk", "RPK 快应用安装", "ok", "支持方式 1~4",
             "推荐小包用「方式3 本地直写」，>1MB 大包用「方式4 云端分片」；商店自身更新亦可在设置切换免官方接口方式"),
        _row("sync", "官网推送 & 硬件同步", "ok" if w else "warn", "已绑定" if w else "未绑定",
             f"已绑定 {model or '手表'}，可在官网一键推送主题与快应用" if w else "请先在手表端扫码绑定账号后再检测完整能力"),
    ]

    advice = []
    if not w and not mu:
        advice.append("请先在手表端打开 Tovi Play「设置 → 关于设备」，将自动上报完整硬件与固件能力快照。")
    if is_i31:
        advice.append("检测到 I31 系列：已自动跳过 19 类字体与整套主题，图标包自动切换防黑屏兼容模式。")
    if is_nd06d:
        advice.append("检测到 ND06D：同类主题槽位上限为 2 个，安装新主题前建议先在「存储与清理」释放空间。")
    if is_i23:
        advice.append("检测到 I23 系列：推荐使用「相册直装」功能换表盘与壁纸，RPK 建议使用方式3/4直写。")
    if icon_safe:
        advice.append("当前机型属于高兼容旗舰梯队，表盘/图标/字体/套装/RPK 均可放心体验。")
    advice.append("若任意主题引发显示异常，可在手表「设置 → 主题与急救」一键还原系统默认。")

    return {
        "ok": True,
        "bound": bool(w),
        "hasSnapshot": bool(snap),
        "model": model or "未知机型",
        "firmware": firmware or "-",
        "screen": screen,
        "tier": tier,
        "score": score,
        "iconSafe": icon_safe,
        "updatedAtText": str(snap.get("updatedAtText") or ""),
        "matrix": matrix,
        "advice": advice,
    }


async def handle_watch_album_jpg_proxy(request):
    """
    Guarantee strict 240x240 MCU-aligned Baseline YUV 4:2:0 Annex-K JPEG (optimize=False, progressive=False, subsampling=2)
    for XTC W317 RTOS SaveToAlbumImpl (fixes squished top-left thumbnail & pure black screen on tap).
    Accepts local storage paths or safe Tovi/COS URLs via ?src=...
    """
    raw_src = str(request.query.get("src") or "").strip()
    if not raw_src:
        return web.Response(status=400, text="missing src")
    img_bytes = None
    # Fast path 1: direct local storage resolution (/p/, /img/, /rpk-media/)
    rel_p = raw_src
    if raw_src.startswith(("http://", "https://")):
        from urllib.parse import urlparse as _up
        pu = _up(raw_src)
        rel_p = pu.path or ""
    clean_p = rel_p.lstrip("/")
    local_cand = ""
    if clean_p.startswith("p/") and ".." not in clean_p:
        local_cand = os.path.join(STORAGE_DIR, clean_p)
    elif clean_p.startswith("img/") and ".." not in clean_p:
        local_cand = os.path.join(STORAGE_DIR, clean_p)
    elif clean_p.startswith("rpk-media/") and ".." not in clean_p:
        local_cand = os.path.join(STORAGE_DIR, "rpk_store", clean_p[len("rpk-media/"):])
    if local_cand and os.path.isfile(local_cand):
        with open(local_cand, "rb") as fp:
            img_bytes = fp.read()
    elif raw_src.startswith(("http://", "https://")):
        # Strict allowlist to our own COS / S3 / domain hosts (SSRF safe)
        from urllib.parse import urlparse as _up2
        h = (_up2(raw_src).hostname or "").lower()
        allowed_hosts = {"play.tovistudio.top", "static.tovistudio.top", "tovi.xfane.com", "tovi-1464017249.cos.ap-shanghai.myqcloud.com", "s3.bitiful.net", "tovi.s3.bitiful.net"}
        _s3_bkt = os.environ.get("TOVI_S3_BUCKET", "").strip().lower()
        _s3_ep = os.environ.get("TOVI_S3_ENDPOINT", "").strip()
        if _s3_ep:
            _ep_h = (_up2(_s3_ep if "://" in _s3_ep else f"https://{_s3_ep}").hostname or "").lower()
            if _ep_h:
                allowed_hosts.add(_ep_h)
                if _s3_bkt:
                    allowed_hosts.add(f"{_s3_bkt}.{_ep_h}")
        if h in allowed_hosts or h.endswith(".tovistudio.top"):
            try:
                import aiohttp as _aio
                timeout = _aio.ClientTimeout(total=8, connect=3)
                async with _aio.ClientSession(timeout=timeout) as sess:
                    async with sess.get(raw_src, allow_redirects=False) as r:
                        if r.status == 200:
                            img_bytes = await r.read()
            except Exception:
                img_bytes = None
    if not img_bytes:
        return web.Response(status=404, text="image not found")

    def _transcode(b: bytes) -> bytes:
        im = Image.open(io.BytesIO(b))
        im = ImageOps.exif_transpose(im)
        if im.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", im.size, (18, 18, 22))
            if im.mode == "P":
                im = im.convert("RGBA")
            bg.paste(im, mask=im.split()[-1] if im.mode in ("RGBA", "LA") else None)
            im = bg
        elif im.mode != "RGB":
            im = im.convert("RGB")
        # Fit cleanly to 240x240 (15x15 16px MCUs) — exact W317 gallery frame buffer without distortion!
        im = ImageOps.fit(im, (240, 240), method=Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, format="JPEG", quality=84, optimize=False, progressive=False, subsampling=2)
        return out.getvalue()

    try:
        jpg_out = await asyncio.to_thread(_transcode, img_bytes)
    except Exception:
        return web.Response(status=400, text="invalid image")
    return web.Response(body=jpg_out, content_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})


async def handle_watch_compat_check(request):
    """One-click watch compatibility report for the caller's bound watch (Web & Watch Settings)."""
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    wmap = watch_store.load_watches_map(STORAGE_DIR)
    w = wmap.get(tok) if tok else None
    report = _build_watch_compat_report(
        w,
        model_override=request.query.get("model") or "",
        firmware_override=request.query.get("firmware") or "",
    )
    return web.json_response(report)


async def _extract_uploaded_image_bytes(request) -> tuple[bool, bytes | str]:
    ctype = (request.content_type or "").lower()
    if "multipart/" in ctype:
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name in ("file", "image", "photo"):
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > vision_safety.MAX_RAW_IMAGE_BYTES:
                        return False, "单张图片大小不能超过 4MB"
                    chunks.append(ch)
                return True, b"".join(chunks)
        return False, "缺少图片文件字段 (file)"
    try:
        body = await _read_json_body(request)
    except Exception:
        return False, "无效的请求格式"
    b64 = str(body.get("imageBase64") or body.get("dataUrl") or "").strip()
    if "," in b64:
        b64 = b64.split(",", 1)[-1]
    if not b64:
        return False, "缺少图片数据"
    try:
        return True, base64.b64decode(b64)
    except Exception:
        return False, "无效的 Base64 图片编码"


async def handle_comment_image_upload(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    ok_r, raw_or_err = await _extract_uploaded_image_bytes(request)
    if not ok_r:
        return web.json_response({"ok": False, "error": raw_or_err}, status=400)
    ok_v, jpg_bytes, meta = await asyncio.to_thread(vision_safety.validate_and_compress_image, raw_or_err, 720, 82)
    if not ok_v:
        return web.json_response({"ok": False, "error": jpg_bytes}, status=400)
    img_id = "cmt_" + uuid.uuid4().hex[:10]
    rel_url = f"{PUBLIC_BASE}/img/comments/{img_id}.jpg"
    vres = await vision_safety.moderate_image_bytes(STORAGE_DIR, jpg_bytes, scene="comment", actor_token=tok, target_id=img_id, image_url=rel_url)
    if not vres.get("allowed", True):
        return web.json_response({"ok": False, "error": f"评论图片未通过 AI 内容安全审核：{vres.get('reason', '包含违规画面')}"}, status=400)
    out_dir = os.path.join(STORAGE_DIR, "img", "comments")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{img_id}.jpg")
    with open(out_path, "wb") as fp:
        fp.write(jpg_bytes)
    try:
        asyncio.create_task(asyncio.to_thread(cos_sync.upload_file_to_s3, out_path, f"img/comments/{img_id}.jpg", "image/jpeg"))
    except Exception:
        pass
    return web.json_response({"ok": True, "url": rel_url, "w": meta.get("w"), "h": meta.get("h"), "aiChecked": vres.get("aiChecked", False)})


async def handle_account_suspension_status(request):
    ip = (request.headers.get("X-Real-IP") or (request.headers.get("X-Forwarded-For") or "").split(",")[0].strip() or request.remote or "unknown")
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    did = (request.headers.get("X-Watch-Device") or request.headers.get("X-Device-Id") or request.query.get("deviceId") or "").strip()
    rl_ok, retry_sec = account_sanctions.check_status_rate_limit(f"{ip}|{tok or did}", limit=6, window_sec=60)
    if not rl_ok:
        return web.json_response(
            {"ok": False, "error": f"核验过于频繁，请 {retry_sec} 秒后再试", "retryAfterSec": retry_sec},
            status=429,
        )
    sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=tok, device_id=did) if (tok or did) else None
    nonce = str(request.query.get("nonce") or "").strip()
    unlock_cmd = None
    if not sus and nonce and (tok or did):
        unlock_cmd = account_sanctions.issue_watch_unlock_command(nonce, watch_token=tok, device_id=did)
    return web.json_response({
        "ok": True,
        "suspended": bool(sus),
        "suspension": sus,
        "unlockCmd": unlock_cmd,
        "serverTs": int(time.time()),
    })


async def handle_account_suspension_appeal(request):
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    tok = watch_store.normalize_token(body.get("token") or request.headers.get("X-Watch-Token"))
    did = str(body.get("deviceId") or request.headers.get("X-Watch-Device") or "").strip()
    sid = str(body.get("sanctionId") or "").strip()
    explanation = str(body.get("explanation") or "").strip()
    contact = str(body.get("contact") or "").strip()
    ok, res = account_sanctions.submit_suspension_appeal(
        STORAGE_DIR, sid, watch_token=tok, device_id=did, explanation=explanation, contact=contact
    )
    if not ok:
        return web.json_response({"ok": False, "error": res}, status=400)
    return web.json_response({"ok": True, "appeal": res, "message": "申诉已提交，安全团队将尽快复核。请勿重复提交或创建新账号。"})


async def handle_account_suspension_export(request):
    tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
    did = (request.headers.get("X-Watch-Device") or request.query.get("deviceId") or "").strip()
    sus = account_sanctions.check_account_suspended(STORAGE_DIR, watch_token=tok, device_id=did) if (tok or did) else None
    if not sus:
        return web.json_response({"ok": False, "error": "未检测到生效中的账号受限状态"}, status=403)
    if not sus.get("allowDataExport", True):
        return web.json_response({"ok": False, "error": "根据当前违规性质与适用法规，本受限账号暂不支持自助导出数据"}, status=403)
    ptok = sus.get("primaryToken") or tok
    w = watch_store.get_watch_by_token(STORAGE_DIR, ptok) if ptok else {}
    prof = watch_store.get_profile(STORAGE_DIR, ptok) if ptok else {}
    comm_works = [
        {"id": x.get("id"), "name": x.get("name"), "category": x.get("category"), "createdAt": x.get("createdAt")}
        for x in (watch_store.load_community_items(STORAGE_DIR) + load_diy_index())
        if watch_store.normalize_token(x.get("ownerToken")) == ptok
    ]
    rpk_apps = [
        {"id": a.get("id"), "name": a.get("name"), "packageName": a.get("packageName"), "versionName": a.get("versionName"), "status": a.get("status")}
        for a in ((rpk_engine.load_rpk_state(STORAGE_DIR).get("apps") or {}).values())
        if watch_store.normalize_token(a.get("ownerToken")) == ptok
    ]
    credits_sum = await credit_engine.get_account_summary(STORAGE_DIR, ptok) if ptok else {}
    payload = {
        "exportedAt": datetime.now(CN_TZ).strftime("%Y-%m-%d %H:%M:%S +08:00"),
        "sanction": {k: sus.get(k) for k in ("sanctionId", "policyLabel", "reason", "createdAtText", "expiresAtText")},
        "account": {
            "publicId": watch_store.public_id_for_token(STORAGE_DIR, ptok) if ptok else "",
            "nickname": (prof or {}).get("nickname") or "",
            "bio": (prof or {}).get("bio") or "",
            "model": (w or {}).get("model") or "",
        },
        "credits": {"balance": (credits_sum or {}).get("balance", 0), "earnedTotal": (credits_sum or {}).get("earnedTotal", 0)},
        "works": comm_works,
        "rpkApps": rpk_apps,
    }
    blob = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    return web.Response(
        body=blob,
        content_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="tovi-personal-data-{sus["sanctionId"]}.json"',
            "Cache-Control": "no-store",
        },
    )


async def handle_beta_config(request):
    item_id = request.match_info.get("item_id", "").strip()
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    # Verify caller owns this Theme/DIY or RPK work
    owner_ok = False
    item_kind = "theme"
    target_item_obj = None
    rpk_st = rpk_engine.load_rpk_state(STORAGE_DIR) or {}
    rpk_app = (rpk_st.get("apps") or {}).get(item_id)
    if rpk_app:
        item_kind = "rpk"
        if watch_store.normalize_token(rpk_app.get("ownerToken")) == tok:
            owner_ok = True
            target_item_obj = rpk_app
    if not owner_ok:
        for pool in (watch_store.load_community_items(STORAGE_DIR), load_diy_index()):
            for x in pool:
                if str(x.get("id") or "") == item_id and watch_store.normalize_token(x.get("ownerToken")) == tok:
                    owner_ok = True
                    item_kind = "theme"
                    target_item_obj = x
                    break
            if owner_ok:
                break
    if not owner_ok:
        return web.json_response({"ok": False, "error": "仅作品作者可管理该作品的灰度内测通道"}, status=403)
    graduate = bool(body.get("graduate"))
    enabled = body.get("enabled") if "enabled" in body else None
    wl = body.get("whitelistTokens") if "whitelistTokens" in body else None
    regen = bool(body.get("regenerateCode"))
    note = body.get("note") if "note" in body else None
    ok, res = beta_channel.update_beta_config(
        STORAGE_DIR, item_id, tok, item_kind=item_kind,
        enabled=enabled, whitelist_tokens=wl, regenerate_code=regen, graduate=graduate, note=note,
    )
    if not ok:
        return web.json_response({"ok": False, "error": res}, status=400)
    if graduate and target_item_obj:
        try:
            _fanout_new_work_to_followers(tok, target_item_obj)
        except Exception:
            pass
    msg = (
        "作品已一键转正并公开发布至大厅！" if graduate
        else ("已重新生成内测邀请码：" + str(res.get("inviteCode") or "") if regen
              else ("已开启灰度内测通道，邀请码：" + str(res.get("inviteCode") or "") if res.get("enabled") else "已更新内测通道设置"))
    )
    return web.json_response({"ok": True, "betaInfo": res, "message": msg})


async def handle_beta_redeem(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    code = str(body.get("code") or "").strip()
    ip = (request.headers.get("X-Real-IP") or (request.headers.get("X-Forwarded-For") or "").split(",")[0].strip() or request.remote or "unknown")
    ok, res = beta_channel.redeem_beta_code(STORAGE_DIR, code, tok, client_ip=ip)
    if not ok:
        return web.json_response({"ok": False, "error": res}, status=400)
    # Hydrate item title & thumb for instant navigation on Web & Watch
    iid = res["itemId"]
    item_name = iid
    thumb = ""
    if res["itemKind"] == "rpk":
        rpk_app = ((rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}).get(iid)
        if rpk_app:
            item_name = str(rpk_app.get("name") or iid)
            thumb = rpk_routes._normalize_rpk_media_url(rpk_app.get("iconWatchUrl") or rpk_app.get("iconUrl"), PUBLIC_BASE)
    else:
        for x in (watch_store.load_community_items(STORAGE_DIR) + load_diy_index()):
            if str(x.get("id") or "") == iid:
                item_name = str(x.get("name") or iid)
                thumb = normalize_public_url(str(x.get("previewUrl") or x.get("thumbUrl") or ""))
                break
    return web.json_response({
        "ok": True,
        "itemId": iid,
        "itemKind": res["itemKind"],
        "itemName": item_name,
        "thumbUrl": thumb,
        "alreadyJoined": bool(res.get("alreadyJoined")),
        "message": f"已加入「{item_name}」灰度内测通道，现在可直接查看与体验！",
    })


async def handle_beta_mine(request):
    tok, _, err_resp = _check_actor_auth(request)
    if err_resp:
        return err_resp
    raw = beta_channel.list_beta_for_user(STORAGE_DIR, tok)
    rpk_apps = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
    theme_map = {str(x.get("id") or ""): x for x in (watch_store.load_community_items(STORAGE_DIR) + load_diy_index())}

    def _enrich(entry):
        iid = str(entry.get("itemId") or "")
        out = dict(entry)
        if entry.get("itemKind") == "rpk" and iid in rpk_apps:
            a = rpk_apps[iid]
            out["name"] = str(a.get("name") or iid)
            out["versionName"] = str(a.get("versionName") or "1.0.0")
            out["thumbUrl"] = rpk_routes._normalize_rpk_media_url(a.get("iconWatchUrl") or a.get("iconUrl"), PUBLIC_BASE)
            out["author"] = str(a.get("author") or "创作者")
        elif iid in theme_map:
            t = theme_map[iid]
            out["name"] = str(t.get("name") or iid)
            out["versionName"] = str(t.get("category") or "theme")
            out["thumbUrl"] = normalize_public_url(str(t.get("previewUrl") or t.get("thumbUrl") or ""))
            out["author"] = str(t.get("author") or "创作者")
        else:
            out["name"] = iid
            out["thumbUrl"] = ""
        return out

    return web.json_response({
        "ok": True,
        "owned": [_enrich(x) for x in raw.get("owned") or []],
        "joined": [_enrich(x) for x in raw.get("joined") or []],
    })


async def handle_creator_feedback_meta(request):
    return web.json_response({
        "ok": True,
        "categories": feedback_store.FEEDBACK_CATEGORIES,
        "statuses": feedback_store.STATUS_LABELS,
        "maxScreenshots": feedback_store.MAX_FEEDBACK_SCREENSHOTS,
    })


async def handle_creator_feedback_screenshot(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    ok_r, raw_or_err = await _extract_uploaded_image_bytes(request)
    if not ok_r:
        return web.json_response({"ok": False, "error": raw_or_err}, status=400)
    ok_v, jpg_bytes, meta = await asyncio.to_thread(vision_safety.validate_and_compress_image, raw_or_err, 1280, 84)
    if not ok_v:
        return web.json_response({"ok": False, "error": jpg_bytes}, status=400)
    img_id = "cfb_" + uuid.uuid4().hex[:10]
    rel_url = f"{PUBLIC_BASE}/img/cfeedback/{img_id}.jpg"
    vres = await vision_safety.moderate_image_bytes(STORAGE_DIR, jpg_bytes, scene="creator_feedback", actor_token=tok, target_id=img_id, image_url=rel_url)
    if not vres.get("allowed", True):
        return web.json_response({"ok": False, "error": f"反馈截图未通过 AI 内容安全审核：{vres.get('reason', '包含违规画面')}"}, status=400)
    out_dir = os.path.join(STORAGE_DIR, "img", "cfeedback")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{img_id}.jpg")
    with open(out_path, "wb") as fp:
        fp.write(jpg_bytes)
    try:
        asyncio.create_task(asyncio.to_thread(cos_sync.upload_file_to_s3, out_path, f"img/cfeedback/{img_id}.jpg", "image/jpeg"))
    except Exception:
        pass
    return web.json_response({"ok": True, "url": rel_url, "w": meta.get("w"), "h": meta.get("h")})


async def handle_creator_feedback_create(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    item_id = str(body.get("itemId") or "").strip()
    item_type = str(body.get("itemType") or ("rpk" if item_id.startswith("rpk_") else "theme")).strip().lower()
    if not item_id:
        return web.json_response({"ok": False, "error": "缺少作品 ID"}, status=400)

    item_name = item_id
    author_tok = "OFFICIAL"
    if item_type == "rpk" or item_id.startswith("rpk_"):
        rpk_apps = (rpk_engine.load_rpk_state(STORAGE_DIR) or {}).get("apps") or {}
        ao = rpk_apps.get(item_id)
        if not ao:
            return web.json_response({"ok": False, "error": "未找到该 RPK 作品"}, status=404)
        item_name = str(ao.get("name") or item_id)
        author_tok = watch_store.normalize_token(ao.get("ownerToken")) or "OFFICIAL"
        item_type = "rpk"
    else:
        it = _all_items_map().get(item_id)
        if not it:
            return web.json_response({"ok": False, "error": "未找到该主题作品"}, status=404)
        item_name = str(it.get("name") or item_id)
        author_tok = watch_store.normalize_token(it.get("ownerToken")) or "OFFICIAL"
        item_type = "theme"

    content = str(body.get("content") or "").strip()
    custom_cat = str(body.get("customCategory") or "").strip()
    s_err = await _enforce_safety(tok, "creator_feedback", f"{custom_cat}\n{content}".strip(), item_id=item_id, item_name=item_name)
    if s_err:
        return s_err

    shots = [str(u).strip() for u in (body.get("screenshots") or []) if isinstance(u, str) and "/img/cfeedback/" in u][:feedback_store.MAX_FEEDBACK_SCREENSHOTS]
    prof = watch_store.get_profile(STORAGE_DIR, tok) or {}
    w = watch_store.get_watch_by_token(STORAGE_DIR, tok) or {}
    ok, msg, rec = feedback_store.create_feedback(
        STORAGE_DIR,
        reporter_token=tok,
        reporter_name=prof.get("nickname") or w.get("alias") or "表友",
        item_id=item_id,
        item_type=item_type,
        item_name=item_name,
        author_token=author_tok,
        category=body.get("category") or "bug",
        custom_category=custom_cat,
        content=content,
        screenshots=shots,
        device_model=str(body.get("deviceModel") or w.get("model") or ""),
        source=str(body.get("source") or "web"),
    )
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    if author_tok and author_tok != tok and author_tok not in ("OFFICIAL", "SAFETY_BOT"):
        watch_store.push_notification(
            STORAGE_DIR, author_tok, "creator_feedback",
            actor_tok=tok, item_id=item_id, item_name=item_name,
            snippet=f"【{rec['categoryLabel']}】向您的作品「{item_name}」提交了创作者反馈：{content[:60]}",
        )
    return web.json_response({"ok": True, "message": msg, "feedback": rec})


async def handle_creator_feedback_mine(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    received = feedback_store.list_feedback(STORAGE_DIR, author_token=tok, limit=100)
    sent = feedback_store.list_feedback(STORAGE_DIR, reporter_token=tok, limit=100)
    def _clean(arr):
        out = []
        for x in arr:
            c = dict(x)
            c["reporterPublicId"] = watch_store.public_id_for_token(STORAGE_DIR, c.pop("reporterToken", ""))
            c["authorPublicId"] = watch_store.public_id_for_token(STORAGE_DIR, c.pop("authorToken", ""))
            out.append(c)
        return out
    return web.json_response({"ok": True, "received": _clean(received), "sent": _clean(sent)})


async def handle_creator_feedback_reply(request):
    tok, _, err = _check_actor_auth(request)
    if err:
        return err
    fb_id = request.match_info.get("fb_id", "").strip()
    try:
        body = await _read_json_body(request)
    except Exception:
        return web.json_response({"ok": False, "error": "invalid json"}, status=400)
    reply_text = str(body.get("reply") or body.get("replyText") or "").strip()
    if reply_text:
        s_err = await _enforce_safety(tok, "creator_feedback_reply", reply_text)
        if s_err:
            return s_err
    ok, msg, rec = feedback_store.reply_feedback(
        STORAGE_DIR, fb_id, actor_token=tok,
        status=body.get("status") or "acknowledged",
        reply_text=reply_text,
    )
    if not ok:
        return web.json_response({"ok": False, "error": msg}, status=400)
    rtok = rec.get("reporterToken")
    if rtok and rtok != tok:
        watch_store.push_notification(
            STORAGE_DIR, rtok, "creator_feedback_reply",
            actor_tok=tok, item_id=rec.get("itemId") or "", item_name=rec.get("itemName") or "",
            snippet=f"作者已将您对「{rec.get('itemName')}」的反馈标记为「{rec.get('statusLabel')}」" + (f"：{reply_text[:50]}" if reply_text else ""),
        )
    return web.json_response({"ok": True, "message": msg, "feedback": rec})


if __name__ == "__main__":
    host = os.environ.get("TOVI_HOST", "127.0.0.1")
    port = int(os.environ.get("TOVI_PORT", "8852"))
    web.run_app(create_app(), host=host, port=port)
