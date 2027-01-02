# Tovi Play

[English](README.md) | **简体中文**

> **开源 RTOS 智能手表快应用与主题生态商店**
> 面向 RTOS 智能手表的独立快应用（RPK）与主题生态商店，包含纯 ES5 零运行时依赖手表端客户端、支持自动系统语言适配的全新 V2.0 官网、管理后台面板、轻量异步后端及 RPK 编译与校验工具链。

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![GitHub Release](https://img.shields.io/github/v/release/Yonyuan123/Tovi-Play?label=Release)](https://github.com/Yonyuan123/Tovi-Play/releases/latest)
[![CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml/badge.svg)](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml)
[![官方在线站](https://img.shields.io/badge/Official_Site-play.tovistudio.top-10b981.svg)](https://play.tovistudio.top)

[![Registered Watches](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fwatches)](https://play.tovistudio.top/api/v1/public-stats)
[![RPK QuickApps](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fapps)](https://play.tovistudio.top/v2#/apps)
[![Themes & DIY](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fthemes)](https://play.tovistudio.top/v2#/themes)
[![Total Downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fplay.tovistudio.top%2Fapi%2Fv1%2Fpublic-stats%2Fbadge%2Fdownloads)](https://play.tovistudio.top/v2#/ranks)

### 快捷入口与可独立核验数据（零个人隐私泄露）
- **官方网站（默认 V2 · 全服 12 语种）**：[https://play.tovistudio.top](https://play.tovistudio.top)（自动跟随浏览器系统语言切换 12 种语言，支持在设置中一键无损切回经典旧版 V1）
<!-- AUTO:QUICK_METRICS_CN:START -->
- **实时生态快照（`2027-01-02`，由 GitHub Actions 自动同步自 [`/api/v1/public-stats`](https://play.tovistudio.top/api/v1/public-stats)）**：**108 台注册手表**（含 3 台维护者内部 QA 测试机） · **340 个已发布作品**（68 款 RPK 应用 / 155 个主题与字体 / 117 个 DIY 表盘） · **1,570+ 次累计下载** · **270 条社区评论** · **65 台真机上报 1,343 条诊断记录覆盖 10+ 硬件机型**
- **真机实测与兼容报告（10+ 机型 / 267 条实测）**：[docs/DEVICE_COMPATIBILITY.md](docs/DEVICE_COMPATIBILITY.md)
- **历史构建溯源与 SHA-256 清单（93 次迭代 / 立项首个文件与 `v1.0.0`–`v5.8.5` 归档）**：[docs/BUILD_PROVENANCE.md](docs/BUILD_PROVENANCE.md)
- **核心源码直达（零依赖 CLI 与静态安全分析）**：[`tools/build_rpk.cjs`](tools/build_rpk.cjs) · [`tools/check_rpk.cjs`](tools/check_rpk.cjs) · [`tools/test_perf_guard.cjs`](tools/test_perf_guard.cjs) · [`tools/sync_docs_metrics.py`](tools/sync_docs_metrics.py) · [`server/rpk_engine.py`](server/rpk_engine.py) · [`server/validator.py`](server/validator.py) · [`server/sfon_compiler.py`](server/sfon_compiler.py)
- **直接浏览真实线上社区作品**：[RPK 应用频道](https://play.tovistudio.top/#/apps) · [主题与字体频道](https://play.tovistudio.top/#/themes) · [实时热度榜](https://play.tovistudio.top/#/ranks)
- **直接下载手表端安装包（`.rpk`）**：前往 **[GitHub Releases 下载页](https://github.com/Yonyuan123/Tovi-Play/releases)** 获取最新 `v5.8.5` 及全部 23 个里程碑版本安装包，其 `SHA-256` 与官网 `/rpk/latest.rpk` 完全一致。
<!-- AUTO:QUICK_METRICS_CN:END -->

<!-- AUTO:HISTORY_NOTE_CN:START -->
> **开源历史说明**：本项目于 **2026 年 12 月 10 日**正式立项（`v1.0.0`），闭源迭代至 `v5.7.8`（`v1.0.0`～`v5.8.5` 共 23 个里程碑安装包、累计 93 次构建溯源均已归档至 Releases 与 [BUILD_PROVENANCE.md](docs/BUILD_PROVENANCE.md)），于 **2026 年 12 月 31 日**（`v5.7.9`）正式以 **GNU AGPL-3.0** 协议公开开源；后续所有功能开发、缺陷修复与路线图推进均在 GitHub 持续通过独立 PR 与 CI 自动验证。
<!-- AUTO:HISTORY_NOTE_CN:END -->

---

## 核心功能

### 手表端快应用客户端 (`watch-app/`)
- **纯 ES5 零运行时依赖架构**：全面适配 240×240 / 240×285 / 240×320 / 240×360 多分辨率表屏。
- **应用与主题双频道**：支持 RPK 快应用（多版本管理、自动更新检测、4 种安装方式：系统安装器 / 本地解压直写 / 云端分片直写）与主题资源（表盘、全局字体、图标、壁纸、头像框、个人中心背景）。
- **内置文件工作台**：支持目录分页防 OOM 浏览、多格式预览、ZIP 解压、40 字逐行文本编辑与 30 分钟临时文件闪传。
- **社区互动与账号同步**：100 枚高清原生表情同步、评论/回复、兼容评分、签到日历与网页登录手表实时弹窗授权。

### 官网前端与管理后台 (`server/web/`)
- **V2.0 旗舰官网 (`server/web/v2/`)**：零框架原生 JS + CSS Design Tokens、自研全套表单与弹窗控件、自动系统语言多语种适配、明暗双主题与多套主题色、同心圆头像框、四级认证 SVG 徽章、完整法律与合规中心、Play Console 创作中心。
- **经典版 V1.0 (`server/web/index.html`)**：兼容老旧移动浏览器的降级入口与表盘 DIY 编辑器。
- **管理后台面板 (`server/web/admin.html`)**：支持作品审核与上下架、版本管理、认证审批、用户与举报治理、公告发布与数据统计。

### 后端服务与 RPK 构建工具 (`server/`, `tools/`)
- **轻量 `aiohttp` 异步后端**：内置 RPK/主题/字体/表盘格式校验与编译、静态防 OOM 与固件 API 兼容分析器、积分签到、灰度内测与 S3 兼容存储接口。
- **RPK 编译与校验工具链 (`tools/build_rpk.cjs`, `tools/check_rpk.cjs`)**：内置纯 Node ZIP 打包、ES5 语法校验、**SHA-256 完整性校验清单（`META-INF/CERT`，用于文件完整性核对，非公钥数字签名）**与 37 页 VM 冒烟测试。

---

## 依赖说明（区分运行时依赖与可选构建依赖）

| 模块 | 运行时依赖 | 可选 / 构建时依赖 |
| :--- | :--- | :--- |
| **手表端客户端 (`watch-app/`)** | **无**（纯 ES5，零第三方运行时依赖） | — |
| **V2.0 官网 (`server/web/v2/`)** | **无**（原生 JS + CSS Design Tokens） | — |
| **RPK 工具链 (`tools/`)** | **Node.js 18+**（内置纯 Node ZIP 打包、SHA-256 清单生成与内置 ES5 压缩降级器） | **`esbuild`**（小包可选；构建完整 37 页生产版 `app.js` 使其低于 200 KB 上限时需安装） |
| **后端服务 (`server/`)** | Python 3.10+、`aiohttp`、`Pillow`、`qrcode`、`fonttools`（见 `requirements.txt`） | Docker / S3 对象存储 / SMTP（按需） |

---

## 快速开始

### 1. 本地运行服务端
```bash
pip install -r requirements.txt
cp .env.example .env
python3 server/app.py
```

启动后访问：
- 官网 V2.0：`http://127.0.0.1:8852/v2`
- 官网 V1.0：`http://127.0.0.1:8852/?ui=v1`
- 管理后台：`http://127.0.0.1:8852/tovi-admin-portal`（可在 `.env` 中通过 `TOVI_ADMIN_PATH` 自定义 12-64 位入口路径）

### 2. Docker Compose 部署
```bash
cp .env.example .env
docker compose up -d --build
```

### 3. 编译手表端 `.rpk` 安装包
需 Node.js 18+：
```bash
# 构建完整 37 页生产版建议安装可选构建依赖 esbuild（用于压到 200 KB 以内）：
npm install --no-save esbuild

# 按需将 watch-app/src/common/cache.js 中的 API 地址修改为你的服务器域名后执行：
node tools/build_rpk.cjs
VER=$(node -p "require('./watch-app/manifest.json').versionName")
node tools/check_rpk.cjs "dist/com.tovi.themestore.release.${VER}.rpk"
node tools/test_perf_guard.cjs
python3 tools/bench_perf.py
```

---

## 开源协议

本项目基于 **[GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE)** 开源。
