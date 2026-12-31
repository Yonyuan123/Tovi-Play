// Tovi Play Watch Days-Joined & Daily Check-In Calendar + Non-Discriminatory Lv1~Lv6 Progress
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");
  var xtcMod = null;
  try {
    var _xm = $app_require$("@app-module/system.xtc");
    xtcMod = _xm && _xm.default ? _xm.default : _xm;
  } catch (e) {}

  function buildWeeks(firstWd, daysInMonth, checkedArr, todayDay) {
    var map = {};
    var i;
    for (i = 0; i < checkedArr.length; i++) map[Number(checkedArr[i])] = true;
    var cells = [];
    for (i = 0; i < firstWd; i++) cells.push({ txt: "", cls: "cEmpty" });
    for (i = 1; i <= daysInMonth; i++) {
      var c = map[i] ? "cChk" : (i === todayDay ? "cToday" : "cNorm");
      cells.push({ txt: String(i), cls: c });
    }
    while (cells.length % 7 !== 0) cells.push({ txt: "", cls: "cEmpty" });
    var weeks = [];
    for (i = 0; i < cells.length; i += 7) {
      weeks.push({
        key: "w_" + i,
        d0: cells[i], d1: cells[i + 1], d2: cells[i + 2], d3: cells[i + 3],
        d4: cells[i + 4], d5: cells[i + 5], d6: cells[i + 6]
      });
    }
    return weeks;
  }

  function dayCellNode(prop) {
    return {
      type: "div",
      attr: {},
      classList: function () { return ["dayCell", this.wk[prop].cls]; },
      children: [{ type: "text", attr: { value: function () { return this.wk[prop].txt; } }, classList: ["dayTxt"] }]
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
            { type: "text", attr: { value: "陪伴日历" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.loadCal(this.year, this.month); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            // Hero Joined Days + Lv Badge + Check-in Button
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
                    {
                      type: "div",
                      attr: {},
                      classList: ["topRow"],
                      children: [
                        { type: "text", attr: { value: function () { return "已来 " + this.joinedDays + " 天"; } }, classList: ["daysBig"] },
                        { type: "image", attr: { src: function () { return this.lvImg; } }, classList: ["lvImg"] }
                      ]
                    },
                    { type: "text", attr: { value: function () { return "Credit 余额: " + this.creditBalance + " Credit"; } }, classList: ["credTxt"] },
                    { type: "text", attr: { value: function () { return this.xpLine; } }, classList: ["subTxt"] },
                    { type: "text", attr: { value: function () { return "累计打卡 " + this.totalCheckins + " 天 · 连签 " + this.streak + " 天"; } }, classList: ["subTxt"] },
                    { type: "text", attr: { value: function () { return this.stepsLine; } }, shown: function () { return !!this.stepsLine; }, classList: ["stepsTxt"] },
                    {
                      type: "div",
                      attr: {},
                      classList: function () { return ["chkBtn", this.todayCheckedIn ? "chkDone" : "chkGo"]; },
                      events: { click: function () { this.handleCheckin(); } },
                      children: [{ type: "text", attr: { value: function () { return this.todayCheckedIn ? "今日已打卡" : "每日打卡 (随机15~65 Credit)"; } }, classList: ["chkBtnTxt"] }]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["evBtn"],
                      events: { click: function () { this.openEventCodeInput(); } },
                      children: [{ type: "text", attr: { value: "输入官方活动口令领 Credit" }, classList: ["evBtnTxt"] }]
                    },
                    { type: "text", attr: { value: "Credit 属非货币社区积分，不可充值提现或转账" }, classList: ["noteTxt"] }
                  ]
                }
              ]
            },
            // Month Calendar Grid
            {
              type: "list-item",
              attr: { type: "cal" },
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
                      classList: ["calBar"],
                      children: [
                        {
                          type: "div",
                          attr: {},
                          classList: ["navBtn"],
                          events: { click: function () { this.prevMonth(); } },
                          children: [{ type: "image", attr: { src: "/common/img/ic/arrow_l.png" }, classList: ["ic14"] }]
                        },
                        { type: "text", attr: { value: function () { return this.year + "年" + this.month + "月"; } }, classList: ["calTitle"] },
                        {
                          type: "div",
                          attr: {},
                          classList: ["navBtn"],
                          events: { click: function () { this.nextMonth(); } },
                          children: [{ type: "image", attr: { src: "/common/img/ic/arrow_r.png" }, classList: ["ic14"] }]
                        }
                      ]
                    },
                    {
                      type: "div",
                      attr: {},
                      classList: ["wkRow"],
                      children: [
                        { type: "text", attr: { value: "日" }, classList: ["wkTxt"] },
                        { type: "text", attr: { value: "一" }, classList: ["wkTxt"] },
                        { type: "text", attr: { value: "二" }, classList: ["wkTxt"] },
                        { type: "text", attr: { value: "三" }, classList: ["wkTxt"] },
                        { type: "text", attr: { value: "四" }, classList: ["wkTxt"] },
                        { type: "text", attr: { value: "五" }, classList: ["wkTxt"] },
                        { type: "text", attr: { value: "六" }, classList: ["wkTxt"] }
                      ]
                    }
                  ]
                }
              ]
            },
            // Week Rows as native list-items (strict ACE Lite: repeat ONLY on list-item!)
            {
              type: "list-item",
              attr: { type: "wkrow" },
              repeat: { exp: function () { return this.weeks; }, value: "wk" },
              classList: ["wkItem"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["wkCardRow"],
                  children: [
                    dayCellNode("d0"),
                    dayCellNode("d1"),
                    dayCellNode("d2"),
                    dayCellNode("d3"),
                    dayCellNode("d4"),
                    dayCellNode("d5"),
                    dayCellNode("d6")
                  ]
                }
              ]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.loading; },
          classList: ["loadBox"],
          children: [
            {
              type: "image-animator",
              attr: { images: function () { return this.loading ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
              classList: ["loadAnim"]
            },
            { type: "text", attr: { value: "加载日历中..." }, classList: ["loadTxt"] }
          ]
        }
      ]
    },
    style: {
      ".page": { width: "240px", height: "240px", flexDirection: "column", backgroundColor: TS.C.bg },
      ".header": { width: "240px", height: "42px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: "8px", paddingRight: "8px", backgroundColor: TS.C.bg },
      ".hBtn": { width: "32px", height: "32px", borderRadius: "16px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".ic18": { width: "16px", height: "16px" },
      ".hTitle": { width: "148px", fontSize: "19px", fontWeight: "bold", color: TS.C.text, textAlign: "center" },
      ".loadBox": { position: "fixed", left: "0px", top: "42px", width: "240px", height: "198px", backgroundColor: TS.C.bg, flexDirection: "column", alignItems: "center", justifyContent: "center" },
      ".loadAnim": { width: "44px", height: "44px" },
      ".loadTxt": { width: "200px", fontSize: "14px", color: TS.C.sub, marginTop: "8px", textAlign: "center" },
      ".scroll": { width: "240px", height: "198px" },
      ".sec": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "10px" },
      ".card": { width: "224px", borderRadius: "16px", backgroundColor: TS.C.surface, paddingTop: "12px", paddingBottom: "12px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "column" },
      ".topRow": { width: "204px", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ".daysBig": { fontSize: "22px", fontWeight: "bold", color: TS.C.accent },
      ".lvImg": { width: "50px", height: "20px" },
      ".subTxt": { fontSize: "13px", color: TS.C.sub, marginTop: "4px" },
      ".stepsTxt": { fontSize: "13px", fontWeight: "bold", color: "#4ADE80", marginTop: "4px" },
      ".chkBtn": { width: "204px", height: "36px", borderRadius: "18px", alignItems: "center", justifyContent: "center", marginTop: "10px" },
      ".chkGo": { backgroundColor: TS.C.accent },
      ".chkDone": { backgroundColor: TS.C.surface2 },
      ".chkBtnTxt": { fontSize: "15px", fontWeight: "bold", color: "#FFFFFF" },
      ".noteTxt": { fontSize: "11px", color: TS.C.sub, marginTop: "6px", textAlign: "center" },
      ".calBar": { width: "204px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" },
      ".navBtn": { width: "28px", height: "26px", borderRadius: "13px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".ic14": { width: "14px", height: "14px" },
      ".calTitle": { fontSize: "15px", fontWeight: "bold", color: TS.C.text },
      ".wkRow": { width: "204px", flexDirection: "row", justifyContent: "space-between", marginBottom: "2px" },
      ".wkTxt": { width: "26px", fontSize: "12px", color: TS.C.sub, textAlign: "center" },
      ".wkItem": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "4px" },
      ".wkCardRow": { width: "224px", borderRadius: "10px", backgroundColor: TS.C.surface, paddingTop: "4px", paddingBottom: "4px", paddingLeft: "10px", paddingRight: "10px", flexDirection: "row", justifyContent: "space-between" },
      ".dayCell": { width: "26px", height: "26px", borderRadius: "13px", alignItems: "center", justifyContent: "center" },
      ".cEmpty": { backgroundColor: TS.C.surface },
      ".cNorm": { backgroundColor: TS.C.surface2 },
      ".cToday": { backgroundColor: "#5E35B1" },
      ".cChk": { backgroundColor: TS.C.accent },
      ".dayTxt": { fontSize: "12px", fontWeight: "bold", color: "#FFFFFF" },
      ".credTxt": { fontSize: "14px", fontWeight: "bold", color: "#FFB74D", marginTop: "4px" },
      ".evBtn": { width: "200px", height: "30px", borderRadius: "15px", backgroundColor: "#263238", justifyContent: "center", alignItems: "center", marginTop: "6px" },
      ".evBtnTxt": { fontSize: "12px", color: "#80DEEA", fontWeight: "bold" },
      "@MEDIA": [
        {
          condition: "screen and (min-height: 270px)",
          ".page": { height: "280px" },
          ".scroll": { height: "238px" },
          ".loadBox": { height: "238px" }
        },
        {
          condition: "screen and (min-height: 310px)",
          ".page": { height: "320px" },
          ".scroll": { height: "278px" },
          ".loadBox": { height: "278px" }
        },
        {
          condition: "screen and (min-height: 350px)",
          ".page": { height: "360px" },
          ".scroll": { height: "318px" },
          ".loadBox": { height: "318px" }
        },
        {
          condition: "screen and (min-height: 380px)",
          ".page": { height: "390px" },
          ".scroll": { height: "348px" },
          ".loadBox": { height: "348px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          loading: true,
          loadingImgs: [],
          year: 2026,
          month: 12,
          joinedDays: 1,
          streak: 0,
          totalCheckins: 0,
          todayCheckedIn: false,
          creditBalance: 0,
          lvImg: "/common/img/lv/lv1.png",
          xpLine: "经验 0 / 100",
          stepsLine: "",
          weeks: []
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        this.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        this.probeWatchSteps();
        this.loadCal(0, 0);
        this.loadCredits();
      },
      loadCredits: function () {
        var self = this;
        api.getCreditsMe(function (ok, data) {
          if (ok && data && data.ok && data.credits) {
            self.creditBalance = Number(data.credits.balance || 0);
          }
        });
      },
      openEventCodeInput: function () {
        var self = this;
        bridge.openInputMethod({ inputText: "", confirmText: "兑换", maxLength: 32 }, function (ok, txt) {
          if (!ok) return;
          var code = String(txt || "").replace(/^\s+|\s+$/g, "");
          if (!code) return;
          api.claimCreditEvent({ code: code }, function (ok2, res, err) {
            if (!ok2 || !res || !res.ok) {
              bridge.toast(api.humanError(res, err, "领取失败"));
              return;
            }
            if (res.credits) self.creditBalance = Number(res.credits.balance || 0);
            else if (res.balance !== undefined) self.creditBalance = Number(res.balance || 0);
            bridge.toast(res.message || ("领取成功 +" + Number(res.reward || 0) + " Credit"));
          });
        });
      },
      probeWatchSteps: function () {
        var self = this;
        if (!xtcMod || !xtcMod.getSteps) return;
        try {
          xtcMod.getSteps({
            success: function (res) {
              var st = -1;
              if (typeof res === "number") st = Math.floor(res);
              else if (res && typeof res === "object") {
                var raw = res.steps !== undefined ? res.steps : (res.step !== undefined ? res.step : (res.count !== undefined ? res.count : res.value));
                if (raw !== undefined && raw !== null && !isNaN(Number(raw))) st = Math.floor(Number(raw));
              }
              if (st >= 0) {
                self.stepsLine = "今日手表步数: " + st + " 步";
              }
            },
            fail: function () {}
          });
        } catch (e) {}
      },
      loadCal: function (y, m) {
        var self = this;
        self.loading = true;
        api.getCheckinCalendar(y, m, function (ok, data) {
          self.loading = false;
          if (!ok || !data || !data.ok) {
            bridge.toast("加载日历失败，请先联网");
            return;
          }
          self._applyData(data);
        });
      },
      _applyData: function (d) {
        this.year = Number(d.year || 2026);
        this.month = Number(d.month || 12);
        this.joinedDays = Number(d.joinedDays || 1);
        this.streak = Number(d.streak || 0);
        this.totalCheckins = Number(d.totalCheckins || 0);
        this.todayCheckedIn = !!d.todayCheckedIn;
        var lv = d.level || { level: 1, xp: 0, nextMin: 100, isMax: false };
        var lvNum = Math.max(1, Math.min(6, Number(lv.level || 1)));
        this.lvImg = "/common/img/lv/lv" + lvNum + ".png";
        this.xpLine = lv.isMax
          ? ("Lv6 · 经验 " + lv.xp + " (已满级)")
          : ("Lv" + lvNum + " · 经验 " + lv.xp + "/" + lv.nextMin);
        this.weeks = buildWeeks(Number(d.firstWeekday || 0), Number(d.daysInMonth || 30), d.monthCheckedDays || [], Number(d.todayDay || 0));
      },
      handleCheckin: function () {
        var self = this;
        if (self._checkingIn) return;
        if (self.todayCheckedIn) {
          bridge.toast("今日已打卡");
          return;
        }
        self._checkingIn = true;
        api.doDailyCheckin(function (ok, data) {
          self._checkingIn = false;
          if (!ok || !data || !data.ok) {
            bridge.toast((data && data.error) || "打卡失败");
            return;
          }
          var cr = Number(data.creditReward || 0);
          if (data.creditBalance !== undefined) self.creditBalance = Number(data.creditBalance || 0);
          var cTip = cr > 0 ? (" +" + cr + " Credit") : "";
          bridge.toast(data.alreadyCheckedIn ? "今日已打卡" : ("打卡成功 +" + data.xpGained + "经验" + cTip));
          if (data.calendar) self._applyData(data.calendar);
          else self.loadCal(self.year, self.month);
          self.loadCredits();
        });
      },
      prevMonth: function () {
        var ny = this.month <= 1 ? (this.year - 1) : this.year;
        var nm = this.month <= 1 ? 12 : (this.month - 1);
        this.loadCal(ny, nm);
      },
      nextMonth: function () {
        var ny = this.month >= 12 ? (this.year + 1) : this.year;
        var nm = this.month >= 12 ? 1 : (this.month + 1);
        this.loadCal(ny, nm);
      }
    }
  };
};
