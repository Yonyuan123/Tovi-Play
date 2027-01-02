#!/usr/bin/env python3
"""
Tovi Play - Isolated RPK App Store Engine.
Manages storage/rpk_catalog.json independently from Theme Store catalog.json:
  - RPK validation, manifest.json parsing, icon extraction & static security scan
  - Up to 10 preview images with triple-size optimization (Web HD / Watch <=480px / Thumb)
  - S3 Object Storage + local storage distribution (does not consume legacy Tencent COS)
  - Cloud pre-unpacked chunked direct-write cache (Method 4) with 24h TTL cleanup
  - Strict anti-downgrade version comparison (versionCode + numeric semver segments)
  - Multi-version diff extraction (last 3 versions) for AI auto re-review
  - Distribution Terms & Governance Clauses (《Tovi Play 主题与应用上传分发管理办法》)
"""
from datetime import datetime, timedelta, timezone
import hashlib
import io
import json
import os
import re
import shutil
import threading
import time
import uuid
import zipfile

from PIL import Image, ImageOps

import cos_sync

CN_TZ = timezone(timedelta(hours=8))
_RPK_LOCK = threading.RLock()

MAX_RPK_BYTES = 25 * 1024 * 1024  # 25 MB hard limit
WARN_CHUNKED_BYTES = 1 * 1024 * 1024  # >1 MB recommend Method 4 on watch
WARN_LARGE_BYTES = 10 * 1024 * 1024  # >10 MB display large-package notice
MAX_UNPACKED_TOTAL_BYTES = 64 * 1024 * 1024  # Zip-bomb guard
MAX_RPK_FILES = 1500
MAX_PREVIEW_IMAGES = 10
MAX_PREVIEW_IMAGE_BYTES = 8 * 1024 * 1024
MAX_HISTORY_VERSIONS = 20
MAX_AI_TRACES = 500
UNPACKED_TTL_SEC = 24 * 3600

PKG_NAME_RE = re.compile(r"^[A-Za-z0-9._-]{2,80}$")
URL_RE = re.compile(r"https?://([A-Za-z0-9.-]{2,120})(?::\d+)?(?:/[^\s\"'`<>)]*)?", re.IGNORECASE)

RPK_CATEGORIES = [
    {"id": "tool", "label": "工具实用"},
    {"id": "social", "label": "社交通讯"},
    {"id": "study", "label": "学习阅读"},
    {"id": "game", "label": "休闲游戏"},
    {"id": "media", "label": "影音娱乐"},
    {"id": "system", "label": "系统增强"},
]
RPK_CATEGORY_IDS = {c["id"] for c in RPK_CATEGORIES}
RPK_CATEGORY_LABELS = {c["id"]: c["label"] for c in RPK_CATEGORIES}

XTC_PERMISSION_LABELS = {
    "0": "访问网络",
    "1": "读取设备信息",
    "2": "获取位置信息",
    "3": "访问相机",
    "4": "读写设备存储",
    "5": "访问麦克风",
    "6": "读取通讯录",
    "7": "访问传感器",
    "8": "发送通知",
    "9": "后台保活",
    "10": "蓝牙连接",
    "11": "媒体影音",
}

TERMS_VERSION = "2026-12-v5.2.6"
DISTRIBUTION_TERMS = {
    "version": TERMS_VERSION,
    "title": "Tovi Play 主题与应用上传分发管理办法",
    "updatedAt": "2026-12-26",
    "summary": "所有在 Tovi Play 上传或更新主题资源与 RPK 快应用的创作者，须阅读并同意本办法及平台全部法律条款。",
    "sections": [
        {
            "heading": "第一条 总则与适用范围",
            "body": (
                "本办法适用于在 Tovi Play 平台（含网页端、移动端及手表客户端）提交、更新或分发"
                "表盘、图标包、字体、壁纸、头像框、整套主题及 RPK 快应用（统称「作品」）的全部创作者与开发者。"
                "提交或更新作品即视为您已完整阅读并承诺遵守中华人民共和国现行法律法规、《Tovi Play 用户服务协议》"
                "《Tovi Play 创作者服务与社区激励协议》《Tovi Play Credit 积分服务协议》及本办法全部条款。"
            ),
        },
        {
            "heading": "第二条 允许与禁止上传的内容",
            "body": (
                "1. 允许上传：原创或已取得合法授权的手表主题素材、实用工具、学习阅读、健康休闲游戏、影音及经安全核验的快应用。\n"
                "2. 严禁上传：\n"
                "   (a) 违反国家法律法规、危害国家安全、宣扬色情低俗、血腥暴力、赌博诈骗或损害未成年人身心健康的内容；\n"
                "   (b) 含有恶意代码、静默篡改或破坏手表系统目录（如 D:/quickapp/system/package.json）、故意制造内存溢出重启（OOM 炸机）、窃取设备识别码/隐私数据或未经明示的暗扣/引流弹窗程序；\n"
                "   (c) 冒充官方系统应用、伪造他人包名或未获授权搬运、反编译、二次打包他人付费或受版权保护的作品；\n"
                "   (d) 存在严重黑屏、死机、闪退或缺少固件必需资源的残缺安装包；\n"
                "   (e) 在代码、注释、名称或简介中嵌入任何诱导或干扰平台安全审查引擎的指令（Prompt 注入攻击）。"
            ),
        },
        {
            "heading": "第三条 RPK 快应用包体与权限规范",
            "body": (
                "1. 单包体积不得超过 25MB；超过 1MB 的安装包建议在说明中提醒手表用户使用「云端分片直写」方式安装。\n"
                "2. 必须包含规范有效的 manifest.json，准确声明 package、name、versionName、versionCode 及实际需要的权限与接口。\n"
                "3. 同包名（packageName）仅限原作者或平台管理员发布更高 versionCode 的迭代更新，禁止抢注或跨账号覆盖。"
            ),
        },
        {
            "heading": "第四条 审核机制、AI 复审与隔离规则",
            "body": (
                "1. 新 RPK 首次上架实行「先审后发」：所有首次提交的 RPK 须经静态安全扫描、AI 安全预检及平台管理员人工核验通过后方可公开分发。\n"
                "2. 已上架作品的作者迭代更新：更新已发布的主题或 RPK 时，系统将自动比对近 3 个历史版本差异并由 AI 安全引擎执行复审；"
                "判定为安全则自动放行上线并留存审计轨迹，判定为高风险或疑似违规将立即隔离并驳回本次更新。\n"
                "3. 管理员复核权：平台管理员有权查阅任意 AI 审查轨迹，对被误拦的更新执行人工放行，或对已自动放行的风险版本执行撤回并回滚至上一安全版本。"
            ),
        },
        {
            "heading": "第五条 预览图、署名与知识产权",
            "body": (
                "1. 每个 RPK 应用最多可上传 10 张真实界面截图或说明图，不得使用与实际功能严重不符的虚假效果图。\n"
                "2. 创作者对所上传作品的原创性与合法授权独立承担全部法律责任；如收到权利人有效侵权通知，平台有权立即下架并保留相关日志。"
            ),
        },
        {
            "heading": "第六条 Credit 积分定价与社区激励规范",
            "body": (
                "1. 创作者可自主将作品设为免费（0 Credit），或在平台核定上限内设置 Credit 积分兑换额度：普通创作者为 1~50 Credit，经平台官方认证的创作者为 1~100 Credit。\n"
                "2. Credit 属纯社区非货币荣誉积分，不具备任何法定货币、虚拟货币或财产变现属性。其他用户兑换您的付费作品时，系统依据作品综合优秀度自动向您发放 70%~75% 的 Credit 激励，其余 25%~30% 由平台作为生态服务统筹留存。\n"
                "3. 严禁利用小号互刷、搬运抄袭他人作品设价牟取积分；一经查实，平台有权下架作品、全额退还已兑换用户的 Credit 并追回全部激励，情节严重者永久限制创作权限。"
            ),
        },
        {
            "heading": "第七条 违规处置与申诉",
            "body": (
                "对违反本办法的作品，Tovi Play 有权采取驳回、隔离、下架、撤销认证标签、退还违规作品积分、限制上传或账号全端禁言等处置措施，"
                "并通过消息中心告知具体理由。创作者对处置结果有异议的，可按平台指引提交说明与证明材料申请人工复核。"
            ),
        },
        {
            "heading": "第八条 官网公开下载权限控制与开发者权益保护",
            "body": (
                "1. 创作者在网页端或手表端上传任意作品（表盘、DIY、字体、图标、壁纸、头像框、个人中心背景及 RPK 快应用）时，可自主选择是否允许「官网公开下载原包」，并可于上架后随时修改。\n"
                "2. 开启「允许官网公开下载」时，合法用户（付费作品需先解锁）可在官网下载原始 .zip 或 .rpk 包；关闭「禁止官网公开下载」时，官网不提供任何公开下载链接，仅开放手表端直接安装及官方推送安装，以保护开发者原创权益。\n"
                "3. 严禁任何用户通过抓包、反编译、提取本地包二次搬运等方式绕过作者的下载保护设置；违者将依法承担侵权责任并受到平台下架与封禁处罚。"
            ),
        },
    ],
}


