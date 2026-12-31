module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  var MODES = [
    { id: "digital", label: "叠字" },
    { id: "pointer", label: "三针" },
    { id: "hybrid", label: "双显" }
  ];

  var BGS_ROW1 = [
    { id: "obsidian", label: "曜黑" },
    { id: "titanium", label: "钛金" },
    { id: "midnight", label: "午夜" }
  ];

  var BGS_ROW2 = [
    { id: "warm_paper", label: "暖纸" },
    { id: "retro_crt", label: "复古" }
  ];

  var ACCENTS = [
    { id: "#FF6B4A", cls: "dot_0", bdCls: "bdAcc_0", txtCls: "accTxt_0" },
    { id: "#5AD5C0", cls: "dot_1", bdCls: "bdAcc_1", txtCls: "accTxt_1" },
    { id: "#F5B841", cls: "dot_2", bdCls: "bdAcc_2", txtCls: "accTxt_2" },
    { id: "#58A6FF", cls: "dot_3", bdCls: "bdAcc_3", txtCls: "accTxt_3" },
    { id: "#A78BFA", cls: "dot_4", bdCls: "bdAcc_4", txtCls: "accTxt_4" }
  ];

  function accentMeta(accId) {
    for (var i = 0; i < ACCENTS.length; i++) {
      if (ACCENTS[i].id === accId) return ACCENTS[i];
    }
    return ACCENTS[0];
  }

  function makeModeNode(opt) {
    return {
      type: "div",
      attr: {},
      classList: function () { return ["optChip", this.mode === opt.id ? "chipOn" : "chipOff"]; },
      events: { click: function () { this.pickMode(opt.id); } },
      children: [
        {
          type: "text",
          attr: { value: opt.label },
          classList: function () { return ["optChipTxt", this.mode === opt.id ? "chipTxtOn" : "chipTxtOff"]; }
        }
      ]
    };
  }

  function makeBgNode(opt) {
    return {
      type: "div",
      attr: {},
      classList: function () { return ["bgChip", this.bg === opt.id ? "chipOn" : "chipOff"]; },
      events: { click: function () { this.pickBg(opt.id); } },
      children: [
        {
          type: "text",
          attr: { value: opt.label },
          classList: function () { return ["bgChipTxt", this.bg === opt.id ? "chipTxtOn" : "chipTxtOff"]; }
        }
      ]
    };
  }

  function makeAccentNode(opt) {
    return {
      type: "div",
      attr: {},
      classList: function () { return ["colorDot", opt.cls, this.accent === opt.id ? "dotSel" : "dotIdle"]; },
      events: { click: function () { this.pickAccent(opt.id); } }
    };
  }

  function buildListNodes(list, builder) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      out.push(builder(list[i]));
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
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: "DIY工坊" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.handleQrBtnTap(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/qr.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["tabRow"],
          children: [
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabBtn", this.tab === 0 ? "chipOn" : "chipOff"]; },
              events: { click: function () { this.switchTab(0); } },
              children: [
                {
                  type: "text",
                  attr: { value: "表盘创作" },
                  classList: function () { return ["tabBtnTxt", this.tab === 0 ? "chipTxtOn" : "chipTxtOff"]; }
                }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabBtn", this.tab === 1 ? "chipOn" : "chipOff"]; },
              events: { click: function () { this.switchTab(1); } },
              children: [
                {
                  type: "text",
                  attr: { value: "提取码/记录" },
                  classList: function () { return ["tabBtnTxt", this.tab === 1 ? "chipTxtOn" : "chipTxtOff"]; }
                }
              ]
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
              attr: { type: "preview" },
              repeat: { exp: function () { return this.tab0Rows; }, value: "_t0" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["watchMock", "bgMock_" + this.bg, this.mockBdCls]; },
                  children: [
                    {
                      type: "text",
                      attr: { value: function () { return this.mode === "pointer" ? "XII" : "10:09"; } },
                      classList: function () { return ["mockTime", this.bg === "warm_paper" ? "mockFgDark" : "mockFgLight"]; }
                    },
                    {
                      type: "text",
                      attr: { value: function () { return (this.showSteps ? "8420步 " : "") + (this.showBat ? "92%" : ""); } },
                      classList: function () { return ["mockSub", this.mockAccCls]; }
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "modes" },
              repeat: { exp: function () { return this.tab0Rows; }, value: "_t0m" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["grpCard"],
                  children: [
                    { type: "text", attr: { value: "版式风格 (三针已修复防黑屏)" }, classList: ["grpLabel"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["chipRow"],
                      children: buildListNodes(MODES, makeModeNode)
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "bgs" },
              repeat: { exp: function () { return this.tab0Rows; }, value: "_t0b" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["grpCard"],
                  children: [
                    { type: "text", attr: { value: "表盘底色" }, classList: ["grpLabel"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["chipRow"],
                      children: buildListNodes(BGS_ROW1, makeBgNode)
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["chipRowLeft"],
                      children: buildListNodes(BGS_ROW2, makeBgNode)
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "accents" },
              repeat: { exp: function () { return this.tab0Rows; }, value: "_t0a" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["grpCard"],
                  children: [
                    { type: "text", attr: { value: "高亮色彩与组件" }, classList: ["grpLabel"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["dotRow"],
                      children: buildListNodes(ACCENTS, makeAccentNode)
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["chipRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["togChip", this.showSteps ? "chipOn" : "chipOff"]; },
                          events: { click: function () { this.showSteps = !this.showSteps; } },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.showSteps ? "计步:开" : "计步:关"; } },
                              classList: function () { return ["togChipTxt", this.showSteps ? "chipTxtOn" : "chipTxtOff"]; }
                            }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["togChip", this.showBat ? "chipOn" : "chipOff"]; },
                          events: { click: function () { this.showBat = !this.showBat; } },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.showBat ? "电量:开" : "电量:关"; } },
                              classList: function () { return ["togChipTxt", this.showBat ? "chipTxtOn" : "chipTxtOff"]; }
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["chipRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["togChip", this.allowWebDownload ? "chipOn" : "chipOff"]; },
                          events: { click: function () { this.allowWebDownload = !this.allowWebDownload; bridge.toast(this.allowWebDownload ? "允许官网公开下载原包" : "已禁止官网公开下载(保护)"); } },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.allowWebDownload ? "官网下载:开" : "官网下载:禁"; } },
                              classList: function () { return ["togChipTxt", this.allowWebDownload ? "chipTxtOn" : "chipTxtOff"]; }
                            }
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
              attr: { type: "go" },
              repeat: { exp: function () { return this.tab0Rows; }, value: "_t0g" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["genBtn"],
                  events: { click: function () { this.generateDial(); } },
                  children: [
                    {
                      type: "text",
                      attr: { value: function () { return this.creating ? "云端渲染中..." : "生成表盘并查看安装"; } },
                      classList: ["genBtnTxt"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "codebox" },
              repeat: { exp: function () { return this.tab1Rows; }, value: "_t1c" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["grpCard"],
                  children: [
                    { type: "text", attr: { value: "网页提取码 (表盘 / 字体)" }, classList: ["grpLabel"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["imePill"],
                      events: { click: function () { this.openCodeIme(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.diyCode ? ("提取码: " + this.diyCode) : "点此输入6位提取码"; } },
                          classList: ["imeTxt"]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["genBtn"],
                      events: { click: function () { this.lookupAndOpen(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.lookingUp ? "查询中..." : "提取资源直装"; } },
                          classList: ["genBtnTxt"]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "hint" },
              repeat: { exp: function () { return this.tab1Rows; }, value: "_t1h" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["grpCard"],
                  children: [
                    { type: "text", attr: { value: "网页: https://play.example.com" }, classList: ["hintUrl"] },
                    { type: "text", attr: { value: "手机/电脑支持自由画布与TTF字体转换" }, classList: ["hintSub"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "rec" },
              repeat: { exp: function () { return this.tab === 1 ? this.recentList : []; }, value: "r" },
              classList: ["secWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["recRow"],
                  events: { click: function () { this.openRecent(this.r); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["recInfo"],
                      children: [
                        { type: "text", attr: { value: function () { return this.r.name || "DIY作品"; } }, classList: ["recName"] },
                        { type: "text", attr: { value: function () { return this.r.badge; } }, classList: ["recCode"] }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16"] }
                  ]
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
        height: "42px",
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
      ".ic18": { width: "18px", height: "18px" },
      ".ic16": { width: "16px", height: "16px" },
      ".hTitle": {
        width: "132px",
        height: "24px",
        fontSize: "18px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onSurface
      },
      ".tabRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "36px"
      },
      ".tabBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "110px",
        height: "30px",
        borderRadius: "15px",
        "opacity:active": "0.7"
      },
      ".tabBtnTxt": {
        fontSize: "15px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".chipOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".chipOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".chipTxtOn": { color: TS.COLORS.primary },
      ".chipTxtOff": { color: TS.COLORS.onSurfaceBody },
      ".scroll": {
        flexDirection: "column",
        width: "240px",
        height: "162px"
      },
      ".secWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        marginBottom: "8px"
      },
      ".watchMock": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "116px",
        height: "116px",
        borderRadius: "24px",
        borderWidth: "3px"
      },
      ".bgMock_obsidian": { backgroundColor: "#0D0E13" },
      ".bgMock_titanium": { backgroundColor: "#1B1E23" },
      ".bgMock_midnight": { backgroundColor: "#0D1B2A" },
      ".bgMock_warm_paper": { backgroundColor: "#F4EFE6" },
      ".bgMock_retro_crt": { backgroundColor: "#111A14" },
      ".bdAcc_0": { borderColor: "#FF6B4A" },
      ".bdAcc_1": { borderColor: "#5AD5C0" },
      ".bdAcc_2": { borderColor: "#F5B841" },
      ".bdAcc_3": { borderColor: "#58A6FF" },
      ".bdAcc_4": { borderColor: "#A78BFA" },
      ".mockTime": {
        fontSize: "26px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".mockFgLight": { color: "#FFFFFF" },
      ".mockFgDark": { color: "#1C1B1F" },
      ".mockSub": {
        fontSize: "13px",
        fontWeight: "bold",
        textAlign: "center",
        marginTop: "6px"
      },
      ".accTxt_0": { color: "#FF6B4A" },
      ".accTxt_1": { color: "#5AD5C0" },
      ".accTxt_2": { color: "#F5B841" },
      ".accTxt_3": { color: "#58A6FF" },
      ".accTxt_4": { color: "#A78BFA" },
      ".grpCard": {
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "flex-start",
        width: "228px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".grpLabel": {
        width: "208px",
        height: "20px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.onSurfaceVariant,
        marginBottom: "6px"
      },
      ".chipRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "208px",
        height: "32px",
        marginBottom: "6px"
      },
      ".chipRowLeft": {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "208px",
        height: "30px"
      },
      ".optChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "65px",
        height: "30px",
        borderRadius: "15px",
        "opacity:active": "0.7"
      },
      ".optChipTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".bgChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "62px",
        height: "28px",
        borderRadius: "14px",
        marginRight: "6px",
        "opacity:active": "0.7"
      },
      ".bgChipTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".dotRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "208px",
        height: "32px",
        marginBottom: "8px"
      },
      ".colorDot": {
        width: "28px",
        height: "28px",
        borderRadius: "14px",
        borderColor: "#FFFFFF"
      },
      ".dot_0": { backgroundColor: "#FF6B4A" },
      ".dot_1": { backgroundColor: "#5AD5C0" },
      ".dot_2": { backgroundColor: "#F5B841" },
      ".dot_3": { backgroundColor: "#58A6FF" },
      ".dot_4": { backgroundColor: "#A78BFA" },
      ".dotSel": { borderWidth: "2px" },
      ".dotIdle": { borderWidth: "0px" },
      ".togChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "98px",
        height: "30px",
        borderRadius: "15px",
        "opacity:active": "0.7"
      },
      ".togChipTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".genBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "208px",
        height: "42px",
        borderRadius: "21px",
        backgroundColor: TS.COLORS.primary,
        marginTop: "4px",
        "opacity:active": "0.7"
      },
      ".genBtnTxt": {
        fontSize: "16px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onPrimary
      },
      ".imePill": {
        justifyContent: "center",
        alignItems: "flex-start",
        width: "208px",
        height: "38px",
        borderRadius: "15px",
        backgroundColor: TS.COLORS.surfaceHigh,
        paddingLeft: "10px",
        paddingRight: "10px",
        marginBottom: "8px",
        "opacity:active": "0.7"
      },
      ".imeTxt": {
        width: "188px",
        height: "20px",
        fontSize: "15px",
        color: TS.COLORS.onSurface
      },
      ".hintUrl": {
        width: "208px",
        height: "20px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.teal
      },
      ".hintSub": {
        width: "208px",
        height: "36px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "4px"
      },
      ".recRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "58px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "12px",
        paddingRight: "12px",
        "opacity:active": "0.7"
      },
      ".recInfo": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "176px",
        height: "44px"
      },
      ".recName": {
        width: "176px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".recCode": {
        width: "176px",
        height: "20px",
        fontSize: "13px",
        color: TS.COLORS.secondary
      },
      "@MEDIA": [
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".scroll": { height: "192px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".scroll": { height: "136px" }
        },
        {
          condition: "screen and (width: 320) and (height: 380)",
          ".page": { height: "285px" },
          ".scroll": { height: "207px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".scroll": { height: "242px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".scroll": { height: "282px" }
        }
      ]
    },
    vm: {
      data: function () {
        var am = accentMeta("#FF6B4A");
        return {
          tab: 0,
          tab0Rows: [1],
          tab1Rows: [],
          mode: "digital",
          bg: "obsidian",
          accent: am.id,
          mockBdCls: am.bdCls,
          mockAccCls: am.txtCls,
          showSteps: true,
          showBat: true,
          allowWebDownload: true,
          creating: false,
          lookingUp: false,
          diyCode: "",
          recentList: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "diy", ["tab"]);
        if (rp.tab !== undefined) this.switchTab(Number(rp.tab) || 0);
        this.loadRecents();
      },
      switchTab: function (t) {
        var nv = Number(t) === 1 ? 1 : 0;
        this.tab = nv;
        this.tab0Rows = nv === 0 ? [1] : [];
        this.tab1Rows = nv === 1 ? [1] : [];
      },
      handleQrBtnTap: function () {
        bridge.navPush("bind");
      },
      pickMode: function (id) {
        this.mode = id;
      },
      pickBg: function (id) {
        this.bg = id;
      },
      pickAccent: function (id) {
        this.accent = id;
        var am = accentMeta(id);
        this.mockBdCls = am.bdCls;
        this.mockAccCls = am.txtCls;
      },
      loadRecents: function () {
        var self = this;
        cache.getPref("tovi_diy_codes", "", function (val) {
          if (!val) return;
          var codes = String(val).split(",");
          var out = [];
          for (var i = 0; i < codes.length; i++) {
            var c = String(codes[i] || "").replace(/^\s+|\s+$/g, "");
            if (c) {
              out.push({ diyCode: c, name: "提取码 " + c, badge: "点此联网提取(表盘/字体)" });
            }
          }
          self.recentList = out;
        });
      },
      saveRecentItem: function (it) {
        if (!it || !it.diyCode) return;
        var code = String(it.diyCode).toUpperCase();
        var rtype = Number(it.resType || 9);
        var tLabel = rtype === 19 ? "全局字体" : "自定义表盘";
        var entry = {
          diyCode: code,
          name: it.name || ("DIY " + code),
          badge: tLabel + " · 码:" + code,
          item: it
        };
        var next = [entry];
        var codes = [code];
        for (var i = 0; i < this.recentList.length; i++) {
          var prev = this.recentList[i];
          if (prev && prev.diyCode !== code && next.length < 8) {
            next.push(prev);
            codes.push(prev.diyCode);
          }
        }
        this.recentList = next;
        cache.setPref("tovi_diy_codes", codes.join(","));
      },
      generateDial: function () {
        var self = this;
        if (self.creating) return;
        self.creating = true;
        var widgets = [];
        if (self.showSteps) widgets.push("steps");
        if (self.showBat) widgets.push("battery");
        api.createDiyDial({
          name: "Tovi DIY " + self.mode,
          mode: self.mode,
          bg: self.bg,
          bgStyle: self.bg,
          accent: self.accent,
          accentColor: self.accent,
          showStep: !!self.showSteps,
          showBattery: !!self.showBat,
          allowWebDownload: !!self.allowWebDownload,
          appShortcut: "chat",
          widgets: widgets,
          shortcuts: ["chat", "steps"]
        }, function (ok, res, err) {
          self.creating = false;
          if (ok && res && res.item) {
            var codeOut = String(res.code || res.item.diyCode || res.item.resKey || "");
            if (!res.item.diyCode && codeOut) res.item.diyCode = codeOut;
            self.saveRecentItem(res.item);
            bridge.toast("生成成功! 码:" + codeOut);
            bridge.navPush("detail", { id: res.item.id, itemJson: JSON.stringify(res.item) });
          } else {
            bridge.toast("生成失败:" + String((res && res.error) || err || "网络异常"));
          }
        });
      },
      openCodeIme: function () {
        var self = this;
        bridge.openInputMethod({
          inputText: self.diyCode || "",
          confirmText: "提取",
          maxLength: 8
        }, function (ok, txt) {
          if (ok) {
            self.diyCode = String(txt || "").replace(/^\s+|\s+$/g, "").toUpperCase();
            if (self.diyCode) self.lookupAndOpen();
          } else {
            bridge.toast("当前系统不支持输入法");
          }
        });
      },
      lookupAndOpen: function () {
        var self = this;
        var code = String(self.diyCode || "").replace(/^\s+|\s+$/g, "").toUpperCase();
        if (!code || code.length < 4) {
          bridge.toast("请输入完整提取码");
          return;
        }
        if (self.lookingUp) return;
        self.lookingUp = true;
        api.lookupDiyCode(code, function (ok, res, err) {
          self.lookingUp = false;
          if (ok && res && res.item) {
            self.saveRecentItem(res.item);
            bridge.navPush("detail", { id: res.item.id, itemJson: JSON.stringify(res.item) });
          } else {
            bridge.toast(api.humanError(res, err, "未找到提取码「" + code + "」"));
          }
        });
      },
      openRecent: function (r) {
        if (!r) return;
        if (r.item) {
          bridge.navPush("detail", { id: r.item.id, itemJson: JSON.stringify(r.item) });
        } else if (r.diyCode) {
          this.diyCode = r.diyCode;
          this.lookupAndOpen();
        }
      }
    }
  };
};
