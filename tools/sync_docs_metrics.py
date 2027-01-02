#!/usr/bin/env python3
"""
Zero-dependency single-source-of-truth documentation sync & CI drift gate for Tovi Play.

Sources of truth:
  1. watch-app/manifest.json       -> canonical watch client versionName / versionCode
  2. docs/BUILD_PROVENANCE.md      -> canonical total build count, milestone count & latest release SHA-256
  3. docs/metrics_snapshot.json    -> structured zero-PII ecosystem snapshot (refreshed via --fetch-live
                                      from https://play.tovistudio.top/api/v1/public-stats)

Usage:
  python tools/sync_docs_metrics.py --check               # Offline CI drift gate (fails on any mismatch)
  python tools/sync_docs_metrics.py --write               # Re-render managed blocks from local snapshot
  python tools/sync_docs_metrics.py --write --fetch-live  # Fetch live /api/v1/public-stats & update all docs
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "watch-app" / "manifest.json"
PROVENANCE_PATH = ROOT / "docs" / "BUILD_PROVENANCE.md"
CHANGELOG_PATH = ROOT / "CHANGELOG.md"
SNAPSHOT_PATH = ROOT / "docs" / "metrics_snapshot.json"
README_EN_PATH = ROOT / "README.md"
README_CN_PATH = ROOT / "README_CN.md"
COMPAT_PATH = ROOT / "docs" / "DEVICE_COMPATIBILITY.md"

DEFAULT_STATS_URL = os.environ.get(
    "TOVI_PUBLIC_STATS_URL", "https://play.tovistudio.top/api/v1/public-stats"
)
CN_TZ = dt.timezone(dt.timedelta(hours=8))


def _read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def _write_text(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8", newline="\n")


def parse_manifest() -> dict:
    data = json.loads(_read_text(MANIFEST_PATH))
    return {
        "versionName": str(data.get("versionName") or "").strip(),
        "versionCode": int(data.get("versionCode") or 0),
    }


def parse_provenance() -> dict:
    txt = _read_text(PROVENANCE_PATH)
    m_total = re.search(r"\((\d+)\s+Total\s+Builds:", txt)
    if not m_total:
        raise ValueError("Could not parse Total Builds count in docs/BUILD_PROVENANCE.md")
    total_builds = int(m_total.group(1))
    rows = re.findall(
        r"^\|\s*\[`v([0-9]+\.[0-9]+\.[0-9]+)`\]\([^)]+\)\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`[^|]*\|\s*`([0-9a-f]{64})`\s*\|",
        txt,
        flags=re.MULTILINE,
    )
    if not rows:
        raise ValueError("Could not parse milestone rows in docs/BUILD_PROVENANCE.md")
    first_ver = rows[0][0]
    latest_ver, latest_ts, latest_size, latest_sha = rows[-1]
    return {
        "totalBuilds": total_builds,
        "milestoneCount": len(rows),
        "firstVersion": first_ver,
        "latestVersion": latest_ver,
        "latestTimestamp": latest_ts,
        "latestSize": latest_size,
        "latestSha256": latest_sha,
    }


def parse_changelog_latest() -> str:
    txt = _read_text(CHANGELOG_PATH)
    m = re.search(r"^##\s+\[?v?([0-9]+\.[0-9]+\.[0-9]+)\]?", txt, flags=re.MULTILINE)
    if not m:
        raise ValueError("Could not parse latest version heading in CHANGELOG.md")
    return m.group(1)


def fetch_live_snapshot(url: str, existing: dict) -> dict:
    req = urllib.request.Request(
        url, headers={"User-Agent": "ToviDocsSync/1.0 (+https://github.com/Yonyuan123/Tovi-Play)"}
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    if not raw.get("ok") or not isinstance(raw.get("ecosystem"), dict):
        raise ValueError("Unexpected response from public-stats endpoint")

    eco = raw["ecosystem"]
    cb = raw.get("categoryBreakdown") or {}
    latest = raw.get("latestWatchClient") or {}
    updated_ts = int(raw.get("updatedAt") or 0)
    snap_date = (
        dt.datetime.fromtimestamp(updated_ts, tz=CN_TZ).strftime("%Y-%m-%d")
        if updated_ts > 0
        else dt.datetime.now(CN_TZ).strftime("%Y-%m-%d")
    )
    baseline = existing.get("fieldDiagBaseline") or {
        "snapshotDate": "2026-12-31",
        "diagDevices": 65,
        "diagEvents": 1343,
        "compatVotes": 267,
        "hardwareModels": "10+",
    }
    return {
        "sourceUrl": url,
        "snapshotDate": snap_date,
        "updatedAt": updated_ts,
        "ecosystem": {
            "registeredWatches": int(eco.get("registeredWatches") or 0),
            "internalTestWatches": int(eco.get("internalTestWatches") or 3),
            "publishedRpkApps": int(eco.get("publishedRpkApps") or 0),
            "publishedThemes": int(eco.get("publishedThemes") or 0),
            "publishedDiyWorks": int(eco.get("publishedDiyWorks") or 0),
            "totalPublishedWorks": int(eco.get("totalPublishedWorks") or 0),
            "totalDownloads": int(eco.get("totalDownloads") or 0),
            "totalLikes": int(eco.get("totalLikes") or 0),
            "totalComments": int(eco.get("totalComments") or 0),
        },
        "categoryBreakdown": {
            "font": int(cb.get("font") or 0),
            "diy": int(cb.get("diy") or 0),
            "otherThemes": max(
                0,
                int(eco.get("publishedThemes") or 0) - int(cb.get("font") or 0),
            ),
        },
        "latestWatchClient": {
            "versionName": str(latest.get("versionName") or ""),
            "versionCode": int(latest.get("versionCode") or 0),
            "sizeBytes": int(latest.get("sizeBytes") or 0),
            "sha256": str(latest.get("sha256") or ""),
        },
        "fieldDiagBaseline": baseline,
    }


def _fmt_int(n: int) -> str:
    return f"{int(n):,}"


def render_blocks(manifest: dict, prov: dict, snap: dict) -> dict[str, dict[str, str]]:
    eco = snap["ecosystem"]
    cb = snap.get("categoryBreakdown") or {}
    base = snap.get("fieldDiagBaseline") or {}
    snap_date = snap["snapshotDate"]
    ver = manifest["versionName"]
    total_builds = prov["totalBuilds"]
    milestones = prov["milestoneCount"]
    first_ver = prov["firstVersion"]
    latest_sha = prov["latestSha256"]

    reg = eco["registeredWatches"]
    qa = eco["internalTestWatches"]
    rpk = eco["publishedRpkApps"]
    themes = eco["publishedThemes"]
    diy = eco["publishedDiyWorks"]
    works = eco["totalPublishedWorks"]
    dls = eco["totalDownloads"]
    cmts = eco["totalComments"]
    fonts = cb.get("font", 84)
    other_themes = cb.get("otherThemes", max(0, themes - fonts))

    diag_dev = base.get("diagDevices", 65)
    diag_ev = base.get("diagEvents", 1343)
    votes = base.get("compatVotes", 267)
    models = base.get("hardwareModels", "10+")
    base_date = base.get("snapshotDate", "2026-12-31")

    en_quick = "\n".join([
        f"- **Live Ecosystem Snapshot (`{snap_date}`, auto-synced from [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats))**: **{reg} registered watch devices** *(includes {qa} internal maintainer QA devices)* · **{_fmt_int(works)} published works** *({rpk} RPK apps, {themes} themes/fonts, {diy} DIY watch faces)* · **{_fmt_int(dls)}+ downloads** · **{_fmt_int(cmts)} comments** · **{diag_dev} physical watches ({_fmt_int(diag_ev)} diagnostic events)** across **{models} RTOS models**",
        f"- **Real-Device Test Matrix ({models} Models / {votes} Field Reports)**: [docs/DEVICE_COMPATIBILITY.md](docs/DEVICE_COMPATIBILITY.md)",
        f"- **Historical Build Provenance ({total_builds} Builds / SHA-256 & Timestamps)**: [docs/BUILD_PROVENANCE.md](docs/BUILD_PROVENANCE.md)",
        f"- **Browse Live Community Works**: [RPK Apps](https://play.tovistudio.top/#/apps) · [Themes & Fonts](https://play.tovistudio.top/#/themes) · [Top Charts & Reviews](https://play.tovistudio.top/#/ranks)",
        f"- **Live Zero-PII Telemetry JSON**: [`GET /api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) *(real-time aggregate counts + anonymized watch model share; zero personal records)*",
        f"- **Download Watch Client (`.rpk`)**: [GitHub Releases](https://github.com/Yonyuan123/Tovi-Play/releases) *({milestones} milestone releases `v{first_ver}`–`v{ver}`, SHA-256 matching `play.tovistudio.top/rpk/latest.rpk`)*",
    ])

    en_table = "\n".join([
        "| Verification Dimension | How to Verify Live | Privacy & Authenticity Guarantee |",
        "| :--- | :--- | :--- |",
        f"| **Live Community Catalog** | Open [RPK Apps](https://play.tovistudio.top/#/apps) / [Themes](https://play.tovistudio.top/#/themes) or query [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) | **{_fmt_int(works)} published works** ({rpk} third-party RPK apps, {fonts} compiled watch fonts, {diy} DIY watch faces, {other_themes} themes/dials/icons/frames), **{_fmt_int(dls)}+ downloads**, real multi-version changelogs & **{_fmt_int(cmts)} community comments** |",
        f"| **Real-Device Field Testing** | Read [docs/DEVICE_COMPATIBILITY.md](docs/DEVICE_COMPATIBILITY.md) & query [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) | Aggregated from **{diag_dev} physical watches ({_fmt_int(diag_ev)} telemetry events)** and **{votes} compatibility votes** across {models} RTOS hardware models (`ND02`, `ND06A`, `I31`, `I23`, `W317`, etc.; **metric note**: {reg} total registered watch devices as of `{snap_date}`, of which **{qa} are internal maintainer QA devices**) — **zero PII** |",
        f"| **Binary Checksum Cross-Check** | Compare `sha256` of [`play.tovistudio.top/rpk/latest.rpk`](https://play.tovistudio.top/rpk/latest.rpk) against [GitHub Release v{ver}](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v{ver}) | Both serve the exact release binary (`{latest_sha}`) |",
        "| **Open CI & Doc-Sync Verification** | Inspect [GitHub Actions CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml) | Every push & PR runs Python smoke tests, RPK static OOM/firmware analyzer unit tests, `perfGuard` queue unit tests, JS syntax checks, 37-page watch RPK builds & cross-doc version/metric drift checks |",
    ])

    en_why = (
        f"Low-RAM RTOS smartwatches (`240×240` to `240×360` screens) run legacy ES5 QuickApp engines with strict memory ceilings and firmware-specific packaging rules. "
        f"Tovi Play provides an end-to-end open ecosystem currently serving **{reg} registered watch devices** *(including {qa} internal maintainer QA devices; live via [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats))* and independent watch developers:"
    )

    cn_quick = "\n".join([
        f"- **实时生态快照（`{snap_date}`，由 GitHub Actions 自动同步自 [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats)）**：**{reg} 台注册手表**（含 {qa} 台维护者内部 QA 测试机） · **{_fmt_int(works)} 个已发布作品**（{rpk} 款 RPK 应用 / {themes} 个主题与字体 / {diy} 个 DIY 表盘） · **{_fmt_int(dls)}+ 次累计下载** · **{_fmt_int(cmts)} 条社区评论** · **{diag_dev} 台真机上报 {_fmt_int(diag_ev)} 条诊断记录覆盖 {models} 硬件机型**",
        f"- **真机实测与兼容报告（{models} 机型 / {votes} 条实测）**：[docs/DEVICE_COMPATIBILITY.md](docs/DEVICE_COMPATIBILITY.md)",
        f"- **历史构建溯源与 SHA-256 清单（{total_builds} 次迭代 / 立项首个文件与 `v{first_ver}`–`v{ver}` 归档）**：[docs/BUILD_PROVENANCE.md](docs/BUILD_PROVENANCE.md)",
        "- **核心源码直达（零依赖 CLI 与静态安全分析）**：[`tools/build_rpk.cjs`](tools/build_rpk.cjs) · [`tools/check_rpk.cjs`](tools/check_rpk.cjs) · [`tools/test_perf_guard.cjs`](tools/test_perf_guard.cjs) · [`tools/sync_docs_metrics.py`](tools/sync_docs_metrics.py) · [`server/rpk_engine.py`](server/rpk_engine.py) · [`server/validator.py`](server/validator.py) · [`server/sfon_compiler.py`](server/sfon_compiler.py)",
        "- **直接浏览真实线上社区作品**：[RPK 应用频道](https://play.tovistudio.top/#/apps) · [主题与字体频道](https://play.tovistudio.top/#/themes) · [实时热度榜](https://play.tovistudio.top/#/ranks)",
        f"- **直接下载手表端安装包（`.rpk`）**：前往 **[GitHub Releases 下载页](https://github.com/Yonyuan123/Tovi-Play/releases)** 获取最新 `v{ver}` 及全部 {milestones} 个里程碑版本安装包，其 `SHA-256` 与官网 `/rpk/latest.rpk` 完全一致。",
    ])

    cn_history = (
        f"> **开源历史说明**：本项目于 **2026 年 12 月 10 日**正式立项（`v{first_ver}`），闭源迭代至 `v5.7.8`（`v{first_ver}`～`v{ver}` 共 {milestones} 个里程碑安装包、累计 {total_builds} 次构建溯源均已归档至 Releases 与 [BUILD_PROVENANCE.md](docs/BUILD_PROVENANCE.md)），于 **2026 年 12 月 31 日**（`v5.7.9`）正式以 **GNU AGPL-3.0** 协议公开开源；后续所有功能开发、缺陷修复与路线图推进均在 GitHub 持续通过独立 PR 与 CI 自动验证。"
    )

    compat_overview = "\n".join([
        f"- **Live Registered Physical Watches / 当前线上注册实体手表（`{snap_date}` 自动同步自 [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats)）**：`{reg}`（incl. **{qa} internal maintainer test accounts** used for multi-model QA; across {models} RTOS hardware models / 其中包含 **{qa} 个官方维护者真机测试账号**，覆盖 {models} 款 RTOS 硬件机型）",
        f"- **Diagnostic-Reporting Watches Baseline / 真机诊断日志抽样基线（`{base_date}` 深度统计快照）**：`{diag_dev}` devices · `{_fmt_int(diag_ev)}` real-device diagnostic events（`boot_diag`: 907, `app_update_install`: 140, `dl_start`: 91, `dl_ok`: 72, `set_res`: 65, `alb_save_ok`: 11/11 = 100%）",
        f"- **Community Compatibility Reports / 社区真机兼容实测投票**：`{votes}` structured per-model reports",
    ])

    return {
        "README.md": {
            "QUICK_METRICS": en_quick,
            "VERIFY_TABLE": en_table,
            "WHY_SUMMARY": en_why,
        },
        "README_CN.md": {
            "QUICK_METRICS_CN": cn_quick,
            "HISTORY_NOTE_CN": cn_history,
        },
        "docs/DEVICE_COMPATIBILITY.md": {
            "COMPAT_OVERVIEW": compat_overview,
        },
    }


def replace_block(text: str, name: str, body: str) -> str:
    start = f"<!-- AUTO:{name}:START -->"
    end = f"<!-- AUTO:{name}:END -->"
    pattern = re.compile(
        re.escape(start) + r".*?" + re.escape(end),
        flags=re.DOTALL,
    )
    if not pattern.search(text):
        raise ValueError(f"Missing auto-sync markers for {name}")
    replacement = f"{start}\n{body}\n{end}"
    return pattern.sub(lambda _: replacement, text, count=1)


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync & verify Tovi Play docs against live/canonical metrics.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="Verify all docs are consistent (CI gate, offline-safe).")
    mode.add_argument("--write", action="store_true", help="Update managed doc blocks in place.")
    parser.add_argument("--fetch-live", action="store_true", help="Fetch latest metrics from /api/v1/public-stats.")
    parser.add_argument("--stats-url", default=DEFAULT_STATS_URL, help="Override public-stats JSON URL.")
    args = parser.parse_args()

    manifest = parse_manifest()
    prov = parse_provenance()
    changelog_ver = parse_changelog_latest()

    errors: list[str] = []
    if manifest["versionName"] != prov["latestVersion"]:
        errors.append(
            f"Version drift: watch-app/manifest.json={manifest['versionName']} vs docs/BUILD_PROVENANCE.md={prov['latestVersion']}"
        )
    if manifest["versionName"] != changelog_ver:
        errors.append(
            f"Version drift: watch-app/manifest.json={manifest['versionName']} vs CHANGELOG.md={changelog_ver}"
        )

    existing_snap = json.loads(_read_text(SNAPSHOT_PATH)) if SNAPSHOT_PATH.is_file() else {}
    snap = existing_snap
    if args.fetch_live:
        snap = fetch_live_snapshot(args.stats_url, existing_snap)
        if args.write:
            _write_text(SNAPSHOT_PATH, json.dumps(snap, ensure_ascii=False, indent=2) + "\n")
    elif not snap:
        errors.append("Missing docs/metrics_snapshot.json")

    if errors:
        for e in errors:
            print("ERROR:", e, file=sys.stderr)
        return 1

    blocks_by_file = render_blocks(manifest, prov, snap)
    changed_files: list[str] = []
    for rel_path, block_map in blocks_by_file.items():
        fp = ROOT / rel_path
        orig = _read_text(fp)
        updated = orig
        for bname, bbody in block_map.items():
            updated = replace_block(updated, bname, bbody)
        if updated != orig:
            changed_files.append(rel_path)
            if args.write:
                _write_text(fp, updated)

    if args.check:
        if changed_files:
            print("DOCS_DRIFT_DETECTED:", ", ".join(changed_files), file=sys.stderr)
            print("Run: python tools/sync_docs_metrics.py --write", file=sys.stderr)
            return 1
        print(
            f"DOCS_SYNC_CHECK_OK: v{manifest['versionName']} | {prov['totalBuilds']} builds | "
            f"{prov['milestoneCount']} milestones | {snap['ecosystem']['registeredWatches']} watches | "
            f"{snap['ecosystem']['totalPublishedWorks']} works | {snap['ecosystem']['totalDownloads']}+ downloads"
        )
        return 0

    print(
        f"DOCS_SYNC_WRITTEN: updated={changed_files or ['none']} "
        f"(v{manifest['versionName']}, {prov['totalBuilds']} builds, {snap['ecosystem']['registeredWatches']} watches)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