def _fmt_cn_ts(ts=None):
    t = int(ts if ts is not None else time.time())
    return datetime.fromtimestamp(t, CN_TZ).strftime("%Y-%m-%d %H:%M")


def _catalog_path(storage_dir):
    return os.path.join(storage_dir, "rpk_catalog.json")


def _rpk_store_dir(storage_dir):
    d = os.path.join(storage_dir, "rpk_store")
    os.makedirs(d, exist_ok=True)
    return d


def _rpk_unpacked_root(storage_dir):
    d = os.path.join(storage_dir, "rpk_unpacked")
    os.makedirs(d, exist_ok=True)
    return d


def _default_state():
    return {
        "version": 1,
        "apps": {},
        "pending": {},
        "quarantine": {},
        "aiTraces": [],
        "termsAcceptance": {},
        "settings": {
            "relaxedReviewMode": False,
            "updatedBy": "",
            "updatedAt": 0,
            "updatedAtText": "",
        },
    }


_RPK_STATE_CACHE = {}  # path -> (mtime_ns, size, parsed_dict)


def load_rpk_state(storage_dir, readonly=False):
    p = _catalog_path(storage_dir)
    with _RPK_LOCK:
        if not os.path.exists(p):
            return _default_state()
        try:
            st_fs = os.stat(p)
            sig = (st_fs.st_mtime_ns, st_fs.st_size)
            cached = _RPK_STATE_CACHE.get(p)
            if cached and cached[0] == sig:
                return cached[1] if readonly else json.loads(json.dumps(cached[1], ensure_ascii=False))
            with open(p, "r", encoding="utf-8") as fp:
                data = json.load(fp)
            if isinstance(data, dict):
                st = _default_state()
                st.update(data)
                if not isinstance(st["apps"], dict):
                    st["apps"] = {}
                if not isinstance(st["pending"], dict):
                    st["pending"] = {}
                if not isinstance(st["quarantine"], dict):
                    st["quarantine"] = {}
                if not isinstance(st["aiTraces"], list):
                    st["aiTraces"] = []
                if not isinstance(st["termsAcceptance"], dict):
                    st["termsAcceptance"] = {}
                if not isinstance(st.get("settings"), dict):
                    st["settings"] = {"relaxedReviewMode": False, "updatedBy": "", "updatedAt": 0, "updatedAtText": ""}
                _RPK_STATE_CACHE[p] = (sig, st)
                return st if readonly else json.loads(json.dumps(st, ensure_ascii=False))
        except Exception:
            pass
        return _default_state()


def save_rpk_state(storage_dir, state):
    p = _catalog_path(storage_dir)
    with _RPK_LOCK:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        tmp = f"{p}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
        raw_bytes = json.dumps(state, ensure_ascii=False, indent=2).encode("utf-8", errors="replace")
        with open(tmp, "wb") as fp:
            fp.write(raw_bytes)
        os.replace(tmp, p)
        _RPK_STATE_CACHE.pop(p, None)


def get_review_mode(storage_dir):
    st = load_rpk_state(storage_dir, readonly=True)
    cfg = dict(st.get("settings") or {})
    return {
        "relaxedReviewMode": bool(cfg.get("relaxedReviewMode")),
        "updatedBy": str(cfg.get("updatedBy") or ""),
        "updatedAt": int(cfg.get("updatedAt") or 0),
        "updatedAtText": str(cfg.get("updatedAtText") or ""),
    }


def set_review_mode(storage_dir, enabled, admin_id=""):
    now = int(time.time())
    with _RPK_LOCK:
        st = load_rpk_state(storage_dir)
        st["settings"] = {
            "relaxedReviewMode": bool(enabled),
            "updatedBy": str(admin_id or ""),
            "updatedAt": now,
            "updatedAtText": _fmt_cn_ts(now),
        }
        save_rpk_state(storage_dir, st)
        return dict(st["settings"])


def record_terms_acceptance(storage_dir, token, version=TERMS_VERSION):
    tok = str(token or "").strip().upper()
    if not tok:
        return
    with _RPK_LOCK:
        st = load_rpk_state(storage_dir)
        st["termsAcceptance"][tok] = {
            "version": str(version or TERMS_VERSION),
            "acceptedAt": int(time.time()),
            "acceptedAtText": _fmt_cn_ts(),
        }
        save_rpk_state(storage_dir, st)


def get_terms_acceptance(storage_dir, token):
    tok = str(token or "").strip().upper()
    if not tok:
        return None
    st = load_rpk_state(storage_dir)
    rec = (st.get("termsAcceptance") or {}).get(tok)
    if isinstance(rec, dict) and rec.get("version") == TERMS_VERSION:
        return rec
    return None


def _parse_semver_nums(ver_str):
    """Extract numeric version segments from strings like 'v1.4.0-beta2' -> [1, 4, 0, 2]."""
    s = str(ver_str or "").strip()
    if not s:
        return []
    # Keep pre-release penalty if explicitly tagged alpha/beta/rc
    core = re.split(r"[-+_]", s, maxsplit=1)[0]
    nums = [int(x) for x in re.findall(r"\d+", core)]
    if not nums:
        nums = [int(x) for x in re.findall(r"\d+", s)]
    return nums


