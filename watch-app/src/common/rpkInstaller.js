// Tovi Play Watch 4-Mode RPK Installer + Anti-Downgrade Version Checker + Safe QuickApp Manager
function nativeMod(name) {
  try {
    var m = $app_require$("@app-module/" + name);
    return m && m.default ? m.default : m;
  } catch (e) {
    return null;
  }
}

var fileMod = nativeMod("system.file");
var fetchMod = nativeMod("system.fetch");
var reqMod = nativeMod("system.request");
var pkgMod = nativeMod("system.package");
var xtcMod = nativeMod("system.xtc");
var spaceMod = nativeMod("system.space");
var zipMod = nativeMod("system.zip");
var cache = toviRequire("cache");
var api = toviRequire("api");
var miniUnzip = toviRequire("miniUnzip");

var PKG_JSON_URI = "D:/quickapp/system/package.json";
var PROTECTED_PKGS = {
  "com.tovi.themestore": 1,
  "com.tovi.chat": 1,
  "com.xtc.themestore": 1,
  "com.xtc.watch": 1,
  "com.xtc.launcher": 1,
  "com.xtc.setting": 1,
  "com.xtc.settings": 1,
  "com.xtc.system": 1,
  "com.xtc.weichat": 1,
  "com.xtc.phone": 1
};

var METHOD_DEFS = [
  {
    id: "3",
    name: "方式3 · 本地解压直写",
    shortName: "本地直写(推荐)",
    desc: "安全隐蔽，写入快应用目录，装后手动重启生效",
    risky: false
  },
  {
    id: "4",
    name: "方式4 · 云端分片直写",
    shortName: "云端分片(大包)",
    desc: "服务器解压逐文件写入，防大包内存溢出，装后手动重启",
    risky: false
  },
  {
    id: "1",
    name: "方式1 · 系统安装器URL直装",
    shortName: "系统安装器URL",
    desc: "免重启直出桌面，但手表系统日志会上报安装记录（存在风控风险）",
    risky: true
  },
  {
    id: "2",
    name: "方式2 · 缓存后系统安装器",
    shortName: "缓存系统安装器",
    desc: "先下载到本地再调系统安装器，免重启，但同样存在日志上报封控风险",
    risky: true
  }
];

function getMethodDef(mid) {
  var s = String(mid || "3");
  for (var i = 0; i < METHOD_DEFS.length; i++) {
    if (METHOD_DEFS[i].id === s) return METHOD_DEFS[i];
  }
  return METHOD_DEFS[0];
}

var SELF_UPDATE_METHODS = [
  {
    id: "1",
    label: "方式1·系统URL",
    desc: "调用官方系统安装器直装，免重启（旧版默认）",
    tag: "默认"
  },
  {
    id: "2",
    label: "方式2·缓存系统",
    desc: "先下载到本地缓存再调官方安装器，免重启"
  },
  {
    id: "3",
    label: "方式3·本地直写",
    desc: "免官方接口！直写快应用目录，装后重启生效",
    tag: "免官方"
  },
  {
    id: "4",
    label: "方式4·云端分片",
    desc: "免官方接口！逐文件流式直写，低内存防闪退",
    tag: "防崩溃"
  },
  {
    id: "auto",
    label: "跟随RPK默认",
    desc: "与「RPK 安装策略」中的默认安装方式保持一致"
  }
];

function getSelfUpdateMethodDef(mid) {
  var s = String(mid || "1");
  for (var i = 0; i < SELF_UPDATE_METHODS.length; i++) {
    if (SELF_UPDATE_METHODS[i].id === s) return SELF_UPDATE_METHODS[i];
  }
  return SELF_UPDATE_METHODS[0];
}

function resolveSelfUpdateMethod(appObj, prefs, explicitMethod) {
  var m = String(explicitMethod || (prefs && prefs.selfUpdateMethod) || "1");
  if (m === "1" || m === "2" || m === "3" || m === "4") return m;
  if (m === "auto") return pickRecommendedMethod(appObj, prefs);
  return "1";
}

function getInstallPrefs(cb) {
  var prefs = {
    defaultMethod: "auto", // "auto" | "1" | "2" | "3" | "4"
    selfUpdateMethod: "1", // "1" | "2" | "3" | "4" | "auto"
    writeInterval: 100,
    installType: 0, // 0=user, 1=system
    permMode: "app", // "app" | "all"
    antiCrash: true // NovaStore-style anti-crash guard (default ON, toggleable in Settings)
  };
  cache.getPref("tovi_rpk_def_method", "auto", function (m) {
    prefs.defaultMethod = String(m || "auto");
    cache.getPref("tovi_self_upd_method", "1", function (sm) {
      var sv = String(sm || "1");
      if (sv !== "1" && sv !== "2" && sv !== "3" && sv !== "4" && sv !== "auto") sv = "1";
      prefs.selfUpdateMethod = sv;
      cache.getPref("tovi_rpk_interval", "100", function (iv) {
        var n = parseInt(iv, 10);
        prefs.writeInterval = (!isNaN(n) && n >= 10 && n <= 500) ? n : 100;
        cache.getPref("tovi_rpk_inst_type", "0", function (it) {
          prefs.installType = String(it) === "1" ? 1 : 0;
          cache.getPref("tovi_rpk_perm_mode", "app", function (pm) {
            prefs.permMode = String(pm) === "all" ? "all" : "app";
            cache.getPref("tovi_rpk_anticrash", "1", function (ac) {
              prefs.antiCrash = String(ac) !== "0";
              cb(prefs);
            });
          });
        });
      });
    });
  });
}

function pickRecommendedMethod(appObj, prefs) {
  var dm = prefs && prefs.defaultMethod ? String(prefs.defaultMethod) : "auto";
  if (dm === "1" || dm === "2" || dm === "3" || dm === "4") return dm;
  var sz = Number(appObj && appObj.sizeBytes || 0);
  if (sz > 1024 * 1024 || (appObj && appObj.recommendChunkedWrite)) return "4";
  return "3";
}

// Strict anti-downgrade version comparison (matches server rpk_engine.compare_versions)
function parseSemver(verStr) {
  var s = String(verStr || "").replace(/^\s+|\s+$/g, "");
  if (!s) return [];
  var core = s.split(/[-+_]/)[0];
  var matches = core.match(/\d+/g) || s.match(/\d+/g) || [];
  var out = [];
  for (var i = 0; i < matches.length; i++) out.push(parseInt(matches[i], 10) || 0);
  return out;
}

