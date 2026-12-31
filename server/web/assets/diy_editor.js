(function (global) {
  "use strict";

  let W = 240;
  let H = 240;
  const VIEW_W = 360;
  let SCALE = VIEW_W / W; // 1.5x base

  const SWATCH_COLORS = [
    "#FFFFFF", "#E2E8F0", "#94A3B8", "#18181B",
    "#E8492A", "#F59E0B", "#10B981", "#06B6D4",
    "#3B82F6", "#8B5CF6", "#EC4899", "#0F172A"
  ];

  const WIDGET_CATALOG = [
    { type: "time_hhmm", label: "数字时钟", icon: "clock" },
    { type: "analog_hands", label: "指针三针", icon: "analog" },
    { type: "date", label: "日期", icon: "calendar" },
    { type: "week", label: "星期", icon: "text" },
    { type: "battery", label: "电量", icon: "battery" },
    { type: "step", label: "步数", icon: "steps" },
    { type: "shortcut", label: "快捷入口", icon: "shortcut" },
    { type: "text", label: "自定义文字", icon: "edit" },
    { type: "shape", label: "几何形状", icon: "shapes" },
    { type: "arc", label: "圆弧仪表", icon: "dial_ring" },
    { type: "line", label: "自由线段", icon: "nudge" },
    { type: "polygon", label: "多边形", icon: "sparkles" },
    { type: "radial_ticks", label: "辐射刻度", icon: "dial_ring" },
    { type: "sticker", label: "贴纸图片", icon: "image" },
    { type: "gif", label: "GIF动图", icon: "gif" },
    { type: "bezel", label: "刻度环", icon: "dial_ring" }
  ];

  const VALID_DIAL_MODULES = new Set([
    "OTHER", "BG", "MULTI_BG", "WEEK", "DATE_MONTH_BIT1", "DATE_MONTH_BIT0",
    "DATE_SEPARATOR", "DATE_DAY_BIT1", "DATE_DAY_BIT0", "DATE_NUM", "DATE_MON",
    "TIME_HOUR_BIT1", "TIME_HOUR_BIT0", "TIME_SEPARATOR", "TIME_MINUTE_BIT1",
    "TIME_MINUTE_BIT0", "TIME_POINTER_HOUR", "TIME_POINTER_MINUTE", "TIME_POINTER_SECOND",
    "DATA_STEP", "DATA_BATTERY", "STEP", "CALORIE", "DURATION", "BATTERY", "APP_ENTRY"
  ]);
  const VALID_DIAL_TYPES = new Set(["PNG", "GIF", "TXT", "LAYER"]);

  const SHORTCUT_LABELS = {
    wechat: "微聊",
    weather: "天气",
    sport: "运动",
    step: "计步",
    alarm: "闹钟",
    stopwatch: "秒表",
    album: "相册",
    setting: "设置",
    camera: "相机",
    phone: "电话"
  };

  const SINGLETON_TYPES = new Set(["time_hhmm", "analog_hands", "date", "week", "battery", "step"]);

  let uidCounter = 1;
  function nextId() {
    return "w_" + (uidCounter++);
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
        return { id, type, label: "数字时钟", visible: true, x: 46, y: 74, fontSize: 52, fontFamily: "sans", layoutMode: "inline", showColon: true, color: "#F8FAFC", accentColor: "#E8492A", colonColor: "#E8492A", letterSpacing: 0, lineGap: -4, stackOffsetX: 28, shadow: true };
      case "analog_hands":
        return { id, type, label: "指针三针", visible: true, cx: 120, cy: 120, radius: 94, handStyle: "dauphine", hourColor: "#FFFFFF", minuteColor: "#38BDF8", secondColor: "#E8492A", hubColor: "#141824", hourWidth: 8, minuteWidth: 5, showSecond: true };
      case "date":
        return { id, type, label: "日期", visible: true, x: 24, y: 196, fontSize: 15, fontFamily: "sans", format: "MM/DD", sepChar: "/", color: "#CBD5E1", sepColor: "#E8492A", letterSpacing: 0, shadow: true };
      case "week":
        return { id, type, label: "星期", visible: true, x: 162, y: 14, fontSize: 12, fontFamily: "sans", lang: "zh", pillStyle: "pill", color: "#F8FAFC", pillBg: "#1E293B" };
      case "battery":
        return { id, type, label: "电量", visible: true, x: 18, y: 16, width: 36, height: 14, style: "capsule", fillColor: "#34D399", lowColor: "#F05858", trackColor: "#475569" };
      case "step":
        return { id, type, label: "步数", visible: true, x: 142, y: 196, fontSize: 15, fontFamily: "sans", color: "#38BDF8", letterSpacing: 1, alignment: 1, shadow: true };
      case "shortcut":
        return { id, type, label: "快捷入口", visible: true, x: 184, y: 194, w: 44, h: 30, radius: 10, app: "wechat", labelText: "微聊", bgColor: "#E8492A", bgOpacity: 0.9, fgColor: "#FFFFFF" };
      case "text":
        return { id, type, label: "自定义文字", visible: true, x: 76, y: 34, text: "Tovi Studio", fontSize: 13, fontFamily: "sans", color: "#E2E8F0", opacity: 1.0, bgColor: "#1E293B", bgOpacity: 0, paddingX: 8, paddingY: 4, radius: 8, shadow: true };
      case "shape":
        return { id, type, label: "几何形状", visible: true, x: 34, y: 66, w: 172, h: 74, shapeType: "rect", radius: 16, fillColor: "#FFFFFF", fillOpacity: 0.12, strokeColor: "#94A3B8", strokeWidth: 1, opacity: 1.0 };
      case "bezel":
        return { id, type, label: "刻度环", visible: true, cx: 120, cy: 120, radius: 108, style: "ticks60", color: "#64748B", accentColor: "#E8492A", opacity: 1.0 };
      case "sticker":
        return { id, type, label: "贴纸图片", visible: true, x: 84, y: 84, w: 72, h: 72, opacity: 1.0, rotation: 0, imageBase64: "" };
      case "gif":
        return { id, type, label: "GIF动图", visible: true, x: 40, y: 40, w: 160, h: 160, moduleName: "OTHER", changeTimerPeriod: 120, dispPriority: 4, gifBase64: "", opacity: 1.0 };
      case "arc":
        return { id, type, label: "圆弧仪表", visible: true, cx: 120, cy: 120, radius: 94, startAngle: -90, endAngle: 120, strokeWidth: 8, color: "#FF6B4A", trackColor: "#1E293B", showTrack: true, cap: "round", opacity: 1.0 };
      case "line":
        return { id, type, label: "自由线段", visible: true, x: 40, y: 120, x2: 200, y2: 120, strokeWidth: 3, color: "#38BDF8", cap: "round", opacity: 1.0 };
      case "polygon":
        return { id, type, label: "多边形", visible: true, cx: 120, cy: 120, radius: 44, sides: 6, rotation: 0, fillColor: "#8B5CF6", fillOpacity: 0.28, strokeColor: "#C4B5FD", strokeWidth: 2, opacity: 1.0 };
      case "radial_ticks":
        return { id, type, label: "辐射刻度", visible: true, cx: 120, cy: 120, radius: 108, innerR: 96, count: 24, majorEvery: 6, strokeWidth: 2, majorWidth: 3, color: "#94A3B8", majorColor: "#FF6B4A", opacity: 1.0 };
      default:
        return { id, type, label: type, visible: true, x: 60, y: 60 };
    }
  }

  function fontCss(fam, px) {
    const f = fam === "mono"
      ? "ui-monospace, 'Cascadia Mono', Consolas, monospace"
      : (fam === "serif"
        ? "Georgia, 'Noto Serif SC', serif"
        : (fam === "rounded"
          ? "ui-rounded, 'Hiragino Maru Gothic ProN', 'PingFang SC', 'Noto Sans SC', sans-serif"
          : "'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', -apple-system, sans-serif"));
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
    if (!w) return { x: 0, y: 0, w: 40, h: 40, resizable: false, centered: false };
    switch (w.type) {
      case "analog_hands":
      case "bezel":
      case "arc":
      case "polygon":
      case "radial_ticks": {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2));
        const r = clamp(Number(w.radius || 100), 16, maxR);
        return { x: (w.cx ?? Math.round(W / 2)) - r, y: (w.cy ?? Math.round(H / 2)) - r, w: r * 2, h: r * 2, resizable: true, centered: true };
      }
      case "line": {
        const lx1 = Number(w.x || 0), ly1 = Number(w.y || 0);
        const lx2 = Number(w.x2 ?? (lx1 + 80)), ly2 = Number(w.y2 ?? ly1);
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
        const totalW = w.format === "DD" ? (adv + cw) : (adv * 3 + Math.round(fs * 0.42) + cw);
        return { x: w.x, y: w.y, w: totalW, h: ch, resizable: true, centered: false };
      }
      case "week": {
        const fs = Number(w.fontSize || 12);
        const h = Math.max(16, Math.round(fs * 1.65));
        const ww = Math.max(36, Math.round(fs * (w.lang === "zh" ? 3.0 : 3.4)));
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
      this.onNotify = (opts && opts.onNotify) || function () {};
      this.onSubmit = (opts && opts.onSubmit) || function () {};
      this.stickerCache = new Map();
      this.gifCache = new Map();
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
        name: "我的自由表盘",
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
      } catch (eDraft) {}
      this.selectedId = this.state.widgets[0] ? (this.state.widgets[Math.min(3, this.state.widgets.length - 1)].id) : null;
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
        hint.textContent = (cw === 240 && ch === 240)
          ? "240×240 标准实机坐标系 · 拖动移动 / 右下角圆点缩放 / 方向键微调 / 自动存草稿"
          : `${cw}×${ch} 大屏实验性坐标系（保持 4× 超采样质量）· 部分旧机型固件可能等比缩放或裁切`;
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
          bImg.onload = () => { this.bgImgObj = bImg; this.drawStage(); };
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
            im.onload = () => { this.stickerCache.set(w.id, im); this.drawStage(); };
            im.src = w.imageBase64;
          }
        } else if (w.type === "gif" && w.gifBase64) {
          const prevG = this.gifCache.get(w.id);
          if (!prevG || prevG.src !== w.gifBase64) {
            const gim = new Image();
            gim.onload = () => { this.gifCache.set(w.id, gim); this.drawStage(); };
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
          if (slimCopy.imageBase64 && slimCopy.imageBase64.length > 450000) slimCopy.imageBase64 = "";
          localStorage.setItem("tovi_diy_draft_v3", JSON.stringify(slimCopy));
        } catch (eSlim) {}
      }
    }

    nudgeSelected(dx, dy) {
      const w = this.getSelected();
      if (!w) return;
      if ("cx" in w) {
        w.cx = clamp((w.cx || W / 2) + dx, 20, W - 20);
        w.cy = clamp((w.cy || H / 2) + dy, 20, H - 20);
        this._setCoordBadge(`中心 ${w.cx},${w.cy}`);
      } else {
        const ox = w.x || 0, oy = w.y || 0;
        w.x = clamp(ox + dx, -40, W);
        w.y = clamp(oy + dy, -40, H);
        if (w.type === "line") {
          w.x2 = clamp((w.x2 ?? (ox + 80)) + (w.x - ox), -40, W + 20);
          w.y2 = clamp((w.y2 ?? oy) + (w.y - oy), -40, H + 20);
        }
        this._setCoordBadge(`X:${w.x} Y:${w.y}`);
      }
      this._pushHistory();
      this._renderInspector();
      this.drawStage();
    }

    loadLayout(layoutObj, nameStr) {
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
        name: nameStr || layoutObj.name || "二创表盘",
        canvasWidth: cw,
        canvasHeight: ch,
        bgType: layoutObj.bgType || "gradient",
        bgColor: layoutObj.bgColor || "#141824",
        bgColor2: layoutObj.bgColor2 || "#1E293B",
        gradientAngle: Number(layoutObj.gradientAngle ?? 145),
        imageBase64: layoutObj.imageBase64 || "",
        imageDim: Number(layoutObj.imageDim ?? 0.28),
        multiBg: !!layoutObj.multiBg,
        customSprites: (layoutObj.customSprites && typeof layoutObj.customSprites === "object") ? clone(layoutObj.customSprites) : {},
        customGifs: (layoutObj.customGifs && typeof layoutObj.customGifs === "object") ? clone(layoutObj.customGifs) : {},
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
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.onNotify("已导出表盘工程 JSON");
    }

    importJsonFile(file) {
      if (!file) return;
      const r = new FileReader();
      r.onload = (ev) => {
        try {
          const obj = JSON.parse(String(ev.target.result || "{}"));
          const lay = obj.layout && Array.isArray(obj.layout.widgets) ? obj.layout : obj;
          if (!lay || !Array.isArray(lay.widgets)) {
            this.onNotify("无效的表盘 JSON 工程文件");
            return;
          }
          this.loadLayout(lay, obj.name || "导入表盘");
          this.onNotify("已导入表盘工程");
        } catch (e) {
          this.onNotify("JSON 解析失败");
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
          this.onNotify(`表盘固件中「${ex.label || type}」仅支持添加 1 组，已为您选中现有图层`);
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
      // Small stagger if non-centered widget overlaps same origin
      const countSame = this.state.widgets.filter((w) => w.type === type).length;
      if (!("cx" in nw) && countSame > 0) {
        nw.x = clamp(nw.x + (countSame % 4) * 10, 8, Math.max(40, W - 50));
        nw.y = clamp(nw.y + (countSame % 4) * 10, 8, Math.max(40, H - 40));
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
      w.visible = (w.visible === false);
      this._pushHistory();
      this.renderAll();
    }

    duplicateWidget(id) {
      const w = this.state.widgets.find((x) => x.id === id);
      if (!w) return;
      if (SINGLETON_TYPES.has(w.type)) {
        this.onNotify(`固件规定「${w.label || w.type}」每个表盘仅能保留一组`);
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
      this.onNotify("已清空画布，可从左侧自由添加任意控件");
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
          this.clockTimer = setInterval(() => this.drawStage(), 1000);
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
          this.onNotify(this.aodPreview ? "息屏低功耗预览模式" : "退出息屏预览");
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
        this.state.name = e.target.value || "我的自由表盘";
      });

      document.getElementById("diy-create-btn").addEventListener("click", () => {
        this.onSubmit(this.buildPayload());
      });

      // Canvas pointer interaction (drag + resize + magnetic snap)
      const toWatchXY = (ev) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: (ev.clientX - rect.left) / (rect.width / W),
          y: (ev.clientY - rect.top) / (rect.height / H)
        };
      };

      this.canvas.addEventListener("pointerdown", (ev) => {
        const pt = toWatchXY(ev);
        // Check resize handle of current selected widget first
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
        // Hit-test topmost visible widget
        let hit = null;
        for (let i = this.state.widgets.length - 1; i >= 0; i--) {
          const w = this.state.widgets[i];
          if (w.visible === false) continue;
          const b = getWidgetBox(w);
          const pad = 4;
          if (pt.x >= b.x - pad && pt.x <= b.x + b.w + pad && pt.y >= b.y - pad && pt.y <= b.y + b.h + pad) {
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
            if (Math.abs(ncx - W / 2) <= 5) { ncx = Math.round(W / 2); this.snapGuides.x = ncx; }
            if (Math.abs(ncy - H / 2) <= 5) { ncy = Math.round(H / 2); this.snapGuides.y = ncy; }
            w.cx = clamp(ncx, 20, W - 20);
            w.cy = clamp(ncy, 20, H - 20);
            this._setCoordBadge(`圆心 (${w.cx}, ${w.cy})`);
          } else {
            let nx = Math.round(s.x + dx);
            let ny = Math.round(s.y + dy);
            const bw = this.drag.box.w;
            const bh = this.drag.box.h;
            const midX = nx + bw / 2;
            const midY = ny + bh / 2;
            if (Math.abs(midX - W / 2) <= 5) { nx = Math.round(W / 2 - bw / 2); this.snapGuides.x = Math.round(W / 2); }
            else if (Math.abs(nx - 12) <= 4) { nx = 12; this.snapGuides.x = 12; }
            else if (Math.abs(nx + bw - (W - 12)) <= 4) { nx = Math.round(W - 12 - bw); this.snapGuides.x = W - 12; }

            if (Math.abs(midY - H / 2) <= 5) { ny = Math.round(H / 2 - bh / 2); this.snapGuides.y = Math.round(H / 2); }
            else if (Math.abs(ny - 12) <= 4) { ny = 12; this.snapGuides.y = 12; }
            else if (Math.abs(ny + bh - (H - 12)) <= 4) { ny = Math.round(H - 12 - bh); this.snapGuides.y = H - 12; }

            w.x = clamp(nx, -40, W);
            w.y = clamp(ny, -40, H);
            if (w.type === "line") {
              w.x2 = clamp(Math.round(Number(s.x2 ?? (s.x + 80)) + (w.x - s.x)), -40, W + 20);
              w.y2 = clamp(Math.round(Number(s.y2 ?? s.y) + (w.y - s.y)), -40, H + 20);
            }
            this._setCoordBadge(`X:${w.x} Y:${w.y}`);
          }
          this.drawStage();
        } else if (this.drag.mode === "resize") {
          const delta = Math.round((dx + dy) * 0.5);
          const maxR = Math.floor(Math.min(W, H) / 2) - 2;
          if (w.type === "analog_hands") {
            w.radius = clamp((s.radius || 94) + delta, 36, maxR);
            this._setCoordBadge(`半径 ${w.radius}px`);
          } else if (w.type === "bezel" || w.type === "arc" || w.type === "polygon" || w.type === "radial_ticks") {
            w.radius = clamp((s.radius || 100) + delta, 16, maxR);
            this._setCoordBadge(`半径 ${w.radius}px`);
          } else if (w.type === "line") {
            w.x2 = clamp(Math.round((s.x2 ?? (s.x + 80)) + dx), -20, W + 20);
            w.y2 = clamp(Math.round((s.y2 ?? s.y) + dy), -20, H + 20);
            this._setCoordBadge(`终点 ${w.x2},${w.y2}`);
          } else if (w.type === "shape" || w.type === "sticker" || w.type === "shortcut" || w.type === "gif") {
            w.w = clamp(Math.round((s.w || 60) + dx), 16, W);
            w.h = clamp(Math.round((s.h || 40) + dy), 10, H);
            this._setCoordBadge(`${w.w}×${w.h}`);
          } else if (w.type === "battery") {
            w.width = clamp(Math.round((s.width || 36) + dx), 20, 120);
            w.height = clamp(Math.round((s.height || 14) + dy), 8, 40);
            this._setCoordBadge(`${w.width}×${w.height}`);
          } else if ("fontSize" in w) {
            w.fontSize = clamp((s.fontSize || 16) + Math.round(delta * 0.55), 10, 84);
            this._setCoordBadge(`字号 ${w.fontSize}px`);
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

      // Keyboard precision nudge when DIY tab is active and not typing
      document.addEventListener("keydown", (ev) => {
        const diyPane = document.getElementById("view-diy");
        if (!diyPane || diyPane.classList.contains("hidden")) return;
        const tag = (ev.target && ev.target.tagName || "").toUpperCase();
        if (["INPUT", "TEXTAREA", "MDUI-TEXT-FIELD"].includes(tag)) return;
        const w = this.getSelected();
        if (!w) return;
        const step = ev.shiftKey ? 5 : 1;
        if (ev.key === "ArrowLeft") { ev.preventDefault(); this.nudgeSelected(-step, 0); return; }
        else if (ev.key === "ArrowRight") { ev.preventDefault(); this.nudgeSelected(step, 0); return; }
        else if (ev.key === "ArrowUp") { ev.preventDefault(); this.nudgeSelected(0, -step); return; }
        else if (ev.key === "ArrowDown") { ev.preventDefault(); this.nudgeSelected(0, step); return; }
        else if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); this.deleteWidget(w.id); return; }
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
        this.layersHost.innerHTML = `<div class="diy-empty-tip">画布为空，点击上方控件开始搭建</div>`;
        return;
      }
      // Show top-most layer first
      const rev = [...this.state.widgets].reverse();
      this.layersHost.innerHTML = rev.map((w) => {
        const meta = WIDGET_CATALOG.find((c) => c.type === w.type) || { label: w.type, icon: "layers" };
        const sel = w.id === this.selectedId ? " active" : "";
        const hid = w.visible === false ? " muted" : "";
        const sub = w.type === "text" ? (w.text || "").slice(0, 10) : (w.type === "shortcut" ? (w.labelText || SHORTCUT_LABELS[w.app] || "") : "");
        return `
          <div class="diy-layer-row${sel}${hid}" data-layer-id="${w.id}">
            <span class="diy-layer-ic" data-icon="${meta.icon}"></span>
            <span class="diy-layer-name">${meta.label}${sub ? ` · ${sub}` : ""}</span>
            <div class="diy-layer-acts">
              <button type="button" class="diy-ic-mini" data-act="vis" title="显隐" data-icon="${w.visible === false ? "eye_off" : "eye"}"></button>
              <button type="button" class="diy-ic-mini" data-act="up" title="上移一层" data-icon="arrow_up"></button>
              <button type="button" class="diy-ic-mini" data-act="down" title="下移一层" data-icon="arrow_down"></button>
              <button type="button" class="diy-ic-mini" data-act="dup" title="复制" data-icon="duplicate"></button>
              <button type="button" class="diy-ic-mini danger" data-act="del" title="删除" data-icon="close"></button>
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
          <mdui-text-field class="diy-hex-inp" variant="outlined" label="自定义 HEX 色值" value="${val}" data-cp-hex="${key}" maxlength="7"></mdui-text-field>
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
      const w = this.getSelected();
      if (!w) {
        this.propHost.innerHTML = `<div class="diy-empty-tip">请在左侧图层或中央画布选中一个控件以调整精细参数，或切换到「画布与发布」调整背景。</div>`;
        return;
      }

      const parts = [];
      // Coordinates row
      if ("cx" in w) {
        parts.push(`
          <div class="diy-xy-grid">
            <mdui-text-field type="number" variant="outlined" label="圆心 X" value="${w.cx}" data-prop-num="cx"></mdui-text-field>
            <mdui-text-field type="number" variant="outlined" label="圆心 Y" value="${w.cy}" data-prop-num="cy"></mdui-text-field>
          </div>
        `);
      } else {
        parts.push(`
          <div class="diy-xy-grid">
            <mdui-text-field type="number" variant="outlined" label="位置 X" value="${w.x}" data-prop-num="x"></mdui-text-field>
            <mdui-text-field type="number" variant="outlined" label="位置 Y" value="${w.y}" data-prop-num="y"></mdui-text-field>
          </div>
        `);
      }

      if (w.type === "time_hhmm") {
        parts.push(this._selectHtml("layoutMode", "排布方式", w.layoutMode || "inline", [
          ["inline", "横排 HH:MM"],
          ["stacked", "上下叠放 HH / MM"],
          ["hour_only", "仅小时 HH（可独立摆放）"],
          ["minute_only", "仅分钟 MM（可独立摆放）"]
        ]));
        parts.push(this._selectHtml("fontFamily", "数字字体风格", w.fontFamily || "sans", [
          ["sans", "现代无衬线 (Inter/苹方)"],
          ["mono", "等宽机械数字"],
          ["serif", "优雅衬线"],
          ["rounded", "圆润黑体"]
        ]));
        parts.push(this._sliderHtml("fontSize", "字号大小", w.fontSize, 16, 82, 1, "px"));
        parts.push(this._sliderHtml("letterSpacing", "数字字距", w.letterSpacing || 0, -6, 14, 1, "px"));
        if (w.layoutMode === "stacked") {
          parts.push(this._sliderHtml("stackOffsetX", "下排水平偏移", w.stackOffsetX || 0, -40, 60, 1, "px"));
          parts.push(this._sliderHtml("lineGap", "上下行距", w.lineGap ?? -4, -18, 24, 1, "px"));
          parts.push(this._colorPickerHtml("accentColor", "分钟数字颜色", w.accentColor || w.color));
        } else if (w.layoutMode === "inline") {
          parts.push(this._switchHtml("showColon", "显示冒号分隔符 :", w.showColon !== false));
          if (w.showColon !== false) parts.push(this._colorPickerHtml("colonColor", "冒号颜色", w.colonColor || w.color));
        }
        parts.push(this._colorPickerHtml("color", "主数字颜色", w.color));
        parts.push(this._sliderHtml("strokeWidth", "文字描边粗细", w.strokeWidth || 0, 0, 4, 1, "px"));
        if ((w.strokeWidth || 0) > 0) parts.push(this._colorPickerHtml("strokeColor", "描边颜色", w.strokeColor || "#000000"));
        parts.push(this._switchHtml("shadow", "立体微投影", w.shadow !== false));
      } else if (w.type === "analog_hands") {
        const maxHandR = Math.max(36, Math.floor(Math.min(W, H) / 2) - 4);
        parts.push(this._selectHtml("handStyle", "表针造型", w.handStyle || "dauphine", [
          ["dauphine", "切面太妃针 (Dauphine)"],
          ["baton", "立体棒形针 (Baton)"],
          ["hollow", "镂空运动针 (Hollow)"],
          ["minimal", "极简细线针 (Minimal)"]
        ]));
        parts.push(this._sliderHtml("radius", "指针盘面半径", clamp(w.radius || 94, 24, maxHandR), 24, maxHandR, 1, "px"));
        parts.push(this._sliderHtml("hourWidth", "时针宽度", w.hourWidth || 8, 3, 14, 1, "px"));
        parts.push(this._sliderHtml("minuteWidth", "分针宽度", w.minuteWidth || 5, 2, 12, 1, "px"));
        parts.push(this._switchHtml("showSecond", "显示秒针", w.showSecond !== false));
        parts.push(this._colorPickerHtml("hourColor", "时针颜色", w.hourColor));
        parts.push(this._colorPickerHtml("minuteColor", "分针颜色", w.minuteColor));
        if (w.showSecond !== false) parts.push(this._colorPickerHtml("secondColor", "秒针颜色", w.secondColor));
        parts.push(this._colorPickerHtml("hubColor", "中轴盖帽色", w.hubColor || "#141824"));
      } else if (w.type === "date") {
        parts.push(this._selectHtml("format", "日期格式", w.format || "MM/DD", [
          ["MM/DD", "月 / 日（MM/DD）"],
          ["DD", "仅日期天数（DD）"]
        ]));
        if ((w.format || "MM/DD") !== "DD") {
          parts.push(this._selectHtml("sepChar", "分隔符", w.sepChar || "/", [
            ["/", "斜杠 /"],
            ["-", "短横 -"],
            [".", "圆点 ."]
          ]));
        }
        parts.push(this._sliderHtml("fontSize", "字号大小", w.fontSize || 15, 10, 34, 1, "px"));
        parts.push(this._colorPickerHtml("color", "日期数字色", w.color));
        if ((w.format || "MM/DD") !== "DD") parts.push(this._colorPickerHtml("sepColor", "分隔符配色", w.sepColor));
        parts.push(this._switchHtml("shadow", "立体微投影", w.shadow !== false));
      } else if (w.type === "week") {
        parts.push(this._selectHtml("lang", "语言格式", w.lang || "zh", [
          ["zh", "中文（周一..周日）"],
          ["en_short", "英文（MON..SUN）"]
        ]));
        parts.push(this._selectHtml("pillStyle", "背景胶囊样式", w.pillStyle || "pill", [
          ["pill", "实心圆角胶囊"],
          ["outline", "细线描边胶囊"],
          ["none", "无底色纯文字"]
        ]));
        parts.push(this._sliderHtml("fontSize", "字号大小", w.fontSize || 12, 9, 24, 1, "px"));
        parts.push(this._colorPickerHtml("color", "文字颜色", w.color));
        if ((w.pillStyle || "pill") === "pill") parts.push(this._colorPickerHtml("pillBg", "胶囊底色", w.pillBg));
      } else if (w.type === "battery") {
        parts.push(this._selectHtml("style", "电量样式", w.style || "capsule", [
          ["capsule", "经典电池胶囊"],
          ["bar", "扁平进度条"],
          ["segments", "5 格能量块"]
        ]));
        parts.push(this._sliderHtml("width", "宽度", w.width || 36, 20, 120, 1, "px"));
        parts.push(this._sliderHtml("height", "高度", w.height || 14, 8, 40, 1, "px"));
        parts.push(this._colorPickerHtml("fillColor", "充足电量颜色", w.fillColor));
        parts.push(this._colorPickerHtml("lowColor", "低电量预警色", w.lowColor || "#F05858"));
        parts.push(this._colorPickerHtml("trackColor", "底槽颜色", w.trackColor));
      } else if (w.type === "step") {
        parts.push(this._selectHtml("fontFamily", "字体风格", w.fontFamily || "sans", [
          ["sans", "现代无衬线"],
          ["mono", "等宽数字"],
          ["serif", "优雅衬线"]
        ]));
        parts.push(this._selectHtml("alignment", "固件对齐方式 (Alignment)", String(w.alignment ?? 1), [
          ["0", "左对齐 (0)"],
          ["1", "居中对齐 (1)"],
          ["2", "右对齐 (2)"]
        ]));
        parts.push(this._sliderHtml("fontSize", "字号大小", w.fontSize || 15, 10, 36, 1, "px"));
        parts.push(this._sliderHtml("letterSpacing", "数字间距", w.letterSpacing ?? 1, -4, 10, 1, "px"));
        parts.push(this._colorPickerHtml("color", "步数文字色", w.color));
        parts.push(this._switchHtml("shadow", "立体微投影", w.shadow !== false));
      } else if (w.type === "shortcut") {
        parts.push(this._selectHtml("app", "点击打开手表应用", w.app || "wechat", [
          ["wechat", "微聊"],
          ["weather", "天气"],
          ["sport", "运动"],
          ["step", "运动计步"],
          ["alarm", "闹钟"],
          ["stopwatch", "秒表"],
          ["album", "相册"],
          ["setting", "系统设置"],
          ["camera", "相机"],
          ["phone", "电话"]
        ]));
        parts.push(`<mdui-text-field variant="outlined" label="按钮文字" value="${w.labelText || w.label || "微聊"}" maxlength="6" data-prop-text="labelText"></mdui-text-field>`);
        parts.push(this._sliderHtml("w", "按钮宽度", w.w || 44, 24, 140, 1, "px"));
        parts.push(this._sliderHtml("h", "按钮高度", w.h || 30, 20, 72, 1, "px"));
        parts.push(this._sliderHtml("radius", "圆角弧度", w.radius ?? 10, 0, 36, 1, "px"));
        parts.push(this._colorPickerHtml("bgColor", "按钮底色", w.bgColor));
        parts.push(this._colorPickerHtml("fgColor", "文字颜色", w.fgColor));
      } else if (w.type === "text") {
        parts.push(`<mdui-text-field variant="outlined" label="文本内容（支持中文）" value="${(w.text || "").replace(/"/g, "&quot;")}" maxlength="32" data-prop-text="text"></mdui-text-field>`);
        parts.push(this._selectHtml("fontFamily", "字体风格", w.fontFamily || "sans", [
          ["sans", "现代黑体"],
          ["mono", "等宽代码体"],
          ["serif", "衬线体"]
        ]));
        parts.push(this._sliderHtml("fontSize", "字号大小", w.fontSize || 14, 9, 44, 1, "px"));
        parts.push(this._sliderHtml("opacity", "不透明度", Math.round((w.opacity ?? 1) * 100), 10, 100, 5, "%"));
        parts.push(this._colorPickerHtml("color", "文字颜色", w.color));
        parts.push(this._sliderHtml("bgOpacity", "底框背景透明度", Math.round((w.bgOpacity || 0) * 100), 0, 100, 5, "%"));
        if ((w.bgOpacity || 0) > 0) parts.push(this._colorPickerHtml("bgColor", "底框背景色", w.bgColor || "#1E293B"));
      } else if (w.type === "shape") {
        parts.push(this._selectHtml("shapeType", "几何图形", w.shapeType || "rect", [
          ["rect", "圆角矩形 / 卡片"],
          ["circle", "实心圆 / 椭圆"],
          ["ring", "描边圆环"],
          ["line", "水平分隔线"]
        ]));
        const maxDim = Math.max(W, H);
        const maxRad = Math.max(32, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("w", "宽度", w.w || 120, 8, W, 2, "px"));
        parts.push(this._sliderHtml("h", "高度", w.h || 60, 4, H, 2, "px"));
        if ((w.shapeType || "rect") === "rect") {
          parts.push(this._sliderHtml("radius", "圆角半径", w.radius ?? 14, 0, Math.round(maxDim / 4), 1, "px"));
        }
        parts.push(this._sliderHtml("fillOpacity", "填充不透明度", Math.round((w.fillOpacity ?? 0.16) * 100), 0, 100, 5, "%"));
        parts.push(this._colorPickerHtml("fillColor", "填充颜色", w.fillColor));
        parts.push(this._sliderHtml("strokeWidth", "边框粗细", w.strokeWidth || 0, 0, 12, 1, "px"));
        if ((w.strokeWidth || 0) > 0 || w.shapeType === "ring") {
          parts.push(this._colorPickerHtml("strokeColor", "边框颜色", w.strokeColor));
        }
      } else if (w.type === "bezel") {
        const maxRad = Math.max(32, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._selectHtml("style", "刻度风格", w.style || "ticks60", [
          ["ticks60", "60 格精密刻度"],
          ["ticks12", "12 格极简刻度"],
          ["dots12", "12 点立体圆点"],
          ["numbers12", "1-12 经典数字"],
          ["ring", "双线同心圆环"]
        ]));
        parts.push(this._sliderHtml("radius", "刻度半径", clamp(w.radius || 108, 30, maxRad), 30, maxRad, 1, "px"));
        parts.push(this._sliderHtml("opacity", "透明度", Math.round((w.opacity ?? 1) * 100), 10, 100, 5, "%"));
        parts.push(this._colorPickerHtml("color", "常规刻度色", w.color));
        parts.push(this._colorPickerHtml("accentColor", "主点缀刻度色", w.accentColor));
      } else if (w.type === "arc") {
        const maxRad = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("radius", "圆弧半径", clamp(w.radius || 94, 16, maxRad), 16, maxRad, 1, "px"));
        parts.push(this._sliderHtml("startAngle", "起始角度", w.startAngle ?? -90, -180, 360, 5, "°"));
        parts.push(this._sliderHtml("endAngle", "结束角度", w.endAngle ?? 120, -180, 360, 5, "°"));
        parts.push(this._sliderHtml("strokeWidth", "线宽粗细", w.strokeWidth || 8, 2, 28, 1, "px"));
        parts.push(this._selectHtml("cap", "端点造型", w.cap || "round", [
          ["round", "圆角端点"],
          ["butt", "平直端点"]
        ]));
        parts.push(this._switchHtml("showTrack", "显示底层轨道环", w.showTrack !== false));
        parts.push(this._colorPickerHtml("color", "圆弧主色", w.color || "#FF6B4A"));
        if (w.showTrack !== false) {
          parts.push(this._colorPickerHtml("trackColor", "轨道底色", w.trackColor || "#1E293B"));
          parts.push(this._sliderHtml("trackOpacity", "轨道底环透明度", Math.round((w.trackOpacity ?? 0.35) * 100), 5, 100, 5, "%"));
        }
        parts.push(this._sliderHtml("opacity", "不透明度", Math.round((w.opacity ?? 1) * 100), 10, 100, 5, "%"));
      } else if (w.type === "line") {
        parts.push(`
          <div class="diy-xy-grid">
            <mdui-text-field type="number" variant="outlined" label="终点 X2" value="${w.x2 ?? Math.max(60, W - 40)}" data-prop-num="x2"></mdui-text-field>
            <mdui-text-field type="number" variant="outlined" label="终点 Y2" value="${w.y2 ?? Math.round(H / 2)}" data-prop-num="y2"></mdui-text-field>
          </div>
        `);
        parts.push(this._sliderHtml("strokeWidth", "线段粗细", w.strokeWidth || 3, 1, 24, 1, "px"));
        parts.push(this._selectHtml("cap", "端点样式", w.cap || "round", [
          ["round", "圆头"],
          ["butt", "平头"]
        ]));
        parts.push(this._colorPickerHtml("color", "线段颜色", w.color || "#38BDF8"));
        parts.push(this._sliderHtml("opacity", "不透明度", Math.round((w.opacity ?? 1) * 100), 10, 100, 5, "%"));
      } else if (w.type === "polygon") {
        const maxRad = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("sides", "边数", w.sides || 6, 3, 24, 1, ""));
        parts.push(this._sliderHtml("radius", "外接半径", clamp(w.radius || 44, 6, maxRad), 6, maxRad, 1, "px"));
        parts.push(this._sliderHtml("rotation", "旋转角度", w.rotation || 0, -180, 180, 5, "°"));
        parts.push(this._sliderHtml("fillOpacity", "填充不透明度", Math.round((w.fillOpacity ?? 0.28) * 100), 0, 100, 5, "%"));
        parts.push(this._colorPickerHtml("fillColor", "填充颜色", w.fillColor || "#8B5CF6"));
        parts.push(this._sliderHtml("strokeWidth", "描边宽度", w.strokeWidth ?? 2, 0, 16, 1, "px"));
        parts.push(this._colorPickerHtml("strokeColor", "描边颜色", w.strokeColor || "#C4B5FD"));
      } else if (w.type === "radial_ticks") {
        const maxRad = Math.max(28, Math.floor(Math.min(W, H) / 2) - 2);
        parts.push(this._sliderHtml("radius", "外圈半径", clamp(w.radius || 108, 24, maxRad), 24, maxRad, 1, "px"));
        parts.push(this._sliderHtml("innerR", "内圈半径", clamp(w.innerR || 96, 8, maxRad - 4), 8, maxRad - 4, 1, "px"));
        parts.push(this._sliderHtml("count", "总刻度数量", w.count || 24, 4, 120, 2, ""));
        parts.push(this._sliderHtml("majorEvery", "主刻度间隔", w.majorEvery || 6, 1, 30, 1, ""));
        parts.push(this._sliderHtml("strokeWidth", "次刻度线宽", w.strokeWidth || 2, 1, 10, 1, "px"));
        parts.push(this._sliderHtml("majorWidth", "主刻度线宽", w.majorWidth || 3, 1, 16, 1, "px"));
        parts.push(this._colorPickerHtml("color", "常规刻度色", w.color || "#94A3B8"));
        parts.push(this._colorPickerHtml("majorColor", "主刻度高亮色", w.majorColor || "#FF6B4A"));
      } else if (w.type === "sticker") {
        parts.push(`
          <input type="file" id="diy-sticker-raw" class="sr-file-input" accept="image/*" />
          <div id="diy-sticker-drop" class="md3-dropzone" style="padding:12px;">
            <span data-icon="image" data-icon-size="24"></span>
            <div style="font-size:12px;font-weight:600;">${w.imageBase64 ? "点击更换透明贴纸图片" : "点击上传透明 PNG / 贴纸图"}</div>
          </div>
        `);
        parts.push(this._sliderHtml("w", "宽度", w.w || 72, 12, W, 2, "px"));
        parts.push(this._sliderHtml("h", "高度", w.h || 72, 12, H, 2, "px"));
        parts.push(this._sliderHtml("rotation", "旋转角度", w.rotation || 0, -180, 180, 5, "°"));
        parts.push(this._sliderHtml("opacity", "不透明度", Math.round((w.opacity ?? 1) * 100), 10, 100, 5, "%"));
      } else if (w.type === "gif") {
        parts.push(`
          <input type="file" id="diy-gif-raw" class="sr-file-input" accept="image/gif,.gif" />
          <div id="diy-gif-drop" class="md3-dropzone" style="padding:12px;">
            <span data-icon="gif" data-icon-size="24"></span>
            <div style="font-size:12px;font-weight:600;">${w.gifBase64 ? "已加载 GIF 动图（点击更换）" : "点击上传 GIF 动图（<=600KB / <=40帧）"}</div>
          </div>
        `);
        parts.push(this._selectHtml("moduleName", "固件模块位 (ModuleName)", w.moduleName || "OTHER", [
          ["OTHER", "OTHER（前置动图图层）"],
          ["BG", "BG（动态背景图层）"]
        ]));
        parts.push(this._sliderHtml("w", "GIF 矩形宽度", w.w || 160, 16, W, 2, "px"));
        parts.push(this._sliderHtml("h", "GIF 矩形高度", w.h || 160, 16, H, 2, "px"));
        parts.push(this._sliderHtml("changeTimerPeriod", "帧间隔 (ChangeTimerPeriod)", w.changeTimerPeriod || 120, 50, 5000, 10, "ms"));
        parts.push(this._sliderHtml("dispPriority", "绘制优先级 (DispPriority)", w.dispPriority ?? 4, 0, 8, 1, ""));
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
          w[k] = (k === "opacity" || k === "fillOpacity" || k === "bgOpacity" || k === "trackOpacity") ? v / 100 : v;
          const lbl = el.parentElement.querySelector(".diy-prop-lbl b");
          const unitMap = {
            rotation: "°", startAngle: "°", endAngle: "°",
            opacity: "%", fillOpacity: "%", bgOpacity: "%", trackOpacity: "%",
            sides: "", count: "", majorEvery: "", dispPriority: "",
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
            this.onNotify("GIF 文件超出 600KB 手表 OOM 安全上限，请压缩后再试");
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
              this.onNotify(`已加载 GIF (${Math.max(1, Math.round(file.size / 1024))}KB)`);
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
          <div class="diy-prop-lbl"><span>底图模式</span></div>
          <mdui-segmented-button-group id="diy-bg-mode-seg" selects="single" value="${s.bgType}" full-width>
            <mdui-segmented-button value="solid">纯色</mdui-segmented-button>
            <mdui-segmented-button value="gradient">双色渐变</mdui-segmented-button>
            <mdui-segmented-button value="image">自定义图片</mdui-segmented-button>
          </mdui-segmented-button-group>
        </div>
      `);

      if (s.bgType === "solid" || s.bgType === "gradient") {
        parts.push(this._bgColorHtml("bgColor", s.bgType === "solid" ? "背景主色" : "渐变起始色", s.bgColor));
      }
      if (s.bgType === "gradient") {
        parts.push(this._bgColorHtml("bgColor2", "渐变结束色", s.bgColor2));
        parts.push(`
          <div class="diy-prop-group">
            <div class="diy-prop-lbl"><span>渐变角度</span><b>${s.gradientAngle}°</b></div>
            <mdui-slider min="0" max="360" step="5" value="${s.gradientAngle}" id="diy-bg-angle"></mdui-slider>
          </div>
        `);
      }
      if (s.bgType === "image") {
        parts.push(`
          <input type="file" id="diy-bg-raw" class="sr-file-input" accept="image/*" />
          <div id="diy-bg-drop" class="md3-dropzone" style="padding:14px;">
            <span data-icon="image" data-icon-size="28"></span>
            <div style="font-size:13px;font-weight:600;">${s.imageBase64 ? "已加载背景图（点击更换）" : "点击或拖拽背景图片 (240×240 自动裁切)"}</div>
          </div>
          <div class="diy-prop-group">
            <div class="diy-prop-lbl"><span>暗角压暗强度（提升读时清晰度）</span><b>${Math.round(s.imageDim * 100)}%</b></div>
            <mdui-slider min="0" max="80" step="5" value="${Math.round(s.imageDim * 100)}" id="diy-bg-dim"></mdui-slider>
          </div>
        `);
      } else {
        parts.push(`
          <div class="diy-sw-row">
            <span>启用多背景点触切换（3 组色调）</span>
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
          angSl.parentElement.querySelector("b").textContent = s.gradientAngle + "°";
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
          <mdui-text-field variant="outlined" label="HEX 色值" value="${val}" data-bgcp-hex="${key}" maxlength="7"></mdui-text-field>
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

      // 1. Background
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
        const rad = ((s.gradientAngle || 145) * Math.PI) / 180;
        const ux = Math.sin(rad), uy = -Math.cos(rad);
        const cx0 = W / 2, cy0 = H / 2, halfSpan = Math.max(W, H) / 2;
        const grad = ctx.createLinearGradient(cx0 - ux * halfSpan, cy0 - uy * halfSpan, cx0 + ux * halfSpan, cy0 + uy * halfSpan);
        grad.addColorStop(0, s.bgColor || "#141824");
        grad.addColorStop(1, s.bgColor2 || "#1E293B");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Optional subtle 24px alignment grid
      if (this.showGrid) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 0.7;
        for (let g = 24; g < W; g += 24) {
          ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, H); ctx.stroke();
        }
        for (let g = 24; g < H; g += 24) {
          ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(W, g); ctx.stroke();
        }
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
        ctx.restore();
      }

      const now = this.liveClock ? new Date() : null;
      const hh = now ? String(now.getHours()).padStart(2, "0") : "10";
      const mm = now ? String(now.getMinutes()).padStart(2, "0") : "09";
      const ss = now ? now.getSeconds() : 25;
      const mo = now ? String(now.getMonth() + 1).padStart(2, "0") : "12";
      const da = now ? String(now.getDate()).padStart(2, "0") : "12";
      const wdIdx = now ? now.getDay() : 5;

      // 2. Render each visible widget in stack order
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

      // 3. Snap guides during drag
      if (this.snapGuides.x !== null) {
        ctx.save();
        ctx.strokeStyle = "#E8492A";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(this.snapGuides.x, 0); ctx.lineTo(this.snapGuides.x, H); ctx.stroke();
        ctx.restore();
      }
      if (this.snapGuides.y !== null) {
        ctx.save();
        ctx.strokeStyle = "#E8492A";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(0, this.snapGuides.y); ctx.lineTo(W, this.snapGuides.y); ctx.stroke();
        ctx.restore();
      }

      // 4. Selection bounding box + corner handle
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
      ctx.save();
      const op = clamp(Number(w.opacity ?? 1.0), 0.05, 1.0);
      ctx.globalAlpha = op;

      if (w.type === "bezel") {
        const cx = w.cx || 120, cy = w.cy || 120, r = w.radius || 108;
        const st = w.style || "ticks60";
        const col = w.color || "#64748B", acc = w.accentColor || "#E8492A";
        if (st === "ring") {
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = acc; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2); ctx.stroke();
        } else if (st === "dots12") {
          for (let i = 0; i < 12; i++) {
            const rad = (i * 30 * Math.PI) / 180;
            const card = i % 3 === 0;
            ctx.fillStyle = card ? acc : col;
            ctx.beginPath(); ctx.arc(cx + r * Math.sin(rad), cy - r * Math.cos(rad), card ? 3.5 : 2, 0, Math.PI * 2); ctx.fill();
          }
        } else if (st === "numbers12") {
          ctx.font = fontCss("sans", Math.max(9, Math.round(r * 0.14)));
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          for (let i = 1; i <= 12; i++) {
            const rad = (i * 30 * Math.PI) / 180;
            ctx.fillStyle = [12, 3, 6, 9].includes(i) ? acc : col;
            ctx.fillText(String(i), cx + r * 0.88 * Math.sin(rad), cy - r * 0.88 * Math.cos(rad));
          }
        } else {
          const steps = st === "ticks12" ? 12 : 60;
          for (let i = 0; i < steps; i++) {
            const deg = steps === 12 ? i * 30 : i * 6;
            const rad = (deg * Math.PI) / 180;
            const isMaj = steps === 12 || i % 5 === 0;
            const isCard = steps === 12 ? (i % 3 === 0) : (i % 15 === 0);
            const rIn = r - (isCard ? 12 : (isMaj ? 8 : 5));
            ctx.strokeStyle = isCard ? acc : col;
            ctx.lineWidth = isCard ? 2.6 : (isMaj ? 1.8 : 1);
            ctx.beginPath();
            ctx.moveTo(cx + rIn * Math.sin(rad), cy - rIn * Math.cos(rad));
            ctx.lineTo(cx + r * Math.sin(rad), cy - r * Math.cos(rad));
            ctx.stroke();
          }
        }
      } else if (w.type === "shape") {
        const st = w.shapeType || "rect";
        ctx.fillStyle = hexAlpha(w.fillColor || "#FFFFFF", w.fillOpacity ?? 0.16);
        ctx.strokeStyle = w.strokeColor || "#94A3B8";
        ctx.lineWidth = Number(w.strokeWidth || 0);
        if (st === "circle") {
          ctx.beginPath();
          ctx.ellipse(w.x + w.w / 2, w.y + w.h / 2, w.w / 2, w.h / 2, 0, 0, Math.PI * 2);
          if ((w.fillOpacity ?? 0.16) > 0) ctx.fill();
          if (w.strokeWidth > 0) ctx.stroke();
        } else if (st === "ring") {
          ctx.lineWidth = Math.max(2, w.strokeWidth || 3);
          ctx.beginPath();
          ctx.ellipse(w.x + w.w / 2, w.y + w.h / 2, w.w / 2, w.h / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (st === "line") {
          ctx.strokeStyle = w.fillColor || "#FFFFFF";
          ctx.lineWidth = Math.max(1.5, w.strokeWidth || 2);
          ctx.beginPath(); ctx.moveTo(w.x, w.y + w.h / 2); ctx.lineTo(w.x + w.w, w.y + w.h / 2); ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, w.w, w.h, clamp(w.radius ?? 14, 0, Math.min(w.w, w.h) / 2));
          if ((w.fillOpacity ?? 0.16) > 0) ctx.fill();
          if (w.strokeWidth > 0) ctx.stroke();
        }
      } else if (w.type === "arc") {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        const cx = w.cx ?? Math.round(W / 2), cy = w.cy ?? Math.round(H / 2), r = clamp(Number(w.radius || 94), 16, maxR);
        const sw = clamp(Number(w.strokeWidth || 8), 1, 28);
        ctx.lineCap = w.cap === "butt" ? "butt" : "round";
        ctx.lineWidth = sw;
        if (w.showTrack !== false) {
          ctx.strokeStyle = hexAlpha(w.trackColor || "#1E293B", w.trackOpacity ?? 0.35);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        const sa = ((Number(w.startAngle ?? -90) - 90) * Math.PI) / 180;
        const ea = ((Number(w.endAngle ?? 120) - 90) * Math.PI) / 180;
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
        ctx.lineTo(Number(w.x2 ?? (Number(w.x || 0) + 80)), Number(w.y2 ?? Number(w.y || 0)));
        ctx.stroke();
      } else if (w.type === "polygon") {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        const cx = w.cx ?? Math.round(W / 2), cy = w.cy ?? Math.round(H / 2), r = clamp(Number(w.radius || 44), 6, maxR);
        const sides = clamp(Number(w.sides || 6), 3, 24);
        const rot = ((Number(w.rotation || 0) - 90) * Math.PI) / 180;
        ctx.beginPath();
        if (Array.isArray(w.points) && w.points.length >= 3) {
          w.points.forEach((pt, idx) => {
            const px = Array.isArray(pt) ? pt[0] : (pt.x || 0);
            const py = Array.isArray(pt) ? pt[1] : (pt.y || 0);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
        } else {
          for (let i = 0; i < sides; i++) {
            const ang = rot + (i * 2 * Math.PI) / sides;
            const px = cx + r * Math.cos(ang), py = cy + r * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        if ((w.fillOpacity ?? 0.28) > 0) {
          ctx.fillStyle = hexAlpha(w.fillColor || "#8B5CF6", w.fillOpacity ?? 0.28);
          ctx.fill();
        }
        if ((w.strokeWidth ?? 2) > 0) {
          ctx.strokeStyle = w.strokeColor || "#C4B5FD";
          ctx.lineWidth = Number(w.strokeWidth ?? 2);
          ctx.stroke();
        }
      } else if (w.type === "radial_ticks") {
        const maxR = Math.max(24, Math.floor(Math.min(W, H) / 2) - 2);
        const cx = w.cx ?? Math.round(W / 2), cy = w.cy ?? Math.round(H / 2);
        const rOut = clamp(Number(w.radius || 108), 24, maxR);
        const rIn = clamp(Number(w.innerR || (rOut - 12)), 4, rOut - 2);
        const tLen = rOut - rIn;
        const cnt = clamp(Number(w.count || 24), 4, 120);
        const majEv = Math.max(1, Number(w.majorEvery || 6));
        for (let i = 0; i < cnt; i++) {
          const ang = ((i * 360) / cnt) * (Math.PI / 180);
          const isMaj = i % majEv === 0;
          const rCur = Math.max(4, rOut - tLen * (isMaj ? 1.35 : 1.0));
          ctx.strokeStyle = isMaj ? (w.majorColor || "#FF6B4A") : (w.color || "#94A3B8");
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
          ctx.rotate(((w.rotation || 0) * Math.PI) / 180);
          ctx.drawImage(img, -w.w / 2, -w.h / 2, w.w, w.h);
        } else {
          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(w.x, w.y, w.w, w.h);
          ctx.font = fontCss("sans", 11);
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("传贴纸", w.x + w.w / 2, w.y + w.h / 2);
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
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("传 GIF 动图", w.x + w.w / 2, w.y + w.h / 2);
        }
      } else if (w.type === "text") {
        const fs = Number(w.fontSize || 14);
        ctx.font = fontCss(w.fontFamily, fs);
        const txt = w.text || "Tovi";
        const mw = ctx.measureText(txt).width;
        if ((w.bgOpacity || 0) > 0) {
          ctx.fillStyle = hexAlpha(w.bgColor || "#1E293B", w.bgOpacity);
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, mw + 16, fs * 1.35 + 8, w.radius ?? 8);
          ctx.fill();
          ctx.fillStyle = w.color || "#E2E8F0";
          ctx.textBaseline = "top";
          ctx.fillText(txt, w.x + 8, w.y + 5);
        } else {
          if (w.shadow !== false) { ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1; }
          ctx.fillStyle = w.color || "#E2E8F0";
          ctx.textBaseline = "top";
          ctx.fillText(txt, w.x, w.y);
        }
      } else if (w.type === "time_hhmm") {
        const fs = Number(w.fontSize || 48);
        const cw = Math.round(fs * 0.64);
        const ch = Math.round(fs * 1.18);
        const adv = Math.round(fs * 0.58) + Number(w.letterSpacing || 0);
        if (w.shadow !== false) { ctx.shadowColor = "rgba(0,0,0,0.42)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1; }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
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
          const y2 = w.y + ch + Number(w.lineGap ?? -4);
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
            const colW = Math.max(6, Math.round(fs * 0.30));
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
        if (w.shadow !== false) { ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 2; }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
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
        const ww = Math.max(36, Math.round(fs * (w.lang === "zh" ? 3.0 : 3.4)));
        const labels = w.lang === "zh" ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] : ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
        if ((w.pillStyle || "pill") === "pill") {
          ctx.fillStyle = w.pillBg || "#1E293B";
          ctx.beginPath(); ctx.roundRect(w.x, w.y, ww, h, h / 2); ctx.fill();
        } else if (w.pillStyle === "outline") {
          ctx.strokeStyle = w.color || "#F8FAFC"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.roundRect(w.x, w.y, ww, h, h / 2); ctx.stroke();
        }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.fillStyle = w.color || "#F8FAFC";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(labels[clk.wdIdx], w.x + ww / 2, w.y + h / 2 + 0.5);
      } else if (w.type === "battery") {
        const bw = Number(w.width || 36), bh = Number(w.height || 14);
        const st = w.style || "capsule";
        const fcol = w.fillColor || "#34D399", tcol = w.trackColor || "#475569";
        if (st === "bar") {
          ctx.fillStyle = tcol; ctx.beginPath(); ctx.roundRect(w.x, w.y, bw, bh, bh / 2); ctx.fill();
          ctx.fillStyle = fcol; ctx.beginPath(); ctx.roundRect(w.x, w.y, bw * 0.85, bh, bh / 2); ctx.fill();
        } else if (st === "segments") {
          const gap = Math.max(2, Math.round(bw / 18));
          const sw = (bw - gap * 4) / 5;
          for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i < 4 ? fcol : tcol;
            ctx.beginPath(); ctx.roundRect(w.x + i * (sw + gap), w.y, sw, bh, Math.max(2, bh / 4)); ctx.fill();
          }
        } else {
          ctx.fillStyle = tcol;
          ctx.beginPath(); ctx.roundRect(w.x, w.y, bw - 4, bh, Math.max(2, bh / 3)); ctx.fill();
          ctx.fillRect(w.x + bw - 3, w.y + bh * 0.28, 3, bh * 0.44);
          ctx.fillStyle = fcol;
          const pad = Math.max(1.5, bh * 0.14);
          ctx.beginPath(); ctx.roundRect(w.x + pad, w.y + pad, (bw - 4 - pad * 2) * 0.85, bh - pad * 2, Math.max(1, bh / 4)); ctx.fill();
        }
      } else if (w.type === "step") {
        const fs = Number(w.fontSize || 15);
        const cw = Math.max(8, Math.round(fs * 0.68));
        const ch = Math.max(12, Math.round(fs * 1.25));
        const lsp = Number(w.letterSpacing ?? 1);
        if (w.shadow !== false) { ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 2; }
        ctx.font = fontCss(w.fontFamily, fs);
        ctx.fillStyle = w.color || "#38BDF8";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        "6842".split("").forEach((chD, i) => {
          ctx.fillText(chD, w.x + i * (cw + lsp) + cw / 2, w.y + ch / 2);
        });
      } else if (w.type === "shortcut") {
        ctx.fillStyle = hexAlpha(w.bgColor || "#E8492A", w.bgOpacity ?? 0.9);
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, clamp(w.radius ?? 10, 0, Math.min(w.w, w.h) / 2));
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1;
        ctx.stroke();
        const lbl = w.labelText || SHORTCUT_LABELS[w.app] || "APP";
        ctx.font = fontCss("sans", Math.max(9, Math.min(16, Math.round(w.h * 0.44))));
        ctx.fillStyle = w.fgColor || "#FFFFFF";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, w.x + w.w / 2, w.y + w.h / 2 + 0.5);
      } else if (w.type === "analog_hands") {
        const cx = w.cx || 120, cy = w.cy || 120, rad = w.radius || 102;
        const hAng = (((Number(clk.hh) % 12) + Number(clk.mm) / 60) * 30 * Math.PI) / 180;
        const mAng = (Number(clk.mm) * 6 * Math.PI) / 180;
        const sAng = (Number(clk.ss) * 6 * Math.PI) / 180;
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
            ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -len); ctx.stroke();
          } else if (hStyle === "hollow") {
            ctx.lineCap = "round";
            ctx.lineWidth = Math.max(2, width);
            ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -len); ctx.stroke();
            ctx.strokeStyle = w.hubColor || "#141824";
            ctx.lineWidth = Math.max(1, width * 0.42);
            ctx.beginPath(); ctx.moveTo(0, -len * 0.2); ctx.lineTo(0, -len * 0.78); ctx.stroke();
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
            ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -len); ctx.stroke();
          }
          ctx.restore();
        };
        drawHand(hAng, rad * 0.62, w.hourWidth || 8, w.hourColor || "#FFFFFF", false);
        drawHand(mAng, rad * 0.86, w.minuteWidth || 5, w.minuteColor || "#38BDF8", false);
        if (w.showSecond !== false) {
          drawHand(sAng, rad * 0.94, 2, w.secondColor || "#E8492A", true);
        }
        ctx.fillStyle = w.hourColor || "#FFFFFF";
        ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = w.hubColor || "#141824";
        ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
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
        name: (document.getElementById("diy-name").value || this.state.name || "我的自由表盘").trim(),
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
        this.fullCode = (forceVal !== undefined) ? !!forceVal : !this.fullCode;
        if (fsBtn) {
          const ic = fsBtn.querySelector("[data-icon]");
          const lbl = document.getElementById("diy-code-fs-lbl");
          if (ic) {
            ic.setAttribute("data-icon", this.fullCode ? "fullscreen_exit" : "fullscreen");
            if (global.ToviIcons) global.ToviIcons.mount(fsBtn);
          }
          if (lbl) lbl.textContent = this.fullCode ? "退出" : "全屏";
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
        copyBtn.addEventListener("click", async () => {
          const txt = editor ? editor.value : "";
          if (!txt) return;
          try {
            await navigator.clipboard.writeText(txt);
            this.onNotify("已复制当前代码到剪贴板");
          } catch (err) {
            this.onNotify("复制失败，请手动 Ctrl+C");
          }
        });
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
              cv.width = 48; cv.height = 48;
              const c2 = cv.getContext("2d");
              c2.fillStyle = "#E8492A";
              c2.beginPath(); c2.arc(24, 24, 20, 0, Math.PI * 2); c2.fill();
              c2.fillStyle = "#FFFFFF";
              c2.font = "bold 13px sans-serif"; c2.textAlign = "center"; c2.textBaseline = "middle";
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
            this.onNotify("已插入标准 OTHER/PNG 图元并自动生成 custom_badge.png 示例切图（可直接通过校验）");
            return;
          }
          if (SINGLETON_TYPES.has(kind) && this.state.widgets.some((w) => w.type === kind)) {
            this.onNotify("画布已存在该唯一类型组件，已避免重复插入");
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
          this.onNotify("已插入组件: " + nw.label);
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
          // Smart Auto-Pair for { [ "
          const pairs = { "{": "}", "[": "]", "\"": "\"" };
          if (!e.ctrlKey && !e.metaKey && pairs[e.key]) {
            const nextCh = editor.value[en] || "";
            if (st === en && e.key === "\"" && nextCh === "\"") {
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
          // Smart Backspace on empty pair {} [] ""
          if (e.key === "Backspace" && st === en && st > 0) {
            const prevCh = editor.value[st - 1];
            const nextCh = editor.value[st];
            if ((prevCh === "{" && nextCh === "}") || (prevCh === "[" && nextCh === "]") || (prevCh === "\"" && nextCh === "\"")) {
              e.preventDefault();
              editor.value = editor.value.slice(0, st - 1) + editor.value.slice(st + 1);
              editor.selectionStart = editor.selectionEnd = st - 1;
              updateVisualCode(editor.value);
              return;
            }
          }
          // Smart Enter auto-indent & bracket expansion
          if (e.key === "Enter" && st === en) {
            e.preventDefault();
            const ls = editor.value.lastIndexOf("\n", st - 1) + 1;
            const curLine = editor.value.slice(ls, st);
            const indentMatch = curLine.match(/^(\s*)/);
            const indent = indentMatch ? indentMatch[1] : "";
            const prevCh = editor.value[st - 1] || "";
            const nextCh = editor.value[st] || "";
            if ((prevCh === "{" && nextCh === "}") || (prevCh === "[" && nextCh === "]")) {
              const ins = "\n" + indent + "  \n" + indent;
              editor.value = editor.value.slice(0, st) + ins + editor.value.slice(st);
              editor.selectionStart = editor.selectionEnd = st + indent.length + 3;
            } else {
              const extra = (prevCh === "{" || prevCh === "[") ? "  " : "";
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
            this._setCodeStatus(true, "已格式化 JSON");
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
            this.onNotify("GIF 文件超出 600KB 上限，请压缩后再注入");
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
            this.onNotify("已注入资产: " + cleanName);
          };
          r.readAsDataURL(f);
        });
      }
    }

    _highlightJson(src) {
      const esc = String(src || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
      return esc.replace(/("(\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, (m) => {
        if (m.startsWith("\"")) {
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
      const dynamicTypes = new Set(["time_hhmm", "analog_hands", "date", "week", "battery", "step", "gif"]);
      const staticTypes = new Set(["shape", "bezel", "text", "sticker", "arc", "line", "polygon", "radial_ticks"]);
      const rawHasPointer = Array.isArray(s.rawParams) && s.rawParams.some((rp) => rp && String(rp.ModuleName || "").includes("POINTER"));
      const hasPointer = ws.some((w) => w.type === "analog_hands") || rawHasPointer;
      let lastDynIdx = -1;
      ws.forEach((w, idx) => { if (dynamicTypes.has(w.type)) lastDynIdx = idx; });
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
          ModuleName: "MULTI_BG", Type: "PNG", LayerLocate: 1, ResNamePrefix: "ic_bg",
          Bg_Num: 3, PNG_FinalPoint_X: 0, PNG_FinalPoint_Y: 0, DispPriority: 1, DispMode: 1
        });
        if (hasBgOverlay) {
          params.push({
            ModuleName: "BG", Type: "PNG", LayerLocate: 1, ResNamePrefix: "ic_bg_mask",
            PNG_FinalPoint_X: 0, PNG_FinalPoint_Y: 0, DispPriority: 2, DispMode: 1
          });
        }
      } else {
        params.push({
          ModuleName: "BG", Type: "PNG", LayerLocate: 1, ResNamePrefix: "ic_bg",
          PNG_FinalPoint_X: 0, PNG_FinalPoint_Y: 0, DispPriority: 1, DispMode: 1
        });
      }

      let scIdx = 0;
      let gifIdx = 0;
      const seenSingles = new Set();
      ws.forEach((w) => {
        if (w.type === "time_hhmm" && !seenSingles.has("time_hhmm")) {
          seenSingles.add("time_hhmm");
          const fs = Number(w.fontSize || 44);
          const adv = Math.max(8, Math.round(fs * 0.58) + Number(w.letterSpacing || 0));
          const ch = Math.max(14, Math.round(fs * 1.18));
          const x = Math.round(w.x || 32), y = Math.round(w.y || 48);
          const lm = w.layoutMode || "inline";
          const mPref = (lm === "stacked" && (w.accentColor || w.color) !== w.color) ? "ic_number_m" : "ic_number";
          if (lm === "stacked") {
            const ox = Number(w.stackOffsetX || 0);
            const y2 = y + ch + Number(w.lineGap ?? -4);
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
          const cx = Math.round(w.cx ?? Math.round(W / 2)), cy = Math.round(w.cy ?? Math.round(H / 2));
          params.push({ ModuleName: "TIME_POINTER_HOUR", Type: "PNG", LayerLocate: 3, ResNamePrefix: "ic_clock_hour", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: cy, DispPriority: 1, DispMode: 1 });
          params.push({ ModuleName: "TIME_POINTER_MINUTE", Type: "PNG", LayerLocate: 4, ResNamePrefix: "ic_clock_minute", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: cy, DispPriority: 1, DispMode: 1 });
          if (w.showSecond !== false) {
            params.push({ ModuleName: "TIME_POINTER_SECOND", Type: "PNG", LayerLocate: 5, ResNamePrefix: "ic_clock_second", PNG_FinalPoint_X: cx, PNG_FinalPoint_Y: cy, DispPriority: 1, DispMode: 1 });
          }
        } else if (w.type === "date" && !seenSingles.has("date")) {
          seenSingles.add("date");
          const x = Math.round(w.x || 24), y = Math.round(w.y || (H - 42)), adv = Math.max(7, Math.round((w.fontSize || 15) * 0.62));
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
          params.push({ ModuleName: "WEEK", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_week", PNG_FinalPoint_X: Math.round(w.x || (W - 78)), PNG_FinalPoint_Y: Math.round(w.y || 14), DispPriority: 2, DispMode: 1 });
        } else if (w.type === "battery" && !seenSingles.has("battery")) {
          seenSingles.add("battery");
          params.push({ ModuleName: "BATTERY", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_battery", PNG_FinalPoint_X: Math.round(w.x || 18), PNG_FinalPoint_Y: Math.round(w.y || 18), DispPriority: 2, DispMode: 1 });
        } else if (w.type === "step" && !seenSingles.has("step")) {
          seenSingles.add("step");
          const fs = Number(w.fontSize || 15);
          params.push({ ModuleName: "DATA_STEP", Type: "PNG", LayerLocate: 2, ResNamePrefix: "ic_step", PNG_FinalPoint_X: Math.round(w.x || Math.round(W / 2)), PNG_FinalPoint_Y: Math.round(w.y || (H - 42)), Step_IMGWidth_PX: Math.max(8, Math.round(fs * 0.68)), Step_IMGInterval_PX: Number(w.letterSpacing ?? 1), Alignment: Number(w.alignment ?? 1), DispPriority: 2, DispMode: 1 });
        } else if (w.type === "shortcut") {
          hasAppEntry = true;
          const pkgMap = {
            wechat: "com.xtc.weichat", weather: "com.xtc.weather", sport: "com.xtc.sport",
            step: "com.xtc.step", alarm: "com.xtc.alarmclock", stopwatch: "com.xtc.stopclock",
            album: "com.xtc.album", setting: "com.xtc.setting", camera: "com.xtc.camera", phone: "com.xtc.call"
          };
          const sx = Math.round(w.x || (W - 56)), sy = Math.round(w.y || (H - 48));
          params.push({ ModuleName: "APP_ENTRY", Type: "PNG", LayerLocate: 2, ResNamePrefix: `ic_entry_${scIdx++}`, PNG_FinalPoint_X: sx, PNG_FinalPoint_Y: sy, Rect_Left: sx, Rect_Top: sy, Rect_Right: Math.min(W, sx + Number(w.w || 44)), Rect_Bottom: Math.min(H, sy + Number(w.h || 32)), PackageName: pkgMap[w.app || "wechat"] || "com.xtc.weichat", DispPriority: 3, DispMode: 1 });
        } else if (w.type === "gif") {
          const gPref = (w.resNamePrefix && /^[A-Za-z0-9_-]+$/.test(w.resNamePrefix)) ? w.resNamePrefix : "";
          const hasGifData = !!(w.gifBase64 || (gPref && s.customGifs && s.customGifs[`${gPref}.gif`]));
          if (!hasGifData) return;
          hasDynamic = true;
          const p = clamp(Number(w.changeTimerPeriod || 120), 50, 5000);
          timerPeriod = timerPeriod ? Math.min(timerPeriod, p) : p;
          const mod = (w.moduleName === "BG") ? "BG" : "OTHER";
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
            DispPriority: clamp(Number(w.dispPriority ?? 4), 0, 8),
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
        params.forEach((p) => { curMax = Math.max(curMax, clamp(Number(p.LayerLocate || 1), 1, 5)); });
        params.push({
          ModuleName: "OTHER", Type: "PNG", LayerLocate: Math.min(5, curMax + 1), ResNamePrefix: "ic_top_mask",
          PNG_FinalPoint_X: 0, PNG_FinalPoint_Y: 0, DispPriority: 1, DispMode: 1
        });
      }

      let maxLayer = 1;
      params.forEach((p) => { maxLayer = Math.max(maxLayer, clamp(Number(p.LayerLocate || 1), 1, 5)); });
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
      if (!dc || typeof dc !== "object" || Array.isArray(dc)) return ["根节点必须为 JSON 对象"];
      if (!String(dc.DialName || "").trim()) errs.push("缺少 DialName");
      const ls = Number(dc.LayerNumSum);
      if (!Number.isInteger(ls) || ls < 1 || ls > 5) errs.push(`LayerNumSum=${dc.LayerNumSum} 必须为 1~5`);
      if (!Array.isArray(dc.ParamList) || !dc.ParamList.length) {
        errs.push("ParamList 不能为空");
        return errs;
      }
      dc.ParamList.forEach((p, idx) => {
        if (!p || typeof p !== "object") { errs.push(`ParamList[${idx}] 非对象`); return; }
        if (!VALID_DIAL_MODULES.has(String(p.ModuleName || ""))) errs.push(`ParamList[${idx}].ModuleName='${p.ModuleName}' 不在 26 个官方白名单内`);
        if (!VALID_DIAL_TYPES.has(String(p.Type || ""))) errs.push(`ParamList[${idx}].Type='${p.Type}' 非 PNG/GIF/TXT/LAYER`);
        const pr = Number(p.DispPriority);
        if (!Number.isInteger(pr) || pr < 0 || pr > 8) errs.push(`ParamList[${idx}].DispPriority=${p.DispPriority} 必须在 0~8`);
        if (p.Type === "GIF") {
          if (p.ModuleName !== "BG" && p.ModuleName !== "OTHER") errs.push(`ParamList[${idx}] GIF 仅允许 BG/OTHER`);
          if (!dc.IsHaveDynamic) errs.push("含 GIF 控件时 IsHaveDynamic 必须为 1");
        }
      });
      return errs;
    }

    async _validateDialConfRemote() {
      this._setCodeStatus(true, "正在调用固件 Schema 校验...");
      try {
        const res = await fetch("/api/v1/studio/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "dial", name: this.state.name, layout: this.buildPayload().layout })
        });
        const data = await res.json();
        if (data && data.ok) {
          this._setCodeStatus(true, `固件校验通过 · ${data.layerCount || 1}层 · ${Math.max(1, Math.round((data.zipSize || 1024) / 1024))}KB`);
          this.onNotify("DialConf.txt 与资产全部通过固件白名单校验！");
        } else {
          const e0 = (data && data.errors && data.errors[0]) ? `${data.errors[0].field}: ${data.errors[0].message}` : ((data && data.checks && data.checks[0]) ? data.checks[0].detail : "校验未通过");
          this._setCodeStatus(false, e0);
          this.onNotify("校验未通过：" + e0);
        }
      } catch (e) {
        this._setCodeStatus(false, "校验请求失败: " + (e.message || e));
      }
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
        const obj = sub === "raw"
          ? (Array.isArray(this.state.rawParams) ? this.state.rawParams : [])
          : (sub === "conf" ? this._buildStrictDialConf() : this.buildPayload().layout);
        const txt = JSON.stringify(obj, null, 2);
        editor.value = txt;
        if (this._updateVisualCode) this._updateVisualCode(txt);
        else if (hl) hl.innerHTML = this._highlightJson(txt) + "\n";
        const msg = sub === "conf"
          ? (this.state.rawMode ? "DialConf 融合覆盖模式（保留画布贴图，按此 DialConf 编译）" : "DialConf.txt 实时生成中（可编辑修改并自动校验）")
          : (sub === "raw" ? "Raw ParamList 就绪（仅允许 26 个固件模块）" : "JSON 有效 · 增量实时预览");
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
      const msg = String((err && err.message) || err || "JSON 错误");
      const m = msg.match(/position\s+(\d+)/i);
      if (m) {
        const pos = Math.min(src.length, Number(m[1]));
        const lines = src.slice(0, pos).split("\n");
        return `语法错误 (第 ${lines.length} 行 第 ${lines[lines.length - 1].length + 1} 列)`;
      }
      return "语法错误: " + msg;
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
        box.innerHTML = `<div class="diy-empty-tip">暂无自定义切图或 GIF，点击上方按钮添加纯 ASCII 命名 PNG/GIF</div>`;
        return;
      }
      box.innerHTML = entries.map((e) => `
        <div class="diy-sprite-item">
          <img src="${e.src}" alt="${e.key}" />
          <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e.key}</div>
          <mdui-button class="diy-spr-use" data-spr="${String(e.key || "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}" data-gif="${e.isGif ? "1" : "0"}" variant="text" size="small">插入Raw</mdui-button>
          <mdui-button class="diy-spr-del" data-spr="${String(e.key || "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}" data-gif="${e.isGif ? "1" : "0"}" variant="text" size="small">删除</mdui-button>
        </div>
      `).join("");
      box.querySelectorAll(".diy-spr-use").forEach((b) => {
        b.addEventListener("click", () => {
          if (!Array.isArray(this.state.rawParams)) this.state.rawParams = [];
          const fn = b.dataset.spr;
          const pref = fn.replace(/\.(png|gif)$/i, "");
          if (b.dataset.gif === "1") {
            this.state.rawParams.push({
              ModuleName: "OTHER", Type: "GIF", LayerLocate: 2, ResNamePrefix: pref,
              GIF_FinalRect_Left: 40, GIF_FinalRect_Top: 40, GIF_FinalRect_Right: 200, GIF_FinalRect_Bottom: 200,
              DispPriority: 4, DispMode: 1
            });
          } else {
            this.state.rawParams.push({
              ModuleName: "OTHER", Type: "PNG", LayerLocate: 2, ResNamePrefix: pref,
              PNG_FinalPoint_X: 40, PNG_FinalPoint_Y: 40, DispPriority: 2, DispMode: 1
            });
          }
          this.state.rawMode = false;
          this._pushHistory();
          this.codeSubTab = "raw";
          const st = document.getElementById("diy-code-subtabs");
          if (st) st.value = "raw";
          this._syncCodeWorkbench();
          this.onNotify("已写入标准 ParamList: " + fn);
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
      const editor = document.getElementById("diy-code-editor");
      if (!editor) return;
      const sub = this.codeSubTab || "layout";
      if (sub !== "layout" && sub !== "raw" && sub !== "conf") return;
      try {
        const parsed = JSON.parse(editor.value);
        if (sub === "conf") {
          const errs = this._validateDialConfLocal(parsed);
          if (errs.length) {
            this._setCodeStatus(false, "DialConf 校验拦截: " + errs[0]);
            return;
          }
          this.state.rawMode = true;
          this.state.rawDialConf = parsed;
          this._setCodeStatus(true, commitHistory ? "DialConf 融合覆盖已应用（保留画布贴图）" : "DialConf 有效");
          if (commitHistory) this._pushHistory();
          return;
        }
        if (sub === "raw") {
          if (!Array.isArray(parsed)) throw new Error("Raw ParamList 必须是数组 []");
          this.state.rawMode = false;
          this.state.rawDialConf = null;
          this.state.rawParams = parsed;
        } else {
          if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.widgets)) {
            throw new Error("Layout 必须包含 widgets 数组");
          }
          parsed.widgets.forEach((w) => {
            if (!w.id) w.id = nextId();
          });
          this.state.rawMode = false;
          this.state.rawDialConf = null;
          if (parsed.canvasWidth !== undefined) this.state.canvasWidth = clamp(Number(parsed.canvasWidth || 240), 240, 480);
          if (parsed.canvasHeight !== undefined) this.state.canvasHeight = clamp(Number(parsed.canvasHeight || 240), 240, 480);
          this._syncDimsFromState();
          this._setupCanvasHiDPI();
          const szSel = document.getElementById("diy-size-select");
          if (szSel) szSel.value = `${W}x${H}`;
          this.state.bgType = parsed.bgType || "gradient";
          this.state.bgColor = parsed.bgColor || "#141824";
          this.state.bgColor2 = parsed.bgColor2 || "#1E293B";
          this.state.gradientAngle = Number(parsed.gradientAngle ?? 145);
          if (parsed.imageBase64 !== undefined) this.state.imageBase64 = parsed.imageBase64;
          if (parsed.imageDim !== undefined) this.state.imageDim = Number(parsed.imageDim);
          if (parsed.multiBg !== undefined) this.state.multiBg = !!parsed.multiBg;
          if (parsed.customSprites && typeof parsed.customSprites === "object") this.state.customSprites = parsed.customSprites;
          if (parsed.customGifs && typeof parsed.customGifs === "object") this.state.customGifs = parsed.customGifs;
          if (Array.isArray(parsed.rawParams)) this.state.rawParams = parsed.rawParams;
          this.state.widgets = parsed.widgets;
          if (!this.getSelected()) this.selectedId = parsed.widgets[0] ? parsed.widgets[0].id : null;
          this._hydrateMediaAssets();
        }
        this._setCodeStatus(true, commitHistory ? "代码已应用到画布" : "JSON 有效 · 已增量刷新");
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
        { k: "DialName", d: "表盘唯一 ASCII 名称 (必填)" },
        { k: "LayerNumSum", d: "总图层数 1..5 (必填)" },
        { k: "ParamList", d: "固件控件参数数组 (必填)" },
        { k: "IsPointerDial", d: "是否指针表盘 (0 | 1)" },
        { k: "IsHaveDynamic", d: "是否含动态 GIF (0 | 1)" },
        { k: "IsHaveMultiBg", d: "是否多背景切换 (0 | 1)" },
        { k: "IsHaveAppEntry", d: "是否含快捷入口 (0 | 1)" },
        { k: "ChangeTimerPeriod", d: "GIF 帧间隔 ms (50..5000)" },
        { k: "ModuleName", d: "26 个固件白名单模块名之一" },
        { k: "Type", d: "资源类型 (PNG | GIF | TXT | LAYER)" },
        { k: "LayerLocate", d: "所在图层 1..LayerNumSum (指针3..5)" },
        { k: "ResNamePrefix", d: "纯 ASCII 贴图前缀 (如 ic_bg)" },
        { k: "PNG_FinalPoint_X", d: "PNG 左上角 / 指针圆心 X" },
        { k: "PNG_FinalPoint_Y", d: "PNG 左上角 / 指针圆心 Y" },
        { k: "DispPriority", d: "绘制优先级 0..8 (禁止 >=9)" },
        { k: "DispMode", d: "显示模式 (固定填 1)" },
        { k: "Bg_Num", d: "MULTI_BG 背景数量" },
        { k: "Step_IMGWidth_PX", d: "DATA_STEP 单数字宽度(px)" },
        { k: "Step_IMGInterval_PX", d: "DATA_STEP 数字间距(px)" },
        { k: "Alignment", d: "DATA_STEP 对齐方式 (0左/1中/2右)" },
        { k: "Rect_Left", d: "APP_ENTRY 触控左边界" },
        { k: "Rect_Top", d: "APP_ENTRY 触控上边界" },
        { k: "Rect_Right", d: "APP_ENTRY 触控右边界" },
        { k: "Rect_Bottom", d: "APP_ENTRY 触控下边界" },
        { k: "PackageName", d: "APP_ENTRY 目标包名 (如 com.xtc.weichat)" },
        { k: "GIF_FinalRect_Left", d: "GIF 左边界 (>=0)" },
        { k: "GIF_FinalRect_Top", d: "GIF 上边界 (>=0)" },
        { k: "GIF_FinalRect_Right", d: `GIF 右边界 (<=${W})` },
        { k: "GIF_FinalRect_Bottom", d: `GIF 下边界 (<=${H})` },
        { k: "BG", d: "固件背景模块 (PNG/GIF)" },
        { k: "OTHER", d: "固件通用贴图/GIF/前景模块" },
        { k: "MULTI_BG", d: "固件多背景切换模块" },
        { k: "TIME_HOUR_BIT1", d: "小时十位数字模块" },
        { k: "TIME_HOUR_BIT0", d: "小时个位数字模块" },
        { k: "TIME_SEPARATOR", d: "时间冒号分隔符" },
        { k: "TIME_MINUTE_BIT1", d: "分钟十位数字模块" },
        { k: "TIME_MINUTE_BIT0", d: "分钟个位数字模块" },
        { k: "TIME_POINTER_HOUR", d: "模拟时针 (LayerLocate=3)" },
        { k: "TIME_POINTER_MINUTE", d: "模拟分针 (LayerLocate=4)" },
        { k: "TIME_POINTER_SECOND", d: "模拟秒针 (LayerLocate=5)" },
        { k: "DATE_MONTH_BIT1", d: "月份十位" },
        { k: "DATE_MONTH_BIT0", d: "月份个位" },
        { k: "DATE_SEPARATOR", d: "日期分隔符" },
        { k: "DATE_DAY_BIT1", d: "日期十位" },
        { k: "DATE_DAY_BIT0", d: "日期个位" },
        { k: "DATE_NUM", d: "合并数字日期" },
        { k: "DATE_MON", d: "月份英文缩写" },
        { k: "WEEK", d: "星期模块 (0..6)" },
        { k: "BATTERY", d: "电池图形模块" },
        { k: "DATA_BATTERY", d: "电池百分比数值" },
        { k: "DATA_STEP", d: "步数数值模块" },
        { k: "STEP", d: "步数图标模块" },
        { k: "CALORIE", d: "卡路里数值" },
        { k: "DURATION", d: "运动时长" },
        { k: "APP_ENTRY", d: "捷径触控入口 (PackageName)" }
      ];
      const LAYOUT_AC = [
        { k: "canvasWidth", d: "画布宽度 (240..480)" },
        { k: "canvasHeight", d: "画布高度 (240..480)" },
        { k: "bgType", d: "底图模式 (solid|gradient|image)" },
        { k: "bgColor", d: "主色/渐变起色 HEX" },
        { k: "bgColor2", d: "渐变终色 HEX" },
        { k: "gradientAngle", d: "渐变角度 0..360" },
        { k: "multiBg", d: "多背景点触切换 (true|false)" },
        { k: "widgets", d: "GUI 控件图层数组" },
        { k: "customGifs", d: "自定义 GIF 动图字典" },
        { k: "customSprites", d: "自定义 PNG 切图字典" },
        { k: "rawParams", d: "附加固件 ParamList 数组" },
        { k: "time_hhmm", d: "数字时钟控件" },
        { k: "analog_hands", d: "模拟指针三针控件" },
        { k: "radial_ticks", d: "辐射刻度控件" },
        { k: "shortcut", d: "应用快捷入口控件" },
        { k: "#FF6B4A", d: "Tovi 朱红主色" },
        { k: "#5AD5C0", d: "Tovi 青碧辅助色" }
      ];
      const AC = sub === "layout" ? LAYOUT_AC : DIALCONF_AC;
      const q = String(prefix || "").toLowerCase();
      const matches = forceAll
        ? AC.slice(0, 12)
        : AC.filter((x) => x.k.toLowerCase().includes(q)).slice(0, 10);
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
    create: function (opts) {
      return new DiyStudio(opts);
    }
  };
})(window);
