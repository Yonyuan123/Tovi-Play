#!/usr/bin/env python3
"""
Tovi Theme Store — Admin HTTP Routes & Official-Site Application Endpoints.
All RBAC, anti-escalation, brute-force, Watch QR re-auth, audit trail, rollback,
batch download (Super Admin only), and Super Admin console logic is strictly server-enforced.
"""
import asyncio
import base64
import io
import json
import os
import re
import shlex
import shutil
import tarfile
import tempfile
import time
import urllib.request
import zipfile

from aiohttp import web
from PIL import Image

import account_sanctions
import admin_security
import admin_store
import ai_assistant
import cos_sync
import credit_engine
import feedback_store
import qq_bot
import relay_health
import report_store
import rpk_engine
import rpk_routes
import safety_engine
import validator
import vision_safety
import watch_store

SAFE_READONLY_SHELL_BINS = {
    "ls", "df", "free", "uptime", "uname", "whoami", "date", "ps", "du", "wc", "tail", "head",
}


def _client_ip(request):
    xff = (request.headers.get("X-Forwarded-For") or "").strip()
    if xff:
        return xff.split(",")[0].strip()
    xri = (request.headers.get("X-Real-IP") or "").strip()
    if xri:
        return xri
    return str(request.remote or "127.0.0.1")


def _extract_admin_sid(request):
    hdr = (request.headers.get("X-Admin-Session") or "").strip()
    if hdr:
        return hdr
    auth = (request.headers.get("Authorization") or "").strip()
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return (request.cookies.get("tovi_admin_sid") or "").strip()


def _admin_headers(extra=None):
    h = {
        "X-Frame-Options": "DENY",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-store, no-cache, must-revalidate",
    }
    if extra:
        h.update(extra)
    return h


