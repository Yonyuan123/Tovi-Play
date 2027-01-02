module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var cache = toviRequire("cache");
  var bridge = toviRequire("xtcBridge");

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
            { type: "text", attr: { value: "绑定网页端" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.loadBinding(); } },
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
              attr: { type: "qr" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["qrCard"],
                  events: { click: function () { this.refreshQrTicket(); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !!this.qrUrl; },
                      classList: ["qrWhite"],
                      children: [
                        { type: "image", attr: { src: function () { return this.qrUrl; } }, classList: ["qrImg"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return !this.qrUrl; },
                      classList: ["tokBox"],
                      children: [
                        { type: "text", attr: { value: "正在获取动态码" }, classList: ["tokLabel"] },
                        { type: "text", attr: { value: "请稍候..." }, classList: ["tokBig"] }
                      ]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.qrHint; } },
                      classList: ["hintSub"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "info" },
              classList: ["section"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["infoCard"],
                  children: [
                    { type: "text", attr: { value: function () { return "令牌: " + (this.displayToken || this.token || "..."); } }, classList: ["infoStrong"] },
                    { type: "text", attr: { value: function () { return this.bindStatusText; } }, classList: ["infoBindState"] },
                    { type: "text", attr: { value: function () { return this.profileLine || ("机型: " + (this.model || "XTC Watch")); } }, classList: ["infoSub"] },
                    { type: "text", attr: { value: "网页访问: https://play.tovistudio.top" }, classList: ["infoUrl"] },
                    {
                      type: "text",
                      attr: { value: "支持扫码绑定或网页输入令牌后在本页弹窗授权" },
                      classList: ["lockHint"]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.boundDevices > 0; },
                      classList: ["revokeBtn"],
                      events: { click: function () { this.handleRevoke(); } },
                      children: [
                        { type: "text", attr: { value: "下线全部网页设备" }, classList: ["revokeTxt"] }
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
      ".qrCard": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "228px",
        borderRadius: "18px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "10px",
        paddingRight: "10px"
      },
      ".qrWhite": {
        justifyContent: "center",
        alignItems: "center",
        width: "144px",
        height: "144px",
        borderRadius: "14px",
        backgroundColor: "#FFFFFF"
      },
      ".qrImg": {
        width: "132px",
        height: "132px"
      },
      ".tokBox": {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: "208px",
        height: "88px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.surfaceHigh
      },
      ".tokLabel": {
        fontSize: "14px",
        color: TS.COLORS.onSurfaceVariant,
        marginBottom: "4px"
      },
      ".tokBig": {
        fontSize: "22px",
        fontWeight: "bold",
        color: TS.COLORS.primary
      },
      ".hintSub": {
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        marginTop: "6px",
        textAlign: "center"
      },
      ".infoCard": {
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "center",
        width: "228px",
        borderRadius: "18px",
        backgroundColor: TS.COLORS.card,
        paddingTop: "10px",
        paddingBottom: "12px",
        paddingLeft: "12px",
        paddingRight: "12px"
      },
      ".infoStrong": {
        width: "204px",
        height: "26px",
        fontSize: "17px",
        fontWeight: "bold",
        color: TS.COLORS.onSurface,
        textAlign: "center"
      },
      ".infoBindState": {
        width: "204px",
        height: "24px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.primary,
        textAlign: "center",
        marginTop: "4px"
      },
      ".infoSub": {
        width: "204px",
        fontSize: "14px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "center",
        marginTop: "4px"
      },
      ".infoUrl": {
        width: "204px",
        fontSize: "14px",
        color: TS.COLORS.teal,
        textAlign: "center",
        marginTop: "4px",
        marginBottom: "8px"
      },
      ".lockHint": {
        width: "204px",
        fontSize: "13px",
        color: TS.COLORS.onSurfaceVariant,
        textAlign: "center",
        marginTop: "2px"
      },
      ".revokeBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "190px",
        height: "34px",
        borderRadius: "17px",
        backgroundColor: TS.COLORS.errorContainer,
        marginTop: "10px",
        "opacity:active": "0.7"
      },
      ".revokeTxt": {
        width: "176px",
        height: "22px",
        fontSize: "14px",
        fontWeight: "bold",
        color: TS.COLORS.errorText,
        textAlign: "center"
      },
      "@MEDIA": [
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
          displayToken: "",
          model: "",
          profileLine: "",
          bindStatusText: "正在检查网页绑定状态...",
          boundDevices: 0,
          qrUrl: "",
          qrHint: "动态码每60秒自动刷新 · 点此立即刷新",
          qrRemain: 60,
          busy: false
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        this.loadBinding();
      },
      onShow: function () {
        if (!this._qrTimer) this.startQrAutoRefresh();
        if (bridge.startWatchLoginPoller) bridge.startWatchLoginPoller("fast");
      },
      onHide: function () {
        if (this._qrTimer) {
          clearInterval(this._qrTimer);
          this._qrTimer = null;
        }
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      onDestroy: function () {
        if (this._qrTimer) {
          clearInterval(this._qrTimer);
          this._qrTimer = null;
        }
        if (bridge.stopWatchLoginPoller) bridge.stopWatchLoginPoller();
      },
      startQrAutoRefresh: function () {
        var self = this;
        if (self._qrTimer) clearInterval(self._qrTimer);
        self._qrTimer = setInterval(function () {
          if (self._qrFetching) return;
          self.qrRemain = Math.max(0, self.qrRemain - 15);
          if (self.qrRemain <= 0) {
            self.refreshQrTicket();
          } else {
            self.qrHint = "动态码约 " + self.qrRemain + " 秒后自动刷新";
          }
        }, 15000);
      },
      refreshQrTicket: function () {
        var self = this;
        if (self._qrFetching) return;
        self._qrFetching = true;
        self.qrHint = "正在刷新 1 分钟动态校验码...";
        api.getQrTicket(function (ok, res) {
          self._qrFetching = false;
          if (ok && res && res.ok && res.qrUrl) {
            var baseU = String(res.qrUrl);
            self.qrUrl = baseU + (baseU.indexOf("?") >= 0 ? "&_t=" : "?_t=") + Date.now();
            self.qrRemain = Number(res.ttl || 60);
            self.qrHint = "1分钟动态码有效 · 约 " + self.qrRemain + " 秒后刷新";
          } else {
            self.qrRemain = 30;
            self.qrHint = "刷新失败 · 轻点重试";
          }
        });
      },
      loadBinding: function () {
        var self = this;
        self.busy = true;
        bridge.getWatchAndDeviceInfo(function (info) {
          self.model = (info && info.model) || "XTC Watch";
          if (!self.profileLine) {
            self.profileLine = "机型: " + self.model;
          }
        });
        bridge.ensureWatchBinding(false, function (ok, res) {
          self.busy = false;
          var tok = "";
          if (typeof res === "string") {
            tok = res;
          } else if (res && typeof res === "object") {
            tok = String(res.token || (res.watch && res.watch.token) || "");
          }
          if (tok) {
            self.token = tok;
            self.displayToken = tok.length === 8 ? (tok.slice(0, 4) + "-" + tok.slice(4)) : tok;
            self.refreshQrTicket();
            if (bridge.checkWatchLoginPending) bridge.checkWatchLoginPending(true);
            api.getProfile(function (pok, pres) {
              if (pok && pres && pres.profile) {
                var p = pres.profile;
                self.profileLine = "作者: " + (p.nickname || tok) + (p.emailVerified ? " · 已验邮" : "");
              }
            });
            api.getBindingStatus(function (bok, bres) {
              if (bok && bres && bres.ok) {
                var cnt = Number(bres.deviceCount || 0);
                self.boundDevices = cnt;
                self.bindStatusText = cnt > 0 ? ("已绑定 · 当前 " + cnt + " 台网页设备") : "暂未被网页端绑定";
              } else {
                self.boundDevices = 0;
                self.bindStatusText = "暂无法获取网页绑定数";
              }
            });
          } else {
            self.bindStatusText = "暂未获取到绑定码";
            bridge.toast("暂未获取到绑定码");
          }
        });
      },
      handleRevoke: function () {
        var self = this;
        api.revokeAllSessions(function (ok) {
          if (ok) {
            self.boundDevices = 0;
            self.bindStatusText = "已下线全部网页设备 (0 台)";
            bridge.toast("已下线所有网页登录设备");
          } else {
            bridge.toast("操作失败，请检查网络");
          }
        });
      }
    }
  };
};
