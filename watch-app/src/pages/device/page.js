// Tovi Play Watch "关于设备" Page (Aligned with NovaStore pages/device/index.js + auto cloud snapshot)
module.exports = function (toviRequire) {
  var TS = toviRequire("themeStyles");
  var api = toviRequire("api");
  var bridge = toviRequire("xtcBridge");

  function safeMod(name) {
    try {
      var m = $app_require$("@app-module/" + name);
      return m && m.default ? m.default : m;
    } catch (e) {
      return null;
    }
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
            { type: "text", attr: { value: "关于设备" }, classList: ["hTitle"] },
            {
              type: "div",
              attr: {},
              classList: ["hBtn"],
              events: { click: function () { this.load(); } },
              children: [{ type: "image", attr: { src: "/common/img/ic/refresh.png" }, classList: ["ic18"] }]
            }
          ]
        },
        {
          type: "div",
          attr: {},
          shown: function () { return this.loading && this.rows.length === 0; },
          classList: ["loadBox"],
          children: [
            {
              type: "image-animator",
              attr: { images: function () { return (this.loading && this.rows.length === 0) ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
              classList: ["loadAnim"]
            },
            { type: "text", attr: { value: "读取设备硬件..." }, classList: ["loadTxt"] }
          ]
        },
        {
          type: "list",
          attr: {},
          classList: ["scroll"],
          children: [
            {
              type: "list-item",
              attr: { type: "sync" },
              repeat: { exp: function () { return this.syncRows; }, value: "sr" },
              classList: ["sec"],
              children: [{ type: "text", attr: { value: function () { return this.syncTip; } }, classList: ["syncTip"] }]
            },
            {
              type: "list-item",
              attr: { type: "row" },
              repeat: { exp: function () { return this.rows; }, value: "row" },
              classList: ["sec"],
              children: [
                {
                  type: "div",
                  attr: {},
                  classList: ["card"],
                  children: [
                    { type: "text", attr: { value: function () { return this.row.k; } }, classList: ["cardK"] },
                    { type: "text", attr: { value: function () { return this.row.v; } }, classList: ["cardV"] }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    style: {
      ".page": { width: "240px", height: "240px", flexDirection: "column", backgroundColor: TS.C.bg },
      ".header": { width: "240px", height: "42px", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: "8px", paddingRight: "8px", backgroundColor: TS.C.bg },
      ".hBtn": { width: "32px", height: "32px", borderRadius: "16px", backgroundColor: TS.C.surface2, alignItems: "center", justifyContent: "center" },
      ".ic18": { width: "16px", height: "16px" },
      ".hTitle": { fontSize: "19px", fontWeight: "bold", color: TS.C.text },
      ".loadBox": { width: "240px", height: "120px", flexDirection: "column", alignItems: "center", justifyContent: "center" },
      ".loadAnim": { width: "44px", height: "44px" },
      ".loadTxt": { fontSize: "14px", color: TS.C.sub, marginTop: "8px" },
      ".scroll": { width: "240px", height: "198px" },
      ".sec": { width: "240px", justifyContent: "center", alignItems: "center", marginBottom: "8px" },
      ".syncTip": { width: "220px", fontSize: "12px", color: TS.C.sub, textAlign: "center" },
      ".card": { width: "224px", borderRadius: "16px", backgroundColor: TS.C.surface, paddingTop: "10px", paddingBottom: "10px", paddingLeft: "14px", paddingRight: "14px", flexDirection: "column" },
      ".cardK": { fontSize: "13px", color: TS.C.sub },
      ".cardV": { fontSize: "17px", fontWeight: "bold", color: TS.C.text, marginTop: "3px" },
      "@MEDIA": [
        {
          condition: "screen and (min-height: 270px)",
          ".page": { height: "280px" },
          ".scroll": { height: "238px" }
        },
        {
          condition: "screen and (min-height: 310px)",
          ".page": { height: "320px" },
          ".scroll": { height: "278px" }
        },
        {
          condition: "screen and (min-height: 350px)",
          ".page": { height: "360px" },
          ".scroll": { height: "318px" }
        },
        {
          condition: "screen and (min-height: 380px)",
          ".page": { height: "390px" },
          ".scroll": { height: "348px" }
        }
      ]
    },
    vm: {
      data: function () {
        return {
          loading: true,
          rows: [],
          syncRows: [],
          syncTip: "",
          loadingImgs: []
        };
      },
      onInit: function () {
        bridge.enableSwipeBack();
        var def = this.$app && this.$app.$def && this.$app.$def.data;
        this.loadingImgs = (def && def.loadingImgs) ? def.loadingImgs : [];
        this.load();
      },
      onHide: function () {
        this._clearDevTimers();
      },
      onDestroy: function () {
        this._destroyed = true;
        this._clearDevTimers();
      },
      _clearDevTimers: function () {
        if (this._syncTimer) { clearTimeout(this._syncTimer); this._syncTimer = null; }
        if (this._flushTimer) { clearTimeout(this._flushTimer); this._flushTimer = null; }
      },
      load: function () {
        var self = this;
        self._clearDevTimers();
        var list = [];
        var snap = { appVersion: TS.APP_VERSION_NAME };
        self.loading = true;
        self.rows = [];

        function flushRows() {
          self._flushTimer = null;
          if (self._destroyed) return;
          self.rows = list.slice();
          self.loading = false;
        }
        function pushRow(k, v) {
          if (v === undefined || v === null || String(v) === "") return;
          list.push({ k: String(k), v: String(v) });
          if (!self._flushTimer) {
            self._flushTimer = setTimeout(flushRows, 60);
          }
        }

        function scheduleSync() {
          if (self._syncTimer) clearTimeout(self._syncTimer);
          self._syncTimer = setTimeout(function () {
            self._syncTimer = null;
            if (self._destroyed) return;
            api.reportDeviceSnapshot(snap, function (ok) {
              if (ok && !self._destroyed) {
                self.syncTip = "已同步硬件快照至云端(网页端可见)";
                self.syncRows = [1];
              }
            });
          }, 900);
        }

        var xtc = safeMod("system.xtc");
        var dev = safeMod("system.device");
        var bri = safeMod("system.brightness");
        var vol = safeMod("system.volume");
        var bat = safeMod("system.battery");
        var net = safeMod("system.network");
        var spc = safeMod("system.space");

        if (xtc && xtc.getWatchInfo) {
          try {
            xtc.getWatchInfo({
              success: function (t) {
                var wid = t.watchId || t.deviceId || t.devId || "";
                if (wid) { pushRow("设备ID", wid); snap.watchId = wid; }
                if (t.bindNumber) { pushRow("绑定号", t.bindNumber); snap.bindNumber = t.bindNumber; }
                if (t.firmware) { pushRow("系统固件", t.firmware); snap.firmware = t.firmware; }
                if (t.environment) { pushRow("运行环境", t.environment); snap.environment = t.environment; }
                if (t.model) { pushRow("内部型号", t.model); snap.internalModel = t.model; }
                var bs = t.bindStatus ? "已绑定" : "未绑定";
                pushRow("手表绑定状态", bs);
                snap.bindStatus = bs;
                scheduleSync();
              },
              fail: function (e, code) { pushRow("手表系统接口", "受限(" + (code || "?") + ")"); }
            });
          } catch (e1) {}
        }

        if (dev && dev.getInfo) {
          try {
            dev.getInfo({
              success: function (t) {
                if (t.model) { pushRow("设备型号", t.model); snap.model = t.model; }
                if (t.brand) { pushRow("品牌", t.brand); snap.brand = t.brand; }
                if (t.manufacturer) { pushRow("生产商", t.manufacturer); snap.manufacturer = t.manufacturer; }
                if (t.language) { pushRow("系统语言", t.language); snap.language = t.language; }
                if (t.region) { pushRow("地区", t.region); snap.region = t.region; }
                if (t.windowWidth && t.windowHeight) {
                  var sc = t.windowWidth + "x" + t.windowHeight;
                  pushRow("屏幕分辨率", sc);
                  snap.screen = sc;
                }
                scheduleSync();
              }
            });
          } catch (e2) {}
        }

        if (bat && bat.getStatus) {
          try {
            bat.getStatus({
              success: function (t) {
                var pct = Math.round(100 * Number(t.level || 0)) + "%";
                pushRow("电池电量", pct + (t.charging ? " 充电中" : ""));
                snap.battery = pct;
                snap.charging = !!t.charging;
                scheduleSync();
              }
            });
          } catch (e3) {}
        }

        if (spc && spc.getSystemSize) {
          try {
            spc.getSystemSize({
              success: function (t) {
                var freeMb = Math.round(Number(t.freeSize || 0) / 1048576);
                var totMb = Math.round(Number(t.size || 0) / 1048576);
                var st = freeMb + "MB / " + totMb + "MB";
                pushRow("存储剩余", st);
                snap.storageFreeMb = freeMb;
                snap.storageTotalMb = totMb;
                snap.storageText = st;
                scheduleSync();
              }
            });
          } catch (e4) {}
        }

        if (bri && bri.getValue) {
          try {
            bri.getValue({
              success: function (t) {
                var b = String(t.value) + " / 255";
                pushRow("屏幕亮度", b);
                snap.brightness = b;
                scheduleSync();
              }
            });
          } catch (e5) {}
        }

        if (vol && vol.getMediaValue) {
          try {
            vol.getMediaValue({
              success: function (t) {
                var v = Math.round(100 * Number(t.value || 0)) + "%";
                pushRow("媒体音量", v);
                snap.volume = v;
                scheduleSync();
              }
            });
          } catch (e6) {}
        }

        if (net && net.getType) {
          try {
            net.getType({
              success: function (t) {
                if (t && t.type) {
                  pushRow("网络类型", t.type);
                  snap.network = t.type;
                  scheduleSync();
                }
              }
            });
          } catch (e7) {}
        }

        pushRow("Tovi Play 版本", "v" + TS.APP_VERSION_NAME + " (" + TS.APP_CHANNEL_LABEL + ")");
      }
    }
  };
};
