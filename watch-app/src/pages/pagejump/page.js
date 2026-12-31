// Tovi Play Watch Collapsible Page Jump Selector (v5.1.0)
// Groups pages in collapsible 10-page bands (1~10, 11~20, 21~30, ...);
// Tapping a band header expands/collapses its page buttons (5 per row);
// Tapping any page immediately confirms jump & stashes target page for caller on exit.
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var bridge = toviRequire("xtcBridge");

  function buildDisplayRows(totalPages, curPage, expandedMap) {
    var tot = Math.max(1, Number(totalPages || 1));
    var cur = Math.max(1, Math.min(tot, Number(curPage || 1)));
    var rows = [];
    var gIdx = 0;
    var start;
    for (start = 1; start <= tot; start += 10) {
      var end = Math.min(tot, start + 9);
      var isOpen = !!expandedMap[gIdx];
      var hasCur = (cur >= start && cur <= end);
      rows.push({
        kind: "grp",
        gIdx: gIdx,
        isOpen: isOpen,
        hasCur: hasCur,
        label: "第 " + start + " ~ " + end + " 页" + (hasCur ? " (当前)" : ""),
        arrow: isOpen ? "收起" : "展开"
      });
      if (isOpen) {
        var p = start;
        while (p <= end) {
          var rowObj = { kind: "prow", gIdx: gIdx };
          var k;
          for (k = 0; k < 5; k++) {
            var num = p + k;
            if (num <= end) {
              rowObj["c" + k] = { ok: true, num: num, txt: String(num), isCur: num === cur };
            } else {
              rowObj["c" + k] = { ok: false, num: 0, txt: "", isCur: false };
            }
          }
          rows.push(rowObj);
          p += 5;
        }
      }
      gIdx++;
    }
    return rows;
  }

  function cellNode(ck) {
    return {
      type: "div",
      attr: {},
      classList: function () {
        var c = this.row[ck];
        if (!c || !c.ok) return ["pCellEmpty"];
        return ["pCell", c.isCur ? "pCellOn" : "pCellOff"];
      },
      events: {
        click: function () {
          var c = this.row[ck];
          if (c && c.ok) this.pickPage(c.num);
        }
      },
      children: [
        {
          type: "text",
          attr: { value: function () { return (this.row[ck] && this.row[ck].txt) || ""; } },
          classList: function () {
            var c = this.row[ck];
            return ["pCellTxt", (c && c.isCur) ? "pCellTxtOn" : "pCellTxtOff"];
          }
        }
      ]
    };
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
            { type: "text", attr: { value: function () { return this.headerTitle; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hDoneBtn"],
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "text", attr: { value: "返回" }, classList: ["hDoneTxt"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: function () { return ["statusBar", this.jumped ? "statusBarOk" : "statusBarIdle"]; },
          children: [
            { type: "text", attr: { value: function () { return this.statusText; } }, classList: function () { return ["statusTxt", this.jumped ? "statusTxtOk" : "statusTxtIdle"]; } }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "pjrow" },
              repeat: { exp: function () { return this.displayRows; }, value: "row" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "grp"; },
                  classList: function () { return ["grpBar", this.row.hasCur ? "grpBarCur" : "grpBarNorm"]; },
                  events: { click: function () { this.toggleGroup(this.row.gIdx); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.row.label; } }, classList: ["grpTxt"] },
                    { type: "text", attr: { value: function () { return this.row.arrow; } }, classList: ["grpArr"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "prow"; },
                  classList: ["pGridRow"],
                  children: [
                    cellNode("c0"), cellNode("c1"), cellNode("c2"), cellNode("c3"), cellNode("c4")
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
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "40px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "32px", height: "32px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "136px", height: "22px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", lines: 1 },
      ".hDoneBtn": { justifyContent: "center", alignItems: "center", width: "44px", height: "30px", borderRadius: "12px", backgroundColor: TS.COLORS.primary },
      ".hDoneTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".statusBar": { width: "226px", height: "28px", borderRadius: "10px", justifyContent: "center", alignItems: "center", marginBottom: "6px", paddingLeft: "8px", paddingRight: "8px" },
      ".statusBarIdle": { backgroundColor: TS.COLORS.surfaceHigh },
      ".statusBarOk": { backgroundColor: "#122E22", borderWidth: "1px", borderColor: "#22C55E" },
      ".statusTxt": { width: "210px", height: "18px", fontSize: "12px", textAlign: "center", lines: 1 },
      ".statusTxtIdle": { color: TS.COLORS.onSurfaceVariant },
      ".statusTxtOk": { color: "#4ADE80", fontWeight: "bold" },
      ".scroll": { flexDirection: "column", width: "240px", height: "164px" },
      ".rowWrap": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "6px" },
      ".grpBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "226px", height: "38px", borderRadius: "12px", paddingLeft: "12px", paddingRight: "12px", "opacity:active": "0.7" },
      ".grpBarNorm": { backgroundColor: TS.COLORS.card },
      ".grpBarCur": { backgroundColor: "#1F2433", borderWidth: "1px", borderColor: TS.COLORS.primary },
      ".grpTxt": { width: "156px", height: "20px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1 },
      ".grpArr": { width: "40px", height: "18px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal, textAlign: "right", lines: 1 },
      ".pGridRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "224px", height: "36px" },
      ".pCell": { justifyContent: "center", alignItems: "center", width: "40px", height: "34px", borderRadius: "10px", "opacity:active": "0.7" },
      ".pCellEmpty": { width: "40px", height: "34px" },
      ".pCellOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pCellOn": { backgroundColor: TS.COLORS.primary },
      ".pCellTxt": { fontSize: "14px", fontWeight: "bold", textAlign: "center" },
      ".pCellTxtOff": { color: TS.COLORS.onSurface },
      ".pCellTxtOn": { color: TS.COLORS.onPrimary },
      "@MEDIA": [
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "194px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "138px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "244px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "284px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          ctxKey: "home_page",
          headerTitle: "选择页码",
          curPage: 1,
          totalPages: 1,
          jumped: false,
          statusText: "点击折叠分组展开并选择页码",
          expandedMap: {},
          displayRows: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "pagejump", ["key", "curPage", "totalPages", "title"]);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        var st = (def && def._pageJumpCtx) ? def._pageJumpCtx : null;
        if (st) {
          def._pageJumpCtx = null;
          if (st.key) rp.key = st.key;
          if (st.curPage) rp.curPage = st.curPage;
          if (st.totalPages) rp.totalPages = st.totalPages;
          if (st.title) rp.title = st.title;
        }
        this.ctxKey = String(rp.key || "home_page");
        this.headerTitle = String(rp.title || "选择页码");
        this.totalPages = Math.max(1, Number(rp.totalPages || 1));
        this.curPage = Math.max(1, Math.min(this.totalPages, Number(rp.curPage || 1)));
        this.statusText = "当前第 " + this.curPage + " / " + this.totalPages + " 页 · 点分组展开";
        var curGrp = Math.floor((this.curPage - 1) / 10);
        var exp = {};
        exp[curGrp] = true;
        this.expandedMap = exp;
        this.rebuildRows();
      },
      rebuildRows: function () {
        this.displayRows = buildDisplayRows(this.totalPages, this.curPage, this.expandedMap);
      },
      toggleGroup: function (gIdx) {
        var next = {};
        var k;
        for (k in this.expandedMap) {
          if (Object.prototype.hasOwnProperty.call(this.expandedMap, k)) next[k] = this.expandedMap[k];
        }
        next[gIdx] = !next[gIdx];
        this.expandedMap = next;
        this.rebuildRows();
      },
      pickPage: function (num) {
        var p = Math.max(1, Math.min(this.totalPages, Number(num || 1)));
        this.curPage = p;
        this.jumped = true;
        this.statusText = "已跳转到第 " + p + " 页（返回即可查看）";
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pageJumpResult = { key: this.ctxKey, page: p };
        }
        this.rebuildRows();
        bridge.toast("已跳转到第 " + p + " 页");
      }
    }
  };
};
