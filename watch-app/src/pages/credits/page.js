// Tovi Play Watch Credit Points Center (v5.4.0 — Clean Responsive Google MD3 Rewrite)
// Full-width adaptive layout (240x240 / 320x360 / 360x360), zero clipping, 100% feature parity
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var SP = toviRequire("scrollPager");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  var PAGE_SIZE = 10;
  var KIND_LABELS = {
    welcome: "欢迎赠礼",
    checkin: "每日签到",
    event: "官方活动",
    event_claim: "官方活动",
    exchange: "兑换作品",
    purchase_spend: "兑换作品",
    ai_usage: "Tovi AI 抵扣",
    creator_incentive: "创作者激励",
    admin_adjust: "官方调整",
    admin_grant: "官方发放",
    admin_deduct: "官方核减",
    official_grant: "官方发放",
    official_deduct: "官方核减",
    refund: "违规退还",
    refund_buyer: "违规退还",
    clawback: "激励追回"
  };

  function fmtShortTs(ts) {
    if (!ts) return "";
    try {
      var d = new Date(Number(ts) * 1000);
      var m = d.getMonth() + 1;
      var day = d.getDate();
      var hh = d.getHours();
      var mm = d.getMinutes();
      return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day + " " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
    } catch (e) {
      return "";
    }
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
              events: { click: function () { this.handleBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: function () { return this.inLedger ? "积分明细" : "积分中心"; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.reloadCurrent(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "list",
          id: "creditsList",
          attr: { id: "creditsList" },
          events: {
            scrolltop: function () { this.onListTop(); },
            scrollbottom: function () { this.onListBottom(); }
          },
          classList: ["listBox"],
          children: [
            {
              type: "list-item",
              attr: { type: "cload" },
              repeat: { exp: function () { return this.loadRows; }, value: "_lr" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [{ type: "text", attr: { value: function () { return this.inLedger ? "正在加载第 " + this.ledgerPage + " 页明细..." : "正在加载积分资产..."; } }, classList: ["mutedSmall"] }]
                }
              ]
            },
            // ===== MODE 1: Clean MD3 Credit Hub =====
            {
              type: "list-item",
              attr: { type: "hero" },
              repeat: { exp: function () { return this.hubRows; }, value: "_h1" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["heroCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["heroTop"],
                      children: [
                        { type: "image", attr: { src: "/common/img/ic/credit.png" }, classList: ["coinBig"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["heroMeta"],
                          children: [
                            { type: "text", attr: { value: "当前可用积分" }, classList: ["heroLbl"] },
                            { type: "text", attr: { value: function () { return String(this.balance) + " Cr"; } }, classList: ["heroVal"] }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["statRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["statChip"],
                          children: [
                            { type: "text", attr: { value: "累计获得" }, classList: ["statLbl"] },
                            { type: "text", attr: { value: function () { return String(this.totalEarned); } }, classList: ["statNum"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["statChip"],
                          children: [
                            { type: "text", attr: { value: "创作激励" }, classList: ["statLbl"] },
                            { type: "text", attr: { value: function () { return String(this.creatorEarned); } }, classList: ["statNum"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["statChip"],
                          children: [
                            { type: "text", attr: { value: "已解锁" }, classList: ["statLbl"] },
                            { type: "text", attr: { value: function () { return String(this.unlockedCount); } }, classList: ["statNum"] }
                          ]
                        }
                      ]
                    },
                    { type: "text", attr: { value: function () { return "创作定价权限：0 ~ " + this.maxPrice + " Credit"; } }, classList: ["capLine"] },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["priBtn", this.checkedInToday ? "priDone" : "priHot"]; },
                      events: { click: function () { this.doCheckin(); } },
                      children: [{ type: "text", attr: { value: function () { return this.checkingIn ? "签到中..." : (this.checkedInToday ? "今日已签到" : "每日签到 (+15~65)"); } }, classList: ["priTxt"] }]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "evhdr" },
              repeat: { exp: function () { return this.hubRows; }, value: "_h2" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "官方活动与口令" }, classList: ["secTitle"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["tonalBtn"],
                      events: { click: function () { this.openCodeInput(); } },
                      children: [{ type: "text", attr: { value: "输入活动口令兑换" }, classList: ["tonalTxt"] }]
                    },
                    { type: "text", attr: { value: function () { return this.events.length ? ("当前进行中 " + this.events.length + " 项活动") : "暂无公开直领活动"; } }, classList: ["mutedSmall"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "evrow" },
              repeat: { exp: function () { return this.hubEvents; }, value: "ev" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["evCard"],
                  events: { click: function () { this.claimPublicEvent(this.ev); } },
                  children: [
                    {
                      type: "text",
                      attr: { value: function () { return this.ev.title + " (+" + this.ev.reward + ")"; } },
                      shown: function () { return !TS.shouldUseMarquee(this.ev.title + " (+" + this.ev.reward + ")", 15, this.mqOn); },
                      classList: ["evTitle"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.ev.title + " (+" + this.ev.reward + ")"; } },
                      shown: function () { return TS.shouldUseMarquee(this.ev.title + " (+" + this.ev.reward + ")", 15, this.mqOn); },
                      classList: ["evTitleMq"]
                    },
                    { type: "text", attr: { value: function () { return this.ev.claimed ? "已领取" : (this.ev.exhausted ? "已领完" : (this.ev.requiresCode ? "需在上方输入口令" : (this.ev.hasTask ? (this.ev.taskDone ? "任务达成 · 点击领取" : ("进度 " + (this.ev.taskCurrent || 0) + "/" + (this.ev.taskTarget || 1))) : "点击立即领取"))); } }, classList: ["evSub"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "lgentry" },
              repeat: { exp: function () { return this.hubRows; }, value: "_h3" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["entryCard"],
                  events: { click: function () { this.openLedgerView(); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["entryLeft"],
                      children: [
                        { type: "text", attr: { value: "查看积分明细账单" }, classList: ["entryTitle"] },
                        { type: "text", attr: { value: "每页 10 条 · 支持快速跳页" }, classList: ["entrySub"] }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "leg" },
              repeat: { exp: function () { return this.hubRows; }, value: "_h4" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["legalBtn"],
                  events: { click: function () { bridge.navPush("legal", { docId: "credits", title: "积分协议" }); } },
                  children: [{ type: "text", attr: { value: "阅读《Credit 积分服务协议》" }, classList: ["legalTxt"] }]
                }
              ]
            },
            // ===== MODE 2: Paginated Ledger Sub-View =====
            {
              type: "list-item",
              attr: { type: "lghdr" },
              repeat: { exp: function () { return this.ledgerHdrRows; }, value: "_lh" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "共 " + this.ledgerTotal + " 条流水 · 第 " + this.ledgerPage + "/" + this.ledgerTotalPages + " 页"; } }, classList: ["secTitle"] },
                    { type: "text", attr: { value: "点底部页码可快速跳页" }, classList: ["mutedSmall"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "lgempty" },
              repeat: { exp: function () { return this.ledgerEmptyRows; }, value: "_le" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [{ type: "text", attr: { value: "暂无积分变动明细记录" }, classList: ["mutedSmall"] }]
                }
              ]
            },
            SP.makeTopLoaderItem(),
            {
              type: "list-item",
              attr: { type: "lgrow" },
              repeat: { exp: function () { return this.ledgerRows; }, value: "tx" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["txCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["txTop"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.tx.label; } },
                          shown: function () { return !TS.shouldUseMarquee(this.tx.label, 11, this.mqOn); },
                          classList: ["txTitle"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.tx.label; } },
                          shown: function () { return TS.shouldUseMarquee(this.tx.label, 11, this.mqOn); },
                          classList: ["txTitleMq"]
                        },
                        { type: "text", attr: { value: function () { return this.tx.deltaText; } }, classList: function () { return ["txDelta", this.tx.pos ? "txPos" : "txNeg"]; } }
                      ]
                    },
                    { type: "text", attr: { value: function () { return this.tx.sub; } }, classList: ["txSub"] }
                  ]
                }
              ]
            },
            SP.makeBottomLoaderItem(),
            SP.makeEndItem(),
            {
              type: "list-item",
              attr: { type: "lgpg" },
              repeat: { exp: function () { return this.ledgerPagerRows; }, value: "_lp" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pgBar"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["pgBtn", this.ledgerPage > 1 ? "pgOn" : "pgOff"]; },
                      events: { click: function () { this.prevLedgerPage(); } },
                      children: [{ type: "text", attr: { value: "上页" }, classList: ["pgTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["pgJumpPill"],
                      events: { click: function () { this.openLedgerPageJump(); } },
                      children: [{ type: "text", attr: { value: function () { return this.ledgerPage + " / " + this.ledgerTotalPages; } }, classList: ["pgJumpTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["pgBtn", this.ledgerPage < this.ledgerTotalPages ? "pgOn" : "pgOff"]; },
                      events: { click: function () { this.nextLedgerPage(); } },
                      children: [{ type: "text", attr: { value: "下页" }, classList: ["pgTxt"] }]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "42px", paddingLeft: "8px", paddingRight: "8px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "34px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic18": { width: "18px", height: "18px" },
      ".ic16": { width: "16px", height: "16px" },
      ".hTitle": { width: "148px", height: "24px", fontSize: "15px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".listBox": { width: "240px", height: "198px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingBottom: "8px", flexDirection: "column" },
      ".heroCard": { width: "224px", padding: "12px", borderRadius: "18px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.primaryContainer, flexDirection: "column" },
      ".heroTop": { width: "198px", flexDirection: "row", alignItems: "center", marginBottom: "8px" },
      ".coinBig": { width: "36px", height: "36px", marginRight: "10px" },
      ".heroMeta": { width: "152px", flexDirection: "column" },
      ".heroLbl": { fontSize: "11px", color: TS.COLORS.onPrimaryContainer },
      ".heroVal": { fontSize: "21px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".statRow": { width: "198px", flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" },
      ".statChip": { width: "62px", paddingTop: "5px", paddingBottom: "5px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh, alignItems: "center", flexDirection: "column" },
      ".statLbl": { fontSize: "10px", color: TS.COLORS.onSurfaceVariant },
      ".statNum": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface, marginTop: "2px" },
      ".capLine": { width: "198px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginBottom: "8px" },
      ".priBtn": { width: "198px", height: "36px", borderRadius: "18px", justifyContent: "center", alignItems: "center", "opacity:active": "0.8" },
      ".priHot": { backgroundColor: TS.COLORS.primary },
      ".priDone": { backgroundColor: TS.COLORS.surfaceDim },
      ".priTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".card": { width: "224px", padding: "10px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, flexDirection: "column" },
      ".secTitle": { width: "202px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".mutedSmall": { width: "202px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "5px" },
      ".tonalBtn": { width: "202px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.tealContainer, justifyContent: "center", alignItems: "center", marginTop: "8px", "opacity:active": "0.8" },
      ".tonalTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal },
      ".evCard": { width: "224px", padding: "10px", borderRadius: "14px", backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1px", borderColor: TS.COLORS.outline, flexDirection: "column" },
      ".evTitle": { width: "202px", fontSize: "13px", fontWeight: "bold", color: "#FFD54F" },
      ".evTitleMq": { width: "202px", height: "19px", fontSize: "13px", fontWeight: "bold", color: "#FFD54F" },
      ".evSub": { width: "202px", fontSize: "11px", color: TS.COLORS.onSurfaceBody, marginTop: "3px" },
      ".entryCard": { width: "224px", padding: "12px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".entryLeft": { width: "180px", flexDirection: "column" },
      ".entryTitle": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".entrySub": { fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px" },
      ".txCard": { width: "224px", padding: "10px", borderRadius: "14px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, flexDirection: "column" },
      ".txTop": { width: "202px", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
      ".txTitle": { width: "144px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".txTitleMq": { width: "144px", height: "18px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".txDelta": { fontSize: "13px", fontWeight: "bold" },
      ".txPos": { color: "#69F0AE" },
      ".txNeg": { color: "#FF8A65" },
      ".txSub": { width: "202px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px" },
      ".pgBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "224px", height: "36px" },
      ".pgBtn": { width: "58px", height: "34px", borderRadius: "17px", justifyContent: "center", alignItems: "center" },
      ".pgOn": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pgOff": { backgroundColor: TS.COLORS.card, opacity: 0.45 },
      ".pgTxt": { fontSize: "12px", color: TS.COLORS.onSurface, fontWeight: "bold" },
      ".pgJumpPill": { width: "96px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.primaryContainer, justifyContent: "center", alignItems: "center" },
      ".pgJumpTxt": { fontSize: "12px", color: TS.COLORS.onPrimaryContainer, fontWeight: "bold" },
      ".legalBtn": { width: "224px", height: "36px", borderRadius: "18px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center", marginBottom: "8px" },
      ".legalTxt": { fontSize: "12px", color: "#FFB74D", fontWeight: "bold" },
      ".dynLoadItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "36px" },
      ".dynAnim": { width: "22px", height: "22px", marginRight: "6px" },
      ".dynTxt": { fontSize: "12px", color: "#9A9AA2" },
      ".dynEndItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "28px", marginBottom: "6px" },
      ".dynEndTxt": { fontSize: "11px", color: "#6E707A", textAlign: "center" },
      "@MEDIA": [
        {
          condition: "screen and (min-height: 270px)",
          ".page": { height: "280px" },
          ".listBox": { height: "238px" }
        },
        {
          condition: "screen and (min-height: 310px)",
          ".page": { height: "320px" },
          ".listBox": { height: "278px" }
        },
        {
          condition: "screen and (min-height: 350px)",
          ".page": { height: "360px" },
          ".listBox": { height: "318px" }
        },
        {
          condition: "screen and (min-height: 380px)",
          ".page": { height: "390px" },
          ".listBox": { height: "348px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          inLedger: false,
          loadRows: [1],
          hubRows: [],
          hubEvents: [],
          ledgerHdrRows: [],
          ledgerPagerRows: [],
          ledgerEmptyRows: [],
          ledgerRows: [],
          dynamicMode: false,
          dynTopRows: [],
          dynBotRows: [],
          dynEndRows: [],
          loadingImgs: [],
          ledgerPage: 1,
          ledgerTotalPages: 1,
          ledgerTotal: 0,
          checkingIn: false,
          claiming: false,
          balance: 0,
          totalEarned: 0,
          creatorEarned: 0,
          unlockedCount: 0,
          maxPrice: 50,
          checkedInToday: false,
          events: [],
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function () {
        var self = this;
        bridge.enableSwipeBack();
        TS.syncMqPrefs(self, cache);
        self._pager = SP.createPager({ textOnly: true, staticHeadCount: 0 });
        self._perf = perf.enterPage(false);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        self.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        SP.readListPrefs(cache, function (lp) {
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self._lowData = lp.lowData;
          self.loadHub();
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
        SP.readListPrefs(cache, function (lp) {
          var changed = self._listPrefMode && self._listPrefMode !== lp.mode;
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self._lowData = lp.lowData;
          if (changed && self.inLedger) self.loadLedgerPage(1);
        });
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._pageJumpResult && def._pageJumpResult.key === "credits_ledger_page") {
          var targetP = Math.max(1, Number(def._pageJumpResult.page || 1));
          def._pageJumpResult = null;
          if (this.inLedger && targetP !== this.ledgerPage) {
            this.loadLedgerPage(targetP);
          }
        }
      },
      handleBack: function () {
        if (this.inLedger) {
          var dom = (this.$element && typeof this.$element === "function") ? this.$element("creditsList") : null;
          if (this._pager) this._pager.bindList(dom, "classic", this._antiCrash, this._lowData);
          this.dynamicMode = false;
          this.inLedger = false;
          this.ledgerHdrRows = [];
          this.ledgerPagerRows = [];
          this.ledgerEmptyRows = [];
          this.ledgerRows = [];
          this.dynTopRows = [];
          this.dynBotRows = [];
          this.dynEndRows = [];
          this.loadRows = [];
          this.hubRows = [1];
          this.hubEvents = this.events.slice(0);
          return;
        }
        bridge.navBack();
      },
      reloadCurrent: function () {
        if (this.inLedger) this.loadLedgerPage(this.ledgerPage);
        else this.loadHub();
      },
      loadHub: function () {
        var self = this;
        var dom = (self.$element && typeof self.$element === "function") ? self.$element("creditsList") : null;
        if (self._pager) self._pager.bindList(dom, "classic", self._antiCrash, self._lowData);
        self.dynamicMode = false;
        self.inLedger = false;
        self.loadRows = [1];
        self.hubRows = [];
        self.hubEvents = [];
        self.ledgerHdrRows = [];
        self.ledgerEmptyRows = [];
        self.ledgerRows = [];
        api.getCreditsMe(function (ok, data) {
          self.loadRows = [];
          self.hubRows = [1];
          if (ok && data && data.ok && data.credits) {
            var c = data.credits;
            self.balance = Number(c.balance || 0);
            self.totalEarned = Number(c.totalEarned || 0);
            self.creatorEarned = Number(c.totalCreatorIncentive || c.totalCreatorEarned || 0);
            self.unlockedCount = Number(c.unlockedCount || 0);
            self.maxPrice = Number(c.maxPrice || c.maxCreatorPrice || 50);
            self.checkedInToday = !!c.checkedInToday;
            self.events = data.events || [];
            self.hubEvents = self.events.slice(0);
          }
        });
      },
      openLedgerView: function () {
        this.inLedger = true;
        this.loadLedgerPage(1);
      },
      _mapLedgerRows: function (raw, maxCnt) {
        var rows = [];
        for (var i = 0; i < raw.length && i < maxCnt; i++) {
          var e = raw[i];
          var d = Number(e.delta || 0);
          var k = String(e.kind || e.type || "other");
          rows.push({
            label: KIND_LABELS[k] || String(e.title || k),
            deltaText: (d >= 0 ? "+" : "") + d,
            pos: d >= 0,
            sub: fmtShortTs(e.ts) + " · 余额 " + Number(e.balanceAfter || 0)
          });
        }
        return rows;
      },
      _commitLedgerPager: function (st) {
        this.ledgerRows = st.items || [];
        this.ledgerPage = st.bottomPage || 1;
        this.ledgerTotalPages = st.totalPages || 1;
        this.ledgerEmptyRows = this.ledgerRows.length ? [] : [1];
        var wantPg = !this.dynamicMode && this.ledgerTotalPages > 1;
        if (wantPg !== (this.ledgerPagerRows.length > 0)) this.ledgerPagerRows = wantPg ? [1] : [];
        var wantTop = !!(this.dynamicMode && st.isTopLoading);
        var wantBot = !!(this.dynamicMode && st.isBottomLoading);
        var wantEnd = !!(this.dynamicMode && st.isLastPage && !st.isBottomLoading && this.ledgerRows.length > 0);
        if (wantTop !== (this.dynTopRows.length > 0)) this.dynTopRows = wantTop ? [1] : [];
        if (wantBot !== (this.dynBotRows.length > 0)) this.dynBotRows = wantBot ? [1] : [];
        if (wantEnd !== (this.dynEndRows.length > 0)) this.dynEndRows = wantEnd ? [1] : [];
      },
      onListBottom: function () {
        var self = this;
        if (!self.inLedger || !self.dynamicMode || !self._pager) return;
        self._pager.loadNext(function (pg, ps, done) {
          api.getCreditsLedger(pg, ps, function (ok, data) {
            if (ok && data && data.ok) done(true, self._mapLedgerRows(data.entries || [], ps), Math.max(1, Number(data.totalPages || 1)), Number(data.total || 0));
            else done(false, [], 1, 0);
          });
        }, function (st) { self._commitLedgerPager(st); });
      },
      onListTop: function () {
        var self = this;
        if (!self.inLedger || !self.dynamicMode || !self._pager) return;
        self._pager.loadPrev(function (pg, ps, done) {
          api.getCreditsLedger(pg, ps, function (ok, data) {
            if (ok && data && data.ok) done(true, self._mapLedgerRows(data.entries || [], ps), Math.max(1, Number(data.totalPages || 1)), Number(data.total || 0));
            else done(false, [], 1, 0);
          });
        }, function (st) { self._commitLedgerPager(st); });
      },
      loadLedgerPage: function (pg) {
        var self = this;
        var p = Math.max(1, Number(pg || 1));
        var dom = (self.$element && typeof self.$element === "function") ? self.$element("creditsList") : null;
        self.dynamicMode = self._pager ? self._pager.bindList(dom, self._listPrefMode || "dynamic", self._antiCrash, self._lowData) : false;
        var ps = self._pager ? self._pager.state.pageSize : PAGE_SIZE;
        var pSeq = self._pager ? self._pager.resetToFirstPage(p) : 0;
        self.ledgerPage = p;
        self.loadRows = [1];
        self.hubRows = [];
        self.hubEvents = [];
        self.ledgerHdrRows = [];
        self.ledgerPagerRows = [];
        self.ledgerEmptyRows = [];
        self.ledgerRows = [];
        self.dynTopRows = [];
        self.dynBotRows = [];
        self.dynEndRows = [];
        api.getCreditsLedger(p, ps, function (ok, data, err) {
          self.loadRows = [];
          if (!ok || !data || !data.ok) {
            bridge.toast(api.humanError(data, err, "加载明细失败"));
            self.ledgerHdrRows = [1];
            self.ledgerEmptyRows = [1];
            return;
          }
          self.ledgerPage = Math.max(1, Number(data.page || p));
          self.ledgerTotalPages = Math.max(1, Number(data.totalPages || 1));
          self.ledgerTotal = Number(data.total || 0);
          var rows = self._mapLedgerRows(data.entries || [], ps);
          self.ledgerHdrRows = [1];
          if (self.dynamicMode && self._pager) {
            self._pager.applyInitialPage(pSeq, self.ledgerPage, rows, self.ledgerTotalPages, self.ledgerTotal, function (st) {
              self._commitLedgerPager(st);
            });
          } else {
            self.ledgerPagerRows = self.ledgerTotalPages > 1 ? [1] : [];
            self.ledgerRows = rows;
            self.ledgerEmptyRows = rows.length ? [] : [1];
          }
        });
      },
      prevLedgerPage: function () {
        if (this.dynamicMode) return;
        if (this.ledgerPage > 1) this.loadLedgerPage(this.ledgerPage - 1);
      },
      nextLedgerPage: function () {
        if (this.dynamicMode) return;
        if (this.ledgerPage < this.ledgerTotalPages) this.loadLedgerPage(this.ledgerPage + 1);
      },
      openLedgerPageJump: function () {
        if (this.dynamicMode) return;
        if (this.ledgerTotalPages <= 1) {
          bridge.toast("共 1 页，无需跳页");
          return;
        }
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pageJumpResult = null;
          def._pageJumpCtx = {
            key: "credits_ledger_page",
            title: "积分明细跳页",
            curPage: this.ledgerPage,
            totalPages: this.ledgerTotalPages
          };
        }
        bridge.navPush("pagejump", {
          key: "credits_ledger_page",
          title: "积分明细跳页",
          curPage: String(this.ledgerPage),
          totalPages: String(this.ledgerTotalPages)
        });
      },
      doCheckin: function () {
        var self = this;
        if (self.checkingIn) return;
        if (self.checkedInToday) {
          bridge.toast("今日已完成签到");
          return;
        }
        self.checkingIn = true;
        api.doCreditCheckin(function (ok, res, err) {
          self.checkingIn = false;
          if (!ok || !res || !res.ok) {
            bridge.toast(api.humanError(res, err, "签到失败"));
            if (res && res.alreadyCheckedIn) self.checkedInToday = true;
            return;
          }
          bridge.toast(res.message || ("签到成功 +" + Number(res.reward || 0) + " Credit"));
          self.loadHub();
        });
      },
      openCodeInput: function () {
        var self = this;
        bridge.openInputMethod({ inputText: "", confirmText: "兑换", maxLength: 32 }, function (ok, txt) {
          if (!ok) return;
          var code = String(txt || "").replace(/^\s+|\s+$/g, "");
          if (!code) return;
          api.claimCreditEvent({ code: code }, function (ok2, res, err) {
            if (!ok2 || !res || !res.ok) {
              bridge.toast(api.humanError(res, err, "兑换失败"));
              return;
            }
            bridge.toast(res.message || ("领取成功 +" + Number(res.reward || 0) + " Credit"));
            self.loadHub();
          });
        });
      },
      claimPublicEvent: function (ev) {
        var self = this;
        if (!ev || self.claiming) return;
        if (ev.claimed) { bridge.toast("您已领取过该活动"); return; }
        if (ev.exhausted) { bridge.toast("该活动名额已领完"); return; }
        if (ev.requiresCode) { self.openCodeInput(); return; }
        self.claiming = true;
        api.claimCreditEvent({ eventId: ev.eventId || ev.id }, function (ok, res, err) {
          self.claiming = false;
          if (!ok || !res || !res.ok) {
            bridge.toast(api.humanError(res, err, "领取失败"));
            return;
          }
          bridge.toast(res.message || ("领取成功 +" + Number(res.reward || 0) + " Credit"));
          self.loadHub();
        });
      }
    }
  };
};
