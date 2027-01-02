module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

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
            { type: "text", attr: { value: "空间清理" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.reload(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          classList: ["sumCard"],
          children: [
            { type: "text", attr: { value: function () { return this.spaceTitle; } }, classList: ["sumTitle"] },
            { type: "text", attr: { value: function () { return this.spaceSub; } }, classList: ["sumSub"] },
            {
              type: "div",
              attr: {},
              classList: ["cacheBtn"],
              events: { click: function () { this.clearAppCache(); } },
              children: [
                { type: "text", attr: { value: "清理商店列表缓存" }, classList: ["cacheBtnTxt"] }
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
              attr: { type: "u" },
              repeat: { exp: function () { return this.unused; }, value: "u" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["infoCol"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.u.name; } },
                          shown: function () { return !TS.shouldUseMarquee(this.u.name, 9, this.mqOn); },
                          classList: ["nameTxt"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.u.name; } },
                          shown: function () { return TS.shouldUseMarquee(this.u.name, 9, this.mqOn); },
                          classList: ["nameTxtMq"]
                        },
                        { type: "text", attr: { value: function () { return this.u.subText || (this.u.typeLabel + " · 可清理"); } }, classList: ["subTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.u.isEmpty; },
                      classList: ["delBtn"],
                      events: { click: function () { this.removeUnused(this.u); } },
                      children: [
                        { type: "text", attr: { value: "清理" }, classList: ["delBtnTxt"] }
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
      ".hTitle": {
        width: "132px",
        height: "24px",
        fontSize: "18px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onSurface
      },
      ".sumCard": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "88px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "10px",
        paddingRight: "10px",
        marginBottom: "6px"
      },
      ".sumTitle": {
        width: "208px",
        height: "22px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textAlign: "center"
      },
      ".sumSub": {
        width: "208px",
        height: "18px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "center",
        marginTop: "2px",
        marginBottom: "6px"
      },
      ".cacheBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "196px",
        height: "32px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.primaryContainer,
        "opacity:active": "0.7"
      },
      ".cacheBtnTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.primary,
        textAlign: "center"
      },
      ".scroll": {
        flexDirection: "column",
        width: "240px",
        height: "104px"
      },
      ".rowWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "74px",
        marginBottom: "6px"
      },
      ".card": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "68px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "12px",
        paddingRight: "10px"
      },
      ".infoCol": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "142px",
        height: "54px"
      },
      ".nameTxt": {
        width: "140px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".nameTxtMq": {
        width: "140px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".subTxt": {
        width: "140px",
        height: "18px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "2px"
      },
      ".delBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "56px",
        height: "32px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.errorContainer,
        "opacity:active": "0.7"
      },
      ".delBtnTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.errorText,
        textAlign: "center"
      },
      ".emptyWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "104px"
      },
      ".emptyCard": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "86px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card
      },
      ".emptyTxt": {
        fontSize: "15px",
        color: TS.COLORS.onSurfaceBody
      },
      "@MEDIA": [
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".scroll": { height: "134px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".scroll": { height: "78px" }
        },
        {
          condition: "screen and (width: 320) and (height: 380)",
          ".page": { height: "285px" },
          ".scroll": { height: "149px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".scroll": { height: "184px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".scroll": { height: "224px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          spaceTitle: "可用空间 读取中...",
          spaceSub: "建议保留至少 2MB 剩余存储",
          unused: [{ isEmpty: true, name: "正在扫描闲置资源...", subText: "系统预置资源受保护不在此列", resourceId: "" }],
          loading: false,
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        TS.syncMqPrefs(this, cache);
        this.reload();
      },
      reload: function () {
        var self = this;
        self.loading = true;
        bridge.getSpaceInfo(function (sok, sp) {
          if (sok && sp && sp.totalKb > 0) {
            self.spaceTitle = "可用 " + Math.floor(sp.freeKb / 1024) + "MB / 总 " + Math.floor(sp.totalKb / 1024) + "MB";
          } else {
            self.spaceTitle = "本地主题存储状态";
          }
        });
        bridge.getMergedState(function (ok, state) {
          self.loading = false;
          var flat = (state && state.flat) || [];
          var out = [];
          for (var i = 0; i < flat.length; i++) {
            var it = flat[i];
            if (it && it.deletable && Number(it.isUse) !== 1) {
              var tl = TS.TYPE_LABELS[String(it.type)] || "资源";
              out.push({
                isEmpty: false,
                type: Number(it.type),
                resourceId: String(it.resourceId),
                name: String(it.name || it.resourceId),
                typeLabel: tl,
                subText: tl + " · 未启用(可释放)"
              });
            }
          }
          self.spaceSub = "可释放闲置下载: " + out.length + " 项";
          if (out.length === 0) {
            out.push({
              isEmpty: true,
              type: 0,
              resourceId: "",
              name: "暂无可清理的闲置下载",
              typeLabel: "",
              subText: "系统预置与当前使用项已保护"
            });
          }
          self.unused = out;
        });
      },
      clearAppCache: function () {
        var self = this;
        cache.clearCatalogCache(function () {
          bridge.toast("列表缓存已清理");
          self.reload();
        });
      },
      removeUnused: function (u) {
        var self = this;
        if (!u || u.isEmpty) return;
        bridge.deleteTheme(u.type, u.resourceId, function (ok, msg) {
          bridge.toast(msg);
          self.reload();
        });
      }
    }
  };
};
