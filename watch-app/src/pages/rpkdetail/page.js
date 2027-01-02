// Tovi Play Watch RPK App Detail Page (100% Unified with Theme detail/page.js Layout & Proven Threaded Comments Engine + Full-Screen Picker Install)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var rpkInst = toviRequire("rpkInstaller");
  var cmtList = toviRequire("cmtList");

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

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        // Top Header (Identical to Theme detail/page.js)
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
            { type: "text", attr: { value: function () { return this.isLocalOnly ? "本机软件" : "应用详情"; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.handleRefresh(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        // Loading Overlay with 60-Frame Orbital Loader
        {
          type: "div",
          attr: {},
          shown: function () { return this.loading; },
          classList: ["stateBox"],
          children: [
            {
              type: "image-animator",
              attr: { images: function () { return this.loading ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
              classList: ["loadAnim"]
            },
            { type: "text", attr: { value: "正在加载应用详情..." }, classList: ["stateTxt"] }
          ]
        },
        // Error State
        {
          type: "div",
          attr: {},
          shown: function () { return !this.loading && !!this.loadErr; },
          classList: ["stateBox"],
          children: [
            { type: "text", attr: { value: function () { return this.loadErr; } }, classList: ["errTxt"] },
            {
              type: "div",
              attr: {},
              classList: ["retryBtn"],
              events: { click: function () { this.loadAll(); } },
              children: [{ type: "text", attr: { value: "重新加载" }, classList: ["retryTxt"] }]
            }
          ]
        },
        // Main Scrollable List (ZERO shown on list-item - 100% XTC RecyclerView safe!)
        {
          type: "list",
          attr: {},
          shown: function () { return !this.loading && !this.loadErr; },
          classList: ["scroll"],
          children: [
            // 1. Hero Card (Identical Centered Structure to Theme detail/page.js)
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
                      type: "div",
                      attr: {},
                      classList: ["heroTopRow"],
                      children: [
                        {
                          type: "image",
                          attr: { src: function () { return this.iconUrl; } },
                          classList: ["heroImg"],
                          events: {
                            click: function () { if (this.previews.length > 0) this.openGallery(0); },
                            error: function () { this.onIconError(); }
                          }
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["heroInfoCol"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return TS.formatSubtitle(this.appName, 11, this.subMode); } },
                              shown: function () { return !TS.shouldUseMarquee(this.appName, 10, this.mqOn); },
                              classList: function () { return ["heroTitle", this.fsTitleCls]; }
                            },
                            {
                              type: "marquee",
                              attr: {
                                scrollamount: function () { return this.mqScrollAmount; },
                                value: function () { return this.appName; }
                              },
                              shown: function () { return TS.shouldUseMarquee(this.appName, 10, this.mqOn); },
                              classList: function () { return ["heroTitleMq", this.fsTitleCls]; }
                            },
                            {
                              type: "text",
                              attr: { value: function () { return this.metaLine; } },
                              shown: function () { return !TS.shouldUseMarquee(this.metaLine, 12, this.mqOn); },
                              classList: ["heroMeta"]
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.metaLine; } },
                              shown: function () { return TS.shouldUseMarquee(this.metaLine, 12, this.mqOn); },
                              classList: ["heroMetaMq"]
                            },
                            {
                              type: "text",
                              attr: { value: function () { return this.appId ? ("ID: " + this.appId) : ""; } },
                              shown: function () { return !!this.appId; },
                              classList: ["heroMeta"]
                            },
                            {
                              type: "text",
                              attr: { value: function () { return this.stateLine; } },
                              classList: function () { return ["heroState", this.stateCls || "stateBlue"]; }
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly && !!this.authorNameShort; },
                      classList: ["heroAuthorRow"],
                      events: { click: function () { this.openAuthorPage(); } },
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["heroAuthorLeft"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return "发布者: " + this.authorNameShort; } },
                              shown: function () { return !TS.shouldUseMarquee("发布者: " + (this.authorName || this.authorNameShort), 10, this.mqOn); },
                              classList: ["heroAuthorTxt"]
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return "发布者: " + (this.authorName || this.authorNameShort); } },
                              shown: function () { return TS.shouldUseMarquee("发布者: " + (this.authorName || this.authorNameShort), 10, this.mqOn); },
                              classList: ["heroAuthorMq"]
                            },
                            {
                              type: "image",
                              attr: { src: function () { return this.authorBadgeIcon; } },
                              shown: function () { return !!this.authorBadgeIcon; },
                              classList: ["badgeIc13"]
                            }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["heroAuthorRight"],
                          children: [
                            { type: "text", attr: { value: "主页" }, classList: ["heroAuthorLink"] },
                            { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic12Arr"] }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // 2. Full-Width Stacked Actions (Identical to Theme detail/page.js)
            {
              type: "list-item",
              attr: { type: "actions" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["btnCol"],
                  children: [
                    // Direct Launch Button for Installed Apps (Verified NovaManager system.app.start API)
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.isInstalled && !!this.pkgName; },
                      classList: ["primaryBtn", "primaryBtnOk"],
                      events: { click: function () { bridge.launchApp(this.pkgName); } },
                      children: [
                        { type: "text", attr: { value: "立即打开应用" }, classList: ["primaryBtnTxt", "primaryTxtDark"] }
                      ]
                    },
                    // Primary Install / Update / Installed Button (Opens Universal Full-Screen Strategy Picker!)
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly; },
                      classList: function () { return ["primaryBtn", this.primaryBtnCls || "primaryBtnHot"]; },
                      events: { click: function () { this.openMethodPicker(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.primaryBtnText; } },
                          classList: function () { return ["primaryBtnTxt", this.primaryTxtCls || "primaryTxtLight"]; }
                        }
                      ]
                    },
                    // Compact 3-in-1 Social Pill Strip (Like / Favorite / Urge)
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly && !!this.appId; },
                      classList: ["socialRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["socBtn", this.isLiked ? "likeBtnOn" : "likeBtnOff"]; },
                          events: { click: function () { this.handleToggleLike(); } },
                          children: [
                            { type: "image", attr: { src: function () { return this.isLiked ? "/common/img/ic/heart_on.png" : "/common/img/ic/heart_off.png"; } }, classList: ["ic14Btn"] },
                            { type: "text", attr: { value: function () { return String(this.likes || 0); } }, classList: function () { return ["socTxt", this.isLiked ? "likeTxtOn" : "likeTxtOff"]; } }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["socBtn", this.isFav ? "likeBtnOn" : "likeBtnOff"]; },
                          events: { click: function () { this.handleToggleFav(); } },
                          children: [
                            { type: "image", attr: { src: function () { return this.isFav ? "/common/img/ic/star_on.png" : "/common/img/ic/star_off.png"; } }, classList: ["ic14Btn"] },
                            { type: "text", attr: { value: function () { return this.isFav ? "已藏" : "收藏"; } }, classList: function () { return ["socTxt", this.isFav ? "likeTxtOn" : "likeTxtOff"]; } }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["socBtn", "likeBtnOff"],
                          events: { click: function () { this.handleUrgeAuthor(); } },
                          children: [
                            { type: "image", attr: { src: "/common/img/ic/urge.png" }, classList: ["ic14Btn"] },
                            { type: "text", attr: { value: function () { return this.urgeCount > 0 ? ("催" + this.urgeCount) : "催更"; } }, classList: ["socTxt", "likeTxtOff"] }
                          ]
                        }
                      ]
                    },
                    // Compact 5-Star Rating Card
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly && !!this.appId; },
                      classList: ["rateCard"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["rateRow"],
                          children: [
                            { type: "div", attr: {}, classList: ["starTap"], events: { click: function () { this.handleRateStars(1); } }, children: [{ type: "image", attr: { src: function () { return this.myRating >= 1 ? "/common/img/ic/star_on.png" : "/common/img/ic/star_off.png"; } }, classList: ["starIc20"] }] },
                            { type: "div", attr: {}, classList: ["starTap"], events: { click: function () { this.handleRateStars(2); } }, children: [{ type: "image", attr: { src: function () { return this.myRating >= 2 ? "/common/img/ic/star_on.png" : "/common/img/ic/star_off.png"; } }, classList: ["starIc20"] }] },
                            { type: "div", attr: {}, classList: ["starTap"], events: { click: function () { this.handleRateStars(3); } }, children: [{ type: "image", attr: { src: function () { return this.myRating >= 3 ? "/common/img/ic/star_on.png" : "/common/img/ic/star_off.png"; } }, classList: ["starIc20"] }] },
                            { type: "div", attr: {}, classList: ["starTap"], events: { click: function () { this.handleRateStars(4); } }, children: [{ type: "image", attr: { src: function () { return this.myRating >= 4 ? "/common/img/ic/star_on.png" : "/common/img/ic/star_off.png"; } }, classList: ["starIc20"] }] },
                            { type: "div", attr: {}, classList: ["starTap"], events: { click: function () { this.handleRateStars(5); } }, children: [{ type: "image", attr: { src: function () { return this.myRating >= 5 ? "/common/img/ic/star_on.png" : "/common/img/ic/star_off.png"; } }, classList: ["starIc20"] }] }
                          ]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.rateMetaLine; } },
                          classList: ["rateMeta"]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly && !!this.appId && this.historyCount > 0; },
                      classList: ["likeBtn", "likeBtnOff"],
                      events: { click: function () { this.openHistoryPage(); } },
                      children: [
                        { type: "text", attr: { value: function () { return "查看历史版本 (" + this.historyCount + "版)"; } }, classList: ["likeTxtOff"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly && !!this.appId; },
                      classList: ["cfbLinkBtn"],
                      events: { click: function () { this.openCreatorFeedbackPage(); } },
                      children: [
                        { type: "text", attr: { value: "向作者反馈问题/建议" }, classList: ["cfbLinkTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isLocalOnly && !!this.appId; },
                      classList: ["repLinkBtn"],
                      events: { click: function () { this.openReportPage(); } },
                      children: [
                        { type: "text", attr: { value: "举报此应用" }, classList: ["repLinkTxt"] }
                      ]
                    },
                    // Uninstall Button (Exact Theme detail/page.js .delBtn style)
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.isInstalled && !this.isProtected; },
                      classList: ["delBtn"],
                      events: { click: function () { this.showUninstallOverlay = true; } },
                      children: [
                        { type: "text", attr: { value: "从手表卸载此应用" }, classList: ["delBtnTxt"] }
                      ]
                    },
                    // Protected Notice Button
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.isInstalled && this.isProtected; },
                      classList: ["likeBtn", "likeBtnOff"],
                      events: { click: function () { bridge.toast("系统受保护应用或 Tovi Play 自身禁止卸载"); } },
                      children: [
                        { type: "image", attr: { src: "/common/img/ic/shield.png" }, classList: ["ic15Btn"] },
                        { type: "text", attr: { value: "系统受保护 · 禁止卸载" }, classList: ["likeBtnTxt", "likeTxtOff"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // 3. Screenshots Gallery (Conditional via repeat, ZERO shown on list-item!)
            {
              type: "list-item",
              attr: { type: "gallery" },
              repeat: { exp: function () { return this.galleryRows; }, value: "gr" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["descCard"],
                  children: [
                    { type: "text", attr: { value: function () { return "应用截图 (" + (this.shotIndex + 1) + "/" + this.previews.length + " · 点图放大)"; } }, classList: ["cmtTitle"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["shotStage"],
                      events: {
                        touchstart: function (e) { this.onShotTouchStart(e); },
                        touchend: function (e) { this.onShotTouchEnd(e); }
                      },
                      children: [
                        {
                          type: "image",
                          attr: { src: function () { return this.curShotUrl; } },
                          classList: ["shotImg"],
                          events: { click: function () { this.openGallery(this.shotIndex); } }
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["shotNav"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return this.previews.length > 1; },
                          classList: ["shotBtn"],
                          events: { click: function () { this.stepShot(-1); } },
                          children: [{ type: "image", attr: { src: "/common/img/ic/arrow_l.png" }, classList: ["ic16"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["shotOpenBtn"],
                          events: { click: function () { this.openGallery(this.shotIndex); } },
                          children: [
                            { type: "image", attr: { src: "/common/img/ic/zoom.png" }, classList: ["ic14"] },
                            { type: "text", attr: { value: "全屏大图" }, classList: ["shotOpenTxt"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return this.previews.length > 1; },
                          classList: ["shotBtn"],
                          events: { click: function () { this.stepShot(1); } },
                          children: [{ type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16"] }]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // 4. Description & Package Parameters (Exact Theme descCard style)
            {
              type: "list-item",
              attr: { type: "desc" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["descCard"],
                  children: [
                    { type: "text", attr: { value: "应用简介与参数" }, classList: ["secLbl"] },
                    { type: "text", attr: { value: function () { return this.descText; } }, classList: function () { return ["descTxt", this.fsBodyCls]; } },
                    { type: "div", attr: {}, classList: ["infoDiv"] },
                    { type: "text", attr: { value: function () { return "作品作者: " + (this.workAuthorName || "-"); } }, shown: function () { return !this.isLocalOnly && !!this.workAuthorName; }, classList: ["metaLineSub"] },
                    { type: "text", attr: { value: function () { return "发布者: " + (this.authorName || "-"); } }, shown: function () { return !this.isLocalOnly && !!this.authorName; }, classList: ["metaLineSub"] },
                    { type: "text", attr: { value: function () { return "包名: " + this.pkgName; } }, classList: ["tipTxt"] },
                    { type: "text", attr: { value: function () { return "版本: v" + this.verName + (this.sizeLabel !== "-" ? (" · 大小: " + this.sizeLabel) : ""); } }, classList: ["metaLineSub"] },
                    { type: "text", attr: { value: function () { return "更新: " + this.updatedText; } }, shown: function () { return !this.isLocalOnly; }, classList: ["metaLineSub"] },
                    { type: "text", attr: { value: function () { return "权限: " + this.permText; } }, classList: ["metaLineSub"] }
                  ]
                }
              ]
            },
            // 5. Multi-Device Compatibility Feedback (Exact Theme detail/page.js pattern!)
            {
              type: "list-item",
              attr: { type: "feedback" },
              repeat: { exp: function () { return this.feedbackRows; }, value: "fb" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["descCard"],
                  children: [
                    { type: "text", attr: { value: function () { return this.fbSummaryText; } }, classList: ["cmtTitle"] },
                    {
                      type: "text",
                      attr: { value: function () { return this.fbModelsText; } },
                      shown: function () { return !!this.fbModelsText; },
                      classList: ["tipTxt"]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fbRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["fbBtn", this.myFbStatus === "ok" ? "fbOkAct" : "fbOk"]; },
                          events: { click: function () { this.submitFeedback("ok"); } },
                          children: [{ type: "text", attr: { value: "实测可用" }, classList: ["fbBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["fbBtn", this.myFbStatus === "fail" ? "fbBadAct" : "fbBad"]; },
                          events: { click: function () { this.submitFeedback("fail"); } },
                          children: [{ type: "text", attr: { value: "反馈异常" }, classList: ["fbBtnTxt"] }]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // 6. Comments Header (100% Cloned from Theme detail/page.js!)
            {
              type: "list-item",
              attr: { type: "cmtHdr" },
              repeat: { exp: function () { return this.cmtHdrRows; }, value: "chdr" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["cmtHdrCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["cmtTopRow"],
                      children: [
                        { type: "text", attr: { value: function () { return "评论 (" + this.comments.length + ")"; } }, classList: ["cmtTitle"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["cmtAddBtn"],
                          events: { click: function () { this.writeComment(); } },
                          children: [{ type: "text", attr: { value: "写评论" }, classList: ["cmtAddTxt"] }]
                        }
                      ]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.cmtLoading ? "正在读取评论..." : "暂无评论，点右上写一条"; } },
                      shown: function () { return this.comments.length === 0; },
                      classList: ["cmtEmpty"]
                    }
                  ]
                }
              ]
            },
            // 7. Flattened Virtualized Comments List (v5.6.1, ~90% fewer DOM nodes + progressive paging)
            cmtList.makeFlatCmtItemNode(),
            cmtList.makeLoadMoreRootsNode()
          ]
        },
        // In-Page Safe Uninstall Confirm Overlay (Zero Native Dialogs!)
        {
          type: "div",
          attr: {},
          shown: function () { return this.showUninstallOverlay; },
          classList: ["overlay"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["unBox"],
              children: [
                { type: "text", attr: { value: "确认卸载此应用？" }, classList: ["unTitle"] },
                { type: "text", attr: { value: function () { return this.appName + " (" + this.pkgName + ")"; } }, classList: ["unSub"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["unDoBtn"],
                  events: { click: function () { this.confirmUninstall(); } },
                  children: [{ type: "text", attr: { value: function () { return this.uninstalling ? "正在卸载..." : "确认卸载"; } }, classList: ["unDoTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["unCancelBtn"],
                  events: { click: function () { this.showUninstallOverlay = false; } },
                  children: [{ type: "text", attr: { value: "取消" }, classList: ["unCancelTxt"] }]
                }
              ]
            }
          ]
        },
        // Mandatory Secondary Credit Purchase Confirm Overlay
        {
          type: "div",
          attr: {},
          shown: function () { return this.showCreditConfirm; },
          classList: ["overlay"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["unBox"],
              children: [
                { type: "text", attr: { value: "兑换应用二次确认" }, classList: ["unTitle"] },
                { type: "text", attr: { value: function () { return this.creditConfirmDesc; } }, classList: ["unSub"] },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.creditBalance >= this.creditPrice; },
                  classList: ["unDoBtn"],
                  events: { click: function () { this.confirmCreditPurchase(); } },
                  children: [{ type: "text", attr: { value: function () { return this.creditPurchasing ? "兑换中..." : ("确认消耗 " + this.creditPrice + " Credit"); } }, classList: ["unDoTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.creditBalance < this.creditPrice; },
                  classList: ["unCancelBtn"],
                  events: { click: function () { this.showCreditConfirm = false; bridge.navPush("checkin"); } },
                  children: [{ type: "text", attr: { value: "余额不足 · 去签到领 Credit" }, classList: ["unCancelTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["unCancelBtn"],
                  events: { click: function () { this.showCreditConfirm = false; } },
                  children: [{ type: "text", attr: { value: "取消" }, classList: ["unCancelTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: cmtList.applyFlatCmtStyles({
      ".page": { flexDirection: "column", justifyContent: "flex-start", alignItems: "center", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "42px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "34px", height: "34px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic18": { width: "18px", height: "18px" },
      ".ic16": { width: "16px", height: "16px" },
      ".ic14": { width: "14px", height: "14px" },
      ".hTitle": { width: "132px", height: "24px", fontSize: "18px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".stateBox": { flexDirection: "column", justifyContent: "center", alignItems: "center", width: "240px", height: "198px" },
      ".loadAnim": { width: "44px", height: "44px" },
      ".stateTxt": { fontSize: "14px", color: TS.COLORS.onSurfaceVariant, marginTop: "8px" },
      ".errTxt": { width: "212px", fontSize: "14px", color: TS.COLORS.errorText, textAlign: "center", marginBottom: "10px" },
      ".retryBtn": { justifyContent: "center", alignItems: "center", width: "110px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.primary },
      ".retryTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".scroll": { flexDirection: "column", width: "240px", height: "198px" },
      ".section": { justifyContent: "center", alignItems: "center", width: "240px", marginBottom: "8px" },
      ".heroCard": { flexDirection: "column", justifyContent: "flex-start", alignItems: "center", width: "228px", borderRadius: "18px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px" },
      ".heroTopRow": { flexDirection: "row", justifyContent: "flex-start", alignItems: "center", width: "208px" },
      ".heroImg": { width: "66px", height: "66px", borderRadius: "16px", objectFit: "cover", backgroundColor: TS.COLORS.surfaceHigh, marginRight: "10px" },
      ".heroInfoCol": { flexDirection: "column", justifyContent: "center", alignItems: "flex-start", width: "132px" },
      ".heroTitle": { width: "132px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "left", textOverflow: "ellipsis", lines: 2 },
      ".heroTitleMq": { width: "132px", height: "24px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".fsTStd": { fontSize: "16px" },
      ".fsTLg": { fontSize: "18px" },
      ".fsTXl": { fontSize: "20px" },
      ".fsBStd": { fontSize: "14px" },
      ".fsBLg": { fontSize: "16px" },
      ".fsBXl": { fontSize: "18px" },
      ".heroAuthorRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "208px", height: "30px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh, paddingLeft: "8px", paddingRight: "6px", marginTop: "9px", "opacity:active": "0.7" },
      ".heroAuthorLeft": { flexDirection: "row", alignItems: "center", width: "146px" },
      ".heroAuthorRight": { flexDirection: "row", alignItems: "center" },
      ".heroAuthorTxt": { fontSize: "13px", color: TS.COLORS.teal, textOverflow: "ellipsis", lines: 1 },
      ".heroAuthorMq": { width: "126px", height: "19px", fontSize: "13px", color: TS.COLORS.teal },
      ".heroAuthorLink": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary },
      ".ic12Arr": { width: "12px", height: "12px", marginLeft: "2px" },
      ".badgeIc13": { width: "14px", height: "14px", marginLeft: "3px" },
      ".badgeIc12": { width: "13px", height: "13px", marginLeft: "3px" },
      ".heroMeta": { width: "132px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, textAlign: "left", marginTop: "3px", lines: 2, textOverflow: "ellipsis" },
      ".heroMetaMq": { width: "132px", height: "18px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px" },
      ".heroState": { width: "132px", fontSize: "12px", fontWeight: "bold", textAlign: "left", marginTop: "3px", lines: 1, textOverflow: "ellipsis" },
      ".stateHot": { color: TS.COLORS.primary },
      ".stateTeal": { color: TS.COLORS.teal },
      ".stateBlue": { color: TS.COLORS.secondary },
      ".btnCol": { flexDirection: "column", justifyContent: "flex-start", alignItems: "center", width: "228px" },
      ".primaryBtn": { justifyContent: "center", alignItems: "center", width: "228px", height: "44px", borderRadius: "22px", "opacity:active": "0.7" },
      ".primaryBtnHot": { backgroundColor: TS.COLORS.primary },
      ".primaryBtnOk": { backgroundColor: "#10B981", marginBottom: "8px" },
      ".primaryBtnTeal": { backgroundColor: TS.COLORS.teal },
      ".primaryBtnMuted": { backgroundColor: TS.COLORS.surfaceHigh },
      ".primaryBtnTxt": { fontSize: "16px", fontWeight: "bold", textAlign: "center" },
      ".primaryTxtDark": { color: "#0B1615" },
      ".primaryTxtLight": { color: TS.COLORS.onSurface },
      ".socialRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "228px", marginTop: "8px" },
      ".socBtn": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "72px", height: "34px", borderRadius: "17px", "opacity:active": "0.7" },
      ".ic14Btn": { width: "14px", height: "14px", marginRight: "3px" },
      ".socTxt": { fontSize: "12px", fontWeight: "bold", textAlign: "center" },
      ".likeBtn": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "228px", height: "36px", borderRadius: "18px", marginTop: "8px", "opacity:active": "0.7" },
      ".ic15Btn": { width: "15px", height: "15px", marginRight: "5px" },
      ".starIc20": { width: "20px", height: "20px" },
      ".likeBtnOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".likeBtnOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".likeBtnTxt": { fontSize: "14px", fontWeight: "bold", textAlign: "center" },
      ".likeTxtOn": { color: TS.COLORS.primary },
      ".likeTxtOff": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody },
      ".rateCard": { flexDirection: "column", alignItems: "center", width: "228px", borderRadius: "14px", backgroundColor: TS.COLORS.card, paddingTop: "6px", paddingBottom: "6px", marginTop: "8px" },
      ".rateRow": { width: "176px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".starTap": { width: "30px", height: "26px", justifyContent: "center", alignItems: "center" },
      ".rateMeta": { fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px", textAlign: "center" },
      ".secLbl": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurfaceVariant, marginBottom: "4px" },
      ".infoDiv": { width: "204px", height: "1px", backgroundColor: TS.COLORS.outline, marginTop: "8px", marginBottom: "4px" },
      ".delBtn": { justifyContent: "center", alignItems: "center", width: "228px", height: "38px", borderRadius: "19px", backgroundColor: TS.COLORS.errorContainer, marginTop: "8px", "opacity:active": "0.7" },
      ".delBtnTxt": { fontSize: "15px", fontWeight: "bold", color: TS.COLORS.errorText, textAlign: "center" },
      ".descCard": { flexDirection: "column", justifyContent: "flex-start", alignItems: "flex-start", width: "228px", borderRadius: "16px", backgroundColor: TS.COLORS.card, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "12px", paddingRight: "12px" },
      ".descTxt": { width: "204px", color: TS.COLORS.onSurfaceBody },
      ".tipTxt": { width: "204px", fontSize: "13px", color: TS.COLORS.secondary, marginTop: "6px" },
      ".metaLineSub": { width: "204px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginTop: "4px" },
      ".shotStage": { justifyContent: "center", alignItems: "center", width: "204px", height: "136px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, marginTop: "8px" },
      ".shotImg": { width: "200px", height: "132px", borderRadius: "10px", objectFit: "contain" },
      ".shotNav": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "204px", marginTop: "8px" },
      ".shotBtn": { justifyContent: "center", alignItems: "center", width: "36px", height: "30px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh },
      ".shotOpenBtn": { flexDirection: "row", justifyContent: "center", alignItems: "center", height: "30px", paddingLeft: "12px", paddingRight: "12px", borderRadius: "15px", backgroundColor: TS.COLORS.primaryContainer },
      ".shotOpenTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onPrimaryContainer, marginLeft: "4px" },
      ".fbRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "204px", marginTop: "8px" },
      ".fbBtn": { justifyContent: "center", alignItems: "center", width: "98px", height: "30px", borderRadius: "15px", "opacity:active": "0.7" },
      ".fbOk": { backgroundColor: TS.COLORS.tealContainer },
      ".fbOkAct": { backgroundColor: TS.COLORS.teal },
      ".fbBad": { backgroundColor: TS.COLORS.errorContainer },
      ".fbBadAct": { backgroundColor: TS.COLORS.primary },
      ".fbBtnTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".cmtHdrCard": { flexDirection: "column", width: "228px", borderRadius: "16px", backgroundColor: TS.COLORS.card, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "12px", paddingRight: "12px" },
      ".cmtTopRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "204px" },
      ".cmtTitle": { fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".cmtAddBtn": { justifyContent: "center", alignItems: "center", width: "72px", height: "28px", borderRadius: "14px", backgroundColor: TS.COLORS.primaryContainer, "opacity:active": "0.7" },
      ".cmtAddTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.primary },
      ".cmtEmpty": { width: "204px", fontSize: "14px", color: TS.COLORS.onSurfaceVariant, marginTop: "6px" },
      ".cmtRowWrap": { flexDirection: "column", alignItems: "center", width: "240px", marginBottom: "8px" },
      ".cmtThreadCard": { flexDirection: "column", width: "228px", borderRadius: "16px", backgroundColor: "#16181F", paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px" },
      ".cmtMainRow": { flexDirection: "row", alignItems: "flex-start", width: "208px" },
      ".cmtMainAvStack": { width: "36px", height: "36px" },
      ".cmtMainAvPad": { width: "36px", height: "36px", justifyContent: "center", alignItems: "center" },
      ".cmtMainAv": { width: "28px", height: "28px", borderRadius: "14px", objectFit: "cover", backgroundColor: TS.COLORS.surfaceHigh },
      ".cmtMainHf": { width: "36px", height: "36px", objectFit: "contain" },
      ".cmtSubAvStack": { width: "28px", height: "28px" },
      ".cmtSubAvPad": { width: "28px", height: "28px", justifyContent: "center", alignItems: "center" },
      ".cmtSubAv": { width: "22px", height: "22px", borderRadius: "11px", objectFit: "cover", backgroundColor: TS.COLORS.card },
      ".cmtSubHf": { width: "28px", height: "28px", objectFit: "contain" },
      ".emBox": { flexDirection: "column", alignItems: "flex-start", width: "164px", marginTop: "2px" },
      ".emLines": { flexDirection: "column", alignItems: "flex-start", width: "164px" },
      ".emLine": { flexDirection: "row", alignItems: "center", width: "164px", height: "20px", marginTop: "2px" },
      ".emTxt": { height: "18px", fontSize: "13px", color: TS.COLORS.onSurfaceBody, lines: 1 },
      ".emSubTxt": { height: "17px", fontSize: "12px", color: "#D5DAE6", lines: 1 },
      ".em16": { width: "16px", height: "16px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
      ".cmtFootRow": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "164px", marginTop: "4px" },
      ".cmtSubFootRow": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "154px", marginTop: "3px" },
      ".cmtImgCard": { width: "156px", height: "96px", borderRadius: "10px", backgroundColor: "#0D0E12", marginTop: "6px", borderWidth: "1px", borderColor: "#2C303D" },
      ".cmtImgThumb": { width: "154px", height: "94px", borderRadius: "9px", objectFit: "cover" },
      ".cmtImgOverlay": { width: "154px", height: "94px", flexDirection: "column", justifyContent: "flex-end", alignItems: "flex-end", paddingRight: "5px", paddingBottom: "5px" },
      ".cmtSubImgCard": { width: "140px", height: "84px", borderRadius: "9px", backgroundColor: "#0D0E12", marginTop: "5px", borderWidth: "1px", borderColor: "#2C303D" },
      ".cmtSubImgThumb": { width: "138px", height: "82px", borderRadius: "8px", objectFit: "cover" },
      ".cmtSubImgOverlay": { width: "138px", height: "82px", flexDirection: "column", justifyContent: "flex-end", alignItems: "flex-end", paddingRight: "4px", paddingBottom: "4px" },
      ".cmtImgBadgeBox": { height: "18px", paddingLeft: "6px", paddingRight: "6px", borderRadius: "9px", backgroundColor: "rgba(12, 14, 20, 0.76)", justifyContent: "center", alignItems: "center" },
      ".cmtImgBadgeTxt": { fontSize: "10px", fontWeight: "bold", color: "#FFFFFF" },
      ".cmtDelBtn": { paddingLeft: "6px", paddingRight: "6px", height: "18px", borderRadius: "9px", backgroundColor: "#3A1818", alignItems: "center", justifyContent: "center" },
      ".cmtDelTxt": { fontSize: "10px", fontWeight: "bold", color: "#FCA5A5" },
      ".repLinkBtn": { width: "228px", height: "32px", borderRadius: "16px", backgroundColor: "#221618", alignItems: "center", justifyContent: "center", marginTop: "8px" },
      ".repLinkTxt": { fontSize: "12px", color: "#FCA5A5" },
      ".cmtMainCol": { flexDirection: "column", alignItems: "flex-start", width: "172px", paddingLeft: "8px", "opacity:active": "0.75" },
      ".cmtHeadRow": { flexDirection: "row", justifyContent: "flex-start", alignItems: "center", width: "164px", height: "20px" },
      ".cmtAuthor": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, textOverflow: "ellipsis", lines: 1 },
      ".cmtAuthorOwner": { color: TS.COLORS.primary },
      ".cmtOwnerTag": { fontSize: "11px", fontWeight: "bold", color: TS.COLORS.onPrimary, backgroundColor: TS.COLORS.primary, borderRadius: "4px", paddingLeft: "4px", paddingRight: "4px", marginLeft: "4px" },
      ".cmtTime": { fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginLeft: "4px", textOverflow: "ellipsis", lines: 1 },
      ".cmtBody": { width: "164px", color: TS.COLORS.onSurfaceBody, marginTop: "3px" },
      ".cmtNestedBox": { flexDirection: "column", width: "208px", borderRadius: "12px", backgroundColor: "#242834", paddingTop: "8px", paddingBottom: "8px", paddingLeft: "8px", paddingRight: "8px", marginTop: "8px" },
      ".cmtSubRowFirst": { flexDirection: "row", alignItems: "flex-start", width: "192px" },
      ".cmtSubRow": { flexDirection: "row", alignItems: "flex-start", width: "192px", marginTop: "8px" },
      ".cmtSubCol": { flexDirection: "column", alignItems: "flex-start", width: "164px", paddingLeft: "6px", "opacity:active": "0.75" },
      ".cmtSubHeadRow": { flexDirection: "row", justifyContent: "flex-start", alignItems: "center", width: "158px", height: "19px" },
      ".cmtMoreRow": { justifyContent: "center", alignItems: "center", width: "192px", height: "26px", borderRadius: "10px", backgroundColor: "#1E293B", marginTop: "8px", "opacity:active": "0.7" },
      ".cmtSubAuthor": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, textOverflow: "ellipsis", lines: 1 },
      ".cmtSubTime": { fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginLeft: "4px", textOverflow: "ellipsis", lines: 1 },
      ".cmtSubBody": { width: "158px", fontSize: "13px", color: "#D5DAE6", marginTop: "2px" },
      ".cmtMoreTxt": { fontSize: "13px", fontWeight: "bold", color: "#60A5FA", textAlign: "center" },
      ".overlay": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.88)", justifyContent: "center", alignItems: "center" },
      ".unBox": { flexDirection: "column", alignItems: "center", width: "212px", borderRadius: "18px", backgroundColor: TS.COLORS.card, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "12px", paddingRight: "12px" },
      ".unTitle": { fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".unSub": { width: "188px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "6px", marginBottom: "12px", lines: 2 },
      ".unDoBtn": { justifyContent: "center", alignItems: "center", width: "188px", height: "38px", borderRadius: "19px", backgroundColor: TS.COLORS.errorContainer, marginBottom: "8px" },
      ".unDoTxt": { fontSize: "14px", fontWeight: "bold", color: TS.COLORS.errorText },
      ".unCancelBtn": { justifyContent: "center", alignItems: "center", width: "188px", height: "36px", borderRadius: "18px", backgroundColor: TS.COLORS.surfaceHigh },
      ".unCancelTxt": { fontSize: "14px", color: TS.COLORS.onSurfaceBody },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" }, ".stateBox": { height: "228px" }, ".overlay": { height: "270px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" }, ".stateBox": { height: "228px" }, ".overlay": { height: "270px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" }, ".stateBox": { height: "172px" }, ".overlay": { height: "214px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" }, ".stateBox": { height: "278px" }, ".overlay": { height: "320px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" }, ".stateBox": { height: "318px" }, ".overlay": { height: "360px" } }
      ]
    }),
    vm: {
      data: function () {
        return {
          appId: "",
          appObj: null,
          localApp: null,
          isLocalOnly: false,
          loading: true,
          loadingImgs: [],
          loadErr: "",
          iconUrl: "/common/img/icon.png",
          appName: "加载中...",
          verName: "1.0.0",
          sizeLabel: "-",
          pkgName: "",
          updatedText: "-",
          descText: "",
          permText: "",
          metaLine: "",
          stateLine: "检测安装状态...",
          stateCls: "stateBlue",
          primaryBtnText: "安装应用",
          primaryBtnCls: "primaryBtnHot",
          primaryTxtCls: "primaryTxtLight",
          authorName: "",
          workAuthorName: "",
          authorNameShort: "",
          authorToken: "",
          authorBadgeIcon: "",
          isOwner: false,
          isInstalled: false,
          hasUpdate: false,
          isProtected: false,
          isLiked: false,
          likes: 0,
          downloads: 0,
          likeBtnText: "点赞支持",
          isFav: false,
          myRating: 0,
          ratingAvg: 0,
          ratingCount: 0,
          urgeCount: 0,
          historyCount: 0,
          hotScore: 0,
          rateMetaLine: "点星评分",
          previews: [],
          galleryRows: [],
          shotIndex: 0,
          curShotUrl: "/common/img/icon.png",
          feedbackRows: [],
          fbSummaryText: "社区各机型实测: 暂无记录",
          fbModelsText: "",
          myFbStatus: "",
          cmtHdrRows: [],
          comments: [],
          cmtRows: [],
          pendingDelCid: "",
          cmtLoading: false,
          expandedThreads: {},
          lastMethod: "3",
          showUninstallOverlay: false,
          uninstalling: false,
          showCreditConfirm: false,
          creditPrice: 0,
          creditLocked: false,
          creditBalance: 0,
          creditPurchasing: false,
          creditConfirmDesc: "",
          fsTitleCls: "fsTStd",
          fsBodyCls: "fsBStd",
          subMode: "head",
          mqOn: false,
          mqScrollAmount: "25",
          cmtMoreRows: [],
          cmtMoreLabel: "",
          cmtVisibleRoots: 8
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        this._initStarted = true;
        this._perf = perf.enterPage(true);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        this.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        this.syncFont();
        var rp = bridge.readRouteParams(this, params, "rpkdetail", ["id", "appId", "packageName", "pkg", "localAppJson", "localJson"]);
        var id = String(rp.id || rp.appId || this.id || this.appId || "");
        var rawLocal = rp.localAppJson || rp.localJson || this.localAppJson || this.localJson || "";
        if (rawLocal) {
          try { this.localApp = JSON.parse(String(rawLocal)); } catch (e0) {}
        }
        if (id) {
          this.appId = id;
          this.loadAll();
        } else if (this.localApp && this.localApp.packageName) {
          this.applyLocalOnly(this.localApp);
        } else {
          this.loading = false;
          this.loadErr = "未收到应用标识，请返回重试";
        }
      },
      onShow: function () {
        if (this._initStarted) {
          this._initStarted = false;
          return;
        }
        this.syncFont();
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._pickerConfirm && def._pickerConfirm.key === "rpk_install_method") {
          var cf = def._pickerConfirm;
          def._pickerConfirm = null;
          if (cf.value && this.appObj) {
            this.launchInstall(String(cf.value));
            return;
          }
        }
        if (def && def._composerDone && def._composerDone.mode === "comment") {
          def._composerDone = null;
          this.loadComments();
        }
        if (this.pkgName && !this.loading) {
          this.refreshInstallState();
        }
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
        perf.trimMemory(cache);
      },
      onDestroy: function () {
        if (this._perf) this._perf.destroy();
      },
      syncFont: function () {
        var self = this;
        cache.getPref("tovi_font_scale", "0", function (fs) {
          var s = String(fs || "0");
          self.fsTitleCls = s === "2" ? "fsTXl" : (s === "1" ? "fsTLg" : "fsTStd");
          self.fsBodyCls = s === "2" ? "fsBXl" : (s === "1" ? "fsBLg" : "fsBStd");
        });
        TS.getSubtitlePrefs(cache, function (sp) {
          self.subMode = sp.mode;
          self.mqOn = sp.isMarquee;
          self.mqScrollAmount = sp.scrollamount;
        });
      },
      handleRefresh: function () {
        if (this.isLocalOnly) {
          this.refreshInstallState();
          bridge.toast("已刷新本机状态");
        } else {
          this.loadAll();
        }
      },
      syncDerivedUi: function () {
        this.likeBtnText = (this.isLiked ? "已赞" : "点赞支持") + (this.likes > 0 ? (" (" + this.likes + ")") : "");
        var rCnt = Number(this.ratingCount || 0);
        var rAvg = Number(this.ratingAvg || 0);
        this.rateMetaLine = (rCnt > 0 ? (rAvg.toFixed(1) + "分(" + rCnt + ")") : "点星评分") + " · 下载" + Number(this.downloads || 0) + " · 热度" + Number(this.hotScore || 0);
        var wantGal = this.previews.length > 0;
        var wantCloud = !this.isLocalOnly;
        if (wantGal !== (this.galleryRows.length > 0)) this.galleryRows = wantGal ? [1] : [];
        if (wantCloud !== (this.feedbackRows.length > 0)) this.feedbackRows = wantCloud ? [1] : [];
        if (wantCloud !== (this.cmtHdrRows.length > 0)) this.cmtHdrRows = wantCloud ? [1] : [];
      },
      applyLocalOnly: function (la) {
        this.loading = false;
        this.loadErr = "";
        this.isLocalOnly = true;
        this.isInstalled = true;
        this.hasUpdate = false;
        this.isProtected = !!la.isProtected;
        this.pkgName = String(la.packageName || "");
        this.appName = String(la.appName || this.pkgName || "本机软件");
        this.verName = String(la.version || "1.0.0");
        this.metaLine = "v" + this.verName + " (" + Number(la.versionCode || 0) + ") · " + (Number(la.installType) === 1 ? "系统应用" : "用户应用");
        this.stateLine = this.isProtected ? "系统受保护应用" : "本机已安装（未上架商店）";
        this.stateCls = this.isProtected ? "stateBlue" : "stateTeal";
        this.iconUrl = la.iconUri ? String(la.iconUri) : "/common/img/icon.png";
        this.descText = "该快应用已安装在本机，暂未在 Tovi Play 应用库登记。可在此查看基础包信息或执行安全卸载。";
        this.permText = "权限掩码: " + String(la.permissions !== undefined ? la.permissions : "-");
        this.previews = [];
        this.comments = [];
        this.cmtRows = [];
        this.syncDerivedUi();
      },
      refreshInstallState: function () {
        var self = this;
        if (!self.pkgName) return;
        rpkInst.findInstalledQuickApp(self.pkgName, function (inst) {
          if (!inst) {
            self.isInstalled = false;
            self.hasUpdate = false;
            self.isProtected = false;
            self.stateLine = self.creditLocked ? ("需消耗 " + self.creditPrice + " Credit 兑换解锁") : "未安装 · 支持 4 种安装方式";
            self.stateCls = "stateBlue";
            self.primaryBtnText = self.creditLocked ? ("消耗 " + self.creditPrice + " Credit 兑换") : "安装应用";
            self.primaryBtnCls = "primaryBtnHot";
            self.primaryTxtCls = "primaryTxtLight";
            return;
          }
          self.localApp = inst;
          self.isInstalled = true;
          self.isProtected = !!inst.isProtected;
          if (!self.isLocalOnly && self.appObj) {
            if (inst.fromNativeProbe) {
              self.hasUpdate = false;
              self.stateLine = "已安装（系统检测）";
              self.stateCls = "stateTeal";
              self.primaryBtnText = "已安装 · 重新安装";
              self.primaryBtnCls = "primaryBtnMuted";
              self.primaryTxtCls = "primaryTxtLight";
            } else {
              var cmp = rpkInst.compareVersions(inst.versionCode, inst.version, self.appObj.versionCode, self.appObj.versionName);
              self.hasUpdate = cmp > 0;
              if (self.hasUpdate) {
                self.stateLine = "发现新版 v" + inst.version + " -> v" + self.appObj.versionName;
                self.stateCls = "stateHot";
                self.primaryBtnText = "更新至 v" + self.appObj.versionName;
                self.primaryBtnCls = "primaryBtnTeal";
                self.primaryTxtCls = "primaryTxtDark";
              } else {
                self.stateLine = "已安装 v" + inst.version;
                self.stateCls = "stateTeal";
                self.primaryBtnText = "已安装 · 重新安装";
                self.primaryBtnCls = "primaryBtnMuted";
                self.primaryTxtCls = "primaryTxtLight";
              }
            }
          }
        });
      },
      onIconError: function () {
        if (this.iconUrl !== "/common/img/icon.png") {
          this.iconUrl = "/common/img/icon.png";
        }
      },
      loadAll: function () {
        var self = this;
        self.loading = true;
        self.loadErr = "";
        api.getRpkDetail(self.appId, function (ok, res, err) {
          self.loading = false;
          if (!ok || !res || !res.item) {
            if (self.localApp && self.localApp.packageName) {
              self.applyLocalOnly(self.localApp);
              return;
            }
            self.loadErr = "加载失败: " + String((res && res.error) || err || "请检查网络");
            bridge.toast("加载应用详情失败");
            return;
          }
          var a = res.item;
          self.isLocalOnly = false;
          self.appObj = a;
          self.iconUrl = a.iconWatchUrl || a.iconUrl || "/common/img/icon.png";
          self.appName = String(a.name || "快应用");
          self.verName = String(a.versionName || "1.0.0");
          self.sizeLabel = fmtSize(a.sizeBytes);
          self.updatedText = String(a.updatedAtText || a.createdAtText || "-");
          self.downloads = Number(a.downloads || 0);
          self.creditPrice = Math.max(0, Number(a.creditPrice || 0));
          self.creditLocked = !!(self.creditPrice > 0 && !a.unlocked && !a.isOwner);
          var pTag = self.creditPrice > 0 ? (" · " + self.creditPrice + "Credit") : " · 免费";
          self.metaLine = "v" + self.verName + " · " + self.sizeLabel + " · 下载" + self.downloads + pTag;
          self.authorName = String(a.publisher || a.author || "创作者");
          self.workAuthorName = String(a.workAuthor || self.authorName);
          self.authorNameShort = clipText(self.authorName, 7);
          self.authorToken = String(a.authorToken || "OFFICIAL");
          self.authorBadgeIcon = TS.badgeIconSrc(a.authorBadge);
          self.isOwner = !!a.isOwner;
          self.descText = String(a.desc || "手表快应用 · Tovi Play");
          self.pkgName = String(a.packageName || "");
          self.permText = (a.permissions && a.permissions.length) ? a.permissions.join("、") : "无特殊权限声明";
          self.likes = Number(a.likes || 0);
          self.isLiked = !!(a.isLiked || a.liked);
          self.myRating = Number(a.myRating || 0);
          self.ratingAvg = Number(a.ratingAvg || 0);
          self.ratingCount = Number(a.ratingCount || 0);
          self.urgeCount = Number(a.urgeCount || 0);
          self.historyCount = Array.isArray(a.versions) ? a.versions.length : Number(a.historyCount || 0);
          self.hotScore = Number(a.hotScore || 0);
          var pv = a.previewImages || [];
          var pvList = [];
          for (var i = 0; i < pv.length && i < 10; i++) {
            pvList.push({
              idx: i,
              thumb: pv[i].thumbUrl || pv[i].watchUrl || pv[i].webUrl,
              watch: pv[i].watchUrl || pv[i].webUrl
            });
          }
          self.previews = pvList;
          self.shotIndex = 0;
          self.curShotUrl = pvList.length ? pvList[0].watch : "/common/img/icon.png";
          var fb = a.feedback || a.compatSummary || {};
          var okC = Number(fb.okCount || 0);
          var flC = Number(fb.failCount || 0);
          var tot = okC + flC;
          self.fbSummaryText = tot > 0 ? ("社区各机型实测: " + okC + "可用 / " + flC + "异常") : "社区各机型实测: 暂无记录";
          self.myFbStatus = (fb.myVote && fb.myVote.status) ? String(fb.myVote.status) : "";
          var bm = fb.byModel || [];
          var mParts = [];
          for (var mi = 0; mi < bm.length && mi < 3; mi++) {
            mParts.push(bm[mi].model + "(" + bm[mi].ok + "可/" + bm[mi].fail + "异)");
          }
          self.fbModelsText = mParts.join(" · ");
          self.syncDerivedUi();
          self.refreshInstallState();
          if (self._perf) {
            self._perf.defer(function () {
              self.loadComments();
              self.loadFavState();
            }, 220);
          } else {
            self.loadComments();
            self.loadFavState();
          }
        });
      },
      loadFavState: function () {
        var self = this;
        cache.getPref("tovi_watch_token", "", function (tok) {
          if (!tok) return;
          api.getFavorites(tok, function (ok, res) {
            if (!ok || !res) return;
            var ids = res.ids || res.favorites || [];
            for (var i = 0; i < ids.length; i++) {
              if (String(ids[i]) === self.appId) {
                self.isFav = true;
                return;
              }
            }
          });
        });
      },
      rebuildCmtRows: function () {
        var apiOrigin = (cache && cache.DEFAULT_API_BASE) || "https://api.example.com";
        var built = cmtList.buildFlatRows(this.comments || [], this.expandedThreads || {}, this.pendingDelCid, this.cmtVisibleRoots || 8, apiOrigin);
        this.cmtRows = built.rows;
        if (built.remainingRoots > 0) {
          this.cmtMoreLabel = "加载更多评论 (余 " + built.remainingRoots + " 条)";
          if (this.cmtMoreRows.length === 0) this.cmtMoreRows = [1];
        } else {
          this.cmtMoreLabel = "";
          if (this.cmtMoreRows.length > 0) this.cmtMoreRows = [];
        }
      },
      loadMoreComments: function () {
        this.cmtVisibleRoots = Number(this.cmtVisibleRoots || 8) + 10;
        this.rebuildCmtRows();
      },
      toggleThreadExpand: function (rootId, ev) {
        if (ev && ev.stopPropagation) { try { ev.stopPropagation(); } catch (e) {} }
        if (!rootId) return;
        var next = {};
        var old = this.expandedThreads || {};
        for (var k in old) {
          if (Object.prototype.hasOwnProperty.call(old, k)) next[k] = old[k];
        }
        var total = 0;
        var rows = this.cmtRows || [];
        for (var ri = 0; ri < rows.length; ri++) {
          if (rows[ri] && rows[ri].rootId === rootId && rows[ri]._subTotal) { total = Number(rows[ri]._subTotal || 0); break; }
        }
        var maxPages = Math.max(1, Math.ceil(total / 6));
        var cur = Number(next[rootId] || 0);
        next[rootId] = (cur >= maxPages) ? 0 : (cur + 1);
        this.expandedThreads = next;
        this.rebuildCmtRows();
      },
      deleteOwnComment: function (cmObj, ev) {
        if (ev && ev.stopPropagation) { try { ev.stopPropagation(); } catch (e) {} }
        var self = this;
        var cid = cmObj && cmObj.id ? String(cmObj.id) : "";
        if (!cid || !self.appId) return;
        if (self.pendingDelCid !== cid) {
          self.pendingDelCid = cid;
          self.rebuildCmtRows();
          bridge.toast("再点一次确认删除这条评论");
          return;
        }
        self.pendingDelCid = "";
        self.rebuildCmtRows();
        api.deleteComment(self.appId, cid, function (ok, res, err) {
          if (ok && res && res.ok) {
            bridge.toast("评论已删除");
            self.loadComments();
          } else {
            bridge.toast(api.humanError(res, err, "删除评论失败"));
          }
        });
      },
      openCreatorFeedbackPage: function () {
        if (!this.appId) return;
        var p = { itemId: String(this.appId), itemType: "rpk", itemName: String(this.appName || this.appId) };
        try {
          if (this.$app && this.$app.$def && this.$app.$def.data) this.$app.$def.data._cfbPayload = p;
        } catch (e0) {}
        bridge.navPush("cfeedback", p);
      },
      openReportPage: function () {
        if (!this.appId) return;
        var p = { itemId: String(this.appId), itemType: "rpk", itemName: String(this.appName || this.appId) };
        try {
          if (this.$app && this.$app.$def && this.$app.$def.data) this.$app.$def.data._reportPayload = p;
        } catch (e0) {}
        bridge.navPush("report", p);
      },
      loadComments: function () {
        var self = this;
        if (!self.appId || self.isLocalOnly) return;
        self.cmtLoading = true;
        api.getComments(self.appId, function (ok, res) {
          self.cmtLoading = false;
          if (ok && res && res.comments) {
            var list = res.comments;
            for (var i = 0; i < list.length; i++) {
              var c = list[i];
              if (!c) continue;
              var u = String(c.watchAvatarUrl || c.avatarUrl || "");
              if (!u || u.indexOf(".svg") >= 0 || (u.indexOf("/") === 0 && u.indexOf("/common/") !== 0)) {
                u = c.authorToken === "OFFICIAL" ? "/common/img/icon.png" : "/common/img/ic/person.png";
              }
              c._safeAvatar = u;
            }
            self.comments = list;
            self.rebuildCmtRows();
          }
        });
      },
      openAuthorPage: function () {
        if (!this.authorToken) return;
        bridge.navPush("author", { token: this.authorToken, name: this.authorName || "创作者" });
      },
      openCommentAuthor: function (cm, ev) {
        this._avatarTappedTs = Date.now();
        if (ev && ev.stopPropagation) {
          try { ev.stopPropagation(); } catch (eStop) {}
        }
        if (!cm || !cm.authorToken) return;
        bridge.navPush("author", { token: cm.authorToken, name: cm.author || "表友" });
      },
      openCommentImages: function (cm, ev) {
        this._imgTappedTs = Date.now();
        if (ev && ev.stopPropagation) {
          try { ev.stopPropagation(); } catch (eStop) {}
        }
        var rawList = (cm && cm.images && cm.images.length) ? cm.images : [];
        var imgs = [];
        var apiOrigin = (cache && cache.DEFAULT_API_BASE) || "https://play.example.com";
        for (var i = 0; i < rawList.length && imgs.length < 3; i++) {
          var u = String(rawList[i] || "").trim();
          if (!u) continue;
          if (u.indexOf("http://") !== 0 && u.indexOf("https://") !== 0 && u.charAt(0) === "/") {
            u = apiOrigin + u;
          }
          imgs.push(u);
        }
        if (!imgs.length) return;
        bridge.navPush("preview", {
          title: "评论配图",
          idx: "0",
          imagesJson: JSON.stringify(imgs)
        });
      },
      replyToComment: function (cm) {
        if (this._avatarTappedTs && (Date.now() - this._avatarTappedTs) < 300) return;
        if (this._imgTappedTs && (Date.now() - this._imgTappedTs) < 450) return;
        if (!cm) return;
        this.writeComment(cm);
      },
      writeComment: function (replyCm) {
        var self = this;
        if (!self.appId || self.isLocalOnly) return;
        var isReply = !!(replyCm && replyCm.id);
        var cPayload = {
          mode: "comment",
          itemId: String(self.appId),
          itemName: String(self.appName || ""),
          replyToId: isReply ? String(replyCm.id || "") : "",
          replyToAuthor: isReply ? String(replyCm.author || "") : "",
          replyToToken: isReply ? String(replyCm.authorToken || "") : ""
        };
        try {
          if (self.$app && self.$app.$def && self.$app.$def.data) {
            self.$app.$def.data._composerPayload = cPayload;
          }
        } catch (e0) {}
        bridge.navPush("composer", cPayload);
      },
      onShotTouchStart: function (e) {
        var t = (e && e.touches && e.touches[0]) || (e && e.changedTouches && e.changedTouches[0]);
        if (!t) return;
        var x = typeof t.clientX === "number" ? t.clientX : (typeof t.pageX === "number" ? t.pageX : t.x);
        this._shotSx = Number(x) || 0;
      },
      onShotTouchEnd: function (e) {
        if (this.previews.length <= 1) return;
        var t = (e && e.changedTouches && e.changedTouches[0]) || (e && e.touches && e.touches[0]);
        if (!t) return;
        var x = typeof t.clientX === "number" ? t.clientX : (typeof t.pageX === "number" ? t.pageX : t.x);
        var dx = (Number(x) || 0) - (this._shotSx || 0);
        if (Math.abs(dx) > 30) {
          this.stepShot(dx < 0 ? 1 : -1);
        }
      },
      stepShot: function (delta) {
        if (this.previews.length <= 1) return;
        this.shotIndex = (this.shotIndex + delta + this.previews.length) % this.previews.length;
        this.curShotUrl = this.previews[this.shotIndex].watch;
      },
      openGallery: function (idx) {
        var urls = [];
        for (var i = 0; i < this.previews.length; i++) urls.push(this.previews[i].watch);
        bridge.navPush("preview", {
          title: this.appName,
          idx: String(idx || 0),
          imagesJson: JSON.stringify(urls)
        });
      },
      openCreditConfirm: function () {
        var self = this;
        if (!self.appObj) return;
        api.getCreditsMe(function (ok, data) {
          var bal = (ok && data && data.ok && data.credits) ? Number(data.credits.balance || 0) : 0;
          self.creditBalance = bal;
          var p = self.creditPrice;
          self.creditConfirmDesc = self.appName + " · 需 " + p + " Credit · 余额 " + bal + " Credit" + (bal >= p ? ("（兑换后永久解锁）") : ("（余额不足，差 " + (p - bal) + "）"));
          self.showCreditConfirm = true;
        });
      },
      confirmCreditPurchase: function () {
        var self = this;
        if (self.creditPurchasing || !self.appObj) return;
        self.creditPurchasing = true;
        api.purchaseWork("rpk", self.appObj.id, function (ok, res, err) {
          self.creditPurchasing = false;
          if (!ok || !res || !res.ok) {
            bridge.toast(api.humanError(res, err, "兑换失败"));
            return;
          }
          self.showCreditConfirm = false;
          if (res.item) self.appObj = res.item;
          else { self.appObj.unlocked = true; self.appObj.locked = false; }
          self.creditLocked = false;
          bridge.toast(res.message || "兑换成功，已永久解锁");
          self.refreshInstallState();
          self.openMethodPicker();
        });
      },
      openMethodPicker: function () {
        var self = this;
        if (!self.appObj) return;
        if (self.creditLocked && self.creditPrice > 0) {
          self.openCreditConfirm();
          return;
        }
        rpkInst.getInstallPrefs(function (prefs) {
          var rec = rpkInst.pickRecommendedMethod(self.appObj, prefs);
          var opts = [];
          for (var i = 0; i < rpkInst.METHOD_DEFS.length; i++) {
            var d = rpkInst.METHOD_DEFS[i];
            opts.push({
              id: String(d.id),
              label: d.name,
              desc: d.desc,
              tag: d.risky ? "风险" : (d.id === rec ? "推荐" : ""),
              tagTone: d.risky ? "warn" : "rec"
            });
          }
          var def = self.$app && self.$app.$def && self.$app.$def.data;
          if (def) {
            def._pickerConfirm = null;
            def._pickerCtx = {
              key: "rpk_install_method",
              title: self.hasUpdate ? "选择更新方式" : "选择安装方式",
              sub: "点击勾选所需安装策略，点底部按钮开始",
              current: String(rec),
              options: opts,
              showRemember: true,
              rememberDefault: false,
              confirmText: self.hasUpdate ? ("开始更新 v" + self.verName) : "确认并开始安装"
            };
          }
          bridge.navPush("picker", { key: "rpk_install_method" });
        });
      },
      openHistoryPage: function () {
        if (!this.appObj) return;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._rpkHistCtx = { appObj: this.appObj };
        }
        bridge.navPush("rpkhistory", { appId: this.appId });
      },
      launchInstall: function (mid) {
        this.lastMethod = String(mid);
        bridge.navPush("rpkinstall", {
          appId: this.appId,
          method: String(mid),
          appJson: JSON.stringify({
            id: this.appObj.id,
            name: this.appObj.name,
            packageName: this.appObj.packageName,
            versionName: this.appObj.versionName,
            versionCode: this.appObj.versionCode,
            sizeBytes: this.appObj.sizeBytes,
            rpkUrl: this.appObj.rpkUrl,
            rpkFallbackUrl: this.appObj.rpkFallbackUrl,
            fastS3Url: this.appObj.fastS3Url || ""
          })
        });
      },
      confirmUninstall: function () {
        var self = this;
        if (self.uninstalling || !self.pkgName) return;
        self.uninstalling = true;
        rpkInst.uninstallQuickApp(self.pkgName, function (ok, msg) {
          self.uninstalling = false;
          self.showUninstallOverlay = false;
          bridge.toast(msg || (ok ? "已卸载，重启生效" : "卸载失败"));
          if (ok) {
            if (self.isLocalOnly) {
              bridge.navBack();
            } else {
              self.refreshInstallState();
            }
          }
        });
      },
      handleToggleLike: function () {
        var self = this;
        if (!self.appId) return;
        api.toggleLike(self.appId, function (ok, res, err) {
          if (ok && res && res.ok !== false) {
            self.isLiked = !!res.liked;
            self.likes = Number(res.likes || 0);
            self.syncDerivedUi();
            bridge.toast(self.isLiked ? "已点赞" : "已取消赞");
          } else {
            bridge.toast(String((res && res.error) || err || "点赞失败"));
          }
        });
      },
      handleToggleFav: function () {
        var self = this;
        var next = !self.isFav;
        bridge.ensureWatchBinding(false, function (bok, bres) {
          var tok = (bres && bres.token) || "";
          function doFav(t) {
            if (!t) { bridge.toast("请先绑定手表"); return; }
            api.toggleFavorite(t, self.appId, next, function (ok) {
              if (ok) {
                self.isFav = next;
                bridge.toast(next ? "已加入收藏夹" : "已取消收藏");
              } else {
                bridge.toast("收藏失败，请重试");
              }
            });
          }
          if (tok) doFav(tok);
          else cache.getPref("tovi_watch_token", "", doFav);
        });
      },
      handleRateStars: function (s) {
        var self = this;
        if (!self.appId) return;
        api.rateItem(self.appId, s, function (ok, res) {
          if (!ok || !res || !res.ok) {
            bridge.toast((res && res.error) || "评分失败");
            return;
          }
          self.myRating = s;
          self.ratingAvg = Number(res.ratingAvg || s);
          self.ratingCount = Number(res.ratingCount || 1);
          if (res.hotScore !== undefined) self.hotScore = Number(res.hotScore);
          self.syncDerivedUi();
          bridge.toast("已打 " + s + " 星");
        });
      },
      handleUrgeAuthor: function () {
        var self = this;
        if (!self.appId) return;
        if (self.isOwner) {
          bridge.toast("不能催更自己的作品哦");
          return;
        }
        api.urgeItem(self.appId, function (ok, res, err) {
          if (!ok || !res || !res.ok) {
            bridge.toast(String((res && (res.error || res.message)) || err || "催更失败"));
            return;
          }
          self.urgeCount = Number(res.urgeCount || (self.urgeCount + 1));
          if (res.hotScore !== undefined) self.hotScore = Number(res.hotScore);
          self.syncDerivedUi();
          bridge.toast(res.message || "催更已送达作者");
        });
      },
      submitFeedback: function (status) {
        var self = this;
        bridge.getWatchAndDeviceInfo(function (info) {
          api.submitItemFeedback(self.appId, {
            status: status,
            reason: status === "fail" ? "install_fail" : "",
            model: info.model || "",
            firmware: info.firmware || "",
            installMethod: self.lastMethod || "3"
          }, function (ok) {
            if (ok) {
              self.myFbStatus = status;
              bridge.toast("已提交机型适配反馈");
              self.loadAll();
            } else {
              bridge.toast("提交失败");
            }
          });
        });
      }
    }
  };
};
