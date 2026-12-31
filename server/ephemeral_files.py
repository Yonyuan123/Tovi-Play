#!/usr/bin/env python3
"""
Tovi Play - 30-Minute Ephemeral Watch File Transfer Engine (v5.7.0)
- Strictly bound to ownerToken (zero public pickup codes, zero static exposure)
- Hard 30-minute TTL (1800s) with dual-layer shredding (lazy expiry + 60s background reaper)
- Mandatory 5-minute One-Time Auth Code for sensitive/system directories & files
- Supports both C++ multipart streaming upload & 96KB Base64 chunked fallback
"""
import asyncio
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import shutil
import time
import urllib.parse
import uuid

from aiohttp import web

import code_beautifier

TTL_SECONDS = 1800                 # 30 minutes hard lifetime
SENSITIVE_CODE_TTL = 300           # 5 minutes hard lifetime for one-time dangerous auth code
MAX_FILE_BYTES = 15 * 1024 * 1024  # 15 MB per file
MAX_FILES_PER_USER = 10
MAX_TOTAL_BYTES_PER_USER = 60 * 1024 * 1024
STAGE_TIMEOUT_SECONDS = 900        # 15 min stale incomplete chunk cleanup
MAX_AUTH_FAILS = 5
CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"

SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{8,48}$")
SENSITIVE_PATH_PATTERNS = (
    "/quickapp/system",
    "\\quickapp\\system",
    "package.json",
    "com.xtc.",
    "com.tovi.themestore",
    "kvstore",
    ".tovi_sec_lock",
    "/quickapp/data/",
    "\\quickapp\\data\\",
)
SENSITIVE_EXTS = (".key", ".pem", ".p12", ".jks", ".db", ".sqlite", ".sqlite3", ".env", ".keystore")
TEXT_PREVIEW_EXTS = (
    ".txt", ".json", ".js", ".ts", ".mjs", ".cjs", ".css", ".ux", ".html", ".htm",
    ".xml", ".svg", ".md", ".log", ".ini", ".cfg", ".conf", ".yaml", ".yml", ".toml",
    ".csv", ".tsv", ".sh", ".bat", ".py", ".c", ".h", ".cpp", ".java", ".properties",
    ".bak", ".srt", ".lrc", ".gitignore",
)
IMAGE_PREVIEW_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".ico")


def _norm_tok(tok: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]", "", str(tok or "").strip().upper())[:48]


def _root_dir(storage_dir: str) -> str:
    return os.path.join(storage_dir, "ephemeral_drop")


def _stage_root(storage_dir: str) -> str:
    return os.path.join(storage_dir, "ephemeral_drop", "_staging")


def _user_dir(storage_dir: str, owner_tok: str) -> str:
    return os.path.join(_root_dir(storage_dir), _norm_tok(owner_tok))


def _sanitize_filename(name: str) -> str:
    raw = str(name or "").replace("\\", "/").split("/")[-1].strip()
    raw = re.sub(r'[\x00-\x1f\x7f<>:"/\\|?*]', "_", raw)
    if not raw or raw in (".", ".."):
        raw = "watch_file.bin"
    return raw[:120]


def _detect_sensitive(source_path: str, filename: str, client_flag: bool = False) -> tuple[bool, str]:
    sp = str(source_path or "").replace("\\", "/").lower()
    fn = str(filename or "").strip().lower()
    reasons = []
    if client_flag:
        reasons.append("手表标记为受保护/高危目录")
    for pat in SENSITIVE_PATH_PATTERNS:
        if pat in sp or pat in fn:
            reasons.append(f"命中受控路径({pat.strip('/')})")
            break
    for ext in SENSITIVE_EXTS:
        if fn.endswith(ext):
            reasons.append(f"敏感文件类型({ext})")
            break
    return (len(reasons) > 0), ("；".join(reasons) if reasons else "")


def _gen_one_time_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


