// NovaBili 1.0.3 x Google Material Design 3 Dark Design Tokens (240x240 OLED-first)
module.exports = {
  APP_VERSION_NAME: "5.8.7",
  APP_VERSION_CODE: 587,
  APP_CHANNEL_LABEL: "正式版",
  APP_BRAND_NAME: "Tovi Play",
  // Only enable marquee when visual width actually overflows the slot (CJK=1.0, ASCII=0.62)
  // Automatically pauses continuous marquee scrolling when watch enters <=20% low-power mode
  shouldUseMarquee: function (raw, maxLen, isMarquee) {
    if (!isMarquee) return false;
    try {
      var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
      if (g && g.__toviLowPower) return false;
    } catch (eLp) {}
    var s = String(raw || "").replace(/\s+/g, " ");
    if (!s) return false;
    var lim = Math.max(3, Number(maxLen || 8)) * 0.80;
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      w += (s.charCodeAt(i) > 127 ? 1 : 0.62);
    }
    return w > lim;
  },
  syncMqPrefs: function (vm, cacheMod, cb) {
    this.getSubtitlePrefs(cacheMod, function (p) {
      if (vm) {
        vm.subMode = p.mode;
        vm.mqOn = p.isMarquee;
        vm.mqScrollAmount = p.scrollamount;
      }
      if (typeof cb === "function") cb(p);
    });
  },
  SUBTITLE_MODES: [
    { id: "marquee", label: "跑马灯滚动(默认)", desc: "全端超长文件名/标题/路径自动横向平滑滚动", tag: "默认" },
    { id: "head", label: "只显示前", desc: "关闭跑马灯，超长标题保留前半段并末尾省略" },
    { id: "tail", label: "只显示后", desc: "关闭跑马灯，保留后半段内容（适合长前缀/包名）" },
    { id: "middle", label: "首尾保留", desc: "关闭跑马灯，同时保留开头与结尾、中间省略" },
    { id: "wrap", label: "多行完整显示", desc: "关闭跑马灯，长标题自动换行展示（最多2行）" }
  ],
  MARQUEE_SPEEDS: [
    { id: "slow", amount: "14", label: "慢速(14)", desc: "轻柔缓慢滚动，阅读更从容" },
    { id: "normal", amount: "25", label: "适中(25)", desc: "手表系统个人中心标准滚动速度", tag: "推荐" },
    { id: "fast", amount: "45", label: "快速(45)", desc: "流畅快捷，快速扫览超长标题" },
    { id: "ultra", amount: "70", label: "极速(70)", desc: "高速滚动，适合超长包名与名称" }
  ],
  getSubtitlePrefs: function (cacheMod, cb) {
    var self = this;
    cacheMod.getPref("tovi_sub_mode", "marquee", function (m) {
      var mode = String(m || "marquee");
      if (mode !== "head" && mode !== "tail" && mode !== "middle" && mode !== "marquee" && mode !== "wrap") mode = "marquee";
      cacheMod.getPref("tovi_mq_speed", "normal", function (sp) {
        var speedId = String(sp || "normal");
        var amount = "25";
        var speedLabel = "适中(25)";
        var modeLabel = "跑马灯滚动(默认)";
        var i;
        for (i = 0; i < self.MARQUEE_SPEEDS.length; i++) {
          if (self.MARQUEE_SPEEDS[i].id === speedId) {
            amount = self.MARQUEE_SPEEDS[i].amount;
            speedLabel = self.MARQUEE_SPEEDS[i].label;
            break;
          }
        }
        for (i = 0; i < self.SUBTITLE_MODES.length; i++) {
          if (self.SUBTITLE_MODES[i].id === mode) {
            modeLabel = self.SUBTITLE_MODES[i].label;
            break;
          }
        }
        cb({
          mode: mode,
          isMarquee: mode === "marquee",
          isWrap: mode === "wrap",
          speedId: speedId,
          scrollamount: amount,
          modeLabel: modeLabel,
          speedLabel: speedLabel
        });
      });
    });
  },
  formatSubtitle: function (raw, maxLen, mode) {
    var str = String(raw || "").replace(/\s+/g, " ");
    var m = String(mode || "head");
    if (!str || m === "marquee" || m === "wrap") return str;
    var lim = Math.max(4, Number(maxLen || 10));
    if (str.length <= lim) return str;
    if (m === "tail") {
      return "…" + str.slice(-(lim - 1));
    }
    if (m === "middle") {
      var keep = lim - 1;
      var front = Math.ceil(keep / 2);
      var back = Math.max(1, keep - front);
      return str.slice(0, front) + "…" + str.slice(-back);
    }
    return str.slice(0, lim - 1) + "…";
  },
  formatReleaseMeta: function (info) {
    var o = info || {};
    var v = String(o.versionName || this.APP_VERSION_NAME || "5.6.0");
    var vl = v.toLowerCase();
    var isBeta = !!(o.isBeta || vl.indexOf("beta") >= 0 || vl.indexOf("alpha") >= 0 || vl.indexOf("rc") >= 0 || vl.indexOf("test") >= 0);
    var ch = o.releaseChannelLabel ? String(o.releaseChannelLabel) : (isBeta ? "测试版" : "正式版");
    var sz = Number(o.sizeBytes || 0);
    var szLbl = o.sizeLabel ? String(o.sizeLabel) : (sz >= 1048576 ? ((sz / 1048576).toFixed(2) + " MB") : (sz > 0 ? (Math.max(1, Math.round(sz / 1024)) + " KB") : ""));
    return { versionName: v, isBeta: isBeta, channelLabel: ch, sizeLabel: szLbl };
  },
  C: {
    bg: "#000000",
    surface: "#141416",
    surface2: "#222328",
    text: "#FFFFFF",
    sub: "#9A9AA2",
    accent: "#FF6B4A"
  },
  lvIconSrc: function (lvObj) {
    if (!lvObj || !lvObj.level) return "";
    var n = Math.max(1, Math.min(6, Number(lvObj.level) || 1));
    return "/common/img/lv/lv" + n + ".png";
  },
  BADGE_TAGS: {
    "1": "[官方]",
    "2": "[认证]",
    "3": "[开发者]",
    "4": "[创作者]"
  },
  BADGE_ICONS: {
    "1": "/common/img/ic/badge_1.png",
    "2": "/common/img/ic/badge_2.png",
    "3": "/common/img/ic/badge_3.png",
    "4": "/common/img/ic/badge_4.png"
  },
  badgeIconSrc: function (badge) {
    if (!badge || !badge.tier) return "";
    var t = String(badge.tier);
    if (t === "1") return "/common/img/ic/badge_1.png";
    if (t === "2") return "/common/img/ic/badge_2.png";
    if (t === "3") return "/common/img/ic/badge_3.png";
    if (t === "4") return "/common/img/ic/badge_4.png";
    return "";
  },
  BADGE_COLORS: {
    "1": { bg: "#3B1F0A", fg: "#FFD54F" },
    "2": { bg: "#102C48", fg: "#64B5F6" },
    "3": { bg: "#1B3B2B", fg: "#81C784" },
    "4": { bg: "#381B3E", fg: "#E1BEE7" }
  },
  COLORS: {
    surface: "#000000",
    card: "#141416",
    surfaceHigh: "#1C1C1E",
    surfaceDim: "#26282E",
    icePill: "#E5E5EA",
    iceText: "#141416",
    primary: "#FF6B4A",
    onPrimary: "#FFFFFF",
    primaryContainer: "#3D1812",
    onPrimaryContainer: "#FFB4A2",
    teal: "#5AD5C0",
    tealContainer: "#0E3A35",
    secondary: "#F5B841",
    secondaryContainer: "#2B2313",
    errorContainer: "#3A191D",
    errorText: "#FFB4AB",
    onSurface: "#FFFFFF",
    onSurfaceBody: "#E5E5EA",
    onSurfaceVariant: "#9A9AA2",
    outline: "#262830"
  },
  CAT_LABELS: {
    all: "推荐",
    fav: "收藏",
    inbox: "推送",
    dial: "表盘",
    icon: "图标",
    font: "字体",
    headframe: "头像框",
    wallpaper: "壁纸",
    personal_bg: "个人中心背景",
    diy: "DIY",
    theme: "套装"
  },
  TYPE_LABELS: {
    "3": "启动画",
    "4": "启动音",
    "7": "气泡",
    "8": "头像框",
    "9": "表盘",
    "10": "图标",
    "13": "套装",
    "14": "套装",
    "15": "壁纸",
    "18": "字体",
    "19": "字体",
    "21": "个人中心背景"
  }
};
