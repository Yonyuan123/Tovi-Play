#!/usr/bin/env python3
"""
Tovi Play · Encrypted Private Messages (私信) & 5-Member Collaboration Groups (协作组) Engine

Strict Compliance & Privacy Architecture:
  1. Zero "聊天" terminology: strictly 私信 (1-on-1 DM) and 协作组 (5-member certified developer group).
  2. Full At-Rest AES-256-GCM Encryption via data_crypto.py — no plaintext message bodies on disk.
  3. Zero Admin Snooping: Admin panel views ONLY thread/group metadata, risk scores, health metrics,
     group RPK review statuses, and explicit user-reported/auto-intercepted safety evidence snapshots.
  4. Strict 1+1 Non-Mutual Anti-Harassment (1 outgoing + 1 reply until mutual follow), 30 msg/min rate
     limit, <= 80 char text + official emojis, 2-minute recall, quote/reply, @mentions, multi-select
     forward to mutual DMs / joined groups, and 180-day compliance audit retention.
"""
import collections
import json
import os
import re
import secrets
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone

import data_crypto

CN_TZ = timezone(timedelta(hours=8))
_PM_LOCK = threading.RLock()
_RATE_BUCKETS: dict[str, collections.deque] = {}

VALID_MAX_KEEP = (50, 100, 200, 500)
DEFAULT_MAX_KEEP = 200
MAX_TEXT_CHARS = 80
RATE_LIMIT_PER_MIN = 30
GROUP_MAX_MEMBERS = 5
GROUP_MAX_OWNED = 2
GROUP_MAX_JOINED = 3
RECALL_WINDOW_SEC = 120
AUDIT_RETENTION_DAYS = 180
EMOJI_TAG_RE = re.compile(r"\[e(?:[0-8]\d|9[0-7])\]")


def _fmt_ts(ts: int) -> str:
    if not ts:
        return ""
    return datetime.fromtimestamp(int(ts), CN_TZ).strftime("%Y-%m-%d %H:%M")


def _fmt_short(ts: int) -> str:
    if not ts:
        return ""
    now = datetime.now(CN_TZ)
    dt = datetime.fromtimestamp(int(ts), CN_TZ)
    if dt.date() == now.date():
        return dt.strftime("%H:%M")
    return dt.strftime("%m-%d %H:%M")


def _db_path(storage_dir: str) -> str:
    os.makedirs(storage_dir, exist_ok=True)
    return os.path.join(storage_dir, "pm_store.db")


def _conn(storage_dir: str) -> sqlite3.Connection:
    con = sqlite3.connect(_db_path(storage_dir), timeout=15.0)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL;")
    con.execute("PRAGMA synchronous=NORMAL;")
    con.execute("PRAGMA busy_timeout=10000;")
    return con


def init_db(storage_dir: str):
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.executescript(
                """
                CREATE TABLE IF NOT EXISTS user_blocks (
                    blocker_tok TEXT NOT NULL,
                    blocked_tok TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    PRIMARY KEY (blocker_tok, blocked_tok)
                );
                CREATE INDEX IF NOT EXISTS idx_blocks_blocked ON user_blocks(blocked_tok);

                CREATE TABLE IF NOT EXISTS user_pm_prefs (
                    user_tok TEXT PRIMARY KEY,
                    max_keep INTEGER NOT NULL DEFAULT 200,
                    allow_stranger_one INTEGER NOT NULL DEFAULT 1,
                    night_dnd INTEGER NOT NULL DEFAULT 1,
                    updated_at INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS pm_threads (
                    thread_id TEXT PRIMARY KEY,
                    kind TEXT NOT NULL,
                    title TEXT NOT NULL DEFAULT '',
                    avatar_url TEXT NOT NULL DEFAULT '',
                    announcement_enc TEXT NOT NULL DEFAULT '',
                    owner_tok TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'active',
                    group_clear_seq INTEGER NOT NULL DEFAULT 0,
                    total_msgs INTEGER NOT NULL DEFAULT 0,
                    intercept_cnt INTEGER NOT NULL DEFAULT 0,
                    report_cnt INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_threads_updated ON pm_threads(updated_at DESC);

                CREATE TABLE IF NOT EXISTS pm_members (
                    thread_id TEXT NOT NULL,
                    user_tok TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'member',
                    joined_at INTEGER NOT NULL,
                    last_read_seq INTEGER NOT NULL DEFAULT 0,
                    cleared_before_seq INTEGER NOT NULL DEFAULT 0,
                    non_mutual_sent INTEGER NOT NULL DEFAULT 0,
                    mention_unread INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (thread_id, user_tok)
                );
                CREATE INDEX IF NOT EXISTS idx_members_user ON pm_members(user_tok);

                CREATE TABLE IF NOT EXISTS pm_invites (
                    invite_id TEXT PRIMARY KEY,
                    thread_id TEXT NOT NULL,
                    inviter_tok TEXT NOT NULL,
                    invitee_tok TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    created_at INTEGER NOT NULL,
                    decided_at INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_invites_invitee ON pm_invites(invitee_tok, status);

                CREATE TABLE IF NOT EXISTS pm_messages (
                    seq INTEGER PRIMARY KEY AUTOINCREMENT,
                    thread_id TEXT NOT NULL,
                    sender_tok TEXT NOT NULL,
                    msg_type TEXT NOT NULL DEFAULT 'text',
                    body_enc TEXT NOT NULL DEFAULT '',
                    card_enc TEXT NOT NULL DEFAULT '',
                    quote_seq INTEGER NOT NULL DEFAULT 0,
                    quote_enc TEXT NOT NULL DEFAULT '',
                    mentions_json TEXT NOT NULL DEFAULT '[]',
                    recalled INTEGER NOT NULL DEFAULT 0,
                    recalled_by TEXT NOT NULL DEFAULT '',
                    review_source TEXT NOT NULL DEFAULT '',
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_msgs_thread_seq ON pm_messages(thread_id, seq DESC);

                CREATE TABLE IF NOT EXISTS pm_group_rpks (
                    rpk_id TEXT PRIMARY KEY,
                    thread_id TEXT NOT NULL,
                    uploader_tok TEXT NOT NULL,
                    filename TEXT NOT NULL,
                    pkg_name TEXT NOT NULL DEFAULT '',
                    app_name TEXT NOT NULL DEFAULT '',
                    version_name TEXT NOT NULL DEFAULT '',
                    version_code INTEGER NOT NULL DEFAULT 0,
                    size_bytes INTEGER NOT NULL DEFAULT 0,
                    sha256 TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'reviewing',
                    ai_verdict TEXT NOT NULL DEFAULT '',
                    ai_reason TEXT NOT NULL DEFAULT '',
                    storage_rel_path TEXT NOT NULL DEFAULT '',
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_grpk_thread ON pm_group_rpks(thread_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS pm_safety_events (
                    event_id TEXT PRIMARY KEY,
                    event_kind TEXT NOT NULL,
                    thread_id TEXT NOT NULL,
                    thread_kind TEXT NOT NULL,
                    msg_seq INTEGER NOT NULL DEFAULT 0,
                    sender_tok TEXT NOT NULL,
                    reporter_tok TEXT NOT NULL DEFAULT '',
                    reason TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL DEFAULT '',
                    evidence_enc TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'open',
                    handled_by TEXT NOT NULL DEFAULT '',
                    handle_note TEXT NOT NULL DEFAULT '',
                    created_at INTEGER NOT NULL,
                    handled_at INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_sev_created ON pm_safety_events(created_at DESC);

                CREATE TABLE IF NOT EXISTS pm_audit_meta (
                    audit_id TEXT PRIMARY KEY,
                    thread_id TEXT NOT NULL,
                    thread_kind TEXT NOT NULL,
                    sender_tok TEXT NOT NULL,
                    msg_type TEXT NOT NULL,
                    verdict TEXT NOT NULL,
                    review_source TEXT NOT NULL,
                    payload_enc TEXT NOT NULL DEFAULT '',
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_audit_created ON pm_audit_meta(created_at DESC);
                """
            )
            # Prune expired >180 day audit metadata lazily
            cutoff = int(time.time()) - AUDIT_RETENTION_DAYS * 86400
            con.execute("DELETE FROM pm_audit_meta WHERE created_at < ?", (cutoff,))
            con.commit()
        finally:
            con.close()


