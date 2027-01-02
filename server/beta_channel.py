#!/usr/bin/env python3
"""
Tovi Play Creator Beta / Early-Access Channel Engine.
- Lets creators publish or toggle any Theme/DIY or RPK work into Beta mode:
  * Hidden from public catalogs, rankings, and uninvited users
  * Accessible ONLY to owner, admins, whitelisted watch tokens, or testers who redeemed the 8-char invite code
  * One-click graduate to public release (keeps exact itemId, comments, feedback, ratings, and history)
- Rate-limited invite code redemption to prevent brute-forcing.
"""
from datetime import datetime, timedelta, timezone
import json
import os
import re
import secrets
import threading
import time
import uuid

import watch_store

_LOCK = threading.Lock()
_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_REDEEM_RL: dict[str, list[float]] = {}
MAX_WHITELIST_TOKENS = 60


def _path(storage_dir: str) -> str:
    return os.path.join(storage_dir, "beta_channel.json")


def _fmt_cn(ts: int) -> str:
    if not ts:
        return ""
    return datetime.fromtimestamp(int(ts), tz=timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M")


def _gen_code() -> str:
    raw = "".join(secrets.choice(_ALPHABET) for _ in range(8))
    return raw[:4] + "-" + raw[4:]


def _norm_code(raw: str) -> str:
    s = re.sub(r"[^A-Z0-9]", "", str(raw or "").upper())
    return (s[:4] + "-" + s[4:8]) if len(s) == 8 else s


def _norm_whitelist(raw) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, str):
        parts = re.split(r"[\s,，;；]+", raw.strip())
    elif isinstance(raw, list):
        parts = [str(x or "").strip() for x in raw]
    else:
        parts = []
    out = []
    seen = set()
    for p in parts:
        t = watch_store.normalize_token(p)
        if t and len(t) >= 6 and t not in seen:
            seen.add(t)
            out.append(t)
            if len(out) >= MAX_WHITELIST_TOKENS:
                break
    return out


_BETA_CACHE = {}  # path -> (mtime_ns, size, parsed_dict)


def _load(storage_dir: str, readonly: bool = False) -> dict:
    p = _path(storage_dir)
    if not os.path.isfile(p):
        return {"works": {}}
    try:
        st_fs = os.stat(p)
        sig = (st_fs.st_mtime_ns, st_fs.st_size)
        cached = _BETA_CACHE.get(p)
        if cached and cached[0] == sig:
            return cached[1] if readonly else json.loads(json.dumps(cached[1], ensure_ascii=False))
        with open(p, "r", encoding="utf-8") as fp:
            d = json.load(fp)
        if isinstance(d, dict) and isinstance(d.get("works"), dict):
            _BETA_CACHE[p] = (sig, d)
            return d if readonly else json.loads(json.dumps(d, ensure_ascii=False))
    except Exception:
        pass
    return {"works": {}}


