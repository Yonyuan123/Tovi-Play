// Tovi Play Watch Independent Creator Feedback Page (v5.4.0, MD3 Responsive ES5)
// Supports preset/custom types + up to 5 Vision-AI-screened screenshots from Watch Album
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");

  var CATS = [
    { id: "bug", label: "功能 Bug / 闪退" },
    { id: "layout", label: "界面错位 / 异常" },
    { id: "compat", label: "机型适配 / 屏幕" },
    { id: "suggestion", label: "建议 / 体验优化" },
    { id: "i18n", label: "文字错漏 / 翻译" },
    { id: "custom", label: "自定义类型" }
  ];

  function makeCatPillNode(cDef) {
    var cid = cDef.id;
    var lbl = cDef.label;
    return {
      type: "div",
      attr: {},
      classList: function () { return ["catPill", this.catId === cid ? "catOn" : "catOff"]; },
      events: { click: function () { this.pickCat(cid); } },
      children: [
        { type: "text", attr: { value: lbl }, classList: function () { return ["catTxt", this.catId === cid ? "catTxtOn" : "catTxtOff"]; } }
      ]
    };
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
            { type: "text", attr: { value: "创作者反馈" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.toggleInbox(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/notice.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["listBox"],
          children: [
            // Form mode
            {
              type: "list-item",
              attr: { type: "cfhdr" },
              repeat: { exp: function () { return this.formRows; }, value: "_f1" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "作品：" + this.itemName; } }, classList: ["titleTxt"] },
                    { type: "text", attr: { value: "反馈直达原作者，不扣分不下架，请理性描述问题" }, classList: ["subTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "cfcats" },
              repeat: { exp: function () { return this.formRows; }, value: "_fc" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["catBox"],
                  children: [
                    makeCatPillNode(CATS[0]),
                    makeCatPillNode(CATS[1]),
                    makeCatPillNode(CATS[2]),
                    makeCatPillNode(CATS[3]),
                    makeCatPillNode(CATS[4]),
                    makeCatPillNode(CATS[5])
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "cfform" },
              repeat: { exp: function () { return this.formRows; }, value: "_f2" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.catId === "custom"; },
                      classList: ["inpBtn"],
                      events: { click: function () { this.editCustomCat(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.customCategory ? ("自定义：" + this.customCategory) : "点此输入自定义分类(2~24字)"; } }, classList: ["inpTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["inpBtn"],
                      events: { click: function () { this.editContent(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.content ? this.content : "点此输入反馈内容 (至少4字)*"; } }, classList: ["inpTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["shotRow"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["shotAddBtn"],
                          events: { click: function () { this.pickScreenshot(); } },
                          children: [
                            { type: "text", attr: { value: function () { return this.uploading ? "审核上传中..." : ("+ 附截图 (" + this.shots.length + "/5)"); } }, classList: ["shotAddTxt"] }
                          ]
                        },
                        {
                          type: "div",
                          attr: {},
                          shown: function () { return this.shots.length > 0; },
                          classList: ["shotClrBtn"],
                          events: { click: function () { this.clearShots(); } },
                          children: [{ type: "text", attr: { value: "清空" }, classList: ["shotClrTxt"] }]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["subBtn", this.submitting ? "subBusy" : "subGo"]; },
                      events: { click: function () { this.submitFeedback(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.submitting ? "发送中..." : "发送给作品作者"; } }, classList: ["subBtnTxt"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Inbox mode (view received & sent feedback)
            {
              type: "list-item",
              attr: { type: "inbhdr" },
              repeat: { exp: function () { return this.inboxHdrRows; }, value: "_ih" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: "创作者反馈箱（收到 / 提交）" }, classList: ["titleTxt"] },
                    { type: "text", attr: { value: function () { return this.inboxEmpty ? "暂无反馈记录" : ("共 " + this.inboxItems.length + " 条记录（右上角切回提交）"); } }, classList: ["subTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "inbrow" },
              repeat: { exp: function () { return this.inboxItems; }, value: "fb" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return "[" + this.fb.tag + "] " + this.fb.itemName; } }, classList: ["titleTxt"] },
                    { type: "text", attr: { value: function () { return this.fb.statusLabel + " · " + this.fb.time; } }, classList: ["statusTxt"] },
                    { type: "text", attr: { value: function () { return this.fb.content; } }, classList: ["bodyTxt"] },
                    { type: "text", attr: { value: function () { return this.fb.replyLine; } }, shown: function () { return !!this.fb.replyLine; }, classList: ["replyTxt"] }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { flexDirection: "column", width: "240px", height: "240px", backgroundColor: TS.COLORS.surface },
      ".header": { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "240px", height: "42px", paddingLeft: "8px", paddingRight: "8px" },
      ".hBtn": { justifyContent: "center", alignItems: "center", width: "34px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.surfaceHigh },
      ".ic18": { width: "18px", height: "18px" },
      ".hTitle": { width: "148px", height: "24px", fontSize: "15px", fontWeight: "bold", textAlign: "center", color: TS.COLORS.onSurface },
      ".listBox": { width: "240px", height: "198px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingBottom: "8px", flexDirection: "column" },
      ".card": { width: "224px", padding: "10px", borderRadius: "16px", backgroundColor: TS.COLORS.card, borderWidth: "1px", borderColor: TS.COLORS.outline, flexDirection: "column" },
      ".titleTxt": { width: "202px", fontSize: "13px", fontWeight: "bold", color: TS.COLORS.onSurface },
      ".subTxt": { width: "202px", fontSize: "11px", color: TS.COLORS.onSurfaceVariant, marginTop: "3px" },
      ".catBox": { width: "224px", flexDirection: "column" },
      ".catPill": { width: "224px", height: "34px", borderRadius: "17px", marginBottom: "6px", borderWidth: "1px", justifyContent: "center", alignItems: "center" },
      ".catOn": { backgroundColor: TS.COLORS.primary, borderColor: TS.COLORS.primary },
      ".catOff": { backgroundColor: TS.COLORS.surfaceHigh, borderColor: TS.COLORS.outline },
      ".catTxt": { fontSize: "12px", fontWeight: "bold" },
      ".catTxtOn": { color: "#FFFFFF" },
      ".catTxtOff": { color: TS.COLORS.onSurfaceBody },
      ".inpBtn": { width: "202px", padding: "9px", borderRadius: "12px", backgroundColor: TS.COLORS.surfaceHigh, marginBottom: "8px" },
      ".inpTxt": { width: "184px", fontSize: "12px", color: TS.COLORS.onSurfaceBody },
      ".shotRow": { width: "202px", flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" },
      ".shotAddBtn": { width: "144px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.tealContainer, justifyContent: "center", alignItems: "center" },
      ".shotAddTxt": { fontSize: "12px", fontWeight: "bold", color: TS.COLORS.teal },
      ".shotClrBtn": { width: "52px", height: "34px", borderRadius: "17px", backgroundColor: TS.COLORS.errorContainer, justifyContent: "center", alignItems: "center" },
      ".shotClrTxt": { fontSize: "11px", fontWeight: "bold", color: TS.COLORS.errorText },
      ".subBtn": { width: "202px", height: "38px", borderRadius: "19px", justifyContent: "center", alignItems: "center" },
      ".subGo": { backgroundColor: TS.COLORS.primary },
      ".subBusy": { backgroundColor: TS.COLORS.surfaceDim },
      ".subBtnTxt": { fontSize: "13px", fontWeight: "bold", color: "#FFFFFF" },
      ".statusTxt": { width: "202px", fontSize: "11px", color: TS.COLORS.teal, marginTop: "3px" },
      ".bodyTxt": { width: "202px", fontSize: "12px", color: TS.COLORS.onSurfaceBody, marginTop: "4px" },
      ".replyTxt": { width: "202px", fontSize: "11px", color: "#FFD54F", marginTop: "4px" },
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
          itemId: "",
          itemType: "theme",
          itemName: "",
          catId: "bug",
          customCategory: "",
          content: "",
          shots: [],
          uploading: false,
          submitting: false,
          inInbox: false,
          formRows: [1],
          catRows: CATS,
          inboxHdrRows: [],
          inboxItems: [],
          inboxEmpty: false
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "cfeedback", ["itemId", "itemType", "itemName", "mode"]);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._cfbPayload) {
          var st = def._cfbPayload;
          def._cfbPayload = null;
          if (st.itemId) rp.itemId = st.itemId;
          if (st.itemType) rp.itemType = st.itemType;
          if (st.itemName) rp.itemName = st.itemName;
        }
        this.itemId = String(rp.itemId || "");
        this.itemType = String(rp.itemType || "theme");
        this.itemName = String(rp.itemName || this.itemId || "作品");
        if (rp.mode === "inbox" || !this.itemId) {
          this.openInbox();
        }
      },
      onShow: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def.albumPickResult && def._albumPickTarget === "cfeedback") {
          var picked = def.albumPickResult;
          def.albumPickResult = null;
          def._albumPickTarget = "";
          if (picked.uris && picked.uris.length) this.uploadPickedShot(String(picked.uris[0]));
        }
      },
      pickCat: function (cid) {
        this.catId = String(cid || "bug");
      },
      editCustomCat: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.customCategory, confirmText: "确定", maxLength: 24 }, function (ok, val) {
          if (ok && val !== undefined) self.customCategory = String(val || "").slice(0, 24);
        });
      },
      editContent: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.content, confirmText: "确定", maxLength: 400 }, function (ok, val) {
          if (ok && val !== undefined) self.content = String(val || "").slice(0, 400);
        });
      },
      pickScreenshot: function () {
        if (this.uploading) return;
        if (this.shots.length >= 5) { bridge.toast("最多附带 5 张截图"); return; }
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def.albumPickResult = null;
          def._albumPickTarget = "cfeedback";
        }
        bridge.navPush("album", { mode: "single", maxCount: "1", title: "选反馈截图" });
      },
      uploadPickedShot: function (uri) {
        var self = this;
        self.uploading = true;
        bridge.toast("上传并 AI 安全审核中...");
        api.uploadFileNative("/api/v1/creator-feedback/screenshot", uri, "shot.jpg", {}, function (ok, res, err) {
          self.uploading = false;
          if (ok && res && res.ok && res.url) {
            var next = self.shots.slice(0);
            next.push(String(res.url));
            self.shots = next;
            bridge.toast("截图已添加 (" + self.shots.length + "/5)");
          } else {
            bridge.toast(api.humanError(res, err, "截图上传或安全审核未通过"));
          }
        });
      },
      clearShots: function () {
        this.shots = [];
      },
      submitFeedback: function () {
        var self = this;
        if (self.submitting || self.uploading) return;
        var txt = String(self.content || "").replace(/^\s+|\s+$/g, "");
        if (self.catId === "custom" && String(self.customCategory || "").length < 2) {
          bridge.toast("请填写自定义类型(至少2字)");
          return;
        }
        if (txt.length < 4) {
          bridge.toast("反馈内容至少 4 个字");
          return;
        }
        self.submitting = true;
        api.submitCreatorFeedback({
          itemId: self.itemId,
          itemType: self.itemType,
          category: self.catId,
          customCategory: self.customCategory,
          content: txt,
          screenshots: self.shots,
          source: "watch"
        }, function (ok, res, err) {
          self.submitting = false;
          if (!ok || !res || !res.ok) {
            bridge.toast(api.humanError(res, err, "提交反馈失败"));
            return;
          }
          bridge.toast(res.message || "反馈已送达作者");
          bridge.navBack();
        });
      },
      toggleInbox: function () {
        if (this.inInbox && this.itemId) {
          this.inInbox = false;
          this.inboxHdrRows = [];
          this.inboxItems = [];
          this.formRows = [1];
          this.catRows = CATS;
        } else {
          this.openInbox();
        }
      },
      openInbox: function () {
        var self = this;
        self.inInbox = true;
        self.formRows = [];
        self.catRows = [];
        self.inboxHdrRows = [1];
        self.inboxItems = [];
        api.getMyCreatorFeedback(function (ok, res) {
          var out = [];
          if (ok && res && res.ok) {
            var rec = res.received || [];
            var snt = res.sent || [];
            var i, x;
            for (i = 0; i < rec.length && i < 15; i++) {
              x = rec[i];
              out.push({ tag: "收到·" + (x.categoryLabel || x.category), itemName: x.itemName || x.itemId, statusLabel: x.statusLabel || x.status, time: x.createdAtText || "", content: x.content || "", replyLine: x.authorReply ? ("回复：" + x.authorReply) : "" });
            }
            for (i = 0; i < snt.length && i < 15; i++) {
              x = snt[i];
              out.push({ tag: "发出·" + (x.categoryLabel || x.category), itemName: x.itemName || x.itemId, statusLabel: x.statusLabel || x.status, time: x.createdAtText || "", content: x.content || "", replyLine: x.authorReply ? ("作者回复：" + x.authorReply) : "" });
            }
          }
          self.inboxItems = out;
          self.inboxEmpty = out.length === 0;
        });
      }
    }
  };
};