def dm_thread_id(tok_a: str, tok_b: str) -> str:
    a = str(tok_a or "").strip().upper()
    b = str(tok_b or "").strip().upper()
    if a > b:
        a, b = b, a
    return f"dm:{a}:{b}"


def visible_text_length(raw: str) -> int:
    """Count net text characters excluding official [e00]..[e97] emoji tags."""
    s = EMOJI_TAG_RE.sub("", str(raw or ""))
    return len(s.strip())


def extract_emoji_codes(raw: str) -> list[str]:
    return EMOJI_TAG_RE.findall(str(raw or ""))[:16]


def check_rate_limit(sender_tok: str) -> tuple[bool, int]:
    now = time.time()
    key = str(sender_tok or "").upper()
    with _PM_LOCK:
        dq = _RATE_BUCKETS.setdefault(key, collections.deque())
        while dq and now - dq[0] >= 60.0:
            dq.popleft()
        if len(dq) >= RATE_LIMIT_PER_MIN:
            retry_after = max(1, int(60.0 - (now - dq[0])))
            return False, retry_after
        dq.append(now)
        return True, 0


# ==================== Blacklist & Prefs ====================

def add_block(storage_dir: str, blocker_tok: str, blocked_tok: str) -> bool:
    a = str(blocker_tok or "").strip().upper()
    b = str(blocked_tok or "").strip().upper()
    if not a or not b or a == b:
        return False
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                "INSERT OR REPLACE INTO user_blocks(blocker_tok, blocked_tok, created_at) VALUES (?, ?, ?)",
                (a, b, int(time.time())),
            )
            con.commit()
            return True
        finally:
            con.close()


def remove_block(storage_dir: str, blocker_tok: str, blocked_tok: str) -> bool:
    a = str(blocker_tok or "").strip().upper()
    b = str(blocked_tok or "").strip().upper()
    if not a or not b:
        return False
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            cur = con.execute("DELETE FROM user_blocks WHERE blocker_tok=? AND blocked_tok=?", (a, b))
            con.commit()
            return cur.rowcount > 0
        finally:
            con.close()


def get_block_relation(storage_dir: str, tok_a: str, tok_b: str) -> tuple[bool, bool]:
    a = str(tok_a or "").strip().upper()
    b = str(tok_b or "").strip().upper()
    if not a or not b or a == b:
        return False, False
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        r1 = con.execute("SELECT 1 FROM user_blocks WHERE blocker_tok=? AND blocked_tok=?", (a, b)).fetchone()
        r2 = con.execute("SELECT 1 FROM user_blocks WHERE blocker_tok=? AND blocked_tok=?", (b, a)).fetchone()
        return bool(r1), bool(r2)
    finally:
        con.close()


def list_blocked_tokens(storage_dir: str, blocker_tok: str) -> list[dict]:
    a = str(blocker_tok or "").strip().upper()
    if not a:
        return []
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        rows = con.execute(
            "SELECT blocked_tok, created_at FROM user_blocks WHERE blocker_tok=? ORDER BY created_at DESC LIMIT 200",
            (a,),
        ).fetchall()
        return [{"token": r["blocked_tok"], "createdAt": int(r["created_at"]), "createdAtText": _fmt_ts(r["created_at"])} for r in rows]
    finally:
        con.close()


