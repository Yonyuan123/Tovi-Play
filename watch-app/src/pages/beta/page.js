// Tovi Play Watch Beta / Early-Access Channel Page (v5.5.2 — Native XTC IME + Unified MD3 Dark OLED UI, Pure ES5)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  function clipText(s, n) {
    var t = String(s || "").replace(/\s+/g, " ");
    return t.length > n ? (t.slice(0, n - 1) + "..") : t;
  }

  function normThumb(raw, apiBase) {
    var u = String(raw || "").trim();
    if (!u || u.indexOf(".svg") >= 0) return "/common/img/icon.png";
    if (u.indexOf("http://") === 0 || u.indexOf("https://") === 0 || u.indexOf("/common/") === 0) return u;
    if (u.charAt(0) === "/") return String(apiBase || cache.DEFAULT_API_BASE || "").replace(/\/+$/, "") + u;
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
            { type: "text", attr: { value: "灰度内测通道" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.loadMine(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "redeem" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["heroCard"],
                  children: [
                    { type: "text", attr: { value: "输入 8 位内测邀请码" }, classList: ["secTitle"] },
                    { type: "text", attr: { value: "内测作品不会出现在公共大厅，点击下方输入框调起手表输入法输入邀请码即可抢先体验。" }, classList: ["secSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["inputBox"],
                      events: { click: function () { this.openCodeIme(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.codeInput ? this.codeInput : "点击输入 8 位内测码 (如 ABCD-1234)"; } },
                          classList: function () { return [this.codeInput ? "inputVal" : "inputPh"]; }
                        }
                      ]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.errText; } },
                      shown: function () { return !!this.errText; },
                      classList: ["errTxt"]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["priBtn", this.redeeming ? "priBtnDim" : "priBtnHot"]; },
                      events: { click: function () { this.doRedeem(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.redeeming ? "核验内测码中..." : "加入并查看内测作品"; } }, classList: ["priBtnTxt"] }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "listhead" },
              classList: ["sec"],
              children: [
                { type: "text", attr: { value: function () { return this.loading ? "正在读取我的内测作品..." : ("我的内测通道 (" + this.rows.length + ")"); } }, classList: ["listHdrTxt"] }
              ]
            },
            {
              type: "list-item",
              attr: { type: "brow" },
              repeat: { exp: function () { return this.rows; }, value: "bw" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["workCard"],
                  events: { click: function () { this.openWork(this.bw); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.bw.thumb; } }, classList: ["workIc"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["workCol"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.bw.title; } },
                          shown: function () { return !TS.shouldUseMarquee(this.bw.fullTitle || this.bw.title, 10, this.mqOn); },
                          classList: ["workTitle"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.bw.fullTitle || this.bw.title; } },
                          shown: function () { return TS.shouldUseMarquee(this.bw.fullTitle || this.bw.title, 10, this.mqOn); },
                          classList: ["workTitleMq"]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.bw.sub; } },
                          shown: function () { return !TS.shouldUseMarquee(this.bw.fullSub || this.bw.sub, 13, this.mqOn); },
                          classList: ["workSub"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.bw.fullSub || this.bw.sub; } },
                          shown: function () { return TS.shouldUseMarquee(this.bw.fullSub || this.bw.sub, 13, this.mqOn); },
                          classList: ["workSubMq"]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["pill", this.bw.isOwned ? "pillOwn" : "pillJoin"]; },
                          children: [
                            { type: "text", attr: { value: function () { return this.bw.badge; } }, classList: function () { return ["pillTxt", this.bw.isOwned ? "pillTxtOwn" : "pillTxtJoin"]; } }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "bempty" },
              repeat: { exp: function () { return this.emptyRows; }, value: "em" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["emptyCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.em.text; } }, classList: ["emptyTxt"] }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "240px", height: "42px", paddingLeft: "8px", paddingRight: "8px", backgroundColor: TS.COLORS.surface },
      ".hBtn": { width: "34px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh, alignItems: "center", justifyContent: "center", "opacity:active": "0.7" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "148px", height: "24px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".scroll": { width: "240px", height: "198px", flexDirection: "column" },
      ".sec": { width: "240px", flexDirection: "column", alignItems: "center", paddingBottom: "8px" },
      ".heroCard": { width: "224px", flexDirection: "column", alignItems: "center", paddingTop: "12px", paddingBottom: "12px", paddingLeft: "12px", paddingRight: "12px", borderRadius: "18px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.primaryContainer },
      ".secTitle": { width: "198px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".secSub": { width: "198px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "4px" },
      ".inputBox": { width: "198px", height: "40px", marginTop: "8px", paddingLeft: "10px", paddingRight: "10px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1.5px", borderColor: TS.COLORS.primary, justifyContent: "center", "opacity:active": "0.75" },
      ".inputVal": { width: "178px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".inputPh": { width: "178px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, lines: 1, textOverflow: "ellipsis" },
      ".errTxt": { width: "198px", fontSize: "11px", color: "#FF8A80", marginTop: "6px" },
      ".priBtn": { width: "198px", height: "38px", borderRadius: "19px", marginTop: "10px", justifyContent: "center", alignItems: "center", "opacity:active": "0.8" },
      ".priBtnHot": { backgroundColor: TS.COLORS.primary },
      ".priBtnDim": { backgroundColor: TS.COLORS.surfaceDim },
      ".priBtnTxt": { width: "186px", fontSize: "13px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center" },
      ".listHdrTxt": { width: "224px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurfaceVariant, paddingLeft: "4px" },
      ".workCard": { width: "224px", flexDirection: "row", alignItems: "center", paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, "opacity:active": "0.75" },
      ".workIc": { width: "40px", height: "40px", borderRadius: "10px", marginRight: "10px", backgroundColor: TS.COLORS.surfaceHigh, objectFit: "cover" },
      ".workCol": { width: "152px", flexDirection: "column", alignItems: "flex-start" },
      ".workTitle": { width: "152px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".workTitleMq": { width: "152px", height: "19px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".workSub": { width: "152px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, marginTop: "2px", lines: 1, textOverflow: "ellipsis" },
      ".workSubMq": { width: "152px", height: "15px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, marginTop: "2px" },
      ".pill": { height: "20px", paddingLeft: "8px", paddingRight: "8px", borderRadius: "10px", marginTop: "4px", justifyContent: "center", alignItems: "center" },
      ".pillOwn": { backgroundColor: TS.COLORS.primaryContainer },
      ".pillJoin": { backgroundColor: TS.COLORS.tealContainer },
      ".pillTxt": { fontSize: "10px", fontWeight: "bold" },
      ".pillTxtOwn": { color: TS.COLORS.onPrimaryContainer },
      ".pillTxtJoin": { color: TS.COLORS.teal },
      ".emptyCard": { width: "224px", paddingTop: "14px", paddingBottom: "14px", paddingLeft: "14px", paddingRight: "14px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, alignItems: "center" },
      ".emptyTxt": { width: "194px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center" },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" } },
        { condition: "screen and (width: 320) and (height: 380)", ".page": { height: "285px" }, ".scroll": { height: "243px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          codeInput: "",
          errText: "",
          redeeming: false,
          loading: true,
          rows: [],
          emptyRows: [],
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        TS.syncMqPrefs(this, cache);
        this.loadMine();
      },
      openCodeIme: function () {
        var self = this;
        if (self.redeeming) return;
        self.errText = "";
        bridge.openInputMethod({
          inputText: self.codeInput || "",
          confirmText: "确定",
          maxLength: 12
        }, function (ok, txt, err) {
          if (!ok) {
            if (err === "no_ime_api") {
              self.errText = "当前机型系统不支持手表输入法，请在官网「内测通道」输码加入后点右上角刷新";
              bridge.toast("当前系统不支持输入法");
            }
            return;
          }
          var raw = String(txt || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
          if (raw.length > 4) {
            self.codeInput = raw.slice(0, 4) + "-" + raw.slice(4);
          } else {
            self.codeInput = raw;
          }
        });
      },
      doRedeem: function () {
        var self = this;
        if (self.redeeming) return;
        var clean = String(self.codeInput || "").replace(/[^A-Za-z0-9]/g, "");
        if (clean.length < 8) {
          self.errText = "请先点击上方输入框填写完整的 8 位内测码";
          bridge.toast("请输入完整的 8 位内测码");
          return;
        }
        self.redeeming = true;
        self.errText = "";
        api.redeemBetaCode(self.codeInput, function (ok, res, err) {
          self.redeeming = false;
          if (ok && res && res.ok && res.itemId) {
            bridge.toast("已加入内测: " + String(res.itemName || res.itemId));
            self.codeInput = "";
            self.loadMine();
            bridge.navPush(res.itemKind === "rpk" ? "rpkdetail" : "detail", { id: String(res.itemId) });
          } else {
            var msg = api.humanError(res, err, "内测码无效或已结束");
            self.errText = msg;
            bridge.toast(msg);
          }
        });
      },
      loadMine: function () {
        var self = this;
        self.loading = true;
        cache.getApiBase(function (apiBase) {
          api.getMyBetaWorks(function (ok, res) {
            self.loading = false;
            if (!ok || !res || !res.ok) {
              self.rows = [];
              self.emptyRows = [{ text: "加载失败，请点击右上角刷新重试" }];
              return;
            }
            var out = [];
            var owned = res.owned || [];
            var joined = res.joined || [];
            var i, w;
            for (i = 0; i < owned.length; i++) {
              w = owned[i];
              out.push({
                itemId: String(w.itemId || ""),
                itemKind: String(w.itemKind || "theme"),
                isOwned: true,
                fullTitle: String(w.name || w.itemId),
                title: clipText(w.name || w.itemId, 11),
                fullSub: "邀请码 " + String(w.inviteCode || "-") + " · " + Number(w.testerCount || 0) + "人",
                sub: "邀请码 " + String(w.inviteCode || "-") + " · " + Number(w.testerCount || 0) + "人",
                badge: "我发起的内测 · 点进查看",
                thumb: normThumb(w.thumbUrl, apiBase)
              });
            }
            for (i = 0; i < joined.length; i++) {
              w = joined[i];
              out.push({
                itemId: String(w.itemId || ""),
                itemKind: String(w.itemKind || "theme"),
                isOwned: false,
                fullTitle: String(w.name || w.itemId),
                title: clipText(w.name || w.itemId, 11),
                fullSub: (w.itemKind === "rpk" ? "RPK 应用" : "个性主题") + " · " + String(w.author || "创作者"),
                sub: (w.itemKind === "rpk" ? "RPK 应用" : "个性主题") + " · " + clipText(w.author || "创作者", 7),
                badge: "已加入内测 · 立即体验 >",
                thumb: normThumb(w.thumbUrl, apiBase)
              });
            }
            self.rows = out;
            self.emptyRows = out.length ? [] : [{ text: "暂无进行中的内测作品，请点击上方输入框填写 8 位内测码加入体验" }];
          });
        });
      },
      openWork: function (bw) {
        if (!bw || !bw.itemId) return;
        bridge.navPush(bw.itemKind === "rpk" ? "rpkdetail" : "detail", { id: String(bw.itemId) });
      }
    }
  };
};
