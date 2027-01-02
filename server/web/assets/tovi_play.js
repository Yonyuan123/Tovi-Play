/* Tovi Play Web & Mobile Dual-Store, 10-Image Lightbox Gallery, RPK Upload/Update, Terms & L2 Settings */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const LS_STORE_MODE = "tovi_play_store_mode_v1";
  const LS_TP_PREFS = "tovi_play_prefs_v2";

  function loadTpPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_TP_PREFS) || "{}");
      return {
        bootMode: raw.bootMode || "last",
        fontScale: String(raw.fontScale || "100"),
        compatDefault: !!raw.compatDefault,
        pushScope: raw.pushScope === "all" ? "all" : "active",
      };
    } catch (e) {
      return { bootMode: "last", fontScale: "100", compatDefault: false, pushScope: "active" };
    }
  }

  function applyTpPrefsLive() {
    const p = loadTpPrefs();
    const scale = Number(p.fontScale) || 100;
    document.documentElement.style.fontSize = (scale === 100 ? "" : scale + "%");
    if ($("lobby-compat-switch") && p.compatDefault && !$("lobby-compat-switch").checked) {
      $("lobby-compat-switch").checked = true;
    }
  }

  const _initPrefs = loadTpPrefs();
  let _lsMode = "theme";
  try { _lsMode = localStorage.getItem(LS_STORE_MODE) === "rpk" ? "rpk" : "theme"; } catch (_) {}
  const _bootStore = _initPrefs.bootMode === "rpk" ? "rpk" : (_initPrefs.bootMode === "theme" ? "theme" : _lsMode);

  const tpState = {
    storeMode: _bootStore,
    rpkCat: "all",
    rpkSort: "default",
    rpkPrice: "all",
    rpkQuery: "",
    rpkPage: 1,
    rpkTotalPages: 1,
    rpkFile: null,
    rpkInspect: null,
    rpkPreviews: [], // [{ file, url }] max 10, drag-sortable
    dragIdx: -1,
    termsData: null,
    termsAccepted: false,
    // Lightbox state
    lbImages: [],
    lbIdx: 0,
    lbScale: 1,
    lbPanX: 0,
    lbPanY: 0,
    lbDragging: false,
    lbStartX: 0,
    lbStartY: 0,
    lbOrigPanX: 0,
    lbOrigPanY: 0,
    lbLastTap: 0,
    // Active detail RPK
    curRpk: null,
    // Update existing work state
    updKind: "rpk", // "rpk" | "theme"
    updTargetId: "",
    updFile: null,
    updPreviews: [],
    myPubRpks: [],
    myPubThemes: [],
    // Level-2 settings state
    settingsInSubpage: false,
  };

  function bridge() {
    return window.ToviAppBridge || {};
  }

  function snack(msg) {
    const b = bridge();
    if (b.snack) b.snack(msg);
    else if (window.mdui && window.mdui.snackbar) window.mdui.snackbar({ message: String(msg || "") });
  }

  function mountIcons(root) {
    if (window.ToviIcons && typeof window.ToviIcons.mount === "function") {
      window.ToviIcons.mount(root || document);
    }
  }

  function authHeaders() {
    const b = bridge();
    const h = {};
    const tok = b.getActiveToken ? b.getActiveToken() : "";
    const aw = b.getActiveWatch ? b.getActiveWatch() : null;
    if (tok) h["X-Watch-Token"] = tok;
    if (aw && aw.sessionToken) h["X-Web-Session"] = aw.sessionToken;
    return h;
  }

  async function apiJson(url, opts) {
    const b = bridge();
    if (b.apiJson) return b.apiJson(url, opts);
    const headers = Object.assign({}, authHeaders(), (opts && opts.headers) || {});
    const res = await fetch(url, Object.assign({}, opts || {}, { headers }));
    const data = await res.json().catch(() => ({ ok: false, error: "响应解析失败" }));
    return { status: res.status, data };
  }

  function fmtSize(bytes) {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " MB";
    return Math.max(1, Math.round(n / 1024)) + " KB";
  }

  // ==================== 1. Dual-Store Mode Switcher (Theme <-> RPK Apps) ====================
  function applyStoreMode(mode, loadNow) {
    const m = mode === "rpk" ? "rpk" : "theme";
    tpState.storeMode = m;
    try { localStorage.setItem(LS_STORE_MODE, m); } catch (_) {}

    document.querySelectorAll(".tp-store-pill-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.storeMode === m);
    });

    const themePane = $("lobby-theme-pane");
    const rpkPane = $("lobby-rpk-pane");
    if (themePane) themePane.classList.toggle("hidden", m !== "theme");
    if (rpkPane) rpkPane.classList.toggle("hidden", m !== "rpk");

    const titleEl = $("lobby-main-title");
    const subEl = $("lobby-main-sub");
    if (titleEl) titleEl.textContent = m === "rpk" ? "RPK 快应用商店" : "个性主题大厅";
    if (subEl) {
      subEl.textContent = m === "rpk"
        ? "经静态扫描、AI 安全预检与人工核验的手表快应用，支持 4 种安装方式与多机型实测参考"
        : "原厂精选表盘、桌面图标、全局中文字体与社区作品，支持一键推送至绑定手表";
    }
    const diyBtn = $("lobby-go-diy");
    if (diyBtn) diyBtn.classList.toggle("hidden", m === "rpk");

    if (loadNow && m === "rpk" && bridge().isAuthenticated && bridge().isAuthenticated()) {
      loadRpkCatalog();
    }
  }

  // ==================== 2. RPK Catalog Lobby ====================
  const RPK_CAT_TABS = [
    { id: "all", label: "全部推荐" },
    { id: "featured", label: "装机必备" },
    { id: "fav", label: "我的收藏" },
    { id: "tool", label: "工具实用" },
    { id: "social", label: "社交通讯" },
    { id: "study", label: "学习阅读" },
    { id: "game", label: "休闲游戏" },
    { id: "media", label: "影音娱乐" },
    { id: "system", label: "系统增强" },
  ];

  function renderRpkCatChips(counts) {
    const box = $("rpk-lobby-cats");
    if (!box) return;
    const c = counts || {};
    const catHtml = RPK_CAT_TABS.map((t) => {
      const cnt = (t.id !== "fav" && typeof c[t.id] === "number") ? ` (${c[t.id]})` : "";
      return `<mdui-chip selectable ${tpState.rpkCat === t.id ? "selected" : ""} data-rpk-cat="${t.id}">${esc(t.label)}${cnt}</mdui-chip>`;
    }).join("");
    const priceHtml = [
      { id: "free", label: "免费作品" },
      { id: "paid", label: "付费作品" },
    ].map((pf) => `<mdui-chip selectable ${tpState.rpkPrice === pf.id ? "selected" : ""} data-rpk-price="${pf.id}">${esc(pf.label)}</mdui-chip>`).join("");
    box.innerHTML = catHtml + priceHtml;
    box.querySelectorAll("mdui-chip[data-rpk-cat]").forEach((ch) => {
      ch.addEventListener("click", () => {
        tpState.rpkCat = ch.dataset.rpkCat || "all";
        tpState.rpkPage = 1;
        loadRpkCatalog();
      });
    });
    box.querySelectorAll("mdui-chip[data-rpk-price]").forEach((ch) => {
      ch.addEventListener("click", () => {
        const pv = ch.dataset.rpkPrice || "all";
        tpState.rpkPrice = (tpState.rpkPrice === pv) ? "all" : pv;
        tpState.rpkPage = 1;
        loadRpkCatalog();
      });
    });
  }

  function createRpkCard(app) {
    if (bridge().createResourceCard) {
      return bridge().createResourceCard(app);
    }
    const card = document.createElement("div");
    card.className = "res-card";
    card.innerHTML = `<div class="res-body"><div class="res-title">${esc(app.name)}</div></div>`;
    card.addEventListener("click", () => openRpkDetail(app.id));
    return card;
  }

  async function loadRpkCatalog() {
    if (!bridge().isAuthenticated || !bridge().isAuthenticated()) return;
    const grid = $("rpk-lobby-grid");
    if (!grid) return;
    grid.innerHTML = `<div class="tp-empty-box">正在加载应用列表...</div>`;
    const qs = new URLSearchParams({
      category: tpState.rpkCat,
      sort: tpState.rpkSort,
      price: tpState.rpkPrice || "all",
      q: tpState.rpkQuery,
      page: String(tpState.rpkPage),
      pageSize: "18",
    });
    const { data } = await apiJson(`/api/v1/rpk/catalog?${qs.toString()}`);
    if (!data || !data.ok) {
      grid.innerHTML = `<div class="tp-empty-box">${esc((data && data.error) || "加载失败")}</div>`;
      return;
    }
    renderRpkCatChips(data.counts);
    tpState.rpkTotalPages = data.totalPages || 1;
    const list = data.items || [];
    grid.innerHTML = "";
    if (!list.length) {
      grid.innerHTML = `
        <div class="tp-empty-box">
          <div style="font-weight:700;font-size:15px;">当前分类暂无已上架 RPK 应用</div>
          <div style="font-size:13px;opacity:.75;margin-top:4px;">欢迎前往上传中心提交手表快应用，审核通过后即展示于此。</div>
          <mdui-button id="tp-empty-go-up" variant="filled" style="margin-top:12px;">上传首个 RPK 应用</mdui-button>
        </div>`;
      if ($("tp-empty-go-up")) {
        $("tp-empty-go-up").onclick = () => {
          if (bridge().switchView) bridge().switchView("upload");
          switchUploadTab("rpk");
        };
      }
    } else {
      list.forEach((a) => grid.appendChild(createRpkCard(a)));
    }
    const pager = $("rpk-lobby-pager");
    if (pager) {
      pager.classList.toggle("hidden", tpState.rpkTotalPages <= 1);
      if ($("rpk-page-info")) $("rpk-page-info").textContent = `第 ${tpState.rpkPage} / ${tpState.rpkTotalPages} 页（共 ${data.total || 0} 款）`;
      if ($("rpk-prev")) $("rpk-prev").disabled = tpState.rpkPage <= 1;
      if ($("rpk-next")) $("rpk-next").disabled = tpState.rpkPage >= tpState.rpkTotalPages;
    }
  }

  // ==================== 3. Pure Custom MD3 10-Image Lightbox (Click Zoom / DblClick Fullscreen / Swipe) ====================
  function updateLbTransform() {
    const img = $("tp-lb-img");
    if (!img) return;
    img.style.transform = `translate3d(${tpState.lbPanX}px, ${tpState.lbPanY}px, 0) scale(${tpState.lbScale})`;
    img.style.cursor = tpState.lbScale > 1 ? (tpState.lbDragging ? "grabbing" : "grab") : "zoom-in";
  }

  function showLbIndex(idx) {
    const total = tpState.lbImages.length;
    if (!total) return;
    tpState.lbIdx = ((idx % total) + total) % total;
    tpState.lbScale = 1;
    tpState.lbPanX = 0;
    tpState.lbPanY = 0;
    const item = tpState.lbImages[tpState.lbIdx];
    const url = typeof item === "string" ? item : (item.webUrl || item.watchUrl || "");
    const img = $("tp-lb-img");
    if (img) {
      img.src = url;
      updateLbTransform();
    }
    if ($("tp-lb-counter")) $("tp-lb-counter").textContent = `${tpState.lbIdx + 1} / ${total}`;
  }

  function openLightbox(images, startIdx) {
    if (!images || !images.length) return;
    tpState.lbImages = images;
    const el = $("tp-lightbox");
    if (!el) return;
    el.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    showLbIndex(Number(startIdx) || 0);
  }

  function closeLightbox() {
    const el = $("tp-lightbox");
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    if (el) el.classList.add("hidden");
    document.body.style.overflow = "";
  }

  function toggleLbZoom(forceFullscreen) {
    const el = $("tp-lightbox");
    if (tpState.lbScale > 1) {
      tpState.lbScale = 1;
      tpState.lbPanX = 0;
      tpState.lbPanY = 0;
      if (forceFullscreen && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } else {
      tpState.lbScale = forceFullscreen ? 2.1 : 1.7;
      tpState.lbPanX = 0;
      tpState.lbPanY = 0;
      if (forceFullscreen && el && el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen().catch(() => {});
      }
    }
    updateLbTransform();
  }

  function initLightboxEvents() {
    const lb = $("tp-lightbox");
    const stage = $("tp-lb-stage");
    const img = $("tp-lb-img");
    if (!lb || !stage || !img) return;

    $("tp-lb-close").onclick = closeLightbox;
    $("tp-lb-prev").onclick = (e) => { e.stopPropagation(); showLbIndex(tpState.lbIdx - 1); };
    $("tp-lb-next").onclick = (e) => { e.stopPropagation(); showLbIndex(tpState.lbIdx + 1); };
    $("tp-lb-zoom").onclick = (e) => { e.stopPropagation(); toggleLbZoom(false); };
    $("tp-lb-fs").onclick = (e) => { e.stopPropagation(); toggleLbZoom(true); };

    // Single click vs Double click zoom / fullscreen
    let clickTimer = null;
    img.addEventListener("click", (e) => {
      e.stopPropagation();
      if (tpState._justDragged) { tpState._justDragged = false; return; }
      const now = Date.now();
      if (now - tpState.lbLastTap < 280) {
        clearTimeout(clickTimer);
        tpState.lbLastTap = 0;
        toggleLbZoom(true);
      } else {
        tpState.lbLastTap = now;
        clickTimer = setTimeout(() => {
          toggleLbZoom(false);
        }, 290);
      }
    });

    // Mouse / touch drag for pan (when zoomed) or swipe (when 1x)
    function onPtrDown(cx, cy) {
      tpState.lbDragging = true;
      tpState._justDragged = false;
      tpState.lbStartX = cx;
      tpState.lbStartY = cy;
      tpState.lbOrigPanX = tpState.lbPanX;
      tpState.lbOrigPanY = tpState.lbPanY;
    }
    function onPtrMove(cx, cy) {
      if (!tpState.lbDragging) return;
      const dx = cx - tpState.lbStartX;
      const dy = cy - tpState.lbStartY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) tpState._justDragged = true;
      if (tpState.lbScale > 1) {
        tpState.lbPanX = Math.max(-420, Math.min(420, tpState.lbOrigPanX + dx));
        tpState.lbPanY = Math.max(-420, Math.min(420, tpState.lbOrigPanY + dy));
        updateLbTransform();
      }
    }
    function onPtrUp(cx) {
      if (!tpState.lbDragging) return;
      tpState.lbDragging = false;
      const dx = cx - tpState.lbStartX;
      if (tpState.lbScale <= 1 && Math.abs(dx) > 48) {
        showLbIndex(dx < 0 ? tpState.lbIdx + 1 : tpState.lbIdx - 1);
      }
    }

    stage.addEventListener("mousedown", (e) => { if (e.button === 0) onPtrDown(e.clientX, e.clientY); });
    window.addEventListener("mousemove", (e) => { if (tpState.lbDragging) onPtrMove(e.clientX, e.clientY); });
    window.addEventListener("mouseup", (e) => { if (tpState.lbDragging) onPtrUp(e.clientX); });
    stage.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) onPtrDown(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    stage.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1 && tpState.lbDragging) onPtrMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      const x = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientX : tpState.lbStartX;
      onPtrUp(x);
    });
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      tpState.lbScale = Math.max(1, Math.min(3.2, tpState.lbScale + (e.deltaY < 0 ? 0.25 : -0.25)));
      if (tpState.lbScale <= 1.02) { tpState.lbScale = 1; tpState.lbPanX = 0; tpState.lbPanY = 0; }
      updateLbTransform();
    }, { passive: false });

    document.addEventListener("keydown", (e) => {
      if (lb.classList.contains("hidden")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showLbIndex(tpState.lbIdx - 1);
      else if (e.key === "ArrowRight") showLbIndex(tpState.lbIdx + 1);
    });
  }

  // ==================== 4. Unified RPK Detail Modal (Delegates Directly to Theme Detail Engine) ====================
  function openRpkUpdateFlow(appId) {
    if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
      snack("请先绑定并登录手表账号");
      return;
    }
    if (bridge().switchView) bridge().switchView("upload");
    switchUploadTab("update");
    setTimeout(() => selectUpdateTarget("rpk", appId), 120);
  }

  async function openRpkDetail(appId) {
    if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
      snack("请先绑定并登录手表账号后再查看应用详情");
      return;
    }
    if (bridge().openItemDetail) {
      return bridge().openItemDetail(appId);
    }
    snack("详情组件正在初始化，请稍后重试");
  }

  // ==================== 5. Distribution Terms Reader ====================
  async function loadTermsStatus() {
    const { data } = await apiJson("/api/v1/terms/distribution");
    if (data && data.ok) {
      tpState.termsData = data.terms;
      tpState.termsAccepted = !!data.accepted;
      syncTermsCheckboxes();
    }
  }

  function syncTermsCheckboxes() {
    ["up-terms-check", "up-rpk-terms-check", "up-upd-terms-check"].forEach((id) => {
      const el = $(id);
      if (el && tpState.termsAccepted) el.checked = true;
    });
  }

  async function openTermsModal() {
    if (!tpState.termsData) await loadTermsStatus();
    const t = tpState.termsData;
    const dlg = $("dlg-terms-dist");
    const body = $("dlg-terms-body");
    if (!dlg || !body || !t) return;
    dlg.setAttribute("headline", t.title || "Tovi Play 主题与应用上传分发管理办法");
    body.innerHTML = `
      <div style="font-size:12.5px;opacity:.75;margin-bottom:10px;">版本：${esc(t.version)} · 更新日期：${esc(t.updatedAt)}</div>
      ${(t.sections || []).map((s) => `
        <div style="margin-bottom:14px;">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${esc(s.heading)}</div>
          <div style="font-size:13px;line-height:1.75;white-space:pre-wrap;">${esc(s.body)}</div>
        </div>`).join("")}
    `;
    dlg.open = true;
  }

  // ==================== 6. Upload Center Tabs (Theme / New RPK / Update Existing) ====================
  function switchUploadTab(tab) {
    const t = ["theme", "rpk", "update"].includes(tab) ? tab : "theme";
    const grp = $("up-mode-tabs");
    if (grp && grp.value !== t) grp.value = t;
    if ($("up-pane-theme")) $("up-pane-theme").classList.toggle("hidden", t !== "theme");
    if ($("up-pane-rpk")) $("up-pane-rpk").classList.toggle("hidden", t !== "rpk");
    if ($("up-pane-update")) $("up-pane-update").classList.toggle("hidden", t !== "update");
    if (t === "update") loadMyUpdatableWorks();
  }

  function renderRpkPreviewGrid() {
    const grid = $("rpk-prev-grid");
    if (!grid) return;
    if ($("rpk-prev-count")) $("rpk-prev-count").textContent = `${tpState.rpkPreviews.length} / 10 张（可拖拽调整顺序）`;
    if (!tpState.rpkPreviews.length) {
      grid.innerHTML = `<div style="font-size:12.5px;opacity:.7;">暂未添加预览图，最多支持 10 张（手表端自动压至防 OOM 高清图）</div>`;
      return;
    }
    grid.innerHTML = tpState.rpkPreviews.map((p, i) => `
      <div class="tp-up-prev-item" draggable="true" data-pidx="${i}">
        <img src="${esc(p.url)}" alt="图${i + 1}" />
        <span class="tp-up-prev-num">${i + 1}</span>
        <button type="button" class="tp-up-prev-del" data-pdel="${i}" title="移除">×</button>
      </div>`).join("");

    grid.querySelectorAll(".tp-up-prev-del").forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const idx = Number(b.dataset.pdel);
        const rm = tpState.rpkPreviews.splice(idx, 1)[0];
        if (rm && rm.url) URL.revokeObjectURL(rm.url);
        renderRpkPreviewGrid();
      };
    });
    grid.querySelectorAll(".tp-up-prev-item").forEach((item) => {
      item.addEventListener("dragstart", () => { tpState.dragIdx = Number(item.dataset.pidx); });
      item.addEventListener("dragover", (e) => e.preventDefault());
      item.addEventListener("drop", (e) => {
        e.preventDefault();
        const to = Number(item.dataset.pidx);
        const from = tpState.dragIdx;
        if (from >= 0 && to >= 0 && from !== to) {
          const [moved] = tpState.rpkPreviews.splice(from, 1);
          tpState.rpkPreviews.splice(to, 0, moved);
          renderRpkPreviewGrid();
        }
      });
    });
  }

  async function handleRpkFilePicked(file) {
    if (!file) return;
    tpState.rpkFile = file;
    $("rpk-dz-title").textContent = `${file.name} (${fmtSize(file.size)})`;
    $("rpk-dz-sub").textContent = "正在解析 manifest.json 并执行静态预检...";

    const fd = new FormData();
    fd.append("file", file);
    let data = null;
    try {
      const res = await fetch("/api/v1/rpk/inspect", { method: "POST", headers: authHeaders(), body: fd });
      data = await res.json().catch(() => ({ ok: false, error: "解析失败" }));
    } catch (_) {
      data = { ok: false, error: "网络上传连接失败，请稍后重试" };
    }
    if (!data || !data.ok) {
      tpState.rpkInspect = null;
      $("rpk-dz-sub").textContent = "校验未通过：" + ((data && data.error) || "格式错误");
      $("rpk-inspect-summary").classList.add("hidden");
      snack((data && data.error) || "RPK 解析失败");
      return;
    }
    const ins = data.inspect;
    tpState.rpkInspect = ins;
    $("rpk-dz-sub").textContent = `解析通过 · 包名 ${ins.packageName} · v${ins.versionName} (code ${ins.versionCode})`;
    if ($("rpk-up-name") && !$("rpk-up-name").value) $("rpk-up-name").value = ins.name || "";
    const curNick = (bridge().getCurrentNickname && bridge().getCurrentNickname()) || "";
    if ($("rpk-up-author") && !$("rpk-up-author").value && curNick) $("rpk-up-author").value = curNick;
    const sum = $("rpk-inspect-summary");
    sum.classList.remove("hidden");
    const sc = ins.staticScan || {};
    const cr = ins.compatReport || null;
    const authDisplay = ($("rpk-up-author") && $("rpk-up-author").value) || curNick || "当前账号昵称";
    const crAdvsHtml = (cr && (cr.advisories || []).length)
      ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:5px;">${cr.advisories.slice(0, 5).map((a) => `<div style="padding:6px 8px;border-radius:8px;font-size:12px;background:${a.severity === "warn" ? "rgba(217,119,6,.1)" : "rgba(128,128,128,.08)"};"><b>${a.severity === "warn" ? "[注意]" : "[提示]"} ${esc(a.title)}</b>：${esc(a.detail)}<div style="opacity:.8;">建议：${esc(a.advice)}</div></div>`).join("")}</div>`
      : "";
    sum.innerHTML = `
      <div style="display:flex;gap:12px;align-items:center;">
        ${ins.iconDataUrl ? `<img src="${ins.iconDataUrl}" style="width:52px;height:52px;border-radius:12px;border:1px solid rgba(128,128,128,.2);flex-shrink:0;" />` : ""}
        <div style="font-size:12.5px;line-height:1.55;min-width:0;">
          <div style="font-size:14px;"><b>${esc(ins.name)}</b> <span style="opacity:.75;">v${esc(ins.versionName)} (${ins.versionCode})</span></div>
          <div>包名：<code>${esc(ins.packageName)}</code> · 作者：<b>${esc(authDisplay)}</b></div>
          <div>大小 ${fmtSize(ins.sizeBytes)} · 共 ${ins.fileCount} 个文件 · 静态扫描：<b>${esc(sc.riskLevel || "LOW")}</b>${cr ? ` · 健康评级 <b>${esc(cr.healthGrade || "A")}</b> · OOM 风险 <b>${esc(cr.oomRisk || "LOW")}</b>` : ""}${ins.recommendChunkedWrite ? " · 建议手表端分片直写" : ""}</div>
          ${ins.existingApp ? `<div style="color:#d97706;">提示：该包名已上架，请切换到「更新已有作品」通道发布迭代版本。</div>` : ""}
        </div>
      </div>${crAdvsHtml}`;
  }

  async function submitRpkUpload() {
    if (!tpState.rpkFile) { snack("请先选择 .rpk 安装包"); return; }
    if (!$("up-rpk-terms-check").checked) { snack("请先阅读并勾选同意《Tovi Play 主题与应用上传分发管理办法》"); return; }
    const name = ($("rpk-up-name").value || "").trim();
    if (!name) { snack("请填写应用名称"); return; }

    const fd = new FormData();
    fd.append("file", tpState.rpkFile);
    fd.append("name", name);
    fd.append("author", ($("rpk-up-author") && $("rpk-up-author").value || "").trim());
    fd.append("rpkCategory", ($("rpk-up-cat").value || "tool"));
    fd.append("desc", ($("rpk-up-desc").value || "").trim());
    fd.append("changelog", ($("rpk-up-changelog").value || "").trim());
    const rpkPriceEl = $("rpk-credit-price");
    fd.append("creditPrice", String(Math.max(0, parseInt((rpkPriceEl && rpkPriceEl.value) || "0", 10) || 0)));
    const rpkAllowWd = $("rpk-allow-web-dl");
    fd.append("allowWebDownload", (rpkAllowWd && rpkAllowWd.checked === false) ? "0" : "1");
    const rpkAllowHd = $("rpk-allow-hist-dl");
    fd.append("allowHistoryDownload", (rpkAllowHd && rpkAllowHd.checked === false) ? "0" : "1");
    const rpkBetaSw = $("rpk-beta-enable");
    if (rpkBetaSw && rpkBetaSw.checked) {
      fd.append("isBeta", "1");
      const rwl = ($("rpk-beta-whitelist") && $("rpk-beta-whitelist").value || "").trim();
      if (rwl) fd.append("betaWhitelist", rwl);
    }
    if (tpState.rpkLinksEditor) {
      const lkRes = tpState.rpkLinksEditor.getLinks(true);
      if (!lkRes.ok) { snack(lkRes.error || "请检查相关链接格式"); return; }
      if (lkRes.links.length) fd.append("relatedLinks", JSON.stringify(lkRes.links));
    }
    fd.append("termsAccepted", "1");
    fd.append("termsVersion", (tpState.termsData && tpState.termsData.version) || "2026-12-v5.2.0");
    tpState.rpkPreviews.forEach((p) => fd.append("previews", p.file));

    const btn = $("rpk-up-submit-btn");
    btn.loading = true;
    btn.disabled = true;
    try {
      const res = await fetch("/api/v1/rpk/upload", { method: "POST", headers: authHeaders(), body: fd });
      const data = await res.json().catch(() => ({ ok: false, error: "响应异常" }));
      const box = $("rpk-up-result");
      box.classList.remove("hidden");
      if (data && data.ok) {
        box.innerHTML = `<div class="tp-ok-banner">提交成功！已完成 AI 安全预检（评级：<b>${esc((data.aiReview && data.aiReview.verdict) || "CAUTION")}</b>），现已进入管理后台人工审核队列，审核结果将通过消息中心通知。</div>`;
        tpState.rpkFile = null;
        tpState.rpkInspect = null;
        tpState.rpkPreviews = [];
        if (tpState.rpkLinksEditor) tpState.rpkLinksEditor.setLinks([]);
        renderRpkPreviewGrid();
        snack("新 RPK 已提交审核");
      } else {
        box.innerHTML = `<div class="tp-err-banner">${esc((data && data.error) || "上传失败")}</div>`;
        snack((data && data.error) || "上传失败");
      }
    } catch (_) {
      const box = $("rpk-up-result");
      if (box) {
        box.classList.remove("hidden");
        box.innerHTML = `<div class="tp-err-banner">网络连接中断，请检查网络或文件大小后重试</div>`;
      }
      snack("网络连接中断，请重试");
    } finally {
      btn.loading = false;
      btn.disabled = false;
    }
  }

  // ==================== 7. Update Existing Published Theme or RPK (AI Multi-Version Auto Re-Review) ====================
  async function loadMyUpdatableWorks() {
    const box = $("upd-target-list");
    if (!box) return;
    box.innerHTML = `<div style="font-size:13px;opacity:.7;padding:10px 0;">正在加载可更新作品...</div>`;
    const [rRpk, rTheme] = await Promise.all([
      apiJson("/api/v1/rpk/mine"),
      apiJson("/api/v1/uploads/mine"),
    ]);
    tpState.myPubRpks = (rRpk.data && rRpk.data.published) || [];
    tpState.myPubThemes = ((rTheme.data && rTheme.data.items) || []).filter((x) => x.isCommunity);
    renderUpdateTargets();
  }

  function renderUpdateTargets() {
    const box = $("upd-target-list");
    if (!box) return;
    const list = tpState.updKind === "rpk" ? tpState.myPubRpks : tpState.myPubThemes;
    if (!list.length) {
      box.innerHTML = `<div style="font-size:13px;opacity:.7;padding:10px 0;">您暂无已上架的可更新${tpState.updKind === "rpk" ? " RPK 应用" : "社区主题"}</div>`;
      return;
    }
    box.innerHTML = list.map((x) => {
      const active = tpState.updTargetId === x.id;
      const sub = tpState.updKind === "rpk" ? `${x.packageName} · 当前 v${x.versionName} (code ${x.versionCode})` : `${x.category} · ${x.sizeKb || 0} KB`;
      return `
        <button type="button" class="tp-upd-pick ${active ? "active" : ""}" data-uid="${esc(x.id)}">
          <b>${esc(x.name)}</b>
          <span>${esc(sub)}</span>
        </button>`;
    }).join("");
    box.querySelectorAll(".tp-upd-pick").forEach((b) => {
      b.onclick = () => selectUpdateTarget(tpState.updKind, b.dataset.uid);
    });
  }

  function selectUpdateTarget(kind, id) {
    tpState.updKind = kind;
    tpState.updTargetId = id;
    if ($("upd-kind-tabs") && $("upd-kind-tabs").value !== kind) $("upd-kind-tabs").value = kind;
    renderUpdateTargets();
    const list = kind === "rpk" ? tpState.myPubRpks : tpState.myPubThemes;
    const hit = list.find((x) => x.id === id);
    if (hit && $("upd-name")) $("upd-name").value = hit.name || "";
    if (hit && $("upd-desc") && hit.desc !== undefined) $("upd-desc").value = hit.desc || "";
    if (hit && $("upd-allow-web-dl")) $("upd-allow-web-dl").checked = (hit.allowWebDownload !== false);
    if ($("upd-hist-dl-row")) $("upd-hist-dl-row").style.display = (kind === "rpk" ? "" : "none");
    if (hit && $("upd-allow-hist-dl")) $("upd-allow-hist-dl").checked = (hit.allowHistoryDownload !== false);
    if (hit && tpState.updLinksEditor) tpState.updLinksEditor.setLinks(Array.isArray(hit.relatedLinks) ? hit.relatedLinks : []);
  }

  async function submitWorkUpdate() {
    if (!tpState.updTargetId) { snack("请先选择要更新的作品"); return; }
    if (!$("up-upd-terms-check").checked) { snack("请先阅读并勾选同意《管理办法》"); return; }
    if (tpState.updKind === "rpk" && !tpState.updFile) { snack("更新 RPK 必须选择新版本 .rpk 安装包"); return; }

    const fd = new FormData();
    if (tpState.updFile) fd.append("file", tpState.updFile);
    fd.append("name", ($("upd-name").value || "").trim());
    fd.append("desc", ($("upd-desc").value || "").trim());
    fd.append("changelog", ($("upd-changelog").value || "").trim());
    const updAllowWd = $("upd-allow-web-dl");
    fd.append("allowWebDownload", (updAllowWd && updAllowWd.checked === false) ? "0" : "1");
    if (tpState.updKind === "rpk") {
      const updAllowHd = $("upd-allow-hist-dl");
      fd.append("allowHistoryDownload", (updAllowHd && updAllowHd.checked === false) ? "0" : "1");
    }
    if (tpState.updLinksEditor) {
      const lkRes = tpState.updLinksEditor.getLinks(true);
      if (!lkRes.ok) { snack(lkRes.error || "请检查相关链接格式"); return; }
      fd.append("relatedLinks", JSON.stringify(lkRes.links));
    }
    fd.append("termsAccepted", "1");
    fd.append("termsVersion", (tpState.termsData && tpState.termsData.version) || "2026-12-v1");

    const ep = tpState.updKind === "rpk"
      ? `/api/v1/rpk/${encodeURIComponent(tpState.updTargetId)}/update`
      : `/api/v1/items/${encodeURIComponent(tpState.updTargetId)}/update`;

    const btn = $("upd-submit-btn");
    btn.loading = true;
    btn.disabled = true;
    try {
      const res = await fetch(ep, { method: "POST", headers: authHeaders(), body: fd });
      const data = await res.json().catch(() => ({ ok: false, error: "响应异常" }));
      const box = $("upd-result-box");
      box.classList.remove("hidden");
      if (data && data.ok) {
        box.innerHTML = `<div class="tp-ok-banner">${esc(data.message || "AI 多历史版本安全复审通过，更新已自动放行上线！")}</div>`;
        tpState.updFile = null;
        if ($("upd-file-lbl")) $("upd-file-lbl").textContent = "点击选择新版安装包";
        snack("更新已自动放行上线");
        loadMyUpdatableWorks();
      } else if (data && data.quarantined) {
        const reasons = ((data.aiReview && data.aiReview.reasons) || []).join("；");
        box.innerHTML = `<div class="tp-err-banner"><b>AI 多版本复审已拦截并隔离</b><br>${esc(data.error || "")}${reasons ? `<br>依据：${esc(reasons)}` : ""}</div>`;
        snack("更新被 AI 安全复审拦截并隔离");
      } else {
        box.innerHTML = `<div class="tp-err-banner">${esc((data && data.error) || "更新失败")}</div>`;
        snack((data && data.error) || "更新失败");
      }
    } catch (_) {
      const box = $("upd-result-box");
      if (box) {
        box.classList.remove("hidden");
        box.innerHTML = `<div class="tp-err-banner">网络连接超时或中断，请检查网络后重试</div>`;
      }
      snack("网络连接中断，请重试");
    } finally {
      btn.loading = false;
      btn.disabled = false;
    }
  }

  // ==================== 8. Level-2 Sectioned Settings Hub (8 Real Functional Sections) ====================
  const SETTINGS_SECS = [
    { id: "account", title: "资料与隐私", desc: "编辑昵称、头像、主页封面及关注/粉丝公开权限", icon: "user" },
    { id: "appearance", title: "外观与体验", desc: "全局壁纸、毛玻璃、主题色、卡片密度与深浅色", icon: "palette" },
    { id: "store", title: "商店与推送偏好", desc: "默认启动频道、全局阅读字号、单表/全表推送策略", icon: "apps" },
    { id: "security", title: "安全与登录保护", desc: "QQ 邮箱验证、2FA 两步验证与网页登录设备管理", icon: "shield_check" },
    { id: "watches", title: "我的手表", desc: "切换绑定手表、修改备注、查看推送队列与历史", icon: "watch" },
    { id: "device", title: "关于设备与兼容性", desc: "一键查看手表兼容性报告、完整硬件快照与当前终端环境", icon: "tune" },
    { id: "client", title: "数据与客户端", desc: "下载 Tovi Play 手表端、配置导出与导入恢复", icon: "download" },
    { id: "legal", title: "法律条款与合规中心", desc: "用户协议、隐私与儿童保护政策、Credit 积分协议、创作者激励协议全文", icon: "document" },
    { id: "about", title: "关于 Tovi Play", desc: "GitHub 开源仓库、作者介绍、特别致谢与 Tovi Play 反馈群 YOUR_COMMUNITY_GROUP", icon: "sparkles" },
  ];

  // ==================== 8.5 Days-Joined & Daily Check-In Calendar + Device Info ====================
  let calYear = 0;
  let calMonth = 0;

  async function loadMyCheckinCalendar(year, month) {
    const host = $("my-checkin-cal-host");
    if (!host) return;
    if (!bridge().getActiveToken || !bridge().getActiveToken()) {
      host.innerHTML = "";
      return;
    }
    const qs = year && month ? `?year=${year}&month=${month}` : "";
    const { data } = await apiJson(`/api/v1/checkin/calendar${qs}`);
    if (!data || !data.ok) {
      host.innerHTML = "";
      return;
    }
    calYear = data.year;
    calMonth = data.month;
    const lv = data.level || { level: 1, label: "Lv1", xp: 0, nextMin: 100, progressPct: 0, isMax: false };
    const lvBadge = (bridge().renderLevelPill && bridge().renderLevelPill(lv, false)) || `<span class="lv-badge lv-${lv.level}">${esc(lv.label)}</span>`;
    const checkedSet = new Set(data.monthCheckedDays || []);
    const cells = [];
    for (let i = 0; i < (data.firstWeekday || 0); i++) cells.push(`<div class="tp-cal-cell empty"></div>`);
    for (let d = 1; d <= (data.daysInMonth || 30); d++) {
      const cls = ["tp-cal-cell"];
      if (checkedSet.has(d)) cls.push("checked");
      if (d === data.todayDay) cls.push("today");
      cells.push(`<div class="${cls.join(" ")}">${d}</div>`);
    }
    const xpText = lv.isMax
      ? `${lv.xp} 经验（已达最高等级 Lv6）`
      : `${lv.xp} / ${lv.nextMin} 经验（距 Lv${lv.level + 1} 还差 ${Math.max(0, lv.nextMin - lv.xp)}）`;
    host.innerHTML = `
      <div class="tp-cal-card">
        <div class="tp-cal-summary">
          <div class="tp-cal-days-line">
            <span>已在 Tovi Play 陪伴</span>
            <span class="tp-cal-days-num">${Number(data.joinedDays || 1)}</span>
            <span>天</span>
            ${lvBadge}
          </div>
          <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">
            加入日期：${esc(data.joinedDate || "-")} · 累计打卡 ${Number(data.totalCheckins || 0)} 天 · 当前连续 ${Number(data.streak || 0)} 天
          </div>
          <div class="tp-cal-xp-bar"><div class="tp-cal-xp-fill" style="width:${Number(lv.progressPct || 0)}%;"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <span style="font-size:12px;font-weight:600;">${xpText}</span>
            <mdui-button id="tp-checkin-do-btn" variant="${data.todayCheckedIn ? "tonal" : "filled"}" size="small" ${data.todayCheckedIn ? "disabled" : ""}>
              ${data.todayCheckedIn ? "今日已打卡" : "每日打卡（+XP & 随机 15~65 Credit）"}
            </mdui-button>
          </div>
          <div class="tp-cal-note">成长说明：每日打卡、上传过审作品、社区互动均可累计经验；Lv1~Lv6 为纯活跃纪念徽章，无任何特权差异。</div>
        </div>
        <div class="tp-cal-box">
          <div class="tp-cal-head">
            <button type="button" id="tp-cal-prev" class="tp-cal-nav-btn">&lsaquo;</button>
            <span>${data.year} 年 ${data.month} 月打卡日历</span>
            <button type="button" id="tp-cal-next" class="tp-cal-nav-btn">&rsaquo;</button>
          </div>
          <div class="tp-cal-wk"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div>
          <div class="tp-cal-grid">${cells.join("")}</div>
        </div>
      </div>`;
    if ($("tp-checkin-do-btn") && !data.todayCheckedIn) {
      $("tp-checkin-do-btn").onclick = async () => {
        const res = await apiJson("/api/v1/checkin", { method: "POST" });
        if (res.data && res.data.ok) {
          const cr = Number(res.data.creditReward || 0);
          const crPart = cr > 0 ? `，获得 +${cr} Credit` : "";
          snack(res.data.alreadyCheckedIn ? "今天已经打过卡啦" : `打卡成功！+${res.data.xpGained} 经验${crPart} · 连续 ${res.data.streak} 天`);
          loadMyCheckinCalendar(calYear, calMonth);
          if (window.ToviCreditLegal && window.ToviCreditLegal.refreshBalance) window.ToviCreditLegal.refreshBalance();
        } else {
          snack((res.data && res.data.error) || "打卡失败");
        }
      };
    }
    if ($("tp-cal-prev")) {
      $("tp-cal-prev").onclick = () => {
        const ny = calMonth <= 1 ? calYear - 1 : calYear;
        const nm = calMonth <= 1 ? 12 : calMonth - 1;
        loadMyCheckinCalendar(ny, nm);
      };
    }
    if ($("tp-cal-next")) {
      $("tp-cal-next").onclick = () => {
        const ny = calMonth >= 12 ? calYear + 1 : calYear;
        const nm = calMonth >= 12 ? 1 : calMonth + 1;
        loadMyCheckinCalendar(ny, nm);
      };
    }
  }

  async function loadDeviceInfo() {
    const wGrid = $("tp-dev-watch-grid");
    const bGrid = $("tp-dev-web-grid");
    const sub = $("tp-dev-sync-sub");
    if (bGrid) {
      const ua = navigator.userAgent || "";
      const items = [
        ["当前平台", navigator.platform || "-"],
        ["屏幕分辨率", `${window.screen.width} × ${window.screen.height}`],
        ["窗口视口", `${window.innerWidth} × ${window.innerHeight}`],
        ["设备像素比", `${window.devicePixelRatio || 1}x`],
        ["系统语言", navigator.language || "-"],
        ["在线状态", navigator.onLine ? "在线" : "离线"],
        ["逻辑核心", navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} 核` : "-"],
        ["PWA 模式", window.matchMedia && window.matchMedia("(display-mode: standalone)").matches ? "独立应用" : "浏览器网页"],
        ["浏览器标识", ua.slice(0, 68) + (ua.length > 68 ? "..." : "")],
      ];
      bGrid.innerHTML = items.map(([k, v]) => `<div class="tp-dev-item"><div class="tp-dev-k">${esc(k)}</div><div class="tp-dev-v">${esc(v)}</div></div>`).join("");
    }
    if (!wGrid) return;
    if (!bridge().getActiveToken || !bridge().getActiveToken()) {
      wGrid.innerHTML = `<div class="tp-dev-item" style="grid-column:1/-1;"><div class="tp-dev-v">请先绑定智能手表，再查看手表硬件详情</div></div>`;
      return;
    }
    wGrid.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:12px;"><span class="tovi-orbit-loader"></span><span>正在读取手表硬件快照...</span></div>`;
    const { data } = await apiJson("/api/v1/watch/device-info");
    if (!data || !data.ok) {
      wGrid.innerHTML = `<div class="tp-dev-item" style="grid-column:1/-1;"><div class="tp-dev-v">读取失败，请重试</div></div>`;
      return;
    }
    const s = data.snapshot || {};
    if (sub) {
      sub.textContent = data.hasSnapshot
        ? `最后同步时间：${s.updatedAtText || "-"}（在手表端进入「设置 → 关于设备」可实时更新）`
        : "尚未收到手表硬件快照：请在手表端打开 Tovi Play「设置 → 关于设备」自动上报一次";
    }
    const rows = [
      ["设备型号", s.model || (data.watch && data.watch.model) || "-"],
      ["内部型号", s.internalModel || "-"],
      ["系统固件", s.firmware || (data.watch && data.watch.firmware) || "-"],
      ["品牌 / 厂商", [s.brand, s.manufacturer].filter(Boolean).join(" / ") || "-"],
      ["屏幕尺寸", s.screen || "-"],
      ["电池电量", s.battery ? `${s.battery}${s.charging ? " (充电中)" : ""}` : "-"],
      ["存储空间", s.storageText || (s.storageTotalMb ? `${s.storageFreeMb || 0}MB / ${s.storageTotalMb}MB` : "-")],
      ["屏幕亮度", s.brightness || "-"],
      ["媒体音量", s.volume || "-"],
      ["网络类型", s.network || "-"],
      ["语言 / 地区", [s.language, s.region].filter(Boolean).join(" / ") || "-"],
      ["设备ID", s.watchId || "-"],
      ["绑定号", s.bindNumber || "-"],
      ["运行环境", s.environment || "-"],
      ["客户端版本", s.appVersion || "-"],
    ];
    wGrid.innerHTML = rows.map(([k, v]) => `<div class="tp-dev-item"><div class="tp-dev-k">${esc(k)}</div><div class="tp-dev-v">${esc(v)}</div></div>`).join("");
  }

  function syncStoreSettingsUI() {
    const p = loadTpPrefs();
    if ($("tp-pref-boot-mode")) $("tp-pref-boot-mode").value = p.bootMode;
    if ($("tp-pref-font-scale")) $("tp-pref-font-scale").value = p.fontScale;
    if ($("tp-pref-compat-sw")) $("tp-pref-compat-sw").checked = !!p.compatDefault;
    if ($("tp-pref-push-mode")) $("tp-pref-push-mode").value = p.pushScope;
    if ($("tp-pref-terms-status")) {
      $("tp-pref-terms-status").textContent = tpState.termsAccepted
        ? `已同意《Tovi Play 主题与应用上传分发管理办法》（版本 ${(tpState.termsData && tpState.termsData.version) || "2026-12-v1"}）`
        : "尚未签署《Tovi Play 主题与应用上传分发管理办法》（上传或更新作品时需同意）";
    }
  }

  function openSettingsHub() {
    tpState.settingsInSubpage = false;
    const hub = $("settings-l1-hub");
    const sub = $("settings-l2-stage");
    const v5p = $("tp-v5-set-panes");
    if (hub) hub.classList.remove("hidden");
    if (sub) sub.classList.add("hidden");
    if (v5p) v5p.classList.add("hidden");
    refreshV2CanaryEntry();
  }

  function openSettingsSubpage(secId) {
    if (secId === "legal") {
      if (window.ToviCreditLegal && window.ToviCreditLegal.openLegalCenter) {
        window.ToviCreditLegal.openLegalCenter("terms");
      } else if (bridge().switchView) {
        bridge().switchView("legal");
      }
      return;
    }
    const info = SETTINGS_SECS.find((x) => x.id === secId) || SETTINGS_SECS[0];
    tpState.settingsInSubpage = true;
    const hub = $("settings-l1-hub");
    const sub = $("settings-l2-stage");
    const v5p = $("tp-v5-set-panes");
    if (hub) hub.classList.add("hidden");
    if (v5p) v5p.classList.add("hidden");
    if (sub) sub.classList.remove("hidden");
    if ($("settings-l2-title")) $("settings-l2-title").textContent = info.title;
    if ($("settings-l2-sub")) $("settings-l2-sub").textContent = info.desc;
    if (info.id === "store") syncStoreSettingsUI();
    if (bridge().setSettingsSection) bridge().setSettingsSection(info.id);
  }

  function switchToNextGenV2() {
    document.cookie = "tovi_ui_ver=v2; path=/; max-age=31536000; SameSite=Lax";
    window.location.href = "/v2?set=1";
  }

  async function refreshV2CanaryEntry() {
    const hubBtn = $("tp-hub-switch-v2");
    const appCard = $("v1-switch-v2-card");
    const tagEl = $("tp-hub-v2-tag");
    try {
      const res = await fetch("/api/v1/web-v2/eligibility", {
        headers: authHeaders(),
        credentials: "same-origin"
      });
      const data = await res.json();
      const show = Boolean(data && data.ok && data.eligible);
      if (hubBtn) hubBtn.classList.toggle("hidden", !show);
      if (appCard) appCard.classList.toggle("hidden", !show);
      if (tagEl && show) {
        tagEl.textContent = (data.reason === "admin" || data.reason === "official") ? "管理员直通" : "灰度幸运体验";
      }
    } catch (_) {
      if (hubBtn) hubBtn.classList.add("hidden");
      if (appCard) appCard.classList.add("hidden");
    }
  }

  function initSettingsL2Hub() {
    const hub = $("settings-l1-hub");
    if (!hub) return;
    const v2BannerHtml = `
      <button type="button" class="tp-set-hub-card hidden" id="tp-hub-switch-v2" style="grid-column:1 / -1;background:linear-gradient(135deg,rgba(1,135,95,0.12),rgba(0,113,227,0.06));border:1px solid rgba(1,135,95,0.32);">
        <div class="tp-set-hub-ic" style="background:#01875F;color:#fff;"><span class="tovi-ic" data-icon="sparkles" data-icon-size="22"></span></div>
        <div class="tp-set-hub-txt">
          <div class="tp-set-hub-title" style="color:#016F4E;">体验全新 Tovi Play 2.0（大师版）<span id="tp-hub-v2-tag" style="margin-left:6px;font-size:11px;padding:2px 7px;border-radius:999px;background:#01875F;color:#fff;">灰度体验</span></div>
          <div class="tp-set-hub-desc">Google Play × App Store 极简融合新界面，手机/平板优先，共享登录态并支持随时一键切回旧版</div>
        </div>
        <span class="tovi-ic tp-set-hub-arr" data-icon="chevron_right" data-icon-size="20"></span>
      </button>`;
    hub.innerHTML = v2BannerHtml + SETTINGS_SECS.map((s) => `
      <button type="button" class="tp-set-hub-card" data-l2-sec="${s.id}">
        <div class="tp-set-hub-ic"><span class="tovi-ic" data-icon="${s.icon}" data-icon-size="22"></span></div>
        <div class="tp-set-hub-txt">
          <div class="tp-set-hub-title">${esc(s.title)}</div>
          <div class="tp-set-hub-desc">${esc(s.desc)}</div>
        </div>
        <span class="tovi-ic tp-set-hub-arr" data-icon="chevron_right" data-icon-size="20"></span>
      </button>`).join("");
    mountIcons(hub);
    const v2Btn = $("tp-hub-switch-v2");
    if (v2Btn) v2Btn.onclick = switchToNextGenV2;
    const appV2Btn = $("v1-switch-v2-btn");
    if (appV2Btn) appV2Btn.onclick = switchToNextGenV2;
    hub.querySelectorAll(".tp-set-hub-card[data-l2-sec]").forEach((card) => {
      card.onclick = () => openSettingsSubpage(card.dataset.l2Sec);
    });
    if ($("settings-l2-back")) $("settings-l2-back").onclick = openSettingsHub;
    refreshV2CanaryEntry();
    window.addEventListener("tovi:auth-changed", refreshV2CanaryEntry);
  }

  // ==================== 9. Init All Bindings ====================
  function initToviPlay() {
    // Store mode topbar switcher (strictly gated behind login)
    document.querySelectorAll(".tp-store-pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
          snack("请先绑定并登录手表账号后再切换商店频道");
          return;
        }
        const target = btn.dataset.storeMode;
        if (bridge().switchView) bridge().switchView("lobby");
        applyStoreMode(target, true);
      });
    });

    // RPK lobby search/sort/pager
    let rpkSearchTimer = null;
    if ($("rpk-lobby-search")) {
      $("rpk-lobby-search").addEventListener("input", () => {
        clearTimeout(rpkSearchTimer);
        rpkSearchTimer = setTimeout(() => {
          tpState.rpkQuery = ($("rpk-lobby-search").value || "").trim();
          tpState.rpkPage = 1;
          loadRpkCatalog();
          if (bridge().loadAuthorSearchPanel) {
            bridge().loadAuthorSearchPanel(tpState.rpkQuery, "", "rpk-author-panel");
          }
        }, 280);
      });
    }
    if ($("rpk-lobby-sort")) {
      $("rpk-lobby-sort").addEventListener("change", () => {
        tpState.rpkSort = $("rpk-lobby-sort").value || "default";
        tpState.rpkPage = 1;
        loadRpkCatalog();
      });
    }
    if ($("rpk-prev")) $("rpk-prev").onclick = () => { if (tpState.rpkPage > 1) { tpState.rpkPage -= 1; loadRpkCatalog(); } };
    if ($("rpk-next")) $("rpk-next").onclick = () => { if (tpState.rpkPage < tpState.rpkTotalPages) { tpState.rpkPage += 1; loadRpkCatalog(); } };
    if (window.ToviAttachPageJump) {
      window.ToviAttachPageJump("rpk-page-info", () => tpState.rpkPage, () => tpState.rpkTotalPages || 1, (p) => {
        tpState.rpkPage = p;
        loadRpkCatalog();
      });
    }

    // Upload mode tabs
    if ($("up-mode-tabs")) {
      $("up-mode-tabs").addEventListener("change", () => switchUploadTab($("up-mode-tabs").value));
    }
    if ($("rpk-dz") && $("rpk-file-raw")) {
      $("rpk-dz").onclick = () => $("rpk-file-raw").click();
      $("rpk-dz").addEventListener("dragover", (e) => { e.preventDefault(); $("rpk-dz").classList.add("drag"); });
      $("rpk-dz").addEventListener("dragleave", () => $("rpk-dz").classList.remove("drag"));
      $("rpk-dz").addEventListener("drop", (e) => {
        e.preventDefault();
        $("rpk-dz").classList.remove("drag");
        if (e.dataTransfer.files && e.dataTransfer.files[0]) handleRpkFilePicked(e.dataTransfer.files[0]);
      });
      $("rpk-file-raw").addEventListener("change", (e) => {
        if (e.target.files && e.target.files[0]) handleRpkFilePicked(e.target.files[0]);
      });
    }
    if ($("rpk-prev-add-btn") && $("rpk-prev-raw")) {
      $("rpk-prev-add-btn").onclick = () => $("rpk-prev-raw").click();
      $("rpk-prev-raw").addEventListener("change", (e) => {
        const files = Array.from(e.target.files || []);
        for (const f of files) {
          if (tpState.rpkPreviews.length >= 10) { snack("最多只能上传 10 张自定义预览图"); break; }
          tpState.rpkPreviews.push({ file: f, url: URL.createObjectURL(f) });
        }
        e.target.value = "";
        renderRpkPreviewGrid();
      });
    }
    if ($("rpk-up-submit-btn")) $("rpk-up-submit-btn").onclick = submitRpkUpload;

    // Update existing works tab
    if ($("upd-kind-tabs")) {
      $("upd-kind-tabs").addEventListener("change", () => {
        tpState.updKind = $("upd-kind-tabs").value || "rpk";
        tpState.updTargetId = "";
        renderUpdateTargets();
      });
    }
    if ($("upd-file-btn") && $("upd-file-raw")) {
      $("upd-file-btn").onclick = () => $("upd-file-raw").click();
      $("upd-file-raw").addEventListener("change", (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) {
          tpState.updFile = f;
          if ($("upd-file-lbl")) $("upd-file-lbl").textContent = `${f.name} (${fmtSize(f.size)})`;
        }
      });
    }
    if ($("upd-submit-btn")) $("upd-submit-btn").onclick = submitWorkUpdate;

    // Distribution Terms modal bindings
    document.querySelectorAll("[data-open-terms]").forEach((el) => {
      el.addEventListener("click", (e) => { e.preventDefault(); openTermsModal(); });
    });
    if ($("dlg-terms-cancel")) $("dlg-terms-cancel").onclick = () => { $("dlg-terms-dist").open = false; };
    if ($("dlg-terms-agree")) {
      $("dlg-terms-agree").onclick = async () => {
        tpState.termsAccepted = true;
        syncTermsCheckboxes();
        $("dlg-terms-dist").open = false;
        await apiJson("/api/v1/terms/accept", { method: "POST" });
        snack("已同意《Tovi Play 主题与应用上传分发管理办法》");
      };
    }

    if ($("tp-pref-store-save")) {
      $("tp-pref-store-save").onclick = () => {
        const next = {
          bootMode: ($("tp-pref-boot-mode") && $("tp-pref-boot-mode").value) || "last",
          fontScale: ($("tp-pref-font-scale") && $("tp-pref-font-scale").value) || "100",
          compatDefault: !!($("tp-pref-compat-sw") && $("tp-pref-compat-sw").checked),
          pushScope: ($("tp-pref-push-mode") && $("tp-pref-push-mode").value) === "all" ? "all" : "active",
        };
        localStorage.setItem(LS_TP_PREFS, JSON.stringify(next));
        applyTpPrefsLive();
        snack("商店与推送偏好已保存并立即生效");
      };
    }
    if ($("set-import-cfg-btn") && $("set-import-cfg-raw")) {
      $("set-import-cfg-btn").onclick = () => $("set-import-cfg-raw").click();
      $("set-import-cfg-raw").addEventListener("change", (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const obj = JSON.parse(String(rd.result || "{}"));
            if (!obj || typeof obj !== "object") throw new Error("格式无效");
            let restored = 0;
            Object.keys(obj).forEach((k) => {
              if (k.startsWith("tovi_")) {
                localStorage.setItem(k, typeof obj[k] === "string" ? obj[k] : JSON.stringify(obj[k]));
                restored += 1;
              }
            });
            if (restored > 0) {
              snack(`已恢复 ${restored} 项本地配置，正在刷新生效...`);
              setTimeout(() => location.reload(), 650);
            } else {
              snack("配置文件中未找到有效的 Tovi 配置项");
            }
          } catch (err) {
            snack("配置 JSON 解析失败，请确认选择的是导出的配置文件");
          }
        };
        rd.readAsText(f);
        e.target.value = "";
      });
    }

    async function runWatchCompatCheck() {
      const box = $("tp-compat-report-box");
      if (!box) return;
      box.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:12px;"><span class="tovi-orbit-loader"></span><span>正在检测绑定手表兼容性...</span></div>`;
      const { data } = await apiJson("/api/v1/watch/compat-check");
      if (!data || !data.ok) {
        box.innerHTML = `<div class="tp-err-banner">${esc((data && data.error) || "检测失败，请稍后重试")}</div>`;
        return;
      }
      const rows = (data.matrix || []).map((m) => `
        <div class="compat-m-item">
          <div class="compat-m-head">
            <b style="font-size:13.5px;">${esc(m.name)}</b>
            <span class="compat-pill ${esc(m.status || "ok")}">${esc(m.badge || "")}</span>
          </div>
          <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));line-height:1.45;">${esc(m.detail || "")}</div>
        </div>
      `).join("");
      const adv = (data.advice || []).map((a) => `<li>${esc(a)}</li>`).join("");
      box.innerHTML = `
        <div class="compat-score-bar">
          <div>
            <div style="font-size:16px;font-weight:800;">${esc(data.model)} <span style="font-size:12.5px;font-weight:600;opacity:.78;">· ${esc(data.tier)}</span></div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">固件：${esc(data.firmware)} · 屏幕：${esc(data.screen)}${data.updatedAtText ? ` · 快照：${esc(data.updatedAtText)}` : ""}</div>
          </div>
          <div style="font-size:22px;font-weight:900;color:rgb(var(--mdui-color-primary));">${Number(data.score || 0)}<span style="font-size:12px;font-weight:600;opacity:.75;"> / 100</span></div>
        </div>
        <div class="compat-matrix-grid">${rows}</div>
        ${adv ? `<ul style="margin:12px 0 0 18px;padding:0;font-size:12.5px;line-height:1.65;color:rgb(var(--mdui-color-on-surface-variant));">${adv}</ul>` : ""}
      `;
    }

    if ($("tp-dev-refresh-btn")) $("tp-dev-refresh-btn").onclick = () => { loadDeviceInfo(); runWatchCompatCheck(); };
    if ($("tp-compat-check-btn")) $("tp-compat-check-btn").onclick = () => runWatchCompatCheck();
    if ($("tp-about-xmas-card-btn")) {
      $("tp-about-xmas-card-btn").onclick = () => {
        if (window.ToviXmasCard && window.ToviXmasCard.open) window.ToviXmasCard.open(true);
        else snack("圣诞纪念贺卡加载中，请稍候");
      };
    }
    if ($("tp-about-copy-github")) {
      $("tp-about-copy-github").onclick = () => {
        const ghUrl = "https://github.com/Yonyuan123/Tovi-Play";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ghUrl).then(() => snack("已复制 GitHub 开源地址：" + ghUrl)).catch(() => snack(ghUrl));
        } else {
          snack(ghUrl);
        }
      };
    }
    if ($("tp-about-copy-tovi-qq")) {
      $("tp-about-copy-tovi-qq").onclick = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("YOUR_COMMUNITY_GROUP").then(() => snack("已复制 Tovi Play反馈群 群号：YOUR_COMMUNITY_GROUP")).catch(() => snack("Tovi Play反馈群：YOUR_COMMUNITY_GROUP"));
        } else {
          snack("Tovi Play反馈群：YOUR_COMMUNITY_GROUP");
        }
      };
    }
    if ($("tp-about-copy-qq")) {
      $("tp-about-copy-qq").onclick = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("YOUR_COMMUNITY_GROUP").then(() => snack("已复制 小猪的 NovaRpk 反馈群 群号：YOUR_COMMUNITY_GROUP")).catch(() => snack("小猪的 NovaRpk 反馈群：YOUR_COMMUNITY_GROUP"));
        } else {
          snack("小猪的 NovaRpk 反馈群：YOUR_COMMUNITY_GROUP");
        }
      };
    }

    initLightboxEvents();
    initSettingsL2Hub();
    applyTpPrefsLive();
    renderRpkPreviewGrid();
    if (window.ToviRelatedLinksEditor && window.ToviRelatedLinksEditor.create) {
      tpState.rpkLinksEditor = window.ToviRelatedLinksEditor.create("rpk-links-editor", []);
      tpState.updLinksEditor = window.ToviRelatedLinksEditor.create("upd-links-editor", []);
    }
    applyStoreMode(tpState.storeMode, tpState.storeMode === "rpk" && !!(bridge().isAuthenticated && bridge().isAuthenticated()));
    loadTermsStatus();
  }

  window.ToviPlayUI = {
    openRpkDetail,
    openRpkUpdateFlow,
    switchUploadTab,
    reloadRpkCatalog: loadRpkCatalog,
    getStoreMode: () => tpState.storeMode,
    openLightbox,
    openTermsModal,
    openSettingsHub,
    openSettingsSubpage,
    applyStoreMode,
    createRpkCard,
    loadMyCheckinCalendar,
    loadDeviceInfo,
    isTermsAccepted: () => tpState.termsAccepted,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { setTimeout(initToviPlay, 60); });
  } else {
    setTimeout(initToviPlay, 60);
  }
})();