def get_user_prefs(storage_dir: str, user_tok: str) -> dict:
    tok = str(user_tok or "").strip().upper()
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        row = con.execute("SELECT * FROM user_pm_prefs WHERE user_tok=?", (tok,)).fetchone()
        if not row:
            return {"maxKeep": DEFAULT_MAX_KEEP, "allowStrangerOne": True, "nightDnd": True}
        mk = int(row["max_keep"] or DEFAULT_MAX_KEEP)
        if mk not in VALID_MAX_KEEP:
            mk = DEFAULT_MAX_KEEP
        return {
            "maxKeep": mk,
            "allowStrangerOne": bool(row["allow_stranger_one"]),
            "nightDnd": bool(row["night_dnd"]),
        }
    finally:
        con.close()


def update_user_prefs(storage_dir: str, user_tok: str, max_keep=None, allow_stranger_one=None, night_dnd=None) -> dict:
    tok = str(user_tok or "").strip().upper()
    cur = get_user_prefs(storage_dir, tok)
    mk = cur["maxKeep"]
    if max_keep is not None:
        try:
            v = int(max_keep)
            if v in VALID_MAX_KEEP:
                mk = v
        except Exception:
            pass
    aso = cur["allowStrangerOne"] if allow_stranger_one is None else bool(allow_stranger_one)
    nd = cur["nightDnd"] if night_dnd is None else bool(night_dnd)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                """
                INSERT INTO user_pm_prefs(user_tok, max_keep, allow_stranger_one, night_dnd, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_tok) DO UPDATE SET
                    max_keep=excluded.max_keep,
                    allow_stranger_one=excluded.allow_stranger_one,
                    night_dnd=excluded.night_dnd,
                    updated_at=excluded.updated_at
                """,
                (tok, mk, 1 if aso else 0, 1 if nd else 0, int(time.time())),
            )
            con.commit()
        finally:
            con.close()
    return {"maxKeep": mk, "allowStrangerOne": aso, "nightDnd": nd}


# ==================== Threads, Groups & Invites ====================

def ensure_dm_thread(storage_dir: str, tok_a: str, tok_b: str) -> str:
    a = str(tok_a or "").strip().upper()
    b = str(tok_b or "").strip().upper()
    tid = dm_thread_id(a, b)
    now = int(time.time())
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            row = con.execute("SELECT thread_id FROM pm_threads WHERE thread_id=?", (tid,)).fetchone()
            if not row:
                con.execute(
                    "INSERT INTO pm_threads(thread_id, kind, title, created_at, updated_at) VALUES (?, 'dm', '', ?, ?)",
                    (tid, now, now),
                )
            for u in (a, b):
                con.execute(
                    "INSERT OR IGNORE INTO pm_members(thread_id, user_tok, role, joined_at) VALUES (?, ?, 'member', ?)",
                    (tid, u, now),
                )
            con.commit()
        finally:
            con.close()
    return tid


def get_thread(storage_dir: str, thread_id: str) -> dict | None:
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        row = con.execute("SELECT * FROM pm_threads WHERE thread_id=?", (thread_id,)).fetchone()
        if not row:
            return None
        d = dict(row)
        d["announcement"] = data_crypto.decrypt_text(storage_dir, d.get("announcement_enc") or "", aad=f"pm_ann:{thread_id}")
        return d
    finally:
        con.close()


def get_thread_members(storage_dir: str, thread_id: str) -> list[dict]:
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        rows = con.execute(
            "SELECT * FROM pm_members WHERE thread_id=? ORDER BY CASE WHEN role='owner' THEN 0 ELSE 1 END, joined_at ASC",
            (thread_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        con.close()


def count_user_groups(storage_dir: str, user_tok: str) -> tuple[int, int]:
    tok = str(user_tok or "").strip().upper()
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        owned = con.execute(
            "SELECT COUNT(*) AS c FROM pm_threads WHERE kind='group' AND status='active' AND owner_tok=?",
            (tok,),
        ).fetchone()["c"]
        joined = con.execute(
            """
            SELECT COUNT(*) AS c FROM pm_members m
            JOIN pm_threads t ON t.thread_id = m.thread_id
            WHERE t.kind='group' AND t.status='active' AND m.user_tok=?
            """,
            (tok,),
        ).fetchone()["c"]
        return int(owned), int(joined)
    finally:
        con.close()


def create_group(storage_dir: str, owner_tok: str, title: str, announcement: str = "", avatar_url: str = "") -> tuple[bool, str, str]:
    tok = str(owner_tok or "").strip().upper()
    clean_title = re.sub(r"[\r\n\t]+", " ", str(title or "")).strip()[:24]
    if len(clean_title) < 2:
        return False, "协作组名称至少需要 2 个字符", ""
    init_db(storage_dir)
    owned, joined = count_user_groups(storage_dir, tok)
    if owned >= GROUP_MAX_OWNED:
        return False, f"内测阶段每人最多同时创建 {GROUP_MAX_OWNED} 个协作组", ""
    if joined >= GROUP_MAX_JOINED:
        return False, f"内测阶段每人最多同时加入 {GROUP_MAX_JOINED} 个协作组", ""
    tid = "grp_" + secrets.token_hex(6)
    now = int(time.time())
    ann_clean = re.sub(r"[\r\n\t]+", " ", str(announcement or "")).strip()[:120]
    ann_enc = data_crypto.encrypt_text(storage_dir, ann_clean, aad=f"pm_ann:{tid}") if ann_clean else ""
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                """
                INSERT INTO pm_threads(thread_id, kind, title, avatar_url, announcement_enc, owner_tok, status, created_at, updated_at)
                VALUES (?, 'group', ?, ?, ?, ?, 'active', ?, ?)
                """,
                (tid, clean_title, str(avatar_url or "")[:240], ann_enc, tok, now, now),
            )
            con.execute(
                "INSERT INTO pm_members(thread_id, user_tok, role, joined_at) VALUES (?, ?, 'owner', ?)",
                (tid, tok, now),
            )
            sys_body = data_crypto.encrypt_text(storage_dir, f"协作组「{clean_title}」已创建（内测上限 {GROUP_MAX_MEMBERS} 人，全程加密与严格合规审查）", aad=f"pm_msg:{tid}")
            con.execute(
                "INSERT INTO pm_messages(thread_id, sender_tok, msg_type, body_enc, review_source, created_at) VALUES (?, ?, 'system_notice', ?, 'system', ?)",
                (tid, tok, sys_body, now),
            )
            con.commit()
        finally:
            con.close()
    return True, "创建成功", tid


def update_group_meta(storage_dir: str, thread_id: str, owner_tok: str, title=None, announcement=None, avatar_url=None) -> tuple[bool, str]:
    tok = str(owner_tok or "").strip().upper()
    th = get_thread(storage_dir, thread_id)
    if not th or th["kind"] != "group" or th["status"] != "active":
        return False, "协作组不存在或已解散"
    if th["owner_tok"] != tok:
        return False, "仅协作组组长可修改该设置"
    new_title = th["title"]
    if title is not None:
        ct = re.sub(r"[\r\n\t]+", " ", str(title)).strip()[:24]
        if len(ct) < 2:
            return False, "协作组名称至少需要 2 个字符"
        new_title = ct
    new_ann_enc = th["announcement_enc"]
    ann_changed_text = None
    if announcement is not None:
        ca = re.sub(r"[\r\n\t]+", " ", str(announcement)).strip()[:120]
        new_ann_enc = data_crypto.encrypt_text(storage_dir, ca, aad=f"pm_ann:{thread_id}") if ca else ""
        ann_changed_text = ca
    new_av = th["avatar_url"] if avatar_url is None else str(avatar_url)[:240]
    now = int(time.time())
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                "UPDATE pm_threads SET title=?, announcement_enc=?, avatar_url=?, updated_at=? WHERE thread_id=?",
                (new_title, new_ann_enc, new_av, now, thread_id),
            )
            if ann_changed_text:
                body_enc = data_crypto.encrypt_text(storage_dir, f"【协作组公告】{ann_changed_text}", aad=f"pm_msg:{thread_id}")
                con.execute(
                    "INSERT INTO pm_messages(thread_id, sender_tok, msg_type, body_enc, review_source, created_at) VALUES (?, ?, 'system_notice', ?, 'system', ?)",
                    (thread_id, tok, body_enc, now),
                )
            con.commit()
        finally:
            con.close()
    return True, "已更新协作组信息"


