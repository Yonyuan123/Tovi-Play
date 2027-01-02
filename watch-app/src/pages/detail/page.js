module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var cmtList = toviRequire("cmtList");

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
            { type: "text", attr: { value: "资源详情" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.checkLocalState(); } },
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
                          attr: { src: function () { return (this.item && (this.item.previewUrl || this.item.thumbUrl)) || "/common/img/icon.png"; } },
                          classList: ["heroImg"],
                          events: { click: function () { this.openPreview(); } }
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["heroInfoCol"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.loadErr ? this.loadErr : TS.formatSubtitle((this.item && this.item.name) || "正在加载资源...", 11, this.subMode); } },
                              shown: function () { return !TS.shouldUseMarquee((this.item && this.item.name) || "", 10, this.mqOn) || !!this.loadErr; },
                              classList: function () { return ["heroTitle", this.fsTitleCls]; },
                              events: { click: function () { if (this.loadErr) this.fetchById(); } }
                            },
                            {
                              type: "marquee",
                              attr: {
                                scrollamount: function () { return this.mqScrollAmount; },
                                value: function () { return (this.item && this.item.name) || "正在加载资源..."; }
                              },
                              shown: function () { return TS.shouldUseMarquee((this.item && this.item.name) || "", 10, this.mqOn) && !this.loadErr; },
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
                              attr: { value: function () { return (this.item && this.item.id) ? ("ID: " + this.item.id) : ""; } },
                              shown: function () { return !!(this.item && this.item.id); },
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
                      shown: function () { return !!this.authorNameShort; },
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
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.riskBannerText; },
                      classList: ["warnCard"],
                      children: [
                        { type: "text", attr: { value: function () { return this.riskBannerText; } }, classList: ["warnTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.guardWarn; },
                      classList: ["warnCard"],
                      events: { click: function () { bridge.navPush(this.unsupReason ? "guide" : "clean"); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.guardWarn; } }, classList: ["warnTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.dlStatus; },
                      classList: ["progCard"],
                      events: { click: function () { if (this.busy) this.cancelDl(); } },
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["progTop"],
                          children: [
                            { type: "text", attr: { value: function () { return this.dlStatus; } }, classList: ["progTxt"] },
                            { type: "text", attr: { value: function () { return this.dlPct < 0 ? "等待回传" : (this.dlPct + "%"); } }, classList: ["progPct"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["progTrack"],
                          children: [
                            {
                              type: "div",
                              attr: {},
                              classList: ["progFill"],
                              style: function () { return { width: (this.dlPct < 0 ? 34 : Math.max(8, Math.floor(this.dlPct * 2.04))) + "px" }; }
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["primaryBtn", this.primaryBtnCls || "primaryBtnHot"]; },
                      events: { click: function () { this.handlePrimary(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.primaryBtnText; } },
                          classList: function () { return ["primaryBtnTxt", this.primaryTxtCls || "primaryTxtLight"]; }
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.item && this.item.id && !this.isBuiltInFlag && String(this.item.id).indexOf("local_") !== 0); },
                      classList: ["socialRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: function () { return ["socBtn", (this.item && this.item.liked) ? "likeBtnOn" : "likeBtnOff"]; },
                          events: { click: function () { this.handleToggleLike(); } },
                          children: [
                            { type: "image", attr: { src: function () { return (this.item && this.item.liked) ? "/common/img/ic/heart_on.png" : "/common/img/ic/heart_off.png"; } }, classList: ["ic14Btn"] },
                            { type: "text", attr: { value: function () { return String((this.item && this.item.likes) || 0); } }, classList: function () { return ["socTxt", (this.item && this.item.liked) ? "likeTxtOn" : "likeTxtOff"]; } }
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
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.item && this.item.id && !this.isBuiltInFlag && String(this.item.id).indexOf("local_") !== 0); },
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
                      shown: function () { return !!(this.item && this.item.albumImgUrl && Number(this.item.resType) !== 21 && !this.item.isCombo && (!this.caps || this.caps.albumDirect)); },
                      classList: ["secBtn"],
                      events: { click: function () { this.handleAlbumInstall(); } },
                      children: [
                        { type: "text", attr: { value: function () { return (this.item && Number(this.item.resType) === 15) ? "保存相册设照片/壁纸" : "保存相册设壁纸/表盘"; } }, classList: ["secBtnTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isBuiltInFlag && (this.localState === 0 || this.localState === 1) && this.item && !this.item.isCombo; },
                      classList: ["delBtn"],
                      events: { click: function () { this.handleDelete(); } },
                      children: [
                        { type: "text", attr: { value: "从手表移除此资源" }, classList: ["delBtnTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.item && this.item.id && !this.isBuiltInFlag && String(this.item.id).indexOf("local_") !== 0); },
                      classList: ["cfbLinkBtn"],
                      events: { click: function () { this.openCreatorFeedbackPage(); } },
                      children: [
                        { type: "text", attr: { value: "向作者反馈问题/建议" }, classList: ["cfbLinkTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!(this.item && this.item.id && !this.isBuiltInFlag && String(this.item.id).indexOf("local_") !== 0); },
                      classList: ["repLinkBtn"],
                      events: { click: function () { this.openReportPage(); } },
                      children: [
                        { type: "text", attr: { value: "举报此作品" }, classList: ["repLinkTxt"] }
                      ]
                    }
                  ]
                }
              ]
            },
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
                    { type: "text", attr: { value: "作品简介" }, classList: ["secLbl"] },
                    {
                      type: "text",
                      attr: { value: function () { return (this.item && (this.item.desc || this.item.description)) || "官方合规格式打包 · Tovi Play"; } },
                      classList: function () { return ["descTxt", this.fsBodyCls]; }
                    },
                    { type: "div", attr: {}, classList: ["infoDiv"] },
                    {
                      type: "text",
                      attr: { value: function () { return "作品作者: " + (this.workAuthorName || "-"); } },
                      shown: function () { return !!this.workAuthorName; },
                      classList: ["metaLineSub"]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return "发布者: " + (this.publisherName || "-"); } },
                      shown: function () { return !!this.publisherName; },
                      classList: ["metaLineSub"]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return "上传日期: " + this.createdDateText; } },
                      shown: function () { return !!this.createdDateText; },
                      classList: ["metaLineSub"]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.tipLine; } },
                      shown: function () { return !!this.tipLine; },
                      classList: ["tipTxt"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "fontPrev" },
              repeat: { exp: function () { return this.fontPrevRows; }, value: "fp" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["descCard"],
                  children: [
                    { type: "text", attr: { value: "字体实机排版试写" }, classList: ["cmtTitle"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["fbRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["fbBtn", "fbOk"],
                          events: { click: function () { this.setFontSample("12:30 Tovi"); } },
                          children: [{ type: "text", attr: { value: "数字时间" }, classList: ["fbBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["fbBtn", "fbOk"],
                          events: { click: function () { this.setFontSample("春眠不觉晓"); } },
                          children: [{ type: "text", attr: { value: "中文诗词" }, classList: ["fbBtnTxt"] }]
                        }
                      ]
                    },
                    {
                      type: "image",
                      attr: { src: function () { return this.fontPreviewUrl || "/common/img/icon.png"; } },
                      classList: ["fontPrevImg"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "comboHdr" },
              repeat: { exp: function () { return this.comboHdrRows; }, value: "ch" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["descCard"],
                  children: [
                    { type: "text", attr: { value: function () { return "套装部件 (" + this.comboParts.length + "件·点单装)"; } }, classList: ["cmtTitle"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "comboPart" },
              repeat: { exp: function () { return this.comboParts; }, value: "cp" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["comboPartRow"],
                  events: { click: function () { this.openComboPart(this.cp); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.cp.label; } }, classList: ["comboPartTxt"] }
                  ]
                }
              ]
            },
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
                    { type: "text", attr: { value: function () { return this.fbSummaryText || "社区各机型实测: 暂无记录"; } }, classList: ["cmtTitle"] },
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
            cmtList.makeFlatCmtItemNode(),
            cmtList.makeLoadMoreRootsNode()
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.showPbgConfirm; },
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
                        { type: "text", attr: { value: "个人中心背景声明" }, classList: ["pbgTitle"] },
                        { type: "text", attr: { value: "1. 仅部分开放快应用目录写入权限的机型生效；\n2. 若存在系统只读保护、已启用官方权益背景或重启更新，可能不生效或恢复默认；\n3. 替换仅在当前手表本地生效；\n4. 首次替换自动备份原图，随时可恢复。" }, classList: ["pbgDesc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgBtn", "pbgBtnPri"],
                          events: { click: function () { this.confirmApplyPersonalBg(); } },
                          children: [{ type: "text", attr: { value: "我已知晓，立即替换" }, classList: ["pbgBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgBtn", "pbgBtnMute"],
                          events: { click: function () { this.restorePersonalBg(); } },
                          children: [{ type: "text", attr: { value: "恢复官方默认背景" }, classList: ["pbgBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgBtn", "pbgBtnCancel"],
                          events: { click: function () { this.showPbgConfirm = false; } },
                          children: [{ type: "text", attr: { value: "取消" }, classList: ["pbgBtnTxt"] }]
                        }
                      ]
                    }
                  ]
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
          classList: ["pbgMask"],
          children: [
            {
              type: "list",
              attr: {},
              classList: ["pbgScroll"],
              children: [
                {
                  type: "list-item",
                  attr: { type: "credc" },
                  classList: ["pbgWrap"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["pbgBox"],
                      children: [
                        { type: "text", attr: { value: "兑换作品二次确认" }, classList: ["pbgTitle"] },
                        { type: "text", attr: { value: function () { return this.creditConfirmDesc; } }, classList: ["pbgDesc"] },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return this.creditBalance >= this.creditPrice; },
                          classList: ["pbgBtn", "pbgBtnPri"],
                          events: { click: function () { this.confirmCreditPurchase(); } },
                          children: [{ type: "text", attr: { value: function () { return this.creditPurchasing ? "兑换中..." : ("确认消耗 " + this.creditPrice + " Credit 兑换"); } }, classList: ["pbgBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return this.creditBalance < this.creditPrice; },
                          classList: ["pbgBtn", "pbgBtnMute"],
                          events: { click: function () { this.showCreditConfirm = false; bridge.navPush("checkin"); } },
                          children: [{ type: "text", attr: { value: "余额不足 · 去签到领 Credit" }, classList: ["pbgBtnTxt"] }]
                        },
                        {
                          type: "div",
                          attr: {},
                          classList: ["pbgBtn", "pbgBtnCancel"],
                          events: { click: function () { this.showCreditConfirm = false; } },
                          children: [{ type: "text", attr: { value: "取消" }, classList: ["pbgBtnTxt"] }]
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
    style: cmtList.applyFlatCmtStyles({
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
        justifyContent: "flex-start",
        alignItems: "center",
        width: "228px",
        borderRadius: "18px",
        backgroundColor: TS.COLORS.card,
        borderWidth: "1px",
        borderColor: TS.COLORS.outline,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".heroTopRow": {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "208px"
      },
      ".heroImg": {
        width: "66px",
        height: "66px",
        borderRadius: "16px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh,
        marginRight: "10px"
      },
      ".heroInfoCol": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "132px"
      },
      ".heroTitle": {
        width: "132px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textAlign: "left",
        textOverflow: "ellipsis",
        lines: 2
      },
      ".heroTitleMq": {
        width: "132px",
        height: "24px",
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".fsTStd": { fontSize: "16px" },
      ".fsTLg": { fontSize: "18px" },
      ".fsTXl": { fontSize: "20px" },
      ".fsBStd": { fontSize: "14px" },
      ".fsBLg": { fontSize: "16px" },
      ".fsBXl": { fontSize: "18px" },
      ".heroAuthorRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "208px",
        height: "30px",
        borderRadius: "10px",
        backgroundColor: TS.COLORS.surfaceHigh,
        paddingLeft: "8px",
        paddingRight: "6px",
        marginTop: "9px",
        "opacity:active": "0.7"
      },
      ".heroAuthorLeft": { flexDirection: "row", alignItems: "center", width: "146px" },
      ".heroAuthorRight": { flexDirection: "row", alignItems: "center" },
      ".heroAuthorTxt": {
        fontSize: "13px",
        color: TS.COLORS.teal,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".heroAuthorMq": {
        width: "126px",
        height: "19px",
        fontSize: "13px",
        color: TS.COLORS.teal
      },
      ".heroAuthorLink": {
        fontSize: "12px",
        fontWeight: "bold",
        color: TS.COLORS.primary
      },
      ".ic12Arr": { width: "12px", height: "12px", marginLeft: "2px" },
      ".badgeIc13": { width: "14px", height: "14px", marginLeft: "3px" },
      ".badgeIc12": { width: "13px", height: "13px", marginLeft: "3px" },
      ".badgeIc11": { width: "12px", height: "12px", marginLeft: "3px" },
      ".heroMeta": {
        width: "132px",
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "left",
        marginTop: "3px",
        lines: 2,
        textOverflow: "ellipsis"
      },
      ".heroMetaMq": {
        width: "132px",
        height: "18px",
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "3px"
      },
      ".heroState": {
        width: "132px",
        fontSize: "12px",
        fontWeight: "bold",
        textAlign: "left",
        marginTop: "3px",
        lines: 1,
        textOverflow: "ellipsis"
      },
      ".stateHot": { color: TS.COLORS.primary },
      ".stateTeal": { color: TS.COLORS.teal },
      ".stateBlue": { color: TS.COLORS.secondary },
      ".btnCol": {
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "228px"
      },
      ".warnCard": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.errorContainer,
        paddingTop: "8px",
        paddingBottom: "8px",
        paddingLeft: "10px",
        paddingRight: "10px",
        marginBottom: "8px"
      },
      ".warnTxt": {
        width: "208px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.errorText,
        textAlign: "center"
      },
      ".progCard": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "12px",
        paddingRight: "12px",
        marginBottom: "8px"
      },
      ".progTop": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "204px",
        marginBottom: "6px"
      },
      ".progTxt": {
        width: "154px",
        height: "20px",
        fontSize: "14px",
        color: TS.COLORS.onSurface
      },
      ".progPct": {
        width: "46px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.primary,
        textAlign: "right"
      },
      ".progTrack": {
        justifyContent: "flex-start",
        alignItems: "center",
        width: "204px",
        height: "8px",
        borderRadius: "4px",
        backgroundColor: TS.COLORS.surfaceDim
      },
      ".progFill": {
        height: "8px",
        borderRadius: "4px",
        backgroundColor: TS.COLORS.primary
      },
      ".primaryBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "44px",
        borderRadius: "22px",
        "opacity:active": "0.7"
      },
      ".primaryBtnHot": { backgroundColor: TS.COLORS.primary },
      ".primaryBtnMuted": { backgroundColor: TS.COLORS.surfaceHigh },
      ".primaryBtnTxt": {
        fontSize: "16px",
        fontWeight: "bold",
        textAlign: "center"
      },
      ".primaryTxtDark": { color: TS.COLORS.onPrimary },
      ".primaryTxtLight": { color: TS.COLORS.onSurface },
      ".socialRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        marginTop: "8px"
      },
      ".socBtn": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "72px",
        height: "34px",
        borderRadius: "17px",
        "opacity:active": "0.7"
      },
      ".ic14Btn": { width: "14px", height: "14px", marginRight: "3px" },
      ".socTxt": { fontSize: "12px", fontWeight: "bold", textAlign: "center" },
      ".starIc20": { width: "20px", height: "20px" },
      ".likeBtnOn": { backgroundColor: TS.COLORS.primaryContainer },
      ".likeBtnOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".rateCard": {
        flexDirection: "column",
        alignItems: "center",
        width: "228px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "6px",
        paddingBottom: "6px",
        marginTop: "8px"
      },
      ".rateRow": { width: "176px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".starTap": { width: "30px", height: "26px", justifyContent: "center", alignItems: "center" },
      ".rateMeta": { fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px", textAlign: "center" },
      ".secLbl": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurfaceVariant, marginBottom: "4px" },
      ".pbgMask": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.88)", justifyContent: "center", alignItems: "center" },
      ".pbgScroll": { width: "240px", height: "240px" },
      ".pbgWrap": { width: "240px", justifyContent: "center", alignItems: "center", paddingTop: "10px", paddingBottom: "14px" },
      ".pbgBox": { width: "220px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "12px", paddingBottom: "12px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".pbgTitle": { width: "200px", fontSize: "15px", fontWeight: "bold", color: TS.COLORS.secondary, textAlign: "center", marginBottom: "6px" },
      ".pbgDesc": { width: "200px", fontSize: "12px", lineHeight: "17px", color: TS.COLORS.onSurfaceBody, marginBottom: "8px" },
      ".pbgBtn": { width: "198px", height: "34px", borderRadius: "17px", justifyContent: "center", alignItems: "center", marginTop: "6px", "opacity:active": "0.75" },
      ".pbgBtnPri": { backgroundColor: TS.COLORS.primary },
      ".pbgBtnMute": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pbgBtnCancel": { backgroundColor: "#262830" },
      ".pbgBtnTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".likeTxtOn": { color: TS.COLORS.primary },
      ".likeTxtOff": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody },
      ".secBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "40px",
        borderRadius: "20px",
        backgroundColor: TS.COLORS.secondaryContainer,
        marginTop: "8px",
        "opacity:active": "0.7"
      },
      ".secBtnTxt": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.secondary,
        textAlign: "center"
      },
      ".delBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "38px",
        borderRadius: "19px",
        backgroundColor: TS.COLORS.errorContainer,
        marginTop: "8px",
        "opacity:active": "0.7"
      },
      ".delBtnTxt": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.errorText,
        textAlign: "center"
      },
      ".descCard": {
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "flex-start",
        width: "228px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "12px",
        paddingRight: "12px"
      },
      ".descTxt": {
        width: "204px",
        fontSize: "15px",
        color: TS.COLORS.onSurfaceBody
      },
      ".infoDiv": {
        width: "204px",
        height: "1px",
        backgroundColor: TS.COLORS.outline,
        marginTop: "8px",
        marginBottom: "4px"
      },
      ".metaLineSub": {
        width: "204px",
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "4px"
      },
      ".tipTxt": {
        width: "204px",
        fontSize: "14px",
        color: TS.COLORS.secondary,
        marginTop: "6px"
      },
      ".cmtHdrCard": {
        flexDirection: "column",
        width: "228px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "12px",
        paddingRight: "12px"
      },
      ".cmtTopRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "204px"
      },
      ".cmtTitle": {
        fontSize: "16px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".cmtAddBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "72px",
        height: "28px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.primaryContainer,
        "opacity:active": "0.7"
      },
      ".cmtAddTxt": {
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.primary
      },
      ".cmtEmpty": {
        width: "204px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "6px"
      },
      ".cmtRowWrap": {
        flexDirection: "column",
        alignItems: "center",
        width: "240px",
        marginBottom: "8px"
      },
      ".cmtThreadCard": {
        flexDirection: "column",
        width: "228px",
        borderRadius: "16px",
        backgroundColor: "#16181F",
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".cmtMainRow": {
        flexDirection: "row",
        alignItems: "flex-start",
        width: "208px"
      },
      ".cmtMainAvStack": { width: "36px", height: "36px" },
      ".cmtMainAvPad": { width: "36px", height: "36px", justifyContent: "center", alignItems: "center" },
      ".cmtMainAv": {
        width: "28px",
        height: "28px",
        borderRadius: "14px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".cmtMainHf": { width: "36px", height: "36px", objectFit: "contain" },
      ".cmtSubAvStack": { width: "28px", height: "28px" },
      ".cmtSubAvPad": { width: "28px", height: "28px", justifyContent: "center", alignItems: "center" },
      ".cmtSubAv": {
        width: "22px",
        height: "22px",
        borderRadius: "11px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.card
      },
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
      ".likeBtn": { width: "228px", height: "34px", borderRadius: "17px", alignItems: "center", justifyContent: "center", marginTop: "8px", "opacity:active": "0.75" },
      ".repLinkBtn": { width: "228px", height: "32px", borderRadius: "16px", backgroundColor: "#221618", alignItems: "center", justifyContent: "center", marginTop: "8px" },
      ".repLinkTxt": { fontSize: "12px", color: "#FCA5A5" },
      ".cmtMainCol": {
        flexDirection: "column",
        alignItems: "flex-start",
        width: "172px",
        paddingLeft: "8px",
        "opacity:active": "0.75"
      },
      ".cmtHeadRow": {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "164px",
        height: "20px"
      },
      ".cmtAuthor": {
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".cmtAuthorOwner": {
        color: TS.COLORS.primary
      },
      ".cmtOwnerTag": {
        fontSize: "11px",
        fontWeight: "bold",
        color: TS.COLORS.onPrimary,
        backgroundColor: TS.COLORS.primary,
        borderRadius: "4px",
        paddingLeft: "4px",
        paddingRight: "4px",
        marginLeft: "4px"
      },
      ".cmtTime": {
        fontSize: "12px",
        color: TS.COLORS.onSurfaceVariant,
        marginLeft: "4px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".cmtBody": {
        width: "164px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceBody,
        marginTop: "3px"
      },
      ".cmtNestedBox": {
        flexDirection: "column",
        width: "208px",
        borderRadius: "12px",
        backgroundColor: "#242834",
        paddingTop: "8px",
        paddingBottom: "8px",
        paddingLeft: "8px",
        paddingRight: "8px",
        marginTop: "8px"
      },
      ".cmtSubRowFirst": {
        flexDirection: "row",
        alignItems: "flex-start",
        width: "192px"
      },
      ".cmtSubRow": {
        flexDirection: "row",
        alignItems: "flex-start",
        width: "192px",
        marginTop: "8px"
      },
      ".cmtSubCol": {
        flexDirection: "column",
        alignItems: "flex-start",
        width: "164px",
        paddingLeft: "6px",
        "opacity:active": "0.75"
      },
      ".cmtSubHeadRow": {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "158px",
        height: "19px"
      },
      ".cmtMoreRow": {
        justifyContent: "center",
        alignItems: "center",
        width: "192px",
        height: "26px",
        borderRadius: "10px",
        backgroundColor: "#1E293B",
        marginTop: "8px",
        "opacity:active": "0.7"
      },
      ".cmtSubAuthor": {
        fontSize: "13px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".cmtSubTime": {
        fontSize: "11px",
        color: TS.COLORS.onSurfaceVariant,
        marginLeft: "4px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".cmtSubBody": {
        width: "158px",
        fontSize: "14px",
        color: "#D5DAE6",
        marginTop: "2px"
      },
      ".cmtMoreTxt": {
        fontSize: "13px",
        fontWeight: "bold",
        color: "#60A5FA",
        textAlign: "center"
      },
      ".fbRow": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "204px",
        marginTop: "8px"
      },
      ".fbBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "98px",
        height: "30px",
        borderRadius: "15px",
        "opacity:active": "0.7"
      },
      ".fbOk": { backgroundColor: TS.COLORS.tealContainer },
      ".fbOkAct": { backgroundColor: TS.COLORS.teal },
      ".fbBad": { backgroundColor: TS.COLORS.errorContainer },
      ".fbBadAct": { backgroundColor: TS.COLORS.primary },
      ".fbBtnTxt": {
        fontSize: "12px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textAlign: "center"
      },
      ".fontPrevImg": {
        width: "204px",
        height: "54px",
        borderRadius: "10px",
        marginTop: "8px",
        objectFit: "contain",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".comboPartRow": {
        justifyContent: "center",
        alignItems: "flex-start",
        width: "228px",
        height: "34px",
        borderRadius: "12px",
        backgroundColor: TS.COLORS.surfaceHigh,
        paddingLeft: "12px",
        paddingRight: "12px",
        "opacity:active": "0.7"
      },
      ".comboPartTxt": {
        width: "204px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceBody
      },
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
    }),
    vm: {
      data: function () {
        return {
          id: "",
          itemJson: "",
          isLocalOnly: "",
          isBuiltIn: "",
          instState: -1,
          item: null,
          caps: null,
          isBuiltInFlag: false,
          isLocalOnlyFlag: false,
          unsupReason: "",
          iconRiskArmed: false,
          iconRiskConfirmed: false,
          showPbgConfirm: false,
          showCreditConfirm: false,
          creditPrice: 0,
          creditLocked: false,
          creditBalance: 0,
          creditPurchasing: false,
          creditConfirmDesc: "",
          loadingItem: false,
          loadErr: "",
          localState: -1,
          busy: false,
          dlPct: 0,
          dlStatus: "",
          guardWarn: "",
          riskBannerText: "",
          isFav: false,
          fbSummaryText: "",
          fbModelsText: "",
          myFbStatus: "",
          fontSample: "Tovi 12:30",
          fontPreviewUrl: "",
          apiBase: cache.DEFAULT_API_BASE,
          comboParts: [],
          fontPrevRows: [],
          comboHdrRows: [],
          feedbackRows: [],
          cmtHdrRows: [],
          authorNameShort: "",
          publisherName: "",
          workAuthorName: "",
          createdDateText: "",
          authorBadgeIcon: "",
          authorLine: "",
          metaLine: "",
          stateLine: "",
          stateCls: "stateBlue",
          tipLine: "",
          likeBtnText: "点赞 0",
          myRating: 0,
          urgeCount: 0,
          rateMetaLine: "点星评分 · 热度 0",
          comments: [],
          cmtRows: [],
          cmtMoreRows: [],
          cmtMoreLabel: "",
          cmtVisibleRoots: 8,
          pendingDelCid: "",
          expandedThreads: {},
          cmtLoading: false,
          primaryBtnText: "下载并立即应用",
          primaryBtnCls: "primaryBtnHot",
          primaryTxtCls: "primaryTxtLight",
          fsTitleCls: "fsTStd",
          fsBodyCls: "fsBStd",
          subMode: "head",
          mqOn: false,
          mqScrollAmount: "25"
        };
      },
      syncUi: function () {
        if (!this.item) {
          this.authorNameShort = "";
          this.publisherName = "";
          this.workAuthorName = "";
          this.createdDateText = "";
          this.authorBadgeIcon = "";
          this.authorLine = "";
          this.fontPrevRows = [];
          this.comboHdrRows = [];
          this.feedbackRows = [];
          this.cmtHdrRows = [];
          this.metaLine = this.loadingItem ? "联网拉取中..." : "";
          this.stateLine = "";
          this.tipLine = "";
          this.riskBannerText = "";
          this.comboParts = [];
          this.likeBtnText = "点赞 0";
          this.primaryBtnText = "请稍候...";
          this.primaryBtnCls = "primaryBtnMuted";
          this.primaryTxtCls = "primaryTxtLight";
          return;
        }
        var rtype = Number(this.item.resType || 9);
        var tLabel = TS.TYPE_LABELS[String(rtype)] || (this.item.category || "资源");
        var pub = String(this.item.publisher || this.item.author || "Tovi工作室");
        var wa = String(this.item.workAuthor || pub);
        this.publisherName = pub;
        this.workAuthorName = wa;
        this.authorNameShort = pub.length > 7 ? (pub.slice(0, 6) + "..") : pub;
        this.authorBadgeIcon = TS.badgeIconSrc(this.item.authorBadge);
        this.authorLine = "发布者: " + this.authorNameShort;
        this.createdDateText = this.item.createdAtText ? String(this.item.createdAtText).slice(0, 16) : "";
        var dlCnt = Number(this.item.downloads || 0);
        var lkCnt = Number(this.item.likes || 0);
        this.likeBtnText = (this.item.liked ? "已赞 " : "点赞 ") + lkCnt + "  ·  下载" + dlCnt;
        this.myRating = Number(this.item.myRating || 0);
        this.urgeCount = Number(this.item.urgeCount || 0);
        var rCnt = Number(this.item.ratingCount || 0);
        var rAvg = Number(this.item.ratingAvg || 0);
        var hSc = Number(this.item.hotScore || 0);
        this.rateMetaLine = (rCnt > 0 ? (rAvg.toFixed(1) + "分(" + rCnt + ")") : "点星评分") + " · 下载" + dlCnt + " · 热度" + hSc;
        var cs = this.item.compatSummary || null;
        if (cs) {
          this.riskBannerText = cs.riskBanner || "";
          this.fbSummaryText = "社区实测: " + Number(cs.okCount || 0) + "可用 · " + Number(cs.failCount || 0) + "异常";
          if (cs.byModel && cs.byModel.length) {
            var mArr = [];
            for (var mi = 0; mi < cs.byModel.length && mi < 4; mi++) {
              var bm = cs.byModel[mi];
              mArr.push(String(bm.model || "?") + ":" + Number(bm.ok || 0) + "可用/" + Number(bm.fail || 0) + "异常");
            }
            this.fbModelsText = mArr.join(" · ");
          } else {
            this.fbModelsText = "";
          }
          this.myFbStatus = (cs.myVote && cs.myVote.status) ? String(cs.myVote.status) : "";
        }
        if (rtype === 19 && this.item.id && String(this.item.id).indexOf("local_") !== 0) {
          this.fontPreviewUrl = String(this.apiBase || cache.DEFAULT_API_BASE) + "/api/v1/font/preview?id=" + encodeURIComponent(String(this.item.id)) + "&text=" + encodeURIComponent(this.fontSample || "Tovi 12:30");
        } else {
          this.fontPreviewUrl = "";
        }
        var hasComboIcon = false;
        if (this.item.isCombo && this.item.parts && this.item.parts.length) {
          var cpOut = [];
          for (var pi = 0; pi < this.item.parts.length; pi++) {
            var pt = this.item.parts[pi];
            if (!pt) continue;
            if (Number(pt.resType) === 10) hasComboIcon = true;
            var ptLbl = TS.TYPE_LABELS[String(pt.resType || 9)] || (pt.category || "部件");
            cpOut.push({
              id: pt.id,
              label: (pi + 1) + ". [" + ptLbl + "] " + String(pt.name || pt.id).slice(0, 12),
              raw: pt
            });
          }
          this.comboParts = cpOut;
        } else {
          this.comboParts = [];
        }
        var isCloudItem = !!(this.item && this.item.id && !this.isBuiltInFlag && String(this.item.id).indexOf("local_") !== 0);
        var wantFont = !!(rtype === 19 && isCloudItem && this.fontPreviewUrl);
        var wantCombo = !!(this.item.isCombo && this.comboParts && this.comboParts.length > 0);
        if (wantFont !== (this.fontPrevRows.length > 0)) this.fontPrevRows = wantFont ? [1] : [];
        if (wantCombo !== (this.comboHdrRows.length > 0)) this.comboHdrRows = wantCombo ? [1] : [];
        if (isCloudItem !== (this.feedbackRows.length > 0)) this.feedbackRows = isCloudItem ? [1] : [];
        if (isCloudItem !== (this.cmtHdrRows.length > 0)) this.cmtHdrRows = isCloudItem ? [1] : [];
        var sup = (this.caps && !this.isBuiltInFlag && !this.isLocalOnlyFlag && this.localState !== 0 && this.localState !== 1 && rtype !== 21)
          ? bridge.getCategorySupport(this.caps, this.item.isCombo ? "theme" : (rtype || this.item.category))
          : { supported: true };
        this.unsupReason = sup.supported ? "" : (sup.reason || "当前机型固件不支持");
        if (this.unsupReason && !this.guardWarn) {
          this.guardWarn = this.unsupReason + " · 点看指南";
        } else if (!this.unsupReason && this.guardWarn && this.guardWarn.indexOf("点看指南") >= 0) {
          this.guardWarn = "";
        }
        if (this.item.isCombo) {
          this.metaLine = "套装 · " + (this.item.parts ? this.item.parts.length : 0) + "件 · 下载" + dlCnt + " 赞" + lkCnt;
        } else {
          var parts = [tLabel];
          if (this.item.scaledFor) parts.push("全屏" + String(this.item.scaledFor));
          else if (this.item.resolution && this.item.resolution !== "240x240") parts.push(String(this.item.resolution));
          if (this.item.sizeKb) parts.push(this.item.sizeKb + "KB");
          if (this.item.diyCode) parts.push("码:" + this.item.diyCode);
          parts.push("下载" + dlCnt + " 赞" + lkCnt);
          this.metaLine = parts.join(" · ");
        }
        if (this.unsupReason) {
          this.stateLine = "当前机型受限";
        } else if (this.item.isCombo) {
          this.stateLine = hasComboIcon && this.caps && this.caps.iconRiskWarning ? "含图标包(非ND02有黑屏风险)" : "支持整套一键安装";
        } else if (this.localState === 1) {
          this.stateLine = "当前正在使用";
        } else if (this.localState === 0) {
          this.stateLine = "已下载到手表";
        } else if (rtype === 21) {
          this.stateLine = "8:9 背景 · 仅部分机型生效";
        } else if (rtype === 15) {
          this.stateLine = "支持壁纸直装与相册设置";
        } else {
          this.stateLine = "未安装";
        }
        this.stateCls = this.unsupReason ? "stateHot" : (this.localState === 1 ? "stateHot" : (this.localState === 0 ? "stateTeal" : "stateBlue"));

        if (rtype === 21) {
          this.tipLine = "个人中心主页背景仅作用于本地开放目录写权限的机型，替换前将弹出声明并自动备份原图";
        } else if (rtype === 19) {
          this.tipLine = "应用全局字体后，重启快应用或切换页面即生效";
        } else if (rtype === 10 && this.caps && this.caps.iconRiskWarning && !this.isBuiltInFlag) {
          this.tipLine = "提示: 非ND02机型换图标存在黑屏风险，应用需二次确认";
        } else if (rtype === 8) {
          this.tipLine = "头像框已在本地切换；注：部分固件微聊可能优先读取云端装扮";
        } else if (rtype === 15) {
          this.tipLine = "主按钮直接写入系统壁纸库；也可点下方存相册设照片/壁纸";
        } else {
          this.tipLine = "";
        }

        this.creditPrice = Math.max(0, Number(this.item.creditPrice || 0));
        this.creditLocked = !!(this.creditPrice > 0 && !this.item.unlocked && !this.item.isOwner);
        if (this.busy) {
          this.primaryBtnText = this.dlPct >= 80 ? ("系统处理中 " + this.dlPct + "%") : "下载中 (点此取消)";
          this.primaryBtnCls = "primaryBtnMuted";
          this.primaryTxtCls = "primaryTxtLight";
        } else if (this.creditLocked) {
          this.primaryBtnText = "消耗 " + this.creditPrice + " Credit 兑换解锁";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        } else if (this.unsupReason) {
          this.primaryBtnText = (sup.canAlbumDirect && this.item.albumImgUrl) ? "改用相册直装" : "当前机型不支持(点看指南)";
          this.primaryBtnCls = "primaryBtnMuted";
          this.primaryTxtCls = "primaryTxtLight";
        } else if (rtype === 10 && !this.isBuiltInFlag && this.iconRiskArmed) {
          this.primaryBtnText = "再点一次确认换图标(有风险)";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        } else if (this.item.isCombo) {
          this.primaryBtnText = "一键安装整套主题";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        } else if (rtype === 21) {
          this.primaryBtnText = "更换个人中心背景";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        } else if (rtype === 15 && !this.item.resUrl) {
          this.primaryBtnText = "下载壁纸并设桌面";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        } else if (this.localState === 1) {
          this.primaryBtnText = (rtype === 7 || rtype === 8 || rtype === 15) ? "重新应用此装扮" : "当前使用中";
          this.primaryBtnCls = "primaryBtnMuted";
          this.primaryTxtCls = "primaryTxtLight";
        } else if (this.localState === 0) {
          this.primaryBtnText = "立即应用";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        } else {
          this.primaryBtnText = rtype === 15 ? "下载并应用壁纸" : "下载并立即应用";
          this.primaryBtnCls = "primaryBtnHot";
          this.primaryTxtCls = "primaryTxtDark";
        }
      },
      onInit: function (params) {
        var self = this;
        bridge.enableSwipeBack();
        var rp = bridge.getRouterParams() || {};
        var rawJson = (params && params.itemJson) || rp.itemJson || self.itemJson;
        var itemId = (params && params.id) || rp.id || self.id;
        var isLocalParam = String((params && params.isLocalOnly) || rp.isLocalOnly || self.isLocalOnly || "0") === "1";
        var builtInParam = String((params && params.isBuiltIn) || rp.isBuiltIn || self.isBuiltIn || "0") === "1";
        self._itemId = itemId;
        self._timers = [];
        self._initStarted = true;
        self._perf = perf.enterPage(true);
        cache.getApiBase(function (b) {
          if (b && b !== self.apiBase) {
            self.apiBase = b;
            self.syncUi();
          }
        });
        if (rawJson) {
          try { self.item = JSON.parse(String(rawJson)); } catch (e) {}
        }
        self.isBuiltInFlag = builtInParam || !!(self.item && self.item.isBuiltIn);
        self.isLocalOnlyFlag = isLocalParam || !!(self.item && self.item.isLocalOnly);
        var stInit = Number((params && params.instState !== undefined) ? params.instState : (rp.instState !== undefined ? rp.instState : self.instState));
        if (!isNaN(stInit) && stInit >= 0) {
          self.localState = isLocalParam ? (stInit === 2 ? 1 : 0) : stInit;
        }
        self.syncUi();
        self.syncFont();
        bridge.probeCapabilities(false, function (c) {
          self.caps = c;
          self.syncUi();
        });
        if (itemId && String(itemId).indexOf("local_") !== 0 && !self.isBuiltInFlag) {
          self.fetchById(!!self.item);
          self._perf.defer(function () {
            self.loadComments();
            self.loadFavoriteFlag();
          }, 220);
        } else if (self.isLocalOnlyFlag && !self.isBuiltInFlag && self.item && self.item.resKey && /^\d+$/.test(String(self.item.resKey))) {
          api.lookupItemByRes(self.item.resType, self.item.resKey, function (lok, lres) {
            if (lok && lres && lres.item) {
              self.item = lres.item;
              self._itemId = lres.item.id;
              self.syncUi();
              self._perf.defer(function () {
                self.loadComments();
                self.loadFavoriteFlag();
              }, 160);
            }
          });
        }
        if (self.item) {
          self._perf.defer(function () { self.checkLocalState(); }, 140);
        }
      },
      onShow: function () {
        if (this._initStarted) {
          this._initStarted = false;
          return;
        }
        this.syncFont();
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._composerDone && def._composerDone.mode === "comment") {
          def._composerDone = null;
          this.loadComments();
        }
        this.checkLocalState();
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
        perf.trimMemory(cache);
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
      onDestroy: function () {
        this._destroyed = true;
        this.busy = false;
        if (this._perf) this._perf.destroy();
        if (this._timers && this._timers.length) {
          for (var i = 0; i < this._timers.length; i++) clearTimeout(this._timers[i]);
          this._timers = [];
        }
        if (this._dlHandle && this._dlHandle.cancel) {
          this._dlHandle.cancel();
          this._dlHandle = null;
        }
      },
      ensureTokenThen: function (cb) {
        cache.getPref("tovi_watch_token", "", function (tok) {
          if (tok) {
            cb(tok);
            return;
          }
          bridge.ensureWatchBinding(false, function (ok, res) {
            var nt = (ok && res && res.token) ? String(res.token) : "";
            cb(nt);
          });
        });
      },
      loadFavoriteFlag: function () {
        var self = this;
        var iid = (self.item && self.item.id) || self._itemId || self.id;
        if (!iid || String(iid).indexOf("local_") === 0) return;
        self.ensureTokenThen(function (tok) {
          if (!tok) return;
          api.getFavorites(tok, function (ok, res) {
            if (ok && res && res.favorites) {
              var found = false;
              for (var i = 0; i < res.favorites.length; i++) {
                if (String(res.favorites[i]) === String(iid)) { found = true; break; }
              }
              self.isFav = found;
            }
          });
        });
      },
      handleToggleFav: function () {
        var self = this;
        if (!self.item || !self.item.id) return;
        self.ensureTokenThen(function (tok) {
          if (!tok) {
            bridge.toast("网络异常，暂无法获取手表身份");
            return;
          }
          var want = !self.isFav;
          api.toggleFavorite(tok, self.item.id, want, function (ok, res, err) {
            if (ok && res && res.ok !== false) {
              self.isFav = want;
              bridge.toast(want ? "已加入收藏夹" : "已移除收藏");
            } else {
              var em = api.humanError(res, err, "收藏失败");
              bridge.toast(em);
            }
          });
        });
      },
      submitFeedback: function (status) {
        var self = this;
        if (!self.item || !self.item.id) return;
        self.ensureTokenThen(function (tok) {
          if (!tok) {
            bridge.toast("网络异常，暂无法提交反馈");
            return;
          }
          api.submitItemFeedback(self.item.id, {
            status: status,
            reason: status === "fail" ? "black_screen" : "",
            model: (self.caps && self.caps.model) || "",
            firmware: (self.caps && self.caps.firmware) || ""
          }, function (ok, res, err) {
            if (ok && res && res.summary) {
              self.item.compatSummary = res.summary;
              self.syncUi();
              bridge.toast(status === "ok" ? "感谢反馈实测可用！" : "已提交异常预警");
            } else {
              bridge.toast(api.humanError(res, err, "反馈提交失败"));
            }
          });
        });
      },
      setFontSample: function (txt) {
        this.fontSample = String(txt || "Tovi 12:30");
        this.syncUi();
      },
      openComboPart: function (cp) {
        if (!cp || !cp.raw) return;
        bridge.navPush("detail", {
          id: cp.raw.id,
          itemJson: JSON.stringify(cp.raw)
        });
      },
      fetchById: function (silent) {
        var self = this;
        var iid = self._itemId || self.id;
        if (!iid) return;
        if (!silent) {
          self.loadingItem = true;
          self.loadErr = "";
        }
        api.getItemDetail(String(iid), function (ok, res, err) {
          self.loadingItem = false;
          if (ok && res && res.item) {
            self.item = res.item;
            self.loadErr = "";
            self.syncUi();
            self.checkLocalState();
          } else if (!silent && !self.item) {
            self.loadErr = api.humanError(res, err, "加载详情失败");
            self.syncUi();
          }
        });
      },
      rebuildCmtRows: function () {
        var apiOrigin = (this.apiBase || (cache && cache.DEFAULT_API_BASE) || "https://api.example.com");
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
        var iid = (self.item && self.item.id) || self._itemId || self.id || "";
        if (!cid || !iid) return;
        if (self.pendingDelCid !== cid) {
          self.pendingDelCid = cid;
          self.rebuildCmtRows();
          bridge.toast("再点一次确认删除这条评论");
          return;
        }
        self.pendingDelCid = "";
        self.rebuildCmtRows();
        api.deleteComment(iid, cid, function (ok, res, err) {
          if (ok && res && res.ok) {
            bridge.toast("评论已删除");
            self.loadComments();
          } else {
            bridge.toast(api.humanError(res, err, "删除评论失败"));
          }
        });
      },
      openCreatorFeedbackPage: function () {
        var iid = (this.item && this.item.id) || this._itemId || "";
        if (!iid) return;
        var p = { itemId: String(iid), itemType: "theme", itemName: String((this.item && this.item.name) || iid) };
        try {
          if (this.$app && this.$app.$def && this.$app.$def.data) this.$app.$def.data._cfbPayload = p;
        } catch (e0) {}
        bridge.navPush("cfeedback", p);
      },
      openReportPage: function () {
        var iid = (this.item && this.item.id) || this._itemId || "";
        if (!iid) return;
        var p = { itemId: String(iid), itemType: "theme", itemName: String((this.item && this.item.name) || iid) };
        try {
          if (this.$app && this.$app.$def && this.$app.$def.data) this.$app.$def.data._reportPayload = p;
        } catch (e0) {}
        bridge.navPush("report", p);
      },
      loadComments: function () {
        var self = this;
        var iid = (self.item && self.item.id) || self._itemId || self.id;
        if (!iid) return;
        self.cmtLoading = true;
        api.getComments(iid, function (ok, res) {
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
      handleRateStars: function (s) {
        var self = this;
        if (!self.item || !self.item.id) return;
        api.rateItem(self.item.id, s, function (ok, res) {
          if (!ok || !res || !res.ok) {
            bridge.toast((res && res.error) || "评分失败");
            return;
          }
          self.myRating = s;
          self.item.myRating = s;
          self.item.ratingAvg = Number(res.ratingAvg || s);
          self.item.ratingCount = Number(res.ratingCount || 1);
          if (res.hotScore !== undefined) self.item.hotScore = Number(res.hotScore);
          self.rateMetaLine = self.item.ratingAvg.toFixed(1) + "分(" + self.item.ratingCount + "评) · 热度 " + Number(self.item.hotScore || 0);
          bridge.toast("已打 " + s + " 星");
        });
      },
      handleUrgeAuthor: function () {
        var self = this;
        if (!self.item || !self.item.id) return;
        api.urgeItem(self.item.id, function (ok, res) {
          if (!ok || !res || !res.ok) {
            bridge.toast((res && res.error) || "催更失败");
            return;
          }
          self.urgeCount = Number(res.urgeCount || (self.urgeCount + 1));
          self.item.urgeCount = self.urgeCount;
          if (res.hotScore !== undefined) self.item.hotScore = Number(res.hotScore);
          var rCnt = Number(self.item.ratingCount || 0);
          var rAvg = Number(self.item.ratingAvg || 0);
          self.rateMetaLine = (rCnt > 0 ? (rAvg.toFixed(1) + "分(" + rCnt + "评)") : "点星评分") + " · 热度 " + Number(self.item.hotScore || 0);
          bridge.toast("已催更作者");
        });
      },
      handleToggleLike: function () {
        var self = this;
        if (!self.item || !self.item.id) return;
        self.ensureTokenThen(function (tok) {
          if (!tok) {
            bridge.toast("网络异常，暂无法点赞");
            return;
          }
          api.toggleLike(self.item.id, function (ok, res, err) {
            if (ok && res && res.ok !== false) {
              self.item.liked = !!res.liked;
              self.item.likes = Number(res.likes || 0);
              self.syncUi();
              bridge.toast(res.liked ? "已点赞" : "已取消赞");
            } else {
              bridge.toast(api.humanError(res, err, "点赞失败"));
            }
          });
        });
      },
      openAuthorPage: function () {
        if (!this.item) return;
        bridge.navPush("author", {
          token: this.item.authorToken || "OFFICIAL",
          name: this.item.publisher || this.item.author || "Tovi工作室"
        });
      },
      openCommentAuthor: function (cm, ev) {
        this._avatarTappedTs = Date.now();
        if (ev && ev.stopPropagation) {
          try { ev.stopPropagation(); } catch (eStop) {}
        }
        if (!cm || !cm.authorToken) return;
        bridge.navPush("author", {
          token: cm.authorToken,
          name: cm.author || "表友"
        });
      },
      openCommentImages: function (cm, ev) {
        this._imgTappedTs = Date.now();
        if (ev && ev.stopPropagation) {
          try { ev.stopPropagation(); } catch (eStop) {}
        }
        var rawList = (cm && cm.images && cm.images.length) ? cm.images : [];
        var imgs = [];
        var apiOrigin = (cache && cache.DEFAULT_API_BASE) || "https://play.tovistudio.top";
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
        var iid = (self.item && self.item.id) || self._itemId || self.id;
        if (!iid) return;
        var isReply = !!(replyCm && replyCm.id);
        self.ensureTokenThen(function (tok) {
          if (!tok) {
            bridge.toast("网络异常，暂无法评论");
            return;
          }
          var cPayload = {
            mode: "comment",
            itemId: String(iid),
            itemName: String((self.item && self.item.name) || ""),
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
        });
      },
      openPreview: function () {
        if (!this.item) return;
        var img = this.item.albumImgUrl || this.item.previewUrl || this.item.thumbUrl || "";
        if (!img) return;
        bridge.navPush("preview", { title: this.item.name || "大图预览", imgUrl: img });
      },
      checkLocalState: function () {
        var self = this;
        self.syncUi();
        if (!self.item) return;
        bridge.getMergedState(function (ok, state) {
          if (!self.item) return;
          var st = bridge.lookupStateForItem(state, self.item);
          self.localState = st;
          self.syncUi();
        });
      },
      cancelDl: function () {
        if (this._dlHandle && this._dlHandle.cancel) {
          this._dlHandle.cancel();
          this._dlHandle = null;
        }
        this.busy = false;
        this.dlPct = 0;
        this.dlStatus = "";
        this.syncUi();
        bridge.toast("已取消");
      },
      confirmApplyPersonalBg: function () {
        var self = this;
        self.showPbgConfirm = false;
        if (!self.item) return;
        var bgUrl = String(self.item.albumImgUrl || self.item.previewUrl || "");
        var bgFb = String(self.item.previewUrlFallback || self.item.previewUrl || "");
        if (!bgUrl) { bridge.toast("缺少背景图片地址"); return; }
        self.busy = true;
        self.dlPct = 10;
        self.dlStatus = "准备替换个人中心背景...";
        self.syncUi();
        bridge.applyPersonalCenterBgFromUrl(
          bgUrl,
          bgFb,
          function (pct, st) {
            self.dlPct = Number(pct || 0);
            self.dlStatus = String(st || "处理中...");
            self.syncUi();
          },
          function (ok, msg) {
            self.busy = false;
            self.dlPct = ok ? 100 : 0;
            self.dlStatus = "";
            self.syncUi();
            bridge.toast(msg || (ok ? "已新增至个人中心背景库" : "新增失败"));
            if (ok && self.item && self.item.id) {
              api.recordDownload(self.item.id, function () {});
            }
          },
          String((self.item && self.item.name) || "商店背景")
        );
      },
      restorePersonalBg: function () {
        this.showPbgConfirm = false;
        bridge.restorePersonalCenterBg(function (ok, msg) {
          bridge.toast(msg || (ok ? "已恢复官方默认背景" : "恢复失败"));
        });
      },
      openCreditConfirm: function () {
        var self = this;
        if (!self.item) return;
        api.getCreditsMe(function (ok, data) {
          var bal = (ok && data && data.ok && data.credits) ? Number(data.credits.balance || 0) : 0;
          self.creditBalance = bal;
          var p = self.creditPrice;
          var nm = String(self.item.name || self.item.id || "作品");
          self.creditConfirmDesc = "作品：" + nm + "\n需要消耗：" + p + " Credit\n当前余额：" + bal + " Credit" +
            (bal >= p ? ("\n兑换后剩余：" + (bal - p) + " Credit\n兑换后永久绑定账号，不重复扣费。") : ("\n余额不足（还差 " + (p - bal) + " Credit），可通过每日签到免费获取。"));
          self.showCreditConfirm = true;
        });
      },
      confirmCreditPurchase: function () {
        var self = this;
        if (self.creditPurchasing || !self.item) return;
        self.creditPurchasing = true;
        api.purchaseWork("theme", self.item.id, function (ok, res, err) {
          self.creditPurchasing = false;
          if (!ok || !res || !res.ok) {
            bridge.toast(api.humanError(res, err, "兑换失败"));
            return;
          }
          self.showCreditConfirm = false;
          if (res.item) self.item = res.item;
          else { self.item.unlocked = true; self.item.locked = false; }
          self.creditLocked = false;
          bridge.toast(res.message || "兑换成功，已永久解锁");
          self.syncUi();
        });
      },
      handlePrimary: function () {
        var self = this;
        if (self.busy) {
          self.cancelDl();
          return;
        }
        if (!self.item) return;
        if (self.creditLocked && self.creditPrice > 0) {
          self.openCreditConfirm();
          return;
        }
        var rtype = Number(self.item.resType || 9);
        if (self.unsupReason) {
          var sup = bridge.getCategorySupport(self.caps, self.item.isCombo ? "theme" : (rtype || self.item.category));
          if (sup.canAlbumDirect && self.item.albumImgUrl) {
            self.handleAlbumInstall();
          } else {
            bridge.toast(self.unsupReason);
            bridge.navPush("guide");
          }
          return;
        }
        if (self.item.isCombo) {
          self.installCombo();
          return;
        }
        if (rtype === 21) {
          self.showPbgConfirm = true;
          return;
        }
        if (rtype === 10 && !self.isBuiltInFlag && self.caps && self.caps.iconRiskWarning && !self.iconRiskConfirmed && !self.item.iconCompatMode) {
          if (!self.iconRiskArmed) {
            self.iconRiskArmed = true;
            self.guardWarn = "非ND02换图标有黑屏风险，再点下方确认继续";
            self.syncUi();
            bridge.toast("非ND02有风险，再点一次确认");
            return;
          }
          self.iconRiskArmed = false;
          self.iconRiskConfirmed = true;
          self.guardWarn = "";
        }
        if (rtype === 15 && ((!self.item.resUrl) || (self.item.albumImgUrl && self.caps && (self.caps.tier === "partial" || self.caps.tier === "legacy_album")))) {
          self.handleAlbumInstall();
          return;
        }
        if (self.localState === 1 && rtype !== 7 && rtype !== 8 && rtype !== 15) {
          bridge.toast("当前正在使用");
          return;
        }
        if (self.localState === 0 || (self.localState === 1 && (rtype === 7 || rtype === 8 || rtype === 15))) {
          bridge.applyTheme(rtype, self.item.resKey, self.item.name, function (ok, msg) {
            bridge.toast(msg);
            if (ok) {
              self.localState = 1;
              self.syncUi();
              var t1 = setTimeout(function () { self.checkLocalState(); }, 650);
              if (self._timers) self._timers.push(t1);
            }
          });
          return;
        }
        if (bridge.isDownloading()) {
          bridge.toast("已有资源下载中，请稍候");
          return;
        }
        self.guardWarn = "";
        self.busy = true;
        self.dlPct = 4;
        self.dlStatus = "检测空间与配额...";
        self.syncUi();
        bridge.checkPreDownloadGuard(self.item, function (g) {
          if (!self.busy) return;
          if (!g.ok) {
            self.busy = false;
            self.dlPct = 0;
            self.dlStatus = "";
            self.guardWarn = g.warn || "空间或配额不足，点此去清理";
            self.syncUi();
            bridge.toast(self.guardWarn);
            return;
          }
          if (g.warn) self.guardWarn = g.warn;
          self.dlPct = 8;
          self.dlStatus = "准备下载...";
          self.syncUi();
          cache.getPref("tovi_auto_apply", "1", function (aaVal) {
            if (!self.busy || self._destroyed) return;
            var shouldAutoApply = (String(aaVal || "1") !== "0");
            self._dlHandle = bridge.downloadAndMaybeApply(
              self.item,
              shouldAutoApply,
              function (pct, stage) {
                self.dlPct = Number(pct || 0);
                self.dlStatus = String(stage || "下载中...");
                self.syncUi();
              },
              function (ok, code, msg) {
                self._dlHandle = null;
                self.busy = false;
                bridge.toast(msg);
                if (ok) {
                  self.dlPct = 100;
                  self.dlStatus = msg;
                  self.localState = 1;
                  self.guardWarn = "";
                  if (self.item && self.item.id) {
                    self.item.downloads = Number(self.item.downloads || 0) + 1;
                    api.recordDownload(self.item.id);
                  }
                  self.syncUi();
                  var t2 = setTimeout(function () { self.checkLocalState(); }, 650);
                  if (self._timers) self._timers.push(t2);
                } else {
                  self.dlStatus = "";
                  self.syncUi();
                }
              }
            );
          });
        });
      },
      installCombo: function () {
        var self = this;
        if (self.caps && !self.caps.themeCombo) {
          bridge.toast("当前机型固件不支持云端套装");
          return;
        }
        var parts = (self.item && self.item.parts) || [];
        if (parts.length === 0) {
          bridge.toast("套装无组件");
          return;
        }
        if (bridge.isDownloading()) {
          bridge.toast("已有资源下载中，请稍候");
          return;
        }
        self.guardWarn = "";
        self.busy = true;
        self.dlPct = 4;
        self.dlStatus = "检测防崩溃空间余量...";
        self.syncUi();
        bridge.checkPreDownloadGuard(self.item, function (g) {
          if (!self.busy) return;
          if (!g.ok) {
            self.busy = false;
            self.dlPct = 0;
            self.dlStatus = "";
            self.guardWarn = g.warn || "空间或配额不足，点此去清理";
            self.syncUi();
            bridge.toast(self.guardWarn);
            return;
          }
          if (g.warn) self.guardWarn = g.warn;
          self.dlPct = 6;
          self.dlStatus = "准备安装套装...";
          self.syncUi();
          self._dlHandle = bridge.installCombo(
            self.item,
            function (pct, stg) {
              self.dlPct = Number(pct || 0);
              self.dlStatus = String(stg || "安装中...");
              self.syncUi();
            },
            function (ok, code, msg) {
              self._dlHandle = null;
              self.busy = false;
              bridge.toast(msg);
              if (ok) {
                self.dlPct = 100;
                self.dlStatus = msg;
                self.localState = 1;
                self.guardWarn = "";
                if (self.item && self.item.id) {
                  self.item.downloads = Number(self.item.downloads || 0) + 1;
                  api.recordDownload(self.item.id);
                }
              } else {
                self.dlStatus = "";
              }
              self.syncUi();
              self.checkLocalState();
            },
            { skipIncompatible: true, caps: self.caps }
          );
        });
      },
      handleAlbumInstall: function () {
        var self = this;
        if (self.creditLocked && self.creditPrice > 0) {
          self.openCreditConfirm();
          return;
        }
        if (!self.item || !self.item.albumImgUrl) {
          bridge.toast("当前资源无相册直装图");
          return;
        }
        if (self.busy || bridge.isDownloading()) {
          bridge.toast("已有任务进行中，请稍候");
          return;
        }
        self.busy = true;
        self.dlPct = 10;
        self.dlStatus = "HTTPS拉取图片...";
        self.syncUi();
        self._dlHandle = bridge.downloadToAlbumAndApply(
          self.item,
          function (pct, stage) {
            self.dlPct = Number(pct || 0);
            self.dlStatus = String(stage || "保存相册中...");
            self.syncUi();
          },
          function (ok, code, msg) {
            self._dlHandle = null;
            self.busy = false;
            bridge.toast(msg);
            if (ok) {
              self.dlPct = 100;
              self.dlStatus = msg;
              if (self.item && self.item.id) {
                self.item.downloads = Number(self.item.downloads || 0) + 1;
                api.recordDownload(self.item.id);
              }
            } else {
              self.dlStatus = "";
            }
            self.syncUi();
          },
          { openTarget: Number(self.item.resType) === 15 ? "wallpaper" : "dial" }
        );
      },
      handleDelete: function () {
        var self = this;
        if (!self.item || self.busy) return;
        bridge.deleteTheme(self.item.resType, self.item.resKey, function (ok, msg) {
          bridge.toast(msg);
          if (ok) {
            self.localState = -1;
            self.dlPct = 0;
            self.dlStatus = "";
            self.syncUi();
            var td = setTimeout(function () { self.checkLocalState(); }, 450);
            if (self._timers) self._timers.push(td);
          }
        }, self.item.name || "");
      }
    }
  };
};
