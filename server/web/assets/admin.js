(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const snack = (msg) => {
    if (window.mdui && window.mdui.snackbar) {
      const sb = window.mdui.snackbar({ message: String(msg || ""), placement: "bottom-end" });
      if (sb && sb.style) sb.style.zIndex = "9999";
    }
  };
  async function copyText(txt, label = "内容") {
    try {
      await navigator.clipboard.writeText(String(txt || ""));
      snack(`已复制${label}：${String(txt || "").slice(0, 28)}`);
    } catch (e) {
      snack("复制失败，请手动选中复制");
    }
  }

  const state = {
    sid: sessionStorage.getItem("tovi_admin_sid") || "",
    admin: null,
    perms: {},
    session: {},
    view: "overview",
    challengeId: "",
    pendingCreds: null,
    selectedWorkIds: new Set(),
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
    _lastWorksPageIds: [],
  };

  function mountIcons(root = document) {
    if (window.ToviIcons && typeof window.ToviIcons.mount === "function") {
      window.ToviIcons.mount(root);
    }
  }

  const AUDIT_ACTION_LABELS = {
    admin_login: "管理员登录",
    admin_login_mfa: "MFA 多因素登录",
    watch_qr_verified: "手表扫码复核",
    bind_admin_email: "绑定独立邮箱",
    enable_admin_2fa: "启用独立 2FA",
    disable_admin_2fa: "关闭独立 2FA",
    rotate_login_key: "轮换 32 位密钥",
    takedown_work: "下架作品",
    restore_work: "恢复作品上架",
    batch_download_works: "批量打包下载",
    delete_comment: "删除评论",
    review_dev_app_approve: "批准开发者认证",
    review_dev_app_reject: "驳回开发者认证",
    approve_sub_admin: "批准子管理员",
    reject_sub_admin: "驳回子管理员",
    update_official_studio: "更新官方工作室",
    update_admin_profile: "更新管理员资料",
    admin_upload_work: "官方发布作品",
    publish_announcement: "发布更新公告",
    publish_normal_announcement: "群发普通公告",
    mute_user: "禁言用户",
    unmute_user: "解除禁言",
    notify_user: "发送治理通知",
    grant_badge: "变更认证标签",
    rollback_sub_admin_action: "超管一键撤销",
    ban_sub_admin: "封禁子管理员",
    unban_sub_admin: "解封子管理员",
    revoke_sub_admin: "吊销子管理员",
    auto_ban_sub_admin: "风控自动封禁",
    submit_ban_appeal: "提交解封申诉",
    review_appeal_approve: "通过解封申诉",
    review_appeal_reject: "驳回解封申诉",
    console_exec: "控制台指令",
    sub_admin_expired_destroy: "24h未登自动销毁",
    bootstrap_super_admin: "CLI 初始化超管",
    approve_rpk_app: "批准上架 RPK 应用",
    reject_rpk_app: "驳回 RPK 上架申请",
    takedown_rpk_app: "下架 RPK 应用",
    restore_rpk_app: "恢复 RPK 上架",
    ai_quarantine_release: "人工放行 AI 隔离更新",
    ai_quarantine_reject: "确认驳回 AI 隔离更新",
    rollback_ai_decision: "撤回 AI 自动放行并回滚",
    toggle_relaxed_review_mode: "切换 AI快速审核模式",
    ai_guard_block: "AI守卫拦截高危操作",
    ai_guard_revoke: "AI守卫紧急吊销凭据",
    credit_adjust: "定向调整 Credit",
    credit_event_create: "发布 Credit 活动",
    credit_event_toggle: "启停 Credit 活动",
    credit_refund_work: "违规作品全额退款",
    credit_auto_refund: "下架自动退款",
  };
  function fmtAuditAction(act) {
    if (!act) return "操作";
    if (act.startsWith("security_signal:")) return "风控警报 · " + act.slice(16);
    return AUDIT_ACTION_LABELS[act] || act;
  }

  function renderBadgeSvg(badge) {
    if (!badge || !badge.tier) return "";
    const map = {
      1: ["badge_official", "#D97706", "#FEF3C7"],
      2: ["badge_core", "#2563EB", "#DBEAFE"],
      3: ["badge_dev", "#059669", "#D1FAE5"],
      4: ["badge_creator", "#7C3AED", "#EDE9FE"],
    };
    const [ic, fg, bg] = map[Number(badge.tier)] || ["badge_creator", "#7C3AED", "#EDE9FE"];
    const svgHtml = (window.ToviIcons && window.ToviIcons.svg) ? window.ToviIcons.svg(ic, 14) : "";
    return `<span class="adm-vbadge" style="color:${fg};background:${bg};">${svgHtml}<span>${esc(badge.label || "")}</span></span>`;
  }

  function syncBatchDlBtn() {
    const cnt = state.selectedWorkIds.size;
    if ($("wk-batch-dl-lbl")) $("wk-batch-dl-lbl").textContent = `批量下载所选 ZIP (${cnt})`;
    if ($("wk-batch-dl-btn")) $("wk-batch-dl-btn").disabled = cnt === 0;
  }

  function applyTheme(isDark) {
    const h = document.documentElement;
    h.classList.toggle("mdui-theme-dark", !!isDark);
    h.classList.toggle("mdui-theme-light", !isDark);
    try { localStorage.setItem("tovi_admin_theme", isDark ? "dark" : "light"); } catch (e) {}
    const ic = $("adm-theme-ic");
    if (ic) {
      ic.setAttribute("data-icon", isDark ? "light_mode" : "dark_mode");
      mountIcons(ic.parentElement || document);
    }
  }

  // ==================== China Edge API Accelerator + Instant SWR GET Cache ====================
  const _API_RELAY = String(window.__TOVI_API_RELAY__ || "").replace(/\/+$/, "");
  const _GET_CACHE = new Map();
  const _GET_CACHE_TTL_MS = 20000;
  const _GET_CACHE_STALE_MS = 6000;
  const _NET_STATE = {
    mode: sessionStorage.getItem("tovi_adm_route") || (_API_RELAY && location.hostname === "play.tovistudio.top" ? "relay" : "direct"),
    relayBrokenUntil: 0,
    lastMs: 0,
    probing: false,
  };

  function clearAdmGetCache() {
    _GET_CACHE.clear();
  }

  function updateNetPill() {
    const el = $("adm-net-pill");
    if (!el || !_API_RELAY) return;
    el.classList.add("is-visible");
    const useRelay = _NET_STATE.mode === "relay" && Date.now() >= _NET_STATE.relayBrokenUntil;
    const msTxt = _NET_STATE.lastMs > 0 ? ` · ${_NET_STATE.lastMs}ms` : "";
    el.textContent = useRelay ? `上海专线加速${msTxt}` : `香港直连${msTxt}`;
    el.classList.toggle("is-relay", useRelay);
    el.classList.toggle("is-direct", !useRelay);
  }

  function _resolveApiUrl(path, forceDirect = false) {
    if (
      !forceDirect &&
      _API_RELAY &&
      _NET_STATE.mode === "relay" &&
      Date.now() >= _NET_STATE.relayBrokenUntil &&
      typeof path === "string" &&
      path.startsWith("/api/")
    ) {
      return _API_RELAY + path.slice(4);
    }
    return path;
  }

  async function probeAdminApiRoute(notify = false) {
    if (!_API_RELAY || _NET_STATE.probing) return;
    _NET_STATE.probing = true;
    const pingPath = "/api/v1/app/update?versionCode=531";
    const timed = async (url, timeoutMs) => {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), timeoutMs);
      const t0 = performance.now();
      try {
        const r = await fetch(url, { method: "GET", cache: "no-store", signal: ctrl.signal });
        clearTimeout(tid);
        if (!r.ok) return { ok: false, ms: 99999 };
        return { ok: true, ms: Math.round(performance.now() - t0) };
      } catch (e) {
        clearTimeout(tid);
        return { ok: false, ms: 99999 };
      }
    };
    try {
      const [sh, hk] = await Promise.all([
        timed(_API_RELAY + pingPath.slice(4), 3500),
        timed(pingPath, 3500),
      ]);
      if (sh.ok && (!hk.ok || sh.ms <= hk.ms + 60)) {
        _NET_STATE.mode = "relay";
        _NET_STATE.relayBrokenUntil = 0;
        _NET_STATE.lastMs = sh.ms;
      } else if (hk.ok) {
        _NET_STATE.mode = "direct";
        _NET_STATE.lastMs = hk.ms;
      }
      try { sessionStorage.setItem("tovi_adm_route", _NET_STATE.mode); } catch (e) {}
      updateNetPill();
      if (notify) {
        snack(`链路测速完成：上海专线 ${sh.ok ? sh.ms + "ms" : "超时"} / 香港直连 ${hk.ok ? hk.ms + "ms" : "超时"}，已自动选择${_NET_STATE.mode === "relay" ? "上海专线加速" : "香港直连"}`);
      }
    } finally {
      _NET_STATE.probing = false;
    }
  }

  async function _rawAdmFetch(path, opts, headers) {
    const url = _resolveApiUrl(path, false);
    const usedRelay = (url !== path);
    const t0 = performance.now();
    try {
      const resp = await fetch(url, Object.assign({}, opts, { headers }));
      if (usedRelay && (resp.status === 502 || resp.status === 503 || resp.status === 504)) {
        throw new Error(`relay_http_${resp.status}`);
      }
      _NET_STATE.lastMs = Math.max(1, Math.round(performance.now() - t0));
      updateNetPill();
      return resp;
    } catch (err) {
      if (usedRelay) {
        _NET_STATE.relayBrokenUntil = Date.now() + 60000;
        updateNetPill();
        const t1 = performance.now();
        const fbResp = await fetch(path, Object.assign({}, opts, { headers }));
        _NET_STATE.lastMs = Math.max(1, Math.round(performance.now() - t1));
        updateNetPill();
        return fbResp;
      }
      throw err;
    }
  }

  window.addEventListener("tovi:langchange", () => {
    clearAdmGetCache();
  });

  async function admFetch(path, opts = {}, retryAfterQr = true) {
    const method = String((opts && opts.method) || "GET").toUpperCase();
    const reqLang = (!opts.raw && typeof path === "string" && !path.startsWith("/api/admin/v1/i18n/") && window.ToviI18n && typeof window.ToviI18n.getRequestLang === "function")
      ? String(window.ToviI18n.getRequestLang() || "")
      : "";
    const isReadGet = method === "GET" && !(opts && opts.noCache) && typeof path === "string" && path.startsWith("/api/admin/v1/") && !path.includes("/auth/") && !path.includes("/download");
    const cacheKey = isReadGet ? `${state.sid || ""}:${reqLang || "zh-CN"}:${path}` : "";

    if (method !== "GET") {
      clearAdmGetCache();
    } else if (cacheKey && _GET_CACHE.has(cacheKey)) {
      const hit = _GET_CACHE.get(cacheKey);
      const age = Date.now() - hit.ts;
      if (age < _GET_CACHE_TTL_MS) {
        // Silent background refresh if mildly stale so next click is already updated
        if (age > _GET_CACHE_STALE_MS && !hit.refreshing) {
          hit.refreshing = true;
          const bgHeaders = Object.assign({ "Content-Type": "application/json" }, (opts && opts.headers) || {});
          if (state.sid) bgHeaders["X-Admin-Session"] = state.sid;
          if (reqLang) bgHeaders["X-Tovi-Lang"] = reqLang;
          _rawAdmFetch(path, opts, bgHeaders)
            .then((r) => r.ok ? r.json().then((d) => ({ status: r.status, ok: r.ok, data: d })) : null)
            .then((res) => { if (res && res.data && res.data.ok) _GET_CACHE.set(cacheKey, { ts: Date.now(), res, refreshing: false }); })
            .catch(() => {})
            .finally(() => { if (_GET_CACHE.has(cacheKey)) _GET_CACHE.get(cacheKey).refreshing = false; });
        }
        return hit.res;
      }
      _GET_CACHE.delete(cacheKey);
    }

    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (state.sid) headers["X-Admin-Session"] = state.sid;
    if (opts.raw) headers["X-Tovi-Raw"] = "1";
    else if (reqLang && !headers["X-Tovi-Lang"]) headers["X-Tovi-Lang"] = reqLang;
    if (opts.body instanceof FormData) delete headers["Content-Type"];
    const resp = await _rawAdmFetch(path, opts, headers);
    const ct = resp.headers.get("content-type") || "";
    if (ct.includes("application/zip")) {
      return { status: resp.status, ok: resp.ok, blob: await resp.blob(), headers: resp.headers };
    }
    let data = null;
    try { data = await resp.json(); } catch (e) { data = { ok: false, error: `HTTP ${resp.status}` }; }

    if (resp.status === 428 && data && data.qrRequired && retryAfterQr) {
      const okQr = await runWatchCameraQrChallenge(data.qrChallengeId, data.reason || data.error);
      if (okQr) return admFetch(path, opts, false);
      return { status: 428, ok: false, data: { ok: false, error: "未完成手表摄像头扫码复核，操作已取消" } };
    }
    if (resp.status === 401 && state.sid && !path.includes("/auth/")) {
      clearAdmGetCache();
      clearSession();
      showGate();
      snack(data.error || "后台会话已失效，请重新登录");
    }
    if (resp.status === 403 && data && data.aiGuardianBlocked) {
      const msg = `${data.error || "高危操作已被 AI 安全守卫拦截"}${data.suggestion ? "\n建议：" + data.suggestion : ""}`;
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
      snack(data.error || "账号已被安全引擎封禁");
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
      pill.textContent = isSuper ? "超级管理员 · Tovi工作室" : `子管理员 · ${state.admin.displayName}`;
      pill.classList.toggle("sub", !isSuper);
    }
    if ($("adm-top-role-sub")) {
      $("adm-top-role-sub").textContent = `${state.admin.adminId} · ${state.admin.loginIdMasked}`;
    }
    switchView(state.view || "overview");
  }

  // ==================== Custom MD3 Double-Confirmation Dialog ====================
  function confirmDanger({ title = "高危操作二次确认", message = "", needReason = false, reasonLabel = "操作理由（必填，将留痕并通知）", confirmWord = "" }) {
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
      if (confirmWord) wInp.label = `请输入 "${confirmWord}" 以确认`;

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
          snack("请填写明确的操作理由（不少于 4 字）");
          return;
        }
        if (confirmWord && (wInp.value || "").trim() !== confirmWord) {
          snack(`请输入精确确认口令：${confirmWord}`);
          return;
        }
        done({ ok: true, reason });
      };
      dlg.open = true;
    });
  }

  // ==================== Custom User Mute Dialog (1~72h) ====================
  function openMuteUserDialog(nickname) {
    return new Promise((resolve) => {
      const dlg = $("dlg-mute-user");
      $("mu-target").innerHTML = `目标用户：<b>${esc(nickname)}</b>`;
      const hInp = $("mu-hours");
      const rInp = $("mu-reason");
      hInp.value = "24";
      rInp.value = "";
      document.querySelectorAll("#mu-presets mdui-chip").forEach((ch) => {
        ch.onclick = () => { hInp.value = String(ch.dataset.h || "24"); };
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
          snack("禁言时长需为 1 ~ 72 之间的整数小时");
          return;
        }
        if (reason.length < 3) {
          snack("请填写禁言理由（不少于 3 字）");
          return;
        }
        done({ hours, reason });
      };
      dlg.open = true;
    });
  }

  // ==================== Custom Sub-Admin Ban Dialog (1~144h or Permanent) ====================
  function openBanAdminDialog(adminId, displayName) {
    return new Promise((resolve) => {
      const dlg = $("dlg-ban-admin");
      $("ban-adm-target").innerHTML = `目标子管理员：<b>${esc(displayName)}</b> (<code>${esc(adminId)}</code>)<br><span style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">封禁将立即吊销该子管理员全部在线会话并发送通知，对方可提交申诉。</span>`;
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
      $("ban-adm-cancel").onclick = () => { if (settledBan) return; settledBan = true; cleanup(); resolve(null); };
      $("ban-adm-ok").onclick = () => {
        const isPerm = modeGrp.value === "permanent";
        const reason = (rsnInp.value || "").trim();
        let hours = 0;
        if (!isPerm) {
          hours = Number(hrsInp.value);
          if (!Number.isInteger(hours) || hours < 1 || hours > 144) {
            snack("自定义封禁时长须为 1 ~ 144 之间的整数小时；超过 144 小时请切换至「永久封禁」");
            return;
          }
        } else if ((permWord.value || "").trim() !== "PERMANENT") {
          snack('永久封禁请输入精确确认词：PERMANENT');
          return;
        }
        if (reason.length < 4) {
          snack("请填写明确的封禁理由（不少于 4 字）");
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

  // ==================== Mandatory Watch Camera QR Scanner (NO Manual Input!) ====================
  function stopQrCamera() {
    if (state.qrRaf) { cancelAnimationFrame(state.qrRaf); state.qrRaf = 0; }
    if (state.qrStream) {
      state.qrStream.getTracks().forEach((t) => t.stop());
      state.qrStream = null;
    }
    const v = $("qr-video");
    if (v) v.srcObject = null;
  }

  function runWatchCameraQrChallenge(qrChallengeId, reason) {
    return new Promise(async (resolve) => {
      const dlg = $("dlg-qr-scan");
      $("qr-scan-reason").textContent = reason || "请扫描本人绑定手表二维码完成安全复核";
      $("qr-scan-status").textContent = "正在申请摄像头权限...";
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
          { video: true, audio: false },
        ];
        for (const c of tries) {
          try { stream = await gumCompat(c); break; } catch (e) {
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
        try { await video.play(); } catch (_) {}
        $("qr-scan-status").textContent = "摄像头已开启，请将手表二维码对准取景框...";

        let verifying = false;
        const tick = async () => {
          if (settled) return;
          if (!verifying && video.readyState === video.HAVE_ENOUGH_DATA && window.jsQR) {
            canvas.width = video.videoWidth || 320;
            canvas.height = video.videoHeight || 320;
            ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
            const qr = window.jsQR(imgData.data, canvas.width, canvas.height);
            if (qr && qr.data) {
              verifying = true;
              $("qr-scan-status").textContent = "已捕获二维码，正在向服务端加密核验...";
              const r = await admFetch("/api/admin/v1/qr/verify", {
                method: "POST",
                body: JSON.stringify({
                  qrChallengeId,
                  scannedPayload: qr.data,
                  scanMethod: "camera_qr",
                }),
              }, false);
              if (r.data && r.data.ok) {
                snack(r.data.message || "手表扫码身份复核通过");
                done(true);
                return;
              }
              $("qr-scan-status").textContent = (r.data && r.data.error) || "二维码不匹配，请重新对准本人绑定手表";
              setTimeout(() => { verifying = false; }, 1400);
            }
          }
          state.qrRaf = requestAnimationFrame(tick);
        };
        state.qrRaf = requestAnimationFrame(tick);
      } catch (e) {
        $("qr-scan-status").textContent = `无法开启摄像头：${e.message || e}`;
      }
    });
  }

  // ==================== Navigation & View Switching ====================
  function switchView(name) {
    if (!name) return;
    if (state.view === name) clearAdmGetCache();
    if ((name === "console" || name === "credits") && (!state.admin || state.admin.role !== "super_admin")) {
      snack("仅超级管理员可访问该板块");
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
      ch.selected = (ch.dataset.view === name);
    });
    setTimeout(() => { state._syncingNav = false; }, 60);
    if (name === "overview") loadOverview();
    else if (name === "works") loadWorks();
    else if (name === "rpk") loadRpkGovernance();
    else if (name === "toviai" && window.ToviAdminAI) window.ToviAdminAI.load();
    else if (name === "qqbot" && window.ToviAdminQQBot) window.ToviAdminQQBot.load();
    else if (name === "pm" && window.ToviAdminPM) window.ToviAdminPM.load();
    else if (name === "i18n" && window.ToviAdminI18n) window.ToviAdminI18n.load();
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
    getAdmin: () => state.admin,
  };

  // ==================== View 1: Overview ====================
  async function loadOverview() {
    const r = await admFetch("/api/admin/v1/overview");
    if (!r.data || !r.data.ok) return;
    const st = r.data.stats || {};
    const isSuper = state.admin.role === "super_admin";

    // Humanized Pending Todo Banner
    const todoBar = $("ov-todo-bar");
    const todos = [];
    if (st.pendingRpkApps > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="rpk_pending">待审新 RPK (${st.pendingRpkApps})</mdui-button>`);
    if (st.quarantinedUpdates > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="ai_quar">AI 隔离待复核 (${st.quarantinedUpdates})</mdui-button>`);
    if (st.pendingDevApps > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="dev">待审开发者认证 (${st.pendingDevApps})</mdui-button>`);
    if (isSuper && st.pendingAdminApps > 0) todos.push(`<mdui-button variant="filled" size="small" data-todo="adm">待审子管理员 (${st.pendingAdminApps})</mdui-button>`);
    if (isSuper && st.pendingAppeals > 0) todos.push(`<mdui-button variant="tonal" size="small" data-todo="apl">待审封禁申诉 (${st.pendingAppeals})</mdui-button>`);
    if (todos.length) {
      todoBar.innerHTML = `<b>待办提醒：</b><span>当前有待处理事项，点击直达审批：</span>${todos.join("")}`;
      todoBar.classList.remove("hidden");
      todoBar.querySelectorAll("[data-todo]").forEach((b) => {
        b.onclick = () => {
          const t = b.dataset.todo;
          if (t === "rpk_pending") { state.rpkTab = "pending"; if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "pending"; switchView("rpk"); }
          else if (t === "ai_quar") { state.rpkTab = "quarantine"; if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "quarantine"; switchView("rpk"); }
          else if (t === "dev") { state.apKind = "developer_badge"; state.apStatus = "pending"; $("ap-kind-tabs").value = "developer_badge"; switchView("applications"); }
          else if (t === "adm") { state.apKind = "sub_admin"; state.apStatus = "pending"; $("ap-kind-tabs").value = "sub_admin"; switchView("applications"); }
          else if (t === "apl") { state.secTab = "appeals"; $("sec-tabs").value = "appeals"; switchView("security"); }
        };
      });
    } else {
      todoBar.classList.add("hidden");
    }

    const cards = [
      { v: st.publishedRpkApps ?? 0, l: "RPK 在线应用", sub: `RPK 总库 ${st.totalRpkApps ?? st.publishedRpkApps ?? 0} 款 · 下架 ${st.takedownRpkApps ?? 0} · 下载 ${st.rpkTotalDownloads ?? 0}`, cls: "ok", go: () => { state.rpkTab = "live"; if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "live"; switchView("rpk"); } },
      { v: st.pendingRpkApps ?? 0, l: "待审 RPK 新应用", sub: st.relaxedReviewMode ? "当前：AI快速审核模式" : "当前：全局人工 + AI 预检", cls: (st.pendingRpkApps || 0) > 0 ? "warn" : "ok", go: () => { state.rpkTab = "pending"; if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "pending"; switchView("rpk"); } },
      { v: st.quarantinedUpdates ?? 0, l: "RPK / AI 复审隔离", sub: `AI 审查轨迹共 ${st.aiTraceCount ?? 0} 条 · RPK 催更 ${st.rpkTotalUrges ?? 0}`, cls: (st.quarantinedUpdates || 0) > 0 ? "danger" : "ok", go: () => { state.rpkTab = "quarantine"; if ($("rpk-gov-tabs")) $("rpk-gov-tabs").value = "quarantine"; switchView("rpk"); } },
      { v: st.publicWorks ?? st.liveWorks, l: "公开主题作品", sub: `大厅主题 ${st.publicLobbyNoDiy ?? "-"} · 公开 DIY ${st.publicDiy ?? "-"}`, cls: "ok", go: () => { state.wkMode = "live"; state.wkVis = "public"; state.wkPage = 1; $("wk-vis-tabs").value = "public"; switchView("works"); } },
      { v: st.privateWorks ?? 0, l: "私有推送主题", sub: `主题托管总计 ${st.liveWorks} · 仅本人手表可见`, cls: "", go: () => { state.wkMode = "live"; state.wkVis = "private"; state.wkPage = 1; $("wk-vis-tabs").value = "private"; switchView("works"); } },
      { v: st.quarantinedWorks, l: "已下架主题隔离", sub: "可查看下架理由或恢复上架", cls: st.quarantinedWorks > 0 ? "warn" : "", go: () => { state.wkMode = "quarantine"; $("wk-mode-tabs").value = "quarantine"; switchView("works"); } },
      { v: st.totalUsers ?? 0, l: "注册手表用户", sub: `RPK 获赞 ${st.rpkTotalLikes ?? 0} · 评论 ${st.rpkTotalComments ?? 0}`, cls: "ok", go: () => switchView("users") },
      { v: st.pendingDevApps, l: "待审开发者认证", sub: "超管与子管均可审批", cls: st.pendingDevApps > 0 ? "warn" : "ok", go: () => { state.apKind = "developer_badge"; $("ap-kind-tabs").value = "developer_badge"; switchView("applications"); } },
      ...(isSuper ? [
        { v: st.pendingAdminApps, l: "待审子管理员", sub: "仅超级管理员可审批", cls: st.pendingAdminApps > 0 ? "warn" : "ok", go: () => { state.apKind = "sub_admin"; $("ap-kind-tabs").value = "sub_admin"; switchView("applications"); } },
        { v: st.pendingAppeals, l: "待审封禁申诉", sub: "风控自动/手动封禁申诉", cls: st.pendingAppeals > 0 ? "danger" : "ok", go: () => { state.secTab = "appeals"; $("sec-tabs").value = "appeals"; switchView("security"); } },
        { v: `${st.activeAdmins} / 封禁 ${st.bannedAdmins}`, l: "管理员团队", sub: `待激活 ${st.pendingFirstLoginAdmins || 0} 人`, cls: st.bannedAdmins > 0 ? "warn" : "ok", go: () => { state.secTab = "team"; $("sec-tabs").value = "team"; switchView("security"); } },
      ] : []),
      { v: st.auditChainOk ? `完整 (${st.auditCount})` : "异常!", l: "SHA-256 审计链", sub: st.cosHealthy ? "多节点容灾存储正常" : "备用存储运行中", cls: st.auditChainOk ? "ok" : "danger", go: () => { state.secTab = "audit"; $("sec-tabs").value = "audit"; switchView("security"); } },
      (() => {
        const ah = st.aiHealth || {};
        const okRate = ah.totalCalls > 0 ? `${Math.round((ah.okCalls / ah.totalCalls) * 100)}%` : "待命";
        const lat = ah.lastLatencyMs ? `${ah.lastLatencyMs}ms` : "-";
        return {
          v: ah.configured ? (ah.lastError ? "告警" : "在线") : "未配置",
          l: "Tovi AI助手健康",
          sub: `Tovi 安全引擎 · 成功率 ${okRate} · 延迟 ${lat}`,
          cls: ah.configured && !ah.lastError ? "ok" : "warn",
          go: () => switchView("settings"),
        };
      })(),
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
      <div class="adm-kv-row"><span>当前身份</span><b>${esc(a.roleLabel)} (${esc(a.displayName)})</b></div>
      <div class="adm-kv-row"><span>独立后台邮箱</span><b>${a.adminEmailVerified ? esc(a.adminEmailMasked) : "未绑定（强烈建议绑定）"}</b></div>
      <div class="adm-kv-row"><span>独立后台 2FA</span><b>${a.adminTotpEnabled ? "已开启 (ToviAdmin)" : "未开启（强烈建议开启）"}</b></div>
      <div class="adm-kv-row"><span>绑定手表（仅自己可见）</span><b>${a.boundWatchCode ? esc(a.boundWatchCode) : "未绑定"}</b></div>
      <div class="adm-kv-row"><span>手表扫码免复核</span><b>${qrMin > 0 ? `有效（剩余约 ${qrMin} 分钟）` : "按需触发（防打扰）"}</b></div>
      <div class="adm-kv-row"><span>当前风险分</span><b>${a.riskScore || 0} 分</b></div>
    `;

    const logs = r.data.recentAudit || [];
    $("ov-recent-audit").innerHTML = logs.length ? logs.map((e) => `
      <div class="adm-row-card" style="padding:11px 14px;">
        <div class="adm-row-main">
          <div class="adm-row-title">
            <span class="adm-pill ${e.severity === "danger" ? "danger" : (e.severity === "warn" ? "warn" : "")}">${esc(fmtAuditAction(e.action))}</span>
            <span>${esc(e.summary)}</span>
          </div>
          <div class="adm-row-meta">#${e.seq} · ${esc(e.adminName)} (${e.role === "super_admin" ? "超管" : (e.role === "sub_admin" ? "子管" : e.role)}) · ${esc(e.tsText)} · IP ${esc(e.ip || "-")}</div>
        </div>
      </div>
    `).join("") : `<div class="adm-hint-line">暂无审计记录</div>`;

    loadRelayHealthPanel(isSuper);
  }

  async function loadRelayHealthPanel(isSuper) {
    const box = $("ov-relay-status");
    if (!box) return;
    const r = await admFetch("/api/admin/v1/relay/status", { noCache: true });
    if (!r.data || !r.data.ok || !r.data.relay) {
      box.innerHTML = `<div class="adm-hint-line">暂无监控数据</div>`;
      return;
    }
    const rl = r.data.relay;
    const modeLabel = { auto: "自动智能监控", force_sh_relay: "强制上海中继", force_hk_direct: "仅香港直连" }[rl.mode] || rl.mode;
    const effLabel = rl.effectiveRoute === "sh_relay" ? "中国上海 BGP 专线中继（加速中）" : "香港旗舰主服直连";
    const healthBadge = !rl.monitorOnline
      ? `<span class="adm-pill warn">探针离线 (${rl.ageSec >= 0 ? rl.ageSec + "s 前" : "未上报"})</span>`
      : (rl.degraded ? `<span class="adm-pill danger">香港主链波动 · 已自动保护</span>` : `<span class="adm-pill" style="background:rgba(16,185,129,.14);color:#047857;">探针在线 · 全链路健康</span>`);
    box.innerHTML = `
      <div class="adm-kv-row"><span>监控探针状态</span><b>${healthBadge}</b></div>
      <div class="adm-kv-row"><span>当前调度策略 / 生效链路</span><b>${esc(modeLabel)} → ${esc(effLabel)}</b></div>
      <div class="adm-kv-row"><span>实时延迟对比</span><b>香港直连 ${Math.round(rl.hkAvgMs || 0)}ms（丢包 ${rl.hkLossPct || 0}%） · 上海中继 ${Math.round(rl.shAvgMs || 0)}ms · COS ${Math.round(rl.cosAvgMs || 0)}ms</b></div>
      <div class="adm-kv-row"><span>最近一次自动判定</span><b>${esc(rl.reason || "normal")}（${rl.ageSec >= 0 ? rl.ageSec + " 秒前" : "等待首次上报"}）</b></div>
    `;
    const actWrap = $("ov-relay-actions");
    if (actWrap && isSuper) {
      actWrap.classList.remove("hidden");
      actWrap.querySelectorAll("[data-relay-mode]").forEach((btn) => {
        btn.variant = (btn.dataset.relayMode === rl.mode) ? "filled" : "outlined";
        btn.onclick = async () => {
          const targetMode = btn.dataset.relayMode;
          const res = await admFetch("/api/admin/v1/relay/mode", {
            method: "POST",
            body: JSON.stringify({ mode: targetMode }),
          });
          if (res.data && res.data.ok) {
            snack("全站调度模式已切换为：" + ({ auto: "自动监控", force_sh_relay: "强制上海中继", force_hk_direct: "仅香港直连" }[targetMode] || targetMode));
            loadRelayHealthPanel(true);
          } else {
            snack((res.data && res.data.error) || "切换失败");
          }
        };
      });
    }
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

  // ==================== View 2: Works & Comments ====================
  async function loadWorks() {
    syncWorksFilterVisibility();
    const q = ($("wk-search-input").value || "").trim();
    const box = $("wk-list");
    box.innerHTML = `<div class="adm-hint-line">加载中...</div>`;
    const isSuper = state.admin.role === "super_admin";

    if (state.wkMode === "comments") {
      const cStore = state.cmtStore || "all";
      const r = await admFetch(`/api/admin/v1/comments?store=${encodeURIComponent(cStore)}&q=${encodeURIComponent(q)}&onlyReplies=${state.cmtOnlyReplies ? "1" : "0"}&page=${state.wkPage}&pageSize=25`);
      const arr = (r.data && r.data.comments) || [];
      state.wkTotalPages = (r.data && r.data.totalPages) || 1;
      state.wkPage = (r.data && r.data.page) || 1;
      const pager = $("wk-pager");
      if (pager) {
        pager.classList.toggle("hidden", !((r.data && r.data.total > 25)));
        if ($("wk-page-info")) $("wk-page-info").textContent = `第 ${state.wkPage} / ${state.wkTotalPages} 页（共 ${(r.data && r.data.total) || arr.length} 条评论）`;
        if ($("wk-prev-btn")) $("wk-prev-btn").disabled = state.wkPage <= 1;
        if ($("wk-next-btn")) $("wk-next-btn").disabled = state.wkPage >= state.wkTotalPages;
      }
      if ($("wk-cmt-summary")) {
        $("wk-cmt-summary").textContent = `当前共 ${(r.data && r.data.total) || arr.length} 条（其中二级回复 ${(r.data && r.data.replyTotal) || 0} 条）`;
      }
      box.innerHTML = arr.length ? arr.map((c) => {
        const replyPill = c.isReply
          ? `<span class="adm-pill warn">回复 @${esc(c.replyToAuthor || "原评论")}</span>`
          : `<span class="adm-pill">主评论</span>`;
        const replyQuote = c.isReply
          ? `<div class="adm-cmt-reply-quote">↳ 回复 <b>@${esc(c.replyToAuthor || "原评论")}</b>${c.replyToSnippet ? `：「${esc(c.replyToSnippet)}${c.replyToSnippet.length >= 60 ? "…" : ""}」` : "（原评论已删或不可见）"}</div>`
          : "";
        return `
        <div class="adm-row-card" style="align-items:flex-start;">
          <img class="adm-user-av cmt-open-user" style="width:40px;height:40px;" data-ref="${esc(c.authorToken || "OFFICIAL")}" src="${esc(c.avatarUrl || `/api/v1/avatar/${c.authorToken || "OFFICIAL"}.png`)}" alt="" />
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-clickable cmt-open-user" data-ref="${esc(c.authorToken || "OFFICIAL")}">${esc(c.author || "表友")}</span>
              ${renderBadgeSvg(c.authorBadge)}
              ${c.isWorkAuthor ? `<span class="adm-pill ok">作品作者</span>` : ""}
              ${replyPill}
              <span class="adm-cmt-work-pill cmt-open-work" data-iid="${esc(c.itemId)}" title="点击查看作品详情">
                <img src="${esc(c.itemPreviewUrl || "/assets/logo_128.png")}" alt="" />
                <span>${esc(c.itemName)}</span>
              </span>
            </div>
            ${replyQuote}
            <div class="adm-cmt-body">${esc(c.text)}</div>
            <div class="adm-row-meta">发布于 ${esc(c.createdAtText || "未知时间")} · 评论ID <span class="adm-copy-chip" data-copy="${esc(c.id)}" data-copy-lbl="评论ID">${esc(c.id)}</span></div>
          </div>
          <div class="adm-row-ops">
            <mdui-button variant="tonal" size="small" class="cmt-open-work" data-iid="${esc(c.itemId)}">直达作品</mdui-button>
            ${c.authorToken && c.authorToken !== "OFFICIAL" && c.authorToken !== "SAFETY_BOT" ? `<mdui-button variant="outlined" size="small" class="cmt-mute-user" data-ref="${esc(c.authorToken)}" data-name="${esc(c.author || "表友")}">禁言</mdui-button>` : ""}
            <mdui-button variant="text" size="small" class="wk-del-cmt" data-iid="${esc(c.itemId)}" data-cid="${esc(c.id)}">删除</mdui-button>
          </div>
        </div>
      `;
      }).join("") : `<div class="adm-hint-line">暂无匹配评论</div>`;
      box.querySelectorAll(".cmt-open-work").forEach((el) => { el.onclick = () => openAdminWorkDetail(el.dataset.iid); });
      box.querySelectorAll(".cmt-open-user").forEach((el) => { el.onclick = () => openAdminUserDetail(el.dataset.ref); });
      box.querySelectorAll(".adm-copy-chip").forEach((el) => { el.onclick = () => copyText(el.dataset.copy, el.dataset.copyLbl); });
      box.querySelectorAll(".cmt-mute-user").forEach((b) => {
        b.onclick = async () => {
          const cfg = await openMuteUserDialog(b.dataset.name);
          if (!cfg) return;
          const mr = await admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/mute`, {
            method: "POST", body: JSON.stringify({ hours: cfg.hours, reason: cfg.reason }),
          });
          snack((mr.data && (mr.data.message || mr.data.error)) || "完成");
        };
      });
      box.querySelectorAll(".wk-del-cmt").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "删除社区评论", message: "确认删除该条评论？操作将写入不可篡改审计日志并支持超管撤销。", needReason: true });
          if (!cf) return;
          const dr = await admFetch(`/api/admin/v1/items/${encodeURIComponent(b.dataset.iid)}/comments/${encodeURIComponent(b.dataset.cid)}`, {
            method: "DELETE", body: JSON.stringify({ reason: cf.reason }),
          });
          snack((dr.data && (dr.data.message || dr.data.error)) || "操作完成");
          if (dr.data && dr.data.ok) loadWorks();
        };
      });
      return;
    }

    const catParam = state.wkMode === "live" && state.wkCat && state.wkCat !== "all" ? `&category=${encodeURIComponent(state.wkCat)}` : "";
    const visParam = state.wkMode === "live" ? `&visibility=${encodeURIComponent(state.wkVis || "all")}&sort=${encodeURIComponent(state.wkSort || "latest")}` : "";
    const r = await admFetch(`/api/admin/v1/works?store=theme&mode=${encodeURIComponent(state.wkMode)}${catParam}${visParam}&q=${encodeURIComponent(q)}&page=${state.wkPage}&pageSize=20`);
    const arr = (r.data && r.data.items) || [];
    state.wkTotalPages = (r.data && r.data.totalPages) || 1;
    state.wkPage = (r.data && r.data.page) || 1;
    const pager = $("wk-pager");
    if (pager) {
      const showPager = state.wkMode !== "comments" && (r.data && r.data.total > 20);
      pager.classList.toggle("hidden", !showPager);
      if ($("wk-page-info")) $("wk-page-info").textContent = `第 ${state.wkPage} / ${state.wkTotalPages} 页（共 ${(r.data && r.data.total) || arr.length} 项）`;
      if ($("wk-prev-btn")) $("wk-prev-btn").disabled = state.wkPage <= 1;
      if ($("wk-next-btn")) $("wk-next-btn").disabled = state.wkPage >= state.wkTotalPages;
    }
    if (state.wkMode === "live" && r.data && r.data.counts) {
      const vc = r.data.counts.visibility || {};
      const cc = r.data.counts.category || {};
      if ($("wk-vis-all")) $("wk-vis-all").textContent = `全部 (${vc.all ?? 0})`;
      if ($("wk-vis-pub")) $("wk-vis-pub").textContent = `公开大厅 (${vc.public ?? 0})`;
      if ($("wk-vis-priv")) $("wk-vis-priv").textContent = `私有推送 (${vc.private ?? 0})`;
      const catLbls = { all: "全部", dial: "表盘", icon: "图标", font: "字体", wallpaper: "壁纸", headframe: "头像框", personal_bg: "个人中心背景", theme: "套装", diy: "DIY" };
      document.querySelectorAll("#wk-cat-chips mdui-chip").forEach((ch) => {
        const k = ch.dataset.cat;
        if (k === "all") {
          const sum = Object.values(cc).reduce((a, b) => a + b, 0);
          ch.textContent = `全部 (${sum})`;
        } else {
          ch.textContent = `${catLbls[k] || k} (${cc[k] || 0})`;
        }
      });
    }
    if (!arr.length) {
      box.innerHTML = `<div class="adm-hint-line">${state.wkMode === "quarantine" ? "隔离区为空" : "未找到匹配作品"}</div>`;
      return;
    }

    if (state.wkMode === "quarantine") {
      box.innerHTML = arr.map((td) => {
        const it = td.item || {};
        return `
          <div class="adm-row-card">
            <img class="adm-row-thumb adm-clickable wk-open-det" data-id="${esc(td.id)}" src="${esc(workThumb(it))}" alt="" />
            <div class="adm-row-main">
              <div class="adm-row-title adm-clickable wk-open-det" data-id="${esc(td.id)}">${esc(it.name || td.id)} <span class="adm-pill danger">已下架</span> <span class="adm-pill">${esc(td.sourceKind)}</span></div>
              <div class="adm-row-meta">ID: ${esc(td.id)} · 操作员: ${esc(td.adminName)} · 时间: ${esc(td.takenDownAtText)}</div>
              <div class="adm-row-meta" style="color:rgb(var(--mdui-color-error));">下架理由：${esc(td.reason)}</div>
            </div>
            <div class="adm-row-ops">
              <mdui-button variant="outlined" size="small" class="wk-open-det" data-id="${esc(td.id)}">查看详情</mdui-button>
              ${isSuper ? `<mdui-button variant="filled" size="small" class="wk-restore-btn" data-id="${esc(td.id)}">恢复上架</mdui-button>` : `<span class="adm-pill">仅超管可恢复</span>`}
            </div>
          </div>
        `;
      }).join("");
      box.querySelectorAll(".wk-open-det").forEach((b) => { b.onclick = () => openAdminWorkDetail(b.dataset.id); });
      box.querySelectorAll(".wk-restore-btn").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "恢复已下架作品", message: `确认将作品 <b>${esc(b.dataset.id)}</b> 从隔离区恢复上架并通知作者？` });
          if (!cf) return;
          const rr = await admFetch(`/api/admin/v1/works/${encodeURIComponent(b.dataset.id)}/restore`, { method: "POST" });
          snack((rr.data && (rr.data.message || rr.data.error)) || "完成");
          if (rr.data && rr.data.ok) loadWorks();
        };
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
            ${it.visibility === "private" ? `<span class="adm-pill warn">私有推送</span>` : `<span class="adm-pill ok">公开</span>`}
            <span class="adm-pill">${esc(it.category)}</span>
            <span class="adm-pill">${it.sizeKb || 0} KB</span>
          </div>
          <div class="adm-row-meta">ID: ${esc(it.id)} · 发布者: <b class="adm-clickable wk-open-author" data-ref="${esc(it.authorToken || "OFFICIAL")}">${esc(it.publisher || it.author || "Tovi工作室")}</b>${(it.workAuthor && it.workAuthor !== (it.publisher || it.author)) ? ` · 作品作者: ${esc(it.workAuthor)}` : ""} · 下载 ${it.downloads || 0} · 赞 ${it.likes || 0} · 评 ${it.commentsCount || 0} · ${esc(it.createdAtText || "")}</div>
        </div>
        <div class="adm-row-ops">
          <mdui-button variant="outlined" size="small" class="wk-open-det" data-id="${esc(it.id)}">查看详情</mdui-button>
          <mdui-button variant="tonal" size="small" class="wk-takedown-btn" data-id="${esc(it.id)}" data-name="${esc(it.name)}">下架</mdui-button>
        </div>
      </div>
    `).join("");

    box.querySelectorAll(".wk-open-det").forEach((el) => { el.onclick = () => openAdminWorkDetail(el.dataset.id); });
    box.querySelectorAll(".wk-open-author").forEach((el) => { el.onclick = () => openAdminUserDetail(el.dataset.ref); });
    box.querySelectorAll(".wk-sel-cb").forEach((cb) => {
      cb.onchange = () => {
        if (cb.checked) state.selectedWorkIds.add(cb.dataset.id);
        else state.selectedWorkIds.delete(cb.dataset.id);
        syncBatchDlBtn();
      };
    });
    box.querySelectorAll(".wk-takedown-btn").forEach((b) => {
      b.onclick = async () => {
        const cf = await confirmDanger({
          title: `下架作品：${b.dataset.name}`,
          message: `下架后该作品将立即从大厅与手表端隐藏并移入隔离区，<b>系统会自动向作者消息中心发送您的下架理由</b>。`,
          needReason: true,
          reasonLabel: "下架理由（必填，将直接展示给作者）",
        });
        if (!cf) return;
        const tr = await admFetch(`/api/admin/v1/works/${encodeURIComponent(b.dataset.id)}/takedown`, {
          method: "POST", body: JSON.stringify({ reason: cf.reason }),
        });
        snack((tr.data && (tr.data.message || tr.data.error)) || "完成");
        if (tr.data && tr.data.ok) loadWorks();
      };
    });
  }

  // ==================== Rich Admin Work Detail Modal ====================
  async function openAdminWorkDetail(itemId) {
    const dlg = $("dlg-adm-work-detail");
    const body = $("adm-work-det-body");
    body.innerHTML = `<div class="adm-hint-line">正在读取作品详情与实时评论...</div>`;
    dlg.open = true;
    const r = await admFetch(`/api/admin/v1/works/${encodeURIComponent(itemId)}`);
    if (!r.data || !r.data.ok) {
      body.innerHTML = `<div class="adm-err-banner">${esc((r.data && r.data.error) || "读取作品详情失败")}</div>`;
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
      ${r.data.quarantined && td ? `<div class="adm-err-banner"><b>隔离区状态（已下架）</b>：由 ${esc(td.adminName)} 于 ${esc(td.takenDownAtText)} 下架，理由：${esc(td.reason)}</div>` : ""}
      <div class="adm-det-work-top">
        <img class="adm-det-work-prev" src="${esc(workThumb(it))}" alt="" />
        <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:19px;font-weight:800;">${esc(it.name || itemId)}</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;" class="adm-clickable" id="wd-open-author">
            <img class="adm-user-av" style="width:28px;height:28px;" src="${esc(it.authorAvatar || `/api/v1/avatar/${it.authorToken || "OFFICIAL"}.png`)}" alt="" />
            <b>${esc(it.author || "Tovi工作室")}</b>
            ${renderBadgeSvg(it.authorBadge)}
            <span class="adm-pill">点击查作者档案</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <span class="adm-pill">ID: ${esc(it.id)}</span>
            ${isRpkWork
              ? `<span class="adm-pill">RPK 快应用 · v${esc(it.versionName || "1.0.0")}</span><span class="adm-pill">${esc(it.packageName || "")}</span>`
              : `<span class="adm-pill">${esc(it.category)} · resType ${esc(it.resType)}</span><span class="adm-pill">resKey ${esc(it.resKey)}</span>`}
            <span class="adm-pill">${it.sizeKb || 0} KB</span>
            <span class="adm-pill">↓${it.downloads || 0} · ♥${it.likes || 0}</span>
          </div>
          <div class="adm-hint-line">${esc(it.desc || "暂无简介")}</div>
          <div class="adm-hint-line">实机社区反馈：可用 ${cs.okCount || 0} · 异常 ${cs.failCount || 0} ${cs.riskBanner ? `· <b style="color:rgb(var(--mdui-color-error));">${esc(cs.riskBanner)}</b>` : ""}</div>
        </div>
      </div>

      ${isRpkWork && rpkPreviews.length ? `
        <div style="margin:10px 0;">
          <div class="adm-det-sec-title">应用截图 (${rpkPreviews.length}/10)</div>
          <div style="display:flex;gap:8px;overflow-x:auto;padding:4px 0;">
            ${rpkPreviews.map((pv) => `<a href="${esc(pv.webUrl)}" target="_blank"><img src="${esc(pv.thumbUrl || pv.webUrl)}" style="width:76px;height:76px;border-radius:10px;object-fit:cover;border:1px solid rgba(0,0,0,.1);" alt="应用截图" /></a>`).join("")}
          </div>
        </div>` : ""}

      <div class="adm-det-ops-bar">
        ${r.data.quarantined
          ? (isSuper ? `<mdui-button id="wd-restore-btn" variant="filled" size="small">恢复上架</mdui-button>` : `<span class="adm-pill">仅超管可恢复</span>`)
          : `<mdui-button id="wd-takedown-btn" variant="filled" size="small">下架此作品</mdui-button>`}
        ${isRpkWork && (it.rpkUrl || it.rpkFallbackUrl) ? `<mdui-button variant="tonal" size="small" href="${esc(it.rpkUrl || it.rpkFallbackUrl)}" target="_blank">下载 .rpk 安装包</mdui-button>` : ""}
        ${!isRpkWork && it.resUrl ? `<mdui-button variant="tonal" size="small" href="${esc(it.resUrl)}" target="_blank">下载原 ZIP 包</mdui-button>` : ""}
        ${r.data.scaled320Url ? `<mdui-button variant="outlined" size="small" href="${esc(r.data.scaled320Url)}" target="_blank">下载 320×360 大屏包</mdui-button>` : ""}
        <mdui-button id="wd-ai-assess" variant="outlined" size="small">AI 风险核查</mdui-button>
      </div>

      <div>
        <div class="adm-det-sec-title">表友评论管理 (${cmts.length})</div>
        <div class="adm-list-stack">
          ${cmts.length ? cmts.map((c) => `
            <div class="adm-row-card" style="padding:10px 12px;">
              <img class="adm-user-av wd-cmt-user" style="width:34px;height:34px;" data-ref="${esc(c.authorToken || "OFFICIAL")}" src="${esc(c.avatarUrl || `/api/v1/avatar/${c.authorToken || "OFFICIAL"}.png`)}" alt="" />
              <div class="adm-row-main">
                <div class="adm-row-title" style="font-size:13px;">
                  <span class="adm-clickable wd-cmt-user" data-ref="${esc(c.authorToken || "OFFICIAL")}">${esc(c.author || "表友")}</span>
                  ${renderBadgeSvg(c.authorBadge)}
                  ${c.isWorkAuthor ? `<span class="adm-pill ok">作者</span>` : ""}
                  ${c.isReply ? `<span class="adm-pill warn">回复 @${esc(c.replyToAuthor || "原评论")}</span>` : ""}
                  <span class="adm-row-meta">${esc(c.createdAtText || "")}</span>
                </div>
                ${c.isReply && c.replyToSnippet ? `<div class="adm-cmt-reply-quote">↳ ${esc(c.replyToSnippet)}</div>` : ""}
                <div style="font-size:13px;margin-top:4px;">${esc(c.text || "")}</div>
              </div>
              <mdui-button variant="text" size="small" class="wd-del-cmt" data-cid="${esc(c.id)}">删除</mdui-button>
            </div>
          `).join("") : `<div class="adm-hint-line">暂无评论</div>`}
        </div>
      </div>
    `;

    const authEl = $("wd-open-author");
    if (authEl) authEl.onclick = () => { dlg.open = false; openAdminUserDetail(it.authorToken || "OFFICIAL"); };
    body.querySelectorAll(".wd-cmt-user").forEach((el) => { el.onclick = () => { dlg.open = false; openAdminUserDetail(el.dataset.ref); }; });
    if ($("wd-ai-assess")) {
      $("wd-ai-assess").onclick = () => openAiAssist("assess_work", JSON.stringify({ id: it.id, name: it.name, category: it.category, desc: it.desc, compat: cs, comments: cmts.slice(0, 6).map((x) => x.text) }), `请帮我快速评估作品「${it.name}」的合规与固件风险`);
    }
    if ($("wd-takedown-btn")) {
      $("wd-takedown-btn").onclick = async () => {
        const cf = await confirmDanger({ title: `下架作品：${it.name}`, message: "下架后将移入隔离区并自动向作者发送理由通知。", needReason: true });
        if (!cf) return;
        const tdUrl = isRpkWork ? `/api/admin/v1/rpk/${encodeURIComponent(it.id)}/takedown` : `/api/admin/v1/works/${encodeURIComponent(it.id)}/takedown`;
        const tr = await admFetch(tdUrl, { method: "POST", body: JSON.stringify({ reason: cf.reason }) });
        snack((tr.data && (tr.data.message || tr.data.error)) || "完成");
        if (tr.data && tr.data.ok) { dlg.open = false; loadWorks(); }
      };
    }
    if ($("wd-restore-btn")) {
      $("wd-restore-btn").onclick = async () => {
        const cf = await confirmDanger({ title: "恢复已下架作品", message: `确认恢复 <b>${esc(it.name)}</b> 上架？` });
        if (!cf) return;
        const rsUrl = isRpkWork ? `/api/admin/v1/rpk/${encodeURIComponent(it.id)}/restore` : `/api/admin/v1/works/${encodeURIComponent(it.id)}/restore`;
        const rr = await admFetch(rsUrl, { method: "POST" });
        snack((rr.data && (rr.data.message || rr.data.error)) || "完成");
        if (rr.data && rr.data.ok) { dlg.open = false; loadWorks(); }
      };
    }
    body.querySelectorAll(".wd-del-cmt").forEach((b) => {
      b.onclick = async () => {
        const cf = await confirmDanger({ title: "删除该条评论", message: "确认删除并留痕？", needReason: true });
        if (!cf) return;
        const dr = await admFetch(`/api/admin/v1/items/${encodeURIComponent(it.id)}/comments/${encodeURIComponent(b.dataset.cid)}`, { method: "DELETE", body: JSON.stringify({ reason: cf.reason }) });
        snack((dr.data && (dr.data.message || dr.data.error)) || "完成");
        if (dr.data && dr.data.ok) openAdminWorkDetail(it.id);
      };
    });
  }

  // ==================== Rich Admin User Detail Modal ====================
  async function openAdminUserDetail(ref) {
    const dlg = $("dlg-adm-user-detail");
    const body = $("adm-user-det-body");
    body.innerHTML = `<div class="adm-hint-line">正在读取用户完整档案与作品...</div>`;
    dlg.open = true;
    const r = await admFetch(`/api/admin/v1/users/${encodeURIComponent(ref)}`);
    if (!r.data || !r.data.ok) {
      body.innerHTML = `<div class="adm-err-banner">${esc((r.data && r.data.error) || "读取用户详情失败")}</div>`;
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
              ${ms.muted ? `<span class="adm-pill danger">禁言至 ${esc(ms.muteUntilText || "")}</span>` : ""}
            </div>
            <div class="adm-row-meta">${esc(u.publicId)} · 机型 ${esc(u.model || "-")} ${esc(u.firmware || "")} · 陪伴 ${u.joinedDays || 1} 天 · 活跃 ${esc(u.lastSeenText || "-")}</div>
            ${u.bio ? `<div style="font-size:13px;margin-top:4px;">${esc(u.bio)}</div>` : ""}
          </div>
        </div>
      </div>

      <div class="adm-det-stats">
        <div class="adm-det-stat"><b>${u.worksCount || 0}</b><span>总作品</span></div>
        <div class="adm-det-stat"><b>${u.rpkCount || 0}</b><span>RPK应用</span></div>
        <div class="adm-det-stat"><b>${u.followersCount || 0}</b><span>粉丝</span></div>
        <div class="adm-det-stat"><b>${u.followingCount || 0}</b><span>关注</span></div>
        <div class="adm-det-stat"><b>${u.totalLikes || 0}</b><span>获赞</span></div>
        <div class="adm-det-stat"><b>${u.totalDownloads || 0}</b><span>下载</span></div>
        <div class="adm-det-stat"><b style="color:${(u.violationTotal || (u.violations || []).length) ? "rgb(var(--mdui-color-error))" : "inherit"}">${u.violationTotal ?? (u.violations || []).length}</b><span>累计违规</span></div>
      </div>

      ${(u.rpkApps && u.rpkApps.length) ? `<div style="margin:10px 0;"><div style="font-size:13px;font-weight:700;margin-bottom:6px;">发布的 RPK 快应用 (${u.rpkApps.length})</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${u.rpkApps.map((a) => `<span class="adm-pill">${esc(a.name)} · ${esc(a.packageName)} v${esc(a.versionName || "1.0.0")}</span>`).join("")}</div></div>` : ""}

      ${u.suspension ? `<div class="adm-danger-box"><b>⛔ 账号当前处于暂停状态（${esc(u.suspension.expiresAtText)}）：</b>${esc(u.suspension.reason)}（单号 ${esc(u.suspension.sanctionId)}）</div>` : ""}
      ${u.uploadBan ? `<div class="adm-danger-box"><b>🚫 上传接口当前处于封禁状态（${esc(u.uploadBan.expiresAtText)}）：</b>${esc(u.uploadBan.reason)}</div>` : ""}
      ${sp ? `<div class="adm-secret-box"><b>超管专属隐私审计视图：</b>绑定码 <code>${esc(sp.bindCode)}</code> · 设备识别码 <code>${esc(u.deviceIdMasked || "-")}</code> · 官网邮箱 ${esc(sp.emailMasked)} · 官网 2FA ${sp.totpEnabled ? "已开" : "未开"}</div>` : ""}

      <div class="adm-det-ops-bar">
        ${ms.muted
          ? `<mdui-button id="ud-unmute-btn" variant="filled" size="small">解除禁言</mdui-button>`
          : `<mdui-button id="ud-mute-btn" variant="outlined" size="small">自定义禁言(1~72h)</mdui-button>`}
        ${u.suspension
          ? `<mdui-button id="ud-lift-sus-btn" variant="filled" size="small">解除账号暂停</mdui-button>`
          : `<mdui-button id="ud-sus-btn" variant="outlined" size="small" style="color:#DC2626;">暂停账号(双锁)</mdui-button>`}
        ${u.uploadBan
          ? `<mdui-button id="ud-lift-ub-btn" variant="tonal" size="small">解除上传封禁</mdui-button>`
          : `<mdui-button id="ud-ub-btn" variant="outlined" size="small">封禁上传(1~144h/永久)</mdui-button>`}
        <mdui-button id="ud-notify-btn" variant="tonal" size="small">发送治理站内信</mdui-button>
        <mdui-button class="ud-badge-btn" data-tier="4" variant="outlined" size="small">授紫标</mdui-button>
        <mdui-button class="ud-badge-btn" data-tier="3" variant="outlined" size="small">授绿标</mdui-button>
        ${isSuper ? `<mdui-button class="ud-badge-btn" data-tier="2" variant="outlined" size="small">授蓝标</mdui-button>` : ""}
        ${isSuper && u.badge ? `<mdui-button class="ud-badge-btn" data-tier="0" variant="text" size="small">撤销认证</mdui-button>` : ""}
      </div>

      <div>
        <div class="adm-det-sec-title">Ta 的作品 (${works.length}，点击查看详情或下架)</div>
        ${works.length ? `<div class="adm-det-works-grid">${works.slice(0, 12).map((w) => `
          <div class="adm-det-mini-work ud-open-work" data-id="${esc(w.id)}">
            <img src="${esc(workThumb(w))}" alt="" />
            <div class="mw-info">
              <div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(w.name)}</div>
              <div style="color:rgb(var(--mdui-color-on-surface-variant));">${esc(w.category)} · ↓${w.downloads || 0}</div>
            </div>
          </div>
        `).join("")}</div>` : `<div class="adm-hint-line">暂无公开作品</div>`}
      </div>

      ${((u.violations || []).length || (u.violationTotal || 0) > 0) ? `
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <div class="adm-det-sec-title" style="margin:0;">安全引擎违规证据详情（共 ${u.violationTotal ?? u.violations.length} 次 · 近24h ${(u.violationStats && u.violationStats.v24h) || 0} 次 · 近30天 ${(u.violationStats && u.violationStats.v30d) || 0} 次）</div>
            <mdui-button id="ud-ai-audit-btn" variant="tonal" size="small">AI 深度研判 / 复核误杀</mdui-button>
          </div>
          ${ms.muteReason ? `<div class="adm-hint-line" style="color:rgb(var(--mdui-color-error));margin-bottom:6px;"><b>当前禁言原因：</b>${esc(ms.muteReason)}（预计 ${esc(ms.muteUntilText || "-")} 解除）</div>` : ""}
          <div class="adm-viol-stack">
            ${(u.violations || []).length ? u.violations.map((v) => `
              <div class="adm-viol-item">
                <div class="adm-viol-head">
                  <span class="adm-pill danger">${esc(v.category || "安全拦截")}</span>
                  <span class="adm-pill warn">${esc(v.scene || "社区内容")}</span>
                  ${v.triggeredMute ? `<span class="adm-pill danger">触发禁言 ${v.muteHours || ""}h</span>` : ""}
                  <span class="adm-pill">${esc(v.sourceLabel || "安全引擎")}</span>
                  <span class="adm-row-meta" style="margin-left:auto;">${esc(v.tsText || "-")}</span>
                </div>
                <div class="adm-viol-reason"><b>判定原因：</b>${esc(v.reason || "未通过内容安全审查")}</div>
                ${v.snippet ? `<div class="adm-viol-quote">「${esc(v.snippet)}」</div>` : `<div class="adm-row-meta">（历史旧版日志未保存触发原文）</div>`}
                ${(v.itemId || v.itemName) ? `<div class="adm-row-meta" style="margin-top:4px;">关联作品：<a href="javascript:void(0)" class="ud-open-work" data-id="${esc(v.itemId)}" style="color:rgb(var(--mdui-color-primary));font-weight:700;">${esc(v.itemName || v.itemId)} (${esc(v.itemId)})</a></div>` : ""}
              </div>
            `).join("") : `<div class="adm-hint-line">该用户有 ${u.violationTotal} 次早期违规计数，历史明细已被轮转归档。</div>`}
          </div>
        </div>
      ` : ""}

      <div>
        <div class="adm-det-sec-title">近期发表的评论 (${cmts.length})</div>
        <div class="adm-list-stack">
          ${cmts.length ? cmts.slice(0, 10).map((c) => `
            <div class="adm-row-card" style="padding:8px 12px;">
              <div class="adm-row-main">
                <div class="adm-row-title" style="font-size:12.5px;">
                  <span class="adm-cmt-work-pill ud-open-work" data-id="${esc(c.itemId)}">
                    <img src="${esc(c.itemPreviewUrl || "/assets/logo_128.png")}" alt="" />
                    <span>${esc(c.itemName)}</span>
                  </span>
                  ${c.isReply ? `<span class="adm-pill warn">回复 @${esc(c.replyToAuthor || "原评论")}</span>` : ""}
                  <span class="adm-row-meta">${esc(c.createdAtText || "")}</span>
                </div>
                ${c.isReply && c.replyToSnippet ? `<div class="adm-cmt-reply-quote">↳ ${esc(c.replyToSnippet)}</div>` : ""}
                <div style="font-size:13px;margin-top:4px;">${esc(c.text || "")}</div>
              </div>
              <mdui-button variant="text" size="small" class="ud-del-cmt" data-iid="${esc(c.itemId)}" data-cid="${esc(c.id)}">删除</mdui-button>
            </div>
          `).join("") : `<div class="adm-hint-line">暂无评论记录</div>`}
        </div>
      </div>
    `;

    body.querySelectorAll(".ud-open-work").forEach((el) => {
      el.onclick = () => { dlg.open = false; openAdminWorkDetail(el.dataset.id); };
    });
    if ($("ud-sus-btn")) {
      $("ud-sus-btn").onclick = () => openSuspendAccountModal(u);
    }
    if ($("ud-lift-sus-btn")) {
      $("ud-lift-sus-btn").onclick = async () => {
        const b = $("ud-lift-sus-btn");
        if (b.loading) return;
        b.loading = true;
        try {
          const r = await admFetch("/api/admin/v1/sanctions/lift-suspension", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sanctionId: u.suspension.sanctionId, ref: u.publicId, note: "管理员手动解除账号暂停" }),
          });
          snack((r.data && (r.data.message || r.data.error)) || "操作完成");
          if (r.data && r.data.ok) openAdminUserDetail(u.publicId);
        } catch (e) {
          snack("解除暂停请求失败：" + (e && e.message ? e.message : "网络异常"));
        } finally { b.loading = false; }
      };
    }
    if ($("ud-ub-btn")) {
      $("ud-ub-btn").onclick = () => openUploadBanModal(u);
    }
    if ($("ud-lift-ub-btn")) {
      $("ud-lift-ub-btn").onclick = async () => {
        const b = $("ud-lift-ub-btn");
        if (b.loading) return;
        b.loading = true;
        try {
          const r = await admFetch("/api/admin/v1/sanctions/lift-upload-ban", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ banId: u.uploadBan.banId, ref: u.publicId }),
          });
          snack((r.data && (r.data.message || r.data.error)) || "操作完成");
          if (r.data && r.data.ok) openAdminUserDetail(u.publicId);
        } catch (e) {
          snack("解除上传封禁请求失败：" + (e && e.message ? e.message : "网络异常"));
        } finally { b.loading = false; }
      };
    }
    if ($("ud-ai-audit-btn")) {
      $("ud-ai-audit-btn").onclick = () => {
        const vSummary = (u.violations || []).slice(0, 8).map((v) => `[${v.tsText}] ${v.category}@${v.scene} | 原因:${v.reason} | 原文:${v.snippet}`).join("\n");
        openAiAssist(
          "user_risk_audit",
          `用户:${u.nickname} (${u.publicId}) 累计违规:${u.violationTotal || 0}次 禁言状态:${ms.muted ? "禁言中至" + ms.muteUntilText : "未禁言"}\n违规明细:\n${vSummary}`,
          `请深度研判用户「${u.nickname}」(${u.publicId})的违规记录：逐条分析是否真实违规或存在AI误杀，并给出是否需要禁言/解禁及站内信建议。`
        );
      };
    }
    if ($("ud-unmute-btn")) {
      $("ud-unmute-btn").onclick = async () => {
        const mr = await admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/unmute`, { method: "POST" });
        snack((mr.data && (mr.data.message || mr.data.error)) || "完成");
        if (mr.data && mr.data.ok) { openAdminUserDetail(u.publicId); loadUsers(); }
      };
    }
    if ($("ud-mute-btn")) {
      $("ud-mute-btn").onclick = async () => {
        const cfg = await openMuteUserDialog(u.nickname);
        if (!cfg) return;
        const mr = await admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/mute`, {
          method: "POST", body: JSON.stringify({ hours: cfg.hours, reason: cfg.reason }),
        });
        snack((mr.data && (mr.data.message || mr.data.error)) || "完成");
        if (mr.data && mr.data.ok) { openAdminUserDetail(u.publicId); loadUsers(); }
      };
    }
    if ($("ud-notify-btn")) {
      $("ud-notify-btn").onclick = async () => {
        const cf = await confirmDanger({
          title: `向 ${u.nickname} 发送官方治理通知`,
          message: "消息将直接送达对方手表端与网页端消息中心并写入审计留痕。",
          needReason: true, reasonLabel: "站内信正文内容（必填，不少于 4 字）",
        });
        if (!cf) return;
        const nr = await admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/notify`, {
          method: "POST", body: JSON.stringify({ title: "Tovi 管理团队治理通知", body: cf.reason }),
        });
        snack((nr.data && (nr.data.message || nr.data.error)) || "完成");
      };
    }
    body.querySelectorAll(".ud-badge-btn").forEach((b) => {
      b.onclick = async () => {
        const tier = Number(b.dataset.tier || 0);
        const cf = await confirmDanger({ title: tier ? `授予 L${tier} 认证` : "撤销认证标签", message: `确认为 <b>${esc(u.nickname)}</b> 更新认证标签？` });
        if (!cf) return;
        const br = await admFetch(`/api/admin/v1/users/${encodeURIComponent(u.publicId)}/badge`, { method: "POST", body: JSON.stringify({ tier }) });
        snack((br.data && (br.data.message || br.data.error)) || "完成");
        if (br.data && br.data.ok) { openAdminUserDetail(u.publicId); loadUsers(); }
      };
    });
    body.querySelectorAll(".ud-del-cmt").forEach((b) => {
      b.onclick = async () => {
        const cf = await confirmDanger({ title: "删除评论", message: "确认删除该条评论？", needReason: true });
        if (!cf) return;
        const dr = await admFetch(`/api/admin/v1/items/${encodeURIComponent(b.dataset.iid)}/comments/${encodeURIComponent(b.dataset.cid)}`, { method: "DELETE", body: JSON.stringify({ reason: cf.reason }) });
        snack((dr.data && (dr.data.message || dr.data.error)) || "完成");
        if (dr.data && dr.data.ok) openAdminUserDetail(u.publicId);
      };
    });
  }

  // ==================== View 3: Applications Approval ====================
  async function loadApplications() {
    const box = $("ap-list");
    box.innerHTML = `<div class="adm-hint-line">加载申请表中...</div>`;
    const r = await admFetch(`/api/admin/v1/applications?kind=${encodeURIComponent(state.apKind)}&status=${encodeURIComponent(state.apStatus)}`);
    const arr = (r.data && r.data.applications) || [];
    if (!arr.length) {
      box.innerHTML = `<div class="adm-hint-line">当前筛选条件下暂无申请记录</div>`;
      return;
    }
    const labelMap = {
      workIds: "代表作品 ID", specialty: "创作领域", originalityStatement: "原创与版权声明",
      portfolioHighlight: "代表作亮点阐述", techStack: "技术栈", repoOrWorkLinks: "仓库/代码工坊证明",
      technicalContribution: "开发与社区技术贡献", contributionType: "核心贡献类别",
      evidenceSummary: "核心贡献证据", referenceOrHistory: "官方对接/历史记录",
      detailedStatement: "详细贡献综述", contactEmail: "联系 QQ 邮箱",
      orgType: "官方申请主体类型", orgName: "团队/工作室/项目全称", leaderName: "负责人称呼",
      publicProofLinks: "公开外部背书链接", representativeWorks: "代表作品与生态成果",
      ownershipVerification: "公开平台归属核验方案", securityResponsePlan: "安全应急响应机制",
      pledgeOriginal: "原创合法授权承诺", pledgeAudit: "配合安全审计承诺", pledgeAccountSecurity: "账号强安全保护承诺",
      desiredAdminName: "期望管理员名", qqEmail: "接收密钥 QQ 邮箱", onlineSchedule: "每日在线时段",
      experience: "社区审核与管理经验", scenarioAnswer: "情景应急考核作答", securityPledge: "已签署安全保密承诺",
    };
    box.innerHTML = arr.map((a) => {
      const ansHtml = Object.entries(a.answers || {}).map(([k, v]) => `<div><b>${esc(labelMap[k] || k)}：</b>${esc(Array.isArray(v) ? v.join(", ") : (v === true ? "已勾选同意" : v))}</div>`).join("");
      const isPending = a.status === "pending";
      return `
        <div class="adm-row-card">
          <img class="adm-user-av ap-open-user" data-ref="${esc(a.applicantPublicId)}" src="${esc(a.applicantAvatar || `/api/v1/avatar/${a.applicantPublicId}.png`)}" alt="" />
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-clickable ap-open-user" data-ref="${esc(a.applicantPublicId)}">${esc(a.applicantName)}</span>
              <span class="adm-pill warn">${esc(a.badgeName || a.kind)}${(a.badgeType === "official_l1" || Number(a.badgeTier) === 1) ? " · 仅超管审批" : ""}</span>
              <span class="adm-pill adm-copy-chip" data-copy="${esc(a.applicantPublicId)}" data-copy-lbl="公开ID">${esc(a.applicantPublicId)}</span>
            </div>
            <div class="adm-row-meta">单号 ${esc(a.id)} · 提交于 ${esc(a.createdAtText)} ${a.reviewedByName ? `· 审批人 ${esc(a.reviewedByName)}` : ""}</div>
            <div class="adm-app-answers">${ansHtml}</div>
            ${a.reviewNote ? `<div class="adm-row-meta" style="margin-top:8px;">审批备注：${esc(a.reviewNote)}</div>` : ""}
          </div>
          <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
            <mdui-button variant="text" size="small" class="ap-open-user" data-ref="${esc(a.applicantPublicId)}">查申请人主页</mdui-button>
            <mdui-button variant="outlined" size="small" class="ap-ai-btn" data-id="${esc(a.id)}">Tovi AI助手研判</mdui-button>
            ${isPending && !((a.badgeType === "official_l1" || Number(a.badgeTier) === 1) && state.admin && state.admin.role !== "super_admin") ? `
              <mdui-button variant="filled" size="small" class="ap-approve-btn" data-id="${esc(a.id)}" data-kind="${esc(a.kind)}" data-name="${esc(a.applicantName)}">批准通过</mdui-button>
              <mdui-button variant="tonal" size="small" class="ap-reject-btn" data-id="${esc(a.id)}" data-name="${esc(a.applicantName)}">驳回申请</mdui-button>
            ` : (isPending ? `<span class="adm-pill danger">仅超管可批复</span>` : "")}
          </div>
        </div>
      `;
    }).join("");

    const byId = {};
    arr.forEach((x) => { byId[x.id] = x; });
    box.querySelectorAll(".ap-open-user").forEach((el) => { el.onclick = () => openAdminUserDetail(el.dataset.ref); });
    box.querySelectorAll(".adm-copy-chip").forEach((el) => { el.onclick = () => copyText(el.dataset.copy, el.dataset.copyLbl); });

    box.querySelectorAll(".ap-ai-btn").forEach((b) => {
      b.onclick = () => {
        const a = byId[b.dataset.id];
        openAiAssist("review_application", JSON.stringify(a, null, 2), `请帮我严谨研判申请人「${a.applicantName}」的「${a.badgeName}」申请表，给出核查要点与通过/驳回建议`);
      };
    });
    box.querySelectorAll(".ap-approve-btn").forEach((b) => {
      b.onclick = async () => {
        const isAdm = b.dataset.kind === "sub_admin";
        const cf = await confirmDanger({
          title: isAdm ? "批准成为后台子管理员（高危）" : "批准授予开发者认证标签",
          message: isAdm
            ? `批准后系统将自动为 <b>${esc(b.dataset.name)}</b> 生成 <b>16位登录ID + 32位登录密钥（24小时有效）</b> 并发送至对方 QQ 邮箱，同时创建专属官方管理员账号并绑定其手表。`
            : `批准后将立即为 <b>${esc(b.dataset.name)}</b> 授予对应认证标签并通知其消息中心。`,
          needReason: true,
          reasonLabel: "审批通过备注（将通知申请人）",
          confirmWord: isAdm ? "APPROVE" : "",
        });
        if (!cf) return;
        const rr = await admFetch(`/api/admin/v1/applications/${encodeURIComponent(b.dataset.id)}/review`, {
          method: "POST", body: JSON.stringify({ decision: "approve", note: cf.reason }),
        });
        if (rr.data && rr.data.ok) {
          snack("审批通过已完成");
          if (rr.data.oneTimeCredentials) {
            const c = rr.data.oneTimeCredentials;
            showOneTimeCreds("子管理员专属入口与 16+32 一次性初始凭据（24小时内有效）", `
              <div>QQ 邮箱投递状态：<b>${rr.data.emailSent ? "已将专属后台地址与凭据一并发送至申请人 QQ 邮箱" : ("邮件发送异常：" + esc(rr.data.emailError || ""))}</b></div>
              ${c.portalUrl ? `<div class="adm-secret-box">专属后台面板地址：<b><code>${esc(c.portalUrl)}</code></b></div>` : ""}
              <div class="adm-secret-box">16位登录 ID：<b><code>${esc(c.loginId)}</code></b></div>
              <div class="adm-secret-box">32位登录密钥：<b><code>${esc(c.loginKey)}</code></b></div>
              <div class="adm-hint-line">注意：该凭据明文仅展示这一次！若对方 24 小时内未首次登录，系统将自动永久销毁。</div>
            `);
          }
          loadApplications();
        } else {
          snack((rr.data && rr.data.error) || "审批失败");
        }
      };
    });
    box.querySelectorAll(".ap-reject-btn").forEach((b) => {
      b.onclick = async () => {
        const cf = await confirmDanger({
          title: `驳回申请：${b.dataset.name}`,
          message: "请填写清晰的驳回说明，以便申请人补充材料后重新提交。",
          needReason: true,
          reasonLabel: "驳回原因（必填）",
        });
        if (!cf) return;
        const rr = await admFetch(`/api/admin/v1/applications/${encodeURIComponent(b.dataset.id)}/review`, {
          method: "POST", body: JSON.stringify({ decision: "reject", note: cf.reason }),
        });
        snack((rr.data && (rr.data.message || rr.data.error)) || "完成");
        if (rr.data && rr.data.ok) loadApplications();
      };
    });
  }

  // ==================== View 4: Studio / Admin Account ====================
  async function loadStudio() {
    const r = await admFetch("/api/admin/v1/studio/profile");
    if (!r.data || !r.data.ok) return;
    const prof = r.data.profile || {};
    const isOff = r.data.accountType === "official";
    $("st-nick-display").textContent = prof.nickname || "Tovi工作室";
    if ($("st-svg-badge-lbl")) $("st-svg-badge-lbl").textContent = (r.data.badge && r.data.badge.label) || (isOff ? "官方认证" : "官方管理员");
    $("st-avatar-img").src = prof.avatarUrl || "/assets/logo_128.png";
    mountIcons($("adm-view-studio"));
    $("st-name-input").value = prof.nickname || "";
    $("st-name-input").disabled = !r.data.canRename;
    $("st-name-input").helper = isOff ? "Tovi工作室官方名称已永久锁定，不可修改" : "子管理员实行有限改名（14 天一次），禁止冒充官方工作室";
    $("st-bio-input").value = prof.bio || "";
    $("st-bound-watch-tip").textContent = state.admin.boundWatchCode
      ? `私密绑定手表（仅自己可见）：${state.admin.boundWatchCode}`
      : "当前账号未绑定手表";
  }

  // ==================== View 5: Users ====================
  async function loadUsers() {
    const q = ($("us-search-input").value || "").trim();
    const box = $("us-list");
    box.innerHTML = `<div class="adm-hint-line">检索用户中...</div>`;
    const r = await admFetch(`/api/admin/v1/users?q=${encodeURIComponent(q)}&filter=${encodeURIComponent(state.usFilter)}&sort=${encodeURIComponent(state.usSort)}&page=${state.usPage}&pageSize=25`);
    const arr = (r.data && r.data.users) || [];
    state.usTotalPages = (r.data && r.data.totalPages) || 1;
    state.usPage = (r.data && r.data.page) || 1;
    if (r.data && r.data.counts) {
      const c = r.data.counts;
      if ($("us-flt-all")) $("us-flt-all").textContent = `全部 (${c.all ?? 0})`;
      if ($("us-flt-badged")) $("us-flt-badged").textContent = `已认证 (${c.badged ?? 0})`;
      if ($("us-flt-muted")) $("us-flt-muted").textContent = `禁言中 (${c.muted ?? 0})`;
      if ($("us-flt-violated")) $("us-flt-violated").textContent = `有违规 (${c.violated ?? 0})`;
    }
    const pager = $("us-pager");
    if (pager) {
      pager.classList.toggle("hidden", !((r.data && r.data.total > 25)));
      if ($("us-page-info")) $("us-page-info").textContent = `第 ${state.usPage} / ${state.usTotalPages} 页（共 ${(r.data && r.data.total) || arr.length} 人）`;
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
            <span class="adm-pill adm-copy-chip" data-copy="${esc(u.publicId)}" data-copy-lbl="公开ID" title="点击复制">${esc(u.publicId)}</span>
            ${u.rpkCount ? `<span class="adm-pill">RPK ${u.rpkCount}</span>` : ""}
            ${u.muted ? `<span class="adm-pill danger">禁言至 ${esc(u.muteUntilText)}</span>` : ""}
          </div>
          <div class="adm-row-meta">机型：${esc(u.model || "-")} ${esc(u.firmware || "")} · 陪伴 ${u.joinedDays || 1} 天 · 违规 ${u.violations || 0} 次 · 最近活跃 ${esc(u.lastSeenText || "-")}</div>
        </div>
        <div class="adm-row-ops">
          <mdui-button variant="tonal" size="small" class="us-open-det" data-ref="${esc(u.publicId)}">查看详情</mdui-button>
          ${u.muted
            ? `<mdui-button variant="outlined" size="small" class="us-unmute" data-ref="${esc(u.publicId)}">解除禁言</mdui-button>`
            : `<mdui-button variant="outlined" size="small" class="us-mute" data-ref="${esc(u.publicId)}" data-name="${esc(u.nickname)}">禁言</mdui-button>`}
          <mdui-button variant="text" size="small" class="us-badge" data-ref="${esc(u.publicId)}" data-tier="4">紫标</mdui-button>
          <mdui-button variant="text" size="small" class="us-badge" data-ref="${esc(u.publicId)}" data-tier="3">绿标</mdui-button>
          ${isSuper ? `<mdui-button variant="text" size="small" class="us-badge" data-ref="${esc(u.publicId)}" data-tier="2">蓝标</mdui-button>` : ""}
        </div>
      </div>
    `).join("") : `<div class="adm-hint-line">未匹配到用户</div>`;
    box.querySelectorAll(".us-open-det").forEach((el) => { el.onclick = () => openAdminUserDetail(el.dataset.ref); });
    box.querySelectorAll(".adm-copy-chip").forEach((el) => { el.onclick = () => copyText(el.dataset.copy, el.dataset.copyLbl); });

    box.querySelectorAll(".us-mute").forEach((b) => {
      b.onclick = async () => {
        const cfg = await openMuteUserDialog(b.dataset.name);
        if (!cfg) return;
        const mr = await admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/mute`, {
          method: "POST", body: JSON.stringify({ hours: cfg.hours, reason: cfg.reason }),
        });
        snack((mr.data && (mr.data.message || mr.data.error)) || "完成");
        if (mr.data && mr.data.ok) loadUsers();
      };
    });
    box.querySelectorAll(".us-unmute").forEach((b) => {
      b.onclick = async () => {
        const mr = await admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/unmute`, { method: "POST" });
        snack((mr.data && (mr.data.message || mr.data.error)) || "完成");
        if (mr.data && mr.data.ok) loadUsers();
      };
    });
    box.querySelectorAll(".us-badge").forEach((b) => {
      b.onclick = async () => {
        const tier = Number(b.dataset.tier || 0);
        const cf = await confirmDanger({ title: tier ? `授予 L${tier} 认证标签` : "撤销认证标签", message: "确认变更该用户的官方认证标签？操作将被审计留痕并支持超管撤销。" });
        if (!cf) return;
        const br = await admFetch(`/api/admin/v1/users/${encodeURIComponent(b.dataset.ref)}/badge`, {
          method: "POST", body: JSON.stringify({ tier }),
        });
        snack((br.data && (br.data.message || br.data.error)) || "完成");
        if (br.data && br.data.ok) loadUsers();
      };
    });
  }

  // ==================== View 6: Security Audit, Violations Stream, Rollback, Team & Appeals ====================
  async function loadSecurity() {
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
      const r = await admFetch(`/api/admin/v1/violations?limit=120${qParam}${mParam}`);
      if (!r.data || !r.data.ok) return;
      const sm = r.data.summary || {};
      const evs = r.data.events || [];
      const sumHtml = `<div class="adm-hint-line" style="margin-bottom:6px;">全站违规事件共 <b>${sm.totalEvents || 0}</b> 条 · 涉及 <b>${sm.violatedUsers || 0}</b> 名用户 · 近 24h 新增 <b>${sm.events24h || 0}</b> 条 · 当前禁言中 <b>${sm.mutedNow || 0}</b> 人</div>`;
      $("sec-pane-violations").innerHTML = sumHtml + (evs.length ? evs.map((ev) => `
        <div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill danger">${esc(ev.category || "安全拦截")}</span>
              <span class="adm-pill warn">${esc(ev.scene || "社区内容")}</span>
              <b class="adm-clickable sec-v-user" data-uid="${esc(ev.userPublicId)}">${esc(ev.userNickname)} (${esc(ev.userPublicId)})</b>
              ${ev.triggeredMute ? `<span class="adm-pill danger">触发禁言 ${ev.muteHours || ""}h</span>` : ""}
              ${ev.userMuted ? `<span class="adm-pill warn">当前禁言中</span>` : ""}
              <span class="adm-pill">${esc(ev.sourceLabel || "安全引擎")}</span>
            </div>
            <div class="adm-row-meta">${esc(ev.tsText || "-")} · 该用户累计违规 ${ev.userTotalViolations || 0} 次${ev.itemName ? ` · 关联作品：${esc(ev.itemName)} (${esc(ev.itemId)})` : ""}</div>
            <div class="adm-viol-reason" style="margin-top:6px;"><b>违规原因：</b>${esc(ev.reason || "未通过内容安全审查")}</div>
            ${ev.snippet ? `<div class="adm-viol-quote">「${esc(ev.snippet)}」</div>` : ""}
          </div>
          <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
            <mdui-button variant="tonal" size="small" class="sec-v-user" data-uid="${esc(ev.userPublicId)}">用户档案</mdui-button>
            <mdui-button variant="outlined" size="small" class="sec-v-ai" data-uid="${esc(ev.userPublicId)}" data-unick="${esc(ev.userNickname)}" data-cat="${esc(ev.category)}" data-scene="${esc(ev.scene)}" data-rsn="${esc(ev.reason)}" data-snip="${esc(ev.snippet)}">AI 复核</mdui-button>
          </div>
        </div>
      `).join("") : `<div class="adm-hint-line">暂无符合条件的违规记录</div>`);
      $("sec-pane-violations").querySelectorAll(".sec-v-user").forEach((el) => {
        el.onclick = () => openAdminUserDetail(el.dataset.uid);
      });
      $("sec-pane-violations").querySelectorAll(".sec-v-ai").forEach((el) => {
        el.onclick = () => {
          openAiAssist(
            "user_risk_audit",
            `用户:${el.dataset.unick} (${el.dataset.uid})\n违规分类:${el.dataset.cat}\n场景:${el.dataset.scene}\n判定原因:${el.dataset.rsn}\n触发原文:${el.dataset.snip}`,
            `请复核用户「${el.dataset.unick}」(${el.dataset.uid})这条「${el.dataset.cat}」违规记录：结合其历史记录判断是否属于AI误杀，以及建议的处置方式。`
          );
        };
      });
      return;
    }
    if (state.secTab === "audit") {
      const aq = ($("sec-audit-q") && $("sec-audit-q").value || "").trim();
      const admParam = (isSuper && state.secAdminFilter) ? `&adminId=${encodeURIComponent(state.secAdminFilter)}` : "";
      const qParam = aq ? `&q=${encodeURIComponent(aq)}` : "";
      const fChip = $("sec-admin-filter-chip");
      if (fChip) {
        fChip.classList.toggle("hidden", !state.secAdminFilter);
        if (state.secAdminFilter) fChip.textContent = `只看: ${state.secAdminFilterName || state.secAdminFilter}`;
      }
      const r = await admFetch(`/api/admin/v1/audit?limit=120${state.secOnlyRev ? "&reversible=1" : ""}${admParam}${qParam}`);
      if (!r.data || !r.data.ok) return;
      const ch = r.data.chain || {};
      const cb = $("sec-chain-badge");
      cb.textContent = ch.ok ? `SHA-256 哈希链完整 (${ch.count} 条)` : `哈希链异常 (#${ch.brokenAt})`;
      cb.className = ch.ok ? "adm-chain-ok" : "adm-chain-bad";
      const logs = r.data.logs || [];
      $("sec-pane-audit").innerHTML = logs.length ? logs.map((e) => `
        <div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill ${e.severity === "danger" ? "danger" : (e.severity === "warn" ? "warn" : "")}">${esc(fmtAuditAction(e.action))}</span>
              <span>${esc(e.summaryDisplay || e.summary)}</span>
              ${e.targetUserPublicId ? `<span class="adm-pill adm-clickable sec-aud-user" data-uid="${esc(e.targetUserPublicId)}">用户：${esc(e.targetUserNickname || e.targetUserPublicId)}</span>` : ""}
              ${e.rolledBack ? `<span class="adm-pill ok">已被 ${esc(e.rolledBackBy)} 撤销</span>` : ""}
            </div>
            <div class="adm-row-meta">#${e.seq} · ${esc(e.adminName)} (${e.role === "super_admin" ? "超管" : (e.role === "sub_admin" ? "子管" : e.role)}) · ${esc(e.tsText)} · IP ${esc(e.ip || "-")} ${e.reason ? `· 理由: ${esc(e.reason)}` : ""}</div>
          </div>
          <div class="adm-row-ops">
            ${isSuper && e.reversible && !e.rolledBack ? `<mdui-button variant="tonal" size="small" class="sec-undo-btn" data-id="${esc(e.id)}">一键撤销</mdui-button>` : ""}
          </div>
        </div>
      `).join("") : `<div class="adm-hint-line">暂无日志</div>`;
      $("sec-pane-audit").querySelectorAll(".sec-aud-user").forEach((el) => {
        el.onclick = () => openAdminUserDetail(el.dataset.uid);
      });
      $("sec-pane-audit").querySelectorAll(".sec-undo-btn").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "撤销该条后台操作", message: `确认回滚审计记录 <b>${esc(b.dataset.id)}</b>？系统将自动还原作品/禁言/标签状态并留痕。` });
          if (!cf) return;
          const ur = await admFetch(`/api/admin/v1/audit/${encodeURIComponent(b.dataset.id)}/rollback`, { method: "POST" });
          snack((ur.data && (ur.data.message || ur.data.error)) || "完成");
          if (ur.data && ur.data.ok) loadSecurity();
        };
      });
    } else if (state.secTab === "team" && isSuper) {
      const r = await admFetch("/api/admin/v1/admins");
      const arr = (r.data && r.data.admins) || [];
      $("sec-pane-team").innerHTML = arr.map((a) => {
        const expTxt = a.status === "pending_first_login" ? `（24h激活剩余 ${Math.ceil((a.pendingExpireSec || 0) / 3600)}h）` : "";
        const evs = a.recentRiskEvents || [];
        const riskHtml = evs.length ? `<div class="adm-risk-box"><b>近期风控信号 (${evs.length})：</b>${evs.slice(-4).map((e) => `<div>• [${esc(e.tsText)}] <b>${esc(e.type)}</b> (+${e.weight}分) ${esc(e.detail)}</div>`).join("")}</div>` : "";
        return `
          <div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span>${esc(a.displayName)}</span>
                <span class="adm-pill ${a.role === "super_admin" ? "warn" : ""}">${esc(a.roleLabel)}</span>
                <span class="adm-pill ${a.status === "active" ? "ok" : (a.status === "banned" || a.status === "revoked" ? "danger" : "warn")}">${esc(a.status)}${expTxt}</span>
                <span class="adm-pill ${a.riskScore >= 45 ? "danger" : ""}">风险分 ${a.riskScore || 0}</span>
              </div>
              <div class="adm-row-meta">ID: ${esc(a.adminId)} · 登录ID: ${esc(a.loginIdMasked)} · 最近登录: ${esc(a.lastLoginAtText)} · 独立邮箱:${a.adminEmailVerified ? "✓" : "✗"} · 独立2FA:${a.adminTotpEnabled ? "✓" : "✗"}</div>
              ${a.banInfo ? `<div class="adm-row-meta" style="color:rgb(var(--mdui-color-error));">封禁详情：${esc(a.banInfo.reason)} (${esc(a.banInfo.untilText || "")})</div>` : ""}
              ${riskHtml}
            </div>
            <div class="adm-row-ops">
              <mdui-button variant="tonal" size="small" class="tm-view-audit" data-id="${esc(a.adminId)}" data-name="${esc(a.displayName)}">查看留痕</mdui-button>
              ${a.role === "sub_admin" && a.status !== "revoked" ? (
                a.status === "banned"
                  ? `<mdui-button variant="filled" size="small" class="tm-unban" data-id="${esc(a.adminId)}">解封并清零风险</mdui-button>`
                  : `<mdui-button variant="outlined" size="small" class="tm-ban" data-id="${esc(a.adminId)}" data-name="${esc(a.displayName)}">封禁账号</mdui-button>
                     <mdui-button variant="text" size="small" class="tm-revoke" data-id="${esc(a.adminId)}" data-name="${esc(a.displayName)}">永久吊销</mdui-button>`
              ) : ""}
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
        b.onclick = async () => {
          const cfg = await openBanAdminDialog(b.dataset.id, b.dataset.name);
          if (!cfg) return;
          const br = await admFetch(`/api/admin/v1/admins/${encodeURIComponent(b.dataset.id)}/ban`, {
            method: "POST", body: JSON.stringify({ hours: cfg.hours, permanent: cfg.permanent, reason: cfg.reason }),
          });
          snack((br.data && (br.data.message || br.data.error)) || "完成");
          if (br.data && br.data.ok) loadSecurity();
        };
      });
      $("sec-pane-team").querySelectorAll(".tm-unban").forEach((b) => {
        b.onclick = async () => {
          const br = await admFetch(`/api/admin/v1/admins/${encodeURIComponent(b.dataset.id)}/unban`, { method: "POST" });
          snack((br.data && (br.data.message || br.data.error)) || "完成");
          if (br.data && br.data.ok) loadSecurity();
        };
      });
      $("sec-pane-team").querySelectorAll(".tm-revoke").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({
            title: `永久吊销子管理员：${b.dataset.name}`,
            message: "吊销后将永久销毁其 16+32 登录凭据与管理员认证标，不可恢复！",
            needReason: true, confirmWord: "REVOKE",
          });
          if (!cf) return;
          const rr = await admFetch(`/api/admin/v1/admins/${encodeURIComponent(b.dataset.id)}/revoke`, {
            method: "POST", body: JSON.stringify({ reason: cf.reason }),
          });
          snack((rr.data && (rr.data.message || rr.data.error)) || "完成");
          if (rr.data && rr.data.ok) loadSecurity();
        };
      });
    } else if (state.secTab === "appeals" && isSuper) {
      const r = await admFetch("/api/admin/v1/appeals");
      const arr = (r.data && r.data.appeals) || [];
      $("sec-pane-appeals").innerHTML = arr.length ? arr.map((ap) => `
        <div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span>${esc(ap.adminName)} (${esc(ap.adminId)})</span>
              <span class="adm-pill ${ap.status === "pending" ? "warn" : (ap.status === "approved" ? "ok" : "danger")}">${esc(ap.status)}</span>
              <span class="adm-pill danger">触发风控分 ${ap.riskScore || 0}</span>
            </div>
            <div class="adm-row-meta">原封禁理由：${esc((ap.banInfo || {}).reason || "-")}</div>
            <div class="adm-app-answers"><div><b>申诉陈述：</b>${esc(ap.appealReason)}</div></div>
          </div>
          <div class="adm-row-ops">
            ${ap.status === "pending" ? `
              <mdui-button variant="filled" size="small" class="apl-act" data-id="${esc(ap.id)}" data-dec="approve">通过并解封</mdui-button>
              <mdui-button variant="outlined" size="small" class="apl-act" data-id="${esc(ap.id)}" data-dec="reject">驳回申诉</mdui-button>
            ` : ""}
          </div>
        </div>
      `).join("") : `<div class="adm-hint-line">暂无子管理员解封申诉</div>`;
      $("sec-pane-appeals").querySelectorAll(".apl-act").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: b.dataset.dec === "approve" ? "通过申诉并恢复权限" : "驳回解封申诉", message: "审批结果将记录在不可篡改审计日志中。", needReason: true });
          if (!cf) return;
          const rr = await admFetch(`/api/admin/v1/appeals/${encodeURIComponent(b.dataset.id)}/review`, {
            method: "POST", body: JSON.stringify({ decision: b.dataset.dec, note: cf.reason }),
          });
          snack((rr.data && (rr.data.message || rr.data.error)) || "完成");
          if (rr.data && rr.data.ok) loadSecurity();
        };
      });
    }
  }

  // ==================== View 7: Super Admin Console ====================
  async function runConsoleCommand(cmd) {
    const clean = String(cmd || "").trim();
    if (!clean) return;
    const verb = clean.split(/\s+/)[0].toLowerCase();
    if (["takedown", "restore", "force-update", "backup", "ban", "unban", "下架", "恢复", "禁言", "解禁", "强制更新", "备份", "清缓存", "发通知"].includes(verb)) {
      const cf = await confirmDanger({ title: "控制台写指令二次确认", message: `确认在服务端执行高危指令：<code>${esc(clean)}</code>？` });
      if (!cf) return;
    }
    state.conHistory.unshift(clean);
    state.conHistIdx = -1;
    const out = $("con-output");
    out.textContent += `\n\ntovi-super# ${clean}\n...执行中...`;
    out.scrollTop = out.scrollHeight;
    const r = await admFetch("/api/admin/v1/console/exec", { method: "POST", body: JSON.stringify({ command: clean }) });
    const txt = (r.data && (r.data.output || r.data.error)) || "执行结束";
    out.textContent = out.textContent.replace(/\.\.\.执行中\.\.\.$/, txt);
    out.scrollTop = out.scrollHeight;
  }

  // ==================== View 8: Isolated Admin Security Settings ====================
  async function loadSettings() {
    const r = await admFetch("/api/admin/v1/me");
    if (r.data && r.data.ok) {
      state.admin = r.data.admin;
      state.session = r.data.session || {};
    }
    const a = state.admin;
    $("set-email-status").innerHTML = a.adminEmailVerified
      ? `已绑定独立后台邮箱：<b>${esc(a.adminEmailMasked)}</b>（每次登录后台均会强制验证）`
      : `尚未绑定独立后台邮箱（与官网个人中心完全分开，强烈建议立即绑定）。`;
    $("set-2fa-status").innerHTML = a.adminTotpEnabled
      ? `已启用独立后台 2FA 动态口令（验证器名称：<b>ToviAdmin</b>，每次登录强制校验）`
      : `尚未启用独立后台 2FA 动态口令（与官网 2FA 完全隔离）。`;
    $("set-2fa-disable-btn").classList.toggle("hidden", !a.adminTotpEnabled);
    $("set-watch-info").innerHTML = a.boundWatchCode
      ? `已自动私密绑定手表令牌：<b>${esc(a.boundWatchCode)}</b>（仅您本人可见；高危或异常时需摄像头扫码复核）。`
      : "当前管理员账号未关联手表。";
  }

  // ==================== AI Governance Copilot (Multi-Turn + Complete Safe GFM Markdown) ====================
  function renderAiInline(escapedStr) {
    const codeTokens = [];
    let s = String(escapedStr || "").replace(/`([^`]+)`/g, (_, code) => {
      const idx = codeTokens.push(`<code>${code}</code>`) - 1;
      return `\u0000CODE${idx}\u0000`;
    });
    s = s
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/__([^_]+)__/g, "<b>$1</b>")
      .replace(/~~([^~]+)~~/g, "<del>$1</del>")
      .replace(/(^|[\s(（【：:])\*([^*\n]+)\*(?=[\s.,!?;:）)】。，！？；：]|$)/g, "$1<em>$2</em>");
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

      // Fenced code block ```...```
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

      // GFM Table: header row + separator row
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

      // Horizontal rule
      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trim)) {
        out.push(`<hr class="adm-ai-hr" />`);
        i += 1;
        continue;
      }

      // Headings
      const hm = trim.match(/^(#{1,4})\s+(.*)$/);
      if (hm) {
        const cls = hm[1].length <= 2 ? "adm-ai-h2" : "adm-ai-h3";
        out.push(`<div class="${cls}">${renderAiInline(esc(hm[2]))}</div>`);
        i += 1;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(trim)) {
        const qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          qLines.push(renderAiInline(esc(lines[i].trim().replace(/^>\s?/, ""))));
          i += 1;
        }
        out.push(`<blockquote class="adm-ai-quote">${qLines.join("<br>")}</blockquote>`);
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(trim)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderAiInline(esc(lines[i].trim().replace(/^[-*•]\s+/, "")))}</li>`);
          i += 1;
        }
        out.push(`<ul class="adm-ai-ul">${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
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

  async function sendAiQuery(mode, context, prompt) {
    const box = $("adm-ai-messages");
    if (!state.aiHistory) state.aiHistory = [];
    box.insertAdjacentHTML("beforeend", `<div class="adm-ai-msg user">${esc(prompt)}</div>`);
    const placeholder = document.createElement("div");
    placeholder.className = "adm-ai-msg bot";
    placeholder.textContent = "Tovi AI 治理副驾驶正在调取全站实时数据深度研判...";
    box.appendChild(placeholder);
    box.scrollTop = box.scrollHeight;
    const histSnap = state.aiHistory.slice(-6);
    const r = await admFetch("/api/admin/v1/ai/assist", {
      method: "POST",
      body: JSON.stringify({ mode: mode || "general", context: context || "", prompt, history: histSnap }),
    });
    if (r.data && r.data.quota && $("adm-ai-quota-lbl")) {
      $("adm-ai-quota-lbl").textContent = `防反代护盾在线 · 今日剩余 ${r.data.quota.remaining} / ${r.data.quota.limit} 次`;
    }
    if (r.data && r.data.ok && r.data.reply) {
      placeholder.innerHTML = renderAiMarkdown(r.data.reply);
      state.aiHistory.push({ role: "user", text: prompt });
      state.aiHistory.push({ role: "bot", text: r.data.reply.slice(0, 320) });
      if (state.aiHistory.length > 12) state.aiHistory = state.aiHistory.slice(-12);
    } else {
      placeholder.textContent = (r.data && (r.data.reply || r.data.error)) || "AI 暂不可用";
    }
    box.scrollTop = box.scrollHeight;
  }

  // ==================== Event Bindings & Boot ====================
  function bindEvents() {
    if (window.mdui && window.mdui.setColorScheme) {
      try { window.mdui.setColorScheme("#D84326"); } catch (e) {}
    }
    const savedTheme = (() => { try { return localStorage.getItem("tovi_admin_theme"); } catch (e) { return ""; } })();
    applyTheme(savedTheme === "dark");
    mountIcons(document);

    // Enter key submit helpers
    const onEnter = (id, fn) => { const el = $(id); if (el) el.addEventListener("keydown", (e) => { if (e.key === "Enter") fn(); }); };
    onEnter("adm-login-id", () => $("adm-login-submit").click());
    onEnter("adm-login-key", () => $("adm-login-submit").click());
    onEnter("adm-mfa-email-code", () => $("adm-mfa-verify-btn").click());
    onEnter("adm-mfa-totp-code", () => $("adm-mfa-verify-btn").click());
    onEnter("wk-search-input", loadWorks);
    onEnter("us-search-input", loadUsers);

    // Login Step 1
    $("adm-login-submit").onclick = async () => {
      const loginId = ($("adm-login-id").value || "").trim().toUpperCase();
      const loginKey = ($("adm-login-key").value || "").trim();
      $("adm-login-err").classList.add("hidden");
      $("adm-login-submit").loading = true;
      try {
        const r = await admFetch("/api/admin/v1/auth/login", {
          method: "POST", body: JSON.stringify({ loginId, loginKey }),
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
          await bootAuthenticated();
        } else if (d.banned && d.canAppeal) {
          state.pendingCreds = { loginId, loginKey };
          $("adm-login-step1").classList.add("hidden");
          $("adm-ban-appeal-box").classList.remove("hidden");
          $("adm-ban-detail-text").textContent = d.error || "该子管理员账号已被安全引擎封禁";
        } else {
          $("adm-login-err").textContent = d.error || "登录失败";
          $("adm-login-err").classList.remove("hidden");
        }
      } finally {
        $("adm-login-submit").loading = false;
      }
    };

    $("adm-mfa-back-btn").onclick = () => {
      $("adm-login-step2").classList.add("hidden");
      $("adm-login-step1").classList.remove("hidden");
    };
    $("adm-appeal-back-btn").onclick = () => {
      $("adm-ban-appeal-box").classList.add("hidden");
      $("adm-login-step1").classList.remove("hidden");
    };
    $("adm-mfa-email-send").onclick = async () => {
      const r = await admFetch("/api/admin/v1/auth/mfa/email-send", {
        method: "POST", body: JSON.stringify({ challengeId: state.challengeId }),
      }, false);
      snack((r.data && (r.data.message || r.data.error)) || "已发送");
    };
    $("adm-mfa-verify-btn").onclick = async () => {
      $("adm-mfa-err").classList.add("hidden");
      const r = await admFetch("/api/admin/v1/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({
          challengeId: state.challengeId,
          emailCode: ($("adm-mfa-email-code").value || "").trim(),
          totpCode: ($("adm-mfa-totp-code").value || "").trim(),
        }),
      }, false);
      if (r.data && r.data.ok && r.data.sessionToken) {
        state.sid = r.data.sessionToken;
        sessionStorage.setItem("tovi_admin_sid", r.data.sessionToken);
        await bootAuthenticated();
      } else {
        $("adm-mfa-err").textContent = (r.data && r.data.error) || "MFA 验证失败";
        $("adm-mfa-err").classList.remove("hidden");
      }
    };
    $("adm-appeal-submit-btn").onclick = async () => {
      if (!state.pendingCreds) return;
      const r = await admFetch("/api/admin/v1/appeals/submit", {
        method: "POST",
        body: JSON.stringify({
          loginId: state.pendingCreds.loginId,
          loginKey: state.pendingCreds.loginKey,
          reason: ($("adm-appeal-reason").value || "").trim(),
        }),
      }, false);
      snack((r.data && (r.data.message || r.data.error)) || "已提交");
      if (r.data && r.data.ok) {
        $("adm-ban-appeal-box").classList.add("hidden");
        $("adm-login-step1").classList.remove("hidden");
      }
    };

    // Navigation
    $("adm-nav-rail").addEventListener("change", () => { if (!state._syncingNav) switchView($("adm-nav-rail").value); });
    $("adm-nav-bar").addEventListener("change", () => { if (!state._syncingNav) switchView($("adm-nav-bar").value); });
    document.querySelectorAll("[data-go-view]").forEach((b) => { b.onclick = () => switchView(b.dataset.goView); });
    $("ov-refresh-btn").onclick = loadOverview;

    $("adm-theme-btn").onclick = () => {
      const dark = !document.documentElement.classList.contains("mdui-theme-dark");
      applyTheme(dark);
    };
    $("adm-logout-btn").onclick = async () => {
      await admFetch("/api/admin/v1/auth/logout", { method: "POST" }, false);
      clearSession();
      showGate();
      snack("已安全退出管理后台");
    };

    // Works controls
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
      $("wk-vis-tabs").addEventListener("change", () => { state.wkVis = $("wk-vis-tabs").value || "all"; state.wkPage = 1; loadWorks(); });
    }
    if ($("wk-sort-tabs")) {
      $("wk-sort-tabs").addEventListener("change", () => { state.wkSort = $("wk-sort-tabs").value || "latest"; state.wkPage = 1; loadWorks(); });
    }
    if ($("wk-prev-btn")) $("wk-prev-btn").onclick = () => { if (state.wkPage > 1) { state.wkPage -= 1; loadWorks(); } };
    if ($("wk-next-btn")) $("wk-next-btn").onclick = () => { if (state.wkPage < state.wkTotalPages) { state.wkPage += 1; loadWorks(); } };
    document.querySelectorAll("#wk-cat-chips mdui-chip").forEach((ch) => {
      ch.onclick = () => {
        state.wkCat = ch.dataset.cat || "all";
        state.wkPage = 1;
        document.querySelectorAll("#wk-cat-chips mdui-chip").forEach((x) => { x.selected = x === ch; });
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
    if ($("adm-work-det-close")) $("adm-work-det-close").onclick = () => { $("dlg-adm-work-detail").open = false; };
    if ($("adm-user-det-close")) $("adm-user-det-close").onclick = () => { $("dlg-adm-user-detail").open = false; };
    $("wk-search-btn").onclick = () => { state.wkPage = 1; loadWorks(); };
    $("wk-refresh-btn").onclick = loadWorks;
    if ($("wk-sel-all-btn")) {
      $("wk-sel-all-btn").onclick = () => {
        (state._lastWorksPageIds || []).forEach((id) => state.selectedWorkIds.add(id));
        document.querySelectorAll(".wk-sel-cb").forEach((cb) => { cb.checked = true; });
        syncBatchDlBtn();
      };
    }
    if ($("wk-sel-clear-btn")) {
      $("wk-sel-clear-btn").onclick = () => {
        state.selectedWorkIds.clear();
        document.querySelectorAll(".wk-sel-cb").forEach((cb) => { cb.checked = false; });
        syncBatchDlBtn();
      };
    }
    syncBatchDlBtn();
    $("wk-batch-dl-btn").onclick = async () => {
      const ids = Array.from(state.selectedWorkIds);
      if (!ids.length) return snack("请先勾选至少 1 个作品");
      const r = await admFetch("/api/admin/v1/works/batch-download", { method: "POST", body: JSON.stringify({ itemIds: ids }) });
      if (r.ok && r.blob) {
        const u = URL.createObjectURL(r.blob);
        const a = document.createElement("a");
        a.href = u; a.download = `tovi_batch_${Date.now()}.zip`; a.click();
        URL.revokeObjectURL(u);
        snack(`已打包下载 ${ids.length} 个作品`);
      } else {
        snack((r.data && r.data.error) || "批量下载失败");
      }
    };

    // Applications controls
    $("ap-kind-tabs").addEventListener("change", () => { state.apKind = $("ap-kind-tabs").value || "developer_badge"; loadApplications(); });
    $("ap-status-tabs").addEventListener("change", () => { state.apStatus = $("ap-status-tabs").value || "pending"; loadApplications(); });
    $("ap-refresh-btn").onclick = loadApplications;

    // Studio / Admin Account controls
    $("st-avatar-pick-btn").onclick = () => $("st-avatar-file").click();
    $("st-avatar-file").onchange = () => {
      const f = $("st-avatar-file").files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = async () => {
        const r = await admFetch("/api/admin/v1/studio/avatar", { method: "POST", body: JSON.stringify({ imageBase64: rd.result }) });
        if (r.data && r.data.ok) { $("st-avatar-img").src = r.data.avatarUrl; snack("头像已更新"); }
        else snack((r.data && r.data.error) || "头像上传失败");
      };
      rd.readAsDataURL(f);
    };
    $("st-save-profile-btn").onclick = async () => {
      const isSuper = state.admin.role === "super_admin";
      const payload = isSuper
        ? { target: "official", bio: ($("st-bio-input").value || "").trim() }
        : { displayName: ($("st-name-input").value || "").trim(), bio: ($("st-bio-input").value || "").trim() };
      const r = await admFetch("/api/admin/v1/studio/profile", { method: "POST", body: JSON.stringify(payload) });
      snack((r.data && (r.data.message || r.data.error)) || "完成");
      if (r.data && r.data.ok) loadStudio();
    };
    $("st-up-pick-btn").onclick = () => $("st-up-file").click();
    $("st-up-file").onchange = () => {
      const f = $("st-up-file").files[0];
      $("st-up-file-name").textContent = f ? `${f.name} (${Math.round(f.size / 1024)} KB)` : "未选择文件";
    };
    $("st-up-submit-btn").onclick = async () => {
      const f = $("st-up-file").files[0];
      if (!f) return snack("请先选择要上传的资源文件");
      const fd = new FormData();
      fd.append("file", f);
      fd.append("name", ($("st-up-name").value || "").trim());
      fd.append("resType", $("st-up-type").value || "9");
      fd.append("desc", ($("st-up-desc").value || "").trim());
      $("st-up-submit-btn").loading = true;
      const chkBox = $("st-up-checks");
      if (chkBox) { chkBox.classList.add("hidden"); chkBox.innerHTML = ""; }
      try {
        const r = await admFetch("/api/admin/v1/studio/upload", { method: "POST", body: fd });
        snack((r.data && (r.data.message || r.data.error)) || "完成");
        if (r.data && r.data.ok) {
          $("st-up-name").value = "";
          $("st-up-desc").value = "";
          $("st-up-file").value = "";
          $("st-up-file-name").textContent = "未选择文件";
        } else if (chkBox && r.data && Array.isArray(r.data.checks) && r.data.checks.length) {
          chkBox.innerHTML = r.data.checks.map((c) => `<div>${c.ok ? "✓" : "✗"} ${esc(c.name || "")}: ${esc(c.detail || "")}</div>`).join("");
          chkBox.classList.remove("hidden");
        }
      } finally {
        $("st-up-submit-btn").loading = false;
      }
    };
    if ($("st-ann-kind")) {
      $("st-ann-kind").addEventListener("change", () => {
        const k = $("st-ann-kind").value || "normal";
        if ($("st-ann-ver")) $("st-ann-ver").classList.toggle("hidden", k !== "update");
        $("st-ann-submit-btn").textContent = k === "update" ? "发布版本更新公告" : "发布普通全站公告";
      });
    }
    $("st-ann-submit-btn").onclick = async () => {
      const kind = ($("st-ann-kind") && $("st-ann-kind").value) || "normal";
      const isUpd = kind === "update";
      const senderLabel = (state.admin && state.admin.role === "super_admin") ? "Tovi工作室" : (state.admin ? state.admin.displayName : "管理员");
      const cf = await confirmDanger({
        title: isUpd ? "发布版本更新公告" : "群发普通全站公告",
        message: isUpd
          ? "确认以 <b>Tovi工作室</b> 名义向全站「更新公告」二级归档发布此版本公告？"
          : `确认以 <b>${esc(senderLabel)}</b> 名义向全站所有用户的消息中心群发此普通公告？`,
      });
      if (!cf) return;
      const r = await admFetch("/api/admin/v1/studio/announcements", {
        method: "POST",
        body: JSON.stringify({
          kind,
          version: ($("st-ann-ver").value || "").trim(),
          title: ($("st-ann-title").value || "").trim(),
          snippet: ($("st-ann-snippet").value || "").trim(),
          body: ($("st-ann-body").value || "").trim(),
        }),
      });
      snack((r.data && (r.data.message || r.data.error)) || "完成");
      if (r.data && r.data.ok) {
        $("st-ann-title").value = "";
        $("st-ann-snippet").value = "";
        $("st-ann-body").value = "";
      }
    };

    // Users & Security
    $("us-search-btn").onclick = () => { state.usPage = 1; loadUsers(); };
    if ($("us-filter-tabs")) $("us-filter-tabs").addEventListener("change", () => { state.usFilter = $("us-filter-tabs").value || "all"; state.usPage = 1; loadUsers(); });
    if ($("us-sort-tabs")) $("us-sort-tabs").addEventListener("change", () => { state.usSort = $("us-sort-tabs").value || "active"; state.usPage = 1; loadUsers(); });
    if ($("us-prev-btn")) $("us-prev-btn").onclick = () => { if (state.usPage > 1) { state.usPage -= 1; loadUsers(); } };
    if ($("us-next-btn")) $("us-next-btn").onclick = () => { if (state.usPage < state.usTotalPages) { state.usPage += 1; loadUsers(); } };
    $("sec-tabs").addEventListener("change", () => { state.secTab = $("sec-tabs").value || "audit"; loadSecurity(); });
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
        "当前视图:用户违规证据流",
        "请扫描全站近7日高频违规记录，重点指出哪些用户需要重点处置、哪些违规记录可能是AI误杀需要复核。"
      );
    }
    if ($("sec-admin-filter-chip")) {
      $("sec-admin-filter-chip").addEventListener("close", () => { state.secAdminFilter = ""; state.secAdminFilterName = ""; loadSecurity(); });
    }

    // Global Quick-Jump Palette (Ctrl + K)
    let qjTimer = null;
    async function renderQuickJump(kw) {
      const box = $("qj-results");
      if (!box) return;
      const q = String(kw || "").trim().toLowerCase();
      const isSuper = state.admin && state.admin.role === "super_admin";
      const pages = [
        { k: "overview", l: "安全运营总览", d: "KPI、待办与最近留痕" },
        { k: "works", l: "作品与评论治理", d: "在线作品、隔离区、全站评论审核" },
        { k: "applications", l: "官方认证与管理员审批", d: "审批开发者标签与子管理员申请" },
        { k: "studio", l: "官方账号与作品发布", d: "Tovi工作室 / 管理员账号与公告发布" },
        { k: "users", l: "用户社区与标签治理", d: "搜索用户、禁言、授标、发送站内信" },
        { k: "security", l: "安全审计、风控与团队", d: "SHA-256审计链、撤销操作、封禁申诉" },
        ...(isSuper ? [
          { k: "console", l: "超级管理员安全控制台", d: "实时运维指令与日志诊断" },
          { k: "credits", l: "Credit 积分全局治理", d: "发行/核减、官方活动发布、违规退还与全站流水" },
        ] : []),
        { k: "settings", l: "独立后台安全设置", d: "后台专属邮箱、2FA、手表扫码与密钥轮换" },
      ].filter((p) => !q || (p.l + p.d + p.k).toLowerCase().includes(q));

      let html = pages.map((p) => `
        <div class="adm-row-card adm-clickable qj-go-page" data-v="${p.k}" style="padding:10px 14px;">
          <div class="adm-row-main"><div class="adm-row-title"><span class="adm-pill ok">页面</span> ${esc(p.l)}</div><div class="adm-row-meta">${esc(p.d)}</div></div>
        </div>
      `).join("");

      if (q.length >= 1) {
        box.innerHTML = html + `<div class="adm-hint-line" style="padding:6px;">正在检索匹配的作品与用户...</div>`;
        const [wr, ur] = await Promise.all([
          admFetch(`/api/admin/v1/works?mode=live&q=${encodeURIComponent(q)}&pageSize=6`),
          admFetch(`/api/admin/v1/users?q=${encodeURIComponent(q)}&pageSize=6`),
        ]);
        const wks = (wr.data && wr.data.items) || [];
        const usrs = (ur.data && ur.data.users) || [];
        html += wks.map((w) => `
          <div class="adm-row-card adm-clickable qj-go-work" data-id="${esc(w.id)}" style="padding:8px 12px;align-items:center;">
            <img class="adm-row-thumb" style="width:36px;height:36px;" src="${esc(workThumb(w))}" alt="" />
            <div class="adm-row-main"><div class="adm-row-title"><span class="adm-pill">作品</span> ${esc(w.name)}</div><div class="adm-row-meta">${esc(w.id)} · ${esc(w.author || "")}</div></div>
          </div>
        `).join("");
        html += usrs.map((u) => `
          <div class="adm-row-card adm-clickable qj-go-user" data-ref="${esc(u.publicId)}" style="padding:8px 12px;align-items:center;">
            <img class="adm-user-av" style="width:36px;height:36px;" src="${esc(u.avatarUrl || `/api/v1/avatar/${u.publicId}.png`)}" alt="" />
            <div class="adm-row-main"><div class="adm-row-title"><span class="adm-pill warn">用户</span> ${esc(u.nickname)} ${renderBadgeSvg(u.badge)}</div><div class="adm-row-meta">${esc(u.publicId)} · ${esc(u.model || "")}</div></div>
          </div>
        `).join("");
      }
      box.innerHTML = html || `<div class="adm-hint-line">未匹配到结果</div>`;
      box.querySelectorAll(".qj-go-page").forEach((el) => { el.onclick = () => { $("dlg-quick-jump").open = false; switchView(el.dataset.v); }; });
      box.querySelectorAll(".qj-go-work").forEach((el) => { el.onclick = () => { $("dlg-quick-jump").open = false; openAdminWorkDetail(el.dataset.id); }; });
      box.querySelectorAll(".qj-go-user").forEach((el) => { el.onclick = () => { $("dlg-quick-jump").open = false; openAdminUserDetail(el.dataset.ref); }; });
    }
    const openQuickJump = () => {
      if (!state.admin) return;
      $("qj-input").value = "";
      $("dlg-quick-jump").open = true;
      renderQuickJump("");
      setTimeout(() => { try { $("qj-input").focus(); } catch (e) {} }, 80);
    };
    if ($("adm-quick-jump-btn")) $("adm-quick-jump-btn").onclick = openQuickJump;
    if ($("qj-close")) $("qj-close").onclick = () => { $("dlg-quick-jump").open = false; };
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

    // Super Admin Console
    $("con-run-btn").onclick = () => { const v = $("con-input").value; $("con-input").value = ""; runConsoleCommand(v); };
    $("con-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const v = $("con-input").value; $("con-input").value = ""; runConsoleCommand(v); }
      else if (e.key === "ArrowUp" && state.conHistory.length) {
        state.conHistIdx = Math.min(state.conHistory.length - 1, state.conHistIdx + 1);
        $("con-input").value = state.conHistory[state.conHistIdx];
      }
    });
    document.querySelectorAll("#con-quick-chips mdui-chip").forEach((c) => { c.onclick = () => runConsoleCommand(c.dataset.cmd); });

    // Isolated Admin Security Settings
    $("set-email-send-btn").onclick = async () => {
      const r = await admFetch("/api/admin/v1/settings/email/send", { method: "POST", body: JSON.stringify({ email: ($("set-adm-email").value || "").trim() }) });
      snack((r.data && (r.data.message || r.data.error)) || "完成");
    };
    $("set-email-verify-btn").onclick = async () => {
      const r = await admFetch("/api/admin/v1/settings/email/verify", {
        method: "POST", body: JSON.stringify({ email: ($("set-adm-email").value || "").trim(), code: ($("set-adm-email-code").value || "").trim() }),
      });
      snack((r.data && (r.data.message || r.data.error)) || "完成");
      if (r.data && r.data.ok) loadSettings();
    };
    $("set-2fa-start-btn").onclick = async () => {
      const r = await admFetch("/api/admin/v1/settings/2fa/setup", { method: "POST" });
      if (r.data && r.data.ok) {
        $("set-2fa-secret").textContent = r.data.secret;
        const qrImg = $("set-2fa-qr");
        if (qrImg && r.data.qrDataUrl) {
          qrImg.src = r.data.qrDataUrl;
          qrImg.classList.remove("hidden");
        }
        $("set-2fa-setup-area").classList.remove("hidden");
        snack("请扫描二维码或在验证器 App 中添加 ToviAdmin 密钥，再输入 6 位码确认开启");
      }
    };
    $("set-2fa-confirm-btn").onclick = async () => {
      const r = await admFetch("/api/admin/v1/settings/2fa/confirm", {
        method: "POST", body: JSON.stringify({ code: ($("set-2fa-confirm-code").value || "").trim() }),
      });
      snack((r.data && (r.data.message || r.data.error)) || "完成");
      if (r.data && r.data.ok) { $("set-2fa-setup-area").classList.add("hidden"); loadSettings(); }
    };
    $("set-2fa-disable-btn").onclick = async () => {
      const cf = await confirmDanger({ title: "关闭独立后台 2FA", message: "关闭后登录将不再校验动态口令，请输入当前 6 位动态码确认。", needReason: true, reasonLabel: "当前 6 位 2FA 动态码" });
      if (!cf) return;
      const r = await admFetch("/api/admin/v1/settings/2fa/disable", { method: "POST", body: JSON.stringify({ code: cf.reason }) });
      snack((r.data && (r.data.message || r.data.error)) || "完成");
      if (r.data && r.data.ok) loadSettings();
    };
    $("set-test-qr-btn").onclick = async () => {
      const ch = await admFetch("/api/admin/v1/qr/challenge", { method: "POST", body: JSON.stringify({ reason: "手动测试本人手表摄像头扫码复核" }) });
      if (ch.data && ch.data.ok) {
        const ok = await runWatchCameraQrChallenge(ch.data.qrChallengeId, ch.data.reason);
        if (ok) loadSettings();
      }
    };
    $("set-rotate-key-btn").onclick = async () => {
      const cf = await confirmDanger({ title: "轮换 32 位登录密钥", message: "确认生成全新的 32 位登录密钥？旧密钥将立刻作废。", confirmWord: "ROTATE" });
      if (!cf) return;
      const r = await admFetch("/api/admin/v1/settings/rotate-key", { method: "POST" });
      if (r.data && r.data.ok && r.data.newLoginKey) {
        showOneTimeCreds("全新 32 位后台登录密钥（请立即保存）", `
          <div class="adm-secret-box">新 32 位登录密钥：<b><code>${esc(r.data.newLoginKey)}</code></b></div>
          <div class="adm-hint-line">旧密钥已作废，明文仅此一次展示。</div>
        `);
      } else {
        snack((r.data && r.data.error) || "轮换失败");
      }
    };

    // AI Drawer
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
        snack("已清空 AI 对话上下文");
      };
    }
    document.querySelectorAll(".adm-ai-chips mdui-chip").forEach((c) => {
      c.onclick = () => sendAiQuery(c.dataset.aiMode, `当前视图:${state.view}`, c.dataset.aiPrompt);
    });
    $("adm-ai-send-btn").onclick = () => {
      const p = ($("adm-ai-input").value || "").trim();
      if (!p) return;
      $("adm-ai-input").value = "";
      sendAiQuery("general", `当前视图:${state.view}`, p);
    };
    // RPK Governance & AI Quarantine/Traces
    if ($("rpk-gov-tabs")) {
      $("rpk-gov-tabs").onchange = () => {
        state.rpkTab = $("rpk-gov-tabs").value || "pending";
        loadRpkGovernance();
      };
    }
    if ($("rpk-gov-refresh-btn")) $("rpk-gov-refresh-btn").onclick = () => loadRpkGovernance();
    if ($("rpk-relaxed-mode-sw")) {
      $("rpk-relaxed-mode-sw").addEventListener("change", async () => {
        const sw = $("rpk-relaxed-mode-sw");
        if (sw._syncing) return;
        const targetVal = !!sw.checked;
        const cf = await confirmDanger({
          title: targetVal ? "开启 AI快速审核模式（全自动 AI 终审）" : "关闭 AI快速审核模式（恢复人工审核）",
          message: targetVal
            ? "开启后将去掉新 RPK 的人工待审队列，改由 Tovi 安全审核引擎按均衡安全标准全自动终审（零高危红线且风险分 ≤ 45 自动上架，可疑或恶意项自动拦截进隔离区供人工复核）。确认开启？"
            : "关闭后新提交的 RPK 将恢复进入人工待审队列，由 Tovi AI助手预检、管理员人工核验后上架。确认关闭？",
        });
        if (!cf) {
          sw._syncing = true;
          sw.checked = !targetVal;
          setTimeout(() => { sw._syncing = false; }, 30);
          return;
        }
        const r = await admFetch("/api/admin/v1/ai/review-mode", {
          method: "POST",
          body: JSON.stringify({ relaxedReviewMode: targetVal }),
        });
        if (r.data && r.data.ok) {
          snack(targetVal ? "已开启 AI快速审核模式（全自动 AI 终审）" : "已恢复全局人工+AI审核模式");
          loadRpkReviewMode();
        } else {
          sw._syncing = true;
          sw.checked = !targetVal;
          setTimeout(() => { sw._syncing = false; }, 30);
          snack((r.data && r.data.error) || "切换失败");
        }
      });
    }
    if ($("rpk-gov-search")) {
      $("rpk-gov-search").onkeydown = (e) => { if (e.key === "Enter") loadRpkGovernance(); };
    }
    if ($("dlg-rpk-inspect-close")) $("dlg-rpk-inspect-close").onclick = () => { $("dlg-rpk-inspect").open = false; };
    if ($("set-ai-probe-btn")) {
      $("set-ai-probe-btn").onclick = async () => {
        const box = $("set-ai-probe-status");
        box.textContent = "正在探测 AI 安全引擎...";
        const r = await admFetch("/api/admin/v1/ai/probe", { method: "POST" });
        const p = r.data && r.data.probe;
        if (!p) { box.textContent = "探测请求失败"; return; }
        box.innerHTML = p.ok
          ? `<b style="color:#059669;">在线正常</b> · 延迟 ${p.latencyMs}ms · 主模型 <code>${esc(p.primary)}</code> · 协议 <code>${esc(p.protocol)}</code> · 回复: ${esc(p.reply)}`
          : `<b style="color:#dc2626;">未连通</b> · 原因: ${esc(p.error || "未知")} · 主模型 <code>${esc(p.primary || "")}</code>`;
      };
    }

    $("dlg-creds-close").onclick = () => { $("dlg-creds").open = false; };
  }

  function _verdictChip(verd, score) {
    const v = String(verd || "CAUTION").toUpperCase();
    const bg = v === "SAFE" ? "#d1fae5" : (v === "DANGER" ? "#fee2e2" : "#fef3c7");
    const fg = v === "SAFE" ? "#047857" : (v === "DANGER" ? "#b91c1c" : "#b45309");
    return `<span style="display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;background:${bg};color:${fg};">AI:${esc(v)}${score != null ? ` (${score}分)` : ""}</span>`;
  }

  async function openRpkInspect(appId) {
    const r = await admFetch(`/api/admin/v1/rpk/${encodeURIComponent(appId)}/inspect`);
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
          <div style="font-size:12.5px;opacity:.8;">包名 <code>${esc(a.packageName)}</code> · ${(Number(a.sizeBytes || 0) / 1024).toFixed(1)} KB · ${a.fileCount || 0} 个文件</div>
        </div>
      </div>
      <div class="adm-secret-box">
        <div><b>AI 预检结论：</b>${_verdictChip(ai.verdict, ai.riskScore)} ${ai.promptInjectionDetected ? '<b style="color:#dc2626;">[命中Prompt注入]</b>' : ""}</div>
        <div style="margin-top:6px;font-size:12.5px;">${(ai.reasons || []).map((x) => "• " + esc(x)).join("<br>") || "无异常依据"}</div>
        ${ai.adminSuggestion ? `<div style="margin-top:6px;font-size:12.5px;opacity:.85;"><b>建议：</b>${esc(ai.adminSuggestion)}</div>` : ""}
      </div>
      <div><b>权限声明：</b>${(a.permissions || []).map((p) => `<span class="adm-mini-tag">${esc(p)}</span>`).join(" ") || "无特殊权限"}</div>
      <div><b>静态扫描外连域名 (${(sc.domains || []).length})：</b><code>${esc((sc.domains || []).slice(0, 12).join(", ") || "无")}</code></div>
      ${previews.length ? `<div><b>自定义预览图 (${previews.length}/10)：</b><div style="display:flex;gap:8px;overflow-x:auto;margin-top:6px;">${previews.map((p) => `<a href="${esc(p.webUrl)}" target="_blank"><img src="${esc(p.thumbUrl || p.webUrl)}" style="width:72px;height:72px;border-radius:10px;object-fit:cover;" /></a>`).join("")}</div></div>` : ""}
      <div><b>包内文件树（前 40 项）：</b><pre style="max-height:160px;overflow:auto;font-size:11.5px;padding:8px;border-radius:10px;background:rgba(0,0,0,.05);">${esc(files.slice(0, 40).map((f) => `${f.path} (${f.size}B)`).join("\n") || "无")}</pre></div>
    `;
    $("dlg-rpk-inspect").open = true;
  }

  async function loadRpkReviewMode() {
    const r = await admFetch("/api/admin/v1/ai/review-mode");
    const m = (r.data && r.data.mode) || {};
    const on = !!m.relaxedReviewMode;
    const badge = $("rpk-mode-badge");
    if (badge) {
      badge.textContent = on ? "AI快速审核模式（Tovi AI全自动终审）" : "全局模式（Tovi AI助手预检 + 人工核验）";
      badge.style.background = on ? "#dbeafe" : "#fef3c7";
      badge.style.color = on ? "#1d4ed8" : "#b45309";
    }
    const sw = $("rpk-relaxed-mode-sw");
    if (sw) {
      sw._syncing = true;
      sw.checked = on;
      setTimeout(() => { sw._syncing = false; }, 30);
    }
  }

  function renderRpkSummaryBar(sum) {
    if (!sum) return;
    const totalAll = Number(sum.totalApps || 0) + Number(sum.pendingApps || 0);
    const bar = $("rpk-gov-summary-bar");
    if (bar) {
      const tiles = [
        { v: sum.totalApps ?? 0, l: "应用库总计（款）", sub: `含待审合计 ${totalAll} 款`, cls: "ok", tab: "live" },
        { v: sum.publishedApps ?? 0, l: "已上架在线", sub: `已下架 ${sum.takedownApps ?? 0} 款`, cls: "ok", tab: "live" },
        { v: sum.pendingApps ?? 0, l: "待审新应用", sub: "等待人工核验上架", cls: (sum.pendingApps || 0) > 0 ? "warn" : "", tab: "pending" },
        { v: sum.quarantinedUpdates ?? 0, l: "AI 复审隔离", sub: `审查轨迹 ${sum.aiTraceCount ?? 0} 条`, cls: (sum.quarantinedUpdates || 0) > 0 ? "danger" : "", tab: "quarantine" },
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
    if ($("rpk-tab-pending")) $("rpk-tab-pending").textContent = `待审新应用 (${sum.pendingApps ?? 0})`;
    if ($("rpk-tab-quarantine")) $("rpk-tab-quarantine").textContent = `AI复审隔离区 (${sum.quarantinedUpdates ?? 0})`;
    if ($("rpk-tab-live")) $("rpk-tab-live").textContent = `已上架应用 (${sum.publishedApps ?? 0}/${sum.totalApps ?? 0})`;
    if ($("rpk-tab-traces")) $("rpk-tab-traces").textContent = `AI审查轨迹 (${sum.aiTraceCount ?? 0})`;
  }

  async function refreshRpkSummaryOnly() {
    try {
      const sr = await admFetch("/api/admin/v1/rpk/list");
      if (sr.data && sr.data.ok && sr.data.summary) renderRpkSummaryBar(sr.data.summary);
    } catch (_) {}
  }

  async function loadRpkGovernance() {
    const box = $("rpk-gov-list");
    if (!box) return;
    loadRpkReviewMode();
    box.innerHTML = `<div class="adm-empty">正在载入...</div>`;
    const tab = state.rpkTab || "pending";
    const q = ($("rpk-gov-search") && $("rpk-gov-search").value || "").trim();
    const cntLine = $("rpk-gov-count-line");
    if (tab !== "live") refreshRpkSummaryOnly();

    if (tab === "pending") {
      const r = await admFetch("/api/admin/v1/rpk/pending");
      const list = (r.data && r.data.items) || [];
      if (cntLine) cntLine.textContent = `当前视图：待审新应用，共 ${list.length} 款`;
      if (!list.length) { box.innerHTML = `<div class="adm-empty">暂无待审核的新 RPK 应用</div>`; return; }
      box.innerHTML = list.map((a) => {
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
                  ${ai.promptInjectionDetected ? '<span class="adm-mini-tag" style="background:#fee2e2;color:#b91c1c;">Prompt注入警报</span>' : ""}
                </div>
                <div class="adm-row-sub">包名 <code>${esc(a.packageName)}</code> · 发布者 <b class="adm-clickable rpk-open-user" data-uid="${esc(a.ownerPublicId || "")}">${esc(a.ownerNickname || a.author || "创作者")}</b>${(a.workAuthor && a.workAuthor !== (a.ownerNickname || "")) ? ` · 作品作者 ${esc(a.workAuthor)}` : ""} · ${(Number(a.sizeBytes || 0) / 1024).toFixed(1)} KB · 预览图 ${(a.previewImages || []).length} 张</div>
                <div class="adm-row-sub" style="margin-top:4px;">${esc((ai.reasons || []).slice(0, 2).join("；") || a.desc || "")}</div>
              </div>
            </div>
            <div class="adm-row-actions">
              <mdui-button variant="outlined" size="small" data-rpk-ins="${esc(a.id)}">深度核验</mdui-button>
              <mdui-button variant="filled" size="small" data-rpk-ok="${esc(a.id)}">批准上架</mdui-button>
              <mdui-button variant="tonal" size="small" data-rpk-rej="${esc(a.id)}">驳回</mdui-button>
            </div>
          </div>`;
      }).join("");
      box.querySelectorAll(".rpk-open-user").forEach((el) => { if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid); });
      box.querySelectorAll("[data-rpk-ins]").forEach((b) => { b.onclick = () => openRpkInspect(b.dataset.rpkIns); });
      box.querySelectorAll("[data-rpk-ok]").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "批准 RPK 应用上架", message: "确认已核验包体、权限与 AI 预检报告，批准公开上架？" });
          if (!cf) return;
          const res = await admFetch(`/api/admin/v1/rpk/pending/${encodeURIComponent(b.dataset.rpkOk)}/review`, {
            method: "POST", body: JSON.stringify({ decision: "approve" }),
          });
          if (res.data && res.data.ok) { snack("已批准上架并通知创作者"); loadRpkGovernance(); }
        };
      });
      box.querySelectorAll("[data-rpk-rej]").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "驳回 RPK 上架申请", message: "驳回理由将发送至创作者消息中心。", needReason: true, reasonLabel: "驳回理由（不少于4字）" });
          if (!cf) return;
          const res = await admFetch(`/api/admin/v1/rpk/pending/${encodeURIComponent(b.dataset.rpkRej)}/review`, {
            method: "POST", body: JSON.stringify({ decision: "reject", reason: cf.reason }),
          });
          if (res.data && res.data.ok) { snack("已驳回并通知创作者"); loadRpkGovernance(); }
        };
      });
      return;
    }

    if (tab === "quarantine") {
      const r = await admFetch("/api/admin/v1/ai/quarantine");
      const list = (r.data && r.data.items) || [];
      if (cntLine) cntLine.textContent = `当前视图：AI 复审隔离区，共 ${list.length} 条记录`;
      if (!list.length) { box.innerHTML = `<div class="adm-empty">暂无 AI 多版本复审隔离项</div>`; return; }
      box.innerHTML = list.map((q) => {
        const ai = q.aiReview || {};
        const df = q.diffSummary || {};
        const pendingAct = q.status === "quarantined";
        return `
          <div class="adm-row-card">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <b>[${q.kind === "rpk_new" ? "新RPK极严AI拦截" : (q.kind === "rpk" ? "RPK更新" : "主题更新")}] ${esc(q.itemName)}</b>
                ${_verdictChip(ai.verdict, ai.riskScore)}
                <span class="adm-mini-tag">${esc(q.status === "quarantined" ? "待人工复核" : (q.status === "released" ? "已人工放行" : "已确认驳回"))}</span>
              </div>
              <div class="adm-row-sub">创作者 <b class="adm-clickable rpk-open-user" data-uid="${esc(q.ownerPublicId || "")}">${esc(q.ownerNickname || "未知用户")}</b>${q.ownerPublicId ? ` (${esc(q.ownerPublicId)})` : ""} · 时间 ${esc(q.createdAtText)} · 变更文件 +${df.addedFilesCount || 0} / ~${df.modifiedFilesCount || 0} · 新增权限 ${(df.addedPermissions || []).join(",") || "无"}</div>
              <div class="adm-row-sub" style="margin-top:4px;color:#b91c1c;">AI 拦截依据：${esc((ai.reasons || []).join("；") || ai.summary || "")}</div>
            </div>
            ${pendingAct ? `
              <div class="adm-row-actions">
                <mdui-button variant="filled" size="small" data-qr-rel="${esc(q.quarantineId)}">撤销AI拦截并放行</mdui-button>
                <mdui-button variant="outlined" size="small" data-qr-rej="${esc(q.quarantineId)}">维持驳回</mdui-button>
              </div>` : ""}
          </div>`;
      }).join("");
      box.querySelectorAll(".rpk-open-user").forEach((el) => { if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid); });
      box.querySelectorAll("[data-qr-rel]").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "人工解封放行更新", message: "确认撤销 AI 拦截并将该版本正式上线？", needReason: true, reasonLabel: "复核放行备注" });
          if (!cf) return;
          const res = await admFetch(`/api/admin/v1/ai/quarantine/${encodeURIComponent(b.dataset.qrRel)}/resolve`, {
            method: "POST", body: JSON.stringify({ action: "release", note: cf.reason }),
          });
          if (res.data && res.data.ok) { snack("已人工放行该更新并通知创作者"); loadRpkGovernance(); }
        };
      });
      box.querySelectorAll("[data-qr-rej]").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "确认维持驳回", message: "将向创作者发送最终驳回说明。", needReason: true, reasonLabel: "驳回说明" });
          if (!cf) return;
          const res = await admFetch(`/api/admin/v1/ai/quarantine/${encodeURIComponent(b.dataset.qrRej)}/resolve`, {
            method: "POST", body: JSON.stringify({ action: "confirm_reject", note: cf.reason }),
          });
          if (res.data && res.data.ok) { snack("已维持驳回"); loadRpkGovernance(); }
        };
      });
      return;
    }

    if (tab === "live") {
      const r = await admFetch(`/api/admin/v1/rpk/list?q=${encodeURIComponent(q)}`);
      if (r.data && r.data.summary) renderRpkSummaryBar(r.data.summary);
      const list = (r.data && r.data.items) || [];
      const sum = (r.data && r.data.summary) || {};
      if (cntLine) {
        cntLine.textContent = q
          ? `搜索「${q}」命中 ${list.length} 款（RPK 应用库共 ${sum.totalApps ?? list.length} 款：在线 ${sum.publishedApps ?? "-"} · 已下架 ${sum.takedownApps ?? 0}）`
          : `RPK 应用库总计 ${sum.totalApps ?? list.length} 款（已上架在线 ${sum.publishedApps ?? list.length} 款 · 已下架 ${sum.takedownApps ?? 0} 款）`;
      }
      if (!list.length) { box.innerHTML = `<div class="adm-empty">暂无已上架 RPK 应用</div>`; return; }
      box.innerHTML = list.map((a) => `
        <div class="adm-row-card">
          <div style="display:flex;gap:12px;align-items:center;flex:1;">
            <img src="${esc(a.iconUrl || "/assets/logo_128.png")}" style="width:44px;height:44px;border-radius:11px;object-fit:cover;" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <b>${esc(a.name)}</b>
                <span class="adm-mini-tag">v${esc(a.versionName)} (${esc(a.versionCode)})</span>
                <span class="adm-mini-tag">${(a.status || "published") === "published" ? "在线" : "已下架"}</span>
              </div>
              <div class="adm-row-sub">包名 <code>${esc(a.packageName)}</code> · 发布者 <b class="adm-clickable rpk-open-user" data-uid="${esc(a.ownerPublicId || "")}">${esc(a.ownerNickname || a.author || "创作者")}</b>${(a.workAuthor && a.workAuthor !== (a.ownerNickname || "")) ? ` · 作品作者 ${esc(a.workAuthor)}` : ""} · 历史版本 ${(a.versions || []).length} 个 · 更新 ${esc(a.updatedAtText)}</div>
            </div>
          </div>
          <div class="adm-row-actions">
            <mdui-button variant="outlined" size="small" data-rpk-ins="${esc(a.id)}">查看详情</mdui-button>
            ${(a.status || "published") === "published"
              ? `<mdui-button variant="tonal" size="small" data-rpk-td="${esc(a.id)}">下架</mdui-button>`
              : `<mdui-button variant="filled" size="small" data-rpk-res="${esc(a.id)}">恢复上架</mdui-button>`}
          </div>
        </div>`).join("");
      box.querySelectorAll(".rpk-open-user").forEach((el) => { if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid); });
      box.querySelectorAll("[data-rpk-ins]").forEach((b) => { b.onclick = () => openRpkInspect(b.dataset.rpkIns); });
      box.querySelectorAll("[data-rpk-td]").forEach((b) => {
        b.onclick = async () => {
          const cf = await confirmDanger({ title: "下架 RPK 应用", message: "下架理由将发送至创作者消息中心。", needReason: true, reasonLabel: "下架理由" });
          if (!cf) return;
          const res = await admFetch(`/api/admin/v1/rpk/${encodeURIComponent(b.dataset.rpkTd)}/takedown`, {
            method: "POST", body: JSON.stringify({ reason: cf.reason }),
          });
          if (res.data && res.data.ok) { snack("已下架"); loadRpkGovernance(); }
        };
      });
      box.querySelectorAll("[data-rpk-res]").forEach((b) => {
        b.onclick = async () => {
          const res = await admFetch(`/api/admin/v1/rpk/${encodeURIComponent(b.dataset.rpkRes)}/restore`, { method: "POST" });
          if (res.data && res.data.ok) { snack("已恢复上架"); loadRpkGovernance(); }
        };
      });
      return;
    }

    // traces
    const r = await admFetch("/api/admin/v1/ai/traces");
    const list = (r.data && r.data.traces) || [];
    if (cntLine) cntLine.textContent = `当前视图：AI 审查轨迹，共 ${list.length} 条记录`;
    if (!list.length) { box.innerHTML = `<div class="adm-empty">暂无 AI 审查轨迹记录</div>`; return; }
    box.innerHTML = list.map((tr) => `
      <div class="adm-row-card">
        <div style="flex:1;min-width:0;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <b>${esc(tr.itemName || tr.itemId)}</b>
            <span class="adm-mini-tag">${esc(tr.scene)}</span>
            ${_verdictChip(tr.verdict, tr.riskScore)}
            ${tr.rolledBack ? '<span class="adm-mini-tag" style="background:#fee2e2;color:#b91c1c;">已人工回滚</span>' : ""}
          </div>
          <div class="adm-row-sub">${tr.ownerNickname ? `创作者 <b class="adm-clickable rpk-open-user" data-uid="${esc(tr.ownerPublicId || "")}">${esc(tr.ownerNickname)}</b>${tr.ownerPublicId ? ` (${esc(tr.ownerPublicId)})` : ""} · ` : ""}${esc(tr.tsText)} · 模型 <code>${esc(tr.model || "-")}</code> · 延迟 ${tr.latencyMs || 0}ms · 动作 ${esc(tr.actionTaken || "")}${tr.toVersion ? ` · ${esc(tr.fromVersion || "")} → ${esc(tr.toVersion)}` : ""}</div>
          <div class="adm-row-sub" style="margin-top:4px;">${esc((tr.reasons || []).join("；") || tr.summary || "")}</div>
        </div>
        ${tr.canRollback && !tr.rolledBack ? `
          <div class="adm-row-actions">
            <mdui-button variant="outlined" size="small" data-tr-rb="${esc(tr.traceId)}">撤回AI放行并回滚</mdui-button>
          </div>` : ""}
      </div>`).join("");
    box.querySelectorAll(".rpk-open-user").forEach((el) => { if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid); });
    box.querySelectorAll("[data-tr-rb]").forEach((b) => {
      b.onclick = async () => {
        const cf = await confirmDanger({ title: "撤回 AI 自动放行并回滚", message: "将恢复该作品至更新前的上一个安全版本并通知创作者。", needReason: true, reasonLabel: "撤回回滚理由" });
        if (!cf) return;
        const res = await admFetch(`/api/admin/v1/ai/traces/${encodeURIComponent(b.dataset.trRb)}/rollback`, {
          method: "POST", body: JSON.stringify({ reason: cf.reason }),
        });
        if (res.data && res.data.ok) { snack("已撤回 AI 放行并回滚至上一安全版本"); loadRpkGovernance(); }
      };
    });
  }

  async function bootAuthenticated() {
    const r = await admFetch("/api/admin/v1/me", {}, false);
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
  }

  // ==================== View 3.5: Work Reports & Appeals Governance ====================
  let _govKind = "reports";
  let _govStatus = "pending";
  let _activeRepId = "";
  let _activeAplId = "";

  async function loadGovernance() {
    const box = $("gov-list");
    if (!box) return;
    box.innerHTML = `<div class="adm-hint-line">加载治理队列中...</div>`;
    if (_govKind === "reports") {
      const r = await admFetch(`/api/admin/v1/work-reports?status=${encodeURIComponent(_govStatus)}`);
      const arr = (r.data && r.data.reports) || [];
      if (!arr.length) {
        box.innerHTML = `<div class="adm-hint-line">当前筛选条件下暂无作品举报记录</div>`;
        return;
      }
      box.innerHTML = arr.map((rep) => {
        const ai = rep.aiPrecheck || {};
        const malCnt = Number((rep.reporterCredit && rep.reporterCredit.maliciousCount) || rep.reporterMaliciousHistory || 0);
        const evHtml = (rep.evidenceUrls || []).length
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${rep.evidenceUrls.map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" style="width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;" /></a>`).join("")}</div>`
          : "";
        return `
          <div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill ${rep.itemType === "rpk" ? "info" : "warn"}">${rep.itemType === "rpk" ? "RPK 应用" : "主题作品"}</span>
                <b>${esc(rep.itemName)}</b>
                <span class="adm-pill">${esc(rep.itemId)}</span>
                <span class="adm-pill ${rep.status === "pending" ? "warn" : (rep.status === "malicious" ? "danger" : "ok")}">${esc(rep.verdictLabel || (rep.status === "pending" ? "待人工判决" : rep.status))}</span>
              </div>
              <div class="adm-row-meta">
                举报单 ${esc(rep.id)} · ${esc(rep.createdAtText)} · 来源 ${rep.source === "watch" ? "手表端" : "网页端"} · 举报人 <b>${esc(rep.reporterName)}</b>（历史恶意举报 ${malCnt} 次） · 作者 <b>${esc(rep.authorName)}</b>
              </div>
              <div class="adm-app-answers" style="margin-top:8px;">
                <div><b>举报理由：</b>${esc((rep.reasonLabels || []).join(" / "))}${rep.customReason ? ` · 自定义：${esc(rep.customReason)}` : ""}</div>
                <div><b>详细说明：</b>${esc(rep.detail || "无")}</div>
                <div style="margin-top:4px;padding:6px 10px;border-radius:8px;background:${ai.suspectedMalicious ? "#FEF2F2" : "rgba(var(--mdui-color-surface-container),0.8)"};">
                  <b>Tovi AI 预审：</b>优先级 ${esc(ai.priority || "medium")}${ai.suspectedMalicious ? " · ⚠️ 疑似恶意举报/倒打一耙" : ""} · ${esc(ai.summary || "")} ${ai.analysis ? `（${esc(ai.analysis)}）` : ""}
                </div>
                ${rep.verdictNote ? `<div style="margin-top:4px;"><b>判决结论（${esc(rep.reviewedByName)}）：</b>${esc(rep.punishmentSummary || "")} · ${esc(rep.verdictNote)}</div>` : ""}
              </div>
              ${evHtml}
            </div>
            <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
              ${rep.status === "pending" ? `<mdui-button variant="filled" size="small" data-rep-adj="${esc(rep.id)}">人工判决</mdui-button>` : ""}
              <mdui-button variant="outlined" size="small" data-rep-ai="${esc(rep.id)}">AI 辅助裁决</mdui-button>
            </div>
          </div>
        `;
      }).join("");
      const byId = {};
      arr.forEach((x) => { byId[x.id] = x; });
      box.querySelectorAll("[data-rep-adj]").forEach((b) => {
        b.onclick = () => openReportAdjudicateModal(byId[b.dataset.repAdj]);
      });
      box.querySelectorAll("[data-rep-ai]").forEach((b) => {
        b.onclick = () => {
          const rp = byId[b.dataset.repAi];
          if (!rp) return;
          openAiAssist(
            "report_arbitration",
            `举报单:${rp.id} 作品:${rp.itemName}(${rp.itemId}, ${rp.itemType}) 举报人:${rp.reporterName}(历史恶意${(rp.reporterCredit && rp.reporterCredit.maliciousCount) || 0}次) 作者:${rp.authorName} 理由:${(rp.reasonLabels || []).join("/")} ${rp.customReason || ""} 详情:${rp.detail || ""}`,
            `请帮我深度分析举报单 ${rp.id}（作品「${rp.itemName}」）：评估是否成立或涉嫌恶意举报，并给出推荐裁决选项和规范判决说明草稿。`
          );
        };
      });
    } else if (_govKind === "sanctions") {
      const onlyAct = _govStatus === "pending" ? "1" : "0";
      const r = await admFetch(`/api/admin/v1/sanctions?active=${onlyAct}`);
      const sus = (r.data && r.data.suspensions) || [];
      const ubs = (r.data && r.data.uploadBans) || [];
      let html = `<div class="adm-det-sec-title">账号暂停与申诉 (${sus.length})</div>`;
      if (!sus.length) {
        html += `<div class="adm-hint-line">暂无账号暂停记录</div>`;
      } else {
        html += sus.map((s) => {
          const ap = s.appeal;
          const apHtml = ap ? `<div class="adm-app-answers" style="margin-top:6px;">
            <div><b>用户申诉 (${esc(ap.status)} · ${esc(ap.submittedAtText || "")})：</b>${esc(ap.explanation)}</div>
            ${ap.contact ? `<div><b>联系方式：</b>${esc(ap.contact)}</div>` : ""}
            ${ap.reviewNote ? `<div><b>复核结果：</b>${esc(ap.reviewNote)}</div>` : ""}
          </div>` : "";
          return `<div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill ${s.active ? "danger" : "ok"}">${s.active ? "生效中" : "已解除"}</span>
                <b>${esc(s.nickname || s.publicId)}</b>
                <span class="adm-pill">${esc(s.sanctionId)}</span>
                <span class="adm-pill warn">${esc(s.expiresAtText)}</span>
              </div>
              <div class="adm-row-meta">政策：${esc(s.policyLabel)} · 锁定设备数 ${(s.deviceIds || []).length} · 锁定令牌数 ${(s.tokens || []).length} · ${esc(s.createdAtText)}</div>
              <div style="font-size:13px;margin-top:4px;">原因：${esc(s.reason)}</div>
              ${apHtml}
            </div>
            <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
              ${s.active ? `<mdui-button variant="outlined" size="small" data-lift-sus="${esc(s.sanctionId)}">解除暂停</mdui-button>` : ""}
              ${(s.active && ap && ap.status === "pending") ? `<mdui-button variant="filled" size="small" data-sap-act="approve" data-sap-id="${esc(s.sanctionId)}">通过申诉并恢复</mdui-button><mdui-button variant="text" size="small" data-sap-act="reject" data-sap-id="${esc(s.sanctionId)}" style="color:#DC2626;">驳回申诉</mdui-button>` : ""}
            </div>
          </div>`;
        }).join("");
      }
      html += `<div class="adm-det-sec-title" style="margin-top:14px;">上传接口封禁 (${ubs.length})</div>`;
      if (!ubs.length) {
        html += `<div class="adm-hint-line">暂无上传接口封禁记录</div>`;
      } else {
        html += ubs.map((u) => `<div class="adm-row-card">
          <div class="adm-row-main">
            <div class="adm-row-title">
              <span class="adm-pill ${u.active ? "danger" : "ok"}">${u.active ? "封禁中" : "已解除"}</span>
              <b>${esc(u.nickname || u.publicId)}</b>
              <span class="adm-pill warn">${u.isPermanent ? "永久封禁上传" : `${u.hours}h · 至 ${esc(u.expiresAtText)}`}</span>
            </div>
            <div class="adm-row-meta">${esc(u.banId)} · 操作者 ${esc(u.adminName)} · ${esc(u.createdAtText)}</div>
            <div style="font-size:13px;margin-top:4px;">原因：${esc(u.reason)}</div>
          </div>
          <div class="adm-row-ops">${u.active ? `<mdui-button variant="outlined" size="small" data-lift-ub="${esc(u.banId)}">解除封禁</mdui-button>` : ""}</div>
        </div>`).join("");
      }
      box.innerHTML = html;
      box.querySelectorAll("[data-lift-sus]").forEach((b) => {
        b.onclick = async () => {
          if (b.loading) return;
          b.loading = true;
          try {
            const rr = await admFetch("/api/admin/v1/sanctions/lift-suspension", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sanctionId: b.dataset.liftSus }),
            });
            snack((rr.data && (rr.data.message || rr.data.error)) || "操作完成");
            loadGovernance();
          } catch (e) {
            snack("请求失败：" + (e && e.message ? e.message : "网络异常"));
          } finally { b.loading = false; }
        };
      });
      box.querySelectorAll("[data-sap-act]").forEach((b) => {
        b.onclick = async () => {
          const act = b.dataset.sapAct;
          const sid = b.dataset.sapId;
          const resConf = await askConfirm({
            title: act === "approve" ? "通过账号暂停申诉并恢复访问" : "驳回账号暂停申诉",
            body: act === "approve" ? `确认通过申诉单 ${sid} 并立即恢复该账号及关联设备的访问权限？` : `确认驳回申诉单 ${sid} 并维持账号暂停决定？`,
            needReason: true,
          });
          if (!resConf || !resConf.ok) return;
          const rr = await admFetch(`/api/admin/v1/sanctions/appeal/${encodeURIComponent(sid)}/review`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: act, note: resConf.reason || "" }),
          });
          snack((rr.data && (rr.data.message || rr.data.error)) || "操作完成");
          loadGovernance();
        };
      });
      box.querySelectorAll("[data-lift-ub]").forEach((b) => {
        b.onclick = async () => {
          if (b.loading) return;
          b.loading = true;
          try {
            const rr = await admFetch("/api/admin/v1/sanctions/lift-upload-ban", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ banId: b.dataset.liftUb }),
            });
            snack((rr.data && (rr.data.message || rr.data.error)) || "操作完成");
            loadGovernance();
          } catch (e) {
            snack("请求失败：" + (e && e.message ? e.message : "网络异常"));
          } finally { b.loading = false; }
        };
      });
    } else if (_govKind === "imgmod") {
      const stf = _govStatus === "pending" ? "pending_review" : "";
      const r = await admFetch(`/api/admin/v1/image-moderation?status=${encodeURIComponent(stf)}`);
      const rows = (r.data && r.data.records) || [];
      if (!rows.length) {
        box.innerHTML = `<div class="adm-hint-line">暂无视觉 AI 审图拦截或待复审记录</div>`;
        return;
      }
      box.innerHTML = rows.map((m) => `<div class="adm-row-card">
        <div class="adm-row-main">
          <div class="adm-row-title">
            <span class="adm-pill ${m.verdict === "BLOCK" ? "danger" : "warn"}">${m.verdict === "BLOCK" ? "AI 已拦截" : "转人工复审"}</span>
            <span class="adm-pill info">${esc(m.scene)}</span>
            <b>${esc(m.category)} (风险 ${m.riskScore || 0})</b>
            <span class="adm-row-meta">${esc(m.tsText)}</span>
          </div>
          <div style="font-size:13px;margin-top:4px;">${esc(m.reason)}</div>
          ${m.imageUrl ? `<div style="margin-top:6px;"><a href="${esc(m.imageUrl)}" target="_blank" style="font-size:12px;">查看图片链接</a></div>` : ""}
        </div>
      </div>`).join("");
    } else {
      const r = await admFetch(`/api/admin/v1/work-appeals?status=${encodeURIComponent(_govStatus)}`);
      const arr = (r.data && r.data.appeals) || [];
      if (!arr.length) {
        box.innerHTML = `<div class="adm-hint-line">当前筛选条件下暂无作者申诉记录</div>`;
        return;
      }
      box.innerHTML = arr.map((ap) => {
        const evHtml = (ap.evidenceUrls || []).length
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${ap.evidenceUrls.map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" style="width:68px;height:68px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;" /></a>`).join("")}</div>`
          : "";
        return `
          <div class="adm-row-card">
            <div class="adm-row-main">
              <div class="adm-row-title">
                <span class="adm-pill info">${esc(ap.categoryLabel || ap.category)}</span>
                <b>${esc(ap.itemName)}</b>
                <span class="adm-pill">${esc(ap.itemId)}</span>
                <span class="adm-pill ${ap.status === "pending" ? "warn" : (ap.status === "approved" ? "ok" : "danger")}">${esc(ap.status === "pending" ? "待复核" : (ap.status === "approved" ? "申诉通过已恢复" : "申诉已驳回"))}</span>
              </div>
              <div class="adm-row-meta">申诉单 ${esc(ap.id)} · ${esc(ap.createdAtText)} · 申诉作者 <b>${esc(ap.authorName)}</b>${ap.originalReporterName ? ` · 原举报人 ${esc(ap.originalReporterName)}` : ""}${ap.contactQq ? ` · QQ ${esc(ap.contactQq)}` : ""}</div>
              <div class="adm-app-answers" style="margin-top:8px;">
                <div><b>申诉反驳：</b>${esc(ap.rebuttal)}</div>
                <div><b>原创/来源证明：</b>${esc(ap.evidenceSummary)}</div>
                <div><b>整改/核验说明：</b>${esc(ap.fixStatement)}</div>
                ${ap.reviewNote ? `<div style="margin-top:4px;"><b>复核裁决（${esc(ap.reviewedByName)}）：</b>${esc(ap.reviewNote)}</div>` : ""}
              </div>
              ${evHtml}
            </div>
            <div class="adm-row-ops" style="flex-direction:column;align-items:stretch;">
              ${ap.status === "pending" ? `<mdui-button variant="filled" size="small" data-apl-rev="${esc(ap.id)}">复核裁决</mdui-button>` : ""}
              <mdui-button variant="outlined" size="small" data-apl-ai="${esc(ap.id)}">AI 复核建议</mdui-button>
            </div>
          </div>
        `;
      }).join("");
      const byId = {};
      arr.forEach((x) => { byId[x.id] = x; });
      box.querySelectorAll("[data-apl-rev]").forEach((b) => {
        b.onclick = () => openAppealReviewModal(byId[b.dataset.aplRev]);
      });
      box.querySelectorAll("[data-apl-ai]").forEach((b) => {
        b.onclick = () => {
          const ap = byId[b.dataset.aplAi];
          if (!ap) return;
          openAiAssist(
            "report_arbitration",
            `申诉单:${ap.id} 作品:${ap.itemName}(${ap.itemId}) 申诉作者:${ap.authorName} 原举报人:${ap.originalReporterName || "无"} 反驳:${ap.rebuttal} 证明:${ap.evidenceSummary} 整改:${ap.fixStatement}`,
            `请帮我复核作者申诉单 ${ap.id}（作品「${ap.itemName}」）：评估作者举证是否充分、是否应恢复上架，以及是否需要反查追罚原举报人。`
          );
        };
      });
    }
  }

  function openReportAdjudicateModal(rep) {
    if (!rep) return;
    _activeRepId = rep.id;
    $("radj-summary").textContent = `举报单 ${rep.id} · 作品「${rep.itemName}」(${rep.itemId}) · 举报人 ${rep.reporterName} · 作者 ${rep.authorName}`;
    $("radj-verdict").value = "uphold_takedown";
    $("radj-note").value = "";
    syncRadjBoxes();
    $("dlg-report-adjudicate").open = true;
  }

  function syncRadjBoxes() {
    const v = ($("radj-verdict") && $("radj-verdict").value) || "uphold_takedown";
    if ($("radj-author-box")) $("radj-author-box").classList.toggle("hidden", v !== "uphold_punish");
    if ($("radj-malicious-box")) $("radj-malicious-box").classList.toggle("hidden", v !== "malicious_punish");
  }

  function openAppealReviewModal(ap) {
    if (!ap) return;
    _activeAplId = ap.id;
    $("aplr-summary").textContent = `申诉单 ${ap.id} · 作品「${ap.itemName}」(${ap.itemId}) · 作者 ${ap.authorName}${ap.originalReporterName ? ` · 原举报人 ${ap.originalReporterName}` : ""}`;
    $("aplr-decision").value = "approve_restore";
    $("aplr-note").value = "";
    if ($("aplr-counter-on")) $("aplr-counter-on").checked = false;
    if ($("aplr-counter-box")) $("aplr-counter-box").classList.toggle("hidden", !ap.originalReporterToken);
    $("dlg-appeal-review").open = true;
  }

  let _sanctionTargetUser = null;
  function openSuspendAccountModal(u) {
    _sanctionTargetUser = u;
    if ($("sus-target-info")) $("sus-target-info").textContent = `目标账号：${u.nickname} (${u.publicId}) · 机型 ${u.model || "-"} · 设备 ${u.deviceIdMasked || "-"}`;
    if ($("sus-hours")) $("sus-hours").value = "0";
    if ($("sus-reason")) $("sus-reason").value = "";
    if ($("sus-allow-export")) $("sus-allow-export").checked = true;
    $("dlg-suspend-account").open = true;
  }

  function openUploadBanModal(u) {
    _sanctionTargetUser = u;
    if ($("ub-target-info")) $("ub-target-info").textContent = `目标作者：${u.nickname} (${u.publicId}) · 当前作品数 ${u.worksCount || 0}`;
    if ($("ub-hours")) $("ub-hours").value = "24";
    if ($("ub-perm")) $("ub-perm").checked = false;
    if ($("ub-reason")) $("ub-reason").value = "";
    $("dlg-upload-ban").open = true;
  }

  function bindGovernanceEvents() {
    if ($("dlg-sus-cancel")) $("dlg-sus-cancel").onclick = () => { $("dlg-suspend-account").open = false; };
    if ($("dlg-sus-confirm")) {
      $("dlg-sus-confirm").onclick = async () => {
        if (!_sanctionTargetUser) return;
        const btn = $("dlg-sus-confirm");
        if (btn.loading) return;
        const reason = String(($("sus-reason") && $("sus-reason").value) || "").trim();
        if (reason.length < 4) { snack("请填写不少于 4 字的违规原因"); return; }
        const hrs = Math.max(0, parseInt(($("sus-hours") && $("sus-hours").value) || "0", 10) || 0);
        btn.loading = true;
        try {
          const r = await admFetch("/api/admin/v1/sanctions/suspend", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ref: _sanctionTargetUser.publicId,
              policyCategory: ($("sus-policy") && $("sus-policy").value) || "custom",
              hours: hrs,
              allowDataExport: Boolean($("sus-allow-export") && $("sus-allow-export").checked),
              reason,
            }),
          });
          snack((r.data && (r.data.message || r.data.error)) || "操作完成");
          if (r.data && r.data.ok) {
            $("dlg-suspend-account").open = false;
            openAdminUserDetail(_sanctionTargetUser.publicId);
          }
        } catch (e) {
          snack("暂停账号失败：" + (e && e.message ? e.message : "网络异常"));
        } finally { btn.loading = false; }
      };
    }
    if ($("dlg-ub-cancel")) $("dlg-ub-cancel").onclick = () => { $("dlg-upload-ban").open = false; };
    if ($("dlg-ub-confirm")) {
      $("dlg-ub-confirm").onclick = async () => {
        if (!_sanctionTargetUser) return;
        const btn = $("dlg-ub-confirm");
        if (btn.loading) return;
        const reason = String(($("ub-reason") && $("ub-reason").value) || "").trim();
        if (reason.length < 4) { snack("请填写不少于 4 字的封禁原因"); return; }
        const perm = Boolean($("ub-perm") && $("ub-perm").checked);
        const hrs = parseInt(($("ub-hours") && $("ub-hours").value) || "0", 10) || 0;
        btn.loading = true;
        try {
          const r = await admFetch("/api/admin/v1/sanctions/upload-ban", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ref: _sanctionTargetUser.publicId, hours: hrs, permanent: perm || hrs <= 0 || hrs > 144, reason }),
          });
          snack((r.data && (r.data.message || r.data.error)) || "操作完成");
          if (r.data && r.data.ok) {
            $("dlg-upload-ban").open = false;
            openAdminUserDetail(_sanctionTargetUser.publicId);
          }
        } catch (e) {
          snack("封禁上传接口失败：" + (e && e.message ? e.message : "网络异常"));
        } finally { btn.loading = false; }
      };
    }
    if ($("gov-refresh-btn")) $("gov-refresh-btn").onclick = loadGovernance;
    if ($("gov-kind-tabs")) $("gov-kind-tabs").addEventListener("change", () => { _govKind = $("gov-kind-tabs").value || "reports"; loadGovernance(); });
    if ($("gov-status-tabs")) $("gov-status-tabs").addEventListener("change", () => {
      const v = $("gov-status-tabs").value || "";
      _govStatus = (v === "all") ? "" : v;
      loadGovernance();
    });
    if ($("radj-verdict")) $("radj-verdict").addEventListener("change", syncRadjBoxes);
    if ($("dlg-radj-cancel")) $("dlg-radj-cancel").onclick = () => { $("dlg-report-adjudicate").open = false; };
    if ($("dlg-radj-confirm")) {
      $("dlg-radj-confirm").onclick = async () => {
        const verdict = $("radj-verdict").value || "uphold_takedown";
        const note = ($("radj-note").value || "").trim();
        if (note.length < 4) { snack("请填写明确的判决理由（不少于 4 字）"); return; }
        const r = await admFetch(`/api/admin/v1/work-reports/${encodeURIComponent(_activeRepId)}/adjudicate`, {
          method: "POST",
          body: JSON.stringify({
            verdict,
            note,
            authorMuteHours: Number($("radj-author-mute").value || 0),
            authorWarn: Boolean($("radj-author-warn").checked),
            reporterWarn: Boolean($("radj-rep-warn").checked),
            reporterMuteHours: Number($("radj-rep-mute").value || 0),
            reporterBanDays: Number($("radj-rep-ban").value || 0),
            reporterRecordCredit: Boolean($("radj-rep-credit").checked),
          }),
        });
        snack((r.data && (r.data.message || r.data.error)) || "判决完成");
        if (r.data && r.data.ok) { $("dlg-report-adjudicate").open = false; loadGovernance(); }
      };
    }
    if ($("dlg-aplr-cancel")) $("dlg-aplr-cancel").onclick = () => { $("dlg-appeal-review").open = false; };
    if ($("dlg-aplr-confirm")) {
      $("dlg-aplr-confirm").onclick = async () => {
        const decision = $("aplr-decision").value || "approve_restore";
        const note = ($("aplr-note").value || "").trim();
        if (note.length < 4) { snack("请填写复核裁决说明（不少于 4 字）"); return; }
        const r = await admFetch(`/api/admin/v1/work-appeals/${encodeURIComponent(_activeAplId)}/review`, {
          method: "POST",
          body: JSON.stringify({
            decision,
            note,
            counterPunishReporter: decision === "approve_restore" && $("aplr-counter-on") && $("aplr-counter-on").checked ? {
              enabled: true,
              muteHours: Number($("aplr-counter-mute").value || 24),
              banDays: Number($("aplr-counter-ban").value || 30),
              reason: note,
            } : null,
          }),
        });
        snack((r.data && (r.data.message || r.data.error)) || "复核完成");
        if (r.data && r.data.ok) { $("dlg-appeal-review").open = false; loadGovernance(); }
      };
    }
  }

  // ==================== Super Admin Credit Governance ====================
  async function loadCreditsGovernance() {
    if (!state.admin || state.admin.role !== "super_admin") return;
    const r = await admFetch("/api/admin/v1/credits/overview");
    if (!r.data || !r.data.ok) {
      snack((r.data && r.data.error) || "加载 Credit 数据失败");
      return;
    }
    const ov = r.data.overview || {};
    const kpi = $("cred-kpi-grid");
    if (kpi) {
      kpi.innerHTML = [
        ["总发行量", `${Number(ov.totalIssued || 0)} Credit`, `开户 ${Number(ov.totalAccounts || 0)} 人`],
        ["当前流通量", `${Number(ov.totalCirculating || 0)} Credit`, `累计兑换 ${Number(ov.totalPurchases || 0)} 笔`],
        ["平台统筹留存", `${Number(ov.totalBurned || 0)} Credit`, "25%~30% 生态服务抽成留存"],
        ["签到 / 活动发放", `${Number(ov.totalCheckinIssued || 0)} / ${Number(ov.totalEventIssued || 0)}`, `创作者激励 ${Number(ov.totalCreatorIncentive || 0)}`],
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
              <span class="adm-pill ${ev.active ? "ok" : "danger"}">${ev.active ? "进行中" : "已停用"}</span>
              ${esc(ev.title)}（+${Number(ev.reward || 0)} Credit）
            </div>
            <div class="adm-row-meta">ID: ${esc(eid)} · 口令: ${esc(ev.code || "公开直领")} · 已领 ${Number(ev.claimedCount || 0)}${ev.maxClaims > 0 ? (" / " + Number(ev.maxClaims)) : " 人"}</div>
          </div>
          <mdui-button class="cred-ev-toggle-btn" data-evid="${esc(eid)}" data-next="${ev.active ? "0" : "1"}" variant="tonal" size="small">${ev.active ? "停用" : "启用"}</mdui-button>
        </div>`;
      }).join("") : `<div class="adm-hint-line">暂无官方 Credit 活动，可在上方创建</div>`;
      evEl.querySelectorAll(".cred-ev-toggle-btn").forEach((b) => {
        b.onclick = async () => {
          const res = await admFetch(`/api/admin/v1/credits/events/${encodeURIComponent(b.dataset.evid)}/toggle`, {
            method: "POST",
            body: JSON.stringify({ active: b.dataset.next === "1" }),
          });
          snack((res.data && (res.data.message || res.data.error)) || "已更新");
          loadCreditsGovernance();
        };
      });
    }
    const lgEl = $("cred-ledger-list");
    if (lgEl) {
      const CRED_TYPE_ZH = {
        welcome: "首次开户赠送",
        checkin: "每日随机签到",
        event: "官方活动领取",
        event_claim: "官方活动领取",
        purchase: "兑换付费作品",
        creator_incentive: "创作者激励分成",
        admin_adjust: "官方定向调整",
        admin_grant: "官方定向发行",
        admin_deduct: "官方核减回收",
        refund: "违规作品退还",
        refund_buyer: "违规作品退还",
        clawback: "违规激励追回",
        refund_clawback: "违规激励追回",
      };
      const rows = ov.recentLedger || [];
      lgEl.innerHTML = rows.length ? rows.map((e) => {
        const d = Number(e.delta || 0);
        const dt = e.ts ? new Date(e.ts * 1000).toLocaleString("zh-CN") : "-";
        const nick = e.nickname || e.token || "-";
        const idTag = e.token ? `${e.token}${e.publicId ? " / " + e.publicId : ""}` : (e.publicId || "-");
        const typeLbl = CRED_TYPE_ZH[e.type] || e.type || "积分变动";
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
              <div class="adm-row-meta">${esc(e.reason || "")} · 余额 ${Number(e.balanceAfter || 0)} · ${esc(dt)}</div>
            </div>
            ${refId ? `<mdui-button variant="text" size="small" class="cred-open-user" data-uid="${esc(refId)}">查用户</mdui-button>` : ""}
          </div>`;
      }).join("") : `<div class="adm-hint-line">暂无流水记录</div>`;
      lgEl.querySelectorAll(".cred-open-user").forEach((el) => {
        if (el.dataset.uid) el.onclick = () => openAdminUserDetail(el.dataset.uid);
      });
    }
  }

  async function runCreditInflationAudit() {
    const btn = $("cred-inf-run-btn");
    const box = $("cred-inf-body");
    const badge = $("cred-inf-badge");
    if (!box) return;
    if (btn) btn.loading = true;
    box.innerHTML = `<div class="adm-hint-line">Tovi AI 正在分析全站发行量、流通率、持仓集中度与退款垫付数据...</div>`;
    try {
      const r = await admFetch("/api/admin/v1/credits/ai-inflation", { method: "POST" });
      if (!r.data || !r.data.ok || !r.data.assessment) {
        box.innerHTML = `<div class="adm-err-banner">${esc((r.data && r.data.error) || "通胀研判失败")}</div>`;
        return;
      }
      const m = r.data.metrics || {};
      const a = r.data.assessment || {};
      const lvlMap = {
        LOW: ["低风险 · 无通胀", "ok"],
        WATCH: ["观察级 · 轻度关注", "warn"],
        ELEVATED: ["偏高 · 存在通胀风险", "warn"],
        CRITICAL: ["严重 · 已构成通胀", "danger"],
      };
      const [lbl, cls] = lvlMap[a.riskLevel] || [a.riskLevel || "已评估", ""];
      if (badge) {
        badge.textContent = `${lbl} (${a.riskScore ?? 0}/100)`;
        badge.className = `adm-pill ${cls}`;
      }
      const diags = (a.diagnosis || []).map((x) => `<li>${esc(x)}</li>`).join("");
      const recs = (a.recommendations || []).map((x) => `<li>${esc(x)}</li>`).join("");
      const sp = a.suggestedPolicy || {};
      box.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <span class="adm-pill">人均余额 ${esc(m.perCapitaBalance ?? 0)} Credit</span>
          <span class="adm-pill">最高单户 ${esc(m.maxSingleBalance ?? 0)} Credit</span>
          <span class="adm-pill">头部1户占比 ${esc(m.top1SharePct ?? 0)}%</span>
          <span class="adm-pill">消耗/发行比 ${esc(m.velocityRatioPct ?? 0)}%</span>
          <span class="adm-pill">24h发行 +${esc(m.issued24h ?? 0)}</span>
          <span class="adm-pill">付费作品 ${esc(m.paidWorksCount ?? 0)} 款</span>
          <span class="adm-pill ${(m.platformRefundSubsidyTotal || 0) > 0 ? "warn" : ""}">平台退款垫付 ${esc(m.platformRefundSubsidyTotal ?? 0)} · 待抵扣欠额 ${esc(m.outstandingAuthorDebt ?? 0)}</span>
        </div>
        <div style="font-size:14px;font-weight:800;margin-bottom:6px;color:${a.inflationDetected ? "rgb(var(--mdui-color-error))" : "rgb(var(--mdui-color-on-surface))"};">${esc(a.verdictTitle || "")}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
          <div style="padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));">
            <div style="font-size:12.5px;font-weight:800;margin-bottom:4px;">量化诊断依据</div>
            <ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.6;">${diags || "<li>暂无异常</li>"}</ul>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:rgba(var(--mdui-color-primary),0.06);">
            <div style="font-size:12.5px;font-weight:800;margin-bottom:4px;color:rgb(var(--mdui-color-primary));">AI 调控解决办法</div>
            <ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.6;">${recs || "<li>维持现行发行策略</li>"}</ul>
            <div style="font-size:11.5px;margin-top:6px;opacity:.8;">建议策略：单活动奖励上限 ≤ <b>${Number(sp.maxEventRewardSuggestion || 100)}</b> Credit · ${sp.allowLargeGrant ? "允许常规定向奖励" : "建议收紧大额定向发行"} · 引擎 ${esc(a.source || "AI")}</div>
          </div>
        </div>
      `;
    } finally {
      if (btn) btn.loading = false;
    }
  }

  function bindCreditGovernanceEvents() {
    if ($("cred-refresh-btn")) $("cred-refresh-btn").onclick = loadCreditsGovernance;
    if ($("cred-inf-run-btn")) $("cred-inf-run-btn").onclick = runCreditInflationAudit;
    if ($("cred-adj-btn")) {
      $("cred-adj-btn").onclick = async () => {
        const token = ($("cred-adj-tok").value || "").trim();
        const delta = parseInt(($("cred-adj-delta").value || "0").trim(), 10);
        const reason = ($("cred-adj-reason").value || "").trim();
        if (!token || !delta || isNaN(delta)) { snack("请填写目标用户 Token 和非零整数"); return; }
        const r = await admFetch("/api/admin/v1/credits/adjust", {
          method: "POST",
          body: JSON.stringify({ token, delta, reason }),
        });
        snack((r.data && (r.data.message || r.data.error)) || (r.data && r.data.ok ? "调整成功" : "调整失败"));
        if (r.data && r.data.ok) { $("cred-adj-delta").value = ""; loadCreditsGovernance(); }
      };
    }
    if ($("cred-ev-create-btn")) {
      $("cred-ev-create-btn").onclick = async () => {
        const title = ($("cred-ev-title").value || "").trim();
        const desc = ($("cred-ev-desc").value || "").trim();
        const reward = parseInt(($("cred-ev-reward").value || "0").trim(), 10);
        const maxClaims = parseInt(($("cred-ev-max").value || "0").trim(), 10) || 0;
        const code = ($("cred-ev-code").value || "").trim();
        const expiresDays = parseInt(($("cred-ev-days").value || "30").trim(), 10) || 30;
        if (!title || !reward || reward <= 0) { snack("请填写活动标题和正数奖励"); return; }
        const r = await admFetch("/api/admin/v1/credits/events/create", {
          method: "POST",
          body: JSON.stringify({ title, desc, reward, maxClaims, code, expiresDays }),
        });
        snack((r.data && (r.data.message || r.data.error)) || (r.data && r.data.ok ? "活动已发布" : "发布失败"));
        if (r.data && r.data.ok) { $("cred-ev-title").value = ""; $("cred-ev-code").value = ""; loadCreditsGovernance(); }
      };
    }
    if ($("cred-ref-btn")) {
      $("cred-ref-btn").onclick = async () => {
        const kind = $("cred-ref-kind").value || "theme";
        const targetId = ($("cred-ref-id").value || "").trim();
        const reason = ($("cred-ref-reason").value || "").trim();
        if (!targetId) { snack("请输入违规作品 ID"); return; }
        const r = await admFetch("/api/admin/v1/credits/refund", {
          method: "POST",
          body: JSON.stringify({ kind, targetId, reason }),
        });
        snack((r.data && (r.data.message || r.data.error)) || "执行完毕");
        if (r.data && r.data.ok) loadCreditsGovernance();
      };
    }
  }

  async function bootAdminApp() {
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
    if (state.sid) await bootAuthenticated();
    else showGate();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootAdminApp);
  } else {
    bootAdminApp();
  }
})();
