module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var SP = toviRequire("scrollPager");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var rpkInst = toviRequire("rpkInstaller");

  var TABS = [
    { id: "all", label: "全部" },
    { id: "9", label: "表盘" },
    { id: "10", label: "图标" },
    { id: "19", label: "字体" },
    { id: "8", label: "头像框" },
    { id: "15", label: "壁纸" },
    { id: "theme", label: "主题" },
    { id: "fx", label: "动效" },
    { id: "fav", label: "收藏夹" },
    { id: "hist", label: "推送记录" }
  ];

  function buildTabs(activeId) {
    var out = [];
    for (var i = 0; i < TABS.length; i++) {
      var t = TABS[i];
      out.push({
        id: t.id,
        label: t.label,
        chipW: Math.max(52, t.label.length * 16 + 18) + "px",
        txtW: Math.max(44, t.label.length * 16 + 8) + "px",
        active: t.id === activeId
      });
    }
    return out;
  }

  function cleanDisplayName(rawName, rtype, rid, isBuiltIn) {
    var tl = TS.TYPE_LABELS[String(rtype)] || "主题";
    var s = String(rawName || "").replace(/^\s+|\s+$/g, "");
    if (!s || s === rid || /^[0-9_-]+$/.test(s) || s.length > 28) {
      return (isBuiltIn ? "系统" : "本地") + tl + " #" + String(rid || "").slice(0, 10);
    }
    return s;
  }

  function thumbForType(rtype) {
    var rt = Number(rtype);
    if (rt === 9 || rt === 13 || rt === 14) return "/common/img/ic/diy.png";
    return "/common/img/icon.png";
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
            {
              type: "div",
              attr: {},
              classList: ["modePill"],
              events: { click: function () { this.toggleMineMode(); } },
              children: [
                { type: "image", attr: { src: function () { return this.mineMode === "rpk" ? "/common/img/ic/apps.png" : "/common/img/ic/diy.png"; } }, classList: ["modePillIc"] },
                { type: "text", attr: { value: function () { return this.mineMode === "rpk" ? "我的应用" : "我的主题"; } }, classList: ["modePillTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.handleRefresh(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["quotaBar"],
          children: [
            {
              type: "div",
              attr: {},
              shown: function () { return this.mineMode !== "rpk"; },
              classList: ["filterPillBtn"],
              events: { click: function () { this.openTabPicker(); } },
              children: [
                { type: "image", attr: { src: "/common/img/ic/filter.png" }, classList: ["ic12Filter"] },
                { type: "text", attr: { value: function () { return this.activeTabLabel || "全部"; } }, classList: ["filterPillTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.mineMode === "rpk"; },
              classList: ["rpkScanBtn"],
              events: { click: function () { this.loadInstalledApps(true); } },
              children: [
                { type: "text", attr: { value: function () { return this.checkingRpkUpd ? "检测中" : "检测更新"; } }, classList: ["rpkScanTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: ["quotaPill"],
              events: { click: function () { bridge.navPush("clean"); } },
              children: [{ type: "text", attr: { value: function () { return this.quotaText; } }, classList: ["quotaTxt"] }]
            },
            {
              type: "div",
              attr: {},
              classList: ["myHomeBtn"],
              events: { click: function () { bridge.navPush("author", { token: "SELF", name: "我的主页" }); } },
              children: [{ type: "text", attr: { value: "主页" }, classList: ["myHomeTxt"] }]
            }
          ]
        },
        {
          type: "list",
          id: "mineList",
          attr: { id: "mineList" },
          events: {
            scrolltop: function () { this.onListTop(); },
            scrollbottom: function () { this.onListBottom(); }
          },
          classList: ["cardList"],
          children: [
            SP.makeTopLoaderItem(),
            {
              type: "list-item",
              attr: { type: "mcard" },
              repeat: { exp: function () { return this.list; }, value: "it" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  events: { click: function () { this.openDetail(this.it); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.it.thumb; } }, classList: ["thumb"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["metaCol"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.it.displayName; } },
                          shown: function () { return !TS.shouldUseMarquee(this.it.displayName, 9, this.mqOn); },
                          classList: function () { return ["cardTitle", this.fsTitleCls]; }
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.it.displayName; } },
                          shown: function () { return TS.shouldUseMarquee(this.it.displayName, 9, this.mqOn); },
                          classList: function () { return ["cardTitleMq", this.fsTitleCls]; }
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.it.sub; } },
                          shown: function () { return !TS.shouldUseMarquee(this.it.sub, 11, this.mqOn); },
                          classList: ["cardSub"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.it.sub; } },
                          shown: function () { return TS.shouldUseMarquee(this.it.sub, 11, this.mqOn); },
                          classList: ["cardSubMq"]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.it.badgeText; } },
                          classList: function () { return ["stateBadge", this.it.badgeCls]; }
                        }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
                  ]
                }
              ]
            },
            SP.makeBottomLoaderItem(),
            SP.makeEndItem(),
            {
              type: "list-item",
              attr: { type: "mpager" },
              repeat: { exp: function () { return this.pagerRows; }, value: "_mp" },
              classList: ["pagerWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pgBtn"],
                  events: { click: function () { this.prevLocalPage(); } },
                  children: [{ type: "text", attr: { value: "上页" }, classList: ["pgTxt"] }]
                },
                { type: "text", attr: { value: function () { return this.localPage + "/" + this.localTotalPages; } }, classList: ["pgMid"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["pgBtn"],
                  events: { click: function () { this.nextLocalPage(); } },
                  children: [{ type: "text", attr: { value: "下页" }, classList: ["pgTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": {
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "240px",
        height: "240px",
        backgroundColor: TS.COLORS.surface
      },
      ".header": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "240px",
        height: "40px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".hBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "34px",
        height: "34px",
        borderRadius: "12px",
        backgroundColor: TS.COLORS.surfaceHigh,
        "opacity:active": "0.7"
      },
      ".modePill": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "124px",
        height: "30px",
        borderRadius: "15px",
        backgroundColor: TS.COLORS.primaryContainer
      },
      ".modePillIc": { width: "15px", height: "15px", marginRight: "5px" },
      ".modePillTxt": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onPrimaryContainer
      },
      ".ic18": { width: "18px", height: "18px" },
      ".ic16r": { width: "16px", height: "16px" },
      ".hTitle": {
        width: "132px",
        height: "24px",
        fontSize: "18px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onSurface
      },
      ".quotaBar": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "30px"
      },
      ".quotaPill": {
        justifyContent: "center",
        alignItems: "center",
        width: "96px",
        height: "26px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.secondaryContainer,
        "opacity:active": "0.7"
      },
      ".quotaTxt": {
        width: "92px",
        height: "18px",
        fontSize: "11px",
        fontWeight: "bold",
        color: TS.COLORS.secondary,
        textAlign: "center"
      },
      ".rpkScanBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "66px",
        height: "26px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.primary,
        "opacity:active": "0.75"
      },
      ".rpkScanTxt": {
        width: "62px",
        height: "16px",
        fontSize: "11px",
        fontWeight: "bold",
        color: "#FFFFFF",
        textAlign: "center"
      },
      ".ic12Filter": { width: "11px", height: "11px", marginRight: "3px" },
      ".filterPillBtn": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "68px",
        height: "26px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.primaryContainer,
        "opacity:active": "0.7"
      },
      ".filterPillTxt": {
        fontSize: "12px",
        fontWeight: "bold",
        color: TS.COLORS.primary,
        lines: 1,
        textOverflow: "ellipsis"
      },
      ".myHomeBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "48px",
        height: "26px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.surfaceHigh,
        "opacity:active": "0.7"
      },
      ".myHomeTxt": {
        width: "44px",
        height: "18px",
        fontSize: "12px",
        fontWeight: "bold",
        color: TS.COLORS.onSurfaceBody,
        textAlign: "center"
      },
      ".resetBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "62px",
        height: "26px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.surfaceHigh,
        "opacity:active": "0.7"
      },
      ".resetTxt": {
        width: "58px",
        height: "18px",
        fontSize: "11px",
        fontWeight: "bold",
        color: TS.COLORS.onSurfaceBody,
        textAlign: "center"
      },
      ".catList": {
        flexDirection: "row",
        width: "240px",
        height: "34px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".catItem": {
        justifyContent: "center",
        alignItems: "center",
        height: "32px",
        marginRight: "6px"
      },
      ".catChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "56px",
        height: "28px",
        borderRadius: "14px"
      },
      ".catChipOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".catChipOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".catChipTxt": {
        width: "48px",
        height: "22px",
        fontSize: "14px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".catTxtOn": { color: TS.COLORS.primary },
      ".catTxtOff": { color: TS.COLORS.onSurfaceBody },
      ".cardList": {
        flexDirection: "column",
        width: "240px",
        height: "168px",
        marginTop: "2px"
      },
      ".rowWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        marginBottom: "6px"
      },
      ".card": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "76px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "8px",
        paddingRight: "8px",
        "opacity:active": "0.7"
      },
      ".thumb": {
        width: "48px",
        height: "48px",
        borderRadius: "12px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".metaCol": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "142px",
        height: "62px",
        paddingLeft: "8px"
      },
      ".cardTitle": {
        width: "136px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        lines: 1,
        textOverflow: "ellipsis"
      },
      ".cardTitleMq": {
        width: "136px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".fsTStd": { fontSize: "16px" },
      ".fsTLg": { fontSize: "18px" },
      ".fsTXl": { fontSize: "20px" },
      ".cardSub": {
        width: "136px",
        height: "20px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "1px"
      },
      ".cardSubMq": {
        width: "136px",
        height: "20px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "1px"
      },
      ".stateBadge": {
        width: "136px",
        height: "20px",
        fontSize: "13px",
        fontWeight: "bold",
        marginTop: "1px"
      },
      ".badgeHot": { color: TS.COLORS.primary },
      ".badgeTeal": { color: TS.COLORS.teal },
      ".badgeGold": { color: TS.COLORS.secondary },
      ".badgeIdle": { color: TS.COLORS.onSurfaceVariant },
      ".pagerWrap": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", paddingLeft: "12px", paddingRight: "12px", marginTop: "4px", marginBottom: "10px" },
      ".pgBtn": { width: "68px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".pgTxt": { fontSize: "13px", color: TS.COLORS.onSurface, fontWeight: "bold" },
      ".pgMid": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.teal },
      ".dynLoadItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "36px" },
      ".dynAnim": { width: "22px", height: "22px", marginRight: "6px" },
      ".dynTxt": { fontSize: "12px", color: "#9A9AA2" },
      ".dynEndItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "28px", marginBottom: "6px" },
      ".dynEndTxt": { fontSize: "11px", color: "#6E707A", textAlign: "center" },
      "@MEDIA": [
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".cardList": { height: "198px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".cardList": { height: "142px" }
        },
        {
          condition: "screen and (width: 320) and (height: 380)",
          ".page": { height: "285px" },
          ".cardList": { height: "213px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".cardList": { height: "248px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".cardList": { height: "288px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          mineMode: "theme",
          installedApps: [],
          checkingRpkUpd: false,
          rpkUpdChecked: false,
          rpkUpdatableList: [],
          activeTab: "all",
          activeTabLabel: "全部",
          tabs: buildTabs("all"),
          allItems: [],
          favItems: [],
          histItems: [],
          reinstallingFavs: false,
          reinstallProg: "",
          lowData: false,
          dynamicMode: false,
          dynTopRows: [],
          dynBotRows: [],
          dynEndRows: [],
          pagerRows: [],
          localPage: 1,
          localTotalPages: 1,
          loadingImgs: [],
          list: [{
            isEmpty: true,
            type: 9,
            resourceId: "",
            displayName: "读取手表主题中...",
            thumb: "/common/img/icon.png",
            sub: "正在同步本机已安装资源",
            badgeText: "请稍候",
            badgeCls: "badgeGold",
            isUse: 0,
            isBuiltIn: true
          }],
          loading: true,
          quotaText: "表盘 0/20 · 清理",
          model: "",
          fsTitleCls: "fsTStd",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function (params) {
        var self = this;
        self._reloadSeq = 0;
        self._initStarted = true;
        self._fullRows = [];
        self._pager = SP.createPager({ textOnly: false, staticHeadCount: 0 });
        self._perf = perf.enterPage(false);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        self.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        bridge.enableSwipeBack();
        self.syncFont();
        TS.syncMqPrefs(self, cache);
        var p = bridge.readRouteParams(self, params, "mine", ["mode"]);
        if (String(p.mode || "") === "rpk") {
          self.mineMode = "rpk";
        }
        SP.readListPrefs(cache, function (lp) {
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self.lowData = lp.lowData;
          bridge.getWatchAndDeviceInfo(function (info) {
            self.model = (info && info.model) || "";
            if (self.mineMode === "rpk") {
              self.loadInstalledApps();
            } else {
              self.reload();
            }
          });
        });
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      onDestroy: function () {
        if (this._perf) this._perf.destroy();
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      _fetchLocalSlice: function (pg, ps, done) {
        var full = this._fullRows || [];
        var tp = Math.max(1, Math.ceil(full.length / ps));
        var s = (Math.min(pg, tp) - 1) * ps;
        done(true, full.slice(s, s + ps), tp, full.length);
      },
      _commitLocalPager: function (st) {
        this.list = st.items || [];
        this.localPage = st.bottomPage || 1;
        this.localTotalPages = st.totalPages || 1;
        var wantPager = !this.dynamicMode && this.localTotalPages > 1;
        if (wantPager !== (this.pagerRows.length > 0)) this.pagerRows = wantPager ? [1] : [];
        var wantTop = !!(this.dynamicMode && st.isTopLoading);
        var wantBot = !!(this.dynamicMode && st.isBottomLoading);
        var wantEnd = !!(this.dynamicMode && st.isLastPage && !st.isBottomLoading && this.list.length > 0 && (this._fullRows || []).length > st.pageSize);
        if (wantTop !== (this.dynTopRows.length > 0)) this.dynTopRows = wantTop ? [1] : [];
        if (wantBot !== (this.dynBotRows.length > 0)) this.dynBotRows = wantBot ? [1] : [];
        if (wantEnd !== (this.dynEndRows.length > 0)) this.dynEndRows = wantEnd ? [1] : [];
      },
      _applyPagedList: function (out, resetPage) {
        var self = this;
        self._fullRows = out || [];
        var dom = (self.$element && typeof self.$element === "function") ? self.$element("mineList") : null;
        self.dynamicMode = self._pager ? self._pager.bindList(dom, self._listPrefMode || "dynamic", self._antiCrash, self.lowData) : false;
        var ps = self._pager ? self._pager.state.pageSize : 6;
        if (resetPage) self.localPage = 1;
        var tp = Math.max(1, Math.ceil(self._fullRows.length / ps));
        if (self.localPage > tp) self.localPage = tp;
        if (self.dynamicMode && self._pager) {
          var pSeq = self._pager.resetToFirstPage(1);
          self._pager.applyInitialPage(pSeq, 1, self._fullRows.slice(0, ps), tp, self._fullRows.length, function (st) {
            self._commitLocalPager(st);
          });
        } else {
          var s = (self.localPage - 1) * ps;
          self.localTotalPages = tp;
          self.pagerRows = tp > 1 ? [1] : [];
          self.dynTopRows = [];
          self.dynBotRows = [];
          self.dynEndRows = [];
          self.list = self._fullRows.slice(s, s + ps);
        }
      },
      onListBottom: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager) return;
        self._pager.loadNext(function (pg, ps, done) { self._fetchLocalSlice(pg, ps, done); }, function (st) { self._commitLocalPager(st); });
      },
      onListTop: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager) return;
        self._pager.loadPrev(function (pg, ps, done) { self._fetchLocalSlice(pg, ps, done); }, function (st) { self._commitLocalPager(st); });
      },
      prevLocalPage: function () {
        if (this.dynamicMode) return;
        if (this.localPage <= 1) return;
        this.localPage -= 1;
        this._applyPagedList(this._fullRows, false);
      },
      nextLocalPage: function () {
        if (this.dynamicMode) return;
        if (this.localPage >= this.localTotalPages) return;
        this.localPage += 1;
        this._applyPagedList(this._fullRows, false);
      },
      onShow: function () {
        var self = this;
        if (bridge.startWatchLoginPoller) bridge.startWatchLoginPoller("passive");
        self.syncFont();
        TS.syncMqPrefs(self, cache);
        var def = self.$app && self.$app.$def && self.$app.$def.data;
        if (def && def._pickerResult && def._pickerResult.key === "mine_tab") {
          var pr = def._pickerResult;
          def._pickerResult = null;
          self.selectTab(String(pr.value || "all"));
          return;
        }
        if (self._initStarted) {
          self._initStarted = false;
          return;
        }
        SP.readListPrefs(cache, function (lp) {
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self.lowData = lp.lowData;
          if (self.mineMode === "rpk") {
            self.loadInstalledApps();
          } else {
            self.reload();
          }
        });
      },
      handleRefresh: function () {
        if (this.mineMode === "rpk") {
          this.loadInstalledApps();
          bridge.toast("已刷新已装应用");
        } else {
          this.reload();
        }
      },
      openTabPicker: function () {
        var opts = [];
        for (var i = 0; i < TABS.length; i++) {
          opts.push({ id: TABS[i].id, label: TABS[i].label, desc: "筛选本机 " + TABS[i].label + " 资源" });
        }
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerConfirm = null;
          def._pickerCtx = {
            key: "mine_tab",
            title: "筛选我的主题",
            sub: "点选分类立即切换，告别滑动误退出",
            current: String(this.activeTab || "all"),
            options: opts
          };
        }
        bridge.navPush("picker", { key: "mine_tab" });
      },
      syncFont: function () {
        var self = this;
        cache.getPref("tovi_font_scale", "0", function (fs) {
          var s = String(fs || "0");
          self.fsTitleCls = s === "2" ? "fsTXl" : (s === "1" ? "fsTLg" : "fsTStd");
        });
      },
      selectTab: function (id) {
        this.activeTab = id;
        for (var i = 0; i < TABS.length; i++) {
          if (TABS[i].id === id) { this.activeTabLabel = TABS[i].label; break; }
        }
        this.tabs = buildTabs(id);
        this.applyFilter();
      },
      reload: function () {
        var self = this;
        var seq = (self._reloadSeq || 0) + 1;
        self._reloadSeq = seq;
        self.loading = true;
        cache.getPref("tovi_watch_token", "", function (tok) {
          if (tok) {
            api.getFavorites(tok, function (fok, fres) {
              if (seq !== self._reloadSeq) return;
              if (fok && fres && fres.items) {
                self.favItems = fres.items;
                if (self.activeTab === "fav") self.applyFilter();
              }
            });
            api.getWatchHistory(tok, function (hok, hres) {
              if (seq !== self._reloadSeq) return;
              if (hok && hres && hres.history) {
                self.histItems = hres.history;
                if (self.activeTab === "hist") self.applyFilter();
              }
            });
          }
        });
        bridge.getMergedState(function (ok, state) {
          bridge.getSystemEffects(function (fxOk, fxList) {
            if (seq !== self._reloadSeq) return;
            self.loading = false;
            var merged = [];
            var raw = (state && state.raw) || {};
            var tsDialCnt = (raw.tsDialList && typeof raw.tsDialList.length === "number") ? raw.tsDialList.length : 0;
            var maxQ = String(self.model || "").toUpperCase().indexOf("ND06D") === 0 ? 2 : 20;
            self.quotaText = "表盘 " + tsDialCnt + "/" + maxQ + " · 清理";
            var flat = (state && state.flat) || [];
            var i;
            for (i = 0; i < flat.length; i++) {
              var it = flat[i];
              if (!it) continue;
              var rt = Number(it.type || 9);
              var tl = TS.TYPE_LABELS[String(rt)] || ("类型" + rt);
              var builtIn = !!it.isBuiltIn || it.deletable === false;
              var used = Number(it.isUse || 0);
              var dispName = cleanDisplayName(it.name, rt, it.resourceId, builtIn);
              merged.push({
                isEmpty: false,
                type: rt,
                resourceId: String(it.resourceId || ""),
                displayName: dispName,
                thumb: thumbForType(rt),
                author: builtIn ? "手表系统内置" : "",
                authorToken: "",
                remoteItem: null,
                isUse: used,
                isBuiltIn: builtIn,
                sub: tl + " · ID:" + String(it.resourceId || "").slice(0, 12),
                badgeText: used === 1 ? "使用中 · 点进详情" : (builtIn ? "系统预置 · 点进切换" : "已下载 · 点进启用/删除"),
                badgeCls: used === 1 ? "badgeHot" : (builtIn ? "badgeGold" : "badgeTeal")
              });
            }
            if (fxList && fxList.length > 0) {
              for (i = 0; i < fxList.length; i++) {
                var fx = fxList[i];
                if (!fx) continue;
                var frt = Number(fx.type || 3);
                var fl = TS.TYPE_LABELS[String(frt)] || "动效";
                var fused = Number(fx.isUse || 0);
                merged.push({
                  isEmpty: false,
                  type: frt,
                  resourceId: String(fx.resourceId || ""),
                  displayName: cleanDisplayName(fx.name, frt, fx.resourceId, true),
                  thumb: "/common/img/icon.png",
                  author: "手表系统内置",
                  authorToken: "",
                  remoteItem: null,
                  isUse: fused,
                  isBuiltIn: true,
                  sub: fl + " · ID:" + String(fx.resourceId || "").slice(0, 12),
                  badgeText: fused === 1 ? "使用中 · 系统预置" : "系统预置 · 点进切换",
                  badgeCls: fused === 1 ? "badgeHot" : "badgeGold"
                });
              }
            }
            self.allItems = merged;
            self.hydrateRemoteMeta(merged);
            self.applyFilter();
          });
        });
      },
      hydrateRemoteMeta: function (list) {
        var self = this;
        cache.getPref("tovi_low_data", "0", function (ld) {
          self.lowData = String(ld) === "1";
          var map = {};
          var applyMap = function () {
            var changed = false;
            for (var k = 0; k < list.length; k++) {
              var row = list[k];
              if (!row || row.isBuiltIn || !row.resourceId) continue;
              var hit = map[Number(row.type || 0) + ":" + String(row.resourceId)];
              if (!hit) continue;
              changed = true;
              row.remoteItem = hit;
              if (hit.name) row.displayName = cleanDisplayName(hit.name, row.type, row.resourceId, false);
              if (hit.author) row.author = String(hit.author);
              if (hit.authorToken) row.authorToken = String(hit.authorToken);
              if (!self.lowData && (hit.thumbUrl || hit.previewUrl)) {
                row.thumb = hit.thumbUrl || hit.previewUrl;
              }
              if (hit.author) {
                row.sub = (TS.TYPE_LABELS[String(row.type)] || ("类型" + row.type)) + " · " + String(hit.author).slice(0, 10);
              }
            }
            if (changed) self.applyFilter();
          };
          cache.readCatalogCache(function (cok, cdata) {
            if (cok && cdata && cdata.items) {
              for (var i = 0; i < cdata.items.length; i++) {
                var ci = cdata.items[i];
                if (ci && ci.resKey) map[Number(ci.resType || 0) + ":" + String(ci.resKey)] = ci;
              }
              applyMap();
            }
            var q = [];
            for (var j = 0; j < list.length && q.length < 60; j++) {
              var it = list[j];
              if (!it || it.isBuiltIn || !it.resourceId) continue;
              if (!map[Number(it.type || 0) + ":" + String(it.resKey || it.resourceId)]) {
                q.push({ resType: it.type, resKey: it.resourceId });
              }
            }
            if (q.length > 0) {
              api.lookupItemsBatch(q, function (lok, lres) {
                if (lok && lres && lres.items) {
                  for (var m = 0; m < lres.items.length; m++) {
                    var ri = lres.items[m];
                    if (ri && ri.resKey) map[Number(ri.resType || 0) + ":" + String(ri.resKey)] = ri;
                  }
                  applyMap();
                }
              });
            }
          });
        });
      },
      applyFilter: function () {
        var out = [];
        var tab = this.activeTab;
        var i;
        if (tab === "fav") {
          var favs = this.favItems || [];
          if (favs.length > 0) {
            out.push({
              isEmpty: false,
              isBatchFavAction: true,
              type: 13,
              resourceId: "_batch_fav",
              displayName: this.reinstallingFavs ? "正在顺次重装收藏..." : "一键顺次重装全部收藏",
              thumb: "/common/img/ic/spark.png",
              sub: "共 " + favs.length + " 项 · 换新表一键恢复",
              badgeText: this.reinstallingFavs ? (this.reinstallProg || "安装中") : "点此开始重装",
              badgeCls: "badgeHot",
              isUse: 0,
              isBuiltIn: false
            });
            for (i = 0; i < favs.length; i++) {
              var fi = favs[i];
              if (!fi) continue;
              var frt = Number(fi.resType || 9);
              out.push({
                isEmpty: false,
                type: frt,
                resourceId: String(fi.resKey || fi.id),
                displayName: fi.name || fi.id,
                thumb: (!this.lowData && (fi.thumbUrl || fi.previewUrl)) || thumbForType(frt),
                author: fi.author || "Tovi工作室",
                authorToken: fi.authorToken || "",
                remoteItem: fi,
                isUse: 0,
                isBuiltIn: false,
                sub: (TS.TYPE_LABELS[String(frt)] || "资源") + " · " + String(fi.author || "Tovi").slice(0, 8),
                badgeText: "云端收藏 · 点进安装",
                badgeCls: "badgeTeal"
              });
            }
          }
        } else if (tab === "hist") {
          var hlist = this.histItems || [];
          for (i = 0; i < hlist.length; i++) {
            var hs = hlist[i];
            if (!hs || !hs.itemId) continue;
            out.push({
              isEmpty: false,
              isHistRow: true,
              type: 9,
              resourceId: String(hs.itemId),
              displayName: hs.itemName || hs.itemId,
              thumb: "/common/img/ic/diy.png",
              remoteItem: { id: hs.itemId, name: hs.itemName || hs.itemId },
              isUse: 0,
              isBuiltIn: false,
              sub: "推送记录 · " + String((hs.targetTokens || []).join(",")).slice(0, 14),
              badgeText: "点此查看详情并安装",
              badgeCls: "badgeGold"
            });
          }
        } else {
          for (i = 0; i < this.allItems.length; i++) {
            var it = this.allItems[i];
            if (tab === "all") {
              out.push(it);
            } else if (tab === "fx") {
              if (it.type === 3 || it.type === 4) out.push(it);
            } else if (tab === "theme") {
              if (it.type === 13 || it.type === 14) out.push(it);
            } else if (tab === "19") {
              if (it.type === 19 || it.type === 18) out.push(it);
            } else if (String(it.type) === tab) {
              out.push(it);
            }
          }
        }
        if (out.length === 0) {
          out.push({
            isEmpty: true,
            type: 9,
            resourceId: "",
            displayName: this.loading ? "读取手表主题中..." : "当前分类暂无资源",
            thumb: "/common/img/icon.png",
            sub: "点此刷新，或返回大厅下载主题",
            badgeText: "轻点刷新",
            badgeCls: "badgeGold",
            isUse: 0,
            isBuiltIn: true
          });
        }
        this._applyPagedList(out, true);
      },
      reinstallFavorites: function () {
        var self = this;
        if (self.reinstallingFavs) return;
        var favs = self.favItems || [];
        if (!favs.length) {
          bridge.toast("收藏夹为空");
          return;
        }
        if (bridge.isDownloading()) {
          bridge.toast("已有下载任务，请稍候");
          return;
        }
        self.reinstallingFavs = true;
        bridge.probeCapabilities(false, function (caps) {
          var idx = 0;
          var okCnt = 0;
          var skipCnt = 0;
          function stepFav() {
            if (idx >= favs.length) {
              self.reinstallingFavs = false;
              self.reinstallProg = "";
              bridge.toast("重装完成: 成功" + okCnt + " 跳过" + skipCnt);
              self.reload();
              return;
            }
            var item = favs[idx];
            idx += 1;
            if (!item || item.store === "rpk" || String(item.id || "").indexOf("rpk_") === 0) {
              skipCnt += 1;
              stepFav();
              return;
            }
            self.reinstallProg = idx + "/" + favs.length + " " + String(item.name || "").slice(0, 6);
            self.applyFilter();
            var sup = caps ? bridge.getCategorySupport(caps, item.isCombo ? "theme" : (item.resType || item.category)) : { supported: true };
            if (!sup.supported) {
              skipCnt += 1;
              stepFav();
              return;
            }
            if (item.isCombo) {
              bridge.installCombo(item, function () {}, function (ok) {
                if (ok) okCnt += 1;
                else skipCnt += 1;
                stepFav();
              }, { skipIncompatible: true, caps: caps });
            } else if (Number(item.resType) === 15 && item.albumImgUrl) {
              bridge.downloadToAlbumAndApply(item, function () {}, function (ok) {
                if (ok) okCnt += 1;
                else skipCnt += 1;
                stepFav();
              }, { openDial: false, openTarget: "wallpaper" });
            } else {
              bridge.downloadAndMaybeApply(item, true, function () {}, function (ok) {
                if (ok) okCnt += 1;
                else skipCnt += 1;
                stepFav();
              });
            }
          }
          stepFav();
        });
      },
      toggleMineMode: function () {
        this.mineMode = this.mineMode === "rpk" ? "theme" : "rpk";
        if (this.mineMode === "rpk") {
          this.loadInstalledApps();
        } else if (!this.allItems || this.allItems.length === 0) {
          this.reload();
        } else {
          this.applyFilter();
        }
      },
      loadInstalledApps: function (showToast) {
        var self = this;
        if (self.checkingRpkUpd) return;
        self.checkingRpkUpd = true;
        self.rpkUpdChecked = false;
        self.quotaText = "正在扫描快应用...";
        rpkInst.listInstalledQuickApps(function (ok, list, err) {
          if (!ok) {
            self.checkingRpkUpd = false;
            self.quotaText = "无法读取应用列表";
            self.list = [{
              isEmpty: true,
              key: "_rpk_err",
              displayName: err || "本机型暂不支持读取 package.json",
              sub: "可切回「我的主题」管理主题资源",
              thumb: "/common/img/icon.png",
              badgeText: "点此重试",
              badgeCls: "badgeIdle"
            }];
            return;
          }
          self.installedApps = list || [];
          self.quotaText = "已装 " + self.installedApps.length + " 款 · 检更新";
          self.renderInstalledApps({}, false);
          // Check store updates with strict anti-downgrade guard
          var reqPkgs = [];
          for (var i = 0; i < self.installedApps.length; i++) {
            reqPkgs.push({
              packageName: self.installedApps[i].packageName,
              versionCode: self.installedApps[i].versionCode,
              versionName: self.installedApps[i].version
            });
          }
          if (!reqPkgs.length) {
            self.checkingRpkUpd = false;
            self.rpkUpdChecked = true;
            self.renderInstalledApps({}, true);
            return;
          }
          api.checkRpkUpdates(reqPkgs, function (uok, ures) {
            self.checkingRpkUpd = false;
            self.rpkUpdChecked = true;
            if (uok && ures && ures.results && self.mineMode === "rpk") {
              self.renderInstalledApps(ures.results, true);
              if (showToast) {
                var cnt = self.rpkUpdatableList ? self.rpkUpdatableList.length : 0;
                bridge.toast(cnt > 0 ? ("发现 " + cnt + " 款快应用可更新") : "全部已装商店快应用均为最新");
              }
            } else if (showToast) {
              bridge.toast("更新检测失败，请检查网络");
            }
          });
        });
      },
      renderInstalledApps: function (updMap, scanDone) {
        var updRows = [];
        var otherRows = [];
        var updatableTargets = [];
        var list = this.installedApps || [];
        for (var i = 0; i < list.length; i++) {
          var a = list[i];
          var u = updMap ? updMap[a.packageName] : null;
          // Double-check strict anti-downgrade locally (NEVER prompt older/equal store version!)
          var genuineUpd = false;
          if (u && u.hasUpdate) {
            var cmp = rpkInst.compareVersions(a.versionCode, a.version, u.storeVersionCode, u.storeVersionName);
            genuineUpd = cmp > 0;
          }
          var bText = a.isProtected ? "系统保护 · 查看" : (genuineUpd ? ("可更新 v" + u.storeVersionName) : (u && u.appId ? "已是最新 · 管理" : "本机软件 · 管理"));
          var bCls = genuineUpd ? "badgeHot" : (a.isProtected ? "badgeGold" : "badgeTeal");
          var iconSrc = (u && (u.iconWatchUrl || u.iconUrl)) || a.iconUri || "/common/img/icon.png";
          var rowObj = {
            isEmpty: false,
            isQuickAppRow: true,
            key: "qa_" + a.packageName,
            pkgName: a.packageName,
            appObj: a,
            storeAppId: (u && u.appId) ? String(u.appId) : "",
            updInfo: genuineUpd ? u : null,
            displayName: (u && u.name) ? String(u.name) : a.appName,
            sub: genuineUpd ? ("v" + a.version + " -> v" + u.storeVersionName) : ("v" + a.version + " (" + a.versionCode + ") · " + (a.installType === 1 ? "系统" : "用户")),
            thumb: iconSrc,
            badgeText: bText,
            badgeCls: bCls
          };
          if (genuineUpd && !a.isProtected) {
            updRows.push(rowObj);
            updatableTargets.push({ localApp: a, upd: u });
          } else {
            otherRows.push(rowObj);
          }
        }
        this.rpkUpdatableList = updatableTargets;
        var out = [];
        if (scanDone && list.length > 0) {
          if (updatableTargets.length > 0) {
            this.quotaText = "可更新 " + updatableTargets.length + " 款";
            out.push({
              isEmpty: false,
              isBatchRpkUpdate: true,
              key: "_rpk_batch_upd",
              displayName: "发现 " + updatableTargets.length + " 款应用可更新",
              sub: "点此一键逐个升级 · 防降级核验",
              thumb: "/common/img/ic/download.png",
              badgeText: "立即批量更新 >",
              badgeCls: "badgeHot"
            });
          } else {
            this.quotaText = "已装 " + list.length + " 款 · 全最新";
            out.push({
              isEmpty: false,
              isBatchRpkRecheck: true,
              key: "_rpk_all_latest",
              displayName: "已检测 " + list.length + " 款快应用",
              sub: "商店已收录应用全部为最新版本",
              thumb: "/common/img/ic/spark.png",
              badgeText: "点此重新检测",
              badgeCls: "badgeTeal"
            });
          }
        }
        var k;
        for (k = 0; k < updRows.length; k++) out.push(updRows[k]);
        for (k = 0; k < otherRows.length; k++) out.push(otherRows[k]);
        if (!out.length) {
          out.push({
            isEmpty: true,
            key: "_rpk_empty",
            displayName: "未检测到已安装快应用",
            sub: "前往应用商店安装后将展示在此",
            thumb: "/common/img/icon.png",
            badgeText: "点此刷新",
            badgeCls: "badgeTeal"
          });
        }
        this._applyPagedList(out, true);
      },
      startBatchRpkUpdate: function () {
        var self = this;
        var targets = self.rpkUpdatableList || [];
        if (!targets.length) {
          self.loadInstalledApps(true);
          return;
        }
        var first = targets[0];
        var u = first && first.upd;
        if (!u || !u.appId) return;
        if (u.locked || !u.rpkUrl) {
          bridge.toast("需先在详情页解锁或获取链接");
          bridge.navPush("rpkdetail", { id: String(u.appId) });
          return;
        }
        rpkInst.getInstallPrefs(function (prefs) {
          var appPayload = {
            id: String(u.appId),
            name: String(u.name || first.localApp.appName || "快应用"),
            packageName: String(u.packageName || first.localApp.packageName || ""),
            versionName: String(u.storeVersionName || "1.0.0"),
            versionCode: Number(u.storeVersionCode || 1),
            sizeBytes: Number(u.sizeBytes || 0),
            rpkUrl: String(u.rpkUrl || ""),
            rpkFallbackUrl: String(u.rpkFallbackUrl || "")
          };
          var mid = rpkInst.pickRecommendedMethod(appPayload, prefs);
          bridge.toast("更新 1/" + targets.length + ": " + appPayload.name);
          bridge.navPush("rpkinstall", {
            appId: appPayload.id,
            method: String(mid || "3"),
            appJson: JSON.stringify(appPayload)
          });
        });
      },
      openDetail: function (it) {
        if (this.mineMode === "rpk") {
          if (!it || it.isEmpty || it.isBatchRpkRecheck) { this.loadInstalledApps(true); return; }
          if (it.isBatchRpkUpdate) { this.startBatchRpkUpdate(); return; }
          // Always open custom RPK Detail page (supports store apps AND local-only installed apps; zero native watch dialogs!)
          var navObj = {
            localAppJson: JSON.stringify(it.appObj || {
              packageName: it.pkgName,
              appName: it.displayName,
              version: "1.0.0",
              versionCode: 0
            })
          };
          var sid = it.storeAppId || (it.updInfo && it.updInfo.appId) || "";
          if (sid) navObj.id = String(sid);
          bridge.navPush("rpkdetail", navObj);
          return;
        }
        if (!it || it.isEmpty) {
          this.reload();
          return;
        }
        if (it.isBatchFavAction) {
          this.reinstallFavorites();
          return;
        }
        if (it.isHistRow && it.remoteItem && it.remoteItem.id) {
          var isHistRpk = (it.remoteItem.store === "rpk" || String(it.remoteItem.id || "").indexOf("rpk_") === 0);
          bridge.navPush(isHistRpk ? "rpkdetail" : "detail", { id: it.remoteItem.id });
          return;
        }
        var builtIn = !!it.isBuiltIn;
        var remote = (!builtIn && it.remoteItem) ? it.remoteItem : null;
        if (remote && (remote.store === "rpk" || String(remote.id || "").indexOf("rpk_") === 0)) {
          bridge.navPush("rpkdetail", { id: remote.id });
          return;
        }
        var targetId = remote && remote.id ? remote.id : ("local_" + it.type + "_" + it.resourceId);
        var localItem = remote || {
          id: targetId,
          resType: Number(it.type || 9),
          resKey: String(it.resourceId || ""),
          name: it.displayName,
          author: builtIn ? "手表系统内置" : (it.author || "手表本地已装"),
          authorToken: it.authorToken || "",
          thumbUrl: it.thumb || "",
          isBuiltIn: builtIn,
          isLocalOnly: !remote,
          desc: (builtIn ? "系统预置受保护资源 (" : "本机已安装资源 (") + it.sub + ")"
        };
        bridge.navPush("detail", {
          id: targetId,
          resType: String(it.type || 9),
          resKey: String(it.resourceId || ""),
          name: localItem.name || it.displayName,
          isBuiltIn: builtIn ? "1" : "0",
          isLocalOnly: remote ? "0" : "1",
          instState: remote ? String(Number(it.isUse) === 1 ? 1 : 0) : String(Number(it.isUse) === 1 ? 2 : 1),
          itemJson: JSON.stringify(localItem)
        });
      },
      resetFont: function () {
        var self = this;
        bridge.restoreDefault("font", function (ok, msg) {
          bridge.toast(msg);
          if (ok) self.reload();
        });
      }
    }
  };
};
