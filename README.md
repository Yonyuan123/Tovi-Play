# Tovi Play

**English** | [简体中文](README_CN.md)

> **Open-Source RTOS Smartwatch App & Theme Store**
> A full-stack independent QuickApp (`.rpk`) and watch theme ecosystem built for constrained RTOS smartwatches — featuring a pure-ES5 37-page watch client, a zero-framework Web V2 storefront with automatic multi-language localization, an async Python `aiohttp` backend with watch dial & font compilers, and a zero-dependency RPK build/verification toolchain.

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
- **Live Storefront (Auto-English)**: [https://play.tovistudio.top/v2?lang=en](https://play.tovistudio.top/v2?lang=en) *(auto-adapts to browser system language: EN / ZH-CN / ZH-HK / JA / KO)*
- **Browse Live Community Works**: [RPK Apps](https://play.tovistudio.top/v2?lang=en#/apps) · [Themes & Fonts](https://play.tovistudio.top/v2?lang=en#/themes) · [Top Charts & Reviews](https://play.tovistudio.top/v2?lang=en#/ranks)
- **Live Zero-PII Telemetry JSON**: [`GET /api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) *(real-time aggregate counts + anonymized watch model share; zero personal records)*
- **Download Watch Client (`.rpk`)**: [GitHub Releases](https://github.com/Yonyuan123/Tovi-Play/releases) *(includes SHA-256 checksums matching `play.tovistudio.top/rpk/latest.rpk`)*
- **Roadmap & Issues**: [GitHub Issues](https://github.com/Yonyuan123/Tovi-Play/issues)

---

## Live Ecosystem & Verifiable Proof (Privacy-Preserving)

Rather than claiming static user counts without evidence—or exposing any personal user data—every public metric of Tovi Play can be independently inspected in real time:

| Verification Dimension | How to Verify Live | Privacy & Authenticity Guarantee |
| :--- | :--- | :--- |
| **Live Community Catalog** | Open [RPK Apps](https://play.tovistudio.top/v2?lang=en#/apps) / [Themes](https://play.tovistudio.top/v2?lang=en#/themes) or query [`/api/v1/rpk/catalog`](https://play.tovistudio.top/api/v1/rpk/catalog) | 58+ downloadable third-party RPK apps, 80+ compiled watch fonts, 115+ DIY watch faces, real multi-version changelogs & 230+ community comments |
| **Anonymized Device Distribution** | Query [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats) | Aggregates real watch hardware families (`ND02`, `I31`, `I23`, `ND06A`, `ND02-SN`, `I31-Z`, `I27`, etc.) with `<2` singletons merged into `Other` — **zero tokens, emails, nicknames, or IPs** |
| **Binary Checksum Cross-Check** | Compare `sha256` of [`play.tovistudio.top/rpk/latest.rpk`](https://play.tovistudio.top/rpk/latest.rpk) against [GitHub Release v5.7.9](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.9) | Both serve the exact signed release binary (`65aac4d18e4c887b961f939ff66ebdf0e023ee0e7b9c2bce2f0540b99f5966ae`) |
| **Open CI Verification** | Inspect [GitHub Actions CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml) | Every push runs automated Python smoke tests, RPK static OOM/firmware analyzer unit tests, JS syntax checks & 37-page watch RPK builds |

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
