function nativeMod(name) {
  try {
    var m = $app_require$("@app-module/" + name);
    return m && m.default ? m.default : m;
  } catch (e) {
    return null;
  }
}

var storage = nativeMod("system.storage");
var fileMod = nativeMod("system.file");

var DEFAULT_API_BASE = "https://api.example.com";
var FALLBACK_API_BASE = "https://play.example.com";
var DEFAULT_DL_BASE = "https://api.example.com/z";
var CAT_FILE_URI = "internal://cache/tovi_cat_v2.json";
var INST_FILE_URI = "internal://cache/tovi_inst_v1.json";
var _primaryDegradedUntil = 0;
var _serverPreferHkDirect = false;

var _memPrefs = {};
var _memLoaded = {};

function getPref(key, fallback, cb) {
  var k = String(key).slice(0, 32);
  var fb = String(fallback !== undefined && fallback !== null ? fallback : "");
  if (_memLoaded[k]) {
    var cached = _memPrefs[k];
    cb((cached !== undefined && cached !== null && cached !== "") ? cached : fb);
    return;
  }
  if (!storage || !storage.get) {
    cb(fb);
    return;
  }
  var settled = false;
  var guard = null;
  function finish(val, fromNative) {
    if (settled) return;
    settled = true;
    if (guard) { clearTimeout(guard); guard = null; }
    var raw = (val !== undefined && val !== null) ? String(val) : "";
    if (fromNative) {
      _memLoaded[k] = true;
      _memPrefs[k] = raw;
    }
    cb(raw !== "" ? raw : fb);
  }
  try {
    guard = setTimeout(function () { finish("", false); }, 500);
    storage.get({
      key: k,
      default: "",
      success: function (val) { finish(val, true); },
      fail: function () { finish("", false); }
    });
  } catch (e) {
    finish("", false);
  }
}

function setPref(key, val, cb) {
  var k = String(key).slice(0, 32);
  var v = String(val || "").slice(0, 512);
  _memLoaded[k] = true;
  _memPrefs[k] = v;
  if (!storage || !storage.set) {
    if (cb) cb(false);
    return;
  }
  try {
    storage.set({
      key: k,
      value: v,
      success: function () { if (cb) cb(true); },
      fail: function () { if (cb) cb(false); }
    });
  } catch (e) {
    if (cb) cb(false);
  }
}

function getApiBase(cb) {
  getPref("tovi_api_base", DEFAULT_API_BASE, function (val) {
    var clean = String(val || DEFAULT_API_BASE).replace(/\/+$/, "");
    // v5.3.2 Smart Dual-Line: prefer Shanghai BGP Keepalive Relay (34ms to HK, zero CN peak drop),
    // automatically falling back to HK 443 direct on error or if Super Admin forces hk_direct.
    if (clean === "https://play.example.com" || clean === "https://play.example.com") {
      clean = DEFAULT_API_BASE;
      setPref("tovi_api_base", DEFAULT_API_BASE);
    }
    if (clean === DEFAULT_API_BASE && (_serverPreferHkDirect || _primaryDegradedUntil > Date.now())) {
      cb(FALLBACK_API_BASE);
      return;
    }
    cb(clean);
  });
}

function applyServerRelayHint(hint) {
  if (!hint || typeof hint !== "object") return;
  _serverPreferHkDirect = (String(hint.preferredMode || "") === "hk_direct");
}

function markPrimaryDegraded() {
  _primaryDegradedUntil = Date.now() + 10 * 60 * 1000;
}

function clearPrimaryDegraded() {
  _primaryDegradedUntil = 0;
}

function setApiBase(url, cb) {
  var clean = String(url || DEFAULT_API_BASE).replace(/\/+$/, "");
  _primaryDegradedUntil = 0;
  setPref("tovi_api_base", clean, cb);
}

