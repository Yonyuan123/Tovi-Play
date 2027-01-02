#!/usr/bin/env python3
"""
Tovi Play · Credit Points Engine (v5.2.0)

Strict non-monetary community points system:
  - Earned ONLY via daily check-in (random 15~65 Credit) or official events / welcome gift.
  - Zero fiat top-up, zero cash-out, zero P2P transfer.
  - Creator pricing guardrails:
      * Free (0 Credit) always supported
      * Ordinary creator: 1 ~ 50 Credit
      * Certified creator (verified badge): 1 ~ 100 Credit
  - Creator dynamic community excellence incentive: 70% ~ 75% (remaining 25% ~ 30% burned as anti-inflation sink).
  - Issuance & governance restricted strictly to Super Admin / Tovi Studio / Top-Level Console CLI.
  - Concurrency-safe asyncio.Lock + immutable JSONL ledger.
"""
import asyncio
import datetime
import json
import os
import random
import secrets
import time

import watch_store

_CREDIT_LOCK = asyncio.Lock()

WELCOME_BONUS_CREDITS = 50
CHECKIN_MIN_CREDITS = 15
CHECKIN_MAX_CREDITS = 65
MAX_PRICE_ORDINARY = 50
MAX_PRICE_CERTIFIED = 100
MIN_PAID_PRICE = 1


def _state_path(storage_dir):
    return os.path.join(storage_dir, "credits_state.json")


def _ledger_path(storage_dir):
    return os.path.join(storage_dir, "credits_ledger.jsonl")


def _today_str():
    # China Standard Time (UTC+8)
    tz = datetime.timezone(datetime.timedelta(hours=8))
    return datetime.datetime.now(tz).strftime("%Y-%m-%d")


def _default_state():
    return {
        "version": 1,
        "accounts": {},
        "watchDailyCheckin": {},
        "watchWelcomeClaimed": {},
        "purchases": {},
        "events": {},
        "stats": {
            "totalIssued": 0,
            "totalBurned": 0,
            "totalAiRecycled": 0,
            "totalCheckinIssued": 0,
            "totalEventIssued": 0,
            "totalExchanged": 0,
            "totalCreatorRewarded": 0,
            "totalRefunded": 0,
        },
        "updatedAt": int(time.time()),
    }


_CREDIT_CACHE = {}  # path -> (mtime_ns, size, parsed_dict)


def _load_state(storage_dir, readonly=False):
    p = _state_path(storage_dir)
    if not os.path.exists(p):
        return _default_state()
    try:
        st_fs = os.stat(p)
        sig = (st_fs.st_mtime_ns, st_fs.st_size)
        cached = _CREDIT_CACHE.get(p)
        if cached and cached[0] == sig:
            return cached[1] if readonly else json.loads(json.dumps(cached[1], ensure_ascii=False))
        with open(p, "r", encoding="utf-8") as f:
            d = json.load(f)
        if not isinstance(d, dict):
            return _default_state()
        base = _default_state()
        for k, v in base.items():
            if k not in d:
                d[k] = v
        if isinstance(d.get("stats"), dict):
            for sk, sv in base["stats"].items():
                d["stats"].setdefault(sk, sv)
        _CREDIT_CACHE[p] = (sig, d)
        return d if readonly else json.loads(json.dumps(d, ensure_ascii=False))
    except Exception:
        return _default_state()


def _save_state(storage_dir, state):
    os.makedirs(storage_dir, exist_ok=True)
    state["updatedAt"] = int(time.time())
    p = _state_path(storage_dir)
    tmp = p + ".tmp"
    with open(tmp, "wb") as f:
        f.write(json.dumps(state, ensure_ascii=False, indent=2).encode("utf-8", errors="replace"))
    os.replace(tmp, p)
    _CREDIT_CACHE.pop(p, None)


def _append_ledger(storage_dir, entry):
    os.makedirs(storage_dir, exist_ok=True)
    p = _ledger_path(storage_dir)
    row = dict(entry)
    row.setdefault("txId", "TX_" + time.strftime("%Y%m%d%H%M%S") + "_" + secrets.token_hex(4).upper())
    row.setdefault("ts", int(time.time()))
    row.setdefault("type", str(row.get("kind") or "other"))
    row.setdefault("reason", str(row.get("detail") or row.get("title") or ""))
    with open(p, "ab") as f:
        f.write((json.dumps(row, ensure_ascii=False) + "\n").encode("utf-8", errors="replace"))
    return row


def is_creator_certified(storage_dir, author_token):
    tok = watch_store.normalize_token(author_token)
    if not tok:
        return False
    b = watch_store.get_badge_info(storage_dir, tok)
    return bool(b and (b.get("verified") or int(b.get("tier") or 0) in (1, 2, 3, 4)))


def get_creator_price_cap(storage_dir, author_token):
    return MAX_PRICE_CERTIFIED if is_creator_certified(storage_dir, author_token) else MAX_PRICE_ORDINARY


def validate_work_price(storage_dir, author_token, raw_price, is_admin_override=False):
    """Validate Credit price against creator tier guardrails. Returns (ok, int_price, err_msg)."""
    if raw_price is None or raw_price == "":
        return True, 0, ""
    try:
        val = int(str(raw_price).strip())
    except Exception:
        return False, 0, "Credit 积分定价必须为整数"
    if val == 0:
        return True, 0, ""
    cap = MAX_PRICE_CERTIFIED if (is_admin_override or is_creator_certified(storage_dir, author_token)) else MAX_PRICE_ORDINARY
    if val < MIN_PAID_PRICE or val > cap:
        role_lbl = "认证创作者" if cap >= MAX_PRICE_CERTIFIED else "普通创作者"
        return False, 0, f"{role_lbl}作品定价需为 0（免费）或 {MIN_PAID_PRICE}~{cap} Credit"
    return True, val, ""


def compute_creator_incentive_ratio(storage_dir, author_token, item_meta=None):
    """
    Dynamically evaluate creator incentive ratio in [0.70, 0.75] based on community excellence:
      - Base: 70% (0.70)
      - Community engagement (likes/downloads): up to +2%
      - Rating quality (avgRating): up to +2%
      - Verified creator badge: +1%
    Remaining 25%~30% is permanently burned as anti-inflation sink.
    """
    m = item_meta or {}
    ratio = 0.70
    likes = int(m.get("likes") or 0)
    downloads = int(m.get("downloads") or 0)
    avg_rating = float(m.get("avgRating") or 0.0)
    rating_cnt = int(m.get("ratingCount") or 0)

    if likes >= 20 or downloads >= 80:
        ratio += 0.02
    elif likes >= 5 or downloads >= 20:
        ratio += 0.01

    if rating_cnt >= 3 and avg_rating >= 4.7:
        ratio += 0.02
    elif rating_cnt >= 1 and avg_rating >= 4.2:
        ratio += 0.01

    if is_creator_certified(storage_dir, author_token):
        ratio += 0.01

    ratio = max(0.70, min(0.75, round(ratio, 4)))
    return ratio