def create_group_invite(storage_dir: str, thread_id: str, inviter_tok: str, invitee_tok: str) -> tuple[bool, str, str]:
    a = str(inviter_tok or "").strip().upper()
    b = str(invitee_tok or "").strip().upper()
    th = get_thread(storage_dir, thread_id)
    if not th or th["kind"] != "group" or th["status"] != "active":
        return False, "协作组不存在或已解散", ""
    if th["owner_tok"] != a:
        return False, "仅组长可邀请互关成员加入协作组", ""
    if a == b:
        return False, "不能邀请自己", ""
    members = get_thread_members(storage_dir, thread_id)
    if any(m["user_tok"] == b for m in members):
        return False, "对方已在该协作组中", ""
    if len(members) >= GROUP_MAX_MEMBERS:
        return False, f"协作组人数已达上限（{GROUP_MAX_MEMBERS} 人）", ""
    _, b_joined = count_user_groups(storage_dir, b)
    if b_joined >= GROUP_MAX_JOINED:
        return False, f"对方已达到最多加入 {GROUP_MAX_JOINED} 个协作组上限", ""
    iid = "inv_" + secrets.token_hex(6)
    now = int(time.time())
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            old = con.execute(
                "SELECT invite_id FROM pm_invites WHERE thread_id=? AND invitee_tok=? AND status='pending'",
                (thread_id, b),
            ).fetchone()
            if old:
                return False, "已向对方发送过待确认的入组邀请", old["invite_id"]
            con.execute(
                "INSERT INTO pm_invites(invite_id, thread_id, inviter_tok, invitee_tok, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
                (iid, thread_id, a, b, now),
            )
            con.commit()
        finally:
            con.close()
    return True, "已发送入组邀请，等待对方在消息中心同意", iid


def decide_group_invite(storage_dir: str, invite_id: str, actor_tok: str, accept: bool) -> tuple[bool, str, str]:
    tok = str(actor_tok or "").strip().upper()
    init_db(storage_dir)
    now = int(time.time())
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            inv = con.execute("SELECT * FROM pm_invites WHERE invite_id=?", (invite_id,)).fetchone()
            if not inv or inv["invitee_tok"] != tok:
                return False, "邀请不存在或无权操作", ""
            if inv["status"] != "pending":
                return False, "该邀请已处理", inv["thread_id"]
            tid = inv["thread_id"]
            if not accept:
                con.execute("UPDATE pm_invites SET status='rejected', decided_at=? WHERE invite_id=?", (now, invite_id))
                con.commit()
                return True, "已拒绝入组邀请", tid
            th = con.execute("SELECT * FROM pm_threads WHERE thread_id=?", (tid,)).fetchone()
            if not th or th["status"] != "active":
                con.execute("UPDATE pm_invites SET status='expired', decided_at=? WHERE invite_id=?", (now, invite_id))
                con.commit()
                return False, "该协作组已解散", tid
            cnt = con.execute("SELECT COUNT(*) AS c FROM pm_members WHERE thread_id=?", (tid,)).fetchone()["c"]
            if int(cnt) >= GROUP_MAX_MEMBERS:
                return False, f"该协作组人数已满（{GROUP_MAX_MEMBERS} 人）", tid
            joined = con.execute(
                """
                SELECT COUNT(*) AS c FROM pm_members m
                JOIN pm_threads t ON t.thread_id = m.thread_id
                WHERE t.kind='group' AND t.status='active' AND m.user_tok=?
                """,
                (tok,),
            ).fetchone()["c"]
            if int(joined) >= GROUP_MAX_JOINED:
                return False, f"您最多同时加入 {GROUP_MAX_JOINED} 个协作组", tid
            con.execute(
                "INSERT OR IGNORE INTO pm_members(thread_id, user_tok, role, joined_at) VALUES (?, ?, 'member', ?)",
                (tid, tok, now),
            )
            con.execute("UPDATE pm_invites SET status='accepted', decided_at=? WHERE invite_id=?", (now, invite_id))
            con.execute("UPDATE pm_threads SET updated_at=? WHERE thread_id=?", (now, tid))
            con.commit()
            return True, "已加入协作组", tid
        finally:
            con.close()


