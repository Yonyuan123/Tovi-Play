// Tovi Play Watch Zero-OOM Archive Preview & Safe Extractor (v5.7.1)
// Reads ONLY last <=64KB Central Directory (0 OOM on 10MB+ ZIP/RPK!) + Strict XTC ACE Lite UI Hygiene
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var FE = toviRequire("fileEngine");
  var bridge = toviRequire("xtcBridge");
  var cache = toviRequire("cache");
  var perf = toviRequire("perfGuard");

  var PAGE_SZ = 8;

  function progStepCls(pct) {
    var n = Math.max(0, Math.min(10, Math.round(Number(pct || 0) / 10)));
    return "pf" + n;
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
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic16"] }]
            },
            {
              type: "text",
              attr: { value: function () { return this.shortTitle; } },
              shown: function () { return !TS.shouldUseMarquee(this.fileName || this.shortTitle, 10, this.mqOn); },
              classList: ["hTitle"]
            },
            {
              type: "marquee",
              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.fileName || this.shortTitle; } },
              shown: function () { return TS.shouldUseMarquee(this.fileName || this.shortTitle, 10, this.mqOn); },
              classList: ["hTitleMq"]
            },
            {
              type: "div",
              attr: {},
              classList: ["extBtn"],
              events: { click: function () { this.openExtractPicker(); } },
              children: [{ type: "text", attr: { value: "解压" }, classList: ["extTxt"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["infoBar"],
          children: [
            { type: "text", attr: { value: function () { return this.summaryTxt; } }, classList: function () { return [this.isRpk ? "infoTxtShort" : "infoTxtFull"]; } },
            {
              type: "div",
              attr: {},
              shown: function () { return this.isRpk; },
              classList: ["instBtn"],
              events: { click: function () { this.installAsRpk(); } },
              children: [{ type: "text", attr: { value: "安装RPK" }, classList: ["instTxt"] }]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["tocList"],
          children: [
            {
              type: "list-item",
              attr: { type: "zst" },
              repeat: { exp: function () { return this.statusRows; }, value: "st" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["stCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.st.title; } }, classList: ["stTitle"] },
                    { type: "text", attr: { value: function () { return this.st.sub; } }, classList: ["stSub"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "ztoc" },
              repeat: { exp: function () { return this.pageRows; }, value: "z" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["rowCard"],
                  children: [
                    { type: "image", attr: { src: function () { return this.z.isDir ? "/common/img/ic/folder.png" : "/common/img/ic/file_bin.png"; } }, classList: ["rowIc"] },
                    {
                      type: "text",
                      attr: { value: function () { return this.z.shortName; } },
                      shown: function () { return !TS.shouldUseMarquee(this.z.name || this.z.shortName, 12, this.mqOn); },
                      classList: ["rowName"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.z.name || this.z.shortName; } },
                      shown: function () { return TS.shouldUseMarquee(this.z.name || this.z.shortName, 12, this.mqOn); },
                      classList: ["rowNameMq"]
                    },
                    { type: "text", attr: { value: function () { return this.z.sizeTxt; } }, classList: ["rowSz"] }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["pagerRow"],
          children: [
            {
              type: "div",
              attr: {},
              classList: function () { return ["pgBtn", this.page > 1 ? "pgOn" : "pgOff"]; },
              events: { click: function () { this.stepPage(-1); } },
              children: [{ type: "text", attr: { value: "上一页" }, classList: function () { return ["pgTxt", this.page > 1 ? "pgTxtOn" : "pgTxtOff"]; } }]
            },
            { type: "text", attr: { value: function () { return this.page + " / " + this.totalPages; } }, classList: ["pgNum"] },
            {
              type: "div",
              attr: {},
              classList: function () { return ["pgBtn", this.page < this.totalPages ? "pgOn" : "pgOff"]; },
              events: { click: function () { this.stepPage(1); } },
              children: [{ type: "text", attr: { value: "下一页" }, classList: function () { return ["pgTxt", this.page < this.totalPages ? "pgTxtOn" : "pgTxtOff"]; } }]
            }
          ]
        },
        // Extract Progress Overlay
        {
          type: "div",
          attr: {},
          shown: function () { return this.extracting; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["progBox"],
              children: [
                { type: "text", attr: { value: "防崩溃安全解压中" }, classList: ["progTitle"] },
                { type: "text", attr: { value: function () { return this.extStatus; } }, classList: ["progSub"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["progTrack"],
                  children: [
                    { type: "div", attr: {}, classList: function () { return ["progFill", this.extFillCls]; } }
                  ]
                },
                { type: "text", attr: { value: function () { return this.extPct + "%"; } }, classList: ["progPct"] }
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
      ".ic16": { width: "16px", height: "16px" },
      ".hTitle": { width: "136px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".hTitleMq": { width: "136px", height: "19px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".extBtn": { width: "44px", height: "28px", borderRadius: "14px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      ".extTxt": { width: "40px", fontSize: "11px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center" },
      ".infoBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "28px", paddingLeft: "8px", paddingRight: "8px", backgroundColor: "#11131A" },
      ".infoTxtShort": { width: "160px", fontSize: "10px", color: TS.COLORS.secondary, lines: 1, textOverflow: "ellipsis" },
      ".infoTxtFull": { width: "224px", fontSize: "10px", color: TS.COLORS.secondary, lines: 1, textOverflow: "ellipsis" },
      ".instBtn": { width: "58px", height: "22px", borderRadius: "11px", backgroundColor: TS.COLORS.tealContainer, justifyContent: "center", alignItems: "center" },
      ".instTxt": { width: "52px", fontSize: "10px", fontWeight: "bold", color: TS.COLORS.teal, textAlign: "center" },
      ".tocList": { width: "240px", height: "136px", flexDirection: "column" },
      ".rowWrap": { width: "240px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "2px", paddingBottom: "2px", flexDirection: "column" },
      ".stCard": { width: "228px", borderRadius: "12px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".stTitle": { width: "204px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".stSub": { width: "204px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "4px" },
      ".rowCard": { flexDirection: "row", alignItems: "center", width: "228px", height: "34px", borderRadius: "10px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingLeft: "8px", paddingRight: "8px" },
      ".rowIc": { width: "15px", height: "15px", marginRight: "6px" },
      ".rowName": { width: "144px", fontSize: "11px", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".rowNameMq": { width: "144px", height: "17px", fontSize: "11px", color: TS.COLORS.onSurface },
      ".rowSz": { width: "44px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, textAlign: "right", lines: 1 },
      ".pagerRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "36px", paddingLeft: "10px", paddingRight: "10px", backgroundColor: "#101218" },
      ".pgBtn": { width: "68px", height: "26px", borderRadius: "13px", justifyContent: "center", alignItems: "center" },
      ".pgOn": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pgOff": { backgroundColor: "#14161D" },
      ".pgTxt": { width: "60px", fontSize: "11px", fontWeight: "bold", textAlign: "center" },
      ".pgTxtOn": { color: TS.COLORS.onSurface },
      ".pgTxtOff": { color: "#525560" },
      ".pgNum": { width: "74px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center" },
      ".mask": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.88)", justifyContent: "center", alignItems: "center" },
      ".progBox": { width: "210px", borderRadius: "18px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "14px", paddingRight: "14px", flexDirection: "column", alignItems: "center" },
      ".progTitle": { width: "180px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".progSub": { width: "180px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "6px", lines: 2 },
      ".progTrack": { width: "180px", height: "8px", borderRadius: "4px", backgroundColor: TS.COLORS.surfaceHigh, marginTop: "10px", flexDirection: "row" },
      ".progFill": { height: "8px", borderRadius: "4px", backgroundColor: TS.COLORS.primary },
      ".pf0": { width: "8px" }, ".pf1": { width: "18px" }, ".pf2": { width: "36px" }, ".pf3": { width: "54px" }, ".pf4": { width: "72px" }, ".pf5": { width: "90px" },
      ".pf6": { width: "108px" }, ".pf7": { width: "126px" }, ".pf8": { width: "144px" }, ".pf9": { width: "162px" }, ".pf10": { width: "180px" },
      ".progPct": { width: "180px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, textAlign: "center", marginTop: "6px" },
      "@MEDIA": [
        { condition: "screen and (min-height: 270px)", ".page": { height: "280px" }, ".tocList": { height: "176px" }, ".mask": { height: "280px" } },
        { condition: "screen and (min-height: 310px)", ".page": { height: "320px" }, ".tocList": { height: "216px" }, ".mask": { height: "320px" } },
        { condition: "screen and (min-height: 350px)", ".page": { height: "360px" }, ".tocList": { height: "256px" }, ".mask": { height: "360px" } },
        { condition: "screen and (min-height: 380px)", ".page": { height: "390px" }, ".tocList": { height: "286px" }, ".mask": { height: "390px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          uri: "",
          fileName: "",
          shortTitle: "压缩包",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25",
          isRpk: false,
          curDir: "D:/",
          otherDir: "D:/",
          unlocked: false,
          summaryTxt: "读取压缩包目录(零内存)...",
          statusRows: [{ title: "正在解析压缩包目录...", sub: "仅读取尾部 <=64KB，防崩溃", }],
          allEntries: [],
          pageRows: [],
          page: 1,
          totalPages: 1,
          extracting: false,
          extPct: 0,
          extFillCls: "pf0",
          extStatus: ""
        };
      },
      onInit: function (params) {
        var self = this;
        bridge.enableSwipeBack();
        TS.syncMqPrefs(self, cache);
        var def = self.$app && self.$app.$def && self.$app.$def.data;
        var pend = (def && def._fmPendingZip) ? def._fmPendingZip : null;
        if (def && def._fmPendingZip) def._fmPendingZip = null;
        var rp = pend || bridge.readRouteParams(self, params, "filezip", ["uri", "name", "isRpk", "curDir", "otherDir", "unlocked"]);
        self.uri = FE.normPath(rp.uri || "");
        self.fileName = String(rp.name || FE.baseName(self.uri));
        self.shortTitle = self.fileName.length > 10 ? (self.fileName.slice(0, 9) + "..") : self.fileName;
        self.isRpk = String(rp.isRpk || "0") === "1" || FE.extOf(self.fileName) === "rpk";
        self.curDir = FE.normPath(rp.curDir || FE.parentPath(self.uri));
        self.otherDir = FE.normPath(rp.otherDir || self.curDir);
        self.unlocked = String(rp.unlocked || "0") === "1";
        FE.readZipDirectoryTail(self.uri, function (ok, res) {
          if (!ok) {
            self.summaryTxt = (res && res.error) || "非标准 ZIP 格式";
            self.statusRows = [{ title: "压缩包解析失败", sub: self.summaryTxt + "（仍可点右上角尝试原生解压）" }];
            return;
          }
          self.summaryTxt = FE.fmtSize(res.totalSize) + " · 共 " + res.totalEntries + " 项" + (res.truncatedToc ? "(前120项)" : "");
          self.allEntries = res.entries || [];
          self.statusRows = self.allEntries.length === 0 ? [{ title: "压缩包目录为空或超长", sub: "可点右上角「解压」直接释放" }] : [];
          self.totalPages = Math.max(1, Math.ceil(Math.max(1, self.allEntries.length) / PAGE_SZ));
          self.renderPage();
        });
      },
      onShow: function () {
        var self = this;
        var def = self.$app && self.$app.$def && self.$app.$def.data;
        if (def && def._pickerResult && def._pickerResult.key === "fz_target") {
          var v = String(def._pickerResult.value || "");
          def._pickerResult = null;
          if (v === "_custom") {
            var stem = self.fileName.replace(/\.[^.]+$/, "") || "unzip";
            bridge.openInputMethod({ inputText: FE.joinPath(self.curDir, stem), confirmText: "解压至此", maxLength: 120 }, function (ok, val) {
              if (ok && val) self.runExtract(String(val));
            });
          } else if (v) {
            self.runExtract(v);
          }
        }
      },
      onDestroy: function () {
        this.allEntries = [];
        this.pageRows = [];
        perf.trimMemory(cache);
      },
      renderPage: function () {
        var s = (this.page - 1) * PAGE_SZ;
        var slice = this.allEntries.slice(s, s + PAGE_SZ);
        var out = [];
        for (var i = 0; i < slice.length; i++) {
          var e = slice[i];
          var nm = String(e.name || "");
          out.push({
            name: nm,
            shortName: nm.length > 18 ? (".." + nm.slice(-16)) : nm,
            isDir: !!e.isDir,
            sizeTxt: e.sizeTxt || ""
          });
        }
        this.pageRows = out;
      },
      stepPage: function (d) {
        var np = this.page + d;
        if (np < 1 || np > this.totalPages) return;
        this.page = np;
        this.renderPage();
      },
      openExtractPicker: function () {
        var stem = this.fileName.replace(/\.[^.]+$/, "") || "unzip";
        var pCur = FE.joinPath(this.curDir, stem);
        var pOther = FE.joinPath(this.otherDir, stem);
        var pDown = "D:/quickapp/download/" + stem;
        var pPriv = "internal://files/unzip/" + stem;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerCtx = {
            key: "fz_target",
            title: "选择解压目标路径",
            sub: "支持预设路径或自定义目录",
            current: pCur,
            options: [
              { id: pCur, label: "当前目录同名文件夹", desc: pCur, tag: "推荐" },
              { id: pOther, label: "解压到另一栏目录", desc: pOther },
              { id: pDown, label: "预设：下载暂存目录", desc: pDown },
              { id: pPriv, label: "预设：商店安全沙盒目录", desc: pPriv },
              { id: "_custom", label: "手动输入自定义路径...", desc: "调用输入法自由指定目标路径" }
            ]
          };
        }
        bridge.navPush("picker", { key: "fz_target" });
      },
      runExtract: function (dstDir) {
        var self = this;
        if (self.extracting) return;
        self.extracting = true;
        self.extPct = 5;
        self.extFillCls = progStepCls(5);
        self.extStatus = "目标：" + dstDir;
        FE.extractArchiveSafe(self.uri, dstDir, self.unlocked, function (pct, st) {
          self.extPct = pct;
          self.extFillCls = progStepCls(pct);
          self.extStatus = st;
        }, function (ok, msg) {
          self.extracting = false;
          bridge.toast(msg);
          if (ok) {
            var def = self.$app && self.$app.$def && self.$app.$def.data;
            if (def) def._fmDirty = true;
          }
        });
      },
      installAsRpk: function () {
        bridge.navPush("rpkinstall", { appId: "", method: "3", appJson: JSON.stringify({ id: "local_rpk", name: this.fileName, rpkUrl: this.uri, rpkFallbackUrl: this.uri }) });
      }
    }
  };
};