function cmpNumArr(a, b) {
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) {
    var va = i < a.length ? a[i] : 0;
    var vb = i < b.length ? b[i] : 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function compareVersions(installedCode, installedName, storeCode, storeName) {
  var ic = parseInt(installedCode, 10) || 0;
  var sc = parseInt(storeCode, 10) || 0;
  var inums = parseSemver(installedName);
  var snums = parseSemver(storeName);

  if (ic > 0 && sc > 0) {
    if (sc > ic) {
      if (inums.length && snums.length && cmpNumArr(snums, inums) < 0) return -1;
      return 1;
    }
    if (sc < ic) return -1;
  }
  if (inums.length || snums.length) {
    var c = cmpNumArr(snums, inums);
    if (c !== 0) return c;
    return 0;
  }
  if (sc > ic) return 1;
  if (sc < ic) return -1;
  return 0;
}

function computePermMask(manifestPerms, permMode) {
  if (permMode === "all") return -1;
  var mask = 0;
  function addBit(val) {
    var n = parseInt(val, 10);
    if (!isNaN(n) && n >= 0 && n <= 31) mask |= (1 << n);
  }
  if (manifestPerms && typeof manifestPerms.length === "number") {
    for (var i = 0; i < manifestPerms.length; i++) {
      var item = manifestPerms[i];
      if (typeof item === "number" || typeof item === "string") addBit(item);
      else if (item && typeof item === "object") {
        for (var k in item) {
          if (Object.prototype.hasOwnProperty.call(item, k)) addBit(k);
        }
      }
    }
  } else if (manifestPerms && typeof manifestPerms === "object") {
    for (var k2 in manifestPerms) {
      if (Object.prototype.hasOwnProperty.call(manifestPerms, k2)) addBit(k2);
    }
  }
  return mask === 0 ? 17 : mask;
}

function ensureDir(fileUri, cb) {
  if (!fileMod) { cb(); return; }
  var idx = fileUri.lastIndexOf("/");
  if (idx <= 2) { cb(); return; }
  var dir = fileUri.substring(0, idx);
  try {
    fileMod.access({
      uri: dir,
      success: function () { cb(); },
      fail: function () {
        try {
          fileMod.mkdir({
            uri: dir,
            recursive: true,
            success: function () { cb(); },
            fail: function () { cb(); }
          });
        } catch (e) { cb(); }
      }
    });
  } catch (e2) { cb(); }
}

function updatePackageJson(manifest, pkgName, prefs, onLog, cb) {
  if (!fileMod || !fileMod.readText || !fileMod.writeText) {
    cb(false, "固件不支持读写 system.file");
    return;
  }
  onLog("正在更新 package.json...");
  var permMask = computePermMask(manifest.permissions, prefs && prefs.permMode);
  var instType = (prefs && prefs.installType === 1) ? 1 : 0;

  cache.readJsonFile(PKG_JSON_URI, function (okRead, doc) {
    if (!okRead || !doc || typeof doc !== "object") {
      cb(false, "package.json 解析失败");
      return;
    }
    if (!doc.packageList || typeof doc.packageList.length !== "number") {
      doc.packageList = [];
    }
    var appName = String(manifest.name || pkgName).replace(/^\s+|\s+$/g, "");
    var verName = String(manifest.versionName || manifest.version || "1.0.0").replace(/^\s+|\s+$/g, "");
    var verCode = parseInt(manifest.versionCode, 10) || 1;
    var instWin = "D:\\quickapp\\install\\" + pkgName;
    function normIcon(p) {
      var s = String(p || "").replace(/^\s+|\s+$/g, "");
        if (!s || s === "NULL") return instWin + "\\NULL";
        return instWin + "\\" + s.replace(/^\/+/, "").split("/").join("\\");
      }
      var entry = {
        packageName: pkgName,
        rpkPath: "",
        installPath: instWin,
        dataPath: "D:\\quickapp\\data\\" + pkgName,
        iconPath: normIcon(manifest.icon),
        forbidIconPath: normIcon(manifest.forbiddenIcon),
        smallIconPath: normIcon(manifest.smallIcon),
        version: verName,
        appName: appName,
        nameLength: appName.length,
        packageType: 1,
        installTime: Math.floor(Date.now() / 1000) % 100000,
        installCurTimestamp: Date.now(),
        isForbid: 0,
        versionCode: verCode | 0,
        isHide: 0,
        installType: instType,
        permissions: permMask
      };
      var found = false;
      for (var i = 0; i < doc.packageList.length; i++) {
        if (doc.packageList[i] && doc.packageList[i].packageName === pkgName) {
          doc.packageList[i] = entry;
          found = true;
          break;
        }
      }
      if (!found) doc.packageList.push(entry);
      fileMod.writeText({
        uri: PKG_JSON_URI,
        text: JSON.stringify(doc),
        success: function () {
          onLog("写入完成：" + appName + " v" + verName, 2);
          cb(true, "写入完成，请长按电源键重启手表生效", true);
        },
        fail: function (err, code) {
          cb(false, "写入 package.json 失败(" + String(code || err || "") + ")");
        }
      });
  });
}

// Official App Center 1.9.0 exact storage guard via system.space.getSystemSize()
function checkInstallSpace(sizeBytes, cb) {
  if (!spaceMod || !spaceMod.getSystemSize) {
    cb({ ok: true, warn: "" });
    return;
  }
  var fullSz = Math.max(0, Number(sizeBytes || 0));
  try {
    spaceMod.getSystemSize({
      success: function (e) {
        var total = Number((e && (e.size || e.total)) || 0);
        var free = Number((e && (e.freeSize !== undefined ? e.freeSize : e.free)) || 0);
        if (total <= 0 || free <= 0) {
          cb({ ok: true, warn: "" });
          return;
        }
        var is4G = total > 4000000000;
        var freeMb = (free / (1024 * 1024)).toFixed(1);
        if (fullSz > 0 && free < 2 * fullSz) {
          cb({ ok: false, error: "剩余空间不足(" + freeMb + "MB)，至少需预留2倍安装包空间，请先清理存储" });
          return;
        }
        if ((!is4G && free <= 1048576) || (is4G && free < 10485760)) {
          cb({ ok: false, error: "手表剩余存储过低(" + freeMb + "MB)，为防系统异常已拦截安装，请先清理空间" });
          return;
        }
        var warn = (is4G && free < 20971520) ? ("提示：剩余空间仅 " + freeMb + "MB，建议装完清理缓存") : "";
        cb({ ok: true, warn: warn, freeBytes: free, is4G: is4G });
      },
      fail: function () { cb({ ok: true, warn: "" }); }
    });
  } catch (ex) {
    cb({ ok: true, warn: "" });
  }
}

// Method 1: Native System Installer/Updater via URL (Prefers official pkgMod.update for updates, checks e.result!)
function installMethod1(appObj, onLog, cb) {
  if (!pkgMod || (!pkgMod.install && !pkgMod.update)) {
    cb(false, "本机型固件无原生 system.package 安装接口");
    return;
  }
  var u1 = String((appObj && (appObj.rpkUrl || appObj.rpkFallbackUrl)) || "");
  var u2 = String((appObj && appObj.rpkFallbackUrl && appObj.rpkFallbackUrl !== u1) ? appObj.rpkFallbackUrl : "");
  if (!u1) { cb(false, "缺少安装包地址"); return; }

  function invokeNative(urlStr, useUpdate, isFb) {
    var fnName = (useUpdate && pkgMod.update) ? "update" : "install";
    onLog((isFb ? "切换备用地址" : "") + (fnName === "update" ? "调用官方覆盖更新接口(update)..." : "正在调用系统安装器直装..."));
    try {
      pkgMod[fnName]({
        path: urlStr,
        success: function (res) {
          if (res && res.result === false) {
            if (useUpdate && pkgMod.install) {
              invokeNative(urlStr, false, isFb);
              return;
            }
            if (!isFb && u2) { invokeNative(u2, !!(appObj && appObj.isUpdate), true); return; }
            cb(false, "系统安装器返回 result=false（安装被拒绝或签名/空间异常）");
            return;
          }
          onLog("系统安装器执行完成，应用已直接生效", 2);
          cb(true, "安装完成，应用已直接生效（无需重启）", false);
        },
        fail: function (err, code) {
          if (useUpdate && pkgMod.install) {
            invokeNative(urlStr, false, isFb);
            return;
          }
          if (!isFb && u2) { invokeNative(u2, !!(appObj && appObj.isUpdate), true); return; }
          cb(false, "系统安装器返回失败(" + String(code || err || "") + ")");
        }
      });
    } catch (e) {
      if (useUpdate && pkgMod.install) {
        invokeNative(urlStr, false, isFb);
        return;
      }
      if (!isFb && u2) { invokeNative(u2, !!(appObj && appObj.isUpdate), true); return; }
      cb(false, "调用异常: " + String(e));
    }
  }

  checkInstallSpace(appObj && appObj.sizeBytes, function (sp) {
    if (!sp.ok) { cb(false, sp.error); return; }
    if (sp.warn) onLog(sp.warn);
    invokeNative(u1, !!(appObj && appObj.isUpdate), false);
  });
}

// Method 2: Download to local cache first, then invoke Native System Installer/Updater (Checks e.result!)
function installMethod2(appObj, onLog, cb) {
  if (!pkgMod || (!pkgMod.install && !pkgMod.update)) {
    cb(false, "本机型固件无原生 system.package 安装接口");
    return;
  }
  if (!reqMod || !reqMod.download) {
    cb(false, "固件无 system.request.download 接口，请换用方式3或方式4");
    return;
  }
  var urls2 = [];
  var rawFast2 = String((appObj && appObj.fastS3Url) || "");
  var rawU1_2 = String((appObj && appObj.rpkUrl) || "");
  var rawU2_2 = String((appObj && appObj.rpkFallbackUrl) || "");
  if (rawFast2) urls2.push(rawFast2);
  if (rawU1_2 && urls2.indexOf(rawU1_2) < 0) urls2.push(rawU1_2);
  if (rawU2_2 && urls2.indexOf(rawU2_2) < 0) urls2.push(rawU2_2);
  if (!urls2.length) { cb(false, "缺少安装包地址"); return; }

  function dlAndInstall(uIdx) {
    var urlStr = urls2[uIdx];
    var localUri = "internal://cache/tovi_rpk_" + Date.now() + ".rpk";
    onLog(uIdx === 0 ? (rawFast2 ? "正在经华东极速CDN下载到本地缓存..." : "正在下载安装包到本地缓存...") : ("切换备用线路(" + (uIdx + 1) + "/" + urls2.length + ")下载缓存..."));
    try {
      reqMod.download({
        url: urlStr,
        filename: localUri,
        success: function (dres) {
          var tok = dres && dres.token;
          if (!tok || !reqMod.onDownloadComplete) {
            if (uIdx + 1 < urls2.length) { dlAndInstall(uIdx + 1); return; }
            cb(false, "系统下载器未返回任务句柄，请切换方式3直装");
            return;
          }
          var m2Done = false;
          var m2Wd = setTimeout(function () {
            if (m2Done) return;
            m2Done = true;
            if (uIdx + 1 < urls2.length) { dlAndInstall(uIdx + 1); return; }
            cb(false, "缓存下载超时(60s)，请切换方式3重试");
          }, 60000);
          reqMod.onDownloadComplete({
            token: tok,
            success: function (cres) {
              if (m2Done) return;
              m2Done = true;
              clearTimeout(m2Wd);
              var finalUri = (cres && cres.uri) || localUri;
              onLog("本地缓存下载完成，正在调起系统安装器...");
              invokePkg(finalUri, !!(appObj && appObj.isUpdate));
            },
            fail: function (err, code) {
              if (m2Done) return;
              m2Done = true;
              clearTimeout(m2Wd);
              if (uIdx + 1 < urls2.length) { dlAndInstall(uIdx + 1); return; }
              cb(false, "下载失败(" + String(code || err || "") + ")");
            }
          });
        },
        fail: function (err, code) {
          if (uIdx + 1 < urls2.length) { dlAndInstall(uIdx + 1); return; }
          cb(false, "下载启动失败(" + String(code || err || "") + ")");
        }
      });
    } catch (eDl2) {
      if (uIdx + 1 < urls2.length) { dlAndInstall(uIdx + 1); return; }
      cb(false, "下载异常(" + String(eDl2 || "") + ")");
    }
  }

  function invokePkg(uri, useUpdate) {
    var fnName = (useUpdate && pkgMod.update) ? "update" : "install";
    try {
      pkgMod[fnName]({
        path: uri,
        success: function (res) {
          if (res && res.result === false) {
            if (useUpdate && pkgMod.install) {
              invokePkg(uri, false);
              return;
            }
            try { fileMod && fileMod.delete && fileMod.delete({ uri: uri }); } catch (e0) {}
            cb(false, "本地缓存安装返回 result=false（安装被系统拒绝）");
            return;
          }
          try { fileMod && fileMod.delete && fileMod.delete({ uri: uri }); } catch (e) {}
          onLog("缓存安装完成，应用已直接生效", 2);
          cb(true, "安装完成，应用已直接生效（无需重启）", false);
        },
        fail: function (err, code) {
          if (useUpdate && pkgMod.install) {
            invokePkg(uri, false);
            return;
          }
          try { fileMod && fileMod.delete && fileMod.delete({ uri: uri }); } catch (e) {}
          cb(false, "本地缓存安装失败(" + String(code || err || "") + ")");
        }
      });
    } catch (e2) {
      if (useUpdate && pkgMod.install) {
        invokePkg(uri, false);
        return;
      }
      cb(false, "安装器调用异常: " + String(e2));
    }
  }

  checkInstallSpace(appObj && appObj.sizeBytes, function (sp) {
    if (!sp.ok) { cb(false, sp.error); return; }
    if (sp.warn) onLog(sp.warn);
    dlAndInstall(0);
  });
}

// Method 3: Native C++ system.zip Turbo Unzip (1070+) with Pure-JS miniUnzip Fallback -> D:/quickapp/install/<pkg> + package.json
function installMethod3(appObj, prefs, onLog, cb) {
  if (!fileMod || (!fileMod.writeArrayBuffer && !(zipMod && zipMod.decompress))) {
    cb(false, "当前固件缺少文件写入或解压接口");
    return;
  }
  var urls3 = [];
  var rawFast3 = String((appObj && appObj.fastS3Url) || "");
  var rawU1_3 = String((appObj && appObj.rpkUrl) || "");
  var rawU2_3 = String((appObj && appObj.rpkFallbackUrl) || "");
  if (rawFast3) urls3.push(rawFast3);
  if (rawU1_3 && urls3.indexOf(rawU1_3) < 0) urls3.push(rawU1_3);
  if (rawU2_3 && urls3.indexOf(rawU2_3) < 0) urls3.push(rawU2_3);
  if (!urls3.length) { cb(false, "缺少安装包地址"); return; }
  var u1 = urls3[0];
  var u2 = urls3.length > 1 ? urls3[1] : "";

  var antiCrash = !prefs || prefs.antiCrash !== false;
  var baseInterval = (prefs && prefs.writeInterval) || 100;
  var interval = antiCrash ? Math.max(100, baseInterval) : Math.max(15, Math.min(40, baseInterval));
  var logStep = antiCrash ? 5 : 2;
  var origCb = cb;
  var settledM3 = false;
  cb = function (ok, msg, needReboot) {
    if (settledM3) return;
    settledM3 = true;
    if (antiCrash) {
      try {
        var pgRel = toviRequire("perfGuard");
        if (pgRel && pgRel.releaseWakeLock) pgRel.releaseWakeLock("rpkInst3");
        else if (xtcMod && xtcMod.setAliveWhenScreenOff) xtcMod.setAliveWhenScreenOff({ aliveWhenScreenOff: false, isAlive: false, success: function () {}, fail: function () {} });
      } catch (eRel) {}
    }
    if (origCb) origCb(ok, msg, needReboot);
  };
  if (antiCrash) {
    try {
      var pgAcq = toviRequire("perfGuard");
      if (pgAcq && pgAcq.acquireWakeLock) pgAcq.acquireWakeLock("rpkInst3", 150000);
      else if (xtcMod && xtcMod.setAliveWhenScreenOff) xtcMod.setAliveWhenScreenOff({ aliveWhenScreenOff: true, isAlive: true, success: function () {}, fail: function () {} });
    } catch (e0) {}
  }

  function startJsFallback(reason) {
    if (reason) onLog(reason);
    if (!fetchMod || !fetchMod.fetch || !fileMod || !fileMod.writeArrayBuffer) {
      cb(false, "当前固件不支持纯JS解压直写，请换用方式4");
      return;
    }
    onLog(antiCrash ? ("纯JS防崩溃直写 (" + interval + "ms · 低内存保护)") : ("纯JS极速直写 (" + interval + "ms)"));
    fetchBinIdx(0);
  }

  // Fast Path: Official XTC C++ system.zip.decompress (zero JS RAM spike, 10x faster)
  var hintPkg = String((appObj && appObj.packageName) || "").replace(/^\s+|\s+$/g, "");
  var canNativeZip = !!(
    zipMod && zipMod.decompress &&
    reqMod && reqMod.download && reqMod.onDownloadComplete &&
    fileMod && fileMod.readText &&
    /^[A-Za-z0-9._-]{2,80}$/.test(hintPkg)
  );

  function tryNativeZipIdx(uIdx) {
    var urlStr = urls3[uIdx];
    var localUri = "internal://cache/tovi_z_" + Date.now() + ".rpk";
    var dstDir = "D:/quickapp/install/" + hintPkg;
    onLog(uIdx === 0 ? (rawFast3 ? "华东极速CDN下载 + 原生C++解压..." : "启用原生 C++ 解压引擎，下载安装包...") : ("切换备用线路(" + (uIdx + 1) + "/" + urls3.length + ")极速下载..."));
    try {
      reqMod.download({
        url: urlStr,
        filename: localUri,
        success: function (dres) {
          var tok = dres && dres.token;
          if (!tok) {
            startJsFallback("下载器未返回令牌，切换纯JS兼容解压...");
            return;
          }
          reqMod.onDownloadComplete({
            token: tok,
            success: function (cres) {
              var srcUri = (cres && cres.uri) || localUri;
              onLog("下载完成，原生 C++ 极速解压中...");
              function doDecompress() {
                try {
                  zipMod.decompress({
                    srcUri: srcUri,
                    dstUri: dstDir + "/",
                    success: function () {
                      try { fileMod.delete && fileMod.delete({ uri: srcUri }); } catch (e1) {}
                      cache.readJsonFile(dstDir + "/manifest.json", function (okMf, mf) {
                        if (!okMf || !mf || !mf.package) {
                          startJsFallback("解压结构为嵌套包，自动切换纯JS兼容解压...");
                          return;
                        }
                        var realPkg = String(mf.package).replace(/^\s+|\s+$/g, "");
                        if (realPkg !== hintPkg) {
                          startJsFallback("包名不一致，切换纯JS兼容解压...");
                          return;
                        }
                        var tgtCode = parseInt(appObj && appObj.versionCode, 10) || 0;
                        var tgtVer = String((appObj && appObj.versionName) || "");
                        var extCode = parseInt(mf.versionCode, 10) || 0;
                        var extVer = String(mf.versionName || mf.version || "");
                        if ((tgtCode > 0 || tgtVer) && compareVersions(extCode, extVer, tgtCode, tgtVer) > 0) {
                          startJsFallback("原生解压未覆盖旧版(当前v" + (extVer || extCode) + ")，自动切换纯JS逐文件覆写...");
                          return;
                        }
                        onLog("原生 C++ 解压校验通过(v" + (extVer || extCode) + ")，正在登记应用清单...");
                        updatePackageJson(mf, realPkg, prefs, onLog, cb);
                      });
                    },
                    fail: function () {
                      try { fileMod.delete && fileMod.delete({ uri: srcUri }); } catch (e3) {}
                      startJsFallback("原生解压引擎不可用，自动切换纯JS兼容解压...");
                    }
                  });
                } catch (e4) {
                  try { fileMod.delete && fileMod.delete({ uri: srcUri }); } catch (e5) {}
                  startJsFallback("原生解压异常，自动切换纯JS兼容解压...");
                }
              }
              ensureDir(dstDir + "/manifest.json", doDecompress);
            },
            fail: function () {
              if (uIdx + 1 < urls3.length) { tryNativeZipIdx(uIdx + 1); return; }
              startJsFallback("缓存下载失败，切换纯JS兼容解压...");
            }
          });
        },
        fail: function () {
          if (uIdx + 1 < urls3.length) { tryNativeZipIdx(uIdx + 1); return; }
          startJsFallback("缓存下载启动失败，切换纯JS兼容解压...");
        }
      });
    } catch (e6) {
      startJsFallback("原生下载异常，切换纯JS兼容解压...");
    }
  }

  function fetchBinIdx(uIdx) {
    var urlStr = urls3[uIdx];
    var isFb = uIdx > 0;
    if (urlStr.indexOf("http://") !== 0 && urlStr.indexOf("https://") !== 0) {
      if (!fileMod || !fileMod.readArrayBuffer) { cb(false, "固件不支持读取本地 RPK 文件"); return; }
      onLog("正在读取手表本地 RPK 文件...");
      fileMod.readArrayBuffer({
        uri: urlStr,
        success: function (res) {
          var bytes = null;
          try { bytes = res.buffer instanceof Uint8Array ? res.buffer : new Uint8Array(res.buffer); } catch (e) { bytes = null; }
          if (!bytes || bytes.length < 64) { cb(false, "本地 RPK 文件为空或损坏"); return; }
          onLog("读取完成 (" + (bytes.length / 1024).toFixed(1) + "KB)，正在本地解压...");
          unpackAndWrite(bytes);
        },
        fail: function (err, code) { cb(false, "读取本地 RPK 失败(" + String(code || err || "") + ")"); }
      });
      return;
    }
    onLog(isFb ? "切换备用线路拉取 RPK..." : "正在下载 RPK 二进制数据...");
    fetchMod.fetch({
      url: urlStr,
      responseType: "arraybuffer",
      success: function (res) {
        var bytes = null;
        try { bytes = res.data instanceof Uint8Array ? res.data : new Uint8Array(res.data); } catch (e) { bytes = null; }
        if (!bytes || bytes.length < 64) {
          if (uIdx + 1 < urls3.length) { fetchBinIdx(uIdx + 1); return; }
          cb(false, "下载数据为空或损坏");
          return;
        }
        onLog("下载完成 (" + (bytes.length / 1024).toFixed(1) + "KB)，正在本地解压...");
        unpackAndWrite(bytes);
      },
      fail: function (err, code) {
        if (uIdx + 1 < urls3.length) { fetchBinIdx(uIdx + 1); return; }
        cb(false, "网络下载失败(" + String(code || err || "") + ")");
      }
    });
  }

  function unpackAndWrite(bytes) {
    var z = null;
    try {
      z = miniUnzip.unzip(bytes);
    } catch (e) {
      if (antiCrash && appObj && appObj.id) {
        onLog("防崩溃机制触发：本地解压内存不足，自动切换云端分片直写...", 1);
        installMethod4(appObj, prefs, onLog, cb);
        return;
      }
      cb(false, "本地解压失败: " + (e && e.message ? e.message : String(e)));
      return;
    }
    var mf = null;
    try { mf = z.readJson("manifest.json"); } catch (e1) { mf = null; }
    if (!mf) {
      for (var i = 0; i < z.names.length; i++) {
        if (/\.rpk$/i.test(z.names[i])) {
          try {
            z = miniUnzip.unzip(z.readBytes(z.names[i]));
            mf = z.readJson("manifest.json");
          } catch (e2) { mf = null; }
          break;
        }
      }
    }
    if (!mf || !mf.package) {
      cb(false, "安装包缺少有效 manifest.json");
      return;
    }
    var pkgName = String(mf.package).replace(/^\s+|\s+$/g, "");
    if (!/^[A-Za-z0-9._-]{2,80}$/.test(pkgName)) {
      cb(false, "非法包名: " + pkgName);
      return;
    }
    var files = [];
    for (var j = 0; j < z.names.length; j++) {
      var n = z.names[j];
      if (n && n.charAt(n.length - 1) !== "/") files.push(n);
    }
    var baseDir = "D:/quickapp/install/" + pkgName;
    onLog("解压成功，共 " + files.length + " 个文件，开始逐个写入...");

    var fails = 0;
    function writeNext(idx) {
      if (idx >= files.length) {
        if (fails > 0) {
          cb(false, "有 " + fails + " 个文件写入失败，请重试或改用云端分片直写");
          return;
        }
        updatePackageJson(mf, pkgName, prefs, onLog, cb);
        return;
      }
      var rel = files[idx];
      var dest = baseDir + "/" + rel;
      var dataBytes = null;
      try { dataBytes = z.readBytes(rel); } catch (e) { dataBytes = null; }
      if (idx === 0 || idx === files.length - 1 || (idx + 1) % logStep === 0) {
        onLog("写入 " + (idx + 1) + "/" + files.length + " " + rel);
      }
      if (!dataBytes) {
        fails += 1;
        setTimeout(function () { writeNext(idx + 1); }, interval);
        return;
      }
      ensureDir(dest, function () {
        fileMod.writeArrayBuffer({
          uri: dest,
          buffer: dataBytes,
          success: function () { dataBytes = null; setTimeout(function () { writeNext(idx + 1); }, interval); },
          fail: function () { dataBytes = null; fails += 1; setTimeout(function () { writeNext(idx + 1); }, interval); }
        });
      });
    }
    writeNext(0);
  }

  checkInstallSpace(appObj && appObj.sizeBytes, function (sp) {
    if (!sp.ok) { cb(false, sp.error); return; }
    if (sp.warn) onLog(sp.warn);
    if (canNativeZip) {
      tryNativeZipIdx(0);
    } else {
      startJsFallback("");
    }
  });
}

// Method 4: Cloud Pre-Unpacked Chunked Direct Write (Zero OOM for large RPKs)
function installMethod4(appObj, prefs, onLog, cb) {
  if (!fetchMod || !fetchMod.fetch || !fileMod || !fileMod.writeArrayBuffer) {
    cb(false, "当前固件缺少 fetch 或 file 写入接口");
    return;
  }
  var appId = String((appObj && appObj.id) || "");
  if (!appId) { cb(false, "缺少应用 ID"); return; }
  var interval = (prefs && prefs.writeInterval) || 50;

  onLog("请求服务端预解压文件清单...");
  var reqVerCode = Number((appObj && appObj.versionCode) || 0);
  cache.getApiBase(function (apiBase) {
    api.getRpkFilesManifest(appId, reqVerCode, function (ok, res, err) {
      if (!ok || !res || !res.data || !res.data.files) {
        cb(false, "获取云端文件清单失败: " + String(err || (res && res.error) || ""));
        return;
      }
      var mf = res.data.manifest || {};
      var pkgName = String(mf.package || res.packageName || (appObj && appObj.packageName) || "").replace(/^\s+|\s+$/g, "");
      if (!/^[A-Za-z0-9._-]{2,80}$/.test(pkgName)) {
        cb(false, "包名无效: " + pkgName);
        return;
      }
      var files = res.data.files || [];
      var verCode = Number(res.data.versionCode || (appObj && appObj.versionCode) || 1);
      var baseDir = "D:/quickapp/install/" + pkgName;
      onLog("云端解压就绪，共 " + files.length + " 个文件，流式写入中...");

      var fails = 0;
      function pullNext(idx) {
        if (idx >= files.length) {
          if (fails > 0) {
            cb(false, "流式写入失败 " + fails + " 个文件，请检查网络后重试");
            return;
          }
          updatePackageJson(mf, pkgName, prefs, onLog, cb);
          return;
        }
        var rel = String(files[idx].path || "");
        var dest = baseDir + "/" + rel;
        if (idx === 0 || idx === files.length - 1 || (idx + 1) % 4 === 0) {
          onLog("流式写入 " + (idx + 1) + "/" + files.length + " " + rel);
        }
        var fileUrl = apiBase + "/api/v1/rpk/" + encodeURIComponent(appId) + "/file?ver=" + verCode + "&p=" + encodeURIComponent(rel);
        cache.getPref("tovi_watch_token", "", function (wtok) {
          var fHdr = { "X-Tovi-Client": "watch" };
          if (wtok) fHdr["X-Watch-Token"] = String(wtok);
          fetchMod.fetch({
            url: fileUrl,
            header: fHdr,
            responseType: "arraybuffer",
            success: function (fres) {
              var fcode = Number(fres && fres.code || 200);
              var bytes = null;
              try { bytes = fres.data instanceof Uint8Array ? fres.data : new Uint8Array(fres.data); } catch (e) { bytes = null; }
              if (fcode < 200 || fcode >= 300 || !bytes) {
                cb(false, "云端分片拉取失败(" + rel + ", HTTP " + fcode + ")");
                return;
              }
              ensureDir(dest, function () {
                fileMod.writeArrayBuffer({
                  uri: dest,
                  buffer: bytes,
                  success: function () { setTimeout(function () { pullNext(idx + 1); }, interval); },
                  fail: function () { cb(false, "分片写入手表失败(" + rel + ")"); }
                });
              });
            },
            fail: function () {
              cb(false, "分片网络异常(" + rel + ")");
            }
          });
        });
      }
      pullNext(0);
    });
  });
}

function _scanInstallDirApps(cb) {
  if (!fileMod || !fileMod.list) {
    cb(false, [], "本机型不支持读取安装目录");
    return;
  }
  try {
    fileMod.list({
      uri: "D:/quickapp/install",
      success: function (res) {
        var arr = (res && res.fileList) ? res.fileList : [];
        var dirs = [];
        var i, f, u, nm;
        for (i = 0; i < arr.length; i++) {
          f = arr[i] || {};
          u = String(f.uri || "").replace(/\/+$/, "");
          if (!u) continue;
          nm = u.split("/").pop() || "";
          if (!nm || nm.indexOf(".") < 0) continue;
          if (/\.(rpk|zip|json|txt|png|jpg|bin)$/i.test(nm)) continue;
          dirs.push({ uri: u, pkg: nm });
        }
        if (!dirs.length) {
          cb(false, [], "未检测到已装快应用目录");
          return;
        }
        var out = [];
        var idx = 0;
        function nextOne() {
          if (idx >= dirs.length) {
            cb(out.length > 0, out, out.length > 0 ? "" : "未读取到已装应用");
            return;
          }
          var d = dirs[idx++];
          function pushEntry(m) {
            var pn = String((m && m.package) || d.pkg);
            var isProt = !!PROTECTED_PKGS[pn] || pn.indexOf("com.xtc.sys") === 0;
            var ic = (m && m.icon) ? String(m.icon) : "";
            var iconUri = ic ? (d.uri + (ic.charAt(0) === "/" ? ic : ("/" + ic))) : "";
            out.push({
              packageName: pn,
              appName: String((m && m.name) || pn),
              version: String((m && m.versionName) || "1.0.0"),
              versionCode: parseInt((m && m.versionCode) || 0, 10) || 0,
              installType: 0,
              permissions: 0,
              iconUri: iconUri,
              isProtected: isProt,
              hasUpdate: false,
              storeVersionName: "",
              storeAppId: ""
            });
            nextOne();
          }
          if (!fileMod.readText) { pushEntry(null); return; }
          try {
            fileMod.readText({
              uri: d.uri + "/manifest.json",
              success: function (mr) {
                var mj = null;
                try { mj = JSON.parse((mr && mr.text) || "{}"); } catch (e1) {}
                pushEntry(mj);
              },
              fail: function () { pushEntry(null); }
            });
          } catch (e2) { pushEntry(null); }
        }
        nextOne();
      },
      fail: function (err, code) {
        cb(false, [], "读取安装目录失败(" + String(code || err || "") + ")");
      }
    });
  } catch (e0) {
    cb(false, [], "读取安装目录异常");
  }
}

function _readDiskManifest(pkgName, cb) {
  var pn = String(pkgName || "").replace(/^\s+|\s+$/g, "");
  if (!pn || !cache || !cache.readJsonFile) { cb(null); return; }
  cache.readJsonFile("D:/quickapp/install/" + pn + "/manifest.json", function (ok, mj) {
    if (!ok || !mj || typeof mj !== "object") { cb(null); return; }
    var verName = String(mj.versionName || mj.version || "").replace(/^\s+|\s+$/g, "");
    var verCode = parseInt(mj.versionCode, 10) || 0;
    if (!verName && !verCode) { cb(null); return; }
    cb({
      packageName: String(mj.package || pn),
      appName: String(mj.name || ""),
      version: verName || String(verCode),
      versionCode: verCode
    });
  });
}

function _applyDiskManifestTruth(entry, diskMf) {
  if (!entry || !diskMf) return entry;
  // Ground truth: D:/quickapp/install/<pkg>/manifest.json reflects the actual code on disk
  // even if the OS RAM cache later flushed an older package.json entry back onto flash!
  if (diskMf.version) entry.version = diskMf.version;
  if (diskMf.versionCode > 0) entry.versionCode = diskMf.versionCode;
  if (diskMf.appName && (!entry.appName || entry.appName === entry.packageName)) entry.appName = diskMf.appName;
  entry.fromDiskManifest = true;
  entry.fromNativeProbe = false;
  return entry;
}

function _enrichListWithDiskManifests(list, cb) {
  if (!list || !list.length || !cache || !cache.readJsonFile) { cb(list || []); return; }
  var i = 0;
  function step() {
    if (i >= list.length) { cb(list); return; }
    var cur = list[i++];
    if (!cur || !cur.packageName || cur.installType === 1) { step(); return; }
    _readDiskManifest(cur.packageName, function (dmf) {
      if (dmf) _applyDiskManifestTruth(cur, dmf);
      step();
    });
  }
  step();
}

function listInstalledQuickApps(cb) {
  function fromDoc(doc) {
    var list = [];
    for (var i = 0; i < doc.packageList.length; i++) {
      var it = doc.packageList[i];
      if (!it || !it.packageName) continue;
      var pn = String(it.packageName);
      var isProt = !!PROTECTED_PKGS[pn] || pn.indexOf("com.xtc.sys") === 0;
      var iconUri = "";
      if (it.iconPath && String(it.iconPath).indexOf("NULL") < 0) {
        iconUri = String(it.iconPath).replace(/\\/g, "/");
      }
      list.push({
        packageName: pn,
        appName: String(it.appName || pn),
        version: String(it.version || it.versionName || "1.0.0"),
        versionCode: parseInt(it.versionCode, 10) || 0,
        installType: Number(it.installType || 0),
        permissions: Number(it.permissions || 0),
        iconUri: iconUri,
        isProtected: isProt,
        hasUpdate: false,
        storeVersionName: "",
        storeAppId: ""
      });
    }
    return list;
  }
  function _listViaNativePkg(cbNative) {
    if (!pkgMod || !pkgMod.getAllInstalled) {
      cbNative(false, []);
      return;
    }
    try {
      pkgMod.getAllInstalled({
        success: function (res) {
          var raw = (res && (res.allInstall || res.list)) ? (res.allInstall || res.list) : [];
          var out = [];
          for (var i = 0; i < raw.length; i++) {
            var it = raw[i];
            if (!it || !it.packageName) continue;
            var pn = String(it.packageName);
            var isProt = !!PROTECTED_PKGS[pn] || pn.indexOf("com.xtc.sys") === 0;
            out.push({
              packageName: pn,
              appName: String(it.appName || it.name || pn),
              version: String(it.versionName || it.version || "已安装"),
              versionCode: parseInt(it.versionCode, 10) || 0,
              installType: Number(it.installType || 0),
              permissions: 0,
              iconUri: "",
              isForbid: !!it.isForbid,
              isProtected: isProt,
              hasUpdate: false,
              storeVersionName: "",
              storeAppId: "",
              fromNativePkg: true
            });
          }
          cbNative(out.length > 0, out);
        },
        fail: function () { cbNative(false, []); }
      });
    } catch (eN) {
      cbNative(false, []);
    }
  }
  function tryDirFallback(prevMsg) {
    _scanInstallDirApps(function (dok, dlist) {
      if (dok && dlist.length > 0) {
        cb(true, dlist, "");
        return;
      }
      _listViaNativePkg(function (nok, nlist) {
        if (nok && nlist.length > 0) cb(true, nlist, "");
        else cb(false, [], prevMsg || "读取已安装列表失败");
      });
    });
  }
  if (!fileMod || !fileMod.readText) {
    tryDirFallback("本机型不支持读取 package.json");
    return;
  }
  if (cache && cache.readJsonFile) {
    cache.readJsonFile(PKG_JSON_URI, function (ok, doc) {
      if (ok && doc && doc.packageList && typeof doc.packageList.length === "number") {
        _enrichListWithDiskManifests(fromDoc(doc), function (enriched) {
          cb(true, enriched, "");
        });
      } else {
        tryDirFallback("读取已安装列表失败");
      }
    });
    return;
  }
  fileMod.readText({
    uri: PKG_JSON_URI,
    success: function (res) {
      var doc = null;
      try { doc = JSON.parse((res && res.text) || "{}"); } catch (e) { doc = null; }
      if (!doc || !doc.packageList || typeof doc.packageList.length !== "number") {
        tryDirFallback("package.json 解析失败");
        return;
      }
      cb(true, fromDoc(doc), "");
    },
    fail: function (err, code) {
      tryDirFallback("读取已安装列表失败(" + String(code || err || "") + ")");
    }
  });
}

function uninstallQuickApp(pkgName, cb) {
  var pn = String(pkgName || "").replace(/^\s+|\s+$/g, "");
  if (!pn) { cb(false, "包名为空"); return; }
  if (PROTECTED_PKGS[pn] || pn.indexOf("com.xtc.sys") === 0) {
    cb(false, "受保护的系统应用或 Tovi Play 自身禁止卸载");
    return;
  }
  function doDirectUninstall() {
    if (!fileMod || !fileMod.readText || !fileMod.writeText) {
      cb(false, "固件不支持卸载写盘操作");
      return;
    }
    cache.readJsonFile(PKG_JSON_URI, function (okRead, doc) {
      if (!okRead || !doc || !doc.packageList) { cb(false, "package.json 解析失败"); return; }
      var idx = -1;
      for (var i = 0; i < doc.packageList.length; i++) {
        if (doc.packageList[i] && doc.packageList[i].packageName === pn) { idx = i; break; }
      }
      if (idx < 0) { cb(false, "未找到该应用记录"); return; }
      doc.packageList.splice(idx, 1);
      fileMod.writeText({
        uri: PKG_JSON_URI,
        text: JSON.stringify(doc),
        success: function () {
          function rmData() {
            if (!fileMod.rmdir) { cb(true, "已卸载 " + pn + "，重启手表后桌面图标消失"); return; }
            fileMod.rmdir({
              uri: "D:/quickapp/data/" + pn,
              recursive: true,
              success: function () { cb(true, "已彻底卸载 " + pn + "，重启手表生效"); },
              fail: function () { cb(true, "已卸载 " + pn + "，重启手表生效"); }
            });
          }
          if (!fileMod.rmdir) { rmData(); return; }
          fileMod.rmdir({
            uri: "D:/quickapp/install/" + pn,
            recursive: true,
            success: rmData,
            fail: rmData
          });
        },
        fail: function (err, code) { cb(false, "更新 package.json 失败(" + String(code || err || "") + ")"); }
      });
    });
  }
  // Prefer official App Center 1.9.0 native system.package.uninstall (instant, no reboot!)
  if (pkgMod && pkgMod.uninstall) {
    try {
      pkgMod.uninstall({
        packageName: pn,
        success: function (res) {
          if (!res || res.result !== false) {
            cb(true, "已通过官方接口直接卸载 " + pn + "（无需重启）");
            return;
          }
          doDirectUninstall();
        },
        fail: function () { doDirectUninstall(); }
      });
      return;
    } catch (eU) {}
  }
  doDirectUninstall();
}

function hasInstalledFast(pkgName, cb) {
  var pn = String(pkgName || "").replace(/^\s+|\s+$/g, "");
  if (!pn) { cb(false); return; }
  if (pkgMod && pkgMod.hasInstalled) {
    try {
      pkgMod.hasInstalled({
        packageName: pn,
        success: function (res) {
          var hit = !!(res && (res.result === true || res.result === 1 || res === true));
          cb(hit);
        },
        fail: function () { cb(false); }
      });
      return;
    } catch (e) {}
  }
  cb(false);
}

function findInstalledQuickApp(pkgName, cb) {
  var pn = String(pkgName || "").replace(/^\s+|\s+$/g, "");
  if (!pn) { cb(null); return; }
  // Always read on-disk install/<pkg>/manifest.json so stale OS-reverted package.json can never trigger false update prompts
  _readDiskManifest(pn, function (diskMf) {
    listInstalledQuickApps(function (ok, list) {
      if (ok && list && list.length) {
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].packageName === pn) {
            cb(diskMf ? _applyDiskManifestTruth(list[i], diskMf) : list[i]);
            return;
          }
        }
        if (diskMf) {
          cb({
            packageName: pn,
            appName: diskMf.appName || pn,
            version: diskMf.version,
            versionCode: diskMf.versionCode,
            installType: 0,
            permissions: 0,
            isProtected: !!PROTECTED_PKGS[pn] || pn.indexOf("com.xtc.sys") === 0,
            fromDiskManifest: true
          });
          return;
        }
        cb(null);
        return;
      }
      if (diskMf) {
        cb({
          packageName: pn,
          appName: diskMf.appName || pn,
          version: diskMf.version,
          versionCode: diskMf.versionCode,
          installType: 0,
          permissions: 0,
          isProtected: !!PROTECTED_PKGS[pn] || pn.indexOf("com.xtc.sys") === 0,
          fromDiskManifest: true
        });
        return;
      }
      // Fallback on restricted firmware where package.json is unreadable: probe native system.package.hasInstalled
      hasInstalledFast(pn, function (hit) {
        if (!hit) { cb(null); return; }
        cb({
          packageName: pn,
          appName: pn,
          version: "已安装",
          versionCode: 0,
          isProtected: !!PROTECTED_PKGS[pn],
          fromNativeProbe: true
        });
      });
    });
  });
}

module.exports = {
  METHOD_DEFS: METHOD_DEFS,
  SELF_UPDATE_METHODS: SELF_UPDATE_METHODS,
  getMethodDef: getMethodDef,
  getSelfUpdateMethodDef: getSelfUpdateMethodDef,
  resolveSelfUpdateMethod: resolveSelfUpdateMethod,
  checkInstallSpace: checkInstallSpace,
  getInstallPrefs: getInstallPrefs,
  pickRecommendedMethod: pickRecommendedMethod,
  compareVersions: compareVersions,
  installMethod1: installMethod1,
  installMethod2: installMethod2,
  installMethod3: installMethod3,
  installMethod4: installMethod4,
  listInstalledQuickApps: listInstalledQuickApps,
  hasInstalledFast: hasInstalledFast,
  findInstalledQuickApp: findInstalledQuickApp,
  uninstallQuickApp: uninstallQuickApp
};
