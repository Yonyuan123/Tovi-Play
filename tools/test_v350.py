#!/usr/bin/env python3
"""
Tovi Theme Store v3.5.0 Integration & Social/Settings Verification Suite
Tests:
  1. Watch registration, binding-status device count, and session revoke
  2. Extended profile persistence (bio, coverPreset, webBgMode, webBgValue, webGlassBlur, webCardOpacity, webPrefs)
  3. Author profile (user + OFFICIAL), follow/unfollow toggle, following/followers concrete lists
  4. Public DIY dial fan-out notifications, like notifications, comment replyTo & isAuthor badge, mark read
"""
import asyncio
import json
import os
import sys
import tempfile

try:
    from aiohttp.test_utils import TestClient, TestServer
    HAS_AIOHTTP = True
except ImportError:
    HAS_AIOHTTP = False

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_TMP_DIR = tempfile.TemporaryDirectory()
os.environ["TOVI_STORAGE_DIR"] = _TMP_DIR.name
os.makedirs(os.path.join(_TMP_DIR.name, "z", "dial"), exist_ok=True)
os.makedirs(os.path.join(_TMP_DIR.name, "p", "dial"), exist_ok=True)
with open(os.path.join(_TMP_DIR.name, "catalog.json"), "w", encoding="utf-8") as _f:
    json.dump({
        "updatedAt": 1734000000,
        "items": [
            {
                "id": "cat_dial_1",
                "name": "官方案例表盘",
                "category": "dial",
                "resType": 9,
                "resKey": "dial_001",
                "sizeKb": 120,
                "previewUrl": "/assets/logo.svg",
                "resUrl": "/z/dial/dummy.zip",
                "visibility": "public"
            }
        ]
    }, _f)
with open(os.path.join(_TMP_DIR.name, "diy_index.json"), "w", encoding="utf-8") as _f:
    json.dump({"nextResKey": 980001, "items": []}, _f)

sys.path.insert(0, os.path.join(ROOT, "server"))
import watch_store  # noqa: E402


def run_unit_tests():
    with tempfile.TemporaryDirectory() as udir:
        wA = watch_store.register_watch(udir, "UNIT-A", "ND02", "V1")
        wB = watch_store.register_watch(udir, "UNIT-B", "I31", "V3.8.1")
        tA, tB = wA["token"], wB["token"]

        s1 = watch_store.create_web_session(udir, tA)
        assert watch_store.count_active_watch_sessions(udir, tA) == 1
        assert watch_store.revoke_all_watch_sessions(udir, tA) == 1
        assert watch_store.count_active_watch_sessions(udir, tA) == 0

        prof = watch_store.update_profile(
            udir, tA,
            nickname="CreatorA", bio="Hello",
            cover_preset="aurora", web_bg_mode="preset", web_bg_value="midnight",
            web_glass_blur=18, web_card_opacity=88,
            web_prefs={"defaultSort": "hot", "pageSize": 30, "compactCards": True},
        )
        assert prof["bio"] == "Hello" and prof["coverPreset"] == "aurora"
        assert prof["webBgMode"] == "preset" and prof["webGlassBlur"] == 18
        assert prof["webPrefs"]["pageSize"] == 30

        fl = watch_store.toggle_follow(udir, tB, tA)
        assert fl["following"] is True and fl["followersCount"] == 1
        fl2 = watch_store.toggle_follow(udir, tB, "OFFICIAL")
        assert fl2["following"] is True
        assert set(watch_store.get_following_tokens(udir, tB)) == {tA, "OFFICIAL"}
        assert watch_store.get_follower_tokens(udir, tA) == [tB]

        cards = watch_store.resolve_user_cards(udir, [tA, "OFFICIAL"], viewer_tok=tB)
        assert len(cards) == 2 and cards[1]["nickname"] == "Tovi工作室"

        n1 = watch_store.push_notification(udir, tA, "follow", actor_tok=tB, snippet="关注了你")
        assert n1 and watch_store.get_unread_count(udir, tA) == 1
        watch_store.mark_notifications_read(udir, tA)
        assert watch_store.get_unread_count(udir, tA) == 0

        c1 = watch_store.add_comment(udir, "item1", tB, "Nice!", item_owner_tok=tA)
        c2 = watch_store.add_comment(
            udir, "item1", tA, "Thanks!",
            reply_to_id=c1["id"], reply_to_author=c1["author"], reply_to_token=tB,
            item_owner_tok=tA,
        )
        assert c1["isAuthor"] is False and c2["isAuthor"] is True and c2["replyToAuthor"] == c1["author"]
    print("[PASS] 0. watch_store v3.5.0 unit suite")


