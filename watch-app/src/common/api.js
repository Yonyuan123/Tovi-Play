function nativeMod(name) {
  try {
    var m = $app_require$("@app-module/" + name);
    return m && m.default ? m.default : m;
  } catch (e) {
    return null;
  }
}

var fetchMod = nativeMod("system.fetch");
var reqMod = nativeMod("system.request");
var routerMod = nativeMod("system.router");
var storageMod = nativeMod("system.storage");
var fileMod = nativeMod("system.file");
var netMod = nativeMod("system.network");
var cache = toviRequire("cache");
var TS = toviRequire("themeStyles");
var perf = toviRequire("perfGuard");

// Official-XTC-style lightweight offline fast-fail cache (avoids burning LTE/Wi-Fi retries when offline)
var _netOffline = false;
var _netLastCheckTs = 0;
function checkOnlineFast(cb) {
  if (!netMod || !netMod.getType) { cb(true); return; }
  var nowTs = Date.now();
  if (_netLastCheckTs > 0 && (nowTs - _netLastCheckTs) < 8000) {
    cb(!_netOffline);
    return;
  }
  _netLastCheckTs = nowTs;
  var settledN = false;
  var guardN = setTimeout(function () {
    if (settledN) return;
    settledN = true;
    cb(true);
  }, 400);
  try {
    netMod.getType({
      success: function (res) {
        if (settledN) return;
        settledN = true;
        clearTimeout(guardN);
        var tp = String((res && res.type) || "").toLowerCase();
        _netOffline = (tp === "none" || tp === "offline");
        cb(!_netOffline);
      },
      fail: function () {
        if (settledN) return;
        settledN = true;
        clearTimeout(guardN);
        cb(true);
      }
    });
  } catch (eN) {
    if (!settledN) { settledN = true; clearTimeout(guardN); cb(true); }
  }
}

// ==================== Tamper-Evident Offline Suspension Lock (Pure-ES5 HMAC-SHA256) ====================
var _SUS_HMAC_KEY = "TVP_SANCTION_HMAC_V3_7D2B9A4C6E10F835B41E9C2A73F60D84";
var _SUS_STORAGE_KEY = "tovi_sus_lock_v2";
var _SUS_SHADOW_FILE = "internal://files/.tovi_sec_lock";
var _memSusLock = null;
var _susHydrated = false;
var _lastSusNavTs = 0;

