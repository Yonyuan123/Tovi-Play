/* ==========================================================================
   Tovi Play 2.0 — Core Engine (v2.1: Full v1↔v2 Sync, X-Web-Session,
   Gesture Sheets, Overlay Stack, Route Guards, Badge/Emoji Helpers)
   ========================================================================== */
(function () {
  "use strict";

  const LS_WATCHES = "tovi_bound_watches_v3";
  const LS_ACTIVE = "tovi_active_watch_v3";
  const LS_V1_THEME = "tovi_md3_theme_v3";
  const LS_V1_SEED = "tovi_md3_seed_v3";
  const LS_V2_MODE = "tovi_v2_theme_mode";
  const LS_V2_ACCENT = "tovi_v2_accent";

  const ACCENT_TO_SEED = {
    emerald: "#01875F",
    vermilion: "#D84326",
    blue: "#0071E3",
    graphite: "#1D1D1F"
  };

  const CAT_LABELS = {
    all: "全部",
    dial: "表盘",
    icon: "图标",
    font: "字体",
    headframe: "头像框",
    bubble: "气泡",
    wallpaper: "壁纸",
    personal_bg: "个人背景",
    theme: "整套主题",
    diy: "DIY作品",
    rpk: "快应用"
  };

  // Aligned 100% with server/rpk_engine.py category IDs!
  const RPK_CATS = [
    { id: "all", label: "全部应用" },
    { id: "featured", label: "装机必备" },
    { id: "tool", label: "实用工具" },
    { id: "game", label: "游戏休闲" },
    { id: "media", label: "影音娱乐" },
    { id: "social", label: "社交资讯" },
    { id: "study", label: "学习效率" },
    { id: "system", label: "系统增强" },
    { id: "fav", label: "我的收藏" }
  ];

  const ICONS = {
    discover: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2"/></svg>`,
    apps: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>`,
    palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c1 0 1.8-.8 1.8-1.8 0-.4-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.2 0-1 .8-1.8 1.8-1.8H17c2.8 0 5-2.2 5-5 0-5-4.5-9-10-9z"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    studio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><line x1="20" y1="20" x2="16.4" y2="16.4"/></svg>`,
    sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3l.8 2.2L22 6l-2.2.8L19 9l-.8-2.2L16 6l2.2-.8L19 3z"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    watch: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6V3h6v3"/><path d="M9 18v3h6v-3"/></svg>`,
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    chev_left: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    chev_right: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
    heart_on: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
    bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    bookmark_on: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg>`,
    history: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    flag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    folder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
    coin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 2-5 2-5 4.5a2.5 2.5 0 0 0 5 0"/><line x1="12" y1="6.5" x2="12" y2="17.5"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    swap: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
    qr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zm4 4h3v3h-3zm-4 3h2m2-7h3"/></svg>`,
    help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    smile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`,
    link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
    external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
    chev_down: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    minus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
    eye_off: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.2 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.2 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
    badge_official: `<svg viewBox="0 0 24 24"><path d="m12 2 2.2 1.9 2.9-.3 1.1 2.7 2.7 1.1-.3 2.9L22.5 12l-1.9 2.2.3 2.9-2.7 1.1-1.1 2.7-2.9-.3L12 22.5l-2.2-1.9-2.9.3-1.1-2.7-2.7-1.1.3-2.9L1.5 12l1.9-2.2-.3-2.9 2.7-1.1 1.1-2.7 2.9.3L12 2Z" fill="currentColor"/><path d="m8.8 12.3 2.2 2.2 4.5-4.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    badge_core: `<svg viewBox="0 0 24 24"><path d="M12 2.4 19.6 5.6v6c0 4.8-3.2 8.9-7.6 10-4.4-1.1-7.6-5.2-7.6-10v-6L12 2.4Z" fill="currentColor"/><path d="m8.8 12.2 2.2 2.2 4.4-4.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    badge_dev: `<svg viewBox="0 0 24 24"><path d="M12 2.5 20.2 7.2v9.6L12 21.5 3.8 16.8V7.2L12 2.5Z" fill="currentColor"/><path d="m8.8 12.2 2.2 2.2 4.4-4.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    badge_creator: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="currentColor"/><path d="m8.8 12.2 2.2 2.2 4.4-4.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  };

  // Exact 100 Google Noto Unicode emojis aligned 1:1 with watch-app/src/common/emoji.js & V1 emoji_picker.js
  const EMOJI_LIST = [
    ["😀","大笑"],["😄","开心"],["😁","嘻嘻"],["😂","笑哭"],["🤣","笑翻"],["😊","微笑"],["😇","天使"],["😉","眨眼"],["😍","花痴"],["🥰","喜爱"],
    ["😘","飞吻"],["😋","美味"],["😜","调皮"],["🤪","滑稽"],["😎","酷"],["🤩","星星眼"],["🥳","庆祝"],["😏","得意"],["🤔","思考"],["🤨","疑惑"],
    ["😐","无语"],["🙄","翻白眼"],["😌","安心"],["😴","困了"],["😷","口罩"],["🤒","发烧"],["🤯","震撼"],["😳","脸红"],["🥺","恳求"],["😢","流泪"],
    ["😭","大哭"],["😱","尖叫"],["😡","生气"],["🤬","怒骂"],["😈","小恶魔"],["👻","幽灵"],["💀","骷髅"],["💩","便便"],["👍","点赞"],["👎","踩"],
    ["👏","鼓掌"],["🙏","感谢"],["💪","加油"],["👌","OK"],["✌️","耶"],["🤝","握手"],["❤️","红心"],["💔","心碎"],["🔥","火热"],["✨","闪耀"],
    ["💯","满分"],["🎉","拉花"],["🏆","奖杯"],["🎮","游戏"],["🎵","音乐"],["⌚","手表"],["🥹","感动"],["🤗","抱抱"],["🫣","偷看"],["🫡","敬礼"],
    ["🫠","融化"],["🤫","嘘"],["🤭","捂嘴笑"],["🤤","流口水"],["🥵","好热"],["🥶","好冷"],["🥱","哈欠"],["😤","傲娇"],["🤡","小丑"],["🤖","机器人"],
    ["👾","像素怪"],["👋","挥手"],["🙌","举双手"],["🫶","比心"],["🤞","好运"],["🤙","666手势"],["👀","围观"],["👑","皇冠"],["💎","钻石"],["🐱","猫猫"],
    ["🐶","狗狗"],["🐼","熊猫"],["🦊","小狐狸"],["🐸","青蛙"],["🐧","企鹅"],["🌸","樱花"],["🌈","彩虹"],["☀️","太阳"],["🌙","月亮"],["⭐","星星"],
    ["⚡","闪电"],["❄️","雪花"],["🍉","西瓜"],["🍰","蛋糕"],["🧋","奶茶"],["🚀","火箭"],["🎁","礼物"],["💡","灵感"],["🎧","耳机"],["🎨","绘画"]
  ].map(([ch, label], idx) => {
    const code = idx < 10 ? "0" + idx : String(idx);
    const bare = ch.replace(/\uFE0F/g, "");
    return { idx, code, ch, bare, label, src: `/assets/emoji/e${code}.png` };
  });

  const EMOJI_BY_CH = Object.create(null);
  EMOJI_LIST.forEach((e) => {
    EMOJI_BY_CH[e.ch] = e;
    if (e.bare && e.bare !== e.ch) EMOJI_BY_CH[e.bare] = e;
  });

  const state = {
    watches: [],
    activeToken: "",
    profile: null,
    favorites: [],
    unreadCount: 0,
    credits: 0,
    unlockedWorks: [],
    suspension: null,
    suspensionRendered: false,
    meta: null,
    route: "#/discover",
    routeSeq: 0,
    internalNavDepth: 0,
    scrollMap: {},
    lbImages: [],
    lbIdx: 0,
    lbZoom: false
  };

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderTextWithEmoji(raw) {
    // Normalize legacy [e00]..[e99] shortcodes AND render all 100 watch-native Unicode Noto emojis as crisp PNGs
    const str = String(raw === undefined || raw === null ? "" : raw).replace(/\[e(\d{2})\]/g, (m, num) => {
      const n = Number(num);
      return (n >= 0 && n < EMOJI_LIST.length) ? EMOJI_LIST[n].ch : m;
    });
    let out = "";
    let buf = "";
    const n = str.length;
    let i = 0;
    while (i < n) {
      let hit = null;
      let step = 1;
      if (i + 2 <= n && EMOJI_BY_CH[str.slice(i, i + 2)]) {
        hit = EMOJI_BY_CH[str.slice(i, i + 2)];
        step = 2;
      } else if (i + 3 <= n && EMOJI_BY_CH[str.slice(i, i + 3)]) {
        hit = EMOJI_BY_CH[str.slice(i, i + 3)];
        step = 3;
      } else if (EMOJI_BY_CH[str.charAt(i)]) {
        hit = EMOJI_BY_CH[str.charAt(i)];
        step = (i + 1 < n && str.charCodeAt(i + 1) === 0xFE0F) ? 2 : 1;
      }
      if (hit) {
        if (buf) { out += esc(buf); buf = ""; }
        out += `<img class="v2-cmt-emoji" src="${hit.src}" alt="${esc(hit.ch)}" title="${esc(hit.label)}" loading="lazy" />`;
        i += step;
      } else {
        buf += str.charAt(i);
        i += 1;
      }
    }
    if (buf) out += esc(buf);
    return out;
  }

  function insertAtCursor(inp, str) {
    if (!inp) return;
    const val = String(inp.value || "");
    const start = typeof inp.selectionStart === "number" ? inp.selectionStart : val.length;
    const end = typeof inp.selectionEnd === "number" ? inp.selectionEnd : val.length;
    const maxL = Number(inp.getAttribute("maxlength") || 0);
    const next = val.slice(0, start) + str + val.slice(end);
    if (maxL > 0 && next.length > maxL) {
      toast(`已达最大字数限制 (${maxL} 字)`);
      return;
    }
    inp.value = next;
    try {
      inp.focus();
      const pos = start + str.length;
      inp.setSelectionRange(pos, pos);
    } catch (_) {}
    inp.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function buildEmojiPickerHtml() {
    return EMOJI_LIST.map((e) =>
      `<button type="button" class="v2-emoji-btn" data-em="${esc(e.ch)}" title="${esc(e.label)}"><img src="${e.src}" alt="${esc(e.ch)}" loading="lazy" /></button>`
    ).join("");
  }

  function bindEmojiPicker(toggleBtn, panelEl, inputEl) {
    if (!toggleBtn || !panelEl || !inputEl) return;
    toggleBtn.onclick = () => panelEl.classList.toggle("hidden");
    panelEl.querySelectorAll("[data-em]").forEach((b) => {
      b.onclick = () => insertAtCursor(inputEl, b.dataset.em || "");
    });
  }

  function copyText(text, okMsg) {
    const s = String(text || "");
    if (!s) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s).then(() => toast(okMsg || "已复制到剪贴板")).catch(() => toast(s));
    } else {
      try {
        const ta = document.createElement("textarea");
        ta.value = s;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        toast(okMsg || "已复制到剪贴板");
      } catch (_) {
        toast(s);
      }
    }
  }

  function icon(name, size) {
    const svg = ICONS[name] || ICONS.apps;
    const st = size ? ` style="width:${size}px;height:${size}px"` : "";
    return `<span class="v2-ic"${st}>${svg}</span>`;
  }

  function mountIcons(root) {
    (root || document).querySelectorAll("[data-ic]").forEach((el) => {
      const name = el.getAttribute("data-ic");
      if (ICONS[name]) el.innerHTML = ICONS[name];
    });
  }

  function fmtSize(bytes, fallbackKb) {
    const n = Number(bytes || 0);
    if (n >= 1048576) return (n / 1048576).toFixed(2) + " MB";
    if (n > 0) return Math.max(1, Math.round(n / 1024)) + " KB";
    const kb = Number(fallbackKb || 0);
    if (kb >= 1024) return (kb / 1024).toFixed(2) + " MB";
    return kb > 0 ? kb + " KB" : "—";
  }

  function fmtNum(n) {
    const v = Number(n || 0);
    if (v >= 10000) return (v / 10000).toFixed(1) + "万";
    return String(v);
  }

  function fmtTs(ts) {
    const n = Number(ts || 0);
    if (!n) return "";
    const d = new Date(n > 1e12 ? n : n * 1000);
    const pad = (x) => (x < 10 ? "0" + x : String(x));
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function normalizeTok(tok) {
    return String(tok || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  }

  function formatTok(tok) {
    const t = normalizeTok(tok);
    return t.length === 8 ? t.slice(0, 4) + "-" + t.slice(4) : t;
  }

  // Global image fallback (S3 / Relay; NEVER replace user avatars with Tovi Play Logo!)
  document.addEventListener("error", (ev) => {
    const t = ev && ev.target;
    if (!t || t.tagName !== "IMG") return;
    const fb = t.dataset && t.dataset.fb;
    if (fb && !t.dataset.fbUsed && t.src !== fb) {
      t.dataset.fbUsed = "1";
      t.src = fb;
      return;
    }
    if (t.dataset && t.dataset.avatar === "1") {
      // Gracefully fall back to default user silhouette avatar (matches Classic V1)
      t.style.display = "none";
      const wrap = t.closest(".v2-av-wrap");
      if (wrap && !wrap.querySelector(".v2-av-default")) {
        const span = document.createElement("span");
        span.className = "v2-av-default";
        span.innerHTML = ICONS.user;
        wrap.insertBefore(span, wrap.firstChild);
      }
      return;
    }
    if (t.classList && t.classList.contains("v2-hf-overlay")) {
      t.style.display = "none";
      return;
    }
    if (!t.dataset.logoFb && !t.src.includes("/assets/logo") && !t.src.includes("/assets/emoji/")) {
      t.dataset.logoFb = "1";
      t.src = "/assets/logo_128.png";
    }
  }, true);

  // ==================== FULL v1 ↔ v2 SHARED SESSION & WATCH SYNC ====================
  function safeLsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function safeLsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }

  function loadWatchesLocal() {
    try {
      const raw = JSON.parse(safeLsGet(LS_WATCHES) || "[]");
      state.watches = Array.isArray(raw)
        ? raw.filter((w) => w && w.token).map((w) => Object.assign({}, w, { token: normalizeTok(w.token) }))
        : [];
    } catch (_) {
      state.watches = [];
    }
    const savedActive = normalizeTok(safeLsGet(LS_ACTIVE) || "");
    if (savedActive && state.watches.some((w) => w.token === savedActive)) {
      state.activeToken = savedActive;
    } else {
      state.activeToken = state.watches[0] ? state.watches[0].token : "";
    }
  }

  function saveWatchesLocal() {
    try {
      localStorage.setItem(LS_WATCHES, JSON.stringify(state.watches));
      localStorage.setItem(LS_ACTIVE, state.activeToken || "");
    } catch (_) {}
  }

  function getActiveWatch() {
    if (!state.activeToken) return null;
    return state.watches.find((w) => w.token === state.activeToken) || null;
  }

  function upsertWatch(watchObj, sessionToken) {
    if (!watchObj) return;
    const tok = normalizeTok(typeof watchObj === "string" ? watchObj : (watchObj.token || ""));
    if (!tok) return;
    const idx = state.watches.findIndex((w) => w.token === tok);
    const prev = idx >= 0 ? state.watches[idx] : {};
    const merged = Object.assign(
      {},
      prev,
      typeof watchObj === "object" ? watchObj : {},
      {
        token: tok,
        alias: (typeof watchObj === "object" && watchObj.alias) || prev.alias || "我的手表"
      }
    );
    if (sessionToken) merged.sessionToken = String(sessionToken);
    if (idx >= 0) state.watches[idx] = merged;
    else state.watches.push(merged);
    state.activeToken = tok;
    saveWatchesLocal();
  }

  async function logoutWatch(tok) {
    const clean = normalizeTok(tok || state.activeToken);
    if (!clean) return;
    const rec = state.watches.find((w) => w.token === clean);
    try {
      const hdr = { "X-Tovi-Client": "web", "X-Watch-Token": clean, "Content-Type": "application/json" };
      if (rec && rec.sessionToken) hdr["X-Web-Session"] = rec.sessionToken;
      await fetch("/api/v1/watch/logout", {
        method: "POST",
        headers: hdr,
        credentials: "same-origin",
        body: JSON.stringify({ token: clean, sessionToken: (rec && rec.sessionToken) || "" })
      });
    } catch (_) {}
    state.watches = state.watches.filter((w) => w.token !== clean);
    if (state.activeToken === clean) {
      state.activeToken = state.watches[0] ? state.watches[0].token : "";
    }
    saveWatchesLocal();
    if (!state.activeToken) {
      state.profile = null;
      state.favorites = [];
      state.unreadCount = 0;
      state.credits = 0;
      state.unlockedWorks = [];
      state.suspension = null;
      state.suspensionRendered = false;
    }
  }

  function isAuthed() {
    return Boolean(state.activeToken);
  }

  function authHeaders(extra) {
    const h = Object.assign({ "X-Tovi-Client": "web" }, extra || {});
    if (state.activeToken) {
      h["X-Watch-Token"] = state.activeToken;
      const aw = getActiveWatch();
      if (aw && aw.sessionToken) h["X-Web-Session"] = aw.sessionToken;
    }
    if (window.ToviI18n && typeof window.ToviI18n.getRequestLang === "function") {
      const rl = window.ToviI18n.getRequestLang();
      if (rl && !h["X-Tovi-Lang"]) h["X-Tovi-Lang"] = rl;
    }
    return h;
  }

  async function api(url, opts) {
    opts = opts || {};
    const headers = authHeaders(opts.headers);
    if (opts.body && !(opts.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    try {
      const res = await fetch(url, Object.assign({}, opts, { headers, credentials: "same-origin" }));
      const txt = await res.text();
      let data = {};
      try { data = txt ? JSON.parse(txt) : {}; } catch (_) { data = { ok: false, error: txt.slice(0, 140) || "响应解析失败" }; }
      if (data && (data.accountSuspended || data.code === "ACCOUNT_SUSPENDED")) {
        state.suspension = data.suspension || data;
        if (!state.suspensionRendered && window.ToviV2 && window.ToviV2.social && window.ToviV2.social.renderSuspendedView) {
          state.suspensionRendered = true;
          window.ToviV2.social.renderSuspendedView(state.suspension);
        }
      }
      if (res.status === 401 && data && data.requireAuth && state.activeToken) {
        toast(data.error || "登录会话已过期，请重新验证手表账号");
        if (window.ToviV2 && window.ToviV2.social && window.ToviV2.social.openLoginSheet) {
          window.ToviV2.social.openLoginSheet();
        }
      }
      return { status: res.status, ok: res.ok && data.ok !== false, data };
    } catch (e) {
      return { status: 0, ok: false, data: { ok: false, error: "网络连接失败，请稍后重试" } };
    }
  }

  // ==================== TWO-WAY THEME & SEED SYNC ====================
  function applyTheme(mode, accent) {
    const m = mode || safeLsGet(LS_V2_MODE) || "light";
    const ac = accent || safeLsGet(LS_V2_ACCENT) || "emerald";
    safeLsSet(LS_V2_MODE, m);
    safeLsSet(LS_V2_ACCENT, ac);
    safeLsSet("tovi_v2_theme_ts", String(Date.now()));
    let dark = false;
    if (m === "system") {
      dark = Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    } else {
      dark = m === "dark";
    }
    // Sync back to v1 localStorage so Classic v1 immediately matches!
    safeLsSet(LS_V1_THEME, dark ? "dark" : "light");
    if (ACCENT_TO_SEED[ac]) safeLsSet(LS_V1_SEED, ACCENT_TO_SEED[ac]);

    const html = document.documentElement;
    html.setAttribute("data-theme", dark ? "dark" : "light");
    html.setAttribute("data-accent", ac);
    const tc = document.getElementById("v2-theme-color");
    if (tc) tc.setAttribute("content", dark ? "#0A0B0E" : "#F5F5F7");
    document.querySelectorAll("iframe.v2-embed-frame").forEach((fr) => {
      try { fr.contentWindow.postMessage({ type: "tovi_theme", dark }, "*"); } catch (_) {}
    });
  }

  function getReadPrefs() {
    try {
      return Object.assign({ fontScale: "std", compactGrid: false }, JSON.parse(localStorage.getItem("tovi_web_read_prefs_v5") || "{}"));
    } catch (_) {
      return { fontScale: "std", compactGrid: false };
    }
  }

  function applyReadPrefs() {
    const p = getReadPrefs();
    const html = document.documentElement;
    html.classList.toggle("v2-font-relaxed", p.fontScale === "relaxed");
    html.classList.toggle("v2-font-large", p.fontScale === "large");
    html.classList.toggle("v2-compact-grid", Boolean(p.compactGrid));
  }

  function saveReadPrefs(p) {
    try { localStorage.setItem("tovi_web_read_prefs_v5", JSON.stringify(p || {})); } catch (_) {}
    applyReadPrefs();
  }
  applyReadPrefs();

  function getThemePrefs() {
    return {
      mode: safeLsGet(LS_V2_MODE) || (document.documentElement.getAttribute("data-theme") || "light"),
      accent: safeLsGet(LS_V2_ACCENT) || "emerald",
      isDark: document.documentElement.getAttribute("data-theme") === "dark"
    };
  }

  // Multi-tab / iframe real-time sync listener
  window.addEventListener("storage", (ev) => {
    if (!ev || !ev.key) return;
    if (ev.key === LS_WATCHES || ev.key === LS_ACTIVE) {
      loadWatchesLocal();
      refreshSession().then(() => {
        if (window.location.hash) {
          window.dispatchEvent(typeof HashChangeEvent === "function" ? new HashChangeEvent("hashchange") : new Event("hashchange"));
        }
      });
    } else if (ev.key === LS_V1_THEME && (ev.newValue === "dark" || ev.newValue === "light")) {
      safeLsSet(LS_V2_MODE, ev.newValue);
      document.documentElement.setAttribute("data-theme", ev.newValue);
    }
  });

  // Reload active V2 view on language switch so backend X-Tovi-Lang middleware refreshes dynamic JSON content
  window.addEventListener("tovi:langchange", () => {
    if (window.__TOVI_V2_BOOTED__ && window.location.hash) {
      window.dispatchEvent(typeof HashChangeEvent === "function" ? new HashChangeEvent("hashchange") : new Event("hashchange"));
    }
  });

  function switchToClassicV1() {
    document.cookie = "tovi_ui_ver=v1; path=/; max-age=31536000; SameSite=Lax";
    toast("正在切回经典旧版…");
    setTimeout(() => { window.location.href = "/?ui=v1"; }, 160);
  }

  function toast(msg, ms) {
    const root = document.getElementById("v2-toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "v2-toast";
    el.textContent = String(msg || "");
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px) scale(0.96)";
      el.style.transition = "opacity 180ms var(--ease-out), transform 180ms var(--ease-out)";
      setTimeout(() => el.remove(), 200);
    }, ms || 2600);
  }

  // ==================== OVERLAY STACK + DRAG-TO-DISMISS + FOCUS RESTORE ====================
  let _sheetOpen = false;
  let _sheetOnClose = null;
  let _sheetPrevFocus = null;
  let _drawerOpen = false;
  let _drawerPrevFocus = null;
  let _lbOpen = false;

  function syncScrollLock() {
    document.body.style.overflow = (_sheetOpen || _drawerOpen || _lbOpen) ? "hidden" : "";
  }

  function attachSheetDrag(sh) {
    const handle = sh.querySelector(".v2-sheet-handle");
    const head = sh.querySelector(".v2-sheet-head");
    const dragTarget = handle || head;
    if (!dragTarget || window.innerWidth >= 640) return;
    let startY = 0, dy = 0, dragging = false;
    dragTarget.addEventListener("touchstart", (e) => {
      if (!e.touches || !e.touches[0]) return;
      startY = e.touches[0].clientY;
      dy = 0;
      dragging = true;
      sh.classList.add("dragging");
    }, { passive: true });
    dragTarget.addEventListener("touchmove", (e) => {
      if (!dragging || !e.touches || !e.touches[0]) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      sh.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    const finish = () => {
      if (!dragging) return;
      dragging = false;
      sh.classList.remove("dragging");
      sh.style.transform = "";
      if (dy > 96) closeSheet();
    };
    dragTarget.addEventListener("touchend", finish);
    dragTarget.addEventListener("touchcancel", finish);
  }

  function openSheet(opts) {
    opts = opts || {};
    if (_sheetOnClose) { try { _sheetOnClose(); } catch (_) {} _sheetOnClose = null; }
    const bd = document.getElementById("v2-sheet-backdrop");
    const sh = document.getElementById("v2-sheet");
    if (!bd || !sh) return;
    _sheetPrevFocus = document.activeElement;
    _sheetOnClose = typeof opts.onClose === "function" ? opts.onClose : null;
    sh.classList.toggle("wide", Boolean(opts.wide));
    sh.innerHTML = `
      <div class="v2-sheet-handle"></div>
      <div class="v2-sheet-head">
        <div class="v2-sheet-title">${esc(opts.title || "")}</div>
        <button type="button" class="v2-icon-btn" id="v2-sheet-x" aria-label="关闭">${icon("close")}</button>
      </div>
      <div class="v2-sheet-body">${opts.bodyHtml || ""}</div>
      ${opts.footHtml ? `<div class="v2-sheet-foot">${opts.footHtml}</div>` : ""}
    `;
    const xBtn = sh.querySelector("#v2-sheet-x");
    if (xBtn) xBtn.onclick = closeSheet;
    bd.onclick = closeSheet;
    bd.classList.add("open");
    sh.classList.add("open");
    sh.setAttribute("aria-hidden", "false");
    _sheetOpen = true;
    syncScrollLock();
    attachSheetDrag(sh);
    if (window.ToviV2 && window.ToviV2.ui) window.ToviV2.ui.mountAll(sh);
    if (typeof opts.onMount === "function") opts.onMount(sh);
  }

  function closeSheet() {
    if (!_sheetOpen) return;
    if (_sheetOnClose) { try { _sheetOnClose(); } catch (_) {} _sheetOnClose = null; }
    const bd = document.getElementById("v2-sheet-backdrop");
    const sh = document.getElementById("v2-sheet");
    if (bd) bd.classList.remove("open");
    if (sh) {
      sh.classList.remove("open");
      sh.style.transform = "";
      sh.setAttribute("aria-hidden", "true");
    }
    _sheetOpen = false;
    syncScrollLock();
    if (_sheetPrevFocus && _sheetPrevFocus.focus) { try { _sheetPrevFocus.focus(); } catch (_) {} }
    _sheetPrevFocus = null;
  }

  function confirm(title, msg, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; resolve(v); } };
      openSheet({
        title: title || "操作确认",
        bodyHtml: `<p style="margin:0;font-size:14.5px;line-height:1.65;color:var(--ink-secondary);white-space:pre-line;">${esc(msg || "")}</p>`,
        footHtml: `
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cfm-no">${esc(opts.cancelText || "取消")}</button>
          <button type="button" class="v2-btn ${opts.danger ? "v2-btn-danger" : "v2-btn-primary"} v2-btn-sm" id="v2-cfm-ok">${esc(opts.okText || "确认")}</button>
        `,
        onClose: () => done(false),
        onMount: (sh) => {
          sh.querySelector("#v2-cfm-no").onclick = () => { closeSheet(); done(false); };
          sh.querySelector("#v2-cfm-ok").onclick = () => { done(true); closeSheet(); };
        }
      });
    });
  }

  function openDrawer(opts) {
    opts = opts || {};
    const bd = document.getElementById("v2-drawer-backdrop");
    const dr = document.getElementById("v2-drawer");
    if (!bd || !dr) return;
    _drawerPrevFocus = document.activeElement;
    dr.classList.toggle("bottom-mobile", Boolean(opts.bottomMobile));
    dr.innerHTML = opts.bodyHtml || "";
    bd.onclick = closeDrawer;
    bd.classList.add("open");
    dr.classList.add("open");
    dr.setAttribute("aria-hidden", "false");
    _drawerOpen = true;
    syncScrollLock();
    if (window.ToviV2 && window.ToviV2.ui) window.ToviV2.ui.mountAll(dr);
    if (typeof opts.onMount === "function") opts.onMount(dr);
  }

  function closeDrawer() {
    if (!_drawerOpen) return;
    const bd = document.getElementById("v2-drawer-backdrop");
    const dr = document.getElementById("v2-drawer");
    if (bd) bd.classList.remove("open");
    if (dr) {
      dr.classList.remove("open");
      dr.setAttribute("aria-hidden", "true");
    }
    _drawerOpen = false;
    syncScrollLock();
    if (_drawerPrevFocus && _drawerPrevFocus.focus) { try { _drawerPrevFocus.focus(); } catch (_) {} }
    _drawerPrevFocus = null;
  }

  function closeTopOverlay() {
    if (_lbOpen) { closeLightbox(); return true; }
    if (_sheetOpen) { closeSheet(); return true; }
    if (_drawerOpen) { closeDrawer(); return true; }
    return false;
  }

  // Sticky Install Bar (collision-free with Toast)
  function showStickyBar(html, onMount) {
    const el = document.getElementById("v2-sticky-bar");
    if (!el) return;
    el.innerHTML = `<div class="v2-sticky-inner">${html}</div>`;
    el.classList.add("show");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("v2-sticky-active");
    if (typeof onMount === "function") onMount(el);
  }

  function hideStickyBar() {
    const el = document.getElementById("v2-sticky-bar");
    if (!el) return;
    el.classList.remove("show");
    el.setAttribute("aria-hidden", "true");
    document.body.classList.remove("v2-sticky-active");
  }

  // Lightbox with Keyboard Arrows & Touch Swipe
  function showLb(idx) {
    const list = state.lbImages || [];
    if (!list.length) return;
    state.lbIdx = ((idx % list.length) + list.length) % list.length;
    state.lbZoom = false;
    const cur = list[state.lbIdx];
    const url = typeof cur === "string" ? cur : (cur.webUrl || cur.watchUrl || cur.thumbUrl || "");
    const img = document.getElementById("v2-lb-img");
    const cnt = document.getElementById("v2-lb-counter");
    const dl = document.getElementById("v2-lb-dl");
    if (img) {
      img.src = url;
      img.style.transform = "scale(1)";
    }
    if (cnt) cnt.textContent = `${state.lbIdx + 1} / ${list.length}`;
    if (dl) dl.href = url;
    const prev = document.getElementById("v2-lb-prev");
    const next = document.getElementById("v2-lb-next");
    if (prev) prev.classList.toggle("hidden", list.length <= 1);
    if (next) next.classList.toggle("hidden", list.length <= 1);
  }

  function openLightbox(images, startIdx) {
    if (!images || !images.length) return;
    state.lbImages = images;
    const lb = document.getElementById("v2-lightbox");
    if (!lb) return;
    lb.classList.remove("hidden");
    lb.setAttribute("aria-hidden", "false");
    _lbOpen = true;
    syncScrollLock();
    showLb(Number(startIdx || 0));
  }

  function closeLightbox() {
    if (!_lbOpen) return;
    const lb = document.getElementById("v2-lightbox");
    if (lb) {
      lb.classList.add("hidden");
      lb.setAttribute("aria-hidden", "true");
    }
    _lbOpen = false;
    syncScrollLock();
  }

  function initLightboxEvents() {
    const c = document.getElementById("v2-lb-close");
    const p = document.getElementById("v2-lb-prev");
    const n = document.getElementById("v2-lb-next");
    const img = document.getElementById("v2-lb-img");
    const stg = document.getElementById("v2-lb-stage");
    if (c) c.onclick = closeLightbox;
    if (p) p.onclick = () => showLb(state.lbIdx - 1);
    if (n) n.onclick = () => showLb(state.lbIdx + 1);
    if (img) {
      img.onclick = (e) => {
        e.stopPropagation();
        state.lbZoom = !state.lbZoom;
        img.style.transform = state.lbZoom ? "scale(1.65)" : "scale(1)";
      };
    }
    if (stg) {
      stg.onclick = (e) => { if (e.target === stg) closeLightbox(); };
      let tx = 0;
      stg.addEventListener("touchstart", (e) => { if (e.touches && e.touches[0]) tx = e.touches[0].clientX; }, { passive: true });
      stg.addEventListener("touchend", (e) => {
        if (!e.changedTouches || !e.changedTouches[0] || state.lbImages.length <= 1) return;
        const dx = e.changedTouches[0].clientX - tx;
        if (Math.abs(dx) > 48) showLb(state.lbIdx + (dx < 0 ? 1 : -1));
      });
    }
    document.addEventListener("keydown", (e) => {
      if (!_lbOpen) return;
      if (e.key === "ArrowLeft") showLb(state.lbIdx - 1);
      else if (e.key === "ArrowRight") showLb(state.lbIdx + 1);
    });
  }

  // Canonical User Avatar + Golden-Ratio Concentric Headframe Renderer (NEVER uses Tovi Play Logo for normal users!)
  function renderAvatar(opts) {
    opts = opts || {};
    const size = Math.max(20, Number(opts.size || 36));
    const url = String(opts.url || "").trim();
    const fb = String(opts.fallback || "").trim();
    const hf = String(opts.headframeUrl || "").trim();
    const extraCls = opts.cls ? ` ${esc(opts.cls)}` : "";
    const hasHfCls = hf ? " has-hf" : "";
    const icSz = Math.max(13, Math.round(size * 0.52));
    const inner = url
      ? `<img class="v2-av-img" data-avatar="1" src="${esc(url)}"${fb ? ` data-fb="${esc(fb)}"` : ""} loading="lazy" alt="${esc(opts.alt || "")}" />`
      : `<span class="v2-av-default" aria-hidden="true">${icon("user", icSz)}</span>`;
    const hfImg = hf ? `<img class="v2-hf-overlay" src="${esc(hf)}" loading="lazy" alt="" />` : "";
    return `<span class="v2-av-wrap${hasHfCls}${extraCls}" style="--av-sz:${size}px;width:${size}px;height:${size}px;">${inner}${hfImg}</span>`;
  }

  // Verified Certification Badge Renderer (100% authentic 4-tier SVG emblem LOGOs matching V1 icons.js!)
  function renderVBadge(badge, compact) {
    if (!badge) return "";
    const tierNum = Number(badge.tier || 0);
    const code = String(badge.code || badge.icon || badge.level || badge.color || "").toLowerCase();
    const label = String(badge.label || badge.shortLabel || badge.name || "").trim();
    if (!label && !tierNum && !code) return "";
    let cls = "purple";
    let icName = "badge_creator";
    let defLbl = "优质创作者认证";
    if (tierNum === 1 || code.includes("official") || code.includes("gold")) {
      cls = "gold"; icName = "badge_official"; defLbl = "官方认证";
    } else if (tierNum === 2 || code.includes("core") || code.includes("blue")) {
      cls = "blue"; icName = "badge_core"; defLbl = "核心认证";
    } else if (tierNum === 3 || code.includes("dev") || code.includes("green")) {
      cls = "green"; icName = "badge_dev"; defLbl = "认证开发者";
    }
    const title = String(badge.desc || label || defLbl);
    if (compact) {
      return `<span class="v2-vbadge ${cls} is-compact" title="${esc(title)}"><span class="v2-vb-ic">${ICONS[icName]}</span></span>`;
    }
    return `<span class="v2-vbadge ${cls}" title="${esc(title)}"><span class="v2-vb-ic">${ICONS[icName]}</span><span>${esc(label || defLbl)}</span></span>`;
  }

  // Unified Full PRC Legal Center Cache & Instant Sheet Opener (All 10 Official Documents)
  let _legalCache = null;
  async function fetchLegalAll() {
    if (_legalCache) return _legalCache;
    const { ok, data } = await api("/api/v1/legal/all");
    if (ok && data && Array.isArray(data.documents) && data.documents.length) {
      _legalCache = data;
      return data;
    }
    return null;
  }

  function renderLegalDocBodyHtml(doc, meta) {
    if (!doc) return `<div class="v2-empty">未找到对应法律文件</div>`;
    const secs = Array.isArray(doc.sections) ? doc.sections : [];
    return `
      <div class="v2-legal-doc-head">
        <h3 style="margin:0 0 6px;font-size:18px;font-weight:800;letter-spacing:-0.02em;">${esc(doc.title || "")}</h3>
        <div style="font-size:12px;color:var(--ink-tertiary);">版本：v${esc((meta && meta.version) || "5.2.0")} · 生效与修订日期：${esc((meta && meta.updatedAt) || "2026-12-25")} · 适用法律：中华人民共和国现行法律</div>
        ${doc.summary ? `<div class="v2-legal-summary">${esc(doc.summary)}</div>` : ""}
      </div>
      <div class="v2-legal-sections">
        ${secs.map((s) => `
          <section class="v2-legal-sec">
            <h4>${esc(s.heading || s.title || "")}</h4>
            <div class="v2-legal-prose">${esc(s.body || s.content || "")}</div>
          </section>
        `).join("")}
      </div>
    `;
  }

  async function openLegal(docId, opts) {
    opts = opts || {};
    const data = await fetchLegalAll();
    const docs = (data && data.documents) || [];
    if (!docs.length) {
      toast("法律协议加载失败，请稍后重试");
      return;
    }
    let curId = (docId && docs.some((d) => d.id === docId)) ? docId : docs[0].id;
    openSheet({
      title: `Tovi Play 法律与合规中心（共 ${docs.length} 份）`,
      wide: true,
      bodyHtml: `
        <div class="v2-chip-row" id="v2-leg-sheet-tabs" style="margin-bottom:14px;">
          ${docs.map((d) => `<button type="button" class="v2-chip ${d.id === curId ? "active" : ""}" data-lid="${esc(d.id)}">${esc(d.shortTitle || d.title)}</button>`).join("")}
        </div>
        <div id="v2-leg-sheet-pane"></div>
      `,
      footHtml: `
        <a href="#/legal/${encodeURIComponent(curId)}" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-leg-full-go">全屏阅读中心</a>
        ${opts.onAgree ? `<button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-leg-agree-go">我已完整阅读并同意</button>` : `<button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-leg-ok-go">我知道了</button>`}
      `,
      onMount: (sh) => {
        const pane = sh.querySelector("#v2-leg-sheet-pane");
        const fullGo = sh.querySelector("#v2-leg-full-go");
        function draw() {
          const doc = docs.find((d) => d.id === curId) || docs[0];
          sh.querySelectorAll("[data-lid]").forEach((b) => b.classList.toggle("active", b.dataset.lid === curId));
          if (fullGo) fullGo.href = `#/legal/${encodeURIComponent(curId)}`;
          pane.innerHTML = renderLegalDocBodyHtml(doc, data);
        }
        sh.querySelectorAll("[data-lid]").forEach((b) => { b.onclick = () => { curId = b.dataset.lid; draw(); }; });
        if (fullGo) fullGo.onclick = closeSheet;
        const okBtn = sh.querySelector("#v2-leg-ok-go");
        if (okBtn) okBtn.onclick = closeSheet;
        const agBtn = sh.querySelector("#v2-leg-agree-go");
        if (agBtn) agBtn.onclick = () => { closeSheet(); if (typeof opts.onAgree === "function") opts.onAgree(); };
        draw();
      }
    });
  }

  // Reusable Google Play Card (with comfortable subtle stagger index --i)
  function renderAppCard(it, idx, opts) {
    opts = opts || {};
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    const img = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
    const fb = it.previewUrlFallback || "";
    const rating = Number(it.ratingCount || 0) > 0 ? Number(it.ratingAvg || 0).toFixed(1) : "";
    const price = Number(it.creditPrice || 0);
    const risk = (it.compatSummary && it.compatSummary.riskLevel === "high");
    const badgeHtml = risk
      ? `<span class="v2-card-badge warn">注意兼容</span>`
      : (it.featured ? `<span class="v2-card-badge">精选</span>` : "");
    const priceHtml = price > 0
      ? `<span class="v2-card-badge credit">${price} Credit</span>`
      : "";
    const href = `#/item/${isRpk ? "rpk" : "theme"}/${encodeURIComponent(it.id)}`;
    const selCls = opts.selected ? " batch-on" : "";
    const stag = typeof idx === "number" ? ` v2-stagger" style="--i:${Math.min(idx, 10)}` : "";
    return `
      <a href="${href}" class="v2-app-card${selCls}${stag}" data-item-id="${esc(it.id)}" data-store="${isRpk ? "rpk" : "theme"}">
        <div class="v2-card-media ${isRpk ? "" : "is-theme"}">
          <img src="${esc(img)}" data-fb="${esc(fb)}" loading="lazy" alt="${esc(it.name)}" />
          ${badgeHtml}
          ${priceHtml}
        </div>
        <div class="v2-card-title">${esc(it.name || "未命名作品")}</div>
        <div class="v2-card-sub tabular">
          ${renderVBadge(it.authorBadge, true)}
          ${rating ? `<span class="v2-star">${rating}${ICONS.star}</span>` : ""}
          <span>${fmtSize(it.sizeBytes, it.sizeKb)}</span>
          ${Number(it.downloads || 0) > 0 ? `<span>· ${fmtNum(it.downloads)}次</span>` : ""}
        </div>
      </a>
    `;
  }

  function skelGrid(n) {
    let h = `<div class="v2-grid">`;
    for (let i = 0; i < (n || 10); i++) h += `<div class="v2-skel v2-skel-card"></div>`;
    return h + `</div>`;
  }

  // Router & Concurrency Guard
  function nextRouteSeq() {
    state.routeSeq += 1;
    return state.routeSeq;
  }

  function isRouteActive(seq) {
    return seq === state.routeSeq;
  }

  let _scrollTimer = null;
  window.addEventListener("scroll", () => {
    clearTimeout(_scrollTimer);
    _scrollTimer = setTimeout(() => {
      state.scrollMap[state.route] = window.scrollY || 0;
    }, 100);
  }, { passive: true });

  function navigate(hash) {
    const target = hash.startsWith("#") ? hash : "#" + hash;
    state.scrollMap[state.route] = window.scrollY || 0;
    state.internalNavDepth += 1;
    if (window.location.hash === target) {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
      window.location.hash = target;
    }
  }

  function goBack(fallback) {
    if (state.internalNavDepth > 0) {
      state.internalNavDepth -= 1;
      window.history.back();
    } else {
      navigate(fallback || "#/discover");
    }
  }

  function updateNavHighlight(key) {
    document.querySelectorAll("[data-nav]").forEach((el) => {
      const on = el.getAttribute("data-nav") === key;
      el.classList.toggle("active", on);
      if (on) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
  }

  function syncTopAvatar() {
    const slot = document.getElementById("v2-top-avatar-slot");
    const dot = document.getElementById("v2-unread-dot");
    if (dot) dot.classList.toggle("hidden", !(state.unreadCount > 0));
    if (!slot) return;
    if (state.profile && state.profile.avatarUrl) {
      slot.innerHTML = renderAvatar({
        url: state.profile.avatarUrl,
        fallback: state.profile.avatarUrlFallback,
        headframeUrl: state.profile.headframeUrl,
        size: 32,
        alt: "avatar"
      });
    } else if (isAuthed() && state.profile) {
      slot.innerHTML = renderAvatar({
        url: "",
        headframeUrl: state.profile.headframeUrl,
        size: 32,
        alt: "avatar"
      });
    } else {
      slot.innerHTML = ICONS.user;
    }
  }

  async function refreshSession() {
    loadWatchesLocal();
    syncTopAvatar();
    if (!isAuthed()) {
      state.profile = null;
      state.favorites = [];
      state.unreadCount = 0;
      state.credits = 0;
      state.unlockedWorks = [];
      return;
    }
    const [pr, fv, nt, cr] = await Promise.all([
      api("/api/v1/profile"),
      api(`/api/v1/watch/${encodeURIComponent(state.activeToken)}/favorites`),
      api("/api/v1/notifications?limit=20"),
      api("/api/v1/credits/me")
    ]);
    if (pr.ok && pr.data && pr.data.profile) {
      state.profile = pr.data.profile;
      const aw = getActiveWatch();
      if (aw && pr.data.publicId && !aw.publicId) {
        aw.publicId = pr.data.publicId;
        saveWatchesLocal();
      }
    }
    if (fv.ok && fv.data && Array.isArray(fv.data.favorites)) {
      state.favorites = fv.data.favorites.map((x) => (typeof x === "string" ? x : x.id));
    }
    if (nt.ok && nt.data) state.unreadCount = Number(nt.data.unreadCount || 0);
    if (cr.ok && cr.data) {
      // FIXED: backend returns { credits: { balance }, unlockedWorks }!
      const cObj = cr.data.credits || cr.data.wallet || cr.data;
      state.credits = Number((cObj && cObj.balance) || 0);
      state.unlockedWorks = Array.isArray(cr.data.unlockedWorks) ? cr.data.unlockedWorks : [];
    }
    syncTopAvatar();
  }

  // ==================== BESPOKE CUSTOM CONTROLS LIBRARY (ZERO NATIVE BROWSER UI) ====================
  let _openSelectPop = null;
  function closeAllSelects() {
    if (_openSelectPop) {
      _openSelectPop.wrap.classList.remove("open");
      _openSelectPop.btn.setAttribute("aria-expanded", "false");
      if (_openSelectPop.menu.parentNode) _openSelectPop.menu.remove();
      _openSelectPop = null;
    }
  }
  document.addEventListener("click", (e) => {
    if (!_openSelectPop) return;
    if (_openSelectPop.wrap.contains(e.target) || _openSelectPop.menu.contains(e.target)) return;
    closeAllSelects();
  });
  window.addEventListener("resize", closeAllSelects);
  window.addEventListener("scroll", (e) => {
    if (_openSelectPop && e && e.target && _openSelectPop.menu.contains(e.target)) return;
    closeAllSelects();
  }, true);

  function selectHtml(opts) {
    opts = opts || {};
    const options = Array.isArray(opts.options) ? opts.options : [];
    const curVal = opts.value !== undefined && opts.value !== null ? String(opts.value) : (options[0] ? String(options[0].value) : "");
    const curObj = options.find((o) => String(o.value) === curVal) || options[0] || { value: curVal, label: opts.placeholder || "请选择" };
    const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
    const extraAttr = opts.dataAttr ? ` ${opts.dataAttr}` : "";
    const compactCls = opts.compact ? " compact" : "";
    const jsonOpts = esc(JSON.stringify(options.map((o) => ({ value: String(o.value), label: String(o.label), desc: o.desc ? String(o.desc) : "" }))));
    return `
      <div class="v2-csel${compactCls}" data-csel-opts="${jsonOpts}">
        <input type="hidden" class="v2-csel-input"${idAttr}${extraAttr} value="${esc(curObj.value)}" />
        <button type="button" class="v2-csel-trigger" role="combobox" aria-haspopup="listbox" aria-expanded="false">
          <span class="v2-csel-val">${esc(curObj.label)}</span>
          <span class="v2-csel-chev">${ICONS.chev_down}</span>
        </button>
      </div>
    `;
  }

  function switchHtml(opts) {
    opts = opts || {};
    const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
    const clsAttr = opts.cls ? ` ${esc(opts.cls)}` : "";
    const valAttr = opts.value !== undefined ? ` value="${esc(opts.value)}"` : "";
    const chk = opts.checked ? " checked" : "";
    const rowCls = opts.row ? " is-row" : "";
    return `
      <label class="v2-switch-wrap${rowCls}">
        <input type="checkbox" class="v2-sr-only v2-sw-input${clsAttr}"${idAttr}${valAttr}${chk} />
        <span class="v2-switch-track" aria-hidden="true"><span class="v2-switch-thumb"></span></span>
        ${(opts.label || opts.desc) ? `
          <span class="v2-switch-copy">
            ${opts.label ? `<span class="v2-switch-lbl">${esc(opts.label)}</span>` : ""}
            ${opts.desc ? `<span class="v2-switch-desc">${esc(opts.desc)}</span>` : ""}
          </span>
        ` : ""}
      </label>
    `;
  }

  function checkboxHtml(opts) {
    opts = opts || {};
    const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
    const clsAttr = opts.cls ? ` ${esc(opts.cls)}` : "";
    const valAttr = opts.value !== undefined ? ` value="${esc(opts.value)}"` : "";
    const chk = opts.checked ? " checked" : "";
    const rowCls = opts.row ? " is-row" : "";
    return `
      <label class="v2-chk-wrap${rowCls}">
        <input type="checkbox" class="v2-sr-only v2-chk-input${clsAttr}"${idAttr}${valAttr}${chk} />
        <span class="v2-chk-box" aria-hidden="true">${ICONS.check}</span>
        ${opts.label ? `<span class="v2-chk-lbl">${opts.rawLabel ? opts.label : esc(opts.label)}</span>` : ""}
      </label>
    `;
  }

  function stepperHtml(opts) {
    opts = opts || {};
    const min = opts.min !== undefined ? Number(opts.min) : 0;
    const max = opts.max !== undefined ? Number(opts.max) : 9999;
    const step = opts.step !== undefined ? Number(opts.step) : 1;
    const val = opts.value !== undefined ? Number(opts.value) : min;
    const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
    return `
      <div class="v2-stepper" data-min="${min}" data-max="${max}" data-step="${step}">
        <button type="button" class="v2-step-btn" data-step-dir="-1" aria-label="减少">${ICONS.minus}</button>
        <input type="text" inputmode="numeric" pattern="[0-9]*" class="v2-step-inp tabular"${idAttr} value="${val}" />
        ${opts.suffix ? `<span class="v2-step-suf">${esc(opts.suffix)}</span>` : ""}
        <button type="button" class="v2-step-btn" data-step-dir="1" aria-label="增加">${ICONS.plus}</button>
      </div>
    `;
  }

  function dropzoneHtml(opts) {
    opts = opts || {};
    const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
    const accAttr = opts.accept ? ` accept="${esc(opts.accept)}"` : "";
    const mulAttr = opts.multiple ? " multiple" : "";
    const ic = ICONS[opts.icon || "upload"] || ICONS.upload;
    return `
      <label class="v2-dropzone" data-dz="1" data-dz-default="${esc(opts.title || "点击选择或拖拽文件到此处")}">
        <input type="file" class="v2-sr-only v2-dz-inp"${idAttr}${accAttr}${mulAttr} />
        <span class="v2-dz-ic">${ic}</span>
        <span class="v2-dz-text">
          <span class="v2-dz-title">${esc(opts.title || "点击选择或拖拽文件到此处")}</span>
          <span class="v2-dz-sub">${esc(opts.sub || "支持拖拽上传")}</span>
        </span>
        <span class="v2-dz-pill">选择文件</span>
      </label>
    `;
  }

  function mountAll(root) {
    const scope = root || document;
    // 1. Custom Selects
    scope.querySelectorAll(".v2-csel:not([data-csel-mounted])").forEach((wrap) => {
      wrap.setAttribute("data-csel-mounted", "1");
      const inp = wrap.querySelector(".v2-csel-input");
      const btn = wrap.querySelector(".v2-csel-trigger");
      const valEl = wrap.querySelector(".v2-csel-val");
      let opts = [];
      try { opts = JSON.parse(wrap.getAttribute("data-csel-opts") || "[]"); } catch (_) {}
      if (!inp || !btn) return;

      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (_openSelectPop && _openSelectPop.wrap === wrap) {
          closeAllSelects();
          return;
        }
        closeAllSelects();
        const rect = btn.getBoundingClientRect();
        const menu = document.createElement("div");
        menu.className = "v2-csel-menu";
        menu.setAttribute("role", "listbox");
        const cur = String(inp.value || "");
        menu.innerHTML = opts.map((o) => `
          <button type="button" class="v2-csel-opt${String(o.value) === cur ? " active" : ""}" role="option" aria-selected="${String(o.value) === cur ? "true" : "false"}" data-oval="${esc(o.value)}">
            <span class="v2-csel-opt-main">
              <span class="v2-csel-opt-lbl">${esc(o.label)}</span>
              ${o.desc ? `<span class="v2-csel-opt-desc">${esc(o.desc)}</span>` : ""}
            </span>
            <span class="v2-csel-opt-ck">${ICONS.check}</span>
          </button>
        `).join("");
        document.body.appendChild(menu);

        const mw = Math.max(rect.width, 176);
        menu.style.minWidth = Math.min(mw, window.innerWidth - 24) + "px";
        menu.style.maxWidth = Math.min(Math.max(rect.width, 320), window.innerWidth - 24) + "px";
        const mh = Math.min(menu.scrollHeight || 220, 280);
        const spaceBelow = window.innerHeight - rect.bottom - 14;
        const openUp = spaceBelow < mh && rect.top > spaceBelow;
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - Math.min(mw, window.innerWidth - 24) - 12));
        menu.style.left = Math.round(left) + "px";
        if (openUp) {
          menu.style.bottom = Math.round(window.innerHeight - rect.top + 6) + "px";
          menu.style.top = "auto";
          menu.style.transformOrigin = "bottom center";
        } else {
          menu.style.top = Math.round(rect.bottom + 6) + "px";
          menu.style.bottom = "auto";
          menu.style.transformOrigin = "top center";
        }
        requestAnimationFrame(() => menu.classList.add("open"));

        menu.querySelectorAll(".v2-csel-opt").forEach((ob) => {
          ob.onclick = (e2) => {
            e2.stopPropagation();
            const nv = ob.getAttribute("data-oval");
            const hit = opts.find((x) => String(x.value) === String(nv));
            inp.value = nv;
            if (valEl && hit) valEl.textContent = hit.label;
            closeAllSelects();
            inp.dispatchEvent(new Event("change", { bubbles: true }));
          };
        });
        wrap.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
        _openSelectPop = { wrap, btn, menu };
      };
    });

    // 2. Custom Steppers
    scope.querySelectorAll(".v2-stepper:not([data-step-mounted])").forEach((st) => {
      st.setAttribute("data-step-mounted", "1");
      const inp = st.querySelector(".v2-step-inp");
      const min = Number(st.dataset.min || 0);
      const max = Number(st.dataset.max || 9999);
      const step = Number(st.dataset.step || 1);
      if (!inp) return;
      const clamp = (v) => {
        const n = parseInt(String(v).replace(/[^\d-]/g, ""), 10);
        if (Number.isNaN(n)) return min;
        return Math.max(min, Math.min(max, n));
      };
      st.querySelectorAll("[data-step-dir]").forEach((b) => {
        b.onclick = () => {
          const dir = Number(b.dataset.stepDir || 0);
          inp.value = String(clamp(Number(inp.value || 0) + dir * step));
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          inp.dispatchEvent(new Event("change", { bubbles: true }));
        };
      });
      inp.addEventListener("blur", () => { inp.value = String(clamp(inp.value)); });
    });

    // 3. Custom Drag-and-Drop Dropzones
    scope.querySelectorAll(".v2-dropzone:not([data-dz-mounted])").forEach((dz) => {
      dz.setAttribute("data-dz-mounted", "1");
      const inp = dz.querySelector(".v2-dz-inp");
      const titleEl = dz.querySelector(".v2-dz-title");
      const pillEl = dz.querySelector(".v2-dz-pill");
      const defTitle = dz.getAttribute("data-dz-default") || "点击选择或拖拽文件到此处";
      if (!inp) return;
      const syncLabel = () => {
        const files = inp.files ? Array.from(inp.files) : [];
        if (files.length === 1) {
          if (titleEl) titleEl.textContent = `${files[0].name} (${fmtSize(files[0].size)})`;
          if (pillEl) pillEl.textContent = "更换文件";
          dz.classList.add("has-file");
        } else if (files.length > 1) {
          const totalSz = files.reduce((a, f) => a + (f.size || 0), 0);
          if (titleEl) titleEl.textContent = `已选择 ${files.length} 个文件 (${fmtSize(totalSz)})`;
          if (pillEl) pillEl.textContent = "继续添加";
          dz.classList.add("has-file");
        } else {
          if (titleEl) titleEl.textContent = defTitle;
          if (pillEl) pillEl.textContent = "选择文件";
          dz.classList.remove("has-file");
        }
      };
      inp.addEventListener("change", syncLabel);
      dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drag-over"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("drag-over"));
      dz.addEventListener("drop", (e) => {
        e.preventDefault();
        dz.classList.remove("drag-over");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          try {
            const dt = new DataTransfer();
            const list = inp.multiple ? Array.from(e.dataTransfer.files) : [e.dataTransfer.files[0]];
            list.forEach((f) => dt.items.add(f));
            inp.files = dt.files;
            inp.dispatchEvent(new Event("change", { bubbles: true }));
          } catch (_) {}
        }
      });
    });

    // 4. Custom Accordions (replaces native details element)
    scope.querySelectorAll("[data-acc-toggle]:not([data-acc-mounted])").forEach((btn) => {
      btn.setAttribute("data-acc-mounted", "1");
      btn.onclick = () => {
        const box = btn.closest(".v2-acc");
        if (!box) return;
        const on = box.classList.toggle("open");
        btn.setAttribute("aria-expanded", on ? "true" : "false");
      };
    });
  }

  const ui = { selectHtml, switchHtml, checkboxHtml, stepperHtml, dropzoneHtml, mountAll, closeAllSelects };

  window.ToviV2 = {
    CAT_LABELS,
    RPK_CATS,
    ICONS,
    EMOJI_LIST,
    ui,
    state,
    esc,
    renderTextWithEmoji,
    insertAtCursor,
    buildEmojiPickerHtml,
    bindEmojiPicker,
    copyText,
    icon,
    mountIcons,
    fmtSize,
    fmtNum,
    fmtTs,
    normalizeTok,
    formatTok,
    loadWatchesLocal,
    saveWatchesLocal,
    getActiveWatch,
    upsertWatch,
    logoutWatch,
    isAuthed,
    authHeaders,
    api,
    applyTheme,
    getThemePrefs,
    getReadPrefs,
    saveReadPrefs,
    applyReadPrefs,
    switchToClassicV1,
    toast,
    confirm,
    openSheet,
    closeSheet,
    openDrawer,
    closeDrawer,
    closeTopOverlay,
    showStickyBar,
    hideStickyBar,
    openLightbox,
    closeLightbox,
    initLightboxEvents,
    renderAvatar,
    renderVBadge,
    fetchLegalAll,
    renderLegalDocBodyHtml,
    openLegal,
    renderAppCard,
    skelGrid,
    nextRouteSeq,
    isRouteActive,
    navigate,
    goBack,
    updateNavHighlight,
    syncTopAvatar,
    refreshSession
  };
})();
