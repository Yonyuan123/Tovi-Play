// Tovi Play Watch Account Suspension Non-Dismissible Hard-Lock Screen (v5.4.5, ES5)
// Persisted in RAM + system.storage + shadow file; offline-enforced; unlocks ONLY on server HMAC-SHA256 signed nonce command.
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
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
            { type: "text", attr: { value: "账号访问已暂停" }, classList: ["hTitle"] }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["listBox"],
          children: [
            {
              type: "list-item",
              attr: { type: "suscard" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "单号：" + this.sanctionId; } }, classList: ["metaLine"] },
                    { type: "text", attr: { value: function () { return "政策：" + this.policyLabel; } }, classList: ["metaLine"] },
                    { type: "text", attr: { value: function () { return "期限：" + this.expiresAtText; } }, classList: ["expLine"] },
                    { type: "text", attr: { value: function () { return "原因：" + this.reason; } }, classList: ["reasonTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "suswarn" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["warnCard"],
                  children: [
                    { type: "text", attr: { value: "安全锁已写入本机（离线持续生效 · 不可关闭），同步绑定设备识别码与手表令牌，禁止更换账号或设备绕过。" }, classList: ["warnTxt"] },
                    { type: "text", attr: { value: "仅在收到官方签名解封指令后方可恢复。如需导出数据或提交正式申诉，请前往官网 play.tovistudio.top。" }, classList: ["tipTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "susact" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["btnRetry", (this.checking || this.cooldownSec > 0) ? "btnRetryDim" : "btnRetryHot"]; },
                  events: { click: function () { this.recheckStatus(); } },
                  children: [
                    {
                      type: "text",
                      attr: {
                        value: function () {
                          if (this.checking) return "正在核验官方解封签名...";
                          if (this.cooldownSec > 0) return "冷却中 (" + this.cooldownSec + "s)";
                          return "检查官方解封指令";
                        }
                      },
                      classList: ["btnRetryTxt"]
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
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: "#000000" },
      ".header": { flexDirection: "row", justifyContent: "center", alignItems: "center", width: "240px", height: "42px", backgroundColor: "#1A0D0E" },
      ".ic18": { width: "18px", height: "18px", marginRight: "6px" },
      ".hTitle": { fontSize: "15px", fontWeight: "bold", color: "#FFB4AB" },
      ".listBox": { width: "240px", height: "198px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "8px", flexDirection: "column" },
      ".card": { width: "224px", padding: "10px", borderRadius: "14px", backgroundColor: "#181416", borderWidth: "1px", borderColor: "#4A2227", flexDirection: "column" },
      ".metaLine": { width: "202px", fontSize: "11px", color: "#D1C4C6", marginBottom: "3px" },
      ".expLine": { width: "202px", fontSize: "12px", fontWeight: "bold", color: "#FF8A80", marginBottom: "5px" },
      ".reasonTxt": { width: "202px", fontSize: "12px", color: "#FFFFFF", lineHeight: "17px" },
      ".warnCard": { width: "224px", padding: "10px", borderRadius: "14px", backgroundColor: TS.COLORS.surfaceHigh, flexDirection: "column" },
      ".warnTxt": { width: "204px", fontSize: "11px", color: "#FFD54F", lineHeight: "16px", marginBottom: "5px" },
      ".tipTxt": { width: "204px", fontSize: "11px", color: "#B0B4C0", lineHeight: "16px" },
      ".btnRetry": { width: "224px", height: "38px", borderRadius: "19px", justifyContent: "center", alignItems: "center", marginBottom: "10px" },
      ".btnRetryHot": { backgroundColor: TS.COLORS.primary },
      ".btnRetryDim": { backgroundColor: TS.COLORS.surfaceDim },
      ".btnRetryTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      "@MEDIA": [
        {
          condition: "screen and (min-height: 270px)",
          ".page": { height: "280px" },
          ".listBox": { height: "238px" }
        },
        {
          condition: "screen and (min-height: 310px)",
          ".page": { height: "320px" },
          ".listBox": { height: "278px" }
        },
        {
          condition: "screen and (min-height: 350px)",
          ".page": { height: "360px" },
          ".listBox": { height: "318px" }
        },
        {
          condition: "screen and (min-height: 380px)",
          ".page": { height: "390px" },
          ".listBox": { height: "348px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          sanctionId: "-",
          policyLabel: "违反社区安全规范",
          reason: "您的账号已被暂停访问",
          expiresAtText: "永久生效",
          checking: false,
          cooldownSec: 0
        };
      },
      onInit: function () {
        bridge.setSwipeBack(false);
        this.hydrateAndRender();
      },
      onShow: function () {
        bridge.setSwipeBack(false);
        this.hydrateAndRender();
      },
      onHide: function () {
        if (this._cdTimer) {
          try { clearInterval(this._cdTimer); } catch (e) {}
          this._cdTimer = null;
        }
      },
      onDestroy: function () {
        if (this._cdTimer) {
          try { clearInterval(this._cdTimer); } catch (e) {}
          this._cdTimer = null;
        }
      },
      onBackPress: function () {
        // Non-dismissible hard-block while suspended
        return true;
      },
      hydrateAndRender: function () {
        var self = this;
        api.hydrateSuspensionLock(function (locked, s) {
          if (locked && s) {
            self.applySus(s);
          } else {
            var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
            if (g && g.__toviSuspension) self.applySus(g.__toviSuspension);
          }
        });
      },
      applySus: function (s) {
        if (!s) return;
        this.sanctionId = String(s.sanctionId || "-");
        this.policyLabel = String(s.policyLabel || "违反社区安全规范");
        this.reason = String(s.reason || "您的账号已被暂停访问");
        this.expiresAtText = s.isPermanent ? "永久暂停" : String(s.expiresAtText || "待解除");
      },
      startCooldown: function (sec) {
        var self = this;
        self.cooldownSec = Math.max(1, Number(sec || 10));
        if (self._cdTimer) {
          try { clearInterval(self._cdTimer); } catch (e0) {}
        }
        self._cdTimer = setInterval(function () {
          self.cooldownSec = Math.max(0, self.cooldownSec - 3);
          if (self.cooldownSec <= 0) {
            try { clearInterval(self._cdTimer); } catch (e1) {}
            self._cdTimer = null;
          }
        }, 3000);
      },
      recheckStatus: function () {
        var self = this;
        if (self.checking || self.cooldownSec > 0) return;
        self.checking = true;
        api.requestVerifiedUnlock(function (unlocked, msg, sus) {
          self.checking = false;
          if (unlocked) {
            bridge.toast(msg || "账号状态已恢复");
            bridge.setSwipeBack(true);
            bridge.navReplace("home", {});
          } else {
            if (sus) self.applySus(sus);
            bridge.toast(msg || "账号仍处于暂停状态");
            self.startCooldown(10);
          }
        });
      }
    }
  };
};
