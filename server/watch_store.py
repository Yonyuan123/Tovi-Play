#!/usr/bin/env python3
"""
Tovi Theme Store - Watch Identity Binding, Private Inbox & Community Uploads Store.
Persists safely to STORAGE_DIR/watches.json and STORAGE_DIR/community_index.json.
"""
import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import struct
import threading
import time
import uuid
from email.message import EmailMessage

import data_crypto
import pm_store

TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
TOKEN_RE = re.compile(r"^[A-Z0-9]{8}$")
CN_TZ = timezone(timedelta(hours=8))
_STORE_LOCK = threading.RLock()

# Exact 100 Google Noto Unicode emojis aligned 1:1 with watch-app/src/common/emoji.js (e00..e99)
WATCH_EMOJI_CHARS = (
    "\U0001f600", "\U0001f604", "\U0001f601", "\U0001f602", "\U0001f923", "\U0001f60a", "\U0001f607", "\U0001f609", "\U0001f60d", "\U0001f970",
    "\U0001f618", "\U0001f60b", "\U0001f61c", "\U0001f92a", "\U0001f60e", "\U0001f929", "\U0001f973", "\U0001f60f", "\U0001f914", "\U0001f928",
    "\U0001f610", "\U0001f644", "\U0001f60c", "\U0001f634", "\U0001f637", "\U0001f912", "\U0001f92f", "\U0001f633", "\U0001f97a", "\U0001f622",
    "\U0001f62d", "\U0001f631", "\U0001f621", "\U0001f92c", "\U0001f608", "\U0001f47b", "\U0001f480", "\U0001f4a9", "\U0001f44d", "\U0001f44e",
    "\U0001f44f", "\U0001f64f", "\U0001f4aa", "\U0001f44c", "\u270c\ufe0f", "\U0001f91d", "\u2764\ufe0f", "\U0001f494", "\U0001f525", "\u2728",
    "\U0001f4af", "\U0001f389", "\U0001f3c6", "\U0001f3ae", "\U0001f3b5", "\u231a", "\U0001f979", "\U0001f917", "\U0001fae3", "\U0001fae1",
    "\U0001fae0", "\U0001f92b", "\U0001f92d", "\U0001f924", "\U0001f975", "\U0001f976", "\U0001f971", "\U0001f624", "\U0001f921", "\U0001f916",
    "\U0001f47e", "\U0001f44b", "\U0001f64c", "\U0001faf6", "\U0001f91e", "\U0001f919", "\U0001f440", "\U0001f451", "\U0001f48e", "\U0001f431",
    "\U0001f436", "\U0001f43c", "\U0001f98a", "\U0001f438", "\U0001f427", "\U0001f338", "\U0001f308", "\u2600\ufe0f", "\U0001f319", "\u2b50",
    "\u26a1", "\u2744\ufe0f", "\U0001f349", "\U0001f370", "\U0001f9cb", "\U0001f680", "\U0001f381", "\U0001f4a1", "\U0001f3a7", "\U0001f3a8",
)
_LEGACY_EMOJI_RE = re.compile(r"\[e(\d{2})\]")
_UNSAFE_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b\u200c\u200e\u200f\ufeff]")


def normalize_watch_emojis(raw):
    """Convert legacy [e00]..[e99] shortcodes to watch-native Unicode Noto emojis and strip unsafe control chars."""
    s = str(raw if raw is not None else "")
    if not s:
        return ""
    if "[e" in s:
        def _rep(m):
            idx = int(m.group(1))
            return WATCH_EMOJI_CHARS[idx] if 0 <= idx < len(WATCH_EMOJI_CHARS) else m.group(0)
        s = _LEGACY_EMOJI_RE.sub(_rep, s)
    s = _UNSAFE_CTRL_RE.sub("", s)
    # Strip any lone UTF-16 surrogates that can crash or garble QuickApp text rendering
    return "".join(ch for ch in s if not (0xD800 <= ord(ch) <= 0xDFFF))


def normalize_token(raw):
    clean = re.sub(r"[^A-Za-z0-9]", "", str(raw or "")).upper()
    return clean if TOKEN_RE.match(clean) else ""


def _read_json(path, default):
    with _STORE_LOCK:
        if not os.path.exists(path):
            return default
        try:
            with open(path, "r", encoding="utf-8") as fp:
                return json.load(fp)
        except Exception:
            return default


def _write_json(path, obj):
    with _STORE_LOCK:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = f"{path}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
        with open(tmp, "wb") as fp:
            fp.write(json.dumps(obj, ensure_ascii=False, indent=2).encode("utf-8", errors="replace"))
        os.replace(tmp, path)


def _watches_path(storage_dir):
    return os.path.join(storage_dir, "watches.json")


def _community_path(storage_dir):
    return os.path.join(storage_dir, "community_index.json")


def _stats_path(storage_dir):
    return os.path.join(storage_dir, "stats.json")


def _comments_path(storage_dir):
    return os.path.join(storage_dir, "comments.json")


def _email_codes_path(storage_dir):
    return os.path.join(storage_dir, "email_codes.json")


def _web_sessions_path(storage_dir):
    return os.path.join(storage_dir, "web_sessions.json")


def _announcements_path(storage_dir):
    return os.path.join(storage_dir, "announcements.json")


def _login_challenges_path(storage_dir):
    return os.path.join(storage_dir, "login_challenges.json")


def _follows_path(storage_dir):
    return os.path.join(storage_dir, "follows.json")


def _notifications_path(storage_dir):
    return os.path.join(storage_dir, "notifications.json")


def _badges_path(storage_dir):
    return os.path.join(storage_dir, "badges.json")


def _salt_path(storage_dir):
    return os.path.join(storage_dir, ".public_id_salt")


BADGE_TIERS = {
    1: {
        "tier": 1,
        "code": "official_l1",
        "name": "官方认证",
        "shortLabel": "官方",
        "desc": "Tovi 主题商店官方认证",
        "color": "#F59E0B",
        "bg": "#FEF3C7",
        "icon": "badge_official",
    },
    2: {
        "tier": 2,
        "code": "core_l2",
        "name": "核心认证",
        "shortLabel": "认证",
        "desc": "Tovi 主题商店官方核心认证",
        "color": "#2563EB",
        "bg": "#DBEAFE",
        "icon": "badge_core",
    },
    3: {
        "tier": 3,
        "code": "dev_l3",
        "name": "认证开发者",
        "shortLabel": "开发者",
        "desc": "Tovi 主题商店第三等级开发者认证（预留）",
        "color": "#10B981",
        "bg": "#D1FAE5",
        "icon": "badge_dev",
    },
    4: {
        "tier": 4,
        "code": "creator_l4",
        "name": "优质创作者",
        "shortLabel": "创作者",
        "desc": "Tovi 主题商店第四等级创作者认证（预留）",
        "color": "#8B5CF6",
        "bg": "#EDE9FE",
        "icon": "badge_creator",
    },
}

DEFAULT_BADGES = {
    "OFFICIAL": {
        "tier": 1,
        "label": "官方认证",
        "desc": "Tovi 主题商店官方认证工作室",
    },
    "SAFETY_BOT": {
        "tier": 2,
        "label": "官方安全助手",
        "desc": "Tovi 社区 AI 安全审查与合规守护助手",
    },
    "FB36QNQD": {
        "tier": 2,
        "label": "核心认证",
        "desc": "Tovi 主题商店核心主理人",
    },
    "36A8D66F": {
        "tier": 3,
        "label": "认证开发者",
        "desc": "Tovi 主题商店认证开发者",
    },
    "JH8TU9D7": {
        "tier": 3,
        "label": "认证开发者",
        "desc": "Tovi 主题商店认证开发者",
    },
}

_PUB_ID_CACHE = {"dir": "", "mtime": -1.0, "rev": {}, "salt": ""}


def _get_public_id_salt(storage_dir):
    env_salt = (os.environ.get("TOVI_PUBLIC_ID_SALT") or "").strip()
    if env_salt:
        return env_salt
    if not storage_dir:
        return "tovi_default_public_salt_v371"
    with _STORE_LOCK:
        sp = _salt_path(storage_dir)
        if os.path.exists(sp):
            try:
                with open(sp, "r", encoding="utf-8") as fp:
                    val = fp.read().strip()
                if val:
                    return val
            except Exception:
                pass
        val = secrets.token_hex(16)
        try:
            os.makedirs(os.path.dirname(sp), exist_ok=True)
            with open(sp, "w", encoding="utf-8") as fp:
                fp.write(val)
        except Exception:
            pass
        return val


def public_id_for_token(storage_dir, raw_tok):
    aid = _normalize_author_id(raw_tok)
    if not aid:
        return ""
    if aid in ("OFFICIAL", "SAFETY_BOT") or aid.startswith("ADM_"):
        return aid
    salt = _get_public_id_salt(storage_dir).encode("utf-8")
    digest = hmac.new(salt, aid.encode("utf-8"), hashlib.sha256).hexdigest()[:10].upper()
    return f"U_{digest}"


def resolve_author_ref(storage_dir, raw_ref):
    raw = str(raw_ref or "").strip().upper()
    if not raw:
        return ""
    if raw in ("OFFICIAL", "SAFETY_BOT") or raw.startswith("ADM_"):
        return raw
    if raw.startswith("U_") and len(raw) >= 6:
        if not storage_dir:
            return ""
        src_files = [
            _watches_path(storage_dir),
            _community_path(storage_dir),
            os.path.join(storage_dir, "diy_index.json"),
            _comments_path(storage_dir),
            _follows_path(storage_dir),
        ]
        mt = 0.0
        for sf in src_files:
            try:
                if os.path.exists(sf):
                    mt = max(mt, os.path.getmtime(sf))
            except Exception:
                pass
        with _STORE_LOCK:
            if _PUB_ID_CACHE["dir"] != storage_dir or _PUB_ID_CACHE["mtime"] != mt:
                all_toks = set(load_watches_map(storage_dir).keys())
                for item in load_community_items(storage_dir):
                    ot = normalize_token((item or {}).get("ownerToken"))
                    if ot:
                        all_toks.add(ot)
                diy_raw = _read_json(os.path.join(storage_dir, "diy_index.json"), {"items": []})
                diy_list = diy_raw.get("items") if isinstance(diy_raw, dict) else (diy_raw if isinstance(diy_raw, list) else [])
                for item in (diy_list or []):
                    ot = normalize_token((item or {}).get("ownerToken"))
                    if ot:
                        all_toks.add(ot)
                for clist in get_comments_map(storage_dir).values():
                    for cm in (clist or []):
                        for ck in ("token", "replyToToken"):
                            ct = normalize_token((cm or {}).get(ck))
                            if ct:
                                all_toks.add(ct)
                fdata = _load_follows(storage_dir)
                for fk in ("following", "followers"):
                    for kt, arr in (fdata.get(fk) or {}).items():
                        nt = normalize_token(kt)
                        if nt:
                            all_toks.add(nt)
                        for vt in (arr or []):
                            nvt = normalize_token(vt)
                            if nvt:
                                all_toks.add(nvt)
                rev = {}
                for tok in all_toks:
                    rev[public_id_for_token(storage_dir, tok)] = tok
                _PUB_ID_CACHE["dir"] = storage_dir
                _PUB_ID_CACHE["mtime"] = mt
                _PUB_ID_CACHE["rev"] = rev
            return _PUB_ID_CACHE["rev"].get(raw, "")
    return normalize_token(raw)


def get_badge_info(storage_dir, raw_author_id):
    aid = _normalize_author_id(raw_author_id)
    if not aid:
        return None
    grants = {}
    if storage_dir:
        bdata = _read_json(_badges_path(storage_dir), {"users": {}})
        grants = bdata.get("users") or {}
    rec = grants.get(aid) or DEFAULT_BADGES.get(aid)
    if not isinstance(rec, dict):
        return None
    try:
        tier = int(rec.get("tier") or 0)
    except Exception:
        tier = 0
    tdef = BADGE_TIERS.get(tier)
    if not tdef:
        return None
    return {
        "tier": tier,
        "code": tdef["code"],
        "label": str(rec.get("label") or tdef["name"]),
        "shortLabel": tdef["shortLabel"],
        "desc": str(rec.get("desc") or tdef["desc"]),
        "color": tdef["color"],
        "bg": tdef["bg"],
        "icon": tdef["icon"],
        "verified": True,
    }


def set_user_badge(storage_dir, author_id, tier, label="", desc=""):
    aid = _normalize_author_id(author_id)
    try:
        t = int(tier)
    except Exception:
        return None
    if not aid or t not in BADGE_TIERS:
        return None
    p = _badges_path(storage_dir)
    data = _read_json(p, {"users": {}})
    users = data.setdefault("users", {})
    users[aid] = {
        "tier": t,
        "label": str(label or BADGE_TIERS[t]["name"])[:20],
        "desc": str(desc or BADGE_TIERS[t]["desc"])[:80],
        "updatedAt": int(time.time()),
    }
    _write_json(p, data)
    return get_badge_info(storage_dir, aid)


def _mask_email(email):
    em = str(email or "").strip()
    if "@" not in em:
        return "***"
    local, domain = em.split("@", 1)
    if len(local) <= 2:
        ml = local[:1] + "***"
    elif len(local) <= 4:
        ml = local[:1] + "***" + local[-1:]
    else:
        ml = local[:2] + "***" + local[-2:]
    return f"{ml}@{domain}"


def _public_profile_view(rec):
    prof = (rec or {}).get("profile") or {}
    nick = str(prof.get("nickname") or "").strip()
    wp = prof.get("webPrefs") if isinstance(prof.get("webPrefs"), dict) else {}
    xp_val = int((rec or {}).get("xp") or 0)
    created_ts = int((rec or {}).get("createdAt") or 0)
    joined_days, joined_date = compute_joined_days(created_ts)
    return {
        "nickname": nick or str((rec or {}).get("alias") or "XTC 手表"),
        "hasCustomNickname": bool(nick),
        "avatarUrl": str(prof.get("avatarUrl") or ""),
        "headframeId": str(prof.get("headframeId") or ""),
        "headframeUrl": str(prof.get("headframeUrl") or ""),
        "headframeName": str(prof.get("headframeName") or ""),
        "headframeSource": str(prof.get("headframeSource") or "official"),
        "headframeMode": str(prof.get("headframeMode") or ("off" if prof.get("headframeSource") == "off" else ("manual" if prof.get("headframeId") else "official"))),
        "officialHeadframeUrl": str(prof.get("officialHeadframeUrl") or ""),
        "bio": str(prof.get("bio") or ""),
        "coverUrl": str(prof.get("coverUrl") or ""),
        "coverPreset": str(prof.get("coverPreset") or "sunset"),
        "webBgMode": str(prof.get("webBgMode") or "none"),
        "webBgValue": str(prof.get("webBgValue") or ""),
        "webBgDim": int(prof.get("webBgDim") if prof.get("webBgDim") is not None else 25),
        "webGlassBlur": int(prof.get("webGlassBlur") if prof.get("webGlassBlur") is not None else 12),
        "webCardOpacity": int(prof.get("webCardOpacity") if prof.get("webCardOpacity") is not None else 92),
        "showFollowingPublic": bool(prof.get("showFollowingPublic", False)),
        "showFollowersPublic": bool(prof.get("showFollowersPublic", True)),
        "webPrefs": {
            "defaultSort": str(wp.get("defaultSort") or "default"),
            "pageSize": int(wp.get("pageSize") or 20),
            "compactCards": bool(wp.get("compactCards", False)),
            "reduceMotion": bool(wp.get("reduceMotion", False)),
            "showCompatBadges": bool(wp.get("showCompatBadges", True)),
        },
        "qqEmail": str(prof.get("qqEmail") or ""),
        "emailVerified": bool(prof.get("emailVerified")),
        "totpEnabled": bool(prof.get("totpEnabled")),
        "hasPassword": bool((rec or {}).get("passwordHash")),
        "accountName": str((rec or {}).get("accountName") or ""),
        "updatedAt": int(prof.get("updatedAt") or 0),
        "level": compute_level_info(xp_val),
        "joinedDays": joined_days,
        "joinedDate": joined_date,
    }


def public_watch_view(rec, storage_dir=None):
    if not rec:
        return None
    tok = rec["token"]
    out = {
        "token": tok,
        "bindCode": f"{tok[:4]}-{tok[4:]}" if len(tok) == 8 else tok,
        "alias": rec.get("alias") or "XTC 手表",
        "model": rec.get("model") or "W317",
        "firmware": rec.get("firmware") or "",
        "createdAt": int(rec.get("createdAt") or 0),
        "lastSeenAt": int(rec.get("lastSeenAt") or 0),
        "inboxCount": len(rec.get("inbox") or []),
        "profile": _public_profile_view(rec),
    }
    if storage_dir:
        out["publicId"] = public_id_for_token(storage_dir, tok)
        out["badge"] = get_badge_info(storage_dir, tok)
    return out


def _gen_unique_token(existing_map):
    while True:
        tok = "".join(secrets.choice(TOKEN_ALPHABET) for _ in range(8))
        if tok not in existing_map:
            return tok