def _hash_auth_code(file_id: str, code: str) -> str:
    clean = str(code or "").strip().upper()
    return hashlib.sha256(f"TVP_EPH_AUTH|{file_id}|{clean}".encode("utf-8")).hexdigest()


def _content_disposition(filename: str) -> str:
    safe_ascii = re.sub(r"[^A-Za-z0-9._-]", "_", filename) or "watch_file.bin"
    if not safe_ascii[0].isalnum():
        safe_ascii = "f_" + safe_ascii
    encoded = urllib.parse.quote(filename, safe="")
    return f'attachment; filename="{safe_ascii}"; filename*=UTF-8\'\'{encoded}'


def _guess_mime(filename: str) -> str:
    low = str(filename or "").lower()
    if low.endswith((".json", ".js", ".css", ".ux", ".md", ".log", ".ini", ".cfg", ".yaml", ".yml", ".toml", ".lrc", ".srt")):
        return "text/plain; charset=utf-8"
    if low.endswith(".rpk"):
        return "application/octet-stream"
    mt, _ = mimetypes.guess_type(low)
    return mt or "application/octet-stream"


def _can_inline_preview(filename: str, size_bytes: int, is_sensitive: bool) -> str:
    if is_sensitive:
        return ""
    low = str(filename or "").lower()
    if low.endswith(IMAGE_PREVIEW_EXTS) and size_bytes <= 8 * 1024 * 1024:
        return "image"
    if low.endswith(TEXT_PREVIEW_EXTS) and size_bytes <= 512 * 1024:
        return "text"
    return ""


def _shred_dir(dpath: str):
    if not dpath or not os.path.exists(dpath):
        return
    try:
        shutil.rmtree(dpath, ignore_errors=True)
    except Exception:
        pass


def _load_meta(fdir: str):
    mp = os.path.join(fdir, "meta.json")
    if not os.path.isfile(mp):
        return None
    try:
        with open(mp, "r", encoding="utf-8") as fp:
            return json.load(fp)
    except Exception:
        return None


def _save_meta(fdir: str, meta: dict):
    mp = os.path.join(fdir, "meta.json")
    tmp = mp + f".{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as fp:
        json.dump(meta, fp, ensure_ascii=False)
    os.replace(tmp, mp)


def sweep_expired(storage_dir: str, now_ts: float | None = None) -> dict:
    """Physically shred all expired ephemeral files & stale incomplete chunk stages."""
    now = float(now_ts if now_ts is not None else time.time())
    root = _root_dir(storage_dir)
    removed_files = 0
    removed_stages = 0
    if not os.path.isdir(root):
        return {"removedFiles": 0, "removedStages": 0}

    # 1. Clean stale chunked staging dirs
    sroot = _stage_root(storage_dir)
    if os.path.isdir(sroot):
        for sid in list(os.listdir(sroot)):
            sdir = os.path.join(sroot, sid)
            if not os.path.isdir(sdir):
                continue
            try:
                m = _load_meta(sdir)
                ts = float((m or {}).get("updatedAt") or (m or {}).get("createdAt") or os.path.getmtime(sdir))
                if (now - ts) >= STAGE_TIMEOUT_SECONDS:
                    _shred_dir(sdir)
                    removed_stages += 1
            except Exception:
                pass

    # 2. Clean expired user ephemeral files
    for uname in list(os.listdir(root)):
        if uname == "_staging":
            continue
        udir = os.path.join(root, uname)
        if not os.path.isdir(udir):
            continue
        alive = 0
        for fid in list(os.listdir(udir)):
            fdir = os.path.join(udir, fid)
            if not os.path.isdir(fdir):
                continue
            m = _load_meta(fdir)
            exp = float((m or {}).get("expiresAt") or 0)
            if not m or exp <= now or not os.path.isfile(os.path.join(fdir, "data.bin")):
                _shred_dir(fdir)
                removed_files += 1
            else:
                alive += 1
        if alive == 0:
            try:
                os.rmdir(udir)
            except Exception:
                pass
    return {"removedFiles": removed_files, "removedStages": removed_stages}


