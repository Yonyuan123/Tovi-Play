// Tovi Play Watch Unified Comment / Reply / Bio Composer with 56 Google Noto HD Emoji PNGs
// Bidirectional XTC Native IME Sync:
//   - Preview box renders text + 56 scaled Google Noto HD PNGs inline (zero missing-glyph boxes!)
//   - Tapping input box opens native system.input prefilled with real Unicode Emojis
//   - Deleting/editing any Emoji inside native IME syncs 100% back into preview box on exit!
module.exports = function (toviRequire) {
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");
  var emoji = toviRequire("emoji");

  var EMOJI_TABS = [
    { id: 0, label: "常用", start: 0, count: 21 },
    { id: 1, label: "表情", start: 21, count: 21 },
    { id: 2, label: "情绪", start: 42, count: 21 },
    { id: 3, label: "手势", start: 63, count: 21 },
    { id: 4, label: "更多", start: 84, count: 21 }
  ];

  function buildEmojiRowsForTab(tabIdx) {
    var list = emoji.LIST || [];
    var t = EMOJI_TABS[tabIdx] || EMOJI_TABS[0];
    var slice = list.slice(t.start, t.start + t.count);
    var rows = [];
    for (var i = 0; i < slice.length; i += 7) {
      var r = { idx: rows.length };
      for (var k = 0; k < 7; k++) {
        var it = slice[i + k] || null;
        r["e" + k] = it ? { ok: true, ch: it.ch, src: it.src, label: it.label } : { ok: false, ch: "", src: "", label: "" };
      }
      rows.push(r);
    }
    return rows;
  }

  function popLastToken(str) {
    var s = String(str || "");
    if (!s) return "";
    var segs = emoji.parseSegments(s);
    if (!segs.length) return "";
    var last = segs[segs.length - 1];
    if (last.t === "em") {
      segs.pop();
    } else if (last.v.length > 1) {
      last.v = last.v.slice(0, last.v.length - 1);
    } else {
      segs.pop();
    }
    var out = "";
    for (var i = 0; i < segs.length; i++) {
      out += segs[i].t === "em" ? segs[i].ch : segs[i].v;
    }
    return out;
  }

  function slotNodes(slotKey) {
    return [
      {
        type: "text",
        attr: { value: function () { return this.pr[slotKey].v; } },
        shown: function () { return !!this.pr[slotKey].isTxt; },
        classList: ["pTxt"]
      },
      {
        type: "image",
        attr: { src: function () { return this.pr[slotKey].src; } },
        shown: function () { return !!this.pr[slotKey].isEm; },
        classList: ["pEm"]
      }
    ];
  }
  function buildPreviewRowKids() {
    var keys = ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"];
    var out = [];
    for (var i = 0; i < keys.length; i++) {
      var pair = slotNodes(keys[i]);
      out.push(pair[0]);
      out.push(pair[1]);
    }
    return out;
  }

  function emojiBtnNode(ek) {
    return {
      type: "div",
      attr: {},
      classList: ["eCell"],
      shown: function () { return !!this.er[ek].ok; },
      events: { click: function () { this.pickEmoji(this.er[ek].ch); } },
      children: [
        { type: "image", attr: { src: function () { return this.er[ek].src; } }, classList: ["eImg"] }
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
              children: [{ type: "image", attr: { src: "/common/img/ic/back.png" }, classList: ["ic16"] }]
            },
            { type: "text", attr: { value: function () { return this.pageTitle; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: function () { return ["sendBtn", this.submitting ? "sendBusy" : "sendGo"]; },
              events: { click: function () { this.submitAll(); } },
              children: [
                { type: "text", attr: { value: function () { return this.submitting ? "发送中" : this.sendLabel; } }, classList: ["sendTxt"] }
              ]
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
              attr: { type: "boxhdr" },
              classList: ["boxWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["inputHintRow"],
                  children: [
                    { type: "text", attr: { value: function () { return this.targetTip; } }, classList: ["hintTxt"] },
                    {
                      type: "div",
                      attr: {},
                      classList: ["delOneBtn"],
                      events: { click: function () { this.deleteOne(); } },
                      children: [{ type: "text", attr: { value: "退格" }, classList: ["delOneTxt"] }]
                    }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["tapHintBox"],
                  events: { click: function () { this.openNativeIme(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.draftText ? "点此调起原生输入法编辑 / 删除文字或表情" : "点此调起手表输入法输入文字，或点下方表情"; } }, classList: ["tapHintTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  shown: function () { return this.mode === "comment"; },
                  classList: ["imgRow"],
                  children: [
                    {
                      type: "div",
                      attr: {},
                      classList: ["imgAddBtn"],
                      events: { click: function () { this.pickCommentImage(); } },
                      children: [
                        { type: "text", attr: { value: function () { return this.imgUploading ? "审图上传中..." : ("+ 晒图 (" + this.cmtImages.length + "/3)"); } }, classList: ["imgAddTxt"] }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      shown: function () { return this.cmtImages.length > 0; },
                      classList: ["imgClrBtn"],
                      events: { click: function () { this.clearCommentImages(); } },
                      children: [{ type: "text", attr: { value: "清空" }, classList: ["imgClrTxt"] }]
                    }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "prow" },
              repeat: { exp: function () { return this.previewRows; }, value: "pr" },
              classList: ["pRowWrap"],
              events: { click: function () { this.openNativeIme(); } },
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["pRow"],
                  children: buildPreviewRowKids()
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "ehdr" },
              classList: ["eHdrWrap"],
              children: [
                { type: "text", attr: { value: function () { return "表情分页 (" + (this.eTab + 1) + "/5 · 共100枚) · " + this.draftText.length + "/" + this.maxLen; } }, classList: ["eHdrTxt"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["eTabRow"],
                  children: [
                    { type: "div", attr: {}, classList: function () { return ["eTabBtn", this.eTab === 0 ? "eTabOn" : "eTabOff"]; }, events: { click: function () { this.switchEmojiTab(0); } }, children: [{ type: "text", attr: { value: "常用" }, classList: function () { return ["eTabTxt", this.eTab === 0 ? "eTabTxtOn" : "eTabTxtOff"]; } }] },
                    { type: "div", attr: {}, classList: function () { return ["eTabBtn", this.eTab === 1 ? "eTabOn" : "eTabOff"]; }, events: { click: function () { this.switchEmojiTab(1); } }, children: [{ type: "text", attr: { value: "表情" }, classList: function () { return ["eTabTxt", this.eTab === 1 ? "eTabTxtOn" : "eTabTxtOff"]; } }] },
                    { type: "div", attr: {}, classList: function () { return ["eTabBtn", this.eTab === 2 ? "eTabOn" : "eTabOff"]; }, events: { click: function () { this.switchEmojiTab(2); } }, children: [{ type: "text", attr: { value: "情绪" }, classList: function () { return ["eTabTxt", this.eTab === 2 ? "eTabTxtOn" : "eTabTxtOff"]; } }] },
                    { type: "div", attr: {}, classList: function () { return ["eTabBtn", this.eTab === 3 ? "eTabOn" : "eTabOff"]; }, events: { click: function () { this.switchEmojiTab(3); } }, children: [{ type: "text", attr: { value: "手势" }, classList: function () { return ["eTabTxt", this.eTab === 3 ? "eTabTxtOn" : "eTabTxtOff"]; } }] },
                    { type: "div", attr: {}, classList: function () { return ["eTabBtn", this.eTab === 4 ? "eTabOn" : "eTabOff"]; }, events: { click: function () { this.switchEmojiTab(4); } }, children: [{ type: "text", attr: { value: "更多" }, classList: function () { return ["eTabTxt", this.eTab === 4 ? "eTabTxtOn" : "eTabTxtOff"]; } }] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "erow" },
              repeat: { exp: function () { return this.emojiRows; }, value: "er" },
              classList: ["eRowWrap"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["eRow"],
                  children: [
                    emojiBtnNode("e0"), emojiBtnNode("e1"), emojiBtnNode("e2"), emojiBtnNode("e3"),
                    emojiBtnNode("e4"), emojiBtnNode("e5"), emojiBtnNode("e6")
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { width: "240px", height: "240px", backgroundColor: "#000000", flexDirection: "column" },
      ".header": { width: "240px", height: "38px", paddingLeft: "6px", paddingRight: "6px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#0D0E12" },
      ".hBtn": { width: "28px", height: "28px", borderRadius: "14px", backgroundColor: "#1F2028", alignItems: "center", justifyContent: "center" },
      ".ic16": { width: "16px", height: "16px" },
      ".hTitle": { width: "124px", fontSize: "14px", fontWeight: "bold", color: "#FFFFFF", textAlign: "center", lines: 1 },
      ".sendBtn": { width: "64px", height: "28px", borderRadius: "14px", alignItems: "center", justifyContent: "center" },
      ".sendGo": { backgroundColor: "#FF6B4A" },
      ".sendBusy": { backgroundColor: "#3A3C48" },
      ".sendTxt": { fontSize: "12px", fontWeight: "bold", color: "#000000" },
      ".scroll": { width: "240px", height: "202px", flexDirection: "column" },
      ".boxWrap": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", flexDirection: "column" },
      ".inputHintRow": { width: "224px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" },
      ".hintTxt": { width: "164px", fontSize: "11px", color: "#9CA3AF", lines: 1 },
      ".delOneBtn": { width: "52px", height: "22px", borderRadius: "11px", backgroundColor: "#262834", alignItems: "center", justifyContent: "center" },
      ".delOneTxt": { fontSize: "11px", color: "#F3F4F6" },
      ".tapHintBox": { width: "224px", backgroundColor: "#161820", borderRadius: "10px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", paddingBottom: "6px", borderWidth: "1px", borderColor: "#2D3040" },
      ".tapHintTxt": { fontSize: "11px", color: "#93C5FD" },
      ".imgRow": { width: "224px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: "6px" },
      ".imgAddBtn": { width: "168px", height: "28px", borderRadius: "14px", backgroundColor: "#0E3A35", alignItems: "center", justifyContent: "center" },
      ".imgAddTxt": { fontSize: "11px", fontWeight: "bold", color: "#5AD5C0" },
      ".imgClrBtn": { width: "48px", height: "28px", borderRadius: "14px", backgroundColor: "#3A191D", alignItems: "center", justifyContent: "center", marginLeft: "6px" },
      ".imgClrTxt": { fontSize: "11px", fontWeight: "bold", color: "#FFB4AB" },
      ".pRowWrap": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "2px", paddingBottom: "2px", flexDirection: "column" },
      ".pRow": { width: "224px", height: "26px", backgroundColor: "#181A24", borderRadius: "8px", paddingLeft: "8px", paddingRight: "8px", flexDirection: "row", alignItems: "center" },
      ".pTxt": { height: "20px", fontSize: "13px", color: "#FFFFFF", lines: 1 },
      ".pEm": { width: "18px", height: "18px", marginLeft: "1px", marginRight: "1px", objectFit: "contain" },
      ".eHdrWrap": { width: "240px", paddingLeft: "8px", paddingRight: "8px", paddingTop: "6px", paddingBottom: "4px", flexDirection: "column" },
      ".eHdrTxt": { fontSize: "11px", color: "#9CA3AF", fontWeight: "bold", marginBottom: "5px" },
      ".eTabRow": { width: "224px", height: "26px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".eTabBtn": { width: "42px", height: "24px", borderRadius: "12px", alignItems: "center", justifyContent: "center" },
      ".eTabOn": { backgroundColor: "#FF6B4A" },
      ".eTabOff": { backgroundColor: "#1E202B" },
      ".eTabTxt": { fontSize: "11px", fontWeight: "bold" },
      ".eTabTxtOn": { color: "#000000" },
      ".eTabTxtOff": { color: "#D1D5DB" },
      ".eRowWrap": { width: "240px", paddingLeft: "6px", paddingRight: "6px", paddingTop: "3px", paddingBottom: "3px" },
      ".eRow": { width: "228px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".eCell": { width: "30px", height: "30px", borderRadius: "8px", backgroundColor: "#181920", alignItems: "center", justifyContent: "center" },
      ".eImg": { width: "23px", height: "23px" }
    },
    vm: {
      data: function () {
        return {
          mode: "",
          itemId: "",
          itemName: "",
          pmTid: "",
          pmQuoteSeq: 0,
          pmMentions: [],
          replyToId: "",
          replyToAuthor: "",
          replyToToken: "",
          maxLen: 80,
          pageTitle: "发表评论",
          sendLabel: "发表",
          targetTip: "说点什么吧...",
          draftText: "",
          previewRows: [],
          eTab: 0,
          emojiRows: buildEmojiRowsForTab(0),
          cmtImages: [],
          imgUploading: false,
          submitting: false
        };
      },
      onShow: function () {
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def.albumPickResult && def._albumPickTarget === "composer_img") {
          var picked = def.albumPickResult;
          def.albumPickResult = null;
          def._albumPickTarget = "";
          if (picked.uris && picked.uris.length) this.uploadPickedCommentImg(String(picked.uris[0]));
        }
      },
      pickCommentImage: function () {
        if (this.imgUploading) return;
        if (this.cmtImages.length >= 3) { bridge.toast("最多附带 3 张图片"); return; }
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def) {
          def.albumPickResult = null;
          def._albumPickTarget = "composer_img";
        }
        bridge.navPush("album", { mode: "single", maxCount: "1", title: "选评论配图" });
      },
      uploadPickedCommentImg: function (uri) {
        var self = this;
        self.imgUploading = true;
        bridge.toast("上传并 AI 审图中...");
        api.uploadFileNative("/api/v1/comments/image", uri, "cmt.jpg", {}, function (ok, res, err) {
          self.imgUploading = false;
          if (ok && res && res.ok && res.url) {
            var next = self.cmtImages.slice(0);
            next.push(String(res.url));
            self.cmtImages = next;
            bridge.toast("图片已添加 (" + self.cmtImages.length + "/3)");
          } else {
            bridge.toast(api.humanError(res, err, "图片上传或 AI 审核未通过"));
          }
        });
      },
      clearCommentImages: function () {
        this.cmtImages = [];
      },
      switchEmojiTab: function (idx) {
        if (this.eTab === idx) return;
        this.eTab = idx;
        this.emojiRows = buildEmojiRowsForTab(idx);
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "composer", ["mode", "itemId", "itemName", "replyToId", "replyToAuthor", "replyToToken", "cur"]);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        var stashed = (def && def._composerPayload) ? def._composerPayload : null;
        if (stashed) {
          def._composerPayload = null;
          if (stashed.mode) rp.mode = stashed.mode;
          if (stashed.itemId) rp.itemId = stashed.itemId;
          if (stashed.itemName) rp.itemName = stashed.itemName;
          if (stashed.pmTid) this.pmTid = String(stashed.pmTid);
          if (stashed.pmQuoteSeq) this.pmQuoteSeq = Number(stashed.pmQuoteSeq || 0);
          if (stashed.pmMentions && stashed.pmMentions.length) this.pmMentions = stashed.pmMentions.slice(0);
          if (stashed.replyToId) rp.replyToId = stashed.replyToId;
          if (stashed.replyToAuthor) rp.replyToAuthor = stashed.replyToAuthor;
          if (stashed.replyToToken) rp.replyToToken = stashed.replyToToken;
          if (stashed.cur !== undefined) rp.cur = stashed.cur;
        }
        this.mode = String(rp.mode || "comment");
        if (this.mode === "pm") {
          this.maxLen = 80;
          this.pageTitle = String(rp.itemName || "发送私信");
          this.sendLabel = "发送";
          this.targetTip = rp.replyToAuthor ? ("引用 @" + rp.replyToAuthor + " · 限80字") : "端云加密 · 限80字 · 支持100表情";
          this.draftText = String(rp.cur || "").slice(0, 80);
        } else if (this.mode === "bio") {
          this.maxLen = 80;
          this.pageTitle = "编辑简介";
          this.sendLabel = "保存";
          this.targetTip = "全站主页展示 · 支持表情";
          this.draftText = String(rp.cur || "");
        } else {
          this.maxLen = 80;
          this.itemId = String(rp.itemId || "");
          this.itemName = String(rp.itemName || "");
          this.replyToId = String(rp.replyToId || "");
          this.replyToAuthor = String(rp.replyToAuthor || "");
          this.replyToToken = String(rp.replyToToken || "");
          this.pageTitle = this.replyToId ? "回复评论" : "发表评论";
          this.sendLabel = this.replyToId ? "回复" : "发表";
          this.targetTip = this.replyToAuthor ? ("回复 @" + this.replyToAuthor) : (this.itemName ? ("评论 · " + this.itemName) : "单次最多80字 · 支持表情");
          this.draftText = String(rp.cur || "").slice(0, 80);
        }
        this.refreshPreview();
      },
      refreshPreview: function () {
        this.previewRows = this.draftText ? emoji.packVisualRows(this.draftText, 20, 10) : [];
      },
      pickEmoji: function (ch) {
        if (!ch) return;
        if (this.draftText.length + ch.length > this.maxLen) {
          bridge.toast("已达字数上限");
          return;
        }
        this.draftText = this.draftText + ch;
        this.refreshPreview();
      },
      deleteOne: function () {
        if (!this.draftText) return;
        this.draftText = popLastToken(this.draftText);
        this.refreshPreview();
      },
      openNativeIme: function () {
        var self = this;
        if (self.submitting) return;
        // Pass real Unicode Emoji string into XTC native IME so emojis display & delete natively and sync 100% back!
        bridge.openInputMethod({
          inputText: String(self.draftText || ""),
          confirmText: "确定",
          maxLength: self.maxLen
        }, function (ok, val) {
          if (ok && val !== undefined && val !== null) {
            self.draftText = String(val).slice(0, self.maxLen);
            self.refreshPreview();
          } else if (!ok) {
            bridge.toast("当前机型暂不支持原生输入法，可点击下方表情输入");
          }
        });
      },
      submitAll: function () {
        var self = this;
        if (self.submitting) return;
        var clean = String(self.draftText || "").replace(/^\s+|\s+$/g, "").slice(0, self.maxLen || 80);
        if (self.mode === "pm") {
          if (!clean) {
            bridge.toast("请输入私信内容或表情");
            return;
          }
          if (!self.pmTid) {
            bridge.toast("缺少会话标识，请返回重试");
            return;
          }
          self.submitting = true;
          api.sendPmMessage(self.pmTid, {
            msgType: "text",
            text: clean,
            quoteSeq: self.pmQuoteSeq || 0,
            mentions: self.pmMentions || []
          }, function (ok, res, err) {
            self.submitting = false;
            if (ok && res && res.ok) {
              try {
                if (self.$app && self.$app.$def && self.$app.$def.data) {
                  self.$app.$def.data._composerDone = { mode: "pm", tid: self.pmTid, message: res.message || null, ts: Date.now() };
                }
              } catch (ep) {}
              bridge.toast("私信已发送");
              bridge.navBack();
            } else {
              bridge.toast(api.humanError(res, err, "发送私信失败"));
            }
          });
          return;
        }
        if (self.mode !== "bio" && !clean && !self.cmtImages.length) {
          bridge.toast("请输入内容、表情或晒图");
          return;
        }
        if (self.mode !== "bio" && !String(self.itemId || "")) {
          bridge.toast("缺少作品标识，请返回作品页重试");
          return;
        }
        self.submitting = true;
        if (self.mode === "bio") {
          api.updateProfileBio(clean, function (ok, res, err) {
            self.submitting = false;
            if (ok && res && res.ok) {
              try {
                if (self.$app && self.$app.$def && self.$app.$def.data) {
                  self.$app.$def.data._composerDone = { mode: "bio", bio: clean, ts: Date.now() };
                }
              } catch (e0) {}
              bridge.toast("简介已保存");
              bridge.navBack();
            } else {
              bridge.toast(api.humanError(res, err, "保存简介失败"));
            }
          });
          return;
        }
        var replyMeta = {
          replyToId: self.replyToId || "",
          replyToAuthor: self.replyToAuthor || "",
          replyToToken: self.replyToToken || "",
          images: self.cmtImages.slice(0, 3)
        };
        api.postComment(self.itemId, clean, replyMeta, function (ok, res, err) {
          self.submitting = false;
          if (ok && res && res.ok) {
            try {
              if (self.$app && self.$app.$def && self.$app.$def.data) {
                self.$app.$def.data._composerDone = { mode: "comment", itemId: self.itemId, comment: res.comment || null, ts: Date.now() };
              }
            } catch (e1) {}
            bridge.toast(self.replyToId ? "回复已发布" : "评论已发布");
            bridge.navBack();
          } else {
            bridge.toast(api.humanError(res, err, "发布评论失败"));
          }
        });
      }
    }
  };
};