def _save(storage_dir: str, data: dict):
    os.makedirs(storage_dir, exist_ok=True)
    p = _path(storage_dir)
    tmp = f"{p}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
    with open(tmp, "wb") as fp:
        fp.write(json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8", errors="replace"))
    os.replace(tmp, p)
    _BETA_CACHE.pop(p, None)


def _unique_code(works: dict) -> str:
    used = {str(w.get("inviteCode") or "") for w in works.values() if isinstance(w, dict)}
    for _ in range(30):
        c = _gen_code()
        if c not in used:
            return c
    return _gen_code()


def enable_beta(
    storage_dir: str,
    item_id: str,
    item_kind: str,
    owner_token: str,
    whitelist_tokens=None,
    note: str = "",
) -> dict:
    iid = str(item_id or "").strip()
    own = watch_store.normalize_token(owner_token)
    kind = "rpk" if str(item_kind or "").lower() == "rpk" else "theme"
    wl = _norm_whitelist(whitelist_tokens)
    now = int(time.time())
    with _LOCK:
        st = _load(storage_dir)
        rec = st["works"].get(iid)
        if not isinstance(rec, dict):
            rec = {
                "itemId": iid,
                "itemKind": kind,
                "ownerToken": own,
                "enabled": True,
                "inviteCode": _unique_code(st["works"]),
                "whitelistTokens": wl,
                "testers": {},
                "note": str(note or "").strip()[:160],
                "createdAt": now,
                "createdAtText": _fmt_cn(now),
                "updatedAt": now,
                "updatedAtText": _fmt_cn(now),
                "graduatedAt": 0,
            }
        else:
            rec["itemKind"] = kind
            if own:
                rec["ownerToken"] = own
            rec["enabled"] = True
            if not rec.get("inviteCode"):
                rec["inviteCode"] = _unique_code(st["works"])
            if whitelist_tokens is not None:
                rec["whitelistTokens"] = wl
            if note:
                rec["note"] = str(note).strip()[:160]
            rec["updatedAt"] = now
            rec["updatedAtText"] = _fmt_cn(now)
        st["works"][iid] = rec
        _save(storage_dir, st)
        return _public_view(rec, viewer_token=own, is_admin=False)


def update_beta_config(
    storage_dir: str,
    item_id: str,
    owner_token: str,
    item_kind: str = "theme",
    enabled=None,
    whitelist_tokens=None,
    regenerate_code: bool = False,
    graduate: bool = False,
    note=None,
) -> tuple[bool, dict | str]:
    iid = str(item_id or "").strip()
    own = watch_store.normalize_token(owner_token)
    if not iid or not own:
        return False, "缺少作品或作者身份信息"
    now = int(time.time())
    with _LOCK:
        st = _load(storage_dir)
        rec = st["works"].get(iid)
        if not isinstance(rec, dict):
            if graduate or enabled is False:
                return True, {
                    "enabled": False,
                    "itemId": iid,
                    "itemKind": "rpk" if item_kind == "rpk" else "theme",
                    "isOwner": True,
                    "testerCount": 0,
                    "inviteCode": "",
                    "whitelistTokens": [],
                    "graduatedAt": now,
                }
            rec = {
                "itemId": iid,
                "itemKind": "rpk" if item_kind == "rpk" else "theme",
                "ownerToken": own,
                "enabled": True,
                "inviteCode": _unique_code(st["works"]),
                "whitelistTokens": _norm_whitelist(whitelist_tokens),
                "testers": {},
                "note": str(note or "").strip()[:160],
                "createdAt": now,
                "createdAtText": _fmt_cn(now),
                "updatedAt": now,
                "updatedAtText": _fmt_cn(now),
                "graduatedAt": 0,
            }
        else:
            rec_own = watch_store.normalize_token(rec.get("ownerToken"))
            if rec_own and rec_own != own:
                return False, "仅作品作者可管理内测通道配置"
            rec["ownerToken"] = own
            if graduate:
                rec["enabled"] = False
                rec["graduatedAt"] = now
                rec["graduatedAtText"] = _fmt_cn(now)
            elif enabled is not None:
                rec["enabled"] = bool(enabled)
                if rec["enabled"] and not rec.get("inviteCode"):
                    rec["inviteCode"] = _unique_code(st["works"])
            if whitelist_tokens is not None:
                rec["whitelistTokens"] = _norm_whitelist(whitelist_tokens)
            if regenerate_code:
                rec["inviteCode"] = _unique_code(st["works"])
            if note is not None:
                rec["note"] = str(note or "").strip()[:160]
            rec["updatedAt"] = now
            rec["updatedAtText"] = _fmt_cn(now)
        st["works"][iid] = rec
        _save(storage_dir, st)
        return True, _public_view(rec, viewer_token=own, is_admin=False)


def _public_view(rec: dict, viewer_token: str = "", is_admin: bool = False) -> dict:
    vtok = watch_store.normalize_token(viewer_token)
    own = watch_store.normalize_token(rec.get("ownerToken"))
    is_owner = bool(vtok and own and vtok == own)
    wl = list(rec.get("whitelistTokens") or [])
    testers = rec.get("testers") if isinstance(rec.get("testers"), dict) else {}
    is_wl = bool(vtok and vtok in wl)
    is_tester = bool(vtok and (vtok in testers or is_wl))
    enabled = bool(rec.get("enabled"))
    can_access = (not enabled) or is_owner or is_admin or is_tester
    out = {
        "enabled": enabled,
        "itemId": str(rec.get("itemId") or ""),
        "itemKind": str(rec.get("itemKind") or "theme"),
        "isOwner": is_owner,
        "isTester": is_tester,
        "isWhitelisted": is_wl,
        "canAccess": can_access,
        "testerCount": len(set(list(testers.keys()) + wl)),
        "note": str(rec.get("note") or ""),
        "updatedAtText": str(rec.get("updatedAtText") or ""),
        "graduatedAt": int(rec.get("graduatedAt") or 0),
        "graduatedAtText": str(rec.get("graduatedAtText") or ""),
    }
    if is_owner or is_admin:
        out["inviteCode"] = str(rec.get("inviteCode") or "")
        out["whitelistTokens"] = wl
        out["joinedTesters"] = list(testers.keys())[:100]
    return out


def get_beta_info(storage_dir: str, item_id: str, viewer_token: str = "", is_admin: bool = False) -> dict | None:
    iid = str(item_id or "").strip()
    if not iid:
        return None
    st = _load(storage_dir, readonly=True)
    rec = (st.get("works") or {}).get(iid)
    if not isinstance(rec, dict):
        return None
    return _public_view(rec, viewer_token=viewer_token, is_admin=is_admin)


def is_beta_hidden_for(storage_dir: str, item_id: str, viewer_token: str = "", is_admin: bool = False) -> bool:
    if is_admin:
        return False
    iid = str(item_id or "").strip()
    if not iid:
        return False
    st = _load(storage_dir, readonly=True)
    rec = (st.get("works") or {}).get(iid)
    if not isinstance(rec, dict) or not rec.get("enabled"):
        return False
    vtok = watch_store.normalize_token(viewer_token)
    if not vtok:
        return True
    if vtok == watch_store.normalize_token(rec.get("ownerToken")):
        return False
    if vtok in (rec.get("whitelistTokens") or []):
        return False
    testers = rec.get("testers") if isinstance(rec.get("testers"), dict) else {}
    if vtok in testers:
        return False
    return True


def _check_redeem_rl(key: str, limit: int = 15, window_sec: int = 300) -> tuple[bool, int]:
    now = time.time()
    k = str(key or "anon")
    arr = [t for t in _REDEEM_RL.get(k, []) if now - t < window_sec]
    if len(arr) >= limit:
        _REDEEM_RL[k] = arr
        return False, max(1, int(window_sec - (now - arr[0])))
    arr.append(now)
    _REDEEM_RL[k] = arr
    return True, 0


def redeem_beta_code(
    storage_dir: str,
    raw_code: str,
    tester_token: str,
    client_ip: str = "",
) -> tuple[bool, dict | str]:
    tok = watch_store.normalize_token(tester_token)
    if not tok:
        return False, "请先绑定手表后再输入内测邀请码"
    code = _norm_code(raw_code)
    if len(code) < 8:
        return False, "请输入完整的 8 位内测邀请码（如 ABCD-1234）"
    now = int(time.time())
    with _LOCK:
        ok_rl, retry_s = _check_redeem_rl(f"{client_ip}|{tok}")
        if not ok_rl:
            return False, f"尝试次数过多，请 {retry_s} 秒后再试"
        st = _load(storage_dir)
        hit = None
        for rec in (st.get("works") or {}).values():
            if isinstance(rec, dict) and rec.get("enabled") and _norm_code(rec.get("inviteCode") or "") == code:
                hit = rec
                break
        if not hit:
            return False, "内测邀请码无效，或该作品已结束内测/已转正公开"
        testers = hit.setdefault("testers", {})
        already = tok in testers or tok == watch_store.normalize_token(hit.get("ownerToken"))
        if tok not in testers and tok != watch_store.normalize_token(hit.get("ownerToken")):
            testers[tok] = {"joinedAt": now, "joinedAtText": _fmt_cn(now), "via": "code"}
            _save(storage_dir, st)
        return True, {
            "itemId": str(hit.get("itemId") or ""),
            "itemKind": str(hit.get("itemKind") or "theme"),
            "ownerToken": str(hit.get("ownerToken") or ""),
            "alreadyJoined": already,
            "note": str(hit.get("note") or ""),
            "joinedAtText": _fmt_cn(now),
        }


def list_beta_for_user(storage_dir: str, user_token: str) -> dict:
    tok = watch_store.normalize_token(user_token)
    if not tok:
        return {"owned": [], "joined": []}
    st = _load(storage_dir, readonly=True)
    owned = []
    joined = []
    for rec in (st.get("works") or {}).values():
        if not isinstance(rec, dict) or not rec.get("enabled"):
            continue
        own = watch_store.normalize_token(rec.get("ownerToken"))
        wl = list(rec.get("whitelistTokens") or [])
        testers = rec.get("testers") if isinstance(rec.get("testers"), dict) else {}
        view = _public_view(rec, viewer_token=tok, is_admin=False)
        if own == tok:
            owned.append(view)
        elif tok in testers or tok in wl:
            joined.append(view)
    owned.sort(key=lambda x: str(x.get("updatedAtText") or ""), reverse=True)
    joined.sort(key=lambda x: str(x.get("updatedAtText") or ""), reverse=True)
    return {"owned": owned, "joined": joined}
