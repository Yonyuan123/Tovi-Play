// Tovi Play Watch Flattened Virtualized Comment List Engine (v5.6.1, Pure ES5)
// Cuts per-comment DOM nodes by ~90% (from ~490 nested 1+6 slot nodes down to ~50 flat nodes)
// and adds progressive root-thread pagination (8 initial, +10 per tap) for silky scrolling on RTOS.
var TS = toviRequire("themeStyles");
var emoji = toviRequire("emoji");

function clip(s, n) {
  var t = String(s || "").replace(/\s+/g, " ");
  return t.length > n ? (t.slice(0, n - 1) + "..") : t;
}

function normCommentImages(rawImgs, apiOrigin) {
  var out = [];
  if (!rawImgs || !rawImgs.length) return out;
  var base = String(apiOrigin || "https://api.example.com").replace(/\/+$/, "");
  for (var i = 0; i < rawImgs.length && out.length < 3; i++) {
    var u = String(rawImgs[i] || "").trim();
    if (!u) continue;
    if (u.indexOf("http://") !== 0 && u.indexOf("https://") !== 0 && u.charAt(0) === "/") {
      u = base + u;
    }
    out.push(u);
  }
  return out;
}

function buildFlatRows(comments, expandedThreads, pendingDelCid, visibleRoots, apiOrigin) {
  var list = comments || [];
  var byId = {};
  var i;
  for (i = 0; i < list.length; i++) {
    if (list[i] && list[i].id) byId[list[i].id] = list[i];
  }
  var roots = [];
  var repliesByRoot = {};
  for (i = 0; i < list.length; i++) {
    var c = list[i];
    if (!c) continue;
    var rid = (c.rootId && byId[c.rootId]) ? String(c.rootId) : ((c.replyToId && byId[c.replyToId]) ? String(c.replyToId) : "");
    if (!rid || rid === String(c.id)) {
      roots.push(c);
    } else {
      var cur = byId[rid];
      var guard = 0;
      while (cur && cur.replyToId && byId[cur.replyToId] && guard < 10) {
        cur = byId[cur.replyToId];
        guard++;
      }
      var topId = (cur && cur.id) || rid;
      if (!repliesByRoot[topId]) repliesByRoot[topId] = [];
      repliesByRoot[topId].push(c);
    }
  }
  roots.sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); });

  var cap = Math.max(8, Number(visibleRoots || 8));
  var showRoots = roots.length > cap ? roots.slice(0, cap) : roots;
  var remainingRoots = Math.max(0, roots.length - showRoots.length);
  var expMap = expandedThreads || {};
  var delCid = String(pendingDelCid || "");
  var out = [];

  for (i = 0; i < showRoots.length; i++) {
    var r = showRoots[i];
    var subs = repliesByRoot[r.id] || [];
    subs.sort(function (a, b) { return Number(a.createdAt || 0) - Number(b.createdAt || 0); });

    var rBody = String(r.text || "");
    var rHasEm = emoji.hasEmoji(rBody);
    var rUseRows = rHasEm || rBody.length > 14;
    var rImgs = normCommentImages(r.images, apiOrigin);
    out.push({
      id: r.id,
      isSub: false,
      isMore: false,
      cardCls: subs.length > 0 ? "cmtCardTop" : "cmtCardSolo",
      authorShort: clip(r.author || "表友", r.isAuthor ? 4 : 5),
      badgeIcon: TS.badgeIconSrc(r.authorBadge),
      isAuthor: !!r.isAuthor,
      canDelete: !!r.canDelete,
      delLabel: (delCid && delCid === String(r.id)) ? "确认删?" : "删除",
      timeText: r.createdAtText ? String(r.createdAtText) : "",
      bodyText: rBody,
      hasEm: rUseRows,
      emRows: rUseRows ? emoji.packVisualRows(rBody, 20, 10, 5) : [],
      hasImg: rImgs.length > 0,
      img0: rImgs[0] || "",
      imgBadge: rImgs.length > 1 ? ("共" + rImgs.length + "张 · 查看") : "点开缩放/保存",
      _safeAvatar: r._safeAvatar || "/common/img/ic/person.png",
      headframeUrl: String(r.headframeUrl || ""),
      rootId: r.id,
      _subTotal: subs.length,
      moreText: "",
      raw: r
    });

    if (subs.length > 0) {
      var stage = Number(expMap[r.id] || 0);
      var maxPages = Math.ceil(subs.length / 6);
      var startIdx = 0;
      var endIdx = Math.min(2, subs.length);
      var moreTxt = "";
      if (subs.length > 2) {
        if (stage <= 0) {
          startIdx = 0;
          endIdx = 2;
          moreTxt = "展开其余 " + (subs.length - 2) + " 条回复 (共" + subs.length + "条)";
        } else {
          if (stage > maxPages) stage = maxPages;
          startIdx = (stage - 1) * 6;
          endIdx = Math.min(subs.length, startIdx + 6);
          if (stage < maxPages) {
            moreTxt = "下一页回复 (" + (endIdx + 1) + "~" + Math.min(subs.length, endIdx + 6) + " / 共" + subs.length + "条)";
          } else {
            moreTxt = "收起回复 (" + (startIdx + 1) + "~" + endIdx + " / 共" + subs.length + "条)";
          }
        }
      }
      for (var j = startIdx; j < endIdx; j++) {
        var s = subs[j];
        var isLastSub = (j === endIdx - 1) && !moreTxt;
        var showAt = !!(s.replyToAuthor && s.replyToId && s.replyToId !== r.id);
        var prefix = showAt ? ("回复 @" + clip(s.replyToAuthor, 5) + ": ") : "";
        var sBody = prefix + String(s.text || "");
        var sHasEm = emoji.hasEmoji(sBody);
        var sUseRows = sHasEm || sBody.length > 13;
        var sImgs = normCommentImages(s.images, apiOrigin);
        out.push({
          id: s.id,
          isSub: true,
          isMore: false,
          cardCls: isLastSub ? "cmtSubCardEnd" : "cmtSubCardMid",
          authorShort: clip(s.author || "表友", s.isAuthor ? 4 : 5),
          badgeIcon: TS.badgeIconSrc(s.authorBadge),
          isAuthor: !!s.isAuthor,
          canDelete: !!s.canDelete,
          delLabel: (delCid && delCid === String(s.id)) ? "确认删?" : "删除",
          timeText: s.createdAtText ? String(s.createdAtText).slice(0, 16) : "",
          bodyText: sBody,
          hasEm: sUseRows,
          emRows: sUseRows ? emoji.packVisualRows(sBody, 18, 10, 5) : [],
          hasImg: sImgs.length > 0,
          img0: sImgs[0] || "",
          imgBadge: sImgs.length > 1 ? ("共" + sImgs.length + "张 · 查看") : "点开缩放/保存",
          _safeAvatar: s._safeAvatar || "/common/img/ic/person.png",
          headframeUrl: String(s.headframeUrl || ""),
          rootId: r.id,
          _subTotal: subs.length,
          moreText: "",
          raw: s
        });
      }
      if (moreTxt) {
        out.push({
          id: "_more_" + r.id,
          isSub: true,
          isMore: true,
          cardCls: "cmtSubMoreCard",
          rootId: r.id,
          _subTotal: subs.length,
          moreText: moreTxt,
          raw: null
        });
      }
    }
  }

  return {
    rows: out,
    totalRoots: roots.length,
    remainingRoots: remainingRoots
  };
}

