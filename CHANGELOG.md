# Changelog

All notable changes to **Tovi Play** are documented in this file.

## [5.7.9] - 2026-12-31

### Added
- Automatic browser system-language detection (`zh-CN`, `zh-HK`, `en`, `ja`, `ko`) across Web V2 & V1 storefronts and login flows, plus a zero-native-control V2 topbar language picker.
- Official GitHub repository entry (`Yonyuan123/Tovi-Play`, GNU AGPL-3.0) in Watch Settings, Watch About, Web V2 Settings, and Web V1 Settings.
- Bilingual documentation (`README.md` / `README_CN.md`), GitHub Issue/PR templates, `CODE_OF_CONDUCT.md`, and automated GitHub Actions CI.

### Security
- Hardened `/api/diag/recent` to strictly require `TOVI_ADMIN_TOKEN` (returning `HTTP 403` to anonymous callers).
- Disabled HTTP redirects (`allow_redirects=False`) on the watch album JPEG transcoding proxy.
- Rotated production watch sanction HMAC verification secret (V3).

## [5.7.8] - 2026-12-31

### Fixed
- Fixed watch-side login approval popup not firing after web-initiated authorization requests; accelerated polling response across Bind, Home, Mine, and Settings pages.
- Added multi-resolution `@MEDIA` responsive layouts (`240x240`, `240x285`, `240x320`, `240x360`) for watch login approval modals.
- Upgraded Web QR camera permission cascade across V2, V1, and Admin with system-camera fallback.

## [5.7.7] - 2026-12-30

### Fixed
- Fixed check-in calendar initial blank screen and pagination/dynamic-loading conflicts.
- Expanded watch comment display up to 80 characters without premature truncation.
- Fixed file manager overflow menus, error `200`/`204` directory handling, 40-char line-wrapped editing, and automatic formatting for uploaded code drops.

## [5.7.6] - 2026-12-29

### Added
- Line-by-line text editing in the watch File Manager to stay within watch IME buffer constraints.

## [5.7.5] - 2026-12-29

### Added
- Dual-column layout fixes, per-format MD3 file icons, and OOM-safe paginated directory browsing in the watch File Manager.
