(function() {
  "use strict";
  const EVENT_END_TS = (/* @__PURE__ */ new Date("2027-01-21T00:00:00+08:00")).getTime();
  if (Date.now() > EVENT_END_TS && !/[?&]ny2027=1\b/.test(location.search)) return;
  const SECRET_CODE = "TOVI2027";
  const LS_TOAST_SEEN = "tovi_ny2027_banner_seen_v1";
  const LS_EGG_FOUND = "tovi_ny2027_egg_found_v1";
  const FORTUNES = [
    { rank: "\u4E0A\u4E0A\u7B7E \xB7 \u58F9", title: "\u8155\u95F4\u4E07\u8C61\u65B0", poem: "\u65B0\u5C81\u542F\u5C01\u8868\u76D8\u4EAE\uFF0C\u4E00\u952E\u76F4\u63A8\u96F6\u62A5\u9519\u3002", luck: "2027 \u6298\u817E\u624B\u8868\u4E0E\u4EE3\u7801\u5168\u90E8\u4E00\u904D\u8FC7\uFF01" },
    { rank: "\u5927\u5409\u7B7E \xB7 \u8D30", title: "\u6D41\u5149\u6EA2\u5F69\u5E74", poem: "\u5168\u5C40\u5B57\u4F53\u968F\u5FC3\u6362\uFF0C\u767E\u5E27\u987A\u6ED1\u4E0D\u6389\u5E27\u3002", luck: "\u4ECA\u5E74\u6362\u4E0A\u7684\u6BCF\u5957\u4E3B\u9898\u90FD\u8BA9\u4EBA\u4E00\u773C\u60CA\u8273\uFF01" },
    { rank: "\u9E3F\u8FD0\u7B7E \xB7 \u53C1", title: "\u661F\u706B\u6EE1\u8896\u95F4", poem: "\u6BCF\u65E5\u6253\u5361\u516D\u5341\u4E94\uFF0C\u521B\u610F\u7075\u611F\u5982\u6CC9\u6D8C\u3002", luck: "Credit \u8282\u8282\u9AD8\uFF0C\u4F5C\u54C1\u70B9\u8D5E\u8BC4\u8BBA\u7206\u68DA\uFF01" },
    { rank: "\u987A\u9042\u7B7E \xB7 \u8086", title: "\u5C81\u5C81\u65E0\u5FE7\u884C", poem: "\u53CC\u8DEF\u52A0\u901F\u7A33\u5982\u5C71\uFF0C\u56FA\u4EF6\u5347\u7EA7\u6B65\u6B65\u5B89\u3002", luck: "2027 \u8FDC\u79BB\u9ED1\u5C4F\u4E0E Bug\uFF0C\u5168\u5E74\u4E1D\u6ED1\u6D41\u7545\uFF01" },
    { rank: "\u9526\u9CA4\u7B7E \xB7 \u4F0D", title: "\u5999\u624B\u751F\u534E\u7AE0", poem: "DIY \u5DE5\u574A\u7ED8\u661F\u8FB0\uFF0C\u65B9\u5BF8\u8868\u5C4F\u85CF\u5B87\u5B99\u3002", luck: "\u4F60\u521B\u4F5C\u7684\u4F5C\u54C1\u4ECA\u5E74\u5FC5\u4E0A\u5168\u7AD9\u70ED\u5EA6\u699C\uFF01" },
    { rank: "\u5B89\u5EB7\u7B7E \xB7 \u9646", title: "\u62A4\u773C\u5E38\u76F8\u4F34", poem: "\u65E9\u7761\u62A4\u773C\u7CBE\u795E\u8DB3\uFF0C\u5B66\u4E1A\u73A9\u673A\u4E24\u5F00\u82B1\u3002", luck: "2027 \u5E73\u5B89\u559C\u4E50\uFF0C\u5B66\u4E1A\u751F\u6D3B\u987A\u98CE\u987A\u6C34\uFF01" },
    { rank: "\u559C\u4E50\u7B7E \xB7 \u67D2", title: "\u8868\u53CB\u5171\u6B64\u65F6", poem: "\u5343\u5C71\u4E07\u6C34\u4E00\u5C4F\u8FDE\uFF0C\u5F00\u6E90\u661F\u706B\u7167\u65B0\u7A0B\u3002", luck: "\u5728 Tovi Play \u7ED3\u8BC6\u66F4\u591A\u5FD7\u540C\u9053\u5408\u7684\u670B\u53CB\uFF01" },
    { rank: "\u957F\u8679\u7B7E \xB7 \u634C", title: "\u8F7B\u821F\u5DF2\u8FC7\u5C71", poem: "\u65E7\u5C81\u96BE\u9898\u7686\u6210\u5E8F\uFF0C\u65B0\u5E74\u6240\u613F\u5C3D\u53EF\u671F\u3002", luck: "2027 \u6240\u6C42\u7686\u5982\u613F\uFF0C\u6240\u884C\u7686\u5766\u9014\uFF01" }
  ];
  let curFortuneIdx = Math.floor(Math.random() * FORTUNES.length);
  let logoClicks = 0;
  let logoClickTimer = null;
  let keyBuf = "";
  let keyTimer = null;
  let fwRunning = false;
  function safeLsGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (_) {
      return null;
    }
  }
  function safeLsSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (_) {
    }
  }
  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) {
      return false;
    }
  }
  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  function getAuthCreds() {
    try {
      const v2 = window.ToviV2;
      if (v2 && typeof v2.isAuthed === "function" && v2.isAuthed()) {
        const w = (typeof v2.getActiveWatch === "function" ? v2.getActiveWatch() : null) || {};
        const prof = v2.state && v2.state.profile || {};
        const tok = w.token || v2.state && v2.state.activeToken || "";
        if (tok) {
          return {
            authed: true,
            viaV2: true,
            token: tok,
            session: w.sessionToken || "",
            nickname: prof.nickname || w.alias || "2027 \u8155\u95F4\u540C\u884C\u8005"
          };
        }
      }
    } catch (_) {
    }
    try {
      const raw = safeLsGet("tovi_bound_watches_v3") || safeLsGet("tovi_watches_v1");
      const active = safeLsGet("tovi_active_watch_v3") || safeLsGet("tovi_active_watch_v1") || "";
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          const w = arr.find((x) => x && x.token === active && !x._needsReauth) || arr.find((x) => x && x.token && !x._needsReauth);
          if (w && w.token) {
            return { authed: true, viaV2: false, token: w.token, session: w.sessionToken || "", nickname: w.alias || "2027 \u8155\u95F4\u540C\u884C\u8005" };
          }
        }
      }
    } catch (_) {
    }
    return { authed: false, viaV2: false, token: "", session: "", nickname: "2027 \u8155\u95F4\u540C\u884C\u8005" };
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
    t._tm = setTimeout(() => {
      t.style.opacity = "0";
    }, 3200);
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
        const ang = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.25;
        const spd = 2.1 + Math.random() * 4.8;
        particles.push({
          x: cx,
          y: cy,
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
      showMiniToast("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868\u767B\u5F55\u540E\u9886\u53D6\u5143\u65E6 Credit \u798F\u5229");
      if (window.ToviV2 && window.ToviV2.social && window.ToviV2.social.openLoginSheet) {
        closeModal();
        window.ToviV2.social.openLoginSheet();
      }
      return;
    }
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "\u9886\u53D6\u4E2D...";
    try {
      const callApi = async (url, reqOpts) => {
        if (auth.viaV2 && window.ToviV2 && typeof window.ToviV2.api === "function") {
          const r2 = await window.ToviV2.api(url, reqOpts);
          return r2.data || {};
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
        const evs = evData && evData.events || [];
        const hit = evs.find((e) => e && !e.requiresCode && !e.hasTask && /2027|元旦|新年/.test(String(e.title || "")));
        if (!hit) {
          showMiniToast("\u5143\u65E6\u76F4\u9886\u798F\u5229\u6D3B\u52A8\u6682\u672A\u5F00\u653E\u6216\u5DF2\u7ED3\u675F");
          btn.disabled = false;
          btn.textContent = origText;
          return;
        }
        body.eventId = hit.id || hit.eventId;
      }
      const data = await callApi("/api/v1/credits/events/claim", { method: "POST", body: JSON.stringify(body) });
      if (data && data.ok) {
        btn.textContent = "\u5DF2\u9886\u53D6 \u2713";
        showMiniToast(`\u{1F389} \u9886\u53D6\u6210\u529F\uFF01+${data.reward} Credit\uFF08\u5F53\u524D\u4F59\u989D ${data.balance}\uFF09`);
        launchFireworks();
        if (window.ToviV2 && typeof window.ToviV2.refreshSession === "function") {
          window.ToviV2.refreshSession();
        }
      } else {
        const err = data && data.error || "\u9886\u53D6\u5931\u8D25";
        if (/已领取/.test(err)) {
          btn.textContent = "\u5DF2\u9886\u53D6 \u2713";
        } else {
          btn.disabled = false;
          btn.textContent = origText;
        }
        showMiniToast(err);
      }
    } catch (_) {
      btn.disabled = false;
      btn.textContent = origText;
      showMiniToast("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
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
    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, 876, 1196);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 58, 844, 1164);
    const orb = ctx.createRadialGradient(480, 260, 20, 480, 260, 320);
    orb.addColorStop(0, "rgba(251,191,36,0.22)");
    orb.addColorStop(1, "rgba(251,191,36,0)");
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, 960, 620);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("TOVI PLAY \xB7 2027 NEW YEAR KEEPSAKE", 480, 130);
    ctx.fillStyle = "#fef3c7";
    ctx.font = "800 112px system-ui, -apple-system, sans-serif";
    ctx.fillText("2027", 480, 285);
    ctx.fillStyle = "#fde68a";
    ctx.font = "700 38px system-ui, -apple-system, sans-serif";
    ctx.fillText("\u5143\u65E6\u5FEB\u4E50 \xB7 \u8155\u95F4\u65B0\u7BC7\u7AE0", 480, 360);
    ctx.fillStyle = "rgba(254,243,199,0.75)";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(`\u81F4\uFF1A${auth.nickname}`, 480, 445);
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
    ctx.fillText(`\u65B0\u5E74\u5F69\u86CB\u5BC6\u8BED\uFF1A${SECRET_CODE}\uFF08+66 Credit\uFF09`, 480, 1045);
    ctx.fillStyle = "rgba(254,243,199,0.52)";
    ctx.font = "500 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("play.example.com \xB7 \u5F00\u6E90 RTOS \u667A\u80FD\u624B\u8868\u751F\u6001\u793E\u533A", 480, 1145);
    try {
      const a = document.createElement("a");
      a.download = `ToviPlay_2027_${f.title}.png`;
      a.href = cvs.toDataURL("image/png");
      a.click();
      showMiniToast("\u5DF2\u4FDD\u5B58 2027 \u938F\u91D1\u65B0\u5E74\u7EAA\u5FF5\u5361 PNG\uFF01");
    } catch (_) {
      showMiniToast("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u76F4\u63A5\u5BFC\u51FA\u56FE\u7247");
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
      <div class="ny27-card" role="dialog" aria-modal="true" aria-label="2027 \u5143\u65E6\u65B0\u5E74\u5F69\u86CB">
        <button type="button" class="ny27-close" id="ny27-close-btn" aria-label="\u5173\u95ED">&times;</button>
        <div class="ny27-kicker">HAPPY NEW YEAR 2027 \xB7 \u5143\u65E6\u7279\u522B\u4F01\u5212</div>
        <div class="ny27-title">2027 \u65B0\u5E74\u5FEB\u4E50\uFF0C${escHtml(auth.nickname)}</div>
        <div class="ny27-sub">${eggBanner ? escHtml(eggBanner) : "\u611F\u8C22\u966A\u4F34 Tovi Play \u8D70\u8FC7 2026\uFF0C2027 \u6211\u4EEC\u7EE7\u7EED\u5171\u7B51\u66F4\u81EA\u7531\u7684\u8155\u95F4\u751F\u6001\uFF01"}</div>

        <div class="ny27-fortune">
          <div class="ny27-f-rank">${escHtml(f.rank)}</div>
          <div class="ny27-f-title">${escHtml(f.title)}</div>
          <div class="ny27-f-poem">${escHtml(f.poem)}</div>
          <div class="ny27-f-luck">${escHtml(f.luck)}</div>
        </div>

        <div class="ny27-gift-box">
          <div class="ny27-gift-row">
            <div class="ny27-gift-info">
              <div class="ny27-gift-name">\u{1F9E7} 2027 \u5143\u65E6\u5168\u7AD9\u5E86\u5178\u798F\u5229\uFF08+88 Credit\uFF09</div>
              <div class="ny27-gift-desc">\u65E0\u95E8\u69DB\u76F4\u63A5\u9886\u53D6\uFF0C\u622A\u6B62 2027-01-16</div>
            </div>
            <button type="button" class="ny27-btn" id="ny27-claim-direct">\u4E00\u952E\u9886\u53D6</button>
          </div>
          <div class="ny27-gift-row">
            <div class="ny27-gift-info">
              <div class="ny27-gift-name">\u2728 \u9690\u85CF\u5F69\u86CB\u5BC6\u8BED\uFF1A<b>${SECRET_CODE}</b>\uFF08+66 Credit\uFF09</div>
              <div class="ny27-gift-desc">\u70B9\u51FB\u76F4\u63A5\u5151\u6362\uFF0C\u6216\u5728 QQ \u7FA4\u53D1 /\u9886\u53E3\u4EE4 ${SECRET_CODE}</div>
            </div>
            <button type="button" class="ny27-btn" id="ny27-claim-egg">\u5151\u6362 +66</button>
          </div>
        </div>

        <div class="ny27-actions">
          <button type="button" class="ny27-btn ny27-btn-ghost" id="ny27-reroll">\u{1F38B} \u518D\u6447\u4E00\u7B7E</button>
          <button type="button" class="ny27-btn ny27-btn-ghost" id="ny27-fireworks">\u{1F386} \u653E\u70DF\u82B1</button>
          <button type="button" class="ny27-btn" id="ny27-export-png">\u{1F5BC}\uFE0F \u4FDD\u5B58\u7EAA\u5FF5\u5361</button>
        </div>

        <div class="ny27-egg-hint">
          <b>\u5F69\u86CB\u73A9\u6CD5</b>\uFF1A\u2460 \u8FDE\u7EED\u70B9\u51FB\u5B98\u7F51\u9876\u90E8 Logo 5 \u6B21\u53EF\u653E\u70DF\u82B1\uFF1B\u2461 \u7535\u8111\u7AEF\u76F4\u63A5\u6572\u952E\u76D8 <b>2027</b> \u53EC\u5524\u7EAA\u5FF5\u5361\uFF1B\u2462 QQ \u7FA4\u53D1 <b>/\u65B0\u5E74</b> \u6216\u300C\u65B0\u5E74\u5FEB\u4E50\u300D\u62BD 2027 \u5E78\u8FD0\u7B7E\uFF01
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
      ov.addEventListener("click", (e) => {
        if (e.target === ov) closeModal();
      });
      document.body.appendChild(ov);
    }
    ov.classList.remove("hidden");
    renderModalContent(ov, eggBanner);
  }
  function triggerEasterEgg(sourceLabel) {
    safeLsSet(LS_EGG_FOUND, "1");
    launchFireworks();
    openNewYearModal(`\u{1F389} \u4F60\u89E6\u53D1\u4E86\u300C${sourceLabel}\u300D\u9690\u85CF\u5F69\u86CB\uFF01\u4E13\u5C5E\u5BC6\u8BED ${SECRET_CODE} \u5DF2\u89E3\u9501\uFF01`);
  }
  function mountTopbarBadge() {
    injectStyles();
    if (document.getElementById("tovi-ny27-btn")) return;
    const btn = document.createElement("button");
    btn.id = "tovi-ny27-btn";
    btn.type = "button";
    btn.className = "ny27-pill-btn";
    btn.title = "2027 \u5143\u65E6\u65B0\u5E74\u798F\u5229\u4E0E\u9690\u85CF\u5F69\u86CB";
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
    document.addEventListener("click", (ev) => {
      const brand = ev.target && ev.target.closest && ev.target.closest(".v2-brand, .topbar-brand");
      if (!brand) return;
      logoClicks += 1;
      clearTimeout(logoClickTimer);
      logoClickTimer = setTimeout(() => {
        logoClicks = 0;
      }, 2200);
      if (logoClicks === 3) {
        showMiniToast("\u2728 \u518D\u8FDE\u70B9 2 \u4E0B Logo \u89E3\u9501 2027 \u65B0\u5E74\u5F69\u86CB...");
      } else if (logoClicks >= 5) {
        logoClicks = 0;
        ev.preventDefault();
        triggerEasterEgg("Logo \u4E94\u8FDE\u51FB");
      }
    });
    document.addEventListener("keydown", (ev) => {
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ev.target && ev.target.isContentEditable) return;
      if (ev.key && /^[0-9]$/.test(ev.key)) {
        keyBuf = (keyBuf + ev.key).slice(-4);
        clearTimeout(keyTimer);
        keyTimer = setTimeout(() => {
          keyBuf = "";
        }, 2600);
        if (keyBuf === "2027") {
          keyBuf = "";
          triggerEasterEgg("\u952E\u76D8\u6697\u8BED 2027");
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
          <b style="color:#fde68a;">\u{1F389} 2027 \u5143\u65E6\u5FEB\u4E50\uFF01</b><br/>
          <span style="opacity:.86;">\u9886\u53D6 +88 Credit \u5143\u65E6\u798F\u5229 & \u62C6\u5F00\u65B0\u5E74\u5F69\u86CB\u7B7E</span>
        </div>
        <button type="button" id="ny27-fb-open" style="padding:6px 12px;border-radius:999px;background:#f59e0b;color:#1c0a0a;font-size:12px;font-weight:800;">\u62C6\u5F00</button>
        <button type="button" id="ny27-fb-close" style="background:transparent;color:#fde68a;font-size:16px;padding:2px 4px;" aria-label="\u5173\u95ED">&times;</button>
      `;
      document.body.appendChild(bar);
      bar.querySelector("#ny27-fb-open").onclick = () => {
        bar.remove();
        launchFireworks();
        openNewYearModal();
      };
      bar.querySelector("#ny27-fb-close").onclick = () => bar.remove();
      setTimeout(() => {
        if (bar.parentNode) bar.remove();
      }, 12e3);
    }, 1800);
  }
  function init() {
    mountTopbarBadge();
    bindEasterEggListeners();
    showFirstVisitFloatBar();
    if (/[?&]ny2027=1\b/.test(location.search)) {
      setTimeout(() => {
        launchFireworks();
        openNewYearModal();
      }, 450);
    }
  }
  window.ToviNewYear2027 = { open: openNewYearModal, fireworks: launchFireworks };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