function makeFlatCmtItemNode() {
  return {
    type: "list-item",
    attr: { type: "cmt_flat" },
    repeat: { exp: function () { return this.cmtRows; }, value: "cm" },
    classList: ["cmtFlatWrap"],
    children: [
      {
        type: "div",
        attr: {},
        shown: function () { return !!(this.cm && !this.cm.isMore); },
        classList: function () { return [this.cm ? this.cm.cardCls : "cmtCardSolo"]; },
        children: [
          {
            type: "div",
            attr: {},
            classList: function () { return [this.cm && this.cm.isSub ? "cmtSubRowFlat" : "cmtMainRow"]; },
            children: [
              {
                type: "stack",
                attr: {},
                classList: function () { return [this.cm && this.cm.isSub ? "cmtSubAvStack" : "cmtMainAvStack"]; },
                events: { click: function (ev) { this.openCommentAuthor(this.cm && this.cm.raw, ev); } },
                children: [
                  {
                    type: "div",
                    attr: {},
                    classList: function () { return [this.cm && this.cm.isSub ? "cmtSubAvPad" : "cmtMainAvPad"]; },
                    children: [
                      {
                        type: "image",
                        attr: { src: function () { return (this.cm && this.cm._safeAvatar) || "/common/img/ic/person.png"; } },
                        classList: function () { return [this.cm && this.cm.isSub ? "cmtSubAv" : "cmtMainAv"]; }
                      }
                    ]
                  },
                  {
                    type: "image",
                    attr: { src: function () { return (this.cm && this.cm.headframeUrl) || ""; } },
                    shown: function () { return !!(this.cm && this.cm.headframeUrl); },
                    classList: function () { return [this.cm && this.cm.isSub ? "cmtSubHf" : "cmtMainHf"]; }
                  }
                ]
              },
              {
                type: "div",
                attr: {},
                classList: function () { return [this.cm && this.cm.isSub ? "cmtSubColFlat" : "cmtMainCol"]; },
                events: { click: function () { this.replyToComment(this.cm && this.cm.raw); } },
                children: [
                  {
                    type: "div",
                    attr: {},
                    classList: ["cmtHeadRow"],
                    children: [
                      {
                        type: "text",
                        attr: { value: function () { return (this.cm && this.cm.authorShort) || ""; } },
                        classList: function () {
                          return [
                            (this.cm && this.cm.isSub) ? "cmtSubAuthor" : "cmtAuthor",
                            (this.cm && this.cm.isAuthor) ? "cmtAuthorOwner" : ""
                          ];
                        }
                      },
                      {
                        type: "image",
                        attr: { src: function () { return (this.cm && this.cm.badgeIcon) || ""; } },
                        shown: function () { return !!(this.cm && this.cm.badgeIcon); },
                        classList: ["badgeIc13"]
                      },
                      {
                        type: "text",
                        attr: { value: "作者" },
                        shown: function () { return !!(this.cm && this.cm.isAuthor); },
                        classList: ["cmtOwnerTag"]
                      }
                    ]
                  },
                  emoji.makeRichBox(
                    function () { return !!(this.cm && this.cm.hasEm); },
                    function () { return (this.cm && this.cm.bodyText) || ""; },
                    function () { return (this.cm && this.cm.emRows) || []; },
                    "cmtBody",
                    "em16",
                    function () { return [(this.cm && this.cm.isSub) ? "cmtSubBody" : "cmtBody", this.fsBodyCls]; },
                    "emTxt",
                    10,
                    5
                  ),
                  {
                    type: "stack",
                    attr: {},
                    shown: function () { return !!(this.cm && this.cm.hasImg); },
                    classList: ["cmtImgCard"],
                    events: { click: function (ev) { this.openCommentImages(this.cm && this.cm.raw, ev); } },
                    children: [
                      {
                        type: "image",
                        attr: { src: function () { return (this.cm && this.cm.img0) || ""; } },
                        classList: ["cmtImgThumb"]
                      },
                      {
                        type: "div",
                        attr: {},
                        classList: ["cmtImgOverlay"],
                        children: [
                          {
                            type: "div",
                            attr: {},
                            classList: ["cmtImgBadgeBox"],
                            children: [
                              {
                                type: "text",
                                attr: { value: function () { return (this.cm && this.cm.imgBadge) || "点开缩放"; } },
                                classList: ["cmtImgBadgeTxt"]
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
                    classList: ["cmtFootRow"],
                    children: [
                      {
                        type: "text",
                        attr: { value: function () { return (this.cm && this.cm.timeText) || ""; } },
                        classList: ["cmtTime"]
                      },
                      {
                        type: "div",
                        attr: {},
                        shown: function () { return !!(this.cm && this.cm.canDelete); },
                        classList: ["cmtDelBtn"],
                        events: { click: function (ev) { this.deleteOwnComment(this.cm, ev); } },
                        children: [
                          { type: "text", attr: { value: function () { return (this.cm && this.cm.delLabel) || "删除"; } }, classList: ["cmtDelTxt"] }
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
      {
        type: "div",
        attr: {},
        shown: function () { return !!(this.cm && this.cm.isMore); },
        classList: ["cmtSubMoreCard"],
        events: { click: function () { if (this.cm && this.cm.rootId) this.toggleThreadExpand(this.cm.rootId); } },
        children: [
          {
            type: "div",
            attr: {},
            classList: ["cmtMoreRowFlat"],
            children: [
              { type: "text", attr: { value: function () { return (this.cm && this.cm.moreText) || ""; } }, classList: ["cmtMoreTxt"] }
            ]
          }
        ]
      }
    ]
  };
}

function makeLoadMoreRootsNode() {
  return {
    type: "list-item",
    attr: { type: "cmt_more_roots" },
    repeat: { exp: function () { return this.cmtMoreRows; }, value: "_cmr" },
    classList: ["cmtMoreRootsWrap"],
    children: [
      {
        type: "div",
        attr: {},
        classList: ["cmtLoadMoreBtn"],
        events: { click: function () { this.loadMoreComments(); } },
        children: [
          { type: "text", attr: { value: function () { return this.cmtMoreLabel || "加载更多评论"; } }, classList: ["cmtLoadMoreTxt"] }
        ]
      }
    ]
  };
}

function applyFlatCmtStyles(styleObj) {
  styleObj[".cmtFlatWrap"] = { flexDirection: "column", alignItems: "center", width: "240px" };
  styleObj[".cmtCardSolo"] = {
    flexDirection: "column", width: "228px", borderRadius: "16px", backgroundColor: "#16181F",
    paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", marginBottom: "8px"
  };
  styleObj[".cmtCardTop"] = {
    flexDirection: "column", width: "228px", borderTopLeftRadius: "16px", borderTopRightRadius: "16px",
    borderBottomLeftRadius: "4px", borderBottomRightRadius: "4px", backgroundColor: "#16181F",
    paddingTop: "10px", paddingBottom: "8px", paddingLeft: "10px", paddingRight: "10px", marginBottom: "1px"
  };
  styleObj[".cmtSubCardMid"] = {
    flexDirection: "column", width: "228px", backgroundColor: "#1F2330",
    paddingTop: "7px", paddingBottom: "7px", paddingLeft: "16px", paddingRight: "10px", marginBottom: "1px"
  };
  styleObj[".cmtSubCardEnd"] = {
    flexDirection: "column", width: "228px", borderBottomLeftRadius: "16px", borderBottomRightRadius: "16px",
    backgroundColor: "#1F2330", paddingTop: "7px", paddingBottom: "9px", paddingLeft: "16px", paddingRight: "10px", marginBottom: "8px"
  };
  styleObj[".cmtSubMoreCard"] = {
    flexDirection: "column", alignItems: "center", width: "228px",
    borderBottomLeftRadius: "16px", borderBottomRightRadius: "16px",
    backgroundColor: "#1F2330", paddingTop: "4px", paddingBottom: "8px", paddingLeft: "12px", paddingRight: "12px", marginBottom: "8px"
  };
  styleObj[".cmtSubRowFlat"] = { flexDirection: "row", alignItems: "flex-start", width: "202px" };
  styleObj[".cmtSubColFlat"] = { flexDirection: "column", alignItems: "flex-start", width: "172px", paddingLeft: "6px", "opacity:active": "0.75" };
  styleObj[".cmtMoreRowFlat"] = {
    justifyContent: "center", alignItems: "center", width: "204px", height: "26px",
    borderRadius: "10px", backgroundColor: "#1E293B", "opacity:active": "0.7"
  };
  styleObj[".cmtMoreRootsWrap"] = { flexDirection: "column", alignItems: "center", width: "240px", marginBottom: "12px" };
  styleObj[".cmtLoadMoreBtn"] = {
    justifyContent: "center", alignItems: "center", width: "228px", height: "34px",
    borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1px", borderColor: TS.COLORS.outline,
    "opacity:active": "0.7"
  };
  styleObj[".cmtLoadMoreTxt"] = { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.secondary };
  styleObj[".cfbLinkBtn"] = {
    flexDirection: "row", justifyContent: "center", alignItems: "center",
    width: "228px", height: "36px", borderRadius: "18px",
    backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1px", borderColor: TS.COLORS.outline,
    marginTop: "8px", "opacity:active": "0.75"
  };
  styleObj[".cfbLinkTxt"] = { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody, textAlign: "center" };
  return styleObj;
}

module.exports = {
  buildFlatRows: buildFlatRows,
  makeFlatCmtItemNode: makeFlatCmtItemNode,
  makeLoadMoreRootsNode: makeLoadMoreRootsNode,
  applyFlatCmtStyles: applyFlatCmtStyles
};