def _check_user_quota(storage_dir: str, owner_tok: str, incoming_bytes: int, now_ts: float) -> tuple[bool, str]:
    udir = _user_dir(storage_dir, owner_tok)
    if not os.path.isdir(udir):
        return True, ""
    cnt = 0
    tot = 0
    for fid in list(os.listdir(udir)):
        fdir = os.path.join(udir, fid)
        if not os.path.isdir(fdir):
            continue
        m = _load_meta(fdir)
        if not m or float(m.get("expiresAt") or 0) <= now_ts:
            _shred_dir(fdir)
            continue
        cnt += 1
        tot += int(m.get("sizeBytes") or 0)
    if cnt >= MAX_FILES_PER_USER:
        return False, f"当前暂存区已满（上限 {MAX_FILES_PER_USER} 个文件），请先在官网删除旧文件或等待过期"
    if (tot + incoming_bytes) > MAX_TOTAL_BYTES_PER_USER:
        return False, "当前暂存总容量已达 60MB 上限，请先在官网清理部分文件"
    return True, ""


def _finalize_record(storage_dir: str, owner_tok: str, temp_bin_path: str, filename: str, source_path: str, client_sensitive: bool) -> tuple[bool, dict | str]:
    now = time.time()
    sz = os.path.getsize(temp_bin_path) if os.path.isfile(temp_bin_path) else 0
    if sz <= 0:
        return False, "上传文件内容为空"
    if sz > MAX_FILE_BYTES:
        return False, "单文件不能超过 15MB"
    ok_q, err_q = _check_user_quota(storage_dir, owner_tok, sz, now)
    if not ok_q:
        return False, err_q

    clean_name = _sanitize_filename(filename)
    is_sens, sens_reason = _detect_sensitive(source_path, clean_name, client_flag=client_sensitive)
    fid = "eph_" + uuid.uuid4().hex[:14]
    fdir = os.path.join(_user_dir(storage_dir, owner_tok), fid)
    os.makedirs(fdir, exist_ok=True)
    dst_bin = os.path.join(fdir, "data.bin")
    shutil.move(temp_bin_path, dst_bin)

    orig_sz = int(sz)
    auto_formatted = False
    format_kind = ""
    try:
        if orig_sz <= code_beautifier.MAX_BEAUTIFY_BYTES:
            with open(dst_bin, "rb") as rf:
                raw_bytes = rf.read()
            fmt_bytes, did_fmt, f_kind = code_beautifier.smart_beautify_bytes(raw_bytes, clean_name)
            if did_fmt and fmt_bytes:
                raw_backup = os.path.join(fdir, "data_raw.bin")
                with open(raw_backup, "wb") as bf:
                    bf.write(raw_bytes)
                with open(dst_bin, "wb") as wf:
                    wf.write(fmt_bytes)
                sz = len(fmt_bytes)
                auto_formatted = True
                format_kind = f_kind
    except Exception:
        pass

    one_time_code = ""
    auth_hash = ""
    auth_exp = 0
    if is_sens:
        one_time_code = _gen_one_time_code()
        auth_hash = _hash_auth_code(fid, one_time_code)
        auth_exp = int(now) + SENSITIVE_CODE_TTL

    meta = {
        "fileId": fid,
        "ownerToken": _norm_tok(owner_tok),
        "filename": clean_name,
        "sourcePath": str(source_path or "")[:240],
        "sizeBytes": int(sz),
        "originalSizeBytes": orig_sz,
        "autoFormatted": auto_formatted,
        "formatKind": format_kind,
        "mimeType": _guess_mime(clean_name),
        "createdAt": int(now),
        "expiresAt": int(now) + TTL_SECONDS,
        "isSensitive": bool(is_sens),
        "sensitiveReason": sens_reason,
        "authCodeHash": auth_hash,
        "authCodeExpiresAt": auth_exp,
        "authCodeUsed": False,
        "authFailCount": 0,
        "downloads": 0,
    }
    _save_meta(fdir, meta)

    pub = _public_item_view(meta, now)
    res = {"ok": True, "item": pub}
    if one_time_code:
        # Returned ONLY ONCE on creation; never stored in plaintext or returned by /list!
        res["oneTimeAuthCode"] = one_time_code
        res["authCodeTtlSeconds"] = SENSITIVE_CODE_TTL
    return True, res


