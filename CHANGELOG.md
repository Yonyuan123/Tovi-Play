# Changelog / 更新日志

All notable changes to **Tovi Play** are documented in this file.
本文档记录 **Tovi Play** 的全部重要版本演进与修复历史。

## [5.8.7] - 2027-01-02

### UX Overhaul, Standalone Private Messages, Creator Fuzzy Search & Dual-Path Fast Watch Downloads / 独立微信风私信、创作者模糊搜索、手表私信重写与双通道极速下载
- **Dual-Path Fast Watch Download (`90s/180s` Anti-Premature-Timeout + Port-80 Edge + Port-443 Fallback)**: Fixed live `ND02` 28 s premature timeout on 400 KB evening-peak downloads (`90s` regular / `180s` large font), added optional `TOVI_SH_HTTP_DL_BASE` domestic port-80 zero-TLS relay (~0.67 s for 400 KB) with instant automatic session-remembered fallback to clean port-443 HTTPS origin.
- **Standalone Fullscreen WeChat / Bilibili-Style Private Messages (`#/pm`, V2 & V1)**: Extracted Private Messages & Collaboration Groups into a standalone top-level page with zero native browser controls (custom spring switches, dialogs, multi-select checks, dropzone) and zero native Unicode emojis (100% HD Google Noto PNG `/assets/emoji/e00..e99` + rich `contenteditable` inline PNG composer, `@mention` keyboard autocomplete, 5-min time dividers, hover/right-click menus, local pinning, and right slide-out detail drawer).
- **Watch Private Messages Rewrite & Server 500 Fix**: Fixed `safety_engine.get_mute_status()` dict unpack 500 in `pm_routes.py`; rewrote `watch-app/src/pages/pmroom/page.js` in clean WeChat-Watch style reusing the proven `composer` (100 HD Noto PNG emojis + bidirectional native IME) and native `picker` menus.
- **Bilibili / Douyin-Style Creator Fuzzy Search (`GET /api/v1/authors/search`, Web V2/V1 & Watch)**: Implemented multi-tier fuzzy scoring (exact/prefix/substring/subsequence/`SequenceMatcher`) returning rich creator cards with headframes, badges, stats, 3 sample works, live follow/PM buttons, live search suggestions on Web, and top creator cards inside Watch Home search.

## [5.8.6] - 2027-01-02

### Security, Encrypted Private Messages (私信), 5-Member Collaboration Groups (协作组) & Download Rollback / 端云加密私信与 5 人协作组、评论区密文落盘及下载链路回退
- **Full Rollback of Native Watch Download Pipeline to Proven `v5.7.8` Strategy (`server/app.py`, `watch-app/src/common/xtcBridge.js`) / 全面回退手表原生下载链路至高稳定 `v5.7.8` 策略**:
  - Live `ND02` firmware diagnostics proved that XTC's native C++ `downloadThemeRes` drops query-stringed presigned URLs (`?AWSAccessKeyId=...`) and non-443 ports, causing 45 s–5 min stalls on 60–171 KB packs. Rolled `/z/` & `/rpk/` watch downloads back to clean query-free port-443 origin URLs and restored the zero-interference `8%→86%` smooth progress scheduler while retaining all `v5.8.5` battery/power optimizations.
- **End-to-Cloud AES-256-GCM Encryption for Private Messages, Collaboration Groups & Community Comments (`server/data_crypto.py`, `server/pm_store.py`, `server/watch_store.py`) / 私信、协作组与历史评论全量 AES-256-GCM 密文落盘**:
  - Encrypted all Private Messages (`私信`), Collaboration Group messages (`协作组`), and Community Comments (`storage/comments.json`, including automatic idempotent migration of legacy comments) at rest using `AES-256-GCM` (`enc:v1:`) keyed via `TOVI_DATA_ENC_KEY`, guaranteeing zero plaintext conversations or comments on server disk.
