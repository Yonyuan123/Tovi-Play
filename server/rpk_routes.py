#!/usr/bin/env python3
"""
Tovi Play - RPK App Store & Multi-Version Update Routes.
Isolated from Theme Store catalog endpoints while reusing watch_store
comments, likes, favorites, notifications, feedback, and author profiles.
"""
import asyncio
import json
import os
import re
import time
import urllib.parse
import uuid

from aiohttp import web

import account_sanctions
import beta_channel
import cos_sync
import credit_engine
import legal_docs
import rpk_engine
import safety_engine
import link_inspector
import validator
import vision_safety
import watch_store


METHOD_LABELS = {
    "1": "方式1·系统安装器URL直装",
    "2": "方式2·缓存后系统安装器",
    "3": "方式3·本地解压直写",
    "4": "方式4·云端分片直写",
}


def _normalize_rpk_media_url(u, public_base):
    """Map stored S3 Object Storage rpk_media/... URLs to canonical non-expiring /rpk-media/... URLs."""
    s = str(u or "").strip()
    if not s:
        return ""
    base = str(public_base or "").rstrip("/")
    no_qs = s.split("?", 1)[0]
    marker = "/rpk_media/"
    idx = no_qs.find(marker)
    if idx >= 0:
        rel = no_qs[idx + len(marker):].lstrip("/")
        if rel:
            return f"{base}/rpk-media/{rel}"
    return s


def _refresh_rpk_pkg_pair(rpk_url, fallback_url="", public_base=""):
    """Resolve (primary, fallback) RPK package download URLs: Dual-Cert primary + Relay fallback for watch compatibility."""
    s = str(rpk_url or "").strip()
    fb = str(fallback_url or "").strip()
    if not s:
        s = fb
    if not s:
        return "", ""
    key = cos_sync.extract_storage_key(s)
    if not key:
        no_qs = s.split("?", 1)[0]
        if "/rpk-media/pkgs/" in no_qs:
            fn = no_qs.split("/rpk-media/pkgs/", 1)[1].lstrip("/")
            if fn:
                key = f"rpk_apps/{fn}"
    pub_base = (str(public_base or "").strip() or os.environ.get("TOVI_PUBLIC_BASE", "https://play.example.com")).rstrip("/")
    relay_base = os.environ.get("TOVI_WATCH_RELAY_BASE", "https://api.example.com").rstrip("/")
    cb, cr, _, _, _ = cos_sync._get_cos_config()
    if cb and cr and cos_sync.is_cos_healthy_nonblocking():
        if key and key.startswith("rpk_apps/"):
            quoted = "/".join(urllib.parse.quote(seg, safe="-_.~") for seg in key.split("/") if seg)
            fn = key[len("rpk_apps/"):].lstrip("/")
            return f"https://{cb}.cos.{cr}.myqcloud.com/{quoted}", (f"{pub_base}/rpk-media/pkgs/{fn}" if fn else fb)
    # Serve high-speed query-free S3 public CDN when public-read rules are active (port 443);
    # otherwise serve standard port-443 Dual-Cert Primary (native Method-1 installer rejects non-443 ports)
    # + Low-RTT Edge Relay FALLBACK (Methods 2/3 already prioritize fastS3Url on port 443).
    if cos_sync.s3_enabled() and key and key.startswith("rpk_apps/"):
        fn = key[len("rpk_apps/"):].lstrip("/")
        if cos_sync.is_s3_public_ready_nonblocking():
            pub_s3 = cos_sync.s3_public_url_for_key(key)
            return pub_s3, (f"{pub_base}/rpk-media/pkgs/{fn}" if fn else fb)
        if cos_sync.s3_is_private() and fn:
            hk_u = f"{pub_base}/rpk-media/pkgs/{fn}"
            relay_u = f"{relay_base}/rpk-media/pkgs/{fn}" if relay_base else ""
            return hk_u, (relay_u if relay_u and relay_u != hk_u else "")
        sb, _, _, _, se, st, _ = cos_sync._get_s3_config()
        pub_s3 = cos_sync._s3_public_url(se, sb, key, st)
        return pub_s3, (f"{pub_base}/rpk-media/pkgs/{fn}" if fn else fb)
    if key and key.startswith("rpk_apps/"):
        fn = key[len("rpk_apps/"):].lstrip("/")
        if fn:
            hk_u = f"{pub_base}/rpk-media/pkgs/{fn}"
            relay_u = f"{relay_base}/rpk-media/pkgs/{fn}" if relay_base else ""
            return hk_u, (relay_u if relay_u and relay_u != hk_u else "")
    return (fb or s), (fb if fb and fb != s else "")


def _fast_s3_rpk_url(rpk_url, fallback_url=""):
    """Build compact S3 Presigned V2 (or public) URL for watch Method 2/3 request.download/fetch."""
    if not cos_sync.s3_enabled():
        return ""
    s = str(rpk_url or fallback_url or "").strip()
    if not s:
        return ""
    key = cos_sync.extract_storage_key(s)
    if not key:
        no_qs = s.split("?", 1)[0]
        if "/rpk-media/pkgs/" in no_qs:
            fn = no_qs.split("/rpk-media/pkgs/", 1)[1].lstrip("/")
            if fn:
                key = f"rpk_apps/{fn}"
    if not key or not key.startswith("rpk_apps/"):
        return ""
    try:
        if cos_sync.is_s3_public_ready_nonblocking() or not cos_sync.s3_is_private():
            return cos_sync.s3_public_url_for_key(key)
        return cos_sync.sign_s3_get_url(key, expires=86400, quantize_sec=14400)
    except Exception:
        return ""


def _refresh_rpk_pkg_url(rpk_url, fallback_url="", public_base=""):
    return _refresh_rpk_pkg_pair(rpk_url, fallback_url=fallback_url, public_base=public_base)[0]


def normalize_rpk_record_urls(app_obj, public_base):
    """Return shallow copy of raw RPK record with canonical /rpk-media/ URLs for Admin & APIs."""
    if not isinstance(app_obj, dict):
        return app_obj
    out = dict(app_obj)
    out["iconUrl"] = _normalize_rpk_media_url(out.get("iconUrl"), public_base) or f"{str(public_base or '').rstrip('/')}/assets/logo_128.png"
    out["iconWatchUrl"] = _normalize_rpk_media_url(out.get("iconWatchUrl"), public_base) or out["iconUrl"]
    pvs = []
    for pv in (out.get("previewImages") or []):
        if not isinstance(pv, dict):
            continue
        p2 = dict(pv)
        for pk in ("webUrl", "watchUrl", "thumbUrl"):
            if p2.get(pk):
                p2[pk] = _normalize_rpk_media_url(p2[pk], public_base)
        pvs.append(p2)
    out["previewImages"] = pvs
    out["rpkUrl"], out["rpkFallbackUrl"] = _refresh_rpk_pkg_pair(out.get("rpkUrl"), out.get("rpkFallbackUrl") or "", public_base=public_base)
    return out


async def _read_json_tolerant(request):
    raw = await request.read()
    if not raw:
        return {}
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        pass
    try:
        s_surr = raw.decode("utf-8", errors="surrogatepass")
        return json.loads(s_surr.encode("utf-16", errors="surrogatepass").decode("utf-16", errors="replace"))
    except Exception:
        return json.loads(raw.decode("utf-8", errors="replace"))


def _is_web_browser_req(request):
    if request is None:
        return False
    if str(request.headers.get("X-Tovi-Client") or "").strip().lower() == "watch":
        return False
    if request.headers.get("Sec-Fetch-Mode") or request.headers.get("Sec-Fetch-Site"):
        return True
    ua = str(request.headers.get("User-Agent") or "")
    return ("Mozilla/" in ua) and ("QuickApp" not in ua) and ("XTC" not in ua)


