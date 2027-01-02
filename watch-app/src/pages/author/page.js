module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var SP = toviRequire("scrollPager");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var miniZip = toviRequire("miniZip");
  var emoji = toviRequire("emoji");

  var mediaMod = null;
  var spaceMod = null;
  var xtcMod = null;
  try {
    var _mm = $app_require$("@app-module/system.media");
    mediaMod = _mm && _mm.default ? _mm.default : _mm;
  } catch (e2) {}
  try {
    var _sm = $app_require$("@app-module/system.space");
    spaceMod = _sm && _sm.default ? _sm.default : _sm;
  } catch (e4) {}
  try {
    var _xm = $app_require$("@app-module/system.xtc");
    xtcMod = _xm && _xm.default ? _xm.default : _xm;
  } catch (e3) {}

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function safeAvatar(obj, token) {
    var u = "";
    if (obj) {
      u = String(obj.watchAvatarUrl || obj.avatarUrl || "");
    }
    var fb = "/common/img/ic/person.png";
    if (token === "OFFICIAL") fb = "/common/img/icon.png";
    else if (token === "SAFETY_BOT") fb = "/common/img/ic/spark.png";
    if (!u || u.indexOf(".svg") >= 0 || u.indexOf("/assets/logo") >= 0) {
      return fb;
    }
    if (u.indexOf("/") === 0 && u.indexOf("/common/") !== 0) {
      return fb;
    }
    return u;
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
            {
              type: "text",
              attr: { value: function () { return trimText((this.author && this.author.nickname) || this.fallbackName || "作者主页", 10); } },
              shown: function () { return !TS.shouldUseMarquee((this.author && this.author.nickname) || this.fallbackName || "作者主页", 9, this.mqOn); },
              classList: ["hTitle"]
            },
            {
              type: "marquee",
              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return (this.author && this.author.nickname) || this.fallbackName || "作者主页"; } },
              shown: function () { return TS.shouldUseMarquee((this.author && this.author.nickname) || this.fallbackName || "作者主页", 9, this.mqOn); },
              classList: ["hTitleMq"]
            },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.reloadAll(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "list",
          id: "authorList",
          attr: { id: "authorList" },
          events: {
            scrolltop: function () { this.onListTop(); },
            scrollbottom: function () { this.onListBottom(); }
          },
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "hero" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["heroCard"],
                  children: [
                    {
                      type: "stack",
                      attr: {},
                      classList: ["coverBanner"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["coverBg", this.coverBgCls || "covDef"]; }
                        },
                        {
                          type: "image",
                          attr: { src: function () { return this.heroCoverUrl; } },
                          shown: function () { return !!this.heroCoverUrl; },
                          classList: ["coverImg"]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["coverCenter"],
                          children: [
                            {
                              type: "stack",
                              attr: {},
                              classList: ["avStack"],
                              children: [
                                {
                                  type: "div",
                                  attr: {},
                                  classList: ["avPad"],
                                  children: [
                                    {
                                      type: "image",
                                      attr: { src: function () { return this.heroAvatar; } },
                                      classList: ["avatar"]
                                    }
                                  ]
                                },
                                {
                                  type: "image",
                                  attr: { src: function () { return this.avatarFramePath; } },
                                  shown: function () { return !!this.avatarFramePath; },
                                  classList: ["avFrame"]
                                }
                              ]
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return (this.author && this.author.nickname) || (this.loading ? "加载中..." : (this.fallbackName || "创作者")); } },
                      shown: function () { return !TS.shouldUseMarquee((this.author && this.author.nickname) || this.fallbackName || "", 11, this.mqOn); },
                      classList: ["heroName"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return (this.author && this.author.nickname) || this.fallbackName || "创作者"; } },
                      shown: function () { return TS.shouldUseMarquee((this.author && this.author.nickname) || this.fallbackName || "", 11, this.mqOn); },
                      classList: ["heroNameMq"]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.badgeText; },
                      classList: function () { return ["badgePill", this.badgeBgCls || "badgeBg1"]; },
                      children: [
                        {
                          type: "image",
                          attr: { src: function () { return this.badgeIcon; } },
                          shown: function () { return !!this.badgeIcon; },
                          classList: ["badgePillIc"]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.badgeText; } },
                          classList: function () { return ["badgeTxt", this.badgeFgCls || "badgeFg1"]; }
                        }
                      ]
                    },
                    emoji.makeRichBox(
                      function () { return !!this.bioHasEm; },
                      function () { return this.bioText; },
                      function () { return this.bioEmRows || []; },
                      "heroBio",
                      "em16"
                    ),
                    {
                      type: "text",
                      attr: { value: function () { return this.officialPerkLine; } },
                      shown: function () { return !!this.officialPerkLine; },
                      classList: ["perkLine"]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.muteNoticeLine; } },
                      shown: function () { return !!this.muteNoticeLine; },
                      classList: ["muteWarnLine"]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.statsLine; } },
                      classList: function () { return ["heroStats", this.isSuspended ? "heroStatsMuted" : ""]; }
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.lvIcon; },
                      classList: ["lvRow"],
                      children: [
                        { type: "image", attr: { src: function () { return this.lvIcon; } }, classList: ["lvImg"] },
                        { type: "text", attr: { value: function () { return this.joinedText; } }, classList: ["joinedTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.author && this.author.isSelf); },
                      classList: ["creditPillRow"],
                      events: { click: function () { bridge.navPush("credits"); } },
                      children: [
                        { type: "image", attr: { src: "/common/img/ic/credit.png" }, classList: ["creditPillIc"] },
                        { type: "text", attr: { value: function () { return String(this.myCreditBalance) + " Credit · 积分中心 >"; } }, classList: ["creditPillTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.author && this.author.isSelf); },
                      classList: ["selfOpsRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtn"],
                          events: { click: function () { this.handleEditAvatar(); } },
                          children: [{ type: "text", attr: { value: "改头像" }, classList: ["selfOpTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtn"],
                          events: { click: function () { this.handleEditNickname(); } },
                          children: [{ type: "text", attr: { value: "改昵称" }, classList: ["selfOpTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtn", "selfOpAccent"],
                          events: { click: function () { bridge.navPush("checkin"); } },
                          children: [{ type: "text", attr: { value: "打卡" }, classList: ["selfOpTxt"] }]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.author && this.author.isSelf); },
                      classList: ["selfOpsRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtn"],
                          events: { click: function () { this.handleEditBio(); } },
                          children: [{ type: "text", attr: { value: "改简介" }, classList: ["selfOpTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtn"],
                          events: { click: function () { this.openHeadframePicker(); } },
                          children: [{ type: "text", attr: { value: "头像框" }, classList: ["selfOpTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtn"],
                          events: { click: function () { this.openPersonalBgModal(); } },
                          children: [{ type: "text", attr: { value: "背景库" }, classList: ["selfOpTxt"] }]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.author && this.author.isSelf); },
                      classList: ["selfOpsRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["selfOpBtnWide"],
                          events: { click: function () { bridge.navPush("appeal"); } },
                          children: [{ type: "text", attr: { value: "被下架作品申诉入口" }, classList: ["selfOpTxt"] }]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.opMsg; },
                      classList: function () { return ["opBanner", this.opTone === "ok" ? "opBannerOk" : (this.opTone === "err" ? "opBannerErr" : "opBannerBusy")]; },
                      children: [
                        { type: "text", attr: { value: function () { return this.opMsg; } }, classList: ["opBannerTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.author && !this.author.isSelf && !this.isSuspended); },
                      classList: ["followActRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["followBtnHalf", this.followBtnCls]; },
                          events: { click: function () { this.handleToggleFollow(); } },
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.followBtnLabel; } },
                              classList: function () { return ["followTxt", this.followTxtCls]; }
                            }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pmBtnHalf"],
                          events: { click: function () { this.handleOpenPm(); } },
                          children: [
                            { type: "image", attr: { src: "/common/img/ic/comment.png" }, classList: ["pmBtnIc"] },
                            { type: "text", attr: { value: "发私信" }, classList: ["pmBtnTxt"] }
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
              attr: { type: "tabs" },
              repeat: { exp: function () { return this.tabsBarRows; }, value: "tb" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["tabRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["tabChip", this.activeTab === "works" ? "tabChipOn" : "tabChipOff"]; },
                      events: { click: function () { this.switchTab("works"); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.tabWorksLbl; } },
                          classList: function () { return ["tabTxt", this.activeTab === "works" ? "tabTxtOn" : "tabTxtOff"]; }
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.showFollowingTab; },
                      classList: function () { return ["tabChip", this.activeTab === "following" ? "tabChipOn" : "tabChipOff"]; },
                      events: { click: function () { this.switchTab("following"); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.tabFgLbl; } },
                          classList: function () { return ["tabTxt", this.activeTab === "following" ? "tabTxtOn" : "tabTxtOff"]; }
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.showFollowersTab; },
                      classList: function () { return ["tabChip", this.activeTab === "followers" ? "tabChipOn" : "tabChipOff"]; },
                      events: { click: function () { this.switchTab("followers"); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.tabFrLbl; } },
                          classList: function () { return ["tabTxt", this.activeTab === "followers" ? "tabTxtOn" : "tabTxtOff"]; }
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "storeFilter" },
              repeat: { exp: function () { return this.storeFilterRows; }, value: "sf" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["storeFilterRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["sfBtn", this.workStore === "rpk" ? "sfBtnOn" : "sfBtnOff"]; },
                      events: { click: function () { this.switchWorkStore("rpk"); } },
                      children: [{ type: "text", attr: { value: function () { return "应用RPK(" + this.rpkCount + ")"; } }, classList: ["sfTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["sfBtn", this.workStore === "theme" ? "sfBtnOn" : "sfBtnOff"]; },
                      events: { click: function () { this.switchWorkStore("theme"); } },
                      children: [{ type: "text", attr: { value: function () { return "主题(" + this.themeCount + ")"; } }, classList: ["sfTxt"] }]
                    }
                  ]
                }
              ]
            },
            SP.makeTopLoaderItem(),
            {
              type: "list-item",
              attr: { type: "row" },
              repeat: { exp: function () { return this.displayRows; }, value: "row" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "jump_theme"; },
                  classList: ["jumpThemeBtn"],
                  events: { click: function () { this.switchWorkStore("theme"); } },
                  children: [{ type: "text", attr: { value: function () { return this.row.title; } }, classList: ["jumpThemeTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "pager"; },
                  classList: ["pagerRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["pgBtn"],
                      events: { click: function () { this.prevWorkPage(); } },
                      children: [{ type: "text", attr: { value: "上一页" }, classList: ["pgTxt"] }]
                    },
                    { type: "text", attr: { value: function () { return this.row.title; } }, classList: ["pgInfo"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["pgBtn"],
                      events: { click: function () { this.nextWorkPage(); } },
                      children: [{ type: "text", attr: { value: "下一页" }, classList: ["pgTxt"] }]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "suspended"; },
                  classList: ["susBlankCard"],
                  children: [
                    { type: "div", attr: {}, classList: ["susIconRing"], children: [{ type: "text", attr: { value: "!" }, classList: ["susIconMark"] }] },
                    { type: "text", attr: { value: function () { return this.row.title; } }, classList: ["susBlankTitle"] },
                    { type: "text", attr: { value: function () { return this.row.sub; } }, classList: ["susBlankSub"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "empty"; },
                  classList: ["emptyCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.row.title; } }, classList: ["emptyTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "work"; },
                  classList: ["rowCard"],
                  events: { click: function () { this.openWorkDetail(this.row); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.row.thumb; } }, classList: ["thumb"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["metaCol"],
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.row.title; } },
                          shown: function () { return !TS.shouldUseMarquee(this.row.fullTitle || this.row.title, 9, this.mqOn); },
                          classList: function () { return ["rowTitle", this.fsTitleCls]; }
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.row.fullTitle || this.row.title; } },
                          shown: function () { return TS.shouldUseMarquee(this.row.fullTitle || this.row.title, 9, this.mqOn); },
                          classList: function () { return ["rowTitleMq", this.fsTitleCls]; }
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.row.sub; } },
                          shown: function () { return !TS.shouldUseMarquee(this.row.sub, 12, this.mqOn); },
                          classList: ["rowSub"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.row.sub; } },
                          shown: function () { return TS.shouldUseMarquee(this.row.sub, 12, this.mqOn); },
                          classList: ["rowSubMq"]
                        }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "user"; },
                  classList: ["rowCard"],
                  events: { click: function () { this.openRelAuthor(this.row); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.row.thumb; } }, classList: ["uAvatar"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["metaCol"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["uNameRow"],
                          children: [
                            { type: "text", attr: { value: function () { return this.row.title; } }, classList: ["uNameTxt"] },
                            {
                              type: "image",
                              attr: { src: function () { return this.row.badgeIcon; } },
                              shown: function () { return !!this.row.badgeIcon; },
                              classList: ["badgeIc12"]
                            }
                          ]
                        },
                        { type: "text", attr: { value: function () { return this.row.sub; } }, classList: ["rowSub"] }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
                  ]
                }
              ]
            },
            SP.makeBottomLoaderItem(),
            SP.makeEndItem()
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.showFollowModal; },
          classList: ["pbgMask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["fmBox"],
              children: [
                { type: "text", attr: { value: function () { return (this.author && this.author.isMutual) ? "互相关注管理" : "关注关系管理"; } }, classList: ["pbgTitle"] },
                { type: "text", attr: { value: function () { return "对象：" + ((this.author && this.author.nickname) || ""); } }, classList: ["fmSub"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["fmOptBtn"],
                  events: { click: function () { this.doUnfollowOnly(); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/close.png" }, classList: ["fmOptIc"] },
                    { type: "text", attr: { value: "取消关注" }, classList: ["fmOptTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["fmOptBtn", "fmOptDanger"],
                  events: { click: function () { this.doBlockAndUnfollow(); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/shield.png" }, classList: ["fmOptIc"] },
                    { type: "text", attr: { value: "拉入黑名单并取消关注" }, classList: ["fmOptDangerTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["pbgBtn", "pbgBtnCancel"],
                  events: { click: function () { this.showFollowModal = false; } },
                  children: [{ type: "text", attr: { value: "返回" }, classList: ["pbgBtnTxt"] }]
                }
              ]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.showPbgModal; },
          classList: ["pbgMask"],
          children: [
            {
              type: "list",
              attr: {},
              classList: ["pbgScroll"],
              children: [
                {
                  type: "list-item",
                  attr: { type: "pbgc" },
                  classList: ["pbgWrap"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["pbgBox"],
                      children: [
                        { type: "text", attr: { value: "个人中心背景库（新增/切换）" }, classList: ["pbgTitle"] },
                        { type: "text", attr: { value: "1. 永久保留系统原版背景，所有新增背景独立存于本地背景库，随时切换不丢原图；\n2. 自动将相册/拍照图片转码为 320×360 同规格真 PNG（不公开至大厅），彻底防黑屏防卡顿；\n3. 注：系统个人中心内“权益背景”受手表云端接口校验，自定义多套背景请在 Tovi 背景库自由新增与切换。" }, classList: ["pbgDesc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgBtn", "pbgBtnPri"],
                          events: { click: function () { this.pickLocalPersonalBg("album"); } },
                          children: [{ type: "text", attr: { value: "+ 新增背景（手表相册）" }, classList: ["pbgBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgBtn", "pbgBtnSec"],
                          events: { click: function () { this.pickLocalPersonalBg("camera"); } },
                          children: [{ type: "text", attr: { value: "+ 新增背景（立即拍照）" }, classList: ["pbgBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgLibCard"],
                          children: [
                            { type: "text", attr: { value: "官方原版背景（永久保留）" }, classList: ["pbgLibName"] },
                            {
                              type: "div",
                              attr: {},
                              classList: function () { return ["pbgLibAct", this.pbgActiveId === "official" ? "pbgLibActOn" : "pbgLibActOff"]; },
                              events: { click: function () { this.handleRestorePersonalBg(); } },
                              children: [{ type: "text", attr: { value: function () { return this.pbgActiveId === "official" ? "使用中" : "切换原版"; } }, classList: ["pbgLibActTxt"] }]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                },
                {
                  type: "list-item",
                  attr: { type: "pbgitem" },
                  repeat: { exp: function () { return this.pbgItems; }, value: "pb" },
                  classList: ["pbgItemWrap"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["pbgLibCard", "pbgLibCardOut"],
                      children: [
                        { type: "image", attr: { src: function () { return this.pb.uri; } }, classList: ["pbgLibThumb"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgLibMeta"],
                          children: [
                            { type: "text", attr: { value: function () { return this.pb.name; } }, classList: ["pbgLibName"] },
                            {
                              type: "div",
                              attr: {},
                              classList: ["pbgLibBtns"],
                              children: [
                                {
                                  type: "div",
                                  attr: {},
                                  classList: function () { return ["pbgLibAct", this.pb.active ? "pbgLibActOn" : "pbgLibActOff"]; },
                                  events: { click: function () { this.handleApplyPbgItem(this.pb); } },
                                  children: [{ type: "text", attr: { value: function () { return this.pb.active ? "使用中" : "应用"; } }, classList: ["pbgLibActTxt"] }]
                                },
                                {
                                  type: "div",
                                  attr: {},
                                  classList: ["pbgLibDel"],
                                  events: { click: function () { this.handleDeletePbgItem(this.pb); } },
                                  children: [{ type: "text", attr: { value: "删" }, classList: ["pbgLibActTxt"] }]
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
                  attr: { type: "pbgfoot" },
                  classList: ["pbgItemWrap"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["pbgBtn", "pbgBtnCancel"],
                      events: { click: function () { this.showPbgModal = false; } },
                      children: [{ type: "text", attr: { value: "关闭" }, classList: ["pbgBtnTxt"] }]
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
      ".ic16r": { width: "16px", height: "16px" },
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
      ".section": {
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        marginBottom: "8px"
      },
      ".heroCard": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        borderRadius: "18px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "12px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".coverBanner": {
        width: "208px",
        height: "82px",
        borderRadius: "14px",
        marginBottom: "6px"
      },
      ".coverBg": {
        width: "208px",
        height: "82px",
        borderRadius: "14px"
      },
      ".covDef": { backgroundColor: TS.COLORS.surfaceHigh },
      ".covSunset": { backgroundColor: "#5C2228" },
      ".covAurora": { backgroundColor: "#0E3C42" },
      ".covMidnight": { backgroundColor: "#142648" },
      ".covSakura": { backgroundColor: "#522244" },
      ".covForest": { backgroundColor: "#113D2B" },
      ".covOfficial": { backgroundColor: "#4A2210" },
      ".covSafety": { backgroundColor: "#0F2D4E" },
      ".covSuspended": { backgroundColor: "#222429" },
      ".coverImg": {
        width: "208px",
        height: "82px",
        borderRadius: "14px",
        objectFit: "cover"
      },
      ".coverCenter": {
        width: "208px",
        height: "88px",
        borderRadius: "14px",
        backgroundColor: "rgba(0,0,0,0.28)",
        justifyContent: "center",
        alignItems: "center"
      },
      ".avStack": {
        width: "76px",
        height: "76px"
      },
      ".avPad": {
        width: "76px",
        height: "76px",
        justifyContent: "center",
        alignItems: "center"
      },
      ".avatar": {
        width: "54px",
        height: "54px",
        borderRadius: "27px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".avFrame": {
        width: "76px",
        height: "76px",
        objectFit: "contain"
      },
      ".emBox": { flexDirection: "column", alignItems: "center", width: "206px", marginTop: "4px" },
      ".emLines": { flexDirection: "column", alignItems: "center", width: "206px" },
      ".emLine": { flexDirection: "row", alignItems: "center", justifyContent: "center", width: "206px", height: "20px", marginTop: "2px" },
      ".emTxt": { height: "18px", fontSize: "13px", color: TS.COLORS.onSurfaceVariant, lines: 1 },
      ".em16": { width: "16px", height: "16px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
      ".selfOpBtnWide": { width: "204px", height: "28px", borderRadius: "14px", backgroundColor: "#1F2432", alignItems: "center", justifyContent: "center" },
      ".heroName": {
        width: "204px",
        fontSize: "18px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textAlign: "center",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".heroNameMq": {
        width: "204px",
        height: "26px",
        fontSize: "18px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".hTitleMq": {
        width: "136px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".badgePill": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        paddingLeft: "9px",
        paddingRight: "11px",
        height: "26px",
        borderRadius: "13px",
        marginTop: "6px"
      },
      ".badgePillIc": {
        width: "15px",
        height: "15px",
        marginRight: "5px"
      },
      ".uNameRow": {
        flexDirection: "row",
        alignItems: "center",
        width: "146px",
        height: "22px"
      },
      ".uNameTxt": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".badgeIc12": {
        width: "14px",
        height: "14px",
        marginLeft: "4px"
      },
      ".badgeBg1": { backgroundColor: "#3B1F0A" },
      ".badgeBg2": { backgroundColor: "#102C48" },
      ".badgeBg3": { backgroundColor: "#1B3B2B" },
      ".badgeBg4": { backgroundColor: "#381B3E" },
      ".badgeTxt": { fontSize: "13px", fontWeight: "bold", textAlign: "center" },
      ".badgeFg1": { color: "#FFD54F" },
      ".badgeFg2": { color: "#64B5F6" },
      ".badgeFg3": { color: "#81C784" },
      ".badgeFg4": { color: "#E1BEE7" },
      ".perkLine": {
        width: "206px",
        fontSize: "11px",
        color: "#FFD54F",
        textAlign: "center",
        marginTop: "4px"
      },
      ".muteWarnLine": {
        width: "206px",
        fontSize: "11px",
        fontWeight: "bold",
        color: "#FF8A80",
        textAlign: "center",
        marginTop: "4px"
      },
      ".heroBio": {
        width: "204px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "center",
        marginTop: "4px"
      },
      ".heroStats": {
        width: "208px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.teal,
        textAlign: "center",
        marginTop: "6px"
      },
      ".heroStatsMuted": {
        color: TS.COLORS.onSurfaceVariant
      },
      ".susBlankCard": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        paddingTop: "22px",
        paddingBottom: "24px",
        paddingLeft: "14px",
        paddingRight: "14px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card
      },
      ".susIconRing": {
        width: "38px",
        height: "38px",
        borderRadius: "19px",
        backgroundColor: "#262830",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: "10px"
      },
      ".susIconMark": {
        width: "38px",
        fontSize: "20px",
        fontWeight: "bold",
        color: "#9A9AA2",
        textAlign: "center"
      },
      ".susBlankTitle": {
        width: "200px",
        fontSize: "14px",
        fontWeight: "bold",
        color: "#E5E5EA",
        textAlign: "center",
        lineHeight: "20px"
      },
      ".susBlankSub": {
        width: "200px",
        fontSize: "12px",
        color: "#9A9AA2",
        textAlign: "center",
        marginTop: "4px"
      },
      ".followActRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "204px",
        height: "36px",
        marginTop: "8px"
      },
      ".followBtnHalf": {
        justifyContent: "center",
        alignItems: "center",
        width: "110px",
        height: "36px",
        borderRadius: "18px",
        "opacity:active": "0.7"
      },
      ".followMutual": { backgroundColor: "#14352A", borderWidth: "1px", borderColor: "#22C55E" },
      ".followBlocked": { backgroundColor: "#3D181A", borderWidth: "1px", borderColor: "#EF4444" },
      ".followTxtMutual": { color: "#4ADE80" },
      ".followTxtBlocked": { color: "#FCA5A5" },
      ".pmBtnHalf": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "86px",
        height: "36px",
        borderRadius: "18px",
        backgroundColor: "#1D2A44",
        borderWidth: "1px",
        borderColor: "#3B82F6",
        "opacity:active": "0.7"
      },
      ".pmBtnIc": { width: "14px", height: "14px", marginRight: "4px" },
      ".pmBtnTxt": { fontSize: "13px", fontWeight: "bold", color: "#93C5FD" },
      ".fmBox": {
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "218px",
        borderRadius: "18px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "14px",
        paddingBottom: "14px",
        paddingLeft: "10px",
        paddingRight: "10px",
        borderWidth: "1px",
        borderColor: TS.COLORS.outline
      },
      ".fmSub": { fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginBottom: "8px", lines: 1, textOverflow: "ellipsis" },
      ".fmOptBtn": {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        width: "198px",
        height: "40px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.surfaceHigh,
        marginTop: "6px",
        "opacity:active": "0.75"
      },
      ".fmOptDanger": { backgroundColor: "#3D1418", borderWidth: "1px", borderColor: "#EF4444" },
      ".fmOptIc": { width: "16px", height: "16px", marginRight: "6px" },
      ".fmOptTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".fmOptDangerTxt": { fontSize: "13px", fontWeight: "bold", color: "#FCA5A5" },
      ".followBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "196px",
        height: "36px",
        borderRadius: "18px",
        marginTop: "8px",
        "opacity:active": "0.7"
      },
      ".followOff": { backgroundColor: TS.COLORS.primary },
      ".followOn": { backgroundColor: TS.COLORS.surfaceHigh },
      ".followTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".followTxtOff": { color: TS.COLORS.onPrimary },
      ".followTxtOn": { color: TS.COLORS.primary },
      ".tabRow": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "34px"
      },
      ".tabChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "72px",
        height: "30px",
        borderRadius: "15px",
        marginLeft: "2px",
        marginRight: "2px",
        "opacity:active": "0.7"
      },
      ".tabChipOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".tabChipOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".tabTxt": {
        width: "68px",
        height: "22px",
        fontSize: "13px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".tabTxtOn": { color: TS.COLORS.primary },
      ".tabTxtOff": { color: TS.COLORS.onSurfaceBody },
      ".rowCard": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "68px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "8px",
        paddingRight: "8px",
        "opacity:active": "0.7"
      },
      ".thumb": {
        width: "46px",
        height: "46px",
        borderRadius: "12px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".uAvatar": {
        width: "44px",
        height: "44px",
        borderRadius: "22px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".metaCol": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "144px",
        height: "52px",
        paddingLeft: "8px"
      },
      ".rowTitle": {
        width: "138px",
        height: "24px",
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        lines: 1,
        textOverflow: "ellipsis"
      },
      ".rowTitleMq": {
        width: "138px",
        height: "24px",
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".fsTStd": { fontSize: "15px" },
      ".fsTLg": { fontSize: "17px" },
      ".fsTXl": { fontSize: "19px" },
      ".rowSub": {
        width: "138px",
        height: "20px",
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "2px"
      },
      ".rowSubMq": {
        width: "138px",
        height: "20px",
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "2px"
      },
      ".emptyCard": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "72px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card
      },
      ".emptyTxt": {
        width: "204px",
        height: "24px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "center"
      },
      ".lvRow": {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginTop: "4px"
      },
      ".lvImg": { width: "45px", height: "18px", marginRight: "6px" },
      ".creditPillRow": { flexDirection: "row", alignItems: "center", justifyContent: "center", width: "204px", height: "30px", borderRadius: "15px", backgroundColor: "#2B1D17", marginTop: "6px" },
      ".creditPillIc": { width: "16px", height: "16px", marginRight: "6px" },
      ".creditPillTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFCC80" },
      ".joinedTxt": { fontSize: "12px", color: TS.COLORS.onSurfaceVariant },
      ".selfOpsRow": {
        width: "204px",
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: "8px"
      },
      ".selfOpBtn": {
        width: "64px",
        height: "28px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.surfaceDim,
        alignItems: "center",
        justifyContent: "center"
      },
      ".selfOpAccent": { backgroundColor: TS.COLORS.primary },
      ".selfOpTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      ".pbgEntryBtn": {
        width: "204px",
        height: "30px",
        borderRadius: "15px",
        backgroundColor: "#1B2A38",
        justifyContent: "center",
        alignItems: "center",
        marginTop: "6px",
        "opacity:active": "0.7"
      },
      ".pbgEntryTxt": { fontSize: "11px", fontWeight: "bold", color: "#7DD3FC" },
      ".opBanner": {
        width: "204px",
        borderRadius: "10px",
        paddingLeft: "8px",
        paddingRight: "8px",
        paddingTop: "6px",
        paddingBottom: "6px",
        marginTop: "6px",
        alignItems: "center",
        justifyContent: "center"
      },
      ".opBannerBusy": { backgroundColor: "#1E3A5F", borderWidth: "1px", borderColor: "#3B82F6" },
      ".opBannerOk": { backgroundColor: "#14532D", borderWidth: "1px", borderColor: "#22C55E" },
      ".opBannerErr": { backgroundColor: "#450A0A", borderWidth: "1px", borderColor: "#EF4444" },
      ".opBannerTxt": { fontSize: "12px", color: "#FFFFFF", textAlign: "center" },
      ".pbgMask": {
        position: "fixed",
        left: "0px",
        top: "0px",
        width: "240px",
        height: "240px",
        backgroundColor: "rgba(0,0,0,0.88)",
        justifyContent: "center",
        alignItems: "center"
      },
      ".pbgScroll": { width: "240px", height: "240px" },
      ".pbgWrap": { width: "240px", justifyContent: "center", alignItems: "center", paddingTop: "10px", paddingBottom: "14px" },
      ".pbgBox": {
        width: "220px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        borderWidth: "1px",
        borderColor: TS.COLORS.outline,
        paddingTop: "12px",
        paddingBottom: "12px",
        paddingLeft: "10px",
        paddingRight: "10px",
        flexDirection: "column",
        alignItems: "center"
      },
      ".pbgTitle": { width: "200px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.secondary, textAlign: "center", marginBottom: "6px" },
      ".pbgDesc": { width: "200px", fontSize: "12px", lineHeight: "17px", color: TS.COLORS.onSurfaceBody, marginBottom: "8px" },
      ".pbgBtn": { width: "198px", height: "34px", borderRadius: "17px", justifyContent: "center", alignItems: "center", marginTop: "6px", "opacity:active": "0.75" },
      ".pbgBtnPri": { backgroundColor: TS.COLORS.primary },
      ".pbgBtnSec": { backgroundColor: "#14532D" },
      ".pbgBtnMute": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pbgBtnCancel": { backgroundColor: "#262830" },
      ".pbgBtnTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".pbgLibCard": { width: "198px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: TS.COLORS.surfaceHigh, borderRadius: "12px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", paddingBottom: "6px", marginTop: "6px" },
      ".pbgItemWrap": { width: "240px", justifyContent: "center", alignItems: "center", paddingTop: "2px", paddingBottom: "6px" },
      ".pbgLibCardOut": { width: "220px", borderWidth: "1px", borderColor: TS.COLORS.outline },
      ".pbgLibThumb": { width: "36px", height: "40px", borderRadius: "6px", marginRight: "8px", backgroundColor: "#111827" },
      ".pbgLibMeta": { width: "158px", flexDirection: "column", justifyContent: "center" },
      ".pbgLibName": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".pbgLibBtns": { flexDirection: "row", alignItems: "center", marginTop: "4px" },
      ".pbgLibAct": { height: "22px", paddingLeft: "8px", paddingRight: "8px", borderRadius: "11px", alignItems: "center", justifyContent: "center", marginRight: "6px" },
      ".pbgLibActOn": { backgroundColor: "#14532D" },
      ".pbgLibActOff": { backgroundColor: TS.COLORS.primary },
      ".pbgLibDel": { width: "26px", height: "22px", borderRadius: "11px", backgroundColor: "#7F1D1D", alignItems: "center", justifyContent: "center" },
      ".pbgLibActTxt": { fontSize: "11px", fontWeight: "bold", color: "#FFFFFF" },
      ".storeFilterRow": { width: "224px", flexDirection: "row", justifyContent: "space-between" },
      ".sfBtn": { width: "108px", height: "30px", borderRadius: "15px", alignItems: "center", justifyContent: "center" },
      ".sfBtnOn": { backgroundColor: TS.COLORS.primary },
      ".sfBtnOff": { backgroundColor: TS.COLORS.surfaceDim },
      ".sfTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".jumpThemeBtn": { width: "224px", height: "42px", borderRadius: "16px", backgroundColor: TS.COLORS.primaryContainer, alignItems: "center", justifyContent: "center" },
      ".jumpThemeTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onPrimaryContainer },
      ".pagerRow": { width: "224px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: "4px", paddingBottom: "8px" },
      ".pgBtn": { width: "68px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceDim, alignItems: "center", justifyContent: "center" },
      ".pgTxt": { fontSize: "13px", color: TS.COLORS.onSurface },
      ".pgInfo": { fontSize: "13px", color: TS.COLORS.onSurfaceVariant },
      ".dynLoadItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "36px" },
      ".dynAnim": { width: "22px", height: "22px", marginRight: "6px" },
      ".dynTxt": { fontSize: "12px", color: "#9A9AA2" },
      ".dynEndItem": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "28px", marginBottom: "6px" },
      ".dynEndTxt": { fontSize: "11px", color: "#6E707A", textAlign: "center" },
      "@MEDIA": [
        {
          condition: "screen and (width: 320)",
          ".page": { height: "270px" },
          ".scroll": { height: "228px" }
        },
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
          token: "",
          name: "",
          tab: "",
          targetToken: "OFFICIAL",
          fallbackName: "",
          author: null,
          isSuspended: false,
          heroAvatar: "/common/img/ic/person.png",
          heroCoverUrl: "",
          coverBgCls: "covDef",
          avatarFramePath: "",
          bioText: "Tovi Play 创作者",
          myCreditBalance: 0,
          bioHasEm: false,
          bioEmRows: [],
          frameProbed: false,
          lvIcon: "",
          joinedText: "",
          badgeIcon: "",
          badgeText: "",
          badgeBgCls: "badgeBg1",
          badgeFgCls: "badgeFg1",
          officialPerkLine: "",
          muteNoticeLine: "",
          statsLine: "加载主页中...",
          activeTab: "works",
          tabsBarRows: [1],
          storeFilterRows: [1],
          workStore: "rpk",
          workPage: 1,
          workTotalPages: 1,
          dynamicMode: false,
          dynTopRows: [],
          dynBotRows: [],
          dynEndRows: [],
          loadingImgs: [],
          rpkCount: 0,
          themeCount: 0,
          showFollowingTab: false,
          showFollowersTab: true,
          tabWorksLbl: "作品 0",
          tabFgLbl: "关注 0",
          tabFrLbl: "粉丝 0",
          works: [],
          relUsers: [],
          relPrivateMsg: "",
          displayRows: [{ kind: "empty", title: "正在加载作品..." }],
          loading: true,
          relLoading: false,
          showPbgModal: false,
          showFollowModal: false,
          followBtnLabel: "+ 关注",
          followBtnCls: "followOff",
          followTxtCls: "followTxtOff",
          pbgActiveId: "official",
          pbgItems: [],
          opMsg: "",
          opTone: "busy",
          fsTitleCls: "fsTStd",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function (params) {
        var self = this;
        self._reqSeq = 0;
        self._pager = SP.createPager({ textOnly: false, staticHeadCount: 0 });
        self._perf = perf.enterPage(true);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        self.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        self.syncFont();
        TS.syncMqPrefs(self, cache);
        bridge.enableSwipeBack();
        var rp = bridge.getRouterParams() || {};
        var tok = (params && params.token) || rp.token || self.token || "OFFICIAL";
        var nm = (params && params.name) || rp.name || self.name || "";
        var tab = (params && params.tab) || rp.tab || self.tab || "works";
        self.fallbackName = String(nm || "");
        self.activeTab = (tab === "following" || tab === "followers") ? tab : "works";
        self.heroAvatar = (tok === "OFFICIAL") ? "/common/img/icon.png" : "/common/img/ic/person.png";
        SP.readListPrefs(cache, function (lp) {
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self._lowData = lp.lowData;
          if (!tok || tok === "SELF") {
            cache.getPref("tovi_watch_token", "", function (ownTok) {
              if (ownTok) {
                self.targetToken = ownTok;
                self.heroAvatar = "/common/img/ic/person.png";
                self.reloadAll();
              } else {
                bridge.ensureWatchBinding(false, function (bok, bres) {
                  var regTok = (bok && bres && bres.token) ? String(bres.token) : "";
                  self.targetToken = regTok || "SELF";
                  self.heroAvatar = "/common/img/ic/person.png";
                  if (!regTok) {
                    self.loading = false;
                    self.statsLine = "联网注册手表后即可查看主页";
                    self.displayRows = [{ kind: "empty", title: "请检查网络后点右上角刷新" }];
                    return;
                  }
                  self.reloadAll();
                });
              }
            });
          } else {
            self.targetToken = String(tok);
            self.reloadAll();
          }
        });
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
      },
      onDestroy: function () {
        if (this._perf) this._perf.destroy();
      },
      onShow: function () {
        var self = this;
        self.syncFont();
        SP.readListPrefs(cache, function (lp) {
          var changed = self._listPrefMode && self._listPrefMode !== lp.mode;
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          self._lowData = lp.lowData;
          if (changed && self.targetToken) {
            self.workPage = 1;
            self.reloadAll();
          }
        });
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._nickUpdated) {
          def._nickUpdated = "";
          self.reloadAll();
        }
        if (def && def._composerDone && def._composerDone.mode === "bio") {
          def._composerDone = null;
          self.reloadAll();
        }
        if (def && def._pickerResult && def._pickerResult.key === "pick_headframe") {
          var hfChoice = String(def._pickerResult.value || "");
          def._pickerResult = null;
          var hfBody = hfChoice === "_clear"
            ? { clear: true, mode: "off", source: "off" }
            : (hfChoice === "_official" ? { mode: "official", source: "official" } : { itemId: hfChoice, mode: "manual", source: "manual" });
          api.setHeadframe(hfBody, function (hok, hres, herr) {
            bridge.toast(hok ? ((hres && hres.message) || "头像框已更新") : api.humanError(hres, herr, "头像框设置失败"));
            if (hok) {
              if (hfChoice === "_official") {
                bridge.syncOfficialAvatarFrame(true, function () { self.reloadAll(); });
              } else {
                self.reloadAll();
              }
            }
          });
        }
        if (def && def._pickerResult && def._pickerResult.key === "avatar_src") {
          var srcChoice = String(def._pickerResult.value || "");
          def._pickerResult = null;
          if (srcChoice === "camera") {
            self.takeAvatarPhoto();
            return;
          }
          if (srcChoice === "album") {
            self.pickAvatarNativeAlbum();
            return;
          }
        }
        if (def && def.albumPickResult && def.albumPickResult.uris && def.albumPickResult.uris.length) {
          var pMode = String(def.albumPickResult.mode || "");
          var pUri = String(def.albumPickResult.uris[0] || "");
          def.albumPickResult = null;
          if (!pUri) {
            self.setOpStatus("err", "未获取到所选图片路径");
            return;
          }
          if (pMode === "avatar") {
            self.setOpStatus("busy", "正在上传新头像...");
            setTimeout(function () { self.uploadAvatarFromUri(pUri); }, 280);
          } else if (pMode === "pbg") {
            self.setOpStatus("busy", "正在转码 320×360 PNG 并新增背景...");
            setTimeout(function () {
              bridge.applyPersonalCenterBgFromLocalUri(
                pUri,
                function (stageTxt) { self.setOpStatus("busy", stageTxt); },
                function (ok, msg) {
                  var finalMsg = msg || (ok ? "已新增背景并写入，重进个人中心生效" : "新增个人中心背景失败");
                  api.reportDiag("pbg_local_res", { ok: ok ? 1 : 0, uri: pUri.slice(0, 80), msg: finalMsg.slice(0, 80) });
                  self.setOpStatus(ok ? "ok" : "err", finalMsg);
                  self.refreshPbgLibrary();
                }
              );
            }, 280);
          }
        }
      },
      setOpStatus: function (tone, msg) {
        this.opTone = tone || "busy";
        this.opMsg = String(msg || "");
        if (msg) bridge.toast(msg);
      },
      _extractPickedUri: function (res) {
        if (!res) return "";
        if (typeof res === "string") return res;
        if (res.uri) return String(res.uri);
        if (res.path) return String(res.path);
        if (res.filePath) return String(res.filePath);
        if (res.list && res.list.length && res.list[0] && res.list[0].uri) return String(res.list[0].uri);
        return "";
      },
      uploadAvatarFromUri: function (uri) {
        var self = this;
        if (!uri) {
          self.setOpStatus("err", "头像图片路径为空");
          return;
        }
        self.setOpStatus("busy", "正在上传新头像...");
        api.uploadFileNative("/api/v1/profile/avatar", uri, "", {}, function (nupOk, nres, nerr) {
          if (nupOk && nres && nres.ok) {
            api.reportDiag("avatar_up_ok", { mode: "native", uri: uri.slice(0, 64) });
            self.setOpStatus("ok", "头像已更新成功");
            self.reloadAll();
            return;
          }
          self.setOpStatus("busy", "原生直传受限，切换分片上传...");
          miniZip.streamFileChunks(
            uri,
            49152,
            function (b64, isFirst, sent, doneCb) {
              api.uploadAvatarChunk({ data: b64, reset: isFirst, finish: false }, function (cok, cres, cerr) {
                if (cok && cres && cres.ok) doneCb(null);
                else doneCb((cres && cres.error) || cerr || "分片上传失败");
              });
            },
            function (serr) {
              if (serr) {
                var e1 = "头像上传失败: " + String(serr);
                api.reportDiag("avatar_up_fail", { mode: "chunk", uri: uri.slice(0, 64), err: String(serr).slice(0, 80), nerr: String(nerr || "").slice(0, 60) });
                self.setOpStatus("err", e1);
                return;
              }
              api.uploadAvatarChunk({ finish: true }, function (fok, fres, ferr) {
                if (!fok || !fres || !fres.ok) {
                  var e2 = "头像上传失败: " + String((fres && fres.error) || ferr || nerr || "");
                  api.reportDiag("avatar_up_fail", { mode: "finish", err: e2.slice(0, 80) });
                  self.setOpStatus("err", e2);
                  return;
                }
                api.reportDiag("avatar_up_ok", { mode: "chunk", uri: uri.slice(0, 64) });
                self.setOpStatus("ok", "头像已更新成功");
                self.reloadAll();
              });
            }
          );
        });
      },
      pickAvatarNativeAlbum: function () {
        var self = this;
        // 100% aligned with official 个人中心_1.4.2.rpk:
        // On 1070+ firmware where system.space.openAlbumList exists, open our space-backed album directly.
        // Calling system.media.pickImage on 1070+ triggers a firmware "数据同步中" loop & never returns a usable URI!
        if (spaceMod && spaceMod.openAlbumList) {
          bridge.navPush("album", { mode: "avatar", maxCount: "1" });
          return;
        }
        if (mediaMod && mediaMod.pickImage) {
          var t0 = Date.now();
          try {
            mediaMod.pickImage({
              cancelText: "取消",
              okText: "确定",
              success: function (res) {
                var u = self._extractPickedUri(res);
                if (!u) {
                  self.setOpStatus("err", "系统未返回图片路径，请重试");
                  return;
                }
                setTimeout(function () { self.uploadAvatarFromUri(u); }, 260);
              },
              fail: function (err, code) {
                if (Date.now() - t0 < 500) {
                  self.setOpStatus("err", "系统选图受限(" + String(code || err || "无权限") + ")，请在手表权限开启媒体影音");
                } else {
                  self.setOpStatus("err", "已取消选图");
                }
              }
            });
            return;
          } catch (e) {}
        }
        self.setOpStatus("err", "当前机型固件不支持相册接口");
      },
      takeAvatarPhoto: function () {
        var self = this;
        if (!mediaMod || !mediaMod.takePhoto) {
          bridge.toast("本机型不支持拍照接口，已打开相册");
          self.pickAvatarNativeAlbum();
          return;
        }
        var t0 = Date.now();
        try {
          mediaMod.takePhoto({
            cancelText: "取消",
            okText: "完成",
            success: function (res) {
              var u = self._extractPickedUri(res);
              if (!u) {
                self.setOpStatus("err", "未获取到拍照图片路径");
                return;
              }
              setTimeout(function () { self.uploadAvatarFromUri(u); }, 260);
            },
            fail: function (err, code) {
              if (Date.now() - t0 < 500) {
                self.setOpStatus("err", "系统拒绝拍照(" + String(code || err || "无权限") + ")，请在权限开启拍照");
              } else {
                self.setOpStatus("err", "已取消拍照");
              }
            }
          });
        } catch (e) {
          bridge.toast("调起相机失败，已切至相册");
          self.pickAvatarNativeAlbum();
        }
      },
      handleEditAvatar: function () {
        this.opMsg = "";
        this.pickAvatarNativeAlbum();
      },
      refreshPbgLibrary: function () {
        var self = this;
        if (!bridge.listPersonalBgLibrary) return;
        bridge.listPersonalBgLibrary(function (lib) {
          self.pbgActiveId = (lib && lib.activeId) ? String(lib.activeId) : "official";
          self.pbgItems = (lib && lib.items) ? lib.items : [];
        });
      },
      openPersonalBgModal: function () {
        this.refreshPbgLibrary();
        this.showPbgModal = true;
      },
      handleApplyPbgItem: function (pb) {
        var self = this;
        if (!pb || !pb.id) return;
        self.showPbgModal = false;
        self.setOpStatus("busy", "正在切换个人中心背景...");
        bridge.applyPersonalBgById(pb.id, function (ok, msg) {
          self.setOpStatus(ok ? "ok" : "err", msg || (ok ? "切换成功" : "切换失败"));
          self.refreshPbgLibrary();
        });
      },
      handleDeletePbgItem: function (pb) {
        var self = this;
        if (!pb || !pb.id) return;
        bridge.deletePersonalBgById(pb.id, function (ok, msg) {
          bridge.toast(msg || (ok ? "已删除" : "删除失败"));
          self.refreshPbgLibrary();
        });
      },
      pickLocalPersonalBg: function (mode) {
        var self = this;
        self.showPbgModal = false;
        self.opMsg = "";
        function applyPicked(uri) {
          if (!uri) {
            self.setOpStatus("err", "未获取到所选图片路径");
            return;
          }
          self.setOpStatus("busy", "正在转码 320×360 PNG 并新增背景...");
          setTimeout(function () {
            bridge.applyPersonalCenterBgFromLocalUri(
              uri,
              function (stageTxt) { self.setOpStatus("busy", stageTxt); },
              function (ok, msg) {
                var finalMsg = msg || (ok ? "已新增背景并写入，重进个人中心生效" : "新增个人中心背景失败");
                api.reportDiag("pbg_local_res", { ok: ok ? 1 : 0, uri: String(uri).slice(0, 80), msg: finalMsg.slice(0, 80) });
                self.setOpStatus(ok ? "ok" : "err", finalMsg);
                self.refreshPbgLibrary();
              }
            );
          }, 260);
        }
        if (mode === "camera") {
          if (!mediaMod || !mediaMod.takePhoto) {
            self.setOpStatus("err", "本机型不支持拍照接口");
            return;
          }
          var tc = Date.now();
          try {
            mediaMod.takePhoto({
              cancelText: "取消",
              okText: "完成",
              success: function (res) { applyPicked(self._extractPickedUri(res)); },
              fail: function (err, code) {
                if (Date.now() - tc < 500) {
                  self.setOpStatus("err", "系统拒绝拍照(" + String(code || err || "无权限") + ")，请在权限开启拍照");
                } else {
                  self.setOpStatus("err", "已取消拍照");
                }
              }
            });
          } catch (e) { self.setOpStatus("err", "调起相机失败"); }
          return;
        }
        // 100% aligned with official 个人中心_1.4.2.rpk: prefer system.space.openAlbumList on 1070+ watches!
        if (spaceMod && spaceMod.openAlbumList) {
          bridge.navPush("album", { mode: "pbg", maxCount: "1" });
          return;
        }
        if (mediaMod && mediaMod.pickImage) {
          var ta = Date.now();
          try {
            mediaMod.pickImage({
              cancelText: "取消",
              okText: "确定",
              success: function (res) { applyPicked(self._extractPickedUri(res)); },
              fail: function (err, code) {
                if (Date.now() - ta < 500) {
                  self.setOpStatus("err", "系统选图受限(" + String(code || err || "无权限") + ")，请在权限开启媒体影音");
                } else {
                  self.setOpStatus("err", "已取消选图");
                }
              }
            });
            return;
          } catch (e2) {}
        }
        self.setOpStatus("err", "本机型不支持相册选图接口");
      },
      handleRestorePersonalBg: function () {
        var self = this;
        self.showPbgModal = false;
        bridge.restorePersonalCenterBg(function (ok, msg) {
          self.setOpStatus(ok ? "ok" : "err", msg || (ok ? "已恢复官方原版默认背景" : "恢复失败"));
          self.refreshPbgLibrary();
        });
      },
      probeNativeAvatarFrame: function () {
        var self = this;
        if (self.frameProbed) return;
        self.frameProbed = true;
        if (!xtcMod || !xtcMod.getAvatarFrame) return;
        cache.getPref("tovi_device_id", "", function (devId) {
          try {
            xtcMod.getAvatarFrame({
              watchId: String(devId || ""),
              success: function (res) {
                var fp = res && res.path ? String(res.path) : "";
                if (fp && fp.length > 3) {
                  self.avatarFramePath = fp;
                }
              },
              fail: function () {}
            });
          } catch (e) {}
        });
      },
      syncFont: function () {
        var self = this;
        cache.getPref("tovi_font_scale", "0", function (fs) {
          var s = String(fs || "0");
          self.fsTitleCls = s === "2" ? "fsTXl" : (s === "1" ? "fsTLg" : "fsTStd");
        });
      },
      handleEditNickname: function () {
        var cur = (this.author && this.author.nickname) ? String(this.author.nickname) : "";
        bridge.navPush("nickedit", { cur: cur });
      },
      handleEditBio: function () {
        var cur = (this.author && this.author.bio) ? String(this.author.bio) : "";
        var cPayload = { mode: "bio", cur: cur };
        try {
          if (this.$app && this.$app.$def && this.$app.$def.data) {
            this.$app.$def.data._composerPayload = cPayload;
          }
        } catch (e0) {}
        bridge.navPush("composer", cPayload);
      },
      openHeadframePicker: function () {
        var self = this;
        var curMode = (self.author && self.author.headframeMode) ? String(self.author.headframeMode) : "official";
        var curId = curMode === "off" ? "_clear" : (curMode === "official" ? "_official" : String((self.author && self.author.headframeId) || "_official"));
        bridge.toast("正在读取头像框列表...");
        api.getHeadframes(function (ok, res) {
          var list = (ok && res && res.items) ? res.items : [];
          var opts = [
            { id: "_official", label: "手表系统默认头像框", desc: "默认模式：自动同步手表系统头像框至全站", tag: "默认" },
            { id: "_clear", label: "关闭头像框显示", desc: "关闭全站头像框且不再自动同步", tag: "" }
          ];
          for (var i = 0; i < list.length && i < 24; i++) {
            opts.push({ id: String(list[i].id), label: String(list[i].name || "头像框"), desc: "全站主页/评论区/消息中心展示", tag: "" });
          }
          var def = self.$app && self.$app.$def && self.$app.$def.data;
          if (def) {
            def._pickerCtx = {
              key: "pick_headframe",
              title: "佩戴全站头像框",
              sub: "所有人在手表和官网都能看到你的头像框",
              current: curId,
              options: opts
            };
          }
          bridge.navPush("picker", { key: "pick_headframe" });
        });
      },
      rebuildDisplayRows: function () {
        var out = [];
        var i;
        if (this.isSuspended) {
          out.push({
            kind: "suspended",
            title: (this.author && this.author.suspendedHint) ? String(this.author.suspendedHint) : "该账号因违反社区规定已被封禁",
            sub: "相关作品与动态已隐藏"
          });
          this.displayRows = out;
          return;
        }
        if (this.activeTab === "works") {
          if (this.works && this.works.length > 0) {
            for (i = 0; i < this.works.length; i++) {
              out.push(this.works[i]);
            }
            if (!this.dynamicMode && this.workTotalPages > 1) {
              out.push({ kind: "pager", title: this.workPage + " / " + this.workTotalPages + " 页" });
            }
          } else if (!this.loading && this.workStore === "rpk" && this.themeCount > 0) {
            out.push({ kind: "jump_theme", title: "暂无应用 · 查看 Ta 的 " + this.themeCount + " 个主题" });
          } else {
            out.push({ kind: "empty", title: this.loading ? "正在加载作品..." : (this.workStore === "rpk" ? "暂无已上架 RPK 应用" : "该作者暂无公开主题") });
          }
        } else {
          if (this.relPrivateMsg) {
            out.push({ kind: "empty", title: this.relPrivateMsg });
          } else if (this.relUsers && this.relUsers.length > 0) {
            for (i = 0; i < this.relUsers.length; i++) {
              var ru = this.relUsers[i];
              if (!ru) continue;
              out.push({
                kind: "user",
                token: ru.token,
                nickname: ru.nickname || "创作者",
                thumb: safeAvatar(ru, ru.token),
                title: trimText(ru.nickname || "创作者", 8),
                fullTitle: String(ru.nickname || "创作者"),
                badgeIcon: TS.badgeIconSrc(ru.badge),
                sub: "粉丝 " + Number(ru.followersCount || 0) + (ru.bio ? (" · " + trimText(ru.bio, 9)) : ""),
                fullSub: "粉丝 " + Number(ru.followersCount || 0) + (ru.bio ? (" · " + String(ru.bio)) : ""),
                rawUser: ru
              });
            }
          } else {
            out.push({
              kind: "empty",
              title: this.relLoading ? "正在读取列表..." : (this.activeTab === "following" ? "暂未关注其他作者" : "暂时还没有粉丝")
            });
          }
        }
        this.displayRows = out;
      },
      syncMeta: function () {
        var a = this.author;
        if (!a) {
          this.isSuspended = false;
          this.tabsBarRows = [1];
          this.badgeIcon = "";
          this.badgeText = "";
          this.officialPerkLine = "";
          this.muteNoticeLine = "";
          this.statsLine = this.loading ? "读取资料中..." : "暂无数据";
          this.tabWorksLbl = "作品 0";
          this.tabFgLbl = "关注 0";
          this.tabFrLbl = "粉丝 0";
          this.showFollowingTab = false;
          this.showFollowersTab = true;
          this.rebuildDisplayRows();
          return;
        }
        this.isSuspended = !!(a && a.accountSuspended);
        var wantTabs = !this.isSuspended;
        if (wantTabs !== (this.tabsBarRows.length > 0)) this.tabsBarRows = wantTabs ? [1] : [];
        if (this.isSuspended) {
          this.heroAvatar = "/common/img/ic/person.png";
          this.heroCoverUrl = "";
          this.coverBgCls = "covSuspended";
          this.avatarFramePath = "";
          var susBio = a.bio ? String(a.bio) : "";
          this.bioText = susBio;
          this.bioHasEm = susBio ? emoji.hasEmoji(susBio) : false;
          this.bioEmRows = this.bioHasEm ? emoji.packVisualRows(susBio, 22, 4) : [];
          this.lvIcon = "";
          this.joinedText = "";
          this.badgeIcon = "";
          this.badgeText = "";
          this.officialPerkLine = "";
          this.muteNoticeLine = "";
          this.showFollowingTab = false;
          this.showFollowersTab = false;
          this.storeFilterRows = [];
          this.statsLine = "作品 0 · 获赞 0 · 粉丝 0";
          this.tabWorksLbl = "作品 0";
          this.tabFgLbl = "关注 0";
          this.tabFrLbl = "粉丝 0";
          this.rebuildDisplayRows();
          return;
        }
        var tokKey = (a.token === "OFFICIAL" || this.targetToken === "OFFICIAL") ? "OFFICIAL" : ((a.token === "SAFETY_BOT" || this.targetToken === "SAFETY_BOT") ? "SAFETY_BOT" : a.token);
        this.heroAvatar = safeAvatar(a, tokKey);
        var covU = String(a.coverUrl || "");
        this.heroCoverUrl = (covU && covU.indexOf("http") === 0 && covU.indexOf(".svg") < 0) ? covU : "";
        var covP = String(a.coverPreset || (tokKey === "OFFICIAL" ? "official" : (tokKey === "SAFETY_BOT" ? "safety" : ""))).toLowerCase();
        var covMap = { sunset: "covSunset", aurora: "covAurora", midnight: "covMidnight", sakura: "covSakura", forest: "covForest", official: "covOfficial", safety: "covSafety" };
        this.coverBgCls = covMap[covP] || "covDef";
        var hfMode = String(a.headframeMode || "official");
        var cloudHf = String(a.headframeUrl || "");
        if (hfMode === "off") {
          this.avatarFramePath = "";
        } else if (cloudHf) {
          this.avatarFramePath = cloudHf;
          if (a.isSelf && hfMode === "official") bridge.syncOfficialAvatarFrame(false);
        } else if (a.isSelf) {
          this.avatarFramePath = "";
          this.probeNativeAvatarFrame();
          bridge.syncOfficialAvatarFrame(false);
        } else {
          this.avatarFramePath = "";
        }
        var rawBio = (a.bio) ? String(a.bio) : (tokKey === "OFFICIAL" ? "Tovi Play 官方团队" : (tokKey === "SAFETY_BOT" ? "AI安全审查与社区风控助手" : "Tovi Play 创作者"));
        this.bioText = rawBio;
        this.bioHasEm = emoji.hasEmoji(rawBio);
        this.bioEmRows = this.bioHasEm ? emoji.packVisualRows(rawBio, 22, 4) : [];
        this.lvIcon = (tokKey !== "OFFICIAL" && tokKey !== "SAFETY_BOT" && a.level) ? TS.lvIconSrc(a.level) : "";
        this.joinedText = (tokKey !== "OFFICIAL" && tokKey !== "SAFETY_BOT" && a.joinedDays) ? ("已陪伴 " + a.joinedDays + " 天") : "";
        var bInfo = a.badge || null;
        if (bInfo && bInfo.tier) {
          var tStr = String(bInfo.tier);
          this.badgeIcon = TS.badgeIconSrc(bInfo);
          this.badgeText = String(bInfo.label || "认证账号");
          this.badgeBgCls = "badgeBg" + (Number(tStr) >= 1 && Number(tStr) <= 4 ? tStr : "1");
          this.badgeFgCls = "badgeFg" + (Number(tStr) >= 1 && Number(tStr) <= 4 ? tStr : "1");
        } else {
          this.badgeIcon = "";
          this.badgeText = "";
        }
        if (tokKey === "OFFICIAL") {
          this.officialPerkLine = "";
        } else if (tokKey === "SAFETY_BOT") {
          this.officialPerkLine = "";
        } else {
          this.officialPerkLine = "";
        }
        var ms = a.muteStatus || null;
        if (a.isSelf && ms && ms.muted) {
          if (ms.remainingText) {
            this.muteNoticeLine = "当前禁言中 · 剩余 " + String(ms.remainingText);
          } else {
            var remSec = Number(ms.remainingSec || 0);
            var remM = Math.max(1, Math.ceil(remSec / 60));
            this.muteNoticeLine = "当前禁言中 · 剩余 " + (remM >= 60 ? (Math.ceil(remM / 60) + "小时") : (remM + "分钟"));
          }
        } else {
          this.muteNoticeLine = "";
        }
        this.showFollowingTab = !!(a.isSelf || a.canViewFollowing);
        this.showFollowersTab = !!(a.isSelf || a.canViewFollowers !== false);
        if (this.activeTab === "following" && !this.showFollowingTab) {
          this.activeTab = "works";
        } else if (this.activeTab === "followers" && !this.showFollowersTab) {
          this.activeTab = "works";
        }
        var wantSf = (this.activeTab === "works");
        if (wantSf !== (this.storeFilterRows.length > 0)) this.storeFilterRows = wantSf ? [1] : [];
        this.statsLine = "作品 " + Number(a.worksCount || 0) + " · 获赞 " + Number(a.totalLikes || 0) + " · 粉丝 " + Number(a.followersCount || 0);
        if (a.isBlockedByMe) {
          this.followBtnLabel = "已拉黑(移出)";
          this.followBtnCls = "followBlocked";
          this.followTxtCls = "followTxtBlocked";
        } else if (a.isMutual) {
          this.followBtnLabel = "互相关注";
          this.followBtnCls = "followMutual";
          this.followTxtCls = "followTxtMutual";
        } else if (a.isFollowing) {
          this.followBtnLabel = "已关注";
          this.followBtnCls = "followOn";
          this.followTxtCls = "followTxtOn";
        } else {
          this.followBtnLabel = "+ 关注";
          this.followBtnCls = "followOff";
          this.followTxtCls = "followTxtOff";
        }
        this.tabWorksLbl = "作品 " + Number(a.worksCount || 0);
        this.tabFgLbl = "关注 " + Number(a.followingCount || 0);
        this.tabFrLbl = "粉丝 " + Number(a.followersCount || 0);
        this.rebuildDisplayRows();
      },
      _mapAuthorWorks: function (rawWorks) {
        var out = [];
        for (var i = 0; i < rawWorks.length; i++) {
          var w = rawWorks[i];
          if (!w) continue;
          var isRpk = w.store === "rpk" || w.category === "rpk";
          var tLabel = isRpk ? ("v" + String(w.versionName || "1.0")) : (TS.TYPE_LABELS[String(w.resType || 9)] || (w.category || "资源"));
          out.push({
            kind: "work",
            isRpk: isRpk,
            id: w.id,
            fullTitle: String(w.name || w.id),
            title: trimText(w.name || w.id, 13),
            thumb: this._lowData ? "/common/img/icon.png" : (w.iconWatchUrl || w.thumbUrl || w.previewUrl || "/common/img/icon.png"),
            sub: tLabel + " · 下载" + Number(w.downloads || 0) + " 赞" + Number(w.likes || 0),
            raw: w
          });
        }
        return out;
      },
      _commitWorkPager: function (st) {
        this.works = st.items || [];
        this.workPage = st.bottomPage || 1;
        this.workTotalPages = st.totalPages || 1;
        var inWorks = this.activeTab === "works" && !this.isSuspended;
        var wantTop = !!(this.dynamicMode && inWorks && st.isTopLoading);
        var wantBot = !!(this.dynamicMode && inWorks && st.isBottomLoading);
        var wantEnd = !!(this.dynamicMode && inWorks && st.isLastPage && !st.isBottomLoading && this.works.length > 0);
        if (wantTop !== (this.dynTopRows.length > 0)) this.dynTopRows = wantTop ? [1] : [];
        if (wantBot !== (this.dynBotRows.length > 0)) this.dynBotRows = wantBot ? [1] : [];
        if (wantEnd !== (this.dynEndRows.length > 0)) this.dynEndRows = wantEnd ? [1] : [];
        this.rebuildDisplayRows();
      },
      onListBottom: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager || self.loading || self.activeTab !== "works" || self.isSuspended) return;
        self._pager.loadNext(function (pg, ps, done) {
          api.getAuthorProfile(self.targetToken, { store: self.workStore, page: pg, pageSize: ps }, function (ok, res) {
            if (ok && res && res.author) done(true, self._mapAuthorWorks(res.works || []), Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0));
            else done(false, [], 1, 0);
          });
        }, function (st) { self._commitWorkPager(st); });
      },
      onListTop: function () {
        var self = this;
        if (!self.dynamicMode || !self._pager || self.loading || self.activeTab !== "works" || self.isSuspended) return;
        self._pager.loadPrev(function (pg, ps, done) {
          api.getAuthorProfile(self.targetToken, { store: self.workStore, page: pg, pageSize: ps }, function (ok, res) {
            if (ok && res && res.author) done(true, self._mapAuthorWorks(res.works || []), Math.max(1, Number(res.totalPages || 1)), Number(res.total || 0));
            else done(false, [], 1, 0);
          });
        }, function (st) { self._commitWorkPager(st); });
      },
      reloadAll: function () {
        var self = this;
        var mySeq = (self._reqSeq || 0) + 1;
        self._reqSeq = mySeq;
        var dom = (self.$element && typeof self.$element === "function") ? self.$element("authorList") : null;
        var wantDyn = (self.activeTab === "works" && !self.isSuspended) ? (self._listPrefMode || "dynamic") : "classic";
        self.dynamicMode = self._pager ? self._pager.bindList(dom, wantDyn, self._antiCrash, self._lowData) : false;
        var ps = self.dynamicMode && self._pager ? self._pager.state.pageSize : 6;
        var pSeq = self._pager ? self._pager.resetToFirstPage(self.workPage) : 0;
        self.loading = true;
        self.dynTopRows = [];
        self.dynBotRows = [];
        self.dynEndRows = [];
        self.syncMeta();
        api.getAuthorProfile(self.targetToken, { store: self.workStore, page: self.workPage, pageSize: ps }, function (ok, res) {
          if (mySeq !== self._reqSeq) return;
          self.loading = false;
          if (ok && res && res.author) {
            self.author = res.author;
            self.rpkCount = Number(res.author.rpkCount || 0);
            self.themeCount = Number(res.author.themeCount !== undefined ? res.author.themeCount : (res.author.worksCount || 0));
            self.workPage = Number(res.page || self.workPage || 1);
            self.workTotalPages = Math.max(1, Number(res.totalPages || 1));
            var out = self._mapAuthorWorks(res.works || []);
            if (res.author.isSelf && self._perf) {
              self._perf.defer(function () {
                api.getCreditsMe(function (okC, dC) {
                  if (okC && dC && dC.ok && dC.credits) self.myCreditBalance = Number(dC.credits.balance || 0);
                });
              }, 240);
            }
            if (self.dynamicMode && self._pager) {
              self.syncMeta();
              self._pager.applyInitialPage(pSeq, self.workPage, out, self.workTotalPages, Number(res.total || out.length), function (st) {
                self._commitWorkPager(st);
              });
            } else {
              self.works = out;
              self.syncMeta();
            }
          } else {
            bridge.toast("作者信息加载失败");
            self.syncMeta();
          }
          if (self.activeTab !== "works") {
            self.loadRelList(self.activeTab);
          }
        });
      },
      switchWorkStore: function (st) {
        if (this.workStore === st && this.workPage === 1) return;
        this.workStore = st === "theme" ? "theme" : "rpk";
        this.workPage = 1;
        this.reloadAll();
      },
      prevWorkPage: function () {
        if (this.dynamicMode) return;
        if (this.workPage <= 1) return;
        this.workPage -= 1;
        this.reloadAll();
      },
      nextWorkPage: function () {
        if (this.dynamicMode) return;
        if (this.workPage >= this.workTotalPages) return;
        this.workPage += 1;
        this.reloadAll();
      },
      switchTab: function (tabId) {
        if (tabId === "following" && !this.showFollowingTab) {
          bridge.toast("创作者未公开关注列表");
          return;
        }
        if (tabId === "followers" && !this.showFollowersTab) {
          bridge.toast("创作者未公开粉丝列表");
          return;
        }
        this.activeTab = tabId;
        this.storeFilterRows = tabId === "works" ? [1] : [];
        this.relPrivateMsg = "";
        var dom = (this.$element && typeof this.$element === "function") ? this.$element("authorList") : null;
        var wantDyn = (tabId === "works" && !this.isSuspended) ? (this._listPrefMode || "dynamic") : "classic";
        this.dynamicMode = this._pager ? this._pager.bindList(dom, wantDyn, this._antiCrash, this._lowData) : false;
        if (!this.dynamicMode) {
          this.dynTopRows = [];
          this.dynBotRows = [];
          this.dynEndRows = [];
        }
        this.syncMeta();
        if (tabId !== "works") {
          this.loadRelList(tabId);
        } else if (this.dynamicMode && this._pager) {
          this._pager.forceRepaint();
        }
      },
      loadRelList: function (kind) {
        var self = this;
        self.relLoading = true;
        self.relPrivateMsg = "";
        self.relUsers = [];
        self.rebuildDisplayRows();
        api.getAuthorList(self.targetToken, kind, function (ok, res, err) {
          self.relLoading = false;
          if (ok && res && res.users) {
            self.relUsers = res.users;
          } else if (err && String(err).indexOf("403") >= 0) {
            self.relPrivateMsg = kind === "following" ? "创作者仅自己可见关注列表" : "创作者已隐藏粉丝列表";
          } else if (res && res.error) {
            self.relPrivateMsg = String(res.error);
          }
          self.rebuildDisplayRows();
        });
      },
      handleToggleFollow: function () {
        var self = this;
        if (!self.author || self.author.isSelf) return;
        if (self.author.isBlockedByMe) {
          api.unblockAuthor(self.author.token, function (ok, res, err) {
            if (ok) {
              self.author.isBlockedByMe = false;
              self.syncMeta();
              bridge.toast("已移出黑名单");
            } else {
              bridge.toast(api.humanError(res, err, "操作失败"));
            }
          });
          return;
        }
        if (self.author.isFollowing || self.author.isMutual) {
          self.showFollowModal = true;
          return;
        }
        api.toggleFollow(self.author.token, function (ok, res, err) {
          if (ok && res) {
            self.author.isFollowing = !!res.following;
            self.author.isMutual = !!res.isMutual;
            self.author.followersCount = Number(res.followersCount || 0);
            self.syncMeta();
            bridge.toast(res.isMutual ? "已互相关注，可自由发私信" : (res.following ? "已关注作者" : "已取消关注"));
          } else {
            bridge.toast(api.humanError(res, err, "操作失败，请先联网绑定"));
          }
        });
      },
      doUnfollowOnly: function () {
        var self = this;
        self.showFollowModal = false;
        if (!self.author) return;
        api.unfollowAuthor(self.author.token, function (ok, res, err) {
          if (ok && res) {
            self.author.isFollowing = false;
            self.author.isMutual = false;
            self.author.followersCount = Number(res.followersCount || 0);
            self.syncMeta();
            bridge.toast("已取消关注");
          } else {
            bridge.toast(api.humanError(res, err, "取消关注失败"));
          }
        });
      },
      doBlockAndUnfollow: function () {
        var self = this;
        self.showFollowModal = false;
        if (!self.author) return;
        api.blockAuthor(self.author.token, function (ok, res, err) {
          if (ok && res) {
            self.author.isFollowing = false;
            self.author.isMutual = false;
            self.author.isBlockedByMe = true;
            self.author.followersCount = Number(res.followersCount || 0);
            self.syncMeta();
            bridge.toast("已拉入黑名单并取消关注");
          } else {
            bridge.toast(api.humanError(res, err, "拉黑失败"));
          }
        });
      },
      handleOpenPm: function () {
        var self = this;
        if (!self.author || self.author.isSelf) return;
        if (self.author.isBlockedByMe) {
          bridge.toast("你已将对方拉黑，请先移出黑名单");
          return;
        }
        api.openPmDm(self.author.token, function (ok, res, err) {
          if (ok && res && res.threadId) {
            bridge.navPush("pmroom", {
              tid: String(res.threadId),
              title: String(self.author.nickname || "私信")
            });
          } else {
            bridge.toast(api.humanError(res, err, "无法打开私信"));
          }
        });
      },
      openWorkDetail: function (wk) {
        if (!wk || !wk.raw) return;
        if (wk.isRpk || wk.raw.store === "rpk" || wk.raw.category === "rpk") {
          bridge.navPush("rpkdetail", { id: wk.raw.id });
          return;
        }
        bridge.navPush("detail", {
          id: wk.raw.id,
          itemJson: JSON.stringify(wk.raw)
        });
      },
      openRelAuthor: function (ru) {
        if (!ru || !ru.token) return;
        bridge.navPush("author", {
          token: ru.token,
          name: ru.nickname || ru.token
        });
      }
    }
  };
};
