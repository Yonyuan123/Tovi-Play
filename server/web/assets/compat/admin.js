var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
  const snack = (msg) => {
    if (window.mdui && window.mdui.snackbar) {
      const sb = window.mdui.snackbar({ message: String(msg || ""), placement: "bottom-end" });
      if (sb && sb.style) sb.style.zIndex = "9999";
    }
  };
  function copyText(txt, label = "\u5185\u5BB9") {
    return __async(this, null, function* () {
      try {
        yield navigator.clipboard.writeText(String(txt || ""));
        snack(`\u5DF2\u590D\u5236${label}\uFF1A${String(txt || "").slice(0, 28)}`);
      } catch (e) {
        snack("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u4E2D\u590D\u5236");
      }
    });
  }
  const state = {
    sid: sessionStorage.getItem("tovi_admin_sid") || "",
    admin: null,
    perms: {},
    session: {},
    view: "overview",
    challengeId: "",
    pendingCreds: null,
    selectedWorkIds: /* @__PURE__ */ new Set(),
    wkMode: "live",
    wkCat: "all",
    wkVis: "all",
    wkSort: "latest",
    wkPage: 1,
    wkTotalPages: 1,
    cmtOnlyReplies: false,
    usFilter: "all",
    usSort: "active",
    usPage: 1,
    usTotalPages: 1,
    apKind: "developer_badge",
    apStatus: "pending",
    secTab: "audit",
    rpkTab: "pending",
    secOnlyRev: false,
    secAdminFilter: "",
    secAdminFilterName: "",
    conHistory: [],
    conHistIdx: -1,
    qrStream: null,
    qrRaf: 0,
    _syncingNav: false,
    _lastWorksPageIds: []
  };
  function mountIcons(root = document) {
    if (window.ToviIcons && typeof window.ToviIcons.mount === "function") {
      window.ToviIcons.mount(root);
    }
  }
  const AUDIT_ACTION_LABELS = {
    admin_login: "\u7BA1\u7406\u5458\u767B\u5F55",
    admin_login_mfa: "MFA \u591A\u56E0\u7D20\u767B\u5F55",
    watch_qr_verified: "\u624B\u8868\u626B\u7801\u590D\u6838",
    bind_admin_email: "\u7ED1\u5B9A\u72EC\u7ACB\u90AE\u7BB1",
    enable_admin_2fa: "\u542F\u7528\u72EC\u7ACB 2FA",
    disable_admin_2fa: "\u5173\u95ED\u72EC\u7ACB 2FA",
    rotate_login_key: "\u8F6E\u6362 32 \u4F4D\u5BC6\u94A5",
    takedown_work: "\u4E0B\u67B6\u4F5C\u54C1",
    restore_work: "\u6062\u590D\u4F5C\u54C1\u4E0A\u67B6",
    batch_download_works: "\u6279\u91CF\u6253\u5305\u4E0B\u8F7D",
    delete_comment: "\u5220\u9664\u8BC4\u8BBA",
    review_dev_app_approve: "\u6279\u51C6\u5F00\u53D1\u8005\u8BA4\u8BC1",
    review_dev_app_reject: "\u9A73\u56DE\u5F00\u53D1\u8005\u8BA4\u8BC1",
    approve_sub_admin: "\u6279\u51C6\u5B50\u7BA1\u7406\u5458",
    reject_sub_admin: "\u9A73\u56DE\u5B50\u7BA1\u7406\u5458",
    update_official_studio: "\u66F4\u65B0\u5B98\u65B9\u5DE5\u4F5C\u5BA4",
    update_admin_profile: "\u66F4\u65B0\u7BA1\u7406\u5458\u8D44\u6599",
    admin_upload_work: "\u5B98\u65B9\u53D1\u5E03\u4F5C\u54C1",
    publish_announcement: "\u53D1\u5E03\u66F4\u65B0\u516C\u544A",
    publish_normal_announcement: "\u7FA4\u53D1\u666E\u901A\u516C\u544A",
    mute_user: "\u7981\u8A00\u7528\u6237",
    unmute_user: "\u89E3\u9664\u7981\u8A00",
    notify_user: "\u53D1\u9001\u6CBB\u7406\u901A\u77E5",
    grant_badge: "\u53D8\u66F4\u8BA4\u8BC1\u6807\u7B7E",
    rollback_sub_admin_action: "\u8D85\u7BA1\u4E00\u952E\u64A4\u9500",
    ban_sub_admin: "\u5C01\u7981\u5B50\u7BA1\u7406\u5458",
    unban_sub_admin: "\u89E3\u5C01\u5B50\u7BA1\u7406\u5458",
    revoke_sub_admin: "\u540A\u9500\u5B50\u7BA1\u7406\u5458",
    auto_ban_sub_admin: "\u98CE\u63A7\u81EA\u52A8\u5C01\u7981",
    submit_ban_appeal: "\u63D0\u4EA4\u89E3\u5C01\u7533\u8BC9",
    review_appeal_approve: "\u901A\u8FC7\u89E3\u5C01\u7533\u8BC9",
    review_appeal_reject: "\u9A73\u56DE\u89E3\u5C01\u7533\u8BC9",
    console_exec: "\u63A7\u5236\u53F0\u6307\u4EE4",
    sub_admin_expired_destroy: "24h\u672A\u767B\u81EA\u52A8\u9500\u6BC1",
    bootstrap_super_admin: "CLI \u521D\u59CB\u5316\u8D85\u7BA1",
    approve_rpk_app: "\u6279\u51C6\u4E0A\u67B6 RPK \u5E94\u7528",
    reject_rpk_app: "\u9A73\u56DE RPK \u4E0A\u67B6\u7533\u8BF7",
    takedown_rpk_app: "\u4E0B\u67B6 RPK \u5E94\u7528",
    restore_rpk_app: "\u6062\u590D RPK \u4E0A\u67B6",
    ai_quarantine_release: "\u4EBA\u5DE5\u653E\u884C AI \u9694\u79BB\u66F4\u65B0",
    ai_quarantine_reject: "\u786E\u8BA4\u9A73\u56DE AI \u9694\u79BB\u66F4\u65B0",
    rollback_ai_decision: "\u64A4\u56DE AI \u81EA\u52A8\u653E\u884C\u5E76\u56DE\u6EDA",
    toggle_relaxed_review_mode: "\u5207\u6362 AI\u5FEB\u901F\u5BA1\u6838\u6A21\u5F0F",
    ai_guard_block: "AI\u5B88\u536B\u62E6\u622A\u9AD8\u5371\u64CD\u4F5C",
    ai_guard_revoke: "AI\u5B88\u536B\u7D27\u6025\u540A\u9500\u51ED\u636E",
    credit_adjust: "\u5B9A\u5411\u8C03\u6574 Credit",
    credit_event_create: "\u53D1\u5E03 Credit \u6D3B\u52A8",
    credit_event_toggle: "\u542F\u505C Credit \u6D3B\u52A8",
    credit_refund_work: "\u8FDD\u89C4\u4F5C\u54C1\u5168\u989D\u9000\u6B3E",
    credit_auto_refund: "\u4E0B\u67B6\u81EA\u52A8\u9000\u6B3E"
  };
  function fmtAuditAction(act) {
    if (!act) return "\u64CD\u4F5C";
    if (act.startsWith("security_signal:")) return "\u98CE\u63A7\u8B66\u62A5 \xB7 " + act.slice(16);
    return AUDIT_ACTION_LABELS[act] || act;
  }
  function renderBadgeSvg(badge) {
    if (!badge || !badge.tier) return "";
    const map = {
      1: ["badge_official", "#D97706", "#FEF3C7"],
      2: ["badge_core", "#2563EB", "#DBEAFE"],
      3: ["badge_dev", "#059669", "#D1FAE5"],
      4: ["badge_creator", "#7C3AED", "#EDE9FE"]
    };
    const [ic, fg, bg] = map[Number(badge.tier)] || ["badge_creator", "#7C3AED", "#EDE9FE"];
    const svgHtml = window.ToviIcons && window.ToviIcons.svg ? window.ToviIcons.svg(ic, 14) : "";
    return `<span class="adm-vbadge" style="color:${fg};background:${bg};">${svgHtml}<span>${esc(badge.label || "")}</span></span>`;
  }
  function syncBatchDlBtn() {
    const cnt = state.selectedWorkIds.size;
    if ($("wk-batch-dl-lbl")) $("wk-batch-dl-lbl").textContent = `\u6279\u91CF\u4E0B\u8F7D\u6240\u9009 ZIP (${cnt})`;
    if ($("wk-batch-dl-btn")) $("wk-batch-dl-btn").disabled = cnt === 0;
  }
  function applyTheme(isDark) {
    const h = document.documentElement;
    h.classList.toggle("mdui-theme-dark", !!isDark);
    h.classList.toggle("mdui-theme-light", !isDark);
    try {
      localStorage.setItem("tovi_admin_theme", isDark ? "dark" : "light");
    } catch (e) {
    }
    const ic = $("adm-theme-ic");
    if (ic) {
      ic.setAttribute("data-icon", isDark ? "light_mode" : "dark_mode");
      mountIcons(ic.parentElement || document);
    }
  }
  const _API_RELAY = String(window.__TOVI_API_RELAY__ || "").replace(/\/+$/, "");
  const _GET_CACHE = /* @__PURE__ */ new Map();
  const _GET_CACHE_TTL_MS = 2e4;
  const _GET_CACHE_STALE_MS = 6e3;
  const _NET_STATE = {
    mode: sessionStorage.getItem("tovi_adm_route") || (_API_RELAY && location.hostname === "play.example.com" ? "relay" : "direct"),
    relayBrokenUntil: 0,
    lastMs: 0,
    probing: false
  };
  function clearAdmGetCache() {
    _GET_CACHE.clear();
  }
  function updateNetPill() {
    const el = $("adm-net-pill");
    if (!el || !_API_RELAY) return;
    el.classList.add("is-visible");
    const useRelay = _NET_STATE.mode === "relay" && Date.now() >= _NET_STATE.relayBrokenUntil;
    const msTxt = _NET_STATE.lastMs > 0 ? ` \xB7 ${_NET_STATE.lastMs}ms` : "";
    el.textContent = useRelay ? `\u4E0A\u6D77\u4E13\u7EBF\u52A0\u901F${msTxt}` : `\u9999\u6E2F\u76F4\u8FDE${msTxt}`;
    el.classList.toggle("is-relay", useRelay);
    el.classList.toggle("is-direct", !useRelay);
  }
  function _resolveApiUrl(path, forceDirect = false) {
    if (!forceDirect && _API_RELAY && _NET_STATE.mode === "relay" && Date.now() >= _NET_STATE.relayBrokenUntil && typeof path === "string" && path.startsWith("/api/")) {
      return _API_RELAY + path.slice(4);
    }
    return path;
  }
  function probeAdminApiRoute(notify = false) {
    return __async(this, null, function* () {
      if (!_API_RELAY || _NET_STATE.probing) return;
      _NET_STATE.probing = true;
      const pingPath = "/api/v1/app/update?versionCode=531";
      const timed = (url, timeoutMs) => __async(null, null, function* () {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), timeoutMs);
        const t0 = performance.now();
        try {
          const r = yield fetch(url, { method: "GET", cache: "no-store", signal: ctrl.signal });
          clearTimeout(tid);
          if (!r.ok) return { ok: false, ms: 99999 };
          return { ok: true, ms: Math.round(performance.now() - t0) };
        } catch (e) {
          clearTimeout(tid);
          return { ok: false, ms: 99999 };
        }
      });
      try {
        const [sh, hk] = yield Promise.all([
          timed(_API_RELAY + pingPath.slice(4), 3500),
          timed(pingPath, 3500)
        ]);
        if (sh.ok && (!hk.ok || sh.ms <= hk.ms + 60)) {
          _NET_STATE.mode = "relay";
          _NET_STATE.relayBrokenUntil = 0;
          _NET_STATE.lastMs = sh.ms;
        } else if (hk.ok) {
          _NET_STATE.mode = "direct";
          _NET_STATE.lastMs = hk.ms;
        }
        try {
          sessionStorage.setItem("tovi_adm_route", _NET_STATE.mode);
        } catch (e) {
        }
        updateNetPill();
        if (notify) {
          snack(`\u94FE\u8DEF\u6D4B\u901F\u5B8C\u6210\uFF1A\u4E0A\u6D77\u4E13\u7EBF ${sh.ok ? sh.ms + "ms" : "\u8D85\u65F6"} / \u9999\u6E2F\u76F4\u8FDE ${hk.ok ? hk.ms + "ms" : "\u8D85\u65F6"}\uFF0C\u5DF2\u81EA\u52A8\u9009\u62E9${_NET_STATE.mode === "relay" ? "\u4E0A\u6D77\u4E13\u7EBF\u52A0\u901F" : "\u9999\u6E2F\u76F4\u8FDE"}`);
        }
      } finally {
        _NET_STATE.probing = false;
      }
    });
  }
  function _rawAdmFetch(path, opts, headers) {
    return __async(this, null, function* () {
      const url = _resolveApiUrl(path, false);
      const usedRelay = url !== path;
      const t0 = performance.now();
      try {
        const resp = yield fetch(url, Object.assign({}, opts, { headers }));
        if (usedRelay && (resp.status === 502 || resp.status === 503 || resp.status === 504)) {
          throw new Error(`relay_http_${resp.status}`);
        }
        _NET_STATE.lastMs = Math.max(1, Math.round(performance.now() - t0));
        updateNetPill();
        return resp;
      } catch (err) {
        if (usedRelay) {
          _NET_STATE.relayBrokenUntil = Date.now() + 6e4;
          updateNetPill();
          const t1 = performance.now();
          const fbResp = yield fetch(path, Object.assign({}, opts, { headers }));
          _NET_STATE.lastMs = Math.max(1, Math.round(performance.now() - t1));
          updateNetPill();
          return fbResp;
        }
        throw err;
      }
    });
  }
  function admFetch(_0) {
    return __async(this, arguments, function* (path, opts = {}, retryAfterQr = true) {
      const method = String(opts && opts.method || "GET").toUpperCase();
      const isReadGet = method === "GET" && !(opts && opts.noCache) && typeof path === "string" && path.startsWith("/api/admin/v1/") && !path.includes("/auth/") && !path.includes("/download");
      const cacheKey = isReadGet ? `${state.sid || ""}:${path}` : "";
      if (method !== "GET") {
        clearAdmGetCache();
      } else if (cacheKey && _GET_CACHE.has(cacheKey)) {
        const hit = _GET_CACHE.get(cacheKey);
        const age = Date.now() - hit.ts;
        if (age < _GET_CACHE_TTL_MS) {
          if (age > _GET_CACHE_STALE_MS && !hit.refreshing) {
            hit.refreshing = true;
            const bgHeaders = Object.assign({ "Content-Type": "application/json" }, opts && opts.headers || {});
            if (state.sid) bgHeaders["X-Admin-Session"] = state.sid;
            _rawAdmFetch(path, opts, bgHeaders).then((r) => r.ok ? r.json().then((d) => ({ status: r.status, ok: r.ok, data: d })) : null).then((res) => {
              if (res && res.data && res.data.ok) _GET_CACHE.set(cacheKey, { ts: Date.now(), res, refreshing: false });
            }).catch(() => {
            }).finally(() => {
              if (_GET_CACHE.has(cacheKey)) _GET_CACHE.get(cacheKey).refreshing = false;
            });
          }
          return hit.res;
        }
        _GET_CACHE.delete(cacheKey);
      }
      const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
      if (state.sid) headers["X-Admin-Session"] = state.sid;
      if (opts.body instanceof FormData) delete headers["Content-Type"];
      const resp = yield _rawAdmFetch(path, opts, headers);
      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("application/zip")) {
        return { status: resp.status, ok: resp.ok, blob: yield resp.blob(), headers: resp.headers };
      }
      let data = null;
      try {
        data = yield resp.json();
      } catch (e) {
        data = { ok: false, error: `HTTP ${resp.status}` };
      }
      if (resp.status === 428 && data && data.qrRequired && retryAfterQr) {
        const okQr = yield runWatchCameraQrChallenge(data.qrChallengeId, data.reason || data.error);
        if (okQr) return admFetch(path, opts, false);
        return { status: 428, ok: false, data: { ok: false, error: "\u672A\u5B8C\u6210\u624B\u8868\u6444\u50CF\u5934\u626B\u7801\u590D\u6838\uFF0C\u64CD\u4F5C\u5DF2\u53D6\u6D88" } };
      }
      if (resp.status === 401 && state.sid && !path.includes("/auth/")) {
        clearAdmGetCache();
        clearSession();
        showGate();
        snack(data.error || "\u540E\u53F0\u4F1A\u8BDD\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
      }
      if (resp.status === 403 && data && data.aiGuardianBlocked) {
        const msg = `${data.error || "\u9AD8\u5371\u64CD\u4F5C\u5DF2\u88AB AI \u5B89\u5168\u5B88\u536B\u62E6\u622A"}${data.suggestion ? "\n\u5EFA\u8BAE\uFF1A" + data.suggestion : ""}`;
        if (data.revoked) {
          clearAdmGetCache();
          clearSession();
          showGate();
        }
        snack(msg);
        return { status: 403, ok: false, data };
      }
      if (resp.status === 403 && data && data.banned) {
        clearAdmGetCache();
        clearSession();
        showGate();
        snack(data.error || "\u8D26\u53F7\u5DF2\u88AB\u5B89\u5168\u5F15\u64CE\u5C01\u7981");
      }
      const out = { status: resp.status, ok: resp.ok, data };
      if (cacheKey && resp.ok && data && data.ok) {
        if (_GET_CACHE.size >= 40) {
          const firstKey = _GET_CACHE.keys().next().value;
          if (firstKey) _GET_CACHE.delete(firstKey);
        }
        _GET_CACHE.set(cacheKey, { ts: Date.now(), res: out, refreshing: false });
      }
      return out;
    });
  }
  function clearSession() {
    state.sid = "";
    state.admin = null;
    state.perms = {};
    sessionStorage.removeItem("tovi_admin_sid");
  }
  function showGate() {
    $("admin-login-gate").classList.remove("hidden");
    $("admin-shell").classList.add("hidden");
    $("adm-ai-drawer").classList.add("hidden");
  }
  function showShell() {
    $("admin-login-gate").classList.add("hidden");
    $("admin-shell").classList.remove("hidden");
    const isSuper = state.admin && state.admin.role === "super_admin";
    document.querySelectorAll(".super-only").forEach((el) => el.classList.toggle("hidden", !isSuper));
    const pill = $("adm-role-pill");
    if (pill) {
      pill.textContent = isSuper ? "\u8D85\u7EA7\u7BA1\u7406\u5458 \xB7 Tovi\u5DE5\u4F5C\u5BA4" : `\u5B50\u7BA1\u7406\u5458 \xB7 ${state.admin.displayName}`;
      pill.classList.toggle("sub", !isSuper);
    }
    if ($("adm-top-role-sub")) {
      $("adm-top-role-sub").textContent = `${state.admin.adminId} \xB7 ${state.admin.loginIdMasked}`;
    }
    switchView(state.view || "overview");
  }
  function confirmDanger({ title = "\u9AD8\u5371\u64CD\u4F5C\u4E8C\u6B21\u786E\u8BA4", message = "", needReason = false, reasonLabel = "\u64CD\u4F5C\u7406\u7531\uFF08\u5FC5\u586B\uFF0C\u5C06\u7559\u75D5\u5E76\u901A\u77E5\uFF09", confirmWord = "" }) {
    return new Promise((resolve) => {
      const dlg = $("dlg-confirm");
      dlg.headline = title;
      $("dlg-confirm-body").innerHTML = message;
      const rInp = $("dlg-confirm-reason");
      const wInp = $("dlg-confirm-word");
      rInp.value = "";
      wInp.value = "";
      rInp.label = reasonLabel;
      rInp.classList.toggle("hidden", !needReason);
      wInp.classList.toggle("hidden", !confirmWord);
      if (confirmWord) wInp.label = `\u8BF7\u8F93\u5165 "${confirmWord}" \u4EE5\u786E\u8BA4`;
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        $("dlg-confirm-ok").onclick = null;
        $("dlg-confirm-cancel").onclick = null;
        dlg.removeEventListener("closed", onClosed);
        dlg.open = false;
        resolve(val);
      };
      const onClosed = () => done(null);
      dlg.addEventListener("closed", onClosed, { once: true });
      $("dlg-confirm-cancel").onclick = () => done(null);
      $("dlg-confirm-ok").onclick = () => {
        const reason = (rInp.value || "").trim();
        if (needReason && reason.length < 4) {
          snack("\u8BF7\u586B\u5199\u660E\u786E\u7684\u64CD\u4F5C\u7406\u7531\uFF08\u4E0D\u5C11\u4E8E 4 \u5B57\uFF09");
          return;
        }
        if (confirmWord && (wInp.value || "").trim() !== confirmWord) {
          snack(`\u8BF7\u8F93\u5165\u7CBE\u786E\u786E\u8BA4\u53E3\u4EE4\uFF1A${confirmWord}`);
          return;
        }
        done({ ok: true, reason });
      };
      dlg.open = true;
    });
  }
  function openMuteUserDialog(nickname) {
    return new Promise((resolve) => {
      const dlg = $("dlg-mute-user");
      $("mu-target").innerHTML = `\u76EE\u6807\u7528\u6237\uFF1A<b>${esc(nickname)}</b>`;
      const hInp = $("mu-hours");
      const rInp = $("mu-reason");
      hInp.value = "24";
      rInp.value = "";
      document.querySelectorAll("#mu-presets mdui-chip").forEach((ch) => {
        ch.onclick = () => {
          hInp.value = String(ch.dataset.h || "24");
        };
      });
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        $("mu-ok").onclick = null;
        $("mu-cancel").onclick = null;
        dlg.removeEventListener("closed", onClosed);
        dlg.open = false;
        resolve(val);
      };
      const onClosed = () => done(null);
      dlg.addEventListener("closed", onClosed, { once: true });
      $("mu-cancel").onclick = () => done(null);
      $("mu-ok").onclick = () => {
        const hours = Number(hInp.value);
        const reason = (rInp.value || "").trim();
        if (!Number.isInteger(hours) || hours < 1 || hours > 72) {
          snack("\u7981\u8A00\u65F6\u957F\u9700\u4E3A 1 ~ 72 \u4E4B\u95F4\u7684\u6574\u6570\u5C0F\u65F6");
          return;
        }
        if (reason.length < 3) {
          snack("\u8BF7\u586B\u5199\u7981\u8A00\u7406\u7531\uFF08\u4E0D\u5C11\u4E8E 3 \u5B57\uFF09");
          return;
        }
        done({ hours, reason });
      };
      dlg.open = true;
    });
  }
  function openBanAdminDialog(adminId, displayName) {
    return new Promise((resolve) => {
      const dlg = $("dlg-ban-admin");
      $("ban-adm-target").innerHTML = `\u76EE\u6807\u5B50\u7BA1\u7406\u5458\uFF1A<b>${esc(displayName)}</b> (<code>${esc(adminId)}</code>)<br><span style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u5C01\u7981\u5C06\u7ACB\u5373\u540A\u9500\u8BE5\u5B50\u7BA1\u7406\u5458\u5168\u90E8\u5728\u7EBF\u4F1A\u8BDD\u5E76\u53D1\u9001\u901A\u77E5\uFF0C\u5BF9\u65B9\u53EF\u63D0\u4EA4\u7533\u8BC9\u3002</span>`;
      const modeGrp = $("ban-adm-mode");
      const hrsWrap = $("ban-adm-hours-wrap");
      const hrsInp = $("ban-adm-hours");
      const permWarn = $("ban-adm-perm-warn");
      const permWord = $("ban-adm-perm-word");
      const rsnInp = $("ban-adm-reason");
      modeGrp.value = "custom";
      hrsInp.value = "24";
      rsnInp.value = "";
      permWord.value = "";
      const syncMode = () => {
        const isPerm = modeGrp.value === "permanent";
        hrsWrap.classList.toggle("hidden", isPerm);
        permWarn.classList.toggle("hidden", !isPerm);
        permWord.classList.toggle("hidden", !isPerm);
      };
      syncMode();
      modeGrp.onchange = syncMode;
      document.querySelectorAll("#ban-adm-presets mdui-chip").forEach((ch) => {
        ch.onclick = () => {
          modeGrp.value = "custom";
          syncMode();
          hrsInp.value = String(ch.dataset.h || "24");
        };
      });
      let settledBan = false;
      const cleanup = () => {
        $("ban-adm-ok").onclick = null;
        $("ban-adm-cancel").onclick = null;
        modeGrp.onchange = null;
        dlg.removeEventListener("closed", onClosedBan);
        dlg.open = false;
      };
      const onClosedBan = () => {
        if (settledBan) return;
        settledBan = true;
        cleanup();
        resolve(null);
      };
      dlg.addEventListener("closed", onClosedBan, { once: true });
      $("ban-adm-cancel").onclick = () => {
        if (settledBan) return;
        settledBan = true;
        cleanup();
        resolve(null);
      };
      $("ban-adm-ok").onclick = () => {
        const isPerm = modeGrp.value === "permanent";
        const reason = (rsnInp.value || "").trim();
        let hours = 0;
        if (!isPerm) {
          hours = Number(hrsInp.value);
          if (!Number.isInteger(hours) || hours < 1 || hours > 144) {
            snack("\u81EA\u5B9A\u4E49\u5C01\u7981\u65F6\u957F\u987B\u4E3A 1 ~ 144 \u4E4B\u95F4\u7684\u6574\u6570\u5C0F\u65F6\uFF1B\u8D85\u8FC7 144 \u5C0F\u65F6\u8BF7\u5207\u6362\u81F3\u300C\u6C38\u4E45\u5C01\u7981\u300D");
            return;
          }
        } else if ((permWord.value || "").trim() !== "PERMANENT") {
          snack("\u6C38\u4E45\u5C01\u7981\u8BF7\u8F93\u5165\u7CBE\u786E\u786E\u8BA4\u8BCD\uFF1APERMANENT");
          return;
        }
        if (reason.length < 4) {
          snack("\u8BF7\u586B\u5199\u660E\u786E\u7684\u5C01\u7981\u7406\u7531\uFF08\u4E0D\u5C11\u4E8E 4 \u5B57\uFF09");
          return;
        }
        cleanup();
        resolve({ permanent: isPerm, hours, reason });
      };
      dlg.open = true;
    });
  }
  function showOneTimeCreds(title, html) {
    $("dlg-creds").headline = title;
    $("dlg-creds-body").innerHTML = html;
    $("dlg-creds").open = true;
  }
  function stopQrCamera() {
    if (state.qrRaf) {
      cancelAnimationFrame(state.qrRaf);
      state.qrRaf = 0;
    }
    if (state.qrStream) {
      state.qrStream.getTracks().forEach((t) => t.stop());
      state.qrStream = null;
    }
    const v = $("qr-video");
    if (v) v.srcObject = null;
  }
  function runWatchCameraQrChallenge(qrChallengeId, reason) {
    return new Promise((resolve) => __async(null, null, function* () {
      const dlg = $("dlg-qr-scan");
      $("qr-scan-reason").textContent = reason || "\u8BF7\u626B\u63CF\u672C\u4EBA\u7ED1\u5B9A\u624B\u8868\u4E8C\u7EF4\u7801\u5B8C\u6210\u5B89\u5168\u590D\u6838";
      $("qr-scan-status").textContent = "\u6B63\u5728\u7533\u8BF7\u6444\u50CF\u5934\u6743\u9650...";
      dlg.open = true;
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        stopQrCamera();
        dlg.open = false;
        resolve(ok);
      };
      $("qr-scan-cancel").onclick = () => done(false);
      const gumCompat = (c) => {
        if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") return navigator.mediaDevices.getUserMedia(c);
        const leg = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
        if (typeof leg === "function") return new Promise((res, rej) => leg.call(navigator, c, res, rej));
        return Promise.reject(new Error("当前浏览器不支持摄像头 API，请在 HTTPS 环境下使用带摄像头的设备扫码。"));
      };
      try {
        let stream = null;
        let lastErr = null;
        const tries = [
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
          { video: { facingMode: "environment" }, audio: false },
          { video: true, audio: false }
        ];
        for (let i = 0; i < tries.length; i++) {
          try { stream = yield gumCompat(tries[i]); break; } catch (e) {
            lastErr = e;
            if (e && (e.name === "NotAllowedError" || e.name === "PermissionDeniedError")) throw e;
          }
        }
        if (!stream) throw lastErr || new Error("摄像头启动失败");
        state.qrStream = stream;
        const video = $("qr-video");
        const canvas = $("qr-canvas");
        const ctx2d = canvas.getContext("2d", { willReadFrequently: true });
        video.muted = true;
        video.autoplay = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "true");
        video.setAttribute("webkit-playsinline", "true");
        video.srcObject = stream;
        try { yield video.play(); } catch (_) {}
        $("qr-scan-status").textContent = "\u6444\u50CF\u5934\u5DF2\u5F00\u542F\uFF0C\u8BF7\u5C06\u624B\u8868\u4E8C\u7EF4\u7801\u5BF9\u51C6\u53D6\u666F\u6846...";
        let verifying = false;
        const tick = () => __async(null, null, function* () {
          if (settled) return;
          if (!verifying && video.readyState === video.HAVE_ENOUGH_DATA && window.jsQR) {
            canvas.width = video.videoWidth || 320;
            canvas.height = video.videoHeight || 320;
            ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
            const qr = window.jsQR(imgData.data, canvas.width, canvas.height);
            if (qr && qr.data) {
              verifying = true;
              $("qr-scan-status").textContent = "\u5DF2\u6355\u83B7\u4E8C\u7EF4\u7801\uFF0C\u6B63\u5728\u5411\u670D\u52A1\u7AEF\u52A0\u5BC6\u6838\u9A8C...";
              const r = yield admFetch("/api/admin/v1/qr/verify", {
                method: "POST",
                body: JSON.stringify({
                  qrChallengeId,
                  scannedPayload: qr.data,
                  scanMethod: "camera_qr"
                })
              }, false);
              if (r.data && r.data.ok) {
                snack(r.data.message || "\u624B\u8868\u626B\u7801\u8EAB\u4EFD\u590D\u6838\u901A\u8FC7");
                done(true);
                return;
              }
              $("qr-scan-status").textContent = r.data && r.data.error || "\u4E8C\u7EF4\u7801\u4E0D\u5339\u914D\uFF0C\u8BF7\u91CD\u65B0\u5BF9\u51C6\u672C\u4EBA\u7ED1\u5B9A\u624B\u8868";
              setTimeout(() => {
                verifying = false;
              }, 1400);
            }
          }
          state.qrRaf = requestAnimationFrame(tick);
        });
        state.qrRaf = requestAnimationFrame(tick);
      } catch (e) {
        $("qr-scan-status").textContent = `\u65E0\u6CD5\u5F00\u542F\u6444\u50CF\u5934\uFF1A${e.message || e}`;
      }
    }));
  }
  function switchView(name) {
    if (!name) return;
    if (state.view === name) clearAdmGetCache();
    if ((name === "console" || name === "credits") && (!state.admin || state.admin.role !== "super_admin")) {
      snack("\u4EC5\u8D85\u7EA7\u7BA1\u7406\u5458\u53EF\u8BBF\u95EE\u8BE5\u677F\u5757");
      return;
    }
    state.view = name;
    document.querySelectorAll(".adm-view").forEach((el) => el.classList.toggle("hidden", el.id !== "adm-view-" + name));
    state._syncingNav = true;
    if ($("adm-nav-rail") && $("adm-nav-rail").value !== name) $("adm-nav-rail").value = name;
    if ($("adm-nav-bar") && ["overview", "works", "applications", "security", "settings"].includes(name) && $("adm-nav-bar").value !== name) {
      $("adm-nav-bar").value = name;
    }
    document.querySelectorAll(".adm-mobile-subnav mdui-chip").forEach((ch) => {
      ch.selected = ch.dataset.view === name;
    });
    setTimeout(() => {
      state._syncingNav = false;
    }, 60);
    if (name === "overview") loadOverview();
    else if (name === "works") loadWorks();
    else if (name === "rpk") loadRpkGovernance();
    else if (name === "toviai" && window.ToviAdminAI) window.ToviAdminAI.load();
    else if (name === "qqbot" && window.ToviAdminQQBot) window.ToviAdminQQBot.load();
    else if (name === "applications") loadApplications();
    else if (name === "governance") loadGovernance();
    else if (name === "studio") loadStudio();
    else if (name === "users") loadUsers();
    else if (name === "security") loadSecurity();
    else if (name === "credits") loadCreditsGovernance();
    else if (name === "settings") loadSettings();
  }
  window.ToviAdminBridge = {
    admFetch,
    clearCache: clearAdmGetCache,
    snack,
    esc,
    getAdmin: () => state.admin
  };
  function loadOverview() {
    return __async(this, null, function* () {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p;
      const r = yield admFetch("/api/admin/v1/overview");
      if (!r.data || !r.data.ok) return;
      const st = r.data.stats || {};
      const isSuper = state.admin.role === "super_admin";
      const todoBar = $("ov-todo-bar");
      const todos = [];
      if (st.pendingRpkApps > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="rpk_pending">\u5F85\u5BA1\u65B0 RPK (${st.pendingRpkApps})</mdui-button>`);
      if (st.quarantinedUpdates > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="ai_quar">AI \u9694\u79BB\u5F85\u590D\u6838 (${st.quarantinedUpdates})</mdui-button>`);
      if (st.pendingDevApps > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="dev">\u5F85\u5BA1\u5F00\u53D1\u8005\u8BA4\u8BC1 (${st.pendingDevApps})</mdui-button>`);
      if (isSuper && st.pendingAdminApps > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="adm">\u5F85\u5BA1\u5B50\u7BA1\u7406\u5458 (${st.pendingAdminApps})</mdui-button>`);
      if (isSuper && st.pendingAppeals > 0) todos.push(`<mdui-button variant="tonal" size="small" data-todo="apl">\u5F85\u5BA1\u5C01\u7981\u7533\u8BC9 (${st.pendingAppeals})</mdui-button>`);
      if (todos.length) {
        todoBar.innerHTML = `<b>\u5F85\u529E\u63D0\u9192\uFF1A</b><span>\u5F53\u524D\u6709\u5F85\u5904\u7406\u4E8B\u9879\uFF0C\u70B9\u51FB\u76F4\u8FBE\u5BA1\u6279\uFF1A</span>${todos.join("")}`;
        todoBar.classList.remove("hidden");
        todoBar.querySelectorAll("[data-todo]").forEach((b) => {
          b.onclick = () => {
            const t = b.dataset.todo;
            if (t === "rpk_pending") {
              state.rpkTab = "pending";
              if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "pending";
              switchView("rpk");
            } else if (t === "ai_quar") {
              state.rpkTab = "quarantine";
              if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "quarantine";
              switchView("rpk");
            } else if (t === "dev") {
              state.apKind = "developer_badge";
              state.apStatus = "pending";
              $("ap-kind-tabs").value = "developer_badge";
              switchView("applications");
            } else if (t === "adm") {
              state.apKind = "sub_admin";
              state.apStatus = "pending";
              $("ap-kind-tabs").value = "sub_admin";
              switchView("applications");
            } else if (t === "apl") {
              state.secTab = "appeals";
              $("sec-tabs").value = "appeals";
              switchView("security");
            }
          };
        });
      } else {
        todoBar.classList.add("hidden");
      }
      const cards = [
        { v: (_a = st.publishedRpkApps) != null ? _a : 0, l: "RPK \u5728\u7EBF\u5E94\u7528", sub: `RPK \u603B\u5E93 ${(_c = (_b = st.totalRpkApps) != null ? _b : st.publishedRpkApps) != null ? _c : 0} \u6B3E \xB7 \u4E0B\u67B6 ${(_d = st.takedownRpkApps) != null ? _d : 0} \xB7 \u4E0B\u8F7D ${(_e = st.rpkTotalDownloads) != null ? _e : 0}`, cls: "ok", go: () => {
          state.rpkTab = "live";
          if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "live";
          switchView("rpk");
        } },
        { v: (_f = st.pendingRpkApps) != null ? _f : 0, l: "\u5F85\u5BA1 RPK \u65B0\u5E94\u7528", sub: st.relaxedReviewMode ? "\u5F53\u524D\uFF1AAI\u5FEB\u901F\u5BA1\u6838\u6A21\u5F0F" : "\u5F53\u524D\uFF1A\u5168\u5C40\u4EBA\u5DE5 + AI \u9884\u68C0", cls: (st.pendingRpkApps || 0) > 0 ? "warn" : "ok", go: () => {
          state.rpkTab = "pending";
          if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "pending";
          switchView("rpk");
        } },
        { v: (_g = st.quarantinedUpdates) != null ? _g : 0, l: "RPK / AI \u590D\u5BA1\u9694\u79BB", sub: `AI \u5BA1\u67E5\u8F68\u8FF9\u5171 ${(_h = st.aiTraceCount) != null ? _h : 0} \u6761 \xB7 RPK \u50AC\u66F4 ${(_i = st.rpkTotalUrges) != null ? _i : 0}`, cls: (st.quarantinedUpdates || 0) > 0 ? "danger" : "ok", go: () => {
          state.rpkTab = "quarantine";
          if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "quarantine";
          switchView("rpk");
        } },
        { v: (_j = st.publicWorks) != null ? _j : st.liveWorks, l: "\u516C\u5F00\u4E3B\u9898\u4F5C\u54C1", sub: `\u5927\u5385\u4E3B\u9898 ${(_k = st.publicLobbyNoDiy) != null ? _k : "-"} \xB7 \u516C\u5F00 DIY ${(_l = st.publicDiy) != null ? _l : "-"}`, cls: "ok", go: () => {
          state.wkMode = "live";
          state.wkVis = "public";
          state.wkPage = 1;
          $("wk-vis-tabs").value = "public";
          switchView("works");
        } },
        { v: (_m = st.privateWorks) != null ? _m : 0, l: "\u79C1\u6709\u63A8\u9001\u4E3B\u9898", sub: `\u4E3B\u9898\u6258\u7BA1\u603B\u8BA1 ${st.liveWorks} \xB7 \u4EC5\u672C\u4EBA\u624B\u8868\u53EF\u89C1`, cls: "", go: () => {
          state.wkMode = "live";
          state.wkVis = "private";
          state.wkPage = 1;
          $("wk-vis-tabs").value = "private";
          switchView("works");
        } },
        { v: st.quarantinedWorks, l: "\u5DF2\u4E0B\u67B6\u4E3B\u9898\u9694\u79BB", sub: "\u53EF\u67E5\u770B\u4E0B\u67B6\u7406\u7531\u6216\u6062\u590D\u4E0A\u67B6", cls: st.quarantinedWorks > 0 ? "warn" : "", go: () => {
          state.wkMode = "quarantine";
          $("wk-mode-tabs").value = "quarantine";
          switchView("works");
        } },
        { v: (_n = st.totalUsers) != null ? _n : 0, l: "\u6CE8\u518C\u624B\u8868\u7528\u6237", sub: `RPK \u83B7\u8D5E ${(_o = st.rpkTotalLikes) != null ? _o : 0} \xB7 \u8BC4\u8BBA ${(_p = st.rpkTotalComments) != null ? _p : 0}`, cls: "ok", go: () => switchView("users") },
        { v: st.pendingDevApps, l: "\u5F85\u5BA1\u5F00\u53D1\u8005\u8BA4\u8BC1", sub: "\u8D85\u7BA1\u4E0E\u5B50\u7BA1\u5747\u53EF\u5BA1\u6279", cls: st.pendingDevApps > 0 ? "warn" : "ok", go: () => {
          state.apKind = "developer_badge";
          $("ap-kind-tabs").value = "developer_badge";
          switchView("applications");
        } },
        ...isSuper ? [
          { v: st.pendingAdminApps, l: "\u5F85\u5BA1\u5B50\u7BA1\u7406\u5458", sub: "\u4EC5\u8D85\u7EA7\u7BA1\u7406\u5458\u53EF\u5BA1\u6279", cls: st.pendingAdminApps > 0 ? "warn" : "ok", go: () => {
            state.apKind = "sub_admin";
            $("ap-kind-tabs").value = "sub_admin";
            switchView("applications");
          } },
          { v: st.pendingAppeals, l: "\u5F85\u5BA1\u5C01\u7981\u7533\u8BC9", sub: "\u98CE\u63A7\u81EA\u52A8/\u624B\u52A8\u5C01\u7981\u7533\u8BC9", cls: st.pendingAppeals > 0 ? "danger" : "ok", go: () => {
            state.secTab = "appeals";
            $("sec-tabs").value = "appeals";
            switchView("security");
          } },
          { v: `${st.activeAdmins} / \u5C01\u7981 ${st.bannedAdmins}`, l: "\u7BA1\u7406\u5458\u56E2\u961F", sub: `\u5F85\u6FC0\u6D3B ${st.pendingFirstLoginAdmins || 0} \u4EBA`, cls: st.bannedAdmins > 0 ? "warn" : "ok", go: () => {
            state.secTab = "team";
            $("sec-tabs").value = "team";
            switchView("security");
          } }
        ] : [],
        { v: st.auditChainOk ? `\u5B8C\u6574 (${st.auditCount})` : "\u5F02\u5E38!", l: "SHA-256 \u5BA1\u8BA1\u94FE", sub: st.cosHealthy ? "\u591A\u8282\u70B9\u5BB9\u707E\u5B58\u50A8\u6B63\u5E38" : "\u5907\u7528\u5B58\u50A8\u8FD0\u884C\u4E2D", cls: st.auditChainOk ? "ok" : "danger", go: () => {
          state.secTab = "audit";
          $("sec-tabs").value = "audit";
          switchView("security");
        } },
        (() => {
          const ah = st.aiHealth || {};
          const okRate = ah.totalCalls > 0 ? `${Math.round(ah.okCalls / ah.totalCalls * 100)}%` : "\u5F85\u547D";
          const lat = ah.lastLatencyMs ? `${ah.lastLatencyMs}ms` : "-";
          return {
            v: ah.configured ? ah.lastError ? "\u544A\u8B66" : "\u5728\u7EBF" : "\u672A\u914D\u7F6E",
            l: "Tovi AI\u52A9\u624B\u5065\u5EB7",
            sub: `Tovi \u5B89\u5168\u5F15\u64CE \xB7 \u6210\u529F\u7387 ${okRate} \xB7 \u5EF6\u8FDF ${lat}`,
            cls: ah.configured && !ah.lastError ? "ok" : "warn",
            go: () => switchView("settings")
          };
        })()
      ];
      $("ov-kpi-grid").innerHTML = cards.map((c, idx) => `
      <div class="adm-kpi clickable ${c.cls}" data-kpi-idx="${idx}">
        <div class="adm-kpi-val">${esc(c.v)}</div>
        <div class="adm-kpi-lbl">${esc(c.l)}</div>
        <div class="adm-kpi-sub">${esc(c.sub || "")}</div>
      </div>
    `).join("");
      $("ov-kpi-grid").querySelectorAll("[data-kpi-idx]").forEach((el) => {
        const card = cards[Number(el.dataset.kpiIdx)];
        if (card && card.go) el.onclick = card.go;
      });
      const a = state.admin;
      const qrMin = Math.ceil((state.session.qrGraceRemainingSec || 0) / 60);
      $("ov-session-card").innerHTML = `
      <div class="adm-kv-row"><span>\u5F53\u524D\u8EAB\u4EFD</span><b>${esc(a.roleLabel)} (${esc(a.displayName)})</b></div>
      <div class="adm-kv-row"><span>\u72EC\u7ACB\u540E\u53F0\u90AE\u7BB1</span><b>${a.adminEmailVerified ? esc(a.adminEmailMasked) : "\u672A\u7ED1\u5B9A\uFF08\u5F3A\u70C8\u5EFA\u8BAE\u7ED1\u5B9A\uFF09"}</b></div>
      <div class="adm-kv-row"><span>\u72EC\u7ACB\u540E\u53F0 2FA</span><b>${a.adminTotpEnabled ? "\u5DF2\u5F00\u542F (ToviAdmin)" : "\u672A\u5F00\u542F\uFF08\u5F3A\u70C8\u5EFA\u8BAE\u5F00\u542F\uFF09"}</b></div>
      <div class="adm-kv-row"><span>\u7ED1\u5B9A\u624B\u8868\uFF08\u4EC5\u81EA\u5DF1\u53EF\u89C1\uFF09</span><b>${a.boundWatchCode ? esc(a.boundWatchCode) : "\u672A\u7ED1\u5B9A"}</b></div>
      <div class="adm-kv-row"><span>\u624B\u8868\u626B\u7801\u514D\u590D\u6838</span><b>${qrMin > 0 ? `\u6709\u6548\uFF08\u5269\u4F59\u7EA6 ${qrMin} \u5206\u949F\uFF09` : "\u6309\u9700\u89E6\u53D1\uFF08\u9632\u6253\u6270\uFF09"}</b></div>
      <div class="adm-kv-row"><span>\u5F53\u524D\u98CE\u9669\u5206</span><b>${a.riskScore || 0} \u5206</b></div>
    `;
      const logs = r.data.recentAudit || [];
      $("ov-recent-audit").innerHTML = logs.length ? logs.map((e) => `
      <div class="adm-row-card" style="padding:11px 14px;">
        <div class="adm-row-main">
          <div class="adm-row-title">
            <span class="adm-pill ${e.severity === "danger" ? "danger" : e.severity === "warn" ? "warn" : ""}">${esc(fmtAuditAction(e.action))}</span>
            <span>${esc(e.summary)}</span>
          </div>
          <div class="adm-row-meta">#${e.seq} \xB7 ${esc(e.adminName)} (${e.role === "super_admin" ? "\u8D85\u7BA1" : e.role === "sub_admin" ? "\u5B50\u7BA1" : e.role}) \xB7 ${esc(e.tsText)} \xB7 IP ${esc(e.ip || "-")}</div>
        </div>
      </div>
    `).join("") : `<div class="adm-hint-line">\u6682\u65E0\u5BA1\u8BA1\u8BB0\u5F55</div>`;
      loadRelayHealthPanel(isSuper);
    });
  }
  function loadRelayHealthPanel(isSuper) {
    return __async(this, null, function* () {
      const box = $("ov-relay-status");
      if (!box) return;
      const r = yield admFetch("/api/admin/v1/relay/status", { noCache: true });
      if (!r.data || !r.data.ok || !r.data.relay) {
        box.innerHTML = `<div class="adm-hint-line">\u6682\u65E0\u76D1\u63A7\u6570\u636E</div>`;
        return;
      }
      const rl = r.data.relay;
      const modeLabel = { auto: "\u81EA\u52A8\u667A\u80FD\u76D1\u63A7", force_sh_relay: "\u5F3A\u5236\u4E0A\u6D77\u4E2D\u7EE7", force_hk_direct: "\u4EC5\u9999\u6E2F\u76F4\u8FDE" }[rl.mode] || rl.mode;
      const effLabel = rl.effectiveRoute === "sh_relay" ? "\u4E2D\u56FD\u4E0A\u6D77 BGP \u4E13\u7EBF\u4E2D\u7EE7\uFF08\u52A0\u901F\u4E2D\uFF09" : "\u9999\u6E2F\u65D7\u8230\u4E3B\u670D\u76F4\u8FDE";
      const healthBadge = !rl.monitorOnline ? `<span class="adm-pill warn">\u63A2\u9488\u79BB\u7EBF (${rl.ageSec >= 0 ? rl.ageSec + "s \u524D" : "\u672A\u4E0A\u62A5"})</span>` : rl.degraded ? `<span class="adm-pill danger">\u9999\u6E2F\u4E3B\u94FE\u6CE2\u52A8 \xB7 \u5DF2\u81EA\u52A8\u4FDD\u62A4</span>` : `<span class="adm-pill" style="background:rgba(16,185,129,.14);color:#047857;">\u63A2\u9488\u5728\u7EBF \xB7 \u5168\u94FE\u8DEF\u5065\u5EB7</span>`;
      box.innerHTML = `
      <div class="adm-kv-row"><span>\u76D1\u63A7\u63A2\u9488\u72B6\u6001</span><b>${healthBadge}</b></div>
      <div class="adm-kv-row"><span>\u5F53\u524D\u8C03\u5EA6\u7B56\u7565 / \u751F\u6548\u94FE\u8DEF</span><b>${esc(modeLabel)} \u2192 ${esc(effLabel)}</b></div>
      <div class="adm-kv-row"><span>\u5B9E\u65F6\u5EF6\u8FDF\u5BF9\u6BD4</span><b>\u9999\u6E2F\u76F4\u8FDE ${Math.round(rl.hkAvgMs || 0)}ms\uFF08\u4E22\u5305 ${rl.hkLossPct || 0}%\uFF09 \xB7 \u4E0A\u6D77\u4E2D\u7EE7 ${Math.round(rl.shAvgMs || 0)}ms \xB7 COS ${Math.round(rl.cosAvgMs || 0)}ms</b></div>
      <div class="adm-kv-row"><span>\u6700\u8FD1\u4E00\u6B21\u81EA\u52A8\u5224\u5B9A</span><b>${esc(rl.reason || "normal")}\uFF08${rl.ageSec >= 0 ? rl.ageSec + " \u79D2\u524D" : "\u7B49\u5F85\u9996\u6B21\u4E0A\u62A5"}\uFF09</b></div>
    `;
      const actWrap = $("ov-relay-actions");
      if (actWrap && isSuper) {
        actWrap.classList.remove("hidden");
        actWrap.querySelectorAll("[data-relay-mode]").forEach((btn) => {
          btn.variant = btn.dataset.relayMode === rl.mode ? "filled" : "outlined";
          btn.onclick = () => __async(null, null, function* () {
            const targetMode = btn.dataset.relayMode;
            const res = yield admFetch("/api/admin/v1/relay/mode", {
              method: "POST",
              body: JSON.stringify({ mode: targetMode })
            });
            if (res.data && res.data.ok) {
              snack("\u5168\u7AD9\u8C03\u5EA6\u6A21\u5F0F\u5DF2\u5207\u6362\u4E3A\uFF1A" + ({ auto: "\u81EA\u52A8\u76D1\u63A7", force_sh_relay: "\u5F3A\u5236\u4E0A\u6D77\u4E2D\u7EE7", force_hk_direct: "\u4EC5\u9999\u6E2F\u76F4\u8FDE" }[targetMode] || targetMode));
              loadRelayHealthPanel(true);
            } else {
              snack(res.data && res.data.error || "\u5207\u6362\u5931\u8D25");
            }
          });
        });
      }
    });
  }
  function workThumb(it) {
    if (!it) return "/assets/logo_128.png";
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    if (isRpk) return it.iconUrl || it.previewUrl || "/assets/logo_128.png";
    return it.previewUrl || it.iconUrl || "/assets/logo_128.png";
  }
  function syncWorksFilterVisibility() {
    if ($("wk-mode-tabs") && $("wk-mode-tabs").value !== state.wkMode) {
      $("wk-mode-tabs").value = state.wkMode;
    }
    const isLive = state.wkMode === "live";
    const isCmt = state.wkMode === "comments";
    if ($("wk-cat-chips")) $("wk-cat-chips").classList.toggle("hidden", !isLive);
    if ($("wk-sub-filters")) $("wk-sub-filters").classList.toggle("hidden", !isLive);
    if ($("wk-cmt-filters")) $("wk-cmt-filters").classList.toggle("hidden", !isCmt);
  }
  function loadWorks() {
    return __async(this, null, function* () {
      var _a, _b, _c;
      syncWorksFilterVisibility();
      const q = ($("wk-search-input").value || "").trim();
      const box = $("wk-list");
      box.innerHTML = `<div class="adm-hint-line">\u52A0\u8F7D\u4E2D...</div>`;
      const isSuper = state.admin.role === "super_admin";
      if (state.wkMode === "comments") {
        const cStore = state.cmtStore || "all";
        const r2 = yield admFetch(`/api/admin/v1/comments?store=${encodeURIComponent(cStore)}&q=${encodeURIComponent(q)}&onlyReplies=${state.cmtOnlyReplies ? "1" : "0"}&page=${state.wkPage}&pageSize=25`);
        const arr2 = r2.data && r2.data.comments || [];
        state.wkTotalPages = r2.data && r2.data.totalPages || 1;
        state.wkPage = r2.data && r2.data.page || 1;
        const pager2 = $("wk-pager");
        if (pager2) {
          pager2.classList.toggle("hidden", !(r2.data && r2.data.total > 25));
          if ($("wk-page-info")) $("wk-page-info").textContent = `\u7B2C ${state.wkPage} / ${state.wkTotalPages} \u9875\uFF08\u5171 ${r2.data && r2.data.total || arr2.length} \u6761\u8BC4\u8BBA\uFF09`;
          if ($("wk-prev-btn")) $("wk-prev-btn").disabled = state.wkPage <= 1;
          if ($("wk-next-btn")) $("wk-next-btn").disabled = state.wkPage >= state.wkTotalPages;
        }
        if ($("wk-cmt-summary")) {
          $("wk-cmt-summary").textContent = `\u5F53\u524D\u5171 ${r2.data && r2.data.total || arr2.length} \u6761\uFF08\u5176\u4E2D\u4E8C\u7EA7\u56DE\u590D ${r2.data && r2.data.replyTotal || 0} \u6761\uFF09`;
        }
        box.innerHTML = arr2.length ? arr2.map((c) => {
          const replyPill = c.isReply ? `<span class="adm-pill warn">\u56DE\u590D @${esc(c.replyToAuthor || "\u539F\u8BC4\u8BBA")}</span>` : `<span class="adm-pill">\u4E3B\u8BC4\u8BBA</span>`;
          const replyQuote = c.isReply ? `<div class="adm-cmt-reply-quote">\u21B3 \u56DE\u590D <b>@${esc(c.replyToAuthor || "\u539F\u8BC4\u8BBA")}</b>${c.replyToSnippet ? `\uFF1A\u300C${esc(c.replyToSnippet)}${c.replyToSnippet.length >= 60 ? "\u2026" : ""}\u300D` : "\uFF08\u539F\u8BC4\u8BBA\u5DF2\u5220\u6216\u4E0D\u53EF\u89C1\uFF09"}</div>` : "";
          return `
        <div class="adm-row-card" style="align-items:flex-start;">
          <img class="adm-user-av cmt-open-user" style="width:40px;height:40px;" data-ref="${esc(c.authorToken || "OFFICIAL")}" src="${esc(c.avatarUrl || `/api/v1/avatar/${c.authorToken || "OFFICIAL"}.png`)}" alt="" />
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-clickable cmt-open-user" data-ref="${esc(c.authorToken || "OFFICIAL")}">${esc(c.author || "\u8868\u53CB")}</span>
              ${renderBadgeSvg(c.authorBadge)}
              ${c.isWorkAuthor ? `<span class="adm-pill ok">\u4F5C\u54C1\u4F5C\u8005</span>` : ""}
              ${replyPill}
              <span class="adm-cmt-work-pill cmt-open-work" data-iid="${esc(c.itemId)}" title="\u70B9\u51FB\u67E5\u770B\u4F5C\u54C1\u8BE6\u60C5">
                <img src="${esc(c.itemPreviewUrl || "/assets/logo_128.png")}" alt="" />
                <span>${esc(c.itemName)}</span>
              </span>
            </div>
            ${replyQuote}
            <div class="adm-cmt-body">${esc(c.text)}</div>
            <div class="adm-row-meta">\u53D1\u5E03\u4E8E ${esc(c.createdAtText || "\u672A\u77E5\u65F6\u95F4")} \xB7 \u8BC4\u8BBAID <span class="adm-copy-chip" data-copy="${esc(c.id)}" data-copy-lbl="\u8BC4\u8BBAID">${esc(c.id)}</span></div>
          </div>
          <div class="adm-row-ops">
            <mdui-button variant="tonal" size="small" class="cmt-open-work" data-iid="${esc(c.itemId)}">\u76F4\u8FBE\u4F5C\u54C1</mdui-button>
            ${c.authorToken && c.authorToken !== "OFFICIAL" && c.authorToken !== "SAFETY_BOT" ? `<mdui-button variant="outlined" size="small" class="cmt-mute-user" data-ref="${esc(c.authorToken)}" data-name="${esc(c.author || "\u8868\u53CB")}">\u7981\u8A00</mdui-button>` : ""}
            <mdui-button variant="text" size="small" class="wk-del-cmt" data-iid="${esc(c.itemId)}" data-cid="${esc(c.id)}">\u5220\u9664</mdui-button>
          </div>
        </div>
      `;
        }).join("") : `<div class="adm-hint-line">\u6682\u65E0\u5339\u914D\u8BC4\u8BBA</div>`;
        box.querySelectorAll(".cmt-open-work").forEach((el) => {
          el.onclick = () => openAdminWorkDetail(el.dataset.iid);
        });
        box.querySelectorAll(".cmt-open-user").forEach((el) => {
          el.onclick = () => openAdminUserDetail(el.dataset.ref);
        });
        box.querySelectorAll(".adm-copy-chip").forEach((el) => {
          el.onclick = () => copyText(el.dataset.copy, el.dataset.copyLbl);
        });
        box.querySelectorAll(".cmt-mute-user").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cfg = yield openMuteUserDialog(b.dataset.name);
            if (!cfg) return;
            const mr = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/mute`, {
              method: "POST",
              body: JSON.stringify({ hours: cfg.hours, reason: cfg.reason })
            });
            snack(mr.data && (mr.data.message || mr.data.error) || "\u5B8C\u6210");
          });
        });
        box.querySelectorAll(".wk-del-cmt").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u5220\u9664\u793E\u533A\u8BC4\u8BBA", message: "\u786E\u8BA4\u5220\u9664\u8BE5\u6761\u8BC4\u8BBA\uFF1F\u64CD\u4F5C\u5C06\u5199\u5165\u4E0D\u53EF\u7BE1\u6539\u5BA1\u8BA1\u65E5\u5FD7\u5E76\u652F\u6301\u8D85\u7BA1\u64A4\u9500\u3002", needReason: true });
            if (!cf) return;
            const dr = yield admFetch(`/api/admin/v1/items/${encodeURIComponent(b.dataset.iid)}/comments/${encodeURIComponent(b.dataset.cid)}`, {
              method: "DELETE",
              body: JSON.stringify({ reason: cf.reason })
            });
            snack(dr.data && (dr.data.message || dr.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
            if (dr.data && dr.data.ok) loadWorks();
          });
        });
        return;
      }
      const catParam = state.wkMode === "live" && state.wkCat && state.wkCat !== "all" ? `&category=${encodeURIComponent(state.wkCat)}` : "";
      const visParam = state.wkMode === "live" ? `&visibility=${encodeURIComponent(state.wkVis || "all")}&sort=${encodeURIComponent(state.wkSort || "latest")}` : "";
      const r = yield admFetch(`/api/admin/v1/works?store=theme&mode=${encodeURIComponent(state.wkMode)}${catParam}${visParam}&q=${encodeURIComponent(q)}&page=${state.wkPage}&pageSize=20`);
      const arr = r.data && r.data.items || [];
      state.wkTotalPages = r.data && r.data.totalPages || 1;
      state.wkPage = r.data && r.data.page || 1;
      const pager = $("wk-pager");
      if (pager) {
        const showPager = state.wkMode !== "comments" && (r.data && r.data.total > 20);
        pager.classList.toggle("hidden", !showPager);
        if ($("wk-page-info")) $("wk-page-info").textContent = `\u7B2C ${state.wkPage} / ${state.wkTotalPages} \u9875\uFF08\u5171 ${r.data && r.data.total || arr.length} \u9879\uFF09`;
        if ($("wk-prev-btn")) $("wk-prev-btn").disabled = state.wkPage <= 1;
        if ($("wk-next-btn")) $("wk-next-btn").disabled = state.wkPage >= state.wkTotalPages;
      }
      if (state.wkMode === "live" && r.data && r.data.counts) {
        const vc = r.data.counts.visibility || {};
        const cc = r.data.counts.category || {};
        if ($("wk-vis-all")) $("wk-vis-all").textContent = `\u5168\u90E8 (${(_a = vc.all) != null ? _a : 0})`;
        if ($("wk-vis-pub")) $("wk-vis-pub").textContent = `\u516C\u5F00\u5927\u5385 (${(_b = vc.public) != null ? _b : 0})`;
        if ($("wk-vis-priv")) $("wk-vis-priv").textContent = `\u79C1\u6709\u63A8\u9001 (${(_c = vc.private) != null ? _c : 0})`;
        const catLbls = { all: "\u5168\u90E8", dial: "\u8868\u76D8", icon: "\u56FE\u6807", font: "\u5B57\u4F53", wallpaper: "\u58C1\u7EB8", headframe: "\u5934\u50CF\u6846", personal_bg: "\u4E2A\u4EBA\u4E2D\u5FC3\u80CC\u666F", theme: "\u5957\u88C5", diy: "DIY" };
        document.querySelectorAll("#wk-cat-chips mdui-chip").forEach((ch) => {
          const k = ch.dataset.cat;
          if (k === "all") {
            const sum = Object.values(cc).reduce((a, b) => a + b, 0);
            ch.textContent = `\u5168\u90E8 (${sum})`;
          } else {
            ch.textContent = `${catLbls[k] || k} (${cc[k] || 0})`;
          }
        });
      }
      if (!arr.length) {
        box.innerHTML = `<div class="adm-hint-line">${state.wkMode === "quarantine" ? "\u9694\u79BB\u533A\u4E3A\u7A7A" : "\u672A\u627E\u5230\u5339\u914D\u4F5C\u54C1"}</div>`;
        return;
      }
      if (state.wkMode === "quarantine") {
        box.innerHTML = arr.map((td) => {
          const it = td.item || {};
          return `
          <div class="adm-row-card">
            <img class="adm-row-thumb adm-clickable wk-open-det" data-id="${esc(td.id)}" src="${esc(workThumb(it))}" alt="" />
            <div class="adm-row-main">
              <div class="adm-row-title adm-clickable wk-open-det" data-id="${esc(td.id)}">${esc(it.name || td.id)} <span class="adm-pill danger">\u5DF2\u4E0B\u67B6</span> <span class="adm-pill">${esc(td.sourceKind)}</span></div>
              <div class="adm-row-meta">ID: ${esc(td.id)} \xB7 \u64CD\u4F5C\u5458: ${esc(td.adminName)} \xB7 \u65F6\u95F4: ${esc(td.takenDownAtText)}</div>
              <div class="adm-row-meta" style="color:rgb(var(--mdui-color-error));">\u4E0B\u67B6\u7406\u7531\uFF1A${esc(td.reason)}</div>
            </div>
            <div class="adm-row-ops">
              <mdui-button variant="outlined" size="small" class="wk-open-det" data-id="${esc(td.id)}">\u67E5\u770B\u8BE6\u60C5</mdui-button>
              ${isSuper ? `<mdui-button variant="filled" size="small" class="wk-restore-btn" data-id="${esc(td.id)}">\u6062\u590D\u4E0A\u67B6</mdui-button>` : `<span class="adm-pill">\u4EC5\u8D85\u7BA1\u53EF\u6062\u590D</span>`}
            </div>
          </div>
        `;
        }).join("");
        box.querySelectorAll(".wk-open-det").forEach((b) => {
          b.onclick = () => openAdminWorkDetail(b.dataset.id);
        });
        box.querySelectorAll(".wk-restore-btn").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u6062\u590D\u5DF2\u4E0B\u67B6\u4F5C\u54C1", message: `\u786E\u8BA4\u5C06\u4F5C\u54C1 <b>${esc(b.dataset.id)}</b> \u4ECE\u9694\u79BB\u533A\u6062\u590D\u4E0A\u67B6\u5E76\u901A\u77E5\u4F5C\u8005\uFF1F` });
            if (!cf) return;
            const rr = yield admFetch(`/api/admin/v1/works/${encodeURIComponent(b.dataset.id)}/restore`, { method: "POST" });
            snack(rr.data && (rr.data.message || rr.data.error) || "\u5B8C\u6210");
            if (rr.data && rr.data.ok) loadWorks();
          });
        });
        return;
      }
      state._lastWorksPageIds = arr.map((x) => x.id);
      syncBatchDlBtn();
      box.innerHTML = arr.map((it) => `
      <div class="adm-row-card">
        ${isSuper ? `<mdui-checkbox class="wk-sel-cb" data-id="${esc(it.id)}" ${state.selectedWorkIds.has(it.id) ? "checked" : ""}></mdui-checkbox>` : ""}
        <img class="adm-row-thumb adm-clickable wk-open-det" data-id="${esc(it.id)}" src="${esc(workThumb(it))}" alt="" />
        <div class="adm-row-main">
          <div class="adm-row-title">
            <span class="adm-clickable wk-open-det" data-id="${esc(it.id)}">${esc(it.name)}</span>
            ${renderBadgeSvg(it.authorBadge)}
            ${it.visibility === "private" ? `<span class="adm-pill warn">\u79C1\u6709\u63A8\u9001</span>` : `<span class="adm-pill ok">\u516C\u5F00</span>`}
            <span class="adm-pill">${esc(it.category)}</span>
            <span class="adm-pill">${it.sizeKb || 0} KB</span>
          </div>
          <div class="adm-row-meta">ID: ${esc(it.id)} \xB7 \u53D1\u5E03\u8005: <b class="adm-clickable wk-open-author" data-ref="${esc(it.authorToken || "OFFICIAL")}">${esc(it.publisher || it.author || "Tovi\u5DE5\u4F5C\u5BA4")}</b>${it.workAuthor && it.workAuthor !== (it.publisher || it.author) ? ` \xB7 \u4F5C\u54C1\u4F5C\u8005: ${esc(it.workAuthor)}` : ""} \xB7 \u4E0B\u8F7D ${it.downloads || 0} \xB7 \u8D5E ${it.likes || 0} \xB7 \u8BC4 ${it.commentsCount || 0} \xB7 ${esc(it.createdAtText || "")}</div>
        </div>
        <div class="adm-row-ops">
          <mdui-button variant="outlined" size="small" class="wk-open-det" data-id="${esc(it.id)}">\u67E5\u770B\u8BE6\u60C5</mdui-button>
          <mdui-button variant="tonal" size="small" class="wk-takedown-btn" data-id="${esc(it.id)}" data-name="${esc(it.name)}">\u4E0B\u67B6</mdui-button>
        </div>
      </div>
    `).join("");
      box.querySelectorAll(".wk-open-det").forEach((el) => {
        el.onclick = () => openAdminWorkDetail(el.dataset.id);
      });
      box.querySelectorAll(".wk-open-author").forEach((el) => {
        el.onclick = () => openAdminUserDetail(el.dataset.ref);
      });
      box.querySelectorAll(".wk-sel-cb").forEach((cb) => {
        cb.onchange = () => {
          if (cb.checked) state.selectedWorkIds.add(cb.dataset.id);
          else state.selectedWorkIds.delete(cb.dataset.id);
          syncBatchDlBtn();
        };
      });
      box.querySelectorAll(".wk-takedown-btn").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({
            title: `\u4E0B\u67B6\u4F5C\u54C1\uFF1A${b.dataset.name}`,
            message: `\u4E0B\u67B6\u540E\u8BE5\u4F5C\u54C1\u5C06\u7ACB\u5373\u4ECE\u5927\u5385\u4E0E\u624B\u8868\u7AEF\u9690\u85CF\u5E76\u79FB\u5165\u9694\u79BB\u533A\uFF0C<b>\u7CFB\u7EDF\u4F1A\u81EA\u52A8\u5411\u4F5C\u8005\u6D88\u606F\u4E2D\u5FC3\u53D1\u9001\u60A8\u7684\u4E0B\u67B6\u7406\u7531</b>\u3002`,
            needReason: true,
            reasonLabel: "\u4E0B\u67B6\u7406\u7531\uFF08\u5FC5\u586B\uFF0C\u5C06\u76F4\u63A5\u5C55\u793A\u7ED9\u4F5C\u8005\uFF09"
          });
          if (!cf) return;
          const tr = yield admFetch(`/api/admin/v1/works/${encodeURIComponent(b.dataset.id)}/takedown`, {
            method: "POST",
            body: JSON.stringify({ reason: cf.reason })
          });
          snack(tr.data && (tr.data.message || tr.data.error) || "\u5B8C\u6210");
          if (tr.data && tr.data.ok) loadWorks();
        });
      });
    });
  }
  function openAdminWorkDetail(itemId) {
    return __async(this, null, function* () {
      const dlg = $("dlg-adm-work-detail");
      const body = $("adm-work-det-body");
      body.innerHTML = `<div class="adm-hint-line">\u6B63\u5728\u8BFB\u53D6\u4F5C\u54C1\u8BE6\u60C5\u4E0E\u5B9E\u65F6\u8BC4\u8BBA...</div>`;
      dlg.open = true;
      const r = yield admFetch(`/api/admin/v1/works/${encodeURIComponent(itemId)}`);
      if (!r.data || !r.data.ok) {
        body.innerHTML = `<div class="adm-err-banner">${esc(r.data && r.data.error || "\u8BFB\u53D6\u4F5C\u54C1\u8BE6\u60C5\u5931\u8D25")}</div>`;
        return;
      }
      const it = r.data.item || {};
      const isSuper = state.admin && state.admin.role === "super_admin";
      const cmts = r.data.comments || [];
      const cs = r.data.compatSummary || {};
      const td = r.data.takedownInfo;
      const isRpkWork = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
      const rpkPreviews = Array.isArray(it.previewImages) ? it.previewImages : [];
      body.innerHTML = `
      ${r.data.quarantined && td ? `<div class="adm-err-banner"><b>\u9694\u79BB\u533A\u72B6\u6001\uFF08\u5DF2\u4E0B\u67B6\uFF09</b>\uFF1A\u7531 ${esc(td.adminName)} \u4E8E ${esc(td.takenDownAtText)} \u4E0B\u67B6\uFF0C\u7406\u7531\uFF1A${esc(td.reason)}</div>` : ""}
      <div class="adm-det-work-top">
        <img class="adm-det-work-prev" src="${esc(workThumb(it))}" alt="" />
        <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:19px;font-weight:800;">${esc(it.name || itemId)}</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;" class="adm-clickable" id="wd-open-author">
            <img class="adm-user-av" style="width:28px;height:28px;" src="${esc(it.authorAvatar || `/api/v1/avatar/${it.authorToken || "OFFICIAL"}.png`)}" alt="" />
            <b>${esc(it.author || "Tovi\u5DE5\u4F5C\u5BA4")}</b>
            ${renderBadgeSvg(it.authorBadge)}
            <span class="adm-pill">\u70B9\u51FB\u67E5\u4F5C\u8005\u6863\u6848</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <span class="adm-pill">ID: ${esc(it.id)}</span>
            ${isRpkWork ? `<span class="adm-pill">RPK \u5FEB\u5E94\u7528 \xB7 v${esc(it.versionName || "1.0.0")}</span><span class="adm-pill">${esc(it.packageName || "")}</span>` : `<span class="adm-pill">${esc(it.category)} \xB7 resType ${esc(it.resType)}</span><span class="adm-pill">resKey ${esc(it.resKey)}</span>`}
            <span class="adm-pill">${it.sizeKb || 0} KB</span>
            <span class="adm-pill">\u2193${it.downloads || 0} \xB7 \u2665${it.likes || 0}</span>
          </div>
          <div class="adm-hint-line">${esc(it.desc || "\u6682\u65E0\u7B80\u4ECB")}</div>
          <div class="adm-hint-line">\u5B9E\u673A\u793E\u533A\u53CD\u9988\uFF1A\u53EF\u7528 ${cs.okCount || 0} \xB7 \u5F02\u5E38 ${cs.failCount || 0} ${cs.riskBanner ? `\xB7 <b style="color:rgb(var(--mdui-color-error));">${esc(cs.riskBanner)}</b>` : ""}</div>
        </div>
      </div>

      ${isRpkWork && rpkPreviews.length ? `
        <div style="margin:10px 0;">
          <div class="adm-det-sec-title">\u5E94\u7528\u622A\u56FE (${rpkPreviews.length}/10)</div>
          <div style="display:flex;gap:8px;overflow-x:auto;padding:4px 0;">
            ${rpkPreviews.map((pv) => `<a href="${esc(pv.webUrl)}" target="_blank"><img src="${esc(pv.thumbUrl || pv.webUrl)}" style="width:76px;height:76px;border-radius:10px;object-fit:cover;border:1px solid rgba(0,0,0,.1);" alt="\u5E94\u7528\u622A\u56FE" /></a>`).join("")}
          </div>
        </div>` : ""}

      <div class="adm-det-ops-bar">
        ${r.data.quarantined ? isSuper ? `<mdui-button id="wd-restore-btn" variant="filled" size="small">\u6062\u590D\u4E0A\u67B6</mdui-button>` : `<span class="adm-pill">\u4EC5\u8D85\u7BA1\u53EF\u6062\u590D</span>` : `<mdui-button id="wd-takedown-btn" variant="filled" size="small">\u4E0B\u67B6\u6B64\u4F5C\u54C1</mdui-button>`}
        ${isRpkWork && (it.rpkUrl || it.rpkFallbackUrl) ? `<mdui-button variant="tonal" size="small" href="${esc(it.rpkUrl || it.rpkFallbackUrl)}" target="_blank">\u4E0B\u8F7D .rpk \u5B89\u88C5\u5305</mdui-button>` : ""}
        ${!isRpkWork && it.resUrl ? `<mdui-button variant="tonal" size="small" href="${esc(it.resUrl)}" target="_blank">\u4E0B\u8F7D\u539F ZIP \u5305</mdui-button>` : ""}
        ${r.data.scaled320Url ? `<mdui-button variant="outlined" size="small" href="${esc(r.data.scaled320Url)}" target="_blank">\u4E0B\u8F7D 320\xD7360 \u5927\u5C4F\u5305</mdui-button>` : ""}
        <mdui-button id="wd-ai-assess" variant="outlined" size="small">AI \u98CE\u9669\u6838\u67E5</mdui-button>
      </div>

      <div>
        <div class="adm-det-sec-title">\u8868\u53CB\u8BC4\u8BBA\u7BA1\u7406 (${cmts.length})</div>
        <div class="adm-list-stack">
          ${cmts.length ? cmts.map((c) => `
            <div class="adm-row-card" style="padding:10px 12px;">
              <img class="adm-user-av wd-cmt-user" style="width:34px;height:34px;" data-ref="${esc(c.authorToken || "OFFICIAL")}" src="${esc(c.avatarUrl || `/api/v1/avatar/${c.authorToken || "OFFICIAL"}.png`)}" alt="" />
              <div class="adm-row-main">
                <div class="adm-row-title" style="font-size:13px;">
                  <span class="adm-clickable wd-cmt-user" data-ref="${esc(c.authorToken || "OFFICIAL")}">${esc(c.author || "\u8868\u53CB")}</span>
                  ${renderBadgeSvg(c.authorBadge)}
                  ${c.isWorkAuthor ? `<span class="adm-pill ok">\u4F5C\u8005</span>` : ""}
                  ${c.isReply ? `<span class="adm-pill warn">\u56DE\u590D @${esc(c.replyToAuthor || "\u539F\u8BC4\u8BBA")}</span>` : ""}
                  <span class="adm-row-meta">${esc(c.createdAtText || "")}</span>
                </div>
                ${c.isReply && c.replyToSnippet ? `<div class="adm-cmt-reply-quote">\u21B3 ${esc(c.replyToSnippet)}</div>` : ""}
                <div style="font-size:13px;margin-top:4px;">${esc(c.text || "")}</div>
              </div>
              <mdui-button variant="text" size="small" class="wd-del-cmt" data-cid="${esc(c.id)}">\u5220\u9664</mdui-button>
            </div>
          `).join("") : `<div class="adm-hint-line">\u6682\u65E0\u8BC4\u8BBA</div>`}
        </div>
      </div>
    `;
      const authEl = $("wd-open-author");
      if (authEl) authEl.onclick = () => {
        dlg.open = false;
        openAdminUserDetail(it.authorToken || "OFFICIAL");
      };
      body.querySelectorAll(".wd-cmt-user").forEach((el) => {
        el.onclick = () => {
          dlg.open = false;
          openAdminUserDetail(el.dataset.ref);
        };
      });
      if ($("wd-ai-assess")) {
        $("wd-ai-assess").onclick = () => openAiAssist("assess_work", JSON.stringify({ id: it.id, name: it.name, category: it.category, desc: it.desc, compat: cs, comments: cmts.slice(0, 6).map((x) => x.text) }), `\u8BF7\u5E2E\u6211\u5FEB\u901F\u8BC4\u4F30\u4F5C\u54C1\u300C${it.name}\u300D\u7684\u5408\u89C4\u4E0E\u56FA\u4EF6\u98CE\u9669`);
      }
      if ($("wd-takedown-btn")) {
        $("wd-takedown-btn").onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({ title: `\u4E0B\u67B6\u4F5C\u54C1\uFF1A${it.name}`, message: "\u4E0B\u67B6\u540E\u5C06\u79FB\u5165\u9694\u79BB\u533A\u5E76\u81EA\u52A8\u5411\u4F5C\u8005\u53D1\u9001\u7406\u7531\u901A\u77E5\u3002", needReason: true });
          if (!cf) return;
          const tdUrl = isRpkWork ? `/api/admin/v1/rpk/${encodeURIComponent(it.id)}/takedown` : `/api/admin/v1/works/${encodeURIComponent(it.id)}/takedown`;
          const tr = yield admFetch(tdUrl, { method: "POST", body: JSON.stringify({ reason: cf.reason }) });
          snack(tr.data && (tr.data.message || tr.data.error) || "\u5B8C\u6210");
          if (tr.data && tr.data.ok) {
            dlg.open = false;
            loadWorks();
          }
        });
      }
      if ($("wd-restore-btn")) {
        $("wd-restore-btn").onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({ title: "\u6062\u590D\u5DF2\u4E0B\u67B6\u4F5C\u54C1", message: `\u786E\u8BA4\u6062\u590D <b>${esc(it.name)}</b> \u4E0A\u67B6\uFF1F` });
          if (!cf) return;
          const rsUrl = isRpkWork ? `/api/admin/v1/rpk/${encodeURIComponent(it.id)}/restore` : `/api/admin/v1/works/${encodeURIComponent(it.id)}/restore`;
          const rr = yield admFetch(rsUrl, { method: "POST" });
          snack(rr.data && (rr.data.message || rr.data.error) || "\u5B8C\u6210");
          if (rr.data && rr.data.ok) {
            dlg.open = false;
            loadWorks();
          }
        });
      }
      body.querySelectorAll(".wd-del-cmt").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({ title: "\u5220\u9664\u8BE5\u6761\u8BC4\u8BBA", message: "\u786E\u8BA4\u5220\u9664\u5E76\u7559\u75D5\uFF1F", needReason: true });
          if (!cf) return;
          const dr = yield admFetch(`/api/admin/v1/items/${encodeURIComponent(it.id)}/comments/${encodeURIComponent(b.dataset.cid)}`, { method: "DELETE", body: JSON.stringify({ reason: cf.reason }) });
          snack(dr.data && (dr.data.message || dr.data.error) || "\u5B8C\u6210");
          if (dr.data && dr.data.ok) openAdminWorkDetail(it.id);
        });
      });
    });
  }
  function openAdminUserDetail(ref) {
    return __async(this, null, function* () {
      var _a, _b;
      const dlg = $("dlg-adm-user-detail");
      const body = $("adm-user-det-body");
      body.innerHTML = `<div class="adm-hint-line">\u6B63\u5728\u8BFB\u53D6\u7528\u6237\u5B8C\u6574\u6863\u6848\u4E0E\u4F5C\u54C1...</div>`;
      dlg.open = true;
      const r = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(ref)}`);
      if (!r.data || !r.data.ok) {
        body.innerHTML = `<div class="adm-err-banner">${esc(r.data && r.data.error || "\u8BFB\u53D6\u7528\u6237\u8BE6\u60C5\u5931\u8D25")}</div>`;
        return;
      }
      const u = r.data.user || {};
      const works = r.data.works || [];
      const cmts = r.data.comments || [];
      const ms = u.muteStatus || {};
      const isSuper = state.admin && state.admin.role === "super_admin";
      const sp = u.superPrivate;
      body.innerHTML = `
      <div class="adm-det-user-banner">
        <div class="adm-det-user-cover" style="${u.coverUrl ? `background-image:url('${esc(u.coverUrl)}')` : ""}"></div>
        <div class="adm-det-user-head">
          <img class="adm-det-user-av" src="${esc(u.avatarUrl || `/api/v1/avatar/${u.publicId}.png`)}" alt="" />
          <div style="flex:1;min-width:180px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:18px;font-weight:800;">
              <span>${esc(u.nickname)}</span>
              ${renderBadgeSvg(u.badge)}
              ${u.level ? `<span class="adm-pill" style="background:${esc(u.level.bg || "#eee")};color:${esc(u.level.color || "#333")};font-weight:800;">${esc(u.level.label || "Lv1")}</span>` : ""}
              ${ms.muted ? `<span class="adm-pill danger">\u7981\u8A00\u81F3 ${esc(ms.muteUntilText || "")}</span>` : ""}
            </div>
            <div class="adm-row-meta">${esc(u.publicId)} \xB7 \u673A\u578B ${esc(u.model || "-")} ${esc(u.firmware || "")} \xB7 \u966A\u4F34 ${u.joinedDays || 1} \u5929 \xB7 \u6D3B\u8DC3 ${esc(u.lastSeenText || "-")}</div>
            ${u.bio ? `<div style="font-size:13px;margin-top:4px;">${esc(u.bio)}</div>` : ""}
          </div>
        </div>
      </div>

      <div class="adm-det-stats">
        <div class="adm-det-stat"><b>${u.worksCount || 0}</b><span>\u603B\u4F5C\u54C1</span></div>
        <div class="adm-det-stat"><b>${u.rpkCount || 0}</b><span>RPK\u5E94\u7528</span></div>
        <div class="adm-det-stat"><b>${u.followersCount || 0}</b><span>\u7C89\u4E1D</span></div>
        <div class="adm-det-stat"><b>${u.followingCount || 0}</b><span>\u5173\u6CE8</span></div>
        <div class="adm-det-stat"><b>${u.totalLikes || 0}</b><span>\u83B7\u8D5E</span></div>
        <div class="adm-det-stat"><b>${u.totalDownloads || 0}</b><span>\u4E0B\u8F7D</span></div>
        <div class="adm-det-stat"><b style="color:${u.violationTotal || (u.violations || []).length ? "rgb(var(--mdui-color-error))" : "inherit"}">${(_a = u.violationTotal) != null ? _a : (u.violations || []).length}</b><span>\u7D2F\u8BA1\u8FDD\u89C4</span></div>
      </div>

      ${u.rpkApps && u.rpkApps.length ? `<div style="margin:10px 0;"><div style="font-size:13px;font-weight:700;margin-bottom:6px;">\u53D1\u5E03\u7684 RPK \u5FEB\u5E94\u7528 (${u.rpkApps.length})</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${u.rpkApps.map((a) => `<span class="adm-pill">${esc(a.name)} \xB7 ${esc(a.packageName)} v${esc(a.versionName || "1.0.0")}</span>`).join("")}</div></div>` : ""}

      ${u.suspension ? `<div class="adm-danger-box"><b>\u26D4 \u8D26\u53F7\u5F53\u524D\u5904\u4E8E\u6682\u505C\u72B6\u6001\uFF08${esc(u.suspension.expiresAtText)}\uFF09\uFF1A</b>${esc(u.suspension.reason)}\uFF08\u5355\u53F7 ${esc(u.suspension.sanctionId)}\uFF09</div>` : ""}
      ${u.uploadBan ? `<div class="adm-danger-box"><b>\u{1F6AB} \u4E0A\u4F20\u63A5\u53E3\u5F53\u524D\u5904\u4E8E\u5C01\u7981\u72B6\u6001\uFF08${esc(u.uploadBan.expiresAtText)}\uFF09\uFF1A</b>${esc(u.uploadBan.reason)}</div>` : ""}
      ${sp ? `<div class="adm-secret-box"><b>\u8D85\u7BA1\u4E13\u5C5E\u9690\u79C1\u5BA1\u8BA1\u89C6\u56FE\uFF1A</b>\u7ED1\u5B9A\u7801 <code>${esc(sp.bindCode)}</code> \xB7 \u8BBE\u5907\u8BC6\u522B\u7801 <code>${esc(u.deviceIdMasked || "-")}</code> \xB7 \u5B98\u7F51\u90AE\u7BB1 ${esc(sp.emailMasked)} \xB7 \u5B98\u7F51 2FA ${sp.totpEnabled ? "\u5DF2\u5F00" : "\u672A\u5F00"}</div>` : ""}

      <div class="adm-det-ops-bar">
        ${ms.muted ? `<mdui-button id="ud-unmute-btn" variant="filled" size="small">\u89E3\u9664\u7981\u8A00</mdui-button>` : `<mdui-button id="ud-mute-btn" variant="outlined" size="small">\u81EA\u5B9A\u4E49\u7981\u8A00(1~72h)</mdui-button>`}
        ${u.suspension ? `<mdui-button id="ud-lift-sus-btn" variant="filled" size="small">\u89E3\u9664\u8D26\u53F7\u6682\u505C</mdui-button>` : `<mdui-button id="ud-sus-btn" variant="outlined" size="small" style="color:#DC2626;">\u6682\u505C\u8D26\u53F7(\u53CC\u9501)</mdui-button>`}
        ${u.uploadBan ? `<mdui-button id="ud-lift-ub-btn" variant="tonal" size="small">\u89E3\u9664\u4E0A\u4F20\u5C01\u7981</mdui-button>` : `<mdui-button id="ud-ub-btn" variant="outlined" size="small">\u5C01\u7981\u4E0A\u4F20(1~144h/\u6C38\u4E45)</mdui-button>`}
        <mdui-button id="ud-notify-btn" variant="tonal" size="small">\u53D1\u9001\u6CBB\u7406\u7AD9\u5185\u4FE1</mdui-button>
        <mdui-button class="ud-badge-btn" data-tier="4" variant="outlined" size="small">\u6388\u7D2B\u6807</mdui-button>
        <mdui-button class="ud-badge-btn" data-tier="3" variant="outlined" size="small">\u6388\u7EFF\u6807</mdui-button>
        ${isSuper ? `<mdui-button class="ud-badge-btn" data-tier="2" variant="outlined" size="small">\u6388\u84DD\u6807</mdui-button>` : ""}
        ${isSuper && u.badge ? `<mdui-button class="ud-badge-btn" data-tier="0" variant="text" size="small">\u64A4\u9500\u8BA4\u8BC1</mdui-button>` : ""}
      </div>

      <div>
        <div class="adm-det-sec-title">Ta \u7684\u4F5C\u54C1 (${works.length}\uFF0C\u70B9\u51FB\u67E5\u770B\u8BE6\u60C5\u6216\u4E0B\u67B6)</div>
        ${works.length ? `<div class="adm-det-works-grid">${works.slice(0, 12).map((w) => `
          <div class="adm-det-mini-work ud-open-work" data-id="${esc(w.id)}">
            <img src="${esc(workThumb(w))}" alt="" />
            <div class="mw-info">
              <div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(w.name)}</div>
              <div style="color:rgb(var(--mdui-color-on-surface-variant));">${esc(w.category)} \xB7 \u2193${w.downloads || 0}</div>
            </div>
          </div>
        `).join("")}</div>` : `<div class="adm-hint-line">\u6682\u65E0\u516C\u5F00\u4F5C\u54C1</div>`}
      </div>

      ${(u.violations || []).length || (u.violationTotal || 0) > 0 ? `
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <div class="adm-det-sec-title" style="margin:0;">\u5B89\u5168\u5F15\u64CE\u8FDD\u89C4\u8BC1\u636E\u8BE6\u60C5\uFF08\u5171 ${(_b = u.violationTotal) != null ? _b : u.violations.length} \u6B21 \xB7 \u8FD124h ${u.violationStats && u.violationStats.v24h || 0} \u6B21 \xB7 \u8FD130\u5929 ${u.violationStats && u.violationStats.v30d || 0} \u6B21\uFF09</div>
            <mdui-button id="ud-ai-audit-btn" variant="tonal" size="small">AI \u6DF1\u5EA6\u7814\u5224 / \u590D\u6838\u8BEF\u6740</mdui-button>
          </div>
          ${ms.muteReason ? `<div class="adm-hint-line" style="color:rgb(var(--mdui-color-error));margin-bottom:6px;"><b>\u5F53\u524D\u7981\u8A00\u539F\u56E0\uFF1A</b>${esc(ms.muteReason)}\uFF08\u9884\u8BA1 ${esc(ms.muteUntilText || "-")} \u89E3\u9664\uFF09</div>` : ""}
          <div class="adm-viol-stack">
            ${(u.violations || []).length ? u.violations.map((v) => `
              <div class="adm-viol-item">
                <div class="adm-viol-head">
                  <span class="adm-pill danger">${esc(v.category || "\u5B89\u5168\u62E6\u622A")}</span>
                  <span class="adm-pill warn">${esc(v.scene || "\u793E\u533A\u5185\u5BB9")}</span>
                  ${v.triggeredMute ? `<span class="adm-pill danger">\u89E6\u53D1\u7981\u8A00 ${v.muteHours || ""}h</span>` : ""}
                  <span class="adm-pill">${esc(v.sourceLabel || "\u5B89\u5168\u5F15\u64CE")}</span>
                  <span class="adm-row-meta" style="margin-left:auto;">${esc(v.tsText || "-")}</span>
                </div>
                <div class="adm-viol-reason"><b>\u5224\u5B9A\u539F\u56E0\uFF1A</b>${esc(v.reason || "\u672A\u901A\u8FC7\u5185\u5BB9\u5B89\u5168\u5BA1\u67E5")}</div>
                ${v.snippet ? `<div class="adm-viol-quote">\u300C${esc(v.snippet)}\u300D</div>` : `<div class="adm-row-meta">\uFF08\u5386\u53F2\u65E7\u7248\u65E5\u5FD7\u672A\u4FDD\u5B58\u89E6\u53D1\u539F\u6587\uFF09</div>`}
                ${v.itemId || v.itemName ? `<div class="adm-row-meta" style="margin-top:4px;">\u5173\u8054\u4F5C\u54C1\uFF1A<a href="javascript:void(0)" class="ud-open-work" data-id="${esc(v.itemId)}" style="color:rgb(var(--mdui-color-primary));font-weight:700;">${esc(v.itemName || v.itemId)} (${esc(v.itemId)})</a></div>` : ""}
              </div>
            `).join("") : `<div class="adm-hint-line">\u8BE5\u7528\u6237\u6709 ${u.violationTotal} \u6B21\u65E9\u671F\u8FDD\u89C4\u8BA1\u6570\uFF0C\u5386\u53F2\u660E\u7EC6\u5DF2\u88AB\u8F6E\u8F6C\u5F52\u6863\u3002</div>`}
          </div>
        </div>
      ` : ""}

      <div>
        <div class="adm-det-sec-title">\u8FD1\u671F\u53D1\u8868\u7684\u8BC4\u8BBA (${cmts.length})</div>
        <div class="adm-list-stack">
          ${cmts.length ? cmts.slice(0, 10).map((c) => `
            <div class="adm-row-card" style="padding:8px 12px;">
              <div class="adm-row-main">
                <div class="adm-row-title" style="font-size:12.5px;">
                  <span class="adm-cmt-work-pill ud-open-work" data-id="${esc(c.itemId)}">
                    <img src="${esc(c.itemPreviewUrl || "/assets/logo_128.png")}" alt="" />
                    <span>${esc(c.itemName)}</span>
                  </span>
                  ${c.isReply ? `<span class="adm-pill warn">\u56DE\u590D @${esc(c.replyToAuthor || "\u539F\u8BC4\u8BBA")}</span>` : ""}
                  <span class="adm-row-meta">${esc(c.createdAtText || "")}</span>
                </div>
                ${c.isReply && c.replyToSnippet ? `<div class="adm-cmt-reply-quote">\u21B3 ${esc(c.replyToSnippet)}</div>` : ""}
                <div style="font-size:13px;margin-top:4px;">${esc(c.text || "")}</div>
              </div>
              <mdui-button variant="text" size="small" class="ud-del-cmt" data-iid="${esc(c.itemId)}" data-cid="${esc(c.id)}">\u5220\u9664</mdui-button>
            </div>
          `).join("") : `<div class="adm-hint-line">\u6682\u65E0\u8BC4\u8BBA\u8BB0\u5F55</div>`}
        </div>
      </div>
    `;
      body.querySelectorAll(".ud-open-work").forEach((el) => {
        el.onclick = () => {
          dlg.open = false;
          openAdminWorkDetail(el.dataset.id);
        };
      });
      if ($("ud-sus-btn")) {
        $("ud-sus-btn").onclick = () => openSuspendAccountModal(u);
      }
      if ($("ud-lift-sus-btn")) {
        $("ud-lift-sus-btn").onclick = () => __async(null, null, function* () {
          const b = $("ud-lift-sus-btn");
          if (b.loading) return;
          b.loading = true;
          try {
            const r2 = yield admFetch("/api/admin/v1/sanctions/lift-suspension", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sanctionId: u.suspension.sanctionId, ref: u.publicId, note: "\u7BA1\u7406\u5458\u624B\u52A8\u89E3\u9664\u8D26\u53F7\u6682\u505C" })
            });
            snack(r2.data && (r2.data.message || r2.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
            if (r2.data && r2.data.ok) openAdminUserDetail(u.publicId);
          } catch (e) {
            snack("\u89E3\u9664\u6682\u505C\u8BF7\u6C42\u5931\u8D25\uFF1A" + (e && e.message ? e.message : "\u7F51\u7EDC\u5F02\u5E38"));
          } finally {
            b.loading = false;
          }
        });
      }
      if ($("ud-ub-btn")) {
        $("ud-ub-btn").onclick = () => openUploadBanModal(u);
      }
      if ($("ud-lift-ub-btn")) {
        $("ud-lift-ub-btn").onclick = () => __async(null, null, function* () {
          const b = $("ud-lift-ub-btn");
          if (b.loading) return;
          b.loading = true;
          try {
            const r2 = yield admFetch("/api/admin/v1/sanctions/lift-upload-ban", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ banId: u.uploadBan.banId, ref: u.publicId })
            });
            snack(r2.data && (r2.data.message || r2.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
            if (r2.data && r2.data.ok) openAdminUserDetail(u.publicId);
          } catch (e) {
            snack("\u89E3\u9664\u4E0A\u4F20\u5C01\u7981\u8BF7\u6C42\u5931\u8D25\uFF1A" + (e && e.message ? e.message : "\u7F51\u7EDC\u5F02\u5E38"));
          } finally {
            b.loading = false;
          }
        });
      }
      if ($("ud-ai-audit-btn")) {
        $("ud-ai-audit-btn").onclick = () => {
          const vSummary = (u.violations || []).slice(0, 8).map((v) => `[${v.tsText}] ${v.category}@${v.scene} | \u539F\u56E0:${v.reason} | \u539F\u6587:${v.snippet}`).join("\n");
          openAiAssist(
            "user_risk_audit",
            `\u7528\u6237:${u.nickname} (${u.publicId}) \u7D2F\u8BA1\u8FDD\u89C4:${u.violationTotal || 0}\u6B21 \u7981\u8A00\u72B6\u6001:${ms.muted ? "\u7981\u8A00\u4E2D\u81F3" + ms.muteUntilText : "\u672A\u7981\u8A00"}
\u8FDD\u89C4\u660E\u7EC6:
${vSummary}`,
            `\u8BF7\u6DF1\u5EA6\u7814\u5224\u7528\u6237\u300C${u.nickname}\u300D(${u.publicId})\u7684\u8FDD\u89C4\u8BB0\u5F55\uFF1A\u9010\u6761\u5206\u6790\u662F\u5426\u771F\u5B9E\u8FDD\u89C4\u6216\u5B58\u5728AI\u8BEF\u6740\uFF0C\u5E76\u7ED9\u51FA\u662F\u5426\u9700\u8981\u7981\u8A00/\u89E3\u7981\u53CA\u7AD9\u5185\u4FE1\u5EFA\u8BAE\u3002`
          );
        };
      }
      if ($("ud-unmute-btn")) {
        $("ud-unmute-btn").onclick = () => __async(null, null, function* () {
          const mr = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/unmute`, { method: "POST" });
          snack(mr.data && (mr.data.message || mr.data.error) || "\u5B8C\u6210");
          if (mr.data && mr.data.ok) {
            openAdminUserDetail(u.publicId);
            loadUsers();
          }
        });
      }
      if ($("ud-mute-btn")) {
        $("ud-mute-btn").onclick = () => __async(null, null, function* () {
          const cfg = yield openMuteUserDialog(u.nickname);
          if (!cfg) return;
          const mr = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/mute`, {
            method: "POST",
            body: JSON.stringify({ hours: cfg.hours, reason: cfg.reason })
          });
          snack(mr.data && (mr.data.message || mr.data.error) || "\u5B8C\u6210");
          if (mr.data && mr.data.ok) {
            openAdminUserDetail(u.publicId);
            loadUsers();
          }
        });
      }
      if ($("ud-notify-btn")) {
        $("ud-notify-btn").onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({
            title: `\u5411 ${u.nickname} \u53D1\u9001\u5B98\u65B9\u6CBB\u7406\u901A\u77E5`,
            message: "\u6D88\u606F\u5C06\u76F4\u63A5\u9001\u8FBE\u5BF9\u65B9\u624B\u8868\u7AEF\u4E0E\u7F51\u9875\u7AEF\u6D88\u606F\u4E2D\u5FC3\u5E76\u5199\u5165\u5BA1\u8BA1\u7559\u75D5\u3002",
            needReason: true,
            reasonLabel: "\u7AD9\u5185\u4FE1\u6B63\u6587\u5185\u5BB9\uFF08\u5FC5\u586B\uFF0C\u4E0D\u5C11\u4E8E 4 \u5B57\uFF09"
          });
          if (!cf) return;
          const nr = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/notify`, {
            method: "POST",
            body: JSON.stringify({ title: "Tovi \u7BA1\u7406\u56E2\u961F\u6CBB\u7406\u901A\u77E5", body: cf.reason })
          });
          snack(nr.data && (nr.data.message || nr.data.error) || "\u5B8C\u6210");
        });
      }
      body.querySelectorAll(".ud-badge-btn").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const tier = Number(b.dataset.tier || 0);
          const cf = yield confirmDanger({ title: tier ? `\u6388\u4E88 L${tier} \u8BA4\u8BC1` : "\u64A4\u9500\u8BA4\u8BC1\u6807\u7B7E", message: `\u786E\u8BA4\u4E3A <b>${esc(u.nickname)}</b> \u66F4\u65B0\u8BA4\u8BC1\u6807\u7B7E\uFF1F` });
          if (!cf) return;
          const br = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/badge`, { method: "POST", body: JSON.stringify({ tier }) });
          snack(br.data && (br.data.message || br.data.error) || "\u5B8C\u6210");
          if (br.data && br.data.ok) {
            openAdminUserDetail(u.publicId);
            loadUsers();
          }
        });
      });
      body.querySelectorAll(".ud-del-cmt").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({ title: "\u5220\u9664\u8BC4\u8BBA", message: "\u786E\u8BA4\u5220\u9664\u8BE5\u6761\u8BC4\u8BBA\uFF1F", needReason: true });
          if (!cf) return;
          const dr = yield admFetch(`/api/admin/v1/items/${encodeURIComponent(b.dataset.iid)}/comments/${encodeURIComponent(b.dataset.cid)}`, { method: "DELETE", body: JSON.stringify({ reason: cf.reason }) });
          snack(dr.data && (dr.data.message || dr.data.error) || "\u5B8C\u6210");
          if (dr.data && dr.data.ok) openAdminUserDetail(u.publicId);
        });
      });
    });
  }
  function loadApplications() {
    return __async(this, null, function* () {
      const box = $("ap-list");
      box.innerHTML = `<div class="adm-hint-line">\u52A0\u8F7D\u7533\u8BF7\u8868\u4E2D...</div>`;
      const r = yield admFetch(`/api/admin/v1/applications?kind=${encodeURIComponent(state.apKind)}&status=${encodeURIComponent(state.apStatus)}`);
      const arr = r.data && r.data.applications || [];
      if (!arr.length) {
        box.innerHTML = `<div class="adm-hint-line">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u7533\u8BF7\u8BB0\u5F55</div>`;
        return;
      }
      const labelMap = {
        workIds: "\u4EE3\u8868\u4F5C\u54C1 ID",
        specialty: "\u521B\u4F5C\u9886\u57DF",
        originalityStatement: "\u539F\u521B\u4E0E\u7248\u6743\u58F0\u660E",
        portfolioHighlight: "\u4EE3\u8868\u4F5C\u4EAE\u70B9\u9610\u8FF0",
        techStack: "\u6280\u672F\u6808",
        repoOrWorkLinks: "\u4ED3\u5E93/\u4EE3\u7801\u5DE5\u574A\u8BC1\u660E",
        technicalContribution: "\u5F00\u53D1\u4E0E\u793E\u533A\u6280\u672F\u8D21\u732E",
        contributionType: "\u6838\u5FC3\u8D21\u732E\u7C7B\u522B",
        evidenceSummary: "\u6838\u5FC3\u8D21\u732E\u8BC1\u636E",
        referenceOrHistory: "\u5B98\u65B9\u5BF9\u63A5/\u5386\u53F2\u8BB0\u5F55",
        detailedStatement: "\u8BE6\u7EC6\u8D21\u732E\u7EFC\u8FF0",
        contactEmail: "\u8054\u7CFB QQ \u90AE\u7BB1",
        orgType: "\u5B98\u65B9\u7533\u8BF7\u4E3B\u4F53\u7C7B\u578B",
        orgName: "\u56E2\u961F/\u5DE5\u4F5C\u5BA4/\u9879\u76EE\u5168\u79F0",
        leaderName: "\u8D1F\u8D23\u4EBA\u79F0\u547C",
        publicProofLinks: "\u516C\u5F00\u5916\u90E8\u80CC\u4E66\u94FE\u63A5",
        representativeWorks: "\u4EE3\u8868\u4F5C\u54C1\u4E0E\u751F\u6001\u6210\u679C",
        ownershipVerification: "\u516C\u5F00\u5E73\u53F0\u5F52\u5C5E\u6838\u9A8C\u65B9\u6848",
        securityResponsePlan: "\u5B89\u5168\u5E94\u6025\u54CD\u5E94\u673A\u5236",
        pledgeOriginal: "\u539F\u521B\u5408\u6CD5\u6388\u6743\u627F\u8BFA",
        pledgeAudit: "\u914D\u5408\u5B89\u5168\u5BA1\u8BA1\u627F\u8BFA",
        pledgeAccountSecurity: "\u8D26\u53F7\u5F3A\u5B89\u5168\u4FDD\u62A4\u627F\u8BFA",
        desiredAdminName: "\u671F\u671B\u7BA1\u7406\u5458\u540D",
        qqEmail: "\u63A5\u6536\u5BC6\u94A5 QQ \u90AE\u7BB1",
        onlineSchedule: "\u6BCF\u65E5\u5728\u7EBF\u65F6\u6BB5",
        experience: "\u793E\u533A\u5BA1\u6838\u4E0E\u7BA1\u7406\u7ECF\u9A8C",
        scenarioAnswer: "\u60C5\u666F\u5E94\u6025\u8003\u6838\u4F5C\u7B54",
        securityPledge: "\u5DF2\u7B7E\u7F72\u5B89\u5168\u4FDD\u5BC6\u627F\u8BFA"
      };
      box.innerHTML = arr.map((a) => {
        const ansHtml = Object.entries(a.answers || {}).map(([k, v]) => `<div><b>${esc(labelMap[k] || k)}\uFF1A</b>${esc(Array.isArray(v) ? v.join(", ") : v === true ? "\u5DF2\u52FE\u9009\u540C\u610F" : v)}</div>`).join("");
        const isPending = a.status === "pending";
        return `
        <div class="adm-row-card">
          <img class="adm-user-av ap-open-user" data-ref="${esc(a.applicantPublicId)}" src="${esc(a.applicantAvatar || `/api/v1/avatar/${a.applicantPublicId}.png`)}" alt="" />
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-clickable ap-open-user" data-ref="${esc(a.applicantPublicId)}">${esc(a.applicantName)}</span>
              <span class="adm-pill warn">${esc(a.badgeName || a.kind)}${a.badgeType === "official_l1" || Number(a.badgeTier) === 1 ? " \xB7 \u4EC5\u8D85\u7BA1\u5BA1\u6279" : ""}</span>
              <span class="adm-pill adm-copy-chip" data-copy="${esc(a.applicantPublicId)}" data-copy-lbl="\u516C\u5F00ID">${esc(a.applicantPublicId)}</span>
            </div>
            <div class="adm-row-meta">\u5355\u53F7 ${esc(a.id)} \xB7 \u63D0\u4EA4\u4E8E ${esc(a.createdAtText)} ${a.reviewedByName ? `\xB7 \u5BA1\u6279\u4EBA ${esc(a.reviewedByName)}` : ""}</div>
            <div class="adm-app-answers">${ansHtml}</div>
            ${a.reviewNote ? `<div class="adm-row-meta" style="margin-top:8px;">\u5BA1\u6279\u5907\u6CE8\uFF1A${esc(a.reviewNote)}</div>` : ""}
          </div>
          <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
            <mdui-button variant="text" size="small" class="ap-open-user" data-ref="${esc(a.applicantPublicId)}">\u67E5\u7533\u8BF7\u4EBA\u4E3B\u9875</mdui-button>
            <mdui-button variant="outlined" size="small" class="ap-ai-btn" data-id="${esc(a.id)}">Tovi AI\u52A9\u624B\u7814\u5224</mdui-button>
            ${isPending && !((a.badgeType === "official_l1" || Number(a.badgeTier) === 1) && state.admin && state.admin.role !== "super_admin") ? `
              <mdui-button variant="filled" size="small" class="ap-approve-btn" data-id="${esc(a.id)}" data-kind="${esc(a.kind)}" data-name="${esc(a.applicantName)}">\u6279\u51C6\u901A\u8FC7</mdui-button>
              <mdui-button variant="tonal" size="small" class="ap-reject-btn" data-id="${esc(a.id)}" data-name="${esc(a.applicantName)}">\u9A73\u56DE\u7533\u8BF7</mdui-button>
            ` : isPending ? `<span class="adm-pill danger">\u4EC5\u8D85\u7BA1\u53EF\u6279\u590D</span>` : ""}
          </div>
        </div>
      `;
      }).join("");
      const byId = {};
      arr.forEach((x) => {
        byId[x.id] = x;
      });
      box.querySelectorAll(".ap-open-user").forEach((el) => {
        el.onclick = () => openAdminUserDetail(el.dataset.ref);
      });
      box.querySelectorAll(".adm-copy-chip").forEach((el) => {
        el.onclick = () => copyText(el.dataset.copy, el.dataset.copyLbl);
      });
      box.querySelectorAll(".ap-ai-btn").forEach((b) => {
        b.onclick = () => {
          const a = byId[b.dataset.id];
          openAiAssist("review_application", JSON.stringify(a, null, 2), `\u8BF7\u5E2E\u6211\u4E25\u8C28\u7814\u5224\u7533\u8BF7\u4EBA\u300C${a.applicantName}\u300D\u7684\u300C${a.badgeName}\u300D\u7533\u8BF7\u8868\uFF0C\u7ED9\u51FA\u6838\u67E5\u8981\u70B9\u4E0E\u901A\u8FC7/\u9A73\u56DE\u5EFA\u8BAE`);
        };
      });
      box.querySelectorAll(".ap-approve-btn").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const isAdm = b.dataset.kind === "sub_admin";
          const cf = yield confirmDanger({
            title: isAdm ? "\u6279\u51C6\u6210\u4E3A\u540E\u53F0\u5B50\u7BA1\u7406\u5458\uFF08\u9AD8\u5371\uFF09" : "\u6279\u51C6\u6388\u4E88\u5F00\u53D1\u8005\u8BA4\u8BC1\u6807\u7B7E",
            message: isAdm ? `\u6279\u51C6\u540E\u7CFB\u7EDF\u5C06\u81EA\u52A8\u4E3A <b>${esc(b.dataset.name)}</b> \u751F\u6210 <b>16\u4F4D\u767B\u5F55ID + 32\u4F4D\u767B\u5F55\u5BC6\u94A5\uFF0824\u5C0F\u65F6\u6709\u6548\uFF09</b> \u5E76\u53D1\u9001\u81F3\u5BF9\u65B9 QQ \u90AE\u7BB1\uFF0C\u540C\u65F6\u521B\u5EFA\u4E13\u5C5E\u5B98\u65B9\u7BA1\u7406\u5458\u8D26\u53F7\u5E76\u7ED1\u5B9A\u5176\u624B\u8868\u3002` : `\u6279\u51C6\u540E\u5C06\u7ACB\u5373\u4E3A <b>${esc(b.dataset.name)}</b> \u6388\u4E88\u5BF9\u5E94\u8BA4\u8BC1\u6807\u7B7E\u5E76\u901A\u77E5\u5176\u6D88\u606F\u4E2D\u5FC3\u3002`,
            needReason: true,
            reasonLabel: "\u5BA1\u6279\u901A\u8FC7\u5907\u6CE8\uFF08\u5C06\u901A\u77E5\u7533\u8BF7\u4EBA\uFF09",
            confirmWord: isAdm ? "APPROVE" : ""
          });
          if (!cf) return;
          const rr = yield admFetch(`/api/admin/v1/applications/${encodeURIComponent(b.dataset.id)}/review`, {
            method: "POST",
            body: JSON.stringify({ decision: "approve", note: cf.reason })
          });
          if (rr.data && rr.data.ok) {
            snack("\u5BA1\u6279\u901A\u8FC7\u5DF2\u5B8C\u6210");
            if (rr.data.oneTimeCredentials) {
              const c = rr.data.oneTimeCredentials;
              showOneTimeCreds("\u5B50\u7BA1\u7406\u5458\u4E13\u5C5E\u5165\u53E3\u4E0E 16+32 \u4E00\u6B21\u6027\u521D\u59CB\u51ED\u636E\uFF0824\u5C0F\u65F6\u5185\u6709\u6548\uFF09", `
              <div>QQ \u90AE\u7BB1\u6295\u9012\u72B6\u6001\uFF1A<b>${rr.data.emailSent ? "\u5DF2\u5C06\u4E13\u5C5E\u540E\u53F0\u5730\u5740\u4E0E\u51ED\u636E\u4E00\u5E76\u53D1\u9001\u81F3\u7533\u8BF7\u4EBA QQ \u90AE\u7BB1" : "\u90AE\u4EF6\u53D1\u9001\u5F02\u5E38\uFF1A" + esc(rr.data.emailError || "")}</b></div>
              ${c.portalUrl ? `<div class="adm-secret-box">\u4E13\u5C5E\u540E\u53F0\u9762\u677F\u5730\u5740\uFF1A<b><code>${esc(c.portalUrl)}</code></b></div>` : ""}
              <div class="adm-secret-box">16\u4F4D\u767B\u5F55 ID\uFF1A<b><code>${esc(c.loginId)}</code></b></div>
              <div class="adm-secret-box">32\u4F4D\u767B\u5F55\u5BC6\u94A5\uFF1A<b><code>${esc(c.loginKey)}</code></b></div>
              <div class="adm-hint-line">\u6CE8\u610F\uFF1A\u8BE5\u51ED\u636E\u660E\u6587\u4EC5\u5C55\u793A\u8FD9\u4E00\u6B21\uFF01\u82E5\u5BF9\u65B9 24 \u5C0F\u65F6\u5185\u672A\u9996\u6B21\u767B\u5F55\uFF0C\u7CFB\u7EDF\u5C06\u81EA\u52A8\u6C38\u4E45\u9500\u6BC1\u3002</div>
            `);
            }
            loadApplications();
          } else {
            snack(rr.data && rr.data.error || "\u5BA1\u6279\u5931\u8D25");
          }
        });
      });
      box.querySelectorAll(".ap-reject-btn").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({
            title: `\u9A73\u56DE\u7533\u8BF7\uFF1A${b.dataset.name}`,
            message: "\u8BF7\u586B\u5199\u6E05\u6670\u7684\u9A73\u56DE\u8BF4\u660E\uFF0C\u4EE5\u4FBF\u7533\u8BF7\u4EBA\u8865\u5145\u6750\u6599\u540E\u91CD\u65B0\u63D0\u4EA4\u3002",
            needReason: true,
            reasonLabel: "\u9A73\u56DE\u539F\u56E0\uFF08\u5FC5\u586B\uFF09"
          });
          if (!cf) return;
          const rr = yield admFetch(`/api/admin/v1/applications/${encodeURIComponent(b.dataset.id)}/review`, {
            method: "POST",
            body: JSON.stringify({ decision: "reject", note: cf.reason })
          });
          snack(rr.data && (rr.data.message || rr.data.error) || "\u5B8C\u6210");
          if (rr.data && rr.data.ok) loadApplications();
        });
      });
    });
  }
  function loadStudio() {
    return __async(this, null, function* () {
      const r = yield admFetch("/api/admin/v1/studio/profile");
      if (!r.data || !r.data.ok) return;
      const prof = r.data.profile || {};
      const isOff = r.data.accountType === "official";
      $("st-nick-display").textContent = prof.nickname || "Tovi\u5DE5\u4F5C\u5BA4";
      if ($("st-svg-badge-lbl")) $("st-svg-badge-lbl").textContent = r.data.badge && r.data.badge.label || (isOff ? "\u5B98\u65B9\u8BA4\u8BC1" : "\u5B98\u65B9\u7BA1\u7406\u5458");
      $("st-avatar-img").src = prof.avatarUrl || "/assets/logo_128.png";
      mountIcons($("adm-view-studio"));
      $("st-name-input").value = prof.nickname || "";
      $("st-name-input").disabled = !r.data.canRename;
      $("st-name-input").helper = isOff ? "Tovi\u5DE5\u4F5C\u5BA4\u5B98\u65B9\u540D\u79F0\u5DF2\u6C38\u4E45\u9501\u5B9A\uFF0C\u4E0D\u53EF\u4FEE\u6539" : "\u5B50\u7BA1\u7406\u5458\u5B9E\u884C\u6709\u9650\u6539\u540D\uFF0814 \u5929\u4E00\u6B21\uFF09\uFF0C\u7981\u6B62\u5192\u5145\u5B98\u65B9\u5DE5\u4F5C\u5BA4";
      $("st-bio-input").value = prof.bio || "";
      $("st-bound-watch-tip").textContent = state.admin.boundWatchCode ? `\u79C1\u5BC6\u7ED1\u5B9A\u624B\u8868\uFF08\u4EC5\u81EA\u5DF1\u53EF\u89C1\uFF09\uFF1A${state.admin.boundWatchCode}` : "\u5F53\u524D\u8D26\u53F7\u672A\u7ED1\u5B9A\u624B\u8868";
    });
  }
  function loadUsers() {
    return __async(this, null, function* () {
      var _a, _b, _c, _d;
      const q = ($("us-search-input").value || "").trim();
      const box = $("us-list");
      box.innerHTML = `<div class="adm-hint-line">\u68C0\u7D22\u7528\u6237\u4E2D...</div>`;
      const r = yield admFetch(`/api/admin/v1/users?q=${encodeURIComponent(q)}&filter=${encodeURIComponent(state.usFilter)}&sort=${encodeURIComponent(state.usSort)}&page=${state.usPage}&pageSize=25`);
      const arr = r.data && r.data.users || [];
      state.usTotalPages = r.data && r.data.totalPages || 1;
      state.usPage = r.data && r.data.page || 1;
      if (r.data && r.data.counts) {
        const c = r.data.counts;
        if ($("us-flt-all")) $("us-flt-all").textContent = `\u5168\u90E8 (${(_a = c.all) != null ? _a : 0})`;
        if ($("us-flt-badged")) $("us-flt-badged").textContent = `\u5DF2\u8BA4\u8BC1 (${(_b = c.badged) != null ? _b : 0})`;
        if ($("us-flt-muted")) $("us-flt-muted").textContent = `\u7981\u8A00\u4E2D (${(_c = c.muted) != null ? _c : 0})`;
        if ($("us-flt-violated")) $("us-flt-violated").textContent = `\u6709\u8FDD\u89C4 (${(_d = c.violated) != null ? _d : 0})`;
      }
      const pager = $("us-pager");
      if (pager) {
        pager.classList.toggle("hidden", !(r.data && r.data.total > 25));
        if ($("us-page-info")) $("us-page-info").textContent = `\u7B2C ${state.usPage} / ${state.usTotalPages} \u9875\uFF08\u5171 ${r.data && r.data.total || arr.length} \u4EBA\uFF09`;
        if ($("us-prev-btn")) $("us-prev-btn").disabled = state.usPage <= 1;
        if ($("us-next-btn")) $("us-next-btn").disabled = state.usPage >= state.usTotalPages;
      }
      const isSuper = state.admin.role === "super_admin";
      box.innerHTML = arr.length ? arr.map((u) => `
      <div class="adm-row-card" style="align-items:center;">
        <img class="adm-user-av us-open-det" data-ref="${esc(u.publicId)}" src="${esc(u.avatarUrl || `/api/v1/avatar/${u.publicId}.png`)}" alt="" />
        <div class="adm-row-main">
          <div class="adm-row-title">
            <span class="adm-clickable us-open-det" data-ref="${esc(u.publicId)}">${esc(u.nickname)}</span>
            ${renderBadgeSvg(u.badge)}
            ${u.level ? `<span class="adm-pill" style="background:${esc(u.level.bg || "#eee")};color:${esc(u.level.color || "#333")};font-weight:800;">${esc(u.level.label || "Lv1")}</span>` : ""}
            <span class="adm-pill adm-copy-chip" data-copy="${esc(u.publicId)}" data-copy-lbl="\u516C\u5F00ID" title="\u70B9\u51FB\u590D\u5236">${esc(u.publicId)}</span>
            ${u.rpkCount ? `<span class="adm-pill">RPK ${u.rpkCount}</span>` : ""}
            ${u.muted ? `<span class="adm-pill danger">\u7981\u8A00\u81F3 ${esc(u.muteUntilText)}</span>` : ""}
          </div>
          <div class="adm-row-meta">\u673A\u578B\uFF1A${esc(u.model || "-")} ${esc(u.firmware || "")} \xB7 \u966A\u4F34 ${u.joinedDays || 1} \u5929 \xB7 \u8FDD\u89C4 ${u.violations || 0} \u6B21 \xB7 \u6700\u8FD1\u6D3B\u8DC3 ${esc(u.lastSeenText || "-")}</div>
        </div>
        <div class="adm-row-ops">
          <mdui-button variant="tonal" size="small" class="us-open-det" data-ref="${esc(u.publicId)}">\u67E5\u770B\u8BE6\u60C5</mdui-button>
          ${u.muted ? `<mdui-button variant="outlined" size="small" class="us-unmute" data-ref="${esc(u.publicId)}">\u89E3\u9664\u7981\u8A00</mdui-button>` : `<mdui-button variant="outlined" size="small" class="us-mute" data-ref="${esc(u.publicId)}" data-name="${esc(u.nickname)}">\u7981\u8A00</mdui-button>`}
          <mdui-button variant="text" size="small" class="us-badge" data-ref="${esc(u.publicId)}" data-tier="4">\u7D2B\u6807</mdui-button>
          <mdui-button variant="text" size="small" class="us-badge" data-ref="${esc(u.publicId)}" data-tier="3">\u7EFF\u6807</mdui-button>
          ${isSuper ? `<mdui-button variant="text" size="small" class="us-badge" data-ref="${esc(u.publicId)}" data-tier="2">\u84DD\u6807</mdui-button>` : ""}
        </div>
      </div>
    `).join("") : `<div class="adm-hint-line">\u672A\u5339\u914D\u5230\u7528\u6237</div>`;
      box.querySelectorAll(".us-open-det").forEach((el) => {
        el.onclick = () => openAdminUserDetail(el.dataset.ref);
      });
      box.querySelectorAll(".adm-copy-chip").forEach((el) => {
        el.onclick = () => copyText(el.dataset.copy, el.dataset.copyLbl);
      });
      box.querySelectorAll(".us-mute").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const cfg = yield openMuteUserDialog(b.dataset.name);
          if (!cfg) return;
          const mr = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/mute`, {
            method: "POST",
            body: JSON.stringify({ hours: cfg.hours, reason: cfg.reason })
          });
          snack(mr.data && (mr.data.message || mr.data.error) || "\u5B8C\u6210");
          if (mr.data && mr.data.ok) loadUsers();
        });
      });
      box.querySelectorAll(".us-unmute").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const mr = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/unmute`, { method: "POST" });
          snack(mr.data && (mr.data.message || mr.data.error) || "\u5B8C\u6210");
          if (mr.data && mr.data.ok) loadUsers();
        });
      });
      box.querySelectorAll(".us-badge").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const tier = Number(b.dataset.tier || 0);
          const cf = yield confirmDanger({ title: tier ? `\u6388\u4E88 L${tier} \u8BA4\u8BC1\u6807\u7B7E` : "\u64A4\u9500\u8BA4\u8BC1\u6807\u7B7E", message: "\u786E\u8BA4\u53D8\u66F4\u8BE5\u7528\u6237\u7684\u5B98\u65B9\u8BA4\u8BC1\u6807\u7B7E\uFF1F\u64CD\u4F5C\u5C06\u88AB\u5BA1\u8BA1\u7559\u75D5\u5E76\u652F\u6301\u8D85\u7BA1\u64A4\u9500\u3002" });
          if (!cf) return;
          const br = yield admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/badge`, {
            method: "POST",
            body: JSON.stringify({ tier })
          });
          snack(br.data && (br.data.message || br.data.error) || "\u5B8C\u6210");
          if (br.data && br.data.ok) loadUsers();
        });
      });
    });
  }
  function loadSecurity() {
    return __async(this, null, function* () {
      ["audit", "violations", "team", "appeals"].forEach((k) => {
        if ($("sec-pane-" + k)) $("sec-pane-" + k).classList.toggle("hidden", k !== state.secTab);
      });
      const isSuper = state.admin.role === "super_admin";
      if ($("sec-audit-bar")) $("sec-audit-bar").classList.toggle("hidden", state.secTab !== "audit");
      if ($("sec-viol-bar")) $("sec-viol-bar").classList.toggle("hidden", state.secTab !== "violations");
      if (state.secTab === "violations") {
        const vq = ($("sec-viol-q") && $("sec-viol-q").value || "").trim();
        const qParam = vq ? `&q=${encodeURIComponent(vq)}` : "";
        const mParam = state.secViolOnlyMuted ? "&onlyMuted=1" : "";
        const r = yield admFetch(`/api/admin/v1/violations?limit=120${qParam}${mParam}`);
        if (!r.data || !r.data.ok) return;
        const sm = r.data.summary || {};
        const evs = r.data.events || [];
        const sumHtml = `<div class="adm-hint-line" style="margin-bottom:6px;">\u5168\u7AD9\u8FDD\u89C4\u4E8B\u4EF6\u5171 <b>${sm.totalEvents || 0}</b> \u6761 \xB7 \u6D89\u53CA <b>${sm.violatedUsers || 0}</b> \u540D\u7528\u6237 \xB7 \u8FD1 24h \u65B0\u589E <b>${sm.events24h || 0}</b> \u6761 \xB7 \u5F53\u524D\u7981\u8A00\u4E2D <b>${sm.mutedNow || 0}</b> \u4EBA</div>`;
        $("sec-pane-violations").innerHTML = sumHtml + (evs.length ? evs.map((ev) => `
        <div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill danger">${esc(ev.category || "\u5B89\u5168\u62E6\u622A")}</span>
              <span class="adm-pill warn">${esc(ev.scene || "\u793E\u533A\u5185\u5BB9")}</span>
              <b class="adm-clickable sec-v-user" data-uid="${esc(ev.userPublicId)}">${esc(ev.userNickname)} (${esc(ev.userPublicId)})</b>
              ${ev.triggeredMute ? `<span class="adm-pill danger">\u89E6\u53D1\u7981\u8A00 ${ev.muteHours || ""}h</span>` : ""}
              ${ev.userMuted ? `<span class="adm-pill warn">\u5F53\u524D\u7981\u8A00\u4E2D</span>` : ""}
              <span class="adm-pill">${esc(ev.sourceLabel || "\u5B89\u5168\u5F15\u64CE")}</span>
            </div>
            <div class="adm-row-meta">${esc(ev.tsText || "-")} \xB7 \u8BE5\u7528\u6237\u7D2F\u8BA1\u8FDD\u89C4 ${ev.userTotalViolations || 0} \u6B21${ev.itemName ? ` \xB7 \u5173\u8054\u4F5C\u54C1\uFF1A${esc(ev.itemName)} (${esc(ev.itemId)})` : ""}</div>
            <div class="adm-viol-reason" style="margin-top:6px;"><b>\u8FDD\u89C4\u539F\u56E0\uFF1A</b>${esc(ev.reason || "\u672A\u901A\u8FC7\u5185\u5BB9\u5B89\u5168\u5BA1\u67E5")}</div>
            ${ev.snippet ? `<div class="adm-viol-quote">\u300C${esc(ev.snippet)}\u300D</div>` : ""}
          </div>
          <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
            <mdui-button variant="tonal" size="small" class="sec-v-user" data-uid="${esc(ev.userPublicId)}">\u7528\u6237\u6863\u6848</mdui-button>
            <mdui-button variant="outlined" size="small" class="sec-v-ai" data-uid="${esc(ev.userPublicId)}" data-unick="${esc(ev.userNickname)}" data-cat="${esc(ev.category)}" data-scene="${esc(ev.scene)}" data-rsn="${esc(ev.reason)}" data-snip="${esc(ev.snippet)}">AI \u590D\u6838</mdui-button>
          </div>
        </div>
      `).join("") : `<div class="adm-hint-line">\u6682\u65E0\u7B26\u5408\u6761\u4EF6\u7684\u8FDD\u89C4\u8BB0\u5F55</div>`);
        $("sec-pane-violations").querySelectorAll(".sec-v-user").forEach((el) => {
          el.onclick = () => openAdminUserDetail(el.dataset.uid);
        });
        $("sec-pane-violations").querySelectorAll(".sec-v-ai").forEach((el) => {
          el.onclick = () => {
            openAiAssist(
              "user_risk_audit",
              `\u7528\u6237:${el.dataset.unick} (${el.dataset.uid})
\u8FDD\u89C4\u5206\u7C7B:${el.dataset.cat}
\u573A\u666F:${el.dataset.scene}
\u5224\u5B9A\u539F\u56E0:${el.dataset.rsn}
\u89E6\u53D1\u539F\u6587:${el.dataset.snip}`,
              `\u8BF7\u590D\u6838\u7528\u6237\u300C${el.dataset.unick}\u300D(${el.dataset.uid})\u8FD9\u6761\u300C${el.dataset.cat}\u300D\u8FDD\u89C4\u8BB0\u5F55\uFF1A\u7ED3\u5408\u5176\u5386\u53F2\u8BB0\u5F55\u5224\u65AD\u662F\u5426\u5C5E\u4E8EAI\u8BEF\u6740\uFF0C\u4EE5\u53CA\u5EFA\u8BAE\u7684\u5904\u7F6E\u65B9\u5F0F\u3002`
            );
          };
        });
        return;
      }
      if (state.secTab === "audit") {
        const aq = ($("sec-audit-q") && $("sec-audit-q").value || "").trim();
        const admParam = isSuper && state.secAdminFilter ? `&adminId=${encodeURIComponent(state.secAdminFilter)}` : "";
        const qParam = aq ? `&q=${encodeURIComponent(aq)}` : "";
        const fChip = $("sec-admin-filter-chip");
        if (fChip) {
          fChip.classList.toggle("hidden", !state.secAdminFilter);
          if (state.secAdminFilter) fChip.textContent = `\u53EA\u770B: ${state.secAdminFilterName || state.secAdminFilter}`;
        }
        const r = yield admFetch(`/api/admin/v1/audit?limit=120${state.secOnlyRev ? "&reversible=1" : ""}${admParam}${qParam}`);
        if (!r.data || !r.data.ok) return;
        const ch = r.data.chain || {};
        const cb = $("sec-chain-badge");
        cb.textContent = ch.ok ? `SHA-256 \u54C8\u5E0C\u94FE\u5B8C\u6574 (${ch.count} \u6761)` : `\u54C8\u5E0C\u94FE\u5F02\u5E38 (#${ch.brokenAt})`;
        cb.className = ch.ok ? "adm-chain-ok" : "adm-chain-bad";
        const logs = r.data.logs || [];
        $("sec-pane-audit").innerHTML = logs.length ? logs.map((e) => `
        <div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill ${e.severity === "danger" ? "danger" : e.severity === "warn" ? "warn" : ""}">${esc(fmtAuditAction(e.action))}</span>
              <span>${esc(e.summaryDisplay || e.summary)}</span>
              ${e.targetUserPublicId ? `<span class="adm-pill adm-clickable sec-aud-user" data-uid="${esc(e.targetUserPublicId)}">\u7528\u6237\uFF1A${esc(e.targetUserNickname || e.targetUserPublicId)}</span>` : ""}
              ${e.rolledBack ? `<span class="adm-pill ok">\u5DF2\u88AB ${esc(e.rolledBackBy)} \u64A4\u9500</span>` : ""}
            </div>
            <div class="adm-row-meta">#${e.seq} \xB7 ${esc(e.adminName)} (${e.role === "super_admin" ? "\u8D85\u7BA1" : e.role === "sub_admin" ? "\u5B50\u7BA1" : e.role}) \xB7 ${esc(e.tsText)} \xB7 IP ${esc(e.ip || "-")} ${e.reason ? `\xB7 \u7406\u7531: ${esc(e.reason)}` : ""}</div>
          </div>
          <div class="adm-row-ops">
            ${isSuper && e.reversible && !e.rolledBack ? `<mdui-button variant="tonal" size="small" class="sec-undo-btn" data-id="${esc(e.id)}">\u4E00\u952E\u64A4\u9500</mdui-button>` : ""}
          </div>
        </div>
      `).join("") : `<div class="adm-hint-line">\u6682\u65E0\u65E5\u5FD7</div>`;
        $("sec-pane-audit").querySelectorAll(".sec-aud-user").forEach((el) => {
          el.onclick = () => openAdminUserDetail(el.dataset.uid);
        });
        $("sec-pane-audit").querySelectorAll(".sec-undo-btn").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u64A4\u9500\u8BE5\u6761\u540E\u53F0\u64CD\u4F5C", message: `\u786E\u8BA4\u56DE\u6EDA\u5BA1\u8BA1\u8BB0\u5F55 <b>${esc(b.dataset.id)}</b>\uFF1F\u7CFB\u7EDF\u5C06\u81EA\u52A8\u8FD8\u539F\u4F5C\u54C1/\u7981\u8A00/\u6807\u7B7E\u72B6\u6001\u5E76\u7559\u75D5\u3002` });
            if (!cf) return;
            const ur = yield admFetch(`/api/admin/v1/audit/${encodeURIComponent(b.dataset.id)}/rollback`, { method: "POST" });
            snack(ur.data && (ur.data.message || ur.data.error) || "\u5B8C\u6210");
            if (ur.data && ur.data.ok) loadSecurity();
          });
        });
      } else if (state.secTab === "team" && isSuper) {
        const r = yield admFetch("/api/admin/v1/admins");
        const arr = r.data && r.data.admins || [];
        $("sec-pane-team").innerHTML = arr.map((a) => {
          const expTxt = a.status === "pending_first_login" ? `\uFF0824h\u6FC0\u6D3B\u5269\u4F59 ${Math.ceil((a.pendingExpireSec || 0) / 3600)}h\uFF09` : "";
          const evs = a.recentRiskEvents || [];
          const riskHtml = evs.length ? `<div class="adm-risk-box"><b>\u8FD1\u671F\u98CE\u63A7\u4FE1\u53F7 (${evs.length})\uFF1A</b>${evs.slice(-4).map((e) => `<div>\u2022 [${esc(e.tsText)}] <b>${esc(e.type)}</b> (+${e.weight}\u5206) ${esc(e.detail)}</div>`).join("")}</div>` : "";
          return `
          <div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span>${esc(a.displayName)}</span>
                <span class="adm-pill ${a.role === "super_admin" ? "warn" : ""}">${esc(a.roleLabel)}</span>
                <span class="adm-pill ${a.status === "active" ? "ok" : a.status === "banned" || a.status === "revoked" ? "danger" : "warn"}">${esc(a.status)}${expTxt}</span>
                <span class="adm-pill ${a.riskScore >= 45 ? "danger" : ""}">\u98CE\u9669\u5206 ${a.riskScore || 0}</span>
              </div>
              <div class="adm-row-meta">ID: ${esc(a.adminId)} \xB7 \u767B\u5F55ID: ${esc(a.loginIdMasked)} \xB7 \u6700\u8FD1\u767B\u5F55: ${esc(a.lastLoginAtText)} \xB7 \u72EC\u7ACB\u90AE\u7BB1:${a.adminEmailVerified ? "\u2713" : "\u2717"} \xB7 \u72EC\u7ACB2FA:${a.adminTotpEnabled ? "\u2713" : "\u2717"}</div>
              ${a.banInfo ? `<div class="adm-row-meta" style="color:rgb(var(--mdui-color-error));">\u5C01\u7981\u8BE6\u60C5\uFF1A${esc(a.banInfo.reason)} (${esc(a.banInfo.untilText || "")})</div>` : ""}
              ${riskHtml}
            </div>
            <div class="adm-row-ops">
              <mdui-button variant="tonal" size="small" class="tm-view-audit" data-id="${esc(a.adminId)}" data-name="${esc(a.displayName)}">\u67E5\u770B\u7559\u75D5</mdui-button>
              ${a.role === "sub_admin" && a.status !== "revoked" ? a.status === "banned" ? `<mdui-button variant="filled" size="small" class="tm-unban" data-id="${esc(a.adminId)}">\u89E3\u5C01\u5E76\u6E05\u96F6\u98CE\u9669</mdui-button>` : `<mdui-button variant="outlined" size="small" class="tm-ban" data-id="${esc(a.adminId)}" data-name="${esc(a.displayName)}">\u5C01\u7981\u8D26\u53F7</mdui-button>
                     <mdui-button variant="text" size="small" class="tm-revoke" data-id="${esc(a.adminId)}" data-name="${esc(a.displayName)}">\u6C38\u4E45\u540A\u9500</mdui-button>` : ""}
            </div>
          </div>
        `;
        }).join("");
        $("sec-pane-team").querySelectorAll(".tm-view-audit").forEach((b) => {
          b.onclick = () => {
            state.secAdminFilter = b.dataset.id;
            state.secAdminFilterName = b.dataset.name;
            state.secTab = "audit";
            $("sec-tabs").value = "audit";
            loadSecurity();
          };
        });
        $("sec-pane-team").querySelectorAll(".tm-ban").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cfg = yield openBanAdminDialog(b.dataset.id, b.dataset.name);
            if (!cfg) return;
            const br = yield admFetch(`/api/admin/v1/admins/${encodeURIComponent(b.dataset.id)}/ban`, {
              method: "POST",
              body: JSON.stringify({ hours: cfg.hours, permanent: cfg.permanent, reason: cfg.reason })
            });
            snack(br.data && (br.data.message || br.data.error) || "\u5B8C\u6210");
            if (br.data && br.data.ok) loadSecurity();
          });
        });
        $("sec-pane-team").querySelectorAll(".tm-unban").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const br = yield admFetch(`/api/admin/v1/admins/${encodeURIComponent(b.dataset.id)}/unban`, { method: "POST" });
            snack(br.data && (br.data.message || br.data.error) || "\u5B8C\u6210");
            if (br.data && br.data.ok) loadSecurity();
          });
        });
        $("sec-pane-team").querySelectorAll(".tm-revoke").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({
              title: `\u6C38\u4E45\u540A\u9500\u5B50\u7BA1\u7406\u5458\uFF1A${b.dataset.name}`,
              message: "\u540A\u9500\u540E\u5C06\u6C38\u4E45\u9500\u6BC1\u5176 16+32 \u767B\u5F55\u51ED\u636E\u4E0E\u7BA1\u7406\u5458\u8BA4\u8BC1\u6807\uFF0C\u4E0D\u53EF\u6062\u590D\uFF01",
              needReason: true,
              confirmWord: "REVOKE"
            });
            if (!cf) return;
            const rr = yield admFetch(`/api/admin/v1/admins/${encodeURIComponent(b.dataset.id)}/revoke`, {
              method: "POST",
              body: JSON.stringify({ reason: cf.reason })
            });
            snack(rr.data && (rr.data.message || rr.data.error) || "\u5B8C\u6210");
            if (rr.data && rr.data.ok) loadSecurity();
          });
        });
      } else if (state.secTab === "appeals" && isSuper) {
        const r = yield admFetch("/api/admin/v1/appeals");
        const arr = r.data && r.data.appeals || [];
        $("sec-pane-appeals").innerHTML = arr.length ? arr.map((ap) => `
        <div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span>${esc(ap.adminName)} (${esc(ap.adminId)})</span>
              <span class="adm-pill ${ap.status === "pending" ? "warn" : ap.status === "approved" ? "ok" : "danger"}">${esc(ap.status)}</span>
              <span class="adm-pill danger">\u89E6\u53D1\u98CE\u63A7\u5206 ${ap.riskScore || 0}</span>
            </div>
            <div class="adm-row-meta">\u539F\u5C01\u7981\u7406\u7531\uFF1A${esc((ap.banInfo || {}).reason || "-")}</div>
            <div class="adm-app-answers"><div><b>\u7533\u8BC9\u9648\u8FF0\uFF1A</b>${esc(ap.appealReason)}</div></div>
          </div>
          <div class="adm-row-ops">
            ${ap.status === "pending" ? `
              <mdui-button variant="filled" size="small" class="apl-act" data-id="${esc(ap.id)}" data-dec="approve">\u901A\u8FC7\u5E76\u89E3\u5C01</mdui-button>
              <mdui-button variant="outlined" size="small" class="apl-act" data-id="${esc(ap.id)}" data-dec="reject">\u9A73\u56DE\u7533\u8BC9</mdui-button>
            ` : ""}
          </div>
        </div>
      `).join("") : `<div class="adm-hint-line">\u6682\u65E0\u5B50\u7BA1\u7406\u5458\u89E3\u5C01\u7533\u8BC9</div>`;
        $("sec-pane-appeals").querySelectorAll(".apl-act").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: b.dataset.dec === "approve" ? "\u901A\u8FC7\u7533\u8BC9\u5E76\u6062\u590D\u6743\u9650" : "\u9A73\u56DE\u89E3\u5C01\u7533\u8BC9", message: "\u5BA1\u6279\u7ED3\u679C\u5C06\u8BB0\u5F55\u5728\u4E0D\u53EF\u7BE1\u6539\u5BA1\u8BA1\u65E5\u5FD7\u4E2D\u3002", needReason: true });
            if (!cf) return;
            const rr = yield admFetch(`/api/admin/v1/appeals/${encodeURIComponent(b.dataset.id)}/review`, {
              method: "POST",
              body: JSON.stringify({ decision: b.dataset.dec, note: cf.reason })
            });
            snack(rr.data && (rr.data.message || rr.data.error) || "\u5B8C\u6210");
            if (rr.data && rr.data.ok) loadSecurity();
          });
        });
      }
    });
  }
  function runConsoleCommand(cmd) {
    return __async(this, null, function* () {
      const clean = String(cmd || "").trim();
      if (!clean) return;
      const verb = clean.split(/\s+/)[0].toLowerCase();
      if (["takedown", "restore", "force-update", "backup", "ban", "unban", "\u4E0B\u67B6", "\u6062\u590D", "\u7981\u8A00", "\u89E3\u7981", "\u5F3A\u5236\u66F4\u65B0", "\u5907\u4EFD", "\u6E05\u7F13\u5B58", "\u53D1\u901A\u77E5"].includes(verb)) {
        const cf = yield confirmDanger({ title: "\u63A7\u5236\u53F0\u5199\u6307\u4EE4\u4E8C\u6B21\u786E\u8BA4", message: `\u786E\u8BA4\u5728\u670D\u52A1\u7AEF\u6267\u884C\u9AD8\u5371\u6307\u4EE4\uFF1A<code>${esc(clean)}</code>\uFF1F` });
        if (!cf) return;
      }
      state.conHistory.unshift(clean);
      state.conHistIdx = -1;
      const out = $("con-output");
      out.textContent += `

tovi-super# ${clean}
...\u6267\u884C\u4E2D...`;
      out.scrollTop = out.scrollHeight;
      const r = yield admFetch("/api/admin/v1/console/exec", { method: "POST", body: JSON.stringify({ command: clean }) });
      const txt = r.data && (r.data.output || r.data.error) || "\u6267\u884C\u7ED3\u675F";
      out.textContent = out.textContent.replace(/\.\.\.执行中\.\.\.$/, txt);
      out.scrollTop = out.scrollHeight;
    });
  }
  function loadSettings() {
    return __async(this, null, function* () {
      const r = yield admFetch("/api/admin/v1/me");
      if (r.data && r.data.ok) {
        state.admin = r.data.admin;
        state.session = r.data.session || {};
      }
      const a = state.admin;
      $("set-email-status").innerHTML = a.adminEmailVerified ? `\u5DF2\u7ED1\u5B9A\u72EC\u7ACB\u540E\u53F0\u90AE\u7BB1\uFF1A<b>${esc(a.adminEmailMasked)}</b>\uFF08\u6BCF\u6B21\u767B\u5F55\u540E\u53F0\u5747\u4F1A\u5F3A\u5236\u9A8C\u8BC1\uFF09` : `\u5C1A\u672A\u7ED1\u5B9A\u72EC\u7ACB\u540E\u53F0\u90AE\u7BB1\uFF08\u4E0E\u5B98\u7F51\u4E2A\u4EBA\u4E2D\u5FC3\u5B8C\u5168\u5206\u5F00\uFF0C\u5F3A\u70C8\u5EFA\u8BAE\u7ACB\u5373\u7ED1\u5B9A\uFF09\u3002`;
      $("set-2fa-status").innerHTML = a.adminTotpEnabled ? `\u5DF2\u542F\u7528\u72EC\u7ACB\u540E\u53F0 2FA \u52A8\u6001\u53E3\u4EE4\uFF08\u9A8C\u8BC1\u5668\u540D\u79F0\uFF1A<b>ToviAdmin</b>\uFF0C\u6BCF\u6B21\u767B\u5F55\u5F3A\u5236\u6821\u9A8C\uFF09` : `\u5C1A\u672A\u542F\u7528\u72EC\u7ACB\u540E\u53F0 2FA \u52A8\u6001\u53E3\u4EE4\uFF08\u4E0E\u5B98\u7F51 2FA \u5B8C\u5168\u9694\u79BB\uFF09\u3002`;
      $("set-2fa-disable-btn").classList.toggle("hidden", !a.adminTotpEnabled);
      $("set-watch-info").innerHTML = a.boundWatchCode ? `\u5DF2\u81EA\u52A8\u79C1\u5BC6\u7ED1\u5B9A\u624B\u8868\u4EE4\u724C\uFF1A<b>${esc(a.boundWatchCode)}</b>\uFF08\u4EC5\u60A8\u672C\u4EBA\u53EF\u89C1\uFF1B\u9AD8\u5371\u6216\u5F02\u5E38\u65F6\u9700\u6444\u50CF\u5934\u626B\u7801\u590D\u6838\uFF09\u3002` : "\u5F53\u524D\u7BA1\u7406\u5458\u8D26\u53F7\u672A\u5173\u8054\u624B\u8868\u3002";
    });
  }
  function renderAiInline(escapedStr) {
    const codeTokens = [];
    let s = String(escapedStr || "").replace(/`([^`]+)`/g, (_, code) => {
      const idx = codeTokens.push(`<code>${code}</code>`) - 1;
      return `\0CODE${idx}\0`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/__([^_]+)__/g, "<b>$1</b>").replace(/~~([^~]+)~~/g, "<del>$1</del>").replace(/(^|[\s(（【：:])\*([^*\n]+)\*(?=[\s.,!?;:）)】。，！？；：]|$)/g, "$1<em>$2</em>");
    return s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)] || "");
  }
  function splitMdTableRow(line) {
    let t = String(line || "").trim();
    if (t.startsWith("|")) t = t.slice(1);
    if (t.endsWith("|")) t = t.slice(0, -1);
    return t.split("|").map((c) => c.trim());
  }
  function isMdTableSep(line) {
    const t = String(line || "").trim();
    if (!t.includes("|") || !t.includes("-")) return false;
    const cells = splitMdTableRow(t);
    return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
  }
  function renderAiMarkdown(raw) {
    const lines = String(raw || "").split(/\r?\n/);
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trim = line.trim();
      if (/^```/.test(trim)) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(esc(lines[i]));
          i += 1;
        }
        if (i < lines.length) i += 1;
        out.push(`<pre class="adm-ai-pre"><code>${codeLines.join("\n")}</code></pre>`);
        continue;
      }
      if (trim.includes("|") && i + 1 < lines.length && isMdTableSep(lines[i + 1])) {
        const headers = splitMdTableRow(line);
        const seps = splitMdTableRow(lines[i + 1]);
        const aligns = seps.map((s) => {
          if (s.startsWith(":") && s.endsWith(":")) return "center";
          if (s.endsWith(":")) return "right";
          return "left";
        });
        i += 2;
        const bodyRows = [];
        while (i < lines.length) {
          const rTrim = lines[i].trim();
          if (!rTrim || !rTrim.includes("|")) break;
          bodyRows.push(splitMdTableRow(lines[i]));
          i += 1;
        }
        const thHtml = headers.map((h, ci) => `<th style="text-align:${aligns[ci] || "left"};">${renderAiInline(esc(h))}</th>`).join("");
        const trHtml = bodyRows.map((row) => {
          const cols = Math.max(headers.length, row.length);
          const tds = [];
          for (let ci = 0; ci < cols; ci++) {
            tds.push(`<td style="text-align:${aligns[ci] || "left"};">${renderAiInline(esc(row[ci] || ""))}</td>`);
          }
          return `<tr>${tds.join("")}</tr>`;
        }).join("");
        out.push(`<div class="adm-ai-table-wrap"><table class="adm-ai-table"><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></div>`);
        continue;
      }
      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trim)) {
        out.push(`<hr class="adm-ai-hr" />`);
        i += 1;
        continue;
      }
      const hm = trim.match(/^(#{1,4})\s+(.*)$/);
      if (hm) {
        const cls = hm[1].length <= 2 ? "adm-ai-h2" : "adm-ai-h3";
        out.push(`<div class="${cls}">${renderAiInline(esc(hm[2]))}</div>`);
        i += 1;
        continue;
      }
      if (/^>\s?/.test(trim)) {
        const qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          qLines.push(renderAiInline(esc(lines[i].trim().replace(/^>\s?/, ""))));
          i += 1;
        }
        out.push(`<blockquote class="adm-ai-quote">${qLines.join("<br>")}</blockquote>`);
        continue;
      }
      if (/^[-*•]\s+/.test(trim)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderAiInline(esc(lines[i].trim().replace(/^[-*•]\s+/, "")))}</li>`);
          i += 1;
        }
        out.push(`<ul class="adm-ai-ul">${items.join("")}</ul>`);
        continue;
      }
      if (/^\d+\.\s+/.test(trim)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderAiInline(esc(lines[i].trim().replace(/^\d+\.\s+/, "")))}</li>`);
          i += 1;
        }
        out.push(`<ol class="adm-ai-ol">${items.join("")}</ol>`);
        continue;
      }
      if (!trim) {
        out.push(`<div style="height:6px;"></div>`);
        i += 1;
        continue;
      }
      out.push(`<div class="adm-ai-p">${renderAiInline(esc(line))}</div>`);
      i += 1;
    }
    return out.join("");
  }
  function openAiAssist(mode, context, prompt) {
    $("adm-ai-drawer").classList.remove("hidden");
    if (prompt) sendAiQuery(mode, context, prompt);
  }
  function sendAiQuery(mode, context, prompt) {
    return __async(this, null, function* () {
      const box = $("adm-ai-messages");
      if (!state.aiHistory) state.aiHistory = [];
      box.insertAdjacentHTML("beforeend", `<div class="adm-ai-msg user">${esc(prompt)}</div>`);
      const placeholder = document.createElement("div");
      placeholder.className = "adm-ai-msg bot";
      placeholder.textContent = "Tovi AI \u6CBB\u7406\u526F\u9A7E\u9A76\u6B63\u5728\u8C03\u53D6\u5168\u7AD9\u5B9E\u65F6\u6570\u636E\u6DF1\u5EA6\u7814\u5224...";
      box.appendChild(placeholder);
      box.scrollTop = box.scrollHeight;
      const histSnap = state.aiHistory.slice(-6);
      const r = yield admFetch("/api/admin/v1/ai/assist", {
        method: "POST",
        body: JSON.stringify({ mode: mode || "general", context: context || "", prompt, history: histSnap })
      });
      if (r.data && r.data.quota && $("adm-ai-quota-lbl")) {
        $("adm-ai-quota-lbl").textContent = `\u9632\u53CD\u4EE3\u62A4\u76FE\u5728\u7EBF \xB7 \u4ECA\u65E5\u5269\u4F59 ${r.data.quota.remaining} / ${r.data.quota.limit} \u6B21`;
      }
      if (r.data && r.data.ok && r.data.reply) {
        placeholder.innerHTML = renderAiMarkdown(r.data.reply);
        state.aiHistory.push({ role: "user", text: prompt });
        state.aiHistory.push({ role: "bot", text: r.data.reply.slice(0, 320) });
        if (state.aiHistory.length > 12) state.aiHistory = state.aiHistory.slice(-12);
      } else {
        placeholder.textContent = r.data && (r.data.reply || r.data.error) || "AI \u6682\u4E0D\u53EF\u7528";
      }
      box.scrollTop = box.scrollHeight;
    });
  }
  function bindEvents() {
    if (window.mdui && window.mdui.setColorScheme) {
      try {
        window.mdui.setColorScheme("#D84326");
      } catch (e) {
      }
    }
    const savedTheme = (() => {
      try {
        return localStorage.getItem("tovi_admin_theme");
      } catch (e) {
        return "";
      }
    })();
    applyTheme(savedTheme === "dark");
    mountIcons(document);
    const onEnter = (id, fn) => {
      const el = $(id);
      if (el) el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") fn();
      });
    };
    onEnter("adm-login-id", () => $("adm-login-submit").click());
    onEnter("adm-login-key", () => $("adm-login-submit").click());
    onEnter("adm-mfa-email-code", () => $("adm-mfa-verify-btn").click());
    onEnter("adm-mfa-totp-code", () => $("adm-mfa-verify-btn").click());
    onEnter("wk-search-input", loadWorks);
    onEnter("us-search-input", loadUsers);
    $("adm-login-submit").onclick = () => __async(null, null, function* () {
      const loginId = ($("adm-login-id").value || "").trim().toUpperCase();
      const loginKey = ($("adm-login-key").value || "").trim();
      $("adm-login-err").classList.add("hidden");
      $("adm-login-submit").loading = true;
      try {
        const r = yield admFetch("/api/admin/v1/auth/login", {
          method: "POST",
          body: JSON.stringify({ loginId, loginKey })
        }, false);
        const d = r.data || {};
        if (d.ok && d.mfaRequired) {
          state.challengeId = d.challengeId;
          $("adm-login-step1").classList.add("hidden");
          $("adm-login-step2").classList.remove("hidden");
          $("adm-mfa-email-wrap").classList.toggle("hidden", !d.needEmail);
          $("adm-mfa-totp-wrap").classList.toggle("hidden", !d.needTotp);
          $("adm-mfa-email-mask").textContent = d.emailMasked || "";
        } else if (d.ok && d.sessionToken) {
          state.sid = d.sessionToken;
          sessionStorage.setItem("tovi_admin_sid", d.sessionToken);
          yield bootAuthenticated();
        } else if (d.banned && d.canAppeal) {
          state.pendingCreds = { loginId, loginKey };
          $("adm-login-step1").classList.add("hidden");
          $("adm-ban-appeal-box").classList.remove("hidden");
          $("adm-ban-detail-text").textContent = d.error || "\u8BE5\u5B50\u7BA1\u7406\u5458\u8D26\u53F7\u5DF2\u88AB\u5B89\u5168\u5F15\u64CE\u5C01\u7981";
        } else {
          $("adm-login-err").textContent = d.error || "\u767B\u5F55\u5931\u8D25";
          $("adm-login-err").classList.remove("hidden");
        }
      } finally {
        $("adm-login-submit").loading = false;
      }
    });
    $("adm-mfa-back-btn").onclick = () => {
      $("adm-login-step2").classList.add("hidden");
      $("adm-login-step1").classList.remove("hidden");
    };
    $("adm-appeal-back-btn").onclick = () => {
      $("adm-ban-appeal-box").classList.add("hidden");
      $("adm-login-step1").classList.remove("hidden");
    };
    $("adm-mfa-email-send").onclick = () => __async(null, null, function* () {
      const r = yield admFetch("/api/admin/v1/auth/mfa/email-send", {
        method: "POST",
        body: JSON.stringify({ challengeId: state.challengeId })
      }, false);
      snack(r.data && (r.data.message || r.data.error) || "\u5DF2\u53D1\u9001");
    });
    $("adm-mfa-verify-btn").onclick = () => __async(null, null, function* () {
      $("adm-mfa-err").classList.add("hidden");
      const r = yield admFetch("/api/admin/v1/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({
          challengeId: state.challengeId,
          emailCode: ($("adm-mfa-email-code").value || "").trim(),
          totpCode: ($("adm-mfa-totp-code").value || "").trim()
        })
      }, false);
      if (r.data && r.data.ok && r.data.sessionToken) {
        state.sid = r.data.sessionToken;
        sessionStorage.setItem("tovi_admin_sid", r.data.sessionToken);
        yield bootAuthenticated();
      } else {
        $("adm-mfa-err").textContent = r.data && r.data.error || "MFA \u9A8C\u8BC1\u5931\u8D25";
        $("adm-mfa-err").classList.remove("hidden");
      }
    });
    $("adm-appeal-submit-btn").onclick = () => __async(null, null, function* () {
      if (!state.pendingCreds) return;
      const r = yield admFetch("/api/admin/v1/appeals/submit", {
        method: "POST",
        body: JSON.stringify({
          loginId: state.pendingCreds.loginId,
          loginKey: state.pendingCreds.loginKey,
          reason: ($("adm-appeal-reason").value || "").trim()
        })
      }, false);
      snack(r.data && (r.data.message || r.data.error) || "\u5DF2\u63D0\u4EA4");
      if (r.data && r.data.ok) {
        $("adm-ban-appeal-box").classList.add("hidden");
        $("adm-login-step1").classList.remove("hidden");
      }
    });
    $("adm-nav-rail").addEventListener("change", () => {
      if (!state._syncingNav) switchView($("adm-nav-rail").value);
    });
    $("adm-nav-bar").addEventListener("change", () => {
      if (!state._syncingNav) switchView($("adm-nav-bar").value);
    });
    document.querySelectorAll("[data-go-view]").forEach((b) => {
      b.onclick = () => switchView(b.dataset.goView);
    });
    $("ov-refresh-btn").onclick = loadOverview;
    $("adm-theme-btn").onclick = () => {
      const dark = !document.documentElement.classList.contains("mdui-theme-dark");
      applyTheme(dark);
    };
    $("adm-logout-btn").onclick = () => __async(null, null, function* () {
      yield admFetch("/api/admin/v1/auth/logout", { method: "POST" }, false);
      clearSession();
      showGate();
      snack("\u5DF2\u5B89\u5168\u9000\u51FA\u7BA1\u7406\u540E\u53F0");
    });
    $("wk-mode-tabs").addEventListener("change", () => {
      state.wkMode = $("wk-mode-tabs").value || "live";
      state.wkPage = 1;
      const isLive = state.wkMode === "live";
      const isCmt = state.wkMode === "comments";
      if ($("wk-cat-chips")) $("wk-cat-chips").classList.toggle("hidden", !isLive);
      if ($("wk-sub-filters")) $("wk-sub-filters").classList.toggle("hidden", !isLive);
      if ($("wk-cmt-filters")) $("wk-cmt-filters").classList.toggle("hidden", !isCmt);
      loadWorks();
    });
    if ($("wk-go-rpk-btn")) $("wk-go-rpk-btn").onclick = () => switchView("rpk");
    if ($("rpk-go-works-btn")) $("rpk-go-works-btn").onclick = () => switchView("works");
    if ($("wk-cmt-store-tabs")) {
      $("wk-cmt-store-tabs").addEventListener("change", () => {
        state.cmtStore = $("wk-cmt-store-tabs").value || "all";
        state.wkPage = 1;
        loadWorks();
      });
    }
    if ($("wk-cmt-only-replies")) {
      $("wk-cmt-only-replies").onclick = () => {
        state.cmtOnlyReplies = !state.cmtOnlyReplies;
        $("wk-cmt-only-replies").selected = state.cmtOnlyReplies;
        state.wkPage = 1;
        loadWorks();
      };
    }
    if ($("wk-vis-tabs")) {
      $("wk-vis-tabs").addEventListener("change", () => {
        state.wkVis = $("wk-vis-tabs").value || "all";
        state.wkPage = 1;
        loadWorks();
      });
    }
    if ($("wk-sort-tabs")) {
      $("wk-sort-tabs").addEventListener("change", () => {
        state.wkSort = $("wk-sort-tabs").value || "latest";
        state.wkPage = 1;
        loadWorks();
      });
    }
    if ($("wk-prev-btn")) $("wk-prev-btn").onclick = () => {
      if (state.wkPage > 1) {
        state.wkPage -= 1;
        loadWorks();
      }
    };
    if ($("wk-next-btn")) $("wk-next-btn").onclick = () => {
      if (state.wkPage < state.wkTotalPages) {
        state.wkPage += 1;
        loadWorks();
      }
    };
    document.querySelectorAll("#wk-cat-chips mdui-chip").forEach((ch) => {
      ch.onclick = () => {
        state.wkCat = ch.dataset.cat || "all";
        state.wkPage = 1;
        document.querySelectorAll("#wk-cat-chips mdui-chip").forEach((x) => {
          x.selected = x === ch;
        });
        loadWorks();
      };
    });
    if ($("sec-only-rev-chip")) {
      $("sec-only-rev-chip").onclick = () => {
        state.secOnlyRev = !state.secOnlyRev;
        $("sec-only-rev-chip").selected = state.secOnlyRev;
        loadSecurity();
      };
    }
    if ($("adm-work-det-close")) $("adm-work-det-close").onclick = () => {
      $("dlg-adm-work-detail").open = false;
    };
    if ($("adm-user-det-close")) $("adm-user-det-close").onclick = () => {
      $("dlg-adm-user-detail").open = false;
    };
    $("wk-search-btn").onclick = () => {
      state.wkPage = 1;
      loadWorks();
    };
    $("wk-refresh-btn").onclick = loadWorks;
    if ($("wk-sel-all-btn")) {
      $("wk-sel-all-btn").onclick = () => {
        (state._lastWorksPageIds || []).forEach((id) => state.selectedWorkIds.add(id));
        document.querySelectorAll(".wk-sel-cb").forEach((cb) => {
          cb.checked = true;
        });
        syncBatchDlBtn();
      };
    }
    if ($("wk-sel-clear-btn")) {
      $("wk-sel-clear-btn").onclick = () => {
        state.selectedWorkIds.clear();
        document.querySelectorAll(".wk-sel-cb").forEach((cb) => {
          cb.checked = false;
        });
        syncBatchDlBtn();
      };
    }
    syncBatchDlBtn();
    $("wk-batch-dl-btn").onclick = () => __async(null, null, function* () {
      const ids = Array.from(state.selectedWorkIds);
      if (!ids.length) return snack("\u8BF7\u5148\u52FE\u9009\u81F3\u5C11 1 \u4E2A\u4F5C\u54C1");
      const r = yield admFetch("/api/admin/v1/works/batch-download", { method: "POST", body: JSON.stringify({ itemIds: ids }) });
      if (r.ok && r.blob) {
        const u = URL.createObjectURL(r.blob);
        const a = document.createElement("a");
        a.href = u;
        a.download = `tovi_batch_${Date.now()}.zip`;
        a.click();
        URL.revokeObjectURL(u);
        snack(`\u5DF2\u6253\u5305\u4E0B\u8F7D ${ids.length} \u4E2A\u4F5C\u54C1`);
      } else {
        snack(r.data && r.data.error || "\u6279\u91CF\u4E0B\u8F7D\u5931\u8D25");
      }
    });
    $("ap-kind-tabs").addEventListener("change", () => {
      state.apKind = $("ap-kind-tabs").value || "developer_badge";
      loadApplications();
    });
    $("ap-status-tabs").addEventListener("change", () => {
      state.apStatus = $("ap-status-tabs").value || "pending";
      loadApplications();
    });
    $("ap-refresh-btn").onclick = loadApplications;
    $("st-avatar-pick-btn").onclick = () => $("st-avatar-file").click();
    $("st-avatar-file").onchange = () => {
      const f = $("st-avatar-file").files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => __async(null, null, function* () {
        const r = yield admFetch("/api/admin/v1/studio/avatar", { method: "POST", body: JSON.stringify({ imageBase64: rd.result }) });
        if (r.data && r.data.ok) {
          $("st-avatar-img").src = r.data.avatarUrl;
          snack("\u5934\u50CF\u5DF2\u66F4\u65B0");
        } else snack(r.data && r.data.error || "\u5934\u50CF\u4E0A\u4F20\u5931\u8D25");
      });
      rd.readAsDataURL(f);
    };
    $("st-save-profile-btn").onclick = () => __async(null, null, function* () {
      const isSuper = state.admin.role === "super_admin";
      const payload = isSuper ? { target: "official", bio: ($("st-bio-input").value || "").trim() } : { displayName: ($("st-name-input").value || "").trim(), bio: ($("st-bio-input").value || "").trim() };
      const r = yield admFetch("/api/admin/v1/studio/profile", { method: "POST", body: JSON.stringify(payload) });
      snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
      if (r.data && r.data.ok) loadStudio();
    });
    $("st-up-pick-btn").onclick = () => $("st-up-file").click();
    $("st-up-file").onchange = () => {
      const f = $("st-up-file").files[0];
      $("st-up-file-name").textContent = f ? `${f.name} (${Math.round(f.size / 1024)} KB)` : "\u672A\u9009\u62E9\u6587\u4EF6";
    };
    $("st-up-submit-btn").onclick = () => __async(null, null, function* () {
      const f = $("st-up-file").files[0];
      if (!f) return snack("\u8BF7\u5148\u9009\u62E9\u8981\u4E0A\u4F20\u7684\u8D44\u6E90\u6587\u4EF6");
      const fd = new FormData();
      fd.append("file", f);
      fd.append("name", ($("st-up-name").value || "").trim());
      fd.append("resType", $("st-up-type").value || "9");
      fd.append("desc", ($("st-up-desc").value || "").trim());
      $("st-up-submit-btn").loading = true;
      const chkBox = $("st-up-checks");
      if (chkBox) {
        chkBox.classList.add("hidden");
        chkBox.innerHTML = "";
      }
      try {
        const r = yield admFetch("/api/admin/v1/studio/upload", { method: "POST", body: fd });
        snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
        if (r.data && r.data.ok) {
          $("st-up-name").value = "";
          $("st-up-desc").value = "";
          $("st-up-file").value = "";
          $("st-up-file-name").textContent = "\u672A\u9009\u62E9\u6587\u4EF6";
        } else if (chkBox && r.data && Array.isArray(r.data.checks) && r.data.checks.length) {
          chkBox.innerHTML = r.data.checks.map((c) => `<div>${c.ok ? "\u2713" : "\u2717"} ${esc(c.name || "")}: ${esc(c.detail || "")}</div>`).join("");
          chkBox.classList.remove("hidden");
        }
      } finally {
        $("st-up-submit-btn").loading = false;
      }
    });
    if ($("st-ann-kind")) {
      $("st-ann-kind").addEventListener("change", () => {
        const k = $("st-ann-kind").value || "normal";
        if ($("st-ann-ver")) $("st-ann-ver").classList.toggle("hidden", k !== "update");
        $("st-ann-submit-btn").textContent = k === "update" ? "\u53D1\u5E03\u7248\u672C\u66F4\u65B0\u516C\u544A" : "\u53D1\u5E03\u666E\u901A\u5168\u7AD9\u516C\u544A";
      });
    }
    $("st-ann-submit-btn").onclick = () => __async(null, null, function* () {
      const kind = $("st-ann-kind") && $("st-ann-kind").value || "normal";
      const isUpd = kind === "update";
      const senderLabel = state.admin && state.admin.role === "super_admin" ? "Tovi\u5DE5\u4F5C\u5BA4" : state.admin ? state.admin.displayName : "\u7BA1\u7406\u5458";
      const cf = yield confirmDanger({
        title: isUpd ? "\u53D1\u5E03\u7248\u672C\u66F4\u65B0\u516C\u544A" : "\u7FA4\u53D1\u666E\u901A\u5168\u7AD9\u516C\u544A",
        message: isUpd ? "\u786E\u8BA4\u4EE5 <b>Tovi\u5DE5\u4F5C\u5BA4</b> \u540D\u4E49\u5411\u5168\u7AD9\u300C\u66F4\u65B0\u516C\u544A\u300D\u4E8C\u7EA7\u5F52\u6863\u53D1\u5E03\u6B64\u7248\u672C\u516C\u544A\uFF1F" : `\u786E\u8BA4\u4EE5 <b>${esc(senderLabel)}</b> \u540D\u4E49\u5411\u5168\u7AD9\u6240\u6709\u7528\u6237\u7684\u6D88\u606F\u4E2D\u5FC3\u7FA4\u53D1\u6B64\u666E\u901A\u516C\u544A\uFF1F`
      });
      if (!cf) return;
      const r = yield admFetch("/api/admin/v1/studio/announcements", {
        method: "POST",
        body: JSON.stringify({
          kind,
          version: ($("st-ann-ver").value || "").trim(),
          title: ($("st-ann-title").value || "").trim(),
          snippet: ($("st-ann-snippet").value || "").trim(),
          body: ($("st-ann-body").value || "").trim()
        })
      });
      snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
      if (r.data && r.data.ok) {
        $("st-ann-title").value = "";
        $("st-ann-snippet").value = "";
        $("st-ann-body").value = "";
      }
    });
    $("us-search-btn").onclick = () => {
      state.usPage = 1;
      loadUsers();
    };
    if ($("us-filter-tabs")) $("us-filter-tabs").addEventListener("change", () => {
      state.usFilter = $("us-filter-tabs").value || "all";
      state.usPage = 1;
      loadUsers();
    });
    if ($("us-sort-tabs")) $("us-sort-tabs").addEventListener("change", () => {
      state.usSort = $("us-sort-tabs").value || "active";
      state.usPage = 1;
      loadUsers();
    });
    if ($("us-prev-btn")) $("us-prev-btn").onclick = () => {
      if (state.usPage > 1) {
        state.usPage -= 1;
        loadUsers();
      }
    };
    if ($("us-next-btn")) $("us-next-btn").onclick = () => {
      if (state.usPage < state.usTotalPages) {
        state.usPage += 1;
        loadUsers();
      }
    };
    $("sec-tabs").addEventListener("change", () => {
      state.secTab = $("sec-tabs").value || "audit";
      loadSecurity();
    });
    $("sec-refresh-btn").onclick = loadSecurity;
    if ($("sec-audit-search-btn")) $("sec-audit-search-btn").onclick = loadSecurity;
    onEnter("sec-audit-q", loadSecurity);
    if ($("sec-viol-search-btn")) $("sec-viol-search-btn").onclick = loadSecurity;
    onEnter("sec-viol-q", loadSecurity);
    if ($("sec-viol-muted-chip")) {
      $("sec-viol-muted-chip").onclick = () => {
        state.secViolOnlyMuted = !state.secViolOnlyMuted;
        $("sec-viol-muted-chip").selected = state.secViolOnlyMuted;
        loadSecurity();
      };
    }
    if ($("sec-viol-ai-btn")) {
      $("sec-viol-ai-btn").onclick = () => openAiAssist(
        "user_risk_audit",
        "\u5F53\u524D\u89C6\u56FE:\u7528\u6237\u8FDD\u89C4\u8BC1\u636E\u6D41",
        "\u8BF7\u626B\u63CF\u5168\u7AD9\u8FD17\u65E5\u9AD8\u9891\u8FDD\u89C4\u8BB0\u5F55\uFF0C\u91CD\u70B9\u6307\u51FA\u54EA\u4E9B\u7528\u6237\u9700\u8981\u91CD\u70B9\u5904\u7F6E\u3001\u54EA\u4E9B\u8FDD\u89C4\u8BB0\u5F55\u53EF\u80FD\u662FAI\u8BEF\u6740\u9700\u8981\u590D\u6838\u3002"
      );
    }
    if ($("sec-admin-filter-chip")) {
      $("sec-admin-filter-chip").addEventListener("close", () => {
        state.secAdminFilter = "";
        state.secAdminFilterName = "";
        loadSecurity();
      });
    }
    let qjTimer = null;
    function renderQuickJump(kw) {
      return __async(this, null, function* () {
        const box = $("qj-results");
        if (!box) return;
        const q = String(kw || "").trim().toLowerCase();
        const isSuper = state.admin && state.admin.role === "super_admin";
        const pages = [
          { k: "overview", l: "\u5B89\u5168\u8FD0\u8425\u603B\u89C8", d: "KPI\u3001\u5F85\u529E\u4E0E\u6700\u8FD1\u7559\u75D5" },
          { k: "works", l: "\u4F5C\u54C1\u4E0E\u8BC4\u8BBA\u6CBB\u7406", d: "\u5728\u7EBF\u4F5C\u54C1\u3001\u9694\u79BB\u533A\u3001\u5168\u7AD9\u8BC4\u8BBA\u5BA1\u6838" },
          { k: "applications", l: "\u5B98\u65B9\u8BA4\u8BC1\u4E0E\u7BA1\u7406\u5458\u5BA1\u6279", d: "\u5BA1\u6279\u5F00\u53D1\u8005\u6807\u7B7E\u4E0E\u5B50\u7BA1\u7406\u5458\u7533\u8BF7" },
          { k: "studio", l: "\u5B98\u65B9\u8D26\u53F7\u4E0E\u4F5C\u54C1\u53D1\u5E03", d: "Tovi\u5DE5\u4F5C\u5BA4 / \u7BA1\u7406\u5458\u8D26\u53F7\u4E0E\u516C\u544A\u53D1\u5E03" },
          { k: "users", l: "\u7528\u6237\u793E\u533A\u4E0E\u6807\u7B7E\u6CBB\u7406", d: "\u641C\u7D22\u7528\u6237\u3001\u7981\u8A00\u3001\u6388\u6807\u3001\u53D1\u9001\u7AD9\u5185\u4FE1" },
          { k: "security", l: "\u5B89\u5168\u5BA1\u8BA1\u3001\u98CE\u63A7\u4E0E\u56E2\u961F", d: "SHA-256\u5BA1\u8BA1\u94FE\u3001\u64A4\u9500\u64CD\u4F5C\u3001\u5C01\u7981\u7533\u8BC9" },
          ...isSuper ? [
            { k: "console", l: "\u8D85\u7EA7\u7BA1\u7406\u5458\u5B89\u5168\u63A7\u5236\u53F0", d: "\u5B9E\u65F6\u8FD0\u7EF4\u6307\u4EE4\u4E0E\u65E5\u5FD7\u8BCA\u65AD" },
            { k: "credits", l: "Credit \u79EF\u5206\u5168\u5C40\u6CBB\u7406", d: "\u53D1\u884C/\u6838\u51CF\u3001\u5B98\u65B9\u6D3B\u52A8\u53D1\u5E03\u3001\u8FDD\u89C4\u9000\u8FD8\u4E0E\u5168\u7AD9\u6D41\u6C34" }
          ] : [],
          { k: "settings", l: "\u72EC\u7ACB\u540E\u53F0\u5B89\u5168\u8BBE\u7F6E", d: "\u540E\u53F0\u4E13\u5C5E\u90AE\u7BB1\u30012FA\u3001\u624B\u8868\u626B\u7801\u4E0E\u5BC6\u94A5\u8F6E\u6362" }
        ].filter((p) => !q || (p.l + p.d + p.k).toLowerCase().includes(q));
        let html = pages.map((p) => `
        <div class="adm-row-card adm-clickable qj-go-page" data-v="${p.k}" style="padding:10px 14px;">
          <div class="adm-row-main"><div class="adm-row-title"><span class="adm-pill ok">\u9875\u9762</span> ${esc(p.l)}</div><div class="adm-row-meta">${esc(p.d)}</div></div>
        </div>
      `).join("");
        if (q.length >= 1) {
          box.innerHTML = html + `<div class="adm-hint-line" style="padding:6px;">\u6B63\u5728\u68C0\u7D22\u5339\u914D\u7684\u4F5C\u54C1\u4E0E\u7528\u6237...</div>`;
          const [wr, ur] = yield Promise.all([
            admFetch(`/api/admin/v1/works?mode=live&q=${encodeURIComponent(q)}&pageSize=6`),
            admFetch(`/api/admin/v1/users?q=${encodeURIComponent(q)}&pageSize=6`)
          ]);
          const wks = wr.data && wr.data.items || [];
          const usrs = ur.data && ur.data.users || [];
          html += wks.map((w) => `
          <div class="adm-row-card adm-clickable qj-go-work" data-id="${esc(w.id)}" style="padding:8px 12px;align-items:center;">
            <img class="adm-row-thumb" style="width:36px;height:36px;" src="${esc(workThumb(w))}" alt="" />
            <div class="adm-row-main"><div class="adm-row-title"><span class="adm-pill">\u4F5C\u54C1</span> ${esc(w.name)}</div><div class="adm-row-meta">${esc(w.id)} \xB7 ${esc(w.author || "")}</div></div>
          </div>
        `).join("");
          html += usrs.map((u) => `
          <div class="adm-row-card adm-clickable qj-go-user" data-ref="${esc(u.publicId)}" style="padding:8px 12px;align-items:center;">
            <img class="adm-user-av" style="width:36px;height:36px;" src="${esc(u.avatarUrl || `/api/v1/avatar/${u.publicId}.png`)}" alt="" />
            <div class="adm-row-main"><div class="adm-row-title"><span class="adm-pill warn">\u7528\u6237</span> ${esc(u.nickname)} ${renderBadgeSvg(u.badge)}</div><div class="adm-row-meta">${esc(u.publicId)} \xB7 ${esc(u.model || "")}</div></div>
          </div>
        `).join("");
        }
        box.innerHTML = html || `<div class="adm-hint-line">\u672A\u5339\u914D\u5230\u7ED3\u679C</div>`;
        box.querySelectorAll(".qj-go-page").forEach((el) => {
          el.onclick = () => {
            $("dlg-quick-jump").open = false;
            switchView(el.dataset.v);
          };
        });
        box.querySelectorAll(".qj-go-work").forEach((el) => {
          el.onclick = () => {
            $("dlg-quick-jump").open = false;
            openAdminWorkDetail(el.dataset.id);
          };
        });
        box.querySelectorAll(".qj-go-user").forEach((el) => {
          el.onclick = () => {
            $("dlg-quick-jump").open = false;
            openAdminUserDetail(el.dataset.ref);
          };
        });
      });
    }
    const openQuickJump = () => {
      if (!state.admin) return;
      $("qj-input").value = "";
      $("dlg-quick-jump").open = true;
      renderQuickJump("");
      setTimeout(() => {
        try {
          $("qj-input").focus();
        } catch (e) {
        }
      }, 80);
    };
    if ($("adm-quick-jump-btn")) $("adm-quick-jump-btn").onclick = openQuickJump;
    if ($("qj-close")) $("qj-close").onclick = () => {
      $("dlg-quick-jump").open = false;
    };
    if ($("qj-input")) {
      $("qj-input").addEventListener("input", () => {
        clearTimeout(qjTimer);
        qjTimer = setTimeout(() => renderQuickJump($("qj-input").value), 180);
      });
    }
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && state.admin) {
        e.preventDefault();
        openQuickJump();
      }
    });
    $("con-run-btn").onclick = () => {
      const v = $("con-input").value;
      $("con-input").value = "";
      runConsoleCommand(v);
    };
    $("con-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const v = $("con-input").value;
        $("con-input").value = "";
        runConsoleCommand(v);
      } else if (e.key === "ArrowUp" && state.conHistory.length) {
        state.conHistIdx = Math.min(state.conHistory.length - 1, state.conHistIdx + 1);
        $("con-input").value = state.conHistory[state.conHistIdx];
      }
    });
    document.querySelectorAll("#con-quick-chips mdui-chip").forEach((c) => {
      c.onclick = () => runConsoleCommand(c.dataset.cmd);
    });
    $("set-email-send-btn").onclick = () => __async(null, null, function* () {
      const r = yield admFetch("/api/admin/v1/settings/email/send", { method: "POST", body: JSON.stringify({ email: ($("set-adm-email").value || "").trim() }) });
      snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
    });
    $("set-email-verify-btn").onclick = () => __async(null, null, function* () {
      const r = yield admFetch("/api/admin/v1/settings/email/verify", {
        method: "POST",
        body: JSON.stringify({ email: ($("set-adm-email").value || "").trim(), code: ($("set-adm-email-code").value || "").trim() })
      });
      snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
      if (r.data && r.data.ok) loadSettings();
    });
    $("set-2fa-start-btn").onclick = () => __async(null, null, function* () {
      const r = yield admFetch("/api/admin/v1/settings/2fa/setup", { method: "POST" });
      if (r.data && r.data.ok) {
        $("set-2fa-secret").textContent = r.data.secret;
        const qrImg = $("set-2fa-qr");
        if (qrImg && r.data.qrDataUrl) {
          qrImg.src = r.data.qrDataUrl;
          qrImg.classList.remove("hidden");
        }
        $("set-2fa-setup-area").classList.remove("hidden");
        snack("\u8BF7\u626B\u63CF\u4E8C\u7EF4\u7801\u6216\u5728\u9A8C\u8BC1\u5668 App \u4E2D\u6DFB\u52A0 ToviAdmin \u5BC6\u94A5\uFF0C\u518D\u8F93\u5165 6 \u4F4D\u7801\u786E\u8BA4\u5F00\u542F");
      }
    });
    $("set-2fa-confirm-btn").onclick = () => __async(null, null, function* () {
      const r = yield admFetch("/api/admin/v1/settings/2fa/confirm", {
        method: "POST",
        body: JSON.stringify({ code: ($("set-2fa-confirm-code").value || "").trim() })
      });
      snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
      if (r.data && r.data.ok) {
        $("set-2fa-setup-area").classList.add("hidden");
        loadSettings();
      }
    });
    $("set-2fa-disable-btn").onclick = () => __async(null, null, function* () {
      const cf = yield confirmDanger({ title: "\u5173\u95ED\u72EC\u7ACB\u540E\u53F0 2FA", message: "\u5173\u95ED\u540E\u767B\u5F55\u5C06\u4E0D\u518D\u6821\u9A8C\u52A8\u6001\u53E3\u4EE4\uFF0C\u8BF7\u8F93\u5165\u5F53\u524D 6 \u4F4D\u52A8\u6001\u7801\u786E\u8BA4\u3002", needReason: true, reasonLabel: "\u5F53\u524D 6 \u4F4D 2FA \u52A8\u6001\u7801" });
      if (!cf) return;
      const r = yield admFetch("/api/admin/v1/settings/2fa/disable", { method: "POST", body: JSON.stringify({ code: cf.reason }) });
      snack(r.data && (r.data.message || r.data.error) || "\u5B8C\u6210");
      if (r.data && r.data.ok) loadSettings();
    });
    $("set-test-qr-btn").onclick = () => __async(null, null, function* () {
      const ch = yield admFetch("/api/admin/v1/qr/challenge", { method: "POST", body: JSON.stringify({ reason: "\u624B\u52A8\u6D4B\u8BD5\u672C\u4EBA\u624B\u8868\u6444\u50CF\u5934\u626B\u7801\u590D\u6838" }) });
      if (ch.data && ch.data.ok) {
        const ok = yield runWatchCameraQrChallenge(ch.data.qrChallengeId, ch.data.reason);
        if (ok) loadSettings();
      }
    });
    $("set-rotate-key-btn").onclick = () => __async(null, null, function* () {
      const cf = yield confirmDanger({ title: "\u8F6E\u6362 32 \u4F4D\u767B\u5F55\u5BC6\u94A5", message: "\u786E\u8BA4\u751F\u6210\u5168\u65B0\u7684 32 \u4F4D\u767B\u5F55\u5BC6\u94A5\uFF1F\u65E7\u5BC6\u94A5\u5C06\u7ACB\u523B\u4F5C\u5E9F\u3002", confirmWord: "ROTATE" });
      if (!cf) return;
      const r = yield admFetch("/api/admin/v1/settings/rotate-key", { method: "POST" });
      if (r.data && r.data.ok && r.data.newLoginKey) {
        showOneTimeCreds("\u5168\u65B0 32 \u4F4D\u540E\u53F0\u767B\u5F55\u5BC6\u94A5\uFF08\u8BF7\u7ACB\u5373\u4FDD\u5B58\uFF09", `
          <div class="adm-secret-box">\u65B0 32 \u4F4D\u767B\u5F55\u5BC6\u94A5\uFF1A<b><code>${esc(r.data.newLoginKey)}</code></b></div>
          <div class="adm-hint-line">\u65E7\u5BC6\u94A5\u5DF2\u4F5C\u5E9F\uFF0C\u660E\u6587\u4EC5\u6B64\u4E00\u6B21\u5C55\u793A\u3002</div>
        `);
      } else {
        snack(r.data && r.data.error || "\u8F6E\u6362\u5931\u8D25");
      }
    });
    $("adm-ai-toggle-btn").onclick = () => $("adm-ai-drawer").classList.toggle("hidden");
    $("adm-ai-close-btn").onclick = () => $("adm-ai-drawer").classList.add("hidden");
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && $("adm-ai-drawer") && !$("adm-ai-drawer").classList.contains("hidden")) {
        $("adm-ai-drawer").classList.add("hidden");
      }
    });
    if ($("adm-ai-clear-btn")) {
      $("adm-ai-clear-btn").onclick = () => {
        state.aiHistory = [];
        if ($("adm-ai-messages")) $("adm-ai-messages").innerHTML = "";
        snack("\u5DF2\u6E05\u7A7A AI \u5BF9\u8BDD\u4E0A\u4E0B\u6587");
      };
    }
    document.querySelectorAll(".adm-ai-chips mdui-chip").forEach((c) => {
      c.onclick = () => sendAiQuery(c.dataset.aiMode, `\u5F53\u524D\u89C6\u56FE:${state.view}`, c.dataset.aiPrompt);
    });
    $("adm-ai-send-btn").onclick = () => {
      const p = ($("adm-ai-input").value || "").trim();
      if (!p) return;
      $("adm-ai-input").value = "";
      sendAiQuery("general", `\u5F53\u524D\u89C6\u56FE:${state.view}`, p);
    };
    if ($("rpk-gov-tabs")) {
      $("rpk-gov-tabs").onchange = () => {
        state.rpkTab = $("rpk-gov-tabs").value || "pending";
        loadRpkGovernance();
      };
    }
    if ($("rpk-gov-refresh-btn")) $("rpk-gov-refresh-btn").onclick = () => loadRpkGovernance();
    if ($("rpk-relaxed-mode-sw")) {
      $("rpk-relaxed-mode-sw").addEventListener("change", () => __async(null, null, function* () {
        const sw = $("rpk-relaxed-mode-sw");
        if (sw._syncing) return;
        const targetVal = !!sw.checked;
        const cf = yield confirmDanger({
          title: targetVal ? "\u5F00\u542F AI\u5FEB\u901F\u5BA1\u6838\u6A21\u5F0F\uFF08\u5168\u81EA\u52A8 AI \u7EC8\u5BA1\uFF09" : "\u5173\u95ED AI\u5FEB\u901F\u5BA1\u6838\u6A21\u5F0F\uFF08\u6062\u590D\u4EBA\u5DE5\u5BA1\u6838\uFF09",
          message: targetVal ? "\u5F00\u542F\u540E\u5C06\u53BB\u6389\u65B0 RPK \u7684\u4EBA\u5DE5\u5F85\u5BA1\u961F\u5217\uFF0C\u6539\u7531 Tovi \u5B89\u5168\u5BA1\u6838\u5F15\u64CE\u6309\u5747\u8861\u5B89\u5168\u6807\u51C6\u5168\u81EA\u52A8\u7EC8\u5BA1\uFF08\u96F6\u9AD8\u5371\u7EA2\u7EBF\u4E14\u98CE\u9669\u5206 \u2264 45 \u81EA\u52A8\u4E0A\u67B6\uFF0C\u53EF\u7591\u6216\u6076\u610F\u9879\u81EA\u52A8\u62E6\u622A\u8FDB\u9694\u79BB\u533A\u4F9B\u4EBA\u5DE5\u590D\u6838\uFF09\u3002\u786E\u8BA4\u5F00\u542F\uFF1F" : "\u5173\u95ED\u540E\u65B0\u63D0\u4EA4\u7684 RPK \u5C06\u6062\u590D\u8FDB\u5165\u4EBA\u5DE5\u5F85\u5BA1\u961F\u5217\uFF0C\u7531 Tovi AI\u52A9\u624B\u9884\u68C0\u3001\u7BA1\u7406\u5458\u4EBA\u5DE5\u6838\u9A8C\u540E\u4E0A\u67B6\u3002\u786E\u8BA4\u5173\u95ED\uFF1F"
        });
        if (!cf) {
          sw._syncing = true;
          sw.checked = !targetVal;
          setTimeout(() => {
            sw._syncing = false;
          }, 30);
          return;
        }
        const r = yield admFetch("/api/admin/v1/ai/review-mode", {
          method: "POST",
          body: JSON.stringify({ relaxedReviewMode: targetVal })
        });
        if (r.data && r.data.ok) {
          snack(targetVal ? "\u5DF2\u5F00\u542F AI\u5FEB\u901F\u5BA1\u6838\u6A21\u5F0F\uFF08\u5168\u81EA\u52A8 AI \u7EC8\u5BA1\uFF09" : "\u5DF2\u6062\u590D\u5168\u5C40\u4EBA\u5DE5+AI\u5BA1\u6838\u6A21\u5F0F");
          loadRpkReviewMode();
        } else {
          sw._syncing = true;
          sw.checked = !targetVal;
          setTimeout(() => {
            sw._syncing = false;
          }, 30);
          snack(r.data && r.data.error || "\u5207\u6362\u5931\u8D25");
        }
      }));
    }
    if ($("rpk-gov-search")) {
      $("rpk-gov-search").onkeydown = (e) => {
        if (e.key === "Enter") loadRpkGovernance();
      };
    }
    if ($("dlg-rpk-inspect-close")) $("dlg-rpk-inspect-close").onclick = () => {
      $("dlg-rpk-inspect").open = false;
    };
    if ($("set-ai-probe-btn")) {
      $("set-ai-probe-btn").onclick = () => __async(null, null, function* () {
        const box = $("set-ai-probe-status");
        box.textContent = "\u6B63\u5728\u63A2\u6D4B AI \u5B89\u5168\u5F15\u64CE...";
        const r = yield admFetch("/api/admin/v1/ai/probe", { method: "POST" });
        const p = r.data && r.data.probe;
        if (!p) {
          box.textContent = "\u63A2\u6D4B\u8BF7\u6C42\u5931\u8D25";
          return;
        }
        box.innerHTML = p.ok ? `<b style="color:#059669;">\u5728\u7EBF\u6B63\u5E38</b> \xB7 \u5EF6\u8FDF ${p.latencyMs}ms \xB7 \u4E3B\u6A21\u578B <code>${esc(p.primary)}</code> \xB7 \u534F\u8BAE <code>${esc(p.protocol)}</code> \xB7 \u56DE\u590D: ${esc(p.reply)}` : `<b style="color:#dc2626;">\u672A\u8FDE\u901A</b> \xB7 \u539F\u56E0: ${esc(p.error || "\u672A\u77E5")} \xB7 \u4E3B\u6A21\u578B <code>${esc(p.primary || "")}</code>`;
      });
    }
    $("dlg-creds-close").onclick = () => {
      $("dlg-creds").open = false;
    };
  }
  function _verdictChip(verd, score) {
    const v = String(verd || "CAUTION").toUpperCase();
    const bg = v === "SAFE" ? "#d1fae5" : v === "DANGER" ? "#fee2e2" : "#fef3c7";
    const fg = v === "SAFE" ? "#047857" : v === "DANGER" ? "#b91c1c" : "#b45309";
    return `<span style="display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;background:${bg};color:${fg};">AI:${esc(v)}${score != null ? ` (${score}\u5206)` : ""}</span>`;
  }
  function openRpkInspect(appId) {
    return __async(this, null, function* () {
      const r = yield admFetch(`/api/admin/v1/rpk/${encodeURIComponent(appId)}/inspect`);
      if (!r.data || !r.data.ok) return;
      const a = r.data.item || {};
      const ai = a.aiReview || {};
      const sc = a.staticScan || {};
      const previews = a.previewImages || [];
      const files = a.files || [];
      $("rpk-inspect-body").innerHTML = `
      <div style="display:flex;gap:12px;align-items:center;">
        <img src="${esc(a.iconUrl || "/assets/logo_128.png")}" style="width:56px;height:56px;border-radius:14px;object-fit:cover;" />
        <div>
          <div style="font-weight:700;font-size:16px;">${esc(a.name)} <span style="font-size:12px;opacity:.75;">v${esc(a.versionName)} (${esc(a.versionCode)})</span></div>
          <div style="font-size:12.5px;opacity:.8;">\u5305\u540D <code>${esc(a.packageName)}</code> \xB7 ${(Number(a.sizeBytes || 0) / 1024).toFixed(1)} KB \xB7 ${a.fileCount || 0} \u4E2A\u6587\u4EF6</div>
        </div>
      </div>
      <div class="adm-secret-box">
        <div><b>AI \u9884\u68C0\u7ED3\u8BBA\uFF1A</b>${_verdictChip(ai.verdict, ai.riskScore)} ${ai.promptInjectionDetected ? '<b style="color:#dc2626;">[\u547D\u4E2DPrompt\u6CE8\u5165]</b>' : ""}</div>
        <div style="margin-top:6px;font-size:12.5px;">${(ai.reasons || []).map((x) => "\u2022 " + esc(x)).join("<br>") || "\u65E0\u5F02\u5E38\u4F9D\u636E"}</div>
        ${ai.adminSuggestion ? `<div style="margin-top:6px;font-size:12.5px;opacity:.85;"><b>\u5EFA\u8BAE\uFF1A</b>${esc(ai.adminSuggestion)}</div>` : ""}
      </div>
      <div><b>\u6743\u9650\u58F0\u660E\uFF1A</b>${(a.permissions || []).map((p) => `<span class="adm-mini-tag">${esc(p)}</span>`).join(" ") || "\u65E0\u7279\u6B8A\u6743\u9650"}</div>
      <div><b>\u9759\u6001\u626B\u63CF\u5916\u8FDE\u57DF\u540D (${(sc.domains || []).length})\uFF1A</b><code>${esc((sc.domains || []).slice(0, 12).join(", ") || "\u65E0")}</code></div>
      ${previews.length ? `<div><b>\u81EA\u5B9A\u4E49\u9884\u89C8\u56FE (${previews.length}/10)\uFF1A</b><div style="display:flex;gap:8px;overflow-x:auto;margin-top:6px;">${previews.map((p) => `<a href="${esc(p.webUrl)}" target="_blank"><img src="${esc(p.thumbUrl || p.webUrl)}" style="width:72px;height:72px;border-radius:10px;object-fit:cover;" /></a>`).join("")}</div></div>` : ""}
      <div><b>\u5305\u5185\u6587\u4EF6\u6811\uFF08\u524D 40 \u9879\uFF09\uFF1A</b><pre style="max-height:160px;overflow:auto;font-size:11.5px;padding:8px;border-radius:10px;background:rgba(0,0,0,.05);">${esc(files.slice(0, 40).map((f) => `${f.path} (${f.size}B)`).join("\n") || "\u65E0")}</pre></div>
    `;
      $("dlg-rpk-inspect").open = true;
    });
  }
  function loadRpkReviewMode() {
    return __async(this, null, function* () {
      const r = yield admFetch("/api/admin/v1/ai/review-mode");
      const m = r.data && r.data.mode || {};
      const on = !!m.relaxedReviewMode;
      const badge = $("rpk-mode-badge");
      if (badge) {
        badge.textContent = on ? "AI\u5FEB\u901F\u5BA1\u6838\u6A21\u5F0F\uFF08Tovi AI\u5168\u81EA\u52A8\u7EC8\u5BA1\uFF09" : "\u5168\u5C40\u6A21\u5F0F\uFF08Tovi AI\u52A9\u624B\u9884\u68C0 + \u4EBA\u5DE5\u6838\u9A8C\uFF09";
        badge.style.background = on ? "#dbeafe" : "#fef3c7";
        badge.style.color = on ? "#1d4ed8" : "#b45309";
      }
      const sw = $("rpk-relaxed-mode-sw");
      if (sw) {
        sw._syncing = true;
        sw.checked = on;
        setTimeout(() => {
          sw._syncing = false;
        }, 30);
      }
    });
  }
  function renderRpkSummaryBar(sum) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
    if (!sum) return;
    const totalAll = Number(sum.totalApps || 0) + Number(sum.pendingApps || 0);
    const bar = $("rpk-gov-summary-bar");
    if (bar) {
      const tiles = [
        { v: (_a = sum.totalApps) != null ? _a : 0, l: "\u5E94\u7528\u5E93\u603B\u8BA1\uFF08\u6B3E\uFF09", sub: `\u542B\u5F85\u5BA1\u5408\u8BA1 ${totalAll} \u6B3E`, cls: "ok", tab: "live" },
        { v: (_b = sum.publishedApps) != null ? _b : 0, l: "\u5DF2\u4E0A\u67B6\u5728\u7EBF", sub: `\u5DF2\u4E0B\u67B6 ${(_c = sum.takedownApps) != null ? _c : 0} \u6B3E`, cls: "ok", tab: "live" },
        { v: (_d = sum.pendingApps) != null ? _d : 0, l: "\u5F85\u5BA1\u65B0\u5E94\u7528", sub: "\u7B49\u5F85\u4EBA\u5DE5\u6838\u9A8C\u4E0A\u67B6", cls: (sum.pendingApps || 0) > 0 ? "warn" : "", tab: "pending" },
        { v: (_e = sum.quarantinedUpdates) != null ? _e : 0, l: "AI \u590D\u5BA1\u9694\u79BB", sub: `\u5BA1\u67E5\u8F68\u8FF9 ${(_f = sum.aiTraceCount) != null ? _f : 0} \u6761`, cls: (sum.quarantinedUpdates || 0) > 0 ? "danger" : "", tab: "quarantine" }
      ];
      bar.innerHTML = tiles.map((c, i) => `
        <div class="adm-kpi clickable ${c.cls}" data-rpk-sum-tab="${c.tab}">
          <div class="adm-kpi-val">${esc(c.v)}</div>
          <div class="adm-kpi-lbl">${esc(c.l)}</div>
          <div class="adm-kpi-sub">${esc(c.sub)}</div>
        </div>
      `).join("");
      bar.querySelectorAll("[data-rpk-sum-tab]").forEach((el) => {
        el.onclick = () => {
          state.rpkTab = el.dataset.rpkSumTab;
          if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = state.rpkTab;
          loadRpkGovernance();
        };
      });
    }
    if ($("rpk-tab-pending")) $("rpk-tab-pending").textContent = `\u5F85\u5BA1\u65B0\u5E94\u7528 (${(_g = sum.pendingApps) != null ? _g : 0})`;
    if ($("rpk-tab-quarantine")) $("rpk-tab-quarantine").textContent = `AI\u590D\u5BA1\u9694\u79BB\u533A (${(_h = sum.quarantinedUpdates) != null ? _h : 0})`;
    if ($("rpk-tab-live")) $("rpk-tab-live").textContent = `\u5DF2\u4E0A\u67B6\u5E94\u7528 (${(_i = sum.publishedApps) != null ? _i : 0}/${(_j = sum.totalApps) != null ? _j : 0})`;
    if ($("rpk-tab-traces")) $("rpk-tab-traces").textContent = `AI\u5BA1\u67E5\u8F68\u8FF9 (${(_k = sum.aiTraceCount) != null ? _k : 0})`;
  }
  function refreshRpkSummaryOnly() {
    return __async(this, null, function* () {
      try {
        const sr = yield admFetch("/api/admin/v1/rpk/list");
        if (sr.data && sr.data.ok && sr.data.summary) renderRpkSummaryBar(sr.data.summary);
      } catch (_) {
      }
    });
  }
  function loadRpkGovernance() {
    return __async(this, null, function* () {
      var _a, _b, _c, _d, _e, _f;
      const box = $("rpk-gov-list");
      if (!box) return;
      loadRpkReviewMode();
      box.innerHTML = `<div class="adm-empty">\u6B63\u5728\u8F7D\u5165...</div>`;
      const tab = state.rpkTab || "pending";
      const q = ($("rpk-gov-search") && $("rpk-gov-search").value || "").trim();
      const cntLine = $("rpk-gov-count-line");
      if (tab !== "live") refreshRpkSummaryOnly();
      if (tab === "pending") {
        const r2 = yield admFetch("/api/admin/v1/rpk/pending");
        const list2 = r2.data && r2.data.items || [];
        if (cntLine) cntLine.textContent = `\u5F53\u524D\u89C6\u56FE\uFF1A\u5F85\u5BA1\u65B0\u5E94\u7528\uFF0C\u5171 ${list2.length} \u6B3E`;
        if (!list2.length) {
          box.innerHTML = `<div class="adm-empty">\u6682\u65E0\u5F85\u5BA1\u6838\u7684\u65B0 RPK \u5E94\u7528</div>`;
          return;
        }
        box.innerHTML = list2.map((a) => {
          const ai = a.aiReview || {};
          return `
          <div class="adm-row-card">
            <div style="display:flex;gap:12px;align-items:flex-start;flex:1;">
              <img src="${esc(a.iconUrl || "/assets/logo_128.png")}" style="width:48px;height:48px;border-radius:12px;object-fit:cover;" />
              <div style="flex:1;min-width:0;">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <b>${esc(a.name)}</b>
                  <span class="adm-mini-tag">v${esc(a.versionName)} (${esc(a.versionCode)})</span>
                  ${_verdictChip(ai.verdict, ai.riskScore)}
                  ${ai.promptInjectionDetected ? '<span class="adm-mini-tag" style="background:#fee2e2;color:#b91c1c;">Prompt\u6CE8\u5165\u8B66\u62A5</span>' : ""}
                </div>
                <div class="adm-row-sub">\u5305\u540D <code>${esc(a.packageName)}</code> \xB7 \u53D1\u5E03\u8005 <b class="adm-clickable rpk-open-user" data-uid="${esc(a.ownerPublicId || "")}">${esc(a.ownerNickname || a.author || "\u521B\u4F5C\u8005")}</b>${a.workAuthor && a.workAuthor !== (a.ownerNickname || "") ? ` \xB7 \u4F5C\u54C1\u4F5C\u8005 ${esc(a.workAuthor)}` : ""} \xB7 ${(Number(a.sizeBytes || 0) / 1024).toFixed(1)} KB \xB7 \u9884\u89C8\u56FE ${(a.previewImages || []).length} \u5F20</div>
                <div class="adm-row-sub" style="margin-top:4px;">${esc((ai.reasons || []).slice(0, 2).join("\uFF1B") || a.desc || "")}</div>
              </div>
            </div>
            <div class="adm-row-actions">
              <mdui-button variant="outlined" size="small" data-rpk-ins="${esc(a.id)}">\u6DF1\u5EA6\u6838\u9A8C</mdui-button>
              <mdui-button variant="filled" size="small" data-rpk-ok="${esc(a.id)}">\u6279\u51C6\u4E0A\u67B6</mdui-button>
              <mdui-button variant="tonal" size="small" data-rpk-rej="${esc(a.id)}">\u9A73\u56DE</mdui-button>
            </div>
          </div>`;
        }).join("");
        box.querySelectorAll(".rpk-open-user").forEach((el) => {
          if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid);
        });
        box.querySelectorAll("[data-rpk-ins]").forEach((b) => {
          b.onclick = () => openRpkInspect(b.dataset.rpkIns);
        });
        box.querySelectorAll("[data-rpk-ok]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u6279\u51C6 RPK \u5E94\u7528\u4E0A\u67B6", message: "\u786E\u8BA4\u5DF2\u6838\u9A8C\u5305\u4F53\u3001\u6743\u9650\u4E0E AI \u9884\u68C0\u62A5\u544A\uFF0C\u6279\u51C6\u516C\u5F00\u4E0A\u67B6\uFF1F" });
            if (!cf) return;
            const res = yield admFetch(`/api/admin/v1/rpk/pending/${encodeURIComponent(b.dataset.rpkOk)}/review`, {
              method: "POST",
              body: JSON.stringify({ decision: "approve" })
            });
            if (res.data && res.data.ok) {
              snack("\u5DF2\u6279\u51C6\u4E0A\u67B6\u5E76\u901A\u77E5\u521B\u4F5C\u8005");
              loadRpkGovernance();
            }
          });
        });
        box.querySelectorAll("[data-rpk-rej]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u9A73\u56DE RPK \u4E0A\u67B6\u7533\u8BF7", message: "\u9A73\u56DE\u7406\u7531\u5C06\u53D1\u9001\u81F3\u521B\u4F5C\u8005\u6D88\u606F\u4E2D\u5FC3\u3002", needReason: true, reasonLabel: "\u9A73\u56DE\u7406\u7531\uFF08\u4E0D\u5C11\u4E8E4\u5B57\uFF09" });
            if (!cf) return;
            const res = yield admFetch(`/api/admin/v1/rpk/pending/${encodeURIComponent(b.dataset.rpkRej)}/review`, {
              method: "POST",
              body: JSON.stringify({ decision: "reject", reason: cf.reason })
            });
            if (res.data && res.data.ok) {
              snack("\u5DF2\u9A73\u56DE\u5E76\u901A\u77E5\u521B\u4F5C\u8005");
              loadRpkGovernance();
            }
          });
        });
        return;
      }
      if (tab === "quarantine") {
        const r2 = yield admFetch("/api/admin/v1/ai/quarantine");
        const list2 = r2.data && r2.data.items || [];
        if (cntLine) cntLine.textContent = `\u5F53\u524D\u89C6\u56FE\uFF1AAI \u590D\u5BA1\u9694\u79BB\u533A\uFF0C\u5171 ${list2.length} \u6761\u8BB0\u5F55`;
        if (!list2.length) {
          box.innerHTML = `<div class="adm-empty">\u6682\u65E0 AI \u591A\u7248\u672C\u590D\u5BA1\u9694\u79BB\u9879</div>`;
          return;
        }
        box.innerHTML = list2.map((q2) => {
          const ai = q2.aiReview || {};
          const df = q2.diffSummary || {};
          const pendingAct = q2.status === "quarantined";
          return `
          <div class="adm-row-card">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <b>[${q2.kind === "rpk_new" ? "\u65B0RPK\u6781\u4E25AI\u62E6\u622A" : q2.kind === "rpk" ? "RPK\u66F4\u65B0" : "\u4E3B\u9898\u66F4\u65B0"}] ${esc(q2.itemName)}</b>
                ${_verdictChip(ai.verdict, ai.riskScore)}
                <span class="adm-mini-tag">${esc(q2.status === "quarantined" ? "\u5F85\u4EBA\u5DE5\u590D\u6838" : q2.status === "released" ? "\u5DF2\u4EBA\u5DE5\u653E\u884C" : "\u5DF2\u786E\u8BA4\u9A73\u56DE")}</span>
              </div>
              <div class="adm-row-sub">\u521B\u4F5C\u8005 <b class="adm-clickable rpk-open-user" data-uid="${esc(q2.ownerPublicId || "")}">${esc(q2.ownerNickname || "\u672A\u77E5\u7528\u6237")}</b>${q2.ownerPublicId ? ` (${esc(q2.ownerPublicId)})` : ""} \xB7 \u65F6\u95F4 ${esc(q2.createdAtText)} \xB7 \u53D8\u66F4\u6587\u4EF6 +${df.addedFilesCount || 0} / ~${df.modifiedFilesCount || 0} \xB7 \u65B0\u589E\u6743\u9650 ${(df.addedPermissions || []).join(",") || "\u65E0"}</div>
              <div class="adm-row-sub" style="margin-top:4px;color:#b91c1c;">AI \u62E6\u622A\u4F9D\u636E\uFF1A${esc((ai.reasons || []).join("\uFF1B") || ai.summary || "")}</div>
            </div>
            ${pendingAct ? `
              <div class="adm-row-actions">
                <mdui-button variant="filled" size="small" data-qr-rel="${esc(q2.quarantineId)}">\u64A4\u9500AI\u62E6\u622A\u5E76\u653E\u884C</mdui-button>
                <mdui-button variant="outlined" size="small" data-qr-rej="${esc(q2.quarantineId)}">\u7EF4\u6301\u9A73\u56DE</mdui-button>
              </div>` : ""}
          </div>`;
        }).join("");
        box.querySelectorAll(".rpk-open-user").forEach((el) => {
          if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid);
        });
        box.querySelectorAll("[data-qr-rel]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u4EBA\u5DE5\u89E3\u5C01\u653E\u884C\u66F4\u65B0", message: "\u786E\u8BA4\u64A4\u9500 AI \u62E6\u622A\u5E76\u5C06\u8BE5\u7248\u672C\u6B63\u5F0F\u4E0A\u7EBF\uFF1F", needReason: true, reasonLabel: "\u590D\u6838\u653E\u884C\u5907\u6CE8" });
            if (!cf) return;
            const res = yield admFetch(`/api/admin/v1/ai/quarantine/${encodeURIComponent(b.dataset.qrRel)}/resolve`, {
              method: "POST",
              body: JSON.stringify({ action: "release", note: cf.reason })
            });
            if (res.data && res.data.ok) {
              snack("\u5DF2\u4EBA\u5DE5\u653E\u884C\u8BE5\u66F4\u65B0\u5E76\u901A\u77E5\u521B\u4F5C\u8005");
              loadRpkGovernance();
            }
          });
        });
        box.querySelectorAll("[data-qr-rej]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u786E\u8BA4\u7EF4\u6301\u9A73\u56DE", message: "\u5C06\u5411\u521B\u4F5C\u8005\u53D1\u9001\u6700\u7EC8\u9A73\u56DE\u8BF4\u660E\u3002", needReason: true, reasonLabel: "\u9A73\u56DE\u8BF4\u660E" });
            if (!cf) return;
            const res = yield admFetch(`/api/admin/v1/ai/quarantine/${encodeURIComponent(b.dataset.qrRej)}/resolve`, {
              method: "POST",
              body: JSON.stringify({ action: "confirm_reject", note: cf.reason })
            });
            if (res.data && res.data.ok) {
              snack("\u5DF2\u7EF4\u6301\u9A73\u56DE");
              loadRpkGovernance();
            }
          });
        });
        return;
      }
      if (tab === "live") {
        const r2 = yield admFetch(`/api/admin/v1/rpk/list?q=${encodeURIComponent(q)}`);
        if (r2.data && r2.data.summary) renderRpkSummaryBar(r2.data.summary);
        const list2 = r2.data && r2.data.items || [];
        const sum = r2.data && r2.data.summary || {};
        if (cntLine) {
          cntLine.textContent = q ? `\u641C\u7D22\u300C${q}\u300D\u547D\u4E2D ${list2.length} \u6B3E\uFF08RPK \u5E94\u7528\u5E93\u5171 ${(_a = sum.totalApps) != null ? _a : list2.length} \u6B3E\uFF1A\u5728\u7EBF ${(_b = sum.publishedApps) != null ? _b : "-"} \xB7 \u5DF2\u4E0B\u67B6 ${(_c = sum.takedownApps) != null ? _c : 0}\uFF09` : `RPK \u5E94\u7528\u5E93\u603B\u8BA1 ${(_d = sum.totalApps) != null ? _d : list2.length} \u6B3E\uFF08\u5DF2\u4E0A\u67B6\u5728\u7EBF ${(_e = sum.publishedApps) != null ? _e : list2.length} \u6B3E \xB7 \u5DF2\u4E0B\u67B6 ${(_f = sum.takedownApps) != null ? _f : 0} \u6B3E\uFF09`;
        }
        if (!list2.length) {
          box.innerHTML = `<div class="adm-empty">\u6682\u65E0\u5DF2\u4E0A\u67B6 RPK \u5E94\u7528</div>`;
          return;
        }
        box.innerHTML = list2.map((a) => `
        <div class="adm-row-card">
          <div style="display:flex;gap:12px;align-items:center;flex:1;">
            <img src="${esc(a.iconUrl || "/assets/logo_128.png")}" style="width:44px;height:44px;border-radius:11px;object-fit:cover;" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <b>${esc(a.name)}</b>
                <span class="adm-mini-tag">v${esc(a.versionName)} (${esc(a.versionCode)})</span>
                <span class="adm-mini-tag">${(a.status || "published") === "published" ? "\u5728\u7EBF" : "\u5DF2\u4E0B\u67B6"}</span>
              </div>
              <div class="adm-row-sub">\u5305\u540D <code>${esc(a.packageName)}</code> \xB7 \u53D1\u5E03\u8005 <b class="adm-clickable rpk-open-user" data-uid="${esc(a.ownerPublicId || "")}">${esc(a.ownerNickname || a.author || "\u521B\u4F5C\u8005")}</b>${a.workAuthor && a.workAuthor !== (a.ownerNickname || "") ? ` \xB7 \u4F5C\u54C1\u4F5C\u8005 ${esc(a.workAuthor)}` : ""} \xB7 \u5386\u53F2\u7248\u672C ${(a.versions || []).length} \u4E2A \xB7 \u66F4\u65B0 ${esc(a.updatedAtText)}</div>
            </div>
          </div>
          <div class="adm-row-actions">
            <mdui-button variant="outlined" size="small" data-rpk-ins="${esc(a.id)}">\u67E5\u770B\u8BE6\u60C5</mdui-button>
            ${(a.status || "published") === "published" ? `<mdui-button variant="tonal" size="small" data-rpk-td="${esc(a.id)}">\u4E0B\u67B6</mdui-button>` : `<mdui-button variant="filled" size="small" data-rpk-res="${esc(a.id)}">\u6062\u590D\u4E0A\u67B6</mdui-button>`}
          </div>
        </div>`).join("");
        box.querySelectorAll(".rpk-open-user").forEach((el) => {
          if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid);
        });
        box.querySelectorAll("[data-rpk-ins]").forEach((b) => {
          b.onclick = () => openRpkInspect(b.dataset.rpkIns);
        });
        box.querySelectorAll("[data-rpk-td]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const cf = yield confirmDanger({ title: "\u4E0B\u67B6 RPK \u5E94\u7528", message: "\u4E0B\u67B6\u7406\u7531\u5C06\u53D1\u9001\u81F3\u521B\u4F5C\u8005\u6D88\u606F\u4E2D\u5FC3\u3002", needReason: true, reasonLabel: "\u4E0B\u67B6\u7406\u7531" });
            if (!cf) return;
            const res = yield admFetch(`/api/admin/v1/rpk/${encodeURIComponent(b.dataset.rpkTd)}/takedown`, {
              method: "POST",
              body: JSON.stringify({ reason: cf.reason })
            });
            if (res.data && res.data.ok) {
              snack("\u5DF2\u4E0B\u67B6");
              loadRpkGovernance();
            }
          });
        });
        box.querySelectorAll("[data-rpk-res]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const res = yield admFetch(`/api/admin/v1/rpk/${encodeURIComponent(b.dataset.rpkRes)}/restore`, { method: "POST" });
            if (res.data && res.data.ok) {
              snack("\u5DF2\u6062\u590D\u4E0A\u67B6");
              loadRpkGovernance();
            }
          });
        });
        return;
      }
      const r = yield admFetch("/api/admin/v1/ai/traces");
      const list = r.data && r.data.traces || [];
      if (cntLine) cntLine.textContent = `\u5F53\u524D\u89C6\u56FE\uFF1AAI \u5BA1\u67E5\u8F68\u8FF9\uFF0C\u5171 ${list.length} \u6761\u8BB0\u5F55`;
      if (!list.length) {
        box.innerHTML = `<div class="adm-empty">\u6682\u65E0 AI \u5BA1\u67E5\u8F68\u8FF9\u8BB0\u5F55</div>`;
        return;
      }
      box.innerHTML = list.map((tr) => `
      <div class="adm-row-card">
        <div style="flex:1;min-width:0;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <b>${esc(tr.itemName || tr.itemId)}</b>
            <span class="adm-mini-tag">${esc(tr.scene)}</span>
            ${_verdictChip(tr.verdict, tr.riskScore)}
            ${tr.rolledBack ? '<span class="adm-mini-tag" style="background:#fee2e2;color:#b91c1c;">\u5DF2\u4EBA\u5DE5\u56DE\u6EDA</span>' : ""}
          </div>
          <div class="adm-row-sub">${tr.ownerNickname ? `\u521B\u4F5C\u8005 <b class="adm-clickable rpk-open-user" data-uid="${esc(tr.ownerPublicId || "")}">${esc(tr.ownerNickname)}</b>${tr.ownerPublicId ? ` (${esc(tr.ownerPublicId)})` : ""} \xB7 ` : ""}${esc(tr.tsText)} \xB7 \u6A21\u578B <code>${esc(tr.model || "-")}</code> \xB7 \u5EF6\u8FDF ${tr.latencyMs || 0}ms \xB7 \u52A8\u4F5C ${esc(tr.actionTaken || "")}${tr.toVersion ? ` \xB7 ${esc(tr.fromVersion || "")} \u2192 ${esc(tr.toVersion)}` : ""}</div>
          <div class="adm-row-sub" style="margin-top:4px;">${esc((tr.reasons || []).join("\uFF1B") || tr.summary || "")}</div>
        </div>
        ${tr.canRollback && !tr.rolledBack ? `
          <div class="adm-row-actions">
            <mdui-button variant="outlined" size="small" data-tr-rb="${esc(tr.traceId)}">\u64A4\u56DEAI\u653E\u884C\u5E76\u56DE\u6EDA</mdui-button>
          </div>` : ""}
      </div>`).join("");
      box.querySelectorAll(".rpk-open-user").forEach((el) => {
        if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid);
      });
      box.querySelectorAll("[data-tr-rb]").forEach((b) => {
        b.onclick = () => __async(null, null, function* () {
          const cf = yield confirmDanger({ title: "\u64A4\u56DE AI \u81EA\u52A8\u653E\u884C\u5E76\u56DE\u6EDA", message: "\u5C06\u6062\u590D\u8BE5\u4F5C\u54C1\u81F3\u66F4\u65B0\u524D\u7684\u4E0A\u4E00\u4E2A\u5B89\u5168\u7248\u672C\u5E76\u901A\u77E5\u521B\u4F5C\u8005\u3002", needReason: true, reasonLabel: "\u64A4\u56DE\u56DE\u6EDA\u7406\u7531" });
          if (!cf) return;
          const res = yield admFetch(`/api/admin/v1/ai/traces/${encodeURIComponent(b.dataset.trRb)}/rollback`, {
            method: "POST",
            body: JSON.stringify({ reason: cf.reason })
          });
          if (res.data && res.data.ok) {
            snack("\u5DF2\u64A4\u56DE AI \u653E\u884C\u5E76\u56DE\u6EDA\u81F3\u4E0A\u4E00\u5B89\u5168\u7248\u672C");
            loadRpkGovernance();
          }
        });
      });
    });
  }
  function bootAuthenticated() {
    return __async(this, null, function* () {
      const r = yield admFetch("/api/admin/v1/me", {}, false);
      if (r.data && r.data.ok) {
        state.admin = r.data.admin;
        state.perms = r.data.permissions || {};
        state.session = r.data.session || {};
        showShell();
        return true;
      }
      clearSession();
      showGate();
      return false;
    });
  }
  let _govKind = "reports";
  let _govStatus = "pending";
  let _activeRepId = "";
  let _activeAplId = "";
  function loadGovernance() {
    return __async(this, null, function* () {
      const box = $("gov-list");
      if (!box) return;
      box.innerHTML = `<div class="adm-hint-line">\u52A0\u8F7D\u6CBB\u7406\u961F\u5217\u4E2D...</div>`;
      if (_govKind === "reports") {
        const r = yield admFetch(`/api/admin/v1/work-reports?status=${encodeURIComponent(_govStatus)}`);
        const arr = r.data && r.data.reports || [];
        if (!arr.length) {
          box.innerHTML = `<div class="adm-hint-line">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u4F5C\u54C1\u4E3E\u62A5\u8BB0\u5F55</div>`;
          return;
        }
        box.innerHTML = arr.map((rep) => {
          const ai = rep.aiPrecheck || {};
          const malCnt = Number(rep.reporterCredit && rep.reporterCredit.maliciousCount || rep.reporterMaliciousHistory || 0);
          const evHtml = (rep.evidenceUrls || []).length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${rep.evidenceUrls.map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" style="width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;" /></a>`).join("")}</div>` : "";
          return `
          <div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill ${rep.itemType === "rpk" ? "info" : "warn"}">${rep.itemType === "rpk" ? "RPK \u5E94\u7528" : "\u4E3B\u9898\u4F5C\u54C1"}</span>
                <b>${esc(rep.itemName)}</b>
                <span class="adm-pill">${esc(rep.itemId)}</span>
                <span class="adm-pill ${rep.status === "pending" ? "warn" : rep.status === "malicious" ? "danger" : "ok"}">${esc(rep.verdictLabel || (rep.status === "pending" ? "\u5F85\u4EBA\u5DE5\u5224\u51B3" : rep.status))}</span>
              </div>
              <div class="adm-row-meta">
                \u4E3E\u62A5\u5355 ${esc(rep.id)} \xB7 ${esc(rep.createdAtText)} \xB7 \u6765\u6E90 ${rep.source === "watch" ? "\u624B\u8868\u7AEF" : "\u7F51\u9875\u7AEF"} \xB7 \u4E3E\u62A5\u4EBA <b>${esc(rep.reporterName)}</b>\uFF08\u5386\u53F2\u6076\u610F\u4E3E\u62A5 ${malCnt} \u6B21\uFF09 \xB7 \u4F5C\u8005 <b>${esc(rep.authorName)}</b>
              </div>
              <div class="adm-app-answers" style="margin-top:8px;">
                <div><b>\u4E3E\u62A5\u7406\u7531\uFF1A</b>${esc((rep.reasonLabels || []).join(" / "))}${rep.customReason ? ` \xB7 \u81EA\u5B9A\u4E49\uFF1A${esc(rep.customReason)}` : ""}</div>
                <div><b>\u8BE6\u7EC6\u8BF4\u660E\uFF1A</b>${esc(rep.detail || "\u65E0")}</div>
                <div style="margin-top:4px;padding:6px 10px;border-radius:8px;background:${ai.suspectedMalicious ? "#FEF2F2" : "rgba(var(--mdui-color-surface-container),0.8)"};">
                  <b>Tovi AI \u9884\u5BA1\uFF1A</b>\u4F18\u5148\u7EA7 ${esc(ai.priority || "medium")}${ai.suspectedMalicious ? " \xB7 \u26A0\uFE0F \u7591\u4F3C\u6076\u610F\u4E3E\u62A5/\u5012\u6253\u4E00\u8019" : ""} \xB7 ${esc(ai.summary || "")} ${ai.analysis ? `\uFF08${esc(ai.analysis)}\uFF09` : ""}
                </div>
                ${rep.verdictNote ? `<div style="margin-top:4px;"><b>\u5224\u51B3\u7ED3\u8BBA\uFF08${esc(rep.reviewedByName)}\uFF09\uFF1A</b>${esc(rep.punishmentSummary || "")} \xB7 ${esc(rep.verdictNote)}</div>` : ""}
              </div>
              ${evHtml}
            </div>
            <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
              ${rep.status === "pending" ? `<mdui-button variant="filled" size="small" data-rep-adj="${esc(rep.id)}">\u4EBA\u5DE5\u5224\u51B3</mdui-button>` : ""}
              <mdui-button variant="outlined" size="small" data-rep-ai="${esc(rep.id)}">AI \u8F85\u52A9\u88C1\u51B3</mdui-button>
            </div>
          </div>
        `;
        }).join("");
        const byId = {};
        arr.forEach((x) => {
          byId[x.id] = x;
        });
        box.querySelectorAll("[data-rep-adj]").forEach((b) => {
          b.onclick = () => openReportAdjudicateModal(byId[b.dataset.repAdj]);
        });
        box.querySelectorAll("[data-rep-ai]").forEach((b) => {
          b.onclick = () => {
            const rp = byId[b.dataset.repAi];
            if (!rp) return;
            openAiAssist(
              "report_arbitration",
              `\u4E3E\u62A5\u5355:${rp.id} \u4F5C\u54C1:${rp.itemName}(${rp.itemId}, ${rp.itemType}) \u4E3E\u62A5\u4EBA:${rp.reporterName}(\u5386\u53F2\u6076\u610F${rp.reporterCredit && rp.reporterCredit.maliciousCount || 0}\u6B21) \u4F5C\u8005:${rp.authorName} \u7406\u7531:${(rp.reasonLabels || []).join("/")} ${rp.customReason || ""} \u8BE6\u60C5:${rp.detail || ""}`,
              `\u8BF7\u5E2E\u6211\u6DF1\u5EA6\u5206\u6790\u4E3E\u62A5\u5355 ${rp.id}\uFF08\u4F5C\u54C1\u300C${rp.itemName}\u300D\uFF09\uFF1A\u8BC4\u4F30\u662F\u5426\u6210\u7ACB\u6216\u6D89\u5ACC\u6076\u610F\u4E3E\u62A5\uFF0C\u5E76\u7ED9\u51FA\u63A8\u8350\u88C1\u51B3\u9009\u9879\u548C\u89C4\u8303\u5224\u51B3\u8BF4\u660E\u8349\u7A3F\u3002`
            );
          };
        });
      } else if (_govKind === "sanctions") {
        const onlyAct = _govStatus === "pending" ? "1" : "0";
        const r = yield admFetch(`/api/admin/v1/sanctions?active=${onlyAct}`);
        const sus = r.data && r.data.suspensions || [];
        const ubs = r.data && r.data.uploadBans || [];
        let html = `<div class="adm-det-sec-title">\u8D26\u53F7\u6682\u505C\u4E0E\u7533\u8BC9 (${sus.length})</div>`;
        if (!sus.length) {
          html += `<div class="adm-hint-line">\u6682\u65E0\u8D26\u53F7\u6682\u505C\u8BB0\u5F55</div>`;
        } else {
          html += sus.map((s) => {
            const ap = s.appeal;
            const apHtml = ap ? `<div class="adm-app-answers" style="margin-top:6px;">
            <div><b>\u7528\u6237\u7533\u8BC9 (${esc(ap.status)} \xB7 ${esc(ap.submittedAtText || "")})\uFF1A</b>${esc(ap.explanation)}</div>
            ${ap.contact ? `<div><b>\u8054\u7CFB\u65B9\u5F0F\uFF1A</b>${esc(ap.contact)}</div>` : ""}
            ${ap.reviewNote ? `<div><b>\u590D\u6838\u7ED3\u679C\uFF1A</b>${esc(ap.reviewNote)}</div>` : ""}
          </div>` : "";
            return `<div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill ${s.active ? "danger" : "ok"}">${s.active ? "\u751F\u6548\u4E2D" : "\u5DF2\u89E3\u9664"}</span>
                <b>${esc(s.nickname || s.publicId)}</b>
                <span class="adm-pill">${esc(s.sanctionId)}</span>
                <span class="adm-pill warn">${esc(s.expiresAtText)}</span>
              </div>
              <div class="adm-row-meta">\u653F\u7B56\uFF1A${esc(s.policyLabel)} \xB7 \u9501\u5B9A\u8BBE\u5907\u6570 ${(s.deviceIds || []).length} \xB7 \u9501\u5B9A\u4EE4\u724C\u6570 ${(s.tokens || []).length} \xB7 ${esc(s.createdAtText)}</div>
              <div style="font-size:13px;margin-top:4px;">\u539F\u56E0\uFF1A${esc(s.reason)}</div>
              ${apHtml}
            </div>
            <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
              ${s.active ? `<mdui-button variant="outlined" size="small" data-lift-sus="${esc(s.sanctionId)}">\u89E3\u9664\u6682\u505C</mdui-button>` : ""}
              ${s.active && ap && ap.status === "pending" ? `<mdui-button variant="filled" size="small" data-sap-act="approve" data-sap-id="${esc(s.sanctionId)}">\u901A\u8FC7\u7533\u8BC9\u5E76\u6062\u590D</mdui-button><mdui-button variant="text" size="small" data-sap-act="reject" data-sap-id="${esc(s.sanctionId)}" style="color:#DC2626;">\u9A73\u56DE\u7533\u8BC9</mdui-button>` : ""}
            </div>
          </div>`;
          }).join("");
        }
        html += `<div class="adm-det-sec-title" style="margin-top:14px;">\u4E0A\u4F20\u63A5\u53E3\u5C01\u7981 (${ubs.length})</div>`;
        if (!ubs.length) {
          html += `<div class="adm-hint-line">\u6682\u65E0\u4E0A\u4F20\u63A5\u53E3\u5C01\u7981\u8BB0\u5F55</div>`;
        } else {
          html += ubs.map((u) => `<div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill ${u.active ? "danger" : "ok"}">${u.active ? "\u5C01\u7981\u4E2D" : "\u5DF2\u89E3\u9664"}</span>
              <b>${esc(u.nickname || u.publicId)}</b>
              <span class="adm-pill warn">${u.isPermanent ? "\u6C38\u4E45\u5C01\u7981\u4E0A\u4F20" : `${u.hours}h \xB7 \u81F3 ${esc(u.expiresAtText)}`}</span>
            </div>
            <div class="adm-row-meta">${esc(u.banId)} \xB7 \u64CD\u4F5C\u8005 ${esc(u.adminName)} \xB7 ${esc(u.createdAtText)}</div>
            <div style="font-size:13px;margin-top:4px;">\u539F\u56E0\uFF1A${esc(u.reason)}</div>
          </div>
          <div class="adm-row-ops">${u.active ? `<mdui-button variant="outlined" size="small" data-lift-ub="${esc(u.banId)}">\u89E3\u9664\u5C01\u7981</mdui-button>` : ""}</div>
        </div>`).join("");
        }
        box.innerHTML = html;
        box.querySelectorAll("[data-lift-sus]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            if (b.loading) return;
            b.loading = true;
            try {
              const rr = yield admFetch("/api/admin/v1/sanctions/lift-suspension", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sanctionId: b.dataset.liftSus })
              });
              snack(rr.data && (rr.data.message || rr.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
              loadGovernance();
            } catch (e) {
              snack("\u8BF7\u6C42\u5931\u8D25\uFF1A" + (e && e.message ? e.message : "\u7F51\u7EDC\u5F02\u5E38"));
            } finally {
              b.loading = false;
            }
          });
        });
        box.querySelectorAll("[data-sap-act]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const act = b.dataset.sapAct;
            const sid = b.dataset.sapId;
            const resConf = yield askConfirm({
              title: act === "approve" ? "\u901A\u8FC7\u8D26\u53F7\u6682\u505C\u7533\u8BC9\u5E76\u6062\u590D\u8BBF\u95EE" : "\u9A73\u56DE\u8D26\u53F7\u6682\u505C\u7533\u8BC9",
              body: act === "approve" ? `\u786E\u8BA4\u901A\u8FC7\u7533\u8BC9\u5355 ${sid} \u5E76\u7ACB\u5373\u6062\u590D\u8BE5\u8D26\u53F7\u53CA\u5173\u8054\u8BBE\u5907\u7684\u8BBF\u95EE\u6743\u9650\uFF1F` : `\u786E\u8BA4\u9A73\u56DE\u7533\u8BC9\u5355 ${sid} \u5E76\u7EF4\u6301\u8D26\u53F7\u6682\u505C\u51B3\u5B9A\uFF1F`,
              needReason: true
            });
            if (!resConf || !resConf.ok) return;
            const rr = yield admFetch(`/api/admin/v1/sanctions/appeal/${encodeURIComponent(sid)}/review`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: act, note: resConf.reason || "" })
            });
            snack(rr.data && (rr.data.message || rr.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
            loadGovernance();
          });
        });
        box.querySelectorAll("[data-lift-ub]").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            if (b.loading) return;
            b.loading = true;
            try {
              const rr = yield admFetch("/api/admin/v1/sanctions/lift-upload-ban", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ banId: b.dataset.liftUb })
              });
              snack(rr.data && (rr.data.message || rr.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
              loadGovernance();
            } catch (e) {
              snack("\u8BF7\u6C42\u5931\u8D25\uFF1A" + (e && e.message ? e.message : "\u7F51\u7EDC\u5F02\u5E38"));
            } finally {
              b.loading = false;
            }
          });
        });
      } else if (_govKind === "imgmod") {
        const stf = _govStatus === "pending" ? "pending_review" : "";
        const r = yield admFetch(`/api/admin/v1/image-moderation?status=${encodeURIComponent(stf)}`);
        const rows = r.data && r.data.records || [];
        if (!rows.length) {
          box.innerHTML = `<div class="adm-hint-line">\u6682\u65E0\u89C6\u89C9 AI \u5BA1\u56FE\u62E6\u622A\u6216\u5F85\u590D\u5BA1\u8BB0\u5F55</div>`;
          return;
        }
        box.innerHTML = rows.map((m) => `<div class="adm-row-card">
        <div class="adm-row-main">
          <div class="adm-row-title">
            <span class="adm-pill ${m.verdict === "BLOCK" ? "danger" : "warn"}">${m.verdict === "BLOCK" ? "AI \u5DF2\u62E6\u622A" : "\u8F6C\u4EBA\u5DE5\u590D\u5BA1"}</span>
            <span class="adm-pill info">${esc(m.scene)}</span>
            <b>${esc(m.category)} (\u98CE\u9669 ${m.riskScore || 0})</b>
            <span class="adm-row-meta">${esc(m.tsText)}</span>
          </div>
          <div style="font-size:13px;margin-top:4px;">${esc(m.reason)}</div>
          ${m.imageUrl ? `<div style="margin-top:6px;"><a href="${esc(m.imageUrl)}" target="_blank" style="font-size:12px;">\u67E5\u770B\u56FE\u7247\u94FE\u63A5</a></div>` : ""}
        </div>
      </div>`).join("");
      } else {
        const r = yield admFetch(`/api/admin/v1/work-appeals?status=${encodeURIComponent(_govStatus)}`);
        const arr = r.data && r.data.appeals || [];
        if (!arr.length) {
          box.innerHTML = `<div class="adm-hint-line">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u4F5C\u8005\u7533\u8BC9\u8BB0\u5F55</div>`;
          return;
        }
        box.innerHTML = arr.map((ap) => {
          const evHtml = (ap.evidenceUrls || []).length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${ap.evidenceUrls.map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" style="width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;" /></a>`).join("")}</div>` : "";
          return `
          <div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill info">${esc(ap.categoryLabel || ap.category)}</span>
                <b>${esc(ap.itemName)}</b>
                <span class="adm-pill">${esc(ap.itemId)}</span>
                <span class="adm-pill ${ap.status === "pending" ? "warn" : ap.status === "approved" ? "ok" : "danger"}">${esc(ap.status === "pending" ? "\u5F85\u590D\u6838" : ap.status === "approved" ? "\u7533\u8BC9\u901A\u8FC7\u5DF2\u6062\u590D" : "\u7533\u8BC9\u5DF2\u9A73\u56DE")}</span>
              </div>
              <div class="adm-row-meta">\u7533\u8BC9\u5355 ${esc(ap.id)} \xB7 ${esc(ap.createdAtText)} \xB7 \u7533\u8BC9\u4F5C\u8005 <b>${esc(ap.authorName)}</b>${ap.originalReporterName ? ` \xB7 \u539F\u4E3E\u62A5\u4EBA ${esc(ap.originalReporterName)}` : ""}${ap.contactQq ? ` \xB7 QQ ${esc(ap.contactQq)}` : ""}</div>
              <div class="adm-app-answers" style="margin-top:8px;">
                <div><b>\u7533\u8BC9\u53CD\u9A73\uFF1A</b>${esc(ap.rebuttal)}</div>
                <div><b>\u539F\u521B/\u6765\u6E90\u8BC1\u660E\uFF1A</b>${esc(ap.evidenceSummary)}</div>
                <div><b>\u6574\u6539/\u6838\u9A8C\u8BF4\u660E\uFF1A</b>${esc(ap.fixStatement)}</div>
                ${ap.reviewNote ? `<div style="margin-top:4px;"><b>\u590D\u6838\u88C1\u51B3\uFF08${esc(ap.reviewedByName)}\uFF09\uFF1A</b>${esc(ap.reviewNote)}</div>` : ""}
              </div>
              ${evHtml}
            </div>
            <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
              ${ap.status === "pending" ? `<mdui-button variant="filled" size="small" data-apl-rev="${esc(ap.id)}">\u590D\u6838\u88C1\u51B3</mdui-button>` : ""}
              <mdui-button variant="outlined" size="small" data-apl-ai="${esc(ap.id)}">AI \u590D\u6838\u5EFA\u8BAE</mdui-button>
            </div>
          </div>
        `;
        }).join("");
        const byId = {};
        arr.forEach((x) => {
          byId[x.id] = x;
        });
        box.querySelectorAll("[data-apl-rev]").forEach((b) => {
          b.onclick = () => openAppealReviewModal(byId[b.dataset.aplRev]);
        });
        box.querySelectorAll("[data-apl-ai]").forEach((b) => {
          b.onclick = () => {
            const ap = byId[b.dataset.aplAi];
            if (!ap) return;
            openAiAssist(
              "report_arbitration",
              `\u7533\u8BC9\u5355:${ap.id} \u4F5C\u54C1:${ap.itemName}(${ap.itemId}) \u7533\u8BC9\u4F5C\u8005:${ap.authorName} \u539F\u4E3E\u62A5\u4EBA:${ap.originalReporterName || "\u65E0"} \u53CD\u9A73:${ap.rebuttal} \u8BC1\u660E:${ap.evidenceSummary} \u6574\u6539:${ap.fixStatement}`,
              `\u8BF7\u5E2E\u6211\u590D\u6838\u4F5C\u8005\u7533\u8BC9\u5355 ${ap.id}\uFF08\u4F5C\u54C1\u300C${ap.itemName}\u300D\uFF09\uFF1A\u8BC4\u4F30\u4F5C\u8005\u4E3E\u8BC1\u662F\u5426\u5145\u5206\u3001\u662F\u5426\u5E94\u6062\u590D\u4E0A\u67B6\uFF0C\u4EE5\u53CA\u662F\u5426\u9700\u8981\u53CD\u67E5\u8FFD\u7F5A\u539F\u4E3E\u62A5\u4EBA\u3002`
            );
          };
        });
      }
    });
  }
  function openReportAdjudicateModal(rep) {
    if (!rep) return;
    _activeRepId = rep.id;
    $("radj-summary").textContent = `\u4E3E\u62A5\u5355 ${rep.id} \xB7 \u4F5C\u54C1\u300C${rep.itemName}\u300D(${rep.itemId}) \xB7 \u4E3E\u62A5\u4EBA ${rep.reporterName} \xB7 \u4F5C\u8005 ${rep.authorName}`;
    $("radj-verdict").value = "uphold_takedown";
    $("radj-note").value = "";
    syncRadjBoxes();
    $("dlg-report-adjudicate").open = true;
  }
  function syncRadjBoxes() {
    const v = $("radj-verdict") && $("radj-verdict").value || "uphold_takedown";
    if ($("radj-author-box")) $("radj-author-box").classList.toggle("hidden", v !== "uphold_punish");
    if ($("radj-malicious-box")) $("radj-malicious-box").classList.toggle("hidden", v !== "malicious_punish");
  }
  function openAppealReviewModal(ap) {
    if (!ap) return;
    _activeAplId = ap.id;
    $("aplr-summary").textContent = `\u7533\u8BC9\u5355 ${ap.id} \xB7 \u4F5C\u54C1\u300C${ap.itemName}\u300D(${ap.itemId}) \xB7 \u4F5C\u8005 ${ap.authorName}${ap.originalReporterName ? ` \xB7 \u539F\u4E3E\u62A5\u4EBA ${ap.originalReporterName}` : ""}`;
    $("aplr-decision").value = "approve_restore";
    $("aplr-note").value = "";
    if ($("aplr-counter-on")) $("aplr-counter-on").checked = false;
    if ($("aplr-counter-box")) $("aplr-counter-box").classList.toggle("hidden", !ap.originalReporterToken);
    $("dlg-appeal-review").open = true;
  }
  let _sanctionTargetUser = null;
  function openSuspendAccountModal(u) {
    _sanctionTargetUser = u;
    if ($("sus-target-info")) $("sus-target-info").textContent = `\u76EE\u6807\u8D26\u53F7\uFF1A${u.nickname} (${u.publicId}) \xB7 \u673A\u578B ${u.model || "-"} \xB7 \u8BBE\u5907 ${u.deviceIdMasked || "-"}`;
    if ($("sus-hours")) $("sus-hours").value = "0";
    if ($("sus-reason")) $("sus-reason").value = "";
    if ($("sus-allow-export")) $("sus-allow-export").checked = true;
    $("dlg-suspend-account").open = true;
  }
  function openUploadBanModal(u) {
    _sanctionTargetUser = u;
    if ($("ub-target-info")) $("ub-target-info").textContent = `\u76EE\u6807\u4F5C\u8005\uFF1A${u.nickname} (${u.publicId}) \xB7 \u5F53\u524D\u4F5C\u54C1\u6570 ${u.worksCount || 0}`;
    if ($("ub-hours")) $("ub-hours").value = "24";
    if ($("ub-perm")) $("ub-perm").checked = false;
    if ($("ub-reason")) $("ub-reason").value = "";
    $("dlg-upload-ban").open = true;
  }
  function bindGovernanceEvents() {
    if ($("dlg-sus-cancel")) $("dlg-sus-cancel").onclick = () => {
      $("dlg-suspend-account").open = false;
    };
    if ($("dlg-sus-confirm")) {
      $("dlg-sus-confirm").onclick = () => __async(null, null, function* () {
        if (!_sanctionTargetUser) return;
        const btn = $("dlg-sus-confirm");
        if (btn.loading) return;
        const reason = String($("sus-reason") && $("sus-reason").value || "").trim();
        if (reason.length < 4) {
          snack("\u8BF7\u586B\u5199\u4E0D\u5C11\u4E8E 4 \u5B57\u7684\u8FDD\u89C4\u539F\u56E0");
          return;
        }
        const hrs = Math.max(0, parseInt($("sus-hours") && $("sus-hours").value || "0", 10) || 0);
        btn.loading = true;
        try {
          const r = yield admFetch("/api/admin/v1/sanctions/suspend", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ref: _sanctionTargetUser.publicId,
              policyCategory: $("sus-policy") && $("sus-policy").value || "custom",
              hours: hrs,
              allowDataExport: Boolean($("sus-allow-export") && $("sus-allow-export").checked),
              reason
            })
          });
          snack(r.data && (r.data.message || r.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
          if (r.data && r.data.ok) {
            $("dlg-suspend-account").open = false;
            openAdminUserDetail(_sanctionTargetUser.publicId);
          }
        } catch (e) {
          snack("\u6682\u505C\u8D26\u53F7\u5931\u8D25\uFF1A" + (e && e.message ? e.message : "\u7F51\u7EDC\u5F02\u5E38"));
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("dlg-ub-cancel")) $("dlg-ub-cancel").onclick = () => {
      $("dlg-upload-ban").open = false;
    };
    if ($("dlg-ub-confirm")) {
      $("dlg-ub-confirm").onclick = () => __async(null, null, function* () {
        if (!_sanctionTargetUser) return;
        const btn = $("dlg-ub-confirm");
        if (btn.loading) return;
        const reason = String($("ub-reason") && $("ub-reason").value || "").trim();
        if (reason.length < 4) {
          snack("\u8BF7\u586B\u5199\u4E0D\u5C11\u4E8E 4 \u5B57\u7684\u5C01\u7981\u539F\u56E0");
          return;
        }
        const perm = Boolean($("ub-perm") && $("ub-perm").checked);
        const hrs = parseInt($("ub-hours") && $("ub-hours").value || "0", 10) || 0;
        btn.loading = true;
        try {
          const r = yield admFetch("/api/admin/v1/sanctions/upload-ban", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ref: _sanctionTargetUser.publicId, hours: hrs, permanent: perm || hrs <= 0 || hrs > 144, reason })
          });
          snack(r.data && (r.data.message || r.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
          if (r.data && r.data.ok) {
            $("dlg-upload-ban").open = false;
            openAdminUserDetail(_sanctionTargetUser.publicId);
          }
        } catch (e) {
          snack("\u5C01\u7981\u4E0A\u4F20\u63A5\u53E3\u5931\u8D25\uFF1A" + (e && e.message ? e.message : "\u7F51\u7EDC\u5F02\u5E38"));
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("gov-refresh-btn")) $("gov-refresh-btn").onclick = loadGovernance;
    if ($("gov-kind-tabs")) $("gov-kind-tabs").addEventListener("change", () => {
      _govKind = $("gov-kind-tabs").value || "reports";
      loadGovernance();
    });
    if ($("gov-status-tabs")) $("gov-status-tabs").addEventListener("change", () => {
      const v = $("gov-status-tabs").value || "";
      _govStatus = v === "all" ? "" : v;
      loadGovernance();
    });
    if ($("radj-verdict")) $("radj-verdict").addEventListener("change", syncRadjBoxes);
    if ($("dlg-radj-cancel")) $("dlg-radj-cancel").onclick = () => {
      $("dlg-report-adjudicate").open = false;
    };
    if ($("dlg-radj-confirm")) {
      $("dlg-radj-confirm").onclick = () => __async(null, null, function* () {
        const verdict = $("radj-verdict").value || "uphold_takedown";
        const note = ($("radj-note").value || "").trim();
        if (note.length < 4) {
          snack("\u8BF7\u586B\u5199\u660E\u786E\u7684\u5224\u51B3\u7406\u7531\uFF08\u4E0D\u5C11\u4E8E 4 \u5B57\uFF09");
          return;
        }
        const r = yield admFetch(`/api/admin/v1/work-reports/${encodeURIComponent(_activeRepId)}/adjudicate`, {
          method: "POST",
          body: JSON.stringify({
            verdict,
            note,
            authorMuteHours: Number($("radj-author-mute").value || 0),
            authorWarn: Boolean($("radj-author-warn").checked),
            reporterWarn: Boolean($("radj-rep-warn").checked),
            reporterMuteHours: Number($("radj-rep-mute").value || 0),
            reporterBanDays: Number($("radj-rep-ban").value || 0),
            reporterRecordCredit: Boolean($("radj-rep-credit").checked)
          })
        });
        snack(r.data && (r.data.message || r.data.error) || "\u5224\u51B3\u5B8C\u6210");
        if (r.data && r.data.ok) {
          $("dlg-report-adjudicate").open = false;
          loadGovernance();
        }
      });
    }
    if ($("dlg-aplr-cancel")) $("dlg-aplr-cancel").onclick = () => {
      $("dlg-appeal-review").open = false;
    };
    if ($("dlg-aplr-confirm")) {
      $("dlg-aplr-confirm").onclick = () => __async(null, null, function* () {
        const decision = $("aplr-decision").value || "approve_restore";
        const note = ($("aplr-note").value || "").trim();
        if (note.length < 4) {
          snack("\u8BF7\u586B\u5199\u590D\u6838\u88C1\u51B3\u8BF4\u660E\uFF08\u4E0D\u5C11\u4E8E 4 \u5B57\uFF09");
          return;
        }
        const r = yield admFetch(`/api/admin/v1/work-appeals/${encodeURIComponent(_activeAplId)}/review`, {
          method: "POST",
          body: JSON.stringify({
            decision,
            note,
            counterPunishReporter: decision === "approve_restore" && $("aplr-counter-on") && $("aplr-counter-on").checked ? {
              enabled: true,
              muteHours: Number($("aplr-counter-mute").value || 24),
              banDays: Number($("aplr-counter-ban").value || 30),
              reason: note
            } : null
          })
        });
        snack(r.data && (r.data.message || r.data.error) || "\u590D\u6838\u5B8C\u6210");
        if (r.data && r.data.ok) {
          $("dlg-appeal-review").open = false;
          loadGovernance();
        }
      });
    }
  }
  function loadCreditsGovernance() {
    return __async(this, null, function* () {
      if (!state.admin || state.admin.role !== "super_admin") return;
      const r = yield admFetch("/api/admin/v1/credits/overview");
      if (!r.data || !r.data.ok) {
        snack(r.data && r.data.error || "\u52A0\u8F7D Credit \u6570\u636E\u5931\u8D25");
        return;
      }
      const ov = r.data.overview || {};
      const kpi = $("cred-kpi-grid");
      if (kpi) {
        kpi.innerHTML = [
          ["\u603B\u53D1\u884C\u91CF", `${Number(ov.totalIssued || 0)} Credit`, `\u5F00\u6237 ${Number(ov.totalAccounts || 0)} \u4EBA`],
          ["\u5F53\u524D\u6D41\u901A\u91CF", `${Number(ov.totalCirculating || 0)} Credit`, `\u7D2F\u8BA1\u5151\u6362 ${Number(ov.totalPurchases || 0)} \u7B14`],
          ["\u5E73\u53F0\u7EDF\u7B79\u7559\u5B58", `${Number(ov.totalBurned || 0)} Credit`, "25%~30% \u751F\u6001\u670D\u52A1\u62BD\u6210\u7559\u5B58"],
          ["\u7B7E\u5230 / \u6D3B\u52A8\u53D1\u653E", `${Number(ov.totalCheckinIssued || 0)} / ${Number(ov.totalEventIssued || 0)}`, `\u521B\u4F5C\u8005\u6FC0\u52B1 ${Number(ov.totalCreatorIncentive || 0)}`]
        ].map(([l, v, s]) => `
        <div class="adm-kpi-card">
          <div class="adm-kpi-label">${esc(l)}</div>
          <div class="adm-kpi-val">${esc(v)}</div>
          <div class="adm-kpi-sub">${esc(s)}</div>
        </div>`).join("");
      }
      const evEl = $("cred-events-list");
      if (evEl) {
        const evs = ov.events || [];
        evEl.innerHTML = evs.length ? evs.map((ev) => {
          const eid = ev.eventId || ev.id || "";
          return `
        <div class="adm-row-card" style="align-items:center;">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill ${ev.active ? "ok" : "danger"}">${ev.active ? "\u8FDB\u884C\u4E2D" : "\u5DF2\u505C\u7528"}</span>
              ${esc(ev.title)}\uFF08+${Number(ev.reward || 0)} Credit\uFF09
            </div>
            <div class="adm-row-meta">ID: ${esc(eid)} \xB7 \u53E3\u4EE4: ${esc(ev.code || "\u516C\u5F00\u76F4\u9886")} \xB7 \u5DF2\u9886 ${Number(ev.claimedCount || 0)}${ev.maxClaims > 0 ? " / " + Number(ev.maxClaims) : " \u4EBA"}</div>
          </div>
          <mdui-button class="cred-ev-toggle-btn" data-evid="${esc(eid)}" data-next="${ev.active ? "0" : "1"}" variant="tonal" size="small">${ev.active ? "\u505C\u7528" : "\u542F\u7528"}</mdui-button>
        </div>`;
        }).join("") : `<div class="adm-hint-line">\u6682\u65E0\u5B98\u65B9 Credit \u6D3B\u52A8\uFF0C\u53EF\u5728\u4E0A\u65B9\u521B\u5EFA</div>`;
        evEl.querySelectorAll(".cred-ev-toggle-btn").forEach((b) => {
          b.onclick = () => __async(null, null, function* () {
            const res = yield admFetch(`/api/admin/v1/credits/events/${encodeURIComponent(b.dataset.evid)}/toggle`, {
              method: "POST",
              body: JSON.stringify({ active: b.dataset.next === "1" })
            });
            snack(res.data && (res.data.message || res.data.error) || "\u5DF2\u66F4\u65B0");
            loadCreditsGovernance();
          });
        });
      }
      const lgEl = $("cred-ledger-list");
      if (lgEl) {
        const CRED_TYPE_ZH = {
          welcome: "\u9996\u6B21\u5F00\u6237\u8D60\u9001",
          checkin: "\u6BCF\u65E5\u968F\u673A\u7B7E\u5230",
          event: "\u5B98\u65B9\u6D3B\u52A8\u9886\u53D6",
          event_claim: "\u5B98\u65B9\u6D3B\u52A8\u9886\u53D6",
          purchase: "\u5151\u6362\u4ED8\u8D39\u4F5C\u54C1",
          creator_incentive: "\u521B\u4F5C\u8005\u6FC0\u52B1\u5206\u6210",
          admin_adjust: "\u5B98\u65B9\u5B9A\u5411\u8C03\u6574",
          admin_grant: "\u5B98\u65B9\u5B9A\u5411\u53D1\u884C",
          admin_deduct: "\u5B98\u65B9\u6838\u51CF\u56DE\u6536",
          refund: "\u8FDD\u89C4\u4F5C\u54C1\u9000\u8FD8",
          refund_buyer: "\u8FDD\u89C4\u4F5C\u54C1\u9000\u8FD8",
          clawback: "\u8FDD\u89C4\u6FC0\u52B1\u8FFD\u56DE",
          refund_clawback: "\u8FDD\u89C4\u6FC0\u52B1\u8FFD\u56DE"
        };
        const rows = ov.recentLedger || [];
        lgEl.innerHTML = rows.length ? rows.map((e) => {
          const d = Number(e.delta || 0);
          const dt = e.ts ? new Date(e.ts * 1e3).toLocaleString("zh-CN") : "-";
          const nick = e.nickname || e.token || "-";
          const idTag = e.token ? `${e.token}${e.publicId ? " / " + e.publicId : ""}` : e.publicId || "-";
          const typeLbl = CRED_TYPE_ZH[e.type] || e.type || "\u79EF\u5206\u53D8\u52A8";
          const refId = e.publicId || e.token || "";
          return `
          <div class="adm-row-card" style="align-items:center;">
            ${e.avatarUrl ? `<img class="adm-user-av cred-open-user" data-uid="${esc(refId)}" style="width:36px;height:36px;" src="${esc(e.avatarUrl)}" alt="" />` : ""}
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill ${d >= 0 ? "ok" : "warn"}">${d >= 0 ? "+" : ""}${d} Credit</span>
                <b class="adm-clickable cred-open-user" data-uid="${esc(refId)}">${esc(nick)}</b>
                <span class="adm-pill">${esc(typeLbl)}</span>
                <span class="adm-row-meta" style="font-weight:500;">(${esc(idTag)})</span>
              </div>
              <div class="adm-row-meta">${esc(e.reason || "")} \xB7 \u4F59\u989D ${Number(e.balanceAfter || 0)} \xB7 ${esc(dt)}</div>
            </div>
            ${refId ? `<mdui-button variant="text" size="small" class="cred-open-user" data-uid="${esc(refId)}">\u67E5\u7528\u6237</mdui-button>` : ""}
          </div>`;
        }).join("") : `<div class="adm-hint-line">\u6682\u65E0\u6D41\u6C34\u8BB0\u5F55</div>`;
        lgEl.querySelectorAll(".cred-open-user").forEach((el) => {
          if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid);
        });
      }
    });
  }
  function runCreditInflationAudit() {
    return __async(this, null, function* () {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i;
      const btn = $("cred-inf-run-btn");
      const box = $("cred-inf-body");
      const badge = $("cred-inf-badge");
      if (!box) return;
      if (btn) btn.loading = true;
      box.innerHTML = `<div class="adm-hint-line">Tovi AI \u6B63\u5728\u5206\u6790\u5168\u7AD9\u53D1\u884C\u91CF\u3001\u6D41\u901A\u7387\u3001\u6301\u4ED3\u96C6\u4E2D\u5EA6\u4E0E\u9000\u6B3E\u57AB\u4ED8\u6570\u636E...</div>`;
      try {
        const r = yield admFetch("/api/admin/v1/credits/ai-inflation", { method: "POST" });
        if (!r.data || !r.data.ok || !r.data.assessment) {
          box.innerHTML = `<div class="adm-err-banner">${esc(r.data && r.data.error || "\u901A\u80C0\u7814\u5224\u5931\u8D25")}</div>`;
          return;
        }
        const m = r.data.metrics || {};
        const a = r.data.assessment || {};
        const lvlMap = {
          LOW: ["\u4F4E\u98CE\u9669 \xB7 \u65E0\u901A\u80C0", "ok"],
          WATCH: ["\u89C2\u5BDF\u7EA7 \xB7 \u8F7B\u5EA6\u5173\u6CE8", "warn"],
          ELEVATED: ["\u504F\u9AD8 \xB7 \u5B58\u5728\u901A\u80C0\u98CE\u9669", "warn"],
          CRITICAL: ["\u4E25\u91CD \xB7 \u5DF2\u6784\u6210\u901A\u80C0", "danger"]
        };
        const [lbl, cls] = lvlMap[a.riskLevel] || [a.riskLevel || "\u5DF2\u8BC4\u4F30", ""];
        if (badge) {
          badge.textContent = `${lbl} (${(_a = a.riskScore) != null ? _a : 0}/100)`;
          badge.className = `adm-pill ${cls}`;
        }
        const diags = (a.diagnosis || []).map((x) => `<li>${esc(x)}</li>`).join("");
        const recs = (a.recommendations || []).map((x) => `<li>${esc(x)}</li>`).join("");
        const sp = a.suggestedPolicy || {};
        box.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <span class="adm-pill">\u4EBA\u5747\u4F59\u989D ${esc((_b = m.perCapitaBalance) != null ? _b : 0)} Credit</span>
          <span class="adm-pill">\u6700\u9AD8\u5355\u6237 ${esc((_c = m.maxSingleBalance) != null ? _c : 0)} Credit</span>
          <span class="adm-pill">\u5934\u90E81\u6237\u5360\u6BD4 ${esc((_d = m.top1SharePct) != null ? _d : 0)}%</span>
          <span class="adm-pill">\u6D88\u8017/\u53D1\u884C\u6BD4 ${esc((_e = m.velocityRatioPct) != null ? _e : 0)}%</span>
          <span class="adm-pill">24h\u53D1\u884C +${esc((_f = m.issued24h) != null ? _f : 0)}</span>
          <span class="adm-pill">\u4ED8\u8D39\u4F5C\u54C1 ${esc((_g = m.paidWorksCount) != null ? _g : 0)} \u6B3E</span>
          <span class="adm-pill ${(m.platformRefundSubsidyTotal || 0) > 0 ? "warn" : ""}">\u5E73\u53F0\u9000\u6B3E\u57AB\u4ED8 ${esc((_h = m.platformRefundSubsidyTotal) != null ? _h : 0)} \xB7 \u5F85\u62B5\u6263\u6B20\u989D ${esc((_i = m.outstandingAuthorDebt) != null ? _i : 0)}</span>
        </div>
        <div style="font-size:14px;font-weight:800;margin-bottom:6px;color:${a.inflationDetected ? "rgb(var(--mdui-color-error))" : "rgb(var(--mdui-color-on-surface))"};">${esc(a.verdictTitle || "")}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:12.5px;font-weight:800;margin-bottom:4px;">\u91CF\u5316\u8BCA\u65AD\u4F9D\u636E</div>
            <ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.6;">${diags || "<li>\u6682\u65E0\u5F02\u5E38</li>"}</ul>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgba(var(--mdui-color-primary),0.06);">
            <div style="font-size:12.5px;font-weight:800;margin-bottom:4px;color:rgb(var(--mdui-color-primary));">AI \u8C03\u63A7\u89E3\u51B3\u529E\u6CD5</div>
            <ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.6;">${recs || "<li>\u7EF4\u6301\u73B0\u884C\u53D1\u884C\u7B56\u7565</li>"}</ul>
            <div style="font-size:11.5px;margin-top:6px;opacity:.8;">\u5EFA\u8BAE\u7B56\u7565\uFF1A\u5355\u6D3B\u52A8\u5956\u52B1\u4E0A\u9650 \u2264 <b>${Number(sp.maxEventRewardSuggestion || 100)}</b> Credit \xB7 ${sp.allowLargeGrant ? "\u5141\u8BB8\u5E38\u89C4\u5B9A\u5411\u5956\u52B1" : "\u5EFA\u8BAE\u6536\u7D27\u5927\u989D\u5B9A\u5411\u53D1\u884C"} \xB7 \u5F15\u64CE ${esc(a.source || "AI")}</div>
          </div>
        </div>
      `;
      } finally {
        if (btn) btn.loading = false;
      }
    });
  }
  function bindCreditGovernanceEvents() {
    if ($("cred-refresh-btn")) $("cred-refresh-btn").onclick = loadCreditsGovernance;
    if ($("cred-inf-run-btn")) $("cred-inf-run-btn").onclick = runCreditInflationAudit;
    if ($("cred-adj-btn")) {
      $("cred-adj-btn").onclick = () => __async(null, null, function* () {
        const token = ($("cred-adj-tok").value || "").trim();
        const delta = parseInt(($("cred-adj-delta").value || "0").trim(), 10);
        const reason = ($("cred-adj-reason").value || "").trim();
        if (!token || !delta || isNaN(delta)) {
          snack("\u8BF7\u586B\u5199\u76EE\u6807\u7528\u6237 Token \u548C\u975E\u96F6\u6574\u6570");
          return;
        }
        const r = yield admFetch("/api/admin/v1/credits/adjust", {
          method: "POST",
          body: JSON.stringify({ token, delta, reason })
        });
        snack(r.data && (r.data.message || r.data.error) || (r.data && r.data.ok ? "\u8C03\u6574\u6210\u529F" : "\u8C03\u6574\u5931\u8D25"));
        if (r.data && r.data.ok) {
          $("cred-adj-delta").value = "";
          loadCreditsGovernance();
        }
      });
    }
    if ($("cred-ev-create-btn")) {
      $("cred-ev-create-btn").onclick = () => __async(null, null, function* () {
        const title = ($("cred-ev-title").value || "").trim();
        const desc = ($("cred-ev-desc").value || "").trim();
        const reward = parseInt(($("cred-ev-reward").value || "0").trim(), 10);
        const maxClaims = parseInt(($("cred-ev-max").value || "0").trim(), 10) || 0;
        const code = ($("cred-ev-code").value || "").trim();
        const expiresDays = parseInt(($("cred-ev-days").value || "30").trim(), 10) || 30;
        if (!title || !reward || reward <= 0) {
          snack("\u8BF7\u586B\u5199\u6D3B\u52A8\u6807\u9898\u548C\u6B63\u6570\u5956\u52B1");
          return;
        }
        const r = yield admFetch("/api/admin/v1/credits/events/create", {
          method: "POST",
          body: JSON.stringify({ title, desc, reward, maxClaims, code, expiresDays })
        });
        snack(r.data && (r.data.message || r.data.error) || (r.data && r.data.ok ? "\u6D3B\u52A8\u5DF2\u53D1\u5E03" : "\u53D1\u5E03\u5931\u8D25"));
        if (r.data && r.data.ok) {
          $("cred-ev-title").value = "";
          $("cred-ev-code").value = "";
          loadCreditsGovernance();
        }
      });
    }
    if ($("cred-ref-btn")) {
      $("cred-ref-btn").onclick = () => __async(null, null, function* () {
        const kind = $("cred-ref-kind").value || "theme";
        const targetId = ($("cred-ref-id").value || "").trim();
        const reason = ($("cred-ref-reason").value || "").trim();
        if (!targetId) {
          snack("\u8BF7\u8F93\u5165\u8FDD\u89C4\u4F5C\u54C1 ID");
          return;
        }
        const r = yield admFetch("/api/admin/v1/credits/refund", {
          method: "POST",
          body: JSON.stringify({ kind, targetId, reason })
        });
        snack(r.data && (r.data.message || r.data.error) || "\u6267\u884C\u5B8C\u6BD5");
        if (r.data && r.data.ok) loadCreditsGovernance();
      });
    }
  }
  function bootAdminApp() {
    return __async(this, null, function* () {
      if (window.__TOVI_ADMIN_BOOTED__) return;
      window.__TOVI_ADMIN_BOOTED__ = true;
      bindEvents();
      bindGovernanceEvents();
      bindCreditGovernanceEvents();
      updateNetPill();
      if ($("adm-net-pill")) {
        $("adm-net-pill").onclick = () => {
          clearAdmGetCache();
          probeAdminApiRoute(true);
        };
      }
      probeAdminApiRoute(false);
      if (state.sid) yield bootAuthenticated();
      else showGate();
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootAdminApp);
  } else {
    bootAdminApp();
  }
})();
