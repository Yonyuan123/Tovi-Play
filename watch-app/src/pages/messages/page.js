module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");
  var emoji = toviRequire("emoji");

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function typeLabel(tp) {
    if (tp === "release_note") return "更新公告";
    if (tp === "broadcast") return "官方公告";
    if (tp === "notice") return "全站公告";
    if (tp === "safety_notice") return "安全说明";
    if (tp === "safety_warn") return "安全拦截";
    if (tp === "safety_mute") return "禁言通知";
    if (tp === "rpk_approved") return "审核通过";
    if (tp === "rpk_submitted") return "已提交审";
    if (tp === "rpk_queued") return "审核排队";
    if (tp === "rpk_quarantined") return "安全复核";
    if (tp === "update_quarantined") return "更新复核";
    if (tp === "quarantine_released") return "隔离放行";
    if (tp === "quarantine_rejected") return "隔离驳回";
    if (tp === "ai_rollback") return "版本回滚";
    if (tp === "rpk_updated") return "版本更新";
    if (tp === "rpk_update_live" || tp === "theme_update_live") return "更新上线";
    if (tp === "compat_fail") return "实测异常";
    if (tp === "work_milestone") return "里程碑";
    if (tp === "risk_alert") return "异常预警";
    if (tp === "rpk_rejected") return "审核未过";
    if (tp === "rpk_takedown") return "应用下架";
    if (tp === "rpk_restored") return "恢复上架";
    if (tp === "takedown") return "作品下架";
    if (tp === "credit_incentive") return "积分激励";
    if (tp === "credit_adjust") return "积分变动";
    if (tp === "credit_refund") return "积分退还";
    if (tp === "badge_approved" || tp === "badge_rejected") return "认证结果";
    if (tp === "urge") return "催更提醒";
    if (tp === "rate") return "收到评分";
    if (tp === "system") return "系统通知";
    if (tp === "new_work") return "关注新作";
    if (tp === "follow") return "新增粉丝";
    if (tp === "reply") return "评论回复";
    if (tp === "like") return "作品获赞";
    if (tp === "creator_feedback") return "作品反馈";
    if (tp === "creator_feedback_reply") return "反馈回复";
    if (tp === "comment") return "新评论";
    return "系统通知";
  }

  function safeAvatar(u, tok) {
    var s = String(u || "");
    var fb = "/common/img/ic/person.png";
    if (tok === "OFFICIAL") fb = "/common/img/icon.png";
    else if (tok === "SAFETY_BOT") fb = "/common/img/ic/spark.png";
    if (!s || s.indexOf(".svg") >= 0 || s.indexOf("/assets/logo") >= 0) {
      return fb;
    }
    if (s.indexOf("/") === 0 && s.indexOf("/common/") !== 0) {
      return fb;
    }
    return s;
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
              events: { click: function () { this.handleBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            {
              type: "text",
              attr: { value: function () { return this.inAnnFolder ? "更新公告" : (this.inUrgeFolder ? "催更通知" : "消息与关注"); } },
              classList: ["hTitle"]
            },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.markAllRead(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/check.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return !this.inAnnFolder && !this.inUrgeFolder; },
          classList: ["tabRow"],
          children: [
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabChip", this.activeTab === "msgs" ? "tabChipOn" : "tabChipOff"]; },
              events: { click: function () { this.switchTab("msgs"); } },
              children: [
                {
                  type: "text",
                  attr: { value: function () { return this.msgTabLbl; } },
                  classList: function () { return ["tabTxt", this.activeTab === "msgs" ? "tabTxtOn" : "tabTxtOff"]; }
                }
              ]
            },
            {
              type: "div",
              attr: {},
              classList: function () { return ["tabChip", this.activeTab === "following" ? "tabChipOn" : "tabChipOff"]; },
              events: { click: function () { this.switchTab("following"); } },
              children: [
                {
                  type: "text",
                  attr: { value: "我的关注" },
                  classList: function () { return ["tabTxt", this.activeTab === "following" ? "tabTxtOn" : "tabTxtOff"]; }
                }
              ]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: function () { return [(this.inAnnFolder || this.inUrgeFolder) ? "scrollTall" : "scroll"]; },
          children: [
            {
              type: "list-item",
              attr: { type: "row" },
              repeat: { exp: function () { return this.displayRows; }, value: "row" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "empty"; },
                  classList: ["emptyCard"],
                  events: { click: function () { this.reloadAll(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.row.title; } }, classList: ["emptyTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "ann_folder"; },
                  classList: function () { return ["msgCard", this.row.unread > 0 ? "msgAnnFolderUnread" : "msgAnnFolder"]; },
                  events: { click: function () { this.openFolder(this.row); } },
                  children: [
                    { type: "image", attr: { src: "/common/img/ic/notice.png" }, classList: ["uAvatar"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["msgCol"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["nameRow"],
                          children: [
                            { type: "text", attr: { value: function () { return this.row.title; } }, classList: ["msgName"] },
                            { type: "image", attr: { src: "/common/img/ic/badge_1.png" }, classList: ["badgeIc12"] }
                          ]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.row.sub; } },
                          shown: function () { return !TS.shouldUseMarquee(this.row.fullSub || this.row.sub, 10, this.mqOn); },
                          classList: ["msgSub"]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return this.row.fullSub || this.row.sub; } },
                          shown: function () { return TS.shouldUseMarquee(this.row.fullSub || this.row.sub, 10, this.mqOn); },
                          classList: ["msgSubMq"]
                        }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "msg" || this.row.kind === "ann"; },
                  classList: function () { return ["msgCard", this.row.cardTone || (this.row.read ? "msgRead" : "msgUnread")]; },
                  events: { click: function () { this.openMsgTarget(this.row); } },
                  children: [
                    {
                      type: "stack",
                      attr: {},
                      classList: ["uAvStack"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["uAvPad"],
                          children: [
                            { type: "image", attr: { src: function () { return this.row.avatar; } }, classList: ["uAvatar"] }
                          ]
                        },
                        { type: "image", attr: { src: function () { return this.row.headframeUrl || ""; } }, shown: function () { return !!this.row.headframeUrl; }, classList: ["uAvHf"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["msgCol"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["nameRow"],
                          children: [
                            { type: "text", attr: { value: function () { return this.row.actorShort; } }, classList: function () { return ["msgName", this.fsTitleCls]; } },
                            {
                              type: "image",
                              attr: { src: function () { return this.row.badgeIcon; } },
                              shown: function () { return !!this.row.badgeIcon; },
                              classList: ["badgeIc12"]
                            },
                            { type: "text", attr: { value: function () { return this.row.tagStr; } }, classList: ["msgTag"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return (this.row && this.row.hasEm) || !TS.shouldUseMarquee((this.row && (this.row.fullSub || this.row.sub)) || "", 10, this.mqOn); },
                          children: [
                            emoji.makeRichBox(
                              function () { return !!(this.row && this.row.hasEm); },
                              function () { return (this.row && this.row.sub) || ""; },
                              function () { return (this.row && this.row.emRows) || []; },
                              "msgSub",
                              "em14",
                              function () { return ["msgSub", this.fsBodyCls]; }
                            )
                          ]
                        },
                        {
                          type: "marquee",
                          attr: { scrollamount: function () { return this.mqScrollAmount; }, value: function () { return (this.row && (this.row.fullSub || this.row.sub)) || ""; } },
                          shown: function () { return !(this.row && this.row.hasEm) && TS.shouldUseMarquee((this.row && (this.row.fullSub || this.row.sub)) || "", 10, this.mqOn); },
                          classList: function () { return ["msgSubMq", this.fsBodyCls]; }
                        }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.row.kind === "fg"; },
                  classList: ["msgCard", "msgRead"],
                  events: { click: function () { this.openAuthor(this.row); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.row.avatar; } }, classList: ["uAvatar"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["msgCol"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["nameRow"],
                          children: [
                            { type: "text", attr: { value: function () { return this.row.actorShort; } }, classList: ["msgName"] },
                            {
                              type: "image",
                              attr: { src: function () { return this.row.badgeIcon; } },
                              shown: function () { return !!this.row.badgeIcon; },
                              classList: ["badgeIc12"]
                            }
                          ]
                        },
                        { type: "text", attr: { value: function () { return this.row.sub; } }, classList: ["msgSub"] }
                      ]
                    },
                    { type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic16r"] }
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
      ".ic16r": { width: "14px", height: "14px" },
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
      ".tabRow": {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        width: "240px",
        height: "34px",
        marginBottom: "4px"
      },
      ".tabChip": {
        justifyContent: "center",
        alignItems: "center",
        width: "106px",
        height: "30px",
        borderRadius: "15px",
        marginLeft: "4px",
        marginRight: "4px",
        "opacity:active": "0.7"
      },
      ".tabChipOn": { backgroundColor: TS.COLORS.primary },
      ".tabChipOff": { backgroundColor: TS.COLORS.surfaceHigh },
      ".tabTxt": { fontSize: "14px", fontWeight: "bold", textAlign: "center" },
      ".tabTxtOn": { color: TS.COLORS.onPrimary },
      ".tabTxtOff": { color: TS.COLORS.onSurfaceBody },
      ".scroll": {
        flexDirection: "column",
        width: "240px",
        height: "160px"
      },
      ".scrollTall": {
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
      ".msgCard": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "228px",
        height: "70px",
        borderRadius: "16px",
        paddingLeft: "8px",
        paddingRight: "8px",
        "opacity:active": "0.7"
      },
      ".msgRead": { backgroundColor: TS.COLORS.card },
      ".msgUnread": { backgroundColor: TS.COLORS.primaryContainer },
      ".msgAnnFolder": { backgroundColor: "#1B202C" },
      ".msgAnnFolderUnread": { backgroundColor: "#2C2314" },
      ".msgSafetyWarn": { backgroundColor: "#332200" },
      ".msgSafetyMute": { backgroundColor: "#3D1214" },
      ".uAvStack": { width: "40px", height: "40px", alignItems: "center", justifyContent: "center" },
      ".uAvatar": {
        width: "31px",
        height: "31px",
        borderRadius: "15px",
        objectFit: "cover",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".uAvPad": { width: "40px", height: "40px", justifyContent: "center", alignItems: "center" },
      ".uAvHf": { width: "40px", height: "40px", objectFit: "contain" },
      ".emBox": { flexDirection: "column", alignItems: "flex-start", width: "146px" },
      ".emLines": { flexDirection: "column", alignItems: "flex-start", width: "146px" },
      ".emLine": { flexDirection: "row", alignItems: "center", width: "146px", height: "17px" },
      ".emTxt": { height: "16px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, lines: 1 },
      ".em14": { width: "14px", height: "14px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
      ".msgCol": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        width: "154px",
        height: "52px",
        paddingLeft: "8px"
      },
      ".nameRow": {
        flexDirection: "row",
        alignItems: "center",
        width: "146px",
        height: "22px"
      },
      ".msgName": {
        fontSize: "15px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textOverflow: "ellipsis",
        lines: 1
      },
      ".badgeIc12": {
        width: "14px",
        height: "14px",
        marginLeft: "3px"
      },
      ".msgTag": {
        fontSize: "13px",
        color: TS.COLORS.teal,
        marginLeft: "4px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".msgSub": {
        width: "146px",
        height: "22px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceBody,
        marginTop: "3px",
        textOverflow: "ellipsis",
        lines: 1
      },
      ".msgSubMq": {
        width: "146px",
        height: "22px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceBody,
        marginTop: "3px"
      },
      ".fsTStd": { fontSize: "15px" },
      ".fsTLg": { fontSize: "17px" },
      ".fsTXl": { fontSize: "19px" },
      ".fsBStd": { fontSize: "14px" },
      ".fsBLg": { fontSize: "16px" },
      ".fsBXl": { fontSize: "17px" },
      ".emptyCard": {
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        height: "76px",
        borderRadius: "16px",
        backgroundColor: TS.COLORS.card,
        "opacity:active": "0.7"
      },
      ".emptyTxt": {
        width: "204px",
        height: "24px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "center"
      },
      "@MEDIA": [
        {
          condition: "screen and (width: 320)",
          ".page": { height: "270px" },
          ".scroll": { height: "190px" },
          ".scrollTall": { height: "228px" }
        },
        {
          condition: "screen and (width: 320) and (height: 360)",
          ".page": { height: "270px" },
          ".scroll": { height: "190px" },
          ".scrollTall": { height: "228px" }
        },
        {
          condition: "screen and (width: 360) and (height: 320)",
          ".page": { height: "214px" },
          ".scroll": { height: "134px" },
          ".scrollTall": { height: "172px" }
        },
        {
          condition: "screen and (width: 320) and (height: 380)",
          ".page": { height: "285px" },
          ".scroll": { height: "205px" },
          ".scrollTall": { height: "243px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".scroll": { height: "240px" },
          ".scrollTall": { height: "278px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".scroll": { height: "280px" },
          ".scrollTall": { height: "318px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          activeTab: "msgs",
          inAnnFolder: false,
          inUrgeFolder: false,
          msgTabLbl: "消息动态",
          ownToken: "",
          unreadCount: 0,
          annMeta: null,
          urgeMeta: null,
          urgeList: [],
          urgeLoading: false,
          announcements: [],
          annLoading: false,
          msgs: [],
          followingUsers: [],
          displayRows: [{ kind: "empty", title: "正在加载消息..." }],
          loading: true,
          fgLoading: false,
          fsTitleCls: "fsTStd",
          fsBodyCls: "fsBStd",
          subMode: "marquee",
          mqOn: true,
          mqScrollAmount: "25"
        };
      },
      onInit: function () {
        var self = this;
        bridge.enableSwipeBack();
        self.syncFont();
        TS.syncMqPrefs(self, cache);
        cache.getPref("tovi_watch_token", "", function (tok) {
          if (tok) {
            self.ownToken = tok;
            self.reloadAll();
          } else {
            bridge.ensureWatchBinding(false, function (bok, bres) {
              self.ownToken = (bok && bres && bres.token) ? String(bres.token) : "";
              self.reloadAll();
            });
          }
        });
      },
      onShow: function () {
        this.syncFont();
        TS.syncMqPrefs(this, cache);
      },
      syncFont: function () {
        var self = this;
        cache.getPref("tovi_font_scale", "0", function (fs) {
          var s = String(fs || "0");
          self.fsTitleCls = s === "2" ? "fsTXl" : (s === "1" ? "fsTLg" : "fsTStd");
          self.fsBodyCls = s === "2" ? "fsBXl" : (s === "1" ? "fsBLg" : "fsBStd");
        });
      },
      handleBack: function () {
        if (this.inAnnFolder) {
          this.inAnnFolder = false;
          this.rebuildDisplayRows();
          return;
        }
        if (this.inUrgeFolder) {
          this.inUrgeFolder = false;
          this.rebuildDisplayRows();
          return;
        }
        bridge.navBack();
      },
      openFolder: function (row) {
        if (row && row.folderType === "urge") {
          this.openUrgeFolder();
        } else {
          this.openAnnFolder();
        }
      },
      openUrgeFolder: function () {
        var self = this;
        self.inUrgeFolder = true;
        self.urgeLoading = true;
        self.rebuildDisplayRows();
        api.getUrgeNotifications(function (ok, res) {
          self.urgeLoading = false;
          if (ok && res && res.items) {
            self.urgeList = res.items;
          }
          api.markUrgeRead(function () {
            if (self.urgeMeta) self.urgeMeta.unreadCount = 0;
          });
          self.rebuildDisplayRows();
        });
      },
      openAnnFolder: function () {
        var self = this;
        self.inAnnFolder = true;
        self.annLoading = true;
        self.rebuildDisplayRows();
        api.getAnnouncements(40, function (ok, res) {
          self.annLoading = false;
          if (ok && res && res.announcements) {
            self.announcements = res.announcements;
          }
          self.rebuildDisplayRows();
        });
      },
      rebuildDisplayRows: function () {
        var out = [];
        var i;
        if (this.inUrgeFolder) {
          if (this.urgeList && this.urgeList.length > 0) {
            for (i = 0; i < this.urgeList.length; i++) {
              var ug = this.urgeList[i];
              if (!ug) continue;
              out.push({
                kind: "msg",
                id: ug.id || "",
                msgType: "urge",
                read: !!ug.read,
                cardTone: ug.read ? "msgRead" : "msgUnread",
                avatar: safeAvatar(ug.actorWatchAvatar || ug.actorAvatar, ug.actorToken || ""),
                actorShort: trimText(ug.actorName || "表友", 6),
                badgeIcon: "",
                tagStr: "·催更",
                fullSub: String(ug.snippet || ("催更 " + (ug.itemName || ""))).replace(/\s+/g, " "),
                sub: trimText(ug.snippet || ("催更 " + (ug.itemName || "")), 18),
                title: ug.itemName || "催更通知",
                snippet: ug.snippet || "",
                hasBody: false,
                itemId: ug.itemId || "",
                actorToken: ug.actorToken || "",
                actorName: ug.actorName || "表友",
                createdAtText: ug.createdAtText || ""
              });
            }
          } else {
            out.push({ kind: "empty", title: this.urgeLoading ? "正在读取催更通知..." : "暂无催更通知" });
          }
          this.displayRows = out;
          return;
        }
        if (this.inAnnFolder) {
          if (this.announcements && this.announcements.length > 0) {
            for (i = 0; i < this.announcements.length; i++) {
              var an = this.announcements[i];
              if (!an) continue;
              out.push({
                kind: "ann",
                id: an.id || "",
                msgType: "release_note",
                read: !!an.read,
                cardTone: an.read ? "msgRead" : "msgUnread",
                avatar: safeAvatar(an.actorWatchAvatar || an.actorAvatar, an.actorToken || "OFFICIAL"),
                actorShort: trimText(an.actorName || "Tovi工作室", 6),
                badgeIcon: TS.badgeIconSrc(an.actorBadge),
                tagStr: an.version ? ("·" + trimText(an.version, 6)) : "·公告",
                fullSub: String(an.title || an.snippet || "更新公告").replace(/\s+/g, " "),
                sub: trimText(an.title || an.snippet || "更新公告", 16),
                title: an.title || "更新公告",
                snippet: an.snippet || "",
                hasBody: true,
                itemId: "",
                actorToken: an.actorToken || "OFFICIAL",
                actorName: an.actorName || "Tovi工作室",
                createdAtText: an.createdAtText || ""
              });
            }
          } else {
            out.push({ kind: "empty", title: this.annLoading ? "正在读取更新公告..." : "暂无更新公告" });
          }
          this.displayRows = out;
          return;
        }
        if (this.activeTab === "msgs") {
          var meta = this.annMeta;
          if (meta && Number(meta.total || 0) > 0) {
            var uCnt = Number(meta.unreadCount || 0);
            out.push({
              kind: "ann_folder",
              folderType: "ann",
              unread: uCnt,
              title: uCnt > 0 ? ("更新公告(" + uCnt + ")") : "更新公告",
              fullSub: String((meta.latestTitle || "Tovi工作室全部公告") + " · 共" + Number(meta.total || 0) + "篇").replace(/\s+/g, " "),
              sub: trimText((meta.latestTitle || "Tovi工作室全部公告") + " · 共" + Number(meta.total || 0) + "篇", 17)
            });
          }
          var uMeta = this.urgeMeta;
          if (uMeta && Number(uMeta.totalCount || 0) > 0) {
            var uuCnt = Number(uMeta.unreadCount || 0);
            out.push({
              kind: "ann_folder",
              folderType: "urge",
              unread: uuCnt,
              title: uuCnt > 0 ? ("催更通知(" + uuCnt + ")") : "催更通知",
              fullSub: String((uMeta.latestSnippet || "表友催更记录") + " · 共" + Number(uMeta.totalCount || 0) + "条").replace(/\s+/g, " "),
              sub: trimText((uMeta.latestSnippet || "表友催更记录") + " · 共" + Number(uMeta.totalCount || 0) + "条", 17)
            });
          }
          if (this.msgs && this.msgs.length > 0) {
            for (i = 0; i < this.msgs.length; i++) {
              var mg = this.msgs[i];
              if (!mg) continue;
              var cTone = "";
              if (mg.type === "safety_warn") cTone = "msgSafetyWarn";
              else if (mg.type === "safety_mute") cTone = "msgSafetyMute";
              var mSubRaw = String(mg.itemName && mg.hasBody ? (mg.itemName + " " + (mg.snippet || "")) : (mg.snippet || "")).replace(/\s+/g, " ");
              var mSub = trimText(mSubRaw, 18);
              var mHasEm = emoji.hasEmoji(mSub);
              out.push({
                kind: "msg",
                id: mg.id || "",
                msgType: mg.type || "info",
                read: !!mg.read,
                cardTone: cTone,
                avatar: safeAvatar(mg.actorWatchAvatar || mg.actorAvatar, mg.actorToken),
                headframeUrl: String(mg.actorHeadframe || ""),
                actorShort: trimText(mg.actorName || "表友", 6),
                badgeIcon: TS.badgeIconSrc(mg.actorBadge),
                tagStr: "·" + typeLabel(mg.type),
                fullSub: mSubRaw,
                sub: mSub,
                hasEm: mHasEm,
                emRows: mHasEm ? emoji.packVisualRows(mSub, 18, 2) : [],
                title: mg.itemName || (mg.actorName ? (mg.actorName + " · " + typeLabel(mg.type)) : "消息详情"),
                snippet: mg.snippet || "",
                hasBody: !!mg.hasBody,
                itemId: mg.itemId || "",
                actorToken: mg.actorToken || "",
                actorName: mg.actorName || "表友",
                createdAtText: mg.createdAtText || ""
              });
            }
          }
          if (out.length === 0) {
            out.push({ kind: "empty", title: this.loading ? "正在获取消息..." : "暂无消息 · 点此刷新" });
          }
        } else {
          if (this.followingUsers && this.followingUsers.length > 0) {
            for (i = 0; i < this.followingUsers.length; i++) {
              var fg = this.followingUsers[i];
              if (!fg) continue;
              out.push({
                kind: "fg",
                token: fg.token,
                nickname: fg.nickname || "创作者",
                avatar: safeAvatar(fg.watchAvatarUrl || fg.avatarUrl, fg.token),
                actorShort: trimText(fg.nickname || "创作者", 8),
                badgeIcon: TS.badgeIconSrc(fg.badge),
                sub: "粉丝 " + Number(fg.followersCount || 0) + (fg.bio ? (" · " + trimText(fg.bio, 9)) : "")
              });
            }
          } else {
            out.push({ kind: "empty", title: this.fgLoading ? "读取关注列表..." : "还没有关注的创作者" });
          }
        }
        this.displayRows = out;
      },
      reloadAll: function () {
        var self = this;
        if (self.inAnnFolder) {
          self.openAnnFolder();
          return;
        }
        if (self.inUrgeFolder) {
          self.openUrgeFolder();
          return;
        }
        self.loading = true;
        self.rebuildDisplayRows();
        api.getNotifications(40, function (ok, res) {
          self.loading = false;
          if (ok && res) {
            self.msgs = res.notifications || [];
            self.annMeta = res.announcementsMeta || null;
            self.urgeMeta = res.urgeMeta || null;
            self.unreadCount = Number(res.unreadCount || 0);
            self.msgTabLbl = self.unreadCount > 0 ? ("消息(" + self.unreadCount + ")") : "消息动态";
          }
          self.rebuildDisplayRows();
        });
        if (self.activeTab === "following") {
          self.loadFollowing();
        }
      },
      switchTab: function (tabId) {
        this.activeTab = tabId;
        this.rebuildDisplayRows();
        if (tabId === "following") {
          this.loadFollowing();
        }
      },
      loadFollowing: function () {
        var self = this;
        if (!self.ownToken) {
          self.fgLoading = true;
          self.rebuildDisplayRows();
          bridge.ensureWatchBinding(false, function (bok, bres) {
            self.ownToken = (bok && bres && bres.token) ? String(bres.token) : "";
            if (!self.ownToken) {
              self.fgLoading = false;
              self.followingUsers = [];
              self.rebuildDisplayRows();
              return;
            }
            api.getAuthorList(self.ownToken, "following", function (ok, res) {
              self.fgLoading = false;
              if (ok && res && res.users) self.followingUsers = res.users;
              self.rebuildDisplayRows();
            });
          });
          return;
        }
        self.fgLoading = true;
        self.rebuildDisplayRows();
        api.getAuthorList(self.ownToken, "following", function (ok, res) {
          self.fgLoading = false;
          if (ok && res && res.users) {
            self.followingUsers = res.users;
          }
          self.rebuildDisplayRows();
        });
      },
      markAllRead: function () {
        var self = this;
        if (self.inAnnFolder) {
          api.markAnnouncementsRead(function (ok) {
            if (ok) {
              for (var k = 0; k < self.announcements.length; k++) self.announcements[k].read = true;
              if (self.annMeta) self.annMeta.unreadCount = 0;
              self.rebuildDisplayRows();
              bridge.toast("公告已全部标为已读");
            }
          });
          return;
        }
        if (self.inUrgeFolder) {
          if (api.markUrgeRead) {
            api.markUrgeRead(function () {});
          }
          if (self.urgeMeta) self.urgeMeta.unreadCount = 0;
          self.rebuildDisplayRows();
          bridge.toast("催更提醒已全部标为已读");
          return;
        }
        api.markNotificationsRead(function (ok) {
          if (ok) {
            self.unreadCount = 0;
            for (var i = 0; i < self.msgs.length; i++) {
              self.msgs[i].read = true;
            }
            if (self.annMeta) self.annMeta.unreadCount = 0;
            if (self.urgeMeta) self.urgeMeta.unreadCount = 0;
            self.msgTabLbl = "消息动态";
            self.rebuildDisplayRows();
            bridge.toast("已全部标为已读");
          }
        });
      },
      openMsgTarget: function (mg) {
        if (!mg) return;
        var tp = String(mg.msgType || "");
        var isRpkId = String(mg.itemId || "").indexOf("rpk_") === 0;
        if (tp === "creator_feedback" || tp === "creator_feedback_reply") {
          mg.read = true;
          bridge.navPush("cfeedback", { mode: "inbox" });
          return;
        }
        if ((tp === "rpk_approved" || tp === "rpk_updated" || tp === "rpk_update_live" || tp === "quarantine_released") && isRpkId) {
          mg.read = true;
          bridge.navPush("rpkdetail", { id: mg.itemId });
          return;
        }
        if ((tp === "theme_update_live" || tp === "risk_alert" || tp === "compat_fail" || tp === "work_milestone") && mg.itemId) {
          mg.read = true;
          bridge.navPush(isRpkId ? "rpkdetail" : "detail", { id: mg.itemId });
          return;
        }
        var isNoticeType = (
          mg.kind === "ann" || mg.hasBody ||
          tp === "release_note" || tp === "broadcast" || tp === "notice" ||
          tp === "safety_notice" || tp === "safety_warn" || tp === "safety_mute" ||
          tp === "rpk_rejected" || tp === "rpk_takedown" || tp === "takedown" ||
          tp === "system" || tp === "badge_approved" || tp === "badge_rejected"
        );
        if (isNoticeType) {
          mg.read = true;
          var navPayload = {
            id: mg.id || "",
            kind: mg.kind === "ann" ? "ann" : "msg",
            title: mg.title || "消息详情",
            actorName: mg.actorName || "Tovi工作室",
            actorToken: mg.actorToken || "OFFICIAL",
            actorAvatar: mg.avatar || "",
            badgeIcon: mg.badgeIcon || "",
            createdAtText: mg.createdAtText || "",
            snippet: mg.snippet || ""
          };
          try {
            if (this.$app && this.$app.$def && this.$app.$def.data) {
              this.$app.$def.data._pendingNotice = navPayload;
            }
          } catch (e0) {}
          try {
            if (cache.writeJsonFile) {
              cache.writeJsonFile("internal://cache/tovi_pending_notice.json", navPayload);
            }
          } catch (ePn) {}
          bridge.navPush("notice", navPayload);
          return;
        }
        if (mg.itemId) {
          bridge.navPush(isRpkId ? "rpkdetail" : "detail", { id: mg.itemId });
        } else if (mg.actorToken) {
          bridge.navPush("author", { token: mg.actorToken, name: mg.actorName || "创作者" });
        }
      },
      openAuthor: function (fg) {
        if (!fg || !fg.token) return;
        bridge.navPush("author", { token: fg.token, name: fg.nickname || "创作者" });
      }
    }
  };
};
