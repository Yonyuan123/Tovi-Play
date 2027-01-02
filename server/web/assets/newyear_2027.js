/* ============================================================================
 * Tovi Play · 2027 New Year Celebration & Interactive Easter Eggs
 * Active window: 2027-01-01 ~ 2027-01-20 (CST), auto-retires cleanly afterwards.
 * Features:
 *   1. Topbar subtle gold-red "2027" festival badge (V2 & V1 compatible)
 *   2. Easter Egg #1: Tap Tovi Play Logo 5 times -> full-screen 2027 Fireworks Canvas
 *      + reveals hidden Credit code "TOVI2027" (+66 Credit)
 *   3. Easter Egg #2: Type "2027" anywhere outside inputs -> Fireworks + 2027 Card
 *   4. Interactive 2027 Gilded New Year Fortune Card:
 *      - 8 original watch-enthusiast New Year fortunes (re-rollable)
 *      - One-click direct claim for +88 Credit celebration & +66 Credit code TOVI2027
 *      - 2x Retina PNG Keepsake Card export for sharing
 *   5. Respects prefers-reduced-motion & never blocks guest browsing
 * ============================================================================ */
(function () {
  "use strict";

  const EVENT_END_TS = new Date("2027-01-21T00:00:00+08:00").getTime();
  if (Date.now() > EVENT_END_TS && !/[?&]ny2027=1\b/.test(location.search)) return;

  const SECRET_CODE = "TOVI2027";
  const LS_TOAST_SEEN = "tovi_ny2027_banner_seen_v1";
  const LS_EGG_FOUND = "tovi_ny2027_egg_found_v1";

  const FORTUNES = [
    { rank: "上上签 · 壹", title: "腕间万象新", poem: "新岁启封表盘亮，一键直推零报错。", luck: "2027 折腾手表与代码全部一遍过！" },
    { rank: "大吉签 · 贰", title: "流光溢彩年", poem: "全局字体随心换，百帧顺滑不掉帧。", luck: "今年换上的每套主题都让人一眼惊艳！" },
    { rank: "鸿运签 · 叁", title: "星火满袖间", poem: "每日打卡六十五，创意灵感如泉涌。", luck: "Credit 节节高，作品点赞评论爆棚！" },
    { rank: "顺遂签 · 肆", title: "岁岁无忧行", poem: "双路加速稳如山，固件升级步步安。", luck: "2027 远离黑屏与 Bug，全年丝滑流畅！" },
    { rank: "锦鲤签 · 伍", title: "妙手生华章", poem: "DIY 工坊绘星辰，方寸表屏藏宇宙。", luck: "你创作的作品今年必上全站热度榜！" },
    { rank: "安康签 · 陆", title: "护眼常相伴", poem: "早睡护眼精神足，学业玩机两开花。", luck: "2027 平安喜乐，学业生活顺风顺水！" },
    { rank: "喜乐签 · 柒", title: "表友共此时", poem: "千山万水一屏连，开源星火照新程。", luck: "在 Tovi Play 结识更多志同道合的朋友！" },
    { rank: "长虹签 · 捌", title: "轻舟已过山", poem: "旧岁难题皆成序，新年所愿尽可期。", luck: "2027 所求皆如愿，所行皆坦途！" }
  ];

  let curFortuneIdx = Math.floor(Math.random() * FORTUNES.length);
  let logoClicks = 0;
  let logoClickTimer = null;
  let keyBuf = "";
  let keyTimer = null;
  let fwRunning = false;

  function safeLsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function safeLsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  function prefersReducedMotion() {
    try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
  }
  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function getAuthCreds() {
    // 1. Web V2 (real global is window.ToviV2!)
    try {
      const v2 = window.ToviV2;
      if (v2 && typeof v2.isAuthed === "function" && v2.isAuthed()) {
        const w = (typeof v2.getActiveWatch === "function" ? v2.getActiveWatch() : null) || {};
        const prof = (v2.state && v2.state.profile) || {};
        const tok = w.token || (v2.state && v2.state.activeToken) || "";
        if (tok) {
          return {
            authed: true,
            viaV2: true,
            token: tok,
            session: w.sessionToken || "",
            nickname: prof.nickname || w.alias || "2027 腕间同行者"
          };
        }
      }
    } catch (_) {}
    // 2. Web V1 & cross-version localStorage fallback (tovi_bound_watches_v3)
    try {
      const raw = safeLsGet("tovi_bound_watches_v3") || safeLsGet("tovi_watches_v1");
      const active = safeLsGet("tovi_active_watch_v3") || safeLsGet("tovi_active_watch_v1") || "";
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          const w = arr.find((x) => x && x.token === active && !x._needsReauth) || arr.find((x) => x && x.token && !x._needsReauth);
          if (w && w.token) {
            return { authed: true, viaV2: false, token: w.token, session: w.sessionToken || "", nickname: w.alias || "2027 腕间同行者" };
          }
        }
      }
    } catch (_) {}
    return { authed: false, viaV2: false, token: "", session: "", nickname: "2027 腕间同行者" };
  }

  function showMiniToast(msg) {
    if (window.ToviV2 && typeof window.ToviV2.toast === "function") {
      window.ToviV2.toast(msg);
      return;
    }
    let t = document.getElementById("ny27-mini-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "ny27-mini-toast";
      t.style.cssText = "position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:10120;padding:10px 18px;border-radius:999px;background:rgba(24,14,16,.92);color:#fde68a;border:1px solid rgba(251,191,36,.35);font-size:13px;font-weight:600;box-shadow:0 12px 32px rgba(0,0,0,.35);max-width:90vw;text-align:center;transition:opacity .25s ease;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.style.opacity = "0"; }, 3200);
  }

  function injectStyles() {
    if (document.getElementById("tovi-ny27-style")) return;
    const st = document.createElement("style");
    st.id = "tovi-ny27-style";
    st.textContent = `
      .ny27-pill-btn {
        display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 11px;border-radius:999px;
        border:1px solid rgba(217,119,6,.36);
        background:linear-gradient(135deg,rgba(185,28,28,.12),rgba(245,158,11,.16));
        color:#b91c1c;font-size:12px;font-weight:800;letter-spacing:.03em;cursor:pointer;
        white-space:nowrap;transition:transform .16s ease,box-shadow .16s ease;
      }
      html[data-theme="dark"] .ny27-pill-btn, html.mdui-theme-dark .ny27-pill-btn {
        color:#fcd34d;border-color:rgba(251,191,36,.36);
        background:linear-gradient(135deg,rgba(185,28,28,.3),rgba(217,119,6,.24));
      }
      .ny27-pill-btn:hover { transform:translateY(-1px);box-shadow:0 6px 16px rgba(185,28,28,.2); }
      .ny27-dot { width:6px;height:6px;border-radius:50%;background:#ef4444;box-shadow:0 0 8px #f59e0b; }

      #ny27-overlay {
        position:fixed;inset:0;z-index:10090;display:flex;align-items:center;justify-content:center;padding:16px;
        background:radial-gradient(circle at 50% 25%,rgba(88,16,24,.78),rgba(10,10,14,.88));
        backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
        animation:ny27Fade .26s cubic-bezier(.2,0,0,1);
      }
      #ny27-overlay.hidden { display:none !important; }
      @keyframes ny27Fade { from { opacity:0; } to { opacity:1; } }

      .ny27-card {
        position:relative;width:min(440px,94vw);max-height:90vh;overflow-y:auto;border-radius:22px;
        background:linear-gradient(160deg,#2c0c12 0%,#1a090d 55%,#130a10 100%);
        color:#fef3c7;border:1px solid rgba(251,191,36,.34);
        box-shadow:0 28px 72px rgba(0,0,0,.62), inset 0 1px 0 rgba(254,243,199,.18);
        padding:22px 20px 20px;
      }
      .ny27-close {
        position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:999px;border:1px solid rgba(251,191,36,.26);
        background:rgba(255,255,255,.06);color:#fde68a;font-size:18px;line-height:1;cursor:pointer;
      }
      .ny27-close:hover { background:rgba(239,68,68,.28);color:#fff; }
      .ny27-kicker { font-size:11px;font-weight:800;letter-spacing:2.4px;color:#fbbf24;text-transform:uppercase; }
      .ny27-title { font-size:22px;font-weight:800;margin:6px 0 4px;background:linear-gradient(90deg,#fef3c7,#fbbf24,#fde68a);-webkit-background-clip:text;-webkit-text-fill-color:transparent; }
      .ny27-sub { font-size:12.5px;color:rgba(254,243,199,.74);line-height:1.5; }
      .ny27-fortune {
        margin:14px 0;padding:14px 16px;border-radius:16px;
        background:linear-gradient(135deg,rgba(251,191,36,.12),rgba(239,68,68,.12));
        border:1px solid rgba(251,191,36,.28);
      }
      .ny27-f-rank { display:inline-block;font-size:11px;font-weight:800;padding:2px 9px;border-radius:999px;background:rgba(251,191,36,.2);color:#fde68a;margin-bottom:6px; }
      .ny27-f-title { font-size:17px;font-weight:800;color:#fffbeb; }
      .ny27-f-poem { font-size:13.5px;color:#fde68a;margin-top:4px;letter-spacing:.4px; }
      .ny27-f-luck { font-size:12px;color:rgba(254,243,199,.78);margin-top:6px; }

      .ny27-gift-box {
        display:flex;flex-direction:column;gap:9px;margin:12px 0;
      }
      .ny27-gift-row {
        display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:14px;
        background:rgba(255,255,255,.05);border:1px solid rgba(251,191,36,.18);
      }
      .ny27-gift-info { min-width:0; }
      .ny27-gift-name { font-size:13px;font-weight:700;color:#fffbeb; }
      .ny27-gift-desc { font-size:11.5px;color:rgba(254,243,199,.68);margin-top:2px; }
      .ny27-btn {
        border:0;border-radius:999px;padding:7px 14px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;
        background:linear-gradient(135deg,#f59e0b,#d97706);color:#1c0a0a;transition:transform .14s ease,opacity .14s ease;
      }
      .ny27-btn:hover { transform:scale(1.03); }
      .ny27-btn:disabled { opacity:.55;cursor:default;transform:none; }
      .ny27-btn-ghost {
        background:rgba(254,243,199,.1);color:#fde68a;border:1px solid rgba(251,191,36,.28);
      }
      .ny27-actions { display:flex;gap:8px;flex-wrap:wrap;margin-top:14px; }
      .ny27-actions .ny27-btn { flex:1;min-width:110px;padding:9px 12px;text-align:center; }
      .ny27-egg-hint {
        margin-top:12px;padding-top:10px;border-top:1px dashed rgba(251,191,36,.22);
        font-size:11.5px;color:rgba(254,243,199,.64);line-height:1.55;
      }

      #ny27-float-bar {
        position:fixed;top:70px;right:16px;z-index:9300;max-width:min(340px,calc(100vw - 32px));
        display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;
        background:linear-gradient(135deg,#2a0d12,#1c0b10);color:#fef3c7;
        border:1px solid rgba(251,191,36,.38);box-shadow:0 14px 36px rgba(0,0,0,.38);
        font-size:12.5px;animation:ny27Fade .3s ease;
      }
      #ny27-float-bar button { border:0;cursor:pointer; }
    `;
    document.head.appendChild(st);
  }

  function launchFireworks() {
    if (prefersReducedMotion() || fwRunning) return;
    fwRunning = true;
    const cvs = document.createElement("canvas");
    cvs.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:10110;pointer-events:none;";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    cvs.width = Math.floor(W * dpr);
    cvs.height = Math.floor(H * dpr);
    document.body.appendChild(cvs);
    const ctx = cvs.getContext("2d");
    ctx.scale(dpr, dpr);

    const colors = ["#fbbf24", "#f87171", "#fde68a", "#34d399", "#fb7185", "#fffbeb"];
    const particles = [];
    function burst(cx, cy, count) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const spd = 2.1 + Math.random() * 4.8;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          alpha: 1,
          size: 1.8 + Math.random() * 2.2,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
    }

    burst(W * 0.28, H * 0.34, 42);
    burst(W * 0.72, H * 0.32, 42);
    setTimeout(() => burst(W * 0.5, H * 0.26, 56), 360);
    setTimeout(() => burst(W * 0.38, H * 0.44, 34), 780);
    setTimeout(() => burst(W * 0.64, H * 0.42, 34), 980);

    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, W, H);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.065;
        p.vx *= 0.985;
        p.alpha -= 0.014;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (elapsed < 3200 && particles.length > 0) {
        requestAnimationFrame(frame);
      } else {
        cvs.remove();
        fwRunning = false;
      }
    }
    requestAnimationFrame(frame);
  }

  async function claimCreditEvent(opts, btn) {
    const auth = getAuthCreds();
    if (!auth.authed) {
      showMiniToast("请先绑定手表登录后领取元旦 Credit 福利");
      if (window.ToviV2 && window.ToviV2.social && window.ToviV2.social.openLoginSheet) {
        closeModal();
        window.ToviV2.social.openLoginSheet();
      }
      return;
    }
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "领取中...";
    try {
      const callApi = async (url, reqOpts) => {
        if (auth.viaV2 && window.ToviV2 && typeof window.ToviV2.api === "function") {
          const r = await window.ToviV2.api(url, reqOpts);
          return r.data || {};
        }
        const hdrs = { "Content-Type": "application/json", "X-Watch-Token": auth.token };
        if (auth.session) hdrs["X-Web-Session"] = auth.session;
        const r = await fetch(url, Object.assign({ headers: hdrs, credentials: "same-origin" }, reqOpts || {}));
        return await r.json();
      };
      const body = {};
      if (opts.code) body.code = opts.code;
      else if (opts.eventId) body.eventId = opts.eventId;
      else {
        const evData = await callApi("/api/v1/credits/events");
        const evs = (evData && evData.events) || [];
        const hit = evs.find((e) => e && !e.requiresCode && !e.hasTask && /2027|元旦|新年/.test(String(e.title || "")));
        if (!hit) {
          showMiniToast("元旦直领福利活动暂未开放或已结束");
          btn.disabled = false;
          btn.textContent = origText;
          return;
        }
        body.eventId = hit.id || hit.eventId;
      }
      const data = await callApi("/api/v1/credits/events/claim", { method: "POST", body: JSON.stringify(body) });
      if (data && data.ok) {
        btn.textContent = "已领取 ✓";
        showMiniToast(`🎉 领取成功！+${data.reward} Credit（当前余额 ${data.balance}）`);
        launchFireworks();
        if (window.ToviV2 && typeof window.ToviV2.refreshSession === "function") {
          window.ToviV2.refreshSession();
        }
      } else {
        const err = (data && data.error) || "领取失败";
        if (/已领取/.test(err)) {
          btn.textContent = "已领取 ✓";
        } else {
          btn.disabled = false;
          btn.textContent = origText;
        }
        showMiniToast(err);
      }
    } catch (_) {
      btn.disabled = false;
      btn.textContent = origText;
      showMiniToast("网络请求异常，请稍后重试");
    }
  }

  function exportKeepsakePng() {
    const f = FORTUNES[curFortuneIdx];
    const auth = getAuthCreds();
    const cvs = document.createElement("canvas");
    cvs.width = 960;
    cvs.height = 1280;
    const ctx = cvs.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, 960, 1280);
    bg.addColorStop(0, "#3a0d16");
    bg.addColorStop(0.55, "#1c090e");
    bg.addColorStop(1, "#120912");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 1280);

    // Subtle gold frame
    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, 876, 1196);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 58, 844, 1164);

    // Golden glow orb
    const orb = ctx.createRadialGradient(480, 260, 20, 480, 260, 320);
    orb.addColorStop(0, "rgba(251,191,36,0.22)");
    orb.addColorStop(1, "rgba(251,191,36,0)");
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, 960, 620);

    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("TOVI PLAY · 2027 NEW YEAR KEEPSAKE", 480, 130);

    ctx.fillStyle = "#fef3c7";
    ctx.font = "800 112px system-ui, -apple-system, sans-serif";
    ctx.fillText("2027", 480, 285);

    ctx.fillStyle = "#fde68a";
    ctx.font = "700 38px system-ui, -apple-system, sans-serif";
    ctx.fillText("元旦快乐 · 腕间新篇章", 480, 360);

    ctx.fillStyle = "rgba(254,243,199,0.75)";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(`致：${auth.nickname}`, 480, 445);

    // Fortune box
    ctx.fillStyle = "rgba(251,191,36,0.1)";
    ctx.fillRect(108, 510, 744, 410);
    ctx.strokeStyle = "rgba(251,191,36,0.38)";
    ctx.lineWidth = 2;
    ctx.strokeRect(108, 510, 744, 410);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(f.rank, 480, 585);

    ctx.fillStyle = "#fffbeb";
    ctx.font = "800 54px system-ui, -apple-system, sans-serif";
    ctx.fillText(f.title, 480, 675);

    ctx.fillStyle = "#fde68a";
    ctx.font = "600 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(f.poem, 480, 765);

    ctx.fillStyle = "rgba(254,243,199,0.82)";
    ctx.font = "500 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(f.luck, 480, 845);

    ctx.fillStyle = "rgba(251,191,36,0.75)";
    ctx.font = "700 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(`新年彩蛋密语：${SECRET_CODE}（+66 Credit）`, 480, 1045);

    ctx.fillStyle = "rgba(254,243,199,0.52)";
    ctx.font = "500 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("play.example.com · 开源 RTOS 智能手表生态社区", 480, 1145);

    try {
      const a = document.createElement("a");
      a.download = `ToviPlay_2027_${f.title}.png`;
      a.href = cvs.toDataURL("image/png");
      a.click();
      showMiniToast("已保存 2027 鎏金新年纪念卡 PNG！");
    } catch (_) {
      showMiniToast("当前浏览器不支持直接导出图片");
    }
  }

  function closeModal() {
    const ov = document.getElementById("ny27-overlay");
    if (ov) ov.classList.add("hidden");
  }

  function renderModalContent(ov, eggBanner) {
    const f = FORTUNES[curFortuneIdx];
    const auth = getAuthCreds();
    ov.innerHTML = `
      <div class="ny27-card" role="dialog" aria-modal="true" aria-label="2027 元旦新年彩蛋">
        <button type="button" class="ny27-close" id="ny27-close-btn" aria-label="关闭">&times;</button>
        <div class="ny27-kicker">HAPPY NEW YEAR 2027 · 元旦特别企划</div>
        <div class="ny27-title">2027 新年快乐，${escHtml(auth.nickname)}</div>
        <div class="ny27-sub">${eggBanner ? escHtml(eggBanner) : "感谢陪伴 Tovi Play 走过 2026，2027 我们继续共筑更自由的腕间生态！"}</div>

        <div class="ny27-fortune">
          <div class="ny27-f-rank">${escHtml(f.rank)}</div>
          <div class="ny27-f-title">${escHtml(f.title)}</div>
          <div class="ny27-f-poem">${escHtml(f.poem)}</div>
          <div class="ny27-f-luck">${escHtml(f.luck)}</div>
        </div>

        <div class="ny27-gift-box">
          <div class="ny27-gift-row">
            <div class="ny27-gift-info">
              <div class="ny27-gift-name">🧧 2027 元旦全站庆典福利（+88 Credit）</div>
              <div class="ny27-gift-desc">无门槛直接领取，截止 2027-01-16</div>
            </div>
            <button type="button" class="ny27-btn" id="ny27-claim-direct">一键领取</button>
          </div>
          <div class="ny27-gift-row">
            <div class="ny27-gift-info">
              <div class="ny27-gift-name">✨ 隐藏彩蛋密语：<b>${SECRET_CODE}</b>（+66 Credit）</div>
              <div class="ny27-gift-desc">点击直接兑换，或在 QQ 群发 /领口令 ${SECRET_CODE}</div>
            </div>
            <button type="button" class="ny27-btn" id="ny27-claim-egg">兑换 +66</button>
          </div>
        </div>

        <div class="ny27-actions">
          <button type="button" class="ny27-btn ny27-btn-ghost" id="ny27-reroll">🎋 再摇一签</button>
          <button type="button" class="ny27-btn ny27-btn-ghost" id="ny27-fireworks">🎆 放烟花</button>
          <button type="button" class="ny27-btn" id="ny27-export-png">🖼️ 保存纪念卡</button>
        </div>

        <div class="ny27-egg-hint">
          <b>彩蛋玩法</b>：① 连续点击官网顶部 Logo 5 次可放烟花；② 电脑端直接敲键盘 <b>2027</b> 召唤纪念卡；③ QQ 群发 <b>/新年</b> 或「新年快乐」抽 2027 幸运签！
        </div>
      </div>
    `;
    ov.querySelector("#ny27-close-btn").onclick = closeModal;
    ov.querySelector("#ny27-reroll").onclick = () => {
      curFortuneIdx = (curFortuneIdx + 1 + Math.floor(Math.random() * (FORTUNES.length - 1))) % FORTUNES.length;
      renderModalContent(ov, eggBanner);
    };
    ov.querySelector("#ny27-fireworks").onclick = () => launchFireworks();
    ov.querySelector("#ny27-export-png").onclick = () => exportKeepsakePng();
    ov.querySelector("#ny27-claim-direct").onclick = (e) => claimCreditEvent({}, e.currentTarget);
    ov.querySelector("#ny27-claim-egg").onclick = (e) => claimCreditEvent({ code: SECRET_CODE }, e.currentTarget);
  }

  function openNewYearModal(eggBanner) {
    injectStyles();
    let ov = document.getElementById("ny27-overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "ny27-overlay";
      ov.addEventListener("click", (e) => { if (e.target === ov) closeModal(); });
      document.body.appendChild(ov);
    }
    ov.classList.remove("hidden");
    renderModalContent(ov, eggBanner);
  }

  function triggerEasterEgg(sourceLabel) {
    safeLsSet(LS_EGG_FOUND, "1");
    launchFireworks();
    openNewYearModal(`🎉 你触发了「${sourceLabel}」隐藏彩蛋！专属密语 ${SECRET_CODE} 已解锁！`);
  }

  function mountTopbarBadge() {
    injectStyles();
    if (document.getElementById("tovi-ny27-btn")) return;
    const btn = document.createElement("button");
    btn.id = "tovi-ny27-btn";
    btn.type = "button";
    btn.className = "ny27-pill-btn";
    btn.title = "2027 元旦新年福利与隐藏彩蛋";
    btn.innerHTML = `<span class="ny27-dot"></span><span>2027</span>`;
    btn.addEventListener("click", () => openNewYearModal());

    const v2Act = document.querySelector(".v2-top-actions");
    if (v2Act) {
      v2Act.insertBefore(btn, v2Act.firstChild);
      return;
    }
    const v1Act = document.querySelector(".topbar-actions");
    if (v1Act) {
      v1Act.insertBefore(btn, v1Act.firstChild);
    }
  }

  function bindEasterEggListeners() {
    // 1. Tap topbar Logo 5 times within 2.2s -> Fireworks + Hidden Easter Egg!
    document.addEventListener("click", (ev) => {
      const brand = ev.target && ev.target.closest && ev.target.closest(".v2-brand, .topbar-brand");
      if (!brand) return;
      logoClicks += 1;
      clearTimeout(logoClickTimer);
      logoClickTimer = setTimeout(() => { logoClicks = 0; }, 2200);
      if (logoClicks === 3) {
        showMiniToast("✨ 再连点 2 下 Logo 解锁 2027 新年彩蛋...");
      } else if (logoClicks >= 5) {
        logoClicks = 0;
        ev.preventDefault();
        triggerEasterEgg("Logo 五连击");
      }
    });

    // 2. Type "2027" outside inputs -> Fireworks + 2027 Card!
    document.addEventListener("keydown", (ev) => {
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ev.target && ev.target.isContentEditable)) return;
      if (ev.key && /^[0-9]$/.test(ev.key)) {
        keyBuf = (keyBuf + ev.key).slice(-4);
        clearTimeout(keyTimer);
        keyTimer = setTimeout(() => { keyBuf = ""; }, 2600);
        if (keyBuf === "2027") {
          keyBuf = "";
          triggerEasterEgg("键盘暗语 2027");
        }
      }
    });
  }

  function showFirstVisitFloatBar() {
    if (safeLsGet(LS_TOAST_SEEN) === "1") return;
    if (/[?&]embed=/.test(location.search)) return;
    safeLsSet(LS_TOAST_SEEN, "1");
    setTimeout(() => {
      if (document.getElementById("ny27-float-bar")) return;
      injectStyles();
      const bar = document.createElement("div");
      bar.id = "ny27-float-bar";
      bar.innerHTML = `
        <div style="flex:1;min-width:0;line-height:1.45;">
          <b style="color:#fde68a;">🎉 2027 元旦快乐！</b><br/>
          <span style="opacity:.86;">领取 +88 Credit 元旦福利 & 拆开新年彩蛋签</span>
        </div>
        <button type="button" id="ny27-fb-open" style="padding:6px 12px;border-radius:999px;background:#f59e0b;color:#1c0a0a;font-size:12px;font-weight:800;">拆开</button>
        <button type="button" id="ny27-fb-close" style="background:transparent;color:#fde68a;font-size:16px;padding:2px 4px;" aria-label="关闭">&times;</button>
      `;
      document.body.appendChild(bar);
      bar.querySelector("#ny27-fb-open").onclick = () => { bar.remove(); launchFireworks(); openNewYearModal(); };
      bar.querySelector("#ny27-fb-close").onclick = () => bar.remove();
      setTimeout(() => { if (bar.parentNode) bar.remove(); }, 12000);
    }, 1800);
  }

  function init() {
    mountTopbarBadge();
    bindEasterEggListeners();
    showFirstVisitFloatBar();
    if (/[?&]ny2027=1\b/.test(location.search)) {
      setTimeout(() => { launchFireworks(); openNewYearModal(); }, 450);
    }
  }

  window.ToviNewYear2027 = { open: openNewYearModal, fireworks: launchFireworks };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