// Resilient JSON file reader with hard 2.5s timeout guard so hanging system.file calls NEVER freeze boot/catalog
function readJsonFile(uri, origCb) {
  var doneCalled = false;
  var readWd = null;
  function cb(ok, data) {
    if (doneCalled) return;
    doneCalled = true;
    if (readWd) { clearTimeout(readWd); readWd = null; }
    if (origCb) origCb(ok, data);
  }
  if (!fileMod || !fileMod.readText) {
    cb(false, null);
    return;
  }
  readWd = setTimeout(function () { cb(false, null); }, 2500);
  function fallbackByStat() {
    if (!fileMod.get) {
      cb(false, null);
      return;
    }
    try {
      fileMod.get({
        uri: uri,
        success: function (info) {
          var total = Number(info && info.length || 0);
          if (total <= 0) {
            cb(false, null);
            return;
          }
          function tryParse(raw) {
            try {
              cb(true, JSON.parse(raw));
            } catch (e) {
              cb(false, null);
            }
          }
          function readChunked() {
            var chunks = [];
            var pos = 0;
            function readNext() {
              if (pos >= total) {
                tryParse(chunks.join(""));
                return;
              }
              var len = Math.min(16384, total - pos);
              fileMod.readText({
                uri: uri,
                position: pos,
                length: len,
                encoding: "UTF-8",
                success: function (res) {
                  var txt = res && res.text ? res.text : "";
                  chunks.push(txt);
                  if (!txt || txt.length === 0) {
                    tryParse(chunks.join(""));
                    return;
                  }
                  pos += len;
                  readNext();
                },
                fail: function () { cb(false, null); }
              });
            }
            readNext();
          }
          fileMod.readText({
            uri: uri,
            position: 0,
            length: total,
            encoding: "UTF-8",
            success: function (res) {
              var txt = res && res.text ? res.text : "";
              try {
                cb(true, JSON.parse(txt));
              } catch (e0) {
                readChunked();
              }
            },
            fail: function () {
              readChunked();
            }
          });
        },
        fail: function () { cb(false, null); }
      });
    } catch (e) {
      cb(false, null);
    }
  }
  function tryLenPosRead() {
    try {
      fileMod.readText({
        uri: uri,
        position: 0,
        length: 524288,
        encoding: "UTF-8",
        success: function (res) {
          var txt = res && res.text ? res.text : "";
          if (!txt) { fallbackByStat(); return; }
          try { cb(true, JSON.parse(txt)); } catch (e3) { fallbackByStat(); }
        },
        fail: function () { fallbackByStat(); }
      });
    } catch (e4) { fallbackByStat(); }
  }
  function tryLenOnlyRead() {
    // Exact RTOS QuickApp app.js call shape (handles firmware where plain readText truncates at 4KB AND file.get is blocked!)
    try {
      fileMod.readText({
        uri: uri,
        length: 524288,
        success: function (res) {
          var txt = res && res.text ? res.text : "";
          if (!txt) { tryLenPosRead(); return; }
          try { cb(true, JSON.parse(txt)); } catch (e5) { tryLenPosRead(); }
        },
        fail: function () { tryLenPosRead(); }
      });
    } catch (e6) { tryLenPosRead(); }
  }
  try {
    fileMod.readText({
      uri: uri,
      success: function (res) {
        var txt = res && res.text ? res.text : "";
        if (!txt) {
          tryLenOnlyRead();
          return;
        }
        try {
          cb(true, JSON.parse(txt));
        } catch (e1) {
          tryLenOnlyRead();
        }
      },
      fail: function () {
        tryLenOnlyRead();
      }
    });
  } catch (e2) {
    tryLenOnlyRead();
  }
}

function writeJsonFile(uri, obj, cb) {
  if (!fileMod || !fileMod.writeText) {
    if (cb) cb(false);
    return;
  }
  try {
    var safeText = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (c) {
      return "\\u" + ("0000" + c.charCodeAt(0).toString(16)).slice(-4);
    });
    fileMod.writeText({
      uri: uri,
      text: safeText,
      encoding: "UTF-8",
      success: function () { if (cb) cb(true); },
      fail: function () { if (cb) cb(false); }
    });
  } catch (e) {
    if (cb) cb(false);
  }
}

function readCatalogCache(cb) {
  readJsonFile(CAT_FILE_URI, cb);
}

function writeCatalogCache(obj, cb) {
  writeJsonFile(CAT_FILE_URI, obj, cb);
}

function deleteFileUri(uri, cb) {
  if (!fileMod || !fileMod.delete) {
    if (cb) cb(false);
    return;
  }
  try {
    fileMod.delete({
      uri: uri,
      success: function () { if (cb) cb(true); },
      fail: function () { if (cb) cb(false); }
    });
  } catch (e) {
    if (cb) cb(false);
  }
}

function clearCatalogCache(cb) {
  deleteFileUri(CAT_FILE_URI, cb);
}

function readLocalInst(cb) {
  readJsonFile(INST_FILE_URI, function (ok, obj) {
    if (ok && obj && obj.map) {
      cb(true, obj.map);
    } else {
      cb(false, {});
    }
  });
}

function _sameTypeGroup(tStr, keyStr) {
  if (keyStr.indexOf(tStr + ":") === 0) return true;
  if ((tStr === "18" || tStr === "19") && (keyStr.indexOf("18:") === 0 || keyStr.indexOf("19:") === 0)) return true;
  return false;
}

function markLocalInst(resType, resKey, isUse, name, cb) {
  var tStr = String(resType || "");
  var kStr = String(resKey || "");
  if (!tStr || !kStr) {
    if (cb) cb(false);
    return;
  }
  readLocalInst(function (ok, map) {
    var nextMap = map || {};
    var used = Number(isUse || 0);
    if (used === 1) {
      var p;
      for (p in nextMap) {
        if (Object.prototype.hasOwnProperty.call(nextMap, p) && _sameTypeGroup(tStr, p)) {
          if (nextMap[p] && Number(nextMap[p].isUse) === 1) {
            nextMap[p].isUse = 0;
          }
        }
      }
    }
    nextMap[tStr + ":" + kStr] = {
      isUse: used,
      name: String(name || ""),
      ts: Date.now()
    };
    writeJsonFile(INST_FILE_URI, { map: nextMap, ts: Date.now() }, function (wok) {
      setPref("tovi_dirty", String(Date.now()), function () {
        if (cb) cb(wok);
      });
    });
  });
}