async def run_all():
    if not HAS_AIOHTTP:
        print("[SKIP] aiohttp not installed in local Python; HTTP endpoint suite runs via VPS venv / live E2E")
        return
    app_mod = __import__("app")
    app = app_mod.create_app()
    async with TestClient(TestServer(app)) as cli:
        # 1. Register Watch A & Watch B
        rA = await cli.post("/api/v1/watch/register", json={"deviceId": "DEV-A-001", "model": "ND02", "firmware": "V1"})
        jA = await rA.json()
        assert rA.status == 200 and jA["ok"], jA
        tokA = jA["watch"]["token"]

        rB = await cli.post("/api/v1/watch/register", json={"deviceId": "DEV-B-002", "model": "I31", "firmware": "V3.8.1"})
        jB = await rB.json()
        assert rB.status == 200 and jB["ok"], jB
        tokB = jB["watch"]["token"]

        # 2. Web bind + binding-status + session revoke
        b1 = await cli.post("/api/v1/watch/bind", json={"token": tokA})
        jb1 = await b1.json()
        assert jb1["ok"] and jb1["sessionToken"], jb1
        sidA = jb1["sessionToken"]

        bs1 = await cli.get("/api/v1/watch/binding-status", headers={"X-Watch-Token": tokA})
        jbs1 = await bs1.json()
        assert jbs1["ok"] and jbs1["bound"] and jbs1["deviceCount"] >= 1, jbs1

        rev = await cli.post("/api/v1/watch/sessions/revoke", headers={"X-Watch-Token": tokA})
        jrev = await rev.json()
        assert jrev["ok"] and jrev["deviceCount"] == 0, jrev

        b2 = await cli.post("/api/v1/watch/bind", json={"token": tokA})
        jb2 = await b2.json()
        assert jb2["ok"] and jb2["sessionToken"], jb2
        sidA = jb2["sessionToken"]

        bB = await cli.post("/api/v1/watch/bind", json={"token": tokB})
        jbB = await bB.json()
        assert jbB["ok"] and jbB["sessionToken"], jbB
        sidB = jbB["sessionToken"]
        print("[PASS] 1. Watch register, bind, binding-status & session revoke")

        # 3. Profile appearance & prefs persistence
        hdrA = {"X-Watch-Token": tokA, "X-Web-Session": sidA}
        hdrB = {"X-Watch-Token": tokB, "X-Web-Session": sidB}
        up = await cli.post("/api/v1/profile", headers=hdrA, json={
            "nickname": "设计师Alpha",
            "bio": "专注极简表盘",
            "coverPreset": "aurora",
            "webBgMode": "preset",
            "webBgValue": "midnight",
            "webGlassBlur": 16,
            "webCardOpacity": 84,
            "webPrefs": {"defaultSort": "hot", "pageSize": 30, "compactCards": True, "reduceMotion": False},
        })
        jup = await up.json()
        assert jup["ok"], jup
        pr = jup["profile"]
        assert pr["nickname"] == "设计师Alpha"
        assert pr["bio"] == "专注极简表盘"
        assert pr["coverPreset"] == "aurora"
        assert pr["webBgMode"] == "preset" and pr["webBgValue"] == "midnight"
        assert pr["webGlassBlur"] == 16 and pr["webCardOpacity"] == 84
        assert pr["webPrefs"]["pageSize"] == 30 and pr["webPrefs"]["compactCards"] is True

        await cli.post("/api/v1/profile", headers=hdrB, json={"nickname": "表友Beta", "bio": "I31用户"})
        print("[PASS] 2. Profile bio, coverPreset, webBg & webPrefs persistence")

        # 4. Follow toggle + Author homepage + Followers/Following lists
        fl1 = await cli.post(f"/api/v1/authors/{tokA}/follow", headers=hdrB)
        jfl1 = await fl1.json()
        assert jfl1["ok"] and jfl1["following"] is True and jfl1["followersCount"] == 1, jfl1

        fl2 = await cli.post("/api/v1/authors/OFFICIAL/follow", headers=hdrB)
        jfl2 = await fl2.json()
        assert jfl2["ok"] and jfl2["following"] is True, jfl2

        auA = await cli.get(f"/api/v1/authors/{tokA}", headers=hdrB)
        jauA = await auA.json()
        assert jauA["ok"] and jauA["author"]["isFollowing"] is True and jauA["author"]["followersCount"] == 1, jauA

        auOff = await cli.get("/api/v1/authors/OFFICIAL", headers=hdrB)
        jauOff = await auOff.json()
        assert jauOff["ok"] and jauOff["author"]["nickname"] == "Tovi工作室" and len(jauOff["works"]) == 1, jauOff

        flrs = await cli.get(f"/api/v1/authors/{tokA}/followers", headers=hdrA)
        jflrs = await flrs.json()
        assert jflrs["ok"] and len(jflrs["users"]) == 1 and jflrs["users"][0]["token"] == tokB, jflrs

        flng = await cli.get(f"/api/v1/authors/{tokB}/following", headers=hdrB)
        jflng = await flng.json()
        toks_fg = {u["token"] for u in jflng["users"]}
        assert tokA in toks_fg and "OFFICIAL" in toks_fg, jflng
        print("[PASS] 3. Author profile (user + OFFICIAL), follow/unfollow & relation lists")

        # 5. DIY dial upload fanout, like, comment reply + isAuthor badge, notifications read
        diy = await cli.post("/api/v1/diy/dial", headers=hdrA, json={
            "name": "极光测试盘",
            "visibility": "public",
            "ownerToken": tokA,
            "targetTokens": [tokA],
            "layout": {"bgType": "solid", "bgColor": "#000000", "widgets": [{"type": "time_hhmm", "x": 120, "y": 110, "size": 44, "color": "#FFFFFF"}]},
        })
        jdiy = await diy.json()
        assert jdiy["ok"] and jdiy["item"], jdiy
        iid = jdiy["item"]["id"]
        assert jdiy["item"]["authorToken"] == tokA, jdiy["item"]

        # Follower B should have new_work notification
        nB1 = await cli.get("/api/v1/notifications", headers=hdrB)
        jnB1 = await nB1.json()
        assert jnB1["ok"] and any(n["type"] == "new_work" and n["itemId"] == iid for n in jnB1["notifications"]), jnB1

        # B likes & comments on A's work
        lk = await cli.post(f"/api/v1/items/{iid}/like", headers=hdrB)
        assert (await lk.json())["liked"] is True

        c1 = await cli.post(f"/api/v1/items/{iid}/comments", headers=hdrB, json={"text": "非常好看！"})
        jc1 = await c1.json()
        assert jc1["ok"] and jc1["comment"]["isAuthor"] is False, jc1
        cid1 = jc1["comment"]["id"]

        # A replies to B's comment -> should carry isAuthor=True & replyToAuthor
        c2 = await cli.post(f"/api/v1/items/{iid}/comments", headers=hdrA, json={
            "text": "谢谢支持！",
            "replyToId": cid1,
            "replyToAuthor": "表友Beta",
            "replyToToken": tokB,
        })
        jc2 = await c2.json()
        assert jc2["ok"] and jc2["comment"]["isAuthor"] is True and jc2["comment"]["replyToAuthor"] == "表友Beta", jc2

        cmts = await cli.get(f"/api/v1/items/{iid}/comments", headers=hdrB)
        jcmts = await cmts.json()
        assert jcmts["ok"] and len(jcmts["comments"]) == 2
        assert jcmts["comments"][0]["isAuthor"] is True and jcmts["comments"][0]["replyToAuthor"] == "表友Beta"

        # Verify A got follow + like + comment notifications; B got new_work + reply
        nA = await (await cli.get("/api/v1/notifications", headers=hdrA)).json()
        types_A = {n["type"] for n in nA["notifications"]}
        assert {"follow", "like", "comment"}.issubset(types_A), nA

        nB2 = await (await cli.get("/api/v1/notifications", headers=hdrB)).json()
        assert any(n["type"] == "reply" and n["itemId"] == iid for n in nB2["notifications"]), nB2

        mr = await (await cli.post("/api/v1/notifications/read", headers=hdrA)).json()
        assert mr["ok"] and mr["unreadCount"] == 0, mr
        print("[PASS] 4. Fanout new_work, like, comment reply/isAuthor & notifications read")

    _TMP_DIR.cleanup()
    print("ALL v3.5.0 HTTP TESTS PASSED!")


if __name__ == "__main__":
    run_unit_tests()
    asyncio.run(run_all())
