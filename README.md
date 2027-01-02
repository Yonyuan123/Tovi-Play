# Tovi Play

**English** | [简体中文](README_CN.md)

> **Open-Source RTOS Smartwatch App & Theme Store**
> A full-stack independent QuickApp (`.rpk`) and watch theme ecosystem built for constrained RTOS smartwatches — featuring a pure-ES5 zero-runtime-dependency 37-page watch client, a framework-free Web V2 storefront with automatic multi-language localization, an async Python `aiohttp` backend with watch dial & font compilers, and a deterministic RPK build/verification toolchain.

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![GitHub Release](https://img.shields.io/github/v/release/Yonyuan123/Tovi-Play?label=Release)](https://github.com/Yonyuan123/Tovi-Play/releases/latest)
[![CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml/badge.svg)](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml)
[![Live Storefront](https://img.shields.io/badge/Live_Site-play.tovistudio.top-10b981.svg)](https://play.tovistudio.top/v2?lang=en)

[![Registered Watches](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fwatches)](https://play.tovistudio.top/api/v1/public-stats)
[![RPK QuickApps](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fapps)](https://play.tovistudio.top/v2?lang=en#/apps)
[![Themes & DIY](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fthemes)](https://play.tovistudio.top/v2?lang=en#/themes)
[![Total Downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fdownloads)](https://play.tovistudio.top/v2?lang=en#/ranks)

---

### Quick Links & Independent Verification
- **Live Storefront (Default V2 · 12 Languages)**: [https://play.tovistudio.top](https://play.tovistudio.top) *(auto-adapts to browser system language across 12 locales: EN / ZH-CN / ZH-HK / ZH-TW / JA / KO / DE / FR / ES / RU / PT / VI; classic V1 rollback available in Settings)*
<!-- AUTO:QUICK_METRICS:START -->
- **Live Ecosystem Snapshot (`2027-01-02`, auto-synced from [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats))**: **108 registered watch devices** *(includes 3 internal maintainer QA devices)* · **342 published works** *(70 RPK apps, 155 themes/fonts, 117 DIY watch faces)* · **1,603+ downloads** · **281 comments** · **65 physical watches (1,343 diagnostic events)** across **10+ RTOS models**
- **Real-Device Test Matrix (10+ Models / 267 Field Reports)**: [docs/DEVICE_COMPATIBILITY.md](docs/DEVICE_COMPATIBILITY.md)
- **Historical Build Provenance (95 Builds / SHA-256 & Timestamps)**: [docs/BUILD_PROVENANCE.md](docs/BUILD_PROVENANCE.md)
- **Browse Live Community Works**: [RPK Apps](https://play.tovistudio.top/#/apps) · [Themes & Fonts](https://play.tovistudio.top/#/themes) · [Top Charts & Reviews](https://play.tovistudio.top/#/ranks)
- **Live Zero-PII Telemetry JSON**: [`GET /api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) *(real-time aggregate counts + anonymized watch model share; zero personal records)*
- **Download Watch Client (`.rpk`)**: [GitHub Releases](https://github.com/Yonyuan123/Tovi-Play/releases) *(25 milestone releases `v1.0.0`–`v5.8.7`, SHA-256 matching `play.tovistudio.top/rpk/latest.rpk`)*
<!-- AUTO:QUICK_METRICS:END -->
- **Roadmap & Issues**: [GitHub Issues](https://github.com/Yonyuan123/Tovi-Play/issues)

---

## Live Ecosystem & Verifiable Proof (Privacy-Preserving)

Rather than claiming static user counts without evidence—or exposing any personal user data—every public metric of Tovi Play can be independently inspected in real time:

<!-- AUTO:VERIFY_TABLE:START -->
| Verification Dimension | How to Verify Live | Privacy & Authenticity Guarantee |
| :--- | :--- | :--- |
| **Live Community Catalog** | Open [RPK Apps](https://play.tovistudio.top/#/apps) / [Themes](https://play.tovistudio.top/#/themes) or query [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) | **342 published works** (70 third-party RPK apps, 84 compiled watch fonts, 117 DIY watch faces, 71 themes/dials/icons/frames), **1,603+ downloads**, real multi-version changelogs & **281 community comments** |
| **Real-Device Field Testing** | Read [docs/DEVICE_COMPATIBILITY.md](docs/DEVICE_COMPATIBILITY.md) & query [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) | Aggregated from **65 physical watches (1,343 telemetry events)** and **267 compatibility votes** across 10+ RTOS hardware models (`ND02`, `ND06A`, `I31`, `I23`, `W317`, etc.; **metric note**: 108 total registered watch devices as of `2027-01-02`, of which **3 are internal maintainer QA devices**) — **zero PII** |
| **Binary Checksum Cross-Check** | Compare `sha256` of [`play.tovistudio.top/rpk/latest.rpk`](https://play.tovistudio.top/rpk/latest.rpk) against [GitHub Release v5.8.7](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.7) | Both serve the exact release binary (`9eea0f698a9bad743af7f6afae562498aad37d44a9d1cf5ab180be998950355c`) |
| **Open CI & Doc-Sync Verification** | Inspect [GitHub Actions CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml) | Every push & PR runs Python smoke tests, RPK static OOM/firmware analyzer unit tests, `perfGuard` queue unit tests, JS syntax checks, 37-page watch RPK builds & cross-doc version/metric drift checks |
<!-- AUTO:VERIFY_TABLE:END -->

> **Development History Note**: Started on **December 10, 2026** (`v1.0.0`), Tovi Play was developed privately through `v5.7.8` (all 20 milestone release binaries `v1.0.0`–`v5.8.2` are archived under [Releases](https://github.com/Yonyuan123/Tovi-Play/releases)) and formally open-sourced under **GNU AGPL-3.0** at `v5.7.9` on **December 31, 2026**. Ongoing development, bug fixes, and roadmap milestones are published openly via incremental commits, Pull Requests, and CI.

---

## Why Tovi Play?

<!-- AUTO:WHY_SUMMARY:START -->
Low-RAM RTOS smartwatches (`240×240` to `240×360` screens) run legacy ES5 QuickApp engines with strict memory ceilings and firmware-specific packaging rules. Tovi Play provides an end-to-end open ecosystem currently serving **108 registered watch devices** *(including 3 internal maintainer QA devices; live via [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats))* and independent watch developers:
<!-- AUTO:WHY_SUMMARY:END -->

- **Watch Client (`watch-app/`)**
  - **Strict ES5, Zero Runtime Dependencies**: 37 pages supporting `240×240`, `240×285`, `240×320`, and `240×360` screens with OOM-safe dynamic pagination.
  - **Dual Store Channels**: RPK QuickApps (multi-version history, update detection, 4 install strategies including system installer, local extraction, and cloud chunked direct-write) + Themes (watch faces, subsetted global fonts, icon packs, wallpapers, avatar frames).
  - **Built-in File Workbench**: Paginated low-RAM directory browsing, multi-format preview, ZIP extraction, 40-char line-by-line text editing, and 30-minute ephemeral watch-to-web file drops.
  - **Community & Sync**: 100 native emoji sprites, comments/replies, device compatibility ratings, check-in calendar, and real-time watch popup approval for web login.

- **Web Storefront & Admin Panel (`server/web/`)**
  - **V2.0 Storefront ([`server/web/v2/`](server/web/v2/index.html))**: Zero-framework Vanilla JS + CSS Design Tokens, 100% self-authored controls, dedicated flagship login page (`#/login`), light/dark + multi-accent themes, 12-language dynamic localization with automatic browser-language detection, Events Center, Play Console creator workspace, and Legal/Compliance Center.
  - **Classic V1.0 (`server/web/index.html`)**: Backwards-compatible storefront for older mobile browsers + visual Watch Dial DIY Studio.
  - **Desensitized Admin Panel (`server/web/admin.html`)**: Content moderation, version control, creator verification badges, reports/appeals, announcements, and analytics.

- **Backend & RPK Build Toolchain (`server/`, `tools/`)**
  - **Async `aiohttp` Backend**: Built-in RPK/theme/font/dial validation & compilation (`sfon_compiler.py`, `dial_scaler.py`, `diy_engine.py`, `rpk_engine.py`), static OOM/firmware analyzer, S3-compatible object storage adapter, credits/check-in, and beta channels.
  - **RPK Build & Verification CLI (`tools/build_rpk.cjs`, `tools/check_rpk.cjs`)**: Enforces ES5 compliance, clean ZIP flags, generates a **SHA-256 integrity manifest** (`META-INF/CERT`, for file-integrity verification rather than PKI public-key signing), and executes a 37-page VM smoke check in seconds.

---

## Dependencies Overview (Runtime vs. Build-Time)

| Module | Runtime Dependencies | Optional / Build-Time Dependencies |
| :--- | :--- | :--- |
| **Watch Client (`watch-app/`)** | **None** (pure ES5 shipped to watch) | — |
| **Web V2 Storefront (`server/web/v2/`)** | **None** (Vanilla JS + CSS tokens) | — |
| **RPK Toolchain (`tools/`)** | **Node.js 18+** (built-in pure-Node ZIP packer, SHA-256 manifest builder & fallback ES5 minifier) | **`esbuild`** (optional for small apps; **recommended/required** to minify the full 37-page production `app.js` under the RTOS 200 KB single-file ceiling) |
| **Backend Server (`server/`)** | Python 3.10+, `aiohttp`, `Pillow`, `qrcode`, `fonttools` (`requirements.txt`) | Docker / S3-compatible storage / SMTP (optional) |

---

## Architecture & Core Source Entry Points

### Direct Code Links (Zero-Dependency CLI & Static Security Analysis)

| Component | Source File | What It Does |
| :--- | :--- | :--- |
| **Zero-Dep RPK Builder** | [`tools/build_rpk.cjs`](tools/build_rpk.cjs) | Pure-Node ES5 bundler, ASCII/GP-flag-0 ZIP packer & `META-INF/CERT` **SHA-256 integrity manifest** generator *(integrity verification for watch runtime, not PKI public-key signing)* |
| **RPK 13-Point & VM Verifier** | [`tools/check_rpk.cjs`](tools/check_rpk.cjs) | Verifies ZIP flags, manifest schema, `META-INF/CERT` SHA-256 digests & runs a 37-page VM smoke check |
| **Request Queue Unit Tests** | [`tools/test_perf_guard.cjs`](tools/test_perf_guard.cjs) | Automated tests for watch request queue priority protection, FIFO eviction & `onDrop` callbacks |
| **Reproducible Benchmark** | [`tools/bench_perf.py`](tools/bench_perf.py) | Zero-network benchmark runner for SFON font compilation & SQLite WAL i18n cache throughput |
| **Doc Metrics Sync & CI Gate** | [`tools/sync_docs_metrics.py`](tools/sync_docs_metrics.py) | Single-source-of-truth doc sync (from `manifest.json`, `BUILD_PROVENANCE.md` & live `/api/v1/public-stats`) + offline CI drift checker |
| **RPK Static OOM/Firmware Analyzer** | [`server/rpk_engine.py`](server/rpk_engine.py) | Parses `.rpk` packages, detects oversized image RAM/progressive JPEGs/ES6/timers/undeclared APIs & generates per-tier RTOS compatibility reports |
| **Archive Security & Format Validator** | [`server/validator.py`](server/validator.py) | Static ZIP/path-traversal/size/schema validator for uploaded watch dials, icons, fonts & themes |
| **Watch Font Compiler & Worker** | [`server/sfon_compiler.py`](server/sfon_compiler.py) · [`server/font_worker.py`](server/font_worker.py) | Single-pass `O(N)` TTF/OTF-to-SFON subset compiler isolated in a bounded subprocess worker |
| **12-Language Dynamic i18n** | [`server/i18n_service.py`](server/i18n_service.py) | SQLite WAL + 30k LRU translation cache with `X-Tovi-Lang` middleware & numeric template deduplication |

```text
Tovi-Play/
├── watch-app/                 # Pure-ES5 Smartwatch QuickApp Client (37 pages + engines)
│   ├── manifest.json          # QuickApp manifest & hardware feature declarations
│   └── src/                   # Pages (home, rpkdetail, filemgr, settings, watchauth, ...)
├── server/                    # Async Python (aiohttp) API & Compilers
│   ├── app.py                 # Core HTTP API & storefront router
│   ├── rpk_engine.py          # RPK parser, multi-version store & static OOM/firmware analyzer
│   ├── sfon_compiler.py       # TTF/OTF -> smartwatch font subset compiler
│   ├── diy_engine.py          # Visual watch dial compiler & multi-res scaler
│   └── web/                   # V2.0 Storefront, Classic V1.0, Admin Panel & auto-i18n
├── tools/                     # RPK Build, Integrity Manifest & 37-Page VM Verification CLI
│   ├── build_rpk.cjs          # Deterministic ES5 RPK bundler & SHA-256 integrity manifest generator
│   └── check_rpk.cjs          # 13-point package, digest & VM integrity checker
├── docs/                      # Real-device test matrix & technical documentation
├── .github/                   # CI workflows & community issue/PR templates
├── Dockerfile                 # Container image definition
└── docker-compose.yml         # One-command self-hosted deployment
```

---

## Quick Start

### 1. Run Backend & Web Locally (Python 3.10+)
```bash
pip install -r requirements.txt
cp .env.example .env
python3 server/app.py
```

Open in your browser:
- **Web V2.0 Storefront**: `http://127.0.0.1:8852/v2`
- **Web V1.0 Classic**: `http://127.0.0.1:8852/?ui=v1`
- **Admin Panel**: `http://127.0.0.1:8852/tovi-admin-portal` *(customize via `TOVI_ADMIN_PATH` in `.env`, 12–64 chars)*

### 2. Deploy with Docker Compose
```bash
cp .env.example .env
docker compose up -d --build
```

### 3. Build & Verify the Watch `.rpk` Package (Node.js 18+)
```bash
# Optional/recommended build dependency to keep the full 37-page app.js under 200 KB:
npm install --no-save esbuild

# Point watch-app/src/common/cache.js to your server URL if self-hosting, then run:
node tools/build_rpk.cjs
VER=$(node -p "require('./watch-app/manifest.json').versionName")
node tools/check_rpk.cjs "dist/com.tovi.themestore.release.${VER}.rpk"
node tools/test_perf_guard.cjs
python3 tools/bench_perf.py
```

---

## Contributing & Security

- Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before submitting PRs.
- To report a security issue responsibly, see [SECURITY.md](SECURITY.md).
- Track release history in [CHANGELOG.md](CHANGELOG.md).

## License

Licensed under the **[GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE)**.
