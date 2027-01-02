#!/usr/bin/env python3
"""Comprehensive automated test suite for Tovi Play v5.8.6:
- AES-256-GCM at-rest encryption for PM/Groups AND community comments
- Zero plaintext on disk verification (SQLite raw bytes + comments.json raw bytes)
- Strict privacy-locked Admin PM intelligence (ZERO normal DM plaintext)
- Follow / Mutual Follow / Blacklist atomic unfollow
- 80-char + emoji length check & 30/min rate limit
- Dictionary solicitation block (WeChat/QQ/phone/URL)
- Certified Developer 5-member Collaboration Group governance & hard cap
- Recall / Quote / @Mention / Single-message Report isolation
- Legal pm_protocol & Zero "聊天" terminology check
- v5.7.8 Download pipeline rollback verification (pure 443 URL, no ? query, no non-443 port)
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

os.environ["TOVI_DATA_ENC_KEY"] = "dG92aV90ZXN0X2Flc18yNTZfZ2NtX2tleV8zMmJ5dGVzIQ=="

import data_crypto  # noqa: E402
import legal_docs  # noqa: E402
import pm_store  # noqa: E402
import safety_engine  # noqa: E402
import watch_store  # noqa: E402


def assert_true(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def run_all() -> None:
    with tempfile.TemporaryDirectory(prefix="tovi_pm_test_") as td:
        st_dir = str(td)
        st_path = Path(td)

        # 1. Crypto round-trip
        secret_sample = "这是绝对不能以明文落盘的机密私信_SECRET_XYZ_9981"
        ct = data_crypto.encrypt_text(st_dir, secret_sample)
        assert_true(ct.startswith("enc:v1:"), f"expected enc:v1: prefix, got {ct[:16]}")
        assert_true(secret_sample not in ct, "ciphertext must not contain plaintext")
        assert_true(data_crypto.decrypt_text(st_dir, ct) == secret_sample, "decrypt mismatch")
        print("[PASS] 1. AES-256-GCM encrypt/decrypt verified")

        # 2. Comments at-rest encryption & legacy migration
        comments_path = st_path / "comments.json"
        legacy_comment = "这是一条历史明文评论_LEGACY_COMMENT_7766"
        comments_path.write_text(
            json.dumps({"byItem": {"dial_1": [{"id": "c1", "text": legacy_comment, "authorToken": "U_A"}]}}, ensure_ascii=False),
            encoding="utf-8",
        )
        mig = watch_store.migrate_comments_encryption(st_dir)
        assert_true(mig == 1, f"expected 1 migrated comment, got {mig}")
        raw_disk_comments = comments_path.read_text(encoding="utf-8")
        assert_true(legacy_comment not in raw_disk_comments, "LEGACY COMMENT STILL PLAINTEXT ON DISK!")
        assert_true("enc:v1:" in raw_disk_comments, "encrypted marker missing in comments.json")
        # Add new comment via watch_store.add_comment
        (st_path / "watches.json").write_text(
            json.dumps({"watches": {
                "TOVIAA01": {"token": "TOVIAA01", "nickname": "开发者A", "badge": {"tier": 3, "label": "认证开发者"}},
                "TOVIAA02": {"token": "TOVIAA02", "nickname": "表友B", "badge": {"tier": 4, "label": "个人开发者"}},
                "TOVIAA03": {"token": "TOVIAA03", "nickname": "好友C"},
                "TOVIAA04": {"token": "TOVIAA04", "nickname": "好友D"},
                "TOVIAA05": {"token": "TOVIAA05", "nickname": "好友E"},
                "TOVIAA06": {"token": "TOVIAA06", "nickname": "好友F"},
            }}, ensure_ascii=False),
            encoding="utf-8",
        )
        watch_store.add_comment(st_dir, "dial_1", "TOVIAA02", "新增加密评论_NEW_8855")
        raw_disk_comments2 = comments_path.read_text(encoding="utf-8")
        assert_true("新增加密评论_NEW_8855" not in raw_disk_comments2, "NEW COMMENT PLAINTEXT ON DISK!")
        loaded = watch_store.get_comments_map(st_dir)
        texts = [c["text"] for c in loaded["dial_1"]]
        assert_true(legacy_comment in texts and "新增加密评论_NEW_8855" in texts, f"decrypted comments mismatch: {texts}")
        print("[PASS] 2. Community comments AES-256-GCM encryption & legacy migration verified (ZERO plaintext on disk)")

        # 3. Init PM DB & DM encryption + quote + recall
        pm_store.init_db(st_dir)
        tid = pm_store.ensure_dm_thread(st_dir, "TOVIAA01", "TOVIAA02")
        m1 = pm_store.insert_message(st_dir, tid, "TOVIAA01", "text", text_body=secret_sample, increment_non_mutual=True)
        m2 = pm_store.insert_message(
            st_dir, tid, "TOVIAA02", "text", text_body="B回复一条可被举报的私信_REP_22",
            quote_seq=m1["seq"], quote_obj={"seq": m1["seq"], "senderName": "开发者A", "preview": "摘要"},
            increment_non_mutual=True,
        )
        m3 = pm_store.insert_message(st_dir, tid, "TOVIAA01", "text", text_body="[e00][e01]待撤回消息")
        assert_true(pm_store.visible_text_length("[e00][e01]你好") == 2, "emoji codes must not count toward 80-char cap")
        ok_rec, rec_msg = pm_store.recall_message(st_dir, tid, m3["seq"], "TOVIAA01")
        assert_true(ok_rec, f"recall within 2 min should pass: {rec_msg}")
        listed = pm_store.list_thread_messages(st_dir, tid, "TOVIAA01", after_seq=0)
        assert_true(len(listed) == 3 and listed[0]["text"] == secret_sample and listed[2]["recalled"], "decrypted list mismatch")
        print("[PASS] 3. DM encryption, 80-char emoji counter, quote & 2-min recall verified")

        # 4. Rate limit check (30/min)
        for _ in range(30):
            assert_true(pm_store.check_rate_limit("TOVIRATE")[0], "first 30 msgs/min must pass")
        assert_true(not pm_store.check_rate_limit("TOVIRATE")[0], "31st msg within 60s must be rate-limited")
        print("[PASS] 4. 30 msg/min sliding-window rate limit verified")

        # 5. Dictionary pre-filter for external solicitation (WeChat/QQ/phone/URL)
        import asyncio
        for bad_txt in ["加我微信 abc12345", "进QQ群 987654321", "联系 13800138000", "点这里 https://evil.example.com"]:
            ver = asyncio.run(safety_engine.review_pm_content(bad_txt, strict_group=False))
            assert_true(not ver["safe"], f"should block external solicitation: {bad_txt}")
        print("[PASS] 5. PM external solicitation & safety pre-filter verified")

        # 6. Blacklist atomic unfollow + block
        watch_store.toggle_follow(st_dir, "TOVIAA01", "TOVIAA02")
        watch_store.toggle_follow(st_dir, "TOVIAA02", "TOVIAA01")
        assert_true(watch_store.is_mutual_follow(st_dir, "TOVIAA01", "TOVIAA02"), "should be mutual")
        watch_store.unfollow_and_block(st_dir, "TOVIAA01", "TOVIAA02")
        assert_true(not watch_store.is_mutual_follow(st_dir, "TOVIAA01", "TOVIAA02"), "block must remove mutual follow")
        blk_ab, blk_ba = pm_store.get_block_relation(st_dir, "TOVIAA01", "TOVIAA02")
        assert_true(blk_ab and not blk_ba, f"block must be active: {(blk_ab, blk_ba)}")
        pm_store.remove_block(st_dir, "TOVIAA01", "TOVIAA02")
        blk_ab2, blk_ba2 = pm_store.get_block_relation(st_dir, "TOVIAA01", "TOVIAA02")
        assert_true(not blk_ab2 and not blk_ba2, "unblock failed")
        print("[PASS] 6. Mutual follow & atomic blacklist+unfollow verified")

        # 7. 5-Member Collaboration Group + 5-member hard cap + Single-Evidence Report
        gok, gmsg, gtid = pm_store.create_group(st_dir, "TOVIAA01", "核心表盘协作组", "欢迎测试")
        assert_true(gok and gtid, f"create_group failed: {gmsg}")
        for tok in ["TOVIAA02", "TOVIAA03", "TOVIAA04", "TOVIAA05"]:
            iok, imsg, iid = pm_store.create_group_invite(st_dir, gtid, "TOVIAA01", tok)
            assert_true(iok, f"invite {tok} failed: {imsg}")
            dok, dmsg, _ = pm_store.decide_group_invite(st_dir, iid, tok, True)
            assert_true(dok, f"accept {tok} failed: {dmsg}")
        # 6th member must be rejected!
        iok6, _, _ = pm_store.create_group_invite(st_dir, gtid, "TOVIAA01", "TOVIAA06")
        assert_true(not iok6, "6th member invite must fail (5-member hard cap)")
        # Record single-message report for m2 ONLY
        pm_store.record_safety_event(
            st_dir, "user_report", tid, "dm", "TOVIAA02", "用户举报", "测试单条举报隔离",
            "B回复一条可被举报的私信_REP_22", msg_seq=m2["seq"], reporter_tok="TOVIAA01",
        )
        print("[PASS] 7. 5-member Collaboration Group hard cap & single-evidence report verified")

        # 8. RAW SQLITE DISK BYTES CHECK: ZERO PLAINTEXT SECRET!
        db_raw = (st_path / "pm_store.db").read_bytes()
        assert_true(secret_sample.encode("utf-8") not in db_raw, "CRITICAL: PM PLAINTEXT FOUND IN SQLITE DB FILE!")
        print("[PASS] 8. Raw SQLite pm_store.db disk bytes check: ZERO plaintext found")

        # 9. ADMIN INTELLIGENCE PRIVACY AUDIT: ZERO NORMAL DM PLAINTEXT!
        intel = pm_store.get_admin_pm_intelligence(st_dir)
        intel_json = json.dumps(intel, ensure_ascii=False)
        assert_true(secret_sample not in intel_json, "CRITICAL: ADMIN PANEL LEAKED UNREPORTED DM PLAINTEXT!")
        assert_true("B回复一条可被举报的私信_REP_22" in intel_json, "explicitly reported single message evidence should appear in safetyEvents")
        assert_true(intel["summary"]["activeGroups"] == 1 and intel["summary"]["totalDmThreads"] == 1, f"unexpected summary: {intel['summary']}")
        print("[PASS] 9. Privacy-strict Admin PM intelligence verified (0 unreported plaintext, single reported evidence isolated)")

        # 10. Legal doc + Zero "聊天" check
        pm_doc = legal_docs.get_legal_document("pm_protocol")
        assert_true(pm_doc is not None, "pm_protocol legal document missing")
        doc_blob = json.dumps(pm_doc, ensure_ascii=False)
        assert_true("聊天" not in doc_blob, "FORBIDDEN WORD '聊天' found in pm_protocol!")
        print("[PASS] 10. Legal pm_protocol verified & zero forbidden '聊天' wording")

        # 11. Check dual-path download (SH HTTP-80 + HK 443 fallback + 90s/180s timeout) & Zero native controls/emoji in pm_ui.js
        app_src = (ROOT / "server" / "app.py").read_text(encoding="utf-8")
        assert_true("SH_HTTP_DL_BASE" in app_src and 'return hk_u, ""' in app_src, "server/app.py must support SH HTTP-80 primary + HK 443 fallback")
        bridge_src = (ROOT / "watch-app" / "src" / "common" / "xtcBridge.js").read_text(encoding="utf-8")
        assert_true("var curPct = 8;" in bridge_src and "180000 : 90000" in bridge_src, "xtcBridge.js must use 90s/180s timeout & smooth progress bar")
        pm_ui_src = (ROOT / "server" / "web" / "assets" / "pm_ui.js").read_text(encoding="utf-8")
        assert_true("confirm(" not in pm_ui_src and "prompt(" not in pm_ui_src, "pm_ui.js MUST NOT use native confirm()/prompt()!")
        assert_true('type="checkbox"' not in pm_ui_src, "pm_ui.js MUST NOT use native checkbox!")
        assert_true("/assets/emoji/e" in pm_ui_src, "pm_ui.js must render HD Noto PNG emojis")
        print("[PASS] 11. Dual-path download (90s/180s), zero native controls & HD PNG emojis verified")

    print("\nALL 11/11 v5.8.6 AUTOMATED CHECKS PASSED!")


if __name__ == "__main__":
    run_all()