def kick_or_leave_group(storage_dir: str, thread_id: str, actor_tok: str, target_tok: str) -> tuple[bool, str]:
    a = str(actor_tok or "").strip().upper()
    b = str(target_tok or "").strip().upper()
    th = get_thread(storage_dir, thread_id)
    if not th or th["kind"] != "group" or th["status"] != "active":
        return False, "协作组不存在或已解散"
    if a != b and th["owner_tok"] != a:
        return False, "仅组长可移除其他成员"
    if b == th["owner_tok"]:
        return False, "组长不能直接退出，请使用解散协作组"
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            cur = con.execute("DELETE FROM pm_members WHERE thread_id=? AND user_tok=?", (thread_id, b))
            con.commit()
            return (cur.rowcount > 0), ("已移出协作组" if a != b else "已退出协作组")
        finally:
            con.close()


def dissolve_group(storage_dir: str, thread_id: str, actor_tok: str, admin_override: bool = False) -> tuple[bool, str]:
    a = str(actor_tok or "").strip().upper()
    th = get_thread(storage_dir, thread_id)
    if not th or th["kind"] != "group":
        return False, "协作组不存在"
    if not admin_override and th["owner_tok"] != a:
        return False, "仅组长可解散协作组"
    now = int(time.time())
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute("UPDATE pm_threads SET status='dissolved', updated_at=? WHERE thread_id=?", (now, thread_id))
            con.execute("UPDATE pm_invites SET status='expired', decided_at=? WHERE thread_id=? AND status='pending'", (now, thread_id))
            con.execute("UPDATE pm_group_rpks SET status='revoked' WHERE thread_id=?", (thread_id,))
            con.commit()
        finally:
            con.close()
    return True, "协作组已解散，组内专属安装包权限已同步吊销"


def clear_thread_history(storage_dir: str, thread_id: str, actor_tok: str, group_wide: bool = False) -> tuple[bool, str]:
    a = str(actor_tok or "").strip().upper()
    th = get_thread(storage_dir, thread_id)
    if not th:
        return False, "会话不存在"
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            row = con.execute("SELECT COALESCE(MAX(seq), 0) AS mx FROM pm_messages WHERE thread_id=?", (thread_id,)).fetchone()
            mx = int(row["mx"] or 0)
            if group_wide and th["kind"] == "group":
                if th["owner_tok"] != a:
                    return False, "仅组长可清空协作组全体记录"
                con.execute("UPDATE pm_threads SET group_clear_seq=?, updated_at=? WHERE thread_id=?", (mx, int(time.time()), thread_id))
            else:
                con.execute("UPDATE pm_members SET cleared_before_seq=?, last_read_seq=? WHERE thread_id=? AND user_tok=?", (mx, mx, thread_id, a))
            con.commit()
        finally:
            con.close()
    return True, "已清空私信记录"


# ==================== Encrypted Messages, Recall, Quote, Mentions, Forward ====================

def record_audit_meta(storage_dir: str, thread_id: str, thread_kind: str, sender_tok: str, msg_type: str, verdict: str, review_source: str, payload_text: str):
    """Write 180-day AES-256-GCM encrypted compliance audit entry (never visible in normal admin views)."""
    aid = "aud_" + secrets.token_hex(8)
    enc = data_crypto.encrypt_text(storage_dir, payload_text[:500], aad=f"pm_audit:{thread_id}") if payload_text else ""
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                """
                INSERT INTO pm_audit_meta(audit_id, thread_id, thread_kind, sender_tok, msg_type, verdict, review_source, payload_enc, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (aid, thread_id, thread_kind, sender_tok, msg_type, verdict, review_source, enc, int(time.time())),
            )
            con.commit()
        finally:
            con.close()


def record_safety_event(
    storage_dir: str,
    event_kind: str,
    thread_id: str,
    thread_kind: str,
    sender_tok: str,
    category: str,
    reason: str,
    evidence_text: str,
    msg_seq: int = 0,
    reporter_tok: str = "",
) -> str:
    """Record ONLY an explicit user-reported message or an auto-blocked safety intercept for admin handling."""
    eid = "sev_" + secrets.token_hex(6)
    enc = data_crypto.encrypt_text(storage_dir, str(evidence_text or "")[:600], aad=f"pm_sev:{eid}")
    now = int(time.time())
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                """
                INSERT INTO pm_safety_events(event_id, event_kind, thread_id, thread_kind, msg_seq, sender_tok, reporter_tok, reason, category, evidence_enc, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)
                """,
                (eid, event_kind, thread_id, thread_kind, int(msg_seq or 0), sender_tok, reporter_tok, reason[:200], category[:40], enc, now),
            )
            if event_kind == "intercept":
                con.execute("UPDATE pm_threads SET intercept_cnt = intercept_cnt + 1 WHERE thread_id=?", (thread_id,))
            elif event_kind == "report":
                con.execute("UPDATE pm_threads SET report_cnt = report_cnt + 1 WHERE thread_id=?", (thread_id,))
            con.commit()
        finally:
            con.close()
    return eid


def insert_message(
    storage_dir: str,
    thread_id: str,
    sender_tok: str,
    msg_type: str,
    text_body: str = "",
    card_obj: dict | None = None,
    quote_seq: int = 0,
    quote_obj: dict | None = None,
    mentions: list[str] | None = None,
    review_source: str = "dict",
    increment_non_mutual: bool = False,
) -> dict:
    tok = str(sender_tok or "").strip().upper()
    now = int(time.time())
    body_enc = data_crypto.encrypt_text(storage_dir, text_body, aad=f"pm_msg:{thread_id}") if text_body else ""
    card_enc = data_crypto.encrypt_text(storage_dir, json.dumps(card_obj, ensure_ascii=False), aad=f"pm_card:{thread_id}") if card_obj else ""
    quote_enc = data_crypto.encrypt_text(storage_dir, json.dumps(quote_obj, ensure_ascii=False), aad=f"pm_quote:{thread_id}") if quote_obj else ""
    clean_mentions = [str(m).strip().upper() for m in (mentions or []) if str(m).strip()][:5]
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            cur = con.execute(
                """
                INSERT INTO pm_messages(thread_id, sender_tok, msg_type, body_enc, card_enc, quote_seq, quote_enc, mentions_json, review_source, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (thread_id, tok, msg_type, body_enc, card_enc, int(quote_seq or 0), quote_enc, json.dumps(clean_mentions), review_source, now),
            )
            seq = int(cur.lastrowid)
            con.execute(
                "UPDATE pm_threads SET total_msgs = total_msgs + 1, updated_at = ? WHERE thread_id=?",
                (now, thread_id),
            )
            con.execute(
                "UPDATE pm_members SET last_read_seq = CASE WHEN last_read_seq < ? THEN ? ELSE last_read_seq END WHERE thread_id=? AND user_tok=?",
                (seq, seq, thread_id, tok),
            )
            if increment_non_mutual:
                con.execute(
                    "UPDATE pm_members SET non_mutual_sent = non_mutual_sent + 1 WHERE thread_id=? AND user_tok=?",
                    (thread_id, tok),
                )
            for mt in clean_mentions:
                if mt != tok:
                    con.execute(
                        "UPDATE pm_members SET mention_unread = mention_unread + 1 WHERE thread_id=? AND user_tok=?",
                        (thread_id, mt),
                    )
            con.commit()
        finally:
            con.close()
    return {
        "seq": seq,
        "threadId": thread_id,
        "senderTok": tok,
        "msgType": msg_type,
        "text": text_body,
        "card": card_obj,
        "quoteSeq": int(quote_seq or 0),
        "quote": quote_obj,
        "mentions": clean_mentions,
        "recalled": False,
        "createdAt": now,
        "createdAtText": _fmt_short(now),
    }


