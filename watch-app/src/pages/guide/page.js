module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");

  var OFFLINE_MODELS = [
    {
      name: "ND02 / ND02-SN (全功能旗舰)",
      summary: "表盘/GIF/图标/字体/头像框/壁纸/套装全支持 · 换图标较安全"
    },
    {
      name: "ND06A (全功能兼容)",
      summary: "表盘/字体/头像框/套装全支持 · 应用第三方图标前需二次确认"
    },
    {
      name: "ND06D (双槽位限额)",
      summary: "内置主题为14类(storeThemeList) · 同类资源最多保留2个"
    },
    {
      name: "I31 / I31-Z (部分限制)",
      summary: "支持表盘/图标/头像框/相册直装 · 不支持字体(19)与组合套装"
    },
    {
      name: "I23 / I23-D (老款相册直装)",
      summary: "无downloadThemeRes接口 · 仅支持内置主题与相册直装"
    }
  ];

  var OFFLINE_TIPS = [
    {
      title: "1. 第三方图标安全须知 (10类)",
      body: "非ND02机型更换异常图标包可能引发黑屏。本站已全量补齐蒙版与跨机型贴图，仍需二次确认。"
    },
    {
      title: "2. GIF动态表盘合规规格",
      body: "<=240px、<=40帧、单GIF<=600KB、整包<=1.5MB，严格使用DialConf标准BG/OTHER节点。"
    },
    {
      title: "3. 下载报错 code=202 / 空间-8",
      body: "code=202表示固件拒绝该类型(如I31字体)；-8表示闪存空间不足，请先清理旧资源。"
    },
    {
      title: "4. 相册直装壁纸引导",
      body: "原生通道受限时点「相册直装」，通过HTTPS直存手表相册后再在表盘/壁纸中选取。"
    },
    {
      title: "5. 连续装两套主题后点开闪退?",
      body: "单套含字体约3.5MB，装两套极易耗尽闪存导致重启。已启用1.5MB+2.2倍空间强拦截。"
    }
  ];

  function buildCards(caps, models, tips) {
    var cards = [];
    if (caps) {
      var modelName = String(caps.model || "XTC");
      var fw = String(caps.firmware || "-");
      var iconSt = caps.icon ? (caps.iconRiskWarning ? "兼容模式(防黑屏)" : "原生安全支持") : "不支持";
      var themeSt = caps.themeCombo ? "整套+单件全支持" : (caps.themeBuiltIn ? "仅内置主题" : "不支持整套");
      cards.push({
        title: "本机体检: " + modelName + " (" + String(caps.tier || "通用") + ")",
        line1: "固件: " + fw + " · 表盘:" + (caps.dial ? "支持" : "相册直装") + " · 字体:" + (caps.font ? "支持" : "不支持"),
        line2: "图标:" + iconSt + " · 头像框:" + (caps.headframe ? "支持" : "无") + " · " + themeSt + " · 配额" + (caps.maxQuota || 5),
        tone: "toneTeal"
      });
      cards.push({
        title: "RPK 与更新方式建议",
        line1: "小包(<1MB)推荐「方式3·本地直写」，大包推荐「方式4·云端分片」免官方接口防闪退。",
        line2: "系统输入法:" + (caps.hasInput !== false ? "支持" : "受限") + " · 商店更新可在设置自由选方式 1~4",
        tone: "toneTeal"
      });
    } else {
      cards.push({
        title: "本机兼容性一键检测中...",
        line1: "正在实时读取手表型号、固件版本与 system.xtc 能力矩阵",
        line2: "点右上刷新按钮可随时重检，下方为全机型对照表",
        tone: "toneTeal"
      });
    }
    var ms = models || OFFLINE_MODELS;
    for (var i = 0; i < ms.length; i++) {
      if (!ms[i]) continue;
      cards.push({
        title: ms[i].name,
        line1: ms[i].summary,
        line2: "机型适配说明",
        tone: "toneGold"
      });
    }
    var ts = tips || OFFLINE_TIPS;
    for (var j = 0; j < ts.length; j++) {
      if (!ts[j]) continue;
      cards.push({
        title: ts[j].title,
        line1: ts[j].body,
        line2: "安全与排障提示",
        tone: "toneHot"
      });
    }
    return cards;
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
            { type: "text", attr: { value: "兼容与使用指南" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.refreshGuide(); } },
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
              attr: { type: "gcard" },
              repeat: { exp: function () { return this.cards; }, value: "c" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "text",
                      attr: { value: function () { return this.c.title; } },
                      classList: function () { return ["cardTitle", this.c.tone || "toneGold"]; }
                    },
                    { type: "text", attr: { value: function () { return this.c.line1; } }, classList: ["cardBody"] },
                    { type: "text", attr: { value: function () { return this.c.line2; } }, classList: ["cardSub"] }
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
        width: "148px",
        height: "26px",
        fontSize: "17px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onSurface
      },
      ".scroll": {
        flexDirection: "column",
        width: "240px",
        height: "198px"
      },
      ".rowWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        marginBottom: "8px"
      },
      ".card": {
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
      ".cardTitle": {
        width: "208px",
        fontSize: "15px",
        fontWeight: "bold",
        marginBottom: "4px"
      },
      ".toneTeal": { color: TS.COLORS.teal },
      ".toneGold": { color: TS.COLORS.secondary },
      ".toneHot": { color: TS.COLORS.primary },
      ".cardBody": {
        width: "208px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceBody,
        marginBottom: "4px"
      },
      ".cardSub": {
        width: "208px",
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant
      },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".scroll": { height: "228px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".scroll": { height: "172px" }
        },
        {
          condition: "screen and (width: 320) and (height: 380)",
          ".page": { height: "285px" },
          ".scroll": { height: "243px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".scroll": { height: "278px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".scroll": { height: "318px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          caps: null,
          models: OFFLINE_MODELS,
          tips: OFFLINE_TIPS,
          cards: buildCards(null, OFFLINE_MODELS, OFFLINE_TIPS)
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        this.refreshGuide();
      },
      refreshGuide: function () {
        var self = this;
        bridge.probeCapabilities(true, function (c) {
          self.caps = c;
          self.cards = buildCards(self.caps, self.models, self.tips);
        });
        api.getCompatGuide(function (ok, res) {
          if (!ok || !res) return;
          if (res.models && res.models.length) {
            var mlist = [];
            for (var i = 0; i < res.models.length; i++) {
              var m = res.models[i];
              if (!m) continue;
              mlist.push({
                name: String(m.name || m.model || "XTC") + (m.firmware ? (" (" + m.firmware + ")") : ""),
                summary: String(m.summary || m.notes || m.note || "")
              });
            }
            if (mlist.length) self.models = mlist;
          }
          var remoteGuides = res.guides || res.tips || [];
          if (remoteGuides.length) {
            var tlist = [];
            for (var j = 0; j < remoteGuides.length; j++) {
              var tp = remoteGuides[j];
              if (!tp) continue;
              tlist.push({
                title: String(tp.title || ""),
                body: String(tp.body || tp.desc || "")
              });
            }
            if (tlist.length) self.tips = tlist;
          }
          self.cards = buildCards(self.caps, self.models, self.tips);
        });
      }
    }
  };
};
