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
  let W = 240;
  let H = 240;
  const VIEW_W = 360;
  let SCALE = VIEW_W / W;
  const SWATCH_COLORS = [
    "#FFFFFF",
    "#E2E8F0",
    "#94A3B8",
    "#18181B",
    "#E8492A",
    "#F59E0B",
    "#10B981",
    "#06B6D4",
    "#3B82F6",
    "#8B5CF6",
    "#EC4899",
    "#0F172A"
  ];
  const WIDGET_CATALOG = [
    { type: "time_hhmm", label: "\u6570\u5B57\u65F6\u949F", icon: "clock" },
    { type: "analog_hands", label: "\u6307\u9488\u4E09\u9488", icon: "analog" },
    { type: "date", label: "\u65E5\u671F", icon: "calendar" },
    { type: "week", label: "\u661F\u671F", icon: "text" },
    { type: "battery", label: "\u7535\u91CF", icon: "battery" },
    { type: "step", label: "\u6B65\u6570", icon: "steps" },
    { type: "shortcut", label: "\u5FEB\u6377\u5165\u53E3", icon: "shortcut" },
    { type: "text", label: "\u81EA\u5B9A\u4E49\u6587\u5B57", icon: "edit" },
    { type: "shape", label: "\u51E0\u4F55\u5F62\u72B6", icon: "shapes" },
    { type: "arc", label: "\u5706\u5F27\u4EEA\u8868", icon: "dial_ring" },
    { type: "line", label: "\u81EA\u7531\u7EBF\u6BB5", icon: "nudge" },
    { type: "polygon", label: "\u591A\u8FB9\u5F62", icon: "sparkles" },
    { type: "radial_ticks", label: "\u8F90\u5C04\u523B\u5EA6", icon: "dial_ring" },
    { type: "sticker", label: "\u8D34\u7EB8\u56FE\u7247", icon: "image" },
    { type: "gif", label: "GIF\u52A8\u56FE", icon: "gif" },
    { type: "bezel", label: "\u523B\u5EA6\u73AF", icon: "dial_ring" }
  ];
  const VALID_DIAL_MODULES = /* @__PURE__ */ new Set([
    "OTHER",
    "BG",
    "MULTI_BG",
    "WEEK",
    "DATE_MONTH_BIT1",
    "DATE_MONTH_BIT0",
    "DATE_SEPARATOR",
    "DATE_DAY_BIT1",
    "DATE_DAY_BIT0",
    "DATE_NUM",
    "DATE_MON",
    "TIME_HOUR_BIT1",
    "TIME_HOUR_BIT0",
    "TIME_SEPARATOR",
    "TIME_MINUTE_BIT1",
    "TIME_MINUTE_BIT0",
    "TIME_POINTER_HOUR",
    "TIME_POINTER_MINUTE",
    "TIME_POINTER_SECOND",
    "DATA_STEP",
    "DATA_BATTERY",
    "STEP",
    "CALORIE",
    "DURATION",
    "BATTERY",
    "APP_ENTRY"
  ]);
  const VALID_DIAL_TYPES = /* @__PURE__ */ new Set(["PNG", "GIF", "TXT", "LAYER"]);
  const SHORTCUT_LABELS = {
    wechat: "\u5FAE\u804A",
    weather: "\u5929\u6C14",
    sport: "\u8FD0\u52A8",
    step: "\u8BA1\u6B65",
    alarm: "\u95F9\u949F",
    stopwatch: "\u79D2\u8868",
    album: "\u76F8\u518C",
    setting: "\u8BBE\u7F6E",
    camera: "\u76F8\u673A",
    phone: "\u7535\u8BDD"
  };
  const SINGLETON_TYPES = /* @__PURE__ */ new Set(["time_hhmm", "analog_hands", "date", "week", "battery", "step"]);
  let uidCounter = 1;
  function nextId() {
    return "w_" + uidCounter++;
  }
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function defaultWidget(type) {
    const id = nextId();
    switch (type) {
      case "time_hhmm":
        return { id, type, label: "\u6570\u5B57\u65F6\u949F", visible: true, x: 46, y: 74, fontSize: 52, fontFamily: "sans", layoutMode: "inline", showColon: true, color: "#F8FAFC", accentColor: "#E8492A", colonColor: "#E8492A", letterSpacing: 0, lineGap: -4, stackOffsetX: 28, shadow: true };
      case "analog_hands":
        return { id, type, label: "\u6307\u9488\u4E09\u9488", visible: true, cx: 120, cy: 120, radius: 94, handStyle: "dauphine", hourColor: "#FFFFFF", minuteColor: "#38BDF8", secondColor: "#E8492A", hubColor: "#141824", hourWidth: 8, minuteWidth: 5, showSecond: true };
      case "date":
        return { id, type, label: "\u65E5\u671F", visible: true, x: 24, y: 196, fontSize: 15, fontFamily: "sans", format: "MM/DD", sepChar: "/", color: "#CBD5E1", sepColor: "#E8492A", letterSpacing: 0, shadow: true };
      case "week":
        return { id, type, label: "\u661F\u671F", visible: true, x: 162, y: 14, fontSize: 12, fontFamily: "sans", lang: "zh", pillStyle: "pill", color: "#F8FAFC", pillBg: "#1E293B" };
      case "battery":
        return { id, type, label: "\u7535\u91CF", visible: true, x: 18, y: 16, width: 36, height: 14, style: "capsule", fillColor: "#34D399", lowColor: "#F05858", trackColor: "#475569" };
      case "step":
        return { id, type, label: "\u6B65\u6570", visible: true, x: 142, y: 196, fontSize: 15, fontFamily: "sans", color: "#38BDF8", letterSpacing: 1, alignment: 1, shadow: true };
      case "shortcut":
        return { id, type, label: "\u5FEB\u6377\u5165\u53E3", visible: true, x: 184, y: 194, w: 44, h: 30, radius: 10, app: "wechat", labelText: "\u5FAE\u804A", bgColor: "#E8492A", bgOpacity: 0.9, fgColor: "#FFFFFF" };
      case "text":
        return { id, type, label: "\u81EA\u5B9A\u4E49\u6587\u5B57", visible: true, x: 76, y: 34, text: "Tovi Studio", fontSize: 13, fontFamily: "sans", color: "#E2E8F0", opacity: 1, bgColor: "#1E293B", bgOpacity: 0, paddingX: 8, paddingY: 4, radius: 8, shadow: true };
      case "shape":
        return { id, type, label: "\u51E0\u4F55\u5F62\u72B6", visible: true, x: 34, y: 66, w: 172, h: 74, shapeType: "rect", radius: 16, fillColor: "#FFFFFF", fillOpacity: 0.12, strokeColor: "#94A3B8", strokeWidth: 1, opacity: 1 };
      case "bezel":
        return { id, type, label: "\u523B\u5EA6\u73AF", visible: true, cx: 120, cy: 120, radius: 108, style: "ticks60", color: "#64748B", accentColor: "#E8492A", opacity: 1 };
      case "sticker":
        return { id, type, label: "\u8D34\u7EB8\u56FE\u7247", visible: true, x: 84, y: 84, w: 72, h: 72, opacity: 1, rotation: 0, imageBase64: "" };
      case "gif":
        return { id, type, label: "GIF\u52A8\u56FE", visible: true, x: 40, y: 40, w: 160, h: 160, moduleName: "OTHER", changeTimerPeriod: 120, dispPriority: 4, gifBase64: "", opacity: 1 };
      case "arc":
        return { id, type, label: "\u5706\u5F27\u4EEA\u8868", visible: true, cx: 120, cy: 120, radius: 94, startAngle: -90, endAngle: 120, strokeWidth: 8, color: "#FF6B4A", trackColor: "#1E293B", showTrack: true, cap: "round", opacity: 1 };
      case "line":
        return { id, type, label: "\u81EA\u7531\u7EBF\u6BB5", visible: true, x: 40, y: 120, x2: 200, y2: 120, strokeWidth: 3, color: "#38BDF8", cap: "round", opacity: 1 };
      case "polygon":
        return { id, type, label: "\u591A\u8FB9\u5F62", visible: true, cx: 120, cy: 120, radius: 44, sides: 6, rotation: 0, fillColor: "#8B5CF6", fillOpacity: 0.28, strokeColor: "#C4B5FD", strokeWidth: 2, opacity: 1 };
      case "radial_ticks":
        return { id, type, label: "\u8F90\u5C04\u523B\u5EA6", visible: true, cx: 120, cy: 120, radius: 108, innerR: 96, count: 24, majorEvery: 6, strokeWidth: 2, majorWidth: 3, color: "#94A3B8", majorColor: "#FF6B4A", opacity: 1 };
      default:
        return { id, type, label: type, visible: true, x: 60, y: 60 };
    }
  }
  function fontCss(fam, px) {
    const f = fam === "mono" ? "ui-monospace, 'Cascadia Mono', Consolas, monospace" : fam === "serif" ? "Georgia, 'Noto Serif SC', serif" : fam === "rounded" ? "ui-rounded, 'Hiragino Maru Gothic ProN', 'PingFang SC', 'Noto Sans SC', sans-serif" : "'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', -apple-system, sans-serif";
    return `700 ${px}px ${f}`;
  }
  function hexAlpha(hex, a) {
    const s = String(hex || "#FFFFFF").replace("#", "");
    const h = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.padEnd(6, "0");
    const r = parseInt(h.slice(0, 2), 16) || 0;
    const g = parseInt(h.slice(2, 4), 16) || 0;
    const b = parseInt(h.slice(4, 6), 16) || 0;
    return `rgba(${r},${g},${b},${clamp(Number(a), 0, 1)})`;
  }
  function getWidgetBox(w) {
    var _a, _b, _c, _d;
    if (!w) return { x: 0, y: 0, w: 40, h: 40, resizable: false, centered: false };
    switch (w.type) {
      case "analog_hands":
      case "bezel":
      case "arc":
      case "polygon":
      case "radial_ticks": {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2));
        const r = clamp(Number(w.radius || 100), 16, maxR);
        return { x: ((_a = w.cx) != null ? _a : Math.round(W / 2)) - r, y: ((_b = w.cy) != null ? _b : Math.round(H / 2)) - r, w: r * 2, h: r * 2, resizable: true, centered: true };
      }
      case "line": {
        const lx1 = Number(w.x || 0), ly1 = Number(w.y || 0);
        const lx2 = Number((_c = w.x2) != null ? _c : lx1 + 80), ly2 = Number((_d = w.y2) != null ? _d : ly1);
        const minX = Math.min(lx1, lx2), minY = Math.min(ly1, ly2);
        return { x: minX - 4, y: minY - 4, w: Math.max(14, Math.abs(lx2 - lx1) + 8), h: Math.max(14, Math.abs(ly2 - ly1) + 8), resizable: true, centered: false };
      }
      case "time_hhmm": {
        const fs = Number(w.fontSize || 48);
        const cw = Math.round(fs * 0.64);
        const ch = Math.round(fs * 1.18);
        const adv = Math.round(fs * 0.58) + Number(w.letterSpacing || 0);
        if (w.layoutMode === "stacked") {
          const ox = Number(w.stackOffsetX || 0);
          const minX = Math.min(w.x, w.x + ox);
          const maxX = Math.max(w.x + adv + cw, w.x + ox + adv + cw);
          return { x: minX, y: w.y, w: Math.max(40, maxX - minX), h: ch * 2 + Number(w.lineGap || -4), resizable: true, centered: false };
        }
        if (w.layoutMode === "hour_only" || w.layoutMode === "minute_only") {
          return { x: w.x, y: w.y, w: adv + cw, h: ch, resizable: true, centered: false };
        }
        const colAdv = w.showColon !== false ? Math.round(fs * 0.26) : 0;
        return { x: w.x, y: w.y, w: adv * 3 + colAdv + cw, h: ch, resizable: true, centered: false };
      }
      case "date": {
        const fs = Number(w.fontSize || 15);
        const ch = Math.max(12, Math.round(fs * 1.25));
        const adv = Math.max(7, Math.round(fs * 0.62) + Number(w.letterSpacing || 0));
        const cw = Math.max(8, Math.round(fs * 0.68));
        const totalW = w.format === "DD" ? adv + cw : adv * 3 + Math.round(fs * 0.42) + cw;
        return { x: w.x, y: w.y, w: totalW, h: ch, resizable: true, centered: false };
      }
      case "week": {
        const fs = Number(w.fontSize || 12);
        const h = Math.max(16, Math.round(fs * 1.65));
        const ww = Math.max(36, Math.round(fs * (w.lang === "zh" ? 3 : 3.4)));
        return { x: w.x, y: w.y, w: ww, h, resizable: true, centered: false };
      }
      case "battery":
        return { x: w.x, y: w.y, w: Number(w.width || 36), h: Number(w.height || 14), resizable: true, centered: false };
      case "step": {
        const fs = Number(w.fontSize || 15);
        const cw = Math.max(8, Math.round(fs * 0.68));
        const ch = Math.max(12, Math.round(fs * 1.25));
        const lsp = Number(w.letterSpacing || 1);
        return { x: w.x, y: w.y, w: cw * 4 + lsp * 3, h: ch, resizable: true, centered: false };
      }
      case "shortcut":
      case "shape":
      case "sticker":
      case "gif":
        return { x: w.x, y: w.y, w: Number(w.w || 60), h: Number(w.h || 40), resizable: true, centered: false };
      case "text": {
        const fs = Number(w.fontSize || 14);
        const estW = Math.max(28, Math.round((w.text || "Tovi").length * fs * 0.72) + (w.bgOpacity > 0 ? 16 : 0));
        const estH = Math.round(fs * 1.35) + (w.bgOpacity > 0 ? 8 : 0);
        return { x: w.x, y: w.y, w: estW, h: estH, resizable: true, centered: false };
      }
      default:
        return { x: 0, y: 0, w: 40, h: 40, resizable: false, centered: false };
    }
  }
  class DiyStudio {
    constructor(opts) {
      this.onNotify = opts && opts.onNotify || function() {
      };
      this.onSubmit = opts && opts.onSubmit || function() {
      };
      this.stickerCache = /* @__PURE__ */ new Map();
      this.gifCache = /* @__PURE__ */ new Map();
      this.bgImgObj = null;
      this.history = [];
      this.future = [];
      this.showGrid = true;
      this.liveClock = false;
      this.aodPreview = false;
      this.clockTimer = null;
      this.rightTab = "prop";
      this.splitCode = false;
      this.fullCode = false;
      this.codeFontSize = 12;
      this.codeSubTab = "layout";
      this._codeDebounce = null;
      this._acItems = [];
      this._acIndex = 0;
      this.drag = null;
      this.snapGuides = { x: null, y: null };
      this.state = {
        name: "\u6211\u7684\u81EA\u7531\u8868\u76D8",
        canvasWidth: 240,
        canvasHeight: 240,
        bgType: "gradient",
        bgColor: "#141824",
        bgColor2: "#1E293B",
        gradientAngle: 145,
        imageBase64: "",
        imageDim: 0.28,
        multiBg: false,
        customSprites: {},
        customGifs: {},
        rawParams: [],
        rawMode: false,
        rawDialConf: null,
        widgets: [
          Object.assign(defaultWidget("bezel"), { cx: 120, cy: 120, radius: 108, opacity: 0.45 }),
          Object.assign(defaultWidget("battery"), { x: 18, y: 16 }),
          Object.assign(defaultWidget("week"), { x: 168, y: 12, lang: "zh" }),
          Object.assign(defaultWidget("time_hhmm"), { x: 38, y: 74, fontSize: 54 }),
          Object.assign(defaultWidget("date"), { x: 86, y: 194 })
        ]
      };
      try {
        const saved = localStorage.getItem("tovi_diy_draft_v3");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Array.isArray(parsed.widgets)) {
            this.state = Object.assign(this.state, parsed);
          }
        }
      } catch (eDraft) {
      }
      this.selectedId = this.state.widgets[0] ? this.state.widgets[Math.min(3, this.state.widgets.length - 1)].id : null;
      this._hydrateMediaAssets();
      this._syncDimsFromState();
      this._pushHistory();
    }
    _syncDimsFromState() {
      W = clamp(Number(this.state.canvasWidth || 240), 240, 480);
      H = clamp(Number(this.state.canvasHeight || 240), 240, 480);
      SCALE = VIEW_W / W;
    }
    setCanvasSize(nw, nh) {
      const cw = clamp(Number(nw || 240), 240, 480);
      const ch = clamp(Number(nh || 240), 240, 480);
      if (cw === W && ch === H) return;
      this.state.canvasWidth = cw;
      this.state.canvasHeight = ch;
      this._syncDimsFromState();
      this._setupCanvasHiDPI();
      const szSel = document.getElementById("diy-size-select");
      if (szSel) szSel.value = `${cw}x${ch}`;
      const hint = document.getElementById("diy-stage-hint");
      if (hint) {
        hint.textContent = cw === 240 && ch === 240 ? "240\xD7240 \u6807\u51C6\u5B9E\u673A\u5750\u6807\u7CFB \xB7 \u62D6\u52A8\u79FB\u52A8 / \u53F3\u4E0B\u89D2\u5706\u70B9\u7F29\u653E / \u65B9\u5411\u952E\u5FAE\u8C03 / \u81EA\u52A8\u5B58\u8349\u7A3F" : `${cw}\xD7${ch} \u5927\u5C4F\u5B9E\u9A8C\u6027\u5750\u6807\u7CFB\uFF08\u4FDD\u6301 4\xD7 \u8D85\u91C7\u6837\u8D28\u91CF\uFF09\xB7 \u90E8\u5206\u65E7\u673A\u578B\u56FA\u4EF6\u53EF\u80FD\u7B49\u6BD4\u7F29\u653E\u6216\u88C1\u5207`;
      }
      this._pushHistory();
      this._renderInspector();
      this.drawStage();
    }
    _hydrateMediaAssets() {
      const s = this.state || {};
      if (s.imageBase64) {
        if (!this.bgImgObj || this.bgImgObj.src !== s.imageBase64) {
          const bImg = new Image();
          bImg.onload = () => {
            this.bgImgObj = bImg;
            this.drawStage();
          };
          bImg.src = s.imageBase64;
        }
      } else {
        this.bgImgObj = null;
      }
      (s.widgets || []).forEach((w) => {
        if (w.type === "sticker" && w.imageBase64) {
          const prev = this.stickerCache.get(w.id);
          if (!prev || prev.src !== w.imageBase64) {
            const im = new Image();
            im.onload = () => {
              this.stickerCache.set(w.id, im);
              this.drawStage();
            };
            im.src = w.imageBase64;
          }
        } else if (w.type === "gif" && w.gifBase64) {
          const prevG = this.gifCache.get(w.id);
          if (!prevG || prevG.src !== w.gifBase64) {
            const gim = new Image();
            gim.onload = () => {
              this.gifCache.set(w.id, gim);
              this.drawStage();
            };
            gim.src = w.gifBase64;
          }
        }
      });
    }
    initDOM() {
      this.canvas = document.getElementById("diy-stage-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.coordBadge = document.getElementById("diy-coord-badge");
      this.libHost = document.getElementById("diy-widget-lib");
      this.layersHost = document.getElementById("diy-layers-list");
      this.propHost = document.getElementById("diy-prop-panel");
      this.bgHost = document.getElementById("diy-bg-panel");
      this._setupCanvasHiDPI();
      const szSel = document.getElementById("diy-size-select");
      if (szSel) {
        szSel.value = `${W}x${H}`;
        szSel.addEventListener("change", (e) => {
          const parts = String(e.target.value || "240x240").split("x");
          this.setCanvasSize(parseInt(parts[0], 10) || 240, parseInt(parts[1], 10) || 240);
        });
      }
      this._renderWidgetLibrary();
      this._bindToolbarAndCanvas();
      this._bindCodeWorkbench();
      this.renderAll();
    }
    _setupCanvasHiDPI() {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const viewH = Math.round(VIEW_W * (H / W));
      this.canvas.width = VIEW_W * dpr;
      this.canvas.height = viewH * dpr;
      this.canvas.style.width = VIEW_W + "px";
      this.canvas.style.height = viewH + "px";
      this.dpr = dpr;
    }
    _pushHistory() {
      const snap = JSON.stringify(this.state);
      if (this.history.length && this.history[this.history.length - 1] === snap) return;
      this.history.push(snap);
      if (this.history.length > 40) this.history.shift();
      this.future = [];
      try {
        const draftCopy = clone(this.state);
        localStorage.setItem("tovi_diy_draft_v3", JSON.stringify(draftCopy));
      } catch (eSave) {
        try {
          const slimCopy = clone(this.state);
          if (slimCopy.imageBase64 && slimCopy.imageBase64.length > 45e4) slimCopy.imageBase64 = "";
          localStorage.setItem("tovi_diy_draft_v3", JSON.stringify(slimCopy));
        } catch (eSlim) {
        }
      }
    }
    nudgeSelected(dx, dy) {
      var _a, _b;
      const w = this.getSelected();
      if (!w) return;
      if ("cx" in w) {
        w.cx = clamp((w.cx || W / 2) + dx, 20, W - 20);
        w.cy = clamp((w.cy || H / 2) + dy, 20, H - 20);
        this._setCoordBadge(`\u4E2D\u5FC3 ${w.cx},${w.cy}`);
      } else {
        const ox = w.x || 0, oy = w.y || 0;
        w.x = clamp(ox + dx, -40, W);
        w.y = clamp(oy + dy, -40, H);
        if (w.type === "line") {
          w.x2 = clamp(((_a = w.x2) != null ? _a : ox + 80) + (w.x - ox), -40, W + 20);
          w.y2 = clamp(((_b = w.y2) != null ? _b : oy) + (w.y - oy), -40, H + 20);
        }
        this._setCoordBadge(`X:${w.x} Y:${w.y}`);
      }
      this._pushHistory();
      this._renderInspector();
      this.drawStage();
    }
    loadLayout(layoutObj, nameStr) {
      var _a, _b;
      if (!layoutObj || typeof layoutObj !== "object") return;
      const cw = clamp(Number(layoutObj.canvasWidth || 240), 240, 480);
      const ch = clamp(Number(layoutObj.canvasHeight || 240), 240, 480);
      const maxR = Math.max(24, Math.floor(Math.min(cw, ch) / 2) - 4);
      const ws = Array.isArray(layoutObj.widgets) ? clone(layoutObj.widgets) : [];
      ws.forEach((w) => {
        if (!w.id) w.id = nextId();
        if (w.type === "analog_hands") w.radius = clamp(Number(w.radius || 94), 24, maxR);
        if (w.type === "shortcut") w.labelText = w.labelText || w.label || SHORTCUT_LABELS[w.app] || "APP";
      });
      this.state = {
        name: nameStr || layoutObj.name || "\u4E8C\u521B\u8868\u76D8",
        canvasWidth: cw,
        canvasHeight: ch,
        bgType: layoutObj.bgType || "gradient",
        bgColor: layoutObj.bgColor || "#141824",
        bgColor2: layoutObj.bgColor2 || "#1E293B",
        gradientAngle: Number((_a = layoutObj.gradientAngle) != null ? _a : 145),
        imageBase64: layoutObj.imageBase64 || "",
        imageDim: Number((_b = layoutObj.imageDim) != null ? _b : 0.28),
        multiBg: !!layoutObj.multiBg,
        customSprites: layoutObj.customSprites && typeof layoutObj.customSprites === "object" ? clone(layoutObj.customSprites) : {},
        customGifs: layoutObj.customGifs && typeof layoutObj.customGifs === "object" ? clone(layoutObj.customGifs) : {},
        rawParams: Array.isArray(layoutObj.rawParams) ? clone(layoutObj.rawParams) : [],
        rawMode: !!layoutObj.rawMode,
        rawDialConf: layoutObj.rawDialConf ? clone(layoutObj.rawDialConf) : null,
        widgets: ws
      };
      const nameInp = document.getElementById("diy-name");
      if (nameInp) nameInp.value = this.state.name;
      this.selectedId = ws[0] ? ws[0].id : null;
      this.rightTab = "prop";
      this._hydrateMediaAssets();
      this._syncDimsFromState();
      this._setupCanvasHiDPI();
      const szSel = document.getElementById("diy-size-select");
      if (szSel) szSel.value = `${W}x${H}`;
      this._pushHistory();
      this.renderAll();
    }
    getProjectState() {
      return this.buildPayload().layout;
    }
    exportJson() {
      const payload = this.buildPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (payload.name || "tovi_dial").replace(/[^\w\u4e00-\u9fa5-]+/g, "_") + ".tovi.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
      this.onNotify("\u5DF2\u5BFC\u51FA\u8868\u76D8\u5DE5\u7A0B JSON");
    }
    importJsonFile(file) {
      if (!file) return;
      const r = new FileReader();
      r.onload = (ev) => {
        try {
          const obj = JSON.parse(String(ev.target.result || "{}"));
          const lay = obj.layout && Array.isArray(obj.layout.widgets) ? obj.layout : obj;
          if (!lay || !Array.isArray(lay.widgets)) {
            this.onNotify("\u65E0\u6548\u7684\u8868\u76D8 JSON \u5DE5\u7A0B\u6587\u4EF6");
            return;
          }
          this.loadLayout(lay, obj.name || "\u5BFC\u5165\u8868\u76D8");
          this.onNotify("\u5DF2\u5BFC\u5165\u8868\u76D8\u5DE5\u7A0B");
        } catch (e) {
          this.onNotify("JSON \u89E3\u6790\u5931\u8D25");
        }
      };
      r.readAsText(file);
    }
    undo() {
      if (this.history.length <= 1) return;
      const cur = this.history.pop();
      this.future.push(cur);
      this.state = JSON.parse(this.history[this.history.length - 1]);
      if (this._syncDimsFromState) this._syncDimsFromState();
      if (this._setupCanvasHiDPI) this._setupCanvasHiDPI();
      if (!this.state.widgets.some((w) => w.id === this.selectedId)) {
        this.selectedId = this.state.widgets[0] ? this.state.widgets[0].id : null;
      }
      this._hydrateMediaAssets();
      this.renderAll();
    }
    redo() {
      if (!this.future.length) return;
      const nxt = this.future.pop();
      this.history.push(nxt);
      this.state = JSON.parse(nxt);
      if (this._syncDimsFromState) this._syncDimsFromState();
      if (this._setupCanvasHiDPI) this._setupCanvasHiDPI();
      if (!this.state.widgets.some((w) => w.id === this.selectedId)) {
        this.selectedId = this.state.widgets[0] ? this.state.widgets[0].id : null;
      }
      this._hydrateMediaAssets();
      this.renderAll();
    }
    getSelected() {
      return this.state.widgets.find((w) => w.id === this.selectedId) || null;
    }
    addWidget(type) {
      if (SINGLETON_TYPES.has(type)) {
        const ex = this.state.widgets.find((w) => w.type === type);
        if (ex) {
          this.onNotify(`\u8868\u76D8\u56FA\u4EF6\u4E2D\u300C${ex.label || type}\u300D\u4EC5\u652F\u6301\u6DFB\u52A0 1 \u7EC4\uFF0C\u5DF2\u4E3A\u60A8\u9009\u4E2D\u73B0\u6709\u56FE\u5C42`);
          this.selectedId = ex.id;
          this.rightTab = "prop";
          this.renderAll();
          return;
        }
      }
      const nw = defaultWidget(type);
      if ("cx" in nw) {
        nw.cx = Math.round(W / 2);
        nw.cy = Math.round(H / 2);
      }
      const countSame = this.state.widgets.filter((w) => w.type === type).length;
      if (!("cx" in nw) && countSame > 0) {
        nw.x = clamp(nw.x + countSame % 4 * 10, 8, Math.max(40, W - 50));
        nw.y = clamp(nw.y + countSame % 4 * 10, 8, Math.max(40, H - 40));
      }
      this.state.widgets.push(nw);
      this.selectedId = nw.id;
      this.rightTab = "prop";
      this._pushHistory();
      this.renderAll();
    }
    selectWidget(id) {
      this.selectedId = id;
      if (id) this.rightTab = "prop";
      this.renderAll();
    }
    moveLayer(id, delta) {
      const idx = this.state.widgets.findIndex((w) => w.id === id);
      if (idx < 0) return;
      const target = idx + delta;
      if (target < 0 || target >= this.state.widgets.length) return;
      const item = this.state.widgets.splice(idx, 1)[0];
      this.state.widgets.splice(target, 0, item);
      this._pushHistory();
      this.renderAll();
    }
    toggleVisible(id) {
      const w = this.state.widgets.find((x) => x.id === id);
      if (!w) return;
      w.visible = w.visible === false;
      this._pushHistory();
      this.renderAll();
    }
    duplicateWidget(id) {
      const w = this.state.widgets.find((x) => x.id === id);
      if (!w) return;
      if (SINGLETON_TYPES.has(w.type)) {
        this.onNotify(`\u56FA\u4EF6\u89C4\u5B9A\u300C${w.label || w.type}\u300D\u6BCF\u4E2A\u8868\u76D8\u4EC5\u80FD\u4FDD\u7559\u4E00\u7EC4`);
        return;
      }
      const copy = clone(w);
      copy.id = nextId();
      if ("x" in copy) copy.x = clamp(copy.x + 12, 0, Math.max(20, W - 20));
      if ("y" in copy) copy.y = clamp(copy.y + 12, 0, Math.max(20, H - 20));
      this.state.widgets.push(copy);
      this.selectedId = copy.id;
      this._pushHistory();
      this.renderAll();
    }
    deleteWidget(id) {
      const idx = this.state.widgets.findIndex((x) => x.id === id);
      if (idx < 0) return;
      this.state.widgets.splice(idx, 1);
      if (this.selectedId === id) {
        this.selectedId = this.state.widgets.length ? this.state.widgets[this.state.widgets.length - 1].id : null;
      }
      this._pushHistory();
      this.renderAll();
    }
    centerSelected(axis) {
      const w = this.getSelected();
      if (!w) return;
      const box = getWidgetBox(w);
      if (axis === "h") {
        if ("cx" in w) w.cx = Math.round(W / 2);
        else w.x = Math.round((W - box.w) / 2);
      } else {
        if ("cy" in w) w.cy = Math.round(H / 2);
        else w.y = Math.round((H - box.h) / 2);
      }
      this._pushHistory();
      this.renderAll();
    }
    clearCanvas() {
      this.state.widgets = [];
      this.selectedId = null;
      this._pushHistory();
      this.renderAll();
      this.onNotify("\u5DF2\u6E05\u7A7A\u753B\u5E03\uFF0C\u53EF\u4ECE\u5DE6\u4FA7\u81EA\u7531\u6DFB\u52A0\u4EFB\u610F\u63A7\u4EF6");
    }
    _renderWidgetLibrary() {
      this.libHost.innerHTML = WIDGET_CATALOG.map((item) => `
        <button type="button" class="diy-lib-btn" data-add-type="${item.type}">
          <span class="diy-lib-ic" data-icon="${item.icon}"></span>
          <span>${item.label}</span>
        </button>
      `).join("");
      this.libHost.querySelectorAll("[data-add-type]").forEach((btn) => {
        btn.addEventListener("click", () => this.addWidget(btn.dataset.addType));
      });
      if (global.ToviIcons) global.ToviIcons.mount(this.libHost);
    }
    _bindToolbarAndCanvas() {
      document.getElementById("diy-btn-undo").addEventListener("click", () => this.undo());
      document.getElementById("diy-btn-redo").addEventListener("click", () => this.redo());
      document.getElementById("diy-btn-grid").addEventListener("click", (e) => {
        this.showGrid = !this.showGrid;
        e.currentTarget.classList.toggle("active", this.showGrid);
        this.drawStage();
      });
      document.getElementById("diy-btn-live").addEventListener("click", (e) => {
        this.liveClock = !this.liveClock;
        e.currentTarget.classList.toggle("active", this.liveClock);
        if (this.liveClock) {
          this.clockTimer = setInterval(() => this.drawStage(), 1e3);
        } else {
          clearInterval(this.clockTimer);
          this.clockTimer = null;
        }
        this.drawStage();
      });
      document.getElementById("diy-btn-ch").addEventListener("click", () => this.centerSelected("h"));
      document.getElementById("diy-btn-cv").addEventListener("click", () => this.centerSelected("v"));
      document.getElementById("diy-btn-clear").addEventListener("click", () => this.clearCanvas());
      const btnAod = document.getElementById("diy-btn-aod");
      if (btnAod) {
        btnAod.addEventListener("click", (e) => {
          this.aodPreview = !this.aodPreview;
          e.currentTarget.classList.toggle("active", this.aodPreview);
          this.drawStage();
          this.onNotify(this.aodPreview ? "\u606F\u5C4F\u4F4E\u529F\u8017\u9884\u89C8\u6A21\u5F0F" : "\u9000\u51FA\u606F\u5C4F\u9884\u89C8");
        });
      }
      const btnExp = document.getElementById("diy-btn-export");
      if (btnExp) btnExp.addEventListener("click", () => this.exportJson());
      const btnImp = document.getElementById("diy-btn-import");
      const jsonInp = document.getElementById("diy-json-raw");
      if (btnImp && jsonInp) {
        btnImp.addEventListener("click", () => jsonInp.click());
        jsonInp.addEventListener("change", (ev) => {
          if (ev.target.files && ev.target.files[0]) this.importJsonFile(ev.target.files[0]);
          ev.target.value = "";
        });
      }
      const pad = document.getElementById("diy-nudge-pad");
      if (pad) {
        pad.querySelectorAll("[data-nudge]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const parts = String(btn.dataset.nudge || "0,0").split(",");
            this.nudgeSelected(Number(parts[0] || 0), Number(parts[1] || 0));
          });
        });
      }
      const rTabs = document.getElementById("diy-right-tabs");
      rTabs.addEventListener("change", (e) => {
        this.rightTab = e.target.value || "prop";
        this._syncRightTabs();
      });
      const nameInp = document.getElementById("diy-name");
      nameInp.addEventListener("input", (e) => {
        this.state.name = e.target.value || "\u6211\u7684\u81EA\u7531\u8868\u76D8";
      });
      document.getElementById("diy-create-btn").addEventListener("click", () => {
        this.onSubmit(this.buildPayload());
      });
      const toWatchXY = (ev) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: (ev.clientX - rect.left) / (rect.width / W),
          y: (ev.clientY - rect.top) / (rect.height / H)
        };
      };
      this.canvas.addEventListener("pointerdown", (ev) => {
        const pt = toWatchXY(ev);
        const cur = this.getSelected();
        if (cur && cur.visible !== false) {
          const b = getWidgetBox(cur);
          if (b.resizable) {
            const hx = b.x + b.w;
            const hy = b.y + b.h;
            if (Math.abs(pt.x - hx) <= 9 && Math.abs(pt.y - hy) <= 9) {
              this.canvas.setPointerCapture(ev.pointerId);
              this.drag = { mode: "resize", id: cur.id, startX: pt.x, startY: pt.y, snapW: clone(cur), box: b };
              return;
            }
          }
        }
        let hit = null;
        for (let i = this.state.widgets.length - 1; i >= 0; i--) {
          const w = this.state.widgets[i];
          if (w.visible === false) continue;
          const b = getWidgetBox(w);
          const pad2 = 4;
          if (pt.x >= b.x - pad2 && pt.x <= b.x + b.w + pad2 && pt.y >= b.y - pad2 && pt.y <= b.y + b.h + pad2) {
            hit = w;
            break;
          }
        }
        if (hit) {
          this.selectedId = hit.id;
          this.rightTab = "prop";
          this._syncRightTabs();
          this._renderLayers();
          this._renderInspector();
          this.canvas.setPointerCapture(ev.pointerId);
          this.drag = { mode: "move", id: hit.id, startX: pt.x, startY: pt.y, snapW: clone(hit), box: getWidgetBox(hit) };
          this.drawStage();
        } else {
          this.selectedId = null;
          this.rightTab = "bg";
          this._syncRightTabs();
          this._renderLayers();
          this._renderInspector();
          this.drawStage();
        }
      });
      this.canvas.addEventListener("pointermove", (ev) => {
        var _a, _b, _c, _d;
        if (!this.drag) return;
        const pt = toWatchXY(ev);
        const w = this.state.widgets.find((x) => x.id === this.drag.id);
        if (!w) return;
        const dx = pt.x - this.drag.startX;
        const dy = pt.y - this.drag.startY;
        const s = this.drag.snapW;
        if (this.drag.mode === "move") {
          this.snapGuides = { x: null, y: null };
          if ("cx" in w) {
            let ncx = Math.round(s.cx + dx);
            let ncy = Math.round(s.cy + dy);
            if (Math.abs(ncx - W / 2) <= 5) {
              ncx = Math.round(W / 2);
              this.snapGuides.x = ncx;
            }
            if (Math.abs(ncy - H / 2) <= 5) {
              ncy = Math.round(H / 2);
              this.snapGuides.y = ncy;
            }
            w.cx = clamp(ncx, 20, W - 20);
            w.cy = clamp(ncy, 20, H - 20);
            this._setCoordBadge(`\u5706\u5FC3 (${w.cx}, ${w.cy})`);
          } else {
            let nx = Math.round(s.x + dx);
            let ny = Math.round(s.y + dy);
            const bw = this.drag.box.w;
            const bh = this.drag.box.h;
            const midX = nx + bw / 2;
            const midY = ny + bh / 2;
            if (Math.abs(midX - W / 2) <= 5) {
              nx = Math.round(W / 2 - bw / 2);
              this.snapGuides.x = Math.round(W / 2);
            } else if (Math.abs(nx - 12) <= 4) {
              nx = 12;
              this.snapGuides.x = 12;
            } else if (Math.abs(nx + bw - (W - 12)) <= 4) {
              nx = Math.round(W - 12 - bw);
              this.snapGuides.x = W - 12;
            }
            if (Math.abs(midY - H / 2) <= 5) {
              ny = Math.round(H / 2 - bh / 2);
              this.snapGuides.y = Math.round(H / 2);
            } else if (Math.abs(ny - 12) <= 4) {
              ny = 12;
              this.snapGuides.y = 12;
            } else if (Math.abs(ny + bh - (H - 12)) <= 4) {
              ny = Math.round(H - 12 - bh);
              this.snapGuides.y = H - 12;
            }
            w.x = clamp(nx, -40, W);
            w.y = clamp(ny, -40, H);
            if (w.type === "line") {
              w.x2 = clamp(Math.round(Number((_a = s.x2) != null ? _a : s.x + 80) + (w.x - s.x)), -40, W + 20);
              w.y2 = clamp(Math.round(Number((_b = s.y2) != null ? _b : s.y) + (w.y - s.y)), -40, H + 20);
            }
            this._setCoordBadge(`X:${w.x} Y:${w.y}`);
          }
          this.drawStage();
        } else if (this.drag.mode === "resize") {
          const delta = Math.round((dx + dy) * 0.5);
          const maxR = Math.floor(Math.min(W, H) / 2) - 2;
          if (w.type === "analog_hands") {
            w.radius = clamp((s.radius || 94) + delta, 36, maxR);
            this._setCoordBadge(`\u534A\u5F84 ${w.radius}px`);
          } else if (w.type === "bezel" || w.type === "arc" || w.type === "polygon" || w.type === "radial_ticks") {
            w.radius = clamp((s.radius || 100) + delta, 16, maxR);
            this._setCoordBadge(`\u534A\u5F84 ${w.radius}px`);
          } else if (w.type === "line") {
            w.x2 = clamp(Math.round(((_c = s.x2) != null ? _c : s.x + 80) + dx), -20, W + 20);
            w.y2 = clamp(Math.round(((_d = s.y2) != null ? _d : s.y) + dy), -20, H + 20);
            this._setCoordBadge(`\u7EC8\u70B9 ${w.x2},${w.y2}`);
          } else if (w.type === "shape" || w.type === "sticker" || w.type === "shortcut" || w.type === "gif") {
            w.w = clamp(Math.round((s.w || 60) + dx), 16, W);
            w.h = clamp(Math.round((s.h || 40) + dy), 10, H);
            this._setCoordBadge(`${w.w}\xD7${w.h}`);
          } else if (w.type === "battery") {
            w.width = clamp(Math.round((s.width || 36) + dx), 20, 120);
            w.height = clamp(Math.round((s.height || 14) + dy), 8, 40);
            this._setCoordBadge(`${w.width}\xD7${w.height}`);
          } else if ("fontSize" in w) {
            w.fontSize = clamp((s.fontSize || 16) + Math.round(delta * 0.55), 10, 84);
            this._setCoordBadge(`\u5B57\u53F7 ${w.fontSize}px`);
          }
          this.drawStage();
        }
      });
      const endDrag = () => {
        if (!this.drag) return;
        this.drag = null;
        this.snapGuides = { x: null, y: null };
        this._setCoordBadge("");
        this._pushHistory();
        this._renderInspector();
        this.drawStage();
      };
      this.canvas.addEventListener("pointerup", endDrag);
      this.canvas.addEventListener("pointercancel", endDrag);
      document.addEventListener("keydown", (ev) => {
        const diyPane = document.getElementById("view-diy");
        if (!diyPane || diyPane.classList.contains("hidden")) return;
        const tag = (ev.target && ev.target.tagName || "").toUpperCase();
        if (["INPUT", "TEXTAREA", "MDUI-TEXT-FIELD"].includes(tag)) return;
        const w = this.getSelected();
        if (!w) return;
        const step = ev.shiftKey ? 5 : 1;
        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          this.nudgeSelected(-step, 0);
          return;
        } else if (ev.key === "ArrowRight") {
          ev.preventDefault();
          this.nudgeSelected(step, 0);
          return;
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          this.nudgeSelected(0, -step);
          return;
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          this.nudgeSelected(0, step);
          return;
        } else if (ev.key === "Delete" || ev.key === "Backspace") {
          ev.preventDefault();
          this.deleteWidget(w.id);
          return;
        }
      });
    }
    _setCoordBadge(txt) {
      if (!this.coordBadge) return;
      if (txt) {
        this.coordBadge.textContent = txt;
        this.coordBadge.classList.remove("hidden");
      } else {
        this.coordBadge.classList.add("hidden");
      }
    }
    _syncRightTabs() {
      const rTabs = document.getElementById("diy-right-tabs");
      const codePanel = document.getElementById("diy-code-panel");
      const dock = document.getElementById("diy-code-dock");
      const grid = document.getElementById("diy-studio-grid");
      const insp = document.getElementById("diy-inspector-panel");
      const pubBox = document.getElementById("diy-publish-box");
      if (rTabs) rTabs.value = this.rightTab;
      if (grid) grid.classList.toggle("diy-split-open", !!this.splitCode && !this.fullCode);
      if (codePanel && dock && insp && pubBox) {
        codePanel.classList.toggle("diy-code-fs", !!this.fullCode);
        const fsPrev = document.getElementById("diy-code-fs-preview");
        if (fsPrev) fsPrev.classList.toggle("hidden", !this.fullCode);
        if (this.fullCode) {
          if (codePanel.parentElement !== document.body) document.body.appendChild(codePanel);
          codePanel.classList.remove("hidden");
          dock.classList.add("hidden");
        } else if (this.splitCode) {
          if (codePanel.parentElement !== dock) dock.appendChild(codePanel);
          dock.classList.remove("hidden");
          codePanel.classList.remove("hidden");
        } else {
          if (codePanel.parentElement !== insp) insp.insertBefore(codePanel, pubBox);
          dock.classList.add("hidden");
          codePanel.classList.toggle("hidden", this.rightTab !== "code");
        }
      }
      this.propHost.classList.toggle("hidden", this.rightTab !== "prop");
      this.bgHost.classList.toggle("hidden", this.rightTab !== "bg");
    }
    renderAll() {
      this._syncRightTabs();
      this._renderLayers();
      this._renderInspector();
      this._renderBgPanel();
      this._syncCodeWorkbench();
      this.drawStage();
    }
    _renderLayers() {
      if (!this.state.widgets.length) {
        this.layersHost.innerHTML = `<div class="diy-empty-tip">\u753B\u5E03\u4E3A\u7A7A\uFF0C\u70B9\u51FB\u4E0A\u65B9\u63A7\u4EF6\u5F00\u59CB\u642D\u5EFA</div>`;
        return;
      }
      const rev = [...this.state.widgets].reverse();
      this.layersHost.innerHTML = rev.map((w) => {
        const meta = WIDGET_CATALOG.find((c) => c.type === w.type) || { label: w.type, icon: "layers" };
        const sel = w.id === this.selectedId ? " active" : "";
        const hid = w.visible === false ? " muted" : "";
        const sub = w.type === "text" ? (w.text || "").slice(0, 10) : w.type === "shortcut" ? w.labelText || SHORTCUT_LABELS[w.app] || "" : "";
        return `
          <div class="diy-layer-row${sel}${hid}" data-layer-id="${w.id}">
            <span class="diy-layer-ic" data-icon="${meta.icon}"></span>
            <span class="diy-layer-name">${meta.label}${sub ? ` \xB7 ${sub}` : ""}</span>
            <div class="diy-layer-acts">
              <button type="button" class="diy-ic-mini" data-act="vis" title="\u663E\u9690" data-icon="${w.visible === false ? "eye_off" : "eye"}"></button>
              <button type="button" class="diy-ic-mini" data-act="up" title="\u4E0A\u79FB\u4E00\u5C42" data-icon="arrow_up"></button>
              <button type="button" class="diy-ic-mini" data-act="down" title="\u4E0B\u79FB\u4E00\u5C42" data-icon="arrow_down"></button>
              <button type="button" class="diy-ic-mini" data-act="dup" title="\u590D\u5236" data-icon="duplicate"></button>
              <button type="button" class="diy-ic-mini danger" data-act="del" title="\u5220\u9664" data-icon="close"></button>
            </div>
          </div>
        `;
      }).join("");
      this.layersHost.querySelectorAll(".diy-layer-row").forEach((row) => {
        const id = row.dataset.layerId;
        row.addEventListener("click", (e) => {
          const actBtn = e.target.closest("[data-act]");
          if (actBtn) {
            e.stopPropagation();
            const act = actBtn.dataset.act;
            if (act === "vis") this.toggleVisible(id);
            else if (act === "up") this.moveLayer(id, 1);
            else if (act === "down") this.moveLayer(id, -1);
            else if (act === "dup") this.duplicateWidget(id);
            else if (act === "del") this.deleteWidget(id);
            return;
          }
          this.selectWidget(id);
        });
      });
      if (global.ToviIcons) global.ToviIcons.mount(this.layersHost);
    }
    _colorPickerHtml(key, label, value) {
      const val = String(value || "#FFFFFF").toUpperCase();
      const dots = SWATCH_COLORS.map((hex) => `
        <button type="button" class="diy-sw-dot${hex.toUpperCase() === val ? " active" : ""}" data-cp-key="${key}" data-cp-val="${hex}" style="background:${hex}" title="${hex}"></button>
      `).join("");
      return `
        <div class="diy-prop-group">
          <div class="diy-prop-lbl">
            <span>${label}</span>
            <span class="diy-hex-pill"><i class="diy-hex-dot" style="background:${val}"></i>${val}</span>
          </div>
          <div class="diy-sw-grid">${dots}</div>
          <mdui-text-field class="diy-hex-inp" variant="outlined" label="\u81EA\u5B9A\u4E49 HEX \u8272\u503C" value="${val}" data-cp-hex="${key}" maxlength="7"></mdui-text-field>
        </div>
      `;
    }
    _sliderHtml(key, label, val, min, max, step, unit) {
      return `
        <div class="diy-prop-group">
          <div class="diy-prop-lbl"><span>${label}</span><b>${val}${unit || ""}</b></div>
          <mdui-slider min="${min}" max="${max}" step="${step || 1}" value="${val}" data-prop-slider="${key}"></mdui-slider>
        </div>
      `;
    }
    _selectHtml(key, label, val, options) {
      const items = options.map(([v, txt]) => `<mdui-menu-item value="${v}">${txt}</mdui-menu-item>`).join("");
      return `
        <mdui-select variant="outlined" label="${label}" value="${val}" data-prop-select="${key}">
          ${items}
        </mdui-select>
      `;
    }
    _switchHtml(key, label, checked) {
      return `
        <div class="diy-sw-row">
          <span>${label}</span>
          <mdui-switch ${checked ? "checked" : ""} data-prop-switch="${key}"></mdui-switch>
        </div>
      `;
    }
    _renderInspector() {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s;
      const w = this.getSelected();
      if (!w) {
        this.propHost.innerHTML = `<div class="diy-empty-tip">\u8BF7\u5728\u5DE6\u4FA7\u56FE\u5C42\u6216\u4E2D\u592E\u753B\u5E03\u9009\u4E2D\u4E00\u4E2A\u63A7\u4EF6\u4EE5\u8C03\u6574\u7CBE\u7EC6\u53C2\u6570\uFF0C\u6216\u5207\u6362\u5230\u300C\u753B\u5E03\u4E0E\u53D1\u5E03\u300D\u8C03\u6574\u80CC\u666F\u3002</div>`;
        return;
      }
      const parts = [];
      if ("cx" in w) {
        parts.push(`
          <div class="diy-xy-grid">
            <mdui-text-field type="number" variant="outlined" label="\u5706\u5FC3 X" value="${w.cx}" data-prop-num="cx"></mdui-text-field>
            <mdui-text-field type="number" variant="outlined" label="\u5706\u5FC3 Y" value="${w.cy}" data-prop-num="cy"></mdui-text-field>
          </div>
        `);
      } else {
        parts.push(`
          <div class="diy-xy-grid">
            <mdui-text-field type="number" variant="outlined" label="\u4F4D\u7F6E X" value="${w.x}" data-prop-num="x"></mdui-text-field>
            <mdui-text-field type="number" variant="outlined" label="\u4F4D\u7F6E Y" value="${w.y}" data-prop-num="y"></mdui-text-field>
          </div>
        `);
      }
      if (w.type === "time_hhmm") {
        parts.push(this._selectHtml("layoutMode", "\u6392\u5E03\u65B9\u5F0F", w.layoutMode || "inline", [
          ["inline", "\u6A2A\u6392 HH:MM"],
          ["stacked", "\u4E0A\u4E0B\u53E0\u653E HH / MM"],
          ["hour_only", "\u4EC5\u5C0F\u65F6 HH\uFF08\u53EF\u72EC\u7ACB\u6446\u653E\uFF09"],
          ["minute_only", "\u4EC5\u5206\u949F MM\uFF08\u53EF\u72EC\u7ACB\u6446\u653E\uFF09"]
        ]));
        parts.push(this._selectHtml("fontFamily", "\u6570\u5B57\u5B57\u4F53\u98CE\u683C", w.fontFamily || "sans", [
          ["sans", "\u73B0\u4EE3\u65E0\u886C\u7EBF (Inter/\u82F9\u65B9)"],
          ["mono", "\u7B49\u5BBD\u673A\u68B0\u6570\u5B57"],
          ["serif", "\u4F18\u96C5\u886C\u7EBF"],
          ["rounded", "\u5706\u6DA6\u9ED1\u4F53"]
        ]));
        parts.push(this._sliderHtml("fontSize", "\u5B57\u53F7\u5927\u5C0F", w.fontSize, 16, 82, 1, "px"));
        parts.push(this._sliderHtml("letterSpacing", "\u6570\u5B57\u5B57\u8DDD", w.letterSpacing || 0, -6, 14, 1, "px"));
        if (w.layoutMode === "stacked") {
          parts.push(this._sliderHtml("stackOffsetX", "\u4E0B\u6392\u6C34\u5E73\u504F\u79FB", w.stackOffsetX || 0, -40, 60, 1, "px"));
          parts.push(this._sliderHtml("lineGap", "\u4E0A\u4E0B\u884C\u8DDD", (_a = w.lineGap) != null ? _a : -4, -18, 24, 1, "px"));
          parts.push(this._colorPickerHtml("accentColor", "\u5206\u949F\u6570\u5B57\u989C\u8272", w.accentColor || w.color));
        } else if (w.layoutMode === "inline") {
          parts.push(this._switchHtml("showColon", "\u663E\u793A\u5192\u53F7\u5206\u9694\u7B26 :", w.showColon !== false));
          if (w.showColon !== false) parts.push(this._colorPickerHtml("colonColor", "\u5192\u53F7\u989C\u8272", w.colonColor || w.color));
        }
        parts.push(this._colorPickerHtml("color", "\u4E3B\u6570\u5B57\u989C\u8272", w.color));
        parts.push(this._sliderHtml("strokeWidth", "\u6587\u5B57\u63CF\u8FB9\u7C97\u7EC6", w.strokeWidth || 0, 0, 4, 1, "px"));
        if ((w.strokeWidth || 0) > 0) parts.push(this._colorPickerHtml("strokeColor", "\u63CF\u8FB9\u989C\u8272", w.strokeColor || "#000000"));
        parts.push(this._switchHtml("shadow", "\u7ACB\u4F53\u5FAE\u6295\u5F71", w.shadow !== false));
      } else if (w.type === "analog_hands") {
        const maxHandR = Math.max(36, Math.floor(Math.min(W, H) / 2) - 4);
        parts.push(this._selectHtml("handStyle", "\u8868\u9488\u9020\u578B", w.handStyle || "dauphine", [
          ["dauphine", "\u5207\u9762\u592A\u5983\u9488 (Dauphine)"],
          ["baton", "\u7ACB\u4F53\u68D2\u5F62\u9488 (Baton)"],
          ["hollow", "\u9542\u7A7A\u8FD0\u52A8\u9488 (Hollow)"],
          ["minimal", "\u6781\u7B80\u7EC6\u7EBF\u9488 (Minimal)"]
        ]));
        parts.push(this._sliderHtml("radius", "\u6307\u9488\u76D8\u9762\u534A\u5F84", clamp(w.radius || 94, 24, maxHandR), 24, maxHandR, 1, "px"));
        parts.push(this._sliderHtml("hourWidth", "\u65F6\u9488\u5BBD\u5EA6", w.hourWidth || 8, 3, 14, 1, "px"));
        parts.push(this._sliderHtml("minuteWidth", "\u5206\u9488\u5BBD\u5EA6", w.minuteWidth || 5, 2, 12, 1, "px"));
        parts.push(this._switchHtml("showSecond", "\u663E\u793A\u79D2\u9488", w.showSecond !== false));
        parts.push(this._colorPickerHtml("hourColor", "\u65F6\u9488\u989C\u8272", w.hourColor));
        parts.push(this._colorPickerHtml("minuteColor", "\u5206\u9488\u989C\u8272", w.minuteColor));
        if (w.showSecond !== false) parts.push(this._colorPickerHtml("secondColor", "\u79D2\u9488\u989C\u8272", w.secondColor));
        parts.push(this._colorPickerHtml("hubColor", "\u4E2D\u8F74\u76D6\u5E3D\u8272", w.hubColor || "#141824"));
      } else if (w.type === "date") {
        parts.push(this._selectHtml("format", "\u65E5\u671F\u683C\u5F0F", w.format || "MM/DD", [
          ["MM/DD", "\u6708 / \u65E5\uFF08MM/DD\uFF09"],
          ["DD", "\u4EC5\u65E5\u671F\u5929\u6570\uFF08DD\uFF09"]
        ]));
        if ((w.format || "MM/DD") !== "DD") {
          parts.push(this._selectHtml("sepChar", "\u5206\u9694\u7B26", w.sepChar || "/", [
            ["/", "\u659C\u6760 /"],
            ["-", "\u77ED\u6A2A -"],
            [".", "\u5706\u70B9 ."]
          ]));
        }
        parts.push(this._sliderHtml("fontSize", "\u5B57\u53F7\u5927\u5C0F", w.fontSize || 15, 10, 34, 1, "px"));
        parts.push(this._colorPickerHtml("color", "\u65E5\u671F\u6570\u5B57\u8272", w.color));
        if ((w.format || "MM/DD") !== "DD") parts.push(this._colorPickerHtml("sepColor", "\u5206\u9694\u7B26\u914D\u8272", w.sepColor));
        parts.push(this._switchHtml("shadow", "\u7ACB\u4F53\u5FAE\u6295\u5F71", w.shadow !== false));
      } else if (w.type === "week") {
        parts.push(this._selectHtml("lang", "\u8BED\u8A00\u683C\u5F0F", w.lang || "zh", [
          ["zh", "\u4E2D\u6587\uFF08\u5468\u4E00..\u5468\u65E5\uFF09"],
          ["en_short", "\u82F1\u6587\uFF08MON..SUN\uFF09"]
        ]));
        parts.push(this._selectHtml("pillStyle", "\u80CC\u666F\u80F6\u56CA\u6837\u5F0F", w.pillStyle || "pill", [
          ["pill", "\u5B9E\u5FC3\u5706\u89D2\u80F6\u56CA"],
          ["outline", "\u7EC6\u7EBF\u63CF\u8FB9\u80F6\u56CA"],
          ["none", "\u65E0\u5E95\u8272\u7EAF\u6587\u5B57"]
        ]));
        parts.push(this._sliderHtml("fontSize", "\u5B57\u53F7\u5927\u5C0F", w.fontSize || 12, 9, 24, 1, "px"));
        parts.push(this._colorPickerHtml("color", "\u6587\u5B57\u989C\u8272", w.color));
        if ((w.pillStyle || "pill") === "pill") parts.push(this._colorPickerHtml("pillBg", "\u80F6\u56CA\u5E95\u8272", w.pillBg));
      } else if (w.type === "battery") {
        parts.push(this._selectHtml("style", "\u7535\u91CF\u6837\u5F0F", w.style || "capsule", [
          ["capsule", "\u7ECF\u5178\u7535\u6C60\u80F6\u56CA"],
          ["bar", "\u6241\u5E73\u8FDB\u5EA6\u6761"],
          ["segments", "5 \u683C\u80FD\u91CF\u5757"]
        ]));
        parts.push(this._sliderHtml("width", "\u5BBD\u5EA6", w.width || 36, 20, 120, 1, "px"));
        parts.push(this._sliderHtml("height", "\u9AD8\u5EA6", w.height || 14, 8, 40, 1, "px"));
        parts.push(this._colorPickerHtml("fillColor", "\u5145\u8DB3\u7535\u91CF\u989C\u8272", w.fillColor));
        parts.push(this._colorPickerHtml("lowColor", "\u4F4E\u7535\u91CF\u9884\u8B66\u8272", w.lowColor || "#F05858"));
        parts.push(this._colorPickerHtml("trackColor", "\u5E95\u69FD\u989C\u8272", w.trackColor));
      } else if (w.type === "step") {
        parts.push(this._selectHtml("fontFamily", "\u5B57\u4F53\u98CE\u683C", w.fontFamily || "sans", [
          ["sans", "\u73B0\u4EE3\u65E0\u886C\u7EBF"],
          ["mono", "\u7B49\u5BBD\u6570\u5B57"],
          ["serif", "\u4F18\u96C5\u886C\u7EBF"]
        ]));
        parts.push(this._selectHtml("alignment", "\u56FA\u4EF6\u5BF9\u9F50\u65B9\u5F0F (Alignment)", String((_b = w.alignment) != null ? _b : 1), [
          ["0", "\u5DE6\u5BF9\u9F50 (0)"],
          ["1", "\u5C45\u4E2D\u5BF9\u9F50 (1)"],
          ["2", "\u53F3\u5BF9\u9F50 (2)"]
        ]));
        parts.push(this._sliderHtml("fontSize", "\u5B57\u53F7\u5927\u5C0F", w.fontSize || 15, 10, 36, 1, "px"));
        parts.push(this._sliderHtml("letterSpacing", "\u6570\u5B57\u95F4\u8DDD", (_c = w.letterSpacing) != null ? _c : 1, -4, 10, 1, "px"));
        parts.push(this._colorPickerHtml("color", "\u6B65\u6570\u6587\u5B57\u8272", w.color));
        parts.push(this._switchHtml("shadow", "\u7ACB\u4F53\u5FAE\u6295\u5F71", w.shadow !== false));
      } else if (w.type === "shortcut") {
        parts.push(this._selectHtml("app", "\u70B9\u51FB\u6253\u5F00\u624B\u8868\u5E94\u7528", w.app || "wechat", [
          ["wechat", "\u5FAE\u804A"],
          ["weather", "\u5929\u6C14"],
          ["sport", "\u8FD0\u52A8"],
          ["step", "\u8FD0\u52A8\u8BA1\u6B65"],
          ["alarm", "\u95F9\u949F"],
          ["stopwatch", "\u79D2\u8868"],
          ["album", "\u76F8\u518C"],
          ["setting", "\u7CFB\u7EDF\u8BBE\u7F6E"],
          ["camera", "\u76F8\u673A"],
          ["phone", "\u7535\u8BDD"]
        ]));
        parts.push(`<mdui-text-field variant="outlined" label="\u6309\u94AE\u6587\u5B57" value="${w.labelText || w.label || "\u5FAE\u804A"}" maxlength="6" data-prop-text="labelText"></mdui-text-field>`);
        parts.push(this._sliderHtml("w", "\u6309\u94AE\u5BBD\u5EA6", w.w || 44, 24, 140, 1, "px"));
        parts.push(this._sliderHtml("h", "\u6309\u94AE\u9AD8\u5EA6", w.h || 30, 20, 72, 1, "px"));
        parts.push(this._sliderHtml("radius", "\u5706\u89D2\u5F27\u5EA6", (_d = w.radius) != null ? _d : 10, 0, 36, 1, "px"));
        parts.push(this._colorPickerHtml("bgColor", "\u6309\u94AE\u5E95\u8272", w.bgColor));
        parts.push(this._colorPickerHtml("fgColor", "\u6587\u5B57\u989C\u8272", w.fgColor));
      } else if (w.type === "text") {
        parts.push(`<mdui-text-field variant="outlined" label="\u6587\u672C\u5185\u5BB9\uFF08\u652F\u6301\u4E2D\u6587\uFF09" value="${(w.text || "").replace(/"/g, "&quot;")}" maxlength="32" data-prop-text="text"></mdui-text-field>`);
        parts.push(this._selectHtml("fontFamily", "\u5B57\u4F53\u98CE\u683C", w.fontFamily || "sans", [
          ["sans", "\u73B0\u4EE3\u9ED1\u4F53"],
          ["mono", "\u7B49\u5BBD\u4EE3\u7801\u4F53"],
          ["serif", "\u886C\u7EBF\u4F53"]
        ]));
        parts.push(this._sliderHtml("fontSize", "\u5B57\u53F7\u5927\u5C0F", w.fontSize || 14, 9, 44, 1, "px"));
        parts.push(this._sliderHtml("opacity", "\u4E0D\u900F\u660E\u5EA6", Math.round(((_e = w.opacity) != null ? _e : 1) * 100), 10, 100, 5, "%"));
        parts.push(this._colorPickerHtml("color", "\u6587\u5B57\u989C\u8272", w.color));
        parts.push(this._sliderHtml("bgOpacity", "\u5E95\u6846\u80CC\u666F\u900F\u660E\u5EA6", Math.round((w.bgOpacity || 0) * 100), 0, 100, 5, "%"));
        if ((w.bgOpacity || 0) > 0) parts.push(this._colorPickerHtml("bgColor", "\u5E95\u6846\u80CC\u666F\u8272", w.bgColor || "#1E293B"));
      } else if (w.type === "shape") {
        parts.push(this._selectHtml("shapeType", "\u51E0\u4F55\u56FE\u5F62", w.shapeType || "rect", [
          ["rect", "\u5706\u89D2\u77E9\u5F62 / \u5361\u7247"],
          ["circle", "\u5B9E\u5FC3\u5706 / \u692D\u5706"],
          ["ring", "\u63CF\u8FB9\u5706\u73AF"],
          ["line", "\u6C34\u5E73\u5206\u9694\u7EBF"]
        ]));
        const maxDim = Math.max(W, H);
        const maxRad = Math.max(32, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("w", "\u5BBD\u5EA6", w.w || 120, 8, W, 2, "px"));
        parts.push(this._sliderHtml("h", "\u9AD8\u5EA6", w.h || 60, 4, H, 2, "px"));
        if ((w.shapeType || "rect") === "rect") {
          parts.push(this._sliderHtml("radius", "\u5706\u89D2\u534A\u5F84", (_f = w.radius) != null ? _f : 14, 0, Math.round(maxDim / 4), 1, "px"));
        }
        parts.push(this._sliderHtml("fillOpacity", "\u586B\u5145\u4E0D\u900F\u660E\u5EA6", Math.round(((_g = w.fillOpacity) != null ? _g : 0.16) * 100), 0, 100, 5, "%"));
        parts.push(this._colorPickerHtml("fillColor", "\u586B\u5145\u989C\u8272", w.fillColor));
        parts.push(this._sliderHtml("strokeWidth", "\u8FB9\u6846\u7C97\u7EC6", w.strokeWidth || 0, 0, 12, 1, "px"));
        if ((w.strokeWidth || 0) > 0 || w.shapeType === "ring") {
          parts.push(this._colorPickerHtml("strokeColor", "\u8FB9\u6846\u989C\u8272", w.strokeColor));
        }
      } else if (w.type === "bezel") {
        const maxRad = Math.max(32, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._selectHtml("style", "\u523B\u5EA6\u98CE\u683C", w.style || "ticks60", [
          ["ticks60", "60 \u683C\u7CBE\u5BC6\u523B\u5EA6"],
          ["ticks12", "12 \u683C\u6781\u7B80\u523B\u5EA6"],
          ["dots12", "12 \u70B9\u7ACB\u4F53\u5706\u70B9"],
          ["numbers12", "1-12 \u7ECF\u5178\u6570\u5B57"],
          ["ring", "\u53CC\u7EBF\u540C\u5FC3\u5706\u73AF"]
        ]));
        parts.push(this._sliderHtml("radius", "\u523B\u5EA6\u534A\u5F84", clamp(w.radius || 108, 30, maxRad), 30, maxRad, 1, "px"));
        parts.push(this._sliderHtml("opacity", "\u900F\u660E\u5EA6", Math.round(((_h = w.opacity) != null ? _h : 1) * 100), 10, 100, 5, "%"));
        parts.push(this._colorPickerHtml("color", "\u5E38\u89C4\u523B\u5EA6\u8272", w.color));
        parts.push(this._colorPickerHtml("accentColor", "\u4E3B\u70B9\u7F00\u523B\u5EA6\u8272", w.accentColor));
      } else if (w.type === "arc") {
        const maxRad = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("radius", "\u5706\u5F27\u534A\u5F84", clamp(w.radius || 94, 16, maxRad), 16, maxRad, 1, "px"));
        parts.push(this._sliderHtml("startAngle", "\u8D77\u59CB\u89D2\u5EA6", (_i = w.startAngle) != null ? _i : -90, -180, 360, 5, "\xB0"));
        parts.push(this._sliderHtml("endAngle", "\u7ED3\u675F\u89D2\u5EA6", (_j = w.endAngle) != null ? _j : 120, -180, 360, 5, "\xB0"));
        parts.push(this._sliderHtml("strokeWidth", "\u7EBF\u5BBD\u7C97\u7EC6", w.strokeWidth || 8, 2, 28, 1, "px"));
        parts.push(this._selectHtml("cap", "\u7AEF\u70B9\u9020\u578B", w.cap || "round", [
          ["round", "\u5706\u89D2\u7AEF\u70B9"],
          ["butt", "\u5E73\u76F4\u7AEF\u70B9"]
        ]));
        parts.push(this._switchHtml("showTrack", "\u663E\u793A\u5E95\u5C42\u8F68\u9053\u73AF", w.showTrack !== false));
        parts.push(this._colorPickerHtml("color", "\u5706\u5F27\u4E3B\u8272", w.color || "#FF6B4A"));
        if (w.showTrack !== false) {
          parts.push(this._colorPickerHtml("trackColor", "\u8F68\u9053\u5E95\u8272", w.trackColor || "#1E293B"));
          parts.push(this._sliderHtml("trackOpacity", "\u8F68\u9053\u5E95\u73AF\u900F\u660E\u5EA6", Math.round(((_k = w.trackOpacity) != null ? _k : 0.35) * 100), 5, 100, 5, "%"));
        }
        parts.push(this._sliderHtml("opacity", "\u4E0D\u900F\u660E\u5EA6", Math.round(((_l = w.opacity) != null ? _l : 1) * 100), 10, 100, 5, "%"));
      } else if (w.type === "line") {
        parts.push(`
          <div class="diy-xy-grid">
            <mdui-text-field type="number" variant="outlined" label="\u7EC8\u70B9 X2" value="${(_m = w.x2) != null ? _m : Math.max(60, W - 40)}" data-prop-num="x2"></mdui-text-field>
            <mdui-text-field type="number" variant="outlined" label="\u7EC8\u70B9 Y2" value="${(_n = w.y2) != null ? _n : Math.round(H / 2)}" data-prop-num="y2"></mdui-text-field>
          </div>
        `);
        parts.push(this._sliderHtml("strokeWidth", "\u7EBF\u6BB5\u7C97\u7EC6", w.strokeWidth || 3, 1, 24, 1, "px"));
        parts.push(this._selectHtml("cap", "\u7AEF\u70B9\u6837\u5F0F", w.cap || "round", [
          ["round", "\u5706\u5934"],
          ["butt", "\u5E73\u5934"]
        ]));
        parts.push(this._colorPickerHtml("color", "\u7EBF\u6BB5\u989C\u8272", w.color || "#38BDF8"));
        parts.push(this._sliderHtml("opacity", "\u4E0D\u900F\u660E\u5EA6", Math.round(((_o = w.opacity) != null ? _o : 1) * 100), 10, 100, 5, "%"));
      } else if (w.type === "polygon") {
        const maxRad = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("sides", "\u8FB9\u6570", w.sides || 6, 3, 24, 1, ""));
        parts.push(this._sliderHtml("radius", "\u5916\u63A5\u534A\u5F84", clamp(w.radius || 44, 6, maxRad), 6, maxRad, 1, "px"));
        parts.push(this._sliderHtml("rotation", "\u65CB\u8F6C\u89D2\u5EA6", w.rotation || 0, -180, 180, 5, "\xB0"));
        parts.push(this._sliderHtml("fillOpacity", "\u586B\u5145\u4E0D\u900F\u660E\u5EA6", Math.round(((_p = w.fillOpacity) != null ? _p : 0.28) * 100), 0, 100, 5, "%"));
        parts.push(this._colorPickerHtml("fillColor", "\u586B\u5145\u989C\u8272", w.fillColor || "#8B5CF6"));
        parts.push(this._sliderHtml("strokeWidth", "\u63CF\u8FB9\u5BBD\u5EA6", (_q = w.strokeWidth) != null ? _q : 2, 0, 16, 1, "px"));
        parts.push(this._colorPickerHtml("strokeColor", "\u63CF\u8FB9\u989C\u8272", w.strokeColor || "#C4B5FD"));
      } else if (w.type === "radial_ticks") {
        const maxRad = Math.max(28, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("radius", "\u5916\u5708\u534A\u5F84", clamp(w.radius || 108, 24, maxRad), 24, maxRad, 1, "px"));
        parts.push(this._sliderHtml("innerR", "\u5185\u5708\u534A\u5F84", clamp(w.innerR || 96, 8, maxRad - 4), 8, maxRad - 4, 1, "px"));
        parts.push(this._sliderHtml("count", "\u603B\u523B\u5EA6\u6570\u91CF", w.count || 24, 4, 120, 2, ""));
        parts.push(this._sliderHtml("majorEvery", "\u4E3B\u523B\u5EA6\u95F4\u9694", w.majorEvery || 6, 1, 30, 1, ""));
        parts.push(this._sliderHtml("strokeWidth", "\u6B21\u523B\u5EA6\u7EBF\u5BBD", w.strokeWidth || 2, 1, 10, 1, "px"));
        parts.push(this._sliderHtml("majorWidth", "\u4E3B\u523B\u5EA6\u7EBF\u5BBD", w.majorWidth || 3, 1, 16, 1, "px"));
        parts.push(this._colorPickerHtml("color", "\u5E38\u89C4\u523B\u5EA6\u8272", w.color || "#94A3B8"));
        parts.push(this._colorPickerHtml("majorColor", "\u4E3B\u523B\u5EA6\u9AD8\u4EAE\u8272", w.majorColor || "#FF6B4A"));
      } else if (w.type === "sticker") {
        parts.push(`
          <input type="file" id="diy-sticker-raw" class="sr-file-input" accept="image/*" />
          <div id="diy-sticker-drop" class="md3-dropzone" style="padding:12px;">
            <span data-icon="image" data-icon-size="24"></span>
            <div style="font-size:12px;font-weight:600;">${w.imageBase64 ? "\u70B9\u51FB\u66F4\u6362\u900F\u660E\u8D34\u7EB8\u56FE\u7247" : "\u70B9\u51FB\u4E0A\u4F20\u900F\u660E PNG / \u8D34\u7EB8\u56FE"}</div>
          </div>
        `);
        parts.push(this._sliderHtml("w", "\u5BBD\u5EA6", w.w || 72, 12, W, 2, "px"));
        parts.push(this._sliderHtml("h", "\u9AD8\u5EA6", w.h || 72, 12, H, 2, "px"));
        parts.push(this._sliderHtml("rotation", "\u65CB\u8F6C\u89D2\u5EA6", w.rotation || 0, -180, 180, 5, "\xB0"));
        parts.push(this._sliderHtml("opacity", "\u4E0D\u900F\u660E\u5EA6", Math.round(((_r = w.opacity) != null ? _r : 1) * 100), 10, 100, 5, "%"));
      } else if (w.type === "gif") {
        parts.push(`
          <input type="file" id="diy-gif-raw" class="sr-file-input" accept="image/gif,.gif" />
          <div id="diy-gif-drop" class="md3-dropzone" style="padding:12px;">
            <span data-icon="gif" data-icon-size="24"></span>
            <div style="font-size:12px;font-weight:600;">${w.gifBase64 ? "\u5DF2\u52A0\u8F7D GIF \u52A8\u56FE\uFF08\u70B9\u51FB\u66F4\u6362\uFF09" : "\u70B9\u51FB\u4E0A\u4F20 GIF \u52A8\u56FE\uFF08<=600KB / <=40\u5E27\uFF09"}</div>
          </div>
        `);
        parts.push(this._selectHtml("moduleName", "\u56FA\u4EF6\u6A21\u5757\u4F4D (ModuleName)", w.moduleName || "OTHER", [
          ["OTHER", "OTHER\uFF08\u524D\u7F6E\u52A8\u56FE\u56FE\u5C42\uFF09"],
          ["BG", "BG\uFF08\u52A8\u6001\u80CC\u666F\u56FE\u5C42\uFF09"]
        ]));
        parts.push(this._sliderHtml("w", "GIF \u77E9\u5F62\u5BBD\u5EA6", w.w || 160, 16, W, 2, "px"));
        parts.push(this._sliderHtml("h", "GIF \u77E9\u5F62\u9AD8\u5EA6", w.h || 160, 16, H, 2, "px"));
        parts.push(this._sliderHtml("changeTimerPeriod", "\u5E27\u95F4\u9694 (ChangeTimerPeriod)", w.changeTimerPeriod || 120, 50, 5e3, 10, "ms"));
        parts.push(this._sliderHtml("dispPriority", "\u7ED8\u5236\u4F18\u5148\u7EA7 (DispPriority)", (_s = w.dispPriority) != null ? _s : 4, 0, 8, 1, ""));
      }
      this.propHost.innerHTML = parts.join("");
      if (global.ToviIcons) global.ToviIcons.mount(this.propHost);
      this._bindInspectorEvents(w);
    }
    _bindInspectorEvents(w) {
      this.propHost.querySelectorAll("[data-prop-num]").forEach((el) => {
        el.addEventListener("change", (e) => {
          const k = el.dataset.propNum;
          w[k] = clamp(parseInt(e.target.value || "0", 10) || 0, -40, Math.max(W, H));
          this._pushHistory();
          this.drawStage();
        });
      });
      this.propHost.querySelectorAll("[data-prop-text]").forEach((el) => {
        el.addEventListener("input", (e) => {
          w[el.dataset.propText] = e.target.value;
          this._renderLayers();
          this.drawStage();
        });
        el.addEventListener("change", () => this._pushHistory());
      });
      this.propHost.querySelectorAll("[data-prop-select]").forEach((el) => {
        el.addEventListener("change", (e) => {
          const k = el.dataset.propSelect;
          w[k] = k === "alignment" ? Number(e.target.value) : e.target.value;
          if (w.type === "shortcut" && k === "app") {
            w.labelText = SHORTCUT_LABELS[w.app] || "APP";
          }
          this._pushHistory();
          this._renderLayers();
          this._renderInspector();
          this.drawStage();
        });
      });
      this.propHost.querySelectorAll("[data-prop-switch]").forEach((el) => {
        el.addEventListener("change", (e) => {
          const k = el.dataset.propSwitch;
          w[k] = Boolean(e.target.checked);
          this._pushHistory();
          this._renderInspector();
          this.drawStage();
        });
      });
      this.propHost.querySelectorAll("[data-prop-slider]").forEach((el) => {
        el.addEventListener("input", (e) => {
          const k = el.dataset.propSlider;
          const v = Number(e.target.value);
          w[k] = k === "opacity" || k === "fillOpacity" || k === "bgOpacity" || k === "trackOpacity" ? v / 100 : v;
          const lbl = el.parentElement.querySelector(".diy-prop-lbl b");
          const unitMap = {
            rotation: "\xB0",
            startAngle: "\xB0",
            endAngle: "\xB0",
            opacity: "%",
            fillOpacity: "%",
            bgOpacity: "%",
            trackOpacity: "%",
            sides: "",
            count: "",
            majorEvery: "",
            dispPriority: "",
            changeTimerPeriod: "ms"
          };
          const unit = Object.prototype.hasOwnProperty.call(unitMap, k) ? unitMap[k] : "px";
          if (lbl) lbl.textContent = v + unit;
          this.drawStage();
        });
        el.addEventListener("change", () => {
          this._pushHistory();
          this._renderInspector();
        });
      });
      this.propHost.querySelectorAll("[data-cp-key]").forEach((btn) => {
        btn.addEventListener("click", () => {
          w[btn.dataset.cpKey] = btn.dataset.cpVal;
          this._pushHistory();
          this._renderInspector();
          this.drawStage();
        });
      });
      this.propHost.querySelectorAll("[data-cp-hex]").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          const val = String(e.target.value || "").trim();
          if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val)) {
            w[inp.dataset.cpHex] = val.toUpperCase();
            this._pushHistory();
            this._renderInspector();
            this.drawStage();
          }
        });
      });
      const stkDrop = document.getElementById("diy-sticker-drop");
      const stkRaw = document.getElementById("diy-sticker-raw");
      if (stkDrop && stkRaw) {
        stkDrop.addEventListener("click", () => stkRaw.click());
        stkRaw.addEventListener("change", (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const r = new FileReader();
          r.onload = (ev) => {
            const im = new Image();
            im.onload = () => {
              this.stickerCache.set(w.id, im);
              w.imageBase64 = ev.target.result;
              this._pushHistory();
              this._renderInspector();
              this.drawStage();
            };
            im.src = ev.target.result;
          };
          r.readAsDataURL(file);
        });
      }
      const gifDrop = document.getElementById("diy-gif-drop");
      const gifRaw = document.getElementById("diy-gif-raw");
      if (gifDrop && gifRaw) {
        gifDrop.addEventListener("click", () => gifRaw.click());
        gifRaw.addEventListener("change", (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          if (file.size > 614400) {
            this.onNotify("GIF \u6587\u4EF6\u8D85\u51FA 600KB \u624B\u8868 OOM \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u538B\u7F29\u540E\u518D\u8BD5");
            return;
          }
          const r = new FileReader();
          r.onload = (ev) => {
            const im = new Image();
            im.onload = () => {
              this.gifCache.set(w.id, im);
              w.gifBase64 = ev.target.result;
              this._pushHistory();
              this._renderInspector();
              this.drawStage();
              this.onNotify(`\u5DF2\u52A0\u8F7D GIF (${Math.max(1, Math.round(file.size / 1024))}KB)`);
            };
            im.src = ev.target.result;
          };
          r.readAsDataURL(file);
        });
      }
    }
    _renderBgPanel() {
      const s = this.state;
      const parts = [];
      parts.push(`
        <div class="diy-prop-group">
          <div class="diy-prop-lbl"><span>\u5E95\u56FE\u6A21\u5F0F</span></div>
          <mdui-segmented-button-group id="diy-bg-mode-seg" selects="single" value="${s.bgType}" full-width>
            <mdui-segmented-button value="solid">\u7EAF\u8272</mdui-segmented-button>
            <mdui-segmented-button value="gradient">\u53CC\u8272\u6E10\u53D8</mdui-segmented-button>
            <mdui-segmented-button value="image">\u81EA\u5B9A\u4E49\u56FE\u7247</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
      `);
      if (s.bgType === "solid" || s.bgType === "gradient") {
        parts.push(this._bgColorHtml("bgColor", s.bgType === "solid" ? "\u80CC\u666F\u4E3B\u8272" : "\u6E10\u53D8\u8D77\u59CB\u8272", s.bgColor));
      }
      if (s.bgType === "gradient") {
        parts.push(this._bgColorHtml("bgColor2", "\u6E10\u53D8\u7ED3\u675F\u8272", s.bgColor2));
        parts.push(`
          <div class="diy-prop-group">
            <div class="diy-prop-lbl"><span>\u6E10\u53D8\u89D2\u5EA6</span><b>${s.gradientAngle}\xB0</b></div>
            <mdui-slider min="0" max="360" step="5" value="${s.gradientAngle}" id="diy-bg-angle"></mdui-slider>
          </div>
        `);
      }
      if (s.bgType === "image") {
        parts.push(`
          <input type="file" id="diy-bg-raw" class="sr-file-input" accept="image/*" />
          <div id="diy-bg-drop" class="md3-dropzone" style="padding:14px;">
            <span data-icon="image" data-icon-size="28"></span>
            <div style="font-size:13px;font-weight:600;">${s.imageBase64 ? "\u5DF2\u52A0\u8F7D\u80CC\u666F\u56FE\uFF08\u70B9\u51FB\u66F4\u6362\uFF09" : "\u70B9\u51FB\u6216\u62D6\u62FD\u80CC\u666F\u56FE\u7247 (240\xD7240 \u81EA\u52A8\u88C1\u5207)"}</div>
          </div>
          <div class="diy-prop-group">
            <div class="diy-prop-lbl"><span>\u6697\u89D2\u538B\u6697\u5F3A\u5EA6\uFF08\u63D0\u5347\u8BFB\u65F6\u6E05\u6670\u5EA6\uFF09</span><b>${Math.round(s.imageDim * 100)}%</b></div>
            <mdui-slider min="0" max="80" step="5" value="${Math.round(s.imageDim * 100)}" id="diy-bg-dim"></mdui-slider>
          </div>
        `);
      } else {
        parts.push(`
          <div class="diy-sw-row">
            <span>\u542F\u7528\u591A\u80CC\u666F\u70B9\u89E6\u5207\u6362\uFF083 \u7EC4\u8272\u8C03\uFF09</span>
            <mdui-switch ${s.multiBg ? "checked" : ""} id="diy-bg-multi"></mdui-switch>
          </div>
        `);
      }
      this.bgHost.innerHTML = parts.join("");
      if (global.ToviIcons) global.ToviIcons.mount(this.bgHost);
      const seg = document.getElementById("diy-bg-mode-seg");
      if (seg) {
        seg.addEventListener("change", (e) => {
          s.bgType = e.target.value || "gradient";
          this._pushHistory();
          this._renderBgPanel();
          this.drawStage();
        });
      }
      this.bgHost.querySelectorAll("[data-bgcp-key]").forEach((btn) => {
        btn.addEventListener("click", () => {
          s[btn.dataset.bgcpKey] = btn.dataset.bgcpVal;
          this._pushHistory();
          this._renderBgPanel();
          this.drawStage();
        });
      });
      this.bgHost.querySelectorAll("[data-bgcp-hex]").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          const val = String(e.target.value || "").trim();
          if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val)) {
            s[inp.dataset.bgcpHex] = val.toUpperCase();
            this._pushHistory();
            this._renderBgPanel();
            this.drawStage();
          }
        });
      });
      const angSl = document.getElementById("diy-bg-angle");
      if (angSl) {
        angSl.addEventListener("input", (e) => {
          s.gradientAngle = Number(e.target.value);
          angSl.parentElement.querySelector("b").textContent = s.gradientAngle + "\xB0";
          this.drawStage();
        });
        angSl.addEventListener("change", () => this._pushHistory());
      }
      const dimSl = document.getElementById("diy-bg-dim");
      if (dimSl) {
        dimSl.addEventListener("input", (e) => {
          s.imageDim = Number(e.target.value) / 100;
          dimSl.parentElement.querySelector("b").textContent = e.target.value + "%";
          this.drawStage();
        });
        dimSl.addEventListener("change", () => this._pushHistory());
      }
      const mulSw = document.getElementById("diy-bg-multi");
      if (mulSw) {
        mulSw.addEventListener("change", (e) => {
          s.multiBg = Boolean(e.target.checked);
          this._pushHistory();
        });
      }
      const bgDrop = document.getElementById("diy-bg-drop");
      const bgRaw = document.getElementById("diy-bg-raw");
      if (bgDrop && bgRaw) {
        bgDrop.addEventListener("click", () => bgRaw.click());
        bgRaw.addEventListener("change", (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const r = new FileReader();
          r.onload = (ev) => {
            const im = new Image();
            im.onload = () => {
              this.bgImgObj = im;
              s.imageBase64 = ev.target.result;
              this._pushHistory();
              this._renderBgPanel();
              this.drawStage();
            };
            im.src = ev.target.result;
          };
          r.readAsDataURL(file);
        });
      }
    }
    _bgColorHtml(key, label, value) {
      const val = String(value || "#141824").toUpperCase();
      const dots = SWATCH_COLORS.map((hex) => `
        <button type="button" class="diy-sw-dot${hex.toUpperCase() === val ? " active" : ""}" data-bgcp-key="${key}" data-bgcp-val="${hex}" style="background:${hex}" title="${hex}"></button>
      `).join("");
      return `
        <div class="diy-prop-group">
          <div class="diy-prop-lbl"><span>${label}</span><span class="diy-hex-pill"><i class="diy-hex-dot" style="background:${val}"></i>${val}</span></div>
          <div class="diy-sw-grid">${dots}</div>
          <mdui-text-field variant="outlined" label="HEX \u8272\u503C" value="${val}" data-bgcp-hex="${key}" maxlength="7"></mdui-text-field>
        </div>
      `;
    }
    drawStage() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const sc = SCALE * this.dpr;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.clearRect(0, 0, W, H);
      const s = this.state;
      if (this.aodPreview) {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, W, H);
      } else if (s.bgType === "image" && this.bgImgObj) {
        const iw = this.bgImgObj.width, ih = this.bgImgObj.height;
        const ratioSrc = iw / Math.max(1, ih);
        const ratioTgt = W / Math.max(1, H);
        let cwSrc = iw, chSrc = ih;
        if (ratioSrc > ratioTgt) {
          cwSrc = ih * ratioTgt;
        } else {
          chSrc = iw / ratioTgt;
        }
        ctx.drawImage(this.bgImgObj, (iw - cwSrc) / 2, (ih - chSrc) / 2, cwSrc, chSrc, 0, 0, W, H);
        if (s.imageDim > 0) {
          ctx.fillStyle = `rgba(8,10,14,${clamp(s.imageDim, 0, 0.85)})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else if (s.bgType === "solid") {
        ctx.fillStyle = s.bgColor || "#141824";
        ctx.fillRect(0, 0, W, H);
      } else {
        const rad = (s.gradientAngle || 145) * Math.PI / 180;
        const ux = Math.sin(rad), uy = -Math.cos(rad);
        const cx0 = W / 2, cy0 = H / 2, halfSpan = Math.max(W, H) / 2;
        const grad = ctx.createLinearGradient(cx0 - ux * halfSpan, cy0 - uy * halfSpan, cx0 + ux * halfSpan, cy0 + uy * halfSpan);
        grad.addColorStop(0, s.bgColor || "#141824");
        grad.addColorStop(1, s.bgColor2 || "#1E293B");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }
      if (this.showGrid) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 0.7;
        for (let g = 24; g < W; g += 24) {
          ctx.beginPath();
          ctx.moveTo(g, 0);
          ctx.lineTo(g, H);
          ctx.stroke();
        }
        for (let g = 24; g < H; g += 24) {
          ctx.beginPath();
          ctx.moveTo(0, g);
          ctx.lineTo(W, g);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.stroke();
        ctx.restore();
      }
      const now = this.liveClock ? /* @__PURE__ */ new Date() : null;
      const hh = now ? String(now.getHours()).padStart(2, "0") : "10";
      const mm = now ? String(now.getMinutes()).padStart(2, "0") : "09";
      const ss = now ? now.getSeconds() : 25;
      const mo = now ? String(now.getMonth() + 1).padStart(2, "0") : "12";
      const da = now ? String(now.getDate()).padStart(2, "0") : "12";
      const wdIdx = now ? now.getDay() : 5;
      for (const w of s.widgets) {
        if (w.visible === false) continue;
        if (this.aodPreview && (w.type === "shape" || w.type === "shortcut" || w.type === "sticker")) continue;
        if (this.aodPreview) {
          ctx.save();
          ctx.globalAlpha = 0.56;
          this._drawWidget(ctx, w, { hh, mm, ss, mo, da, wdIdx });
          ctx.restore();
        } else {
          this._drawWidget(ctx, w, { hh, mm, ss, mo, da, wdIdx });
        }
      }
      if (this.snapGuides.x !== null) {
        ctx.save();
        ctx.strokeStyle = "#E8492A";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(this.snapGuides.x, 0);
        ctx.lineTo(this.snapGuides.x, H);
        ctx.stroke();
        ctx.restore();
      }
      if (this.snapGuides.y !== null) {
        ctx.save();
        ctx.strokeStyle = "#E8492A";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(0, this.snapGuides.y);
        ctx.lineTo(W, this.snapGuides.y);
        ctx.stroke();
        ctx.restore();
      }
      const sel = this.getSelected();
      if (sel && sel.visible !== false) {
        const b = getWidgetBox(sel);
        ctx.save();
        ctx.strokeStyle = "#E8492A";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
        if (b.resizable) {
          ctx.setLineDash([]);
          ctx.fillStyle = "#FFFFFF";
          ctx.strokeStyle = "#E8492A";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(b.x + b.w + 1, b.y + b.h + 1, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
      if (this.fullCode) {
        const fsCv = document.getElementById("diy-code-fs-canvas");
        if (fsCv) {
          const tgtW = 240;
          const tgtH = Math.round(240 * (H / Math.max(1, W)));
          if (fsCv.width !== tgtW || fsCv.height !== tgtH) {
            fsCv.width = tgtW;
            fsCv.height = tgtH;
            fsCv.style.height = tgtH + "px";
          }
          const fctx = fsCv.getContext("2d");
          fctx.clearRect(0, 0, fsCv.width, fsCv.height);
          fctx.drawImage(this.canvas, 0, 0, fsCv.width, fsCv.height);
        }
      }
    }
    _drawWidget(ctx, w, clk) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y;
      ctx.save();
      const op = clamp(Number((_a = w.opacity) != null ? _a : 1), 0.05, 1);
      ctx.globalAlpha = op;
      if (w.type === "bezel") {
        const cx = w.cx || 120, cy = w.cy || 120, r = w.radius || 108;
        const st = w.style || "ticks60";
        const col = w.color || "#64748B", acc = w.accentColor || "#E8492A";
        if (st === "ring") {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = acc;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
          ctx.stroke();
        } else if (st === "dots12") {
          for (let i = 0; i < 12; i++) {
            const rad = i * 30 * Math.PI / 180;
            const card = i % 3 === 0;
            ctx.fillStyle = card ? acc : col;
            ctx.beginPath();
            ctx.arc(cx + r * Math.sin(rad), cy - r * Math.cos(rad), card ? 3.5 : 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (st === "numbers12") {
          ctx.font = fontCss("sans", Math.max(9, Math.round(r * 0.14)));
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          for (let i = 1; i <= 12; i++) {
            const rad = i * 30 * Math.PI / 180;
            ctx.fillStyle = [12, 3, 6, 9].includes(i) ? acc : col;
            ctx.fillText(String(i), cx + r * 0.88 * Math.sin(rad), cy - r * 0.88 * Math.cos(rad));
          }
        } else {
          const steps = st === "ticks12" ? 12 : 60;
          for (let i = 0; i < steps; i++) {
            const deg = steps === 12 ? i * 30 : i * 6;
            const rad = deg * Math.PI / 180;
            const isMaj = steps === 12 || i % 5 === 0;
            const isCard = steps === 12 ? i % 3 === 0 : i % 15 === 0;
            const rIn = r - (isCard ? 12 : isMaj ? 8 : 5);
            ctx.strokeStyle = isCard ? acc : col;
            ctx.lineWidth = isCard ? 2.6 : isMaj ? 1.8 : 1;
            ctx.beginPath();
            ctx.moveTo(cx + rIn * Math.sin(rad), cy - rIn * Math.cos(rad));
            ctx.lineTo(cx + r * Math.sin(rad), cy - r * Math.cos(rad));
            ctx.stroke();
          }
        }
      } else if (w.type === "shape") {
        const st = w.shapeType || "rect";
        ctx.fillStyle = hexAlpha(w.fillColor || "#FFFFFF", (_b = w.fillOpacity) != null ? _b : 0.16);
        ctx.strokeStyle = w.strokeColor || "#94A3B8";
        ctx.lineWidth = Number(w.strokeWidth || 0);
        if (st === "circle") {
          ctx.beginPath();
          ctx.ellipse(w.x + w.w / 2, w.y + w.h / 2, w.w / 2, w.h / 2, 0, 0, Math.PI * 2);
          if (((_c = w.fillOpacity) != null ? _c : 0.16) > 0) ctx.fill();
          if (w.strokeWidth > 0) ctx.stroke();
        } else if (st === "ring") {
          ctx.lineWidth = Math.max(2, w.strokeWidth || 3);
          ctx.beginPath();
          ctx.ellipse(w.x + w.w / 2, w.y + w.h / 2, w.w / 2, w.h / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (st === "line") {
          ctx.strokeStyle = w.fillColor || "#FFFFFF";
          ctx.lineWidth = Math.max(1.5, w.strokeWidth || 2);
          ctx.beginPath();
          ctx.moveTo(w.x, w.y + w.h / 2);
          ctx.lineTo(w.x + w.w, w.y + w.h / 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, w.w, w.h, clamp((_d = w.radius) != null ? _d : 14, 0, Math.min(w.w, w.h) / 2));
          if (((_e = w.fillOpacity) != null ? _e : 0.16) > 0) ctx.fill();
          if (w.strokeWidth > 0) ctx.stroke();
        }
      } else if (w.type === "arc") {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        const cx = (_f = w.cx) != null ? _f : Math.round(W / 2), cy = (_g = w.cy) != null ? _g : Math.round(H / 2), r = clamp(Number(w.radius || 94), 16, maxR);
        const sw = clamp(Number(w.strokeWidth || 8), 1, 28);
        ctx.lineCap = w.cap === "butt" ? "butt" : "round";
        ctx.lineWidth = sw;
        if (w.showTrack !== false) {
          ctx.strokeStyle = hexAlpha(w.trackColor || "#1E293B", (_h = w.trackOpacity) != null ? _h : 0.35);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        const sa = (Number((_i = w.startAngle) != null ? _i : -90) - 90) * Math.PI / 180;
        const ea = (Number((_j = w.endAngle) != null ? _j : 120) - 90) * Math.PI / 180;
        ctx.strokeStyle = w.color || "#FF6B4A";
        ctx.beginPath();
        ctx.arc(cx, cy, r, sa, ea);
        ctx.stroke();
      } else if (w.type === "line") {
        ctx.strokeStyle = w.color || "#38BDF8";
        ctx.lineWidth = clamp(Number(w.strokeWidth || 3), 1, 24);
        ctx.lineCap = w.cap === "butt" ? "butt" : "round";
        ctx.beginPath();
        ctx.moveTo(Number(w.x || 0), Number(w.y || 0));
        ctx.lineTo(Number((_k = w.x2) != null ? _k : Number(w.x || 0) + 80), Number((_l = w.y2) != null ? _l : Number(w.y || 0)));
        ctx.stroke();
      } else if (w.type === "polygon") {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        const cx = (_m = w.cx) != null ? _m : Math.round(W / 2), cy = (_n = w.cy) != null ? _n : Math.round(H / 2), r = clamp(Number(w.radius || 44), 6, maxR);
        const sides = clamp(Number(w.sides || 6), 3, 24);
        const rot = (Number(w.rotation || 0) - 90) * Math.PI / 180;
        ctx.beginPath();
        if (Array.isArray(w.points) && w.points.length >= 3) {
          w.points.forEach((pt, idx) => {
            const px = Array.isArray(pt) ? pt[0] : pt.x || 0;
            const py = Array.isArray(pt) ? pt[1] : pt.y || 0;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
        } else {
          for (let i = 0; i < sides; i++) {
            const ang = rot + i * 2 * Math.PI / sides;
            const px = cx + r * Math.cos(ang), py = cy + r * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        if (((_o = w.fillOpacity) != null ? _o : 0.28) > 0) {
          ctx.fillStyle = hexAlpha(w.fillColor || "#8B5CF6", (_p = w.fillOpacity) != null ? _p : 0.28);
          ctx.fill();
        }
        if (((_q = w.strokeWidth) != null ? _q : 2) > 0) {
          ctx.strokeStyle = w.strokeColor || "#C4B5FD";
          ctx.lineWidth = Number((_r = w.strokeWidth) != null ? _r : 2);
          ctx.stroke();
        }
      } else if (w.type === "radial_ticks") {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        const cx = (_s = w.cx) != null ? _s : Math.round(W / 2), cy = (_t = w.cy) != null ? _t : Math.round(H / 2);
        const rOut = clamp(Number(w.radius || 108), 24, maxR);
        const rIn = clamp(Number(w.innerR || rOut - 12), 4, rOut - 2);
        const tLen = rOut - rIn;
        const cnt = clamp(Number(w.count || 24), 4, 120);
        const majEv = Math.max(1, Number(w.majorEvery || 6));
        for (let i = 0; i < cnt; i++) {
          const ang = i * 360 / cnt * (Math.PI / 180);
          const isMaj = i % majEv === 0;
          const rCur = Math.max(4, rOut - tLen * (isMaj ? 1.35 : 1));
          ctx.strokeStyle = isMaj ? w.majorColor || "#FF6B4A" : w.color || "#94A3B8";
          ctx.lineWidth = isMaj ? Number(w.majorWidth || 3) : Number(w.strokeWidth || 2);
          ctx.beginPath();
          ctx.moveTo(cx + rCur * Math.sin(ang), cy - rCur * Math.cos(ang));
          ctx.lineTo(cx + rOut * Math.sin(ang), cy - rOut * Math.cos(ang));
          ctx.stroke();
        }
      } else if (w.type === "sticker") {
        const img = this.stickerCache.get(w.id);
        if (img) {
          ctx.translate(w.x + w.w / 2, w.y + w.h / 2);
          ctx.rotate((w.rotation || 0) * Math.PI / 180);
          ctx.drawImage(img, -w.w / 2, -w.h / 2, w.w, w.h);
        } else {
          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(w.x, w.y, w.w, w.h);
          ctx.font = fontCss("sans", 11);
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("\u4F20\u8D34\u7EB8", w.x + w.w / 2, w.y + w.h / 2);
        }
      } else if (w.type === "gif") {
        const gim = this.gifCache.get(w.id);
        if (gim) {
          ctx.drawImage(gim, w.x, w.y, w.w, w.h);
          ctx.strokeStyle = "rgba(90,213,192,0.7)";
          ctx.lineWidth = 1;
          ctx.strokeRect(w.x, w.y, w.w, w.h);
        } else {
          ctx.strokeStyle = "rgba(90,213,192,0.6)";
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(w.x, w.y, w.w, w.h);
          ctx.font = fontCss("sans", 11);
          ctx.fillStyle = "rgba(90,213,192,0.85)";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("\u4F20 GIF \u52A8\u56FE", w.x + w.w / 2, w.y + w.h / 2);
        }
      } else if (w.type === "text") {
        const fs = Number(w.fontSize || 14);
        ctx.font = fontCss(w.fontFamily, fs);
        const txt = w.text || "Tovi";
        const mw = ctx.measureText(txt).width;
        if ((w.bgOpacity || 0) > 0) {
          ctx.fillStyle = hexAlpha(w.bgColor || "#1E293B", w.bgOpacity);
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, mw + 16, fs * 1.35 + 8, (_u = w.radius) != null ? _u : 8);
          ctx.fill();
          ctx.fillStyle = w.color || "#E2E8F0";
          ctx.textBaseline = "top";
          ctx.fillText(txt, w.x + 8, w.y + 5);
        } else {
          if (w.shadow !== false) {
            ctx.shadowColor = "rgba(0,0,0,0.45)";
            ctx.shadowBlur = 3;
            ctx.shadowOffsetY = 1;
          }
          ctx.fillStyle = w.color || "#E2E8F0";
          ctx.textBaseline = "top";
          ctx.fillText(txt, w.x, w.y);
        }
      } else if (w.type === "time_hhmm") {
        const fs = Number(w.fontSize || 48);
        const cw = Math.round(fs * 0.64);
        const ch = Math.round(fs * 1.18);
        const adv = Math.round(fs * 0.58) + Number(w.letterSpacing || 0);
        if (w.shadow !== false) {
          ctx.shadowColor = "rgba(0,0,0,0.42)";
          ctx.shadowBlur = 4;
          ctx.shadowOffsetY = 1;
        }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const drawCell = (chStr, x, y, width, col) => {
          if (Number(w.strokeWidth || 0) > 0) {
            ctx.strokeStyle = w.strokeColor || "#000000";
            ctx.lineWidth = Number(w.strokeWidth) * 2;
            ctx.strokeText(chStr, x + width / 2, y + ch / 2);
          }
          ctx.fillStyle = col;
          ctx.fillText(chStr, x + width / 2, y + ch / 2);
        };
        if (w.layoutMode === "stacked") {
          const ox = Number(w.stackOffsetX || 0);
          const y2 = w.y + ch + Number((_v = w.lineGap) != null ? _v : -4);
          drawCell(clk.hh[0], w.x, w.y, cw, w.color);
          drawCell(clk.hh[1], w.x + adv, w.y, cw, w.color);
          drawCell(clk.mm[0], w.x + ox, y2, cw, w.accentColor || w.color);
          drawCell(clk.mm[1], w.x + ox + adv, y2, cw, w.accentColor || w.color);
        } else if (w.layoutMode === "hour_only") {
          drawCell(clk.hh[0], w.x, w.y, cw, w.color);
          drawCell(clk.hh[1], w.x + adv, w.y, cw, w.color);
        } else if (w.layoutMode === "minute_only") {
          drawCell(clk.mm[0], w.x, w.y, cw, w.color);
          drawCell(clk.mm[1], w.x + adv, w.y, cw, w.color);
        } else {
          let curX = w.x;
          drawCell(clk.hh[0], curX, w.y, cw, w.color);
          drawCell(clk.hh[1], curX + adv, w.y, cw, w.color);
          curX += adv * 2;
          if (w.showColon !== false) {
            const colW = Math.max(6, Math.round(fs * 0.3));
            const colAdv = Math.max(5, Math.round(fs * 0.26));
            drawCell(":", curX, w.y, colW, w.colonColor || w.color);
            curX += colAdv;
          }
          drawCell(clk.mm[0], curX, w.y, cw, w.color);
          drawCell(clk.mm[1], curX + adv, w.y, cw, w.color);
        }
      } else if (w.type === "date") {
        const fs = Number(w.fontSize || 15);
        const cw = Math.max(8, Math.round(fs * 0.68));
        const ch = Math.max(12, Math.round(fs * 1.25));
        const adv = Math.max(7, Math.round(fs * 0.62) + Number(w.letterSpacing || 0));
        if (w.shadow !== false) {
          ctx.shadowColor = "rgba(0,0,0,0.4)";
          ctx.shadowBlur = 2;
        }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (w.format === "DD") {
          ctx.fillStyle = w.color;
          ctx.fillText(clk.da[0], w.x + cw / 2, w.y + ch / 2);
          ctx.fillText(clk.da[1], w.x + adv + cw / 2, w.y + ch / 2);
        } else {
          const sw = Math.max(6, Math.round(fs * 0.45));
          const sAdv = Math.max(6, Math.round(fs * 0.42));
          ctx.fillStyle = w.color;
          ctx.fillText(clk.mo[0], w.x + cw / 2, w.y + ch / 2);
          ctx.fillText(clk.mo[1], w.x + adv + cw / 2, w.y + ch / 2);
          ctx.fillStyle = w.sepColor || "#E8492A";
          ctx.fillText(w.sepChar || "/", w.x + adv * 2 + sw / 2, w.y + ch / 2);
          ctx.fillStyle = w.color;
          ctx.fillText(clk.da[0], w.x + adv * 2 + sAdv + cw / 2, w.y + ch / 2);
          ctx.fillText(clk.da[1], w.x + adv * 3 + sAdv + cw / 2, w.y + ch / 2);
        }
      } else if (w.type === "week") {
        const fs = Number(w.fontSize || 12);
        const h = Math.max(16, Math.round(fs * 1.65));
        const ww = Math.max(36, Math.round(fs * (w.lang === "zh" ? 3 : 3.4)));
        const labels = w.lang === "zh" ? ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"] : ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
        if ((w.pillStyle || "pill") === "pill") {
          ctx.fillStyle = w.pillBg || "#1E293B";
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, ww, h, h / 2);
          ctx.fill();
        } else if (w.pillStyle === "outline") {
          ctx.strokeStyle = w.color || "#F8FAFC";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, ww, h, h / 2);
          ctx.stroke();
        }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.fillStyle = w.color || "#F8FAFC";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(labels[clk.wdIdx], w.x + ww / 2, w.y + h / 2 + 0.5);
      } else if (w.type === "battery") {
        const bw = Number(w.width || 36), bh = Number(w.height || 14);
        const st = w.style || "capsule";
        const fcol = w.fillColor || "#34D399", tcol = w.trackColor || "#475569";
        if (st === "bar") {
          ctx.fillStyle = tcol;
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, bw, bh, bh / 2);
          ctx.fill();
          ctx.fillStyle = fcol;
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, bw * 0.85, bh, bh / 2);
          ctx.fill();
        } else if (st === "segments") {
          const gap = Math.max(2, Math.round(bw / 18));
          const sw = (bw - gap * 4) / 5;
          for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i < 4 ? fcol : tcol;
            ctx.beginPath();
            ctx.roundRect(w.x + i * (sw + gap), w.y, sw, bh, Math.max(2, bh / 4));
            ctx.fill();
          }
        } else {
          ctx.fillStyle = tcol;
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, bw - 4, bh, Math.max(2, bh / 3));
          ctx.fill();
          ctx.fillRect(w.x + bw - 3, w.y + bh * 0.28, 3, bh * 0.44);
          ctx.fillStyle = fcol;
          const pad = Math.max(1.5, bh * 0.14);
          ctx.beginPath();
          ctx.roundRect(w.x + pad, w.y + pad, (bw - 4 - pad * 2) * 0.85, bh - pad * 2, Math.max(1, bh / 4));
          ctx.fill();
        }
      } else if (w.type === "step") {
        const fs = Number(w.fontSize || 15);
        const cw = Math.max(8, Math.round(fs * 0.68));
        const ch = Math.max(12, Math.round(fs * 1.25));
        const lsp = Number((_w = w.letterSpacing) != null ? _w : 1);
        if (w.shadow !== false) {
          ctx.shadowColor = "rgba(0,0,0,0.4)";
          ctx.shadowBlur = 2;
        }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.fillStyle = w.color || "#38BDF8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        "6842".split("").forEach((chD, i) => {
          ctx.fillText(chD, w.x + i * (cw + lsp) + cw / 2, w.y + ch / 2);
        });
      } else if (w.type === "shortcut") {
        ctx.fillStyle = hexAlpha(w.bgColor || "#E8492A", (_x = w.bgOpacity) != null ? _x : 0.9);
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, clamp((_y = w.radius) != null ? _y : 10, 0, Math.min(w.w, w.h) / 2));
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1;
        ctx.stroke();
        const lbl = w.labelText || SHORTCUT_LABELS[w.app] || "APP";
        ctx.font = fontCss("sans", Math.max(9, Math.min(16, Math.round(w.h * 0.44))));
        ctx.fillStyle = w.fgColor || "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, w.x + w.w / 2, w.y + w.h / 2 + 0.5);
      } else if (w.type === "analog_hands") {
        const cx = w.cx || 120, cy = w.cy || 120, rad = w.radius || 102;
        const hAng = (Number(clk.hh) % 12 + Number(clk.mm) / 60) * 30 * Math.PI / 180;
        const mAng = Number(clk.mm) * 6 * Math.PI / 180;
        const sAng = Number(clk.ss) * 6 * Math.PI / 180;
        const hStyle = w.handStyle || "dauphine";
        const drawHand = (ang, len, width, col, isSec) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.strokeStyle = col;
          ctx.fillStyle = col;
          if (isSec || hStyle === "minimal") {
            ctx.lineCap = "round";
            ctx.lineWidth = isSec ? 2 : Math.max(2, width * 0.7);
            ctx.beginPath();
            ctx.moveTo(0, 10);
            ctx.lineTo(0, -len);
            ctx.stroke();
          } else if (hStyle === "hollow") {
            ctx.lineCap = "round";
            ctx.lineWidth = Math.max(2, width);
            ctx.beginPath();
            ctx.moveTo(0, 8);
            ctx.lineTo(0, -len);
            ctx.stroke();
            ctx.strokeStyle = w.hubColor || "#141824";
            ctx.lineWidth = Math.max(1, width * 0.42);
            ctx.beginPath();
            ctx.moveTo(0, -len * 0.2);
            ctx.lineTo(0, -len * 0.78);
            ctx.stroke();
          } else if (hStyle === "dauphine") {
            const hw = Math.max(2, width * 0.65);
            ctx.beginPath();
            ctx.moveTo(0, 10);
            ctx.lineTo(-hw, -len * 0.14);
            ctx.lineTo(0, -len);
            ctx.lineTo(hw, -len * 0.14);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.lineCap = "round";
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(0, 8);
            ctx.lineTo(0, -len);
            ctx.stroke();
          }
          ctx.restore();
        };
        drawHand(hAng, rad * 0.62, w.hourWidth || 8, w.hourColor || "#FFFFFF", false);
        drawHand(mAng, rad * 0.86, w.minuteWidth || 5, w.minuteColor || "#38BDF8", false);
        if (w.showSecond !== false) {
          drawHand(sAng, rad * 0.94, 2, w.secondColor || "#E8492A", true);
        }
        ctx.fillStyle = w.hourColor || "#FFFFFF";
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = w.hubColor || "#141824";
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    buildPayload() {
      const lay = {
        canvasWidth: W,
        canvasHeight: H,
        bgType: this.state.bgType,
        bgColor: this.state.bgColor,
        bgColor2: this.state.bgColor2,
        gradientAngle: this.state.gradientAngle,
        imageBase64: this.state.imageBase64,
        imageDim: this.state.imageDim,
        multiBg: this.state.multiBg,
        customSprites: this.state.customSprites || {},
        customGifs: this.state.customGifs || {},
        rawParams: Array.isArray(this.state.rawParams) ? this.state.rawParams : [],
        widgets: this.state.widgets.map((w) => {
          if (w.type === "shortcut") return Object.assign({}, w, { label: w.labelText || SHORTCUT_LABELS[w.app] });
          return w;
        })
      };
      if (this.state.rawMode && this.state.rawDialConf) {
        lay.rawMode = true;
        lay.rawDialConf = this.state.rawDialConf;
      }
      return {
        name: (document.getElementById("diy-name").value || this.state.name || "\u6211\u7684\u81EA\u7531\u8868\u76D8").trim(),
        layout: lay
      };
    }
    _bindCodeWorkbench() {
      const splitBtn = document.getElementById("diy-split-code-btn");
      const subTabs = document.getElementById("diy-code-subtabs");
      const editor = document.getElementById("diy-code-editor");
      const hl = document.getElementById("diy-code-hl");
      const gutter = document.getElementById("diy-code-gutter");
      const fmtBtn = document.getElementById("diy-code-fmt-btn");
      const valBtn = document.getElementById("diy-code-validate-btn");
      const applyBtn = document.getElementById("diy-code-apply-btn");
      const copyBtn = document.getElementById("diy-code-copy-btn");
      const fsBtn = document.getElementById("diy-code-fs-btn");
      const fontDec = document.getElementById("diy-code-font-dec");
      const fontInc = document.getElementById("diy-code-font-inc");
      const stage = document.getElementById("diy-code-editor-stage");
      const sprBtn = document.getElementById("diy-sprite-add-btn");
      const sprRaw = document.getElementById("diy-sprite-raw");
      const acBox = document.getElementById("diy-code-ac");
      const updateVisualCode = (val) => {
        if (hl) hl.innerHTML = this._highlightJson(val) + "\n";
        if (gutter) {
          const lineCount = Math.max(1, String(val || "").split("\n").length);
          const nums = [];
          for (let i = 1; i <= lineCount; i++) nums.push(i);
          gutter.textContent = nums.join("\n");
        }
        this._updateCursorBadge();
      };
      this._updateVisualCode = updateVisualCode;
      const toggleFullscreen = (forceVal) => {
        this.fullCode = forceVal !== void 0 ? !!forceVal : !this.fullCode;
        if (fsBtn) {
          const ic = fsBtn.querySelector("[data-icon]");
          const lbl = document.getElementById("diy-code-fs-lbl");
          if (ic) {
            ic.setAttribute("data-icon", this.fullCode ? "fullscreen_exit" : "fullscreen");
            if (global.ToviIcons) global.ToviIcons.mount(fsBtn);
          }
          if (lbl) lbl.textContent = this.fullCode ? "\u9000\u51FA" : "\u5168\u5C4F";
        }
        this._syncRightTabs();
        this._syncCodeWorkbench();
        this.drawStage();
        if (this.fullCode && editor) setTimeout(() => editor.focus(), 60);
      };
      if (fsBtn) fsBtn.addEventListener("click", () => toggleFullscreen());
      if (fontDec && stage) {
        fontDec.addEventListener("click", () => {
          this.codeFontSize = Math.max(10.5, this.codeFontSize - 1);
          stage.style.setProperty("--code-fs", this.codeFontSize + "px");
        });
      }
      if (fontInc && stage) {
        fontInc.addEventListener("click", () => {
          this.codeFontSize = Math.min(18, this.codeFontSize + 1);
          stage.style.setProperty("--code-fs", this.codeFontSize + "px");
        });
      }
      if (copyBtn) {
        copyBtn.addEventListener("click", () => __async(this, null, function* () {
          const txt = editor ? editor.value : "";
          if (!txt) return;
          try {
            yield navigator.clipboard.writeText(txt);
            this.onNotify("\u5DF2\u590D\u5236\u5F53\u524D\u4EE3\u7801\u5230\u526A\u8D34\u677F");
          } catch (err) {
            this.onNotify("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8 Ctrl+C");
          }
        }));
      }
      if (valBtn) {
        valBtn.addEventListener("click", () => this._validateDialConfRemote());
      }
      document.querySelectorAll("#diy-code-snippets [data-snip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const kind = btn.dataset.snip;
          if (kind === "raw_img") {
            if (!Array.isArray(this.state.rawParams)) this.state.rawParams = [];
            if (!this.state.customSprites) this.state.customSprites = {};
            if (!this.state.customSprites["custom_badge.png"]) {
              const cv = document.createElement("canvas");
              cv.width = 48;
              cv.height = 48;
              const c2 = cv.getContext("2d");
              c2.fillStyle = "#E8492A";
              c2.beginPath();
              c2.arc(24, 24, 20, 0, Math.PI * 2);
              c2.fill();
              c2.fillStyle = "#FFFFFF";
              c2.font = "bold 13px sans-serif";
              c2.textAlign = "center";
              c2.textBaseline = "middle";
              c2.fillText("TOVI", 24, 24);
              this.state.customSprites["custom_badge.png"] = cv.toDataURL("image/png");
            }
            this.state.rawParams.push({
              ModuleName: "OTHER",
              Type: "PNG",
              LayerLocate: 2,
              ResNamePrefix: "custom_badge",
              PNG_FinalPoint_X: 40,
              PNG_FinalPoint_Y: 40,
              DispPriority: 2,
              DispMode: 1
            });
            this.state.rawMode = false;
            this.codeSubTab = "raw";
            if (subTabs) subTabs.value = "raw";
            this._pushHistory();
            if (editor) editor.blur();
            this._syncCodeWorkbench();
            this.onNotify("\u5DF2\u63D2\u5165\u6807\u51C6 OTHER/PNG \u56FE\u5143\u5E76\u81EA\u52A8\u751F\u6210 custom_badge.png \u793A\u4F8B\u5207\u56FE\uFF08\u53EF\u76F4\u63A5\u901A\u8FC7\u6821\u9A8C\uFF09");
            return;
          }
          if (SINGLETON_TYPES.has(kind) && this.state.widgets.some((w) => w.type === kind)) {
            this.onNotify("\u753B\u5E03\u5DF2\u5B58\u5728\u8BE5\u552F\u4E00\u7C7B\u578B\u7EC4\u4EF6\uFF0C\u5DF2\u907F\u514D\u91CD\u590D\u63D2\u5165");
            return;
          }
          const nw = defaultWidget(kind);
          this.state.rawMode = false;
          this.state.widgets.push(nw);
          this.selectedId = nw.id;
          this.codeSubTab = "layout";
          if (subTabs) subTabs.value = "layout";
          this._pushHistory();
          if (editor) editor.blur();
          this._renderLayers();
          this._renderInspector();
          this._syncCodeWorkbench();
          this.drawStage();
          this.onNotify("\u5DF2\u63D2\u5165\u7EC4\u4EF6: " + nw.label);
        });
      });
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && this.fullCode && (!acBox || acBox.classList.contains("hidden"))) {
          toggleFullscreen(false);
        }
      });
      if (splitBtn) {
        splitBtn.addEventListener("click", () => {
          this.splitCode = !this.splitCode;
          splitBtn.setAttribute("variant", this.splitCode ? "filled" : "tonal");
          if (this.splitCode && this.rightTab === "code") this.rightTab = "prop";
          this._syncRightTabs();
          this._syncCodeWorkbench();
          this.drawStage();
        });
      }
      if (subTabs) {
        subTabs.addEventListener("change", (e) => {
          this.codeSubTab = e.target.value || "layout";
          this._hideAc();
          this._syncCodeWorkbench();
        });
      }
      if (editor && hl) {
        editor.addEventListener("scroll", () => {
          hl.scrollTop = editor.scrollTop;
          hl.scrollLeft = editor.scrollLeft;
          if (gutter) gutter.scrollTop = editor.scrollTop;
        });
        editor.addEventListener("click", () => this._updateCursorBadge());
        editor.addEventListener("keyup", () => this._updateCursorBadge());
        editor.addEventListener("input", () => {
          updateVisualCode(editor.value);
          this._updateAcFromCursor();
          clearTimeout(this._codeDebounce);
          this._codeDebounce = setTimeout(() => {
            this._applyCodeText(false);
          }, 180);
        });
        editor.addEventListener("keydown", (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (fmtBtn) fmtBtn.click();
            this._applyCodeText(true);
            return;
          }
          if (e.ctrlKey && e.code === "Space") {
            e.preventDefault();
            this._showAcAtCursor(true);
            return;
          }
          if (acBox && !acBox.classList.contains("hidden") && this._acItems.length) {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              this._acIndex = (this._acIndex + 1) % this._acItems.length;
              this._renderAc();
              return;
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              this._acIndex = (this._acIndex - 1 + this._acItems.length) % this._acItems.length;
              this._renderAc();
              return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              this._insertAcItem(this._acItems[this._acIndex]);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              this._hideAc();
              return;
            }
          }
          const st = editor.selectionStart;
          const en = editor.selectionEnd;
          if (e.key === "Tab") {
            e.preventDefault();
            if (e.shiftKey) {
              const ls = editor.value.lastIndexOf("\n", st - 1) + 1;
              if (editor.value.slice(ls, ls + 2) === "  ") {
                editor.value = editor.value.slice(0, ls) + editor.value.slice(ls + 2);
                editor.selectionStart = editor.selectionEnd = Math.max(ls, st - 2);
              }
            } else {
              editor.value = editor.value.slice(0, st) + "  " + editor.value.slice(en);
              editor.selectionStart = editor.selectionEnd = st + 2;
            }
            updateVisualCode(editor.value);
            return;
          }
          const pairs = { "{": "}", "[": "]", '"': '"' };
          if (!e.ctrlKey && !e.metaKey && pairs[e.key]) {
            const nextCh = editor.value[en] || "";
            if (st === en && e.key === '"' && nextCh === '"') {
              e.preventDefault();
              editor.selectionStart = editor.selectionEnd = st + 1;
              return;
            }
            e.preventDefault();
            const sel = editor.value.slice(st, en);
            const rep = e.key + sel + pairs[e.key];
            editor.value = editor.value.slice(0, st) + rep + editor.value.slice(en);
            editor.selectionStart = st + 1;
            editor.selectionEnd = st + 1 + sel.length;
            updateVisualCode(editor.value);
            return;
          }
          if (e.key === "Backspace" && st === en && st > 0) {
            const prevCh = editor.value[st - 1];
            const nextCh = editor.value[st];
            if (prevCh === "{" && nextCh === "}" || prevCh === "[" && nextCh === "]" || prevCh === '"' && nextCh === '"') {
              e.preventDefault();
              editor.value = editor.value.slice(0, st - 1) + editor.value.slice(st + 1);
              editor.selectionStart = editor.selectionEnd = st - 1;
              updateVisualCode(editor.value);
              return;
            }
          }
          if (e.key === "Enter" && st === en) {
            e.preventDefault();
            const ls = editor.value.lastIndexOf("\n", st - 1) + 1;
            const curLine = editor.value.slice(ls, st);
            const indentMatch = curLine.match(/^(\s*)/);
            const indent = indentMatch ? indentMatch[1] : "";
            const prevCh = editor.value[st - 1] || "";
            const nextCh = editor.value[st] || "";
            if (prevCh === "{" && nextCh === "}" || prevCh === "[" && nextCh === "]") {
              const ins = "\n" + indent + "  \n" + indent;
              editor.value = editor.value.slice(0, st) + ins + editor.value.slice(st);
              editor.selectionStart = editor.selectionEnd = st + indent.length + 3;
            } else {
              const extra = prevCh === "{" || prevCh === "[" ? "  " : "";
              const ins = "\n" + indent + extra;
              editor.value = editor.value.slice(0, st) + ins + editor.value.slice(st);
              editor.selectionStart = editor.selectionEnd = st + ins.length;
            }
            updateVisualCode(editor.value);
          }
        });
      }
      if (fmtBtn) {
        fmtBtn.addEventListener("click", () => {
          if (!editor) return;
          try {
            const parsed = JSON.parse(editor.value);
            editor.value = JSON.stringify(parsed, null, 2);
            updateVisualCode(editor.value);
            this._setCodeStatus(true, "\u5DF2\u683C\u5F0F\u5316 JSON");
          } catch (err) {
            this._setCodeStatus(false, this._formatJsonErr(editor.value, err));
          }
        });
      }
      if (applyBtn) {
        applyBtn.addEventListener("click", () => {
          this._applyCodeText(true);
        });
      }
      if (sprBtn && sprRaw) {
        sprBtn.addEventListener("click", () => sprRaw.click());
        sprRaw.addEventListener("change", (e) => {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f) return;
          const isGif = /\.gif$/i.test(f.name || "") || f.type === "image/gif";
          if (isGif && f.size > 614400) {
            this.onNotify("GIF \u6587\u4EF6\u8D85\u51FA 600KB \u4E0A\u9650\uFF0C\u8BF7\u538B\u7F29\u540E\u518D\u6CE8\u5165");
            return;
          }
          let cleanName = String(f.name || (isGif ? "anim.gif" : "sprite.png")).replace(/[^A-Za-z0-9._-]/g, "_");
          if (isGif && !cleanName.toLowerCase().endsWith(".gif")) cleanName += ".gif";
          else if (!isGif && !cleanName.toLowerCase().endsWith(".png")) cleanName += ".png";
          const r = new FileReader();
          r.onload = (ev) => {
            if (isGif) {
              if (!this.state.customGifs) this.state.customGifs = {};
              this.state.customGifs[cleanName] = String(ev.target.result || "");
            } else {
              if (!this.state.customSprites) this.state.customSprites = {};
              this.state.customSprites[cleanName] = String(ev.target.result || "");
            }
            this._pushHistory();
            this._syncCodeWorkbench();
            this.onNotify("\u5DF2\u6CE8\u5165\u8D44\u4EA7: " + cleanName);
          };
          r.readAsDataURL(f);
        });
      }
    }
    _highlightJson(src) {
      const esc = String(src || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      return esc.replace(/("(\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, (m) => {
        if (m.startsWith('"')) {
          return m.endsWith(":") ? `<span class="tok-k">${m}</span>` : `<span class="tok-s">${m}</span>`;
        }
        if (/^(true|false|null)$/.test(m)) return `<span class="tok-b">${m}</span>`;
        return `<span class="tok-n">${m}</span>`;
      });
    }
    _setCodeStatus(ok, msg) {
      const stEl = document.getElementById("diy-code-status");
      if (!stEl) return;
      stEl.textContent = msg;
      stEl.classList.toggle("ok", !!ok);
      stEl.classList.toggle("err", !ok);
    }
    _estimateLayerCount() {
      const conf = this._buildStrictDialConf();
      return Math.min(5, Math.max(1, Number(conf.LayerNumSum || 1)));
    }
    _buildStrictDialConf() {
      const s = this.state;
      if (s.rawMode && s.rawDialConf && typeof s.rawDialConf === "object") {
        return s.rawDialConf;
      }
      const ws = (s.widgets || []).filter((w) => w && w.visible !== false);
      const dynamicTypes = /* @__PURE__ */ new Set(["time_hhmm", "analog_hands", "date", "week", "battery", "step", "gif"]);
      const staticTypes = /* @__PURE__ */ new Set(["shape", "bezel", "text", "sticker", "arc", "line", "polygon", "radial_ticks"]);
      const rawHasPointer = Array.isArray(s.rawParams) && s.rawParams.some((rp) => rp && String(rp.ModuleName || "").includes("POINTER"));
      const hasPointer = ws.some((w) => w.type === "analog_hands") || rawHasPointer;
      let lastDynIdx = -1;
      ws.forEach((w, idx) => {
        if (dynamicTypes.has(w.type)) lastDynIdx = idx;
      });
      let hasBgOverlay = false;
      let hasTopOverlay = false;
      ws.forEach((w, idx) => {
        if (!staticTypes.has(w.type)) return;
        if (hasPointer || idx <= lastDynIdx || lastDynIdx === -1) hasBgOverlay = true;
        else hasTopOverlay = true;
      });
      let hasDynamic = false;
      let timerPeriod = 0;
      let hasAppEntry = false;
      const params = [];
      if (s.multiBg && s.bgType !== "image") {
        params.push({
          ModuleName: "MULTI_BG",
          Type: "PNG",
          LayerLocate: 1,
          ResNamePrefix: "ic_bg",
          Bg_Num: 3,
          PNG_FinalPoint_X: 0,
          PNG_FinalPoint_Y: 0,
          DispPriority: 1,
          DispMode: 1
        });
        if (hasBgOverlay) {
          params.push({
            ModuleName: "BG",
            Type: "PNG",
            LayerLocate: 1,
            ResNamePrefix: "ic_bg_mask",
            PNG_FinalPoint_X: 0,
            PNG_FinalPoint_Y: 0,
            DispPriority: 2,
            DispMode: 1
          });
        }
      } else {
        params.push({
          ModuleName: "BG",
          Type: "PNG",
          LayerLocate: 1,
          ResNamePrefix: "ic_bg",
          PNG_FinalPoint_X: 0,
          PNG_FinalPoint_Y: 0,
          DispPriority: 1,
          DispMode: 1
        });
      }
      let scIdx = 0;
      let gifIdx = 0;
      const seenSingles = /* @__PURE__ */ new Set();
      ws.forEach((w) => {
        var _a, _b, _c, _d, _e, _f;
        if (w.type === "time_hhmm" && !seenSingles.has("time_hhmm")) {
          seenSingles.add("time_hhmm");
          const fs = Number(w.fontSize || 44);
          const adv = Math.max(8, Math.round(fs * 0.58) + Number(w.letterSpacing || 0));
          const ch = Math.max(14, Math.round(fs * 1.18));
          const x = Math.round(w.x || 32), y = Math.round(w.y || 48);
          const lm = w.layoutMode || "inline";
          const mPref = lm === "stacked" && (w.accentColor || w.color) !== w.color ? "ic_number_m" : "ic_number";
          if (lm === "stacked") {
            const ox = Number(w.stackOffsetX || 0);
            const y2 = y + ch + Number((_a = w.lineGap) != null ? _a : -4);
            params.push({ ModuleName: "TIME_HOUR_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: x, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_HOUR_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: x + adv, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_MINUTE_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: mPref, PNG_FinalPoint_X: x + ox, PNG_FinalPoint_Y: y2, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_MINUTE_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: mPref, PNG_FinalPoint_X: x + ox + adv, PNG_FinalPoint_Y: y2, DispPriority: 1, DispMode: 1 });
          } else if (lm === "hour_only") {
            params.push({ ModuleName: "TIME_HOUR_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: x, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_HOUR_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: x + adv, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
          } else if (lm === "minute_only") {
            params.push({ ModuleName: "TIME_MINUTE_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: x, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_MINUTE_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: x + adv, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
          } else {
            let cx = x;
            params.push({ ModuleName: "TIME_HOUR_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_HOUR_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: cx + adv, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            cx += adv * 2;
            if (w.showColon !== false) {
              params.push({ ModuleName: "TIME_SEPARATOR", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number_sep", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
              cx += Math.max(5, Math.round(fs * 0.26));
            }
            params.push({ ModuleName: "TIME_MINUTE_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
            params.push({ ModuleName: "TIME_MINUTE_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_number", PNG_FinalPoint_X: cx + adv, PNG_FinalPoint_Y: y, DispPriority: 1, DispMode: 1 });
          }
        } else if (w.type === "analog_hands" && !seenSingles.has("analog_hands")) {
          seenSingles.add("analog_hands");
          const cx = Math.round((_b = w.cx) != null ? _b : Math.round(W / 2)), cy = Math.round((_c = w.cy) != null ? _c : Math.round(H / 2));
          params.push({ ModuleName: "TIME_POINTER_HOUR", Type: "PNG", LayerLocate: 3, ResNamePrefix: "ic_clock_hour", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: cy, DispPriority: 1, DispMode: 1 });
          params.push({ ModuleName: "TIME_POINTER_MINUTE", Type: "PNG", LayerLocate: 4, ResNamePrefix: "ic_clock_minute", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: cy, DispPriority: 1, DispMode: 1 });
          if (w.showSecond !== false) {
            params.push({ ModuleName: "TIME_POINTER_SECOND", Type: "PNG", LayerLocate: 5, ResNamePrefix: "ic_clock_second", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: cy, DispPriority: 1, DispMode: 1 });
          }
        } else if (w.type === "date" && !seenSingles.has("date")) {
          seenSingles.add("date");
          const x = Math.round(w.x || 24), y = Math.round(w.y || H - 42), adv = Math.max(7, Math.round((w.fontSize || 15) * 0.62));
          if (w.format === "DD") {
            params.push({ ModuleName: "DATE_DAY_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date", PNG_FinalPoint_X: x, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
            params.push({ ModuleName: "DATE_DAY_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date", PNG_FinalPoint_X: x + adv, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
          } else {
            const sAdv = Math.max(6, Math.round((w.fontSize || 15) * 0.42));
            params.push({ ModuleName: "DATE_MONTH_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date", PNG_FinalPoint_X: x, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
            params.push({ ModuleName: "DATE_MONTH_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date", PNG_FinalPoint_X: x + adv, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
            params.push({ ModuleName: "DATE_SEPARATOR", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date_separator", PNG_FinalPoint_X: x + adv * 2, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
            params.push({ ModuleName: "DATE_DAY_BIT1", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date", PNG_FinalPoint_X: x + adv * 2 + sAdv, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
            params.push({ ModuleName: "DATE_DAY_BIT0", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_date", PNG_FinalPoint_X: x + adv * 3 + sAdv, PNG_FinalPoint_Y: y, DispPriority: 2, DispMode: 1 });
          }
        } else if (w.type === "week" && !seenSingles.has("week")) {
          seenSingles.add("week");
          params.push({ ModuleName: "WEEK", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_week", PNG_FinalPoint_X: Math.round(w.x || W - 78), PNG_FinalPoint_Y: Math.round(w.y || 14), DispPriority: 2, DispMode: 1 });
        } else if (w.type === "battery" && !seenSingles.has("battery")) {
          seenSingles.add("battery");
          params.push({ ModuleName: "BATTERY", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_battery", PNG_FinalPoint_X: Math.round(w.x || 18), PNG_FinalPoint_Y: Math.round(w.y || 18), DispPriority: 2, DispMode: 1 });
        } else if (w.type === "step" && !seenSingles.has("step")) {
          seenSingles.add("step");
          const fs = Number(w.fontSize || 15);
          params.push({ ModuleName: "DATA_STEP", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_step", PNG_FinalPoint_X: Math.round(w.x || Math.round(W / 2)), PNG_FinalPoint_Y: Math.round(w.y || H - 42), Step_IMGWidth_PX: Math.max(8, Math.round(fs * 0.68)), Step_IMGInterval_PX: Number((_d = w.letterSpacing) != null ? _d : 1), Alignment: Number((_e = w.alignment) != null ? _e : 1), DispPriority: 2, DispMode: 1 });
        } else if (w.type === "shortcut") {
          hasAppEntry = true;
          const pkgMap = {
            wechat: "com.xtc.weichat",
            weather: "com.xtc.weather",
            sport: "com.xtc.sport",
            step: "com.xtc.step",
            alarm: "com.xtc.alarmclock",
            stopwatch: "com.xtc.stopclock",
            album: "com.xtc.album",
            setting: "com.xtc.setting",
            camera: "com.xtc.camera",
            phone: "com.xtc.call"
          };
          const sx = Math.round(w.x || W - 56), sy = Math.round(w.y || H - 48);
          params.push({ ModuleName: "APP_ENTRY", Type: "PNG", LayerLocate: 2, ResNamePrefix: `ic_entry_${scIdx++}`, PNG_FinalPoint_X: sx, PNG_FinalPoint_Y: sy, Rect_Left: sx, Rect_Top: sy, Rect_Right: Math.min(W, sx + Number(w.w || 44)), Rect_Bottom: Math.min(H, sy + Number(w.h || 32)), PackageName: pkgMap[w.app || "wechat"] || "com.xtc.weichat", DispPriority: 3, DispMode: 1 });
        } else if (w.type === "gif") {
          const gPref = w.resNamePrefix && /^[A-Za-z0-9_-]+$/.test(w.resNamePrefix) ? w.resNamePrefix : "";
          const hasGifData = !!(w.gifBase64 || gPref && s.customGifs && s.customGifs[`${gPref}.gif`]);
          if (!hasGifData) return;
          hasDynamic = true;
          const p = clamp(Number(w.changeTimerPeriod || 120), 50, 5e3);
          timerPeriod = timerPeriod ? Math.min(timerPeriod, p) : p;
          const mod = w.moduleName === "BG" ? "BG" : "OTHER";
          const gl = clamp(Math.round(w.x || 0), 0, W - 2), gt = clamp(Math.round(w.y || 0), 0, H - 2);
          params.push({
            ModuleName: mod,
            Type: "GIF",
            LayerLocate: mod === "BG" ? 1 : 2,
            ResNamePrefix: gPref || `ic_gif_${gifIdx++}`,
            GIF_FinalRect_Left: gl,
            GIF_FinalRect_Top: gt,
            GIF_FinalRect_Right: clamp(gl + Math.round(w.w || 160), gl + 1, W),
            GIF_FinalRect_Bottom: clamp(gt + Math.round(w.h || 160), gt + 1, H),
            DispPriority: clamp(Number((_f = w.dispPriority) != null ? _f : 4), 0, 8),
            DispMode: 1
          });
        }
      });
      if (Array.isArray(s.rawParams)) {
        s.rawParams.forEach((rp) => {
          if (rp && typeof rp === "object") {
            if (String(rp.Type || "").toUpperCase() === "GIF") {
              hasDynamic = true;
              timerPeriod = timerPeriod || 120;
            }
            params.push(rp);
          }
        });
      }
      if (hasTopOverlay && !hasPointer) {
        let curMax = 1;
        params.forEach((p) => {
          curMax = Math.max(curMax, clamp(Number(p.LayerLocate || 1), 1, 5));
        });
        params.push({
          ModuleName: "OTHER",
          Type: "PNG",
          LayerLocate: Math.min(5, curMax + 1),
          ResNamePrefix: "ic_top_mask",
          PNG_FinalPoint_X: 0,
          PNG_FinalPoint_Y: 0,
          DispPriority: 1,
          DispMode: 1
        });
      }
      let maxLayer = 1;
      params.forEach((p) => {
        maxLayer = Math.max(maxLayer, clamp(Number(p.LayerLocate || 1), 1, 5));
      });
      if (hasPointer) maxLayer = Math.min(5, Math.max(4, maxLayer));
      const out = {
        DialName: "ToviDIY",
        IsPointerDial: hasPointer ? 1 : 0,
        IsHaveDynamic: hasDynamic ? 1 : 0,
        LayerNumSum: maxLayer,
        ParamList: params
      };
      if (hasDynamic) out.ChangeTimerPeriod = timerPeriod || 120;
      if (s.multiBg && s.bgType !== "image") out.IsHaveMultiBg = 1;
      if (hasAppEntry) out.IsHaveAppEntry = 1;
      return out;
    }
    _validateDialConfLocal(dc) {
      const errs = [];
      if (!dc || typeof dc !== "object" || Array.isArray(dc)) return ["\u6839\u8282\u70B9\u5FC5\u987B\u4E3A JSON \u5BF9\u8C61"];
      if (!String(dc.DialName || "").trim()) errs.push("\u7F3A\u5C11 DialName");
      const ls = Number(dc.LayerNumSum);
      if (!Number.isInteger(ls) || ls < 1 || ls > 5) errs.push(`LayerNumSum=${dc.LayerNumSum} \u5FC5\u987B\u4E3A 1~5`);
      if (!Array.isArray(dc.ParamList) || !dc.ParamList.length) {
        errs.push("ParamList \u4E0D\u80FD\u4E3A\u7A7A");
        return errs;
      }
      dc.ParamList.forEach((p, idx) => {
        if (!p || typeof p !== "object") {
          errs.push(`ParamList[${idx}] \u975E\u5BF9\u8C61`);
          return;
        }
        if (!VALID_DIAL_MODULES.has(String(p.ModuleName || ""))) errs.push(`ParamList[${idx}].ModuleName='${p.ModuleName}' \u4E0D\u5728 26 \u4E2A\u5B98\u65B9\u767D\u540D\u5355\u5185`);
        if (!VALID_DIAL_TYPES.has(String(p.Type || ""))) errs.push(`ParamList[${idx}].Type='${p.Type}' \u975E PNG/GIF/TXT/LAYER`);
        const pr = Number(p.DispPriority);
        if (!Number.isInteger(pr) || pr < 0 || pr > 8) errs.push(`ParamList[${idx}].DispPriority=${p.DispPriority} \u5FC5\u987B\u5728 0~8`);
        if (p.Type === "GIF") {
          if (p.ModuleName !== "BG" && p.ModuleName !== "OTHER") errs.push(`ParamList[${idx}] GIF \u4EC5\u5141\u8BB8 BG/OTHER`);
          if (!dc.IsHaveDynamic) errs.push("\u542B GIF \u63A7\u4EF6\u65F6 IsHaveDynamic \u5FC5\u987B\u4E3A 1");
        }
      });
      return errs;
    }
    _validateDialConfRemote() {
      return __async(this, null, function* () {
        this._setCodeStatus(true, "\u6B63\u5728\u8C03\u7528\u56FA\u4EF6 Schema \u6821\u9A8C...");
        try {
          const res = yield fetch("/api/v1/studio/validate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind: "dial", name: this.state.name, layout: this.buildPayload().layout })
          });
          const data = yield res.json();
          if (data && data.ok) {
            this._setCodeStatus(true, `\u56FA\u4EF6\u6821\u9A8C\u901A\u8FC7 \xB7 ${data.layerCount || 1}\u5C42 \xB7 ${Math.max(1, Math.round((data.zipSize || 1024) / 1024))}KB`);
            this.onNotify("DialConf.txt \u4E0E\u8D44\u4EA7\u5168\u90E8\u901A\u8FC7\u56FA\u4EF6\u767D\u540D\u5355\u6821\u9A8C\uFF01");
          } else {
            const e0 = data && data.errors && data.errors[0] ? `${data.errors[0].field}: ${data.errors[0].message}` : data && data.checks && data.checks[0] ? data.checks[0].detail : "\u6821\u9A8C\u672A\u901A\u8FC7";
            this._setCodeStatus(false, e0);
            this.onNotify("\u6821\u9A8C\u672A\u901A\u8FC7\uFF1A" + e0);
          }
        } catch (e) {
          this._setCodeStatus(false, "\u6821\u9A8C\u8BF7\u6C42\u5931\u8D25: " + (e.message || e));
        }
      });
    }
    _compileDialConfPreview() {
      return JSON.stringify(this._buildStrictDialConf(), null, 2);
    }
    _syncCodeWorkbench() {
      const editor = document.getElementById("diy-code-editor");
      const hl = document.getElementById("diy-code-hl");
      const ro = document.getElementById("diy-code-readonly");
      const stage = document.getElementById("diy-code-editor-stage");
      const sprPanel = document.getElementById("diy-sprites-panel");
      const layBadge = document.getElementById("diy-code-layers-badge");
      if (!editor || !stage) return;
      const lcnt = this._estimateLayerCount();
      if (layBadge) {
        layBadge.textContent = `Layer ${lcnt}/5`;
        layBadge.classList.toggle("err", lcnt > 5);
      }
      const sub = this.codeSubTab || "layout";
      const isSprites = sub === "sprites";
      stage.classList.toggle("hidden", isSprites);
      if (sprPanel) sprPanel.classList.toggle("hidden", !isSprites);
      if (isSprites) {
        this._renderSpritesList();
        return;
      }
      editor.classList.remove("hidden");
      if (hl) hl.classList.remove("hidden");
      if (ro) ro.classList.add("hidden");
      if (document.activeElement !== editor) {
        const obj = sub === "raw" ? Array.isArray(this.state.rawParams) ? this.state.rawParams : [] : sub === "conf" ? this._buildStrictDialConf() : this.buildPayload().layout;
        const txt = JSON.stringify(obj, null, 2);
        editor.value = txt;
        if (this._updateVisualCode) this._updateVisualCode(txt);
        else if (hl) hl.innerHTML = this._highlightJson(txt) + "\n";
        const msg = sub === "conf" ? this.state.rawMode ? "DialConf \u878D\u5408\u8986\u76D6\u6A21\u5F0F\uFF08\u4FDD\u7559\u753B\u5E03\u8D34\u56FE\uFF0C\u6309\u6B64 DialConf \u7F16\u8BD1\uFF09" : "DialConf.txt \u5B9E\u65F6\u751F\u6210\u4E2D\uFF08\u53EF\u7F16\u8F91\u4FEE\u6539\u5E76\u81EA\u52A8\u6821\u9A8C\uFF09" : sub === "raw" ? "Raw ParamList \u5C31\u7EEA\uFF08\u4EC5\u5141\u8BB8 26 \u4E2A\u56FA\u4EF6\u6A21\u5757\uFF09" : "JSON \u6709\u6548 \xB7 \u589E\u91CF\u5B9E\u65F6\u9884\u89C8";
        this._setCodeStatus(true, msg);
      }
    }
    _updateCursorBadge() {
      const editor = document.getElementById("diy-code-editor");
      const badge = document.getElementById("diy-code-cursor-badge");
      if (!editor || !badge) return;
      const pos = editor.selectionStart || 0;
      const pre = editor.value.slice(0, pos);
      const lines = pre.split("\n");
      badge.textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
    }
    _formatJsonErr(src, err) {
      const msg = String(err && err.message || err || "JSON \u9519\u8BEF");
      const m = msg.match(/position\s+(\d+)/i);
      if (m) {
        const pos = Math.min(src.length, Number(m[1]));
        const lines = src.slice(0, pos).split("\n");
        return `\u8BED\u6CD5\u9519\u8BEF (\u7B2C ${lines.length} \u884C \u7B2C ${lines[lines.length - 1].length + 1} \u5217)`;
      }
      return "\u8BED\u6CD5\u9519\u8BEF: " + msg;
    }
    _renderSpritesList() {
      const box = document.getElementById("diy-sprites-list");
      if (!box) return;
      const spMap = this.state.customSprites || {};
      const gifMap = this.state.customGifs || {};
      const entries = [
        ...Object.keys(spMap).map((k) => ({ key: k, src: spMap[k], isGif: false })),
        ...Object.keys(gifMap).map((k) => ({ key: k, src: gifMap[k], isGif: true }))
      ];
      if (!entries.length) {
        box.innerHTML = `<div class="diy-empty-tip">\u6682\u65E0\u81EA\u5B9A\u4E49\u5207\u56FE\u6216 GIF\uFF0C\u70B9\u51FB\u4E0A\u65B9\u6309\u94AE\u6DFB\u52A0\u7EAF ASCII \u547D\u540D PNG/GIF</div>`;
        return;
      }
      box.innerHTML = entries.map((e) => `
        <div class="diy-sprite-item">
          <img src="${e.src}" alt="${e.key}" />
          <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e.key}</div>
          <mdui-button class="diy-spr-use" data-spr="${String(e.key || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])}" data-gif="${e.isGif ? "1" : "0"}" variant="text" size="small">\u63D2\u5165Raw</mdui-button>
          <mdui-button class="diy-spr-del" data-spr="${String(e.key || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])}" data-gif="${e.isGif ? "1" : "0"}" variant="text" size="small">\u5220\u9664</mdui-button>
        </div>
      `).join("");
      box.querySelectorAll(".diy-spr-use").forEach((b) => {
        b.addEventListener("click", () => {
          if (!Array.isArray(this.state.rawParams)) this.state.rawParams = [];
          const fn = b.dataset.spr;
          const pref = fn.replace(/\.(png|gif)$/i, "");
          if (b.dataset.gif === "1") {
            this.state.rawParams.push({
              ModuleName: "OTHER",
              Type: "GIF",
              LayerLocate: 2,
              ResNamePrefix: pref,
              GIF_FinalRect_Left: 40,
              GIF_FinalRect_Top: 40,
              GIF_FinalRect_Right: 200,
              GIF_FinalRect_Bottom: 200,
              DispPriority: 4,
              DispMode: 1
            });
          } else {
            this.state.rawParams.push({
              ModuleName: "OTHER",
              Type: "PNG",
              LayerLocate: 2,
              ResNamePrefix: pref,
              PNG_FinalPoint_X: 40,
              PNG_FinalPoint_Y: 40,
              DispPriority: 2,
              DispMode: 1
            });
          }
          this.state.rawMode = false;
          this._pushHistory();
          this.codeSubTab = "raw";
          const st = document.getElementById("diy-code-subtabs");
          if (st) st.value = "raw";
          this._syncCodeWorkbench();
          this.onNotify("\u5DF2\u5199\u5165\u6807\u51C6 ParamList: " + fn);
        });
      });
      box.querySelectorAll(".diy-spr-del").forEach((b) => {
        b.addEventListener("click", () => {
          if (b.dataset.gif === "1") delete this.state.customGifs[b.dataset.spr];
          else delete this.state.customSprites[b.dataset.spr];
          this._pushHistory();
          this._renderSpritesList();
        });
      });
    }
    _applyCodeText(commitHistory) {
      var _a;
      const editor = document.getElementById("diy-code-editor");
      if (!editor) return;
      const sub = this.codeSubTab || "layout";
      if (sub !== "layout" && sub !== "raw" && sub !== "conf") return;
      try {
        const parsed = JSON.parse(editor.value);
        if (sub === "conf") {
          const errs = this._validateDialConfLocal(parsed);
          if (errs.length) {
            this._setCodeStatus(false, "DialConf \u6821\u9A8C\u62E6\u622A: " + errs[0]);
            return;
          }
          this.state.rawMode = true;
          this.state.rawDialConf = parsed;
          this._setCodeStatus(true, commitHistory ? "DialConf \u878D\u5408\u8986\u76D6\u5DF2\u5E94\u7528\uFF08\u4FDD\u7559\u753B\u5E03\u8D34\u56FE\uFF09" : "DialConf \u6709\u6548");
          if (commitHistory) this._pushHistory();
          return;
        }
        if (sub === "raw") {
          if (!Array.isArray(parsed)) throw new Error("Raw ParamList \u5FC5\u987B\u662F\u6570\u7EC4 []");
          this.state.rawMode = false;
          this.state.rawDialConf = null;
          this.state.rawParams = parsed;
        } else {
          if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.widgets)) {
            throw new Error("Layout \u5FC5\u987B\u5305\u542B widgets \u6570\u7EC4");
          }
          parsed.widgets.forEach((w) => {
            if (!w.id) w.id = nextId();
          });
          this.state.rawMode = false;
          this.state.rawDialConf = null;
          if (parsed.canvasWidth !== void 0) this.state.canvasWidth = clamp(Number(parsed.canvasWidth || 240), 240, 480);
          if (parsed.canvasHeight !== void 0) this.state.canvasHeight = clamp(Number(parsed.canvasHeight || 240), 240, 480);
          this._syncDimsFromState();
          this._setupCanvasHiDPI();
          const szSel = document.getElementById("diy-size-select");
          if (szSel) szSel.value = `${W}x${H}`;
          this.state.bgType = parsed.bgType || "gradient";
          this.state.bgColor = parsed.bgColor || "#141824";
          this.state.bgColor2 = parsed.bgColor2 || "#1E293B";
          this.state.gradientAngle = Number((_a = parsed.gradientAngle) != null ? _a : 145);
          if (parsed.imageBase64 !== void 0) this.state.imageBase64 = parsed.imageBase64;
          if (parsed.imageDim !== void 0) this.state.imageDim = Number(parsed.imageDim);
          if (parsed.multiBg !== void 0) this.state.multiBg = !!parsed.multiBg;
          if (parsed.customSprites && typeof parsed.customSprites === "object") this.state.customSprites = parsed.customSprites;
          if (parsed.customGifs && typeof parsed.customGifs === "object") this.state.customGifs = parsed.customGifs;
          if (Array.isArray(parsed.rawParams)) this.state.rawParams = parsed.rawParams;
          this.state.widgets = parsed.widgets;
          if (!this.getSelected()) this.selectedId = parsed.widgets[0] ? parsed.widgets[0].id : null;
          this._hydrateMediaAssets();
        }
        this._setCodeStatus(true, commitHistory ? "\u4EE3\u7801\u5DF2\u5E94\u7528\u5230\u753B\u5E03" : "JSON \u6709\u6548 \xB7 \u5DF2\u589E\u91CF\u5237\u65B0");
        if (commitHistory) this._pushHistory();
        this._renderLayers();
        this._renderInspector();
        this.drawStage();
      } catch (err) {
        this._setCodeStatus(false, this._formatJsonErr(editor.value, err));
      }
    }
    _updateAcFromCursor() {
      const editor = document.getElementById("diy-code-editor");
      if (!editor) return;
      const pos = editor.selectionStart || 0;
      const before = editor.value.slice(Math.max(0, pos - 32), pos);
      const m = before.match(/["A-Za-z0-9_#]+$/);
      if (!m || m[0].length < 2) {
        this._hideAc();
        return;
      }
      this._showAcAtCursor(false, m[0].replace(/^"/, ""));
    }
    _showAcAtCursor(forceAll, prefix) {
      const sub = this.codeSubTab || "layout";
      const DIALCONF_AC = [
        { k: "DialName", d: "\u8868\u76D8\u552F\u4E00 ASCII \u540D\u79F0 (\u5FC5\u586B)" },
        { k: "LayerNumSum", d: "\u603B\u56FE\u5C42\u6570 1..5 (\u5FC5\u586B)" },
        { k: "ParamList", d: "\u56FA\u4EF6\u63A7\u4EF6\u53C2\u6570\u6570\u7EC4 (\u5FC5\u586B)" },
        { k: "IsPointerDial", d: "\u662F\u5426\u6307\u9488\u8868\u76D8 (0 | 1)" },
        { k: "IsHaveDynamic", d: "\u662F\u5426\u542B\u52A8\u6001 GIF (0 | 1)" },
        { k: "IsHaveMultiBg", d: "\u662F\u5426\u591A\u80CC\u666F\u5207\u6362 (0 | 1)" },
        { k: "IsHaveAppEntry", d: "\u662F\u5426\u542B\u5FEB\u6377\u5165\u53E3 (0 | 1)" },
        { k: "ChangeTimerPeriod", d: "GIF \u5E27\u95F4\u9694 ms (50..5000)" },
        { k: "ModuleName", d: "26 \u4E2A\u56FA\u4EF6\u767D\u540D\u5355\u6A21\u5757\u540D\u4E4B\u4E00" },
        { k: "Type", d: "\u8D44\u6E90\u7C7B\u578B (PNG | GIF | TXT | LAYER)" },
        { k: "LayerLocate", d: "\u6240\u5728\u56FE\u5C42 1..LayerNumSum (\u6307\u94883..5)" },
        { k: "ResNamePrefix", d: "\u7EAF ASCII \u8D34\u56FE\u524D\u7F00 (\u5982 ic_bg)" },
        { k: "PNG_FinalPoint_X", d: "PNG \u5DE6\u4E0A\u89D2 / \u6307\u9488\u5706\u5FC3 X" },
        { k: "PNG_FinalPoint_Y", d: "PNG \u5DE6\u4E0A\u89D2 / \u6307\u9488\u5706\u5FC3 Y" },
        { k: "DispPriority", d: "\u7ED8\u5236\u4F18\u5148\u7EA7 0..8 (\u7981\u6B62 >=9)" },
        { k: "DispMode", d: "\u663E\u793A\u6A21\u5F0F (\u56FA\u5B9A\u586B 1)" },
        { k: "Bg_Num", d: "MULTI_BG \u80CC\u666F\u6570\u91CF" },
        { k: "Step_IMGWidth_PX", d: "DATA_STEP \u5355\u6570\u5B57\u5BBD\u5EA6(px)" },
        { k: "Step_IMGInterval_PX", d: "DATA_STEP \u6570\u5B57\u95F4\u8DDD(px)" },
        { k: "Alignment", d: "DATA_STEP \u5BF9\u9F50\u65B9\u5F0F (0\u5DE6/1\u4E2D/2\u53F3)" },
        { k: "Rect_Left", d: "APP_ENTRY \u89E6\u63A7\u5DE6\u8FB9\u754C" },
        { k: "Rect_Top", d: "APP_ENTRY \u89E6\u63A7\u4E0A\u8FB9\u754C" },
        { k: "Rect_Right", d: "APP_ENTRY \u89E6\u63A7\u53F3\u8FB9\u754C" },
        { k: "Rect_Bottom", d: "APP_ENTRY \u89E6\u63A7\u4E0B\u8FB9\u754C" },
        { k: "PackageName", d: "APP_ENTRY \u76EE\u6807\u5305\u540D (\u5982 com.xtc.weichat)" },
        { k: "GIF_FinalRect_Left", d: "GIF \u5DE6\u8FB9\u754C (>=0)" },
        { k: "GIF_FinalRect_Top", d: "GIF \u4E0A\u8FB9\u754C (>=0)" },
        { k: "GIF_FinalRect_Right", d: `GIF \u53F3\u8FB9\u754C (<=${W})` },
        { k: "GIF_FinalRect_Bottom", d: `GIF \u4E0B\u8FB9\u754C (<=${H})` },
        { k: "BG", d: "\u56FA\u4EF6\u80CC\u666F\u6A21\u5757 (PNG/GIF)" },
        { k: "OTHER", d: "\u56FA\u4EF6\u901A\u7528\u8D34\u56FE/GIF/\u524D\u666F\u6A21\u5757" },
        { k: "MULTI_BG", d: "\u56FA\u4EF6\u591A\u80CC\u666F\u5207\u6362\u6A21\u5757" },
        { k: "TIME_HOUR_BIT1", d: "\u5C0F\u65F6\u5341\u4F4D\u6570\u5B57\u6A21\u5757" },
        { k: "TIME_HOUR_BIT0", d: "\u5C0F\u65F6\u4E2A\u4F4D\u6570\u5B57\u6A21\u5757" },
        { k: "TIME_SEPARATOR", d: "\u65F6\u95F4\u5192\u53F7\u5206\u9694\u7B26" },
        { k: "TIME_MINUTE_BIT1", d: "\u5206\u949F\u5341\u4F4D\u6570\u5B57\u6A21\u5757" },
        { k: "TIME_MINUTE_BIT0", d: "\u5206\u949F\u4E2A\u4F4D\u6570\u5B57\u6A21\u5757" },
        { k: "TIME_POINTER_HOUR", d: "\u6A21\u62DF\u65F6\u9488 (LayerLocate=3)" },
        { k: "TIME_POINTER_MINUTE", d: "\u6A21\u62DF\u5206\u9488 (LayerLocate=4)" },
        { k: "TIME_POINTER_SECOND", d: "\u6A21\u62DF\u79D2\u9488 (LayerLocate=5)" },
        { k: "DATE_MONTH_BIT1", d: "\u6708\u4EFD\u5341\u4F4D" },
        { k: "DATE_MONTH_BIT0", d: "\u6708\u4EFD\u4E2A\u4F4D" },
        { k: "DATE_SEPARATOR", d: "\u65E5\u671F\u5206\u9694\u7B26" },
        { k: "DATE_DAY_BIT1", d: "\u65E5\u671F\u5341\u4F4D" },
        { k: "DATE_DAY_BIT0", d: "\u65E5\u671F\u4E2A\u4F4D" },
        { k: "DATE_NUM", d: "\u5408\u5E76\u6570\u5B57\u65E5\u671F" },
        { k: "DATE_MON", d: "\u6708\u4EFD\u82F1\u6587\u7F29\u5199" },
        { k: "WEEK", d: "\u661F\u671F\u6A21\u5757 (0..6)" },
        { k: "BATTERY", d: "\u7535\u6C60\u56FE\u5F62\u6A21\u5757" },
        { k: "DATA_BATTERY", d: "\u7535\u6C60\u767E\u5206\u6BD4\u6570\u503C" },
        { k: "DATA_STEP", d: "\u6B65\u6570\u6570\u503C\u6A21\u5757" },
        { k: "STEP", d: "\u6B65\u6570\u56FE\u6807\u6A21\u5757" },
        { k: "CALORIE", d: "\u5361\u8DEF\u91CC\u6570\u503C" },
        { k: "DURATION", d: "\u8FD0\u52A8\u65F6\u957F" },
        { k: "APP_ENTRY", d: "\u6377\u5F84\u89E6\u63A7\u5165\u53E3 (PackageName)" }
      ];
      const LAYOUT_AC = [
        { k: "canvasWidth", d: "\u753B\u5E03\u5BBD\u5EA6 (240..480)" },
        { k: "canvasHeight", d: "\u753B\u5E03\u9AD8\u5EA6 (240..480)" },
        { k: "bgType", d: "\u5E95\u56FE\u6A21\u5F0F (solid|gradient|image)" },
        { k: "bgColor", d: "\u4E3B\u8272/\u6E10\u53D8\u8D77\u8272 HEX" },
        { k: "bgColor2", d: "\u6E10\u53D8\u7EC8\u8272 HEX" },
        { k: "gradientAngle", d: "\u6E10\u53D8\u89D2\u5EA6 0..360" },
        { k: "multiBg", d: "\u591A\u80CC\u666F\u70B9\u89E6\u5207\u6362 (true|false)" },
        { k: "widgets", d: "GUI \u63A7\u4EF6\u56FE\u5C42\u6570\u7EC4" },
        { k: "customGifs", d: "\u81EA\u5B9A\u4E49 GIF \u52A8\u56FE\u5B57\u5178" },
        { k: "customSprites", d: "\u81EA\u5B9A\u4E49 PNG \u5207\u56FE\u5B57\u5178" },
        { k: "rawParams", d: "\u9644\u52A0\u56FA\u4EF6 ParamList \u6570\u7EC4" },
        { k: "time_hhmm", d: "\u6570\u5B57\u65F6\u949F\u63A7\u4EF6" },
        { k: "analog_hands", d: "\u6A21\u62DF\u6307\u9488\u4E09\u9488\u63A7\u4EF6" },
        { k: "radial_ticks", d: "\u8F90\u5C04\u523B\u5EA6\u63A7\u4EF6" },
        { k: "shortcut", d: "\u5E94\u7528\u5FEB\u6377\u5165\u53E3\u63A7\u4EF6" },
        { k: "#FF6B4A", d: "Tovi \u6731\u7EA2\u4E3B\u8272" },
        { k: "#5AD5C0", d: "Tovi \u9752\u78A7\u8F85\u52A9\u8272" }
      ];
      const AC = sub === "layout" ? LAYOUT_AC : DIALCONF_AC;
      const q = String(prefix || "").toLowerCase();
      const matches = forceAll ? AC.slice(0, 12) : AC.filter((x) => x.k.toLowerCase().includes(q)).slice(0, 10);
      if (!matches.length) {
        this._hideAc();
        return;
      }
      this._acItems = matches;
      this._acIndex = 0;
      this._renderAc();
    }
    _renderAc() {
      const box = document.getElementById("diy-code-ac");
      if (!box) return;
      if (!this._acItems.length) {
        box.classList.add("hidden");
        return;
      }
      box.classList.remove("hidden");
      box.innerHTML = this._acItems.map((it, idx) => `
        <div class="diy-ac-row${idx === this._acIndex ? " active" : ""}" data-ac-i="${idx}">
          <span>${it.k}</span>
          <span class="diy-ac-desc">${it.d}</span>
        </div>
      `).join("");
      box.querySelectorAll("[data-ac-i]").forEach((row) => {
        row.addEventListener("mousedown", (ev) => {
          ev.preventDefault();
          const item = this._acItems[Number(row.dataset.acI)];
          if (item) this._insertAcItem(item);
        });
      });
    }
    _insertAcItem(item) {
      const editor = document.getElementById("diy-code-editor");
      const hl = document.getElementById("diy-code-hl");
      if (!editor || !item) return;
      const pos = editor.selectionStart || 0;
      const before = editor.value.slice(0, pos);
      const rep = before.replace(/[A-Za-z0-9_#]+$/, item.k);
      editor.value = rep + editor.value.slice(pos);
      editor.selectionStart = editor.selectionEnd = rep.length;
      if (hl) hl.innerHTML = this._highlightJson(editor.value) + "\n";
      this._hideAc();
      clearTimeout(this._codeDebounce);
      this._codeDebounce = setTimeout(() => this._applyCodeText(false), 180);
    }
    _hideAc() {
      this._acItems = [];
      const box = document.getElementById("diy-code-ac");
      if (box) box.classList.add("hidden");
    }
  }
  global.ToviDiyEditor = {
    create: function(opts) {
      return new DiyStudio(opts);
    }
  };
})(window);