def reset_non_mutual_counters(storage_dir: str, tok_a: str, tok_b: str):
    tid = dm_thread_id(tok_a, tok_b)
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute("UPDATE pm_members SET non_mutual_sent=0 WHERE thread_id=?", (tid,))
            con.commit()
        finally:
            con.close()


def recall_message(storage_dir: str, thread_id: str, seq: int, actor_tok: str) -> tuple[bool, str]:
    tok = str(actor_tok or "").strip().upper()
    th = get_thread(storage_dir, thread_id)
    if not th:
        return False, "会话不存在"
    now = int(time.time())
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            row = con.execute("SELECT * FROM pm_messages WHERE thread_id=? AND seq=?", (thread_id, int(seq))).fetchone()
            if not row:
                return False, "消息不存在"
            if row["recalled"]:
                return True, "该消息已撤回"
            is_owner = (th["kind"] == "group" and th["owner_tok"] == tok)
            is_sender = (row["sender_tok"] == tok)
            if not is_sender and not is_owner:
                return False, "无权撤回他人消息"
            if is_sender and not is_owner and (now - int(row["created_at"])) > RECALL_WINDOW_SEC:
                return False, "发送超过 2 分钟的消息不可撤回"
            con.execute(
                "UPDATE pm_messages SET recalled=1, recalled_by=?, body_enc='', card_enc='', quote_enc='' WHERE thread_id=? AND seq=?",
                (tok, thread_id, int(seq)),
            )
            con.commit()
        finally:
            con.close()
    return True, "已撤回该条私信"


def get_single_message_decrypted(storage_dir: str, thread_id: str, seq: int) -> dict | None:
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        r = con.execute("SELECT * FROM pm_messages WHERE thread_id=? AND seq=?", (thread_id, int(seq))).fetchone()
        if not r:
            return None
        return _decrypt_msg_row(storage_dir, r)
    finally:
        con.close()


def _decrypt_msg_row(storage_dir: str, r) -> dict:
    tid = r["thread_id"]
    recalled = bool(r["recalled"])
    text = "" if recalled else data_crypto.decrypt_text(storage_dir, r["body_enc"] or "", aad=f"pm_msg:{tid}")
    card = None
    if not recalled and r["card_enc"]:
        try:
            card = json.loads(data_crypto.decrypt_text(storage_dir, r["card_enc"], aad=f"pm_card:{tid}"))
        except Exception:
            card = None
    quote = None
    if not recalled and r["quote_enc"]:
        try:
            quote = json.loads(data_crypto.decrypt_text(storage_dir, r["quote_enc"], aad=f"pm_quote:{tid}"))
        except Exception:
            quote = None
    try:
        mentions = json.loads(r["mentions_json"] or "[]")
    except Exception:
        mentions = []
    return {
        "seq": int(r["seq"]),
        "threadId": tid,
        "senderTok": r["sender_tok"],
        "msgType": r["msg_type"],
        "text": text,
        "card": card,
        "quoteSeq": int(r["quote_seq"] or 0),
        "quote": quote,
        "mentions": mentions,
        "recalled": recalled,
        "recalledBy": r["recalled_by"] or "",
        "createdAt": int(r["created_at"]),
        "createdAtText": _fmt_short(r["created_at"]),
    }


