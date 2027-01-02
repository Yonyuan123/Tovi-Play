# Historical Build Provenance & SHA-256 Ledger / 历史构建溯源与完整性清单

> **Transparency Note / 透明说明**: Local filesystem creation/modification timestamps (`+08:00`) are self-attested provenance from the original development workstation rather than third-party RFC 3161 TSA timestamps. To let reviewers directly inspect the genuine multi-week evolution from the `52.93 KB` Day-1 prototype (`v1.0.0`, 7 pages) to the `420.71 KB` 37-page client (`v5.8.2`), the 4 earliest clean development tools are committed verbatim in `tools/` and all 20 key milestone `.rpk` archives (`v1.0.0` → `v5.8.2`) are published under [GitHub Releases](https://github.com/Yonyuan123/Tovi-Play/releases).

---

## 1. Earliest 4 Clean Development Files / 最早 4 个原始开发工具文件

Verify locally after cloning with `sha256sum tools/<filename>` (all 4 files are committed in this repository):

| File / 文件 | Original Created (`ctime`) | Last Modified (`mtime`) | Size / 大小 | Committed File SHA-256 |
| :--- | :--- | :--- | :---: | :--- |
| [`tools/gen_icons.py`](../tools/gen_icons.py) | `2026-12-10 20:53:00 +08:00` | `2026-12-12 17:05:03 +08:00` | `6,137 B` | `4545ce5288db51cb1eac1d432306a8897a0865a0091dedde439c69f2c49464f3` |
| [`tools/render_logo_candidates.py`](../tools/render_logo_candidates.py) | `2026-12-12 16:59:19 +08:00` | `2026-12-12 17:00:07 +08:00` | `11,254 B` | `0e5747b0485b9c994f46ec382a62bdfe58a6efe7b8362d334d3af47fc7da6321` |
| [`tools/test_v340.py`](../tools/test_v340.py) | `2026-12-14 17:45:46 +08:00` | `2026-12-14 19:47:00 +08:00` | `11,582 B` | `54960d364a65218cbddf4dc621a21baf66771dac6440a6deabe95dd4c33e946e` |
| [`tools/test_v350.py`](../tools/test_v350.py) | `2026-12-14 18:39:08 +08:00` | `2026-12-14 18:41:46 +08:00` | `11,683 B` | `9432193f8f0b73c917f9399cd9d7e7fe741e621e657fd53d9da3979b90b1cbdf` |

---

## 2. Historical `.rpk` Release Milestones (95 Total Builds: `2026-12-10` → `2027-01-02`)

Across private pre-open-source development and public releases, **95 sequential `.rpk` builds** were produced from `v1.0.0` (`52.93 KB`) to `v5.8.7` (`468.02 KB`). Key milestones and their full SHA-256 digests:

| Version / 版本 | Build Timestamp (`mtime`) | Package Size / 体积 | Full SHA-256 Digest |
| :--- | :--- | :---: | :--- |
| [`v1.0.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v1.0.0) | `2026-12-10 20:56:31 +08:00` | `54,196 B` (52.93 KB) | `62527b0adf732bfd46712ed061a3fd57365ecc103ab9aa22f1f014bf4afdfc62` |
| [`v1.1.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v1.1.0) | `2026-12-10 21:03:08 +08:00` | `66,421 B` (64.86 KB) | `b8d41891b271e44871e4ac64a452a217f117b5eca890556363507d9707b0262e` |
| [`v1.2.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v1.2.0) | `2026-12-11 11:20:07 +08:00` | `80,945 B` (79.05 KB) | `01e417fa8d2e7a144d9ba20ae8d59abd7933aa169be823d46c5ac2ddccb08c31` |
| [`v2.0.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v2.0.0) | `2026-12-12 12:33:28 +08:00` | `116,704 B` (113.97 KB) | `dabc33e53dfad3285cc4b76f0964b00b2a5472916416323e0ed28ad2321ca9bb` |
| [`v3.0.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v3.0.0) | `2026-12-12 16:48:53 +08:00` | `137,484 B` (134.26 KB) | `01a66ac48d68eaeae7d88540dc99f4d0f0fdb255bb92e5a7ab0bc4151693808c` |
| [`v3.4.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v3.4.0) | `2026-12-14 17:44:23 +08:00` | `207,860 B` (202.99 KB) | `56c7355bb5cb42e2efa598c40bfc4384d32170f9e37f79a3a2eea99af1efa34c` |
| [`v3.5.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v3.5.0) | `2026-12-14 18:38:38 +08:00` | `252,173 B` (246.26 KB) | `69c18e0814c6723f925d1b10cae0f23190fd078de1c54808c060ff767d8bfac8` |
| [`v4.5.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v4.5.0) | `2026-12-22 11:08:02 +08:00` | `696,824 B` (680.49 KB) | `d4858fbd7476e1beaaaf1837dec6523cf6bc883d8c48a214395d393109c1e1b6` |
| [`v5.0.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.0.0) | `2026-12-23 11:37:52 +08:00` | `931,738 B` (909.90 KB) | `4a1a6db28edfa639564d11a7135f362839494d1a8b367740c084c6a8fb4fe307` |
| [`v5.2.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.2.0) | `2026-12-25 15:20:02 +08:00` | `383,783 B` (374.79 KB) | `bfb8cbe2b0fa3240df5daad0196a618ba358261d490c2da1268d307c1a3cf3c4` |
| [`v5.5.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.5.0) | `2026-12-28 17:32:57 +08:00` | `394,753 B` (385.50 KB) | `6393460adc7b89517244ecd3dd6567f6384a226cfa44316de2503756bf16b650` |
| [`v5.7.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.0) | `2026-12-29 17:24:00 +08:00` | `405,909 B` (396.40 KB) | `a9a3e7ded4f6be06a58024d3e1005f57472c6415e897a17061ca70a48074596e` |
| [`v5.7.5`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.5) | `2026-12-29 18:58:14 +08:00` | `422,845 B` (412.93 KB) | `ab7f65e38d87ea081d900bdd37dc1002f5a054c6afeed82a676d064548567365` |
| [`v5.7.6`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.6) | `2026-12-29 19:11:26 +08:00` | `426,270 B` (416.28 KB) | `5bb2c39d44c0e6ae67047772aa099c67098b64e93d579d3283c934d1689dc2fd` |
| [`v5.7.7`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.7) | `2026-12-31 11:24:46 +08:00` | `428,315 B` (418.28 KB) | `3f41319a2af3bb3aa9963c09e39207c78d2cfdce6d8aed56190eb8c3f5440381` |
| [`v5.7.8`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.8) | `2026-12-31 16:45:36 +08:00` | `428,682 B` (418.63 KB) | `912d63f41f66be90ab96712fe1ebb95cdf37d386f2c53e2b44d7f759d63f1749` |
| [`v5.7.9`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.7.9) | `2026-12-31 17:43:42 +08:00` | `429,087 B` (419.03 KB) | `65aac4d18e4c887b961f939ff66ebdf0e023ee0e7b9c2bce2f0540b99f5966ae` |
| [`v5.8.0`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.0) | `2027-01-02 10:42:57 +08:00` | `427,803 B` (417.78 KB) | `68e04bf979bcff07ecbc610b0fa2c796742630209e3c4f66725842688168a1c8` |
| [`v5.8.1`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.1) | `2027-01-02 12:15:27 +08:00` | `430,121 B` (420.04 KB) | `5eddad8b392ea613e9c4d10ee3f5d4efd04658e10ebbca9f043b8ab1813a64d3` |
| [`v5.8.2`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.2) | `2027-01-02 16:01:11 +08:00` | `430,803 B` (420.71 KB) | `9720d1f5112f8eb39fea2fdefb99a982ab1d72bdf443ded5168f1bd396751d59` |
| [`v5.8.3`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.3) | `2027-01-02 17:05:30 +08:00` | `432,310 B` (422.18 KB) | `2265201d9a3bac136410c59feaaf412a7e161e03f76e3ecf5cd29f4ade176178` |
| [`v5.8.4`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.4) | `2027-01-02 17:23:40 +08:00` | `432,587 B` (422.45 KB) | `2fd4839641cf51e08add93b4766074dd77c52ed5b573f733d9088c1aac7f3c43` |
| [`v5.8.5`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.5) | `2027-01-02 18:04:50 +08:00` | `434,610 B` (424.42 KB) | `204b9e9241a2a5bfc89cf24e781e275167ed9e37e5530fae05a42d3d2b7f4acd` |
| [`v5.8.6`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.6) | `2027-01-02 20:42:00 +08:00` | `478,762 B` (467.54 KB) | `e4bd861bd48e352cad8c2da691bebda3d7d7f8d023b89ea27cd829ac4709fd1a` |
| [`v5.8.7`](https://github.com/Yonyuan123/Tovi-Play/releases/tag/v5.8.7) | `2027-01-02 21:14:00 +08:00` | `479,248 B` (468.02 KB) | `9eea0f698a9bad743af7f6afae562498aad37d44a9d1cf5ab180be998950355c` |
