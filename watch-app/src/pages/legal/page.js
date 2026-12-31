// Tovi Play Watch Unified PRC Legal Terms Reader (v5.2.1 - Single Always-Visible List + Safe Chunking)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");

  function splitTextChunks(rawText, maxChars) {
    var out = [];
    var lim = maxChars || 95;
    var paras = String(rawText || "").replace(/\r/g, "").split("\n");
    for (var i = 0; i < paras.length; i++) {
      var p = paras[i].replace(/^\s+|\s+$/g, "");
      if (!p) continue;
      if (p.length <= lim) {
        out.push(p);
      } else {
        var pos = 0;
        while (pos < p.length) {
          out.push(p.slice(pos, pos + lim));
          pos += lim;
        }
      }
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
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            {
              type: "text",
              attr: { value: function () { return this.docTitle || "法律条款"; } },
              classList: ["hTitle"]
            },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.reloadCurrent(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        // Single ALWAYS-VISIBLE list (critical for XTC ACE Lite: never toggle shown on <list>!)
        {
          type: "list",
          attr: {},
          classList: ["listBox"],
          children: [
            // Loading row
            {
              type: "list-item",
              attr: { type: "st_load" },
              repeat: { exp: function () { return this.loadRows; }, value: "_lr" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["centerCard"],
                  children: [{ type: "text", attr: { value: "加载官方条款中..." }, classList: ["mutedTxt"] }]
                }
              ]
            },
            // Error row
            {
              type: "list-item",
              attr: { type: "st_err" },
              repeat: { exp: function () { return this.errRows; }, value: "er" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["centerCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.er.msg; } }, classList: ["errTxt"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["retryBtn"],
                      events: { click: function () { this.reloadCurrent(); } },
                      children: [{ type: "text", attr: { value: "点击重试" }, classList: ["retryTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Mode 1: Index header
            {
              type: "list-item",
              attr: { type: "lhd" },
              repeat: { exp: function () { return this.idxHdrRows; }, value: "_ih" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["metaCard"],
                  children: [
                    { type: "text", attr: { value: function () { return "Tovi Play 法律合规中心 v" + this.legalVersion; } }, classList: ["metaTitle"] },
                    { type: "text", attr: { value: function () { return "生效日期：" + this.updatedAt + " · 共 " + this.docs.length + " 份协议"; } }, classList: ["metaSub"] }
                  ]
                }
              ]
            },
            // Mode 1: Index document cards
            {
              type: "list-item",
              attr: { type: "ldoc" },
              repeat: { exp: function () { return this.idxDocRows; }, value: "d" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["docCard"],
                  events: { click: function () { this.openDoc(this.d.id, this.d.shortTitle || this.d.title); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.d.shortTitle || this.d.title; } }, classList: ["docTitle"] },
                    { type: "text", attr: { value: function () { return this.d.summary || "点击阅读全文 >"; } }, classList: ["docSub"] }
                  ]
                }
              ]
            },
            // Mode 2: Reader header
            {
              type: "list-item",
              attr: { type: "rhd" },
              repeat: { exp: function () { return this.readerHdrRows; }, value: "rh" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["metaCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.rh.title; } }, classList: ["metaTitle"] },
                    { type: "text", attr: { value: function () { return this.rh.meta; } }, classList: ["metaSub"] }
                  ]
                }
              ]
            },
            // Mode 2: Reader section heading items
            {
              type: "list-item",
              attr: { type: "rblk" },
              repeat: { exp: function () { return this.readerBlocks; }, value: "bk" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return [this.bk.isHead ? "headCard" : "paraCard"]; },
                  children: [
                    { type: "text", attr: { value: function () { return this.bk.text; } }, classList: function () { return [this.bk.isHead ? "secHead" : "secBody"]; } }
                  ]
                }
              ]
            },
            // Mode 2: Back to index button at bottom
            {
              type: "list-item",
              attr: { type: "rfoot" },
              repeat: { exp: function () { return this.readerHdrRows; }, value: "_rf" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["backIdxBtn"],
                  events: { click: function () { this.handleBack(); } },
                  children: [{ type: "text", attr: { value: "返回全部法律条款列表" }, classList: ["backIdxTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "42px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "34px", height: "34px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "148px", height: "24px", fontSize: "15px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface, textOverflow: "ellipsis", lines: 1 },
      ".listBox": { width: "240px", height: "198px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingBottom: "7px", flexDirection: "column" },
      ".centerCard": { width: "224px", padding: "18px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, flexDirection: "column", alignItems: "center" },
      ".mutedTxt": { fontSize: "13px", color: TS.COLORS.onSurfaceVariant },
      ".errTxt": { width: "196px", fontSize: "12px", color: TS.COLORS.errorText, textAlign: "center", marginBottom: "10px" },
      ".retryBtn": { justifyContent: "center", alignItems: "center", width: "100px", height: "32px", borderRadius: "16px", backgroundColor: TS.COLORS.primary },
      ".retryTxt": { fontSize: "13px", color: "#FFFFFF", fontWeight: "bold" },
      ".metaCard": { width: "224px", padding: "10px", borderRadius: "12px", backgroundColor: "#261B17", flexDirection: "column" },
      ".metaTitle": { fontSize: "13px", fontWeight: "bold", color: "#FFCC80" },
      ".metaSub": { fontSize: "11px", color: "#D7CCC8", marginTop: "3px" },
      ".docCard": { width: "224px", padding: "10px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, flexDirection: "column", "opacity:active": "0.75" },
      ".docTitle": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".docSub": { fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px" },
      ".headCard": { width: "224px", paddingLeft: "10px", paddingRight: "10px", paddingTop: "8px", paddingBottom: "4px", borderRadius: "10px", backgroundColor: "#1F2937", flexDirection: "column" },
      ".paraCard": { width: "224px", paddingLeft: "10px", paddingRight: "10px", paddingTop: "6px", paddingBottom: "6px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh, flexDirection: "column" },
      ".secHead": { fontSize: "13px", fontWeight: "bold", color: "#FFB74D" },
      ".secBody": { fontSize: "12px", color: TS.COLORS.onSurface, lineHeight: "18px" },
      ".backIdxBtn": { width: "224px", height: "34px", borderRadius: "12px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center" },
      ".backIdxTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" }
    },
    vm: {
      data: function () {
        return {
          legalVersion: "5.2.0",
          updatedAt: "2026-12-25",
          docs: [],
          activeDocId: "",
          docTitle: "法律条款",
          loadRows: [1],
          errRows: [],
          idxHdrRows: [],
          idxDocRows: [],
          readerHdrRows: [],
          readerBlocks: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "legal", ["docId", "title"]) || {};
        if (rp.docId) {
          this.openDoc(String(rp.docId), String(rp.title || "法律条款"));
        } else {
          this.loadIndex();
        }
      },
      _showLoading: function () {
        this.loadRows = [1];
        this.errRows = [];
        this.idxHdrRows = [];
        this.idxDocRows = [];
        this.readerHdrRows = [];
        this.readerBlocks = [];
      },
      _showError: function (msg) {
        this.loadRows = [];
        this.errRows = [{ msg: String(msg || "加载失败") }];
        this.idxHdrRows = [];
        this.idxDocRows = [];
        this.readerHdrRows = [];
        this.readerBlocks = [];
      },
      _showIndex: function () {
        this.loadRows = [];
        this.errRows = [];
        this.readerHdrRows = [];
        this.readerBlocks = [];
        this.idxHdrRows = [1];
        this.idxDocRows = this.docs.slice(0);
      },
      handleBack: function () {
        if (this.activeDocId) {
          this.activeDocId = "";
          this.docTitle = "法律条款";
          if (this.docs.length) this._showIndex();
          else this.loadIndex();
          return;
        }
        bridge.navBack();
      },
      reloadCurrent: function () {
        if (this.activeDocId) this.openDoc(this.activeDocId, this.docTitle);
        else this.loadIndex();
      },
      loadIndex: function () {
        var self = this;
        self._showLoading();
        api.getLegalDocuments(function (ok, data, err) {
          if (!ok || !data || !data.ok) {
            self._showError(api.humanError(data, err, "加载条款失败"));
            return;
          }
          self.legalVersion = String(data.version || "5.2.0");
          self.updatedAt = String(data.updatedAt || "2026-12-25");
          self.docs = data.documents || [];
          self._showIndex();
        });
      },
      openDoc: function (docId, shortTitle) {
        var self = this;
        var idStr = String(docId || "").replace(/^\s+|\s+$/g, "");
        if (!idStr) return;
        self.activeDocId = idStr;
        self.docTitle = String(shortTitle || "法律条款").slice(0, 8);
        self._showLoading();
        api.getLegalDocument(idStr, function (ok, data, err) {
          if (!ok || !data || !data.ok || !data.document) {
            self._showError(api.humanError(data, err, "加载全文失败"));
            return;
          }
          var d = data.document;
          self.legalVersion = String(data.version || "5.2.0");
          self.updatedAt = String(data.updatedAt || "2026-12-25");
          var secs = d.sections || [];
          var blocks = [];
          for (var i = 0; i < secs.length; i++) {
            var s = secs[i];
            if (!s) continue;
            if (s.heading) blocks.push({ isHead: true, text: String(s.heading) });
            var chunks = splitTextChunks(s.body || "", 92);
            for (var j = 0; j < chunks.length; j++) {
              blocks.push({ isHead: false, text: chunks[j] });
            }
          }
          self.loadRows = [];
          self.errRows = [];
          self.idxHdrRows = [];
          self.idxDocRows = [];
          self.readerHdrRows = [{
            title: String(d.title || shortTitle || "法律条款"),
            meta: "版本 v" + self.legalVersion + " · 更新 " + self.updatedAt + " · 依中国现行法律编制"
          }];
          self.readerBlocks = blocks;
        });
      }
    }
  };
};
