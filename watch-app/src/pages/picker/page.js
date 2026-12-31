// Tovi Play Universal Full-Screen Strategy Picker Page (Emerald Highlight + Crisp Green Check PNG + Instant Toast)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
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
            { type: "text", attr: { value: function () { return this.pageTitle; } }, classList: ["hTitle"] },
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
              attr: { type: "sub" },
              repeat: { exp: function () { return this.subRows; }, value: "sr" },
              classList: ["rowWrap"],
              children: [
                { type: "text", attr: { value: function () { return this.sr.text; } }, classList: ["subHint"] }
              ]
            },
            {
              type: "list-item",
              attr: { type: "opt" },
              repeat: { exp: function () { return this.optRows; }, value: "o" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["optCard", this.o.selected ? "optCardOn" : "optCardOff"]; },
                  events: { click: function () { this.selectOption(this.o); } },
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["optLeft"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["optTitleRow"],
                          children: [
                            { type: "text", attr: { value: function () { return this.o.label; } }, classList: function () { return ["optLabel", this.fsTitleCls, this.o.selected ? "optLabelOn" : "optLabelOff"]; } },
                            {
                              type: "text",
                              attr: { value: function () { return this.o.tag || ""; } },
                              shown: function () { return !!this.o.tag; },
                              classList: function () { return ["optTag", this.o.tagTone === "warn" ? "optTagWarn" : "optTagRec"]; }
                            }
                          ]
                        },
                        {
                          type: "text",
                          attr: { value: function () { return this.o.desc || ""; } },
                          shown: function () { return !!this.o.desc; },
                          classList: function () { return ["optDesc", this.fsDescCls]; }
                        }
                      ]
                    },
                    {
                      type: "image",
                      attr: { src: function () { return this.o.selected ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } },
                      classList: ["chkIc"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "rem" },
              repeat: { exp: function () { return this.remRows; }, value: "rm" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["remCard"],
                  events: { click: function () { this.toggleRemember(); } },
                  children: [
                    { type: "text", attr: { value: "记住为默认安装方式" }, classList: ["remTxt"] },
                    {
                      type: "image",
                      attr: { src: function () { return this.rememberChoice ? "/common/img/ic/check_green.png" : "/common/img/ic/radio_off.png"; } },
                      classList: ["chkIcSm"]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "act" },
              repeat: { exp: function () { return this.actRows; }, value: "ac" },
              classList: ["rowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["confirmBtn"],
                  events: { click: function () { this.handleConfirm(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.confirmText; } }, classList: ["confirmTxt"] }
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
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "40px", paddingLeft: "6px", paddingRight: "6px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "32px", height: "32px", borderRadius: "10px", backgroundColor: TS.COLORS.surfaceHigh, "opacity:active": "0.7" },
      ".hSpacer": { width: "32px", height: "32px" },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "152px", fontSize: "16px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface, lines: 1, textOverflow: "ellipsis" },
      ".scroll": { width: "240px", height: "198px" },
      ".rowWrap": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "7px" },
      ".subHint": { width: "220px", fontSize: "12px", color: TS.COLORS.onSurfaceVariant, textAlign: "center", lines: 2 },
      ".optCard": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "224px",
        borderRadius: "15px",
        paddingTop: "10px",
        paddingBottom: "10px",
        paddingLeft: "12px",
        paddingRight: "10px",
        "opacity:active": "0.75"
      },
      ".optCardOn": {
        backgroundColor: "#122B20",
        borderWidth: "1.5px",
        borderColor: "#22C55E"
      },
      ".optCardOff": {
        backgroundColor: TS.COLORS.card,
        borderWidth: "1px",
        borderColor: TS.COLORS.outline
      },
      ".optLeft": { flexDirection: "column", width: "172px" },
      ".optTitleRow": { flexDirection: "row", alignItems: "center", width: "172px" },
      ".optLabel": { fontWeight: "bold", lines: 1, textOverflow: "ellipsis" },
      ".fsTStd": { fontSize: "15px" },
      ".fsTLg": { fontSize: "17px" },
      ".fsTXl": { fontSize: "19px" },
      ".optLabelOn": { color: "#4ADE80" },
      ".optLabelOff": { color: TS.COLORS.onSurface },
      ".optTag": { fontSize: "10px", fontWeight: "bold", borderRadius: "6px", paddingLeft: "5px", paddingRight: "5px", paddingTop: "1px", paddingBottom: "1px", marginLeft: "5px" },
      ".optTagRec": { backgroundColor: TS.COLORS.tealContainer, color: TS.COLORS.teal },
      ".optTagWarn": { backgroundColor: TS.COLORS.errorContainer, color: TS.COLORS.errorText },
      ".optDesc": { width: "170px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px", lines: 2 },
      ".fsDStd": { fontSize: "12px" },
      ".fsDLg": { fontSize: "13px" },
      ".fsDXl": { fontSize: "15px" },
      ".chkIc": { width: "22px", height: "22px" },
      ".chkIcSm": { width: "20px", height: "20px" },
      ".remCard": {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "224px",
        height: "42px",
        borderRadius: "14px",
        backgroundColor: TS.COLORS.surfaceHigh,
        paddingLeft: "12px",
        paddingRight: "10px",
        "opacity:active": "0.75"
      },
      ".remTxt": { fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurfaceBody },
      ".confirmBtn": {
        justifyContent: "center",
        alignItems: "center",
        width: "224px",
        height: "44px",
        borderRadius: "22px",
        backgroundColor: TS.COLORS.primary,
        marginTop: "2px",
        marginBottom: "10px",
        "opacity:active": "0.75"
      },
      ".confirmTxt": { fontSize: "16px", fontWeight: "bold", color: TS.COLORS.onPrimary },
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
          pageTitle: "选择策略",
          ctxKey: "",
          prefKey: "",
          current: "",
          rawOptions: [],
          optRows: [],
          subRows: [],
          remRows: [],
          actRows: [],
          confirmText: "",
          rememberChoice: false,
          autoBack: false,
          fsTitleCls: "fsTStd",
          fsDescCls: "fsDStd"
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        this._loadFontScale();
        this._loadContext();
      },
      onShow: function () {
        this._loadFontScale();
      },
      _loadFontScale: function () {
        var self = this;
        cache.getPref("tovi_font_scale", "0", function (fs) {
          self._applyFontScale(String(fs || "0"));
        });
      },
      _applyFontScale: function (fs) {
        if (fs === "2") {
          this.fsTitleCls = "fsTXl";
          this.fsDescCls = "fsDXl";
        } else if (fs === "1") {
          this.fsTitleCls = "fsTLg";
          this.fsDescCls = "fsDLg";
        } else {
          this.fsTitleCls = "fsTStd";
          this.fsDescCls = "fsDStd";
        }
      },
      _loadContext: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        var ctx = (def && def._pickerCtx) || null;
        if (!ctx) {
          this.pageTitle = "选择项";
          this.rawOptions = [];
          this._rebuildRows();
          return;
        }
        this.ctxKey = String(ctx.key || "");
        this.pageTitle = String(ctx.title || "选择策略");
        this.prefKey = String(ctx.prefKey || "");
        this.current = String(ctx.current != null ? ctx.current : "");
        this.rawOptions = Array.isArray(ctx.options) ? ctx.options : [];
        this.subRows = ctx.sub ? [{ text: String(ctx.sub) }] : [];
        this.rememberChoice = !!ctx.rememberDefault;
        this.remRows = ctx.showRemember ? [{ id: 1 }] : [];
        this.confirmText = String(ctx.confirmText || "");
        this.autoBack = !!ctx.autoBack;
        this.actRows = this.confirmText ? [{ id: 1 }] : [];
        this._rebuildRows();
      },
      _rebuildRows: function () {
        var out = [];
        var list = this.rawOptions || [];
        var cur = String(this.current);
        for (var i = 0; i < list.length; i++) {
          var o = list[i];
          if (!o) continue;
          var oid = String(o.id != null ? o.id : "");
          out.push({
            id: oid,
            label: String(o.label || oid),
            desc: String(o.desc || ""),
            tag: String(o.tag || ""),
            tagTone: String(o.tagTone || "rec"),
            selected: oid === cur
          });
        }
        this.optRows = out;
      },
      selectOption: function (opt) {
        if (!opt) return;
        var self = this;
        var val = String(opt.id);
        this.current = val;
        this._rebuildRows();
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def._pickerResult = {
            key: this.ctxKey,
            value: val,
            label: opt.label,
            ts: Date.now()
          };
        }
        if (this.prefKey) {
          cache.setPref(this.prefKey, val, function () {
            if (self.prefKey === "tovi_font_scale") {
              self._applyFontScale(val);
            }
          });
          if (this.prefKey === "tovi_font_scale") {
            this._applyFontScale(val);
          }
        }
        bridge.toast("已切换为: " + opt.label);
        if (this.autoBack) {
          bridge.navBack();
        }
      },
      toggleRemember: function () {
        this.rememberChoice = !this.rememberChoice;
        bridge.toast(this.rememberChoice ? "已开启记住默认安装方式" : "已关闭记住默认");
      },
      handleConfirm: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (this.rememberChoice && this.current) {
          cache.setPref("tovi_rpk_def_method", String(this.current));
        }
        if (def) {
          def._pickerConfirm = {
            key: this.ctxKey,
            value: this.current,
            remember: this.rememberChoice,
            ts: Date.now()
          };
        }
        bridge.navBack();
      }
    }
  };
};
