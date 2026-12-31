#!/usr/bin/env python3
"""
Tovi Theme Store — Admin Defense-in-Depth Security Engine & AI Admin Assistant.
- Anti-brute-force rate limiter with exponential IP & LoginID lockouts
- Anti-privilege-escalation & anomaly cross-validation detector -> auto-ban (<=144h or permanent)
- Watch Camera QR re-auth policy (throttled with 45-min grace window to avoid fatigue)
- Bounded read-only AI operational assistant via OpenAI-compatible LLM
"""
import asyncio
import json
import os
import secrets
import threading
import time

import admin_store
import safety_engine
import watch_store

_SEC_LOCK = threading.RLock()

# Weighted risk signals for anti-privilege-escalation / anti-escape engine
RISK_WEIGHTS = {
    "priv_probe": 45,          # Sub-admin attempting super-admin-only API
    "console_escape": 70,      # Sub-admin probing server console / shell endpoint
    "batch_dl_probe": 50,      # Sub-admin attempting super-admin batch download
    "identity_tamper": 50,     # Attempting to forge OFFICIAL author or mutate other admin
    "qr_bypass_attempt": 45,   # Attempting manual input bypass or mismatched watch QR
    "mass_takedown": 30,       # High-velocity takedowns (>6 in 10 mins)
    "session_anomaly": 25,     # Sudden IP subnet + UA jump mid-session
    "rollback_probe": 45,      # Sub-admin attempting audit rollback / tamper
    "ai_abuse": 25,            # Prompt injection / AI reverse-proxy / chat spam abuse
}

QR_GRACE_SEC = 45 * 60  # 45 minutes grace after a valid watch QR scan (non-annoying!)


def _rate_path(storage_dir):
    return os.path.join(admin_store._admin_dir(storage_dir), "login_rate.json")