def register_admin_routes(app, ctx):
    """
    ctx is a dict of callables/references from server/app.py:
      storage_dir, web_dir, catalog_path, diy_index_path, public_base,
      load_catalog_items, load_diy_index, load_diy_state, save_diy_state,
      all_items_map, check_actor_auth, resolve_url_pair, write_json, read_json,
      compat_guide_data, get_force_update, set_force_update, build_item_dict
    """
    def _sd():
        return ctx["storage_dir"]()

    def _resolve_user_identity(ref, wmap=None):
        """Resolve any raw watch token / U_xxx publicId / ADM_xxx / OFFICIAL to real nickname + publicId + avatar."""
        raw = str(ref or "").strip().upper()
        if not raw:
            return {"nickname": "未知用户", "publicId": "", "token": "", "avatarUrl": ""}
        if raw == "OFFICIAL":
            return {"nickname": "Tovi工作室", "publicId": "OFFICIAL", "token": "OFFICIAL", "avatarUrl": f"{ctx['public_base']}/assets/logo_128.png"}
        if raw == "SAFETY_BOT":
            return {"nickname": "Tovi安全助手", "publicId": "SAFETY_BOT", "token": "SAFETY_BOT", "avatarUrl": f"{ctx['public_base']}/assets/logo_128.png"}
        if raw.startswith("ADM_"):
            adm = admin_store.get_admin_by_studio_id(_sd(), raw)
            return {
                "nickname": (adm.get("displayName") if adm else "") or "Tovi管理员",
                "publicId": raw,
                "token": raw,
                "avatarUrl": (adm.get("avatarUrl") if adm else "") or f"{ctx['public_base']}/assets/logo_128.png",
            }
        wm = wmap if wmap is not None else watch_store.load_watches_map(_sd())
        tok = watch_store.normalize_token(raw)
        if tok not in wm:
            resolved = watch_store.resolve_author_ref(_sd(), raw)
            if resolved and resolved in wm:
                tok = resolved
        w = wm.get(tok)
        if w:
            prof = watch_store._public_profile_view(w)
            pub = watch_store.public_id_for_token(_sd(), tok)
            nick = str(prof.get("nickname") or w.get("alias") or "").strip() or pub or tok
            av_u, _ = ctx["resolve_url_pair"](prof.get("avatarUrl") or "") if prof.get("avatarUrl") else ("", "")
            return {
                "nickname": nick,
                "publicId": pub,
                "token": tok,
                "avatarUrl": av_u or f"{ctx['public_base']}/api/v1/avatar/{pub}.png",
            }
        return {"nickname": raw, "publicId": raw if raw.startswith("U_") else "", "token": raw, "avatarUrl": ""}

    def _annotate_summary_users(summary_text, wmap):
        """Append real user nicknames next to bare U_... publicIds or known 8-char tokens in display summaries (without altering immutable audit chain)."""
        txt = str(summary_text or "")
        if not txt:
            return txt
        import re as _re
        def _rep_pub(m):
            pid = m.group(0)
            info = _resolve_user_identity(pid, wmap=wmap)
            if info["nickname"] and info["nickname"] != pid and info["nickname"] not in txt:
                return f"{info['nickname']} ({pid})"
            return pid
        txt = _re.sub(r"\bU_[A-Z0-9]{6,14}\b", _rep_pub, txt)
        def _rep_tok(m):
            tk = m.group(0)
            if tk in wmap:
                info = _resolve_user_identity(tk, wmap=wmap)
                if info["nickname"] and info["nickname"] != tk and info["nickname"] not in txt:
                    return f"{info['nickname']} ({tk})"
            return tk
        txt = _re.sub(r"\b[A-Z0-9]{8}\b", _rep_tok, txt)
        return txt

    def _require_admin(request):
        sid = _extract_admin_sid(request)
        ip = _client_ip(request)
        ua = request.headers.get("User-Agent", "")
        sess, rec, err = admin_store.verify_admin_session(_sd(), sid, ip, ua)
        if err or not sess or not rec:
            return None, None, None, web.json_response({"ok": False, "error": err or "未登录"}, status=401, headers=_admin_headers())
        return sid, sess, rec, None

    async def _require_super(request, signal_type="priv_probe", detail="尝试访问超级管理员专属接口"):
        sid, sess, rec, err_resp = _require_admin(request)
        if err_resp:
            return None, None, None, err_resp
        if rec.get("role") != "super_admin":
            enf = await admin_security.record_risk_and_enforce(_sd(), rec["adminId"], signal_type, detail=detail, ip=_client_ip(request))
            msg = "权限不足：仅超级管理员可执行此操作（该越权尝试已被安全引擎记录）"
            if enf.get("banned"):
                msg = enf.get("reason") or msg
            return None, None, None, web.json_response(
                {"ok": False, "error": msg, "riskAlert": True, "banned": bool(enf.get("banned"))},
                status=403,
                headers=_admin_headers(),
            )
        return sid, sess, rec, None

    def _check_qr_gate(sess, rec, action_kind):
        req_qr, qr_reason = admin_security.needs_watch_qr_reauth(_sd(), sess, rec, action_kind=action_kind)
        if req_qr:
            ch = admin_store.create_qr_challenge(_sd(), rec["adminId"], _extract_admin_sid_from_sess(sess), reason=qr_reason)
            return web.json_response(
                {"ok": False, "qrRequired": True, "error": qr_reason, **ch},
                status=428,
                headers=_admin_headers(),
            )
        return None

    def _extract_admin_sid_from_sess(sess):
        return sess.get("_sid", "")

    def _require_admin_with_sid(request):
        sid, sess, rec, err_resp = _require_admin(request)
        if sess is not None:
            sess["_sid"] = sid
        return sid, sess, rec, err_resp

    async def _enforce_ai_guardian(rec, action_kind, payload, request):
        """Invoke AI Behavior Guardian on high-risk admin actions; returns web.Response if vetoed/revoked, else None."""
        gres = await admin_security.ai_guard_admin_action(_sd(), rec, action_kind, payload, ip=_client_ip(request))
        if gres.get("blocked"):
            return web.json_response(
                {
                    "ok": False,
                    "aiGuardianBlocked": True,
                    "revoked": bool(gres.get("revoked")),
                    "banned": bool(gres.get("revoked")),
                    "decision": gres.get("decision"),
                    "severity": gres.get("severity") or "high",
                    "error": f"【Tovi AI 安全守卫已拦截】{gres.get('reason')}",
                    "suggestion": gres.get("suggestion") or "",
                },
                status=403,
                headers=_admin_headers(),
            )
        return None

    async def _auto_refund_on_takedown(kind, item_id, reason, admin_rec, ip=""):
        """Automatically refund all paid buyers & claw back author assets whenever a violating work is taken down."""
        try:
            r = await credit_engine.admin_refund_work(
                _sd(), kind, item_id,
                reason=f"作品违规下架自动退款：{reason[:100]}",
                operator=admin_rec.get("adminId") or "auto_takedown",
            )
            if r.get("ok") and int(r.get("refundedBuyers") or 0) > 0:
                admin_store.append_audit(
                    _sd(), admin_rec["adminId"], admin_rec.get("displayName"), admin_rec["role"],
                    "credit_auto_refund", f"{kind}:{item_id}", item_id,
                    summary=(
                        f"下架自动退款 {kind}:{item_id}（退还 {r.get('refundedBuyers')} 人共 {r.get('totalRefunded')} Credit，"
                        f"扣作者 {r.get('totalClawback')}，平台垫付 {r.get('platformSubsidy', 0)}）"
                    ),
                    reason=reason, ip=ip, severity="warn",
                )
            return r
        except Exception as e:
            print(f"[admin_routes] auto refund error ({kind}:{item_id}): {e}")
            return None

    # ==================== 1. Official Website Application Endpoints ====================

    async def handle_apps_meta(request):
        return web.json_response({
            "ok": True,
            "badgeTypes": list(admin_store.APPLICABLE_BADGE_TYPES.values()),
            "subAdminRules": {
                "firstLoginWindowHours": 24,
                "loginIdLength": 16,
                "loginKeyLength": 32,
                "maxStandardBanHours": 144,
                "requiresWatchBind": True,
                "requiresQqEmail": True,
            },
        })

    async def handle_apps_submit(request):
        tok, _, err = ctx["check_actor_auth"](request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        kind = str(body.get("kind") or "").strip()
        ok, msg, app_obj = admin_store.submit_application(_sd(), kind, tok, body)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400)
        return web.json_response({"ok": True, "message": msg, "application": app_obj})

    async def handle_apps_mine(request):
        tok, _, err = ctx["check_actor_auth"](request)
        if err:
            return err
        items = admin_store.list_applications(_sd(), applicant_token=tok, for_admin=False)
        return web.json_response({"ok": True, "applications": items})

    # ==================== 2. Admin Panel HTML Entry ====================

    async def handle_admin_page(request):
        p = os.path.join(ctx["web_dir"], "admin.html")
        if not os.path.isfile(p):
            return web.Response(text="Admin panel not built", status=404)
        render_fn = ctx.get("render_html")
        if callable(render_fn):
            return web.Response(
                text=render_fn(p, request=request),
                content_type="text/html",
                charset="utf-8",
                headers=_admin_headers({"Cache-Control": "no-store, must-revalidate", "Vary": "User-Agent"}),
            )
        return web.FileResponse(p, headers=_admin_headers({"Content-Type": "text/html; charset=utf-8"}))

    # ==================== 3. Admin Login, Isolated MFA, QR Re-Auth & Appeals ====================

    async def handle_admin_login(request):
        ip = _client_ip(request)
        ua = request.headers.get("User-Agent", "")
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "请求格式错误"}, status=400, headers=_admin_headers())
        login_id = str(body.get("loginId") or "").strip().upper()
        login_key = str(body.get("loginKey") or "").strip()

        ok_rate, rate_msg, retry_sec = admin_security.check_login_rate(_sd(), ip, login_id)
        if not ok_rate:
            return web.json_response({"ok": False, "error": rate_msg, "retryAfter": retry_sec}, status=429, headers=_admin_headers())

        if len(login_id) != 16 or len(login_key) != 32:
            admin_security.record_login_failure(_sd(), ip, login_id)
            await admin_security.auth_fail_jitter()
            return web.json_response({"ok": False, "error": "登录 ID（16位）或登录密钥（32位）格式不正确"}, status=401, headers=_admin_headers())

        rec = admin_store.find_admin_by_login_id(_sd(), login_id)
        if not rec or not admin_store.verify_secret(login_id, rec.get("loginIdHash")) or not admin_store.verify_secret(login_key, rec.get("loginKeyHash")):
            locked = admin_security.record_login_failure(_sd(), ip, login_id)
            await admin_security.auth_fail_jitter()
            msg = "登录 ID 或 32 位登录密钥无效"
            if locked:
                msg += f"（失败过多，已触发安全锁 {max(1, locked // 60)} 分钟）"
            return web.json_response({"ok": False, "error": msg}, status=401, headers=_admin_headers())

        # Check ban / revoked / expired status
        banned, bmsg = admin_store.is_admin_banned(rec)
        if banned:
            can_appeal = (rec.get("status") == "banned" and rec.get("role") == "sub_admin")
            return web.json_response({
                "ok": False,
                "banned": True,
                "canAppeal": can_appeal,
                "adminId": rec.get("adminId") if can_appeal else "",
                "banInfo": rec.get("banInfo") if can_appeal else None,
                "error": bmsg,
            }, status=403, headers=_admin_headers())

        admin_security.clear_login_failures(_sd(), ip, login_id)

        # Check isolated Admin MFA (Email and/or 2FA)
        has_email = bool(rec.get("adminEmailVerified") and rec.get("adminEmail"))
        has_totp = bool(rec.get("adminTotpEnabled") and rec.get("adminTotpSecret"))
        if has_email or has_totp:
            ch = admin_store.create_login_challenge(_sd(), rec, ip, ua)
            return web.json_response({"ok": True, "mfaRequired": True, **ch}, headers=_admin_headers())

        sid = admin_store.create_admin_session(_sd(), rec["adminId"], ip, ua)
        fresh = admin_store.get_admin(_sd(), rec["adminId"])
        admin_store.append_audit(
            _sd(), rec["adminId"], fresh.get("displayName"), rec["role"],
            "admin_login", "session", rec["adminId"],
            summary=f"{fresh.get('displayName')} 登录管理后台",
            ip=ip,
        )
        return web.json_response({
            "ok": True,
            "mfaRequired": False,
            "sessionToken": sid,
            "admin": admin_store.public_admin_view(fresh, include_private=True),
        }, headers=_admin_headers())

    async def handle_admin_mfa_email_send(request):
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        cid = str(body.get("challengeId") or "").strip()
        ch = admin_store.get_login_challenge(_sd(), cid)
        if not ch or not ch.get("needEmail"):
            return web.json_response({"ok": False, "error": "验证会话已过期，请重新输入登录 ID 与密钥"}, status=400, headers=_admin_headers())
        rec = admin_store.get_admin(_sd(), ch["adminId"])
        if not rec or not rec.get("adminEmail"):
            return web.json_response({"ok": False, "error": "管理员未绑定后台专属邮箱"}, status=400, headers=_admin_headers())
        ok, msg, code = admin_store.create_admin_email_otp(_sd(), rec["adminId"], rec["adminEmail"], purpose="admin_login")
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=429, headers=_admin_headers())
        try:
            await asyncio.to_thread(
                admin_store.send_admin_smtp_mail,
                rec["adminEmail"],
                "【Tovi 管理后台】管理员登录邮箱验证码",
                f"管理员 {rec.get('displayName')} 您好：\n\n您正在登录 Tovi 个性主题商店高安全管理后台，独立后台邮箱验证码为：\n\n    {code}\n\n10 分钟内有效，请勿泄露给任何人。如非本人操作请立即联系超级管理员吊销密钥！\n",
            )
        except Exception as e:
            admin_store.rollback_admin_email_otp(_sd(), rec["adminId"], purpose="admin_login")
            return web.json_response({"ok": False, "error": f"邮件发送失败: {e}"}, status=502, headers=_admin_headers())
        return web.json_response({"ok": True, "message": "验证码已发送至后台专属 QQ 邮箱"}, headers=_admin_headers())

    async def handle_admin_mfa_verify(request):
        ip = _client_ip(request)
        ua = request.headers.get("User-Agent", "")
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        cid = str(body.get("challengeId") or "").strip()
        ch = admin_store.get_login_challenge(_sd(), cid)
        if not ch:
            return web.json_response({"ok": False, "error": "MFA 登录会话已过期，请重新登录"}, status=400, headers=_admin_headers())
        rec = admin_store.get_admin(_sd(), ch["adminId"])
        if not rec:
            return web.json_response({"ok": False, "error": "管理员账号不存在"}, status=404, headers=_admin_headers())
        banned, bmsg = admin_store.is_admin_banned(rec)
        if banned:
            return web.json_response({"ok": False, "error": bmsg, "banned": True}, status=403, headers=_admin_headers())

        if ch.get("needEmail"):
            ecode = str(body.get("emailCode") or "").strip()
            ok_e, msg_e, _ = admin_store.verify_admin_email_otp(_sd(), rec["adminId"], ecode, purpose="admin_login", expected_email=rec.get("adminEmail"))
            if not ok_e:
                await admin_security.auth_fail_jitter()
                return web.json_response({"ok": False, "error": msg_e}, status=401, headers=_admin_headers())
        if ch.get("needTotp"):
            tcode = str(body.get("totpCode") or "").strip()
            if not watch_store.verify_totp(rec.get("adminTotpSecret"), tcode):
                await admin_security.auth_fail_jitter()
                return web.json_response({"ok": False, "error": "后台专属 2FA 动态口令错误"}, status=401, headers=_admin_headers())

        admin_store.consume_login_challenge(_sd(), cid)
        sid = admin_store.create_admin_session(_sd(), rec["adminId"], ip, ua)
        fresh = admin_store.get_admin(_sd(), rec["adminId"])
        admin_store.append_audit(
            _sd(), rec["adminId"], fresh.get("displayName"), rec["role"],
            "admin_login_mfa", "session", rec["adminId"],
            summary=f"{fresh.get('displayName')} 通过独立 MFA 登录管理后台",
            ip=ip,
        )
        return web.json_response({
            "ok": True,
            "sessionToken": sid,
            "admin": admin_store.public_admin_view(fresh, include_private=True),
        }, headers=_admin_headers())

    async def handle_admin_logout(request):
        sid = _extract_admin_sid(request)
        if sid:
            admin_store.revoke_admin_session(_sd(), sid)
        return web.json_response({"ok": True}, headers=_admin_headers())

    async def handle_admin_me(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        # Record session anomaly if both IP subnet and UA jumped
        if sess.get("ipShifted") and sess.get("uaShifted"):
            await admin_security.record_risk_and_enforce(_sd(), rec["adminId"], "session_anomaly", detail="IP段与设备指纹同时跳变", ip=_client_ip(request))
        is_super = (rec.get("role") == "super_admin")
        now = int(time.time())
        qr_grace_rem = max(0, admin_security.QR_GRACE_SEC - (now - int(sess.get("qrVerifiedAt") or 0))) if sess.get("qrVerifiedAt") else 0
        return web.json_response({
            "ok": True,
            "admin": admin_store.public_admin_view(rec, include_private=True),
            "permissions": {
                "reviewDevApps": True,
                "reviewAdminApps": is_super,
                "takedownWorks": True,
                "restoreWorks": is_super,
                "batchDownload": is_super,
                "rollbackAudit": is_super,
                "manageAdmins": is_super,
                "reviewAppeals": is_super,
                "serverConsole": is_super,
                "officialStudio": is_super,
                "publishAnnouncement": is_super,
            },
            "session": {
                "ip": sess.get("currentIp") or sess.get("ip"),
                "qrGraceRemainingSec": qr_grace_rem,
                "expiresAt": sess.get("expiresAt"),
            },
        }, headers=_admin_headers())

    async def handle_admin_qr_challenge(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            body = {}
        ch = admin_store.create_qr_challenge(_sd(), rec["adminId"], sid, reason=str(body.get("reason") or "手动测试手表扫码身份核验"))
        return web.json_response({"ok": True, **ch}, headers=_admin_headers())

    async def handle_admin_qr_verify(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        qcid = str(body.get("qrChallengeId") or "").strip()
        payload = str(body.get("scannedPayload") or "").strip()
        method = str(body.get("scanMethod") or "").strip()
        ok, msg, is_suspicious = admin_store.verify_qr_challenge(_sd(), qcid, rec["adminId"], sid, payload, scan_method=method)
        if not ok:
            if is_suspicious:
                await admin_security.record_risk_and_enforce(_sd(), rec["adminId"], "qr_bypass_attempt", detail=msg, ip=_client_ip(request))
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "watch_qr_verified", "session", rec["adminId"],
            summary="通过摄像头扫描绑定手表二维码完成身份复核",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": msg, "qrGraceSec": admin_security.QR_GRACE_SEC}, headers=_admin_headers())

    async def handle_admin_appeal_submit(request):
        ip = _client_ip(request)
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        login_id = str(body.get("loginId") or "").strip().upper()
        login_key = str(body.get("loginKey") or "").strip()
        reason = str(body.get("reason") or "").strip()
        rec = admin_store.find_admin_by_login_id(_sd(), login_id)
        if not rec or not admin_store.verify_secret(login_key, rec.get("loginKeyHash")):
            await admin_security.auth_fail_jitter()
            return web.json_response({"ok": False, "error": "管理员凭据校验失败，无法提交申诉"}, status=401, headers=_admin_headers())
        ok, msg, ap = admin_store.submit_appeal(_sd(), rec["adminId"], reason)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "submit_ban_appeal", "appeal", ap["id"],
            summary=f"被封禁子管理员提交解封申诉: {reason[:60]}",
            ip=ip,
        )
        return web.json_response({"ok": True, "message": msg, "appeal": ap}, headers=_admin_headers())

    # ==================== 4. Isolated Admin Security Settings ====================

    async def handle_admin_email_send(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        em = str(body.get("email") or "").strip().lower()
        ok, msg, code = admin_store.create_admin_email_otp(_sd(), rec["adminId"], em, purpose="bind")
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        try:
            await asyncio.to_thread(
                admin_store.send_admin_smtp_mail,
                em,
                "【Tovi 管理后台】绑定后台专属 QQ 邮箱验证码",
                f"管理员 {rec.get('displayName')} 您好：\n\n您正在绑定 Tovi 管理后台专属 QQ 邮箱（与官网个人中心完全隔离），验证码为：\n\n    {code}\n\n10 分钟内有效。绑定后每次登录后台都将强制验证此邮箱。\n",
            )
        except Exception as e:
            admin_store.rollback_admin_email_otp(_sd(), rec["adminId"], purpose="bind")
            return web.json_response({"ok": False, "error": f"邮件发送失败: {e}"}, status=502, headers=_admin_headers())
        return web.json_response({"ok": True, "message": "验证码已发送至该 QQ 邮箱"}, headers=_admin_headers())

    async def handle_admin_email_verify(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        em = str(body.get("email") or "").strip().lower()
        code = str(body.get("code") or "").strip()
        ok, msg, verified_em = admin_store.verify_admin_email_otp(_sd(), rec["adminId"], code, purpose="bind", expected_email=em)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        adm = admin_store.bind_admin_email(_sd(), rec["adminId"], verified_em)
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "bind_admin_email", "admin", rec["adminId"],
            summary=f"绑定独立后台 QQ 邮箱 {watch_store._mask_email(verified_em)}",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": "后台专属 QQ 邮箱绑定成功", "admin": adm}, headers=_admin_headers())

    async def handle_admin_2fa_setup(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        res = admin_store.setup_admin_totp(_sd(), rec["adminId"])
        qr_data_url = ""
        try:
            import qrcode
            qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=5, border=2)
            qr.add_data(res["otpauthUri"])
            qr.make(fit=True)
            img = qr.make_image(fill_color="#111115", back_color="#FFFFFF").convert("RGB")
            buf = io.BytesIO()
            img.save(buf, format="PNG", optimize=True)
            qr_data_url = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
        except Exception:
            qr_data_url = ""
        return web.json_response({"ok": True, "qrDataUrl": qr_data_url, **res}, headers=_admin_headers())

    async def handle_admin_2fa_confirm(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ok, msg, adm = admin_store.confirm_admin_totp(_sd(), rec["adminId"], body.get("code") or "")
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "enable_admin_2fa", "admin", rec["adminId"],
            summary="启用独立后台 2FA 动态口令（ToviAdmin）",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": msg, "admin": adm}, headers=_admin_headers())

    async def handle_admin_2fa_disable(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ok, msg, adm = admin_store.disable_admin_totp(_sd(), rec["adminId"], body.get("code") or "")
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "disable_admin_2fa", "admin", rec["adminId"],
            summary="关闭独立后台 2FA 动态口令",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "message": msg, "admin": adm}, headers=_admin_headers())

    async def handle_admin_rotate_key(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        qr_resp = _check_qr_gate(sess, rec, "rotate_key")
        if qr_resp:
            return qr_resp
        adm, new_key = admin_store.rotate_admin_credentials(_sd(), rec["adminId"])
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "rotate_login_key", "admin", rec["adminId"],
            summary="主动轮换 32 位后台登录密钥",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "newLoginKey": new_key, "admin": adm}, headers=_admin_headers())

    # ==================== 5. Overview Dashboard ====================

    async def handle_admin_overview(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        is_super = rec.get("role") == "super_admin"
        amap = ctx["all_items_map"]()
        all_list = list(amap.values())
        theme_only = [x for x in all_list if x.get("store") != "rpk" and not str(x.get("id") or "").startswith("rpk_")]
        pub_no_diy = sum(1 for x in theme_only if x.get("visibility", "public") == "public" and x.get("category") != "diy")
        pub_diy = sum(1 for x in theme_only if x.get("visibility", "public") == "public" and x.get("category") == "diy")
        priv_cnt = sum(1 for x in theme_only if x.get("visibility", "public") != "public")
        quar = [x for x in admin_store.list_takedowns(_sd(), include_restored=False) if not str(x.get("id") or "").startswith("rpk_")]
        dev_pending = admin_store.list_applications(_sd(), kind="developer_badge", status="pending", for_admin=True)
        adm_pending = admin_store.list_applications(_sd(), kind="sub_admin", status="pending", for_admin=True) if is_super else []
        appeals_pending = admin_store.list_appeals(_sd(), status="pending") if is_super else []
        admins = admin_store.list_admins(_sd())
        chain = admin_store.verify_audit_chain(_sd())
        recent_audit = admin_store.list_audit_logs(_sd(), limit=12, admin_id="" if is_super else rec["adminId"])
        watches = watch_store.load_watches_map(_sd())
        rpk_st = rpk_engine.load_rpk_state(_sd())
        all_rpks_list = list((rpk_st.get("apps") or {}).values())
        pending_rpks = list((rpk_st.get("pending") or {}).values())
        quar_updates = [q for q in (rpk_st.get("quarantine") or {}).values() if q.get("status") == "quarantined"]
        pub_rpks = [a for a in all_rpks_list if a.get("status", "published") == "published"]
        takedown_rpks = [a for a in all_rpks_list if a.get("status", "published") != "published"]
        stats_map = watch_store.get_all_stats(_sd())
        cmap = watch_store.get_comments_map(_sd())
        rpk_dls = sum(int((stats_map.get(str(a.get("id") or "")) or {}).get("downloads") or 0) for a in all_rpks_list)
        rpk_likes = sum(int((stats_map.get(str(a.get("id") or "")) or {}).get("likes") or 0) for a in all_rpks_list)
        rpk_urges = sum(int((stats_map.get(str(a.get("id") or "")) or {}).get("urgeCount") or 0) for a in all_rpks_list)
        rpk_cmts = sum(len(cmap.get(str(a.get("id") or "")) or []) for a in all_rpks_list)
        return web.json_response({
            "ok": True,
            "stats": {
                "liveWorks": len(theme_only),
                "publicWorks": pub_no_diy + pub_diy,
                "publicLobbyNoDiy": pub_no_diy,
                "publicDiy": pub_diy,
                "privateWorks": priv_cnt,
                "quarantinedWorks": len(quar),
                "pendingDevApps": len(dev_pending),
                "pendingAdminApps": len(adm_pending),
                "pendingAppeals": len(appeals_pending),
                "totalRpkApps": len(all_rpks_list),
                "publishedRpkApps": len(pub_rpks),
                "takedownRpkApps": len(takedown_rpks),
                "pendingRpkApps": len(pending_rpks),
                "quarantinedUpdates": len(quar_updates),
                "rpkTotalDownloads": rpk_dls,
                "rpkTotalLikes": rpk_likes,
                "rpkTotalUrges": rpk_urges,
                "rpkTotalComments": rpk_cmts,
                "aiTraceCount": len(rpk_st.get("aiTraces") or []),
                "relaxedReviewMode": bool((rpk_st.get("settings") or {}).get("relaxedReviewMode")),
                "totalUsers": len(watches),
                "activeAdmins": sum(1 for x in admins if x.get("status") == "active"),
                "pendingFirstLoginAdmins": sum(1 for x in admins if x.get("status") == "pending_first_login"),
                "bannedAdmins": sum(1 for x in admins if x.get("status") == "banned"),
                "auditCount": chain.get("count", 0),
                "auditChainOk": bool(chain.get("ok")),
                "forceUpdate": bool(ctx["get_force_update"]()),
                "cosHealthy": bool(cos_sync.is_cos_healthy_nonblocking()) if hasattr(cos_sync, "is_cos_healthy_nonblocking") else True,
                "aiHealth": safety_engine.get_ai_health_stats(),
            },
            "recentAudit": recent_audit,
        }, headers=_admin_headers())

    # ==================== 6. Works Moderation, Takedown, Restore & Super-Admin Batch Download ====================

    def _remove_item_from_pool(item_id):
        """Remove item from catalog / diy / community and return (source_kind, raw_item)."""
        # 1. Community
        c_items = watch_store.load_community_items(_sd())
        for idx, it in enumerate(c_items):
            if str(it.get("id")) == str(item_id):
                removed = c_items.pop(idx)
                watch_store.save_community_items(_sd(), c_items)
                return "community", removed
        # 2. DIY
        diy_items, next_rk = ctx["load_diy_state"]()
        for idx, it in enumerate(diy_items):
            if str(it.get("id")) == str(item_id):
                removed = diy_items.pop(idx)
                ctx["save_diy_state"](diy_items, next_rk)
                return "diy", removed
        # 3. Catalog
        cat_data = ctx["read_json"](ctx["catalog_path"](), {"items": []})
        cat_items = list(cat_data.get("items") or [])
        for idx, it in enumerate(cat_items):
            if str(it.get("id")) == str(item_id):
                removed = cat_items.pop(idx)
                cat_data["items"] = cat_items
                cat_data["updatedAt"] = int(time.time())
                ctx["write_json"](ctx["catalog_path"](), cat_data)
                return "catalog", removed
        return "", None

    def _restore_item_to_pool(source_kind, raw_item):
        iid = str(raw_item.get("id") or "")
        if source_kind == "community":
            c_items = watch_store.load_community_items(_sd())
            if not any(str(x.get("id")) == iid for x in c_items):
                c_items.insert(0, raw_item)
                watch_store.save_community_items(_sd(), c_items)
            return True
        if source_kind == "diy":
            diy_items, next_rk = ctx["load_diy_state"]()
            if not any(str(x.get("id")) == iid for x in diy_items):
                diy_items.insert(0, raw_item)
                ctx["save_diy_state"](diy_items, next_rk)
            return True
        if source_kind == "catalog":
            cat_data = ctx["read_json"](ctx["catalog_path"](), {"items": []})
            cat_items = list(cat_data.get("items") or [])
            if not any(str(x.get("id")) == iid for x in cat_items):
                cat_items.insert(0, raw_item)
                cat_data["items"] = cat_items
                cat_data["updatedAt"] = int(time.time())
                ctx["write_json"](ctx["catalog_path"](), cat_data)
            return True
        return False

    def _enrich_admin_comment(c, iid, item_obj, by_id, wmap):
        raw_tok = watch_store.normalize_token(c.get("token"))
        pub_id = watch_store.public_id_for_token(_sd(), raw_tok) if raw_tok else str(c.get("authorToken") or "OFFICIAL")
        w = wmap.get(raw_tok) if raw_tok else None
        prof = watch_store._public_profile_view(w) if w else {}
        nick = (prof.get("nickname") if prof.get("hasCustomNickname") else "") or str(c.get("author") or prof.get("nickname") or "表友")
        av_raw = str(prof.get("avatarUrl") or c.get("avatarUrl") or "").strip()
        av_u, _ = ctx["resolve_url_pair"](av_raw) if (av_raw and not av_raw.startswith("/assets/")) else (f"{ctx['public_base']}{av_raw}" if av_raw.startswith("/assets/") else "", "")
        if not av_u:
            av_u = f"{ctx['public_base']}/api/v1/avatar/{pub_id}.png"
        badge = watch_store.get_badge_info(_sd(), raw_tok or pub_id)
        item_owner = watch_store.normalize_token((item_obj or {}).get("ownerToken"))
        is_work_author = bool(raw_tok and item_owner and raw_tok == item_owner)
        prev_u, _ = ctx["resolve_url_pair"]((item_obj or {}).get("previewUrl") or "") if item_obj else ("", "")
        reply_to_id = str(c.get("replyToId") or "").strip()
        root_id = str(c.get("rootId") or "").strip()
        parent = by_id.get(reply_to_id) or (by_id.get(root_id) if root_id and root_id != c.get("id") else None)
        is_reply = bool(reply_to_id or (root_id and root_id != c.get("id")))
        reply_to_author = str(c.get("replyToAuthor") or (parent.get("author") if parent else "") or "").strip()
        reply_to_snippet = str((parent.get("text") if parent else "") or "").strip()[:60]
        cts = int(c.get("createdAt") or 0)
        return {
            "id": c.get("id"),
            "itemId": iid,
            "itemName": (item_obj or {}).get("name") or iid,
            "itemCategory": (item_obj or {}).get("category") or "",
            "itemPreviewUrl": prev_u or f"{ctx['public_base']}/assets/logo_128.png",
            "author": nick,
            "authorToken": pub_id,
            "avatarUrl": av_u,
            "authorBadge": badge,
            "isWorkAuthor": is_work_author,
            "text": str(c.get("text") or ""),
            "createdAt": cts,
            "createdAtText": admin_store._fmt_ts(cts) if cts else "未知时间",
            "isReply": is_reply,
            "rootId": root_id,
            "replyToId": reply_to_id,
            "replyToAuthor": reply_to_author,
            "replyToSnippet": reply_to_snippet,
        }

    async def handle_admin_work_detail(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        iid = request.match_info.get("item_id", "").strip()
        amap = ctx["all_items_map"]()
        raw_it = amap.get(iid)
        quarantined = False
        td_info = None
        if not raw_it:
            td = admin_store.get_takedown(_sd(), iid)
            if td and td.get("item"):
                raw_it = td["item"]
                quarantined = not bool(td.get("restored"))
                td_info = {
                    "reason": td.get("reason"),
                    "adminName": td.get("adminName"),
                    "takenDownAtText": td.get("takenDownAtText"),
                    "sourceKind": td.get("sourceKind"),
                }
        if not raw_it:
            return web.json_response({"ok": False, "error": "作品不存在"}, status=404, headers=_admin_headers())
        stats_map = watch_store.get_all_stats(_sd())
        wmap = watch_store.load_watches_map(_sd())
        cmap = watch_store.get_comments_map(_sd())
        item_view = ctx["compact_item"](raw_it, stats_map=stats_map, watches_map=wmap, comments_map=cmap)
        raw_cmts = list(cmap.get(iid) or [])
        by_id = {x.get("id"): x for x in raw_cmts if isinstance(x, dict) and x.get("id")}
        cmts = [_enrich_admin_comment(c, iid, raw_it, by_id, wmap) for c in raw_cmts if isinstance(c, dict)]
        cmts.sort(key=lambda c: int(c.get("createdAt") or 0), reverse=True)
        fb = watch_store.get_item_feedback(_sd(), iid)
        scaled_320 = f"{ctx['public_base']}/api/v1/dial-scaled/320x360/{iid}.zip" if int(item_view.get("resType") or 0) == 9 and not item_view.get("isCombo") else ""
        return web.json_response({
            "ok": True,
            "item": item_view,
            "quarantined": quarantined,
            "takedownInfo": td_info,
            "comments": cmts[:80],
            "compatSummary": fb,
            "scaled320Url": scaled_320,
        }, headers=_admin_headers())

    async def handle_admin_works_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        mode = (request.query.get("mode") or "live").strip()
        store = (request.query.get("store") or "theme").strip().lower()
        cat = (request.query.get("category") or "all").strip()
        vis = (request.query.get("visibility") or "all").strip()
        sort_by = (request.query.get("sort") or "latest").strip()
        q = (request.query.get("q") or "").strip().lower()
        try:
            page = max(1, int(request.query.get("page") or 1))
            page_size = min(60, max(1, int(request.query.get("pageSize") or 20)))
        except ValueError:
            page, page_size = 1, 20

        if mode == "quarantine":
            qlist = admin_store.list_takedowns(_sd(), include_restored=False)
            if store == "theme":
                qlist = [x for x in qlist if not str(x.get("id") or "").startswith("rpk_")]
            elif store == "rpk":
                qlist = [x for x in qlist if str(x.get("id") or "").startswith("rpk_")]
            if q:
                qlist = [x for x in qlist if q in (str(x.get("id")) + " " + str((x.get("item") or {}).get("name")) + " " + str(x.get("reason"))).lower()]
            total = len(qlist)
            total_pages = max(1, (total + page_size - 1) // page_size)
            chunk = qlist[(page - 1) * page_size:page * page_size]
            return web.json_response({"ok": True, "mode": "quarantine", "store": store, "total": total, "page": page, "totalPages": total_pages, "items": chunk}, headers=_admin_headers())

        stats_map = watch_store.get_all_stats(_sd())
        wmap = watch_store.load_watches_map(_sd())
        cmap = watch_store.get_comments_map(_sd())
        raw_pool = list(ctx["all_items_map"]().values())
        if store == "theme":
            pool = [it for it in raw_pool if it.get("store") != "rpk" and not str(it.get("id") or "").startswith("rpk_")]
        elif store == "rpk":
            pool = [it for it in raw_pool if it.get("store") == "rpk" or str(it.get("id") or "").startswith("rpk_")]
        else:
            pool = raw_pool

        vis_counts = {"all": len(pool), "public": 0, "private": 0}
        cat_counts = {}
        for it in pool:
            is_pub = it.get("visibility", "public") == "public"
            if is_pub:
                vis_counts["public"] += 1
            else:
                vis_counts["private"] += 1
            if vis == "public" and not is_pub:
                continue
            if vis == "private" and is_pub:
                continue
            ck = str(it.get("category") or "other")
            cat_counts[ck] = cat_counts.get(ck, 0) + 1

        filtered = []
        for it in pool:
            is_pub = it.get("visibility", "public") == "public"
            if vis == "public" and not is_pub:
                continue
            if vis == "private" and is_pub:
                continue
            if cat and cat != "all" and str(it.get("category") or "") != cat:
                continue
            if q:
                hay = f"{it.get('id','')} {it.get('name','')} {it.get('author','')} {it.get('resKey','')}".lower()
                if q not in hay:
                    continue
            filtered.append(it)

        if sort_by == "downloads":
            filtered.sort(key=lambda x: int((stats_map.get(x["id"]) or {}).get("downloads") or 0), reverse=True)
        elif sort_by == "likes":
            filtered.sort(key=lambda x: int((stats_map.get(x["id"]) or {}).get("likes") or 0), reverse=True)
        else:
            filtered.sort(key=lambda x: int(x.get("createdAt") or 0), reverse=True)

        total = len(filtered)
        total_pages = max(1, (total + page_size - 1) // page_size)
        page = min(page, total_pages)
        chunk = [ctx["compact_item"](x, stats_map=stats_map, watches_map=wmap, comments_map=cmap) for x in filtered[(page - 1) * page_size:page * page_size]]
        return web.json_response({
            "ok": True,
            "mode": "live",
            "total": total,
            "page": page,
            "totalPages": total_pages,
            "counts": {"visibility": vis_counts, "category": cat_counts},
            "items": chunk,
        }, headers=_admin_headers())

    async def handle_admin_work_takedown(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        item_id = request.match_info.get("item_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        reason = str(body.get("reason") or "").strip()
        if len(reason) < 4:
            return web.json_response({"ok": False, "error": "下架作品必须填写明确的下架理由（不少于 4 字）"}, status=400, headers=_admin_headers())

        # Watch QR check if high velocity / elevated risk
        qr_resp = _check_qr_gate(sess, rec, "takedown")
        if qr_resp:
            return qr_resp

        # AI Behavior Guardian Veto check
        g_resp = await _enforce_ai_guardian(rec, "takedown_work", {"itemId": item_id, "reason": reason}, request)
        if g_resp:
            return g_resp

        # Velocity monitor for sub-admin
        if rec.get("role") == "sub_admin":
            vel = admin_security.check_sub_admin_takedown_velocity(_sd(), rec["adminId"])
            if vel >= 6:
                enf = await admin_security.record_risk_and_enforce(
                    _sd(), rec["adminId"], "mass_takedown",
                    detail=f"10 分钟内尝试下架超过 {vel} 个作品（当前目标 {item_id}）",
                    ip=_client_ip(request),
                )
                if enf.get("banned"):
                    return web.json_response({"ok": False, "error": enf.get("reason"), "banned": True}, status=403, headers=_admin_headers())

        src_kind, removed = _remove_item_from_pool(item_id)
        if not removed:
            return web.json_response({"ok": False, "error": "作品不存在或已被下架"}, status=404, headers=_admin_headers())

        admin_store.record_takedown(_sd(), removed, src_kind, reason, rec["adminId"], rec.get("displayName"))
        ref_res = await _auto_refund_on_takedown("theme", item_id, reason, rec, ip=_client_ip(request))
        ref_msg = f"；并已自动全额退还 {ref_res.get('refundedBuyers')} 位买方共 {ref_res.get('totalRefunded')} Credit" if (ref_res and int(ref_res.get("refundedBuyers") or 0) > 0) else ""

        # Automatically notify author's message center!
        own_tok = watch_store.normalize_token(removed.get("ownerToken"))
        if own_tok:
            try:
                watch_store.push_notification(
                    _sd(), own_tok, "system",
                    rec.get("studioAccountId") or "OFFICIAL",
                    rec.get("displayName") or "Tovi管理团队",
                    item_id=str(item_id),
                    item_name=str(removed.get("name") or item_id),
                    snippet=f"您的作品「{removed.get('name') or item_id}」已被下架，理由：{reason[:80]}",
                    body=f"您好，您的作品「{removed.get('name') or item_id}」（ID: {item_id}）经 Tovi 管理团队审核已被下架处理。\n\n【下架理由】\n{reason}\n\n【操作管理员】{rec.get('displayName')}\n如对处理结果有异议，请联系 Tovi 官方工作室核查。",
                )
            except Exception:
                pass

        aud = admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "takedown_work", "work", item_id,
            summary=f"下架作品「{removed.get('name') or item_id}」({src_kind})",
            reason=reason,
            ip=_client_ip(request),
            reversible=True,
            rollback_data={"sourceKind": src_kind, "itemId": item_id, "ownerToken": own_tok, "itemName": removed.get("name") or item_id},
            severity="warn",
        )
        return web.json_response({"ok": True, "message": "作品已下架并通知作者消息中心" + ref_msg, "auditId": aud["id"], "refund": ref_res}, headers=_admin_headers())

    async def handle_admin_work_restore(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试恢复已下架作品")
        if err_resp:
            return err_resp
        item_id = request.match_info.get("item_id", "").strip()
        td = admin_store.get_takedown(_sd(), item_id)
        if not td or td.get("restored"):
            return web.json_response({"ok": False, "error": "隔离区中未找到该作品或已恢复"}, status=404, headers=_admin_headers())
        _restore_item_to_pool(td["sourceKind"], td["item"])
        admin_store.mark_takedown_restored(_sd(), item_id, by_name=rec.get("displayName"))
        own_tok = watch_store.normalize_token((td.get("item") or {}).get("ownerToken"))
        if own_tok:
            try:
                watch_store.push_notification(
                    _sd(), own_tok, "system", "OFFICIAL", "Tovi工作室",
                    item_id=item_id, item_name=(td.get("item") or {}).get("name") or item_id,
                    snippet=f"您的作品「{(td.get('item') or {}).get('name') or item_id}」已由超级管理员恢复上架。",
                )
            except Exception:
                pass
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "restore_work", "work", item_id,
            summary=f"恢复已下架作品「{(td.get('item') or {}).get('name') or item_id}」",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": "作品已恢复上架"}, headers=_admin_headers())

    async def handle_admin_batch_download(request):
        """Super Admin ONLY: package selected works into a single ZIP stream."""
        sid, sess, rec, err_resp = await _require_super(request, "batch_dl_probe", "子管理员越权尝试批量下载全站作品")
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ids = [str(x).strip() for x in (body.get("itemIds") or []) if str(x).strip()][:30]
        if not ids:
            return web.json_response({"ok": False, "error": "请至少选择 1 个作品"}, status=400, headers=_admin_headers())

        amap = ctx["all_items_map"]()

        def _pack_bundle():
            buf = io.BytesIO()
            manifest = []
            with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_STORED) as zout:
                for iid in ids:
                    it = amap.get(iid)
                    if not it:
                        continue
                    raw_b = None
                    cat = str(it.get("category") or "dial")
                    rkey = str(it.get("resKey") or "")
                    for cand in (
                        os.path.join(_sd(), "z", cat, f"{rkey}.zip"),
                        os.path.join(_sd(), "z", "comm", f"{rkey}.zip"),
                        os.path.join(_sd(), "z", "diy", f"{rkey}.zip"),
                        os.path.join(_sd(), "z", "dial", f"{rkey}.zip"),
                    ):
                        if rkey and os.path.isfile(cand):
                            raw_b = open(cand, "rb").read()
                            break
                    if not raw_b:
                        p_u, fb_u = ctx["resolve_url_pair"](it.get("resUrl") or "")
                        for u in (p_u, fb_u):
                            if not u or not u.startswith("http"):
                                continue
                            try:
                                req = urllib.request.Request(u, headers={"User-Agent": "ToviSuperAdminBatch/1.0"})
                                with urllib.request.urlopen(req, timeout=15) as r:
                                    raw_b = r.read()
                                if raw_b and len(raw_b) > 20:
                                    break
                            except Exception:
                                continue
                    if raw_b:
                        safe_nm = re.sub(r"[^A-Za-z0-9_\-]", "_", iid)
                        zout.writestr(f"{safe_nm}_{cat}.zip", raw_b)
                        manifest.append({"id": iid, "name": it.get("name"), "category": cat, "bytes": len(raw_b)})
                zout.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8"))
            return buf.getvalue(), len(manifest)

        zip_bytes, packed_cnt = await asyncio.to_thread(_pack_bundle)
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "batch_download_works", "work", ",".join(ids[:6]),
            summary=f"超级管理员批量打包下载 {packed_cnt}/{len(ids)} 个作品",
            ip=_client_ip(request), severity="warn",
        )
        return web.Response(
            body=zip_bytes,
            headers=_admin_headers({
                "Content-Type": "application/zip",
                "Content-Disposition": f'attachment; filename="tovi_batch_{int(time.time())}.zip"',
            }),
        )

    async def handle_admin_comments_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        q = (request.query.get("q") or "").strip().lower()
        store_filter = (request.query.get("store") or "all").strip().lower()
        only_replies = (request.query.get("onlyReplies") or "") in ("1", "true")
        try:
            page = max(1, int(request.query.get("page") or 1))
            page_size = min(60, max(1, int(request.query.get("pageSize") or 25)))
        except ValueError:
            page, page_size = 1, 25

        cmap = watch_store.get_comments_map(_sd())
        amap = dict(ctx["all_items_map"]())
        try:
            for _rk_id, _rk_obj in (rpk_engine.load_rpk_state(_sd()).get("apps") or {}).items():
                if _rk_id not in amap:
                    amap[_rk_id] = _rk_obj
        except Exception:
            pass
        wmap = watch_store.load_watches_map(_sd())
        all_rows = []
        reply_cnt = 0
        for iid, arr in (cmap or {}).items():
            is_rpk_item = str(iid or "").startswith("rpk_")
            if store_filter == "theme" and is_rpk_item:
                continue
            if store_filter == "rpk" and not is_rpk_item:
                continue
            item_obj = amap.get(iid)
            if not item_obj:
                td = admin_store.get_takedown(_sd(), iid)
                item_obj = (td or {}).get("item")
            by_id = {x.get("id"): x for x in (arr or []) if isinstance(x, dict) and x.get("id")}
            for c in (arr or []):
                if not isinstance(c, dict):
                    continue
                enriched = _enrich_admin_comment(c, iid, item_obj, by_id, wmap)
                if enriched["isReply"]:
                    reply_cnt += 1
                if only_replies and not enriched["isReply"]:
                    continue
                if q:
                    hay = f"{iid} {enriched['itemName']} {enriched['author']} {enriched['authorToken']} {enriched['text']} {enriched['replyToAuthor']}".lower()
                    if q not in hay:
                        continue
                all_rows.append(enriched)
        all_rows.sort(key=lambda x: int(x.get("createdAt") or 0), reverse=True)
        total = len(all_rows)
        total_pages = max(1, (total + page_size - 1) // page_size)
        page = min(page, total_pages)
        chunk = all_rows[(page - 1) * page_size:page * page_size]
        return web.json_response({
            "ok": True,
            "total": total,
            "replyTotal": reply_cnt,
            "page": page,
            "totalPages": total_pages,
            "comments": chunk,
        }, headers=_admin_headers())

    async def handle_admin_comment_delete(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        iid = request.match_info.get("item_id", "").strip()
        cid = request.match_info.get("cid", "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        reason = str(body.get("reason") or "违反社区评论规范").strip()
        # Snapshot comment before deletion for Super Admin rollback
        cmap = watch_store.get_comments_map(_sd())
        orig = next((c for c in (cmap.get(iid) or []) if c.get("id") == cid), None)
        if not orig:
            return web.json_response({"ok": False, "error": "评论不存在"}, status=404, headers=_admin_headers())
        watch_store.delete_comment(_sd(), iid, cid, orig.get("authorToken") or "", admin_ok=True)
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "delete_comment", "comment", cid,
            summary=f"删除作品 {iid} 下评论「{str(orig.get('text') or '')[:30]}」",
            reason=reason, ip=_client_ip(request),
            reversible=True,
            rollback_data={"itemId": iid, "comment": orig},
            severity="warn",
        )
        return web.json_response({"ok": True, "message": "评论已删除并留痕"}, headers=_admin_headers())

    # ==================== 7. Applications Review Center ====================

    async def handle_admin_apps_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        kind = (request.query.get("kind") or "developer_badge").strip()
        status = (request.query.get("status") or "").strip()
        if kind == "sub_admin" and rec.get("role") != "super_admin":
            enf = await admin_security.record_risk_and_enforce(_sd(), rec["adminId"], "priv_probe", detail="子管理员尝试查看子管理员申请列表", ip=_client_ip(request))
            return web.json_response({"ok": False, "error": enf.get("reason") or "仅超级管理员可查看与审批管理员申请", "banned": bool(enf.get("banned"))}, status=403, headers=_admin_headers())
        items = admin_store.list_applications(_sd(), kind=kind, status=status, for_admin=True)
        return web.json_response({"ok": True, "applications": items}, headers=_admin_headers())

    async def handle_admin_app_review(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        app_id = request.match_info.get("app_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        decision = str(body.get("decision") or "").strip().lower()
        note = str(body.get("note") or "").strip()
        if decision not in ("approve", "reject"):
            return web.json_response({"ok": False, "error": "decision 必须为 approve 或 reject"}, status=400, headers=_admin_headers())

        app_rec = admin_store.get_application(_sd(), app_id)
        if not app_rec:
            return web.json_response({"ok": False, "error": "申请表不存在"}, status=404, headers=_admin_headers())

        # CRITICAL RBAC: Both super_admin & sub_admin can approve ordinary developer_badge (Tier 2~4),
        # ONLY super_admin can approve/reject sub_admin OR official_l1 (Tier 1 Official Certification)!
        is_official_l1 = (app_rec.get("kind") == "developer_badge" and (app_rec.get("badgeType") == "official_l1" or int(app_rec.get("badgeTier") or 0) == 1))
        if (app_rec.get("kind") == "sub_admin" or is_official_l1) and rec.get("role") != "super_admin":
            det_msg = f"子管理员越权尝试审批{'官方认证(1级)' if is_official_l1 else '管理员申请'} {app_id}"
            enf = await admin_security.record_risk_and_enforce(
                _sd(), rec["adminId"], "priv_probe",
                detail=det_msg,
                ip=_client_ip(request),
            )
            return web.json_response(
                {"ok": False, "error": enf.get("reason") or ("权限不足：1 级「官方认证」严格仅限超级管理员审批" if is_official_l1 else "权限不足：子管理员严禁审批管理员申请（已记录越权行为）"), "banned": bool(enf.get("banned"))},
                status=403, headers=_admin_headers(),
            )

        new_st = "approved" if decision == "approve" else "rejected"
        ok, msg, updated = admin_store.update_application_status(_sd(), app_id, new_st, rec["adminId"], rec.get("displayName"), note=note)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())

        applicant_tok = updated.get("applicantToken") or ""
        extra_resp = {}

        if updated["kind"] == "developer_badge":
            if decision == "approve":
                prev_badge = watch_store.get_badge_info(_sd(), applicant_tok)
                bdef = admin_store.APPLICABLE_BADGE_TYPES.get(updated.get("badgeType") or "")
                tier = int(bdef["tier"]) if bdef else int(updated.get("badgeTier") or 4)
                lbl = bdef["name"] if bdef else updated.get("badgeName") or "认证开发者"
                watch_store.set_user_badge(_sd(), applicant_tok, tier, label=lbl, desc=f"通过官方申请认证 · {lbl}")
                watch_store.push_notification(
                    _sd(), applicant_tok, "system",
                    rec.get("studioAccountId") or "OFFICIAL", rec.get("displayName") or "Tovi工作室",
                    snippet=f"恭喜！您的「{lbl}」开发者认证申请已通过审核，认证标签已生效。",
                    body=f"恭喜！您提交的「{lbl}」认证申请已由管理员 {rec.get('displayName')} 审批通过，您的主页、作品与评论区现已展示对应认证标识。\n\n审批备注：{note or '符合认证规范，欢迎共建 Tovi 生态！'}",
                )
                admin_store.append_audit(
                    _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
                    "review_dev_app_approve", "application", app_id,
                    summary=f"通过 {updated.get('applicantName')} 的「{lbl}」认证申请",
                    reason=note, ip=_client_ip(request),
                    reversible=True,
                    rollback_data={"applicantToken": applicant_tok, "prevBadge": prev_badge, "appId": app_id},
                )
            else:
                watch_store.push_notification(
                    _sd(), applicant_tok, "system",
                    rec.get("studioAccountId") or "OFFICIAL", rec.get("displayName") or "Tovi工作室",
                    snippet=f"您的「{updated.get('badgeName')}」认证申请暂未通过，原因：{note or '暂不符合条件'}",
                    body=f"您好，您提交的「{updated.get('badgeName')}」认证申请暂未通过审核。\n\n【驳回说明】\n{note or '请完善代表作品与材料后重新提交。'}",
                )
                admin_store.append_audit(
                    _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
                    "review_dev_app_reject", "application", app_id,
                    summary=f"驳回 {updated.get('applicantName')} 的「{updated.get('badgeName')}」认证申请",
                    reason=note, ip=_client_ip(request),
                )

        elif updated["kind"] == "sub_admin":
            ans = updated.get("answers") or {}
            qq_email = ans.get("qqEmail") or ""
            desired = ans.get("desiredAdminName") or updated.get("applicantName") or "Tovi管理员"
            if decision == "approve":
                adm_view, login_id, login_key = admin_store.create_admin_account(
                    _sd(),
                    role="sub_admin",
                    display_name=desired,
                    bound_watch_token=applicant_tok,
                    applicant_qq_email=qq_email,
                    created_by=rec["adminId"],
                    application_id=app_id,
                )
                portal_url = f"{ctx['public_base']}{admin_store.get_admin_entry_path(_sd())}"
                mail_ok = False
                mail_err = ""
                if qq_email:
                    try:
                        await asyncio.to_thread(
                            admin_store.send_admin_smtp_mail,
                            qq_email,
                            "【Tovi 个性主题商店】子管理员审批通过 · 专属后台地址与 16+32 登录凭据（24小时内有效）",
                            (
                                f"恭喜 {desired}！\n\n"
                                f"您提交的 Tovi Play【后台子管理员】申请已由超级管理员审批通过。\n"
                                f"系统已为您自动创建专属管理员账号（含官方管理员 SVG 认证标），并私密绑定您的申请手表。\n\n"
                                f"========================================\n"
                                f"专属后台面板地址（请勿外泄）：{portal_url}\n"
                                f"16位登录 ID ：{login_id}\n"
                                f"32位登录密钥：{login_key}\n"
                                f"========================================\n\n"
                                f"【极重要安全提示】\n"
                                f"1. 专属后台入口地址严禁向任何第三方传播或公开！\n"
                                f"2. 以上凭据仅在 24 小时内有效！若超过 24 小时未首次登录，系统将自动永久销毁该凭据，需重新申请。\n"
                                f"3. 首次登录后请立即在「后台安全设置」中绑定独立后台 QQ 邮箱与独立后台 2FA 动态口令。\n"
                                f"4. 后台全操作留痕并运行反提权安全引擎，请严格遵守社区治理规范。\n"
                            ),
                        )
                        mail_ok = True
                    except Exception as e:
                        mail_err = str(e)
                watch_store.push_notification(
                    _sd(), applicant_tok, "system", "OFFICIAL", "Tovi工作室",
                    snippet="恭喜！您的后台子管理员申请已通过，专属后台入口、16位登录ID与32位密钥已发至您的QQ邮箱（24小时内有效）。",
                    body="恭喜！您的后台子管理员申请已通过超级管理员审批。\n\n为保障后台隐蔽与安全，专属后台面板入口地址、16 位登录 ID 与 32 位登录密钥已一并发送至您在申请表中填写的 QQ 邮箱，请及时查收并在 24 小时内完成首次登录（逾期凭据将自动销毁）。",
                )
                admin_store.append_audit(
                    _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
                    "approve_sub_admin", "admin", adm_view["adminId"],
                    summary=f"审批通过子管理员 {desired}（邮箱发送={'成功' if mail_ok else '失败'}，24h首次登录倒计时已启动）",
                    reason=note, ip=_client_ip(request), severity="warn",
                )
                extra_resp = {
                    "createdAdmin": adm_view,
                    "emailSent": mail_ok,
                    "emailError": mail_err,
                    "oneTimeCredentials": {"portalUrl": portal_url, "loginId": login_id, "loginKey": login_key, "expiresHours": 24},
                }
            else:
                watch_store.push_notification(
                    _sd(), applicant_tok, "system", "OFFICIAL", "Tovi工作室",
                    snippet=f"您的后台子管理员申请暂未通过：{note or '暂不符合本期招募要求'}",
                    body=f"感谢您申请加入 Tovi 管理团队，本次申请暂未通过。\n\n【审批说明】\n{note or '暂不符合本期招募要求，欢迎后续继续参与社区建设。'}",
                )
                admin_store.append_audit(
                    _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
                    "reject_sub_admin", "application", app_id,
                    summary=f"驳回 {updated.get('applicantName')} 的子管理员申请",
                    reason=note, ip=_client_ip(request),
                )

        return web.json_response({"ok": True, "message": "审批已完成", "application": updated, **extra_resp}, headers=_admin_headers())

    # ==================== 8. Official Studio / Admin Account & Uploads ====================

    async def handle_admin_studio_get(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        if rec.get("role") == "super_admin":
            prof = admin_store.get_official_studio_profile(_sd())
            return web.json_response({
                "ok": True,
                "accountType": "official",
                "canRename": False,
                "profile": prof,
                "badge": watch_store.get_badge_info(_sd(), "OFFICIAL"),
            }, headers=_admin_headers())
        return web.json_response({
            "ok": True,
            "accountType": "sub_admin",
            "canRename": True,
            "profile": {
                "nickname": rec.get("displayName"),
                "bio": rec.get("bio") or "",
                "avatarUrl": rec.get("avatarUrl") or "",
                "studioAccountId": rec.get("studioAccountId"),
            },
            "badge": watch_store.get_badge_info(_sd(), rec.get("studioAccountId")),
        }, headers=_admin_headers())

    async def handle_admin_studio_update(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        target = str(body.get("target") or "").strip().lower()
        if target == "official" and rec.get("role") != "super_admin":
            enf = await admin_security.record_risk_and_enforce(_sd(), rec["adminId"], "identity_tamper", detail="子管理员尝试篡改 Tovi工作室 官方账号资料", ip=_client_ip(request))
            return web.json_response({"ok": False, "error": enf.get("reason") or "禁止篡改官方工作室账号", "banned": bool(enf.get("banned"))}, status=403, headers=_admin_headers())

        if rec.get("role") == "super_admin":
            if body.get("nickname") and str(body.get("nickname")).strip() != "Tovi工作室":
                return web.json_response({"ok": False, "error": "Tovi工作室官方名称已永久锁定，不可改名"}, status=400, headers=_admin_headers())
            prof = admin_store.update_official_studio_profile(
                _sd(), bio=body.get("bio"), avatar_url=body.get("avatarUrl"),
                cover_preset=body.get("coverPreset"), cover_url=body.get("coverUrl"),
            )
            admin_store.append_audit(
                _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
                "update_official_studio", "studio", "OFFICIAL",
                summary="更新 Tovi工作室 官方主页资料", ip=_client_ip(request),
            )
            return web.json_response({"ok": True, "message": "Tovi工作室资料已更新", "profile": prof}, headers=_admin_headers())

        ok, msg, adm = admin_store.update_admin_profile(
            _sd(), rec["adminId"],
            display_name=body.get("displayName"),
            avatar_url=body.get("avatarUrl"),
            bio=body.get("bio"),
        )
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], adm.get("displayName"), rec["role"],
            "update_admin_profile", "studio", rec.get("studioAccountId"),
            summary=f"更新子管理员账号资料（当前名称：{adm.get('displayName')}）", ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": msg, "admin": adm}, headers=_admin_headers())

    async def handle_admin_studio_avatar(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
            raw_b64 = str(body.get("imageBase64") or "")
            if "," in raw_b64:
                raw_b64 = raw_b64.split(",", 1)[1]
            raw = base64.b64decode(raw_b64)
            im = Image.open(io.BytesIO(raw)).convert("RGBA")
            im.thumbnail((256, 256), Image.Resampling.LANCZOS)
            out_buf = io.BytesIO()
            im.save(out_buf, "PNG", optimize=True)
            png_bytes = out_buf.getvalue()
        except Exception as e:
            return web.json_response({"ok": False, "error": f"头像图片解析失败: {e}"}, status=400, headers=_admin_headers())

        tag = "OFFICIAL" if rec.get("role") == "super_admin" else rec.get("studioAccountId")
        fn = f"admin_{tag}_{int(time.time())}.png"
        local_dir = os.path.join(_sd(), "p", "avatars")
        os.makedirs(local_dir, exist_ok=True)
        local_p = os.path.join(local_dir, fn)
        with open(local_p, "wb") as fp:
            fp.write(png_bytes)
        url = f"{ctx['public_base']}/p/avatars/{fn}"
        if cos_sync.cos_enabled():
            ok_c, c_url = await asyncio.to_thread(cos_sync.upload_file_to_cos, local_p, f"p/avatars/{fn}", "image/png")
            if ok_c and c_url:
                url = c_url
        if rec.get("role") == "super_admin":
            admin_store.update_official_studio_profile(_sd(), avatar_url=url)
        else:
            admin_store.update_admin_profile(_sd(), rec["adminId"], avatar_url=url)
        return web.json_response({"ok": True, "avatarUrl": cos_sync.sign_url_if_private(url)}, headers=_admin_headers())

    async def handle_admin_studio_upload(request):
        """Admin direct firmware-validated upload. Sub-admins are FORCED to use their own Admin Account attribution."""
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            reader = await request.multipart()
            fields = {}
            file_bytes = None
            file_name = "upload.zip"
            while True:
                part = await reader.next()
                if part is None:
                    break
                if part.name == "file":
                    file_name = part.filename or "upload.zip"
                    file_bytes = await part.read(decode=False)
                else:
                    fields[part.name] = (await part.text()).strip()
        except Exception as e:
            return web.json_response({"ok": False, "error": f"表单解析失败: {e}"}, status=400, headers=_admin_headers())

        if not file_bytes or len(file_bytes) < 32:
            return web.json_response({"ok": False, "error": "请上传有效的资源文件"}, status=400, headers=_admin_headers())

        # Anti-tamper check: sub-admin cannot forge custom author / OFFICIAL
        if rec.get("role") != "super_admin" and fields.get("author") and fields.get("author") != rec.get("displayName"):
            await admin_security.record_risk_and_enforce(
                _sd(), rec["adminId"], "identity_tamper",
                detail=f"子管理员上传作品时尝试伪造署名「{fields.get('author')}」", ip=_client_ip(request),
            )

        res_type = int(fields.get("resType") or 9)
        name = str(fields.get("name") or os.path.splitext(file_name)[0])[:32]
        desc = str(fields.get("desc") or "Tovi 官方管理团队校验发布")[:200]
        cat_map = {9: "dial", 10: "icon", 19: "font", 8: "headframe", 15: "wallpaper", 7: "bubble"}
        category = cat_map.get(res_type, "dial")

        # Validate & pack cleanly through exact firmware validator per category
        res_key, _ = watch_store.next_community_res_key(_sd())
        out_zip = os.path.join(_sd(), "z", "comm", f"{res_key}.zip")
        out_png = os.path.join(_sd(), "p", "comm", f"{res_key}.png")
        out_jpg = os.path.join(_sd(), "img", "wallpaper", f"{res_key}.jpg")
        os.makedirs(os.path.dirname(out_zip), exist_ok=True)
        os.makedirs(os.path.dirname(out_png), exist_ok=True)
        os.makedirs(os.path.dirname(out_jpg), exist_ok=True)

        if category == "dial":
            ok_v, checks, _ = await asyncio.to_thread(validator.validate_and_pack_dial, file_bytes, res_key, out_zip, out_png)
        elif category == "icon":
            ok_v, checks, _ = await asyncio.to_thread(validator.validate_and_pack_icon, file_bytes, res_key, out_zip, out_png)
        elif category == "font":
            ok_v, checks, _ = await asyncio.to_thread(validator.validate_and_pack_font, file_bytes, file_name, name, res_key, out_zip, out_png, _sd())
        elif category == "headframe":
            ok_v, checks, _ = await asyncio.to_thread(validator.validate_and_pack_headframe, file_bytes, file_name, res_key, out_zip, out_png)
        elif category == "bubble":
            ok_v, checks, _ = await asyncio.to_thread(validator.validate_and_pack_bubble, file_bytes, file_name, res_key, out_zip, out_png)
        else:
            ok_v, checks, _ = await asyncio.to_thread(validator.validate_and_pack_wallpaper, file_bytes, res_key, out_zip, out_png, out_jpg)
        if not ok_v:
            fail_msg = next((c.get("detail") for c in (checks or []) if not c.get("ok")), "固件规范校验未通过")
            return web.json_response({"ok": False, "error": fail_msg, "checks": checks or []}, status=400, headers=_admin_headers())

        res_url = f"{ctx['public_base']}/z/comm/{res_key}.zip"
        prev_url = f"{ctx['public_base']}/p/comm/{res_key}.png"
        album_url = f"{ctx['public_base']}/img/wallpaper/{res_key}.jpg" if (category == "wallpaper" and os.path.isfile(out_jpg)) else ""
        if cos_sync.cos_enabled():
            ok_z, uz = await asyncio.to_thread(cos_sync.upload_file_to_cos, out_zip, f"z/comm/{res_key}.zip", "application/zip")
            if ok_z and uz:
                res_url = uz
            if os.path.isfile(out_png):
                ok_p, up = await asyncio.to_thread(cos_sync.upload_file_to_cos, out_png, f"p/comm/{res_key}.png", "image/png")
                if ok_p and up:
                    prev_url = up
            if category == "wallpaper" and os.path.isfile(out_jpg):
                ok_j, uj = await asyncio.to_thread(cos_sync.upload_file_to_cos, out_jpg, f"img/wallpaper/{res_key}.jpg", "image/jpeg")
                if ok_j and uj:
                    album_url = uj

        # Forced attribution
        is_super = (rec.get("role") == "super_admin")
        forced_author = "Tovi工作室" if is_super else (rec.get("displayName") or "Tovi管理员")
        forced_owner = "OFFICIAL" if is_super else rec.get("studioAccountId")
        item_id = f"{'off' if is_super else 'adm'}_{res_key}"
        item_obj = {
            "id": item_id,
            "resKey": res_key,
            "resType": res_type,
            "category": category,
            "name": name,
            "desc": desc,
            "sizeKb": max(1, os.path.getsize(out_zip) // 1024),
            "resUrl": res_url,
            "previewUrl": prev_url,
            **({"albumImgUrl": album_url} if album_url else {}),
            "author": forced_author,
            "ownerToken": forced_owner,
            "isCommunity": not is_super,
            "isOfficial": is_super,
            "visibility": "public",
            "createdAt": int(time.time()),
            "tags": ["官方精选"] if is_super else ["管理员发布"],
        }
        if is_super:
            cat_data = ctx["read_json"](ctx["catalog_path"](), {"items": []})
            cat_items = list(cat_data.get("items") or [])
            cat_items.insert(0, item_obj)
            cat_data["items"] = cat_items
            cat_data["updatedAt"] = int(time.time())
            ctx["write_json"](ctx["catalog_path"](), cat_data)
        else:
            watch_store.add_community_item(_sd(), item_obj)

        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "admin_upload_work", "work", item_id,
            summary=f"以「{forced_author}」名义发布作品「{name}」({category})",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": f"作品已校验发布（署名：{forced_author}）", "item": item_obj}, headers=_admin_headers())

    async def handle_admin_publish_announcement(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ann_kind = str(body.get("kind") or "normal").strip().lower()
        if ann_kind not in ("normal", "update"):
            ann_kind = "normal"
        is_super = (rec.get("role") == "super_admin")
        if ann_kind == "update" and not is_super:
            enf = await admin_security.record_risk_and_enforce(
                _sd(), rec["adminId"], "priv_probe",
                detail="子管理员尝试发布版本「更新公告」", ip=_client_ip(request),
            )
            return web.json_response(
                {"ok": False, "error": enf.get("reason") or "仅超级管理员可发布版本「更新公告」，子管理员请选择「普通全站公告」", "banned": bool(enf.get("banned"))},
                status=403, headers=_admin_headers(),
            )
        ver = str(body.get("version") or "公告").strip()[:24]
        title = str(body.get("title") or "").strip()[:100]
        snippet = str(body.get("snippet") or "").strip()[:180]
        content = str(body.get("body") or "").strip()
        if not title or len(content) < 10:
            return web.json_response({"ok": False, "error": "公告标题和正文（不少于10字）不能为空"}, status=400, headers=_admin_headers())

        g_resp = await _enforce_ai_guardian(rec, "publish_announcement", {"kind": ann_kind, "title": title, "body": content[:400]}, request)
        if g_resp:
            return g_resp

        if ann_kind == "update":
            ann_id = "ann_" + re.sub(r"[^a-zA-Z0-9]", "", ver.lower()) + "_" + str(int(time.time()))[-4:]
            ann = watch_store.add_announcement(_sd(), ann_id, ver, title, snippet or content[:90], content)
            try:
                import i18n_service as _i18n
                for _pl in _i18n.CORE_LLM_LANGS:
                    _i18n.enqueue_background_translate(_sd(), _pl, [title, snippet or content[:90], content[:1200]])
            except Exception:
                pass
            admin_store.append_audit(
                _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
                "publish_announcement", "announcement", ann["id"],
                summary=f"以 Tovi工作室 名义发布更新公告「{title}」",
                ip=_client_ip(request),
            )
            return web.json_response({"ok": True, "kind": "update", "message": "已发布至全站「更新公告」归档", "announcement": ann}, headers=_admin_headers())

        # Normal broadcast announcement (both Super Admin & Sub-Admin)
        actor_tok = "OFFICIAL" if is_super else (rec.get("studioAccountId") or rec["adminId"])
        bcast_key = f"bcast_adm_{rec['adminId']}_{int(time.time())}"
        sent = watch_store.broadcast_notification(
            _sd(), "notice", actor_tok, title, snippet or content[:100], content, key=bcast_key,
        )
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "publish_normal_announcement", "announcement", bcast_key,
            summary=f"以「{rec.get('displayName')}」名义群发普通全站公告「{title}」（触达 {sent} 人）",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "kind": "normal", "sentCount": sent, "message": f"普通全站公告已群发至 {sent} 位用户的消息中心"}, headers=_admin_headers())

    # ==================== 9. Users, Mutes & Badges ====================

    async def handle_admin_users_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        q = (request.query.get("q") or "").strip().lower()
        flt = (request.query.get("filter") or "all").strip()
        sort_by = (request.query.get("sort") or "active").strip()
        try:
            page = max(1, int(request.query.get("page") or 1))
            page_size = min(60, max(1, int(request.query.get("pageSize") or 25)))
        except ValueError:
            page, page_size = 1, 25

        wmap = watch_store.load_watches_map(_sd())
        rpk_apps_all = list((rpk_engine.load_rpk_state(_sd()).get("apps") or {}).values())
        rpk_by_owner = {}
        for ra in rpk_apps_all:
            if ra.get("status", "published") == "published":
                ot = watch_store.normalize_token(ra.get("ownerToken"))
                if ot:
                    rpk_by_owner[ot] = rpk_by_owner.get(ot, 0) + 1
        counts = {"all": 0, "badged": 0, "muted": 0, "violated": 0}
        rows = []
        for tok, w in wmap.items():
            prof = watch_store._public_profile_view(w)
            pub_id = watch_store.public_id_for_token(_sd(), tok)
            nick = prof.get("nickname") or w.get("alias") or "表友"
            ms = safety_engine.get_mute_status(_sd(), tok)
            badge = watch_store.get_badge_info(_sd(), tok)
            v_cnt = int(ms.get("violationCount") or 0)
            is_muted = bool(ms.get("muted"))
            counts["all"] += 1
            if badge:
                counts["badged"] += 1
            if is_muted:
                counts["muted"] += 1
            if v_cnt > 0:
                counts["violated"] += 1

            if flt == "badged" and not badge:
                continue
            if flt == "muted" and not is_muted:
                continue
            if flt == "violated" and v_cnt <= 0:
                continue
            if q and q not in f"{nick} {pub_id} {w.get('model','')} {w.get('firmware','')}".lower():
                continue
            av_u, _ = ctx["resolve_url_pair"](prof.get("avatarUrl") or "") if prof.get("avatarUrl") else ("", "")
            rows.append({
                "publicId": pub_id,
                "tokenRef": tok if rec.get("role") == "super_admin" else pub_id,
                "nickname": nick,
                "avatarUrl": av_u or f"{ctx['public_base']}/api/v1/avatar/{pub_id}.png",
                "model": w.get("model") or "",
                "firmware": w.get("firmware") or "",
                "badge": badge,
                "level": prof.get("level"),
                "joinedDays": prof.get("joinedDays", 1),
                "rpkCount": rpk_by_owner.get(tok, 0),
                "muted": is_muted,
                "muteUntilText": ms.get("muteUntilText") or "",
                "violations": v_cnt,
                "createdAt": int(w.get("createdAt") or 0),
                "lastSeen": int(w.get("lastSeen") or w.get("createdAt") or 0),
                "lastSeenText": admin_store._fmt_ts(w.get("lastSeen") or w.get("createdAt") or 0),
            })
        if sort_by == "violations":
            rows.sort(key=lambda x: (-int(x.get("violations") or 0), -int(x.get("lastSeen") or 0)))
        elif sort_by == "newest":
            rows.sort(key=lambda x: -int(x.get("createdAt") or 0))
        else:
            rows.sort(key=lambda x: -int(x.get("lastSeen") or 0))
        total = len(rows)
        total_pages = max(1, (total + page_size - 1) // page_size)
        page = min(page, total_pages)
        chunk = rows[(page - 1) * page_size:page * page_size]
        return web.json_response({
            "ok": True,
            "total": total,
            "page": page,
            "totalPages": total_pages,
            "counts": counts,
            "users": chunk,
        }, headers=_admin_headers())

    async def handle_admin_user_detail(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        ref = request.match_info.get("ref", "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref)
        if not tok:
            return web.json_response({"ok": False, "error": "用户不存在"}, status=404, headers=_admin_headers())
        is_super = rec.get("role") == "super_admin"
        wmap = watch_store.load_watches_map(_sd())
        stats_map = watch_store.get_all_stats(_sd())
        cmap = watch_store.get_comments_map(_sd())
        fc = watch_store.get_follow_counts(_sd(), tok)
        pub_id = watch_store.public_id_for_token(_sd(), tok)
        w = wmap.get(tok) or {}
        prof = watch_store._public_profile_view(w) if w else {"nickname": "官方账号" if tok == "OFFICIAL" else ref, "bio": "", "avatarUrl": ""}
        av_u, _ = ctx["resolve_url_pair"](prof.get("avatarUrl") or "") if prof.get("avatarUrl") else ("", "")
        cov_u, _ = ctx["resolve_url_pair"](prof.get("coverUrl") or "") if prof.get("coverUrl") else ("", "")

        # Collect user works (Themes + RPK Apps)
        if tok == "OFFICIAL":
            pool = ctx["load_catalog_items"]()
        else:
            pool = [x for x in watch_store.load_community_items(_sd()) + ctx["load_diy_index"]() if watch_store.normalize_token(x.get("ownerToken")) == tok]
        pool.sort(key=lambda r: int(r.get("createdAt") or 0), reverse=True)
        works = [ctx["compact_item"](x, stats_map=stats_map, watches_map=wmap, comments_map=cmap) for x in pool[:40]]
        rpk_st = rpk_engine.load_rpk_state(_sd())
        rpk_map = rpk_st.get("apps") or {}
        rpk_pool = [a for a in rpk_map.values() if watch_store.normalize_token(a.get("ownerToken")) == tok]
        rpk_pool.sort(key=lambda r: int(r.get("updatedAt") or r.get("createdAt") or 0), reverse=True)
        total_likes = sum(int((stats_map.get(x["id"]) or {}).get("likes") or 0) for x in pool) + sum(int((stats_map.get(a["id"]) or {}).get("likes") or 0) for a in rpk_pool)
        total_dl = sum(int((stats_map.get(x["id"]) or {}).get("downloads") or 0) for x in pool) + sum(int((stats_map.get(a["id"]) or {}).get("downloads") or 0) for a in rpk_pool)

        # Recent comments by this user (enriched with timestamp & reply context, covering both themes & RPK apps)
        user_cmts = []
        amap = dict(ctx["all_items_map"]())
        for raid, ra in rpk_map.items():
            amap[raid] = ra
        for iid, arr in (cmap or {}).items():
            by_id = {x.get("id"): x for x in (arr or []) if isinstance(x, dict) and x.get("id")}
            for c in (arr or []):
                if not isinstance(c, dict):
                    continue
                if watch_store.normalize_token(c.get("token")) == tok or c.get("authorToken") == pub_id:
                    user_cmts.append(_enrich_admin_comment(c, iid, amap.get(iid), by_id, wmap))
        user_cmts.sort(key=lambda c: int(c.get("createdAt") or 0), reverse=True)

        ms = safety_engine.get_mute_status(_sd(), tok)
        srec = (safety_engine._read_records(_sd()).get("users") or {}).get(tok) or {}
        raw_v = list(srec.get("history") or []) + list(srec.get("violations") or [])
        violations = [safety_engine.format_violation_record(x) for x in raw_v if isinstance(x, dict)]
        violations.sort(key=lambda x: -int(x.get("ts") or 0))
        now_u = int(time.time())
        v24h = sum(1 for x in violations if (now_u - int(x.get("ts") or 0)) <= 86400)
        v30d = sum(1 for x in violations if (now_u - int(x.get("ts") or 0)) <= 30 * 86400)
        violations = violations[:30]

        user_obj = {
            "publicId": pub_id,
            "nickname": prof.get("nickname") or w.get("alias") or "表友",
            "bio": prof.get("bio") or "",
            "avatarUrl": av_u or f"{ctx['public_base']}/api/v1/avatar/{pub_id}.png",
            "coverUrl": cov_u,
            "coverPreset": prof.get("coverPreset") or "sunset",
            "model": w.get("model") or "",
            "firmware": w.get("firmware") or "",
            "badge": watch_store.get_badge_info(_sd(), tok),
            "level": prof.get("level"),
            "joinedDays": prof.get("joinedDays", 1),
            "joinedDate": prof.get("joinedDate", ""),
            "followersCount": fc["followersCount"],
            "followingCount": fc["followingCount"],
            "worksCount": len(pool) + len(rpk_pool),
            "themeCount": len(pool),
            "rpkCount": len(rpk_pool),
            "rpkApps": [{"id": a.get("id"), "name": a.get("name"), "packageName": a.get("packageName"), "versionName": a.get("versionName"), "status": a.get("status", "published"), "iconUrl": rpk_routes._normalize_rpk_media_url(a.get("iconUrl"), ctx["public_base"])} for a in rpk_pool[:20]],
            "totalLikes": total_likes,
            "totalDownloads": total_dl,
            "muteStatus": ms,
            "suspension": account_sanctions.check_account_suspended(_sd(), watch_token=tok, device_id=str(w.get("deviceId") or "")),
            "uploadBan": account_sanctions.check_upload_banned(_sd(), watch_token=tok, device_id=str(w.get("deviceId") or "")),
            "deviceIdMasked": (str(w.get("deviceId") or "")[:6] + "***" + str(w.get("deviceId") or "")[-4:]) if len(str(w.get("deviceId") or "")) >= 10 else str(w.get("deviceId") or ""),
            "violations": violations,
            "violationTotal": max(int(ms.get("violationCount") or 0), len(violations)),
            "violationStats": {"total": max(int(ms.get("violationCount") or 0), len(violations)), "v24h": v24h, "v30d": v30d, "muteCount": int(ms.get("muteCount") or 0), "muteReason": ms.get("muteReason") or ""},
            "createdAtText": admin_store._fmt_ts(w.get("createdAt")) if w.get("createdAt") else "-",
            "lastSeenText": admin_store._fmt_ts(w.get("lastSeen")) if w.get("lastSeen") else "-",
        }
        if is_super and len(tok) == 8:
            raw_prof = (w.get("profile") or {})
            user_obj["superPrivate"] = {
                "bindCode": f"{tok[:4]}-{tok[4:]}",
                "emailMasked": watch_store._mask_email(raw_prof.get("qqEmail")) if raw_prof.get("qqEmail") else "未绑定",
                "totpEnabled": bool(raw_prof.get("totpEnabled")),
            }
        return web.json_response({"ok": True, "user": user_obj, "works": works, "comments": user_cmts[:25]}, headers=_admin_headers())

    async def handle_admin_user_notify(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        ref = request.match_info.get("ref", "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref)
        if not tok or tok in ("OFFICIAL", "SAFETY_BOT"):
            return web.json_response({"ok": False, "error": "目标用户无效"}, status=400, headers=_admin_headers())
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        title = str(body.get("title") or "Tovi 社区治理通知").strip()[:80]
        content = str(body.get("body") or "").strip()
        if len(content) < 4:
            return web.json_response({"ok": False, "error": "通知正文不少于 4 字"}, status=400, headers=_admin_headers())
        watch_store.push_notification(
            _sd(), tok, "system",
            rec.get("studioAccountId") or "OFFICIAL",
            rec.get("displayName") or "Tovi工作室",
            title=title,
            snippet=f"【{title}】{content[:110]}",
            body=f"【{title}】\n\n{content}\n\n—— 发送者：{rec.get('displayName')}",
        )
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "notify_user", "user", watch_store.public_id_for_token(_sd(), tok),
            summary=f"向用户 {watch_store.public_id_for_token(_sd(), tok)} 发送站内信「{title}」",
            reason=content[:120], ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": "官方治理通知已送达对方消息中心"}, headers=_admin_headers())

    async def handle_admin_user_mute(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        ref = request.match_info.get("ref", "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref)
        if not tok or tok in ("OFFICIAL", "SAFETY_BOT"):
            return web.json_response({"ok": False, "error": "目标用户不存在"}, status=404, headers=_admin_headers())
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        hours = max(1, min(72, int(body.get("hours") or 12)))
        reason = str(body.get("reason") or "").strip()
        if len(reason) < 3:
            return web.json_response({"ok": False, "error": "请填写禁言理由"}, status=400, headers=_admin_headers())

        prev_ms = safety_engine.get_mute_status(_sd(), tok)
        g_resp = await _enforce_ai_guardian(
            rec, "mute_user",
            {"targetUser": _resolve_user_identity(tok)["nickname"], "hours": hours, "reason": reason, "targetViolations": int(prev_ms.get("violationCount") or 0)},
            request,
        )
        if g_resp:
            return g_resp
        # Write mute record cleanly via safety_engine storage
        sdata = safety_engine._read_records(_sd())
        urec = sdata.setdefault("users", {}).setdefault(tok, {"totalViolations": 0, "sinceLastMute": 0, "history": [], "muteCount": 0, "muteUntil": 0})
        now = int(time.time())
        urec["muteUntil"] = now + hours * 3600
        urec["muteReason"] = reason[:200]
        urec["muteCount"] = int(urec.get("muteCount") or 0) + 1
        h_list = list(urec.get("history") or [])
        h_list.append({
            "ts": now,
            "tsText": safety_engine._fmt_ts(now),
            "scene": "人工禁言",
            "sceneKey": "manual_mute",
            "category": "管理员处罚禁言",
            "reason": reason[:160],
            "snippet": f"管理员 {rec.get('displayName') or rec.get('adminId')} 手动禁言 {hours} 小时：{reason[:160]}",
            "source": "manual",
            "triggeredMute": True,
            "muteHours": hours,
            "adminName": str(rec.get("displayName") or ""),
        })
        urec["history"] = h_list[-100:]
        safety_engine._write_records(_sd(), sdata)

        watch_store.push_notification(
            _sd(), tok, "safety_mute", "SAFETY_BOT", "Tovi安全助手",
            snippet=f"您因违反社区规范已被禁言 {hours} 小时，理由：{reason[:60]}",
            body=f"您好，经管理员 {rec.get('displayName')} 核查，您的账号已被禁言 {hours} 小时（手表端与网页端同步生效）。\n\n【禁言原因】\n{reason}",
        )
        aud = admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "mute_user", "user", watch_store.public_id_for_token(_sd(), tok),
            summary=f"禁言用户 {watch_store.public_id_for_token(_sd(), tok)} {hours} 小时",
            reason=reason, ip=_client_ip(request),
            reversible=True,
            rollback_data={"token": tok, "prevMuteUntil": int(prev_ms.get("muteUntil") or 0)},
            severity="warn",
        )
        return web.json_response({"ok": True, "message": f"已禁言 {hours} 小时并通知用户", "auditId": aud["id"]}, headers=_admin_headers())

    async def handle_admin_user_unmute(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        ref = request.match_info.get("ref", "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref)
        if not tok:
            return web.json_response({"ok": False, "error": "目标用户不存在"}, status=404, headers=_admin_headers())
        sdata = safety_engine._read_records(_sd())
        urec = (sdata.get("users") or {}).get(tok)
        if urec:
            urec["muteUntil"] = 0
            urec["muteReason"] = ""
            safety_engine._write_records(_sd(), sdata)
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "unmute_user", "user", watch_store.public_id_for_token(_sd(), tok),
            summary=f"解除用户 {watch_store.public_id_for_token(_sd(), tok)} 禁言",
            ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": "已解除禁言"}, headers=_admin_headers())

    async def handle_admin_user_badge(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        ref = request.match_info.get("ref", "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref)
        if not tok or tok in ("OFFICIAL", "SAFETY_BOT"):
            return web.json_response({"ok": False, "error": "目标用户无效"}, status=400, headers=_admin_headers())
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        tier = int(body.get("tier") or 0)
        label = str(body.get("label") or "").strip()
        # Sub-admin cannot grant Tier 1 or Tier 2 directly (must go through super_admin or dev app)
        if rec.get("role") != "super_admin" and tier in (1, 2):
            enf = await admin_security.record_risk_and_enforce(
                _sd(), rec["adminId"], "priv_probe",
                detail=f"子管理员越权尝试授予 L{tier} 高级认证标签", ip=_client_ip(request),
            )
            return web.json_response({"ok": False, "error": enf.get("reason") or "子管理员无权授予 L1/L2 高级认证标签", "banned": bool(enf.get("banned"))}, status=403, headers=_admin_headers())

        g_resp = await _enforce_ai_guardian(
            rec, "grant_badge",
            {"targetUser": _resolve_user_identity(tok)["nickname"], "tier": tier, "label": label},
            request,
        )
        if g_resp:
            return g_resp

        prev_badge = watch_store.get_badge_info(_sd(), tok)
        if tier == 0:
            p = os.path.join(_sd(), "badges.json")
            bdata = admin_store._read_json(p, {"users": {}})
            (bdata.get("users") or {}).pop(tok, None)
            admin_store._write_json(p, bdata)
            summary = f"撤销用户 {watch_store.public_id_for_token(_sd(), tok)} 的认证标签"
        else:
            watch_store.set_user_badge(_sd(), tok, tier, label=label)
            summary = f"授予用户 {watch_store.public_id_for_token(_sd(), tok)} L{tier} 认证标签"
        aud = admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "grant_badge", "user", watch_store.public_id_for_token(_sd(), tok),
            summary=summary, ip=_client_ip(request),
            reversible=True, rollback_data={"applicantToken": tok, "prevBadge": prev_badge},
        )
        return web.json_response({"ok": True, "message": "认证标签已更新", "auditId": aud["id"]}, headers=_admin_headers())

    # ==================== 10. Security Audit, Rollback, Team & Appeals ====================

    async def handle_admin_audit_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        is_super = rec.get("role") == "super_admin"
        limit = min(200, max(10, int(request.query.get("limit") or 100)))
        filter_adm = (request.query.get("adminId") or "").strip() if is_super else rec["adminId"]
        only_rev = (request.query.get("reversible") or "") in ("1", "true")
        q = (request.query.get("q") or "").strip().lower()
        logs = admin_store.list_audit_logs(_sd(), limit=200 if q else limit, admin_id=filter_adm, only_reversible=only_rev)
        wmap = watch_store.load_watches_map(_sd())
        enriched = []
        for e in logs:
            e2 = dict(e)
            ttype = str(e2.get("targetType") or "")
            tid = str(e2.get("targetId") or "")
            t_nick = ""
            t_pub = ""
            if tid and (ttype in ("user", "credit_account") or tid.startswith("U_") or tid.upper() in wmap):
                uinfo = _resolve_user_identity(tid, wmap=wmap)
                if uinfo.get("publicId") and uinfo.get("nickname") and uinfo["nickname"] != tid:
                    t_nick = uinfo["nickname"]
                    t_pub = uinfo["publicId"]
            e2["targetUserNickname"] = t_nick
            e2["targetUserPublicId"] = t_pub
            e2["summaryDisplay"] = _annotate_summary_users(e2.get("summary") or "", wmap)
            if q:
                hay = f"{e2.get('action','')} {e2.get('summary','')} {e2.get('summaryDisplay','')} {e2.get('reason','')} {e2.get('adminName','')} {tid} {t_nick} {e2.get('ip','')}".lower()
                if q not in hay:
                    continue
            enriched.append(e2)
            if len(enriched) >= limit:
                break
        chain = admin_store.verify_audit_chain(_sd())
        return web.json_response({"ok": True, "logs": enriched, "chain": chain}, headers=_admin_headers())

    async def handle_admin_audit_rollback(request):
        """Super Admin ONLY: undo/rollback a reversible sub-admin (or admin) operation."""
        sid, sess, rec, err_resp = await _require_super(request, "rollback_probe", "子管理员尝试撤销审计操作记录")
        if err_resp:
            return err_resp
        audit_id = request.match_info.get("audit_id", "").strip()
        entry = admin_store.get_audit_entry(_sd(), audit_id)
        if not entry:
            return web.json_response({"ok": False, "error": "审计记录不存在"}, status=404, headers=_admin_headers())
        if not entry.get("reversible") or not entry.get("rollbackData"):
            return web.json_response({"ok": False, "error": "该操作不支持自动回滚"}, status=400, headers=_admin_headers())
        if entry.get("rolledBack"):
            return web.json_response({"ok": False, "error": "该操作已被撤销过"}, status=400, headers=_admin_headers())

        act = entry.get("action")
        rb = entry.get("rollbackData") or {}
        result_msg = ""

        if act == "takedown_work":
            iid = rb.get("itemId")
            td = admin_store.get_takedown(_sd(), iid)
            if td and not td.get("restored"):
                _restore_item_to_pool(td["sourceKind"], td["item"])
                admin_store.mark_takedown_restored(_sd(), iid, by_name=rec.get("displayName"))
                own_tok = rb.get("ownerToken") or ""
                if own_tok:
                    watch_store.push_notification(
                        _sd(), own_tok, "system", "OFFICIAL", "Tovi工作室",
                        item_id=iid, item_name=rb.get("itemName") or iid,
                        snippet=f"超级管理员已撤销此前的下架操作，您的作品「{rb.get('itemName') or iid}」已恢复上架。",
                    )
            result_msg = f"已撤销下架，作品 {iid} 已恢复上架"
        elif act == "mute_user":
            tok = rb.get("token")
            sdata = safety_engine._read_records(_sd())
            if tok and tok in (sdata.get("users") or {}):
                sdata["users"][tok]["muteUntil"] = int(rb.get("prevMuteUntil") or 0)
                safety_engine._write_records(_sd(), sdata)
            result_msg = "已撤销该次禁言操作"
        elif act in ("grant_badge", "review_dev_app_approve"):
            tok = rb.get("applicantToken")
            prev_b = rb.get("prevBadge")
            p = os.path.join(_sd(), "badges.json")
            bdata = admin_store._read_json(p, {"users": {}})
            if prev_b and prev_b.get("tier"):
                bdata.setdefault("users", {})[tok] = {
                    "tier": int(prev_b["tier"]),
                    "label": prev_b.get("label") or "",
                    "desc": prev_b.get("desc") or "",
                    "updatedAt": int(time.time()),
                }
            else:
                (bdata.get("users") or {}).pop(tok, None)
            admin_store._write_json(p, bdata)
            result_msg = "已撤销该次认证标签变更并还原至操作前状态"
        elif act == "delete_comment":
            iid = rb.get("itemId")
            orig_c = rb.get("comment")
            if iid and isinstance(orig_c, dict):
                cp = os.path.join(_sd(), "comments.json")
                cdata = admin_store._read_json(cp, {"items": {}})
                arr = cdata.setdefault("items", {}).setdefault(iid, [])
                if not any(x.get("id") == orig_c.get("id") for x in arr):
                    arr.append(orig_c)
                    admin_store._write_json(cp, cdata)
            result_msg = "已恢复被删除的评论"
        else:
            return web.json_response({"ok": False, "error": f"不支持回滚操作类型: {act}"}, status=400, headers=_admin_headers())

        admin_store.mark_audit_rolled_back(_sd(), audit_id, rec["adminId"], rec.get("displayName"))
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "rollback_sub_admin_action", "audit", audit_id,
            summary=f"撤销操作 {audit_id}（原操作者 {entry.get('adminName')} · {act}）：{result_msg}",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "message": result_msg}, headers=_admin_headers())

    async def handle_admin_team_list(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试获取后台管理员全量名单")
        if err_resp:
            return err_resp
        return web.json_response({"ok": True, "admins": admin_store.list_admins(_sd(), include_risk_events=True)}, headers=_admin_headers())

    async def handle_admin_team_ban(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试封禁其他管理员")
        if err_resp:
            return err_resp
        target_id = request.match_info.get("aid", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        permanent = bool(body.get("permanent"))
        raw_hours = body.get("hours")
        hours = 0
        if not permanent:
            try:
                hours = int(raw_hours)
            except Exception:
                return web.json_response({"ok": False, "error": "请填写 1~144 之间的整数小时数，或勾选「永久封禁」"}, status=400, headers=_admin_headers())
            if hours < 1 or hours > 144:
                return web.json_response({"ok": False, "error": "自定义封禁时长最高只能填写 144 小时；如需更长封禁，请选择「永久封禁」"}, status=400, headers=_admin_headers())
        reason = str(body.get("reason") or "").strip()
        if len(reason) < 4:
            return web.json_response({"ok": False, "error": "请填写明确的封禁理由（不少于 4 字）"}, status=400, headers=_admin_headers())
        ok, msg = admin_store.ban_admin_account(_sd(), target_id, hours, reason, by_id=rec["adminId"], permanent=permanent)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        # Notify the sub-admin's bound watch inbox
        t_rec = admin_store.get_admin(_sd(), target_id)
        if t_rec and t_rec.get("boundWatchToken"):
            try:
                watch_store.push_notification(
                    _sd(), t_rec["boundWatchToken"], "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您的子管理员账号已被超级管理员封禁（{'永久' if permanent else f'{hours}小时'}）：{reason[:60]}",
                    body=f"您的后台子管理员账号（{target_id}）已被超级管理员封禁。\n\n【封禁时长】{'永久封禁' if permanent else f'{hours} 小时'}\n【封禁理由】{reason}\n\n如有异议，可在管理员登录门户提交解封申诉。",
                )
            except Exception:
                pass
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "ban_sub_admin", "admin", target_id,
            summary=f"超级管理员封禁子管理员 {target_id}（{'永久封禁' if permanent else f'{hours} 小时'}）",
            reason=reason, ip=_client_ip(request), severity="danger",
        )
        return web.json_response({"ok": True, "message": msg}, headers=_admin_headers())

    async def handle_admin_team_unban(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试解封管理员账号")
        if err_resp:
            return err_resp
        target_id = request.match_info.get("aid", "").strip()
        ok, msg = admin_store.unban_admin_account(_sd(), target_id, reset_risk=True)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "unban_sub_admin", "admin", target_id,
            summary=f"解封子管理员 {target_id} 并清零风险分", ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": msg}, headers=_admin_headers())

    async def handle_admin_team_revoke(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试吊销管理员权限")
        if err_resp:
            return err_resp
        sess["_sid"] = sid
        qr_resp = _check_qr_gate(sess, rec, "revoke_admin")
        if qr_resp:
            return qr_resp
        target_id = request.match_info.get("aid", "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        reason = str(body.get("reason") or "超级管理员吊销权限").strip()
        ok, msg = admin_store.revoke_admin_account(_sd(), target_id, reason=reason)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "revoke_sub_admin", "admin", target_id,
            summary=f"永久吊销子管理员 {target_id}", reason=reason, ip=_client_ip(request), severity="danger",
        )
        return web.json_response({"ok": True, "message": msg}, headers=_admin_headers())

    async def handle_admin_appeals_list(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试查看申诉列表")
        if err_resp:
            return err_resp
        st = (request.query.get("status") or "").strip()
        return web.json_response({"ok": True, "appeals": admin_store.list_appeals(_sd(), status=st)}, headers=_admin_headers())

    async def handle_admin_appeal_review(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试越权审批解封申诉")
        if err_resp:
            return err_resp
        appeal_id = request.match_info.get("appeal_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        approve = str(body.get("decision") or "").lower() == "approve"
        note = str(body.get("note") or "").strip()
        ok, msg, ap = admin_store.resolve_appeal(_sd(), appeal_id, approve, rec["adminId"], rec.get("displayName"), note=note)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "review_appeal_" + ("approve" if approve else "reject"), "appeal", appeal_id,
            summary=f"{'通过' if approve else '驳回'}子管理员 {ap.get('adminName')} 的解封申诉",
            reason=note, ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "message": msg, "appeal": ap}, headers=_admin_headers())

    # ==================== 11. Super Admin Console (Audited, Allowlisted, Anti-Escape) ====================

    async def handle_admin_console_exec(request):
        sid, sess, rec, err_resp = await _require_super(request, "console_escape", "子管理员尝试侵入超级管理员控制台")
        if err_resp:
            return err_resp
        sess["_sid"] = sid
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        raw_cmd = str(body.get("command") or "").strip()
        if not raw_cmd:
            return web.json_response({"ok": False, "error": "请输入指令"}, status=400, headers=_admin_headers())
        try:
            tokens = shlex.split(raw_cmd)
        except Exception as e:
            return web.json_response({"ok": False, "error": f"命令语法错误: {e}"}, status=400, headers=_admin_headers())
        raw_verb = tokens[0].lower()
        args = tokens[1:]

        # Friendly Chinese alias mapping -> canonical verb
        alias_map = {
            "帮助": "help", "?": "help", "？": "help", "手册": "help",
            "状态": "status", "概览": "status", "体检": "status",
            "日志": "logs",
            "自检": "diag", "遥测": "diag",
            "查作品": "find_work", "搜作品": "find_work",
            "查用户": "find_user", "搜用户": "find_user",
            "下架": "takedown",
            "恢复": "restore",
            "禁言": "mute",
            "解禁": "unmute",
            "发通知": "notify",
            "待审": "pending", "队列": "pending",
            "机型统计": "models", "机型": "models", "分布": "models",
            "管理员列表": "admins_list", "团队": "admins_list",
            "审计校验": "audit_verify", "验链": "audit_verify",
            "审计记录": "audit_tail",
            "存储统计": "storage_stats", "磁盘": "storage_stats",
            "云存储检查": "cos_check",
            "强制更新": "force-update",
            "备份": "backup_snap", "快照": "backup_snap",
            "清缓存": "cache_clear",
            "积分": "credit", "credits": "credit",
        }
        verb = alias_map.get(raw_verb, raw_verb)

        write_verbs = {"takedown", "restore", "force-update", "backup", "backup_snap", "ban", "unban", "mute", "unmute", "notify", "cache_clear"}
        is_credit_write = (verb == "credit" and bool(args) and args[0].lower() in ("grant", "deduct", "event", "refund", "toggle", "发放", "扣除", "活动", "退还"))
        if verb in write_verbs or is_credit_write:
            qr_resp = _check_qr_gate(sess, rec, "console_write")
            if qr_resp:
                return qr_resp

        out_lines = []
        exit_code = 0

        try:
            if verb == "help":
                out_lines = [
                    "=== Tovi 超级管理员控制台指令手册（支持中/英文指令） ===",
                    "状态 / status                   查看在线作品、用户数、强更开关与审计链状态",
                    "待审 / pending                  查看当前待审开发者认证、子管理员与申诉队列",
                    "机型统计 / models               统计全站注册手表的机型分布排行",
                    "查作品 <关键词>                 按 ID / 名称 / 作者搜索作品",
                    "查用户 <关键词>                 按昵称 / U_ID / 机型搜索用户",
                    "下架 <作品ID> <理由>            下架作品移入隔离区并自动通知作者",
                    "恢复 <作品ID>                   从隔离区恢复指定作品上架",
                    "禁言 <用户ID/U_> <小时> <理由>  禁言用户（1~72小时，手表网页同步）",
                    "解禁 <用户ID/U_>                解除用户禁言",
                    "发通知 <用户ID/U_> <内容>       向指定用户消息中心发送官方通知",
                    "管理员列表 / admins list        查看所有管理员与 24h 激活/风控状态",
                    "审计校验 / audit verify         校验不可篡改 SHA-256 审计链完整性",
                    "审计记录 [条数]                 查看最近操作留痕（默认 15 条）",
                    "存储统计 / storage stats        查看本地存储大小与多分辨率表盘数",
                    "云存储检查 / cos check          检测腾讯云 COS 与缤纷云 S3 双端状态",
                    "强制更新 <开|关>                切换手表端强制升级开关",
                    "备份 / backup snapshot          生成一份核心 JSON 元数据快照",
                    "清缓存                          清理头像缩略图等临时缓存文件",
                    "日志 [行数] / 自检 [行数]       查看后端 systemd 日志或手表遥测日志",
                    "credit stats                    查看全站 Credit 积分发行/流通/统筹概览",
                    "credit grant <Token> <数额> [原因]  超管定向发行 Credit 积分",
                    "credit deduct <Token> <数额> [原因] 超管定向扣回/回收 Credit 积分",
                    "credit event <标题> <奖励> [口令]   创建官方 Credit 积分活动",
                    "credit refund <theme|rpk> <ID> [原因] 违规作品全额退还兑换用户并追回激励",
                    "shell <命令>                    受限只读系统诊断 (ls/df/free/uptime/ps)",
                ]
            elif verb in ("status", "health"):
                amap = ctx["all_items_map"]()
                all_l = list(amap.values())
                pub_cnt = sum(1 for x in all_l if x.get("visibility", "public") == "public")
                chain = admin_store.verify_audit_chain(_sd())
                out_lines = [
                    f"存储目录     : {_sd()}",
                    f"在线作品     : {len(all_l)} 个（公开 {pub_cnt} / 私有 {len(all_l) - pub_cnt} / 隔离区 {len(admin_store.list_takedowns(_sd()))}）",
                    f"注册手表用户 : {len(watch_store.load_watches_map(_sd()))} 人",
                    f"管理员团队   : {len(admin_store.list_admins(_sd()))} 人",
                    f"强制升级开关 : {'已开启 (ON)' if ctx['get_force_update']() else '已关闭 (OFF)'}",
                    f"审计哈希链   : {'完整正常' if chain['ok'] else '异常!'}（共 {chain['count']} 条）",
                    f"双云存储     : 模式={cos_sync._get_storage_provider()} | 腾讯COS={cos_sync.cos_enabled()} | 缤纷云S3={cos_sync.s3_enabled()}",
                ]
            elif verb == "pending":
                p_dev = admin_store.list_applications(_sd(), kind="developer_badge", status="pending", for_admin=True)
                p_adm = admin_store.list_applications(_sd(), kind="sub_admin", status="pending", for_admin=True)
                p_apl = admin_store.list_appeals(_sd(), status="pending")
                out_lines = [
                    f"待审开发者认证 : {len(p_dev)} 份",
                    f"待审子管理员   : {len(p_adm)} 份",
                    f"待审封禁申诉   : {len(p_apl)} 份",
                ]
                for a in (p_dev + p_adm)[:8]:
                    out_lines.append(f"  - [{a.get('badgeName') or a.get('kind')}] {a.get('applicantName')} ({a.get('id')}) @ {a.get('createdAtText')}")
            elif verb == "models":
                from collections import Counter
                wm = watch_store.load_watches_map(_sd())
                mc = Counter(str(w.get("model") or "未知").strip() or "未知" for w in wm.values())
                out_lines = [f"全站注册手表共 {len(wm)} 台，机型分布："]
                for m, cnt in mc.most_common(12):
                    out_lines.append(f"  {m:<12} : {cnt} 台")
            elif verb == "find_work":
                kw = " ".join(args).lower()
                if not kw:
                    exit_code = 1
                    out_lines = ["用法：查作品 <关键词>（例如：查作品 苹果）"]
                else:
                    hits = [x for x in ctx["all_items_map"]().values() if kw in f"{x.get('id')} {x.get('name')} {x.get('author')}".lower()][:25]
                    out_lines = [f"{x['id']:<14} [{x.get('category','?'):<9}] {x.get('name',''):<20} 作者:{x.get('author','')}" for x in hits] or ["未匹配到作品"]
            elif verb == "find_user":
                kw = " ".join(args).lower()
                if not kw:
                    exit_code = 1
                    out_lines = ["用法：查用户 <关键词>（例如：查用户 ND02）"]
                else:
                    wmap = watch_store.load_watches_map(_sd())
                    for tok, w in wmap.items():
                        nick = (w.get("profile") or {}).get("nickname") or w.get("alias") or ""
                        pid = watch_store.public_id_for_token(_sd(), tok)
                        if kw in f"{nick} {pid} {tok} {w.get('model','')}".lower():
                            out_lines.append(f"{pid} ({tok[:4]}-{tok[4:]}) | {nick} | {w.get('model','?')}")
                            if len(out_lines) >= 25:
                                break
                    if not out_lines:
                        out_lines = ["未匹配到用户"]
            elif verb == "mute" and len(args) >= 3:
                ref, hrs_s = args[0], args[1]
                rsn = " ".join(args[2:])
                tok = watch_store.resolve_author_ref(_sd(), ref)
                if not tok or tok in ("OFFICIAL", "SAFETY_BOT"):
                    exit_code = 1
                    out_lines = [f"ERROR: 未找到用户 {ref}"]
                else:
                    hrs = max(1, min(72, int(hrs_s)))
                    now_cm = int(time.time())
                    sdata = safety_engine._read_records(_sd())
                    urec = sdata.setdefault("users", {}).setdefault(tok, {"totalViolations": 0, "sinceLastMute": 0, "history": [], "muteCount": 0, "muteUntil": 0})
                    urec["muteUntil"] = now_cm + hrs * 3600
                    urec["muteReason"] = rsn[:200]
                    urec["muteCount"] = int(urec.get("muteCount") or 0) + 1
                    hc = list(urec.get("history") or [])
                    hc.append({
                        "ts": now_cm,
                        "tsText": safety_engine._fmt_ts(now_cm),
                        "scene": "控制台禁言",
                        "sceneKey": "console_mute",
                        "category": "超管控制台禁言",
                        "reason": rsn[:160],
                        "snippet": f"控制台禁言 {hrs} 小时：{rsn[:160]}",
                        "source": "manual",
                        "triggeredMute": True,
                        "muteHours": hrs,
                        "adminName": str(rec.get("displayName") or ""),
                    })
                    urec["history"] = hc[-100:]
                    safety_engine._write_records(_sd(), sdata)
                    watch_store.push_notification(_sd(), tok, "safety_mute", "SAFETY_BOT", "Tovi安全助手", snippet=f"您已被禁言 {hrs} 小时：{rsn[:60]}")
                    out_lines = [f"OK: 已禁言 {watch_store.public_id_for_token(_sd(), tok)} {hrs} 小时并通知对方"]
            elif verb == "unmute" and len(args) >= 1:
                tok = watch_store.resolve_author_ref(_sd(), args[0])
                if not tok:
                    exit_code = 1
                    out_lines = [f"ERROR: 未找到用户 {args[0]}"]
                else:
                    sdata = safety_engine._read_records(_sd())
                    if tok in (sdata.get("users") or {}):
                        sdata["users"][tok]["muteUntil"] = 0
                        safety_engine._write_records(_sd(), sdata)
                    out_lines = [f"OK: 已解除 {watch_store.public_id_for_token(_sd(), tok)} 禁言"]
            elif verb == "notify" and len(args) >= 2:
                tok = watch_store.resolve_author_ref(_sd(), args[0])
                msg_txt = " ".join(args[1:])
                if not tok or tok in ("OFFICIAL", "SAFETY_BOT"):
                    exit_code = 1
                    out_lines = [f"ERROR: 未找到用户 {args[0]}"]
                else:
                    watch_store.push_notification(_sd(), tok, "system", "OFFICIAL", "Tovi工作室", title="官方通知", snippet=msg_txt[:110], body=msg_txt)
                    out_lines = [f"OK: 已向 {watch_store.public_id_for_token(_sd(), tok)} 发送官方通知"]
            elif verb == "admins_list":
                for a in admin_store.list_admins(_sd()):
                    out_lines.append(f"{a['adminId']:<14} {a['role']:<11} {a['status']:<19} 风险分={a['riskScore']:<3} {a['displayName']}")
            elif verb == "audit_verify":
                ch = admin_store.verify_audit_chain(_sd())
                out_lines = [f"审计链校验结果：{'完整无篡改' if ch['ok'] else '异常!'}（共 {ch['count']} 条记录）"]
            elif verb == "audit_tail":
                n = min(60, max(5, int(args[0]) if args and args[0].isdigit() else 15))
                for e in admin_store.list_audit_logs(_sd(), limit=n):
                    out_lines.append(f"[{e['tsText']}] #{e['seq']} {e['adminName']} {e['action']} -> {e['summary']}")
            elif verb == "storage_stats":
                sidx = ctx["read_json"](os.path.join(_sd(), "scaled_dials.json"), {})
                tot_bytes, file_cnt = 0, 0
                for root, _, files in os.walk(_sd()):
                    for fn in files:
                        try:
                            tot_bytes += os.path.getsize(os.path.join(root, fn))
                            file_cnt += 1
                        except OSError:
                            pass
                out_lines = [
                    f"本地文件总数 : {file_cnt}",
                    f"本地占用空间 : {tot_bytes / (1024 * 1024):.2f} MB",
                    f"多分辨率表盘 : {len(sidx)} 款（{sum(len(v) for v in sidx.values())} 个大屏变体）",
                ]
            elif verb == "cos_check":
                out_lines = [
                    f"存储模式    : {cos_sync._get_storage_provider()}",
                    f"腾讯 COS    : {cos_sync.cos_enabled()}",
                    f"缤纷云 S3   : {cos_sync.s3_enabled()}",
                    f"COS 健康度  : {cos_sync.is_cos_healthy(force=True) if hasattr(cos_sync, 'is_cos_healthy') else 'N/A'}",
                ]
            elif verb == "backup_snap":
                bdir = os.path.join(os.path.dirname(_sd()), "backups")
                os.makedirs(bdir, exist_ok=True)
                out_tar = os.path.join(bdir, f"meta_snapshot_{time.strftime('%Y%m%d_%H%M%S')}.tar.gz")
                def _mk_snap2():
                    with tarfile.open(out_tar, "w:gz") as tf:
                        for fn in ("catalog.json", "diy_index.json", "community_items.json", "watches.json", "badges.json", "announcements.json", "scaled_dials.json"):
                            fp = os.path.join(_sd(), fn)
                            if os.path.isfile(fp):
                                tf.add(fp, arcname=fn)
                        adir = admin_store._admin_dir(_sd())
                        if os.path.isdir(adir):
                            tf.add(adir, arcname="admin")
                    return os.path.getsize(out_tar)
                sz = await asyncio.to_thread(_mk_snap2)
                out_lines = [f"OK: 核心元数据快照已保存至 {out_tar} ({sz // 1024} KB)"]
            elif verb == "cache_clear":
                cdir = os.path.join(_sd(), "_avatar_cache")
                removed_cnt = 0
                if os.path.isdir(cdir):
                    for fn in os.listdir(cdir):
                        try:
                            os.remove(os.path.join(cdir, fn))
                            removed_cnt += 1
                        except OSError:
                            pass
                out_lines = [f"OK: 已清理临时头像缓存 {removed_cnt} 个文件"]
            elif verb == "logs":
                out_lines = ["当前开源版本已禁用系统 journalctl 调用，请通过服务器 CLI 或 Docker 日志查看服务输出。"]
            elif verb == "diag":
                n = min(120, max(5, int(args[0]) if args and args[0].isdigit() else 30))
                dp = os.path.join(_sd(), "diag.log")
                if os.path.isfile(dp):
                    out_lines = open(dp, "r", encoding="utf-8", errors="replace").read().splitlines()[-n:]
                else:
                    out_lines = ["(diag.log 暂无记录)"]
            elif verb == "works" and len(args) >= 2 and args[0] == "search":
                kw = " ".join(args[1:]).lower()
                hits = [x for x in ctx["all_items_map"]().values() if kw in f"{x.get('id')} {x.get('name')} {x.get('author')}".lower()][:25]
                out_lines = [f"{x['id']:<14} [{x.get('category','?'):<9}] {x.get('name',''):<20} by {x.get('author','')}" for x in hits] or ["未匹配到作品"]
            elif verb == "takedown" and len(args) >= 2:
                iid = args[0]
                rsn = " ".join(args[1:])
                sk, rem = _remove_item_from_pool(iid)
                if not rem:
                    exit_code = 1
                    out_lines = [f"ERROR: 未找到作品 {iid}"]
                else:
                    admin_store.record_takedown(_sd(), rem, sk, rsn, rec["adminId"], rec.get("displayName"))
                    own_tok = watch_store.normalize_token(rem.get("ownerToken"))
                    if own_tok:
                        try:
                            watch_store.push_notification(
                                _sd(), own_tok, "system", "OFFICIAL", "Tovi工作室",
                                item_id=iid, item_name=str(rem.get("name") or iid),
                                snippet=f"您的作品「{rem.get('name') or iid}」已被管理员下架，理由：{rsn[:80]}",
                                body=f"您好，您的作品「{rem.get('name') or iid}」（ID: {iid}）已被超级管理员下架处理。\n\n【下架理由】\n{rsn}",
                            )
                        except Exception:
                            pass
                    out_lines = [f"OK: 已下架 {iid} ({rem.get('name')}) -> 隔离区（已通知作者）"]
            elif verb == "restore" and len(args) >= 1:
                iid = args[0]
                td = admin_store.get_takedown(_sd(), iid)
                if not td or td.get("restored"):
                    exit_code = 1
                    out_lines = [f"ERROR: 隔离区无此作品 {iid}"]
                else:
                    _restore_item_to_pool(td["sourceKind"], td["item"])
                    admin_store.mark_takedown_restored(_sd(), iid, by_name=rec.get("displayName"))
                    out_lines = [f"OK: 已恢复作品 {iid}"]
            elif verb == "users" and len(args) >= 2 and args[0] == "search":
                kw = " ".join(args[1:]).lower()
                wmap = watch_store.load_watches_map(_sd())
                for tok, w in wmap.items():
                    nick = (w.get("profile") or {}).get("nickname") or w.get("alias") or ""
                    pid = watch_store.public_id_for_token(_sd(), tok)
                    if kw in f"{nick} {pid} {tok} {w.get('model','')}".lower():
                        out_lines.append(f"{pid} ({tok[:4]}-{tok[4:]}) | {nick} | {w.get('model','?')}")
                        if len(out_lines) >= 25:
                            break
                if not out_lines:
                    out_lines = ["未匹配到用户"]
            elif verb == "admins" and args and args[0] == "list":
                for a in admin_store.list_admins(_sd()):
                    out_lines.append(f"{a['adminId']:<14} {a['role']:<11} {a['status']:<19} risk={a['riskScore']:<3} {a['displayName']}")
            elif verb == "audit":
                if args and args[0] == "verify":
                    ch = admin_store.verify_audit_chain(_sd())
                    out_lines = [json.dumps(ch, ensure_ascii=False)]
                else:
                    n = min(60, max(5, int(args[1]) if len(args) > 1 and args[1].isdigit() else 15))
                    for e in admin_store.list_audit_logs(_sd(), limit=n):
                        out_lines.append(f"[{e['tsText']}] #{e['seq']} {e['adminName']}({e['role']}) {e['action']} -> {e['summary']}")
            elif verb == "storage":
                sidx = ctx["read_json"](os.path.join(_sd(), "scaled_dials.json"), {})
                tot_bytes = 0
                file_cnt = 0
                for root, _, files in os.walk(_sd()):
                    for fn in files:
                        try:
                            tot_bytes += os.path.getsize(os.path.join(root, fn))
                            file_cnt += 1
                        except OSError:
                            pass
                out_lines = [
                    f"Local Storage Files : {file_cnt}",
                    f"Local Storage Size  : {tot_bytes / (1024 * 1024):.2f} MB",
                    f"Scaled Multi-Res Dials: {len(sidx)} dials ({sum(len(v) for v in sidx.values())} variants)",
                ]
            elif verb == "cos":
                out_lines = [
                    f"Provider    : {cos_sync._get_storage_provider()}",
                    f"COS Enabled : {cos_sync.cos_enabled()}",
                    f"S3 Enabled  : {cos_sync.s3_enabled()}",
                    f"COS Healthy : {cos_sync.is_cos_healthy(force=True) if hasattr(cos_sync, 'is_cos_healthy') else 'N/A'}",
                ]
            elif verb == "force-update" and args and args[0].lower() in ("on", "off", "开", "关"):
                val = args[0].lower() in ("on", "开")
                ctx["set_force_update"](val)
                out_lines = [f"OK: 手表端强制升级开关已实时切换为 {'开启 (ON)' if val else '关闭 (OFF)'}"]
            elif verb == "backup":
                bdir = os.path.join(os.path.dirname(_sd()), "backups")
                os.makedirs(bdir, exist_ok=True)
                ts_tag = time.strftime("%Y%m%d_%H%M%S")
                out_tar = os.path.join(bdir, f"meta_snapshot_{ts_tag}.tar.gz")
                def _mk_snap():
                    with tarfile.open(out_tar, "w:gz") as tf:
                        for fn in ("catalog.json", "diy_index.json", "community_items.json", "watches.json", "badges.json", "announcements.json", "scaled_dials.json"):
                            fp = os.path.join(_sd(), fn)
                            if os.path.isfile(fp):
                                tf.add(fp, arcname=fn)
                        adir = admin_store._admin_dir(_sd())
                        if os.path.isdir(adir):
                            tf.add(adir, arcname="admin")
                    return os.path.getsize(out_tar)
                sz = await asyncio.to_thread(_mk_snap)
                out_lines = [f"OK: 元数据快照已保存至 {out_tar} ({sz // 1024} KB)"]
            elif verb == "credit":
                sub = (args[0].lower() if args else "stats")
                sub_args = args[1:]
                if sub in ("stats", "status", "概览", "统计"):
                    ov = credit_engine.admin_get_overview(_sd())
                    out_lines = [
                        "=== Tovi Play Credit 积分生态全局概览 ===",
                        f"已开户账号数 : {ov['totalAccounts']}",
                        f"总发行量     : {ov['totalIssued']} Credit",
                        f"当前流通量   : {ov['totalCirculating']} Credit",
                        f"平台统筹留存 : {ov['totalBurned']} Credit",
                        f"累计兑换次数 : {ov['totalPurchases']} 笔",
                        f"累计签到发放 : {ov['totalCheckinIssued']} Credit",
                        f"累计活动发放 : {ov['totalEventIssued']} Credit",
                        f"累计创作者激励: {ov['totalCreatorIncentive']} Credit",
                        f"当前活动数量 : {len(ov['events'])} 个",
                    ]
                elif sub in ("grant", "发放") and len(sub_args) >= 2:
                    t_tok = sub_args[0]
                    amt = abs(int(sub_args[1]))
                    reason = " ".join(sub_args[2:]) or "超级管理员控制台发行"
                    r = await credit_engine.admin_adjust_credits(_sd(), t_tok, amt, reason, operator=f"cli:{rec['adminId']}")
                    if r.get("ok"):
                        out_lines = [f"OK: 已向 {r['token']} 发行 +{amt} Credit，当前余额 {r['balance']} Credit"]
                    else:
                        exit_code = 1
                        out_lines = [f"ERROR: {r.get('error')}"]
                elif sub in ("deduct", "扣除") and len(sub_args) >= 2:
                    t_tok = sub_args[0]
                    amt = -abs(int(sub_args[1]))
                    reason = " ".join(sub_args[2:]) or "超级管理员控制台核减"
                    r = await credit_engine.admin_adjust_credits(_sd(), t_tok, amt, reason, operator=f"cli:{rec['adminId']}")
                    if r.get("ok"):
                        out_lines = [f"OK: 已从 {r['token']} 核减 {abs(amt)} Credit，当前余额 {r['balance']} Credit"]
                    else:
                        exit_code = 1
                        out_lines = [f"ERROR: {r.get('error')}"]
                elif sub in ("event", "活动") and len(sub_args) >= 2:
                    ev_title = sub_args[0]
                    ev_rew = int(sub_args[1])
                    ev_code = sub_args[2] if len(sub_args) >= 3 else ""
                    ev_max = int(sub_args[3]) if len(sub_args) >= 4 else 0
                    r = await credit_engine.admin_create_event(_sd(), ev_title, ev_rew, desc="官方限定积分活动", code=ev_code, max_claims=ev_max, operator=f"cli:{rec['adminId']}")
                    if r.get("ok"):
                        ev = r["event"]
                        out_lines = [f"OK: 已创建活动 {ev['eventId']}「{ev['title']}」奖励 {ev['reward']} Credit" + (f"（口令：{ev['code']}）" if ev.get("code") else "（公开领取）")]
                    else:
                        exit_code = 1
                        out_lines = [f"ERROR: {r.get('error')}"]
                elif sub in ("refund", "退还") and len(sub_args) >= 2:
                    rk = sub_args[0].lower()
                    rid = sub_args[1]
                    reason = " ".join(sub_args[2:]) or "违规作品下架退还"
                    r = await credit_engine.admin_refund_work(_sd(), rk, rid, reason=reason, operator=f"cli:{rec['adminId']}")
                    if r.get("ok"):
                        out_lines = [f"OK: {r.get('message')}（退还 {r.get('refundedBuyers')} 人共 {r.get('totalRefunded')} Credit，追回作者激励 {r.get('clawedBackCreator')} Credit）"]
                    else:
                        exit_code = 1
                        out_lines = [f"ERROR: {r.get('error')}"]
                else:
                    exit_code = 1
                    out_lines = [
                        "用法:",
                        "  credit stats",
                        "  credit grant <Token> <正整数> [原因]",
                        "  credit deduct <Token> <正整数> [原因]",
                        "  credit event <活动名> <奖励数额> [口令] [限领人数]",
                        "  credit refund <theme|rpk> <作品ID> [原因]",
                    ]
            elif verb == "shell" and args:
                exit_code = 1
                out_lines = ["当前开源版本已禁用网页端系统命令执行，请通过服务器 SSH / 容器终端执行系统诊断。"]
            else:
                exit_code = 1
                out_lines = [f"未知指令: {raw_cmd}（输入 help 查看所有支持命令）"]
        except Exception as e:
            exit_code = 1
            out_lines = [f"执行异常: {e}"]

        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "console_exec", "console", verb,
            summary=f"控制台执行: {raw_cmd[:120]} (exit={exit_code})",
            ip=_client_ip(request), severity="warn" if verb in write_verbs else "info",
        )
        return web.json_response({"ok": True, "exitCode": exit_code, "output": "\n".join(out_lines)}, headers=_admin_headers())

    # ==================== 12. Supercharged Bounded AI Governance Copilot & Global Violations Audit ====================

    async def handle_admin_violations_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        q = (request.query.get("q") or "").strip().lower()
        only_muted = request.query.get("onlyMuted") == "1"
        try:
            limit = min(200, max(10, int(request.query.get("limit") or 100)))
        except ValueError:
            limit = 100

        sdata = safety_engine._read_records(_sd())
        users_safety = sdata.get("users") or {}
        wmap = watch_store.load_watches_map(_sd())
        now_v = int(time.time())
        events = []
        violated_users = 0
        muted_now = 0
        events_24h = 0

        for tok, urec in users_safety.items():
            if not isinstance(urec, dict):
                continue
            raw_list = list(urec.get("history") or []) + list(urec.get("violations") or [])
            ms = safety_engine.get_mute_status(_sd(), tok)
            if ms.get("muted"):
                muted_now += 1
            if raw_list or int(urec.get("totalViolations") or 0) > 0:
                violated_users += 1
            w = wmap.get(tok) or {}
            prof = watch_store._public_profile_view(w) if w else {}
            pub_id = watch_store.public_id_for_token(_sd(), tok)
            nick = prof.get("nickname") or w.get("alias") or pub_id
            av_u, _ = ctx["resolve_url_pair"](prof.get("avatarUrl") or "") if prof.get("avatarUrl") else ("", "")
            badge = watch_store.get_badge_info(_sd(), tok)
            total_u = max(int(urec.get("totalViolations") or 0), len(raw_list))
            for raw_item in raw_list:
                ev = safety_engine.format_violation_record(raw_item)
                if (now_v - int(ev.get("ts") or 0)) <= 86400:
                    events_24h += 1
                if only_muted and not ev.get("triggeredMute") and not ms.get("muted"):
                    continue
                hay = f"{nick} {pub_id} {ev['scene']} {ev['category']} {ev['reason']} {ev['snippet']} {ev['itemName']} {ev['itemId']}".lower()
                if q and q not in hay:
                    continue
                ev["userPublicId"] = pub_id
                ev["userNickname"] = nick
                ev["userAvatar"] = av_u or f"{ctx['public_base']}/api/v1/avatar/{pub_id}.png"
                ev["userBadge"] = badge
                ev["userMuted"] = bool(ms.get("muted"))
                ev["userMuteUntilText"] = ms.get("muteUntilText") or ""
                ev["userTotalViolations"] = total_u
                events.append(ev)

        events.sort(key=lambda x: -int(x.get("ts") or 0))
        return web.json_response({
            "ok": True,
            "summary": {
                "totalEvents": len(events),
                "violatedUsers": violated_users,
                "events24h": events_24h,
                "mutedNow": muted_now,
            },
            "events": events[:limit],
        }, headers=_admin_headers())

    def _build_ai_server_context(rec, client_ctx, prompt, mode="general"):
        """Inject comprehensive REAL platform governance signals so the AI reasons from live facts, not guesses."""
        parts = []
        try:
            amap = ctx["all_items_map"]()
            wm = watch_store.load_watches_map(_sd())
            rpk_st = rpk_engine.load_rpk_state(_sd())
            rpk_apps = list((rpk_st.get("apps") or {}).values())
            rpk_pend = list((rpk_st.get("pending") or {}).values())
            rpk_quar = [q for q in (rpk_st.get("quarantine") or {}).values() if q.get("status") == "quarantined"]
            pend_dev = admin_store.list_applications(_sd(), kind="developer_badge", status="pending", for_admin=True)
            pend_adm = admin_store.list_applications(_sd(), kind="sub_admin", status="pending", for_admin=True) if rec.get("role") == "super_admin" else []
            pend_reps = report_store.list_reports(_sd(), status="pending")
            pend_apls = report_store.list_appeals(_sd(), status="pending")
            sdata = safety_engine._read_records(_sd())
            s_users = sdata.get("users") or {}
            now_c = int(time.time())
            muted_cnt = sum(1 for tok in s_users if safety_engine.get_mute_status(_sd(), tok).get("muted"))
            v7d_rows = []
            for tok, ur in s_users.items():
                raw_h = list((ur or {}).get("history") or []) + list((ur or {}).get("violations") or [])
                recent_h = [safety_engine.format_violation_record(x) for x in raw_h if (now_c - int((x or {}).get("ts") or 0)) <= 7 * 86400]
                if recent_h:
                    recent_h.sort(key=lambda x: -int(x.get("ts") or 0))
                    w = wm.get(tok) or {}
                    p_nick = ((w.get("profile") or {}).get("nickname")) or w.get("alias") or watch_store.public_id_for_token(_sd(), tok)
                    v7d_rows.append((len(recent_h), tok, p_nick, watch_store.public_id_for_token(_sd(), tok), recent_h))
            v7d_rows.sort(key=lambda x: -x[0])

            parts.append(
                f"[实时全站态势] 主题作品{len(amap)}，RPK已上架{sum(1 for a in rpk_apps if a.get('status','published')=='published')}，"
                f"待审RPK={len(rpk_pend)}，AI隔离队列={len(rpk_quar)}，待裁举报={len(pend_reps)}，待复核申诉={len(pend_apls)}，"
                f"待审认证={len(pend_dev)}，待审子管={len(pend_adm)}，注册手表={len(wm)}，禁言中={muted_cnt}，7日违规活跃用户={len(v7d_rows)}，"
                f"下架隔离库={len(admin_store.list_takedowns(_sd()))}"
            )

            if pend_reps:
                rep_lines = []
                for rp in pend_reps[:5]:
                    ai_p = rp.get("aiPrecheck") or {}
                    rep_lines.append(
                        f"• 举报{rp.get('id')} 作品「{rp.get('itemName')}」({rp.get('itemId')}) "
                        f"理由:{'/'.join((rp.get('reasonLabels') or [])[:3])} AI优先级:{ai_p.get('priority','medium')} "
                        f"{'⚠️疑似恶意举报' if ai_p.get('suspectedMalicious') else ''} 摘要:{str(ai_p.get('summary') or rp.get('detail') or '')[:60]}"
                    )
                parts.append("[待裁举报摘要]\n" + "\n".join(rep_lines))

            if pend_apls:
                parts.append("[待复核申诉] " + "；".join(f"{ap.get('id')}「{ap.get('itemName')}」作者{ap.get('authorName')}" for ap in pend_apls[:4]))

            if rpk_pend or rpk_quar:
                rq_lines = []
                for a in rpk_pend[:4]:
                    air = a.get("aiReview") or {}
                    rq_lines.append(f"• 待审RPK「{a.get('name')}」({a.get('packageName')}) AI:{air.get('verdict','?')}({air.get('riskScore',0)}分) {str(air.get('summary') or air.get('adminSuggestion') or '')[:55]}")
                for qx in rpk_quar[:3]:
                    air = qx.get("aiReview") or {}
                    rq_lines.append(f"• 隔离更新「{qx.get('itemName')}」({qx.get('kind')}) AI:{air.get('verdict','DANGER')}({air.get('riskScore',0)}分) {'; '.join((air.get('reasons') or [])[:2])[:60]}")
                parts.append("[RPK与隔离队列]\n" + "\n".join(rq_lines))

            if v7d_rows:
                v_lines = []
                for cnt7, tok, p_nick, pub, rh in v7d_rows[:5]:
                    top_ev = rh[0]
                    ms = safety_engine.get_mute_status(_sd(), tok)
                    v_lines.append(
                        f"• {p_nick}({pub}) 7日{cnt7}次违规/累计{ms.get('violationCount')}次 {'[禁言中]' if ms.get('muted') else ''} "
                        f"最新:[{top_ev['category']}@{top_ev['scene']}] 原因:{top_ev['reason'][:40]} 原文:\"{top_ev['snippet'][:45]}\""
                    )
                parts.append("[近7日高频违规用户证据]\n" + "\n".join(v_lines))

            # High-crash works alert
            fb_all = watch_store.get_all_feedback_summaries(_sd())
            crash_works = []
            for iid, fbs in (fb_all or {}).items():
                cf = int((fbs or {}).get("crashFailCount") or 0)
                if cf >= 2:
                    it_o = amap.get(iid) or (rpk_st.get("apps") or {}).get(iid) or {}
                    crash_works.append((cf, iid, it_o.get("name") or iid))
            crash_works.sort(key=lambda x: -x[0])
            if crash_works:
                parts.append("[实测黑屏/崩溃预警作品] " + "；".join(f"「{nm}」({iid}) {cf}台报崩溃" for cf, iid, nm in crash_works[:4]))

            # Deep entity enrichment if query/context references specific user, report, work or application
            text = f"{prompt} {client_ctx}"
            apps = admin_store.list_applications(_sd(), kind="", status="", for_admin=True)
            if rec.get("role") != "super_admin":
                apps = [a for a in apps if a.get("kind") != "sub_admin"]
            hit = [a for a in apps if a.get("applicantName") and a["applicantName"] in text][:2]
            for a in hit:
                parts.append("[定向申请表] " + json.dumps({k: a.get(k) for k in ("kind", "badgeName", "applicantName", "status", "createdAtText", "answers")}, ensure_ascii=False)[:1000])

            matched_users = 0
            for tok, w in wm.items():
                nick = (w.get("profile") or {}).get("nickname") or ""
                pub = watch_store.public_id_for_token(_sd(), tok)
                if ((nick and len(nick) >= 2 and nick in text) or (pub and pub in text)) and matched_users < 2:
                    matched_users += 1
                    ms = safety_engine.get_mute_status(_sd(), tok)
                    ur = s_users.get(tok) or {}
                    uh = [safety_engine.format_violation_record(x) for x in (list(ur.get("history") or []) + list(ur.get("violations") or []))]
                    uh.sort(key=lambda x: -int(x.get("ts") or 0))
                    u_ev_txt = "\n".join(
                        f"  - [{x['tsText']}] {x['category']}@{x['scene']} | 原因:{x['reason']} | 原文:\"{x['snippet'][:80]}\""
                        for x in uh[:6]
                    ) or "  (无违规记录)"
                    parts.append(
                        f"[定向用户深度画像] {nick} ({pub}) 机型:{w.get('model')} 累计违规:{ms.get('violationCount')}次 禁言:{'是('+ms.get('muteUntilText')+')' if ms.get('muted') else '否'} "
                        f"认证:{(watch_store.get_badge_info(_sd(), tok) or {}).get('label', '无')}\n近期违规明细:\n{u_ev_txt}"
                    )
        except Exception as e:
            parts.append(f"[上下文构建异常] {e}")
        return "\n".join(parts) + ("\n[前端补充上下文]\n" + str(client_ctx or "") if client_ctx else "")

    async def handle_admin_ai_assist(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        mode = str(body.get("mode") or "general")[:40]
        context_text = str(body.get("context") or "")[:2000]
        prompt = str(body.get("prompt") or "")[:500]
        history = body.get("history") if isinstance(body.get("history"), list) else []
        context_text = _build_ai_server_context(rec, context_text, prompt, mode=mode)
        res = await admin_security.ai_admin_assist(
            _sd(), rec, mode, context_text, user_prompt=prompt, ip=_client_ip(request), history=history
        )
        st = int(res.pop("status", 200)) if not res.get("ok") else 200
        return web.json_response(res, status=st, headers=_admin_headers())

    # ==================== 14. RPK App Governance, AI Quarantine & AI Trace Rollback ====================

    async def handle_admin_rpk_pending(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        st = rpk_engine.load_rpk_state(_sd())
        wmap = watch_store.load_watches_map(_sd())
        items = []
        for x in (st.get("pending") or {}).values():
            it = rpk_routes.normalize_rpk_record_urls(x, ctx["public_base"])
            uinfo = _resolve_user_identity(it.get("ownerToken"), wmap=wmap)
            it["ownerNickname"] = uinfo["nickname"]
            it["ownerPublicId"] = uinfo["publicId"]
            it["workAuthor"] = str(it.get("workAuthor") or it.get("author") or uinfo["nickname"])
            items.append(it)
        items.sort(key=lambda x: -int(x.get("createdAt") or 0))
        return web.json_response({"ok": True, "items": items}, headers=_admin_headers())

    async def handle_admin_rpk_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        q = (request.query.get("q") or "").strip().lower()
        st = rpk_engine.load_rpk_state(_sd())
        wmap = watch_store.load_watches_map(_sd())
        all_apps = []
        for x in (st.get("apps") or {}).values():
            it = rpk_routes.normalize_rpk_record_urls(x, ctx["public_base"])
            uinfo = _resolve_user_identity(it.get("ownerToken"), wmap=wmap)
            it["ownerNickname"] = uinfo["nickname"]
            it["ownerPublicId"] = uinfo["publicId"]
            it["workAuthor"] = str(it.get("workAuthor") or it.get("author") or uinfo["nickname"])
            all_apps.append(it)
        pub_cnt = sum(1 for a in all_apps if a.get("status", "published") == "published")
        td_cnt = len(all_apps) - pub_cnt
        pend_cnt = len(st.get("pending") or {})
        quar_cnt = sum(1 for q in (st.get("quarantine") or {}).values() if q.get("status") == "quarantined")
        trace_cnt = len(st.get("aiTraces") or [])
        items = all_apps
        if q:
            items = [
                a for a in all_apps
                if q in str(a.get("name") or "").lower()
                or q in str(a.get("packageName") or "").lower()
                or q in str(a.get("id") or "").lower()
                or q in str(a.get("author") or "").lower()
                or q in str(a.get("ownerNickname") or "").lower()
            ]
        items.sort(key=lambda x: -int(x.get("updatedAt") or x.get("createdAt") or 0))
        return web.json_response({
            "ok": True,
            "items": items,
            "summary": {
                "totalApps": len(all_apps),
                "publishedApps": pub_cnt,
                "takedownApps": td_cnt,
                "pendingApps": pend_cnt,
                "quarantinedUpdates": quar_cnt,
                "aiTraceCount": trace_cnt,
                "filteredCount": len(items),
            },
        }, headers=_admin_headers())

    async def handle_admin_rpk_inspect(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        aid = request.match_info.get("app_id", "").strip()
        st = rpk_engine.load_rpk_state(_sd())
        obj = (st.get("pending") or {}).get(aid) or (st.get("apps") or {}).get(aid)
        if not obj:
            return web.json_response({"ok": False, "error": "RPK 记录不存在"}, status=404, headers=_admin_headers())
        it = rpk_routes.normalize_rpk_record_urls(obj, ctx["public_base"])
        uinfo = _resolve_user_identity(it.get("ownerToken"))
        it["ownerNickname"] = uinfo["nickname"]
        it["ownerPublicId"] = uinfo["publicId"]
        return web.json_response({"ok": True, "item": it}, headers=_admin_headers())

    async def handle_admin_rpk_pending_review(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        aid = request.match_info.get("app_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        decision = str(body.get("decision") or "").strip().lower()
        reason = str(body.get("reason") or "").strip()[:300]
        if decision not in ("approve", "reject"):
            return web.json_response({"ok": False, "error": "decision 必须为 approve 或 reject"}, status=400, headers=_admin_headers())
        if decision == "reject" and len(reason) < 4:
            return web.json_response({"ok": False, "error": "驳回 RPK 须填写不少于 4 字的具体理由"}, status=400, headers=_admin_headers())

        sd = _sd()
        now = int(time.time())
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            pend = (st.get("pending") or {}).get(aid)
            if not pend:
                return web.json_response({"ok": False, "error": "该待审 RPK 不存在或已被处理"}, status=404, headers=_admin_headers())
            st["pending"].pop(aid, None)
            if decision == "approve":
                pend["status"] = "published"
                pend["reviewedBy"] = rec["adminId"]
                pend["reviewedByName"] = rec.get("displayName") or rec["adminId"]
                pend["reviewedAt"] = now
                pend["updatedAt"] = now
                pend["updatedAtText"] = rpk_engine._fmt_cn_ts(now)
                st["apps"][aid] = pend
            rpk_engine.save_rpk_state(sd, st)

        owner_tok = watch_store.normalize_token(pend.get("ownerToken"))
        if owner_tok:
            if decision == "approve":
                try:
                    watch_store.grant_xp(sd, owner_tok, 40, reason="rpk_approved", daily_cap=200, daily_key="upload")
                except Exception:
                    pass
                watch_store.push_notification(
                    sd, owner_tok, "rpk_approved", actor_tok="OFFICIAL",
                    item_id=aid, item_name=pend.get("name") or aid,
                    snippet=f"您提交的应用「{pend.get('name')}」v{pend.get('versionName')} 已通过人工安全审核，现已正式上架 Tovi Play 应用频道。",
                )
            else:
                watch_store.push_notification(
                    sd, owner_tok, "rpk_rejected", actor_tok="OFFICIAL",
                    item_id=aid, item_name=pend.get("name") or aid,
                    snippet=f"您提交的应用「{pend.get('name')}」v{pend.get('versionName')} 未通过上架审核。理由：{reason}",
                )

        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "approve_rpk_app" if decision == "approve" else "reject_rpk_app",
            target_id=aid,
            summary=f"{'批准上架' if decision == 'approve' else '驳回'} RPK「{pend.get('name')}」({pend.get('packageName')})" + (f" 理由:{reason}" if reason else ""),
            ip=_client_ip(request),
            reversible=False,
        )
        return web.json_response({"ok": True, "decision": decision, "appId": aid}, headers=_admin_headers())

    async def handle_admin_rpk_takedown(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        aid = request.match_info.get("app_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        reason = str(body.get("reason") or "").strip()[:300]
        if len(reason) < 4:
            return web.json_response({"ok": False, "error": "下架应用须填写不少于 4 字的理由"}, status=400, headers=_admin_headers())
        g_resp = await _enforce_ai_guardian(rec, "takedown_rpk_app", {"appId": aid, "reason": reason}, request)
        if g_resp:
            return g_resp
        sd = _sd()
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            app_obj = (st.get("apps") or {}).get(aid)
            if not app_obj:
                return web.json_response({"ok": False, "error": "应用不存在"}, status=404, headers=_admin_headers())
            app_obj["status"] = "takedown"
            app_obj["takedownReason"] = reason
            app_obj["takedownBy"] = rec["adminId"]
            app_obj["takedownAt"] = int(time.time())
            rpk_engine.save_rpk_state(sd, st)
        owner_tok = watch_store.normalize_token(app_obj.get("ownerToken"))
        if owner_tok:
            watch_store.push_notification(
                sd, owner_tok, "rpk_takedown", actor_tok="OFFICIAL",
                item_id=aid, item_name=app_obj.get("name") or aid,
                snippet=f"您的应用「{app_obj.get('name')}」已被管理员下架。理由：{reason}",
            )
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "takedown_rpk_app", target_id=aid,
            summary=f"下架 RPK「{app_obj.get('name')}」 理由:{reason}",
            ip=_client_ip(request), reversible=False,
        )
        ref_res = await _auto_refund_on_takedown("rpk", aid, reason, rec, ip=_client_ip(request))
        return web.json_response({"ok": True, "appId": aid, "refund": ref_res}, headers=_admin_headers())

    async def handle_admin_rpk_restore(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        aid = request.match_info.get("app_id", "").strip()
        sd = _sd()
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            app_obj = (st.get("apps") or {}).get(aid)
            if not app_obj:
                return web.json_response({"ok": False, "error": "应用不存在"}, status=404, headers=_admin_headers())
            app_obj["status"] = "published"
            app_obj.pop("takedownReason", None)
            rpk_engine.save_rpk_state(sd, st)
        try:
            admin_store.mark_takedown_restored(sd, aid, by_name=rec.get("displayName") or rec["adminId"])
        except Exception:
            pass
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "restore_rpk_app", "rpk", aid,
            summary=f"恢复上架 RPK「{app_obj.get('name')}」",
            ip=_client_ip(request), reversible=False,
        )
        return web.json_response({"ok": True, "appId": aid}, headers=_admin_headers())

    async def handle_admin_ai_quarantine_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        st = rpk_engine.load_rpk_state(_sd())
        wmap = watch_store.load_watches_map(_sd())
        items = []
        for x in (st.get("quarantine") or {}).values():
            q2 = dict(x)
            uinfo = _resolve_user_identity(q2.get("ownerToken"), wmap=wmap)
            q2["ownerNickname"] = uinfo["nickname"]
            q2["ownerPublicId"] = uinfo["publicId"]
            items.append(q2)
        items.sort(key=lambda x: (0 if x.get("status") == "quarantined" else 1, -int(x.get("createdAt") or 0)))
        return web.json_response({"ok": True, "items": items}, headers=_admin_headers())

    async def handle_admin_ai_quarantine_resolve(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        qid = request.match_info.get("qid", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        action = str(body.get("action") or "").strip().lower()
        note = str(body.get("note") or "").strip()[:300]
        if action not in ("release", "confirm_reject"):
            return web.json_response({"ok": False, "error": "action 须为 release 或 confirm_reject"}, status=400, headers=_admin_headers())

        sd = _sd()
        now = int(time.time())
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            qrec = (st.get("quarantine") or {}).get(qid)
            if not qrec or qrec.get("status") != "quarantined":
                return web.json_response({"ok": False, "error": "该隔离项不存在或已处理"}, status=404, headers=_admin_headers())
            kind = qrec.get("kind")
            iid = qrec.get("itemId")
            cand = qrec.get("candidate") or {}
            prev_snap = qrec.get("prevSnapshot") or {}

            if action == "release":
                if kind == "rpk_new":
                    new_app = dict(cand)
                    new_app["status"] = "published"
                    new_app["reviewedBy"] = rec["adminId"]
                    new_app["reviewedByName"] = rec.get("displayName") or rec["adminId"]
                    new_app["reviewedAt"] = now
                    new_app["updatedAt"] = now
                    new_app["updatedAtText"] = rpk_engine._fmt_cn_ts(now)
                    new_app["aiReview"] = dict(qrec.get("aiReview") or {}, manualOverrideBy=rec["adminId"], manualOverrideAt=now)
                    st["apps"][iid] = new_app
                elif kind == "rpk":
                    live = (st.get("apps") or {}).get(iid)
                    if not live:
                        return web.json_response({"ok": False, "error": "对应线上 RPK 不存在"}, status=404, headers=_admin_headers())
                    hist = [prev_snap] + list(live.get("versions") or [])[:rpk_engine.MAX_HISTORY_VERSIONS - 1]
                    live.update(cand)
                    live["versions"] = hist[:rpk_engine.MAX_HISTORY_VERSIONS]
                    live["aiReview"] = dict(qrec.get("aiReview") or {}, manualOverrideBy=rec["adminId"], manualOverrideAt=now)
                elif kind == "theme":
                    stage_zip = cand.get("stageZip") or ""
                    stage_png = cand.get("stagePng") or ""
                    stage_jpg = cand.get("stageJpg") or ""
                    new_res_url = ""
                    new_prev_url = ""
                    new_album_url = ""
                    if stage_zip and os.path.isfile(stage_zip):
                        fn_z = os.path.basename(stage_zip)
                        if cos_sync.cos_enabled():
                            ok_u, res_u = await asyncio.to_thread(cos_sync.upload_file_to_cos, stage_zip, f"z/comm/{fn_z}")
                            if ok_u:
                                new_res_url = res_u
                            if stage_png and os.path.isfile(stage_png):
                                ok_p, res_p = await asyncio.to_thread(cos_sync.upload_file_to_cos, stage_png, f"p/comm/{os.path.basename(stage_png)}", "image/png")
                                if ok_p:
                                    new_prev_url = res_p
                            if stage_jpg and os.path.isfile(stage_jpg):
                                ok_j, res_j = await asyncio.to_thread(cos_sync.upload_file_to_cos, stage_jpg, f"img/comm/{os.path.basename(stage_jpg)}", "image/jpeg")
                                if ok_j:
                                    new_album_url = res_j
                        else:
                            new_res_url = f"{ctx['public_base']}/z/comm/{fn_z}"
                            if stage_png and os.path.isfile(stage_png):
                                new_prev_url = f"{ctx['public_base']}/p/comm/{os.path.basename(stage_png)}"
                    with watch_store._STORE_LOCK:
                        citems = watch_store.load_community_items(sd)
                        for it in citems:
                            if it.get("id") == iid:
                                it["name"] = cand.get("name") or it.get("name")
                                it["desc"] = cand.get("desc") or it.get("desc")
                                it["changelog"] = cand.get("changelog") or ""
                                if cand.get("sizeKb"):
                                    it["sizeKb"] = cand["sizeKb"]
                                if new_res_url:
                                    it["resUrl"] = new_res_url
                                if new_prev_url:
                                    it["previewUrl"] = new_prev_url
                                if new_album_url:
                                    it["albumImgUrl"] = new_album_url
                                it["updatedAt"] = now
                                it["versions"] = ([prev_snap] + list(it.get("versions") or []))[:rpk_engine.MAX_HISTORY_VERSIONS]
                                break
                        watch_store.save_community_items(sd, citems)
                qrec["status"] = "released"
            else:
                qrec["status"] = "rejected"
            qrec["resolvedBy"] = rec["adminId"]
            qrec["resolvedAt"] = now
            qrec["resolveNote"] = note
            rpk_engine.save_rpk_state(sd, st)

        owner_tok = watch_store.normalize_token(qrec.get("ownerToken"))
        if owner_tok:
            if action == "release":
                watch_store.push_notification(
                    sd, owner_tok, "quarantine_released", actor_tok="OFFICIAL",
                    item_id=qrec.get("itemId") or "", item_name=qrec.get("itemName") or "",
                    snippet=f"管理员已人工复核并撤销 AI 拦截，您的作品更新「{qrec.get('itemName')}」已正式放行上线。" + (f" 备注：{note}" if note else ""),
                )
            else:
                watch_store.push_notification(
                    sd, owner_tok, "quarantine_rejected", actor_tok="OFFICIAL",
                    item_id=qrec.get("itemId") or "", item_name=qrec.get("itemName") or "",
                    snippet=f"管理员已确认维持 AI 拦截，您的作品更新「{qrec.get('itemName')}」被驳回。" + (f" 说明：{note}" if note else ""),
                )

        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "ai_quarantine_release" if action == "release" else "ai_quarantine_reject",
            target_id=qid,
            summary=f"{'人工解封放行' if action == 'release' else '确认驳回'} AI 隔离更新「{qrec.get('itemName')}」",
            ip=_client_ip(request), reversible=False,
        )
        return web.json_response({"ok": True, "quarantineId": qid, "status": qrec["status"]}, headers=_admin_headers())

    async def handle_admin_ai_traces(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        st = rpk_engine.load_rpk_state(_sd())
        wmap = watch_store.load_watches_map(_sd())
        traces = []
        for tr in list(st.get("aiTraces") or [])[:150]:
            tr2 = dict(tr)
            uinfo = _resolve_user_identity(tr2.get("ownerToken"), wmap=wmap)
            tr2["ownerNickname"] = uinfo["nickname"]
            tr2["ownerPublicId"] = uinfo["publicId"]
            traces.append(tr2)
        return web.json_response({"ok": True, "traces": traces}, headers=_admin_headers())

    async def handle_admin_ai_trace_rollback(request):
        """Allow admin to revoke an AI auto-published Theme or RPK update and roll back to previous snapshot."""
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        tid = request.match_info.get("trace_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        reason = str(body.get("reason") or "管理员人工撤回 AI 自动放行并回滚至上一安全版本").strip()[:240]
        sd = _sd()
        now = int(time.time())
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            target_tr = None
            for tr in (st.get("aiTraces") or []):
                if tr.get("traceId") == tid:
                    target_tr = tr
                    break
            if not target_tr:
                return web.json_response({"ok": False, "error": "AI 审查轨迹不存在"}, status=404, headers=_admin_headers())
            if not target_tr.get("canRollback") or target_tr.get("rolledBack"):
                return web.json_response({"ok": False, "error": "该轨迹不支持回滚或已撤回"}, status=400, headers=_admin_headers())
            snap = target_tr.get("rollbackSnapshot") or {}
            kind = target_tr.get("kind")
            iid = target_tr.get("itemId")
            if kind == "rpk":
                live = (st.get("apps") or {}).get(iid)
                if not live:
                    return web.json_response({"ok": False, "error": "线上应用不存在"}, status=404, headers=_admin_headers())
                if target_tr.get("isNewAppAutoPublish"):
                    live["status"] = "takedown"
                    live["takedownReason"] = reason
                    live["takedownBy"] = rec["adminId"]
                    live["takedownAt"] = now
                else:
                    for k in ("versionName", "versionCode", "sizeBytes", "fileCount", "sha256", "localFile", "localPath", "rpkUrl", "rpkFallbackUrl", "changelog", "permissions", "features", "fileHashes", "staticScan"):
                        if k in snap:
                            live[k] = snap[k]
                live["updatedAt"] = now
                live["updatedAtText"] = rpk_engine._fmt_cn_ts(now)
            elif kind == "theme":
                with watch_store._STORE_LOCK:
                    citems = watch_store.load_community_items(sd)
                    for it in citems:
                        if it.get("id") == iid:
                            for k in ("name", "desc", "sizeKb", "resUrl", "previewUrl", "albumImgUrl"):
                                if k in snap:
                                    it[k] = snap[k]
                            it["updatedAt"] = now
                            break
                    watch_store.save_community_items(sd, citems)
            target_tr["rolledBack"] = True
            target_tr["rolledBackBy"] = rec["adminId"]
            target_tr["rolledBackAt"] = now
            target_tr["rollbackReason"] = reason
            rpk_engine.save_rpk_state(sd, st)

        owner_tok = watch_store.normalize_token(target_tr.get("ownerToken"))
        if owner_tok:
            watch_store.push_notification(
                sd, owner_tok, "ai_rollback", actor_tok="OFFICIAL",
                item_id=iid or "", item_name=target_tr.get("itemName") or "",
                snippet=f"管理员已撤回 AI 自动放行的「{target_tr.get('itemName')}」更新并回滚至上一安全版本。理由：{reason}",
            )
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "rollback_ai_decision", target_id=tid,
            summary=f"撤回 AI 自动放行并回滚「{target_tr.get('itemName')}」 理由:{reason}",
            ip=_client_ip(request), reversible=False,
        )
        return web.json_response({"ok": True, "traceId": tid, "rolledBack": True}, headers=_admin_headers())

    async def handle_admin_ai_probe(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        res = await safety_engine.probe_ai_health()
        return web.json_response({"ok": True, "probe": res}, headers=_admin_headers())

    async def handle_admin_ai_review_mode_get(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        mode_info = rpk_engine.get_review_mode(_sd())
        return web.json_response({"ok": True, "mode": mode_info}, headers=_admin_headers())

    async def handle_admin_ai_review_mode_set(request):
        sid, sess, rec, err_resp = await _require_super(request, "priv_probe", "子管理员尝试切换 AI快速审核模式")
        if err_resp:
            return err_resp
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        enabled = bool(body.get("relaxedReviewMode"))
        updated = rpk_engine.set_review_mode(_sd(), enabled, admin_id=rec["adminId"])
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "super_admin"),
            "toggle_relaxed_review_mode", target_id="rpk_review_mode",
            summary=f"{'开启' if enabled else '关闭'}AI快速审核模式（{'AI全自动快速终审，跳过人工队列' if enabled else '恢复全局人工+AI辅助模式'}）",
            ip=_client_ip(request), reversible=False,
        )
        return web.json_response({"ok": True, "mode": updated}, headers=_admin_headers())

    # ==================== Register All Routes ====================

    # Official site application routes
    app.router.add_get("/api/v1/applications/meta", handle_apps_meta)
    app.router.add_post("/api/v1/applications/submit", handle_apps_submit)
    app.router.add_get("/api/v1/applications/mine", handle_apps_mine)

    # Stealth Admin SPA entry (NEVER /admin!)
    stealth_path = admin_store.get_admin_entry_path(_sd())
    app.router.add_get(stealth_path, handle_admin_page)
    app.router.add_get(stealth_path + "/", handle_admin_page)

    # Admin auth, MFA, QR & appeals
    app.router.add_post("/api/admin/v1/auth/login", handle_admin_login)
    app.router.add_post("/api/admin/v1/auth/mfa/email-send", handle_admin_mfa_email_send)
    app.router.add_post("/api/admin/v1/auth/mfa/verify", handle_admin_mfa_verify)
    app.router.add_post("/api/admin/v1/auth/logout", handle_admin_logout)
    app.router.add_get("/api/admin/v1/me", handle_admin_me)
    app.router.add_post("/api/admin/v1/qr/challenge", handle_admin_qr_challenge)
    app.router.add_post("/api/admin/v1/qr/verify", handle_admin_qr_verify)
    app.router.add_post("/api/admin/v1/appeals/submit", handle_admin_appeal_submit)

    # Isolated Admin security settings
    app.router.add_post("/api/admin/v1/settings/email/send", handle_admin_email_send)
    app.router.add_post("/api/admin/v1/settings/email/verify", handle_admin_email_verify)
    app.router.add_post("/api/admin/v1/settings/2fa/setup", handle_admin_2fa_setup)
    app.router.add_post("/api/admin/v1/settings/2fa/confirm", handle_admin_2fa_confirm)
    app.router.add_post("/api/admin/v1/settings/2fa/disable", handle_admin_2fa_disable)
    app.router.add_post("/api/admin/v1/settings/rotate-key", handle_admin_rotate_key)

    async def handle_admin_relay_status(request):
        _, _, _, err = _require_admin(request)
        if err:
            return err
        return web.json_response({"ok": True, "relay": relay_health.get_admin_status(_sd())}, headers=_admin_headers())

    async def handle_admin_relay_mode(request):
        _, _, rec, err = await _require_super(request, "priv_probe", "子管理员尝试修改全站中继调度模式")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            body = {}
        mode = str(body.get("mode") or "").strip().lower()
        ok, res = relay_health.set_override_mode(_sd(), mode, admin_name=rec.get("displayName") or rec.get("adminId") or "super_admin")
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(),
            rec["adminId"],
            rec.get("displayName") or rec["adminId"],
            rec.get("role", "super_admin"),
            "relay_mode_change",
            "relay",
            mode,
            summary=f"切换全站中继调度模式为 {mode}（当前生效：{res.get('effectiveRoute')}）",
            ip=_client_ip(request),
            severity="info",
        )
        return web.json_response({"ok": True, "relay": res}, headers=_admin_headers())

    # ==================== Full-Server Dynamic i18n Operations ====================
    async def handle_admin_i18n_stats(request):
        _, _, _, err = _require_admin(request)
        if err:
            return err
        import i18n_service
        return web.json_response({"ok": True, "stats": i18n_service.get_i18n_stats(_sd())}, headers=_admin_headers())

    async def handle_admin_i18n_overrides_list(request):
        _, _, _, err = _require_admin(request)
        if err:
            return err
        import i18n_service
        lang = (request.query.get("lang") or "").strip()
        q = (request.query.get("q") or "").strip()
        rows = i18n_service.list_overrides(_sd(), lang=lang, q=q, limit=250)
        return web.json_response({"ok": True, "overrides": rows, "langs": i18n_service.LANG_REGISTRY}, headers=_admin_headers())

    async def handle_admin_i18n_override_upsert(request):
        _, _, rec, err = _require_admin(request)
        if err:
            return err
        import i18n_service
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ok, res = i18n_service.upsert_override(
            _sd(), body.get("lang"), body.get("src"), body.get("dst"),
            updated_by=rec.get("displayName") or rec.get("adminId") or "admin",
        )
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "i18n_override_upsert", "i18n", f"{res['lang']}:{res['hash']}",
            summary=f"设置全服翻译人工纠偏 [{res['lang']}] {res['src'][:30]} -> {res['dst'][:30]}",
            ip=_client_ip(request), severity="info",
        )
        return web.json_response({"ok": True, "override": res}, headers=_admin_headers())

    async def handle_admin_i18n_override_delete(request):
        _, _, rec, err = _require_admin(request)
        if err:
            return err
        import i18n_service
        lang = (request.query.get("lang") or "").strip()
        h = (request.query.get("hash") or "").strip()
        if not h:
            try:
                body = await request.json()
                lang = lang or str(body.get("lang") or "").strip()
                h = str(body.get("hash") or "").strip()
            except Exception:
                pass
        deleted = i18n_service.delete_override(_sd(), lang, h)
        if not deleted:
            return web.json_response({"ok": False, "error": "未找到对应的词条覆盖记录"}, status=404, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "i18n_override_delete", "i18n", f"{lang}:{h}",
            summary=f"删除全服翻译人工纠偏 [{lang}:{h}]",
            ip=_client_ip(request), severity="info",
        )
        return web.json_response({"ok": True}, headers=_admin_headers())

    async def handle_admin_i18n_prewarm(request):
        _, _, rec, err = _require_admin(request)
        if err:
            return err
        import i18n_service
        try:
            body = await request.json()
        except Exception:
            body = {}
        targets = body.get("langs") if isinstance(body.get("langs"), list) and body.get("langs") else list(i18n_service.CORE_LLM_LANGS)
        ok, msg = await i18n_service.prewarm_core_content(_sd(), targets=targets)
        if not ok:
            return web.json_response({"ok": False, "error": msg, "prewarm": i18n_service.get_i18n_stats(_sd()).get("prewarm")}, status=409, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "sub_admin"),
            "i18n_prewarm_start", "i18n", ",".join(targets),
            summary=f"触发全服核心语种后台预热：{','.join(targets)}",
            ip=_client_ip(request), severity="info",
        )
        return web.json_response({"ok": True, "message": msg, "prewarm": i18n_service.get_i18n_stats(_sd()).get("prewarm")}, headers=_admin_headers())

    async def handle_admin_i18n_purge(request):
        _, _, rec, err = await _require_super(request, signal_type="i18n_purge_probe", detail="非超级管理员尝试清理全服 AI 翻译缓存")
        if err:
            return err
        import i18n_service
        try:
            body = await request.json()
        except Exception:
            body = {}
        lang = str(body.get("lang") or "").strip()
        removed = i18n_service.purge_translations(_sd(), lang=lang)
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName") or rec["adminId"], rec.get("role", "super_admin"),
            "i18n_cache_purge", "i18n", lang or "all",
            summary=f"清理全服 AI 翻译缓存（语种：{lang or '全部'}，共清除 {removed} 条，人工纠偏已保留）",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "removed": removed, "message": f"已清理 {removed} 条 AI 缓存（人工纠偏词条保留不受影响）"}, headers=_admin_headers())

    # Overview, works, comments
    app.router.add_get("/api/admin/v1/overview", handle_admin_overview)
    app.router.add_get("/api/admin/v1/relay/status", handle_admin_relay_status)
    app.router.add_post("/api/admin/v1/relay/mode", handle_admin_relay_mode)
    app.router.add_get("/api/admin/v1/i18n/stats", handle_admin_i18n_stats)
    app.router.add_get("/api/admin/v1/i18n/overrides", handle_admin_i18n_overrides_list)
    app.router.add_post("/api/admin/v1/i18n/overrides", handle_admin_i18n_override_upsert)
    app.router.add_delete("/api/admin/v1/i18n/overrides", handle_admin_i18n_override_delete)
    app.router.add_post("/api/admin/v1/i18n/prewarm", handle_admin_i18n_prewarm)
    app.router.add_post("/api/admin/v1/i18n/purge", handle_admin_i18n_purge)
    app.router.add_get("/api/admin/v1/works", handle_admin_works_list)
    app.router.add_get("/api/admin/v1/works/{item_id}", handle_admin_work_detail)
    app.router.add_post("/api/admin/v1/works/{item_id}/takedown", handle_admin_work_takedown)
    app.router.add_post("/api/admin/v1/works/{item_id}/restore", handle_admin_work_restore)
    app.router.add_post("/api/admin/v1/works/batch-download", handle_admin_batch_download)
    app.router.add_get("/api/admin/v1/comments", handle_admin_comments_list)
    app.router.add_delete("/api/admin/v1/items/{item_id}/comments/{cid}", handle_admin_comment_delete)

    # Applications review
    app.router.add_get("/api/admin/v1/applications", handle_admin_apps_list)
    app.router.add_post("/api/admin/v1/applications/{app_id}/review", handle_admin_app_review)

    # Studio & admin publishing
    app.router.add_get("/api/admin/v1/studio/profile", handle_admin_studio_get)
    app.router.add_post("/api/admin/v1/studio/profile", handle_admin_studio_update)
    app.router.add_post("/api/admin/v1/studio/avatar", handle_admin_studio_avatar)
    app.router.add_post("/api/admin/v1/studio/upload", handle_admin_studio_upload)
    app.router.add_post("/api/admin/v1/studio/announcements", handle_admin_publish_announcement)

    # Users, mutes, notifications & badges
    app.router.add_get("/api/admin/v1/users", handle_admin_users_list)
    app.router.add_get("/api/admin/v1/users/{ref}", handle_admin_user_detail)
    app.router.add_post("/api/admin/v1/users/{ref}/notify", handle_admin_user_notify)
    app.router.add_post("/api/admin/v1/users/{ref}/mute", handle_admin_user_mute)
    app.router.add_post("/api/admin/v1/users/{ref}/unmute", handle_admin_user_unmute)
    app.router.add_post("/api/admin/v1/users/{ref}/badge", handle_admin_user_badge)

    # Security audit, rollback, team & appeals
    app.router.add_get("/api/admin/v1/audit", handle_admin_audit_list)
    app.router.add_get("/api/admin/v1/violations", handle_admin_violations_list)
    app.router.add_post("/api/admin/v1/audit/{audit_id}/rollback", handle_admin_audit_rollback)
    app.router.add_get("/api/admin/v1/admins", handle_admin_team_list)
    app.router.add_post("/api/admin/v1/admins/{aid}/ban", handle_admin_team_ban)
    app.router.add_post("/api/admin/v1/admins/{aid}/unban", handle_admin_team_unban)
    app.router.add_post("/api/admin/v1/admins/{aid}/revoke", handle_admin_team_revoke)
    app.router.add_get("/api/admin/v1/appeals", handle_admin_appeals_list)
    app.router.add_post("/api/admin/v1/appeals/{appeal_id}/review", handle_admin_appeal_review)

    # Super Admin Console & AI Assistant
    app.router.add_post("/api/admin/v1/console/exec", handle_admin_console_exec)
    app.router.add_post("/api/admin/v1/ai/assist", handle_admin_ai_assist)

    # RPK App Store Governance, AI Quarantine & Traces
    app.router.add_get("/api/admin/v1/rpk/pending", handle_admin_rpk_pending)
    app.router.add_get("/api/admin/v1/rpk/list", handle_admin_rpk_list)
    app.router.add_get("/api/admin/v1/rpk/{app_id}/inspect", handle_admin_rpk_inspect)
    app.router.add_post("/api/admin/v1/rpk/pending/{app_id}/review", handle_admin_rpk_pending_review)
    app.router.add_post("/api/admin/v1/rpk/{app_id}/takedown", handle_admin_rpk_takedown)
    app.router.add_post("/api/admin/v1/rpk/{app_id}/restore", handle_admin_rpk_restore)
    app.router.add_get("/api/admin/v1/ai/quarantine", handle_admin_ai_quarantine_list)
    app.router.add_post("/api/admin/v1/ai/quarantine/{qid}/resolve", handle_admin_ai_quarantine_resolve)
    app.router.add_get("/api/admin/v1/ai/traces", handle_admin_ai_traces)
    app.router.add_post("/api/admin/v1/ai/traces/{trace_id}/rollback", handle_admin_ai_trace_rollback)
    app.router.add_post("/api/admin/v1/ai/probe", handle_admin_ai_probe)
    # ---------- Work Reports & Author Work Appeals Governance ----------

    def _soft_takedown_work_internal(item_id, reason, admin_rec):
        iid = str(item_id or "").strip()
        sd = _sd()
        if iid.startswith("rpk_"):
            with rpk_engine._RPK_LOCK:
                st = rpk_engine.load_rpk_state(sd)
                app_obj = (st.get("apps") or {}).get(iid)
                if not app_obj:
                    return False, "RPK 应用不存在或已被下架"
                app_obj["status"] = "takedown"
                app_obj["takedownReason"] = reason
                app_obj["takedownBy"] = admin_rec["adminId"]
                app_obj["takedownAt"] = int(time.time())
                rpk_engine.save_rpk_state(sd, st)
            admin_store.record_takedown(sd, app_obj, "rpk", reason, admin_rec["adminId"], admin_rec.get("displayName"))
            try:
                asyncio.create_task(_auto_refund_on_takedown("rpk", iid, reason, admin_rec))
            except Exception:
                pass
            return True, "RPK 应用已下架并自动启动违规退款"
        # Theme item takedown via unified pool helper
        src_kind, removed = _remove_item_from_pool(iid)
        if not removed:
            return False, "作品不存在或已被下架"
        admin_store.record_takedown(sd, removed, src_kind, reason, admin_rec["adminId"], admin_rec.get("displayName"))
        try:
            asyncio.create_task(_auto_refund_on_takedown("theme", iid, reason, admin_rec))
        except Exception:
            pass
        return True, "主题作品已下架并自动启动违规退款"

    def _restore_work_internal(item_id, admin_rec):
        iid = str(item_id or "").strip()
        sd = _sd()
        if iid.startswith("rpk_"):
            with rpk_engine._RPK_LOCK:
                st = rpk_engine.load_rpk_state(sd)
                app_obj = (st.get("apps") or {}).get(iid)
                if not app_obj:
                    return False, "未找到对应的 RPK 应用记录"
                app_obj["status"] = "published"
                app_obj.pop("takedownReason", None)
                rpk_engine.save_rpk_state(sd, st)
            try:
                admin_store.mark_takedown_restored(sd, iid, by_name=admin_rec.get("displayName") or "")
            except Exception:
                pass
            return True, "RPK 应用已恢复上架"
        td = admin_store.get_takedown(sd, iid)
        if not td or not isinstance(td.get("item"), dict):
            return False, "隔离区未找到该作品备份"
        if not td.get("restored"):
            _restore_item_to_pool(td["sourceKind"], td["item"])
            admin_store.mark_takedown_restored(sd, iid, by_name=admin_rec.get("displayName") or "")
        return True, "作品已恢复上架"

    async def handle_admin_work_reports_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        st = (request.query.get("status") or "").strip()
        itype = (request.query.get("itemType") or "").strip()
        items = report_store.list_reports(_sd(), status=st, item_type=itype, limit=150)
        for it in items:
            rtok = it.get("reporterToken") or ""
            it["reporterCredit"] = report_store.get_report_credit(_sd(), rtok) if rtok else {}
        return web.json_response({"ok": True, "reports": items}, headers=_admin_headers())

    async def handle_admin_work_report_adjudicate(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        report_id = request.match_info.get("report_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        verdict = str(body.get("verdict") or "").strip().lower()
        note = str(body.get("note") or "").strip()
        if verdict not in ("uphold_takedown", "uphold_punish", "dismiss", "malicious_punish"):
            return web.json_response({"ok": False, "error": "无效的判决类型"}, status=400, headers=_admin_headers())
        if len(note) < 4:
            return web.json_response({"ok": False, "error": "请填写明确的判决理由（不少于 4 字）"}, status=400, headers=_admin_headers())
        rep = report_store.get_report(_sd(), report_id)
        if not rep:
            return web.json_response({"ok": False, "error": "举报单不存在"}, status=404, headers=_admin_headers())
        if rep.get("status") != "pending":
            return web.json_response({"ok": False, "error": "该举报单已判决完毕"}, status=400, headers=_admin_headers())

        punish_parts = []
        author_tok = rep.get("authorToken") or ""
        reporter_tok = rep.get("reporterToken") or ""
        item_id = rep.get("itemId") or ""
        item_name = rep.get("itemName") or item_id

        if verdict in ("uphold_takedown", "uphold_punish"):
            new_status = "upheld"
            v_label = "举报成立 · 已下架作品" if verdict == "uphold_takedown" else "举报成立 · 下架并处罚作者"
            td_ok, td_msg = _soft_takedown_work_internal(item_id, f"举报成立下架（单号 {report_id}）：{note}", rec)
            punish_parts.append("作品已下架隔离" if td_ok else f"作品状态({td_msg})")
            if verdict == "uphold_punish" and author_tok:
                mute_h = max(0, min(72, int(body.get("authorMuteHours") or 0)))
                if mute_h > 0:
                    safety_engine.set_user_mute(_sd(), author_tok, mute_h, f"作品「{item_name}」违规被举报成立：{note}")
                    punish_parts.append(f"作者禁言 {mute_h} 小时")
                if body.get("authorWarn", True):
                    punish_parts.append("已下发正式违规警告")
            p_sum = "；".join(punish_parts)
            report_store.update_report_verdict(_sd(), report_id, new_status, verdict, v_label, note, p_sum, rec["adminId"], rec.get("displayName"))
            if author_tok:
                watch_store.push_notification(
                    _sd(), author_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您的作品「{item_name}」因举报核实成立已下架（可发起正式申诉）。",
                    body=(
                        f"您好，您的作品「{item_name}」（编号：{item_id}）经用户举报并由管理员核查裁定违规成立。\n\n"
                        f"处置结果：{p_sum}\n"
                        f"判决理由：{note}\n"
                        f"举报单号：{report_id}\n\n"
                        f"如您认为该作品未违规或遭遇恶意举报/倒打一耙，可在官网或手表端发起「作品下架申诉」，完整提交原创证明与申诉材料由管理员复核。"
                    ),
                )
            if reporter_tok:
                watch_store.push_notification(
                    _sd(), reporter_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您对「{item_name}」的举报已核实成立并完成处置，感谢共建清朗社区。",
                    body=f"您举报的作品「{item_name}」（单号：{report_id}）经核查成立。\n处置结果：{p_sum}\n判决说明：{note}",
                )
        elif verdict == "dismiss":
            new_status = "dismissed"
            v_label = "驳回举报 · 不构成违规"
            p_sum = "驳回举报，作品保留正常展示"
            report_store.update_report_verdict(_sd(), report_id, new_status, verdict, v_label, note, p_sum, rec["adminId"], rec.get("displayName"))
            if reporter_tok:
                watch_store.push_notification(
                    _sd(), reporter_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您对「{item_name}」的举报经核查暂不构成违规，已驳回。",
                    body=f"举报单号：{report_id}\n核查说明：{note}\n如确有新证据请理性补充，切勿重复刷单或恶意举报。",
                )
        else:  # malicious_punish
            new_status = "malicious"
            v_label = "判定恶意举报/倒打一耙 · 已处罚举报者"
            m_warn = bool(body.get("reporterWarn", True))
            m_mute_h = max(0, min(72, int(body.get("reporterMuteHours") or 0)))
            m_ban_d = int(body.get("reporterBanDays") or 0)
            m_credit = bool(body.get("reporterRecordCredit", True))
            if m_warn:
                punish_parts.append("书面严厉警告")
            if m_mute_h > 0 and reporter_tok:
                safety_engine.set_user_mute(_sd(), reporter_tok, m_mute_h, f"恶意举报/倒打一耙（单号 {report_id}）：{note}")
                punish_parts.append(f"全站禁言 {m_mute_h} 小时（手表+网页同步）")
            if m_ban_d != 0:
                punish_parts.append("永久封禁举报权限" if m_ban_d < 0 else f"封禁举报权限 {m_ban_d} 天")
            if m_credit:
                punish_parts.append("记入社区不良信用档案")
            if reporter_tok:
                report_store.apply_malicious_reporter_penalty(
                    _sd(), reporter_tok, admin_name=rec.get("displayName"), report_id=report_id,
                    reason=note, ban_days=m_ban_d, record_credit=m_credit, mute_hours=m_mute_h,
                )
            p_sum = "；".join(punish_parts) or "已判定恶意举报并警告"
            report_store.update_report_verdict(_sd(), report_id, new_status, verdict, v_label, note, p_sum, rec["adminId"], rec.get("displayName"))
            if reporter_tok:
                watch_store.push_notification(
                    _sd(), reporter_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您的举报（单号 {report_id}）被判定为恶意举报/倒打一耙，已执行处罚！",
                    body=(
                        f"经管理员核查，您对作品「{item_name}」提交的举报存在捏造事实、恶意刷举报或倒打一耙行为，严重扰乱社区秩序。\n\n"
                        f"执行处罚：{p_sum}\n"
                        f"核查理由：{note}\n"
                        f"请严格遵守平台社区公约，再次恶意滥用举报将加重处罚。"
                    ),
                )

        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            f"adjudicate_report_{verdict}", "report", report_id,
            summary=f"判决举报 {report_id}（{item_name}）：{v_label}",
            reason=note, ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": f"已完成判决：{v_label}", "punishmentSummary": p_sum}, headers=_admin_headers())

    async def handle_admin_work_appeals_list(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        st = (request.query.get("status") or "").strip()
        items = report_store.list_appeals(_sd(), status=st, limit=120)
        return web.json_response({"ok": True, "appeals": items}, headers=_admin_headers())

    async def handle_admin_work_appeal_review(request):
        sid, sess, rec, err_resp = _require_admin_with_sid(request)
        if err_resp:
            return err_resp
        appeal_id = request.match_info.get("appeal_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        decision = str(body.get("decision") or "").strip().lower()
        note = str(body.get("note") or "").strip()
        if decision not in ("approve_restore", "reject"):
            return web.json_response({"ok": False, "error": "decision 必须为 approve_restore 或 reject"}, status=400, headers=_admin_headers())
        if len(note) < 4:
            return web.json_response({"ok": False, "error": "请填写裁决说明（不少于 4 字）"}, status=400, headers=_admin_headers())
        ap = report_store.get_appeal(_sd(), appeal_id)
        if not ap:
            return web.json_response({"ok": False, "error": "申诉单不存在"}, status=404, headers=_admin_headers())
        if ap.get("status") != "pending":
            return web.json_response({"ok": False, "error": "该申诉已处理完毕"}, status=400, headers=_admin_headers())

        author_tok = ap.get("authorToken") or ""
        item_id = ap.get("itemId") or ""
        item_name = ap.get("itemName") or item_id
        extra_msg = ""

        if decision == "approve_restore":
            r_ok, r_msg = _restore_work_internal(item_id, rec)
            if author_tok:
                try:
                    safety_engine.clear_user_mute(_sd(), author_tok)
                except Exception:
                    pass
            # Optional counter-punishment against original malicious reporter (倒打一耙追罚)
            cp = body.get("counterPunishReporter")
            orig_rep_tok = ap.get("originalReporterToken") or ""
            if isinstance(cp, dict) and cp.get("enabled") and orig_rep_tok:
                cp_mute = max(0, min(72, int(cp.get("muteHours") or 24)))
                cp_ban = int(cp.get("banDays") or 30)
                cp_reason = str(cp.get("reason") or f"作者申诉核实成功，原举报（{ap.get('reportId')}）属恶意举报/倒打一耙")
                if cp_mute > 0:
                    safety_engine.set_user_mute(_sd(), orig_rep_tok, cp_mute, cp_reason)
                report_store.apply_malicious_reporter_penalty(
                    _sd(), orig_rep_tok, admin_name=rec.get("displayName"), report_id=ap.get("reportId") or "",
                    reason=cp_reason, ban_days=cp_ban, record_credit=True, mute_hours=cp_mute,
                )
                watch_store.push_notification(
                    _sd(), orig_rep_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet="您此前提交的举报经复核属恶意举报/倒打一耙，已被追罚！",
                    body=f"经创作者正式申诉与管理员交叉复核，您此前对「{item_name}」的举报被认定为恶意举报/倒打一耙。\n追罚措施：禁言 {cp_mute} 小时，{'永久封禁举报权限' if cp_ban < 0 else f'封禁举报权限 {cp_ban} 天'}，记入社区不良信用档案。\n说明：{cp_reason}",
                )
                extra_msg = "，并已反查追罚原恶意举报人"
            report_store.update_appeal_decision(_sd(), appeal_id, "approved", decision, note, rec["adminId"], rec.get("displayName"))
            if author_tok:
                watch_store.push_notification(
                    _sd(), author_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您的作品「{item_name}」申诉已通过，已恢复上架并撤销相关处罚！",
                    body=f"申诉单号：{appeal_id}\n恢复状态：{'作品已重新上架' if r_ok else r_msg}{extra_msg}\n复核说明：{note}",
                )
        else:
            report_store.update_appeal_decision(_sd(), appeal_id, "rejected", decision, note, rec["adminId"], rec.get("displayName"))
            if author_tok:
                watch_store.push_notification(
                    _sd(), author_tok, "system", "SAFETY_BOT", "Tovi安全助手",
                    snippet=f"您的作品「{item_name}」申诉复核未通过，维持原判。",
                    body=f"申诉单号：{appeal_id}\n驳回原因：{note}",
                )
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            f"review_work_appeal_{decision}", "work_appeal", appeal_id,
            summary=f"复核作品申诉 {appeal_id}（{item_name}）：{'通过恢复' if decision == 'approve_restore' else '驳回'}{extra_msg}",
            reason=note, ip=_client_ip(request),
        )
        return web.json_response({"ok": True, "message": ("申诉已通过并恢复上架" + extra_msg) if decision == "approve_restore" else "已驳回该申诉"}, headers=_admin_headers())

    app.router.add_get("/api/admin/v1/work-reports", handle_admin_work_reports_list)
    app.router.add_post("/api/admin/v1/work-reports/{report_id}/adjudicate", handle_admin_work_report_adjudicate)
    app.router.add_get("/api/admin/v1/work-appeals", handle_admin_work_appeals_list)
    app.router.add_post("/api/admin/v1/work-appeals/{appeal_id}/review", handle_admin_work_appeal_review)

    # ==================== 15. Credit Points Governance (Super Admin ONLY) ====================

    async def handle_admin_credits_overview(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试访问超级管理员 Credit 积分治理接口")
        if err:
            return err
        ov = credit_engine.admin_get_overview(_sd())
        wmap = watch_store.load_watches_map(_sd())
        for row in (ov.get("recentLedger") or []):
            uinfo = _resolve_user_identity(row.get("token"), wmap=wmap)
            row["nickname"] = uinfo["nickname"]
            row["publicId"] = uinfo["publicId"]
            row["avatarUrl"] = uinfo["avatarUrl"]
        for h in (ov.get("topHolders") or []):
            uinfo = _resolve_user_identity(h.get("token"), wmap=wmap)
            h["nickname"] = uinfo["nickname"]
            h["publicId"] = uinfo["publicId"]
            h["avatarUrl"] = uinfo["avatarUrl"]
        return web.json_response({"ok": True, "overview": ov}, headers=_admin_headers())

    async def handle_admin_credits_adjust(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试访问超级管理员 Credit 积分治理接口")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        raw_target = str(body.get("token") or body.get("targetToken") or "").strip()
        target_tok = watch_store.resolve_author_ref(_sd(), raw_target) or raw_target
        try:
            delta = int(body.get("delta") or 0)
        except (TypeError, ValueError):
            return web.json_response({"ok": False, "error": "调整数额必须为整数"}, status=400, headers=_admin_headers())
        reason = str(body.get("reason") or "").strip()[:120]
        if not target_tok or delta == 0:
            return web.json_response({"ok": False, "error": "请填写目标用户 Token/公开ID 与非零调整数额"}, status=400, headers=_admin_headers())
        g_resp = await _enforce_ai_guardian(
            rec, "credit_adjust",
            {"targetUser": _resolve_user_identity(target_tok)["nickname"], "targetToken": target_tok, "delta": delta, "reason": reason},
            request,
        )
        if g_resp:
            return g_resp
        res = await credit_engine.admin_adjust_credits(_sd(), target_tok, delta, reason, operator=rec["adminId"])
        if not res.get("ok"):
            return web.json_response(res, status=400, headers=_admin_headers())
        uinfo = _resolve_user_identity(res["token"])
        try:
            watch_store.push_notification(
                _sd(), res["token"], "credit_adjust", "OFFICIAL", "Tovi Play 官方",
                snippet=f"Credit 积分变动：{'+' if delta > 0 else ''}{delta} Credit（当前余额 {res['balance']}）",
                body=f"系统已对您的 Credit 积分进行{'发行发放' if delta > 0 else '核减回收'}：{'+' if delta > 0 else ''}{delta} Credit。\n当前余额：{res['balance']} Credit\n说明：{reason or '平台治理调整'}",
            )
        except Exception:
            pass
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "credit_adjust", "credit_account", res["token"],
            summary=f"调整用户 {uinfo['nickname']} ({res['token']}) Credit: {'+' if delta > 0 else ''}{delta}（余额 {res['balance']}）",
            reason=reason, ip=_client_ip(request), severity="warn",
        )
        return web.json_response(res, headers=_admin_headers())

    async def handle_admin_credits_event_create(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试访问超级管理员 Credit 积分治理接口")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        title = str(body.get("title") or "").strip()
        desc = str(body.get("desc") or "").strip()
        code = str(body.get("code") or "").strip()
        try:
            reward = int(body.get("reward") or 0)
            max_claims = int(body.get("maxClaims") or 0)
            expires_days = int(body.get("expiresDays") or 30)
        except (TypeError, ValueError):
            return web.json_response({"ok": False, "error": "奖励与限额参数须为整数"}, status=400, headers=_admin_headers())
        g_resp = await _enforce_ai_guardian(
            rec, "credit_event_create",
            {"title": title, "desc": desc, "reward": reward, "maxClaims": max_claims, "expiresDays": expires_days, "code": code},
            request,
        )
        if g_resp:
            return g_resp
        res = await credit_engine.admin_create_event(
            _sd(), title, reward, desc=desc, code=code,
            max_claims=max_claims, expires_days=expires_days, operator=rec["adminId"],
        )
        if not res.get("ok"):
            return web.json_response(res, status=400, headers=_admin_headers())
        ev_obj = res.get("event") or {}
        ev_id = str(ev_obj.get("eventId") or ev_obj.get("id") or "")
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "credit_event_create", "credit_event", ev_id,
            summary=f"创建官方 Credit 活动「{title}」（奖励 {reward} Credit）",
            ip=_client_ip(request), severity="info",
        )
        return web.json_response(res, headers=_admin_headers())

    async def handle_admin_credits_event_toggle(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试访问超级管理员 Credit 积分治理接口")
        if err:
            return err
        event_id = request.match_info.get("event_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        active = bool(body.get("active", False))
        res = await credit_engine.admin_toggle_event(_sd(), event_id, active)
        if not res.get("ok"):
            return web.json_response(res, status=404, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "credit_event_toggle", "credit_event", event_id,
            summary=f"{'启用' if active else '停用'} Credit 活动 {event_id}",
            ip=_client_ip(request), severity="info",
        )
        return web.json_response(res, headers=_admin_headers())

    async def handle_admin_credits_refund(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试访问超级管理员 Credit 积分治理接口")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        kind = str(body.get("kind") or "theme").strip().lower()
        target_id = str(body.get("targetId") or "").strip()
        reason = str(body.get("reason") or "违规作品下架退还").strip()[:120]
        if not target_id:
            return web.json_response({"ok": False, "error": "请输入作品 ID"}, status=400, headers=_admin_headers())
        res = await credit_engine.admin_refund_work(_sd(), kind, target_id, reason=reason, operator=rec["adminId"])
        if not res.get("ok"):
            return web.json_response(res, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "credit_refund_work", f"{kind}:{target_id}", target_id,
            summary=f"退还违规作品 {kind}:{target_id} 兑换 Credit（{res.get('refundedBuyers')} 人共 {res.get('totalRefunded')} Credit）",
            reason=reason, ip=_client_ip(request), severity="warn",
        )
        return web.json_response(res, headers=_admin_headers())

    async def handle_admin_credits_ai_inflation(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试访问超级管理员 Credit AI 通胀研判接口")
        if err:
            return err
        res = await admin_security.ai_evaluate_credit_inflation(_sd())
        return web.json_response(res, headers=_admin_headers())

    # ==================== Tovi AI Full Management Hub (Super + Sub Admin RBAC) ====================
    async def handle_admin_tovi_ai_overview(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        is_super = (rec.get("role") == "super_admin")
        sd = _sd()
        ov = ai_assistant.get_admin_telemetry_overview(sd, identity_resolver=_resolve_user_identity)
        ov["config"] = ai_assistant.get_admin_config_view(sd, is_super=is_super)
        ov["canManageConfig"] = is_super
        ov["role"] = rec.get("role")
        return web.json_response(ov, headers=_admin_headers())

    async def handle_admin_tovi_ai_pricing_save(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试修改 Tovi AI 动态定价与配额引擎")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        sd = _sd()
        cfg = ai_assistant.load_ai_admin_config(sd)
        if "enabled" in body:
            cfg["enabled"] = bool(body["enabled"])
        for k, lo, hi in (
            ("dailyFreeLimit", 0, 1000),
            ("dailyCreditCap", 0, 2000),
            ("cooldownSeconds", 1, 60),
            ("maxInputChars", 100, 4000),
            ("maxContextTokens", 8192, 131072),
            ("maxOutputTokens", 1024, 65536),
            ("maxImagesPerMsg", 0, 10),
            ("maxImageMB", 1, 15),
            ("imageTtlMinutes", 10, 1440),
        ):
            if k in body:
                try:
                    cfg[k] = max(lo, min(hi, int(body[k])))
                except Exception:
                    pass
        pr = cfg.setdefault("pricing", {})
        pb = body.get("pricing") if isinstance(body.get("pricing"), dict) else body
        if "usdToCny" in pb:
            pr["usdToCny"] = max(1.0, min(20.0, round(float(pb["usdToCny"]), 4)))
        fx = float(pr.get("usdToCny") or 7.2)
        if "creditCnyUnit" in pb:
            cu = max(0.0001, min(10.0, round(float(pb["creditCnyUnit"]), 5)))
            pr["creditCnyUnit"] = cu
            pr["creditUsdUnit"] = round(cu / fx, 6)
        elif "creditUsdUnit" in pb:
            uu = max(0.00001, min(2.0, round(float(pb["creditUsdUnit"]), 6)))
            pr["creditUsdUnit"] = uu
            pr["creditCnyUnit"] = round(uu * fx, 5)
        if "minCreditsPerTurn" in pb:
            pr["minCreditsPerTurn"] = max(1, min(50, int(pb["minCreditsPerTurn"])))
        if "cacheHitCredits" in pb:
            pr["cacheHitCredits"] = max(0, min(20, int(pb["cacheHitCredits"])))
        for tier_key in ("offPeak", "peak"):
            tb = pb.get(tier_key)
            if isinstance(tb, dict):
                dst = pr.setdefault(tier_key, {})
                for fk in ("inputMissUsd", "inputHitUsd", "outputUsd"):
                    if fk in tb:
                        dst[fk] = max(0.0, min(100.0, round(float(tb[fk]), 5)))
                    cny_k = fk.replace("Usd", "Cny")
                    if cny_k in tb and fk not in tb:
                        dst[fk] = max(0.0, min(100.0, round(float(tb[cny_k]) / fx, 5)))
        ai_assistant.save_ai_admin_config(sd, cfg, updated_by=rec.get("displayName") or rec["adminId"])
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            "tovi_ai_pricing_update", "tovi_ai", "pricing",
            summary=f"更新 Tovi AI 动态定价：免费 {cfg['dailyFreeLimit']} 次/天，限购 {cfg['dailyCreditCap']} Credit，1 Credit=¥{pr.get('creditCnyUnit')}",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "config": ai_assistant.get_admin_config_view(sd, is_super=True)}, headers=_admin_headers())

    async def handle_admin_tovi_ai_provider_save(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试修改 Tovi AI 模型聚合商配置")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        sd = _sd()
        cfg = ai_assistant.load_ai_admin_config(sd)
        pid = re.sub(r"[^a-zA-Z0-9_\-]", "", str(body.get("id") or "").strip()) or ("prov_" + uuid.uuid4().hex[:8])
        name = str(body.get("name") or "").strip()[:60]
        base_url = str(body.get("baseUrl") or "").strip().rstrip("/")
        api_key = str(body.get("apiKey") or "").strip()
        enabled = bool(body.get("enabled", True))
        notes = str(body.get("notes") or "").strip()[:160]
        if not name:
            return web.json_response({"ok": False, "error": "请输入聚合商名称"}, status=400, headers=_admin_headers())
        provs = cfg.setdefault("providers", [])
        existing = next((p for p in provs if p.get("id") == pid), None)
        if existing:
            existing["name"] = name
            existing["enabled"] = enabled
            existing["notes"] = notes
            if not existing.get("useEnv"):
                if base_url:
                    existing["baseUrl"] = base_url
                if api_key and "****" not in api_key:
                    existing["apiKey"] = api_key
        else:
            if not base_url.startswith(("http://", "https://")):
                return web.json_response({"ok": False, "error": "请输入合法的 OpenAI 兼容 Base URL（以 https:// 开头）"}, status=400, headers=_admin_headers())
            if not api_key:
                return web.json_response({"ok": False, "error": "新增聚合商必须填写 API Key"}, status=400, headers=_admin_headers())
            provs.append({
                "id": pid, "name": name, "baseUrl": base_url, "apiKey": api_key,
                "useEnv": False, "enabled": enabled, "notes": notes,
            })
        ai_assistant.save_ai_admin_config(sd, cfg, updated_by=rec.get("displayName") or rec["adminId"])
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            "tovi_ai_provider_save", "tovi_ai_provider", pid,
            summary=f"保存 Tovi AI 模型聚合商：{name} ({pid})",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "providerId": pid, "config": ai_assistant.get_admin_config_view(sd, is_super=True)}, headers=_admin_headers())

    async def handle_admin_tovi_ai_provider_delete(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试删除 Tovi AI 模型聚合商")
        if err:
            return err
        pid = str(request.match_info.get("pid") or "").strip()
        if pid == "default_openai_env":
            return web.json_response({"ok": False, "error": "内置默认环境变量聚合商不可删除，可改为停用"}, status=400, headers=_admin_headers())
        sd = _sd()
        cfg = ai_assistant.load_ai_admin_config(sd)
        cfg["providers"] = [p for p in (cfg.get("providers") or []) if p.get("id") != pid]
        ai_assistant.save_ai_admin_config(sd, cfg, updated_by=rec.get("displayName") or rec["adminId"])
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            "tovi_ai_provider_delete", "tovi_ai_provider", pid,
            summary=f"删除 Tovi AI 自定义聚合商 {pid}",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "config": ai_assistant.get_admin_config_view(sd, is_super=True)}, headers=_admin_headers())

    async def handle_admin_tovi_ai_provider_fetch_models(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试拉取聚合商模型列表")
        if err:
            return err
        pid = str(request.match_info.get("pid") or "default_openai_env").strip()
        res = await ai_assistant.fetch_provider_models_live(_sd(), pid)
        return web.json_response(res, status=(200 if res.get("ok") else 400), headers=_admin_headers())

    async def handle_admin_tovi_ai_model_save(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试修改 Tovi AI 路由模型列表")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        sd = _sd()
        cfg = ai_assistant.load_ai_admin_config(sd)
        rec_id = re.sub(r"[^a-zA-Z0-9_\-]", "", str(body.get("id") or "").strip()) or ("m_" + uuid.uuid4().hex[:8])
        model_id = str(body.get("modelId") or "").strip()[:100]
        display_name = str(body.get("displayName") or model_id).strip()[:80]
        provider_id = str(body.get("providerId") or "default_openai_env").strip()
        roles = [str(r) for r in (body.get("roles") or []) if r in ("cheap_primary", "cheap_fallback", "hard_escalate", "vision_primary", "vision_fallback")]
        priority = max(1, min(999, int(body.get("priority") or 50)))
        enabled = bool(body.get("enabled", True))
        supports_vision = bool(body.get("supportsVision", False)) or any("vision" in r for r in roles)
        notes = str(body.get("notes") or "").strip()[:140]
        if not model_id:
            return web.json_response({"ok": False, "error": "请填写模型 ID（Model ID）"}, status=400, headers=_admin_headers())
        models = cfg.setdefault("models", [])
        existing = next((m for m in models if m.get("id") == rec_id), None)
        entry = {
            "id": rec_id, "modelId": model_id, "displayName": display_name,
            "providerId": provider_id, "roles": roles or ["cheap_fallback"],
            "priority": priority, "enabled": enabled, "supportsVision": supports_vision, "notes": notes,
        }
        if existing:
            existing.update(entry)
        else:
            models.append(entry)
        ai_assistant.save_ai_admin_config(sd, cfg, updated_by=rec.get("displayName") or rec["adminId"])
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            "tovi_ai_model_save", "tovi_ai_model", model_id,
            summary=f"保存 Tovi AI 路由模型：{model_id}（聚合商 {provider_id}，角色 {','.join(entry['roles'])}）",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "config": ai_assistant.get_admin_config_view(sd, is_super=True)}, headers=_admin_headers())

    async def handle_admin_tovi_ai_model_delete(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试删除 Tovi AI 路由模型")
        if err:
            return err
        mid = str(request.match_info.get("mid") or "").strip()
        sd = _sd()
        cfg = ai_assistant.load_ai_admin_config(sd)
        before = len(cfg.get("models") or [])
        cfg["models"] = [m for m in (cfg.get("models") or []) if m.get("id") != mid]
        if not cfg["models"]:
            return web.json_response({"ok": False, "error": "至少需保留 1 个可用路由模型"}, status=400, headers=_admin_headers())
        ai_assistant.save_ai_admin_config(sd, cfg, updated_by=rec.get("displayName") or rec["adminId"])
        if len(cfg["models"]) != before:
            admin_store.append_audit(
                sd, rec["adminId"], rec.get("displayName"), rec["role"],
                "tovi_ai_model_delete", "tovi_ai_model", mid,
                summary=f"删除 Tovi AI 路由模型记录 {mid}",
                ip=_client_ip(request), severity="warn",
            )
        return web.json_response({"ok": True, "config": ai_assistant.get_admin_config_view(sd, is_super=True)}, headers=_admin_headers())

    async def handle_admin_tovi_ai_user_action(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试操作 Tovi AI 用户配额/限制")
        if err:
            return err
        ref = str(request.match_info.get("ref") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        act = str(body.get("action") or "").strip().lower()
        sd = _sd()
        ident = _resolve_user_identity(ref)
        tok = ident.get("token") or watch_store.normalize_token(ref)
        if not tok:
            return web.json_response({"ok": False, "error": "未找到目标用户"}, status=404, headers=_admin_headers())
        if act == "reset_today":
            ai_assistant.admin_reset_user_today_quota(sd, tok)
            msg = f"已重置 {ident['nickname']} 今日 Tovi AI 免费与抵扣计数"
        elif act in ("block", "unblock"):
            ai_assistant.admin_set_user_ai_block(sd, tok, act == "block")
            msg = f"已{'限制' if act == 'block' else '恢复'} {ident['nickname']} 使用 Tovi AI"
        else:
            return web.json_response({"ok": False, "error": "不支持的操作类型"}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            f"tovi_ai_user_{act}", "user", tok,
            summary=msg, ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "message": msg}, headers=_admin_headers())

    # ==================== 14. Official QQ Bot Governance Hub (Super Admin Full Control) ====================

    async def handle_admin_qqbot_overview(request):
        sid, sess, rec, err = _require_admin(request)
        if err:
            return err
        is_super = (rec["role"] == "super_admin")
        ov = qq_bot.get_admin_qqbot_overview(_sd(), is_super=is_super, identity_resolver=_resolve_user_identity)
        return web.json_response(ov, headers=_admin_headers())

    async def handle_admin_qqbot_config_save(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试修改 QQ 官方机器人配置")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        sd = _sd()
        qq_bot.save_bot_config(sd, body if isinstance(body, dict) else {}, updated_by=rec.get("displayName") or rec["adminId"])
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            "qqbot_config_save", "qqbot", "config",
            summary="更新官方 QQ 机器人接入凭证、功能开关与限流配置", ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "config": qq_bot.get_public_config_view(sd, is_super=True)}, headers=_admin_headers())

    async def handle_admin_qqbot_test_conn(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试测试 QQ 机器人连接")
        if err:
            return err
        ok, tok, err_s = await asyncio.to_thread(qq_bot.get_access_token_sync, _sd(), True)
        if not ok:
            return web.json_response({"ok": False, "error": err_s}, status=400, headers=_admin_headers())
        return web.json_response({"ok": True, "message": "连接成功！已顺利获取腾讯 QQ 开放平台 AccessToken（有效期 7200 秒）。"}, headers=_admin_headers())

    async def handle_admin_qqbot_broadcast(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试通过 QQ 机器人发送群广播")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        sd = _sd()
        cfg = qq_bot.load_bot_config(sd)
        gid = str(body.get("groupOpenId") or cfg.get("officialGroupOpenId") or "").strip()
        content = str(body.get("content") or "").strip()
        if not gid:
            return web.json_response({"ok": False, "error": "请先填写目标群 Group OpenID（机器人进群后会自动捕获）"}, status=400, headers=_admin_headers())
        if not content:
            return web.json_response({"ok": False, "error": "播报内容不能为空"}, status=400, headers=_admin_headers())
        ok, res = await asyncio.to_thread(qq_bot.send_qq_message_sync, sd, "group", gid, content)
        if not ok:
            return web.json_response({"ok": False, "error": str(res)}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            sd, rec["adminId"], rec.get("displayName"), rec["role"],
            "qqbot_broadcast", "qqbot", gid,
            summary=f"向 QQ 群 {qq_bot.mask_openid(gid)} 发送官方播报（{len(content)} 字）", ip=_client_ip(request), severity="info",
        )
        return web.json_response({"ok": True, "message": "群播报已成功发出！"}, headers=_admin_headers())

    async def handle_admin_qqbot_simulate(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试使用 QQ 机器人指令模拟器")
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        text = str(body.get("text") or "").strip()
        sim_oid = str(body.get("qqOpenId") or "SIM_SUPER_ADMIN_001").strip()[:64]
        if not text:
            return web.json_response({"ok": False, "error": "请输入要模拟测试的指令或提问"}, status=400, headers=_admin_headers())
        qctx = ctx.get("qqbot_ctx")
        if not qctx:
            return web.json_response({"ok": False, "error": "QQ Bot 上下文未初始化"}, status=500, headers=_admin_headers())
        res = await qq_bot.process_bot_message(_sd(), qctx, sim_oid, text, group_openid="SIM_GROUP", scene="group", is_sim=True)
        return web.json_response({"ok": True, "result": res}, headers=_admin_headers())

    async def handle_admin_qqbot_user_action(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试管理 QQ 机器人绑定用户")
        if err:
            return err
        oid = str(request.match_info.get("oid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        act = str(body.get("action") or "").strip().lower()
        ok, msg = qq_bot.admin_user_action(_sd(), oid, act)
        if not ok:
            return web.json_response({"ok": False, "error": msg}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            f"qqbot_user_{act}", "qqbot_user", qq_bot.mask_openid(oid),
            summary=msg, ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "message": msg}, headers=_admin_headers())

    async def handle_admin_qqbot_sync_menus(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试同步 QQ 机器人官方指令面板与菜单")
        if err:
            return err
        res = await asyncio.to_thread(qq_bot.sync_official_menus_sync, _sd())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "qqbot_sync_menus", "qqbot", "panels_menu",
            summary=res.get("message") or "同步 QQ 机器人指令面板与菜单", ip=_client_ip(request), severity="info",
        )
        return web.json_response(res, status=200 if res.get("ok") else 400, headers=_admin_headers())

    async def handle_admin_qqbot_group_policy(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试修改 QQ 群协助群管策略")
        if err:
            return err
        gid = str(request.match_info.get("gid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        gp = qq_bot.update_group_policy(_sd(), gid, body if isinstance(body, dict) else {})
        if not gp:
            return web.json_response({"ok": False, "error": "无效的群 OpenID"}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "qqbot_group_policy", "qqbot_group", qq_bot.mask_openid(gid),
            summary=f"更新群 {gp.get('label') or qq_bot.mask_openid(gid)} 群管授权={gp.get('moderationEnabled')}",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "group": gp}, headers=_admin_headers())

    async def handle_admin_qqbot_group_moderate(request):
        sid, sess, rec, err = await _require_super(request, detail="尝试执行 QQ 群手动群管动作")
        if err:
            return err
        gid = str(request.match_info.get("gid") or "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        act = str(body.get("action") or "").strip().lower()
        target_uid = str(body.get("memberOpenId") or "").strip()
        target_mid = str(body.get("messageId") or "").strip()
        mins = int(body.get("minutes") or 10)
        gp = qq_bot.get_group_policy(_sd(), gid)
        if not gp or not gp.get("moderationEnabled"):
            return web.json_response({"ok": False, "error": "该群未开启协助群管授权，已拒绝越权执行"}, status=403, headers=_admin_headers())
        if act == "mute":
            ok, msg = await asyncio.to_thread(qq_bot.mute_group_member_sync, _sd(), gid, target_uid, mins, False)
        elif act == "unmute":
            ok, msg = await asyncio.to_thread(qq_bot.mute_group_member_sync, _sd(), gid, target_uid, 0, True)
        elif act == "kick":
            ok, msg = await asyncio.to_thread(qq_bot.kick_group_member_sync, _sd(), gid, target_uid)
        elif act == "recall":
            ok, msg = await asyncio.to_thread(qq_bot.recall_group_message_sync, _sd(), gid, target_mid)
        else:
            return web.json_response({"ok": False, "error": "不支持的群管动作"}, status=400, headers=_admin_headers())
        qq_bot._record_mod_event(_sd(), gid, target_uid or target_mid, "L3", f"超管手动执行({act})", msg, ok)
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            f"qqbot_mod_{act}", "qqbot_group", qq_bot.mask_openid(gid),
            summary=f"手动群管 {act} -> {msg}", ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": ok, "message": msg}, status=200 if ok else 400, headers=_admin_headers())

    app.router.add_get("/api/admin/v1/qqbot/overview", handle_admin_qqbot_overview)
    app.router.add_post("/api/admin/v1/qqbot/config", handle_admin_qqbot_config_save)
    app.router.add_post("/api/admin/v1/qqbot/test-connection", handle_admin_qqbot_test_conn)
    app.router.add_post("/api/admin/v1/qqbot/sync-menus", handle_admin_qqbot_sync_menus)
    app.router.add_post("/api/admin/v1/qqbot/groups/{gid}/policy", handle_admin_qqbot_group_policy)
    app.router.add_post("/api/admin/v1/qqbot/groups/{gid}/moderate", handle_admin_qqbot_group_moderate)
    app.router.add_post("/api/admin/v1/qqbot/broadcast", handle_admin_qqbot_broadcast)
    app.router.add_post("/api/admin/v1/qqbot/simulate", handle_admin_qqbot_simulate)
    app.router.add_post("/api/admin/v1/qqbot/users/{oid}/action", handle_admin_qqbot_user_action)

    app.router.add_get("/api/admin/v1/ai/review-mode", handle_admin_ai_review_mode_get)
    app.router.add_post("/api/admin/v1/ai/review-mode", handle_admin_ai_review_mode_set)
    app.router.add_get("/api/admin/v1/tovi-ai/overview", handle_admin_tovi_ai_overview)
    app.router.add_post("/api/admin/v1/tovi-ai/pricing", handle_admin_tovi_ai_pricing_save)
    app.router.add_post("/api/admin/v1/tovi-ai/providers/save", handle_admin_tovi_ai_provider_save)
    app.router.add_post("/api/admin/v1/tovi-ai/providers/{pid}/delete", handle_admin_tovi_ai_provider_delete)
    app.router.add_post("/api/admin/v1/tovi-ai/providers/{pid}/fetch-models", handle_admin_tovi_ai_provider_fetch_models)
    app.router.add_post("/api/admin/v1/tovi-ai/models/save", handle_admin_tovi_ai_model_save)
    app.router.add_post("/api/admin/v1/tovi-ai/models/{mid}/delete", handle_admin_tovi_ai_model_delete)
    app.router.add_post("/api/admin/v1/tovi-ai/users/{ref}/action", handle_admin_tovi_ai_user_action)
    async def handle_admin_sanctions_list(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        only_act = str(request.query.get("active") or "").lower() in ("1", "true")
        data = account_sanctions.list_all_sanctions(_sd(), only_active=only_act)
        wmap = watch_store.load_watches_map(_sd())
        for arr in (data["suspensions"], data["uploadBans"]):
            for x in arr:
                pt = x.get("primaryToken") or ""
                w = wmap.get(pt) or {}
                prof = watch_store._public_profile_view(w) if w else {}
                x["publicId"] = watch_store.public_id_for_token(_sd(), pt) if pt else ""
                x["nickname"] = prof.get("nickname") or w.get("alias") or x["publicId"] or "受限设备"
                x["model"] = w.get("model") or ""
        pending_appeals = [x for x in data["suspensions"] if x.get("active") and isinstance(x.get("appeal"), dict) and x["appeal"].get("status") == "pending"]
        return web.json_response({"ok": True, **data, "pendingAppeals": pending_appeals, "policyLabels": account_sanctions.POLICY_LABELS}, headers=_admin_headers())

    async def handle_admin_suspend_account(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ref = str(body.get("ref") or body.get("watchToken") or "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref) if ref else ""
        did = str(body.get("deviceId") or "").strip()
        ok, res = account_sanctions.suspend_account(
            _sd(),
            watch_token=tok,
            device_id=did,
            reason=body.get("reason") or "",
            policy_category=body.get("policyCategory") or "custom",
            hours=int(body.get("hours") or 0),
            allow_data_export=bool(body.get("allowDataExport", True)),
            admin_id=rec["adminId"],
            admin_name=rec.get("displayName"),
        )
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "suspend_account", "user", watch_store.public_id_for_token(_sd(), tok) if tok else did,
            summary=f"暂停账号({res['expiresAtText']}) 绑定设备数={len(res['deviceIds'])} 原因={res['reason'][:60]}",
            ip=_client_ip(request), severity="critical",
        )
        return web.json_response({"ok": True, "sanction": res, "message": f"账号已暂停（{res['expiresAtText']}），已锁定设备识别码与绑定号"}, headers=_admin_headers())

    async def handle_admin_lift_suspension(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            body = {}
        ref = str(body.get("ref") or body.get("watchToken") or "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref) if ref else ""
        ok, res = account_sanctions.lift_suspension(
            _sd(), sanction_id=str(body.get("sanctionId") or ""), watch_token=tok,
            admin_name=rec.get("displayName"), note=str(body.get("note") or ""),
        )
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "lift_suspension", "user", res.get("sanctionId") or tok,
            summary=f"解除账号暂停：{res.get('liftNote')}", ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "sanction": res, "message": "已解除账号暂停"}, headers=_admin_headers())

    async def handle_admin_suspension_appeal_review(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        sanction_id = request.match_info.get("sanction_id", "").strip()
        try:
            body = await request.json()
        except Exception:
            body = {}
        ok, res = account_sanctions.review_suspension_appeal(
            _sd(), sanction_id, action=str(body.get("action") or ""),
            admin_name=rec.get("displayName"), note=str(body.get("note") or ""),
        )
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            f"suspension_appeal_{body.get('action')}", "sanction", sanction_id,
            summary=f"复核账号暂停申诉：{body.get('action')} {str(body.get('note') or '')[:60]}",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "sanction": res, "message": "已完成账号暂停申诉复核"}, headers=_admin_headers())

    async def handle_admin_upload_ban(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400, headers=_admin_headers())
        ref = str(body.get("ref") or body.get("watchToken") or "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref) if ref else ""
        did = str(body.get("deviceId") or "").strip()
        ok, res = account_sanctions.ban_upload_api(
            _sd(),
            watch_token=tok,
            device_id=did,
            hours=int(body.get("hours") or 0),
            permanent=bool(body.get("permanent")),
            reason=body.get("reason") or "",
            admin_id=rec["adminId"],
            admin_name=rec.get("displayName"),
        )
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        if tok:
            ban_desc = "永久封禁" if res["isPermanent"] else f"{res['hours']} 小时，至 {res['expiresAtText']}"
            watch_store.push_notification(
                _sd(), tok, "system",
                snippet=f"您的作品上传接口已被限制（{ban_desc}）：{res['reason']}",
            )
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "ban_upload_api", "user", watch_store.public_id_for_token(_sd(), tok) if tok else did,
            summary=f"封禁上传接口({'永久' if res['isPermanent'] else str(res['hours']) + 'h'}) 原因={res['reason'][:60]}",
            ip=_client_ip(request), severity="warn",
        )
        return web.json_response({"ok": True, "uploadBan": res, "message": f"已封禁上传接口（{'永久封禁' if res['isPermanent'] else str(res['hours']) + ' 小时'}）"}, headers=_admin_headers())

    async def handle_admin_lift_upload_ban(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        try:
            body = await request.json()
        except Exception:
            body = {}
        ref = str(body.get("ref") or body.get("watchToken") or "").strip()
        tok = watch_store.resolve_author_ref(_sd(), ref) if ref else ""
        ok, res = account_sanctions.lift_upload_ban(
            _sd(), ban_id=str(body.get("banId") or ""), watch_token=tok, admin_name=rec.get("displayName"),
        )
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=400, headers=_admin_headers())
        admin_store.append_audit(
            _sd(), rec["adminId"], rec.get("displayName"), rec["role"],
            "lift_upload_ban", "user", res.get("banId") or tok,
            summary="解除上传接口封禁", ip=_client_ip(request), severity="info",
        )
        return web.json_response({"ok": True, "uploadBan": res, "message": "已解除上传接口封禁"}, headers=_admin_headers())

    async def handle_admin_image_moderation(request):
        sid, sess, rec, err = _require_admin_with_sid(request)
        if err:
            return err
        st_f = str(request.query.get("status") or "").strip()
        rows = vision_safety.list_moderation_records(_sd(), status_filter=st_f, limit=100)
        return web.json_response({"ok": True, "records": rows}, headers=_admin_headers())

    app.router.add_get("/api/admin/v1/sanctions", handle_admin_sanctions_list)
    app.router.add_post("/api/admin/v1/sanctions/suspend", handle_admin_suspend_account)
    app.router.add_post("/api/admin/v1/sanctions/lift-suspension", handle_admin_lift_suspension)
    app.router.add_post("/api/admin/v1/sanctions/appeal/{sanction_id}/review", handle_admin_suspension_appeal_review)
    app.router.add_post("/api/admin/v1/sanctions/upload-ban", handle_admin_upload_ban)
    app.router.add_post("/api/admin/v1/sanctions/lift-upload-ban", handle_admin_lift_upload_ban)
    app.router.add_get("/api/admin/v1/image-moderation", handle_admin_image_moderation)

    app.router.add_get("/api/admin/v1/credits/overview", handle_admin_credits_overview)
    app.router.add_post("/api/admin/v1/credits/ai-inflation", handle_admin_credits_ai_inflation)
    app.router.add_post("/api/admin/v1/credits/adjust", handle_admin_credits_adjust)
    app.router.add_post("/api/admin/v1/credits/events/create", handle_admin_credits_event_create)
    app.router.add_post("/api/admin/v1/credits/events/{event_id}/toggle", handle_admin_credits_event_toggle)
    app.router.add_post("/api/admin/v1/credits/refund", handle_admin_credits_refund)
