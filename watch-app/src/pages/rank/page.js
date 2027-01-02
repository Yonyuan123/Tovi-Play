// Tovi Play Watch Dedicated Weekly Hotness & Leaderboard Page (Top-3 Podium + Full Ranked List, RPK/Theme Switch, Zero Symbols)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var SP = toviRequire("scrollPager");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function fmtHeat(v) {
    var n = Number(v || 0);
    if (n >= 10000) return (n / 1000).toFixed(0) + "k";
    if (n >= 1000) return (n / 1000).toFixed(1) + "k";
    if (n >= 100) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        {
          type: "div",
          attr: {},
          classList: ["header"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: "热度排行榜" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["storeSwitch"],
              events: { click: function () { this.toggleStore(); } },
              children: [
                { type: "text", attr: { value: function () { return this.store === "rpk" ? "RPK" : "主题"; } }, classList: ["storeSwitchTxt"] }
              ]
            }
          ]
        },
        // Ranking Dimension Bar
        {
          type: "div",
          attr: {},
          classList: ["tabRow"],
          children: [
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabBtn", this.tab === "weekly" ? "tabOn" : "tabOff"]; },
              events: { click: function () { this.pickTab("weekly"); } },
              children: [{ type: "text", attr: { value: "本周热度" }, classList: function () { return ["tabTxt", this.tab === "weekly" ? "tabTxtOn" : "tabTxtOff"]; } }]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabBtn", this.tab === "hot" ? "tabOn" : "tabOff"]; },
              events: { click: function () { this.pickTab("hot"); } },
              children: [{ type: "text", attr: { value: "综合总榜" }, classList: function () { return ["tabTxt", this.tab === "hot" ? "tabTxtOn" : "tabTxtOff"]; } }]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabBtn", this.tab === "rating" ? "tabOn" : "tabOff"]; },
              events: { click: function () { this.pickTab("rating"); } },
              children: [{ type: "text", attr: { value: "五星好评" }, classList: function () { return ["tabTxt", this.tab === "rating" ? "tabTxtOn" : "tabTxtOff"]; } }]
            }
          ]
        },
        // Always-Visible Scrollable Podium + Full Ranked List (NEVER put shown on <list> with setAutoUpdate(false)!)
        {
          type: "list",
          id: "rankList",
          attr: { id: "rankList" },
          events: {
            scrolltop: function () { this.onListTop(); },
            scrollbottom: function () { this.onListBottom(); }
          },
          classList: ["scroll"],
          children: [
            // Weekly Top 3 Podium Section Header (repeat avoids XTC list-item+shown glitch)
            {
              type: "list-item",
              attr: { type: "phead" },
              repeat: { exp: function () { return this.top3HeadRows; }, value: "ph" },
              classList: ["secHeadItem"],
              children: [
                { type: "image", attr: { src: "/common/img/ic/rank.png" }, classList: ["ic16"] },
                { type: "text", attr: { value: function () { return this.store === "rpk" ? "本周应用前三" : "本周主题前三"; } }, classList: ["secHeadTxt"] }
              ]
            },
            // Weekly Top 3 Cards
            {
              type: "list-item",
              attr: { type: "pod" },
              repeat: { exp: function () { return this.top3; }, value: "p" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["podCard", this.p.toneCls]; },
                  events: { click: function () { this.openItem(this.p.raw); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.p.crownIcon; } }, classList: ["crownIc"] },
                    { type: "image", attr: { src: function () { return this.p.thumb; } }, classList: ["podThumb"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["rowMeta"],
                      children: [
                        { type: "text", attr: { value: function () { return this.p.name; } }, shown: function () { return !TS.shouldUseMarquee(this.p.fullName || this.p.name, 8, this.mqOn); }, classList: function () { return ["rowName", this.fsCls]; } },
                        { type: "marquee", attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.p.fullName || this.p.name; } }, shown: function () { return TS.shouldUseMarquee(this.p.fullName || this.p.name, 8, this.mqOn); }, classList: function () { return ["rowNameMq", this.fsCls]; } },
                        {
                          type: "div",
                          attr: {},
                          classList: ["heatLine"],
                          children: [
                            { type: "image", attr: { src: "/common/img/ic/flame.png" }, classList: ["ic12"] },
                            { type: "text", attr: { value: function () { return "热度 " + this.p.heat; } }, classList: ["heatTxt"] }
                          ]
                        }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic14"] }
                  ]
                }
              ]
            },
            // Full Ranked List Header
            {
              type: "list-item",
              attr: { type: "lhead" },
              classList: ["secHeadItem"],
              children: [
                { type: "image", attr: { src: "/common/img/ic/flame.png" }, classList: ["ic16"] },
                { type: "text", attr: { value: function () { return "全部排名 (" + this.total + ")"; } }, classList: ["secHeadTxt"] }
              ]
            },
            // Full Ranked Rows
            SP.makeTopLoaderItem(),
            {
              type: "list-item",
              attr: { type: "rrow" },
              repeat: { exp: function () { return this.rows; }, value: "r" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["rankCard"],
                  events: { click: function () { this.openItem(this.r.raw); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["numBox", this.r.numCls]; },
                      children: [{ type: "text", attr: { value: function () { return String(this.r.rank); } }, classList: function () { return ["numTxt", this.r.numTxtCls]; } }]
                    },
                    { type: "image", attr: { src: function () { return this.r.thumb; } }, classList: ["rowThumb"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["rowMetaSm"],
                      children: [
                        { type: "text", attr: { value: function () { return this.r.name; } }, shown: function () { return !this.r.useMq; }, classList: function () { return ["rowName", this.fsCls]; } },
                        { type: "marquee", attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.r.fullName || this.r.name; } }, shown: function () { return !!this.r.useMq; }, classList: function () { return ["rowNameMqSm", this.fsCls]; } },
                        { type: "text", attr: { value: function () { return this.r.sub; } }, shown: function () { return !this.r.useSubMq; }, classList: ["rowSub"] },
                        { type: "marquee", attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.r.fullSub || this.r.sub; } }, shown: function () { return !!this.r.useSubMq; }, classList: ["rowSubMq"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["heatPill"],
                      children: [
                        { type: "image", attr: { src: "/common/img/ic/flame.png" }, classList: ["ic11"] },
                        { type: "text", attr: { value: function () { return String(this.r.heatText); } }, classList: ["heatPillTxt"] }
                      ]
                    }
                  ]
                }
              ]
            },
            SP.makeBottomLoaderItem(),
            SP.makeEndItem(),
            // Pager (repeat avoids XTC list-item+shown glitch)
            {
              type: "list-item",
              attr: { type: "pager" },
              repeat: { exp: function () { return this.pagerRows; }, value: "pg" },
              classList: ["pagerWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pgBtn"],
                  events: { click: function () { this.prevPage(); } },
                  children: [{ type: "text", attr: { value: "上页" }, classList: ["pgTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["pgMidBtn"],
                  events: { click: function () { this.openPageJump(); } },
                  children: [{ type: "text", attr: { value: function () { return this.page + "/" + this.totalPages; } }, classList: ["pgMid"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["pgBtn"],
                  events: { click: function () { this.nextPage(); } },
                  children: [{ type: "text", attr: { value: "下页" }, classList: ["pgTxt"] }]
                }
              ]
            }
          ]
        },
        // Non-blocking Loader Overlay (mounted AFTER always-visible <list> so rankList NEVER starts hidden!)
        {
          type: "div",
          attr: {},
          shown: function () { return this.loading; },
          classList: ["loadBox"],
          children: [
            {
              type: "image-animator",
              attr: { images: function () { return this.loading ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
              classList: ["loadAnim"]
            },
            { type: "text", attr: { value: "加载榜单中..." }, classList: ["loadTxt"] }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "38px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "32px", height: "32px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".ic18": { width: "18px", height: "18px" },
      ".ic16": { width: "16px", height: "16px" },
      ".ic14": { width: "14px", height: "14px" },
      ".ic12": { width: "12px", height: "12px" },
      ".ic11": { width: "11px", height: "11px" },
      ".hTitle": { width: "130px", fontSize: "16px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".storeSwitch": { justifyContent: "center", alignItems: "center", width: "54px", height: "28px", borderRadius: "14px", backgroundColor: TS.COLORS.primaryContainer },
      ".storeSwitchTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onPrimaryContainer },
      ".tabRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "226px", height: "30px", marginBottom: "4px" },
      ".tabBtn": { justifyContent: "center", alignItems: "center", width: "72px", height: "26px", borderRadius: "13px" },
      ".tabOn": { backgroundColor: TS.COLORS.primary },
      ".tabOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".tabTxt": { fontSize: "12px", fontWeight: "bold" },
      ".tabTxtOn": { color: TS.COLORS.onPrimary },
      ".tabTxtOff": { color: TS.COLORS.onSurfaceVariant },
      ".loadBox": { position: "fixed", left: "0px", top: "72px", flexDirection: "column", justifyContent: "center", alignItems: "center", width: "240px", height: "168px", backgroundColor: TS.COLORS.surface },
      ".loadAnim": { width: "44px", height: "44px" },
      ".loadTxt": { fontSize: "14px", color: TS.COLORS.onSurfaceVariant, marginTop: "8px" },
      ".scroll": { width: "240px", height: "166px" },
      ".secHeadItem": { flexDirection: "row", alignItems: "center", width: "240px", paddingLeft: "10px", paddingRight: "10px", marginTop: "4px", marginBottom: "4px" },
      ".secHeadTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, marginLeft: "6px" },
      ".rowWrap": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "5px" },
      ".podCard": { flexDirection: "row", alignItems: "center", width: "224px", padding: "8px", borderRadius: "14px", borderWidth: "1px" },
      ".pod1": { backgroundColor: "#2C2414", borderColor: "#F5B841" },
      ".pod2": { backgroundColor: "#1E242E", borderColor: "#94A3B8" },
      ".pod3": { backgroundColor: "#291D16", borderColor: "#D97706" },
      ".crownIc": { width: "22px", height: "22px", marginRight: "6px" },
      ".podThumb": { width: "40px", height: "40px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".rowMeta": { flexDirection: "column", width: "118px", marginLeft: "8px" },
      ".rowName": { fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1 },
      ".rowNameMq": { width: "118px", height: "22px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".rowNameMqSm": { width: "78px", height: "22px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".fsStd": { fontSize: "15px" },
      ".fsLg": { fontSize: "17px" },
      ".fsXl": { fontSize: "19px" },
      ".heatLine": { flexDirection: "row", alignItems: "center", marginTop: "2px" },
      ".heatTxt": { fontSize: "12px", fontWeight: "bold", color: "#FF8A65", marginLeft: "3px" },
      ".rankCard": { flexDirection: "row", alignItems: "center", width: "224px", paddingTop: "7px", paddingBottom: "7px", paddingLeft: "6px", paddingRight: "6px", borderRadius: "13px", backgroundColor: TS.COLORS.card },
      ".numBox": { width: "22px", height: "22px", borderRadius: "7px", justifyContent: "center", alignItems: "center", marginRight: "5px" },
      ".numTop1": { backgroundColor: "#F5B841" },
      ".numTop2": { backgroundColor: "#CBD5E1" },
      ".numTop3": { backgroundColor: "#E0915C" },
      ".numNorm": { backgroundColor: "#2E3542" },
      ".numTxt": { fontSize: "12px", fontWeight: "bold", textAlign: "center" },
      ".numTxtDark": { color: "#14161A" },
      ".numTxtLight": { color: "#F8FAFC" },
      ".rowThumb": { width: "34px", height: "34px", borderRadius: "9px", backgroundColor: TS.COLORS.surfaceHigh, marginRight: "6px" },
      ".rowMetaSm": { flexDirection: "column", width: "78px", marginRight: "4px" },
      ".rowSub": { fontSize: "11px", color: TS.COLORS.onSurfaceVariant, lines: 1, textOverflow: "ellipsis", marginTop: "2px" },
      ".rowSubMq": { width: "78px", height: "16px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "2px" },
      ".heatPill": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "62px", height: "24px", paddingLeft: "4px", paddingRight: "4px", borderRadius: "12px", backgroundColor: "#2D1A15" },
      ".heatPillTxt": { fontSize: "11px", fontWeight: "bold", color: "#FF8A65", marginLeft: "2px", lines: 1, textOverflow: "ellipsis" },
      ".pagerWrap": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", paddingLeft: "12px", paddingRight: "12px", marginTop: "6px", marginBottom: "14px" },
      ".pgBtn": { width: "68px", height: "30px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".pgTxt": { fontSize: "13px", color: TS.COLORS.onSurface },
      ".pgMidBtn": { justifyContent: "center", alignItems: "center", width: "68px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".pgMid": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.teal, textAlign: "center" },
      ".dynLoadItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "36px" },
      ".dynAnim": { width: "22px", height: "22px", marginRight: "6px" },
      ".dynTxt": { fontSize: "12px", color: "#9A9AA2" },
      ".dynEndItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "28px", marginBottom: "6px" },
      ".dynEndTxt": { fontSize: "11px", color: "#6E707A", textAlign: "center" },
      "@MEDIA": [
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "196px" }, ".loadBox": { height: "196px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "140px" }, ".loadBox": { height: "140px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "246px" }, ".loadBox": { height: "246px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "286px" }, ".loadBox": { height: "286px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          store: "rpk",
          tab: "weekly",
          page: 1,
          totalPages: 1,
          total: 0,
          dynamicMode: false,
          dynTopRows: [],
          dynBotRows: [],
          dynEndRows: [],
          loading: true,
          loadingImgs: [],
          fsCls: "fsStd",
          subMode: "head",
          mqOn: false,
          mqScrollAmount: "25",
          top3: [],
          top3HeadRows: [],
          pagerRows: [],
          rows: []
        };
      },
      onInit: function (params) {
        var self = this;
        bridge.enableSwipeBack();
        self._reqSeq = 0;
        self._initStarted = true;
        self._top3Cache = [];
        self._pager = SP.createPager({ textOnly: false, staticHeadCount: 0 });
        self._perf = perf.enterPage(false);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        self.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        var p = bridge.readRouteParams(self, params, "rank", ["store"]);
        if (p.store === "theme" || p.store === "rpk") self.store = p.store;
        self.syncFont(false);
        SP.readListPrefs(cache, function (lp) {
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self._lowData = lp.lowData;
          self.loadData();
        });
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
      },
      onDestroy: function () {
        if (this._perf) this._perf.destroy();
      },
      onShow: function () {
        var self = this;
        if (self._initStarted) {
          self._initStarted = false;
          return;
        }
        self.syncFont(true);
        SP.readListPrefs(cache, function (lp) {
          var prevMode = self._listPrefMode;
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self._lowData = lp.lowData;
          if (prevMode && prevMode !== lp.mode) {
            self.page = 1;
            self.loadData();
          }
        });
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._pageJumpResult && def._pageJumpResult.key === "rank_page") {
          var jp = Number(def._pageJumpResult.page || 0);
          def._pageJumpResult = null;
          if (jp >= 1 && jp <= Math.max(1, Number(this.totalPages || 1)) && jp !== this.page) {
            this.page = jp;
            this.loadData();
          }
        }
      },
      syncFont: function (allowReload) {
        var self = this;
        cache.getPref("tovi_font_scale", "0", function (fs) {
          self.fsCls = String(fs) === "2" ? "fsXl" : (String(fs) === "1" ? "fsLg" : "fsStd");
        });
        TS.getSubtitlePrefs(cache, function (sp) {
          var changed = (sp.mode !== self.subMode || sp.scrollamount !== self.mqScrollAmount);
          self.subMode = sp.mode;
          self.mqOn = sp.isMarquee;
          self.mqScrollAmount = sp.scrollamount;
          if (allowReload && changed && !self.loading && (self.rows.length > 0 || self.top3.length > 0)) self.loadData();
        });
      },
      _mapRankItems: function (arr, pg, ps) {
        var isRpk = this.store === "rpk";
        var useMqG = !!this.mqOn;
        var rOut = [];
        for (var j = 0; j < arr.length; j++) {
          var r = arr[j];
          var rnk = Number(r.rank || ((pg - 1) * ps + j + 1));
          var hVal = Number(r.displayHotScore !== undefined ? r.displayHotScore : (r.hotScore || 0));
          var fullN = String(r.name || r.id);
          var fullSubStr = String(r.author || "创作者");
          rOut.push({
            rank: rnk,
            numCls: rnk === 1 ? "numTop1" : (rnk === 2 ? "numTop2" : (rnk === 3 ? "numTop3" : "numNorm")),
            numTxtCls: rnk <= 3 ? "numTxtDark" : "numTxtLight",
            thumb: this._lowData ? "/common/img/icon.png" : (isRpk ? (r.iconWatchUrl || r.iconUrl || "/common/img/icon.png") : (r.thumbUrl || r.previewUrl || "/common/img/icon.png")),
            fullName: fullN,
            name: TS.formatSubtitle(fullN, 6, this.subMode),
            useMq: useMqG && TS.shouldUseMarquee(fullN, 6, true),
            fullSub: fullSubStr,
            useSubMq: useMqG && TS.shouldUseMarquee(fullSubStr, 6, true),
            sub: trimText(fullSubStr, 6),
            heat: hVal,
            heatText: fmtHeat(hVal),
            raw: r
          });
        }
        return rOut;
      },
      _commitPager: function (st) {
        this.rows = st.items || [];
        this.page = st.bottomPage || 1;
        this.totalPages = st.totalPages || 1;
        var showTop3 = (!this.dynamicMode || st.topPage <= 1) && this._top3Cache.length > 0;
        if (showTop3 !== (this.top3HeadRows.length > 0)) {
          this.top3HeadRows = showTop3 ? [1] : [];
          this.top3 = showTop3 ? this._top3Cache : [];
        }
        var wantPager = !this.dynamicMode && this.totalPages > 1;
        if (wantPager !== (this.pagerRows.length > 0)) this.pagerRows = wantPager ? [1] : [];
        var wantTop = !!(this.dynamicMode && st.isTopLoading);
        var wantBot = !!(this.dynamicMode && st.isBottomLoading);
        var wantEnd = !!(this.dynamicMode && st.isLastPage && !st.isBottomLoading && this.rows.length > 0);
        if (wantTop !== (this.dynTopRows.length > 0)) this.dynTopRows = wantTop ? [1] : [];
        if (wantBot !== (this.dynBotRows.length > 0)) this.dynBotRows = wantBot ? [1] : [];
        if (wantEnd !== (this.dynEndRows.length > 0)) this.dynEndRows = wantEnd ? [1] : [];
      },
      onListBottom: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager || self.loading) return;
        self._pager.loadNext(function (pg, ps, done) {
          api.getLeaderboard(self.store, self.tab, pg, ps, function (ok, res) {
            if (ok && res && res.ok) done(true, self._mapRankItems(res.items || [], pg, ps), Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0));
            else done(false, [], 1, 0);
          });
        }, function (st) { self._commitPager(st); });
      },
      onListTop: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager || self.loading) return;
        self._pager.loadPrev(function (pg, ps, done) {
          api.getLeaderboard(self.store, self.tab, pg, ps, function (ok, res) {
            if (ok && res && res.ok) done(true, self._mapRankItems(res.items || [], pg, ps), Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0));
            else done(false, [], 1, 0);
          });
        }, function (st) { self._commitPager(st); });
      },
      toggleStore: function () {
        this.store = this.store === "rpk" ? "theme" : "rpk";
        this.page = 1;
        this.loadData();
      },
      pickTab: function (t) {
        if (this.tab === t) return;
        this.tab = t;
        this.page = 1;
        this.loadData();
      },
      prevPage: function () {
        if (this.dynamicMode) return;
        if (this.page <= 1) return;
        this.page -= 1;
        this.loadData();
      },
      nextPage: function () {
        if (this.dynamicMode) return;
        if (this.page >= this.totalPages) return;
        this.page += 1;
        this.loadData();
      },
      openPageJump: function () {
        if (this.dynamicMode) return;
        var tot = Math.max(1, Number(this.totalPages || 1));
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pageJumpResult = null;
          def._pageJumpCtx = { key: "rank_page", title: "榜单跳页", curPage: this.page, totalPages: tot };
        }
        bridge.navPush("pagejump", { key: "rank_page", curPage: String(this.page), totalPages: String(tot) });
      },
      loadData: function () {
        var self = this;
        var mySeq = (self._reqSeq || 0) + 1;
        self._reqSeq = mySeq;
        var dom = (self.$element && typeof self.$element === "function") ? self.$element("rankList") : null;
        self.dynamicMode = self._pager ? self._pager.bindList(dom, self._listPrefMode || "dynamic", self._antiCrash, self._lowData) : false;
        if (self.dynamicMode) {
          self.pagerRows = [];
        } else {
          self.dynTopRows = [];
          self.dynBotRows = [];
          self.dynEndRows = [];
        }
        var ps = self.dynamicMode && self._pager ? self._pager.state.pageSize : 12;
        var pSeq = self._pager ? self._pager.resetToFirstPage(self.page) : 0;
        self.loading = true;
        api.getLeaderboard(self.store, self.tab, self.page, ps, function (ok, res) {
          if (mySeq !== self._reqSeq) return;
          self.loading = false;
          if (!ok || !res || !res.ok) {
            bridge.toast("榜单加载失败");
            return;
          }
          self.total = Number(res.total || 0);
          self.totalPages = Math.max(1, Number(res.totalPages || 1));
          var isRpk = self.store === "rpk";
          var t3 = res.weeklyTop3 || [];
          var pOut = [];
          for (var i = 0; i < t3.length && i < 3; i++) {
            var it = t3[i];
            var rk = i + 1;
            pOut.push({
              rank: rk,
              crownIcon: "/common/img/ic/crown_" + rk + ".png",
              toneCls: "pod" + rk,
              thumb: self._lowData ? "/common/img/icon.png" : (isRpk ? (it.iconWatchUrl || it.iconUrl || "/common/img/icon.png") : (it.thumbUrl || it.previewUrl || "/common/img/icon.png")),
              fullName: String(it.name || it.id),
              name: TS.formatSubtitle(it.name || it.id, 9, self.subMode),
              heat: Number(it.weeklyHotScore !== undefined ? it.weeklyHotScore : (it.hotScore || 0)),
              raw: it
            });
          }
          self._top3Cache = pOut;
          self.top3 = pOut;
          self.top3HeadRows = pOut.length > 0 ? [1] : [];
          var rOut = self._mapRankItems(res.items || [], self.page, ps);
          if (self.dynamicMode && self._pager) {
            self._pager.applyInitialPage(pSeq, self.page, rOut, self.totalPages, self.total, function (st) {
              self._commitPager(st);
            });
          } else {
            self.pagerRows = self.totalPages > 1 ? [1] : [];
            self.dynTopRows = [];
            self.dynBotRows = [];
            self.dynEndRows = [];
            self.rows = rOut;
          }
        });
      },
      openItem: function (raw) {
        if (!raw || !raw.id) return;
        if (this.store === "rpk" || String(raw.id).indexOf("rpk_") === 0) {
          bridge.navPush("rpkdetail", { id: raw.id });
        } else {
          bridge.navPush("detail", { id: raw.id, itemJson: JSON.stringify(raw) });
        }
      }
    }
  };
};
