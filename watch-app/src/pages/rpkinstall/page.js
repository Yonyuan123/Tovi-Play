// Tovi Play Watch 4-Mode RPK Installer Page (with Mandatory System Installer Risk Warning)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var rpkInst = toviRequire("rpkInstaller");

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
              events: { click: function () { this.goBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: function () { return this.pageTitle; } }, classList: ["hTitle"] },
            { type: "div", attr: {}, classList: ["hSpacer"] }
          ]
        },
        // Risk Warning Gate for Method 1 / Method 2 (Scrollable list so buttons never clip on 240x240)
        {
          type: "list",
          attr: {},
          shown: function () { return this.showRiskWarn; },
          classList: ["logList"],
          children: [
            {
              type: "list-item",
              attr: { type: "risk" },
              classList: ["headItem"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["riskBox"],
                  children: [
                    { type: "text", attr: { value: "系统安装器风控警告" }, classList: ["riskTitle"] },
                    { type: "text", attr: { value: "手表系统会通过日志无条件上报系统安装器的调用及安装记录，可能触发设备风控限制。安全起见强烈建议改用目录直写（方式3/4）。" }, classList: ["riskBody"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["safeBtn"],
                      events: { click: function () { this.switchToDirectWrite(); } },
                      children: [{ type: "text", attr: { value: "改用目录直写(安全推荐)" }, classList: ["safeBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["dangerBtn"],
                      events: { click: function () { this.confirmRiskInstall(); } },
                      children: [{ type: "text", attr: { value: "知晓风险，继续安装" }, classList: ["dangerBtnTxt"] }]
                    }
                  ]
                }
              ]
            }
          ]
        },
        // Live Install Log & Status
        {
          type: "list",
          attr: {},
          shown: function () { return !this.showRiskWarn; },
          classList: ["logList"],
          children: [
            {
              type: "list-item",
              attr: { type: "head" },
              classList: ["headItem"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["statusCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.appName; } }, classList: ["appTitle"] },
                    { type: "text", attr: { value: function () { return this.methodLabel; } }, classList: ["methodSub"] },
                    { type: "text", attr: { value: function () { return this.statusText; } }, classList: function () { return ["stTxt", this.failed ? "stErr" : (this.done ? "stOk" : "stRun")]; } }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "log" },
              classList: ["logItem"],
              repeat: { exp: function () { return this.logs; }, value: "lg" },
              children: [
                { type: "text", attr: { value: function () { return this.lg.t; } }, classList: function () { return ["logTxt", this.lg.lvl === 1 ? "stErr" : (this.lg.lvl === 2 ? "stOk" : "logNorm")]; } }
              ]
            },
            {
              type: "list-item",
              attr: { type: "acts" },
              repeat: { exp: function () { return this.actRows; }, value: "ac" },
              classList: ["actItem"],
              children: [
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.failed; },
                  classList: ["retryCol"],
                  children: [
                    { type: "text", attr: { value: "一键切换其他方式重试：" }, classList: ["retryHint"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.retryWith("3"); } },
                      children: [{ type: "text", attr: { value: "换 方式3·本地解压直写" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["secBtn"],
                      events: { click: function () { this.retryWith("4"); } },
                      children: [{ type: "text", attr: { value: "换 方式4·云端分片直写" }, classList: ["secBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["warnBtn"],
                      events: { click: function () { this.retryWith("2"); } },
                      children: [{ type: "text", attr: { value: "[风险] 方式2·缓存系统安装器" }, classList: ["warnBtnTxt"] }]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.done && !!this.pkgName; },
                  classList: ["openBtn"],
                  events: { click: function () { this.openInstalledApp(); } },
                  children: [{ type: "text", attr: { value: "立即打开应用" }, classList: ["openBtnTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["doneBtn"],
                  events: { click: function () { this.goBack(); } },
                  children: [{ type: "text", attr: { value: function () { return this.done ? "完成并返回" : "返回详情"; } }, classList: ["doneBtnTxt"] }]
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
        width: "32px",
        height: "32px",
        borderRadius: "10px",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".ic18": { width: "18px", height: "18px" },
      ".hSpacer": { width: "32px", height: "32px" },
      ".hTitle": {
        width: "152px",
        fontSize: "17px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onSurface
      },
      ".riskBox": {
        flexDirection: "column",
        alignItems: "center",
        width: "224px",
        padding: "10px",
        borderRadius: "16px",
        backgroundColor: "#2C1214",
        borderWidth: "1px",
        borderColor: "#FF6B6B"
      },
      ".riskTitle": { fontSize: "16px", fontWeight: "bold", color: "#FF8A80", marginBottom: "6px" },
      ".riskBody": { fontSize: "14px", color: "#FFE5E5", lines: 5, marginBottom: "8px" },
      ".safeBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "204px",
        height: "34px",
        borderRadius: "12px",
        backgroundColor: TS.COLORS.tealContainer,
        marginBottom: "6px"
      },
      ".safeBtnTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.teal },
      ".dangerBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "204px",
        height: "32px",
        borderRadius: "12px",
        backgroundColor: "#4A1B1E"
      },
      ".dangerBtnTxt": { fontSize: "14px", color: "#FFB4AB" },
      ".logList": { width: "240px", height: "198px" },
      ".headItem": { width: "240px", justifyContent: "center", alignItems: "center" },
      ".statusCard": {
        flexDirection: "column",
        width: "224px",
        padding: "10px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.card,
        marginBottom: "6px"
      },
      ".appTitle": { fontSize: "17px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".methodSub": { fontSize: "13px", color: TS.COLORS.onSurfaceVariant, marginTop: "2px" },
      ".stTxt": { fontSize: "14px", fontWeight: "bold", marginTop: "4px", lines: 2 },
      ".stRun": { color: TS.COLORS.secondary },
      ".stOk": { color: TS.COLORS.teal },
      ".stErr": { color: "#FF8A80" },
      ".logItem": { width: "240px", paddingLeft: "10px", paddingRight: "10px", marginBottom: "3px" },
      ".logTxt": { fontSize: "13px", lines: 3 },
      ".logNorm": { color: TS.COLORS.onSurfaceBody },
      ".actItem": { width: "240px", flexDirection: "column", alignItems: "center", marginTop: "8px", marginBottom: "16px" },
      ".retryCol": { flexDirection: "column", alignItems: "center", width: "224px", marginBottom: "8px" },
      ".retryHint": { fontSize: "14px", color: TS.COLORS.onSurfaceVariant, marginBottom: "6px" },
      ".secBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "220px",
        height: "34px",
        borderRadius: "12px",
        backgroundColor: TS.COLORS.surfaceHigh,
        marginBottom: "6px"
      },
      ".secBtnTxt": { fontSize: "14px", color: TS.COLORS.onSurface },
      ".warnBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "220px",
        height: "34px",
        borderRadius: "12px",
        backgroundColor: "#3A191D",
        marginBottom: "6px"
      },
      ".warnBtnTxt": { fontSize: "14px", color: "#FFB4AB" },
      ".openBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "220px",
        height: "38px",
        borderRadius: "14px",
        backgroundColor: "#10B981",
        marginBottom: "8px"
      },
      ".openBtnTxt": { fontSize: "15px", fontWeight: "bold", color: "#000000" },
      ".doneBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "220px",
        height: "38px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.primary
      },
      ".doneBtnTxt": { fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      "@MEDIA": [
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".logList": { height: "228px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".logList": { height: "172px" } },
        { condition: "screen and (width: 320) and (height: 380)", ".page": { height: "285px" }, ".logList": { height: "243px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".logList": { height: "278px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".logList": { height: "318px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          pageTitle: "安装快应用",
          appObj: null,
          appName: "快应用",
          pkgName: "",
          methodId: "3",
          methodLabel: "",
          showRiskWarn: false,
          running: false,
          done: false,
          failed: false,
          actRows: [],
          statusText: "准备安装...",
          logs: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var p = bridge.readRouteParams(this, params, "rpkinstall", ["method", "appJson", "appId"]);
        var self = this;
        var mid = String(p.method || "3");
        self.methodId = mid;
        var mdef = rpkInst.getMethodDef(mid);
        self.methodLabel = mdef.name;

        function startWithObj(obj) {
          self.appObj = obj;
          self.appName = String(obj.name || obj.packageName || "快应用");
          self.pkgName = String(obj.packageName || obj.pkg || "");
          if (mid === "1" || mid === "2") {
            self.showRiskWarn = true;
          } else {
            self.beginInstall();
          }
        }

        if (p.appJson) {
          try {
            startWithObj(JSON.parse(String(p.appJson)));
            return;
          } catch (e) {}
        }
        if (p.appId) {
          self.pushLog("正在获取应用安装包信息...");
          api.getRpkDetail(String(p.appId), function (ok, res) {
            if (ok && res && res.item) startWithObj(res.item);
            else {
              self.failed = true;
              self.actRows = [1];
              self.statusText = "获取应用信息失败";
              self.pushLog("请返回重试", 1);
            }
          });
          return;
        }
        self.failed = true;
        self.actRows = [1];
        self.statusText = "缺少安装目标";
      },
      openInstalledApp: function () {
        if (!this.pkgName) {
          bridge.toast("缺少应用包名，请返回桌面打开");
          return;
        }
        bridge.launchApp(this.pkgName);
      },
      goBack: function () {
        if (this.running) {
          bridge.toast("正在安装，请稍候");
          return;
        }
        bridge.navBack();
      },
      pushLog: function (msg, lvl) {
        var next = this.logs.concat([{ t: String(msg || ""), lvl: lvl || 0 }]);
        if (next.length > 50) next.splice(0, next.length - 50);
        this.logs = next;
      },
      switchToDirectWrite: function () {
        var sz = Number(this.appObj && this.appObj.sizeBytes || 0);
        this.methodId = sz > 1024 * 1024 ? "4" : "3";
        this.methodLabel = rpkInst.getMethodDef(this.methodId).name;
        this.showRiskWarn = false;
        this.beginInstall();
      },
      confirmRiskInstall: function () {
        this.showRiskWarn = false;
        this.beginInstall();
      },
      retryWith: function (newMid) {
        this.methodId = String(newMid);
        this.methodLabel = rpkInst.getMethodDef(this.methodId).name;
        this.logs = [];
        this.failed = false;
        this.done = false;
        this.actRows = [];
        if (this.methodId === "1" || this.methodId === "2") {
          this.showRiskWarn = true;
        } else {
          this.beginInstall();
        }
      },
      beginInstall: function () {
        var self = this;
        if (self.running || !self.appObj) return;
        self.running = true;
        self.done = false;
        self.failed = false;
        self.actRows = [];
        self.statusText = "正在安装，请勿熄屏或退出...";
        bridge.setKeepAlive(true);

        rpkInst.getInstallPrefs(function (prefs) {
          function onLog(msg, lvl) {
            self.pushLog(msg, lvl);
          }
          function onFinish(ok, msg, needReboot) {
            self.running = false;
            bridge.setKeepAlive(false);
            if (ok) {
              self.done = true;
              self.actRows = [1];
              self.statusText = msg || (needReboot ? "写入完成，请长按电源键重启手表生效" : "安装完成，已直接出现在桌面");
              if (self.appObj && self.appObj.id) {
                api.recordDownload(self.appObj.id, function () {});
              }
              bridge.toast(needReboot ? "写入完成，请先重启手表或点打开尝试" : "安装完成，可点击「立即打开应用」");
              if (!needReboot && self.pkgName) {
                cache.getPref("tovi_auto_open_after_install", "0", function (ao) {
                  if (String(ao) === "1") {
                    setTimeout(function () { bridge.launchApp(self.pkgName); }, 450);
                  }
                });
              }
            } else {
              self.failed = true;
              self.actRows = [1];
              self.statusText = "安装失败：" + String(msg || "未知错误");
              self.pushLog(self.statusText, 1);
            }
          }
          if (self.methodId === "1") rpkInst.installMethod1(self.appObj, onLog, onFinish);
          else if (self.methodId === "2") rpkInst.installMethod2(self.appObj, onLog, onFinish);
          else if (self.methodId === "4") rpkInst.installMethod4(self.appObj, prefs, onLog, onFinish);
          else rpkInst.installMethod3(self.appObj, prefs, onLog, onFinish);
        });
      },
      onDestroy: function () {
        bridge.setKeepAlive(false);
      }
    }
  };
};