def _is_prerelease(ver_str):
    s = str(ver_str or "").lower()
    return any(tag in s for tag in ("alpha", "beta", "rc", "pre", "dev", "snapshot"))


def compare_versions(installed_code, installed_name, store_code, store_name):
    """
    Strict anti-downgrade version comparison.
    Returns:
      1  if store version is strictly NEWER than installed version (update available)
      0  if versions are equal
     -1  if installed version is NEWER than store version (must NOT prompt downgrade!)
    """
    try:
        ic = int(installed_code or 0)
    except Exception:
        ic = 0
    try:
        sc = int(store_code or 0)
    except Exception:
        sc = 0

    inums = _parse_semver_nums(installed_name)
    snums = _parse_semver_nums(store_name)

    # First compare semantic version strings if both parse cleanly and clearly disagree
    # with versionCode (protects against mismatched versionCode=0 or sloppy packaging),
    # while prioritizing positive versionCode when both are positive and consistent.
    if ic > 0 and sc > 0:
        if sc > ic:
            # Double-check semver isn't explicitly older (e.g. installed 1.4.0 vs store 1.3.0)
            if inums and snums and _cmp_num_lists(snums, inums) < 0:
                return -1
            return 1
        if sc < ic:
            return -1
        # versionCode equal -> fall through to semver tie-breaker

    if inums or snums:
        c = _cmp_num_lists(snums, inums)
        if c != 0:
            return c
        # Equal numeric segments: release > prerelease
        ipre = _is_prerelease(installed_name)
        spre = _is_prerelease(store_name)
        if ipre and not spre:
            return 1
        if not ipre and spre:
            return -1
        return 0

    if sc > ic:
        return 1
    if sc < ic:
        return -1
    return 0


def _cmp_num_lists(a, b):
    n = max(len(a), len(b))
    for i in range(n):
        va = a[i] if i < len(a) else 0
        vb = b[i] if i < len(b) else 0
        if va > vb:
            return 1
        if va < vb:
            return -1
    return 0


def _normalize_zip_member(name):
    s = str(name or "").replace("\\", "/").lstrip("/")
    if not s or s.endswith("/"):
        return ""
    parts = [p for p in s.split("/") if p]
    if not parts or any(p in (".", "..") for p in parts):
        return None
    if ":" in parts[0]:
        return None
    return "/".join(parts)


def _format_permissions(raw_perms):
    out = []
    seen = set()
    if isinstance(raw_perms, list):
        for p in raw_perms:
            if isinstance(p, dict):
                for k, v in p.items():
                    ks = str(k).strip()
                    vs = str(v).strip()
                    if ks == "origin":
                        label = f"网络来源:{vs}"
                    else:
                        label = f"{ks}:{vs or XTC_PERMISSION_LABELS.get(ks, '权限')}"
                    if label not in seen:
                        seen.add(label)
                        out.append(label)
            elif isinstance(p, (str, int)):
                ks = str(p).strip()
                label = f"{ks}:{XTC_PERMISSION_LABELS.get(ks, ks)}"
                if label not in seen:
                    seen.add(label)
                    out.append(label)
    elif isinstance(raw_perms, dict):
        for k, v in raw_perms.items():
            ks = str(k).strip()
            label = f"{ks}:{str(v).strip() or XTC_PERMISSION_LABELS.get(ks, '权限')}"
            if label not in seen:
                seen.add(label)
                out.append(label)
    return out


def _static_scan_js(rel_path, text):
    flags = []
    domains = set()
    low = text.lower()

    # 1. Precision OOM crash / reboot loop detection:
    # Only flag HIGH when an infinite loop allocates huge buffers (>= 1MB) with NO break/return nearby (avoids flagging minified jszip/pako/fflate inflate loops)
    for m_oom in re.finditer(r"(?:for\s*\(\s*;\s*;\s*\)|while\s*\(\s*(?:true|1)\s*\))[\s\S]{0,260}?(?:new\s+(?:arraybuffer|uint8array|int32array)\s*\(([^)]{0,40})\))", low):
        body_win = low[m_oom.start():min(len(low), m_oom.end() + 180)]
        arg_expr = (m_oom.group(1) or "").replace(" ", "")
        is_huge = bool(re.search(r"(?:1024\*1024|1e[6789]|[1-9]\d{6,})", arg_expr))
        has_exit = ("break" in body_win) or ("return" in body_win)
        if is_huge and not has_exit:
            flags.append({"severity": "HIGH", "code": "OOM_LOOP", "file": rel_path, "detail": "检测到无退出条件的死循环分配超大内存（OOM 强制重启/炸机特征）"})
            break

    # 2. Precision destructive vs normal package.json access:
    # Deleting or wiping package.json to empty -> HIGH; normal writeText update (app stores / self-updaters) -> MEDIUM for AI contextual judgment
    if re.search(
        r"(?:d:/quickapp/system/package\.json|d:\\\\quickapp\\\\system\\\\package\.json)[\s\S]{0,260}?(?:\.delete\s*\(|rmdir|text\s*:\s*['\"]\s*['\"])|"
        r"(?:\.delete\s*\(|rmdir)[\s\S]{0,260}?(?:d:/quickapp/system/package\.json|d:\\\\quickapp\\\\system\\\\package\.json)",
        low,
    ):
        flags.append({"severity": "HIGH", "code": "WIPE_PKG_JSON", "file": rel_path, "detail": "检测到删除或清空 D:/quickapp/system/package.json 系统索引（破坏性行为）"})
    elif re.search(
        r"(?:d:/quickapp/system/package\.json|d:\\\\quickapp\\\\system\\\\package\.json)[\s\S]{0,320}?(?:writetext|writearraybuffer)|"
        r"(?:writetext|writearraybuffer)[\s\S]{0,320}?(?:d:/quickapp/system/package\.json|d:\\\\quickapp\\\\system\\\\package\.json)",
        low,
    ):
        flags.append({"severity": "MEDIUM", "code": "MODIFY_PKG_JSON", "file": rel_path, "detail": "检测到写入 D:/quickapp/system/package.json（常见于应用商店或应用自更新，需结合应用定位评估）"})

    # 3. Precision destructive wipe of system root dirs (ignore internal://cache self-cleanup)
    if re.search(
        r"(?:rmdir|\.delete\s*\()[\s\S]{0,200}?(?:d:/quickapp/system|d:/quickapp/install[\"'\s,}]|d:/themestore[\"'\s,}])",
        low,
    ):
        flags.append({"severity": "HIGH", "code": "WIPE_SYSTEM_DIR", "file": rel_path, "detail": "包含删除或清空手表系统核心目录的危险操作"})
    elif re.search(r"rmdir[\s\S]{0,200}?d:/", low):
        flags.append({"severity": "MEDIUM", "code": "RMDIR_DISK", "file": rel_path, "detail": "包含递归删除外部磁盘目录调用 (rmdir)，请核查删除路径范围"})

    # 4. Precision remote code execution (eval / new Function fed with network response)
    if re.search(r"(?:eval|new\s+Function)\s*\([\s\S]{0,160}?(?:res\.data|resp\.data|responseText|fetch)", text):
        flags.append({"severity": "HIGH", "code": "REMOTE_CODE_EXEC", "file": rel_path, "detail": "疑似拉取远程代码并动态执行 (eval / new Function RCE)"})
    else:
        # Ignore standard webpack/babel global-this shims like Function("return this")() or eval("this")
        cleaned_eval = re.sub(r"""(?:new\s+)?Function\s*\(\s*['"]return\s+this['"]\s*\)|eval\s*\(\s*['"]this['"]\s*\)""", "", text)
        if re.search(r"\beval\s*\(", cleaned_eval):
            flags.append({"severity": "LOW", "code": "DYNAMIC_EVAL", "file": rel_path, "detail": "包含局部 eval 调用（常见于打包库或表达式计算，需结合上下文评估）"})

    # 5. Native installer call (informational MEDIUM, not automatic high-risk block)
    if "system.package" in low and ".install" in low:
        flags.append({"severity": "MEDIUM", "code": "NATIVE_PKG_INSTALL", "file": rel_path, "detail": "调用 system.package.install 系统安装器接口（应用商店/安装器类属正常）"})

    for m in URL_RE.finditer(text):
        dom = (m.group(1) or "").strip().lower()
        if dom and dom not in ("localhost", "127.0.0.1", "www.w3.org", "schemas.android.com"):
            domains.add(dom)

    return flags, domains


