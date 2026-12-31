#!/usr/bin/env python3
"""
Tovi Play - Community Reports & Appeals Store.
"""
import json
import os
import time
import uuid

THEME_REPORT_REASONS = [
    {"id": "copyright", "label": "搬运盗用 / 侵犯原创版权"},
    {"id": "broken", "label": "资源损坏 / 无法安装"},
    {"id": "inappropriate", "label": "包含不当或违规内容"},
    {"id": "other", "label": "其他问题"},
]

RPK_REPORT_REASONS = [
    {"id": "malicious", "label": "疑似恶意破坏或危险权限"},
    {"id": "copyright", "label": "搬运盗用 / 侵犯原创版权"},
    {"id": "broken", "label": "闪退 / 无法安装或严重故障"},
    {"id": "other", "label": "其他问题"},
]

APPEAL_CATEGORIES = [
    {"id": "original_proof", "label": "补充原创开发证明"},
    {"id": "false_positive", "label": "误判复核申请"},
    {"id": "fixed_resubmit", "label": "已整改请求恢复"},
]


def _path(storage_dir, name):
    d = os.path.join(storage_dir, "community_reports")
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, name)


def _read(p, default):
    if not os.path.isfile(p):
        return default
    try:
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def _write(p, obj):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)


def get_report_credit(storage_dir, tok=""):
    return {"maliciousCount": 0, "banned": False}


def apply_malicious_reporter_penalty(storage_dir, tok="", reason=""):
    return True


def create_report(storage_dir, *args, **kwargs):
    p = _path(storage_dir, "reports.json")
    arr = _read(p, [])
    rec = {"id": "rep_" + uuid.uuid4().hex[:8], "createdAt": int(time.time()), "status": "open", **kwargs}
    arr.append(rec)
    _write(p, arr[-500:])
    return True, "举报已记录", rec


def list_reports(storage_dir, reporter_token="", status="", **kwargs):
    arr = _read(_path(storage_dir, "reports.json"), [])
    if reporter_token:
        arr = [x for x in arr if x.get("reporterToken") == reporter_token]
    if status and status != "all":
        arr = [x for x in arr if x.get("status") == status]
    return arr


def get_report(storage_dir, report_id):
    for x in _read(_path(storage_dir, "reports.json"), []):
        if x.get("id") == report_id:
            return x
    return None


def update_report_verdict(storage_dir, report_id, verdict="", note="", reviewer=""):
    p = _path(storage_dir, "reports.json")
    arr = _read(p, [])
    for x in arr:
        if x.get("id") == report_id:
            x["status"] = "resolved"
            x["verdict"] = verdict
            x["reviewNote"] = note
            x["reviewer"] = reviewer
            _write(p, arr)
            return True, "处理结果已更新", x
    return False, "举报记录不存在", None


def create_appeal(storage_dir, *args, **kwargs):
    p = _path(storage_dir, "appeals.json")
    arr = _read(p, [])
    rec = {"id": "apl_" + uuid.uuid4().hex[:8], "createdAt": int(time.time()), "status": "pending", **kwargs}
    arr.append(rec)
    _write(p, arr[-500:])
    return True, "申诉已提交", rec


def list_appeals(storage_dir, owner_token="", status="", **kwargs):
    arr = _read(_path(storage_dir, "appeals.json"), [])
    if owner_token:
        arr = [x for x in arr if x.get("ownerToken") == owner_token]
    if status and status != "all":
        arr = [x for x in arr if x.get("status") == status]
    return arr


def get_appeal(storage_dir, appeal_id):
    for x in _read(_path(storage_dir, "appeals.json"), []):
        if x.get("id") == appeal_id:
            return x
    return None


def update_appeal_decision(storage_dir, appeal_id, decision="", note="", reviewer=""):
    p = _path(storage_dir, "appeals.json")
    arr = _read(p, [])
    for x in arr:
        if x.get("id") == appeal_id:
            x["status"] = decision or "reviewed"
            x["reviewNote"] = note
            x["reviewer"] = reviewer
            _write(p, arr)
            return True, "申诉审批已保存", x
    return False, "申诉记录不存在", None
