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
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
  const LS_STORE_MODE = "tovi_play_store_mode_v1";
  const LS_TP_PREFS = "tovi_play_prefs_v2";
  function loadTpPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_TP_PREFS) || "{}");
      return {
        bootMode: raw.bootMode || "last",
        fontScale: String(raw.fontScale || "100"),
        compatDefault: !!raw.compatDefault,
        pushScope: raw.pushScope === "all" ? "all" : "active"
      };
    } catch (e) {
      return { bootMode: "last", fontScale: "100", compatDefault: false, pushScope: "active" };
    }
  }
  function applyTpPrefsLive() {
    const p = loadTpPrefs();
    const scale = Number(p.fontScale) || 100;
    document.documentElement.style.fontSize = scale === 100 ? "" : scale + "%";
    if ($("lobby-compat-switch") && p.compatDefault && !$("lobby-compat-switch").checked) {
      $("lobby-compat-switch").checked = true;
    }
  }
  const _initPrefs = loadTpPrefs();
  const _bootStore = _initPrefs.bootMode === "rpk" ? "rpk" : _initPrefs.bootMode === "theme" ? "theme" : localStorage.getItem(LS_STORE_MODE) === "rpk" ? "rpk" : "theme";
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
    rpkPreviews: [],
    // [{ file, url }] max 10, drag-sortable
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
    updKind: "rpk",
    // "rpk" | "theme"
    updTargetId: "",
    updFile: null,
    updPreviews: [],
    myPubRpks: [],
    myPubThemes: [],
    // Level-2 settings state
    settingsInSubpage: false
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
  function apiJson(url, opts) {
    return __async(this, null, function* () {
      const b = bridge();
      if (b.apiJson) return b.apiJson(url, opts);
      const headers = Object.assign({}, authHeaders(), opts && opts.headers || {});
      const res = yield fetch(url, Object.assign({}, opts || {}, { headers }));
      const data = yield res.json().catch(() => ({ ok: false, error: "\u54CD\u5E94\u89E3\u6790\u5931\u8D25" }));
      return { status: res.status, data };
    });
  }
  function fmtSize(bytes) {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " MB";
    return Math.max(1, Math.round(n / 1024)) + " KB";
  }
  function applyStoreMode(mode, loadNow) {
    const m = mode === "rpk" ? "rpk" : "theme";
    tpState.storeMode = m;
    localStorage.setItem(LS_STORE_MODE, m);
    document.querySelectorAll(".tp-store-pill-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.storeMode === m);
    });
    const themePane = $("lobby-theme-pane");
    const rpkPane = $("lobby-rpk-pane");
    if (themePane) themePane.classList.toggle("hidden", m !== "theme");
    if (rpkPane) rpkPane.classList.toggle("hidden", m !== "rpk");
    const titleEl = $("lobby-main-title");
    const subEl = $("lobby-main-sub");
    if (titleEl) titleEl.textContent = m === "rpk" ? "RPK \u5FEB\u5E94\u7528\u5546\u5E97" : "\u4E2A\u6027\u4E3B\u9898\u5927\u5385";
    if (subEl) {
      subEl.textContent = m === "rpk" ? "\u7ECF\u9759\u6001\u626B\u63CF\u3001AI \u5B89\u5168\u9884\u68C0\u4E0E\u4EBA\u5DE5\u6838\u9A8C\u7684\u624B\u8868\u5FEB\u5E94\u7528\uFF0C\u652F\u6301 4 \u79CD\u5B89\u88C5\u65B9\u5F0F\u4E0E\u591A\u673A\u578B\u5B9E\u6D4B\u53C2\u8003" : "\u539F\u5382\u7CBE\u9009\u8868\u76D8\u3001\u684C\u9762\u56FE\u6807\u3001\u5168\u5C40\u4E2D\u6587\u5B57\u4F53\u4E0E\u793E\u533A\u4F5C\u54C1\uFF0C\u652F\u6301\u4E00\u952E\u63A8\u9001\u81F3\u7ED1\u5B9A\u624B\u8868";
    }
    const diyBtn = $("lobby-go-diy");
    if (diyBtn) diyBtn.classList.toggle("hidden", m === "rpk");
    if (loadNow && m === "rpk" && bridge().isAuthenticated && bridge().isAuthenticated()) {
      loadRpkCatalog();
    }
  }
  const RPK_CAT_TABS = [
    { id: "all", label: "\u5168\u90E8\u63A8\u8350" },
    { id: "featured", label: "\u88C5\u673A\u5FC5\u5907" },
    { id: "fav", label: "\u6211\u7684\u6536\u85CF" },
    { id: "tool", label: "\u5DE5\u5177\u5B9E\u7528" },
    { id: "social", label: "\u793E\u4EA4\u901A\u8BAF" },
    { id: "study", label: "\u5B66\u4E60\u9605\u8BFB" },
    { id: "game", label: "\u4F11\u95F2\u6E38\u620F" },
    { id: "media", label: "\u5F71\u97F3\u5A31\u4E50" },
    { id: "system", label: "\u7CFB\u7EDF\u589E\u5F3A" }
  ];
  function renderRpkCatChips(counts) {
    const box = $("rpk-lobby-cats");
    if (!box) return;
    const c = counts || {};
    const catHtml = RPK_CAT_TABS.map((t) => {
      const cnt = t.id !== "fav" && typeof c[t.id] === "number" ? ` (${c[t.id]})` : "";
      return `<mdui-chip selectable ${tpState.rpkCat === t.id ? "selected" : ""} data-rpk-cat="${t.id}">${esc(t.label)}${cnt}</mdui-chip>`;
    }).join("");
    const priceHtml = [
      { id: "free", label: "\u514D\u8D39\u4F5C\u54C1" },
      { id: "paid", label: "\u4ED8\u8D39\u4F5C\u54C1" }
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
        tpState.rpkPrice = tpState.rpkPrice === pv ? "all" : pv;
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
  function loadRpkCatalog() {
    return __async(this, null, function* () {
      if (!bridge().isAuthenticated || !bridge().isAuthenticated()) return;
      const grid = $("rpk-lobby-grid");
      if (!grid) return;
      grid.innerHTML = `<div class="tp-empty-box">\u6B63\u5728\u52A0\u8F7D\u5E94\u7528\u5217\u8868...</div>`;
      const qs = new URLSearchParams({
        category: tpState.rpkCat,
        sort: tpState.rpkSort,
        price: tpState.rpkPrice || "all",
        q: tpState.rpkQuery,
        page: String(tpState.rpkPage),
        pageSize: "18"
      });
      const { data } = yield apiJson(`/api/v1/rpk/catalog?${qs.toString()}`);
      if (!data || !data.ok) {
        grid.innerHTML = `<div class="tp-empty-box">${esc(data && data.error || "\u52A0\u8F7D\u5931\u8D25")}</div>`;
        return;
      }
      renderRpkCatChips(data.counts);
      tpState.rpkTotalPages = data.totalPages || 1;
      const list = data.items || [];
      grid.innerHTML = "";
      if (!list.length) {
        grid.innerHTML = `
        <div class="tp-empty-box">
          <div style="font-weight:700;font-size:15px;">\u5F53\u524D\u5206\u7C7B\u6682\u65E0\u5DF2\u4E0A\u67B6 RPK \u5E94\u7528</div>
          <div style="font-size:13px;opacity:.75;margin-top:4px;">\u6B22\u8FCE\u524D\u5F80\u4E0A\u4F20\u4E2D\u5FC3\u63D0\u4EA4\u624B\u8868\u5FEB\u5E94\u7528\uFF0C\u5BA1\u6838\u901A\u8FC7\u540E\u5373\u5C55\u793A\u4E8E\u6B64\u3002</div>
          <mdui-button id="tp-empty-go-up" variant="filled" style="margin-top:12px;">\u4E0A\u4F20\u9996\u4E2A RPK \u5E94\u7528</mdui-button>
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
        if ($("rpk-page-info")) $("rpk-page-info").textContent = `\u7B2C ${tpState.rpkPage} / ${tpState.rpkTotalPages} \u9875\uFF08\u5171 ${data.total || 0} \u6B3E\uFF09`;
        if ($("rpk-prev")) $("rpk-prev").disabled = tpState.rpkPage <= 1;
        if ($("rpk-next")) $("rpk-next").disabled = tpState.rpkPage >= tpState.rpkTotalPages;
      }
    });
  }
  function updateLbTransform() {
    const img = $("tp-lb-img");
    if (!img) return;
    img.style.transform = `translate3d(${tpState.lbPanX}px, ${tpState.lbPanY}px, 0) scale(${tpState.lbScale})`;
    img.style.cursor = tpState.lbScale > 1 ? tpState.lbDragging ? "grabbing" : "grab" : "zoom-in";
  }
  function showLbIndex(idx) {
    const total = tpState.lbImages.length;
    if (!total) return;
    tpState.lbIdx = (idx % total + total) % total;
    tpState.lbScale = 1;
    tpState.lbPanX = 0;
    tpState.lbPanY = 0;
    const item = tpState.lbImages[tpState.lbIdx];
    const url = typeof item === "string" ? item : item.webUrl || item.watchUrl || "";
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
      document.exitFullscreen().catch(() => {
      });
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
        document.exitFullscreen().catch(() => {
        });
      }
    } else {
      tpState.lbScale = forceFullscreen ? 2.1 : 1.7;
      tpState.lbPanX = 0;
      tpState.lbPanY = 0;
      if (forceFullscreen && el && el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen().catch(() => {
        });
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
    $("tp-lb-prev").onclick = (e) => {
      e.stopPropagation();
      showLbIndex(tpState.lbIdx - 1);
    };
    $("tp-lb-next").onclick = (e) => {
      e.stopPropagation();
      showLbIndex(tpState.lbIdx + 1);
    };
    $("tp-lb-zoom").onclick = (e) => {
      e.stopPropagation();
      toggleLbZoom(false);
    };
    $("tp-lb-fs").onclick = (e) => {
      e.stopPropagation();
      toggleLbZoom(true);
    };
    let clickTimer = null;
    img.addEventListener("click", (e) => {
      e.stopPropagation();
      if (tpState._justDragged) {
        tpState._justDragged = false;
        return;
      }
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
    stage.addEventListener("mousedown", (e) => {
      if (e.button === 0) onPtrDown(e.clientX, e.clientY);
    });
    window.addEventListener("mousemove", (e) => {
      if (tpState.lbDragging) onPtrMove(e.clientX, e.clientY);
    });
    window.addEventListener("mouseup", (e) => {
      if (tpState.lbDragging) onPtrUp(e.clientX);
    });
    stage.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) onPtrDown(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    stage.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1 && tpState.lbDragging) onPtrMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      const x = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : tpState.lbStartX;
      onPtrUp(x);
    });
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      tpState.lbScale = Math.max(1, Math.min(3.2, tpState.lbScale + (e.deltaY < 0 ? 0.25 : -0.25)));
      if (tpState.lbScale <= 1.02) {
        tpState.lbScale = 1;
        tpState.lbPanX = 0;
        tpState.lbPanY = 0;
      }
      updateLbTransform();
    }, { passive: false });
    document.addEventListener("keydown", (e) => {
      if (lb.classList.contains("hidden")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showLbIndex(tpState.lbIdx - 1);
      else if (e.key === "ArrowRight") showLbIndex(tpState.lbIdx + 1);
    });
  }
  function openRpkUpdateFlow(appId) {
    if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
      snack("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7");
      return;
    }
    if (bridge().switchView) bridge().switchView("upload");
    switchUploadTab("update");
    setTimeout(() => selectUpdateTarget("rpk", appId), 120);
  }
  function openRpkDetail(appId) {
    return __async(this, null, function* () {
      if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
        snack("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7\u540E\u518D\u67E5\u770B\u5E94\u7528\u8BE6\u60C5");
        return;
      }
      if (bridge().openItemDetail) {
        return bridge().openItemDetail(appId);
      }
      snack("\u8BE6\u60C5\u7EC4\u4EF6\u6B63\u5728\u521D\u59CB\u5316\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
    });
  }
  function loadTermsStatus() {
    return __async(this, null, function* () {
      const { data } = yield apiJson("/api/v1/terms/distribution");
      if (data && data.ok) {
        tpState.termsData = data.terms;
        tpState.termsAccepted = !!data.accepted;
        syncTermsCheckboxes();
      }
    });
  }
  function syncTermsCheckboxes() {
    ["up-terms-check", "up-rpk-terms-check", "up-upd-terms-check"].forEach((id) => {
      const el = $(id);
      if (el && tpState.termsAccepted) el.checked = true;
    });
  }
  function openTermsModal() {
    return __async(this, null, function* () {
      if (!tpState.termsData) yield loadTermsStatus();
      const t = tpState.termsData;
      const dlg = $("dlg-terms-dist");
      const body = $("dlg-terms-body");
      if (!dlg || !body || !t) return;
      dlg.setAttribute("headline", t.title || "Tovi Play \u4E3B\u9898\u4E0E\u5E94\u7528\u4E0A\u4F20\u5206\u53D1\u7BA1\u7406\u529E\u6CD5");
      body.innerHTML = `
      <div style="font-size:12.5px;opacity:.75;margin-bottom:10px;">\u7248\u672C\uFF1A${esc(t.version)} \xB7 \u66F4\u65B0\u65E5\u671F\uFF1A${esc(t.updatedAt)}</div>
      ${(t.sections || []).map((s) => `
        <div style="margin-bottom:14px;">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${esc(s.heading)}</div>
          <div style="font-size:13px;line-height:1.75;white-space:pre-wrap;">${esc(s.body)}</div>
        </div>`).join("")}
    `;
      dlg.open = true;
    });
  }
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
    if ($("rpk-prev-count")) $("rpk-prev-count").textContent = `${tpState.rpkPreviews.length} / 10 \u5F20\uFF08\u53EF\u62D6\u62FD\u8C03\u6574\u987A\u5E8F\uFF09`;
    if (!tpState.rpkPreviews.length) {
      grid.innerHTML = `<div style="font-size:12.5px;opacity:.7;">\u6682\u672A\u6DFB\u52A0\u9884\u89C8\u56FE\uFF0C\u6700\u591A\u652F\u6301 10 \u5F20\uFF08\u624B\u8868\u7AEF\u81EA\u52A8\u538B\u81F3\u9632 OOM \u9AD8\u6E05\u56FE\uFF09</div>`;
      return;
    }
    grid.innerHTML = tpState.rpkPreviews.map((p, i) => `
      <div class="tp-up-prev-item" draggable="true" data-pidx="${i}">
        <img src="${esc(p.url)}" alt="\u56FE${i + 1}" />
        <span class="tp-up-prev-num">${i + 1}</span>
        <button type="button" class="tp-up-prev-del" data-pdel="${i}" title="\u79FB\u9664">\xD7</button>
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
      item.addEventListener("dragstart", () => {
        tpState.dragIdx = Number(item.dataset.pidx);
      });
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
  function handleRpkFilePicked(file) {
    return __async(this, null, function* () {
      if (!file) return;
      tpState.rpkFile = file;
      $("rpk-dz-title").textContent = `${file.name} (${fmtSize(file.size)})`;
      $("rpk-dz-sub").textContent = "\u6B63\u5728\u89E3\u6790 manifest.json \u5E76\u6267\u884C\u9759\u6001\u9884\u68C0...";
      const fd = new FormData();
      fd.append("file", file);
      let data = null;
      try {
        const res = yield fetch("/api/v1/rpk/inspect", { method: "POST", headers: authHeaders(), body: fd });
        data = yield res.json().catch(() => ({ ok: false, error: "\u89E3\u6790\u5931\u8D25" }));
      } catch (_) {
        data = { ok: false, error: "\u7F51\u7EDC\u4E0A\u4F20\u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" };
      }
      if (!data || !data.ok) {
        tpState.rpkInspect = null;
        $("rpk-dz-sub").textContent = "\u6821\u9A8C\u672A\u901A\u8FC7\uFF1A" + (data && data.error || "\u683C\u5F0F\u9519\u8BEF");
        $("rpk-inspect-summary").classList.add("hidden");
        snack(data && data.error || "RPK \u89E3\u6790\u5931\u8D25");
        return;
      }
      const ins = data.inspect;
      tpState.rpkInspect = ins;
      $("rpk-dz-sub").textContent = `\u89E3\u6790\u901A\u8FC7 \xB7 \u5305\u540D ${ins.packageName} \xB7 v${ins.versionName} (code ${ins.versionCode})`;
      if ($("rpk-up-name") && !$("rpk-up-name").value) $("rpk-up-name").value = ins.name || "";
      const curNick = bridge().getCurrentNickname && bridge().getCurrentNickname() || "";
      if ($("rpk-up-author") && !$("rpk-up-author").value && curNick) $("rpk-up-author").value = curNick;
      const sum = $("rpk-inspect-summary");
      sum.classList.remove("hidden");
      const sc = ins.staticScan || {};
      const cr = ins.compatReport || null;
      const authDisplay = $("rpk-up-author") && $("rpk-up-author").value || curNick || "\u5F53\u524D\u8D26\u53F7\u6635\u79F0";
      const crAdvsHtml = cr && (cr.advisories || []).length ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:5px;">${cr.advisories.slice(0, 5).map((a) => `<div style="padding:6px 8px;border-radius:8px;font-size:12px;background:${a.severity === "warn" ? "rgba(217,119,6,.1)" : "rgba(128,128,128,.08)"};"><b>${a.severity === "warn" ? "[\u6CE8\u610F]" : "[\u63D0\u793A]"} ${esc(a.title)}</b>\uFF1A${esc(a.detail)}<div style="opacity:.8;">\u5EFA\u8BAE\uFF1A${esc(a.advice)}</div></div>`).join("")}</div>` : "";
      sum.innerHTML = `
      <div style="display:flex;gap:12px;align-items:center;">
        ${ins.iconDataUrl ? `<img src="${ins.iconDataUrl}" style="width:52px;height:52px;border-radius:12px;border:1px solid rgba(128,128,128,.2);flex-shrink:0;" />` : ""}
        <div style="font-size:12.5px;line-height:1.55;min-width:0;">
          <div style="font-size:14px;"><b>${esc(ins.name)}</b> <span style="opacity:.75;">v${esc(ins.versionName)} (${ins.versionCode})</span></div>
          <div>\u5305\u540D\uFF1A<code>${esc(ins.packageName)}</code> \xB7 \u4F5C\u8005\uFF1A<b>${esc(authDisplay)}</b></div>
          <div>\u5927\u5C0F ${fmtSize(ins.sizeBytes)} \xB7 \u5171 ${ins.fileCount} \u4E2A\u6587\u4EF6 \xB7 \u9759\u6001\u626B\u63CF\uFF1A<b>${esc(sc.riskLevel || "LOW")}</b>${cr ? ` \xB7 \u5065\u5EB7\u8BC4\u7EA7 <b>${esc(cr.healthGrade || "A")}</b> \xB7 OOM \u98CE\u9669 <b>${esc(cr.oomRisk || "LOW")}</b>` : ""}${ins.recommendChunkedWrite ? " \xB7 \u5EFA\u8BAE\u624B\u8868\u7AEF\u5206\u7247\u76F4\u5199" : ""}</div>
          ${ins.existingApp ? `<div style="color:#d97706;">\u63D0\u793A\uFF1A\u8BE5\u5305\u540D\u5DF2\u4E0A\u67B6\uFF0C\u8BF7\u5207\u6362\u5230\u300C\u66F4\u65B0\u5DF2\u6709\u4F5C\u54C1\u300D\u901A\u9053\u53D1\u5E03\u8FED\u4EE3\u7248\u672C\u3002</div>` : ""}
        </div>
      </div>${crAdvsHtml}`;
    });
  }
  function submitRpkUpload() {
    return __async(this, null, function* () {
      if (!tpState.rpkFile) {
        snack("\u8BF7\u5148\u9009\u62E9 .rpk \u5B89\u88C5\u5305");
        return;
      }
      if (!$("up-rpk-terms-check").checked) {
        snack("\u8BF7\u5148\u9605\u8BFB\u5E76\u52FE\u9009\u540C\u610F\u300ATovi Play \u4E3B\u9898\u4E0E\u5E94\u7528\u4E0A\u4F20\u5206\u53D1\u7BA1\u7406\u529E\u6CD5\u300B");
        return;
      }
      const name = ($("rpk-up-name").value || "").trim();
      if (!name) {
        snack("\u8BF7\u586B\u5199\u5E94\u7528\u540D\u79F0");
        return;
      }
      const fd = new FormData();
      fd.append("file", tpState.rpkFile);
      fd.append("name", name);
      fd.append("author", ($("rpk-up-author") && $("rpk-up-author").value || "").trim());
      fd.append("rpkCategory", $("rpk-up-cat").value || "tool");
      fd.append("desc", ($("rpk-up-desc").value || "").trim());
      fd.append("changelog", ($("rpk-up-changelog").value || "").trim());
      const rpkPriceEl = $("rpk-credit-price");
      fd.append("creditPrice", String(Math.max(0, parseInt(rpkPriceEl && rpkPriceEl.value || "0", 10) || 0)));
      const rpkAllowWd = $("rpk-allow-web-dl");
      fd.append("allowWebDownload", rpkAllowWd && rpkAllowWd.checked === false ? "0" : "1");
      const rpkAllowHd = $("rpk-allow-hist-dl");
      fd.append("allowHistoryDownload", rpkAllowHd && rpkAllowHd.checked === false ? "0" : "1");
      const rpkBetaSw = $("rpk-beta-enable");
      if (rpkBetaSw && rpkBetaSw.checked) {
        fd.append("isBeta", "1");
        const rwl = ($("rpk-beta-whitelist") && $("rpk-beta-whitelist").value || "").trim();
        if (rwl) fd.append("betaWhitelist", rwl);
      }
      if (tpState.rpkLinksEditor) {
        const lkRes = tpState.rpkLinksEditor.getLinks(true);
        if (!lkRes.ok) {
          snack(lkRes.error || "\u8BF7\u68C0\u67E5\u76F8\u5173\u94FE\u63A5\u683C\u5F0F");
          return;
        }
        if (lkRes.links.length) fd.append("relatedLinks", JSON.stringify(lkRes.links));
      }
      fd.append("termsAccepted", "1");
      fd.append("termsVersion", tpState.termsData && tpState.termsData.version || "2026-12-v5.2.0");
      tpState.rpkPreviews.forEach((p) => fd.append("previews", p.file));
      const btn = $("rpk-up-submit-btn");
      btn.loading = true;
      btn.disabled = true;
      try {
        const res = yield fetch("/api/v1/rpk/upload", { method: "POST", headers: authHeaders(), body: fd });
        const data = yield res.json().catch(() => ({ ok: false, error: "\u54CD\u5E94\u5F02\u5E38" }));
        const box = $("rpk-up-result");
        box.classList.remove("hidden");
        if (data && data.ok) {
          box.innerHTML = `<div class="tp-ok-banner">\u63D0\u4EA4\u6210\u529F\uFF01\u5DF2\u5B8C\u6210 AI \u5B89\u5168\u9884\u68C0\uFF08\u8BC4\u7EA7\uFF1A<b>${esc(data.aiReview && data.aiReview.verdict || "CAUTION")}</b>\uFF09\uFF0C\u73B0\u5DF2\u8FDB\u5165\u7BA1\u7406\u540E\u53F0\u4EBA\u5DE5\u5BA1\u6838\u961F\u5217\uFF0C\u5BA1\u6838\u7ED3\u679C\u5C06\u901A\u8FC7\u6D88\u606F\u4E2D\u5FC3\u901A\u77E5\u3002</div>`;
          tpState.rpkFile = null;
          tpState.rpkInspect = null;
          tpState.rpkPreviews = [];
          if (tpState.rpkLinksEditor) tpState.rpkLinksEditor.setLinks([]);
          renderRpkPreviewGrid();
          snack("\u65B0 RPK \u5DF2\u63D0\u4EA4\u5BA1\u6838");
        } else {
          box.innerHTML = `<div class="tp-err-banner">${esc(data && data.error || "\u4E0A\u4F20\u5931\u8D25")}</div>`;
          snack(data && data.error || "\u4E0A\u4F20\u5931\u8D25");
        }
      } catch (_) {
        const box = $("rpk-up-result");
        if (box) {
          box.classList.remove("hidden");
          box.innerHTML = `<div class="tp-err-banner">\u7F51\u7EDC\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216\u6587\u4EF6\u5927\u5C0F\u540E\u91CD\u8BD5</div>`;
        }
        snack("\u7F51\u7EDC\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u91CD\u8BD5");
      } finally {
        btn.loading = false;
        btn.disabled = false;
      }
    });
  }
  function loadMyUpdatableWorks() {
    return __async(this, null, function* () {
      const box = $("upd-target-list");
      if (!box) return;
      box.innerHTML = `<div style="font-size:13px;opacity:.7;padding:10px 0;">\u6B63\u5728\u52A0\u8F7D\u53EF\u66F4\u65B0\u4F5C\u54C1...</div>`;
      const [rRpk, rTheme] = yield Promise.all([
        apiJson("/api/v1/rpk/mine"),
        apiJson("/api/v1/uploads/mine")
      ]);
      tpState.myPubRpks = rRpk.data && rRpk.data.published || [];
      tpState.myPubThemes = (rTheme.data && rTheme.data.items || []).filter((x) => x.isCommunity);
      renderUpdateTargets();
    });
  }
  function renderUpdateTargets() {
    const box = $("upd-target-list");
    if (!box) return;
    const list = tpState.updKind === "rpk" ? tpState.myPubRpks : tpState.myPubThemes;
    if (!list.length) {
      box.innerHTML = `<div style="font-size:13px;opacity:.7;padding:10px 0;">\u60A8\u6682\u65E0\u5DF2\u4E0A\u67B6\u7684\u53EF\u66F4\u65B0${tpState.updKind === "rpk" ? " RPK \u5E94\u7528" : "\u793E\u533A\u4E3B\u9898"}</div>`;
      return;
    }
    box.innerHTML = list.map((x) => {
      const active = tpState.updTargetId === x.id;
      const sub = tpState.updKind === "rpk" ? `${x.packageName} \xB7 \u5F53\u524D v${x.versionName} (code ${x.versionCode})` : `${x.category} \xB7 ${x.sizeKb || 0} KB`;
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
    if (hit && $("upd-desc") && hit.desc !== void 0) $("upd-desc").value = hit.desc || "";
    if (hit && $("upd-allow-web-dl")) $("upd-allow-web-dl").checked = hit.allowWebDownload !== false;
    if ($("upd-hist-dl-row")) $("upd-hist-dl-row").style.display = kind === "rpk" ? "" : "none";
    if (hit && $("upd-allow-hist-dl")) $("upd-allow-hist-dl").checked = hit.allowHistoryDownload !== false;
    if (hit && tpState.updLinksEditor) tpState.updLinksEditor.setLinks(Array.isArray(hit.relatedLinks) ? hit.relatedLinks : []);
  }
  function submitWorkUpdate() {
    return __async(this, null, function* () {
      if (!tpState.updTargetId) {
        snack("\u8BF7\u5148\u9009\u62E9\u8981\u66F4\u65B0\u7684\u4F5C\u54C1");
        return;
      }
      if (!$("up-upd-terms-check").checked) {
        snack("\u8BF7\u5148\u9605\u8BFB\u5E76\u52FE\u9009\u540C\u610F\u300A\u7BA1\u7406\u529E\u6CD5\u300B");
        return;
      }
      if (tpState.updKind === "rpk" && !tpState.updFile) {
        snack("\u66F4\u65B0 RPK \u5FC5\u987B\u9009\u62E9\u65B0\u7248\u672C .rpk \u5B89\u88C5\u5305");
        return;
      }
      const fd = new FormData();
      if (tpState.updFile) fd.append("file", tpState.updFile);
      fd.append("name", ($("upd-name").value || "").trim());
      fd.append("desc", ($("upd-desc").value || "").trim());
      fd.append("changelog", ($("upd-changelog").value || "").trim());
      const updAllowWd = $("upd-allow-web-dl");
      fd.append("allowWebDownload", updAllowWd && updAllowWd.checked === false ? "0" : "1");
      if (tpState.updKind === "rpk") {
        const updAllowHd = $("upd-allow-hist-dl");
        fd.append("allowHistoryDownload", updAllowHd && updAllowHd.checked === false ? "0" : "1");
      }
      if (tpState.updLinksEditor) {
        const lkRes = tpState.updLinksEditor.getLinks(true);
        if (!lkRes.ok) {
          snack(lkRes.error || "\u8BF7\u68C0\u67E5\u76F8\u5173\u94FE\u63A5\u683C\u5F0F");
          return;
        }
        fd.append("relatedLinks", JSON.stringify(lkRes.links));
      }
      fd.append("termsAccepted", "1");
      fd.append("termsVersion", tpState.termsData && tpState.termsData.version || "2026-12-v1");
      const ep = tpState.updKind === "rpk" ? `/api/v1/rpk/${encodeURIComponent(tpState.updTargetId)}/update` : `/api/v1/items/${encodeURIComponent(tpState.updTargetId)}/update`;
      const btn = $("upd-submit-btn");
      btn.loading = true;
      btn.disabled = true;
      try {
        const res = yield fetch(ep, { method: "POST", headers: authHeaders(), body: fd });
        const data = yield res.json().catch(() => ({ ok: false, error: "\u54CD\u5E94\u5F02\u5E38" }));
        const box = $("upd-result-box");
        box.classList.remove("hidden");
        if (data && data.ok) {
          box.innerHTML = `<div class="tp-ok-banner">${esc(data.message || "AI \u591A\u5386\u53F2\u7248\u672C\u5B89\u5168\u590D\u5BA1\u901A\u8FC7\uFF0C\u66F4\u65B0\u5DF2\u81EA\u52A8\u653E\u884C\u4E0A\u7EBF\uFF01")}</div>`;
          tpState.updFile = null;
          if ($("upd-file-lbl")) $("upd-file-lbl").textContent = "\u70B9\u51FB\u9009\u62E9\u65B0\u7248\u5B89\u88C5\u5305";
          snack("\u66F4\u65B0\u5DF2\u81EA\u52A8\u653E\u884C\u4E0A\u7EBF");
          loadMyUpdatableWorks();
        } else if (data && data.quarantined) {
          const reasons = (data.aiReview && data.aiReview.reasons || []).join("\uFF1B");
          box.innerHTML = `<div class="tp-err-banner"><b>AI \u591A\u7248\u672C\u590D\u5BA1\u5DF2\u62E6\u622A\u5E76\u9694\u79BB</b><br>${esc(data.error || "")}${reasons ? `<br>\u4F9D\u636E\uFF1A${esc(reasons)}` : ""}</div>`;
          snack("\u66F4\u65B0\u88AB AI \u5B89\u5168\u590D\u5BA1\u62E6\u622A\u5E76\u9694\u79BB");
        } else {
          box.innerHTML = `<div class="tp-err-banner">${esc(data && data.error || "\u66F4\u65B0\u5931\u8D25")}</div>`;
          snack(data && data.error || "\u66F4\u65B0\u5931\u8D25");
        }
      } finally {
        btn.loading = false;
        btn.disabled = false;
      }
    });
  }
  const SETTINGS_SECS = [
    { id: "account", title: "\u8D44\u6599\u4E0E\u9690\u79C1", desc: "\u7F16\u8F91\u6635\u79F0\u3001\u5934\u50CF\u3001\u4E3B\u9875\u5C01\u9762\u53CA\u5173\u6CE8/\u7C89\u4E1D\u516C\u5F00\u6743\u9650", icon: "user" },
    { id: "appearance", title: "\u5916\u89C2\u4E0E\u4F53\u9A8C", desc: "\u5168\u5C40\u58C1\u7EB8\u3001\u6BDB\u73BB\u7483\u3001\u4E3B\u9898\u8272\u3001\u5361\u7247\u5BC6\u5EA6\u4E0E\u6DF1\u6D45\u8272", icon: "palette" },
    { id: "store", title: "\u5546\u5E97\u4E0E\u63A8\u9001\u504F\u597D", desc: "\u9ED8\u8BA4\u542F\u52A8\u9891\u9053\u3001\u5168\u5C40\u9605\u8BFB\u5B57\u53F7\u3001\u5355\u8868/\u5168\u8868\u63A8\u9001\u7B56\u7565", icon: "apps" },
    { id: "security", title: "\u5B89\u5168\u4E0E\u767B\u5F55\u4FDD\u62A4", desc: "QQ \u90AE\u7BB1\u9A8C\u8BC1\u30012FA \u4E24\u6B65\u9A8C\u8BC1\u4E0E\u7F51\u9875\u767B\u5F55\u8BBE\u5907\u7BA1\u7406", icon: "shield_check" },
    { id: "watches", title: "\u6211\u7684\u624B\u8868", desc: "\u5207\u6362\u7ED1\u5B9A\u624B\u8868\u3001\u4FEE\u6539\u5907\u6CE8\u3001\u67E5\u770B\u63A8\u9001\u961F\u5217\u4E0E\u5386\u53F2", icon: "watch" },
    { id: "device", title: "\u5173\u4E8E\u8BBE\u5907\u4E0E\u517C\u5BB9\u6027", desc: "\u4E00\u952E\u67E5\u770B\u624B\u8868\u517C\u5BB9\u6027\u62A5\u544A\u3001\u5B8C\u6574\u786C\u4EF6\u5FEB\u7167\u4E0E\u5F53\u524D\u7EC8\u7AEF\u73AF\u5883", icon: "tune" },
    { id: "client", title: "\u6570\u636E\u4E0E\u5BA2\u6237\u7AEF", desc: "\u4E0B\u8F7D Tovi Play \u624B\u8868\u7AEF\u3001\u914D\u7F6E\u5BFC\u51FA\u4E0E\u5BFC\u5165\u6062\u590D", icon: "download" },
    { id: "legal", title: "\u6CD5\u5F8B\u6761\u6B3E\u4E0E\u5408\u89C4\u4E2D\u5FC3", desc: "\u7528\u6237\u534F\u8BAE\u3001\u9690\u79C1\u4E0E\u513F\u7AE5\u4FDD\u62A4\u653F\u7B56\u3001Credit \u79EF\u5206\u534F\u8BAE\u3001\u521B\u4F5C\u8005\u6FC0\u52B1\u534F\u8BAE\u5168\u6587", icon: "document" },
    { id: "about", title: "\u5173\u4E8E Tovi Play", desc: "\u4F5C\u8005\u4ECB\u7ECD\u3001\u7279\u522B\u81F4\u8C22\u540D\u5355\u4E0E Tovi Play \u53CD\u9988\u7FA4 YOUR_COMMUNITY_GROUP", icon: "sparkles" }
  ];
  let calYear = 0;
  let calMonth = 0;
  function loadMyCheckinCalendar(year, month) {
    return __async(this, null, function* () {
      const host = $("my-checkin-cal-host");
      if (!host) return;
      if (!bridge().getActiveToken || !bridge().getActiveToken()) {
        host.innerHTML = "";
        return;
      }
      const qs = year && month ? `?year=${year}&month=${month}` : "";
      const { data } = yield apiJson(`/api/v1/checkin/calendar${qs}`);
      if (!data || !data.ok) {
        host.innerHTML = "";
        return;
      }
      calYear = data.year;
      calMonth = data.month;
      const lv = data.level || { level: 1, label: "Lv1", xp: 0, nextMin: 100, progressPct: 0, isMax: false };
      const lvBadge = bridge().renderLevelPill && bridge().renderLevelPill(lv, false) || `<span class="lv-badge lv-${lv.level}">${esc(lv.label)}</span>`;
      const checkedSet = new Set(data.monthCheckedDays || []);
      const cells = [];
      for (let i = 0; i < (data.firstWeekday || 0); i++) cells.push(`<div class="tp-cal-cell empty"></div>`);
      for (let d = 1; d <= (data.daysInMonth || 30); d++) {
        const cls = ["tp-cal-cell"];
        if (checkedSet.has(d)) cls.push("checked");
        if (d === data.todayDay) cls.push("today");
        cells.push(`<div class="${cls.join(" ")}">${d}</div>`);
      }
      const xpText = lv.isMax ? `${lv.xp} \u7ECF\u9A8C\uFF08\u5DF2\u8FBE\u6700\u9AD8\u7B49\u7EA7 Lv6\uFF09` : `${lv.xp} / ${lv.nextMin} \u7ECF\u9A8C\uFF08\u8DDD Lv${lv.level + 1} \u8FD8\u5DEE ${Math.max(0, lv.nextMin - lv.xp)}\uFF09`;
      host.innerHTML = `
      <div class="tp-cal-card">
        <div class="tp-cal-summary">
          <div class="tp-cal-days-line">
            <span>\u5DF2\u5728 Tovi Play \u966A\u4F34</span>
            <span class="tp-cal-days-num">${Number(data.joinedDays || 1)}</span>
            <span>\u5929</span>
            ${lvBadge}
          </div>
          <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">
            \u52A0\u5165\u65E5\u671F\uFF1A${esc(data.joinedDate || "-")} \xB7 \u7D2F\u8BA1\u6253\u5361 ${Number(data.totalCheckins || 0)} \u5929 \xB7 \u5F53\u524D\u8FDE\u7EED ${Number(data.streak || 0)} \u5929
          </div>
          <div class="tp-cal-xp-bar"><div class="tp-cal-xp-fill" style="width:${Number(lv.progressPct || 0)}%;"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <span style="font-size:12px;font-weight:600;">${xpText}</span>
            <mdui-button id="tp-checkin-do-btn" variant="${data.todayCheckedIn ? "tonal" : "filled"}" size="small" ${data.todayCheckedIn ? "disabled" : ""}>
              ${data.todayCheckedIn ? "\u4ECA\u65E5\u5DF2\u6253\u5361" : "\u6BCF\u65E5\u6253\u5361\uFF08+XP & \u968F\u673A 15~65 Credit\uFF09"}
            </mdui-button>
          </div>
          <div class="tp-cal-note">\u6210\u957F\u8BF4\u660E\uFF1A\u6BCF\u65E5\u6253\u5361\u3001\u4E0A\u4F20\u8FC7\u5BA1\u4F5C\u54C1\u3001\u793E\u533A\u4E92\u52A8\u5747\u53EF\u7D2F\u8BA1\u7ECF\u9A8C\uFF1BLv1~Lv6 \u4E3A\u7EAF\u6D3B\u8DC3\u7EAA\u5FF5\u5FBD\u7AE0\uFF0C\u65E0\u4EFB\u4F55\u7279\u6743\u5DEE\u5F02\u3002</div>
        </div>
        <div class="tp-cal-box">
          <div class="tp-cal-head">
            <button type="button" id="tp-cal-prev" class="tp-cal-nav-btn">&lsaquo;</button>
            <span>${data.year} \u5E74 ${data.month} \u6708\u6253\u5361\u65E5\u5386</span>
            <button type="button" id="tp-cal-next" class="tp-cal-nav-btn">&rsaquo;</button>
          </div>
          <div class="tp-cal-wk"><span>\u65E5</span><span>\u4E00</span><span>\u4E8C</span><span>\u4E09</span><span>\u56DB</span><span>\u4E94</span><span>\u516D</span></div>
          <div class="tp-cal-grid">${cells.join("")}</div>
        </div>
      </div>`;
      if ($("tp-checkin-do-btn") && !data.todayCheckedIn) {
        $("tp-checkin-do-btn").onclick = () => __async(null, null, function* () {
          const res = yield apiJson("/api/v1/checkin", { method: "POST" });
          if (res.data && res.data.ok) {
            const cr = Number(res.data.creditReward || 0);
            const crPart = cr > 0 ? `\uFF0C\u83B7\u5F97 +${cr} Credit` : "";
            snack(res.data.alreadyCheckedIn ? "\u4ECA\u5929\u5DF2\u7ECF\u6253\u8FC7\u5361\u5566" : `\u6253\u5361\u6210\u529F\uFF01+${res.data.xpGained} \u7ECF\u9A8C${crPart} \xB7 \u8FDE\u7EED ${res.data.streak} \u5929`);
            loadMyCheckinCalendar(calYear, calMonth);
            if (window.ToviCreditLegal && window.ToviCreditLegal.refreshBalance) window.ToviCreditLegal.refreshBalance();
          } else {
            snack(res.data && res.data.error || "\u6253\u5361\u5931\u8D25");
          }
        });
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
    });
  }
  function loadDeviceInfo() {
    return __async(this, null, function* () {
      const wGrid = $("tp-dev-watch-grid");
      const bGrid = $("tp-dev-web-grid");
      const sub = $("tp-dev-sync-sub");
      if (bGrid) {
        const ua = navigator.userAgent || "";
        const items = [
          ["\u5F53\u524D\u5E73\u53F0", navigator.platform || "-"],
          ["\u5C4F\u5E55\u5206\u8FA8\u7387", `${window.screen.width} \xD7 ${window.screen.height}`],
          ["\u7A97\u53E3\u89C6\u53E3", `${window.innerWidth} \xD7 ${window.innerHeight}`],
          ["\u8BBE\u5907\u50CF\u7D20\u6BD4", `${window.devicePixelRatio || 1}x`],
          ["\u7CFB\u7EDF\u8BED\u8A00", navigator.language || "-"],
          ["\u5728\u7EBF\u72B6\u6001", navigator.onLine ? "\u5728\u7EBF" : "\u79BB\u7EBF"],
          ["\u903B\u8F91\u6838\u5FC3", navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} \u6838` : "-"],
          ["PWA \u6A21\u5F0F", window.matchMedia && window.matchMedia("(display-mode: standalone)").matches ? "\u72EC\u7ACB\u5E94\u7528" : "\u6D4F\u89C8\u5668\u7F51\u9875"],
          ["\u6D4F\u89C8\u5668\u6807\u8BC6", ua.slice(0, 68) + (ua.length > 68 ? "..." : "")]
        ];
        bGrid.innerHTML = items.map(([k, v]) => `<div class="tp-dev-item"><div class="tp-dev-k">${esc(k)}</div><div class="tp-dev-v">${esc(v)}</div></div>`).join("");
      }
      if (!wGrid) return;
      if (!bridge().getActiveToken || !bridge().getActiveToken()) {
        wGrid.innerHTML = `<div class="tp-dev-item" style="grid-column:1/-1;"><div class="tp-dev-v">\u8BF7\u5148\u7ED1\u5B9A\u667A\u80FD\u624B\u8868\uFF0C\u518D\u67E5\u770B\u624B\u8868\u786C\u4EF6\u8BE6\u60C5</div></div>`;
        return;
      }
      wGrid.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:12px;"><span class="tovi-orbit-loader"></span><span>\u6B63\u5728\u8BFB\u53D6\u624B\u8868\u786C\u4EF6\u5FEB\u7167...</span></div>`;
      const { data } = yield apiJson("/api/v1/watch/device-info");
      if (!data || !data.ok) {
        wGrid.innerHTML = `<div class="tp-dev-item" style="grid-column:1/-1;"><div class="tp-dev-v">\u8BFB\u53D6\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5</div></div>`;
        return;
      }
      const s = data.snapshot || {};
      if (sub) {
        sub.textContent = data.hasSnapshot ? `\u6700\u540E\u540C\u6B65\u65F6\u95F4\uFF1A${s.updatedAtText || "-"}\uFF08\u5728\u624B\u8868\u7AEF\u8FDB\u5165\u300C\u8BBE\u7F6E \u2192 \u5173\u4E8E\u8BBE\u5907\u300D\u53EF\u5B9E\u65F6\u66F4\u65B0\uFF09` : "\u5C1A\u672A\u6536\u5230\u624B\u8868\u786C\u4EF6\u5FEB\u7167\uFF1A\u8BF7\u5728\u624B\u8868\u7AEF\u6253\u5F00 Tovi Play\u300C\u8BBE\u7F6E \u2192 \u5173\u4E8E\u8BBE\u5907\u300D\u81EA\u52A8\u4E0A\u62A5\u4E00\u6B21";
      }
      const rows = [
        ["\u8BBE\u5907\u578B\u53F7", s.model || data.watch && data.watch.model || "-"],
        ["\u5185\u90E8\u578B\u53F7", s.internalModel || "-"],
        ["\u7CFB\u7EDF\u56FA\u4EF6", s.firmware || data.watch && data.watch.firmware || "-"],
        ["\u54C1\u724C / \u5382\u5546", [s.brand, s.manufacturer].filter(Boolean).join(" / ") || "-"],
        ["\u5C4F\u5E55\u5C3A\u5BF8", s.screen || "-"],
        ["\u7535\u6C60\u7535\u91CF", s.battery ? `${s.battery}${s.charging ? " (\u5145\u7535\u4E2D)" : ""}` : "-"],
        ["\u5B58\u50A8\u7A7A\u95F4", s.storageText || (s.storageTotalMb ? `${s.storageFreeMb || 0}MB / ${s.storageTotalMb}MB` : "-")],
        ["\u5C4F\u5E55\u4EAE\u5EA6", s.brightness || "-"],
        ["\u5A92\u4F53\u97F3\u91CF", s.volume || "-"],
        ["\u7F51\u7EDC\u7C7B\u578B", s.network || "-"],
        ["\u8BED\u8A00 / \u5730\u533A", [s.language, s.region].filter(Boolean).join(" / ") || "-"],
        ["\u8BBE\u5907ID", s.watchId || "-"],
        ["\u7ED1\u5B9A\u53F7", s.bindNumber || "-"],
        ["\u8FD0\u884C\u73AF\u5883", s.environment || "-"],
        ["\u5BA2\u6237\u7AEF\u7248\u672C", s.appVersion || "-"]
      ];
      wGrid.innerHTML = rows.map(([k, v]) => `<div class="tp-dev-item"><div class="tp-dev-k">${esc(k)}</div><div class="tp-dev-v">${esc(v)}</div></div>`).join("");
    });
  }
  function syncStoreSettingsUI() {
    const p = loadTpPrefs();
    if ($("tp-pref-boot-mode")) $("tp-pref-boot-mode").value = p.bootMode;
    if ($("tp-pref-font-scale")) $("tp-pref-font-scale").value = p.fontScale;
    if ($("tp-pref-compat-sw")) $("tp-pref-compat-sw").checked = !!p.compatDefault;
    if ($("tp-pref-push-mode")) $("tp-pref-push-mode").value = p.pushScope;
    if ($("tp-pref-terms-status")) {
      $("tp-pref-terms-status").textContent = tpState.termsAccepted ? `\u5DF2\u540C\u610F\u300ATovi Play \u4E3B\u9898\u4E0E\u5E94\u7528\u4E0A\u4F20\u5206\u53D1\u7BA1\u7406\u529E\u6CD5\u300B\uFF08\u7248\u672C ${tpState.termsData && tpState.termsData.version || "2026-12-v1"}\uFF09` : "\u5C1A\u672A\u7B7E\u7F72\u300ATovi Play \u4E3B\u9898\u4E0E\u5E94\u7528\u4E0A\u4F20\u5206\u53D1\u7BA1\u7406\u529E\u6CD5\u300B\uFF08\u4E0A\u4F20\u6216\u66F4\u65B0\u4F5C\u54C1\u65F6\u9700\u540C\u610F\uFF09";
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
  function initToviPlay() {
    document.querySelectorAll(".tp-store-pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
          snack("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7\u540E\u518D\u5207\u6362\u5546\u5E97\u9891\u9053");
          return;
        }
        const target = btn.dataset.storeMode;
        if (bridge().switchView) bridge().switchView("lobby");
        applyStoreMode(target, true);
      });
    });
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
    if ($("rpk-prev")) $("rpk-prev").onclick = () => {
      if (tpState.rpkPage > 1) {
        tpState.rpkPage -= 1;
        loadRpkCatalog();
      }
    };
    if ($("rpk-next")) $("rpk-next").onclick = () => {
      if (tpState.rpkPage < tpState.rpkTotalPages) {
        tpState.rpkPage += 1;
        loadRpkCatalog();
      }
    };
    if (window.ToviAttachPageJump) {
      window.ToviAttachPageJump("rpk-page-info", () => tpState.rpkPage, () => tpState.rpkTotalPages || 1, (p) => {
        tpState.rpkPage = p;
        loadRpkCatalog();
      });
    }
    if ($("up-mode-tabs")) {
      $("up-mode-tabs").addEventListener("change", () => switchUploadTab($("up-mode-tabs").value));
    }
    if ($("rpk-dz") && $("rpk-file-raw")) {
      $("rpk-dz").onclick = () => $("rpk-file-raw").click();
      $("rpk-dz").addEventListener("dragover", (e) => {
        e.preventDefault();
        $("rpk-dz").classList.add("drag");
      });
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
          if (tpState.rpkPreviews.length >= 10) {
            snack("\u6700\u591A\u53EA\u80FD\u4E0A\u4F20 10 \u5F20\u81EA\u5B9A\u4E49\u9884\u89C8\u56FE");
            break;
          }
          tpState.rpkPreviews.push({ file: f, url: URL.createObjectURL(f) });
        }
        e.target.value = "";
        renderRpkPreviewGrid();
      });
    }
    if ($("rpk-up-submit-btn")) $("rpk-up-submit-btn").onclick = submitRpkUpload;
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
    document.querySelectorAll("[data-open-terms]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        openTermsModal();
      });
    });
    if ($("dlg-terms-cancel")) $("dlg-terms-cancel").onclick = () => {
      $("dlg-terms-dist").open = false;
    };
    if ($("dlg-terms-agree")) {
      $("dlg-terms-agree").onclick = () => __async(null, null, function* () {
        tpState.termsAccepted = true;
        syncTermsCheckboxes();
        $("dlg-terms-dist").open = false;
        yield apiJson("/api/v1/terms/accept", { method: "POST" });
        snack("\u5DF2\u540C\u610F\u300ATovi Play \u4E3B\u9898\u4E0E\u5E94\u7528\u4E0A\u4F20\u5206\u53D1\u7BA1\u7406\u529E\u6CD5\u300B");
      });
    }
    if ($("tp-pref-store-save")) {
      $("tp-pref-store-save").onclick = () => {
        const next = {
          bootMode: $("tp-pref-boot-mode") && $("tp-pref-boot-mode").value || "last",
          fontScale: $("tp-pref-font-scale") && $("tp-pref-font-scale").value || "100",
          compatDefault: !!($("tp-pref-compat-sw") && $("tp-pref-compat-sw").checked),
          pushScope: ($("tp-pref-push-mode") && $("tp-pref-push-mode").value) === "all" ? "all" : "active"
        };
        localStorage.setItem(LS_TP_PREFS, JSON.stringify(next));
        applyTpPrefsLive();
        snack("\u5546\u5E97\u4E0E\u63A8\u9001\u504F\u597D\u5DF2\u4FDD\u5B58\u5E76\u7ACB\u5373\u751F\u6548");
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
            if (!obj || typeof obj !== "object") throw new Error("\u683C\u5F0F\u65E0\u6548");
            let restored = 0;
            Object.keys(obj).forEach((k) => {
              if (k.startsWith("tovi_")) {
                localStorage.setItem(k, typeof obj[k] === "string" ? obj[k] : JSON.stringify(obj[k]));
                restored += 1;
              }
            });
            if (restored > 0) {
              snack(`\u5DF2\u6062\u590D ${restored} \u9879\u672C\u5730\u914D\u7F6E\uFF0C\u6B63\u5728\u5237\u65B0\u751F\u6548...`);
              setTimeout(() => location.reload(), 650);
            } else {
              snack("\u914D\u7F6E\u6587\u4EF6\u4E2D\u672A\u627E\u5230\u6709\u6548\u7684 Tovi \u914D\u7F6E\u9879");
            }
          } catch (err) {
            snack("\u914D\u7F6E JSON \u89E3\u6790\u5931\u8D25\uFF0C\u8BF7\u786E\u8BA4\u9009\u62E9\u7684\u662F\u5BFC\u51FA\u7684\u914D\u7F6E\u6587\u4EF6");
          }
        };
        rd.readAsText(f);
        e.target.value = "";
      });
    }
    function runWatchCompatCheck() {
      return __async(this, null, function* () {
        const box = $("tp-compat-report-box");
        if (!box) return;
        box.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:12px;"><span class="tovi-orbit-loader"></span><span>\u6B63\u5728\u68C0\u6D4B\u7ED1\u5B9A\u624B\u8868\u517C\u5BB9\u6027...</span></div>`;
        const { data } = yield apiJson("/api/v1/watch/compat-check");
        if (!data || !data.ok) {
          box.innerHTML = `<div class="tp-err-banner">${esc(data && data.error || "\u68C0\u6D4B\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5")}</div>`;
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
            <div style="font-size:16px;font-weight:800;">${esc(data.model)} <span style="font-size:12.5px;font-weight:600;opacity:.78;">\xB7 ${esc(data.tier)}</span></div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">\u56FA\u4EF6\uFF1A${esc(data.firmware)} \xB7 \u5C4F\u5E55\uFF1A${esc(data.screen)}${data.updatedAtText ? ` \xB7 \u5FEB\u7167\uFF1A${esc(data.updatedAtText)}` : ""}</div>
          </div>
          <div style="font-size:22px;font-weight:900;color:rgb(var(--mdui-color-primary));">${Number(data.score || 0)}<span style="font-size:12px;font-weight:600;opacity:.75;"> / 100</span></div>
        </div>
        <div class="compat-matrix-grid">${rows}</div>
        ${adv ? `<ul style="margin:12px 0 0 18px;padding:0;font-size:12.5px;line-height:1.65;color:rgb(var(--mdui-color-on-surface-variant));">${adv}</ul>` : ""}
      `;
      });
    }
    if ($("tp-dev-refresh-btn")) $("tp-dev-refresh-btn").onclick = () => {
      loadDeviceInfo();
      runWatchCompatCheck();
    };
    if ($("tp-compat-check-btn")) $("tp-compat-check-btn").onclick = () => runWatchCompatCheck();
    if ($("tp-about-xmas-card-btn")) {
      $("tp-about-xmas-card-btn").onclick = () => {
        if (window.ToviXmasCard && window.ToviXmasCard.open) window.ToviXmasCard.open(true);
        else snack("\u5723\u8BDE\u7EAA\u5FF5\u8D3A\u5361\u52A0\u8F7D\u4E2D\uFF0C\u8BF7\u7A0D\u5019");
      };
    }
    if ($("tp-about-copy-github")) {
      $("tp-about-copy-github").onclick = () => {
        const ghUrl = "https://github.com/Yonyuan123/Tovi-Play";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ghUrl).then(() => snack("\u5DF2\u590D\u5236 GitHub \u5F00\u6E90\u5730\u5740\uFF1A" + ghUrl)).catch(() => snack(ghUrl));
        } else {
          snack(ghUrl);
        }
      };
    }
    if ($("tp-about-copy-tovi-qq")) {
      $("tp-about-copy-tovi-qq").onclick = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("YOUR_COMMUNITY_GROUP").then(() => snack("\u5DF2\u590D\u5236 Tovi Play\u53CD\u9988\u7FA4 \u7FA4\u53F7\uFF1AYOUR_COMMUNITY_GROUP")).catch(() => snack("Tovi Play\u53CD\u9988\u7FA4\uFF1AYOUR_COMMUNITY_GROUP"));
        } else {
          snack("Tovi Play\u53CD\u9988\u7FA4\uFF1AYOUR_COMMUNITY_GROUP");
        }
      };
    }
    if ($("tp-about-copy-qq")) {
      $("tp-about-copy-qq").onclick = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("YOUR_COMMUNITY_GROUP").then(() => snack("\u5DF2\u590D\u5236 \u5C0F\u732A\u7684 NovaRpk \u53CD\u9988\u7FA4 \u7FA4\u53F7\uFF1AYOUR_COMMUNITY_GROUP")).catch(() => snack("\u5C0F\u732A\u7684 NovaRpk \u53CD\u9988\u7FA4\uFF1AYOUR_COMMUNITY_GROUP"));
        } else {
          snack("\u5C0F\u732A\u7684 NovaRpk \u53CD\u9988\u7FA4\uFF1AYOUR_COMMUNITY_GROUP");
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
    isTermsAccepted: () => tpState.termsAccepted
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(initToviPlay, 60);
    });
  } else {
    setTimeout(initToviPlay, 60);
  }
})();