def register_watch(storage_dir, watch_id, model="", firmware=""):
    path = _watches_path(storage_dir)
    data = _read_json(path, {"watches": {}})
    watches = data.get("watches") or {}
    wid = str(watch_id or "").strip()[:64]
    if not wid:
        wid = "DEV_" + secrets.token_hex(6)
    mdl = str(model or "W317").strip()[:32]
    fw = str(firmware or "").strip()[:32]
    now = int(time.time())

    for tok, rec in watches.items():
        if rec.get("watchId") == wid:
            if mdl:
                rec["model"] = mdl
            if fw:
                rec["firmware"] = fw
            rec["lastSeenAt"] = now
            _write_json(path, {"watches": watches})
            return public_watch_view(rec)

    tok = _gen_unique_token(watches)
    rec = {
        "token": tok,
        "watchId": wid,
        "alias": f"{mdl or 'XTC'} 手表",
        "model": mdl or "W317",
        "firmware": fw,
        "createdAt": now,
        "lastSeenAt": now,
        "inbox": [],
    }
    watches[tok] = rec
    _write_json(path, {"watches": watches})
    return public_watch_view(rec)


def get_watch_by_token(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return None
    data = _read_json(_watches_path(storage_dir), {"watches": {}})
    rec = (data.get("watches") or {}).get(tok)
    return public_watch_view(rec)


def verify_watch_device(storage_dir, token, device_id):
    """Verify raw X-Watch-Device against the unmasked watchId/deviceId in watches.json."""
    tok = normalize_token(token)
    dev = str(device_id or "").strip()
    if not tok or not dev:
        return False
    data = _read_json(_watches_path(storage_dir), {"watches": {}})
    rec = (data.get("watches") or {}).get(tok)
    if not rec:
        return False
    stored = str(rec.get("watchId") or rec.get("deviceId") or "").strip()
    return bool(stored and dev == stored)


def rename_watch(storage_dir, token, alias):
    tok = normalize_token(token)
    clean_alias = str(alias or "").strip()[:24]
    if not tok or not clean_alias:
        return None
    path = _watches_path(storage_dir)
    data = _read_json(path, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    rec["alias"] = clean_alias
    rec["lastSeenAt"] = int(time.time())
    _write_json(path, {"watches": watches})
    return public_watch_view(rec)


def rotate_watch_token(storage_dir, old_token):
    old_tok = normalize_token(old_token)
    if not old_tok:
        return None
    wpath = _watches_path(storage_dir)
    wdata = _read_json(wpath, {"watches": {}})
    watches = wdata.get("watches") or {}
    rec = watches.pop(old_tok, None)
    if not rec:
        return None
    new_tok = _gen_unique_token(watches)
    rec["token"] = new_tok
    rec["lastSeenAt"] = int(time.time())
    watches[new_tok] = rec
    _write_json(wpath, {"watches": watches})

    # Migrate ownership & target references in community_index.json
    cpath = _community_path(storage_dir)
    cdata = _read_json(cpath, {"nextResKey": 970001, "items": []})
    changed = False
    for it in cdata.get("items") or []:
        if it.get("ownerToken") == old_tok:
            it["ownerToken"] = new_tok
            changed = True
        tgts = it.get("targetTokens")
        if isinstance(tgts, list) and old_tok in tgts:
            it["targetTokens"] = [new_tok if t == old_tok else t for t in tgts]
            changed = True
    if changed:
        _write_json(cpath, cdata)

    return public_watch_view(rec)


def push_item_to_watches(storage_dir, item_id, target_tokens):
    path = _watches_path(storage_dir)
    data = _read_json(path, {"watches": {}})
    watches = data.get("watches") or {}
    results = []
    now = int(time.time())
    changed = False
    for raw_t in target_tokens or []:
        tok = normalize_token(raw_t)
        rec = watches.get(tok)
        if not rec:
            results.append({"token": raw_t, "ok": False, "error": "invalid token"})
            continue
        inbox = [x for x in (rec.get("inbox") or []) if x != item_id]
        inbox.insert(0, item_id)
        rec["inbox"] = inbox[:120]
        rec["lastSeenAt"] = now
        changed = True
        results.append({"token": tok, "alias": rec.get("alias") or tok, "ok": True})
    if changed:
        _write_json(path, {"watches": watches})
    return results


def remove_from_inbox(storage_dir, token, item_id):
    tok = normalize_token(token)
    if not tok:
        return False
    path = _watches_path(storage_dir)
    data = _read_json(path, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return False
    before = len(rec.get("inbox") or [])
    rec["inbox"] = [x for x in (rec.get("inbox") or []) if x != item_id]
    if len(rec["inbox"]) != before:
        _write_json(path, {"watches": watches})
        return True
    return False


def get_watch_inbox(storage_dir, token, page, page_size, item_lookup):
    tok = normalize_token(token)
    if not tok:
        return None, 0, []
    path = _watches_path(storage_dir)
    data = _read_json(path, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None, 0, []
    inbox_ids = rec.get("inbox") or []
    resolved = []
    valid_ids = []
    for iid in inbox_ids:
        it = item_lookup.get(iid)
        if it:
            resolved.append(it)
            valid_ids.append(iid)
    if len(valid_ids) != len(inbox_ids):
        rec["inbox"] = valid_ids
        _write_json(path, {"watches": watches})
    total = len(resolved)
    start = (page - 1) * page_size
    return public_watch_view(rec), total, resolved[start:start + page_size]


def load_community_state(storage_dir):
    data = _read_json(_community_path(storage_dir), {"nextResKey": 970001, "items": []})
    items = [x for x in (data.get("items") or []) if str(x.get("resKey", "")).isdigit()]
    nxt = int(data.get("nextResKey") or 970001)
    max_rk = max([int(x["resKey"]) for x in items], default=970000)
    nxt = max(nxt, max_rk + 1, 970001)
    return items, nxt


def load_community_items(storage_dir):
    return load_community_state(storage_dir)[0]


def save_community_items(storage_dir, items):
    _, nxt = load_community_state(storage_dir)
    _write_json(_community_path(storage_dir), {"nextResKey": nxt, "items": list(items)[:600]})


def load_public_community_items(storage_dir):
    return [x for x in load_community_items(storage_dir) if x.get("visibility", "public") == "public"]


def next_community_res_key(storage_dir):
    items, nxt = load_community_state(storage_dir)
    return str(nxt), items


def add_community_item(storage_dir, item):
    items, nxt = load_community_state(storage_dir)
    rk = int(item["resKey"])
    items.insert(0, item)
    _write_json(_community_path(storage_dir), {
        "nextResKey": max(nxt, rk + 1),
        "items": items[:400],
    })
    return item


def delete_community_item(storage_dir, item_id, requester_token, admin_ok=False):
    tok = normalize_token(requester_token)
    cpath = _community_path(storage_dir)
    cdata = _read_json(cpath, {"nextResKey": 970001, "items": []})
    items = cdata.get("items") or []
    target = None
    for x in items:
        if x.get("id") == item_id or str(x.get("resKey")) == item_id:
            target = x
            break
    if not target:
        return False, "not_found", None
    if not admin_ok and (not tok or target.get("ownerToken") != tok):
        return False, "forbidden", None

    cdata["items"] = [x for x in items if x.get("id") != target["id"]]
    _write_json(cpath, cdata)

    # Clean up from all watch inboxes & favorites
    scrub_item_references(storage_dir, target["id"])

    # Clean up stored files
    rk = str(target["resKey"])
    for p in (
        os.path.join(storage_dir, "z", "comm", f"{rk}.zip"),
        os.path.join(storage_dir, "p", "comm", f"{rk}.png"),
        os.path.join(storage_dir, "img", str(target.get("category") or "comm"), f"{rk}.jpg"),
        os.path.join(storage_dir, "img", "wallpaper", f"{rk}.jpg"),
    ):
        try:
            if os.path.isfile(p):
                os.remove(p)
        except Exception:
            pass

    return True, "deleted", target


def scrub_item_references(storage_dir, item_id):
    if not item_id:
        return
    with _STORE_LOCK:
        wpath = _watches_path(storage_dir)
        wdata = _read_json(wpath, {"watches": {}})
        watches = wdata.get("watches") or {}
        w_changed = False
        for rec in watches.values():
            ib = rec.get("inbox") or []
            if item_id in ib:
                rec["inbox"] = [i for i in ib if i != item_id]
                w_changed = True
            fv = rec.get("favorites") or []
            if item_id in fv:
                rec["favorites"] = [i for i in fv if i != item_id]
                w_changed = True
        if w_changed:
            _write_json(wpath, {"watches": watches})


# ---------- Downloads, Likes, Favorites & Push History ----------

def _traffic_path(storage_dir):
    return os.path.join(storage_dir, "traffic_daily.json")


def _normalize_stats_data(data):
    """Unify legacy split keys (`items` and `stats`) in stats.json into `items` without losing any ratings/urges."""
    if not isinstance(data, dict):
        return {"items": {}}, True
    items = data.get("items")
    if not isinstance(items, dict):
        items = {}
        data["items"] = items
    legacy = data.get("stats")
    changed = False
    if isinstance(legacy, dict) and legacy:
        for iid, srec in legacy.items():
            if not isinstance(srec, dict):
                continue
            cur = items.get(iid)
            if not isinstance(cur, dict):
                cur = {"downloads": 0, "likes": 0, "likedBy": []}
                items[iid] = cur
            cur["downloads"] = max(int(cur.get("downloads") or 0), int(srec.get("downloads") or 0))
            lb = list(cur.get("likedBy") or [])
            for lt in (srec.get("likedBy") or []):
                if lt not in lb:
                    lb.append(lt)
            cur["likedBy"] = lb[-500:]
            cur["likes"] = max(int(cur.get("likes") or 0), int(srec.get("likes") or 0), len(cur["likedBy"]))
            # Merge ratings dict
            if isinstance(srec.get("ratings"), dict):
                rm = cur.setdefault("ratings", {})
                if not isinstance(rm, dict):
                    rm = {}
                    cur["ratings"] = rm
                for rk, rv in srec["ratings"].items():
                    if rk not in rm:
                        rm[rk] = rv
            # Merge urgeBy dict & urgeCount
            if isinstance(srec.get("urgeBy"), dict):
                um = cur.setdefault("urgeBy", {})
                if not isinstance(um, dict):
                    um = {}
                    cur["urgeBy"] = um
                for uk, uv in srec["urgeBy"].items():
                    um[uk] = max(int(um.get(uk) or 0), int(uv or 0))
            cur["urgeCount"] = max(
                int(cur.get("urgeCount") or 0),
                int(srec.get("urgeCount") or 0),
                len(cur.get("urgeBy") or {}) if isinstance(cur.get("urgeBy"), dict) else 0,
            )
            if int(srec.get("views") or 0) > int(cur.get("views") or 0):
                cur["views"] = int(srec.get("views") or 0)
        data.pop("stats", None)
        changed = True
    return data, changed


def get_all_stats(storage_dir):
    p = _stats_path(storage_dir)
    with _STORE_LOCK:
        raw = _read_json(p, {"items": {}})
        data, changed = _normalize_stats_data(raw)
        if changed:
            _write_json(p, data)
        return dict(data.get("items") or {})


WORK_MILESTONES = (50, 100, 300, 500, 1000, 5000)


def check_and_notify_work_milestone(storage_dir, item_id, metric, current_val, owner_token="", item_name=""):
    own_tok = normalize_token(owner_token)
    if not item_id or not own_tok or own_tok in ("OFFICIAL", "SAFETY_BOT"):
        return 0
    val = int(current_val or 0)
    if val < WORK_MILESTONES[0]:
        return 0
    metric_key = "favorites" if metric == "favorites" else "downloads"
    hit = 0
    p = _stats_path(storage_dir)
    with _STORE_LOCK:
        data, _ = _normalize_stats_data(_read_json(p, {"items": {}}))
        items = data.setdefault("items", {})
        rec = items.setdefault(str(item_id), {"downloads": 0, "likes": 0, "likedBy": []})
        ms_map = rec.setdefault("notifiedMilestones", {})
        prev_m = int(ms_map.get(metric_key) or 0)
        for m in WORK_MILESTONES:
            if val >= m and m > prev_m:
                hit = m
        if hit:
            ms_map[metric_key] = hit
            _write_json(p, data)
    if hit:
        lbl = "收藏" if metric_key == "favorites" else "下载"
        push_notification(
            storage_dir,
            own_tok,
            "work_milestone",
            actor_tok="OFFICIAL",
            item_id=str(item_id),
            item_name=str(item_name or item_id),
            snippet=f"恭喜！您的作品「{item_name or item_id}」累计{lbl}已突破 {hit} 次，感谢您为社区带来的精彩创作！",
        )
    return hit


def count_item_favorites(storage_dir, item_id):
    if not item_id:
        return 0
    watches = load_watches_map(storage_dir)
    cnt = 0
    for w in watches.values():
        if isinstance(w, dict) and item_id in (w.get("favorites") or []):
            cnt += 1
    return cnt


def record_download(storage_dir, item_id, count=1, owner_token="", item_name=""):
    if not item_id:
        return 0
    p = _stats_path(storage_dir)
    with _STORE_LOCK:
        data, _ = _normalize_stats_data(_read_json(p, {"items": {}}))
        items = data.setdefault("items", {})
        rec = items.setdefault(str(item_id), {"downloads": 0, "likes": 0, "likedBy": []})
        rec["downloads"] = int(rec.get("downloads") or 0) + max(1, int(count))
        new_dl = rec["downloads"]
        _write_json(p, data)
    if owner_token:
        try:
            check_and_notify_work_milestone(storage_dir, item_id, "downloads", new_dl, owner_token=owner_token, item_name=item_name)
        except Exception:
            pass
    return new_dl


def toggle_like(storage_dir, item_id, token):
    tok = normalize_token(token)
    if not item_id or not tok:
        return None
    p = _stats_path(storage_dir)
    with _STORE_LOCK:
        data, _ = _normalize_stats_data(_read_json(p, {"items": {}}))
        items = data.setdefault("items", {})
        rec = items.setdefault(str(item_id), {"downloads": 0, "likes": 0, "likedBy": []})
        liked_by = list(rec.get("likedBy") or [])
        if tok in liked_by:
            liked_by.remove(tok)
            liked = False
        else:
            liked_by.append(tok)
            liked = True
        rec["likedBy"] = liked_by[-500:]
        rec["likes"] = len(rec["likedBy"])
        _write_json(p, data)
        hscore = compute_hot_score(rec)
    return {
        "itemId": item_id,
        "liked": liked,
        "likes": rec["likes"],
        "downloads": int(rec.get("downloads") or 0),
        "hotScore": hscore,
    }


def get_favorites(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return None
    watches = _read_json(_watches_path(storage_dir), {"watches": {}}).get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    return list(rec.get("favorites") or [])


def set_favorite(storage_dir, token, item_id, active=True):
    tok = normalize_token(token)
    if not tok or not item_id:
        return None
    p = _watches_path(storage_dir)
    data = _read_json(p, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    favs = [x for x in (rec.get("favorites") or []) if x != item_id]
    if active:
        favs.insert(0, item_id)
    rec["favorites"] = favs[:200]
    _write_json(p, {"watches": watches})
    return {"itemId": item_id, "favorited": bool(active), "favorites": rec["favorites"]}


def append_push_history(storage_dir, actor_token, entries):
    """Record push actions on actor watch and target watches."""
    with _STORE_LOCK:
        tok = normalize_token(actor_token)
        p = _watches_path(storage_dir)
        data = _read_json(p, {"watches": {}})
        watches = data.get("watches") or {}
        now = int(time.time())
        changed = False
        for e in entries or []:
            tgts = [normalize_token(t) for t in (e.get("targetTokens") or []) if normalize_token(t) in watches]
            holders = []
            if tok and tok in watches:
                holders.append((tok, False))
            for tt in tgts:
                if tt != tok:
                    holders.append((tt, True))
            for ht, is_inc in holders:
                rec = watches.get(ht)
                if not rec:
                    continue
                hist = list(rec.get("pushHistory") or [])
                hist.insert(0, {
                    "ts": now,
                    "itemId": str(e.get("itemId") or ""),
                    "itemName": str(e.get("itemName") or ""),
                    "category": str(e.get("category") or ""),
                    "targetTokens": [normalize_token(t) for t in (e.get("targetTokens") or []) if normalize_token(t)],
                    "incoming": bool(is_inc),
                })
                rec["pushHistory"] = hist[:60]
                changed = True
        if changed:
            _write_json(p, {"watches": watches})


def get_push_history(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return None
    watches = _read_json(_watches_path(storage_dir), {"watches": {}}).get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    return list(rec.get("pushHistory") or [])


# ---------- Personal Center: Profile, QQ SMTP Verification & 2FA TOTP ----------

def load_watches_map(storage_dir):
    return (_read_json(_watches_path(storage_dir), {"watches": {}}).get("watches")) or {}


def get_profile(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return None
    watches = load_watches_map(storage_dir)
    rec = watches.get(tok)
    if not rec:
        return None
    return _public_profile_view(rec)


_RESERVED_NICK_KEYS = ("tovi工作室", "tovi安全助手", "tovi官方", "官方客服")


def _nick_key(s):
    return re.sub(r"[\s\u3000_\-·.]+", "", str(s or "")).lower()


def nickname_taken(storage_dir, token, nickname):
    """昨称是否已被他人占用(忽略大小写/空格/符号)；仅统计已自定义昵称的账号，不含注册时的默认机型名。"""
    key = _nick_key(nickname)
    if not key:
        return False
    if key in _RESERVED_NICK_KEYS:
        return True
    tok = normalize_token(token)
    data = _read_json(_watches_path(storage_dir), {"watches": {}})
    for t, rec in (data.get("watches") or {}).items():
        if t == tok:
            continue
        n = ((rec or {}).get("profile") or {}).get("nickname")
        if n and _nick_key(n) == key:
            return True
    return False


def update_profile(
    storage_dir,
    token,
    nickname=None,
    avatar_url=None,
    bio=None,
    cover_url=None,
    cover_preset=None,
    web_bg_mode=None,
    web_bg_value=None,
    web_bg_dim=None,
    web_glass_blur=None,
    web_card_opacity=None,
    web_prefs=None,
    show_following_public=None,
    show_followers_public=None,
    headframe_id=None,
    headframe_url=None,
    headframe_name=None,
    headframe_source=None,
    headframe_mode=None,
    official_headframe_url=None,
):
    tok = normalize_token(token)
    if not tok:
        return None
    p = _watches_path(storage_dir)
    data = _read_json(p, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    prof = dict(rec.get("profile") or {})
    if nickname is not None:
        clean_nick = re.sub(r"[\r\n\t]+", " ", normalize_watch_emojis(nickname)).strip()[:20]
        prof["nickname"] = clean_nick
        if clean_nick:
            rec["alias"] = clean_nick
    if avatar_url is not None:
        prof["avatarUrl"] = str(avatar_url or "").strip()[:300]
    if bio is not None:
        prof["bio"] = re.sub(r"[\r\n\t]+", " ", normalize_watch_emojis(bio)).strip()[:80]
    if cover_url is not None:
        prof["coverUrl"] = str(cover_url or "").strip()[:300]
    if cover_preset is not None:
        cp = str(cover_preset or "sunset").strip()[:32]
        if cp:
            prof["coverPreset"] = cp
    if web_bg_mode is not None:
        wm = str(web_bg_mode or "none").strip().lower()[:16]
        if wm in ("none", "preset", "color", "image"):
            prof["webBgMode"] = wm
    if web_bg_value is not None:
        prof["webBgValue"] = str(web_bg_value or "").strip()[:320]
    if web_bg_dim is not None:
        try:
            prof["webBgDim"] = max(0, min(75, int(web_bg_dim)))
        except Exception:
            pass
    if web_glass_blur is not None:
        try:
            prof["webGlassBlur"] = max(0, min(28, int(web_glass_blur)))
        except Exception:
            pass
    if web_card_opacity is not None:
        try:
            prof["webCardOpacity"] = max(55, min(100, int(web_card_opacity)))
        except Exception:
            pass
    if show_following_public is not None:
        prof["showFollowingPublic"] = bool(show_following_public)
    if show_followers_public is not None:
        prof["showFollowersPublic"] = bool(show_followers_public)
    if headframe_id is not None:
        prof["headframeId"] = str(headframe_id or "").strip()[:64]
    if headframe_url is not None:
        prof["headframeUrl"] = str(headframe_url or "").strip()[:300]
    if headframe_name is not None:
        prof["headframeName"] = str(headframe_name or "").strip()[:48]
    if headframe_source is not None:
        prof["headframeSource"] = str(headframe_source or "").strip()[:24]
    if headframe_mode is not None:
        hm = str(headframe_mode or "official").strip().lower()
        if hm in ("official", "manual", "off"):
            prof["headframeMode"] = hm
    if official_headframe_url is not None:
        prof["officialHeadframeUrl"] = str(official_headframe_url or "").strip()[:300]
    if isinstance(web_prefs, dict):
        cur_wp = dict(prof.get("webPrefs") or {})
        if "defaultSort" in web_prefs and str(web_prefs["defaultSort"]) in ("default", "hot", "newest", "size_asc", "size_desc", "name"):
            cur_wp["defaultSort"] = str(web_prefs["defaultSort"])
        if "pageSize" in web_prefs:
            try:
                cur_wp["pageSize"] = max(10, min(40, int(web_prefs["pageSize"])))
            except Exception:
                pass
        for bkey in ("compactCards", "reduceMotion", "showCompatBadges"):
            if bkey in web_prefs:
                cur_wp[bkey] = bool(web_prefs[bkey])
        prof["webPrefs"] = cur_wp
    prof["updatedAt"] = int(time.time())
    rec["profile"] = prof
    rec["lastSeenAt"] = int(time.time())
    _write_json(p, {"watches": watches})
    return _public_profile_view(rec)


def set_email_verified(storage_dir, token, email):
    tok = normalize_token(token)
    if not tok:
        return None
    p = _watches_path(storage_dir)
    data = _read_json(p, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    prof = dict(rec.get("profile") or {})
    prof["qqEmail"] = str(email or "").strip().lower()[:64]
    prof["emailVerified"] = True
    prof["updatedAt"] = int(time.time())
    rec["profile"] = prof
    _write_json(p, {"watches": watches})
    return _public_profile_view(rec)


def generate_totp_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def totp_code(secret, for_time=None):
    key = base64.b32decode(str(secret).upper() + "=" * ((8 - len(str(secret)) % 8) % 8))
    counter = int((for_time if for_time is not None else time.time()) // 30)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    off = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[off:off + 4])[0] & 0x7FFFFFFF
    return f"{code_int % 1000000:06d}"


def verify_totp(secret, code, window=1):
    clean = re.sub(r"\s+", "", str(code or ""))
    if not secret or not re.match(r"^\d{6}$", clean):
        return False
    now = int(time.time())
    for step in range(-window, window + 1):
        if hmac.compare_digest(totp_code(secret, now + step * 30), clean):
            return True
    return False


def totp_uri(secret, label, issuer="ToviThemeStore"):
    from urllib.parse import quote
    lbl = quote(f"{issuer}:{label}")
    iss = quote(issuer)
    return f"otpauth://totp/{lbl}?secret={secret}&issuer={iss}&algorithm=SHA1&digits=6&period=30"


def setup_pending_totp(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return None
    p = _watches_path(storage_dir)
    data = _read_json(p, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return None
    prof = dict(rec.get("profile") or {})
    sec = generate_totp_secret()
    prof["totpPendingSecret"] = sec
    rec["profile"] = prof
    _write_json(p, {"watches": watches})
    lbl = prof.get("qqEmail") or prof.get("nickname") or tok
    return {"secret": sec, "otpauthUrl": totp_uri(sec, lbl)}


def verify_and_enable_totp(storage_dir, token, code):
    tok = normalize_token(token)
    if not tok:
        return False, "invalid token", None
    p = _watches_path(storage_dir)
    data = _read_json(p, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return False, "invalid token", None
    prof = dict(rec.get("profile") or {})
    pending = prof.get("totpPendingSecret") or ""
    if not pending:
        return False, "请先点击生成 2FA 密钥", None
    if not verify_totp(pending, code, window=1):
        return False, "6 位动态验证码不正确，请核对手机时间后重试", None
    prof["totpSecret"] = pending
    prof["totpPendingSecret"] = ""
    prof["totpEnabled"] = True
    prof["updatedAt"] = int(time.time())
    rec["profile"] = prof
    _write_json(p, {"watches": watches})
    return True, "2FA 双重验证已开启", _public_profile_view(rec)


def disable_totp(storage_dir, token, code):
    tok = normalize_token(token)
    if not tok:
        return False, "invalid token", None
    p = _watches_path(storage_dir)
    data = _read_json(p, {"watches": {}})
    watches = data.get("watches") or {}
    rec = watches.get(tok)
    if not rec:
        return False, "invalid token", None
    prof = dict(rec.get("profile") or {})
    sec = prof.get("totpSecret") or ""
    if not prof.get("totpEnabled") or not sec:
        return False, "当前未开启 2FA", None
    if not verify_totp(sec, code, window=1):
        return False, "验证码错误，无法关闭 2FA", None
    prof["totpEnabled"] = False
    prof["totpSecret"] = ""
    prof["updatedAt"] = int(time.time())
    rec["profile"] = prof
    _write_json(p, {"watches": watches})
    return True, "已关闭 2FA", _public_profile_view(rec)


def create_email_code(storage_dir, token, email):
    tok = normalize_token(token)
    em = str(email or "").strip().lower()
    if not tok or not re.match(r"^[A-Za-z0-9._+-]+@qq\.com$", em):
        return False, "请输入有效的 QQ 邮箱（以 @qq.com 结尾）", ""
    p = _email_codes_path(storage_dir)
    data = _read_json(p, {"codes": {}})
    codes = data.get("codes") or {}
    now = int(time.time())
    prev = codes.get(tok)
    if prev and (now - int(prev.get("sentAt") or 0)) < 60:
        wait_s = 60 - (now - int(prev.get("sentAt") or 0))
        return False, f"发送过于频繁，请 {wait_s} 秒后再试", ""
    otp = f"{secrets.randbelow(1000000):06d}"
    codes[tok] = {"email": em, "code": otp, "sentAt": now, "expiresAt": now + 600}
    # Prune expired
    codes = {k: v for k, v in codes.items() if int(v.get("expiresAt") or 0) > now}
    _write_json(p, {"codes": codes})
    return True, "ok", otp


def clear_email_code(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return
    p = _email_codes_path(storage_dir)
    data = _read_json(p, {"codes": {}})
    codes = dict(data.get("codes") or {})
    if tok in codes:
        codes.pop(tok, None)
        _write_json(p, {"codes": codes})


def verify_email_code(storage_dir, token, email, code):
    tok = normalize_token(token)
    em = str(email or "").strip().lower()
    clean_code = re.sub(r"\s+", "", str(code or ""))
    p = _email_codes_path(storage_dir)
    data = _read_json(p, {"codes": {}})
    codes = data.get("codes") or {}
    rec = codes.get(tok)
    now = int(time.time())
    if not rec or int(rec.get("expiresAt") or 0) < now:
        return False, "验证码已过期，请重新发送", None
    if rec.get("email") != em:
        return False, "邮箱地址与接收验证码的邮箱不一致", None
    if not hmac.compare_digest(str(rec.get("code") or ""), clean_code):
        return False, "邮箱验证码错误", None
    codes.pop(tok, None)
    _write_json(p, {"codes": codes})
    prof = set_email_verified(storage_dir, tok, em)
    return True, "QQ 邮箱验证成功", prof


def send_qq_smtp_code(to_email, code, purpose="邮箱绑定"):
    user = os.environ.get("SMTP_USER", "").strip()
    pwd = os.environ.get("SMTP_PASS", "").strip()
    if not user or not pwd:
        raise RuntimeError("服务端尚未配置 QQ 邮箱 SMTP 凭据")
    is_login = ("登录" in str(purpose))
    subj = "【Tovi主题商店】登录绑定安全验证码" if is_login else "【Tovi 个性主题商店】邮箱绑定验证码"
    action = "登录绑定 Tovi 个性主题商店账号" if is_login else "绑定 Tovi 个性主题商店个人中心 QQ 邮箱"
    msg = EmailMessage()
    msg["Subject"] = subj
    msg["From"] = f"Tovi主题商店 <{user}>"
    msg["To"] = to_email
    msg.set_content(
        f"您好！\n\n您正在{action}，验证码为：\n\n"
        f"    {code}\n\n"
        f"验证码 10 分钟内有效，请勿泄露给他人。如非本人操作请忽略本邮件。\n"
    )
    with smtplib.SMTP_SSL("smtp.qq.com", 465, timeout=15) as srv:
        srv.login(user, pwd)
        srv.send_message(msg)


# ---------- Web Sessions & Multi-Factor Login Challenges ----------

def get_watch_security_flags(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return False, "", False, ""
    watches = load_watches_map(storage_dir)
    rec = watches.get(tok)
    if not rec:
        return False, "", False, ""
    prof = dict(rec.get("profile") or {})
    qq_email = str(prof.get("qqEmail") or "").strip().lower()
    has_email = bool(prof.get("emailVerified") and qq_email)
    totp_sec = str(prof.get("totpSecret") or "").strip()
    has_totp = bool(prof.get("totpEnabled") and totp_sec)
    return has_email, qq_email, has_totp, totp_sec


def create_web_session(storage_dir, token, ttl_sec=30 * 86400):
    tok = normalize_token(token)
    if not tok:
        return ""
    p = _web_sessions_path(storage_dir)
    data = _read_json(p, {"sessions": {}})
    now = int(time.time())
    sessions = {
        k: v for k, v in (data.get("sessions") or {}).items()
        if isinstance(v, dict) and int(v.get("expiresAt") or 0) > now
    }
    sid = "ws_" + secrets.token_urlsafe(32)
    sessions[sid] = {
        "token": tok,
        "createdAt": now,
        "expiresAt": now + int(ttl_sec),
    }
    _write_json(p, {"sessions": sessions})
    return sid


def get_web_session(storage_dir, session_token):
    sid = str(session_token or "").strip()
    if not sid:
        return None
    p = _web_sessions_path(storage_dir)
    data = _read_json(p, {"sessions": {}})
    rec = (data.get("sessions") or {}).get(sid)
    if not isinstance(rec, dict):
        return None
    if int(rec.get("expiresAt") or 0) <= int(time.time()):
        return None
    tok = normalize_token(rec.get("token"))
    return {"token": tok, "activeToken": tok, "expiresAt": int(rec.get("expiresAt") or 0)}


def verify_web_session(storage_dir, token, session_token):
    tok = normalize_token(token)
    sid = str(session_token or "").strip()
    if not tok or not sid:
        return False
    p = _web_sessions_path(storage_dir)
    data = _read_json(p, {"sessions": {}})
    rec = (data.get("sessions") or {}).get(sid)
    if not isinstance(rec, dict):
        return False
    if normalize_token(rec.get("token")) != tok:
        return False
    return int(rec.get("expiresAt") or 0) > int(time.time())


def revoke_web_session(storage_dir, session_token):
    sid = str(session_token or "").strip()
    if not sid:
        return False
    p = _web_sessions_path(storage_dir)
    data = _read_json(p, {"sessions": {}})
    sessions = dict(data.get("sessions") or {})
    existed = sid in sessions
    sessions.pop(sid, None)
    now = int(time.time())
    sessions = {
        k: v for k, v in sessions.items()
        if isinstance(v, dict) and int(v.get("expiresAt") or 0) > now
    }
    _write_json(p, {"sessions": sessions})
    return existed


def count_active_watch_sessions(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return 0
    p = _web_sessions_path(storage_dir)
    data = _read_json(p, {"sessions": {}})
    sessions = data.get("sessions") or {}
    now = int(time.time())
    cnt = 0
    for v in sessions.values():
        if isinstance(v, dict) and normalize_token(v.get("token")) == tok and int(v.get("expiresAt") or 0) > now:
            cnt += 1
    return cnt


def revoke_all_watch_sessions(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return 0
    p = _web_sessions_path(storage_dir)
    data = _read_json(p, {"sessions": {}})
    sessions = dict(data.get("sessions") or {})
    now = int(time.time())
    kept = {}
    removed = 0
    for k, v in sessions.items():
        if not isinstance(v, dict) or int(v.get("expiresAt") or 0) <= now:
            continue
        if normalize_token(v.get("token")) == tok:
            removed += 1
        else:
            kept[k] = v
    _write_json(p, {"sessions": kept})
    return removed


def create_login_challenge(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return None
    has_email, qq_email, has_totp, _ = get_watch_security_flags(storage_dir, tok)
    if not (has_email or has_totp):
        return None
    p = _login_challenges_path(storage_dir)
    data = _read_json(p, {"challenges": {}})
    now = int(time.time())
    challenges = {
        k: v for k, v in (data.get("challenges") or {}).items()
        if isinstance(v, dict) and int(v.get("expiresAt") or 0) > now
    }
    cid = "lc_" + secrets.token_urlsafe(24)
    challenges[cid] = {
        "token": tok,
        "requireEmail": has_email,
        "email": qq_email if has_email else "",
        "emailCode": "",
        "emailSentAt": 0,
        "requireTotp": has_totp,
        "attempts": 0,
        "createdAt": now,
        "expiresAt": now + 600,
    }
    _write_json(p, {"challenges": challenges})
    return {
        "challengeId": cid,
        "token": tok,
        "requireEmail": has_email,
        "maskedEmail": _mask_email(qq_email) if has_email else "",
        "requireTotp": has_totp,
    }


def send_login_challenge_email(storage_dir, challenge_id):
    cid = str(challenge_id or "").strip()
    if not cid:
        return False, "无效的验证会话", "", ""
    p = _login_challenges_path(storage_dir)
    data = _read_json(p, {"challenges": {}})
    challenges = dict(data.get("challenges") or {})
    ch = challenges.get(cid)
    now = int(time.time())
    if not isinstance(ch, dict) or int(ch.get("expiresAt") or 0) <= now:
        challenges.pop(cid, None)
        _write_json(p, {"challenges": challenges})
        return False, "登录验证已过期，请重新输入绑定码", "", ""
    if not ch.get("requireEmail") or not ch.get("email"):
        return False, "当前账号未开启邮箱登录验证", "", ""
    prev_sent = int(ch.get("emailSentAt") or 0)
    if prev_sent and (now - prev_sent) < 60:
        return False, f"发送过于频繁，请 {60 - (now - prev_sent)} 秒后再试", "", ""
    otp = f"{secrets.randbelow(1000000):06d}"
    ch["emailCode"] = otp
    ch["emailSentAt"] = now
    challenges[cid] = ch
    _write_json(p, {"challenges": challenges})
    return True, "ok", str(ch["email"]), otp


def rollback_login_challenge_email(storage_dir, challenge_id):
    cid = str(challenge_id or "").strip()
    if not cid:
        return
    p = _login_challenges_path(storage_dir)
    data = _read_json(p, {"challenges": {}})
    challenges = dict(data.get("challenges") or {})
    ch = challenges.get(cid)
    if isinstance(ch, dict):
        ch["emailCode"] = ""
        ch["emailSentAt"] = 0
        challenges[cid] = ch
        _write_json(p, {"challenges": challenges})


def verify_login_challenge(storage_dir, challenge_id, email_code="", totp_code=""):
    cid = str(challenge_id or "").strip()
    if not cid:
        return False, "无效的验证会话", None, ""
    p = _login_challenges_path(storage_dir)
    data = _read_json(p, {"challenges": {}})
    challenges = dict(data.get("challenges") or {})
    ch = challenges.get(cid)
    now = int(time.time())
    if not isinstance(ch, dict) or int(ch.get("expiresAt") or 0) <= now:
        challenges.pop(cid, None)
        _write_json(p, {"challenges": challenges})
        return False, "登录验证已过期，请重新输入绑定码", None, ""

    tok = normalize_token(ch.get("token"))
    has_email, _, has_totp, totp_sec = get_watch_security_flags(storage_dir, tok)
    req_email = bool(ch.get("requireEmail") or has_email)
    req_totp = bool(ch.get("requireTotp") or has_totp)

    def _fail(msg):
        att = int(ch.get("attempts") or 0) + 1
        if att >= 5:
            challenges.pop(cid, None)
            _write_json(p, {"challenges": challenges})
            return False, "错误次数过多，验证会话已失效，请重新输入绑定码", None, ""
        ch["attempts"] = att
        challenges[cid] = ch
        _write_json(p, {"challenges": challenges})
        return False, f"{msg}（剩余 {5 - att} 次机会）", None, ""

    if req_email:
        expected_otp = str(ch.get("emailCode") or "")
        clean_otp = re.sub(r"\s+", "", str(email_code or ""))
        if not expected_otp:
            return _fail("请先点击发送 QQ 邮箱登录验证码")
        if not clean_otp or not hmac.compare_digest(expected_otp, clean_otp):
            return _fail("QQ 邮箱登录验证码错误")

    if req_totp:
        clean_totp = re.sub(r"\s+", "", str(totp_code or ""))
        if not totp_sec or not clean_totp or not verify_totp(totp_sec, clean_totp, window=1):
            return _fail("2FA 动态口令错误，请核对手机验证器")

    challenges.pop(cid, None)
    _write_json(p, {"challenges": challenges})
    w = get_watch_by_token(storage_dir, tok)
    if not w:
        return False, "手表令牌不存在", None, ""
    sid = create_web_session(storage_dir, tok)
    return True, "验证通过", w, sid


# ---------- Resource Comments (AES-256-GCM Encrypted At Rest) ----------

_COMMENTS_CACHE = {}  # storage_dir -> (mtime_ns, size, decrypted_by_item)


def get_comments_map(storage_dir):
    p = _comments_path(storage_dir)
    try:
        st = os.stat(p)
        sig = (st.st_mtime_ns, st.st_size)
    except OSError:
        return {}
    cached = _COMMENTS_CACHE.get(storage_dir)
    if cached and cached[0] == sig[0] and cached[1] == sig[1]:
        return cached[2]
    raw_by_item = _read_json(p, {"byItem": {}}).get("byItem") or {}
    out = {}
    for iid, arr in raw_by_item.items():
        if not isinstance(arr, list):
            continue
        dec_arr = []
        for c in arr:
            if not isinstance(c, dict):
                continue
            c2 = dict(c)
            if c2.get("text"):
                c2["text"] = data_crypto.decrypt_text(storage_dir, str(c2["text"]), aad="comment_text")
            dec_arr.append(c2)
        out[iid] = dec_arr
    _COMMENTS_CACHE[storage_dir] = (sig[0], sig[1], out)
    return out


def migrate_comments_encryption(storage_dir):
    """Encrypt all legacy plaintext comment texts in storage/comments.json in place (idempotent)."""
    p = _comments_path(storage_dir)
    if not os.path.isfile(p):
        return 0
    upgraded = 0
    with _STORE_LOCK:
        data = _read_json(p, {"byItem": {}})
        by_item = data.get("byItem") or {}
        for iid, arr in by_item.items():
            if not isinstance(arr, list):
                continue
            for c in arr:
                if not isinstance(c, dict):
                    continue
                txt = str(c.get("text") or "")
                if txt and not data_crypto.is_encrypted(txt):
                    c["text"] = data_crypto.encrypt_text(storage_dir, txt, aad="comment_text")
                    upgraded += 1
        if upgraded > 0:
            _write_json(p, data)
            _COMMENTS_CACHE.pop(storage_dir, None)
    return upgraded


def get_comments(storage_dir, item_id, item_owner_tok=""):
    by_item = get_comments_map(storage_dir)
    watches = load_watches_map(storage_dir)
    owner_norm = normalize_token(item_owner_tok)
    raw = list(by_item.get(str(item_id), []))
    by_id = {str(c.get("id") or ""): c for c in raw if c.get("id")}

    def _resolve_root(cobj):
        explicit = str(cobj.get("rootId") or "").strip()
        if explicit and explicit in by_id:
            return explicit
        cur = str(cobj.get("replyToId") or "").strip()
        if not cur:
            return ""
        seen = set()
        last_valid = cur if cur in by_id else ""
        while cur and cur in by_id and cur not in seen:
            seen.add(cur)
            pobj = by_id[cur]
            last_valid = cur
            pr = str(pobj.get("rootId") or "").strip()
            if pr and pr in by_id:
                return pr
            cur = str(pobj.get("replyToId") or "").strip()
        return last_valid

    out = []
    for c in raw:
        tok = normalize_token(c.get("token"))
        w = watches.get(tok) if tok else None
        prof = _public_profile_view(w) if w else {}
        pub_tok = public_id_for_token(storage_dir, tok)
        r_raw_tok = normalize_token(c.get("replyToToken"))
        r_pub_tok = public_id_for_token(storage_dir, r_raw_tok) if r_raw_tok else ""
        r_auth_name = str(c.get("replyToAuthor") or "")
        if r_raw_tok and r_auth_name == r_raw_tok:
            r_auth_name = (_public_profile_view(watches[r_raw_tok]).get("nickname") if r_raw_tok in watches else "") or "表友"
        out.append({
            "id": str(c.get("id") or ""),
            "itemId": str(item_id),
            "author": prof.get("nickname") or (c.get("author") if c.get("author") != tok else "") or "Tovi 用户",
            "avatarUrl": prof.get("avatarUrl") or c.get("avatarUrl") or "",
            "headframeUrl": prof.get("headframeUrl") or "",
            "headframeName": prof.get("headframeName") or "",
            "authorToken": pub_tok,
            "authorBadge": get_badge_info(storage_dir, tok),
            "authorLevel": compute_level_info(int((w or {}).get("xp") or 0)),
            "isAuthor": bool(owner_norm and tok and tok == owner_norm),
            "rootId": _resolve_root(c),
            "replyToId": str(c.get("replyToId") or ""),
            "replyToAuthor": r_auth_name,
            "replyToToken": r_pub_tok,
            "text": normalize_watch_emojis(c.get("text") or ""),
            "images": [str(u) for u in (c.get("images") or []) if str(u or "").strip()][:3],
            "createdAt": int(c.get("createdAt") or 0),
            "createdAtText": datetime.fromtimestamp(int(c.get("createdAt") or 0), CN_TZ).strftime("%Y-%m-%d %H:%M"),
            "ownerToken": tok,
        })
    return out


def add_comment(
    storage_dir,
    item_id,
    token,
    text,
    reply_to_id="",
    reply_to_author="",
    reply_to_token="",
    item_owner_tok="",
    images=None,
):
    tok = normalize_token(token)
    clean_txt = re.sub(r"[\r\n\t]+", " ", normalize_watch_emojis(text)).strip()[:240]
    clean_imgs = [str(u).strip() for u in (images or []) if str(u or "").strip()][:3]
    if not tok or not item_id or (not clean_txt and not clean_imgs):
        return None
    p = _comments_path(storage_dir)
    with _STORE_LOCK:
        data = _read_json(p, {"byItem": {}})
        by_item = data.setdefault("byItem", {})
        arr = list(by_item.get(str(item_id), []))
        watches = load_watches_map(storage_dir)
        w = watches.get(tok)
        prof = _public_profile_view(w) if w else {"nickname": "Tovi 用户", "avatarUrl": ""}
        cid = "c_" + secrets.token_hex(5)
        now = int(time.time())
        r_tok = resolve_author_ref(storage_dir, reply_to_token)
        r_auth = re.sub(r"[\r\n\t]+", " ", str(reply_to_author or "")).strip()[:24]
        if r_tok and (not r_auth or r_auth == r_tok) and r_tok in watches:
            r_auth = _public_profile_view(watches[r_tok]).get("nickname") or "表友"
        owner_norm = normalize_token(item_owner_tok)
        is_auth = bool(owner_norm and tok == owner_norm)
        r_id_clean = str(reply_to_id or "")[:24]
        root_id = ""
        if r_id_clean:
            by_id = {str(c.get("id") or ""): c for c in arr if c.get("id")}
            cur = r_id_clean
            seen = set()
            while cur and cur in by_id and cur not in seen:
                seen.add(cur)
                pobj = by_id[cur]
                root_id = cur
                pr = str(pobj.get("rootId") or "").strip()
                if pr and pr in by_id:
                    root_id = pr
                    break
                cur = str(pobj.get("replyToId") or "").strip()
            if not root_id:
                root_id = r_id_clean
        entry = {
            "id": cid,
            "token": tok,
            "author": prof.get("nickname") or "Tovi 用户",
            "avatarUrl": prof.get("avatarUrl") or "",
            "rootId": root_id,
            "replyToId": r_id_clean,
            "replyToAuthor": r_auth,
            "replyToToken": r_tok,
            "text": data_crypto.encrypt_text(storage_dir, clean_txt, aad="comment_text") if clean_txt else "",
            "images": clean_imgs,
            "createdAt": now,
        }
        arr.insert(0, entry)
        by_item[str(item_id)] = arr[:120]
        _write_json(p, data)
        _COMMENTS_CACHE.pop(storage_dir, None)
    try:
        grant_xp(storage_dir, tok, 5, reason="comment", daily_cap=25, daily_key="comment")
    except Exception:
        pass
    pub_tok = public_id_for_token(storage_dir, tok)
    r_pub_tok = public_id_for_token(storage_dir, r_tok) if r_tok else ""
    w_after = load_watches_map(storage_dir).get(tok) or w or {}
    return {
        "id": cid,
        "itemId": str(item_id),
        "author": entry["author"],
        "avatarUrl": entry["avatarUrl"],
        "headframeUrl": prof.get("headframeUrl") or "",
        "headframeName": prof.get("headframeName") or "",
        "authorToken": pub_tok,
        "authorBadge": get_badge_info(storage_dir, tok),
        "authorLevel": compute_level_info(int(w_after.get("xp") or 0)),
        "isAuthor": is_auth,
        "rootId": root_id,
        "replyToId": entry["replyToId"],
        "replyToAuthor": r_auth,
        "replyToToken": r_pub_tok,
        "text": clean_txt,
        "images": clean_imgs,
        "createdAt": now,
        "createdAtText": datetime.fromtimestamp(now, CN_TZ).strftime("%Y-%m-%d %H:%M"),
        "canDelete": True,
    }


def _normalize_author_id(raw_tok):
    raw = str(raw_tok or "").strip().upper()
    if raw in ("OFFICIAL", "SAFETY_BOT") or raw.startswith("ADM_"):
        return raw
    return normalize_token(raw)


def _load_follows(storage_dir):
    return _read_json(_follows_path(storage_dir), {"following": {}, "followers": {}})


def toggle_follow(storage_dir, follower_tok, target_tok):
    ftok = normalize_token(follower_tok)
    ttok = _normalize_author_id(target_tok)
    if not ftok or not ttok or ftok == ttok:
        return None
    p = _follows_path(storage_dir)
    with _STORE_LOCK:
        data = _load_follows(storage_dir)
        following_map = data.setdefault("following", {})
        followers_map = data.setdefault("followers", {})
        f_list = list(following_map.get(ftok, []))
        t_list = list(followers_map.get(ttok, []))
        if ttok in f_list:
            f_list = [x for x in f_list if x != ttok]
            t_list = [x for x in t_list if x != ftok]
            now_following = False
        else:
            b_by_me, b_me = pm_store.get_block_relation(storage_dir, ftok, ttok)
            if b_by_me or b_me:
                return {"error": "双方存在黑名单限制，无法关注", "blocked": True}
            f_list.insert(0, ttok)
            if ftok not in t_list:
                t_list.insert(0, ftok)
            now_following = True
        following_map[ftok] = f_list[:300]
        followers_map[ttok] = t_list[:500]
        _write_json(p, data)
        is_followed_back = ftok in list(following_map.get(ttok, []))
        is_mutual = bool(now_following and is_followed_back)
        if is_mutual:
            try:
                pm_store.reset_non_mutual_counters(storage_dir, ftok, ttok)
            except Exception:
                pass
        return {
            "following": now_following,
            "isMutual": is_mutual,
            "followersCount": len(followers_map[ttok]),
            "followingCount": len(following_map[ftok]),
        }


def is_mutual_follow(storage_dir, tok_a, tok_b):
    a = normalize_token(tok_a)
    b = _normalize_author_id(tok_b)
    if not a or not b or a == b or b in ("OFFICIAL", "SAFETY_BOT"):
        return False
    data = _load_follows(storage_dir)
    fmap = data.get("following") or {}
    return (b in list(fmap.get(a, []))) and (a in list(fmap.get(b, [])))


def get_relation_state(storage_dir, viewer_tok, target_tok):
    a = normalize_token(viewer_tok)
    b = _normalize_author_id(target_tok)
    if not a or not b or a == b:
        return {"isFollowing": False, "isFollowedBy": False, "isMutual": False, "isBlockedByMe": False, "hasBlockedMe": False}
    data = _load_follows(storage_dir)
    fmap = data.get("following") or {}
    is_f = b in list(fmap.get(a, []))
    is_fb = a in list(fmap.get(b, []))
    b_me, b_by = pm_store.get_block_relation(storage_dir, a, b)
    return {
        "isFollowing": bool(is_f),
        "isFollowedBy": bool(is_fb),
        "isMutual": bool(is_f and is_fb and not b_me and not b_by),
        "isBlockedByMe": bool(b_me),
        "hasBlockedMe": bool(b_by),
    }


def unfollow_explicit(storage_dir, actor_tok, target_tok):
    a = normalize_token(actor_tok)
    b = _normalize_author_id(target_tok)
    if not a or not b or a == b:
        return None
    p = _follows_path(storage_dir)
    with _STORE_LOCK:
        data = _load_follows(storage_dir)
        fmap = data.setdefault("following", {})
        rmap = data.setdefault("followers", {})
        fmap[a] = [x for x in list(fmap.get(a, [])) if x != b]
        rmap[b] = [x for x in list(rmap.get(b, [])) if x != a]
        _write_json(p, data)
        return {
            "following": False,
            "isMutual": False,
            "followersCount": len(rmap[b]),
            "followingCount": len(fmap[a]),
        }


def unfollow_and_block(storage_dir, actor_tok, target_tok):
    """Atomically remove BOTH directions of follow and add target to actor's blacklist."""
    a = normalize_token(actor_tok)
    b = _normalize_author_id(target_tok)
    if not a or not b or a == b or b in ("OFFICIAL", "SAFETY_BOT"):
        return None
    p = _follows_path(storage_dir)
    with _STORE_LOCK:
        data = _load_follows(storage_dir)
        fmap = data.setdefault("following", {})
        rmap = data.setdefault("followers", {})
        fmap[a] = [x for x in list(fmap.get(a, [])) if x != b]
        rmap[b] = [x for x in list(rmap.get(b, [])) if x != a]
        fmap[b] = [x for x in list(fmap.get(b, [])) if x != a]
        rmap[a] = [x for x in list(rmap.get(a, [])) if x != b]
        _write_json(p, data)
    pm_store.add_block(storage_dir, a, b)
    return {
        "following": False,
        "isMutual": False,
        "isBlockedByMe": True,
        "followersCount": len(rmap.get(b, [])),
        "followingCount": len(fmap.get(a, [])),
    }


def is_following(storage_dir, follower_tok, target_tok):
    ftok = normalize_token(follower_tok)
    ttok = _normalize_author_id(target_tok)
    if not ftok or not ttok:
        return False
    data = _load_follows(storage_dir)
    return ttok in list((data.get("following") or {}).get(ftok, []))


def get_following_tokens(storage_dir, token):
    tok = _normalize_author_id(token)
    if not tok or tok in ("OFFICIAL", "SAFETY_BOT"):
        return []
    data = _load_follows(storage_dir)
    return list((data.get("following") or {}).get(tok, []))


def get_follower_tokens(storage_dir, token):
    tok = _normalize_author_id(token)
    if not tok:
        return []
    data = _load_follows(storage_dir)
    return list((data.get("followers") or {}).get(tok, []))


def get_follow_counts(storage_dir, token):
    tok = _normalize_author_id(token)
    if not tok:
        return {"followersCount": 0, "followingCount": 0}
    data = _load_follows(storage_dir)
    return {
        "followersCount": len((data.get("followers") or {}).get(tok, [])),
        "followingCount": 0 if tok in ("OFFICIAL", "SAFETY_BOT") else len((data.get("following") or {}).get(tok, [])),
    }


def resolve_user_cards(storage_dir, tokens, viewer_tok=""):
    watches = load_watches_map(storage_dir)
    vtok = normalize_token(viewer_tok)
    v_following = set(get_following_tokens(storage_dir, vtok)) if vtok else set()
    data = _load_follows(storage_dir)
    followers_map = data.get("followers") or {}
    out = []
    seen = set()
    for raw_t in (tokens or []):
        t = _normalize_author_id(raw_t)
        if not t or t in seen:
            continue
        seen.add(t)
        if t == "OFFICIAL":
            out.append({
                "token": "OFFICIAL",
                "nickname": "Tovi工作室",
                "avatarUrl": "/assets/logo_128.png",
                "bio": "Tovi 个性主题商店官方团队 · 精选原厂表盘/字体/DIY",
                "badge": get_badge_info(storage_dir, "OFFICIAL"),
                "followersCount": len(followers_map.get("OFFICIAL", [])),
                "isFollowing": "OFFICIAL" in v_following,
                "isSelf": False,
            })
            continue
        if t == "SAFETY_BOT":
            out.append({
                "token": "SAFETY_BOT",
                "nickname": "Tovi安全助手",
                "avatarUrl": "/assets/safety_bot_128.png",
                "bio": "Tovi 社区 AI 内容安全审查与违规通知官方助手",
                "badge": get_badge_info(storage_dir, "SAFETY_BOT"),
                "followersCount": len(followers_map.get("SAFETY_BOT", [])),
                "isFollowing": "SAFETY_BOT" in v_following,
                "isSelf": False,
            })
            continue
        w = watches.get(t)
        prof = _public_profile_view(w) if w else {"nickname": "Tovi 创作者", "avatarUrl": "", "bio": ""}
        pub_id = public_id_for_token(storage_dir, t)
        out.append({
            "token": pub_id,
            "nickname": prof.get("nickname") or "Tovi 创作者",
            "avatarUrl": prof.get("avatarUrl") or "",
            "headframeUrl": prof.get("headframeUrl") or "",
            "headframeName": prof.get("headframeName") or "",
            "bio": prof.get("bio") or "",
            "badge": get_badge_info(storage_dir, t),
            "followersCount": len(followers_map.get(t, [])),
            "isFollowing": t in v_following,
            "isSelf": bool(vtok and vtok == t),
        })
    return out


def push_notification(
    storage_dir,
    target_tok,
    ntype,
    actor_tok="",
    actor_name="",
    actor_avatar="",
    item_id="",
    item_name="",
    snippet="",
    body="",
    title="",
):
    ttok = normalize_token(target_tok)
    atok = _normalize_author_id(actor_tok)
    if not ttok or (atok and ttok == atok):
        return None
    p = _notifications_path(storage_dir)
    data = _read_json(p, {"byUser": {}})
    by_user = data.setdefault("byUser", {})
    arr = list(by_user.get(ttok, []))
    watches = load_watches_map(storage_dir)
    aname = str(actor_name or "").strip()
    aava = str(actor_avatar or "").strip()
    ahf = ""
    if atok == "OFFICIAL":
        aname = aname or "Tovi工作室"
        aava = aava or "/assets/logo_128.png"
    elif atok == "SAFETY_BOT":
        aname = aname or "Tovi安全助手"
        aava = aava or "/assets/safety_bot_128.png"
    elif atok and atok in watches:
        ap = _public_profile_view(watches[atok])
        aname = aname or ap.get("nickname") or "Tovi 创作者"
        aava = aava or ap.get("avatarUrl") or ""
        ahf = ap.get("headframeUrl") or ""
    now = int(time.time())
    nid = "n_" + secrets.token_hex(5)
    entry = {
        "id": nid,
        "type": str(ntype or "info")[:20],
        "actorToken": atok,
        "actorName": aname[:32] or "Tovi 用户",
        "actorAvatar": aava[:300],
        "actorHeadframe": ahf[:300],
        "itemId": str(item_id or "")[:64],
        "itemName": str(item_name or "")[:48],
        "title": normalize_watch_emojis(title)[:100],
        "snippet": normalize_watch_emojis(snippet)[:220],
        "body": normalize_watch_emojis(body)[:4000],
        "hasBody": bool(str(body or "").strip()),
        "read": False,
        "createdAt": now,
    }
    arr.insert(0, entry)
    by_user[ttok] = arr[:100]
    _write_json(p, data)
    return entry


def broadcast_notification(storage_dir, ntype, actor_tok, title, snippet, body, key):
    """向所有已注册账号推送一条带长正文的站内信；key 用于幂等(同 key 不重复发)。返回投递人数。"""
    atok = _normalize_author_id(actor_tok)
    p = _notifications_path(storage_dir)
    data = _read_json(p, {"byUser": {}})
    by_user = data.setdefault("byUser", {})
    watches = load_watches_map(storage_dir)
    aname = "Tovi工作室" if atok == "OFFICIAL" else ("Tovi安全助手" if atok == "SAFETY_BOT" else "Tovi")
    aava = "/assets/logo_128.png" if atok == "OFFICIAL" else "/assets/safety_bot_128.png"
    now = int(time.time())
    sent = 0
    for ttok in watches.keys():
        arr = list(by_user.get(ttok, []))
        if any(str(n.get("bcastKey") or "") == key for n in arr):
            continue
        arr.insert(0, {
            "id": "n_" + secrets.token_hex(5),
            "type": str(ntype)[:20],
            "actorToken": atok,
            "actorName": aname,
            "actorAvatar": aava,
            "itemId": "",
            "itemName": str(title or "")[:48],
            "snippet": str(snippet or "")[:220],
            "body": str(body or "")[:9000],
            "bcastKey": key,
            "read": False,
            "createdAt": now,
        })
        by_user[ttok] = arr[:100]
        sent += 1
    _write_json(p, data)
    return sent


def get_notification_body(storage_dir, target_tok, nid):
    tok = normalize_token(target_tok)
    data = _read_json(_notifications_path(storage_dir), {"byUser": {}})
    watches = load_watches_map(storage_dir)
    for n in (data.get("byUser") or {}).get(tok, []):
        if str(n.get("id")) == str(nid):
            atok = _normalize_author_id(n.get("actorToken"))
            aname = n.get("actorName") or "Tovi 用户"
            aava = n.get("actorAvatar") or ""
            if atok == "OFFICIAL":
                aname, aava = "Tovi工作室", "/assets/logo_128.png"
            elif atok == "SAFETY_BOT":
                aname, aava = "Tovi安全助手", "/assets/safety_bot_128.png"
            elif atok and atok in watches:
                ap = _public_profile_view(watches[atok])
                aname = ap.get("nickname") or aname
                aava = ap.get("avatarUrl") or aava
            ts = int(n.get("createdAt") or 0)
            return {
                "id": str(n.get("id") or ""),
                "type": str(n.get("type") or "info"),
                "title": normalize_watch_emojis(n.get("itemName") or (aname + " 通知")),
                "body": normalize_watch_emojis(n.get("body") or n.get("snippet") or ""),
                "actorToken": public_id_for_token(storage_dir, atok),
                "actorBadge": get_badge_info(storage_dir, atok),
                "actorName": aname,
                "actorAvatar": aava,
                "createdAt": ts,
                "createdAtText": datetime.fromtimestamp(ts, CN_TZ).strftime("%Y-%m-%d %H:%M") if ts else "",
            }
    return None


def add_announcement(storage_dir, key, version, title, snippet, body, actor_tok="OFFICIAL"):
    """Persist an official release announcement in announcements.json (idempotent by key)."""
    p = _announcements_path(storage_dir)
    data = _read_json(p, {"items": [], "readByUser": {}})
    items = list(data.get("items") or [])
    k = str(key or "").strip()
    now = int(time.time())
    atok = _normalize_author_id(actor_tok) or "OFFICIAL"
    for it in items:
        if k and str(it.get("key") or "") == k:
            it["version"] = str(version or it.get("version") or "")[:24]
            it["title"] = str(title or it.get("title") or "")[:64]
            it["snippet"] = str(snippet or it.get("snippet") or "")[:220]
            it["body"] = str(body or it.get("body") or "")[:12000]
            it["updatedAt"] = now
            data["items"] = items
            _write_json(p, data)
            return it
    entry = {
        "id": "ann_" + secrets.token_hex(5),
        "key": k,
        "type": "release_note",
        "version": str(version or "")[:24],
        "actorToken": atok,
        "actorName": "Tovi工作室" if atok == "OFFICIAL" else "Tovi安全助手",
        "actorAvatar": "/assets/logo_128.png" if atok == "OFFICIAL" else "/assets/safety_bot_128.png",
        "title": str(title or "")[:64],
        "snippet": str(snippet or "")[:220],
        "body": str(body or "")[:12000],
        "createdAt": now,
    }
    items.insert(0, entry)
    data["items"] = items[:50]
    _write_json(p, data)
    return entry


def list_announcements(storage_dir, reader_tok="", limit=40):
    tok = normalize_token(reader_tok)
    data = _read_json(_announcements_path(storage_dir), {"items": [], "readByUser": {}})
    items = list(data.get("items") or [])
    read_set = set((data.get("readByUser") or {}).get(tok, [])) if tok else set()
    out = []
    unread = 0
    for it in items[:max(1, min(50, int(limit or 40)))]:
        aid = str(it.get("id") or "")
        is_read = bool(tok and aid in read_set)
        if not is_read:
            unread += 1
        ts = int(it.get("createdAt") or 0)
        atok = _normalize_author_id(it.get("actorToken") or "OFFICIAL")
        out.append({
            "id": aid,
            "key": str(it.get("key") or ""),
            "type": "release_note",
            "version": str(it.get("version") or ""),
            "actorToken": atok,
            "actorBadge": get_badge_info(storage_dir, atok),
            "actorName": str(it.get("actorName") or "Tovi工作室"),
            "actorAvatar": str(it.get("actorAvatar") or "/assets/logo_128.png"),
            "title": str(it.get("title") or ""),
            "itemName": str(it.get("title") or ""),
            "snippet": str(it.get("snippet") or ""),
            "hasBody": True,
            "read": is_read,
            "createdAt": ts,
            "createdAtText": datetime.fromtimestamp(ts, CN_TZ).strftime("%Y-%m-%d %H:%M") if ts else "",
        })
    return out, (unread if tok else len(out))


def get_announcement(storage_dir, ann_id, reader_tok=""):
    tok = normalize_token(reader_tok)
    p = _announcements_path(storage_dir)
    data = _read_json(p, {"items": [], "readByUser": {}})
    for it in (data.get("items") or []):
        if str(it.get("id") or "") == str(ann_id):
            if tok:
                rbu = data.setdefault("readByUser", {})
                arr = list(rbu.get(tok, []))
                if str(ann_id) not in arr:
                    arr.append(str(ann_id))
                    rbu[tok] = arr[-100:]
                    _write_json(p, data)
            ts = int(it.get("createdAt") or 0)
            atok = _normalize_author_id(it.get("actorToken") or "OFFICIAL")
            return {
                "id": str(it.get("id") or ""),
                "type": "release_note",
                "version": str(it.get("version") or ""),
                "title": str(it.get("title") or ""),
                "body": str(it.get("body") or it.get("snippet") or ""),
                "actorToken": atok,
                "actorBadge": get_badge_info(storage_dir, atok),
                "actorName": str(it.get("actorName") or "Tovi工作室"),
                "actorAvatar": str(it.get("actorAvatar") or "/assets/logo_128.png"),
                "createdAt": ts,
                "createdAtText": datetime.fromtimestamp(ts, CN_TZ).strftime("%Y-%m-%d %H:%M") if ts else "",
            }
    return None


def mark_announcements_read(storage_dir, reader_tok, ann_ids=None):
    tok = normalize_token(reader_tok)
    if not tok:
        return 0
    p = _announcements_path(storage_dir)
    data = _read_json(p, {"items": [], "readByUser": {}})
    all_ids = [str(it.get("id") or "") for it in (data.get("items") or []) if it.get("id")]
    target_ids = [str(x) for x in ann_ids] if ann_ids else all_ids
    rbu = data.setdefault("readByUser", {})
    arr = list(rbu.get(tok, []))
    changed = 0
    for aid in target_ids:
        if aid and aid not in arr:
            arr.append(aid)
            changed += 1
    if changed:
        rbu[tok] = arr[-100:]
        _write_json(p, data)
    return changed


def get_announcements_meta(storage_dir, reader_tok=""):
    items, unread = list_announcements(storage_dir, reader_tok=reader_tok, limit=50)
    latest = items[0] if items else None
    return {
        "total": len(items),
        "unreadCount": unread if reader_tok else 0,
        "latestId": latest["id"] if latest else "",
        "latestVersion": latest["version"] if latest else "",
        "latestTitle": latest["title"] if latest else "暂无更新公告",
        "latestSnippet": latest["snippet"] if latest else "",
        "latestTime": latest["createdAtText"] if latest else "",
    }


def get_notifications(storage_dir, target_tok, limit=60, exclude_releases=True):
    tok = normalize_token(target_tok)
    if not tok:
        return [], 0
    data = _read_json(_notifications_path(storage_dir), {"byUser": {}})
    raw_all = list((data.get("byUser") or {}).get(tok, []))
    if exclude_releases:
        raw = [n for n in raw_all if str(n.get("type") or "") not in ("release_note", "broadcast", "urge")]
    else:
        raw = [n for n in raw_all if str(n.get("type") or "") != "urge"]
    watches = load_watches_map(storage_dir)
    unread = sum(1 for n in raw if not n.get("read"))
    out = []
    for n in raw[:max(1, min(100, int(limit or 60)))]:
        atok = _normalize_author_id(n.get("actorToken"))
        aname = n.get("actorName") or "Tovi 用户"
        aava = n.get("actorAvatar") or ""
        if atok == "OFFICIAL":
            aname = "Tovi工作室"
            aava = "/assets/logo_128.png"
        elif atok == "SAFETY_BOT":
            aname = "Tovi安全助手"
            aava = "/assets/safety_bot_128.png"
        elif atok and atok in watches:
            ap = _public_profile_view(watches[atok])
            aname = ap.get("nickname") or aname
            if aname == atok:
                aname = "Tovi 创作者"
            aava = ap.get("avatarUrl") or aava
        pub_actor = public_id_for_token(storage_dir, atok)
        ts = int(n.get("createdAt") or 0)
        out.append({
            "id": str(n.get("id") or ""),
            "type": str(n.get("type") or "info"),
            "actorToken": pub_actor,
            "actorBadge": get_badge_info(storage_dir, atok),
            "actorName": aname,
            "actorAvatar": aava,
            "itemId": str(n.get("itemId") or ""),
            "itemName": str(n.get("itemName") or ""),
            "hasBody": bool(n.get("body")),
            "snippet": normalize_watch_emojis(n.get("snippet") or ""),
            "read": bool(n.get("read")),
            "createdAt": ts,
            "createdAtText": datetime.fromtimestamp(ts, CN_TZ).strftime("%Y-%m-%d %H:%M") if ts else "",
        })
    return out, unread


def mark_notifications_read(storage_dir, target_tok, notif_ids=None):
    tok = normalize_token(target_tok)
    if not tok:
        return 0
    p = _notifications_path(storage_dir)
    data = _read_json(p, {"byUser": {}})
    by_user = data.setdefault("byUser", {})
    arr = list(by_user.get(tok, []))
    id_set = set(str(x) for x in (notif_ids or [])) if notif_ids else None
    changed = 0
    for n in arr:
        if not n.get("read") and (id_set is None or str(n.get("id")) in id_set):
            n["read"] = True
            changed += 1
    if changed:
        by_user[tok] = arr
        _write_json(p, data)
    return changed


def get_unread_count(storage_dir, target_tok):
    tok = normalize_token(target_tok)
    if not tok:
        return 0
    data = _read_json(_notifications_path(storage_dir), {"byUser": {}})
    arr = (data.get("byUser") or {}).get(tok, [])
    direct_unread = sum(1 for n in arr if not n.get("read") and str(n.get("type") or "") not in ("release_note", "broadcast"))
    ann_unread = get_announcements_meta(storage_dir, tok).get("unreadCount", 0)
    return direct_unread + ann_unread


def delete_comment(storage_dir, item_id, comment_id, token, admin_ok=False):
    tok = normalize_token(token)
    p = _comments_path(storage_dir)
    with _STORE_LOCK:
        data = _read_json(p, {"byItem": {}})
        by_item = data.get("byItem") or {}
        arr = list(by_item.get(str(item_id), []))
        for i, c in enumerate(arr):
            if str(c.get("id")) == str(comment_id):
                if not admin_ok and normalize_token(c.get("token")) != tok:
                    return False, "forbidden"
                arr.pop(i)
                by_item[str(item_id)] = arr
                _write_json(p, data)
                _COMMENTS_CACHE.pop(storage_dir, None)
                return True, "deleted"
        return False, "not_found"


# ---------- Cloud Drafts (5 Studio Kinds), Per-Model Feedback & Watch Diagnostics ----------

def _drafts_path(storage_dir):
    return os.path.join(storage_dir, "drafts.json")


def _feedback_path(storage_dir):
    return os.path.join(storage_dir, "compat_feedback.json")


def _watch_diag_path(storage_dir):
    return os.path.join(storage_dir, "watch_diag.json")


def list_drafts(storage_dir, owner_token):
    tok = normalize_token(owner_token)
    if not tok:
        return []
    data = _read_json(_drafts_path(storage_dir), {"byUser": {}})
    arr = list((data.get("byUser") or {}).get(tok, []))
    out = []
    for d in arr:
        ts = int(d.get("updatedAt") or d.get("createdAt") or 0)
        out.append({
            "draftId": str(d.get("draftId") or ""),
            "kind": str(d.get("kind") or "dial"),
            "name": str(d.get("name") or "未命名草稿"),
            "projectKey": str(d.get("projectKey") or ""),
            "thumbnailUrl": str(d.get("thumbnailUrl") or ""),
            "updatedAt": ts,
            "updatedAtText": datetime.fromtimestamp(ts, CN_TZ).strftime("%Y-%m-%d %H:%M") if ts else "",
        })
    return out


def upsert_draft(storage_dir, owner_token, kind, name, project_key, draft_id="", thumbnail_url=""):
    tok = normalize_token(owner_token)
    if not tok:
        return None
    with _STORE_LOCK:
        p = _drafts_path(storage_dir)
        data = _read_json(p, {"byUser": {}})
        by_user = data.setdefault("byUser", {})
        arr = list(by_user.get(tok, []))
        now = int(time.time())
        did = str(draft_id or "").strip() or ("dr_" + secrets.token_hex(6))
        existing = next((x for x in arr if x.get("draftId") == did), None)
        rec = {
            "draftId": did,
            "kind": str(kind or "dial"),
            "name": str(name or "未命名草稿")[:40],
            "projectKey": str(project_key or ""),
            "thumbnailUrl": str(thumbnail_url or (existing or {}).get("thumbnailUrl") or ""),
            "createdAt": int((existing or {}).get("createdAt") or now),
            "updatedAt": now,
        }
        arr = [x for x in arr if x.get("draftId") != did]
        arr.insert(0, rec)
        by_user[tok] = arr[:50]
        _write_json(p, data)
        return rec


def get_draft(storage_dir, owner_token, draft_id):
    tok = normalize_token(owner_token)
    if not tok or not draft_id:
        return None
    data = _read_json(_drafts_path(storage_dir), {"byUser": {}})
    arr = (data.get("byUser") or {}).get(tok, [])
    return next((x for x in arr if x.get("draftId") == draft_id), None)


def delete_draft(storage_dir, owner_token, draft_id):
    tok = normalize_token(owner_token)
    if not tok or not draft_id:
        return None
    with _STORE_LOCK:
        p = _drafts_path(storage_dir)
        data = _read_json(p, {"byUser": {}})
        by_user = data.setdefault("byUser", {})
        arr = list(by_user.get(tok, []))
        target = next((x for x in arr if x.get("draftId") == draft_id), None)
        if not target:
            return None
        by_user[tok] = [x for x in arr if x.get("draftId") != draft_id]
        _write_json(p, data)
        return target


def _summarize_item_feedback(votes_map, viewer_token=""):
    vtok = normalize_token(viewer_token)
    ok_cnt = 0
    fail_cnt = 0
    crash_fail_cnt = 0
    models = {}
    methods = {}
    my_vote = None
    reason_labels = {
        "black_screen": "黑屏",
        "reboot": "重启",
        "crash": "闪退",
        "layout": "错位",
        "install_fail": "无法安装",
    }
    method_labels = {
        "1": "方式1·系统安装器URL",
        "2": "方式2·缓存系统安装器",
        "3": "方式3·本地解压直写",
        "4": "方式4·云端分片直写",
    }
    for tok, v in (votes_map or {}).items():
        if not isinstance(v, dict):
            continue
        st = str(v.get("status") or "ok")
        mod = str(v.get("model") or "未知机型").strip()[:24] or "未知机型"
        rsn = str(v.get("reason") or "").strip()[:24]
        im = str(v.get("installMethod") or "").strip()[:8]
        mb = models.setdefault(mod, {"model": mod, "ok": 0, "fail": 0, "reasons": {}})
        mt = methods.setdefault(im, {"method": im, "label": method_labels.get(im, f"方式{im}"), "ok": 0, "fail": 0}) if im in method_labels else None
        if st == "fail":
            fail_cnt += 1
            mb["fail"] += 1
            if mt:
                mt["fail"] += 1
            if rsn in ("black_screen", "reboot", "crash", ""):
                crash_fail_cnt += 1
            if rsn:
                lbl = reason_labels.get(rsn, rsn)
                mb["reasons"][lbl] = mb["reasons"].get(lbl, 0) + 1
        else:
            ok_cnt += 1
            mb["ok"] += 1
            if mt:
                mt["ok"] += 1
        if vtok and tok == vtok:
            my_vote = {
                "status": st,
                "reason": rsn,
                "model": mod,
                "installMethod": im,
                "note": str(v.get("note") or ""),
                "ts": int(v.get("ts") or 0),
            }
    by_model = []
    for mb in sorted(models.values(), key=lambda x: (-(x["ok"] + x["fail"]), -x["ok"], x["model"])):
        top_rs = [k for k, _ in sorted(mb["reasons"].items(), key=lambda kv: -kv[1])[:2]]
        by_model.append({"model": mb["model"], "ok": mb["ok"], "fail": mb["fail"], "topReasons": top_rs})
    by_method = sorted(methods.values(), key=lambda x: (-(x["ok"] / max(1, x["ok"] + x["fail"])), -x["ok"]))
    rec_method = by_method[0]["method"] if (by_method and by_method[0]["ok"] > 0) else ""
    risk_level = "high" if crash_fail_cnt >= 2 else ("warn" if fail_cnt >= 2 else "normal")
    risk_banner = ""
    if risk_level == "high":
        risk_banner = f"高风险预警：已有 {crash_fail_cnt} 台不同手表反馈黑屏/崩溃/重启，使用前请核对适配机型"
    elif risk_level == "warn":
        risk_banner = f"注意：已有 {fail_cnt} 台手表反馈显示错位或安装异常"
    return {
        "okCount": ok_cnt,
        "failCount": fail_cnt,
        "crashFailCount": crash_fail_cnt,
        "riskLevel": risk_level,
        "riskBanner": risk_banner,
        "byModel": by_model[:12],
        "byMethod": by_method,
        "recommendedMethod": rec_method,
        "myVote": my_vote,
    }


def get_all_feedback_summaries(storage_dir, viewer_token=""):
    data = _read_json(_feedback_path(storage_dir), {"byItem": {}})
    by_item = data.get("byItem") or {}
    out = {}
    for iid, votes in by_item.items():
        if votes:
            out[str(iid)] = _summarize_item_feedback(votes, viewer_token=viewer_token)
    return out


def get_item_feedback(storage_dir, item_id, viewer_token=""):
    data = _read_json(_feedback_path(storage_dir), {"byItem": {}})
    votes = (data.get("byItem") or {}).get(str(item_id), {})
    return _summarize_item_feedback(votes, viewer_token=viewer_token)


def submit_item_feedback(storage_dir, item_id, token, status, reason="", model="", firmware="", note="", owner_token="", item_name="", install_method=""):
    tok = normalize_token(token)
    if not item_id or not tok:
        return None
    st = "fail" if str(status or "").lower() == "fail" else "ok"
    with _STORE_LOCK:
        p = _feedback_path(storage_dir)
        data = _read_json(p, {"byItem": {}, "alertedMilestones": {}})
        by_item = data.setdefault("byItem", {})
        votes = by_item.setdefault(str(item_id), {})
        wrec = load_watches_map(storage_dir).get(tok) or {}
        use_model = str(model or wrec.get("model") or "未知机型").strip()[:24] or "未知机型"
        use_fw = str(firmware or wrec.get("firmware") or "").strip()[:32]
        use_im = str(install_method or "").strip()[:8]
        prev_vote = votes.get(tok) if isinstance(votes.get(tok), dict) else None
        now_ts = int(time.time())
        clean_reason = str(reason or "").strip()[:24] if st == "fail" else ""
        clean_note = str(note or "").strip()[:120]
        votes[tok] = {
            "status": st,
            "reason": clean_reason,
            "model": use_model,
            "firmware": use_fw,
            "installMethod": use_im if use_im in ("1", "2", "3", "4") else "",
            "note": clean_note,
            "ts": now_ts,
        }
        summary = _summarize_item_feedback(votes, viewer_token=tok)
        alerts = data.setdefault("alertedMilestones", {})
        prev_m = int(alerts.get(str(item_id)) or 0)
        crash_cnt = summary["crashFailCount"]
        milestone = 0
        if crash_cnt >= 5 and prev_m < 5:
            milestone = 5
        elif crash_cnt >= 2 and prev_m < 2:
            milestone = 2
        if milestone:
            alerts[str(item_id)] = milestone
        _write_json(p, data)
    own_norm = normalize_token(owner_token)
    if st == "fail" and own_norm and own_norm != tok and own_norm not in ("OFFICIAL", "SAFETY_BOT"):
        is_dup_24h = bool(
            prev_vote
            and prev_vote.get("status") == "fail"
            and str(prev_vote.get("reason") or "") == clean_reason
            and (now_ts - int(prev_vote.get("ts") or 0)) < 86400
        )
        if not is_dup_24h:
            rsn_map = {
                "black_screen": "黑屏/闪退",
                "reboot": "死机重启",
                "layout": "显示错位",
                "install_err": "安装报错",
            }
            rsn_lbl = rsn_map.get(clean_reason, clean_reason or "运行异常")
            note_part = f"（备注：{clean_note[:40]}）" if clean_note else ""
            push_notification(
                storage_dir,
                own_norm,
                "compat_fail",
                actor_tok=tok,
                item_id=str(item_id),
                item_name=str(item_name or item_id),
                snippet=f"表友在 {use_model} 实测反馈「{item_name or item_id}」出现「{rsn_lbl}」{note_part}，建议抽空排查适配",
            )
    if milestone and own_norm and own_norm not in ("OFFICIAL", "SAFETY_BOT"):
        push_notification(
            storage_dir,
            own_norm,
            "risk_alert",
            actor_tok=tok,
            item_id=str(item_id),
            item_name=str(item_name or item_id),
            snippet=f"作品已有 {crash_cnt} 台手表反馈黑屏/崩溃（最新：{use_model}），建议复查并二次编辑更新（系统不会自动下架）",
        )
    return summary


def record_watch_diag(storage_dir, token, tag, payload_dict, raw_text=""):
    tok = normalize_token(token)
    if not tok:
        return
    with _STORE_LOCK:
        p = _watch_diag_path(storage_dir)
        data = _read_json(p, {"byWatch": {}})
        by_w = data.setdefault("byWatch", {})
        rec = by_w.setdefault(tok, {"snapshot": {}, "events": []})
        now = int(time.time())
        if isinstance(payload_dict, dict):
            snap = rec.setdefault("snapshot", {})
            for k in ("model", "firmware", "screenW", "screenH", "rpkVersion", "ver", "brand", "osType"):
                if payload_dict.get(k) not in (None, ""):
                    snap[k] = payload_dict.get(k)
            if isinstance(payload_dict.get("caps"), dict):
                snap["caps"] = payload_dict["caps"]
            snap["updatedAt"] = now
            snap["updatedAtText"] = datetime.fromtimestamp(now, CN_TZ).strftime("%Y-%m-%d %H:%M:%S")
        ev = {
            "ts": now,
            "timeText": datetime.fromtimestamp(now, CN_TZ).strftime("%Y-%m-%d %H:%M:%S"),
            "tag": str(tag or "diag")[:48],
            "detail": (json.dumps(payload_dict, ensure_ascii=False) if isinstance(payload_dict, dict) else str(raw_text or ""))[:600],
        }
        evs = list(rec.get("events") or [])
        evs.insert(0, ev)
        rec["events"] = evs[:25]
        _write_json(p, data)


def get_watch_diag(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return {"snapshot": {}, "events": []}
    data = _read_json(_watch_diag_path(storage_dir), {"byWatch": {}})
    rec = (data.get("byWatch") or {}).get(tok) or {}
    return {
        "snapshot": rec.get("snapshot") or {},
        "events": list(rec.get("events") or []),
    }


# ---------- Bilibili-Style Non-Discriminatory Lv1~Lv6 XP, Daily Check-In Calendar & Device Telemetry ----------

LEVEL_TIERS = [
    {"level": 1, "minXp": 0, "color": "#8E96A4", "bg": "#ECEFF4", "grad": ["#B8BEC6", "#8A929E"]},
    {"level": 2, "minXp": 100, "color": "#38B27A", "bg": "#E7F9F0", "grad": ["#7ED9A4", "#48B87E"]},
    {"level": 3, "minXp": 350, "color": "#289CD8", "bg": "#E6F6FD", "grad": ["#6AC4EA", "#349ED6"]},
    {"level": 4, "minXp": 900, "color": "#E6841C", "bg": "#FFF3E0", "grad": ["#FFAA45", "#F27E1C"]},
    {"level": 5, "minXp": 2000, "color": "#E64A19", "bg": "#FBE9E7", "grad": ["#FF722A", "#E44412"]},
    {"level": 6, "minXp": 4500, "color": "#E03574", "bg": "#FCE4EC", "grad": ["#FB7299", "#DE3074"]},
]


def compute_level_info(xp):
    xp_val = max(0, int(xp or 0))
    cur = LEVEL_TIERS[0]
    nxt = None
    for idx, tier in enumerate(LEVEL_TIERS):
        if xp_val >= tier["minXp"]:
            cur = tier
            nxt = LEVEL_TIERS[idx + 1] if idx + 1 < len(LEVEL_TIERS) else None
    if nxt:
        span = max(1, nxt["minXp"] - cur["minXp"])
        pct = max(0, min(100, int(round((xp_val - cur["minXp"]) * 100.0 / span))))
        next_min = nxt["minXp"]
    else:
        pct = 100
        next_min = cur["minXp"]
    lv = cur["level"]
    return {
        "level": lv,
        "label": f"Lv{lv}",
        "xp": xp_val,
        "currentMin": cur["minXp"],
        "nextMin": next_min,
        "progressPct": pct,
        "isMax": nxt is None,
        "color": cur["color"],
        "bg": cur["bg"],
        "note": "活跃纪念等级，无任何附加特权",
    }


def _today_cn_str(now_ts=None):
    dt = datetime.fromtimestamp(int(now_ts if now_ts is not None else time.time()), CN_TZ)
    return dt.strftime("%Y-%m-%d"), dt


MAX_RELATED_LINKS = 5


def sanitize_related_links(raw):
    """Validate and normalize up to 5 custom related links [{label, url}].
    Strictly allows http:// and https:// URLs with a valid hostname.
    Returns (ok: bool, links: list[dict], error: str).
    """
    from urllib.parse import urlparse
    if raw is None or raw == "":
        return True, [], ""
    items = raw
    if isinstance(raw, str):
        s = raw.strip()
        if not s:
            return True, [], ""
        try:
            items = json.loads(s)
        except Exception:
            return False, [], "相关链接数据格式无效"
    if not isinstance(items, list):
        return False, [], "相关链接必须是列表格式"

    cleaned = []
    seen_urls = set()
    for idx, entry in enumerate(items):
        if isinstance(entry, str):
            url_raw = entry.strip()
            label_raw = ""
        elif isinstance(entry, dict):
            url_raw = str(entry.get("url") or "").strip()
            label_raw = str(entry.get("label") or entry.get("title") or "").strip()
        else:
            continue
        if not url_raw and not label_raw:
            continue
        if not url_raw:
            return False, [], f"第 {idx + 1} 条相关链接缺少网页地址"
        if not re.match(r"^https?://", url_raw, re.I):
            if "://" in url_raw or url_raw.lower().startswith(("javascript:", "data:", "vbscript:", "file:")):
                return False, [], f"第 {idx + 1} 条相关链接仅支持 http:// 或 https:// 网页地址"
            url_raw = "https://" + url_raw
        if len(url_raw) > 320:
            return False, [], f"第 {idx + 1} 条相关链接地址过长（最多 320 字符）"
        try:
            parsed = urlparse(url_raw)
        except Exception:
            return False, [], f"第 {idx + 1} 条相关链接格式无法解析"
        host = (parsed.hostname or "").strip().lower()
        if parsed.scheme.lower() not in ("http", "https") or not host or "." not in host:
            return False, [], f"第 {idx + 1} 条相关链接地址无效，请填写完整域名链接（如 https://example.com）"
        if url_raw in seen_urls:
            continue
        seen_urls.add(url_raw)
        label = label_raw[:28] if label_raw else host[:28]
        cleaned.append({"label": label, "url": url_raw})
        if len(cleaned) > MAX_RELATED_LINKS:
            return False, [], f"最多只能添加 {MAX_RELATED_LINKS} 个相关链接"

    if len(cleaned) > MAX_RELATED_LINKS:
        return False, [], f"最多只能添加 {MAX_RELATED_LINKS} 个相关链接"
    return True, cleaned, ""


def compute_joined_days(created_at):
    ts = int(created_at or 0)
    today_s, now_dt = _today_cn_str()
    if ts <= 0:
        return 1, today_s
    c_dt = datetime.fromtimestamp(ts, CN_TZ)
    diff = (now_dt.date() - c_dt.date()).days
    return max(1, diff + 1), c_dt.strftime("%Y-%m-%d")


def grant_xp(storage_dir, token, delta, reason="", daily_cap=0, daily_key=""):
    tok = normalize_token(token)
    amt = int(delta or 0)
    if not tok or amt <= 0:
        return {"ok": False, "gained": 0, "level": compute_level_info(0)}
    p = _watches_path(storage_dir)
    today_s, _ = _today_cn_str()
    with _STORE_LOCK:
        data = _read_json(p, {"watches": {}})
        watches = data.get("watches") or {}
        rec = watches.get(tok)
        if not rec:
            return {"ok": False, "gained": 0, "level": compute_level_info(0)}
        if daily_cap > 0 and daily_key:
            d_log = rec.setdefault("xpDaily", {})
            # Prune stale date keys (>7 entries)
            if len(d_log) > 7:
                for old_k in sorted(d_log.keys())[:-5]:
                    d_log.pop(old_k, None)
            day_bucket = d_log.setdefault(today_s, {})
            used = int(day_bucket.get(daily_key) or 0)
            remain = max(0, int(daily_cap) - used)
            if remain <= 0:
                return {"ok": True, "gained": 0, "capped": True, "level": compute_level_info(int(rec.get("xp") or 0))}
            amt = min(amt, remain)
            day_bucket[daily_key] = used + amt
        old_xp = int(rec.get("xp") or 0)
        new_xp = old_xp + amt
        rec["xp"] = new_xp
        _write_json(p, {"watches": watches})
    return {"ok": True, "gained": amt, "capped": False, "level": compute_level_info(new_xp)}


def _calc_streak(dates_set, today_dt):
    from datetime import timedelta
    streak = 0
    cur = today_dt.date()
    if cur.strftime("%Y-%m-%d") not in dates_set:
        cur = cur - timedelta(days=1)
    while cur.strftime("%Y-%m-%d") in dates_set:
        streak += 1
        cur = cur - timedelta(days=1)
    return streak


def do_daily_checkin(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return {"ok": False, "error": "invalid token"}
    p = _watches_path(storage_dir)
    today_s, now_dt = _today_cn_str()
    with _STORE_LOCK:
        data = _read_json(p, {"watches": {}})
        watches = data.get("watches") or {}
        rec = watches.get(tok)
        if not rec:
            return {"ok": False, "error": "account not found"}
        dates = list(rec.get("checkinDates") or [])
        dates_set = set(str(x) for x in dates if x)
        if today_s in dates_set:
            streak = _calc_streak(dates_set, now_dt)
            joined_days, joined_date = compute_joined_days(rec.get("createdAt"))
            return {
                "ok": True,
                "alreadyCheckedIn": True,
                "xpGained": 0,
                "streak": streak,
                "totalCheckins": len(dates_set),
                "joinedDays": joined_days,
                "joinedDate": joined_date,
                "level": compute_level_info(int(rec.get("xp") or 0)),
            }
        dates_set.add(today_s)
        sorted_dates = sorted(dates_set)[-400:]
        rec["checkinDates"] = sorted_dates
        streak = _calc_streak(dates_set, now_dt)
        xp_gain = min(25, 15 + max(0, streak - 1) * 2)
        rec["xp"] = int(rec.get("xp") or 0) + xp_gain
        rec["lastCheckinDate"] = today_s
        _write_json(p, {"watches": watches})
        joined_days, joined_date = compute_joined_days(rec.get("createdAt"))
        lv = compute_level_info(int(rec.get("xp") or 0))
    return {
        "ok": True,
        "alreadyCheckedIn": False,
        "xpGained": xp_gain,
        "streak": streak,
        "totalCheckins": len(sorted_dates),
        "joinedDays": joined_days,
        "joinedDate": joined_date,
        "level": lv,
    }


def get_checkin_calendar(storage_dir, token, year=None, month=None):
    import calendar as _cal
    tok = normalize_token(token)
    today_s, now_dt = _today_cn_str()
    y = int(year) if year else now_dt.year
    m = int(month) if month else now_dt.month
    if m < 1 or m > 12:
        m = now_dt.month
    if y < 2024 or y > 2035:
        y = now_dt.year
    watches = load_watches_map(storage_dir)
    rec = watches.get(tok) if tok else None
    if not rec:
        return {"ok": False, "error": "account not found"}
    dates_set = set(str(x) for x in (rec.get("checkinDates") or []) if x)
    joined_days, joined_date = compute_joined_days(rec.get("createdAt"))
    first_wd, num_days = _cal.monthrange(y, m)
    # first_wd: 0=Mon..6=Sun -> convert to 0=Sun..6=Sat for standard calendar grid
    first_sun_offset = (first_wd + 1) % 7
    prefix = f"{y:04d}-{m:02d}-"
    month_checked = sorted([int(d.split("-")[2]) for d in dates_set if d.startswith(prefix)])
    return {
        "ok": True,
        "year": y,
        "month": m,
        "daysInMonth": num_days,
        "firstWeekday": first_sun_offset,
        "today": today_s,
        "todayDay": now_dt.day if (y == now_dt.year and m == now_dt.month) else 0,
        "todayCheckedIn": today_s in dates_set,
        "monthCheckedDays": month_checked,
        "streak": _calc_streak(dates_set, now_dt),
        "totalCheckins": len(dates_set),
        "joinedDays": joined_days,
        "joinedDate": joined_date,
        "level": compute_level_info(int(rec.get("xp") or 0)),
    }


def save_device_snapshot(storage_dir, token, payload):
    tok = normalize_token(token)
    if not tok or not isinstance(payload, dict):
        return None
    p = _watches_path(storage_dir)
    now = int(time.time())
    allowed = (
        "watchId", "bindNumber", "firmware", "environment", "internalModel", "bindStatus",
        "model", "brand", "manufacturer", "language", "region", "screen",
        "brightness", "volume", "battery", "charging", "network",
        "storageFreeMb", "storageTotalMb", "storageText", "appVersion", "osType",
    )
    snap = {}
    for k in allowed:
        v = payload.get(k)
        if v is not None and str(v).strip() != "":
            snap[k] = str(v).strip()[:96] if not isinstance(v, (bool, int, float)) else v
    snap["updatedAt"] = now
    snap["updatedAtText"] = datetime.fromtimestamp(now, CN_TZ).strftime("%Y-%m-%d %H:%M")
    with _STORE_LOCK:
        data = _read_json(p, {"watches": {}})
        watches = data.get("watches") or {}
        rec = watches.get(tok)
        if not rec:
            return None
        old = dict(rec.get("deviceSnapshot") or {})
        old.update(snap)
        rec["deviceSnapshot"] = old
        if snap.get("model"):
            rec["model"] = str(snap["model"])[:32]
        if snap.get("firmware"):
            rec["firmware"] = str(snap["firmware"])[:32]
        rec["lastSeenAt"] = now
        _write_json(p, {"watches": watches})
    return old


def get_device_snapshot(storage_dir, token):
    tok = normalize_token(token)
    if not tok:
        return {}
    rec = load_watches_map(storage_dir).get(tok) or {}
    snap = dict(rec.get("deviceSnapshot") or {})
    if not snap.get("model") and rec.get("model"):
        snap["model"] = rec.get("model")
    if not snap.get("firmware") and rec.get("firmware"):
        snap["firmware"] = rec.get("firmware")
    return snap


# ---------- 1-Minute Rotating QR Login Tickets (Zero Manual Token Login) ----------

_QR_TICKETS = {}  # ticket -> {"token": tok, "exp": int_ts, "used": bool}


def create_qr_ticket(storage_dir, token, ttl_sec=60):
    tok = normalize_token(token)
    if not tok or not get_watch_by_token(storage_dir, tok):
        return None
    now = int(time.time())
    ttl = max(30, min(120, int(ttl_sec or 60)))
    ticket = secrets.token_urlsafe(12)
    with _STORE_LOCK:
        # Prune expired tickets
        dead = [k for k, v in _QR_TICKETS.items() if int(v.get("exp") or 0) < now - 10]
        for k in dead:
            _QR_TICKETS.pop(k, None)
        _QR_TICKETS[ticket] = {"token": tok, "exp": now + ttl, "used": False, "createdAt": now}
    return {"token": tok, "ticket": ticket, "ttl": ttl, "expiresAt": now + ttl}


def consume_qr_ticket(storage_dir, ticket, expected_token=""):
    t = str(ticket or "").strip()
    if not t:
        return False, "二维码校验码缺失，请扫描手表端最新动态二维码", ""
    now = int(time.time())
    with _STORE_LOCK:
        rec = _QR_TICKETS.get(t)
        if not rec:
            return False, "二维码已过期或无效，请刷新手表二维码后重新扫码", ""
        if rec.get("used"):
            return False, "该一次性二维码已被使用，请等待手表刷新新二维码", ""
        if now > int(rec.get("exp") or 0) + 5:
            _QR_TICKETS.pop(t, None)
            return False, "二维码已超过 1 分钟有效期，请扫描手表上的新二维码", ""
        tok = rec["token"]
        if expected_token and normalize_token(expected_token) != tok:
            return False, "二维码与手表身份不匹配", ""
        rec["used"] = True
        return True, "", tok


# ---------- Account + Password Login (PBKDF2-HMAC-SHA256 + Anti-Bruteforce) ----------

_ACCOUNT_RE = re.compile(r"^[A-Za-z0-9_]{4,24}$")
_PWD_FAILS = {}  # key -> [ts, ...]


def _hash_password(password, salt_hex):
    dk = hashlib.pbkdf2_hmac("sha256", str(password).encode("utf-8"), bytes.fromhex(salt_hex), 200_000)
    return dk.hex()


def set_account_password(storage_dir, token, account_name, password):
    tok = normalize_token(token)
    acc = str(account_name or "").strip()
    pwd = str(password or "")
    if not tok:
        return False, "账号无效"
    if acc and not _ACCOUNT_RE.match(acc):
        return False, "登录账号需为 4~24 位字母、数字或下划线"
    if len(pwd) < 8 or len(pwd) > 64:
        return False, "密码长度需为 8~64 位"
    p = _watches_path(storage_dir)
    with _STORE_LOCK:
        data = _read_json(p, {"watches": {}})
        watches = data.get("watches") or {}
        rec = watches.get(tok)
        if not rec:
            return False, "账号不存在"
        final_acc = acc or str(rec.get("accountName") or "").strip()
        if not final_acc:
            return False, "请先设置登录账号（4~24位字母/数字/下划线）"
        low = final_acc.lower()
        for otok, orec in watches.items():
            if otok != tok and str((orec or {}).get("accountName") or "").lower() == low:
                return False, "该登录账号已被他人使用，请换一个"
        salt = secrets.token_hex(16)
        rec["accountName"] = final_acc
        rec["passwordSalt"] = salt
        rec["passwordHash"] = _hash_password(pwd, salt)
        rec["passwordUpdatedAt"] = int(time.time())
        _write_json(p, {"watches": watches})
    return True, "账号密码设置成功"


def verify_account_password(storage_dir, identifier, password, ip=""):
    ident = str(identifier or "").strip().lower()
    pwd = str(password or "")
    if not ident or not pwd:
        return False, "请输入账号与密码", None
    now = int(time.time())
    fkey = f"{ident}|{ip}"
    with _STORE_LOCK:
        fails = [ts for ts in _PWD_FAILS.get(fkey, []) if now - ts < 900]
        if len(fails) >= 5:
            return False, "密码连续错误次数过多，请 15 分钟后再试或直接扫码登录", None
        watches = load_watches_map(storage_dir)
        hit_tok = ""
        hit_rec = None
        for tok, rec in watches.items():
            acc = str((rec or {}).get("accountName") or "").strip().lower()
            prof = (rec or {}).get("profile") or {}
            em = str(prof.get("qqEmail") or "").strip().lower() if prof.get("emailVerified") else ""
            if ident == acc or (em and ident == em):
                hit_tok = tok
                hit_rec = rec
                break
        if not hit_rec or not hit_rec.get("passwordHash") or not hit_rec.get("passwordSalt"):
            fails.append(now)
            _PWD_FAILS[fkey] = fails
            return False, "账号不存在或尚未设置登录密码（请先扫码登录并在设置中开启密码）", None
        calc = _hash_password(pwd, hit_rec["passwordSalt"])
        if not hmac.compare_digest(calc, str(hit_rec["passwordHash"])):
            fails.append(now)
            _PWD_FAILS[fkey] = fails
            return False, "账号或密码错误", None
        _PWD_FAILS.pop(fkey, None)
        return True, "", public_watch_view(hit_rec, storage_dir=storage_dir)


# ---------- 5-Star Ratings, Urge-Update ("催更") & Dynamic Composite Hotness Score ----------

def compute_rating_summary(st, caller_tok=""):
    rmap = (st or {}).get("ratings") if isinstance((st or {}).get("ratings"), dict) else {}
    vals = [int(v) for v in rmap.values() if isinstance(v, (int, float)) and 1 <= int(v) <= 5]
    cnt = len(vals)
    avg = round(sum(vals) / float(cnt), 1) if cnt > 0 else 0.0
    my_r = int(rmap.get(normalize_token(caller_tok)) or 0) if caller_tok else 0
    brk = {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}
    for v in vals:
        brk[str(v)] = brk.get(str(v), 0) + 1
    return {"ratingAvg": avg, "ratingCount": cnt, "myRating": my_r, "breakdown": brk}


def compute_hot_score(st, fb=None, fav_count=0):
    st = st or {}
    fb = fb or {}
    likes = int(st.get("likes") or 0)
    dls = int(st.get("downloads") or 0)
    urges = int(st.get("urgeCount") or 0)
    favs = int(fav_count or st.get("favCount") or 0)
    ok_cnt = int(fb.get("okCount") or 0)
    rs = compute_rating_summary(st)
    rating_pts = rs["ratingCount"] * (rs["ratingAvg"] * 2.0)
    score = likes * 3.0 + favs * 4.0 + ok_cnt * 5.0 + rating_pts + urges * 2.0 + min(dls, 3000) * 0.35
    return round(score, 1)


def compute_weekly_hot_score(st, fb=None, fav_count=0, created_ts=0, updated_ts=0):
    """Weekly hotness combining 7-day activity (recent urges/updates/releases) with composite heat."""
    base = compute_hot_score(st, fb=fb, fav_count=fav_count)
    now = int(time.time())
    week_ago = now - 7 * 86400
    uby = (st or {}).get("urgeBy") if isinstance((st or {}).get("urgeBy"), dict) else {}
    recent_urges = sum(1 for ts in uby.values() if int(ts or 0) >= week_ago)
    fresh_bonus = 0.0
    last_touch = max(int(created_ts or 0), int(updated_ts or 0))
    if last_touch >= week_ago:
        age_days = max(0.0, (now - last_touch) / 86400.0)
        fresh_bonus = round(max(2.0, 18.0 - age_days * 2.2), 1)
    return round(base + recent_urges * 5.0 + fresh_bonus, 1)


def rate_item(storage_dir, item_id, token, stars):
    tok = normalize_token(token)
    iid = str(item_id or "").strip()
    s_val = int(stars or 0)
    if not tok or not iid or s_val < 1 or s_val > 5:
        return None
    p = _stats_path(storage_dir)
    with _STORE_LOCK:
        data, _ = _normalize_stats_data(_read_json(p, {"items": {}}))
        smap = data.setdefault("items", {})
        rec = smap.setdefault(iid, {"downloads": 0, "likes": 0, "likedBy": []})
        rmap = rec.setdefault("ratings", {})
        if not isinstance(rmap, dict):
            rmap = {}
            rec["ratings"] = rmap
        rmap[tok] = s_val
        _write_json(p, data)
        summary = compute_rating_summary(rec, caller_tok=tok)
        summary["hotScore"] = compute_hot_score(rec)
    return summary


def urge_item(storage_dir, item_id, actor_tok, owner_tok, item_name=""):
    tok = normalize_token(actor_tok)
    own = normalize_token(owner_tok)
    iid = str(item_id or "").strip()
    if not tok or not iid:
        return False, "请先绑定手表后再催更", {}
    if own and tok == own:
        return False, "不能催更自己的作品哦", {}
    now = int(time.time())
    p = _stats_path(storage_dir)
    with _STORE_LOCK:
        data, _ = _normalize_stats_data(_read_json(p, {"items": {}}))
        smap = data.setdefault("items", {})
        rec = smap.setdefault(iid, {"downloads": 0, "likes": 0, "likedBy": []})
        uby = rec.setdefault("urgeBy", {})
        if not isinstance(uby, dict):
            uby = {}
            rec["urgeBy"] = uby
        last_ts = int(uby.get(tok) or 0)
        if now - last_ts < 86400:
            rem_h = max(1, int((86400 - (now - last_ts) + 3599) // 3600))
            return False, f"24 小时内已催更过该作品（约 {rem_h} 小时后可再次催更）", {"urgeCount": int(rec.get("urgeCount") or 0)}
        uby[tok] = now
        rec["urgeCount"] = int(rec.get("urgeCount") or 0) + 1
        _write_json(p, data)
        ucnt = rec["urgeCount"]
        hscore = compute_hot_score(rec)
    if own:
        try:
            push_notification(
                storage_dir,
                own,
                "urge",
                actor_tok=tok,
                item_id=iid,
                item_name=str(item_name or iid),
                snippet=f"催更了你的作品「{item_name or iid}」，期待早日更新！",
            )
        except Exception:
            pass
    return True, "催更已送达作者的消息中心与催更专栏", {"urgeCount": ucnt, "hotScore": hscore}


def get_urge_notifications(storage_dir, target_tok, limit=60):
    tok = normalize_token(target_tok)
    if not tok:
        return [], 0
    data = _read_json(_notifications_path(storage_dir), {"byUser": {}})
    arr = list((data.get("byUser") or {}).get(tok) or [])
    watches = load_watches_map(storage_dir)
    urges = [x for x in arr if isinstance(x, dict) and str(x.get("type") or x.get("kind") or "") == "urge"]
    unread = sum(1 for x in urges if not x.get("read"))
    out = []
    for n in urges[:max(1, min(100, int(limit or 60)))]:
        atok = normalize_token(n.get("actorToken"))
        aw = watches.get(atok) if atok else None
        aprof = _public_profile_view(aw) if aw else {}
        out.append({
            "id": str(n.get("id") or ""),
            "kind": "urge",
            "actorToken": public_id_for_token(storage_dir, atok) if atok else "",
            "actorName": aprof.get("nickname") or n.get("actorName") or "表友",
            "actorAvatar": aprof.get("avatarUrl") or n.get("actorAvatar") or "",
            "itemId": str(n.get("itemId") or ""),
            "itemName": str(n.get("itemName") or ""),
            "snippet": str(n.get("snippet") or ""),
            "read": bool(n.get("read")),
            "createdAt": int(n.get("createdAt") or 0),
            "createdAtText": datetime.fromtimestamp(int(n.get("createdAt") or 0), CN_TZ).strftime("%Y-%m-%d %H:%M"),
        })
    return out, unread


def mark_urge_read(storage_dir, target_tok):
    tok = normalize_token(target_tok)
    if not tok:
        return 0
    p = _notifications_path(storage_dir)
    changed = 0
    with _STORE_LOCK:
        data = _read_json(p, {"byUser": {}})
        arr = (data.get("byUser") or {}).get(tok) or []
        for n in arr:
            if isinstance(n, dict) and str(n.get("type") or n.get("kind") or "") == "urge" and not n.get("read"):
                n["read"] = True
                changed += 1
        if changed:
            _write_json(p, data)
    return changed


def get_fav_counts_map(storage_dir):
    watches = load_watches_map(storage_dir)
    counts = {}
    for w in watches.values():
        for iid in (w.get("favorites") or []):
            k = str(iid or "")
            if k:
                counts[k] = counts.get(k, 0) + 1
    return counts


_UPLOAD_RATE = {}  # tok -> [ts, ...]


def check_upload_anti_flood(storage_dir, token, max_per_hour=15):
    tok = normalize_token(token)
    if not tok:
        return True, ""
    now = int(time.time())
    with _STORE_LOCK:
        arr = [ts for ts in _UPLOAD_RATE.get(tok, []) if now - ts < 3600]
        if len(arr) >= max_per_hour:
            return False, f"上传频率过高（每小时最多 {max_per_hour} 次），请稍后再试"
        arr.append(now)
        _UPLOAD_RATE[tok] = arr
    return True, ""


# ---------- Watch-Confirmed Token Login Flow (v4.5.0) ----------
_WATCH_LOGIN_REQS = {}   # req_id -> dict
_WATCH_LOGIN_RATE = {}   # tok -> [ts, ...]
_WATCH_LOGIN_LOCKS = {}  # tok -> lock_until_ts


def _mask_login_ip(ip):
    s = str(ip or "").strip()
    if not s:
        return "未知网络"
    parts = s.split(".")
    if len(parts) == 4:
        return f"{parts[0]}.{parts[1]}.*.*"
    if ":" in s:
        segs = s.split(":")
        return ":".join(segs[:3]) + ":*"
    return s[:16]


def _parse_ua_device(ua):
    s = str(ua or "")
    sl = s.lower()
    os_name = "桌面浏览器"
    if "iphone" in sl or "ipad" in sl:
        os_name = "iOS 移动设备"
    elif "android" in sl:
        os_name = "Android 移动设备"
    elif "windows" in sl:
        os_name = "Windows 电脑"
    elif "mac os" in sl or "macintosh" in sl:
        os_name = "Mac 电脑"
    elif "linux" in sl:
        os_name = "Linux 设备"
    br = ""
    if "edg/" in sl:
        br = "Edge"
    elif "micromessenger" in sl:
        br = "微信内置浏览器"
    elif "qq/" in sl or "mqqbrowser" in sl:
        br = "QQ浏览器"
    elif "chrome/" in sl:
        br = "Chrome"
    elif "firefox/" in sl:
        br = "Firefox"
    elif "safari/" in sl:
        br = "Safari"
    return f"{os_name}" + (f" · {br}" if br else "")


def create_watch_login_request(storage_dir, raw_token, ip="", user_agent="", ttl_sec=90):
    tok = normalize_token(raw_token)
    if len(tok) != 8:
        return False, "请输入完整的 8 位手表识别令牌码（例如 AB12-CD34）", None
    w = get_watch_by_token(storage_dir, tok)
    if not w:
        return False, "未找到该识别令牌对应的手表账号，请核对后重试", None
    now = int(time.time())
    with _STORE_LOCK:
        # Prune expired requests
        for k in list(_WATCH_LOGIN_REQS.keys()):
            if now - int(_WATCH_LOGIN_REQS[k].get("expiresAt") or 0) > 60:
                _WATCH_LOGIN_REQS.pop(k, None)
        lock_until = int(_WATCH_LOGIN_LOCKS.get(tok) or 0)
        if lock_until > now:
            rem = lock_until - now
            return False, f"手表端已拒绝并临时锁定授权请求，请 {rem} 秒后再试", None
        hist = [ts for ts in _WATCH_LOGIN_RATE.get(tok, []) if now - ts < 60]
        if len(hist) >= 2:
            return False, "请求过于频繁（60 秒内最多发起 2 次），请稍后再试", None
        hist.append(now)
        _WATCH_LOGIN_RATE[tok] = hist
        # Supersede any prior pending request for this token
        for r in _WATCH_LOGIN_REQS.values():
            if r.get("token") == tok and r.get("status") == "pending":
                r["status"] = "expired"
        req_id = "wlr_" + secrets.token_hex(8)
        prof = _public_profile_view(w)
        rec = {
            "reqId": req_id,
            "token": tok,
            "nickname": prof.get("nickname") or w.get("alias") or "Tovi 用户",
            "bindCode": f"{tok[:4]}-{tok[4:]}",
            "maskedIp": _mask_login_ip(ip),
            "deviceLabel": _parse_ua_device(user_agent),
            "status": "pending",
            "createdAt": now,
            "createdAtText": datetime.fromtimestamp(now, CN_TZ).strftime("%Y-%m-%d %H:%M:%S"),
            "expiresAt": now + max(30, min(int(ttl_sec or 90), 120)),
            "consumed": False,
        }
        _WATCH_LOGIN_REQS[req_id] = rec
    return True, "授权请求已发送，请在手表上打开 Tovi Play 并点击确认", {
        "reqId": req_id,
        "expiresIn": rec["expiresAt"] - now,
        "maskedIp": rec["maskedIp"],
        "deviceLabel": rec["deviceLabel"],
        "createdAtText": rec["createdAtText"],
    }


def get_pending_watch_login_request(storage_dir, watch_token):
    tok = normalize_token(watch_token)
    if not tok:
        return None
    now = int(time.time())
    with _STORE_LOCK:
        latest = None
        for r in _WATCH_LOGIN_REQS.values():
            if r.get("token") != tok:
                continue
            if r.get("status") == "pending":
                if now >= int(r.get("expiresAt") or 0):
                    r["status"] = "expired"
                    continue
                if not latest or r["createdAt"] > latest["createdAt"]:
                    latest = r
        if not latest:
            return None
        return {
            "reqId": latest["reqId"],
            "nickname": latest["nickname"],
            "bindCode": latest["bindCode"],
            "maskedIp": latest["maskedIp"],
            "deviceLabel": latest["deviceLabel"],
            "createdAtText": latest["createdAtText"],
            "remainingSec": max(1, int(latest["expiresAt"]) - now),
        }


def respond_watch_login_request(storage_dir, watch_token, req_id, approve=False, lock_5m=False):
    tok = normalize_token(watch_token)
    rid = str(req_id or "").strip()
    now = int(time.time())
    with _STORE_LOCK:
        r = _WATCH_LOGIN_REQS.get(rid)
        if not r or r.get("token") != tok:
            return False, "该登录请求不存在或已失效"
        if r.get("status") != "pending":
            return False, "该登录请求已处理或已过期"
        if now >= int(r.get("expiresAt") or 0):
            r["status"] = "expired"
            return False, "该登录请求已超时失效"
        if approve:
            r["status"] = "approved"
            r["respondedAt"] = now
            return True, "已授权网页端登录"
        r["status"] = "rejected"
        r["respondedAt"] = now
        if lock_5m:
            _WATCH_LOGIN_LOCKS[tok] = now + 300
            return True, "已拒绝登录并锁定授权请求 5 分钟"
        return True, "已拒绝本次网页端登录请求"


def poll_watch_login_request(storage_dir, req_id, raw_token=""):
    rid = str(req_id or "").strip()
    exp_tok = normalize_token(raw_token) if raw_token else ""
    now = int(time.time())
    with _STORE_LOCK:
        r = _WATCH_LOGIN_REQS.get(rid)
        if not r:
            return "expired", "登录请求不存在或已过期", None
        if exp_tok and r.get("token") != exp_tok:
            return "expired", "请求与令牌不匹配", None
        st = r.get("status") or "expired"
        if st == "pending" and now >= int(r.get("expiresAt") or 0):
            r["status"] = "expired"
            st = "expired"
        if st == "pending":
            return "pending", f"等待手表确认（剩余 {max(1, int(r['expiresAt']) - now)} 秒）", None
        if st == "rejected":
            return "rejected", "手表端已拒绝本次登录请求", None
        if st == "approved":
            if r.get("consumed"):
                return "expired", "该授权已使用，请重新发起", None
            r["consumed"] = True
            return "approved", "手表已确认授权", r.get("token")
        return "expired", "手表授权已超时，请确保手表已打开 Tovi Play 后重试", None


# ---------- Creator Dynamic Traffic & Analytics Engine (v5.0.0) ----------

def record_traffic_event(storage_dir, item_id, owner_tok, event_type, count=1):
    """Record daily creator traffic metrics (views/downloads/likes/comments/urges/ratings)."""
    iid = str(item_id or "").strip()
    ev = str(event_type or "").strip().lower()
    if not iid or ev not in ("views", "downloads", "likes", "comments", "urges", "ratings"):
        return
    day_key = datetime.now(CN_TZ).strftime("%Y-%m-%d")
    own = normalize_token(owner_tok) if owner_tok else ""
    p = _traffic_path(storage_dir)
    inc = max(1, int(count or 1))
    with _STORE_LOCK:
        data = _read_json(p, {"days": {}})
        days_map = data.setdefault("days", {})
        day_obj = days_map.setdefault(day_key, {"byItem": {}, "byOwner": {}})
        it_bucket = day_obj.setdefault("byItem", {}).setdefault(iid, {})
        it_bucket[ev] = int(it_bucket.get(ev) or 0) + inc
        if own:
            ow_bucket = day_obj.setdefault("byOwner", {}).setdefault(own, {})
            ow_bucket[ev] = int(ow_bucket.get(ev) or 0) + inc
        # Retain last 60 days only to keep file compact
        if len(days_map) > 60:
            for old_k in sorted(days_map.keys())[:-60]:
                days_map.pop(old_k, None)
        _write_json(p, data)
        if ev == "views":
            sp = _stats_path(storage_dir)
            sdata, _ = _normalize_stats_data(_read_json(sp, {"items": {}}))
            srec = sdata.setdefault("items", {}).setdefault(iid, {"downloads": 0, "likes": 0, "likedBy": []})
            srec["views"] = int(srec.get("views") or 0) + inc
            _write_json(sp, sdata)


def get_creator_analytics(storage_dir, owner_tok, owned_items, days=7):
    """Build 7-day or 30-day dynamic analytics report for a creator across Theme & RPK works."""
    tok = normalize_token(owner_tok)
    days = 30 if int(days or 7) >= 20 else 7
    now_dt = datetime.now(CN_TZ)
    date_keys = [(now_dt - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days - 1, -1, -1)]
    date_set = set(date_keys)

    traffic = _read_json(_traffic_path(storage_dir), {"days": {}}).get("days") or {}
    stats_map = get_all_stats(storage_dir)
    comments_map = get_comments_map(storage_dir)
    fb_map = get_all_feedback_summaries(storage_dir)
    fav_counts = get_fav_counts_map(storage_dir)

    owned_ids = {str(x.get("id") or "") for x in (owned_items or []) if x.get("id")}
    series_map = {dk: {"date": dk, "label": dk[5:], "views": 0, "downloads": 0, "likes": 0, "comments": 0, "urges": 0} for dk in date_keys}

    # Accumulate recorded daily events for all works owned by this creator
    for dk in date_keys:
        dobj = traffic.get(dk) or {}
        by_item = dobj.get("byItem") or {}
        for iid in owned_ids:
            rec = by_item.get(iid) or {}
            if not rec:
                continue
            row = series_map[dk]
            row["views"] += int(rec.get("views") or 0)
            row["downloads"] += int(rec.get("downloads") or 0)
            row["likes"] += int(rec.get("likes") or 0)
            row["comments"] += int(rec.get("comments") or 0)
            row["urges"] += int(rec.get("urges") or 0)

    # Also fold historical comment & urgeBy timestamps within range if daily log wasn't yet active then
    for iid in owned_ids:
        st = stats_map.get(iid) or {}
        uby = st.get("urgeBy") if isinstance(st.get("urgeBy"), dict) else {}
        for ts in uby.values():
            if not ts:
                continue
            dk = datetime.fromtimestamp(int(ts), CN_TZ).strftime("%Y-%m-%d")
            if dk in date_set and int(((traffic.get(dk) or {}).get("byItem") or {}).get(iid, {}).get("urges") or 0) == 0:
                series_map[dk]["urges"] += 1
        for c in (comments_map.get(iid) or []):
            ts = int(c.get("createdAt") or 0)
            if not ts:
                continue
            dk = datetime.fromtimestamp(ts, CN_TZ).strftime("%Y-%m-%d")
            if dk in date_set and int(((traffic.get(dk) or {}).get("byItem") or {}).get(iid, {}).get("comments") or 0) == 0:
                series_map[dk]["comments"] += 1

    works_out = []
    tot_views = 0
    tot_dls = 0
    tot_likes = 0
    tot_comments = 0
    tot_urges = 0
    tot_favs = 0
    rating_sum = 0.0
    rating_cnt = 0

    for it in (owned_items or []):
        iid = str(it.get("id") or "")
        if not iid:
            continue
        st = stats_map.get(iid) or {}
        fb = fb_map.get(iid) or {}
        fc = int(fav_counts.get(iid, 0))
        dls = int(st.get("downloads") or 0)
        lks = int(st.get("likes") or 0)
        cmts = len(comments_map.get(iid) or [])
        urges = int(st.get("urgeCount") or 0)
        views = max(int(st.get("views") or 0), dls + lks + cmts)
        rs = compute_rating_summary(st)
        hscore = compute_hot_score(st, fb=fb, fav_count=fc)

        # Period delta for this work
        p_views = p_dls = p_lks = p_cmts = p_urges = 0
        for dk in date_keys:
            rec = ((traffic.get(dk) or {}).get("byItem") or {}).get(iid) or {}
            p_views += int(rec.get("views") or 0)
            p_dls += int(rec.get("downloads") or 0)
            p_lks += int(rec.get("likes") or 0)
            p_cmts += int(rec.get("comments") or 0)
            p_urges += int(rec.get("urges") or 0)

        tot_views += views
        tot_dls += dls
        tot_likes += lks
        tot_comments += cmts
        tot_urges += urges
        tot_favs += fc
        if rs["ratingCount"] > 0:
            rating_sum += rs["ratingAvg"] * rs["ratingCount"]
            rating_cnt += rs["ratingCount"]

        works_out.append({
            "id": iid,
            "store": "rpk" if (it.get("store") == "rpk" or iid.startswith("rpk_")) else "theme",
            "category": str(it.get("rpkCategoryLabel") or it.get("category") or ""),
            "name": str(it.get("name") or iid),
            "thumbUrl": str(it.get("iconUrl") or it.get("previewUrl") or "/assets/logo_128.png"),
            "views": views,
            "downloads": dls,
            "likes": lks,
            "comments": cmts,
            "urges": urges,
            "favorites": fc,
            "ratingAvg": rs["ratingAvg"],
            "ratingCount": rs["ratingCount"],
            "hotScore": hscore,
            "periodViews": p_views,
            "periodDownloads": p_dls,
            "periodLikes": p_lks,
            "periodComments": p_cmts,
            "periodUrges": p_urges,
            "updatedAtText": str(it.get("updatedAtText") or it.get("createdAtText") or ""),
        })

    works_out.sort(key=lambda w: (w["urges"], w["hotScore"], w["downloads"], w["likes"]), reverse=True)
    series = [series_map[dk] for dk in date_keys]
    period_totals = {
        "views": sum(x["views"] for x in series),
        "downloads": sum(x["downloads"] for x in series),
        "likes": sum(x["likes"] for x in series),
        "comments": sum(x["comments"] for x in series),
        "urges": sum(x["urges"] for x in series),
    }

    return {
        "rangeDays": days,
        "worksCount": len(works_out),
        "totals": {
            "views": tot_views,
            "downloads": tot_dls,
            "likes": tot_likes,
            "comments": tot_comments,
            "urges": tot_urges,
            "favorites": tot_favs,
            "ratingAvg": round(rating_sum / rating_cnt, 1) if rating_cnt > 0 else 0.0,
            "ratingCount": rating_cnt,
        },
        "periodTotals": period_totals,
        "dailySeries": series,
        "works": works_out,
    }
