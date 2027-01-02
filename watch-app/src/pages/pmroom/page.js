// Tovi Play Watch Private Messages (私信) & 5-Member Collaboration Group Room (协作组)
// WeChat Watch Edition · Reuses proven composer (100 HD Noto PNG emojis + native IME)
// Strict ES5 · Zero XTC ACE Lite layout glitches · Zero "聊天" wording
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var emoji = toviRequire("emoji");

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function safeAv(u) {
    var s = String(u || "");
    if (!s || s.indexOf(".svg") >= 0 || (s.indexOf("/") === 0 && s.indexOf("/common/") !== 0)) {
      return "/common/img/ic/person.png";
    }
    return s;
  }

  function decodeEmojiCodes(raw) {
    var s = String(raw || "");
    if (s.indexOf("[e") < 0) return s;
    return s.replace(/\[e(\d{2})\]/g, function (m, num) {
      var idx = parseInt(num, 10);
      if (emoji && emoji.LIST && idx >= 0 && idx < emoji.LIST.length) {
        return emoji.LIST[idx].ch;
      }
      return m;
    });
  }

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        // 3-Slot Compact 38px Header: Left Back | Center Name | Right 详情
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
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic16"] }]
            },
            {
              type: "text",
              attr: { value: function () { return trimText(this.roomTitle || "私信", 8); } },
              shown: function () { return !TS.shouldUseMarquee(this.roomTitle || "私信", 7, this.mqOn); },
              classList: ["hTitle"]
            },
            {
              type: "marquee",
              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.roomTitle || "私信"; } },
              shown: function () { return TS.shouldUseMarquee(this.roomTitle || "私信", 7, this.mqOn); },
              classList: ["hTitleMq"]
            },
            {
              type: "div",
              attr: {},
              classList: ["hDetBtn"],
              events: { click: function () { this.openDetail(); } },
              children: [{ type: "text", attr: { value: "详情" }, classList: ["hDetTxt"] }]
            }
          ]
        },
        // Multi-Select Forward Top Bar (only shown when multi-select is active)
        {
          type: "div",
          attr: {},
          shown: function () { return this.selectMode; },
          classList: ["selBar"],
          children: [
            { type: "text", attr: { value: function () { return "已选 " + this.selCount + " 条"; } }, classList: ["selBarTxt"] },
            {
              type: "div",
              attr: {},
              classList: ["selGoBtn"],
              events: { click: function () { this.openForwardPicker(); } },
              children: [{ type: "text", attr: { value: "转发" }, classList: ["selGoTxt"] }]
            },
            {
              type: "div",
              attr: {},
              classList: ["selCanBtn"],
              events: { click: function () { this.exitSelectMode(); } },
              children: [{ type: "text", attr: { value: "取消" }, classList: ["selCanTxt"] }]
            }
          ]
        },
        // Clean WeChat-Watch Message Stream (ALWAYS VISIBLE <list> - zero ACE Lite hide glitches!)
        {
          type: "list",
          id: "pmList",
          attr: { id: "pmList" },
          classList: function () { return [this.selectMode ? "streamSel" : "stream"]; },
          children: [
            // Banner item inside stream so it scrolls away naturally and saves screen height!
            {
              type: "list-item",
              attr: { type: "topinfo" },
              repeat: { exp: function () { return this.bannerRows; }, value: "bn" },
              classList: ["sysWrap"],
              children: [
                { type: "text", attr: { value: function () { return this.bn.text; } }, classList: ["bannerPill"] }
              ]
            },
            {
              type: "list-item",
              attr: { type: "tsep" },
              repeat: { exp: function () { return this.msgRows; }, value: "m" },
              classList: ["mItem"],
              children: [
                // Time Divider Pill
                {
                  type: "div",
                  attr: {},
                  shown: function () { return !!this.m.timeSep; },
                  classList: ["timeWrap"],
                  children: [{ type: "text", attr: { value: function () { return this.m.timeSep; } }, classList: ["timePill"] }]
                },
                // Empty / System Notice
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.m.rowKind === "empty" || this.m.rowKind === "sys"; },
                  classList: ["sysWrap"],
                  events: { click: function () { if (this.m.rowKind === "empty") this.loadRoom(false); } },
                  children: [{ type: "text", attr: { value: function () { return this.m.text; } }, classList: ["sysTxt"] }]
                },
                // Peer Message Row (Left Avatar + Rounded Card Bubble)
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.m.rowKind === "msg" && !this.m.isMine; },
                  classList: ["rowPeer"],
                  events: {
                    click: function () { this.onTapMsg(this.m); },
                    longpress: function () { this.onLongPressMsg(this.m); }
                  },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.selectMode && !this.m.recalled; },
                      classList: function () { return ["selDot", this.m.selected ? "selDotOn" : "selDotOff"]; },
                      children: [{ type: "text", attr: { value: function () { return this.m.selected ? "✓" : ""; } }, classList: ["selDotTxt"] }]
                    },
                    { type: "image", attr: { src: function () { return this.m.avatar; } }, classList: ["mAv"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["colPeer"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.m.senderShort; } },
                          shown: function () { return this.isGroup; },
                          classList: ["nickPeer"]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["bubPeer", this.m.recalled ? "bubRec" : ""]; },
                          children: [
                            { type: "text", attr: { value: function () { return this.m.quoteLine; } }, shown: function () { return !!this.m.quoteLine; }, classList: ["qPeer"] },
                            { type: "text", attr: { value: function () { return this.m.mentionLine; } }, shown: function () { return !!this.m.mentionLine; }, classList: ["atPeer"] },
                            {
                              type: "div",
                              attr: {},
                              shown: function () { return !!this.m.cardTitle; },
                              classList: function () { return ["cardBox", this.m.cardCls || "cardWork"]; },
                              events: { click: function () { this.onTapCard(this.m); } },
                              children: [
                                { type: "text", attr: { value: function () { return this.m.cardTag; } }, classList: ["cardTag"] },
                                { type: "text", attr: { value: function () { return this.m.cardTitle; } }, classList: ["cardTitle"] },
                                { type: "text", attr: { value: function () { return this.m.cardSub; } }, shown: function () { return !!this.m.cardSub; }, classList: ["cardSub"] }
                              ]
                            },
                            {
                              type: "div",
                              attr: {},
                              shown: function () { return !!this.m.bodyText; },
                              children: [
                                emoji.makeRichBox(
                                  function () { return !!(this.m && this.m.hasEm); },
                                  function () { return (this.m && this.m.bodyText) || ""; },
                                  function () { return (this.m && this.m.emRows) || []; },
                                  "txtPeer",
                                  "em16"
                                )
                              ]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                },
                // Mine Message Row (Right WeChat-Emerald Rounded Bubble)
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.m.rowKind === "msg" && this.m.isMine; },
                  classList: ["rowMine"],
                  events: {
                    click: function () { this.onTapMsg(this.m); },
                    longpress: function () { this.onLongPressMsg(this.m); }
                  },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.selectMode && !this.m.recalled; },
                      classList: function () { return ["selDot", this.m.selected ? "selDotOn" : "selDotOff"]; },
                      children: [{ type: "text", attr: { value: function () { return this.m.selected ? "✓" : ""; } }, classList: ["selDotTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["bubMine", this.m.recalled ? "bubRec" : ""]; },
                      children: [
                        { type: "text", attr: { value: function () { return this.m.quoteLine; } }, shown: function () { return !!this.m.quoteLine; }, classList: ["qMine"] },
                        { type: "text", attr: { value: function () { return this.m.mentionLine; } }, shown: function () { return !!this.m.mentionLine; }, classList: ["atMine"] },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return !!this.m.cardTitle; },
                          classList: function () { return ["cardBox", this.m.cardCls || "cardWork"]; },
                          events: { click: function () { this.onTapCard(this.m); } },
                          children: [
                            { type: "text", attr: { value: function () { return this.m.cardTag; } }, classList: ["cardTag"] },
                            { type: "text", attr: { value: function () { return this.m.cardTitle; } }, classList: ["cardTitle"] },
                            { type: "text", attr: { value: function () { return this.m.cardSub; } }, shown: function () { return !!this.m.cardSub; }, classList: ["cardSub"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return !!this.m.bodyText; },
                          children: [
                            emoji.makeRichBox(
                              function () { return !!(this.m && this.m.hasEm); },
                              function () { return (this.m && this.m.bodyText) || ""; },
                              function () { return (this.m && this.m.emRows) || []; },
                              "txtMine",
                              "em16"
                            )
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        },
        // Ultra-Clean 2-Button Bottom Bar (Reuses proven Composer Page for 100 HD PNG emojis + IME!)
        {
          type: "div",
          attr: {},
          classList: ["footBar"],
          children: [
            {
              type: "div",
              attr: {},
              classList: function () { return ["replyBtn", this.canSend ? "replyBtnOn" : "replyBtnOff"]; },
              events: { click: function () { this.openComposer(0, "", []); } },
              children: [
                { type: "image", attr: { src: "/common/img/ic/comment.png" }, classList: ["ic14"] },
                { type: "text", attr: { value: function () { return this.canSend ? "发私信 / 100表情" : "当前暂不可发"; } }, classList: ["replyTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: ["moreBtn"],
              events: { click: function () { this.openMoreActions(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/plus.png" }, classList: ["ic16"] }]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: "#000000" },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "38px", paddingLeft: "6px", paddingRight: "6px", backgroundColor: "#0D1017" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "30px", height: "30px", borderRadius: "11px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic16": { width: "16px", height: "16px" },
      ".ic14": { width: "14px", height: "14px", marginRight: "5px" },
      ".hTitle": { width: "146px", height: "22px", fontSize: "15px", fontWeight: "bold", textAlign: "center", color: "#FFFFFF", lines: 1, textOverflow: "ellipsis" },
      ".hTitleMq": { width: "146px", height: "22px", fontSize: "15px", fontWeight: "bold", color: "#FFFFFF" },
      ".hDetBtn": { justifyContent: "center", alignItems: "center", width: "42px", height: "28px", borderRadius: "11px", backgroundColor: "#14352A", "opacity:active": "0.7" },
      ".hDetTxt": { fontSize: "12px", fontWeight: "bold", color: "#4ADE80" },
      ".selBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "30px", backgroundColor: "#1E293B", paddingLeft: "8px", paddingRight: "8px" },
      ".selBarTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      ".selGoBtn": { paddingLeft: "10px", paddingRight: "10px", height: "22px", borderRadius: "11px", backgroundColor: "#059669", justifyContent: "center", alignItems: "center" },
      ".selGoTxt": { fontSize: "11px", fontWeight: "bold", color: "#FFFFFF" },
      ".selCanBtn": { paddingLeft: "8px", paddingRight: "8px", height: "22px", borderRadius: "11px", backgroundColor: "#334155", justifyContent: "center", alignItems: "center" },
      ".selCanTxt": { fontSize: "11px", color: "#E2E8F0" },
      ".stream": { flexDirection: "column", width: "240px", height: "162px" },
      ".streamSel": { flexDirection: "column", width: "240px", height: "132px" },
      ".mItem": { width: "240px", flexDirection: "column", alignItems: "center", paddingLeft: "6px", paddingRight: "6px", marginTop: "4px", marginBottom: "4px" },
      ".timeWrap": { width: "228px", justifyContent: "center", alignItems: "center", marginBottom: "5px" },
      ".timePill": { fontSize: "10px", color: "#94A3B8", backgroundColor: "#141821", paddingLeft: "8px", paddingRight: "8px", paddingTop: "2px", paddingBottom: "2px", borderRadius: "8px" },
      ".sysWrap": { width: "228px", justifyContent: "center", alignItems: "center", paddingTop: "3px", paddingBottom: "3px" },
      ".bannerPill": { fontSize: "10px", color: "#93C5FD", backgroundColor: "#131C2B", paddingLeft: "8px", paddingRight: "8px", paddingTop: "3px", paddingBottom: "3px", borderRadius: "9px", textAlign: "center" },
      ".sysTxt": { fontSize: "11px", color: "#94A3B8", backgroundColor: "#151924", paddingLeft: "9px", paddingRight: "9px", paddingTop: "4px", paddingBottom: "4px", borderRadius: "10px", textAlign: "center" },
      ".rowPeer": { width: "228px", flexDirection: "row", alignItems: "flex-start", justifyContent: "flex-start" },
      ".rowMine": { width: "228px", flexDirection: "row", alignItems: "flex-start", justifyContent: "flex-end" },
      ".mAv": { width: "26px", height: "26px", borderRadius: "13px", backgroundColor: "#1F2432", marginRight: "6px", marginTop: "2px", objectFit: "cover" },
      ".colPeer": { width: "184px", flexDirection: "column", alignItems: "flex-start" },
      ".nickPeer": { fontSize: "10px", color: "#94A3B8", marginBottom: "2px", marginLeft: "2px", lines: 1 },
      ".bubPeer": { width: "182px", borderRadius: "14px", backgroundColor: "#1C212E", borderWidth: "1px", borderColor: "#2B3245", paddingLeft: "9px", paddingRight: "9px", paddingTop: "7px", paddingBottom: "7px", flexDirection: "column" },
      ".bubMine": { width: "188px", borderRadius: "14px", backgroundColor: "#0A664F", paddingLeft: "9px", paddingRight: "9px", paddingTop: "7px", paddingBottom: "7px", flexDirection: "column" },
      ".bubRec": { backgroundColor: "#161922", borderWidth: "1px", borderColor: "#2A2F3E" },
      ".qPeer": { fontSize: "10px", color: "#94A3B8", backgroundColor: "#131722", borderRadius: "6px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "3px", paddingBottom: "3px", marginBottom: "4px" },
      ".qMine": { fontSize: "10px", color: "#D1FAE5", backgroundColor: "#074D3B", borderRadius: "6px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "3px", paddingBottom: "3px", marginBottom: "4px" },
      ".atPeer": { fontSize: "11px", fontWeight: "bold", color: "#60A5FA", marginBottom: "2px" },
      ".atMine": { fontSize: "11px", fontWeight: "bold", color: "#A7F3D0", marginBottom: "2px" },
      ".emBox": { flexDirection: "column", alignItems: "flex-start", width: "164px" },
      ".emLines": { flexDirection: "column", alignItems: "flex-start", width: "164px" },
      ".emLine": { flexDirection: "row", alignItems: "center", width: "164px", height: "20px" },
      ".emTxt": { height: "19px", fontSize: "13px", color: "#FFFFFF", lines: 1 },
      ".em16": { width: "16px", height: "16px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
      ".txtPeer": { width: "164px", fontSize: "13px", color: "#F8FAFC", lineHeight: "19px" },
      ".txtMine": { width: "168px", fontSize: "13px", color: "#FFFFFF", lineHeight: "19px" },
      ".cardBox": { width: "164px", borderRadius: "10px", paddingLeft: "7px", paddingRight: "7px", paddingTop: "6px", paddingBottom: "6px", marginBottom: "3px", flexDirection: "column" },
      ".cardWork": { backgroundColor: "#111827", borderWidth: "1px", borderColor: "#3B82F6" },
      ".cardBeta": { backgroundColor: "#231538", borderWidth: "1px", borderColor: "#A855F7" },
      ".cardRpk": { backgroundColor: "#0F291E", borderWidth: "1px", borderColor: "#22C55E" },
      ".cardFwd": { backgroundColor: "#182032", borderWidth: "1px", borderColor: "#64748B" },
      ".cardTag": { fontSize: "10px", fontWeight: "bold", color: "#93C5FD" },
      ".cardTitle": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF", marginTop: "2px", lines: 2, textOverflow: "ellipsis" },
      ".cardSub": { fontSize: "11px", color: "#CBD5E1", marginTop: "2px", lines: 1, textOverflow: "ellipsis" },
      ".selDot": { width: "18px", height: "18px", borderRadius: "9px", justifyContent: "center", alignItems: "center", marginRight: "4px", marginTop: "6px" },
      ".selDotOn": { backgroundColor: "#10B981" },
      ".selDotOff": { backgroundColor: "#1E293B", borderWidth: "1px", borderColor: "#64748B" },
      ".selDotTxt": { fontSize: "11px", fontWeight: "bold", color: "#FFFFFF" },
      ".footBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "40px", backgroundColor: "#0D1017", paddingLeft: "8px", paddingRight: "8px" },
      ".replyBtn": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "172px", height: "32px", borderRadius: "16px", "opacity:active": "0.75" },
      ".replyBtnOn": { backgroundColor: "#059669" },
      ".replyBtnOff": { backgroundColor: "#262B38" },
      ".replyTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".moreBtn": { width: "44px", height: "32px", borderRadius: "16px", backgroundColor: "#1F2432", justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".stream": { height: "192px" }, ".streamSel": { height: "162px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".stream": { height: "192px" }, ".streamSel": { height: "162px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".stream": { height: "136px" }, ".streamSel": { height: "106px" } },
        { condition: "screen and (width: 320) and (height: 380)", ".page": { height: "285px" }, ".stream": { height: "207px" }, ".streamSel": { height: "177px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".stream": { height: "242px" }, ".streamSel": { height: "212px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".stream": { height: "282px" }, ".streamSel": { height: "252px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          tid: "",
          title: "",
          roomTitle: "私信",
          isGroup: false,
          canSend: true,
          meta: null,
          bannerRows: [],
          rawMsgs: [],
          msgRows: [{ rowKind: "empty", text: "加密载入私信中..." }],
          selectMode: false,
          selectedMap: {},
          selCount: 0,
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        TS.syncMqPrefs(this, cache);
        var p = bridge.readRouteParams(this, params, "pmroom", ["tid", "title"]);
        this.tid = String(p.tid || "");
        this.roomTitle = String(p.title || "私信");
        this._pollDelay = 4000;
        this._pollTimer = null;
        this._alive = true;
        this.loadRoom(false);
      },
      onShow: function () {
        var self = this;
        self._alive = true;
        TS.syncMqPrefs(self, cache);
        var def = self.$app && self.$app.$def && self.$app.$def.data;
        if (def && def._pmRoomDissolved === self.tid) {
          def._pmRoomDissolved = "";
          bridge.navBack();
          return;
        }
        // Handle return from proven Composer page (mode="pm")
        if (def && def._composerDone && def._composerDone.mode === "pm" && def._composerDone.tid === self.tid) {
          var sentMsg = def._composerDone.message;
          def._composerDone = null;
          if (sentMsg) {
            self.rawMsgs.push(sentMsg);
            self._mapRows();
            self._scrollToBottom();
          }
          self.loadRoom(false);
          return;
        }
        // Handle return from native Picker (long-press actions / share / @mention / forward)
        if (def && def._pickerResult && String(def._pickerResult.key || "").indexOf("pm_") === 0) {
          var pk = def._pickerResult;
          def._pickerResult = null;
          self._handlePickerChoice(String(pk.key), String(pk.value || ""));
          return;
        }
        if (def && def._pmRoomNeedRefresh) {
          def._pmRoomNeedRefresh = false;
          self.loadRoom(false);
        } else {
          self._schedulePoll();
        }
      },
      onHide: function () {
        this._alive = false;
        this._stopPoll();
      },
      onDestroy: function () {
        this._alive = false;
        this._stopPoll();
      },
      _stopPoll: function () {
        if (this._pollTimer) { clearTimeout(this._pollTimer); this._pollTimer = null; }
      },
      _schedulePoll: function () {
        var self = this;
        self._stopPoll();
        if (!self._alive || !self.tid) return;
        self._pollTimer = setTimeout(function () {
          self._pollTimer = null;
          if (!self._alive) return;
          self.loadRoom(true);
        }, self._pollDelay || 4000);
      },
      _openPicker: function (key, title, sub, options) {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerCtx = { key: key, title: title, sub: sub || "", current: "", options: options || [] };
        }
        bridge.navPush("picker", { key: key });
      },
      openComposer: function (quoteSeq, quoteAuthor, mentions) {
        if (!this.canSend) {
          bridge.toast("当前状态暂不可发送（需互关解锁）");
          return;
        }
        var payload = {
          mode: "pm",
          pmTid: this.tid,
          pmQuoteSeq: Number(quoteSeq || 0),
          pmMentions: mentions || [],
          itemName: trimText(this.roomTitle || "发送私信", 7),
          replyToAuthor: String(quoteAuthor || "")
        };
        try {
          if (this.$app && this.$app.$def && this.$app.$def.data) {
            this.$app.$def.data._composerPayload = payload;
          }
        } catch (e) {}
        bridge.navPush("composer", { mode: "pm" });
      },
      openMoreActions: function () {
        if (!this.canSend) {
          bridge.toast("当前状态暂不可发送");
          return;
        }
        var opts = [
          { id: "work", label: "分享已过审正式作品", desc: "发送官方卡片至当前私信/协作组" },
          { id: "beta", label: "一键带码发内测作品", desc: "对方点击即可自动兑换内测资格" }
        ];
        if (this.isGroup && this.meta && this.meta.members && this.meta.members.length) {
          opts.unshift({ id: "at", label: "@提及 协作成员发私信", desc: "点选要提醒的组员并进入编辑页" });
        }
        this._openPicker("pm_more", "快捷工具", "选择要插入或分享的内容", opts);
      },
      _loadSharePicker: function (kind) {
        var self = this;
        bridge.toast("读取可分享作品...");
        api.getPmShareCandidates(kind, "", function (ok, res) {
          var items = (ok && res && res.items) ? res.items : [];
          if (!items.length) {
            bridge.toast(kind === "beta" ? "暂无可分享的内测作品" : "暂无已过审作品");
            return;
          }
          var opts = [];
          for (var i = 0; i < items.length && i < 20; i++) {
            opts.push({
              id: String(items[i].itemId),
              label: trimText(items[i].name || items[i].itemId, 13),
              desc: kind === "beta" ? ("内测邀请码: " + String(items[i].redeemCode || "")) : String(items[i].category || items[i].store || "")
            });
          }
          self._openPicker(kind === "beta" ? "pm_sh_beta" : "pm_sh_work", kind === "beta" ? "选择内测作品(自动带码)" : "选择正式作品", "点选即发送", opts);
        });
      },
      openForwardPicker: function () {
        var self = this;
        if (self.selCount <= 0) { bridge.toast("请先点选要转发的私信"); return; }
        api.getPmThreads(function (ok, res) {
          var list = (ok && res && res.threads) ? res.threads : [];
          var opts = [];
          for (var i = 0; i < list.length; i++) {
            var t = list[i];
            if (!t || t.threadId === self.tid) continue;
            if (t.kind === "group" || t.isMutual) {
              opts.push({ id: String(t.threadId), label: (t.kind === "group" ? "[协作组] " : "[互关] ") + trimText(t.title || "", 11), desc: "安全复审后转发" });
            }
          }
          if (!opts.length) { bridge.toast("暂无其他可转发的协作组或互关私信"); return; }
          self._openPicker("pm_fwd_dst", "选择转发目标", "共选中 " + self.selCount + " 条私信", opts);
        });
      },
      _handlePickerChoice: function (key, val) {
        var self = this;
        if (!val) return;
        if (key === "pm_more") {
          if (val === "at" && self.meta && self.meta.members) {
            var mOpts = [];
            for (var i = 0; i < self.meta.members.length; i++) {
              var mm = self.meta.members[i];
              mOpts.push({ id: String(mm.token), label: "@" + String(mm.nickname || mm.token), desc: mm.role === "owner" ? "协作组组长" : "协作成员" });
            }
            self._openPicker("pm_pick_at", "选择 @提及 成员", "选中后进入全屏私信编辑页", mOpts);
          } else if (val === "work" || val === "beta") {
            self._loadSharePicker(val);
          }
          return;
        }
        if (key === "pm_pick_at") {
          self.openComposer(0, "", [val]);
          return;
        }
        if (key === "pm_sh_work" || key === "pm_sh_beta") {
          api.sendPmMessage(self.tid, { msgType: key === "pm_sh_beta" ? "beta_card" : "work_card", itemId: val }, function (ok, res, err) {
            if (ok && res && res.message) {
              self.rawMsgs.push(res.message);
              self._mapRows();
              self._scrollToBottom();
              bridge.toast("作品卡片已发送");
            } else {
              bridge.toast(api.humanError(res, err, "发送失败"));
            }
          });
          return;
        }
        if (key === "pm_fwd_dst") {
          var seqs = [];
          var k;
          for (k in self.selectedMap) {
            if (Object.prototype.hasOwnProperty.call(self.selectedMap, k) && self.selectedMap[k]) seqs.push(Number(k));
          }
          api.forwardPmMessages(self.tid, val, seqs, function (ok, res, err) {
            bridge.toast(ok ? String((res && res.message) || "转发成功") : api.humanError(res, err, "转发失败"));
            if (ok) self.exitSelectMode();
          });
          return;
        }
        if (key === "pm_msg_act" && self._actMsg) {
          var tm = self._actMsg;
          self._actMsg = null;
          if (val === "quote") {
            self.openComposer(tm.seq, tm.senderShort, []);
          } else if (val === "select") {
            self.selectMode = true;
            self.selectedMap = {};
            self.selectedMap[String(tm.seq)] = true;
            self.selCount = 1;
            self._mapRows();
          } else if (val === "recall") {
            api.recallPmMessage(self.tid, tm.seq, function (ok, res, err) {
              if (ok) {
                for (var j = 0; j < self.rawMsgs.length; j++) {
                  if (Number(self.rawMsgs[j].seq) === Number(tm.seq)) {
                    self.rawMsgs[j].recalled = true; self.rawMsgs[j].text = ""; self.rawMsgs[j].card = null;
                  }
                }
                self._mapRows();
                bridge.toast("已撤回");
              } else bridge.toast(api.humanError(res, err, "撤回失败"));
            });
          } else if (val === "report") {
            api.reportPmMessage(self.tid, tm.seq, "手表端举报疑似违规私信", function (ok, res, err) {
              bridge.toast(ok ? String((res && res.message) || "已锁定单条证据提交审核") : api.humanError(res, err, "举报失败"));
            });
          }
        }
      },
      _mapRows: function () {
        var out = [];
        var i;
        if (!this.rawMsgs || !this.rawMsgs.length) {
          out.push({ rowKind: "empty", text: "暂无私信记录 · 点下方发私信开始沟通" });
          this.msgRows = out;
          return;
        }
        var prevTs = 0;
        for (i = 0; i < this.rawMsgs.length; i++) {
          var m = this.rawMsgs[i];
          if (!m) continue;
          var ts = Number(m.createdAt || 0);
          var tSep = "";
          if (ts && (!prevTs || ts - prevTs >= 300)) {
            tSep = String(m.createdAtText || "");
            prevTs = ts;
          }
          if (m.msgType === "system_notice") {
            out.push({ rowKind: "sys", seq: m.seq, timeSep: tSep, text: decodeEmojiCodes(m.text || "") });
            continue;
          }
          var sName = (m.sender && m.sender.nickname) ? String(m.sender.nickname) : "";
          var qLine = "";
          if (!m.recalled && m.quote && m.quote.preview) {
            qLine = "引用 " + String(m.quote.senderName || "") + "：" + trimText(decodeEmojiCodes(m.quote.preview), 16);
          }
          var mLine = "";
          if (!m.recalled && m.mentions && m.mentions.length) {
            var mp = [];
            for (var j = 0; j < m.mentions.length; j++) mp.push("@" + String(m.mentions[j].nickname || ""));
            mLine = mp.join(" ");
          }
          var cTag = "";
          var cTitle = "";
          var cSub = "";
          var cCls = "cardWork";
          var card = (!m.recalled && m.card) ? m.card : null;
          if (card) {
            if (m.msgType === "work_card") {
              cTag = "官方已过审作品 · 点开";
              cTitle = String(card.name || "作品");
              cSub = card.store === "rpk" ? "RPK 应用" : "个性主题";
              cCls = "cardWork";
            } else if (m.msgType === "beta_card") {
              cTag = "内测作品 · 点此一键兑换";
              cTitle = String(card.name || "内测作品");
              cSub = "分享码：" + String(card.redeemCode || "");
              cCls = "cardBeta";
            } else if (m.msgType === "group_rpk") {
              cTag = "✔ 组内严审 RPK · 安装";
              cTitle = String(card.appName || "RPK") + " v" + String(card.versionName || "");
              cSub = Math.max(1, Math.round(Number(card.sizeBytes || 0) / 1024)) + "KB · " + String(card.aiVerdict || "SAFE");
              cCls = "cardRpk";
            } else if (m.msgType === "forward_bundle") {
              cTag = String(card.title || "转发私信记录");
              var ls = card.lines || [];
              var buf = [];
              for (var k = 0; k < ls.length && k < 3; k++) {
                buf.push(String(ls[k].sender || "") + ":" + trimText(decodeEmojiCodes(ls[k].text || ""), 14));
              }
              cTitle = buf.join("\n") || "转发内容";
              cSub = "共 " + ls.length + " 条转发";
              cCls = "cardFwd";
            }
          }
          var bodyTxt = m.recalled ? "该条私信已撤回" : decodeEmojiCodes(m.text || "");
          var hasEm = !m.recalled && emoji.hasEmoji(bodyTxt);
          out.push({
            rowKind: "msg",
            seq: Number(m.seq || 0),
            timeSep: tSep,
            msgType: String(m.msgType || "text"),
            isMine: !!m.isMine,
            recalled: !!m.recalled,
            canRecall: !!m.canRecall,
            selected: !!this.selectedMap[String(m.seq || 0)],
            avatar: safeAv((m.sender && (m.sender.watchAvatarUrl || m.sender.avatarUrl)) || ""),
            senderShort: trimText(sName, 8),
            quoteLine: qLine,
            mentionLine: mLine,
            cardTag: cTag,
            cardTitle: cTitle,
            cardSub: cSub,
            cardCls: cCls,
            card: card,
            bodyText: bodyTxt,
            hasEm: hasEm,
            emRows: hasEm ? emoji.packVisualRows(bodyTxt, 13, 6) : []
          });
        }
        this.msgRows = out;
      },
      loadRoom: function (incremental) {
        var self = this;
        if (!self.tid) return;
        var afterSeq = (incremental && self.rawMsgs.length > 0) ? Number(self.rawMsgs[self.rawMsgs.length - 1].seq || 0) : 0;
        api.getPmMessages(self.tid, afterSeq, function (ok, res, err) {
          if (!self._alive) return;
          if (!ok || !res) {
            if (!incremental) bridge.toast(api.humanError(res, err, "加载私信失败"));
            self._pollDelay = Math.min(20000, (self._pollDelay || 4000) * 2);
            self._schedulePoll();
            return;
          }
          if (res.meta) {
            self.meta = res.meta;
            self.roomTitle = String(res.meta.title || self.roomTitle || "私信");
            self.isGroup = res.meta.kind === "group";
            self.canSend = res.meta.canSend !== false;
            var hint = String(res.meta.limitHint || (self.isGroup ? ("5人协作组(" + res.meta.memberCount + "/5) · 全量AI严审") : "AES-256-GCM 密文存储 · 严禁站外引流"));
            self.bannerRows = [{ text: hint }];
          }
          var inc = res.messages || [];
          if (!incremental) {
            self.rawMsgs = inc;
            self._mapRows();
            self._pollDelay = 4000;
            self._scrollToBottom();
          } else if (inc.length > 0) {
            var seen = {};
            var merged = [];
            var i;
            for (i = 0; i < self.rawMsgs.length; i++) { seen[String(self.rawMsgs[i].seq)] = i; merged.push(self.rawMsgs[i]); }
            for (i = 0; i < inc.length; i++) {
              var key = String(inc[i].seq);
              if (seen[key] !== undefined) merged[seen[key]] = inc[i];
              else merged.push(inc[i]);
            }
            self.rawMsgs = merged;
            self._mapRows();
            self._pollDelay = 4000;
            self._scrollToBottom();
          } else {
            self._pollDelay = self._pollDelay < 10000 ? 10000 : 20000;
          }
          self._schedulePoll();
        });
      },
      _scrollToBottom: function () {
        var self = this;
        try {
          var dom = self.$element && self.$element("pmList");
          if (dom && dom.scrollTo && self.msgRows.length > 0) {
            dom.scrollTo({ index: self.msgRows.length });
          }
        } catch (e) {}
      },
      openDetail: function () {
        bridge.navPush("pmdetail", { tid: this.tid, title: this.roomTitle });
      },
      onTapMsg: function (m) {
        if (!m || m.recalled) return;
        if (this.selectMode) {
          var key = String(m.seq);
          if (this.selectedMap[key]) { delete this.selectedMap[key]; this.selCount = Math.max(0, this.selCount - 1); }
          else if (this.selCount < 10) { this.selectedMap[key] = true; this.selCount += 1; }
          this._mapRows();
        }
      },
      onLongPressMsg: function (m) {
        if (!m || m.recalled || this.selectMode) return;
        this._actMsg = m;
        var opts = [
          { id: "quote", label: "引用回复", desc: "带着这条内容打开编辑页回复" },
          { id: "select", label: "多选转发", desc: "转发到其他协作组或互关私信" }
        ];
        if (m.canRecall) opts.push({ id: "recall", label: "撤回此条私信", desc: "2 分钟内（或组长）可撤回" });
        if (!m.isMine) opts.push({ id: "report", label: "举报此条违规私信", desc: "仅锁定单条证据提交安全审核", tag: "举报", tagTone: "warn" });
        this._openPicker("pm_msg_act", "私信操作", "长按菜单 · 全部使用系统级原生组件", opts);
      },
      exitSelectMode: function () {
        this.selectMode = false;
        this.selectedMap = {};
        this.selCount = 0;
        this._mapRows();
      },
      onTapCard: function (m) {
        if (!m || !m.card || this.selectMode) return;
        var c = m.card;
        if (m.msgType === "work_card") {
          bridge.navPush(c.store === "rpk" ? "rpkdetail" : "detail", { id: String(c.itemId || "") });
          return;
        }
        if (m.msgType === "beta_card") {
          api.redeemBetaCode(String(c.redeemCode || ""), function (ok, res) {
            bridge.toast(ok ? String((res && res.message) || "内测资格已自动兑换") : "正在打开内测作品");
            bridge.navPush(c.store === "rpk" ? "rpkdetail" : "detail", { id: String(c.itemId || "") });
          });
          return;
        }
        if (m.msgType === "group_rpk") {
          var dlUrl = String(c.downloadUrl || "");
          if (dlUrl.indexOf("http") !== 0) dlUrl = cache.DEFAULT_API_BASE + dlUrl;
          cache.getPref("tovi_watch_token", "", function (tok) {
            var fullUrl = tok ? (dlUrl + (dlUrl.indexOf("?") >= 0 ? "&" : "?") + "token=" + encodeURIComponent(tok)) : dlUrl;
            var appObj = {
              id: String(c.rpkId || "group_rpk"),
              name: String(c.appName || "协作组RPK"),
              packageName: String(c.packageName || ""),
              versionName: String(c.versionName || "1.0"),
              sizeBytes: Number(c.sizeBytes || 0),
              rpkUrl: fullUrl,
              rpkFallbackUrl: fullUrl
            };
            bridge.navPush("rpkinstall", { method: "3", appJson: JSON.stringify(appObj) });
          });
        }
      }
    }
  };
};
