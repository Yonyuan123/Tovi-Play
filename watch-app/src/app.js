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
    versionName: "5.7.9",
    loadingImgs: LOADING_IMGS,
    albumPickResult: null,
    _composerDone: null,
    _pendingNotice: null
  },
  onCreate: function () {},
  onDestroy: function () {}
};
