#!/usr/bin/env python3
"""
Tovi Theme Store — High-Security Admin Core Storage & RBAC Store.
Completely isolated from ordinary website user sessions, emails, and 2FA secrets.

Security guarantees:
- 16-char Login ID + 32-char Login Key stored ONLY as salted scrypt hashes (never plaintext).
- Sub-admin credentials auto-destroy if first login does not occur within 24 hours.
- Admin-exclusive QQ email & TOTP (issuer=ToviAdmin) completely separate from watch user prefs.
- Append-only SHA-256 hash-chained audit log with reversible rollback snapshots.
- Soft-takedown quarantine allowing Super Admin one-click restoration.
"""
from datetime import datetime, timezone, timedelta
from email.message import EmailMessage
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import threading
import time
import uuid

import watch_store

CN_TZ = timezone(timedelta(hours=8))
_LOCK = threading.RLock()

ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#%&*+-="

ROLE_LEVEL = {
    "sub_admin": 1,
    "super_admin": 2,
    "cli_root": 3,
}

# Developer badge tiers open for official-site application (Tier 1 is official/admin only)
APPLICABLE_BADGE_TYPES = {
    "creator_l4": {
        "tier": 4,
        "code": "creator_l4",
        "name": "优质创作者",
        "shortLabel": "创作者",
        "color": "#8B5CF6",
        "summary": "面向持续创作高质量表盘、图标、壁纸或字体的原创视觉创作者",
        "minWorks": 1,
        "requiredFields": ["workIds", "specialty", "originalityStatement", "portfolioHighlight", "contactEmail"],
    },
    "dev_l3": {
        "tier": 3,
        "code": "dev_l3",
        "name": "认证开发者",
        "shortLabel": "开发者",
        "color": "#10B981",
        "summary": "面向具备快应用/代码工坊/DialConf/SFON/固件研究能力的开发者",
        "minWorks": 0,
        "requiredFields": ["techStack", "repoOrWorkLinks", "technicalContribution", "securityPledge", "contactEmail"],
    },
    "core_l2": {
        "tier": 2,
        "code": "core_l2",
        "name": "核心认证",
        "shortLabel": "核心",
        "color": "#2563EB",
        "summary": "面向深度参与生态建设、多机型兼容实测、官方精选供稿或社区治理的核心贡献者",
        "minWorks": 0,
        "requiredFields": ["contributionType", "evidenceSummary", "referenceOrHistory", "detailedStatement", "contactEmail"],
    },
    "official_l1": {
        "tier": 1,
        "code": "official_l1",
        "name": "官方认证",
        "shortLabel": "官方",
        "color": "#F59E0B",
        "superAdminOnly": True,
        "summary": "最高等级金色官方认证（仅超级管理员审批），面向核心官方团队、知名开源手表项目官方维护者或经核验的官方合作组织/工作室",
        "minWorks": 1,
        "requiredFields": [
            "orgType", "orgName", "leaderName", "publicProofLinks", "representativeWorks",
            "ownershipVerification", "securityResponsePlan", "detailedStatement",
            "pledgeOriginal", "pledgeAudit", "pledgeAccountSecurity", "contactEmail",
        ],
    },
}

RESERVED_ADMIN_NAMES = {
    "tovi工作室", "tovi官方", "tovi安全助手", "官方", "超级管理员", "系统管理员", "admin", "administrator", "root",
}


def _fmt_ts(ts=None):
    try:
        return datetime.fromtimestamp(int(ts if ts is not None else time.time()), CN_TZ).strftime("%Y-%m-%d %H:%M:%S")
    except Exception:
        return datetime.now(CN_TZ).strftime("%Y-%m-%d %H:%M:%S")


def get_admin_entry_path(storage_dir):
    """
    Return the stealth, non-guessable admin portal path (e.g. '/tovi-sec-xxxxxxxxxxxx').
    Reads TOVI_ADMIN_PATH env var if set; otherwise auto-generates and persists a random
    slug in <storage_dir>/admin/.portal_slug (0600) so /admin is NEVER exposed.
    """
    env_p = str(os.environ.get("TOVI_ADMIN_PATH") or "").strip().strip("/")
    if env_p and env_p.lower() != "admin" and re.match(r"^[A-Za-z0-9_\-]{12,64}$", env_p):
        return "/" + env_p
    slug_path = _p(storage_dir, ".portal_slug")
    with _LOCK:
        if os.path.isfile(slug_path):
            slug = open(slug_path, "r", encoding="utf-8").read().strip().strip("/")
            if slug and slug.lower() != "admin" and re.match(r"^[A-Za-z0-9_\-]{12,64}$", slug):
                return "/" + slug
        slug = "tovi-gate-" + secrets.token_hex(9)
        with open(slug_path, "w", encoding="utf-8") as fp:
            fp.write(slug)
        try:
            os.chmod(slug_path, 0o600)
        except Exception:
            pass
        return "/" + slug


def _admin_dir(storage_dir):
    d = os.path.join(storage_dir, "admin")
    os.makedirs(d, exist_ok=True)
    return d


def _p(storage_dir, name):
    return os.path.join(_admin_dir(storage_dir), name)


def _read_json(path, default):
    with _LOCK:
        if not os.path.isfile(path):
            return json.loads(json.dumps(default))
        try:
            with open(path, "r", encoding="utf-8") as fp:
                return json.load(fp)
        except Exception:
            return json.loads(json.dumps(default))


def _write_json(path, obj):
    with _LOCK:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = f"{path}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
        with open(tmp, "wb") as fp:
            fp.write(json.dumps(obj, ensure_ascii=False, indent=2).encode("utf-8", errors="replace"))
        os.replace(tmp, path)


# ---------- Cryptographic Credential Helpers ----------

def generate_login_id(prefix="TVA"):
    """Generate exact 16-char Login ID."""
    pref = re.sub(r"[^A-Z0-9]", "", str(prefix or "TVA").upper())[:4]
    rem = 16 - len(pref)
    return pref + "".join(secrets.choice(ID_ALPHABET) for _ in range(rem))


def generate_login_key():
    """Generate exact 32-char high-entropy Login Key."""
    return "".join(secrets.choice(KEY_ALPHABET) for _ in range(32))