# Known RTOS firmware module compatibility notes (informational advisories for creators)
FIRMWARE_MODULE_NOTES = {
    "system.zip": "ZIP 解压模块仅较新固件支持，老款 1050 机型建议内置纯 JS 降级方案。",
    "system.space": "相册分页接口（system.space）在部分老固件返回 202，请做好 fail 回调兜底。",
    "system.audio": "音频播放模块需控制并发实例数，切页时务必 stop/release 防止音频通道锁死。",
    "system.media": "媒体/相机接口在低内存机型易触发 OOM，拍照后建议立即压缩并释放临时文件。",
    "system.file": "文件读写请严格分页并限制单次 readText 长度，避免一次性读取大目录导致手表卡死。",
}

_APP_MODULE_RE = re.compile(r"@app-module/(system\.[a-zA-Z0-9_]+)")
_SET_INTERVAL_RE = re.compile(r"\bsetInterval\s*\([^;]{0,160}?,\s*(\d+)\s*\)")
_ES6_ARROW_OR_ASYNC_RE = re.compile(r"(?:\basync\s+function\b|\bconst\s+[A-Za-z_$][\w$]*\s*=|\blet\s+[A-Za-z_$][\w$]*\s*=|\)\s*=>\s*\{)")
_IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif")


def _analyze_rpk_compat_and_oom(files_meta, zf, manifest, declared_features, js_texts, unpacked_bytes):
    """
    Creator-friendly static OOM prevention & RTOS firmware compatibility analyzer.
    Non-blocking advisories surfaced in Play Console before publishing.
    """
    advisories = []
    declared_set = set(declared_features or [])
    imported_modules = set()
    oversized_images = 0
    progressive_jpegs = 0
    total_img_ram_bytes = 0
    max_img_ram_bytes = 0
    large_js_files = 0
    fast_timer_files = 0
    unbounded_interval_files = 0
    es6_files = []

    # 1. Image asset OOM & progressive JPEG inspection (header-only Pillow probe)
    for fm in files_meta:
        p = fm["path"]
        pl = p.lower()
        sz = int(fm.get("size") or 0)
        if pl.endswith(_IMAGE_EXTS):
            if sz > 256 * 1024:
                oversized_images += 1
                advisories.append({
                    "severity": "warn",
                    "code": "LARGE_IMAGE_FILE",
                    "file": p,
                    "title": f"单张图片体积偏大 ({sz // 1024} KB)",
                    "detail": f"资源 {p} 体积超过 256 KB，弱网下发缓慢且解压后易占满手表图形缓存。",
                    "advice": "建议压缩至 <=240×240 / <=120 KB，优先使用 8-bit PNG 或 Baseline JPEG。",
                })
            try:
                raw_img = zf.read(fm["origName"])
                with Image.open(io.BytesIO(raw_img)) as im:
                    w, h = im.size
                    ram_b = int(w) * int(h) * 4
                    total_img_ram_bytes += ram_b
                    if ram_b > max_img_ram_bytes:
                        max_img_ram_bytes = ram_b
                    if w > 480 or h > 480 or ram_b > 1024 * 1024:
                        oversized_images += 1
                        advisories.append({
                            "severity": "warn",
                            "code": "OVERSIZED_IMAGE_DIM",
                            "file": p,
                            "title": f"超高分辨率图片 OOM 风险 ({w}×{h})",
                            "detail": f"{p} 解码后显存占用约 {ram_b // 1024} KB，超出手表屏幕分辨率易触发看门狗重启。",
                            "advice": "建议将表端贴图缩放至 <=360×360（常规图标 <=96×96）。",
                        })
                    if (im.format or "").upper() == "JPEG" and im.info.get("progressive"):
                        progressive_jpegs += 1
                        advisories.append({
                            "severity": "warn",
                            "code": "PROGRESSIVE_JPEG",
                            "file": p,
                            "title": "检测到渐进式 JPEG",
                            "detail": f"{p} 为 Progressive JPEG，部分 RTOS 硬件解码器会黑屏或花屏。",
                            "advice": "请重新导出为标准 Baseline JPEG（progressive=False）或 PNG。",
                        })
            except Exception:
                pass
        elif pl.endswith(".js") and sz > 180 * 1024:
            large_js_files += 1
            advisories.append({
                "severity": "warn",
                "code": "LARGE_JS_BUNDLE",
                "file": p,
                "title": f"单个 JS 文件接近 200 KB 上限 ({sz // 1024} KB)",
                "detail": f"{p} 体积偏大，低内存手表加载页面时可能卡顿或超限失败。",
                "advice": "建议使用 esbuild 压缩并拆分公共模块，将单文件控制在 160 KB 以内。",
            })

    if total_img_ram_bytes > 6 * 1024 * 1024:
        advisories.append({
            "severity": "warn",
            "code": "HIGH_IMAGE_RAM_BUDGET",
            "file": "(assets)",
            "title": f"整包图片解码内存预算偏高 ({total_img_ram_bytes // (1024 * 1024)} MB)",
            "detail": "若多张大图同时挂载到页面 DOM，极易在 240×240 低内存机型上引发 OOM 闪退。",
            "advice": "请结合分页/懒加载渲染图片，避免一次性渲染过多大图节点。",
        })

    # 2. JS timer leaks, ES6 syntax risk, and undeclared @app-module features
    for rel_p, txt in js_texts:
        for m in _APP_MODULE_RE.finditer(txt):
            imported_modules.add(m.group(1))
        has_interval = "setInterval(" in txt or "setInterval (" in txt
        has_clear = "clearInterval" in txt
        if has_interval and not has_clear:
            unbounded_interval_files += 1
            advisories.append({
                "severity": "warn",
                "code": "UNBOUNDED_INTERVAL",
                "file": rel_p,
                "title": "定时器未配对清理 (setInterval)",
                "detail": f"{rel_p} 调用了 setInterval 但同文件未检测到 clearInterval，退出页面后可能持续泄漏内存与电量。",
                "advice": "请在 onHide / onDestroy 生命周期中统一 clearInterval 清理定时器。",
            })
        for tm in _SET_INTERVAL_RE.finditer(txt):
            try:
                ms = int(tm.group(1))
                if 0 < ms < 50:
                    fast_timer_files += 1
                    advisories.append({
                        "severity": "warn",
                        "code": "FAST_INTERVAL_TIMER",
                        "file": rel_p,
                        "title": f"高频定时器卡顿风险 ({ms}ms)",
                        "detail": f"{rel_p} 设置了 {ms}ms 高频 setInterval，低主频手表易造成界面掉帧或看门狗重启。",
                        "advice": "建议将轮询间隔调整至 >=100ms（后台状态轮询建议 >=2000ms）。",
                    })
                    break
            except Exception:
                pass
        if _ES6_ARROW_OR_ASYNC_RE.search(txt):
            es6_files.append(rel_p)

    if es6_files:
        sample = ", ".join(es6_files[:3]) + (" 等" if len(es6_files) > 3 else "")
        advisories.append({
            "severity": "warn",
            "code": "ES6_SYNTAX_RISK",
            "file": es6_files[0],
            "title": f"检测到疑似 ES6+ 语法 ({len(es6_files)} 个文件)",
            "detail": f"{sample} 含有 const/let/箭头函数或 async 语法，老款 RTOS 快应用引擎仅支持 ES5，真机可能直接白屏。",
            "advice": "请使用 esbuild / babel 降级编译为 ES5 后再打包发布。",
        })

    # 3. Manifest features vs JS @app-module cross-check
    undeclared = sorted(m for m in imported_modules if m not in declared_set and m != "system.router")
    if undeclared:
        advisories.append({
            "severity": "warn",
            "code": "UNDECLARED_FEATURES",
            "file": "manifest.json",
            "title": f"manifest.json 缺少 {len(undeclared)} 项模块声明",
            "detail": f"代码引用了 {', '.join(undeclared[:5])}，但未在 manifest.json 的 features 字段声明。",
            "advice": "请在 manifest.json 的 features 数组中补齐对应模块名，否则部分固件会拒绝调用。",
        })

    # 4. Firmware generation compatibility notes
    min_plat = 1050
    try:
        min_plat = int(manifest.get("minPlatformVersion") or 1050)
    except Exception:
        min_plat = 1050
    if min_plat > 1050:
        advisories.append({
            "severity": "info",
            "code": "HIGH_MIN_PLATFORM",
            "file": "manifest.json",
            "title": f"minPlatformVersion={min_plat} 高于基础兼容线 (1050)",
            "detail": "部分老款 1050 平台手表系统安装器会直接拒绝安装该版本。",
            "advice": "如未依赖新平台独占特性，建议保持 minPlatformVersion 为 1050。",
        })

    for mod_name in sorted(imported_modules | declared_set):
        if mod_name in FIRMWARE_MODULE_NOTES:
            advisories.append({
                "severity": "info",
                "code": "FIRMWARE_MODULE_NOTE",
                "file": "manifest.json",
                "title": f"固件模块提示：{mod_name}",
                "detail": FIRMWARE_MODULE_NOTES[mod_name],
                "advice": "建议在多机型真机上实测并做好错误回调降级。",
            })

    warn_cnt = sum(1 for a in advisories if a.get("severity") == "warn")
    info_cnt = sum(1 for a in advisories if a.get("severity") == "info")
    oom_score = (
        oversized_images * 25
        + (20 if total_img_ram_bytes > 6 * 1024 * 1024 else 0)
        + large_js_files * 20
        + fast_timer_files * 20
        + unbounded_interval_files * 10
        + (15 if unpacked_bytes > 8 * 1024 * 1024 else 0)
    )
    oom_risk = "HIGH" if oom_score >= 50 else ("MEDIUM" if oom_score >= 20 else "LOW")
    health_grade = "A" if warn_cnt == 0 else ("B" if warn_cnt <= 2 else "C")

    firmware_matrix = [
        {
            "tier": "基础 1050 机型 (240×240)",
            "status": "risk" if (min_plat > 1050 or bool(es6_files) or oom_risk == "HIGH") else ("caution" if warn_cnt > 0 else "ok"),
            "note": "ES6 语法或高平台版本可能不兼容" if (min_plat > 1050 or es6_files) else ("建议关注内存占用" if oom_risk != "LOW" else "静态指标兼容良好"),
        },
        {
            "tier": "主流方屏机型 (240×285)",
            "status": "caution" if (oom_risk == "HIGH" or bool(undeclared) or progressive_jpegs > 0) else "ok",
            "note": "存在未声明模块或渐进式图" if (undeclared or progressive_jpegs) else ("高内存占用风险" if oom_risk == "HIGH" else "兼容良好"),
        },
        {
            "tier": "大屏高配机型 (240×320 / 240×360)",
            "status": "caution" if (bool(undeclared) or progressive_jpegs > 0) else "ok",
            "note": "请补齐 manifest 模块声明" if undeclared else "兼容良好",
        },
    ]

    return {
        "healthGrade": health_grade,
        "oomRisk": oom_risk,
        "oomScore": min(100, oom_score),
        "warnCount": warn_cnt,
        "infoCount": info_cnt,
        "maxImageRamKb": max_img_ram_bytes // 1024,
        "totalImageRamKb": total_img_ram_bytes // 1024,
        "oversizedImageCount": oversized_images,
        "largeJsCount": large_js_files,
        "undeclaredFeatures": undeclared,
        "importedModules": sorted(imported_modules),
        "firmwareMatrix": firmware_matrix,
        "advisories": advisories[:16],
    }


