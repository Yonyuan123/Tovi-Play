module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var SP = toviRequire("scrollPager");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var rpkInst = toviRequire("rpkInstaller");

  var PAGE_SIZE = 6;
  var _updCheckedThisBoot = false;

  var CAT_DEFS = [
    { id: "all", label: "推荐" },
    { id: "fav", label: "收藏" },
    { id: "inbox", label: "推送" },
    { id: "dial", label: "表盘" },
    { id: "diy", label: "DIY" },
    { id: "icon", label: "图标" },
    { id: "font", label: "字体" },
    { id: "headframe", label: "头像框" },
    { id: "wallpaper", label: "壁纸" },
    { id: "personal_bg", label: "个人中心背景" },
    { id: "theme", label: "套装" }
  ];

  var RPK_CAT_DEFS = [
    { id: "all", label: "推荐" },
    { id: "featured", label: "必备" },
    { id: "fav", label: "收藏" },
    { id: "tool", label: "工具" },
    { id: "social", label: "社交" },
    { id: "study", label: "学习" },
    { id: "game", label: "游戏" },
    { id: "media", label: "娱乐" },
    { id: "system", label: "系统" }
  ];

  function buildRpkCats(activeId) {
    var out = [];
    for (var i = 0; i < RPK_CAT_DEFS.length; i++) {
      var c = RPK_CAT_DEFS[i];
      out.push({
        id: c.id,
        topicId: "",
        label: c.label,
        chipW: Math.max(54, c.label.length * 16 + 20) + "px",
        txtW: Math.max(46, c.label.length * 16 + 10) + "px",
        supported: true,
        active: c.id === activeId
      });
    }
    return out;
  }

  function decorateRpkItems(rawList, emptyInfo, lowData, subMode) {
    var out = [];
    var arr = rawList || [];
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i];
      if (!a) continue;
      var szKb = Number(a.sizeKb || Math.max(1, Math.round(Number(a.sizeBytes || 0) / 1024)));
      var szTxt = szKb >= 1024 ? ((szKb / 1024).toFixed(1) + "M") : (szKb + "K");
      var fb = a.feedback || {};
      var tot = Number(fb.okCount || 0) + Number(fb.failCount || 0);
      var dlRpk = Number(a.downloads || 0);
      var bTxt = tot > 0 ? ("下载" + dlRpk + " · " + Math.round((Number(fb.okCount || 0) / tot) * 100) + "%可") : ("下载" + dlRpk + " · " + szTxt);
      var rawTitle = String(a.name || a.packageName || a.id);
      var cpRpk = Math.max(0, Number(a.creditPrice || 0));
      var rpkDate = String(a.updatedAtText || a.createdAtText || "").slice(0, 10);
      var subRpk = cpRpk > 0 ? (cpRpk + "Credit" + (rpkDate ? (" · " + rpkDate) : "")) : (rpkDate ? (rpkDate + " · v" + String(a.versionName || "1.0")) : ("v" + String(a.versionName || "1.0") + " · " + szTxt));
      out.push({
        isEmpty: false,
        id: a.id,
        fullName: rawTitle,
        name: TS.formatSubtitle(rawTitle, 10, subMode || "head"),
        thumb: lowData ? "/common/img/icon.png" : (a.iconWatchUrl || a.iconUrl || "/common/img/icon.png"),
        authorFull: String(a.author || "创作者") + "·" + String(a.rpkCategoryLabel || "应用"),
        authorShort: trimText(String(a.author || "创作者"), 6),
        badgeIcon: TS.badgeIconSrc(a.authorBadge),
        typeShort: "·" + String(a.rpkCategoryLabel || "应用").slice(0, 2),
        sub: trimText(subRpk, 17),
        fullBadge: bTxt,
        badgeText: trimText(bTxt, 17),
        badgeCls: "badgeTeal",
        instState: -1,
        unsupported: false,
        unsupReason: "",
        raw: a
      });
    }
    if (out.length === 0 && emptyInfo) {
      out.push({
        isEmpty: true,
        id: "_empty",
        fullName: emptyInfo.title || "暂无应用",
        name: emptyInfo.title || "暂无应用",
        thumb: "/common/img/icon.png",
        authorShort: trimText(emptyInfo.sub || "轻点重试", 12),
        badgeIcon: "",
        typeShort: "",
        sub: emptyInfo.sub || "轻点重试",
        badgeText: emptyInfo.btn || "轻点刷新",
        badgeCls: "badgeGold",
        instState: -1,
        unsupported: false,
        raw: null
      });
    }
    return out;
  }

  var SORT_DEFS = [
    { id: "default", label: "默认" },
    { id: "hot", label: "热榜" },
    { id: "rating", label: "好评" },
    { id: "newest", label: "最新" },
    { id: "size_asc", label: "最小" },
    { id: "size_desc", label: "最大" }
  ];

  function buildCats(activeId, caps, topics, activeTopic) {
    var out = [];
    for (var i = 0; i < CAT_DEFS.length; i++) {
      var c = CAT_DEFS[i];
      var sup = caps ? bridge.getCategorySupport(caps, c.id) : { supported: true };
      var ok = sup.supported || (c.id === "theme" && caps && caps.themeBuiltIn) || c.id === "fav" || c.id === "inbox" || c.id === "all";
      var lbl = ok ? c.label : (c.label + "(限)");
      out.push({
        id: c.id,
        topicId: "",
        label: lbl,
        chipW: Math.max(54, lbl.length * 16 + 20) + "px",
        txtW: Math.max(46, lbl.length * 16 + 10) + "px",
        supported: ok,
        active: !activeTopic && c.id === activeId
      });
    }
    if (topics && topics.length) {
      for (var t = 0; t < topics.length && t < 5; t++) {
        var tp = topics[t];
        if (!tp || !tp.id) continue;
        var tLbl = "#" + String(tp.title || tp.id).slice(0, 4);
        out.push({
          id: "topic:" + tp.id,
          topicId: tp.id,
          label: tLbl,
          chipW: Math.max(58, tLbl.length * 14 + 20) + "px",
          txtW: Math.max(50, tLbl.length * 14 + 10) + "px",
          supported: true,
          active: activeTopic === tp.id
        });
      }
    }
    return out;
  }

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function buildBuiltInThemes(state) {
    var raw = (state && state.raw) || {};
    var out = [];
    var sources = [
      { key: "watchThemeList", rtype: 13 },
      { key: "storeThemeList", rtype: 14 }
    ];
    for (var s = 0; s < sources.length; s++) {
      var src = sources[s];
      var arr = raw[src.key];
      if (!arr || typeof arr.length !== "number") continue;
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it) continue;
        var rid = String(it.resourceId || it.resKey || it.sourceId || it.id || "");
        if (!rid) continue;
        var used = Number(it.isUse !== undefined ? it.isUse : (it.use !== undefined ? it.use : 0));
        var tName = String(it.name || it.resName || ("系统主题 " + rid));
        var itemObj = {
          id: "local_" + src.rtype + "_" + rid,
          resType: src.rtype,
          resKey: rid,
          name: tName,
          author: "系统预置主题",
          category: "theme",
          isBuiltIn: true,
          isLocalOnly: true,
          desc: "手表固件内置主题 (" + src.key + ", type=" + src.rtype + ")，支持零流量秒切"
        };
        out.push({
          isEmpty: false,
          id: itemObj.id,
          fullName: tName,
          name: tName,
          thumb: "/common/img/icon.png",
          authorShort: "系统预置",
          badgeIcon: "",
          typeShort: "·ROM",
          sub: "系统内置(" + src.rtype + "类) · ROM预置",
          badgeText: used === 1 ? "系统内置 · 使用中" : "系统内置 · 点此切换",
          badgeCls: used === 1 ? "badgeHot" : "badgeTeal",
          instState: used === 1 ? 1 : 0,
          unsupported: false,
          raw: itemObj
        });
      }
    }
    return out;
  }

  function formatSub(it) {
    var tLabel = TS.TYPE_LABELS[String(it.resType || 9)] || (it.category || "资源");
    var dt = String(it.createdAtText || it.updatedAtText || "").slice(0, 10);
    var cp = Math.max(0, Number(it.creditPrice || 0));
    if (cp > 0) {
      return (dt ? (dt + " · ") : "") + cp + "Credit";
    }
    if (dt) {
      return dt + (it.isCombo ? (" · 套装" + (it.parts ? it.parts.length : 0)) : (it.sizeKb ? (" · " + it.sizeKb + "K") : (" · " + tLabel)));
    }
    var auth = it.author ? String(it.author).slice(0, 8) : "Tovi工作室";
    if (it.isCombo) {
      return auth + " · 套装" + (it.parts ? it.parts.length : 0) + "件";
    }
    return auth + " · " + tLabel + (it.sizeKb ? (" " + it.sizeKb + "K") : "");
  }

  function decorateItems(rawList, state, emptyInfo, caps, activeCat, lowData, page, subMode) {
    var out = [];
    if (activeCat === "theme" && Number(page || 1) === 1) {
      var builtIns = buildBuiltInThemes(state);
      for (var b = 0; b < builtIns.length; b++) {
        out.push(builtIns[b]);
      }
    }
    var showCloud = (activeCat !== "theme") || (!caps || caps.themeCombo);
    var arr = showCloud ? (rawList || []) : [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it) continue;
      var st = bridge.lookupStateForItem(state, it);
      var sup = caps ? bridge.getCategorySupport(caps, it.isCombo ? "theme" : (it.resType || it.category)) : { supported: true };
      var unsup = !sup.supported;
      var bText = "下载安装";
      var bCls = "badgeBlue";
      var cs = it.compatSummary || {};
      if (cs.riskLevel === "high") {
        bText = "预警·多机异常";
        bCls = "badgeWarn";
      } else if (unsup) {
        bText = (sup.canAlbumDirect && it.albumImgUrl) ? "相册直装" : "当前机型不支持";
        bCls = (sup.canAlbumDirect && it.albumImgUrl) ? "badgeGold" : "badgeWarn";
      } else if (it.isCombo) {
        bText = "云端一键套装";
        bCls = "badgeGold";
      } else if (st === 1) {
        bText = "使用中";
        bCls = "badgeHot";
      } else if (st === 0) {
        bText = "已下载";
        bCls = "badgeTeal";
      } else if (Number(it.resType) === 15) {
        bText = "壁纸安装";
        bCls = "badgeTeal";
      }
      var dlCnt = Number(it.downloads || 0);
      var lkCnt = Number(it.likes || 0);
      var statStr;
      if (unsup || cs.riskLevel === "high") {
        statStr = bText;
      } else if (st === 1) {
        statStr = "使用中·下载" + dlCnt;
      } else if (st === 0) {
        statStr = "已装·下载" + dlCnt;
      } else if (Number(it.resType) === 15) {
        statStr = "壁纸·下载" + dlCnt;
      } else {
        statStr = "下载" + dlCnt + " · 赞" + lkCnt;
      }
      var tLabelSub = TS.TYPE_LABELS[String(it.resType || 9)] || (it.category || "资源");
      var authRaw = String(it.author || "Tovi工作室");
      var rawTitle2 = String(it.name || it.id);
      out.push({
        isEmpty: false,
        id: it.id,
        fullName: rawTitle2,
        name: TS.formatSubtitle(rawTitle2, 10, subMode || "head"),
        thumb: lowData ? "/common/img/icon.png" : (it.thumbUrl || it.previewUrl || "/common/img/icon.png"),
        authorFull: authRaw + (it.isCombo ? ("·套装" + (it.parts ? it.parts.length : 0)) : ("·" + tLabelSub)),
        authorShort: trimText(authRaw, 6),
        badgeIcon: TS.badgeIconSrc(it.authorBadge),
        typeShort: it.isCombo ? ("·套装" + (it.parts ? it.parts.length : 0)) : ("·" + tLabelSub),
        sub: trimText(formatSub(it), 18),
        fullBadge: statStr,
        badgeText: trimText(statStr, 17),
        badgeCls: bCls,
        instState: st,
        unsupported: unsup,
        unsupReason: sup.reason || "",
        raw: it
      });
    }
    if (out.length === 0 && emptyInfo) {
      out.push({
        isEmpty: true,
        id: "_empty",
        fullName: emptyInfo.title || "暂无资源",
        name: emptyInfo.title || "暂无资源",
        thumb: "/common/img/icon.png",
        authorShort: trimText(emptyInfo.sub || "轻点此卡片重新加载", 12),
        badgeIcon: "",
        typeShort: "",
        sub: emptyInfo.sub || "轻点此卡片重新加载",
        badgeText: emptyInfo.btn || "轻点刷新",
        badgeCls: "badgeGold",
        instState: -1,
        unsupported: false,
        raw: null
      });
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
          shown: function () { return !this.updModalOpen; },
          classList: ["mainWrap"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["header"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["storePill", this.storeMode === "rpk" ? "storePillRpk" : "storePillTheme"]; },
                  events: { click: function () { this.toggleStoreMode(); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.storeMode === "rpk" ? "/common/img/ic/apps.png" : "/common/img/ic/diy.png"; } }, classList: ["ic14Pill"] },
                    { type: "text", attr: { value: function () { return this.storeMode === "rpk" ? "应用" : "主题"; } }, classList: ["storePillTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["hRight"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["hBtn"],
                      events: { click: function () { bridge.navPush("rank", { store: this.storeMode }); } },
                      children: [{ type: "image", attr: { src: "/common/img/ic/rank.png" }, classList: ["ic18"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["hBtn", this.unreadCount > 0 ? "hBtnAlert" : ""]; },
                      events: { click: function () { bridge.navPush("messages"); } },
                      children: [{ type: "image", attr: { src: "/common/img/ic/spark.png" }, classList: ["ic18"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["hBtn"],
                      events: { click: function () { bridge.navPush("mine", { mode: this.storeMode }); } },
                      children: [{ type: "image", attr: { src: "/common/img/ic/person.png" }, classList: ["ic18"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["hBtn"],
                      events: { click: function () { bridge.navPush("settings"); } },
                      children: [{ type: "image", attr: { src: "/common/img/ic/settings.png" }, classList: ["ic18"] }]
                    }
                  ]
                }
              ]
            },
            // Mode-Isolated Slim Toolbar (Zero horizontal swipe filter strips - Filter button beside Search opens full-screen picker!)
            {
              type: "div",
              attr: {},
              shown: function () { return !this.offlineMode && this.storeMode !== "rpk"; },
              classList: ["searchRow"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["imeBarSlim"],
                  events: { click: function () { this.openSearchIme(); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/search.png" }, classList: ["ic14Search"] },
                    {
                      type: "text",
                      attr: { value: function () { return this.searchQuery ? this.searchQuery : "搜主题"; } },
                      classList: ["imeTxtSlim"]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["catPickBtn"],
                  events: { click: function () { this.openCatPicker(); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/filter.png" }, classList: ["ic12Filter"] },
                    { type: "text", attr: { value: function () { return this.activeCatLabel || "推荐"; } }, classList: ["catPickTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["sortBtnSlim"],
                  events: { click: function () { this.cycleSort(); } },
                  children: [{ type: "text", attr: { value: function () { return this.sortLabel || "默认"; } }, classList: ["sortTxtSlim"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["diyPillSlim"],
                  events: { click: function () { bridge.navPush("diy", { tab: 0 }); } },
                  children: [{ type: "text", attr: { value: "DIY" }, classList: ["diyPillTxt"] }]
                }
              ]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return !this.offlineMode && this.storeMode === "rpk"; },
              classList: ["searchRow"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["imeBarSlim"],
                  events: { click: function () { this.openSearchIme(); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/search.png" }, classList: ["ic14Search"] },
                    {
                      type: "text",
                      attr: { value: function () { return this.searchQuery ? this.searchQuery : "搜应用"; } },
                      classList: ["imeTxtSlim"]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["catPickBtnRpk"],
                  events: { click: function () { this.openCatPicker(); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/filter.png" }, classList: ["ic12Filter"] },
                    { type: "text", attr: { value: function () { return this.activeCatLabel || "推荐"; } }, classList: ["catPickTxtRpk"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["sortBtnSlim"],
                  events: { click: function () { this.cycleSort(); } },
                  children: [{ type: "text", attr: { value: function () { return this.sortLabel || "默认"; } }, classList: ["sortTxtSlim"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["appsMgrSlim"],
                  events: { click: function () { bridge.navPush("rpkup"); } },
                  children: [{ type: "text", attr: { value: "上传" }, classList: ["appsMgrTxt"] }]
                }
              ]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return false; },
              classList: ["rpkUpdBanner"],
              children: []
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.loading && this.loadingImgs.length > 0; },
              classList: ["loadBar"],
              children: [
                {
                  type: "image-animator",
                  attr: { images: function () { return this.loading ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
                  classList: ["loadAnimSm"]
                },
                { type: "text", attr: { value: "加载中..." }, classList: ["loadBarTxt"] }
              ]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return this.offlineMode; },
              classList: ["offlineRow"],
              events: { click: function () { bridge.navPush("mine"); } },
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["offlinePill"],
                  children: [
                    { type: "text", attr: { value: "离线模式 · 点此管理本地主题" }, classList: ["offlineTxt"] }
                  ]
                }
              ]
            },
            {
              type: "div",
              attr: {},
              shown: function () { return !!this.unsupBannerText && !this.offlineMode; },
              classList: ["unsupBar"],
              events: { click: function () { bridge.navPush("guide"); } },
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["unsupCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.unsupBannerText; } }, classList: ["unsupTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list",
              id: "homeList",
              attr: { id: "homeList" },
              events: {
                scrolltop: function () { this.onListTop(); },
                scrollbottom: function () { this.onListBottom(); }
              },
              classList: function () {
                return [(!this.offlineMode && this.unsupBannerText) ? "cardListDynShort" : "cardListDyn"];
              },
              children: [
                SP.makeTopLoaderItem(),
                {
                  type: "list-item",
                  attr: { type: "ahdr" },
                  repeat: { exp: function () { return this.authorHitHdr; }, value: "_ah" },
                  classList: ["rowWrap"],
                  children: [
                    { type: "text", attr: { value: function () { return "相似创作者 (" + this.authorHits.length + ") · 点进主页/私信"; } }, classList: ["ahdrTxt"] }
                  ]
                },
                {
                  type: "list-item",
                  attr: { type: "ahit" },
                  repeat: { exp: function () { return this.authorHits; }, value: "au" },
                  classList: ["rowWrap"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["auCard"],
                      events: { click: function () { this.openSearchedAuthor(this.au); } },
                      children: [
                        { type: "image", attr: { src: function () { return this.au.avatar; } }, classList: ["auAv"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["auCol"],
                          children: [
                            {
                              type: "div",
                              attr: {},
                              classList: ["auNameRow"],
                              children: [
                                { type: "text", attr: { value: function () { return this.au.name; } }, classList: ["auName"] },
                                { type: "image", attr: { src: function () { return this.au.badgeIcon; } }, shown: function () { return !!this.au.badgeIcon; }, classList: ["auBadge"] }
                              ]
                            },
                            { type: "text", attr: { value: function () { return this.au.sub; } }, classList: ["auSub"] }
                          ]
                        },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["auArr"] }
                      ]
                    }
                  ]
                },
                {
                  type: "list-item",
                  attr: { type: "card" },
                  repeat: { exp: function () { return this.items; }, value: "it" },
                  classList: ["rowWrap"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["card"],
                      events: { click: function () { this.openDetail(this.it); } },
                      children: [
                        { type: "image", attr: { src: function () { return this.it.thumb; } }, classList: ["thumb"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["metaCol"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.it.name; } },
                              shown: function () { return !this.it.useMq; },
                              classList: function () { return ["cardTitle", this.titleFsCls, this.subMode === "wrap" ? "cardTitleWrap" : "cardTitleClip"]; }
                            },
                            {
                              type: "marquee",
                              attr: {
                                scrollamount: function () { return this.mqScrollAmount; },
                                value: function () { return this.it.fullName || this.it.name; }
                              },
                              shown: function () { return !!this.it.useMq; },
                              classList: function () { return ["cardTitleMq", this.titleFsCls]; }
                            },
                            {
                              type: "div",
                              attr: {},
                              shown: function () { return !this.it.useSubMq; },
                              classList: ["cardSubRow"],
                              children: [
                                { type: "text", attr: { value: function () { return this.it.authorShort || this.it.sub; } }, classList: ["cardSubTxt"] },
                                {
                                  type: "image",
                                  attr: { src: function () { return this.it.badgeIcon; } },
                                  shown: function () { return !!this.it.badgeIcon; },
                                  classList: ["badgeIc11"]
                                },
                                { type: "text", attr: { value: function () { return this.it.typeShort || ""; } }, classList: ["cardTypeTxt"] }
                              ]
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.it.authorFull || this.it.sub; } },
                              shown: function () { return !!this.it.useSubMq; },
                              classList: ["cardSubMq"]
                            },
                            { type: "text", attr: { value: function () { return this.it.badgeText; } }, classList: function () { return ["stateBadge", this.it.badgeCls]; } }
                          ]
                        },
                        { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
                      ]
                    }
                  ]
                },
                SP.makeBottomLoaderItem(),
                SP.makeEndItem(),
                {
                  type: "list-item",
                  attr: { type: "pager" },
                  repeat: { exp: function () { return this.pagerRows; }, value: "_pg" },
                  classList: ["pagerRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["pgBtn", this.page > 1 ? "pgBtnOn" : "pgBtnOff"]; },
                      events: { click: function () { this.prevPage(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: "上一页" },
                          classList: function () { return ["pgTxt", this.page > 1 ? "pgTxtOn" : "pgTxtOff"]; }
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["pgNumBtn"],
                      events: { click: function () { this.openPageJump(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return "第 " + this.page + "/" + this.totalPages + " 页"; } },
                          classList: ["pgNum"]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["pgBtn", this.hasMore ? "pgBtnOn" : "pgBtnOff"]; },
                      events: { click: function () { this.nextPage(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: "下一页" },
                          classList: function () { return ["pgTxt", this.hasMore ? "pgTxtOn" : "pgTxtOff"]; }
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
          type: "div",
          attr: {},
          shown: function () { return this.updModalOpen; },
          classList: ["modalWrap"],
          children: [
            {
              type: "list",
              attr: {},
              classList: ["modalList"],
              children: [
                {
                  type: "list-item",
                  attr: { type: "updCardItem" },
                  classList: ["modalItem"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["updCard"],
                      children: [
                        { type: "image", attr: { src: "/common/img/ic/spark.png" }, classList: ["updIc"] },
                        {
                          type: "text",
                          attr: { value: function () { return "发现新版本 v" + ((this.updInfo && this.updInfo.versionName) || TS.APP_VERSION_NAME); } },
                          classList: ["updTitle"]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["updMetaRow"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.updChannelLabel; } },
                              classList: function () { return ["updBadge", this.updIsBeta ? "updBadgeBeta" : "updBadgeStable"]; }
                            },
                            {
                              type: "text",
                              attr: { value: function () { return this.updSizeText; } },
                              shown: function () { return !!this.updSizeText; },
                              classList: ["updSizePill"]
                            }
                          ]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.updStatus || (this.updInfo && this.updInfo.changelog) || "带来全新筛选体验与多项稳定性升级"; } },
                          classList: ["updBody"]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["updBtnPrimary"],
                          events: { click: function () { this.startAppUpdate(); } },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.updating ? "安装更新中..." : "立即更新"; } },
                              classList: ["updBtnPriTxt"]
                            }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return !this.updating; },
                          classList: ["updBtnMethod"],
                          events: { click: function () { this.openSelfUpdMethodPicker(); } },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return "方式: " + this.selfUpdMethodLabel + " ▸"; } },
                              classList: ["updBtnMethodTxt"]
                            }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return !(this.updInfo && this.updInfo.forceUpdate) && !this.updating; },
                          classList: ["updBtnSkip"],
                          events: { click: function () { this.dismissUpdate(); } },
                          children: [
                            { type: "text", attr: { value: "稍后再说" }, classList: ["updBtnSkipTxt"] }
                          ]
                        }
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
      ".mainWrap": {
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
        height: "40px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".hBtnDiy": {
        justifyContent: "center",
        alignItems: "center",
        width: "28px",
        height: "28px",
        borderRadius: "10px",
        backgroundColor: TS.COLORS.primaryContainer,
        marginLeft: "3px",
        "opacity:active": "0.7"
      },
      ".storePill": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "68px",
        height: "32px",
        borderRadius: "16px",
        "opacity:active": "0.7"
      },
      ".storePillTheme": { backgroundColor: TS.COLORS.primary },
      ".storePillRpk": { backgroundColor: TS.COLORS.tealContainer, borderWidth: "1px", borderColor: TS.COLORS.teal },
      ".storePillTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".hRight": {
        flexDirection: "row",
        justifyContent: "flex-end",
        alignItems: "center",
        width: "156px",
        height: "34px"
      },
      ".hBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "33px",
        height: "32px",
        borderRadius: "10px",
        backgroundColor: TS.COLORS.surfaceHigh,
        marginLeft: "5px",
        "opacity:active": "0.7"
      },
      ".imeBarSlim": {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "80px",
        height: "30px",
        borderRadius: "15px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "7px",
        paddingRight: "5px",
        "opacity:active": "0.7"
      },
      ".ic14Search": { width: "13px", height: "13px", marginRight: "4px" },
      ".imeTxtSlim": { width: "54px", height: "20px", fontSize: "13px", color: TS.COLORS.onSurfaceVariant, lines: 1, textOverflow: "ellipsis" },
      ".ic12Filter": { width: "11px", height: "11px", marginRight: "3px" },
      ".catPickBtn": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "60px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.primaryContainer,
        "opacity:active": "0.7"
      },
      ".catPickBtnRpk": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "60px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.tealContainer,
        "opacity:active": "0.7"
      },
      ".catPickTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, lines: 1, textOverflow: "ellipsis" },
      ".catPickTxtRpk": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal, lines: 1, textOverflow: "ellipsis" },
      ".sortBtnSlim": {
        justifyContent: "center",
        alignItems: "center",
        width: "42px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.surfaceHigh,
        "opacity:active": "0.7"
      },
      ".sortTxtSlim": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody, textAlign: "center" },
      ".diyPillSlim": {
        justifyContent: "center",
        alignItems: "center",
        width: "38px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.primaryContainer,
        "opacity:active": "0.7"
      },
      ".diyPillTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onPrimaryContainer },
      ".appsMgrSlim": {
        justifyContent: "center",
        alignItems: "center",
        width: "38px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.tealContainer,
        "opacity:active": "0.7"
      },
      ".appsMgrTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal },
      ".hBtnAlert": {
        backgroundColor: TS.COLORS.primaryContainer
      },
      ".ic18": { width: "18px", height: "18px" },
      ".ic16b": { width: "16px", height: "16px" },
      ".ic16": { width: "16px", height: "16px", marginRight: "6px" },
      ".ic16r": { width: "16px", height: "16px" },
      ".searchRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "240px",
        height: "34px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".imeBar": {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "96px",
        height: "30px",
        borderRadius: "15px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "6px",
        paddingRight: "4px",
        "opacity:active": "0.7"
      },
      ".imeTxt": {
        width: "66px",
        height: "22px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant
      },
      ".compatBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "46px",
        height: "30px",
        borderRadius: "13px",
        "opacity:active": "0.7"
      },
      ".compatBtnOn": { backgroundColor: TS.COLORS.tealContainer },
      ".compatBtnOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".compatTxt": {
        fontSize: "12px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".compatTxtOn": { color: TS.COLORS.teal },
      ".compatTxtOff": { color: TS.COLORS.onSurfaceVariant },
      ".sortBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "44px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.primaryContainer,
        "opacity:active": "0.7"
      },
      ".sortTxt": {
        fontSize: "13px",
        fontWeight: "bold",
        color: TS.COLORS.primary,
        textAlign: "center"
      },
      ".searchGoBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "30px",
        height: "30px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.surfaceHigh,
        "opacity:active": "0.7"
      },
      ".offlineRow": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "34px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".offlinePill": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "30px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.errorContainer
      },
      ".offlineTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.errorText,
        textAlign: "center"
      },
      ".catList": {
        flexDirection: "row",
        width: "240px",
        height: "34px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".catItem": {
        justifyContent: "center",
        alignItems: "center",
        height: "32px",
        marginRight: "6px"
      },
      ".catChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "60px",
        height: "28px",
        borderRadius: "14px"
      },
      ".catChipOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".catChipOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".catChipTxt": {
        width: "52px",
        height: "22px",
        fontSize: "15px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".catTxtOn": { color: TS.COLORS.primary },
      ".catTxtOff": { color: TS.COLORS.onSurfaceBody },
      ".cardList": {
        flexDirection: "column",
        width: "240px",
        height: "136px",
        marginTop: "2px"
      },
      ".cardListShort": {
        flexDirection: "column",
        width: "240px",
        height: "104px",
        marginTop: "2px"
      },
      ".cardListDyn": {
        flexDirection: "column",
        width: "240px",
        height: "166px",
        marginTop: "2px"
      },
      ".cardListDynShort": {
        flexDirection: "column",
        width: "240px",
        height: "134px",
        marginTop: "2px"
      },
      ".dynLoadItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "36px" },
      ".dynAnim": { width: "22px", height: "22px", marginRight: "6px" },
      ".dynTxt": { fontSize: "12px", color: "#9A9AA2" },
      ".dynEndItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "28px", marginBottom: "6px" },
      ".dynEndTxt": { fontSize: "11px", color: "#6E707A", textAlign: "center" },
      ".ahdrTxt": { width: "224px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal, paddingLeft: "4px", marginBottom: "2px" },
      ".auCard": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "226px", height: "54px", borderRadius: "15px", backgroundColor: "#14202E", borderWidth: "1px", borderColor: "#263B54", paddingLeft: "8px", paddingRight: "8px", "opacity:active": "0.7" },
      ".auAv": { width: "36px", height: "36px", borderRadius: "18px", objectFit: "cover", backgroundColor: TS.COLORS.surfaceHigh },
      ".auCol": { flexDirection: "column", justifyContent: "center", width: "148px", paddingLeft: "8px" },
      ".auNameRow": { flexDirection: "row", alignItems: "center", width: "140px", height: "20px" },
      ".auName": { fontSize: "14px", fontWeight: "bold", color: "#FFFFFF", lines: 1, textOverflow: "ellipsis" },
      ".auBadge": { width: "13px", height: "13px", marginLeft: "4px" },
      ".auSub": { width: "140px", fontSize: "11px", color: "#93C5FD", marginTop: "2px", lines: 1, textOverflow: "ellipsis" },
      ".auArr": { width: "14px", height: "14px" },
      ".rowWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        marginBottom: "6px"
      },
      ".unsupBar": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "32px",
        paddingLeft: "6px",
        paddingRight: "6px"
      },
      ".unsupCard": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "28px",
        borderRadius: "12px",
        backgroundColor: TS.COLORS.errorContainer,
        paddingLeft: "8px",
        paddingRight: "8px",
        "opacity:active": "0.7"
      },
      ".unsupTxt": {
        width: "212px",
        height: "20px",
        fontSize: "12px",
        fontWeight: "bold",
        color: TS.COLORS.errorText,
        textAlign: "center"
      },
      ".card": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "76px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "8px",
        paddingRight: "8px",
        "opacity:active": "0.7"
      },
      ".ic14Pill": { width: "14px", height: "14px", marginRight: "4px" },
      ".cardTitleStd": { fontSize: "16px" },
      ".cardTitleLg": { fontSize: "18px" },
      ".cardTitleXl": { fontSize: "20px" },
      ".cardTitleClip": { lines: 1, textOverflow: "ellipsis" },
      ".cardTitleWrap": { lines: 2, textOverflow: "ellipsis" },
      ".cardTitleMq": { width: "130px", height: "22px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".cardSubMq": { width: "130px", height: "18px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginTop: "2px" },
      ".thumb": {
        width: "54px",
        height: "54px",
        borderRadius: "12px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".metaCol": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "136px",
        height: "62px",
        paddingLeft: "8px"
      },
      ".cardTitle": {
        width: "130px",
        height: "23px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".cardSubRow": {
        flexDirection: "row",
        alignItems: "center",
        width: "130px",
        height: "20px",
        marginTop: "1px"
      },
      ".cardSubTxt": {
        fontSize: "14px",
        color: TS.COLORS.onSurfaceVariant,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".badgeIc11": {
        width: "13px",
        height: "13px",
        marginLeft: "2px"
      },
      ".cardTypeTxt": {
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginLeft: "2px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".stateBadge": {
        width: "130px",
        height: "19px",
        fontSize: "12px",
        fontWeight: "bold",
        marginTop: "1px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".badgeHot": { color: TS.COLORS.primary },
      ".badgeTeal": { color: TS.COLORS.teal },
      ".badgeGold": { color: TS.COLORS.secondary },
      ".badgeWarn": { color: TS.COLORS.errorText },
      ".badgeBlue": { color: TS.COLORS.onSurfaceBody },
      ".emptyWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "102px"
      },
      ".emptyBox": {
        justifyContent: "center",
        alignItems: "center",
        width: "226px",
        height: "88px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "12px",
        paddingRight: "12px"
      },
      ".emptyTxt": {
        fontSize: "15px",
        color: TS.COLORS.onSurfaceBody,
        textAlign: "center"
      },
      ".pagerRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "240px",
        height: "36px",
        paddingLeft: "6px",
        paddingRight: "6px",
        marginTop: "2px",
        marginBottom: "8px",
        backgroundColor: TS.COLORS.surface
      },
      ".pgBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "68px",
        height: "26px",
        borderRadius: "13px",
        "opacity:active": "0.7"
      },
      ".pgBtnOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".pgBtnOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pgTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".pgTxtOn": { color: TS.COLORS.primary },
      ".pgTxtOff": { color: TS.COLORS.onSurfaceVariant },
      ".pgNumBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "88px",
        height: "26px",
        borderRadius: "13px",
        backgroundColor: TS.COLORS.surfaceHigh,
        "opacity:active": "0.7"
      },
      ".pgNum": {
        width: "84px",
        fontSize: "13px",
        fontWeight: "bold",
        color: TS.COLORS.teal,
        textAlign: "center",
        lines: 1
      },
      ".modalWrap": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "240px",
        backgroundColor: TS.COLORS.surface
      },
      ".modalList": {
        flexDirection: "column",
        width: "240px",
        height: "240px"
      },
      ".modalItem": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        paddingTop: "8px",
        paddingBottom: "8px"
      },
      ".updCard": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "220px",
        borderRadius: "20px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "14px",
        paddingBottom: "14px",
        paddingLeft: "14px",
        paddingRight: "14px"
      },
      ".updIc": {
        width: "28px",
        height: "28px",
        marginBottom: "6px"
      },
      ".updTitle": {
        width: "192px",
        fontSize: "18px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textAlign: "center",
        marginBottom: "6px"
      },
      ".updMetaRow": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "192px",
        marginBottom: "8px"
      },
      ".updBadge": {
        fontSize: "11px",
        fontWeight: "bold",
        borderRadius: "9px",
        paddingLeft: "8px",
        paddingRight: "8px",
        paddingTop: "2px",
        paddingBottom: "2px",
        marginRight: "6px"
      },
      ".updBadgeStable": {
        backgroundColor: "#122B20",
        color: "#4ADE80",
        borderWidth: "1px",
        borderColor: "#22C55E"
      },
      ".updBadgeBeta": {
        backgroundColor: "#3B280D",
        color: "#F5B841",
        borderWidth: "1px",
        borderColor: "#D97706"
      },
      ".updSizePill": {
        fontSize: "11px",
        fontWeight: "bold",
        borderRadius: "9px",
        paddingLeft: "8px",
        paddingRight: "8px",
        paddingTop: "2px",
        paddingBottom: "2px",
        backgroundColor: TS.COLORS.surfaceHigh,
        color: TS.COLORS.onSurfaceBody
      },
      ".updBody": {
        width: "194px",
        fontSize: "13px",
        lineHeight: "18px",
        color: TS.COLORS.onSurfaceBody,
        textAlign: "left",
        marginBottom: "12px"
      },
      ".updBtnPrimary": {
        justifyContent: "center",
        alignItems: "center",
        width: "192px",
        height: "40px",
        borderRadius: "20px",
        backgroundColor: TS.COLORS.primary,
        "opacity:active": "0.7"
      },
      ".updBtnPriTxt": {
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onPrimary,
        textAlign: "center"
      },
      ".updBtnMethod": {
        justifyContent: "center",
        alignItems: "center",
        width: "192px",
        height: "32px",
        borderRadius: "16px",
        backgroundColor: "#1B2A26",
        borderWidth: "1px",
        borderColor: "#2C5E50",
        marginTop: "8px",
        "opacity:active": "0.7"
      },
      ".updBtnMethodTxt": {
        fontSize: "12px",
        fontWeight: "bold",
        color: TS.COLORS.teal,
        textAlign: "center"
      },
      ".updBtnSkip": {
        justifyContent: "center",
        alignItems: "center",
        width: "192px",
        height: "34px",
        borderRadius: "17px",
        backgroundColor: TS.COLORS.surfaceHigh,
        marginTop: "8px",
        "opacity:active": "0.7"
      },
      ".updBtnSkipTxt": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onSurfaceBody,
        textAlign: "center"
      },
      ".loadBar": {
        width: "240px",
        height: "40px",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center"
      },
      ".loadAnimSm": { width: "28px", height: "28px", marginRight: "8px" },
      ".loadBarTxt": { fontSize: "13px", color: TS.COLORS.onSurfaceVariant },
      ".rpkUpdBanner": {
        width: "226px",
        height: "28px",
        borderRadius: "14px",
        backgroundColor: "#3D1812",
        borderWidth: "1px",
        borderColor: "#FF6B4A",
        alignItems: "center",
        justifyContent: "center",
        marginTop: "4px"
      },
      ".rpkUpdTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFB4A2" },
      "@MEDIA": [
        {
          condition: "screen and (width: 320)",
          ".page": { height: "270px" },
          ".mainWrap": { height: "270px" },
          ".modalWrap": { height: "270px" },
          ".modalList": { height: "270px" },
          ".cardList": { height: "166px" },
          ".cardListShort": { height: "134px" },
          ".cardListDyn": { height: "196px" },
          ".cardListDynShort": { height: "164px" }
        },
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".mainWrap": { height: "270px" },
          ".modalWrap": { height: "270px" },
          ".modalList": { height: "270px" },
          ".cardList": { height: "166px" },
          ".cardListShort": { height: "134px" },
          ".cardListDyn": { height: "196px" },
          ".cardListDynShort": { height: "164px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".mainWrap": { height: "214px" },
          ".modalWrap": { height: "214px" },
          ".modalList": { height: "214px" },
          ".cardList": { height: "110px" },
          ".cardListShort": { height: "78px" },
          ".cardListDyn": { height: "140px" },
          ".cardListDynShort": { height: "108px" }
        },
        {
          condition: "screen and (width: 320) and (height: 380)",
          ".page": { height: "285px" },
          ".mainWrap": { height: "285px" },
          ".modalWrap": { height: "285px" },
          ".modalList": { height: "285px" },
          ".cardList": { height: "181px" },
          ".cardListShort": { height: "149px" },
          ".cardListDyn": { height: "211px" },
          ".cardListDynShort": { height: "179px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".mainWrap": { height: "320px" },
          ".modalWrap": { height: "320px" },
          ".modalList": { height: "320px" },
          ".cardList": { height: "216px" },
          ".cardListShort": { height: "184px" },
          ".cardListDyn": { height: "246px" },
          ".cardListDynShort": { height: "214px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".mainWrap": { height: "360px" },
          ".modalWrap": { height: "360px" },
          ".modalList": { height: "360px" },
          ".cardList": { height: "256px" },
          ".cardListShort": { height: "224px" },
          ".cardListDyn": { height: "286px" },
          ".cardListDynShort": { height: "254px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          storeMode: "theme",
          titleFontPx: "16px",
          titleFsCls: "cardTitleStd",
          subMode: "head",
          mqOn: false,
          mqScrollAmount: "25",
          activeCat: "all",
          activeCatLabel: "推荐",
          activeTopic: "",
          topics: [],
          compatOnly: false,
          cats: buildCats("all", null, [], ""),
          caps: null,
          unsupBannerText: "",
          sortIdx: 0,
          sortKey: "default",
          sortLabel: "默认",
          priceFilter: "all",
          priceLabel: "全部",
          searchQuery: "",
          authorHits: [],
          authorHitHdr: [],
          page: 1,
          totalPages: 1,
          hasMore: false,
          dynamicMode: false,
          pagerRows: [],
          dynTopRows: [],
          dynBotRows: [],
          dynEndRows: [],
          rawItems: [],
          items: [],
          loading: true,
          loadingImgs: [],
          rpkUpdCount: 0,
          errText: "",
          offlineMode: false,
          updModalOpen: false,
          updInfo: null,
          updChannelLabel: "正式版",
          updIsBeta: false,
          updSizeText: "",
          updStatus: "",
          updating: false,
          selfUpdMethod: "1",
          selfUpdMethodLabel: "方式1·系统URL",
          unreadCount: 0,
          lowData: false,
          watchState: { byKey: {}, byName: {} }
        };
      },
      onInit: function () {
        var self = this;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        self.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        self._catalogLoaded = false;
        self._initStarted = true;
        self._reqSeq = 0;
        self._listPrefMode = "dynamic";
        self._antiCrash = true;
        self._pager = SP.createPager({ textOnly: false, staticHeadCount: 0 });
        self._perf = perf.enterPage(true);
        // 1. Check offline persistent tamper-evident suspension lock BEFORE rendering or loading ANY store data
        api.hydrateSuspensionLock(function (locked) {
          if (locked) {
            self.rawItems = [];
            self.rebuildDecorated();
            api.enforceSuspendedScreen();
            return;
          }
          self.rebuildDecorated();
          SP.readListPrefs(cache, function (lp) {
            self._listPrefMode = lp.mode;
            self._antiCrash = lp.antiCrash;
            self.lowData = lp.lowData;
            self._syncPagerBind();
            cache.getPref("tovi_font_scale", "0", function (fs) {
              var s = String(fs || "0");
              self.titleFontPx = s === "2" ? "20px" : (s === "1" ? "18px" : "16px");
              self.titleFsCls = s === "2" ? "cardTitleXl" : (s === "1" ? "cardTitleLg" : "cardTitleStd");
            });
            TS.getSubtitlePrefs(cache, function (sp) {
              self.subMode = sp.mode;
              self.mqOn = sp.isMarquee;
              self.mqScrollAmount = sp.scrollamount;
            });
            cache.getPref("tovi_compat_only", "0", function (co) {
              self.compatOnly = String(co) === "1";
            });
            cache.getPref("tovi_boot_channel", "last", function (bc) {
              cache.getPref("tovi_store_mode", "theme", function (sm) {
                var resolved = bc === "rpk" ? "rpk" : (bc === "theme" ? "theme" : (String(sm) === "rpk" ? "rpk" : "theme"));
                if (resolved === "rpk") {
                  self.storeMode = "rpk";
                  self.activeCat = "all";
                  self.unsupBannerText = "";
                }
                cache.getPref("tovi_default_sort", "default", function (ds) {
                  self._savedDefaultSort = ds || "default";
                  if (ds) {
                    for (var si = 0; si < SORT_DEFS.length; si++) {
                      if (SORT_DEFS[si].id === ds) {
                        self.sortIdx = si;
                        self.sortKey = SORT_DEFS[si].id;
                        self.sortLabel = SORT_DEFS[si].label;
                        break;
                      }
                    }
                  }
                  if (self.storeMode !== "rpk") {
                    cache.readCatalogCache(function (cok, cdata) {
                      if (!self._catalogLoaded && cok && cdata && cdata.items && cdata.items.length > 0 && self.rawItems.length === 0) {
                        self.rawItems = cdata.items.slice(0, self._getPageSize());
                        self.rebuildDecorated();
                      }
                    });
                  }
                  self.loadCatalog(false);
                });
              });
            });
          });
          // Smart Pressure Relief: stagger secondary boot work so first catalog paint stays 60fps
          self._perf.defer(function () {
            bridge.probeCapabilities(false, function (c) {
              self.caps = c;
              self.updateUnsupBanner();
              if (self.storeMode !== "rpk" && self.rawItems.length > 0) self.rebuildDecorated();
            });
            cache.getPref("tovi_self_upd_method", "1", function (sm) {
              var v = String(sm || "1");
              self.selfUpdMethod = v;
              self.selfUpdMethodLabel = rpkInst.getSelfUpdateMethodDef(v).label;
            });
          }, 220);
          self._perf.defer(function () {
            bridge.bootDiagOnce();
            bridge.ensureWatchBinding(false, function () {
              api.probeSuspensionOnBoot(function (nowLocked) {
                if (nowLocked) return;
                self.fetchUnread();
              });
            });
            api.getTopics(function (tok, tres) {
              if (tok && tres && tres.topics) {
                self.topics = tres.topics;
              }
            });
          }, 420);
          self._perf.defer(function () {
            self.checkUpdateOnce();
          }, 700);
        });
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
        perf.trimMemory(cache);
      },
      onDestroy: function () {
        if (this._perf) this._perf.destroy();
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      _getPageSize: function () {
        if (this._pager && this._pager.state && this._pager.state.pageSize) return this._pager.state.pageSize;
        return PAGE_SIZE;
      },
      _syncPagerBind: function () {
        var dom = (this.$element && typeof this.$element === "function") ? this.$element("homeList") : null;
        var dyn = this._pager ? this._pager.bindList(dom, this._listPrefMode, this._antiCrash, this.lowData) : false;
        this.dynamicMode = !!dyn;
        if (this.dynamicMode) {
          this.pagerRows = [];
        } else {
          this.dynTopRows = [];
          this.dynBotRows = [];
          this.dynEndRows = [];
        }
        return this.dynamicMode;
      },
      _commitPagerState: function (st) {
        this.rawItems = st.items || [];
        this.page = st.bottomPage || 1;
        this.totalPages = st.totalPages || 1;
        this.hasMore = !st.isLastPage;
        var wantPager = !this.dynamicMode && this.totalPages > 1;
        if (wantPager !== (this.pagerRows.length > 0)) this.pagerRows = wantPager ? [1] : [];
        var wantTop = !!(this.dynamicMode && st.isTopLoading);
        var wantBot = !!(this.dynamicMode && st.isBottomLoading);
        var wantEnd = !!(this.dynamicMode && st.isLastPage && !st.isBottomLoading && this.rawItems.length > 0);
        if (wantTop !== (this.dynTopRows.length > 0)) this.dynTopRows = wantTop ? [1] : [];
        if (wantBot !== (this.dynBotRows.length > 0)) this.dynBotRows = wantBot ? [1] : [];
        if (wantEnd !== (this.dynEndRows.length > 0)) this.dynEndRows = wantEnd ? [1] : [];
        this.rebuildDecorated();
      },
      onListBottom: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager || self.loading) return;
        self._pager.loadNext(
          function (pg, ps, done) { self._fetchPageData(pg, ps, done); },
          function (st) { self._commitPagerState(st); }
        );
      },
      onListTop: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager || self.loading) return;
        self._pager.loadPrev(
          function (pg, ps, done) { self._fetchPageData(pg, ps, done); },
          function (st) { self._commitPagerState(st); }
        );
      },
      onShow: function () {
        var self = this;
        // Hard-enforce persistent suspension lock on every foreground return
        if (api.isLockedSync()) {
          api.enforceSuspendedScreen();
          return;
        }
        // Incremental v5.0.0 onboarding tutorial (returning v4.x users only see new v5.0 pages; brand-new users see all 30 pages)
        cache.getPref("tovi_onboard_v500_done", "0", function (doneFlag) {
          if (String(doneFlag || "0") !== "1") {
            bridge.navPush("tutorial");
          }
        });
        if (perf && perf.refreshBatteryStatus) perf.refreshBatteryStatus(false);
        bridge.startWatchLoginPoller("passive");
        if (self._initStarted) {
          self._initStarted = false;
          return;
        }
        api.hydrateSuspensionLock(function (locked) {
          if (locked) api.enforceSuspendedScreen();
        });
        if (self._perf) {
          self._perf.defer(function () { bridge.syncOfficialAvatarFrame(false); }, 300);
        }
        SP.readListPrefs(cache, function (lp) {
          var prevDyn = self.dynamicMode;
          var prevLow = self.lowData;
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self.lowData = lp.lowData;
          self._syncPagerBind();
          if (prevDyn !== self.dynamicMode) {
            self.page = 1;
            self.loadCatalog(false);
          } else if (prevLow !== self.lowData) {
            self.rebuildDecorated();
          }
        });
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._pageJumpResult && def._pageJumpResult.key === "home_page") {
          var jp = Number(def._pageJumpResult.page || 0);
          def._pageJumpResult = null;
          if (jp >= 1 && jp <= Math.max(1, Number(self.totalPages || 1)) && jp !== self.page) {
            self.page = jp;
            self.loadCatalog(false);
          }
        }
        if (def && def._pickerResult && def._pickerResult.key === "home_cat") {
          var pc = def._pickerResult;
          def._pickerResult = null;
          var cv = String(pc.value || "all");
          if (cv === "price:free" || cv === "price:paid") {
            self.priceFilter = cv === "price:free" ? "free" : "paid";
            self.priceLabel = cv === "price:free" ? "免费" : "付费";
            self.activeCat = "all";
            self.activeTopic = "";
            self.page = 1;
            self._syncActiveCatLabel();
            self.loadCatalog(false);
          } else if (cv.indexOf("topic:") === 0) {
            self.priceFilter = "all";
            self.priceLabel = "全部";
            self.pickCat({ id: cv, topicId: cv.slice(6) });
          } else {
            var prevPrice = self.priceFilter;
            self.priceFilter = "all";
            self.priceLabel = "全部";
            self.pickCat({ id: cv, topicId: "", force: prevPrice !== "all" });
          }
        }
        if (def && def._pickerResult && def._pickerResult.key === "home_sort") {
          var pr = def._pickerResult;
          def._pickerResult = null;
          for (var pi = 0; pi < SORT_DEFS.length; pi++) {
            if (SORT_DEFS[pi].id === String(pr.value)) {
              self.sortIdx = pi;
              self.sortKey = SORT_DEFS[pi].id;
              self.sortLabel = SORT_DEFS[pi].label;
              self.page = 1;
              self.loadCatalog(false);
              break;
            }
          }
        }
        cache.getPref("tovi_font_scale", "0", function (fs) {
          var s = String(fs || "0");
          var nextCls = s === "2" ? "cardTitleXl" : (s === "1" ? "cardTitleLg" : "cardTitleStd");
          if (nextCls !== self.titleFsCls) {
            self.titleFsCls = nextCls;
            self.titleFontPx = s === "2" ? "20px" : (s === "1" ? "18px" : "16px");
            self.rebuildDecorated();
          }
        });
        TS.getSubtitlePrefs(cache, function (sp) {
          if (sp.mode !== self.subMode || sp.scrollamount !== self.mqScrollAmount) {
            self.subMode = sp.mode;
            self.mqOn = sp.isMarquee;
            self.mqScrollAmount = sp.scrollamount;
            self.rebuildDecorated();
          }
        });
        cache.getPref("tovi_low_data", "0", function (ld) {
          var nextLow = String(ld) === "1";
          if (nextLow !== self.lowData) {
            self.lowData = nextLow;
            self.rebuildDecorated();
          }
        });
        cache.getPref("tovi_self_upd_method", "1", function (sm) {
          var v = String(sm || "1");
          self.selfUpdMethod = v;
          self.selfUpdMethodLabel = rpkInst.getSelfUpdateMethodDef(v).label;
        });
        cache.getPref("tovi_default_sort", "default", function (ds) {
          var nextDs = ds || "default";
          if (nextDs !== self._savedDefaultSort) {
            self._savedDefaultSort = nextDs;
            for (var si = 0; si < SORT_DEFS.length; si++) {
              if (SORT_DEFS[si].id === nextDs) {
                self.sortIdx = si;
                self.sortKey = SORT_DEFS[si].id;
                self.sortLabel = SORT_DEFS[si].label;
                self.page = 1;
                self.loadCatalog(false);
                break;
              }
            }
          }
        });
        this.refreshStateOnly();
        this.fetchUnread();
      },
      fetchUnread: function () {
        var self = this;
        var nowTs = Date.now();
        if (self._lastUnreadAt && (nowTs - self._lastUnreadAt) < 20000) return;
        self._lastUnreadAt = nowTs;
        api.getNotifications(5, function (ok, res) {
          if (ok && res) {
            self.unreadCount = Number(res.unreadCount || 0);
          }
        });
      },
      checkInstalledRpkUpdates: function () {
        var self = this;
        try {
          if (!rpkInst || !rpkInst.listInstalledQuickApps) return;
          rpkInst.listInstalledQuickApps(function (ok, list) {
            if (!ok || !list || !list.length) return;
            var payload = [];
            var i, x;
            for (i = 0; i < list.length; i++) {
              x = list[i] || {};
              if (x.packageName) payload.push({ packageName: String(x.packageName), versionCode: Number(x.versionCode || 0), versionName: String(x.version || x.versionName || "") });
            }
            if (!payload.length) return;
            api.checkRpkUpdates(payload, function (uok, res) {
              if (uok && res && res.ok) self.rpkUpdCount = Number(res.updateCount || 0);
            });
          });
        } catch (e) {}
      },
      checkUpdateOnce: function () {
        if (_updCheckedThisBoot) return;
        _updCheckedThisBoot = true;
        var self = this;
        api.checkAppUpdate(TS.APP_VERSION_CODE, function (ok, res) {
          if (ok && res && res.hasUpdate) {
            var rm = TS.formatReleaseMeta(res);
            self.updInfo = res;
            self.updChannelLabel = rm.channelLabel;
            self.updIsBeta = rm.isBeta;
            self.updSizeText = rm.sizeLabel ? ("大小 " + rm.sizeLabel) : "";
            self.updStatus = "";
            self.updModalOpen = true;
          }
        });
      },
      startAppUpdate: function () {
        var self = this;
        if (self.updating || !self.updInfo) return;
        self.updating = true;
        self.updStatus = "正在使用「" + self.selfUpdMethodLabel + "」启动更新...";
        bridge.installRpkUpdate(
          self.updInfo,
          function (st) { self.updStatus = String(st || ""); },
          function (ok, msg) {
            self.updating = false;
            self.updStatus = ok ? String(msg || "已安装新版，请完全退出应用后重新进入生效") : String(msg || "");
            bridge.toast(self.updStatus);
          }
        );
      },
      openSelfUpdMethodPicker: function () {
        if (this.updating) return;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerConfirm = null;
          def._pickerCtx = {
            key: "self_upd_method",
            title: "应用更新安装方式",
            sub: "可随时切换免官方接口的目录直写或云端分片更新",
            prefKey: "tovi_self_upd_method",
            current: String(this.selfUpdMethod || "1"),
            options: rpkInst.SELF_UPDATE_METHODS
          };
        }
        bridge.navPush("picker", { key: "self_upd_method" });
      },
      dismissUpdate: function () {
        if (this.updInfo && this.updInfo.forceUpdate) return;
        this.updModalOpen = false;
      },
      cyclePriceFilter: function () {
        var next = this.priceFilter === "all" ? "free" : (this.priceFilter === "free" ? "paid" : "all");
        this.priceFilter = next;
        this.priceLabel = next === "free" ? "免费" : (next === "paid" ? "付费" : "全部");
        this.page = 1;
        bridge.toast(next === "free" ? "仅显示免费作品" : (next === "paid" ? "仅显示 Credit 付费作品" : "已显示全部作品（免费+付费）"));
        this.loadCatalog(false);
      },
      cycleSort: function () {
        var opts = [
          { id: "default", label: "默认推荐", desc: "官方与社区精选综合推荐", tag: "推荐" },
          { id: "hot", label: "综合热榜", desc: "按全站综合热度由高到低" },
          { id: "rating", label: "五星好评", desc: "按表友评分口碑优先展示" },
          { id: "newest", label: "最新发布", desc: "优先展示最新上架与更新" },
          { id: "size_asc", label: "体积最小", desc: "轻量小包优先，省手表空间" },
          { id: "size_desc", label: "体积最大", desc: "大包完整资源优先展示" }
        ];
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerConfirm = null;
          def._pickerCtx = {
            key: "home_sort",
            title: "选择排序策略",
            sub: "点选即切换当前列表排序，返回自动刷新",
            current: String(this.sortKey || "default"),
            options: opts
          };
        }
        bridge.navPush("picker", { key: "home_sort" });
      },
      toggleCompatOnly: function () {
        this.compatOnly = !this.compatOnly;
        this.page = 1;
        bridge.toast(this.compatOnly ? "已开启：仅显示本机兼容作品" : "已切换：显示全部机型作品");
        this.loadCatalog(false);
      },
      _syncActiveCatLabel: function () {
        if (this.priceFilter === "free") { this.activeCatLabel = "免费"; return; }
        if (this.priceFilter === "paid") { this.activeCatLabel = "付费"; return; }
        var i;
        if (this.storeMode === "rpk") {
          for (i = 0; i < RPK_CAT_DEFS.length; i++) {
            if (RPK_CAT_DEFS[i].id === this.activeCat) {
              this.activeCatLabel = RPK_CAT_DEFS[i].label;
              return;
            }
          }
          this.activeCatLabel = "推荐";
          return;
        }
        if (this.activeTopic && this.topics) {
          for (i = 0; i < this.topics.length; i++) {
            if (this.topics[i] && this.topics[i].id === this.activeTopic) {
              this.activeCatLabel = "#" + String(this.topics[i].title || this.activeTopic).slice(0, 3);
              return;
            }
          }
        }
        for (i = 0; i < CAT_DEFS.length; i++) {
          if (CAT_DEFS[i].id === this.activeCat) {
            this.activeCatLabel = CAT_DEFS[i].label;
            return;
          }
        }
        this.activeCatLabel = "推荐";
      },
      openCatPicker: function () {
        var opts = [];
        var curVal = "all";
        var i;
        if (this.storeMode === "rpk") {
          var rpkDesc = {
            all: "展示全部已通过安全审核的快应用",
            featured: "社区精选装机必备手表工具",
            fav: "我收藏的 RPK 快应用清单",
            tool: "记事、计算、日常实用小工具",
            social: "聊天、通讯与社交类快应用",
            study: "背词、阅读与学习辅助应用",
            game: "轻量休闲手表小游戏",
            media: "音乐、听书与影音娱乐",
            system: "设备检测、系统辅助与增强"
          };
          for (i = 0; i < RPK_CAT_DEFS.length; i++) {
            var rc = RPK_CAT_DEFS[i];
            opts.push({
              id: rc.id,
              label: rc.label,
              desc: rpkDesc[rc.id] || "筛选该分类下的 RPK 应用",
              tag: rc.id === "featured" ? "热门" : ""
            });
            if (rc.id === "all") {
              opts.push({ id: "price:free", label: "免费作品", desc: "仅显示 0 Credit 免费快应用", tag: "免费" });
              opts.push({ id: "price:paid", label: "付费作品", desc: "仅显示 Credit 积分兑换快应用", tag: "Credit" });
            }
          }
          curVal = this.priceFilter === "free" ? "price:free" : (this.priceFilter === "paid" ? "price:paid" : String(this.activeCat || "all"));
        } else {
          var thmDesc = {
            all: "官方原厂与社区精选综合推荐",
            fav: "查看已收藏的主题资源",
            inbox: "从网页端推送到本手表的资源",
            dial: "高清动态与静态个性表盘",
            diy: "社区创作工坊 DIY 自制表盘",
            icon: "桌面应用图标替换套件",
            font: "全局中文字体包（7000+字扩展）",
            headframe: "微聊与系统头像框装饰",
            wallpaper: "手表高清锁屏与桌面壁纸",
            personal_bg: "手表个人中心 8:9 专属背景（部分机型本地生效）",
            theme: "表盘+图标+字体一键组合套装"
          };
          for (i = 0; i < CAT_DEFS.length; i++) {
            var tc = CAT_DEFS[i];
            var sup = this.caps ? bridge.getCategorySupport(this.caps, tc.id) : { supported: true };
            var ok = sup.supported || (tc.id === "theme" && this.caps && this.caps.themeBuiltIn) || tc.id === "fav" || tc.id === "inbox" || tc.id === "all" || tc.id === "personal_bg";
            opts.push({
              id: tc.id,
              label: tc.label,
              desc: ok ? (thmDesc[tc.id] || "浏览该分类主题") : "当前手表固件可能受限，谨慎使用",
              tag: ok ? "" : "受限",
              tagTone: ok ? "rec" : "warn"
            });
            if (tc.id === "all") {
              opts.push({ id: "price:free", label: "免费作品", desc: "仅显示 0 Credit 免费主题作品", tag: "免费" });
              opts.push({ id: "price:paid", label: "付费作品", desc: "仅显示 Credit 积分兑换主题作品", tag: "Credit" });
            }
          }
          if (this.topics && this.topics.length) {
            for (i = 0; i < this.topics.length && i < 6; i++) {
              var tp = this.topics[i];
              if (!tp || !tp.id) continue;
              opts.push({
                id: "topic:" + tp.id,
                label: "#" + String(tp.title || tp.id),
                desc: "精选专题合集",
                tag: "专题"
              });
            }
          }
          curVal = this.priceFilter === "free" ? "price:free" : (this.priceFilter === "paid" ? "price:paid" : (this.activeTopic ? ("topic:" + this.activeTopic) : String(this.activeCat || "all")));
        }
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerConfirm = null;
          def._pickerCtx = {
            key: "home_cat",
            title: this.storeMode === "rpk" ? "筛选应用分类" : "筛选主题分类",
            sub: "告别右滑冲突 · 点选立即切换并返回生效",
            current: curVal,
            options: opts
          };
        }
        bridge.navPush("picker", { key: "home_cat" });
      },
      toggleStoreMode: function () {
        var next = this.storeMode === "rpk" ? "theme" : "rpk";
        this.storeMode = next;
        this.activeCat = "all";
        this.priceFilter = "all";
        this.priceLabel = "全部";
        this.activeCatLabel = "推荐";
        this.activeTopic = "";
        this.page = 1;
        this.rawItems = [];
        cache.setPref("tovi_store_mode", next);
        if (next === "rpk") {
          this.cats = buildRpkCats("all");
          this.unsupBannerText = "";
          bridge.toast("已切换至 RPK 应用商店");
        } else {
          this.cats = buildCats("all", this.caps, this.topics, "");
          this.updateUnsupBanner();
          bridge.toast("已切换至主题频道");
        }
        this.loadCatalog(true);
      },
      pickCat: function (catObj) {
        var forceReload = !!(catObj && typeof catObj === "object" && catObj.force);
        if (this.storeMode === "rpk") {
          var rid = (catObj && typeof catObj === "object") ? catObj.id : String(catObj || "all");
          if (!forceReload && this.activeCat === rid && this.page === 1) {
            this._syncActiveCatLabel();
            return;
          }
          this.activeCat = rid;
          this.page = 1;
          this.cats = buildRpkCats(rid);
          this._syncActiveCatLabel();
          this.loadCatalog(false);
          return;
        }
        var catId = (catObj && typeof catObj === "object") ? catObj.id : catObj;
        var topicId = (catObj && typeof catObj === "object") ? (catObj.topicId || "") : "";
        if (topicId) {
          if (!forceReload && this.activeTopic === topicId && this.page === 1) {
            this._syncActiveCatLabel();
            return;
          }
          this.activeTopic = topicId;
          this.activeCat = "all";
          this.page = 1;
          this.cats = buildCats(this.activeCat, this.caps, this.topics, this.activeTopic);
          this._syncActiveCatLabel();
          this.updateUnsupBanner();
          this.loadCatalog(false);
          return;
        }
        if (!forceReload && !this.activeTopic && this.activeCat === catId && this.page === 1) {
          this._syncActiveCatLabel();
          return;
        }
        this.activeTopic = "";
        this.activeCat = catId;
        this.page = 1;
        this.cats = buildCats(catId, this.caps, this.topics, "");
        this._syncActiveCatLabel();
        this.updateUnsupBanner();
        if (this.caps && catId !== "fav" && catId !== "inbox" && catId !== "all") {
          var sup = bridge.getCategorySupport(this.caps, catId);
          if (!sup.supported && catId !== "theme") {
            bridge.toast(sup.reason || "当前机型不支持");
          }
        }
        this.loadCatalog(false);
      },
      updateUnsupBanner: function () {
        if (!this.caps) {
          this.unsupBannerText = "";
          return;
        }
        var sup = bridge.getCategorySupport(this.caps, this.activeCat);
        if (this.activeCat === "theme") {
          this.unsupBannerText = this.caps.themeCombo ? "" : (this.caps.themeBuiltIn ? "仅支持系统内置主题 · 查看指南" : (sup.reason + " · 点看指南"));
        } else if (!sup.supported) {
          this.unsupBannerText = sup.reason + " · 点看指南";
        } else {
          this.unsupBannerText = "";
        }
      },
      prevPage: function () {
        if (this.dynamicMode) return;
        if (this.page <= 1) return;
        this.page -= 1;
        this.loadCatalog(false);
      },
      nextPage: function () {
        if (this.dynamicMode) return;
        if (!this.hasMore) return;
        this.page += 1;
        this.loadCatalog(false);
      },
      openPageJump: function () {
        if (this.dynamicMode) return;
        var tot = Math.max(1, Number(this.totalPages || 1));
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pageJumpResult = null;
          def._pageJumpCtx = { key: "home_page", title: "选择页码", curPage: this.page, totalPages: tot };
        }
        bridge.navPush("pagejump", { key: "home_page", curPage: String(this.page), totalPages: String(tot) });
      },
      clearSearch: function () {
        this.searchQuery = "";
        this.authorHits = [];
        this.authorHitHdr = [];
        this.page = 1;
        this.loadCatalog(true);
      },
      openSearchedAuthor: function (au) {
        if (!au || !au.token) return;
        bridge.navPush("author", { token: String(au.token), name: String(au.fullName || au.name || "创作者") });
      },
      _loadCreatorSearchHits: function (kw, seq) {
        var self = this;
        var q = String(kw || "").replace(/^\s+|\s+$/g, "");
        if (!q) {
          self.authorHits = [];
          self.authorHitHdr = [];
          return;
        }
        api.searchAuthors(q, 5, function (ok, res) {
          if (seq !== self._reqSeq) return;
          var list = (ok && res && res.authors) ? res.authors : [];
          var out = [];
          for (var i = 0; i < list.length && i < 5; i++) {
            var a = list[i];
            if (!a) continue;
            var av = String(a.watchAvatarUrl || a.avatarUrl || "");
            if (!av || av.indexOf(".svg") >= 0 || (av.indexOf("/") === 0 && av.indexOf("/common/") !== 0)) av = "/common/img/ic/person.png";
            var nm = String(a.nickname || "创作者");
            out.push({
              token: String(a.publicId || a.token || ""),
              fullName: nm,
              name: nm.length > 8 ? (nm.slice(0, 7) + "..") : nm,
              avatar: av,
              badgeIcon: TS.badgeIconSrc(a.badge),
              sub: "粉丝 " + Number(a.followersCount || 0) + " · 作品 " + Number(a.worksCount || 0)
            });
          }
          self.authorHits = out;
          self.authorHitHdr = out.length > 0 ? [1] : [];
        });
      },
      openSearchIme: function () {
        var self = this;
        bridge.openInputMethod({
          inputText: self.searchQuery || "",
          confirmText: "搜索",
          maxLength: 24
        }, function (ok, txt) {
          if (!ok) {
            bridge.toast("当前系统不支持输入法");
            return;
          }
          var clean = String(txt || "").replace(/^\s+|\s+$/g, "");
          if (/^[A-Za-z0-9]{6}$/.test(clean)) {
            api.lookupDiyCode(clean.toUpperCase(), function (dok, dres) {
              if (dok && dres && dres.item) {
                bridge.navPush("detail", { id: dres.item.id, itemJson: JSON.stringify(dres.item) });
              } else {
                self.searchQuery = clean;
                self.page = 1;
                self.loadCatalog(true);
              }
            });
            return;
          }
          self.searchQuery = clean;
          self.page = 1;
          self.loadCatalog(true);
        });
      },
      refreshStateOnly: function () {
        var self = this;
        if (self.storeMode === "rpk") return;
        bridge.probeCapabilities(false, function (c) {
          self.caps = c;
          self.updateUnsupBanner();
          bridge.getMergedState(function (ok, st) {
            self.watchState = st || { byKey: {}, byName: {} };
            if (self.rawItems && self.rawItems.length > 0) self.rebuildDecorated();
          });
        });
      },
      rebuildDecorated: function () {
        var emptyInfo = null;
        if (!this.rawItems || this.rawItems.length === 0) {
          emptyInfo = {
            title: this.loading ? "正在加载资源..." : (this.errText || (this.activeCat === "inbox" ? "暂无网页推送" : (this.activeCat === "fav" ? "暂无收藏作品" : "当前分类暂无资源"))),
            sub: this.activeCat === "inbox" ? "电脑端推送后点此刷新" : "可切换排序/标签或轻点重试",
            btn: this.loading ? "加载中" : "轻点重试"
          };
        }
        var decorated;
        if (this.storeMode === "rpk") {
          decorated = decorateRpkItems(this.rawItems, emptyInfo, this.lowData, this.subMode);
        } else {
          decorated = decorateItems(this.rawItems, this.watchState, emptyInfo, this.caps, this.activeCat, this.lowData, this.page, this.subMode);
        }
        var useMqGlobal = !!this.mqOn;
        for (var i = 0; i < decorated.length; i++) {
          var d = decorated[i];
          d.useMq = useMqGlobal && !d.isEmpty && TS.shouldUseMarquee(d.fullName || d.name, 8, true);
          d.useSubMq = useMqGlobal && !d.isEmpty && TS.shouldUseMarquee(d.authorFull || "", 10, true);
        }
        this.items = decorated;
      },
      _fetchPageData: function (pg, ps, done) {
        var self = this;
        if (self.storeMode === "rpk") {
          api.getRpkCatalog({
            category: self.activeCat,
            q: self.searchQuery,
            sort: self.sortKey,
            price: self.priceFilter,
            page: pg,
            pageSize: ps
          }, function (ok, res, err) {
            if (ok && res && res.items) {
              done(true, res.items, Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0), "");
            } else {
              done(false, [], 1, 0, api.humanError(res, err, "加载应用失败"));
            }
          });
          return;
        }
        if (self.activeCat === "inbox" || self.activeCat === "fav") {
          function runWithTok(tok) {
            if (!tok) {
              done(false, [], 1, 0, "网络连接失败 · 点此重试");
              return;
            }
            if (self.activeCat === "fav") {
              api.getFavorites(tok, function (ok, res, err) {
                if (ok && res && res.items) {
                  var allFavs = res.items || [];
                  if (self.priceFilter === "free" || self.priceFilter === "paid") {
                    var filteredFavs = [];
                    for (var fi = 0; fi < allFavs.length; fi++) {
                      var fp = Number((allFavs[fi] && allFavs[fi].creditPrice) || 0);
                      if ((self.priceFilter === "free" && fp <= 0) || (self.priceFilter === "paid" && fp > 0)) filteredFavs.push(allFavs[fi]);
                    }
                    allFavs = filteredFavs;
                  }
                  var tp = Math.max(1, Math.ceil(allFavs.length / ps));
                  var startIdx = (Math.min(pg, tp) - 1) * ps;
                  done(true, allFavs.slice(startIdx, startIdx + ps), tp, allFavs.length, "");
                } else {
                  done(false, [], 1, 0, api.humanError(null, err, "读取收藏失败"));
                }
              });
              return;
            }
            api.getWatchInbox(tok, pg, ps, function (ok, res, err) {
              if (ok && res && res.items) {
                done(true, res.items, Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0), "");
              } else {
                done(false, [], 1, 0, api.humanError(null, err, "网络异常"));
              }
            });
          }
          cache.getPref("tovi_watch_token", "", function (tok) {
            if (tok) runWithTok(tok);
            else bridge.ensureWatchBinding(false, function (bok, bres) { runWithTok((bok && bres && bres.token) ? String(bres.token) : ""); });
          });
          return;
        }
        api.getCatalog({
          category: self.activeCat,
          query: self.searchQuery,
          topic: self.activeTopic,
          model: (self.caps && self.caps.model) || "",
          compatOnly: self.compatOnly,
          caps: self.caps,
          sort: self.sortKey,
          price: self.priceFilter,
          page: pg,
          pageSize: ps
        }, function (ok, res, err) {
          if (ok && res && res.items) {
            if (self.activeCat === "all" && !self.activeTopic && !self.compatOnly && !self.searchQuery && self.sortKey === "default" && self.priceFilter === "all" && pg === 1) {
              cache.writeCatalogCache({ items: res.items });
            }
            done(true, res.items, Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0), "");
          } else {
            done(false, [], 1, 0, api.humanError(null, err, "网络连接断开"));
          }
        });
      },
      loadCatalog: function (force) {
        var self = this;
        self._syncPagerBind();
        var mySeq = (self._reqSeq || 0) + 1;
        self._reqSeq = mySeq;
        var pSeq = self._pager ? self._pager.resetToFirstPage(self.page) : 0;
        self.loading = true;
        self.errText = "";
        self.offlineMode = false;
        if (self.searchQuery) {
          self._loadCreatorSearchHits(self.searchQuery, mySeq);
        } else {
          self.authorHits = [];
          self.authorHitHdr = [];
        }
        self.dynTopRows = [];
        self.dynBotRows = [];
        self.dynEndRows = [];
        if (self.rawItems.length === 0) self.rebuildDecorated();
        var ps = self._getPageSize();
        var runLoad = function () {
          self._fetchPageData(self.page, ps, function (ok, rows, tp, tot, errMsg) {
            if (mySeq !== self._reqSeq) return;
            self.loading = false;
            self._catalogLoaded = true;
            if (ok) {
              self.offlineMode = false;
              self.errText = "";
              if (self.dynamicMode && self._pager) {
                self.pagerRows = [];
                self._pager.applyInitialPage(pSeq, self.page, rows, tp, tot, function (st) {
                  self._commitPagerState(st);
                });
              } else {
                self.rawItems = rows;
                self.totalPages = tp;
                self.hasMore = self.page < tp;
                self.dynTopRows = [];
                self.dynBotRows = [];
                self.dynEndRows = [];
                self.pagerRows = tp > 1 ? [1] : [];
                self.rebuildDecorated();
              }
            } else {
              self.offlineMode = true;
              if (self.rawItems.length === 0) {
                self.errText = errMsg || "网络连接断开";
                self.pagerRows = [];
                if (self.dynamicMode && self._pager) {
                  self._pager.forceRepaint(function () { self.rebuildDecorated(); });
                } else {
                  self.rebuildDecorated();
                }
              }
              if (force) bridge.toast("连接服务器失败，已切离线");
            }
          });
        };
        if (self.storeMode === "rpk") {
          runLoad();
        } else {
          var stateDone = false;
          var stateWd = setTimeout(function () {
            if (stateDone || mySeq !== self._reqSeq) return;
            stateDone = true;
            self.watchState = self.watchState || { byKey: {}, byName: {} };
            runLoad();
          }, 2200);
          bridge.getMergedState(function (sok, state) {
            if (stateDone) return;
            stateDone = true;
            clearTimeout(stateWd);
            if (mySeq !== self._reqSeq) return;
            self.watchState = state || { byKey: {}, byName: {} };
            runLoad();
          });
        }
      },
      openDetail: function (it) {
        if (!it || it.isEmpty || !it.raw) {
          this.loadCatalog(true);
          return;
        }
        if (it.raw.store === "rpk" || String(it.raw.id || "").indexOf("rpk_") === 0) {
          bridge.navPush("rpkdetail", { id: it.raw.id });
          return;
        }
        bridge.navPush("detail", {
          id: it.raw.id,
          instState: it.instState,
          itemJson: JSON.stringify(it.raw)
        });
      }
    }
  };
};
