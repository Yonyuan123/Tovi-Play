// Tovi Play Watch Zero-OOM Multi-Format File Viewer & Line-by-Line Editor (v5.7.6, Pure ES5)
// - Every supported text/code/config/json/log/md/bak/cert line renders as an isolated, clearly divided card row
// - Tapping any single line opens Watch IME with ONLY that single line (never the whole file!)
// - Long-pressing any line opens an action overlay: edit / insert below / duplicate / delete
// - Paginated 24 lines per page (up to 16KB / 500 lines editable) + automatic .bak backup on save
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var FE = toviRequire("fileEngine");
  var bridge = toviRequire("xtcBridge");
  var perf = toviRequire("perfGuard");
  var cache = toviRequire("cache");

  var LINES_PER_PAGE = 24;
  var MAX_LINE_CHARS = 40;
  var MAX_IME_INPUT_CHARS = 200;
  var MAX_ROW_PREVIEW_CHARS = 44;

  function wrapLineToMax(str, maxChars) {
    var lim = Math.max(10, Number(maxChars || MAX_LINE_CHARS));
    var norm = String(str === undefined || str === null ? "" : str).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var rawParts = norm.split("\n");
    var out = [];
    for (var i = 0; i < rawParts.length; i++) {
      var seg = rawParts[i];
      if (seg.length <= lim) {
        out.push(seg);
        continue;
      }
      var pos = 0;
      while (pos < seg.length) {
        var end = Math.min(seg.length, pos + lim);
        // Avoid splitting a UTF-16 surrogate pair in half
        if (end < seg.length) {
          var cc = seg.charCodeAt(end - 1);
          if (cc >= 0xD800 && cc <= 0xDBFF) end = Math.max(pos + 1, end - 1);
        }
        out.push(seg.slice(pos, end));
        pos = end;
      }
    }
    return out.length ? out : [""];
  }

  function wrapLinesArray(arr, maxChars) {
    var list = Array.isArray(arr) ? arr : [""];
    var out = [];
    var wrappedAny = false;
    for (var i = 0; i < list.length; i++) {
      var s = String(list[i] === undefined ? "" : list[i]);
      if (s.length > (maxChars || MAX_LINE_CHARS)) {
        wrappedAny = true;
        var chunks = wrapLineToMax(s, maxChars || MAX_LINE_CHARS);
        for (var j = 0; j < chunks.length; j++) out.push(chunks[j]);
      } else {
        out.push(s);
      }
    }
    return { lines: out.length ? out : [""], wrappedAny: wrappedAny };
  }

  function nativeMod(name) {
    try {
      var m = $app_require$("@app-module/" + name);
      return m && m.default ? m.default : m;
    } catch (e) {
      return null;
    }
  }
  var audioMod = nativeMod("system.audio");
  var fileMod = nativeMod("system.file");

  function splitReadOnlyLines(rawText, pageOffset, maxChars) {
    var out = [];
    var lim = maxChars || MAX_LINE_CHARS;
    var src = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var paras = src.split("\n");
    var baseNum = (pageOffset || 0) * 40;
    for (var i = 0; i < paras.length && out.length < 120; i++) {
      var p = paras[i];
      if (p.length === 0) {
        out.push({ idx: -1, num: String(baseNum + i + 1), display: "(空行)", isEmpty: true, edited: false, editable: false });
        continue;
      }
      var pos = 0;
      var part = 0;
      while (pos < p.length && out.length < 120) {
        out.push({
          idx: -1,
          num: part === 0 ? String(baseNum + i + 1) : "·",
          display: p.slice(pos, pos + lim),
          isEmpty: false,
          edited: false,
          editable: false
        });
        pos += lim;
        part++;
      }
    }
    if (out.length === 0) {
      out.push({ idx: -1, num: "1", display: "(空文件)", isEmpty: true, edited: false, editable: false });
    }
    return out;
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
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic16"] }]
            },
            {
              type: "text",
              attr: { value: function () { return (this.dirty ? "*" : "") + this.shortTitle; } },
              shown: function () { return !TS.shouldUseMarquee((this.dirty ? "*" : "") + (this.fileName || this.shortTitle), 10, this.mqOn); },
              classList: function () { return ["hTitle", this.dirty ? "hTitleDirty" : "hTitleNorm"]; }
            },
            {
              type: "marquee",
              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return (this.dirty ? "*" : "") + (this.fileName || this.shortTitle); } },
              shown: function () { return TS.shouldUseMarquee((this.dirty ? "*" : "") + (this.fileName || this.shortTitle), 10, this.mqOn); },
              classList: function () { return ["hTitleMq", this.dirty ? "hTitleDirty" : "hTitleNorm"]; }
            },
            {
              type: "div",
              attr: {},
              classList: ["modeBtn"],
              events: { click: function () { this.cycleMode(); } },
              children: [{ type: "text", attr: { value: function () { return this.modeBadge; } }, classList: ["modeTxt"] }]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["bodyList"],
          children: [
            {
              type: "list-item",
              attr: { type: "fv_meta" },
              repeat: { exp: function () { return this.metaRows; }, value: "m" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["metaBar", this.dirty ? "metaBarDirty" : "metaBarNorm"]; },
                  children: [
                    { type: "text", attr: { value: function () { return this.m.text; } }, classList: function () { return ["metaTxt", this.dirty ? "metaTxtDirty" : "metaTxtNorm"]; } }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fv_st" },
              repeat: { exp: function () { return this.statusRows; }, value: "st" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["statusCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.st.title; } }, classList: ["stTitle"] },
                    { type: "text", attr: { value: function () { return this.st.sub; } }, classList: ["stSub"] },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.st.canRetry; },
                      classList: ["stRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["retryBtn"],
                          events: { click: function () { this.loadContent(); } },
                          children: [{ type: "text", attr: { value: "重试" }, classList: ["retryTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["altBtn"],
                          events: { click: function () { this.switchAltMode(); } },
                          children: [{ type: "text", attr: { value: function () { return this.mode === "hex" ? "改文本看" : "改HEX看"; } }, classList: ["altTxt"] }]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fv_txt" },
              repeat: { exp: function () { return this.textLineRows; }, value: "ln" },
              classList: ["lineSec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["lineCard", this.ln.edited ? "lineCardEd" : "lineCardNorm"]; },
                  events: {
                    click: function () { this.onTapLine(this.ln); },
                    longpress: function () { this.openLineMenu(this.ln); }
                  },
                  children: [
                    { type: "text", attr: { value: function () { return this.ln.num; } }, classList: function () { return ["lnNum", this.ln.edited ? "lnNumEd" : "lnNumNorm"]; } },
                    { type: "div", attr: {}, classList: ["lnDiv"] },
                    { type: "text", attr: { value: function () { return this.ln.display; } }, classList: function () { return ["codeTxt", this.ln.isEmpty ? "codeEmpty" : "codeNorm"]; } }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fv_add" },
              repeat: { exp: function () { return this.addLineRows; }, value: "_add" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["addLineBtn"],
                  events: { click: function () { this.appendNewLine(); } },
                  children: [{ type: "text", attr: { value: "+ 在末尾添加新行" }, classList: ["addLineTxt"] }]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fv_hex" },
              repeat: { exp: function () { return this.hexLineRows; }, value: "hx" },
              classList: ["lineSec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["hexBox"],
                  children: [
                    { type: "text", attr: { value: function () { return this.hx; } }, classList: ["hexTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fv_aud" },
              repeat: { exp: function () { return this.audioRows; }, value: "_a" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["audioCard"],
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/file_audio.png" }, classList: ["audIc"] },
                    { type: "text", attr: { value: function () { return this.fileName; } }, classList: ["audTitle"] },
                    { type: "text", attr: { value: function () { return this.audioStatus; } }, classList: ["audSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["audRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["audBtnPri"],
                          events: { click: function () { this.toggleAudio(); } },
                          children: [{ type: "text", attr: { value: function () { return this.audioPlaying ? "暂停" : "播放"; } }, classList: ["audBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["audBtnSec"],
                          events: { click: function () { this.stopAudio(); } },
                          children: [{ type: "text", attr: { value: "停止" }, classList: ["audBtnTxt"] }]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fv_prop" },
              repeat: { exp: function () { return this.propRows; }, value: "pr" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["propCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.pr.k; } }, classList: ["propKey"] },
                    { type: "text", attr: { value: function () { return this.pr.v; } }, classList: function () { return ["propVal", this.pr.warn ? "propWarn" : "propNorm"]; } }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["footBar"],
          children: [
            {
              type: "div",
              attr: {},
              shown: function () { return this.mode === "text" || this.mode === "hex"; },
              classList: function () { return ["fBtn", this.pageIdx > 0 ? "fBtnOn" : "fBtnOff"]; },
              events: { click: function () { this.stepPage(-1); } },
              children: [{ type: "text", attr: { value: "上页" }, classList: function () { return ["fBtnTxt", this.pageIdx > 0 ? "fTxtOn" : "fTxtOff"]; } }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.mode === "text" && this.dirty; },
              classList: ["fBtnMid", "fBtnSave"],
              events: { click: function () { this.saveEditedLines(); } },
              children: [{ type: "text", attr: { value: function () { return this.saving ? "保存中.." : "保存*"; } }, classList: ["fMidTxt", "fTxtSave"] }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.mode === "text" && !this.dirty && this.lineEditActive; },
              classList: ["fBtnMid", "fBtnTeal"],
              events: { click: function () { this.showEditTip(); } },
              children: [{ type: "text", attr: { value: function () { return (this.pageIdx + 1) + "/" + this.totalPages + " 可编"; } }, classList: ["fMidTxt", "fTxtTeal"] }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return (this.mode === "text" && !this.dirty && !this.lineEditActive) || this.mode === "hex"; },
              classList: ["fBtnMid", "fBtnMidNorm"],
              events: { click: function () { this.cycleMode(); } },
              children: [{ type: "text", attr: { value: function () { return (this.pageIdx + 1) + "/" + this.totalPages; } }, classList: ["fMidTxt", "fTxtMidNorm"] }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.mode === "text" || this.mode === "hex"; },
              classList: function () { return ["fBtn", this.hasMore ? "fBtnOn" : "fBtnOff"]; },
              events: { click: function () { this.stepPage(1); } },
              children: [{ type: "text", attr: { value: "下页" }, classList: function () { return ["fBtnTxt", this.hasMore ? "fTxtOn" : "fTxtOff"]; } }]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.mode === "prop" || this.mode === "audio" || this.mode === "guard"; },
              classList: ["fBtnWide"],
              events: { click: function () { this.mode = "hex"; this.pageIdx = 0; this.loadContent(); } },
              children: [{ type: "text", attr: { value: "安全查看 128B 十六进制 / 文件头" }, classList: ["fWideTxt"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.lineMenuOpen; },
          classList: ["menuMask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["menuCard"],
              children: [
                { type: "text", attr: { value: function () { return "第 " + (this.menuLineIdx + 1) + " 行操作"; } }, classList: ["menuTitle"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["menuBtn", "menuBtnPri"],
                  events: { click: function () { this.actEditMenuLine(); } },
                  children: [{ type: "text", attr: { value: "编辑此行" }, classList: ["menuBtnTxt", "menuTxtPri"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["menuBtn", "menuBtnNorm"],
                  events: { click: function () { this.actInsertBelow(); } },
                  children: [{ type: "text", attr: { value: "在下方插入新行" }, classList: ["menuBtnTxt", "menuTxtNorm"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["menuBtn", "menuBtnNorm"],
                  events: { click: function () { this.actDuplicateLine(); } },
                  children: [{ type: "text", attr: { value: "复制此行到下方" }, classList: ["menuBtnTxt", "menuTxtNorm"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["menuBtn", "menuBtnDanger"],
                  events: { click: function () { this.actDeleteLine(); } },
                  children: [{ type: "text", attr: { value: "删除此行" }, classList: ["menuBtnTxt", "menuTxtDanger"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["menuBtn", "menuBtnCancel"],
                  events: { click: function () { this.closeLineMenu(); } },
                  children: [{ type: "text", attr: { value: "取消" }, classList: ["menuBtnTxt", "menuTxtCancel"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "40px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "30px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".modeBtn": { justifyContent: "center", alignItems: "center", width: "42px", height: "28px", borderRadius: "14px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic16": { width: "16px", height: "16px" },
      ".hTitle": { width: "146px", fontSize: "14px", fontWeight: "bold", textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".hTitleMq": { width: "146px", height: "20px", fontSize: "14px", fontWeight: "bold" },
      ".hTitleNorm": { color: TS.COLORS.onSurface },
      ".hTitleDirty": { color: "#FCA5A5" },
      ".modeTxt": { width: "38px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.secondary, textAlign: "center" },
      ".bodyList": { width: "240px", height: "164px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "3px", paddingBottom: "4px", flexDirection: "column" },
      ".lineSec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "2px", paddingBottom: "2px", flexDirection: "column" },
      ".metaBar": { width: "224px", borderRadius: "10px", paddingTop: "6px", paddingBottom: "6px", paddingLeft: "8px", paddingRight: "8px", flexDirection: "column" },
      ".metaBarNorm": { backgroundColor: "#14161F" },
      ".metaBarDirty": { backgroundColor: "#2B181A", borderWidth: "1px", borderColor: "#7F393D" },
      ".metaTxt": { width: "208px", fontSize: "11px", lineHeight: "15px" },
      ".metaTxtNorm": { color: TS.COLORS.secondary },
      ".metaTxtDirty": { color: "#FECACA", fontWeight: "bold" },
      ".statusCard": { width: "224px", borderRadius: "14px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".stTitle": { width: "200px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".stSub": { width: "200px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "4px" },
      ".stRow": { flexDirection: "row", justifyContent: "space-between", width: "184px", marginTop: "10px" },
      ".retryBtn": { width: "84px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center" },
      ".retryTxt": { width: "76px", fontSize: "11px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center" },
      ".altBtn": { width: "92px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".altTxt": { width: "84px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.teal, textAlign: "center" },
      ".lineCard": { width: "224px", borderRadius: "8px", borderWidth: "1px", paddingTop: "6px", paddingBottom: "6px", paddingLeft: "5px", paddingRight: "6px", flexDirection: "row", alignItems: "flex-start", "opacity:active": "0.65" },
      ".lineCardNorm": { backgroundColor: TS.COLORS.card, borderColor: "#262B3A" },
      ".lineCardEd": { backgroundColor: "#14272B", borderColor: "#4ECDC4" },
      ".lnNum": { width: "26px", fontSize: "10px", lineHeight: "18px", textAlign: "right" },
      ".lnNumNorm": { color: "#7E8599" },
      ".lnNumEd": { color: "#5EEAD4", fontWeight: "bold" },
      ".lnDiv": { width: "1px", height: "14px", backgroundColor: "#2E3447", marginLeft: "5px", marginRight: "6px", marginTop: "2px" },
      ".codeTxt": { width: "173px", fontSize: "13px", lineHeight: "18px" },
      ".codeNorm": { color: TS.COLORS.onSurfaceBody },
      ".codeEmpty": { color: "#5E6476", fontSize: "11px" },
      ".addLineBtn": { width: "224px", height: "32px", borderRadius: "10px", backgroundColor: "#152329", borderWidth: "1px", borderColor: "#2B4C56", justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      ".addLineTxt": { width: "204px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal, textAlign: "center" },
      ".hexBox": { width: "224px", backgroundColor: TS.COLORS.card, paddingTop: "2px", paddingBottom: "2px", paddingLeft: "6px", paddingRight: "6px", flexDirection: "column" },
      ".hexTxt": { width: "212px", fontSize: "10px", lineHeight: "15px", color: "#A7F3D0" },
      ".audioCard": { width: "224px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "12px", paddingRight: "12px", flexDirection: "column", alignItems: "center" },
      ".audIc": { width: "36px", height: "36px", marginBottom: "8px" },
      ".audTitle": { width: "200px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".audSub": { width: "200px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "4px" },
      ".audRow": { flexDirection: "row", justifyContent: "space-between", width: "172px", marginTop: "12px" },
      ".audBtnPri": { width: "80px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center" },
      ".audBtnSec": { width: "80px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".audBtnTxt": { width: "70px", fontSize: "12px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center" },
      ".propCard": { width: "224px", borderRadius: "12px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "8px", paddingBottom: "8px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column" },
      ".propKey": { width: "202px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant },
      ".propVal": { width: "202px", fontSize: "13px", marginTop: "2px", lineHeight: "18px" },
      ".propNorm": { color: TS.COLORS.onSurface },
      ".propWarn": { color: "#FCA5A5", fontWeight: "bold" },
      ".footBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "36px", paddingLeft: "8px", paddingRight: "8px", backgroundColor: "#101218" },
      ".fBtn": { width: "62px", height: "26px", borderRadius: "13px", justifyContent: "center", alignItems: "center" },
      ".fBtnOn": { backgroundColor: TS.COLORS.surfaceHigh },
      ".fBtnOff": { backgroundColor: "#14161D" },
      ".fBtnMid": { width: "88px", height: "26px", borderRadius: "13px", justifyContent: "center", alignItems: "center" },
      ".fBtnMidNorm": { backgroundColor: "#151722" },
      ".fBtnTeal": { backgroundColor: TS.COLORS.tealContainer },
      ".fBtnSave": { backgroundColor: TS.COLORS.primary },
      ".fMidTxt": { width: "82px", fontSize: "11px", fontWeight: "bold", textAlign: "center" },
      ".fTxtMidNorm": { color: TS.COLORS.secondary },
      ".fTxtTeal": { color: TS.COLORS.teal },
      ".fTxtSave": { color: "#FFFFFF" },
      ".fBtnWide": { width: "224px", height: "26px", borderRadius: "13px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".fBtnTxt": { width: "54px", fontSize: "11px", fontWeight: "bold", textAlign: "center" },
      ".fTxtOn": { color: TS.COLORS.onSurface },
      ".fTxtOff": { color: "#525560" },
      ".fWideTxt": { width: "204px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".menuMask": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.88)", justifyContent: "center", alignItems: "center" },
      ".menuCard": { width: "212px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".menuTitle": { width: "190px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", marginBottom: "8px" },
      ".menuBtn": { width: "190px", height: "30px", borderRadius: "15px", justifyContent: "center", alignItems: "center", marginBottom: "5px", "opacity:active": "0.7" },
      ".menuBtnPri": { backgroundColor: TS.COLORS.tealContainer },
      ".menuBtnNorm": { backgroundColor: TS.COLORS.surfaceHigh },
      ".menuBtnDanger": { backgroundColor: "#3A191D" },
      ".menuBtnCancel": { backgroundColor: "#14161F", marginBottom: "0px" },
      ".menuBtnTxt": { width: "176px", fontSize: "12px", fontWeight: "bold", textAlign: "center" },
      ".menuTxtPri": { color: TS.COLORS.teal },
      ".menuTxtNorm": { color: TS.COLORS.onSurface },
      ".menuTxtDanger": { color: "#FCA5A5" },
      ".menuTxtCancel": { color: TS.COLORS.onSurfaceVariant },
      "@MEDIA": [
        { condition: "screen and (min-height: 270px)", ".page": { height: "280px" }, ".bodyList": { height: "204px" }, ".menuMask": { height: "280px" } },
        { condition: "screen and (min-height: 310px)", ".page": { height: "320px" }, ".bodyList": { height: "244px" }, ".menuMask": { height: "320px" } },
        { condition: "screen and (min-height: 350px)", ".page": { height: "360px" }, ".bodyList": { height: "284px" }, ".menuMask": { height: "360px" } },
        { condition: "screen and (min-height: 380px)", ".page": { height: "390px" }, ".bodyList": { height: "314px" }, ".menuMask": { height: "390px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          uri: "",
          fileName: "",
          shortTitle: "文件预览",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25",
          mode: "",
          guardReason: "",
          modeBadge: "TXT",
          unlocked: false,
          isProtected: false,
          loading: false,
          saving: false,
          pageIdx: 0,
          totalPages: 1,
          hasMore: false,
          lineEditActive: false,
          dirty: false,
          confirmDiscard: false,
          lineMenuOpen: false,
          menuLineIdx: 0,
          readOnlyReason: "",
          sizeLabel: "读取中...",
          kindLabel: "",
          magicLabel: "",
          isSensitive: false,
          audioPlaying: false,
          audioStatus: "准备就绪，点播放试听",
          metaRows: [],
          statusRows: [],
          textLineRows: [],
          addLineRows: [],
          hexLineRows: [],
          audioRows: [],
          propRows: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        TS.syncMqPrefs(this, cache);
        this._tempAudioUri = "";
        this._allLines = null;
        this._editedMap = {};
        this._lineEol = "\n";
        this._totalSize = 0;
        this._prettyJson = false;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        var pend = (def && def._fmPendingView) ? def._fmPendingView : null;
        if (def && def._fmPendingView) def._fmPendingView = null;
        var rp = pend || bridge.readRouteParams(this, params, "fileview", ["uri", "name", "mode", "unlocked", "size"]);
        this.uri = FE.normPath(rp.uri || "");
        this.fileName = String(rp.name || FE.baseName(this.uri));
        this.shortTitle = this.fileName.length > 10 ? (this.fileName.slice(0, 9) + "..") : this.fileName;
        this.mode = String(rp.mode || "text");
        this.guardReason = String(rp.guardReason || "");
        this.unlocked = String(rp.unlocked || "0") === "1";
        this.isProtected = FE.isProtectedPath(this.uri);
        this.isSensitive = FE.isSensitiveUploadPath(this.uri);
        this.kindLabel = FE.detectKind(this.fileName, false);
        this.fileSize = Number(rp.size || 0) || 0;
        if (this.fileSize > 0) this.sizeLabel = FE.fmtSize(this.fileSize) + " (" + this.fileSize + " B)";
        this.loadContent();
      },
      onHide: function () {
        this.stopAudio();
      },
      onDestroy: function () {
        this.stopAudio();
        if (this._tempAudioUri && fileMod && fileMod.delete) {
          try { fileMod.delete({ uri: this._tempAudioUri }); } catch (e) {}
          this._tempAudioUri = "";
        }
        this._allLines = null;
        this._editedMap = {};
        this.textLineRows = [];
        this.addLineRows = [];
        this.hexLineRows = [];
        perf.trimMemory(cache);
      },
      handleBack: function () {
        if (this.lineMenuOpen) {
          this.lineMenuOpen = false;
          return;
        }
        if (this.dirty && !this.confirmDiscard) {
          this.confirmDiscard = true;
          bridge.toast("有未保存修改：点底部「保存*」保存，再点返回放弃");
          return;
        }
        bridge.navBack();
      },
      syncBadge: function () {
        this.modeBadge = this.mode === "hex" ? "HEX" : (this.mode === "audio" ? "AUD" : (this.mode === "prop" ? "属性" : (this.mode === "guard" ? "保护" : "TXT")));
      },
      clearAllSections: function () {
        this.metaRows = [];
        this.statusRows = [];
        this.textLineRows = [];
        this.addLineRows = [];
        this.hexLineRows = [];
        this.audioRows = [];
        this.propRows = [];
      },
      rebuildPropRows: function () {
        this.propRows = [
          { k: "文件名", v: this.fileName, warn: false },
          { k: "完整路径", v: this.uri, warn: false },
          { k: "文件大小", v: this.sizeLabel, warn: false },
          { k: "识别格式", v: this.magicLabel || this.kindLabel || "未知", warn: false },
          { k: "安全等级", v: this.isSensitive ? "高危受控(闪传需5分钟一次性授权码)" : "普通用户文件", warn: this.isSensitive }
        ];
      },
      cycleMode: function () {
        if (this.dirty && !this.confirmDiscard) {
          this.confirmDiscard = true;
          bridge.toast("有未保存修改：先点「保存*」，再点模式将放弃修改");
          return;
        }
        this.dirty = false;
        this.confirmDiscard = false;
        this._allLines = null;
        this._editedMap = {};
        this.lineEditActive = false;
        this.stopAudio();
        if (this.mode === "text") this.mode = "hex";
        else if (this.mode === "hex") this.mode = "prop";
        else this.mode = "text";
        this.pageIdx = 0;
        this.loadContent();
      },
      switchAltMode: function () {
        this.dirty = false;
        this.confirmDiscard = false;
        this._allLines = null;
        this.lineEditActive = false;
        this.mode = (this.mode === "hex") ? "text" : "hex";
        this.pageIdx = 0;
        this.loadContent();
      },
      renderEditablePage: function () {
        var lines = this._allLines || [""];
        var tot = lines.length;
        var tp = Math.max(1, Math.ceil(tot / LINES_PER_PAGE));
        if (this.pageIdx >= tp) this.pageIdx = tp - 1;
        if (this.pageIdx < 0) this.pageIdx = 0;
        this.totalPages = tp;
        this.hasMore = (this.pageIdx + 1) < tp;

        var s = this.pageIdx * LINES_PER_PAGE;
        var e = Math.min(tot, s + LINES_PER_PAGE);
        var rows = [];
        for (var i = s; i < e; i++) {
          var raw = String(lines[i] === undefined ? "" : lines[i]);
          var disp = raw.length > 0
            ? (raw.length > MAX_ROW_PREVIEW_CHARS ? (raw.slice(0, MAX_ROW_PREVIEW_CHARS - 2) + "…") : raw)
            : "(空行 · 点此输入)";
          rows.push({
            idx: i,
            num: String(i + 1),
            display: disp,
            isEmpty: raw.length === 0,
            edited: !!this._editedMap[i],
            editable: true
          });
        }
        this.textLineRows = rows;
        this.addLineRows = (!this.hasMore && (!this.isProtected || this.unlocked)) ? [1] : [];

        var meta;
        if (this.dirty) {
          meta = "已修改未保存 · 共" + tot + "行(" + (this.pageIdx + 1) + "/" + tp + "页) · 点底部「保存*」";
        } else if (this.isProtected && !this.unlocked) {
          meta = "受保护只读 · 共" + tot + "行 · 需在文件页开启高危解锁";
        } else {
          meta = "共" + tot + "行 · " + FE.fmtSize(this._totalSize) + (this._prettyJson ? " · JSON已排版" : "") + " · 每行≤40字自动换行";
        }
        this.metaRows = [{ text: meta }];
      },
      loadReadOnlyTextPage: function () {
        var self = this;
        self.loading = true;
        self.statusRows = [{ title: "安全分页读取中...", sub: self.fileName, canRetry: false }];
        FE.readTextSlice(self.uri, self.pageIdx, self.fileSize || 0, function (ok, res) {
          self.loading = false;
          if (!ok) {
            self.statusRows = [{ title: "文本读取失败", sub: ((res && res.error) || "权限受限") + "\n路径: " + self.uri, canRetry: true }];
            return;
          }
          if (res && res.isBinaryIntercept) {
            self.magicLabel = res.magic || "二进制数据";
            self.mode = "hex";
            self.pageIdx = 0;
            self.syncBadge();
            bridge.toast("检测到二进制(" + self.magicLabel + ")，已切至安全HEX防崩溃");
            self.loadContent();
            return;
          }
          self.statusRows = [];
          self.lineEditActive = false;
          self.totalPages = res.totalPages || 1;
          self.hasMore = !!res.hasMore;
          var meta = FE.fmtSize(res.totalSize) + " · 第" + (self.pageIdx + 1) + "/" + self.totalPages + "页 · 只读(超16KB)";
          self.metaRows = [{ text: meta }];
          self.textLineRows = splitReadOnlyLines(res.text || "(空文本)", self.pageIdx, 48);
          self.addLineRows = [];
        });
      },
      loadContent: function () {
        var self = this;
        self.syncBadge();
        self.clearAllSections();
        if (!self.uri) {
          self.statusRows = [{ title: "缺少文件路径", sub: "请返回重新选择文件", canRetry: false }];
          return;
        }
        if (self.mode === "guard") {
          self.statusRows = [{
            title: "防崩溃保护已拦截",
            sub: self.guardReason || "此文件体积或分辨率过高，为防手表 OOM 死机已阻止直接解码；可点下方看文件头或在列表长按「闪传到官网」查看原文件。",
            canRetry: false
          }];
          return;
        }
        if (self.mode === "audio") {
          self.audioRows = [1];
          FE.statFile(self.uri, function (ok, st) {
            if (ok && st && st.size > 0) self.audioStatus = "音频文件 · " + FE.fmtSize(st.size) + " · 点播放试听";
          });
          return;
        }
        if (self.mode === "prop") {
          self.rebuildPropRows();
          FE.statFile(self.uri, function (ok, st) {
            self.sizeLabel = (ok && st) ? (FE.fmtSize(st.size) + " (" + st.size + " B)") : "未知";
            self.rebuildPropRows();
          });
          FE.readHexSlice(self.uri, 0, function (ok, res) {
            if (ok && res && res.magic) {
              self.magicLabel = res.magic;
              self.rebuildPropRows();
            }
          });
          return;
        }
        if (self.mode === "hex") {
          self.loading = true;
          self.statusRows = [{ title: "安全读取中...", sub: self.fileName, canRetry: false }];
          FE.readHexSlice(self.uri, self.pageIdx, self.fileSize || 0, function (ok, res) {
            self.loading = false;
            if (!ok) {
              self.statusRows = [{ title: "二进制读取失败", sub: ((res && res.error) || "权限受限") + "\n路径: " + self.uri, canRetry: true }];
              return;
            }
            self.statusRows = [];
            self.totalPages = res.totalPages || 1;
            self.hasMore = !!res.hasMore;
            self.lineEditActive = false;
            if (res.magic) self.magicLabel = res.magic;
            var meta = (self.magicLabel ? (self.magicLabel + " · ") : "") + FE.fmtSize(res.totalSize) + " · 第" + (self.pageIdx + 1) + "/" + self.totalPages + "页(128B)";
            self.metaRows = [{ text: meta }];
            self.hexLineRows = (res.lines && res.lines.length) ? res.lines : ["(空文件)"];
          });
          return;
        }
        // Text mode: if lines already loaded in memory (editable mode), just paginate locally!
        if (self.lineEditActive && self._allLines) {
          self.renderEditablePage();
          return;
        }
        if (self.pageIdx > 0 && !self.lineEditActive && self.readOnlyReason) {
          self.loadReadOnlyTextPage();
          return;
        }
        self.loading = true;
        self.statusRows = [{ title: "安全加载文本行...", sub: self.fileName, canRetry: false }];
        FE.readEditableText(self.uri, self.fileSize || 0, function (ok, res) {
          self.loading = false;
          if (!ok) {
            self.statusRows = [{ title: "文本读取失败", sub: ((res && res.error) || "权限受限") + "\n路径: " + self.uri, canRetry: true }];
            return;
          }
          if (res && res.isBinaryIntercept) {
            self.magicLabel = res.magic || "二进制数据";
            self.mode = "hex";
            self.pageIdx = 0;
            self.syncBadge();
            bridge.toast("检测到二进制(" + self.magicLabel + ")，已切至安全HEX防崩溃");
            self.loadContent();
            return;
          }
          if (res && res.editable && res.lines) {
            self.statusRows = [];
            var wrapped = wrapLinesArray(res.lines, MAX_LINE_CHARS);
            self._allLines = wrapped.lines;
            self._editedMap = {};
            self._lineEol = res.eol || "\n";
            self._totalSize = res.totalSize || 0;
            self._prettyJson = !!res.prettyJson;
            self.lineEditActive = true;
            self.readOnlyReason = "";
            self.dirty = false;
            self.confirmDiscard = false;
            self.renderEditablePage();
            if (wrapped.wrappedAny) bridge.toast("超40字长行已自动换行，点击任意行即可编辑");
            return;
          }
          self.readOnlyReason = (res && res.reason) || "文件超过 16KB，仅支持只读浏览";
          self.loadReadOnlyTextPage();
        });
      },
      stepPage: function (d) {
        var np = this.pageIdx + d;
        if (np < 0 || (d > 0 && !this.hasMore)) return;
        this.pageIdx = np;
        if (this.mode === "text" && this.lineEditActive && this._allLines) {
          this.renderEditablePage();
        } else if (this.mode === "text" && !this.lineEditActive) {
          this.loadReadOnlyTextPage();
        } else {
          this.loadContent();
        }
      },
      showEditTip: function () {
        if (this.isProtected && !this.unlocked) {
          bridge.toast("受保护文件，请先在文件页菜单开启高危解锁");
        } else {
          bridge.toast("点击任意行隔断即可单行编辑，长按可插/删行");
        }
      },
      onTapLine: function (ln) {
        if (!ln) return;
        if (!this.lineEditActive || !ln.editable || ln.idx < 0) {
          bridge.toast(this.readOnlyReason || "此文件超过 16KB，仅支持只读浏览");
          return;
        }
        if (this.isProtected && !this.unlocked) {
          bridge.toast("受保护系统文件，请先在文件页菜单开启高危解锁");
          return;
        }
        this.editLineByIndex(ln.idx);
      },
      editLineByIndex: function (idx) {
        var self = this;
        if (!self._allLines || idx < 0 || idx >= self._allLines.length) return;
        var orig = String(self._allLines[idx] === undefined ? "" : self._allLines[idx]);
        bridge.openInputMethod({
          inputText: orig,
          confirmText: "改第" + (idx + 1) + "行",
          maxLength: MAX_IME_INPUT_CHARS
        }, function (ok, val) {
          if (!ok || val === undefined) return;
          var nextVal = String(val).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
          if (nextVal === orig) return;
          var parts = wrapLineToMax(nextVal, MAX_LINE_CHARS);
          if (parts.length === 1) {
            self._allLines[idx] = parts[0];
            self._editedMap[idx] = true;
          } else {
            var newMap = {};
            var shift = parts.length - 1;
            var ks = Object.keys(self._editedMap);
            for (var i = 0; i < ks.length; i++) {
              var k = Number(ks[i]);
              if (k < idx) newMap[k] = true;
              else if (k > idx) newMap[k + shift] = true;
            }
            for (var j = 0; j < parts.length; j++) newMap[idx + j] = true;
            var args = [idx, 1].concat(parts);
            Array.prototype.splice.apply(self._allLines, args);
            self._editedMap = newMap;
          }
          self.dirty = true;
          self.confirmDiscard = false;
          self.renderEditablePage();
          bridge.toast(parts.length > 1
            ? ("超出40字已自动换为" + parts.length + "行，点「保存*」生效")
            : ("已修改第" + (idx + 1) + "行，点底部「保存*」落盘"));
        });
      },
      openLineMenu: function (ln) {
        if (!ln || !this.lineEditActive || !ln.editable || ln.idx < 0) return;
        if (this.isProtected && !this.unlocked) {
          bridge.toast("受保护系统文件，请先在文件页菜单开启高危解锁");
          return;
        }
        this.menuLineIdx = ln.idx;
        this.lineMenuOpen = true;
      },
      closeLineMenu: function () {
        this.lineMenuOpen = false;
      },
      actEditMenuLine: function () {
        var idx = this.menuLineIdx;
        this.lineMenuOpen = false;
        this.editLineByIndex(idx);
      },
      _shiftEditedMap: function (fromIdx, delta) {
        var next = {};
        var ks = Object.keys(this._editedMap || {});
        for (var i = 0; i < ks.length; i++) {
          var k = Number(ks[i]);
          if (k < fromIdx) next[k] = true;
          else if (delta > 0) next[k + delta] = true;
          else if (k > fromIdx) next[k + delta] = true;
        }
        this._editedMap = next;
      },
      actInsertBelow: function () {
        var self = this;
        var idx = self.menuLineIdx;
        self.lineMenuOpen = false;
        if (!self._allLines) return;
        bridge.openInputMethod({
          inputText: "",
          confirmText: "插入新行",
          maxLength: MAX_IME_INPUT_CHARS
        }, function (ok, val) {
          if (!ok || val === undefined) return;
          var parts = wrapLineToMax(val, MAX_LINE_CHARS);
          var insertAt = Math.min(self._allLines.length, idx + 1);
          self._shiftEditedMap(insertAt, parts.length);
          var args = [insertAt, 0].concat(parts);
          Array.prototype.splice.apply(self._allLines, args);
          for (var j = 0; j < parts.length; j++) self._editedMap[insertAt + j] = true;
          self.dirty = true;
          self.confirmDiscard = false;
          self.pageIdx = Math.floor(insertAt / LINES_PER_PAGE);
          self.renderEditablePage();
          bridge.toast(parts.length > 1
            ? ("已插入并自动换为" + parts.length + "行，记得点「保存*」")
            : ("已在第" + (insertAt + 1) + "行插入，记得点「保存*」"));
        });
      },
      actDuplicateLine: function () {
        var idx = this.menuLineIdx;
        this.lineMenuOpen = false;
        if (!this._allLines || idx < 0 || idx >= this._allLines.length) return;
        var copyTxt = String(this._allLines[idx] || "");
        var insertAt = idx + 1;
        this._shiftEditedMap(insertAt, 1);
        this._allLines.splice(insertAt, 0, copyTxt);
        this._editedMap[insertAt] = true;
        this.dirty = true;
        this.confirmDiscard = false;
        this.renderEditablePage();
        bridge.toast("已复制第" + (idx + 1) + "行到下方");
      },
      actDeleteLine: function () {
        var idx = this.menuLineIdx;
        this.lineMenuOpen = false;
        if (!this._allLines || idx < 0 || idx >= this._allLines.length) return;
        if (this._allLines.length <= 1) {
          this._allLines[0] = "";
          this._editedMap = { 0: true };
        } else {
          this._allLines.splice(idx, 1);
          this._shiftEditedMap(idx, -1);
        }
        this.dirty = true;
        this.confirmDiscard = false;
        this.renderEditablePage();
        bridge.toast("已删除第" + (idx + 1) + "行，点「保存*」生效");
      },
      appendNewLine: function () {
        var self = this;
        if (!self.lineEditActive || !self._allLines) return;
        if (self.isProtected && !self.unlocked) {
          bridge.toast("受保护系统文件，请先在文件页菜单开启高危解锁");
          return;
        }
        bridge.openInputMethod({
          inputText: "",
          confirmText: "添加新行",
          maxLength: MAX_IME_INPUT_CHARS
        }, function (ok, val) {
          if (!ok || val === undefined) return;
          var parts = wrapLineToMax(val, MAX_LINE_CHARS);
          var base = self._allLines.length;
          for (var j = 0; j < parts.length; j++) {
            self._allLines.push(parts[j]);
            self._editedMap[base + j] = true;
          }
          self.dirty = true;
          self.confirmDiscard = false;
          self.pageIdx = Math.floor((self._allLines.length - 1) / LINES_PER_PAGE);
          self.renderEditablePage();
          bridge.toast(parts.length > 1
            ? ("已添加并自动换为" + parts.length + "行，记得点「保存*」")
            : ("已添加至第" + self._allLines.length + "行，记得点「保存*」"));
        });
      },
      saveEditedLines: function () {
        var self = this;
        if (self.saving || !self.lineEditActive || !self._allLines) return;
        var outText = self._allLines.join(self._lineEol || "\n");
        self.saving = true;
        FE.saveTextWithBackup(self.uri, outText, self.unlocked, function (sok, msg) {
          self.saving = false;
          bridge.toast(msg);
          if (sok) {
            self.dirty = false;
            self.confirmDiscard = false;
            self._editedMap = {};
            self._totalSize = outText.length;
            var def = self.$app && self.$app.$def && self.$app.$def.data;
            if (def) def._fmDirty = true;
            FE.purgeDirCache();
            self.renderEditablePage();
          }
        });
      },
      toggleAudio: function () {
        var self = this;
        if (!audioMod || !audioMod.play) {
          self.audioStatus = "当前手表固件不支持 system.audio";
          bridge.toast(self.audioStatus);
          return;
        }
        if (self.audioPlaying) {
          try {
            if (audioMod.pause) audioMod.pause();
            else if (audioMod.stop) audioMod.stop();
          } catch (e0) {}
          self.audioPlaying = false;
          self.audioStatus = "已暂停";
          return;
        }
        self.audioStatus = "准备音频缓存中...";
        FE.prepareAudioPlayUri(self.uri, function (playUri, tmpUri) {
          if (tmpUri) self._tempAudioUri = tmpUri;
          try {
            audioMod.src = playUri;
            audioMod.onended = function () { self.audioPlaying = false; self.audioStatus = "播放结束"; };
            audioMod.onerror = function () { self.audioPlaying = false; self.audioStatus = "格式不受固件支持，可上传官网播放"; };
            audioMod.play();
            self.audioPlaying = true;
            self.audioStatus = "正在播放中...";
          } catch (e) {
            self.audioPlaying = false;
            self.audioStatus = "音频播放异常";
          }
        });
      },
      stopAudio: function () {
        if (this.audioPlaying && audioMod && audioMod.stop) {
          try { audioMod.stop(); } catch (e) {}
        }
        this.audioPlaying = false;
      }
    }
  };
};
