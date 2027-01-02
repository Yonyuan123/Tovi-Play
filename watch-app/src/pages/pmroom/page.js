// Tovi Play Watch Private Messages (私信) & 5-Member Collaboration Group Room (协作组)
// QQRT-inspired high-readability 240x240 OLED layout · Strict ES5 · Zero "聊天" wording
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

  function visibleLen(txt) {
    return String(txt || "").replace(/\[e(?:[0-8]\d|9[0-7])\]/g, "").replace(/^\s+|\s+$/g, "").length;
  }

  var QUICK_EMOJI_ROWS = [];
  (function () {
    var list = (emoji && emoji.LIST) ? emoji.LIST : [];
    for (var r = 0; r < 4; r++) {
      var row = { idx: r };
      for (var c = 0; c < 6; c++) {
        var idx = r * 6 + c;
        if (idx < list.length) {
          row["c" + c] = { code: "[e" + (idx < 10 ? ("0" + idx) : String(idx)) + "]", src: list[idx].src };
        } else {
          row["c" + c] = { code: "", src: "" };
        }
      }
      QUICK_EMOJI_ROWS.push(row);
    }
  })();

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        // 3-Slot Compact 36px Header: Left Exit | Center Title | Right Detail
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
              attr: { value: function () { return trimText(this.roomTitle || "私信", 9); } },
              shown: function () { return !TS.shouldUseMarquee(this.roomTitle || "私信", 8, this.mqOn); },
              classList: ["hTitle"]
            },
            {
              type: "marquee",
              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.roomTitle || "私信"; } },
              shown: function () { return TS.shouldUseMarquee(this.roomTitle || "私信", 8, this.mqOn); },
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
        // Status / Limit Hint Banner (compact 20px)
        {
          type: "div",
          attr: {},
          shown: function () { return !!this.bannerText && !this.selectMode; },
          classList: ["hintBar"],
          children: [
            { type: "text", attr: { value: function () { return this.bannerText; } }, classList: ["hintTxt"] }
          ]
        },
        // Multi-Select Forward Bar
        {
          type: "div",
          attr: {},
          shown: function () { return this.selectMode; },
          classList: ["selBar"],
          children: [
            { type: "text", attr: { value: function () { return "已选" + this.selCount + "条"; } }, classList: ["selBarTxt"] },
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
        // Always-visible message stream list
        {
          type: "list",
          id: "pmList",
          attr: { id: "pmList" },
          classList: ["stream"],
          children: [
            {
              type: "list-item",
              attr: { type: "msg" },
              repeat: { exp: function () { return this.msgRows; }, value: "m" },
              classList: ["mItem"],
              children: [
                // Empty / Loading Row
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.m.rowKind === "empty"; },
                  classList: ["sysWrap"],
                  events: { click: function () { this.loadRoom(false); } },
                  children: [{ type: "text", attr: { value: function () { return this.m.text; } }, classList: ["sysTxt"] }]
                },
                // System Notice Row
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.m.rowKind === "sys"; },
                  classList: ["sysWrap"],
                  children: [{ type: "text", attr: { value: function () { return this.m.text; } }, classList: ["sysTxt"] }]
                },
                // Regular Message Bubble Row (QQRT ultra-compact readable width)
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.m.rowKind === "msg"; },
                  classList: function () { return ["bubRow", this.m.isMine ? "bubRowMine" : "bubRowPeer"]; },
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
                      classList: function () { return ["bubBox", this.m.recalled ? "bubRecalled" : (this.m.isMine ? "bubMine" : "bubPeer")]; },
                      children: [
                        // Sender + Time Meta
                        {
                          type: "div",
                          attr: {},
                          classList: ["bubMeta"],
                          children: [
                            { type: "text", attr: { value: function () { return this.m.metaLine; } }, classList: function () { return [this.m.isMine ? "metaTxtMine" : "metaTxtPeer"]; } }
                          ]
                        },
                        // Quote Preview
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return !!this.m.quoteLine; },
                          classList: ["quoteBox"],
                          children: [{ type: "text", attr: { value: function () { return this.m.quoteLine; } }, classList: ["quoteTxt"] }]
                        },
                        // Mentions Line
                        {
                          type: "text",
                          attr: { value: function () { return this.m.mentionLine; } },
                          shown: function () { return !!this.m.mentionLine; },
                          classList: ["mentionTxt"]
                        },
                        // Card Preview (Work / Beta / Group RPK / Forward Bundle)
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
                        // Message Body (Plain or Rich Noto Emoji)
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return !!this.m.bodyText; },
                          children: [
                            emoji.makeRichBox(
                              function () { return !!(this.m && this.m.hasEm); },
                              function () { return (this.m && this.m.bodyText) || ""; },
                              function () { return (this.m && this.m.emRows) || []; },
                              "bodyTxt",
                              "em15",
                              function () { return [this.m && this.m.isMine ? "bodyTxtMine" : "bodyTxtPeer"]; }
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
        // Active Quote / @Mention Chip above composer
        {
          type: "div",
          attr: {},
          shown: function () { return !!this.composerTip; },
          classList: ["compTipRow"],
          events: { click: function () { this.clearComposerExtras(); } },
          children: [
            { type: "text", attr: { value: function () { return this.composerTip + "  ×"; } }, classList: ["compTipTxt"] }
          ]
        },
        // Compact Bottom Composer Bar (38px)
        {
          type: "div",
          attr: {},
          classList: ["compBar"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["cIconBtn"],
              events: { click: function () { this.toggleEmojiPanel(); } },
              children: [{ type: "text", attr: { value: "☺" }, classList: ["cIconTxt"] }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.isGroup; },
              classList: ["cIconBtn"],
              events: { click: function () { this.openAtPicker(); } },
              children: [{ type: "text", attr: { value: "@" }, classList: ["cIconTxt"] }]
            },
            {
              type: "div",
              attr: {},
              classList: ["cIconBtn"],
              events: { click: function () { this.openShareMenu(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/plus.png" }, classList: ["ic14"] }]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["cInputPill", this.isGroup ? "cInputSm" : "cInputLg"]; },
              events: { click: function () { this.openImeInput(); } },
              children: [
                { type: "text", attr: { value: function () { return this.draftText ? trimText(this.draftText, 8) : (this.canSend ? "输入私信..." : "暂不可发"); } }, classList: ["cInputTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["cSendBtn", (this.canSend && !this.sending) ? "cSendOn" : "cSendOff"]; },
              events: { click: function () { this.sendDraft(); } },
              children: [{ type: "text", attr: { value: function () { return this.sending ? ".." : "发"; } }, classList: ["cSendTxt"] }]
            }
          ]
        },
        // Emoji Picker Overlay
        {
          type: "div",
          attr: {},
          shown: function () { return this.showEmoji; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["sheetBox"],
              children: [
                { type: "text", attr: { value: "选择官方表情（点即加入）" }, classList: ["sheetTitle"] },
                {
                  type: "list",
                  attr: {},
                  classList: ["emoList"],
                  children: [
                    {
                      type: "list-item",
                      attr: { type: "erow" },
                      repeat: { exp: function () { return this.quickEmojiRows; }, value: "er" },
                      classList: ["emoRow"],
                      children: [
                        { type: "div", attr: {}, classList: ["emoCell"], events: { click: function () { this.pickEmoji(this.er.c0); } }, children: [{ type: "image", attr: { src: function () { return this.er.c0.src; } }, classList: ["emoImg"] }] },
                        { type: "div", attr: {}, classList: ["emoCell"], events: { click: function () { this.pickEmoji(this.er.c1); } }, children: [{ type: "image", attr: { src: function () { return this.er.c1.src; } }, classList: ["emoImg"] }] },
                        { type: "div", attr: {}, classList: ["emoCell"], events: { click: function () { this.pickEmoji(this.er.c2); } }, children: [{ type: "image", attr: { src: function () { return this.er.c2.src; } }, classList: ["emoImg"] }] },
                        { type: "div", attr: {}, classList: ["emoCell"], events: { click: function () { this.pickEmoji(this.er.c3); } }, children: [{ type: "image", attr: { src: function () { return this.er.c3.src; } }, classList: ["emoImg"] }] },
                        { type: "div", attr: {}, classList: ["emoCell"], events: { click: function () { this.pickEmoji(this.er.c4); } }, children: [{ type: "image", attr: { src: function () { return this.er.c4.src; } }, classList: ["emoImg"] }] },
                        { type: "div", attr: {}, classList: ["emoCell"], events: { click: function () { this.pickEmoji(this.er.c5); } }, children: [{ type: "image", attr: { src: function () { return this.er.c5.src; } }, classList: ["emoImg"] }] }
                      ]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["sheetCancel"],
                  events: { click: function () { this.showEmoji = false; } },
                  children: [{ type: "text", attr: { value: "关闭" }, classList: ["sheetCancelTxt"] }]
                }
              ]
            }
          ]
        },
        // Long-Press Message Action Sheet (撤回 / 引用 / 多选转发 / 举报)
        {
          type: "div",
          attr: {},
          shown: function () { return !!this.actTarget; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["sheetBox"],
              children: [
                { type: "text", attr: { value: "私信操作" }, classList: ["sheetTitle"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["sheetBtn"],
                  events: { click: function () { this.actQuote(); } },
                  children: [{ type: "text", attr: { value: "引用回复" }, classList: ["sheetBtnTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["sheetBtn"],
                  events: { click: function () { this.actStartSelect(); } },
                  children: [{ type: "text", attr: { value: "多选转发到其他私信/协作组" }, classList: ["sheetBtnTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return !!(this.actTarget && this.actTarget.canRecall); },
                  classList: ["sheetBtn"],
                  events: { click: function () { this.actRecall(); } },
                  children: [{ type: "text", attr: { value: "撤回此条私信" }, classList: ["sheetBtnTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return !!(this.actTarget && !this.actTarget.isMine); },
                  classList: ["sheetBtn", "sheetDanger"],
                  events: { click: function () { this.actReport(); } },
                  children: [{ type: "text", attr: { value: "举报此条违规私信" }, classList: ["sheetDangerTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["sheetCancel"],
                  events: { click: function () { this.actTarget = null; } },
                  children: [{ type: "text", attr: { value: "取消" }, classList: ["sheetCancelTxt"] }]
                }
              ]
            }
          ]
        },
        // Universal Picker Overlay (@Mention / Share Work or Beta / Forward Targets)
        {
          type: "div",
          attr: {},
          shown: function () { return !!this.pickerMode; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["sheetBox"],
              children: [
                { type: "text", attr: { value: function () { return this.pickerTitle; } }, classList: ["sheetTitle"] },
                {
                  type: "list",
                  attr: {},
                  classList: ["pickList"],
                  children: [
                    {
                      type: "list-item",
                      attr: { type: "pk" },
                      repeat: { exp: function () { return this.pickerItems; }, value: "pk" },
                      classList: ["pickItem"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["sheetBtn"],
                          events: { click: function () { this.onPickItem(this.pk); } },
                          children: [{ type: "text", attr: { value: function () { return this.pk.label; } }, classList: ["sheetBtnTxt"] }]
                        }
                      ]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["sheetCancel"],
                  events: { click: function () { this.pickerMode = ""; } },
                  children: [{ type: "text", attr: { value: "关闭" }, classList: ["sheetCancelTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: "#000000" },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "36px", paddingLeft: "6px", paddingRight: "6px", backgroundColor: "#0D1017" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "30px", height: "30px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic16": { width: "16px", height: "16px" },
      ".ic14": { width: "14px", height: "14px" },
      ".hTitle": { width: "146px", height: "22px", fontSize: "15px", fontWeight: "bold", textAlign: "center", color: "#FFFFFF", lines: 1, textOverflow: "ellipsis" },
      ".hTitleMq": { width: "146px", height: "22px", fontSize: "15px", fontWeight: "bold", color: "#FFFFFF" },
      ".hDetBtn": { justifyContent: "center", alignItems: "center", width: "42px", height: "28px", borderRadius: "10px", backgroundColor: "#1D2A44", "opacity:active": "0.7" },
      ".hDetTxt": { fontSize: "12px", fontWeight: "bold", color: "#93C5FD" },
      ".hintBar": { width: "240px", height: "20px", justifyContent: "center", alignItems: "center", backgroundColor: "#141923", paddingLeft: "8px", paddingRight: "8px" },
      ".hintTxt": { fontSize: "10px", color: "#93C5FD", lines: 1, textOverflow: "ellipsis" },
      ".selBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "28px", backgroundColor: "#1E293B", paddingLeft: "8px", paddingRight: "8px" },
      ".selBarTxt": { fontSize: "12px", fontWeight: "bold", color: "#F8FAFC" },
      ".selGoBtn": { paddingLeft: "10px", paddingRight: "10px", height: "22px", borderRadius: "11px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center" },
      ".selGoTxt": { fontSize: "11px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".selCanBtn": { paddingLeft: "8px", paddingRight: "8px", height: "22px", borderRadius: "11px", backgroundColor: "#334155", justifyContent: "center", alignItems: "center" },
      ".selCanTxt": { fontSize: "11px", color: "#E2E8F0" },
      ".stream": { flexDirection: "column", width: "240px", height: "146px" },
      ".mItem": { width: "240px", paddingLeft: "6px", paddingRight: "6px", marginTop: "4px", marginBottom: "4px", flexDirection: "column" },
      ".sysWrap": { width: "228px", justifyContent: "center", alignItems: "center", paddingTop: "4px", paddingBottom: "4px" },
      ".sysTxt": { fontSize: "11px", color: "#94A3B8", textAlign: "center", backgroundColor: "#151924", paddingLeft: "8px", paddingRight: "8px", paddingTop: "3px", paddingBottom: "3px", borderRadius: "10px" },
      ".bubRow": { width: "228px", flexDirection: "row", alignItems: "flex-start" },
      ".bubRowMine": { justifyContent: "flex-end" },
      ".bubRowPeer": { justifyContent: "flex-start" },
      ".selDot": { width: "18px", height: "18px", borderRadius: "9px", justifyContent: "center", alignItems: "center", marginRight: "4px", marginTop: "6px" },
      ".selDotOn": { backgroundColor: TS.COLORS.primary },
      ".selDotOff": { backgroundColor: "#1E293B", borderWidth: "1px", borderColor: "#64748B" },
      ".selDotTxt": { fontSize: "11px", fontWeight: "bold", color: "#FFFFFF" },
      ".bubBox": { maxWidth: "204px", borderRadius: "14px", paddingLeft: "9px", paddingRight: "9px", paddingTop: "6px", paddingBottom: "7px", flexDirection: "column" },
      ".bubMine": { backgroundColor: "#1E3A8A" },
      ".bubPeer": { backgroundColor: "#1A1F2B", borderWidth: "1px", borderColor: "#283044" },
      ".bubRecalled": { backgroundColor: "#161922" },
      ".bubMeta": { flexDirection: "row", alignItems: "center", marginBottom: "2px" },
      ".metaTxtMine": { fontSize: "10px", color: "#BFDBFE", lines: 1 },
      ".metaTxtPeer": { fontSize: "10px", color: "#94A3B8", lines: 1 },
      ".quoteBox": { borderLeftWidth: "2px", borderLeftColor: "#60A5FA", paddingLeft: "5px", marginBottom: "3px", backgroundColor: "rgba(0,0,0,0.22)", borderRadius: "4px", paddingTop: "2px", paddingBottom: "2px" },
      ".quoteTxt": { fontSize: "10px", color: "#CBD5E1", lines: 2, textOverflow: "ellipsis" },
      ".mentionTxt": { fontSize: "11px", fontWeight: "bold", color: "#93C5FD", marginBottom: "2px" },
      ".cardBox": { width: "184px", borderRadius: "10px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", paddingBottom: "6px", marginBottom: "3px", flexDirection: "column" },
      ".cardWork": { backgroundColor: "#111827", borderWidth: "1px", borderColor: "#3B82F6" },
      ".cardBeta": { backgroundColor: "#211635", borderWidth: "1px", borderColor: "#A855F7" },
      ".cardRpk": { backgroundColor: "#10281E", borderWidth: "1px", borderColor: "#22C55E" },
      ".cardFwd": { backgroundColor: "#182032", borderWidth: "1px", borderColor: "#64748B" },
      ".cardTag": { fontSize: "10px", fontWeight: "bold", color: "#93C5FD" },
      ".cardTitle": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF", marginTop: "2px", lines: 2, textOverflow: "ellipsis" },
      ".cardSub": { fontSize: "11px", color: "#CBD5E1", marginTop: "2px", lines: 2, textOverflow: "ellipsis" },
      ".emBox": { flexDirection: "column", alignItems: "flex-start" },
      ".emLines": { flexDirection: "column", alignItems: "flex-start" },
      ".emLine": { flexDirection: "row", alignItems: "center", height: "18px" },
      ".emTxt": { fontSize: "13px", color: "#FFFFFF", lines: 1 },
      ".em15": { width: "15px", height: "15px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
      ".bodyTxt": { fontSize: "13px", color: "#FFFFFF", lineHeight: "18px" },
      ".bodyTxtMine": { fontSize: "13px", color: "#FFFFFF", lineHeight: "18px" },
      ".bodyTxtPeer": { fontSize: "13px", color: "#F1F5F9", lineHeight: "18px" },
      ".compTipRow": { width: "240px", height: "20px", backgroundColor: "#1E293B", justifyContent: "center", alignItems: "center", paddingLeft: "8px", paddingRight: "8px" },
      ".compTipTxt": { fontSize: "11px", color: "#93C5FD", lines: 1, textOverflow: "ellipsis" },
      ".compBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "38px", backgroundColor: "#0D1017", paddingLeft: "5px", paddingRight: "5px" },
      ".cIconBtn": { width: "26px", height: "28px", borderRadius: "9px", backgroundColor: "#1E2433", justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      ".cIconTxt": { fontSize: "13px", fontWeight: "bold", color: "#E2E8F0" },
      ".cInputPill": { height: "28px", borderRadius: "14px", backgroundColor: "#1B2130", borderWidth: "1px", borderColor: "#334155", justifyContent: "center", paddingLeft: "8px", paddingRight: "8px" },
      ".cInputLg": { width: "126px" },
      ".cInputSm": { width: "98px" },
      ".cInputTxt": { fontSize: "12px", color: "#CBD5E1", lines: 1, textOverflow: "ellipsis" },
      ".cSendBtn": { width: "36px", height: "28px", borderRadius: "14px", justifyContent: "center", alignItems: "center" },
      ".cSendOn": { backgroundColor: TS.COLORS.primary },
      ".cSendOff": { backgroundColor: "#283044" },
      ".cSendTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      ".mask": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "center", alignItems: "center" },
      ".sheetBox": { width: "222px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".sheetTitle": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF", marginBottom: "6px" },
      ".sheetBtn": { width: "200px", height: "34px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center", marginTop: "5px", "opacity:active": "0.7" },
      ".sheetBtnTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF", lines: 1, textOverflow: "ellipsis" },
      ".sheetDanger": { backgroundColor: "#3D1418", borderWidth: "1px", borderColor: "#EF4444" },
      ".sheetDangerTxt": { fontSize: "12px", fontWeight: "bold", color: "#FCA5A5" },
      ".sheetCancel": { width: "200px", height: "32px", borderRadius: "12px", backgroundColor: "#262830", justifyContent: "center", alignItems: "center", marginTop: "8px" },
      ".sheetCancelTxt": { fontSize: "12px", color: "#CBD5E1" },
      ".emoList": { width: "204px", height: "136px" },
      ".emoRow": { width: "204px", height: "34px", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
      ".emoCell": { width: "30px", height: "30px", justifyContent: "center", alignItems: "center", borderRadius: "8px", backgroundColor: "#1B2130" },
      ".emoImg": { width: "22px", height: "22px" },
      ".pickList": { width: "202px", height: "130px" },
      ".pickItem": { width: "202px", alignItems: "center" },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".stream": { height: "176px" }, ".mask": { height: "270px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".stream": { height: "176px" }, ".mask": { height: "270px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".stream": { height: "120px" }, ".mask": { height: "214px" } },
        { condition: "screen and (width: 320) and (height: 380)", ".page": { height: "285px" }, ".stream": { height: "191px" }, ".mask": { height: "285px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".stream": { height: "226px" }, ".mask": { height: "320px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".stream": { height: "266px" }, ".mask": { height: "360px" } }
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
          bannerText: "",
          meta: null,
          rawMsgs: [],
          msgRows: [{ rowKind: "empty", text: "加密载入私信中..." }],
          draftText: "",
          sending: false,
          quoteSeq: 0,
          quoteLabel: "",
          mentionTokens: [],
          mentionLabel: "",
          composerTip: "",
          selectMode: false,
          selectedMap: {},
          selCount: 0,
          showEmoji: false,
          quickEmojiRows: QUICK_EMOJI_ROWS,
          actTarget: null,
          pickerMode: "",
          pickerTitle: "",
          pickerItems: [],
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
        this._alive = true;
        TS.syncMqPrefs(this, cache);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._pmRoomDissolved === this.tid) {
          def._pmRoomDissolved = "";
          bridge.navBack();
          return;
        }
        if (def && def._pmRoomNeedRefresh) {
          def._pmRoomNeedRefresh = false;
          this.loadRoom(false);
        } else {
          this._schedulePoll();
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
        if (this._pollTimer) {
          clearTimeout(this._pollTimer);
          this._pollTimer = null;
        }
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
      _syncComposerTip: function () {
        var parts = [];
        if (this.quoteLabel) parts.push("引用:" + this.quoteLabel);
        if (this.mentionLabel) parts.push(this.mentionLabel);
        this.composerTip = parts.join(" · ");
      },
      clearComposerExtras: function () {
        this.quoteSeq = 0;
        this.quoteLabel = "";
        this.mentionTokens = [];
        this.mentionLabel = "";
        this.composerTip = "";
      },
      _mapRows: function () {
        var out = [];
        var i;
        if (!this.rawMsgs || !this.rawMsgs.length) {
          out.push({ rowKind: "empty", text: "暂无私信记录，点下方输入框发起沟通" });
          this.msgRows = out;
          return;
        }
        for (i = 0; i < this.rawMsgs.length; i++) {
          var m = this.rawMsgs[i];
          if (!m) continue;
          if (m.msgType === "system_notice") {
            out.push({ rowKind: "sys", seq: m.seq, text: decodeEmojiCodes(m.text || "") });
            continue;
          }
          var sName = (m.sender && m.sender.nickname) ? String(m.sender.nickname) : "";
          var metaLine = (m.isMine ? "我" : trimText(sName, 8)) + " · " + String(m.createdAtText || "");
          var qLine = "";
          if (!m.recalled && m.quote && m.quote.preview) {
            qLine = "引用 " + String(m.quote.senderName || "") + "：" + trimText(decodeEmojiCodes(m.quote.preview), 20);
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
              cTag = "已过审作品 · 点击查看";
              cTitle = String(card.name || "作品");
              cSub = String(card.store === "rpk" ? "RPK 应用" : "个性主题");
              cCls = "cardWork";
            } else if (m.msgType === "beta_card") {
              cTag = "内测作品 · 点此一键兑换";
              cTitle = String(card.name || "内测作品");
              cSub = "分享码：" + String(card.redeemCode || "");
              cCls = "cardBeta";
            } else if (m.msgType === "group_rpk") {
              cTag = "✔ 组内严审 RPK · 点击安装";
              cTitle = String(card.appName || "RPK") + " v" + String(card.versionName || "");
              cSub = Math.max(1, Math.round(Number(card.sizeBytes || 0) / 1024)) + "KB · " + String(card.aiVerdict || "SAFE");
              cCls = "cardRpk";
            } else if (m.msgType === "forward_bundle") {
              cTag = String(card.title || "转发私信记录");
              var ls = card.lines || [];
              var buf = [];
              for (var k = 0; k < ls.length && k < 3; k++) {
                buf.push(String(ls[k].sender || "") + ":" + trimText(decodeEmojiCodes(ls[k].text || ""), 16));
              }
              cTitle = buf.join("\n") || "转发内容";
              cSub = "共 " + ls.length + " 条转发私信";
              cCls = "cardFwd";
            }
          }
          var bodyTxt = m.recalled ? "该条私信已撤回" : decodeEmojiCodes(m.text || "");
          var hasEm = !m.recalled && emoji.hasEmoji(bodyTxt);
          out.push({
            rowKind: "msg",
            seq: Number(m.seq || 0),
            msgType: String(m.msgType || "text"),
            isMine: !!m.isMine,
            recalled: !!m.recalled,
            canRecall: !!m.canRecall,
            selected: !!this.selectedMap[String(m.seq || 0)],
            senderName: sName,
            metaLine: metaLine,
            quoteLine: qLine,
            mentionLine: mLine,
            cardTag: cTag,
            cardTitle: cTitle,
            cardSub: cSub,
            cardCls: cCls,
            card: card,
            bodyText: bodyTxt,
            hasEm: hasEm,
            emRows: hasEm ? emoji.packVisualRows(bodyTxt, 14, 6) : []
          });
        }
        this.msgRows = out;
      },
      loadRoom: function (incremental) {
        var self = this;
        if (!self.tid) return;
        var afterSeq = 0;
        if (incremental && self.rawMsgs.length > 0) {
          afterSeq = Number(self.rawMsgs[self.rawMsgs.length - 1].seq || 0);
        }
        api.getPmMessages(self.tid, afterSeq, function (ok, res, err) {
          if (!self._alive) return;
          if (!ok || !res) {
            if (!incremental) {
              bridge.toast(api.humanError(res, err, "加载私信失败"));
            }
            self._pollDelay = Math.min(20000, (self._pollDelay || 4000) * 2);
            self._schedulePoll();
            return;
          }
          if (res.meta) {
            self.meta = res.meta;
            self.roomTitle = String(res.meta.title || self.roomTitle || "私信");
            self.isGroup = res.meta.kind === "group";
            self.canSend = res.meta.canSend !== false;
            self.bannerText = String(res.meta.limitHint || (self.isGroup ? ("协作组 " + res.meta.memberCount + "/5 · 严格审查") : "端云加密 · 严禁站外引流"));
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
            for (i = 0; i < self.rawMsgs.length; i++) {
              seen[String(self.rawMsgs[i].seq)] = i;
              merged.push(self.rawMsgs[i]);
            }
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
            dom.scrollTo({ index: self.msgRows.length - 1 });
          }
        } catch (e) {}
      },
      openDetail: function () {
        bridge.navPush("pmdetail", { tid: this.tid, title: this.roomTitle });
      },
      openImeInput: function () {
        var self = this;
        if (!self.canSend) {
          bridge.toast(self.bannerText || "当前状态暂不可发送");
          return;
        }
        bridge.openInputMethod({
          inputText: self.draftText || "",
          confirmText: "完成",
          maxLength: 80
        }, function (ok, txt) {
          if (!ok) return;
          var clean = String(txt || "").replace(/[\r\n\t]+/g, " ");
          self.draftText = clean;
        });
      },
      toggleEmojiPanel: function () {
        this.showEmoji = !this.showEmoji;
      },
      pickEmoji: function (em) {
        if (!em || !em.code) return;
        this.draftText = String(this.draftText || "") + em.code;
        this.showEmoji = false;
      },
      openAtPicker: function () {
        if (!this.isGroup || !this.meta || !this.meta.members) return;
        var out = [];
        var ms = this.meta.members;
        for (var i = 0; i < ms.length; i++) {
          out.push({ id: ms[i].token, label: "@" + String(ms[i].nickname || ms[i].token), nickname: String(ms[i].nickname || ms[i].token) });
        }
        this.pickerMode = "at";
        this.pickerTitle = "选择要 @提及 的协作成员";
        this.pickerItems = out;
      },
      openShareMenu: function () {
        if (!this.canSend) {
          bridge.toast("当前状态暂不可发送");
          return;
        }
        this.pickerMode = "share_kind";
        this.pickerTitle = "选择分享类型";
        this.pickerItems = [
          { id: "work", label: "分享已过审正式作品" },
          { id: "beta", label: "一键带分享码发内测作品" }
        ];
      },
      _loadShareList: function (kind) {
        var self = this;
        bridge.toast("读取可分享作品...");
        api.getPmShareCandidates(kind, "", function (ok, res) {
          var items = (ok && res && res.items) ? res.items : [];
          if (!items.length) {
            bridge.toast(kind === "beta" ? "暂无可分享的内测作品" : "暂无已过审作品");
            return;
          }
          var out = [];
          for (var i = 0; i < items.length && i < 20; i++) {
            out.push({
              id: items[i].itemId,
              label: trimText(items[i].name || items[i].itemId, 13) + (kind === "beta" ? (" · " + items[i].redeemCode) : ""),
              shareKind: kind
            });
          }
          self.pickerMode = "share_item";
          self.pickerTitle = kind === "beta" ? "选择内测作品(自动带码)" : "选择正式作品";
          self.pickerItems = out;
        });
      },
      openForwardPicker: function () {
        var self = this;
        if (self.selCount <= 0) {
          bridge.toast("请先点选要转发的私信");
          return;
        }
        api.getPmThreads(function (ok, res) {
          var list = (ok && res && res.threads) ? res.threads : [];
          var out = [];
          for (var i = 0; i < list.length; i++) {
            var t = list[i];
            if (!t || t.threadId === self.tid) continue;
            if (t.kind === "group" || t.isMutual) {
              out.push({ id: t.threadId, label: (t.kind === "group" ? "[组]" : "[互关]") + trimText(t.title || "", 12) });
            }
          }
          if (!out.length) {
            bridge.toast("暂无其他可转发的协作组或互关私信");
            return;
          }
          self.pickerMode = "forward";
          self.pickerTitle = "转发选中 " + self.selCount + " 条到：";
          self.pickerItems = out;
        });
      },
      onPickItem: function (pk) {
        var self = this;
        if (!pk) return;
        var mode = self.pickerMode;
        self.pickerMode = "";
        if (mode === "at") {
          if (self.mentionTokens.indexOf(pk.id) < 0) {
            self.mentionTokens.push(pk.id);
            self.mentionLabel = (self.mentionLabel ? (self.mentionLabel + " ") : "") + "@" + pk.nickname;
            self._syncComposerTip();
          }
          return;
        }
        if (mode === "share_kind") {
          self._loadShareList(pk.id);
          return;
        }
        if (mode === "share_item") {
          api.sendPmMessage(self.tid, {
            msgType: pk.shareKind === "beta" ? "beta_card" : "work_card",
            itemId: pk.id
          }, function (ok, res, err) {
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
        if (mode === "forward") {
          var seqs = [];
          var k;
          for (k in self.selectedMap) {
            if (Object.prototype.hasOwnProperty.call(self.selectedMap, k) && self.selectedMap[k]) {
              seqs.push(Number(k));
            }
          }
          api.forwardPmMessages(self.tid, pk.id, seqs, function (ok, res, err) {
            bridge.toast(ok ? String((res && res.message) || "转发成功") : api.humanError(res, err, "转发失败"));
            if (ok) self.exitSelectMode();
          });
        }
      },
      sendDraft: function () {
        var self = this;
        if (!self.canSend || self.sending) return;
        var txt = String(self.draftText || "").replace(/^\s+|\s+$/g, "");
        if (!txt) {
          self.openImeInput();
          return;
        }
        if (visibleLen(txt) > 80) {
          bridge.toast("单条私信正文不能超过 80 字");
          return;
        }
        self.sending = true;
        api.sendPmMessage(self.tid, {
          msgType: "text",
          text: txt,
          quoteSeq: self.quoteSeq || 0,
          mentions: self.mentionTokens || []
        }, function (ok, res, err) {
          self.sending = false;
          if (ok && res && res.message) {
            self.draftText = "";
            self.clearComposerExtras();
            self.rawMsgs.push(res.message);
            if (!self.isGroup && self.meta && self.meta.relation && !self.meta.relation.isMutual) {
              self.canSend = false;
              self.bannerText = "未互关 1 条额度已用完，互关解锁自由私信";
            }
            self._mapRows();
            self._scrollToBottom();
            self._pollDelay = 4000;
          } else {
            bridge.toast(api.humanError(res, err, "发送未通过"));
          }
        });
      },
      onTapMsg: function (m) {
        if (!m || m.recalled) return;
        if (this.selectMode) {
          var key = String(m.seq);
          if (this.selectedMap[key]) {
            delete this.selectedMap[key];
            this.selCount = Math.max(0, this.selCount - 1);
          } else if (this.selCount < 10) {
            this.selectedMap[key] = true;
            this.selCount += 1;
          }
          this._mapRows();
        }
      },
      onLongPressMsg: function (m) {
        if (!m || m.recalled || this.selectMode) return;
        this.actTarget = m;
      },
      actQuote: function () {
        var m = this.actTarget;
        this.actTarget = null;
        if (!m) return;
        this.quoteSeq = m.seq;
        this.quoteLabel = trimText(m.senderName || "私信", 6);
        this._syncComposerTip();
      },
      actStartSelect: function () {
        var m = this.actTarget;
        this.actTarget = null;
        this.selectMode = true;
        this.selectedMap = {};
        this.selCount = 0;
        if (m && m.seq) {
          this.selectedMap[String(m.seq)] = true;
          this.selCount = 1;
        }
        this._mapRows();
      },
      exitSelectMode: function () {
        this.selectMode = false;
        this.selectedMap = {};
        this.selCount = 0;
        this._mapRows();
      },
      actRecall: function () {
        var self = this;
        var m = self.actTarget;
        self.actTarget = null;
        if (!m) return;
        api.recallPmMessage(self.tid, m.seq, function (ok, res, err) {
          if (ok) {
            for (var i = 0; i < self.rawMsgs.length; i++) {
              if (Number(self.rawMsgs[i].seq) === Number(m.seq)) {
                self.rawMsgs[i].recalled = true;
                self.rawMsgs[i].text = "";
                self.rawMsgs[i].card = null;
              }
            }
            self._mapRows();
            bridge.toast("已撤回");
          } else {
            bridge.toast(api.humanError(res, err, "撤回失败"));
          }
        });
      },
      actReport: function () {
        var self = this;
        var m = self.actTarget;
        self.actTarget = null;
        if (!m) return;
        api.reportPmMessage(self.tid, m.seq, "手表端举报疑似违规私信", function (ok, res, err) {
          bridge.toast(ok ? String((res && res.message) || "已锁定该条证据提交审核") : api.humanError(res, err, "举报失败"));
        });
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
