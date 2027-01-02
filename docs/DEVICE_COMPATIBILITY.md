# Real-Device Compatibility & Field Test Report / 真机兼容与实测报告

[![Registered Watches (Live)](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fwatches)](https://play.tovistudio.top/api/v1/public-stats)
[![Total Downloads (Live)](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fdownloads)](https://play.tovistudio.top/api/v1/public-stats)
[![Latest Release](https://img.shields.io/github/v/release/Yonyuan123/Tovi-Play?label=Release)](https://github.com/Yonyuan123/Tovi-Play/releases/latest)

> **Privacy & Sync Notice / 隐私与自动同步说明**: Headline live counts above and in Section 1 are rendered in real time via Shields.io endpoints and auto-synced daily by GitHub Actions ([`sync-docs.yml`](../.github/workflows/sync-docs.yml)) from [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats). The per-model breakdown tables in Sections 2–3 represent a dated deep-diagnostic baseline (`2026-12-31`, 65 physical devices / 1,343 events, zero PII).
> 顶部动态徽章实时读取线上 [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats)，第 1 节总数由 GitHub Actions 每日自动同步；第 2–3 节分机型深度实测表为 `2026-12-31` 脱敏诊断基线快照（零个人标识、设备 ID、邮箱、昵称或 IP）。

---

## 1. Field Telemetry Overview / 线上实测总览

<!-- AUTO:COMPAT_OVERVIEW:START -->
- **Live Registered Physical Watches / 当前线上注册实体手表（`2027-01-02` 自动同步自 [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats)）**：`108`（incl. **3 internal maintainer test accounts** used for multi-model QA; across 10+ RTOS hardware models / 其中包含 **3 个官方维护者真机测试账号**，覆盖 10+ 款 RTOS 硬件机型）
- **Diagnostic-Reporting Watches Baseline / 真机诊断日志抽样基线（`2026-12-31` 深度统计快照）**：`65` devices · `1,343` real-device diagnostic events（`boot_diag`: 907, `app_update_install`: 140, `dl_start`: 91, `dl_ok`: 72, `set_res`: 65, `alb_save_ok`: 11/11 = 100%）
- **Community Compatibility Reports / 社区真机兼容实测投票**：`267` structured per-model reports
<!-- AUTO:COMPAT_OVERVIEW:END -->

---

## 2. Per-Model Hardware & Firmware Test Matrix / 分机型与固件实测矩阵

| Hardware Model / 机型 | Observed Firmware Versions / 实测固件版本 | Active Devices / 样本数 | Compat Tests (Pass / Total) / 实测通过率 | Verified Capabilities & Known Firmware Notes / 实测结论与已知固件差异 |
| :--- | :--- | :---: | :---: | :--- |
| **`ND02`** | `V1`, `V3.2` | 31 | **55 / 59 (93.2%)** | Primary reference tier. Full RPK direct-write, themes, custom fonts, icon packs, and watch login popups verified. / 核心基准机型，RPK 直写、主题、字体、图标与授权弹窗全链路通过。 |
| **`ND02-SN`** | `3.2.7`, `3.2.8` | 10 | **49 / 57 (86.0%)** | Full RPK & theme support; Method 3 local direct-write and self-update verified. / 支持全套主题与 RPK 方式 3 本地直写及自更新。 |
| **`ND06A`** | `2.5.0`, `2.6.2` | 12 | **52 / 75 (69.3%)** | RPK & watch faces work; non-ND02 icon packs require cleaned `ic_ts_*` mask layers to avoid launcher warnings. / 支持 RPK 与表盘；图标包需经服务端蒙版清洗。 |
| **`I31`** | `3.8.1`, `V3.8.1` | 13 | **14 / 19 (73.7%)** | RPK, dials, and wallpapers verified; certain firmware builds return `code=202` on font `resType=19`. / 支持 RPK、表盘与壁纸；部分固件版本下载字体返回 `code=202`。 |
| **`I31-Z`** | `3.8.1`, `3.9.7` | 8 | **24 / 35 (68.6%)** | Same platform family as `I31`; chunked direct-write (Method 4) recommended for packages >1 MB. / 与 I31 同平台，大于 1 MB 安装包推荐使用方式 4 云端分片直写。 |
| **`I23`** | `5.9.1`, `6.1.1` | 12 | **6 / 19 (31.6%)** | Legacy firmware restricts several `system.theme` resTypes (`code=202`); **Album Direct-Save** works reliably for dials/wallpapers. / 老固件对部分主题接口限制严格（`code=202`），表盘与壁纸推荐使用相册直装。 |
| **`I23-D`** | `6.1.8`, `6.2.2` | 3 | **1 / 1 (100%)** | Improved compatibility over base `I23`; verified with standard ES5 QuickApp flows. / 兼容表现优于基础 I23。 |
| **`I27`** | `5.7.1`, `6.1.8` | 3 | 0 / 1 *(small sample)* | Legacy low-RAM tier; keep Watch File Manager pagination enabled to prevent OOM. / 低内存老机型，建议保持文件工作台分页模式防 OOM。 |
| **`W317`** | `1.0.0` | 2 | Verified via `alb_save_ok` | Hardware JPEG decoder strictly requires **Baseline Annex-K YUV 4:2:0 MCU-16 aligned JPEG** (`optimize=False, progressive=False, subsampling=2`, `<=240x240`), enforced by `server/app.py` `/api/v1/album-jpg`. / 硬件解码器严格要求 Baseline MCU-16 对齐 JPEG，服务端已专门适配。 |
| **`W2302AC`** | `3.1.6`, `3.3.4` | 2 | Verified via `boot_diag` | Verified boot diagnostics, HTTPS fetch, and RPK self-update flows. / 已验证启动自检、网络与自更新流程。 |

---

## 3. Install Method & Core Flow Field Results / 核心安装链路实测结果

| Test Flow / 实测项目 | Observed Sample Size / 样本量 | Field Result / 实测结果 | Notes / 说明 |
| :--- | :---: | :---: | :--- |
| **Method 3: Local Extraction Direct-Write / 方式 3 本地解压直写** | 91 votes | **78 / 91 (85.7%)** | Recommended default for packages `<=1 MB`; bypasses installer query-string restrictions. |
| **Album Direct-Save (`alb_start` → `alb_save_ok`) / 相册直装** | 11 events | **11 / 11 (100%)** | Uses MCU-16 Baseline Annex-K JPEG transcoding (`/api/v1/album-jpg`). |
| **In-App Self-Update (`app_update_install`) / 应用内自更新** | 140 events | Verified across `v5.7.x` | Supports Method 1 (system installer) & Method 3/4 fallback. |
| **Package Integrity (`META-INF/CERT`) / 完整性校验清单** | Automated CI + 37 pages | **13 / 13 checks passing** | Recomputes SHA-256 digests of all 248 bundled files (`tools/check_rpk.cjs`). |

---

## 4. How to Contribute Your Device Test Report / 如何补充你的真机测试结果

If you test Tovi Play on another RTOS smartwatch model or firmware version, please open a report via [GitHub Issues](https://github.com/Yonyuan123/Tovi-Play/issues) with your model code, firmware version, screen resolution, and tested flows.