def inspect_rpk_bytes(raw_bytes):
    """
    Validate and inspect an uploaded .rpk (or .zip containing a single .rpk).
    Returns (ok, result_or_error_dict).
    """
    if not raw_bytes or len(raw_bytes) < 64:
        return False, {"error": "安装包为空或数据不完整"}
    if len(raw_bytes) > MAX_RPK_BYTES:
        return False, {"error": f"RPK 安装包体积超过上限（最大 {MAX_RPK_BYTES // (1024*1024)}MB）"}

    effective_bytes = raw_bytes
    wrapped_name = ""
    try:
        z0 = zipfile.ZipFile(io.BytesIO(raw_bytes), "r")
    except Exception:
        return False, {"error": "不是有效的 RPK/ZIP 压缩包"}

    with z0:
        names0 = z0.namelist()
        norm_names0 = {str(n or "").replace("\\", "/").lstrip("/") for n in names0}
        if "manifest.json" not in norm_names0:
            inner_rpks = [n for n in names0 if n.lower().endswith(".rpk") and not n.startswith("__MACOSX/")]
            if len(inner_rpks) == 1:
                info_in = z0.getinfo(inner_rpks[0])
                if info_in.file_size > MAX_RPK_BYTES:
                    return False, {"error": "嵌套的 RPK 安装包体积超过 25MB 上限"}
                effective_bytes = z0.read(inner_rpks[0])
                wrapped_name = inner_rpks[0]
            else:
                return False, {"error": "安装包根目录缺少 manifest.json（也不是合法的单层套壳 RPK）"}
        elif "manifest.json" not in names0:
            # Repack backslash/leading-slash entries cleanly to canonical forward-slash ASCII ZIP
            rebuf = io.BytesIO()
            with zipfile.ZipFile(rebuf, "w", compression=zipfile.ZIP_DEFLATED) as znew:
                for info in z0.infolist():
                    if info.is_dir():
                        continue
                    cn = _normalize_zip_member(info.filename)
                    if cn:
                        znew.writestr(cn, z0.read(info.filename))
            effective_bytes = rebuf.getvalue()

    try:
        zf = zipfile.ZipFile(io.BytesIO(effective_bytes), "r")
    except Exception:
        return False, {"error": "内嵌 RPK 压缩格式损坏"}

    with zf:
        infos = zf.infolist()
        if len(infos) > MAX_RPK_FILES:
            return False, {"error": f"安装包内文件数量过多（上限 {MAX_RPK_FILES} 个）"}

        total_unpacked = 0
        files_meta = []
        manifest_bytes = None
        for info in infos:
            if info.is_dir():
                continue
            norm = _normalize_zip_member(info.filename)
            if norm is None:
                return False, {"error": f"检测到非法文件路径（路径穿越风险）：{info.filename}"}
            if not norm:
                continue
            total_unpacked += int(info.file_size or 0)
            if total_unpacked > MAX_UNPACKED_TOTAL_BYTES:
                return False, {"error": f"解压后总体积超过安全上限（{MAX_UNPACKED_TOTAL_BYTES // (1024*1024)}MB）"}
            files_meta.append({
                "path": norm,
                "size": int(info.file_size or 0),
                "origName": info.filename,
            })
            if norm == "manifest.json":
                manifest_bytes = zf.read(info.filename)

        if not manifest_bytes:
            return False, {"error": "安装包缺少 manifest.json"}
        try:
            manifest = json.loads(manifest_bytes.decode("utf-8-sig"))
        except Exception as e:
            return False, {"error": f"manifest.json 解析失败：{e}"}
        if not isinstance(manifest, dict):
            return False, {"error": "manifest.json 根节点必须为 JSON 对象"}

        pkg = str(manifest.get("package") or "").strip()
        if not PKG_NAME_RE.match(pkg):
            return False, {"error": f"manifest.json 中 package 包名不合法：{pkg or '(空)'}"}
        name = str(manifest.get("name") or "").strip()
        if not name:
            return False, {"error": "manifest.json 缺少应用名称 (name)"}
        ver_name = str(manifest.get("versionName") or manifest.get("version") or "1.0.0").strip()
        try:
            ver_code = int(manifest.get("versionCode") or 1)
        except Exception:
            ver_code = 1
        if ver_code < 1:
            ver_code = 1
        try:
            min_plat = int(manifest.get("minPlatformVersion") or 1050)
        except Exception:
            min_plat = 1050

        features = []
        for f in (manifest.get("features") or []):
            if isinstance(f, dict) and f.get("name"):
                features.append(str(f["name"]).strip())
            elif isinstance(f, str) and f.strip():
                features.append(f.strip())
        permissions = _format_permissions(manifest.get("permissions"))

        # Extract icon bytes if present
        icon_rel = str(manifest.get("icon") or "").replace("\\", "/").lstrip("/")
        icon_bytes = None
        if icon_rel:
            for fm in files_meta:
                if fm["path"] == icon_rel:
                    try:
                        icon_bytes = zf.read(fm["origName"])
                    except Exception:
                        icon_bytes = None
                    break

        # Static JS/JSON scan + code excerpts for AI review
        scan_flags = []
        all_domains = set()
        js_total_bytes = 0
        code_samples = []
        file_hashes = {}
        js_texts = []

        for fm in files_meta:
            p = fm["path"]
            raw_f = zf.read(fm["origName"])
            file_hashes[p] = hashlib.sha256(raw_f).hexdigest()[:16]
            if p.lower().endswith((".js", ".json")) and fm["size"] <= 1024 * 1024:
                txt = raw_f.decode("utf-8", errors="replace")
                if p.lower().endswith(".js"):
                    js_total_bytes += len(raw_f)
                    js_texts.append((p, txt))
                    fl, doms = _static_scan_js(p, txt)
                    scan_flags.extend(fl)
                    all_domains.update(doms)
                    if len(code_samples) < 8 and (p == "app.js" or fl or "index.js" in p):
                        code_samples.append({
                            "file": p,
                            "size": fm["size"],
                            "head": txt[:900],
                            "tail": txt[-400:] if len(txt) > 1200 else "",
                        })

        compat_report = _analyze_rpk_compat_and_oom(files_meta, zf, manifest, features, js_texts, total_unpacked)

        high_cnt = sum(1 for f in scan_flags if f.get("severity") == "HIGH")
        med_cnt = sum(1 for f in scan_flags if f.get("severity") == "MEDIUM")
        risk_level = "HIGH" if high_cnt > 0 else ("MEDIUM" if med_cnt > 0 else "LOW")

        sha256_hex = hashlib.sha256(effective_bytes).hexdigest()
        return True, {
            "effectiveBytes": effective_bytes,
            "wrappedFrom": wrapped_name,
            "sha256": sha256_hex,
            "sizeBytes": len(effective_bytes),
            "unpackedBytes": total_unpacked,
            "fileCount": len(files_meta),
            "packageName": pkg,
            "name": name,
            "versionName": ver_name,
            "versionCode": ver_code,
            "minPlatformVersion": min_plat,
            "iconRel": icon_rel,
            "iconBytes": icon_bytes,
            "features": features,
            "permissions": permissions,
            "manifest": manifest,
            "files": [{"path": f["path"], "size": f["size"], "sha16": file_hashes.get(f["path"], "")} for f in files_meta],
            "fileHashes": file_hashes,
            "staticScan": {
                "riskLevel": risk_level,
                "highCount": high_cnt,
                "mediumCount": med_cnt,
                "flags": scan_flags[:40],
                "domains": sorted(all_domains)[:40],
                "jsBytes": js_total_bytes,
            },
            "compatReport": compat_report,
            "codeSamples": code_samples,
            "recommendChunkedWrite": len(effective_bytes) > WARN_CHUNKED_BYTES,
            "largePackageNotice": len(effective_bytes) > WARN_LARGE_BYTES,
        }


