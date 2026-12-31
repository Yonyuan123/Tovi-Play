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
(function(global) {
  "use strict";
  const SWATCHES = [
    "#FFFFFF",
    "#E2E8F0",
    "#94A3B8",
    "#1E293B",
    "#E8492A",
    "#F59E0B",
    "#10B981",
    "#06B6D4",
    "#3B82F6",
    "#8B5CF6",
    "#EC4899",
    "#0F172A"
  ];
  const OEM_ICON_SLOTS = [
    { key: "ic_ts_weichat.png", label: "\u5FAE\u804A", group: "core" },
    { key: "ic_ts_dial.png", label: "\u7535\u8BDD/\u62E8\u53F7", group: "core" },
    { key: "ic_ts_camera.png", label: "\u76F8\u673A", group: "core" },
    { key: "ic_ts_album.png", label: "\u76F8\u518C", group: "core" },
    { key: "ic_ts_weather.png", label: "\u5929\u6C14", group: "core" },
    { key: "ic_ts_alarmclock.png", label: "\u95F9\u949F", group: "core" },
    { key: "ic_ts_setting.png", label: "\u8BBE\u7F6E", group: "core" },
    { key: "ic_ts_theme.png", label: "\u4E2A\u6027\u4E3B\u9898", group: "core" },
    { key: "ic_ts_sport.png", label: "\u8FD0\u52A8", group: "core" },
    { key: "ic_ts_AlipayGphone.png", label: "\u652F\u4ED8\u5B9D", group: "core" },
    { key: "ic_ts_message.png", label: "\u6D88\u606F", group: "extra" },
    { key: "ic_ts_appcenter.png", label: "\u5E94\u7528\u4E2D\u5FC3", group: "extra" },
    { key: "ic_ts_bleaddfriend.png", label: "\u78B0\u4E00\u78B0\u597D\u53CB", group: "extra" },
    { key: "ic_ts_stories.png", label: "\u6545\u4E8B", group: "extra" },
    { key: "ic_ts_stopclock.png", label: "\u79D2\u8868", group: "extra" },
    { key: "ic_ts_healthcheck.png", label: "\u5065\u5EB7", group: "extra" },
    { key: "ic_ts_grade.png", label: "\u79EF\u5206", group: "extra" },
    { key: "ic_ts_voicesearch.png", label: "\u8BED\u97F3", group: "extra" },
    { key: "ic_ts_bg.png", label: "\u684C\u9762\u80CC\u666F(240x240)", group: "shield" },
    { key: "ic_ts_cover.png", label: "\u70B9\u51FB\u906E\u7F69(\u9632\u5D29\u6E83)", group: "shield" },
    { key: "ic_ts_black_cover.png", label: "\u6697\u8272\u906E\u7F69(\u9632\u5D29\u6E83)", group: "shield" },
    { key: "ic_ts_forbid.png", label: "\u7981\u7528\u906E\u7F69(\u9632\u5D29\u6E83)", group: "shield" }
  ];
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function hexRgba(hex, a) {
    const s = String(hex || "#1E293B").replace("#", "");
    const h = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.padEnd(6, "0");
    const r = parseInt(h.slice(0, 2), 16) || 0;
    const g = parseInt(h.slice(2, 4), 16) || 0;
    const b = parseInt(h.slice(4, 6), 16) || 0;
    return `rgba(${r},${g},${b},${clamp(Number(a != null ? a : 1), 0, 1)})`;
  }
  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = (ev) => resolve(String(ev.target.result || ""));
      r.onerror = () => reject(new Error("\u6587\u4EF6\u8BFB\u53D6\u5931\u8D25"));
      r.readAsDataURL(file);
    });
  }
  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error("\u56FE\u7247\u89E3\u7801\u5931\u8D25"));
      im.src = src;
    });
  }
  function colorPickerBlock(prefix, key, label, value) {
    const val = String(value || "#1E293B").toUpperCase();
    const dots = SWATCHES.map((hx) => `<button type="button" class="diy-sw-dot${hx.toUpperCase() === val ? " active" : ""}" data-${prefix}-cpk="${key}" data-${prefix}-cpv="${hx}" style="background:${hx}" title="${hx}"></button>`).join("");
    return `
      <div class="diy-prop-group">
        <div class="diy-prop-lbl"><span>${esc(label)}</span><span class="diy-hex-pill"><i class="diy-hex-dot" style="background:${val}"></i>${val}</span></div>
        <div class="diy-sw-grid">${dots}</div>
        <mdui-text-field variant="outlined" label="HEX \u8272\u503C" value="${val}" data-${prefix}-cph="${key}" maxlength="7"></mdui-text-field>
      </div>
    `;
  }
  class StudioController {
    constructor(opts) {
      this.apiJson = opts.apiJson;
      this.notify = opts.notify || function() {
      };
      this.getWatches = opts.getWatches || (() => []);
      this.getActiveToken = opts.getActiveToken || (() => "");
      this.onPublished = opts.onPublished || function() {
      };
      this.getDialEditor = opts.getDialEditor || (() => null);
      this.activeKind = "dial";
      this.editItemId = "";
      this.remixedFromId = "";
      this.remixedFromAuthor = "";
      this.allowRemix = true;
      this.tags = [];
      this.visibility = "public";
      this.busy = false;
      this._imgCache = /* @__PURE__ */ new Map();
      this.iconState = {
        name: "\u6211\u7684\u4E2A\u6027\u56FE\u6807\u5305",
        baseTemplate: "Icon_600",
        iconInfo: { IconName: "ToviCustomIcon", Version: 1 },
        style: {
          shape: "squircle",
          radius: 18,
          padding: 6,
          bgColor: "#1E293B",
          bgOpacity: 1,
          borderWidth: 0,
          borderColor: "#FFFFFF",
          brightness: 1,
          saturation: 1
        },
        slots: {}
        // filename -> dataUrl
      };
      this.wpState = {
        name: "\u6211\u7684\u4E2A\u6027\u58C1\u7EB8",
        width: 240,
        height: 240,
        bgColor: "#141824",
        bgColor2: "#E8492A",
        gradientAngle: 145,
        imageBase64: "",
        zoom: 1,
        panX: 0,
        panY: 0,
        filters: { brightness: 1, contrast: 1, saturation: 1, blur: 0, vignette: 0.15 },
        captionText: "",
        captionSize: 15,
        captionColor: "#FFFFFF",
        captionY: 204,
        jpgQuality: 86,
        showWatchOverlay: true,
        wallPaperInfo: { WallPaperName: "ToviCustomWP", Version: 1 }
      };
      this.hfState = {
        name: "\u6211\u7684\u5FAE\u804A\u5934\u50CF\u6846",
        ringStyle: "solid",
        ringWidth: 10,
        primaryColor: "#E8492A",
        secondaryColor: "#F59E0B",
        glowWidth: 4,
        badgeText: "TOVI",
        badgeBg: "#E8492A",
        badgeColor: "#FFFFFF",
        imageBase64: "",
        imageScale: 1,
        imageRotation: 0
      };
      this.comboState = {
        name: "\u6211\u7684\u4E2A\u6027\u6574\u5957\u4E3B\u9898",
        desc: "",
        parts: [],
        // full hydrated item summaries
        searchPool: [],
        sourceTab: "mine",
        query: ""
      };
    }
    initDOM() {
      const kindSeg = document.getElementById("studio-kind-seg");
      if (kindSeg) {
        kindSeg.addEventListener("change", (e) => {
          const v = e.target.value || "dial";
          if (v !== this.activeKind) this.switchKind(v);
        });
      }
      const draftsBtn = document.getElementById("studio-drafts-btn");
      if (draftsBtn) draftsBtn.addEventListener("click", () => this.openDraftsDialog());
      const saveDraftBtn = document.getElementById("studio-save-draft-btn");
      if (saveDraftBtn) saveDraftBtn.addEventListener("click", () => this.saveDraft());
      const clearEditBtn = document.getElementById("studio-clear-edit-btn");
      if (clearEditBtn) {
        clearEditBtn.addEventListener("click", () => {
          this.clearLineage();
          this.notify("\u5DF2\u9000\u51FA\u4E8C\u6B21\u7F16\u8F91/\u590D\u523B\u6A21\u5F0F\uFF0C\u5C06\u53D1\u5E03\u4E3A\u5168\u65B0\u4F5C\u54C1");
        });
      }
      const dlgDraftsClose = document.getElementById("dlg-drafts-close");
      if (dlgDraftsClose) {
        dlgDraftsClose.addEventListener("click", () => {
          const dlg = document.getElementById("dlg-drafts");
          if (dlg) dlg.open = false;
        });
      }
      this._initIconPane();
      this._initWallpaperPane();
      this._initHeadframePane();
      this._initComboPane();
      this.refreshDraftCount();
    }
    clearLineage() {
      this.editItemId = "";
      this.remixedFromId = "";
      this.remixedFromAuthor = "";
      this._syncLineageBanner();
    }
    _syncLineageBanner() {
      const banner = document.getElementById("studio-lineage-banner");
      const textEl = document.getElementById("studio-lineage-text");
      if (!banner || !textEl) return;
      if (this.editItemId) {
        textEl.textContent = `\u6B63\u5728\u4E8C\u6B21\u7F16\u8F91\u5DF2\u53D1\u5E03\u4F5C\u54C1 (${this.editItemId}) \u2014 \u63D0\u4EA4\u5C06\u539F\u5730\u8986\u76D6\u5347\u7EA7\u539F\u4F5C\u54C1`;
        banner.classList.remove("hidden");
      } else if (this.remixedFromId) {
        textEl.textContent = `\u6B63\u5728\u590D\u523B @${this.remixedFromAuthor || "\u539F\u4F5C\u8005"} \u7684\u4F5C\u54C1 (${this.remixedFromId}) \u2014 \u53D1\u5E03\u540E\u5C06\u81EA\u52A8\u6807\u6CE8\u6765\u6E90`;
        banner.classList.remove("hidden");
      } else {
        banner.classList.add("hidden");
      }
      const dialBtn = document.getElementById("diy-create-btn");
      if (dialBtn && this.activeKind === "dial") {
        dialBtn.textContent = "";
        dialBtn.innerHTML = `<span slot="icon" class="tovi-ic" data-icon="sparkles"></span>${this.editItemId ? "\u66F4\u65B0\u5DF2\u53D1\u5E03\u8868\u76D8\u5E76\u540C\u6B65\u624B\u8868" : "\u4E91\u7AEF\u7F16\u8BD1 4x \u8D85\u91C7\u6837\u8868\u76D8\u5E76\u63A8\u9001"}`;
        if (global.ToviIcons) global.ToviIcons.mount(dialBtn);
      }
    }
    switchKind(kind) {
      this.activeKind = kind;
      const seg = document.getElementById("studio-kind-seg");
      if (seg && seg.value !== kind) seg.value = kind;
      ["dial", "icon", "wallpaper", "headframe", "combo"].forEach((k) => {
        const el = document.getElementById("studio-pane-" + k);
        if (el) el.classList.toggle("hidden", k !== kind);
      });
      if (kind === "icon") this._renderIconAll();
      else if (kind === "wallpaper") this._renderWpAll();
      else if (kind === "headframe") this._renderHfAll();
      else if (kind === "combo") this._loadComboPool();
      this._syncLineageBanner();
      this.renderWatchChecklists();
    }
    renderWatchChecklists() {
      const watches = this.getWatches() || [];
      const activeTok = this.getActiveToken() || "";
      ["studio-icon-watches", "studio-wp-watches", "studio-hf-watches", "studio-combo-watches"].forEach((id) => {
        const box = document.getElementById(id);
        if (!box) return;
        if (!watches.length) {
          box.innerHTML = "";
          return;
        }
        box.innerHTML = watches.map((w) => `
          <mdui-checkbox class="watch-chk" value="${w.token}" ${w.token === activeTok ? "checked" : ""}>
            ${esc(w.alias || "\u624B\u8868")} (${w.token.slice(0, 4)}-${w.token.slice(4)})
          </mdui-checkbox>
        `).join("");
      });
    }
    _getCheckedTokens(boxId) {
      const box = document.getElementById(boxId);
      if (!box) return [];
      const out = [];
      box.querySelectorAll("mdui-checkbox").forEach((c) => {
        if (c.checked) out.push(c.value);
      });
      return out;
    }
    _parseTags(str) {
      return String(str || "").split(/[,，\s]+/).map((x) => x.trim().slice(0, 16)).filter(Boolean).slice(0, 8);
    }
    _currentProjectBundle() {
      const ed = this.getDialEditor();
      if (this.activeKind === "dial") {
        const pay = ed ? ed.buildPayload() : { name: "\u6211\u7684\u8868\u76D8", layout: {} };
        return { kind: "dial", name: pay.name, project: pay.layout, thumbnailDataUrl: this._captureCanvasThumb("diy-stage-canvas") };
      }
      if (this.activeKind === "icon") {
        return { kind: "icon", name: this.iconState.name, project: JSON.parse(JSON.stringify(this.iconState)), thumbnailDataUrl: this._captureCanvasThumb("studio-icon-canvas") };
      }
      if (this.activeKind === "wallpaper") {
        return { kind: "wallpaper", name: this.wpState.name, project: JSON.parse(JSON.stringify(this.wpState)), thumbnailDataUrl: this._captureCanvasThumb("studio-wp-canvas") };
      }
      if (this.activeKind === "headframe") {
        return { kind: "headframe", name: this.hfState.name, project: JSON.parse(JSON.stringify(this.hfState)), thumbnailDataUrl: this._captureCanvasThumb("studio-hf-canvas") };
      }
      return {
        kind: "combo",
        name: this.comboState.name,
        project: {
          name: this.comboState.name,
          desc: this.comboState.desc,
          partIds: this.comboState.parts.map((p) => p.id)
        },
        thumbnailDataUrl: ""
      };
    }
    _captureCanvasThumb(id) {
      const cv = document.getElementById(id);
      if (!cv) return "";
      try {
        const tmp = document.createElement("canvas");
        tmp.width = 120;
        tmp.height = 120;
        tmp.getContext("2d").drawImage(cv, 0, 0, 120, 120);
        return tmp.toDataURL("image/png");
      } catch (e) {
        return "";
      }
    }
    refreshDraftCount() {
      return __async(this, null, function* () {
        const badge = document.getElementById("studio-drafts-count");
        if (!this.getActiveToken || !this.getActiveToken()) {
          if (badge) badge.textContent = "0";
          return;
        }
        try {
          const res = yield this.apiJson("/api/v1/studio/drafts");
          if (badge && res && res.ok) {
            const n = (res.drafts || []).length;
            badge.textContent = String(n);
          }
        } catch (e) {
        }
      });
    }
    saveDraft() {
      return __async(this, null, function* () {
        const bundle = this._currentProjectBundle();
        try {
          const res = yield this.apiJson("/api/v1/studio/drafts", {
            method: "POST",
            body: JSON.stringify(bundle)
          });
          if (!res.ok) {
            this.notify(res.error || "\u4FDD\u5B58\u4E91\u7AEF\u8349\u7A3F\u5931\u8D25");
            return;
          }
          this.notify("\u5DF2\u4FDD\u5B58\u81F3\u4E91\u7AEF\u8349\u7A3F\u7BB1: " + (res.draft && res.draft.name || bundle.name));
          this.refreshDraftCount();
        } catch (e) {
          this.notify("\u4FDD\u5B58\u8349\u7A3F\u5931\u8D25: " + (e.message || e));
        }
      });
    }
    openDraftsDialog() {
      return __async(this, null, function* () {
        const dlg = document.getElementById("dlg-drafts");
        const listEl = document.getElementById("dlg-drafts-list");
        if (!dlg || !listEl) return;
        listEl.innerHTML = `<div style="padding:20px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u8BFB\u53D6\u4E91\u7AEF\u8349\u7A3F\u7BB1...</div>`;
        dlg.open = true;
        try {
          const res = yield this.apiJson("/api/v1/studio/drafts");
          if (!res.ok) {
            listEl.innerHTML = `<div style="padding:16px;color:rgb(var(--mdui-color-error));">${esc(res.error || "\u8BFB\u53D6\u5931\u8D25")}</div>`;
            return;
          }
          const drafts = res.drafts || [];
          if (!drafts.length) {
            listEl.innerHTML = `<div style="padding:28px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u6682\u65E0\u4E91\u7AEF\u8349\u7A3F\uFF0C\u5236\u4F5C\u65F6\u53EF\u968F\u65F6\u70B9\u51FB\u300C\u5B58\u8349\u7A3F\u300D\u5907\u4EFD\u5DE5\u7A0B</div>`;
            return;
          }
          const kindMap = { dial: "\u8868\u76D8", icon: "\u56FE\u6807\u5305", wallpaper: "\u58C1\u7EB8", headframe: "\u5934\u50CF\u6846", combo: "\u4E2A\u4EBA\u5957\u88C5" };
          listEl.innerHTML = drafts.map((d) => `
          <div class="draft-row">
            <img class="draft-thumb" src="${esc(d.thumbnailUrl || "/assets/logo_128.png")}" alt="" />
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(d.name)}</div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">${kindMap[d.kind] || d.kind} \xB7 \u66F4\u65B0\u4E8E ${esc(d.updatedAtText || "\u521A\u521A")}</div>
            </div>
            <mdui-button size="small" variant="tonal" data-draft-load="${esc(d.draftId)}">\u8F7D\u5165\u7F16\u8F91</mdui-button>
            <mdui-button-icon data-draft-del="${esc(d.draftId)}" title="\u5220\u9664\u8349\u7A3F"><span class="tovi-ic" data-icon="delete"></span></mdui-button-icon>
          </div>
        `).join("");
          if (global.ToviIcons) global.ToviIcons.mount(listEl);
          listEl.querySelectorAll("[data-draft-load]").forEach((b) => {
            b.addEventListener("click", () => __async(this, null, function* () {
              const did = b.dataset.draftLoad;
              b.loading = true;
              try {
                const dr = yield this.apiJson("/api/v1/studio/drafts/" + encodeURIComponent(did));
                if (!dr.ok || !dr.project) {
                  this.notify(dr.error || "\u8F7D\u5165\u8349\u7A3F\u5931\u8D25");
                  return;
                }
                this.clearLineage();
                yield this.loadProject(dr.draft.kind, dr.project, { name: dr.draft.name });
                dlg.open = false;
                this.notify("\u5DF2\u8F7D\u5165\u4E91\u7AEF\u8349\u7A3F: " + dr.draft.name);
              } finally {
                b.loading = false;
              }
            }));
          });
          listEl.querySelectorAll("[data-draft-del]").forEach((b) => {
            b.addEventListener("click", () => __async(this, null, function* () {
              const did = b.dataset.draftDel;
              const rr = yield this.apiJson("/api/v1/studio/drafts/" + encodeURIComponent(did), { method: "DELETE" });
              if (rr.ok) {
                this.notify("\u8349\u7A3F\u5DF2\u5220\u9664");
                this.openDraftsDialog();
                this.refreshDraftCount();
              } else {
                this.notify(rr.error || "\u5220\u9664\u5931\u8D25");
              }
            }));
          });
        } catch (e) {
          listEl.innerHTML = `<div style="padding:16px;color:rgb(var(--mdui-color-error));">${esc(e.message || e)}</div>`;
        }
      });
    }
    loadProject(kind, project, meta) {
      return __async(this, null, function* () {
        const m = meta || {};
        this.editItemId = m.editItemId || "";
        this.remixedFromId = m.remixedFromId || "";
        this.remixedFromAuthor = m.remixedFromAuthor || "";
        const nm = m.name || project && project.name || "";
        if (kind === "dial") {
          this.switchKind("dial");
          const ed = this.getDialEditor();
          if (ed) ed.loadLayout(project, nm);
          if (Array.isArray(m.tags)) {
            const ti = document.getElementById("diy-tags");
            if (ti) ti.value = m.tags.join(", ");
          }
        } else if (kind === "icon") {
          this.iconState = Object.assign({}, this.iconState, project, {
            style: Object.assign({}, this.iconState.style, project && project.style || {}),
            slots: Object.assign({}, project && project.slots || {}),
            name: nm || this.iconState.name
          });
          this.switchKind("icon");
        } else if (kind === "wallpaper") {
          this.wpState = Object.assign({}, this.wpState, project, {
            filters: Object.assign({}, this.wpState.filters, project && project.filters || {}),
            name: nm || this.wpState.name
          });
          this.switchKind("wallpaper");
        } else if (kind === "headframe") {
          this.hfState = Object.assign({}, this.hfState, project, { name: nm || this.hfState.name });
          this.switchKind("headframe");
        } else if (kind === "combo") {
          this.comboState.name = nm || this.comboState.name;
          this.comboState.desc = project && project.desc || "";
          const ids = project && Array.isArray(project.partIds) ? project.partIds : [];
          if (ids.length) {
            const resolved = [];
            for (const pid of ids) {
              try {
                const r = yield this.apiJson("/api/v1/items/" + encodeURIComponent(pid));
                if (r.ok && r.item) resolved.push(r.item);
              } catch (e) {
              }
            }
            this.comboState.parts = resolved;
          }
          this.switchKind("combo");
        }
        this._syncLineageBanner();
      });
    }
    _publishUnified(kind, payloadBody, btnId, statusId) {
      return __async(this, null, function* () {
        if (this.busy) return;
        const btn = document.getElementById(btnId);
        const st = statusId ? document.getElementById(statusId) : null;
        this.busy = true;
        if (btn) {
          btn.loading = true;
          btn.disabled = true;
        }
        try {
          const res = yield this.apiJson("/api/v1/studio/publish", {
            method: "POST",
            body: JSON.stringify(Object.assign({}, payloadBody, {
              kind,
              editItemId: this.editItemId || void 0,
              remixedFromId: this.remixedFromId || void 0,
              remixedFromAuthor: this.remixedFromAuthor || void 0
            }))
          });
          if (!res.ok) {
            const msg = res.error || "\u53D1\u5E03\u5931\u8D25";
            if (st) {
              st.textContent = msg;
              st.className = "diy-code-badge err";
            }
            this.notify(msg);
            return;
          }
          if (st) {
            st.textContent = `\u53D1\u5E03\u6210\u529F \xB7 ${res.item && res.item.id || ""}`;
            st.className = "diy-code-badge ok";
          }
          this.notify(this.editItemId ? "\u4F5C\u54C1\u5DF2\u66F4\u65B0\u5E76\u91CD\u65B0\u8FC7\u68C0\uFF01" : "\u4F5C\u54C1\u5DF2\u53D1\u5E03\u901A\u8FC7\u6821\u9A8C\u5E76\u540C\u6B65\u81F3\u624B\u8868\uFF01");
          this.clearLineage();
          this.onPublished(res);
        } catch (e) {
          this.notify("\u53D1\u5E03\u8BF7\u6C42\u5F02\u5E38: " + (e.message || e));
        } finally {
          this.busy = false;
          if (btn) {
            btn.loading = false;
            btn.disabled = false;
          }
        }
      });
    }
    // ==================== 2. Icon Pack Workbench ====================
    _initIconPane() {
      const batchBtn = document.getElementById("studio-icon-batch-btn");
      const batchInp = document.getElementById("studio-icon-batch-raw");
      const singleInp = document.getElementById("studio-icon-slot-raw");
      if (batchBtn && batchInp) {
        batchBtn.addEventListener("click", () => batchInp.click());
        batchInp.addEventListener("change", (e) => __async(this, null, function* () {
          var _a;
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (!files.length) return;
          let added = 0;
          const slotKeys = OEM_ICON_SLOTS.filter((s) => s.group !== "shield").map((s) => s.key);
          for (const f of files) {
            try {
              const durl = yield readFileAsDataUrl(f);
              const low = String(f.name || "").toLowerCase();
              let targetKey = (_a = OEM_ICON_SLOTS.find((s) => low.includes(s.key.replace(".png", "").toLowerCase()))) == null ? void 0 : _a.key;
              if (!targetKey) {
                targetKey = slotKeys.find((k) => !this.iconState.slots[k]) || slotKeys[added % slotKeys.length];
              }
              this.iconState.slots[targetKey] = durl;
              added++;
            } catch (err) {
            }
          }
          this.notify(`\u5DF2\u5BFC\u5165 ${added} \u679A\u56FE\u6807\u8D34\u56FE`);
          this._renderIconAll();
        }));
      }
      this._pendingIconSlotKey = "";
      if (singleInp) {
        singleInp.addEventListener("change", (e) => __async(this, null, function* () {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f || !this._pendingIconSlotKey) return;
          this.iconState.slots[this._pendingIconSlotKey] = yield readFileAsDataUrl(f);
          this._renderIconAll();
        }));
      }
      const tplSeg = document.getElementById("studio-icon-tpl-seg");
      if (tplSeg) {
        tplSeg.addEventListener("change", (e) => {
          this.iconState.baseTemplate = e.target.value === "none" ? "" : e.target.value;
          this._renderIconAll();
        });
      }
      const shapeSeg = document.getElementById("studio-icon-shape-seg");
      if (shapeSeg) {
        shapeSeg.addEventListener("change", (e) => {
          this.iconState.style.shape = e.target.value || "squircle";
          this._renderIconAll();
        });
      }
      const bindSl = (id, pathKey, scale, suffix) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", (e) => {
          const v = Number(e.target.value);
          this.iconState.style[pathKey] = scale ? v / scale : v;
          const b = el.parentElement && el.parentElement.querySelector("b");
          if (b) b.textContent = v + suffix;
          this._drawIconPreview();
          this._syncIconCode();
        });
      };
      bindSl("studio-icon-rad", "radius", 0, "px");
      bindSl("studio-icon-pad", "padding", 0, "px");
      bindSl("studio-icon-bdw", "borderWidth", 0, "px");
      bindSl("studio-icon-bri", "brightness", 100, "%");
      bindSl("studio-icon-sat", "saturation", 100, "%");
      const codeApply = document.getElementById("studio-icon-code-apply");
      if (codeApply) codeApply.addEventListener("click", () => this._applyIconCode());
      const codeVal = document.getElementById("studio-icon-code-validate");
      if (codeVal) codeVal.addEventListener("click", () => this._validateIconRemote());
      const pubBtn = document.getElementById("studio-icon-pub-btn");
      if (pubBtn) {
        pubBtn.addEventListener("click", () => {
          var _a, _b, _c, _d;
          const nm = (((_a = document.getElementById("studio-icon-name")) == null ? void 0 : _a.value) || "").trim() || this.iconState.name;
          this.iconState.name = nm;
          const vis = ((_b = document.getElementById("studio-icon-vis")) == null ? void 0 : _b.value) || "public";
          const allowR = ((_c = document.getElementById("studio-icon-remix")) == null ? void 0 : _c.checked) !== false;
          const tags = this._parseTags((_d = document.getElementById("studio-icon-tags")) == null ? void 0 : _d.value);
          const targets = this._getCheckedTokens("studio-icon-watches");
          this._publishUnified("icon", {
            name: nm,
            visibility: vis,
            allowRemix: allowR,
            tags,
            targetTokens: targets,
            spec: this.iconState
          }, "studio-icon-pub-btn", "studio-icon-status");
        });
      }
    }
    _renderIconAll() {
      const nm = document.getElementById("studio-icon-name");
      if (nm) nm.value = this.iconState.name;
      const tpl = document.getElementById("studio-icon-tpl-seg");
      if (tpl) tpl.value = this.iconState.baseTemplate || "none";
      const sh = document.getElementById("studio-icon-shape-seg");
      if (sh) sh.value = this.iconState.style.shape || "squircle";
      const cpHost = document.getElementById("studio-icon-colors");
      if (cpHost) {
        cpHost.innerHTML = colorPickerBlock("ic", "bgColor", "\u56FE\u6807\u5E95\u677F\u8272", this.iconState.style.bgColor) + colorPickerBlock("ic", "borderColor", "\u63CF\u8FB9\u989C\u8272", this.iconState.style.borderColor);
        cpHost.querySelectorAll("[data-ic-cpk]").forEach((b) => {
          b.addEventListener("click", () => {
            this.iconState.style[b.dataset.icCpk] = b.dataset.icCpv;
            this._renderIconAll();
          });
        });
        cpHost.querySelectorAll("[data-ic-cph]").forEach((inp) => {
          inp.addEventListener("change", (e) => {
            const v = String(e.target.value || "").trim();
            if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v)) {
              this.iconState.style[inp.dataset.icCph] = v.toUpperCase();
              this._renderIconAll();
            }
          });
        });
      }
      const grid = document.getElementById("studio-icon-slots-grid");
      if (grid) {
        grid.innerHTML = OEM_ICON_SLOTS.map((sl) => {
          const has = !!this.iconState.slots[sl.key];
          return `
            <div class="icon-slot-card${has ? " filled" : ""}" data-slot-key="${esc(sl.key)}">
              <div class="icon-slot-prev">
                ${has ? `<img src="${this.iconState.slots[sl.key]}" alt="" />` : `<span>${sl.group === "shield" ? "\u62A4\u76FE" : "\u7A7A"}</span>`}
              </div>
              <div class="icon-slot-meta">
                <b>${esc(sl.label)}</b>
                <small>${esc(sl.key)}</small>
              </div>
              ${has ? `<button type="button" class="diy-tool-btn" data-slot-clr="${esc(sl.key)}">\u6E05</button>` : ""}
            </div>
          `;
        }).join("");
        grid.querySelectorAll("[data-slot-key]").forEach((card) => {
          card.addEventListener("click", (ev) => {
            var _a;
            if (ev.target.closest("[data-slot-clr]")) return;
            this._pendingIconSlotKey = card.dataset.slotKey;
            (_a = document.getElementById("studio-icon-slot-raw")) == null ? void 0 : _a.click();
          });
        });
        grid.querySelectorAll("[data-slot-clr]").forEach((b) => {
          b.addEventListener("click", (ev) => {
            ev.stopPropagation();
            delete this.iconState.slots[b.dataset.slotClr];
            this._renderIconAll();
          });
        });
      }
      this._drawIconPreview();
      this._syncIconCode();
    }
    _drawIconPreview() {
      return __async(this, null, function* () {
        var _a;
        const cv = document.getElementById("studio-icon-canvas");
        if (!cv) return;
        const ctx = cv.getContext("2d");
        ctx.clearRect(0, 0, 240, 240);
        ctx.fillStyle = "#141822";
        ctx.fillRect(0, 0, 240, 240);
        if (this.iconState.slots["ic_ts_bg.png"]) {
          try {
            const bgIm = yield loadImg(this.iconState.slots["ic_ts_bg.png"]);
            ctx.drawImage(bgIm, 0, 0, 240, 240);
          } catch (e) {
          }
        }
        const st = this.iconState.style;
        const sampleSlots = OEM_ICON_SLOTS.filter((s) => s.group !== "shield").slice(0, 9);
        for (let i = 0; i < sampleSlots.length; i++) {
          const r = Math.floor(i / 3), c = i % 3;
          const x = 16 + c * 72, y = 16 + r * 72, sz = 64;
          ctx.save();
          const rad = st.shape === "circle" ? sz / 2 : st.shape === "square" ? 0 : Math.min(sz / 2, Number(st.radius || 18) * (64 / 86));
          ctx.beginPath();
          ctx.roundRect(x, y, sz, sz, rad);
          ctx.clip();
          if (st.shape !== "raw") {
            ctx.fillStyle = hexRgba(st.bgColor, (_a = st.bgOpacity) != null ? _a : 1);
            ctx.fillRect(x, y, sz, sz);
          }
          const durl = this.iconState.slots[sampleSlots[i].key];
          const pad = st.shape === "raw" ? 0 : Math.round(Number(st.padding || 6) * 64 / 86);
          if (durl) {
            try {
              const im = yield loadImg(durl);
              ctx.filter = `brightness(${st.brightness || 1}) saturate(${st.saturation || 1})`;
              ctx.drawImage(im, x + pad, y + pad, sz - pad * 2, sz - pad * 2);
              ctx.filter = "none";
            } catch (e) {
            }
          } else {
            ctx.fillStyle = "rgba(255,255,255,0.72)";
            ctx.font = "bold 11px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(sampleSlots[i].label.split("/")[0].slice(0, 4), x + sz / 2, y + sz / 2);
          }
          ctx.restore();
          if (st.borderWidth > 0 && st.shape !== "raw") {
            ctx.save();
            ctx.strokeStyle = st.borderColor || "#FFFFFF";
            ctx.lineWidth = Math.max(1, st.borderWidth * 64 / 86);
            ctx.beginPath();
            ctx.roundRect(x, y, sz, sz, rad);
            ctx.stroke();
            ctx.restore();
          }
        }
      });
    }
    _syncIconCode() {
      const ed = document.getElementById("studio-icon-code");
      if (!ed || document.activeElement === ed) return;
      const manifest = {
        iconInfo: this.iconState.iconInfo,
        baseTemplate: this.iconState.baseTemplate,
        style: this.iconState.style,
        uploadedSlots: Object.keys(this.iconState.slots).sort()
      };
      ed.value = JSON.stringify(manifest, null, 2);
    }
    _applyIconCode() {
      const ed = document.getElementById("studio-icon-code");
      const st = document.getElementById("studio-icon-status");
      if (!ed) return;
      try {
        const obj = JSON.parse(ed.value);
        if (obj.iconInfo && typeof obj.iconInfo === "object") this.iconState.iconInfo = obj.iconInfo;
        if (obj.baseTemplate !== void 0) this.iconState.baseTemplate = String(obj.baseTemplate || "");
        if (obj.style && typeof obj.style === "object") Object.assign(this.iconState.style, obj.style);
        if (st) {
          st.textContent = "\u4EE3\u7801\u5DF2\u5E94\u7528\u5230\u56FE\u6807\u753B\u5E03";
          st.className = "diy-code-badge ok";
        }
        this._renderIconAll();
      } catch (e) {
        if (st) {
          st.textContent = "JSON \u8BED\u6CD5\u9519\u8BEF: " + e.message;
          st.className = "diy-code-badge err";
        }
      }
    }
    _validateIconRemote() {
      return __async(this, null, function* () {
        var _a;
        const st = document.getElementById("studio-icon-status");
        if (st) {
          st.textContent = "\u6B63\u5728\u56FA\u4EF6\u6821\u9A8C...";
          st.className = "diy-code-badge";
        }
        const res = yield this.apiJson("/api/v1/studio/validate", {
          method: "POST",
          body: JSON.stringify({ kind: "icon", spec: this.iconState })
        });
        if (res.ok) {
          const sz = Math.max(1, Math.round((res.info && res.info.zipSize || 1024) / 1024));
          if (st) {
            st.textContent = `\u8FC7\u68C0\u901A\u8FC7 \xB7 ${res.info && res.info.icons || 0}\u6587\u4EF6 \xB7 ${sz}KB`;
            st.className = "diy-code-badge ok";
          }
          this.notify("\u56FE\u6807\u5305\u5168\u90E8\u901A\u8FC7\u9632\u5D29\u6E83\u62A4\u76FE\u4E0E 86\xD786 RGBA \u6821\u9A8C\uFF01");
        } else {
          const d = ((_a = (res.checks || []).find((c) => !c.ok)) == null ? void 0 : _a.detail) || res.error || "\u6821\u9A8C\u672A\u901A\u8FC7";
          if (st) {
            st.textContent = d;
            st.className = "diy-code-badge err";
          }
          this.notify("\u6821\u9A8C\u672A\u901A\u8FC7: " + d);
        }
      });
    }
    // ==================== 3. Wallpaper Workbench ====================
    _initWallpaperPane() {
      var _a, _b, _c;
      const upBtn = document.getElementById("studio-wp-up-btn");
      const upRaw = document.getElementById("studio-wp-raw");
      if (upBtn && upRaw) {
        upBtn.addEventListener("click", () => upRaw.click());
        upRaw.addEventListener("change", (e) => __async(this, null, function* () {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f) return;
          this.wpState.imageBase64 = yield readFileAsDataUrl(f);
          this.wpState.zoom = 1;
          this.wpState.panX = 0;
          this.wpState.panY = 0;
          this._renderWpAll();
        }));
      }
      const szSel = document.getElementById("studio-wp-size");
      if (szSel) {
        szSel.addEventListener("change", (e) => {
          const [w, h] = String(e.target.value || "240x240").split("x").map(Number);
          if (w && h) {
            this.wpState.width = w;
            this.wpState.height = h;
            this._renderWpAll();
          }
        });
      }
      const ovSw = document.getElementById("studio-wp-overlay");
      if (ovSw) {
        ovSw.addEventListener("change", (e) => {
          this.wpState.showWatchOverlay = Boolean(e.target.checked);
          this._drawWpPreview();
        });
      }
      const cv = document.getElementById("studio-wp-canvas");
      if (cv) {
        let drag = null;
        cv.addEventListener("pointerdown", (ev) => {
          drag = { x: ev.clientX, y: ev.clientY, px: this.wpState.panX, py: this.wpState.panY };
          cv.setPointerCapture(ev.pointerId);
        });
        cv.addEventListener("pointermove", (ev) => {
          if (!drag) return;
          this.wpState.panX = clamp(drag.px - (ev.clientX - drag.x) / 100, -1, 1);
          this.wpState.panY = clamp(drag.py - (ev.clientY - drag.y) / 100, -1, 1);
          this._drawWpPreview();
          this._syncWpCode();
        });
        cv.addEventListener("pointerup", () => {
          drag = null;
        });
      }
      const bindWpSl = (id, group, key, scale, suffix) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", (e) => {
          const v = Number(e.target.value);
          if (group) this.wpState[group][key] = scale ? v / scale : v;
          else this.wpState[key] = scale ? v / scale : v;
          const b = el.parentElement && el.parentElement.querySelector("b");
          if (b) b.textContent = v + suffix;
          this._drawWpPreview();
          this._syncWpCode();
        });
      };
      bindWpSl("studio-wp-zoom", null, "zoom", 100, "%");
      bindWpSl("studio-wp-bri", "filters", "brightness", 100, "%");
      bindWpSl("studio-wp-con", "filters", "contrast", 100, "%");
      bindWpSl("studio-wp-sat", "filters", "saturation", 100, "%");
      bindWpSl("studio-wp-vig", "filters", "vignette", 100, "%");
      bindWpSl("studio-wp-blur", "filters", "blur", 10, "px");
      const capInp = document.getElementById("studio-wp-caption");
      if (capInp) {
        capInp.addEventListener("input", (e) => {
          this.wpState.captionText = e.target.value;
          this._drawWpPreview();
          this._syncWpCode();
        });
      }
      (_a = document.getElementById("studio-wp-code-apply")) == null ? void 0 : _a.addEventListener("click", () => this._applyWpCode());
      (_b = document.getElementById("studio-wp-code-validate")) == null ? void 0 : _b.addEventListener("click", () => this._validateWpRemote());
      (_c = document.getElementById("studio-wp-pub-btn")) == null ? void 0 : _c.addEventListener("click", () => {
        var _a2, _b2, _c2, _d;
        const nm = (((_a2 = document.getElementById("studio-wp-name")) == null ? void 0 : _a2.value) || "").trim() || this.wpState.name;
        this.wpState.name = nm;
        const vis = ((_b2 = document.getElementById("studio-wp-vis")) == null ? void 0 : _b2.value) || "public";
        const allowR = ((_c2 = document.getElementById("studio-wp-remix")) == null ? void 0 : _c2.checked) !== false;
        const tags = this._parseTags((_d = document.getElementById("studio-wp-tags")) == null ? void 0 : _d.value);
        const targets = this._getCheckedTokens("studio-wp-watches");
        this._publishUnified("wallpaper", {
          name: nm,
          visibility: vis,
          allowRemix: allowR,
          tags,
          targetTokens: targets,
          spec: this.wpState
        }, "studio-wp-pub-btn", "studio-wp-status");
      });
    }
    _renderWpAll() {
      const nm = document.getElementById("studio-wp-name");
      if (nm) nm.value = this.wpState.name;
      const szSel = document.getElementById("studio-wp-size");
      if (szSel) szSel.value = `${this.wpState.width}x${this.wpState.height}`;
      const cap = document.getElementById("studio-wp-caption");
      if (cap) cap.value = this.wpState.captionText || "";
      const cpHost = document.getElementById("studio-wp-colors");
      if (cpHost) {
        cpHost.innerHTML = colorPickerBlock("wp", "bgColor", "\u65E0\u56FE\u9ED8\u8BA4\u6E10\u53D8\u8D77\u59CB\u8272", this.wpState.bgColor) + colorPickerBlock("wp", "bgColor2", "\u6E10\u53D8\u7ED3\u675F\u8272", this.wpState.bgColor2);
        cpHost.querySelectorAll("[data-wp-cpk]").forEach((b) => {
          b.addEventListener("click", () => {
            this.wpState[b.dataset.wpCpk] = b.dataset.wpCpv;
            this._renderWpAll();
          });
        });
        cpHost.querySelectorAll("[data-wp-cph]").forEach((inp) => {
          inp.addEventListener("change", (e) => {
            const v = String(e.target.value || "").trim();
            if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v)) {
              this.wpState[inp.dataset.wpCph] = v.toUpperCase();
              this._renderWpAll();
            }
          });
        });
      }
      this._drawWpPreview();
      this._syncWpCode();
    }
    _drawWpPreview() {
      return __async(this, null, function* () {
        const cv = document.getElementById("studio-wp-canvas");
        if (!cv) return;
        const tw = this.wpState.width || 240, th = this.wpState.height || 240;
        cv.width = tw;
        cv.height = th;
        const ctx = cv.getContext("2d");
        ctx.clearRect(0, 0, tw, th);
        const flt = this.wpState.filters || {};
        ctx.save();
        ctx.filter = `brightness(${flt.brightness || 1}) contrast(${flt.contrast || 1}) saturate(${flt.saturation || 1}) blur(${flt.blur || 0}px)`;
        if (this.wpState.imageBase64) {
          try {
            const im = yield loadImg(this.wpState.imageBase64);
            const rs = im.width / Math.max(1, im.height), rt = tw / Math.max(1, th);
            const baseW = rs > rt ? im.height * rt : im.width;
            const baseH = rs > rt ? im.height : im.width / rt;
            const cw = baseW / (this.wpState.zoom || 1);
            const ch = baseH / (this.wpState.zoom || 1);
            const cx = im.width / 2 + (this.wpState.panX || 0) * Math.max(0, (im.width - cw) / 2);
            const cy = im.height / 2 + (this.wpState.panY || 0) * Math.max(0, (im.height - ch) / 2);
            ctx.drawImage(im, clamp(cx - cw / 2, 0, im.width - cw), clamp(cy - ch / 2, 0, im.height - ch), cw, ch, 0, 0, tw, th);
          } catch (e) {
          }
        } else {
          const g = ctx.createLinearGradient(0, 0, tw, th);
          g.addColorStop(0, this.wpState.bgColor || "#141824");
          g.addColorStop(1, this.wpState.bgColor2 || "#E8492A");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, tw, th);
        }
        ctx.restore();
        if ((flt.vignette || 0) > 0.02) {
          const rg = ctx.createRadialGradient(tw / 2, th / 2, tw * 0.2, tw / 2, th / 2, Math.max(tw, th) * 0.7);
          rg.addColorStop(0, "rgba(0,0,0,0)");
          rg.addColorStop(1, `rgba(0,0,0,${clamp(flt.vignette, 0, 0.9)})`);
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, tw, th);
        }
        if (this.wpState.captionText) {
          ctx.fillStyle = this.wpState.captionColor || "#FFFFFF";
          ctx.font = `bold ${this.wpState.captionSize || 15}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(this.wpState.captionText, tw / 2, this.wpState.captionY || th - 26);
        }
        if (this.wpState.showWatchOverlay) {
          ctx.save();
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.shadowColor = "rgba(0,0,0,0.55)";
          ctx.shadowBlur = 4;
          ctx.font = "bold 36px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("10:09", tw / 2, 56);
          ctx.font = "600 13px sans-serif";
          ctx.fillText("12/15 \u5468\u4E8C", tw / 2, 78);
          ctx.restore();
        }
      });
    }
    _syncWpCode() {
      const ed = document.getElementById("studio-wp-code");
      if (!ed || document.activeElement === ed) return;
      const spec = Object.assign({}, this.wpState);
      delete spec.imageBase64;
      delete spec.showWatchOverlay;
      ed.value = JSON.stringify(spec, null, 2);
    }
    _applyWpCode() {
      const ed = document.getElementById("studio-wp-code");
      const st = document.getElementById("studio-wp-status");
      if (!ed) return;
      try {
        const obj = JSON.parse(ed.value);
        Object.assign(this.wpState, obj, {
          filters: Object.assign({}, this.wpState.filters, obj.filters || {})
        });
        if (st) {
          st.textContent = "\u4EE3\u7801\u5DF2\u5E94\u7528\u5230\u58C1\u7EB8\u753B\u5E03";
          st.className = "diy-code-badge ok";
        }
        this._renderWpAll();
      } catch (e) {
        if (st) {
          st.textContent = "JSON \u8BED\u6CD5\u9519\u8BEF: " + e.message;
          st.className = "diy-code-badge err";
        }
      }
    }
    _validateWpRemote() {
      return __async(this, null, function* () {
        var _a;
        const st = document.getElementById("studio-wp-status");
        if (st) {
          st.textContent = "\u6B63\u5728\u6821\u9A8C\u58C1\u7EB8\u56FA\u4EF6\u89C4\u683C...";
          st.className = "diy-code-badge";
        }
        const res = yield this.apiJson("/api/v1/studio/validate", {
          method: "POST",
          body: JSON.stringify({ kind: "wallpaper", spec: this.wpState })
        });
        if (res.ok) {
          const info = res.info || {};
          if (st) {
            st.textContent = `\u8FC7\u68C0 \xB7 ${info.resolution || "240x240"} \xB7 ZIP ${Math.max(1, Math.round((info.zipSize || 1024) / 1024))}KB \xB7 \u76F4\u88C5JPG ${Math.max(1, Math.round((info.jpgSize || 1024) / 1024))}KB`;
            st.className = "diy-code-badge ok";
          }
          this.notify("\u58C1\u7EB8\u7B26\u5408 Baseline YUV420 \u4E0E WallPaperInfo.txt \u56FA\u4EF6\u89C4\u8303\uFF01");
        } else {
          const d = ((_a = (res.checks || []).find((c) => !c.ok)) == null ? void 0 : _a.detail) || res.error || "\u6821\u9A8C\u5931\u8D25";
          if (st) {
            st.textContent = d;
            st.className = "diy-code-badge err";
          }
          this.notify("\u58C1\u7EB8\u6821\u9A8C\u5931\u8D25: " + d);
        }
      });
    }
    // ==================== 4. HeadFrame Workbench ====================
    _initHeadframePane() {
      var _a, _b, _c, _d, _e, _f;
      const upBtn = document.getElementById("studio-hf-up-btn");
      const upRaw = document.getElementById("studio-hf-raw");
      if (upBtn && upRaw) {
        upBtn.addEventListener("click", () => upRaw.click());
        upRaw.addEventListener("change", (e) => __async(this, null, function* () {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f) return;
          this.hfState.imageBase64 = yield readFileAsDataUrl(f);
          this._renderHfAll();
        }));
      }
      (_a = document.getElementById("studio-hf-clr-img")) == null ? void 0 : _a.addEventListener("click", () => {
        this.hfState.imageBase64 = "";
        this._renderHfAll();
      });
      (_b = document.getElementById("studio-hf-ring-seg")) == null ? void 0 : _b.addEventListener("change", (e) => {
        this.hfState.ringStyle = e.target.value || "solid";
        this._renderHfAll();
      });
      const bindHf = (id, key, scale, suf) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", (e) => {
          const v = Number(e.target.value);
          this.hfState[key] = scale ? v / scale : v;
          const b = el.parentElement && el.parentElement.querySelector("b");
          if (b) b.textContent = v + suf;
          this._drawHfPreview();
          this._syncHfCode();
        });
      };
      bindHf("studio-hf-rw", "ringWidth", 0, "px");
      bindHf("studio-hf-glow", "glowWidth", 0, "px");
      bindHf("studio-hf-scale", "imageScale", 100, "%");
      bindHf("studio-hf-rot", "imageRotation", 0, "\xB0");
      (_c = document.getElementById("studio-hf-badge")) == null ? void 0 : _c.addEventListener("input", (e) => {
        this.hfState.badgeText = e.target.value;
        this._drawHfPreview();
        this._syncHfCode();
      });
      (_d = document.getElementById("studio-hf-code-apply")) == null ? void 0 : _d.addEventListener("click", () => this._applyHfCode());
      (_e = document.getElementById("studio-hf-code-validate")) == null ? void 0 : _e.addEventListener("click", () => this._validateHfRemote());
      (_f = document.getElementById("studio-hf-pub-btn")) == null ? void 0 : _f.addEventListener("click", () => {
        var _a2, _b2, _c2, _d2;
        const nm = (((_a2 = document.getElementById("studio-hf-name")) == null ? void 0 : _a2.value) || "").trim() || this.hfState.name;
        this.hfState.name = nm;
        const vis = ((_b2 = document.getElementById("studio-hf-vis")) == null ? void 0 : _b2.value) || "public";
        const allowR = ((_c2 = document.getElementById("studio-hf-remix")) == null ? void 0 : _c2.checked) !== false;
        const tags = this._parseTags((_d2 = document.getElementById("studio-hf-tags")) == null ? void 0 : _d2.value);
        const targets = this._getCheckedTokens("studio-hf-watches");
        this._publishUnified("headframe", {
          name: nm,
          visibility: vis,
          allowRemix: allowR,
          tags,
          targetTokens: targets,
          spec: this.hfState
        }, "studio-hf-pub-btn", "studio-hf-status");
      });
    }
    _renderHfAll() {
      const nm = document.getElementById("studio-hf-name");
      if (nm) nm.value = this.hfState.name;
      const rs = document.getElementById("studio-hf-ring-seg");
      if (rs) rs.value = this.hfState.ringStyle || "solid";
      const bd = document.getElementById("studio-hf-badge");
      if (bd) bd.value = this.hfState.badgeText || "";
      const cpHost = document.getElementById("studio-hf-colors");
      if (cpHost) {
        cpHost.innerHTML = colorPickerBlock("hf", "primaryColor", "\u4E3B\u73AF\u6E10\u53D8\u8272 1", this.hfState.primaryColor) + colorPickerBlock("hf", "secondaryColor", "\u4E3B\u73AF\u6E10\u53D8\u8272 2", this.hfState.secondaryColor) + colorPickerBlock("hf", "badgeBg", "\u5E95\u90E8\u5FBD\u7AE0\u5E95\u8272", this.hfState.badgeBg);
        cpHost.querySelectorAll("[data-hf-cpk]").forEach((b) => {
          b.addEventListener("click", () => {
            this.hfState[b.dataset.hfCpk] = b.dataset.hfCpv;
            this._renderHfAll();
          });
        });
        cpHost.querySelectorAll("[data-hf-cph]").forEach((inp) => {
          inp.addEventListener("change", (e) => {
            const v = String(e.target.value || "").trim();
            if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v)) {
              this.hfState[inp.dataset.hfCph] = v.toUpperCase();
              this._renderHfAll();
            }
          });
        });
      }
      this._drawHfPreview();
      this._syncHfCode();
    }
    _drawHfPreview() {
      return __async(this, null, function* () {
        for (const [cid, sz] of [["studio-hf-canvas", 130], ["studio-hf-mini-canvas", 88]]) {
          const cv = document.getElementById(cid);
          if (!cv) continue;
          const ctx = cv.getContext("2d");
          ctx.clearRect(0, 0, sz, sz);
          ctx.fillStyle = "#1E293B";
          ctx.beginPath();
          ctx.arc(sz / 2, sz / 2, sz * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#64748B";
          ctx.beginPath();
          ctx.arc(sz / 2, sz * 0.43, sz * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(sz / 2, sz * 0.72, sz * 0.22, Math.PI, 0);
          ctx.fill();
          const k = sz / 130;
          const s = this.hfState;
          if (s.ringStyle !== "none") {
            const rw = (s.ringWidth || 10) * k;
            const gl = (s.glowWidth || 0) * k;
            const pad = Math.max(2 * k, gl + 2 * k + rw / 2);
            ctx.save();
            if (gl > 0) {
              ctx.shadowColor = s.primaryColor || "#E8492A";
              ctx.shadowBlur = gl * 1.5;
            }
            if (s.ringStyle === "double") {
              ctx.strokeStyle = s.primaryColor || "#E8492A";
              ctx.lineWidth = Math.max(2, rw * 0.5);
              ctx.beginPath();
              ctx.arc(sz / 2, sz / 2, sz / 2 - pad, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = s.secondaryColor || "#F59E0B";
              ctx.lineWidth = Math.max(1, rw * 0.33);
              ctx.beginPath();
              ctx.arc(sz / 2, sz / 2, sz / 2 - pad - rw * 0.75, 0, Math.PI * 2);
              ctx.stroke();
            } else if (s.ringStyle === "dashed") {
              ctx.lineWidth = rw;
              for (let deg = 0; deg < 360; deg += 20) {
                ctx.strokeStyle = deg / 20 % 2 === 0 ? s.primaryColor || "#E8492A" : s.secondaryColor || "#F59E0B";
                ctx.beginPath();
                ctx.arc(sz / 2, sz / 2, sz / 2 - pad, deg * Math.PI / 180, (deg + 12) * Math.PI / 180);
                ctx.stroke();
              }
            } else {
              const grad = ctx.createLinearGradient(0, 0, sz, sz);
              grad.addColorStop(0, s.primaryColor || "#E8492A");
              grad.addColorStop(1, s.secondaryColor || "#F59E0B");
              ctx.strokeStyle = grad;
              ctx.lineWidth = rw;
              ctx.beginPath();
              ctx.arc(sz / 2, sz / 2, sz / 2 - pad, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }
          if (s.imageBase64) {
            try {
              const im = yield loadImg(s.imageBase64);
              ctx.save();
              ctx.translate(sz / 2, sz / 2);
              ctx.rotate((s.imageRotation || 0) * Math.PI / 180);
              const t = sz * (s.imageScale || 1);
              ctx.drawImage(im, -t / 2, -t / 2, t, t);
              ctx.restore();
            } catch (e) {
            }
          }
          const bt = String(s.badgeText || "").trim().slice(0, 6);
          if (bt) {
            ctx.save();
            ctx.font = `bold ${Math.round(12 * k)}px sans-serif`;
            const tw = ctx.measureText(bt).width;
            const bw = tw + 14 * k, bh = 18 * k;
            const bx = (sz - bw) / 2, by = sz - bh - 4 * k;
            ctx.fillStyle = s.badgeBg || "#E8492A";
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, bh / 2);
            ctx.fill();
            ctx.fillStyle = s.badgeColor || "#FFFFFF";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(bt, sz / 2, by + bh / 2 + 0.5);
            ctx.restore();
          }
        }
      });
    }
    _syncHfCode() {
      const ed = document.getElementById("studio-hf-code");
      if (!ed || document.activeElement === ed) return;
      const spec = Object.assign({}, this.hfState);
      delete spec.imageBase64;
      spec.outputs = ["ic_head_frame.png (130x130 RGBA)", "ic_mc_head_frame.png (88x88 RGBA)"];
      ed.value = JSON.stringify(spec, null, 2);
    }
    _applyHfCode() {
      const ed = document.getElementById("studio-hf-code");
      const st = document.getElementById("studio-hf-status");
      if (!ed) return;
      try {
        const obj = JSON.parse(ed.value);
        delete obj.outputs;
        Object.assign(this.hfState, obj);
        if (st) {
          st.textContent = "\u4EE3\u7801\u5DF2\u5E94\u7528\u5230\u5934\u50CF\u6846\u753B\u5E03";
          st.className = "diy-code-badge ok";
        }
        this._renderHfAll();
      } catch (e) {
        if (st) {
          st.textContent = "JSON \u8BED\u6CD5\u9519\u8BEF: " + e.message;
          st.className = "diy-code-badge err";
        }
      }
    }
    _validateHfRemote() {
      return __async(this, null, function* () {
        var _a;
        const st = document.getElementById("studio-hf-status");
        if (st) {
          st.textContent = "\u6B63\u5728\u53CC\u5C3A\u5BF8 RGBA \u6821\u9A8C...";
          st.className = "diy-code-badge";
        }
        const res = yield this.apiJson("/api/v1/studio/validate", {
          method: "POST",
          body: JSON.stringify({ kind: "headframe", spec: this.hfState })
        });
        if (res.ok) {
          const sz = Math.max(1, Math.round((res.info && res.info.zipSize || 1024) / 1024));
          if (st) {
            st.textContent = `\u8FC7\u68C0 \xB7 130x130 + 88x88 RGBA \xB7 ${sz}KB`;
            st.className = "diy-code-badge ok";
          }
          this.notify("\u5934\u50CF\u6846\u53CC\u5C3A\u5BF8\u5C01\u88C5\u6821\u9A8C\u901A\u8FC7\uFF01");
        } else {
          const d = ((_a = (res.checks || []).find((c) => !c.ok)) == null ? void 0 : _a.detail) || res.error || "\u6821\u9A8C\u5931\u8D25";
          if (st) {
            st.textContent = d;
            st.className = "diy-code-badge err";
          }
          this.notify("\u5934\u50CF\u6846\u6821\u9A8C\u5931\u8D25: " + d);
        }
      });
    }
    // ==================== 5. Personal Combo Workbench ====================
    _initComboPane() {
      var _a, _b, _c, _d, _e;
      (_a = document.getElementById("studio-combo-src-seg")) == null ? void 0 : _a.addEventListener("change", (e) => {
        this.comboState.sourceTab = e.target.value || "mine";
        this._loadComboPool();
      });
      (_b = document.getElementById("studio-combo-search")) == null ? void 0 : _b.addEventListener("input", (e) => {
        this.comboState.query = String(e.target.value || "").trim().toLowerCase();
        this._renderComboPicker();
      });
      (_c = document.getElementById("studio-combo-code-apply")) == null ? void 0 : _c.addEventListener("click", () => this._applyComboCode());
      (_d = document.getElementById("studio-combo-code-validate")) == null ? void 0 : _d.addEventListener("click", () => this._validateComboRemote());
      (_e = document.getElementById("studio-combo-pub-btn")) == null ? void 0 : _e.addEventListener("click", () => {
        var _a2, _b2, _c2, _d2, _e2;
        const nm = (((_a2 = document.getElementById("studio-combo-name")) == null ? void 0 : _a2.value) || "").trim() || this.comboState.name;
        this.comboState.name = nm;
        const desc = (((_b2 = document.getElementById("studio-combo-desc")) == null ? void 0 : _b2.value) || "").trim();
        this.comboState.desc = desc;
        const vis = ((_c2 = document.getElementById("studio-combo-vis")) == null ? void 0 : _c2.value) || "public";
        const allowR = ((_d2 = document.getElementById("studio-combo-remix")) == null ? void 0 : _d2.checked) !== false;
        const tags = this._parseTags((_e2 = document.getElementById("studio-combo-tags")) == null ? void 0 : _e2.value);
        const targets = this._getCheckedTokens("studio-combo-watches");
        this._publishUnified("combo", {
          name: nm,
          desc,
          visibility: vis,
          allowRemix: allowR,
          tags,
          targetTokens: targets,
          spec: { partIds: this.comboState.parts.map((p) => p.id), name: nm, desc }
        }, "studio-combo-pub-btn", "studio-combo-status");
      });
    }
    _loadComboPool() {
      return __async(this, null, function* () {
        const box = document.getElementById("studio-combo-pool");
        if (box) box.innerHTML = `<div style="padding:16px;font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u52A0\u8F7D\u53EF\u7528\u4F5C\u54C1...</div>`;
        try {
          if (this.comboState.sourceTab === "mine") {
            const r = yield this.apiJson("/api/v1/uploads/mine");
            this.comboState.searchPool = (r.items || []).filter((x) => !x.isCombo);
          } else {
            const [r1, r2] = yield Promise.all([
              this.apiJson("/api/v1/catalog?category=all&pageSize=80"),
              this.apiJson("/api/v1/catalog?category=diy&pageSize=50")
            ]);
            this.comboState.searchPool = [...r2.items || [], ...r1.items || []].filter((x) => !x.isCombo);
          }
        } catch (e) {
          this.comboState.searchPool = [];
        }
        this._renderComboPicker();
        this._renderComboSelected();
      });
    }
    _partSlotCat(it) {
      if (it.category === "diy") return Number(it.resType) === 19 ? "font" : "dial";
      return it.category || "dial";
    }
    _renderComboPicker() {
      const box = document.getElementById("studio-combo-pool");
      if (!box) return;
      const q = this.comboState.query || "";
      const list = (this.comboState.searchPool || []).filter((it) => {
        if (!q) return true;
        return String(it.name || "").toLowerCase().includes(q) || String(it.id || "").toLowerCase().includes(q);
      }).slice(0, 36);
      if (!list.length) {
        box.innerHTML = `<div style="padding:16px;font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">\u672A\u627E\u5230\u53EF\u9009\u4F5C\u54C1\uFF08\u6216\u5207\u6362\u201C\u5927\u5385\u516C\u5F00\u4F5C\u54C1\u201D\u6DF7\u642D\uFF09</div>`;
        return;
      }
      const pickedIds = new Set(this.comboState.parts.map((p) => p.id));
      const pickedCats = new Set(this.comboState.parts.map((p) => this._partSlotCat(p)));
      const catNames = { dial: "\u8868\u76D8", icon: "\u56FE\u6807", font: "\u5B57\u4F53", wallpaper: "\u58C1\u7EB8", headframe: "\u5934\u50CF\u6846" };
      box.innerHTML = list.map((it) => {
        const sc = this._partSlotCat(it);
        const sel = pickedIds.has(it.id);
        const dupCat = !sel && pickedCats.has(sc);
        return `
          <div class="combo-pick-card${sel ? " selected" : ""}${dupCat ? " muted" : ""}" data-cpick-id="${esc(it.id)}">
            <img src="${esc(it.previewUrl || "/assets/logo_128.png")}" alt="" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.name)}</div>
              <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">${catNames[sc] || sc} \xB7 ${it.sizeKb || 0}KB \xB7 ${esc(it.author || "\u521B\u4F5C\u8005")}</div>
            </div>
            <mdui-button size="small" variant="${sel ? "filled" : "tonal"}">${sel ? "\u5DF2\u9009" : dupCat ? "\u66FF\u6362" : "\u52A0\u5165"}</mdui-button>
          </div>
        `;
      }).join("");
      box.querySelectorAll("[data-cpick-id]").forEach((row) => {
        row.addEventListener("click", () => {
          const it = this.comboState.searchPool.find((x) => x.id === row.dataset.cpickId);
          if (!it) return;
          const idx = this.comboState.parts.findIndex((p) => p.id === it.id);
          if (idx >= 0) {
            this.comboState.parts.splice(idx, 1);
          } else {
            const sc = this._partSlotCat(it);
            this.comboState.parts = this.comboState.parts.filter((p) => this._partSlotCat(p) !== sc);
            if (this.comboState.parts.length >= 5) {
              this.notify("\u4E2A\u4EBA\u5957\u88C5\u6700\u591A\u7EC4\u5408 5 \u4E2A\u90E8\u4EF6");
              return;
            }
            this.comboState.parts.push(it);
          }
          this._renderComboPicker();
          this._renderComboSelected();
        });
      });
    }
    _renderComboSelected() {
      const nm = document.getElementById("studio-combo-name");
      if (nm && !nm.value) nm.value = this.comboState.name;
      const box = document.getElementById("studio-combo-selected");
      if (box) {
        if (!this.comboState.parts.length) {
          box.innerHTML = `<div class="diy-empty-tip">\u8BF7\u4ECE\u5DE6\u4FA7\u6311\u9009 2~5 \u4E2A\u4E0D\u540C\u5206\u7C7B\u7684\u4F5C\u54C1\uFF08\u4F8B\u5982\uFF1A\u81EA\u5236\u8868\u76D8 + \u56FE\u6807\u5305 + \u5168\u5C40\u5B57\u4F53\uFF09</div>`;
        } else {
          const totKb = this.comboState.parts.reduce((s, p) => s + Number(p.sizeKb || 0), 0);
          box.innerHTML = `
            <div style="font-size:12.5px;font-weight:700;margin-bottom:6px;">\u5DF2\u9009 ${this.comboState.parts.length} \u4E2A\u90E8\u4EF6 \xB7 \u5408\u8BA1 ${totKb}KB</div>
            <div class="combo-sel-list">
              ${this.comboState.parts.map((p) => `
                <div class="combo-sel-chip">
                  <img src="${esc(p.previewUrl || "/assets/logo_128.png")}" alt="" />
                  <span>${esc(p.name)}</span>
                  <button type="button" class="diy-tool-btn" data-csel-rm="${esc(p.id)}">\u79FB\u9664</button>
                </div>
              `).join("")}
            </div>
          `;
          box.querySelectorAll("[data-csel-rm]").forEach((b) => {
            b.addEventListener("click", () => {
              this.comboState.parts = this.comboState.parts.filter((p) => p.id !== b.dataset.cselRm);
              this._renderComboPicker();
              this._renderComboSelected();
            });
          });
        }
      }
      this._syncComboCode();
    }
    _syncComboCode() {
      const ed = document.getElementById("studio-combo-code");
      if (!ed || document.activeElement === ed) return;
      ed.value = JSON.stringify({
        name: this.comboState.name,
        desc: this.comboState.desc,
        partIds: this.comboState.parts.map((p) => p.id),
        partsSummary: this.comboState.parts.map((p) => ({ id: p.id, name: p.name, category: p.category, resType: p.resType, sizeKb: p.sizeKb }))
      }, null, 2);
    }
    _applyComboCode() {
      return __async(this, null, function* () {
        const ed = document.getElementById("studio-combo-code");
        const st = document.getElementById("studio-combo-status");
        if (!ed) return;
        try {
          const obj = JSON.parse(ed.value);
          if (obj.name) this.comboState.name = String(obj.name);
          if (obj.desc !== void 0) this.comboState.desc = String(obj.desc || "");
          if (Array.isArray(obj.partIds)) {
            const next = [];
            for (const pid of obj.partIds.slice(0, 5)) {
              const hit = this.comboState.searchPool.find((x) => x.id === pid) || this.comboState.parts.find((x) => x.id === pid);
              if (hit) next.push(hit);
              else {
                const r = yield this.apiJson("/api/v1/items/" + encodeURIComponent(pid));
                if (r.ok && r.item) next.push(r.item);
              }
            }
            this.comboState.parts = next;
          }
          if (st) {
            st.textContent = "\u6E05\u5355\u4EE3\u7801\u5DF2\u540C\u6B65";
            st.className = "diy-code-badge ok";
          }
          this._renderComboPicker();
          this._renderComboSelected();
        } catch (e) {
          if (st) {
            st.textContent = "JSON \u8BED\u6CD5\u9519\u8BEF: " + e.message;
            st.className = "diy-code-badge err";
          }
        }
      });
    }
    _validateComboRemote() {
      return __async(this, null, function* () {
        var _a;
        const st = document.getElementById("studio-combo-status");
        if (st) {
          st.textContent = "\u6B63\u5728\u6821\u9A8C\u5957\u88C5\u90E8\u4EF6...";
          st.className = "diy-code-badge";
        }
        const res = yield this.apiJson("/api/v1/studio/validate", {
          method: "POST",
          body: JSON.stringify({ kind: "combo", spec: { partIds: this.comboState.parts.map((p) => p.id) } })
        });
        if (res.ok) {
          const d = res.checks && res.checks[0] && res.checks[0].detail || "\u8DE8\u5206\u7C7B\u5957\u88C5\u6821\u9A8C\u901A\u8FC7";
          if (st) {
            st.textContent = d;
            st.className = "diy-code-badge ok";
          }
          this.notify(d);
        } else {
          const d = ((_a = (res.checks || []).find((c) => !c.ok)) == null ? void 0 : _a.detail) || res.error || "\u6821\u9A8C\u5931\u8D25";
          if (st) {
            st.textContent = d;
            st.className = "diy-code-badge err";
          }
          this.notify(d);
        }
      });
    }
  }
  global.ToviStudioModules = {
    create: (opts) => new StudioController(opts)
  };
})(window);
