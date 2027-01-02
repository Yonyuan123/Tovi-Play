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
var pkgMod = nativeMod("system.package");
var xtcMod = nativeMod("system.xtc");
var inputMod = nativeMod("system.input");
var requestMod = nativeMod("system.request");
var mediaMod = nativeMod("system.media");
var fileMod = nativeMod("system.file");
var fetchMod = nativeMod("system.fetch");
var TS_REF = toviRequire("themeStyles");
var cache = toviRequire("cache");
var api = toviRequire("api");
var perf = toviRequire("perfGuard");
var rpkInst = toviRequire("rpkInstaller");

var _themeListenerAdded = false;
var _bootDiagSent = false;
var _watchRegSynced = false;
var _s3NativeRejected = false;
var _activeDlCount = 0;
var _cachedCaps = null;
var _runtimeUnsupportedTypes = {};
var _navStash = {};

function setSwipeBack(enabled) {
  if (!xtcMod || !xtcMod.setPage) return;
  try {
    xtcMod.setPage({
      rightMoveQuit: !!enabled,
      success: function () {},
      fail: function () {}
    });
  } catch (e) {}
}

function enableSwipeBack() {
  setSwipeBack(true);
}

function isDownloading() {
  return _activeDlCount > 0;
}

function setKeepAlive(on, tag) {
  var k = String(tag || "bridge");
  if (perf && perf.acquireWakeLock && perf.releaseWakeLock) {
    if (on) perf.acquireWakeLock(k, 150000);
    else perf.releaseWakeLock(k);
    return;
  }
  if (!xtcMod) return;
  var flag = !!on;
  if (xtcMod.setAliveWhenScreenOff) {
    try {
      xtcMod.setAliveWhenScreenOff({
        aliveWhenScreenOff: flag,
        isAlive: flag,
        success: function () {},
        fail: function () {}
      });
    } catch (e) {}
  }
}

function acquireDlLock() {
  if (_activeDlCount > 0) return false;
  _activeDlCount = 1;
  // Official com.xtc.theme parity: native C++ downloadThemeRes runs independently when screen turns off;
  // do NOT hold JS screen-off wake-lock during native theme download (saves substantial battery!).
  return true;
}

function releaseDlLock() {
  if (_activeDlCount > 0) {
    _activeDlCount = 0;
  }
}

function ensureThemeListener(modelName) {
  if (_themeListenerAdded) return;
  if (!xtcMod || !xtcMod.addThemeListener) return;
  var m = String(modelName || "").toUpperCase();
  if (m && ["ND10", "ND10-C", "ND02", "ND02-SN", "ND06D", "ND06A"].indexOf(m) === -1) return;
  _themeListenerAdded = true;
  try {
    xtcMod.addThemeListener({
      callback: function () {},
      success: function () {},
      fail: function () { _themeListenerAdded = false; }
    });
  } catch (e) { _themeListenerAdded = false; }
}

function removeThemeListener() {
  if (!_themeListenerAdded) return;
  _themeListenerAdded = false;
  if (xtcMod && xtcMod.removeThemeListener) {
    try { xtcMod.removeThemeListener(); } catch (e) {}
  }
}

