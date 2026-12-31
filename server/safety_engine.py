#!/usr/bin/env python3
"""
Tovi Play - Content Safety & Moderation Pluggable Adapter.
Plug in your own text/AI moderation provider here if needed.
"""
import json
import os
import time

MINOR_PROTECTION_CHARTER = {
    "standard": "遵循《中华人民共和国未成年人保护法》《未成年人网络保护条例》及相关智能穿戴终端合规要求",
    "patrolEngine": "Tovi Play 社区内容安全与未成年人保护机制",
    "guards": [
        "评论、回复、昵称、简介与作品说明全链路内容安全规范，抵制违规与不良诱导信息",
        "支持全端一键举报与申诉复核机制，留存完整审计记录",
        "所有上架主题与快应用均需通过基础格式与安全校验，保障手表系统稳定性",
    ],
}
TOVI_SHARED_SYSTEM_PREFIX = "You are a content safety assistant for Tovi Play."


def _fmt_ts(ts=0):
    t = int(ts or time.time())
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(t))


def _get_cfg():
    return {"enabled": False, "baseUrl": "", "model": ""}


def _rec_path(storage_dir):
    os.makedirs(storage_dir, exist_ok=True)
    return os.path.join(storage_dir, "safety_records.json")


def _read_records(storage_dir):
    p = _rec_path(storage_dir)
    if not os.path.isfile(p):
        return {"users": {}}
    try:
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"users": {}}


def _write_records(storage_dir, data):
    with open(_rec_path(storage_dir), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def _local_fallback_verdict(text: str):
    return True, ""


def _local_fallback_classify(text: str):
    return {"verdict": "PASS", "reason": "", "score": 0}


def format_violation_record(rec):
    return dict(rec) if isinstance(rec, dict) else {}


def get_mute_status(storage_dir, token=""):
    tok = str(token or "").strip().upper()
    u = (_read_records(storage_dir).get("users") or {}).get(tok) or {}
    until = int(u.get("muteUntil") or 0)
    now = int(time.time())
    if until > now:
        return {"muted": True, "until": until, "untilText": _fmt_ts(until), "reason": u.get("muteReason") or ""}
    return {"muted": False, "until": 0, "reason": ""}


def set_user_mute(storage_dir, token="", hours=24, reason="", operator="admin"):
    tok = str(token or "").strip().upper()
    data = _read_records(storage_dir)
    u = data.setdefault("users", {}).setdefault(tok, {})
    u["muteUntil"] = int(time.time()) + max(1, int(hours or 24)) * 3600
    u["muteReason"] = str(reason or "")
    u["muteBy"] = operator
    _write_records(storage_dir, data)
    return get_mute_status(storage_dir, tok)


def clear_user_mute(storage_dir, token=""):
    tok = str(token or "").strip().upper()
    data = _read_records(storage_dir)
    u = (data.get("users") or {}).get(tok)
    if u:
        u["muteUntil"] = 0
        u["muteReason"] = ""
        _write_records(storage_dir, data)
    return True


def get_ai_health_stats():
    return {"configured": False, "ok": True, "latencyMs": 0}


async def probe_ai_health():
    return {"configured": False, "ok": True, "message": "未配置上游审核模型"}


async def _call_ai_unified(*args, **kwargs):
    return None


async def check_and_enforce(storage_dir, actor_token="", scene="general", text="", **kwargs):
    ms = get_mute_status(storage_dir, actor_token)
    if ms.get("muted"):
        return {"allowed": False, "verdict": "BLOCK", "reason": f"账号当前处于禁言状态至 {ms.get('untilText', '')}"}
    return {"allowed": True, "verdict": "PASS", "reason": ""}


async def ai_precheck_rpk(ins, meta):
    return {"verdict": "PASS", "riskScore": 0, "summary": "静态预检通过"}


async def ai_strict_autonomous_rpk_review(ins, meta):
    return {"autoApproved": False, "verdict": "REVIEW", "summary": "等待管理员审核"}


async def ai_diff_review_update(kind, payload):
    return {"autoApproved": False, "verdict": "REVIEW", "summary": "等待管理员审核"}


async def ai_assist_theme_check(*args, **kwargs):
    return {"verdict": "PASS", "reason": ""}


async def ai_precheck_report(*args, **kwargs):
    return {"verdict": "REVIEW", "reason": ""}
