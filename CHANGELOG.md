# Changelog / 更新日志

All notable changes to **Tovi Play** are documented in this file.
本文档记录 **Tovi Play** 的全部重要版本演进与修复历史。

## [Unreleased]

### Added & Fixed / 新增与修复
- **Full-Server 12-Language Dynamic Translation / 全服 12 语种动态翻译**: Upgraded backend translation engine to SQLite WAL (`storage/i18n_cache.db` with automatic migration from legacy JSON) + 30k LRU + `X-Tovi-Lang` / `X-Tovi-Raw` transparent API middleware + distinct `zh-HK` / `zh-TW` terminology + Admin i18n Operations Center + country/region SVG flag switcher across Web V1, V2, and Admin.
- **Watch Request Queue Priority Protection (`perfGuard.js`) / 手表请求队列高优保护与单测**: Fixed queue overflow eviction so low-priority jobs are always evicted before high-priority jobs; added automated unit test suite (`tools/test_perf_guard.cjs`).
- **Font Worker Backpressure & Reproducible Benchmarks / 字体队列背压与可复现性能基准**: Enforced 18 MB upload cap on JSON base64 DIY font uploads, bounded pending queue (`MAX_FONT_WAITING=4`) with 20 s queue timeout (`HTTP 429`), and added zero-network benchmark runner (`tools/bench_perf.py`).
- **CI Hardening / CI 流程加固**: Upgraded GitHub Actions to Node 24-native `v7` actions (`checkout@v7`, `setup-python@v7`, `setup-node@v7`) and exact manifest-driven `.rpk` verification.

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