def _public_item_view(meta: dict, now_ts: float) -> dict:
    rem = max(0, int(meta.get("expiresAt", 0) - now_ts))
    is_sens = bool(meta.get("isSensitive"))
    auth_rem = max(0, int(meta.get("authCodeExpiresAt", 0) - now_ts)) if is_sens else 0
    return {
        "fileId": meta["fileId"],
        "filename": meta["filename"],
        "sourcePath": meta.get("sourcePath") or "",
        "sizeBytes": int(meta.get("sizeBytes") or 0),
        "mimeType": meta.get("mimeType") or "application/octet-stream",
        "createdAt": int(meta.get("createdAt") or 0),
        "expiresAt": int(meta.get("expiresAt") or 0),
        "remainingSeconds": rem,
        "isSensitive": is_sens,
        "sensitiveReason": meta.get("sensitiveReason") or "",
        "authCodeRemainingSeconds": auth_rem,
        "authCodeUsed": bool(meta.get("authCodeUsed")),
        "authCodeLocked": int(meta.get("authFailCount") or 0) >= MAX_AUTH_FAILS,
        "downloads": int(meta.get("downloads") or 0),
        "autoFormatted": bool(meta.get("autoFormatted")),
        "formatKind": str(meta.get("formatKind") or ""),
        "previewKind": _can_inline_preview(meta["filename"], int(meta.get("sizeBytes") or 0), is_sens),
    }


