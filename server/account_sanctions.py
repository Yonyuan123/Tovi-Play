#!/usr/bin/env python3
"""
Tovi Play - Account Sanctions & Suspension Pluggable Adapter.
"""
import hashlib
import hmac
import json
import os
import time
import uuid

WATCH_LOCK_HMAC_SECRET = os.environ.get("TOVI_SANCTION_HMAC_SECRET", "CHANGE_ME_SANCTION_HMAC_SECRET")

POLICY_LABELS = {
    "malicious_code": "上传恶意代码或破坏固件",
    "copyright_abuse": "严重侵权或反复恶意搬运",
    "harassment": "社区辱骂或不当言论",
    "spam_abuse": "恶意刷接口或滥用平台资源",
    "other": "违反社区使用规范",
}


def _sign_payload(msg: str) -> str:
    return hmac.new(WATCH_LOCK_HMAC_SECRET.encode("utf-8"), msg.encode("utf-8"), hashlib.sha256).hexdigest()


def _path(storage_dir):
    os.makedirs(storage_dir, exist_ok=True)
    return os.path.join(storage_dir, "sanctions.json")


def _load(storage_dir):
    p = _path(storage_dir)
    if not os.path.isfile(p):
        return {"sanctions": [], "uploadBans": []}
    try:
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"sanctions": [], "uploadBans": []}


def _save(storage_dir, obj):
    with open(_path(storage_dir), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)


def check_account_suspended(storage_dir, watch_token="", device_id=""):
    tok = str(watch_token or "").strip().upper()
    if not tok:
        return None
    now = int(time.time())
    for s in _load(storage_dir).get("sanctions", []):
        if s.get("active") and s.get("watchToken") == tok:
            exp = int(s.get("expiresAt") or 0)
            if exp == 0 or exp > now:
                return s
    return None


def check_suspension(storage_dir, watch_token="", device_id=""):
    return check_account_suspended(storage_dir, watch_token=watch_token, device_id=device_id)


def check_upload_banned(storage_dir, watch_token="", device_id=""):
    tok = str(watch_token or "").strip().upper()
    if not tok:
        return None
    now = int(time.time())
    for b in _load(storage_dir).get("uploadBans", []):
        if b.get("active") and b.get("watchToken") == tok:
            exp = int(b.get("expiresAt") or 0)
            if exp == 0 or exp > now:
                return b
    return None


def check_status_rate_limit(ip=""):
    return True, 0


def get_active_suspension_index(storage_dir):
    idx = {}
    now = int(time.time())
    for s in _load(storage_dir).get("sanctions", []):
        if s.get("active") and (int(s.get("expiresAt") or 0) == 0 or int(s.get("expiresAt") or 0) > now):
            idx[str(s.get("watchToken") or "").upper()] = s
    return idx


def lookup_suspension_in_index(idx, watch_token="", watches_map=None):
    return (idx or {}).get(str(watch_token or "").strip().upper())


def display_name_for_suspended(rec=None):
    return "已停用账号"


def permanent_ban_alias(tok=""):
    return "已停用账号"


def list_all_sanctions(storage_dir, *args, **kwargs):
    d = _load(storage_dir)
    return d.get("sanctions", [])


def suspend_account(storage_dir, watch_token="", reason="", policy="other", duration_hours=0, operator="admin", **kwargs):
    tok = str(watch_token or "").strip().upper()
    if not tok:
        return False, "缺少目标手表令牌", None
    now = int(time.time())
    exp = (now + int(duration_hours) * 3600) if int(duration_hours or 0) > 0 else 0
    rec = {
        "sanctionId": "san_" + uuid.uuid4().hex[:8],
        "watchToken": tok,
        "reason": str(reason or "违反社区使用规范"),
        "policy": policy,
        "policyLabel": POLICY_LABELS.get(policy, POLICY_LABELS["other"]),
        "active": True,
        "createdAt": now,
        "expiresAt": exp,
        "operator": operator,
        "appealSubmitted": False,
    }
    d = _load(storage_dir)
    d.setdefault("sanctions", []).append(rec)
    _save(storage_dir, d)
    return True, "账号已暂停", rec


def lift_suspension(storage_dir, sanction_id="", watch_token="", operator="admin", **kwargs):
    d = _load(storage_dir)
    hit = None
    for s in d.get("sanctions", []):
        if s.get("active") and (s.get("sanctionId") == sanction_id or (watch_token and s.get("watchToken") == str(watch_token).upper())):
            s["active"] = False
            s["liftedBy"] = operator
            s["liftedAt"] = int(time.time())
            hit = s
    _save(storage_dir, d)
    return (True, "已解除暂停", hit) if hit else (False, "未找到生效中的封禁记录", None)


def ban_upload_api(storage_dir, watch_token="", reason="", duration_hours=24, operator="admin", **kwargs):
    tok = str(watch_token or "").strip().upper()
    now = int(time.time())
    exp = now + max(1, int(duration_hours or 24)) * 3600
    rec = {"id": "ub_" + uuid.uuid4().hex[:8], "watchToken": tok, "reason": str(reason or ""), "active": True, "createdAt": now, "expiresAt": exp, "expiresAtText": time.strftime("%Y-%m-%d %H:%M", time.localtime(exp))}
    d = _load(storage_dir)
    d.setdefault("uploadBans", []).append(rec)
    _save(storage_dir, d)
    return True, "已限制上传权限", rec


def lift_upload_ban(storage_dir, watch_token="", **kwargs):
    tok = str(watch_token or "").strip().upper()
    d = _load(storage_dir)
    changed = False
    for b in d.get("uploadBans", []):
        if b.get("active") and b.get("watchToken") == tok:
            b["active"] = False
            changed = True
    _save(storage_dir, d)
    return (True, "已恢复上传权限") if changed else (False, "未找到生效中的上传限制")


def issue_watch_unlock_command(storage_dir, tok, **kwargs):
    now = int(time.time())
    nonce = hashlib.sha256(f"{tok}:{now}".encode("utf-8")).hexdigest()[:16]
    sig = _sign_payload(f"UNLOCK:{tok}:{nonce}")
    return {"ok": True, "action": "UNLOCK", "token": tok, "nonce": nonce, "sig": sig}


def submit_suspension_appeal(storage_dir, sanction_id="", explanation="", contact="", **kwargs):
    d = _load(storage_dir)
    for s in d.get("sanctions", []):
        if s.get("sanctionId") == sanction_id:
            s["appealSubmitted"] = True
            s["appealExplanation"] = str(explanation or "")[:500]
            s["appealContact"] = str(contact or "")[:64]
            s["appealStatus"] = "待人工复核"
            _save(storage_dir, d)
            return True, "申诉已提交", s
    return False, "未找到对应的封禁案件", None


def review_suspension_appeal(storage_dir, sanction_id="", approved=False, note="", operator="admin", **kwargs):
    d = _load(storage_dir)
    for s in d.get("sanctions", []):
        if s.get("sanctionId") == sanction_id:
            s["appealStatus"] = "已通过" if approved else "已驳回"
            s["appealReviewNote"] = str(note or "")
            if approved:
                s["active"] = False
            _save(storage_dir, d)
            return True, "复核结果已保存", s
    return False, "未找到对应的申诉案件", None
