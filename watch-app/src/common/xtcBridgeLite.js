// Lean Core Bridge for Non-Theme Pages (100% identical contract to xtcBridge.js; ~4.5KB vs ~70KB)
function nativeMod(name) {
  try {
    var m = $app_require$("@app-module/" + name);
    return m && m.default ? m.default : m;
  } catch (e) {
    return null;
  }
}

var router = nativeMod("system.router");
var promptMod = nativeMod("system.prompt");
var deviceMod = nativeMod("system.device");
var xtcMod = nativeMod("system.xtc");
var inputMod = nativeMod("system.input");
var cache = toviRequire("cache");
var api = toviRequire("api");
var _navStash = {};

function setSwipeBack(enabled) {
  if (!xtcMod || !xtcMod.setPage) return;
  try { xtcMod.setPage({ rightMoveQuit: !!enabled, success: function () {}, fail: function () {} }); } catch (e) {}
}

function enableSwipeBack() { setSwipeBack(true); }

function setKeepAlive(on) {
  if (xtcMod && xtcMod.setAliveWhenScreenOff) {
    try { xtcMod.setAliveWhenScreenOff({ isAlive: !!on, success: function () {}, fail: function () {} }); } catch (e) {}
  }
}

function toast(msg) {
  if (promptMod && promptMod.showToast) promptMod.showToast({ message: String(msg || "") });
}

function _globalStashBox() {
  try {
    var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
    if (g) {
      if (!g.__toviNavStash) g.__toviNavStash = {};
      return g.__toviNavStash;
    }
  } catch (e) {}
  return _navStash;
}

function navPush(uri, params) {
  if (!router || !router.push) return;
  var clean = String(uri || "").replace(/^\/+/, "").replace(/^pages\//, "");
  var copy = {};
  if (params && typeof params === "object") {
    for (var k in params) {
      if (Object.prototype.hasOwnProperty.call(params, k)) copy[k] = params[k];
    }
  }
  _navStash[clean] = copy;
  try { _globalStashBox()[clean] = copy; } catch (e0) {}
  router.push({ uri: clean, params: copy });
}

function getRouterParams() {
  if (!router || !router.getParams) return {};
  try { return router.getParams() || {}; } catch (e) { return {}; }
}

function readRouteParams(vm, params, pageKey, keys) {
  var out = {};
  var rp = getRouterParams() || {};
  var vp = (vm && vm.$params && typeof vm.$params === "object") ? vm.$params : {};
  var gs = {};
  try { gs = (pageKey && _globalStashBox()[pageKey]) ? _globalStashBox()[pageKey] : {}; } catch (e0) {}
  var st = (pageKey && _navStash[pageKey]) ? _navStash[pageKey] : {};
  var list = keys;
  var k, v, i;
  if (!list || !list.length) {
    var srcs = [gs, st, vp, rp, params];
    for (var s = 0; s < srcs.length; s++) {
      var src = srcs[s];
      if (!src || typeof src !== "object") continue;
      for (k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k) && src[k] !== undefined && src[k] !== null && src[k] !== "") {
          out[k] = src[k];
        }
      }
    }
    if (vm && typeof vm === "object") {
      for (k in vm) {
        if (!Object.prototype.hasOwnProperty.call(vm, k)) continue;
        if (k.charAt(0) === "$" || k.charAt(0) === "_") continue;
        if (out[k] !== undefined && out[k] !== "") continue;
        v = vm[k];
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          if (v !== "") out[k] = v;
        }
      }
    }
  } else {
    for (i = 0; i < list.length; i++) {
      k = list[i];
      if (params && params[k] !== undefined && params[k] !== null && params[k] !== "") v = params[k];
      else if (rp && rp[k] !== undefined && rp[k] !== null && rp[k] !== "") v = rp[k];
      else if (vp && vp[k] !== undefined && vp[k] !== null && vp[k] !== "") v = vp[k];
      else if (st && st[k] !== undefined && st[k] !== null && st[k] !== "") v = st[k];
      else if (gs && gs[k] !== undefined && gs[k] !== null && gs[k] !== "") v = gs[k];
      else if (vm && vm[k] !== undefined && vm[k] !== null && vm[k] !== "") v = vm[k];
      else v = undefined;
      if (v !== undefined) out[k] = v;
    }
  }
  if (pageKey && _navStash[pageKey]) delete _navStash[pageKey];
  try { if (pageKey && _globalStashBox()[pageKey]) delete _globalStashBox()[pageKey]; } catch (e1) {}
  return out;
}

function navBack() {
  if (router && router.back) router.back();
}

function openInputMethod(opts, cb) {
  if (typeof opts === "function") { cb = opts; opts = {}; }
  opts = opts || {};
  var imeMod = (inputMod && inputMod.openInputMethod) ? inputMod : ((xtcMod && xtcMod.openInputMethod) ? xtcMod : null);
  if (!imeMod) { if (cb) cb(false, "", "no_ime_api"); return; }
  try {
    imeMod.openInputMethod({
      inputText: String(opts.inputText || ""),
      confirmText: String(opts.confirmText || "确定"),
      maxLength: Number(opts.maxLength || 32),
      success: function (res) {
        var txt = "";
        if (typeof res === "string") txt = res;
        else if (res) {
          txt = String(
            res.outputText !== undefined ? res.outputText :
            (res.text !== undefined ? res.text :
            (res.value !== undefined ? res.value :
            (res.inputText !== undefined ? res.inputText :
            (res.content !== undefined ? res.content : ""))))
          );
        }
        if (cb) cb(true, txt, "");
      },
      fail: function (err) { if (cb) cb(false, "", String(err || "ime_fail")); }
    });
  } catch (e) { if (cb) cb(false, "", String(e)); }
}

