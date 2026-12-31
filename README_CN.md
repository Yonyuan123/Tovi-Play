# Tovi Play

[English](README.md) | **简体中文**

> **开源 RTOS 智能手表快应用与主题生态商店**
> 面向 RTOS 智能手表的独立快应用（RPK）与主题生态商店，包含纯 ES5 手表端客户端、支持自动系统语言适配的全新 V2.0 官网、管理后台面板、轻量异步后端及零依赖 RPK 编译工具链。

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![GitHub Release](https://img.shields.io/github/v/release/Yonyuan123/Tovi-Play?label=Release)](https://github.com/Yonyuan123/Tovi-Play/releases/latest)
[![CI](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml/badge.svg)](https://github.com/Yonyuan123/Tovi-Play/actions/workflows/ci.yml)
[![官方在线站](https://img.shields.io/badge/Official_Site-play.tovistudio.top-10b981.svg)](https://play.tovistudio.top)

### 快捷入口
- **官方网站**：[https://play.tovistudio.top](https://play.tovistudio.top)（首页与登录页自动跟随浏览器系统语言切换 简体中文 / 繁體中文 / English / 日本語 / 한국어）
- **直接下载手表端安装包（`.rpk`）**：前往 **[GitHub Releases 下载页](https://github.com/Yonyuan123/Tovi-Play/releases)** 获取最新及近期历史版本的 `.rpk` 安装包与 SHA-256 校验值。

---

## 核心功能

### 手表端快应用客户端 (`watch-app/`)
- **纯 ES5 零依赖架构**：全面适配 240×240 / 240×285 / 240×320 / 240×360 多分辨率表屏。
- **应用与主题双频道**：支持 RPK 快应用（多版本管理、自动更新检测、4 种安装方式：系统安装器 / 本地解压直写 / 云端分片直写）与主题资源（表盘、全局字体、图标、壁纸、头像框、个人中心背景）。
- **内置文件工作台**：支持目录分页防 OOM 浏览、多格式预览、ZIP 解压、40 字逐行文本编辑与 30 分钟临时文件闪传。
- **社区互动与账号同步**：100 枚高清原生表情同步、评论/回复、兼容评分、签到日历与网页登录手表实时弹窗授权。

### 官网前端与管理后台 (`server/web/`)
- **V2.0 旗舰官网 (`server/web/v2/`)**：零框架原生 JS + CSS Design Tokens、自研全套表单与弹窗控件、自动系统语言多语种适配、明暗双主题与多套主题色、同心圆头像框、四级认证 SVG 徽章、完整法律与合规中心、Play Console 创作中心。
- **经典版 V1.0 (`server/web/index.html`)**：兼容老旧移动浏览器的降级入口与表盘 DIY 编辑器。
- **管理后台面板 (`server/web/admin.html`)**：支持作品审核与上下架、版本管理、认证审批、用户与举报治理、公告发布与数据统计。

### 后端服务与 RPK 构建工具 (`server/`, `tools/`)
- **轻量 `aiohttp` 异步后端**：内置 RPK/主题/字体/表盘格式校验与编译、积分签到、灰度内测与 S3 兼容存储接口，支持插件化扩展审核与外部服务。
- **零依赖 RPK 工具链 (`tools/build_rpk.cjs`, `tools/check_rpk.cjs`)**：自动执行 ES5 语法校验、ZIP 规范打包、SHA-256 签名与 37 页 VM 冒烟测试。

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
# 按需将 watch-app/src/common/cache.js 中的 API 地址修改为你的服务器域名后执行：
npm install --no-save esbuild
node tools/build_rpk.cjs
node tools/check_rpk.cjs dist/com.tovi.themestore.release.5.7.9.rpk
```

---

## 开源协议

本项目基于 **[GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE)** 开源。
