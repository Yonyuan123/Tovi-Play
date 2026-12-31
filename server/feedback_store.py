#!/usr/bin/env python3
"""
Tovi Play Independent Creator Feedback Inbox.
Completely separated from Violation Reports (no credit penalty, no automatic takedown):
  - Users on Web or Watch submit structured feedback to any Theme/RPK author
  - Preset categories (bug / layout / compat / suggestion / i18n / custom) + custom label
  - Up to 5 Vision-AI-screened screenshots per feedback
  - Authors view their feedback inbox, reply, and update status (acknowledged / accepted / fixed / wontfix)
"""
import json
import os
import threading
import time
import uuid

import watch_store

_LOCK = threading.Lock()
MAX_FEEDBACK_SCREENSHOTS = 5

FEEDBACK_CATEGORIES = [
    {"id": "bug", "label": "功能 Bug / 闪退报错"},
    {"id": "layout", "label": "界面错位 / 显示异常"},
    {"id": "compat", "label": "手表机型适配 / 分辨率"},
    {"id": "suggestion", "label": "功能建议 / 体验优化"},
    {"id": "i18n", "label": "文字错漏 / 翻译问题"},
    {"id": "custom", "label": "自定义类型"},
]
FEEDBACK_CAT_MAP = {c["id"]: c["label"] for c in FEEDBACK_CATEGORIES}

STATUS_LABELS = {
    "open": "待作者查看",
    "acknowledged": "作者已知悉",
    "accepted": "已采纳计划",
    "fixed": "已修复/已更新",
    "wontfix": "暂不处理",
}


def _path(storage_dir: str) -> str:
    return os.path.join(storage_dir, "creator_feedback.json")


def _fmt_cn(ts: int) -> str:
    from datetime import datetime, timedelta, timezone
    return datetime.fromtimestamp(int(ts), tz=timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M")


def _load(storage_dir: str) -> dict:
    p = _path(storage_dir)
    if not os.path.isfile(p):
        return {"items": []}
    try:
        with open(p, "r", encoding="utf-8") as fp:
            d = json.load(fp)
        if isinstance(d, dict) and isinstance(d.get("items"), list):
            return d
    except Exception:
        pass
    return {"items": []}


def _save(storage_dir: str, data: dict):
    os.makedirs(storage_dir, exist_ok=True)
    p = _path(storage_dir)
    tmp = f"{p}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
    with open(tmp, "wb") as fp:
        fp.write(json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8", errors="replace"))
    os.replace(tmp, p)


def create_feedback(
    storage_dir: str,
    reporter_token: str,
    reporter_name: str,
    item_id: str,
    item_type: str,
    item_name: str,
    author_token: str,
    category: str = "bug",
    custom_category: str = "",
    content: str = "",
    screenshots: list | None = None,
    device_model: str = "",
    source: str = "web",
) -> tuple[bool, str, dict | None]:
    rtok = watch_store.normalize_token(reporter_token)
    if not rtok:
        return False, "请先绑定手表账号后再提交反馈", None
    cat = str(category or "bug").strip().lower()
    if cat not in FEEDBACK_CAT_MAP:
        cat = "custom"
    custom_lbl = str(custom_category or "").strip()[:24]
    if cat == "custom" and len(custom_lbl) < 2:
        return False, "选择「自定义类型」时请填写至少 2 字的反馈分类", None
    txt = watch_store.normalize_watch_emojis(content).strip()[:1000]
    if len(txt) < 4:
        return False, "反馈内容请至少填写 4 个字，方便作者定位问题", None

    shots = [str(u).strip() for u in (screenshots or []) if str(u or "").strip()][:MAX_FEEDBACK_SCREENSHOTS]
    now = int(time.time())
    rec = {
        "id": "CFB_" + uuid.uuid4().hex[:10].upper(),
        "itemId": str(item_id or "").strip(),
        "itemType": "rpk" if str(item_type or "").lower() == "rpk" or str(item_id or "").startswith("rpk_") else "theme",
        "itemName": str(item_name or item_id)[:48],
        "authorToken": watch_store.normalize_token(author_token) or str(author_token or "OFFICIAL"),
        "reporterToken": rtok,
        "reporterName": str(reporter_name or "表友")[:32],
        "category": cat,
        "categoryLabel": (custom_lbl if cat == "custom" else FEEDBACK_CAT_MAP[cat]),
        "customCategory": custom_lbl,
        "content": txt,
        "screenshots": shots,
        "deviceModel": str(device_model or "").strip()[:32],
        "source": "watch" if str(source).lower() == "watch" else "web",
        "status": "open",
        "statusLabel": STATUS_LABELS["open"],
        "authorReply": "",
        "repliedAt": 0,
        "repliedAtText": "",
        "createdAt": now,
        "createdAtText": _fmt_cn(now),
    }

    with _LOCK:
        st = _load(storage_dir)
        # Anti-spam: max 1 feedback per user per item per 60 seconds
        for old in st["items"][:30]:
            if old.get("reporterToken") == rtok and old.get("itemId") == rec["itemId"] and (now - int(old.get("createdAt") or 0)) < 60:
                return False, "您刚刚已向该作品提交过反馈，请 1 分钟后再试", None
        st["items"].insert(0, rec)
        st["items"] = st["items"][:2000]
        _save(storage_dir, st)

    return True, "反馈已送达作品原作者，感谢您的热心建议！", rec


def list_feedback(
    storage_dir: str,
    author_token: str = "",
    reporter_token: str = "",
    item_id: str = "",
    limit: int = 80,
) -> list[dict]:
    st = _load(storage_dir)
    atok = watch_store.normalize_token(author_token)
    rtok = watch_store.normalize_token(reporter_token)
    iid = str(item_id or "").strip()
    out = []
    for x in st.get("items") or []:
        if atok and watch_store.normalize_token(x.get("authorToken")) != atok:
            continue
        if rtok and watch_store.normalize_token(x.get("reporterToken")) != rtok:
            continue
        if iid and str(x.get("itemId") or "") != iid:
            continue
        rec_copy = dict(x)
        rec_copy["content"] = watch_store.normalize_watch_emojis(rec_copy.get("content") or "")
        if rec_copy.get("authorReply"):
            rec_copy["authorReply"] = watch_store.normalize_watch_emojis(rec_copy.get("authorReply") or "")
        out.append(rec_copy)
        if len(out) >= limit:
            break
    return out


def reply_feedback(
    storage_dir: str,
    fb_id: str,
    actor_token: str,
    status: str = "acknowledged",
    reply_text: str = "",
    is_admin: bool = False,
) -> tuple[bool, str, dict | None]:
    tok = watch_store.normalize_token(actor_token)
    st_val = str(status or "acknowledged").strip().lower()
    if st_val not in STATUS_LABELS:
        st_val = "acknowledged"
    rtxt = watch_store.normalize_watch_emojis(reply_text).strip()[:500]
    now = int(time.time())
    with _LOCK:
        data = _load(storage_dir)
        for x in data.get("items") or []:
            if x.get("id") == fb_id:
                own = watch_store.normalize_token(x.get("authorToken"))
                if not is_admin and (not tok or own != tok):
                    return False, "仅作品原作者可处理该条反馈", None
                x["status"] = st_val
                x["statusLabel"] = STATUS_LABELS[st_val]
                if rtxt:
                    x["authorReply"] = rtxt
                x["repliedAt"] = now
                x["repliedAtText"] = _fmt_cn(now)
                _save(storage_dir, data)
                return True, "已更新反馈状态并通知反馈人", dict(x)
    return False, "未找到该条反馈记录", None