def _compact_rpk_app(app_obj, caller_tok="", stats_map=None, watches_map=None, comments_map=None, feedback_map=None, public_base="", resolve_author_meta=None, storage_dir="", is_web_browser=False, for_list=False):
    aid = str(app_obj.get("id") or "")
    st = (stats_map or {}).get(aid) or {}
    liked_by = st.get("likedBy") or []
    is_liked = bool(caller_tok and caller_tok in liked_by)
    fb = (feedback_map or {}).get(aid) or {
        "okCount": 0, "failCount": 0, "crashFailCount": 0,
        "riskLevel": "normal", "riskBanner": "", "byModel": [], "byMethod": [], "myVote": None,
    }
    cmt_cnt = len((comments_map or {}).get(aid) or [])
    if resolve_author_meta:
        a_name, a_av, a_av_fb, _, _, a_pub, a_badge = resolve_author_meta(app_obj, watches_map=watches_map)
        own_tok_chk = watch_store.normalize_token(app_obj.get("ownerToken"))
        raw_wa = str(app_obj.get("workAuthor") or app_obj.get("author") or "").strip()[:24]
        work_author = raw_wa if (raw_wa and raw_wa != own_tok_chk) else a_name
        auth_meta = {
            "author": a_name,
            "publisher": a_name,
            "workAuthor": work_author,
            "authorToken": a_pub,
            "authorAvatar": a_av,
            "authorAvatarFallback": a_av_fb,
            "authorWatchAvatar": f"{public_base}/api/v1/avatar/{a_pub}.png" if a_pub else "",
            "authorBadge": a_badge,
        }
    else:
        fallback_pub = app_obj.get("author") or "创作者"
        auth_meta = {
            "author": fallback_pub,
            "publisher": fallback_pub,
            "workAuthor": str(app_obj.get("workAuthor") or fallback_pub),
            "authorToken": app_obj.get("ownerToken") or "",
            "authorAvatar": "",
            "authorAvatarFallback": "",
            "authorWatchAvatar": "",
            "authorBadge": None,
        }
    media_base = (os.environ.get("TOVI_MEDIA_CDN_BASE", "").strip().rstrip("/") if is_web_browser else "") or str(public_base or "").rstrip("/")
    raw_previews = list(app_obj.get("previewImages") or [])
    if for_list:
        raw_previews = raw_previews[:1]
    previews = []
    for pv in raw_previews:
        if not isinstance(pv, dict):
            continue
        p2 = dict(pv)
        for pk in ("webUrl", "watchUrl", "thumbUrl"):
            if p2.get(pk):
                p2[pk] = _normalize_rpk_media_url(p2[pk], media_base)
        previews.append(p2)
    icon_url = _normalize_rpk_media_url(app_obj.get("iconUrl"), media_base) or f"{public_base}/assets/logo_128.png"
    icon_watch = _normalize_rpk_media_url(app_obj.get("iconWatchUrl"), media_base) or icon_url
    rpk_url, rpk_fallback = _refresh_rpk_pkg_pair(app_obj.get("rpkUrl"), app_obj.get("rpkFallbackUrl") or "", public_base=public_base)
    fast_s3_url = _fast_s3_rpk_url(app_obj.get("rpkUrl"), app_obj.get("rpkFallbackUrl") or "")
    size_bytes = int(app_obj.get("sizeBytes") or 0)
    size_kb = max(1, (size_bytes + 1023) // 1024)
    rcat = str(app_obj.get("rpkCategory") or "tool")
    own_tok = watch_store.normalize_token(app_obj.get("ownerToken"))
    own_rec = (watches_map or {}).get(own_tok) if own_tok else None
    author_level = watch_store.compute_level_info(int((own_rec or {}).get("xp") or 0))
    rs = watch_store.compute_rating_summary(st, caller_tok=caller_tok)
    urge_cnt = int(st.get("urgeCount") or 0)
    hot_score = watch_store.compute_hot_score(st, fb=fb, fav_count=int(st.get("favCount") or 0))
    created_ts = int(app_obj.get("createdAt") or 0)
    updated_ts = int(app_obj.get("updatedAt") or created_ts)
    credit_price = max(0, int(app_obj.get("creditPrice") or 0))
    is_owner = bool(caller_tok and own_tok == caller_tok)
    if credit_price <= 0 or is_owner:
        unlocked = True
    elif storage_dir:
        unlocked = credit_engine.has_unlocked_work(
            storage_dir, caller_tok, "rpk", aid,
            author_token=own_tok, price=credit_price,
        )
    else:
        unlocked = False
    is_locked = bool(credit_price > 0 and not unlocked)
    allow_web_dl = bool(app_obj.get("allowWebDownload", True))
    allow_hist_dl = bool(app_obj.get("allowHistoryDownload", True))
    web_dl_blocked = bool(is_web_browser and not allow_web_dl and not is_owner)
    hide_urls = bool(is_locked or web_dl_blocked)
    can_view_hist_detail = bool(allow_hist_dl or is_owner)
    eff_rpk_url = "" if hide_urls else rpk_url
    eff_rpk_fb = "" if hide_urls else rpk_fallback
    eff_fast_s3 = "" if hide_urls else fast_s3_url
    raw_hist_versions = [v for v in (app_obj.get("versions") or [])[:rpk_engine.MAX_HISTORY_VERSIONS] if isinstance(v, dict)]
    status_str = str(app_obj.get("status") or "published")
    beta_info = beta_channel.get_beta_info(storage_dir, aid, viewer_token=caller_tok) if storage_dir else None
    is_beta_active = bool(beta_info and beta_info.get("enabled"))
    return {
        "id": aid,
        "store": "rpk",
        "category": "rpk",
        "isBeta": is_beta_active,
        "betaInfo": beta_info,
        "rpkCategory": rcat,
        "rpkCategoryLabel": rpk_engine.RPK_CATEGORY_LABELS.get(rcat, "实用工具"),
        "packageName": str(app_obj.get("packageName") or ""),
        "name": str(app_obj.get("name") or ""),
        "desc": str(app_obj.get("desc") or ""),
        "changelog": str(app_obj.get("changelog") or ""),
        "versionName": str(app_obj.get("versionName") or "1.0.0"),
        "versionCode": int(app_obj.get("versionCode") or 1),
        "minPlatformVersion": int(app_obj.get("minPlatformVersion") or 1050),
        "sizeBytes": size_bytes,
        "sizeKb": size_kb,
        "fileCount": int(app_obj.get("fileCount") or 0),
        "sha256": str(app_obj.get("sha256") or ""),
        "iconUrl": icon_url,
        "iconWatchUrl": icon_watch,
        "thumbUrl": icon_watch,
        "previewUrl": icon_url,
        "screenshotUrl": (previews[0].get("webUrl") if previews else ""),
        "previewImages": previews,
        "previewCount": len(app_obj.get("previewImages") or []),
        "rpkUrl": eff_rpk_url,
        "rpkFallbackUrl": eff_rpk_fb,
        "fastS3Url": eff_fast_s3,
        "resUrl": eff_rpk_url,
        "resUrlFallback": eff_rpk_fb,
        "creditPrice": credit_price,
        "isPaid": credit_price > 0,
        "unlocked": bool(unlocked),
        "locked": is_locked,
        "allowWebDownload": allow_web_dl,
        "allowHistoryDownload": allow_hist_dl,
        "canDownloadHistory": can_view_hist_detail,
        "historyCount": len(raw_hist_versions),
        "status": status_str,
        "isTakenDown": (status_str == "takedown"),
        "takedownReason": str(app_obj.get("takedownReason") or "") if status_str == "takedown" else "",
        "webDownloadBlocked": web_dl_blocked,
        "permissions": ([] if for_list else list(app_obj.get("permissions") or [])),
        "features": ([] if for_list else list(app_obj.get("features") or [])),
        "relatedLinks": ([] if for_list else list(app_obj.get("relatedLinks") or [])[:watch_store.MAX_RELATED_LINKS]),
        "staticScan": ({} if for_list else (app_obj.get("staticScan") or {})),
        "aiReview": ({} if for_list else (app_obj.get("aiReview") or {})),
        "recommendChunkedWrite": bool(size_bytes > rpk_engine.WARN_CHUNKED_BYTES),
        "largePackageNotice": bool(size_bytes > rpk_engine.WARN_LARGE_BYTES),
        "versions": ([] if for_list else [
            {
                "versionName": str(v.get("versionName") or "1.0.0"),
                "versionCode": int(v.get("versionCode") or 0),
                "minPlatformVersion": int(v.get("minPlatformVersion") or app_obj.get("minPlatformVersion") or 1050),
                "sizeBytes": int(v.get("sizeBytes") or 0),
                "fileCount": int(v.get("fileCount") or 0),
                "changelog": str(v.get("changelog") or ""),
                "updatedAt": int(v.get("updatedAt") or 0),
                "updatedAtText": str(v.get("updatedAtText") or ""),
                "desc": (str(v.get("desc") or app_obj.get("desc") or "") if can_view_hist_detail else ""),
                "sha256": (str(v.get("sha256") or "") if can_view_hist_detail else ""),
                "permissions": (list(v.get("permissions") or []) if can_view_hist_detail else []),
                "features": (list(v.get("features") or []) if can_view_hist_detail else []),
                "rpkUrl": ("" if (hide_urls or not can_view_hist_detail) else _refresh_rpk_pkg_pair(v.get("rpkUrl"), v.get("rpkFallbackUrl") or "", public_base=public_base)[0]),
                "rpkFallbackUrl": ("" if (hide_urls or not can_view_hist_detail) else _refresh_rpk_pkg_pair(v.get("rpkUrl"), v.get("rpkFallbackUrl") or "", public_base=public_base)[1]),
                "fastS3Url": ("" if (hide_urls or not can_view_hist_detail) else _fast_s3_rpk_url(v.get("rpkUrl"), v.get("rpkFallbackUrl") or "")),
            }
            for v in raw_hist_versions
        ]),
        "author": auth_meta["author"],
        "publisher": auth_meta["publisher"],
        "workAuthor": auth_meta["workAuthor"],
        "authorToken": auth_meta["authorToken"],
        "authorAvatar": auth_meta["authorAvatar"],
        "authorAvatarFallback": auth_meta.get("authorAvatarFallback", ""),
        "authorWatchAvatar": auth_meta["authorWatchAvatar"],
        "authorBadge": auth_meta["authorBadge"],
        "authorLevel": author_level,
        "downloads": int(st.get("downloads") or 0),
        "likes": int(st.get("likes") or 0),
        "isLiked": is_liked,
        "liked": is_liked,
        "ratingAvg": rs["ratingAvg"],
        "ratingCount": rs["ratingCount"],
        "ratingBreakdown": rs.get("breakdown") or {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0},
        "myRating": rs["myRating"],
        "urgeCount": urge_cnt,
        "hotScore": hot_score,
        "commentCount": cmt_cnt,
        "commentsCount": cmt_cnt,
        "feedback": fb,
        "compatSummary": fb,
        "featured": bool(app_obj.get("featured")),
        "isOwner": is_owner,
        "canDelete": is_owner,
        "createdAt": created_ts,
        "createdAtText": str(app_obj.get("createdAtText") or rpk_engine._fmt_cn_ts(created_ts)),
        "updatedAt": updated_ts,
        "updatedAtText": str(app_obj.get("updatedAtText") or rpk_engine._fmt_cn_ts(updated_ts)),
    }


def register_rpk_routes(app, deps):
    _sd = deps["storage_dir"]
    _pub_base = deps["public_base"]
    _check_actor_auth = deps["check_actor_auth"]
    _enforce_safety = deps["enforce_safety"]
    _resolve_author_meta = deps["resolve_author_meta"]
    _fanout_new_work = deps["fanout_new_work"]
    _load_catalog_items = deps["load_catalog_items"]
    _load_diy_index = deps["load_diy_index"]
    _save_diy_state = deps["save_diy_state"]
    _load_diy_state = deps["load_diy_state"]

    async def handle_terms_get(request):
        tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
        acc = rpk_engine.get_terms_acceptance(_sd(), tok) if tok else None
        return web.json_response({
            "ok": True,
            "terms": rpk_engine.DISTRIBUTION_TERMS,
            "legalVersion": legal_docs.LEGAL_VERSION,
            "accepted": bool(acc),
            "acceptance": acc,
        })

    async def handle_terms_accept(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        rpk_engine.record_terms_acceptance(_sd(), tok, rpk_engine.TERMS_VERSION)
        return web.json_response({
            "ok": True,
            "version": rpk_engine.TERMS_VERSION,
            "acceptance": rpk_engine.get_terms_acceptance(_sd(), tok),
        })

    async def handle_rpk_catalog(request):
        cat = (request.query.get("category") or "all").strip().lower()
        q = (request.query.get("q") or "").strip().lower()
        sort = (request.query.get("sort") or "default").strip().lower()
        price_filter = (request.query.get("price") or "all").strip().lower()
        if price_filter not in ("all", "free", "paid"):
            price_filter = "all"
        caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
        try:
            page = max(1, int(request.query.get("page") or 1))
        except ValueError:
            page = 1
        try:
            page_size = max(1, min(60, int(request.query.get("pageSize") or 18)))
        except ValueError:
            page_size = 18

        sd = _sd()
        st_data = rpk_engine.load_rpk_state(sd)
        sus_idx = account_sanctions.get_active_suspension_index(sd)
        wmap_sus = watch_store.load_watches_map(sd) if (sus_idx.get("tokens") or sus_idx.get("deviceIds")) else None
        apps_list = [
            a for a in (st_data.get("apps") or {}).values()
            if a.get("status", "published") == "published"
            and not account_sanctions.lookup_suspension_in_index(sus_idx, watch_token=a.get("ownerToken") or "", watches_map=wmap_sus)
            and (
                a.get("visibility", "public") != "private"
                or (caller_tok and watch_store.normalize_token(a.get("ownerToken")) == caller_tok)
            )
            and not beta_channel.is_beta_hidden_for(sd, a.get("id"), caller_tok)
        ]

        cat_counts = {"all": len(apps_list), "featured": 0}
        for c in rpk_engine.RPK_CATEGORIES:
            cat_counts[c["id"]] = 0
        for a in apps_list:
            rc = str(a.get("rpkCategory") or "tool")
            cat_counts[rc] = cat_counts.get(rc, 0) + 1
            if a.get("featured"):
                cat_counts["featured"] += 1

        if cat == "fav":
            fav_set = set(watch_store.get_favorites(sd, caller_tok) or []) if caller_tok else set()
            apps_list = [a for a in apps_list if a.get("id") in fav_set]
        elif cat == "featured":
            feat = [a for a in apps_list if a.get("featured")]
            apps_list = feat if feat else sorted(apps_list, key=lambda x: -int(x.get("updatedAt") or 0))
        elif cat in rpk_engine.RPK_CATEGORY_IDS:
            apps_list = [a for a in apps_list if str(a.get("rpkCategory") or "tool") == cat]

        if q:
            apps_list = [
                a for a in apps_list
                if q in str(a.get("name") or "").lower()
                or q in str(a.get("packageName") or "").lower()
                or q in str(a.get("desc") or "").lower()
                or q in str(a.get("author") or "").lower()
            ]

        if price_filter == "free":
            apps_list = [a for a in apps_list if max(0, int(a.get("creditPrice") or 0)) == 0]
        elif price_filter == "paid":
            apps_list = [a for a in apps_list if max(0, int(a.get("creditPrice") or 0)) > 0]

        stats_map = watch_store.get_all_stats(sd)
        wmap = watch_store.load_watches_map(sd)
        cmap = watch_store.get_comments_map(sd)
        fb_map = watch_store.get_all_feedback_summaries(sd, viewer_token=caller_tok)

        def _dl(x):
            return int((stats_map.get(x["id"]) or {}).get("downloads") or 0)

        def _lk(x):
            return int((stats_map.get(x["id"]) or {}).get("likes") or 0)

        fav_counts = watch_store.get_fav_counts_map(sd)
        def _hot(x):
            return watch_store.compute_hot_score(stats_map.get(x["id"]) or {}, fb=fb_map.get(x["id"]) or {}, fav_count=fav_counts.get(x["id"], 0))

        def _rate(x):
            rs2 = watch_store.compute_rating_summary(stats_map.get(x["id"]) or {})
            return (rs2["ratingAvg"], rs2["ratingCount"], _hot(x))

        if sort == "hot":
            apps_list.sort(key=lambda x: (-_hot(x), -_dl(x), -int(x.get("updatedAt") or 0)))
        elif sort == "rating":
            apps_list.sort(key=_rate, reverse=True)
        elif sort == "downloads":
            apps_list.sort(key=lambda x: (-_dl(x), -_hot(x), -int(x.get("updatedAt") or 0)))
        elif sort == "newest":
            apps_list.sort(key=lambda x: (-int(x.get("updatedAt") or x.get("createdAt") or 0),))
        elif sort == "size_asc":
            apps_list.sort(key=lambda x: (int(x.get("sizeBytes") or 0),))
        elif sort == "size_desc":
            apps_list.sort(key=lambda x: (-int(x.get("sizeBytes") or 0),))
        else:
            apps_list.sort(key=lambda x: (0 if x.get("featured") else 1, -_hot(x), -int(x.get("updatedAt") or 0)))

        total = len(apps_list)
        start = (page - 1) * page_size
        sliced = apps_list[start:start + page_size]
        is_web_req = _is_web_browser_req(request)
        out_items = [
            _compact_rpk_app(
                a, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap,
                comments_map=cmap, feedback_map=fb_map, public_base=_pub_base,
                resolve_author_meta=_resolve_author_meta, storage_dir=sd,
                is_web_browser=is_web_req, for_list=True,
            )
            for a in sliced
        ]

        return web.json_response({
            "ok": True,
            "store": "rpk",
            "category": cat,
            "price": price_filter,
            "categories": rpk_engine.RPK_CATEGORIES,
            "counts": cat_counts,
            "page": page,
            "pageSize": page_size,
            "total": total,
            "totalPages": max(1, (total + page_size - 1) // page_size),
            "items": out_items,
        })

    async def handle_rpk_detail(request):
        aid = request.match_info.get("app_id", "").strip()
        caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
        sd = _sd()
        st_data = rpk_engine.load_rpk_state(sd)
        app_obj = (st_data.get("apps") or {}).get(aid)
        if not app_obj:
            return web.json_response({"ok": False, "error": "该 RPK 应用不存在或尚未公开上架"}, status=404)
        is_owner_det = bool(caller_tok and watch_store.normalize_token(app_obj.get("ownerToken")) == caller_tok)
        if app_obj.get("status", "published") != "published" and not is_owner_det:
            return web.json_response({"ok": False, "error": "该 RPK 应用不存在或尚未公开上架"}, status=404)
        sus_idx_d = account_sanctions.get_active_suspension_index(sd)
        wmap_d = watch_store.load_watches_map(sd) if (sus_idx_d.get("tokens") or sus_idx_d.get("deviceIds")) else None
        if account_sanctions.lookup_suspension_in_index(sus_idx_d, watch_token=app_obj.get("ownerToken") or "", watches_map=wmap_d):
            return web.json_response({"ok": False, "error": "该 RPK 应用暂不可访问"}, status=404)
        if app_obj.get("visibility", "public") == "private" and (not caller_tok or watch_store.normalize_token(app_obj.get("ownerToken")) != caller_tok):
            return web.json_response({"ok": False, "error": "该 RPK 应用为仅作者可见私有测试包"}, status=404)
        if beta_channel.is_beta_hidden_for(sd, aid, caller_tok):
            return web.json_response({"ok": False, "error": "该 RPK 应用正在创作者灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
        stats_map = watch_store.get_all_stats(sd)
        wmap = watch_store.load_watches_map(sd)
        cmap = watch_store.get_comments_map(sd)
        fb_map = watch_store.get_all_feedback_summaries(sd, viewer_token=caller_tok)
        return web.json_response({
            "ok": True,
            "item": _compact_rpk_app(
                app_obj, caller_tok=caller_tok, stats_map=stats_map, watches_map=wmap,
                comments_map=cmap, feedback_map=fb_map, public_base=_pub_base,
                resolve_author_meta=_resolve_author_meta, storage_dir=sd,
                is_web_browser=_is_web_browser_req(request),
            ),
        })

    async def handle_rpk_inspect(request):
        ctype = (request.content_type or "").lower()
        if "multipart/" not in ctype:
            return web.json_response({"ok": False, "error": "请使用 multipart/form-data 上传 .rpk 文件"}, status=400)
        raw_bytes = b""
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name == "file":
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > rpk_engine.MAX_RPK_BYTES:
                        return web.json_response({"ok": False, "error": "RPK 体积不能超过 25MB"}, status=413)
                    chunks.append(ch)
                raw_bytes = b"".join(chunks)
            else:
                await part.read()

        ok, res = await asyncio.to_thread(rpk_engine.inspect_rpk_bytes, raw_bytes)
        if not ok:
            return web.json_response({"ok": False, "error": res.get("error", "解析失败")}, status=400)

        sd = _sd()
        existing = rpk_engine.find_app_by_package(sd, res["packageName"])
        icon_b64 = ""
        if res.get("iconBytes"):
            import base64
            icon_b64 = "data:image/png;base64," + base64.b64encode(res["iconBytes"]).decode("ascii")

        return web.json_response({
            "ok": True,
            "inspect": {
                "packageName": res["packageName"],
                "name": res["name"],
                "versionName": res["versionName"],
                "versionCode": res["versionCode"],
                "minPlatformVersion": res["minPlatformVersion"],
                "sizeBytes": res["sizeBytes"],
                "fileCount": res["fileCount"],
                "permissions": res["permissions"],
                "features": res["features"],
                "staticScan": res["staticScan"],
                "compatReport": res.get("compatReport") or {},
                "recommendChunkedWrite": res["recommendChunkedWrite"],
                "largePackageNotice": res["largePackageNotice"],
                "iconDataUrl": icon_b64,
                "existingApp": (
                    {
                        "id": existing["id"],
                        "name": existing.get("name"),
                        "versionName": existing.get("versionName"),
                        "versionCode": existing.get("versionCode"),
                    } if existing else None
                ),
            },
        })

    async def handle_rpk_upload(request):
        """Submit a NEW RPK app -> requires terms acceptance -> strict static + AI pre-check -> admin pending queue."""
        ctype = (request.content_type or "").lower()
        if "multipart/" not in ctype:
            return web.json_response({"ok": False, "error": "请使用 multipart/form-data 上传"}, status=400)

        fields = {}
        rpk_bytes = b""
        preview_raws = []
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name == "file":
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > rpk_engine.MAX_RPK_BYTES:
                        return web.json_response({"ok": False, "error": "RPK 安装包体积不能超过 25MB"}, status=413)
                    chunks.append(ch)
                rpk_bytes = b"".join(chunks)
            elif part.name in ("previews", "preview", "images"):
                if len(preview_raws) >= rpk_engine.MAX_PREVIEW_IMAGES:
                    return web.json_response({"ok": False, "error": f"自定义预览图最多 {rpk_engine.MAX_PREVIEW_IMAGES} 张"}, status=400)
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > rpk_engine.MAX_PREVIEW_IMAGE_BYTES:
                        return web.json_response({"ok": False, "error": "单张预览图不能超过 8MB"}, status=413)
                    chunks.append(ch)
                if chunks:
                    preview_raws.append((str(part.filename or "img.jpg"), b"".join(chunks)))
            else:
                fields[part.name] = (await part.text()).strip()

        owner_tok = watch_store.normalize_token(fields.get("ownerToken") or request.headers.get("X-Watch-Token"))
        owner_tok, _, auth_err = _check_actor_auth(request, explicit_token=owner_tok)
        if auth_err:
            return auth_err

        sd = _sd()
        ub = account_sanctions.check_upload_banned(sd, watch_token=owner_tok)
        if ub:
            return web.json_response({"ok": False, "uploadBanned": True, "uploadBan": ub, "error": f"您的上传接口已被限制（{ub['expiresAtText']}）：{ub['reason']}"}, status=403)
        ok_fl, err_fl = watch_store.check_upload_anti_flood(sd, owner_tok)
        if not ok_fl:
            return web.json_response({"ok": False, "error": err_fl}, status=429)
        terms_ok = str(fields.get("termsAccepted") or "").lower() in ("1", "true", "yes")
        if not terms_ok:
            return web.json_response({"ok": False, "error": "上传前必须阅读并同意《Tovi Play 主题与应用上传分发管理办法》"}, status=400)
        rpk_engine.record_terms_acceptance(sd, owner_tok, fields.get("termsVersion") or rpk_engine.TERMS_VERSION)

        if not rpk_bytes:
            return web.json_response({"ok": False, "error": "请先选择 .rpk 安装包文件"}, status=400)

        ok_ins, ins = await asyncio.to_thread(rpk_engine.inspect_rpk_bytes, rpk_bytes)
        if not ok_ins:
            return web.json_response({"ok": False, "error": ins.get("error", "RPK 校验失败")}, status=400)

        pkg = ins["packageName"]
        existing_pub = rpk_engine.find_app_by_package(sd, pkg, include_takedown=False)
        if existing_pub:
            return web.json_response({
                "ok": False,
                "error": f"包名 {pkg} 已上架（ID: {existing_pub['id']}），如需发布新版请使用「更新已有作品」通道",
                "existingAppId": existing_pub["id"],
            }, status=409)
        existing_td = rpk_engine.find_app_by_package(sd, pkg, include_takedown=True)
        reused_td_id = ""
        if existing_td and existing_td.get("status") != "published":
            if watch_store.normalize_token(existing_td.get("ownerToken")) != owner_tok:
                return web.json_response({"ok": False, "error": f"包名 {pkg} 归属其他作者，无法重复占用"}, status=409)
            reused_td_id = str(existing_td.get("id") or "")
        existing_pend = rpk_engine.find_pending_by_package(sd, pkg)
        if existing_pend:
            return web.json_response({"ok": False, "error": f"包名 {pkg} 已有版本正在管理员审核队列中，请勿重复提交"}, status=409)

        rcat = (fields.get("rpkCategory") or fields.get("category") or "tool").strip().lower()
        if rcat not in rpk_engine.RPK_CATEGORY_IDS:
            rcat = "tool"
        app_name = (fields.get("name") or ins["name"]).strip()[:32]
        desc = (fields.get("desc") or "").strip()[:400]
        changelog = (fields.get("changelog") or "首次提交版本").strip()[:300]

        s_err = await _enforce_safety(owner_tok, "rpk_upload", f"{app_name}\n{desc}\n{changelog}", item_name=app_name)
        if s_err:
            return s_err

        app_id = reused_td_id or ("rpk_" + uuid.uuid4().hex[:8])
        # Concurrent Vision AI safety moderation for RPK app icon (LOGO) & all submitted screenshots
        vis_tasks = []
        vis_labels = []
        if ins.get("iconBytes"):
            vis_tasks.append(vision_safety.moderate_image_bytes(sd, ins["iconBytes"], scene="rpk_icon", actor_token=owner_tok, target_id=app_id))
            vis_labels.append("应用图标 (LOGO)")
        for p_idx, (_, p_raw) in enumerate(preview_raws):
            vis_tasks.append(vision_safety.moderate_image_bytes(sd, p_raw, scene="rpk_screenshot", actor_token=owner_tok, target_id=f"{app_id}_p{p_idx}"))
            vis_labels.append(f"第 {p_idx + 1} 张应用截图")
        if vis_tasks:
            vis_results = await asyncio.gather(*vis_tasks, return_exceptions=True)
            for lbl, vres_item in zip(vis_labels, vis_results):
                if isinstance(vres_item, dict) and not vres_item.get("allowed", True):
                    return web.json_response({"ok": False, "error": f"{lbl} 未通过 AI 内容安全审核：{vres_item.get('reason', '包含违规画面')}"}, status=400)
        ok_imgs, prev_imgs = await asyncio.to_thread(rpk_engine.process_preview_images, sd, app_id, preview_raws, _pub_base)
        if not ok_imgs:
            return web.json_response({"ok": False, "error": prev_imgs}, status=400)

        icon_web, icon_watch, _ = await asyncio.to_thread(rpk_engine.save_icon_variants, sd, app_id, ins.get("iconBytes"), _pub_base)
        bin_info = await asyncio.to_thread(rpk_engine.store_rpk_binary, sd, app_id, ins["versionCode"], ins["effectiveBytes"], _pub_base)

        prof = watch_store.get_profile(sd, owner_tok)
        default_author = (prof.get("nickname") if (prof and prof.get("hasCustomNickname")) else "") or (prof.get("nickname") if prof else "Tovi 创作者")
        custom_author = (fields.get("author") or "").strip()[:24]
        is_custom_author = bool(custom_author and custom_author != default_author)
        author_name = custom_author or default_author
        if is_custom_author:
            s_auth_err = await _enforce_safety(owner_tok, "rpk_author", custom_author, item_name=app_name)
            if s_auth_err:
                return s_auth_err
        now = int(time.time())
        relaxed_mode = rpk_engine.get_review_mode(sd).get("relaxedReviewMode", False)
        ok_pr, credit_price, err_pr = credit_engine.validate_work_price(sd, owner_tok, fields.get("creditPrice", 0))
        if not ok_pr:
            return web.json_response({"ok": False, "error": err_pr}, status=400)
        ok_lk, rel_links, removed_links, err_lk = await link_inspector.inspect_and_filter_links(fields.get("relatedLinks"))
        if not ok_lk:
            return web.json_response({"ok": False, "error": err_lk}, status=400)
        if rel_links:
            lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links)
            s_lk_err = await _enforce_safety(owner_tok, "related_links", lk_txt, item_name=app_name)
            if s_lk_err:
                return s_lk_err

        base_rec = {
            "id": app_id,
            "store": "rpk",
            "status": "pending",
            "packageName": pkg,
            "name": app_name,
            "rpkCategory": rcat,
            "desc": desc or f"{app_name} · 手表快应用",
            "changelog": changelog,
            "author": author_name,
            "workAuthor": author_name,
            "customAuthor": is_custom_author,
            "ownerToken": owner_tok,
            "creditPrice": credit_price,
            "allowWebDownload": str(fields.get("allowWebDownload", "1")).strip().lower() not in ("0", "false", "no", "off"),
            "allowHistoryDownload": str(fields.get("allowHistoryDownload", "1")).strip().lower() not in ("0", "false", "no", "off"),
            "reusedFromTakedown": bool(reused_td_id),
            "relatedLinks": rel_links,
            "versionName": ins["versionName"],
            "versionCode": ins["versionCode"],
            "minPlatformVersion": ins["minPlatformVersion"],
            "sizeBytes": ins["sizeBytes"],
            "fileCount": ins["fileCount"],
            "sha256": ins["sha256"],
            "localFile": bin_info["localFile"],
            "localPath": bin_info["localPath"],
            "rpkUrl": bin_info["rpkUrl"],
            "rpkFallbackUrl": bin_info["rpkFallbackUrl"],
            "iconUrl": icon_web,
            "iconWatchUrl": icon_watch,
            "permissions": ins["permissions"],
            "features": ins["features"],
            "manifest": ins["manifest"],
            "files": ins["files"][:200],
            "fileHashes": ins["fileHashes"],
            "previewImages": prev_imgs,
            "staticScan": ins["staticScan"],
            "versions": [],
            "termsVersion": rpk_engine.TERMS_VERSION,
            "termsAcceptedAt": now,
            "createdAt": now,
            "createdAtText": rpk_engine._fmt_cn_ts(now),
            "updatedAt": now,
            "updatedAtText": rpk_engine._fmt_cn_ts(now),
            "uploadedFrom": "web",
        }

        want_beta = str(fields.get("isBeta", "0")).strip().lower() in ("1", "true", "yes", "on")
        beta_wl_raw = str(fields.get("betaWhitelist") or "").strip()
        beta_note_raw = str(fields.get("betaNote") or "").strip()[:160]
        beta_info_created = None
        if want_beta:
            beta_info_created = beta_channel.enable_beta(
                sd, app_id, "rpk", owner_tok, whitelist_tokens=beta_wl_raw, note=beta_note_raw
            )

        if relaxed_mode:
            ai_strict = await safety_engine.ai_strict_autonomous_rpk_review(ins, {
                "name": app_name,
                "rpkCategory": rcat,
                "desc": desc,
                "changelog": changelog,
            })
            if ai_strict.get("autoApproved"):
                trace = rpk_engine.append_ai_trace(sd, {
                    "scene": "rpk_relaxed_autonomous",
                    "kind": "rpk",
                    "itemId": app_id,
                    "itemName": app_name,
                    "packageName": pkg,
                    "versionName": ins["versionName"],
                    "versionCode": ins["versionCode"],
                    "ownerToken": owner_tok,
                    "verdict": "SAFE",
                    "riskScore": ai_strict.get("riskScore", 0),
                    "promptInjectionDetected": False,
                    "reasons": ai_strict.get("reasons") or [],
                    "summary": ai_strict.get("summary") or "",
                    "model": ai_strict.get("model") or "",
                    "aiAvailable": True,
                    "latencyMs": ai_strict.get("latencyMs", 0),
                    "promptHash": ai_strict.get("promptHash") or "",
                    "actionTaken": "auto_published_relaxed",
                    "canRollback": True,
                    "isNewAppAutoPublish": True,
                    "rolledBack": False,
                })
                base_rec["status"] = "published"
                base_rec["reviewedBy"] = "AI_FAST_AUTO"
                base_rec["reviewedByName"] = "Tovi AI快速终审"
                base_rec["reviewedAt"] = now
                base_rec["aiReview"] = dict(ai_strict, traceId=trace["traceId"])
                with rpk_engine._RPK_LOCK:
                    st_data = rpk_engine.load_rpk_state(sd)
                    st_data["apps"][app_id] = base_rec
                    rpk_engine.save_rpk_state(sd, st_data)
                try:
                    watch_store.grant_xp(sd, owner_tok, 40, reason="rpk_approved", daily_cap=200, daily_key="upload")
                except Exception:
                    pass
                watch_store.push_notification(
                    sd, owner_tok, "rpk_approved", actor_tok="OFFICIAL",
                    item_id=app_id, item_name=app_name,
                    snippet=f"当前处于「AI快速审核模式」，您的应用「{app_name}」v{ins['versionName']} 已通过 AI 快速终审（风险分 {ai_strict.get('riskScore', 0)}），现已自动上架 Tovi Play。",
                )
                return web.json_response({
                    "ok": True,
                    "status": "published",
                    "relaxedMode": True,
                    "appId": app_id,
                    "betaInfo": beta_info_created,
                    "message": (
                        f"已开启灰度内测并上线！内测邀请码：{beta_info_created['inviteCode']}（测完可在详情页一键转正公开发布）"
                        if beta_info_created
                        else "已通过「AI快速审核模式」自动终审，应用已上架 Tovi Play"
                    ),
                    "aiReview": base_rec["aiReview"],
                    "staticScan": ins["staticScan"],
                    "previewCount": len(prev_imgs),
                })

            # Strict AI rejected in Relaxed Mode -> quarantine for admin trace inspection / manual override
            qid = "qr_" + uuid.uuid4().hex[:10]
            trace = rpk_engine.append_ai_trace(sd, {
                "scene": "rpk_relaxed_autonomous",
                "kind": "rpk_new",
                "itemId": app_id,
                "quarantineId": qid,
                "itemName": app_name,
                "packageName": pkg,
                "versionName": ins["versionName"],
                "versionCode": ins["versionCode"],
                "ownerToken": owner_tok,
                "verdict": "DANGER",
                "riskScore": ai_strict.get("riskScore", 80),
                "promptInjectionDetected": ai_strict.get("promptInjectionDetected", False),
                "reasons": ai_strict.get("reasons") or [],
                "summary": ai_strict.get("summary") or "",
                "model": ai_strict.get("model") or "",
                "aiAvailable": ai_strict.get("aiAvailable", False),
                "latencyMs": ai_strict.get("latencyMs", 0),
                "promptHash": ai_strict.get("promptHash") or "",
                "actionTaken": "quarantined_relaxed_strict",
                "canRollback": False,
            })
            base_rec["status"] = "quarantined"
            base_rec["aiReview"] = dict(ai_strict, traceId=trace["traceId"])
            with rpk_engine._RPK_LOCK:
                st_data = rpk_engine.load_rpk_state(sd)
                st_data["quarantine"][qid] = {
                    "quarantineId": qid,
                    "kind": "rpk_new",
                    "itemId": app_id,
                    "itemName": app_name,
                    "packageName": pkg,
                    "ownerToken": owner_tok,
                    "status": "quarantined",
                    "candidate": base_rec,
                    "prevSnapshot": {},
                    "diffSummary": {"addedFilesCount": ins["fileCount"], "modifiedFilesCount": 0, "addedPermissions": ins["permissions"]},
                    "aiReview": base_rec["aiReview"],
                    "createdAt": now,
                    "createdAtText": rpk_engine._fmt_cn_ts(now),
                }
                rpk_engine.save_rpk_state(sd, st_data)
            watch_store.push_notification(
                sd, owner_tok, "rpk_rejected", actor_tok="SAFETY_BOT",
                item_id=app_id, item_name=app_name,
                snippet=f"您提交的新应用「{app_name}」未通过「AI快速审核模式」自动终审，已被拦截隔离。依据：{'; '.join((ai_strict.get('reasons') or ['存在风险项'])[:2])}。",
            )
            return web.json_response({
                "ok": False,
                "quarantined": True,
                "relaxedMode": True,
                "quarantineId": qid,
                "traceId": trace["traceId"],
                "error": "未通过「AI快速审核模式」自动终审，已隔离拦截（管理员可在后台查看 AI 轨迹并人工复核放行）",
                "aiReview": base_rec["aiReview"],
            }, status=422)

        ai_pre = await safety_engine.ai_precheck_rpk(ins, {
            "name": app_name,
            "rpkCategory": rcat,
            "desc": desc,
            "changelog": changelog,
        })

        trace = rpk_engine.append_ai_trace(sd, {
            "scene": "rpk_precheck",
            "kind": "rpk",
            "itemId": app_id,
            "itemName": app_name,
            "packageName": pkg,
            "versionName": ins["versionName"],
            "versionCode": ins["versionCode"],
            "ownerToken": owner_tok,
            "verdict": ai_pre["verdict"],
            "riskScore": ai_pre["riskScore"],
            "promptInjectionDetected": ai_pre.get("promptInjectionDetected", False),
            "reasons": ai_pre.get("reasons") or [],
            "adminSuggestion": ai_pre.get("adminSuggestion") or "",
            "model": ai_pre.get("model") or "",
            "aiAvailable": ai_pre.get("aiAvailable", False),
            "latencyMs": ai_pre.get("latencyMs", 0),
            "promptHash": ai_pre.get("promptHash") or "",
            "actionTaken": "queued_for_admin_review",
        })

        pending_rec = dict(base_rec, aiReview=dict(ai_pre, traceId=trace["traceId"]))

        with rpk_engine._RPK_LOCK:
            st_data = rpk_engine.load_rpk_state(sd)
            st_data["pending"][app_id] = pending_rec
            rpk_engine.save_rpk_state(sd, st_data)

        watch_store.push_notification(
            sd,
            owner_tok,
            "rpk_submitted",
            actor_tok="OFFICIAL",
            item_id=app_id,
            item_name=app_name,
            snippet=f"您提交的新应用「{app_name}」v{ins['versionName']} 已完成 AI 安全预检（评级：{ai_pre['verdict']}），现已进入管理后台人工审核队列，审批结果将通过消息中心通知。",
        )

        return web.json_response({
            "ok": True,
            "status": "pending",
            "appId": app_id,
            "message": "应用已提交并完成 AI 预检，正在等待管理员审核上架",
            "aiReview": pending_rec["aiReview"],
            "staticScan": ins["staticScan"],
            "previewCount": len(prev_imgs),
        })

    async def handle_rpk_update(request):
        """
        Owner updates an already-published RPK app.
        No manual human blocking: runs AI multi-historical-version diff review.
        SAFE -> auto-publishes & archives previous version (max 3) & records AI trace.
        DANGER -> quarantines update & rejects developer (admin can inspect trace and release or uphold).
        """
        aid = request.match_info.get("app_id", "").strip()
        ctype = (request.content_type or "").lower()
        if "multipart/" not in ctype:
            return web.json_response({"ok": False, "error": "请使用 multipart/form-data 上传更新包"}, status=400)

        fields = {}
        rpk_bytes = b""
        preview_raws = []
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name == "file":
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > rpk_engine.MAX_RPK_BYTES:
                        return web.json_response({"ok": False, "error": "RPK 体积不能超过 25MB"}, status=413)
                    chunks.append(ch)
                rpk_bytes = b"".join(chunks)
            elif part.name in ("previews", "preview", "images"):
                if len(preview_raws) >= rpk_engine.MAX_PREVIEW_IMAGES:
                    return web.json_response({"ok": False, "error": f"预览图最多 {rpk_engine.MAX_PREVIEW_IMAGES} 张"}, status=400)
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > rpk_engine.MAX_PREVIEW_IMAGE_BYTES:
                        return web.json_response({"ok": False, "error": "单张预览图不能超过 8MB"}, status=413)
                    chunks.append(ch)
                if chunks:
                    preview_raws.append((str(part.filename or "img.jpg"), b"".join(chunks)))
            else:
                fields[part.name] = (await part.text()).strip()

        owner_tok = watch_store.normalize_token(fields.get("ownerToken") or request.headers.get("X-Watch-Token"))
        owner_tok, _, auth_err = _check_actor_auth(request, explicit_token=owner_tok)
        if auth_err:
            return auth_err

        sd = _sd()
        ub = account_sanctions.check_upload_banned(sd, watch_token=owner_tok)
        if ub:
            return web.json_response({"ok": False, "uploadBanned": True, "uploadBan": ub, "error": f"您的上传接口已被限制（{ub['expiresAtText']}）：{ub['reason']}"}, status=403)
        if str(fields.get("termsAccepted") or "").lower() not in ("1", "true", "yes"):
            return web.json_response({"ok": False, "error": "更新前必须同意《Tovi Play 主题与应用上传分发管理办法》"}, status=400)
        rpk_engine.record_terms_acceptance(sd, owner_tok, fields.get("termsVersion") or rpk_engine.TERMS_VERSION)

        st_data = rpk_engine.load_rpk_state(sd)
        cur_app = (st_data.get("apps") or {}).get(aid)
        if not cur_app or cur_app.get("status", "published") != "published":
            return web.json_response({"ok": False, "error": "目标 RPK 应用不存在或未上架"}, status=404)
        if watch_store.normalize_token(cur_app.get("ownerToken")) != owner_tok:
            return web.json_response({"ok": False, "error": "仅原作者有权发布该应用的迭代更新"}, status=403)
        if not rpk_bytes:
            return web.json_response({"ok": False, "error": "请选择新版本的 .rpk 安装包"}, status=400)

        ok_ins, ins = await asyncio.to_thread(rpk_engine.inspect_rpk_bytes, rpk_bytes)
        if not ok_ins:
            return web.json_response({"ok": False, "error": ins.get("error", "新版本 RPK 解析失败")}, status=400)

        if ins["packageName"] != cur_app.get("packageName"):
            return web.json_response({"ok": False, "error": f"新包 packageName({ins['packageName']}) 与原包({cur_app.get('packageName')}) 不一致"}, status=400)

        cmp_v = rpk_engine.compare_versions(
            cur_app.get("versionCode"), cur_app.get("versionName"),
            ins["versionCode"], ins["versionName"],
        )
        if cmp_v <= 0:
            return web.json_response({
                "ok": False,
                "error": f"新版本号必须高于当前线上版本（当前 v{cur_app.get('versionName')} / code={cur_app.get('versionCode')}，上传为 v{ins['versionName']} / code={ins['versionCode']}）",
            }, status=400)

        new_name = (fields.get("name") or cur_app.get("name") or ins["name"]).strip()[:32]
        new_desc = (fields.get("desc") or cur_app.get("desc") or "").strip()[:400]
        changelog = (fields.get("changelog") or f"更新至 v{ins['versionName']}").strip()[:300]
        new_rcat = (fields.get("rpkCategory") or cur_app.get("rpkCategory") or "tool").strip().lower()
        if new_rcat not in rpk_engine.RPK_CATEGORY_IDS:
            new_rcat = cur_app.get("rpkCategory") or "tool"

        prev_snapshot = {
            "versionName": cur_app.get("versionName"),
            "versionCode": cur_app.get("versionCode"),
            "minPlatformVersion": int(cur_app.get("minPlatformVersion") or 1050),
            "desc": str(cur_app.get("desc") or ""),
            "sizeBytes": cur_app.get("sizeBytes"),
            "fileCount": cur_app.get("fileCount"),
            "sha256": cur_app.get("sha256"),
            "localFile": cur_app.get("localFile"),
            "localPath": cur_app.get("localPath"),
            "rpkUrl": cur_app.get("rpkUrl"),
            "rpkFallbackUrl": cur_app.get("rpkFallbackUrl"),
            "changelog": cur_app.get("changelog") or "",
            "permissions": cur_app.get("permissions") or [],
            "features": cur_app.get("features") or [],
            "fileHashes": cur_app.get("fileHashes") or {},
            "staticScan": cur_app.get("staticScan") or {},
            "updatedAt": cur_app.get("updatedAt") or cur_app.get("createdAt") or 0,
            "updatedAtText": cur_app.get("updatedAtText") or "",
        }
        hist_chain = [prev_snapshot] + list(cur_app.get("versions") or [])[:rpk_engine.MAX_HISTORY_VERSIONS - 1]
        diff_summary = rpk_engine.compute_rpk_version_diff(hist_chain, ins)

        bin_info = await asyncio.to_thread(rpk_engine.store_rpk_binary, sd, aid, ins["versionCode"], ins["effectiveBytes"], _pub_base)
        icon_web, icon_watch = cur_app.get("iconUrl") or "", cur_app.get("iconWatchUrl") or ""
        if ins.get("iconBytes"):
            vres_ic = await vision_safety.moderate_image_bytes(sd, ins["iconBytes"], scene="rpk_icon", actor_token=owner_tok, target_id=aid)
            if not vres_ic.get("allowed", True):
                return web.json_response({"ok": False, "error": f"新版应用图标 (LOGO) 未通过 AI 内容安全审核：{vres_ic.get('reason', '包含违规画面')}"}, status=400)
            iw, iwa, _ = await asyncio.to_thread(rpk_engine.save_icon_variants, sd, aid, ins["iconBytes"], _pub_base)
            if iw:
                icon_web, icon_watch = iw, iwa

        if preview_raws:
            vis_tasks_u = [
                vision_safety.moderate_image_bytes(sd, p_raw, scene="rpk_screenshot", actor_token=owner_tok, target_id=f"{aid}_u{p_idx}")
                for p_idx, (_, p_raw) in enumerate(preview_raws)
            ]
            vis_results_u = await asyncio.gather(*vis_tasks_u, return_exceptions=True)
            for p_idx, vres_p in enumerate(vis_results_u):
                if isinstance(vres_p, dict) and not vres_p.get("allowed", True):
                    return web.json_response({"ok": False, "error": f"第 {p_idx + 1} 张截图未通过 AI 内容安全审核：{vres_p.get('reason', '包含违规画面')}"}, status=400)
            ok_imgs, new_previews = await asyncio.to_thread(rpk_engine.process_preview_images, sd, aid, preview_raws, _pub_base)
            if not ok_imgs:
                return web.json_response({"ok": False, "error": new_previews}, status=400)
        else:
            new_previews = list(cur_app.get("previewImages") or [])

        ai_res = await safety_engine.ai_diff_review_update("rpk", {
            "id": aid, "name": new_name, "packageName": ins["packageName"],
        }, diff_summary, changelog=changelog)

        now = int(time.time())
        candidate = {
            "name": new_name,
            "rpkCategory": new_rcat,
            "desc": new_desc,
            "changelog": changelog,
            "versionName": ins["versionName"],
            "versionCode": ins["versionCode"],
            "minPlatformVersion": ins["minPlatformVersion"],
            "sizeBytes": ins["sizeBytes"],
            "fileCount": ins["fileCount"],
            "sha256": ins["sha256"],
            "localFile": bin_info["localFile"],
            "localPath": bin_info["localPath"],
            "rpkUrl": bin_info["rpkUrl"],
            "rpkFallbackUrl": bin_info["rpkFallbackUrl"],
            "iconUrl": icon_web,
            "iconWatchUrl": icon_watch,
            "permissions": ins["permissions"],
            "features": ins["features"],
            "manifest": ins["manifest"],
            "files": ins["files"][:200],
            "fileHashes": ins["fileHashes"],
            "previewImages": new_previews,
            "staticScan": ins["staticScan"],
            "creditPrice": int(cur_app.get("creditPrice") or 0),
            "allowWebDownload": (
                str(fields.get("allowWebDownload")).strip().lower() not in ("0", "false", "no", "off")
                if "allowWebDownload" in fields
                else bool(cur_app.get("allowWebDownload", True))
            ),
            "allowHistoryDownload": (
                str(fields.get("allowHistoryDownload")).strip().lower() not in ("0", "false", "no", "off")
                if "allowHistoryDownload" in fields
                else bool(cur_app.get("allowHistoryDownload", True))
            ),
            "relatedLinks": list(cur_app.get("relatedLinks") or []),
            "updatedAt": now,
            "updatedAtText": rpk_engine._fmt_cn_ts(now),
        }

        if "relatedLinks" in fields:
            ok_lk_u, rel_links_u, removed_links_u, err_lk_u = await link_inspector.inspect_and_filter_links(fields.get("relatedLinks"))
            if not ok_lk_u:
                return web.json_response({"ok": False, "error": err_lk_u}, status=400)
            if rel_links_u:
                lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links_u)
                s_lk_err = await _enforce_safety(owner_tok, "related_links", lk_txt, item_name=new_name)
                if s_lk_err:
                    return s_lk_err
            candidate["relatedLinks"] = rel_links_u

        if not ai_res.get("autoApproved"):
            qid = "qr_" + uuid.uuid4().hex[:10]
            trace = rpk_engine.append_ai_trace(sd, {
                "scene": "rpk_update_diff",
                "kind": "rpk",
                "itemId": aid,
                "quarantineId": qid,
                "itemName": new_name,
                "packageName": ins["packageName"],
                "fromVersion": f"v{cur_app.get('versionName')} ({cur_app.get('versionCode')})",
                "toVersion": f"v{ins['versionName']} ({ins['versionCode']})",
                "ownerToken": owner_tok,
                "verdict": "DANGER",
                "riskScore": ai_res.get("riskScore", 80),
                "promptInjectionDetected": ai_res.get("promptInjectionDetected", False),
                "reasons": ai_res.get("reasons") or [],
                "summary": ai_res.get("summary") or "",
                "diffBrief": {
                    "addedFilesCount": diff_summary.get("addedFilesCount", 0),
                    "modifiedFilesCount": diff_summary.get("modifiedFilesCount", 0),
                    "addedPermissions": diff_summary.get("addedPermissions") or [],
                    "addedDomains": diff_summary.get("addedDomains") or [],
                },
                "model": ai_res.get("model") or "",
                "aiAvailable": ai_res.get("aiAvailable", False),
                "latencyMs": ai_res.get("latencyMs", 0),
                "promptHash": ai_res.get("promptHash") or "",
                "actionTaken": "quarantined_and_rejected",
                "canRollback": False,
            })
            with rpk_engine._RPK_LOCK:
                st2 = rpk_engine.load_rpk_state(sd)
                st2["quarantine"][qid] = {
                    "quarantineId": qid,
                    "kind": "rpk",
                    "itemId": aid,
                    "itemName": new_name,
                    "packageName": ins["packageName"],
                    "ownerToken": owner_tok,
                    "status": "quarantined",
                    "candidate": candidate,
                    "prevSnapshot": prev_snapshot,
                    "diffSummary": diff_summary,
                    "aiReview": dict(ai_res, traceId=trace["traceId"]),
                    "createdAt": now,
                    "createdAtText": rpk_engine._fmt_cn_ts(now),
                }
                rpk_engine.save_rpk_state(sd, st2)

            watch_store.push_notification(
                sd,
                owner_tok,
                "update_quarantined",
                actor_tok="SAFETY_BOT",
                item_id=aid,
                item_name=new_name,
                snippet=f"您提交的应用更新「{new_name}」v{ins['versionName']} 未通过 AI 多版本安全复审，已被隔离拦截。原因：{'; '.join((ai_res.get('reasons') or ['存在高风险变更'])[:2])}。如有误判可联系管理员在后台人工放行。",
            )
            return web.json_response({
                "ok": False,
                "quarantined": True,
                "quarantineId": qid,
                "traceId": trace["traceId"],
                "error": "AI 多历史版本安全复审检测到风险，本次更新已被自动隔离并拒绝（管理员可在后台查看轨迹并人工复核放行）",
                "aiReview": ai_res,
            }, status=422)

        # AI approved -> auto-publish + keep up to 3 historical versions + notify followers & favoriters
        trace = rpk_engine.append_ai_trace(sd, {
            "scene": "rpk_update_diff",
            "kind": "rpk",
            "itemId": aid,
            "itemName": new_name,
            "packageName": ins["packageName"],
            "fromVersion": f"v{cur_app.get('versionName')} ({cur_app.get('versionCode')})",
            "toVersion": f"v{ins['versionName']} ({ins['versionCode']})",
            "ownerToken": owner_tok,
            "verdict": "SAFE",
            "riskScore": ai_res.get("riskScore", 10),
            "promptInjectionDetected": False,
            "reasons": ai_res.get("reasons") or [],
            "summary": ai_res.get("summary") or "",
            "diffBrief": {
                "addedFilesCount": diff_summary.get("addedFilesCount", 0),
                "modifiedFilesCount": diff_summary.get("modifiedFilesCount", 0),
                "addedPermissions": diff_summary.get("addedPermissions") or [],
                "addedDomains": diff_summary.get("addedDomains") or [],
            },
            "model": ai_res.get("model") or "",
            "aiAvailable": ai_res.get("aiAvailable", False),
            "latencyMs": ai_res.get("latencyMs", 0),
            "promptHash": ai_res.get("promptHash") or "",
            "actionTaken": "auto_published",
            "canRollback": True,
            "rollbackSnapshot": prev_snapshot,
            "rolledBack": False,
        })

        with rpk_engine._RPK_LOCK:
            st2 = rpk_engine.load_rpk_state(sd)
            live = st2["apps"].get(aid)
            if not live:
                return web.json_response({"ok": False, "error": "应用状态已变更"}, status=409)
            live.update(candidate)
            live["versions"] = hist_chain[:rpk_engine.MAX_HISTORY_VERSIONS]
            live["aiReview"] = dict(ai_res, traceId=trace["traceId"])
            rpk_engine.save_rpk_state(sd, st2)

        # Notify followers + users who favorited this app
        notified = set()
        for ftok in (watch_store.get_follower_tokens(sd, owner_tok) if hasattr(watch_store, "get_follower_tokens") else []):
            if ftok and ftok != owner_tok:
                notified.add(ftok)
        for wtok, wrec in watch_store.load_watches_map(sd).items():
            if wtok != owner_tok and aid in (wrec.get("favorites") or []):
                notified.add(wtok)
        for target_t in list(notified)[:300]:
            watch_store.push_notification(
                sd,
                target_t,
                "rpk_updated",
                actor_tok=owner_tok,
                item_id=aid,
                item_name=new_name,
                snippet=f"应用「{new_name}」已发布新版本 v{ins['versionName']}：{changelog[:60]}",
            )
        watch_store.push_notification(
            sd,
            owner_tok,
            "rpk_update_live",
            actor_tok="OFFICIAL",
            item_id=aid,
            item_name=new_name,
            snippet=f"您提交的应用更新「{new_name}」v{ins['versionName']} 已通过 AI 安全复审并自动上线（已同步通知关注与收藏用户）。",
        )

        return web.json_response({
            "ok": True,
            "status": "published",
            "appId": aid,
            "versionName": ins["versionName"],
            "versionCode": ins["versionCode"],
            "traceId": trace["traceId"],
            "aiReview": ai_res,
            "message": f"AI 多版本安全复审通过，v{ins['versionName']} 已自动放行上线",
        })

    async def handle_theme_update(request):
        """
        Owner updates an existing published Theme item.
        Enforces Distribution Terms + runs AI multi-version diff review (auto-publish or quarantine).
        """
        item_id = request.match_info.get("item_id", "").strip()
        ctype = (request.content_type or "").lower()
        if "multipart/" not in ctype:
            return web.json_response({"ok": False, "error": "请使用 multipart/form-data 上传更新包"}, status=400)

        fields = {}
        filename = ""
        raw_bytes = b""
        reader = await request.multipart()
        while True:
            part = await reader.next()
            if part is None:
                break
            if part.name == "file":
                filename = str(part.filename or "")
                chunks = []
                total = 0
                while True:
                    ch = await part.read_chunk(65536)
                    if not ch:
                        break
                    total += len(ch)
                    if total > 18 * 1024 * 1024:
                        return web.json_response({"ok": False, "error": "主题更新包体积不能超过 18MB"}, status=413)
                    chunks.append(ch)
                raw_bytes = b"".join(chunks)
            else:
                fields[part.name] = (await part.text()).strip()

        owner_tok = watch_store.normalize_token(fields.get("ownerToken") or request.headers.get("X-Watch-Token"))
        owner_tok, _, auth_err = _check_actor_auth(request, explicit_token=owner_tok)
        if auth_err:
            return auth_err

        sd = _sd()
        ub = account_sanctions.check_upload_banned(sd, watch_token=owner_tok)
        if ub:
            return web.json_response({"ok": False, "uploadBanned": True, "uploadBan": ub, "error": f"您的上传接口已被限制（{ub['expiresAtText']}）：{ub['reason']}"}, status=403)
        if str(fields.get("termsAccepted") or "").lower() not in ("1", "true", "yes"):
            return web.json_response({"ok": False, "error": "更新前必须同意《Tovi Play 主题与应用上传分发管理办法》"}, status=400)
        rpk_engine.record_terms_acceptance(sd, owner_tok, fields.get("termsVersion") or rpk_engine.TERMS_VERSION)

        comm_items = watch_store.load_community_items(sd)
        target_idx = -1
        target_item = None
        for idx, it in enumerate(comm_items):
            if it.get("id") == item_id:
                target_idx = idx
                target_item = it
                break
        if not target_item:
            return web.json_response({"ok": False, "error": "仅支持更新您发布的社区主题作品"}, status=404)
        if watch_store.normalize_token(target_item.get("ownerToken")) != owner_tok:
            return web.json_response({"ok": False, "error": "仅原作者有权更新该主题作品"}, status=403)

        kind = str(target_item.get("category") or "dial")
        new_name = (fields.get("name") or target_item.get("name") or "").strip()[:24]
        new_desc = (fields.get("desc") or target_item.get("desc") or "").strip()[:120]
        changelog = (fields.get("changelog") or "更新作品内容").strip()[:200]
        new_rel_links = None
        if "relatedLinks" in fields:
            ok_lk_t, rel_links_t, removed_links_t, err_lk_t = await link_inspector.inspect_and_filter_links(fields.get("relatedLinks"))
            if not ok_lk_t:
                return web.json_response({"ok": False, "error": err_lk_t}, status=400)
            if rel_links_t:
                lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links_t)
                s_lk_err = await _enforce_safety(owner_tok, "related_links", lk_txt, item_name=new_name)
                if s_lk_err:
                    return s_lk_err
            new_rel_links = rel_links_t

        res_key = str(target_item.get("resKey") or "")
        ver_tag = uuid.uuid4().hex[:6]
        stage_zip = os.path.join(sd, "z", "comm", f"{res_key}_u{ver_tag}.zip")
        stage_png = os.path.join(sd, "p", "comm", f"{res_key}_u{ver_tag}.png")
        stage_jpg = os.path.join(sd, "img", "wallpaper", f"{res_key}_u{ver_tag}.jpg")
        os.makedirs(os.path.dirname(stage_zip), exist_ok=True)
        os.makedirs(os.path.dirname(stage_png), exist_ok=True)

        info = {"zipSize": int(target_item.get("sizeKb") or 1) * 1024}
        checks = []
        file_changed = bool(raw_bytes)
        if raw_bytes:
            if kind == "dial":
                ok_v, checks, info = await asyncio.to_thread(validator.validate_and_pack_dial, raw_bytes, res_key, stage_zip, stage_png)
            elif kind == "icon":
                ok_v, checks, info = await asyncio.to_thread(validator.validate_and_pack_icon, raw_bytes, res_key, stage_zip, stage_png)
            elif kind == "font":
                import font_worker
                ok_v, checks, info = await font_worker.run_validate_and_pack_font(raw_bytes, filename, new_name, res_key, stage_zip, stage_png, sd)
            elif kind == "headframe":
                ok_v, checks, info = await asyncio.to_thread(validator.validate_and_pack_headframe, raw_bytes, filename, res_key, stage_zip, stage_png)
            elif kind == "wallpaper":
                ok_v, checks, info = await asyncio.to_thread(validator.validate_and_pack_wallpaper, raw_bytes, res_key, stage_zip, stage_png, stage_jpg)
            else:
                return web.json_response({"ok": False, "error": f"暂不支持在线更新此分类: {kind}"}, status=400)
            if not ok_v:
                for p in (stage_zip, stage_png, stage_jpg):
                    if os.path.isfile(p):
                        try:
                            os.remove(p)
                        except Exception:
                            pass
                fail_msg = next((c["detail"] for c in checks if not c["ok"]), "新版本固件校验未通过")
                return web.json_response({"ok": False, "error": fail_msg, "checks": checks}, status=400)

        old_hist = list(target_item.get("versions") or [])[:rpk_engine.MAX_HISTORY_VERSIONS]
        diff_summary = {
            "category": kind,
            "historyCount": len(old_hist) + 1,
            "oldName": target_item.get("name"),
            "newName": new_name,
            "oldDesc": target_item.get("desc"),
            "newDesc": new_desc,
            "fileReplaced": file_changed,
            "oldSizeKb": int(target_item.get("sizeKb") or 0),
            "newSizeKb": max(1, (int(info.get("zipSize") or 1024) + 1023) // 1024),
            "checksPassed": len([c for c in checks if c.get("ok")]),
        }

        ai_res = await safety_engine.ai_diff_review_update("theme", {
            "id": item_id, "name": new_name, "packageName": f"theme:{kind}",
        }, diff_summary, changelog=changelog)

        now = int(time.time())
        prev_snapshot = {
            "name": target_item.get("name"),
            "desc": target_item.get("desc"),
            "sizeKb": target_item.get("sizeKb"),
            "resUrl": target_item.get("resUrl"),
            "previewUrl": target_item.get("previewUrl"),
            "albumImgUrl": target_item.get("albumImgUrl") or "",
            "updatedAt": target_item.get("updatedAt") or target_item.get("createdAt") or 0,
            "updatedAtText": rpk_engine._fmt_cn_ts(target_item.get("updatedAt") or target_item.get("createdAt") or now),
        }

        if not ai_res.get("autoApproved"):
            qid = "qr_" + uuid.uuid4().hex[:10]
            trace = rpk_engine.append_ai_trace(sd, {
                "scene": "theme_update_diff",
                "kind": "theme",
                "itemId": item_id,
                "quarantineId": qid,
                "itemName": new_name,
                "ownerToken": owner_tok,
                "verdict": "DANGER",
                "riskScore": ai_res.get("riskScore", 80),
                "promptInjectionDetected": ai_res.get("promptInjectionDetected", False),
                "reasons": ai_res.get("reasons") or [],
                "summary": ai_res.get("summary") or "",
                "diffBrief": diff_summary,
                "model": ai_res.get("model") or "",
                "aiAvailable": ai_res.get("aiAvailable", False),
                "latencyMs": ai_res.get("latencyMs", 0),
                "promptHash": ai_res.get("promptHash") or "",
                "actionTaken": "quarantined_and_rejected",
                "canRollback": False,
            })
            with rpk_engine._RPK_LOCK:
                st2 = rpk_engine.load_rpk_state(sd)
                st2["quarantine"][qid] = {
                    "quarantineId": qid,
                    "kind": "theme",
                    "itemId": item_id,
                    "itemName": new_name,
                    "ownerToken": owner_tok,
                    "status": "quarantined",
                    "candidate": {
                        "name": new_name,
                        "desc": new_desc,
                        "changelog": changelog,
                        "kind": kind,
                        "resKey": res_key,
                        "stageZip": stage_zip if os.path.isfile(stage_zip) else "",
                        "stagePng": stage_png if os.path.isfile(stage_png) else "",
                        "stageJpg": stage_jpg if os.path.isfile(stage_jpg) else "",
                        "sizeKb": diff_summary["newSizeKb"],
                    },
                    "prevSnapshot": prev_snapshot,
                    "diffSummary": diff_summary,
                    "aiReview": dict(ai_res, traceId=trace["traceId"]),
                    "createdAt": now,
                    "createdAtText": rpk_engine._fmt_cn_ts(now),
                }
                rpk_engine.save_rpk_state(sd, st2)

            watch_store.push_notification(
                sd,
                owner_tok,
                "update_quarantined",
                actor_tok="SAFETY_BOT",
                item_id=item_id,
                item_name=new_name,
                snippet=f"您提交的主题更新「{new_name}」未通过 AI 多版本安全复审，已隔离拦截。原因：{'; '.join((ai_res.get('reasons') or ['存在风险'])[:2])}。",
            )
            return web.json_response({
                "ok": False,
                "quarantined": True,
                "quarantineId": qid,
                "traceId": trace["traceId"],
                "error": "AI 多版本复审判定存在风险，本次主题更新已被隔离并拒绝（管理员可在后台复核放行）",
                "aiReview": ai_res,
            }, status=422)

        # Auto-publish theme update
        new_res_url = target_item.get("resUrl")
        new_prev_url = target_item.get("previewUrl")
        new_album_url = target_item.get("albumImgUrl") or ""
        if file_changed and os.path.isfile(stage_zip):
            if cos_sync.cos_enabled():
                key_z = f"z/comm/{res_key}_u{ver_tag}.zip"
                ok_u, res_u = await asyncio.to_thread(cos_sync.upload_file_to_cos, stage_zip, key_z)
                if ok_u:
                    new_res_url = res_u
                if os.path.isfile(stage_png):
                    ok_p, res_p = await asyncio.to_thread(cos_sync.upload_file_to_cos, stage_png, f"p/comm/{res_key}_u{ver_tag}.png", "image/png")
                    if ok_p:
                        new_prev_url = res_p
                if kind == "wallpaper" and os.path.isfile(stage_jpg):
                    ok_j, res_j = await asyncio.to_thread(cos_sync.upload_file_to_cos, stage_jpg, f"img/comm/{res_key}_u{ver_tag}.jpg", "image/jpeg")
                    if ok_j:
                        new_album_url = res_j
            else:
                new_res_url = f"{_pub_base}/z/comm/{res_key}_u{ver_tag}.zip"
                if os.path.isfile(stage_png):
                    new_prev_url = f"{_pub_base}/p/comm/{res_key}_u{ver_tag}.png"

        trace = rpk_engine.append_ai_trace(sd, {
            "scene": "theme_update_diff",
            "kind": "theme",
            "itemId": item_id,
            "itemName": new_name,
            "ownerToken": owner_tok,
            "verdict": "SAFE",
            "riskScore": ai_res.get("riskScore", 10),
            "promptInjectionDetected": False,
            "reasons": ai_res.get("reasons") or [],
            "summary": ai_res.get("summary") or "",
            "diffBrief": diff_summary,
            "model": ai_res.get("model") or "",
            "aiAvailable": ai_res.get("aiAvailable", False),
            "latencyMs": ai_res.get("latencyMs", 0),
            "promptHash": ai_res.get("promptHash") or "",
            "actionTaken": "auto_published",
            "canRollback": True,
            "rollbackSnapshot": prev_snapshot,
            "rolledBack": False,
        })

        with watch_store._STORE_LOCK:
            items_now = watch_store.load_community_items(sd)
            for it in items_now:
                if it.get("id") == item_id:
                    it["name"] = new_name
                    it["desc"] = new_desc
                    if new_rel_links is not None:
                        it["relatedLinks"] = new_rel_links
                    if "allowWebDownload" in fields:
                        it["allowWebDownload"] = str(fields.get("allowWebDownload")).strip().lower() not in ("0", "false", "no", "off")
                    it["changelog"] = changelog
                    it["sizeKb"] = diff_summary["newSizeKb"]
                    it["resUrl"] = new_res_url
                    it["previewUrl"] = new_prev_url
                    it["albumImgUrl"] = new_album_url
                    it["updatedAt"] = now
                    it["versions"] = ([prev_snapshot] + list(it.get("versions") or []))[:rpk_engine.MAX_HISTORY_VERSIONS]
                    break
            watch_store.save_community_items(sd, items_now)

        watch_store.push_notification(
            sd,
            owner_tok,
            "theme_update_live",
            actor_tok="OFFICIAL",
            item_id=item_id,
            item_name=new_name,
            snippet=f"您提交的主题更新「{new_name}」已通过 AI 多版本安全复审并自动上线。",
        )

        return web.json_response({
            "ok": True,
            "itemId": item_id,
            "traceId": trace["traceId"],
            "aiReview": ai_res,
            "message": "AI 多版本安全复审通过，主题更新已自动放行上线",
        })

    async def handle_rpk_mine(request):
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        sd = _sd()
        st = rpk_engine.load_rpk_state(sd)
        owned_apps = [a for a in (st.get("apps") or {}).values() if watch_store.normalize_token(a.get("ownerToken")) == tok]
        pub = [a for a in owned_apps if a.get("status", "published") == "published"]
        takedown = [a for a in owned_apps if a.get("status", "published") != "published"]
        pend = [a for a in (st.get("pending") or {}).values() if watch_store.normalize_token(a.get("ownerToken")) == tok]
        quar = [q for q in (st.get("quarantine") or {}).values() if watch_store.normalize_token(q.get("ownerToken")) == tok]
        pub.sort(key=lambda x: -int(x.get("updatedAt") or 0))
        takedown.sort(key=lambda x: -int(x.get("takedownAt") or x.get("updatedAt") or 0))
        pend.sort(key=lambda x: -int(x.get("createdAt") or 0))
        quar.sort(key=lambda x: -int(x.get("createdAt") or 0))
        return web.json_response({
            "ok": True,
            "published": [
                {
                    "id": a["id"], "name": a.get("name"), "packageName": a.get("packageName"),
                    "versionName": a.get("versionName"), "versionCode": a.get("versionCode"),
                    "rpkCategory": a.get("rpkCategory"), "desc": a.get("desc") or "",
                    "iconUrl": _normalize_rpk_media_url(a.get("iconUrl"), _pub_base),
                    "relatedLinks": list(a.get("relatedLinks") or []),
                    "allowWebDownload": bool(a.get("allowWebDownload", True)),
                    "allowHistoryDownload": bool(a.get("allowHistoryDownload", True)),
                    "historyCount": len(a.get("versions") or []),
                    "status": "published",
                    "updatedAtText": a.get("updatedAtText") or "",
                } for a in pub
            ],
            "takedown": [
                {
                    "id": a["id"], "name": a.get("name"), "packageName": a.get("packageName"),
                    "versionName": a.get("versionName"), "versionCode": a.get("versionCode"),
                    "rpkCategory": a.get("rpkCategory"), "desc": a.get("desc") or "",
                    "iconUrl": _normalize_rpk_media_url(a.get("iconUrl"), _pub_base),
                    "status": str(a.get("status") or "takedown"),
                    "takedownReason": str(a.get("takedownReason") or "经平台审核下架"),
                    "takedownAt": int(a.get("takedownAt") or a.get("updatedAt") or 0),
                    "updatedAtText": a.get("updatedAtText") or "",
                } for a in takedown
            ],
            "pending": [
                {
                    "id": a["id"], "name": a.get("name"), "packageName": a.get("packageName"),
                    "versionName": a.get("versionName"), "versionCode": a.get("versionCode"),
                    "aiVerdict": (a.get("aiReview") or {}).get("verdict") or "CAUTION",
                    "updatedAtText": a.get("updatedAtText") or "",
                } for a in pend
            ],
            "quarantine": [
                {
                    "quarantineId": q["quarantineId"], "kind": q.get("kind"), "itemId": q.get("itemId"),
                    "itemName": q.get("itemName"), "status": q.get("status"),
                    "reasons": (q.get("aiReview") or {}).get("reasons") or [],
                    "createdAtText": q.get("createdAtText") or "",
                } for q in quar
            ],
        })

    def _resolve_self_update_rpk(sd, aid):
        import zipfile as _zf
        rpk_dir = os.path.join(sd, "rpk")
        cands = []
        if aid == "tovi_self_update_beta":
            beta_fn = os.environ.get("TOVI_BETA_RPK_FILE", "").strip()
            if beta_fn:
                cands.append(os.path.join(rpk_dir, beta_fn))
        store_ver = str((deps or {}).get("store_version") or "").strip()
        if store_ver:
            cands.append(os.path.join(rpk_dir, f"tovi_play_{store_ver}.rpk"))
        # Also scan for the highest tovi_play_X.Y.Z.rpk if store_version wasn't passed in ctx
        try:
            ver_files = [
                os.path.join(rpk_dir, f) for f in os.listdir(rpk_dir)
                if re.match(r"^tovi_play_\d+\.\d+\.\d+\.rpk$", f)
            ]
            ver_files.sort(key=lambda p: tuple(int(n) for n in re.findall(r"\d+", os.path.basename(p))), reverse=True)
            cands.extend(ver_files[:2])
        except Exception:
            pass
        cands.append(os.path.join(rpk_dir, "latest.rpk"))
        chosen = ""
        best_code = 0
        for c in cands:
            if not c or not os.path.isfile(c):
                continue
            try:
                with _zf.ZipFile(c, "r") as zf:
                    mf = json.loads(zf.read("manifest.json").decode("utf-8-sig"))
                    vc = int(mf.get("versionCode") or 1)
                if vc > best_code:
                    best_code = vc
                    chosen = c
            except Exception:
                if not chosen:
                    chosen = c
                    best_code = 1
        if not chosen:
            return None, 0
        return chosen, best_code

    async def handle_rpk_files_manifest(request):
        """Method 4: Cloud Pre-Unpacked Chunked Direct Write file manifest."""
        aid = request.match_info.get("app_id", "").strip()
        req_ver = (request.query.get("ver") or "").strip()
        sd = _sd()
        if aid in ("tovi_self_update", "tovi_self_update_beta"):
            self_path, self_ver = _resolve_self_update_rpk(sd, aid)
            if not self_path:
                return web.json_response({"ok": False, "error": "服务端未找到商店更新安装包"}, status=404)
            ok, res = await asyncio.to_thread(rpk_engine.ensure_unpacked_rpk, sd, aid, self_ver, self_path)
            if not ok:
                return web.json_response({"ok": False, "error": res}, status=500)
            return web.json_response({"ok": True, "packageName": "com.tovi.themestore", "data": res})
        st = rpk_engine.load_rpk_state(sd, readonly=True)
        app_obj = (st.get("apps") or {}).get(aid)
        if not app_obj or app_obj.get("status", "published") != "published":
            return web.json_response({"ok": False, "error": "应用不存在"}, status=404)
        owner_tok = watch_store.normalize_token(app_obj.get("ownerToken"))
        if owner_tok and account_sanctions.check_account_suspended(sd, watch_token=owner_tok):
            return web.json_response({"ok": False, "error": "该应用暂不可访问"}, status=404)
        caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
        if beta_channel.is_beta_hidden_for(sd, aid, caller_tok):
            return web.json_response({"ok": False, "error": "该应用正在灰度内测中，请先输入内测邀请码加入体验", "betaLocked": True}, status=403)
        _rp = max(0, int(app_obj.get("creditPrice") or 0))
        if _rp > 0 and not credit_engine.has_unlocked_work(sd, caller_tok, "rpk", aid, author_token=app_obj.get("ownerToken") or "", price=_rp):
            return web.json_response({"ok": False, "creditRequired": True, "creditPrice": _rp, "error": f"该应用需先使用 {_rp} Credit 兑换解锁"}, status=402)

        latest_ver = int(app_obj.get("versionCode") or 1)
        use_ver = latest_ver
        use_path = app_obj.get("localPath") or ""
        use_fn = app_obj.get("localFile") or ""
        if req_ver:
            try:
                rv = int(req_ver)
                if rv != latest_ver:
                    is_owner = bool(caller_tok and owner_tok and caller_tok == owner_tok)
                    if not is_owner and not bool(app_obj.get("allowHistoryDownload")):
                        return web.json_response({"ok": False, "error": "该应用的作者未开放历史版本下载"}, status=403)
                    found_hv = None
                    for hv in (app_obj.get("versions") or []):
                        if int(hv.get("versionCode") or 0) == rv:
                            found_hv = hv
                            break
                    if not found_hv:
                        return web.json_response({"ok": False, "error": "未找到对应的历史版本"}, status=404)
                    use_ver = rv
                    use_path = found_hv.get("localPath") or ""
                    use_fn = found_hv.get("localFile") or os.path.basename(use_path)
            except ValueError:
                pass

        if not use_path or not os.path.isfile(use_path):
            fn = use_fn or (app_obj.get("localFile") or "")
            if fn:
                cand = os.path.join(sd, "rpk_store", "pkgs", fn)
                if not os.path.isfile(cand) and cos_sync.cos_enabled():
                    try:
                        os.makedirs(os.path.dirname(cand), exist_ok=True)
                        await asyncio.to_thread(cos_sync.download_active_object, f"rpk_apps/{fn}", cand)
                    except Exception:
                        pass
                if os.path.isfile(cand):
                    use_path = cand

        ok, res = await asyncio.to_thread(rpk_engine.ensure_unpacked_rpk, sd, aid, use_ver, use_path)
        if not ok:
            return web.json_response({"ok": False, "error": res}, status=500)
        return web.json_response({"ok": True, "packageName": app_obj.get("packageName"), "data": res})

    async def handle_rpk_single_file(request):
        """Method 4: Stream a single unpacked file safely."""
        aid = request.match_info.get("app_id", "").strip()
        rel = (request.query.get("p") or "").strip()
        req_ver = (request.query.get("ver") or "").strip()
        sd = _sd()
        if aid in ("tovi_self_update", "tovi_self_update_beta"):
            self_path, self_ver = _resolve_self_update_rpk(sd, aid)
            if not self_path:
                return web.Response(status=404, text="not found")
            use_ver = self_ver
            if req_ver:
                try:
                    use_ver = int(req_ver)
                except ValueError:
                    pass
            fp = rpk_engine.resolve_unpacked_file_path(sd, aid, use_ver, rel)
            if not fp:
                ok_u, _ = await asyncio.to_thread(rpk_engine.ensure_unpacked_rpk, sd, aid, use_ver, self_path)
                if ok_u:
                    fp = rpk_engine.resolve_unpacked_file_path(sd, aid, use_ver, rel)
            if not fp:
                return web.Response(status=404, text="file not found")
            with open(fp, "rb") as f:
                data = f.read()
            return web.Response(body=data, content_type="application/octet-stream", headers={"Cache-Control": "public, max-age=3600"})
        st = rpk_engine.load_rpk_state(sd, readonly=True)
        app_obj = (st.get("apps") or {}).get(aid)
        if not app_obj or app_obj.get("status", "published") != "published":
            return web.Response(status=404, text="not found")
        owner_tok = watch_store.normalize_token(app_obj.get("ownerToken"))
        if owner_tok and account_sanctions.check_account_suspended(sd, watch_token=owner_tok):
            return web.Response(status=404, text="not found")
        caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
        if beta_channel.is_beta_hidden_for(sd, aid, caller_tok):
            return web.Response(status=403, text="beta locked")
        _rp = max(0, int(app_obj.get("creditPrice") or 0))
        if _rp > 0 and not credit_engine.has_unlocked_work(sd, caller_tok, "rpk", aid, author_token=app_obj.get("ownerToken") or "", price=_rp):
            return web.Response(status=402, text="credit unlock required")
        latest_ver = int(app_obj.get("versionCode") or 1)
        use_ver = latest_ver
        if req_ver:
            try:
                rv = int(req_ver)
                if rv != latest_ver:
                    is_owner = bool(caller_tok and owner_tok and caller_tok == owner_tok)
                    if not is_owner and not bool(app_obj.get("allowHistoryDownload")):
                        return web.Response(status=403, text="history download disabled")
                    use_ver = rv
            except ValueError:
                pass
        fp = rpk_engine.resolve_unpacked_file_path(sd, aid, use_ver, rel)
        if not fp:
            return web.Response(status=404, text="file not found")
        with open(fp, "rb") as f:
            data = f.read()
        return web.Response(body=data, content_type="application/octet-stream", headers={"Cache-Control": "public, max-age=3600"})

    async def handle_rpk_check_updates(request):
        """
        Strict anti-downgrade update checker for Watch 'My Apps'.
        Input: { "packages": [ { "packageName": "...", "versionCode": 140, "versionName": "1.4.0" } ] }
        NEVER reports a lower/equal store version as an update!
        """
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        pkgs = body.get("packages") or []
        if not isinstance(pkgs, list):
            return web.json_response({"ok": False, "error": "packages must be a list"}, status=400)

        caller_tok = watch_store.normalize_token(request.headers.get("X-Watch-Token") or request.query.get("token"))
        sd = _sd()
        st = rpk_engine.load_rpk_state(sd)
        by_pkg = {}
        for a in (st.get("apps") or {}).values():
            if a.get("status", "published") == "published" and a.get("packageName"):
                if beta_channel.is_beta_hidden_for(sd, a.get("id"), caller_tok):
                    continue
                by_pkg[str(a["packageName"]).strip()] = a

        results = {}
        updates = []
        for entry in pkgs[:120]:
            if not isinstance(entry, dict):
                continue
            pn = str(entry.get("packageName") or "").strip()
            if not pn or pn not in by_pkg:
                continue
            sa = by_pkg[pn]
            cmp_res = rpk_engine.compare_versions(
                entry.get("versionCode"), entry.get("versionName"),
                sa.get("versionCode"), sa.get("versionName"),
            )
            cprice = max(0, int(sa.get("creditPrice") or 0))
            unlocked = credit_engine.has_unlocked_work(
                sd, caller_tok, "rpk", sa["id"],
                author_token=sa.get("ownerToken") or "", price=cprice,
            )
            is_locked = bool(cprice > 0 and not unlocked)
            if is_locked:
                rpk_u, rpk_fb = "", ""
            else:
                rpk_u, rpk_fb = _refresh_rpk_pkg_pair(sa.get("rpkUrl"), sa.get("rpkFallbackUrl") or "", public_base=_pub_base)
            b_info = beta_channel.get_beta_info(sd, sa["id"], viewer_token=caller_tok)
            info = {
                "appId": sa["id"],
                "packageName": pn,
                "name": sa.get("name"),
                "storeVersionName": sa.get("versionName"),
                "storeVersionCode": int(sa.get("versionCode") or 1),
                "hasUpdate": (cmp_res > 0),
                "isNewerLocal": (cmp_res < 0),
                "sizeBytes": int(sa.get("sizeBytes") or 0),
                "changelog": sa.get("changelog") or "",
                "iconUrl": _normalize_rpk_media_url(sa.get("iconUrl"), _pub_base),
                "iconWatchUrl": _normalize_rpk_media_url(sa.get("iconWatchUrl") or sa.get("iconUrl"), _pub_base),
                "rpkUrl": rpk_u,
                "rpkFallbackUrl": rpk_fb,
                "creditPrice": cprice,
                "unlocked": bool(unlocked),
                "locked": is_locked,
                "isBeta": bool(b_info and b_info.get("enabled")),
            }
            results[pn] = info
            if cmp_res > 0:
                updates.append(info)

        return web.json_response({"ok": True, "results": results, "updates": updates, "updateCount": len(updates)})

    async def handle_rpk_media_static(request):
        sub = (request.match_info.get("subpath") or "").replace("\\", "/").lstrip("/")
        if not sub or ".." in sub.split("/"):
            return web.Response(status=404, text="not found")
        top_seg = sub.split("/", 1)[0]
        if top_seg not in ("icons", "previews", "pkgs"):
            return web.Response(status=404, text="not found")
        if top_seg == "pkgs" and request.method == "GET" and cos_sync.s3_enabled() and request.query.get("direct") != "1":
            ua_low = str(request.headers.get("User-Agent") or "").lower()
            if "mozilla/" in ua_low and "xtc" not in ua_low and "tovi" not in ua_low:
                try:
                    s3_key = f"rpk_apps/{sub[len('pkgs/'):]}"
                    turl = (
                        cos_sync.s3_public_url_for_key(s3_key)
                        if (cos_sync.is_s3_public_ready_nonblocking() or not cos_sync.s3_is_private())
                        else cos_sync.sign_s3_get_url(s3_key, expires=3600, quantize_sec=600)
                    )
                    if turl:
                        return web.Response(
                            status=302,
                            headers={
                                "Location": turl,
                                "Cache-Control": "no-store",
                                "Access-Control-Allow-Origin": "*",
                                "X-Offload-CDN": "s3-302",
                            },
                        )
                except Exception:
                    pass
        root = os.path.realpath(os.path.join(_sd(), "rpk_store"))
        target = os.path.realpath(os.path.join(root, *sub.split("/")))
        if not target.startswith(root + os.sep):
            return web.Response(status=404, text="not found")
        if not os.path.isfile(target) and cos_sync.s3_enabled():
            # Self-healing cache backfill from S3 Object Storage if local media was pruned
            s3_key = f"rpk_apps/{sub[len('pkgs/'):]}" if sub.startswith("pkgs/") else f"rpk_media/{sub}"
            try:
                await asyncio.to_thread(cos_sync.download_s3_object, s3_key, target)
            except Exception:
                pass
        if not os.path.isfile(target):
            return web.Response(status=404, text="not found")
        ct = cos_sync.guess_content_type(target)
        return web.FileResponse(target, headers={"Content-Type": ct, "Cache-Control": "public, max-age=86400"})

    # ---------- Watch Chunked Stage & RPK Upload Pipeline (for ACE Lite watch clients) ----------

    def _stage_dir(stage_id):
        safe = re.sub(r"[^a-zA-Z0-9_]", "", str(stage_id or ""))[:32]
        if not safe:
            return None
        d = os.path.join(_sd(), "rpk_store", "_watch_stage", safe)
        return d

    async def handle_watch_stage_init(request):
        owner_tok, _, auth_err = _check_actor_auth(request)
        if auth_err:
            return auth_err
        stage_id = "ws_" + uuid.uuid4().hex[:12]
        sdir = _stage_dir(stage_id)
        os.makedirs(sdir, exist_ok=True)
        meta = {"stageId": stage_id, "ownerToken": owner_tok, "createdAt": int(time.time()), "previews": {}}
        with open(os.path.join(sdir, "meta.json"), "w", encoding="utf-8") as fp:
            json.dump(meta, fp)
        # Opportunistic cleanup of stale staging dirs (>2 hours old)
        parent = os.path.dirname(sdir)
        now = time.time()
        try:
            for name in os.listdir(parent):
                p2 = os.path.join(parent, name)
                if name != stage_id and os.path.isdir(p2) and (now - os.path.getmtime(p2) > 7200):
                    import shutil as _sh
                    _sh.rmtree(p2, ignore_errors=True)
        except Exception:
            pass
        prof = watch_store.get_profile(_sd(), owner_tok)
        def_author = (prof.get("nickname") if (prof and prof.get("hasCustomNickname")) else "") or (prof.get("nickname") if prof else "Tovi 创作者")
        return web.json_response({"ok": True, "stageId": stage_id, "defaultAuthor": def_author})

    async def handle_watch_stage_chunk(request):
        owner_tok, _, auth_err = _check_actor_auth(request)
        if auth_err:
            return auth_err
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        stage_id = str(body.get("stageId") or "").strip()
        sdir = _stage_dir(stage_id)
        meta_p = os.path.join(sdir, "meta.json") if sdir else ""
        if not meta_p or not os.path.isfile(meta_p):
            return web.json_response({"ok": False, "error": "上传会话已过期，请重新选择"}, status=404)
        with open(meta_p, "r", encoding="utf-8") as fp:
            meta = json.load(fp)
        if meta.get("ownerToken") != owner_tok:
            return web.json_response({"ok": False, "error": "forbidden"}, status=403)
        kind = str(body.get("kind") or "rpk").strip().lower()
        b64 = str(body.get("data") or "").strip()
        reset = bool(body.get("reset"))
        if not b64:
            return web.json_response({"ok": False, "error": "empty chunk"}, status=400)
        try:
            import base64 as _b64
            raw = _b64.b64decode(b64)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid base64"}, status=400)
        if kind == "rpk":
            fpath = os.path.join(sdir, "app.rpk")
            cur_sz = 0 if (reset or not os.path.isfile(fpath)) else os.path.getsize(fpath)
            if cur_sz + len(raw) > rpk_engine.MAX_RPK_BYTES:
                return web.json_response({"ok": False, "error": "RPK 体积超出 25MB 限制"}, status=413)
            with open(fpath, "wb" if reset else "ab") as fp:
                fp.write(raw)
            return web.json_response({"ok": True, "received": os.path.getsize(fpath)})
        elif kind == "preview":
            try:
                slot = int(body.get("slot") or 0)
            except ValueError:
                slot = 0
            if slot < 0 or slot >= rpk_engine.MAX_PREVIEW_IMAGES:
                return web.json_response({"ok": False, "error": "预览图槽位越界"}, status=400)
            fpath = os.path.join(sdir, f"prev_{slot}.bin")
            cur_sz = 0 if (reset or not os.path.isfile(fpath)) else os.path.getsize(fpath)
            if cur_sz + len(raw) > rpk_engine.MAX_PREVIEW_IMAGE_BYTES:
                return web.json_response({"ok": False, "error": "单张图片不能超过 8MB"}, status=413)
            with open(fpath, "wb" if reset else "ab") as fp:
                fp.write(raw)
            meta.setdefault("previews", {})[str(slot)] = f"prev_{slot}.bin"
            with open(meta_p, "w", encoding="utf-8") as fp:
                json.dump(meta, fp)
            return web.json_response({"ok": True, "slot": slot, "received": os.path.getsize(fpath)})
        return web.json_response({"ok": False, "error": "invalid kind"}, status=400)

    async def handle_watch_stage_file(request):
        """Native C++ system.request.upload multipart streaming endpoint for watch .rpk & screenshot uploads."""
        owner_tok, _, auth_err = _check_actor_auth(request)
        if auth_err:
            return auth_err
        ctype = str(request.headers.get("Content-Type") or "").lower()
        if "multipart/form-data" not in ctype:
            return web.json_response({"ok": False, "error": "multipart/form-data required"}, status=400)
        stage_id = str(request.query.get("stageId") or "").strip()
        kind = str(request.query.get("kind") or "rpk").strip().lower()
        slot_raw = str(request.query.get("slot") or "0").strip()
        tmp_path = os.path.join(_sd(), "rpk_store", "_watch_stage", f"_tmp_{uuid.uuid4().hex[:10]}.bin")
        os.makedirs(os.path.dirname(tmp_path), exist_ok=True)
        total_bytes = 0
        has_file = False
        try:
            reader = await request.multipart()
            while True:
                part = await reader.next()
                if part is None:
                    break
                pname = str(part.name or "").strip()
                if pname == "stageId":
                    stage_id = (await part.text()).strip()
                elif pname == "kind":
                    kind = (await part.text()).strip().lower() or "rpk"
                elif pname == "slot":
                    slot_raw = (await part.text()).strip()
                elif pname == "file" or part.filename:
                    has_file = True
                    max_lim = rpk_engine.MAX_RPK_BYTES if kind == "rpk" else rpk_engine.MAX_PREVIEW_IMAGE_BYTES
                    with open(tmp_path, "wb") as fp:
                        while True:
                            chunk = await part.read_chunk(65536)
                            if not chunk:
                                break
                            total_bytes += len(chunk)
                            if total_bytes > max_lim:
                                raise ValueError("FILE_TOO_LARGE")
                            fp.write(chunk)
            if not has_file or total_bytes <= 0:
                return web.json_response({"ok": False, "error": "未收到上传文件"}, status=400)
            sdir = _stage_dir(stage_id)
            meta_p = os.path.join(sdir, "meta.json") if sdir else ""
            if not meta_p or not os.path.isfile(meta_p):
                return web.json_response({"ok": False, "error": "上传会话已过期，请重新选择"}, status=404)
            with open(meta_p, "r", encoding="utf-8") as fp:
                meta = json.load(fp)
            if meta.get("ownerToken") != owner_tok:
                return web.json_response({"ok": False, "error": "forbidden"}, status=403)
            if kind == "rpk":
                if total_bytes > rpk_engine.MAX_RPK_BYTES:
                    return web.json_response({"ok": False, "error": "RPK 体积超出 25MB 限制"}, status=413)
                fpath = os.path.join(sdir, "app.rpk")
                os.replace(tmp_path, fpath)
                tmp_path = ""
                return web.json_response({"ok": True, "received": total_bytes})
            elif kind == "preview":
                if total_bytes > rpk_engine.MAX_PREVIEW_IMAGE_BYTES:
                    return web.json_response({"ok": False, "error": "单张图片不能超过 8MB"}, status=413)
                try:
                    slot = int(slot_raw or 0)
                except ValueError:
                    slot = 0
                if slot < 0 or slot >= rpk_engine.MAX_PREVIEW_IMAGES:
                    return web.json_response({"ok": False, "error": "预览图槽位越界"}, status=400)
                fpath = os.path.join(sdir, f"prev_{slot}.bin")
                os.replace(tmp_path, fpath)
                tmp_path = ""
                meta.setdefault("previews", {})[str(slot)] = f"prev_{slot}.bin"
                with open(meta_p, "w", encoding="utf-8") as fp:
                    json.dump(meta, fp)
                return web.json_response({"ok": True, "slot": slot, "received": total_bytes})
            return web.json_response({"ok": False, "error": "invalid kind"}, status=400)
        except ValueError as ve:
            if str(ve) == "FILE_TOO_LARGE":
                return web.json_response({"ok": False, "error": "上传文件体积超出限制"}, status=413)
            return web.json_response({"ok": False, "error": str(ve)}, status=400)
        except Exception as exc:
            return web.json_response({"ok": False, "error": f"流式接收失败: {exc}"}, status=400)
        finally:
            if tmp_path and os.path.isfile(tmp_path):
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass

    async def handle_watch_stage_inspect(request):
        owner_tok, _, auth_err = _check_actor_auth(request)
        if auth_err:
            return auth_err
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        stage_id = str(body.get("stageId") or "").strip()
        sdir = _stage_dir(stage_id)
        meta_p = os.path.join(sdir, "meta.json") if sdir else ""
        rpk_p = os.path.join(sdir, "app.rpk") if sdir else ""
        if not meta_p or not os.path.isfile(meta_p) or not os.path.isfile(rpk_p):
            return web.json_response({"ok": False, "error": "未找到已上传的 RPK 数据"}, status=404)
        with open(meta_p, "r", encoding="utf-8") as fp:
            meta = json.load(fp)
        if meta.get("ownerToken") != owner_tok:
            return web.json_response({"ok": False, "error": "forbidden"}, status=403)
        with open(rpk_p, "rb") as fp:
            rpk_bytes = fp.read()
        ok_ins, ins = await asyncio.to_thread(rpk_engine.inspect_rpk_bytes, rpk_bytes)
        if not ok_ins:
            return web.json_response({"ok": False, "error": ins.get("error", "RPK 解析失败")}, status=400)
        icon_url = f"{_pub_base}/assets/logo_128.png"
        if ins.get("iconBytes"):
            ic_path = os.path.join(sdir, "icon.png")
            try:
                from PIL import Image as _Img
                import io as _io
                with _Img.open(_io.BytesIO(ins["iconBytes"])) as im:
                    im.convert("RGBA").resize((96, 96), _Img.Resampling.LANCZOS).save(ic_path, "PNG", optimize=True)
                icon_url = f"{_pub_base}/rpk-media/_watch_stage/{stage_id}/icon.png"
            except Exception:
                pass
        sd = _sd()
        existing = rpk_engine.find_app_by_package(sd, ins["packageName"])
        prof = watch_store.get_profile(sd, owner_tok)
        def_author = (prof.get("nickname") if (prof and prof.get("hasCustomNickname")) else "") or (prof.get("nickname") if prof else "Tovi 创作者")
        return web.json_response({
            "ok": True,
            "stageId": stage_id,
            "defaultAuthor": def_author,
            "inspect": {
                "packageName": ins["packageName"],
                "name": ins["name"],
                "versionName": ins["versionName"],
                "versionCode": ins["versionCode"],
                "sizeBytes": ins["sizeBytes"],
                "sizeKb": max(1, (ins["sizeBytes"] + 1023) // 1024),
                "fileCount": ins["fileCount"],
                "iconUrl": icon_url,
                "permissions": ins["permissions"],
                "staticScan": ins["staticScan"],
                "alreadyPublished": bool(existing),
                "existingAppId": existing["id"] if existing else "",
            },
        })

    async def handle_watch_stage_submit(request):
        owner_tok, _, auth_err = _check_actor_auth(request)
        if auth_err:
            return auth_err
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        stage_id = str(body.get("stageId") or "").strip()
        sdir = _stage_dir(stage_id)
        meta_p = os.path.join(sdir, "meta.json") if sdir else ""
        rpk_p = os.path.join(sdir, "app.rpk") if sdir else ""
        if not meta_p or not os.path.isfile(meta_p) or not os.path.isfile(rpk_p):
            return web.json_response({"ok": False, "error": "上传会话不存在或已过期"}, status=404)
        with open(meta_p, "r", encoding="utf-8") as fp:
            meta = json.load(fp)
        if meta.get("ownerToken") != owner_tok:
            return web.json_response({"ok": False, "error": "forbidden"}, status=403)
        sd = _sd()
        ub = account_sanctions.check_upload_banned(sd, watch_token=owner_tok)
        if ub:
            return web.json_response({"ok": False, "uploadBanned": True, "uploadBan": ub, "error": f"您的上传接口已被限制（{ub['expiresAtText']}）：{ub['reason']}"}, status=403)
        if not bool(body.get("termsAccepted")):
            return web.json_response({"ok": False, "error": "请先勾选同意《Tovi Play 主题与应用上传分发管理办法》"}, status=400)
        rpk_engine.record_terms_acceptance(sd, owner_tok, rpk_engine.TERMS_VERSION)

        with open(rpk_p, "rb") as fp:
            rpk_bytes = fp.read()
        ok_ins, ins = await asyncio.to_thread(rpk_engine.inspect_rpk_bytes, rpk_bytes)
        if not ok_ins:
            return web.json_response({"ok": False, "error": ins.get("error", "RPK 校验失败")}, status=400)
        pkg = ins["packageName"]
        if rpk_engine.find_app_by_package(sd, pkg, include_takedown=False):
            return web.json_response({"ok": False, "error": f"包名 {pkg} 已上架，如需更新请前往网页端「更新已有作品」"}, status=409)
        existing_td_w = rpk_engine.find_app_by_package(sd, pkg, include_takedown=True)
        reused_td_w_id = ""
        if existing_td_w and existing_td_w.get("status") != "published":
            if watch_store.normalize_token(existing_td_w.get("ownerToken")) != owner_tok:
                return web.json_response({"ok": False, "error": f"包名 {pkg} 归属其他作者，无法重复占用"}, status=409)
            reused_td_w_id = str(existing_td_w.get("id") or "")
        if rpk_engine.find_pending_by_package(sd, pkg):
            return web.json_response({"ok": False, "error": f"包名 {pkg} 正在审核中，请勿重复提交"}, status=409)

        rcat = str(body.get("rpkCategory") or "tool").strip().lower()
        if rcat not in rpk_engine.RPK_CATEGORY_IDS:
            rcat = "tool"
        app_name = str(body.get("name") or ins["name"]).strip()[:32] or ins["name"]
        desc = str(body.get("desc") or "").strip()[:400]
        changelog = str(body.get("changelog") or "手表端直传提交").strip()[:300]
        prof = watch_store.get_profile(sd, owner_tok)
        default_author = (prof.get("nickname") if (prof and prof.get("hasCustomNickname")) else "") or (prof.get("nickname") if prof else "Tovi 创作者")
        custom_author = str(body.get("author") or "").strip()[:24]
        is_custom_author = bool(custom_author and custom_author != default_author)
        author_name = custom_author or default_author

        s_err = await _enforce_safety(owner_tok, "rpk_upload", f"{app_name}\n{author_name}\n{desc}\n{changelog}", item_name=app_name)
        if s_err:
            return s_err

        ok_pr, credit_price, err_pr = credit_engine.validate_work_price(sd, owner_tok, body.get("creditPrice", 0))
        if not ok_pr:
            return web.json_response({"ok": False, "error": err_pr}, status=400)

        preview_raws = []
        for slot_k in sorted((meta.get("previews") or {}).keys(), key=lambda x: int(x)):
            pf = os.path.join(sdir, meta["previews"][slot_k])
            if os.path.isfile(pf):
                with open(pf, "rb") as fp:
                    preview_raws.append((f"watch_{slot_k}.jpg", fp.read()))
        app_id = reused_td_w_id or ("rpk_" + uuid.uuid4().hex[:8])
        if ins.get("iconBytes"):
            vres_ic = await vision_safety.moderate_image_bytes(sd, ins["iconBytes"], scene="rpk_icon", actor_token=owner_tok, target_id=app_id)
            if not vres_ic.get("allowed", True):
                return web.json_response({"ok": False, "error": f"应用图标未通过 AI 安全审核：{vres_ic.get('reason', '违规画面')}"}, status=400)
        for p_idx, (_, p_raw) in enumerate(preview_raws):
            vres_p = await vision_safety.moderate_image_bytes(sd, p_raw, scene="rpk_screenshot", actor_token=owner_tok, target_id=f"{app_id}_w{p_idx}")
            if not vres_p.get("allowed", True):
                return web.json_response({"ok": False, "error": f"第 {p_idx + 1} 张截图未通过 AI 安全审核：{vres_p.get('reason', '违规画面')}"}, status=400)
        ok_imgs, prev_imgs = await asyncio.to_thread(rpk_engine.process_preview_images, sd, app_id, preview_raws, _pub_base)
        if not ok_imgs:
            return web.json_response({"ok": False, "error": prev_imgs}, status=400)
        icon_web, icon_watch, _ = await asyncio.to_thread(rpk_engine.save_icon_variants, sd, app_id, ins.get("iconBytes"), _pub_base)

        # Save RPK locally IMMEDIATELY (sub-100ms, never blocks watch on S3/DeepSeek timeout!)
        pkgs_dir = os.path.join(sd, "rpk_store", "pkgs")
        os.makedirs(pkgs_dir, exist_ok=True)
        local_fn = f"{app_id}_v{ins['versionCode']}.rpk"
        local_p = os.path.join(pkgs_dir, local_fn)
        with open(local_p, "wb") as fp:
            fp.write(ins["effectiveBytes"])
        local_url = f"{_pub_base}/rpk-media/pkgs/{local_fn}"

        now = int(time.time())
        relaxed_mode = rpk_engine.get_review_mode(sd).get("relaxedReviewMode", False)
        base_rec = {
            "id": app_id,
            "store": "rpk",
            "status": "pending",
            "aiStatus": "reviewing",
            "packageName": pkg,
            "name": app_name,
            "rpkCategory": rcat,
            "desc": desc or f"{app_name} · 手表快应用",
            "changelog": changelog,
            "author": author_name,
            "workAuthor": author_name,
            "customAuthor": is_custom_author,
            "ownerToken": owner_tok,
            "creditPrice": credit_price,
            "allowWebDownload": str(body.get("allowWebDownload", "1")).strip().lower() not in ("0", "false", "no", "off"),
            "allowHistoryDownload": str(body.get("allowHistoryDownload", "1")).strip().lower() not in ("0", "false", "no", "off"),
            "reusedFromTakedown": bool(reused_td_w_id),
            "versionName": ins["versionName"],
            "versionCode": ins["versionCode"],
            "minPlatformVersion": ins["minPlatformVersion"],
            "sizeBytes": ins["sizeBytes"],
            "fileCount": ins["fileCount"],
            "sha256": ins["sha256"],
            "localFile": local_fn,
            "localPath": local_p,
            "rpkUrl": local_url,
            "rpkFallbackUrl": local_url,
            "iconUrl": icon_web,
            "iconWatchUrl": icon_watch,
            "permissions": ins["permissions"],
            "features": ins["features"],
            "manifest": ins["manifest"],
            "files": ins["files"][:200],
            "fileHashes": ins["fileHashes"],
            "previewImages": prev_imgs,
            "staticScan": ins["staticScan"],
            "versions": [],
            "termsVersion": rpk_engine.TERMS_VERSION,
            "termsAcceptedAt": now,
            "createdAt": now,
            "createdAtText": rpk_engine._fmt_cn_ts(now),
            "updatedAt": now,
            "updatedAtText": rpk_engine._fmt_cn_ts(now),
            "uploadedFrom": "watch",
        }
        import shutil as _sh

        # Immediately persist to pending so duplicate checks & admin list see it right away
        with rpk_engine._RPK_LOCK:
            st_data = rpk_engine.load_rpk_state(sd)
            st_data["pending"][app_id] = base_rec
            rpk_engine.save_rpk_state(sd, st_data)
        _sh.rmtree(sdir, ignore_errors=True)

        async def _bg_finalize_watch_rpk(rec_snap, ins_snap, is_relaxed):
            try:
                # 1. Mirror binary to S3 Object Storage / COS in background
                try:
                    bin_info = await asyncio.to_thread(
                        rpk_engine.store_rpk_binary, sd, rec_snap["id"], ins_snap["versionCode"], ins_snap["effectiveBytes"], _pub_base,
                    )
                    if bin_info and bin_info.get("rpkUrl"):
                        rec_snap["rpkUrl"] = bin_info["rpkUrl"]
                        rec_snap["rpkFallbackUrl"] = bin_info["rpkFallbackUrl"]
                        rec_snap["localFile"] = bin_info["localFile"]
                        rec_snap["localPath"] = bin_info["localPath"]
                except Exception:
                    pass

                if is_relaxed:
                    ai_strict = await safety_engine.ai_strict_autonomous_rpk_review(ins_snap, {
                        "name": rec_snap["name"], "rpkCategory": rec_snap["rpkCategory"],
                        "desc": rec_snap["desc"], "changelog": rec_snap["changelog"],
                    })
                    if ai_strict.get("autoApproved"):
                        trace = rpk_engine.append_ai_trace(sd, {
                            "scene": "rpk_relaxed_autonomous", "kind": "rpk", "itemId": rec_snap["id"], "itemName": rec_snap["name"],
                            "packageName": rec_snap["packageName"], "versionName": ins_snap["versionName"], "versionCode": ins_snap["versionCode"],
                            "ownerToken": rec_snap["ownerToken"], "verdict": "SAFE", "riskScore": ai_strict.get("riskScore", 0),
                            "promptInjectionDetected": False, "reasons": ai_strict.get("reasons") or [],
                            "summary": ai_strict.get("summary") or "", "model": ai_strict.get("model") or "",
                            "aiAvailable": True, "latencyMs": ai_strict.get("latencyMs", 0),
                            "promptHash": ai_strict.get("promptHash") or "", "actionTaken": "auto_published_relaxed",
                            "canRollback": True, "isNewAppAutoPublish": True, "rolledBack": False,
                        })
                        rec_snap["status"] = "published"
                        rec_snap["aiStatus"] = "approved"
                        rec_snap["reviewedBy"] = "AI_FAST_AUTO"
                        rec_snap["reviewedByName"] = "Tovi AI快速终审"
                        rec_snap["reviewedAt"] = int(time.time())
                        rec_snap["aiReview"] = dict(ai_strict, traceId=trace["traceId"])
                        with rpk_engine._RPK_LOCK:
                            st2 = rpk_engine.load_rpk_state(sd)
                            st2.get("pending", {}).pop(rec_snap["id"], None)
                            st2["apps"][rec_snap["id"]] = rec_snap
                            rpk_engine.save_rpk_state(sd, st2)
                        try:
                            watch_store.grant_xp(sd, rec_snap["ownerToken"], 40, reason="rpk_approved", daily_cap=200, daily_key="upload")
                        except Exception:
                            pass
                        watch_store.push_notification(
                            sd, rec_snap["ownerToken"], "rpk_approved", actor_tok="OFFICIAL",
                            item_id=rec_snap["id"], item_name=rec_snap["name"],
                            snippet=f"您的应用「{rec_snap['name']}」v{ins_snap['versionName']} 已通过 AI 快速终审并正式上架 Tovi Play！",
                        )
                        try:
                            _fanout_new_work(rec_snap["ownerToken"], rec_snap)
                        except Exception:
                            pass
                        return

                    qid = "qr_" + uuid.uuid4().hex[:10]
                    trace = rpk_engine.append_ai_trace(sd, {
                        "scene": "rpk_relaxed_autonomous", "kind": "rpk_new", "itemId": rec_snap["id"], "quarantineId": qid,
                        "itemName": rec_snap["name"], "packageName": rec_snap["packageName"],
                        "versionName": ins_snap["versionName"], "versionCode": ins_snap["versionCode"],
                        "ownerToken": rec_snap["ownerToken"], "verdict": "DANGER", "riskScore": ai_strict.get("riskScore", 80),
                        "promptInjectionDetected": ai_strict.get("promptInjectionDetected", False),
                        "reasons": ai_strict.get("reasons") or [], "summary": ai_strict.get("summary") or "",
                        "model": ai_strict.get("model") or "", "aiAvailable": ai_strict.get("aiAvailable", False),
                        "latencyMs": ai_strict.get("latencyMs", 0), "promptHash": ai_strict.get("promptHash") or "",
                        "actionTaken": "quarantined_relaxed_strict", "canRollback": False,
                    })
                    rec_snap["status"] = "quarantined"
                    rec_snap["aiStatus"] = "quarantined"
                    rec_snap["aiReview"] = dict(ai_strict, traceId=trace["traceId"])
                    with rpk_engine._RPK_LOCK:
                        st2 = rpk_engine.load_rpk_state(sd)
                        st2.get("pending", {}).pop(rec_snap["id"], None)
                        st2["quarantine"][qid] = {
                            "quarantineId": qid, "kind": "rpk_new", "appId": rec_snap["id"], "itemId": rec_snap["id"],
                            "itemName": rec_snap["name"], "packageName": rec_snap["packageName"], "appName": rec_snap["name"],
                            "versionName": ins_snap["versionName"], "versionCode": ins_snap["versionCode"],
                            "ownerToken": rec_snap["ownerToken"], "status": "quarantined", "candidate": rec_snap,
                            "prevSnapshot": {}, "diffSummary": {"addedFilesCount": ins_snap["fileCount"], "modifiedFilesCount": 0, "addedPermissions": ins_snap["permissions"]},
                            "aiReview": rec_snap["aiReview"], "createdAt": int(time.time()), "createdAtText": rpk_engine._fmt_cn_ts(),
                        }
                        rpk_engine.save_rpk_state(sd, st2)
                    watch_store.push_notification(
                        sd, rec_snap["ownerToken"], "rpk_quarantined", actor_tok="SAFETY_BOT",
                        item_id=rec_snap["id"], item_name=rec_snap["name"],
                        snippet=f"您的应用「{rec_snap['name']}」未通过 AI 快速终审，已转入后台人工安全复核队列，复核结果将再次通知您。",
                    )
                    return

                # Standard queue mode: AI precheck then notify developer that app is queued for human review
                ai_pre = await safety_engine.ai_precheck_rpk(ins_snap, {
                    "name": rec_snap["name"], "rpkCategory": rec_snap["rpkCategory"],
                    "desc": rec_snap["desc"], "changelog": rec_snap["changelog"],
                })
                trace = rpk_engine.append_ai_trace(sd, {
                    "scene": "rpk_new_precheck", "kind": "rpk", "itemId": rec_snap["id"], "itemName": rec_snap["name"],
                    "packageName": rec_snap["packageName"], "versionName": ins_snap["versionName"], "versionCode": ins_snap["versionCode"],
                    "ownerToken": rec_snap["ownerToken"], "verdict": ai_pre.get("verdict", "REVIEW"), "riskScore": ai_pre.get("riskScore", 50),
                    "promptInjectionDetected": ai_pre.get("promptInjectionDetected", False),
                    "reasons": ai_pre.get("reasons") or [], "summary": ai_pre.get("summary") or "",
                    "model": ai_pre.get("model") or "", "aiAvailable": ai_pre.get("aiAvailable", False),
                    "latencyMs": ai_pre.get("latencyMs", 0), "promptHash": ai_pre.get("promptHash") or "",
                    "actionTaken": "queued_for_admin_review", "canRollback": False,
                })
                rec_snap["aiStatus"] = "queued"
                rec_snap["aiReview"] = dict(ai_pre, traceId=trace["traceId"])
                with rpk_engine._RPK_LOCK:
                    st2 = rpk_engine.load_rpk_state(sd)
                    if rec_snap["id"] in st2.get("pending", {}):
                        st2["pending"][rec_snap["id"]] = rec_snap
                        rpk_engine.save_rpk_state(sd, st2)
                watch_store.push_notification(
                    sd, rec_snap["ownerToken"], "rpk_queued", actor_tok="OFFICIAL",
                    item_id=rec_snap["id"], item_name=rec_snap["name"],
                    snippet=f"您的应用「{rec_snap['name']}」v{ins_snap['versionName']} 已进入人工审核排队，审核通过后将第一时间发通知告知您。",
                )
            except Exception:
                pass

        asyncio.create_task(_bg_finalize_watch_rpk(dict(base_rec), ins, relaxed_mode))
        return web.json_response({
            "ok": True,
            "status": "queued",
            "appId": app_id,
            "message": "已受理提交，正在后台执行安全审核，结果将通过消息中心通知您",
        })

    app.router.add_get("/api/v1/terms/distribution", handle_terms_get)
    app.router.add_post("/api/v1/terms/accept", handle_terms_accept)
    app.router.add_get("/api/v1/rpk/catalog", handle_rpk_catalog)
    app.router.add_get("/api/v1/rpk/item/{app_id}", handle_rpk_detail)
    app.router.add_post("/api/v1/rpk/inspect", handle_rpk_inspect)
    app.router.add_post("/api/v1/rpk/upload", handle_rpk_upload)
    app.router.add_post("/api/v1/rpk/watch-stage/init", handle_watch_stage_init)
    app.router.add_post("/api/v1/rpk/watch-stage/chunk", handle_watch_stage_chunk)
    app.router.add_post("/api/v1/rpk/watch-stage/file", handle_watch_stage_file)
    app.router.add_post("/api/v1/rpk/watch-stage/inspect", handle_watch_stage_inspect)
    app.router.add_post("/api/v1/rpk/watch-stage/submit", handle_watch_stage_submit)
    app.router.add_post("/api/v1/rpk/{app_id}/update", handle_rpk_update)
    async def handle_rpk_delete(request):
        app_id = request.match_info.get("app_id", "").strip()
        if not app_id:
            return web.json_response({"ok": False, "error": "missing app_id"}, status=400)
        admin_env = os.environ.get("TOVI_ADMIN_TOKEN", "").strip()
        admin_ok = bool(admin_env and request.headers.get("X-Admin-Token", "").strip() == admin_env)
        tok = ""
        if not admin_ok:
            tok, _, err = _check_actor_auth(request)
            if err:
                return err
        sd = _sd()
        removed_name = ""
        found_bucket = None
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            for bucket in ("apps", "pending", "quarantine"):
                mp = st.get(bucket) or {}
                if app_id in mp:
                    rec = mp[app_id]
                    own = watch_store.normalize_token(rec.get("ownerToken"))
                    if not admin_ok and (not tok or own != tok):
                        return web.json_response({"ok": False, "error": "无权下架他人作品"}, status=403)
                    removed_name = str(rec.get("name") or rec.get("itemName") or app_id)
                    del mp[app_id]
                    found_bucket = bucket
                    break
            if not found_bucket:
                qmap = st.get("quarantine") or {}
                for qk, qv in list(qmap.items()):
                    if isinstance(qv, dict) and str(qv.get("appId") or qv.get("itemId") or "") == app_id:
                        own = watch_store.normalize_token(qv.get("ownerToken"))
                        if not admin_ok and (not tok or own != tok):
                            return web.json_response({"ok": False, "error": "无权下架他人作品"}, status=403)
                        removed_name = str(qv.get("itemName") or app_id)
                        del qmap[qk]
                        found_bucket = "quarantine"
                        break
            if not found_bucket:
                return web.json_response({"ok": False, "error": "未找到该应用"}, status=404)
            rpk_engine.save_rpk_state(sd, st)
        try:
            watch_store.scrub_item_references(sd, app_id)
        except Exception:
            pass
        return web.json_response({"ok": True, "id": app_id, "name": removed_name, "bucket": found_bucket})

    async def handle_rpk_price_update(request):
        app_id = request.match_info.get("app_id", "").strip()
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        sd = _sd()
        ok_pr, new_price, err_pr = credit_engine.validate_work_price(sd, tok, body.get("creditPrice", 0))
        if not ok_pr:
            return web.json_response({"ok": False, "error": err_pr}, status=400)
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            app_obj = (st.get("apps") or {}).get(app_id)
            if not app_obj:
                return web.json_response({"ok": False, "error": "应用不存在"}, status=404)
            if watch_store.normalize_token(app_obj.get("ownerToken")) != tok:
                return web.json_response({"ok": False, "error": "仅应用作者可修改定价"}, status=403)
            app_obj["creditPrice"] = new_price
            rpk_engine.save_rpk_state(sd, st)
        return web.json_response({"ok": True, "appId": app_id, "creditPrice": new_price, "message": f"应用定价已更新为 {'免费' if new_price == 0 else f'{new_price} Credit'}"})

    async def handle_rpk_links_update(request):
        app_id = request.match_info.get("app_id", "").strip()
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        ok_lk, rel_links, removed_links, err_lk = await link_inspector.inspect_and_filter_links(body.get("relatedLinks"))
        if not ok_lk:
            return web.json_response({"ok": False, "error": err_lk}, status=400)
        if rel_links:
            lk_txt = "\n".join(f"{l['label']} {l.get('siteTitle','')} {l['url']}" for l in rel_links)
            s_lk_err = await _enforce_safety(tok, "related_links", lk_txt, item_name=app_id)
            if s_lk_err:
                return s_lk_err
        sd = _sd()
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            app_obj = (st.get("apps") or {}).get(app_id)
            if not app_obj:
                return web.json_response({"ok": False, "error": "应用不存在"}, status=404)
            if watch_store.normalize_token(app_obj.get("ownerToken")) != tok:
                return web.json_response({"ok": False, "error": "仅应用作者可修改相关链接"}, status=403)
            app_obj["relatedLinks"] = rel_links
            rpk_engine.save_rpk_state(sd, st)
        msg = f"相关链接已解析并更新（保留 {len(rel_links)} 个）"
        if removed_links:
            msg += f"，已自动拦截并删除 {len(removed_links)} 个恶意链接"
        return web.json_response({"ok": True, "appId": app_id, "relatedLinks": rel_links, "removedLinks": removed_links, "message": msg})

    async def handle_rpk_download_policy(request):
        app_id = request.match_info.get("app_id", "").strip()
        tok, _, err = _check_actor_auth(request)
        if err:
            return err
        try:
            body = await _read_json_tolerant(request)
        except Exception:
            return web.json_response({"ok": False, "error": "invalid json"}, status=400)
        has_wd = "allowWebDownload" in body
        has_hd = "allowHistoryDownload" in body
        sd = _sd()
        with rpk_engine._RPK_LOCK:
            st = rpk_engine.load_rpk_state(sd)
            app_obj = (st.get("apps") or {}).get(app_id)
            if not app_obj:
                return web.json_response({"ok": False, "error": "应用不存在"}, status=404)
            if watch_store.normalize_token(app_obj.get("ownerToken")) != tok:
                return web.json_response({"ok": False, "error": "仅应用作者可修改公开下载权限"}, status=403)
            if has_wd:
                app_obj["allowWebDownload"] = bool(body.get("allowWebDownload", True))
            if has_hd:
                app_obj["allowHistoryDownload"] = bool(body.get("allowHistoryDownload", True))
            allow_wd = bool(app_obj.get("allowWebDownload", True))
            allow_hd = bool(app_obj.get("allowHistoryDownload", True))
            rpk_engine.save_rpk_state(sd, st)
        if has_hd and not has_wd:
            msg = "已公开历史版本下载，用户可查看并下载历史版本" if allow_hd else "已关闭历史版本下载（用户仍可查看版本清单，但无法进入详情下载）"
        else:
            msg = "已开启官网公开下载原包" if allow_wd else "已关闭官网公开下载（仅限手表端安装，保护开发者权益）"
        return web.json_response({
            "ok": True,
            "appId": app_id,
            "allowWebDownload": allow_wd,
            "allowHistoryDownload": allow_hd,
            "message": msg,
        })

    app.router.add_post("/api/v1/items/{item_id}/update", handle_theme_update)
    app.router.add_post("/api/v1/rpk/{app_id}/price", handle_rpk_price_update)
    app.router.add_post("/api/v1/rpk/{app_id}/links", handle_rpk_links_update)
    app.router.add_post("/api/v1/rpk/{app_id}/download-policy", handle_rpk_download_policy)
    app.router.add_get("/api/v1/rpk/mine", handle_rpk_mine)
    app.router.add_delete("/api/v1/rpk/{app_id}", handle_rpk_delete)
    app.router.add_post("/api/v1/rpk/{app_id}/unpublish", handle_rpk_delete)
    app.router.add_get("/api/v1/rpk/{app_id}/files", handle_rpk_files_manifest)
    app.router.add_get("/api/v1/rpk/{app_id}/file", handle_rpk_single_file)
    app.router.add_post("/api/v1/rpk/check-updates", handle_rpk_check_updates)
    app.router.add_get("/rpk-media/{subpath:.*}", handle_rpk_media_static)

    return {"compact_rpk_app": _compact_rpk_app}
