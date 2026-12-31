// Tovi Play Watch Dedicated Nickname Edit Page (Tap Input Box -> Native IME -> Confirm)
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
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { bridge.navBack(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic18"] }]
            },
            { type: "text", attr: { value: "修改昵称" }, classList: ["hTitle"] },
            { type: "div", attr: {}, classList: ["hSpacer"] }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "box" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "当前昵称: " + (this.origNick || "未设置"); } }, classList: ["curLbl"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["inputBox"],
                      events: { click: function () { this.openIme(); } },
                      children: [
                        {
                          type: "text",
                          attr: { value: function () { return this.draftNick ? this.draftNick : "点击此处输入新昵称"; } },
                          classList: function () { return [this.draftNick ? "inputVal" : "inputPh"]; }
                        }
                      ]
                    },
                    { type: "text", attr: { value: function () { return "支持 1~20 字，不得与他人重名 (" + this.draftNick.length + "/20)"; } }, classList: ["hintTxt"] },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["confirmBtn", this.submitting ? "confirmBusy" : "confirmGo"]; },
                      events: { click: function () { this.submitNickname(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.submitting ? "正在提交..." : "确认修改"; } }, classList: ["confirmTxt"] }
                      ]
                    },
                    {
                      type: "text",
                      attr: { value: function () { return this.errText; } },
                      shown: function () { return !!this.errText; },
                      classList: ["errTxt"]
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
      ".page": { flexDirection: "column", alignItems: "center", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "42px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "34px", height: "34px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".hSpacer": { width: "34px", height: "34px" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "148px", fontSize: "17px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".scroll": { width: "240px", height: "198px" },
      ".sec": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "8px" },
      ".card": { width: "224px", borderRadius: "16px", backgroundColor: TS.COLORS.card, paddingTop: "12px", paddingBottom: "14px", paddingLeft: "12px", paddingRight: "12px", flexDirection: "column" },
      ".curLbl": { fontSize: "13px", color: TS.COLORS.onSurfaceVariant, marginBottom: "8px", lines: 1, textOverflow: "ellipsis" },
      ".inputBox": { width: "200px", height: "44px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, borderWidth: "1.5px", borderColor: TS.COLORS.primary, paddingLeft: "10px", paddingRight: "10px", justifyContent: "center", "opacity:active": "0.75" },
      ".inputVal": { fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".inputPh": { fontSize: "14px", color: TS.COLORS.onSurfaceVariant, lines: 1 },
      ".hintTxt": { fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "6px" },
      ".confirmBtn": { width: "200px", height: "42px", borderRadius: "21px", justifyContent: "center", alignItems: "center", marginTop: "12px", "opacity:active": "0.75" },
      ".confirmGo": { backgroundColor: TS.COLORS.primary },
      ".confirmBusy": { backgroundColor: TS.COLORS.surfaceDim },
      ".confirmTxt": { fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onPrimary },
      ".errTxt": { fontSize: "12px", color: "#FF8A80", marginTop: "8px", textAlign: "center" },
      "@MEDIA": [
        { condition: "screen and (width: 320)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 320) and (height: 360)", ".page": { height: "270px" }, ".scroll": { height: "228px" } },
        { condition: "screen and (width: 360) and (height: 320)", ".page": { height: "214px" }, ".scroll": { height: "172px" } },
        { condition: "screen and (width: 240) and (height: 320)", ".page": { height: "320px" }, ".scroll": { height: "278px" } },
        { condition: "screen and (width: 240) and (height: 360)", ".page": { height: "360px" }, ".scroll": { height: "318px" } }
      ]
    },
    vm: {
      data: function () {
        return {
          cur: "",
          origNick: "",
          draftNick: "",
          submitting: false,
          errText: ""
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var p = bridge.readRouteParams(this, params, "nickedit", ["cur"]);
        var c = String(p.cur || "").replace(/^\s+|\s+$/g, "");
        this.origNick = c;
        this.draftNick = c;
      },
      openIme: function () {
        var self = this;
        if (self.submitting) return;
        self.errText = "";
        bridge.openInputMethod({
          inputText: self.draftNick || "",
          confirmText: "完成",
          maxLength: 20
        }, function (ok, txt, err) {
          if (!ok) {
            if (err === "no_ime_api") {
              self.errText = "当前机型系统不支持调起输入法";
              bridge.toast("当前系统不支持输入法");
            }
            return;
          }
          var clean = String(txt || "").replace(/[\r\n\t]+/g, " ").replace(/^\s+|\s+$/g, "").slice(0, 20);
          if (clean) {
            self.draftNick = clean;
          }
        });
      },
      submitNickname: function () {
        var self = this;
        if (self.submitting) return;
        var clean = String(self.draftNick || "").replace(/[\r\n\t]+/g, " ").replace(/^\s+|\s+$/g, "").slice(0, 20);
        if (!clean) {
          self.errText = "请先点击上方输入框填写昵称";
          bridge.toast("请先输入昵称");
          return;
        }
        if (clean === self.origNick) {
          bridge.toast("昵称未发生变化");
          bridge.navBack();
          return;
        }
        self.submitting = true;
        self.errText = "";
        api.updateProfileNickname(clean, function (ok, res, err) {
          self.submitting = false;
          if (!ok || !res || !res.ok) {
            var msg = api.humanError(res, err, "修改昵称失败");
            self.errText = msg;
            bridge.toast(msg);
            return;
          }
          var def = self.$app && self.$app.$def && self.$app.$def.data;
          if (def) def._nickUpdated = clean;
          bridge.toast("昵称已修改为: " + clean);
          bridge.navBack();
        });
      }
    }
  };
};
