/* Tovi Play Smart Racing Relay & SWR Accelerator (ES5 Safe, Chrome 66+)
 * - Keeps browser address bar unchanged (https://play.example.com)
 * - Transparently routes /api/* through Shanghai Keepalive BGP Relay (2-15x faster in CN)
 *   with automatic 3.2s fallback to Same-Origin /api/* if port 8445 is blocked by campus/ISP firewall
 * - Adds 12s SWR memory+session cache for safe public GETs (instant tab/reload paint)
 */
(function (w, d) {
  "use strict";
  if (!w.fetch || w.__TOVI_FETCH_WRAPPED__) return;
  w.__TOVI_FETCH_WRAPPED__ = true;

  var nativeFetch = w.fetch.bind(w);
  var RELAY_BASE = String(w.__TOVI_API_RELAY__ || "").replace(/\/+$/, "");
  var RELAY_MODE = String(w.__TOVI_RELAY_MODE__ || "sh_relay");
  var isOnRelayHost = (RELAY_MODE === "same_origin_relay");
  var forceHkDirect = (RELAY_MODE === "hk_direct");

  // Track relay health per tab; if port 8445 is blocked on user's Wi-Fi, pause relay for 3 min
  var relayPausedUntil = 0;
  var relayOkCount = 0;
  var relayFailCount = 0;
  var lastRoute = isOnRelayHost ? "same_origin_relay" : ((RELAY_BASE && !forceHkDirect) ? "sh_relay" : "hk_direct");

  w.__TOVI_NET_STATUS__ = function () {
    return {
      route: lastRoute,
      relayBase: RELAY_BASE,
      mode: RELAY_MODE,
      relayOk: relayOkCount,
      relayFail: relayFailCount,
      relayPaused: Date.now() < relayPausedUntil
    };
  };

  // Safe public GET paths eligible for short client SWR cache (12s fresh, 90s stale)
  var SWR_RE = /^\/api\/v1\/(meta|topics|announcements|leaderboard|partner\/novastore|terms\/distribution)(\?.*)?$/;
  var swrMem = {};
  var SWR_FRESH_MS = 12000;
  var SWR_STALE_MS = 90000;

  function swrKey(url) { return "__tovi_swr__:" + url; }
  function swrGet(url) {
    var rec = swrMem[url];
    if (!rec) {
      try {
        var raw = w.sessionStorage && w.sessionStorage.getItem(swrKey(url));
        if (raw) rec = JSON.parse(raw);
      } catch (_) {}
    }
    if (!rec || !rec.ts || typeof rec.body !== "string") return null;
    var age = Date.now() - rec.ts;
    if (age > SWR_STALE_MS) return null;
    return { body: rec.body, fresh: age <= SWR_FRESH_MS };
  }
  function swrSet(url, body) {
    if (!body || body.length > 180000) return;
    var rec = { ts: Date.now(), body: body };
    swrMem[url] = rec;
    try { if (w.sessionStorage) w.sessionStorage.setItem(swrKey(url), JSON.stringify(rec)); } catch (_) {}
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
    } catch (_) {}
  }

  function makeJsonResp(bodyStr) {
    if (typeof Response === "function") {
      return new Response(bodyStr, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "X-Tovi-SWR": "HIT" } });
    }
    return {
      ok: true,
      status: 200,
      headers: { get: function () { return "application/json"; } },
      text: function () { return Promise.resolve(bodyStr); },
      json: function () { return Promise.resolve(JSON.parse(bodyStr)); },
      clone: function () { return makeJsonResp(bodyStr); }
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
    // Skip admin panel routes (admin.js manages its own relay probe & cache)
    if (urlStr.indexOf("/api/admin/") === 0) return false;
    // Never force large file uploads through the 3 Mbps Shanghai relay first (5-11x slower & caused 12s aborts!)
    if (isUploadRequest(urlStr, opts)) return false;
    // Keep SSE stream on relay only if already proven healthy
    var isStream = (urlStr.indexOf("/api/v1/ai/chat/stream") === 0);
    if (isStream && relayOkCount === 0) return false;
    return true;
  }

  function fetchWithTimeout(url, opts, ms) {
    if (!ms || typeof AbortController === "undefined" || (opts && opts.signal)) {
      return nativeFetch(url, opts);
    }
    var ac = new AbortController();
    var timer = setTimeout(function () { try { ac.abort(); } catch (_) {} }, ms);
    var merged = Object.assign({}, opts || {}, { signal: ac.signal });
    return nativeFetch(url, merged).then(
      function (r) { clearTimeout(timer); return r; },
      function (e) { clearTimeout(timer); throw e; }
    );
  }

  function doNetworkFetch(urlStr, init) {
    var method = String((init && init.method) || "GET").toUpperCase();
    var uploadReq = isUploadRequest(urlStr, init);

    // Upload strategy: Direct Same-Origin HK primary with hard 95s timeout (never hangs 10+ min on stalled TCP).
    // Never blindly re-upload on HTTP 504 (backend may still be committing -> avoids duplicate/409 conflicts).
    // Only fall back to Shanghai Relay if transport failed AND relay port 8445 is not currently paused/blocked.
    if (uploadReq) {
      lastRoute = isOnRelayHost ? "same_origin_relay" : "hk_direct";
      return fetchWithTimeout(urlStr, init, 95000).then(function (resp) {
        if (resp && (resp.status === 502 || resp.status === 503) && RELAY_BASE && !isOnRelayHost && !forceHkDirect && Date.now() >= relayPausedUntil) {
          throw new Error("hk_upload_upstream_" + resp.status);
        }
        return resp;
      }).catch(function (err) {
        if (!RELAY_BASE || isOnRelayHost || forceHkDirect || Date.now() < relayPausedUntil) throw err;
        var relayUrlUp = RELAY_BASE + urlStr.slice(4);
        var relayInitUp = Object.assign({}, init || {});
        relayInitUp.mode = "cors";
        relayInitUp.credentials = "omit";
        lastRoute = "sh_relay_upload_fb";
        return fetchWithTimeout(relayUrlUp, relayInitUp, 95000);
      });
    }

    var isStream = (urlStr.indexOf("/api/v1/ai/chat/stream") === 0);
    if (!canUseRelay(urlStr, init)) {
      lastRoute = isOnRelayHost ? "same_origin_relay" : "hk_direct";
      return fetchWithTimeout(urlStr, init, isStream ? 0 : 45000);
    }
    var relayUrl = RELAY_BASE + urlStr.slice(4); // replace leading '/api' with RELAY_BASE
    var relayInit = Object.assign({}, init || {});
    // Cross-origin relay uses header auth (X-Watch-Token / X-Web-Session), not cookies
    relayInit.mode = "cors";
    relayInit.credentials = "omit";
    // Fast 3.5s GET / 6s POST failover so blocked port 8445 NEVER stalls logins/actions for 30s!
    var timeoutMs = isStream ? 0 : (method === "GET" ? 3500 : 6000);

    return fetchWithTimeout(relayUrl, relayInit, timeoutMs).then(function (resp) {
      if (resp && resp.status >= 502 && resp.status <= 504) {
        throw new Error("relay_upstream_" + resp.status);
      }
      relayOkCount++;
      relayFailCount = 0;
      lastRoute = "sh_relay";
      return resp;
    }).catch(function () {
      relayFailCount++;
      if (relayFailCount >= 2) {
        relayPausedUntil = Date.now() + 300000;
      }
      lastRoute = "hk_direct";
      return fetchWithTimeout(urlStr, init, isStream ? 0 : 45000);
    });
  }

  function activeReqLang() {
    try {
      if (w.ToviI18n && typeof w.ToviI18n.getRequestLang === "function") {
        return String(w.ToviI18n.getRequestLang() || "");
      }
    } catch (_) {}
    return "";
  }
  function withLangHeader(init, urlStr) {
    var lg = activeReqLang();
    if (!lg || (urlStr && urlStr.indexOf("/api/v1/i18n/") === 0)) return init;
    var merged = Object.assign({}, init || {});
    var h = {};
    if (merged.headers) {
      if (typeof Headers !== "undefined" && merged.headers instanceof Headers) {
        merged.headers.forEach(function (v, k) { h[k] = v; });
      } else {
        Object.assign(h, merged.headers);
      }
    }
    if (!h["X-Tovi-Lang"] && !h["x-tovi-lang"]) h["X-Tovi-Lang"] = lg;
    merged.headers = h;
    return merged;
  }
  w.addEventListener("tovi:langchange", function () { swrClear(); });

  w.fetch = function (input, init) {
    var urlStr = "";
    if (typeof input === "string") urlStr = input;
    else if (input && typeof input.url === "string") urlStr = input.url;

    // Normalize full origin URLs targeting current origin /api/
    try {
      if (urlStr && w.location && urlStr.indexOf(w.location.origin + "/api/") === 0) {
        urlStr = urlStr.slice(w.location.origin.length);
      }
    } catch (_) {}

    if (!urlStr || urlStr.indexOf("/api/") !== 0 || urlStr.indexOf("/api/admin/") === 0) {
      return nativeFetch(input, init);
    }

    var effInit = withLangHeader(init, urlStr);
    var method = String((effInit && effInit.method) || (input && input.method) || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      swrClear();
      return doNetworkFetch(urlStr, effInit);
    }

    // Check SWR cache for safe public GETs (isolated per active language!)
    if (SWR_RE.test(urlStr)) {
      var swrTag = (activeReqLang() || "zh-CN") + "|" + urlStr;
      var hit = swrGet(swrTag);
      if (hit) {
        if (!hit.fresh) {
          doNetworkFetch(urlStr, effInit).then(function (r) {
            if (r && r.ok) return r.text().then(function (txt) { swrSet(swrTag, txt); });
          }).catch(function () {});
        }
        return Promise.resolve(makeJsonResp(hit.body));
      }
      return doNetworkFetch(urlStr, effInit).then(function (resp) {
        if (resp && resp.ok && typeof resp.clone === "function") {
          resp.clone().text().then(function (txt) { swrSet(swrTag, txt); }).catch(function () {});
        }
        return resp;
      });
    }

    return doNetworkFetch(urlStr, effInit);
  };

  // Warm relay TLS connection silently in background right after script parse
  if (RELAY_BASE && !isOnRelayHost && !forceHkDirect) {
    setTimeout(function () {
      fetchWithTimeout(RELAY_BASE + "/v1/meta", { method: "GET", mode: "cors", credentials: "omit" }, 3000)
        .then(function (r) {
          if (r && r.ok) {
            relayOkCount++;
            lastRoute = "sh_relay";
            return r.text().then(function (txt) { swrSet("/api/v1/meta", txt); });
          }
        })
        .catch(function () {
          relayFailCount++;
          if (relayFailCount >= 2) relayPausedUntil = Date.now() + 180000;
        });
    }, 30);
  }
})(window, document);
