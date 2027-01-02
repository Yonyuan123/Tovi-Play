#!/usr/bin/env python3
"""
Pure-stdlib Object Storage uploader & reader for Tovi Theme Store.
Supports:
  1. S3-compatible / S3 Object Storage (AWS Signature V4):
     TOVI_S3_BUCKET, TOVI_S3_REGION (default cn-east-1), TOVI_S3_ACCESS_KEY,
     TOVI_S3_SECRET_KEY, TOVI_S3_ENDPOINT (default https://s3.example.com),
     TOVI_S3_ADDRESSING_STYLE (virtual|path), TOVI_S3_PREFIX
  2. Tencent Cloud COS V5 XML API:
     TOVI_COS_BUCKET, TOVI_COS_REGION, TOVI_COS_SECRET_ID, TOVI_COS_SECRET_KEY, TOVI_COS_PREFIX
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import hmac
import mimetypes
import os
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET


def _get_cos_config():
    bucket = (os.environ.get("TOVI_COS_BUCKET") or "").strip()
    region = (os.environ.get("TOVI_COS_REGION") or "").strip()
    secret_id = (os.environ.get("TOVI_COS_SECRET_ID") or "").strip()
    secret_key = (os.environ.get("TOVI_COS_SECRET_KEY") or "").strip()
    prefix = (os.environ.get("TOVI_COS_PREFIX") or "z").strip().strip("/")
    return bucket, region, secret_id, secret_key, prefix


def _get_s3_config():
    bucket = (os.environ.get("TOVI_S3_BUCKET") or "").strip()
    region = (os.environ.get("TOVI_S3_REGION") or "cn-east-1").strip()
    access_key = (os.environ.get("TOVI_S3_ACCESS_KEY") or "").strip()
    secret_key = (os.environ.get("TOVI_S3_SECRET_KEY") or "").strip()
    endpoint = (os.environ.get("TOVI_S3_ENDPOINT") or "https://s3.example.com").strip().rstrip("/")
    style = (os.environ.get("TOVI_S3_ADDRESSING_STYLE") or "virtual").strip().lower()
    if style not in ("virtual", "path"):
        style = "virtual"
    prefix = (os.environ.get("TOVI_S3_PREFIX") or os.environ.get("TOVI_COS_PREFIX") or "z").strip().strip("/")
    return bucket, region, access_key, secret_key, endpoint, style, prefix


def s3_enabled() -> bool:
    bucket, region, ak, sk, endpoint, _, _ = _get_s3_config()
    return bool(bucket and region and ak and sk and endpoint)


def s3_is_private() -> bool:
    return (os.environ.get("TOVI_S3_PRIVATE") or "").strip() == "1"


def s3_public_url_for_key(object_key: str) -> str:
    if not s3_enabled():
        return ""
    sb, _, _, _, se, st, _ = _get_s3_config()
    return _s3_public_url(se, sb, str(object_key or "").lstrip("/"), st)


_S3_PUB_LOCK = threading.Lock()
_S3_PUB_STATE = {"ready": False, "checkedAt": 0.0, "status": 0, "err": ""}
_S3_PUB_INFLIGHT = False


def is_s3_public_ready(force: bool = False) -> bool:
    """Probe whether S3 public-read prefix rules are active for query-free watch/CDN downloads."""
    if not s3_enabled():
        return False
    if not s3_is_private():
        return True
    now = time.time()
    with _S3_PUB_LOCK:
        ttl = 120.0 if _S3_PUB_STATE["ready"] else 20.0
        if not force and _S3_PUB_STATE["checkedAt"] > 0 and (now - _S3_PUB_STATE["checkedAt"]) < ttl:
            return bool(_S3_PUB_STATE["ready"])
    probe_key = (os.environ.get("TOVI_S3_PUBLIC_PROBE_KEY") or "z/font/9382.zip").lstrip("/")
    url = s3_public_url_for_key(probe_key)
    ready = False
    status = 0
    err = ""
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "ToviStorageProbe/1.0"})
        with urllib.request.urlopen(req, timeout=5) as resp:
            status = int(resp.status)
            ready = (200 <= status < 300)
    except urllib.error.HTTPError as e:
        status = int(e.code)
        err = f"HTTP {status}"
        ready = False
    except Exception as e:
        err = str(e)[:120]
        ready = False
    with _S3_PUB_LOCK:
        _S3_PUB_STATE["ready"] = ready
        _S3_PUB_STATE["checkedAt"] = time.time()
        _S3_PUB_STATE["status"] = status
        _S3_PUB_STATE["err"] = err
    return ready


def is_s3_public_ready_nonblocking() -> bool:
    """Non-blocking hot-path check for S3 public-read CDN; refreshes stale probe in background."""
    global _S3_PUB_INFLIGHT
    if not s3_enabled():
        return False
    if not s3_is_private():
        return True
    now = time.time()
    should_spawn = False
    with _S3_PUB_LOCK:
        ttl = 120.0 if _S3_PUB_STATE["ready"] else 20.0
        cached_ok = bool(_S3_PUB_STATE["ready"])
        stale = (_S3_PUB_STATE["checkedAt"] <= 0 or (now - _S3_PUB_STATE["checkedAt"]) >= ttl)
        if stale and not _S3_PUB_INFLIGHT:
            _S3_PUB_INFLIGHT = True
            should_spawn = True
    if should_spawn:
        def _bg_s3_probe():
            global _S3_PUB_INFLIGHT
            try:
                is_s3_public_ready(force=False)
            finally:
                with _S3_PUB_LOCK:
                    _S3_PUB_INFLIGHT = False
        threading.Thread(target=_bg_s3_probe, daemon=True).start()
    return cached_ok


def _cos_creds_present() -> bool:
    bucket, region, secret_id, secret_key, _ = _get_cos_config()
    return bool(bucket and region and secret_id and secret_key)


def _get_storage_provider() -> str:
    prov = (os.environ.get("TOVI_STORAGE_PROVIDER") or "").strip().lower()
    if prov in ("dual", "both"):
        return "dual"
    if prov in ("s3", "bitiful"):
        return "s3"
    if prov == "cos":
        return "cos"
    if s3_enabled() and _cos_creds_present():
        return "dual"
    if s3_enabled():
        return "s3"
    return "cos"


def cos_enabled() -> bool:
    prov = _get_storage_provider()
    if prov == "dual":
        return s3_enabled() or _cos_creds_present()
    if prov == "s3":
        return s3_enabled()
    return _cos_creds_present()


_COS_HEALTH_LOCK = threading.Lock()
_COS_HEALTH_STATE = {"healthy": True, "checkedAt": 0.0, "status": 0, "err": ""}


def mark_cos_unhealthy(reason: str = ""):
    with _COS_HEALTH_LOCK:
        _COS_HEALTH_STATE["healthy"] = False
        _COS_HEALTH_STATE["checkedAt"] = time.time()
        _COS_HEALTH_STATE["err"] = str(reason or "marked unhealthy")[:160]


def is_cos_healthy(force: bool = False) -> bool:
    if _get_storage_provider() == "s3":
        return False
    if not _cos_creds_present():
        return False
    now = time.time()
    with _COS_HEALTH_LOCK:
        ttl = 60.0 if _COS_HEALTH_STATE["healthy"] else 180.0
        if not force and _COS_HEALTH_STATE["checkedAt"] > 0 and (now - _COS_HEALTH_STATE["checkedAt"]) < ttl:
            return bool(_COS_HEALTH_STATE["healthy"])

    bucket, region, _, _, _ = _get_cos_config()
    probe_key = (os.environ.get("TOVI_COS_HEALTH_KEY") or "z/dial/595.zip").lstrip("/")
    url = f"https://{bucket}.cos.{region}.myqcloud.com/{urllib.parse.quote(probe_key, safe='/')}"
    healthy = False
    status = 0
    err = ""
    try:
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=5) as resp:
            status = int(resp.status)
            healthy = (200 <= status < 300)
    except urllib.error.HTTPError as e:
        status = int(e.code)
        err = f"HTTP {status}"
        healthy = False
    except Exception as e:
        err = str(e)[:120]
        healthy = False

    with _COS_HEALTH_LOCK:
        _COS_HEALTH_STATE["healthy"] = healthy
        _COS_HEALTH_STATE["checkedAt"] = time.time()
        _COS_HEALTH_STATE["status"] = status
        _COS_HEALTH_STATE["err"] = err
    return healthy


_COS_PROBE_INFLIGHT = False


def is_cos_healthy_nonblocking() -> bool:
    """Fast non-blocking COS health check for hot HTTP handlers; refreshes stale probe in background."""
    global _COS_PROBE_INFLIGHT
    if _get_storage_provider() == "s3":
        return False
    if not _cos_creds_present():
        return False
    now = time.time()
    should_spawn = False
    with _COS_HEALTH_LOCK:
        ttl = 60.0 if _COS_HEALTH_STATE["healthy"] else 180.0
        cached_ok = bool(_COS_HEALTH_STATE["healthy"])
        stale = (_COS_HEALTH_STATE["checkedAt"] <= 0 or (now - _COS_HEALTH_STATE["checkedAt"]) >= ttl)
        if stale and not _COS_PROBE_INFLIGHT:
            _COS_PROBE_INFLIGHT = True
            should_spawn = True
    if should_spawn:
        def _bg_probe():
            global _COS_PROBE_INFLIGHT
            try:
                is_cos_healthy(force=False)
            finally:
                with _COS_HEALTH_LOCK:
                    _COS_PROBE_INFLIGHT = False
        threading.Thread(target=_bg_probe, daemon=True).start()
    return cached_ok


def get_static_cdn_urls(asset_rel_path: str, shanghai_cdn_base: str = "") -> list[str]:
    """
    Build ordered China Multi-CDN URL waterfall for a web static asset (e.g. 'admin.js?v=593'):
      1. Tencent Cloud COS Shanghai (443 BGP, zero non-standard-port block)
      2. Shanghai Server Nginx CDN (static.example.com, gzip + 30d edge cache)
      3. S3 Object Storage East China COS (cn-east-1, 7-day quantized presigned URL)
      4. HK Primary Origin ('/assets/...')
    """
    rel = str(asset_rel_path or "").lstrip("/")
    if not rel:
        return []
    rel_no_qs, qs = (rel.split("?", 1) + [""])[:2]
    qs_suffix = ("?" + qs) if qs else ""
    obj_key = "play-assets/" + rel_no_qs.lstrip("/")
    urls = []

    use_cos_static = (os.environ.get("TOVI_COS_STATIC_ENABLED", "1").strip() != "0")
    cb, cr, _, _, _ = _get_cos_config()
    if use_cos_static and cb and cr and is_cos_healthy_nonblocking():
        quoted_cos = "/".join(urllib.parse.quote(seg, safe="-_.~") for seg in obj_key.split("/") if seg)
        urls.append(f"https://{cb}.cos.{cr}.myqcloud.com/{quoted_cos}{qs_suffix}")

    sh_base = str(shanghai_cdn_base or "").rstrip("/")
    if sh_base:
        urls.append(f"{sh_base}/{rel}")

    if use_cos_static and s3_enabled():
        try:
            if is_s3_public_ready_nonblocking():
                sb, _, _, _, se, st, _ = _get_s3_config()
                urls.insert(0, _s3_public_url(se, sb, obj_key, st) + qs_suffix)
            elif s3_is_private():
                urls.append(sign_s3_get_url(obj_key, expires=7 * 86400, quantize_sec=43200))
            else:
                sb, _, _, _, se, st, _ = _get_s3_config()
                urls.append(_s3_public_url(se, sb, obj_key, st) + qs_suffix)
        except Exception:
            pass

    urls.append("/assets/" + rel)
    # Deduplicate while preserving order
    out = []
    for u in urls:
        if u and u not in out:
            out.append(u)
    return out


def get_storage_status() -> dict:
    prov = _get_storage_provider()
    cos_ok = is_cos_healthy_nonblocking() if _cos_creds_present() else False
    return {
        "provider": prov,
        "cosConfigured": _cos_creds_present(),
        "cosHealthy": cos_ok,
        "s3Configured": s3_enabled(),
        "s3Private": s3_is_private(),
        "s3PublicReady": is_s3_public_ready_nonblocking(),
        "primarySource": ("cos" if (prov == "cos" or (prov == "dual" and cos_ok)) else "bitiful"),
        "fallbackSource": ("bitiful" if (prov == "dual" and cos_ok and s3_enabled()) else ""),
    }


def guess_content_type(key: str) -> str:
    low = str(key or "").lower()
    if low.endswith(".js") or low.endswith(".mjs"):
        return "application/javascript; charset=utf-8"
    if low.endswith(".css"):
        return "text/css; charset=utf-8"
    if low.endswith(".html") or low.endswith(".htm"):
        return "text/html; charset=utf-8"
    if low.endswith(".woff2"):
        return "font/woff2"
    if low.endswith(".woff"):
        return "font/woff"
    if low.endswith(".ttf"):
        return "font/ttf"
    if low.endswith(".zip"):
        return "application/zip"
    if low.endswith(".png"):
        return "image/png"
    if low.endswith((".jpg", ".jpeg")):
        return "image/jpeg"
    if low.endswith(".webp"):
        return "image/webp"
    if low.endswith(".svg"):
        return "image/svg+xml"
    if low.endswith(".json"):
        return "application/json"
    if low.endswith(".txt"):
        return "text/plain; charset=utf-8"
    if low.endswith(".rpk"):
        return "application/octet-stream"
    guessed, _ = mimetypes.guess_type(low)
    return guessed or "application/octet-stream"


def _build_cos_auth(method: str, cos_path: str, host: str, secret_id: str, secret_key: str, expire: int = 600) -> str:
    now = int(time.time())
    key_time = f"{now - 60};{now + expire}"
    sign_key = hmac.new(secret_key.encode("utf-8"), key_time.encode("utf-8"), hashlib.sha1).hexdigest()
    norm_path = "/" + cos_path.lstrip("/")
    http_headers = f"host={urllib.parse.quote(host.lower(), safe='')}"
    http_string = f"{method.lower()}\n{norm_path}\n\n{http_headers}\n"
    sha1_http = hashlib.sha1(http_string.encode("utf-8")).hexdigest()
    string_to_sign = f"sha1\n{key_time}\n{sha1_http}\n"
    signature = hmac.new(sign_key.encode("utf-8"), string_to_sign.encode("utf-8"), hashlib.sha1).hexdigest()
    return (
        f"q-sign-algorithm=sha1"
        f"&q-ak={secret_id}"
        f"&q-sign-time={key_time}"
        f"&q-key-time={key_time}"
        f"&q-header-list=host"
        f"&q-url-param-list="
        f"&q-signature={signature}"
    )


def _hmac_sha256(key_bytes: bytes, msg: str) -> bytes:
    return hmac.new(key_bytes, msg.encode("utf-8"), hashlib.sha256).digest()


def _s3_public_url(endpoint: str, bucket: str, object_key: str, addressing_style: str = "virtual") -> str:
    parsed = urllib.parse.urlparse(endpoint if "://" in endpoint else f"https://{endpoint}")
    scheme = parsed.scheme or "https"
    netloc = parsed.netloc
    base_path = parsed.path.rstrip("/")
    clean_key = "/".join(urllib.parse.quote(seg, safe="-_.~") for seg in object_key.lstrip("/").split("/") if seg)
    if addressing_style == "path":
        tail = f"/{bucket}/{clean_key}" if clean_key else f"/{bucket}/"
        return f"{scheme}://{netloc}{base_path}{tail}"
    host = f"{bucket}.{netloc}"
    tail = f"/{clean_key}" if clean_key else "/"
    return f"{scheme}://{host}{base_path}{tail}"


def _build_s3_sigv4_headers(
    method: str,
    endpoint: str,
    bucket: str,
    region: str,
    object_key: str,
    access_key: str,
    secret_key: str,
    payload: bytes = b"",
    query_params: dict | None = None,
    content_type: str | None = None,
    cache_control: str | None = None,
    addressing_style: str = "virtual",
    now_ts: float | None = None,
):
    parsed = urllib.parse.urlparse(endpoint if "://" in endpoint else f"https://{endpoint}")
    scheme = parsed.scheme or "https"
    netloc = parsed.netloc
    base_path = parsed.path.rstrip("/")
    segs = [urllib.parse.quote(seg, safe="-_.~") for seg in object_key.lstrip("/").split("/") if seg]
    if addressing_style == "path":
        host = netloc
        path_parts = [urllib.parse.quote(bucket, safe="-_.~")] + segs
        canonical_uri = f"{base_path}/" + "/".join(path_parts)
        if not segs and not canonical_uri.endswith("/"):
            canonical_uri += "/"
    else:
        host = f"{bucket}.{netloc}"
        canonical_uri = (f"{base_path}/" + "/".join(segs)) if segs else (f"{base_path}/" if base_path else "/")

    q_items = []
    for k, v in (query_params or {}).items():
        q_items.append((urllib.parse.quote(str(k), safe="-_.~"), urllib.parse.quote(str(v), safe="-_.~")))
    q_items.sort(key=lambda kv: (kv[0], kv[1]))
    canonical_qs = "&".join(f"{k}={v}" for k, v in q_items)

    gmt = time.gmtime(now_ts if now_ts is not None else time.time())
    amz_date = time.strftime("%Y%m%dT%H%M%SZ", gmt)
    date_stamp = amz_date[:8]
    payload_hash = hashlib.sha256(payload).hexdigest()

    canon_headers_map = {
        "host": host.lower(),
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    sorted_hdrs = sorted(canon_headers_map.items(), key=lambda kv: kv[0])
    canonical_headers = "".join(f"{k}:{v}\n" for k, v in sorted_hdrs)
    signed_headers = ";".join(k for k, _ in sorted_hdrs)

    canonical_request = "\n".join([
        method.upper(),
        canonical_uri,
        canonical_qs,
        canonical_headers,
        signed_headers,
        payload_hash,
    ])
    scope = f"{date_stamp}/{region}/s3/aws4_request"
    string_to_sign = "\n".join([
        "AWS4-HMAC-SHA256",
        amz_date,
        scope,
        hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
    ])
    k_date = _hmac_sha256(("AWS4" + secret_key).encode("utf-8"), date_stamp)
    k_region = _hmac_sha256(k_date, region)
    k_service = _hmac_sha256(k_region, "s3")
    k_signing = _hmac_sha256(k_service, "aws4_request")
    signature = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    headers = {
        "Host": host,
        "x-amz-date": amz_date,
        "x-amz-content-sha256": payload_hash,
        "Authorization": f"AWS4-HMAC-SHA256 Credential={access_key}/{scope}, SignedHeaders={signed_headers}, Signature={signature}",
    }
    if content_type:
        headers["Content-Type"] = content_type
    if cache_control:
        headers["Cache-Control"] = cache_control
    url = f"{scheme}://{host}{canonical_uri}" + (f"?{canonical_qs}" if canonical_qs else "")
    return url, headers


def sign_s3_get_url_v2(object_key: str, expires: int = 86400, quantize_sec: int = 14400, now_ts: float | None = None) -> str:
    """Compact ~144B AWS Signature V2 presigned URL (<256B Watch RPK limit)."""
    bucket, _, ak, sk, endpoint, style, _ = _get_s3_config()
    if not (bucket and ak and sk and endpoint):
        return ""
    raw_ts = int(now_ts if now_ts is not None else time.time())
    if quantize_sec and quantize_sec > 0:
        base_ts = (raw_ts // int(quantize_sec)) * int(quantize_sec)
    else:
        base_ts = raw_ts
    exp_ts = base_ts + int(expires)
    clean_segs = [urllib.parse.quote(seg, safe="-_.~") for seg in object_key.lstrip("/").split("/") if seg]
    quoted_key = "/".join(clean_segs)
    canon_res = f"/{bucket}/{quoted_key}"
    sts = f"GET\n\n\n{exp_ts}\n{canon_res}"
    sig = base64.b64encode(hmac.new(sk.encode("utf-8"), sts.encode("utf-8"), hashlib.sha1).digest()).decode("ascii")
    pub = _s3_public_url(endpoint, bucket, object_key, style)
    return f"{pub}?AWSAccessKeyId={urllib.parse.quote(ak, safe='')}&Expires={exp_ts}&Signature={urllib.parse.quote(sig, safe='')}"


def sign_s3_get_url_v4(object_key: str, expires: int = 86400, quantize_sec: int = 14400, now_ts: float | None = None) -> str:
    bucket, region, ak, sk, endpoint, style, _ = _get_s3_config()
    if not (bucket and region and ak and sk and endpoint):
        return ""
    parsed = urllib.parse.urlparse(endpoint if "://" in endpoint else f"https://{endpoint}")
    scheme = parsed.scheme or "https"
    netloc = parsed.netloc
    base_path = parsed.path.rstrip("/")
    segs = [urllib.parse.quote(seg, safe="-_.~") for seg in object_key.lstrip("/").split("/") if seg]
    if style == "path":
        host = netloc
        canonical_uri = f"{base_path}/" + "/".join([urllib.parse.quote(bucket, safe="-_.~")] + segs)
    else:
        host = f"{bucket}.{netloc}"
        canonical_uri = (f"{base_path}/" + "/".join(segs)) if segs else (f"{base_path}/" if base_path else "/")

    raw_ts = int(now_ts if now_ts is not None else time.time())
    if quantize_sec and quantize_sec > 0:
        raw_ts = (raw_ts // int(quantize_sec)) * int(quantize_sec)
    gmt = time.gmtime(raw_ts)
    amz_date = time.strftime("%Y%m%dT%H%M%SZ", gmt)
    date_stamp = amz_date[:8]
    scope = f"{date_stamp}/{region}/s3/aws4_request"

    qp = {
        "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
        "X-Amz-Credential": f"{ak}/{scope}",
        "X-Amz-Date": amz_date,
        "X-Amz-Expires": str(int(expires)),
        "X-Amz-SignedHeaders": "host",
    }
    q_items = sorted(
        ((urllib.parse.quote(k, safe="-_.~"), urllib.parse.quote(v, safe="-_.~")) for k, v in qp.items()),
        key=lambda kv: (kv[0], kv[1]),
    )
    canonical_qs = "&".join(f"{k}={v}" for k, v in q_items)
    canonical_headers = f"host:{host.lower()}\n"
    canonical_request = "\n".join([
        "GET",
        canonical_uri,
        canonical_qs,
        canonical_headers,
        "host",
        "UNSIGNED-PAYLOAD",
    ])
    string_to_sign = "\n".join([
        "AWS4-HMAC-SHA256",
        amz_date,
        scope,
        hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
    ])
    k_date = _hmac_sha256(("AWS4" + sk).encode("utf-8"), date_stamp)
    k_region = _hmac_sha256(k_date, region)
    k_service = _hmac_sha256(k_region, "s3")
    k_signing = _hmac_sha256(k_service, "aws4_request")
    signature = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{scheme}://{host}{canonical_uri}?{canonical_qs}&X-Amz-Signature={signature}"


def sign_s3_get_url(object_key: str, expires: int = 86400, quantize_sec: int = 14400, now_ts: float | None = None) -> str:
    return sign_s3_get_url_v2(object_key, expires=expires, quantize_sec=quantize_sec, now_ts=now_ts)


def extract_storage_key(url_or_key: str) -> str:
    s = str(url_or_key or "").strip()
    if not s:
        return ""
    if "://" not in s:
        return s.lstrip("/")
    raw_no_qs = s.split("?", 1)[0]
    prefixes = [
        "https://cdn.example.com/",
        "http://cdn.example.com/",
        "https://api.example.com/z/",
        "http://127.0.0.1/tovi-z/",
    ]
    cb, cr, _, _, _ = _get_cos_config()
    if cb and cr:
        prefixes.append(f"https://{cb}.cos.{cr}.myqcloud.com/")
        prefixes.append(f"http://{cb}.cos.{cr}.myqcloud.com/")
    sb, _, _, _, se, st, _ = _get_s3_config()
    if sb and se:
        s3_base = _s3_public_url(se, sb, "", st).rstrip("/") + "/"
        prefixes.append(s3_base)
        if s3_base.startswith("https://"):
            prefixes.append("http://" + s3_base[len("https://"):])
    for pref in prefixes:
        if raw_no_qs.startswith(pref):
            rel = urllib.parse.unquote(raw_no_qs[len(pref):].lstrip("/"))
            if pref.endswith("/z/") or pref.endswith("/tovi-z/"):
                if not rel.startswith("z/"):
                    rel = "z/" + rel
            return rel
    origin_base = (os.environ.get("TOVI_PUBLIC_BASE") or "https://play.example.com").rstrip("/")
    origin_http = ("http://" + origin_base[len("https://"):]) if origin_base.startswith("https://") else ""
    for opref in (origin_base + "/", (origin_http + "/") if origin_http else ""):
        if opref and raw_no_qs.startswith(opref):
            rel = urllib.parse.unquote(raw_no_qs[len(opref):].lstrip("/"))
            if rel.startswith(("z/", "p/", "img/", "rpk/")) and not rel.startswith(("z/icon-compat/", "p/thumb/")):
                return rel
    return ""


def build_dual_urls(url_or_key: str) -> tuple[str, str]:
    s = str(url_or_key or "").strip()
    if not s:
        return "", ""
    key = extract_storage_key(s)
    if not key:
        return s, ""

    cb, cr, _, _, _ = _get_cos_config()
    cos_url = ""
    if cb and cr:
        quoted_cos = "/".join(urllib.parse.quote(seg, safe="-_.~") for seg in key.split("/") if seg)
        cos_url = f"https://{cb}.cos.{cr}.myqcloud.com/{quoted_cos}"

    s3_url = ""
    if s3_enabled():
        if is_s3_public_ready_nonblocking():
            sb, _, _, _, se, st, _ = _get_s3_config()
            s3_url = _s3_public_url(se, sb, key, st)
        elif s3_is_private():
            s3_url = sign_s3_get_url(key)
        else:
            sb, _, _, _, se, st, _ = _get_s3_config()
            s3_url = _s3_public_url(se, sb, key, st)

    prov = _get_storage_provider()
    origin_base = (os.environ.get("TOVI_PUBLIC_BASE") or "https://play.example.com").rstrip("/")
    origin_fallback = ""
    if key.startswith(("z/", "p/", "img/", "rpk/")):
        origin_fallback = f"{origin_base}/{key}"
    elif key.startswith("rpk_apps/"):
        origin_fallback = f"{origin_base}/rpk-media/pkgs/{key[len('rpk_apps/'):]}"
    if prov == "dual":
        if cos_url and is_cos_healthy_nonblocking():
            return cos_url, (s3_url or origin_fallback)
        return (s3_url or origin_fallback or cos_url), origin_fallback
    if prov == "s3":
        return (s3_url or origin_fallback or s), origin_fallback
    # prov == "cos": default to Tencent COS while healthy; auto-failover to S3 Object Storage / HK Origin if COS expires (403/outage)
    if cos_url and is_cos_healthy_nonblocking():
        return cos_url, (s3_url or origin_fallback)
    return (s3_url or origin_fallback or cos_url or s), origin_fallback


def sign_url_if_private(url: str) -> str:
    primary, _ = build_dual_urls(url)
    return primary or str(url or "").strip()


def upload_file_bitiful_only(local_path: str, object_key: str, content_type: str = "", retries: int = 2):
    """Upload directly to S3 Object Storage only (explicitly skips legacy Tencent COS)."""
    if not s3_enabled():
        return False, "S3 Object Storage not configured"
    ct = content_type or guess_content_type(object_key)
    ok, res = upload_file_to_s3(local_path, object_key, content_type=ct, retries=retries)
    if not ok:
        return False, res
    if s3_is_private():
        return True, sign_s3_get_url(object_key)
    return True, res


def upload_file_to_s3(local_path: str, object_key: str, content_type: str = "application/zip", retries: int = 2):
    bucket, region, ak, sk, endpoint, style, _ = _get_s3_config()
    if not (bucket and region and ak and sk and endpoint):
        return False, "S3 environment variables not configured"
    if not os.path.isfile(local_path):
        return False, f"local file not found: {local_path}"

    with open(local_path, "rb") as fp:
        data = fp.read()

    last_err = "unknown error"
    attempts = max(1, int(retries))
    norm_key = object_key.lstrip("/")
    for attempt in range(attempts):
        url, headers = _build_s3_sigv4_headers(
            "PUT",
            endpoint,
            bucket,
            region,
            norm_key,
            ak,
            sk,
            payload=data,
            content_type=content_type,
            cache_control="public, max-age=31536000, immutable",
            addressing_style=style,
        )
        req = urllib.request.Request(url, data=data, method="PUT")
        for hk, hv in headers.items():
            req.add_header(hk, hv)
        req.add_header("Content-Length", str(len(data)))
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                if 200 <= resp.status < 300:
                    return True, _s3_public_url(endpoint, bucket, norm_key, style)
                last_err = f"HTTP {resp.status}"
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read().decode("utf-8", errors="replace")[:300]
            except Exception:
                pass
            last_err = f"HTTP {e.code}: {body}"
        except Exception as e:
            last_err = str(e)
        if attempt + 1 < attempts:
            time.sleep(0.5)
    return False, last_err


def _upload_file_to_tencent_cos(local_path: str, cos_key: str, content_type: str = "application/zip", retries: int = 2):
    bucket, region, secret_id, secret_key, _ = _get_cos_config()
    if not (bucket and region and secret_id and secret_key):
        return False, "COS environment variables not configured"
    if not os.path.isfile(local_path):
        return False, f"local file not found: {local_path}"

    host = f"{bucket}.cos.{region}.myqcloud.com"
    norm_path = "/" + cos_key.lstrip("/")
    quoted_path = urllib.parse.quote(norm_path, safe="/")
    url = f"https://{host}{quoted_path}"

    with open(local_path, "rb") as fp:
        data = fp.read()

    last_err = "unknown error"
    attempts = max(1, int(retries))
    for attempt in range(attempts):
        auth = _build_cos_auth("PUT", norm_path, host, secret_id, secret_key)
        req = urllib.request.Request(url, data=data, method="PUT")
        req.add_header("Host", host)
        req.add_header("Authorization", auth)
        req.add_header("Content-Type", content_type)
        req.add_header("Content-Length", str(len(data)))
        req.add_header("Cache-Control", "public, max-age=86400")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                if 200 <= resp.status < 300:
                    return True, url
                last_err = f"HTTP {resp.status}"
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read().decode("utf-8", errors="replace")[:300]
            except Exception:
                pass
            last_err = f"HTTP {e.code}: {body}"
        except Exception as e:
            last_err = str(e)
        if attempt + 1 < attempts:
            time.sleep(0.5)
    return False, last_err


def upload_file_to_cos(local_path: str, cos_key: str, content_type: str = "application/zip", retries: int = 2):
    prov = _get_storage_provider()
    if prov == "dual":
        has_s3 = s3_enabled()
        # Skip dead Tencent COS when S3 Object Storage is active to avoid 60s timeout stalls per uploaded file
        has_cos = _cos_creds_present() and (is_cos_healthy_nonblocking() or not has_s3)
        cos_ok, cos_res = False, "COS not configured"
        s3_ok, s3_res = False, "S3 not configured"
        with ThreadPoolExecutor(max_workers=2) as pool:
            f_cos = pool.submit(_upload_file_to_tencent_cos, local_path, cos_key, content_type, retries) if has_cos else None
            f_s3 = pool.submit(upload_file_to_s3, local_path, cos_key, content_type, retries) if has_s3 else None
            if f_cos:
                try:
                    cos_ok, cos_res = f_cos.result()
                except Exception as e:
                    cos_ok, cos_res = False, str(e)
            if f_s3:
                try:
                    s3_ok, s3_res = f_s3.result()
                except Exception as e:
                    s3_ok, s3_res = False, str(e)
        if not cos_ok and has_cos:
            low_err = str(cos_res or "").lower()
            if "403" in low_err or "402" in low_err or "451" in low_err or "arrears" in low_err:
                mark_cos_unhealthy(cos_res)
            print(f"[DUAL_WARN] COS upload failed for {cos_key}: {cos_res}", file=sys.stderr)
        if not s3_ok and has_s3:
            print(f"[DUAL_WARN] S3 upload failed for {cos_key}: {s3_res}", file=sys.stderr)
        if cos_ok or s3_ok:
            if cos_ok and is_cos_healthy_nonblocking():
                return True, cos_res
            return True, s3_res if s3_ok else cos_res
        return False, f"COS={cos_res}; S3={s3_res}"
    if prov == "s3":
        return upload_file_to_s3(local_path, cos_key, content_type=content_type, retries=retries)
    return _upload_file_to_tencent_cos(local_path, cos_key, content_type=content_type, retries=retries)


def list_cos_objects(prefix: str = "") -> list:
    bucket, region, secret_id, secret_key, _ = _get_cos_config()
    if not (bucket and region and secret_id and secret_key):
        raise RuntimeError("COS environment variables not configured")
    host = f"{bucket}.cos.{region}.myqcloud.com"
    items = []
    marker = ""
    while True:
        params = ["max-keys=1000"]
        if prefix:
            params.append("prefix=" + urllib.parse.quote(prefix, safe=""))
        if marker:
            params.append("marker=" + urllib.parse.quote(marker, safe=""))
        url = f"https://{host}/?" + "&".join(params)
        auth = _build_cos_auth("GET", "/", host, secret_id, secret_key)
        req = urllib.request.Request(url, method="GET")
        req.add_header("Host", host)
        req.add_header("Authorization", auth)
        with urllib.request.urlopen(req, timeout=30) as resp:
            root = ET.fromstring(resp.read())
        ns = (root.tag.split("}")[0] + "}") if root.tag.startswith("{") else ""
        contents = root.findall(f"{ns}Contents")
        for c in contents:
            key = c.findtext(f"{ns}Key") or ""
            size = int(c.findtext(f"{ns}Size") or 0)
            etag = (c.findtext(f"{ns}ETag") or "").strip('"')
            items.append({"key": key, "size": size, "etag": etag})
            marker = key
        trunc = (root.findtext(f"{ns}IsTruncated") or "").lower() == "true"
        if not trunc or not contents:
            break
    return items


def download_cos_object(cos_key: str, dest_path: str) -> int:
    bucket, region, secret_id, secret_key, _ = _get_cos_config()
    if not (bucket and region and secret_id and secret_key):
        raise RuntimeError("COS environment variables not configured")
    host = f"{bucket}.cos.{region}.myqcloud.com"
    norm_path = "/" + cos_key.lstrip("/")
    quoted_path = urllib.parse.quote(norm_path, safe="/")
    url = f"https://{host}{quoted_path}"
    auth = _build_cos_auth("GET", norm_path, host, secret_id, secret_key)
    req = urllib.request.Request(url, method="GET")
    req.add_header("Host", host)
    req.add_header("Authorization", auth)
    os.makedirs(os.path.dirname(os.path.abspath(dest_path)), exist_ok=True)
    tmp = dest_path + ".part"
    with urllib.request.urlopen(req, timeout=60) as resp, open(tmp, "wb") as fp:
        data = resp.read()
        fp.write(data)
    os.replace(tmp, dest_path)
    return len(data)


def list_s3_objects(prefix: str = "") -> list:
    bucket, region, ak, sk, endpoint, style, _ = _get_s3_config()
    if not (bucket and region and ak and sk and endpoint):
        raise RuntimeError("S3 environment variables not configured")
    items = []
    cont = ""
    while True:
        qp = {"list-type": "2", "max-keys": "1000"}
        if prefix:
            qp["prefix"] = prefix
        if cont:
            qp["continuation-token"] = cont
        url, headers = _build_s3_sigv4_headers(
            "GET", endpoint, bucket, region, "", ak, sk, query_params=qp, addressing_style=style
        )
        req = urllib.request.Request(url, method="GET")
        for hk, hv in headers.items():
            req.add_header(hk, hv)
        with urllib.request.urlopen(req, timeout=30) as resp:
            root = ET.fromstring(resp.read())
        ns = (root.tag.split("}")[0] + "}") if root.tag.startswith("{") else ""
        contents = root.findall(f"{ns}Contents")
        for c in contents:
            key = c.findtext(f"{ns}Key") or ""
            size = int(c.findtext(f"{ns}Size") or 0)
            etag = (c.findtext(f"{ns}ETag") or "").strip('"')
            items.append({"key": key, "size": size, "etag": etag})
        trunc = (root.findtext(f"{ns}IsTruncated") or "").lower() == "true"
        nxt = root.findtext(f"{ns}NextContinuationToken") or ""
        if not trunc or not nxt or not contents:
            break
        cont = nxt
    return items


def download_s3_object(object_key: str, dest_path: str) -> int:
    bucket, region, ak, sk, endpoint, style, _ = _get_s3_config()
    if not (bucket and region and ak and sk and endpoint):
        raise RuntimeError("S3 environment variables not configured")
    norm_key = object_key.lstrip("/")
    url, headers = _build_s3_sigv4_headers(
        "GET", endpoint, bucket, region, norm_key, ak, sk, addressing_style=style
    )
    req = urllib.request.Request(url, method="GET")
    for hk, hv in headers.items():
        req.add_header(hk, hv)
    os.makedirs(os.path.dirname(os.path.abspath(dest_path)), exist_ok=True)
    tmp = dest_path + ".part"
    with urllib.request.urlopen(req, timeout=60) as resp, open(tmp, "wb") as fp:
        data = resp.read()
        fp.write(data)
    os.replace(tmp, dest_path)
    return len(data)


def list_active_objects(prefix: str = "") -> list:
    prov = _get_storage_provider()
    if prov in ("s3", "dual") and s3_enabled():
        return list_s3_objects(prefix=prefix)
    return list_cos_objects(prefix=prefix)


def download_active_object(object_key: str, dest_path: str) -> int:
    prov = _get_storage_provider()
    if prov in ("s3", "dual") and s3_enabled():
        return download_s3_object(object_key, dest_path)
    return download_cos_object(object_key, dest_path)


def upload_bytes_to_cos(data: bytes, object_key: str, content_type: str = "application/json", retries: int = 2):
    fd, tmp_path = tempfile.mkstemp(prefix="tovi_up_", suffix=".bin")
    try:
        with os.fdopen(fd, "wb") as fp:
            fp.write(data)
        return upload_file_to_cos(tmp_path, object_key, content_type=content_type, retries=retries)
    finally:
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            pass


def delete_cos_object(cos_key: str) -> bool:
    bucket, region, secret_id, secret_key, _ = _get_cos_config()
    if not (bucket and region and secret_id and secret_key):
        return False
    host = f"{bucket}.cos.{region}.myqcloud.com"
    norm_path = "/" + cos_key.lstrip("/")
    url = f"https://{host}{urllib.parse.quote(norm_path, safe='/')}"
    auth = _build_cos_auth("DELETE", norm_path, host, secret_id, secret_key)
    req = urllib.request.Request(url, method="DELETE")
    req.add_header("Host", host)
    req.add_header("Authorization", auth)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return 200 <= resp.status < 300
    except Exception:
        return False


def delete_s3_object(object_key: str) -> bool:
    bucket, region, ak, sk, endpoint, style, _ = _get_s3_config()
    if not (bucket and region and ak and sk and endpoint):
        return False
    norm_key = object_key.lstrip("/")
    url, headers = _build_s3_sigv4_headers("DELETE", endpoint, bucket, region, norm_key, ak, sk, addressing_style=style)
    req = urllib.request.Request(url, method="DELETE")
    for hk, hv in headers.items():
        req.add_header(hk, hv)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return 200 <= resp.status < 300
    except Exception:
        return False


def upload_bytes_to_storage(data: bytes, object_key: str, content_type: str = "") -> tuple:
    """Upload raw bytes to configured COS/S3 without persisting on VPS disk."""
    ct = content_type or guess_content_type(object_key)
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(prefix="tovi_obj_", delete=False) as tf:
            tf.write(data)
            tmp_path = tf.name
        return upload_file_to_cos(tmp_path, object_key, content_type=ct, retries=2)
    finally:
        if tmp_path and os.path.isfile(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass


def download_bytes_from_storage(object_key: str) -> bytes | None:
    """Download raw bytes directly from COS or S3 into memory."""
    norm_key = str(object_key or "").lstrip("/")
    if not norm_key:
        return None
    # 1. Try Tencent COS if configured & healthy
    if _cos_creds_present() and is_cos_healthy():
        bucket, region, secret_id, secret_key, _ = _get_cos_config()
        host = f"{bucket}.cos.{region}.myqcloud.com"
        norm_path = "/" + norm_key
        url = f"https://{host}{urllib.parse.quote(norm_path, safe='/')}"
        auth = _build_cos_auth("GET", norm_path, host, secret_id, secret_key)
        req = urllib.request.Request(url, method="GET")
        req.add_header("Host", host)
        req.add_header("Authorization", auth)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                if 200 <= resp.status < 300:
                    return resp.read()
        except Exception:
            pass
    # 2. Try S3 Object Storage if configured
    if s3_enabled():
        bucket, region, ak, sk, endpoint, style, _ = _get_s3_config()
        url, headers = _build_s3_sigv4_headers("GET", endpoint, bucket, region, norm_key, ak, sk, addressing_style=style)
        req = urllib.request.Request(url, method="GET")
        for hk, hv in headers.items():
            req.add_header(hk, hv)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                if 200 <= resp.status < 300:
                    return resp.read()
        except Exception:
            pass
    return None


def delete_object_from_storage(object_key: str) -> dict:
    res = {"cos": False, "s3": False}
    if not object_key:
        return res
    if _get_storage_provider() != "s3" and _cos_creds_present():
        res["cos"] = delete_cos_object(object_key)
    if s3_enabled():
        res["s3"] = delete_s3_object(object_key)
    return res


def sync_directory(sync_dir: str) -> int:
    if not cos_enabled():
        print("ERROR: Storage credentials missing in environment", file=sys.stderr)
        return 2
    if _get_storage_provider() == "s3":
        _, _, _, _, _, _, prefix = _get_s3_config()
    else:
        _, _, _, _, prefix = _get_cos_config()
    root_abs = os.path.abspath(sync_dir)
    if not os.path.isdir(root_abs):
        print(f"ERROR: directory not found: {root_abs}", file=sys.stderr)
        return 2

    files = []
    for cur_dir, _, filenames in os.walk(root_abs):
        for fn in sorted(filenames):
            if fn.lower().endswith(".zip"):
                files.append(os.path.join(cur_dir, fn))
    files.sort()

    ok_cnt = 0
    fail_cnt = 0
    for fpath in files:
        rel = os.path.relpath(fpath, root_abs).replace("\\", "/")
        cos_key = f"{prefix}/{rel}" if prefix else rel
        ok, res = upload_file_to_cos(fpath, cos_key)
        if ok:
            ok_cnt += 1
            print(f"[OK] {cos_key} -> {res}")
        else:
            fail_cnt += 1
            print(f"[FAIL] {cos_key}: {res}", file=sys.stderr)

    print(f"Storage sync summary ({_get_storage_provider()}): {ok_cnt} uploaded, {fail_cnt} failed (total {len(files)})")
    return 0 if fail_cnt == 0 else 1


def main():
    parser = argparse.ArgumentParser(description="Upload Tovi assets to configured Object Storage (S3 or COS)")
    parser.add_argument("--sync-dir", required=True, help="Directory of .zip files to upload recursively")
    args = parser.parse_args()
    sys.exit(sync_directory(args.sync_dir))


if __name__ == "__main__":
    main()
