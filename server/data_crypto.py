#!/usr/bin/env python3
"""
Tovi Play · Authenticated At-Rest Data Encryption (AES-256-GCM)

Encrypts all Private Messages (私信), Collaboration Group messages (协作组),
and Community Comments (评论区) at rest on server storage so no plaintext
conversation or comment text exists on disk.

Key precedence (NEVER hardcode secrets in source code):
  1. Environment variable TOVI_DATA_ENC_KEY (base64 / hex / passphrase -> SHA-256 32B key)
  2. Per-storage machine key file `<storage_dir>/.data_enc.key` (auto-created with 0600 perms)
"""
import base64
import hashlib
import hmac
import os
import secrets
import threading

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    _HAS_AESGCM = True
except Exception:
    AESGCM = None
    _HAS_AESGCM = False

ENC_PREFIX_GCM = "enc:v1:"
ENC_PREFIX_CTR = "enc:v1c:"

_KEY_LOCK = threading.RLock()
_KEY_CACHE: dict[str, bytes] = {}


def _derive_32b_key(raw_str: str) -> bytes:
    s = str(raw_str or "").strip()
    try:
        b = base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
        if len(b) == 32:
            return b
    except Exception:
        pass
    try:
        b = bytes.fromhex(s)
        if len(b) == 32:
            return b
    except Exception:
        pass
    return hashlib.sha256(s.encode("utf-8")).digest()


def get_master_key(storage_dir: str) -> bytes:
    env_k = os.environ.get("TOVI_DATA_ENC_KEY", "").strip()
    cache_id = f"env:{hashlib.sha256(env_k.encode()).hexdigest()[:12]}" if env_k else os.path.abspath(storage_dir or ".")
    with _KEY_LOCK:
        if cache_id in _KEY_CACHE:
            return _KEY_CACHE[cache_id]
        if env_k:
            key = _derive_32b_key(env_k)
            _KEY_CACHE[cache_id] = key
            return key
        os.makedirs(storage_dir, exist_ok=True)
        kp = os.path.join(storage_dir, ".data_enc.key")
        if os.path.isfile(kp):
            raw = open(kp, "r", encoding="utf-8").read().strip()
            key = _derive_32b_key(raw)
        else:
            raw_bytes = secrets.token_bytes(32)
            b64 = base64.urlsafe_b64encode(raw_bytes).decode("ascii")
            tmp = kp + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(b64 + "\n")
            try:
                os.chmod(tmp, 0o600)
            except Exception:
                pass
            os.replace(tmp, kp)
            key = raw_bytes
        _KEY_CACHE[cache_id] = key
        return key


def is_encrypted(val) -> bool:
    s = str(val or "")
    return s.startswith(ENC_PREFIX_GCM) or s.startswith(ENC_PREFIX_CTR)


def _ctr_keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    ctr = 0
    while len(out) < length:
        blk = hashlib.sha256(key + nonce + ctr.to_bytes(4, "big")).digest()
        out.extend(blk)
        ctr += 1
    return bytes(out[:length])


def encrypt_text(storage_dir: str, plaintext: str, aad: str = "") -> str:
    s = str(plaintext or "")
    if not s:
        return ""
    if is_encrypted(s):
        return s
    key = get_master_key(storage_dir)
    pt = s.encode("utf-8")
    aad_b = str(aad or "").encode("utf-8")
    nonce = secrets.token_bytes(12)
    if _HAS_AESGCM and AESGCM is not None:
        ct = AESGCM(key).encrypt(nonce, pt, aad_b)
        tok = base64.urlsafe_b64encode(nonce + ct).decode("ascii")
        return ENC_PREFIX_GCM + tok
    # Authenticated SHA-256-CTR + HMAC-SHA256 fallback for minimal environments
    ks = _ctr_keystream(key, nonce, len(pt))
    ct = bytes(a ^ b for a, b in zip(pt, ks))
    mac = hmac.new(key, aad_b + nonce + ct, hashlib.sha256).digest()
    tok = base64.urlsafe_b64encode(nonce + mac + ct).decode("ascii")
    return ENC_PREFIX_CTR + tok


def decrypt_text(storage_dir: str, value: str, aad: str = "") -> str:
    s = str(value or "")
    if not s:
        return ""
    if not is_encrypted(s):
        return s
    key = get_master_key(storage_dir)
    aad_b = str(aad or "").encode("utf-8")
    try:
        if s.startswith(ENC_PREFIX_GCM):
            if not (_HAS_AESGCM and AESGCM is not None):
                return "[加密内容不可解密]"
            raw = base64.urlsafe_b64decode(s[len(ENC_PREFIX_GCM):].encode("ascii"))
            nonce, ct = raw[:12], raw[12:]
            pt = AESGCM(key).decrypt(nonce, ct, aad_b)
            return pt.decode("utf-8")
        if s.startswith(ENC_PREFIX_CTR):
            raw = base64.urlsafe_b64decode(s[len(ENC_PREFIX_CTR):].encode("ascii"))
            nonce, mac, ct = raw[:12], raw[12:44], raw[44:]
            want = hmac.new(key, aad_b + nonce + ct, hashlib.sha256).digest()
            if not hmac.compare_digest(mac, want):
                return "[密文校验失败]"
            ks = _ctr_keystream(key, nonce, len(ct))
            pt = bytes(a ^ b for a, b in zip(ct, ks))
            return pt.decode("utf-8")
    except Exception:
        return "[密文解析异常]"
    return s