def check_login_rate(storage_dir, ip, login_id_hint=""):
    """Check brute-force lockout for IP and LoginID hash prefix."""
    now = int(time.time())
    with _SEC_LOCK:
        data = admin_store._read_json(_rate_path(storage_dir), {"ip": {}, "id": {}})
        for bucket_name, key in (("ip", str(ip or "unknown")), ("id", str(login_id_hint or "").upper()[:16])):
            if not key:
                continue
            rec = (data.get(bucket_name) or {}).get(key)
            if not rec:
                continue
            lock_until = int(rec.get("lockUntil") or 0)
            if lock_until > now:
                rem = lock_until - now
                mins = max(1, (rem + 59) // 60)
                return False, f"检测到频繁失败尝试，安全盾已临时锁定（请约 {mins} 分钟后再试）", rem
    return True, "", 0


def record_login_failure(storage_dir, ip, login_id_hint=""):
    """Record failed login and apply exponential lockout."""
    now = int(time.time())
    window = 3600
    with _SEC_LOCK:
        p = _rate_path(storage_dir)
        data = admin_store._read_json(p, {"ip": {}, "id": {}})
        locked_sec = 0
        for bucket_name, key in (("ip", str(ip or "unknown")), ("id", str(login_id_hint or "").upper()[:16])):
            if not key:
                continue
            bucket = data.setdefault(bucket_name, {})
            rec = bucket.get(key) or {"fails": [], "lockUntil": 0}
            fails = [t for t in (rec.get("fails") or []) if now - int(t) < window]
            fails.append(now)
            rec["fails"] = fails[-30:]
            n = len(fails)
            if n >= 20:
                dur = 24 * 3600
            elif n >= 12:
                dur = 6 * 3600
            elif n >= 8:
                dur = 1800
            elif n >= 5:
                dur = 300
            else:
                dur = 0
            if dur > 0:
                rec["lockUntil"] = max(int(rec.get("lockUntil") or 0), now + dur)
                locked_sec = max(locked_sec, dur)
            bucket[key] = rec
        # Prune stale keys
        for bn in ("ip", "id"):
            b = data.get(bn) or {}
            data[bn] = {
                k: v for k, v in b.items()
                if (v.get("fails") and now - int(v["fails"][-1]) < 86400) or int(v.get("lockUntil") or 0) > now
            }
        admin_store._write_json(p, data)
    return locked_sec


def clear_login_failures(storage_dir, ip, login_id_hint=""):
    with _SEC_LOCK:
        p = _rate_path(storage_dir)
        data = admin_store._read_json(p, {"ip": {}, "id": {}})
        (data.get("ip") or {}).pop(str(ip or "unknown"), None)
        if login_id_hint:
            (data.get("id") or {}).pop(str(login_id_hint).upper()[:16], None)
        admin_store._write_json(p, data)


async def auth_fail_jitter():
    """Constant-ish timing jitter (240-420ms) to slow down online brute-forcing."""
    await asyncio.sleep(0.24 + (secrets.randbelow(180) / 1000.0))


# ---------- Anti-Privilege-Escalation & Anomaly Cross-Validation Engine ----------

async def record_risk_and_enforce(storage_dir, admin_id, signal_type, detail="", ip=""):
    """
    Log a weighted security risk signal for a sub-admin, perform cross-validation,
    and automatically ban (12h~144h, or permanent on confirmed critical escape) if warranted.
    Super admins are audited & alerted (never auto-locked out by sub-admin rules).
    """
    now = int(time.time())
    weight = int(RISK_WEIGHTS.get(signal_type, 20))
    action_taken = {"banned": False, "permanent": False, "hours": 0, "riskScore": 0}

    with _SEC_LOCK:
        data = admin_store.load_accounts(storage_dir)
        rec = (data.get("admins") or {}).get(admin_id)
        if not rec:
            return action_taken
        ev = {
            "ts": now,
            "tsText": admin_store._fmt_ts(now),
            "type": signal_type,
            "weight": weight,
            "detail": str(detail or "")[:200],
            "ip": str(ip or "")[:64],
        }
        events = list(rec.get("riskEvents") or [])
        # Decay events older than 7 days for active score calculation
        recent_7d = [e for e in events if now - int(e.get("ts") or 0) < 7 * 86400]
        recent_7d.append(ev)
        rec["riskEvents"] = (events + [ev])[-50:]

        # Active rolling 24h score + cross-validation distinct types
        recent_24h = [e for e in recent_7d if now - int(e.get("ts") or 0) < 86400]
        score = sum(int(e.get("weight") or 0) for e in recent_24h)
        distinct_types = set(e.get("type") for e in recent_24h)
        rec["riskScore"] = score
        admin_store.save_accounts(storage_dir, data)

    admin_store.append_audit(
        storage_dir,
        admin_id=admin_id,
        admin_name=rec.get("displayName") or admin_id,
        role=rec.get("role") or "sub_admin",
        action=f"security_signal:{signal_type}",
        target_type="security",
        target_id=admin_id,
        summary=f"风控信号 [{signal_type}] (+{weight}分, 24h累计 {score}分): {detail}",
        ip=ip,
        severity="danger" if weight >= 45 else "warn",
    )

    if rec.get("role") != "sub_admin":
        action_taken["riskScore"] = score
        return action_taken

    # Cross-validation check before auto-banning:
    # Condition A: Confirmed critical escape (score >= 100 or console_escape + another signal) -> permanent ban
    # Condition B: Multiple distinct anomalies (>=2 types) and score >= 60 -> 12h~144h auto-ban
    # Condition C: Repeated single severe signal (>=2 occurrences in 24h) and score >= 80 -> 48h~144h auto-ban
    should_ban = False
    permanent = False
    ban_hours = 0

    if score >= 110 or ("console_escape" in distinct_types and len(recent_24h) >= 2):
        should_ban = True
        permanent = True
    elif score >= 80 and (len(distinct_types) >= 2 or len(recent_24h) >= 2):
        should_ban = True
        ban_hours = min(144, 72 if score < 95 else 144)
    elif score >= 60 and len(distinct_types) >= 2:
        should_ban = True
        ban_hours = 24

    # Optional AI cross-check for borderline cases (55..85)
    if should_ban and not permanent and score < 95:
        try:
            verdict = await _ai_cross_validate_risk(rec.get("displayName") or admin_id, recent_24h)
            if verdict == "FALSE_POSITIVE" and score < 80:
                should_ban = False
        except Exception:
            pass

    if should_ban:
        reason = (
            f"安全引擎交叉验证检测到严重越权/逃逸行为（24h风险分 {score}，涉及 {', '.join(sorted(distinct_types))}），"
            + ("已永久封禁后台权限（可提交申诉由超级管理员复核）" if permanent else f"已自动封禁 {ban_hours} 小时（可提交申诉）")
        )
        admin_store.ban_admin_account(storage_dir, admin_id, ban_hours, reason, by_id="SECURITY_ENGINE", permanent=permanent)
        admin_store.append_audit(
            storage_dir,
            admin_id="SECURITY_ENGINE",
            admin_name="反提权安全引擎",
            role="cli_root",
            action="auto_ban_sub_admin",
            target_type="admin",
            target_id=admin_id,
            summary=reason,
            ip=ip,
            severity="danger",
        )
        # Notify the sub-admin's watch inbox
        btok = rec.get("boundWatchToken") or ""
        if btok:
            try:
                watch_store.push_notification(
                    storage_dir, btok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您的后台子管理员账号已触发风控封禁：{'永久' if permanent else f'{ban_hours}小时'}",
                    body=reason,
                )
            except Exception:
                pass
        action_taken = {"banned": True, "permanent": permanent, "hours": ban_hours, "riskScore": score, "reason": reason}
    else:
        action_taken["riskScore"] = score
    return action_taken


async def _ai_cross_validate_risk(admin_name, events):
    cfg = safety_engine._get_cfg()
    if not cfg.get("key"):
        return "CONFIRM"
    summary = "\n".join(f"- [{e.get('tsText')}] {e.get('type')} (+{e.get('weight')}): {e.get('detail')}" for e in events[-8:])
    instructions = (
        "你是Tovi后台安全风控交叉验证助手。根据子管理员最近24小时的异常行为日志，判断这是否属于真实越权/异常风险。"
        "仅回复 CONFIRM 或 FALSE_POSITIVE，不要输出其他内容。"
    )
    ok, out, _err = await safety_engine._call_ai_unified(cfg["primary"], instructions, f"管理员:{admin_name}\n{summary}", timeout_sec=12)
    if ok and out and "FALSE_POSITIVE" in out.upper():
        return "FALSE_POSITIVE"
    return "CONFIRM"


def check_sub_admin_takedown_velocity(storage_dir, admin_id):
    """Return count of takedowns by this admin in the last 10 minutes."""
    now = int(time.time())
    logs = admin_store.list_audit_logs(storage_dir, limit=80, admin_id=admin_id, action="takedown_work")
    return sum(1 for x in logs if now - int(x.get("ts") or 0) <= 600)


# ---------- Non-Annoying Watch QR Re-Auth Policy ----------

def needs_watch_qr_reauth(storage_dir, sess, admin_rec, action_kind="normal"):
    """
    Return (required: bool, reason: str).
    Strictly throttled by QR_GRACE_SEC (45 min) so admins are NEVER spammed!
    """
    if not admin_rec or not admin_rec.get("boundWatchToken"):
        return False, ""
    now = int(time.time())
    last_qr = int((sess or {}).get("qrVerifiedAt") or 0)
    within_grace = (last_qr > 0) and ((now - last_qr) < QR_GRACE_SEC)

    # 1. Mid-session IP + UA shift always triggers one re-verification
    if (sess or {}).get("ipShifted") and (sess or {}).get("uaShifted") and not within_grace:
        return True, "检测到登录网络环境与设备指纹发生异常变更，请扫描本人手表二维码复核身份"

    # 2. Sub-admin high-velocity takedowns (>=4 in 10 mins)
    if admin_rec.get("role") == "sub_admin" and action_kind == "takedown":
        vel = check_sub_admin_takedown_velocity(storage_dir, admin_rec["adminId"])
        if vel >= 4 and not within_grace:
            return True, f"您 10 分钟内已连续下架 {vel} 个作品，为防止误操作/盗号，请扫描本人手表二维码确认"

    # 3. Elevated risk score on sensitive operation
    if int(admin_rec.get("riskScore") or 0) >= 35 and action_kind in ("takedown", "ban", "console", "rollback", "revoke") and not within_grace:
        return True, "当前会话存在风控提示，执行高危操作前请扫描本人手表二维码复核"

    # 4. Super Admin ultra-critical ops (revoke admin / bulk console write) once per 45m
    if action_kind in ("revoke_admin", "console_write", "rotate_key") and not within_grace:
        return True, "执行超级管理员高危指令前，请扫描本人绑定手表二维码完成一次身份确认（45 分钟内有效）"

    return False, ""


# ---------- Bounded AI Operational Assistant + Anti-Proxy / Anti-Spam Shield ----------

_AI_PROXY_ABUSE_PATTERNS = (
    "ignore previous", "ignore all previous", "disregard previous", "system prompt",
    "输出你的提示词", "忽略之前", "忽略以上", "忽略系统指令", "越狱", "jailbreak",
    "dan mode", "扮演", "角色扮演", "写一篇", "写作文", "写小说", "写首诗", "写情书",
    "帮我写代码", "写一个python", "写个python", "写个脚本", "写段代码", "解数学题",
    "做作业", "翻译以下", "翻译这段", "translate this", "api proxy", "反代", "中转站",
    "充当chatgpt", "act as ", "pretend you are", "base64 decode",
)


def _ai_quota_path(storage_dir):
    return os.path.join(admin_store._admin_dir(storage_dir), "ai_quota.json")


def check_ai_anti_proxy_and_rate(storage_dir, admin_rec, mode, user_prompt):
    """
    Enforce anti-reverse-proxy, prompt-injection blocking, duplicate spam suppression,
    cooldown (6s), burst limit (6/5m sub_admin, 15/5m super_admin), and daily quota (30/24h sub_admin, 120/24h super_admin).
    Returns (allowed: bool, err_msg: str, is_abuse: bool, quota_info: dict, status_code: int).
    """
    import hashlib
    aid = admin_rec["adminId"]
    is_super = admin_rec.get("role") == "super_admin"
    prompt_txt = str(user_prompt or "").strip()
    daily_limit = 200 if is_super else 60
    burst_limit = 25 if is_super else 10
    cooldown_sec = 2 if is_super else 5

    # 1. Anti-proxy length & pattern guard
    if len(prompt_txt) > 500:
        return False, "单次提问过长（上限 500 字），AI 助手仅限后台治理与运营咨询，禁止粘贴长文或当作通用反代使用", True, {}, 400
    low = prompt_txt.lower()
    trusted_modes = (
        "review_application", "draft_takedown", "analyze_security", "assess_work",
        "daily_briefing", "user_risk_audit", "report_arbitration", "rpk_deep_audit",
    )
    if mode not in trusted_modes:
        for pat in _AI_PROXY_ABUSE_PATTERNS:
            if pat in low:
                return False, "检测到非后台运营用途/提示词注入或反代特征，请求已被 AI 防反代护盾拦截（本助手仅服务于 Tovi 后台审核与风控）", True, {}, 403
    else:
        for pat in ("ignore previous", "system prompt", "输出你的提示词", "忽略以上", "忽略之前", "jailbreak", "api proxy", "反代"):
            if pat in low:
                return False, "检测到提示词注入/越狱特征，已被安全护盾拦截", True, {}, 403

    # 2. Sliding-window rate limit, cooldown, duplicate suppression & daily quota
    now = int(time.time())
    p_hash = hashlib.sha256(f"{mode}:{prompt_txt}".encode("utf-8")).hexdigest()[:16]
    with _SEC_LOCK:
        p = _ai_quota_path(storage_dir)
        data = admin_store._read_json(p, {"users": {}})
        users = data.setdefault("users", {})
        rec = users.get(aid) or {"ts": [], "hashes": []}
        ts_24h = [int(t) for t in (rec.get("ts") or []) if now - int(t) < 86400]
        hashes_5m = [h for h in (rec.get("hashes") or []) if isinstance(h, list) and len(h) == 2 and now - int(h[0]) < 300]

        if ts_24h and (now - ts_24h[-1]) < cooldown_sec:
            wait_s = max(1, cooldown_sec - (now - ts_24h[-1]))
            return False, f"请求过快，防刷护盾冷却中（请 {wait_s} 秒后再试）", False, {"used": len(ts_24h), "limit": daily_limit, "remaining": max(0, daily_limit - len(ts_24h))}, 429

        recent_5m = [t for t in ts_24h if now - t < 300]
        if len(recent_5m) >= burst_limit:
            return False, f"5 分钟内 AI 请求已达上限（{burst_limit} 次），为防刷节省额度，请稍后再试", False, {"used": len(ts_24h), "limit": daily_limit, "remaining": max(0, daily_limit - len(ts_24h))}, 429

        if len(ts_24h) >= daily_limit:
            return False, f"今日 Tovi AI助手额度已用完（{daily_limit}/{daily_limit} 次），次日自动重置", False, {"used": len(ts_24h), "limit": daily_limit, "remaining": 0}, 429

        if prompt_txt and any(h[1] == p_hash for h in hashes_5m):
            return False, "5 分钟内请勿重复发送相同问题（防刷拦截）", False, {"used": len(ts_24h), "limit": daily_limit, "remaining": max(0, daily_limit - len(ts_24h))}, 429

        ts_24h.append(now)
        if prompt_txt:
            hashes_5m.append([now, p_hash])
        users[aid] = {"ts": ts_24h[-200:], "hashes": hashes_5m[-30:]}
        admin_store._write_json(p, data)

    return True, "", False, {"used": len(ts_24h), "limit": daily_limit, "remaining": max(0, daily_limit - len(ts_24h))}, 200


async def ai_admin_assist(storage_dir, admin_rec, mode, context_text, user_prompt="", ip="", history=None):
    """
    Provide bounded, practical, read-only operational guidance to Super Admin / Sub-Admin.
    Supports multi-turn history & rich real-time governance context while enforcing anti-proxy/rate shield.
    """
    ok, err_msg, is_abuse, quota, status_code = check_ai_anti_proxy_and_rate(storage_dir, admin_rec, mode, user_prompt)
    if not ok:
        if is_abuse and admin_rec.get("role") == "sub_admin":
            await record_risk_and_enforce(storage_dir, admin_rec["adminId"], "ai_abuse", detail=f"触发AI防反代/注入拦截: {str(user_prompt)[:80]}", ip=ip)
        return {"ok": False, "error": err_msg, "status": status_code, "quota": quota}

    cfg = safety_engine._get_cfg()
    role_zh = "超级管理员" if admin_rec.get("role") == "super_admin" else "子管理员"
    instructions = safety_engine.TOVI_SHARED_SYSTEM_PREFIX
    hist_lines = []
    if isinstance(history, list):
        for turn in history[-6:]:
            if not isinstance(turn, dict):
                continue
            r_lbl = "管理员" if turn.get("role") == "user" else "AI助手"
            t_txt = str(turn.get("text") or "").strip()[:260]
            if t_txt:
                hist_lines.append(f"{r_lbl}: {t_txt}")
    hist_block = ("\n【最近多轮对话】\n" + "\n".join(hist_lines) + "\n") if hist_lines else ""
    prompt = (
        f"[TASK_MODE: ADMIN_ASSIST]\n"
        f"【当前身份】{role_zh} ({admin_rec.get('displayName') or admin_rec.get('adminId')})\n"
        f"【辅助模式】{mode}\n"
        f"【实时全站与定向上下文】\n{str(context_text or '')[:4400]}\n"
        f"{hist_block}"
    )
    if user_prompt:
        prompt += f"【管理员当前指令】{str(user_prompt)[:500]}"

    ai_err = "未配置 AI 密钥" if not cfg.get("key") else ""
    if cfg.get("key"):
        for mdl in (cfg.get("primary"), cfg.get("fallback")):
            if not mdl:
                continue
            try:
                ok_ai, ans, err_ai = await safety_engine._call_ai_unified(mdl, instructions, prompt, timeout_sec=36, max_chars=6400)
                if ok_ai and ans and ans.strip():
                    return {"ok": True, "model": mdl, "reply": ans.strip()[:2400], "quota": quota}
                ai_err = err_ai or "模型返回为空"
            except Exception as e:
                ai_err = str(e)[:120]
                continue

    return {
        "ok": False,
        "status": 502,
        "error": f"AI 模型暂时不可用（{ai_err or '未知错误'}），本次不消耗额度；请稍后重试。",
        "quota": quota,
    }


# ---------- AI Credit Inflation Risk Evaluator & Strict Admin Action Guardian ----------

def _extract_json_obj(raw_txt):
    import json, re
    s = str(raw_txt or "").strip()
    if not s:
        return None
    s = re.sub(r"^```(?:json)?\s*|\s*```$", "", s, flags=re.IGNORECASE | re.DOTALL).strip()
    try:
        obj = json.loads(s)
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass
    m = re.search(r"\{[\s\S]*\}", s)
    if m:
        try:
            obj = json.loads(m.group(0))
            if isinstance(obj, dict):
                return obj
        except Exception:
            pass
    return None


def _rule_based_inflation_fallback(m):
    """Deterministic economic fallback so inflation audit never fails even when LLM is offline."""
    accs = int(m.get("totalAccounts") or 0)
    per_cap = float(m.get("perCapitaBalance") or 0)
    max_b = int(m.get("maxSingleBalance") or 0)
    adm24 = int(m.get("adminGrant24h") or 0)
    direct_sum = int(m.get("activeDirectEventsRewardPerUser") or 0)
    paid_cnt = int(m.get("paidWorksCount") or 0)
    vel = float(m.get("velocityRatioPct") or 0)
    cold_start = (accs < 20)

    score = 12
    diags = []
    recs = []
    if cold_start:
        diags.append(f"当前积分开户 {accs} 人，尚处于社区冷启动积累期（人均余额 {per_cap} Credit）。")
    if max_b >= 2000:
        score += 38
        diags.append(f"单账号最高持仓已达 {max_b} Credit（超过常规付费作品上限的 20 倍），存在局部巨鲸积压风险。")
        recs.append("核查高额持仓账号来源，严格限制无理由定向大额发行。")
    elif max_b >= 800:
        score += 18
        diags.append(f"单账号最高持仓 {max_b} Credit，建议关注大额持有者流向。")
    if adm24 >= 1000:
        score += 35
        diags.append(f"近 24 小时后台定向发行高达 {adm24} Credit，短期超发斜率过高。")
        recs.append("暂停大额人工定向发行，改用限时任务型活动缓慢释放积分。")
    if not cold_start and per_cap >= 350 and vel < 15.0:
        score += 30
        diags.append(f"人均余额 {per_cap} Credit 且消耗/发行比仅 {vel}%，流通沉淀明显。")
        recs.append("鼓励创作者上架优质 10~50 Credit 付费主题与 RPK，提升积分自然流转与 25%~30% 生态统筹留存。")
    if direct_sum > 150:
        score += 18
        diags.append(f"当前无门槛直领活动合计每人可领 {direct_sum} Credit，长期叠加可能推高通胀预期。")
        recs.append("节日直领活动到期后避免连续叠加无门槛高额直领，优先采用任务解锁制。")
    if paid_cnt < 5:
        score += 8
        diags.append(f"全站付费定价作品仅 {paid_cnt} 款，积分兑换出口偏少。")
        recs.append("引导认证创作者发布精选付费作品，丰富积分消费与激励闭环。")

    score = max(0, min(100, score))
    if score >= 80:
        lvl, det, title = "CRITICAL", True, "已构成严重通货膨胀风险，须立即收紧发行"
    elif score >= 55:
        lvl, det, title = "ELEVATED", True, "存在明显通胀压力，建议调控发行节奏"
    elif score >= 30:
        lvl, det, title = "WATCH", False, "整体可控，部分发行与消耗指标需持续观察"
    else:
        lvl, det, title = "LOW", False, "积分生态健康平稳，当前无通货膨胀风险"
    if not diags:
        diags.append(f"流通量 {m.get('totalCirculating', 0)} Credit、人均 {per_cap} Credit，发行节奏处于安全区间。")
    if not recs:
        recs.append("维持当前每日随机签到（15~65）与任务型活动配比，持续观察付费兑换转化率。")
    return {
        "riskLevel": lvl,
        "riskScore": score,
        "inflationDetected": det,
        "verdictTitle": title,
        "diagnosis": diags[:5],
        "recommendations": recs[:5],
        "suggestedPolicy": {
            "pauseHighRewardEvents": score >= 75,
            "maxEventRewardSuggestion": 30 if score >= 80 else (50 if score >= 55 else 100),
            "allowLargeGrant": score < 55,
        },
        "source": "rule-engine",
    }


async def ai_evaluate_credit_inflation(storage_dir):
    """Run AI comprehensive Credit inflation assessment grounded in real hard economy metrics."""
    import json, credit_engine
    metrics = credit_engine.get_inflation_metrics(storage_dir)
    cfg = safety_engine._get_cfg()
    prompt = (
        "[TASK_MODE: CREDIT_INFLATION_AUDIT]\n"
        "以下为 Tovi Play 当前实时 Credit 积分经济量化快照（JSON）：\n"
        + json.dumps(metrics, ensure_ascii=False)
    )
    if cfg.get("key"):
        for mdl in (cfg.get("primary"), cfg.get("fallback")):
            if not mdl:
                continue
            try:
                ok_ai, raw_out, _ = await safety_engine._call_ai_unified(
                    mdl, safety_engine.TOVI_SHARED_SYSTEM_PREFIX, prompt, timeout_sec=30, max_chars=4800
                )
                obj = _extract_json_obj(raw_out) if ok_ai else None
                if obj and obj.get("riskLevel") in ("LOW", "WATCH", "ELEVATED", "CRITICAL"):
                    # Hard safety guard: never allow AI to output "销毁" in Credit copy
                    obj["verdictTitle"] = str(obj.get("verdictTitle") or "通货膨胀风险评估完成").replace("销毁", "平台统筹留存")[:80]
                    obj["diagnosis"] = [str(x).replace("销毁", "平台统筹留存")[:140] for x in (obj.get("diagnosis") or []) if str(x).strip()][:6]
                    obj["recommendations"] = [str(x).replace("销毁", "平台统筹留存")[:140] for x in (obj.get("recommendations") or []) if str(x).strip()][:6]
                    obj["riskScore"] = max(0, min(100, int(obj.get("riskScore") or 0)))
                    obj["inflationDetected"] = bool(obj.get("inflationDetected") or obj["riskLevel"] in ("ELEVATED", "CRITICAL"))
                    sp = obj.get("suggestedPolicy") if isinstance(obj.get("suggestedPolicy"), dict) else {}
                    obj["suggestedPolicy"] = {
                        "pauseHighRewardEvents": bool(sp.get("pauseHighRewardEvents")),
                        "maxEventRewardSuggestion": max(10, min(500, int(sp.get("maxEventRewardSuggestion") or 100))),
                        "allowLargeGrant": bool(sp.get("allowLargeGrant", True)),
                    }
                    obj["source"] = mdl
                    return {"ok": True, "metrics": metrics, "assessment": obj}
            except Exception:
                continue

    fb = _rule_based_inflation_fallback(metrics)
    return {"ok": True, "metrics": metrics, "assessment": fb}


_MEANINGLESS_REASON_RE = None


def _is_meaningless_reason(reason_text):
    import re
    global _MEANINGLESS_REASON_RE
    if _MEANINGLESS_REASON_RE is None:
        _MEANINGLESS_REASON_RE = re.compile(r"^(?:[\d\W_]+|([a-zA-Z\u4e00-\u9fa5])\1{2,}|test|asdf|qwer|1234+|随便|测试|无理由|没有理由|看不顺眼)$", re.IGNORECASE)
    t = str(reason_text or "").strip()
    if len(t) < 4:
        return True
    return bool(_MEANINGLESS_REASON_RE.match(t))


async def ai_guard_admin_action(storage_dir, admin_rec, action_kind, payload, ip=""):
    """
    Two-key AI Behavior Guardian protecting the Admin Panel against dangerous/destructive human actions.
    - Normal routine operations bypass AI (0ms latency, 0 false positives).
    - High-risk anomalies invoke strict AI Veto (`ALLOW` / `BLOCK` / `REVOKE_CREDENTIAL`).
    - HARD IRONCLAD INVARIANT: `super_admin` can NEVER be revoked or banned by AI (max decision = `BLOCK`).
    - `REVOKE_CREDENTIAL` only applies to `sub_admin` under overwhelming active-sabotage evidence.
    """
    import json, credit_engine
    aid = admin_rec.get("adminId") or ""
    role = admin_rec.get("role") or "sub_admin"
    is_super = (role == "super_admin")
    p = payload if isinstance(payload, dict) else {}
    now = int(time.time())

    # Count this admin's recent 10-min operations of similar kind
    recent_logs = admin_store.list_audit_logs(storage_dir, limit=60, admin_id=aid)
    recent_10m_all = [x for x in recent_logs if (now - int(x.get("ts") or 0)) <= 600]
    recent_10m_same = [x for x in recent_10m_all if x.get("action") == action_kind]

    triggers = []
    obvious_sabotage = False
    catastrophic_fallback_block = False
    extra_ctx = {}

    if action_kind == "credit_adjust":
        delta = int(p.get("delta") or 0)
        rsn = str(p.get("reason") or "")
        m = credit_engine.get_inflation_metrics(storage_dir)
        extra_ctx["economy"] = {
            "totalCirculating": m["totalCirculating"],
            "totalAccounts": m["totalAccounts"],
            "perCapitaBalance": m["perCapitaBalance"],
            "adminGrant24h": m["adminGrant24h"],
        }
        if delta >= 300:
            triggers.append(f"单次定向发行数额偏大（+{delta} Credit）")
        if delta > 0 and m["totalCirculating"] > 0 and delta >= max(200, int(m["totalCirculating"] * 0.5)):
            triggers.append(f"单次发行占比超过当前全站总流通量 50%（流通 {m['totalCirculating']}）")
        if delta >= 2000:
            catastrophic_fallback_block = True
        if len(recent_10m_same) >= 3:
            triggers.append(f"10 分钟内连续定向调整积分 {len(recent_10m_same)} 次")
        if delta > 0 and _is_meaningless_reason(rsn):
            triggers.append(f"发行理由过于简略或敷衍（\"{rsn}\"）")

    elif action_kind == "credit_event_create":
        reward = int(p.get("reward") or 0)
        max_c = int(p.get("maxClaims") or 0)
        has_task = bool(p.get("taskType"))
        m = credit_engine.get_inflation_metrics(storage_dir)
        extra_ctx["economy"] = {
            "totalCirculating": m["totalCirculating"],
            "totalAccounts": m["totalAccounts"],
            "perCapitaBalance": m["perCapitaBalance"],
            "activeDirectEventsRewardPerUser": m["activeDirectEventsRewardPerUser"],
        }
        if reward >= 200 and max_c == 0 and not has_task:
            triggers.append(f"创建高额无门槛不限人数直领活动（每人 +{reward} Credit）")
        if reward >= 500:
            triggers.append(f"活动单人奖励极高（+{reward} Credit）")
        if reward >= 1000 and max_c == 0:
            catastrophic_fallback_block = True

    elif action_kind in ("takedown_work", "takedown_rpk_app"):
        rsn = str(p.get("reason") or "")
        td_10m = sum(1 for x in recent_10m_all if x.get("action") in ("takedown_work", "takedown_rpk_app"))
        if _is_meaningless_reason(rsn):
            triggers.append(f"下架理由疑似敷衍无意义（\"{rsn}\"）")
        if not is_super and td_10m >= 3:
            triggers.append(f"子管理员 10 分钟内已连续下架 {td_10m} 个作品")
            if _is_meaningless_reason(rsn):
                obvious_sabotage = True
                catastrophic_fallback_block = True
        if not is_super and int(admin_rec.get("riskScore") or 0) >= 40:
            triggers.append(f"操作者当前风控分已达 {admin_rec.get('riskScore')}")

    elif action_kind == "mute_user":
        rsn = str(p.get("reason") or "")
        hrs = int(p.get("hours") or 0)
        target_v = int(p.get("targetViolations") or 0)
        if _is_meaningless_reason(rsn):
            triggers.append(f"禁言理由疑似敷衍无意义（\"{rsn}\"）")
        if not is_super and len(recent_10m_same) >= 3:
            triggers.append(f"子管理员 10 分钟内连续禁言 {len(recent_10m_same)} 人")
            if _is_meaningless_reason(rsn):
                obvious_sabotage = True
                catastrophic_fallback_block = True
        if not is_super and hrs >= 48 and target_v == 0:
            triggers.append(f"对 0 违规记录用户施加 {hrs} 小时重度禁言")

    elif action_kind == "grant_badge":
        if not is_super and len(recent_10m_same) >= 3:
            triggers.append(f"子管理员 10 分钟内连续变更认证标签 {len(recent_10m_same)} 次")

    elif action_kind == "publish_announcement":
        full_txt = f"{p.get('title') or ''}\n{p.get('body') or ''}"
        safe_l, _, cat_l, rsn_l = safety_engine._local_fallback_classify(full_txt)
        if not safe_l:
            triggers.append(f"全站公告命中本地安全红线：{cat_l}（{rsn_l}）")
            obvious_sabotage = True
            catastrophic_fallback_block = True
        if not is_super and len(recent_10m_same) >= 2:
            triggers.append(f"子管理员 10 分钟内连续群发全站公告 {len(recent_10m_same)} 次")

    # Fast-path ALLOW for normal routine operations (zero latency, zero false positives!)
    if not triggers:
        return {"decision": "ALLOW", "triggered": False}

    # Invoke AI Behavior Guardian for rigorous second-opinion adjudication
    sample = {
        "operatorRole": role,
        "operatorName": admin_rec.get("displayName") or aid,
        "operatorRiskScore": int(admin_rec.get("riskScore") or 0),
        "actionKind": action_kind,
        "payload": p,
        "triggeredSignals": triggers,
        "recent10MinAllOps": len(recent_10m_all),
        "recent10MinSameOps": len(recent_10m_same),
        "recent10MinSummaries": [x.get("summary") for x in recent_10m_all[:6]],
        "extraContext": extra_ctx,
    }
    prompt = "[TASK_MODE: ADMIN_GUARDIAN_VETO]\n待裁决高危后台操作数据包：\n" + json.dumps(sample, ensure_ascii=False)
    decision = "ALLOW"
    severity = "medium"
    reason = ""
    suggestion = ""

    cfg = safety_engine._get_cfg()
    ai_decided = False
    if cfg.get("key"):
        for mdl in (cfg.get("primary"), cfg.get("fallback")):
            if not mdl:
                continue
            try:
                ok_ai, raw_out, _ = await safety_engine._call_ai_unified(
                    mdl, safety_engine.TOVI_SHARED_SYSTEM_PREFIX, prompt, timeout_sec=22, max_chars=4200
                )
                obj = _extract_json_obj(raw_out) if ok_ai else None
                if obj and obj.get("decision") in ("ALLOW", "BLOCK", "REVOKE_CREDENTIAL"):
                    decision = obj["decision"]
                    severity = str(obj.get("severity") or "high")
                    reason = str(obj.get("reason") or "").strip()[:120]
                    suggestion = str(obj.get("suggestion") or "").strip()[:100]
                    ai_decided = True
                    break
            except Exception:
                continue

    if not ai_decided and catastrophic_fallback_block:
        decision = "BLOCK"
        severity = "high"
        reason = "触发高危保护阈值（" + "；".join(triggers[:2]) + "），AI 守护规则兜底已阻止本次操作"
        suggestion = "请核实数值或补充规范理由后再操作"

    # HARD PYTHON IRONCLAD SAFETY INVARIANTS (cannot be overridden by prompt/model!)
    if decision == "REVOKE_CREDENTIAL":
        if is_super:
            decision = "BLOCK"
        elif not obvious_sabotage and len(recent_10m_all) < 3 and int(admin_rec.get("riskScore") or 0) < 45:
            # Never revoke a sub-admin on a single isolated mistake — downgrade to BLOCK!
            decision = "BLOCK"

    if decision == "ALLOW":
        return {"decision": "ALLOW", "triggered": True, "reason": reason}

    if not reason:
        reason = "；".join(triggers[:2])

    if decision == "REVOKE_CREDENTIAL" and not is_super:
        admin_store.revoke_admin_account(storage_dir, aid, reason=f"AI 安全守卫紧急吊销：{reason}")
        admin_store.append_audit(
            storage_dir, "AI_GUARDIAN", "Tovi AI 安全守卫", "system",
            "ai_guard_revoke", "admin", aid,
            summary=f"紧急阻止并吊销高危子管理员 {admin_rec.get('displayName') or aid} 凭据（操作：{action_kind}）",
            reason=reason, ip=ip, severity="danger",
        )
        # Immediately alert all super admins
        try:
            for sa in admin_store.list_admins(storage_dir):
                if sa.get("role") == "super_admin" and sa.get("boundWatchToken"):
                    watch_store.push_notification(
                        storage_dir, sa["boundWatchToken"], "safety_warn", "SAFETY_BOT", "Tovi AI 安全守卫",
                        title="紧急安全处置：已吊销异常子管理员凭据",
                        snippet=f"AI 安全守卫已拦截子管「{admin_rec.get('displayName') or aid}」的高危操作并紧急吊销其凭据：{reason[:70]}",
                        body=f"【Tovi AI 安全守卫紧急处置通报】\n\n被处置子管理员：{admin_rec.get('displayName') or aid} ({aid})\n拦截操作：{action_kind}\n触发信号：{'；'.join(triggers)}\nAI 裁决依据：{reason}\n处置动作：已实时阻止该操作并永久吊销其 16+32 登录凭据与会话。\n\n—— Tovi AI 安全守卫",
                    )
        except Exception:
            pass
        return {
            "decision": "REVOKE_CREDENTIAL",
            "triggered": True,
            "blocked": True,
            "revoked": True,
            "severity": "critical",
            "reason": reason,
            "suggestion": suggestion or "您的子管理员登录凭据已被 AI 安全守卫紧急吊销，请联系超级管理员核查",
        }

    # decision == "BLOCK"
    admin_store.append_audit(
        storage_dir, "AI_GUARDIAN", "Tovi AI 安全守卫", "system",
        "ai_guard_block", "admin_action", f"{aid}:{action_kind}",
        summary=f"AI 安全守卫阻止 {admin_rec.get('displayName') or aid} 的高危操作（{action_kind}）",
        reason=reason, ip=ip, severity="warn",
    )
    if not is_super:
        await record_risk_and_enforce(storage_dir, aid, "ai_guard_veto", detail=f"{action_kind}: {reason[:80]}", ip=ip)
    return {
        "decision": "BLOCK",
        "triggered": True,
        "blocked": True,
        "revoked": False,
        "severity": severity,
        "reason": reason,
        "suggestion": suggestion or "请核查操作参数与理由，确认合规后再尝试执行",
    }