def save_icon_variants(storage_dir, app_id, icon_bytes, public_base):
    """Save 128x128 web icon + 86x86 watch icon locally and to S3 Object Storage only."""
    if not icon_bytes:
        return "", "", ""
    try:
        im = Image.open(io.BytesIO(icon_bytes))
        im = ImageOps.exif_transpose(im).convert("RGBA")
    except Exception:
        return "", "", ""

    out_dir = os.path.join(_rpk_store_dir(storage_dir), "icons")
    os.makedirs(out_dir, exist_ok=True)
    ts_tag = uuid.uuid4().hex[:8]
    web_fn = f"{app_id}_{ts_tag}_128.png"
    watch_fn = f"{app_id}_{ts_tag}_86.png"
    web_lp = os.path.join(out_dir, web_fn)
    watch_lp = os.path.join(out_dir, watch_fn)

    im_web = im.copy()
    im_web.thumbnail((128, 128), Image.Resampling.LANCZOS)
    im_web.save(web_lp, "PNG", optimize=True)

    im_watch = im.copy()
    im_watch.thumbnail((86, 86), Image.Resampling.LANCZOS)
    im_watch.save(watch_lp, "PNG", optimize=True)

    base = str(public_base or "").rstrip("/")
    web_local_url = f"{base}/rpk-media/icons/{web_fn}"
    watch_local_url = f"{base}/rpk-media/icons/{watch_fn}"

    if cos_sync.s3_enabled():
        # Upload durable cloud backup to S3 Object Storage, while serving canonical non-expiring
        # /rpk-media/ URLs (required for XTC Watch ACE Lite <image> TLS/URL compatibility).
        cos_sync.upload_file_bitiful_only(web_lp, f"rpk_media/icons/{web_fn}", "image/png")
        cos_sync.upload_file_bitiful_only(watch_lp, f"rpk_media/icons/{watch_fn}", "image/png")

    return web_local_url, watch_local_url, web_local_url