def list_thread_messages(storage_dir: str, thread_id: str, viewer_tok: str, after_seq: int = 0) -> list[dict]:
    tok = str(viewer_tok or "").strip().upper()
    prefs = get_user_prefs(storage_dir, tok)
    max_keep = int(prefs["maxKeep"] or DEFAULT_MAX_KEEP)
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        th = con.execute("SELECT group_clear_seq FROM pm_threads WHERE thread_id=?", (thread_id,)).fetchone()
        mem = con.execute("SELECT cleared_before_seq FROM pm_members WHERE thread_id=? AND user_tok=?", (thread_id, tok)).fetchone()
        if not th or not mem:
            return []
        min_seq = max(int(th["group_clear_seq"] or 0), int(mem["cleared_before_seq"] or 0), int(after_seq or 0))
        rows = con.execute(
            "SELECT * FROM pm_messages WHERE thread_id=? AND seq > ? ORDER BY seq DESC LIMIT ?",
            (thread_id, min_seq, max_keep),
        ).fetchall()
        rows = list(reversed(rows))
        if rows:
            mx = int(rows[-1]["seq"])
            con.execute(
                "UPDATE pm_members SET last_read_seq = CASE WHEN last_read_seq < ? THEN ? ELSE last_read_seq END, mention_unread = 0 WHERE thread_id=? AND user_tok=?",
                (mx, mx, thread_id, tok),
            )
            con.commit()
        else:
            con.execute("UPDATE pm_members SET mention_unread = 0 WHERE thread_id=? AND user_tok=?", (thread_id, tok))
            con.commit()
        return [_decrypt_msg_row(storage_dir, r) for r in rows]
    finally:
        con.close()


def list_user_threads(storage_dir: str, user_tok: str) -> tuple[list[dict], list[dict]]:
    tok = str(user_tok or "").strip().upper()
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        rows = con.execute(
            """
            SELECT t.*, m.role, m.last_read_seq, m.cleared_before_seq, m.non_mutual_sent, m.mention_unread
            FROM pm_members m
            JOIN pm_threads t ON t.thread_id = m.thread_id
            WHERE m.user_tok=? AND t.status='active'
            ORDER BY t.updated_at DESC
            LIMIT 80
            """,
            (tok,),
        ).fetchall()
        threads = []
        for r in rows:
            tid = r["thread_id"]
            min_seq = max(int(r["group_clear_seq"] or 0), int(r["cleared_before_seq"] or 0))
            last_row = con.execute(
                "SELECT * FROM pm_messages WHERE thread_id=? AND seq > ? ORDER BY seq DESC LIMIT 1",
                (tid, min_seq),
            ).fetchone()
            unread_row = con.execute(
                "SELECT COUNT(*) AS c FROM pm_messages WHERE thread_id=? AND seq > ? AND seq > ? AND sender_tok != ? AND recalled=0",
                (tid, min_seq, int(r["last_read_seq"] or 0), tok),
            ).fetchone()
            members = con.execute("SELECT user_tok, role FROM pm_members WHERE thread_id=?", (tid,)).fetchall()
            last_msg = _decrypt_msg_row(storage_dir, last_row) if last_row else None
            threads.append({
                "threadId": tid,
                "kind": r["kind"],
                "title": r["title"],
                "avatarUrl": r["avatar_url"],
                "ownerTok": r["owner_tok"],
                "role": r["role"],
                "memberTokens": [m["user_tok"] for m in members],
                "memberCount": len(members),
                "unreadCount": int(unread_row["c"] or 0),
                "mentionUnread": int(r["mention_unread"] or 0),
                "lastMsg": last_msg,
                "updatedAt": int(r["updated_at"]),
                "updatedAtText": _fmt_short(r["updated_at"]),
            })
        invs = con.execute(
            """
            SELECT i.*, t.title AS group_title, t.avatar_url AS group_avatar
            FROM pm_invites i
            JOIN pm_threads t ON t.thread_id = i.thread_id
            WHERE i.invitee_tok=? AND i.status='pending' AND t.status='active'
            ORDER BY i.created_at DESC
            """,
            (tok,),
        ).fetchall()
        invites = [
            {
                "inviteId": x["invite_id"],
                "threadId": x["thread_id"],
                "inviterTok": x["inviter_tok"],
                "groupTitle": x["group_title"],
                "groupAvatar": x["group_avatar"],
                "createdAt": int(x["created_at"]),
                "createdAtText": _fmt_short(x["created_at"]),
            }
            for x in invs
        ]
        return threads, invites
    finally:
        con.close()


# ==================== Group Exclusive RPKs ====================

