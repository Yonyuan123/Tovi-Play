# Contributing to Tovi Play

Contributions are welcome!

## Guidelines

1. **Watch App (`watch-app/`)**
   - Keep source files strictly ES5-compatible (`var`, `function`, no arrow functions, `let`/`const`, template literals, or `async`/`await`) to ensure full compatibility with RTOS QuickApp engines.
   - Verify builds before submitting a PR:
     ```bash
     node tools/build_rpk.cjs
     node tools/check_rpk.cjs dist/com.tovi.themestore.release.5.7.9.rpk
     ```
2. **Web Frontend (`server/web/`)**
   - Keep V2 (`server/web/v2/`) framework-free with Vanilla JS and CSS design tokens.
   - Check JavaScript syntax with `node --check`.
3. **Backend (`server/`)**
   - Target Python 3.10+ with `aiohttp`.
   - Keep all runtime secrets and instance URLs configurable via environment variables.

## License

All contributions are licensed under the [GNU AGPL-3.0](LICENSE) license.
