#!/usr/bin/env python3
"""
Tovi Play · Private Messages (私信) & 5-Member Collaboration Groups (协作组) HTTP Routes

All endpoints enforce strict Watch/Web token auth, AES-256-GCM at-rest encryption,
pre-delivery dictionary + AI safety gates, 1+1 non-mutual anti-harassment,
30 msg/min rate limits, 2-minute recall, quote/reply, @mentions, multi-select
forward, certified developer (Tier 1/2/3) 5-member groups, strict-audited group
exclusive RPKs, and zero-snooping admin intelligence metadata.
"""
import difflib
import hashlib
import io
import json
import os
import re
import secrets
import time

from aiohttp import web
from PIL import Image

import beta_channel
import pm_store
import rpk_engine
import safety_engine
import vision_safety
import watch_store

ALLOWED_GROUP_TIERS = (1, 2, 3)


def register_pm_routes(app, ctx):
    sd = ctx["storage_dir"]
    check_auth = ctx["check_actor_auth"]
    public_base = ctx["public_base"]
    resolve_author = ctx["resolve_author_meta"]
    catalog_pool_fn = ctx["public_catalog_pool"]
    diy_pool_fn = ctx["public_diy_pool"]
    check_admin = ctx["check_admin_auth"]
    record_admin_audit = ctx["record_admin_audit"]

    def _pub_user(raw_tok: str) -> dict:
        t = watch_store.normalize_token(raw_tok)
        if not t:
            return {"token": "", "nickname": "Tovi 用户", "avatarUrl": "", "badge": None}
        pub_id = watch_store.public_id_for_token(sd, t)
        wmap = watch_store.load_watches_map(sd)
        w = wmap.get(t)
        prof = watch_store._public_profile_view(w) if w else {}
        av = str(prof.get("avatarUrl") or "")
        if av.startswith("/"):
            av = f"{public_base}{av}"
        return {
            "token": pub_id,
            "nickname": str(prof.get("nickname") or "Tovi 用户"),
            "avatarUrl": av,
            "watchAvatarUrl": f"{public_base}/api/v1/avatar/{pub_id}.png",
            "badge": watch_store.get_badge_info(sd, t),
            "level": watch_store.compute_level_info(int((w or {}).get("xp") or 0)),
        }

    def _resolve_target(ref: str) -> str:
        raw = str(ref or "").strip()
        if not raw:
            return ""
        up = raw.upper()
        if up in ("OFFICIAL", "SAFETY_BOT") or up.startswith("ADM_"):
            return up
        return watch_store.resolve_author_ref(sd, raw)

    def _hydrate_msg(m: dict, viewer_tok: str, owner_tok: str = "", thread_kind: str = "dm") -> dict:
        u = _pub_user(m["senderTok"])
        is_mine = (m["senderTok"] == viewer_tok)
        now = int(time.time())
        can_recall = (not m["recalled"]) and (
            (is_mine and (now - int(m["createdAt"] or 0)) <= pm_store.RECALL_WINDOW_SEC)
            or (thread_kind == "group" and owner_tok == viewer_tok)
        )
        mention_users = [_pub_user(mt) for mt in (m.get("mentions") or [])]
        return {
            "seq": m["seq"],
            "threadId": m["threadId"],
            "sender": u,
            "isMine": is_mine,
            "msgType": m["msgType"],
            "text": m["text"],
            "card": m["card"],
            "quoteSeq": m["quoteSeq"],
            "quote": m["quote"],
            "mentions": [{"token": x["token"], "nickname": x["nickname"]} for x in mention_users],
            "mentionsMe": viewer_tok in (m.get("mentions") or []),
            "recalled": bool(m["recalled"]),
            "canRecall": bool(can_recall),
            "createdAt": m["createdAt"],
            "createdAtText": m["createdAtText"],
        }

    def _can_create_group(tok: str) -> tuple[bool, dict | None]:
        b = watch_store.get_badge_info(sd, tok)
        ok = bool(b and int(b.get("tier") or 99) in ALLOWED_GROUP_TIERS)
        return ok, b

    # ---------- 1. Explicit Unfollow & Blacklist ----------

    async def handle_explicit_unfollow(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        target = _resolve_target(request.match_info.get("token") or "")
        if not target or target == tok:
            return web.json_response({"ok": False, "error": "目标用户无效"}, status=400)
        res = watch_store.unfollow_explicit(sd, tok, target)
        if not res:
            return web.json_response({"ok": False, "error": "取消关注失败"}, status=400)
        return web.json_response({"ok": True, **res})

    async def handle_block_user(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        target = _resolve_target(request.match_info.get("token") or "")
        if not target or target == tok or target in ("OFFICIAL", "SAFETY_BOT"):
            return web.json_response({"ok": False, "error": "无法拉黑该账号"}, status=400)
        res = watch_store.unfollow_and_block(sd, tok, target)
        if not res:
            return web.json_response({"ok": False, "error": "拉黑失败"}, status=400)
        return web.json_response({"ok": True, "message": "已拉入黑名单并取消关注", **res})

    async def handle_unblock_user(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        target = _resolve_target(request.match_info.get("token") or "")
        if not target:
            return web.json_response({"ok": False, "error": "目标用户无效"}, status=400)
        pm_store.remove_block(sd, tok, target)
        return web.json_response({"ok": True, "message": "已移出黑名单"})

    async def handle_list_blacklist(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        rows = pm_store.list_blocked_tokens(sd, tok)
        items = []
        for r in rows:
            u = _pub_user(r["token"])
            items.append({**u, "blockedAt": r["createdAt"], "blockedAtText": r["createdAtText"]})
        return web.json_response({"ok": True, "items": items})

    # ---------- 2. PM Preferences ----------

    async def handle_pm_prefs_get(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        prefs = pm_store.get_user_prefs(sd, tok)
        can_grp, badge = _can_create_group(tok)
        owned, joined = pm_store.count_user_groups(sd, tok)
        return web.json_response({
            "ok": True,
            "prefs": prefs,
            "validMaxKeep": list(pm_store.VALID_MAX_KEEP),
            "canCreateGroup": can_grp,
            "badge": badge,
            "ownedGroups": owned,
            "joinedGroups": joined,
            "maxOwnedGroups": pm_store.GROUP_MAX_OWNED,
            "maxJoinedGroups": pm_store.GROUP_MAX_JOINED,
            "maxGroupMembers": pm_store.GROUP_MAX_MEMBERS,
        })

    async def handle_pm_prefs_post(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            body = {}
        prefs = pm_store.update_user_prefs(
            sd, tok,
            max_keep=body.get("maxKeep"),
            allow_stranger_one=body.get("allowStrangerOne"),
            night_dnd=body.get("nightDnd"),
        )
        return web.json_response({"ok": True, "prefs": prefs, "message": "私信与隐私偏好已保存"})

    # ---------- 3. Threads & DM Open ----------

    async def handle_pm_threads(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        raw_threads, raw_invites = pm_store.list_user_threads(sd, tok)
        threads = []
        total_unread = 0
        for t in raw_threads:
            if t["kind"] == "dm":
                peer_tok = next((x for x in t["memberTokens"] if x != tok), "")
                if not peer_tok:
                    continue
                rel = watch_store.get_relation_state(sd, tok, peer_tok)
                if rel["isBlockedByMe"] or rel["hasBlockedMe"]:
                    continue
                peer = _pub_user(peer_tok)
                disp_title = peer["nickname"]
                disp_av = peer["avatarUrl"]
                disp_wav = peer["watchAvatarUrl"]
                peer_pub = peer["token"]
                peer_badge = peer["badge"]
                is_mutual = rel["isMutual"]
            else:
                disp_title = t["title"] or "协作组"
                disp_av = t["avatarUrl"] or f"{public_base}/assets/logo_128.png"
                disp_wav = disp_av
                peer_pub = ""
                peer_badge = None
                is_mutual = True
            lm = t["lastMsg"]
            preview = ""
            if lm:
                if lm["recalled"]:
                    preview = "[已撤回一条私信]"
                elif lm["msgType"] == "work_card":
                    preview = "[作品] " + str((lm.get("card") or {}).get("name") or "")
                elif lm["msgType"] == "beta_card":
                    preview = "[内测作品] " + str((lm.get("card") or {}).get("name") or "")
                elif lm["msgType"] == "group_rpk":
                    preview = "[协作组RPK] " + str((lm.get("card") or {}).get("appName") or "")
                elif lm["msgType"] == "forward_bundle":
                    preview = "[转发私信记录]"
                else:
                    preview = str(lm.get("text") or "")[:40]
            total_unread += int(t["unreadCount"] or 0)
            threads.append({
                "threadId": t["threadId"],
                "kind": t["kind"],
                "title": disp_title,
                "avatarUrl": disp_av,
                "watchAvatarUrl": disp_wav,
                "peerToken": peer_pub,
                "peerBadge": peer_badge,
                "isMutual": is_mutual,
                "isOwner": (t["ownerTok"] == tok),
                "memberCount": t["memberCount"],
                "unreadCount": t["unreadCount"],
                "mentionUnread": t["mentionUnread"],
                "lastPreview": preview,
                "updatedAt": t["updatedAt"],
                "updatedAtText": t["updatedAtText"],
            })
        invites = []
        for inv in raw_invites:
            inviter = _pub_user(inv["inviterTok"])
            invites.append({
                "inviteId": inv["inviteId"],
                "threadId": inv["threadId"],
                "groupTitle": inv["groupTitle"],
                "groupAvatar": inv["groupAvatar"] or f"{public_base}/assets/logo_128.png",
                "inviter": inviter,
                "createdAt": inv["createdAt"],
                "createdAtText": inv["createdAtText"],
            })
        can_grp, _ = _can_create_group(tok)
        return web.json_response({
            "ok": True,
            "threads": threads,
            "invites": invites,
            "totalUnread": total_unread + len(invites),
            "canCreateGroup": can_grp,
            "prefs": pm_store.get_user_prefs(sd, tok),
        })

    async def handle_dm_open(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            body = {}
        peer_tok = _resolve_target(body.get("targetToken") or body.get("token") or "")
        if not peer_tok or peer_tok == tok or peer_tok in ("OFFICIAL", "SAFETY_BOT"):
            return web.json_response({"ok": False, "error": "无法与该账号发起私信"}, status=400)
        rel = watch_store.get_relation_state(sd, tok, peer_tok)
        if rel["isBlockedByMe"]:
            return web.json_response({"ok": False, "error": "您已将对方拉入黑名单，请先在设置中移出黑名单"}, status=403)
        if rel["hasBlockedMe"]:
            return web.json_response({"ok": False, "error": "对方已限制接收您的私信"}, status=403)
        tid = pm_store.ensure_dm_thread(sd, tok, peer_tok)
        return web.json_response({
            "ok": True,
            "threadId": tid,
            "peer": _pub_user(peer_tok),
            "relation": rel,
        })

    # ---------- 4. Thread Messages, Send, Recall, Clear, Report, Forward ----------

    def _build_thread_meta(tid: str, tok: str) -> tuple[dict | None, str]:
        th = pm_store.get_thread(sd, tid)
        if not th or th["status"] != "active":
            return None, "该私信或协作组不存在或已解散"
        mems = pm_store.get_thread_members(sd, tid)
        my_mem = next((m for m in mems if m["user_tok"] == tok), None)
        if not my_mem:
            return None, "您不是该会话成员"
        if th["kind"] == "dm":
            peer_tok = next((m["user_tok"] for m in mems if m["user_tok"] != tok), "")
            rel = watch_store.get_relation_state(sd, tok, peer_tok)
            if rel["isBlockedByMe"] or rel["hasBlockedMe"]:
                return None, "双方存在黑名单限制，私信入口已隐藏"
            peer = _pub_user(peer_tok)
            peer_prefs = pm_store.get_user_prefs(sd, peer_tok)
            can_send = True
            limit_hint = ""
            rem_one = 1
            if not rel["isMutual"]:
                if not peer_prefs["allowStrangerOne"]:
                    can_send = False
                    limit_hint = "对方已关闭未互关首条私信，互相关注后即可私信"
                    rem_one = 0
                else:
                    sent_nm = int(my_mem["non_mutual_sent"] or 0)
                    rem_one = max(0, 1 - sent_nm)
                    if rem_one <= 0:
                        can_send = False
                        limit_hint = "未互关前最多发送/回复 1 条，双方互相关注后自动解锁（30条/分钟）"
                    else:
                        limit_hint = "未互关状态：当前最多可发 1 条私信，互关后解锁 30 条/分钟"
            return {
                "threadId": tid,
                "kind": "dm",
                "title": peer["nickname"],
                "avatarUrl": peer["avatarUrl"],
                "peer": peer,
                "relation": rel,
                "canSend": can_send,
                "remainingNonMutual": rem_one,
                "limitHint": limit_hint,
                "isOwner": False,
                "members": [_pub_user(m["user_tok"]) for m in mems],
                "announcement": "",
                "groupRpks": [],
                "prefs": pm_store.get_user_prefs(sd, tok),
            }, ""
        # Group
        members_view = []
        for m in mems:
            u = _pub_user(m["user_tok"])
            u["role"] = m["role"]
            members_view.append(u)
        grp_rpks = pm_store.list_group_rpks(sd, tid)
        for gr in grp_rpks:
            gr["downloadUrl"] = f"{public_base}/api/v1/pm/groups/{tid}/rpk/{gr['rpkId']}/download"
        return {
            "threadId": tid,
            "kind": "group",
            "title": th["title"],
            "avatarUrl": th["avatarUrl"] or f"{public_base}/assets/logo_128.png",
            "announcement": th["announcement"] or "",
            "ownerToken": watch_store.public_id_for_token(sd, th["owner_tok"]),
            "isOwner": (th["owner_tok"] == tok),
            "canSend": True,
            "limitHint": "协作组内测（上限 5 人 · 强制全量 AI 严格审核 · 30 条/分钟）",
            "memberCount": len(members_view),
            "maxMembers": pm_store.GROUP_MAX_MEMBERS,
            "members": members_view,
            "groupRpks": [g for g in grp_rpks if g["status"] == "approved"],
            "prefs": pm_store.get_user_prefs(sd, tok),
        }, ""

    async def handle_get_messages(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        meta, merr = _build_thread_meta(tid, tok)
        if merr:
            return web.json_response({"ok": False, "error": merr}, status=403)
        try:
            after_seq = max(0, int(request.query.get("afterSeq") or 0))
        except ValueError:
            after_seq = 0
        th = pm_store.get_thread(sd, tid)
        raw_msgs = pm_store.list_thread_messages(sd, tid, tok, after_seq=after_seq)
        msgs = [_hydrate_msg(m, tok, owner_tok=th["owner_tok"], thread_kind=th["kind"]) for m in raw_msgs]
        return web.json_response({"ok": True, "meta": meta, "messages": msgs})

    def _resolve_share_card(msg_type: str, item_id: str, actor_tok: str) -> tuple[dict | None, str]:
        iid = str(item_id or "").strip()
        if not iid:
            return None, "请选择要分享的作品"
        # Search RPK catalog first
        rpk_st = rpk_engine.load_rpk_state(sd)
        app_rec = (rpk_st.get("apps") or {}).get(iid)
        if app_rec and app_rec.get("status", "published") == "published":
            beta_rec = beta_channel.get_beta_info(sd, iid, viewer_token=actor_tok)
            if msg_type == "beta_card":
                if not beta_rec or not beta_rec.get("enabled") or not beta_rec.get("redeemCode"):
                    return None, "该作品未开启内测分享码或您无权获取邀请码"
                return {
                    "itemId": iid,
                    "store": "rpk",
                    "name": str(app_rec.get("name") or "内测应用"),
                    "category": "rpk",
                    "previewUrl": str(app_rec.get("iconUrl") or ""),
                    "redeemCode": str(beta_rec.get("redeemCode") or ""),
                    "betaLabel": str(beta_rec.get("label") or "内测版"),
                }, ""
            if beta_channel.is_beta_hidden_for(sd, iid, actor_tok):
                return None, "内测作品请使用「一键带分享码分享」功能"
            return {
                "itemId": iid,
                "store": "rpk",
                "name": str(app_rec.get("name") or "快应用"),
                "category": str(app_rec.get("category") or "rpk"),
                "previewUrl": str(app_rec.get("iconUrl") or ""),
                "versionName": str(app_rec.get("versionName") or ""),
            }, ""
        # Search theme/DIY catalog
        pool = list(catalog_pool_fn()) + list(diy_pool_fn())
        found = next((x for x in pool if str(x.get("id") or "") == iid), None)
        if not found:
            return None, "仅支持分享已过审上架的作品或您已参与的内测作品"
        beta_rec = beta_channel.get_beta_info(sd, iid, viewer_token=actor_tok)
        if msg_type == "beta_card":
            if not beta_rec or not beta_rec.get("enabled") or not beta_rec.get("redeemCode"):
                return None, "该作品未开启内测分享码或您无权获取邀请码"
            return {
                "itemId": iid,
                "store": "theme",
                "name": str(found.get("name") or "内测主题"),
                "category": str(found.get("category") or "dial"),
                "previewUrl": str(found.get("previewUrl") or ""),
                "redeemCode": str(beta_rec.get("redeemCode") or ""),
                "betaLabel": str(beta_rec.get("label") or "内测版"),
            }, ""
        if beta_channel.is_beta_hidden_for(sd, iid, actor_tok):
            return None, "内测作品请使用「一键带分享码分享」功能"
        return {
            "itemId": iid,
            "store": "theme",
            "name": str(found.get("name") or "精选作品"),
            "category": str(found.get("category") or "dial"),
            "previewUrl": str(found.get("previewUrl") or ""),
        }, ""

    async def handle_send_message(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        # Check mute status
        ms = safety_engine.get_mute_status(sd, tok) or {}
        if ms.get("muted"):
            rem_txt = ms.get("remainingText") or safety_engine.format_remaining(ms.get("remainingSec") or 0)
            return web.json_response({"ok": False, "error": f"您当前处于社区禁言期（剩余 {rem_txt}），暂不可发送私信"}, status=403)
        tid = str(request.match_info.get("tid") or "").strip()
        meta, merr = _build_thread_meta(tid, tok)
        if merr:
            return web.json_response({"ok": False, "error": merr}, status=403)
        if not meta.get("canSend"):
            return web.json_response({"ok": False, "error": meta.get("limitHint") or "当前无法发送私信"}, status=403)
        ok_rl, retry_s = pm_store.check_rate_limit(tok)
        if not ok_rl:
            return web.json_response({"ok": False, "error": f"发送过于频繁（上限 30 条/分钟），请 {retry_s} 秒后再试"}, status=429)
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "请求格式无效"}, status=400)
        msg_type = str(body.get("msgType") or "text").strip()
        if msg_type not in ("text", "work_card", "beta_card"):
            return web.json_response({"ok": False, "error": "不支持的私信消息类型"}, status=400)
        text_raw = re.sub(r"[\r\n\t]+", " ", watch_store.normalize_watch_emojis(body.get("text") or "")).strip()
        card_obj = None
        if msg_type == "text":
            net_len = pm_store.visible_text_length(text_raw)
            has_emoji = bool(pm_store.extract_emoji_codes(text_raw))
            if net_len == 0 and not has_emoji:
                return web.json_response({"ok": False, "error": "私信内容不能为空"}, status=400)
            if net_len > pm_store.MAX_TEXT_CHARS:
                return web.json_response({"ok": False, "error": f"单条私信正文不能超过 {pm_store.MAX_TEXT_CHARS} 字（当前 {net_len} 字）"}, status=400)
        else:
            card_obj, cerr = _resolve_share_card(msg_type, body.get("itemId") or "", tok)
            if cerr:
                return web.json_response({"ok": False, "error": cerr}, status=400)
            if text_raw and pm_store.visible_text_length(text_raw) > pm_store.MAX_TEXT_CHARS:
                text_raw = text_raw[:pm_store.MAX_TEXT_CHARS]

        # Synchronous pre-delivery safety gate (dict + AI; strict full-AI for groups)
        th = pm_store.get_thread(sd, tid)
        is_group = (th["kind"] == "group")
        review_src = "card-verified"
        if text_raw:
            rev = await safety_engine.review_pm_content(text_raw, strict_group=is_group)
            review_src = str(rev.get("source") or "ai")
            if not rev.get("safe"):
                cat = str(rev.get("category") or "安全红线")
                rsn = str(rev.get("reason") or "触发私信安全合规拦截")
                pm_store.record_safety_event(
                    sd, "intercept", tid, th["kind"], tok, cat, rsn, text_raw
                )
                pm_store.record_audit_meta(sd, tid, th["kind"], tok, msg_type, "blocked", review_src, text_raw)
                return web.json_response({"ok": False, "blocked": True, "error": f"安全拦截：{rsn}"}, status=400)

        # Resolve optional quote
        quote_seq = int(body.get("quoteSeq") or 0)
        quote_obj = None
        if quote_seq > 0:
            qmsg = pm_store.get_single_message_decrypted(sd, tid, quote_seq)
            if qmsg and not qmsg["recalled"]:
                qu = _pub_user(qmsg["senderTok"])
                q_prev = qmsg["text"] or (f"[{qmsg['msgType']}]" if qmsg["msgType"] != "text" else "")
                quote_obj = {"seq": qmsg["seq"], "senderName": qu["nickname"], "preview": str(q_prev)[:42]}

        # Resolve @mentions (group only)
        mentions_raw = []
        if is_group and isinstance(body.get("mentions"), list):
            grp_mem_set = {m["user_tok"] for m in pm_store.get_thread_members(sd, tid)}
            for ref in body["mentions"][:5]:
                mt = _resolve_target(ref)
                if mt and mt in grp_mem_set:
                    mentions_raw.append(mt)

        inc_nm = (th["kind"] == "dm" and not meta.get("relation", {}).get("isMutual"))
        saved = pm_store.insert_message(
            sd, tid, tok, msg_type, text_body=text_raw, card_obj=card_obj,
            quote_seq=quote_seq if quote_obj else 0, quote_obj=quote_obj,
            mentions=mentions_raw, review_source=review_src, increment_non_mutual=inc_nm,
        )
        pm_store.record_audit_meta(
            sd, tid, th["kind"], tok, msg_type, "safe", review_src,
            text_raw or json.dumps(card_obj or {}, ensure_ascii=False),
        )
        return web.json_response({
            "ok": True,
            "message": _hydrate_msg(saved, tok, owner_tok=th["owner_tok"], thread_kind=th["kind"]),
        })

    async def handle_recall_message(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        try:
            seq = int(request.match_info.get("seq") or 0)
        except ValueError:
            return web.json_response({"ok": False, "error": "消息序号无效"}, status=400)
        ok, msg = pm_store.recall_message(sd, tid, seq, tok)
        return web.json_response({"ok": ok, "message": msg}, status=200 if ok else 403)

    async def handle_clear_thread(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        ok, msg = pm_store.clear_thread_history(sd, tid, tok, group_wide=bool((body or {}).get("groupWide")))
        return web.json_response({"ok": ok, "message": msg}, status=200 if ok else 403)

    async def handle_report_message(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        try:
            seq = int(request.match_info.get("seq") or 0)
        except ValueError:
            return web.json_response({"ok": False, "error": "消息序号无效"}, status=400)
        meta, merr = _build_thread_meta(tid, tok)
        if merr:
            return web.json_response({"ok": False, "error": merr}, status=403)
        msg = pm_store.get_single_message_decrypted(sd, tid, seq)
        if not msg or msg["recalled"]:
            return web.json_response({"ok": False, "error": "该消息不存在或已撤回"}, status=404)
        try:
            body = await request.json()
        except Exception:
            body = {}
        reason = re.sub(r"[\r\n\t]+", " ", str((body or {}).get("reason") or "涉嫌违规私信")).strip()[:160]
        cat = str((body or {}).get("category") or "用户举报").strip()[:32]
        ev = msg["text"] or json.dumps(msg["card"] or {}, ensure_ascii=False)
        eid = pm_store.record_safety_event(
            sd, "report", tid, meta["kind"], msg["senderTok"], cat, reason, ev, msg_seq=seq, reporter_tok=tok
        )
        return web.json_response({"ok": True, "eventId": eid, "message": "已锁定该条涉案证据并提交安全审核，其余私信继续加密隔离"})

    async def handle_forward_messages(request):
        """Multi-select forward messages to another joined 协作组 or mutually-followed 私信 thread."""
        tok, _, err = check_auth(request)
        if err:
            return err
        ms = safety_engine.get_mute_status(sd, tok) or {}
        if ms.get("muted"):
            rem_txt = ms.get("remainingText") or safety_engine.format_remaining(ms.get("remainingSec") or 0)
            return web.json_response({"ok": False, "error": f"禁言期不可转发（剩余 {rem_txt}）"}, status=403)
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "请求无效"}, status=400)
        src_tid = str(body.get("sourceThreadId") or "").strip()
        dst_tid = str(body.get("targetThreadId") or "").strip()
        seqs = [int(x) for x in (body.get("seqs") or []) if str(x).isdigit()][:10]
        if not src_tid or not dst_tid or not seqs:
            return web.json_response({"ok": False, "error": "请选择至少 1 条私信和目标会话"}, status=400)
        src_meta, serr = _build_thread_meta(src_tid, tok)
        if serr:
            return web.json_response({"ok": False, "error": serr}, status=403)
        dst_meta, derr = _build_thread_meta(dst_tid, tok)
        if derr:
            return web.json_response({"ok": False, "error": derr}, status=403)
        if dst_meta["kind"] == "dm" and not dst_meta.get("relation", {}).get("isMutual"):
            return web.json_response({"ok": False, "error": "仅支持转发到已加入的协作组或已互相关注的私信对话"}, status=403)
        bundle_lines = []
        for s in sorted(set(seqs)):
            m = pm_store.get_single_message_decrypted(sd, src_tid, s)
            if not m or m["recalled"]:
                continue
            su = _pub_user(m["senderTok"])
            line_txt = m["text"] or (f"[{m['msgType']}] " + str((m.get("card") or {}).get("name") or (m.get("card") or {}).get("appName") or ""))
            bundle_lines.append({"sender": su["nickname"], "text": str(line_txt)[:80], "time": m["createdAtText"]})
        if not bundle_lines:
            return web.json_response({"ok": False, "error": "选中的消息均不可转发"}, status=400)
        joined_check = " ".join(x["text"] for x in bundle_lines)
        rev = await safety_engine.review_pm_content(joined_check, strict_group=(dst_meta["kind"] == "group"))
        if not rev.get("safe"):
            return web.json_response({"ok": False, "error": f"转发安全拦截：{rev.get('reason') or '内容不合规'}"}, status=400)
        card = {
            "title": f"转发的 {len(bundle_lines)} 条私信记录",
            "sourceTitle": src_meta.get("title") or "私信",
            "lines": bundle_lines,
        }
        saved = pm_store.insert_message(
            sd, dst_tid, tok, "forward_bundle", text_body="", card_obj=card,
            review_source=str(rev.get("source") or "ai"),
        )
        pm_store.record_audit_meta(sd, dst_tid, dst_meta["kind"], tok, "forward_bundle", "safe", str(rev.get("source") or "ai"), joined_check)
        return web.json_response({"ok": True, "count": len(bundle_lines), "seq": saved["seq"], "message": f"已转发 {len(bundle_lines)} 条私信记录"})

    # ---------- 5. Certified Developer 5-Member Collaboration Groups ----------

    async def handle_create_group(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        can_grp, _ = _can_create_group(tok)
        if not can_grp:
            return web.json_response({"ok": False, "error": "协作组暂仅向绿色「认证开发者」及更高级别认证用户开放创建"}, status=403)
        try:
            body = await request.json()
        except Exception:
            body = {}
        title = str(body.get("title") or "").strip()
        ann = str(body.get("announcement") or "").strip()
        rev = await safety_engine.review_pm_content(f"{title} {ann}", strict_group=True)
        if not rev.get("safe"):
            return web.json_response({"ok": False, "error": f"组名或公告未通过安全审核：{rev.get('reason')}"}, status=400)
        ok, msg, tid = pm_store.create_group(sd, tok, title, announcement=ann)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400)
        # Optional initial mutual-follow invites
        inv_cnt = 0
        for ref in (body.get("inviteTokens") or [])[:4]:
            t2 = _resolve_target(ref)
            if t2 and watch_store.is_mutual_follow(sd, tok, t2):
                iok, _, _ = pm_store.create_group_invite(sd, tid, tok, t2)
                if iok:
                    inv_cnt += 1
        return web.json_response({"ok": True, "threadId": tid, "invitedCount": inv_cnt, "message": msg})

    async def handle_group_detail(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        meta, merr = _build_thread_meta(tid, tok)
        if merr:
            return web.json_response({"ok": False, "error": merr}, status=403)
        return web.json_response({"ok": True, "group": meta})

    async def handle_group_update(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        title = body.get("title")
        ann = body.get("announcement")
        check_txt = f"{title or ''} {ann or ''}".strip()
        if check_txt:
            rev = await safety_engine.review_pm_content(check_txt, strict_group=True)
            if not rev.get("safe"):
                return web.json_response({"ok": False, "error": f"安全拦截：{rev.get('reason')}"}, status=400)
        ok, msg = pm_store.update_group_meta(sd, tid, tok, title=title, announcement=ann)
        return web.json_response({"ok": ok, "message": msg}, status=200 if ok else 403)

    async def handle_group_avatar(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        th = pm_store.get_thread(sd, tid)
        if not th or th["kind"] != "group" or th["status"] != "active" or th["owner_tok"] != tok:
            return web.json_response({"ok": False, "error": "仅协作组组长可修改组头像"}, status=403)
        raw_bytes = b""
        if request.content_type and "multipart/" in request.content_type:
            reader = await request.multipart()
            async for field in reader:
                if field.name in ("file", "avatar", "image"):
                    raw_bytes = await field.read(decode=False)
                    break
        else:
            raw_bytes = await request.read()
        if not raw_bytes or len(raw_bytes) > 4 * 1024 * 1024:
            return web.json_response({"ok": False, "error": "头像图片无效或超过 4MB"}, status=400)
        try:
            im = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
            w, h = im.size
            side = min(w, h)
            im = im.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2)).resize((240, 240), Image.LANCZOS)
            out_buf = io.BytesIO()
            im.save(out_buf, format="JPEG", quality=86)
            jpg = out_buf.getvalue()
        except Exception:
            return web.json_response({"ok": False, "error": "无法解析图片格式"}, status=400)
        # Vision AI safety check
        try:
            v_ok, v_rsn = await vision_safety.screen_image_bytes(jpg, scene="协作组头像")
            if not v_ok:
                return web.json_response({"ok": False, "error": f"头像未通过视觉安全审核：{v_rsn}"}, status=400)
        except Exception:
            pass
        av_dir = os.path.join(sd, "pm_avatars")
        os.makedirs(av_dir, exist_ok=True)
        fn = f"{tid}_{int(time.time())}.jpg"
        with open(os.path.join(av_dir, fn), "wb") as f:
            f.write(jpg)
        av_url = f"{public_base}/api/v1/pm/avatars/{fn}"
        pm_store.update_group_meta(sd, tid, tok, avatar_url=av_url)
        return web.json_response({"ok": True, "avatarUrl": av_url, "message": "协作组头像已更新"})

    async def handle_serve_pm_avatar(request):
        fn = os.path.basename(str(request.match_info.get("filename") or ""))
        if not re.match(r"^grp_[a-f0-9]+_\d+\.jpg$", fn):
            return web.Response(status=404)
        fp = os.path.join(sd, "pm_avatars", fn)
        if not os.path.isfile(fp):
            return web.Response(status=404)
        return web.FileResponse(fp, headers={"Cache-Control": "public, max-age=86400"})

    async def handle_group_invite(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        target = _resolve_target(body.get("targetToken") or body.get("token") or "")
        if not target:
            return web.json_response({"ok": False, "error": "目标用户无效"}, status=400)
        if not watch_store.is_mutual_follow(sd, tok, target):
            return web.json_response({"ok": False, "error": "仅可邀请与您互相关注的用户加入协作组"}, status=403)
        b1, b2 = pm_store.get_block_relation(sd, tok, target)
        if b1 or b2:
            return web.json_response({"ok": False, "error": "双方存在黑名单限制"}, status=403)
        ok, msg, iid = pm_store.create_group_invite(sd, tid, tok, target)
        return web.json_response({"ok": ok, "inviteId": iid, "message": msg}, status=200 if ok else 400)

    async def handle_invite_decide(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        iid = str(request.match_info.get("iid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        accept = bool((body or {}).get("accept", True))
        ok, msg, tid = pm_store.decide_group_invite(sd, iid, tok, accept)
        return web.json_response({"ok": ok, "threadId": tid, "message": msg}, status=200 if ok else 400)

    async def handle_group_kick_or_leave(request, is_leave=False):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        if is_leave:
            target = tok
        else:
            try:
                body = await request.json()
            except Exception:
                body = {}
            target = _resolve_target((body or {}).get("targetToken") or "")
        ok, msg = pm_store.kick_or_leave_group(sd, tid, tok, target)
        return web.json_response({"ok": ok, "message": msg}, status=200 if ok else 403)

    async def handle_group_dissolve(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        ok, msg = pm_store.dissolve_group(sd, tid, tok)
        return web.json_response({"ok": ok, "message": msg}, status=200 if ok else 403)

    # ---------- 6. Strict-Audited Group Exclusive RPK Upload & Auth Download ----------

    async def handle_group_rpk_upload(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        th = pm_store.get_thread(sd, tid)
        if not th or th["kind"] != "group" or th["status"] != "active" or th["owner_tok"] != tok:
            return web.json_response({"ok": False, "error": "仅协作组组长可上传组内严格审核 RPK"}, status=403)
        rpk_bytes = b""
        orig_name = "group_app.rpk"
        note_text = ""
        if request.content_type and "multipart/" in request.content_type:
            reader = await request.multipart()
            async for field in reader:
                if field.name in ("file", "rpk"):
                    orig_name = os.path.basename(field.filename or orig_name)
                    rpk_bytes = await field.read(decode=False)
                elif field.name == "note":
                    note_text = (await field.text()).strip()[:80]
        else:
            rpk_bytes = await request.read()
        if not rpk_bytes or len(rpk_bytes) > 6 * 1024 * 1024:
            return web.json_response({"ok": False, "error": "RPK 安装包为空或超过 6MB 限制"}, status=400)
        # Step 1: Full static inspection via rpk_engine
        insp = rpk_engine.inspect_rpk_bytes(rpk_bytes, filename=orig_name)
        if not insp.get("ok"):
            return web.json_response({"ok": False, "error": f"RPK 静态结构校验失败：{insp.get('error') or '非法安装包'}"}, status=400)
        # Step 2: Strict AI autonomous RPK security review
        ai_res = await safety_engine.ai_strict_autonomous_rpk_review(
            insp, {"name": insp.get("name") or orig_name, "desc": f"协作组专属内测包：{note_text}", "scene": "group_rpk"}
        )
        verdict = str((ai_res or {}).get("verdict") or "SAFE").upper()
        ai_reason = str((ai_res or {}).get("reason") or (ai_res or {}).get("summary") or "")
        if verdict in ("REJECT", "DANGER", "BLOCK", "QUARANTINE") or (ai_res and ai_res.get("safe") is False):
            pm_store.record_safety_event(
                sd, "intercept", tid, "group", tok, "协作组RPK拦截",
                f"组内 RPK ({orig_name}) 未通过严格 AI 审查：{ai_reason[:120]}",
                f"pkg={insp.get('packageName')} ver={insp.get('versionName')} verdict={verdict}",
            )
            return web.json_response({"ok": False, "error": f"严格安全审查未通过（{verdict}）：{ai_reason or '存在风险行为'}"}, status=400)

        rpk_id = "grpk_" + secrets.token_hex(6)
        sha = hashlib.sha256(rpk_bytes).hexdigest()
        rel_dir = os.path.join("pm_group_rpks", tid)
        abs_dir = os.path.join(sd, rel_dir)
        os.makedirs(abs_dir, exist_ok=True)
        rel_path = os.path.join(rel_dir, f"{rpk_id}.rpk")
        with open(os.path.join(sd, rel_path), "wb") as f:
            f.write(rpk_bytes)
        rec = {
            "rpkId": rpk_id,
            "threadId": tid,
            "uploaderTok": tok,
            "filename": orig_name[:64],
            "pkgName": str(insp.get("packageName") or ""),
            "appName": str(insp.get("name") or orig_name),
            "versionName": str(insp.get("versionName") or "1.0.0"),
            "versionCode": int(insp.get("versionCode") or 1),
            "sizeBytes": len(rpk_bytes),
            "sha256": sha,
            "status": "approved",
            "aiVerdict": verdict,
            "aiReason": ai_reason,
            "storageRelPath": rel_path,
        }
        pm_store.save_group_rpk(sd, rec)
        dl_url = f"{public_base}/api/v1/pm/groups/{tid}/rpk/{rpk_id}/download"
        card = {
            "rpkId": rpk_id,
            "threadId": tid,
            "appName": rec["appName"],
            "pkgName": rec["pkgName"],
            "versionName": rec["versionName"],
            "versionCode": rec["versionCode"],
            "sizeBytes": rec["sizeBytes"],
            "sha256": sha[:16],
            "aiVerdict": verdict,
            "downloadUrl": dl_url,
        }
        saved = pm_store.insert_message(sd, tid, tok, "group_rpk", text_body=note_text, card_obj=card, review_source="rpk-ai-strict")
        pm_store.record_audit_meta(sd, tid, "group", tok, "group_rpk", "safe", "rpk-ai-strict", f"{rec['pkgName']}@{rec['versionName']} sha={sha[:16]}")
        return web.json_response({"ok": True, "rpk": card, "message": _hydrate_msg(saved, tok, owner_tok=tok, thread_kind="group")})

    async def handle_group_rpk_download(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        tid = str(request.match_info.get("tid") or "").strip()
        rpk_id = str(request.match_info.get("rpk_id") or "").strip()
        th = pm_store.get_thread(sd, tid)
        if not th or th["status"] != "active":
            return web.json_response({"ok": False, "error": "协作组已解散，安装包权限已吊销"}, status=403)
        mems = {m["user_tok"] for m in pm_store.get_thread_members(sd, tid)}
        if tok not in mems:
            return web.json_response({"ok": False, "error": "仅该协作组当前有效成员可下载此专属安装包"}, status=403)
        rec = pm_store.get_group_rpk(sd, tid, rpk_id)
        if not rec or rec["status"] != "approved":
            return web.json_response({"ok": False, "error": "该安装包不存在或已被撤销"}, status=404)
        fp = os.path.join(sd, rec["storage_rel_path"])
        if not os.path.isfile(fp):
            return web.json_response({"ok": False, "error": "安装包文件缺失"}, status=404)
        return web.FileResponse(
            fp,
            headers={
                "Content-Type": "application/octet-stream",
                "Content-Disposition": f'attachment; filename="{rec["rpk_id"]}.rpk"',
                "Cache-Control": "private, no-store",
            },
        )

    # ---------- 7. Share Candidates & Mutual Friends ----------

    async def handle_share_candidates(request):
        tok, _, err = check_auth(request)
        if err:
            return err
        kind = str(request.query.get("kind") or "work").strip().lower()
        q = str(request.query.get("q") or "").strip().lower()
        out = []
        if kind == "mutual":
            fg = watch_store.get_following_tokens(sd, tok)
            for ft in fg:
                if watch_store.is_mutual_follow(sd, tok, ft):
                    b1, b2 = pm_store.get_block_relation(sd, tok, ft)
                    if not b1 and not b2:
                        u = _pub_user(ft)
                        if not q or q in u["nickname"].lower():
                            out.append(u)
            return web.json_response({"ok": True, "items": out[:40]})
        if kind == "beta":
            blist = beta_channel.list_beta_for_user(sd, tok) or {}
            seen = set()
            rpk_apps = (rpk_engine.load_rpk_state(sd).get("apps") or {})
            theme_map = {str(x.get("id")): x for x in (list(catalog_pool_fn()) + list(diy_pool_fn())) if x.get("id")}
            for grp_key in ("authored", "joined"):
                for rec in (blist.get(grp_key) or []):
                    iid = str(rec.get("itemId") or "")
                    if not iid or iid in seen or not rec.get("redeemCode"):
                        continue
                    seen.add(iid)
                    a = rpk_apps.get(iid)
                    t = theme_map.get(iid)
                    name = str((a or t or {}).get("name") or rec.get("name") or iid)
                    if q and q not in name.lower():
                        continue
                    out.append({
                        "itemId": iid,
                        "store": "rpk" if a else "theme",
                        "name": name,
                        "redeemCode": str(rec.get("redeemCode") or ""),
                        "previewUrl": str((a or {}).get("iconUrl") or (t or {}).get("previewUrl") or ""),
                    })
            return web.json_response({"ok": True, "items": out[:30]})
        # Public approved works (RPK + Theme)
        rpk_apps = list((rpk_engine.load_rpk_state(sd).get("apps") or {}).values())
        for a in rpk_apps:
            if a.get("status", "published") != "published":
                continue
            iid = str(a.get("id") or "")
            if beta_channel.is_beta_hidden_for(sd, iid, tok):
                continue
            nm = str(a.get("name") or "")
            if q and q not in nm.lower():
                continue
            out.append({"itemId": iid, "store": "rpk", "name": nm, "category": "RPK应用", "previewUrl": str(a.get("iconUrl") or "")})
        for x in (list(catalog_pool_fn()) + list(diy_pool_fn()))[:120]:
            iid = str(x.get("id") or "")
            if not iid or beta_channel.is_beta_hidden_for(sd, iid, tok):
                continue
            nm = str(x.get("name") or "")
            if q and q not in nm.lower():
                continue
            out.append({"itemId": iid, "store": "theme", "name": nm, "category": str(x.get("category") or "主题"), "previewUrl": str(x.get("previewUrl") or "")})
        return web.json_response({"ok": True, "items": out[:36]})

    # ---------- 8. Privacy-Preserving Admin Intelligence Panel (ZERO Normal Plaintext) ----------

    async def handle_admin_pm_overview(request):
        adm, err = check_admin(request)
        if err:
            return err
        intel = pm_store.get_admin_pm_intelligence(sd)
        for g in intel["groups"]:
            g["owner"] = _pub_user(g["ownerTok"])
            g["members"] = [_pub_user(mt) for mt in g["memberTokens"]]
            g.pop("ownerTok", None)
            g.pop("memberTokens", None)
        for d in intel["dms"]:
            d["participants"] = [_pub_user(mt) for mt in d["memberTokens"]]
            d.pop("memberTokens", None)
        for s in intel["safetyEvents"]:
            s["sender"] = _pub_user(s["senderTok"])
            s["reporter"] = _pub_user(s["reporterTok"]) if s["reporterTok"] else None
        return web.json_response({"ok": True, **intel})

    async def handle_admin_pm_action(request):
        adm, err = check_admin(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "请求无效"}, status=400)
        act = str(body.get("action") or "").strip()
        adm_name = str(adm.get("displayName") or adm.get("username") or "admin")
        if act == "dissolve_group":
            tid = str(body.get("threadId") or "").strip()
            ok, msg = pm_store.dissolve_group(sd, tid, adm_name, admin_override=True)
            if ok:
                record_admin_audit(adm, "pm_dissolve_group", "pm_group", tid, summary=f"后台强制解散违规协作组 {tid}")
            return web.json_response({"ok": ok, "message": msg})
        if act == "revoke_rpk":
            rid = str(body.get("rpkId") or "").strip()
            ok = pm_store.revoke_group_rpk(sd, rid)
            if ok:
                record_admin_audit(adm, "pm_revoke_rpk", "pm_rpk", rid, summary=f"吊销协作组专属 RPK {rid}")
            return web.json_response({"ok": ok, "message": "已吊销安装包权限" if ok else "未找到该安装包"})
        if act == "handle_event":
            eid = str(body.get("eventId") or "").strip()
            st = str(body.get("status") or "resolved").strip()
            note = str(body.get("note") or "").strip()
            mute_hrs = int(body.get("muteHours") or 0)
            target_ref = str(body.get("senderToken") or "").strip()
            ok = pm_store.handle_safety_event(sd, eid, adm_name, st, note=note)
            if ok and mute_hrs > 0 and target_ref:
                tt = _resolve_target(target_ref)
                if tt:
                    safety_engine.set_user_mute(sd, tt, min(72, mute_hrs), reason=note or "私信违规处罚")
            if ok:
                record_admin_audit(adm, "pm_handle_event", "pm_safety", eid, summary=f"处置私信安全事件 {eid} ({st}, mute={mute_hrs}h)")
            return web.json_response({"ok": ok, "message": "已记录安全处置结果" if ok else "事件不存在"})
        return web.json_response({"ok": False, "error": "未知操作"}, status=400)

    async def handle_search_authors(request):
        """Fuzzy creator search (Bilibili / Douyin style) for Web V2/V1 & Watch."""
        q_raw = str(request.query.get("q") or "").strip()
        try:
            limit = max(1, min(40, int(request.query.get("limit") or 24)))
        except Exception:
            limit = 24
        if not q_raw:
            return web.json_response({"ok": True, "query": "", "total": 0, "authors": [], "items": []})

        # Optional viewer identity for live follow/mutual/block button states
        viewer_tok = ""
        try:
            vtok, _, verr = check_auth(request)
            if not verr and vtok:
                viewer_tok = vtok
        except Exception:
            pass

        q_low = q_raw.lower()
        q_compact = re.sub(r"\s+", "", q_low)

        def _fuzzy_score(name: str, bio: str, pub_id: str) -> float:
            n_low = str(name or "").lower()
            n_comp = re.sub(r"\s+", "", n_low)
            b_low = str(bio or "").lower()
            p_low = str(pub_id or "").lower()
            if not n_comp:
                return 0.0
            if n_comp == q_compact or p_low == q_compact:
                return 120.0
            if n_comp.startswith(q_compact):
                return 100.0 - min(12.0, (len(n_comp) - len(q_compact)) * 0.6)
            if q_compact in n_comp:
                return 84.0 - min(10.0, n_comp.find(q_compact) * 0.8)
            # Ordered subsequence match (e.g. "张丰" -> "张三丰")
            if len(q_compact) >= 2:
                qi = 0
                for ch in n_comp:
                    if qi < len(q_compact) and ch == q_compact[qi]:
                        qi += 1
                if qi == len(q_compact):
                    return 68.0
            # Character overlap + difflib ratio for typo / partial similarity
            ratio = difflib.SequenceMatcher(None, q_compact, n_comp).ratio()
            shared = sum(1 for ch in set(q_compact) if ch in n_comp)
            if ratio >= 0.42:
                return 42.0 + ratio * 30.0 + min(8.0, shared * 2.0)
            # Single CJK character hit inside nickname
            cjk_hits = sum(1 for ch in set(q_compact) if "\u4e00" <= ch <= "\u9fff" and ch in n_comp)
            if cjk_hits >= 1:
                return 44.0 + min(18.0, cjk_hits * 9.0)
            if q_compact in b_low and len(q_compact) >= 2:
                return 34.0
            if p_low.startswith(q_compact) and len(q_compact) >= 3:
                return 55.0
            return 0.0

        # Build work counts & up to 3 representative sample works per owner
        import account_sanctions
        works_by_owner = {}
        try:
            rpk_items = rpk_engine.list_public_rpks(sd) or []
        except Exception:
            rpk_items = []
        for r in rpk_items:
            ot = watch_store.normalize_token(r.get("ownerToken") or "") or ("OFFICIAL" if str(r.get("author") or "").strip() in ("Tovi工作室", "Tovi官方", "官方") else "")
            if not ot:
                continue
            ent = works_by_owner.setdefault(ot, {"rpk": 0, "theme": 0, "likes": 0, "samples": []})
            ent["rpk"] += 1
            ent["likes"] += int(r.get("likes") or 0)
            if len(ent["samples"]) < 3:
                ent["samples"].append({
                    "id": str(r.get("id") or ""),
                    "store": "rpk",
                    "name": str(r.get("name") or ""),
                    "previewUrl": str(r.get("iconUrl") or r.get("previewUrl") or ""),
                })
        for pool in (catalog_pool_fn() or [], diy_pool_fn() or []):
            for it in pool:
                if not isinstance(it, dict) or it.get("hidden") or it.get("isBeta"):
                    continue
                ot = watch_store.normalize_token(it.get("ownerToken") or "") or "OFFICIAL"
                ent = works_by_owner.setdefault(ot, {"rpk": 0, "theme": 0, "likes": 0, "samples": []})
                ent["theme"] += 1
                ent["likes"] += int(it.get("likes") or 0)
                if len(ent["samples"]) < 3:
                    ent["samples"].append({
                        "id": str(it.get("id") or ""),
                        "store": "theme",
                        "name": str(it.get("name") or ""),
                        "previewUrl": str(it.get("thumbUrl") or it.get("previewUrl") or ""),
                    })

        wmap = watch_store.load_watches_map(sd) or {}
        candidates = []

        # Built-in OFFICIAL & SAFETY_BOT accounts
        builtin_accounts = [
            ("OFFICIAL", "Tovi工作室", "Tovi Play 官方团队 · 智能手表应用与主题商店", f"{public_base}/assets/logo_128.png", {"tier": 1, "label": "官方认证"}),
            ("SAFETY_BOT", "Tovi安全护航", "AI 安全审查与社区风控官方助手", f"{public_base}/assets/safety_bot_128.png", {"tier": 1, "label": "官方认证"}),
        ]
        for btok, bnick, bbio, bav, bbadge in builtin_accounts:
            sc = _fuzzy_score(bnick, bbio, btok)
            if sc > 0:
                wstat = works_by_owner.get(btok, {"rpk": 0, "theme": 0, "likes": 0, "samples": []})
                rel = watch_store.get_relation_state(sd, viewer_tok, btok) if viewer_tok else {"isFollowing": False, "isMutual": False, "isBlockedByMe": False}
                candidates.append((sc + 25.0, {
                    "token": btok,
                    "publicId": btok,
                    "nickname": bnick,
                    "bio": bbio,
                    "avatarUrl": bav,
                    "watchAvatarUrl": "/common/img/icon.png" if btok == "OFFICIAL" else "/common/img/ic/spark.png",
                    "headframeUrl": "",
                    "badge": bbadge,
                    "level": {"lv": 6, "title": "官方"},
                    "followersCount": watch_store.get_followers_count(sd, btok) if hasattr(watch_store, "get_followers_count") else 0,
                    "worksCount": wstat["rpk"] + wstat["theme"],
                    "rpkCount": wstat["rpk"],
                    "themeCount": wstat["theme"],
                    "totalLikes": wstat["likes"],
                    "isSelf": False,
                    "isFollowing": bool(rel.get("isFollowing")),
                    "isMutual": bool(rel.get("isMutual")),
                    "isBlockedByMe": bool(rel.get("isBlockedByMe")),
                    "sampleWorks": wstat["samples"],
                }))

        # Community watch creators
        follow_counts = watch_store.get_all_follower_counts(sd) if hasattr(watch_store, "get_all_follower_counts") else {}
        for tok, w in wmap.items():
            if not isinstance(w, dict):
                continue
            prof = watch_store._public_profile_view(w)
            nick = str(prof.get("nickname") or "").strip()
            bio = str(prof.get("bio") or "").strip()
            pub_id = watch_store.public_id_for_token(sd, tok)
            sc = _fuzzy_score(nick, bio, pub_id)
            if sc <= 0:
                continue
            if account_sanctions.check_account_suspended(STORAGE_DIR := sd, watch_token=tok):
                continue
            badge = watch_store.get_badge_info(sd, tok)
            wstat = works_by_owner.get(tok, {"rpk": 0, "theme": 0, "likes": 0, "samples": []})
            flw = int(follow_counts.get(tok) or len(w.get("followers") or []))
            if not flw and hasattr(watch_store, "get_followers_count"):
                flw = int(watch_store.get_followers_count(sd, tok) or 0)
            rel = watch_store.get_relation_state(sd, viewer_tok, tok) if (viewer_tok and viewer_tok != tok) else {"isFollowing": False, "isMutual": False, "isBlockedByMe": False}
            av = str(prof.get("avatarUrl") or "")
            if av.startswith("/"):
                av = f"{public_base}{av}"
            hf = str(prof.get("headframeUrl") or "")
            if hf.startswith("/"):
                hf = f"{public_base}{hf}"
            tier_bonus = (5 - int(badge.get("tier") or 5)) * 4.0 if isinstance(badge, dict) and badge.get("tier") else 0.0
            pop_bonus = min(15.0, flw * 0.4 + (wstat["rpk"] + wstat["theme"]) * 0.8)
            candidates.append((sc + tier_bonus + pop_bonus, {
                "token": pub_id,
                "publicId": pub_id,
                "nickname": nick or "Tovi 创作者",
                "bio": bio,
                "avatarUrl": av,
                "watchAvatarUrl": f"{public_base}/api/v1/avatar/{pub_id}.png",
                "headframeUrl": hf,
                "badge": badge,
                "level": watch_store.compute_level_info(int(w.get("xp") or 0)),
                "followersCount": flw,
                "worksCount": wstat["rpk"] + wstat["theme"],
                "rpkCount": wstat["rpk"],
                "themeCount": wstat["theme"],
                "totalLikes": wstat["likes"],
                "isSelf": bool(viewer_tok and viewer_tok == tok),
                "isFollowing": bool(rel.get("isFollowing")),
                "isMutual": bool(rel.get("isMutual")),
                "isBlockedByMe": bool(rel.get("isBlockedByMe")),
                "sampleWorks": wstat["samples"],
            }))

        candidates.sort(key=lambda pair: pair[0], reverse=True)
        out = [c[1] for c in candidates[:limit]]
        return web.json_response({"ok": True, "query": q_raw, "total": len(candidates), "authors": out, "items": out})

    # Register all routes
    app.router.add_get("/api/v1/authors/search", handle_search_authors)
    app.router.add_post("/api/v1/authors/{token}/unfollow", handle_explicit_unfollow)
    app.router.add_post("/api/v1/authors/{token}/block", handle_block_user)
    app.router.add_delete("/api/v1/blacklist/{token}", handle_unblock_user)
    app.router.add_get("/api/v1/blacklist", handle_list_blacklist)
    app.router.add_get("/api/v1/pm/prefs", handle_pm_prefs_get)
    app.router.add_post("/api/v1/pm/prefs", handle_pm_prefs_post)
    app.router.add_get("/api/v1/pm/threads", handle_pm_threads)
    app.router.add_post("/api/v1/pm/dm/open", handle_dm_open)
    app.router.add_get("/api/v1/pm/threads/{tid}/messages", handle_get_messages)
    app.router.add_post("/api/v1/pm/threads/{tid}/messages", handle_send_message)
    app.router.add_post("/api/v1/pm/threads/{tid}/messages/{seq}/recall", handle_recall_message)
    app.router.add_post("/api/v1/pm/threads/{tid}/messages/{seq}/report", handle_report_message)
    app.router.add_post("/api/v1/pm/threads/{tid}/clear", handle_clear_thread)
    app.router.add_post("/api/v1/pm/forward", handle_forward_messages)
    app.router.add_post("/api/v1/pm/groups", handle_create_group)
    app.router.add_get("/api/v1/pm/groups/{tid}", handle_group_detail)
    app.router.add_post("/api/v1/pm/groups/{tid}/update", handle_group_update)
    app.router.add_post("/api/v1/pm/groups/{tid}/avatar", handle_group_avatar)
    app.router.add_get("/api/v1/pm/avatars/{filename}", handle_serve_pm_avatar)
    app.router.add_post("/api/v1/pm/groups/{tid}/invite", handle_group_invite)
    app.router.add_post("/api/v1/pm/invites/{iid}/decide", handle_invite_decide)
    app.router.add_post("/api/v1/pm/groups/{tid}/kick", lambda r: handle_group_kick_or_leave(r, is_leave=False))
    app.router.add_post("/api/v1/pm/groups/{tid}/leave", lambda r: handle_group_kick_or_leave(r, is_leave=True))
    app.router.add_post("/api/v1/pm/groups/{tid}/dissolve", handle_group_dissolve)
    app.router.add_post("/api/v1/pm/groups/{tid}/rpk", handle_group_rpk_upload)
    app.router.add_get("/api/v1/pm/groups/{tid}/rpk/{rpk_id}/download", handle_group_rpk_download)
    app.router.add_get("/api/v1/pm/share-candidates", handle_share_candidates)
    app.router.add_get("/api/admin/v1/pm/overview", handle_admin_pm_overview)
    app.router.add_post("/api/admin/v1/pm/action", handle_admin_pm_action)