function getWatchAndDeviceInfo(cb) {
  var info = { model: "W317", firmware: "", watchId: "", screenWidth: 240, screenHeight: 240, hasXtc: !!xtcMod };
  var pending = 2;
  var finished = false;
  var guard = setTimeout(function () { if (finished) return; finished = true; cb(info); }, 1500);
  function done() {
    if (finished) return;
    pending -= 1;
    if (pending <= 0) { finished = true; clearTimeout(guard); cb(info); }
  }
  if (xtcMod && xtcMod.getWatchInfo) {
    try {
      xtcMod.getWatchInfo({
        success: function (res) {
          if (res) {
            if (res.model) info.model = String(res.model);
            if (res.firmware) info.firmware = String(res.firmware);
            if (res.watchId) info.watchId = String(res.watchId);
          }
          done();
        },
        fail: function () { done(); }
      });
    } catch (e) { done(); }
  } else { done(); }
  if (deviceMod && deviceMod.getInfo) {
    try {
      deviceMod.getInfo({
        success: function (res) {
          if (res) {
            if (res.model && info.model === "W317") info.model = String(res.model);
            if (res.screenWidth) info.screenWidth = Number(res.screenWidth) || 240;
            if (res.screenHeight) info.screenHeight = Number(res.screenHeight) || 240;
            if (info.screenWidth > 0 && info.screenHeight > 0 && cache && cache.setPref) {
              cache.setPref("tovi_screen_res", info.screenWidth + "x" + info.screenHeight);
            }
          }
          done();
        },
        fail: function () { done(); }
      });
    } catch (e) { done(); }
  } else { done(); }
}

function ensureWatchBinding(forceRefresh, cb) {
  if (typeof forceRefresh === "function") { cb = forceRefresh; forceRefresh = false; }
  if (!cache || !api) { if (cb) cb(false, null, "no_api"); return; }
  cache.getPref("tovi_watch_token", "", function (cachedTok) {
    cache.getPref("tovi_dev_id", "", function (devId) {
      var localDev = devId;
      if (!localDev) {
        localDev = "DEV_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 10000));
        cache.setPref("tovi_dev_id", localDev);
      }
      getWatchAndDeviceInfo(function (info) {
        var wid = (info && info.watchId) ? String(info.watchId) : localDev;
        cache.setPref("tovi_device_id", wid);
        if (cachedTok && !forceRefresh) {
          if (cb) cb(true, { token: cachedTok, model: info.model, firmware: info.firmware, watch: { token: cachedTok, model: info.model, firmware: info.firmware, inboxCount: 0 } }, "");
          api.registerWatch({ watchId: wid, model: info.model, firmware: info.firmware }, function (rok, rres) {
            if (rok && rres && rres.watch && rres.watch.token) cache.setPref("tovi_watch_token", rres.watch.token);
          });
          return;
        }
        api.registerWatch({ watchId: wid, model: info.model, firmware: info.firmware }, function (ok, res, err) {
          if (ok && res && res.watch && res.watch.token) {
            cache.setPref("tovi_watch_token", res.watch.token);
            if (cb) cb(true, { token: res.watch.token, model: info.model, firmware: info.firmware, watch: res.watch }, "");
          } else if (cachedTok) {
            if (cb) cb(true, { token: cachedTok, model: info.model, firmware: info.firmware, watch: { token: cachedTok, model: info.model, firmware: info.firmware, inboxCount: 0 } }, "");
          } else {
            if (cb) cb(false, null, err || "绑定服务暂不可用");
          }
        });
      });
    });
  });
}

var _wlLiteTimer = null;
var _wlLiteInFlight = false;
var _wlLiteLastAt = 0;

function checkWatchLoginPending(forceNow) {
  var g = null;
  try { g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null); } catch (e0) {}
  if (_wlLiteInFlight || !api || !api.getPendingWatchLogin) return;
  if (g && g.__toviWlOpen) return;
  var nowTs = Date.now();
  if (!forceNow && _wlLiteLastAt > 0 && (nowTs - _wlLiteLastAt) < 2500) return;
  _wlLiteLastAt = nowTs;
  _wlLiteInFlight = true;
  api.getPendingWatchLogin(function (ok, res) {
    _wlLiteInFlight = false;
    if (!ok || !res || !res.pending || !res.pending.reqId) return;
    var p = res.pending;
    var rid = String(p.reqId || "");
    if (!rid || (g && g.__toviWlLastReqId === rid) || (g && g.__toviWlOpen)) return;
    if (g) {
      try {
        g.__toviWlLastReqId = rid;
        g.__toviWatchAuth = p;
        g.__toviWlOpen = true;
      } catch (e1) {}
    }
    navPush("watchauth", p);
  });
}

function startWatchLoginPoller() {
  checkWatchLoginPending(true);
  if (_wlLiteTimer) return;
  _wlLiteTimer = setInterval(function () {
    checkWatchLoginPending(false);
  }, 4500);
}

function stopWatchLoginPoller() {
  if (_wlLiteTimer) {
    clearInterval(_wlLiteTimer);
    _wlLiteTimer = null;
  }
}

module.exports = {
  toast: toast,
  navPush: navPush,
  getRouterParams: getRouterParams,
  readRouteParams: readRouteParams,
  navBack: navBack,
  enableSwipeBack: enableSwipeBack,
  setSwipeBack: setSwipeBack,
  setKeepAlive: setKeepAlive,
  openInputMethod: openInputMethod,
  getWatchAndDeviceInfo: getWatchAndDeviceInfo,
  ensureWatchBinding: ensureWatchBinding,
  checkWatchLoginPending: checkWatchLoginPending,
  startWatchLoginPoller: startWatchLoginPoller,
  stopWatchLoginPoller: stopWatchLoginPoller
};