function toast(msg) {
  if (promptMod && promptMod.showToast) {
    promptMod.showToast({ message: String(msg || "") });
  }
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

function _isGloballySuspended() {
  try {
    var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
    return !!(g && g.__toviSuspension && g.__toviSuspension.sanctionId);
  } catch (e) { return false; }
}

function navPush(uri, params) {
  if (!router || !router.push) return;
  var clean = String(uri || "").replace(/^\/+/, "").replace(/^pages\//, "");
  if (_isGloballySuspended() && clean !== "suspended") {
    try { if (router.clear) router.clear(); } catch (ec) {}
    if (router.replace) router.replace({ uri: "suspended", params: {} });
    else router.push({ uri: "suspended", params: {} });
    return;
  }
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

function navReplace(uri, params) {
  var clean = String(uri || "").replace(/^\/+/, "").replace(/^pages\//, "");
  if (_isGloballySuspended() && clean !== "suspended") {
    clean = "suspended";
    params = {};
  }
  var copy = {};
  if (params && typeof params === "object") {
    for (var k in params) {
      if (Object.prototype.hasOwnProperty.call(params, k)) copy[k] = params[k];
    }
  }
  _navStash[clean] = copy;
  try { _globalStashBox()[clean] = copy; } catch (e0) {}
  if (router && router.replace) {
    router.replace({ uri: clean, params: copy });
  } else if (router && router.push) {
    router.push({ uri: clean, params: copy });
  }
}

function getRouterParams() {
  if (!router || !router.getParams) return {};
  try {
    return router.getParams() || {};
  } catch (e) {
    return {};
  }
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
    // Merge all keys from globalStash -> stash -> vm primitive props -> vm.$params -> router.getParams -> params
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
  if (pageKey && _navStash[pageKey]) {
    delete _navStash[pageKey];
  }
  try { if (pageKey && _globalStashBox()[pageKey]) delete _globalStashBox()[pageKey]; } catch (e1) {}
  return out;
}

function navBack() {
  if (router && router.back) {
    router.back();
  }
}

function getWatchAndDeviceInfo(cb) {
  var info = {
    model: "W317",
    firmware: "",
    watchId: "",
    screenWidth: 240,
    screenHeight: 240,
    hasXtc: !!xtcMod
  };
  var pending = 2;
  var finished = false;
  var guard = setTimeout(function () {
    if (finished) return;
    finished = true;
    cb(info);
  }, 1500);
  function done() {
    if (finished) return;
    pending -= 1;
    if (pending <= 0) {
      finished = true;
      clearTimeout(guard);
      cb(info);
    }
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
  } else {
    done();
  }
  if (deviceMod && deviceMod.getInfo) {
    try {
      deviceMod.getInfo({
        success: function (res) {
          if (res) {
            if (res.model && info.model === "W317") info.model = String(res.model);
            if (res.screenWidth) info.screenWidth = Number(res.screenWidth) || 240;
            if (res.screenHeight) info.screenHeight = Number(res.screenHeight) || 240;
            if (info.screenWidth > 0 && info.screenHeight > 0) {
              cache.setPref("tovi_screen_res", info.screenWidth + "x" + info.screenHeight);
            }
          }
          done();
        },
        fail: function () { done(); }
      });
    } catch (e) { done(); }
  } else {
    done();
  }
}

function normalizeThemeLists(raw) {
  var d = raw && raw.data ? raw.data : (raw || {});
  var flat = [];
  var byKey = {};
  var byName = {};
  var seen = {};
  var keyTypeGuess = {
    frameSysList: 3,
    voiceSysList: 4,
    themeSysVoList: 9,
    tsDialList: 9,
    dialVoList: 9,
    dialList: 9,
    iconVoList: 10,
    tsIconList: 10,
    iconList: 10,
    tsHeadFrameList: 8,
    headFrameList: 8,
    headFrameVoList: 8,
    tsBubbleList: 7,
    bubbleVoList: 7,
    bubbleList: 7,
    wallpaperVoList: 15,
    wallpaperList: 15,
    tsWallpaperList: 15,
    tsFontList: 19,
    fontVoList: 19,
    fontList: 18,
    tsChargeList: 17,
    chargeVoList: 17,
    chargeList: 17,
    watchThemeList: 13,
    storeThemeList: 14
  };
  var skipKeys = {
    customList: 1,
    photoList: 1,
    downloadingResList: 1
  };
  var builtInKeys = {
    themeSysVoList: 1,
    watchThemeList: 1,
    storeThemeList: 1,
    iconVoList: 1,
    fontList: 1,
    frameSysList: 1,
    voiceSysList: 1
  };
  var k;
  var flatIdxByKey = {};
  for (k in d) {
    if (!Object.prototype.hasOwnProperty.call(d, k)) continue;
    if (skipKeys[k]) continue;
    var arr = d[k];
    if (arr && typeof arr.length === "number") {
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it) continue;
        var rid = String(it.resourceId || it.resKey || it.sourceId || it.id || "");
        if (!rid || rid === "self-set-photo") continue;
        var t = Number(it.type || keyTypeGuess[k] || 9);
        var rname = String(it.name || it.resName || rid);
        var used = Number(it.isUse !== undefined ? it.isUse : (it.use !== undefined ? it.use : 0));
        var stateKey = String(t) + ":" + rid;
        var isBuiltIn = !!(builtInKeys[k] || (k && k.indexOf("Sys") !== -1));
        if (!seen[stateKey] || used === 1) {
          byKey[stateKey] = used;
          if (rname) {
            byName[String(t) + ":" + rname] = used;
            byName[String(t) + ":" + rname.toLowerCase()] = used;
          }
          var entryObj = {
            type: t,
            resourceId: rid,
            name: rname,
            isUse: used,
            listKey: k,
            isBuiltIn: isBuiltIn,
            deletable: !isBuiltIn,
            url: it.url ? String(it.url) : ""
          };
          if (seen[stateKey] && flatIdxByKey[stateKey] !== undefined) {
            flat[flatIdxByKey[stateKey]] = entryObj;
          } else {
            seen[stateKey] = true;
            flatIdxByKey[stateKey] = flat.length;
            flat.push(entryObj);
          }
        }
      }
    }
  }
  return { raw: d, flat: flat, byKey: byKey, byName: byName };
}

function getThemeState(cb) {
  if (!xtcMod || !xtcMod.getTheme) {
    cb(false, { raw: {}, flat: [], byKey: {}, byName: {} });
    return;
  }
  var settled = false;
  var guard = setTimeout(function () {
    if (settled) return;
    settled = true;
    cb(false, { raw: {}, flat: [], byKey: {}, byName: {} });
  }, 1800);
  function finish(ok, st) {
    if (settled) return;
    settled = true;
    clearTimeout(guard);
    cb(ok, st);
  }
  try {
    xtcMod.getTheme({
      success: function (res) {
        finish(true, normalizeThemeLists(res));
      },
      fail: function () {
        finish(false, { raw: {}, flat: [], byKey: {}, byName: {} });
      }
    });
  } catch (e) {
    finish(false, { raw: {}, flat: [], byKey: {}, byName: {} });
  }
}

function _typeGroupKey(k) {
  var idx = String(k || "").indexOf(":");
  var t = idx >= 0 ? String(k).slice(0, idx) : String(k || "");
  return (t === "18" || t === "19") ? "font" : t;
}

var _deletedTombstones = {}; // "rt:rk" -> ts (15s anti-bounce guard against stale delayed RTOS snapshots)

function getMergedState(cb) {
  getThemeState(function (ok, state) {
    var byKey = {};
    var sysActiveGroup = {};
    var sysHasGroup = {};
    var nowTs = Date.now();
    var k, g;
    for (k in state.byKey) {
      if (Object.prototype.hasOwnProperty.call(state.byKey, k)) {
        if (_deletedTombstones[k] && (nowTs - _deletedTombstones[k]) < 15000) continue;
        var sv = Number(state.byKey[k] || 0);
        g = _typeGroupKey(k);
        sysHasGroup[g] = true;
        if (sv === 1) {
          if (sysActiveGroup[g]) {
            // Guard against firmware reporting two active items in same group (e.g., deleted ghost font)
            byKey[k] = 0;
          } else {
            sysActiveGroup[g] = true;
            byKey[k] = 1;
          }
        } else {
          byKey[k] = sv;
        }
      }
    }
    cache.readLocalInst(function (lok, lmap) {
      if (lok && lmap) {
        for (k in lmap) {
          if (Object.prototype.hasOwnProperty.call(lmap, k)) {
            if (byKey[k] === undefined && lmap[k]) {
              g = _typeGroupKey(k);
              // If firmware returned a live getTheme() list and item is absent, it was deleted — never resurrect ghost entries!
              if (ok && (sysHasGroup[g] || (state.flat && state.flat.length > 0 && k.indexOf("15:") !== 0))) continue;
              var lv = Number(lmap[k].isUse || 0);
              if (lv === 1 && sysActiveGroup[g]) lv = 0;
              if (lv === 1) sysActiveGroup[g] = true;
              byKey[k] = lv;
            }
          }
        }
      }
      cb(ok, {
        raw: state.raw,
        flat: state.flat,
        byKey: byKey,
        byName: state.byName
      });
    });
  });
}

function lookupStateForItem(state, item) {
  if (!state || !item) return -1;
  var rtype = Number(item.resType || 9);
  var rkey = String(item.resKey || "");
  if (rkey) {
    var k = String(rtype) + ":" + rkey;
    if (state.byKey && state.byKey[k] !== undefined) return Number(state.byKey[k]);
    // Never fall back to byName when item has an explicit resKey (prevents cross-ID ghost match after deletion!)
    return -1;
  }
  if (item.name && state.byName) {
    var n1 = String(rtype) + ":" + String(item.name);
    var n2 = String(rtype) + ":" + String(item.name).toLowerCase();
    if (state.byName[n1] !== undefined) return Number(state.byName[n1]);
    if (state.byName[n2] !== undefined) return Number(state.byName[n2]);
  }
  return -1;
}

function getRawThemeSummary(cb) {
  getThemeState(function (ok, state) {
    if (!ok) {
      cb(false, "getTheme接口失败");
      return;
    }
    var parts = [];
    var d = state.raw || {};
    var k;
    for (k in d) {
      if (Object.prototype.hasOwnProperty.call(d, k)) {
        var v = d[k];
        if (v && typeof v.length === "number") {
          parts.push(k + ":" + v.length);
        }
      }
    }
    cb(true, parts.length > 0 ? parts.join(" ") : "空列表(flat=" + state.flat.length + ")");
  });
}

var _shHttp80Blocked = false;

function downloadAndMaybeApply(item, autoApply, onProgress, cb) {
  if (typeof onProgress === "function" && cb === undefined) {
    cb = onProgress;
    onProgress = null;
  }
  function notifyProg(pct, stage) {
    if (onProgress) {
      try { onProgress(pct, stage); } catch (e) {}
    }
  }
  if (!xtcMod || !xtcMod.downloadThemeRes) {
    cb(false, -99, "当前环境不支持 system.xtc");
    return { cancel: function () {} };
  }
  var url = String(item.resUrl || "");
  var fallbackUrl = String(item.resUrlFallback || "");
  if (fallbackUrl.length >= 256) fallbackUrl = "";
  if (_shHttp80Blocked && url.indexOf("http://") === 0 && fallbackUrl) {
    url = fallbackUrl;
    fallbackUrl = "";
  }
  var activeUrl = url;
  var retriedHttp80 = false;
  var retriedFallback = false;
  var key = String(item.resKey || item.id || "").slice(0, 32);
  var rname = String(item.name || "Tovi").slice(0, 48);
  var rtype = Number(item.resType || 9);

  if (rtype === 17) {
    cb(false, -99, "当前机型固件不支持充电特效(17)");
    return { cancel: function () {} };
  }
  if (!/^\d+$/.test(key)) {
    cb(false, -96, "resKey须为纯数字:" + key);
    return { cancel: function () {} };
  }
  if (!url || url.length >= 256) {
    cb(false, -98, "下载地址无效或超255B");
    return { cancel: function () {} };
  }

  var cancelled = false;
  var settled = false;
  var switchedToAlbum = false;
  var lockOwned = false;
  var fallbackHandle = null;
  var progTimer = null;
  var unzipTimer = null;
  var retryTimer = null;
  var timeoutTimer = null;

  function dropLock() {
    if (lockOwned) {
      lockOwned = false;
      releaseDlLock();
    }
  }

  function clearAllTimers() {
    if (progTimer) { clearTimeout(progTimer); progTimer = null; }
    if (unzipTimer) { clearTimeout(unzipTimer); unzipTimer = null; }
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    if (timeoutTimer) { clearTimeout(timeoutTimer); timeoutTimer = null; }
  }

  function finishOnce(ok, st, msg) {
    if (settled || cancelled) return;
    settled = true;
    clearAllTimers();
    dropLock();
    cb(ok, st, msg);
  }

  if (!acquireDlLock()) {
    cb(false, -92, "已有资源正在下载，请稍候");
    return { cancel: function () {} };
  }
  lockOwned = true;

  function switchToAlbumFallback(reason) {
    if (cancelled || settled || switchedToAlbum) return false;
    if (!autoApply || !item.albumImgUrl) return false;
    switchedToAlbum = true;
    clearAllTimers();
    api.reportDiag("dl_fallback_alb", { rt: rtype, rk: key, why: reason });
    notifyProg(20, "原生受限,切换HTTPS直装...");
    fallbackHandle = _downloadToAlbumCore(item, onProgress, function (fok, fst, fmsg) {
      finishOnce(fok, fst, fmsg);
    }, { openTarget: rtype === 15 ? "wallpaper" : "dial" });
    return true;
  }

  // Restored proven v5.7.8 smooth progress & zero-interference native download scheduler
  var startTs = Date.now();
  var estMs = Math.min(12000, Math.max(1800, Number(item.sizeKb || 120) * 5));
  var curPct = 8;
  notifyProg(curPct, "连接云端下载...");
  function tickProg() {
    if (cancelled || settled || switchedToAlbum) return;
    var el = Date.now() - startTs;
    var target = Math.min(86, Math.floor(8 + (el / estMs) * 78));
    if (target > curPct) {
      curPct = target;
      notifyProg(curPct, "下载中 " + curPct + "%");
    }
    progTimer = setTimeout(tickProg, 600);
  }
  progTimer = setTimeout(tickProg, 600);

  var dlTimeoutMs = Number(item.sizeKb || 0) > 1500 ? 180000 : 90000;
  function resetDlTimeout() {
    if (timeoutTimer) { clearTimeout(timeoutTimer); timeoutTimer = null; }
    timeoutTimer = setTimeout(function () {
      if (cancelled || settled || switchedToAlbum) return;
      api.reportDiag("dl_timeout", { rt: rtype, rk: key, url: activeUrl, ms: Date.now() - startTs, fbTried: retriedFallback });
      getThemeState(function (tokCheck, stCheck) {
        if (cancelled || settled || switchedToAlbum) return;
        var stNow = (tokCheck && stCheck) ? lookupStateForItem(stCheck, item) : -1;
        if (stNow === 0 || stNow === 1) {
          cache.markLocalInst(rtype, key, stNow, rname);
          if (autoApply && xtcMod && xtcMod.setTheme && stNow === 0) {
            notifyProg(94, "后台已下完,正在应用...");
            xtcMod.setTheme({
              type: rtype,
              use: 1,
              resourceId: key,
              success: function () {
                cache.markLocalInst(rtype, key, 1, rname);
                notifyProg(100, "已安装并启用");
                finishOnce(true, 1, "已安装并启用(后台完成)");
              },
              fail: function () {
                notifyProg(100, "已下载(请点启用)");
                finishOnce(true, 1, "后台已下载完成,请点启用");
              }
            });
            return;
          }
          notifyProg(100, "已下载完成");
          finishOnce(true, 1, "已在后台下载完成");
          return;
        }
        if (fallbackUrl && !retriedFallback) {
          retriedFallback = true;
          retriedHttp80 = false;
          activeUrl = fallbackUrl;
          api.reportDiag("dl_timeout_fb", { rt: rtype, rk: key, url: activeUrl });
          notifyProg(Math.max(curPct, 25), "主源超时,切备用源重试...");
          startNativeDownload();
          return;
        }
        if (switchToAlbumFallback("timeout")) return;
        var toMsg = item.albumImgUrl ? "原生通道超时,请点相册直装" : "下载超时,请检查网络或重启手表后重试";
        finishOnce(false, -95, toMsg);
      });
    }, dlTimeoutMs);
  }
  resetDlTimeout();

  ensureThemeListener((_cachedCaps && _cachedCaps.model) || "");
  api.reportDiag("dl_start", { rt: rtype, rk: key, url: activeUrl, ver: 587, hasDl: !!(xtcMod && xtcMod.downloadThemeRes) });

  function startNativeDownload() {
    if (cancelled || settled || switchedToAlbum) return;
    resetDlTimeout();
    try {
      var mUp = String((_cachedCaps && _cachedCaps.model) || "").toUpperCase();
      var isModernIconModel = (mUp.indexOf("ND02") === 0 || mUp.indexOf("ND06") === 0 || mUp.indexOf("W2302") === 0 || mUp.indexOf("W2406") === 0);
      var dlVerCode = (rtype === 10 && !isModernIconModel) ? 1 : 4;
      xtcMod.downloadThemeRes({
        resType: rtype,
        resKey: key,
        resUrl: activeUrl,
        resName: rname,
        versionCode: dlVerCode,
        resGlobalId: key,
        success: function (res) {
          if (cancelled || settled || switchedToAlbum) return;
          var st = res && res.status !== undefined ? Number(res.status) : -999;
          var elapsed = Date.now() - startTs;
          var canDowngradeHttp = (activeUrl.indexOf("https://") === 0) &&
            (activeUrl.indexOf("?") < 0) &&
            (activeUrl.indexOf(":8452/") < 0) &&
            (activeUrl.indexOf(":8445/") < 0) &&
            (activeUrl.indexOf(":443/") < 0);
          if (st === 0 && !retriedHttp80 && canDowngradeHttp) {
            retriedHttp80 = true;
            activeUrl = "http://" + activeUrl.slice(8);
            api.reportDiag("dl_retry_http80", { rt: rtype, rk: key, url: activeUrl, st: st });
            notifyProg(Math.max(curPct, 18), "切换HTTP高速重试...");
            startNativeDownload();
            return;
          }
          if (st !== 1 && st !== -8 && fallbackUrl && !retriedFallback) {
            if (st === 0 && activeUrl.indexOf("http://") === 0) _shHttp80Blocked = true;
            retriedFallback = true;
            retriedHttp80 = false;
            activeUrl = fallbackUrl;
            api.reportDiag("dl_retry_fb", { rt: rtype, rk: key, url: activeUrl, st: st });
            notifyProg(Math.max(curPct, 22), "切换备用443高速源...");
            startNativeDownload();
            return;
          }
          if (progTimer) { clearTimeout(progTimer); progTimer = null; }
          api.reportDiag("dl_ok", { rt: rtype, rk: key, st: st, raw: res, ms: elapsed });
          if (st === 1) {
            cache.markLocalInst(rtype, key, 0, rname);
            if (!autoApply || !xtcMod.setTheme) {
              notifyProg(100, "下载完成");
              finishOnce(true, st, "下载完成(" + elapsed + "ms)");
              return;
            }
            // Wait for firmware background thread XTC_TS_RESUNZIP_T to finish unzipping
            var unzipDelay = rtype === 19 ? 2200 : (rtype === 10 ? 2800 : 1800);
            notifyProg(90, "解压注册中...");
            unzipTimer = setTimeout(function () {
              if (cancelled) return;
              notifyProg(95, "正在应用到手表...");
              xtcMod.setTheme({
                type: rtype,
                use: 1,
                resourceId: key,
                success: function () {
                  api.reportDiag("set_res", { rt: rtype, rk: key, ok: 1 });
                  cache.markLocalInst(rtype, key, 1, rname);
                  notifyProg(100, "已安装并启用");
                  finishOnce(true, st, "已安装并应用(" + elapsed + "ms)");
                },
                fail: function (err1) {
                  if (cancelled) return;
                  api.reportDiag("set_res", { rt: rtype, rk: key, ok: 0, retry: 0, err: String(err1 || "") });
                  notifyProg(94, "等待注册重试...");
                  retryTimer = setTimeout(function () {
                    if (cancelled) return;
                    xtcMod.setTheme({
                      type: rtype,
                      use: 1,
                      resourceId: key,
                      success: function () {
                        api.reportDiag("set_res", { rt: rtype, rk: key, ok: 1, retry: 1 });
                        cache.markLocalInst(rtype, key, 1, rname);
                        notifyProg(100, "已安装并启用");
                        finishOnce(true, st, "已安装并应用(" + elapsed + "ms)");
                      },
                      fail: function (err2) {
                        api.reportDiag("set_res", { rt: rtype, rk: key, ok: 0, retry: 1, err: String(err2 || "") });
                        notifyProg(100, "已下载(请点启用)");
                        finishOnce(true, st, "已下载,应用返回:" + JSON.stringify(err2 || {}));
                      }
                    });
                  }, 900);
                }
              });
            }, unzipDelay);
          } else if (st === -8) {
            finishOnce(false, st, "手表存储空间不足(-8)");
          } else {
            if (switchToAlbumFallback("st_" + st)) return;
            finishOnce(false, st, "下载受限(st=" + st + ")");
          }
        },
        fail: function (err, code) {
          if (cancelled || settled || switchedToAlbum) return;
          var errCode = Number(code !== undefined ? code : -1);
          if (errCode === 202) {
            _runtimeUnsupportedTypes[String(rtype)] = true;
            _cachedCaps = null;
            api.reportDiag("dl_202_unsup", { rt: rtype, rk: key, err: String(err || "") });
            finishOnce(false, 202, "当前机型固件不支持该类型(" + rtype + ", code=202)");
            return;
          }
          var canDowngradeHttpF = (activeUrl.indexOf("https://") === 0) &&
            (activeUrl.indexOf("?") < 0) &&
            (activeUrl.indexOf(":8452/") < 0) &&
            (activeUrl.indexOf(":8445/") < 0) &&
            (activeUrl.indexOf(":443/") < 0);
          if (!retriedHttp80 && canDowngradeHttpF) {
            retriedHttp80 = true;
            activeUrl = "http://" + activeUrl.slice(8);
            api.reportDiag("dl_retry_http80", { rt: rtype, rk: key, url: activeUrl, code: code });
            notifyProg(Math.max(curPct, 18), "切换HTTP高速重试...");
            startNativeDownload();
            return;
          }
          if (fallbackUrl && !retriedFallback) {
            retriedFallback = true;
            retriedHttp80 = false;
            activeUrl = fallbackUrl;
            api.reportDiag("dl_retry_fb", { rt: rtype, rk: key, url: activeUrl, code: code });
            notifyProg(Math.max(curPct, 22), "切换备用存储源下载...");
            startNativeDownload();
            return;
          }
          api.reportDiag("dl_fail", { rt: rtype, rk: key, code: code, err: String(err || ""), ms: Date.now() - startTs });
          if (switchToAlbumFallback("fail")) return;
          finishOnce(false, Number(code || -1), "下载失败: " + String(err || code || ""));
        }
      });
    } catch (e) {
      finishOnce(false, -97, "异常: " + String(e));
    }
  }

  var listMap = {
    "8": "tsHeadFrameList",
    "9": "tsDialList",
    "10": "tsIconList",
    "15": "wallpaperList",
    "19": "tsFontList"
  };
  getThemeState(function (qok, qstate) {
    if (cancelled || settled || switchedToAlbum) return;
    var lkey = listMap[String(rtype)];
    var arr = (qok && qstate && qstate.raw && lkey) ? qstate.raw[lkey] : null;
    getWatchAndDeviceInfo(function (winfo) {
      if (cancelled || settled || switchedToAlbum) return;
      var mUp = (winfo && winfo.model) ? String(winfo.model).toUpperCase() : "";
      var maxQuota = (mUp.indexOf("ND06D") === 0) ? 2 : 20;
      if (arr && typeof arr.length === "number" && arr.length >= maxQuota) {
        var foundInList = false;
        for (var qi = 0; qi < arr.length; qi++) {
          var qit = arr[qi];
          var qid = String((qit && (qit.resourceId || qit.resKey || qit.id)) || "");
          if (qid === key) { foundInList = true; break; }
        }
        if (!foundInList) {
          api.reportDiag("dl_quota_full", { rt: rtype, rk: key, list: lkey, cnt: arr.length, max: maxQuota });
          finishOnce(false, -94, "该分类已满(" + arr.length + "/" + maxQuota + "),请点「我的」删1个旧项");
          return;
        }
      }
      startNativeDownload();
    });
  });

  return {
    cancel: function () {
      cancelled = true;
      clearAllTimers();
      if (fallbackHandle && fallbackHandle.cancel) {
        fallbackHandle.cancel();
        fallbackHandle = null;
      }
      dropLock();
    }
  };
}

function _downloadToAlbumCore(item, onProgress, cb, dlOpts) {
  if (typeof onProgress === "function" && cb === undefined) {
    cb = onProgress;
    onProgress = null;
  }
  dlOpts = dlOpts || {};
  function notifyProg(pct, stage) {
    if (onProgress) {
      try { onProgress(pct, stage); } catch (e) {}
    }
  }
  if (!item) {
    if (cb) cb(false, -1, "参数无效");
    return { cancel: function () {} };
  }
  var rawImgUrl = String(item.albumImgUrl || item.previewUrl || "");
  var fbImgUrl = String(item.albumImgUrlFallback || item.previewUrlFallback || "");
  var triedFbImg = false;
  if (rawImgUrl.indexOf("https://") !== 0 && rawImgUrl.indexOf("http://") !== 0) {
    if (cb) cb(false, -2, "图片地址无效");
    return { cancel: function () {} };
  }
  // Route PNG/preview/rpk-media URLs through /api/v1/album-jpg so W317 SaveToAlbumImpl ALWAYS
  // gets a strict 240x240 MCU-aligned Baseline YUV 4:2:0 Annex-K JPEG (fixes top-left squish & black tap!)
  var apiOrigin = (cache && cache.DEFAULT_API_BASE) ? cache.DEFAULT_API_BASE : "https://play.tovistudio.top";
  var imgUrl = rawImgUrl;
  var lowU = rawImgUrl.toLowerCase();
  if (lowU.indexOf("/api/v1/album-jpg") < 0 && (lowU.indexOf(".png") >= 0 || lowU.indexOf("/p/") >= 0 || lowU.indexOf("/rpk-media/") >= 0)) {
    imgUrl = apiOrigin + "/api/v1/album-jpg?src=" + encodeURIComponent(rawImgUrl);
    if (!fbImgUrl) fbImgUrl = rawImgUrl;
  }
  var rtype = Number(item.resType || 9);
  var key = String(item.resKey || item.id || "0").slice(0, 32);
  var rname = String(item.name || "Tovi").slice(0, 48);
  var localUri = "internal://cache/tovi_alb_" + key + ".jpg";

  var cancelled = false;
  var settled = false;
  var guardTimer = setTimeout(function () {
    api.reportDiag("alb_timeout", { rt: rtype, rk: key, url: imgUrl });
    finishOnce(false, -95, "HTTPS直装超时(25s)");
  }, 25000);

  function finishOnce(ok, st, msg) {
    if (settled || cancelled) return;
    settled = true;
    if (guardTimer) { clearTimeout(guardTimer); guardTimer = null; }
    if (cb) cb(ok, st, msg);
  }

  api.reportDiag("alb_start", {
    ver: 200,
    rt: rtype,
    rk: key,
    url: imgUrl,
    hasReq: !!(requestMod && requestMod.download),
    hasMedia: !!(mediaMod && mediaMod.saveToAlbum),
    hasXtcAlb: !!(xtcMod && xtcMod.saveToAlbum)
  });

  function saveImageToAlbum(savedUri) {
    if (cancelled || settled) return;
    notifyProg(75, "写入系统相册...");
    var useXtc = !!(xtcMod && xtcMod.saveToAlbum);
    var useMedia = !!(mediaMod && mediaMod.saveToAlbum);
    if (!useXtc && !useMedia) {
      api.reportDiag("alb_save_fail", { rk: key, err: "no_saveToAlbum_api" });
      finishOnce(false, -98, "固件缺少saveToAlbum接口");
      return;
    }
    function doSave(srcLen) {
      if (cancelled || settled) return;
      if (srcLen >= 0 && srcLen < 512) {
        api.reportDiag("alb_save_fail", { rt: rtype, rk: key, srcUri: savedUri, srcLen: srcLen, err: "file_too_small" });
        finishOnce(false, -96, "下载图片无效或为空，请重试");
        return;
      }
      var opts = {
        uri: savedUri,
        type: "image",
        success: function (sr) {
          if (cancelled || settled) return;
          api.reportDiag("alb_save_ok", { rt: rtype, rk: key, srcUri: savedUri, srcLen: srcLen, res: sr || {} });
          cache.markLocalInst(rtype, key, 0, rname);
          if (dlOpts.openDial === false) {
            notifyProg(100, "已保存到系统相册");
            finishOnce(true, 1, "已存入手表系统相册! 可在系统设置/相册壁纸中使用");
          } else {
            var winTarget = dlOpts.openTarget === "wallpaper" ? "wallpaper" : "dial";
            notifyProg(100, "已存相册,正在打开设置...");
            openCustomWin(winTarget);
            finishOnce(true, 1, "已保存到相册! 请在弹出的系统窗口中选择此图应用");
          }
        },
        fail: function (err, code) {
          if (cancelled || settled) return;
          api.reportDiag("alb_save_fail", { rt: rtype, rk: key, srcUri: savedUri, srcLen: srcLen, code: code, err: String(err || "") });
          finishOnce(false, Number(code || -1), "存入相册失败:" + String(err || code || ""));
        }
      };
      try {
        if (useXtc) {
          xtcMod.saveToAlbum(opts);
        } else {
          mediaMod.saveToAlbum(opts);
        }
      } catch (e) {
        api.reportDiag("alb_save_fail", { rt: rtype, rk: key, srcUri: savedUri, srcLen: srcLen, exc: String(e) });
        finishOnce(false, -97, "相册异常:" + String(e));
      }
    }
    if (fileMod && fileMod.get) {
      try {
        fileMod.get({
          uri: savedUri,
          success: function (fi) { doSave(Number((fi && fi.length) || 0)); },
          fail: function () { doSave(-1); }
        });
      } catch (eGet) {
        doSave(-2);
      }
    } else {
      doSave(-1);
    }
  }

  function fallbackFetchDownload() {
    if (cancelled || settled) return;
    if (!fetchMod || !fetchMod.fetch || !fileMod || !fileMod.writeArrayBuffer) {
      finishOnce(false, -96, "缺少HTTPS下载/写文件接口");
      return;
    }
    notifyProg(35, "HTTPS缓冲下载...");
    try {
      fetchMod.fetch({
        url: imgUrl,
        method: "GET",
        responseType: "arraybuffer",
        success: function (res) {
          if (cancelled || settled) return;
          var code = Number(res && res.code || 200);
          if (code < 200 || code >= 300 || !res || !res.data) {
            if (fbImgUrl && !triedFbImg && fbImgUrl !== imgUrl) {
              triedFbImg = true;
              imgUrl = fbImgUrl;
              notifyProg(25, "切换备用图源下载...");
              fallbackFetchDownload();
              return;
            }
            api.reportDiag("alb_fetch_fail", { rk: key, code: code });
            finishOnce(false, -code, "HTTPS图片拉取失败:" + code);
            return;
          }
          notifyProg(58, "写入本地缓存...");
          fileMod.writeArrayBuffer({
            uri: localUri,
            buffer: res.data,
            success: function () {
              saveImageToAlbum(localUri);
            },
            fail: function (ferr, fcode) {
              api.reportDiag("alb_write_fail", { rk: key, code: fcode, err: String(ferr || "") });
              finishOnce(false, -94, "写缓存失败:" + String(ferr || fcode || ""));
            }
          });
        },
        fail: function (err, code) {
          if (cancelled || settled) return;
          if (fbImgUrl && !triedFbImg && fbImgUrl !== imgUrl) {
            triedFbImg = true;
            imgUrl = fbImgUrl;
            notifyProg(25, "切换备用图源下载...");
            fallbackFetchDownload();
            return;
          }
          api.reportDiag("alb_fetch_fail", { rk: key, code: code, err: String(err || "") });
          finishOnce(false, Number(code || -1), "HTTPS请求失败:" + String(err || code || ""));
        }
      });
    } catch (e) {
      finishOnce(false, -93, "Fetch异常:" + String(e));
    }
  }

  notifyProg(15, "HTTPS下载高清图...");
  if (requestMod && requestMod.download && requestMod.onDownloadComplete) {
    try {
      requestMod.download({
        url: imgUrl,
        filename: localUri,
        description: "Tovi资源",
        success: function (task) {
          if (cancelled || settled) return;
          if (!task || !task.token) {
            fallbackFetchDownload();
            return;
          }
          notifyProg(45, "接收图片数据...");
          requestMod.onDownloadComplete({
            token: task.token,
            success: function (r) {
              if (cancelled || settled) return;
              saveImageToAlbum((r && r.uri) ? String(r.uri) : localUri);
            },
            fail: function (e) {
              api.reportDiag("alb_req_fail", { rk: key, stage: "complete", err: String(e || "") });
              fallbackFetchDownload();
            }
          });
        },
        fail: function (e) {
          api.reportDiag("alb_req_fail", { rk: key, stage: "start", err: String(e || "") });
          fallbackFetchDownload();
        }
      });
    } catch (eReq) {
      fallbackFetchDownload();
    }
  } else {
    fallbackFetchDownload();
  }

  return {
    cancel: function () {
      cancelled = true;
      if (guardTimer) { clearTimeout(guardTimer); guardTimer = null; }
    }
  };
}

function downloadToAlbumAndApply(item, onProgress, cb, dlOpts) {
  if (typeof onProgress === "function" && cb === undefined) {
    cb = onProgress;
    onProgress = null;
  }
  if (!acquireDlLock()) {
    if (cb) cb(false, -92, "已有资源正在下载，请稍候");
    return { cancel: function () {} };
  }
  var lockOwned = true;
  function dropLock() {
    if (lockOwned) {
      lockOwned = false;
      releaseDlLock();
    }
  }
  var h = _downloadToAlbumCore(item, onProgress, function (ok, st, msg) {
    dropLock();
    if (cb) cb(ok, st, msg);
  }, dlOpts);
  return {
    cancel: function () {
      if (h && h.cancel) h.cancel();
      dropLock();
    }
  };
}

function applyTheme(resType, resKey, name, cb) {
  if (typeof name === "function") {
    cb = name;
    name = "";
  }
  if (!xtcMod || !xtcMod.setTheme) {
    if (cb) cb(false, "无 setTheme 接口");
    return;
  }
  var tk = String(Number(resType)) + ":" + String(resKey);
  delete _deletedTombstones[tk];
  try {
    xtcMod.setTheme({
      type: Number(resType),
      use: 1,
      resourceId: String(resKey),
      success: function () {
        if (Number(resType) === 8 && api && api.setHeadframe) {
          // Dual-track sync: automatically sync newly applied store headframe to cloud profile!
          try { api.setHeadframe({ resKey: String(resKey), source: "watch_sync" }, function () {}); } catch (ehf) {}
        }
        cache.markLocalInst(resType, resKey, 1, name || "", function () {
          if (cb) cb(true, "已应用");
        });
      },
      fail: function (e) { if (cb) cb(false, "应用失败:" + String(e || "")); }
    });
  } catch (e) {
    if (cb) cb(false, String(e));
  }
}

// Verified from ND02 V2.9.4 & I31 V3.9.7 firmware binaries:
// XTC stores every ThemeStore category under D:/ThemeStore/<subDir>/<resKey>/
// plus a 1924-byte binary index D:/ThemeStore/<subDir>/<infoFile> (4B ASCII count+ver + 20x96B [64B name + 32B resId])
// and for Fonts (type 19) an additional JSON config D:/ThemeStore/themestore_config.json ({"font": {"<resKey>": {...}}}).
// Firmware SFS_DeleteDirectory fails on nested subdirs (e.g. D:/ThemeStore/Font/<resKey>/<fontName>/), leaving zombie
// folders and config entries behind even after setTheme(use:2) succeeds!
var THEME_DISK_MAP = {
  "19": { sub: "Font", info: "FontInfo.txt", jsonCfg: "D:/ThemeStore/themestore_config.json", isFont: true },
  "9":  { sub: "Dial", info: "DialInfo.txt" },
  "10": { sub: "Icon", info: "IconInfo.txt" },
  "8":  { sub: "HeadFrame", info: "HeadFrameInfo.txt" },
  "15": { sub: "WallPaper", info: "WallPaperInfo.txt" },
  "7":  { sub: "Bubble", info: "BubbleInfo.txt" }
};

function _rmdirDeep(dirUri, depth, done) {
  if (!fileMod || !dirUri || depth > 5) { done(false); return; }
  function tryRemoveDir() {
    if (!fileMod.rmdir) { done(false); return; }
    try {
      fileMod.rmdir({
        uri: dirUri,
        recursive: true,
        success: function () { done(true); },
        fail: function () {
          try {
            fileMod.rmdir({
              uri: dirUri,
              success: function () { done(true); },
              fail: function () { done(false); }
            });
          } catch (e2) { done(false); }
        }
      });
    } catch (e) { done(false); }
  }
  if (!fileMod.list) {
    tryRemoveDir();
    return;
  }
  try {
    fileMod.list({
      uri: dirUri,
      success: function (res) {
        var list = (res && res.fileList) ? res.fileList : [];
        if (!list.length) {
          tryRemoveDir();
          return;
        }
        var idx = 0;
        function nextItem() {
          if (idx >= list.length) {
            tryRemoveDir();
            return;
          }
          var entry = list[idx++];
          var childUri = (entry && entry.uri) ? String(entry.uri) : "";
          if (!childUri) { nextItem(); return; }
          var isDir = (entry.type === "dir" || entry.type === "directory" || entry.isDir === true);
          if (isDir) {
            _rmdirDeep(childUri, depth + 1, function () { nextItem(); });
            return;
          }
          if (fileMod.delete) {
            try {
              fileMod.delete({
                uri: childUri,
                success: function () { nextItem(); },
                fail: function () {
                  // Some firmwares don't set entry.type="dir"; try _rmdirDeep if file.delete fails!
                  _rmdirDeep(childUri, depth + 1, function () { nextItem(); });
                }
              });
            } catch (e3) {
              _rmdirDeep(childUri, depth + 1, function () { nextItem(); });
            }
          } else {
            nextItem();
          }
        }
        nextItem();
      },
      fail: function () { tryRemoveDir(); }
    });
  } catch (e4) { tryRemoveDir(); }
}

function _pruneInfoTxt(infoUri, resKey, done) {
  if (!fileMod || !fileMod.readArrayBuffer || !fileMod.writeArrayBuffer || !infoUri || !resKey) {
    done(false, false);
    return;
  }
  try {
    fileMod.readArrayBuffer({
      uri: infoUri,
      position: 0,
      length: 1924,
      success: function (res) {
        var raw = res && res.buffer ? (res.buffer instanceof Uint8Array ? res.buffer : new Uint8Array(res.buffer)) : null;
        if (!raw || raw.length !== 1924) { done(false, false); return; }
        // Validate 4-byte ASCII digits header: NN (count 00..20) + VV (version)
        var d0 = raw[0] - 48, d1 = raw[1] - 48, d2 = raw[2] - 48, d3 = raw[3] - 48;
        if (d0 < 0 || d0 > 9 || d1 < 0 || d1 > 9 || d2 < 0 || d2 > 9 || d3 < 0 || d3 > 9) {
          done(false, false);
          return;
        }
        var cnt = Math.min(20, d0 * 10 + d1);
        var keptSlots = [];
        var found = false;
        var i, off, j, rid;
        for (i = 0; i < cnt; i++) {
          off = 4 + i * 96;
          rid = "";
          for (j = 64; j < 96; j++) {
            if (raw[off + j] === 0) break;
            rid += String.fromCharCode(raw[off + j]);
          }
          if (rid === String(resKey)) {
            found = true;
          } else {
            keptSlots.push(off);
          }
        }
        if (!found) { done(false, false); return; }
        var out = new Uint8Array(1924);
        var newCnt = keptSlots.length;
        out[0] = 48 + Math.floor(newCnt / 10);
        out[1] = 48 + (newCnt % 10);
        out[2] = raw[2];
        out[3] = raw[3];
        for (i = 0; i < newCnt; i++) {
          var srcOff = keptSlots[i];
          var dstOff = 4 + i * 96;
          for (j = 0; j < 96; j++) out[dstOff + j] = raw[srcOff + j];
        }
        fileMod.writeArrayBuffer({
          uri: infoUri,
          buffer: out,
          success: function () { done(true, true); },
          fail: function () { done(true, false); }
        });
      },
      fail: function () { done(false, false); }
    });
  } catch (e) { done(false, false); }
}

function _pruneFontJsonConfig(cfgUri, resKey, fontName, done) {
  if (typeof fontName === "function") { done = fontName; fontName = ""; }
  if (!fileMod || !fileMod.readText || !fileMod.writeText || !cfgUri || !resKey) {
    done(false, false);
    return;
  }
  var rkStr = String(resKey);
  var fnStr = String(fontName || "").toLowerCase();
  try {
    fileMod.readText({
      uri: cfgUri,
      success: function (res) {
        var txt = (res && res.text) ? String(res.text) : "";
        if (!txt || txt.charAt(0) !== "{") { done(false, false); return; }
        var obj = null;
        try { obj = JSON.parse(txt); } catch (ep) { obj = null; }
        if (!obj || !obj.font || typeof obj.font !== "object") {
          done(false, false);
          return;
        }
        var hitKeys = [];
        var wasUsed = false;
        var k, ent;
        for (k in obj.font) {
          if (!Object.prototype.hasOwnProperty.call(obj.font, k)) continue;
          if (k === "NotoSans") continue;
          ent = obj.font[k] || {};
          var match = (k === rkStr) || (fnStr && k.toLowerCase() === fnStr) ||
            (String(ent.id || ent.resourceId || ent.resKey || "") === rkStr) ||
            (String(ent.path || ent.dir || ent.file || "").indexOf(rkStr) >= 0);
          if (match) {
            hitKeys.push(k);
            if (Number(ent.is_used || 0) === 1) wasUsed = true;
          }
        }
        if (!hitKeys.length) {
          done(false, false);
          return;
        }
        for (var hi = 0; hi < hitKeys.length; hi++) delete obj.font[hitKeys[hi]];
        var anyUsed = false;
        for (k in obj.font) {
          if (Object.prototype.hasOwnProperty.call(obj.font, k) && obj.font[k] && Number(obj.font[k].is_used || 0) === 1) {
            anyUsed = true;
            break;
          }
        }
        if ((wasUsed || !anyUsed) && obj.font.NotoSans) {
          obj.font.NotoSans.is_used = 1;
        }
        fileMod.writeText({
          uri: cfgUri,
          text: JSON.stringify(obj),
          success: function () { done(true, true); },
          fail: function () { done(true, false); }
        });
      },
      fail: function () { done(false, false); }
    });
  } catch (e) { done(false, false); }
}

function _cleanupThemeDiskResiduals(rt, rk, fontName, done) {
  if (typeof fontName === "function") { done = fontName; fontName = ""; }
  var meta = THEME_DISK_MAP[String(rt)];
  if (!meta || !fileMod) {
    done({ dirHad: false, dirCleaned: false, infoHad: false, infoCleaned: false, jsonHad: false, jsonCleaned: false, dirStillExists: false });
    return;
  }
  var baseDir = "D:/ThemeStore/" + meta.sub;
  var dirUri = baseDir + "/" + String(rk);
  var infoUri = baseDir + "/" + meta.info;
  var out = { dirHad: false, dirCleaned: false, infoHad: false, infoCleaned: false, jsonHad: false, jsonCleaned: false, dirStillExists: false };

  function stepVerifyDir() {
    if (!fileMod.access) { done(out); return; }
    try {
      fileMod.access({
        uri: dirUri,
        success: function () { out.dirStillExists = true; done(out); },
        fail: function () { out.dirStillExists = false; done(out); }
      });
    } catch (e) { done(out); }
  }
  function stepJson() {
    if (!meta.jsonCfg) { stepVerifyDir(); return; }
    _pruneFontJsonConfig(meta.jsonCfg, rk, fontName, function (had, cleaned) {
      out.jsonHad = had;
      out.jsonCleaned = cleaned;
      stepVerifyDir();
    });
  }
  function stepInfo() {
    _pruneInfoTxt(infoUri, rk, function (had, cleaned) {
      out.infoHad = had;
      out.infoCleaned = cleaned;
      stepJson();
    });
  }
  function scanAltFolders() {
    if (!fileMod.list) { stepInfo(); return; }
    var rkLow = String(rk).toLowerCase();
    var fnLow = String(fontName || "").toLowerCase();
    try {
      fileMod.list({
        uri: baseDir,
        success: function (res) {
          var arr = (res && res.fileList) ? res.fileList : [];
          var hits = [];
          for (var i = 0; i < arr.length; i++) {
            var u = String((arr[i] && arr[i].uri) || "").replace(/\/+$/, "");
            var bn = (u.split("/").pop() || "").toLowerCase();
            if (!bn || bn.slice(-4) === ".txt") continue;
            if (bn === rkLow || (fnLow && bn === fnLow)) hits.push(u);
          }
          if (!hits.length) { stepInfo(); return; }
          out.dirHad = true;
          var idx = 0;
          function rmNext() {
            if (idx >= hits.length) { stepInfo(); return; }
            _rmdirDeep(hits[idx++], 0, function (okRm) {
              if (okRm) out.dirCleaned = true;
              rmNext();
            });
          }
          rmNext();
        },
        fail: function () { stepInfo(); }
      });
    } catch (e1) { stepInfo(); }
  }
  if (fileMod.access) {
    try {
      fileMod.access({
        uri: dirUri,
        success: function () {
          out.dirHad = true;
          _rmdirDeep(dirUri, 0, function (okRm) {
            out.dirCleaned = !!okRm;
            stepInfo();
          });
        },
        fail: function () { scanAltFolders(); }
      });
    } catch (e0) { scanAltFolders(); }
  } else {
    scanAltFolders();
  }
}

function deleteTheme(resType, resKey, cb, itemName) {
  if (!xtcMod || !xtcMod.setTheme) {
    if (cb) cb(false, "无 setTheme 接口");
    return;
  }
  var rt = Number(resType);
  var rk = String(resKey);
  var iName = String(itemName || "");
  var restoreKind = (rt === 18 || rt === 19) ? "font" : (rt === 9 ? "dial" : (rt === 10 ? "icon" : ""));

  function finishDeleteCheck(wasActive, nativeOk, nativeErr) {
    _cleanupThemeDiskResiduals(rt, rk, iName, function (disk) {
      setTimeout(function () {
        getThemeState(function (ok, st) {
          var stillInSys = false;
          if (ok && st && st.flat) {
            for (var i = 0; i < st.flat.length; i++) {
              var f = st.flat[i];
              if (Number(f.type) === rt && String(f.resourceId) === rk) {
                stillInSys = true;
                break;
              }
            }
          }
          var diskPatched = !!(disk.dirCleaned || disk.infoCleaned || disk.jsonCleaned);
          api.reportDiag("del_res_audit", {
            rt: rt, rk: rk, wasAct: wasActive ? 1 : 0, natOk: nativeOk ? 1 : 0,
            stillSys: stillInSys ? 1 : 0, dirHad: disk.dirHad ? 1 : 0, dirRm: disk.dirCleaned ? 1 : 0,
            dirLeft: disk.dirStillExists ? 1 : 0, infoRm: disk.infoCleaned ? 1 : 0, jsonRm: disk.jsonCleaned ? 1 : 0
          });
          if (!stillInSys && !disk.dirStillExists) {
            _deletedTombstones[String(rt) + ":" + rk] = Date.now();
            cache.removeLocalInst(rt, rk, function () {
              var okMsg = wasActive
                ? (diskPatched ? "已切回默认并彻底清除文件夹与配置" : "已切回系统默认并彻底移除")
                : (diskPatched ? "已彻底清除残留文件夹与配置" : "已彻底清理");
              if (cb) cb(true, okMsg);
            });
            return;
          }
          if (diskPatched && !disk.dirStillExists) {
            _deletedTombstones[String(rt) + ":" + rk] = Date.now();
            cache.removeLocalInst(rt, rk, function () {
              if (cb) cb(true, "已彻底清除文件夹与配置，重启手表后系统列表完全生效");
            });
            return;
          }
          if (!nativeOk) {
            if (cb) cb(false, "删除失败(" + String(nativeErr || "固件拒绝") + ")");
            return;
          }
          if (cb) cb(false, "系统预设或受保护目录，固件禁止彻底删除");
        });
      }, 300);
    });
  }

  function doActualDelete(wasActive) {
    try {
      xtcMod.setTheme({
        type: rt,
        use: 2,
        resourceId: rk,
        success: function () {
          setTimeout(function () { finishDeleteCheck(wasActive, true, ""); }, 400);
        },
        fail: function (e) {
          setTimeout(function () { finishDeleteCheck(wasActive, false, String(e || "")); }, 200);
        }
      });
    } catch (e) {
      if (cb) cb(false, String(e));
    }
  }

  getMergedState(function (ok, st) {
    var k = String(rt) + ":" + rk;
    var isActive = !!(st && st.byKey && Number(st.byKey[k]) === 1);
    if (isActive && restoreKind) {
      // Automatically switch back to system default BEFORE deleting an active font/dial/icon!
      restoreDefault(restoreKind, function () {
        setTimeout(function () { doActualDelete(true); }, 420);
      });
      return;
    }
    doActualDelete(false);
  });
}

function openCustomWin(kind) {
  if (!xtcMod || !xtcMod.openCustomThemeWin) {
    toast("固件暂不支持自定义窗口");
    return;
  }
  var rtype = kind === "wallpaper" ? 15 : 9;
  try {
    xtcMod.openCustomThemeWin({ type: rtype });
  } catch (e) {
    try {
      xtcMod.openCustomThemeWin({});
    } catch (e2) {
      toast("打开失败");
    }
  }
}

function getSpaceInfo(cb) {
  if (!pkgMod || !pkgMod.getDeviceUsedSpace) {
    cb(false, { freeKb: 0, totalKb: 0 });
    return;
  }
  try {
    pkgMod.getDeviceUsedSpace({
      success: function (res) {
        var freeB = Number(res && res.freeSpace || 0);
        var totB = Number(res && res.totalSpace || 0);
        cb(true, {
          freeKb: Math.floor(freeB / 1024),
          totalKb: Math.floor(totB / 1024)
        });
      },
      fail: function () { cb(false, { freeKb: 0, totalKb: 0 }); }
    });
  } catch (e) {
    cb(false, { freeKb: 0, totalKb: 0 });
  }
}

function collectXtcKeys() {
  var keys = [];
  if (xtcMod) {
    var k;
    for (k in xtcMod) {
      keys.push(k);
    }
  }
  return keys;
}

function cleanupLegacyProbes(raw, cb) {
  var list = raw && raw.tsDialList;
  var targets = [];
  if (list && typeof list.length === "number" && xtcMod && xtcMod.setTheme) {
    var probeSet = { "9911": 1, "9912": 1, "9913": 1, "9914": 1 };
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var rid = String((it && (it.resourceId || it.resKey || it.id)) || "");
      if (probeSet[rid]) targets.push(rid);
    }
  }
  if (targets.length === 0) {
    if (cb) cb();
    return;
  }
  var deleted = [];
  var idx = 0;
  function next() {
    if (idx >= targets.length) {
      api.reportDiag("clean_probes", { ids: deleted });
      if (cb) cb();
      return;
    }
    var rid = targets[idx++];
    try {
      xtcMod.setTheme({
        type: 9,
        use: 2,
        resourceId: rid,
        success: function () { deleted.push(rid); next(); },
        fail: function () { next(); }
      });
    } catch (e) {
      next();
    }
  }
  next();
}

function openInputMethod(opts, cb) {
  if (typeof opts === "function") {
    cb = opts;
    opts = {};
  }
  opts = opts || {};
  var imeMod = (inputMod && inputMod.openInputMethod) ? inputMod : ((xtcMod && xtcMod.openInputMethod) ? xtcMod : null);
  if (!imeMod) {
    if (cb) cb(false, "", "no_ime_api");
    return;
  }
  try {
    imeMod.openInputMethod({
      inputText: String(opts.inputText || ""),
      confirmText: String(opts.confirmText || "确定"),
      maxLength: Number(opts.maxLength || 32),
      success: function (res) {
        var txt = "";
        if (typeof res === "string") {
          txt = res;
        } else if (res) {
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
      fail: function (err) {
        if (cb) cb(false, "", String(err || "ime_fail"));
      }
    });
  } catch (e) {
    if (cb) cb(false, "", String(e));
  }
}

function isThemeResExist(resType, resKey, cb) {
  if (!xtcMod || !xtcMod.isThemeResExist) {
    if (cb) cb(false, false);
    return;
  }
  try {
    xtcMod.isThemeResExist({
      type: Number(resType || 9),
      resourceId: String(resKey || ""),
      success: function (res) {
        var ex = !!(res && (res.isExist === true || res.isExist === 1 || res.exist === true || res.exist === 1 || res === true));
        if (cb) cb(true, ex);
      },
      fail: function () {
        if (cb) cb(false, false);
      }
    });
  } catch (e) {
    if (cb) cb(false, false);
  }
}

function getSystemEffects(cb) {
  getThemeState(function (ok, state) {
    var d = (state && state.raw) || {};
    var out = [];
    var pairs = [
      { key: "frameSysList", type: 3, defPrefix: "启动动画 " },
      { key: "voiceSysList", type: 4, defPrefix: "启动音效 " }
    ];
    for (var pi = 0; pi < pairs.length; pi++) {
      var arr = d[pairs[pi].key];
      if (arr && typeof arr.length === "number") {
        for (var i = 0; i < arr.length; i++) {
          var it = arr[i];
          if (!it) continue;
          var rid = String(it.resourceId || it.resKey || it.sourceId || it.id || i);
          out.push({
            type: pairs[pi].type,
            resourceId: rid,
            name: String(it.name || it.resName || (pairs[pi].defPrefix + rid)),
            isUse: Number(it.isUse !== undefined ? it.isUse : (it.use !== undefined ? it.use : 0)),
            listKey: pairs[pi].key,
            isSys: true
          });
        }
      }
    }
    if (cb) cb(ok, out);
  });
}

function restoreDefault(kind, cb) {
  if (!xtcMod || !xtcMod.setTheme) {
    if (cb) cb(false, "无 setTheme 接口");
    return;
  }
  if (kind === "dial") {
    getThemeState(function (ok, state) {
      var raw = (state && state.raw) || {};
      var sysArr = raw.themeSysVoList;
      var targetId = "";
      if (sysArr && sysArr.length > 0 && sysArr[0]) {
        targetId = String(sysArr[0].resourceId || sysArr[0].resKey || sysArr[0].id || "");
      }
      if (targetId) {
        try {
          xtcMod.setTheme({
            type: 9,
            use: 1,
            resourceId: targetId,
            success: function () {
              cache.clearTypeUse(9, function () {
                if (cb) cb(true, "已切回系统默认表盘");
              });
            },
            fail: function () {
              xtcMod.setTheme({
                type: 1,
                use: 1,
                resourceId: "",
                success: function () {
                  cache.clearTypeUse(9, function () { if (cb) cb(true, "已恢复系统默认表盘"); });
                },
                fail: function (e2) { if (cb) cb(false, "恢复表盘失败:" + String(e2 || "")); }
              });
            }
          });
        } catch (e) {
          if (cb) cb(false, String(e));
        }
        return;
      }
      try {
        xtcMod.setTheme({
          type: 1,
          use: 1,
          resourceId: "",
          success: function () {
            cache.clearTypeUse(9, function () { if (cb) cb(true, "已恢复默认表盘"); });
          },
          fail: function (e3) { if (cb) cb(false, "恢复表盘失败:" + String(e3 || "")); }
        });
      } catch (e4) {
        if (cb) cb(false, String(e4));
      }
    });
    return;
  }
  getThemeState(function (ok, state) {
    var raw = (state && state.raw) || {};
    var isIcon = kind === "icon";
    var listKey = isIcon ? "iconVoList" : "fontList";
    var defArr = raw[listKey];
    var defId = (defArr && defArr.length > 0 && defArr[0]) ? String(defArr[0].resourceId || defArr[0].resKey || defArr[0].id || "") : "";
    var rtype = isIcon ? (defId ? 10 : 2) : 18;
    var rid = isIcon ? defId : (defId || "NotoSans");
    var clearType = isIcon ? 10 : 19;
    try {
      xtcMod.setTheme({
        type: rtype,
        use: 1,
        resourceId: rid,
        success: function () {
          cache.clearTypeUse(clearType, function () {
            if (cb) cb(true, isIcon ? "已恢复默认图标" : "已恢复默认字体(重启快应用生效)");
          });
        },
        fail: function (e) {
          if (isIcon && rtype !== 2) {
            try {
              xtcMod.setTheme({
                type: 2,
                use: 1,
                resourceId: "",
                success: function () {
                  cache.clearTypeUse(10, function () { if (cb) cb(true, "已恢复默认图标"); });
                },
                fail: function (e2) { if (cb) cb(false, "恢复失败:" + String(e2 || "")); }
              });
            } catch (e3) {
              if (cb) cb(false, "恢复失败:" + String(e3 || ""));
            }
            return;
          }
          if (cb) cb(false, "恢复失败:" + String(e || ""));
        }
      });
    } catch (e) {
      if (cb) cb(false, String(e));
    }
  });
}

function checkPreDownloadGuard(item, cb) {
  var szKb = Number((item && item.sizeKb) || 120);
  var needKb = Math.max(1536, Math.ceil(szKb * 2.2) + 1536);
  var listMap = { "8": "tsHeadFrameList", "9": "tsDialList", "10": "tsIconList", "15": "wallpaperList", "19": "tsFontList" };
  getSpaceInfo(function (sok, sp) {
    var freeKb = (sok && sp && sp.freeKb) ? Number(sp.freeKb) : 0;
    if (sok && freeKb > 0 && freeKb < needKb) {
      cb({ ok: false, warn: "存储余量不足(" + freeKb + "KB, 需" + needKb + "KB防崩溃),请先清理", freeKb: freeKb });
      return;
    }
    var soft = (sok && freeKb > 0 && freeKb < (needKb + 1024)) ? ("剩余空间偏低(" + freeKb + "KB),建议清理") : "";
    if (!item) {
      cb({ ok: true, warn: soft, freeKb: freeKb });
      return;
    }
    getThemeState(function (qok, qstate) {
      getWatchAndDeviceInfo(function (winfo) {
        var mUp = (winfo && winfo.model) ? String(winfo.model).toUpperCase() : "";
        var maxQuota = (mUp.indexOf("ND06D") === 0) ? 2 : 20;
        function checkOneQuota(rt, rk) {
          var lkey = listMap[String(rt)];
          var arr = (qok && qstate && qstate.raw && lkey) ? qstate.raw[lkey] : null;
          var cnt = (arr && typeof arr.length === "number") ? arr.length : 0;
          var exists = false;
          if (arr && cnt > 0) {
            for (var i = 0; i < cnt; i++) {
              var qit = arr[i];
              var qid = String((qit && (qit.resourceId || qit.resKey || qit.id)) || "");
              if (qid === String(rk || "")) { exists = true; break; }
            }
          }
          return { full: (cnt >= maxQuota && !exists), cnt: cnt };
        }
        if (item.isCombo) {
          var pts = item.parts || [];
          for (var pi = 0; pi < pts.length; pi++) {
            var pt = pts[pi];
            if (!pt) continue;
            var pq = checkOneQuota(Number(pt.resType || 9), pt.resKey || "");
            if (pq.full) {
              cb({ ok: false, warn: "套装部件同类已满(" + pq.cnt + "/" + maxQuota + "),请先去「我的」删旧项", freeKb: freeKb, usedCount: pq.cnt, maxQuota: maxQuota });
              return;
            }
          }
          cb({ ok: true, warn: soft, freeKb: freeKb, maxQuota: maxQuota });
          return;
        }
        var rtype = Number(item.resType || 9);
        if (rtype === 15) {
          cb({ ok: true, warn: soft, freeKb: freeKb });
          return;
        }
        var q = checkOneQuota(rtype, item.resKey || "");
        if (q.full) {
          cb({ ok: false, warn: "同类已满(" + q.cnt + "/" + maxQuota + "),请去「我的」删除旧项", freeKb: freeKb, usedCount: q.cnt, maxQuota: maxQuota });
          return;
        }
        cb({ ok: true, warn: soft, freeKb: freeKb, usedCount: q.cnt, maxQuota: maxQuota });
      });
    });
  });
}

function installRpkUpdate(updateInfo, onStatus, cb, explicitMethod) {
  var u1 = (updateInfo && (updateInfo.cosUrl || updateInfo.directUrl)) || "";
  var u2Raw = (updateInfo && (updateInfo.directUrl || updateInfo.cosUrlFallback)) || "";
  var u2 = (u2Raw && u2Raw !== u1) ? u2Raw : "";
  if (!u1) {
    if (cb) cb(false, "安装包地址无效");
    return;
  }
  var isBeta = !!(updateInfo && updateInfo.isBeta);
  var appObj = {
    id: isBeta ? "tovi_self_update_beta" : "tovi_self_update",
    name: "Tovi Play",
    packageName: "com.tovi.themestore",
    versionName: String((updateInfo && updateInfo.versionName) || ""),
    versionCode: Number((updateInfo && updateInfo.versionCode) || 0),
    sizeBytes: Number((updateInfo && updateInfo.sizeBytes) || 0),
    isUpdate: true,
    rpkUrl: u1,
    rpkFallbackUrl: u2 || u1,
    fastS3Url: String((updateInfo && updateInfo.fastS3Url) || "")
  };

  function emit(txt) {
    if (onStatus) {
      try { onStatus(String(txt || "")); } catch (e) {}
    }
  }

  rpkInst.getInstallPrefs(function (prefs) {
    var mid = rpkInst.resolveSelfUpdateMethod(appObj, prefs, explicitMethod);
    var mdef = rpkInst.getMethodDef(mid);
    var tag = "方式" + mid;
    setKeepAlive(true);
    emit("正在使用" + (mdef ? mdef.shortName : tag) + "更新...");

    function onLog(msg) {
      emit("[" + tag + "] " + String(msg || ""));
    }

    function onDone(ok, msg, needReboot) {
      setKeepAlive(false);
      api.reportDiag("app_update_install", {
        ver: TS_REF.APP_VERSION_CODE,
        ok: ok ? 1 : 0,
        method: mid,
        needReboot: needReboot ? 1 : 0,
        url: u1,
        msg: String(msg || "")
      });
      if (ok) {
        var okMsg = needReboot
          ? "新版已直写完成，请长按电源键重启手表生效"
          : "已安装新版，请完全退出应用后重新进入生效";
        if (cb) cb(true, okMsg, !!needReboot);
        return;
      }
      var errText = String(msg || "更新安装失败");
      if (mid === "1" || mid === "2") {
        errText = errText + "（可切换方式3/4免官方接口更新）";
      } else {
        errText = errText + "（可切换其他更新安装方式重试）";
      }
      if (cb) cb(false, errText, false);
    }

    if (mid === "1") {
      rpkInst.installMethod1(appObj, onLog, onDone);
    } else if (mid === "2") {
      rpkInst.installMethod2(appObj, onLog, onDone);
    } else if (mid === "4") {
      rpkInst.installMethod4(appObj, prefs, onLog, onDone);
    } else {
      rpkInst.installMethod3(appObj, prefs, onLog, onDone);
    }
  });
}

function ensureWatchBinding(forceRefresh, cb) {
  if (typeof forceRefresh === "function") {
    cb = forceRefresh;
    forceRefresh = false;
  }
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
          if (!_watchRegSynced) {
            _watchRegSynced = true;
            api.registerWatch({ watchId: wid, model: info.model, firmware: info.firmware }, function (rok, rres) {
              if (rok && rres && rres.watch && rres.watch.token) {
                cache.setPref("tovi_watch_token", rres.watch.token);
              }
            });
          }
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

function bootDiagOnce() {
  if (_bootDiagSent) return;
  _bootDiagSent = true;
  if (perf && perf.refreshBatteryStatus) perf.refreshBatteryStatus(true);
  var keys = collectXtcKeys();
  getWatchAndDeviceInfo(function (info) {
    getThemeState(function (tok0, st0) {
      cleanupLegacyProbes(st0 && st0.raw, function () {
        var parts = [];
        var rawD = (st0 && st0.raw) || {};
        for (var pk in rawD) {
          if (Object.prototype.hasOwnProperty.call(rawD, pk)) {
            var pv = rawD[pk];
            if (pv && typeof pv.length === "number") parts.push(pk + ":" + pv.length);
          }
        }
        var tsum = tok0 ? (parts.length > 0 ? parts.join(" ") : ("空列表(flat=" + ((st0 && st0.flat && st0.flat.length) || 0) + ")")) : "getTheme接口失败";
        probeCapabilities(false, function (caps) {
            var qItems = [];
            var qRaw = [];
            try {
              var rawDl = st0 && st0.raw && st0.raw.downloadingResList;
              if (rawDl && typeof rawDl.length === "number") {
                for (var qi = 0; qi < Math.min(rawDl.length, 6); qi++) {
                  var q0 = rawDl[qi];
                  try { qRaw.push(String(typeof q0 === "string" ? q0 : JSON.stringify(q0)).slice(0, 140)); } catch (eQr) {}
                  var parsedQ = _parseDownloadingEntry(q0);
                  qItems.push({ rt: parsedQ.rt, rk: parsedQ.rk, nm: parsedQ.nm.slice(0, 16) });
                }
              }
            } catch (eQ) {}
            api.reportDiag("boot_diag", {
              ver: TS_REF.APP_VERSION_CODE,
              rpkVersion: TS_REF.APP_VERSION_NAME,
              model: info.model,
              firmware: info.firmware,
              screenW: info.screenWidth || 240,
              screenH: info.screenHeight || 240,
              xtcCnt: keys.length,
              caps: caps,
              hasDl: !!(xtcMod && xtcMod.downloadThemeRes),
              hasExist: !!(xtcMod && xtcMod.isThemeResExist),
              hasAlb: !!(xtcMod && xtcMod.saveToAlbum),
              hasInput: !!(inputMod && inputMod.openInputMethod),
              hasLst: !!(xtcMod && xtcMod.addThemeListener),
              hasReq: !!(requestMod && requestMod.download),
              hasMedia: !!(mediaMod && mediaMod.saveToAlbum),
              hasFile: !!(fileMod && fileMod.writeArrayBuffer),
              themeSum: tsum,
              dlQueueItems: qItems,
              dlQueueRaw: qRaw
            });
          });
        });
      });
    });
  }

function runFullDiag(onStep, cb) {
  if (typeof onStep === "function" && cb === undefined) {
    cb = onStep;
    onStep = null;
  }
  function emitStep(txt) {
    if (onStep) {
      try { onStep(txt); } catch (e) {}
    }
  }
  emitStep("[1/3] 检测云端API连通性...");
  api.checkHealth(function (aok, ares, aerr, ams) {
    var apiTxt = aok && ares && ares.ok ? (ams + "ms/" + String(ares.total || 0) + "项") : ("异常:" + String(aerr || "off"));
    emitStep("[2/3] 检测高速分发线路与固件能力...");
    api.probeRawUrl(cache.DEFAULT_DL_BASE + "/dial/559.zip", function (cok, ccode) {
      getWatchAndDeviceInfo(function (info) {
        probeCapabilities(true, function (caps) {
          emitStep("[3/3] 读取手表主题状态...");
          getRawThemeSummary(function (tok, tsum) {
            api.reportDiag("full_diag", {
              ver: TS_REF.APP_VERSION_CODE,
              rpkVersion: TS_REF.APP_VERSION_NAME,
              model: info.model,
              firmware: info.firmware,
              screenW: info.screenWidth || 240,
              screenH: info.screenHeight || 240,
              caps: caps,
              apiOk: !!aok,
              apiMs: ams,
              cosOk: !!cok,
              cosCode: ccode,
              hasXtc: !!(xtcMod && xtcMod.downloadThemeRes),
              themeSum: tsum
            });
            var txt = "API:" + apiTxt + " 线路:" + ccode + " 分层:" + String((caps && caps.tier) || "?") + (tok ? " xtc:OK" : " xtc:无");
            if (cb) {
              try { cb(!!aok, txt); } catch (eCb) {}
            }
          });
        });
      });
    });
  });
}

function _applyRuntimeUnsup(caps) {
  var c = {};
  var p;
  for (p in caps) {
    if (Object.prototype.hasOwnProperty.call(caps, p)) c[p] = caps[p];
  }
  if (_runtimeUnsupportedTypes["9"]) c.dial = false;
  if (_runtimeUnsupportedTypes["10"]) c.icon = false;
  if (_runtimeUnsupportedTypes["19"]) c.font = false;
  if (_runtimeUnsupportedTypes["8"]) c.headframe = false;
  if (_runtimeUnsupportedTypes["15"]) c.wallpaper = !!c.albumDirect;
  if (_runtimeUnsupportedTypes["13"] || _runtimeUnsupportedTypes["14"]) c.themeCombo = false;
  return c;
}

function probeCapabilities(forceOrCb, cbMaybe) {
  var force = false;
  var cb = forceOrCb;
  if (typeof forceOrCb === "boolean") {
    force = forceOrCb;
    cb = cbMaybe;
  }
  if (!force && _cachedCaps) {
    if (cb) cb(_applyRuntimeUnsup(_cachedCaps));
    return;
  }
  var keys = collectXtcKeys();
  var hasDl = !!(xtcMod && xtcMod.downloadThemeRes);
  var hasSet = !!(xtcMod && xtcMod.setTheme);
  var hasAlb = !!(xtcMod && xtcMod.saveToAlbum) || !!(mediaMod && mediaMod.saveToAlbum);
  getWatchAndDeviceInfo(function (info) {
    getThemeState(function (tok, st) {
      var raw = (st && st.raw) || {};
      var mUp = String((info && info.model) || "").toUpperCase();
      var hasWatchList = !!(raw.watchThemeList && raw.watchThemeList.length >= 0);
      var hasStoreList = !!(raw.storeThemeList && raw.storeThemeList.length >= 0);
      var hasTsFont = !!((raw.tsFontList && raw.tsFontList.length >= 0) || (raw.fontList && raw.fontList.length >= 0));
      var tier = "full_other";
      var caps = {
        model: (info && info.model) || "W317",
        firmware: (info && info.firmware) || "",
        xtcCnt: keys.length,
        tier: tier,
        hasDownloadThemeRes: hasDl,
        hasSetTheme: hasSet,
        hasSaveToAlbum: hasAlb,
        dial: true,
        icon: true,
        font: true,
        headframe: true,
        wallpaper: true,
        themeBuiltIn: true,
        themeBuiltInType: 13,
        themeCombo: true,
        albumDirect: hasAlb,
        iconRiskWarning: true,
        maxQuota: 20
      };
      if (mUp.indexOf("I23") === 0 || !hasDl) {
        caps.tier = "legacy_album";
        caps.dial = false;
        caps.icon = false;
        caps.font = false;
        caps.headframe = false;
        caps.wallpaper = hasAlb;
        caps.themeBuiltIn = hasSet;
        caps.themeBuiltInType = 13;
        caps.themeCombo = false;
        caps.iconRiskWarning = true;
      } else if (mUp.indexOf("I31") === 0 || (keys.length > 0 && keys.length <= 26 && !hasWatchList && !hasStoreList && !hasTsFont)) {
        caps.tier = "partial";
        caps.dial = true;
        caps.icon = true;
        caps.headframe = true;
        caps.font = false;
        caps.wallpaper = hasAlb;
        caps.themeBuiltIn = false;
        caps.themeCombo = false;
        caps.iconRiskWarning = true;
      } else if (mUp.indexOf("ND06D") === 0 || (hasStoreList && !hasWatchList)) {
        caps.tier = "nd06d";
        caps.themeBuiltIn = true;
        caps.themeBuiltInType = 14;
        caps.themeCombo = true;
        caps.iconRiskWarning = true;
        caps.maxQuota = 2;
      } else if (mUp.indexOf("ND02") === 0) {
        caps.tier = "full_nd02";
        caps.themeBuiltIn = true;
        caps.themeBuiltInType = 13;
        caps.themeCombo = true;
        caps.iconRiskWarning = false;
      } else {
        caps.tier = "full_other";
        caps.themeBuiltIn = !!(hasWatchList || hasStoreList);
        caps.themeBuiltInType = (hasStoreList && !hasWatchList) ? 14 : 13;
        caps.themeCombo = !!(hasWatchList || hasStoreList);
        caps.iconRiskWarning = true;
      }
      _cachedCaps = caps;
      if (cb) cb(_applyRuntimeUnsup(caps));
    });
  });
}

function getCategorySupport(caps, key) {
  var c = caps || {};
  var k = String(key || "all");
  var alb = !!c.albumDirect;
  if (k === "all" || k === "inbox" || k === "fav") {
    return { supported: true, reason: "", canAlbumDirect: alb };
  }
  if (k === "bubble" || k === "7") {
    return { supported: false, reason: "微聊气泡(7)当前版本已下线", canAlbumDirect: false };
  }
  if (k === "17") {
    return { supported: false, reason: "当前固件不支持充电特效(17)", canAlbumDirect: false };
  }
  if (k === "dial" || k === "diy" || k === "9") {
    if (c.dial) return { supported: true, reason: "", canAlbumDirect: alb };
    return {
      supported: false,
      reason: alb ? "无原生downloadThemeRes接口,仅支持相册直装" : "当前固件无下载与相册接口,仅支持内置主题",
      canAlbumDirect: alb
    };
  }
  if (k === "icon" || k === "10") {
    return { supported: !!c.icon, reason: c.icon ? "" : "当前机型固件不支持第三方图标包", canAlbumDirect: false };
  }
  if (k === "font" || k === "19") {
    return { supported: !!c.font, reason: c.font ? "" : "当前机型(如I31/I23)固件不支持全局字体(19)", canAlbumDirect: false };
  }
  if (k === "headframe" || k === "8") {
    return { supported: !!c.headframe, reason: c.headframe ? "" : "当前机型固件不支持头像框(8)", canAlbumDirect: false };
  }
  if (k === "wallpaper" || k === "15") {
    if (c.wallpaper || alb) return { supported: true, reason: "", canAlbumDirect: alb };
    return { supported: false, reason: "当前机型暂不支持壁纸与相册保存", canAlbumDirect: false };
  }
  if (k === "theme" || k === "13" || k === "14") {
    return { supported: !!c.themeCombo, reason: c.themeCombo ? "" : "当前机型固件不支持云端一键组合套装", canAlbumDirect: false };
  }
  return { supported: true, reason: "", canAlbumDirect: alb };
}

function installCombo(item, onProgress, cb, opts) {
  if (typeof onProgress === "function" && cb === undefined) {
    cb = onProgress;
    onProgress = null;
  }
  opts = opts || {};
  var rawParts = (item && item.parts && item.parts.length) ? item.parts : [];
  if (!rawParts.length) {
    if (cb) cb(false, -90, "该套装缺少可用部件");
    return { cancel: function () {} };
  }
  var parts = rawParts;
  if (opts.selectedIds && opts.selectedIds.length) {
    var selMap = {};
    var si;
    for (si = 0; si < opts.selectedIds.length; si++) selMap[String(opts.selectedIds[si])] = true;
    parts = [];
    for (si = 0; si < rawParts.length; si++) {
      if (selMap[String(rawParts[si].id)]) parts.push(rawParts[si]);
    }
  }
  if (!parts.length) {
    if (cb) cb(false, -90, "未选中任何套装部件");
    return { cancel: function () {} };
  }
  var cancelled = false;
  var curHandle = null;
  var total = parts.length;
  var idx = 0;
  var appliedCount = 0;
  var skippedCount = 0;
  var skipCompat = !!opts.skipIncompatible;
  var caps = opts.caps || null;

  function stepNext() {
    if (cancelled) return;
    if (idx >= total) {
      if (appliedCount <= 0) {
        if (cb) cb(false, -91, "当前机型不支持该套装中的任何部件");
        return;
      }
      var rtype = Number((item && item.resType) || 13);
      var rkey = String((item && (item.resKey || item.id)) || "");
      cache.markLocalInst(rtype, rkey, 1, (item && item.name) || "套装", function () {
        var msg = skippedCount > 0
          ? ("已应用 " + appliedCount + " 项，跳过 " + skippedCount + " 项不兼容")
          : ("套装全部应用完成(" + appliedCount + "项)");
        if (onProgress) onProgress(100, msg);
        if (cb) cb(true, 1, msg);
      });
      return;
    }
    var part = parts[idx];
    var pLabel = "[" + (idx + 1) + "/" + total + "] ";
    if (skipCompat && caps) {
      var sup = getCategorySupport(caps, part.category || "");
      if (sup && sup.supported === false) {
        skippedCount += 1;
        if (onProgress) onProgress(Math.floor(((idx + 1) / total) * 95), pLabel + "跳过不兼容部件");
        idx += 1;
        stepNext();
        return;
      }
    }
    var basePct = Math.floor((idx / total) * 100);
    var spanPct = Math.max(10, Math.floor(100 / total));
    function subProg(pct, stage) {
      if (onProgress) {
        var comb = Math.min(99, basePct + Math.floor((Number(pct || 0) / 100) * spanPct));
        onProgress(comb, pLabel + String(stage || "安装中"));
      }
    }
    function subDone(ok, st, msg) {
      if (cancelled) return;
      if (!ok) {
        if (skipCompat && (Number(st) === 202 || Number(st) === -99)) {
          skippedCount += 1;
          idx += 1;
          stepNext();
          return;
        }
        if (cb) cb(false, st, pLabel + String(msg || "部件失败"));
        return;
      }
      appliedCount += 1;
      idx += 1;
      stepNext();
    }
    var prt = Number(part.resType || 9);
    if (prt === 15 && part.albumImgUrl) {
      curHandle = downloadToAlbumAndApply(part, subProg, subDone, { openDial: false, openTarget: "wallpaper" });
    } else {
      curHandle = downloadAndMaybeApply(part, true, subProg, subDone);
    }
  }
  stepNext();
  return {
    cancel: function () {
      cancelled = true;
      if (curHandle && curHandle.cancel) curHandle.cancel();
    }
  };
}

// Official com.xtc.personalcenter Home Background Library (verified from 个人中心_1.4.2.rpk + ND02 png_decode.c)
// Never overwrites the user's untouched official default background; stores every added 320x360 RGBA PNG
// in D:/ThemeStore/ToviPbg/ so users can add, switch, and delete multiple backgrounds cleanly with zero black screen & zero lag!
var PBG_HOME_DIR = "D:/quickapp/install/com.xtc.personalcenter/common/img/home";
var PBG_TARGETS = [PBG_HOME_DIR + "/bg_boy.png", PBG_HOME_DIR + "/bg_girl.png"];
var PBG_LIB_DIR = "D:/ThemeStore/ToviPbg";
var PBG_LIB_PREF = "tovi_pbg_library_v1";
var PBG_LIB_FILE = "internal://files/tovi_pbg_lib.json";

function _isValidPngU8(u8) {
  if (!u8 || u8.length < 33) return false;
  return u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47 &&
         u8[4] === 0x0D && u8[5] === 0x0A && u8[6] === 0x1A && u8[7] === 0x0A;
}

function _readLocalFileBytes(uri, cb) {
  if (!fileMod || !fileMod.readArrayBuffer || !uri) { cb(null); return; }
  var chunks = [];
  var total = 0;
  var pos = 0;
  var STEP = 65536;
  var MAX_BYTES = 2 * 1024 * 1024;
  function nextChunk() {
    if (total >= MAX_BYTES) { cb(null); return; }
    try {
      fileMod.readArrayBuffer({
        uri: String(uri),
        position: pos,
        length: STEP,
        success: function (res) {
          var buf = res && res.buffer ? (res.buffer instanceof Uint8Array ? res.buffer : new Uint8Array(res.buffer)) : null;
          if (!buf || buf.length === 0) {
            if (total === 0) { cb(null); return; }
            var merged = new Uint8Array(total);
            var off = 0;
            for (var i = 0; i < chunks.length; i++) {
              merged.set(chunks[i], off);
              off += chunks[i].length;
            }
            cb(merged);
            return;
          }
          chunks.push(buf);
          total += buf.length;
          pos += buf.length;
          if (buf.length < STEP) {
            var merged2 = new Uint8Array(total);
            var off2 = 0;
            for (var j = 0; j < chunks.length; j++) {
              merged2.set(chunks[j], off2);
              off2 += chunks[j].length;
            }
            cb(merged2);
          } else {
            nextChunk();
          }
        },
        fail: function () {
          if (total > 0) {
            var merged3 = new Uint8Array(total);
            var off3 = 0;
            for (var k = 0; k < chunks.length; k++) {
              merged3.set(chunks[k], off3);
              off3 += chunks[k].length;
            }
            cb(merged3);
          } else {
            cb(null);
          }
        }
      });
    } catch (e) { cb(null); }
  }
  nextChunk();
}

function _pbgWriteBytes(dstUri, u8, cb) {
  if (!fileMod || !fileMod.writeArrayBuffer || !u8 || !u8.length) { cb(false, "no_write_api"); return; }
  function doWrite() {
    fileMod.writeArrayBuffer({
      uri: dstUri,
      buffer: u8,
      success: function () { cb(true, ""); },
      fail: function (we, wc) { cb(false, String(wc || we || "write_fail")); }
    });
  }
  if (fileMod.delete) {
    fileMod.delete({ uri: dstUri, success: doWrite, fail: doWrite });
  } else {
    doWrite();
  }
}

function _pbgBackupOriginalOnce(done) {
  if (!fileMod || !fileMod.access) { done(); return; }
  var pairs = [
    { src: PBG_TARGETS[0], orig: PBG_HOME_DIR + "/bg_boy.tovi_orig", legacy: PBG_HOME_DIR + "/bg_boy.tovi_bak" },
    { src: PBG_TARGETS[1], orig: PBG_HOME_DIR + "/bg_girl.tovi_orig", legacy: PBG_HOME_DIR + "/bg_girl.tovi_bak" }
  ];
  function step(idx) {
    if (idx >= pairs.length) { done(); return; }
    var p = pairs[idx];
    fileMod.access({
      uri: p.orig,
      success: function () { step(idx + 1); },
      fail: function () {
        // Migrate legacy .tovi_bak first if it exists & is a valid PNG (preserves original even if current bg_boy.png was overwritten!)
        _readLocalFileBytes(p.legacy, function (legBytes) {
          if (_isValidPngU8(legBytes)) {
            _pbgWriteBytes(p.orig, legBytes, function () { step(idx + 1); });
            return;
          }
          _readLocalFileBytes(p.src, function (srcBytes) {
            if (_isValidPngU8(srcBytes)) {
              _pbgWriteBytes(p.orig, srcBytes, function () { step(idx + 1); });
            } else {
              step(idx + 1);
            }
          });
        });
      }
    });
  }
  step(0);
}

function _pbgEnsureLibDir(done) {
  if (!fileMod || !fileMod.mkdir) { done(); return; }
  fileMod.access({
    uri: PBG_LIB_DIR,
    success: function () { done(); },
    fail: function () {
      try {
        fileMod.mkdir({
          uri: PBG_LIB_DIR,
          recursive: true,
          success: function () { done(); },
          fail: function () { done(); }
        });
      } catch (e) { done(); }
    }
  });
}

function _pbgLoadLibState(cb) {
  function normState(o) {
    var st = { activeId: "official", items: [] };
    if (o && typeof o === "object") {
      st.activeId = String(o.activeId || "official");
      st.items = (o.items && o.items.length) ? o.items : [];
    }
    return st;
  }
  if (cache.readJsonFile) {
    cache.readJsonFile(PBG_LIB_FILE, function (ok, obj) {
      if (ok && obj && typeof obj === "object") {
        cb(normState(obj));
        return;
      }
      // One-time seamless migration from legacy 512B pref storage
      cache.getPref(PBG_LIB_PREF, "", function (raw) {
        var o = null;
        if (raw) {
          try { o = JSON.parse(String(raw)); } catch (e) {}
        }
        var st = normState(o);
        if (st.items.length > 0 && cache.writeJsonFile) {
          cache.writeJsonFile(PBG_LIB_FILE, st, function () { cb(st); });
        } else {
          cb(st);
        }
      });
    });
    return;
  }
  cache.getPref(PBG_LIB_PREF, "", function (raw) {
    var o = null;
    if (raw) {
      try { o = JSON.parse(String(raw)); } catch (e2) {}
    }
    cb(normState(o));
  });
}

function _pbgSaveLibState(st, cb) {
  var payload = {
    activeId: String((st && st.activeId) || "official"),
    items: (st && st.items) ? st.items : []
  };
  if (cache.writeJsonFile) {
    cache.writeJsonFile(PBG_LIB_FILE, payload, function () {
      if (cb) cb();
    });
    return;
  }
  cache.setPref(PBG_LIB_PREF, JSON.stringify(payload), function () {
    if (cb) cb();
  });
}

function _pbgWriteTargetsFromPngBytes(u8, cb) {
  if (!_isValidPngU8(u8)) {
    cb(false, "拒绝写入：图片非标准 PNG 格式（防黑屏保护）");
    return;
  }
  fileMod.access({
    uri: PBG_HOME_DIR,
    success: function () {
      _pbgBackupOriginalOnce(function () {
        var wrote = 0;
        var lastErr = "";
        function writeOne(idx) {
          if (idx >= PBG_TARGETS.length) {
            if (wrote > 0) cb(true, "");
            else cb(false, "写入个人中心目录失败(" + (lastErr || "只读保护") + ")");
            return;
          }
          _pbgWriteBytes(PBG_TARGETS[idx], u8, function (wok, werr) {
            if (wok) wrote += 1;
            else lastErr = werr;
            writeOne(idx + 1);
          });
        }
        writeOne(0);
      });
    },
    fail: function () {
      cb(false, "未找到可写的个人中心目录，本机型固件暂不支持");
    }
  });
}

function listPersonalBgLibrary(cb) {
  _pbgLoadLibState(function (st) {
    var out = [];
    var i, it;
    for (i = 0; i < st.items.length; i++) {
      it = st.items[i];
      if (!it || !it.id || !it.uri) continue;
      out.push({
        id: String(it.id),
        name: String(it.name || "自定义背景"),
        uri: String(it.uri),
        ts: Number(it.ts || 0),
        active: st.activeId === String(it.id)
      });
    }
    cb({ activeId: st.activeId || "official", items: out });
  });
}

function addPersonalBgFromPngBytes(u8, name, autoApply, cb) {
  if (!_isValidPngU8(u8)) {
    if (cb) cb(false, "背景数据不是有效的 PNG 图像，已拦截防黑屏");
    return;
  }
  _pbgBackupOriginalOnce(function () {
    _pbgEnsureLibDir(function () {
      var id = "pbg_" + String(Date.now());
      var libUri = PBG_LIB_DIR + "/" + id + ".png";
      var cleanName = String(name || "新增背景").slice(0, 16);
      _pbgWriteBytes(libUri, u8, function (saveOk) {
        var finalUri = saveOk ? libUri : ("internal://files/" + id + ".png");
        function afterLibSaved(storedUri) {
          _pbgLoadLibState(function (st) {
            var nextItems = [{ id: id, name: cleanName, uri: storedUri, ts: Date.now() }];
            var i;
            for (i = 0; i < st.items.length && nextItems.length < 12; i++) {
              if (st.items[i] && st.items[i].id !== id) nextItems.push(st.items[i]);
            }
            st.items = nextItems;
            if (!autoApply) {
              _pbgSaveLibState(st, function () {
                if (cb) cb(true, "已新增至个人中心背景库（" + cleanName + "）");
              });
              return;
            }
            _pbgWriteTargetsFromPngBytes(u8, function (aok, aerr) {
              if (!aok) {
                _pbgSaveLibState(st, function () {
                  if (cb) cb(false, aerr || "已加入背景库，但写入个人中心失败");
                });
                return;
              }
              st.activeId = id;
              _pbgSaveLibState(st, function () {
                if (cb) cb(true, "已新增「" + cleanName + "」并设为当前背景（原版已保留），重进个人中心生效");
              });
            });
          });
        }
        if (saveOk) {
          afterLibSaved(libUri);
        } else {
          _pbgWriteBytes(finalUri, u8, function () { afterLibSaved(finalUri); });
        }
      });
    });
  });
}

function applyPersonalBgById(id, cb) {
  var tid = String(id || "official");
  if (tid === "official") {
    restorePersonalCenterBg(cb);
    return;
  }
  _pbgLoadLibState(function (st) {
    var target = null;
    for (var i = 0; i < st.items.length; i++) {
      if (st.items[i] && String(st.items[i].id) === tid) { target = st.items[i]; break; }
    }
    if (!target || !target.uri) {
      if (cb) cb(false, "未找到该背景文件");
      return;
    }
    _readLocalFileBytes(target.uri, function (u8) {
      if (!_isValidPngU8(u8)) {
        if (cb) cb(false, "背景文件已损坏或非标准 PNG");
        return;
      }
      _pbgWriteTargetsFromPngBytes(u8, function (ok, err) {
        if (!ok) { if (cb) cb(false, err || "切换失败"); return; }
        st.activeId = tid;
        _pbgSaveLibState(st, function () {
          if (cb) cb(true, "已切换为「" + String(target.name || "自定义背景") + "」，重进个人中心生效");
        });
      });
    });
  });
}

function deletePersonalBgById(id, cb) {
  var tid = String(id || "");
  if (!tid || tid === "official") {
    if (cb) cb(false, "官方原版背景受保护不可删除");
    return;
  }
  _pbgLoadLibState(function (st) {
    var wasActive = st.activeId === tid;
    var removedUri = "";
    var kept = [];
    for (var i = 0; i < st.items.length; i++) {
      var it = st.items[i];
      if (!it) continue;
      if (String(it.id) === tid) removedUri = String(it.uri || "");
      else kept.push(it);
    }
    st.items = kept;
    if (wasActive) st.activeId = "official";
    function finishDel() {
      _pbgSaveLibState(st, function () {
        if (wasActive) {
          restorePersonalCenterBg(function () {
            if (cb) cb(true, "已删除该新增背景并切回官方原版");
          });
        } else {
          if (cb) cb(true, "已从背景库删除");
        }
      });
    }
    if (removedUri && fileMod && fileMod.delete) {
      fileMod.delete({ uri: removedUri, success: finishDel, fail: finishDel });
    } else {
      finishDel();
    }
  });
}

function _downloadPngBytesFromUrl(url, fallbackUrl, cb) {
  if (!fetchMod || !fetchMod.fetch) { cb(null, "缺少网络下载接口"); return; }
  var u1 = String(url || fallbackUrl || "");
  var u2 = String(fallbackUrl && fallbackUrl !== u1 ? fallbackUrl : "");
  function go(u, isFb) {
    fetchMod.fetch({
      url: u,
      responseType: "arraybuffer",
      success: function (res) {
        var u8 = null;
        try { u8 = res && res.data ? (res.data instanceof Uint8Array ? res.data : new Uint8Array(res.data)) : null; } catch (e) { u8 = null; }
        if (!_isValidPngU8(u8)) {
          if (!isFb && u2) { go(u2, true); return; }
          cb(null, "下载的图片不是有效 PNG");
          return;
        }
        cb(u8, "");
      },
      fail: function () {
        if (!isFb && u2) { go(u2, true); return; }
        cb(null, "下载背景 PNG 失败");
      }
    });
  }
  go(u1, false);
}

function applyPersonalCenterBgFromLocalUri(localUri, onStageOrCb, cbMaybe) {
  var onStage = typeof cbMaybe === "function" ? onStageOrCb : null;
  var cb = typeof cbMaybe === "function" ? cbMaybe : onStageOrCb;
  if (!fileMod || !fileMod.writeArrayBuffer) {
    if (cb) cb(false, "当前固件不支持文件写入接口");
    return;
  }
  if (!localUri) {
    if (cb) cb(false, "未获取到背景图片路径");
    return;
  }
  var now = new Date();
  var hh = (now.getHours() < 10 ? "0" : "") + now.getHours();
  var mm = (now.getMinutes() < 10 ? "0" : "") + now.getMinutes();
  var bgName = "相册背景 " + hh + ":" + mm;

  function fetchTranscodedAndAdd(pngUrl) {
    if (onStage) onStage("下载 320×360 防黑屏 PNG...");
    _downloadPngBytesFromUrl(pngUrl, "", function (pngU8, derr) {
      if (!pngU8) { if (cb) cb(false, derr || "获取转码背景失败"); return; }
      if (onStage) onStage("新增至背景库并写入...");
      addPersonalBgFromPngBytes(pngU8, bgName, true, cb);
    });
  }

  // Always check if local file is already a small valid PNG; watch album photos are JPG & oversized,
  // so route them through private cloud transcoder -> 320x360 RGBA PNG (zero black screen, zero lag!).
  _readLocalFileBytes(localUri, function (localBytes) {
    if (_isValidPngU8(localBytes) && localBytes.length <= 160 * 1024) {
      if (onStage) onStage("写入标准 PNG 至背景库...");
      addPersonalBgFromPngBytes(localBytes, bgName, true, cb);
      return;
    }
    if (onStage) onStage("转码为 320×360 官方规格 PNG...");
    api.uploadFileNative("/api/v1/pbg/transcode", localUri, "", {}, function (nupOk, nres, nerr) {
      if (nupOk && nres && nres.ok && nres.pngUrl) {
        fetchTranscodedAndAdd(nres.pngUrl);
        return;
      }
      // Chunked Base64 transcode fallback for firmwares where request.upload fails
      if (!localBytes || !localBytes.length) {
        if (cb) cb(false, "无法读取相册图片进行转码(" + String(nerr || "") + ")");
        return;
      }
      if (onStage) onStage("分片上传转码 320×360 PNG...");
      var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
      function toB64(arr) {
        var s = "";
        var i, a, b, c;
        for (i = 0; i < arr.length; i += 3) {
          a = arr[i];
          b = (i + 1 < arr.length) ? arr[i + 1] : 0;
          c = (i + 2 < arr.length) ? arr[i + 2] : 0;
          s += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] +
               ((i + 1 < arr.length) ? B64[((b & 15) << 2) | (c >> 6)] : "=") +
               ((i + 2 < arr.length) ? B64[c & 63] : "=");
        }
        return s;
      }
      var off = 0;
      var STEP = 49152;
      var first = true;
      function sendNext() {
        if (off >= localBytes.length) {
          api.transcodePbgChunk({ finish: true }, function (fok, fres, ferr) {
            if (!fok || !fres || !fres.ok || !fres.pngUrl) {
              if (cb) cb(false, "背景转码失败: " + String((fres && fres.error) || ferr || nerr || ""));
              return;
            }
            fetchTranscodedAndAdd(fres.pngUrl);
          });
          return;
        }
        var end = Math.min(localBytes.length, off + STEP);
        var slice = localBytes.subarray(off, end);
        off = end;
        var isFirst = first;
        first = false;
        api.transcodePbgChunk({ data: toB64(slice), reset: isFirst, finish: false }, function (cok, cres, cerr) {
          if (!cok || !cres || !cres.ok) {
            if (cb) cb(false, "背景分片转码失败: " + String((cres && cres.error) || cerr || ""));
            return;
          }
          setTimeout(sendNext, 0);
        });
      }
      sendNext();
    });
  });
}

function applyPersonalCenterBgFromUrl(url, fallbackUrl, onProgress, cb, bgName) {
  if (!fileMod || !fileMod.writeArrayBuffer || !fetchMod || !fetchMod.fetch) {
    if (cb) cb(false, "当前固件缺少下载或文件写入接口");
    return;
  }
  var u1 = String(url || fallbackUrl || "");
  var u2 = String(fallbackUrl && fallbackUrl !== u1 ? fallbackUrl : "");
  if (!u1) { if (cb) cb(false, "缺少背景图片地址"); return; }

  fileMod.access({
    uri: PBG_HOME_DIR,
    success: function () {
      if (onProgress) onProgress(20, "下载 320×360 官方规格 PNG...");
      _downloadPngBytesFromUrl(u1, u2, function (u8, derr) {
        if (!u8) { if (cb) cb(false, derr || "网络下载背景图失败"); return; }
        if (onProgress) onProgress(70, "保留原图并新增至背景库...");
        addPersonalBgFromPngBytes(u8, bgName || "商店背景", true, function (ok, msg) {
          if (onProgress) onProgress(100, ok ? "新增并应用完成" : "失败");
          if (cb) cb(ok, msg);
        });
      });
    },
    fail: function () {
      if (cb) cb(false, "未找到可写的个人中心目录，本机型固件暂不支持");
    }
  });
}

function restorePersonalCenterBg(cb) {
  if (!fileMod || !fileMod.access) {
    if (cb) cb(false, "当前固件不支持文件恢复");
    return;
  }
  var baks = [
    { orig: PBG_HOME_DIR + "/bg_boy.tovi_orig", legacy: PBG_HOME_DIR + "/bg_boy.tovi_bak", dst: PBG_TARGETS[0] },
    { orig: PBG_HOME_DIR + "/bg_girl.tovi_orig", legacy: PBG_HOME_DIR + "/bg_girl.tovi_bak", dst: PBG_TARGETS[1] }
  ];
  var restored = 0;
  function step(i) {
    if (i >= baks.length) {
      if (restored > 0) {
        _pbgLoadLibState(function (st) {
          st.activeId = "official";
          _pbgSaveLibState(st, function () {
            if (cb) cb(true, "已切回官方原版默认背景，重进个人中心生效");
          });
        });
      } else {
        if (cb) cb(false, "未找到原版备份文件（可能当前已是官方原版）");
      }
      return;
    }
    var b = baks[i];
    _readLocalFileBytes(b.orig, function (u8Orig) {
      if (_isValidPngU8(u8Orig)) {
        _pbgWriteBytes(b.dst, u8Orig, function (ok) {
          if (ok) restored += 1;
          step(i + 1);
        });
        return;
      }
      _readLocalFileBytes(b.legacy, function (u8Leg) {
        if (_isValidPngU8(u8Leg)) {
          _pbgWriteBytes(b.orig, u8Leg, function () {});
          _pbgWriteBytes(b.dst, u8Leg, function (ok2) {
            if (ok2) restored += 1;
            step(i + 1);
          });
        } else {
          step(i + 1);
        }
      });
    });
  }
  step(0);
}

var _wlPollTimer = null;
var _wlPollMode = "";
var _wlPollStep = 0;
var _wlLastReqId = "";
var _wlInFlight = false;
var _wlLastCheckAt = 0;

function _wlGlobal() {
  try {
    return typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
  } catch (e) {
    return null;
  }
}

function checkWatchLoginPending(forceNow) {
  var g = _wlGlobal();
  if (_wlInFlight || isDownloading() || !api || !api.getPendingWatchLogin) return;
  if (g && g.__toviWlOpen) return;
  var nowTs = Date.now();
  if (!forceNow && _wlLastCheckAt > 0 && (nowTs - _wlLastCheckAt) < 3500) return;
  _wlLastCheckAt = nowTs;
  _wlInFlight = true;
  api.getPendingWatchLogin(function (ok, res) {
    _wlInFlight = false;
    if (!ok || !res || !res.pending || !res.pending.reqId) return;
    var p = res.pending;
    var rid = String(p.reqId || "");
    var lastGlobal = (g && g.__toviWlLastReqId) ? String(g.__toviWlLastReqId) : _wlLastReqId;
    if (!rid || rid === _wlLastReqId || rid === lastGlobal) return;
    if (g && g.__toviWlOpen) return;
    _wlLastReqId = rid;
    if (g) {
      try {
        g.__toviWlLastReqId = rid;
        g.__toviWatchAuth = p;
        g.__toviWlOpen = true;
      } catch (e0) {}
    }
    navPush("watchauth", p);
  });
}

// Battery-optimized exponential-backoff watch-login poller (official XTC radio hygiene):
// - "fast" (bind page): 4.5s for up to 24 ticks (~108s), then stops automatically
// - "passive" (home/mine/settings): single check on foreground + 20s -> 40s -> 60s backoff, disabled in low-power mode
function startWatchLoginPoller(modeOrMs) {
  stopWatchLoginPoller();
  var isFast = (modeOrMs === "fast" || (typeof modeOrMs === "number" && modeOrMs <= 4000));
  _wlPollMode = isFast ? "fast" : "passive";
  _wlPollStep = 0;
  checkWatchLoginPending(isFast);
  function scheduleNext() {
    if (!_wlPollMode) return;
    if (!isFast && perf && perf.isLowPower && perf.isLowPower()) return;
    if (isFast && _wlPollStep >= 24) {
      _wlPollMode = "";
      return;
    }
    if (!isFast && _wlPollStep >= 4) {
      _wlPollMode = "";
      return;
    }
    var delay = isFast ? 4500 : (_wlPollStep === 0 ? 20000 : (_wlPollStep === 1 ? 40000 : 60000));
    _wlPollStep += 1;
    _wlPollTimer = setTimeout(function () {
      _wlPollTimer = null;
      if (!_wlPollMode) return;
      checkWatchLoginPending(false);
      scheduleNext();
    }, delay);
  }
  scheduleNext();
}

function stopWatchLoginPoller() {
  _wlPollMode = "";
  if (_wlPollTimer) {
    clearTimeout(_wlPollTimer);
    _wlPollTimer = null;
  }
}

function launchToviChat(cb) {
  hasInstalledApp("com.tovi.chat", function (hasNew) {
    if (hasNew) {
      launchApp("com.tovi.chat", function (ok, msg) { if (cb) cb(ok, msg || "已打开 Tovi Chat"); });
      return;
    }
    hasInstalledApp("com.qqbot.watch", function (hasLegacy) {
      if (hasLegacy) {
        launchApp("com.qqbot.watch", function (ok, msg) { if (cb) cb(ok, msg || "已打开 掌上QQRT"); });
      } else {
        if (cb) cb(false, "未安装 Tovi Chat（掌上QQRT）");
      }
    });
  });
}

var _B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function _u8ToBase64(u8) {
  var out = "";
  var i = 0;
  var n = u8 ? u8.length : 0;
  while (i < n) {
    var b0 = u8[i++];
    var has1 = i < n;
    var b1 = has1 ? u8[i++] : 0;
    var has2 = i < n;
    var b2 = has2 ? u8[i++] : 0;
    var trip = (b0 << 16) | (b1 << 8) | b2;
    out += _B64_CHARS.charAt((trip >> 18) & 63);
    out += _B64_CHARS.charAt((trip >> 12) & 63);
    out += has1 ? _B64_CHARS.charAt((trip >> 6) & 63) : "=";
    out += has2 ? _B64_CHARS.charAt(trip & 63) : "=";
  }
  return out;
}

function readFileBase64(uri, cb) {
  if (!fileMod || !fileMod.readArrayBuffer) {
    if (cb) cb(false, "", "手表文件接口不可用");
    return;
  }
  try {
    fileMod.readArrayBuffer({
      uri: String(uri || ""),
      position: 0,
      length: 524288,
      success: function (res) {
        var buf = res && res.buffer;
        if (!buf) { if (cb) cb(false, "", "文件内容为空"); return; }
        var u8 = (buf instanceof Uint8Array) ? buf : new Uint8Array(buf);
        if (!u8 || u8.length < 32) { if (cb) cb(false, "", "图片数据过小"); return; }
        if (cb) cb(true, _u8ToBase64(u8), "");
      },
      fail: function (err, code) {
        if (cb) cb(false, "", "读取图片失败(" + String(code || err || "") + ")");
      }
    });
  } catch (e) {
    if (cb) cb(false, "", String(e));
  }
}

var _officialHfSyncing = false;
function syncOfficialAvatarFrame(force, cb) {
  if (_officialHfSyncing) { if (cb) cb(false); return; }
  if (!xtcMod || !xtcMod.getAvatarFrame || !api || !api.uploadOfficialHeadframe) {
    if (cb) cb(false);
    return;
  }
  _officialHfSyncing = true;
  cache.getPref("tovi_device_id", "", function (devId) {
    try {
      xtcMod.getAvatarFrame({
        watchId: String(devId || ""),
        success: function (res) {
          var fp = res && res.path ? String(res.path) : "";
          if (!fp || fp.length < 4) {
            _officialHfSyncing = false;
            if (cb) cb(false);
            return;
          }
          cache.getPref("tovi_synced_official_hf", "", function (lastFp) {
            if (!force && lastFp === fp) {
              _officialHfSyncing = false;
              if (cb) cb(true, fp);
              return;
            }
            readFileBase64(fp, function (rok, b64) {
              if (!rok || !b64) {
                _officialHfSyncing = false;
                if (cb) cb(false);
                return;
              }
              api.uploadOfficialHeadframe(b64, function (uok, ures) {
                _officialHfSyncing = false;
                if (uok && ures && ures.ok) {
                  cache.setPref("tovi_synced_official_hf", fp);
                  if (cb) cb(true, ures.officialHeadframeUrl || fp);
                } else {
                  if (cb) cb(false);
                }
              });
            });
          });
        },
        fail: function () {
          _officialHfSyncing = false;
          if (cb) cb(false);
        }
      });
    } catch (e) {
      _officialHfSyncing = false;
      if (cb) cb(false);
    }
  });
}

function launchApp(pkgName, cb) {
  var pkg = String(pkgName || "").replace(/^\s+|\s+$/g, "");
  if (!pkg) {
    toast("缺少应用包名，无法打开");
    if (cb) cb(false, "缺少包名");
    return;
  }
  var appM = null;
  try {
    var _am = $app_require$("@app-module/system.app");
    appM = _am && _am.default ? _am.default : _am;
  } catch (e0) {}
  if (!appM || typeof appM.start !== "function") {
    toast("当前系统不支持直接启动其他应用");
    if (cb) cb(false, "系统未开放 app.start");
    return;
  }
  try {
    appM.start({
      package: pkg,
      params: { fromapp: "com.tovi.themestore" },
      success: function () {
        if (cb) cb(true, "");
      },
      fail: function (err, code) {
        var msg = "打开失败" + (code ? "(" + code + ")" : "") + "，若刚直写安装请先重启手表";
        toast(msg);
        if (cb) cb(false, msg);
      }
    });
  } catch (e1) {
    toast("启动应用异常，请返回桌面打开");
    if (cb) cb(false, "异常");
  }
}

function hasInstalledApp(pkgNames, cb) {
  var list = Array.isArray(pkgNames) ? pkgNames : [String(pkgNames || "")];
  var clean = [];
  var i;
  for (i = 0; i < list.length; i++) {
    var s = String(list[i] || "").replace(/^\s+|\s+$/g, "");
    if (s) clean.push(s);
  }
  if (!clean.length) {
    if (cb) cb(false, "");
    return;
  }
  var pkgM = null;
  try {
    var _pm = $app_require$("@app-module/system.package");
    pkgM = _pm && _pm.default ? _pm.default : _pm;
  } catch (e0) {}
  function fallbackScan() {
    cache.readQuickAppPackageJson(function (ok, arr) {
      if (ok && arr && arr.length) {
        var j, k;
        for (k = 0; k < clean.length; k++) {
          for (j = 0; j < arr.length; j++) {
            var p = String((arr[j] && (arr[j].package || arr[j].packageName || arr[j].pkg)) || "");
            if (p === clean[k]) {
              if (cb) cb(true, clean[k]);
              return;
            }
          }
        }
      }
      if (cb) cb(false, "");
    });
  }
  if (!pkgM || typeof pkgM.hasInstalled !== "function") {
    fallbackScan();
    return;
  }
  var idx = 0;
  function checkNext() {
    if (idx >= clean.length) {
      fallbackScan();
      return;
    }
    var cur = clean[idx++];
    var settled = false;
    var tm = setTimeout(function () {
      if (!settled) { settled = true; checkNext(); }
    }, 1200);
    try {
      pkgM.hasInstalled({
        packageName: cur,
        success: function (res) {
          if (settled) return;
          settled = true;
          clearTimeout(tm);
          if (res && res.result === true) {
            if (cb) cb(true, cur);
          } else {
            checkNext();
          }
        },
        fail: function () {
          if (settled) return;
          settled = true;
          clearTimeout(tm);
          checkNext();
        }
      });
    } catch (e1) {
      if (!settled) { settled = true; clearTimeout(tm); checkNext(); }
    }
  }
  checkNext();
}

function _parseDownloadingEntry(raw) {
  if (!raw) return { rt: 0, rk: "", nm: "" };
  if (typeof raw === "string" || typeof raw === "number") {
    var s0 = String(raw);
    var m0 = s0.match(/(\d{2,12})/);
    return { rt: 19, rk: m0 ? m0[1] : s0, nm: s0.slice(0, 24) };
  }
  var rt = Number(raw.resType || raw.type || raw.resourceType || raw.themeType || 0) || 0;
  var rk = String(
    raw.resKey || raw.resourceId || raw.sourceId || raw.resGlobalId ||
    raw.themeId || raw.themeKey || raw.key || raw.id || raw.downloadId || ""
  );
  var nm = String(raw.resName || raw.name || raw.title || "");
  var u = String(raw.resUrl || raw.url || raw.downloadUrl || raw.path || "");
  if (!rk && u) {
    var mu = u.match(/\/(\d+)\.zip/i);
    if (mu) rk = mu[1];
  }
  if (!rt && u) {
    var ul = u.toLowerCase();
    if (ul.indexOf("/font/") >= 0) rt = 19;
    else if (ul.indexOf("/dial/") >= 0) rt = 9;
    else if (ul.indexOf("/icon") >= 0) rt = 10;
    else if (ul.indexOf("/headframe/") >= 0) rt = 8;
    else if (ul.indexOf("/wallpaper/") >= 0) rt = 15;
    else if (ul.indexOf("/bubble/") >= 0) rt = 7;
  }
  return { rt: rt, rk: rk, nm: nm };
}

function cleanDownloadQueue(cb) {
  getThemeState(function (ok, st) {
    var list = (ok && st && st.raw && st.raw.downloadingResList && typeof st.raw.downloadingResList.length === "number")
      ? st.raw.downloadingResList
      : [];
    var beforeCnt = list.length;
    var items = [];
    var rawDump = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      try { rawDump.push(String(typeof it === "string" ? it : JSON.stringify(it)).slice(0, 140)); } catch (eRd) {}
      var p = _parseDownloadingEntry(it);
      items.push({
        rt: p.rt || 19,
        rk: p.rk,
        nm: p.nm
      });
    }
    var tsRootFiles = [];
    function finishClean() {
      getThemeState(function (ok2, st2) {
        var afterCnt = (ok2 && st2 && st2.raw && st2.raw.downloadingResList && typeof st2.raw.downloadingResList.length === "number")
          ? st2.raw.downloadingResList.length
          : beforeCnt;
        api.reportDiag("queue_clean_done", { before: beforeCnt, after: afterCnt, items: items.slice(0, 10), rawDump: rawDump.slice(0, 6), tsRoot: tsRootFiles.slice(0, 20) });
        if (cb) {
          var msg = beforeCnt === 0
            ? "系统下载队列已清空(0项)"
            : (afterCnt < beforeCnt
              ? ("已清理 " + (beforeCnt - afterCnt) + " 项阻塞任务(剩余" + afterCnt + "项)")
              : ("已尝试清理 " + beforeCnt + " 项残留文件与固件任务(当前队列" + afterCnt + "项，已上报诊断详情)"));
          cb(true, msg, beforeCnt, afterCnt);
        }
      });
    }
    function cleanDiskDirs(doneDisk) {
      if (!fileMod || !fileMod.list) { doneDisk(); return; }
      try {
        fileMod.list({
          uri: "D:/ThemeStore",
          success: function (res) {
            var fl = (res && res.fileList) ? res.fileList : [];
            var trashUris = [];
            for (var j = 0; j < fl.length; j++) {
              var u = String((fl[j] && fl[j].uri) || "");
              if (!u) continue;
              var bn = u.slice(u.lastIndexOf("/") + 1);
              tsRootFiles.push(bn);
              var low = bn.toLowerCase();
              if (low.indexOf("download") >= 0 || low.indexOf("tmp") >= 0 || low.indexOf("temp") >= 0 || /\.zip$/i.test(low)) {
                trashUris.push(u);
              }
            }
            var ti = 0;
            function nextTrash() {
              if (ti >= trashUris.length) { doneDisk(); return; }
              var tu = trashUris[ti++];
              _rmdirDeep(tu, 0, function () {
                if (fileMod.delete) {
                  try { fileMod.delete({ uri: tu, success: function () { nextTrash(); }, fail: function () { nextTrash(); } }); }
                  catch (eD) { nextTrash(); }
                } else { nextTrash(); }
              });
            }
            nextTrash();
          },
          fail: function () { doneDisk(); }
        });
      } catch (eL) { doneDisk(); }
    }
    var idx = 0;
    function nextItem() {
      if (idx >= items.length) {
        cleanDiskDirs(finishClean);
        return;
      }
      var cur = items[idx++];
      if (!cur.rk) { nextItem(); return; }
      function cleanOneDisk() {
        var meta = THEME_DISK_MAP[String(cur.rt)];
        if (meta && fileMod) {
          var subDir = "D:/ThemeStore/" + meta.sub + "/" + cur.rk;
          _rmdirDeep(subDir, 0, function () {
            _pruneInfoTxt("D:/ThemeStore/" + meta.sub + "/" + meta.info, cur.rk, function () {
              if (meta.isFont && meta.jsonCfg) {
                _pruneFontJsonConfig(meta.jsonCfg, cur.rk, cur.nm, function () { nextItem(); });
              } else { nextItem(); }
            });
          });
        } else {
          nextItem();
        }
      }
      if (xtcMod && xtcMod.setTheme) {
        try {
          xtcMod.setTheme({
            type: cur.rt,
            use: 2,
            resourceId: cur.rk,
            success: function () { cleanOneDisk(); },
            fail: function () { cleanOneDisk(); }
          });
        } catch (eS) { cleanOneDisk(); }
      } else {
        cleanOneDisk();
      }
    }
    nextItem();
  });
}

module.exports = {
  toast: toast,
  launchApp: launchApp,
  launchToviChat: launchToviChat,
  hasInstalledApp: hasInstalledApp,
  navPush: navPush,
  navReplace: navReplace,
  getRouterParams: getRouterParams,
  readRouteParams: readRouteParams,
  navBack: navBack,
  enableSwipeBack: enableSwipeBack,
  setSwipeBack: setSwipeBack,
  setKeepAlive: setKeepAlive,
  removeThemeListener: removeThemeListener,
  getWatchAndDeviceInfo: getWatchAndDeviceInfo,
  probeCapabilities: probeCapabilities,
  getCategorySupport: getCategorySupport,
  getThemeState: getThemeState,
  getMergedState: getMergedState,
  lookupStateForItem: lookupStateForItem,
  getRawThemeSummary: getRawThemeSummary,
  bootDiagOnce: bootDiagOnce,
  runFullDiag: runFullDiag,
  ensureWatchBinding: ensureWatchBinding,
  isDownloading: isDownloading,
  openInputMethod: openInputMethod,
  isThemeResExist: isThemeResExist,
  getSystemEffects: getSystemEffects,
  restoreDefault: restoreDefault,
  checkPreDownloadGuard: checkPreDownloadGuard,
  installRpkUpdate: installRpkUpdate,
  installCombo: installCombo,
  downloadAndMaybeApply: downloadAndMaybeApply,
  downloadToAlbumAndApply: downloadToAlbumAndApply,
  applyTheme: applyTheme,
  deleteTheme: deleteTheme,
  openCustomWin: openCustomWin,
  getSpaceInfo: getSpaceInfo,
  listPersonalBgLibrary: listPersonalBgLibrary,
  addPersonalBgFromPngBytes: addPersonalBgFromPngBytes,
  applyPersonalBgById: applyPersonalBgById,
  deletePersonalBgById: deletePersonalBgById,
  applyPersonalCenterBgFromLocalUri: applyPersonalCenterBgFromLocalUri,
  applyPersonalCenterBgFromUrl: applyPersonalCenterBgFromUrl,
  restorePersonalCenterBg: restorePersonalCenterBg,
  checkWatchLoginPending: checkWatchLoginPending,
  startWatchLoginPoller: startWatchLoginPoller,
  stopWatchLoginPoller: stopWatchLoginPoller,
  readFileBase64: readFileBase64,
  syncOfficialAvatarFrame: syncOfficialAvatarFrame,
  cleanDownloadQueue: cleanDownloadQueue
};
