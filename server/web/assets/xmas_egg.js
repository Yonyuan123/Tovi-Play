/* ============================================================================
 * Tovi Play · 2026 Christmas Interactive Snow & MD3 Greeting Easter Egg (v556)
 *
 * Inspired by Claude's iconic interactive winter snow physics + Google MD3:
 *  1. 3-Layer Parallax Snowfall + Natural Wind Gusts + Cursor Air-Wake:
 *     - Pure crisp white snow pellets & 6-fold crystal geometries with soft
 *       contrast halo (crystal clear on both warm light cream & dark themes)
 *     - Moving cursor gently parts & swirls mid-air snowflakes like real airflow
 *  2. Organic Sculpted Snowdrift + Live UI Surface Snow-Caps:
 *     - Real 1D heightfield with angle-of-repose avalanche relaxation (NO fake
 *       static background sine wave!)
 *     - Subtle miniature snow-caps accumulate on top of visible cards/topbar
 *       and scatter into powder puffs when brushed by cursor
 *     - Smooth gradual melting when paused or over-tall
 *  3. True Claude-Style Tactile Snowball & Snowman Physics:
 *     - Sweep cursor across snow -> carve velvety trenches & build ramps
 *     - Press & drag on snow -> roll a snowball that grows with distance + rotation
 *     - Release on a slope -> rolls downhill following real dh/dx gradient,
 *       continues growing, and launches off ramps!
 *     - Smoothed multi-frame throw velocity -> toss snowballs across the screen
 *     - Snowball-to-snowball collisions & snowball-vs-snowman toppling
 *     - High-impact drop or oversize crush -> shatters into real snow chunks
 *       that fall back and add mass to the drift!
 *     - Stack 2~3 snowballs -> squash-and-stretch bounce into a snowman with
 *       cursor-tracking eyes, carrot nose, knitted scarf, twig arms & winter hat
 *  4. Real CC0 Artwork Decorations (Santa Hats, Tree, Flying Reindeer Sleigh)
 *     + Optional subtle WebAudio winter chimes & crunch sound effects
 * ============================================================================ */
