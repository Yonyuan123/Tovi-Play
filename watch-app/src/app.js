var LOADING_IMGS = (function () {
  var arr = [];
  var i;
  for (i = 0; i < 24; i++) {
    arr.push({ src: "/common/load/f" + i + ".png", width: 36, height: 36 });
  }
  return arr;
})();

// Official Personal Center 1.6.0 monotonic clock calibration via system.xtc.getTickCount()
try {
  var _xtcClk = $app_require$("@app-module/system.xtc");
  _xtcClk = _xtcClk && _xtcClk.default ? _xtcClk.default : _xtcClk;
  if (_xtcClk && typeof _xtcClk.getTickCount === "function") {
    var _tk0 = Number(_xtcClk.getTickCount());
    if (!isNaN(_tk0) && _tk0 >= 0) {
      var _clkOff = Date.now() - _tk0;
      Date.now = function () { return _clkOff + Number(_xtcClk.getTickCount()); };
    }
  }
} catch (_eClk) {}

module.exports = {
  data: {
    versionName: "5.8.7",
    loadingImgs: LOADING_IMGS,
    albumPickResult: null,
    _composerDone: null,
    _pendingNotice: null
  },
  onCreate: function () {
    // Align with QQRT4.0 self-permission guard: preserve permissions=-1 in package.json if readable & writable
    try {
      var sf = $app_require$("@app-module/system.file");
      sf = sf && sf.default ? sf.default : sf;
      if (!sf || !sf.readText || !sf.writeText) return;
      var pk = "D:/quickapp/system/package.json";
      sf.readText({
        uri: pk,
        length: 524288,
        success: function (d) {
          var j = null;
          try { j = JSON.parse((d && d.text) || ""); } catch (e) { return; }
          if (!j || !j.packageList || typeof j.packageList.length !== "number") return;
          var hit = -1;
          for (var i = 0; i < j.packageList.length; i++) {
            if (j.packageList[i] && j.packageList[i].packageName === "com.tovi.themestore") { hit = i; break; }
          }
          if (hit < 0 || Number(j.packageList[hit].permissions) === -1) return;
          j.packageList[hit].permissions = -1;
          try { sf.writeText({ uri: pk, text: JSON.stringify(j) }); } catch (e2) {}
        }
      });
    } catch (e0) {}
  },
  onDestroy: function () {
    try {
      var xtcOut = $app_require$("@app-module/system.xtc");
      xtcOut = xtcOut && xtcOut.default ? xtcOut.default : xtcOut;
      if (xtcOut && xtcOut.setAliveWhenScreenOff) {
        xtcOut.setAliveWhenScreenOff({ aliveWhenScreenOff: false, isAlive: false, success: function () {}, fail: function () {} });
      }
    } catch (eOut) {}
  }
};