var _SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function _utf8Bytes(str) {
  var s = String(str || "");
  var out = [];
  var i, c;
  for (i = 0; i < s.length; i++) {
    c = s.charCodeAt(i);
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      var c2 = s.charCodeAt(++i);
      var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
      out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return out;
}

function _sha256Bytes(bytes) {
  var msg = bytes.slice(0);
  var bitLen = msg.length * 8;
  msg.push(0x80);
  while ((msg.length % 64) !== 56) msg.push(0);
  var hi = Math.floor(bitLen / 4294967296);
  var lo = bitLen >>> 0;
  msg.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
  msg.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var W = new Array(64);
  var off, i, a, b, c, d, e, f, g, h, s0, s1, ch, maj, t1, t2;
  for (off = 0; off < msg.length; off += 64) {
    for (i = 0; i < 16; i++) {
      W[i] = ((msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) | (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]) >>> 0;
    }
    for (i = 16; i < 64; i++) {
      s0 = (((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3)) >>> 0;
      s1 = (((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10)) >>> 0;
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    a = H[0]; b = H[1]; c = H[2]; d = H[3]; e = H[4]; f = H[5]; g = H[6]; h = H[7];
    for (i = 0; i < 64; i++) {
      s1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
      ch = ((e & f) ^ ((~e) & g)) >>> 0;
      t1 = (h + s1 + ch + _SHA256_K[i] + W[i]) >>> 0;
      s0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
      maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      t2 = (s0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  var out = [];
  for (i = 0; i < 8; i++) {
    out.push((H[i] >>> 24) & 255, (H[i] >>> 16) & 255, (H[i] >>> 8) & 255, H[i] & 255);
  }
  return out;
}

function _hmacSha256Hex(keyStr, msgStr) {
  var k = _utf8Bytes(keyStr);
  if (k.length > 64) k = _sha256Bytes(k);
  while (k.length < 64) k.push(0);
  var ipad = [];
  var opad = [];
  var i;
  for (i = 0; i < 64; i++) {
    ipad.push(k[i] ^ 0x36);
    opad.push(k[i] ^ 0x5c);
  }
  var inner = _sha256Bytes(ipad.concat(_utf8Bytes(msgStr)));
  var outer = _sha256Bytes(opad.concat(inner));
  var hex = "";
  var digits = "0123456789abcdef";
  for (i = 0; i < outer.length; i++) {
    hex += digits.charAt((outer[i] >>> 4) & 15) + digits.charAt(outer[i] & 15);
  }
  return hex;
}

function _genNonceHex(len) {
  var n = Math.max(16, Number(len || 24));
  var digits = "0123456789abcdef";
  var out = "";
  var seed = String(Date.now()) + "|" + String(Math.random());
  var hash = _hmacSha256Hex(_SUS_HMAC_KEY, seed);
  var i;
  for (i = 0; i < n; i++) {
    var r = (Math.floor(Math.random() * 16) ^ parseInt(hash.charAt(i % hash.length), 16)) & 15;
    out += digits.charAt(r);
  }
  return out;
}

function _setGlobalSus(sus) {
  _memSusLock = sus || null;
  _susHydrated = true;
  try {
    var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
    if (g) g.__toviSuspension = sus || null;
  } catch (e) {}
}

function _computeLocalMac(sus) {
  if (!sus || !sus.sanctionId) return "";
  return _hmacSha256Hex(
    _SUS_HMAC_KEY,
    "LOCAL|" + String(sus.sanctionId) + "|" + String(sus.primaryToken || "") + "|" + String(Number(sus.expiresAt || 0))
  );
}

function _verifyLockRecord(rec) {
  if (!rec || !rec.sanctionId) return false;
  var wantLocal = _computeLocalMac(rec);
  if (rec._localMac && rec._localMac === wantLocal) return true;
  if (rec.lockSig) {
    var wantSrv = _hmacSha256Hex(
      _SUS_HMAC_KEY,
      "LOCK|" + String(rec.sanctionId) + "|" + String(rec.primaryToken || "") + "|" + String(Number(rec.expiresAt || 0))
    );
    if (rec.lockSig === wantSrv) return true;
  }
  return false;
}

function _writeLockBothStores(rec) {
  var text = safeJsonStringify(rec);
  try {
    if (storageMod && storageMod.set) {
      storageMod.set({ key: _SUS_STORAGE_KEY, value: text });
    }
  } catch (e0) {}
  try {
    if (fileMod && fileMod.writeText) {
      fileMod.writeText({ uri: _SUS_SHADOW_FILE, text: text });
    }
  } catch (e1) {}
}

function _clearLockBothStores() {
  _setGlobalSus(null);
  try {
    if (storageMod && storageMod.delete) {
      storageMod.delete({ key: _SUS_STORAGE_KEY });
    } else if (storageMod && storageMod.set) {
      storageMod.set({ key: _SUS_STORAGE_KEY, value: "" });
    }
  } catch (e0) {}
  try {
    if (fileMod && fileMod.delete) {
      fileMod.delete({ uri: _SUS_SHADOW_FILE });
    } else if (fileMod && fileMod.writeText) {
      fileMod.writeText({ uri: _SUS_SHADOW_FILE, text: "" });
    }
  } catch (e1) {}
}

function _persistWatchSuspension(sus) {
  if (!sus || !sus.sanctionId) return false;
  // Reject forged lock if server provided a bad lockSig
  if (sus.lockSig) {
    var expSrv = _hmacSha256Hex(
      _SUS_HMAC_KEY,
      "LOCK|" + String(sus.sanctionId) + "|" + String(sus.primaryToken || "") + "|" + String(Number(sus.expiresAt || 0))
    );
    if (sus.lockSig !== expSrv) return false;
  }
  var clean = {
    suspended: true,
    sanctionId: String(sus.sanctionId),
    primaryToken: String(sus.primaryToken || ""),
    lockSig: String(sus.lockSig || ""),
    policyLabel: String(sus.policyLabel || "违反社区安全规范"),
    reason: String(sus.reason || "您的账号已被暂停访问"),
    isPermanent: !!sus.isPermanent,
    expiresAt: Number(sus.expiresAt || 0),
    expiresAtText: String(sus.expiresAtText || (sus.isPermanent ? "永久暂停" : "待解除")),
    createdAtText: String(sus.createdAtText || ""),
    lockedAt: Date.now()
  };
  clean._localMac = _computeLocalMac(clean);
  _setGlobalSus(clean);
  _writeLockBothStores(clean);
  return true;
}

function enforceSuspendedScreen() {
  var now = Date.now();
  if (now - _lastSusNavTs < 600) return;
  _lastSusNavTs = now;
  try {
    if (routerMod && routerMod.clear) {
      try { routerMod.clear(); } catch (ec) {}
    }
    if (routerMod && routerMod.replace) {
      routerMod.replace({ uri: "suspended", params: {} });
    } else if (routerMod && routerMod.push) {
      routerMod.push({ uri: "suspended", params: {} });
    }
  } catch (e) {}
}

function _triggerWatchSuspension(sus) {
  if (!sus || !sus.sanctionId) return;
  if (_persistWatchSuspension(sus)) {
    enforceSuspendedScreen();
  }
}

function isLockedSync() {
  if (_memSusLock && _memSusLock.sanctionId) return _memSusLock;
  try {
    var g = typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : null);
    if (g && g.__toviSuspension && g.__toviSuspension.sanctionId) {
      _memSusLock = g.__toviSuspension;
      return _memSusLock;
    }
  } catch (e) {}
  return null;
}

function hydrateSuspensionLock(cb) {
  var done = typeof cb === "function" ? cb : function () {};
  var cur = isLockedSync();
  if (cur) {
    done(true, cur);
    return;
  }
  if (_susHydrated) {
    done(false, null);
    return;
  }
  var sVal = null;
  var fVal = null;
  var finished = 0;
  var settledHyd = false;
  var hydGuard = setTimeout(function () {
    if (settledHyd) return;
    finished = 2;
    tryFinish();
  }, 1000);
  function tryFinish() {
    finished++;
    if (finished < 2 || settledHyd) return;
    settledHyd = true;
    if (hydGuard) { clearTimeout(hydGuard); hydGuard = null; }
    var chosen = null;
    if (sVal && _verifyLockRecord(sVal)) chosen = sVal;
    else if (fVal && _verifyLockRecord(fVal)) chosen = fVal;
    if (chosen) {
      _setGlobalSus(chosen);
      // Auto-heal if either persistence layer was tampered or wiped
      if (!sVal || !fVal) _writeLockBothStores(chosen);
      done(true, chosen);
    } else {
      _susHydrated = true;
      done(false, null);
    }
  }
  if (storageMod && storageMod.get) {
    try {
      storageMod.get({
        key: _SUS_STORAGE_KEY,
        default: "",
        success: function (v) {
          try { if (v) sVal = JSON.parse(String(v)); } catch (e0) {}
          tryFinish();
        },
        fail: function () { tryFinish(); }
      });
    } catch (e1) { tryFinish(); }
  } else {
    tryFinish();
  }
  if (fileMod && fileMod.readText) {
    try {
      fileMod.readText({
        uri: _SUS_SHADOW_FILE,
        length: 16384,
        success: function (d) {
          try { if (d && d.text) fVal = JSON.parse(String(d.text)); } catch (e2) {}
          tryFinish();
        },
        fail: function () { tryFinish(); }
      });
    } catch (e3) { tryFinish(); }
  } else {
    tryFinish();
  }
}

function probeSuspensionOnBoot(cb) {
  var done = typeof cb === "function" ? cb : function () {};
  hydrateSuspensionLock(function (locked, rec) {
    if (locked && rec) {
      enforceSuspendedScreen();
      done(true, rec);
      return;
    }
    fetchJson("/api/v1/account/suspension-status", { _allowWhenSuspended: true, timeoutMs: 8000 }, function (ok, res) {
      if (ok && res && res.suspended && res.suspension) {
        _triggerWatchSuspension(res.suspension);
        done(true, res.suspension);
      } else {
        done(false, null);
      }
    });
  });
}

function requestVerifiedUnlock(cb) {
  var done = typeof cb === "function" ? cb : function () {};
  var nonce = _genNonceHex(24);
  fetchJson("/api/v1/account/suspension-status?nonce=" + encodeURIComponent(nonce), { _allowWhenSuspended: true, timeoutMs: 12000 }, function (ok, res, err) {
    if (!ok || !res) {
      if (err && String(err).indexOf("429") >= 0) {
        done(false, (res && res.error) || "核验过于频繁，请稍后再试", null);
      } else {
        done(false, "网络异常，无法连接官方服务器核验", null);
      }
      return;
    }
    if (res.suspended && res.suspension) {
      _persistWatchSuspension(res.suspension);
      done(false, "账号仍处于暂停状态", res.suspension);
      return;
    }
    var cmd = res.unlockCmd;
    if (!cmd || cmd.action !== "UNLOCK" || String(cmd.nonce || "") !== nonce || !cmd.sig) {
      done(false, "未收到有效的官方签名解封指令，已拒绝解除锁定", null);
      return;
    }
    var expectedSig = _hmacSha256Hex(
      _SUS_HMAC_KEY,
      "UNLOCK|" + String(cmd.nonce) + "|" + String(cmd.token || "") + "|" + String(cmd.deviceId || "") + "|" + String(Number(cmd.serverTs || 0))
    );
    if (String(cmd.sig) !== expectedSig) {
      done(false, "解封指令签名校验失败，已拦截伪造请求", null);
      return;
    }
    _clearLockBothStores();
    done(true, "已收到官方签名解封指令，账号状态已恢复", null);
  });
}

function _inspectSuspensionPayload(parsed) {
  if (!parsed || typeof parsed !== "object") return false;
  if (parsed.accountSuspension && parsed.accountSuspension.sanctionId) {
    _triggerWatchSuspension(parsed.accountSuspension);
    return true;
  }
  if (parsed.accountSuspended && parsed.suspension && parsed.suspension.sanctionId) {
    _triggerWatchSuspension(parsed.suspension);
    return true;
  }
  if (parsed.suspended === true && parsed.suspension && parsed.suspension.sanctionId) {
    _triggerWatchSuspension(parsed.suspension);
    return true;
  }
  return false;
}

function safeJsonStringify(obj) {
  var s = typeof obj === "string" ? obj : JSON.stringify(obj);
  return String(s || "{}").replace(/[\u007f-\uffff]/g, function (ch) {
    return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
  });
}

function fetchJson(path, opts, cb) {
  if (typeof opts === "function") {
    cb = opts;
    opts = {};
  }
  opts = opts || {};
  // Hard-block ALL API requests locally in 0ms when suspended (zero offline/cached bypass, zero wasted network calls)
  var lockedRec = isLockedSync();
  if (lockedRec && !opts._allowWhenSuspended && String(path || "").indexOf("/api/v1/account/suspension-status") < 0) {
    enforceSuspendedScreen();
    cb(false, { ok: false, accountSuspended: true, suspension: lockedRec }, "ACCOUNT_SUSPENDED");
    return;
  }
  checkOnlineFast(function (isOnline) {
    if (!isOnline) {
      cb(false, null, "NET offline");
      return;
    }
  cache.getApiBase(function (base) {
    if (!fetchMod || !fetchMod.fetch) {
      cb(false, null, "no system.fetch");
      return;
    }
    cache.getPref("tovi_watch_token", "", function (watchTok) {
      cache.getPref("tovi_device_id", "", function (devId) {
        cache.getPref("tovi_screen_res", "", function (scrRes) {
        var method = String(opts.method || "GET").toUpperCase();
        var hdr = {};
        var hk;
        if (opts.header && typeof opts.header === "object") {
          for (hk in opts.header) {
            if (Object.prototype.hasOwnProperty.call(opts.header, hk)) hdr[hk] = opts.header[hk];
          }
        }
        if (watchTok) {
          hdr["X-Watch-Token"] = String(watchTok);
        }
        hdr["X-Tovi-Client"] = "watch";
        if (devId) {
          hdr["X-Watch-Device"] = String(devId);
        }
        if (scrRes) {
          hdr["X-Watch-Screen"] = String(scrRes);
        }
        var bodyData = undefined;
        if (opts.body !== undefined) {
          bodyData = typeof opts.body === "string" ? opts.body : safeJsonStringify(opts.body);
          hdr["Content-Type"] = "application/json";
        }
        var altBase = "";
        if (!opts.fullUrl) {
          if (base === cache.DEFAULT_API_BASE && cache.FALLBACK_API_BASE) {
            altBase = cache.FALLBACK_API_BASE;
          } else if (base === cache.FALLBACK_API_BASE && cache.DEFAULT_API_BASE) {
            altBase = cache.DEFAULT_API_BASE;
          }
        }
        var baseTimeout = Math.max(6000, Number(opts.timeoutMs || 25000));
        var isIdempotent = (method === "GET" || method === "HEAD");
        function runAttempt(useBase, canRetry) {
          var targetUrl = (opts.fullUrl ? String(opts.fullUrl) : (useBase + path));
          var doRealFetch = function (releaseSlot) {
          var settled = false;
          // Tight 6s failover on idempotent GET/HEAD primary attempt; NEVER double-fire non-idempotent POST on timeout!
          var tMs = (canRetry && isIdempotent && !opts.timeoutMs) ? Math.min(baseTimeout, 6000) : baseTimeout;
          var wd = setTimeout(function () {
            if (settled) return;
            settled = true;
            if (releaseSlot) releaseSlot();
            if (canRetry && isIdempotent && altBase) {
              if (useBase === cache.DEFAULT_API_BASE && cache.markPrimaryDegraded) cache.markPrimaryDegraded();
              runAttempt(altBase, false);
              return;
            }
            cb(false, null, "NET timeout");
          }, tMs);
          function doneFetch(okFlag, dataObj, errStr, isNetErr) {
            if (settled) return;
            settled = true;
            clearTimeout(wd);
            if (releaseSlot) releaseSlot();
            if (!okFlag && isNetErr && canRetry && altBase) {
              if (useBase === cache.DEFAULT_API_BASE && cache.markPrimaryDegraded) cache.markPrimaryDegraded();
              runAttempt(altBase, false);
              return;
            }
            if (okFlag && useBase === cache.DEFAULT_API_BASE && cache.clearPrimaryDegraded) {
              cache.clearPrimaryDegraded();
            }
            cb(okFlag, dataObj, errStr);
          }
          try {
            fetchMod.fetch({
              url: targetUrl,
              method: method,
              data: bodyData,
              header: hdr,
              responseType: "text",
              success: function (res) {
                var code = Number(res && res.code || 200);
                var raw = res && res.data;
                var parsed = null;
                if (typeof raw === "string") {
                  try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
                } else if (raw && typeof raw === "object") {
                  parsed = raw;
                }
                if (code >= 200 && code < 300) {
                  if (parsed === null && typeof raw === "string" && raw.length > 0) {
                    doneFetch(false, null, "BAD_JSON", true);
                    return;
                  }
                  if (parsed) {
                    if (parsed.relayHint && cache.applyServerRelayHint) {
                      cache.applyServerRelayHint(parsed.relayHint);
                    }
                    if (!opts._allowWhenSuspended && _inspectSuspensionPayload(parsed)) {
                      doneFetch(false, parsed, "ACCOUNT_SUSPENDED", false);
                      return;
                    }
                  }
                  doneFetch(true, parsed || {}, "", false);
                } else {
                  if (parsed && _inspectSuspensionPayload(parsed)) {
                    doneFetch(false, parsed, "ACCOUNT_SUSPENDED", false);
                    return;
                  }
                  var retryableHttp = (code === 408 || code === 500 || (code >= 502 && code <= 504));
                  doneFetch(false, parsed, "HTTP " + code, retryableHttp);
                }
              },
              fail: function (err, code) {
                var parsedErr = null;
                if (typeof err === "string" && err.indexOf("{") >= 0) {
                  try { parsedErr = JSON.parse(err.slice(err.indexOf("{"))); } catch (ep) { parsedErr = null; }
                } else if (err && typeof err === "object") {
                  parsedErr = err;
                }
                if (parsedErr && _inspectSuspensionPayload(parsedErr)) {
                  doneFetch(false, parsedErr, "ACCOUNT_SUSPENDED", false);
                  return;
                }
                doneFetch(false, parsedErr, "NET " + String(code || err || ""), true);
              }
            });
          } catch (e) {
            doneFetch(false, null, String(e), true);
          }
          };
          if (perf && typeof perf.enqueueNet === "function" && !opts._allowWhenSuspended) {
            // Prioritize catalog loads over background register/diag/login-pending so boot never starves UI!
            var isCatalogReq = (path.indexOf("/api/catalog") === 0 || path.indexOf("/api/v1/rpk/catalog") === 0);
            var isBgPost = (path.indexOf("/api/v1/watch/register") === 0 || path.indexOf("/api/diag") === 0);
            var highPri = isCatalogReq || (method !== "GET" && !isBgPost);
            perf.enqueueNet(doRealFetch, highPri, function () {
              cb(false, null, "NET queue_busy");
            });
          } else {
            doRealFetch(null);
          }
        }
        runAttempt(base, !!altBase);
        });
      });
    });
  });
  });
}

function getCatalog(catOrOpts, query, model, sortOrPage, pageOrSize, pageSizeOrCb, cbMaybe) {
  var category = "all";
  var qStr = "";
  var mStr = "";
  var sortStr = "default";
  var priceStr = "all";
  var tagStr = "";
  var topicStr = "";
  var compatOnly = false;
  var capsParam = "";
  var pno = 1;
  var ps = 5;
  var cb = null;
  if (catOrOpts && typeof catOrOpts === "object") {
    cb = typeof query === "function" ? query : null;
    category = String(catOrOpts.category || "all");
    qStr = String(catOrOpts.query || catOrOpts.q || "");
    mStr = String(catOrOpts.model || "");
    sortStr = String(catOrOpts.sort || "default");
    priceStr = String(catOrOpts.price || "all");
    tagStr = String(catOrOpts.tag || "");
    topicStr = String(catOrOpts.topic || "");
    compatOnly = !!catOrOpts.compatOnly;
    if (compatOnly && catOrOpts.caps && typeof catOrOpts.caps === "object") {
      var cFlags = [];
      if (catOrOpts.caps.font === false) cFlags.push("no_font");
      if (catOrOpts.caps.icon === false) cFlags.push("no_icon");
      if (catOrOpts.caps.headframe === false) cFlags.push("no_headframe");
      if (catOrOpts.caps.themeCombo === false) cFlags.push("no_theme");
      capsParam = cFlags.join(",");
    } else if (compatOnly && typeof catOrOpts.caps === "string") {
      capsParam = catOrOpts.caps;
    }
    pno = Math.max(1, Number(catOrOpts.page || 1));
    ps = Math.max(1, Number(catOrOpts.pageSize || 5));
  } else {
    category = String(catOrOpts || "all");
    qStr = String(query || "");
    mStr = String(model || "");
    if (typeof sortOrPage === "string") {
      sortStr = sortOrPage || "default";
      if (typeof pageOrSize === "function") {
        cb = pageOrSize;
      } else if (typeof pageSizeOrCb === "function") {
        cb = pageSizeOrCb;
        pno = Math.max(1, Number(pageOrSize || 1));
      } else {
        cb = cbMaybe;
        pno = Math.max(1, Number(pageOrSize || 1));
        ps = Math.max(1, Number(pageSizeOrCb || 5));
      }
    } else if (typeof sortOrPage === "function") {
      cb = sortOrPage;
    } else if (typeof pageOrSize === "function") {
      cb = pageOrSize;
      pno = Math.max(1, Number(sortOrPage || 1));
    } else {
      cb = pageSizeOrCb;
      pno = Math.max(1, Number(sortOrPage || 1));
      ps = Math.max(1, Number(pageOrSize || 5));
    }
  }
  var p = "/api/catalog?category=" + encodeURIComponent(category) +
          "&q=" + encodeURIComponent(qStr) +
          "&model=" + encodeURIComponent(mStr) +
          "&sort=" + encodeURIComponent(sortStr) +
          "&page=" + pno +
          "&pageSize=" + ps +
          "&limit=" + ps;
  if (priceStr && priceStr !== "all") p += "&price=" + encodeURIComponent(priceStr);
  if (tagStr) p += "&tag=" + encodeURIComponent(tagStr);
  if (topicStr) p += "&topic=" + encodeURIComponent(topicStr);
  if (compatOnly) p += "&compatOnly=1";
  if (capsParam) p += "&caps=" + encodeURIComponent(capsParam);
  fetchJson(p, {}, cb || function () {});
}

function registerWatch(payload, cb) {
  fetchJson("/api/v1/watch/register", { method: "POST", body: payload || {} }, cb);
}

function getTopics(cb) {
  fetchJson("/api/v1/topics", {}, cb);
}

function getFavorites(token, cb) {
  fetchJson("/api/v1/watch/" + encodeURIComponent(String(token || "")) + "/favorites?hydrated=1", {}, cb);
}

function toggleFavorite(token, itemId, active, cb) {
  fetchJson(
    "/api/v1/watch/" + encodeURIComponent(String(token || "")) + "/favorites",
    { method: "POST", body: { itemId: String(itemId || ""), active: !!active } },
    cb
  );
}

function getItemFeedback(itemId, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/feedback", {}, cb);
}

function submitItemFeedback(itemId, payload, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/feedback", { method: "POST", body: payload || {} }, cb);
}

function getWatchHistory(token, cb) {
  fetchJson("/api/v1/watch/" + encodeURIComponent(String(token || "")) + "/history", {}, cb);
}

function getWatchInbox(token, page, pageSize, cb) {
  if (typeof page === "function") {
    cb = page;
    page = 1;
    pageSize = 5;
  } else if (typeof pageSize === "function") {
    cb = pageSize;
    pageSize = 5;
  }
  var pno = Math.max(1, Number(page || 1));
  var ps = Math.max(1, Number(pageSize || 5));
  var p = "/api/v1/watch/" + encodeURIComponent(String(token || "")) + "/inbox?page=" + pno + "&pageSize=" + ps;
  fetchJson(p, {}, cb);
}

function getItemDetail(id, cb) {
  fetchJson("/api/item/" + encodeURIComponent(id), {}, cb);
}

function lookupItemByRes(resType, resKey, cb) {
  fetchJson(
    "/api/v1/items/lookup?resType=" + encodeURIComponent(String(resType || "")) +
    "&resKey=" + encodeURIComponent(String(resKey || "")),
    {},
    cb
  );
}

function toggleLike(itemId, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/like", { method: "POST", body: {} }, cb);
}

function recordDownload(itemId, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/download", { method: "POST", body: {} }, cb || function () {});
}

function getComments(itemId, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/comments", {}, cb);
}

function postComment(itemId, text, replyOpts, cb) {
  if (typeof replyOpts === "function") {
    cb = replyOpts;
    replyOpts = null;
  }
  var body = { text: String(text || "") };
  if (replyOpts && typeof replyOpts === "object") {
    if (replyOpts.replyToId) body.replyToId = String(replyOpts.replyToId);
    if (replyOpts.replyToAuthor) body.replyToAuthor = String(replyOpts.replyToAuthor);
    if (replyOpts.replyToToken) body.replyToToken = String(replyOpts.replyToToken);
    if (replyOpts.images && replyOpts.images.length) body.images = replyOpts.images.slice(0, 3);
  }
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/comments", { method: "POST", body: body }, cb);
}

function submitCreatorFeedback(payload, cb) {
  fetchJson("/api/v1/creator-feedback", { method: "POST", body: payload || {} }, cb);
}

function getMyCreatorFeedback(cb) {
  fetchJson("/api/v1/creator-feedback/mine", {}, cb);
}

function replyCreatorFeedback(fbId, status, replyText, cb) {
  fetchJson("/api/v1/creator-feedback/" + encodeURIComponent(String(fbId || "")) + "/reply", { method: "POST", body: { status: String(status || "acknowledged"), reply: String(replyText || "") } }, cb);
}

function getProfile(cb) {
  fetchJson("/api/v1/profile", {}, cb);
}

function getAuthorProfile(token, opts, cb) {
  if (typeof opts === "function") {
    cb = opts;
    opts = {};
  }
  opts = opts || {};
  var st = encodeURIComponent(String(opts.store || "rpk"));
  var pg = Number(opts.page || 1);
  var ps = Number(opts.pageSize || 5);
  fetchJson("/api/v1/authors/" + encodeURIComponent(String(token || "OFFICIAL")) + "?store=" + st + "&page=" + pg + "&pageSize=" + ps + "&slim=1", {}, cb);
}

function toggleFollow(token, cb) {
  fetchJson("/api/v1/authors/" + encodeURIComponent(String(token || "")) + "/follow", { method: "POST", body: {} }, cb);
}

function getAuthorList(token, kind, cb) {
  var k = kind === "following" ? "following" : "followers";
  fetchJson("/api/v1/authors/" + encodeURIComponent(String(token || "OFFICIAL")) + "/" + k, {}, cb);
}

function getNotifications(limit, cb) {
  if (typeof limit === "function") {
    cb = limit;
    limit = 40;
  }
  fetchJson("/api/v1/notifications?limit=" + (Number(limit) || 40) + "&guest=1", {}, cb);
}

function getNotificationBody(nid, cb) {
  fetchJson("/api/v1/notifications/" + encodeURIComponent(String(nid || "")), {}, cb);
}

function getAnnouncements(limit, cb) {
  if (typeof limit === "function") {
    cb = limit;
    limit = 40;
  }
  fetchJson("/api/v1/announcements?limit=" + (Number(limit) || 40), {}, cb);
}

function getAnnouncementDetail(annId, cb) {
  fetchJson("/api/v1/announcements/" + encodeURIComponent(String(annId || "")), {}, cb);
}

function markAnnouncementsRead(cb) {
  fetchJson("/api/v1/announcements/read", { method: "POST", body: {} }, cb || function () {});
}

function markNotificationsRead(cb) {
  fetchJson("/api/v1/notifications/read", { method: "POST", body: {} }, cb);
}

function getBindingStatus(cb) {
  fetchJson("/api/v1/watch/binding-status", {}, cb);
}

function revokeAllSessions(cb) {
  fetchJson("/api/v1/watch/sessions/revoke", { method: "POST", body: {} }, cb);
}

function createDiyDial(cfg, cb) {
  fetchJson("/api/diy/dial", { method: "POST", body: cfg }, cb);
}

function lookupDiyCode(code, cb) {
  fetchJson("/api/diy/" + encodeURIComponent(code), {}, cb);
}

function getRpkCatalog(params, cb) {
  var q = [];
  if (params && params.category) q.push("category=" + encodeURIComponent(params.category));
  if (params && params.q) q.push("q=" + encodeURIComponent(params.q));
  if (params && params.sort) q.push("sort=" + encodeURIComponent(params.sort));
  if (params && params.price && params.price !== "all") q.push("price=" + encodeURIComponent(params.price));
  if (params && params.page) q.push("page=" + encodeURIComponent(params.page));
  if (params && params.pageSize) q.push("pageSize=" + encodeURIComponent(params.pageSize));
  fetchJson("/api/v1/rpk/catalog" + (q.length ? ("?" + q.join("&")) : ""), {}, cb);
}

function getRpkDetail(appId, cb) {
  fetchJson("/api/v1/rpk/item/" + encodeURIComponent(appId), {}, cb);
}

function getRpkFilesManifest(appId, versionCode, cb) {
  if (typeof versionCode === "function") {
    cb = versionCode;
    versionCode = 0;
  }
  var q = Number(versionCode || 0) > 0 ? ("?ver=" + encodeURIComponent(String(Number(versionCode)))) : "";
  fetchJson("/api/v1/rpk/" + encodeURIComponent(appId) + "/files" + q, {}, cb);
}

function checkRpkUpdates(packages, cb) {
  fetchJson("/api/v1/rpk/check-updates", { method: "POST", body: { packages: packages || [] } }, cb);
}

function checkHealth(cb) {
  var t0 = Date.now();
  fetchJson("/health", {}, function (ok, data, err) {
    cb(ok, data, err, Date.now() - t0);
  });
}

function lookupItemsBatch(items, cb) {
  fetchJson("/api/v1/items/lookup-batch", { method: "POST", body: { items: items || [] } }, cb);
}

function checkAppUpdate(versionCode, cb) {
  var vc = Number(versionCode) || Number((TS && TS.APP_VERSION_CODE) || 560);
  fetchJson("/api/v1/app/update?versionCode=" + vc, {}, cb);
}

function getCompatGuide(cb) {
  fetchJson("/api/v1/compat-guide", {}, cb);
}

function reportDiag(tag, obj) {
  if (!fetchMod || !fetchMod.fetch || _netOffline) return;
  var tagStr = String(tag || "log").slice(0, 48);
  // Power hygiene: drop non-essential telemetry in low-power mode to avoid unnecessary radio wakeups
  if (perf && perf.isLowPower && perf.isLowPower()) {
    var critical = (tagStr === "boot_diag" || tagStr === "dl_ok" || tagStr === "dl_fail" || tagStr === "dl_timeout" || tagStr === "app_update_install");
    if (!critical) return;
  }
  try {
    cache.getApiBase(function (base) {
      cache.getPref("tovi_watch_token", "", function (tok) {
        try {
          var bodyObj = {
            t: tagStr,
            d: obj && typeof obj === "object" ? obj : { msg: String(obj || "") },
            token: String(tok || "")
          };
          var hdr = { "Content-Type": "application/json" };
          if (tok) hdr["X-Watch-Token"] = String(tok);
          fetchMod.fetch({
            url: base + "/api/diag?t=" + encodeURIComponent(tagStr),
            method: "POST",
            data: JSON.stringify(bodyObj),
            header: hdr,
            responseType: "text",
            success: function () {},
            fail: function () {}
          });
        } catch (e1) {}
      });
    });
  } catch (e2) {}
}

function probeRawUrl(fullUrl, cb) {
  if (!fetchMod || !fetchMod.fetch) {
    cb(false, -1, "no fetch");
    return;
  }
  try {
    fetchMod.fetch({
      url: String(fullUrl),
      method: "GET",
      responseType: "text",
      success: function (res) {
        var c = Number(res && res.code || 200);
        var len = res && res.data ? String(res.data).length : 0;
        cb(c >= 200 && c < 300, c, "len=" + len);
      },
      fail: function (err, code) {
        cb(false, Number(code || -1), String(err || code || "fail"));
      }
    });
  } catch (e) {
    cb(false, -2, String(e));
  }
}

function getCheckinCalendar(year, month, cb) {
  var qs = (year && month) ? ("?year=" + year + "&month=" + month) : "";
  fetchJson("/api/v1/checkin/calendar" + qs, cb);
}

function doDailyCheckin(cb) {
  fetchJson("/api/v1/checkin", { method: "POST", body: {} }, cb);
}

function reportDeviceSnapshot(payload, cb) {
  fetchJson("/api/v1/watch/device-info", { method: "POST", body: payload || {} }, cb || function () {});
}

function updateProfileNickname(nickname, cb) {
  fetchJson("/api/v1/profile", { method: "POST", body: { nickname: String(nickname || "").trim() } }, cb);
}

function uploadAvatarBase64(b64, cb) {
  fetchJson("/api/v1/profile/avatar", { method: "POST", body: { imageBase64: String(b64 || "") } }, cb);
}

function uploadAvatarChunk(payload, cb) {
  fetchJson("/api/v1/profile/avatar/chunk", { method: "POST", body: payload || {} }, cb);
}

function transcodePbgChunk(payload, cb) {
  fetchJson("/api/v1/pbg/transcode/chunk", { method: "POST", body: payload || {} }, cb);
}

// Native C++ Streaming Multipart File Upload via system.request.upload (Aligned 100% with Official XTC personalcenter)
function uploadFileNative(path, fileUri, filename, formFields, cb) {
  if (!reqMod || !reqMod.upload || !fileUri) {
    cb(false, null, "unsupported");
    return;
  }
  cache.getApiBase(function (base) {
    cache.getPref("tovi_watch_token", "", function (watchTok) {
      cache.getPref("tovi_device_id", "", function (devId) {
        var qs = [];
        var dataArr = [];
        if (watchTok) {
          qs.push("token=" + encodeURIComponent(String(watchTok)));
          dataArr.push({ name: "token", value: String(watchTok) });
        }
        if (devId) {
          qs.push("deviceId=" + encodeURIComponent(String(devId)));
          dataArr.push({ name: "deviceId", value: String(devId) });
        }
        var fk;
        if (formFields && typeof formFields === "object") {
          for (fk in formFields) {
            if (Object.prototype.hasOwnProperty.call(formFields, fk) && formFields[fk] !== undefined && formFields[fk] !== null) {
              dataArr.push({ name: String(fk), value: String(formFields[fk]) });
              qs.push(encodeURIComponent(String(fk)) + "=" + encodeURIComponent(String(formFields[fk])));
            }
          }
        }
        if (!dataArr.length) dataArr.push({ name: "source", value: "watch" });
        var sep = path.indexOf("?") >= 0 ? "&" : "?";
        var url = base + path + (qs.length ? (sep + qs.join("&")) : "");
        var cleanFn = String(filename || "");
        if (!cleanFn) {
          var parts = String(fileUri).replace(/\\/g, "/").split("/");
          cleanFn = parts[parts.length - 1] || "upload.bin";
        }
        var settled = false;
        function finish(ok, resObj, errMsg) {
          if (settled) return;
          settled = true;
          cb(ok, resObj, errMsg || "");
        }
        try {
          reqMod.upload({
            url: url,
            files: [{ uri: String(fileUri), name: "file", filename: cleanFn }],
            data: dataArr,
            success: function (res) {
              var code = Number((res && res.code) || 200);
              var raw = res && res.data;
              var parsed = null;
              if (typeof raw === "string") {
                try { parsed = JSON.parse(raw); } catch (e1) { parsed = null; }
              } else if (raw && typeof raw === "object") {
                parsed = raw;
              }
              if (code >= 200 && code < 300 && parsed && parsed.ok !== false) {
                finish(true, parsed, "");
              } else {
                finish(false, parsed, (parsed && parsed.error) || ("HTTP " + code));
              }
            },
            fail: function (err, code) {
              finish(false, null, "UP " + String(code || err || ""));
            }
          });
        } catch (e2) {
          finish(false, null, String(e2));
        }
      });
    });
  });
}

function rpkStageInit(cb) {
  fetchJson("/api/v1/rpk/watch-stage/init", { method: "POST", body: {} }, cb);
}

function rpkStageChunk(payload, cb) {
  fetchJson("/api/v1/rpk/watch-stage/chunk", { method: "POST", body: payload || {} }, cb);
}

function rpkStageInspect(stageId, cb) {
  fetchJson("/api/v1/rpk/watch-stage/inspect", { method: "POST", body: { stageId: String(stageId || "") } }, cb);
}

function rpkStageSubmit(payload, cb) {
  fetchJson("/api/v1/rpk/watch-stage/submit", { method: "POST", body: payload || {} }, cb);
}

function getQrTicket(cb) {
  fetchJson("/api/v1/watch/qr-ticket", {}, cb);
}

function rateItem(itemId, stars, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/rate", { method: "POST", body: { stars: Number(stars || 5) } }, cb);
}

function urgeItem(itemId, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/urge", { method: "POST", body: {} }, cb);
}

function getLeaderboard(store, tab, page, pageSize, cb) {
  var st = encodeURIComponent(String(store || "rpk"));
  var tb = encodeURIComponent(String(tab || "weekly"));
  var pg = Math.max(1, Number(page || 1));
  var ps = Math.max(1, Number(pageSize || 12));
  fetchJson("/api/v1/leaderboard?store=" + st + "&tab=" + tb + "&page=" + pg + "&pageSize=" + ps, {}, cb);
}

function getUrgeNotifications(cb) {
  fetchJson("/api/v1/notifications/urge", {}, cb);
}

function markUrgeRead(cb) {
  fetchJson("/api/v1/notifications/urge/read", { method: "POST", body: {} }, cb);
}

function updateProfileBio(bio, cb) {
  fetchJson("/api/v1/profile", { method: "POST", body: { bio: String(bio || "") } }, cb);
}

function getHeadframes(cb) {
  fetchJson("/api/v1/headframes", {}, cb);
}

function setHeadframe(payload, cb) {
  fetchJson("/api/v1/profile/headframe", { method: "POST", body: payload || {} }, cb);
}

function getPendingWatchLogin(cb) {
  fetchJson("/api/v1/watch/login-pending", {}, cb);
}

function respondWatchLogin(reqId, approve, lock5m, cb) {
  fetchJson("/api/v1/watch/login-respond", {
    method: "POST",
    body: { reqId: String(reqId || ""), approve: !!approve, lock5m: !!lock5m }
  }, cb);
}

function humanError(res, err, fallbackTitle) {
  var prefix = fallbackTitle ? (String(fallbackTitle) + "：") : "";
  if (res && typeof res === "object") {
    var srv = String(res.error || res.message || "").replace(/^\s+|\s+$/g, "");
    if (srv) {
      if (srv === "invalid json") return prefix + "内容编码异常，请重试或升级最新版";
      if (srv === "not found") return prefix + "对应内容不存在或已下架";
      if (srv === "unauthorized" || srv === "invalid token") return prefix + "登录态已失效，请重新绑定手表";
      return srv;
    }
  }
  var e = String(err || "").replace(/^\s+|\s+$/g, "");
  var el = e.toLowerCase();
  if (!e || el === "off" || el === "null" || el === "undefined") {
    return prefix + "网络连接异常，请检查手表 Wi-Fi 或流量";
  }
  if (el.indexOf("400") >= 0) return prefix + "提交内容未通过安全审查或填写格式不符，可查看消息中心详情";
  if (el.indexOf("401") >= 0) return prefix + "账号登录已过期，请返回主页重新连接";
  if (el.indexOf("402") >= 0) return prefix + "该作品需先使用 Credit 积分兑换解锁或当前 Credit 余额不足";
  if (el.indexOf("403") >= 0) return prefix + "当前账号无操作权限或处于禁言/限制期，请看消息中心";
  if (el.indexOf("404") >= 0) return prefix + "目标资源不存在或已被移除";
  if (el.indexOf("409") >= 0) return prefix + "存在重复提交或昵称已被占用，请更换后重试";
  if (el.indexOf("413") >= 0) return prefix + "上传的文件体积超出限制，请换一张小图重试";
  if (el.indexOf("429") >= 0) return prefix + "操作过于频繁，请稍等片刻后再试";
  if (el.indexOf("500") >= 0 || el.indexOf("502") >= 0 || el.indexOf("503") >= 0 || el.indexOf("504") >= 0) {
    return prefix + "服务器暂时繁忙，请稍后重试";
  }
  if (el.indexOf("timeout") >= 0 || el.indexOf("timed out") >= 0 || el.indexOf("202") >= 0) {
    return prefix + "网络连接超时，请靠近路由器或切换网络后重试";
  }
  if (el.indexOf("no system.fetch") >= 0) return prefix + "当前手表环境暂不支持网络请求接口";
  if (el.indexOf("net") >= 0 || el.indexOf("http") >= 0 || el.indexOf("fail") >= 0 || el.indexOf("err") >= 0) {
    return prefix + "网络通信失败，请检查手表网络连接后重试";
  }
  return prefix + e;
}

function deleteComment(itemId, commentId, cb) {
  fetchJson("/api/v1/items/" + encodeURIComponent(String(itemId || "")) + "/comments/" + encodeURIComponent(String(commentId || "")) + "/delete", { method: "POST", body: {} }, cb);
}

function uploadOfficialHeadframe(imageBase64, cb) {
  fetchJson("/api/v1/profile/headframe/official-upload", { method: "POST", body: { imageBase64: String(imageBase64 || "") } }, cb);
}

function getReportMeta(cb) {
  fetchJson("/api/v1/reports/meta", {}, cb);
}

function uploadReportEvidence(imageBase64, cb) {
  fetchJson("/api/v1/reports/evidence", { method: "POST", body: { imageBase64: String(imageBase64 || "") } }, cb);
}

function submitReport(payload, cb) {
  fetchJson("/api/v1/reports", { method: "POST", body: payload || {} }, cb);
}

function submitWorkAppeal(payload, cb) {
  fetchJson("/api/v1/work-appeals", { method: "POST", body: payload || {} }, cb);
}

function getMyWorkAppeals(cb) {
  fetchJson("/api/v1/work-appeals/mine", {}, cb);
}

function getCreditsMe(cb) {
  fetchJson("/api/v1/credits/me", {}, cb);
}

function doCreditCheckin(cb) {
  fetchJson("/api/v1/credits/checkin", { method: "POST", body: {} }, cb);
}

function purchaseWork(kind, targetId, cb) {
  fetchJson("/api/v1/credits/purchase", {
    method: "POST",
    body: { kind: String(kind || "theme"), targetId: String(targetId || ""), confirmed: true }
  }, cb);
}

function claimCreditEvent(payload, cb) {
  fetchJson("/api/v1/credits/events/claim", { method: "POST", body: payload || {} }, cb);
}

function getCreditsLedger(pageOrLimit, pageSizeOrCb, cbMaybe) {
  if (typeof pageSizeOrCb === "function") {
    var lim = Math.max(1, Math.min(50, Number(pageOrLimit || 20)));
    fetchJson("/api/v1/credits/ledger?limit=" + lim, {}, pageSizeOrCb);
    return;
  }
  var pg = Math.max(1, Number(pageOrLimit || 1));
  var ps = Math.max(1, Math.min(50, Number(pageSizeOrCb || 10)));
  fetchJson("/api/v1/credits/ledger?page=" + pg + "&pageSize=" + ps, {}, cbMaybe);
}

function getLegalDocuments(cb) {
  fetchJson("/api/v1/legal/documents", {}, cb);
}

function getLegalDocument(docId, cb) {
  fetchJson("/api/v1/legal/documents/" + encodeURIComponent(String(docId || "terms")), {}, cb);
}

function redeemBetaCode(code, cb) {
  fetchJson("/api/v1/beta/redeem", { method: "POST", body: { code: String(code || "") } }, cb);
}

function getMyBetaWorks(cb) {
  fetchJson("/api/v1/beta/mine", {}, cb);
}

function getToviChatSsoTicket(cb) {
  fetchJson("/api/v1/watch/sso-ticket", { method: "POST", body: { targetApp: "tovi-chat" } }, cb);
}

function getToviChatMeta(cb) {
  fetchJson("/api/v1/ecosystem/tovi-chat", {}, cb);
}

function unfollowAuthor(token, cb) {
  fetchJson("/api/v1/authors/" + encodeURIComponent(String(token || "")) + "/unfollow", { method: "POST", body: {} }, cb);
}

function blockAuthor(token, cb) {
  fetchJson("/api/v1/authors/" + encodeURIComponent(String(token || "")) + "/block", { method: "POST", body: {} }, cb);
}

function unblockAuthor(token, cb) {
  fetchJson("/api/v1/blacklist/" + encodeURIComponent(String(token || "")), { method: "DELETE" }, cb);
}

function getBlacklist(cb) {
  fetchJson("/api/v1/blacklist", {}, cb);
}

function getPmPrefs(cb) {
  fetchJson("/api/v1/pm/prefs", {}, cb);
}

function savePmPrefs(body, cb) {
  fetchJson("/api/v1/pm/prefs", { method: "POST", body: body || {} }, cb);
}

function getPmThreads(cb) {
  fetchJson("/api/v1/pm/threads", {}, cb);
}

function openPmDm(targetToken, cb) {
  fetchJson("/api/v1/pm/dm/open", { method: "POST", body: { targetToken: String(targetToken || "") } }, cb);
}

function getPmMessages(tid, afterSeq, cb) {
  fetchJson("/api/v1/pm/threads/" + encodeURIComponent(String(tid || "")) + "/messages?afterSeq=" + Number(afterSeq || 0), {}, cb);
}

function sendPmMessage(tid, body, cb) {
  fetchJson("/api/v1/pm/threads/" + encodeURIComponent(String(tid || "")) + "/messages", { method: "POST", body: body || {}, timeoutMs: 18000 }, cb);
}

function recallPmMessage(tid, seq, cb) {
  fetchJson("/api/v1/pm/threads/" + encodeURIComponent(String(tid || "")) + "/messages/" + Number(seq || 0) + "/recall", { method: "POST", body: {} }, cb);
}

function reportPmMessage(tid, seq, reason, cb) {
  fetchJson("/api/v1/pm/threads/" + encodeURIComponent(String(tid || "")) + "/messages/" + Number(seq || 0) + "/report", { method: "POST", body: { reason: String(reason || "涉嫌违规私信") } }, cb);
}

function clearPmThread(tid, groupWide, cb) {
  fetchJson("/api/v1/pm/threads/" + encodeURIComponent(String(tid || "")) + "/clear", { method: "POST", body: { groupWide: !!groupWide } }, cb);
}

function forwardPmMessages(srcTid, dstTid, seqs, cb) {
  fetchJson("/api/v1/pm/forward", { method: "POST", body: { sourceThreadId: String(srcTid || ""), targetThreadId: String(dstTid || ""), seqs: seqs || [] }, timeoutMs: 18000 }, cb);
}

function createPmGroup(title, announcement, inviteTokens, cb) {
  fetchJson("/api/v1/pm/groups", { method: "POST", body: { title: String(title || ""), announcement: String(announcement || ""), inviteTokens: inviteTokens || [] }, timeoutMs: 18000 }, cb);
}

function updatePmGroup(tid, body, cb) {
  fetchJson("/api/v1/pm/groups/" + encodeURIComponent(String(tid || "")) + "/update", { method: "POST", body: body || {}, timeoutMs: 18000 }, cb);
}

function invitePmGroup(tid, targetToken, cb) {
  fetchJson("/api/v1/pm/groups/" + encodeURIComponent(String(tid || "")) + "/invite", { method: "POST", body: { targetToken: String(targetToken || "") } }, cb);
}

function decidePmInvite(iid, accept, cb) {
  fetchJson("/api/v1/pm/invites/" + encodeURIComponent(String(iid || "")) + "/decide", { method: "POST", body: { accept: !!accept } }, cb);
}

function kickPmGroup(tid, targetToken, cb) {
  fetchJson("/api/v1/pm/groups/" + encodeURIComponent(String(tid || "")) + "/kick", { method: "POST", body: { targetToken: String(targetToken || "") } }, cb);
}

function leavePmGroup(tid, cb) {
  fetchJson("/api/v1/pm/groups/" + encodeURIComponent(String(tid || "")) + "/leave", { method: "POST", body: {} }, cb);
}

function dissolvePmGroup(tid, cb) {
  fetchJson("/api/v1/pm/groups/" + encodeURIComponent(String(tid || "")) + "/dissolve", { method: "POST", body: {} }, cb);
}

function getPmShareCandidates(kind, q, cb) {
  fetchJson("/api/v1/pm/share-candidates?kind=" + encodeURIComponent(String(kind || "work")) + "&q=" + encodeURIComponent(String(q || "")), {}, cb);
}

function searchAuthors(q, limit, cb) {
  var lim = Math.max(1, Math.min(20, Number(limit || 6)));
  fetchJson("/api/v1/authors/search?q=" + encodeURIComponent(String(q || "")) + "&limit=" + lim, {}, cb);
}

module.exports = {
  fetchJson: fetchJson,
  getCatalog: getCatalog,
  getRpkCatalog: getRpkCatalog,
  getRpkDetail: getRpkDetail,
  getRpkFilesManifest: getRpkFilesManifest,
  checkRpkUpdates: checkRpkUpdates,
  getTopics: getTopics,
  registerWatch: registerWatch,
  getWatchInbox: getWatchInbox,
  getFavorites: getFavorites,
  toggleFavorite: toggleFavorite,
  getWatchHistory: getWatchHistory,
  getItemFeedback: getItemFeedback,
  submitItemFeedback: submitItemFeedback,
  getItemDetail: getItemDetail,
  lookupItemByRes: lookupItemByRes,
  lookupItemsBatch: lookupItemsBatch,
  toggleLike: toggleLike,
  recordDownload: recordDownload,
  getComments: getComments,
  postComment: postComment,
  getProfile: getProfile,
  getAuthorProfile: getAuthorProfile,
  toggleFollow: toggleFollow,
  getAuthorList: getAuthorList,
  getNotifications: getNotifications,
  getNotificationBody: getNotificationBody,
  getAnnouncements: getAnnouncements,
  getAnnouncementDetail: getAnnouncementDetail,
  markAnnouncementsRead: markAnnouncementsRead,
  markNotificationsRead: markNotificationsRead,
  getBindingStatus: getBindingStatus,
  revokeAllSessions: revokeAllSessions,
  createDiyDial: createDiyDial,
  lookupDiyCode: lookupDiyCode,
  checkHealth: checkHealth,
  checkAppUpdate: checkAppUpdate,
  getCompatGuide: getCompatGuide,
  reportDiag: reportDiag,
  probeRawUrl: probeRawUrl,
  getCheckinCalendar: getCheckinCalendar,
  doDailyCheckin: doDailyCheckin,
  reportDeviceSnapshot: reportDeviceSnapshot,
  updateProfileNickname: updateProfileNickname,
  uploadAvatarBase64: uploadAvatarBase64,
  uploadAvatarChunk: uploadAvatarChunk,
  transcodePbgChunk: transcodePbgChunk,
  uploadFileNative: uploadFileNative,
  rpkStageInit: rpkStageInit,
  rpkStageChunk: rpkStageChunk,
  rpkStageInspect: rpkStageInspect,
  rpkStageSubmit: rpkStageSubmit,
  getQrTicket: getQrTicket,
  rateItem: rateItem,
  urgeItem: urgeItem,
  getLeaderboard: getLeaderboard,
  getUrgeNotifications: getUrgeNotifications,
  markUrgeRead: markUrgeRead,
  updateProfileBio: updateProfileBio,
  getHeadframes: getHeadframes,
  setHeadframe: setHeadframe,
  getPendingWatchLogin: getPendingWatchLogin,
  respondWatchLogin: respondWatchLogin,
  humanError: humanError,
  deleteComment: deleteComment,
  uploadOfficialHeadframe: uploadOfficialHeadframe,
  getReportMeta: getReportMeta,
  uploadReportEvidence: uploadReportEvidence,
  submitReport: submitReport,
  submitWorkAppeal: submitWorkAppeal,
  getMyWorkAppeals: getMyWorkAppeals,
  getCreditsMe: getCreditsMe,
  doCreditCheckin: doCreditCheckin,
  purchaseWork: purchaseWork,
  claimCreditEvent: claimCreditEvent,
  getCreditsLedger: getCreditsLedger,
  getLegalDocuments: getLegalDocuments,
  getLegalDocument: getLegalDocument,
  submitCreatorFeedback: submitCreatorFeedback,
  getMyCreatorFeedback: getMyCreatorFeedback,
  replyCreatorFeedback: replyCreatorFeedback,
  redeemBetaCode: redeemBetaCode,
  getMyBetaWorks: getMyBetaWorks,
  isLockedSync: isLockedSync,
  hydrateSuspensionLock: hydrateSuspensionLock,
  probeSuspensionOnBoot: probeSuspensionOnBoot,
  requestVerifiedUnlock: requestVerifiedUnlock,
  enforceSuspendedScreen: enforceSuspendedScreen,
  _hmacSha256Hex: _hmacSha256Hex,
  getToviChatSsoTicket: getToviChatSsoTicket,
  getToviChatMeta: getToviChatMeta,
  unfollowAuthor: unfollowAuthor,
  blockAuthor: blockAuthor,
  unblockAuthor: unblockAuthor,
  getBlacklist: getBlacklist,
  getPmPrefs: getPmPrefs,
  savePmPrefs: savePmPrefs,
  getPmThreads: getPmThreads,
  openPmDm: openPmDm,
  getPmMessages: getPmMessages,
  sendPmMessage: sendPmMessage,
  recallPmMessage: recallPmMessage,
  reportPmMessage: reportPmMessage,
  clearPmThread: clearPmThread,
  forwardPmMessages: forwardPmMessages,
  createPmGroup: createPmGroup,
  updatePmGroup: updatePmGroup,
  invitePmGroup: invitePmGroup,
  decidePmInvite: decidePmInvite,
  kickPmGroup: kickPmGroup,
  leavePmGroup: leavePmGroup,
  dissolvePmGroup: dissolvePmGroup,
  getPmShareCandidates: getPmShareCandidates,
  searchAuthors: searchAuthors
};
