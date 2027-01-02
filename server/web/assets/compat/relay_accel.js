(function(w, d) {
  "use strict";
  if (!w.fetch || w.__TOVI_FETCH_WRAPPED__) return;
  w.__TOVI_FETCH_WRAPPED__ = true;
  var nativeFetch = w.fetch.bind(w);
  var RELAY_BASE = String(w.__TOVI_API_RELAY__ || "").replace(/\/+$/, "");
  var RELAY_MODE = String(w.__TOVI_RELAY_MODE__ || "sh_relay");
  var isOnRelayHost = RELAY_MODE === "same_origin_relay";
  var forceHkDirect = RELAY_MODE === "hk_direct";
  var relayPausedUntil = 0;
  var relayOkCount = 0;
  var relayFailCount = 0;
  var lastRoute = isOnRelayHost ? "same_origin_relay" : RELAY_BASE && !forceHkDirect ? "sh_relay" : "hk_direct";
  w.__TOVI_NET_STATUS__ = function() {
    return {
      route: lastRoute,
      relayBase: RELAY_BASE,
      mode: RELAY_MODE,
      relayOk: relayOkCount,
      relayFail: relayFailCount,
      relayPaused: Date.now() < relayPausedUntil
    };
  };
  var SWR_RE = /^\/api\/v1\/(meta|topics|announcements|leaderboard|partner\/novastore|terms\/distribution)(\?.*)?$/;
  var swrMem = {};
  var SWR_FRESH_MS = 12e3;
  var SWR_STALE_MS = 9e4;
  function swrKey(url) {
    return "__tovi_swr__:" + url;
  }
  function swrGet(url) {
    var rec = swrMem[url];
    if (!rec) {
      try {
        var raw = w.sessionStorage && w.sessionStorage.getItem(swrKey(url));
        if (raw) rec = JSON.parse(raw);
      } catch (_) {
      }
    }
    if (!rec || !rec.ts || typeof rec.body !== "string") return null;
    var age = Date.now() - rec.ts;
    if (age > SWR_STALE_MS) return null;
    return { body: rec.body, fresh: age <= SWR_FRESH_MS };
  }
  function swrSet(url, body) {
    if (!body || body.length > 18e4) return;
    var rec = { ts: Date.now(), body };
    swrMem[url] = rec;
    try {
      if (w.sessionStorage) w.sessionStorage.setItem(swrKey(url), JSON.stringify(rec));
    } catch (_) {
    }
  }
  function swrClear() {
    swrMem = {};
    try {
      if (w.sessionStorage) {
        var rm = [];
        for (var i = 0; i < w.sessionStorage.length; i++) {
          var k = w.sessionStorage.key(i);
          if (k && k.indexOf("__tovi_swr__:") === 0) rm.push(k);
        }
        for (var j = 0; j < rm.length; j++) w.sessionStorage.removeItem(rm[j]);
      }
    } catch (_) {
    }
  }
  function makeJsonResp(bodyStr) {
    if (typeof Response === "function") {
      return new Response(bodyStr, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "X-Tovi-SWR": "HIT" } });
    }
    return {
      ok: true,
      status: 200,
      headers: { get: function() {
        return "application/json";
      } },
      text: function() {
        return Promise.resolve(bodyStr);
      },
      json: function() {
        return Promise.resolve(JSON.parse(bodyStr));
      },
      clone: function() {
        return makeJsonResp(bodyStr);
      }
    };
  }
  function isUploadRequest(urlStr, opts) {
    var body = opts && opts.body;
    if (body && typeof FormData !== "undefined" && body instanceof FormData) return true;
    return /^\/api\/v1\/(upload|rpk\/upload|rpk\/inspect|upload\/inspect|ephemeral\/upload|profile\/avatar|profile\/bg|items\/[^/]+\/update|rpk\/[^/]+\/update)(\?|$)/.test(urlStr);
  }
  function canUseRelay(urlStr, opts) {
    if (!RELAY_BASE || isOnRelayHost || forceHkDirect) return false;
    if (Date.now() < relayPausedUntil) return false;
    if (urlStr.indexOf("/api/") !== 0) return false;
    if (urlStr.indexOf("/api/admin/") === 0) return false;
    if (isUploadRequest(urlStr, opts)) return false;
    var isStream = urlStr.indexOf("/api/v1/ai/chat/stream") === 0;
    if (isStream && relayOkCount === 0) return false;
    return true;
  }
  function fetchWithTimeout(url, opts, ms) {
    if (!ms || typeof AbortController === "undefined" || opts && opts.signal) {
      return nativeFetch(url, opts);
    }
    var ac = new AbortController();
    var timer = setTimeout(function() {
      try {
        ac.abort();
      } catch (_) {
      }
    }, ms);
    var merged = Object.assign({}, opts || {}, { signal: ac.signal });
    return nativeFetch(url, merged).then(
      function(r) {
        clearTimeout(timer);
        return r;
      },
      function(e) {
        clearTimeout(timer);
        throw e;
      }
    );
  }
  function doNetworkFetch(urlStr, init) {
    var method = String(init && init.method || "GET").toUpperCase();
    var uploadReq = isUploadRequest(urlStr, init);
    if (uploadReq) {
      lastRoute = isOnRelayHost ? "same_origin_relay" : "hk_direct";
      return fetchWithTimeout(urlStr, init, 95e3).then(function(resp) {
        if (resp && (resp.status === 502 || resp.status === 503) && RELAY_BASE && !isOnRelayHost && !forceHkDirect && Date.now() >= relayPausedUntil) {
          throw new Error("hk_upload_upstream_" + resp.status);
        }
        return resp;
      }).catch(function(err) {
        if (!RELAY_BASE || isOnRelayHost || forceHkDirect || Date.now() < relayPausedUntil) throw err;
        var relayUrlUp = RELAY_BASE + urlStr.slice(4);
        var relayInitUp = Object.assign({}, init || {});
        relayInitUp.mode = "cors";
        relayInitUp.credentials = "omit";
        lastRoute = "sh_relay_upload_fb";
        return fetchWithTimeout(relayUrlUp, relayInitUp, 95e3);
      });
    }
    var isStream = urlStr.indexOf("/api/v1/ai/chat/stream") === 0;
    if (!canUseRelay(urlStr, init)) {
      lastRoute = isOnRelayHost ? "same_origin_relay" : "hk_direct";
      return fetchWithTimeout(urlStr, init, isStream ? 0 : 45e3);
    }
    var relayUrl = RELAY_BASE + urlStr.slice(4);
    var relayInit = Object.assign({}, init || {});
    relayInit.mode = "cors";
    relayInit.credentials = "omit";
    var timeoutMs = isStream ? 0 : method === "GET" ? 3500 : 6e3;
    return fetchWithTimeout(relayUrl, relayInit, timeoutMs).then(function(resp) {
      if (resp && resp.status >= 502 && resp.status <= 504) {
        throw new Error("relay_upstream_" + resp.status);
      }
      relayOkCount++;
      relayFailCount = 0;
      lastRoute = "sh_relay";
      return resp;
    }).catch(function() {
      relayFailCount++;
      if (relayFailCount >= 2) {
        relayPausedUntil = Date.now() + 3e5;
      }
      lastRoute = "hk_direct";
      return fetchWithTimeout(urlStr, init, isStream ? 0 : 45e3);
    });
  }
  function activeReqLang() {
    try {
      if (w.ToviI18n && typeof w.ToviI18n.getRequestLang === "function") {
        return String(w.ToviI18n.getRequestLang() || "");
      }
    } catch (_) {
    }
    return "";
  }
  function withLangHeader(init, urlStr) {
    var lg = activeReqLang();
    if (!lg || urlStr && urlStr.indexOf("/api/v1/i18n/") === 0) return init;
    var merged = Object.assign({}, init || {});
    var h = {};
    if (merged.headers) {
      if (typeof Headers !== "undefined" && merged.headers instanceof Headers) {
        merged.headers.forEach(function(v, k) {
          h[k] = v;
        });
      } else {
        Object.assign(h, merged.headers);
      }
    }
    if (!h["X-Tovi-Lang"] && !h["x-tovi-lang"]) h["X-Tovi-Lang"] = lg;
    merged.headers = h;
    return merged;
  }
  w.addEventListener("tovi:langchange", function() {
    swrClear();
  });
  w.fetch = function(input, init) {
    var urlStr = "";
    if (typeof input === "string") urlStr = input;
    else if (input && typeof input.url === "string") urlStr = input.url;
    try {
      if (urlStr && w.location && urlStr.indexOf(w.location.origin + "/api/") === 0) {
        urlStr = urlStr.slice(w.location.origin.length);
      }
    } catch (_) {
    }
    if (!urlStr || urlStr.indexOf("/api/") !== 0 || urlStr.indexOf("/api/admin/") === 0) {
      return nativeFetch(input, init);
    }
    var effInit = withLangHeader(init, urlStr);
    var method = String(effInit && effInit.method || input && input.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      swrClear();
      return doNetworkFetch(urlStr, effInit);
    }
    if (SWR_RE.test(urlStr)) {
      var swrTag = (activeReqLang() || "zh-CN") + "|" + urlStr;
      var hit = swrGet(swrTag);
      if (hit) {
        if (!hit.fresh) {
          doNetworkFetch(urlStr, effInit).then(function(r) {
            if (r && r.ok) return r.text().then(function(txt) {
              swrSet(swrTag, txt);
            });
          }).catch(function() {
          });
        }
        return Promise.resolve(makeJsonResp(hit.body));
      }
      return doNetworkFetch(urlStr, effInit).then(function(resp) {
        if (resp && resp.ok && typeof resp.clone === "function") {
          resp.clone().text().then(function(txt) {
            swrSet(swrTag, txt);
          }).catch(function() {
          });
        }
        return resp;
      });
    }
    return doNetworkFetch(urlStr, effInit);
  };
  if (RELAY_BASE && !isOnRelayHost && !forceHkDirect) {
    setTimeout(function() {
      fetchWithTimeout(RELAY_BASE + "/v1/meta", { method: "GET", mode: "cors", credentials: "omit" }, 3e3).then(function(r) {
        if (r && r.ok) {
          relayOkCount++;
          lastRoute = "sh_relay";
          return r.text().then(function(txt) {
            swrSet("/api/v1/meta", txt);
          });
        }
      }).catch(function() {
        relayFailCount++;
        if (relayFailCount >= 2) relayPausedUntil = Date.now() + 18e4;
      });
    }, 30);
  }
})(window, document);
