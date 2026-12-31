/* Tovi Play v5.2.2 - Sectioned MD3 Credit & Creator Hub + Unified PRC Legal Center */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));

  const COIN_SVG_URL = "/assets/credit_logo.svg";

  const cState = {
    activeSection: "overview", // overview | creator | unlocked | ledger
    summary: null,
    events: [],
    unlockedWorks: [],
    unlockedFilter: "all", // all | theme | rpk
    ledger: [],
    ledgerFilter: "all", // all | checkin | event | exchange | creator
    creator: {
      range: "7d",
      channel: "all",
      metric: "all",
      sort: "hot", // hot | urge | credit | downloads
      data: null,
      loading: false,
    },
    legalData: null,
    activeLegalId: "terms",
    pendingConfirm: null,
  };

  function bridge() { return window.ToviAppBridge || {}; }
  function snack(msg) {
    if (bridge().snack) bridge().snack(msg);
    else if (window.ToviUiModal && window.ToviUiModal.toast) window.ToviUiModal.toast(msg);
    else if (window.mdui && mdui.snackbar) mdui.snackbar({ message: String(msg) });
  }
  async function apiJson(url, opts) {
    if (bridge().apiJson) return bridge().apiJson(url, opts);
    const r = await fetch(url, opts || {});
    const data = await r.json().catch(() => ({ ok: false, error: "响应解析失败" }));
    return { status: r.status, data };
  }

  function coinImg(size) {
    const sz = Number(size || 16);
    return `<img src="${COIN_SVG_URL}" alt="Credit" style="width:${sz}px;height:${sz}px;display:inline-block;vertical-align:-${Math.round(sz * 0.16)}px;flex-shrink:0;" />`;
  }

  function updatePriceCapHints() {
    const s = cState.summary;
    const isCert = Boolean(s && (s.isCertified || s.certifiedCreator));
    const maxP = (s && Number(s.maxPrice || s.maxCreatorPrice)) || (isCert ? 100 : 50);
    const hintText = isCert
      ? `您为官方认证创作者：可设为免费（0）或 1 ~ ${maxP} Credit（每次兑换获 70%~75% 激励）`
      : `普通创作者定价范围：免费（0）或 1 ~ ${maxP} Credit（认证创作者最高 100 Credit）`;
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

  async function refreshBalance() {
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
      const { data } = await apiJson("/api/v1/credits/me");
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
    } catch (e) {}
    return null;
  }

  function fmtTs(ts) {
    if (!ts) return "-";
    try {
      const d = new Date(Number(ts) * 1000);
      const p = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch (e) { return "-"; }
  }

  const LEDGER_LABELS = {
    welcome: "新用户欢迎赠礼",
    checkin: "每日签到领取",
    event: "官方活动领取",
    event_claim: "官方活动领取",
    exchange: "兑换解锁作品",
    purchase_spend: "兑换解锁作品",
    ai_usage: "Tovi AI 智能助手抵扣",
    creator_incentive: "创作者激励分成",
    admin_adjust: "官方治理调整",
    admin_grant: "官方治理发放",
    admin_deduct: "官方治理核减",
    official_grant: "官方治理发放",
    official_deduct: "官方治理核减",
    refund: "违规作品退还",
    refund_buyer: "违规作品退还",
    clawback: "违规激励追回",
    refund_clawback: "违规激励追回",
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

  // ==================== Creator Analytics Interactive SVG Chart ====================
  function buildCreatorChartSvg(data) {
    const series = (data && Array.isArray(data.dailySeries)) ? data.dailySeries : [];
    if (!series.length) {
      return `<div class="cr-empty-box">暂无该时段流量记录</div>`;
    }
    const metricDefs = [
      { key: "views", label: "浏览", color: "#3B82F6" },
      { key: "downloads", label: "下载", color: "#10B981" },
      { key: "likes", label: "点赞", color: "#EC4899" },
      { key: "comments", label: "评论", color: "#8B5CF6" },
      { key: "urges", label: "催更", color: "#F59E0B" },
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
    const xAt = (i) => padL + (series.length <= 1 ? plotW / 2 : (plotW * i) / (series.length - 1));
    const yAt = (v) => padT + plotH - (plotH * v) / maxV;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((r) => {
      const y = (padT + plotH * (1 - r)).toFixed(1);
      const val = Math.round(maxV * r);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 3" />
              <text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" font-size="10" fill="currentColor" fill-opacity="0.58">${val}</text>`;
    }).join("");

    const stepX = series.length > 14 ? 4 : (series.length > 9 ? 2 : 1);
    const xLabels = series.map((d, i) => {
      if (i % stepX !== 0 && i !== series.length - 1) return "";
      const x = xAt(i).toFixed(1);
      return `<text class="cr-chart-xlbl" data-idx="${i}" x="${x}" y="${H - 8}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.64">${esc(d.label || d.date || "")}</text>`;
    }).join("");

    const linesSvg = activeDefs.map((m) => {
      const pts = series.map((d, i) => `${xAt(i).toFixed(1)},${yAt(Number(d[m.key] || 0)).toFixed(1)}`).join(" ");
      const areaSvg = activeDefs.length === 1
        ? `<path d="M ${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ${pts.split(" ").join(" L ")} L ${xAt(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z" fill="${m.color}" fill-opacity="0.12" />`
        : "";
      const dots = series.map((d, i) => {
        const v = Number(d[m.key] || 0);
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${series.length > 16 ? 2.4 : 3.4}" fill="${m.color}" />`;
      }).join("");
      return `${areaSvg}<polyline fill="none" stroke="${m.color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />${dots}`;
    }).join("");

    // Full-column hover hitboxes covering both plot & X-axis date labels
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
        <span style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));opacity:.75;">悬停或点击任意日期查看当日精确数值</span>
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
    const xAt = (i) => padL + (series.length <= 1 ? plotW / 2 : (plotW * i) / (series.length - 1));
    const yAt = (v) => padT + plotH - (plotH * v) / maxV;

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
      const pxX = (cx / W) * stageW;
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
      rect.addEventListener("click", (e) => { e.stopPropagation(); showAt(idx); });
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

  async function fetchCreatorAnalytics() {
    if (cState.creator.loading) return;
    cState.creator.loading = true;
    try {
      const qUrl = `/api/v1/creator/analytics?range=${encodeURIComponent(cState.creator.range)}&channel=${encodeURIComponent(cState.creator.channel || "all")}`;
      const { data } = await apiJson(qUrl);
      if (data && data.ok) {
        cState.creator.data = data;
      }
    } catch (e) {
    } finally {
      cState.creator.loading = false;
    }
  }

  // ==================== Section Renderers ====================
  function buildOverviewSectionHtml(s) {
    const incTotal = Number(s.totalCreatorIncentive != null ? s.totalCreatorIncentive : (s.totalCreatorEarned || 0));
    const unlockedCnt = Math.max(Number(s.unlockedCount || 0), (cState.unlockedWorks || []).length);
    const evList = cState.events || [];
    const eventsHtml = evList.length
      ? evList.map((ev) => {
        const eid = ev.eventId || ev.id || "";
        const capTxt = ev.maxClaims > 0 ? `已领 ${Number(ev.claimedCount || 0)} / ${Number(ev.maxClaims)}` : `已有 ${Number(ev.claimedCount || 0)} 人领取`;
        const expTxt = ev.expiresAtText ? ` · 截止 ${esc(ev.expiresAtText)}` : "";
        const hasTask = Boolean(ev.hasTask);
        const cur = Number(ev.taskCurrent || 0);
        const tgt = Math.max(1, Number(ev.taskTarget || 1));
        const pct = Math.min(100, Math.round((cur / tgt) * 100));
        const taskBadge = hasTask
          ? `<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:${ev.taskDone ? "rgba(22,163,74,0.14)" : "rgba(217,119,6,0.14)"};color:${ev.taskDone ? "#15803D" : "#B45309"};">${ev.taskDone ? "任务已达成" : `任务 ${cur}/${tgt}`}</span>`
          : `<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(216,67,38,0.12);color:#C63A1F;">限时直领</span>`;
        const progHtml = hasTask
          ? `<div style="margin-top:6px;display:flex;align-items:center;gap:8px;max-width:340px;">
               <div style="flex:1;height:6px;border-radius:999px;background:rgba(128,128,128,0.18);overflow:hidden;">
                 <div style="width:${pct}%;height:100%;border-radius:999px;background:${ev.taskDone ? "#16A34A" : "linear-gradient(90deg,#F59E0B,#D84326)"};"></div>
               </div>
               <span style="font-size:11px;font-weight:700;color:rgb(var(--mdui-color-on-surface-variant));">${cur}/${tgt}</span>
             </div>`
          : "";
        let btnHtml = "";
        if (ev.claimed) {
          btnHtml = `<mdui-button variant="tonal" size="small" disabled>已领取</mdui-button>`;
        } else if (ev.requiresCode) {
          btnHtml = `<span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">需上方输入口令</span>`;
        } else if (hasTask && !ev.taskDone) {
          btnHtml = `<mdui-button class="cr-ev-claim-btn" data-evid="${esc(eid)}" variant="outlined" size="small">去完成 (${cur}/${tgt})</mdui-button>`;
        } else {
          btnHtml = `<mdui-button class="cr-ev-claim-btn" data-evid="${esc(eid)}" variant="filled" size="small">${hasTask ? "领取任务奖励" : "立即领取"}</mdui-button>`;
        }
        return `
          <div class="cr-ev-item">
            <div style="flex:1;min-width:190px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:14.5px;font-weight:700;">${esc(ev.title)}</span>
                <span class="tp-credit-badge">${coinImg(13)} +${Number(ev.reward || 0)} Credit</span>
                ${taskBadge}
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:4px;">${esc(ev.desc || "官方限时福利活动")} · ${capTxt}${expTxt}</div>
              ${progHtml}
            </div>
            <div style="flex-shrink:0;">${btnHtml}</div>
          </div>`;
      }).join("")
      : `<div class="cr-empty-box">当前暂无公开直领活动，您可在上方输入官方福利口令兑换，或每日签到领取随机 15~65 Credit。</div>`;

    return `
      <div class="cr-kpi-row" style="margin-bottom:16px;">
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">累计获取</div>
          <div class="cr-kpi-num">${Number(s.totalEarned || 0)}</div>
          <div class="cr-kpi-sub">签到 + 活动 + 激励</div>
        </div>
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">累计兑换消耗</div>
          <div class="cr-kpi-num">${Number(s.totalSpent || 0)}</div>
          <div class="cr-kpi-sub">兑换付费主题 / RPK</div>
        </div>
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">创作者激励收益</div>
          <div class="cr-kpi-num" style="color:rgb(var(--mdui-color-primary));">${incTotal}</div>
          <div class="cr-kpi-sub">70%~75% 动态分成</div>
        </div>
        <div class="cr-kpi-tile">
          <div class="cr-kpi-lbl">永久已解锁作品</div>
          <div class="cr-kpi-num">${unlockedCnt}</div>
          <div class="cr-kpi-sub">换表重装永不重复扣费</div>
        </div>
      </div>

      <div class="cr-two-col">
        <div class="surface-panel cr-panel">
          <div class="cr-panel-head">
            <div>
              <h3 style="margin:0;font-size:16px;font-weight:800;">官方活动与口令兑换</h3>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">输入官方活动口令或一键领取限时社区 Credit 福利</div>
            </div>
            <span class="tp-credit-badge">${evList.length} 个活动</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <mdui-text-field id="cr-code-inp" variant="outlined" label="输入官方活动口令 / 兑换码" placeholder="不区分大小写，粘贴后点击兑换" style="flex:1;min-width:170px;"></mdui-text-field>
            <mdui-button id="cr-code-btn" variant="filled" style="height:46px;">立即兑换</mdui-button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">${eventsHtml}</div>
        </div>

        <div class="surface-panel cr-panel">
          <div class="cr-panel-head">
            <div>
              <h3 style="margin:0;font-size:16px;font-weight:800;">Credit 生态运行规则</h3>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">绿色、透明、防通胀的创作者正循环</div>
            </div>
            <mdui-button id="cr-jump-creator-tab" variant="tonal" size="small">进入创作者面板 →</mdui-button>
          </div>
          <div class="cr-step-list">
            <div class="cr-step-item">
              <span class="cr-step-num">1</span>
              <div>
                <b>免费获取，零充值门槛</b>
                <div class="cr-step-desc">每日签到随机获得 15 ~ 65 Credit（账号与手表双重防刷），或参与官方口令福利活动。</div>
              </div>
            </div>
            <div class="cr-step-item">
              <span class="cr-step-num">2</span>
              <div>
                <b>二次确认兑换，一次永久拥有</b>
                <div class="cr-step-desc">兑换任意付费主题或 RPK 前强制弹出二次确认防止误购；解锁后永久绑定账号，重装换表不二次扣费。</div>
              </div>
            </div>
            <div class="cr-step-item">
              <span class="cr-step-num">3</span>
              <div>
                <b>70%~75% 创作者激励 + 平台生态统筹</b>
                <div class="cr-step-desc">普通创作者可设 0~50 Credit，认证创作者最高 100 Credit；系统按作品综合优秀度核发 70%~75% 创作者激励，其余 25%~30% 由平台作为生态服务统筹留存。</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="cr-compliance-bar">
        <div style="flex:1;min-width:220px;font-size:12.5px;line-height:1.7;color:rgb(var(--mdui-color-on-surface-variant));">
          <b style="color:rgb(var(--mdui-color-on-surface));">非货币性质合规声明：</b>
          Credit 仅为 Tovi Play 社区内通过每日签到与官方活动免费获取的荣誉积分，不具备任何法定货币、虚拟货币、金融信用或财产属性；严禁充值购买、现金兑付或账号间私下转让。
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;flex-shrink:0;">
          <mdui-button id="cr-open-credit-legal" variant="tonal" size="small">《Credit 积分服务协议》</mdui-button>
          <mdui-button id="cr-open-all-legal" variant="outlined" size="small">全部 6 份法律条款</mdui-button>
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
              <mdui-segmented-button value="all">全部作品</mdui-segmented-button>
              <mdui-segmented-button value="theme">个性主题</mdui-segmented-button>
              <mdui-segmented-button value="rpk">RPK 应用</mdui-segmented-button>
            </mdui-segmented-button-group>
            <mdui-segmented-button-group id="cr-c-range" selects="single" value="${esc(rng)}">
              <mdui-segmented-button value="7d">近 7 天</mdui-segmented-button>
              <mdui-segmented-button value="30d">近 30 天</mdui-segmented-button>
            </mdui-segmented-button-group>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <mdui-button id="cr-c-upload-btn" variant="filled" size="small">上传新作品并定价</mdui-button>
            ${!isCert ? `<mdui-button id="cr-c-apply-btn" variant="outlined" size="small">申请认证 (提额至100)</mdui-button>` : ""}
            <mdui-button id="cr-c-refresh-btn" variant="tonal" size="small">刷新数据</mdui-button>
          </div>
        </div>
      </div>`;

    const tierBannerHtml = `
      <div class="surface-panel cr-panel" style="margin-bottom:14px;padding:14px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:14.5px;font-weight:800;">创作者定价与动态激励权限</span>
              <span class="tp-credit-badge ${isCert ? "unlocked" : ""}">${isCert ? "官方认证创作者" : "普通创作者"}</span>
              <span class="tp-credit-badge">${coinImg(13)} 上限 0 ~ ${maxP} Credit</span>
            </div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:4px;">
              他人每次兑换您的付费作品，系统按作品综合优秀度（评分 / 点赞 / 下载 / 认证）自动发放 <b>70% ~ 75%</b> 激励，其余 <b>25% ~ 30%</b> 为平台生态服务统筹留存。
            </div>
          </div>
          <div style="min-width:200px;flex:0 1 280px;">
            <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:4px;">
              <span style="color:rgb(var(--mdui-color-primary));">作者激励 70%~75%</span>
              <span style="opacity:.7;">平台统筹 25%~30%</span>
            </div>
            <div style="height:8px;border-radius:999px;background:rgba(var(--mdui-color-outline-variant),0.45);overflow:hidden;display:flex;">
              <div style="width:73%;background:linear-gradient(90deg,#FFB300,#D84326);"></div>
            </div>
          </div>
        </div>
      </div>`;

    if (!data) {
      return `${toolbarHtml}${tierBannerHtml}<div class="cr-empty-box">正在加载创作者全频道数据与 Credit 收益统计...</div>`;
    }

    const bd = data.breakdown || {};
    const tot = data.totals || {};
    const per = data.periodTotals || {};
    const cs = data.creditSummary || {};
    const rangeLbl = data.rangeDays === 30 ? "近30天" : "近7天";
    const CAT_LABELS = { dial: "表盘", font: "字体", icon: "图标", wallpaper: "壁纸", headframe: "头像框", combo: "整套", personal_bg: "个人背景", personalbg: "个人背景", diy: "DIY表盘", theme: "主题" };
    const catBadges = Object.entries(bd.themeCategories || {}).map(([k, v]) => `<span class="tag-pill-btn" style="pointer-events:none;">${esc(CAT_LABELS[k] || k)} ${v}</span>`).join("");

    const breakdownHtml = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <span class="tag-pill-btn active" style="pointer-events:none;">全部作品 ${bd.totalWorks || 0}（含付费定价 ${cs.paidWorksCount || 0} 款）</span>
        <span class="tag-pill-btn" style="pointer-events:none;">个性主题 ${bd.themeCount || 0}（下载 ${bd.themeDownloads || 0} · 赞 ${bd.themeLikes || 0}）</span>
        <span class="tag-pill-btn" style="pointer-events:none;">RPK 应用 ${bd.rpkCount || 0}（下载 ${bd.rpkDownloads || 0} · 赞 ${bd.rpkLikes || 0}）</span>
        ${catBadges}
      </div>`;

    const kpiCards = [
      { lbl: "累计创作者激励", val: `${Number(cs.totalCreatorEarned || 0)} Credit`, sub: `付费作品共被兑换 ${Number(cs.totalSales || 0)} 次`, accent: "#D84326" },
      { lbl: "付费定价作品", val: `${Number(cs.paidWorksCount || 0)} 款`, sub: `单品定价上限 ${maxP} Credit`, accent: "#F59E0B" },
      { lbl: "总催更人次", val: tot.urges || 0, sub: `${rangeLbl} +${per.urges || 0}`, accent: "#EA580C" },
      { lbl: "作品总浏览", val: tot.views || 0, sub: `${rangeLbl} +${per.views || 0}`, accent: "#3B82F6" },
      { lbl: "累计下载推送", val: tot.downloads || 0, sub: `${rangeLbl} +${per.downloads || 0}`, accent: "#10B981" },
      { lbl: "累计获赞", val: tot.likes || 0, sub: `${rangeLbl} +${per.likes || 0}`, accent: "#EC4899" },
      { lbl: "累计评论数", val: tot.comments || 0, sub: `${rangeLbl} +${per.comments || 0}`, accent: "#8B5CF6" },
      { lbl: "综合评分", val: tot.ratingCount > 0 ? `${Number(tot.ratingAvg || 0).toFixed(1)} 分` : "暂无", sub: `共 ${tot.ratingCount || 0} 人评分`, accent: "#0EA5E9" },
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
            <div style="font-size:15.5px;font-weight:800;">动态流量与互动趋势</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
              ${rangeLbl}累计：浏览 ${per.views || 0} · 下载 ${per.downloads || 0} · 点赞 ${per.likes || 0} · 评论 ${per.comments || 0} · 催更 ${per.urges || 0}
            </div>
          </div>
          <div id="cr-c-metric-pills" style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[
              ["all", "综合趋势"], ["views", "浏览"], ["downloads", "下载"],
              ["likes", "点赞"], ["comments", "评论"], ["urges", "催更"]
            ].map(([k, l]) => `<button type="button" class="tag-pill-btn${mCur === k ? " active" : ""}" data-cm="${k}">${l}</button>`).join("")}
          </div>
        </div>
        <div>${buildCreatorChartSvg(data)}</div>
      </div>`;

    const works = Array.isArray(data.works) ? data.works.slice() : [];
    if (sortBy === "urge") works.sort((a, b) => (b.urges || 0) - (a.urges || 0));
    else if (sortBy === "credit") works.sort((a, b) => ((b.creditEarned || 0) - (a.creditEarned || 0)) || ((b.creditPrice || 0) - (a.creditPrice || 0)));
    else if (sortBy === "downloads") works.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    else works.sort((a, b) => ((b.hotScore || 0) - (a.hotScore || 0)) || ((b.downloads || 0) - (a.downloads || 0)));

    const worksRowsHtml = works.length
      ? works.map((w) => {
        const wp = Number(w.creditPrice || 0);
        const wSales = Number(w.creditSales || 0);
        const wEarned = Number(w.creditEarned || 0);
        const wRatio = Number(w.incentiveRatioPct || 70);
        const isRpk = w.store === "rpk" || String(w.id || "").startsWith("rpk_");
        const wBeta = w.betaInfo && w.betaInfo.enabled ? w.betaInfo : null;
        const wCompatHtml = w.compatPassRatePct != null
          ? `<span>实机兼容 <b style="color:${w.compatPassRatePct >= 80 ? "#15803D" : (w.compatPassRatePct >= 60 ? "#D97706" : "#DC2626")};">${w.compatPassRatePct}%</b> (${w.compatOk || 0}✓/${w.compatFail || 0}✕)</span>`
          : "";
        const wDlConvHtml = w.dlConvPct != null ? `<span>下载转化 <b>${w.dlConvPct}%</b></span>` : "";
        const wOpenFbHtml = Number(w.openFeedbackCount || 0) > 0
          ? `<span style="color:#DC2626;font-weight:700;">待处理反馈 ${Number(w.openFeedbackCount)}</span>`
          : "";
        return `
          <div class="cr-work-row" data-wid="${esc(w.id)}">
            <img class="cr-unlocked-thumb" src="${esc(w.thumbUrl || "/assets/logo_128.png")}" alt="" loading="lazy" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:14.5px;font-weight:700;">${esc(w.name)}</span>
                <span class="creator-ch-pill">${isRpk ? "RPK 应用" : "个性主题"}</span>
                ${wBeta ? `<span class="creator-ch-pill" style="background:rgba(124,58,237,0.14);color:#7C3AED;">内测中 · ${esc(wBeta.inviteCode || "")}</span>` : ""}
                <span class="tp-credit-badge ${wp > 0 ? "" : "unlocked"}">${wp > 0 ? `${coinImg(12)} ${wp} Credit` : "免费"}</span>
                <button type="button" class="creator-id-chip cr-copy-id-btn" data-copy-id="${esc(w.id)}" title="复制作品 ID">ID: ${esc(w.id)}</button>
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:5px;display:flex;gap:12px;flex-wrap:wrap;">
                <span>热度 <b>${Number(w.hotScore || 0)}</b></span>
                <span>评分 <b>${w.ratingCount > 0 ? `${Number(w.ratingAvg).toFixed(1)}分(${w.ratingCount})` : "暂无"}</b></span>
                <span>下载 <b>${w.downloads || 0}</b></span>
                <span>浏览 <b>${w.views || 0}</b></span>
                ${wDlConvHtml}
                ${wCompatHtml}
                ${wOpenFbHtml}
                <span>分成率 <b style="color:rgb(var(--mdui-color-primary));">${wRatio}%</b></span>
                ${wSales > 0 ? `<span>兑换 <b style="color:#15803D;">${wSales} 次 (+${wEarned} Credit)</b></span>` : ""}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-shrink:0;">
              <span class="cw-badge urge">催更 ${w.urges || 0}</span>
              <span class="cw-badge like">赞 ${w.likes || 0}</span>
              <span class="cw-badge cmt">评 ${w.comments || 0}</span>
              ${wBeta ? `<mdui-button class="cr-beta-grad-btn" data-wid="${esc(w.id)}" variant="filled" size="small">一键转正</mdui-button>` : ""}
              <mdui-button class="cr-work-price-btn" data-wid="${esc(w.id)}" data-isrpk="${isRpk ? "1" : "0"}" data-curp="${wp}" variant="outlined" size="small">改价</mdui-button>
            </div>
          </div>`;
      }).join("")
      : `<div class="cr-empty-box">您还没有发布过作品，点击上方「上传新作品并定价」发布第一款作品吧！</div>`;

    const worksPanelHtml = `
      <div class="surface-panel cr-panel">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <div style="font-size:15.5px;font-weight:800;">我的作品表现与 Credit 收益明细（${works.length} 款）</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">点击任意作品直达详情页，或直接点击右侧「改价」动态调整 Credit 定价</div>
          </div>
          <mdui-segmented-button-group id="cr-c-sort" selects="single" value="${esc(sortBy)}">
            <mdui-segmented-button value="hot">按热度</mdui-segmented-button>
            <mdui-segmented-button value="credit">按收益</mdui-segmented-button>
            <mdui-segmented-button value="urge">按催更</mdui-segmented-button>
            <mdui-segmented-button value="downloads">按下载</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">${worksRowsHtml}</div>
      </div>`;

    // Real Model Compatibility & Conversion Funnel Panel (Feature 3 — zero fabricated numbers!)
    const funnel = data.conversionFunnel || {};
    const cTot = data.compatTotals || {};
    const mMatrix = Array.isArray(data.modelCompatMatrix) ? data.modelCompatMatrix : [];
    const alerts = Array.isArray(data.alertModels) ? data.alertModels : [];
    const alertBannerHtml = alerts.length
      ? `<div style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,0.08);border-left:3px solid #DC2626;font-size:12.5px;line-height:1.55;margin-bottom:10px;">
           <b style="color:#B91C1C;">机型异常预警：</b>
           ${alerts.map((a) => `<span><b>${esc(a.model)}</b>（${a.failCount > 0 ? `不可运行 ${a.failCount} 次` : ""}${a.failCount > 0 && a.feedbackBugCount > 0 ? " / " : ""}${a.feedbackBugCount > 0 ? `Bug反馈 ${a.feedbackBugCount} 条` : ""}${a.topFailWork ? ` · 涉及《${esc(a.topFailWork)}》` : ""}）</span>`).join("；")}
         </div>`
      : "";
    const modelTableHtml = mMatrix.length
      ? `<div style="overflow-x:auto;">
           <table style="width:100%;border-collapse:collapse;font-size:12.5px;min-width:460px;">
             <thead>
               <tr style="text-align:left;border-bottom:1px solid rgba(128,128,128,0.2);color:rgb(var(--mdui-color-on-surface-variant));">
                 <th style="padding:8px 6px;">手表机型</th>
                 <th style="padding:8px 6px;">可运行</th>
                 <th style="padding:8px 6px;">不可运行</th>
                 <th style="padding:8px 6px;">兼容通过率</th>
                 <th style="padding:8px 6px;">Bug/适配反馈</th>
                 <th style="padding:8px 6px;">健康度</th>
               </tr>
             </thead>
             <tbody>
               ${mMatrix.map((m) => {
                 const pTxt = m.passRatePct != null ? `${m.passRatePct}%` : "暂无实测";
                 const stColor = m.riskLevel === "high" ? "#DC2626" : (m.riskLevel === "warn" ? "#D97706" : "#15803D");
                 const stLbl = m.riskLevel === "high" ? "需优先修复" : (m.riskLevel === "warn" ? "建议关注" : "运行良好");
                 return `
                   <tr style="border-bottom:1px solid rgba(128,128,128,0.12);">
                     <td style="padding:8px 6px;font-weight:700;">${esc(m.model)}</td>
                     <td style="padding:8px 6px;color:#15803D;font-weight:600;">${m.okCount}</td>
                     <td style="padding:8px 6px;color:${m.failCount > 0 ? "#DC2626" : "inherit"};font-weight:${m.failCount > 0 ? "700" : "400"};">${m.failCount}</td>
                     <td style="padding:8px 6px;font-weight:700;">${pTxt}</td>
                     <td style="padding:8px 6px;">${m.feedbackBugCount} 条</td>
                     <td style="padding:8px 6px;"><span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${stColor}1a;color:${stColor};">${stLbl}</span></td>
                   </tr>`;
               }).join("")}
             </tbody>
           </table>
         </div>`
      : `<div style="padding:14px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));text-align:center;">暂无表友提交的机型实测或 Bug 反馈，收到真实测试记录后将自动按手表机型聚合展示。</div>`;

    const compatFunnelPanelHtml = `
      <div class="surface-panel cr-panel" style="margin-bottom:14px;">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <div style="font-size:15.5px;font-weight:800;">真实机型兼容矩阵与转化漏斗</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
              实机总通过率：<b>${cTot.passRatePct != null ? `${cTot.passRatePct}% (${cTot.okCount || 0}✓/${cTot.failCount || 0}✕)` : "暂无实测"}</b> · 待处理创作者反馈：<b>${Number(cTot.openFeedbackTotal || 0)} 条</b>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:12px;">
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">浏览 → 下载转化率</div>
            <div style="font-size:20px;font-weight:800;color:#10B981;margin-top:2px;">${Number(funnel.dlRatePct || 0)}%</div>
            <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${funnel.downloads || 0} / ${funnel.views || 0} 次</div>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">下载 → 点赞好评率</div>
            <div style="font-size:20px;font-weight:800;color:#EC4899;margin-top:2px;">${Number(funnel.likeRatePct || 0)}%</div>
            <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${funnel.likes || 0} / ${funnel.downloads || 0} 次</div>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">付费作品兑换转化</div>
            <div style="font-size:20px;font-weight:800;color:#D84326;margin-top:2px;">${Number(funnel.paidConvPct || 0)}%</div>
            <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">解锁 ${funnel.paidUnlocks || 0} / 浏览 ${funnel.paidViews || 0}</div>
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

    const gridHtml = shown.length
      ? `<div class="cr-unlocked-grid">
          ${shown.map((w) => `
            <div class="cr-unlocked-card" data-open-item="${esc(w.targetId)}">
              <img class="cr-unlocked-thumb" src="${esc(w.previewUrl || "/assets/logo_128.png")}" alt="" loading="lazy" />
              <div style="min-width:0;flex:1;">
                <div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(w.title || w.targetId)}</div>
                <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">${esc(w.categoryLabel || "作品")} · ${esc(w.author || "社区创作者")}</div>
                <div style="display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap;">
                  <span class="tp-credit-badge unlocked">永久已解锁</span>
                  <span style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">${coinImg(12)} ${Number(w.price || 0)} · ${fmtTs(w.purchasedAt).slice(0, 10)}</span>
                </div>
              </div>
            </div>`).join("")}
        </div>`
      : `<div class="cr-empty-box">当前分类下暂无已兑换的付费作品。在大厅兑换付费主题或 RPK 后将永久收录于此，随时免费重下或推送至名下手表。</div>`;

    return `
      <div class="surface-panel cr-panel">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:800;">我已永久解锁的作品墙（共 ${allList.length} 件）</h3>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">作品与当前账号永久绑定，支持点击直达详情页随时重新下载或推送到新绑定手表</div>
          </div>
          <mdui-segmented-button-group id="cr-unlocked-filter" selects="single" value="${esc(flt)}">
            <mdui-segmented-button value="all">全部 (${allList.length})</mdui-segmented-button>
            <mdui-segmented-button value="theme">个性主题</mdui-segmented-button>
            <mdui-segmented-button value="rpk">RPK 应用</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
        ${gridHtml}
      </div>`;
  }

  function buildLedgerSectionHtml() {
    const filteredLedger = (cState.ledger || []).filter((e) => ledgerMatchesFilter(e, cState.ledgerFilter));
    const ledgerHtml = filteredLedger.length
      ? filteredLedger.map((e) => {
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
              <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">余额 ${Number(e.balanceAfter || 0)}</div>
            </div>
          </div>`;
      }).join("")
      : `<div class="cr-empty-box">当前筛选分类下暂无 Credit 流水记录</div>`;

    return `
      <div class="surface-panel cr-panel">
        <div class="cr-panel-head" style="flex-wrap:wrap;">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:800;">Credit 积分明细账单</h3>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">全站不可篡改账本实时同步，清晰追踪每一笔签到、活动、兑换与创作者激励</div>
          </div>
          <mdui-segmented-button-group id="cr-ledger-filter" selects="single" value="${esc(cState.ledgerFilter)}">
            <mdui-segmented-button value="all">全部</mdui-segmented-button>
            <mdui-segmented-button value="checkin">签到</mdui-segmented-button>
            <mdui-segmented-button value="event">活动</mdui-segmented-button>
            <mdui-segmented-button value="exchange">兑换</mdui-segmented-button>
            <mdui-segmented-button value="creator">激励</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:540px;overflow-y:auto;">${ledgerHtml}</div>
      </div>`;
  }

  // ==================== Master Sectioned Hub Renderer ====================
  function drawCreditDashboardHtml() {
    const host = $("credits-dashboard-host");
    if (!host) return;
    const s = cState.summary || {
      balance: 0, totalEarned: 0, totalSpent: 0, totalCreatorIncentive: 0,
      checkedInToday: false, isCertified: false, maxPrice: 50, unlockedCount: 0,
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
            <div style="font-size:12px;font-weight:700;letter-spacing:0.4px;color:rgb(var(--mdui-color-on-primary-container));opacity:.8;">TOVI PLAY · 积分与创作者中心</div>
            <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span class="cr-hero-bal">${Number(s.balance || 0)}</span>
              <span style="font-size:16px;font-weight:800;color:rgb(var(--mdui-color-primary));">Credit</span>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <mdui-button id="cr-hero-checkin-btn" variant="filled" style="height:42px;" ${s.checkedInToday ? "disabled" : ""}>
            ${s.checkedInToday ? "今日已签到" : "每日签到 (15~65 Credit)"}
          </mdui-button>
          <mdui-button id="cr-hero-refresh-btn" variant="tonal" style="height:42px;">刷新</mdui-button>
        </div>
      </div>

      <!-- 4-Section MD3 Navigation Tabs -->
      <div class="cr-sec-tabs-wrap">
        <mdui-segmented-button-group id="cr-section-seg" selects="single" value="${esc(sec)}" full-width>
          <mdui-segmented-button value="overview">资产与活动</mdui-segmented-button>
          <mdui-segmented-button value="creator">创作者面板</mdui-segmented-button>
          <mdui-segmented-button value="unlocked">已解锁作品 (${unlockedCnt})</mdui-segmented-button>
          <mdui-segmented-button value="ledger">积分账单</mdui-segmented-button>
        </mdui-segmented-button-group>
      </div>

      <!-- Active Section Body -->
      <div id="cr-active-section-body">${secBody}</div>`;

    // Bind top strip & section switcher
    const secSeg = $("cr-section-seg");
    if (secSeg) {
      secSeg.addEventListener("change", async () => {
        const nextSec = secSeg.value || "overview";
        if (nextSec === cState.activeSection) return;
        cState.activeSection = nextSec;
        drawCreditDashboardHtml();
        if (nextSec === "creator" && !cState.creator.data) {
          await fetchCreatorAnalytics();
          drawCreditDashboardHtml();
        } else if (nextSec === "ledger" && !cState.ledger.length) {
          const r = await apiJson("/api/v1/credits/ledger?limit=80");
          if (r.data && r.data.ok && Array.isArray(r.data.entries)) cState.ledger = r.data.entries;
          drawCreditDashboardHtml();
        }
      });
    }

    const chkBtn = $("cr-hero-checkin-btn");
    if (chkBtn && !s.checkedInToday) {
      chkBtn.addEventListener("click", async () => {
        chkBtn.loading = true;
        try {
          const r = await apiJson("/api/v1/credits/checkin", { method: "POST" });
          if (r.data && r.data.ok) {
            snack(r.data.message || `签到成功！获得 +${r.data.reward} Credit`);
            await renderCreditDashboard();
          } else {
            snack((r.data && r.data.error) || "签到失败");
          }
        } finally {
          chkBtn.loading = false;
        }
      });
    }
    if ($("cr-hero-refresh-btn")) {
      $("cr-hero-refresh-btn").addEventListener("click", async () => {
        await renderCreditDashboard();
        snack("数据已刷新");
      });
    }

    // Overview section bindings
    if ($("cr-jump-creator-tab")) {
      $("cr-jump-creator-tab").onclick = async () => {
        cState.activeSection = "creator";
        drawCreditDashboardHtml();
        await fetchCreatorAnalytics();
        drawCreditDashboardHtml();
      };
    }
    if ($("cr-code-btn")) {
      $("cr-code-btn").addEventListener("click", async () => {
        const code = ($("cr-code-inp") && $("cr-code-inp").value || "").trim();
        if (!code) { snack("请输入活动口令或兑换码"); return; }
        const btn = $("cr-code-btn");
        btn.loading = true;
        try {
          const r = await apiJson("/api/v1/credits/events/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code }),
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || `领取成功 +${r.data.reward} Credit`);
            await renderCreditDashboard();
          } else {
            snack((r.data && r.data.error) || "兑换失败");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
    host.querySelectorAll(".cr-ev-claim-btn").forEach((b) => {
      b.addEventListener("click", async () => {
        b.loading = true;
        try {
          const r = await apiJson("/api/v1/credits/events/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ eventId: b.dataset.evid }),
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || `领取成功 +${r.data.reward} Credit`);
            await renderCreditDashboard();
          } else {
            snack((r.data && r.data.error) || "领取失败");
          }
        } finally {
          b.loading = false;
        }
      });
    });
    if ($("cr-open-credit-legal")) $("cr-open-credit-legal").onclick = () => openLegalCenter("credits");
    if ($("cr-open-all-legal")) $("cr-open-all-legal").onclick = () => openLegalCenter("terms");

    // Creator section bindings
    if ($("cr-c-channel")) {
      $("cr-c-channel").addEventListener("change", async () => {
        cState.creator.channel = $("cr-c-channel").value || "all";
        await fetchCreatorAnalytics();
        drawCreditDashboardHtml();
      });
    }
    if ($("cr-c-range")) {
      $("cr-c-range").addEventListener("change", async () => {
        cState.creator.range = $("cr-c-range").value === "30d" ? "30d" : "7d";
        await fetchCreatorAnalytics();
        drawCreditDashboardHtml();
      });
    }
    if ($("cr-c-sort")) {
      $("cr-c-sort").addEventListener("change", () => {
        cState.creator.sort = $("cr-c-sort").value || "hot";
        drawCreditDashboardHtml();
      });
    }
    if ($("cr-c-refresh-btn")) {
      $("cr-c-refresh-btn").onclick = async () => {
        await fetchCreatorAnalytics();
        drawCreditDashboardHtml();
        snack("创作者数据已刷新");
      };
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
          navigator.clipboard.writeText(id).then(() => snack(`已复制作品 ID：${id}`)).catch(() => snack(`作品 ID：${id}`));
        } else {
          snack(`作品 ID：${id}`);
        }
      });
    });
    host.querySelectorAll(".cr-beta-grad-btn").forEach((b) => {
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const wid = b.dataset.wid;
        const ok = await window.ToviUiModal.confirm({
          title: "一键转正公开发布",
          message: "转正后作品将从灰度内测转为公开上架，所有评论、反馈与版本记录完整保留，确认发布？",
          confirmText: "立即转正",
        });
        if (!ok) return;
        const r = await apiJson(`/api/v1/beta/${encodeURIComponent(wid)}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ graduate: true }),
        });
        if (r.data && r.data.ok) {
          snack(r.data.message || "已一键转正公开发布！");
          await fetchCreatorAnalytics();
          drawCreditDashboardHtml();
        } else {
          snack((r.data && r.data.error) || "转正失败");
        }
      });
    });
    host.querySelectorAll(".cr-work-price-btn").forEach((b) => {
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const wid = b.dataset.wid;
        const isRpk = b.dataset.isrpk === "1";
        const curP = Number(b.dataset.curp || 0);
        const maxP = Number((cState.summary && (cState.summary.maxPrice || cState.summary.maxCreatorPrice)) || 50);
        const inp = await window.ToviUiModal.prompt({
          title: "修改作品 Credit 定价",
          message: `修改该作品的兑换所需 Credit（0 为免费，允许范围 0 ~ ${maxP}）：`,
          label: `Credit 定价（0 ~ ${maxP}）`,
          value: String(curP),
          type: "number",
          min: 0,
          max: maxP,
          confirmText: "保存定价",
        });
        if (inp === null) return;
        const np = parseInt(String(inp).trim(), 10);
        if (isNaN(np) || np < 0 || np > maxP) {
          snack(`请输入 0 ~ ${maxP} 之间的整数`);
          return;
        }
        const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(wid)}/price` : `/api/v1/items/${encodeURIComponent(wid)}/price`;
        const r = await apiJson(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ creditPrice: np }),
        });
        if (r.data && r.data.ok) {
          snack(r.data.message || "定价已更新");
          await fetchCreatorAnalytics();
          drawCreditDashboardHtml();
        } else {
          snack((r.data && r.data.error) || "改价失败");
        }
      });
    });
    host.querySelectorAll(".cr-work-row").forEach((row) => {
      row.addEventListener("click", () => {
        const wid = row.dataset.wid;
        if (wid && bridge().openItemDetail) bridge().openItemDetail(wid);
      });
    });

    // Unlocked section bindings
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

    // Ledger section bindings
    if ($("cr-ledger-filter")) {
      $("cr-ledger-filter").addEventListener("change", () => {
        cState.ledgerFilter = $("cr-ledger-filter").value || "all";
        drawCreditDashboardHtml();
      });
    }
  }

  async function renderCreditDashboard(section) {
    if (section && ["overview", "creator", "unlocked", "ledger"].includes(section)) {
      cState.activeSection = section;
    }
    const host = $("credits-dashboard-host");
    if (!host) return;
    if (!bridge().getActiveToken || !bridge().getActiveToken()) {
      host.innerHTML = `<div class="cr-empty-box">请先登录并绑定手表后再访问 Credit 积分中心</div>`;
      return;
    }
    if (!cState.summary) {
      host.innerHTML = `<div class="cr-empty-box">正在加载积分与创作者中心...</div>`;
    }
    const tasks = [refreshBalance()];
    if (cState.activeSection === "creator") {
      tasks.push(fetchCreatorAnalytics());
    } else if (cState.activeSection === "ledger") {
      tasks.push(apiJson("/api/v1/credits/ledger?limit=80").then((r) => {
        if (r.data && r.data.ok && Array.isArray(r.data.entries)) cState.ledger = r.data.entries;
      }).catch(() => {}));
    }
    await Promise.all(tasks);
    drawCreditDashboardHtml();
  }

  async function openCreditHub(section) {
    if (!bridge().getActiveToken || !bridge().getActiveToken()) {
      snack("请先登录并绑定手表后再查看 Credit 积分中心");
      return;
    }
    if (section && ["overview", "creator", "unlocked", "ledger"].includes(section)) {
      cState.activeSection = section;
    }
    if (bridge().switchView) {
      bridge().switchView("credits");
    } else {
      await renderCreditDashboard(cState.activeSection);
    }
  }

  // ==================== Mandatory Secondary Confirmation Modal ====================
  async function confirmAndPurchase(item, onUnlocked) {
    if (!item) return;
    const tok = bridge().getActiveToken ? bridge().getActiveToken() : "";
    if (!tok) {
      snack("请先登录并绑定手表后再兑换该作品");
      return;
    }
    const price = Math.max(0, Number(item.creditPrice || 0));
    if (price <= 0 || item.unlocked || item.isOwner) {
      if (onUnlocked) onUnlocked(item);
      return;
    }
    const sum = (await refreshBalance()) || { balance: 0 };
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
            <div style="font-size:12px;opacity:.7;">拟兑换${isRpk ? " RPK 快应用" : "个性主题作品"}</div>
            <div style="font-size:16px;font-weight:700;margin-top:2px;">${esc(item.name || item.id)}</div>
            <div style="font-size:12px;opacity:.75;margin-top:2px;">创作者：${esc(item.author || "社区创作者")}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;">
          <div style="padding:10px 12px;border-radius:12px;background:rgba(var(--mdui-color-primary),0.1);">
            <div style="font-size:11.5px;opacity:.75;">本次需消耗</div>
            <div style="font-size:20px;font-weight:800;color:rgb(var(--mdui-color-primary));">${coinImg(18)} ${price} Credit</div>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:11.5px;opacity:.75;">当前余额 / 兑换后</div>
            <div style="font-size:15px;font-weight:700;margin-top:4px;color:${enough ? "inherit" : "#DC2626"};">
              ${bal} → ${enough ? afterBal : "余额不足"} Credit
            </div>
          </div>
        </div>
        ${enough
          ? `<div style="font-size:12px;line-height:1.65;color:rgb(var(--mdui-color-on-surface-variant));">
               • 请仔细核对作品信息后确认兑换，防止误买；<br/>
               • 兑换成功后将<b>永久绑定至当前账号</b>，重装、换表或作者更新版本均不再重复扣减；<br/>
               • 创作者将获得本次兑换的 70%~75% 社区激励，其余 25%~30% 由平台作为生态服务统筹留存。
             </div>`
          : `<div style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,0.1);color:#B91C1C;font-size:12.5px;line-height:1.6;">
               当前 Credit 余额不足（还差 <b>${price - bal} Credit</b>）。Credit 不可充值，您可前往「积分中心」通过每日签到（随机 15~65 Credit）或官方活动免费领取。
             </div>`}
      </div>`;

    okBtn.classList.toggle("hidden", !enough);
    okBtn.textContent = `确认消耗 ${price} Credit 兑换`;
    if (goHubBtn) goHubBtn.classList.toggle("hidden", enough);
    cState.pendingConfirm = { item, isRpk, price, onUnlocked };
    dlg.open = true;
  }

  // ==================== Unified Legal Documents Center ====================
  async function ensureLegalData() {
    if (cState.legalData) return cState.legalData;
    const { data } = await apiJson("/api/v1/legal/all");
    if (data && data.ok && Array.isArray(data.documents)) {
      cState.legalData = data;
      return data;
    }
    return null;
  }

  function buildLegalHtml(data, activeId) {
    const docs = (data && data.documents) || [];
    const cur = docs.find((d) => d.id === activeId) || docs[0];
    if (!cur) return `<div style="padding:20px;text-align:center;">暂无可展示的法律条款</div>`;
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
          <div style="font-size:12px;opacity:.72;padding:0 4px;">协议版本 v${esc(data.version || "5.2.0")} · 更新于 ${esc(data.updatedAt || "2026-12-25")}（共 ${docs.length} 份）</div>
          ${navHtml}
        </div>
        <div class="surface-panel" style="padding:20px 22px;max-height:70vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;border-bottom:1px solid rgba(var(--mdui-color-outline-variant),0.5);padding-bottom:12px;margin-bottom:16px;">
            <div>
              <h3 style="margin:0;font-size:18px;font-weight:800;">${esc(cur.title)}</h3>
              <div style="font-size:12px;opacity:.72;margin-top:4px;">版本：v${esc(data.version || "5.2.0")} · 生效与修订日期：${esc(data.updatedAt || "2026-12-25")} · 适用法律：中华人民共和国现行法律</div>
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

  async function renderLegalView() {
    const host = $("legal-center-host");
    if (!host) return;
    host.innerHTML = `<div style="padding:24px;text-align:center;opacity:.7;">正在加载 Tovi Play 官方全部法律条款...</div>`;
    const data = await ensureLegalData();
    if (!data) {
      host.innerHTML = `<div style="padding:24px;text-align:center;color:#DC2626;">法律条款加载失败，请稍后刷新重试</div>`;
      return;
    }
    host.innerHTML = buildLegalHtml(data, cState.activeLegalId);
    bindLegalTabs(host, false);
  }

  async function renderLegalModalBody() {
    const host = $("dlg-legal-hub-body");
    if (!host) return;
    host.innerHTML = `<div style="padding:20px;text-align:center;opacity:.7;">正在加载官方全部法律条款...</div>`;
    const data = await ensureLegalData();
    if (!data) {
      host.innerHTML = `<div style="padding:20px;text-align:center;color:#DC2626;">加载失败</div>`;
      return;
    }
    host.innerHTML = buildLegalHtml(data, cState.activeLegalId);
    bindLegalTabs(host, true);
  }

  async function openLegalCenter(docId, forceModal) {
    if (docId) cState.activeLegalId = docId;
    const isLoggedIn = !!(bridge().isAuthenticated && bridge().isAuthenticated());
    if (isLoggedIn && !forceModal && bridge().switchView) {
      bridge().switchView("legal");
      await renderLegalView();
      return;
    }
    const dlg = $("dlg-legal-hub");
    if (dlg) {
      dlg.open = true;
      await renderLegalModalBody();
    }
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
      $("dlg-credit-confirm-ok").addEventListener("click", async () => {
        const ctx = cState.pendingConfirm;
        if (!ctx || !ctx.item) return;
        const okBtn = $("dlg-credit-confirm-ok");
        okBtn.loading = true;
        okBtn.disabled = true;
        try {
          const r = await apiJson("/api/v1/credits/purchase", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: ctx.isRpk ? "rpk" : "theme",
              targetId: ctx.item.id,
              confirmed: true,
            }),
          });
          if (r.data && r.data.ok) {
            if ($("dlg-credit-confirm")) $("dlg-credit-confirm").open = false;
            snack(r.data.message || `兑换成功！剩余 ${r.data.balance} Credit`);
            await refreshBalance();
            if (ctx.onUnlocked) ctx.onUnlocked(r.data.item || ctx.item, r.data);
          } else {
            snack((r.data && r.data.error) || "兑换失败");
          }
        } finally {
          okBtn.loading = false;
          okBtn.disabled = false;
        }
      });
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
    }, 90000);
  }

  window.ToviCreditLegal = {
    refreshBalance,
    openCreditHub,
    renderCreditDashboard,
    confirmAndPurchase,
    openLegalCenter,
    renderLegalView,
    getSummary: () => cState.summary,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
