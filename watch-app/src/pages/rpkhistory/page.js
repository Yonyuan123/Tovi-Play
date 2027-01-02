// Tovi Play Watch RPK Historical Versions Page (v5.4.4 — Unified Google MD3 Dark OLED UI, Pure ES5, ACE Lite Safe)
// Level 2 List -> Level 3 Single Historical Version Detail (ONLY intro, changelog, version check, metadata, permissions & install — NO comments, NO device tests)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var rpkInst = toviRequire("rpkInstaller");

  function fmtSize(bytes) {
    var n = Number(bytes || 0);
    if (!n) return "-";
    if (n >= 1048576) return (n / 1048576).toFixed(1) + "MB";
    return Math.max(1, Math.round(n / 1024)) + "KB";
  }

  function clipText(s, n) {
    var t = String(s || "").replace(/\s+/g, " ");
    return t.length > n ? (t.slice(0, n - 1) + "..") : t;
  }

  function showBlockedAlert() {
    var msg = "作者已关闭该作品的历史版本下载，无法进入历史版本详情以获取下载。";
    try {
      var pm = $app_require$("@app-module/system.prompt");
      pm = pm && pm.default ? pm.default : pm;
      if (pm && typeof pm.showDialog === "function") {
        pm.showDialog({
          title: "不可查看历史详情",
          message: msg,
          buttons: [{ text: "我知道了", color: "#FF6B4A" }]
        });
        return;
      }
    } catch (e) {}
    bridge.toast("作者未公开历史版本下载");
  }

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        // Unified Tovi Play MD3 Top Header (matches detail / rpkdetail / credits / cfeedback)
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
              attr: { value: function () { return this.viewMode === "detail" ? ("v" + (this.selVerName || "历史版")) : ("历史版本 (" + this.histRows.length + ")"); } },
              classList: ["hTitle"]
            },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.reloadFromServer(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        // Single always-visible <list> (ACE Lite RecyclerView safe)
        {
          type: "list",
          attr: {},
          classList: ["listBox"],
          children: [
            // Level 2 Hero Summary Card
            {
              type: "list-item",
              attr: { type: "l2head" },
              repeat: { exp: function () { return this.listHeadRows; }, value: "lh" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["heroCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["heroTop"],
                      children: [
                        { type: "image", attr: { src: function () { return this.iconUrl; } }, classList: ["heroIc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["heroMeta"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.lh.title; } },
                              shown: function () { return !TS.shouldUseMarquee(this.lh.fullTitle || this.lh.title, 9, this.mqOn); },
                              classList: ["heroTitle"]
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.lh.fullTitle || this.lh.title; } },
                              shown: function () { return TS.shouldUseMarquee(this.lh.fullTitle || this.lh.title, 9, this.mqOn); },
                              classList: ["heroTitleMq"]
                            },
                            { type: "text", attr: { value: function () { return this.lh.verLine; } }, classList: ["heroVer"] }
                          ]
                        }
                      ]
                    },
                    { type: "text", attr: { value: function () { return this.lh.sub; } }, classList: ["heroSub"] }
                  ]
                }
              ]
            },
            // Level 2 Historical Version Cards
            {
              type: "list-item",
              attr: { type: "l2row" },
              repeat: { exp: function () { return this.listItemRows; }, value: "hv" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["verCard"],
                  events: { click: function () { this.onPickVersion(this.hv); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["verTopRow"],
                      children: [
                        { type: "text", attr: { value: function () { return "v" + this.hv.versionName; } }, classList: ["verTitle"] },
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["verPill", this.hv.lockedTag ? "verPillWarn" : "verPillOpen"]; },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.hv.tagText; } },
                              classList: function () { return ["verPillTxt", this.hv.lockedTag ? "verPillTxtWarn" : "verPillTxtOpen"]; }
                            }
                          ]
                        }
                      ]
                    },
                    { type: "text", attr: { value: function () { return this.hv.metaLine; } }, classList: ["verMeta"] },
                    { type: "text", attr: { value: function () { return this.hv.logShort; } }, classList: ["verLog"] }
                  ]
                }
              ]
            },
            // Loading / Empty State Card
            {
              type: "list-item",
              attr: { type: "empty" },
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
            },
            // Level 3 Detail: Hero + Version Check + Install CTA
            {
              type: "list-item",
              attr: { type: "l3hero" },
              repeat: { exp: function () { return this.detailRows; }, value: "dt" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["heroCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["detHeroRow"],
                      children: [
                        { type: "image", attr: { src: function () { return this.iconUrl; } }, classList: ["detIc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["detHeroCol"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return clipText(this.appName, 11); } },
                              shown: function () { return !TS.shouldUseMarquee(this.appName, 10, this.mqOn); },
                              classList: ["detTitle"]
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.appName; } },
                              shown: function () { return TS.shouldUseMarquee(this.appName, 10, this.mqOn); },
                              classList: ["detTitleMq"]
                            },
                            { type: "text", attr: { value: function () { return "历史版 v" + this.selVerName + " · code " + this.selVerCode; } }, classList: ["detVerLine"] },
                            { type: "text", attr: { value: function () { return this.selMetaLine; } }, classList: ["detMeta"] }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["chkBox"],
                      children: [
                        { type: "text", attr: { value: "本机版本检测" }, classList: ["chkTitle"] },
                        { type: "text", attr: { value: function () { return this.verCheckLine; } }, classList: ["chkTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["instBtn", this.creditLocked ? "instBtnDim" : "instBtnHot"]; },
                      events: { click: function () { this.handleInstallHistory(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.creditLocked ? ("主作品需 " + this.creditPrice + " Credit 解锁") : ("安装历史版本 v" + this.selVerName); } },
                          classList: ["instBtnTxt"]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // Level 3 Detail: Changelog + Intro + Package/Permissions (strictly NO comments, NO device tests)
            {
              type: "list-item",
              attr: { type: "l3info" },
              repeat: { exp: function () { return this.detailRows; }, value: "di" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["infoCard"],
                  children: [
                    { type: "text", attr: { value: "此版本更新日志" }, classList: ["secLblFirst"] },
                    { type: "text", attr: { value: function () { return this.selChangelog; } }, classList: ["bodyTxt"] },
                    { type: "text", attr: { value: "作品介绍" }, classList: ["secLbl"] },
                    { type: "text", attr: { value: function () { return this.selDescText; } }, classList: ["bodyTxt"] },
                    { type: "text", attr: { value: "包体与权限" }, classList: ["secLbl"] },
                    { type: "text", attr: { value: function () { return this.selPkgPermLine; } }, classList: ["bodyTxt"] }
                  ]
                }
              ]
            },
            // Level 3 Detail: Back to List Pill
            {
              type: "list-item",
              attr: { type: "l3back" },
              repeat: { exp: function () { return this.detailRows; }, value: "db" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["backListBtn"],
                  events: { click: function () { this.handleBack(); } },
                  children: [{ type: "text", attr: { value: "返回历史版本列表" }, classList: ["backListTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "240px", height: "42px", paddingLeft: "8px", paddingRight: "8px", backgroundColor: TS.COLORS.surface },
      ".hBtn": { width: "34px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh, alignItems: "center", justifyContent: "center", "opacity:active": "0.7" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "148px", height: "24px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".listBox": { width: "240px", height: "198px", flexDirection: "column" },
      ".sec": { width: "240px", flexDirection: "column", paddingLeft: "8px", paddingRight: "8px", paddingBottom: "8px" },
      ".heroCard": { width: "224px", flexDirection: "column", padding: "12px", borderRadius: "18px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.primaryContainer },
      ".heroTop": { width: "198px", flexDirection: "row", alignItems: "center" },
      ".heroIc": { width: "38px", height: "38px", borderRadius: "10px", marginRight: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".heroMeta": { width: "150px", flexDirection: "column" },
      ".heroTitle": { width: "150px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".heroTitleMq": { width: "150px", height: "20px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".heroVer": { width: "150px", fontSize: "11px", color: TS.COLORS.primary, marginTop: "2px", lines: 1, textOverflow: "ellipsis" },
      ".heroSub": { width: "198px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "7px" },
      ".verCard": { width: "224px", flexDirection: "column", padding: "11px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, "opacity:active": "0.75" },
      ".verTopRow": { width: "200px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".verTitle": { width: "116px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".verPill": { height: "20px", paddingLeft: "7px", paddingRight: "7px", borderRadius: "10px", justifyContent: "center", alignItems: "center" },
      ".verPillOpen": { backgroundColor: TS.COLORS.tealContainer },
      ".verPillWarn": { backgroundColor: TS.COLORS.secondaryContainer },
      ".verPillTxt": { fontSize: "10px", fontWeight: "bold" },
      ".verPillTxtOpen": { color: TS.COLORS.teal },
      ".verPillTxtWarn": { color: TS.COLORS.secondary },
      ".verMeta": { width: "200px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "4px" },
      ".verLog": { width: "200px", fontSize: "11px", color: TS.COLORS.onSurfaceBody, marginTop: "4px" },
      ".emptyCard": { width: "224px", padding: "16px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, alignItems: "center", justifyContent: "center" },
      ".emptyTxt": { width: "190px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, textAlign: "center" },
      ".detHeroRow": { width: "198px", flexDirection: "row", alignItems: "center" },
      ".detIc": { width: "44px", height: "44px", borderRadius: "12px", marginRight: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".detHeroCol": { width: "144px", flexDirection: "column" },
      ".detTitle": { width: "144px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".detTitleMq": { width: "144px", height: "21px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".detVerLine": { width: "144px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.primary, marginTop: "2px", lines: 1, textOverflow: "ellipsis" },
      ".detMeta": { width: "144px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, marginTop: "2px" },
      ".chkBox": { width: "198px", flexDirection: "column", marginTop: "10px", padding: "9px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1px", borderColor: TS.COLORS.tealContainer },
      ".chkTitle": { width: "178px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.teal },
      ".chkTxt": { width: "178px", fontSize: "11px", color: TS.COLORS.onSurfaceBody, marginTop: "3px" },
      ".instBtn": { width: "198px", marginTop: "10px", height: "38px", borderRadius: "19px", alignItems: "center", justifyContent: "center", "opacity:active": "0.8" },
      ".instBtnHot": { backgroundColor: TS.COLORS.primary },
      ".instBtnDim": { backgroundColor: TS.COLORS.surfaceDim },
      ".instBtnTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".infoCard": { width: "224px", flexDirection: "column", padding: "12px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline },
      ".secLblFirst": { width: "198px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".secLbl": { width: "198px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface, marginTop: "10px" },
      ".bodyTxt": { width: "198px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "4px" },
      ".backListBtn": { width: "224px", height: "36px", borderRadius: "18px", backgroundColor: TS.COLORS.surfaceHigh, alignItems: "center", justifyContent: "center", marginBottom: "8px", "opacity:active": "0.75" },
      ".backListTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface }
    },
    vm: {
      data: function () {
        return {
          appId: "",
          viewMode: "list",
          appObj: null,
          appName: "历史版本",
          iconUrl: "/common/img/icon.png",
          pkgName: "",
          latestVerName: "1.0.0",
          latestVerCode: 1,
          allowHistoryDownload: true,
          isOwner: false,
          creditPrice: 0,
          creditLocked: false,
          installedVerName: "",
          installedVerCode: 0,
          histRows: [],
          listHeadRows: [],
          listItemRows: [],
          emptyRows: [{ text: "正在读取历史版本..." }],
          detailRows: [],
          selVer: null,
          selVerName: "",
          selVerCode: 0,
          selMetaLine: "",
          selDescText: "",
          selChangelog: "",
          selPkgPermLine: "",
          verCheckLine: "正在检测本机版本...",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        TS.syncMqPrefs(this, cache);
        var p = bridge.readRouteParams(this, params, "rpkhistory", ["appId"]);
        if (p && p.appId) this.appId = String(p.appId);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        var ctx = def && def._rpkHistCtx;
        if (ctx && ctx.appObj && (!this.appId || String(ctx.appObj.id) === String(this.appId))) {
          this.applyApp(ctx.appObj);
        } else if (this.appId) {
          this.reloadFromServer();
        } else {
          this.emptyRows = [{ text: "缺少应用标识，请返回重试" }];
        }
      },
      reloadFromServer: function () {
        var self = this;
        var aid = self.appId || (self.appObj && self.appObj.id) || "";
        if (!aid) {
          bridge.toast("缺少应用标识");
          return;
        }
        self.listHeadRows = [];
        self.listItemRows = [];
        self.detailRows = [];
        self.viewMode = "list";
        self.selVer = null;
        self.emptyRows = [{ text: "正在读取历史版本..." }];
        api.getRpkDetail(aid, function (ok, res) {
          if (ok && res && res.item) {
            self.applyApp(res.item);
          } else {
            self.emptyRows = [{ text: "未能加载历史版本，请点击右上角重试" }];
          }
        });
      },
      applyApp: function (a) {
        var self = this;
        self.appObj = a;
        self.appId = String(a.id || self.appId || "");
        self.appName = String(a.name || "快应用");
        self.iconUrl = a.iconWatchUrl || a.iconUrl || "/common/img/icon.png";
        self.pkgName = String(a.packageName || "");
        self.latestVerName = String(a.versionName || "1.0.0");
        self.latestVerCode = Number(a.versionCode || 1);
        self.allowHistoryDownload = (a.allowHistoryDownload !== false);
        self.isOwner = !!a.isOwner;
        self.creditPrice = Math.max(0, Number(a.creditPrice || 0));
        self.creditLocked = !!(self.creditPrice > 0 && !a.unlocked && !a.isOwner);
        var raw = Array.isArray(a.versions) ? a.versions : [];
        var canEnter = !!(self.allowHistoryDownload || a.canDownloadHistory || self.isOwner);
        var rows = [];
        for (var i = 0; i < raw.length; i++) {
          var v = raw[i];
          if (!v) continue;
          rows.push({
            idx: i,
            raw: v,
            versionName: String(v.versionName || "1.0.0"),
            versionCode: Number(v.versionCode || 0),
            tagText: canEnter ? ("查看详情 >") : "未公开下载",
            lockedTag: !canEnter,
            metaLine: "code " + Number(v.versionCode || 0) + " · " + fmtSize(v.sizeBytes) + " · " + String(v.updatedAtText || "历史存档"),
            logShort: clipText(v.changelog || "历史迭代版本", 28)
          });
        }
        self.histRows = rows;
        self.syncViewRows();
        if (self.pkgName && rpkInst && rpkInst.findInstalledQuickApp) {
          rpkInst.findInstalledQuickApp(self.pkgName, function (info) {
            if (info) {
              self.installedVerName = String(info.versionName || info.version || "");
              self.installedVerCode = Number(info.versionCode || 0);
              if (self.viewMode === "detail" && self.selVer) {
                self.updateVerCheckLine(self.selVer);
              }
            }
          });
        }
      },
      syncViewRows: function () {
        if (this.viewMode === "detail" && this.selVer) {
          this.listHeadRows = [];
          this.listItemRows = [];
          this.emptyRows = [];
          this.detailRows = [1];
          return;
        }
        this.detailRows = [];
        var canEnter = !!(this.allowHistoryDownload || (this.appObj && this.appObj.canDownloadHistory) || this.isOwner);
        this.listHeadRows = [{
          fullTitle: String(this.appName || "历史版本"),
          title: clipText(this.appName, 11),
          verLine: "当前最新 v" + this.latestVerName + " · 共 " + this.histRows.length + " 个历史版",
          sub: canEnter ? "点选任意历史版本查看独立详情、版本检测与安装" : "作者已关闭历史版本下载（仅展示版本清单）"
        }];
        this.listItemRows = this.histRows;
        this.emptyRows = this.histRows.length ? [] : [{ text: "该应用暂无历史版本存档" }];
      },
      onPickVersion: function (hv) {
        if (!hv || !hv.raw) return;
        var canEnter = !!(this.allowHistoryDownload || (this.appObj && this.appObj.canDownloadHistory) || this.isOwner);
        if (!canEnter) {
          showBlockedAlert();
          return;
        }
        var v = hv.raw;
        this.selVer = v;
        this.selVerName = String(v.versionName || "1.0.0");
        this.selVerCode = Number(v.versionCode || 0);
        this.selMetaLine = fmtSize(v.sizeBytes) + " · " + Number(v.fileCount || 0) + "文件 · " + String(v.updatedAtText || "历史存档");
        this.selDescText = String(v.desc || (this.appObj && this.appObj.desc) || "手表快应用历史版本");
        this.selChangelog = String(v.changelog || "无更新说明");
        var perms = (v.permissions && v.permissions.length) ? v.permissions.join("、") : "无特殊权限声明";
        this.selPkgPermLine = "包名: " + (this.pkgName || "-") + "\n最低平台: " + Number(v.minPlatformVersion || 1050) + "\n权限: " + perms;
        this.updateVerCheckLine(v);
        this.viewMode = "detail";
        this.syncViewRows();
      },
      updateVerCheckLine: function (v) {
        var vc = Number(v.versionCode || 0);
        var parts = [];
        if (this.installedVerCode > 0 || this.installedVerName) {
          var instLbl = "本机已装 v" + (this.installedVerName || "?") + (this.installedVerCode > 0 ? ("(code " + this.installedVerCode + ")") : "");
          if (this.installedVerCode > 0 && vc > 0) {
            if (vc < this.installedVerCode) parts.push(instLbl + "，此历史版较旧（降级覆盖请先卸载或使用直写安装）");
            else if (vc === this.installedVerCode) parts.push(instLbl + "，与本机当前版本一致");
            else parts.push(instLbl + "，此版本高于本机已装版本");
          } else {
            parts.push(instLbl);
          }
        } else {
          parts.push("本机未安装该应用，可直接安装此历史版本");
        }
        if (this.latestVerCode > vc && vc > 0) {
          parts.push("较线上最新 v" + this.latestVerName + " 低 " + (this.latestVerCode - vc) + " 级");
        }
        this.verCheckLine = parts.join("；");
      },
      handleInstallHistory: function () {
        if (!this.selVer || !this.appObj) return;
        if (this.creditLocked) {
          bridge.toast("该作品为付费作品，请先返回主详情页解锁");
          return;
        }
        var url = String(this.selVer.rpkUrl || this.selVer.rpkFallbackUrl || "");
        if (!url) {
          bridge.toast("该历史版本暂无可用下载链接");
          return;
        }
        var rec = Number(this.selVer.sizeBytes || 0) > 1048576 ? "4" : "3";
        bridge.navPush("rpkinstall", {
          appId: this.appId,
          method: rec,
          appJson: JSON.stringify({
            id: this.appObj.id,
            name: this.appObj.name + " v" + this.selVerName,
            packageName: this.appObj.packageName,
            versionName: this.selVerName,
            versionCode: this.selVerCode,
            sizeBytes: this.selVer.sizeBytes || 0,
            rpkUrl: url,
            rpkFallbackUrl: this.selVer.rpkFallbackUrl || ""
          })
        });
      },
      handleBack: function () {
        if (this.viewMode === "detail") {
          this.viewMode = "list";
          this.selVer = null;
          this.syncViewRows();
          return;
        }
        bridge.navBack();
      }
    }
  };
};
