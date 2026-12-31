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
  const $ = (id) => document.getElementById(id);
  const SS_NOVA_DISMISSED = "tovi_nova_ad_dismissed_v5";
  const LS_READ_PREFS = "tovi_web_read_prefs_v5";
  const LS_NOTIF_PREFS = "tovi_web_notif_prefs_v5";
  const LS_EASTER_BADGE = "tovi_v5_explorer_badge";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function snack(msg) {
    try {
      if (window.mdui && typeof mdui.snackbar === "function") {
        mdui.snackbar({ message: String(msg || ""), placement: "bottom" });
        return;
      }
    } catch (_) {
    }
  }
  function getAuthHeaders() {
    const h = {};
    try {
      const watches = JSON.parse(localStorage.getItem("tovi_bound_watches_v3") || "[]");
      const activeTok = localStorage.getItem("tovi_active_watch_v3") || (Array.isArray(watches) && watches[0] ? watches[0].token : "");
      if (activeTok) h["X-Watch-Token"] = activeTok;
      const aw = Array.isArray(watches) ? watches.find((w) => w && w.token === activeTok) : null;
      if (aw && aw.sessionToken) h["X-Web-Session"] = aw.sessionToken;
    } catch (_) {
    }
    return h;
  }
  function mountToviIcons(el) {
    try {
      if (window.ToviIcons && typeof window.ToviIcons.mount === "function") {
        window.ToviIcons.mount(el);
      } else if (window.mountIcons) {
        window.mountIcons(el);
      }
    } catch (_) {
    }
  }
  const creatorState = { range: "7d", channel: "all", metric: "all", data: null, loading: false };
  function ensureCreatorViewDom() {
    const rail = $("nav-rail");
    const oldItem = rail && rail.querySelector("mdui-navigation-rail-item[value='creator']");
    if (oldItem) oldItem.remove();
  }
  function renderCreatorChart(data) {
    const box = $("creator-chart-box");
    if (!box) return;
    const series = Array.isArray(data.dailySeries) ? data.dailySeries : [];
    if (!series.length) {
      box.innerHTML = `<div style="padding:28px;text-align:center;opacity:.65;">\u6682\u65E0\u5468\u671F\u8D8B\u52BF\u6570\u636E</div>`;
      return;
    }
    const W = 720, H = 220, PL = 38, PR = 18, PT = 18, PB = 30;
    const cw = W - PL - PR, ch = H - PT - PB;
    const metricDefs = [
      { key: "views", name: "\u6D4F\u89C8", color: "#3B82F6" },
      { key: "downloads", name: "\u4E0B\u8F7D", color: "#10B981" },
      { key: "likes", name: "\u70B9\u8D5E", color: "#EC4899" },
      { key: "comments", name: "\u8BC4\u8BBA", color: "#8B5CF6" },
      { key: "urges", name: "\u50AC\u66F4", color: "#F59E0B" }
    ];
    const activeDefs = creatorState.metric === "all" ? metricDefs : metricDefs.filter((m) => m.key === creatorState.metric);
    let maxVal = 4;
    series.forEach((pt) => {
      activeDefs.forEach((m) => {
        maxVal = Math.max(maxVal, Number(pt[m.key] || 0));
      });
    });
    maxVal = Math.ceil(maxVal * 1.15);
    const xAt = (i) => PL + (series.length === 1 ? cw / 2 : i * cw / (series.length - 1));
    const yAt = (v) => PT + ch - Math.max(0, Number(v || 0)) / maxVal * ch;
    let gridSvg = "";
    for (let g = 0; g <= 4; g++) {
      const val = Math.round(maxVal * g / 4);
      const y = yAt(val);
      gridSvg += `<line x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="3 3"/>`;
      gridSvg += `<text x="${PL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="currentColor" fill-opacity="0.55">${val}</text>`;
    }
    const labelStep = series.length > 12 ? Math.ceil(series.length / 7) : 1;
    let xLabelsSvg = "";
    series.forEach((pt, i) => {
      if (i % labelStep === 0 || i === series.length - 1) {
        xLabelsSvg += `<text x="${xAt(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.6">${esc(pt.label)}</text>`;
      }
    });
    let pathsSvg = "";
    activeDefs.forEach((m) => {
      const pts = series.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt[m.key] || 0).toFixed(1)}`);
      if (activeDefs.length === 1) {
        const area = `M ${xAt(0).toFixed(1)},${(PT + ch).toFixed(1)} L ${pts.join(" L ")} L ${xAt(series.length - 1).toFixed(1)},${(PT + ch).toFixed(1)} Z`;
        pathsSvg += `<path d="${area}" fill="${m.color}" fill-opacity="0.14"/>`;
      }
      pathsSvg += `<polyline fill="none" stroke="${m.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(" ")}"/>`;
      series.forEach((pt, i) => {
        const v = Number(pt[m.key] || 0);
        if (series.length <= 10 || v > 0) {
          pathsSvg += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${series.length <= 10 ? 3.5 : 2.5}" fill="${m.color}"><title>${esc(pt.date)} \xB7 ${m.name}: ${v}</title></circle>`;
        }
      });
    });
    const colW = series.length <= 1 ? cw : cw / (series.length - 1);
    const hitsSvg = series.map((pt, i) => {
      const cx = xAt(i);
      const x0 = Math.max(0, cx - colW / 2);
      const w0 = Math.min(W - x0, colW);
      return `<rect class="v5-chart-hit" data-idx="${i}" x="${x0.toFixed(1)}" y="0" width="${w0.toFixed(1)}" height="${H}" fill="transparent" style="cursor:crosshair;" />`;
    }).join("");
    const legend = activeDefs.map((m) => `<span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;"><i style="width:10px;height:10px;border-radius:50%;background:${m.color};display:inline-block;"></i>${m.name}</span>`).join("");
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
        <div style="display:flex;gap:14px;flex-wrap:wrap;">${legend}</div>
        <span style="font-size:11px;opacity:.65;">\u60AC\u505C\u6216\u70B9\u51FB\u65E5\u671F\u67E5\u770B\u5177\u4F53\u6570\u503C</span>
      </div>
      <div class="v5-chart-stage" style="position:relative;user-select:none;">
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:240px;display:block;overflow:visible;">
          ${gridSvg}
          <line class="v5-chart-guide" x1="0" y1="${PT}" x2="0" y2="${PT + ch}" stroke="rgb(var(--mdui-color-primary))" stroke-width="1.3" stroke-dasharray="4 3" style="opacity:0;pointer-events:none;" />
          ${xLabelsSvg}${pathsSvg}
          <g class="v5-chart-focus" style="pointer-events:none;"></g>
          ${hitsSvg}
        </svg>
        <div class="cr-chart-tip v5-chart-tip hidden"></div>
      </div>
    `;
    const stage = box.querySelector(".v5-chart-stage");
    const guide = stage && stage.querySelector(".v5-chart-guide");
    const focusG = stage && stage.querySelector(".v5-chart-focus");
    const tip = stage && stage.querySelector(".v5-chart-tip");
    if (stage && guide && focusG && tip) {
      const showAt = (idx) => {
        const pt = series[idx];
        if (!pt) return;
        const cx = xAt(idx);
        guide.setAttribute("x1", cx.toFixed(1));
        guide.setAttribute("x2", cx.toFixed(1));
        guide.style.opacity = "0.75";
        focusG.innerHTML = activeDefs.map((m) => {
          const cy = yAt(Number(pt[m.key] || 0));
          return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="${m.color}" fill-opacity="0.22" /><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="${m.color}" stroke="#FFFFFF" stroke-width="1.8" />`;
        }).join("");
        tip.innerHTML = `<div class="cr-tip-date">${esc(pt.date || pt.label || "")}</div>` + activeDefs.map((m) => {
          const v = Number(pt[m.key] || 0);
          return `<div class="cr-tip-row"><span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:8px;height:8px;border-radius:50%;background:${m.color};display:inline-block;"></i>${m.name}</span><b>${v}</b></div>`;
        }).join("");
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
      const hideV5Tip = () => {
        guide.style.opacity = "0";
        focusG.innerHTML = "";
        tip.classList.add("hidden");
      };
      stage.querySelectorAll(".v5-chart-hit").forEach((r) => {
        const idx = Number(r.dataset.idx || 0);
        r.addEventListener("mouseenter", () => showAt(idx));
        r.addEventListener("mousemove", () => showAt(idx));
        r.addEventListener("click", (e) => {
          e.stopPropagation();
          showAt(idx);
        });
        r.addEventListener("touchstart", () => showAt(idx), { passive: true });
      });
      stage.addEventListener("mouseleave", hideV5Tip);
      if (window.__toviV5ChartDocClick) {
        document.removeEventListener("click", window.__toviV5ChartDocClick);
      }
      window.__toviV5ChartDocClick = (ev) => {
        if (!stage.isConnected) {
          document.removeEventListener("click", window.__toviV5ChartDocClick);
          return;
        }
        if (!stage.contains(ev.target)) hideV5Tip();
      };
      document.addEventListener("click", window.__toviV5ChartDocClick);
    }
  }
  function loadCreatorDashboard() {
    return __async(this, null, function* () {
      ensureCreatorViewDom();
      if (creatorState.loading) return;
      creatorState.loading = true;
      const kpiEl = $("creator-kpi-grid");
      const listEl = $("creator-works-list");
      if (kpiEl) kpiEl.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;opacity:.7;">\u6B63\u5728\u7EDF\u8BA1\u4F5C\u54C1\u52A8\u6001\u6570\u636E...</div>`;
      try {
        let data = null;
        const qUrl = `/api/v1/creator/analytics?range=${encodeURIComponent(creatorState.range)}&channel=${encodeURIComponent(creatorState.channel || "all")}`;
        if (window.ToviApiJson) {
          const res = yield window.ToviApiJson(qUrl);
          data = res && res.data;
        } else {
          const resp = yield fetch(qUrl, {
            headers: getAuthHeaders()
          });
          data = yield resp.json();
        }
        if (!data || !data.ok) {
          if (kpiEl) kpiEl.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;">${esc(data && data.error || "\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868\u540E\u67E5\u770B\u521B\u4F5C\u8005\u6570\u636E")}</div>`;
          return;
        }
        creatorState.data = data;
        const bd = data.breakdown || {};
        const bdEl = $("creator-breakdown-bar");
        if (bdEl) {
          const CAT_LABELS = { dial: "\u8868\u76D8", font: "\u5B57\u4F53", icon: "\u56FE\u6807", wallpaper: "\u58C1\u7EB8", headframe: "\u5934\u50CF\u6846", combo: "\u6574\u5957", personalbg: "\u4E2A\u4EBA\u80CC\u666F", theme: "\u4E3B\u9898" };
          const catBadges = Object.entries(bd.themeCategories || {}).map(([k, v]) => `<span class="tag-pill-btn" style="pointer-events:none;">${esc(CAT_LABELS[k] || k)} ${v}</span>`).join("");
          bdEl.innerHTML = `
          <span class="tag-pill-btn active" style="pointer-events:none;">\u5168\u90E8\u4F5C\u54C1 ${bd.totalWorks || 0}</span>
          <span class="tag-pill-btn" style="pointer-events:none;">\u4E2A\u6027\u4E3B\u9898 ${bd.themeCount || 0}\uFF08\u4E0B\u8F7D ${bd.themeDownloads || 0} \xB7 \u8D5E ${bd.themeLikes || 0}\uFF09</span>
          <span class="tag-pill-btn" style="pointer-events:none;">RPK \u5FEB\u5E94\u7528 ${bd.rpkCount || 0}\uFF08\u4E0B\u8F7D ${bd.rpkDownloads || 0} \xB7 \u8D5E ${bd.rpkLikes || 0}\uFF09</span>
          ${catBadges}
        `;
        }
        const tot = data.totals || {};
        const per = data.periodTotals || {};
        const rangeLbl = data.rangeDays === 30 ? "\u8FD130\u5929" : "\u8FD17\u5929";
        if ($("creator-chart-sub")) {
          $("creator-chart-sub").textContent = `${rangeLbl}\u7D2F\u8BA1\uFF1A\u6D4F\u89C8 ${per.views || 0} \xB7 \u4E0B\u8F7D ${per.downloads || 0} \xB7 \u70B9\u8D5E ${per.likes || 0} \xB7 \u8BC4\u8BBA ${per.comments || 0} \xB7 \u50AC\u66F4 ${per.urges || 0}`;
        }
        const cards = [
          { lbl: "\u603B\u50AC\u66F4\u4EBA\u6B21", val: tot.urges || 0, sub: `${rangeLbl} +${per.urges || 0}`, accent: "#F59E0B" },
          { lbl: "\u4F5C\u54C1\u603B\u6D4F\u89C8", val: tot.views || 0, sub: `${rangeLbl} +${per.views || 0}`, accent: "#3B82F6" },
          { lbl: "\u7D2F\u8BA1\u4E0B\u8F7D\u63A8\u9001", val: tot.downloads || 0, sub: `${rangeLbl} +${per.downloads || 0}`, accent: "#10B981" },
          { lbl: "\u7D2F\u8BA1\u83B7\u8D5E", val: tot.likes || 0, sub: `${rangeLbl} +${per.likes || 0}`, accent: "#EC4899" },
          { lbl: "\u7D2F\u8BA1\u8BC4\u8BBA\u6570", val: tot.comments || 0, sub: `${rangeLbl} +${per.comments || 0}`, accent: "#8B5CF6" },
          { lbl: "\u7EFC\u5408\u8BC4\u5206", val: tot.ratingCount > 0 ? `${Number(tot.ratingAvg || 0).toFixed(1)} \u5206` : "\u6682\u65E0", sub: `\u5171 ${tot.ratingCount || 0} \u4EBA\u8BC4\u5206 \xB7 ${data.worksCount || 0} \u6B3E\u4F5C\u54C1`, accent: "#D84326" }
        ];
        if (kpiEl) {
          kpiEl.innerHTML = cards.map((c) => `
          <div class="creator-kpi-card">
            <div class="creator-kpi-lbl">${esc(c.lbl)}</div>
            <div class="creator-kpi-val" style="color:${c.accent};">${esc(c.val)}</div>
            <div class="creator-kpi-sub">${esc(c.sub)}</div>
          </div>
        `).join("");
        }
        renderCreatorChart(data);
        const works = Array.isArray(data.works) ? data.works : [];
        if ($("creator-works-sub")) {
          $("creator-works-sub").textContent = `\u5171\u7EDF\u8BA1 ${works.length} \u6B3E\u4F5C\u54C1\uFF08\u542B\u4E2A\u6027\u4E3B\u9898\u4E0E RPK \u5FEB\u5E94\u7528\uFF09\uFF0C\u70B9\u51FB\u53EF\u67E5\u770B\u8BE6\u60C5\u6216\u590D\u5236\u4F5C\u54C1 ID`;
        }
        if (listEl) {
          if (!works.length) {
            listEl.innerHTML = `<div style="padding:26px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u4F60\u8FD8\u6CA1\u6709\u53D1\u5E03\u8FC7\u516C\u5F00\u4F5C\u54C1\uFF0C\u5FEB\u53BB\u300C\u521B\u4F5C\u5DE5\u574A\u300D\u6216\u300C\u4E0A\u4F20\u6821\u9A8C\u300D\u53D1\u5E03\u7B2C\u4E00\u6B3E\u4F5C\u54C1\u5427\uFF01</div>`;
          } else {
            listEl.innerHTML = works.map((w) => `
            <div class="creator-work-row" data-wid="${esc(w.id)}">
              <img class="creator-work-thumb" src="${esc(w.thumbUrl || "/assets/logo_128.png")}" alt="" />
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span style="font-size:14px;font-weight:700;">${esc(w.name)}</span>
                  <span class="creator-ch-pill">${w.store === "rpk" ? "RPK \u5E94\u7528" : "\u4E2A\u6027\u4E3B\u9898"}</span>
                  <button type="button" class="creator-id-chip" data-copy-id="${esc(w.id)}" title="\u70B9\u51FB\u590D\u5236\u4F5C\u54C1 ID">ID: ${esc(w.id)}</button>
                </div>
                <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">
                  <span>\u70ED\u5EA6 <b>${Number(w.hotScore || 0)}</b></span>
                  <span>\u8BC4\u5206 <b>${w.ratingCount > 0 ? `${Number(w.ratingAvg).toFixed(1)}\u5206(${w.ratingCount})` : "\u6682\u65E0"}</b></span>
                  <span>\u4E0B\u8F7D <b>${w.downloads}</b></span>
                  <span>\u6D4F\u89C8 <b>${w.views}</b></span>
                </div>
              </div>
              <div class="creator-work-badges">
                <span class="cw-badge urge" title="\u7D2F\u8BA1\u50AC\u66F4">\u50AC\u66F4 ${w.urges}</span>
                <span class="cw-badge like" title="\u7D2F\u8BA1\u83B7\u8D5E">\u8D5E ${w.likes}</span>
                <span class="cw-badge cmt" title="\u7D2F\u8BA1\u8BC4\u8BBA">\u8BC4 ${w.comments}</span>
              </div>
            </div>
          `).join("");
            listEl.querySelectorAll(".creator-id-chip").forEach((btn) => {
              btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                const id = btn.dataset.copyId || "";
                if (navigator.clipboard && navigator.clipboard.writeText) {
                  navigator.clipboard.writeText(id).then(() => snack(`\u5DF2\u590D\u5236\u4F5C\u54C1 ID\uFF1A${id}`)).catch(() => snack(`\u4F5C\u54C1 ID\uFF1A${id}`));
                } else {
                  snack(`\u4F5C\u54C1 ID\uFF1A${id}`);
                }
              });
            });
            listEl.querySelectorAll(".creator-work-row").forEach((row) => {
              row.addEventListener("click", () => {
                const wid = row.dataset.wid;
                if (wid && window.ToviOpenItemDetail) window.ToviOpenItemDetail(wid);
              });
            });
          }
        }
        if (window.ToviI18n) window.ToviI18n.refresh();
      } catch (e) {
        if (kpiEl) kpiEl.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;">\u6570\u636E\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5</div>`;
      } finally {
        creatorState.loading = false;
      }
    });
  }
  let novaMeta = null;
  function initNovaStoreAd() {
    return __async(this, null, function* () {
      if (sessionStorage.getItem(SS_NOVA_DISMISSED) === "1") return;
      try {
        const resp = yield fetch("/api/v1/partner/novastore");
        const data = yield resp.json();
        if (!data || !data.ok || !data.partner) return;
        novaMeta = data.partner;
      } catch (_) {
        return;
      }
      const host = document.querySelector(".main-container") || document.querySelector("#app-shell mdui-layout-main") || document.querySelector(".main-shell") || $("view-lobby") && $("view-lobby").parentElement;
      if (!host || $("tovi-novastore-banner")) return;
      const banner = document.createElement("div");
      banner.id = "tovi-novastore-banner";
      banner.className = "nova-partner-banner";
      banner.innerHTML = `
      <img class="nova-banner-logo" src="${esc(novaMeta.logoUrl)}" alt="NovaStore" />
      <div class="nova-banner-mid">
        <div class="nova-banner-top">
          <span class="nova-banner-title">NovaStore \xB7 \u5408\u4F5C\u5FEB\u5E94\u7528\u5546\u5E97</span>
          <span class="nova-ad-pill">\u751F\u6001\u5408\u4F5C</span>
          <span class="nova-author-mini">
            <img src="${esc(novaMeta.authorAvatar)}" alt="${esc(novaMeta.author)}" />
            <span>\u4F5C\u8005\uFF1A${esc(novaMeta.author)}</span>
          </span>
        </div>
        <div class="nova-banner-desc">${esc(novaMeta.tagline)} \xB7 v${esc(novaMeta.versionName)} \xB7 \u70B9\u51FB\u4E86\u89E3\u8BE6\u60C5\u6216\u76F4\u8FBE\u5B98\u7F51</div>
      </div>
      <div class="nova-banner-actions">
        <mdui-button id="nova-open-detail-btn" variant="tonal" size="small">\u67E5\u770B\u8BE6\u60C5</mdui-button>
        <button type="button" id="nova-dismiss-btn" class="nova-close-btn" title="\u672C\u6B21\u6D4F\u89C8\u5173\u95ED\u63D0\u793A">\xD7</button>
      </div>
    `;
      host.insertBefore(banner, host.firstChild);
      $("nova-open-detail-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        openNovaDetailModal();
      });
      banner.addEventListener("click", (e) => {
        if (e.target && e.target.id === "nova-dismiss-btn") return;
        openNovaDetailModal();
      });
      $("nova-dismiss-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        sessionStorage.setItem(SS_NOVA_DISMISSED, "1");
        banner.remove();
      });
    });
  }
  function openNovaDetailModal() {
    if (!novaMeta) return;
    let dlg = $("dlg-novastore-partner");
    if (!dlg) {
      dlg = document.createElement("mdui-dialog");
      dlg.id = "dlg-novastore-partner";
      dlg.setAttribute("close-on-overlay-click", "");
      dlg.innerHTML = `
        <div slot="headline" style="display:flex;align-items:center;gap:10px;">
          <img src="${esc(novaMeta.logoUrl)}" style="width:32px;height:32px;border-radius:8px;" alt="NovaStore" />
          <span>NovaStore \xB7 \u751F\u6001\u5408\u4F5C\u4F19\u4F34\u8BE6\u60C5</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:14px;width:100%;min-width:0;max-width:520px;">
          <div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:rgb(var(--mdui-color-surface-container));">
            <img src="${esc(novaMeta.authorAvatar)}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid rgb(var(--mdui-color-primary));" alt="${esc(novaMeta.author)}" />
            <div>
              <div style="font-size:14px;font-weight:700;">\u5F00\u53D1\u8005\uFF1A${esc(novaMeta.author)}</div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u5305\u540D\uFF1A${esc(novaMeta.packageName)} \xB7 \u7248\u672C v${esc(novaMeta.versionName)} \xB7 ${Number(novaMeta.sizeKb || 124)} KB</div>
            </div>
          </div>
          <p style="margin:0;font-size:13.5px;line-height:1.65;color:rgb(var(--mdui-color-on-surface));">${esc(novaMeta.desc)}</p>
          <div style="font-size:12.5px;padding:10px 12px;border-radius:10px;background:rgb(var(--mdui-color-surface-container-low));color:rgb(var(--mdui-color-on-surface-variant));">
            \u5B98\u7F51\u5730\u5740\uFF1A<a href="${esc(novaMeta.website)}" target="_blank" rel="noopener noreferrer" style="color:rgb(var(--mdui-color-primary));font-weight:700;">${esc(novaMeta.website)}</a><br/>
            \u5728\u624B\u8868\u7AEF Tovi Play \u7684\u300C\u8BBE\u7F6E \u2192 \u5408\u4F5C\u4F19\u4F34\u63A8\u8350\u300D\u4E2D\u4EA6\u53EF\u76F4\u63A5\u68C0\u6D4B\u5B89\u88C5\u72B6\u6001\uFF0C\u5DF2\u5B89\u88C5\u53EF\u4E00\u952E\u542F\u52A8\uFF0C\u672A\u5B89\u88C5\u53EF\u8C03\u7528 4 \u79CD\u5B89\u88C5\u5668\u5B8C\u6210\u5B89\u88C5\u3002
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
            <mdui-button variant="outlined" href="${esc(novaMeta.rpkUrl)}" target="_blank">\u4E0B\u8F7D NovaStore (.rpk)</mdui-button>
            <mdui-button variant="filled" href="${esc(novaMeta.website)}" target="_blank" rel="noopener noreferrer">\u8BBF\u95EE NovaRpkStore \u5B98\u7F51</mdui-button>
          </div>
        </div>
        <mdui-button slot="action" variant="text" id="nova-dlg-close">\u5173\u95ED</mdui-button>
      `;
      document.body.appendChild(dlg);
      $("nova-dlg-close").addEventListener("click", () => {
        dlg.open = false;
      });
    }
    dlg.open = true;
    if (window.ToviI18n) window.ToviI18n.refresh();
  }
  function getReadPrefs() {
    try {
      return Object.assign({ fontScale: "std", reducedMotion: false, shortcuts: true }, JSON.parse(localStorage.getItem(LS_READ_PREFS) || "{}"));
    } catch (_) {
      return { fontScale: "std", reducedMotion: false, shortcuts: true };
    }
  }
  function applyReadPrefs() {
    const p = getReadPrefs();
    document.documentElement.classList.toggle("tovi-font-relaxed", p.fontScale === "relaxed");
    document.documentElement.classList.toggle("tovi-font-large", p.fontScale === "large");
    document.documentElement.classList.toggle("tovi-reduced-motion", !!p.reducedMotion);
  }
  function getNotifPrefs() {
    try {
      return Object.assign({ like: true, comment: true, urge: true, rate: true }, JSON.parse(localStorage.getItem(LS_NOTIF_PREFS) || "{}"));
    } catch (_) {
      return { like: true, comment: true, urge: true, rate: true };
    }
  }
  function enhanceSettingsHub() {
    const grid = document.querySelector("#settings-l1-hub") || document.querySelector("#tp-settings-hub-grid");
    const host = document.querySelector("#view-settings");
    if (!grid || !host || $("set-v5-lang-card")) return;
    const extraCards = [
      { id: "set-v5-ephemeral-card", panel: "v5_ephemeral", icon: "upload", title: "\u624B\u8868\u4E34\u65F6\u95EA\u4F20\uFF0830 \u5206\u949F\u9605\u540E\u5373\u711A\uFF09", desc: "\u4EC5\u672C\u4EBA\u7ED1\u5B9A\u8D26\u53F7\u53EF\u89C1 \xB7 \u63A5\u6536\u624B\u8868\u6587\u4EF6\u5DE5\u4F5C\u53F0\u95EA\u4F20\uFF0C\u5230\u671F\u81EA\u52A8\u6C38\u4E45\u7C89\u788E\uFF0C\u9AD8\u5371\u76EE\u5F55\u9700 5 \u5206\u949F\u6388\u6743\u7801" },
      { id: "set-v5-lang-card", panel: "v5_lang", icon: "palette", title: "\u8BED\u8A00\u3001\u9605\u8BFB\u8212\u9002\u5EA6\u4E0E\u5FEB\u6377\u952E", desc: "5 \u56FD\u8BED\u8A00\u5B9E\u65F6\u5207\u6362\uFF08\u542B\u5168\u7AD9\u5185\u5BB9\u8BD1\u6587\uFF09\u3001\u62A4\u773C\u5B57\u53F7\u7F29\u653E\u4E0E\u952E\u76D8\u5FEB\u6377\u5BFC\u822A" },
      { id: "set-v5-notif-card", panel: "v5_notif", icon: "bell", title: "\u901A\u77E5\u7EC6\u5206\u504F\u597D\u4E0E\u521B\u4F5C\u8005\u9762\u677F", desc: "\u6309\u9700\u8FC7\u6EE4\u70B9\u8D5E/\u8BC4\u8BBA/\u50AC\u66F4/\u8BC4\u5206\u6D88\u606F\u63D0\u9192\uFF0C\u4E00\u952E\u76F4\u8FBE\u521B\u4F5C\u8005\u6D41\u91CF\u5206\u6790\u9762\u677F" },
      { id: "set-v5-minor-card", panel: "v5_minor", icon: "shield_check", title: "\u672A\u6210\u5E74\u4EBA\u4FDD\u62A4\u4E0E\u5B89\u5168\u5DE1\u903B\u516C\u793A", desc: "\u513F\u7AE5\u667A\u80FD\u624B\u8868\u5408\u89C4\u4FDD\u62A4\u673A\u5236\u3001\u5B89\u5168\u5DE1\u903B\u89C4\u8303\u4E0E\u8FDD\u89C4\u4E3E\u62A5/\u7533\u8BC9\u5165\u53E3" }
    ];
    extraCards.forEach((c) => {
      const card = document.createElement("button");
      card.type = "button";
      card.id = c.id;
      card.className = "tp-set-hub-card";
      card.setAttribute("data-set-sec", c.panel);
      card.innerHTML = `
        <div class="tp-set-hub-ic"><span class="tovi-ic" data-icon="${c.icon}" data-icon-size="22"></span></div>
        <div style="flex:1;min-width:0;">
          <div class="tp-set-hub-title">${esc(c.title)}</div>
          <div class="tp-set-hub-desc">${esc(c.desc)}</div>
        </div>
        <span class="tovi-ic" data-icon="chevron_right" data-icon-size="18" style="opacity:.6;"></span>
      `;
      card.addEventListener("click", () => openV5SettingsPane(c.panel, c.title, c.desc));
      grid.appendChild(card);
    });
    const panesWrap = document.createElement("div");
    panesWrap.id = "tp-v5-set-panes";
    panesWrap.className = "hidden";
    panesWrap.innerHTML = `
      <div class="surface-panel" style="margin-bottom:14px;padding:12px 16px;flex-direction:row;align-items:center;gap:12px;">
        <mdui-button id="tp-v5-set-back" variant="tonal" size="small">&lt; \u8FD4\u56DE\u8BBE\u7F6E\u4E2D\u5FC3</mdui-button>
        <div>
          <div id="tp-v5-set-title" style="font-size:15px;font-weight:700;"></div>
          <div id="tp-v5-set-desc" style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));"></div>
        </div>
      </div>

      <div id="v5-pane-v5_ephemeral" class="surface-panel hidden" style="padding:18px 20px;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:15px;font-weight:700;">\u624B\u8868\u4E34\u65F6\u95EA\u4F20\u6536\u4EF6\u7BB1\uFF08\u4EC5\u672C\u4EBA\u8D26\u53F7\u53EF\u89C1\uFF09</div>
            <div id="v5-eph-quota" style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;">\u5355\u6587\u4EF6\u4E0A\u9650 15MB \xB7 \u6EE1 30 \u5206\u949F\u81EA\u52A8\u6C38\u4E45\u7269\u7406\u7C89\u788E \xB7 \u9AD8\u5371\u76EE\u5F55\u9700\u8F93\u5165\u624B\u8868 5 \u5206\u949F\u4E00\u6B21\u6027\u6388\u6743\u7801</div>
          </div>
          <mdui-button id="v5-eph-refresh" variant="tonal" size="small">\u5237\u65B0\u5217\u8868</mdui-button>
        </div>
        <div id="v5-eph-list" style="display:flex;flex-direction:column;gap:10px;">
          <div style="padding:20px;text-align:center;opacity:.65;font-size:13px;">\u70B9\u51FB\u5237\u65B0\u67E5\u770B\u6765\u81EA\u624B\u8868\u300C\u6587\u4EF6\u5DE5\u4F5C\u53F0\u300D\u7684\u4E34\u65F6\u95EA\u4F20\u6587\u4EF6</div>
        </div>
      </div>

      <div id="v5-pane-v5_lang" class="surface-panel hidden" style="padding:18px 20px;gap:16px;">
        <div style="font-size:15px;font-weight:700;">\u5168\u7AD9\u8BED\u8A00\u9009\u62E9\uFF08\u652F\u6301\u9759\u6001\u754C\u9762\u3001\u534F\u8BAE\u4E0E\u4F5C\u54C1/\u8BC4\u8BBA\u5B9E\u65F6\u8BD1\u6587\uFF09</div>
        <div id="v5-lang-btn-grid" style="display:flex;gap:10px;flex-wrap:wrap;"></div>
        <div style="border-top:1px solid rgba(128,128,128,.16);padding-top:14px;">
          <div style="font-size:14px;font-weight:700;margin-bottom:8px;">\u7F51\u9875\u9605\u8BFB\u5B57\u53F7\u4E0E\u52A8\u6548\u504F\u597D</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <mdui-segmented-button-group id="v5-font-scale-seg" selects="single" value="${esc(getReadPrefs().fontScale)}">
              <mdui-segmented-button value="std">\u6807\u51C6\u5B57\u53F7</mdui-segmented-button>
              <mdui-segmented-button value="relaxed">\u5BBD\u677E\u9605\u8BFB</mdui-segmented-button>
              <mdui-segmented-button value="large">\u5927\u5B57\u62A4\u773C</mdui-segmented-button>
            </mdui-segmented-button-group>
            <mdui-checkbox id="v5-reduced-motion-chk">\u51CF\u5C11\u9875\u9762\u8FC7\u6E21\u52A8\u753B\uFF08\u6D41\u7545\u7701\u7535\uFF09</mdui-checkbox>
            <mdui-checkbox id="v5-shortcuts-chk">\u542F\u7528\u684C\u9762\u952E\u76D8\u5FEB\u6377\u952E\uFF08/ \u641C\u8D44\u6E90\u3001Esc \u5173\u5F39\u7A97\uFF09</mdui-checkbox>
          </div>
        </div>
      </div>

      <div id="v5-pane-v5_notif" class="surface-panel hidden" style="padding:18px 20px;gap:14px;">
        <div style="font-size:15px;font-weight:700;">\u6D88\u606F\u4E2D\u5FC3\u5C55\u793A\u504F\u597D\uFF08\u5373\u65F6\u751F\u6548\uFF09</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <mdui-checkbox id="v5-np-like">\u63A5\u6536\u5E76\u9AD8\u4EAE\u300C\u4F5C\u54C1\u83B7\u8D5E\u300D\u4E92\u52A8\u63D0\u9192</mdui-checkbox>
          <mdui-checkbox id="v5-np-comment">\u63A5\u6536\u5E76\u9AD8\u4EAE\u300C\u65B0\u8BC4\u8BBA\u4E0E\u4E8C\u7EA7\u56DE\u590D\u300D\u63D0\u9192</mdui-checkbox>
          <mdui-checkbox id="v5-np-urge">\u63A5\u6536\u5E76\u9AD8\u4EAE\u300C\u8868\u53CB\u50AC\u66F4\u300D\u4E13\u9879\u63D0\u9192</mdui-checkbox>
          <mdui-checkbox id="v5-np-rate">\u63A5\u6536\u5E76\u9AD8\u4EAE\u300C\u4F5C\u54C1\u661F\u7EA7\u8BC4\u5206\u300D\u63D0\u9192</mdui-checkbox>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
          <mdui-button id="v5-open-creator-from-set" variant="filled">\u6253\u5F00\u521B\u4F5C\u8005\u6570\u636E\u9762\u677F</mdui-button>
          <mdui-button id="v5-open-nova-from-set" variant="tonal">\u67E5\u770B NovaStore \u5408\u4F5C\u8BE6\u60C5</mdui-button>
        </div>
      </div>

      <div id="v5-pane-v5_minor" class="surface-panel hidden" style="padding:18px 20px;gap:12px;">
        <div style="font-size:15px;font-weight:700;">\u672A\u6210\u5E74\u4EBA\u4FDD\u62A4\u4E0E\u793E\u533A\u5B89\u5168\u5DE1\u903B\u516C\u793A</div>
        <div id="v5-minor-body" style="font-size:13.5px;line-height:1.7;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u52A0\u8F7D\u5408\u89C4\u516C\u793A...</div>
      </div>
    `;
    host.appendChild(panesWrap);
    mountToviIcons(host);
    $("tp-v5-set-back").addEventListener("click", () => {
      panesWrap.classList.add("hidden");
      const hub = $("settings-l1-hub") || $("tp-settings-hub");
      if (hub) hub.classList.remove("hidden");
    });
    const lg = $("v5-lang-btn-grid");
    if (lg && window.ToviI18n) {
      lg.innerHTML = window.ToviI18n.LANGS.map((l) => `
        <button type="button" class="v5-lang-tile ${window.ToviI18n.getLang() === l.code ? "active" : ""}" data-lcode="${l.code}">
          <span class="tovi-flag-wrap">${l.flagSvg}</span>
          <span>${esc(l.label)}</span>
        </button>
      `).join("");
      lg.querySelectorAll(".v5-lang-tile").forEach((b) => {
        b.addEventListener("click", () => {
          window.ToviI18n.setLang(b.dataset.lcode);
          lg.querySelectorAll(".v5-lang-tile").forEach((x) => x.classList.toggle("active", x === b));
          snack(`\u5DF2\u5207\u6362\u8BED\u8A00\uFF1A${b.textContent.trim()}`);
        });
      });
    }
    const rp = getReadPrefs();
    const rmChk = $("v5-reduced-motion-chk");
    const scChk = $("v5-shortcuts-chk");
    if (rmChk) rmChk.checked = !!rp.reducedMotion;
    if (scChk) scChk.checked = rp.shortcuts !== false;
    const saveRp = () => {
      const next = {
        fontScale: $("v5-font-scale-seg") && $("v5-font-scale-seg").value || "std",
        reducedMotion: !!(rmChk && rmChk.checked),
        shortcuts: !(scChk && !scChk.checked)
      };
      localStorage.setItem(LS_READ_PREFS, JSON.stringify(next));
      applyReadPrefs();
      snack("\u9605\u8BFB\u4E0E\u4EA4\u4E92\u504F\u597D\u5DF2\u4FDD\u5B58");
    };
    if ($("v5-font-scale-seg")) $("v5-font-scale-seg").addEventListener("change", saveRp);
    if (rmChk) rmChk.addEventListener("change", saveRp);
    if (scChk) scChk.addEventListener("change", saveRp);
    const np = getNotifPrefs();
    ["like", "comment", "urge", "rate"].forEach((k) => {
      const el = $("v5-np-" + k);
      if (!el) return;
      el.checked = np[k] !== false;
      el.addEventListener("change", () => {
        const cur = getNotifPrefs();
        cur[k] = !!el.checked;
        localStorage.setItem(LS_NOTIF_PREFS, JSON.stringify(cur));
        snack("\u901A\u77E5\u504F\u597D\u5DF2\u66F4\u65B0");
      });
    });
    if ($("v5-open-creator-from-set")) {
      $("v5-open-creator-from-set").addEventListener("click", () => switchToCreatorView());
    }
    if ($("v5-open-nova-from-set")) {
      $("v5-open-nova-from-set").addEventListener("click", () => openNovaDetailModal());
    }
    if ($("v5-eph-refresh")) {
      $("v5-eph-refresh").addEventListener("click", () => loadEphemeralInbox());
    }
  }
  let _ephTimer = null;
  let _ephItems = [];
  function fmtEphClock(sec) {
    const s = Math.max(0, Math.floor(Number(sec || 0)));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  function fmtEphBytes(b) {
    const n = Number(b || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1048576).toFixed(2)} MB`;
  }
  function ensureEphModals() {
    if ($("v5-eph-auth-dlg")) return;
    const d1 = document.createElement("mdui-dialog");
    d1.id = "v5-eph-auth-dlg";
    d1.setAttribute("close-on-overlay-click", "");
    d1.innerHTML = `
      <span slot="headline">\u9AD8\u5371\u76EE\u5F55\u6587\u4EF6 \xB7 \u4E00\u6B21\u6027\u6388\u6743\u7801\u9A8C\u8BC1</span>
      <div style="display:flex;flex-direction:column;gap:12px;min-width:260px;max-width:420px;">
        <div id="v5-eph-auth-desc" style="font-size:13px;line-height:1.6;color:rgb(var(--mdui-color-on-surface-variant));"></div>
        <mdui-text-field id="v5-eph-auth-inp" variant="outlined" label="\u8F93\u5165\u624B\u8868\u7AEF\u663E\u793A\u7684 6 \u4F4D\u4E00\u6B21\u6027\u6388\u6743\u7801" maxlength="10" placeholder="\u4F8B\u5982\uFF1AA7K9P2"></mdui-text-field>
        <div id="v5-eph-auth-err" style="font-size:12px;color:#EF4444;min-height:16px;"></div>
      </div>
      <mdui-button slot="action" variant="text" id="v5-eph-auth-cancel">\u53D6\u6D88</mdui-button>
      <mdui-button slot="action" variant="filled" id="v5-eph-auth-go">\u9A8C\u8BC1\u5E76\u4E0B\u8F7D</mdui-button>
    `;
    document.body.appendChild(d1);
    const d2 = document.createElement("mdui-dialog");
    d2.id = "v5-eph-prev-dlg";
    d2.setAttribute("close-on-overlay-click", "");
    d2.innerHTML = `
      <span slot="headline" id="v5-eph-prev-title">\u6587\u4EF6\u5728\u7EBF\u9884\u89C8</span>
      <div id="v5-eph-prev-body" style="max-width:720px;max-height:62vh;overflow:auto;"></div>
      <mdui-button slot="action" variant="text" id="v5-eph-prev-close">\u5173\u95ED</mdui-button>
    `;
    document.body.appendChild(d2);
    $("v5-eph-prev-close").addEventListener("click", () => {
      d2.open = false;
    });
    $("v5-eph-auth-cancel").addEventListener("click", () => {
      d1.open = false;
    });
  }
  function promptSensitiveDownload(item) {
    ensureEphModals();
    const dlg = $("v5-eph-auth-dlg");
    const inp = $("v5-eph-auth-inp");
    const err = $("v5-eph-auth-err");
    const desc = $("v5-eph-auth-desc");
    if (desc) {
      desc.innerHTML = `<b>${esc(item.filename)}</b> \u6765\u81EA\u53D7\u63A7/\u9AD8\u5371\u8DEF\u5F84\uFF08${esc(item.sensitiveReason || "\u7CFB\u7EDF\u76EE\u5F55")}\uFF09\u3002<br/>\u8BF7\u8F93\u5165\u624B\u8868\u4E0A\u4F20\u5B8C\u6210\u65F6\u5C55\u793A\u7684 6 \u4F4D\u4E00\u6B21\u6027\u6388\u6743\u7801\uFF08<b>5 \u5206\u949F\u5185\u6709\u6548\uFF0C\u7528\u540E\u5373\u711A</b>\uFF09\u3002`;
    }
    if (inp) inp.value = "";
    if (err) err.textContent = "";
    const btn = $("v5-eph-auth-go");
    btn.onclick = () => __async(null, null, function* () {
      const code = String(inp && inp.value || "").trim().toUpperCase();
      if (!code) {
        if (err) err.textContent = "\u8BF7\u8F93\u5165 6 \u4F4D\u6388\u6743\u7801";
        return;
      }
      btn.loading = true;
      if (err) err.textContent = "";
      try {
        const ok = yield downloadEphemeralFile(item, code, (msg) => {
          if (err) err.textContent = msg;
        });
        if (ok) {
          dlg.open = false;
          loadEphemeralInbox();
        }
      } finally {
        btn.loading = false;
      }
    });
    dlg.open = true;
  }
  function downloadEphemeralFile(item, authCode, onErr) {
    return __async(this, null, function* () {
      const hdr = getAuthHeaders();
      if (authCode) hdr["X-Ephemeral-Auth-Code"] = authCode;
      const r = yield fetch(`/api/v1/ephemeral/${encodeURIComponent(item.fileId)}/download`, { headers: hdr });
      if (!r.ok) {
        let msg = `\u4E0B\u8F7D\u5931\u8D25 (${r.status})`;
        try {
          const j = yield r.json();
          if (j && j.error) msg = j.error;
        } catch (_) {
        }
        if (onErr) onErr(msg);
        else snack(msg);
        return false;
      }
      const blob = yield r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = item.filename || "watch_file.bin";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
          a.remove();
        } catch (_) {
        }
      }, 1500);
      snack(`\u5DF2\u5F00\u59CB\u4E0B\u8F7D\uFF1A${item.filename}`);
      return true;
    });
  }
  function previewEphemeralFile(item) {
    return __async(this, null, function* () {
      ensureEphModals();
      const dlg = $("v5-eph-prev-dlg");
      const title = $("v5-eph-prev-title");
      const body = $("v5-eph-prev-body");
      if (title) title.textContent = `\u9884\u89C8\uFF1A${item.filename}`;
      if (body) body.innerHTML = `<div style="padding:20px;text-align:center;opacity:.7;">\u52A0\u8F7D\u9884\u89C8\u4E2D...</div>`;
      dlg.open = true;
      try {
        const r = yield fetch(`/api/v1/ephemeral/${encodeURIComponent(item.fileId)}/preview`, { headers: getAuthHeaders() });
        if (!r.ok) {
          let msg = `\u9884\u89C8\u5931\u8D25 (${r.status})`;
          try {
            const j = yield r.json();
            if (j && j.error) msg = j.error;
          } catch (_) {
          }
          if (body) body.innerHTML = `<div style="padding:16px;color:#EF4444;">${esc(msg)}</div>`;
          return;
        }
        const ct = String(r.headers.get("Content-Type") || "");
        if (ct.indexOf("application/json") >= 0) {
          const d = yield r.json();
          if (body) body.innerHTML = `<pre style="margin:0;padding:12px;border-radius:10px;background:rgba(128,128,128,.12);font-size:12.5px;line-height:1.55;white-space:pre-wrap;word-break:break-all;">${esc(d.text || "")}</pre>`;
        } else {
          const blob = yield r.blob();
          const url = URL.createObjectURL(blob);
          if (body) body.innerHTML = `<img src="${url}" style="max-width:100%;max-height:58vh;border-radius:10px;display:block;margin:0 auto;" />`;
        }
      } catch (e) {
        if (body) body.innerHTML = `<div style="padding:16px;color:#EF4444;">\u9884\u89C8\u52A0\u8F7D\u5F02\u5E38</div>`;
      }
    });
  }
  function renderEphemeralRows() {
    const box = $("v5-eph-list");
    if (!box) return;
    const nowSec = Math.floor(Date.now() / 1e3);
    const alive = _ephItems.filter((it) => it.expiresAt - nowSec > 0);
    if (!alive.length) {
      box.innerHTML = `<div style="padding:22px;text-align:center;opacity:.65;font-size:13px;">\u5F53\u524D\u6CA1\u6709\u751F\u6548\u4E2D\u7684\u624B\u8868\u95EA\u4F20\u6587\u4EF6\u3002<br/>\u5728\u624B\u8868\u8FDB\u5165\u300C\u8BBE\u7F6E \u2192 \u6587\u4EF6\u5DE5\u4F5C\u53F0\u300D\uFF0C\u957F\u6309\u4EFB\u610F\u6587\u4EF6\u6216\u6587\u4EF6\u5939\u9009\u62E9\u300C\u95EA\u4F20\u5230\u5B98\u7F51\u300D\u5373\u53EF\u5728\u6B64\u9886\u53D6\u3002</div>`;
      return;
    }
    box.innerHTML = alive.map((it) => {
      const rem = Math.max(0, it.expiresAt - nowSec);
      const authRem = it.isSensitive ? Math.max(0, (it.authCodeExpiresAt || it.createdAt + 300) - nowSec) : 0;
      const urgent = rem <= 180;
      const sensBadge = it.isSensitive ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;background:rgba(239,68,68,.16);color:#EF4444;">\u9AD8\u5371\u53D7\u63A7 \xB7 ${it.authCodeUsed ? "\u6388\u6743\u7801\u5DF2\u4F7F\u7528" : authRem > 0 ? "\u6388\u6743\u7801\u4F59 " + fmtEphClock(authRem) : "\u6388\u6743\u7801\u5DF2\u8FC7\u671F"}</span>` : `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600;background:rgba(16,185,129,.14);color:#10B981;">\u672C\u4EBA\u79C1\u5BC6\u76F4\u53D6</span>`;
      const prevBtn = !it.isSensitive && it.previewKind ? `<mdui-button class="v5-eph-prev-btn" data-fid="${esc(it.fileId)}" variant="tonal" size="small">\u9884\u89C8</mdui-button>` : "";
      const dlDisabled = it.isSensitive && (it.authCodeUsed || it.authCodeLocked || authRem <= 0);
      return `
        <div class="surface-panel" style="padding:12px 14px;gap:10px;border:1px solid ${it.isSensitive ? "rgba(239,68,68,.35)" : "rgba(128,128,128,.18)"};border-radius:14px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:14px;font-weight:700;word-break:break-all;">${esc(it.filename)}</div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;word-break:break-all;">
                ${fmtEphBytes(it.sizeBytes)}${it.sourcePath ? " \xB7 \u6765\u6E90\uFF1A" + esc(it.sourcePath) : ""}
              </div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;">
                ${sensBadge}
                <span class="v5-eph-cd" data-exp="${it.expiresAt}" style="font-size:11.5px;font-weight:700;color:${urgent ? "#F59E0B" : "rgb(var(--mdui-color-primary))"};">\u5269\u4F59 ${fmtEphClock(rem)} \u540E\u7269\u7406\u7C89\u788E</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              ${prevBtn}
              <mdui-button class="v5-eph-dl-btn" data-fid="${esc(it.fileId)}" variant="filled" size="small" ${dlDisabled ? "disabled" : ""}>${it.isSensitive ? "\u8F93\u7801\u4E0B\u8F7D" : "\u4E0B\u8F7D"}</mdui-button>
              <mdui-button class="v5-eph-del-btn" data-fid="${esc(it.fileId)}" variant="text" size="small" style="color:#EF4444;">\u7ACB\u5373\u9500\u6BC1</mdui-button>
            </div>
          </div>
        </div>
      `;
    }).join("");
    box.querySelectorAll(".v5-eph-prev-btn").forEach((b) => {
      b.onclick = () => {
        const it = _ephItems.find((x) => x.fileId === b.dataset.fid);
        if (it) previewEphemeralFile(it);
      };
    });
    box.querySelectorAll(".v5-eph-dl-btn").forEach((b) => {
      b.onclick = () => {
        const it = _ephItems.find((x) => x.fileId === b.dataset.fid);
        if (!it) return;
        if (it.isSensitive) promptSensitiveDownload(it);
        else downloadEphemeralFile(it, "");
      };
    });
    box.querySelectorAll(".v5-eph-del-btn").forEach((b) => {
      b.onclick = () => __async(null, null, function* () {
        const fid = b.dataset.fid;
        const r = yield fetch(`/api/v1/ephemeral/${encodeURIComponent(fid)}`, { method: "DELETE", headers: getAuthHeaders() });
        if (r.ok) {
          snack("\u6587\u4EF6\u5DF2\u7ACB\u5373\u6C38\u4E45\u7C89\u788E");
          loadEphemeralInbox();
        } else {
          snack("\u9500\u6BC1\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5");
        }
      });
    });
  }
  function loadEphemeralInbox() {
    return __async(this, null, function* () {
      const box = $("v5-eph-list");
      const qEl = $("v5-eph-quota");
      const hdr = getAuthHeaders();
      if (!hdr["X-Watch-Token"]) {
        if (box) box.innerHTML = `<div style="padding:20px;text-align:center;color:#F59E0B;font-size:13px;">\u8BF7\u5148\u5728\u5B98\u7F51\u767B\u5F55\u5E76\u7ED1\u5B9A\u4F60\u7684\u624B\u8868\u8D26\u53F7\uFF0C\u624D\u80FD\u67E5\u770B\u672C\u4EBA\u4E13\u5C5E\u7684 30 \u5206\u949F\u4E34\u65F6\u95EA\u4F20\u6587\u4EF6\u3002</div>`;
        return;
      }
      if (box) box.innerHTML = `<div style="padding:18px;text-align:center;opacity:.65;font-size:13px;">\u6B63\u5728\u540C\u6B65\u624B\u8868\u4E34\u65F6\u95EA\u4F20\u5217\u8868...</div>`;
      try {
        const r = yield fetch("/api/v1/ephemeral/list", { headers: hdr });
        const d = yield r.json();
        if (!r.ok || !d || !d.ok) {
          if (box) box.innerHTML = `<div style="padding:18px;text-align:center;color:#EF4444;font-size:13px;">${esc(d && d.error || "\u83B7\u53D6\u5931\u8D25\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u767B\u5F55")}</div>`;
          return;
        }
        const skew = Math.floor(Date.now() / 1e3) - Number(d.serverTime || Math.floor(Date.now() / 1e3));
        _ephItems = (d.items || []).map((x) => Object.assign({}, x, {
          expiresAt: Number(x.expiresAt || 0) + skew,
          authCodeExpiresAt: x.isSensitive ? Math.floor(Date.now() / 1e3) + Number(x.authCodeRemainingSeconds || 0) : 0
        }));
        if (qEl && d.quota) {
          qEl.textContent = `\u5F53\u524D\u5DF2\u5B58 ${d.quota.usedFiles}/${d.quota.maxFiles} \u4E2A\u6587\u4EF6 \xB7 \u5DF2\u7528 ${fmtEphBytes(d.quota.usedBytes)} / 60 MB \xB7 \u6EE1 30 \u5206\u949F\u81EA\u52A8\u6C38\u4E45\u7C89\u788E`;
        }
        renderEphemeralRows();
        if (_ephTimer) clearInterval(_ephTimer);
        _ephTimer = setInterval(() => {
          const pane = $("v5-pane-v5_ephemeral");
          if (!pane || pane.classList.contains("hidden")) {
            clearInterval(_ephTimer);
            _ephTimer = null;
            return;
          }
          renderEphemeralRows();
        }, 1e3);
      } catch (_) {
        if (box) box.innerHTML = `<div style="padding:18px;text-align:center;color:#EF4444;font-size:13px;">\u7F51\u7EDC\u5F02\u5E38\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5</div>`;
      }
    });
  }
  function openV5SettingsPane(panelId, title, desc) {
    return __async(this, null, function* () {
      const hub = $("settings-l1-hub") || $("tp-settings-hub");
      const subStage = $("settings-l2-stage");
      const wrap = $("tp-v5-set-panes");
      if (!wrap) return;
      document.querySelectorAll("#view-settings .tp-set-subpane").forEach((el) => el.classList.add("hidden"));
      if (hub) hub.classList.add("hidden");
      if (subStage) subStage.classList.add("hidden");
      wrap.classList.remove("hidden");
      if ($("tp-v5-set-title")) $("tp-v5-set-title").textContent = title;
      if ($("tp-v5-set-desc")) $("tp-v5-set-desc").textContent = desc;
      ["v5_ephemeral", "v5_lang", "v5_notif", "v5_minor"].forEach((id) => {
        const p = $("v5-pane-" + id);
        if (p) p.classList.toggle("hidden", id !== panelId);
      });
      if (panelId === "v5_ephemeral") {
        loadEphemeralInbox();
      }
      if (panelId === "v5_minor") {
        try {
          const r = yield fetch("/api/v1/minor-protection/status");
          const d = yield r.json();
          if (d && d.ok && $("v5-minor-body")) {
            const items = (d.guards || []).map((g) => `<li>${esc(g)}</li>`).join("");
            $("v5-minor-body").innerHTML = `
            <p style="margin:0 0 8px 0;"><b>\u5408\u89C4\u4F9D\u636E\uFF1A</b>${esc(d.standard)}</p>
            <p style="margin:0 0 8px 0;"><b>\u5DE1\u903B\u5B88\u62A4\uFF1A</b>${esc(d.patrolEngine)}</p>
            <ul style="margin:6px 0 0 18px;padding:0;display:flex;flex-direction:column;gap:6px;">${items}</ul>
          `;
          }
        } catch (_) {
        }
      }
      if (window.ToviI18n) window.ToviI18n.refresh();
    });
  }
  function switchToCreatorView() {
    if (!window.ToviAppBridge || !window.ToviAppBridge.isAuthenticated || !window.ToviAppBridge.isAuthenticated()) {
      snack("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7");
      return;
    }
    if (window.ToviCreditLegal && window.ToviCreditLegal.openCreditHub) {
      window.ToviCreditLegal.openCreditHub("creator");
      return;
    }
    if (window.ToviAppBridge && window.ToviAppBridge.switchView) {
      window.ToviAppBridge.switchView("credits");
    }
  }
  function triggerPixelWatchConfetti() {
    const cvs = document.createElement("canvas");
    cvs.style.cssText = "position:fixed;top:0;right:0;bottom:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:99999;";
    cvs.width = window.innerWidth;
    cvs.height = window.innerHeight;
    document.body.appendChild(cvs);
    const ctx = cvs.getContext("2d");
    const colors = ["#D84326", "#FF6B4A", "#5AD5C0", "#F5B841", "#58A6FF", "#A78BFA"];
    const parts = Array.from({ length: 68 }, () => ({
      x: Math.random() * cvs.width,
      y: -10 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 3.2,
      vy: 2.4 + Math.random() * 3.6,
      sz: 5 + Math.floor(Math.random() * 6),
      c: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI
    }));
    let frames = 0;
    function tick() {
      frames++;
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      parts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += 0.08;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz);
        ctx.restore();
      });
      if (frames < 135) requestAnimationFrame(tick);
      else cvs.remove();
    }
    requestAnimationFrame(tick);
  }
  function initEasterEggsAndShortcuts() {
    try {
      console.log(
        "%c Tovi Play v5.0.0 %c Smart Watch Theme & QuickApp Store ",
        "background:#D84326;color:#fff;font-weight:700;padding:3px 8px;border-radius:4px 0 0 4px;",
        "background:#1E293B;color:#5AD5C0;font-weight:600;padding:3px 8px;border-radius:0 4px 4px 0;"
      );
    } catch (_) {
    }
    let tapCount = 0, tapTimer = null;
    const brand = document.querySelector(".topbar-brand");
    if (brand) {
      brand.style.cursor = "pointer";
      brand.addEventListener("click", () => {
        tapCount++;
        clearTimeout(tapTimer);
        tapTimer = setTimeout(() => {
          tapCount = 0;
        }, 1600);
        if (tapCount === 7) {
          tapCount = 0;
          triggerPixelWatchConfetti();
          snack("\u53D1\u73B0\u5F69\u86CB \xB7 Tovi Play \u50CF\u7D20\u65F6\u949F\u96E8\u5DF2\u7EFD\u653E\uFF01");
        }
      });
    }
    const konami = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
    let kIdx = 0;
    document.addEventListener("keydown", (ev) => {
      const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
      if (k === konami[kIdx]) {
        kIdx++;
        if (kIdx === konami.length) {
          kIdx = 0;
          localStorage.setItem(LS_EASTER_BADGE, "1");
          triggerPixelWatchConfetti();
          snack("\u89E3\u9501\u9690\u85CF\u5F69\u86CB\uFF1ATovi Play v5.0 \u6781\u5BA2\u63A2\u7D22\u8005\u5FBD\u7AE0\uFF01");
          renderAboutExplorerBadge();
        }
      } else {
        kIdx = 0;
      }
      const rp = getReadPrefs();
      if (rp.shortcuts === false) return;
      const tag = (ev.target && ev.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "mdui-text-field") return;
      if (ev.key === "/") {
        const s = ($("rpk-lobby-search") && $("rpk-lobby-search").offsetParent ? $("rpk-lobby-search") : null) || $("lobby-search");
        if (s && s.offsetParent) {
          ev.preventDefault();
          s.focus();
        }
      }
    });
    const bindSearchEgg = (elId) => {
      const el = $(elId);
      if (!el || el._eggBound) return;
      el._eggBound = true;
      el.addEventListener("input", () => {
        const q = String(el.value || "").trim().toLowerCase();
        const eggs = {
          "tovi5": "Tovi Play v5.0.0 \u91CC\u7A0B\u7891\u7248\u672C \xB7 \u611F\u8C22\u6BCF\u4E00\u4F4D\u521B\u4F5C\u8005\u4E0E\u8868\u53CB\u7684\u4E00\u8DEF\u540C\u884C\uFF01",
          "42": "\u751F\u547D\u3001\u5B87\u5B99\u4EE5\u53CA\u624B\u8868\u8868\u76D8\u7684\u7EC8\u6781\u7B54\u6848\u662F\uFF1A42\uFF08\u548C\u4E00\u9897\u7EED\u822A\u6EE1\u683C\u7684\u7535\u6C60\uFF09\u3002",
          "\u5F69\u86CB": "\u63D0\u793A\uFF1A\u8BD5\u8BD5\u8FDE\u7EED\u70B9\u51FB\u5DE6\u4E0A\u89D2 Tovi Play \u56FE\u6807 7 \u6B21\uFF0C\u6216\u5728\u9875\u9762\u8F93\u5165\u7ECF\u5178\u65B9\u5411\u952E\u79D8\u7C4D \u2191\u2191\u2193\u2193\u2190\u2192\u2190\u2192BA\uFF01",
          "novastore": "\u751F\u6001\u4F19\u4F34\u5F69\u86CB\uFF1ANovaStore \u7531\u72EC\u7ACB\u5F00\u53D1\u8005\u5C0F\u732A\u503E\u5FC3\u6253\u9020\uFF0C\u6B22\u8FCE\u8BBF\u95EE rtos.xnn.lol\uFF01"
        };
        if (eggs[q]) snack(eggs[q]);
      });
    };
    bindSearchEgg("lobby-search");
    bindSearchEgg("rpk-lobby-search");
    renderAboutExplorerBadge();
  }
  function renderAboutExplorerBadge() {
    if (localStorage.getItem(LS_EASTER_BADGE) !== "1") return;
    const verEl = $("about-app-ver");
    if (verEl && !verEl.dataset.eggShown) {
      verEl.dataset.eggShown = "1";
      const sp = document.createElement("span");
      sp.style.cssText = "display:inline-block;margin-left:8px;padding:1px 8px;border-radius:999px;background:#FEF3C7;color:#B45309;font-size:11px;font-weight:700;";
      sp.textContent = "v5.0 \u6781\u5BA2\u63A2\u7D22\u8005";
      verEl.parentElement && verEl.parentElement.appendChild(sp);
    }
  }
  function init() {
    applyReadPrefs();
    ensureCreatorViewDom();
    enhanceSettingsHub();
    initNovaStoreAd();
    initEasterEggsAndShortcuts();
    const rail = $("nav-rail");
    if (rail) {
      rail.addEventListener("change", () => {
        if (rail.value === "creator") {
          switchToCreatorView();
        }
      });
    }
    const lobbyRankBtn = $("lobby-go-rank");
    if (lobbyRankBtn && lobbyRankBtn.parentElement && !$("lobby-go-creator")) {
      const cbtn = document.createElement("mdui-button");
      cbtn.id = "lobby-go-creator";
      cbtn.setAttribute("variant", "outlined");
      cbtn.textContent = "\u521B\u4F5C\u8005\u9762\u677F";
      cbtn.addEventListener("click", () => switchToCreatorView());
      lobbyRankBtn.parentElement.insertBefore(cbtn, lobbyRankBtn.nextSibling);
    }
  }
  window.ToviV5 = {
    openCreatorDashboard: switchToCreatorView,
    loadCreatorDashboard,
    openNovaDetailModal,
    getNotifPrefs
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(init, 120));
  } else {
    setTimeout(init, 120);
  }
})();
