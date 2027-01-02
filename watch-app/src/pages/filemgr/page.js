// Tovi Play Watch File Workbench (v5.7.5, MT Manager Dual-Pane + 20 MD3+MT Format Icons + Zero-OOM)
// Single ALWAYS-VISIBLE <list id="fmList"> renders BOTH single-column AND 2-column paired split-screen rows!
// Eliminates dual-<list> fixed-overlay clipping/overflow AND independent A/B pane caches prevent blank panes!
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var perf = toviRequire("perfGuard");
  var SP = toviRequire("scrollPager");
  var FE = toviRequire("fileEngine");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  var SORT_OPTS = [
    { id: "name_asc", label: "名称正序 (A-Z)", desc: "文件夹优先，按文件名升序" },
    { id: "name_desc", label: "名称倒序 (Z-A)", desc: "文件夹优先，按文件名降序" },
    { id: "size_desc", label: "体积由大到小", desc: "快速定位占用空间的大文件" },
    { id: "time_desc", label: "修改时间最新", desc: "优先显示近期变动的文件" }
  ];

  function shortDirLabel(p) {
    var s = FE.normPath(p);
    if (s === "D:/") return "D:/";
    var bn = FE.baseName(s);
    return bn.length > 5 ? (bn.slice(0, 4) + "..") : bn;
  }

  function progStepCls(pct) {
    var n = Math.max(0, Math.min(10, Math.round(Number(pct || 0) / 10)));
    return "pf" + n;
  }

  function buildSplitPairs(listA, listB) {
    var n = Math.max(listA.length, listB.length);
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = listA[i] || null;
      var b = listB[i] || null;
      out.push({
        hasA: !!a,
        a: a,
        aIcon: a ? a.icon : "/common/img/ic/file_bin.png",
        aName: a ? a.splitName : "",
        aFullName: a ? String(a.name || a.splitName || "") : "",
        aDir: !!(a && a.isDir),
        hasB: !!b,
        b: b,
        bIcon: b ? b.icon : "/common/img/ic/file_bin.png",
        bName: b ? b.splitName : "",
        bFullName: b ? String(b.name || b.splitName || "") : "",
        bDir: !!(b && b.isDir)
      });
    }
    return out;
  }

  function sheetSlotBtn(key) {
    return {
      type: "div",
      attr: {},
      shown: function () { return !!(this.menuSlots && this.menuSlots[key] && this.menuSlots[key].ok); },
      classList: function () { return ["shPill", (this.menuSlots && this.menuSlots[key] && this.menuSlots[key].cls) || "shBtnDef"]; },
      events: { click: function () { if (this.menuSlots && this.menuSlots[key]) this.runEntryAction(this.menuSlots[key].id); } },
      children: [
        {
          type: "text",
          attr: { value: function () { return (this.menuSlots && this.menuSlots[key] && this.menuSlots[key].label) || ""; } },
          classList: function () { return ["shPillTxt", (this.menuSlots && this.menuSlots[key] && this.menuSlots[key].txtCls) || "shTxtDef"]; }
        }
      ]
    };
  }

  return {
    template: {
      type: "div",
      attr: {},
      classList: ["page"],
      children: [
        // Top Header: Back + A/B Dual-Tab Switcher + Tools Menu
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
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic16"] }]
            },
            {
              type: "div",
              attr: {},
              classList: ["abWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["abTab", this.activePane === "A" ? "abTabOn" : "abTabOff"]; },
                  events: { click: function () { this.switchPane("A"); } },
                  children: [{ type: "text", attr: { value: function () { return "A·" + this.paneALabel; } }, classList: function () { return ["abTxt", this.activePane === "A" ? "abTxtOn" : "abTxtOff"]; } }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["abTab", this.activePane === "B" ? "abTabOnB" : "abTabOff"]; },
                  events: { click: function () { this.switchPane("B"); } },
                  children: [{ type: "text", attr: { value: function () { return "B·" + this.paneBLabel; } }, classList: function () { return ["abTxt", this.activePane === "B" ? "abTxtOn" : "abTxtOff"]; } }]
                }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.openTopMenu(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/settings.png" }, classList: ["ic16"] }]
            }
          ]
        },
        // Breadcrumb & Up-Dir Bar + Protected Lock Badge
        {
          type: "div",
          attr: {},
          classList: ["pathBar"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["upBtn"],
              events: { click: function () { this.goUpDir(); } },
              children: [{ type: "text", attr: { value: "上级" }, classList: ["upTxt"] }]
            },
            {
              type: "div",
              attr: {},
              classList: ["pathTap"],
              events: { click: function () { this.openQuickRoots(); } },
              children: [
                {
                  type: "image",
                  attr: { src: "/common/img/ic/lock.png" },
                  shown: function () { return this.curProtected; },
                  classList: ["ic12Lock"]
                },
                {
                  type: "text",
                  attr: { value: function () { return this.curPathShort; } },
                  shown: function () { return !TS.shouldUseMarquee(this.curPath || this.curPathShort, 10, this.mqOn); },
                  classList: ["pathTxt"]
                },
                {
                  type: "marquee",
                  attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.curPath || this.curPathShort; } },
                  shown: function () { return TS.shouldUseMarquee(this.curPath || this.curPathShort, 10, this.mqOn); },
                  classList: ["pathTxtMq"]
                }
              ]
            },
            {
              type: "text",
              attr: { value: function () { return this.countBadge; } },
              classList: ["cntTxt"]
            }
          ]
        },
        // Single ALWAYS-VISIBLE Main List (Renders Single-Column OR Clean Paired 2-Column Split-Screen — ZERO overflow!)
        {
          type: "list",
          id: "fmList",
          attr: { id: "fmList" },
          events: {
            scrolltop: function () { this.onListTop(); },
            scrollbottom: function () { this.onListBottom(); }
          },
          classList: ["listBox"],
          children: [
            SP.makeTopLoaderItem(),
            // Mode 1: Single-Column Readable MD3+MT Cards
            {
              type: "list-item",
              attr: { type: "fm_row" },
              repeat: { exp: function () { return this.rows; }, value: "f" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["fCard"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["fMain"],
                      events: {
                        click: function () { this.onTapEntry(this.f); },
                        longpress: function () { this.openEntryMenu(this.f); }
                      },
                      children: [
                        { type: "image", attr: { src: function () { return this.f.icon; } }, classList: ["fIc"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["fMeta"],
                          children: [
                            {
                              type: "text",
                              attr: { value: function () { return this.f.shortName; } },
                              shown: function () { return !TS.shouldUseMarquee(this.f.name || this.f.shortName, 10, this.mqOn); },
                              classList: function () { return ["fName", this.f.isDir ? "fNameDir" : "fNameFile"]; }
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.f.name || this.f.shortName; } },
                              shown: function () { return TS.shouldUseMarquee(this.f.name || this.f.shortName, 10, this.mqOn); },
                              classList: function () { return ["fNameMq", this.f.isDir ? "fNameDir" : "fNameFile"]; }
                            },
                            {
                              type: "text",
                              attr: { value: function () { return this.f.sub; } },
                              shown: function () { return !TS.shouldUseMarquee(this.f.sub, 14, this.mqOn); },
                              classList: function () { return ["fSub", this.f.isProt ? "fSubWarn" : "fSubNorm"]; }
                            },
                            {
                              type: "marquee",
                              attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.f.sub; } },
                              shown: function () { return TS.shouldUseMarquee(this.f.sub, 14, this.mqOn); },
                              classList: function () { return ["fSubMq", this.f.isProt ? "fSubWarn" : "fSubNorm"]; }
                            }
                          ]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["moreBtn"],
                      events: { click: function () { this.openEntryMenu(this.f); } },
                      children: [
                        { type: "div", attr: {}, classList: ["dot3"] },
                        { type: "div", attr: {}, classList: ["dot3Mid"] },
                        { type: "div", attr: {}, classList: ["dot3"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Mode 2A: 2-Column Split-Screen Mini Dual-Header Row (Inside single clipped <list>!)
            {
              type: "list-item",
              attr: { type: "sp_hdr" },
              repeat: { exp: function () { return this.splitHdrRows; }, value: "sh" },
              classList: ["spHdrWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["spPairRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["spColHdr", this.activePane === "A" ? "spColHdrOnA" : "spColHdrOff"]; },
                      events: { click: function () { this.activePane = "A"; this.goUpDir(); } },
                      children: [{ type: "text", attr: { value: function () { return "↑ A:" + this.sh.aLbl; } }, classList: ["spHdrTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["spColHdr", this.activePane === "B" ? "spColHdrOnB" : "spColHdrOff"]; },
                      events: { click: function () { this.activePane = "B"; this.goUpDir(); } },
                      children: [{ type: "text", attr: { value: function () { return "↑ B:" + this.sh.bLbl; } }, classList: ["spHdrTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Mode 2B: 2-Column Paired Split-Screen Rows (Left=Pane A, Right=Pane B — ZERO overflow, ZERO blank pane!)
            {
              type: "list-item",
              attr: { type: "sp_pair" },
              repeat: { exp: function () { return this.splitPairRows; }, value: "sp" },
              classList: ["spRowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["spPairRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["spCell", this.sp.hasA ? (this.activePane === "A" ? "spCellOnA" : "spCellNorm") : "spCellEmpty"]; },
                      events: {
                        click: function () { if (this.sp.hasA) { this.activePane = "A"; this.onTapEntry(this.sp.a); } },
                        longpress: function () { if (this.sp.hasA) { this.activePane = "A"; this.openEntryMenu(this.sp.a); } }
                      },
                      children: [
                        { type: "image", attr: { src: function () { return this.sp.aIcon; } }, shown: function () { return this.sp.hasA; }, classList: ["spIc"] },
                        {
                          type: "text",
                          attr: { value: function () { return this.sp.aName; } },
                          shown: function () { return this.sp.hasA && !TS.shouldUseMarquee(this.sp.aFullName || this.sp.aName, 6, this.mqOn); },
                          classList: function () { return ["spName", this.sp.aDir ? "fNameDir" : "fNameFile"]; }
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.sp.aFullName || this.sp.aName; } },
                          shown: function () { return this.sp.hasA && TS.shouldUseMarquee(this.sp.aFullName || this.sp.aName, 6, this.mqOn); },
                          classList: function () { return ["spNameMq", this.sp.aDir ? "fNameDir" : "fNameFile"]; }
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["spCell", this.sp.hasB ? (this.activePane === "B" ? "spCellOnB" : "spCellNorm") : "spCellEmpty"]; },
                      events: {
                        click: function () { if (this.sp.hasB) { this.activePane = "B"; this.onTapEntry(this.sp.b); } },
                        longpress: function () { if (this.sp.hasB) { this.activePane = "B"; this.openEntryMenu(this.sp.b); } }
                      },
                      children: [
                        { type: "image", attr: { src: function () { return this.sp.bIcon; } }, shown: function () { return this.sp.hasB; }, classList: ["spIc"] },
                        {
                          type: "text",
                          attr: { value: function () { return this.sp.bName; } },
                          shown: function () { return this.sp.hasB && !TS.shouldUseMarquee(this.sp.bFullName || this.sp.bName, 6, this.mqOn); },
                          classList: function () { return ["spName", this.sp.bDir ? "fNameDir" : "fNameFile"]; }
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.sp.bFullName || this.sp.bName; } },
                          shown: function () { return this.sp.hasB && TS.shouldUseMarquee(this.sp.bFullName || this.sp.bName, 6, this.mqOn); },
                          classList: function () { return ["spNameMq", this.sp.bDir ? "fNameDir" : "fNameFile"]; }
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            // Classic OR Split-Screen Pager Row
            {
              type: "list-item",
              attr: { type: "fm_pg" },
              repeat: { exp: function () { return this.classicPagerRows; }, value: "_pg" },
              classList: ["pgRowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pgBar"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["pgBtn", this.page > 1 ? "pgOn" : "pgOff"]; },
                      events: { click: function () { this.prevPage(); } },
                      children: [{ type: "text", attr: { value: "上一页" }, classList: function () { return ["pgTxt", this.page > 1 ? "pgTxtOn" : "pgTxtOff"]; } }]
                    },
                    { type: "text", attr: { value: function () { return (this.splitMode ? (this.activePane + " ") : "") + this.page + "/" + this.totalPages; } }, classList: ["pgNum"] },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["pgBtn", this.page < this.totalPages ? "pgOn" : "pgOff"]; },
                      events: { click: function () { this.nextPage(); } },
                      children: [{ type: "text", attr: { value: "下一页" }, classList: function () { return ["pgTxt", this.page < this.totalPages ? "pgTxtOn" : "pgTxtOff"]; } }]
                    }
                  ]
                }
              ]
            },
            SP.makeBottomLoaderItem(),
            {
              type: "list-item",
              attr: { type: "fm_more" },
              repeat: { exp: function () { return this.dynMoreRows; }, value: "mr" },
              classList: ["pgRowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["moreLoadBtn"],
                  events: { click: function () { this.onListBottom(); } },
                  children: [{ type: "text", attr: { value: function () { return this.mr.label; } }, classList: ["moreLoadTxt"] }]
                }
              ]
            },
            SP.makeEndItem()
          ]
        },
        // Non-List Empty / Loading / Error Overlay (Mounted AFTER <list> so fmList NEVER starts hidden!)
        {
          type: "div",
          attr: {},
          shown: function () { return this.emptyOpen; },
          classList: ["emptyOverlay"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["stCard"],
              children: [
                { type: "text", attr: { value: function () { return this.emptyTitle; } }, classList: ["stTitle"] },
                { type: "text", attr: { value: function () { return this.emptySub; } }, classList: ["stSub"] },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.emptyShowActs; },
                  classList: ["stBtnRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["stBtnPri"],
                      events: { click: function () { this.openQuickRoots(); } },
                      children: [{ type: "text", attr: { value: "快捷目录" }, classList: ["stBtnTxtPri"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["stBtnSec"],
                      events: { click: function () { this.loadActiveDir(true); } },
                      children: [{ type: "text", attr: { value: "重试" }, classList: ["stBtnTxtSec"] }]
                    }
                  ]
                }
              ]
            }
          ]
        },
        // File/Folder Long-Press Action Sheet Overlay (Pure Non-List MD3 2-Column Pill Grid — ZERO ACE Lite list-in-fixed bug!)
        {
          type: "div",
          attr: {},
          shown: function () { return this.menuOpen; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["sheetCard"],
              children: [
                {
                  type: "text",
                  attr: { value: function () { return this.menuTarget ? this.menuTarget.name : ""; } },
                  shown: function () { return !TS.shouldUseMarquee(this.menuTarget ? this.menuTarget.name : "", 15, this.mqOn); },
                  classList: ["shTitle"]
                },
                {
                  type: "marquee",
                  attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.menuTarget ? this.menuTarget.name : ""; } },
                  shown: function () { return TS.shouldUseMarquee(this.menuTarget ? this.menuTarget.name : "", 15, this.mqOn); },
                  classList: ["shTitleMq"]
                },
                { type: "text", attr: { value: function () { return this.menuTarget ? this.menuTarget.sub : ""; } }, classList: ["shSub"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["shFullBtn", "shBtnPri"],
                  events: { click: function () { this.runEntryAction("upload"); } },
                  children: [{ type: "text", attr: { value: function () { return this.menuUploadLabel || "闪传到官网(30分钟有效)"; } }, classList: ["shFullTxt", "shTxtPri"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["shGridRow"],
                  children: [sheetSlotBtn("m0"), sheetSlotBtn("m1")]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["shGridRow"],
                  children: [sheetSlotBtn("m2"), sheetSlotBtn("m3")]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return !!(this.menuSlots && ((this.menuSlots.m4 && this.menuSlots.m4.ok) || (this.menuSlots.m5 && this.menuSlots.m5.ok))); },
                  classList: ["shGridRow"],
                  children: [sheetSlotBtn("m4"), sheetSlotBtn("m5")]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return !!(this.menuSlots && ((this.menuSlots.m6 && this.menuSlots.m6.ok) || (this.menuSlots.m7 && this.menuSlots.m7.ok))); },
                  classList: ["shGridRow"],
                  children: [sheetSlotBtn("m6"), sheetSlotBtn("m7")]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["shCloseBtn"],
                  events: { click: function () { this.runEntryAction("close"); } },
                  children: [{ type: "text", attr: { value: "取消" }, classList: ["shCloseTxt"] }]
                }
              ]
            }
          ]
        },
        // Real-Time Upload / Pack Progress Overlay
        {
          type: "div",
          attr: {},
          shown: function () { return this.busyOpen; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["progBox"],
              children: [
                { type: "text", attr: { value: function () { return this.busyTitle; } }, classList: ["progTitle"] },
                { type: "text", attr: { value: function () { return this.busyStatus; } }, classList: ["progSub"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["progTrack"],
                  children: [
                    { type: "div", attr: {}, classList: function () { return ["progFill", this.busyFillCls]; } }
                  ]
                },
                { type: "text", attr: { value: function () { return this.busyPct + "%"; } }, classList: ["progPct"] },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.busyCancelable; },
                  classList: ["cancelBtn"],
                  events: { click: function () { this.cancelBusyOp(); } },
                  children: [{ type: "text", attr: { value: "取消操作" }, classList: ["cancelTxt"] }]
                }
              ]
            }
          ]
        },
        // One-Time 5-Minute Dangerous Auth Code Modal (Shown ONCE, NEVER Persisted!)
        {
          type: "div",
          attr: {},
          shown: function () { return this.authCodeOpen; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["authBox"],
              children: [
                { type: "text", attr: { value: "高危文件一次性授权码" }, classList: ["authTitle"] },
                { type: "text", attr: { value: function () { return this.authCodeDisplay; } }, classList: ["authCode"] },
                { type: "text", attr: { value: "5 分钟有效 · 仅展示一次\n官网下载受控文件须输入该码" }, classList: ["authDesc"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["authOkBtn"],
                  events: { click: function () { this.authCodeOpen = false; this.authCodeVal = ""; this.authCodeDisplay = ""; } },
                  children: [{ type: "text", attr: { value: "我已记下，关闭" }, classList: ["authOkTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: SP.applyLoaderStyles({
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "40px", paddingLeft: "6px", paddingRight: "6px", backgroundColor: TS.COLORS.surface },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "30px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic16": { width: "16px", height: "16px" },
      ".abWrap": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "158px", height: "30px", borderRadius: "15px", backgroundColor: "#15171F", borderWidth: "1px", borderColor: "#262834", paddingLeft: "2px", paddingRight: "2px" },
      ".abTab": { width: "74px", height: "24px", borderRadius: "12px", justifyContent: "center", alignItems: "center" },
      ".abTabOn": { backgroundColor: TS.COLORS.primary },
      ".abTabOnB": { backgroundColor: TS.COLORS.teal },
      ".abTabOff": { backgroundColor: "#15171F" },
      ".abTxt": { width: "68px", fontSize: "12px", fontWeight: "bold", textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".abTxtOn": { color: "#FFFFFF" },
      ".abTxtOff": { color: TS.COLORS.onSurfaceVariant },
      ".pathBar": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "240px", height: "30px", paddingLeft: "6px", paddingRight: "6px", backgroundColor: "#11131A" },
      ".upBtn": { width: "38px", height: "22px", borderRadius: "11px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".upTxt": { width: "34px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".pathTap": { flexDirection: "row", alignItems: "center", width: "136px", height: "24px", paddingLeft: "4px", paddingRight: "4px" },
      ".ic12Lock": { width: "12px", height: "12px", marginRight: "3px" },
      ".pathTxt": { width: "118px", fontSize: "12px", color: TS.COLORS.secondary, lines: 1, textOverflow: "ellipsis" },
      ".pathTxtMq": { width: "118px", height: "18px", fontSize: "12px", color: TS.COLORS.secondary },
      ".cntTxt": { width: "50px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "right", lines: 1 },
      ".listBox": { width: "240px", height: "170px", flexDirection: "column" },
      ".rowWrap": { width: "240px", height: "60px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "3px", paddingBottom: "3px", flexDirection: "column" },
      ".pgRowWrap": { width: "240px", height: "42px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "3px", paddingBottom: "3px", flexDirection: "column" },
      ".spHdrWrap": { width: "240px", height: "30px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "2px", paddingBottom: "2px", flexDirection: "column" },
      ".spRowWrap": { width: "240px", height: "44px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "2px", paddingBottom: "2px", flexDirection: "column" },
      ".spPairRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "228px" },
      ".spColHdr": { width: "112px", height: "24px", borderRadius: "8px", justifyContent: "center", alignItems: "center", borderWidth: "1px", paddingLeft: "4px", paddingRight: "4px" },
      ".spColHdrOnA": { backgroundColor: "#2C1814", borderColor: TS.COLORS.primary },
      ".spColHdrOnB": { backgroundColor: "#0D2B27", borderColor: TS.COLORS.teal },
      ".spColHdrOff": { backgroundColor: "#14161E", borderColor: "#242732" },
      ".spHdrTxt": { width: "102px", fontSize: "10px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody, textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".spCell": { flexDirection: "row", alignItems: "center", width: "112px", height: "38px", borderRadius: "10px", borderWidth: "1px", paddingLeft: "5px", paddingRight: "4px", "opacity:active": "0.7" },
      ".spCellNorm": { backgroundColor: TS.COLORS.card, borderColor: "#222530" },
      ".spCellOnA": { backgroundColor: TS.COLORS.card, borderColor: "#4D261D" },
      ".spCellOnB": { backgroundColor: TS.COLORS.card, borderColor: "#164640" },
      ".spCellEmpty": { backgroundColor: TS.COLORS.surface, borderColor: TS.COLORS.surface },
      ".spIc": { width: "18px", height: "18px", marginRight: "4px" },
      ".spName": { width: "80px", fontSize: "12px", fontWeight: "bold", lines: 1, textOverflow: "ellipsis" },
      ".spNameMq": { width: "80px", height: "18px", fontSize: "12px", fontWeight: "bold" },
      ".emptyOverlay": { position: "fixed", left: "0px", top: "70px", width: "240px", height: "170px", backgroundColor: TS.COLORS.surface, justifyContent: "center", alignItems: "center", paddingLeft: "6px", paddingRight: "6px" },
      ".stCard": { width: "224px", borderRadius: "14px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".stTitle": { width: "200px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".stSub": { width: "200px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "4px" },
      ".stBtnRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "190px", marginTop: "12px" },
      ".stBtnPri": { width: "102px", height: "32px", borderRadius: "16px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center" },
      ".stBtnSec": { width: "78px", height: "32px", borderRadius: "16px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center" },
      ".stBtnTxtPri": { width: "92px", fontSize: "12px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center" },
      ".stBtnTxtSec": { width: "70px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".fCard": { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "228px", height: "54px", borderRadius: "14px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingLeft: "8px", paddingRight: "6px" },
      ".fMain": { flexDirection: "row", alignItems: "center", width: "180px", height: "52px", "opacity:active": "0.7" },
      ".fIc": { width: "26px", height: "26px", marginRight: "8px" },
      ".fMeta": { flexDirection: "column", width: "144px" },
      ".fName": { width: "144px", fontSize: "14px", fontWeight: "bold", lines: 1, textOverflow: "ellipsis" },
      ".fNameMq": { width: "144px", height: "20px", fontSize: "14px", fontWeight: "bold" },
      ".fNameDir": { color: "#FFD5A8" },
      ".fNameFile": { color: TS.COLORS.onSurface },
      ".fSub": { width: "144px", fontSize: "11px", marginTop: "2px", lines: 1 },
      ".fSubMq": { width: "144px", height: "16px", fontSize: "11px", marginTop: "2px" },
      ".fSubNorm": { color: TS.COLORS.onSurfaceVariant },
      ".fSubWarn": { color: "#FBBF24" },
      ".moreBtn": { flexDirection: "column", width: "30px", height: "34px", borderRadius: "11px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      ".dot3": { width: "4px", height: "4px", borderRadius: "2px", backgroundColor: TS.COLORS.onSurfaceBody },
      ".dot3Mid": { width: "4px", height: "4px", borderRadius: "2px", backgroundColor: TS.COLORS.onSurfaceBody, marginTop: "3px", marginBottom: "3px" },
      ".moreLoadBtn": { width: "228px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1px", borderColor: TS.COLORS.outline, justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      ".moreLoadTxt": { width: "212px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.secondary, textAlign: "center" },
      ".pgBar": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "228px", height: "36px" },
      ".pgBtn": { width: "68px", height: "28px", borderRadius: "14px", justifyContent: "center", alignItems: "center" },
      ".pgOn": { backgroundColor: TS.COLORS.surfaceHigh },
      ".pgOff": { backgroundColor: "#121319" },
      ".pgTxt": { width: "60px", fontSize: "11px", fontWeight: "bold", textAlign: "center" },
      ".pgTxtOn": { color: TS.COLORS.onSurface },
      ".pgTxtOff": { color: "#525560" },
      ".pgNum": { width: "76px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center" },
      ".mask": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.88)", justifyContent: "center", alignItems: "center" },
      ".sheetCard": { width: "228px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "6px", paddingBottom: "6px", paddingLeft: "8px", paddingRight: "8px", flexDirection: "column", alignItems: "center" },
      ".shTitle": { width: "210px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".shTitleMq": { width: "210px", height: "19px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".shSub": { width: "210px", fontSize: "10px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "1px", marginBottom: "5px", lines: 1, textOverflow: "ellipsis" },
      ".shFullBtn": { width: "210px", height: "28px", borderRadius: "14px", justifyContent: "center", alignItems: "center", marginBottom: "5px", "opacity:active": "0.7" },
      ".shFullTxt": { width: "198px", fontSize: "11px", fontWeight: "bold", textAlign: "center", lines: 1 },
      ".shGridRow": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "210px", marginBottom: "4px" },
      ".shPill": { width: "102px", height: "27px", borderRadius: "13px", justifyContent: "center", alignItems: "center", "opacity:active": "0.7" },
      ".shPillTxt": { width: "94px", fontSize: "11px", fontWeight: "bold", textAlign: "center", lines: 1, textOverflow: "ellipsis" },
      ".shCloseBtn": { width: "210px", height: "25px", borderRadius: "12px", backgroundColor: "#14161E", justifyContent: "center", alignItems: "center", marginTop: "1px", "opacity:active": "0.7" },
      ".shCloseTxt": { width: "196px", fontSize: "11px", fontWeight: "bold", color: TS.COLORS.onSurfaceVariant, textAlign: "center", lines: 1 },
      ".shBtnDef": { backgroundColor: TS.COLORS.surfaceHigh },
      ".shBtnPri": { backgroundColor: TS.COLORS.primary },
      ".shBtnTeal": { backgroundColor: TS.COLORS.tealContainer },
      ".shBtnErr": { backgroundColor: TS.COLORS.errorContainer },
      ".shTxtDef": { color: TS.COLORS.onSurface },
      ".shTxtPri": { color: "#FFFFFF" },
      ".shTxtTeal": { color: TS.COLORS.teal },
      ".shTxtErr": { color: TS.COLORS.errorText },
      ".progBox": { width: "212px", borderRadius: "18px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, paddingTop: "14px", paddingBottom: "14px", paddingLeft: "14px", paddingRight: "14px", flexDirection: "column", alignItems: "center" },
      ".progTitle": { width: "184px", fontSize: "14px", fontWeight: "bold", color: TS.COLORS.onSurface, textAlign: "center" },
      ".progSub": { width: "184px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", marginTop: "6px", lines: 2 },
      ".progTrack": { width: "180px", height: "8px", borderRadius: "4px", backgroundColor: TS.COLORS.surfaceHigh, marginTop: "10px", flexDirection: "row" },
      ".progFill": { height: "8px", borderRadius: "4px", backgroundColor: TS.COLORS.primary },
      ".pf0": { width: "8px" }, ".pf1": { width: "18px" }, ".pf2": { width: "36px" }, ".pf3": { width: "54px" }, ".pf4": { width: "72px" }, ".pf5": { width: "90px" },
      ".pf6": { width: "108px" }, ".pf7": { width: "126px" }, ".pf8": { width: "144px" }, ".pf9": { width: "162px" }, ".pf10": { width: "180px" },
      ".progPct": { width: "180px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, textAlign: "center", marginTop: "6px" },
      ".cancelBtn": { width: "120px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center", marginTop: "8px" },
      ".cancelTxt": { width: "110px", fontSize: "11px", color: TS.COLORS.onSurfaceBody, textAlign: "center" },
      ".authBox": { width: "220px", borderRadius: "18px", backgroundColor: "#1E1418", borderWidth: "1px", borderColor: "#EF4444", paddingTop: "14px", paddingBottom: "14px", paddingLeft: "12px", paddingRight: "12px", flexDirection: "column", alignItems: "center" },
      ".authTitle": { width: "194px", fontSize: "13px", fontWeight: "bold", color: "#FCA5A5", textAlign: "center" },
      ".authCode": { width: "194px", fontSize: "24px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center", marginTop: "8px", marginBottom: "8px" },
      ".authDesc": { width: "194px", fontSize: "11px", color: "#FDE68A", textAlign: "center", lineHeight: "16px" },
      ".authOkBtn": { width: "176px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.primary, justifyContent: "center", alignItems: "center", marginTop: "10px" },
      ".authOkTxt": { width: "160px", fontSize: "12px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center" },
      "@MEDIA": [
        { condition: "screen and (min-height: 270px)", ".page": { height: "280px" }, ".listBox": { height: "210px" }, ".emptyOverlay": { height: "210px" }, ".mask": { height: "280px" } },
        { condition: "screen and (min-height: 310px)", ".page": { height: "320px" }, ".listBox": { height: "250px" }, ".emptyOverlay": { height: "250px" }, ".mask": { height: "320px" } },
        { condition: "screen and (min-height: 350px)", ".page": { height: "360px" }, ".listBox": { height: "290px" }, ".emptyOverlay": { height: "290px" }, ".mask": { height: "360px" } },
        { condition: "screen and (min-height: 380px)", ".page": { height: "390px" }, ".listBox": { height: "320px" }, ".emptyOverlay": { height: "320px" }, ".mask": { height: "390px" } }
      ]
    }),
    vm: {
      data: function () {
        return {
          activePane: "A",
          paneAPath: "D:/",
          paneBPath: "D:/quickapp/install",
          paneALabel: "D:/",
          paneBLabel: "inst..",
          curPath: "D:/",
          curPathShort: "D:/",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25",
          curProtected: false,
          countBadge: "扫描中",
          sortMode: "name_asc",
          splitMode: false,
          dangerUnlocked: false,
          dynamicMode: false,
          loading: false,
          loadingImgs: [],
          page: 1,
          pageA: 1,
          pageB: 1,
          totalPages: 1,
          totalPagesA: 1,
          totalPagesB: 1,
          emptyOpen: true,
          emptyTitle: "正在安全扫描目录...",
          emptySub: "防崩溃分片加载中",
          emptyShowActs: false,
          rows: [],
          splitHdrRows: [],
          splitPairRows: [],
          classicPagerRows: [],
          dynTopRows: [],
          dynBotRows: [],
          dynMoreRows: [],
          dynEndRows: [],
          menuOpen: false,
          menuTarget: null,
          menuUploadLabel: "闪传到官网(30分钟有效)",
          menuSlots: { m0: { ok: false }, m1: { ok: false }, m2: { ok: false }, m3: { ok: false }, m4: { ok: false }, m5: { ok: false }, m6: { ok: false }, m7: { ok: false } },
          pendingDelUri: "",
          busyOpen: false,
          busyTitle: "",
          busyStatus: "",
          busyPct: 0,
          busyFillCls: "pf0",
          busyCancelable: false,
          authCodeOpen: false,
          authCodeVal: "",
          authCodeDisplay: ""
        };
      },
      onInit: function () {
        var self = this;
        bridge.enableSwipeBack();
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        self.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        self._perf = perf.enterPage(true);
        self._pager = SP.createPager({ textOnly: false, staticHeadCount: 0 });
        self._listPrefMode = "dynamic";
        self._antiCrash = true;
        self._busyHandle = null;
        self._dirRenderSeq = 0;
        self._initStarted = true;
        TS.syncMqPrefs(self, cache);
        SP.readListPrefs(cache, function (lp) {
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          cache.getPref("tovi_fm_split", "0", function (sp) {
            self.splitMode = String(sp || "0") === "1";
            cache.getPref("tovi_fm_sort", "name_asc", function (sm) {
              self.sortMode = String(sm || "name_asc");
              self.loadActiveDir(true);
            });
          });
        });
      },
      onShow: function () {
        var self = this;
        TS.syncMqPrefs(self, cache);
        if (self._initStarted) {
          self._initStarted = false;
          return;
        }
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._pickerResult && def._pickerResult.key) {
          var pr = def._pickerResult;
          def._pickerResult = null;
          if (pr.key === "fm_roots" && pr.value) {
            self.setCurPath(String(pr.value));
            self.setCurPage(1);
            self.loadActiveDir(true);
            return;
          }
          if (pr.key === "fm_sort" && pr.value) {
            self.sortMode = String(pr.value);
            cache.setPref("tovi_fm_sort", self.sortMode);
            self.pageA = 1;
            self.pageB = 1;
            self.page = 1;
            self.loadActiveDir(true);
            return;
          }
          if (pr.key === "fm_topmenu" && pr.value) {
            self.runTopMenuAction(String(pr.value));
            return;
          }
          if (pr.key === "fm_openas" && pr.value && self._openAsTarget) {
            self.openWithMode(self._openAsTarget, String(pr.value));
            self._openAsTarget = null;
            return;
          }
        }
        if (def && def._fmDirty) {
          def._fmDirty = false;
          self.loadActiveDir(true);
          return;
        }
        SP.readListPrefs(cache, function (lp) {
          var changed = self._listPrefMode && self._listPrefMode !== lp.mode;
          self._listPrefMode = lp.mode;
          self._antiCrash = lp.antiCrash;
          if (changed && !self.splitMode) {
            self.setCurPage(1);
            self.loadActiveDir(false);
          }
        });
      },
      onHide: function () {
        if (this._perf) this._perf.pause();
        perf.trimMemory(cache);
      },
      onDestroy: function () {
        if (this._perf) this._perf.destroy();
        if (this._busyHandle && this._busyHandle.cancel) {
          try { this._busyHandle.cancel(); } catch (e) {}
        }
        this.rows = [];
        this.splitPairRows = [];
        FE.purgeDirCache();
        perf.trimMemory(cache);
      },
      getCurPath: function () { return this.activePane === "B" ? this.paneBPath : this.paneAPath; },
      getOtherPath: function () { return this.activePane === "B" ? this.paneAPath : this.paneBPath; },
      getCurPage: function () { return this.activePane === "B" ? this.pageB : this.pageA; },
      setCurPage: function (p) {
        var v = Math.max(1, Number(p || 1));
        if (this.activePane === "B") this.pageB = v;
        else this.pageA = v;
        this.page = v;
      },
      setCurPath: function (p) {
        var np = FE.normPath(p);
        if (this.activePane === "B") { this.paneBPath = np; this.paneBLabel = shortDirLabel(np); }
        else { this.paneAPath = np; this.paneALabel = shortDirLabel(np); }
        this.syncPathHeader();
      },
      syncPathHeader: function () {
        var cp = this.getCurPath();
        this.curPath = cp;
        this.curPathShort = cp.length > 18 ? (".." + cp.slice(-16)) : cp;
        this.curProtected = FE.isProtectedPath(cp);
      },
      _syncPagerBind: function () {
        var dom = (this.$element && typeof this.$element === "function") ? this.$element("fmList") : null;
        var dyn = this._pager ? this._pager.bindList(dom, this.splitMode ? "classic" : this._listPrefMode, this._antiCrash, false) : false;
        this.dynamicMode = !!dyn;
        if (this.dynamicMode) {
          this.classicPagerRows = [];
        } else {
          this.dynTopRows = [];
          this.dynBotRows = [];
          this.dynMoreRows = [];
          this.dynEndRows = [];
        }
      },
      _commitPager: function (st) {
        this.splitHdrRows = [];
        this.splitPairRows = [];
        this.rows = st.items || [];
        this.page = st.bottomPage || 1;
        this.totalPages = st.totalPages || 1;
        this.classicPagerRows = (!this.dynamicMode && this.totalPages > 1) ? [1] : [];
        var hasMorePages = (this.page < this.totalPages);
        var wantTop = !!(this.dynamicMode && st.isTopLoading);
        var wantBot = !!(this.dynamicMode && st.isBottomLoading);
        var wantMore = !!(this.dynamicMode && hasMorePages && !st.isBottomLoading && this.rows.length > 0);
        var wantEnd = !!(this.dynamicMode && !hasMorePages && !st.isBottomLoading && this.rows.length > 0);
        if (wantTop !== (this.dynTopRows.length > 0)) this.dynTopRows = wantTop ? [1] : [];
        if (wantBot !== (this.dynBotRows.length > 0)) this.dynBotRows = wantBot ? [1] : [];
        if (wantMore) {
          var shownEnd = Math.min(st.totalCount || 0, this.page * (st.pageSize || 6));
          this.dynMoreRows = [{ label: "下滑或点此加载更多 (" + shownEnd + "/" + (st.totalCount || 0) + ")" }];
        } else if (this.dynMoreRows.length > 0) {
          this.dynMoreRows = [];
        }
        if (wantEnd !== (this.dynEndRows.length > 0)) this.dynEndRows = wantEnd ? [1] : [];
      },
      _fetchSlice: function (pg, ps, done) {
        var self = this;
        var pk = self.activePane;
        var cp = self.getCurPath();
        function emitAsync() {
          var sl = FE.getPageSlice(cp, pg, ps, pk);
          setTimeout(function () {
            done(!sl.cacheMiss, sl.rows, sl.totalPages, sl.total);
          }, 35);
        }
        if (!FE.hasCachedDir(cp, pk)) {
          FE.loadDirectoryIndex(cp, self.sortMode, true, function (ok) {
            if (!ok) { setTimeout(function () { done(false, [], 1, 0); }, 35); return; }
            emitAsync();
          }, null, pk);
          return;
        }
        emitAsync();
      },
      _loadSplitBothPanes: function (force, rSeq) {
        var self = this;
        var ps = 6;
        self.rows = [];
        self.dynTopRows = [];
        self.dynBotRows = [];
        self.dynMoreRows = [];
        self.dynEndRows = [];
        // Load Pane A and Pane B cleanly into independent cache slots "A" & "B" (ZERO _scanSeq collision!)
        var doneA = false, doneB = false;
        var infoA = null, infoB = null;

        function tryCommitBoth() {
          if (!doneA || !doneB || rSeq !== self._dirRenderSeq) return;
          self.loading = false;
          var slA = FE.getPageSlice(self.paneAPath, self.pageA, ps, "A");
          var slB = FE.getPageSlice(self.paneBPath, self.pageB, ps, "B");
          self.totalPagesA = slA.totalPages || 1;
          self.totalPagesB = slB.totalPages || 1;
          self.page = self.activePane === "B" ? self.pageB : self.pageA;
          self.totalPages = self.activePane === "B" ? self.totalPagesB : self.totalPagesA;
          var activeTot = self.activePane === "B" ? (infoB ? infoB.total : slB.total) : (infoA ? infoA.total : slA.total);
          self.countBadge = activeTot + "项";
          self.emptyOpen = false;
          self.splitHdrRows = [{ aLbl: self.paneALabel, bLbl: self.paneBLabel }];
          self.splitPairRows = buildSplitPairs(slA.rows, slB.rows);
          self.classicPagerRows = (self.totalPagesA > 1 || self.totalPagesB > 1) ? [1] : [];
        }

        FE.loadDirectoryIndex(self.paneAPath, self.sortMode, !!force, function (okA, resA) {
          doneA = true;
          infoA = okA ? resA : { total: 0 };
          tryCommitBoth();
        }, null, "A");

        FE.loadDirectoryIndex(self.paneBPath, self.sortMode, !!force, function (okB, resB) {
          doneB = true;
          infoB = okB ? resB : { total: 0 };
          tryCommitBoth();
        }, null, "B");
      },
      loadActiveDir: function (force) {
        var self = this;
        var rSeq = ++self._dirRenderSeq;
        self.syncPathHeader();
        self._syncPagerBind();
        var cp = self.getCurPath();
        var pk = self.activePane;
        self.loading = true;
        self.countBadge = "扫描中";
        self.emptyOpen = true;
        self.emptyTitle = "正在安全扫描目录...";
        self.emptySub = cp;
        self.emptyShowActs = false;

        if (self.splitMode) {
          self._loadSplitBothPanes(force, rSeq);
          return;
        }

        var ps = (self._pager && self._pager.state && self._pager.state.pageSize) ? self._pager.state.pageSize : 6;
        var curP = self.getCurPage();
        var pSeq = self._pager ? self._pager.resetToFirstPage(curP) : 0;
        FE.loadDirectoryIndex(cp, self.sortMode, !!force, function (ok, info) {
          if (rSeq !== self._dirRenderSeq) return;
          self.loading = false;
          if (!ok) {
            if (info && info.isActuallyFile) {
              var parentP = FE.parentPath(cp);
              var fName = FE.baseName(cp);
              var fKind = FE.detectKind(fName, false);
              self.setCurPath(parentP);
              self.setCurPage(1);
              self.loadActiveDir(false);
              self.openWithMode({ uri: cp, name: fName, isDir: false, size: Number(info.size || 0), kind: fKind }, fKind);
              return;
            }
            self.rows = [];
            self.splitHdrRows = [];
            self.splitPairRows = [];
            self.classicPagerRows = [];
            self.dynTopRows = [];
            self.dynBotRows = [];
            self.dynMoreRows = [];
            self.dynEndRows = [];
            if (self.dynamicMode && self._pager) self._pager.forceRepaint();
            self.countBadge = "受限";
            self.emptyOpen = true;
            self.emptyTitle = "当前目录无法读取";
            self.emptySub = (info && info.error) || "权限受限，可切到其他目录";
            self.emptyShowActs = true;
            return;
          }
          self.countBadge = info.total + "项" + (info.fastMode ? "·快" : "");
          var sl = FE.getPageSlice(cp, curP, ps, pk);
          if (sl.rows.length === 0) {
            self.rows = [];
            self.splitHdrRows = [];
            self.splitPairRows = [];
            self.classicPagerRows = [];
            self.dynTopRows = [];
            self.dynBotRows = [];
            self.dynMoreRows = [];
            self.dynEndRows = [];
            if (self.dynamicMode && self._pager) self._pager.forceRepaint();
            self.emptyOpen = true;
            self.emptyTitle = "空目录";
            self.emptySub = "此目录暂无文件，可点右上角新建";
            self.emptyShowActs = true;
            return;
          }
          self.emptyOpen = false;
          self.splitHdrRows = [];
          self.splitPairRows = [];
          var outRows = sl.rows.slice(0);
          if (self.dynamicMode && self._pager) {
            self._pager.applyInitialPage(pSeq, curP, outRows, sl.totalPages, sl.total, function (st) {
              self._commitPager(st);
            });
          } else {
            self.rows = outRows;
            self.page = curP;
            self.totalPages = sl.totalPages;
            self.classicPagerRows = sl.totalPages > 1 ? [1] : [];
          }
        }, function (doneCnt, totCnt) {
          if (rSeq !== self._dirRenderSeq) return;
          self.emptySub = "大目录防死机分片 " + doneCnt + "/" + totCnt;
        }, pk);
      },
      onListBottom: function () {
        var self = this;
        if (!self.dynamicMode || self.splitMode || !self._pager || self.loading) return;
        self._pager.loadNext(
          function (pg, ps, done) { self._fetchSlice(pg, ps, done); },
          function (st) { self._commitPager(st); }
        );
      },
      onListTop: function () {
        var self = this;
        if (!self.dynamicMode || self.splitMode || !self._pager || self.loading) return;
        self._pager.loadPrev(
          function (pg, ps, done) { self._fetchSlice(pg, ps, done); },
          function (st) { self._commitPager(st); }
        );
      },
      prevPage: function () {
        if (this.dynamicMode && !this.splitMode) return;
        var cur = this.getCurPage();
        if (cur <= 1) return;
        this.setCurPage(cur - 1);
        this.loadActiveDir(false);
      },
      nextPage: function () {
        if (this.dynamicMode && !this.splitMode) return;
        var cur = this.getCurPage();
        if (cur >= this.totalPages) return;
        this.setCurPage(cur + 1);
        this.loadActiveDir(false);
      },
      switchPane: function (pane) {
        if (this.activePane === pane && !this.splitMode) return;
        this.activePane = pane;
        this.page = this.getCurPage();
        this.loadActiveDir(false);
      },
      goUpDir: function () {
        var cur = this.getCurPath();
        var par = FE.parentPath(cur);
        if (par === cur) { bridge.toast("已在根目录"); return; }
        this.setCurPath(par);
        this.setCurPage(1);
        this.loadActiveDir(true);
      },
      handleBack: function () {
        if (this.authCodeOpen) { this.authCodeOpen = false; this.authCodeVal = ""; this.authCodeDisplay = ""; return; }
        if (this.menuOpen) { this.menuOpen = false; this.pendingDelUri = ""; return; }
        if (this.splitMode) {
          this.splitMode = false;
          cache.setPref("tovi_fm_split", "0");
          this.loadActiveDir(false);
          return;
        }
        bridge.navBack();
      },
      onTapEntry: function (f) {
        var self = this;
        if (!f || !f.uri) return;
        if (f.dirUncertain) {
          FE.probeEntrySafeO1(f.uri, function (res) {
            f.dirUncertain = false;
            f.isDir = !!(res && res.isDir);
            if (!f.isDir && res && res.size > 0) f.size = res.size;
            f.kind = FE.detectKind(f.name, f.isDir);
            FE.updateCacheEntryFlag(f.uri, f.isDir, f.size, self.activePane);
            if (f.isDir) {
              self.setCurPath(f.uri);
              self.setCurPage(1);
              self.loadActiveDir(true);
            } else {
              self.openWithMode(f, f.kind);
            }
          });
          return;
        }
        if (f.isDir) {
          self.setCurPath(f.uri);
          self.setCurPage(1);
          self.loadActiveDir(true);
          return;
        }
        self.openWithMode(f, f.kind);
      },
      openWithMode: function (f, mode) {
        var self = this;
        if (!f || !f.uri) return;
        var def = self.$app && self.$app.$def && self.$app.$def.data;
        if (mode === "image") {
          if (f.size && f.size > FE.MAX_SAFE_IMAGE_BYTES) {
            var gPayload = {
              uri: f.uri,
              name: f.name,
              size: String(f.size),
              mode: "guard",
              guardReason: "图片超过 10MB(" + FE.fmtSize(f.size) + ")，为防手表内存溢出已拦截，请长按闪传到官网查看原图",
              unlocked: self.dangerUnlocked ? "1" : "0"
            };
            if (def) def._fmPendingView = gPayload;
            bridge.navPush("fileview", gPayload);
            return;
          }
          var pPayload = { title: f.name, imgUrl: f.uri };
          if (def) def._previewPending = pPayload;
          bridge.navPush("preview", pPayload);
          return;
        }
        if (mode === "video") {
          FE.playVideoNative(f.uri, function (ok, err) {
            if (!ok && err) bridge.toast(err);
          });
          return;
        }
        if (FE.isArchiveKind(mode, f.name)) {
          var zPayload = { uri: f.uri, name: f.name, isRpk: mode === "rpk" ? "1" : "0", curDir: self.getCurPath(), otherDir: self.getOtherPath(), unlocked: self.dangerUnlocked ? "1" : "0" };
          if (def) def._fmPendingZip = zPayload;
          bridge.navPush("filezip", zPayload);
          return;
        }
        var viewMode = (mode === "audio") ? "audio" : (mode === "prop" ? "prop" : (FE.isTextKind(mode) ? "text" : "hex"));
        var vPayload = { uri: f.uri, name: f.name, size: String(f.size || 0), mode: viewMode, unlocked: self.dangerUnlocked ? "1" : "0" };
        if (def) def._fmPendingView = vPayload;
        bridge.navPush("fileview", vPayload);
      },
      openEntryMenu: function (f) {
        if (!f || !f.uri) return;
        this.menuTarget = f;
        this.pendingDelUri = "";
        this.menuUploadLabel = f.isDir ? "打包并闪传官网(30分钟)" : "闪传到官网(30分钟有效)";
        var otherKey = this.activePane === "A" ? "B栏" : "A栏";
        var list = [];
        if (!f.isDir) {
          list.push({ ok: true, id: "open", label: "打开 / 预览" });
          list.push({ ok: true, id: "openas", label: "打开方式" });
          list.push({ ok: true, id: "copy_other", label: "复制到" + otherKey });
          list.push({ ok: true, id: "move_other", label: "移动到" + otherKey });
          list.push({ ok: true, id: "rename", label: "重命名" });
          list.push({ ok: true, id: "prop", label: "属性与权限" });
          if (f.kind === "bak" && /\.bak$/i.test(f.name)) {
            list.push({ ok: true, id: "restore_bak", label: "还原此备份", cls: "shBtnTeal", txtCls: "shTxtTeal" });
          } else if (f.kind === "rpk") {
            list.push({ ok: true, id: "install_rpk", label: "安装此 RPK", cls: "shBtnTeal", txtCls: "shTxtTeal" });
          } else if (FE.isArchiveKind(f.kind, f.name)) {
            list.push({ ok: true, id: "unzip", label: "预览 / 解压", cls: "shBtnTeal", txtCls: "shTxtTeal" });
          }
          list.push({ ok: true, id: "delete", label: f.isProt ? "删除(需解锁)" : "删除", cls: "shBtnErr", txtCls: "shTxtErr" });
        } else {
          list.push({ ok: true, id: "open", label: "进入文件夹" });
          list.push({ ok: true, id: "pack_zip", label: "打包为 ZIP", cls: "shBtnTeal", txtCls: "shTxtTeal" });
          list.push({ ok: true, id: "move_other", label: "移动到" + otherKey });
          list.push({ ok: true, id: "rename", label: "重命名" });
          list.push({ ok: true, id: "prop", label: "属性与权限" });
          list.push({ ok: true, id: "delete", label: f.isProt ? "删除(需解锁)" : "删除", cls: "shBtnErr", txtCls: "shTxtErr" });
        }
        var slots = {};
        for (var i = 0; i < 8; i++) {
          slots["m" + i] = list[i] || { ok: false, id: "", label: "", cls: "shBtnDef", txtCls: "shTxtDef" };
        }
        this.menuSlots = slots;
        this.menuOpen = true;
      },
      runEntryAction: function (aid) {
        var self = this;
        var f = self.menuTarget;
        if (!f || aid === "close") { self.menuOpen = false; self.pendingDelUri = ""; return; }
        if (aid === "open") { self.menuOpen = false; self.onTapEntry(f); return; }
        if (aid === "unzip") { self.menuOpen = false; self.openWithMode(f, "zip"); return; }
        if (aid === "prop") { self.menuOpen = false; self.openWithMode(f, "prop"); return; }
        if (aid === "restore_bak") {
          self.menuOpen = false;
          FE.restoreBackupSafe(f.uri, self.dangerUnlocked, function (ok, msg) {
            bridge.toast(msg);
            if (ok) self.loadActiveDir(true);
          });
          return;
        }
        if (aid === "openas") {
          self.menuOpen = false;
          self._openAsTarget = f;
          var def = self.$app && self.$app.$def && self.$app.$def.data;
          if (def) {
            def._pickerResult = null;
            def._pickerCtx = {
              key: "fm_openas",
              title: "选择打开方式",
              sub: f.name,
              current: f.kind,
              options: [
                { id: "text", label: "文本 / 代码 / JSON 预览", desc: "8KB 限长直读 + 自动格式化 JSON + 轻编辑" },
                { id: "image", label: "图片缩放查看", desc: "复用商店高清缩放器并支持存相册" },
                { id: "audio", label: "音频播放器", desc: "自动缓存至内部区并调用原生播放" },
                { id: "video", label: "原生视频播放", desc: "调用系统媒体播放器播放视频" },
                { id: "zip", label: "压缩包 / RPK / APK 查看", desc: "64KB 零内存预览目录与解压" },
                { id: "hex", label: "十六进制 & 文件头", desc: "128B/页查看任意二进制/字体/数据库" }
              ]
            };
          }
          bridge.navPush("picker", { key: "fm_openas" });
          return;
        }
        if (aid === "install_rpk") {
          self.menuOpen = false;
          bridge.navPush("rpkinstall", { appId: "", method: "3", appJson: JSON.stringify({ id: "local_rpk", name: f.name, rpkUrl: f.uri, rpkFallbackUrl: f.uri }) });
          return;
        }
        if (aid === "copy_other") {
          self.menuOpen = false;
          var dstC = FE.joinPath(self.getOtherPath(), f.name);
          FE.copyFileSafe(f.uri, dstC, self.dangerUnlocked, function (ok, msg) {
            bridge.toast(msg);
            if (ok && self.splitMode) self.loadActiveDir(true);
          });
          return;
        }
        if (aid === "move_other") {
          self.menuOpen = false;
          var dstM = FE.joinPath(self.getOtherPath(), f.name);
          FE.moveOrRenameSafe(f.uri, dstM, self.dangerUnlocked, function (ok, msg) {
            bridge.toast(msg);
            if (ok) self.loadActiveDir(true);
          });
          return;
        }
        if (aid === "rename") {
          self.menuOpen = false;
          bridge.openInputMethod({ inputText: f.name, confirmText: "重命名", maxLength: 64 }, function (ok, val) {
            var nn = String(val || "").replace(/[\\/:*?"<>|]/g, "").replace(/^\s+|\s+$/g, "");
            if (!ok || !nn || nn === f.name) return;
            var dstR = FE.joinPath(FE.parentPath(f.uri), nn);
            FE.moveOrRenameSafe(f.uri, dstR, self.dangerUnlocked, function (rok, rmsg) {
              bridge.toast(rmsg);
              if (rok) self.loadActiveDir(true);
            });
          });
          return;
        }
        if (aid === "pack_zip") {
          self.menuOpen = false;
          var dstZ = FE.joinPath(self.getCurPath(), f.name + ".zip");
          self.busyTitle = "打包为 ZIP";
          self.busyStatus = "准备打包 " + f.name;
          self.busyPct = 5;
          self.busyFillCls = progStepCls(5);
          self.busyCancelable = false;
          self.busyOpen = true;
          FE.packFolderToZip(f.uri, dstZ, self.dangerUnlocked, function (pct, st) {
            self.busyPct = pct;
            self.busyFillCls = progStepCls(pct);
            self.busyStatus = st;
          }, function (ok, msg) {
            self.busyOpen = false;
            bridge.toast(msg);
            if (ok) self.loadActiveDir(true);
          });
          return;
        }
        if (aid === "upload") {
          self.menuOpen = false;
          self.startEphemeralUpload(f);
          return;
        }
        if (aid === "delete") {
          if (self.pendingDelUri !== f.uri) {
            self.pendingDelUri = f.uri;
            bridge.toast("再点一次「删除」确认执行");
            return;
          }
          self.menuOpen = false;
          self.pendingDelUri = "";
          FE.deleteSafe(f.uri, f.isDir, self.dangerUnlocked, function (ok, msg) {
            bridge.toast(msg);
            if (ok) self.loadActiveDir(true);
          });
        }
      },
      startEphemeralUpload: function (f) {
        var self = this;
        self.busyTitle = "30分钟闪传至官网";
        self.busyStatus = "准备上传 " + f.name;
        self.busyPct = 4;
        self.busyFillCls = progStepCls(4);
        self.busyCancelable = true;
        self.busyOpen = true;
        self._busyHandle = FE.uploadEphemeral(f.uri, f.isDir, function (pct, txt) {
          self.busyPct = pct;
          self.busyFillCls = progStepCls(pct);
          self.busyStatus = txt;
        }, function (ok, res) {
          self.busyOpen = false;
          self._busyHandle = null;
          if (!ok) {
            bridge.toast(String(res || "上传失败"));
            return;
          }
          if (res && res.oneTimeAuthCode) {
            var code = String(res.oneTimeAuthCode);
            self.authCodeVal = code;
            self.authCodeDisplay = code.split("").join(" ");
            self.authCodeOpen = true;
          } else {
            bridge.toast("已上传至本人官网收件箱(30分钟后销毁)");
          }
        });
      },
      cancelBusyOp: function () {
        if (this._busyHandle && this._busyHandle.cancel) {
          try { this._busyHandle.cancel(); } catch (e) {}
        }
        this._busyHandle = null;
        this.busyOpen = false;
        bridge.toast("已取消上传");
      },
      openQuickRoots: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerCtx = {
            key: "fm_roots",
            title: "快捷目录书签",
            sub: "当前：" + this.getCurPath(),
            current: this.getCurPath(),
            options: FE.QUICK_ROOTS
          };
        }
        bridge.navPush("picker", { key: "fm_roots" });
      },
      openTopMenu: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = null;
          def._pickerCtx = {
            key: "fm_topmenu",
            title: "文件工作台工具",
            sub: "MT双栏 + 20类图标 + 防崩溃",
            current: "",
            options: [
              { id: "toggle_split", label: this.splitMode ? "切回 A/B 单栏大图模式" : "开启左右双排对比模式", desc: "单列表防溢出成对双排，A/B独立目录" },
              { id: "sort", label: "文件排序方式", desc: "按名称、体积或修改时间排序" },
              { id: "jump", label: "手动输入跳转路径", desc: "例如 D:/quickapp/install" },
              { id: "new_dir", label: "新建文件夹", desc: "在当前目录创建子文件夹" },
              { id: "new_file", label: "新建空白文本文件", desc: "在当前目录创建文件" },
              { id: "refresh", label: "刷新当前目录", desc: "清除缓存重新扫描" },
              { id: "toggle_danger", label: this.dangerUnlocked ? "重新锁定系统高危目录" : "临时解锁高危目录写删", desc: this.dangerUnlocked ? "当前已解锁(高风险)" : "默认保护 system/com.xtc 防止变砖", tag: this.dangerUnlocked ? "已解锁" : "安全", tagTone: this.dangerUnlocked ? "warn" : "rec" }
            ]
          };
        }
        bridge.navPush("picker", { key: "fm_topmenu" });
      },
      runTopMenuAction: function (id) {
        var self = this;
        if (id === "toggle_split") {
          self.splitMode = !self.splitMode;
          cache.setPref("tovi_fm_split", self.splitMode ? "1" : "0");
          self.loadActiveDir(false);
          return;
        }
        if (id === "sort") {
          var def = self.$app && self.$app.$def && self.$app.$def.data;
          if (def) {
            def._pickerResult = null;
            def._pickerCtx = { key: "fm_sort", title: "排列顺序", sub: "超80项大目录自动启极速模式", current: self.sortMode, options: SORT_OPTS };
          }
          bridge.navPush("picker", { key: "fm_sort" });
          return;
        }
        if (id === "jump") {
          bridge.openInputMethod({ inputText: self.getCurPath(), confirmText: "跳转", maxLength: 120 }, function (ok, val) {
            if (!ok || !val) return;
            self.setCurPath(String(val));
            self.setCurPage(1);
            self.loadActiveDir(true);
          });
          return;
        }
        if (id === "new_dir" || id === "new_file") {
          var isD = id === "new_dir";
          bridge.openInputMethod({ inputText: isD ? "新建文件夹" : "note.txt", confirmText: "创建", maxLength: 48 }, function (ok, val) {
            if (!ok || !val) return;
            FE.createEntrySafe(self.getCurPath(), String(val), isD, self.dangerUnlocked, function (cok, cmsg) {
              bridge.toast(cmsg);
              if (cok) self.loadActiveDir(true);
            });
          });
          return;
        }
        if (id === "refresh") {
          self.loadActiveDir(true);
          return;
        }
        if (id === "toggle_danger") {
          self.dangerUnlocked = !self.dangerUnlocked;
          bridge.toast(self.dangerUnlocked ? "已临时解锁高危目录写删(退出自动恢复锁定)" : "已恢复系统高危目录保护锁");
        }
      }
    }
  };
};