- **Full-Stack Private Messages (私信) & Certified Developer 5-Member Collaboration Groups (协作组) (`server/pm_routes.py`, `pm_ui.js/css`, `admin_pm.js`, Watch `pmroom`/`pmdetail`/`author`/`messages`/`settings`) / 三端统一私信与认证开发者 5 人协作组**:
  - Upgraded follow UX with mutual-follow state (`互相关注`), dual-icon modal (`取消关注` + atomic `拉入黑名单并取消关注`), blacklist manager, customizable `50/100/200/500` message retention, and 1+1 non-mutual anti-harassment (`30 msg/min` unlocked on mutual follow; `<= 80` visible chars + emojis).
  - Enforced 4-layer pre-delivery moderation (enhanced local dictionary blocking WeChat/QQ/phone/external URLs + synchronous AI review, mandatory live AI for 5-member groups + 180-day encrypted audit metadata vault) and added dedicated legal agreement `pm_protocol` (`《Tovi Play 私信与协作组安全合规及隐私加密专项协议》`).
  - Added QQRT-inspired high-readability OLED watch room (`pmroom`), group governance (`pmdetail`), 2-min recall, quote/reply, `@提及`, multi-select forward, 1-tap auto-redeem Beta cards, owner-uploaded strict-audited group RPKs, and privacy-strict Admin PM intelligence panel (metadata & risk scores only; zero access to normal conversation plaintext).
- **Watch Bundle Slimming, Album Offset Fix & Global `X-Web-Session` Auth Hardening (`tools/build_rpk.cjs`, `album/page.js`, `pm_ui.js`, `ai_assistant.js`, `app.js`) / 手表 `app.js` 懒加载瘦身、相册多选偏移修复与网页安全会话头加固**:
  - Moved heavy `fileEngine.js` (~36 KB minified) to lazy page registration (`app.js` shrank to `165.96 KB`; 39/39 pages pass VM smoke check), fixed Watch Album multi-select image offset using native `<stack>` + constant 2 px border, and fixed missing `X-Web-Session` headers on MFA-protected accounts across `pm_ui.js`, `ai_assistant.js`, and appeal submission.

## [5.8.5] - 2027-01-02

### Performance, Power Optimization, Bug Fixes & Tovi Chat Prep / 极速下载、官方级省电、核心 Bug 修复与 Tovi Chat 准备
- **4x–15x Faster Port-443 S3 Watch Download Pipeline (`server/app.py`, `watch-app/src/common/xtcBridge.js`) / 华东标准 443 端口高速下载链路**:
  - Promoted compact port-443 S3 Presigned V2 URLs (`145 B < 255 B`, `TLSv1.2 RSA`, benchmarked at **`442.7 KB/s` / `7.72 s`** on a 16 KB RTOS window vs `30.40 s` / `112 KB/s` cross-border) to primary for `/z/` theme/font/dial downloads, with automatic per-session legacy-firmware fallback memory (`_s3NativeRejected`) back to query-free port-443 origin.
- **Official-XTC-Benchmarked Battery & Power Architecture (`perfGuard.js`, `xtcBridge.js`, `api.js`, `themeStyles.js`, `app.js`, 6 pages) / 对照官方 XTC 包深度省电优化**:
  - Audited 14 official XTC packages (`com.xtc.theme`, `com.xtc.soundrecorder`, `com.xtc.moment`, `NovaManager`, `QQRT v4.0.1`): fixed leaked 4.5 s background `startWatchLoginPoller` loops in `settings`, `mine`, and `bind`, replaced with exponential backoff (`20s → 40s → 60s` passive, capped `4.5s` fast on `bind`), and paused `setInterval` on `onHide` in `watchauth`, `suspended`, and `device`.
  - Fixed official `setAliveWhenScreenOff` parameter (`aliveWhenScreenOff: bool` matching `com.xtc.soundrecorder`), added cross-module ref-counted wake-lock (`acquireWakeLock`/`releaseWakeLock` + 180 s watchdog + `app.onDestroy` release), stopped holding JS wake-lock during native C++ `downloadThemeRes` (matching `com.xtc.theme`), added `system.battery` ≤ 20% adaptive low-power mode (auto-pausing marquee & non-critical diag), and added `system.network.getType` 8 s cached offline fast-fail.
