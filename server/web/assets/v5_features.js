// Tovi Play Web v5.0.0 Flagship Modules:
// 1. Creator Dashboard (7d / 30d dynamic SVG traffic chart + per-work urges/likes/comments/downloads)
// 2. NovaStore Partner Dismissible Ad Banner & Detail Modal (https://rtos.xnn.lol/)
// 3. Expanded Real Web Settings (Language & Reading Comfort, Notification Filter Prefs, Minor Protection Charter)
// 4. Playful Restrained Geek Easter Eggs (Logo 7x Pixel Matrix, Konami Badge, Secret Search Cards, Console Greeting)
(function () {
  const $ = (id) => document.getElementById(id);
  const SS_NOVA_DISMISSED = "tovi_nova_ad_dismissed_v5";
  const LS_READ_PREFS = "tovi_web_read_prefs_v5";
  const LS_NOTIF_PREFS = "tovi_web_notif_prefs_v5";
  const LS_EASTER_BADGE = "tovi_v5_explorer_badge";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function snack(msg) {
    try {
      if (window.mdui && typeof mdui.snackbar === "function") {
        mdui.snackbar({ message: String(msg || ""), placement: "bottom" });
        return;
      }
    } catch (_) {}
  }

  function getAuthHeaders() {
    const h = {};
    try {
      const watches = JSON.parse(localStorage.getItem("tovi_bound_watches_v3") || "[]");
      const activeTok = localStorage.getItem("tovi_active_watch_v3") || (Array.isArray(watches) && watches[0] ? watches[0].token : "");
      if (activeTok) h["X-Watch-Token"] = activeTok;
      const aw = Array.isArray(watches) ? watches.find((w) => w && w.token === activeTok) : null;
      if (aw && aw.sessionToken) h["X-Web-Session"] = aw.sessionToken;
    } catch (_) {}
    return h;
  }

  function mountToviIcons(el) {
    try {
      if (window.ToviIcons && typeof window.ToviIcons.mount === "function") {
        window.ToviIcons.mount(el);
      } else if (window.mountIcons) {
        window.mountIcons(el);
      }
    } catch (_) {}
  }

  // ==================== 1. Creator Dashboard (全频道创作者数据面板：主题 + RPK) ====================
  const creatorState = { range: "7d", channel: "all", metric: "all", data: null, loading: false };

  function ensureCreatorViewDom() {
    // Creator Dashboard is now unified inside Credit Center (#view-credits -> 创作者面板 tab).
    // Remove legacy standalone nav-rail item if present so navigation stays clean.
    const rail = $("nav-rail");
    const oldItem = rail && rail.querySelector("mdui-navigation-rail-item[value='creator']");
    if (oldItem) oldItem.remove();
  }

  function renderCreatorChart(data) {
    const box = $("creator-chart-box");
    if (!box) return;
    const series = Array.isArray(data.dailySeries) ? data.dailySeries : [];
    if (!series.length) {
      box.innerHTML = `<div style="padding:28px;text-align:center;opacity:.65;">暂无周期趋势数据</div>`;
      return;
    }
    const W = 720, H = 220, PL = 38, PR = 18, PT = 18, PB = 30;
    const cw = W - PL - PR, ch = H - PT - PB;
    const metricDefs = [
      { key: "views", name: "浏览", color: "#3B82F6" },
      { key: "downloads", name: "下载", color: "#10B981" },
      { key: "likes", name: "点赞", color: "#EC4899" },
      { key: "comments", name: "评论", color: "#8B5CF6" },
      { key: "urges", name: "催更", color: "#F59E0B" }
    ];
    const activeDefs = creatorState.metric === "all"
      ? metricDefs
      : metricDefs.filter((m) => m.key === creatorState.metric);

    let maxVal = 4;
    series.forEach((pt) => {
      activeDefs.forEach((m) => {
        maxVal = Math.max(maxVal, Number(pt[m.key] || 0));
      });
    });
    maxVal = Math.ceil(maxVal * 1.15);

    const xAt = (i) => PL + (series.length === 1 ? cw / 2 : (i * cw) / (series.length - 1));
    const yAt = (v) => PT + ch - (Math.max(0, Number(v || 0)) / maxVal) * ch;

    let gridSvg = "";
    for (let g = 0; g <= 4; g++) {
      const val = Math.round((maxVal * g) / 4);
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
          pathsSvg += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${series.length <= 10 ? 3.5 : 2.5}" fill="${m.color}"><title>${esc(pt.date)} · ${m.name}: ${v}</title></circle>`;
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
        <span style="font-size:11px;opacity:.65;">悬停或点击日期查看具体数值</span>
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
        const pxX = (cx / W) * stageW;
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
        r.addEventListener("click", (e) => { e.stopPropagation(); showAt(idx); });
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

  async function loadCreatorDashboard() {
    ensureCreatorViewDom();
    if (creatorState.loading) return;
    creatorState.loading = true;
    const kpiEl = $("creator-kpi-grid");
    const listEl = $("creator-works-list");
    if (kpiEl) kpiEl.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;opacity:.7;">正在统计作品动态数据...</div>`;
    try {
      let data = null;
      const qUrl = `/api/v1/creator/analytics?range=${encodeURIComponent(creatorState.range)}&channel=${encodeURIComponent(creatorState.channel || "all")}`;
      if (window.ToviApiJson) {
        const res = await window.ToviApiJson(qUrl);
        data = res && res.data;
      } else {
        const resp = await fetch(qUrl, {
          headers: getAuthHeaders()
        });
        data = await resp.json();
      }
      if (!data || !data.ok) {
        if (kpiEl) kpiEl.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;">${esc((data && data.error) || "请先绑定手表后查看创作者数据")}</div>`;
        return;
      }
      creatorState.data = data;
      const bd = data.breakdown || {};
      const bdEl = $("creator-breakdown-bar");
      if (bdEl) {
        const CAT_LABELS = { dial: "表盘", font: "字体", icon: "图标", wallpaper: "壁纸", headframe: "头像框", combo: "整套", personalbg: "个人背景", theme: "主题" };
        const catBadges = Object.entries(bd.themeCategories || {}).map(([k, v]) => `<span class="tag-pill-btn" style="pointer-events:none;">${esc(CAT_LABELS[k] || k)} ${v}</span>`).join("");
        bdEl.innerHTML = `
          <span class="tag-pill-btn active" style="pointer-events:none;">全部作品 ${bd.totalWorks || 0}</span>
          <span class="tag-pill-btn" style="pointer-events:none;">个性主题 ${bd.themeCount || 0}（下载 ${bd.themeDownloads || 0} · 赞 ${bd.themeLikes || 0}）</span>
          <span class="tag-pill-btn" style="pointer-events:none;">RPK 快应用 ${bd.rpkCount || 0}（下载 ${bd.rpkDownloads || 0} · 赞 ${bd.rpkLikes || 0}）</span>
          ${catBadges}
        `;
      }
      const tot = data.totals || {};
      const per = data.periodTotals || {};
      const rangeLbl = data.rangeDays === 30 ? "近30天" : "近7天";
      if ($("creator-chart-sub")) {
        $("creator-chart-sub").textContent = `${rangeLbl}累计：浏览 ${per.views || 0} · 下载 ${per.downloads || 0} · 点赞 ${per.likes || 0} · 评论 ${per.comments || 0} · 催更 ${per.urges || 0}`;
      }
      const cards = [
        { lbl: "总催更人次", val: tot.urges || 0, sub: `${rangeLbl} +${per.urges || 0}`, accent: "#F59E0B" },
        { lbl: "作品总浏览", val: tot.views || 0, sub: `${rangeLbl} +${per.views || 0}`, accent: "#3B82F6" },
        { lbl: "累计下载推送", val: tot.downloads || 0, sub: `${rangeLbl} +${per.downloads || 0}`, accent: "#10B981" },
        { lbl: "累计获赞", val: tot.likes || 0, sub: `${rangeLbl} +${per.likes || 0}`, accent: "#EC4899" },
        { lbl: "累计评论数", val: tot.comments || 0, sub: `${rangeLbl} +${per.comments || 0}`, accent: "#8B5CF6" },
        { lbl: "综合评分", val: tot.ratingCount > 0 ? `${Number(tot.ratingAvg || 0).toFixed(1)} 分` : "暂无", sub: `共 ${tot.ratingCount || 0} 人评分 · ${data.worksCount || 0} 款作品`, accent: "#D84326" }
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
        $("creator-works-sub").textContent = `共统计 ${works.length} 款作品（含个性主题与 RPK 快应用），点击可查看详情或复制作品 ID`;
      }
      if (listEl) {
        if (!works.length) {
          listEl.innerHTML = `<div style="padding:26px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">你还没有发布过公开作品，快去「创作工坊」或「上传校验」发布第一款作品吧！</div>`;
        } else {
          listEl.innerHTML = works.map((w) => `
            <div class="creator-work-row" data-wid="${esc(w.id)}">
              <img class="creator-work-thumb" src="${esc(w.thumbUrl || "/assets/logo_128.png")}" alt="" />
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span style="font-size:14px;font-weight:700;">${esc(w.name)}</span>
                  <span class="creator-ch-pill">${w.store === "rpk" ? "RPK 应用" : "个性主题"}</span>
                  <button type="button" class="creator-id-chip" data-copy-id="${esc(w.id)}" title="点击复制作品 ID">ID: ${esc(w.id)}</button>
                </div>
                <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">
                  <span>热度 <b>${Number(w.hotScore || 0)}</b></span>
                  <span>评分 <b>${w.ratingCount > 0 ? `${Number(w.ratingAvg).toFixed(1)}分(${w.ratingCount})` : "暂无"}</b></span>
                  <span>下载 <b>${w.downloads}</b></span>
                  <span>浏览 <b>${w.views}</b></span>
                </div>
              </div>
              <div class="creator-work-badges">
                <span class="cw-badge urge" title="累计催更">催更 ${w.urges}</span>
                <span class="cw-badge like" title="累计获赞">赞 ${w.likes}</span>
                <span class="cw-badge cmt" title="累计评论">评 ${w.comments}</span>
              </div>
            </div>
          `).join("");

          listEl.querySelectorAll(".creator-id-chip").forEach((btn) => {
            btn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              const id = btn.dataset.copyId || "";
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(id).then(() => snack(`已复制作品 ID：${id}`)).catch(() => snack(`作品 ID：${id}`));
              } else {
                snack(`作品 ID：${id}`);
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
      if (kpiEl) kpiEl.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;">数据加载失败，请稍后重试</div>`;
    } finally {
      creatorState.loading = false;
    }
  }

  // ==================== 2. NovaStore Partner Ad (Web) ====================
  let novaMeta = null;

  async function initNovaStoreAd() {
    if (sessionStorage.getItem(SS_NOVA_DISMISSED) === "1") return;
    try {
      const resp = await fetch("/api/v1/partner/novastore");
      const data = await resp.json();
      if (!data || !data.ok || !data.partner) return;
      novaMeta = data.partner;
    } catch (_) {
      return;
    }
    const host = document.querySelector(".main-container") || document.querySelector("#app-shell mdui-layout-main") || document.querySelector(".main-shell") || ($("view-lobby") && $("view-lobby").parentElement);
    if (!host || $("tovi-novastore-banner")) return;

    const banner = document.createElement("div");
    banner.id = "tovi-novastore-banner";
    banner.className = "nova-partner-banner";
    banner.innerHTML = `
      <img class="nova-banner-logo" src="${esc(novaMeta.logoUrl)}" alt="NovaStore" />
      <div class="nova-banner-mid">
        <div class="nova-banner-top">
          <span class="nova-banner-title">NovaStore · 合作快应用商店</span>
          <span class="nova-ad-pill">生态合作</span>
          <span class="nova-author-mini">
            <img src="${esc(novaMeta.authorAvatar)}" alt="${esc(novaMeta.author)}" />
            <span>作者：${esc(novaMeta.author)}</span>
          </span>
        </div>
        <div class="nova-banner-desc">${esc(novaMeta.tagline)} · v${esc(novaMeta.versionName)} · 点击了解详情或直达官网</div>
      </div>
      <div class="nova-banner-actions">
        <mdui-button id="nova-open-detail-btn" variant="tonal" size="small">查看详情</mdui-button>
        <button type="button" id="nova-dismiss-btn" class="nova-close-btn" title="本次浏览关闭提示">×</button>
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
          <span>NovaStore · 生态合作伙伴详情</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:14px;width:100%;min-width:0;max-width:520px;">
          <div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:rgb(var(--mdui-color-surface-container));">
            <img src="${esc(novaMeta.authorAvatar)}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid rgb(var(--mdui-color-primary));" alt="${esc(novaMeta.author)}" />
            <div>
              <div style="font-size:14px;font-weight:700;">开发者：${esc(novaMeta.author)}</div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">包名：${esc(novaMeta.packageName)} · 版本 v${esc(novaMeta.versionName)} · ${Number(novaMeta.sizeKb || 124)} KB</div>
            </div>
          </div>
          <p style="margin:0;font-size:13.5px;line-height:1.65;color:rgb(var(--mdui-color-on-surface));">${esc(novaMeta.desc)}</p>
          <div style="font-size:12.5px;padding:10px 12px;border-radius:10px;background:rgb(var(--mdui-color-surface-container-low));color:rgb(var(--mdui-color-on-surface-variant));">
            官网地址：<a href="${esc(novaMeta.website)}" target="_blank" rel="noopener noreferrer" style="color:rgb(var(--mdui-color-primary));font-weight:700;">${esc(novaMeta.website)}</a><br/>
            在手表端 Tovi Play 的「设置 → 合作伙伴推荐」中亦可直接检测安装状态，已安装可一键启动，未安装可调用 4 种安装器完成安装。
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
            <mdui-button variant="outlined" href="${esc(novaMeta.rpkUrl)}" target="_blank">下载 NovaStore (.rpk)</mdui-button>
            <mdui-button variant="filled" href="${esc(novaMeta.website)}" target="_blank" rel="noopener noreferrer">访问 NovaRpkStore 官网</mdui-button>
          </div>
        </div>
        <mdui-button slot="action" variant="text" id="nova-dlg-close">关闭</mdui-button>
      `;
      document.body.appendChild(dlg);
      $("nova-dlg-close").addEventListener("click", () => { dlg.open = false; });
    }
    dlg.open = true;
    if (window.ToviI18n) window.ToviI18n.refresh();
  }

  // ==================== 3. Real Expanded Web Settings ====================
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
      { id: "set-v5-ephemeral-card", panel: "v5_ephemeral", icon: "upload", title: "手表临时闪传（30 分钟阅后即焚）", desc: "仅本人绑定账号可见 · 接收手表文件工作台闪传，到期自动永久粉碎，高危目录需 5 分钟授权码" },
      { id: "set-v5-lang-card", panel: "v5_lang", icon: "palette", title: "语言、阅读舒适度与快捷键", desc: "5 国语言实时切换（含全站内容译文）、护眼字号缩放与键盘快捷导航" },
      { id: "set-v5-notif-card", panel: "v5_notif", icon: "bell", title: "通知细分偏好与创作者面板", desc: "按需过滤点赞/评论/催更/评分消息提醒，一键直达创作者流量分析面板" },
      { id: "set-v5-minor-card", panel: "v5_minor", icon: "shield_check", title: "未成年人保护与安全巡逻公示", desc: "儿童智能手表合规保护机制、安全巡逻规范与违规举报/申诉入口" }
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
        <mdui-button id="tp-v5-set-back" variant="tonal" size="small">&lt; 返回设置中心</mdui-button>
        <div>
          <div id="tp-v5-set-title" style="font-size:15px;font-weight:700;"></div>
          <div id="tp-v5-set-desc" style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));"></div>
        </div>
      </div>

      <div id="v5-pane-v5_ephemeral" class="surface-panel hidden" style="padding:18px 20px;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:15px;font-weight:700;">手表临时闪传收件箱（仅本人账号可见）</div>
            <div id="v5-eph-quota" style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;">单文件上限 15MB · 满 30 分钟自动永久物理粉碎 · 高危目录需输入手表 5 分钟一次性授权码</div>
          </div>
          <mdui-button id="v5-eph-refresh" variant="tonal" size="small">刷新列表</mdui-button>
        </div>
        <div id="v5-eph-list" style="display:flex;flex-direction:column;gap:10px;">
          <div style="padding:20px;text-align:center;opacity:.65;font-size:13px;">点击刷新查看来自手表「文件工作台」的临时闪传文件</div>
        </div>
      </div>

      <div id="v5-pane-v5_lang" class="surface-panel hidden" style="padding:18px 20px;gap:16px;">
        <div style="font-size:15px;font-weight:700;">全站语言选择（支持静态界面、协议与作品/评论实时译文）</div>
        <div id="v5-lang-btn-grid" style="display:flex;gap:10px;flex-wrap:wrap;"></div>
        <div style="border-top:1px solid rgba(128,128,128,.16);padding-top:14px;">
          <div style="font-size:14px;font-weight:700;margin-bottom:8px;">网页阅读字号与动效偏好</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <mdui-segmented-button-group id="v5-font-scale-seg" selects="single" value="${esc(getReadPrefs().fontScale)}">
              <mdui-segmented-button value="std">标准字号</mdui-segmented-button>
              <mdui-segmented-button value="relaxed">宽松阅读</mdui-segmented-button>
              <mdui-segmented-button value="large">大字护眼</mdui-segmented-button>
            </mdui-segmented-button-group>
            <mdui-checkbox id="v5-reduced-motion-chk">减少页面过渡动画（流畅省电）</mdui-checkbox>
            <mdui-checkbox id="v5-shortcuts-chk">启用桌面键盘快捷键（/ 搜资源、Esc 关弹窗）</mdui-checkbox>
          </div>
        </div>
      </div>

      <div id="v5-pane-v5_notif" class="surface-panel hidden" style="padding:18px 20px;gap:14px;">
        <div style="font-size:15px;font-weight:700;">消息中心展示偏好（即时生效）</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <mdui-checkbox id="v5-np-like">接收并高亮「作品获赞」互动提醒</mdui-checkbox>
          <mdui-checkbox id="v5-np-comment">接收并高亮「新评论与二级回复」提醒</mdui-checkbox>
          <mdui-checkbox id="v5-np-urge">接收并高亮「表友催更」专项提醒</mdui-checkbox>
          <mdui-checkbox id="v5-np-rate">接收并高亮「作品星级评分」提醒</mdui-checkbox>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
          <mdui-button id="v5-open-creator-from-set" variant="filled">打开创作者数据面板</mdui-button>
          <mdui-button id="v5-open-nova-from-set" variant="tonal">查看 NovaStore 合作详情</mdui-button>
        </div>
      </div>

      <div id="v5-pane-v5_minor" class="surface-panel hidden" style="padding:18px 20px;gap:12px;">
        <div style="font-size:15px;font-weight:700;">未成年人保护与社区安全巡逻公示</div>
        <div id="v5-minor-body" style="font-size:13.5px;line-height:1.7;color:rgb(var(--mdui-color-on-surface-variant));">正在加载合规公示...</div>
      </div>
    `;
    host.appendChild(panesWrap);
    mountToviIcons(host);

    $("tp-v5-set-back").addEventListener("click", () => {
      panesWrap.classList.add("hidden");
      const hub = $("settings-l1-hub") || $("tp-settings-hub");
      if (hub) hub.classList.remove("hidden");
    });

    // Wire language buttons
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
          snack(`已切换语言：${b.textContent.trim()}`);
        });
      });
    }

    // Wire reading prefs
    const rp = getReadPrefs();
    const rmChk = $("v5-reduced-motion-chk");
    const scChk = $("v5-shortcuts-chk");
    if (rmChk) rmChk.checked = !!rp.reducedMotion;
    if (scChk) scChk.checked = rp.shortcuts !== false;
    const saveRp = () => {
      const next = {
        fontScale: ($("v5-font-scale-seg") && $("v5-font-scale-seg").value) || "std",
        reducedMotion: !!(rmChk && rmChk.checked),
        shortcuts: !(scChk && !scChk.checked)
      };
      localStorage.setItem(LS_READ_PREFS, JSON.stringify(next));
      applyReadPrefs();
      snack("阅读与交互偏好已保存");
    };
    if ($("v5-font-scale-seg")) $("v5-font-scale-seg").addEventListener("change", saveRp);
    if (rmChk) rmChk.addEventListener("change", saveRp);
    if (scChk) scChk.addEventListener("change", saveRp);

    // Wire notification prefs
    const np = getNotifPrefs();
    ["like", "comment", "urge", "rate"].forEach((k) => {
      const el = $("v5-np-" + k);
      if (!el) return;
      el.checked = np[k] !== false;
      el.addEventListener("change", () => {
        const cur = getNotifPrefs();
        cur[k] = !!el.checked;
        localStorage.setItem(LS_NOTIF_PREFS, JSON.stringify(cur));
        snack("通知偏好已更新");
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
      <span slot="headline">高危目录文件 · 一次性授权码验证</span>
      <div style="display:flex;flex-direction:column;gap:12px;min-width:260px;max-width:420px;">
        <div id="v5-eph-auth-desc" style="font-size:13px;line-height:1.6;color:rgb(var(--mdui-color-on-surface-variant));"></div>
        <mdui-text-field id="v5-eph-auth-inp" variant="outlined" label="输入手表端显示的 6 位一次性授权码" maxlength="10" placeholder="例如：A7K9P2"></mdui-text-field>
        <div id="v5-eph-auth-err" style="font-size:12px;color:#EF4444;min-height:16px;"></div>
      </div>
      <mdui-button slot="action" variant="text" id="v5-eph-auth-cancel">取消</mdui-button>
      <mdui-button slot="action" variant="filled" id="v5-eph-auth-go">验证并下载</mdui-button>
    `;
    document.body.appendChild(d1);

    const d2 = document.createElement("mdui-dialog");
    d2.id = "v5-eph-prev-dlg";
    d2.setAttribute("close-on-overlay-click", "");
    d2.innerHTML = `
      <span slot="headline" id="v5-eph-prev-title">文件在线预览</span>
      <div id="v5-eph-prev-body" style="max-width:720px;max-height:62vh;overflow:auto;"></div>
      <mdui-button slot="action" variant="text" id="v5-eph-prev-close">关闭</mdui-button>
    `;
    document.body.appendChild(d2);
    $("v5-eph-prev-close").addEventListener("click", () => { d2.open = false; });
    $("v5-eph-auth-cancel").addEventListener("click", () => { d1.open = false; });
  }

  function promptSensitiveDownload(item) {
    ensureEphModals();
    const dlg = $("v5-eph-auth-dlg");
    const inp = $("v5-eph-auth-inp");
    const err = $("v5-eph-auth-err");
    const desc = $("v5-eph-auth-desc");
    if (desc) {
      desc.innerHTML = `<b>${esc(item.filename)}</b> 来自受控/高危路径（${esc(item.sensitiveReason || "系统目录")}）。<br/>请输入手表上传完成时展示的 6 位一次性授权码（<b>5 分钟内有效，用后即焚</b>）。`;
    }
    if (inp) inp.value = "";
    if (err) err.textContent = "";
    const btn = $("v5-eph-auth-go");
    btn.onclick = async () => {
      const code = String((inp && inp.value) || "").trim().toUpperCase();
      if (!code) {
        if (err) err.textContent = "请输入 6 位授权码";
        return;
      }
      btn.loading = true;
      if (err) err.textContent = "";
      try {
        const ok = await downloadEphemeralFile(item, code, (msg) => { if (err) err.textContent = msg; });
        if (ok) {
          dlg.open = false;
          loadEphemeralInbox();
        }
      } finally {
        btn.loading = false;
      }
    };
    dlg.open = true;
  }

  async function downloadEphemeralFile(item, authCode, onErr) {
    const hdr = getAuthHeaders();
    if (authCode) hdr["X-Ephemeral-Auth-Code"] = authCode;
    const r = await fetch(`/api/v1/ephemeral/${encodeURIComponent(item.fileId)}/download`, { headers: hdr });
    if (!r.ok) {
      let msg = `下载失败 (${r.status})`;
      try { const j = await r.json(); if (j && j.error) msg = j.error; } catch (_) {}
      if (onErr) onErr(msg); else snack(msg);
      return false;
    }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.filename || "watch_file.bin";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { URL.revokeObjectURL(url); a.remove(); } catch (_) {} }, 1500);
    snack(`已开始下载：${item.filename}`);
    return true;
  }

  async function previewEphemeralFile(item) {
    ensureEphModals();
    const dlg = $("v5-eph-prev-dlg");
    const title = $("v5-eph-prev-title");
    const body = $("v5-eph-prev-body");
    if (title) title.textContent = `预览：${item.filename}`;
    if (body) body.innerHTML = `<div style="padding:20px;text-align:center;opacity:.7;">加载预览中...</div>`;
    dlg.open = true;
    try {
      const r = await fetch(`/api/v1/ephemeral/${encodeURIComponent(item.fileId)}/preview`, { headers: getAuthHeaders() });
      if (!r.ok) {
        let msg = `预览失败 (${r.status})`;
        try { const j = await r.json(); if (j && j.error) msg = j.error; } catch (_) {}
        if (body) body.innerHTML = `<div style="padding:16px;color:#EF4444;">${esc(msg)}</div>`;
        return;
      }
      const ct = String(r.headers.get("Content-Type") || "");
      if (ct.indexOf("application/json") >= 0) {
        const d = await r.json();
        if (body) body.innerHTML = `<pre style="margin:0;padding:12px;border-radius:10px;background:rgba(128,128,128,.12);font-size:12.5px;line-height:1.55;white-space:pre-wrap;word-break:break-all;">${esc(d.text || "")}</pre>`;
      } else {
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        if (body) body.innerHTML = `<img src="${url}" style="max-width:100%;max-height:58vh;border-radius:10px;display:block;margin:0 auto;" />`;
      }
    } catch (e) {
      if (body) body.innerHTML = `<div style="padding:16px;color:#EF4444;">预览加载异常</div>`;
    }
  }

  function renderEphemeralRows() {
    const box = $("v5-eph-list");
    if (!box) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const alive = _ephItems.filter((it) => (it.expiresAt - nowSec) > 0);
    if (!alive.length) {
      box.innerHTML = `<div style="padding:22px;text-align:center;opacity:.65;font-size:13px;">当前没有生效中的手表闪传文件。<br/>在手表进入「设置 → 文件工作台」，长按任意文件或文件夹选择「闪传到官网」即可在此领取。</div>`;
      return;
    }
    box.innerHTML = alive.map((it) => {
      const rem = Math.max(0, it.expiresAt - nowSec);
      const authRem = it.isSensitive ? Math.max(0, (it.authCodeExpiresAt || (it.createdAt + 300)) - nowSec) : 0;
      const urgent = rem <= 180;
      const sensBadge = it.isSensitive
        ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;background:rgba(239,68,68,.16);color:#EF4444;">高危受控 · ${it.authCodeUsed ? "授权码已使用" : (authRem > 0 ? ("授权码余 " + fmtEphClock(authRem)) : "授权码已过期")}</span>`
        : `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600;background:rgba(16,185,129,.14);color:#10B981;">本人私密直取</span>`;
      const prevBtn = (!it.isSensitive && it.previewKind)
        ? `<mdui-button class="v5-eph-prev-btn" data-fid="${esc(it.fileId)}" variant="tonal" size="small">预览</mdui-button>`
        : "";
      const dlDisabled = it.isSensitive && (it.authCodeUsed || it.authCodeLocked || authRem <= 0);
      return `
        <div class="surface-panel" style="padding:12px 14px;gap:10px;border:1px solid ${it.isSensitive ? "rgba(239,68,68,.35)" : "rgba(128,128,128,.18)"};border-radius:14px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:14px;font-weight:700;word-break:break-all;">${esc(it.filename)}</div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;word-break:break-all;">
                ${fmtEphBytes(it.sizeBytes)}${it.sourcePath ? (" · 来源：" + esc(it.sourcePath)) : ""}
              </div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;">
                ${sensBadge}
                <span class="v5-eph-cd" data-exp="${it.expiresAt}" style="font-size:11.5px;font-weight:700;color:${urgent ? "#F59E0B" : "rgb(var(--mdui-color-primary))"};">剩余 ${fmtEphClock(rem)} 后物理粉碎</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              ${prevBtn}
              <mdui-button class="v5-eph-dl-btn" data-fid="${esc(it.fileId)}" variant="filled" size="small" ${dlDisabled ? "disabled" : ""}>${it.isSensitive ? "输码下载" : "下载"}</mdui-button>
              <mdui-button class="v5-eph-del-btn" data-fid="${esc(it.fileId)}" variant="text" size="small" style="color:#EF4444;">立即销毁</mdui-button>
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
      b.onclick = async () => {
        const fid = b.dataset.fid;
        const r = await fetch(`/api/v1/ephemeral/${encodeURIComponent(fid)}`, { method: "DELETE", headers: getAuthHeaders() });
        if (r.ok) {
          snack("文件已立即永久粉碎");
          loadEphemeralInbox();
        } else {
          snack("销毁失败，请重试");
        }
      };
    });
  }

  async function loadEphemeralInbox() {
    const box = $("v5-eph-list");
    const qEl = $("v5-eph-quota");
    const hdr = getAuthHeaders();
    if (!hdr["X-Watch-Token"]) {
      if (box) box.innerHTML = `<div style="padding:20px;text-align:center;color:#F59E0B;font-size:13px;">请先在官网登录并绑定你的手表账号，才能查看本人专属的 30 分钟临时闪传文件。</div>`;
      return;
    }
    if (box) box.innerHTML = `<div style="padding:18px;text-align:center;opacity:.65;font-size:13px;">正在同步手表临时闪传列表...</div>`;
    try {
      const r = await fetch("/api/v1/ephemeral/list", { headers: hdr });
      const d = await r.json();
      if (!r.ok || !d || !d.ok) {
        if (box) box.innerHTML = `<div style="padding:18px;text-align:center;color:#EF4444;font-size:13px;">${esc((d && d.error) || "获取失败，请确认已登录")}</div>`;
        return;
      }
      const skew = Math.floor(Date.now() / 1000) - Number(d.serverTime || Math.floor(Date.now() / 1000));
      _ephItems = (d.items || []).map((x) => Object.assign({}, x, {
        expiresAt: Number(x.expiresAt || 0) + skew,
        authCodeExpiresAt: x.isSensitive ? (Math.floor(Date.now() / 1000) + Number(x.authCodeRemainingSeconds || 0)) : 0
      }));
      if (qEl && d.quota) {
        qEl.textContent = `当前已存 ${d.quota.usedFiles}/${d.quota.maxFiles} 个文件 · 已用 ${fmtEphBytes(d.quota.usedBytes)} / 60 MB · 满 30 分钟自动永久粉碎`;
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
      }, 1000);
    } catch (_) {
      if (box) box.innerHTML = `<div style="padding:18px;text-align:center;color:#EF4444;font-size:13px;">网络异常，请稍后重试</div>`;
    }
  }

  async function openV5SettingsPane(panelId, title, desc) {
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
        const r = await fetch("/api/v1/minor-protection/status");
        const d = await r.json();
        if (d && d.ok && $("v5-minor-body")) {
          const items = (d.guards || []).map((g) => `<li>${esc(g)}</li>`).join("");
          $("v5-minor-body").innerHTML = `
            <p style="margin:0 0 8px 0;"><b>合规依据：</b>${esc(d.standard)}</p>
            <p style="margin:0 0 8px 0;"><b>巡逻守护：</b>${esc(d.patrolEngine)}</p>
            <ul style="margin:6px 0 0 18px;padding:0;display:flex;flex-direction:column;gap:6px;">${items}</ul>
          `;
        }
      } catch (_) {}
    }
    if (window.ToviI18n) window.ToviI18n.refresh();
  }

  function switchToCreatorView() {
    if (!window.ToviAppBridge || !window.ToviAppBridge.isAuthenticated || !window.ToviAppBridge.isAuthenticated()) {
      snack("请先绑定并登录手表账号");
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

  // ==================== 4. Playful Restrained Geek Easter Eggs ====================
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
    // 1) Console greeting
    try {
      console.log(
        "%c Tovi Play v5.0.0 %c Smart Watch Theme & QuickApp Store ",
        "background:#D84326;color:#fff;font-weight:700;padding:3px 8px;border-radius:4px 0 0 4px;",
        "background:#1E293B;color:#5AD5C0;font-weight:600;padding:3px 8px;border-radius:0 4px 4px 0;"
      );
    } catch (_) {}

    // 2) 7x Logo Tap -> Pixel Matrix Rain
    let tapCount = 0, tapTimer = null;
    const brand = document.querySelector(".topbar-brand");
    if (brand) {
      brand.style.cursor = "pointer";
      brand.addEventListener("click", () => {
        tapCount++;
        clearTimeout(tapTimer);
        tapTimer = setTimeout(() => { tapCount = 0; }, 1600);
        if (tapCount === 7) {
          tapCount = 0;
          triggerPixelWatchConfetti();
          snack("发现彩蛋 · Tovi Play 像素时钟雨已绽放！");
        }
      });
    }

    // 3) Konami Code -> Explorer Badge + Keyboard Shortcuts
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
          snack("解锁隐藏彩蛋：Tovi Play v5.0 极客探索者徽章！");
          renderAboutExplorerBadge();
        }
      } else {
        kIdx = 0;
      }

      // Useful keyboard shortcut: '/' focuses active search bar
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

    // 4) Secret Search Keyword Easter Egg (non-intrusive playful card)
    const bindSearchEgg = (elId) => {
      const el = $(elId);
      if (!el || el._eggBound) return;
      el._eggBound = true;
      el.addEventListener("input", () => {
        const q = String(el.value || "").trim().toLowerCase();
        const eggs = {
          "tovi5": "Tovi Play v5.0.0 里程碑版本 · 感谢每一位创作者与表友的一路同行！",
          "42": "生命、宇宙以及手表表盘的终极答案是：42（和一颗续航满格的电池）。",
          "彩蛋": "提示：试试连续点击左上角 Tovi Play 图标 7 次，或在页面输入经典方向键秘籍 ↑↑↓↓←→←→BA！",
          "novastore": "生态伙伴彩蛋：NovaStore 由独立开发者小猪倾心打造，欢迎访问 rtos.xnn.lol！"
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
      sp.textContent = "v5.0 极客探索者";
      verEl.parentElement && verEl.parentElement.appendChild(sp);
    }
  }

  function init() {
    applyReadPrefs();
    ensureCreatorViewDom();
    enhanceSettingsHub();
    initNovaStoreAd();
    initEasterEggsAndShortcuts();

    // Hook nav-rail change for 'creator' view
    const rail = $("nav-rail");
    if (rail) {
      rail.addEventListener("change", () => {
        if (rail.value === "creator") {
          switchToCreatorView();
        }
      });
    }

    // Add mobile/desktop quick Creator Dashboard button inside Lobby actions strip
    const lobbyRankBtn = $("lobby-go-rank");
    if (lobbyRankBtn && lobbyRankBtn.parentElement && !$("lobby-go-creator")) {
      const cbtn = document.createElement("mdui-button");
      cbtn.id = "lobby-go-creator";
      cbtn.setAttribute("variant", "outlined");
      cbtn.textContent = "创作者面板";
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