def _ensure_account_locked(storage_dir, state, tok, watch_id=""):
    tok = watch_store.normalize_token(tok)
    accs = state["accounts"]
    acc = accs.get(tok)
    changed = False
    if not isinstance(acc, dict):
        acc = {
            "balance": 0,
            "totalEarned": 0,
            "totalSpent": 0,
            "totalCreatorEarned": 0,
            "welcomeClaimed": False,
            "lastCheckinDate": "",
            "createdAt": int(time.time()),
            "updatedAt": int(time.time()),
        }
        accs[tok] = acc
        changed = True

    wid = str(watch_id or "").strip()
    if not acc.get("welcomeClaimed"):
        if wid and state["watchWelcomeClaimed"].get(wid):
            acc["welcomeClaimed"] = True
            changed = True
        else:
            acc["welcomeClaimed"] = True
            acc["balance"] = int(acc.get("balance") or 0) + WELCOME_BONUS_CREDITS
            acc["totalEarned"] = int(acc.get("totalEarned") or 0) + WELCOME_BONUS_CREDITS
            acc["updatedAt"] = int(time.time())
            state["stats"]["totalIssued"] = int(state["stats"].get("totalIssued") or 0) + WELCOME_BONUS_CREDITS
            if wid:
                state["watchWelcomeClaimed"][wid] = tok
            _append_ledger(storage_dir, {
                "token": tok,
                "watchId": wid,
                "delta": WELCOME_BONUS_CREDITS,
                "balanceAfter": acc["balance"],
                "kind": "welcome",
                "refId": "welcome_gift",
                "title": "新表友见面礼",
                "detail": f"首次加入 Tovi Play Credit 积分体系获赠 {WELCOME_BONUS_CREDITS} Credit",
                "operator": "system",
            })
            changed = True
    return acc, changed


def _watch_id_for_token(storage_dir, tok):
    w = watch_store.get_watch_by_token(storage_dir, tok) or {}
    return str(w.get("watchId") or w.get("deviceId") or "").strip()


async def get_account_summary(storage_dir, token):
    tok = watch_store.normalize_token(token)
    if not tok:
        return {"ok": False, "error": "未绑定手表账号"}
    wid = _watch_id_for_token(storage_dir, tok)
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        acc, changed = _ensure_account_locked(storage_dir, state, tok, wid)
        if changed:
            _save_state(storage_dir, state)
        today = _today_str()
        checked_today = (acc.get("lastCheckinDate") == today) or (bool(wid) and bool(state["watchDailyCheckin"].get(f"{wid}:{today}")))
        certified = is_creator_certified(storage_dir, tok)
        max_price = MAX_PRICE_CERTIFIED if certified else MAX_PRICE_ORDINARY
        unlocked_count = sum(1 for k in state["purchases"].keys() if k.startswith(tok + "|"))
        return {
            "ok": True,
            "currencyName": "Credit",
            "balance": int(acc.get("balance") or 0),
            "totalEarned": int(acc.get("totalEarned") or 0),
            "totalSpent": int(acc.get("totalSpent") or 0),
            "totalCreatorEarned": int(acc.get("totalCreatorEarned") or 0),
            "totalCreatorIncentive": int(acc.get("totalCreatorEarned") or 0),
            "checkedInToday": bool(checked_today),
            "today": today,
            "checkinRange": [CHECKIN_MIN_CREDITS, CHECKIN_MAX_CREDITS],
            "certifiedCreator": certified,
            "isCertified": certified,
            "maxCreatorPrice": max_price,
            "maxPrice": max_price,
            "unlockedCount": unlocked_count,
            "disclaimer": "Credit 仅为 Tovi Play 平台内通过签到与官方活动免费获取的社区积分，不具备任何货币、金融信用或支付属性，不可充值、提现或转让。",
        }


