// Tovi Play Watch-Side RPK Upload Page (Dual Source: Installed Apps Pack + Local .rpk Scan, Auto-Detect, Editable Author & Multi-Select Album Screenshots)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var miniZip = toviRequire("miniZip");

  var fileMod = null;
  var mediaMod = null;
  try {
    var _fm = $app_require$("@app-module/system.file");
    fileMod = _fm && _fm.default ? _fm.default : _fm;
  } catch (e) {}
  try {
    var _mm = $app_require$("@app-module/system.media");
    mediaMod = _mm && _mm.default ? _mm.default : _mm;
  } catch (e3) {}

  var CATS = [
    { id: "tool", label: "工具实用" },
    { id: "social", label: "社交通讯" },
    { id: "study", label: "学习阅读" },
    { id: "game", label: "休闲游戏" },
    { id: "media", label: "影音娱乐" },
    { id: "system", label: "系统增强" }
  ];

  var SCAN_DIRS = ["D:/quickapp", "D:/quickapp/install", "internal://files", "internal://cache"];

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
            { type: "text", attr: { value: function () { return this.step === "form" ? "完善应用信息" : "手表上传 RPK"; } }, classList: ["hTitle"] },
            { type: "div", attr: {}, classList: ["hSpacer"] }
          ]
        },
        // Busy Overlay with 60-Frame Tovi Play Loader
        {
          type: "div",
          attr: {},
          shown: function () { return this.busy; },
          classList: ["loadBox"],
          children: [
            {
              type: "image-animator",
              attr: { images: function () { return this.busy ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
              classList: ["loadAnim"]
            },
            { type: "text", attr: { value: function () { return this.busyTip || "处理中..."; } }, classList: ["loadTxt"] }
          ]
        },
        // Single always-visible <list> (ACE Lite safe: never toggle shown on <list>)
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "tabs" },
              repeat: { exp: function () { return this.pickTabRows; }, value: "pt" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["tabRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["tabBtn", this.srcTab === "installed" ? "tabOn" : "tabOff"]; },
                      events: { click: function () { this.switchSrc("installed"); } },
                      children: [{ type: "text", attr: { value: "已装应用打包" }, classList: ["tabTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["tabBtn", this.srcTab === "files" ? "tabOn" : "tabOff"]; },
                      events: { click: function () { this.switchSrc("files"); } },
                      children: [{ type: "text", attr: { value: "本地 .rpk" }, classList: ["tabTxt"] }]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "empty" },
              repeat: { exp: function () { return this.pickEmptyRows; }, value: "em" },
              classList: ["sec"],
              children: [{ type: "text", attr: { value: function () { return this.emptyTip; } }, classList: ["subTxt"] }]
            },
            {
              type: "list-item",
              attr: { type: "srow" },
              repeat: { exp: function () { return this.pickSrcRows; }, value: "it" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  events: { click: function () { this.pickSourceItem(this.it); } },
                  children: [
                    {
                      type: "text",
                      attr: { value: function () { return this.it.title; } },
                      shown: function () { return !TS.shouldUseMarquee(this.it.title, 12, this.mqOn); },
                      classList: ["rowTitle"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.it.title; } },
                      shown: function () { return TS.shouldUseMarquee(this.it.title, 12, this.mqOn); },
                      classList: ["rowTitleMq"]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.it.sub; } },
                      shown: function () { return !TS.shouldUseMarquee(this.it.sub, 16, this.mqOn); },
                      classList: ["rowSub"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.it.sub; } },
                      shown: function () { return TS.shouldUseMarquee(this.it.sub, 16, this.mqOn); },
                      classList: ["rowSubMq"]
                    }
                  ]
                }
              ]
            },
            // Auto-detected App Identity Card (Step 2)
            {
              type: "list-item",
              attr: { type: "meta" },
              repeat: { exp: function () { return this.formRows; }, value: "fm" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["idRow"],
                      children: [
                        { type: "image", attr: { src: function () { return this.appIcon; } }, classList: ["appIc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["idCol"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.appName; } },
                              shown: function () { return !TS.shouldUseMarquee(this.appName, 10, this.mqOn); },
                              classList: ["rowTitle"]
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.appName; } },
                              shown: function () { return TS.shouldUseMarquee(this.appName, 10, this.mqOn); },
                              classList: ["rowTitleSmMq"]
                            },
                            { type: "text", attr: { value: function () { return "v" + this.verName + " (" + this.sizeKb + "KB)"; } }, classList: ["rowSub"] }
                          ]
                        }
                      ]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return "包名: " + this.pkgName; } },
                      shown: function () { return !TS.shouldUseMarquee("包名: " + this.pkgName, 16, this.mqOn); },
                      classList: ["metaTxt"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return "包名: " + this.pkgName; } },
                      shown: function () { return TS.shouldUseMarquee("包名: " + this.pkgName, 16, this.mqOn); },
                      classList: ["metaTxtMq"]
                    }
                  ]
                }
              ]
            },
            // Editable Fields (Step 2)
            {
              type: "list-item",
              attr: { type: "fields" },
              repeat: { exp: function () { return this.formRows; }, value: "ff" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.editField("name", "应用名称"); } },
                      children: [
                        { type: "text", attr: { value: "应用名称(点改)" }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.appName; } }, classList: ["fVal"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.editField("author", "作品作者"); } },
                      children: [
                        { type: "text", attr: { value: "作品作者(不改昵称)" }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.authorName || "点此填写"; } }, classList: ["fVal"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.openCatPicker(); } },
                      children: [
                        { type: "text", attr: { value: "应用分类(点选)" }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.catLabel; } }, classList: ["fVal"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.editField("desc", "应用简介"); } },
                      children: [
                        { type: "text", attr: { value: "应用简介(点改)" }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.descText || "点此输入简介"; } }, classList: ["fVal"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.editCreditPrice(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "Credit定价(0~" + this.maxCreditPrice + ")"; } }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.creditPrice > 0 ? (this.creditPrice + " Credit") : "免费 (0 Credit)"; } }, classList: ["fVal"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.allowWebDownload = !this.allowWebDownload; bridge.toast(this.allowWebDownload ? "允许官网公开下载 .rpk" : "已禁止官网公开下载(仅手表安装)"); } },
                      children: [
                        { type: "text", attr: { value: "官网公开下载(点切)" }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.allowWebDownload ? "允许官网下载" : "禁止官网下载(保护)"; } }, classList: ["fVal"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fieldRow"],
                      events: { click: function () { this.allowHistoryDownload = !this.allowHistoryDownload; bridge.toast(this.allowHistoryDownload ? "已公开历史版本下载" : "已关闭历史版本下载"); } },
                      children: [
                        { type: "text", attr: { value: "历史版本下载(点切)" }, classList: ["fLbl"] },
                        { type: "text", attr: { value: function () { return this.allowHistoryDownload ? "公开历史版本下载" : "关闭历史版本下载"; } }, classList: ["fVal"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Multi-select Screenshots from Watch Album + Camera TakePhoto (Step 2)
            {
              type: "list-item",
              attr: { type: "imgs" },
              repeat: { exp: function () { return this.formRows; }, value: "fi" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "应用截图 (" + this.imgUris.length + "/10)"; } }, classList: ["rowTitle"] },
                    { type: "text", attr: { value: "支持相册多选或手表摄像头现拍" }, classList: ["rowSub"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["imgActRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["imgActBtn"],
                          events: { click: function () { this.openAlbumMulti(); } },
                          children: [{ type: "text", attr: { value: "相册多选" }, classList: ["imgActTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["imgActBtn", "imgActCam"],
                          events: { click: function () { this.takePhotoShot(); } },
                          children: [{ type: "text", attr: { value: "拍照补图" }, classList: ["imgActTxt"] }]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // Terms & Submit (Step 2)
            {
              type: "list-item",
              attr: { type: "sub" },
              repeat: { exp: function () { return this.formRows; }, value: "fs" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["termsRow"],
                      events: { click: function () { this.termsOk = !this.termsOk; } },
                      children: [
                        { type: "image", attr: { src: function () { return this.termsOk ? "/common/img/ic/check_on.png" : "/common/img/ic/check_off.png"; } }, classList: ["chkIc"] },
                        { type: "text", attr: { value: "同意《上传分发管理办法》" }, classList: ["termsTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["priBtn"],
                      events: { click: function () { this.submitAll(); } },
                      children: [{ type: "text", attr: { value: "提交审核" }, classList: ["priTxt"] }]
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
      ".page": { width: "240px", height: "240px", flexDirection: "column", backgroundColor: TS.C.bg },
      ".header": { width: "240px", height: "42px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: "8px", paddingRight: "8px", backgroundColor: TS.C.bg },
      ".hBtn": { width: "32px", height: "32px", borderRadius: "16px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".hSpacer": { width: "32px", height: "32px" },
      ".ic18": { width: "16px", height: "16px" },
      ".hTitle": { fontSize: "18px", fontWeight: "bold", color: TS.C.text },
      ".loadBox": { width: "240px", height: "170px", flexDirection: "column", alignItems: "center", justifyContent: "center" },
      ".loadAnim": { width: "44px", height: "44px" },
      ".loadTxt": { width: "216px", fontSize: "14px", color: TS.C.sub, marginTop: "8px", textAlign: "center" },
      ".scroll": { width: "240px", height: "198px" },
      ".sec": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "8px" },
      ".tabRow": { width: "224px", flexDirection: "row", justifyContent: "space-between" },
      ".tabBtn": { width: "108px", height: "32px", borderRadius: "16px", alignItems: "center", justifyContent: "center" },
      ".tabOn": { backgroundColor: TS.C.accent },
      ".tabOff": { backgroundColor: TS.C.surface2 },
      ".tabTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".card": { width: "224px", borderRadius: "16px", backgroundColor: TS.C.surface, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "12px", paddingRight: "12px", flexDirection: "column" },
      ".rowTitle": { fontSize: "16px", fontWeight: "bold", color: TS.C.text },
      ".rowTitleMq": { width: "200px", height: "22px", fontSize: "16px", fontWeight: "bold", color: TS.C.text },
      ".rowTitleSmMq": { width: "148px", height: "22px", fontSize: "16px", fontWeight: "bold", color: TS.C.text },
      ".rowSub": { fontSize: "12px", color: TS.C.sub, marginTop: "3px" },
      ".rowSubMq": { width: "200px", height: "18px", fontSize: "12px", color: TS.C.sub, marginTop: "3px" },
      ".subTxt": { width: "216px", fontSize: "13px", color: TS.C.sub, textAlign: "center", marginTop: "18px" },
      ".idRow": { width: "200px", flexDirection: "row", alignItems: "center" },
      ".appIc": { width: "42px", height: "42px", borderRadius: "10px", marginRight: "10px" },
      ".idCol": { width: "148px", flexDirection: "column" },
      ".metaTxt": { fontSize: "12px", color: TS.C.sub, marginTop: "6px" },
      ".metaTxtMq": { width: "200px", height: "18px", fontSize: "12px", color: TS.C.sub, marginTop: "6px" },
      ".fieldRow": { width: "200px", paddingTop: "6px", paddingBottom: "6px", borderBottomWidth: "1px", borderBottomColor: TS.C.surface2, flexDirection: "column" },
      ".fLbl": { fontSize: "12px", color: TS.C.sub },
      ".fVal": { fontSize: "15px", fontWeight: "bold", color: TS.C.text, marginTop: "2px" },
      ".imgActRow": { width: "200px", flexDirection: "row", justifyContent: "space-between", marginTop: "8px" },
      ".imgActBtn": { width: "96px", height: "32px", borderRadius: "16px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".imgActCam": { backgroundColor: "#1B3B2B" },
      ".imgActTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".termsRow": { width: "200px", flexDirection: "row", alignItems: "center", paddingTop: "4px", paddingBottom: "8px" },
      ".chkIc": { width: "16px", height: "16px", marginRight: "5px" },
      ".termsTxt": { fontSize: "13px", color: TS.C.text },
      ".priBtn": { width: "200px", height: "38px", borderRadius: "19px", backgroundColor: TS.C.accent, alignItems: "center", justifyContent: "center" },
      ".priTxt": { fontSize: "16px", fontWeight: "bold", color: "#FFFFFF" },
      "@MEDIA": [
        {
          condition: "screen and (min-height: 270px)",
          ".page": { height: "280px" },
          ".scroll": { height: "238px" }
        },
        {
          condition: "screen and (min-height: 310px)",
          ".page": { height: "320px" },
          ".scroll": { height: "278px" }
        },
        {
          condition: "screen and (min-height: 350px)",
          ".page": { height: "360px" },
          ".scroll": { height: "318px" }
        },
        {
          condition: "screen and (min-height: 380px)",
          ".page": { height: "390px" },
          ".scroll": { height: "348px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          loadingImgs: [],
          step: "pick",
          srcTab: "installed",
          srcList: [],
          pickTabRows: [1],
          pickEmptyRows: [1],
          pickSrcRows: [],
          formRows: [],
          emptyTip: "正在扫描已装快应用...",
          busy: false,
          busyTip: "",
          stageId: "",
          appIcon: "/common/img/icon.png",
          appName: "",
          pkgName: "",
          verName: "1.0.0",
          sizeKb: 0,
          authorName: "",
          catIdx: 0,
          catLabel: "工具实用",
          descText: "",
          creditPrice: 0,
          maxCreditPrice: 50,
          allowWebDownload: true,
          allowHistoryDownload: true,
          imgUris: [],
          termsOk: true,
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function () {
        var self = this;
        bridge.enableSwipeBack();
        TS.syncMqPrefs(self, cache);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        this.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        this.loadInstalledApps();
        api.getCreditsMe(function (ok, data) {
          if (ok && data && data.ok && data.credits && data.credits.maxPrice) {
            self.maxCreditPrice = Number(data.credits.maxPrice || 50);
          }
        });
      },
      onShow: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def.albumPickResult && def.albumPickResult.mode === "multi") {
          this.imgUris = (def.albumPickResult.uris || []).slice(0, 10);
          def.albumPickResult = null;
          bridge.toast("已选 " + this.imgUris.length + " 张截图");
        }
        if (def && def._pickerResult && def._pickerResult.key === "rpkup_cat") {
          var cid = String(def._pickerResult.value || "");
          def._pickerResult = null;
          for (var i = 0; i < CATS.length; i++) {
            if (CATS[i].id === cid) {
              this.catIdx = i;
              this.catLabel = CATS[i].label;
              break;
            }
          }
        }
      },
      syncRows: function () {
        var inPick = !this.busy && this.step === "pick";
        var inForm = !this.busy && this.step === "form";
        this.pickTabRows = inPick ? [1] : [];
        this.pickEmptyRows = (inPick && (!this.srcList || this.srcList.length === 0)) ? [1] : [];
        this.pickSrcRows = inPick ? (this.srcList || []) : [];
        this.formRows = inForm ? [1] : [];
      },
      handleBack: function () {
        if (this.step === "form") {
          this.step = "pick";
          this.syncRows();
          return;
        }
        bridge.navBack();
      },
      switchSrc: function (tab) {
        this.srcTab = tab;
        if (tab === "installed") this.loadInstalledApps();
        else this.scanLocalRpks();
      },
      loadInstalledApps: function () {
        var self = this;
        self.srcList = [];
        self.emptyTip = "正在读取已装快应用...";
        self.syncRows();
        function finishList(out, errMsg) {
          self.srcList = out || [];
          if (!self.srcList.length) self.emptyTip = errMsg || "未检测到已装快应用，可切换「本地 .rpk」";
          self.syncRows();
        }
        function scanInstallDirFallback() {
          if (!fileMod || !fileMod.list) {
            finishList([], "读取安装列表失败，请切换「本地 .rpk」");
            return;
          }
          try {
            fileMod.list({
              uri: "D:/quickapp/install",
              success: function (res) {
                var arr = (res && res.fileList) ? res.fileList : [];
                var dirs = [];
                var i, f, u, nm;
                for (i = 0; i < arr.length; i++) {
                  f = arr[i] || {};
                  u = String(f.uri || "").replace(/\/+$/, "");
                  if (!u) continue;
                  nm = u.split("/").pop() || "";
                  if (!nm || nm.indexOf(".") < 0) continue;
                  if (/\.(rpk|zip|json|txt|png|jpg|bin)$/i.test(nm)) continue;
                  dirs.push({ uri: u, pkg: nm });
                }
                if (!dirs.length) {
                  finishList([], "未扫描到已装应用目录，请切换「本地 .rpk」");
                  return;
                }
                var out = [];
                var idx = 0;
                function nextDir() {
                  if (idx >= dirs.length) {
                    finishList(out, "未检测到已装快应用");
                    return;
                  }
                  var d = dirs[idx++];
                  function pushApp(m) {
                    var pn = String((m && m.package) || d.pkg);
                    var vn = String((m && m.versionName) || "");
                    out.push({
                      kind: "installed",
                      title: String((m && m.name) || pn),
                      sub: pn + (vn ? (" · v" + vn) : ""),
                      pkg: pn,
                      uri: d.uri
                    });
                    nextDir();
                  }
                  if (!fileMod.readText) { pushApp(null); return; }
                  try {
                    fileMod.readText({
                      uri: d.uri + "/manifest.json",
                      success: function (mr) {
                        var mj = null;
                        try { mj = JSON.parse((mr && mr.text) || "{}"); } catch (e1) {}
                        pushApp(mj);
                      },
                      fail: function () { pushApp(null); }
                    });
                  } catch (e2) { pushApp(null); }
                }
                nextDir();
              },
              fail: function () {
                var pkgNative = null;
                try { pkgNative = $app_require$("@app-module/system.package"); pkgNative = pkgNative && pkgNative.default ? pkgNative.default : pkgNative; } catch (ep0) {}
                if (pkgNative && pkgNative.getAllInstalled) {
                  try {
                    pkgNative.getAllInstalled({
                      success: function (pres) {
                        var rawL = (pres && (pres.allInstall || pres.list)) || [];
                        var outN = [];
                        for (var k = 0; k < rawL.length; k++) {
                          var it = rawL[k];
                          if (!it || !it.packageName) continue;
                          var pn = String(it.packageName);
                          var vn = String(it.versionName || it.version || "");
                          outN.push({
                            kind: "installed",
                            title: String(it.appName || it.name || pn),
                            sub: pn + (vn ? (" · v" + vn) : ""),
                            pkg: pn,
                            uri: "D:/quickapp/install/" + pn
                          });
                        }
                        finishList(outN, outN.length ? "" : "未检测到已装快应用，请切换「本地 .rpk」");
                      },
                      fail: function () { finishList([], "本机型未开放快应用目录读取权限，请切换「本地 .rpk」"); }
                    });
                    return;
                  } catch (ep1) {}
                }
                finishList([], "本机型未开放快应用目录读取权限，请切换「本地 .rpk」");
              }
            });
          } catch (e0) {
            finishList([], "读取安装目录异常，请切换「本地 .rpk」");
          }
        }
        function fromPkgDoc(obj) {
          var arr = (obj && obj.packageList && obj.packageList.length) ? obj.packageList : [];
          var out = [];
          var i, x, vn;
          for (i = 0; i < arr.length; i++) {
            x = arr[i] || {};
            if (!x.packageName) continue;
            vn = String(x.versionName || x.version || "");
            out.push({
              kind: "installed",
              title: String(x.appName || x.packageName),
              sub: String(x.packageName) + (vn ? (" · v" + vn) : ""),
              pkg: String(x.packageName),
              uri: "D:/quickapp/install/" + String(x.packageName)
            });
          }
          if (out.length > 0) finishList(out, "");
          else scanInstallDirFallback();
        }
        if (!fileMod || (!fileMod.readText && !fileMod.list)) {
          finishList([], "当前设备不支持读取安装列表");
          return;
        }
        if (cache && cache.readJsonFile) {
          cache.readJsonFile("D:/quickapp/system/package.json", function (ok, obj) {
            if (ok && obj && obj.packageList && obj.packageList.length) fromPkgDoc(obj);
            else scanInstallDirFallback();
          });
          return;
        }
        try {
          fileMod.readText({
            uri: "D:/quickapp/system/package.json",
            success: function (res) {
              var obj = null;
              try { obj = JSON.parse((res && res.text) || "{}"); } catch (e) {}
              if (obj && obj.packageList && obj.packageList.length) fromPkgDoc(obj);
              else scanInstallDirFallback();
            },
            fail: function () { scanInstallDirFallback(); }
          });
        } catch (e) {
          scanInstallDirFallback();
        }
      },
      scanLocalRpks: function () {
        var self = this;
        self.srcList = [];
        self.emptyTip = "正在扫描本地 .rpk 文件...";
        self.syncRows();
        if (!fileMod || !fileMod.list) {
          self.emptyTip = "当前设备不支持目录扫描";
          self.syncRows();
          return;
        }
        var found = [];
        var idx = 0;
        function nextDir() {
          if (idx >= SCAN_DIRS.length) {
            self.srcList = found;
            if (!found.length) self.emptyTip = "未发现本地 .rpk，可切回「已装应用打包」";
            self.syncRows();
            return;
          }
          var d = SCAN_DIRS[idx++];
          try {
            fileMod.list({
              uri: d,
              success: function (res) {
                var arr = (res && res.fileList) ? res.fileList : [];
                var i, f, u;
                for (i = 0; i < arr.length; i++) {
                  f = arr[i] || {};
                  u = String(f.uri || "");
                  if (f.type !== "dir" && u.toLowerCase().slice(-4) === ".rpk") {
                    var nm = u.split("/").pop() || u;
                    found.push({ kind: "file", title: nm, sub: Math.max(1, Math.round(Number(f.length || 0) / 1024)) + "KB · " + d, uri: u });
                  }
                }
                nextDir();
              },
              fail: function () { nextDir(); }
            });
          } catch (e) { nextDir(); }
        }
        nextDir();
      },
      pickSourceItem: function (it) {
        var self = this;
        if (!it || self.busy) return;
        self.busy = true;
        self.busyTip = "创建上传会话...";
        self.syncRows();
        api.rpkStageInit(function (ok, res) {
          if (!ok || !res || !res.ok || !res.stageId) {
            self.busy = false;
            self.syncRows();
            bridge.toast((res && res.error) || "会话创建失败，请先绑定手表");
            return;
          }
          var sid = res.stageId;
          self.stageId = sid;
          self.authorName = String(res.defaultAuthor || "");

          function onUploaded(uerr) {
            if (uerr) {
              self.busy = false;
              self.syncRows();
              bridge.toast("上传失败: " + uerr);
              return;
            }
            self.busyTip = "服务端解析 RPK...";
            api.rpkStageInspect(sid, function (iok, ires) {
              self.busy = false;
              if (!iok || !ires || !ires.ok || !ires.inspect) {
                self.syncRows();
                bridge.toast((ires && ires.error) || "RPK 解析失败");
                return;
              }
              var ins = ires.inspect;
              self.appName = ins.name || it.title;
              self.pkgName = ins.packageName || "";
              self.verName = ins.versionName || "1.0.0";
              self.sizeKb = Number(ins.sizeKb || 0);
              self.appIcon = ins.iconUrl || "/common/img/icon.png";
              if (ires.defaultAuthor && !self.authorName) self.authorName = ires.defaultAuthor;
              if (ins.alreadyPublished) bridge.toast("提示: 该包名已上架");
              self.step = "form";
              self.syncRows();
            });
          }

          if (it.kind === "installed") {
            var tmpPackUri = "internal://cache/_tovi_pack.rpk";
            self.busyTip = "极速二进制打包...";
            function cleanupTmp() {
              if (fileMod && fileMod.delete) {
                try { fileMod.delete({ uri: tmpPackUri }); } catch (e0) {}
              }
            }
            function fallbackChunkedPack() {
              self.busyTip = "高速分片打包(96KB)...";
              miniZip.streamFolderAsRpkChunks(
                it.uri,
                function (cur, tot) { self.busyTip = tot > 0 ? ("打包上传 " + cur + "/" + tot + "...") : "扫描应用目录..."; },
                function (b64, isFirst, doneCb) {
                  api.rpkStageChunk({ stageId: sid, kind: "rpk", data: b64, reset: isFirst }, function (cok, cres) {
                    doneCb(cok && cres && cres.ok ? null : ((cres && cres.error) || "分片失败"));
                  });
                },
                onUploaded
              );
            }
            miniZip.packFolderToLocalRpk(
              it.uri,
              tmpPackUri,
              function (cur, tot) { self.busyTip = tot > 0 ? ("极速打包 " + cur + "/" + tot + "...") : "扫描应用目录..."; },
              function (perr, packedUri, packedBytes) {
                if (perr || !packedUri || !packedBytes) {
                  fallbackChunkedPack();
                  return;
                }
                self.busyTip = "C++直传 (" + Math.max(1, Math.round(packedBytes / 1024)) + "KB)...";
                api.uploadFileNative(
                  "/api/v1/rpk/watch-stage/file",
                  packedUri,
                  (it.pkg || "app") + ".rpk",
                  { stageId: sid, kind: "rpk" },
                  function (nupOk) {
                    if (nupOk) {
                      cleanupTmp();
                      onUploaded(null);
                      return;
                    }
                    self.busyTip = "分片兼容上传 (" + Math.max(1, Math.round(packedBytes / 1024)) + "KB)...";
                    miniZip.streamFileChunks(
                      packedUri,
                      98304,
                      function (b64, isFirst, sentBytes, doneCb) {
                        self.busyTip = "已上传 " + Math.round(sentBytes / 1024) + "KB...";
                        api.rpkStageChunk({ stageId: sid, kind: "rpk", data: b64, reset: isFirst }, function (cok, cres) {
                          doneCb(cok && cres && cres.ok ? null : ((cres && cres.error) || "分片失败"));
                        });
                      },
                      function (serr) {
                        cleanupTmp();
                        onUploaded(serr);
                      }
                    );
                  }
                );
              }
            );
          } else {
            self.busyTip = "C++原生流式上传 .rpk...";
            api.uploadFileNative(
              "/api/v1/rpk/watch-stage/file",
              it.uri,
              it.title || "app.rpk",
              { stageId: sid, kind: "rpk" },
              function (nupOk) {
                if (nupOk) {
                  onUploaded(null);
                  return;
                }
                self.busyTip = "高速分片上传 .rpk...";
                miniZip.streamFileChunks(
                  it.uri,
                  98304,
                  function (b64, isFirst, sentBytes, doneCb) {
                    self.busyTip = "已上传 " + Math.round(sentBytes / 1024) + "KB...";
                    api.rpkStageChunk({ stageId: sid, kind: "rpk", data: b64, reset: isFirst }, function (cok, cres) {
                      doneCb(cok && cres && cres.ok ? null : ((cres && cres.error) || "分片失败"));
                    });
                  },
                  onUploaded
                );
              }
            );
          }
        });
      },
      editField: function (field, title) {
        var self = this;
        var initTxt = field === "name" ? self.appName : (field === "author" ? self.authorName : self.descText);
        var maxL = field === "desc" ? 200 : (field === "name" ? 32 : 24);
        bridge.openInputMethod({
          inputText: initTxt || "",
          confirmText: "确定",
          maxLength: maxL
        }, function (ok, txt, err) {
          if (!ok) {
            if (err === "no_ime_api") bridge.toast("当前系统不支持输入法");
            return;
          }
          var v = String(txt || "").replace(/^\s+|\s+$/g, "");
          if (!v) return;
          if (field === "name") self.appName = v.slice(0, 32);
          else if (field === "author") self.authorName = v.slice(0, 24);
          else if (field === "desc") self.descText = v.slice(0, 200);
        });
      },
      editCreditPrice: function () {
        var self = this;
        bridge.openInputMethod({
          inputText: String(self.creditPrice || 0),
          confirmText: "确定",
          maxLength: 4
        }, function (ok, txt, err) {
          if (!ok) {
            if (err === "no_ime_api") bridge.toast("当前系统不支持输入法");
            return;
          }
          var raw = String(txt || "").replace(/^\s+|\s+$/g, "");
          if (raw === "") { self.creditPrice = 0; return; }
          var n = parseInt(raw, 10);
          if (isNaN(n) || n < 0 || n > self.maxCreditPrice) {
            bridge.toast("定价须为 0~" + self.maxCreditPrice + " 整数");
            return;
          }
          self.creditPrice = n;
          bridge.toast(n === 0 ? "已设为免费上架" : ("定价已设为 " + n + " Credit"));
        });
      },
      openCatPicker: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (!def) return;
        var opts = [];
        for (var i = 0; i < CATS.length; i++) {
          opts.push({ id: CATS[i].id, label: CATS[i].label });
        }
        def._pickerCtx = {
          key: "rpkup_cat",
          title: "选择应用分类",
          current: CATS[this.catIdx].id,
          options: opts
        };
        bridge.navPush("picker");
      },
      openAlbumMulti: function () {
        bridge.navPush("album", { mode: "multi", maxCount: "10" });
      },
      takePhotoShot: function () {
        var self = this;
        if (self.imgUris.length >= 10) {
          bridge.toast("最多上传 10 张应用截图");
          return;
        }
        if (!mediaMod || !mediaMod.takePhoto) {
          bridge.toast("本机型不支持拍照接口，请用相册多选");
          return;
        }
        var t0 = Date.now();
        try {
          mediaMod.takePhoto({
            cancelText: "取消",
            okText: "完成",
            success: function (res) {
              var u = res && res.uri ? String(res.uri) : "";
              if (!u) return;
              var next = self.imgUris.slice(0);
              if (next.length < 10) next.push(u);
              self.imgUris = next;
              bridge.toast("已添加拍照图 (" + self.imgUris.length + "/10)");
            },
            fail: function (err, code) {
              if (Date.now() - t0 < 500) {
                bridge.toast("系统拒绝拍照(" + String(code || err || "无权限") + ")，请在权限开启拍照");
              } else {
                bridge.toast("已取消拍照");
              }
            }
          });
        } catch (e) {
          bridge.toast("调起相机失败，请改用相册");
        }
      },
      submitAll: function () {
        var self = this;
        if (!self.stageId) return;
        if (!self.termsOk) {
          bridge.toast("请先同意分发管理办法");
          return;
        }
        if (self.busy) return;
        self.busy = true;
        self.syncRows();
        var idx = 0;

        function submitOnce(retryLeft) {
          self.busyTip = "正在提交安全审核...";
          api.rpkStageSubmit({
            stageId: self.stageId,
            name: self.appName,
            author: self.authorName,
            rpkCategory: CATS[self.catIdx].id,
            desc: self.descText,
            creditPrice: Number(self.creditPrice || 0),
            allowWebDownload: !!self.allowWebDownload,
            allowHistoryDownload: !!self.allowHistoryDownload,
            termsAccepted: true
          }, function (ok, res, err) {
            if (!ok && !res && retryLeft > 0) {
              self.busyTip = "网络波动，自动重试提交...";
              setTimeout(function () { submitOnce(retryLeft - 1); }, 800);
              return;
            }
            self.busy = false;
            self.syncRows();
            if (!ok || !res || !res.ok) {
              bridge.toast(api.humanError(res, err, "提交失败"));
              return;
            }
            bridge.toast(res.message || "提交成功，审核结果将发往消息中心");
            bridge.navBack();
          });
        }

        function uploadNextImg() {
          if (idx >= self.imgUris.length) {
            submitOnce(1);
            return;
          }
          var slot = idx;
          var uri = self.imgUris[idx++];
          self.busyTip = "上传截图 " + idx + "/" + self.imgUris.length + "...";
          api.uploadFileNative(
            "/api/v1/rpk/watch-stage/file",
            uri,
            "prev_" + slot + ".jpg",
            { stageId: self.stageId, kind: "preview", slot: String(slot) },
            function (nupOk) {
              if (nupOk) {
                uploadNextImg();
                return;
              }
              miniZip.streamFileChunks(
                uri,
                24576,
                function (b64, isFirst, sent, doneCb) {
                  api.rpkStageChunk({ stageId: self.stageId, kind: "preview", slot: slot, data: b64, reset: isFirst }, function (cok, cres) {
                    doneCb(cok && cres && cres.ok ? null : "截图上传失败");
                  });
                },
                function (chunkErr) {
                  if (chunkErr) {
                    self.busy = false;
                    self.syncRows();
                    bridge.toast(String(chunkErr || "截图上传失败，请重试"));
                    return;
                  }
                  uploadNextImg();
                }
              );
            }
          );
        }

        uploadNextImg();
      }
    }
  };
};
