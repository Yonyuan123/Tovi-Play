// Tovi Play Watch Private Message & 5-Member Collaboration Group Detail / Governance Page
// Strict ES5 · Zero "聊天" wording
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

  var spaceMod = null;
  var mediaMod = null;
  try {
    var _sm = $app_require$("@app-module/system.space");
    spaceMod = _sm && _sm.default ? _sm.default : _sm;
  } catch (e1) {}
  try {
    var _mm = $app_require$("@app-module/system.media");
    mediaMod = _mm && _mm.default ? _mm.default : _mm;
  } catch (e2) {}

  function trimText(s, maxLen) {
    var str = String(s || "").replace(/\s+/g, " ");
    return str.length > maxLen ? (str.slice(0, maxLen - 1) + "..") : str;
  }

  function safeAv(u) {
    var s = String(u || "");
    if (!s || s.indexOf(".svg") >= 0 || (s.indexOf("/") === 0 && s.indexOf("/common/") !== 0)) {
      return "/common/img/ic/person.png";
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
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: function () { return this.isGroup ? "协作组详情" : "私信详情"; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.loadMeta(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            // Hero Card
            {
              type: "list-item",
              attr: { type: "hero" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "image", attr: { src: function () { return this.heroAvatar; } }, classList: ["av"] },
                    { type: "text", attr: { value: function () { return this.roomTitle; } }, classList: ["title"] },
                    { type: "text", attr: { value: function () { return this.subLine; } }, classList: ["sub"] },
                    {
                      type: "text",
                      attr: { value: function () { return "公告：" + this.announcement; } },
                      shown: function () { return this.isGroup && !!this.announcement; },
                      classList: ["annBox"]
                    }
                  ]
                }
              ]
            },
            // Group Owner Governance Actions
            {
              type: "list-item",
              attr: { type: "gowner" },
              repeat: { exp: function () { return this.ownerRows; }, value: "_ow" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "协作组治理（组长专属）" }, classList: ["secLbl"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["btn"],
                      events: { click: function () { this.editGroupName(); } },
                      children: [{ type: "text", attr: { value: "修改协作组名称" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["btn"],
                      events: { click: function () { this.editGroupAnn(); } },
                      children: [{ type: "text", attr: { value: "发布 / 修改协作组公告" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["btn"],
                      events: { click: function () { this.pickGroupAvatar(); } },
                      children: [{ type: "text", attr: { value: "更换协作组头像（视觉审核）" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.memberCount < this.maxMembers; },
                      classList: ["btn", "btnPri"],
                      events: { click: function () { this.openInvitePicker(); } },
                      children: [{ type: "text", attr: { value: "+ 邀请互关好友入组" }, classList: ["btnPriTxt"] }]
                    }
                  ]
                }
              ]
            },
            // Group Members Roster
            {
              type: "list-item",
              attr: { type: "gm" },
              repeat: { exp: function () { return this.memberRows; }, value: "mb" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["memCard"],
                  events: { click: function () { this.onTapMember(this.mb); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.mb.avatar; } }, classList: ["memAv"] },
                    { type: "text", attr: { value: function () { return this.mb.name + (this.mb.isOwner ? " (组长)" : ""); } }, classList: ["memName"] },
                    {
                      type: "text",
                      attr: { value: function () { return (this.isOwner && !this.mb.isOwner) ? "移出" : "主页"; } },
                      classList: function () { return [(this.isOwner && !this.mb.isOwner) ? "kickTag" : "viewTag"]; }
                    }
                  ]
                }
              ]
            },
            // Common Actions (Clear / Leave / Dissolve / Block / Settings)
            {
              type: "list-item",
              attr: { type: "acts" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "留存上限 " + this.maxKeep + " 条 · 密文存储"; } }, classList: ["secLbl"] },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isGroup && !!this.peerToken; },
                      classList: ["btn"],
                      events: { click: function () { this.openPeerProfile(); } },
                      children: [{ type: "text", attr: { value: "查看对方创作者主页" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["btn"],
                      events: { click: function () { bridge.navPush("settings"); } },
                      children: [{ type: "text", attr: { value: "修改私信留存上限 / 黑名单" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["btn"],
                      events: { click: function () { this.clearHistory(false); } },
                      children: [{ type: "text", attr: { value: "删除 / 清空本人私信记录" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.isGroup && this.isOwner; },
                      classList: ["btn"],
                      events: { click: function () { this.clearHistory(true); } },
                      children: [{ type: "text", attr: { value: "清空本协作组全员记录" }, classList: ["btnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.isGroup && !!this.peerToken; },
                      classList: ["btn", "btnDanger"],
                      events: { click: function () { this.blockPeer(); } },
                      children: [{ type: "text", attr: { value: "拉入黑名单并取消关注" }, classList: ["btnDangerTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.isGroup && !this.isOwner; },
                      classList: ["btn", "btnDanger"],
                      events: { click: function () { this.leaveGroup(); } },
                      children: [{ type: "text", attr: { value: "退出该协作组" }, classList: ["btnDangerTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.isGroup && this.isOwner; },
                      classList: ["btn", "btnDanger"],
                      events: { click: function () { this.dissolveGroup(); } },
                      children: [{ type: "text", attr: { value: function () { return this.dissolveArmed ? "再次点击确认解散协作组" : "解散协作组（吊销RPK权限）"; } }, classList: ["btnDangerTxt"] }]
                    }
                  ]
                }
              ]
            }
          ]
        },
        // Invite Mutual Friends Overlay
        {
          type: "div",
          attr: {},
          shown: function () { return this.showInviteModal; },
          classList: ["mask"],
          children: [
            {
              type: "div",
              attr: {},
              classList: ["sheetBox"],
              children: [
                { type: "text", attr: { value: "选择互关好友发出邀请" }, classList: ["sheetTitle"] },
                {
                  type: "list",
                  attr: {},
                  classList: ["invList"],
                  children: [
                    {
                      type: "list-item",
                      attr: { type: "iv" },
                      repeat: { exp: function () { return this.inviteCandidates; }, value: "u" },
                      classList: ["invItem"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["btn"],
                          events: { click: function () { this.sendInvite(this.u); } },
                          children: [{ type: "text", attr: { value: function () { return "+ 邀请 " + this.u.nickname; } }, classList: ["btnTxt"] }]
                        }
                      ]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["btnCancel"],
                  events: { click: function () { this.showInviteModal = false; } },
                  children: [{ type: "text", attr: { value: "关闭" }, classList: ["btnTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "42px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "34px", height: "34px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "148px", fontSize: "16px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".scroll": { width: "240px", height: "198px" },
      ".sec": { width: "240px", alignItems: "center", marginBottom: "8px" },
      ".card": { width: "224px", borderRadius: "16px", backgroundColor: TS.COLORS.card, paddingTop: "10px", paddingBottom: "12px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".av": { width: "52px", height: "52px", borderRadius: "26px", backgroundColor: TS.COLORS.surfaceHigh, objectFit: "cover" },
      ".title": { fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface, marginTop: "6px", textAlign: "center" },
      ".sub": { fontSize: "12px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px", textAlign: "center" },
      ".annBox": { width: "204px", fontSize: "12px", color: "#93C5FD", backgroundColor: "#141D2E", borderRadius: "10px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", paddingBottom: "6px", marginTop: "6px" },
      ".secLbl": { width: "204px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, marginBottom: "4px" },
      ".btn": { width: "204px", height: "36px", borderRadius: "13px", backgroundColor: TS.COLORS.surfaceHigh, justifyContent: "center", alignItems: "center", marginTop: "6px", "opacity:active": "0.7" },
      ".btnTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".btnPri": { backgroundColor: TS.COLORS.primary },
      ".btnPriTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".btnDanger": { backgroundColor: "#3D1418", borderWidth: "1px", borderColor: "#EF4444" },
      ".btnDangerTxt": { fontSize: "13px", fontWeight: "bold", color: "#FCA5A5" },
      ".btnCancel": { width: "200px", height: "34px", borderRadius: "13px", backgroundColor: "#262830", justifyContent: "center", alignItems: "center", marginTop: "8px" },
      ".memCard": { width: "224px", height: "46px", borderRadius: "14px", backgroundColor: TS.COLORS.card, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: "10px", paddingRight: "10px" },
      ".memAv": { width: "30px", height: "30px", borderRadius: "15px", backgroundColor: TS.COLORS.surfaceHigh, objectFit: "cover" },
      ".memName": { width: "126px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".kickTag": { fontSize: "11px", fontWeight: "bold", color: "#FCA5A5", backgroundColor: "#3D1418", paddingLeft: "8px", paddingRight: "8px", paddingTop: "3px", paddingBottom: "3px", borderRadius: "9px" },
      ".viewTag": { fontSize: "11px", color: "#93C5FD" },
      ".mask": { position: "fixed", left: "0px", top: "0px", width: "240px", height: "240px", backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "center", alignItems: "center" },
      ".sheetBox": { width: "222px", borderRadius: "16px", backgroundColor: TS.COLORS.card, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column", alignItems: "center" },
      ".sheetTitle": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF", marginBottom: "6px" },
      ".invList": { width: "204px", height: "134px" },
      ".invItem": { width: "204px", alignItems: "center" },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" }, ".mask": { height: "270px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" }, ".mask": { height: "270px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" }, ".mask": { height: "214px" } },
        { condition: "screen and (width: 320) and (height: 380)", ".page": { height: "285px" }, ".scroll": { height: "243px" }, ".mask": { height: "285px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" }, ".mask": { height: "320px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" }, ".mask": { height: "360px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          tid: "",
          title: "",
          roomTitle: "详情",
          heroAvatar: "/common/img/ic/person.png",
          subLine: "读取信息中...",
          announcement: "",
          isGroup: false,
          isOwner: false,
          memberCount: 0,
          maxMembers: 5,
          maxKeep: 200,
          peerToken: "",
          peerName: "",
          ownerRows: [],
          memberRows: [],
          dissolveArmed: false,
          showInviteModal: false,
          inviteCandidates: []
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var p = bridge.readRouteParams(this, params, "pmdetail", ["tid", "title"]);
        this.tid = String(p.tid || "");
        this.roomTitle = String(p.title || "详情");
        this.loadMeta();
      },
      onShow: function () {
        var self = this;
        var def = self.$app && self.$app.$def && self.$app.$def.data;
        if (def && def.albumPickResult && def.albumPickResult.mode === "pm_grp_av" && def.albumPickResult.uris && def.albumPickResult.uris.length) {
          var uri = String(def.albumPickResult.uris[0] || "");
          def.albumPickResult = null;
          if (uri) self._uploadGroupAvatar(uri);
        }
      },
      loadMeta: function () {
        var self = this;
        if (!self.tid) return;
        api.getPmMessages(self.tid, 99999999, function (ok, res, err) {
          if (!ok || !res || !res.meta) {
            bridge.toast(api.humanError(res, err, "读取详情失败"));
            return;
          }
          var mt = res.meta;
          self.isGroup = mt.kind === "group";
          self.isOwner = !!mt.isOwner;
          self.roomTitle = String(mt.title || self.roomTitle);
          self.heroAvatar = safeAv(mt.avatarUrl);
          self.announcement = String(mt.announcement || "");
          self.memberCount = Number(mt.memberCount || 0);
          self.maxMembers = Number(mt.maxMembers || 5);
          self.maxKeep = Number((mt.prefs && mt.prefs.maxKeep) || 200);
          self.ownerRows = (self.isGroup && self.isOwner) ? [1] : [];
          if (self.isGroup) {
            self.subLine = "5人开发者协作组 · 当前 " + self.memberCount + "/" + self.maxMembers + " 人";
            var rows = [];
            var ms = mt.members || [];
            for (var i = 0; i < ms.length; i++) {
              rows.push({
                token: ms[i].token,
                name: trimText(ms[i].nickname || ms[i].token, 8),
                avatar: safeAv(ms[i].avatarUrl),
                isOwner: ms[i].role === "owner"
              });
            }
            self.memberRows = rows;
          } else {
            self.memberRows = [];
            self.peerToken = (mt.peer && mt.peer.token) ? String(mt.peer.token) : "";
            self.peerName = (mt.peer && mt.peer.nickname) ? String(mt.peer.nickname) : self.roomTitle;
            self.subLine = (mt.relation && mt.relation.isMutual) ? "互相关注 · 加密私信" : "未互关 · 1+1 防骚扰";
          }
        });
      },
      editGroupName: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.roomTitle || "", confirmText: "保存", maxLength: 24 }, function (ok, txt) {
          if (!ok) return;
          var clean = String(txt || "").replace(/[\r\n\t]+/g, " ").replace(/^\s+|\s+$/g, "");
          if (clean.length < 2) { bridge.toast("名称至少 2 字"); return; }
          api.updatePmGroup(self.tid, { title: clean }, function (uok, ures, uerr) {
            bridge.toast(uok ? "协作组名称已更新" : api.humanError(ures, uerr, "改名失败"));
            if (uok) {
              self.roomTitle = clean;
              if (self.$app && self.$app.$def && self.$app.$def.data) self.$app.$def.data._pmRoomNeedRefresh = true;
            }
          });
        });
      },
      editGroupAnn: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.announcement || "", confirmText: "发布", maxLength: 120 }, function (ok, txt) {
          if (!ok) return;
          var clean = String(txt || "").replace(/[\r\n\t]+/g, " ").replace(/^\s+|\s+$/g, "");
          api.updatePmGroup(self.tid, { announcement: clean }, function (uok, ures, uerr) {
            bridge.toast(uok ? "协作组公告已发布" : api.humanError(ures, uerr, "发布公告失败"));
            if (uok) {
              self.announcement = clean;
              if (self.$app && self.$app.$def && self.$app.$def.data) self.$app.$def.data._pmRoomNeedRefresh = true;
            }
          });
        });
      },
      pickGroupAvatar: function () {
        var self = this;
        if (spaceMod && spaceMod.openAlbumList) {
          bridge.navPush("album", { mode: "pm_grp_av", maxCount: "1" });
          return;
        }
        if (mediaMod && mediaMod.pickImage) {
          try {
            mediaMod.pickImage({
              cancelText: "取消",
              okText: "确定",
              success: function (res) {
                var uri = (res && (res.uri || res.path || (res.list && res.list[0] && res.list[0].uri))) || "";
                if (uri) self._uploadGroupAvatar(String(uri));
              },
              fail: function () {}
            });
            return;
          } catch (e) {}
        }
        bridge.toast("当前机型暂不支持选图，可在网页端更换协作组头像");
      },
      _uploadGroupAvatar: function (uri) {
        var self = this;
        bridge.toast("上传并执行视觉安全审查中...");
        api.uploadFileNative("/api/v1/pm/groups/" + encodeURIComponent(self.tid) + "/avatar", uri, "group_avatar.jpg", {}, function (ok, res, err) {
          bridge.toast(ok ? String((res && res.message) || "协作组头像已更新") : api.humanError(res, err, "头像审核未通过"));
          if (ok) {
            self.loadMeta();
            if (self.$app && self.$app.$def && self.$app.$def.data) self.$app.$def.data._pmRoomNeedRefresh = true;
          }
        });
      },
      openInvitePicker: function () {
        var self = this;
        api.getPmShareCandidates("mutual", "", function (ok, res) {
          var list = (ok && res && res.items) ? res.items : [];
          var exists = {};
          var i;
          for (i = 0; i < self.memberRows.length; i++) exists[self.memberRows[i].token] = true;
          var avail = [];
          for (i = 0; i < list.length; i++) {
            if (!exists[list[i].token]) avail.push({ token: list[i].token, nickname: trimText(list[i].nickname || list[i].token, 9) });
          }
          if (!avail.length) {
            bridge.toast("暂无可邀请的互关好友");
            return;
          }
          self.inviteCandidates = avail;
          self.showInviteModal = true;
        });
      },
      sendInvite: function (u) {
        var self = this;
        self.showInviteModal = false;
        api.invitePmGroup(self.tid, u.token, function (ok, res, err) {
          bridge.toast(ok ? String((res && res.message) || "已发出入组邀请") : api.humanError(res, err, "邀请失败"));
        });
      },
      onTapMember: function (mb) {
        var self = this;
        if (!mb || !mb.token) return;
        if (self.isOwner && !mb.isOwner) {
          api.kickPmGroup(self.tid, mb.token, function (ok, res, err) {
            bridge.toast(ok ? "已将该成员移出协作组" : api.humanError(res, err, "移出失败"));
            if (ok) self.loadMeta();
          });
          return;
        }
        bridge.navPush("author", { token: mb.token, name: mb.name });
      },
      openPeerProfile: function () {
        if (!this.peerToken) return;
        bridge.navPush("author", { token: this.peerToken, name: this.peerName || "创作者" });
      },
      clearHistory: function (groupWide) {
        var self = this;
        api.clearPmThread(self.tid, !!groupWide, function (ok, res, err) {
          bridge.toast(ok ? String((res && res.message) || "私信记录已清空") : api.humanError(res, err, "清空失败"));
          if (ok && self.$app && self.$app.$def && self.$app.$def.data) {
            self.$app.$def.data._pmRoomNeedRefresh = true;
          }
        });
      },
      blockPeer: function () {
        var self = this;
        if (!self.peerToken) return;
        api.blockAuthor(self.peerToken, function (ok, res, err) {
          bridge.toast(ok ? "已拉入黑名单并取消关注" : api.humanError(res, err, "操作失败"));
          if (ok) {
            if (self.$app && self.$app.$def && self.$app.$def.data) self.$app.$def.data._pmRoomDissolved = self.tid;
            bridge.navBack();
          }
        });
      },
      leaveGroup: function () {
        var self = this;
        api.leavePmGroup(self.tid, function (ok, res, err) {
          bridge.toast(ok ? "已退出协作组" : api.humanError(res, err, "退出失败"));
          if (ok) {
            if (self.$app && self.$app.$def && self.$app.$def.data) self.$app.$def.data._pmRoomDissolved = self.tid;
            bridge.navBack();
          }
        });
      },
      dissolveGroup: function () {
        var self = this;
        if (!self.dissolveArmed) {
          self.dissolveArmed = true;
          bridge.toast("再次点击确认解散协作组");
          return;
        }
        api.dissolvePmGroup(self.tid, function (ok, res, err) {
          bridge.toast(ok ? "协作组已解散，RPK 权限已吊销" : api.humanError(res, err, "解散失败"));
          if (ok) {
            if (self.$app && self.$app.$def && self.$app.$def.data) self.$app.$def.data._pmRoomDissolved = self.tid;
            bridge.navBack();
          }
        });
      }
    }
  };
};