function removeLocalInst(resType, resKey, cb) {
  var stateKey = String(resType || "") + ":" + String(resKey || "");
  readLocalInst(function (ok, map) {
    var nextMap = map || {};
    if (Object.prototype.hasOwnProperty.call(nextMap, stateKey)) {
      delete nextMap[stateKey];
    }
    writeJsonFile(INST_FILE_URI, { map: nextMap, ts: Date.now() }, function (wok) {
      setPref("tovi_dirty", String(Date.now()), function () {
        if (cb) cb(wok);
      });
    });
  });
}

function clearTypeUse(resType, cb) {
  var tStr = String(resType || "");
  readLocalInst(function (ok, map) {
    var nextMap = map || {};
    var changed = false;
    var p;
    for (p in nextMap) {
      if (Object.prototype.hasOwnProperty.call(nextMap, p) && _sameTypeGroup(tStr, p)) {
        if (nextMap[p] && Number(nextMap[p].isUse) === 1) {
          nextMap[p].isUse = 0;
          changed = true;
        }
      }
    }
    if (!changed) {
      if (cb) cb(true);
      return;
    }
    writeJsonFile(INST_FILE_URI, { map: nextMap, ts: Date.now() }, function (wok) {
      setPref("tovi_dirty", String(Date.now()), function () {
        if (cb) cb(wok);
      });
    });
  });
}

function readQuickAppPackageJson(cb) {
  var paths = [
    "D:/quickapp/system/package.json",
    "D:/quickapp/install/package.json",
    "D:/quickapp/package.json",
    "internal://files/package.json"
  ];
  function tryIdx(i) {
    if (i >= paths.length) {
      if (cb) cb(false, [], "");
      return;
    }
    readJsonFile(paths[i], function (ok, data) {
      if (ok && data) {
        var arr = Array.isArray(data) ? data : (Array.isArray(data.packageList) ? data.packageList : (Array.isArray(data.packages) ? data.packages : (Array.isArray(data.apps) ? data.apps : [])));
        if (arr && arr.length) {
          if (cb) cb(true, arr, "T" + (i + 1));
          return;
        }
      }
      tryIdx(i + 1);
    });
  }
  tryIdx(0);
}

function trimMemoryCache(maxKeys) {
  var lim = Math.max(8, Number(maxKeys || 20));
  var keys = [];
  var k;
  for (k in _memPrefs) {
    if (Object.prototype.hasOwnProperty.call(_memPrefs, k)) keys.push(k);
  }
  if (keys.length <= lim) return;
  var keep = {
    tovi_api_base: 1,
    tovi_watch_token: 1,
    tovi_device_id: 1,
    tovi_screen_res: 1,
    tovi_list_mode: 1,
    tovi_low_data: 1,
    tovi_rpk_anticrash: 1,
    tovi_font_scale: 1
  };
  var drop = keys.length - lim;
  for (var i = 0; i < keys.length && drop > 0; i++) {
    var ck = keys[i];
    if (!keep[ck]) {
      delete _memPrefs[ck];
      delete _memLoaded[ck];
      drop -= 1;
    }
  }
}

function clearAllCache(cb) {
  deleteFileUri(CAT_FILE_URI, function () {
    deleteFileUri(INST_FILE_URI, function (ok2) {
      if (cb) cb(ok2);
    });
  });
}

module.exports = {
  DEFAULT_API_BASE: DEFAULT_API_BASE,
  FALLBACK_API_BASE: FALLBACK_API_BASE,
  applyServerRelayHint: applyServerRelayHint,
  DEFAULT_DL_BASE: DEFAULT_DL_BASE,
  getPref: getPref,
  setPref: setPref,
  getApiBase: getApiBase,
  setApiBase: setApiBase,
  markPrimaryDegraded: markPrimaryDegraded,
  clearPrimaryDegraded: clearPrimaryDegraded,
  readJsonFile: readJsonFile,
  writeJsonFile: writeJsonFile,
  readQuickAppPackageJson: readQuickAppPackageJson,
  readCatalogCache: readCatalogCache,
  writeCatalogCache: writeCatalogCache,
  clearCatalogCache: clearCatalogCache,
  readLocalInst: readLocalInst,
  markLocalInst: markLocalInst,
  removeLocalInst: removeLocalInst,
  clearTypeUse: clearTypeUse,
  trimMemoryCache: trimMemoryCache,
  clearAllCache: clearAllCache
};
