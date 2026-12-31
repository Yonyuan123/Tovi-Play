// Tovi Play Watch Author Work Appeal Page (v4.6.0 - Formal Takedown Appeal + Album Counter-Evidence)
module.exports = function (toviRequire) {
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");
  var TS = toviRequire("themeStyles");

  var CATS = [
    { id: "original_proof", label: "原创权属证明申诉" },
    { id: "false_report", label: "遭遇恶意举报/倒打一耙" },
    { id: "bug_fixed", label: "已核查澄清/兼容误判" },
    { id: "misjudgment", label: "处罚过重/事实偏差" }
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
            { type: "text", attr: { value: "作品下架申诉" }, classList: ["hTitle"] },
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
              attr: { type: "hdr" },
              classList: ["sec"],
              children: [
                { type: "text", attr: { value: "1. 选择要申诉的作品（自动列出你的全部作品）" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["inpCard"],
                  events: { click: function () { this.editItemId(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.itemId ? ("已选：" + (this.itemName || this.itemId) + " [" + this.itemId + "]") : "点下方列表选择作品，或点此手动填作品 ID"; } }, classList: function () { return [this.itemId ? "inpVal" : "inpPh"]; } }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "qitem" },
              repeat: { exp: function () { return this.eligibleWorks; }, value: "qw" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["rCard", this.itemId === this.qw.itemId ? "rCardOn" : "rCardOff"]; },
                  events: { click: function () { this.selectWork(this.qw); } },
                  children: [
                    { type: "text", attr: { value: function () { return (this.qw.statusLabel ? ("[" + this.qw.statusLabel + "] ") : "") + this.qw.itemName + " (" + this.qw.itemId + ")"; } }, classList: ["rTxt"] }
                  ]
                }
              ]
            },
            {
              type: "list-item",
              attr: { type: "form" },
              classList: ["sec"],
              children: [
                { type: "text", attr: { value: "2. 申诉类别（点击切换）" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["catCard"],
                  events: { click: function () { this.cycleCategory(); } },
                  children: [
                    { type: "text", attr: { value: function () { return this.catLabel + "  (点切下一项)"; } }, classList: ["catTxt"] }
                  ]
                },
                { type: "text", attr: { value: "3. 详细申诉反驳（不少于 20 字）*" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["inpCard"],
                  events: { click: function () { this.editField("rebuttal", 400); } },
                  children: [{ type: "text", attr: { value: function () { return this.rebuttal || "点此详述未违规事实或遭遇恶意举报经过"; } }, classList: function () { return [this.rebuttal ? "inpVal" : "inpPh"]; } }]
                },
                { type: "text", attr: { value: "4. 原创证明 / 来源说明（不少于 10 字）*" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["inpCard"],
                  events: { click: function () { this.editField("evidenceSummary", 300); } },
                  children: [{ type: "text", attr: { value: function () { return this.evidenceSummary || "点此说明源码、底图或授权来源"; } }, classList: function () { return [this.evidenceSummary ? "inpVal" : "inpPh"]; } }]
                },
                { type: "text", attr: { value: "5. 整改或核验说明（不少于 10 字）*" }, classList: ["lbl"] },
                {
                  type: "div",
                  attr: {},
                  classList: ["inpCard"],
                  events: { click: function () { this.editField("fixStatement", 300); } },
                  children: [{ type: "text", attr: { value: function () { return this.fixStatement || "点此说明已核查结论或修复计划"; } }, classList: function () { return [this.fixStatement ? "inpVal" : "inpPh"]; } }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["evBtn"],
                  events: { click: function () { this.pickEvidence(); } },
                  children: [{ type: "text", attr: { value: function () { return this.uploadingEv ? "正在上传..." : ("+ 上传反证截图 (" + this.evidenceUrls.length + "/3)"); } }, classList: ["evBtnTxt"] }]
                },
                {
                  type: "div",
                  attr: {},
                  classList: function () { return ["rCard", this.pledge ? "rCardOn" : "rCardOff"]; },
                  events: { click: function () { this.pledge = !this.pledge; } },
                  children: [
                    { type: "image", attr: { src: function () { return this.pledge ? "/common/img/ic/check_on.png" : "/common/img/ic/check_off.png"; } }, classList: ["chkIc"] },
                    { type: "text", attr: { value: "我承诺全部申诉材料真实有效，愿担责" }, classList: ["rTxt"] }
                  ]
                },
                {
                  type: "div",
                  attr: {},
                  classList: ["submitBig"],
                  events: { click: function () { this.handleSubmit(); } },
                  children: [{ type: "text", attr: { value: function () { return this.submitting ? "正在提交申诉..." : "提交正式申诉"; } }, classList: ["submitBigTxt"] }]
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
      ".sendGo": { backgroundColor: "#FF6B4A" },
      ".sendBusy": { backgroundColor: "#3A3C48" },
      ".sendTxt": { fontSize: "12px", fontWeight: "bold", color: "#000000" },
      ".scroll": { width: "240px", height: "202px", flexDirection: "column" },
      ".sec": { width: "240px", paddingLeft: "8px", paddingRight: "8px", flexDirection: "column", alignItems: "center", marginBottom: "6px" },
      ".lbl": { width: "224px", fontSize: "12px", fontWeight: "bold", color: TS.COLORS.primary, marginTop: "8px", marginBottom: "4px" },
      ".rCard": { width: "224px", minHeight: "34px", borderRadius: "10px", paddingLeft: "10px", paddingRight: "10px", paddingTop: "6px", paddingBottom: "6px", flexDirection: "row", alignItems: "center", marginTop: "4px" },
      ".rCardOff": { backgroundColor: "#161820" },
      ".rCardOn": { backgroundColor: "#163024", borderWidth: "1px", borderColor: "#22C55E" },
      ".chkIc": { width: "16px", height: "16px", marginRight: "8px" },
      ".rTxt": { width: "184px", fontSize: "12px", color: "#FFFFFF" },
      ".catCard": { width: "224px", height: "36px", borderRadius: "10px", backgroundColor: "#1D2434", alignItems: "center", justifyContent: "center" },
      ".catTxt": { fontSize: "12px", fontWeight: "bold", color: "#93C5FD" },
      ".inpCard": { width: "224px", minHeight: "38px", borderRadius: "10px", backgroundColor: "#161820", paddingLeft: "10px", paddingRight: "10px", paddingTop: "7px", paddingBottom: "7px", borderWidth: "1px", borderColor: "#2B2E3C" },
      ".inpVal": { width: "204px", fontSize: "12px", color: "#FFFFFF" },
      ".inpPh": { width: "204px", fontSize: "11px", color: "#9CA3AF" },
      ".evBtn": { width: "224px", height: "34px", borderRadius: "10px", backgroundColor: "#1C2434", alignItems: "center", justifyContent: "center", marginTop: "8px", marginBottom: "6px" },
      ".evBtnTxt": { fontSize: "12px", fontWeight: "bold", color: "#93C5FD" },
      ".submitBig": { width: "224px", height: "42px", borderRadius: "21px", backgroundColor: "#FF6B4A", alignItems: "center", justifyContent: "center", marginTop: "10px", marginBottom: "16px" },
      ".submitBigTxt": { fontSize: "14px", fontWeight: "bold", color: "#000000" }
    },
    vm: {
      data: function () {
        return {
          itemId: "",
          itemName: "",
          reportId: "",
          eligibleWorks: [],
          catIdx: 0,
          catLabel: CATS[0].label,
          rebuttal: "",
          evidenceSummary: "",
          fixStatement: "",
          evidenceUrls: [],
          pledge: false,
          uploadingEv: false,
          submitting: false
        };
      },
      onInit: function (params) {
        bridge.enableSwipeBack();
        var rp = bridge.readRouteParams(this, params, "appeal", ["itemId", "itemName", "reportId"]);
        this.itemId = String(rp.itemId || "");
        this.itemName = String(rp.itemName || "");
        this.reportId = String(rp.reportId || "");
        var self = this;
        api.getMyWorkAppeals(function (ok, res) {
          if (!ok || !res || !res.ok) return;
          var list = [];
          var seen = {};
          var u = res.upheldReports || [];
          var q = res.quarantinedWorks || [];
          var mw = res.myWorks || [];
          var i;
          for (i = 0; i < u.length; i++) {
            if (!seen[u[i].itemId]) {
              seen[u[i].itemId] = 1;
              list.push({ itemId: u[i].itemId, itemName: u[i].itemName || u[i].itemId, reportId: u[i].id || "", statusLabel: "举报下架" });
            }
          }
          for (i = 0; i < q.length; i++) {
            if (!seen[q[i].itemId]) {
              seen[q[i].itemId] = 1;
              list.push({ itemId: q[i].itemId, itemName: q[i].itemName || q[i].itemId, reportId: "", statusLabel: "已下架" });
            }
          }
          for (i = 0; i < mw.length; i++) {
            if (!seen[mw[i].itemId]) {
              seen[mw[i].itemId] = 1;
              list.push({ itemId: mw[i].itemId, itemName: mw[i].itemName || mw[i].itemId, reportId: "", statusLabel: mw[i].statusLabel || "我的作品" });
            }
          }
          self.eligibleWorks = list;
          if (!self.itemId && list.length) self.selectWork(list[0]);
        });
      },
      onShow: function () {
        var self = this;
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        if (def && def.albumPickResult && def.albumPickResult.mode === "appeal_ev") {
          var picked = def.albumPickResult.uris || def.albumPickResult.paths || [];
          def.albumPickResult = null;
          if (picked.length) self.uploadLocalEvidence(picked[0]);
        }
      },
      selectWork: function (qw) {
        this.itemId = String(qw.itemId || "");
        this.itemName = String(qw.itemName || "");
        this.reportId = String(qw.reportId || "");
      },
      cycleCategory: function () {
        this.catIdx = (this.catIdx + 1) % CATS.length;
        this.catLabel = CATS[this.catIdx].label;
      },
      editItemId: function () {
        var self = this;
        bridge.openInputMethod({ inputText: self.itemId, confirmText: "确定", maxLength: 48 }, function (ok, val) {
          if (ok && val !== undefined && val !== null) {
            self.itemId = String(val).replace(/^\s+|\s+$/g, "");
            self.itemName = self.itemId;
          }
        });
      },
      editField: function (field, maxL) {
        var self = this;
        bridge.openInputMethod({ inputText: String(self[field] || ""), confirmText: "确定", maxLength: maxL }, function (ok, val) {
          if (ok && val !== undefined && val !== null) self[field] = String(val).replace(/^\s+|\s+$/g, "");
          else if (!ok) bridge.toast("当前机型暂不支持原生输入法");
        });
      },
      pickEvidence: function () {
        if (this.uploadingEv) return;
        if (this.evidenceUrls.length >= 3) {
          bridge.toast("最多上传 3 张反证截图");
          return;
        }
        bridge.navPush("album", { mode: "appeal_ev", maxCount: "1" });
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
              bridge.toast("反证截图上传成功（" + self.evidenceUrls.length + "/3）");
            } else {
              bridge.toast(api.humanError(ures, uerr, "上传反证图失败"));
            }
          });
        });
      },
      handleSubmit: function () {
        var self = this;
        if (self.submitting) return;
        if (!self.itemId) { bridge.toast("请先选择或填写被下架的作品 ID"); return; }
        if (self.rebuttal.length < 20) { bridge.toast("详细申诉理由不能少于 20 字"); return; }
        if (self.evidenceSummary.length < 10) { bridge.toast("原创证明/来源说明不能少于 10 字"); return; }
        if (self.fixStatement.length < 10) { bridge.toast("整改或核验说明不能少于 10 字"); return; }
        if (!self.pledge) { bridge.toast("请先勾选底部的真实申诉承诺"); return; }
        self.submitting = true;
        api.submitWorkAppeal({
          itemId: self.itemId,
          reportId: self.reportId,
          category: CATS[self.catIdx].id,
          rebuttal: self.rebuttal,
          evidenceSummary: self.evidenceSummary,
          fixStatement: self.fixStatement,
          pledgeConfirmed: true,
          evidenceUrls: self.evidenceUrls,
          source: "watch"
        }, function (ok, res, err) {
          self.submitting = false;
          if (ok && res && res.ok) {
            bridge.toast("正式申诉已提交，管理员复核后会通过消息中心通知");
            bridge.navBack();
          } else {
            bridge.toast(api.humanError(res, err, "提交申诉失败"));
          }
        });
      }
    }
  };
};
