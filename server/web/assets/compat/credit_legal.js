var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
(function() {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[m]);
  const COIN_SVG_URL = "/assets/credit_logo.svg";
  const cState = {
    activeSection: "overview",
    // overview | creator | unlocked | ledger
    summary: null,
    events: [],
    unlockedWorks: [],
    unlockedFilter: "all",
    // all | theme | rpk
    ledger: [],
    ledgerFilter: "all",
    // all | checkin | event | exchange | creator
    creator: {
      range: "7d",
      channel: "all",
      metric: "all",
      sort: "hot",
      // hot | urge | credit | downloads
      data: null,
      loading: false
    },
    legalData: null,
    activeLegalId: "terms",
    pendingConfirm: null
  };
  function bridge() {
    return window.ToviAppBridge || {};
  }
  function snack(msg) {
    if (bridge().snack) bridge().snack(msg);
    else if (window.ToviUiModal && window.ToviUiModal.toast) window.ToviUiModal.toast(msg);
    else if (window.mdui && mdui.snackbar) mdui.snackbar({ message: String(msg) });
  }
  function apiJson(url, opts) {
    return __async(this, null, function* () {
      if (bridge().apiJson) return bridge().apiJson(url, opts);
      const r = yield fetch(url, opts || {});
      const data = yield r.json().catch(() => ({ ok: false, error: "\u54CD\u5E94\u89E3\u6790\u5931\u8D25" }));
      return { status: r.status, data };
    });
  }
  function coinImg(size) {
    const sz = Number(size || 16);
    return `<img src="${COIN_SVG_URL}" alt="Credit" style="width:${sz}px;height:${sz}px;display:inline-block;vertical-align:-${Math.round(sz * 0.16)}px;flex-shrink:0;" />`;
  }
  function updatePriceCapHints() {
    const s = cState.summary;
    const isCert = Boolean(s && (s.isCertified || s.certifiedCreator));
    const maxP = s && Number(s.maxPrice || s.maxCreatorPrice) || (isCert ? 100 : 50);
    const hintText = isCert ? `\u60A8\u4E3A\u5B98\u65B9\u8BA4\u8BC1\u521B\u4F5C\u8005\uFF1A\u53EF\u8BBE\u4E3A\u514D\u8D39\uFF080\uFF09\u6216 1 ~ ${maxP} Credit\uFF08\u6BCF\u6B21\u5151\u6362\u83B7 70%~75% \u6FC0\u52B1\uFF09` : `\u666E\u901A\u521B\u4F5C\u8005\u5B9A\u4EF7\u8303\u56F4\uFF1A\u514D\u8D39\uFF080\uFF09\u6216 1 ~ ${maxP} Credit\uFF08\u8BA4\u8BC1\u521B\u4F5C\u8005\u6700\u9AD8 100 Credit\uFF09`;
    ["up-credit-cap-hint", "rpk-credit-cap-hint"].forEach((id) => {
      const el = $(id);
      if (el) el.textContent = hintText;
    });
    ["up-credit-price", "rpk-credit-price"].forEach((id) => {
      const el = $(id);
      if (el) el.setAttribute("max", String(maxP));
    });
    const certChip1 = $("up-credit-chip-100");
    const certChip2 = $("rpk-credit-chip-100");
    if (certChip1) certChip1.classList.toggle("hidden", !isCert);
    if (certChip2) certChip2.classList.toggle("hidden", !isCert);
  }
  function refreshBalance() {
    return __async(this, null, function* () {
      const tok = bridge().getActiveToken ? bridge().getActiveToken() : "";
      const topBtn = $("top-credit-btn");
      if (cState._lastTok && cState._lastTok !== tok) {
        cState.ledger = [];
        cState.creator.data = null;
      }
      cState._lastTok = tok;
      if (!tok) {
        cState.summary = null;
        cState.events = [];
        cState.unlockedWorks = [];
        cState.ledger = [];
        cState.creator.data = null;
        if (topBtn) topBtn.classList.add("hidden");
        return null;
      }
      try {
        const { data } = yield apiJson("/api/v1/credits/me");
        if (data && data.ok && data.credits) {
          cState.summary = data.credits;
          cState.events = Array.isArray(data.events) ? data.events : [];
          cState.unlockedWorks = Array.isArray(data.unlockedWorks) ? data.unlockedWorks : [];
          if (topBtn) {
            topBtn.classList.remove("hidden");
            const valEl = $("top-credit-val");
            if (valEl) valEl.textContent = `${Number(data.credits.balance || 0)} Credit`;
          }
          updatePriceCapHints();
          return data.credits;
        }
      } catch (e) {
      }
      return null;
    });
  }
  function fmtTs(ts) {
    if (!ts) return "-";
    try {
      const d = new Date(Number(ts) * 1e3);
      const p = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch (e) {
      return "-";
    }
  }
  const LEDGER_LABELS = {
    welcome: "\u65B0\u7528\u6237\u6B22\u8FCE\u8D60\u793C",
    checkin: "\u6BCF\u65E5\u7B7E\u5230\u9886\u53D6",
    event: "\u5B98\u65B9\u6D3B\u52A8\u9886\u53D6",
    event_claim: "\u5B98\u65B9\u6D3B\u52A8\u9886\u53D6",
    exchange: "\u5151\u6362\u89E3\u9501\u4F5C\u54C1",
    purchase_spend: "\u5151\u6362\u89E3\u9501\u4F5C\u54C1",
    ai_usage: "Tovi AI \u667A\u80FD\u52A9\u624B\u62B5\u6263",
    creator_incentive: "\u521B\u4F5C\u8005\u6FC0\u52B1\u5206\u6210",
    admin_adjust: "\u5B98\u65B9\u6CBB\u7406\u8C03\u6574",
    admin_grant: "\u5B98\u65B9\u6CBB\u7406\u53D1\u653E",
    admin_deduct: "\u5B98\u65B9\u6CBB\u7406\u6838\u51CF",
    official_grant: "\u5B98\u65B9\u6CBB\u7406\u53D1\u653E",
    official_deduct: "\u5B98\u65B9\u6CBB\u7406\u6838\u51CF",
    refund: "\u8FDD\u89C4\u4F5C\u54C1\u9000\u8FD8",
    refund_buyer: "\u8FDD\u89C4\u4F5C\u54C1\u9000\u8FD8",
    clawback: "\u8FDD\u89C4\u6FC0\u52B1\u8FFD\u56DE",
    refund_clawback: "\u8FDD\u89C4\u6FC0\u52B1\u8FFD\u56DE"
  };
  function ledgerMatchesFilter(entry, filter) {
    if (!filter || filter === "all") return true;
    const k = String(entry.kind || entry.type || "").toLowerCase();
    if (filter === "checkin") return k === "checkin";
    if (filter === "event") return k === "event" || k === "event_claim" || k === "welcome" || k === "official_grant";
    if (filter === "exchange") return k === "exchange" || k === "purchase_spend" || k === "ai_usage" || k === "refund" || k === "refund_buyer" || k === "official_deduct";
    if (filter === "creator") return k === "creator_incentive" || k === "clawback" || k === "refund_clawback";
    return true;
  }
  function buildCreatorChartSvg(data) {
    const series = data && Array.isArray(data.dailySeries) ? data.dailySeries : [];
    if (!series.length) {
      return `<div class="cr-empty-box">\u6682\u65E0\u8BE5\u65F6\u6BB5\u6D41\u91CF\u8BB0\u5F55</div>`;
    }
    const metricDefs = [
      { key: "views", label: "\u6D4F\u89C8", color: "#3B82F6" },
      { key: "downloads", label: "\u4E0B\u8F7D", color: "#10B981" },
      { key: "likes", label: "\u70B9\u8D5E", color: "#EC4899" },
      { key: "comments", label: "\u8BC4\u8BBA", color: "#8B5CF6" },
      { key: "urges", label: "\u50AC\u66F4", color: "#F59E0B" }
    ];
    const mKey = cState.creator.metric || "all";
    const activeDefs = mKey === "all" ? metricDefs : metricDefs.filter((m) => m.key === mKey);
    const W = 720, H = 216, padL = 38, padR = 16, padT = 16, padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    let maxV = 1;
    series.forEach((d) => {
      activeDefs.forEach((m) => {
        const v = Number(d[m.key] || 0);
        if (v > maxV) maxV = v;
      });
    });
    const xAt = (i) => padL + (series.length <= 1 ? plotW / 2 : plotW * i / (series.length - 1));
    const yAt = (v) => padT + plotH - plotH * v / maxV;
    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((r) => {
      const y = (padT + plotH * (1 - r)).toFixed(1);
      const val = Math.round(maxV * r);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 3" />
              <text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" font-size="10" fill="currentColor" fill-opacity="0.58">${val}</text>`;
    }).join("");
    const stepX = series.length > 14 ? 4 : series.length > 9 ? 2 : 1;
    const xLabels = series.map((d, i) => {
      if (i % stepX !== 0 && i !== series.length - 1) return "";
      const x = xAt(i).toFixed(1);
      return `<text class="cr-chart-xlbl" data-idx="${i}" x="${x}" y="${H - 8}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.64">${esc(d.label || d.date || "")}</text>`;
    }).join("");
    const linesSvg = activeDefs.map((m) => {
      const pts = series.map((d, i) => `${xAt(i).toFixed(1)},${yAt(Number(d[m.key] || 0)).toFixed(1)}`).join(" ");
      const areaSvg = activeDefs.length === 1 ? `<path d="M ${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ${pts.split(" ").join(" L ")} L ${xAt(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z" fill="${m.color}" fill-opacity="0.12" />` : "";
      const dots = series.map((d, i) => {
        const v = Number(d[m.key] || 0);
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${series.length > 16 ? 2.4 : 3.4}" fill="${m.color}" />`;
      }).join("");
      return `${areaSvg}<polyline fill="none" stroke="${m.color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />${dots}`;
    }).join("");
    const colW = series.length <= 1 ? plotW : plotW / (series.length - 1);
    const hitsSvg = series.map((d, i) => {
      const cx = xAt(i);
      const x0 = Math.max(0, cx - colW / 2);
      const w0 = Math.min(W - x0, colW);
      return `<rect class="cr-chart-hit" data-idx="${i}" x="${x0.toFixed(1)}" y="0" width="${w0.toFixed(1)}" height="${H}" fill="transparent" style="cursor:crosshair;" />`;
    }).join("");
    const legend = activeDefs.map((m) => `
      <span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;">
        <span style="width:9px;height:9px;border-radius:999px;background:${m.color};display:inline-block;"></span>${m.label}
      </span>`).join("");
    cState.creator._chartMeta = { W, H, padL, padR, padT, padB, plotW, plotH, maxV, series, activeDefs };
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
        <div style="display:flex;gap:12px;flex-wrap:wrap;">${legend}</div>
        <span style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));opacity:.75;">\u60AC\u505C\u6216\u70B9\u51FB\u4EFB\u610F\u65E5\u671F\u67E5\u770B\u5F53\u65E5\u7CBE\u786E\u6570\u503C</span>
      </div>
      <div class="cr-chart-stage" id="cr-chart-stage" style="position:relative;user-select:none;">
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:232px;display:block;color:rgb(var(--mdui-color-on-surface));overflow:visible;">
          ${gridLines}
          <line id="cr-chart-guide" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="rgb(var(--mdui-color-primary))" stroke-width="1.3" stroke-dasharray="4 3" style="opacity:0;pointer-events:none;" />
          ${linesSvg}
          <g id="cr-chart-focus" style="pointer-events:none;"></g>
          ${xLabels}
          ${hitsSvg}
        </svg>
        <div id="cr-chart-tip" class="cr-chart-tip hidden"></div>
      </div>`;
  }
  function bindCreatorChartHover(host) {
    const stage = host && host.querySelector("#cr-chart-stage");
    const meta = cState.creator && cState.creator._chartMeta;
    if (!stage || !meta || !meta.series || !meta.series.length) return;
    const guide = stage.querySelector("#cr-chart-guide");
    const focusG = stage.querySelector("#cr-chart-focus");
    const tip = stage.querySelector("#cr-chart-tip");
    if (!guide || !focusG || !tip) return;
    const { W, padL, padT, plotW, plotH, maxV, series, activeDefs } = meta;
    const xAt = (i) => padL + (series.length <= 1 ? plotW / 2 : plotW * i / (series.length - 1));
    const yAt = (v) => padT + plotH - plotH * v / maxV;
    const showAt = (idx) => {
      const i = Math.max(0, Math.min(series.length - 1, Number(idx)));
      const d = series[i];
      if (!d) return;
      const cx = xAt(i);
      guide.setAttribute("x1", cx.toFixed(1));
      guide.setAttribute("x2", cx.toFixed(1));
      guide.style.opacity = "0.75";
      focusG.innerHTML = activeDefs.map((m) => {
        const v = Number(d[m.key] || 0);
        const cy = yAt(v);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.2" fill="${m.color}" fill-opacity="0.22" />
                <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.2" fill="${m.color}" stroke="#FFFFFF" stroke-width="1.8" />`;
      }).join("");
      const rowsHtml = activeDefs.map((m) => {
        const v = Number(d[m.key] || 0);
        return `<div class="cr-tip-row">
          <span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:8px;height:8px;border-radius:50%;background:${m.color};display:inline-block;"></i>${m.label}</span>
          <b style="font-variant-numeric:tabular-nums;${v > 0 ? "color:rgb(var(--mdui-color-on-surface));" : "opacity:.55;"}">${v}</b>
        </div>`;
      }).join("");
      tip.innerHTML = `<div class="cr-tip-date">${esc(d.date || d.label || "")}</div>${rowsHtml}`;
      tip.classList.remove("hidden");
      const stageW = stage.clientWidth || 320;
      const tipW = tip.offsetWidth || 160;
      const pxX = cx / W * stageW;
      let leftPx = pxX + 14;
      if (leftPx + tipW > stageW - 8) leftPx = Math.max(8, pxX - tipW - 14);
      leftPx = Math.max(8, Math.min(leftPx, Math.max(8, stageW - tipW - 8)));
      tip.style.left = Math.round(leftPx) + "px";
      tip.style.right = "auto";
      tip.style.top = "8px";
    };
    const hideAll = () => {
      guide.style.opacity = "0";
      focusG.innerHTML = "";
      tip.classList.add("hidden");
    };
    stage.querySelectorAll(".cr-chart-hit").forEach((rect) => {
      const idx = Number(rect.dataset.idx || 0);
      rect.addEventListener("mouseenter", () => showAt(idx));
      rect.addEventListener("mousemove", () => showAt(idx));
      rect.addEventListener("click", (e) => {
        e.stopPropagation();
        showAt(idx);
      });
      rect.addEventListener("touchstart", () => showAt(idx), { passive: true });
    });
    stage.addEventListener("mouseleave", hideAll);
    if (window.__toviCreditChartDocClick) {
      document.removeEventListener("click", window.__toviCreditChartDocClick);
    }
    window.__toviCreditChartDocClick = (ev) => {
      if (!stage.isConnected) {
        document.removeEventListener("click", window.__toviCreditChartDocClick);
        return;
      }
      if (!stage.contains(ev.target)) hideAll();
    };
    document.addEventListener("click", window.__toviCreditChartDocClick);
  }
  function fetchCreatorAnalytics() {
    return __async(this, null, function* () {
      if (cState.creator.loading) return;
      cState.creator.loading = true;
      try {
        const qUrl = `/api/v1/creator/analytics?range=${encodeURIComponent(cState.creator.range)}&channel=${encodeURIComponent(cState.creator.channel || "all")}`;
        const { data } = yield apiJson(qUrl);
        if (data && data.ok) {
          cState.creator.data = data;
        }
      } catch (e) {
      } finally {
        cState.creator.loading = false;
      }
    });
  }
  function buildOverviewSectionHtml(s) {
    const incTotal = Number(s.totalCreatorIncentive != null ? s.totalCreatorIncentive : s.totalCreatorEarned || 0);
    const unlockedCnt = Math.max(Number(s.unlockedCount || 0), (cState.unlockedWorks || []).length);
    const evList = cState.events || [];
    const eventsHtml = evList.length ? evList.map((ev) => {
      const eid = ev.eventId || ev.id || "";
      const capTxt = ev.maxClaims > 0 ? `\u5DF2\u9886 ${Number(ev.claimedCount || 0)} / ${Number(ev.maxClaims)}` : `\u5DF2\u6709 ${Number(ev.claimedCount || 0)} \u4EBA\u9886\u53D6`;
      const expTxt = ev.expiresAtText ? ` \xB7 \u622A\u6B62 ${esc(ev.expiresAtText)}` : "";
      const hasTask = Boolean(ev.hasTask);
      const cur = Number(ev.taskCurrent || 0);
      const tgt = Math.max(1, Number(ev.taskTarget || 1));
      const pct = Math.min(100, Math.round(cur / tgt * 100));
      const taskBadge = hasTask ? `<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:${ev.taskDone ? "rgba(22,163,74,0.14)" : "rgba(217,119,6,0.14)"};color:${ev.taskDone ? "#15803D" : "#B45309"};">${ev.taskDone ? "\u4EFB\u52A1\u5DF2\u8FBE\u6210" : `\u4EFB\u52A1 ${cur}/${tgt}`}</span>` : `<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(216,67,38,0.12);color:#C63A1F;">\u9650\u65F6\u76F4\u9886</span>`;
      const progHtml = hasTask ? `<div style="margin-top:6px;display:flex;align-items:center;gap:8px;max-width:340px;">
               <div style="flex:1;height:6px;border-radius:999px;background:rgba(128,128,128,0.18);overflow:hidden;">
                 <div style="width:${pct}%;height:100%;border-radius:999px;background:${ev.taskDone ? "#16A34A" : "linear-gradient(90deg,#F59E0B,#D84326)"};"></div>
               </div>
               <span style="font-size:11px;font-weight:700;color:rgb(var(--mdui-color-on-surface-variant));">${cur}/${tgt}</span>
             </div>` : "";
      let btnHtml = "";
      if (ev.claimed) {
        btnHtml = `<mdui-button variant="tonal" size="small" disabled>\u5DF2\u9886\u53D6</mdui-button>`;
      } else if (ev.requiresCode) {
        btnHtml = `<span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u9700\u4E0A\u65B9\u8F93\u5165\u53E3\u4EE4</span>`;
      } else if (hasTask && !ev.taskDone) {
        btnHtml = `<mdui-button class="cr-ev-claim-btn" data-evid="${esc(eid)}" variant="outlined" size="small">\u53BB\u5B8C\u6210 (${cur}/${tgt})</mdui-button>`;
      } else {
        btnHtml = `<mdui-button class="cr-ev-claim-btn" data-evid="${esc(eid)}" variant="filled" size="small">${hasTask ? "\u9886\u53D6\u4EFB\u52A1\u5956\u52B1" : "\u7ACB\u5373\u9886\u53D6"}</mdui-button>`;
      }
      return `
          <div class="cr-ev-item">
            <div style="flex:1;min-width:190px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:14.5px;font-weight:700;">${esc(ev.title)}</span>
                <span class="tp-credit-badge">${coinImg(13)} +${Number(ev.reward || 0)} Credit</span>
                ${taskBadge}
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:4px;">${esc(ev.desc || "\u5B98\u65B9\u9650\u65F6\u798F\u5229\u6D3B\u52A8")} \xB7 ${capTxt}${expTxt}</div>
              ${progHtml}
            </div>
            <div style="flex-shrink:0;">${btnHtml}</div>
          </div>`;
    }).join("") : `<div class="cr-empty-box">\u5F53\u524D\u6682\u65E0\u516C\u5F00\u76F4\u9886\u6D3B\u52A8\uFF0C\u60A8\u53EF\u5728\u4E0A\u65B9\u8F93\u5165\u5B98\u65B9\u798F\u5229\u53E3\u4EE4\u5151\u6362\uFF0C\u6216\u6BCF\u65E5\u7B7E\u5230\u9886\u53D6\u968F\u673A 15~65 Credit\u3002</div>`;
    return `
      <div class="cr-kpi-row" style="margin-bottom:16px;">
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">\u7D2F\u8BA1\u83B7\u53D6</div>
          <div class="cr-kpi-num">${Number(s.totalEarned || 0)}</div>
          <div class="cr-kpi-sub">\u7B7E\u5230 + \u6D3B\u52A8 + \u6FC0\u52B1</div>
        </div>
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">\u7D2F\u8BA1\u5151\u6362\u6D88\u8017</div>
          <div class="cr-kpi-num">${Number(s.totalSpent || 0)}</div>
          <div class="cr-kpi-sub">\u5151\u6362\u4ED8\u8D39\u4E3B\u9898 / RPK</div>
        </div>
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">\u521B\u4F5C\u8005\u6FC0\u52B1\u6536\u76CA</div>
          <div class="cr-kpi-num" style="color:rgb(var(--mdui-color-primary));">${incTotal}</div>
          <div class="cr-kpi-sub">70%~75% \u52A8\u6001\u5206\u6210</div>
        </div>
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">\u6C38\u4E45\u5DF2\u89E3\u9501\u4F5C\u54C1</div>
          <div class="cr-kpi-num">${unlockedCnt}</div>
          <div class="cr-kpi-sub">\u6362\u8868\u91CD\u88C5\u6C38\u4E0D\u91CD\u590D\u6263\u8D39</div>
        </div>
      </div>

      <div class="cr-two-col">
        <div class="surface-panel cr-panel">
          <div class="cr-panel-head">
            <div>
              <h3 style="margin:0;font-size:16px;font-weight:800;">\u5B98\u65B9\u6D3B\u52A8\u4E0E\u53E3\u4EE4\u5151\u6362</h3>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">\u8F93\u5165\u5B98\u65B9\u6D3B\u52A8\u53E3\u4EE4\u6216\u4E00\u952E\u9886\u53D6\u9650\u65F6\u793E\u533A Credit \u798F\u5229</div>
            </div>
            <span class="tp-credit-badge">${evList.length} \u4E2A\u6D3B\u52A8</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <mdui-text-field id="cr-code-inp" variant="outlined" label="\u8F93\u5165\u5B98\u65B9\u6D3B\u52A8\u53E3\u4EE4 / \u5151\u6362\u7801" placeholder="\u4E0D\u533A\u5206\u5927\u5C0F\u5199\uFF0C\u7C98\u8D34\u540E\u70B9\u51FB\u5151\u6362" style="flex:1;min-width:170px;"></mdui-text-field>
            <mdui-button id="cr-code-btn" variant="filled" style="height:46px;">\u7ACB\u5373\u5151\u6362</mdui-button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">${eventsHtml}</div>
        </div>

        <div class="surface-panel cr-panel">
          <div class="cr-panel-head">
            <div>
              <h3 style="margin:0;font-size:16px;font-weight:800;">Credit \u751F\u6001\u8FD0\u884C\u89C4\u5219</h3>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">\u7EFF\u8272\u3001\u900F\u660E\u3001\u9632\u901A\u80C0\u7684\u521B\u4F5C\u8005\u6B63\u5FAA\u73AF</div>
            </div>
            <mdui-button id="cr-jump-creator-tab" variant="tonal" size="small">\u8FDB\u5165\u521B\u4F5C\u8005\u9762\u677F \u2192</mdui-button>
          </div>
          <div class="cr-step-list">
            <div class="cr-step-item">
              <span class="cr-step-num">1</span>
              <div>
                <b>\u514D\u8D39\u83B7\u53D6\uFF0C\u96F6\u5145\u503C\u95E8\u69DB</b>
                <div class="cr-step-desc">\u6BCF\u65E5\u7B7E\u5230\u968F\u673A\u83B7\u5F97 15 ~ 65 Credit\uFF08\u8D26\u53F7\u4E0E\u624B\u8868\u53CC\u91CD\u9632\u5237\uFF09\uFF0C\u6216\u53C2\u4E0E\u5B98\u65B9\u53E3\u4EE4\u798F\u5229\u6D3B\u52A8\u3002</div>
              </div>
            </div>
            <div class="cr-step-item">
              <span class="cr-step-num">2</span>
              <div>
                <b>\u4E8C\u6B21\u786E\u8BA4\u5151\u6362\uFF0C\u4E00\u6B21\u6C38\u4E45\u62E5\u6709</b>
                <div class="cr-step-desc">\u5151\u6362\u4EFB\u610F\u4ED8\u8D39\u4E3B\u9898\u6216 RPK \u524D\u5F3A\u5236\u5F39\u51FA\u4E8C\u6B21\u786E\u8BA4\u9632\u6B62\u8BEF\u8D2D\uFF1B\u89E3\u9501\u540E\u6C38\u4E45\u7ED1\u5B9A\u8D26\u53F7\uFF0C\u91CD\u88C5\u6362\u8868\u4E0D\u4E8C\u6B21\u6263\u8D39\u3002</div>
              </div>
            </div>
            <div class="cr-step-item">
              <span class="cr-step-num">3</span>
              <div>
                <b>70%~75% \u521B\u4F5C\u8005\u6FC0\u52B1 + \u5E73\u53F0\u751F\u6001\u7EDF\u7B79</b>
                <div class="cr-step-desc">\u666E\u901A\u521B\u4F5C\u8005\u53EF\u8BBE 0~50 Credit\uFF0C\u8BA4\u8BC1\u521B\u4F5C\u8005\u6700\u9AD8 100 Credit\uFF1B\u7CFB\u7EDF\u6309\u4F5C\u54C1\u7EFC\u5408\u4F18\u79C0\u5EA6\u6838\u53D1 70%~75% \u521B\u4F5C\u8005\u6FC0\u52B1\uFF0C\u5176\u4F59 25%~30% \u7531\u5E73\u53F0\u4F5C\u4E3A\u751F\u6001\u670D\u52A1\u7EDF\u7B79\u7559\u5B58\u3002</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="cr-compliance-bar">
        <div style="flex:1;min-width:220px;font-size:12.5px;line-height:1.7;color:rgb(var(--mdui-color-on-surface-variant));">
          <b style="color:rgb(var(--mdui-color-on-surface));">\u975E\u8D27\u5E01\u6027\u8D28\u5408\u89C4\u58F0\u660E\uFF1A</b>
          Credit \u4EC5\u4E3A Tovi Play \u793E\u533A\u5185\u901A\u8FC7\u6BCF\u65E5\u7B7E\u5230\u4E0E\u5B98\u65B9\u6D3B\u52A8\u514D\u8D39\u83B7\u53D6\u7684\u8363\u8A89\u79EF\u5206\uFF0C\u4E0D\u5177\u5907\u4EFB\u4F55\u6CD5\u5B9A\u8D27\u5E01\u3001\u865A\u62DF\u8D27\u5E01\u3001\u91D1\u878D\u4FE1\u7528\u6216\u8D22\u4EA7\u5C5E\u6027\uFF1B\u4E25\u7981\u5145\u503C\u8D2D\u4E70\u3001\u73B0\u91D1\u5151\u4ED8\u6216\u8D26\u53F7\u95F4\u79C1\u4E0B\u8F6C\u8BA9\u3002
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;flex-shrink:0;">
          <mdui-button id="cr-open-credit-legal" variant="tonal" size="small">\u300ACredit \u79EF\u5206\u670D\u52A1\u534F\u8BAE\u300B</mdui-button>
          <mdui-button id="cr-open-all-legal" variant="outlined" size="small">\u5168\u90E8 6 \u4EFD\u6CD5\u5F8B\u6761\u6B3E</mdui-button>
        </div>
      </div>`;
  }
  function buildCreatorSectionHtml(s) {
    const isCert = Boolean(s.isCertified || s.certifiedCreator);
    const maxP = Number(s.maxPrice || s.maxCreatorPrice || (isCert ? 100 : 50));
    const data = cState.creator.data;
    const ch = cState.creator.channel || "all";
    const rng = cState.creator.range || "7d";
    const sortBy = cState.creator.sort || "hot";
    const toolbarHtml = `
      <div class="surface-panel cr-panel" style="margin-bottom:14px;padding:14px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <mdui-segmented-button-group id="cr-c-channel" selects="single" value="${esc(ch)}">
              <mdui-segmented-button value="all">\u5168\u90E8\u4F5C\u54C1</mdui-segmented-button>
              <mdui-segmented-button value="theme">\u4E2A\u6027\u4E3B\u9898</mdui-segmented-button>
              <mdui-segmented-button value="rpk">RPK \u5E94\u7528</mdui-segmented-button>
            </mdui-segmented-button-group>
            <mdui-segmented-button-group id="cr-c-range" selects="single" value="${esc(rng)}">
              <mdui-segmented-button value="7d">\u8FD1 7 \u5929</mdui-segmented-button>
              <mdui-segmented-button value="30d">\u8FD1 30 \u5929</mdui-segmented-button>
            </mdui-segmented-button-group>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <mdui-button id="cr-c-upload-btn" variant="filled" size="small">\u4E0A\u4F20\u65B0\u4F5C\u54C1\u5E76\u5B9A\u4EF7</mdui-button>
            ${!isCert ? `<mdui-button id="cr-c-apply-btn" variant="outlined" size="small">\u7533\u8BF7\u8BA4\u8BC1 (\u63D0\u989D\u81F3100)</mdui-button>` : ""}
            <mdui-button id="cr-c-refresh-btn" variant="tonal" size="small">\u5237\u65B0\u6570\u636E</mdui-button>
          </div>
        </div>
      </div>`;
    const tierBannerHtml = `
      <div class="surface-panel cr-panel" style="margin-bottom:14px;padding:14px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:14.5px;font-weight:800;">\u521B\u4F5C\u8005\u5B9A\u4EF7\u4E0E\u52A8\u6001\u6FC0\u52B1\u6743\u9650</span>
              <span class="tp-credit-badge ${isCert ? "unlocked" : ""}">${isCert ? "\u5B98\u65B9\u8BA4\u8BC1\u521B\u4F5C\u8005" : "\u666E\u901A\u521B\u4F5C\u8005"}</span>
              <span class="tp-credit-badge">${coinImg(13)} \u4E0A\u9650 0 ~ ${maxP} Credit</span>
            </div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:4px;">
              \u4ED6\u4EBA\u6BCF\u6B21\u5151\u6362\u60A8\u7684\u4ED8\u8D39\u4F5C\u54C1\uFF0C\u7CFB\u7EDF\u6309\u4F5C\u54C1\u7EFC\u5408\u4F18\u79C0\u5EA6\uFF08\u8BC4\u5206 / \u70B9\u8D5E / \u4E0B\u8F7D / \u8BA4\u8BC1\uFF09\u81EA\u52A8\u53D1\u653E <b>70% ~ 75%</b> \u6FC0\u52B1\uFF0C\u5176\u4F59 <b>25% ~ 30%</b> \u4E3A\u5E73\u53F0\u751F\u6001\u670D\u52A1\u7EDF\u7B79\u7559\u5B58\u3002
            </div>
          </div>
          <div style="min-width:200px;flex:0 1 280px;">
            <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:4px;">
              <span style="color:rgb(var(--mdui-color-primary));">\u4F5C\u8005\u6FC0\u52B1 70%~75%</span>
              <span style="opacity:.7;">\u5E73\u53F0\u7EDF\u7B79 25%~30%</span>
            </div>
            <div style="height:8px;border-radius:999px;background:rgba(var(--mdui-color-outline-variant),0.45);overflow:hidden;display:flex;">
              <div style="width:73%;background:linear-gradient(90deg,#FFB300,#D84326);"></div>
            </div>
          </div>
        </div>
      </div>`;
    if (!data) {
      return `${toolbarHtml}${tierBannerHtml}<div class="cr-empty-box">\u6B63\u5728\u52A0\u8F7D\u521B\u4F5C\u8005\u5168\u9891\u9053\u6570\u636E\u4E0E Credit \u6536\u76CA\u7EDF\u8BA1...</div>`;
    }
    const bd = data.breakdown || {};
    const tot = data.totals || {};
    const per = data.periodTotals || {};
    const cs = data.creditSummary || {};
    const rangeLbl = data.rangeDays === 30 ? "\u8FD130\u5929" : "\u8FD17\u5929";
    const CAT_LABELS = { dial: "\u8868\u76D8", font: "\u5B57\u4F53", icon: "\u56FE\u6807", wallpaper: "\u58C1\u7EB8", headframe: "\u5934\u50CF\u6846", combo: "\u6574\u5957", personal_bg: "\u4E2A\u4EBA\u80CC\u666F", personalbg: "\u4E2A\u4EBA\u80CC\u666F", diy: "DIY\u8868\u76D8", theme: "\u4E3B\u9898" };
    const catBadges = Object.entries(bd.themeCategories || {}).map(([k, v]) => `<span class="tag-pill-btn" style="pointer-events:none;">${esc(CAT_LABELS[k] || k)} ${v}</span>`).join("");
    const breakdownHtml = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <span class="tag-pill-btn active" style="pointer-events:none;">\u5168\u90E8\u4F5C\u54C1 ${bd.totalWorks || 0}\uFF08\u542B\u4ED8\u8D39\u5B9A\u4EF7 ${cs.paidWorksCount || 0} \u6B3E\uFF09</span>
        <span class="tag-pill-btn" style="pointer-events:none;">\u4E2A\u6027\u4E3B\u9898 ${bd.themeCount || 0}\uFF08\u4E0B\u8F7D ${bd.themeDownloads || 0} \xB7 \u8D5E ${bd.themeLikes || 0}\uFF09</span>
        <span class="tag-pill-btn" style="pointer-events:none;">RPK \u5E94\u7528 ${bd.rpkCount || 0}\uFF08\u4E0B\u8F7D ${bd.rpkDownloads || 0} \xB7 \u8D5E ${bd.rpkLikes || 0}\uFF09</span>
        ${catBadges}
      </div>`;
    const kpiCards = [
      { lbl: "\u7D2F\u8BA1\u521B\u4F5C\u8005\u6FC0\u52B1", val: `${Number(cs.totalCreatorEarned || 0)} Credit`, sub: `\u4ED8\u8D39\u4F5C\u54C1\u5171\u88AB\u5151\u6362 ${Number(cs.totalSales || 0)} \u6B21`, accent: "#D84326" },
      { lbl: "\u4ED8\u8D39\u5B9A\u4EF7\u4F5C\u54C1", val: `${Number(cs.paidWorksCount || 0)} \u6B3E`, sub: `\u5355\u54C1\u5B9A\u4EF7\u4E0A\u9650 ${maxP} Credit`, accent: "#F59E0B" },
      { lbl: "\u603B\u50AC\u66F4\u4EBA\u6B21", val: tot.urges || 0, sub: `${rangeLbl} +${per.urges || 0}`, accent: "#EA580C" },
      { lbl: "\u4F5C\u54C1\u603B\u6D4F\u89C8", val: tot.views || 0, sub: `${rangeLbl} +${per.views || 0}`, accent: "#3B82F6" },
      { lbl: "\u7D2F\u8BA1\u4E0B\u8F7D\u63A8\u9001", val: tot.downloads || 0, sub: `${rangeLbl} +${per.downloads || 0}`, accent: "#10B981" },
      { lbl: "\u7D2F\u8BA1\u83B7\u8D5E", val: tot.likes || 0, sub: `${rangeLbl} +${per.likes || 0}`, accent: "#EC4899" },
      { lbl: "\u7D2F\u8BA1\u8BC4\u8BBA\u6570", val: tot.comments || 0, sub: `${rangeLbl} +${per.comments || 0}`, accent: "#8B5CF6" },
      { lbl: "\u7EFC\u5408\u8BC4\u5206", val: tot.ratingCount > 0 ? `${Number(tot.ratingAvg || 0).toFixed(1)} \u5206` : "\u6682\u65E0", sub: `\u5171 ${tot.ratingCount || 0} \u4EBA\u8BC4\u5206`, accent: "#0EA5E9" }
    ];
    const kpiHtml = `
      <div class="cr-kpi-row" style="margin-bottom:14px;">
        ${kpiCards.map((c) => `
          <div class="cr-kpi-tile">
            <div class="cr-kpi-lbl">${esc(c.lbl)}</div>
            <div class="cr-kpi-num" style="color:${c.accent};font-size:21px;">${esc(c.val)}</div>
            <div class="cr-kpi-sub">${esc(c.sub)}</div>
          </div>`).join("")}
      </div>`;
    const mCur = cState.creator.metric || "all";
    const chartHtml = `
      <div class="surface-panel cr-panel" style="margin-bottom:14px;">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <div style="font-size:15.5px;font-weight:800;">\u52A8\u6001\u6D41\u91CF\u4E0E\u4E92\u52A8\u8D8B\u52BF</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
              ${rangeLbl}\u7D2F\u8BA1\uFF1A\u6D4F\u89C8 ${per.views || 0} \xB7 \u4E0B\u8F7D ${per.downloads || 0} \xB7 \u70B9\u8D5E ${per.likes || 0} \xB7 \u8BC4\u8BBA ${per.comments || 0} \xB7 \u50AC\u66F4 ${per.urges || 0}
            </div>
          </div>
          <div id="cr-c-metric-pills" style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[
      ["all", "\u7EFC\u5408\u8D8B\u52BF"],
      ["views", "\u6D4F\u89C8"],
      ["downloads", "\u4E0B\u8F7D"],
      ["likes", "\u70B9\u8D5E"],
      ["comments", "\u8BC4\u8BBA"],
      ["urges", "\u50AC\u66F4"]
    ].map(([k, l]) => `<button type="button" class="tag-pill-btn${mCur === k ? " active" : ""}" data-cm="${k}">${l}</button>`).join("")}
          </div>
        </div>
        <div>${buildCreatorChartSvg(data)}</div>
      </div>`;
    const works = Array.isArray(data.works) ? data.works.slice() : [];
    if (sortBy === "urge") works.sort((a, b) => (b.urges || 0) - (a.urges || 0));
    else if (sortBy === "credit") works.sort((a, b) => (b.creditEarned || 0) - (a.creditEarned || 0) || (b.creditPrice || 0) - (a.creditPrice || 0));
    else if (sortBy === "downloads") works.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    else works.sort((a, b) => (b.hotScore || 0) - (a.hotScore || 0) || (b.downloads || 0) - (a.downloads || 0));
    const worksRowsHtml = works.length ? works.map((w) => {
      const wp = Number(w.creditPrice || 0);
      const wSales = Number(w.creditSales || 0);
      const wEarned = Number(w.creditEarned || 0);
      const wRatio = Number(w.incentiveRatioPct || 70);
      const isRpk = w.store === "rpk" || String(w.id || "").startsWith("rpk_");
      const wBeta = w.betaInfo && w.betaInfo.enabled ? w.betaInfo : null;
      const wCompatHtml = w.compatPassRatePct != null ? `<span>\u5B9E\u673A\u517C\u5BB9 <b style="color:${w.compatPassRatePct >= 80 ? "#15803D" : w.compatPassRatePct >= 60 ? "#D97706" : "#DC2626"};">${w.compatPassRatePct}%</b> (${w.compatOk || 0}\u2713/${w.compatFail || 0}\u2715)</span>` : "";
      const wDlConvHtml = w.dlConvPct != null ? `<span>\u4E0B\u8F7D\u8F6C\u5316 <b>${w.dlConvPct}%</b></span>` : "";
      const wOpenFbHtml = Number(w.openFeedbackCount || 0) > 0 ? `<span style="color:#DC2626;font-weight:700;">\u5F85\u5904\u7406\u53CD\u9988 ${Number(w.openFeedbackCount)}</span>` : "";
      return `
          <div class="cr-work-row" data-wid="${esc(w.id)}">
            <img class="cr-unlocked-thumb" src="${esc(w.thumbUrl || "/assets/logo_128.png")}" alt="" loading="lazy" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:14.5px;font-weight:700;">${esc(w.name)}</span>
                <span class="creator-ch-pill">${isRpk ? "RPK \u5E94\u7528" : "\u4E2A\u6027\u4E3B\u9898"}</span>
                ${wBeta ? `<span class="creator-ch-pill" style="background:rgba(124,58,237,0.14);color:#7C3AED;">\u5185\u6D4B\u4E2D \xB7 ${esc(wBeta.inviteCode || "")}</span>` : ""}
                <span class="tp-credit-badge ${wp > 0 ? "" : "unlocked"}">${wp > 0 ? `${coinImg(12)} ${wp} Credit` : "\u514D\u8D39"}</span>
                <button type="button" class="creator-id-chip cr-copy-id-btn" data-copy-id="${esc(w.id)}" title="\u590D\u5236\u4F5C\u54C1 ID">ID: ${esc(w.id)}</button>
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:5px;display:flex;gap:12px;flex-wrap:wrap;">
                <span>\u70ED\u5EA6 <b>${Number(w.hotScore || 0)}</b></span>
                <span>\u8BC4\u5206 <b>${w.ratingCount > 0 ? `${Number(w.ratingAvg).toFixed(1)}\u5206(${w.ratingCount})` : "\u6682\u65E0"}</b></span>
                <span>\u4E0B\u8F7D <b>${w.downloads || 0}</b></span>
                <span>\u6D4F\u89C8 <b>${w.views || 0}</b></span>
                ${wDlConvHtml}
                ${wCompatHtml}
                ${wOpenFbHtml}
                <span>\u5206\u6210\u7387 <b style="color:rgb(var(--mdui-color-primary));">${wRatio}%</b></span>
                ${wSales > 0 ? `<span>\u5151\u6362 <b style="color:#15803D;">${wSales} \u6B21 (+${wEarned} Credit)</b></span>` : ""}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-shrink:0;">
              <span class="cw-badge urge">\u50AC\u66F4 ${w.urges || 0}</span>
              <span class="cw-badge like">\u8D5E ${w.likes || 0}</span>
              <span class="cw-badge cmt">\u8BC4 ${w.comments || 0}</span>
              ${wBeta ? `<mdui-button class="cr-beta-grad-btn" data-wid="${esc(w.id)}" variant="filled" size="small">\u4E00\u952E\u8F6C\u6B63</mdui-button>` : ""}
              <mdui-button class="cr-work-price-btn" data-wid="${esc(w.id)}" data-isrpk="${isRpk ? "1" : "0"}" data-curp="${wp}" variant="outlined" size="small">\u6539\u4EF7</mdui-button>
            </div>
          </div>`;
    }).join("") : `<div class="cr-empty-box">\u60A8\u8FD8\u6CA1\u6709\u53D1\u5E03\u8FC7\u4F5C\u54C1\uFF0C\u70B9\u51FB\u4E0A\u65B9\u300C\u4E0A\u4F20\u65B0\u4F5C\u54C1\u5E76\u5B9A\u4EF7\u300D\u53D1\u5E03\u7B2C\u4E00\u6B3E\u4F5C\u54C1\u5427\uFF01</div>`;
    const worksPanelHtml = `
      <div class="surface-panel cr-panel">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <div style="font-size:15.5px;font-weight:800;">\u6211\u7684\u4F5C\u54C1\u8868\u73B0\u4E0E Credit \u6536\u76CA\u660E\u7EC6\uFF08${works.length} \u6B3E\uFF09</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">\u70B9\u51FB\u4EFB\u610F\u4F5C\u54C1\u76F4\u8FBE\u8BE6\u60C5\u9875\uFF0C\u6216\u76F4\u63A5\u70B9\u51FB\u53F3\u4FA7\u300C\u6539\u4EF7\u300D\u52A8\u6001\u8C03\u6574 Credit \u5B9A\u4EF7</div>
          </div>
          <mdui-segmented-button-group id="cr-c-sort" selects="single" value="${esc(sortBy)}">
            <mdui-segmented-button value="hot">\u6309\u70ED\u5EA6</mdui-segmented-button>
            <mdui-segmented-button value="credit">\u6309\u6536\u76CA</mdui-segmented-button>
            <mdui-segmented-button value="urge">\u6309\u50AC\u66F4</mdui-segmented-button>
            <mdui-segmented-button value="downloads">\u6309\u4E0B\u8F7D</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">${worksRowsHtml}</div>
      </div>`;
    const funnel = data.conversionFunnel || {};
    const cTot = data.compatTotals || {};
    const mMatrix = Array.isArray(data.modelCompatMatrix) ? data.modelCompatMatrix : [];
    const alerts = Array.isArray(data.alertModels) ? data.alertModels : [];
    const alertBannerHtml = alerts.length ? `<div style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,0.08);border-left:3px solid #DC2626;font-size:12.5px;line-height:1.55;margin-bottom:10px;">
           <b style="color:#B91C1C;">\u673A\u578B\u5F02\u5E38\u9884\u8B66\uFF1A</b>
           ${alerts.map((a) => `<span><b>${esc(a.model)}</b>\uFF08${a.failCount > 0 ? `\u4E0D\u53EF\u8FD0\u884C ${a.failCount} \u6B21` : ""}${a.failCount > 0 && a.feedbackBugCount > 0 ? " / " : ""}${a.feedbackBugCount > 0 ? `Bug\u53CD\u9988 ${a.feedbackBugCount} \u6761` : ""}${a.topFailWork ? ` \xB7 \u6D89\u53CA\u300A${esc(a.topFailWork)}\u300B` : ""}\uFF09</span>`).join("\uFF1B")}
         </div>` : "";
    const modelTableHtml = mMatrix.length ? `<div style="overflow-x:auto;">
           <table style="width:100%;border-collapse:collapse;font-size:12.5px;min-width:460px;">
             <thead>
               <tr style="text-align:left;border-bottom:1px solid rgba(128,128,128,0.2);color:rgb(var(--mdui-color-on-surface-variant));">
                 <th style="padding:8px 6px;">\u624B\u8868\u673A\u578B</th>
                 <th style="padding:8px 6px;">\u53EF\u8FD0\u884C</th>
                 <th style="padding:8px 6px;">\u4E0D\u53EF\u8FD0\u884C</th>
                 <th style="padding:8px 6px;">\u517C\u5BB9\u901A\u8FC7\u7387</th>
                 <th style="padding:8px 6px;">Bug/\u9002\u914D\u53CD\u9988</th>
                 <th style="padding:8px 6px;">\u5065\u5EB7\u5EA6</th>
               </tr>
             </thead>
             <tbody>
               ${mMatrix.map((m) => {
      const pTxt = m.passRatePct != null ? `${m.passRatePct}%` : "\u6682\u65E0\u5B9E\u6D4B";
      const stColor = m.riskLevel === "high" ? "#DC2626" : m.riskLevel === "warn" ? "#D97706" : "#15803D";
      const stLbl = m.riskLevel === "high" ? "\u9700\u4F18\u5148\u4FEE\u590D" : m.riskLevel === "warn" ? "\u5EFA\u8BAE\u5173\u6CE8" : "\u8FD0\u884C\u826F\u597D";
      return `
                   <tr style="border-bottom:1px solid rgba(128,128,128,0.12);">
                     <td style="padding:8px 6px;font-weight:700;">${esc(m.model)}</td>
                     <td style="padding:8px 6px;color:#15803D;font-weight:600;">${m.okCount}</td>
                     <td style="padding:8px 6px;color:${m.failCount > 0 ? "#DC2626" : "inherit"};font-weight:${m.failCount > 0 ? "700" : "400"};">${m.failCount}</td>
                     <td style="padding:8px 6px;font-weight:700;">${pTxt}</td>
                     <td style="padding:8px 6px;">${m.feedbackBugCount} \u6761</td>
                     <td style="padding:8px 6px;"><span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${stColor}1a;color:${stColor};">${stLbl}</span></td>
                   </tr>`;
    }).join("")}
             </tbody>
           </table>
         </div>` : `<div style="padding:14px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));text-align:center;">\u6682\u65E0\u8868\u53CB\u63D0\u4EA4\u7684\u673A\u578B\u5B9E\u6D4B\u6216 Bug \u53CD\u9988\uFF0C\u6536\u5230\u771F\u5B9E\u6D4B\u8BD5\u8BB0\u5F55\u540E\u5C06\u81EA\u52A8\u6309\u624B\u8868\u673A\u578B\u805A\u5408\u5C55\u793A\u3002</div>`;
    const compatFunnelPanelHtml = `
      <div class="surface-panel cr-panel" style="margin-bottom:14px;">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <div style="font-size:15.5px;font-weight:800;">\u771F\u5B9E\u673A\u578B\u517C\u5BB9\u77E9\u9635\u4E0E\u8F6C\u5316\u6F0F\u6597</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
              \u5B9E\u673A\u603B\u901A\u8FC7\u7387\uFF1A<b>${cTot.passRatePct != null ? `${cTot.passRatePct}% (${cTot.okCount || 0}\u2713/${cTot.failCount || 0}\u2715)` : "\u6682\u65E0\u5B9E\u6D4B"}</b> \xB7 \u5F85\u5904\u7406\u521B\u4F5C\u8005\u53CD\u9988\uFF1A<b>${Number(cTot.openFeedbackTotal || 0)} \u6761</b>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:12px;">
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u6D4F\u89C8 \u2192 \u4E0B\u8F7D\u8F6C\u5316\u7387</div>
            <div style="font-size:20px;font-weight:800;color:#10B981;margin-top:2px;">${Number(funnel.dlRatePct || 0)}%</div>
            <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${funnel.downloads || 0} / ${funnel.views || 0} \u6B21</div>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u4E0B\u8F7D \u2192 \u70B9\u8D5E\u597D\u8BC4\u7387</div>
            <div style="font-size:20px;font-weight:800;color:#EC4899;margin-top:2px;">${Number(funnel.likeRatePct || 0)}%</div>
            <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${funnel.likes || 0} / ${funnel.downloads || 0} \u6B21</div>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u4ED8\u8D39\u4F5C\u54C1\u5151\u6362\u8F6C\u5316</div>
            <div style="font-size:20px;font-weight:800;color:#D84326;margin-top:2px;">${Number(funnel.paidConvPct || 0)}%</div>
            <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">\u89E3\u9501 ${funnel.paidUnlocks || 0} / \u6D4F\u89C8 ${funnel.paidViews || 0}</div>
          </div>
        </div>
        ${alertBannerHtml}
        ${modelTableHtml}
      </div>`;
    return `${toolbarHtml}${tierBannerHtml}${breakdownHtml}${kpiHtml}${compatFunnelPanelHtml}${chartHtml}${worksPanelHtml}`;
  }
  function buildUnlockedSectionHtml() {
    const flt = cState.unlockedFilter || "all";
    const allList = cState.unlockedWorks || [];
    const shown = allList.filter((w) => flt === "all" || (flt === "rpk" ? w.kind === "rpk" : w.kind !== "rpk"));
    const gridHtml = shown.length ? `<div class="cr-unlocked-grid">
          ${shown.map((w) => `
            <div class="cr-unlocked-card" data-open-item="${esc(w.targetId)}">
              <img class="cr-unlocked-thumb" src="${esc(w.previewUrl || "/assets/logo_128.png")}" alt="" loading="lazy" />
              <div style="min-width:0;flex:1;">
                <div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(w.title || w.targetId)}</div>
                <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">${esc(w.categoryLabel || "\u4F5C\u54C1")} \xB7 ${esc(w.author || "\u793E\u533A\u521B\u4F5C\u8005")}</div>
                <div style="display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap;">
                  <span class="tp-credit-badge unlocked">\u6C38\u4E45\u5DF2\u89E3\u9501</span>
                  <span style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">${coinImg(12)} ${Number(w.price || 0)} \xB7 ${fmtTs(w.purchasedAt).slice(0, 10)}</span>
                </div>
              </div>
            </div>`).join("")}
        </div>` : `<div class="cr-empty-box">\u5F53\u524D\u5206\u7C7B\u4E0B\u6682\u65E0\u5DF2\u5151\u6362\u7684\u4ED8\u8D39\u4F5C\u54C1\u3002\u5728\u5927\u5385\u5151\u6362\u4ED8\u8D39\u4E3B\u9898\u6216 RPK \u540E\u5C06\u6C38\u4E45\u6536\u5F55\u4E8E\u6B64\uFF0C\u968F\u65F6\u514D\u8D39\u91CD\u4E0B\u6216\u63A8\u9001\u81F3\u540D\u4E0B\u624B\u8868\u3002</div>`;
    return `
      <div class="surface-panel cr-panel">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:800;">\u6211\u5DF2\u6C38\u4E45\u89E3\u9501\u7684\u4F5C\u54C1\u5899\uFF08\u5171 ${allList.length} \u4EF6\uFF09</h3>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">\u4F5C\u54C1\u4E0E\u5F53\u524D\u8D26\u53F7\u6C38\u4E45\u7ED1\u5B9A\uFF0C\u652F\u6301\u70B9\u51FB\u76F4\u8FBE\u8BE6\u60C5\u9875\u968F\u65F6\u91CD\u65B0\u4E0B\u8F7D\u6216\u63A8\u9001\u5230\u65B0\u7ED1\u5B9A\u624B\u8868</div>
          </div>
          <mdui-segmented-button-group id="cr-unlocked-filter" selects="single" value="${esc(flt)}">
            <mdui-segmented-button value="all">\u5168\u90E8 (${allList.length})</mdui-segmented-button>
            <mdui-segmented-button value="theme">\u4E2A\u6027\u4E3B\u9898</mdui-segmented-button>
            <mdui-segmented-button value="rpk">RPK \u5E94\u7528</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
        ${gridHtml}
      </div>`;
  }
  function buildLedgerSectionHtml() {
    const filteredLedger = (cState.ledger || []).filter((e) => ledgerMatchesFilter(e, cState.ledgerFilter));
    const ledgerHtml = filteredLedger.length ? filteredLedger.map((e) => {
      const d = Number(e.delta || 0);
      const sign = d >= 0 ? "+" : "";
      const isPos = d >= 0;
      const kindKey = e.kind || e.type || "other";
      return `
          <div class="cr-ledger-row">
            <div class="cr-ledger-dot ${isPos ? "pos" : "neg"}">${isPos ? "+" : "-"}</div>
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:13.5px;font-weight:700;">${esc(LEDGER_LABELS[kindKey] || e.title || kindKey)}</span>
                <span style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">${fmtTs(e.ts)}</span>
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;word-break:break-word;">${esc(e.reason || e.detail || e.title || "")}</div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:15px;font-weight:800;color:${isPos ? "#15803D" : "#C63A1F"};">${sign}${d} Credit</div>
              <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u4F59\u989D ${Number(e.balanceAfter || 0)}</div>
            </div>
          </div>`;
    }).join("") : `<div class="cr-empty-box">\u5F53\u524D\u7B5B\u9009\u5206\u7C7B\u4E0B\u6682\u65E0 Credit \u6D41\u6C34\u8BB0\u5F55</div>`;
    return `
      <div class="surface-panel cr-panel">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:800;">Credit \u79EF\u5206\u660E\u7EC6\u8D26\u5355</h3>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">\u5168\u7AD9\u4E0D\u53EF\u7BE1\u6539\u8D26\u672C\u5B9E\u65F6\u540C\u6B65\uFF0C\u6E05\u6670\u8FFD\u8E2A\u6BCF\u4E00\u7B14\u7B7E\u5230\u3001\u6D3B\u52A8\u3001\u5151\u6362\u4E0E\u521B\u4F5C\u8005\u6FC0\u52B1</div>
          </div>
          <mdui-segmented-button-group id="cr-ledger-filter" selects="single" value="${esc(cState.ledgerFilter)}">
            <mdui-segmented-button value="all">\u5168\u90E8</mdui-segmented-button>
            <mdui-segmented-button value="checkin">\u7B7E\u5230</mdui-segmented-button>
            <mdui-segmented-button value="event">\u6D3B\u52A8</mdui-segmented-button>
            <mdui-segmented-button value="exchange">\u5151\u6362</mdui-segmented-button>
            <mdui-segmented-button value="creator">\u6FC0\u52B1</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:540px;overflow-y:auto;">${ledgerHtml}</div>
      </div>`;
  }
  function drawCreditDashboardHtml() {
    const host = $("credits-dashboard-host");
    if (!host) return;
    const s = cState.summary || {
      balance: 0,
      totalEarned: 0,
      totalSpent: 0,
      totalCreatorIncentive: 0,
      checkedInToday: false,
      isCertified: false,
      maxPrice: 50,
      unlockedCount: 0
    };
    const sec = cState.activeSection || "overview";
    const unlockedCnt = Math.max(Number(s.unlockedCount || 0), (cState.unlockedWorks || []).length);
    let secBody = "";
    if (sec === "creator") secBody = buildCreatorSectionHtml(s);
    else if (sec === "unlocked") secBody = buildUnlockedSectionHtml();
    else if (sec === "ledger") secBody = buildLedgerSectionHtml();
    else secBody = buildOverviewSectionHtml(s);
    host.innerHTML = `
      <!-- Compact Top Credit Asset Strip -->
      <div class="cr-hero-strip">
        <div style="display:flex;align-items:center;gap:14px;min-width:0;">
          <img src="${COIN_SVG_URL}" alt="Credit Logo" class="cr-hero-logo" />
          <div>
            <div style="font-size:12px;font-weight:700;letter-spacing:0.4px;color:rgb(var(--mdui-color-on-primary-container));opacity:.8;">TOVI PLAY \xB7 \u79EF\u5206\u4E0E\u521B\u4F5C\u8005\u4E2D\u5FC3</div>
            <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span class="cr-hero-bal">${Number(s.balance || 0)}</span>
              <span style="font-size:16px;font-weight:800;color:rgb(var(--mdui-color-primary));">Credit</span>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <mdui-button id="cr-hero-checkin-btn" variant="filled" style="height:42px;" ${s.checkedInToday ? "disabled" : ""}>
            ${s.checkedInToday ? "\u4ECA\u65E5\u5DF2\u7B7E\u5230" : "\u6BCF\u65E5\u7B7E\u5230 (15~65 Credit)"}
          </mdui-button>
          <mdui-button id="cr-hero-refresh-btn" variant="tonal" style="height:42px;">\u5237\u65B0</mdui-button>
        </div>
      </div>

      <!-- 4-Section MD3 Navigation Tabs -->
      <div class="cr-sec-tabs-wrap">
        <mdui-segmented-button-group id="cr-section-seg" selects="single" value="${esc(sec)}" full-width>
          <mdui-segmented-button value="overview">\u8D44\u4EA7\u4E0E\u6D3B\u52A8</mdui-segmented-button>
          <mdui-segmented-button value="creator">\u521B\u4F5C\u8005\u9762\u677F</mdui-segmented-button>
          <mdui-segmented-button value="unlocked">\u5DF2\u89E3\u9501\u4F5C\u54C1 (${unlockedCnt})</mdui-segmented-button>
          <mdui-segmented-button value="ledger">\u79EF\u5206\u8D26\u5355</mdui-segmented-button>
        </mdui-segmented-button-group>
      </div>

      <!-- Active Section Body -->
      <div id="cr-active-section-body">${secBody}</div>`;
    const secSeg = $("cr-section-seg");
    if (secSeg) {
      secSeg.addEventListener("change", () => __async(null, null, function* () {
        const nextSec = secSeg.value || "overview";
        if (nextSec === cState.activeSection) return;
        cState.activeSection = nextSec;
        drawCreditDashboardHtml();
        if (nextSec === "creator" && !cState.creator.data) {
          yield fetchCreatorAnalytics();
          drawCreditDashboardHtml();
        } else if (nextSec === "ledger" && !cState.ledger.length) {
          const r = yield apiJson("/api/v1/credits/ledger?limit=80");
          if (r.data && r.data.ok && Array.isArray(r.data.entries)) cState.ledger = r.data.entries;
          drawCreditDashboardHtml();
        }
      }));
    }
    const chkBtn = $("cr-hero-checkin-btn");
    if (chkBtn && !s.checkedInToday) {
      chkBtn.addEventListener("click", () => __async(null, null, function* () {
        chkBtn.loading = true;
        try {
          const r = yield apiJson("/api/v1/credits/checkin", { method: "POST" });
          if (r.data && r.data.ok) {
            snack(r.data.message || `\u7B7E\u5230\u6210\u529F\uFF01\u83B7\u5F97 +${r.data.reward} Credit`);
            yield renderCreditDashboard();
          } else {
            snack(r.data && r.data.error || "\u7B7E\u5230\u5931\u8D25");
          }
        } finally {
          chkBtn.loading = false;
        }
      }));
    }
    if ($("cr-hero-refresh-btn")) {
      $("cr-hero-refresh-btn").addEventListener("click", () => __async(null, null, function* () {
        yield renderCreditDashboard();
        snack("\u6570\u636E\u5DF2\u5237\u65B0");
      }));
    }
    if ($("cr-jump-creator-tab")) {
      $("cr-jump-creator-tab").onclick = () => __async(null, null, function* () {
        cState.activeSection = "creator";
        drawCreditDashboardHtml();
        yield fetchCreatorAnalytics();
        drawCreditDashboardHtml();
      });
    }
    if ($("cr-code-btn")) {
      $("cr-code-btn").addEventListener("click", () => __async(null, null, function* () {
        const code = ($("cr-code-inp") && $("cr-code-inp").value || "").trim();
        if (!code) {
          snack("\u8BF7\u8F93\u5165\u6D3B\u52A8\u53E3\u4EE4\u6216\u5151\u6362\u7801");
          return;
        }
        const btn = $("cr-code-btn");
        btn.loading = true;
        try {
          const r = yield apiJson("/api/v1/credits/events/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code })
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || `\u9886\u53D6\u6210\u529F +${r.data.reward} Credit`);
            yield renderCreditDashboard();
          } else {
            snack(r.data && r.data.error || "\u5151\u6362\u5931\u8D25");
          }
        } finally {
          btn.loading = false;
        }
      }));
    }
    host.querySelectorAll(".cr-ev-claim-btn").forEach((b) => {
      b.addEventListener("click", () => __async(null, null, function* () {
        b.loading = true;
        try {
          const r = yield apiJson("/api/v1/credits/events/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ eventId: b.dataset.evid })
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || `\u9886\u53D6\u6210\u529F +${r.data.reward} Credit`);
            yield renderCreditDashboard();
          } else {
            snack(r.data && r.data.error || "\u9886\u53D6\u5931\u8D25");
          }
        } finally {
          b.loading = false;
        }
      }));
    });
    if ($("cr-open-credit-legal")) $("cr-open-credit-legal").onclick = () => openLegalCenter("credits");
    if ($("cr-open-all-legal")) $("cr-open-all-legal").onclick = () => openLegalCenter("terms");
    if ($("cr-c-channel")) {
      $("cr-c-channel").addEventListener("change", () => __async(null, null, function* () {
        cState.creator.channel = $("cr-c-channel").value || "all";
        yield fetchCreatorAnalytics();
        drawCreditDashboardHtml();
      }));
    }
    if ($("cr-c-range")) {
      $("cr-c-range").addEventListener("change", () => __async(null, null, function* () {
        cState.creator.range = $("cr-c-range").value === "30d" ? "30d" : "7d";
        yield fetchCreatorAnalytics();
        drawCreditDashboardHtml();
      }));
    }
    if ($("cr-c-sort")) {
      $("cr-c-sort").addEventListener("change", () => {
        cState.creator.sort = $("cr-c-sort").value || "hot";
        drawCreditDashboardHtml();
      });
    }
    if ($("cr-c-refresh-btn")) {
      $("cr-c-refresh-btn").onclick = () => __async(null, null, function* () {
        yield fetchCreatorAnalytics();
        drawCreditDashboardHtml();
        snack("\u521B\u4F5C\u8005\u6570\u636E\u5DF2\u5237\u65B0");
      });
    }
    if ($("cr-c-upload-btn")) $("cr-c-upload-btn").onclick = () => bridge().switchView && bridge().switchView("upload");
    if ($("cr-c-apply-btn")) $("cr-c-apply-btn").onclick = () => bridge().switchView && bridge().switchView("apply");
    host.querySelectorAll("#cr-c-metric-pills .tag-pill-btn").forEach((b) => {
      b.addEventListener("click", () => {
        cState.creator.metric = b.dataset.cm || "all";
        drawCreditDashboardHtml();
      });
    });
    bindCreatorChartHover(host);
    host.querySelectorAll(".cr-copy-id-btn").forEach((b) => {
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const id = b.dataset.copyId || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(id).then(() => snack(`\u5DF2\u590D\u5236\u4F5C\u54C1 ID\uFF1A${id}`)).catch(() => snack(`\u4F5C\u54C1 ID\uFF1A${id}`));
        } else {
          snack(`\u4F5C\u54C1 ID\uFF1A${id}`);
        }
      });
    });
    host.querySelectorAll(".cr-beta-grad-btn").forEach((b) => {
      b.addEventListener("click", (ev) => __async(null, null, function* () {
        ev.stopPropagation();
        const wid = b.dataset.wid;
        const ok = yield window.ToviUiModal.confirm({
          title: "\u4E00\u952E\u8F6C\u6B63\u516C\u5F00\u53D1\u5E03",
          message: "\u8F6C\u6B63\u540E\u4F5C\u54C1\u5C06\u4ECE\u7070\u5EA6\u5185\u6D4B\u8F6C\u4E3A\u516C\u5F00\u4E0A\u67B6\uFF0C\u6240\u6709\u8BC4\u8BBA\u3001\u53CD\u9988\u4E0E\u7248\u672C\u8BB0\u5F55\u5B8C\u6574\u4FDD\u7559\uFF0C\u786E\u8BA4\u53D1\u5E03\uFF1F",
          confirmText: "\u7ACB\u5373\u8F6C\u6B63"
        });
        if (!ok) return;
        const r = yield apiJson(`/api/v1/beta/${encodeURIComponent(wid)}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ graduate: true })
        });
        if (r.data && r.data.ok) {
          snack(r.data.message || "\u5DF2\u4E00\u952E\u8F6C\u6B63\u516C\u5F00\u53D1\u5E03\uFF01");
          yield fetchCreatorAnalytics();
          drawCreditDashboardHtml();
        } else {
          snack(r.data && r.data.error || "\u8F6C\u6B63\u5931\u8D25");
        }
      }));
    });
    host.querySelectorAll(".cr-work-price-btn").forEach((b) => {
      b.addEventListener("click", (ev) => __async(null, null, function* () {
        ev.stopPropagation();
        const wid = b.dataset.wid;
        const isRpk = b.dataset.isrpk === "1";
        const curP = Number(b.dataset.curp || 0);
        const maxP = Number(cState.summary && (cState.summary.maxPrice || cState.summary.maxCreatorPrice) || 50);
        const inp = yield window.ToviUiModal.prompt({
          title: "\u4FEE\u6539\u4F5C\u54C1 Credit \u5B9A\u4EF7",
          message: `\u4FEE\u6539\u8BE5\u4F5C\u54C1\u7684\u5151\u6362\u6240\u9700 Credit\uFF080 \u4E3A\u514D\u8D39\uFF0C\u5141\u8BB8\u8303\u56F4 0 ~ ${maxP}\uFF09\uFF1A`,
          label: `Credit \u5B9A\u4EF7\uFF080 ~ ${maxP}\uFF09`,
          value: String(curP),
          type: "number",
          min: 0,
          max: maxP,
          confirmText: "\u4FDD\u5B58\u5B9A\u4EF7"
        });
        if (inp === null) return;
        const np = parseInt(String(inp).trim(), 10);
        if (isNaN(np) || np < 0 || np > maxP) {
          snack(`\u8BF7\u8F93\u5165 0 ~ ${maxP} \u4E4B\u95F4\u7684\u6574\u6570`);
          return;
        }
        const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(wid)}/price` : `/api/v1/items/${encodeURIComponent(wid)}/price`;
        const r = yield apiJson(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ creditPrice: np })
        });
        if (r.data && r.data.ok) {
          snack(r.data.message || "\u5B9A\u4EF7\u5DF2\u66F4\u65B0");
          yield fetchCreatorAnalytics();
          drawCreditDashboardHtml();
        } else {
          snack(r.data && r.data.error || "\u6539\u4EF7\u5931\u8D25");
        }
      }));
    });
    host.querySelectorAll(".cr-work-row").forEach((row) => {
      row.addEventListener("click", () => {
        const wid = row.dataset.wid;
        if (wid && bridge().openItemDetail) bridge().openItemDetail(wid);
      });
    });
    if ($("cr-unlocked-filter")) {
      $("cr-unlocked-filter").addEventListener("change", () => {
        cState.unlockedFilter = $("cr-unlocked-filter").value || "all";
        drawCreditDashboardHtml();
      });
    }
    host.querySelectorAll(".cr-unlocked-card").forEach((card) => {
      card.addEventListener("click", () => {
        const iid = card.dataset.openItem;
        if (iid && bridge().openItemDetail) bridge().openItemDetail(iid);
      });
    });
    if ($("cr-ledger-filter")) {
      $("cr-ledger-filter").addEventListener("change", () => {
        cState.ledgerFilter = $("cr-ledger-filter").value || "all";
        drawCreditDashboardHtml();
      });
    }
  }
  function renderCreditDashboard(section) {
    return __async(this, null, function* () {
      if (section && ["overview", "creator", "unlocked", "ledger"].includes(section)) {
        cState.activeSection = section;
      }
      const host = $("credits-dashboard-host");
      if (!host) return;
      if (!bridge().getActiveToken || !bridge().getActiveToken()) {
        host.innerHTML = `<div class="cr-empty-box">\u8BF7\u5148\u767B\u5F55\u5E76\u7ED1\u5B9A\u624B\u8868\u540E\u518D\u8BBF\u95EE Credit \u79EF\u5206\u4E2D\u5FC3</div>`;
        return;
      }
      if (!cState.summary) {
        host.innerHTML = `<div class="cr-empty-box">\u6B63\u5728\u52A0\u8F7D\u79EF\u5206\u4E0E\u521B\u4F5C\u8005\u4E2D\u5FC3...</div>`;
      }
      const tasks = [refreshBalance()];
      if (cState.activeSection === "creator") {
        tasks.push(fetchCreatorAnalytics());
      } else if (cState.activeSection === "ledger") {
        tasks.push(apiJson("/api/v1/credits/ledger?limit=80").then((r) => {
          if (r.data && r.data.ok && Array.isArray(r.data.entries)) cState.ledger = r.data.entries;
        }).catch(() => {
        }));
      }
      yield Promise.all(tasks);
      drawCreditDashboardHtml();
    });
  }
  function openCreditHub(section) {
    return __async(this, null, function* () {
      if (!bridge().getActiveToken || !bridge().getActiveToken()) {
        snack("\u8BF7\u5148\u767B\u5F55\u5E76\u7ED1\u5B9A\u624B\u8868\u540E\u518D\u67E5\u770B Credit \u79EF\u5206\u4E2D\u5FC3");
        return;
      }
      if (section && ["overview", "creator", "unlocked", "ledger"].includes(section)) {
        cState.activeSection = section;
      }
      if (bridge().switchView) {
        bridge().switchView("credits");
      } else {
        yield renderCreditDashboard(cState.activeSection);
      }
    });
  }
  function confirmAndPurchase(item, onUnlocked) {
    return __async(this, null, function* () {
      if (!item) return;
      const tok = bridge().getActiveToken ? bridge().getActiveToken() : "";
      if (!tok) {
        snack("\u8BF7\u5148\u767B\u5F55\u5E76\u7ED1\u5B9A\u624B\u8868\u540E\u518D\u5151\u6362\u8BE5\u4F5C\u54C1");
        return;
      }
      const price = Math.max(0, Number(item.creditPrice || 0));
      if (price <= 0 || item.unlocked || item.isOwner) {
        if (onUnlocked) onUnlocked(item);
        return;
      }
      const sum = (yield refreshBalance()) || { balance: 0 };
      const bal = Number(sum.balance || 0);
      const enough = bal >= price;
      const afterBal = bal - price;
      const isRpk = item.store === "rpk" || item.category === "rpk" || String(item.id || "").startsWith("rpk_");
      const dlg = $("dlg-credit-confirm");
      const body = $("dlg-credit-confirm-body");
      const okBtn = $("dlg-credit-confirm-ok");
      const goHubBtn = $("dlg-credit-confirm-hub");
      if (!dlg || !body || !okBtn) return;
      body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;min-width:min(320px,82vw);max-width:460px;">
        <div style="padding:12px 14px;border-radius:14px;background:rgb(var(--mdui-color-surface-container));display:flex;align-items:center;gap:12px;">
          <img src="${COIN_SVG_URL}" alt="Credit" style="width:40px;height:40px;flex-shrink:0;" />
          <div style="min-width:0;">
            <div style="font-size:12px;opacity:.7;">\u62DF\u5151\u6362${isRpk ? " RPK \u5FEB\u5E94\u7528" : "\u4E2A\u6027\u4E3B\u9898\u4F5C\u54C1"}</div>
            <div style="font-size:16px;font-weight:700;margin-top:2px;">${esc(item.name || item.id)}</div>
            <div style="font-size:12px;opacity:.75;margin-top:2px;">\u521B\u4F5C\u8005\uFF1A${esc(item.author || "\u793E\u533A\u521B\u4F5C\u8005")}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;">
          <div style="padding:10px 12px;border-radius:12px;background:rgba(var(--mdui-color-primary),0.1);">
            <div style="font-size:11.5px;opacity:.75;">\u672C\u6B21\u9700\u6D88\u8017</div>
            <div style="font-size:20px;font-weight:800;color:rgb(var(--mdui-color-primary));">${coinImg(18)} ${price} Credit</div>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;opacity:.75;">\u5F53\u524D\u4F59\u989D / \u5151\u6362\u540E</div>
            <div style="font-size:15px;font-weight:700;margin-top:4px;color:${enough ? "inherit" : "#DC2626"};">
              ${bal} \u2192 ${enough ? afterBal : "\u4F59\u989D\u4E0D\u8DB3"} Credit
            </div>
          </div>
        </div>
        ${enough ? `<div style="font-size:12px;line-height:1.65;color:rgb(var(--mdui-color-on-surface-variant));">
               \u2022 \u8BF7\u4ED4\u7EC6\u6838\u5BF9\u4F5C\u54C1\u4FE1\u606F\u540E\u786E\u8BA4\u5151\u6362\uFF0C\u9632\u6B62\u8BEF\u4E70\uFF1B<br/>
               \u2022 \u5151\u6362\u6210\u529F\u540E\u5C06<b>\u6C38\u4E45\u7ED1\u5B9A\u81F3\u5F53\u524D\u8D26\u53F7</b>\uFF0C\u91CD\u88C5\u3001\u6362\u8868\u6216\u4F5C\u8005\u66F4\u65B0\u7248\u672C\u5747\u4E0D\u518D\u91CD\u590D\u6263\u51CF\uFF1B<br/>
               \u2022 \u521B\u4F5C\u8005\u5C06\u83B7\u5F97\u672C\u6B21\u5151\u6362\u7684 70%~75% \u793E\u533A\u6FC0\u52B1\uFF0C\u5176\u4F59 25%~30% \u7531\u5E73\u53F0\u4F5C\u4E3A\u751F\u6001\u670D\u52A1\u7EDF\u7B79\u7559\u5B58\u3002
             </div>` : `<div style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,0.1);color:#B91C1C;font-size:12.5px;line-height:1.6;">
               \u5F53\u524D Credit \u4F59\u989D\u4E0D\u8DB3\uFF08\u8FD8\u5DEE <b>${price - bal} Credit</b>\uFF09\u3002Credit \u4E0D\u53EF\u5145\u503C\uFF0C\u60A8\u53EF\u524D\u5F80\u300C\u79EF\u5206\u4E2D\u5FC3\u300D\u901A\u8FC7\u6BCF\u65E5\u7B7E\u5230\uFF08\u968F\u673A 15~65 Credit\uFF09\u6216\u5B98\u65B9\u6D3B\u52A8\u514D\u8D39\u9886\u53D6\u3002
             </div>`}
      </div>`;
      okBtn.classList.toggle("hidden", !enough);
      okBtn.textContent = `\u786E\u8BA4\u6D88\u8017 ${price} Credit \u5151\u6362`;
      if (goHubBtn) goHubBtn.classList.toggle("hidden", enough);
      cState.pendingConfirm = { item, isRpk, price, onUnlocked };
      dlg.open = true;
    });
  }
  function ensureLegalData() {
    return __async(this, null, function* () {
      if (cState.legalData) return cState.legalData;
      const { data } = yield apiJson("/api/v1/legal/all");
      if (data && data.ok && Array.isArray(data.documents)) {
        cState.legalData = data;
        return data;
      }
      return null;
    });
  }
  function buildLegalHtml(data, activeId) {
    const docs = data && data.documents || [];
    const cur = docs.find((d) => d.id === activeId) || docs[0];
    if (!cur) return `<div style="padding:20px;text-align:center;">\u6682\u65E0\u53EF\u5C55\u793A\u7684\u6CD5\u5F8B\u6761\u6B3E</div>`;
    const navHtml = docs.map((d) => `
      <button type="button" class="tp-legal-tab-btn${d.id === cur.id ? " active" : ""}" data-legal-id="${esc(d.id)}"
        style="text-align:left;padding:10px 12px;border-radius:12px;border:1px solid ${d.id === cur.id ? "rgb(var(--mdui-color-primary))" : "rgba(var(--mdui-color-outline-variant),0.6)"};background:${d.id === cur.id ? "rgba(var(--mdui-color-primary-container),0.7)" : "rgb(var(--mdui-color-surface))"};color:rgb(var(--mdui-color-on-surface));cursor:pointer;display:flex;flex-direction:column;gap:2px;">
        <span style="font-size:13.5px;font-weight:700;">${esc(d.shortTitle || d.title)}</span>
        <span style="font-size:11px;opacity:.72;line-height:1.35;">${esc(d.summary || "")}</span>
      </button>`).join("");
    const secsHtml = (cur.sections || []).map((sec) => `
      <div style="margin-bottom:16px;">
        <h4 style="margin:0 0 6px;font-size:14.5px;font-weight:700;color:rgb(var(--mdui-color-on-surface));">${esc(sec.heading)}</h4>
        <div style="font-size:13px;line-height:1.85;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${esc(sec.body)}</div>
      </div>`).join("");
    return `
      <div style="display:grid;grid-template-columns:minmax(220px,270px) 1fr;gap:16px;align-items:start;" class="tp-legal-grid">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:12px;opacity:.72;padding:0 4px;">\u534F\u8BAE\u7248\u672C v${esc(data.version || "5.2.0")} \xB7 \u66F4\u65B0\u4E8E ${esc(data.updatedAt || "2026-12-25")}\uFF08\u5171 ${docs.length} \u4EFD\uFF09</div>
          ${navHtml}
        </div>
        <div class="surface-panel" style="padding:20px 22px;max-height:70vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;border-bottom:1px solid rgba(var(--mdui-color-outline-variant),0.5);padding-bottom:12px;margin-bottom:16px;">
            <div>
              <h3 style="margin:0;font-size:18px;font-weight:800;">${esc(cur.title)}</h3>
              <div style="font-size:12px;opacity:.72;margin-top:4px;">\u7248\u672C\uFF1Av${esc(data.version || "5.2.0")} \xB7 \u751F\u6548\u4E0E\u4FEE\u8BA2\u65E5\u671F\uFF1A${esc(data.updatedAt || "2026-12-25")} \xB7 \u9002\u7528\u6CD5\u5F8B\uFF1A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u73B0\u884C\u6CD5\u5F8B</div>
            </div>
          </div>
          ${secsHtml}
        </div>
      </div>`;
  }
  function bindLegalTabs(container, isModal) {
    if (!container) return;
    container.querySelectorAll(".tp-legal-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        cState.activeLegalId = btn.dataset.legalId || "terms";
        if (isModal) renderLegalModalBody();
        else renderLegalView();
      });
    });
  }
  function renderLegalView() {
    return __async(this, null, function* () {
      const host = $("legal-center-host");
      if (!host) return;
      host.innerHTML = `<div style="padding:24px;text-align:center;opacity:.7;">\u6B63\u5728\u52A0\u8F7D Tovi Play \u5B98\u65B9\u5168\u90E8\u6CD5\u5F8B\u6761\u6B3E...</div>`;
      const data = yield ensureLegalData();
      if (!data) {
        host.innerHTML = `<div style="padding:24px;text-align:center;color:#DC2626;">\u6CD5\u5F8B\u6761\u6B3E\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u5237\u65B0\u91CD\u8BD5</div>`;
        return;
      }
      host.innerHTML = buildLegalHtml(data, cState.activeLegalId);
      bindLegalTabs(host, false);
    });
  }
  function renderLegalModalBody() {
    return __async(this, null, function* () {
      const host = $("dlg-legal-hub-body");
      if (!host) return;
      host.innerHTML = `<div style="padding:20px;text-align:center;opacity:.7;">\u6B63\u5728\u52A0\u8F7D\u5B98\u65B9\u5168\u90E8\u6CD5\u5F8B\u6761\u6B3E...</div>`;
      const data = yield ensureLegalData();
      if (!data) {
        host.innerHTML = `<div style="padding:20px;text-align:center;color:#DC2626;">\u52A0\u8F7D\u5931\u8D25</div>`;
        return;
      }
      host.innerHTML = buildLegalHtml(data, cState.activeLegalId);
      bindLegalTabs(host, true);
    });
  }
  function openLegalCenter(docId, forceModal) {
    return __async(this, null, function* () {
      if (docId) cState.activeLegalId = docId;
      const isLoggedIn = !!(bridge().isAuthenticated && bridge().isAuthenticated());
      if (isLoggedIn && !forceModal && bridge().switchView) {
        bridge().switchView("legal");
        yield renderLegalView();
        return;
      }
      const dlg = $("dlg-legal-hub");
      if (dlg) {
        dlg.open = true;
        yield renderLegalModalBody();
      }
    });
  }
  function bindPresetChips(inputId, groupSelector) {
    document.querySelectorAll(groupSelector).forEach((ch) => {
      ch.addEventListener("click", () => {
        const inp = $(inputId);
        if (!inp) return;
        inp.value = String(ch.dataset.price || "0");
      });
    });
  }
  function init() {
    if ($("top-credit-btn")) {
      $("top-credit-btn").addEventListener("click", () => openCreditHub("overview"));
    }
    if ($("dlg-credit-hub-close")) {
      $("dlg-credit-hub-close").addEventListener("click", () => {
        if ($("dlg-credit-hub")) $("dlg-credit-hub").open = false;
      });
    }
    if ($("dlg-credit-confirm-cancel")) {
      $("dlg-credit-confirm-cancel").addEventListener("click", () => {
        if ($("dlg-credit-confirm")) $("dlg-credit-confirm").open = false;
      });
    }
    if ($("dlg-credit-confirm-hub")) {
      $("dlg-credit-confirm-hub").addEventListener("click", () => {
        if ($("dlg-credit-confirm")) $("dlg-credit-confirm").open = false;
        if ($("dlg-detail")) $("dlg-detail").open = false;
        openCreditHub("overview");
      });
    }
    if ($("dlg-credit-confirm-ok")) {
      $("dlg-credit-confirm-ok").addEventListener("click", () => __async(null, null, function* () {
        const ctx = cState.pendingConfirm;
        if (!ctx || !ctx.item) return;
        const okBtn = $("dlg-credit-confirm-ok");
        okBtn.loading = true;
        okBtn.disabled = true;
        try {
          const r = yield apiJson("/api/v1/credits/purchase", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: ctx.isRpk ? "rpk" : "theme",
              targetId: ctx.item.id,
              confirmed: true
            })
          });
          if (r.data && r.data.ok) {
            if ($("dlg-credit-confirm")) $("dlg-credit-confirm").open = false;
            snack(r.data.message || `\u5151\u6362\u6210\u529F\uFF01\u5269\u4F59 ${r.data.balance} Credit`);
            yield refreshBalance();
            if (ctx.onUnlocked) ctx.onUnlocked(r.data.item || ctx.item, r.data);
          } else {
            snack(r.data && r.data.error || "\u5151\u6362\u5931\u8D25");
          }
        } finally {
          okBtn.loading = false;
          okBtn.disabled = false;
        }
      }));
    }
    if ($("dlg-legal-hub-close")) {
      $("dlg-legal-hub-close").addEventListener("click", () => {
        if ($("dlg-legal-hub")) $("dlg-legal-hub").open = false;
      });
    }
    if ($("gate-legal-btn")) {
      $("gate-legal-btn").addEventListener("click", () => openLegalCenter("terms", true));
    }
    document.querySelectorAll("[data-open-legal]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        openLegalCenter(el.dataset.openLegal || "terms");
      });
    });
    bindPresetChips("up-credit-price", "[data-up-price-chip]");
    bindPresetChips("rpk-credit-price", "[data-rpk-price-chip]");
    const st = document.createElement("style");
    st.textContent = `
      .cr-hero-strip {
        border-radius: 20px; padding: 18px 22px; margin-bottom: 14px;
        background: linear-gradient(135deg, rgba(var(--mdui-color-primary-container), 0.9), rgba(var(--mdui-color-secondary-container), 0.58));
        border: 1px solid rgba(var(--mdui-color-outline-variant), 0.42);
        display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
      }
      .cr-hero-logo { width: 48px; height: 48px; flex-shrink: 0; }
      .cr-hero-bal { font-size: 34px; font-weight: 800; line-height: 1.05; letter-spacing: -0.8px; color: rgb(var(--mdui-color-on-surface)); }
      .cr-sec-tabs-wrap { margin-bottom: 16px; }
      .cr-kpi-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
      .cr-kpi-tile {
        background: rgb(var(--mdui-color-surface-container-low)); border-radius: 16px; padding: 13px 15px;
        border: 1px solid rgba(var(--mdui-color-outline-variant), 0.38);
      }
      .cr-kpi-lbl { font-size: 12px; color: rgb(var(--mdui-color-on-surface-variant)); font-weight: 600; }
      .cr-kpi-num { font-size: 24px; font-weight: 800; margin-top: 3px; line-height: 1.2; }
      .cr-kpi-sub { font-size: 11px; color: rgb(var(--mdui-color-on-surface-variant)); margin-top: 2px; opacity: .82; }
      .cr-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
      .cr-panel { padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; }
      .cr-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .cr-ev-item {
        padding: 12px 14px; border-radius: 14px; background: rgb(var(--mdui-color-surface-container));
        display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      }
      .cr-step-list { display: flex; flex-direction: column; gap: 10px; }
      .cr-step-item {
        display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px;
        border-radius: 12px; background: rgb(var(--mdui-color-surface-container)); font-size: 13px;
      }
      .cr-step-num {
        width: 24px; height: 24px; border-radius: 999px; flex-shrink: 0;
        background: rgba(var(--mdui-color-primary), 0.16); color: rgb(var(--mdui-color-primary));
        display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px;
      }
      .cr-step-desc { font-size: 12px; color: rgb(var(--mdui-color-on-surface-variant)); margin-top: 2px; line-height: 1.55; }
      .cr-work-row {
        display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 14px;
        background: rgb(var(--mdui-color-surface-container)); cursor: pointer;
        border: 1px solid rgba(var(--mdui-color-outline-variant), 0.35);
        transition: background .15s ease;
        flex-wrap: wrap;
      }
      .cr-work-row:hover { background: rgb(var(--mdui-color-surface-container-high)); }
      .cr-chart-tip {
        position: absolute; z-index: 12; min-width: 136px; pointer-events: none;
        padding: 9px 12px; border-radius: 14px;
        background: rgba(var(--mdui-color-surface-container-high), 0.96);
        border: 1px solid rgba(var(--mdui-color-outline-variant), 0.65);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
        backdrop-filter: blur(8px);
        font-size: 12px; line-height: 1.5;
      }
      .cr-chart-tip.hidden { display: none; }
      .cr-tip-date {
        font-weight: 800; font-size: 12.5px; margin-bottom: 5px; padding-bottom: 4px;
        border-bottom: 1px solid rgba(var(--mdui-color-outline-variant), 0.45);
        color: rgb(var(--mdui-color-on-surface));
      }
      .cr-tip-row {
        display: flex; align-items: center; justify-content: space-between; gap: 14px;
        color: rgb(var(--mdui-color-on-surface-variant));
      }
      .cr-unlocked-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
      .cr-unlocked-card {
        display: flex; align-items: center; gap: 12px; padding: 11px 13px; border-radius: 14px;
        background: rgb(var(--mdui-color-surface-container)); cursor: pointer; transition: transform .15s ease, background .15s ease;
        border: 1px solid rgba(var(--mdui-color-outline-variant), 0.38);
      }
      .cr-unlocked-card:hover { transform: translateY(-1px); background: rgb(var(--mdui-color-surface-container-high)); }
      .cr-unlocked-thumb { width: 50px; height: 50px; border-radius: 12px; object-fit: cover; flex-shrink: 0; background: #18181b; }
      .cr-ledger-row {
        display: flex; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 14px;
        background: rgb(var(--mdui-color-surface-container));
      }
      .cr-ledger-dot {
        width: 30px; height: 30px; border-radius: 999px; display: flex; align-items: center; justify-content: center;
        font-size: 16px; font-weight: 800; flex-shrink: 0;
      }
      .cr-ledger-dot.pos { background: rgba(22, 163, 74, 0.14); color: #15803D; }
      .cr-ledger-dot.neg { background: rgba(216, 67, 38, 0.14); color: #C63A1F; }
      .cr-empty-box {
        padding: 22px; text-align: center; font-size: 13px; border-radius: 14px;
        background: rgb(var(--mdui-color-surface-container)); color: rgb(var(--mdui-color-on-surface-variant));
      }
      .cr-compliance-bar {
        margin-top: 16px; padding: 14px 18px; border-radius: 16px;
        background: rgb(var(--mdui-color-surface-container-low));
        border: 1px solid rgba(var(--mdui-color-outline-variant), 0.45);
        display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
      }
      .tp-credit-badge {
        display: inline-flex; align-items: center; gap: 4px;
        font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px;
        background: rgba(216, 67, 38, 0.12); color: #C63A1F;
      }
      .tp-credit-badge.unlocked { background: rgba(22, 163, 74, 0.14); color: #15803D; }
      .mdui-theme-dark .tp-credit-badge { background: rgba(255, 138, 101, 0.18); color: #FFAB91; }
      .mdui-theme-dark .tp-credit-badge.unlocked { background: rgba(74, 222, 128, 0.18); color: #86EFAC; }
      @media (max-width: 860px) {
        .cr-kpi-row { grid-template-columns: repeat(2, 1fr); }
        .cr-two-col { grid-template-columns: 1fr; }
        .tp-legal-grid { grid-template-columns: 1fr !important; }
      }
      @media (max-width: 600px) {
        .cr-unlocked-grid { grid-template-columns: 1fr; }
        .cr-work-row { flex-direction: column; align-items: stretch !important; gap: 8px !important; }
        .cr-chart-tip { max-width: min(210px, 70vw); font-size: 11px; }
        .cr-compliance-bar { padding: 12px 14px; gap: 10px; }
      }
      @media (max-width: 380px) {
        .cr-kpi-row { grid-template-columns: 1fr; }
      }
    `;
    document.head.appendChild(st);
    setTimeout(refreshBalance, 600);
    setInterval(() => {
      if (document.visibilityState === "visible" && bridge().getActiveToken && bridge().getActiveToken()) {
        refreshBalance();
      }
    }, 9e4);
  }
  window.ToviCreditLegal = {
    refreshBalance,
    openCreditHub,
    renderCreditDashboard,
    confirmAndPurchase,
    openLegalCenter,
    renderLegalView,
    getSummary: () => cState.summary
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
