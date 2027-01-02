// Tovi Play Global Foreground Watch Login Authorization Confirmation Modal (v4.5.0)
// Opens automatically only while Tovi Play is open on the watch and a Web user submits this watch's token code.
module.exports = function (toviRequire) {
  var api = toviRequire("api");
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
            { type: "image", attr: { src: "/common/img/ic/shield.png" }, classList: ["ic18"] },
            { type: "text", attr: { value: "网页登录授权确认" }, classList: ["hTitle"] }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "info" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "有网页设备正在请求登录你的账号，请核实是否本人操作：" }, classList: ["warnTxt"] },
                    { type: "text", attr: { value: function () { return "账号：" + this.nickname + " (" + this.bindCode + ")"; } }, classList: ["kvLine"] },
                    { type: "text", attr: { value: function () { return "设备：" + this.deviceLabel; } }, classList: ["kvLine"] },
                    { type: "text", attr: { value: function () { return "网络：" + this.maskedIp; } }, classList: ["kvLine"] },
                    { type: "text", attr: { value: function () { return "时间：" + this.createdAtText + " · 剩余约 " + this.remainingSec + "秒"; } }, classList: ["kvSub"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "acts" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["btnOk"],
                  events: { click: function () { this.respond(true, false); } },
                  children: [{ type: "text", attr: { value: function () { return this.busy ? "提交中..." : "确认授权登录"; } }, classList: ["btnOkTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["btnNo"],
                  events: { click: function () { this.respond(false, false); } },
                  children: [{ type: "text", attr: { value: "拒绝本次登录" }, classList: ["btnNoTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["btnLock"],
                  events: { click: function () { this.respond(false, true); } },
                  children: [{ type: "text", attr: { value: "非本人，拒绝并锁定 5 分钟" }, classList: ["btnLockTxt"] }]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { width: "240px", height: "240px", backgroundColor: "#000000", flexDirection: "column" },
      ".header": { width: "240px", height: "36px", flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "#15121A" },
      ".ic18": { width: "18px", height: "18px", marginRight: "6px" },
      ".hTitle": { fontSize: "14px", fontWeight: "bold", color: "#F59E0B" },
      ".scroll": { width: "240px", height: "204px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", flexDirection: "column" },
      ".card": { width: "224px", backgroundColor: "#14151D", borderRadius: "14px", padding: "10px", borderWidth: "1px", borderColor: "#2C2E3D", flexDirection: "column" },
      ".warnTxt": { fontSize: "12px", color: "#FDE68A", marginBottom: "6px", fontWeight: "bold" },
      ".kvLine": { fontSize: "12px", color: "#FFFFFF", marginBottom: "3px" },
      ".kvSub": { fontSize: "11px", color: "#9CA3AF", marginTop: "2px" },
      ".btnOk": { width: "224px", height: "36px", borderRadius: "18px", backgroundColor: "#10B981", alignItems: "center", justifyContent: "center", marginBottom: "6px" },
      ".btnOkTxt": { fontSize: "13px", fontWeight: "bold", color: "#000000" },
      ".btnNo": { width: "224px", height: "32px", borderRadius: "16px", backgroundColor: "#262834", alignItems: "center", justifyContent: "center", marginBottom: "6px" },
      ".btnNoTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      ".btnLock": { width: "224px", height: "30px", borderRadius: "15px", backgroundColor: "#3A1820", alignItems: "center", justifyContent: "center", marginBottom: "8px" },
      ".btnLockTxt": { fontSize: "11px", fontWeight: "bold", color: "#FCA5A5" },
      "@MEDIA": [
        {
          condition: "screen and (width: 240) and (height: 285)",
          ".page": { height: "285px" },
          ".scroll": { height: "249px" }
        },
        {
          condition: "screen and (width: 240) and (height: 320)",
          ".page": { height: "320px" },
          ".scroll": { height: "284px" }
        },
        {
          condition: "screen and (width: 240) and (height: 360)",
          ".page": { height: "360px" },
          ".scroll": { height: "324px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          reqId: "",
          nickname: "Tovi 用户",
          bindCode: "",
          deviceLabel: "网页浏览器",
          maskedIp: "",
          createdAtText: "",
          remainingSec: 90,
          busy: false
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        try {
          var gInit = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
          if (gInit) gInit.__toviWlOpen = true;
        } catch (eInit) {}
        var rp = bridge.readRouteParams(this, params, "watchauth", ["reqId", "nickname", "bindCode", "deviceLabel", "maskedIp", "createdAtText", "remainingSec"]);
        try {
          var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
          var gp = g && g.__toviWatchAuth;
          if (gp) {
            if (!rp.reqId) rp = gp;
            g.__toviWatchAuth = null;
          }
        } catch (e0) {}
        this.reqId = String(rp.reqId || "");
        this.nickname = String(rp.nickname || "Tovi 用户");
        this.bindCode = String(rp.bindCode || "");
        this.deviceLabel = String(rp.deviceLabel || "网页浏览器");
        this.maskedIp = String(rp.maskedIp || "未知网络");
        this.createdAtText = String(rp.createdAtText || "");
        this.remainingSec = Number(rp.remainingSec || 90);
        this._expAt = Date.now() + this.remainingSec * 1000;
        this._startCountdown();
      },
      onShow: function () {
        this._startCountdown();
      },
      onHide: function () {
        if (this._cdTimer) {
          clearInterval(this._cdTimer);
          this._cdTimer = null;
        }
      },
      _startCountdown: function () {
        var self = this;
        if (self._cdTimer) clearInterval(self._cdTimer);
        if (!self._expAt) return;
        self._cdTimer = setInterval(function () {
          var left = Math.max(0, Math.ceil((self._expAt - Date.now()) / 1000));
          self.remainingSec = left;
          if (left <= 0) {
            clearInterval(self._cdTimer);
            self._cdTimer = null;
            try {
              var gExp = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
              if (gExp) gExp.__toviWlOpen = false;
            } catch (eExp) {}
            bridge.toast("登录授权已超时过期");
            bridge.navBack();
          }
        }, 3000);
      },
      onDestroy: function () {
        if (this._cdTimer) {
          clearInterval(this._cdTimer);
          this._cdTimer = null;
        }
        try {
          var gDes = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
          if (gDes) gDes.__toviWlOpen = false;
        } catch (eDes) {}
      },
      respond: function (approve, lock5m) {
        var self = this;
        if (self.busy || !self.reqId) return;
        self.busy = true;
        api.respondWatchLogin(self.reqId, approve, lock5m, function (ok, res) {
          self.busy = false;
          try {
            var gRes = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
            if (gRes) gRes.__toviWlOpen = false;
          } catch (eRes) {}
          bridge.toast((res && (res.message || res.error)) || (approve ? "已授权登录" : "已拒绝登录"));
          bridge.navBack();
        });
      }
    }
  };
};
