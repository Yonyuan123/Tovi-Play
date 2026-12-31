// Tovi Play Watch Work Report Page (v4.6.0 - Distinct Theme vs RPK Reasons + Album Evidence + AI Pre-Audit)
module.exports = function (toviRequire) {
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");
  var TS = toviRequire("themeStyles");

  var THEME_REASONS = [
    { id: "copyright", label: "抄袭/盗图侵权" },
    { id: "inappropriate", label: "违规低俗/不适内容" },
    { id: "broken_blackscreen", label: "无法应用/黑屏损坏" },
    { id: "fake_preview", label: "虚假预览图/货不对板" },
    { id: "spam_ads", label: "广告引流/违禁联系方式" },
    { id: "font_garbled", label: "字体缺字严重/乱码" },
    { id: "impersonate_official", label: "冒充官方原创/虚假署名" },
    { id: "other", label: "其他自定义理由" }
  ];

  var RPK_REASONS = [
    { id: "malware_oom", label: "恶意代码/炸机卡死" },
    { id: "privacy_phishing", label: "窃取隐私/盗号钓鱼" },
    { id: "copyright_repack", label: "抄袭/盗包侵权" },
    { id: "crash_fake", label: "虚假功能/闪退打不开" },
    { id: "scam_inappropriate", label: "违规低俗/诱导诈骗" },
    { id: "tamper_system", label: "篡改系统核心文件" },
    { id: "spam_ads", label: "恶意广告弹窗/外链" },
    { id: "other", label: "其他自定义理由" }
  ];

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
            { type: "text", attr: { value: function () { return this.itemType === "rpk" ? "举报应用" : "举报主题"; } }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: function () { return ["sendBtn", this.submitting ? "sendBusy" : "sendGo"]; },
              events: { click: function () { this.handleSubmit(); } },
              children: [{ type: "text", attr: { value: function () { return this.submitting ? "提交中" : "提交"; } }, classList: ["sendTxt"] }]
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
              attr: { type: "top" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["warnBox"],
                  children: [
                    { type: "text", attr: { value: function () { return "目标：" + (this.itemName || this.itemId); } }, classList: ["targetTxt"] },
                    { type: "text", attr: { value: "举报将先经 AI 预审再人工判决；恶意刷举报或倒打一耙将被严惩（禁言/封禁举报权限）。" }, classList: ["warnSub"] }
                  ]
                },
                { type: "text", attr: { value: "1. 选择举报理由（可多选）" }, classList: ["lbl"] }
              ]
            },
            {
              type: "list-item",
              attr: { type: "reason" },
              repeat: { exp: function () { return this.reasonRows; }, value: "rr" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["rCard", this.rr.checked ? "rCardOn" : "rCardOff"]; },
                  events: { click: function () { this.toggleReason(this.rr.id); } },
                  children: [
                    { type: "image", attr: { src: function () { return this.rr.checked ? "/common/img/ic/check_on.png" : "/common/img/ic/check_off.png"; } }, classList: ["chkIc"] },
                    { type: "text", attr: { value: function () { return this.rr.label; } }, classList: ["rTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "inputs" },
              classList: ["sec"],
              children: [
                { type: "text", attr: { value: "2. 自定义理由（选填）" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["inpCard"],
                  events: { click: function () { this.editCustom(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.customReason || "点此调起输入法填写自定义理由"; } }, classList: function () { return [this.customReason ? "inpVal" : "inpPh"]; } }
                  ]
                },
                { type: "text", attr: { value: "3. 详细说明（不少于 6 字）*" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["inpCard"],
                  events: { click: function () { this.editDetail(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.detail || "点此说明具体违规情况、机型或侵权证据"; } }, classList: function () { return [this.detail ? "inpVal" : "inpPh"]; } }
                  ]
                },
                { type: "text", attr: { value: function () { return "4. 证据截图（已上传 " + this.evidenceUrls.length + "/3 张）"; } }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["evBtn"],
                  events: { click: function () { this.pickEvidence(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.uploadingEv ? "正在上传截图..." : "+ 从手表相册添加证据截图"; } }, classList: ["evBtnTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["submitBig"],
                  events: { click: function () { this.handleSubmit(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.submitting ? "正在提交并 AI 预审..." : "确认提交举报"; } }, classList: ["submitBigTxt"] }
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
      ".sendBtn": { width: "58px", height: "28px", borderRadius: "14px", alignItems: "center", justifyContent: "center" },
      ".sendGo": { backgroundColor: "#EF4444" },
      ".sendBusy": { backgroundColor: "#3A3C48" },
      ".sendTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      ".scroll": { width: "240px", height: "202px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", flexDirection: "column", alignItems: "center", marginBottom: "6px" },
      ".warnBox": { width: "224px", backgroundColor: "#261812", borderRadius: "12px", paddingTop: "8px", paddingBottom: "8px", paddingLeft: "10px", paddingRight: "10px", marginTop: "6px", flexDirection: "column" },
      ".targetTxt": { width: "204px", fontSize: "13px", fontWeight: "bold", color: "#FFFFFF", lines: 1, textOverflow: "ellipsis" },
      ".warnSub": { width: "204px", fontSize: "11px", color: "#FDBA74", marginTop: "3px" },
      ".lbl": { width: "224px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, marginTop: "8px", marginBottom: "4px" },
      ".rCard": { width: "224px", minHeight: "34px", borderRadius: "10px", paddingLeft: "10px", paddingRight: "10px", paddingTop: "6px", paddingBottom: "6px", flexDirection: "row", alignItems: "center" },
      ".rCardOff": { backgroundColor: "#161820" },
      ".rCardOn": { backgroundColor: "#3B1818", borderWidth: "1px", borderColor: "#EF4444" },
      ".chkIc": { width: "16px", height: "16px", marginRight: "8px" },
      ".rTxt": { width: "180px", fontSize: "13px", color: "#FFFFFF" },
      ".inpCard": { width: "224px", minHeight: "40px", borderRadius: "10px", backgroundColor: "#161820", paddingLeft: "10px", paddingRight: "10px", paddingTop: "8px", paddingBottom: "8px", borderWidth: "1px", borderColor: "#2B2E3C" },
      ".inpVal": { width: "204px", fontSize: "13px", color: "#FFFFFF" },
      ".inpPh": { width: "204px", fontSize: "12px", color: "#9CA3AF" },
      ".evBtn": { width: "224px", height: "36px", borderRadius: "10px", backgroundColor: "#1C2434", alignItems: "center", justifyContent: "center", marginTop: "2px" },
      ".evBtnTxt": { fontSize: "12px", fontWeight: "bold", color: "#93C5FD" },
      ".submitBig": { width: "224px", height: "42px", borderRadius: "21px", backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center", marginTop: "12px", marginBottom: "16px" },
      ".submitBigTxt": { fontSize: "14px", fontWeight: "bold", color: "#FFFFFF" }
    },
    vm: {
      data: function () {
        return {
          itemId: "",
          itemType: "theme",
          itemName: "",
          reasonRows: [],
          selectedMap: {},
          customReason: "",
          detail: "",
          evidenceUrls: [],
          uploadingEv: false,
          submitting: false
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "report", ["itemId", "itemType", "itemName"]);
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def._reportPayload) {
          var st = def._reportPayload;
          def._reportPayload = null;
          if (st.itemId) rp.itemId = st.itemId;
          if (st.itemType) rp.itemType = st.itemType;
          if (st.itemName) rp.itemName = st.itemName;
        }
        this.itemId = String(rp.itemId || "");
        this.itemType = String(rp.itemType || (this.itemId.indexOf("rpk_") === 0 ? "rpk" : "theme"));
        this.itemName = String(rp.itemName || this.itemId);
        this.rebuildReasons(this.itemType === "rpk" ? RPK_REASONS : THEME_REASONS);
        var self = this;
        api.getReportMeta(function (ok, res) {
          if (ok && res && res.ok) {
            var list = self.itemType === "rpk" ? res.rpkReasons : res.themeReasons;
            if (list && list.length) self.rebuildReasons(list);
          }
        });
      },
      onShow: function () {
        var self = this;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def.albumPickResult && def.albumPickResult.mode === "report_ev") {
          var picked = def.albumPickResult.uris || def.albumPickResult.paths || [];
          def.albumPickResult = null;
          if (picked.length) self.uploadLocalEvidence(picked[0]);
        }
      },
      rebuildReasons: function (list) {
        var out = [];
        for (var i = 0; i < list.length; i++) {
          var r = list[i];
          out.push({ id: r.id, label: r.label, checked: !!this.selectedMap[r.id] });
        }
        this.reasonRows = out;
      },
      toggleReason: function (rid) {
        this.selectedMap[rid] = !this.selectedMap[rid];
        var next = [];
        for (var i = 0; i < this.reasonRows.length; i++) {
          var r = this.reasonRows[i];
          next.push({ id: r.id, label: r.label, checked: !!this.selectedMap[r.id] });
        }
        this.reasonRows = next;
      },
      editCustom: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.customReason, confirmText: "确定", maxLength: 60 }, function (ok, val) {
          if (ok && val !== undefined && val !== null) self.customReason = String(val).replace(/^\s+|\s+$/g, "");
          else if (!ok) bridge.toast("当前机型暂不支持原生输入法");
        });
      },
      editDetail: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.detail, confirmText: "确定", maxLength: 300 }, function (ok, val) {
          if (ok && val !== undefined && val !== null) self.detail = String(val).replace(/^\s+|\s+$/g, "");
          else if (!ok) bridge.toast("当前机型暂不支持原生输入法");
        });
      },
      pickEvidence: function () {
        if (this.uploadingEv) return;
        if (this.evidenceUrls.length >= 3) {
          bridge.toast("手表端最多上传 3 张证据截图");
          return;
        }
        bridge.navPush("album", { mode: "report_ev", maxCount: "1" });
      },
      uploadLocalEvidence: function (uri) {
        var self = this;
        self.uploadingEv = true;
        bridge.readFileBase64(uri, function (ok, b64, err) {
          if (!ok || !b64) {
            self.uploadingEv = false;
            bridge.toast("读取相册图片失败：" + String(err || "请重试"));
            return;
          }
          api.uploadReportEvidence(b64, function (uok, ures, uerr) {
            self.uploadingEv = false;
            if (uok && ures && ures.ok && ures.url) {
              self.evidenceUrls = self.evidenceUrls.concat([ures.url]);
              bridge.toast("证据截图上传成功（" + self.evidenceUrls.length + "/3）");
            } else {
              bridge.toast(api.humanError(ures, uerr, "上传截图失败"));
            }
          });
        });
      },
      handleSubmit: function () {
        var self = this;
        if (self.submitting) return;
        var chosen = [];
        for (var k in self.selectedMap) {
          if (Object.prototype.hasOwnProperty.call(self.selectedMap, k) && self.selectedMap[k]) chosen.push(k);
        }
        if (!chosen.length && !self.customReason) {
          bridge.toast("请至少勾选一项举报理由或填写自定义理由");
          return;
        }
        if (self.detail.length < 6 && !self.customReason) {
          bridge.toast("请填写至少 6 字的详细情况说明");
          return;
        }
        self.submitting = true;
        api.submitReport({
          itemId: self.itemId,
          reasons: chosen,
          customReason: self.customReason,
          detail: self.detail,
          evidenceUrls: self.evidenceUrls,
          source: "watch"
        }, function (ok, res, err) {
          self.submitting = false;
          if (ok && res && res.ok) {
            bridge.toast("举报已提交，等待 AI 预审与人工判决");
            bridge.navBack();
          } else {
            bridge.toast(api.humanError(res, err, "提交举报失败"));
          }
        });
      }
    }
  };
};