def hash_secret(secret_text):
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(str(secret_text).encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${dk.hex()}"


def verify_secret(secret_text, stored_hash):
    if not secret_text or not stored_hash or "$" not in str(stored_hash):
        return False
    try:
        alg, salt_hex, dk_hex = str(stored_hash).split("$", 2)
        if alg != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
        actual = hashlib.scrypt(str(secret_text).encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=len(expected))
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def hash_lookup_index(storage_dir, login_id):
    """Keyed HMAC-SHA256 index for constant-time Login ID lookup without storing plaintext ID."""
    pepper_path = _p(storage_dir, ".admin_pepper")
    with _LOCK:
        if os.path.isfile(pepper_path):
            pepper = open(pepper_path, "rb").read().strip()
        else:
            pepper = secrets.token_bytes(32)
            with open(pepper_path, "wb") as fp:
                fp.write(pepper)
            try:
                os.chmod(pepper_path, 0o600)
            except Exception:
                pass
    norm = str(login_id or "").strip().upper()
    return hmac.new(pepper, norm.encode("utf-8"), hashlib.sha256).hexdigest()


# ---------- Isolated Admin QQ SMTP Sender ----------

def send_admin_smtp_mail(to_email, subject, body_text):
    user = os.environ.get("SMTP_USER", "").strip()
    pwd = os.environ.get("SMTP_PASS", "").strip()
    if not user or not pwd:
        raise RuntimeError("服务端尚未配置 QQ 邮箱 SMTP 凭据")
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Tovi管理安全中心 <{user}>"
    msg["To"] = str(to_email or "").strip()
    msg.set_content(body_text)
    with smtplib.SMTP_SSL("smtp.qq.com", 465, timeout=15) as srv:
        srv.login(user, pwd)
        srv.send_message(msg)


# ---------- Admin Accounts & 24h Auto-Destroy ----------

def load_accounts(storage_dir):
    return _read_json(_p(storage_dir, "accounts.json"), {"admins": {}})


def save_accounts(storage_dir, data):
    _write_json(_p(storage_dir, "accounts.json"), data)


def sweep_expired_sub_admins(storage_dir):
    """Auto-destroy any sub-admin account that failed to log in within 24 hours."""
    now = int(time.time())
    destroyed = []
    with _LOCK:
        data = load_accounts(storage_dir)
        admins = data.get("admins") or {}
        changed = False
        for aid, rec in list(admins.items()):
            if not isinstance(rec, dict):
                continue
            if rec.get("role") != "sub_admin":
                continue
            if rec.get("status") == "pending_first_login":
                deadline = int(rec.get("firstLoginDeadline") or 0)
                if deadline > 0 and now > deadline and int(rec.get("firstLoginAt") or 0) == 0:
                    rec["status"] = "expired_destroyed"
                    rec["loginIdIndex"] = ""
                    rec["loginIdHash"] = ""
                    rec["loginKeyHash"] = ""
                    rec["destroyedAt"] = now
                    rec["destroyReason"] = "24小时内未首次登录，登录ID与登录密钥已自动销毁"
                    changed = True
                    destroyed.append(aid)
                    # Remove admin SVG badge if granted on approval
                    _revoke_admin_virtual_badge(storage_dir, rec.get("studioAccountId") or "")
                    btok = rec.get("boundWatchToken") or ""
                    if btok:
                        try:
                            watch_store.push_notification(
                                storage_dir, btok, "system", "SAFETY_BOT", "Tovi安全助手",
                                snippet="您的子管理员初始登录密钥因超过 24 小时未首次登录已被系统自动销毁，如需加入请重新提交管理员申请。",
                                body="您的子管理员初始登录凭据（16位登录ID + 32位登录密钥）超过 24 小时未尝试登录，系统安全引擎已自动永久销毁该凭据。如需继续申请，请前往官网重新提交管理员申请表。",
                            )
                        except Exception:
                            pass
                    append_audit(
                        storage_dir,
                        admin_id="SYSTEM",
                        admin_name="安全守护引擎",
                        role="cli_root",
                        action="sub_admin_expired_destroy",
                        target_type="admin",
                        target_id=aid,
                        summary=f"子管理员 {rec.get('displayName') or aid} 24小时未登录，凭据已自动销毁",
                    )
        if changed:
            save_accounts(storage_dir, data)
    return destroyed


def _grant_admin_virtual_badge(storage_dir, studio_aid, display_name):
    if not studio_aid or studio_aid == "OFFICIAL":
        return
    p = os.path.join(storage_dir, "badges.json")
    bdata = _read_json(p, {"users": {}})
    users = bdata.setdefault("users", {})
    users[studio_aid.upper()] = {
        "tier": 1,
        "label": "官方管理员",
        "desc": f"Tovi 主题商店官方管理员 · {display_name}",
        "updatedAt": int(time.time()),
    }
    _write_json(p, bdata)


def _revoke_admin_virtual_badge(storage_dir, studio_aid):
    if not studio_aid or studio_aid == "OFFICIAL":
        return
    p = os.path.join(storage_dir, "badges.json")
    bdata = _read_json(p, {"users": {}})
    users = bdata.get("users") or {}
    if studio_aid.upper() in users:
        users.pop(studio_aid.upper(), None)
        _write_json(p, bdata)


def create_admin_account(
    storage_dir,
    role,
    display_name,
    bound_watch_token="",
    applicant_qq_email="",
    created_by="cli_root",
    application_id="",
):
    """Create a super_admin or sub_admin account and return (account_view, login_id, login_key)."""
    assert role in ("super_admin", "sub_admin")
    now = int(time.time())
    aid = ("SA_" if role == "super_admin" else "ADM_") + secrets.token_hex(4).upper()
    login_id = generate_login_id("TVSA" if role == "super_admin" else "TVAD")
    login_key = generate_login_key()
    norm_watch = watch_store.normalize_token(bound_watch_token)
    clean_name = str(display_name or ("Tovi超级管理员" if role == "super_admin" else f"Tovi管理员_{aid[-4:]}")).strip()[:24]
    studio_id = "OFFICIAL" if role == "super_admin" else aid

    rec = {
        "adminId": aid,
        "role": role,
        "displayName": "Tovi工作室" if role == "super_admin" else clean_name,
        "adminNick": clean_name,
        "avatarUrl": "",
        "bio": "Tovi 个性主题商店官方管理员" if role == "sub_admin" else "Tovi 个性主题商店超级管理员",
        "studioAccountId": studio_id,
        "boundWatchToken": norm_watch,
        "applicantEmail": str(applicant_qq_email or "").strip().lower(),
        # Completely isolated Admin MFA (separate from website user email/2FA!)
        "adminEmail": "",
        "adminEmailVerified": False,
        "adminTotpSecret": "",
        "adminTotpEnabled": False,
        "loginIdIndex": hash_lookup_index(storage_dir, login_id),
        "loginIdMasked": f"{login_id[:4]}********{login_id[-4:]}",
        "loginIdHash": hash_secret(login_id),
        "loginKeyHash": hash_secret(login_key),
        "status": "active" if role == "super_admin" else "pending_first_login",
        "createdAt": now,
        "createdBy": created_by,
        "applicationId": application_id,
        "firstLoginDeadline": (now + 86400) if role == "sub_admin" else 0,
        "firstLoginAt": 0,
        "lastLoginAt": 0,
        "renameHistory": [],
        "riskScore": 0,
        "riskEvents": [],
        "banInfo": None,
    }

    with _LOCK:
        data = load_accounts(storage_dir)
        data.setdefault("admins", {})[aid] = rec
        save_accounts(storage_dir, data)

    if role == "sub_admin":
        _grant_admin_virtual_badge(storage_dir, studio_id, clean_name)

    return public_admin_view(rec, include_private=True), login_id, login_key


def rotate_admin_credentials(storage_dir, admin_id):
    """Rotate 32-char Login Key (and optionally return new key) for an active admin."""
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return None, ""
        new_key = generate_login_key()
        rec["loginKeyHash"] = hash_secret(new_key)
        rec["keyRotatedAt"] = int(time.time())
        save_accounts(storage_dir, data)
        return public_admin_view(rec, include_private=True), new_key


def find_admin_by_login_id(storage_dir, login_id):
    sweep_expired_sub_admins(storage_dir)
    idx = hash_lookup_index(storage_dir, login_id)
    data = load_accounts(storage_dir)
    for rec in (data.get("admins") or {}).values():
        if rec.get("loginIdIndex") and hmac.compare_digest(rec["loginIdIndex"], idx):
            return rec
    return None


def get_admin(storage_dir, admin_id):
    sweep_expired_sub_admins(storage_dir)
    data = load_accounts(storage_dir)
    return (data.get("admins") or {}).get(admin_id)


def get_admin_by_studio_id(storage_dir, studio_id):
    sid = str(studio_id or "").strip().upper()
    if not sid or not sid.startswith("ADM_"):
        return None
    data = load_accounts(storage_dir)
    for rec in (data.get("admins") or {}).values():
        if str(rec.get("studioAccountId") or "").upper() == sid:
            return rec
    return None


def list_admins(storage_dir, include_risk_events=False):
    sweep_expired_sub_admins(storage_dir)
    data = load_accounts(storage_dir)
    out = []
    for rec in (data.get("admins") or {}).values():
        v = public_admin_view(rec, include_private=False)
        if include_risk_events:
            v["recentRiskEvents"] = list(rec.get("riskEvents") or [])[-8:]
        out.append(v)
    out.sort(key=lambda x: (0 if x["role"] == "super_admin" else 1, -int(x.get("createdAt") or 0)))
    return out


def is_admin_banned(rec):
    if not rec:
        return True, "账号不存在"
    st = rec.get("status")
    if st == "revoked":
        return True, "该管理员权限已被永久吊销"
    if st == "expired_destroyed":
        return True, "初始登录凭据因 24 小时内未首次登录已自动销毁，请重新申请"
    bi = rec.get("banInfo")
    if st == "banned" and isinstance(bi, dict):
        if bi.get("permanent"):
            return True, bi.get("reason") or "因严重安全违规已被永久封禁"
        until = int(bi.get("until") or 0)
        if until > int(time.time()):
            rem_h = max(1, int((until - time.time() + 3599) // 3600))
            return True, f"{bi.get('reason') or '风控封禁'}（剩余约 {rem_h} 小时）"
    return False, ""


def public_admin_view(rec, include_private=False):
    if not isinstance(rec, dict):
        return None
    now = int(time.time())
    bi = rec.get("banInfo")
    active_ban = None
    if rec.get("status") == "banned" and isinstance(bi, dict):
        if bi.get("permanent") or int(bi.get("until") or 0) > now:
            active_ban = dict(bi)
    deadline = int(rec.get("firstLoginDeadline") or 0)
    pending_rem = max(0, deadline - now) if rec.get("status") == "pending_first_login" and deadline > 0 else 0
    v = {
        "adminId": rec.get("adminId"),
        "role": rec.get("role"),
        "roleLabel": "超级管理员" if rec.get("role") == "super_admin" else "子管理员",
        "displayName": rec.get("displayName"),
        "adminNick": rec.get("adminNick") or rec.get("displayName"),
        "avatarUrl": rec.get("avatarUrl") or "",
        "bio": rec.get("bio") or "",
        "studioAccountId": rec.get("studioAccountId") or "",
        "loginIdMasked": rec.get("loginIdMasked") or "",
        "status": rec.get("status"),
        "createdAt": int(rec.get("createdAt") or 0),
        "createdAtText": _fmt_ts(rec.get("createdAt") or 0),
        "firstLoginAt": int(rec.get("firstLoginAt") or 0),
        "firstLoginDeadline": deadline,
        "pendingExpireSec": pending_rem,
        "lastLoginAt": int(rec.get("lastLoginAt") or 0),
        "lastLoginAtText": _fmt_ts(rec["lastLoginAt"]) if rec.get("lastLoginAt") else "从未登录",
        "adminEmailVerified": bool(rec.get("adminEmailVerified") and rec.get("adminEmail")),
        "adminEmailMasked": watch_store._mask_email(rec.get("adminEmail")) if rec.get("adminEmail") else "",
        "adminTotpEnabled": bool(rec.get("adminTotpEnabled") and rec.get("adminTotpSecret")),
        "hasBoundWatch": bool(rec.get("boundWatchToken")),
        "riskScore": int(rec.get("riskScore") or 0),
        "riskEventsCount": len(rec.get("riskEvents") or []),
        "banInfo": active_ban,
    }
    if include_private:
        # Watch binding is ONLY visible to the admin themselves!
        bt = rec.get("boundWatchToken") or ""
        v["boundWatchCode"] = f"{bt[:4]}-{bt[4:]}" if len(bt) == 8 else bt
        v["adminEmail"] = rec.get("adminEmail") or ""
        v["recentRiskEvents"] = list(rec.get("riskEvents") or [])[-12:]
    return v


def update_admin_profile(storage_dir, admin_id, display_name=None, avatar_url=None, bio=None):
    """Update sub-admin's own Admin Account profile (limited rename: max once/14d, no impersonation)."""
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return False, "管理员不存在", None
        now = int(time.time())
        if display_name is not None:
            new_name = str(display_name).strip()
            if rec.get("role") == "super_admin":
                return False, "Tovi工作室官方名称已锁定，不可修改", None
            if len(new_name) < 2 or len(new_name) > 16:
                return False, "管理员账号名称需为 2~16 个字符", None
            if new_name.lower() in RESERVED_ADMIN_NAMES or "tovi工作室" in new_name.lower() or "安全助手" in new_name.lower():
                return False, "该名称为官方保留名称，不可使用", None
            if new_name != rec.get("displayName"):
                hist = list(rec.get("renameHistory") or [])
                if hist and (now - int(hist[-1] or 0)) < 14 * 86400:
                    days_left = max(1, int((14 * 86400 - (now - int(hist[-1]))) // 86400) + 1)
                    return False, f"子管理员账号实行有限改名（14天一次），请 {days_left} 天后再试", None
                # Uniqueness across admins & users
                for oaid, orec in (data.get("admins") or {}).items():
                    if oaid != admin_id and str(orec.get("displayName") or "").lower() == new_name.lower():
                        return False, "该管理员名称已被占用", None
                if watch_store.nickname_taken(storage_dir, "", new_name):
                    return False, "该名称已被社区用户占用，请更换", None
                hist.append(now)
                rec["renameHistory"] = hist[-10:]
                rec["displayName"] = new_name
                rec["adminNick"] = new_name
                _grant_admin_virtual_badge(storage_dir, rec.get("studioAccountId") or "", new_name)
        if avatar_url is not None:
            rec["avatarUrl"] = str(avatar_url).strip()[:300]
        if bio is not None:
            rec["bio"] = str(bio).strip()[:120]
        save_accounts(storage_dir, data)
        return True, "管理员资料已更新", public_admin_view(rec, include_private=True)


def get_official_studio_profile(storage_dir):
    """Editable official studio bio/avatar/cover (name locked to Tovi工作室)."""
    raw = _read_json(_p(storage_dir, "official_profile.json"), {})
    return {
        "nickname": "Tovi工作室",
        "bio": str(raw.get("bio") or "Tovi 个性主题商店官方团队 · 精选原厂表盘、全局字体与兼容套装"),
        "avatarUrl": str(raw.get("avatarUrl") or ""),
        "coverPreset": str(raw.get("coverPreset") or "official"),
        "coverUrl": str(raw.get("coverUrl") or ""),
        "updatedAt": int(raw.get("updatedAt") or 0),
    }


def update_official_studio_profile(storage_dir, bio=None, avatar_url=None, cover_preset=None, cover_url=None):
    with _LOCK:
        cur = get_official_studio_profile(storage_dir)
        if bio is not None:
            cur["bio"] = str(bio).strip()[:160] or cur["bio"]
        if avatar_url is not None:
            cur["avatarUrl"] = str(avatar_url).strip()[:300]
        if cover_preset is not None:
            cur["coverPreset"] = str(cover_preset).strip()[:32] or "official"
        if cover_url is not None:
            cur["coverUrl"] = str(cover_url).strip()[:300]
        cur["nickname"] = "Tovi工作室"  # Permanently locked
        cur["updatedAt"] = int(time.time())
        _write_json(_p(storage_dir, "official_profile.json"), cur)
        return cur


# ---------- Isolated Admin Email OTP & TOTP ----------

def create_admin_email_otp(storage_dir, admin_id, target_email, purpose="bind"):
    em = str(target_email or "").strip().lower()
    if not re.match(r"^[a-zA-Z0-9._%+-]+@qq\.com$", em):
        return False, "后台仅支持绑定标准 QQ 邮箱（@qq.com）", None
    now = int(time.time())
    p = _p(storage_dir, "email_otps.json")
    with _LOCK:
        data = _read_json(p, {"otps": {}})
        otps = data.get("otps") or {}
        key = f"{admin_id}:{purpose}"
        prev = otps.get(key)
        if prev and now - int(prev.get("sentAt") or 0) < 45:
            return False, "发送过于频繁，请 45 秒后再试", None
        code = f"{secrets.randbelow(1000000):06d}"
        otps[key] = {
            "email": em,
            "codeHash": hash_secret(code),
            "sentAt": now,
            "expiresAt": now + 600,
            "attempts": 0,
        }
        _write_json(p, {"otps": otps})
    return True, "验证码已生成", code


def rollback_admin_email_otp(storage_dir, admin_id, purpose="bind"):
    """Roll back OTP cooldown record when SMTP delivery fails so the admin can retry immediately."""
    p = _p(storage_dir, "email_otps.json")
    key = f"{admin_id}:{purpose}"
    with _LOCK:
        data = _read_json(p, {"otps": {}})
        otps = data.get("otps") or {}
        if key in otps:
            otps.pop(key, None)
            _write_json(p, {"otps": otps})


def verify_admin_email_otp(storage_dir, admin_id, code, purpose="bind", expected_email=""):
    p = _p(storage_dir, "email_otps.json")
    now = int(time.time())
    key = f"{admin_id}:{purpose}"
    with _LOCK:
        data = _read_json(p, {"otps": {}})
        otps = data.get("otps") or {}
        rec = otps.get(key)
        if not rec:
            return False, "请先发送后台邮箱验证码", ""
        if now > int(rec.get("expiresAt") or 0):
            otps.pop(key, None)
            _write_json(p, {"otps": otps})
            return False, "验证码已过期，请重新发送", ""
        if int(rec.get("attempts") or 0) >= 5:
            otps.pop(key, None)
            _write_json(p, {"otps": otps})
            return False, "错误次数过多，请重新发送验证码", ""
        if expected_email and rec.get("email") != expected_email.strip().lower():
            return False, "邮箱地址不一致", ""
        if not verify_secret(str(code or "").strip(), rec.get("codeHash")):
            rec["attempts"] = int(rec.get("attempts") or 0) + 1
            _write_json(p, {"otps": otps})
            return False, "后台邮箱验证码错误", ""
        em = rec.get("email") or ""
        otps.pop(key, None)
        _write_json(p, {"otps": otps})
        return True, "验证通过", em


def bind_admin_email(storage_dir, admin_id, email):
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return None
        rec["adminEmail"] = str(email).strip().lower()
        rec["adminEmailVerified"] = True
        save_accounts(storage_dir, data)
        return public_admin_view(rec, include_private=True)


def setup_admin_totp(storage_dir, admin_id):
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return None
        sec = watch_store.generate_totp_secret()
        rec["adminTotpPending"] = sec
        save_accounts(storage_dir, data)
        label = f"{rec.get('adminId')}_{rec.get('displayName') or 'Admin'}"
        uri = watch_store.totp_uri(sec, label, issuer="ToviAdmin")
        return {"secret": sec, "otpauthUri": uri, "issuer": "ToviAdmin"}


def confirm_admin_totp(storage_dir, admin_id, code):
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return False, "管理员不存在", None
        sec = rec.get("adminTotpPending") or ""
        if not sec:
            return False, "请先生成 2FA 密钥", None
        if not watch_store.verify_totp(sec, code):
            return False, "6 位动态口令错误", None
        rec["adminTotpSecret"] = sec
        rec["adminTotpEnabled"] = True
        rec.pop("adminTotpPending", None)
        save_accounts(storage_dir, data)
        return True, "后台专属 2FA 已启用（与官网独立）", public_admin_view(rec, include_private=True)


def disable_admin_totp(storage_dir, admin_id, code):
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec or not rec.get("adminTotpEnabled"):
            return False, "尚未启用后台 2FA", None
        if not watch_store.verify_totp(rec.get("adminTotpSecret"), code):
            return False, "当前 2FA 口令错误", None
        rec["adminTotpEnabled"] = False
        rec["adminTotpSecret"] = ""
        save_accounts(storage_dir, data)
        return True, "已关闭后台 2FA", public_admin_view(rec, include_private=True)


# ---------- Admin Sessions & Login Challenges ----------

def _ip_prefix(ip):
    s = str(ip or "").strip()
    if "." in s:
        parts = s.split(".")
        return ".".join(parts[:3]) if len(parts) >= 3 else s
    if ":" in s:
        parts = s.split(":")
        return ":".join(parts[:4])
    return s


def _ua_hash(ua):
    return hashlib.sha256(str(ua or "").strip().encode("utf-8")).hexdigest()[:16]


def create_login_challenge(storage_dir, admin_rec, ip, ua):
    now = int(time.time())
    cid = "ach_" + secrets.token_urlsafe(24)
    need_email = bool(admin_rec.get("adminEmailVerified") and admin_rec.get("adminEmail"))
    need_totp = bool(admin_rec.get("adminTotpEnabled") and admin_rec.get("adminTotpSecret"))
    p = _p(storage_dir, "challenges.json")
    with _LOCK:
        data = _read_json(p, {"login": {}, "qr": {}})
        lg = {k: v for k, v in (data.get("login") or {}).items() if int(v.get("expiresAt") or 0) > now}
        lg[cid] = {
            "adminId": admin_rec["adminId"],
            "needEmail": need_email,
            "needTotp": need_totp,
            "ip": ip,
            "uaHash": _ua_hash(ua),
            "createdAt": now,
            "expiresAt": now + 600,
        }
        data["login"] = lg
        _write_json(p, data)
    return {
        "challengeId": cid,
        "needEmail": need_email,
        "needTotp": need_totp,
        "emailMasked": watch_store._mask_email(admin_rec.get("adminEmail")) if need_email else "",
    }


def get_login_challenge(storage_dir, cid):
    p = _p(storage_dir, "challenges.json")
    data = _read_json(p, {"login": {}, "qr": {}})
    rec = (data.get("login") or {}).get(cid)
    if not rec or int(rec.get("expiresAt") or 0) <= int(time.time()):
        return None
    return rec


def consume_login_challenge(storage_dir, cid):
    p = _p(storage_dir, "challenges.json")
    with _LOCK:
        data = _read_json(p, {"login": {}, "qr": {}})
        rec = (data.get("login") or {}).pop(cid, None)
        _write_json(p, data)
        return rec


def create_admin_session(storage_dir, admin_id, ip, ua):
    now = int(time.time())
    sid = "asess_" + secrets.token_urlsafe(36)
    with _LOCK:
        acc_data = load_accounts(storage_dir)
        rec = (acc_data.get("admins") or {}).get(admin_id)
        if not rec:
            return None
        if rec.get("status") == "pending_first_login":
            rec["status"] = "active"
            rec["firstLoginAt"] = now
        elif int(rec.get("firstLoginAt") or 0) == 0:
            rec["firstLoginAt"] = now
        rec["lastLoginAt"] = now
        save_accounts(storage_dir, acc_data)

        sp = _p(storage_dir, "sessions.json")
        sdata = _read_json(sp, {"sessions": {}})
        sessions = {k: v for k, v in (sdata.get("sessions") or {}).items() if int(v.get("expiresAt") or 0) > now}
        sessions[sid] = {
            "adminId": admin_id,
            "role": rec["role"],
            "ip": ip,
            "ipPrefix": _ip_prefix(ip),
            "uaHash": _ua_hash(ua),
            "createdAt": now,
            "lastSeenAt": now,
            "expiresAt": now + 12 * 3600,
            "idleTimeout": 2 * 3600,
            "qrVerifiedAt": 0,
        }
        _write_json(sp, {"sessions": sessions})
    return sid


def verify_admin_session(storage_dir, sid, ip, ua):
    if not sid:
        return None, None, "未登录管理后台"
    sweep_expired_sub_admins(storage_dir)
    now = int(time.time())
    sp = _p(storage_dir, "sessions.json")
    with _LOCK:
        sdata = _read_json(sp, {"sessions": {}})
        sessions = sdata.get("sessions") or {}
        sess = sessions.get(sid)
        if not sess:
            return None, None, "会话已失效，请重新登录"
        if now > int(sess.get("expiresAt") or 0) or (now - int(sess.get("lastSeenAt") or 0)) > int(sess.get("idleTimeout") or 7200):
            sessions.pop(sid, None)
            _write_json(sp, {"sessions": sessions})
            return None, None, "后台会话超时，请重新登录"
        rec = get_admin(storage_dir, sess.get("adminId"))
        banned, bmsg = is_admin_banned(rec)
        if banned:
            sessions.pop(sid, None)
            _write_json(sp, {"sessions": sessions})
            return None, None, bmsg
        # Track UA/IP shift (anomaly flag handled by security engine)
        sess["ipShifted"] = bool(sess.get("ipPrefix") and _ip_prefix(ip) != sess.get("ipPrefix"))
        sess["uaShifted"] = bool(sess.get("uaHash") and _ua_hash(ua) != sess.get("uaHash"))
        sess["lastSeenAt"] = now
        sess["currentIp"] = ip
        _write_json(sp, {"sessions": sessions})
        return sess, rec, ""


def revoke_admin_session(storage_dir, sid):
    sp = _p(storage_dir, "sessions.json")
    with _LOCK:
        sdata = _read_json(sp, {"sessions": {}})
        (sdata.get("sessions") or {}).pop(sid, None)
        _write_json(sp, sdata)


def revoke_all_sessions_for_admin(storage_dir, admin_id):
    sp = _p(storage_dir, "sessions.json")
    with _LOCK:
        sdata = _read_json(sp, {"sessions": {}})
        sessions = {k: v for k, v in (sdata.get("sessions") or {}).items() if v.get("adminId") != admin_id}
        _write_json(sp, {"sessions": sessions})


def mark_session_qr_verified(storage_dir, sid):
    sp = _p(storage_dir, "sessions.json")
    now = int(time.time())
    with _LOCK:
        sdata = _read_json(sp, {"sessions": {}})
        sess = (sdata.get("sessions") or {}).get(sid)
        if sess:
            sess["qrVerifiedAt"] = now
            sess["ipShifted"] = False
            _write_json(sp, sdata)
    return now


# ---------- Watch Camera QR Challenge (No Manual Typing!) ----------

def create_qr_challenge(storage_dir, admin_id, sid, reason="敏感操作核验"):
    now = int(time.time())
    qcid = "qch_" + secrets.token_urlsafe(18)
    p = _p(storage_dir, "challenges.json")
    with _LOCK:
        data = _read_json(p, {"login": {}, "qr": {}})
        qr_map = {k: v for k, v in (data.get("qr") or {}).items() if int(v.get("expiresAt") or 0) > now}
        qr_map[qcid] = {
            "adminId": admin_id,
            "sid": sid,
            "reason": str(reason or "安全身份复核")[:80],
            "createdAt": now,
            "expiresAt": now + 180,
            "attempts": 0,
        }
        data["qr"] = qr_map
        _write_json(p, data)
    return {"qrChallengeId": qcid, "reason": str(reason), "expiresIn": 180}


def verify_qr_challenge(storage_dir, qcid, admin_id, sid, scanned_payload, scan_method=""):
    if scan_method != "camera_qr":
        return False, "仅允许通过摄像头扫描手表二维码，禁止手动输入识别码", True
    p = _p(storage_dir, "challenges.json")
    now = int(time.time())
    with _LOCK:
        data = _read_json(p, {"login": {}, "qr": {}})
        qr_map = data.get("qr") or {}
        rec = qr_map.get(qcid)
        if not rec or rec.get("adminId") != admin_id or rec.get("sid") != sid or now > int(rec.get("expiresAt") or 0):
            return False, "扫码挑战已过期，请重新发起", False
        admin_rec = get_admin(storage_dir, admin_id)
        expected_tok = watch_store.normalize_token((admin_rec or {}).get("boundWatchToken"))
        if not expected_tok:
            return False, "当前管理员尚未绑定手表", False
        raw = str(scanned_payload or "").strip()
        if raw.upper().startswith("TOVI_BIND:"):
            raw = raw.split(":", 1)[1].strip()
        m = re.search(r"([A-Za-z0-9]{4}-?[A-Za-z0-9]{4})", raw)
        scanned_tok = watch_store.normalize_token(m.group(1) if m else raw)
        if not scanned_tok or not hmac.compare_digest(scanned_tok, expected_tok):
            rec["attempts"] = int(rec.get("attempts") or 0) + 1
            if rec["attempts"] >= 3:
                qr_map.pop(qcid, None)
            _write_json(p, data)
            return False, "扫描到的手表二维码与当前管理员绑定手表不匹配", True
        qr_map.pop(qcid, None)
        _write_json(p, data)
    mark_session_qr_verified(storage_dir, sid)
    return True, "手表扫码身份复核通过（45 分钟内免重复扫码）", False


# ---------- Applications (Developer Badges & Sub-Admin Recruitment) ----------

def submit_application(storage_dir, app_kind, applicant_token, payload):
    """Submit a rigorous Developer Badge or Sub-Admin application."""
    tok = watch_store.normalize_token(applicant_token)
    if not tok:
        return False, "请先绑定您的手表账号后再提交申请", None
    wrec = watch_store.get_watch_by_token(storage_dir, tok)
    if not wrec:
        return False, "未找到对应的手表账号记录", None
    prof = watch_store._public_profile_view(wrec)
    pub_id = watch_store.public_id_for_token(storage_dir, tok)
    now = int(time.time())

    p = _p(storage_dir, "applications.json")
    with _LOCK:
        data = _read_json(p, {"items": []})
        items = data.get("items") or []
        # Prevent duplicate pending submission of same kind
        for ex in items:
            if ex.get("applicantToken") == tok and ex.get("kind") == app_kind and ex.get("status") == "pending":
                return False, "您已有同类型待审核申请，请耐心等待审批结果", None

        if app_kind == "developer_badge":
            btype = str(payload.get("badgeType") or "").strip()
            bdef = APPLICABLE_BADGE_TYPES.get(btype)
            if not bdef:
                return False, "请选择有效的开发者/创作者认证标签类型", None
            email = str(payload.get("contactEmail") or "").strip().lower()
            if not re.match(r"^[a-zA-Z0-9._%+-]+@qq\.com$", email):
                return False, "请填写有效的联系 QQ 邮箱（@qq.com）", None
            answers = {}
            if btype == "creator_l4":
                work_ids = [x.strip() for x in re.split(r"[,，\s]+", str(payload.get("workIds") or "")) if x.strip()]
                specialty = str(payload.get("specialty") or "").strip()
                orig = str(payload.get("originalityStatement") or "").strip()
                hl = str(payload.get("portfolioHighlight") or "").strip()
                if not work_ids:
                    return False, "请填写至少 1 个您上传的代表作品 ID（支持主题 ID、RPK 应用 ID 或代表项目名称）", None
                if len(specialty) < 2:
                    return False, "请填写您的主要创作方向（如 RPK 快应用 / 表盘图标 / 字体壁纸 / 教程攻略等）", None
                if len(orig) < 15:
                    return False, "请认真填写原创声明与素材/代码来源说明（不少于 15 字）", None
                if len(hl) < 30:
                    return False, "请详细阐述代表作品特色、实用价值或实机体验亮点（不少于 30 字）", None
                answers = {
                    "workIds": work_ids[:10],
                    "specialty": specialty[:60],
                    "originalityStatement": orig[:500],
                    "portfolioHighlight": hl[:800],
                    "contactEmail": email,
                }
            elif btype == "dev_l3":
                stack = str(payload.get("techStack") or "").strip()
                links = str(payload.get("repoOrWorkLinks") or "").strip()
                contrib = str(payload.get("technicalContribution") or "").strip()
                pledge = bool(payload.get("securityPledge"))
                if len(stack) < 4:
                    return False, "请填写您的核心技术方向（如快应用 RPK / JS / Python / 工具开发 / 固件研究 / 主题工程等）", None
                if len(links) < 4:
                    return False, "请提供已发布应用 ID、主题作品 ID、开源仓库链接或技术成果证明", None
                if len(contrib) < 50:
                    return False, "请详细说明您的开发能力、项目实践或社区技术贡献（不少于 50 字）", None
                if not pledge:
                    return False, "请勾选并同意《Tovi Play 认证开发者安全规范与原创合规承诺书》", None
                answers = {
                    "techStack": stack[:160],
                    "repoOrWorkLinks": links[:400],
                    "technicalContribution": contrib[:1000],
                    "securityPledge": True,
                    "contactEmail": email,
                }
            elif btype == "official_l1":
                org_type = str(payload.get("orgType") or "").strip()
                org_name = str(payload.get("orgName") or "").strip()
                leader = str(payload.get("leaderName") or "").strip()
                pub_links_raw = str(payload.get("publicProofLinks") or "").strip()
                pub_links = [x.strip() for x in re.split(r"[\n,;，；]+", pub_links_raw) if x.strip()]
                rep_works = str(payload.get("representativeWorks") or "").strip()
                own_ver = str(payload.get("ownershipVerification") or "").strip()
                sec_plan = str(payload.get("securityResponsePlan") or "").strip()
                stmt = str(payload.get("detailedStatement") or "").strip()
                p_orig = bool(payload.get("pledgeOriginal"))
                p_audit = bool(payload.get("pledgeAudit"))
                p_sec = bool(payload.get("pledgeAccountSecurity"))
                if len(org_type) < 2:
                    return False, "请选择官方认证申请主体类型（官方团队成员 / 开源项目官方维护者 / 合作工作室或组织）", None
                if len(org_name) < 2 or len(org_name) > 40:
                    return False, "请填写规范的团队/工作室/项目官方名称（2~40 字）", None
                if len(leader) < 2 or len(leader) > 30:
                    return False, "请填写负责人或核心维护者称呼（2~30 字）", None
                if len(pub_links) < 2 or any(("http://" not in u and "https://" not in u and "." not in u) for u in pub_links[:2]):
                    return False, "官方认证须提供至少 2 个可公开核验的外部背书链接（如 GitHub/Gitee/B站/官网/QQ群等，每行一个）", None
                if len(rep_works) < 15:
                    return False, "请详细列举已发布的代表作品 ID、项目成果或生态贡献清单（不少于 15 字）", None
                if len(own_ver) < 20:
                    return False, "请说明公开平台归属核验方式（例如可在 GitHub/B站主页简介放置平台核验码，不少于 20 字）", None
                if len(sec_plan) < 20:
                    return False, "请填写安全应急响应承诺与问题处置机制（不少于 20 字）", None
                if len(stmt) < 80:
                    return False, "官方认证申请综述须详尽严谨（不少于 80 字）", None
                if not (p_orig and p_audit and p_sec):
                    return False, "官方认证须全部勾选三项合规与安全承诺声明方可提交", None
                answers = {
                    "orgType": org_type[:40],
                    "orgName": org_name[:40],
                    "leaderName": leader[:30],
                    "publicProofLinks": pub_links[:6],
                    "representativeWorks": rep_works[:600],
                    "ownershipVerification": own_ver[:500],
                    "securityResponsePlan": sec_plan[:500],
                    "detailedStatement": stmt[:1500],
                    "pledgeOriginal": True,
                    "pledgeAudit": True,
                    "pledgeAccountSecurity": True,
                    "contactEmail": email,
                }
            else:  # core_l2
                ctype = str(payload.get("contributionType") or "").strip()
                evid = str(payload.get("evidenceSummary") or "").strip()
                ref = str(payload.get("referenceOrHistory") or "").strip()
                stmt = str(payload.get("detailedStatement") or "").strip()
                if len(ctype) < 2:
                    return False, "请填写核心贡献类别（如应用开发 / 多机型实测 / 生态工具 / 主题创作 / 社区共建）", None
                if len(evid) < 20:
                    return False, "请列举核心贡献证据（应用或主题 ID / 实机测试记录 / 问题修复 / 文档贡献，不少于 20 字）", None
                if len(stmt) < 60:
                    return False, "请填写详细核心贡献综述（不少于 60 字）", None
                answers = {
                    "contributionType": ctype[:80],
                    "evidenceSummary": evid[:600],
                    "referenceOrHistory": ref[:300],
                    "detailedStatement": stmt[:1200],
                    "contactEmail": email,
                }

            app_obj = {
                "id": "app_" + secrets.token_hex(5),
                "kind": "developer_badge",
                "badgeType": btype,
                "badgeTier": bdef["tier"],
                "badgeName": bdef["name"],
                "applicantToken": tok,
                "applicantPublicId": pub_id,
                "applicantName": prof.get("nickname") or "表友",
                "applicantAvatar": prof.get("avatarUrl") or "",
                "answers": answers,
                "status": "pending",
                "createdAt": now,
                "createdAtText": _fmt_ts(now),
                "reviewedAt": 0,
                "reviewedBy": "",
                "reviewedByName": "",
                "reviewNote": "",
            }
        elif app_kind == "sub_admin":
            desired = str(payload.get("desiredAdminName") or "").strip()
            qq_email = str(payload.get("qqEmail") or "").strip().lower()
            online_hrs = str(payload.get("onlineSchedule") or "").strip()
            exp = str(payload.get("experience") or "").strip()
            scenario = str(payload.get("scenarioAnswer") or "").strip()
            pledge = bool(payload.get("securityPledge"))
            if len(desired) < 2 or len(desired) > 16:
                return False, "期望的管理员账号名称需为 2~16 个字符", None
            if desired.lower() in RESERVED_ADMIN_NAMES or "tovi工作室" in desired.lower() or "安全助手" in desired.lower():
                return False, "不可使用官方保留名称作为管理员账号名", None
            if not re.match(r"^[a-zA-Z0-9._%+-]+@qq\.com$", qq_email):
                return False, "必须填写有效的 QQ 邮箱（@qq.com），审批通过后将用于接收 16 位登录 ID 与 32 位登录密钥", None
            if len(online_hrs) < 4:
                return False, "请填写每日可在线审核处理时段", None
            if len(exp) < 40:
                return False, "请详细描述您的社区管理或内容审核经验（不少于 40 字）", None
            if len(scenario) < 40:
                return False, "请认真作答情景处置题（不少于 40 字）", None
            if not pledge:
                return False, "必须勾选同意《Tovi 后台安全与保密承诺书》", None
            # Reject if already an active admin
            for orec in (load_accounts(storage_dir).get("admins") or {}).values():
                if orec.get("boundWatchToken") == tok and orec.get("status") in ("active", "pending_first_login", "banned"):
                    return False, "您当前已拥有后台管理员身份（或处于封禁/待激活状态），不可重复申请", None
            app_obj = {
                "id": "app_" + secrets.token_hex(5),
                "kind": "sub_admin",
                "badgeType": "",
                "badgeTier": 0,
                "badgeName": "后台子管理员",
                "applicantToken": tok,
                "applicantPublicId": pub_id,
                "applicantName": prof.get("nickname") or "表友",
                "applicantAvatar": prof.get("avatarUrl") or "",
                "answers": {
                    "desiredAdminName": desired,
                    "qqEmail": qq_email,
                    "onlineSchedule": online_hrs[:120],
                    "experience": exp[:1000],
                    "scenarioAnswer": scenario[:1000],
                    "securityPledge": True,
                },
                "status": "pending",
                "createdAt": now,
                "createdAtText": _fmt_ts(now),
                "reviewedAt": 0,
                "reviewedBy": "",
                "reviewedByName": "",
                "reviewNote": "",
            }
        else:
            return False, "未知申请类型", None

        items.insert(0, app_obj)
        _write_json(p, {"items": items[:1000]})
        return True, "申请表已提交，请留意消息中心审批通知", _sanitize_application(app_obj, for_admin=False)


def _sanitize_application(a, for_admin=False):
    out = dict(a)
    if not for_admin:
        out.pop("applicantToken", None)
    return out


def list_applications(storage_dir, kind="", status="", applicant_token="", for_admin=False):
    p = _p(storage_dir, "applications.json")
    items = (_read_json(p, {"items": []}).get("items") or [])
    norm_tok = watch_store.normalize_token(applicant_token) if applicant_token else ""
    out = []
    for a in items:
        if kind and a.get("kind") != kind:
            continue
        if status and a.get("status") != status:
            continue
        if norm_tok and a.get("applicantToken") != norm_tok:
            continue
        out.append(_sanitize_application(a, for_admin=for_admin))
    return out


def get_application(storage_dir, app_id):
    p = _p(storage_dir, "applications.json")
    for a in (_read_json(p, {"items": []}).get("items") or []):
        if a.get("id") == app_id:
            return a
    return None


def update_application_status(storage_dir, app_id, status, reviewer_id, reviewer_name, note=""):
    p = _p(storage_dir, "applications.json")
    now = int(time.time())
    with _LOCK:
        data = _read_json(p, {"items": []})
        items = data.get("items") or []
        for a in items:
            if a.get("id") == app_id:
                if a.get("status") != "pending":
                    return False, "该申请已审批过，不可重复操作", None
                a["status"] = status
                a["reviewedAt"] = now
                a["reviewedAtText"] = _fmt_ts(now)
                a["reviewedBy"] = reviewer_id
                a["reviewedByName"] = reviewer_name
                a["reviewNote"] = str(note or "")[:300]
                _write_json(p, {"items": items})
                return True, "已更新审批状态", dict(a)
        return False, "申请记录不存在", None


# ---------- Ban Appeals ----------

def submit_appeal(storage_dir, admin_id, reason):
    txt = str(reason or "").strip()
    if len(txt) < 15:
        return False, "申诉说明不少于 15 字，请认真陈述异常原因", None
    rec = get_admin(storage_dir, admin_id)
    if not rec or rec.get("role") != "sub_admin":
        return False, "仅被封禁的子管理员可提交申诉", None
    if rec.get("status") != "banned":
        return False, "当前账号不处于封禁状态", None
    now = int(time.time())
    p = _p(storage_dir, "appeals.json")
    with _LOCK:
        data = _read_json(p, {"items": []})
        items = data.get("items") or []
        for ex in items:
            if ex.get("adminId") == admin_id and ex.get("status") == "pending":
                return False, "您已提交过待处理申诉，请等待超级管理员审核", None
        ap = {
            "id": "apl_" + secrets.token_hex(5),
            "adminId": admin_id,
            "adminName": rec.get("displayName") or admin_id,
            "banInfo": dict(rec.get("banInfo") or {}),
            "riskScore": int(rec.get("riskScore") or 0),
            "recentRiskEvents": list(rec.get("riskEvents") or [])[-8:],
            "appealReason": txt[:1000],
            "status": "pending",
            "createdAt": now,
            "createdAtText": _fmt_ts(now),
            "reviewedBy": "",
            "reviewedAt": 0,
            "reviewNote": "",
        }
        items.insert(0, ap)
        _write_json(p, {"items": items[:500]})
        return True, "解封申诉已提交给超级管理员，请耐心等待审批", ap


def list_appeals(storage_dir, status=""):
    p = _p(storage_dir, "appeals.json")
    items = _read_json(p, {"items": []}).get("items") or []
    if status:
        return [x for x in items if x.get("status") == status]
    return items


def resolve_appeal(storage_dir, appeal_id, approve, reviewer_id, reviewer_name, note=""):
    p = _p(storage_dir, "appeals.json")
    now = int(time.time())
    with _LOCK:
        data = _read_json(p, {"items": []})
        items = data.get("items") or []
        target = None
        for ap in items:
            if ap.get("id") == appeal_id:
                if ap.get("status") != "pending":
                    return False, "该申诉已处理", None
                ap["status"] = "approved" if approve else "rejected"
                ap["reviewedBy"] = reviewer_id
                ap["reviewedByName"] = reviewer_name
                ap["reviewedAt"] = now
                ap["reviewedAtText"] = _fmt_ts(now)
                ap["reviewNote"] = str(note or "")[:300]
                target = dict(ap)
                break
        if not target:
            return False, "申诉记录不存在", None
        _write_json(p, {"items": items})

    if approve:
        unban_admin_account(storage_dir, target["adminId"], reset_risk=True)
    return True, ("申诉已通过，已恢复该子管理员权限" if approve else "已驳回该解封申诉"), target


def ban_admin_account(storage_dir, admin_id, hours, reason, by_id="SYSTEM", permanent=False):
    now = int(time.time())
    if not permanent:
        try:
            h_int = int(hours)
        except Exception:
            return False, "封禁时长必须为整数小时（1~144）"
        if h_int < 1 or h_int > 144:
            return False, "自定义封禁时长最高只能填写 144 小时；如需更严厉处罚，请直接选择「永久封禁」"
    else:
        h_int = 0
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return False, "管理员不存在"
        if rec.get("role") == "super_admin" and by_id != "cli_root":
            return False, "无法通过后台封禁超级管理员"
        rec["status"] = "banned"
        rec["banInfo"] = {
            "permanent": bool(permanent),
            "hours": h_int,
            "until": 0 if permanent else (now + h_int * 3600),
            "untilText": "永久封禁" if permanent else _fmt_ts(now + h_int * 3600),
            "reason": str(reason or "触发安全风控规则")[:240],
            "bannedAt": now,
            "bannedAtText": _fmt_ts(now),
            "bannedBy": by_id,
        }
        save_accounts(storage_dir, data)
    revoke_all_sessions_for_admin(storage_dir, admin_id)
    return True, ("已永久封禁该子管理员账号" if permanent else f"已封禁该子管理员 {h_int} 小时")


def unban_admin_account(storage_dir, admin_id, reset_risk=False):
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return False, "管理员不存在"
        rec["status"] = "active" if int(rec.get("firstLoginAt") or 0) > 0 else "pending_first_login"
        rec["banInfo"] = None
        if reset_risk:
            rec["riskScore"] = 0
        save_accounts(storage_dir, data)
    return True, "已解除封禁"


def revoke_admin_account(storage_dir, admin_id, reason=""):
    with _LOCK:
        data = load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec or rec.get("role") == "super_admin":
            return False, "无法吊销该账号"
        rec["status"] = "revoked"
        rec["loginIdIndex"] = ""
        rec["loginIdHash"] = ""
        rec["loginKeyHash"] = ""
        rec["banInfo"] = {"permanent": True, "reason": str(reason or "超级管理员吊销权限"), "bannedAt": int(time.time())}
        save_accounts(storage_dir, data)
        _revoke_admin_virtual_badge(storage_dir, rec.get("studioAccountId") or "")
    revoke_all_sessions_for_admin(storage_dir, admin_id)
    return True, "已永久吊销该子管理员账号"


# ---------- Quarantine / Soft-Takedown Store ----------

def record_takedown(storage_dir, item_dict, source_kind, reason, admin_id, admin_name):
    now = int(time.time())
    p = _p(storage_dir, "takedowns.json")
    with _LOCK:
        data = _read_json(p, {"items": {}})
        data.setdefault("items", {})[str(item_dict["id"])] = {
            "id": str(item_dict["id"]),
            "sourceKind": source_kind,  # catalog | diy | community
            "item": item_dict,
            "reason": str(reason or "")[:300],
            "adminId": admin_id,
            "adminName": admin_name,
            "takenDownAt": now,
            "takenDownAtText": _fmt_ts(now),
            "restored": False,
        }
        _write_json(p, data)


def get_takedown(storage_dir, item_id):
    p = _p(storage_dir, "takedowns.json")
    return (_read_json(p, {"items": {}}).get("items") or {}).get(str(item_id))


def list_takedowns(storage_dir, include_restored=False):
    p = _p(storage_dir, "takedowns.json")
    items = list((_read_json(p, {"items": {}}).get("items") or {}).values())
    if not include_restored:
        items = [x for x in items if not x.get("restored")]
    items.sort(key=lambda x: int(x.get("takenDownAt") or 0), reverse=True)
    return items


def mark_takedown_restored(storage_dir, item_id, by_name=""):
    p = _p(storage_dir, "takedowns.json")
    with _LOCK:
        data = _read_json(p, {"items": {}})
        rec = (data.get("items") or {}).get(str(item_id))
        if rec:
            rec["restored"] = True
            rec["restoredAt"] = int(time.time())
            rec["restoredBy"] = by_name
            _write_json(p, data)
            return rec
    return None


# ---------- Append-Only Hash-Chained Audit Log ----------

def append_audit(
    storage_dir,
    admin_id,
    admin_name,
    role,
    action,
    target_type="",
    target_id="",
    summary="",
    reason="",
    ip="",
    reversible=False,
    rollback_data=None,
    severity="info",
):
    now = int(time.time())
    p = _p(storage_dir, "audit.jsonl")
    with _LOCK:
        prev_hash = "GENESIS"
        seq = 1
        if os.path.isfile(p):
            try:
                with open(p, "rb") as fp:
                    lines = fp.read().splitlines()
                if lines:
                    last = json.loads(lines[-1].decode("utf-8"))
                    prev_hash = str(last.get("hash") or "GENESIS")
                    seq = int(last.get("seq") or len(lines)) + 1
            except Exception:
                pass
        entry = {
            "id": f"aud_{seq}_{secrets.token_hex(3)}",
            "seq": seq,
            "ts": now,
            "tsText": _fmt_ts(now),
            "adminId": str(admin_id),
            "adminName": str(admin_name),
            "role": str(role),
            "action": str(action),
            "targetType": str(target_type),
            "targetId": str(target_id),
            "summary": str(summary)[:260],
            "reason": str(reason)[:300],
            "ip": str(ip)[:64],
            "severity": str(severity),
            "reversible": bool(reversible),
            "rollbackData": rollback_data if reversible else None,
            "prevHash": prev_hash,
        }
        canonical = json.dumps(entry, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
        entry["hash"] = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "a", encoding="utf-8") as fp:
            fp.write(json.dumps(entry, ensure_ascii=False) + "\n")
    return entry


def list_audit_logs(storage_dir, limit=120, admin_id="", action="", only_reversible=False):
    p = _p(storage_dir, "audit.jsonl")
    rb_map = _read_json(_p(storage_dir, "audit_rollbacks.json"), {"done": {}}).get("done") or {}
    if not os.path.isfile(p):
        return []
    out = []
    try:
        with open(p, "r", encoding="utf-8") as fp:
            lines = fp.readlines()
        for raw in reversed(lines):
            raw = raw.strip()
            if not raw:
                continue
            try:
                rec = json.loads(raw)
            except Exception:
                continue
            if admin_id and rec.get("adminId") != admin_id:
                continue
            if action and rec.get("action") != action:
                continue
            if only_reversible and not rec.get("reversible"):
                continue
            rb_info = rb_map.get(rec.get("id"))
            if rb_info:
                rec["rolledBack"] = True
                rec["rolledBackBy"] = rb_info.get("byName")
                rec["rolledBackAtText"] = rb_info.get("atText")
            else:
                rec["rolledBack"] = False
            out.append(rec)
            if len(out) >= limit:
                break
    except Exception:
        pass
    return out


def get_audit_entry(storage_dir, audit_id):
    p = _p(storage_dir, "audit.jsonl")
    if not os.path.isfile(p):
        return None
    rb_map = _read_json(_p(storage_dir, "audit_rollbacks.json"), {"done": {}}).get("done") or {}
    with open(p, "r", encoding="utf-8") as fp:
        for raw in fp:
            if audit_id not in raw:
                continue
            try:
                rec = json.loads(raw)
                if rec.get("id") == audit_id:
                    rec["rolledBack"] = bool(rb_map.get(audit_id))
                    return rec
            except Exception:
                continue
    return None


def mark_audit_rolled_back(storage_dir, audit_id, by_id, by_name):
    p = _p(storage_dir, "audit_rollbacks.json")
    now = int(time.time())
    with _LOCK:
        data = _read_json(p, {"done": {}})
        data.setdefault("done", {})[audit_id] = {
            "byId": by_id,
            "byName": by_name,
            "at": now,
            "atText": _fmt_ts(now),
        }
        _write_json(p, data)


def verify_audit_chain(storage_dir):
    p = _p(storage_dir, "audit.jsonl")
    if not os.path.isfile(p):
        return {"ok": True, "count": 0, "brokenAt": None}
    prev = "GENESIS"
    cnt = 0
    with open(p, "r", encoding="utf-8") as fp:
        for idx, raw in enumerate(fp, start=1):
            raw = raw.strip()
            if not raw:
                continue
            try:
                rec = json.loads(raw)
            except Exception:
                return {"ok": False, "count": cnt, "brokenAt": idx, "reason": "invalid json"}
            stored_hash = rec.pop("hash", "")
            if rec.get("prevHash") != prev:
                return {"ok": False, "count": cnt, "brokenAt": idx, "reason": "prevHash mismatch"}
            canonical = json.dumps(rec, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
            calc = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
            if not hmac.compare_digest(calc, stored_hash):
                return {"ok": False, "count": cnt, "brokenAt": idx, "reason": "hash tampered"}
            prev = stored_hash
            cnt += 1
    return {"ok": True, "count": cnt, "brokenAt": None}