- **7 Core Stability & Race-Condition Bug Fixes (`detail`, `api`, `fileEngine`, `rpkInstaller`, `xtcBridge`, `miniUnzip`, `device`) / 集中修复 7 项 P0/P1 真 Bug**:
  - Merged duplicate `onDestroy` in `detail/page.js` (which permanently leaked `perfGuard._heavyDepth` after 2 visits), fixed `downloadAndMaybeApply` `alreadyInDlQueue` 120 s hang, fixed `fileEngine.js` `checkedGet` exception wake-lock leak & `uploadEphemeral().cancel()` cleanup, fixed `api.js` unreachable `BAD_JSON` failover & non-idempotent POST 6 s retry hazard, fixed `rpkInstaller.js` Method 2 premature `invokePkg` & Method 4 fast-abort, and added `miniUnzip.js` deflate bounds checks.
- **Tovi Chat（掌上 QQRT）Ecosystem Foundation (`server/app.py`, `api.js`, `xtcBridge.js`, `rpkInstaller.js`, `docs/TOVI_CHAT_PREP.md`) / Tovi Chat 生态准备**:
  - Added `GET /api/v1/ecosystem/tovi-chat`, `POST /api/v1/watch/sso-ticket` (5-minute HMAC-SHA256 SSO ticket), `com.tovi.chat` uninstall protection, `bridge.launchToviChat()` dual-package launcher (`com.tovi.chat` / `com.qqbot.watch`), and full architecture blueprint in `docs/TOVI_CHAT_PREP.md`.

## [5.8.4] - 2027-01-02

### Fixed / 实机根因修复
- **Eliminated Non-443 Port Rejection (`16 s st=0`) in Native Watch Downloads (`server/app.py`, `server/rpk_routes.py`) / 修复小天才 C++ 原生下载器拒连非 443 端口导致的 16 秒假死**:
  - Live `ND02` (`firmware 3.3.4`) telemetry proved that while JS `system.fetch` supports custom HTTPS ports, XTC's native C++ `downloadThemeRes` drops non-443 ports (`0` edge hits, `st=0` after 16 s) and succeeds immediately on standard port `443` (`2 s` for `dial_601`).
  - Routed `/z/`, `/rpk/`, and `/rpk-media/pkgs/` primary downloads back to standard port `443` Dual-Cert origin with compact port-`443` S3 Presigned V2 fallback (`TLSv1.2 RSA`), while keeping preview images (`/p/`, `/img/`) on the low-RTT edge relay.
- **Removed Mid-Download `xtcMod.getTheme()` IPC Contention (`watch-app/src/common/xtcBridge.js`) / 彻底移除下载期高频 `getTheme()` 轮询干扰**:
  - Removed the `v5.8.2`/`v5.8.3` 3 s `getTheme()` polling loop inside `tickRealWait()` so active `downloadThemeRes()` calls run with zero IPC contention on single-threaded RTOS `ThemeManager` while retaining honest elapsed-seconds display.
- **Raw `downloadingResList` Schema Telemetry & Multi-Key Queue Parser (`watch-app/src/common/xtcBridge.js`) / 扩展 `downloadingResList` 原始字段抓取与多键名解析**:
  - Added `_parseDownloadingEntry` (supporting `resKey`/`resourceId`/`sourceId`/`themeId`/`downloadId`/URL regex extraction) and `dlQueueRaw` / `rawDump` diagnostics in `boot_diag` and `cleanDownloadQueue`.

## [5.8.3] - 2027-01-02

### Fixed & Rewritten / 下载链路重构与队列清理
- **Low-RTT Edge Primary for RTOS Smartwatches + 4.5 MB/s S3 Fast-Path for RPK Installs (`server/app.py`, `server/rpk_routes.py`, `watch-app/src/common/rpkInstaller.js`) / 手表低延迟主源与 RPK 高速直连重构**:
  - Diagnosed why 16 KB fixed-RWIN RTOS watch TCP stacks suffered 3.5–16× throughput collapse on cross-border routes; promoted the low-RTT domestic edge relay (BBR + 2 GB SSD cache + 4 KB TLS buffer) to watch primary (`~355 KB/s` even under 16 KB RWIN, `~9.6 s` for 3.49 MB fonts) with dual-cert origin fallback.
  - Added compact `fastS3Url` presigned V2 direct CDN URLs to `/api/v1/app/update` and RPK catalog/detail endpoints, and upgraded `rpkInstaller.js` Methods 2 & 3 (`system.request.download` / `system.fetch`) to prioritize `fastS3Url` (`~0.5–0.85 s` per package) with automatic 3-tier failover.
