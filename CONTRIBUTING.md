# Contributing to Tovi Play / 贡献指南

Contributions from the smartwatch & open-source community are warmly welcome!
欢迎智能手表与开源社区的开发者共同参与 Tovi Play 建设！

## Development Guidelines / 开发规范

1. **Watch App (`watch-app/`) / 手表端客户端**
   - Keep all source files strictly **ES5-compatible** (`var`, `function`; no arrow functions, `let`/`const`, template literals, or `async`/`await`) to guarantee compatibility with RTOS QuickApp engines.
   - 所有源码须严格保持 **ES5 语法兼容**（仅使用 `var` / `function`，禁用箭头函数、`let`/`const`、模板字符串与 `async`/`await`），以适配 RTOS 快应用引擎。
   - Verify builds before submitting a PR / 提交 PR 前请先通过打包与自检：
     ```bash
     npm install --no-save esbuild
     node tools/build_rpk.cjs
     VER=$(node -p "require('./watch-app/manifest.json').versionName")
     node tools/check_rpk.cjs "dist/com.tovi.themestore.release.${VER}.rpk"
     ```
2. **Web Frontend (`server/web/`) / 官网前端**
   - Keep V2 (`server/web/v2/`) framework-free with Vanilla JS, CSS design tokens, and self-authored UI controls.
   - V2 官网保持零框架原生 JS、CSS Design Tokens 与全自研控件，不引入浏览器原生弹窗/下拉控件。
   - Verify syntax / 校验语法：`node --check <file>`
3. **Backend (`server/`) / 服务端**
   - Target Python 3.10+ with `aiohttp`, and verify with `python -m py_compile server/*.py`.
   - Keep all runtime secrets, tokens, and instance URLs configurable via environment variables (never hardcode production credentials).
   - 所有运行密钥、令牌与实例域名必须通过环境变量配置，严禁硬编码生产凭据。

## License / 开源协议

All contributions are licensed under the **[GNU AGPL-3.0](LICENSE)** license.
所有提交的代码贡献均遵循 **[GNU AGPL-3.0](LICENSE)** 开源协议。