def process_preview_images(storage_dir, app_id, raw_images, public_base):
    """
    Process up to 10 custom preview images.
    raw_images: list of bytes or (filename, bytes).
    Generates Web HD (<=1440px), Watch OOM-safe (<=480px JPG), Thumb (<=160px JPG).
    Uploads to S3 Object Storage only + local storage.
    """
    if not raw_images:
        return True, []
    if len(raw_images) > MAX_PREVIEW_IMAGES:
        return False, f"自定义预览图最多允许上传 {MAX_PREVIEW_IMAGES} 张"

    out_dir = os.path.join(_rpk_store_dir(storage_dir), "previews", app_id)
    os.makedirs(out_dir, exist_ok=True)
    base = str(public_base or "").rstrip("/")
    results = []
    upload_jobs = []

    for idx, entry in enumerate(raw_images):
        raw_b = entry[1] if isinstance(entry, (tuple, list)) else entry
        if not raw_b:
            continue
        if len(raw_b) > MAX_PREVIEW_IMAGE_BYTES:
            return False, f"第 {idx + 1} 张预览图超过 8MB 限制"
        try:
            im = Image.open(io.BytesIO(raw_b))
            im = ImageOps.exif_transpose(im)
            if im.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", im.size, (255, 255, 255))
                if im.mode == "P":
                    im = im.convert("RGBA")
                bg.paste(im, mask=im.split()[-1] if im.mode in ("RGBA", "LA") else None)
                im = bg
            elif im.mode != "RGB":
                im = im.convert("RGB")
        except Exception:
            return False, f"第 {idx + 1} 张预览图不是有效图片格式"

        img_id = f"img_{idx + 1}_{uuid.uuid4().hex[:6]}"
        web_fn = f"{img_id}_web.jpg"
        watch_fn = f"{img_id}_watch.jpg"
        thumb_fn = f"{img_id}_thumb.jpg"

        im_web = im.copy()
        im_web.thumbnail((1440, 1440), Image.Resampling.LANCZOS)
        w_web, h_web = im_web.size
        web_lp = os.path.join(out_dir, web_fn)
        im_web.save(web_lp, "JPEG", quality=88, optimize=True)

        # Strict baseline Annex-K JPEG (optimize=False, subsampling=2, MCU-16 aligned <=240x240)
        # so XTC W317 hardware JPEG decoder & SaveToAlbumImpl never produce top-left squish or black screen!
        im_watch = im.copy()
        im_watch.thumbnail((240, 240), Image.Resampling.LANCZOS)
        mw = max(16, (im_watch.size[0] // 16) * 16)
        mh = max(16, (im_watch.size[1] // 16) * 16)
        if (mw, mh) != im_watch.size:
            im_watch = ImageOps.fit(im_watch, (mw, mh), method=Image.Resampling.LANCZOS)
        w_watch, h_watch = im_watch.size
        watch_lp = os.path.join(out_dir, watch_fn)
        im_watch.save(watch_lp, "JPEG", quality=82, optimize=False, progressive=False, subsampling=2)

        im_thumb = im.copy()
        im_thumb.thumbnail((160, 160), Image.Resampling.LANCZOS)
        thumb_lp = os.path.join(out_dir, thumb_fn)
        im_thumb.save(thumb_lp, "JPEG", quality=78, optimize=True, progressive=False)

        web_url = f"{base}/rpk-media/previews/{app_id}/{web_fn}"
        watch_url = f"{base}/rpk-media/previews/{app_id}/{watch_fn}"
        thumb_url = f"{base}/rpk-media/previews/{app_id}/{thumb_fn}"

        if cos_sync.s3_enabled():
            upload_jobs.extend([
                (web_lp, f"rpk_media/previews/{app_id}/{web_fn}"),
                (watch_lp, f"rpk_media/previews/{app_id}/{watch_fn}"),
                (thumb_lp, f"rpk_media/previews/{app_id}/{thumb_fn}"),
            ])

        results.append({
            "id": img_id,
            "webUrl": web_url,
            "watchUrl": watch_url,
            "thumbUrl": thumb_url,
            "w": w_web,
            "h": h_web,
            "watchW": w_watch,
            "watchH": h_watch,
        })

    if upload_jobs:
        from concurrent.futures import ThreadPoolExecutor as _TPE
        with _TPE(max_workers=min(6, len(upload_jobs))) as pool:
            futs = [pool.submit(cos_sync.upload_file_bitiful_only, lp, key, "image/jpeg") for lp, key in upload_jobs]
            for f in futs:
                try:
                    f.result()
                except Exception:
                    pass

    return True, results


def store_rpk_binary(storage_dir, app_id, ver_code, effective_bytes, public_base):
    """Persist RPK binary locally + Tencent COS (default download route)."""
    out_dir = os.path.join(_rpk_store_dir(storage_dir), "pkgs")
    os.makedirs(out_dir, exist_ok=True)
    fn = f"{app_id}_v{int(ver_code)}_{uuid.uuid4().hex[:6]}.rpk"
    lp = os.path.join(out_dir, fn)
    with open(lp, "wb") as fp:
        fp.write(effective_bytes)

    base = str(public_base or "").rstrip("/")
    local_url = f"{base}/rpk-media/pkgs/{fn}"
    primary_url = local_url
    fallback_url = local_url
    if cos_sync.cos_enabled():
        ok, cos_url = cos_sync.upload_file_to_cos(lp, f"rpk_apps/{fn}", "application/octet-stream")
        if ok and cos_url:
            primary_url = cos_url
            fallback_url = local_url
    return {
        "localFile": fn,
        "localPath": lp,
        "rpkUrl": primary_url,
        "rpkFallbackUrl": fallback_url or local_url,
    }


def ensure_unpacked_rpk(storage_dir, app_id, ver_code, local_rpk_path):
    """
    Ensure Method 4 (Cloud Pre-Unpacked Chunked Direct Write) unpacked directory exists.
    Updates .last_access timestamp and triggers lazy 24h TTL cleanup.
    """
    cleanup_expired_unpacked(storage_dir)
    if not local_rpk_path or not os.path.isfile(local_rpk_path):
        return False, "服务端未找到该 RPK 本地包文件"

    safe_key = re.sub(r"[^A-Za-z0-9._-]", "_", f"{app_id}_v{int(ver_code)}")
    target_dir = os.path.join(_rpk_unpacked_root(storage_dir), safe_key)
    meta_path = os.path.join(target_dir, ".tovi_files_manifest.json")
    touch_path = os.path.join(target_dir, ".last_access")

    with _RPK_LOCK:
        if os.path.isfile(meta_path):
            try:
                with open(touch_path, "w", encoding="utf-8") as fp:
                    fp.write(str(int(time.time())))
                with open(meta_path, "r", encoding="utf-8") as fp:
                    return True, json.load(fp)
            except Exception:
                pass

        if os.path.isdir(target_dir):
            shutil.rmtree(target_dir, ignore_errors=True)
        os.makedirs(target_dir, exist_ok=True)

        files_out = []
        manifest_obj = {}
        try:
            with zipfile.ZipFile(local_rpk_path, "r") as zf:
                total_sz = 0
                for info in zf.infolist():
                    if info.is_dir():
                        continue
                    norm = _normalize_zip_member(info.filename)
                    if not norm:
                        continue
                    raw_b = zf.read(info.filename)
                    total_sz += len(raw_b)
                    if total_sz > MAX_UNPACKED_TOTAL_BYTES:
                        raise ValueError("unpacked size exceeded safety limit")
                    dest = os.path.join(target_dir, *norm.split("/"))
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    with open(dest, "wb") as fp:
                        fp.write(raw_b)
                    files_out.append({"path": norm, "size": len(raw_b)})
                    if norm == "manifest.json":
                        try:
                            manifest_obj = json.loads(raw_b.decode("utf-8-sig"))
                        except Exception:
                            manifest_obj = {}
        except Exception as e:
            shutil.rmtree(target_dir, ignore_errors=True)
            return False, f"云端预解压失败：{e}"

        payload = {
            "appId": app_id,
            "versionCode": int(ver_code),
            "fileCount": len(files_out),
            "manifest": manifest_obj,
            "files": files_out,
            "unpackedAt": int(time.time()),
        }
        with open(meta_path, "w", encoding="utf-8") as fp:
            json.dump(payload, fp, ensure_ascii=False)
        with open(touch_path, "w", encoding="utf-8") as fp:
            fp.write(str(int(time.time())))
        return True, payload


def resolve_unpacked_file_path(storage_dir, app_id, ver_code, rel_path):
    norm = _normalize_zip_member(rel_path)
    if not norm:
        return None
    safe_key = re.sub(r"[^A-Za-z0-9._-]", "_", f"{app_id}_v{int(ver_code)}")
    base_dir = os.path.realpath(os.path.join(_rpk_unpacked_root(storage_dir), safe_key))
    full_path = os.path.realpath(os.path.join(base_dir, *norm.split("/")))
    if not full_path.startswith(base_dir + os.sep):
        return None
    if not os.path.isfile(full_path):
        return None
    return full_path


def cleanup_expired_unpacked(storage_dir, ttl_sec=UNPACKED_TTL_SEC):
    root = _rpk_unpacked_root(storage_dir)
    now = time.time()
    try:
        for name in os.listdir(root):
            dp = os.path.join(root, name)
            if not os.path.isdir(dp):
                continue
            touch = os.path.join(dp, ".last_access")
            mtime = os.path.getmtime(touch) if os.path.isfile(touch) else os.path.getmtime(dp)
            if (now - mtime) > ttl_sec:
                shutil.rmtree(dp, ignore_errors=True)
    except Exception:
        pass


def compute_rpk_version_diff(prev_versions_meta, new_inspect):
    """
    Compute structured diff between the latest historical version (plus up to 3 versions context)
    and a newly submitted RPK update for AI multi-version review.
    """
    latest = prev_versions_meta[0] if prev_versions_meta else {}
    old_hashes = dict(latest.get("fileHashes") or {})
    new_hashes = dict(new_inspect.get("fileHashes") or {})

    added = sorted([p for p in new_hashes if p not in old_hashes])
    removed = sorted([p for p in old_hashes if p not in new_hashes])
    modified = sorted([p for p in new_hashes if p in old_hashes and new_hashes[p] != old_hashes[p]])

    old_perms = set(latest.get("permissions") or [])
    new_perms = set(new_inspect.get("permissions") or [])
    added_perms = sorted(new_perms - old_perms)

    old_feats = set(latest.get("features") or [])
    new_feats = set(new_inspect.get("features") or [])
    added_feats = sorted(new_feats - old_feats)

    old_doms = set((latest.get("staticScan") or {}).get("domains") or [])
    new_doms = set((new_inspect.get("staticScan") or {}).get("domains") or [])
    added_doms = sorted(new_doms - old_doms)

    old_sz = int(latest.get("sizeBytes") or 0)
    new_sz = int(new_inspect.get("sizeBytes") or 0)
    size_delta = new_sz - old_sz

    history_brief = [
        {
            "versionName": v.get("versionName"),
            "versionCode": v.get("versionCode"),
            "sizeBytes": v.get("sizeBytes"),
            "riskLevel": (v.get("staticScan") or {}).get("riskLevel", "LOW"),
            "updatedAtText": v.get("updatedAtText") or "",
        }
        for v in (prev_versions_meta or [])[:MAX_HISTORY_VERSIONS]
    ]

    return {
        "historyCount": len(history_brief),
        "historyVersions": history_brief,
        "addedFiles": added[:40],
        "removedFiles": removed[:40],
        "modifiedFiles": modified[:40],
        "addedFilesCount": len(added),
        "removedFilesCount": len(removed),
        "modifiedFilesCount": len(modified),
        "addedPermissions": added_perms,
        "addedFeatures": added_feats,
        "addedDomains": added_doms,
        "sizeDeltaBytes": size_delta,
        "newStaticScan": new_inspect.get("staticScan") or {},
        "codeSamples": (new_inspect.get("codeSamples") or [])[:6],
    }


def append_ai_trace(storage_dir, trace_entry):
    with _RPK_LOCK:
        st = load_rpk_state(storage_dir)
        traces = list(st.get("aiTraces") or [])
        entry = dict(trace_entry or {})
        entry.setdefault("traceId", "ait_" + uuid.uuid4().hex[:10])
        entry.setdefault("ts", int(time.time()))
        entry.setdefault("tsText", _fmt_cn_ts(entry["ts"]))
        traces.insert(0, entry)
        st["aiTraces"] = traces[:MAX_AI_TRACES]
        save_rpk_state(storage_dir, st)
        return entry


def find_app_by_package(storage_dir, package_name, include_takedown=False):
    pkg = str(package_name or "").strip()
    if not pkg:
        return None
    st = load_rpk_state(storage_dir)
    for app in (st.get("apps") or {}).values():
        if str(app.get("packageName") or "").strip() == pkg:
            if include_takedown or app.get("status", "published") == "published":
                return app
    return None


def find_pending_by_package(storage_dir, package_name):
    pkg = str(package_name or "").strip()
    if not pkg:
        return None
    st = load_rpk_state(storage_dir)
    for app in (st.get("pending") or {}).values():
        if str(app.get("packageName") or "").strip() == pkg:
            return app
    return None