(function (root) {
  'use strict';

  const SEEN_KEY = 'tovi_xmas_md3_seen_2026';
  const SNOW_OFF_KEY = 'tovi_xmas_md3_snow_off';
  const SFX_ON_KEY = 'tovi_xmas_md3_sfx_on';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }

  function fillRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    ctx.fill();
  }

  const BLESSINGS = [
    '愿每一块方寸表盘，在这个冬夜都亮起温柔的微光。圣诞快乐！',
    '雪花落满屏幕底部，好运落进你的腕间。祝你圣诞快乐，岁岁常安。',
    '在积雪上按住拖动滚出雪球，拖到另一颗雪球上就能叠出小雪人，还能造斜坡把雪球滚飞或砸碎！',
    '感谢陪伴 Tovi Play 走过这个冬天，愿新的一年灵感满格、电量常满。',
    '平安夜与圣诞节的好心情已送达，愿你的每一天都如初雪般轻盈明朗。',
  ];

  const SVG_SNOWFLAKE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:19px;height:19px;"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 9.5L7 12l-2.5 2.5M19.5 9.5L17 12l2.5 2.5"/></svg>`;
  const SVG_BROOM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`;
  const SVG_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:18px;height:18px;"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

  function injectStyles() {
    if (document.getElementById('tovi-xmas-md3-style')) return;
    const st = document.createElement('style');
    st.id = 'tovi-xmas-md3-style';
    st.textContent = `
      #tovi-xmas-canvas {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
        z-index: 9990;
      }
      #tovi-xmas-corner {
        position: fixed;
        right: 16px;
        bottom: 84px;
        z-index: 10020;
        display: flex;
        align-items: center;
        gap: 8px;
        pointer-events: auto;
        touch-action: manipulation;
      }
      @media (min-width: 840px) {
        #tovi-xmas-corner { right: 20px; bottom: 20px; }
      }
      .tx-md3-fab {
        height: 44px;
        min-width: 44px;
        padding: 0 14px;
        border-radius: 16px;
        border: 1px solid rgba(var(--mdui-color-outline-variant, 180,180,190), 0.45);
        background: rgba(var(--mdui-color-surface-container-high, 243,237,247), 0.92);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        color: rgb(var(--mdui-color-on-surface, 28,27,31));
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.06);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        transition: background 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;
        user-select: none;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      .tx-md3-fab svg,
      .tx-md3-fab span {
        pointer-events: none;
      }
      .tx-md3-fab:hover {
        background: rgb(var(--mdui-color-secondary-container, 232,222,248));
        color: rgb(var(--mdui-color-on-secondary-container, 29,25,43));
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.16);
      }
      .tx-md3-fab:active { transform: scale(0.96); }
      .tx-md3-fab-icon { width: 44px; padding: 0; }

      #tovi-xmas-snack {
        position: fixed;
        left: 50%;
        bottom: 84px;
        transform: translateX(-50%);
        z-index: 9993;
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: min(92vw, 540px);
        padding: 10px 14px 10px 16px;
        border-radius: 12px;
        background: rgb(var(--mdui-color-inverse-surface, 49,48,51));
        color: rgb(var(--mdui-color-inverse-on-surface, 244,239,244));
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.22);
        font-size: 13px;
        line-height: 1.45;
        animation: txMd3SnackIn 0.3s cubic-bezier(0.2, 0, 0, 1);
      }
      @media (min-width: 840px) { #tovi-xmas-snack { bottom: 20px; } }
      #tovi-xmas-snack.hidden { display: none !important; }
      @keyframes txMd3SnackIn {
        from { opacity: 0; transform: translate(-50%, 10px); }
        to { opacity: 1; transform: translate(-50%, 0); }
      }
      .tx-md3-snack-action {
        border: none;
        background: transparent;
        color: rgb(var(--mdui-color-inverse-primary, 208,188,255));
        font-size: 13px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 8px;
        cursor: pointer;
        white-space: nowrap;
      }
      .tx-md3-snack-action:hover { background: rgba(255,255,255,0.08); }

      #tovi-xmas-dialog-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10095;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(0, 0, 0, 0.42);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        animation: txMd3Fade 0.2s cubic-bezier(0.2, 0, 0, 1);
        touch-action: manipulation;
      }
      #tovi-xmas-dialog-backdrop.hidden { display: none !important; }
      @keyframes txMd3Fade { from { opacity: 0; } to { opacity: 1; } }

      .tx-md3-dialog {
        width: 100%;
        max-width: 420px;
        max-height: 86dvh;
        overflow-y: auto;
        border-radius: 28px;
        padding: 22px;
        background: rgb(var(--mdui-color-surface-container-high, 243,237,247));
        color: rgb(var(--mdui-color-on-surface, 28,27,31));
        box-shadow: 0 10px 36px rgba(0, 0, 0, 0.22);
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .tx-md3-dialog-head { display: flex; align-items: center; gap: 12px; }
      .tx-md3-icon-badge {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        background: rgb(var(--mdui-color-primary-container, 255,219,209));
        color: rgb(var(--mdui-color-on-primary-container, 59,10,0));
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .tx-md3-dialog-title { font-size: 20px; font-weight: 600; line-height: 1.25; margin: 0; }
      .tx-md3-dialog-sub { font-size: 12.5px; color: rgb(var(--mdui-color-on-surface-variant, 73,69,79)); margin-top: 2px; }
      .tx-md3-quote {
        padding: 14px 16px;
        border-radius: 16px;
        background: rgb(var(--mdui-color-surface-container, 236,230,240));
        font-size: 14px;
        line-height: 1.6;
        color: rgb(var(--mdui-color-on-surface, 28,27,31));
      }
      .tx-md3-tips {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12.5px;
        color: rgb(var(--mdui-color-on-surface-variant, 73,69,79));
        line-height: 1.5;
      }
      .tx-md3-chip-row { display: flex; flex-wrap: wrap; gap: 8px; }
      .tx-md3-chip {
        height: 32px;
        padding: 0 12px;
        border-radius: 8px;
        border: 1px solid rgba(var(--mdui-color-outline, 121,116,126), 0.45);
        background: transparent;
        color: rgb(var(--mdui-color-on-surface, 28,27,31));
        font-size: 12.5px;
        font-weight: 500;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .tx-md3-chip:hover { background: rgba(var(--mdui-color-on-surface, 28,27,31), 0.08); }
      .tx-md3-chip.active {
        border-color: transparent;
        background: rgb(var(--mdui-color-secondary-container, 232,222,248));
        color: rgb(var(--mdui-color-on-secondary-container, 29,25,43));
      }
      .tx-md3-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
      .tx-md3-btn-text {
        height: 38px;
        padding: 0 14px;
        border-radius: 999px;
        border: none;
        background: transparent;
        color: rgb(var(--mdui-color-primary, 180,58,36));
        font-size: 13.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .tx-md3-btn-text:hover { background: rgba(var(--mdui-color-primary, 180,58,36), 0.08); }
      .tx-md3-btn-filled {
        height: 38px;
        padding: 0 20px;
        border-radius: 999px;
        border: none;
        background: rgb(var(--mdui-color-primary, 180,58,36));
        color: rgb(var(--mdui-color-on-primary, 255,255,255));
        font-size: 13.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .tx-md3-btn-filled:hover { filter: brightness(1.06); }

      /* Real CC0 Artwork Decorations (Santa Hat / Tree / Flying Sleigh) */
      .tx-hat-anchor { position: relative !important; overflow: visible !important; }
      .tx-santa-hat {
        position: absolute;
        top: -11px;
        left: -9px;
        width: 28px;
        height: auto;
        transform: rotate(-18deg);
        transform-origin: bottom center;
        pointer-events: none;
        z-index: 5;
        filter: drop-shadow(0 2px 3px rgba(0,0,0,0.22));
        transition: transform 0.25s cubic-bezier(0.2, 0, 0, 1);
      }
      .tx-hat-anchor:hover .tx-santa-hat {
        transform: rotate(-8deg) scale(1.08);
      }
      .tx-santa-hat.bezel-hat {
        top: -22px;
        left: auto;
        right: -14px;
        width: 54px;
        transform: rotate(22deg);
      }
      .tx-santa-hat.gate-hat {
        top: -16px;
        left: -12px;
        width: 42px;
      }

      #tovi-xmas-tree-prop {
        position: fixed;
        left: 16px;
        bottom: 80px;
        z-index: 9991;
        width: 54px;
        height: auto;
        cursor: pointer;
        user-select: none;
        filter: drop-shadow(0 6px 12px rgba(0,0,0,0.18));
        transition: transform 0.25s cubic-bezier(0.2, 0, 0, 1), opacity 0.3s ease;
      }
      @media (min-width: 840px) {
        #tovi-xmas-tree-prop { left: 92px; bottom: 16px; width: 64px; }
      }
      #tovi-xmas-tree-prop:hover { transform: scale(1.08) translateY(-2px); }
      #tovi-xmas-tree-prop.shake { animation: txTreeShake 0.45s ease; }
      @keyframes txTreeShake {
        0%, 100% { transform: rotate(0deg); }
        25% { transform: rotate(-6deg); }
        55% { transform: rotate(5deg); }
        80% { transform: rotate(-2deg); }
      }

      #tovi-xmas-sleigh {
        position: fixed;
        top: 12vh;
        left: -340px;
        width: 240px;
        height: auto;
        z-index: 9992;
        cursor: pointer;
        user-select: none;
        pointer-events: auto;
        display: none;
        will-change: transform;
      }
      @media (max-width: 600px) {
        #tovi-xmas-sleigh { width: 170px; }
        #tovi-xmas-corner {
          right: 10px;
          bottom: calc(70px + env(safe-area-inset-bottom, 0px));
          gap: 6px;
        }
        .tx-md3-fab {
          height: 38px;
          min-width: 38px;
          padding: 0 11px;
          border-radius: 13px;
          font-size: 12px;
          gap: 5px;
        }
        .tx-md3-fab-icon { width: 38px; padding: 0; }
        #tovi-xmas-open-btn { padding: 0 10px; }
        #tovi-xmas-tree-prop {
          left: 10px;
          bottom: calc(68px + env(safe-area-inset-bottom, 0px));
          width: 42px;
        }
        #tovi-xmas-snack {
          bottom: calc(116px + env(safe-area-inset-bottom, 0px));
          font-size: 12px;
          padding: 8px 12px;
        }
      }
    `;
    document.head.appendChild(st);
  }

  function isDarkTheme() {
    return document.documentElement.classList.contains('mdui-theme-dark')
      || document.body.classList.contains('mdui-theme-dark')
      || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  /* Optional subtle WebAudio winter SFX (crunch, poof, cozy chime — 100% synthesized) */
  function createWinterAudio() {
    let ac = null;
    let enabled = lsGet(SFX_ON_KEY) === '1';

    function ctx() {
      if (!enabled) return null;
      if (!ac) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (Ctor) ac = new Ctor();
      }
      if (ac && ac.state === 'suspended') {
        try { ac.resume(); } catch (_) {}
      }
      return ac;
    }

    function playChime() {
      const a = ctx();
      if (!a) return;
      const now = a.currentTime;
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        const osc = a.createOscillator();
        const gain = a.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.045, now + idx * 0.065 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.55);
        osc.connect(gain);
        gain.connect(a.destination);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.6);
      });
    }

    function playPoof(strength) {
      const a = ctx();
      if (!a) return;
      const dur = 0.16;
      const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.8);
      }
      const src = a.createBufferSource();
      src.buffer = buf;
      const filter = a.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 650 + Math.min(800, (strength || 1) * 240);
      filter.Q.value = 0.9;
      const gain = a.createGain();
      gain.gain.value = Math.min(0.09, 0.035 * (strength || 1));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(a.destination);
      src.start();
    }

    return {
      isEnabled: () => enabled,
      toggle: () => {
        enabled = !enabled;
        try { localStorage.setItem(SFX_ON_KEY, enabled ? '1' : '0'); } catch (_) {}
        if (enabled) playChime();
        return enabled;
      },
      playChime,
      playPoof,
    };
  }

  /* Pre-render 7 pure-white crisp snowflake varieties with ultra-clean soft contrast halo
     (No muddy blue-gray tint on warm light backgrounds — pops cleanly like Claude!) */
  function createFlakePalette(dark) {
    const out = [];
    const coreCol = 'rgba(255,255,255,1)';
    const mainCol = dark ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.98)';
    const haloCol = dark ? 'rgba(219,234,254,0.34)' : 'rgba(130,152,182,0.36)';

    // Varieties 0, 1, 2: Small powder dust, medium round pellet, large soft bokeh snow puff
    for (const r of [1.45, 2.55, 3.9]) {
      const s = Math.ceil(r * 5.2);
      const c = document.createElement('canvas');
      c.width = s; c.height = s;
      const g = c.getContext('2d');
      const mid = s / 2;
      if (!dark) {
        g.shadowColor = 'rgba(108, 128, 158, 0.34)';
        g.shadowBlur = r * 1.15;
        g.shadowOffsetY = 0.7;
      }
      const grad = g.createRadialGradient(mid, mid, 0, mid, mid, r * 1.55);
      grad.addColorStop(0, coreCol);
      grad.addColorStop(0.55, mainCol);
      grad.addColorStop(0.85, dark ? haloCol : 'rgba(240,246,255,0.72)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(mid, mid, r * 1.55, 0, Math.PI * 2);
      g.fill();
      out.push({ canvas: c, rotate: false, mass: r * 0.42, layer: r < 2 ? 0 : (r < 3.1 ? 1 : 2) });
    }

    function makeCrystal(size, style) {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const g = c.getContext('2d');
      const mid = size / 2;
      const arm = size * 0.37;
      g.translate(mid, mid);
      g.strokeStyle = coreCol;
      g.fillStyle = coreCol;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.shadowColor = dark ? 'rgba(200,224,255,0.48)' : 'rgba(98,118,148,0.44)';
      g.shadowBlur = dark ? size * 0.16 : size * 0.14;
      g.shadowOffsetY = dark ? 0 : 0.7;

      if (style === 'mini_star') {
        g.lineWidth = 1.2;
        for (let a = 0; a < 6; a++) {
          g.save();
          g.rotate((a * Math.PI) / 3);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -arm); g.stroke();
          g.beginPath();
          g.moveTo(-arm * 0.28, -arm * 0.56); g.lineTo(0, -arm * 0.72); g.lineTo(arm * 0.28, -arm * 0.56);
          g.stroke();
          g.restore();
        }
      } else if (style === 'stellar') {
        g.lineWidth = 1.35;
        g.beginPath();
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3 - Math.PI / 2;
          const x = Math.cos(ang) * arm * 0.34, y = Math.sin(ang) * arm * 0.34;
          if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();
        for (let a = 0; a < 6; a++) {
          g.save();
          g.rotate((a * Math.PI) / 3);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -arm); g.stroke();
          g.beginPath();
          g.moveTo(-arm * 0.28, -arm * 0.58); g.lineTo(0, -arm * 0.78); g.lineTo(arm * 0.28, -arm * 0.58);
          g.stroke();
          g.restore();
        }
      } else if (style === 'dendrite') {
        g.lineWidth = 1.3;
        for (let a = 0; a < 6; a++) {
          g.save();
          g.rotate((a * Math.PI) / 3);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -arm); g.stroke();
          for (const [pos, len] of [[0.42, 0.3], [0.72, 0.24]]) {
            g.beginPath();
            g.moveTo(-arm * len, -arm * (pos - 0.14));
            g.lineTo(0, -arm * pos);
            g.lineTo(arm * len, -arm * (pos - 0.14));
            g.stroke();
          }
          g.restore();
        }
        g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.fill();
      } else {
        g.lineWidth = 1.45;
        g.beginPath();
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3 - Math.PI / 2;
          const x = Math.cos(ang) * arm * 0.28, y = Math.sin(ang) * arm * 0.28;
          if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();
        for (let a = 0; a < 6; a++) {
          g.save();
          g.rotate((a * Math.PI) / 3);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -arm); g.stroke();
          for (const [pos, len] of [[0.45, 0.34], [0.74, 0.25]]) {
            g.beginPath();
            g.moveTo(-arm * len, -arm * (pos - 0.16));
            g.lineTo(0, -arm * pos);
            g.lineTo(arm * len, -arm * (pos - 0.16));
            g.stroke();
          }
          g.beginPath(); g.arc(0, -arm, 1.25, 0, Math.PI * 2); g.fill();
          g.restore();
        }
      }
      return c;
    }

    out.push({ canvas: makeCrystal(15, 'mini_star'), rotate: true, mass: 0.82, layer: 0 });
    out.push({ canvas: makeCrystal(20, 'stellar'), rotate: true, mass: 1.12, layer: 1 });
    out.push({ canvas: makeCrystal(24, 'dendrite'), rotate: true, mass: 1.42, layer: 1 });
    out.push({ canvas: makeCrystal(30, 'ornate'), rotate: true, mass: 1.85, layer: 2 });
    return out;
  }

  function initInteractiveSnow() {
    if (document.getElementById('tovi-xmas-canvas')) return;
    injectStyles();

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = document.createElement('canvas');
    canvas.id = 'tovi-xmas-canvas';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const spritesDark = createFlakePalette(true);
    const spritesLight = createFlakePalette(false);
    const sfx = createWinterAudio();

    let snowActive = !prefersReduced && lsGet(SNOW_OFF_KEY) !== '1';
    let snowIntensity = 1; // 1 = cozy winter, 2.3 = blizzard
    let meltingSweep = false;

    let W = window.innerWidth;
    let H = window.innerHeight;
    const STEP = 4; // Finer 4px heightfield resolution for crisp sculpted ramps & trenches
    let cols = Math.ceil(W / STEP) + 3;
    let drift = new Float32Array(cols);
    let smoothBuf = new Float32Array(cols);

    // Subtle UI ledge snow-caps (Claude-style snow resting on top edges of visible cards/bars)
    let uiLedges = [];
    let lastLedgeScan = 0;

    function scanUiLedges(now) {
      if (now - lastLedgeScan < 950) return;
      lastLedgeScan = now;
      const prevMap = new Map();
      for (const l of uiLedges) {
        if (l.el) prevMap.set(l.el, l.depth);
      }
      const next = [];
      const sels = '.tp-nova-banner, .mdui-card, .hero-card, .item-card, .cr-card, .sb-card, .set-card, .tp-panel';
      const nodes = document.querySelectorAll(sels);
      for (let i = 0; i < nodes.length && next.length < 10; i++) {
        const el = nodes[i];
        if (!el || el.offsetParent === null) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 42) continue;
        if (r.top < 64 || r.top > H - 90 || r.right < 20 || r.left > W - 20) continue;
        const pad = Math.min(18, r.width * 0.08);
        next.push({
          el,
          left: r.left + pad,
          right: r.right - pad,
          top: r.top,
          depth: prevMap.has(el) ? prevMap.get(el) : 1.5,
          seed: (i * 1.7 + 0.5),
        });
      }
      uiLedges = next;
    }

    function seedInitialDrift(baseH) {
      for (let i = 0; i < cols; i++) {
        const t = i / Math.max(1, cols - 1);
        const hill = Math.sin(t * Math.PI * 2.2 + 0.7) * 7 + Math.cos(t * Math.PI * 4.8) * 3.5;
        drift[i] = Math.max(10, (baseH || 22) + hill);
      }
    }

    function resize() {
      const oldDrift = drift;
      const oldCols = cols;
      W = window.innerWidth;
      H = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / STEP) + 3;
      drift = new Float32Array(cols);
      smoothBuf = new Float32Array(cols);
      if (oldDrift && oldCols > 3) {
        for (let i = 0; i < cols; i++) {
          const oi = Math.min(oldCols - 1, Math.floor((i / cols) * oldCols));
          drift[i] = Math.min(H * 0.58, oldDrift[oi]);
        }
      } else {
        seedInitialDrift(22);
      }
      lastLedgeScan = 0;
    }
    resize();
    seedInitialDrift(22);
    window.addEventListener('resize', resize);

    function getGroundH(x) {
      const f = Math.max(0, Math.min(cols - 1.001, x / STEP));
      const i0 = Math.floor(f);
      const frac = f - i0;
      return smoothBuf[i0] * (1 - frac) + smoothBuf[i0 + 1] * frac;
    }

    function getGroundY(x) {
      return H - getGroundH(x);
    }

    // Real terrain slope dh/dx (positive means rising to the right, so gravity pulls left!)
    function getSlopeAt(x) {
      const hL = getGroundH(Math.max(0, x - 10));
      const hR = getGroundH(Math.min(W, x + 10));
      return (hR - hL) / 20;
    }

    function addSnowAt(x, amount, spreadCols) {
      const c = Math.round(x / STEP);
      const rad = spreadCols || 8;
      const maxH = H * 0.58;
      for (let dc = -rad; dc <= rad; dc++) {
        const idx = c + dc;
        if (idx < 0 || idx >= cols) continue;
        const w = Math.cos((dc / (rad + 1)) * (Math.PI / 2));
        drift[idx] = Math.min(maxH, drift[idx] + amount * w * w);
      }
    }

    function carveSnowAt(x, y, radiusPx, pushVx) {
      const c0 = Math.max(0, Math.floor((x - radiusPx) / STEP));
      const c1 = Math.min(cols - 1, Math.ceil((x + radiusPx) / STEP));
      let carved = 0;
      const dir = pushVx >= 0 ? 1 : -1;
      for (let i = c0; i <= c1; i++) {
        const dx = i * STEP - x;
        if (Math.abs(dx) > radiusPx) continue;
        const surfY = H - drift[i];
        const depth = Math.sqrt(Math.max(0, radiusPx * radiusPx - dx * dx));
        const bottomBrush = y + depth * 0.62;
        if (bottomBrush > surfY) {
          const targetH = Math.max(0, H - bottomBrush);
          const diff = drift[i] - targetH;
          if (diff > 0.2) {
            const take = diff * 0.58;
            drift[i] -= take;
            carved += take;
            // Push displaced snow ahead in sweep direction so users can literally sculpt ramps!
            for (const [off, frac] of [[4, 0.34], [7, 0.22]]) {
              const side = i + dir * off;
              if (side >= 0 && side < cols) {
                drift[side] = Math.min(H * 0.58, drift[side] + take * frac);
              }
            }
          }
        }
      }
      return carved;
    }

    function relaxDrift() {
      const maxSlope = 1.65; // Allows fun ramps while keeping crests naturally plush
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < cols - 1; i++) {
          const l = drift[i - 1], m = drift[i], r = drift[i + 1];
          if (m - l > maxSlope) {
            const d = (m - l - maxSlope) * 0.28;
            drift[i] -= d; drift[i - 1] += d;
          }
          if (m - r > maxSlope) {
            const d = (m - r - maxSlope) * 0.28;
            drift[i] -= d; drift[i + 1] += d;
          }
        }
      }
      // Natural slow melt when clearing or when snow is paused
      if (meltingSweep || !snowActive) {
        let anyLeft = false;
        const meltRate = meltingSweep ? 1.85 : 0.035;
        for (let i = 0; i < cols; i++) {
          if (drift[i] > 0) {
            drift[i] = Math.max(0, drift[i] - meltRate);
            if (drift[i] > 0.1) anyLeft = true;
          }
        }
        if (meltingSweep && !anyLeft) meltingSweep = false;
      }
      // 3-tap Gaussian smoothing for ultra-soft pillowy silhouette
      smoothBuf[0] = drift[0];
      smoothBuf[cols - 1] = drift[cols - 1];
      for (let i = 1; i < cols - 1; i++) {
        smoothBuf[i] = drift[i - 1] * 0.22 + drift[i] * 0.56 + drift[i + 1] * 0.22;
      }
    }

    const flakes = [];
    const puffs = [];
    const chunks = []; // Shattered snowball chunks that arc & re-deposit onto drift!
    const glints = [];
    const MAX_FLAKES = 240;

    function makeFlake(randomY) {
      const r = Math.random();
      let kind = 0;
      if (r < 0.22) kind = 0;       // fine winter dust
      else if (r < 0.42) kind = 1;  // medium soft pellet
      else if (r < 0.54) kind = 2;  // large soft bokeh ball
      else if (r < 0.70) kind = 3;  // tiny 6-point crystal
      else if (r < 0.84) kind = 4;  // stellar hex crystal
      else if (r < 0.94) kind = 5;  // branching dendrite
      else kind = 6;                // ornate foreground frost star

      const meta = spritesDark[kind];
      const layer = meta.layer;
      const speedBase = layer === 0 ? 0.65 : (layer === 1 ? 1.2 : 1.85);
      return {
        kind,
        layer,
        x: Math.random() * W,
        y: randomY ? Math.random() * H : -20 - Math.random() * 70,
        vy: speedBase + Math.random() * 0.65,
        vx: (Math.random() - 0.5) * 0.4,
        gustVx: 0,
        gustVy: 0,
        swayAmp: 0.3 + layer * 0.24 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.028,
        scale: 0.75 + Math.random() * 0.42,
        alpha: layer === 0 ? 0.62 : (layer === 1 ? 0.86 : 0.98),
        mass: meta.mass,
      };
    }
    for (let i = 0; i < 145; i++) flakes.push(makeFlake(true));

    for (let i = 0; i < 24; i++) {
      glints.push({
        xFrac: Math.random(),
        depthFrac: 0.06 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
        speed: 0.028 + Math.random() * 0.04,
      });
    }

    function spawnPuff(x, y, vx, vy, count) {
      for (let i = 0; i < count; i++) {
        if (puffs.length > 300) puffs.shift();
        puffs.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 10,
          vx: vx * 0.26 + (Math.random() - 0.5) * 4.4,
          vy: vy * 0.16 - 1.4 - Math.random() * 3.6,
          r: 2.0 + Math.random() * 3.8,
          life: 1,
          decay: 0.02 + Math.random() * 0.018,
        });
      }
    }

    function shatterSnowAt(x, y, radius, impactVx, impactVy) {
      const pieceCount = Math.min(26, Math.max(10, Math.round(radius * 0.75)));
      spawnPuff(x, y, impactVx * 0.3, -2.5, Math.min(38, pieceCount * 2));
      sfx.playPoof(Math.min(2.2, radius / 16));
      for (let i = 0; i < pieceCount; i++) {
        if (chunks.length > 180) chunks.shift();
        const ang = -Math.PI * (0.1 + Math.random() * 0.8);
        const spd = 2.2 + Math.random() * (4.8 + Math.min(4, Math.abs(impactVy || 0) * 0.3));
        chunks.push({
          x: x + (Math.random() - 0.5) * radius * 0.8,
          y: y - Math.random() * radius * 0.6,
          vx: Math.cos(ang) * spd + (impactVx || 0) * 0.25,
          vy: Math.sin(ang) * spd - 1.2,
          r: 2.6 + Math.random() * Math.min(6.5, radius * 0.24),
        });
      }
    }

    const snowObjects = [];
    const SCARF_COLORS = ['#d84326', '#2563eb', '#0d9488', '#e11d48'];
    const HAT_COLORS = ['#b91c1c', '#1e3a8a', '#0f766e', '#7c2d12'];
    let nextObjId = 1;

    // Smoothed pointer velocity buffer for natural, weighty Claude-like snowball tossing
    const pointer = { x: W / 2, y: H / 2, lastX: W / 2, lastY: H / 2, vx: 0, vy: 0, down: false, active: false };
    const velHist = [];
    let rollingBall = null;
    let draggingObj = null;
    let stackPreviewTarget = null;

    function pushVelSample(vx, vy) {
      velHist.push({ vx, vy, t: performance.now() });
      if (velHist.length > 5) velHist.shift();
    }

    function getReleaseVelocity() {
      const now = performance.now();
      let sx = 0, sy = 0, cnt = 0;
      for (const s of velHist) {
        if (now - s.t < 95) { sx += s.vx; sy += s.vy; cnt++; }
      }
      if (!cnt) return { vx: 0, vy: 0 };
      return {
        vx: Math.max(-18, Math.min(18, (sx / cnt) * 0.72)),
        vy: Math.max(-18, Math.min(14, (sy / cnt) * 0.72)),
      };
    }

    function isInteractiveDomTarget(target, ev) {
      const sel = 'button, a, input, textarea, select, [role="button"], mdui-button, mdui-button-icon, mdui-chip, mdui-select, mdui-text-field, mdui-slider, mdui-checkbox, mdui-navigation-bar, #tovi-xmas-corner, #tovi-xmas-dialog-backdrop, #tovi-xmas-snack, #tovi-xcard-overlay, #tovi-xmas-tree-prop, #tovi-xmas-sleigh';
      const checkNode = (n) => {
        let cur = n;
        while (cur && cur !== document && cur !== window) {
          if (cur.nodeType === 1) {
            try {
              if (typeof cur.matches === 'function' && cur.matches(sel)) return true;
              if (typeof cur.closest === 'function' && cur.closest(sel)) return true;
            } catch (_) {}
          }
          cur = cur.parentNode || cur.host;
        }
        return false;
      };
      if (checkNode(target)) return true;
      if (ev && typeof ev.composedPath === 'function') {
        const path = ev.composedPath();
        for (let i = 0; i < path.length; i++) {
          if (checkNode(path[i])) return true;
        }
      }
      return false;
    }

    function hitTestSnowObject(x, y) {
      for (let i = snowObjects.length - 1; i >= 0; i--) {
        const o = snowObjects[i];
        let curY = o.y;
        for (let t = 0; t < o.tiers.length; t++) {
          const r = o.tiers[t];
          const cy = curY - r;
          if (Math.hypot(x - o.x, y - cy) <= r + 13) return o;
          curY -= r * 1.54;
        }
      }
      return null;
    }

    function findStackTarget(obj) {
      for (let i = 0; i < snowObjects.length; i++) {
        const other = snowObjects[i];
        if (other === obj) continue;
        let topY = other.y;
        for (let t = 0; t < other.tiers.length; t++) topY -= other.tiers[t] * (t === 0 ? 1.54 : 1.46);
        const horizDist = Math.abs(obj.x - other.x);
        const vertDist = Math.abs(obj.y - (topY + other.tiers[other.tiers.length - 1] * 0.95));
        if (horizDist < Math.max(36, other.tiers[0] + obj.tiers[0] + 6) && vertDist < 76) {
          return { other, topY };
        }
      }
      return null;
    }

    function onPointerDown(x, y, target, ev) {
      if (!snowActive) return;
      pointer.x = pointer.lastX = x;
      pointer.y = pointer.lastY = y;
      pointer.vx = pointer.vy = 0;
      pointer.active = true;
      velHist.length = 0;
      if (isInteractiveDomTarget(target, ev)) return;

      const hit = hitTestSnowObject(x, y);
      if (hit) {
        draggingObj = hit;
        draggingObj.vx = 0;
        draggingObj.vy = 0;
        draggingObj.squash = 0.08;
        pointer.down = true;
        if (ev && ev.cancelable) ev.preventDefault();
        return;
      }

      const gy = getGroundY(x);
      if (y >= gy - 32 && getGroundH(x) > 5) {
        pointer.down = true;
        rollingBall = { x, y: Math.min(y, gy), r: 9.5, dist: 0, angle: 0 };
        if (ev && ev.cancelable) ev.preventDefault();
      }
    }

    function onPointerMove(x, y) {
      const vx = x - pointer.lastX;
      const vy = y - pointer.lastY;
      pointer.x = x;
      pointer.y = y;
      pointer.vx = vx;
      pointer.vy = vy;
      pointer.active = true;
      pushVelSample(vx, vy);

      if (!snowActive) { pointer.lastX = x; pointer.lastY = y; return; }

      // Brush miniature snow-caps off UI cards when hovering across them!
      const speed = Math.hypot(vx, vy);
      if (speed > 2.2) {
        for (let i = 0; i < uiLedges.length; i++) {
          const l = uiLedges[i];
          if (l.depth > 1.2 && x >= l.left - 8 && x <= l.right + 8 && Math.abs(y - l.top) < 16) {
            l.depth = Math.max(0.5, l.depth - Math.min(2.6, speed * 0.14));
            spawnPuff(x, l.top, vx * 0.7, -1.6, 3);
          }
        }
      }

      if (draggingObj) {
        draggingObj.x = x;
        draggingObj.y = y + draggingObj.tiers[0] * 0.82;
        draggingObj.vx = 0;
        draggingObj.vy = 0;
        stackPreviewTarget = findStackTarget(draggingObj);
      } else if (rollingBall) {
        const step = Math.hypot(vx, vy);
        rollingBall.x = x;
        const gy = getGroundY(x);
        rollingBall.y = Math.min(H - rollingBall.r * 0.55, Math.max(y, gy - rollingBall.r * 0.3));
        if (step > 1.1) {
          const taken = carveSnowAt(x, gy + 5, rollingBall.r + 14, vx);
          rollingBall.dist += step;
          rollingBall.angle += vx / Math.max(8, rollingBall.r);
          rollingBall.r += Math.min(0.62, step * 0.055 + taken * 0.095);
          if (Math.random() < 0.75) spawnPuff(x, gy, vx, vy, 2);

          // Claude-style oversize crush limit! Over-packing a snowball past ~35px bursts it into snow!
          if (rollingBall.r >= 35) {
            shatterSnowAt(rollingBall.x, rollingBall.y - 12, rollingBall.r, vx * 0.5, -3);
            rollingBall = null;
            pointer.down = false;
          }
        }
      } else {
        const gy = getGroundY(x);
        if (y >= gy - 22 && speed > 1.3) {
          const taken = carveSnowAt(x, y, 28, vx);
          if (taken > 0.3) spawnPuff(x, Math.max(gy, y), vx, vy, Math.min(6, Math.ceil(taken * 1.4)));
        }
      }

      pointer.lastX = x;
      pointer.lastY = y;
    }

    function tryStackOrDrop(obj) {
      const hit = findStackTarget(obj);
      if (!hit) return false;
      const { other, topY } = hit;
      const combined = other.tiers.concat(obj.tiers);
      const idx = snowObjects.indexOf(obj);
      if (idx >= 0) snowObjects.splice(idx, 1);

      // 4th tier collapses & shatters into snow chunks (exact Claude behavior!)
      if (combined.length > 3) {
        shatterSnowAt(other.x, topY, other.tiers[0] + 10, 0, -4.5);
        const oIdx = snowObjects.indexOf(other);
        if (oIdx >= 0) snowObjects.splice(oIdx, 1);
        return true;
      }

      combined.sort((a, b) => b - a);
      if (combined.length >= 2) combined[1] = Math.min(combined[1], Math.max(11, combined[0] * 0.76));
      if (combined.length === 3) combined[2] = Math.min(combined[2], Math.max(9.5, combined[1] * 0.78));
      other.tiers = combined;
      other.vx = 0;
      other.vy = 0;
      other.squash = -0.22; // Joyful squash-and-stretch pop!
      spawnPuff(other.x, topY, 0, -2.4, 22);
      sfx.playChime();
      return true;
    }

    function onPointerUp() {
      pointer.down = false;
      stackPreviewTarget = null;
      const rel = getReleaseVelocity();

      if (rollingBall) {
        if (rollingBall.r >= 10.5 || rollingBall.dist > 10) {
          if (snowObjects.length >= 14) snowObjects.shift();
          const newBall = {
            id: nextObjId++,
            x: rollingBall.x,
            y: rollingBall.y,
            vx: rel.vx * 0.75,
            vy: Math.min(-1.2, rel.vy * 0.45),
            angle: rollingBall.angle,
            squash: -0.1,
            tiers: [Math.round(rollingBall.r)],
            scarfColor: SCARF_COLORS[nextObjId % SCARF_COLORS.length],
            hatColor: HAT_COLORS[nextObjId % HAT_COLORS.length],
          };
          snowObjects.push(newBall);
          tryStackOrDrop(newBall);
        }
        rollingBall = null;
      }
      if (draggingObj) {
        const stacked = tryStackOrDrop(draggingObj);
        if (!stacked) {
          draggingObj.vx = rel.vx;
          draggingObj.vy = rel.vy;
        }
        draggingObj = null;
      }
    }

    window.addEventListener('mousedown', (e) => onPointerDown(e.clientX, e.clientY, e.target, e));
    window.addEventListener('mousemove', (e) => onPointerMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', onPointerUp);
    window.addEventListener('mouseleave', () => { pointer.active = false; });
    window.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches[0]) onPointerDown(e.touches[0].clientX, e.touches[0].clientY, e.target, e);
    }, { passive: false });
    window.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchend', onPointerUp);

    /* Tactile plush snow sphere with subtle rotational snow-grain flecks */
    function drawSnowballSphere(cx, cy, r, dark, angle) {
      ctx.save();
      ctx.shadowColor = dark ? 'rgba(0, 8, 24, 0.38)' : 'rgba(92, 108, 134, 0.28)';
      ctx.shadowBlur = r * 0.6;
      ctx.shadowOffsetY = r * 0.2;
      const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.34, r * 0.08, cx, cy, r * 1.06);
      if (dark) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.6, '#f2f6fc');
        grad.addColorStop(0.9, '#d6e2f2');
        grad.addColorStop(1, '#b8cae2');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.66, '#fbfcfe');
        grad.addColorStop(0.9, '#eaeff7');
        grad.addColorStop(1, '#d9e2ee');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle snow dimples rotating with ball roll so rolling feels physical!
      if (angle !== undefined) {
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = dark ? 'rgba(180,200,228,0.32)' : 'rgba(165,180,202,0.28)';
        for (let d = 0; d < 3; d++) {
          const a = angle + d * 2.1;
          const dr = r * (0.42 + d * 0.12);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * dr, cy + Math.sin(a) * dr * 0.85, Math.max(1.2, r * 0.08), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawSnowObject(o, dark) {
      const n = o.tiers.length;
      const sq = o.squash || 0;
      const sx = 1 - sq * 0.55;
      const sy = 1 + sq * 0.7;

      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(sx, sy);
      ctx.translate(-o.x, -o.y);

      const centers = [];
      let curY = o.y;
      for (let t = 0; t < n; t++) {
        const r = o.tiers[t];
        const cy = curY - r;
        centers.push({ cx: o.x, cy, r });
        curY -= r * 1.52;
      }

      // Ground contact occlusion shadow
      ctx.fillStyle = dark ? 'rgba(8,16,32,0.36)' : 'rgba(96,112,138,0.22)';
      ctx.beginPath();
      ctx.ellipse(o.x, o.y + 1.5, o.tiers[0] * 0.94, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twig arms for snowmen
      if (n >= 2) {
        const body = centers[n === 3 ? 1 : 0];
        ctx.strokeStyle = '#7c5338';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(body.cx - body.r * 0.84, body.cy - 2);
        ctx.lineTo(body.cx - body.r * 1.65, body.cy - 10);
        ctx.moveTo(body.cx - body.r * 1.35, body.cy - 7);
        ctx.lineTo(body.cx - body.r * 1.56, body.cy - 14);
        ctx.moveTo(body.cx + body.r * 0.84, body.cy - 2);
        ctx.lineTo(body.cx + body.r * 1.65, body.cy - 10);
        ctx.moveTo(body.cx + body.r * 1.35, body.cy - 7);
        ctx.lineTo(body.cx + body.r * 1.56, body.cy - 14);
        ctx.stroke();
      }

      for (let t = 0; t < n; t++) {
        const c = centers[t];
        drawSnowballSphere(c.cx, c.cy, c.r, dark, n === 1 ? o.angle : undefined);
        if (n === 3 && t === 1) {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath(); ctx.arc(c.cx, c.cy - 3.6, 1.9, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(c.cx, c.cy + 3.6, 1.9, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (n >= 2) {
        const head = centers[n - 1];
        const neck = centers[n - 2];
        const neckY = head.cy + head.r * 0.84;

        // Cozy knitted scarf
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        ctx.strokeStyle = o.scarfColor || '#d84326';
        ctx.lineWidth = Math.max(4, head.r * 0.34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(head.cx - head.r * 0.85, neckY);
        ctx.quadraticCurveTo(head.cx, neckY + 4, head.cx + head.r * 0.85, neckY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(head.cx + head.r * 0.42, neckY + 1.5);
        ctx.quadraticCurveTo(head.cx + head.r * 0.66, neckY + neck.r * 0.5, head.cx + head.r * 0.56, neckY + neck.r * 0.94);
        ctx.stroke();
        ctx.restore();

        // Cozy winter beanie on 3-tier full snowmen
        if (n === 3) {
          ctx.save();
          ctx.fillStyle = o.hatColor || '#b91c1c';
          ctx.beginPath();
          ctx.arc(head.cx, head.cy - head.r * 0.52, head.r * 0.78, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          // White brim & pom-pom
          ctx.fillStyle = '#ffffff';
          fillRoundRect(ctx, head.cx - head.r * 0.88, head.cy - head.r * 0.68, head.r * 1.76, Math.max(3.5, head.r * 0.28), 4);
          ctx.beginPath();
          ctx.arc(head.cx, head.cy - head.r * 1.32, Math.max(2.8, head.r * 0.25), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Glossy cursor-tracking eyes
        const ang = Math.atan2(pointer.y - head.cy, pointer.x - head.cx);
        const lookDist = Math.min(2.4, Math.hypot(pointer.x - head.cx, pointer.y - head.cy) / 55);
        const lx = Math.cos(ang) * lookDist;
        const ly = Math.sin(ang) * lookDist;
        const eyeOffX = head.r * 0.34;
        const eyeY = head.cy - head.r * 0.12;
        const eyeR = Math.max(1.9, head.r * 0.14);
        for (const side of [-1, 1]) {
          const ex = head.cx + side * eyeOffX + lx;
          const ey = eyeY + ly;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(ex, ey, eyeR, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.beginPath(); ctx.arc(ex - eyeR * 0.3, ey - eyeR * 0.3, eyeR * 0.36, 0, Math.PI * 2); ctx.fill();
        }

        // Warm carrot nose
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(head.cx + lx * 0.45, head.cy + head.r * 0.05);
        ctx.lineTo(head.cx + head.r * 0.56 + lx * 0.4, head.cy + head.r * 0.18);
        ctx.lineTo(head.cx + lx * 0.45, head.cy + head.r * 0.3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function traceDriftPath(arr) {
      ctx.beginPath();
      ctx.moveTo(-4, H + 6);
      ctx.lineTo(-4, H - arr[0]);
      for (let i = 0; i < cols - 1; i++) {
        const x0 = i * STEP, y0 = H - arr[i];
        const x1 = (i + 1) * STEP, y1 = H - arr[i + 1];
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      }
      ctx.lineTo(W + 6, H - arr[cols - 1]);
      ctx.lineTo(W + 6, H + 6);
      ctx.closePath();
    }

    /* Subtle miniature snow-caps resting gently on top of visible UI cards */
    function drawUiLedgeCaps(dark) {
      for (let i = 0; i < uiLedges.length; i++) {
        const l = uiLedges[i];
        if (l.depth < 1.0) continue;
        const span = l.right - l.left;
        if (span < 40) continue;
        const h = Math.min(8.5, l.depth);
        ctx.save();
        ctx.shadowColor = dark ? 'rgba(0,0,0,0.28)' : 'rgba(110,126,152,0.22)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 1.5;
        ctx.beginPath();
        ctx.moveTo(l.left, l.top + 1.5);
        const segs = 10;
        for (let s = 0; s <= segs; s++) {
          const frac = s / segs;
          const px = l.left + span * frac;
          const arch = Math.sin(frac * Math.PI);
          const bump = 0.72 + 0.28 * Math.sin(frac * Math.PI * 3 + l.seed);
          const py = l.top + 1.5 - h * arch * bump;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(l.right, l.top + 1.5);
        ctx.closePath();
        ctx.fillStyle = dark ? 'rgba(246, 250, 255, 0.9)' : 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        ctx.restore();
      }
    }

    /* Pure organic Claude-style sculpted snowbank (zero fake static sine hill!) */
    function drawAccumulatedDrift(dark, timeMs) {
      let maxH = 0;
      for (let i = 0; i < cols; i++) {
        if (smoothBuf[i] > maxH) maxH = smoothBuf[i];
      }
      if (maxH < 1.0) return;

      // Primary sculpted drift with crisp soft elevation shadow so white snow pops naturally on warm light surfaces
      ctx.save();
      ctx.shadowColor = dark ? 'rgba(160, 198, 255, 0.24)' : 'rgba(86, 102, 128, 0.22)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = -3;
      traceDriftPath(smoothBuf);
      const grad = ctx.createLinearGradient(0, H - maxH, 0, H);
      if (dark) {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.97)');
        grad.addColorStop(0.32, 'rgba(242, 247, 255, 0.97)');
        grad.addColorStop(0.76, 'rgba(222, 232, 248, 0.98)');
        grad.addColorStop(1, 'rgba(202, 216, 238, 0.99)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
        grad.addColorStop(0.45, 'rgba(250, 252, 255, 0.99)');
        grad.addColorStop(0.84, 'rgba(240, 245, 252, 0.99)');
        grad.addColorStop(1, 'rgba(230, 237, 247, 0.99)');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Delicate translucent sunlit crest sheen right along the real sculpted snow ridge
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H - smoothBuf[0] + 1);
      for (let i = 0; i < cols - 1; i++) {
        const x0 = i * STEP, y0 = H - smoothBuf[i] + 1;
        const x1 = (i + 1) * STEP, y1 = H - smoothBuf[i + 1] + 1;
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      }
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Subtle diamond-dust ice glints embedded in the snowbank
      for (let i = 0; i < glints.length; i++) {
        const g = glints[i];
        const gx = g.xFrac * W;
        const surfY = getGroundY(gx);
        const hHere = H - surfY;
        if (hHere < 14) continue;
        const gy = surfY + 5 + g.depthFrac * Math.max(4, hHere - 9);
        const twinkle = Math.max(0, Math.sin(timeMs * 0.0028 * (1 + g.speed * 10) + g.phase));
        if (twinkle < 0.68) continue;
        const a = (twinkle - 0.68) * 2.8;
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, a).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.2 + a * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function stepSnowObjectPhysics() {
      // 1. Update each snowball / snowman with real slope rolling, ramp launches, and impact shatter
      for (let i = snowObjects.length - 1; i >= 0; i--) {
        const o = snowObjects[i];
        if (o.squash) {
          o.squash *= 0.82;
          if (Math.abs(o.squash) < 0.005) o.squash = 0;
        }
        if (o === draggingObj) continue;

        o.vy += 0.38;
        o.x += o.vx;
        o.y += o.vy;
        o.vx *= 0.986;

        const gy = getGroundY(o.x) + 3.5;
        if (o.y >= gy) {
          const impactVy = o.vy;
          o.y = gy;

          // Claude-style high-drop shatter! Dropping/slamming hard breaks the snowball apart
          if (impactVy > 11.2) {
            shatterSnowAt(o.x, o.y - o.tiers[0] * 0.6, o.tiers[0] + (o.tiers.length - 1) * 8, o.vx, impactVy);
            snowObjects.splice(i, 1);
            continue;
          }

          if (impactVy > 2.4) {
            spawnPuff(o.x, gy, o.vx, -1.2, Math.min(12, Math.round(impactVy * 1.4)));
            o.squash = -Math.min(0.2, impactVy * 0.018);
            o.vy *= -0.18;
          } else {
            o.vy = 0;
          }

          // Real slope-driven rolling for single snowballs (rolls downhill, grows on snow, launches off ramps!)
          if (o.tiers.length === 1) {
            const slope = getSlopeAt(o.x);
            o.vx -= slope * 0.42; // gravity component along terrain slope
            o.vx *= 0.965;
            const speedX = Math.abs(o.vx);
            o.angle = (o.angle || 0) + o.vx / Math.max(8, o.tiers[0]);

            // Rolling across snow naturally packs a bit more snow onto the ball!
            if (speedX > 0.7 && getGroundH(o.x) > 5) {
              const taken = carveSnowAt(o.x, gy + 2, o.tiers[0] * 0.95, o.vx);
              if (taken > 0.05) {
                o.tiers[0] = Math.min(34, o.tiers[0] + Math.min(0.14, taken * 0.06));
                if (Math.random() < 0.35) spawnPuff(o.x, gy, o.vx * 0.4, -0.8, 1);
              }
            }
            if (o.tiers[0] >= 34 && speedX > 2.2) {
              shatterSnowAt(o.x, o.y - 14, o.tiers[0], o.vx, -2.5);
              snowObjects.splice(i, 1);
              continue;
            }
          } else {
            // Snowmen stay grounded firmly with strong friction
            o.vx *= 0.76;
          }
        }

        // Screen edge bounce
        const pad = Math.max(18, o.tiers[0]);
        if (o.x < pad) { o.x = pad; o.vx = Math.abs(o.vx) * 0.55; }
        if (o.x > W - pad) { o.x = W - pad; o.vx = -Math.abs(o.vx) * 0.55; }
      }

      // 2. Pairwise snowball collisions (bump, bounce, or shatter on high-speed impact!)
      for (let i = snowObjects.length - 1; i >= 0; i--) {
        const a = snowObjects[i];
        if (!a || a === draggingObj) continue;
        for (let j = i - 1; j >= 0; j--) {
          const b = snowObjects[j];
          if (!b || b === draggingObj) continue;
          const ar = a.tiers[0], br = b.tiers[0];
          const dx = b.x - a.x;
          const dy = (b.y - br) - (a.y - ar);
          const dist = Math.hypot(dx, dy);
          const minD = ar + br;
          if (dist > 0.01 && dist < minD) {
            const relSpd = Math.hypot(a.vx - b.vx, a.vy - b.vy);
            // High-speed snowball strike shatters the projectile (or topples snowman!)
            if (relSpd > 9.5) {
              const victim = a.tiers.length === 1 ? a : b;
              const vIdx = snowObjects.indexOf(victim);
              if (vIdx >= 0) {
                shatterSnowAt(victim.x, victim.y - victim.tiers[0], victim.tiers[0] + 4, victim.vx, -3);
                snowObjects.splice(vIdx, 1);
                if (vIdx <= i) i--;
                break;
              }
            } else {
              // Elastic impulse separation
              const nx = dx / dist;
              const overlap = (minD - dist) * 0.5;
              a.x -= nx * overlap;
              b.x += nx * overlap;
              const avgVx = (a.vx + b.vx) * 0.5;
              const diff = (a.vx - b.vx) * 0.45;
              a.vx = avgVx - diff;
              b.vx = avgVx + diff;
              a.squash = -0.09;
              b.squash = -0.09;
              if (relSpd > 2.2) spawnPuff((a.x + b.x) / 2, Math.min(a.y, b.y) - 10, 0, -1.5, 5);
            }
          }
        }
      }
    }

    let frameNo = 0;
    function tick(now) {
      frameNo++;
      ctx.clearRect(0, 0, W, H);
      scanUiLedges(now);

      const dark = isDarkTheme();
      const sprites = dark ? spritesDark : spritesLight;

      if (snowActive) {
        const targetFlakes = Math.min(MAX_FLAKES, Math.round(148 * snowIntensity));
        while (flakes.length < targetFlakes) flakes.push(makeFlake(false));
        if (flakes.length > targetFlakes) flakes.length = targetFlakes;

        // Organic gusting wind wave
        const gust = Math.sin(now * 0.00032) * 0.48 + Math.sin(now * 0.00095) * 0.24;
        const pSpd = Math.hypot(pointer.vx, pointer.vy);

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.phase += 0.022;

          // Claude-like aerodynamic cursor air-wake: moving pointer gently swirls & parts nearby falling flakes!
          if (pointer.active && pSpd > 0.8) {
            const dx = f.x - pointer.x;
            const dy = f.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 7800 && d2 > 4) {
              const d = Math.sqrt(d2);
              const inf = (1 - d / 88) * (0.28 + f.layer * 0.14);
              f.gustVx += (pointer.vx * 0.14 + (dx / d) * 1.1) * inf;
              f.gustVy += (pointer.vy * 0.09 + (dy / d) * 0.7) * inf;
            }
          }
          f.gustVx *= 0.93;
          f.gustVy *= 0.93;

          f.y += f.vy * (snowIntensity > 1 ? 1.48 : 1) + f.gustVy;
          f.x += f.vx + gust * (0.65 + f.layer * 0.35) + Math.sin(f.phase) * f.swayAmp + f.gustVx;
          if (f.x < -16) f.x = W + 12;
          if (f.x > W + 16) f.x = -12;

          // Small fraction of snowflakes settle gently onto visible UI card top edges!
          let hitLedge = false;
          if (f.layer <= 1 && uiLedges.length && (i % 5) === 0) {
            for (let lIdx = 0; lIdx < uiLedges.length; lIdx++) {
              const l = uiLedges[lIdx];
              if (f.x >= l.left && f.x <= l.right && Math.abs(f.y - l.top) < 3.5) {
                l.depth = Math.min(8.5, l.depth + 0.14 * (snowIntensity > 1 ? 1.6 : 1));
                Object.assign(f, makeFlake(false));
                hitLedge = true;
                break;
              }
            }
          }
          if (hitLedge) continue;

          const gy = getGroundY(f.x);
          if (f.y >= gy) {
            addSnowAt(f.x, 0.88 * f.mass * (snowIntensity > 1 ? 1.7 : 1), 7);
            Object.assign(f, makeFlake(false));
            continue;
          }

          const spObj = sprites[f.kind];
          const sp = spObj.canvas;
          const dw = sp.width * f.scale;
          const dh = sp.height * f.scale;
          ctx.globalAlpha = f.alpha;
          if (spObj.rotate) {
            f.angle += f.spin;
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.angle);
            ctx.drawImage(sp, -dw / 2, -dh / 2, dw, dh);
            ctx.restore();
          } else {
            ctx.drawImage(sp, f.x - dw / 2, f.y - dh / 2, dw, dh);
          }
        }
        ctx.globalAlpha = 1;
      }

      // Always render melting/existing drift, ledges, snowmen & puffs cleanly even when paused
      relaxDrift();
      drawUiLedgeCaps(dark);
      drawAccumulatedDrift(dark, now);
      stepSnowObjectPhysics();

      // Subtle alignment halo when dragging a snowball into stacking position above another!
      if (draggingObj && stackPreviewTarget) {
        const { other, topY } = stackPreviewTarget;
        const pr = Math.min(22, draggingObj.tiers[0] * 0.9);
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.55)' : 'rgba(216,67,38,0.45)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(other.x, topY - pr * 0.72, pr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < snowObjects.length; i++) {
        drawSnowObject(snowObjects[i], dark);
      }
      if (rollingBall) {
        drawSnowballSphere(rollingBall.x, rollingBall.y, rollingBall.r, dark, rollingBall.angle);
      }

      // Shattered snow chunks arc through gravity and genuinely re-deposit into the snowdrift!
      for (let i = chunks.length - 1; i >= 0; i--) {
        const c = chunks[i];
        c.vy += 0.34;
        c.x += c.vx;
        c.y += c.vy;
        const gy = getGroundY(c.x);
        if (c.y >= gy) {
          addSnowAt(c.x, c.r * 0.48, 5);
          chunks.splice(i, 1);
          continue;
        }
        drawSnowballSphere(c.x, c.y, c.r, dark);
      }

      // Soft powder puffs
      const puffSp = sprites[1].canvas;
      for (let i = puffs.length - 1; i >= 0; i--) {
        const s = puffs[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.11;
        s.life -= s.decay;
        if (s.life <= 0) { puffs.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, s.life * 0.92);
        const sz = s.r * 2.2;
        ctx.drawImage(puffSp, s.x - sz / 2, s.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;

      if (sleighState.active) updateSleighFlight(now, dark);
      pointer.vx *= 0.7;
      pointer.vy *= 0.7;
      requestAnimationFrame(tick);
    }

    // =========================================================================
    // Real CC0 Artwork Decorations: Santa Hats, Ground Tree & Flying Reindeer Sleigh
    // =========================================================================
    function attachSantaHats() {
      const mountHat = (el, extraCls) => {
        if (!el || el.dataset.txHatMounted) return;
        const parent = el.tagName === 'IMG' ? el.parentElement : el;
        if (!parent) return;
        el.dataset.txHatMounted = '1';
        parent.classList.add('tx-hat-anchor');
        const hat = document.createElement('img');
        hat.src = '/assets/xmas/santa_hat.svg?v=557';
        hat.alt = '';
        hat.className = 'tx-santa-hat' + (extraCls ? (' ' + extraCls) : '');
        parent.appendChild(hat);
      };
      mountHat(document.querySelector('.topbar-brand .brand-logo'), '');
      mountHat(document.querySelector('.gate-logo'), 'gate-hat');
      mountHat(document.querySelector('.sb-watch-bezel'), 'bezel-hat');
    }
    attachSantaHats();
    setTimeout(attachSantaHats, 1200);

    const treeProp = document.createElement('img');
    treeProp.id = 'tovi-xmas-tree-prop';
    treeProp.src = '/assets/xmas/christmas_tree.svg?v=557';
    treeProp.alt = '圣诞树';
    treeProp.title = '点一下摇落树上的雪花';
    document.body.appendChild(treeProp);
    treeProp.addEventListener('click', () => {
      treeProp.classList.remove('shake');
      void treeProp.offsetWidth;
      treeProp.classList.add('shake');
      const r = treeProp.getBoundingClientRect();
      spawnPuff(r.left + r.width / 2, r.top + r.height * 0.4, 0, -2, 24);
      addSnowAt(r.left + r.width / 2, 10, 8);
      sfx.playPoof(0.9);
    });

    const sleighEl = document.createElement('img');
    sleighEl.id = 'tovi-xmas-sleigh';
    sleighEl.src = '/assets/xmas/santa_sleigh_silhouette.svg?v=557';
    sleighEl.alt = '圣诞老人麋鹿雪橇';
    sleighEl.title = '点一下向圣诞老人打招呼！';
    document.body.appendChild(sleighEl);

    const sleighState = {
      active: false,
      startTs: 0,
      duration: 9500,
      baseY: 96,
      dir: 1,
      nextSpawnTimer: null,
    };

    function launchSantaSleigh() {
      if (sleighState.active) return;
      sleighState.active = true;
      sleighState.startTs = performance.now();
      sleighState.duration = Math.max(7200, Math.min(11500, W * 7.2));
      sleighState.baseY = Math.max(74, Math.min(H * 0.26, 76 + Math.random() * (H * 0.16)));
      sleighState.dir = Math.random() < 0.72 ? 1 : -1;
      sleighEl.style.display = 'block';
    }

    function scheduleNextSleigh(minMs, maxMs) {
      clearTimeout(sleighState.nextSpawnTimer);
      const delay = minMs + Math.random() * (maxMs - minMs);
      sleighState.nextSpawnTimer = setTimeout(() => {
        if (snowActive && !document.hidden) launchSantaSleigh();
        scheduleNextSleigh(55000, 95000);
      }, delay);
    }

    function updateSleighFlight(now, dark) {
      const p = (now - sleighState.startTs) / sleighState.duration;
      if (p >= 1) {
        sleighState.active = false;
        sleighEl.style.display = 'none';
        return;
      }
      const sw = sleighEl.offsetWidth || 220;
      const startX = sleighState.dir === 1 ? -sw - 40 : W + 40;
      const endX = sleighState.dir === 1 ? W + 40 : -sw - 40;
      const curX = startX + (endX - startX) * p;
      const waveY = sleighState.baseY + Math.sin(p * Math.PI * 3.2) * 26 - Math.sin(p * Math.PI) * 24;
      const tilt = Math.cos(p * Math.PI * 3.2) * 6 * sleighState.dir;
      const flip = sleighState.dir === -1 ? -1 : 1;

      sleighEl.style.left = '0px';
      sleighEl.style.top = '0px';
      sleighEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${waveY.toFixed(1)}px, 0) scaleX(${flip}) rotate(${tilt.toFixed(1)}deg)`;
      sleighEl.style.filter = dark
        ? 'invert(1) brightness(1.08) drop-shadow(0 0 10px rgba(253, 224, 71, 0.55))'
        : 'invert(16%) sepia(72%) saturate(2600%) hue-rotate(348deg) brightness(86%) drop-shadow(0 4px 10px rgba(153, 27, 27, 0.25))';

      if ((frameNo % 3) === 0) {
        const tailX = sleighState.dir === 1 ? (curX + 26) : (curX + sw - 26);
        spawnPuff(tailX, waveY + 34, -sleighState.dir * 2.2, 0.4, 1);
      }
    }

    sleighEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const r = sleighEl.getBoundingClientRect();
      spawnPuff(r.left + r.width / 2, r.top + r.height / 2, 0, -2.5, 36);
      sfx.playChime();
      for (let i = 0; i < 18; i++) {
        const f = makeFlake(false);
        f.x = r.left + Math.random() * r.width;
        f.y = r.top + r.height * 0.6;
        f.vy = 2.2 + Math.random() * 1.4;
        flakes.push(f);
      }
      const snackTxt = snack.querySelector('span');
      if (snackTxt) snackTxt.textContent = '圣诞老人向你挥了挥手，撒下了一捧圣诞好运雪花！';
      snack.classList.remove('hidden');
      setTimeout(() => snack.classList.add('hidden'), 4200);
    });

    scheduleNextSleigh(13000, 17000);
    requestAnimationFrame(tick);

    // Pure Google MD3 UI Controls & Blessing Dialog
    const corner = document.createElement('div');
    corner.id = 'tovi-xmas-corner';
    corner.innerHTML = `
      <button type="button" id="tovi-xmas-clear-btn" class="tx-md3-fab tx-md3-fab-icon" title="融化清理积雪">${SVG_BROOM}</button>
      <button type="button" id="tovi-xmas-card-btn" class="tx-md3-fab" title="打开你的 2026 圣诞专属纪念贺卡">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:17px;height:17px;"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M22 7l-10 6L2 7"/></svg>
        <span>贺卡</span>
      </button>
      <button type="button" id="tovi-xmas-open-btn" class="tx-md3-fab" title="雪花设置与开关">
        ${SVG_SNOWFLAKE}
        <span>雪景</span>
      </button>
    `;
    document.body.appendChild(corner);
    // Stop touch/mouse bubbling out of corner FABs so canvas snow physics can NEVER swallow mobile taps!
    corner.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    corner.addEventListener('mousedown', (e) => e.stopPropagation());
    const cardBtnEl = corner.querySelector('#tovi-xmas-card-btn');
    if (cardBtnEl) {
      cardBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.ToviXmasCard && window.ToviXmasCard.open) window.ToviXmasCard.open(true);
      });
    }

    const snack = document.createElement('div');
    snack.id = 'tovi-xmas-snack';
    snack.className = 'hidden';
    snack.innerHTML = `
      <span>圣诞快乐！光标可拂动雪花、在积雪上堆斜坡或按住滚雪球叠小雪人，高空抛下还会摔碎。</span>
      <button type="button" id="tovi-xmas-snack-more" class="tx-md3-snack-action">玩雪说明</button>
      <button type="button" id="tovi-xmas-snack-close" class="tx-md3-snack-action" style="padding:4px 6px;" aria-label="关闭">${SVG_CLOSE}</button>
    `;
    document.body.appendChild(snack);

    const backdrop = document.createElement('div');
    backdrop.id = 'tovi-xmas-dialog-backdrop';
    backdrop.className = 'hidden';
    backdrop.innerHTML = `
      <div class="tx-md3-dialog" role="dialog" aria-modal="true" aria-labelledby="tx-md3-title">
        <div class="tx-md3-dialog-head">
          <div class="tx-md3-icon-badge" style="padding:4px;"><img src="/assets/xmas/christmas_tree.svg?v=557" alt="" style="width:28px;height:28px;object-fit:contain;" /></div>
          <div>
            <h2 id="tx-md3-title" class="tx-md3-dialog-title">圣诞快乐 · 2026</h2>
            <div class="tx-md3-dialog-sub">Tovi Play 冬日互动雪景物理彩蛋</div>
          </div>
        </div>
        <div id="tx-md3-quote" class="tx-md3-quote"></div>
        <div class="tx-md3-tips">
          <div><b>玩雪物理玩法（直接在本页操作）：</b></div>
          <div>• <b>拂雪造坡</b>：划过空中可扰动雪花气流，划过卡片顶端与底部雪堆可扫雪并堆出斜坡</div>
          <div>• <b>滚球抛砸</b>：在雪堆上<b>按住拖动</b>滚大雪球，松手可顺坡滚落、互相撞击，滚过大或高空砸下会爆碎成雪块</div>
          <div>• <b>叠小雪人</b>：按住雪球拖到另一颗雪球上方即可吸附叠成 2~3 层雪人（戴围巾与绒线帽，第 4 层会压塌）</div>
        </div>
        <div class="tx-md3-chip-row">
          <button type="button" id="tx-chip-card" class="tx-md3-chip active">拆开专属圣诞贺卡</button>
          <button type="button" id="tx-chip-snow" class="tx-md3-chip ${snowActive ? 'active' : ''}">${snowActive ? '飘雪：已开启' : '飘雪：已暂停'}</button>
          <button type="button" id="tx-chip-heavy" class="tx-md3-chip">暴雪加速积雪</button>
          <button type="button" id="tx-chip-sfx" class="tx-md3-chip ${sfx.isEnabled() ? 'active' : ''}">${sfx.isEnabled() ? '冬日音效：开' : '冬日音效：关'}</button>
          <button type="button" id="tx-chip-sleigh" class="tx-md3-chip">召唤麋鹿雪橇</button>
          <button type="button" id="tx-chip-clear" class="tx-md3-chip">融化清空积雪</button>
        </div>
        <div class="tx-md3-actions">
          <button type="button" id="tx-btn-next" class="tx-md3-btn-text">换一句祝福</button>
          <button type="button" id="tx-btn-done" class="tx-md3-btn-filled">去玩雪</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    backdrop.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    backdrop.addEventListener('mousedown', (e) => e.stopPropagation());

    let bIdx = Math.floor(Math.random() * BLESSINGS.length);
    const renderQuote = () => {
      const q = backdrop.querySelector('#tx-md3-quote');
      if (q) q.textContent = BLESSINGS[bIdx % BLESSINGS.length];
    };
    renderQuote();

    const openDialog = (e) => {
      if (e && e.stopPropagation) e.stopPropagation();
      snack.classList.add('hidden');
      backdrop.classList.remove('hidden');
      lsSet(SEEN_KEY, '1');
    };
    const closeDialog = () => backdrop.classList.add('hidden');

    const openBtnEl = corner.querySelector('#tovi-xmas-open-btn');
    if (openBtnEl) openBtnEl.addEventListener('click', openDialog);
    const snackMoreEl = snack.querySelector('#tovi-xmas-snack-more');
    if (snackMoreEl) snackMoreEl.addEventListener('click', openDialog);
    const snackCloseEl = snack.querySelector('#tovi-xmas-snack-close');
    if (snackCloseEl) snackCloseEl.addEventListener('click', () => {
      snack.classList.add('hidden');
      lsSet(SEEN_KEY, '1');
    });
    const doneBtnEl = backdrop.querySelector('#tx-btn-done');
    if (doneBtnEl) doneBtnEl.addEventListener('click', closeDialog);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeDialog(); });

    const nextBtnEl = backdrop.querySelector('#tx-btn-next');
    if (nextBtnEl) nextBtnEl.addEventListener('click', () => {
      bIdx = (bIdx + 1) % BLESSINGS.length;
      renderQuote();
    });

    const clearSnowAll = (e) => {
      if (e && e.stopPropagation) e.stopPropagation();
      for (const o of snowObjects) {
        spawnPuff(o.x, o.y - o.tiers[0], 0, -2, 10);
      }
      snowObjects.length = 0;
      chunks.length = 0;
      rollingBall = null;
      draggingObj = null;
      for (const l of uiLedges) l.depth = 0;
      meltingSweep = true;
      sfx.playPoof(1.1);
      if (window.ToviUiModal && window.ToviUiModal.toast) {
        window.ToviUiModal.toast('已清扫当前积雪（点击右侧「雪景」可暂停下雪）');
      }
    };
    const clearBtnEl = corner.querySelector('#tovi-xmas-clear-btn');
    if (clearBtnEl) clearBtnEl.addEventListener('click', clearSnowAll);
    const chipClearEl = backdrop.querySelector('#tx-chip-clear');
    if (chipClearEl) chipClearEl.addEventListener('click', clearSnowAll);

    const chipCardEl = backdrop.querySelector('#tx-chip-card');
    if (chipCardEl) chipCardEl.addEventListener('click', () => {
      closeDialog();
      if (window.ToviXmasCard && window.ToviXmasCard.open) window.ToviXmasCard.open(true);
    });

    const chipSnowEl = backdrop.querySelector('#tx-chip-snow');
    if (chipSnowEl) chipSnowEl.addEventListener('click', (e) => {
      snowActive = !snowActive;
      lsSet(SNOW_OFF_KEY, snowActive ? '0' : '1');
      e.currentTarget.classList.toggle('active', snowActive);
      e.currentTarget.textContent = snowActive ? '飘雪：已开启（点击关闭）' : '飘雪：已关闭（点击开启）';
      if (!snowActive) {
        sleighState.active = false;
        sleighEl.style.display = 'none';
        snowObjects.length = 0;
        chunks.length = 0;
        for (const l of uiLedges) l.depth = 0;
        meltingSweep = true;
        if (window.ToviUiModal && window.ToviUiModal.toast) {
          window.ToviUiModal.toast('已关闭飘雪特效并清理积雪');
        }
      }
    });

    document.getElementById('tx-chip-sfx').addEventListener('click', (e) => {
      const on = sfx.toggle();
      e.currentTarget.classList.toggle('active', on);
      e.currentTarget.textContent = on ? '冬日音效：开' : '冬日音效：关';
    });

    document.getElementById('tx-chip-sleigh').addEventListener('click', () => {
      closeDialog();
      if (!snowActive) {
        snowActive = true;
        const sb = document.getElementById('tx-chip-snow');
        if (sb) { sb.classList.add('active'); sb.textContent = '飘雪：已开启'; }
      }
      launchSantaSleigh();
    });

    document.getElementById('tx-chip-heavy').addEventListener('click', (e) => {
      snowIntensity = snowIntensity > 1 ? 1 : 2.3;
      e.currentTarget.classList.toggle('active', snowIntensity > 1);
      e.currentTarget.textContent = snowIntensity > 1 ? '暴雪模式：开启' : '暴雪加速积雪';
      if (!snowActive) {
        snowActive = true;
        const sb = document.getElementById('tx-chip-snow');
        if (sb) { sb.classList.add('active'); sb.textContent = '飘雪：已开启'; }
      }
    });

    const seen = (() => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (_) { return false; } })();
    if (!seen) {
      setTimeout(() => {
        const onb = document.getElementById('web-onb-modal');
        if (onb && !onb.classList.contains('hidden')) return;
        snack.classList.remove('hidden');
        setTimeout(() => snack.classList.add('hidden'), 11000);
      }, 900);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInteractiveSnow);
  } else {
    initInteractiveSnow();
  }
})(window);