- **Anti-Leak Watch Download Scheduler & Deep Queue Cleaner (`watch-app/src/common/xtcBridge.js`, `settings/page.js`) / 杜绝 `downloadingResList` 僵尸队列泄露与一键深度清理**:
  - Stopped firing duplicate `downloadThemeRes` calls on timeout (which leaked persistent zombie tasks into XTC's `downloadingResList` across reboots), added pre-flight deduplication + 3 s live completion polling + `dlQueueItems` telemetry in `boot_diag`.
  - Added **Deep Clean Download Queue (`深度清理下载队列`)** in Watch Settings (`cleanDownloadQueue`) to cancel stuck `downloadingResList` entries via `setTheme(use:2)` and purge matching partial/temp files under `D:/ThemeStore/`.

## [5.8.2] - 2027-01-02

### Fixed / 关键修复
- **Eliminated Simulated Download Progress Bar (`xtcBridge.js` & `detail/page.js`) / 彻底移除虚假下载进度条**: Removed the fake 8%–86% timer simulator completely; watch downloads now display truthful real-time elapsed wait seconds (`手表系统下载中 · Xs`) and ONLY advance to `85% 解压注册中` / `95% 正在应用` / `100% 已启用` after the watch firmware genuinely completes cloud download.
- **Watch Download Timeout & Stuck Firmware Queue Guard / 下载超时与系统队列积压修复**: Added live 6 s `getThemeState` completion polling, automatic HTTPS -> HTTP-80 direct retry on timeout (before `:8452` fallback, avoiding legacy ND02 ECDSA TLS stalls), realistic 70–90 s timeout for >1.5–3 MB font packs, and live detection of clogged firmware `downloadingResList` queues (`>= 3` stuck zombie tasks) with explicit reboot recovery guidance.
- **Full-Text Unclipped Marquee across Watch Pages / 跑马灯完整内容不截断修复**: Eliminated premature `trimText`/`clipText` ellipsis truncation before `<marquee>` across Home, Detail, RPK Detail, Rank, Author, Messages, Beta, RPK History, and File Manager, removed the hidden `perf.getLevel() < 2` marquee blocker, and tuned visual-width trigger thresholds (`app.js 191.08 KB`, 37/37 pages VM smoke passed).
- **Dedicated V2 Flagship Login Page (`#/login`), V2 GA Default Routing & V1 Guest Fix / V2 全新独立登录页、全量开放与 V1 访客修复**: Shipped the two-column V2 Login Page with interactive 240×240 OLED watch hardware preview, sliding-thumb tabs, inline MFA, opened V2 to 100% of users as default `/` route with one-click rollback to Classic V1 (`/?ui=v1`), and fixed Classic V1 guest-mode layout container & Theme↔RPK dual-channel rendering.

## [5.8.1] - 2027-01-02

### Added & Fixed / 新增与修复
- **Watch Client Wide Marquee Expansion (`v5.8.1`, `versionCode 581`) / 手表全端智能跑马灯扩展**:
  - Upgraded `themeStyles.js` default subtitle display mode to smart visual-width marquee (`CJK=1.0`, `ASCII=0.62`, auto-scrolling only when text actually overflows its slot) with shared `TS.syncMqPrefs` helper.
  - Expanded native `<marquee>` support from 5 pages to **17 core pages**, including File Manager (`filemgr`: single-column file/folder names & subtitles, dual-pane split-screen Pane A/B names, breadcrumb path bar, and long-press action sheet title), File Viewer (`fileview`), Archive Explorer (`filezip`), My Resources (`mine`), Creator Profile (`author`), Messages (`messages`), Notice Detail (`notice`), RPK History (`rpkhistory`), RPK Upload (`rpkup`), Credits & Events (`credits`), Space Cleaner (`clean`), and Beta Channel (`beta`) (`app.js 190.37 KB`, 37-page VM check passed).
- **Web V2 Full Feature Parity, Events Center & UX Polish / V2 官网活动中心、一键已读与全量功能移植**:
  - Fixed 2027 New Year celebration modal falsely reporting unbound watch account (`window.V2` -> `window.ToviV2` and V1 storage key `tovi_bound_watches_v3`).
  - Added **Mark All Read (`一键全部已读`)** across Message Center notifications, official announcements, and urge reminders, with instant unread badge sync.
  - Ported dedicated **Events Center (`#/events`)** accessible to both logged-in users and guests, plus month-by-month Check-in Calendar navigation (`< 上月` / `下月 >`), Beta Hub authored/joined tabs + 1-click invite code copy, full 8-column Watch Compatibility Matrix & live device self-check in Settings, and Theme Upload beta whitelist field.
  - Fixed custom select closing on internal menu scroll, search pagination race, `URL.createObjectURL` memory leak on screenshot thumbnails, secondary watch rename auth header targeting, global 401 session-expired prompt, legal tabs row alignment, and narrow-mobile podium layout.
- **Full-Server 12-Language Dynamic Translation & Guest Preview / 全服 12 语种动态翻译与未登录访客预览**: Upgraded backend translation engine to SQLite WAL (`storage/i18n_cache.db`) + 30k LRU + `X-Tovi-Lang`/`X-Tovi-Raw` middleware + country/region SVG flag switcher + universal auto-language detection + strict guest preview with public downloads + multi-layer `server/ai_cache.py` deduplication.
- **Watch Request Queue Priority Protection & CI Hardening / 请求队列高优保护与 CI 加固**: Fixed `perfGuard.js` priority eviction (`tools/test_perf_guard.cjs`), bounded `font_worker` queue (`MAX_FONT_WAITING=4`, 18 MB cap, 20 s timeout) + `tools/bench_perf.py`, upgraded GitHub Actions to Node 24-native `v7` actions.

## [5.8.0] - 2027-01-02

### Fixed & Optimized / 关键架构修复与性能优化
- **Eliminated Server GIL Deadlock during Font Compilation / 彻底根除字体编译导致的后端假死**: Rewrote `sfon_compiler.py` to single-pass `O(N)` (`40x+` faster) and isolated `fontTools`/`sfon` compilation in a dedicated OS subprocess (`server/font_worker.py`) with concurrency semaphore & hard timeout; added `mtime_ns+size` read caches to `rpk_engine.py`, `beta_channel.py`, and `credit_engine.py`; parallelized Vision AI + S3 uploads (`HK RSS 771 MB -> 101 MB`).
- **Web Zero-Request & Upload Hang Fixes / 官网零请求与上传卡死修复**: Guarded `localStorage` access against SecurityError/QuotaExceededError across V1/V2/relay scripts, added strict upload timeouts & `try/finally` state cleanup, and fixed `defer` script preservation.
- **Watch Client Infinite-Loading Resurrection (`v5.8.0`, `versionCode 580`) / 手表端无限加载根治**: Added 2.5 s timeout guards on `cache.js` file reads and 2.2 s timeout on `home/page.js` `getMergedState`, added `onDrop` queue callbacks to `perfGuard.js` so `loading=true` never leaks, and shortened `api.js` POST failover to 6 s (`app.js 189.85 KB`, 37-page VM check passed).

## [5.7.9] - 2026-12-31

### Added / 新增
- **Enhanced RPK Static OOM & Firmware Analyzer / RPK 静态防 OOM 与固件兼容分析器**: Added automatic detection for oversized image dimensions/RAM budgets, progressive JPEGs, near-200KB JS bundles, unbounded/ultra-fast `setInterval` timers, ES6+ syntax risks, undeclared `@app-module/system.*` features, and per-tier RTOS firmware matrices — surfaced directly in Play Console (V2 & V1) before publishing (`Closes #3`).
- **Auto System-Language i18n / 自动系统语言适配**: Automatic browser language detection (`zh-CN`, `zh-HK`, `en`, `ja`, `ko`) across Web V2 & V1 storefronts and login flows, plus a self-authored V2 topbar language picker.
- **Open-Source Integration / 开源入口**: Added official GitHub repository links (`Yonyuan123/Tovi-Play`, GNU AGPL-3.0) to Watch Settings, Watch About, Web V2 Settings, and Web V1 Settings.
- **OSS Governance & CI / 开源规范与自动化 CI**: Added bilingual docs (`README.md` / `README_CN.md`), Issue/PR templates, `CODE_OF_CONDUCT.md`, and GitHub Actions CI (`py_compile` + live smoke + JS check + RPK build/VM check).

### Security / 安全加固
- Hardened `/api/diag/recent` to strictly require `TOVI_ADMIN_TOKEN` (returns `HTTP 403` to anonymous callers) / 封堵诊断日志匿名访问，强制校验管理员令牌。
- Disabled HTTP redirects (`allow_redirects=False`) on the watch album JPEG transcoding proxy / 禁用相册转码代理重定向以防 SSRF。
- Rotated production watch sanction HMAC verification secret (V3) / 轮换生产环境手表封禁校验签名密钥（HMAC V3）。

## [5.7.8] - 2026-12-31

### Fixed / 修复
- Fixed watch-side login approval popup not firing after web-initiated authorization requests; accelerated polling response across Bind, Home, Mine, and Settings pages / 修复网页端发起手表登录授权后手表端不弹窗问题，全面加速多页面实时响应至 4.5 秒内。
- Added multi-resolution `@MEDIA` responsive layouts (`240x240`, `240x285`, `240x320`, `240x360`) for watch login approval modals / 完善手表端授权弹窗多分辨率屏幕自适应排版。
- Upgraded Web QR camera permission cascade across V2, V1, and Admin with system-camera fallback / 升级官网扫码摄像头多级权限申请与系统相机降级兼容。

## [5.7.7] - 2026-12-30

### Fixed / 修复
- Fixed check-in calendar initial blank screen and pagination/dynamic-loading conflicts / 修复陪伴日历黑屏及动态加载与翻页器冲突。
- Expanded watch comment display up to 80 characters without premature truncation / 评论区支持单条最多 80 字完整展示。
- Fixed file manager overflow menus, error `200`/`204` directory handling, 40-char line-wrapped editing, and automatic formatting for uploaded code drops / 修复文件工作台菜单与弹窗渲染、200/204 目录报错、40 字换行编辑及上传代码智能格式化。

## [5.7.6] - 2026-12-29

### Added / 新增
- Line-by-line text editing in the watch File Manager to stay within watch IME buffer constraints / 文件工作台新增逐行编辑功能，完美适配手表输入法字数限制。

## [5.7.5] - 2026-12-29

### Added / 新增
- Dual-column layout fixes, per-format MD3 file icons, and OOM-safe paginated directory browsing in the watch File Manager / 修复双栏排版与排行加载显示，新增多格式 MD3 图标并强化低内存防 OOM 分页浏览。

## [1.0.0 – 5.7.4] - 2026-12-10 to 2026-12-29

### Project Inception & Closed-Source Evolution / 项目立项与前期演进
- **Project started on 2026-12-10** (`v1.0.0`): Initial ES5 RTOS smartwatch theme & QuickApp store prototype, RPK build/check CLI toolchain, custom watch dial & CJK font compilers, Web V1/V2 storefronts, multi-resolution adaptation (`240×240` to `240×360`), watch File Workbench, and community ecosystem growth to 100+ registered watches before formally open-sourcing at `v5.7.9` on `2026-12-31`.
- **项目于 2026 年 12 月 10 日正式立项**（`v1.0.0`）：历经近三周高强度闭源迭代至 `v5.7.8`，完成纯 ES5 37 页手表客户端、RPK 编译自检工具链、表盘/字体编译器、V1/V2 双版官网与文件工作台，并积累 100+ 真实注册手表用户；于 **2026 年 12 月 31 日**（`v5.7.9`）正式以 GNU AGPL-3.0 协议公开开源。
