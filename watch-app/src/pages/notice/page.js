module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");
  var emoji = toviRequire("emoji");

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function safeAvatar(u, tok) {
    var s = String(u || "");
    var fb = "/common/img/ic/person.png";
    if (tok === "OFFICIAL") fb = "/common/img/icon.png";
    else if (tok === "SAFETY_BOT") fb = "/common/img/ic/spark.png";
    if (!s || s.indexOf(".svg") >= 0 || s.indexOf("/assets/logo") >= 0) return fb;
    if (s.indexOf("/") === 0 && s.indexOf("/common/") !== 0) return fb;
    return s;
  }

  function splitBodyToChunks(bodyStr) {
    var raw = String(bodyStr || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var lines = raw.split("\n");
    var out = [];
    var buf = "";
    var i;
    function pushChunk(str) {
      var hasE = emoji.hasEmoji(str);
      out.push({ idx: out.length, text: str, hasEm: hasE, emRows: hasE ? emoji.packVisualRows(str, 20, 4) : [] });
    }
    for (i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (!ln) {
        if (buf) {
          pushChunk(buf);
          buf = "";
        }
        continue;
      }
      if (buf && (buf.length + ln.length + 1) > 160) {
        pushChunk(buf);
        buf = ln;
      } else {
        buf = buf ? (buf + "\n" + ln) : ln;
      }
      while (buf.length > 200) {
        pushChunk(buf.slice(0, 180));
        buf = buf.slice(180);
      }
    }
    if (buf) pushChunk(buf);
    if (out.length === 0) pushChunk("暂无正文内容");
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
          classList: ["header"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: function () { return this.pageHeader; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.loadBody(); } },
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
              attr: { type: "hdr" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["senderCard"],
                  events: { click: function () { this.openSenderProfile(); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.senderAvatar; } }, classList: ["sAvatar"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["sMeta"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["sNameRow"],
                          children: [
                            { type: "text", attr: { value: function () { return this.senderName; } }, classList: ["sName"] },
                            {
                              type: "image",
                              attr: { src: function () { return this.senderBadgeIcon; } },
                              shown: function () { return !!this.senderBadgeIcon; },
                              classList: ["badgeIc13"]
                            }
                          ]
                        },
                        { type: "text", attr: { value: function () { return this.timeText || "点击查看发布者主页"; } }, classList: ["sTime"] }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic14r"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "title" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["titleCard"],
                  children: [
                    {
                      type: "text",
                      attr: { value: function () { return this.noticeTitle; } },
                      shown: function () { return !TS.shouldUseMarquee(this.noticeTitle, 13, this.mqOn); },
                      classList: ["nTitle"]
                    },
                    {
                      type: "marquee",
                      attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.noticeTitle; } },
                      shown: function () { return TS.shouldUseMarquee(this.noticeTitle, 13, this.mqOn); },
                      classList: ["nTitleMq"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "para" },
              repeat: { exp: function () { return this.chunks; }, value: "ck" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["bodyCard"],
                  children: [
                    emoji.makeRichBox(
                      function () { return !!(this.ck && this.ck.hasEm); },
                      function () { return (this.ck && this.ck.text) || ""; },
                      function () { return (this.ck && this.ck.emRows) || []; },
                      "bodyTxt",
                      "em16"
                    )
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
      ".ic14r": { width: "14px", height: "14px" },
      ".hTitle": {
        width: "146px",
        height: "24px",
        fontSize: "17px",
        fontWeight: "bold",
        textAlign: "center",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".scroll": {
        flexDirection: "column",
        width: "240px",
        height: "198px"
      },
      ".section": {
        flexDirection: "column",
        alignItems: "center",
        width: "240px",
        marginBottom: "6px"
      },
      ".senderCard": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "54px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.card,
        paddingLeft: "8px",
        paddingRight: "8px",
        "opacity:active": "0.7"
      },
      ".sAvatar": {
        width: "36px",
        height: "36px",
        borderRadius: "18px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".sMeta": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "152px",
        height: "42px",
        paddingLeft: "8px"
      },
      ".sNameRow": {
        flexDirection: "row",
        alignItems: "center",
        width: "144px",
        height: "20px"
      },
      ".sName": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".badgeIc13": {
        width: "15px",
        height: "15px",
        marginLeft: "4px"
      },
      ".sTime": {
        width: "144px",
        height: "18px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "2px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".titleCard": {
        flexDirection: "column",
        width: "228px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.primaryContainer,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".nTitle": {
        width: "208px",
        fontSize: "17px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".nTitleMq": {
        width: "208px",
        height: "24px",
        fontSize: "17px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface
      },
      ".bodyCard": {
        flexDirection: "column",
        width: "228px",
        borderRadius: "12px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".bodyTxt": {
        width: "208px",
        fontSize: "15px",
        color: TS.COLORS.onSurfaceBody
      },
      ".emBox": { flexDirection: "column", alignItems: "flex-start", width: "208px" },
      ".emLines": { flexDirection: "column", alignItems: "flex-start", width: "208px" },
      ".emLine": { flexDirection: "row", alignItems: "center", width: "208px", height: "20px", marginTop: "2px" },
      ".emTxt": { height: "18px", fontSize: "14px", color: TS.COLORS.onSurfaceBody, lines: 1 },
      ".em16": { width: "16px", height: "16px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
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
          id: "",
          nid: "",
          kind: "msg",
          title: "",
          actorName: "",
          actorToken: "",
          actorAvatar: "",
          badgeIcon: "",
          createdAtText: "",
          snippet: "",
          pageHeader: "消息详情",
          noticeTitle: "正在读取消息...",
          senderName: "Tovi工作室",
          senderToken: "OFFICIAL",
          senderAvatar: "/common/img/icon.png",
          senderBadgeIcon: "/common/img/ic/badge_1.png",
          timeText: "",
          fallbackSnippet: "",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25",
          chunks: [{ idx: 0, text: "正在联网加载完整内容..." }]
        };
      },
      onInit: function (params) {
        var self = this;
        var cacheMod = toviRequire("cache");
        bridge.enableSwipeBack();
        TS.syncMqPrefs(self, cacheMod);
        var rp = bridge.getRouterParams() || {};
        function applyMeta(p) {
          self.nid = String((p && p.id) || "");
          self.kind = String((p && p.kind) || "msg");
          self.pageHeader = (self.kind === "ann" || self.nid.indexOf("ann_") === 0) ? "更新公告" : "消息详情";
          if (p && p.title) self.noticeTitle = String(p.title);
          var aName = String((p && p.actorName) || "Tovi工作室");
          var aTok = String((p && p.actorToken) || "OFFICIAL");
          var aAv = String((p && p.actorAvatar) || "");
          var bIc = String((p && p.badgeIcon) || "");
          self.senderName = trimText(aName, 8);
          self.senderToken = aTok;
          self.senderAvatar = safeAvatar(aAv, aTok);
          self.senderBadgeIcon = bIc;
          self.timeText = String((p && p.createdAtText) || "");
          self.fallbackSnippet = String((p && p.snippet) || "");
          if (self.fallbackSnippet) {
            self.chunks = splitBodyToChunks(self.fallbackSnippet);
          }
          self.loadBody();
        }
        var merged = {
          id: (params && params.id) || rp.id || self.id || "",
          kind: (params && params.kind) || rp.kind || self.kind || "msg",
          title: (params && params.title) || rp.title || self.title || "",
          actorName: (params && params.actorName) || rp.actorName || self.actorName || "",
          actorToken: (params && params.actorToken) || rp.actorToken || self.actorToken || "",
          actorAvatar: (params && params.actorAvatar) || rp.actorAvatar || self.actorAvatar || "",
          badgeIcon: (params && params.badgeIcon) || rp.badgeIcon || self.badgeIcon || "",
          createdAtText: (params && params.createdAtText) || rp.createdAtText || self.createdAtText || "",
          snippet: (params && params.snippet) || rp.snippet || self.snippet || ""
        };
        if (merged.id) {
          applyMeta(merged);
        } else {
          var memPending = null;
          try {
            if (self.$app && self.$app.$def && self.$app.$def.data && self.$app.$def.data._pendingNotice) {
              memPending = self.$app.$def.data._pendingNotice;
              self.$app.$def.data._pendingNotice = null;
            }
          } catch (eMem) {}
          if (memPending && memPending.id) {
            applyMeta(memPending);
            return;
          }
          if (cacheMod.readJsonFile) {
            cacheMod.readJsonFile("internal://cache/tovi_pending_notice.json", function (ok, parsed) {
              if (ok && parsed && parsed.id) {
                applyMeta(parsed);
              } else {
                cacheMod.getPref("tovi_pending_notice", "", function (raw) {
                  var p2 = null;
                  if (raw) {
                    try { p2 = JSON.parse(raw); } catch (e) {}
                  }
                  applyMeta(p2 || merged);
                });
              }
            });
          } else {
            cacheMod.getPref("tovi_pending_notice", "", function (raw) {
              var parsed = null;
              if (raw) {
                try { parsed = JSON.parse(raw); } catch (e) {}
              }
              applyMeta(parsed || merged);
            });
          }
        }
      },
      loadBody: function () {
        var self = this;
        if (!self.nid) {
          self.chunks = splitBodyToChunks(self.fallbackSnippet || "未找到消息编号，请返回重试");
          return;
        }
        var fn = (self.kind === "ann" || self.nid.indexOf("ann_") === 0) ? api.getAnnouncementDetail : api.getNotificationBody;
        fn(self.nid, function (ok, res, err) {
          if (ok && res && res.ok) {
            if (res.title) self.noticeTitle = String(res.title);
            if (res.actorName) self.senderName = trimText(String(res.actorName), 8);
            if (res.actorToken) self.senderToken = String(res.actorToken);
            if (res.actorWatchAvatar || res.actorAvatar) {
              self.senderAvatar = safeAvatar(res.actorWatchAvatar || res.actorAvatar, self.senderToken);
            }
            if (res.actorBadge) {
              self.senderBadgeIcon = TS.badgeIconSrc(res.actorBadge);
            }
            if (res.createdAtText) self.timeText = String(res.createdAtText);
            self.chunks = splitBodyToChunks(res.body || self.fallbackSnippet || "暂无内容");
          } else if (self.fallbackSnippet) {
            self.chunks = splitBodyToChunks(self.fallbackSnippet);
          } else {
            self.chunks = [{ idx: 0, text: api.humanError(res, err, "加载公告失败") + "，请点右上角刷新" }];
          }
        });
      },
      openSenderProfile: function () {
        if (!this.senderToken) return;
        bridge.navPush("author", { token: this.senderToken, name: this.senderName || "创作者" });
      }
    }
  };
};
