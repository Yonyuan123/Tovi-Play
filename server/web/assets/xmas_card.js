/* ============================================================================
 * Tovi Play · 2026 Luxury 3D Wax-Seal Envelope & Gold-Foil Christmas Card
 *
 * Open-source luxury 3D CSS envelope + folding metallic gold-foil greeting card
 * with real backend join time, community rank, companion days, personalized
 * multi-paragraph Christmas blessings, and 2x Retina PNG keepsake download.
 * ============================================================================ */
(function (root) {
  'use strict';

  const SEEN_PREFIX = 'tovi_xmas_card_2026_seen_';
  let cachedCard = null;
  let cachedTokKey = '';
  let isOpening = false;
  let isUnsealed = false;

  const SVG_ENVELOPE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M22 7l-10 6L2 7"/></svg>`;
  const SVG_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:18px;height:18px;"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
  const SVG_DOWNLOAD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
  const SVG_REPLAY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px;"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`;

  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function injectCardStyles() {
    if (document.getElementById('tovi-xmas-card-style')) return;
    const st = document.createElement('style');
    st.id = 'tovi-xmas-card-style';
    st.textContent = `
      #tovi-xcard-overlay {
        position: fixed;
        top:0;right:0;bottom:0;left:0;
        z-index: 10080;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: radial-gradient(circle at 50% 35%, rgba(12, 46, 34, 0.84) 0%, rgba(6, 14, 12, 0.9) 100%);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        overflow-y: auto;
        animation: txcFadeIn 0.32s cubic-bezier(0.2, 0, 0, 1);
      }
      #tovi-xcard-overlay.hidden { display: none !important; }
      @keyframes txcFadeIn { from { opacity: 0; } to { opacity: 1; } }

      .txc-close-top {
        position: fixed;
        top: 18px;
        right: 20px;
        width: 40px;
        height: 40px;
        border-radius: 999px;
        border: 1px solid rgba(251, 245, 183, 0.32);
        background: rgba(10, 36, 26, 0.72);
        color: #f6e7be;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        z-index: 10090;
        transition: transform 0.16s ease, background 0.16s ease;
      }
      .txc-close-top:hover { background: rgba(180, 36, 48, 0.85); color: #fff; transform: scale(1.06); }

      /* -------- STAGE 1: Luxury 3D Wax-Seal Envelope -------- */
      .txc-env-stage {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 22px;
        perspective: 1200px;
        transition: opacity 0.45s ease, transform 0.55s cubic-bezier(0.2, 0, 0, 1);
      }
      .txc-env-stage.hidden { display: none !important; }
      .txc-env-stage.leaving {
        opacity: 0;
        transform: scale(0.92) translateY(24px);
        pointer-events: none;
      }

      .txc-env-header {
        text-align: center;
        color: #f9ebc4;
      }
      .txc-env-kicker {
        font-size: 11px;
        letter-spacing: 3.5px;
        text-transform: uppercase;
        color: #e2be68;
        font-weight: 700;
        margin-bottom: 6px;
      }
      .txc-env-title {
        font-size: 21px;
        font-weight: 700;
        letter-spacing: 0.5px;
        text-shadow: 0 2px 12px rgba(0, 0, 0, 0.45);
      }

      .txc-envelope {
        position: relative;
        width: min(370px, 90vw);
        height: 244px;
        border-radius: 12px;
        background: linear-gradient(160deg, #f8f2e6 0%, #eee4d1 100%);
        box-shadow: 0 26px 65px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(212, 175, 55, 0.42);
        cursor: pointer;
        transform-style: preserve-3d;
        transition: transform 0.35s cubic-bezier(0.2, 0, 0, 1);
      }
      .txc-envelope:hover { transform: translateY(-4px) rotateX(3deg); }

      /* Gold foil inner trim on envelope */
      .txc-envelope::before {
        content: '';
        position: absolute;
        top:8px;right:8px;bottom:8px;left:8px;
        border: 1px solid rgba(196, 154, 62, 0.36);
        border-radius: 7px;
        pointer-events: none;
        z-index: 4;
      }

      /* Postmark & recipient address on front */
      .txc-env-stamp {
        position: absolute;
        top: 18px;
        right: 18px;
        width: 52px;
        height: 60px;
        border-radius: 5px;
        border: 1.5px dashed rgba(178, 36, 46, 0.6);
        background: linear-gradient(145deg, #fff9ee, #f3e5c8);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        z-index: 5;
        pointer-events: none;
        box-shadow: 0 2px 6px rgba(0,0,0,0.12);
      }
      .txc-env-stamp img { width: 28px; height: 28px; object-fit: contain; }
      .txc-env-stamp span { font-size: 8.5px; font-weight: 800; color: #9c1d28; letter-spacing: 0.8px; }

      .txc-env-to {
        position: absolute;
        left: 22px;
        bottom: 18px;
        z-index: 5;
        pointer-events: none;
        text-align: left;
      }
      .txc-env-to-lbl {
        font-size: 10px;
        letter-spacing: 1.6px;
        color: #8c7244;
        text-transform: uppercase;
        font-weight: 700;
      }
      .txc-env-to-name {
        font-size: 16px;
        font-weight: 700;
        color: #2b1f14;
        margin-top: 2px;
      }
      .txc-env-to-sub {
        font-size: 11px;
        color: #7c6648;
        font-family: ui-monospace, Consolas, monospace;
        margin-top: 1px;
      }

      /* Rising preview peek card inside envelope */
      .txc-env-peek {
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 14px;
        height: 196px;
        border-radius: 8px;
        background: linear-gradient(145deg, #0c3d2d, #07261c);
        border: 1.5px solid #d4af37;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.25);
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        color: #f6e2a5;
        transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .txc-env-peek b { font-size: 15px; letter-spacing: 2px; }
      .txc-env-peek span { font-size: 11px; opacity: 0.82; }

      /* Bottom & side pocket folds */
      .txc-env-pocket {
        position: absolute;
        top:0;right:0;bottom:0;left:0;
        border-radius: 12px;
        overflow: hidden;
        z-index: 3;
        pointer-events: none;
      }
      .txc-env-pocket::before {
        content: '';
        position: absolute;
        top:0;right:0;bottom:0;left:0;
        background: linear-gradient(155deg, #efe6d4 50%, #e4d7be 100%);
        clip-path: polygon(0 100%, 50% 48%, 100% 100%);
        filter: drop-shadow(0 -3px 6px rgba(60, 42, 18, 0.14));
      }
      .txc-env-pocket::after {
        content: '';
        position: absolute;
        top:0;right:0;bottom:0;left:0;
        background: linear-gradient(90deg, rgba(226,214,191,0.92) 0%, transparent 48%, rgba(220,206,181,0.92) 100%);
        clip-path: polygon(0 0, 48% 50%, 0 100%, 0 100%, 100% 100%, 52% 50%, 100% 0, 100% 100%, 0 100%);
      }

      /* Top 3D rotating flap */
      .txc-env-flap {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 136px;
        transform-origin: top center;
        transform: rotateX(0deg);
        transition: transform 0.52s cubic-bezier(0.4, 0, 0.2, 1);
        z-index: 6;
        pointer-events: none;
      }
      .txc-env-flap::before {
        content: '';
        position: absolute;
        top:0;right:0;bottom:0;left:0;
        background: linear-gradient(180deg, #ede3cf 0%, #dfd1b6 100%);
        clip-path: polygon(0 0, 100% 0, 50% 100%);
        filter: drop-shadow(0 5px 8px rgba(40, 26, 10, 0.2));
      }

      /* 3D Embossed Crimson Wax Seal */
      .txc-wax-seal {
        position: absolute;
        top: 102px;
        left: 50%;
        transform: translateX(-50%);
        width: 64px;
        height: 64px;
        border-radius: 50%;
        background: radial-gradient(circle at 32% 28%, #eb434f 0%, #b81924 52%, #7d0c14 100%);
        box-shadow:
          0 8px 20px rgba(0, 0, 0, 0.42),
          inset 0 2px 5px rgba(255, 220, 210, 0.55),
          inset 0 -4px 8px rgba(60, 4, 8, 0.65),
          0 0 0 3px rgba(154, 18, 28, 0.65);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 8;
        cursor: pointer;
        transition: transform 0.28s cubic-bezier(0.2, 0, 0, 1), opacity 0.3s ease;
        animation: txcSealGlow 2.4s ease-in-out infinite;
      }
      .txc-wax-seal:hover { transform: translateX(-50%) scale(1.1); }
      .txc-wax-seal-ring {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        border: 1.5px solid rgba(255, 226, 168, 0.58);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #ffebc2;
        font-weight: 800;
        font-size: 16px;
        line-height: 1;
        text-shadow: 0 1px 2px rgba(70, 5, 10, 0.8);
      }
      .txc-wax-seal-ring small { font-size: 7.5px; letter-spacing: 1.4px; margin-top: 2px; opacity: 0.9; }
      @keyframes txcSealGlow {
        0%, 100% { box-shadow: 0 8px 20px rgba(0,0,0,0.42), 0 0 0 3px rgba(154,18,28,0.65), 0 0 0 0 rgba(236,195,102,0.45); }
        50% { box-shadow: 0 8px 24px rgba(0,0,0,0.45), 0 0 0 3px rgba(154,18,28,0.65), 0 0 0 12px rgba(236,195,102,0); }
      }

      /* Envelope Open Animation */
      .txc-envelope.opening .txc-wax-seal {
        opacity: 0;
        transform: translateX(-50%) scale(1.45);
        pointer-events: none;
      }
      .txc-envelope.opening .txc-env-flap {
        transform: rotateX(180deg);
        z-index: 1;
      }
      .txc-envelope.opening .txc-env-peek {
        transform: translateY(-96px) scale(1.04);
      }

      .txc-env-hint {
        font-size: 13px;
        color: #ecd49a;
        letter-spacing: 0.8px;
        opacity: 0.92;
        animation: txcPulse 2s ease-in-out infinite;
      }
      @keyframes txcPulse { 0%, 100% { opacity: 0.62; } 50% { opacity: 1; } }

      /* -------- STAGE 2: Opened Luxury Double-Page Foil Greeting Card -------- */
      .txc-book-wrap {
        width: min(860px, 95vw);
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        perspective: 1800px;
      }
      .txc-book-wrap.hidden { display: none !important; }

      .txc-book {
        width: 100%;
        display: grid;
        grid-template-columns: minmax(270px, 0.92fr) minmax(0, 1.18fr);
        border-radius: 18px;
        overflow: hidden;
        box-shadow:
          0 32px 80px rgba(0, 0, 0, 0.62),
          0 0 0 1.5px rgba(212, 175, 55, 0.55);
        transform-origin: center center;
        animation: txcBookUnfold 0.72s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes txcBookUnfold {
        0% { opacity: 0; transform: scale(0.84) rotateY(-24deg) translateY(30px); }
        100% { opacity: 1; transform: scale(1) rotateY(0deg) translateY(0); }
      }
      @media (max-width: 760px) {
        .txc-book {
          grid-template-columns: 1fr;
          max-height: 76dvh;
          overflow-y: auto;
        }
      }
      @media (max-width: 480px) {
        .txc-envelope { height: 218px; }
        .txc-env-title { font-size: 18px; }
        .txc-wax-seal { width: 56px; height: 56px; top: 90px; }
        .txc-wax-seal-ring { width: 42px; height: 42px; font-size: 14px; }
        .txc-page-left { padding: 20px 16px; gap: 10px; }
        .txc-page-right { padding: 20px 18px 18px; gap: 12px; }
        .txc-merry-en { font-size: 17px; letter-spacing: 2px; }
        .txc-letter-title { font-size: 16px; }
        .txc-letter-body { font-size: 13px; max-height: none; overflow: visible; }
        .txc-actions-bar { width: 100%; }
        .txc-act-btn { flex: 1 1 auto; justify-content: center; height: 38px; padding: 0 12px; font-size: 12.5px; }
      }

      /* Left Page: Forest Emerald + Hot-Stamped Metallic Gold Foil */
      .txc-page-left {
        position: relative;
        background: radial-gradient(circle at 26% 18%, #13523d 0%, #0a3426 52%, #062118 100%);
        color: #fdf5df;
        padding: 28px 24px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        overflow: hidden;
      }
      .txc-foil-frame {
        position: absolute;
        inset: 12px;
        border: 1px solid rgba(226, 190, 104, 0.55);
        border-radius: 10px;
        pointer-events: none;
      }
      .txc-foil-frame::after {
        content: '';
        position: absolute;
        inset: 4px;
        border: 1px solid rgba(226, 190, 104, 0.24);
        border-radius: 7px;
      }
      .txc-gold-text {
        background: linear-gradient(135deg, #d8ad4b 0%, #fff4be 30%, #c89731 55%, #fff0a8 80%, #b58020 100%);
        -webkit-background-clip: text;
        background-clip: text;
        -webkit-text-fill-color: transparent;
      }
      .txc-left-top {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 6px;
      }
      .txc-tree-hero {
        width: 68px;
        height: 68px;
        object-fit: contain;
        filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.45));
      }
      .txc-merry-en {
        font-size: 20px;
        font-weight: 800;
        letter-spacing: 3px;
        text-transform: uppercase;
      }
      .txc-merry-sub {
        font-size: 11px;
        letter-spacing: 2.5px;
        color: rgba(246, 226, 165, 0.82);
        text-transform: uppercase;
      }

      .txc-recipient-box {
        position: relative;
        z-index: 2;
        width: 100%;
        padding: 14px;
        border-radius: 14px;
        background: rgba(255, 248, 224, 0.08);
        border: 1px solid rgba(226, 190, 104, 0.34);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .txc-av-row {
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 100%;
      }
      .txc-av {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid #e5c16b;
        background: #143d2e;
        flex-shrink: 0;
      }
      .txc-name-col { min-width: 0; text-align: left; }
      .txc-nick {
        font-size: 16px;
        font-weight: 700;
        color: #fff9e8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 190px;
      }
      .txc-meta-sub {
        font-size: 11.5px;
        color: rgba(245, 228, 184, 0.82);
        margin-top: 2px;
      }
      .txc-join-pill {
        width: 100%;
        padding: 8px 10px;
        border-radius: 10px;
        background: rgba(0, 0, 0, 0.24);
        border: 1px solid rgba(226, 190, 104, 0.26);
        font-size: 11.5px;
        line-height: 1.55;
        color: #f6e4b6;
        text-align: center;
      }
      .txc-join-pill b { color: #fff6d1; font-weight: 700; }

      .txc-stats-grid {
        position: relative;
        z-index: 2;
        width: 100%;
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
      }
      .txc-stat-cell {
        padding: 8px 6px;
        border-radius: 10px;
        background: rgba(255, 250, 232, 0.06);
        border: 1px solid rgba(226, 190, 104, 0.22);
        text-align: center;
      }
      .txc-stat-num {
        font-size: 16px;
        font-weight: 800;
        color: #fce8ac;
        font-variant-numeric: tabular-nums;
      }
      .txc-stat-lbl {
        font-size: 10.5px;
        color: rgba(242, 229, 192, 0.78);
        margin-top: 2px;
      }
      .txc-serial {
        position: relative;
        z-index: 2;
        font-family: ui-monospace, Consolas, monospace;
        font-size: 10.5px;
        letter-spacing: 1.4px;
        color: rgba(235, 206, 134, 0.72);
      }

      /* Right Page: Warm Cotton-Cream Letter Paper */
      .txc-page-right {
        position: relative;
        background: linear-gradient(155deg, #fffdf8 0%, #faf4e6 100%);
        color: #2c241d;
        padding: 30px 30px 24px 32px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 16px;
        box-shadow: inset 18px 0 28px -22px rgba(45, 32, 16, 0.28);
      }
      .txc-right-border {
        position: absolute;
        inset: 12px;
        border: 1px solid rgba(196, 154, 62, 0.3);
        border-radius: 10px;
        pointer-events: none;
      }
      .txc-letter-head {
        position: relative;
        z-index: 2;
        border-bottom: 1px solid rgba(196, 154, 62, 0.28);
        padding-bottom: 10px;
      }
      .txc-letter-title {
        font-size: 18px;
        font-weight: 800;
        color: #8f1d27;
        line-height: 1.35;
      }
      .txc-letter-salute {
        font-size: 14px;
        font-weight: 700;
        color: #164434;
        margin-top: 8px;
      }
      .txc-letter-body {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        gap: 10px;
        font-size: 13.5px;
        line-height: 1.78;
        color: #3a3028;
        overflow-y: auto;
        max-height: 330px;
        padding-right: 4px;
      }
      .txc-letter-body p {
        margin: 0;
        text-indent: 2em;
      }
      .txc-letter-foot {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        border-top: 1px solid rgba(196, 154, 62, 0.24);
        padding-top: 12px;
      }
      .txc-sig-block {
        text-align: right;
        margin-left: auto;
      }
      .txc-sig-name {
        font-size: 14px;
        font-weight: 800;
        color: #8f1d27;
      }
      .txc-sig-date {
        font-size: 11.5px;
        color: #7c6a54;
        margin-top: 2px;
      }

      /* Action Toolbar below card */
      .txc-actions-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .txc-act-btn {
        height: 40px;
        padding: 0 18px;
        border-radius: 999px;
        border: 1px solid rgba(235, 206, 134, 0.45);
        background: rgba(14, 46, 35, 0.85);
        color: #faecc6;
        font-size: 13px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        cursor: pointer;
        transition: transform 0.15s ease, background 0.16s ease;
      }
      .txc-act-btn:hover { background: rgba(22, 68, 52, 0.96); transform: translateY(-1px); }
      .txc-act-btn.primary {
        border-color: transparent;
        background: linear-gradient(135deg, #c92534 0%, #a51623 100%);
        color: #fff;
        box-shadow: 0 6px 18px rgba(180, 26, 38, 0.38);
      }
      .txc-act-btn.primary:hover { filter: brightness(1.08); }
    `;
    document.head.appendChild(st);
  }

  function getCurrentTokenKey() {
    try {
      const h = typeof window.__TOVI_AUTH_HEADERS__ === 'function' ? window.__TOVI_AUTH_HEADERS__() : {};
      return String(h['X-Watch-Token'] || 'guest').toUpperCase();
    } catch (_) {
      return 'GUEST';
    }
  }

  async function fetchCardData(force) {
    const tokKey = getCurrentTokenKey();
    if (!force && cachedCard && cachedTokKey === tokKey) return cachedCard;
    try {
      const hdrs = typeof window.__TOVI_AUTH_HEADERS__ === 'function' ? window.__TOVI_AUTH_HEADERS__() : {};
      const r = await fetch('/api/v1/christmas/card', { headers: hdrs });
      const d = await r.json();
      if (d && d.ok) {
        cachedCard = d;
        cachedTokKey = tokKey;
        return d;
      }
    } catch (_) {}
    const fallbackCard = {
      ok: true,
      bound: false,
      cardNo: 'TOVI-XMAS-2026-GUEST',
      nickname: '亲爱的表友',
      avatarUrl: '/assets/logo_128.png',
      model: 'Tovi Play 表友',
      badge: null,
      level: { level: 1, title: '冬日旅人' },
      joinedDateText: '2026年12月25日',
      joinedDays: 1,
      memberRank: 1,
      stats: { works: 0, downloads: 0, likes: 0, credits: 0, checkins: 0 },
      greetingTitle: '2026 圣诞专属纪念贺卡',
      paragraphs: [
        '圣诞快乐！欢迎在这个飘雪的冬日来到 Tovi Play。',
        '愿每一块方寸表盘都亮起温柔的光芒，愿新的一年灵感满格、顺遂常安！',
      ],
      signature: 'Tovi Play 全体成员 & AA永远a',
      issueDate: '2026年12月25日',
    };
    cachedCard = fallbackCard;
    cachedTokKey = tokKey;
    return fallbackCard;
  }

  function ensureOverlayDom() {
    injectCardStyles();
    let ov = document.getElementById('tovi-xcard-overlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'tovi-xcard-overlay';
    ov.className = 'hidden';
    ov.innerHTML = `
      <button type="button" id="txc-close-top" class="txc-close-top" aria-label="关闭贺卡">${SVG_CLOSE}</button>

      <!-- Stage 1: Wax-Sealed Luxury Envelope -->
      <div id="txc-env-stage" class="txc-env-stage">
        <div class="txc-env-header">
          <div class="txc-env-kicker">TOVI PLAY · WINTER EDITION 2026</div>
          <div class="txc-env-title">你收到了一份圣诞专属纪念贺卡</div>
        </div>
        <div id="txc-envelope" class="txc-envelope" role="button" tabindex="0" aria-label="点击火漆印拆开圣诞贺卡">
          <div class="txc-env-peek">
            <b class="txc-gold-text">MERRY CHRISTMAS</b>
            <span>2026 · 专属纪念贺卡</span>
          </div>
          <div class="txc-env-pocket"></div>
          <div class="txc-env-flap"></div>
          <div class="txc-env-stamp">
            <img src="/assets/xmas/christmas_tree.svg?v=557" alt="" />
            <span>DEC 25</span>
          </div>
          <div class="txc-env-to">
            <div class="txc-env-to-lbl">TO · 专属收件人</div>
            <div id="txc-env-name" class="txc-env-to-name">亲爱的表友</div>
            <div id="txc-env-no" class="txc-env-to-sub">TOVI-XMAS-2026</div>
          </div>
          <div id="txc-wax-seal" class="txc-wax-seal" title="点击火漆印拆开">
            <div class="txc-wax-seal-ring">
              <span>❄</span>
              <small>TOVI</small>
            </div>
          </div>
        </div>
        <div id="txc-env-hint" class="txc-env-hint">轻触红色火漆印，拆开你的 2026 圣诞贺卡</div>
      </div>

      <!-- Stage 2: Opened Double-Page Gold-Foil Card -->
      <div id="txc-book-wrap" class="txc-book-wrap hidden">
        <div class="txc-book">
          <div class="txc-page-left">
            <div class="txc-foil-frame"></div>
            <div class="txc-left-top">
              <img class="txc-tree-hero" src="/assets/xmas/christmas_tree.svg?v=557" alt="圣诞树" />
              <div class="txc-merry-en txc-gold-text">Merry Christmas</div>
              <div class="txc-merry-sub">Tovi Play · 2026 Winter Keepsake</div>
            </div>

            <div class="txc-recipient-box">
              <div class="txc-av-row">
                <img id="txc-av" class="txc-av" src="/assets/logo_128.png" alt="头像" />
                <div class="txc-name-col">
                  <div id="txc-nick" class="txc-nick">亲爱的表友</div>
                  <div id="txc-sub" class="txc-meta-sub">智能手表 · Lv.1</div>
                </div>
              </div>
              <div id="txc-join-pill" class="txc-join-pill"></div>
            </div>

            <div id="txc-stats-grid" class="txc-stats-grid"></div>
            <div id="txc-serial" class="txc-serial">NO. TOVI-XMAS-2026</div>
          </div>

          <div class="txc-page-right">
            <div class="txc-right-border"></div>
            <div class="txc-letter-head">
              <div id="txc-letter-title" class="txc-letter-title">2026 圣诞专属纪念贺卡</div>
              <div id="txc-letter-salute" class="txc-letter-salute">亲爱的表友：</div>
            </div>
            <div id="txc-letter-body" class="txc-letter-body"></div>
            <div class="txc-letter-foot">
              <div style="font-size:11px;color:#8c7458;">愿冬日安暖 · 腕间常亮</div>
              <div class="txc-sig-block">
                <div id="txc-sig-name" class="txc-sig-name">Tovi Play 全体成员 &amp; AA永远a</div>
                <div id="txc-sig-date" class="txc-sig-date">2026年12月25日</div>
              </div>
            </div>
          </div>
        </div>

        <div class="txc-actions-bar">
          <button type="button" id="txc-btn-dl" class="txc-act-btn">${SVG_DOWNLOAD}<span>保存高清纪念贺卡 (.png)</span></button>
          <button type="button" id="txc-btn-replay" class="txc-act-btn">${SVG_REPLAY}<span>重看拆封动效</span></button>
          <button type="button" id="txc-btn-close" class="txc-act-btn primary"><span>收好贺卡 · 去逛逛</span></button>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    const closeCard = () => {
      ov.classList.add('hidden');
      try { localStorage.setItem(SEEN_PREFIX + getCurrentTokenKey(), '1'); } catch (_) {}
    };

    const unsealNow = () => {
      if (isOpening || isUnsealed) return;
      isOpening = true;
      const env = document.getElementById('txc-envelope');
      const envStage = document.getElementById('txc-env-stage');
      const bookWrap = document.getElementById('txc-book-wrap');
      if (env) env.classList.add('opening');
      setTimeout(() => {
        if (envStage) envStage.classList.add('leaving');
      }, 620);
      setTimeout(() => {
        isOpening = false;
        isUnsealed = true;
        if (envStage) envStage.classList.add('hidden');
        if (bookWrap) bookWrap.classList.remove('hidden');
        try { localStorage.setItem(SEEN_PREFIX + getCurrentTokenKey(), '1'); } catch (_) {}
      }, 1020);
    };

    document.getElementById('txc-close-top').addEventListener('click', closeCard);
    document.getElementById('txc-btn-close').addEventListener('click', closeCard);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeCard(); });
    document.getElementById('txc-envelope').addEventListener('click', unsealNow);
    document.getElementById('txc-wax-seal').addEventListener('click', (e) => { e.stopPropagation(); unsealNow(); });
    document.getElementById('txc-btn-replay').addEventListener('click', () => {
      isUnsealed = false;
      isOpening = false;
      const env = document.getElementById('txc-envelope');
      const envStage = document.getElementById('txc-env-stage');
      const bookWrap = document.getElementById('txc-book-wrap');
      if (bookWrap) bookWrap.classList.add('hidden');
      if (env) env.classList.remove('opening');
      if (envStage) {
        envStage.classList.remove('leaving', 'hidden');
      }
    });
    document.getElementById('txc-btn-dl').addEventListener('click', () => {
      if (cachedCard) downloadKeepsakePng(cachedCard);
    });

    return ov;
  }

  function renderCardIntoDom(d) {
    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = String(t || ''); };
    setTxt('txc-env-name', d.nickname || '亲爱的表友');
    setTxt('txc-env-no', d.cardNo || 'TOVI-XMAS-2026');
    setTxt('txc-nick', d.nickname || '亲爱的表友');

    const av = document.getElementById('txc-av');
    if (av) av.src = d.avatarUrl || '/assets/logo_128.png';

    const lvl = d.level || {};
    const badgeLbl = d.badge && d.badge.label ? ` · ${d.badge.label}` : '';
    setTxt('txc-sub', `${d.model || '智能手表'} · Lv.${lvl.level || 1}${badgeLbl}`);

    const jp = document.getElementById('txc-join-pill');
    if (jp) {
      if (d.bound) {
        jp.innerHTML = `加入时间：<b>${escHtml(d.joinedDateText)}</b><br/>已携手相伴 <b>${Number(d.joinedDays || 1)}</b> 天 · 社区第 <b>#${Number(d.memberRank || 1)}</b> 位表友`;
      } else {
        jp.innerHTML = `相遇时间：<b>${escHtml(d.joinedDateText)}</b><br/>绑定手表后即可解锁你的真实加入时间与专属编号`;
      }
    }

    const st = d.stats || {};
    const grid = document.getElementById('txc-stats-grid');
    if (grid) {
      const cells = d.bound && Number(st.works || 0) > 0
        ? [
            [Number(d.joinedDays || 1) + ' 天', '携手相伴'],
            [Number(st.works || 0) + ' 件', '发布作品'],
            [Number(st.downloads || 0) + ' 次', '作品总下载'],
            [Number(st.credits || 0), '当前 Credit'],
          ]
        : [
            [Number(d.joinedDays || 1) + ' 天', '携手相伴'],
            ['#' + Number(d.memberRank || 1), '社区编号'],
            ['Lv.' + Number(lvl.level || 1), '成长等级'],
            [Number(st.credits || 0), 'Credit 余额'],
          ];
      grid.innerHTML = cells.map(([num, lbl]) => `
        <div class="txc-stat-cell">
          <div class="txc-stat-num">${escHtml(String(num))}</div>
          <div class="txc-stat-lbl">${escHtml(lbl)}</div>
        </div>
      `).join('');
    }

    setTxt('txc-serial', `NO. ${d.cardNo || 'TOVI-XMAS-2026'}`);
    setTxt('txc-letter-title', d.greetingTitle || '2026 圣诞专属纪念贺卡');
    setTxt('txc-letter-salute', `亲爱的 ${d.nickname || '表友'}：`);
    setTxt('txc-sig-name', d.signature || 'Tovi Play 全体成员 & AA永远a');
    setTxt('txc-sig-date', d.issueDate || '2026年12月25日');

    const bodyEl = document.getElementById('txc-letter-body');
    if (bodyEl) {
      const paras = Array.isArray(d.paragraphs) ? d.paragraphs : [];
      bodyEl.innerHTML = paras.map((p) => `<p>${escHtml(p)}</p>`).join('');
    }
  }

  /* Render a crisp 1600×940 Retina keepsake PNG postcard directly on canvas */
  function downloadKeepsakePng(d) {
    const W = 1600, H = 940;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    // Left emerald half
    const lg = g.createLinearGradient(0, 0, 680, H);
    lg.addColorStop(0, '#124e3a');
    lg.addColorStop(0.55, '#0a3325');
    lg.addColorStop(1, '#061f16');
    g.fillStyle = lg;
    g.fillRect(0, 0, 680, H);

    // Right warm cream paper half
    const rg = g.createLinearGradient(680, 0, W, H);
    rg.addColorStop(0, '#fffdf7');
    rg.addColorStop(1, '#f7efdf');
    g.fillStyle = rg;
    g.fillRect(680, 0, W - 680, H);

    // Center fold shadow
    const fg = g.createLinearGradient(680, 0, 720, 0);
    fg.addColorStop(0, 'rgba(40,26,12,0.16)');
    fg.addColorStop(1, 'rgba(40,26,12,0)');
    g.fillStyle = fg;
    g.fillRect(680, 0, 40, H);

    // Gold foil borders
    g.strokeStyle = '#d4af37';
    g.lineWidth = 3;
    g.strokeRect(24, 24, 632, H - 48);
    g.strokeStyle = 'rgba(212,175,55,0.42)';
    g.lineWidth = 1.5;
    g.strokeRect(36, 36, 608, H - 72);
    g.strokeRect(706, 28, W - 734, H - 56);

    // Subtle snow dots on emerald left
    g.fillStyle = 'rgba(255,248,220,0.22)';
    for (let i = 0; i < 42; i++) {
      const sx = 50 + ((i * 157) % 580);
      const sy = 50 + ((i * 223) % (H - 100));
      g.beginPath(); g.arc(sx, sy, 1.5 + (i % 3), 0, Math.PI * 2); g.fill();
    }

    // Left text
    g.textAlign = 'center';
    g.fillStyle = '#f6dc90';
    g.font = 'bold 40px "Microsoft YaHei", sans-serif';
    g.fillText('MERRY CHRISTMAS', 340, 170);
    g.font = '600 20px "Microsoft YaHei", sans-serif';
    g.fillStyle = 'rgba(246,226,165,0.85)';
    g.fillText('TOVI PLAY · 2026 圣诞专属纪念贺卡', 340, 212);

    // Recipient box on left
    g.fillStyle = 'rgba(255,248,224,0.08)';
    g.strokeStyle = 'rgba(212,175,55,0.45)';
    g.lineWidth = 1.5;
    g.beginPath();
    if (typeof g.roundRect === 'function') { g.roundRect(78, 280, 524, 340, 20); }
    else {
      const rx = 78, ry = 280, rw = 524, rh = 340, rr = 20;
      g.moveTo(rx + rr, ry); g.lineTo(rx + rw - rr, ry); g.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
      g.lineTo(rx + rw, ry + rh - rr); g.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
      g.lineTo(rx + rr, ry + rh); g.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
      g.lineTo(rx, ry + rr); g.quadraticCurveTo(rx, ry, rx + rr, ry); g.closePath();
    }
    g.fill(); g.stroke();

    g.fillStyle = '#fff9e8';
    g.font = 'bold 38px "Microsoft YaHei", sans-serif';
    g.fillText(String(d.nickname || '亲爱的表友'), 340, 360);

    g.fillStyle = '#e7c97a';
    g.font = '22px "Microsoft YaHei", sans-serif';
    const lvl = (d.level && d.level.level) || 1;
    g.fillText(`${d.model || '智能手表'} · Lv.${lvl}`, 340, 404);

    g.fillStyle = '#f8e9c0';
    g.font = '24px "Microsoft YaHei", sans-serif';
    g.fillText(`加入时间：${d.joinedDateText || '2026年12月25日'}`, 340, 476);
    g.font = 'bold 26px "Microsoft YaHei", sans-serif';
    g.fillStyle = '#fff3c4';
    g.fillText(d.bound ? `已携手相伴 ${d.joinedDays || 1} 天 · 第 #${d.memberRank || 1} 位表友` : '2026 圣诞节初次相遇', 340, 530);

    const st = d.stats || {};
    g.font = '21px "Microsoft YaHei", sans-serif';
    g.fillStyle = 'rgba(246,228,180,0.88)';
    const footLine = (d.bound && st.works > 0)
      ? `作品 ${st.works} 件  ·  下载 ${st.downloads} 次  ·  Credit ${st.credits}`
      : `Credit 余额 ${st.credits || 0}  ·  成长等级 Lv.${lvl}`;
    g.fillText(footLine, 340, 584);

    g.fillStyle = 'rgba(235,206,134,0.75)';
    g.font = '20px Consolas, monospace';
    g.fillText(`NO. ${d.cardNo || 'TOVI-XMAS-2026'}`, 340, 845);

    // Right page letter
    g.textAlign = 'left';
    g.fillStyle = '#8f1d27';
    g.font = 'bold 34px "Microsoft YaHei", sans-serif';
    g.fillText(String(d.greetingTitle || '2026 圣诞专属纪念贺卡'), 756, 128);

    g.strokeStyle = 'rgba(196,154,62,0.35)';
    g.beginPath(); g.moveTo(756, 154); g.lineTo(1530, 154); g.stroke();

    g.fillStyle = '#164434';
    g.font = 'bold 26px "Microsoft YaHei", sans-serif';
    g.fillText(`亲爱的 ${d.nickname || '表友'}：`, 756, 206);

    // Word-wrap paragraphs cleanly
    g.fillStyle = '#3a3028';
    g.font = '23px "Microsoft YaHei", sans-serif';
    let curY = 260;
    const maxW = 768;
    const paras = Array.isArray(d.paragraphs) ? d.paragraphs : [];
    for (const para of paras) {
      const text = '　　' + String(para || '');
      let line = '';
      for (const ch of text) {
        if (g.measureText(line + ch).width > maxW) {
          g.fillText(line, 756, curY);
          line = ch;
          curY += 38;
        } else {
          line += ch;
        }
      }
      if (line) { g.fillText(line, 756, curY); curY += 38; }
      curY += 16;
    }

    // Signature
    g.textAlign = 'right';
    g.fillStyle = '#8f1d27';
    g.font = 'bold 26px "Microsoft YaHei", sans-serif';
    g.fillText(String(d.signature || 'Tovi Play 全体成员 & AA永远a'), 1524, 832);
    g.fillStyle = '#7c6a54';
    g.font = '21px "Microsoft YaHei", sans-serif';
    g.fillText(String(d.issueDate || '2026年12月25日'), 1524, 868);

    const a = document.createElement('a');
    a.download = `ToviPlay_2026圣诞贺卡_${(d.nickname || '表友').replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '')}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
    if (window.ToviUiModal && window.ToviUiModal.toast) {
      window.ToviUiModal.toast('高清圣诞纪念贺卡已保存！');
    }
  }

  async function openGreetingCard(replayEnvelope) {
    const ov = ensureOverlayDom();
    const d = await fetchCardData(true);
    renderCardIntoDom(d);

    const env = document.getElementById('txc-envelope');
    const envStage = document.getElementById('txc-env-stage');
    const bookWrap = document.getElementById('txc-book-wrap');
    isOpening = false;
    if (replayEnvelope !== false) {
      isUnsealed = false;
      if (env) env.classList.remove('opening');
      if (envStage) envStage.classList.remove('hidden', 'leaving');
      if (bookWrap) bookWrap.classList.add('hidden');
    } else {
      isUnsealed = true;
      if (envStage) envStage.classList.add('hidden');
      if (bookWrap) bookWrap.classList.remove('hidden');
    }
    ov.classList.remove('hidden');
  }

  function tryAutoDeliver() {
    const tokKey = getCurrentTokenKey();
    try {
      if (localStorage.getItem(SEEN_PREFIX + tokKey) === '1') return;
    } catch (_) {}

    // Avoid colliding with onboarding guide modal
    const onb = document.getElementById('web-onb-modal');
    if (onb && !onb.classList.contains('hidden')) {
      setTimeout(tryAutoDeliver, 2500);
      return;
    }
    openGreetingCard(true);
  }

  root.ToviXmasCard = {
    open: openGreetingCard,
    SVG_ENVELOPE,
  };

  function boot() {
    ensureOverlayDom();
    // Christmas 2026 egg ended: keep greeting card viewable on demand via Settings -> About without auto-popup
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
