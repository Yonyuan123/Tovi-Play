# Tovi Play

**English** | [简体中文](README_CN.md)

> **Open-Source RTOS Smartwatch App & Theme Store**
> A full-stack independent QuickApp (`.rpk`) and watch theme ecosystem built for constrained RTOS smartwatches — featuring a pure-ES5 37-page watch client, a zero-framework Web V2 storefront with automatic multi-language localization, an async Python `aiohttp` backend with watch dial & font compilers, and a zero-dependency RPK build/verification toolchain.

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![GitHub Release](https://img.shields.io/github/v/release/Yonyuan123/Tovi-Play?label=Release)](https://github.com/Yonyuan123/Tovi-Play/releases/latest)
[![CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml/badge.svg)](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml)
[![Live Storefront](https://img.shields.io/badge/Live_Site-play.tovistudio.top-10b981.svg)](https://play.tovistudio.top)

---

### Quick Links
- **Live Storefront**: [https://play.tovistudio.top](https://play.tovistudio.top) *(auto-adapts to your browser language: English, Simplified/Traditional Chinese, Japanese, Korean)*
- **Download Watch Client (`.rpk`)**: [GitHub Releases](https://github.com/Yonyuan123/Tovi-Play/releases) *(includes SHA-256 checksums for every release)*
- **Roadmap & Feedback**: [GitHub Issues](https://github.com/Yonyuan123/Tovi-Play/issues)

---

## Why Tovi Play?

Low-RAM RTOS smartwatches (`240×240` to `240×360` screens) run legacy ES5 QuickApp engines with strict memory ceilings and firmware-specific packaging rules. Tovi Play provides an end-to-end open ecosystem serving **100+ active registered watch users** and independent watch developers:

- **Watch Client (`watch-app/`)**
  - **Strict ES5, Zero Runtime Dependencies**: 37 pages supporting `240×240`, `240×285`, `240×320`, and `240×360` screens with OOM-safe dynamic pagination.
  - **Dual Store Channels**: RPK QuickApps (multi-version history, update detection, 4 install strategies including system installer, local extraction, and cloud chunked direct-write) + Themes (watch faces, subsetted global fonts, icon packs, wallpapers, avatar frames).
  - **Built-in File Workbench**: Paginated low-RAM directory browsing, multi-format preview, ZIP extraction, 40-char line-by-line text editing, and 30-minute ephemeral watch-to-web file drops.
  - **Community & Sync**: 100 native emoji sprites, comments/replies, device compatibility ratings, check-in calendar, and real-time watch popup approval for web login.

- **Web Storefront & Admin Panel (`server/web/`)**
  - **V2.0 Storefront (`server/web/v2/`)**: Zero-framework Vanilla JS + CSS Design Tokens, 100% self-authored controls, light/dark + multi-accent themes, automatic browser-language detection (`en`, `zh-CN`, `zh-HK`, `ja`, `ko`), Play Console creator workspace, and Legal/Compliance Center.
  - **Classic V1.0 (`server/web/index.html`)**: Backwards-compatible storefront for older mobile browsers + visual Watch Dial DIY Studio.
  - **Desensitized Admin Panel (`server/web/admin.html`)**: Content moderation, version control, creator verification badges, reports/appeals, announcements, and analytics.

- **Backend & RPK Compiler Toolchain (`server/`, `tools/`)**
  - **Async `aiohttp` Backend**: Built-in RPK/theme/font/dial validation & compilation (`sfon_compiler.py`, `dial_scaler.py`, `diy_engine.py`, `rpk_engine.py`), S3-compatible object storage adapter, credits/check-in, and beta channels.
  - **Zero-Dependency RPK Toolchain (`tools/build_rpk.cjs`, `tools/check_rpk.cjs`)**: Enforces ES5 compliance, clean ZIP flags, SHA-256 package signing (`META-INF/CERT`), and a 37-page VM runtime smoke test in seconds.

---

## Architecture

```text
Tovi-Play/
├── watch-app/                 # Pure-ES5 Smartwatch QuickApp Client (37 pages + engines)
│   ├── manifest.json          # QuickApp manifest & hardware feature declarations
│   └── src/                   # Pages (home, rpkdetail, filemgr, settings, watchauth, ...)
├── server/                    # Async Python (aiohttp) API & Compilers
│   ├── app.py                 # Core HTTP API & storefront router
│   ├── rpk_engine.py          # RPK parser, multi-version store & static validator
│   ├── sfon_compiler.py       # TTF/OTF -> smartwatch font subset compiler
│   ├── diy_engine.py          # Visual watch dial compiler & multi-res scaler
│   └── web/                   # V2.0 Storefront, Classic V1.0, Admin Panel & auto-i18n
├── tools/                     # RPK Build, Sign & 37-Page VM Verification CLI
│   ├── build_rpk.cjs          # Deterministic ES5 RPK bundler & signer
│   └── check_rpk.cjs          # 13-point package & VM integrity checker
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
# Point watch-app/src/common/cache.js to your server URL if self-hosting, then run:
npm install --no-save esbuild
node tools/build_rpk.cjs
node tools/check_rpk.cjs dist/com.tovi.themestore.release.5.7.9.rpk
```

---

## Contributing & Security

- Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before submitting PRs.
- To report a security issue responsibly, see [SECURITY.md](SECURITY.md).
- Track release history in [CHANGELOG.md](CHANGELOG.md).

## License

Licensed under the **[GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE)**.