def register_ephemeral_routes(app, deps):
    _sd = deps["storage_dir"]
    _check_actor_auth = deps["check_actor_auth"]

    def _get_owned_file(owner_tok: str, file_id: str):
        fid = str(file_id or "").strip()
        if not SAFE_ID_RE.match(fid):
            return None, None, web.json_response({"ok": False, "error": "无效文件标识"}, status=400)
        fdir = os.path.join(_user_dir(_sd(), owner_tok), fid)
        meta = _load_meta(fdir)
        bin_p = os.path.join(fdir, "data.bin")
        if not meta or not os.path.isfile(bin_p):
            return None, None, web.json_response({"ok": False, "error": "文件不存在或已销毁"}, status=404)
        if _norm_tok(meta.get("ownerToken")) != _norm_tok(owner_tok):
            return None, None, web.json_response({"ok": False, "error": "无权访问该文件"}, status=403)
        now = time.time()
        if float(meta.get("expiresAt") or 0) <= now:
            _shred_dir(fdir)
            return None, None, web.json_response({"ok": False, "error": "文件已超过 30 分钟有效期并已永久粉碎"}, status=410)
        return fdir, meta, None

    def _verify_sensitive_code(fdir: str, meta: dict, raw_code: str, consume: bool = False):
        if not meta.get("isSensitive"):
            return True, None
        now = time.time()
        if meta.get("authCodeUsed"):
            return False, web.json_response({"ok": False, "requireAuthCode": True, "error": "该高危文件一次性授权码已使用失效，请在手表重新上传"}, status=403)
        if float(meta.get("authCodeExpiresAt") or 0) <= now:
            return False, web.json_response({"ok": False, "requireAuthCode": True, "error": "该高危文件 5 分钟授权码已过期，请在手表重新上传获取新授权码"}, status=403)
        if int(meta.get("authFailCount") or 0) >= MAX_AUTH_FAILS:
            return False, web.json_response({"ok": False, "requireAuthCode": True, "error": "授权码错误次数过多已锁定，请销毁并在手表重传"}, status=403)
        code = str(raw_code or "").strip().upper()
        if not code:
            return False, web.json_response({"ok": False, "requireAuthCode": True, "error": "该文件来自受保护/高危目录，请输入手表端 6 位一次性授权码"}, status=403)
        want_hash = str(meta.get("authCodeHash") or "")
        got_hash = _hash_auth_code(meta["fileId"], code)
        if not want_hash or not hmac.compare_digest(want_hash, got_hash):
            meta["authFailCount"] = int(meta.get("authFailCount") or 0) + 1
            _save_meta(fdir, meta)
            left = max(0, MAX_AUTH_FAILS - int(meta["authFailCount"]))
            return False, web.json_response({"ok": False, "requireAuthCode": True, "error": f"授权码不正确（剩余 {left} 次机会）"}, status=403)
        if consume:
            meta["authCodeUsed"] = True
            meta["downloads"] = int(meta.get("downloads") or 0) + 1
            _save_meta(fdir, meta)
        return True, None

    async def handle_upload_multipart(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        reader = await request.multipart()
        filename = ""
        source_path = ""
        client_sensitive = False
        tmp_dir = os.path.join(_stage_root(_sd()), "mp_" + uuid.uuid4().hex[:12])
        os.makedirs(tmp_dir, exist_ok=True)
        tmp_bin = os.path.join(tmp_dir, "upload.bin")
        written = 0
        try:
            while True:
                part = await reader.next()
                if part is None:
                    break
                pname = str(part.name or "")
                if pname == "file":
                    if part.filename and not filename:
                        filename = part.filename
                    with open(tmp_bin, "wb") as fp:
                        while True:
                            chunk = await part.read_chunk(65536)
                            if not chunk:
                                break
                            written += len(chunk)
                            if written > MAX_FILE_BYTES:
                                return web.json_response({"ok": False, "error": "单文件超过 15MB 上限"}, status=413)
                            fp.write(chunk)
                elif pname == "filename":
                    filename = (await part.text()).strip()
                elif pname == "sourcePath":
                    source_path = (await part.text()).strip()
                elif pname == "sensitive":
                    client_sensitive = (await part.text()).strip().lower() in ("1", "true", "yes")
            if written <= 0 or not os.path.isfile(tmp_bin):
                return web.json_response({"ok": False, "error": "未收到上传文件数据"}, status=400)
            ok, res = await asyncio.to_thread(
                _finalize_record, _sd(), tok, tmp_bin, filename or "watch_file.bin", source_path, client_sensitive
            )
            if not ok:
                return web.json_response({"ok": False, "error": str(res)}, status=400)
            return web.json_response(res)
        finally:
            _shred_dir(tmp_dir)

    async def handle_chunk_init(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "JSON 格式错误"}, status=400)
        filename = _sanitize_filename(body.get("filename") or "watch_file.bin")
        source_path = str(body.get("sourcePath") or "")[:240]
        total_size = int(body.get("totalSize") or 0)
        client_sensitive = bool(body.get("sensitive"))
        if total_size < 0 or total_size > MAX_FILE_BYTES:
            return web.json_response({"ok": False, "error": "单文件不能超过 15MB"}, status=413)
        ok_q, err_q = _check_user_quota(_sd(), tok, total_size, time.time())
        if not ok_q:
            return web.json_response({"ok": False, "error": err_q}, status=400)
        sid = "es_" + uuid.uuid4().hex[:14]
        sdir = os.path.join(_stage_root(_sd()), sid)
        os.makedirs(sdir, exist_ok=True)
        now = int(time.time())
        _save_meta(sdir, {
            "stageId": sid,
            "ownerToken": _norm_tok(tok),
            "filename": filename,
            "sourcePath": source_path,
            "totalSize": total_size,
            "clientSensitive": client_sensitive,
            "received": 0,
            "createdAt": now,
            "updatedAt": now,
        })
        return web.json_response({"ok": True, "stageId": sid, "maxBytes": MAX_FILE_BYTES})

    async def handle_chunk_append(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "JSON 格式错误"}, status=400)
        sid = str(body.get("stageId") or "").strip()
        if not SAFE_ID_RE.match(sid):
            return web.json_response({"ok": False, "error": "无效分片会话"}, status=400)
        sdir = os.path.join(_stage_root(_sd()), sid)
        meta = _load_meta(sdir)
        if not meta or _norm_tok(meta.get("ownerToken")) != _norm_tok(tok):
            return web.json_response({"ok": False, "error": "分片会话不存在或已过期"}, status=404)
        b64 = str(body.get("dataBase64") or "")
        if not b64:
            return web.json_response({"ok": False, "error": "空分片数据"}, status=400)
        try:
            raw = base64.b64decode(b64)
        except Exception:
            return web.json_response({"ok": False, "error": "Base64 解码失败"}, status=400)
        part_p = os.path.join(sdir, "upload.bin")
        cur_sz = os.path.getsize(part_p) if os.path.isfile(part_p) else 0
        if (cur_sz + len(raw)) > MAX_FILE_BYTES:
            _shred_dir(sdir)
            return web.json_response({"ok": False, "error": "累计大小超过 15MB 上限"}, status=413)
        with open(part_p, "ab") as fp:
            fp.write(raw)
        meta["received"] = cur_sz + len(raw)
        meta["updatedAt"] = int(time.time())
        _save_meta(sdir, meta)
        return web.json_response({"ok": True, "received": meta["received"]})

    async def handle_chunk_commit(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "JSON 格式错误"}, status=400)
        sid = str(body.get("stageId") or "").strip()
        if not SAFE_ID_RE.match(sid):
            return web.json_response({"ok": False, "error": "无效分片会话"}, status=400)
        sdir = os.path.join(_stage_root(_sd()), sid)
        meta = _load_meta(sdir)
        part_p = os.path.join(sdir, "upload.bin")
        if not meta or _norm_tok(meta.get("ownerToken")) != _norm_tok(tok) or not os.path.isfile(part_p):
            return web.json_response({"ok": False, "error": "分片会话不存在或未上传数据"}, status=404)
        try:
            ok, res = await asyncio.to_thread(
                _finalize_record,
                _sd(),
                tok,
                part_p,
                meta.get("filename") or "watch_file.bin",
                meta.get("sourcePath") or "",
                bool(meta.get("clientSensitive")),
            )
            if not ok:
                return web.json_response({"ok": False, "error": str(res)}, status=400)
            return web.json_response(res)
        finally:
            _shred_dir(sdir)

    async def handle_list(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        now = time.time()
        udir = _user_dir(_sd(), tok)
        items = []
        total_bytes = 0
        if os.path.isdir(udir):
            for fid in list(os.listdir(udir)):
                fdir = os.path.join(udir, fid)
                if not os.path.isdir(fdir):
                    continue
                m = _load_meta(fdir)
                if not m or float(m.get("expiresAt") or 0) <= now or not os.path.isfile(os.path.join(fdir, "data.bin")):
                    _shred_dir(fdir)
                    continue
                items.append(_public_item_view(m, now))
                total_bytes += int(m.get("sizeBytes") or 0)
        items.sort(key=lambda x: x["createdAt"], reverse=True)
        return web.json_response({
            "ok": True,
            "items": items,
            "quota": {
                "usedFiles": len(items),
                "maxFiles": MAX_FILES_PER_USER,
                "usedBytes": total_bytes,
                "maxBytes": MAX_TOTAL_BYTES_PER_USER,
                "maxFileBytes": MAX_FILE_BYTES,
                "ttlSeconds": TTL_SECONDS,
                "sensitiveCodeTtlSeconds": SENSITIVE_CODE_TTL,
            },
            "serverTime": int(now),
        })

    async def handle_download(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        fid = request.match_info.get("file_id", "")
        fdir, meta, ferr = _get_owned_file(tok, fid)
        if ferr:
            return ferr
        code = request.headers.get("X-Ephemeral-Auth-Code") or request.query.get("code") or ""
        ok_c, cerr = _verify_sensitive_code(fdir, meta, code, consume=True)
        if not ok_c:
            return cerr
        if not meta.get("isSensitive"):
            meta["downloads"] = int(meta.get("downloads") or 0) + 1
            _save_meta(fdir, meta)
        want_raw = str(request.query.get("raw") or "").strip().lower() in ("1", "true", "yes")
        raw_p = os.path.join(fdir, "data_raw.bin")
        bin_p = raw_p if (want_raw and os.path.isfile(raw_p)) else os.path.join(fdir, "data.bin")
        resp = web.FileResponse(bin_p)
        resp.headers["Content-Type"] = "application/octet-stream"
        resp.headers["Content-Disposition"] = _content_disposition(meta["filename"])
        resp.headers["Cache-Control"] = "no-store, private"
        resp.headers["X-Content-Type-Options"] = "nosniff"
        if meta.get("autoFormatted") and not want_raw:
            resp.headers["X-Tovi-Auto-Formatted"] = "1"
        return resp

    async def handle_preview(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        fid = request.match_info.get("file_id", "")
        fdir, meta, ferr = _get_owned_file(tok, fid)
        if ferr:
            return ferr
        if meta.get("isSensitive"):
            return web.json_response({"ok": False, "requireAuthCode": True, "error": "高危目录受控文件禁止直接在线预览，请使用手表 5 分钟一次性授权码下载"}, status=403)
        kind = _can_inline_preview(meta["filename"], int(meta.get("sizeBytes") or 0), False)
        if not kind:
            return web.json_response({"ok": False, "error": "该格式或体积不支持在线预览，请直接下载"}, status=415)
        bin_p = os.path.join(fdir, "data.bin")
        if kind == "text":
            with open(bin_p, "rb") as fp:
                raw = fp.read(512 * 1024)
            txt = raw.decode("utf-8", errors="replace")
            return web.json_response({"ok": True, "kind": "text", "filename": meta["filename"], "text": txt})
        resp = web.FileResponse(bin_p)
        resp.headers["Content-Type"] = _guess_mime(meta["filename"])
        resp.headers["Cache-Control"] = "no-store, private"
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self' data:;"
        return resp

    async def handle_delete(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        fid = request.match_info.get("file_id", "")
        if not SAFE_ID_RE.match(str(fid or "")):
            return web.json_response({"ok": False, "error": "无效文件标识"}, status=400)
        fdir = os.path.join(_user_dir(_sd(), tok), fid)
        if os.path.isdir(fdir):
            _shred_dir(fdir)
        return web.json_response({"ok": True, "deleted": True})

    async def _reaper_loop():
        while True:
            try:
                await asyncio.to_thread(sweep_expired, _sd())
            except Exception:
                pass
            await asyncio.sleep(60)

    async def _on_startup(a):
        a["_ephemeral_reaper"] = asyncio.create_task(_reaper_loop())

    async def _on_cleanup(a):
        t = a.get("_ephemeral_reaper")
        if t:
            t.cancel()
            try:
                await t
            except (asyncio.CancelledError, Exception):
                pass

    app.on_startup.append(_on_startup)
    app.on_cleanup.append(_on_cleanup)

    app.router.add_post("/api/v1/ephemeral/upload", handle_upload_multipart)
    app.router.add_post("/api/v1/ephemeral/chunk-init", handle_chunk_init)
    app.router.add_post("/api/v1/ephemeral/chunk", handle_chunk_append)
    app.router.add_post("/api/v1/ephemeral/commit", handle_chunk_commit)
    app.router.add_get("/api/v1/ephemeral/list", handle_list)
    app.router.add_get("/api/v1/ephemeral/{file_id}/download", handle_download)
    app.router.add_get("/api/v1/ephemeral/{file_id}/preview", handle_preview)
    app.router.add_delete("/api/v1/ephemeral/{file_id}", handle_delete)