async def do_credit_checkin(storage_dir, token):
    """Daily check-in granting random 15~65 Credit (dual account + watchId lock)."""
    tok = watch_store.normalize_token(token)
    if not tok:
        return {"ok": False, "error": "未绑定手表账号"}
    wid = _watch_id_for_token(storage_dir, tok)
    today = _today_str()
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        acc, _ = _ensure_account_locked(storage_dir, state, tok, wid)
        watch_key = f"{wid}:{today}" if wid else ""
        if acc.get("lastCheckinDate") == today or (watch_key and state["watchDailyCheckin"].get(watch_key)):
            return {
                "ok": False,
                "alreadyCheckedIn": True,
                "error": "今日已完成签到，请明天再来领取 Credit 积分",
                "balance": int(acc.get("balance") or 0),
                "today": today,
            }
        reward = random.randint(CHECKIN_MIN_CREDITS, CHECKIN_MAX_CREDITS)
        debt_before = int(acc.get("refundDebt") or 0)
        repay = min(debt_before, reward // 2) if debt_before > 0 else 0
        net_reward = reward - repay
        if repay > 0:
            acc["refundDebt"] = debt_before - repay
            state["stats"]["totalPlatformRefundSubsidy"] = max(0, int(state["stats"].get("totalPlatformRefundSubsidy") or 0) - repay)
        acc["balance"] = int(acc.get("balance") or 0) + net_reward
        acc["totalEarned"] = int(acc.get("totalEarned") or 0) + net_reward
        acc["lastCheckinDate"] = today
        acc["checkinCount"] = int(acc.get("checkinCount") or 0) + 1
        acc["updatedAt"] = int(time.time())
        if watch_key:
            state["watchDailyCheckin"][watch_key] = tok
        state["stats"]["totalIssued"] = int(state["stats"].get("totalIssued") or 0) + net_reward
        state["stats"]["totalCheckinIssued"] = int(state["stats"].get("totalCheckinIssued") or 0) + net_reward
        _save_state(storage_dir, state)
        detail_msg = f"每日随机签到获得 {reward} Credit（区间 {CHECKIN_MIN_CREDITS}~{CHECKIN_MAX_CREDITS}）"
        if repay > 0:
            detail_msg += f"；其中 {repay} Credit 已自动抵扣违规退款垫付欠额（剩余欠额 {acc['refundDebt']}）"
        tx = _append_ledger(storage_dir, {
            "token": tok,
            "watchId": wid,
            "delta": net_reward,
            "balanceAfter": acc["balance"],
            "kind": "checkin",
            "refId": f"checkin_{today}",
            "title": f"每日签到 ({today})",
            "detail": detail_msg,
            "operator": "system",
        })
        return {
            "ok": True,
            "reward": net_reward,
            "balance": acc["balance"],
            "today": today,
            "txId": tx["txId"],
            "message": f"签到成功！获得 +{net_reward} Credit" + (f"（已自动抵扣违规退款欠额 {repay}）" if repay > 0 else ""),
        }


def has_unlocked_work(storage_dir, token, kind, target_id, author_token="", price=0):
    """Fast read check: free works, author's own works, or already-purchased works are unlocked."""
    p = int(price or 0)
    if p <= 0:
        return True
    tok = watch_store.normalize_token(token)
    if not tok:
        return False
    auth_tok = watch_store.normalize_token(author_token)
    if auth_tok and auth_tok == tok:
        return True
    state = _load_state(storage_dir, readonly=True)
    key = f"{tok}|{str(kind)}|{str(target_id)}"
    rec = state.get("purchases", {}).get(key)
    return isinstance(rec, dict) and not rec.get("refunded")


def get_unlocked_map_for_token(storage_dir, token):
    tok = watch_store.normalize_token(token)
    if not tok:
        return set()
    state = _load_state(storage_dir, readonly=True)
    pfx = tok + "|"
    out = set()
    for k, rec in state.get("purchases", {}).items():
        if k.startswith(pfx) and not (isinstance(rec, dict) and rec.get("refunded")):
            out.add(k[len(pfx):])  # "theme|item_id" or "rpk|app_id"
    return out


def get_unlocked_works_for_token(storage_dir, token):
    """Return user's permanently unlocked works list sorted newest-first."""
    tok = watch_store.normalize_token(token)
    if not tok:
        return []
    state = _load_state(storage_dir)
    pfx = tok + "|"
    rows = []
    for k, rec in state.get("purchases", {}).items():
        if not k.startswith(pfx) or not isinstance(rec, dict) or rec.get("refunded"):
            continue
        rows.append({
            "kind": str(rec.get("kind") or "theme"),
            "targetId": str(rec.get("targetId") or ""),
            "title": str(rec.get("title") or rec.get("targetId") or ""),
            "price": int(rec.get("price") or 0),
            "purchasedAt": int(rec.get("ts") or rec.get("purchasedAt") or 0),
        })
    rows.sort(key=lambda r: -int(r.get("purchasedAt") or 0))
    return rows


def get_creator_work_credit_stats(storage_dir, author_token):
    """Aggregate per-work sales & creator Credit incentive earnings for Creator Dashboard."""
    tok = watch_store.normalize_token(author_token)
    if not tok:
        return {"byWork": {}, "totalSales": 0, "totalCreatorEarned": 0, "totalGrossSpent": 0}
    state = _load_state(storage_dir)
    by_work = {}
    total_sales = 0
    total_earned = 0
    total_gross = 0
    for rec in state.get("purchases", {}).values():
        if not isinstance(rec, dict) or rec.get("refunded"):
            continue
        if watch_store.normalize_token(rec.get("authorToken")) != tok:
            continue
        tid = str(rec.get("targetId") or "")
        if not tid:
            continue
        price = int(rec.get("price") or 0)
        share = int(rec.get("creatorShare") or 0)
        ts = int(rec.get("ts") or rec.get("purchasedAt") or 0)
        st = by_work.setdefault(tid, {"salesCount": 0, "creatorEarned": 0, "grossSpent": 0, "lastSoldAt": 0})
        st["salesCount"] += 1
        st["creatorEarned"] += share
        st["grossSpent"] += price
        if ts > st["lastSoldAt"]:
            st["lastSoldAt"] = ts
        total_sales += 1
        total_earned += share
        total_gross += price
    return {
        "byWork": by_work,
        "totalSales": total_sales,
        "totalCreatorEarned": total_earned,
        "totalGrossSpent": total_gross,
    }


async def purchase_work(storage_dir, buyer_token, kind, target_id, price, author_token="", title="", item_meta=None):
    """
    Atomically deduct Credit from buyer, grant 70%~75% dynamic excellence incentive to creator,
    and burn remaining 25%~30% to prevent inflation. Permanent unlock on success.
    """
    tok = watch_store.normalize_token(buyer_token)
    if not tok:
        return {"ok": False, "code": 401, "error": "请先绑定并登录 Tovi Play 账号"}
    p = int(price or 0)
    if p <= 0:
        return {"ok": True, "alreadyUnlocked": True, "charged": 0, "message": "免费作品无需消耗 Credit"}
    auth_tok = watch_store.normalize_token(author_token)
    if auth_tok and auth_tok == tok:
        return {"ok": True, "alreadyUnlocked": True, "charged": 0, "message": "创作者本人作品自动解锁"}

    wid = _watch_id_for_token(storage_dir, tok)
    pkey = f"{tok}|{str(kind)}|{str(target_id)}"
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        buyer_acc, _ = _ensure_account_locked(storage_dir, state, tok, wid)
        prev_rec = state["purchases"].get(pkey)
        if isinstance(prev_rec, dict) and not prev_rec.get("refunded"):
            return {
                "ok": True,
                "alreadyUnlocked": True,
                "charged": 0,
                "balance": int(buyer_acc.get("balance") or 0),
                "message": "该作品已解锁，可永久免费再次下载",
            }
        cur_bal = int(buyer_acc.get("balance") or 0)
        if cur_bal < p:
            return {
                "ok": False,
                "code": 402,
                "insufficient": True,
                "balance": cur_bal,
                "required": p,
                "error": f"Credit 积分不足：需要 {p} Credit，当前余额 {cur_bal} Credit（可通过每日签到或参与官方活动免费领取）",
            }

        ratio = compute_creator_incentive_ratio(storage_dir, auth_tok, item_meta)
        creator_share = 0
        if auth_tok and auth_tok not in ("OFFICIAL", "COMMUNITY", "SAFETY_BOT"):
            creator_share = max(1, min(p, int(round(p * ratio))))
        burned = max(0, p - creator_share)

        # Deduct buyer
        buyer_acc["balance"] = cur_bal - p
        buyer_acc["totalSpent"] = int(buyer_acc.get("totalSpent") or 0) + p
        buyer_acc["updatedAt"] = int(time.time())

        # Credit creator incentive (70%~75%)
        creator_bal_after = None
        if creator_share > 0 and auth_tok:
            c_wid = _watch_id_for_token(storage_dir, auth_tok)
            c_acc, _ = _ensure_account_locked(storage_dir, state, auth_tok, c_wid)
            c_acc["balance"] = int(c_acc.get("balance") or 0) + creator_share
            c_acc["totalEarned"] = int(c_acc.get("totalEarned") or 0) + creator_share
            c_acc["totalCreatorEarned"] = int(c_acc.get("totalCreatorEarned") or 0) + creator_share
            c_acc["updatedAt"] = int(time.time())
            creator_bal_after = c_acc["balance"]

        now = int(time.time())
        state["purchases"][pkey] = {
            "buyer": tok,
            "kind": str(kind),
            "targetId": str(target_id),
            "title": str(title or target_id),
            "authorToken": auth_tok,
            "price": p,
            "creatorRatio": ratio,
            "creatorShare": creator_share,
            "burned": burned,
            "ts": now,
            "refunded": False,
        }
        state["stats"]["totalExchanged"] = int(state["stats"].get("totalExchanged") or 0) + p
        state["stats"]["totalCreatorRewarded"] = int(state["stats"].get("totalCreatorRewarded") or 0) + creator_share
        state["stats"]["totalBurned"] = int(state["stats"].get("totalBurned") or 0) + burned
        _save_state(storage_dir, state)

        buyer_tx = _append_ledger(storage_dir, {
            "token": tok,
            "watchId": wid,
            "delta": -p,
            "balanceAfter": buyer_acc["balance"],
            "kind": "exchange",
            "refId": f"{kind}:{target_id}",
            "title": f"兑换作品：{title or target_id}",
            "detail": f"永久解锁 ({kind}/{target_id})，消耗 {p} Credit",
            "operator": "user",
        })
        if creator_share > 0 and auth_tok:
            _append_ledger(storage_dir, {
                "token": auth_tok,
                "watchId": "",
                "delta": creator_share,
                "balanceAfter": creator_bal_after,
                "kind": "creator_incentive",
                "refId": f"{kind}:{target_id}",
                "title": f"创作者激励：{title or target_id}",
                "detail": f"作品被兑换 {p} Credit，按社区优秀度 {int(round(ratio * 100))}% 获得 +{creator_share} Credit（生态回收 {burned} Credit）",
                "operator": "system",
            })

        return {
            "ok": True,
            "alreadyUnlocked": False,
            "charged": p,
            "spent": p,
            "balance": buyer_acc["balance"],
            "creatorShare": creator_share,
            "creatorIncentive": creator_share,
            "creatorRatioPct": int(round(ratio * 100)),
            "burned": burned,
            "txId": buyer_tx["txId"],
            "message": f"兑换成功！已扣除 {p} Credit，该作品现已永久解锁",
        }


async def charge_ai_usage(storage_dir, token, cost_credits, ref_id="", detail="", pricing_meta=None):
    """
    Atomically deduct Credit for Tovi AI overage turns (after 40 free daily turns)
    and 100% recycle deducted Credits into backend secondary circulation pool (totalBurned + totalAiRecycled)
    to prevent community Credit inflation.
    """
    tok = watch_store.normalize_token(token)
    if not tok:
        return {"ok": False, "code": 401, "error": "请先绑定并登录 Tovi Play 账号"}
    cost = max(0, int(cost_credits or 0))
    if cost <= 0:
        return {"ok": True, "charged": 0}
    wid = _watch_id_for_token(storage_dir, tok)
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        acc, _ = _ensure_account_locked(storage_dir, state, tok, wid)
        cur_bal = int(acc.get("balance") or 0)
        if cur_bal < cost:
            return {
                "ok": False,
                "code": 402,
                "insufficient": True,
                "balance": cur_bal,
                "required": cost,
                "error": f"Credit 积分不足：本次需要 {cost} Credit，当前余额 {cur_bal} Credit",
            }
        acc["balance"] = cur_bal - cost
        acc["totalSpent"] = int(acc.get("totalSpent") or 0) + cost
        acc["updatedAt"] = int(time.time())
        state["stats"]["totalBurned"] = int(state["stats"].get("totalBurned") or 0) + cost
        state["stats"]["totalAiRecycled"] = int(state["stats"].get("totalAiRecycled") or 0) + cost
        _save_state(storage_dir, state)
        tx = _append_ledger(storage_dir, {
            "token": tok,
            "watchId": wid,
            "delta": -cost,
            "balanceAfter": acc["balance"],
            "kind": "ai_usage",
            "refId": str(ref_id or "tovi_ai"),
            "title": "Tovi AI 智能助手按量抵扣",
            "detail": str(detail or f"Tovi AI 超额按量抵扣 {cost} Credit"),
            "operator": "system",
            "meta": pricing_meta if isinstance(pricing_meta, dict) else {},
        })
        return {
            "ok": True,
            "charged": cost,
            "balance": acc["balance"],
            "recycled": cost,
            "txId": tx["txId"],
        }


def _normalize_ledger_row(row):
    if not isinstance(row, dict):
        return row
    if "type" not in row:
        row["type"] = str(row.get("kind") or "other")
    if "reason" not in row:
        row["reason"] = str(row.get("detail") or row.get("title") or "")
    return row


def get_ledger_for_token(storage_dir, token, limit=40):
    tok = watch_store.normalize_token(token)
    p = _ledger_path(storage_dir)
    if not tok or not os.path.exists(p):
        return []
    out = []
    try:
        with open(p, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    row = json.loads(line)
                    if row.get("token") == tok:
                        out.append(_normalize_ledger_row(row))
                except Exception:
                    continue
    except Exception:
        return []
    out.reverse()
    return out[:max(1, min(200, int(limit or 40)))]


def get_ledger_page_for_token(storage_dir, token, page=1, page_size=10):
    """Server-side paginated ledger for watch & web (10 items/page safe for watch RAM)."""
    tok = watch_store.normalize_token(token)
    pg = max(1, int(page or 1))
    ps = max(1, min(100, int(page_size or 10)))
    p = _ledger_path(storage_dir)
    if not tok or not os.path.exists(p):
        return {"entries": [], "page": 1, "pageSize": ps, "total": 0, "totalPages": 1}
    all_rows = []
    try:
        with open(p, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    row = json.loads(line)
                    if row.get("token") == tok:
                        all_rows.append(_normalize_ledger_row(row))
                except Exception:
                    continue
    except Exception:
        return {"entries": [], "page": 1, "pageSize": ps, "total": 0, "totalPages": 1}
    all_rows.reverse()
    total = len(all_rows)
    total_pages = max(1, (total + ps - 1) // ps)
    if pg > total_pages:
        pg = total_pages
    start = (pg - 1) * ps
    return {
        "entries": all_rows[start:start + ps],
        "page": pg,
        "pageSize": ps,
        "total": total,
        "totalPages": total_pages,
    }


def get_recent_ledger_all(storage_dir, limit=80):
    p = _ledger_path(storage_dir)
    if not os.path.exists(p):
        return []
    out = []
    try:
        with open(p, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    out.append(json.loads(line))
                except Exception:
                    continue
    except Exception:
        return []
    out.reverse()
    return out[:max(1, min(200, int(limit or 80)))]


# =============================================================================
# Reserved Official Event System (Direct Claim, Redeem Code & Real Task Events)
# =============================================================================
def _count_user_checkin_days(storage_dir, state, tok):
    acc = (state.get("accounts") or {}).get(tok) or {}
    c_acc = int(acc.get("checkinCount") or 0)
    dates = set()
    if acc.get("lastCheckinDate"):
        dates.add(str(acc.get("lastCheckinDate")))
    lp = _ledger_path(storage_dir)
    if os.path.exists(lp):
        try:
            with open(lp, "r", encoding="utf-8") as fp:
                for line in fp:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        rec = json.loads(line)
                    except Exception:
                        continue
                    if watch_store.normalize_token(rec.get("token")) == tok and rec.get("kind") == "checkin":
                        ref = str(rec.get("refId") or "")
                        if ref.startswith("checkin_"):
                            ref = ref[len("checkin_"):]
                        dates.add(ref or str(rec.get("ts") or ""))
        except Exception:
            pass
    return max(c_acc, len(dates))


def _count_user_published_works(storage_dir, tok):
    cnt = 0
    try:
        for it in watch_store.load_community_items(storage_dir):
            if watch_store.normalize_token(it.get("ownerToken")) == tok and it.get("visibility", "public") == "public":
                cnt += 1
    except Exception:
        pass
    try:
        diy_p = os.path.join(storage_dir, "diy_index.json")
        if os.path.exists(diy_p):
            with open(diy_p, "r", encoding="utf-8") as fp:
                dd = json.load(fp)
            items = dd.get("items") if isinstance(dd, dict) else (dd if isinstance(dd, list) else [])
            for it in items or []:
                if isinstance(it, dict) and watch_store.normalize_token(it.get("ownerToken")) == tok and it.get("visibility", "public") == "public":
                    cnt += 1
    except Exception:
        pass
    try:
        import rpk_engine as _re
        rs = _re.load_rpk_state(storage_dir) or {}
        for app in (rs.get("apps") or {}).values():
            if isinstance(app, dict) and watch_store.normalize_token(app.get("ownerToken")) == tok and app.get("status", "published") == "published":
                cnt += 1
    except Exception:
        pass
    return cnt


def _evaluate_event_task(storage_dir, state, tok, ev):
    """Real server-side task progress evaluator. Returns {hasTask, taskType, taskLabel, taskCurrent, taskTarget, taskDone, taskHint}."""
    ttype = str(ev.get("taskType") or "").strip()
    if not ttype:
        return {
            "hasTask": False,
            "taskType": "",
            "taskLabel": "",
            "taskCurrent": 0,
            "taskTarget": 0,
            "taskDone": True,
            "taskHint": "",
        }
    target = max(1, int(ev.get("taskTarget") or 1))
    label = str(ev.get("taskLabel") or "").strip()
    if not tok:
        return {
            "hasTask": True,
            "taskType": ttype,
            "taskLabel": label or "登录后查看任务进度",
            "taskCurrent": 0,
            "taskTarget": target,
            "taskDone": False,
            "taskHint": "请先绑定并登录手表账号后完成任务",
        }

    cur = 0
    hint = ""
    if ttype == "profile_complete":
        w = (watch_store.load_watches_map(storage_dir) or {}).get(tok) or {}
        prof = w.get("profile") if isinstance(w.get("profile"), dict) else {}
        has_nick = bool(str(prof.get("nickname") or "").strip())
        has_bio = len(str(prof.get("bio") or "").strip()) >= 4
        cur = (1 if has_nick else 0) + (1 if has_bio else 0)
        target = 2
        label = label or "设置自定义昵称并填写个人简介"
        missing = []
        if not has_nick:
            missing.append("设置自定义昵称")
        if not has_bio:
            missing.append("填写至少 4 字个人简介")
        hint = "请前往「个人中心」" + "并".join(missing) if missing else "任务已达成"
    elif ttype == "community_interact":
        liked_ids = set()
        try:
            for iid, st in (watch_store.get_all_stats(storage_dir) or {}).items():
                if isinstance(st, dict) and tok in (st.get("likedBy") or []):
                    liked_ids.add(f"like:{iid}")
        except Exception:
            pass
        w = (watch_store.load_watches_map(storage_dir) or {}).get(tok) or {}
        fav_ids = set(f"fav:{x}" for x in (w.get("favorites") or []) if x)
        cur = len(liked_ids) + len(fav_ids)
        label = label or f"累计点赞或收藏作品满 {target} 次"
        hint = f"请在大厅为喜欢的作品点赞或收藏（还差 {max(0, target - cur)} 次）" if cur < target else "任务已达成"
    elif ttype == "post_comments":
        try:
            cmap = watch_store.get_comments_map(storage_dir) or {}
            for arr in cmap.values():
                for c in (arr or []):
                    if isinstance(c, dict) and watch_store.normalize_token(c.get("token")) == tok:
                        cur += 1
        except Exception:
            pass
        label = label or f"发表真实作品评论满 {target} 条"
        hint = f"请在任意作品详情页发表真实评价或建议（还差 {max(0, target - cur)} 条）" if cur < target else "任务已达成"
    elif ttype == "checkin_days":
        cur = _count_user_checkin_days(storage_dir, state, tok)
        label = label or f"累计每日签到满 {target} 天"
        hint = f"请坚持每日在积分中心签到（还差 {max(0, target - cur)} 天）" if cur < target else "任务已达成"
    elif ttype == "publish_work":
        cur = _count_user_published_works(storage_dir, tok)
        label = label or f"公开发布原创主题或 RPK 作品满 {target} 款"
        hint = f"请在官网或手表端公开发布 1 款原创主题/DIY/RPK 作品（当前 {cur}/{target}）" if cur < target else "任务已达成"
    else:
        cur = target
        hint = "任务已达成"

    done = cur >= target
    return {
        "hasTask": True,
        "taskType": ttype,
        "taskLabel": label,
        "taskCurrent": min(cur, target),
        "taskTarget": target,
        "taskDone": done,
        "taskHint": hint,
    }


def list_public_events(storage_dir, token=""):
    tok = watch_store.normalize_token(token)
    wid = _watch_id_for_token(storage_dir, tok) if tok else ""
    state = _load_state(storage_dir)
    now = int(time.time())
    out = []
    for ev in state.get("events", {}).values():
        if not ev.get("active"):
            continue
        exp = int(ev.get("expiresAt") or 0)
        if exp and exp < now:
            continue
        claimed = bool(tok and ev.get("claimedBy", {}).get(tok)) or bool(wid and ev.get("claimedWatches", {}).get(wid))
        max_c = int(ev.get("maxClaims") or 0)
        cur_c = int(ev.get("claimedCount") or 0)
        tinfo = _evaluate_event_task(storage_dir, state, tok, ev)
        eid = str(ev.get("eventId") or ev.get("id") or "")
        exp_txt = time.strftime("%Y-%m-%d %H:%M", time.localtime(exp)) if exp else "长期有效"
        out.append({
            "id": eid,
            "eventId": eid,
            "title": ev.get("title", ""),
            "desc": ev.get("desc", ""),
            "reward": int(ev.get("reward") or 0),
            "requiresCode": bool(ev.get("code")),
            "claimed": claimed,
            "exhausted": bool(max_c > 0 and cur_c >= max_c),
            "claimedCount": cur_c,
            "maxClaims": max_c,
            "expiresAt": exp,
            "expiresAtText": exp_txt,
            "createdAt": int(ev.get("createdAt") or 0),
            **tinfo,
        })
    # Show direct holiday events first, then task events by reward ascending
    out.sort(key=lambda x: (1 if x.get("hasTask") else 0, x.get("reward", 0) if x.get("hasTask") else -x.get("createdAt", 0)))
    return out


async def claim_event(storage_dir, token, event_id="", code=""):
    tok = watch_store.normalize_token(token)
    if not tok:
        return {"ok": False, "error": "请先登录账号"}
    wid = _watch_id_for_token(storage_dir, tok)
    eid = str(event_id or "").strip()
    c_in = str(code or "").strip().upper()
    now = int(time.time())

    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        events = state.get("events", {})
        target_ev = None
        if eid and eid in events:
            target_ev = events[eid]
        elif c_in:
            for ev in events.values():
                if ev.get("active") and str(ev.get("code") or "").strip().upper() == c_in:
                    target_ev = ev
                    break
        if not target_ev:
            return {"ok": False, "error": "活动不存在或活动口令无效"}
        if not target_ev.get("active"):
            return {"ok": False, "error": "该官方活动已结束或暂未开启"}
        exp = int(target_ev.get("expiresAt") or 0)
        if exp and exp < now:
            return {"ok": False, "error": "该官方活动已过期"}
        if target_ev.get("code") and str(target_ev.get("code")).strip().upper() != c_in:
            return {"ok": False, "error": "活动兑换口令不正确"}

        claimed_by = target_ev.setdefault("claimedBy", {})
        claimed_watches = target_ev.setdefault("claimedWatches", {})
        if claimed_by.get(tok) or (wid and claimed_watches.get(wid)):
            return {"ok": False, "error": "您或当前设备已领取过该活动奖励"}
        max_c = int(target_ev.get("maxClaims") or 0)
        cur_c = int(target_ev.get("claimedCount") or 0)
        if max_c > 0 and cur_c >= max_c:
            return {"ok": False, "error": "该活动名额已领完"}

        # Strict server-side real task verification!
        tinfo = _evaluate_event_task(storage_dir, state, tok, target_ev)
        if tinfo["hasTask"] and not tinfo["taskDone"]:
            return {
                "ok": False,
                "taskIncomplete": True,
                "taskCurrent": tinfo["taskCurrent"],
                "taskTarget": tinfo["taskTarget"],
                "error": f"任务尚未达成（当前进度 {tinfo['taskCurrent']}/{tinfo['taskTarget']}）：{tinfo['taskHint']}",
            }

        reward = max(1, int(target_ev.get("reward") or 0))
        acc, _ = _ensure_account_locked(storage_dir, state, tok, wid)
        acc["balance"] = int(acc.get("balance") or 0) + reward
        acc["totalEarned"] = int(acc.get("totalEarned") or 0) + reward
        acc["updatedAt"] = now
        claimed_by[tok] = now
        if wid:
            claimed_watches[wid] = tok
        target_ev["claimedCount"] = cur_c + 1
        state["stats"]["totalIssued"] = int(state["stats"].get("totalIssued") or 0) + reward
        state["stats"]["totalEventIssued"] = int(state["stats"].get("totalEventIssued") or 0) + reward
        _save_state(storage_dir, state)
        tx = _append_ledger(storage_dir, {
            "token": tok,
            "watchId": wid,
            "delta": reward,
            "balanceAfter": acc["balance"],
            "kind": "event",
            "refId": target_ev["id"],
            "title": f"官方活动奖励：{target_ev.get('title') or target_ev['id']}",
            "detail": f"完成官方活动领取 +{reward} Credit",
            "operator": "event",
        })
        return {
            "ok": True,
            "reward": reward,
            "balance": acc["balance"],
            "eventTitle": target_ev.get("title", ""),
            "txId": tx["txId"],
            "message": f"领取成功！获得活动奖励 +{reward} Credit",
        }


# =============================================================================
# Top-Level Governance (Super Admin / Studio / Top-Level Console CLI ONLY)
# =============================================================================
async def admin_adjust_credits(storage_dir, target_token, delta, reason, operator="super_admin"):
    tok = watch_store.normalize_token(target_token)
    if not tok:
        return {"ok": False, "error": "无效的目标用户识别令牌"}
    try:
        d = int(delta)
    except Exception:
        return {"ok": False, "error": "变动额度必须为整数"}
    if d == 0:
        return {"ok": False, "error": "变动额度不能为 0"}

    wid = _watch_id_for_token(storage_dir, tok)
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        acc, _ = _ensure_account_locked(storage_dir, state, tok, wid)
        cur = int(acc.get("balance") or 0)
        nxt = max(0, cur + d)
        actual_delta = nxt - cur
        acc["balance"] = nxt
        if actual_delta > 0:
            acc["totalEarned"] = int(acc.get("totalEarned") or 0) + actual_delta
            state["stats"]["totalIssued"] = int(state["stats"].get("totalIssued") or 0) + actual_delta
        else:
            state["stats"]["totalBurned"] = int(state["stats"].get("totalBurned") or 0) + abs(actual_delta)
        acc["updatedAt"] = int(time.time())
        _save_state(storage_dir, state)
        tx = _append_ledger(storage_dir, {
            "token": tok,
            "watchId": wid,
            "delta": actual_delta,
            "balanceAfter": nxt,
            "kind": "official_grant" if actual_delta > 0 else "official_deduct",
            "refId": "governance",
            "title": "官方积分发放" if actual_delta > 0 else "官方积分核减",
            "detail": str(reason or "平台运营治理调整"),
            "operator": str(operator or "super_admin"),
        })
        return {"ok": True, "token": tok, "delta": actual_delta, "balance": nxt, "txId": tx["txId"]}


async def admin_create_event(storage_dir, title, reward, desc="", code="", max_claims=0, expires_days=30, operator="super_admin", task_type="", task_target=0, task_label=""):
    t = str(title or "").strip()
    if not t:
        return {"ok": False, "error": "请填写活动名称"}
    try:
        r = int(reward)
    except Exception:
        return {"ok": False, "error": "活动奖励必须为正整数"}
    if r <= 0 or r > 2000:
        return {"ok": False, "error": "单次活动奖励需在 1 ~ 2000 Credit 之间"}
    now = int(time.time())
    eid = "EVT_" + time.strftime("%Y%m%d") + "_" + secrets.token_hex(3).upper()
    exp = now + int(expires_days) * 86400 if int(expires_days or 0) > 0 else 0
    ev = {
        "id": eid,
        "eventId": eid,
        "title": t[:60],
        "desc": str(desc or "")[:200],
        "code": str(code or "").strip().upper()[:32],
        "reward": r,
        "maxClaims": max(0, int(max_claims or 0)),
        "claimedCount": 0,
        "active": True,
        "expiresAt": exp,
        "taskType": str(task_type or "").strip(),
        "taskTarget": max(0, int(task_target or 0)),
        "taskLabel": str(task_label or "").strip()[:80],
        "createdBy": str(operator or "super_admin"),
        "createdAt": now,
        "claimedBy": {},
        "claimedWatches": {},
    }
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        state["events"][eid] = ev
        _save_state(storage_dir, state)
    return {"ok": True, "event": ev}


async def admin_toggle_event(storage_dir, event_id, active):
    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        ev = state["events"].get(str(event_id or "").strip())
        if not ev:
            return {"ok": False, "error": "活动不存在"}
        ev["active"] = bool(active)
        _save_state(storage_dir, state)
        return {"ok": True, "event": ev}


async def admin_refund_work(storage_dir, kind, target_id, reason="", operator="super_admin"):
    """
    Refund 100% of non-refunded purchases of a taken-down / violating work:
    - Every buyer gets full `price` refunded + Messages Center `credit_refund` notice.
    - Violating author's Credit assets are deducted up to `creatorShare`; if insufficient,
      platform covers the full remaining shortfall AND records `refundDebt` on the author
      (auto-offsetting future free rewards to prevent inflation exploits) + notifies author.
    """
    k = str(kind or "").strip()
    tid = str(target_id or "").strip()
    if not k or not tid:
        return {"ok": False, "error": "缺少作品类型或 ID"}
    refunded_buyers = 0
    total_refund = 0
    total_clawback = 0
    total_platform_subsidy = 0
    buyer_notices = []
    author_totals = {}  # author_tok -> {ded, shortfall, balance, debt, title, count}
    rsn_clean = str(reason or "作品因违规下架，系统已自动原路全额退回兑换积分")[:160]

    async with _CREDIT_LOCK:
        state = _load_state(storage_dir)
        for pkey, prec in state.get("purchases", {}).items():
            if prec.get("kind") != k or prec.get("targetId") != tid or prec.get("refunded"):
                continue
            buyer = watch_store.normalize_token(prec.get("buyer"))
            price = int(prec.get("price") or 0)
            c_share = int(prec.get("creatorShare") or 0)
            platform_cut = max(0, price - c_share)
            author = watch_store.normalize_token(prec.get("authorToken"))
            work_title = str(prec.get("title") or tid)
            if buyer and price > 0:
                b_acc, _ = _ensure_account_locked(storage_dir, state, buyer)
                b_acc["balance"] = int(b_acc.get("balance") or 0) + price
                b_acc["updatedAt"] = int(time.time())
                _append_ledger(storage_dir, {
                    "token": buyer,
                    "watchId": "",
                    "delta": price,
                    "balanceAfter": b_acc["balance"],
                    "kind": "refund",
                    "refId": f"{k}:{tid}",
                    "title": f"违规下架全额退分：{work_title}",
                    "detail": rsn_clean,
                    "operator": str(operator or "super_admin"),
                })
                refunded_buyers += 1
                total_refund += price
                buyer_notices.append((buyer, price, b_acc["balance"], work_title))
            if platform_cut > 0:
                state["stats"]["totalBurned"] = max(0, int(state["stats"].get("totalBurned") or 0) - platform_cut)
            if author and c_share > 0:
                a_acc, _ = _ensure_account_locked(storage_dir, state, author)
                cur_a = int(a_acc.get("balance") or 0)
                ded = min(cur_a, c_share)
                shortfall = max(0, c_share - ded)
                a_acc["balance"] = cur_a - ded
                if shortfall > 0:
                    a_acc["refundDebt"] = int(a_acc.get("refundDebt") or 0) + shortfall
                    total_platform_subsidy += shortfall
                a_acc["updatedAt"] = int(time.time())
                if ded > 0 or shortfall > 0:
                    _append_ledger(storage_dir, {
                        "token": author,
                        "watchId": "",
                        "delta": -ded,
                        "balanceAfter": a_acc["balance"],
                        "kind": "clawback",
                        "refId": f"{k}:{tid}",
                        "title": f"违规作品激励追回：{work_title}",
                        "detail": (
                            f"{rsn_clean}（已从资产扣除 {ded} Credit"
                            + (f"，余额不足部分 {shortfall} Credit 由平台垫付全额退还并记入待抵扣欠额" if shortfall > 0 else "")
                            + "）"
                        ),
                        "operator": str(operator or "super_admin"),
                    })
                total_clawback += ded
                at = author_totals.setdefault(author, {"ded": 0, "shortfall": 0, "balance": a_acc["balance"], "debt": int(a_acc.get("refundDebt") or 0), "title": work_title, "count": 0})
                at["ded"] += ded
                at["shortfall"] += shortfall
                at["balance"] = a_acc["balance"]
                at["debt"] = int(a_acc.get("refundDebt") or 0)
                at["count"] += 1
            prec["refunded"] = True
            prec["refundedAt"] = int(time.time())
        state["stats"]["totalRefunded"] = int(state["stats"].get("totalRefunded") or 0) + total_refund
        if total_platform_subsidy > 0:
            state["stats"]["totalPlatformRefundSubsidy"] = int(state["stats"].get("totalPlatformRefundSubsidy") or 0) + total_platform_subsidy
            state["stats"]["totalIssued"] = int(state["stats"].get("totalIssued") or 0) + total_platform_subsidy
        _save_state(storage_dir, state)

    # Notify every refunded buyer in Messages Center
    for b_tok, b_price, b_bal, w_title in buyer_notices:
        try:
            watch_store.push_notification(
                storage_dir, b_tok, "credit_refund", "OFFICIAL", "Tovi Play 官方",
                item_id=tid, item_name=w_title,
                title="违规作品全额退还 Credit 通知",
                snippet=f"您曾兑换的作品「{w_title}」因违规下架，系统已自动全额退还 +{b_price} Credit（当前余额 {b_bal}）。",
                body=f"您好，您此前兑换的作品「{w_title}」（ID: {tid}）因违反平台规范已被下架。\n\n系统已自动启动权益保障退款程序，将您支付的 {b_price} Credit 全额原路退还至您的积分账户（当前余额：{b_bal} Credit）。\n说明：{rsn_clean}",
            )
        except Exception:
            pass

    # Notify violating author of asset deduction / platform coverage
    for a_tok, info in author_totals.items():
        try:
            sub_txt = (
                f"因您的积分余额不足以全额覆盖本次退款，差额 {info['shortfall']} Credit 已由平台先行垫付保障买方全额退款，并记入您的待抵扣欠额（当前累计欠额 {info['debt']} Credit，后续签到获取积分时将按 50% 自动抵扣以防通胀）。"
                if info["shortfall"] > 0
                else "相关激励积分已全部从您的积分资产中足额追回。"
            )
            watch_store.push_notification(
                storage_dir, a_tok, "credit_adjust", "OFFICIAL", "Tovi Play 官方",
                item_id=tid, item_name=info["title"],
                title="违规作品下架 · Credit 积分追回通知",
                snippet=f"作品「{info['title']}」下架触发自动退款（共 {info['count']} 笔）：已扣除 -{info['ded']} Credit" + (f"，平台垫付 {info['shortfall']} Credit" if info["shortfall"] > 0 else "") + f"（余额 {info['balance']}）。",
                body=f"您好，您的作品「{info['title']}」（ID: {tid}）因违规下架，系统已自动向 {info['count']} 位已兑换用户全额退还 Credit。\n\n【积分资产扣除明细】\n• 本次从您的总积分资产中扣除：{info['ded']} Credit\n• 扣除后当前余额：{info['balance']} Credit\n• 说明：{sub_txt}\n• 下架原因：{rsn_clean}",
            )
        except Exception:
            pass

    return {
        "ok": True,
        "refundedBuyers": refunded_buyers,
        "totalRefunded": total_refund,
        "totalClawback": total_clawback,
        "clawedBackCreator": total_clawback,
        "platformSubsidy": total_platform_subsidy,
        "message": (
            f"已完成违规作品全额退还：退还 {refunded_buyers} 位用户共 {total_refund} Credit，"
            f"从作者资产扣除 {total_clawback} Credit"
            + (f"（余额不足部分 {total_platform_subsidy} Credit 由平台承担全额垫付并记入作者欠额防通胀）" if total_platform_subsidy > 0 else "")
        ),
    }


def admin_get_overview(storage_dir):
    state = _load_state(storage_dir)
    accs = state.get("accounts", {})
    st = state.get("stats", {})
    total_circulating = sum(int(a.get("balance") or 0) for a in accs.values() if isinstance(a, dict))
    top_holders = sorted(
        [(tok, int(a.get("balance") or 0), int(a.get("totalCreatorEarned") or 0)) for tok, a in accs.items() if isinstance(a, dict)],
        key=lambda x: -x[1],
    )[:20]
    events = []
    for raw_ev in sorted(state.get("events", {}).values(), key=lambda x: -int(x.get("createdAt") or 0)):
        if not isinstance(raw_ev, dict):
            continue
        ev_c = dict(raw_ev)
        ev_id = str(ev_c.get("eventId") or ev_c.get("id") or "")
        ev_c["id"] = ev_id
        ev_c["eventId"] = ev_id
        events.append(ev_c)
    # Reconcile historical checkin / event totals from the immutable ledger so early records never show 0
    ledger_checkin_sum = 0
    ledger_event_sum = 0
    lp = _ledger_path(storage_dir)
    if os.path.exists(lp):
        try:
            with open(lp, "r", encoding="utf-8") as f:
                for line in f:
                    s = line.strip()
                    if not s:
                        continue
                    try:
                        row = json.loads(s)
                    except Exception:
                        continue
                    k = str(row.get("kind") or row.get("type") or "").lower()
                    d_val = int(row.get("delta") or 0)
                    if d_val > 0:
                        if k == "checkin":
                            ledger_checkin_sum += d_val
                        elif k in ("event", "event_claim"):
                            ledger_event_sum += d_val
        except Exception:
            pass
    checkin_issued = max(int(st.get("totalCheckinIssued") or 0), ledger_checkin_sum)
    event_issued = max(int(st.get("totalEventIssued") or 0), ledger_event_sum)
    return {
        "ok": True,
        "accountCount": len(accs),
        "totalAccounts": len(accs),
        "purchaseCount": len(state.get("purchases", {})),
        "totalPurchases": len(state.get("purchases", {})),
        "totalCirculating": total_circulating,
        "totalIssued": int(st.get("totalIssued") or 0),
        "totalBurned": int(st.get("totalBurned") or 0),
        "totalAiRecycled": int(st.get("totalAiRecycled") or 0),
        "totalCheckinIssued": checkin_issued,
        "totalEventIssued": event_issued,
        "totalCreatorIncentive": int(st.get("totalCreatorRewarded") or 0),
        "stats": st,
        "events": events,
        "topHolders": [{"token": t, "balance": b, "creatorEarned": ce} for t, b, ce in top_holders],
        "recentLedger": get_recent_ledger_all(storage_dir, 60),
    }


def get_inflation_metrics(storage_dir):
    """Compute real quantitative Credit economy metrics for AI inflation risk audit."""
    state = _load_state(storage_dir)
    accs = state.get("accounts", {}) or {}
    st = state.get("stats", {}) or {}
    now = int(time.time())
    balances = sorted([int(a.get("balance") or 0) for a in accs.values() if isinstance(a, dict)], reverse=True)
    total_accounts = len(balances)
    total_circ = sum(balances)
    total_issued = int(st.get("totalIssued") or total_circ)
    total_retained = int(st.get("totalBurned") or 0)
    total_purchases = len([p for p in (state.get("purchases") or {}).values() if isinstance(p, dict) and not p.get("refunded")])
    total_spent = sum(int(a.get("totalSpent") or 0) for a in accs.values() if isinstance(a, dict))
    per_capita = round(total_circ / max(1, total_accounts), 1)
    max_balance = balances[0] if balances else 0
    top1_share = round((balances[0] * 100.0 / total_circ), 1) if (balances and total_circ > 0) else 0.0
    top5_share = round((sum(balances[:5]) * 100.0 / total_circ), 1) if (balances and total_circ > 0) else 0.0
    velocity_pct = round((total_spent * 100.0 / max(1, total_issued)), 1)

    issued_24h = 0
    issued_7d = 0
    admin_grant_24h = 0
    event_24h = 0
    checkin_24h = 0
    spent_24h = 0
    lp = _ledger_path(storage_dir)
    if os.path.exists(lp):
        try:
            with open(lp, "r", encoding="utf-8") as fp:
                for line in fp:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        rec = json.loads(line)
                    except Exception:
                        continue
                    ts = int(rec.get("ts") or 0)
                    d = int(rec.get("delta") or 0)
                    k = str(rec.get("kind") or rec.get("type") or "")
                    age = now - ts
                    if age <= 7 * 86400 and d > 0 and k != "creator_incentive":
                        issued_7d += d
                    if age <= 86400:
                        if d > 0 and k != "creator_incentive":
                            issued_24h += d
                            if k in ("official_grant", "admin_grant", "admin_adjust"):
                                admin_grant_24h += d
                            elif k == "event":
                                event_24h += d
                            elif k == "checkin":
                                checkin_24h += d
                        elif d < 0 and k in ("purchase", "exchange", "ai_usage"):
                            spent_24h += abs(d)
        except Exception:
            pass

    active_events = []
    for ev in (state.get("events") or {}).values():
        if not isinstance(ev, dict) or not ev.get("active"):
            continue
        exp = int(ev.get("expiresAt") or 0)
        if exp and exp < now:
            continue
        active_events.append({
            "title": ev.get("title", ""),
            "reward": int(ev.get("reward") or 0),
            "hasTask": bool(ev.get("taskType")),
            "maxClaims": int(ev.get("maxClaims") or 0),
            "claimedCount": int(ev.get("claimedCount") or 0),
        })

    # Count paid works across community/diy/rpk
    paid_prices = []
    try:
        for it in watch_store.load_community_items(storage_dir):
            p = int(it.get("creditPrice") or 0)
            if p > 0:
                paid_prices.append(p)
    except Exception:
        pass
    try:
        diy_p = os.path.join(storage_dir, "diy_index.json")
        if os.path.exists(diy_p):
            with open(diy_p, "r", encoding="utf-8") as fp:
                dd = json.load(fp)
            for it in (dd.get("items") or []):
                p = int((it or {}).get("creditPrice") or 0)
                if p > 0:
                    paid_prices.append(p)
    except Exception:
        pass
    try:
        import rpk_engine as _re
        for app in ((_re.load_rpk_state(storage_dir) or {}).get("apps") or {}).values():
            p = int((app or {}).get("creditPrice") or 0)
            if p > 0 and app.get("status", "published") == "published":
                paid_prices.append(p)
    except Exception:
        pass

    wmap = watch_store.load_watches_map(storage_dir) or {}
    return {
        "totalRegisteredUsers": len(wmap),
        "totalAccounts": total_accounts,
        "totalIssued": total_issued,
        "totalCirculating": total_circ,
        "totalRetained": total_retained,
        "totalSpent": total_spent,
        "totalPurchases": total_purchases,
        "perCapitaBalance": per_capita,
        "maxSingleBalance": max_balance,
        "top1SharePct": top1_share,
        "top5SharePct": top5_share,
        "velocityRatioPct": velocity_pct,
        "issued24h": issued_24h,
        "issued7d": issued_7d,
        "adminGrant24h": admin_grant_24h,
        "eventIssued24h": event_24h,
        "checkinIssued24h": checkin_24h,
        "spent24h": spent_24h,
        "activeEventsCount": len(active_events),
        "activeEventsTotalRewardPerUser": sum(e["reward"] for e in active_events),
        "activeDirectEventsRewardPerUser": sum(e["reward"] for e in active_events if not e["hasTask"]),
        "activeEvents": active_events[:12],
        "paidWorksCount": len(paid_prices),
        "avgPaidPrice": round(sum(paid_prices) / len(paid_prices), 1) if paid_prices else 0.0,
        "platformRefundSubsidyTotal": int(st.get("totalPlatformRefundSubsidy") or 0),
        "outstandingAuthorDebt": sum(int(a.get("refundDebt") or 0) for a in accs.values() if isinstance(a, dict)),
    }
