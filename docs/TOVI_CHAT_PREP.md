# Tovi Chat（掌上 QQRT）架构准备与接入规划 / Architecture & Readiness Blueprint

> **Status / 状态**: Pre-Integration Infrastructure Ready (`v5.8.5`+)
> **Target Package / 目标包名**: `com.tovi.chat`（兼容旧包名 `com.qqbot.watch` / QQRT v4.0.1）

---

## 1. 现状盘点（基于实机包与服务端实地核查）

| 维度 | 现有基础 | 结论 |
| :--- | :--- | :--- |
| **手表客户端基准** | `QQRT v4.0.1` (`com.qqbot.watch`, 24 页面, `QQRT-4.0.deflate.rpk` 仅 `241.8 KB`) | 支持文字/语音/图片/表情包/转发/群管/好友申请/离线渲染节流，体积优秀，完全满足小天才 1 MB RPK 上限 |
| **服务端基准** | Next.js 16 + PostgreSQL + Drizzle ORM + `@tencent-connect/qqbot-nodejs` + `ffmpeg` | 已在低延迟国内节点稳定运行（PM2 连续在线 20 天、仅占 `37.8 MB` RAM），包含 43 个 `/api/watch/*` 接口 |
| **主站环境差异** | 跨境主节点目前运行 Node `v18.19.1` + `ffmpeg 6.1.1`，未安装 PostgreSQL | Next.js 16 需要 Node ≥ 20 + PostgreSQL ≥ 14；**强烈建议 Tovi Chat 服务端继续部署在低延迟国内节点（32 ms RTT）**，保证消息实时拉取与语音/图片转码不掉线 |

---

## 2. 已在 Tovi Play `v5.8.5` 中落地的底层准备

1. **统一免密单点登录（SSO）票据契约**：
   - 服务端已新增 `POST /api/v1/watch/sso-ticket`（基于 `X-Watch-Token` 签发 5 分钟短期 HMAC-SHA256 票据 `targetApp|watchToken|expiresAt|nonce`），以及生态发现接口 `GET /api/v1/ecosystem/tovi-chat`。
   - 手表端 [api.js](../watch-app/src/common/api.js) 已封装 `getToviChatSsoTicket()` 与 `getToviChatMeta()`，后续 Tovi Chat 启动时可直接向 Tovi Play 复用绑定身份，无需用户二次扫码配对。
2. **包名白名单保护与跨应用唤起**：
   - [rpkInstaller.js](../watch-app/src/common/rpkInstaller.js) 已将 `com.tovi.chat` 加入 `PROTECTED_PKGS` 防误删清单。
   - [xtcBridge.js](../watch-app/src/common/xtcBridge.js) 已新增 `launchToviChat()`（优先拉起 `com.tovi.chat`，自动兼容已安装的 `com.qqbot.watch`）。

---

## 3. Tovi Chat 正式落地四步路线图

1. **Phase 1 · 品牌化重塑与协议桥接**：
   - 将 `com.qqbot.watch` 分叉重构为 `com.tovi.chat`（名称 **Tovi Chat**，保留 `deflate` 压缩约 `240 KB`），接入 Tovi 统一 Dark OLED 视觉 Token 与 `tovi_watch_token` SSO 票据登录。
   - 服务端新增 `/api/watch/tovi-sso` 验签端点，通过共享 `TOVI_SSO_SECRET` 直接签发 Tovi Chat 会话 Token。
2. **Phase 2 · 媒体加速与高可用端口**：
   - 聊天图片、表情包、语音/短视频转码产物接入 **标准 443 端口** 对象存储直连（实测小天才 C++ 底层仅信任 443 端口，华东 443 签名源可达 `442+ KB/s`），避免大表情包或语音加载卡顿。
3. **Phase 3 · 移植官方级省电策略**：
   - 将 `chat/index.js` 的高频拉消息轮询升级为 **活跃态 3s → 空闲退避 12s → 息屏/onHide 立即全停** 模型，并接入 `system.battery` 低电量（≤ 20%）降频与 `system.network.getType` 离线快失败，同步使用官方参数 `aliveWhenScreenOff` 严格控制录音唤醒锁。
4. **Phase 4 · Tovi Play 商店首发与联动**：
   - 通过 Tovi Play 商店 RPK 频道上架 `com.tovi.chat` 官方通道（支持方式 3 本地直写 + `fastS3Url` 0.5 秒极速更新），并在 Tovi Play 首页/我的页面开放「Tovi Chat」快捷入口。