def save_group_rpk(storage_dir: str, rec: dict) -> str:
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            con.execute(
                """
                INSERT OR REPLACE INTO pm_group_rpks(
                    rpk_id, thread_id, uploader_tok, filename, pkg_name, app_name,
                    version_name, version_code, size_bytes, sha256, status,
                    ai_verdict, ai_reason, storage_rel_path, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rec["rpkId"], rec["threadId"], rec["uploaderTok"], rec["filename"],
                    rec.get("pkgName", ""), rec.get("appName", ""), rec.get("versionName", ""),
                    int(rec.get("versionCode") or 0), int(rec.get("sizeBytes") or 0),
                    rec.get("sha256", ""), rec.get("status", "approved"),
                    rec.get("aiVerdict", "SAFE"), rec.get("aiReason", "")[:240],
                    rec.get("storageRelPath", ""), int(rec.get("createdAt") or time.time()),
                ),
            )
            con.commit()
        finally:
            con.close()
    return rec["rpkId"]


def get_group_rpk(storage_dir: str, thread_id: str, rpk_id: str) -> dict | None:
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        r = con.execute("SELECT * FROM pm_group_rpks WHERE thread_id=? AND rpk_id=?", (thread_id, rpk_id)).fetchone()
        return dict(r) if r else None
    finally:
        con.close()


def list_group_rpks(storage_dir: str, thread_id: str) -> list[dict]:
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        rows = con.execute(
            "SELECT * FROM pm_group_rpks WHERE thread_id=? ORDER BY created_at DESC LIMIT 30",
            (thread_id,),
        ).fetchall()
        return [
            {
                "rpkId": r["rpk_id"],
                "threadId": r["thread_id"],
                "uploaderTok": r["uploader_tok"],
                "filename": r["filename"],
                "pkgName": r["pkg_name"],
                "appName": r["app_name"],
                "versionName": r["version_name"],
                "versionCode": int(r["version_code"] or 0),
                "sizeBytes": int(r["size_bytes"] or 0),
                "sha256": r["sha256"],
                "status": r["status"],
                "aiVerdict": r["ai_verdict"],
                "createdAt": int(r["created_at"]),
                "createdAtText": _fmt_ts(r["created_at"]),
            }
            for r in rows
        ]
    finally:
        con.close()


def revoke_group_rpk(storage_dir: str, rpk_id: str) -> bool:
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            cur = con.execute("UPDATE pm_group_rpks SET status='revoked' WHERE rpk_id=?", (rpk_id,))
            con.commit()
            return cur.rowcount > 0
        finally:
            con.close()


# ==================== Privacy-Preserving Admin Intelligence Engine ====================
# STRICT PRIVACY INVARIANT: Normal conversation contents are NEVER decrypted or returned here!

def get_admin_pm_intelligence(storage_dir: str) -> dict:
    """Return metadata, health metrics, AI risk scores, and explicit safety/report events — ZERO plaintext DM bodies."""
    init_db(storage_dir)
    con = _conn(storage_dir)
    try:
        now = int(time.time())
        day_ago = now - 86400
        th_rows = con.execute("SELECT * FROM pm_threads ORDER BY updated_at DESC LIMIT 200").fetchall()
        groups = []
        dms = []
        total_msgs = 0
        total_intercepts = 0
        total_reports = 0
        for r in th_rows:
            tid = r["thread_id"]
            mems = con.execute("SELECT user_tok, role, joined_at FROM pm_members WHERE thread_id=?", (tid,)).fetchall()
            m24 = con.execute("SELECT COUNT(*) AS c FROM pm_messages WHERE thread_id=? AND created_at >= ?", (tid, day_ago)).fetchone()["c"]
            rpks = con.execute("SELECT COUNT(*) AS c, SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) AS okc FROM pm_group_rpks WHERE thread_id=?", (tid,)).fetchone()
            t_msgs = int(r["total_msgs"] or 0)
            t_int = int(r["intercept_cnt"] or 0)
            t_rep = int(r["report_cnt"] or 0)
            total_msgs += t_msgs
            total_intercepts += t_int
            total_reports += t_rep
            # Intelligent heuristic risk score (0-100) computed purely from metadata & safety triggers
            risk_score = min(100, t_int * 18 + t_rep * 30 + (10 if int(m24) > 120 else 0))
            risk_level = "high" if risk_score >= 50 else ("medium" if risk_score >= 20 else "low")
            entry = {
                "threadId": tid,
                "kind": r["kind"],
                "title": r["title"] if r["kind"] == "group" else "",
                "ownerTok": r["owner_tok"],
                "status": r["status"],
                "memberCount": len(mems),
                "memberTokens": [m["user_tok"] for m in mems],
                "totalMessages": t_msgs,
                "messages24h": int(m24 or 0),
                "interceptCount": t_int,
                "reportCount": t_rep,
                "groupRpkCount": int((rpks["c"] if rpks else 0) or 0),
                "groupRpkApproved": int((rpks["okc"] if rpks else 0) or 0),
                "riskScore": risk_score,
                "riskLevel": risk_level,
                "contentRedacted": True,
                "createdAt": int(r["created_at"]),
                "createdAtText": _fmt_ts(r["created_at"]),
                "updatedAt": int(r["updated_at"]),
                "updatedAtText": _fmt_ts(r["updated_at"]),
            }
            if r["kind"] == "group":
                groups.append(entry)
            else:
                dms.append(entry)

        # Only explicit user reports & auto-blocked safety intercepts expose single-message evidence
        sev_rows = con.execute("SELECT * FROM pm_safety_events ORDER BY created_at DESC LIMIT 80").fetchall()
        safety_events = []
        for s in sev_rows:
            ev = data_crypto.decrypt_text(storage_dir, s["evidence_enc"] or "", aad=f"pm_sev:{s['event_id']}")
            safety_events.append({
                "eventId": s["event_id"],
                "eventKind": s["event_kind"],
                "threadId": s["thread_id"],
                "threadKind": s["thread_kind"],
                "msgSeq": int(s["msg_seq"] or 0),
                "senderTok": s["sender_tok"],
                "reporterTok": s["reporter_tok"],
                "category": s["category"],
                "reason": s["reason"],
                "evidenceSnippet": ev,
                "status": s["status"],
                "handledBy": s["handled_by"],
                "handleNote": s["handle_note"],
                "createdAt": int(s["created_at"]),
                "createdAtText": _fmt_ts(s["created_at"]),
            })

        audit_cnt = con.execute("SELECT COUNT(*) AS c FROM pm_audit_meta").fetchone()["c"]
        block_cnt = con.execute("SELECT COUNT(*) AS c FROM user_blocks").fetchone()["c"]
        open_sev = sum(1 for x in safety_events if x["status"] == "open")

        return {
            "privacyGuarantee": "全量私信与协作组内容已采用 AES-256-GCM 加密落盘；后台严禁查阅正常私信明文，仅在用户主动举报或触发安全拦截时展示涉案单条证据。",
            "summary": {
                "activeGroups": sum(1 for g in groups if g["status"] == "active"),
                "totalGroups": len(groups),
                "totalDmThreads": len(dms),
                "totalMessages": total_msgs,
                "totalIntercepts": total_intercepts,
                "totalReports": total_reports,
                "openSafetyEvents": open_sev,
                "auditVaultCount": int(audit_cnt or 0),
                "blacklistPairs": int(block_cnt or 0),
            },
            "groups": groups,
            "dms": dms,
            "safetyEvents": safety_events,
        }
    finally:
        con.close()


def handle_safety_event(storage_dir: str, event_id: str, admin_name: str, status: str, note: str = "") -> bool:
    init_db(storage_dir)
    with _PM_LOCK:
        con = _conn(storage_dir)
        try:
            cur = con.execute(
                "UPDATE pm_safety_events SET status=?, handled_by=?, handle_note=?, handled_at=? WHERE event_id=?",
                (str(status or "resolved"), str(admin_name or "admin"), str(note or "")[:200], int(time.time()), event_id),
            )
            con.commit()
            return cur.rowcount > 0
        finally:
            con.close()
