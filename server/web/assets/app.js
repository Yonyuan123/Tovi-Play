(function () {
  "use strict";

  const LS_WATCHES = "tovi_bound_watches_v3";
  const LS_ACTIVE = "tovi_active_watch_v3";
  const LS_THEME = "tovi_md3_theme_v3";
  const LS_SEED = "tovi_md3_seed_v3";

  const CAT_LABELS = {
    all: "推荐全部",
    dial: "表盘",
    icon: "图标",
    font: "全局字体",
    headframe: "头像框",
    bubble: "聊天气泡",
    wallpaper: "壁纸",
    personal_bg: "个人中心背景",
    theme: "整套主题",
    diy: "DIY作品"
  };

  const KIND_HINTS = {
    font: "上传 .ttf / .otf（最大 18MB，超出 3.85MB 自动裁剪扩展汉字）或合规字体 .zip，服务端将自动编译为 7000+ 字全局中文字库并完成固件校验。",
    dial: "上传包含严格 cJSON DialConf.txt 与纯 ASCII PNG/GIF 的表盘 .zip（静态 <=3.5MB，实验性适配 240×240 至 480×480 大屏；含 GIF 须 IsHaveDynamic=1、ChangeTimerPeriod 50~5000ms、单 GIF <=600KB/<=40帧）",
    icon: "上传包含至少 3 枚 ic_ts_*.png（纯 ASCII）的桌面图标 .zip，自动保留 240×240 ic_ts_bg.png、补齐防崩遮罩并统一重编码为 86×86 纯净 RGBA。",
    headframe: "上传透明背景 .png（>= 64×64）或头像框 .zip，服务端将自动规范为实机固件要求的 130×130 与 88×88 RGBA 双图。",
    wallpaper: "上传任意常见图片（.png / .jpg / .webp，>= 120×120），自动居中裁剪至 240×240 纯 8-bit RGBA PNG + Baseline YUV 4:2:0 JPEG 并封装 WallPaperInfo.txt。",
    personal_bg: "上传任意图片（>= 160×180，最大 8MB），服务端按手表系统个人中心 8:9 比例自动转码为 320×360 标准规格真 RGBA PNG（防黑屏防卡顿）并上架至大厅（手表端仅部分开放本地目录写权限的机型生效）。"
  };

  const state = {
    watches: [],
    activeToken: "",
    activePublicId: "",
    profile: null,
    emailTimer: null,
    emailCooldown: 0,
    view: "lobby",
    meta: null,
    favorites: [],
    batchMode: false,
    selectedBatch: [],
    inspectSeq: 0,
    lobbyCat: "all",
    lobbyTopic: "",
    lobbyTag: "",
    lobbyCompatOnly: false,
    lobbyQuery: "",
    lobbySort: "default",
    lobbyPrice: "all",
    lobbyPage: 1,
    lobbyPageSize: 20,
    lobbyMaxPage: 1,
    lobbyTotal: 0,
    lobbyReqSeq: 0,
    topics: [],
    topTags: [],
    upKind: "font",
    upFile: null,
    diyStudio: null,
    studio: null,
    qrStream: null,
    qrTimer: null,
    renameTargetToken: "",
    confirmCb: null,
    loginChallenge: null,
    bvEmailTimer: null,
    bvEmailCooldown: 0,
    _mfaPrompting: false,
    settingsSection: "account",
    authorViewToken: "",
    authorViewTab: "works",
    myProfileTab: "works",
    msgFilter: "all",
    notifications: [],
    unreadCount: 0,
    _prefsApplied: false,
    draftWebBgMode: "none",
    draftWebBgValue: "aurora"
  };

  function $(id) {
    return document.getElementById(id);
  }

  // Global image fallback: when primary storage (e.g. COS) fails, auto-switch to Bitiful S4 fallback.
  document.addEventListener("error", (ev) => {
    const t = ev && ev.target;
    if (!t || t.tagName !== "IMG") return;
    const fb = t.dataset && t.dataset.fb;
    if (fb && !t.dataset.fbUsed && t.src !== fb) {
      t.dataset.fbUsed = "1";
      t.src = fb;
    }
  }, true);

  function mountIcons(scope) {
    if (window.ToviIcons) window.ToviIcons.mount(scope || document);
  }

  function snack(msg) {
    if (window.mdui && mdui.snackbar) {
      const sb = mdui.snackbar({ message: String(msg || ""), placement: "bottom" });
      if (sb && sb.style) sb.style.zIndex = "9999";
      return;
    }
    try {
      let box = document.getElementById("tovi-fallback-toast");
      if (!box) {
        box = document.createElement("div");
        box.id = "tovi-fallback-toast";
        box.style.cssText = "position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99999;background:#2b2726;color:#fff;padding:10px 18px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.32);pointer-events:none;transition:opacity 0.2s;";
        document.body.appendChild(box);
      }
      box.textContent = String(msg || "");
      box.style.opacity = "1";
      clearTimeout(box._t);
      box._t = setTimeout(() => { box.style.opacity = "0"; }, 2800);
    } catch (_) {}
  }

  // Unified Custom MD3 Confirm / Prompt / Toast Helper (Zero browser-native alert/confirm/prompt)
  (function initToviUiModal() {
    let activeFinish = null;
    function openModal(mode, opts) {
      return new Promise((resolve) => {
        const dlg = $("dlg-tovi-ui-modal");
        const msgEl = $("tovi-um-msg");
        const wrapEl = $("tovi-um-input-wrap");
        const inpEl = $("tovi-um-input");
        const cancelBtn = $("tovi-um-cancel");
        const okBtn = $("tovi-um-ok");
        if (!dlg || !okBtn || !cancelBtn) {
          resolve(mode === "confirm" ? false : null);
          return;
        }
        if (activeFinish) {
          const prev = activeFinish;
          activeFinish = null;
          prev(mode === "confirm" ? false : null);
        }
        const cfg = (typeof opts === "string") ? { message: opts } : (opts || {});
        dlg.headline = cfg.title || (mode === "confirm" ? "操作确认" : (mode === "alert" ? "提示" : "请输入内容"));
        if (msgEl) {
          msgEl.textContent = String(cfg.message || "");
          msgEl.classList.toggle("hidden", !cfg.message);
        }
        cancelBtn.textContent = cfg.cancelText || "取消";
        cancelBtn.classList.toggle("hidden", mode === "alert");
        okBtn.textContent = cfg.confirmText || (mode === "alert" ? "我知道了" : "确认");
        if (cfg.danger) {
          okBtn.style.setProperty("--mdui-color-primary", "186, 26, 26");
        } else {
          okBtn.style.removeProperty("--mdui-color-primary");
        }
        if (wrapEl && inpEl) {
          if (mode === "prompt") {
            wrapEl.classList.remove("hidden");
            inpEl.label = cfg.label || "";
            inpEl.placeholder = cfg.placeholder || "";
            inpEl.type = cfg.type || "text";
            if (cfg.min !== undefined) inpEl.min = cfg.min; else inpEl.removeAttribute("min");
            if (cfg.max !== undefined) inpEl.max = cfg.max; else inpEl.removeAttribute("max");
            inpEl.value = cfg.value !== undefined && cfg.value !== null ? String(cfg.value) : "";
          } else {
            wrapEl.classList.add("hidden");
          }
        }
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          activeFinish = null;
          okBtn.removeEventListener("click", onOk);
          cancelBtn.removeEventListener("click", onCancel);
          dlg.removeEventListener("closed", onClosed);
          if (inpEl) inpEl.removeEventListener("keydown", onKey);
          dlg.open = false;
          resolve(val);
        };
        const onOk = () => finish((mode === "confirm" || mode === "alert") ? true : (inpEl ? String(inpEl.value || "") : ""));
        const onCancel = () => finish(mode === "confirm" ? false : (mode === "alert" ? true : null));
        const onClosed = () => finish(mode === "confirm" ? false : (mode === "alert" ? true : null));
        const onKey = (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); onOk(); }
          else if (ev.key === "Escape") { ev.preventDefault(); onCancel(); }
        };
        activeFinish = finish;
        okBtn.addEventListener("click", onOk);
        cancelBtn.addEventListener("click", onCancel);
        dlg.addEventListener("closed", onClosed);
        if (inpEl && mode === "prompt") inpEl.addEventListener("keydown", onKey);
        dlg.open = true;
        if (inpEl && mode === "prompt") {
          setTimeout(() => { try { inpEl.focus(); } catch (_) {} }, 60);
        }
      });
    }
  window.ToviUiModal = {
      toast: snack,
      alert: (opts) => openModal("alert", opts),
      confirm: (opts) => openModal("confirm", opts),
      prompt: (opts, defaultVal) => {
        const cfg = (typeof opts === "string") ? { message: opts, value: defaultVal } : Object.assign({}, opts);
        return openModal("prompt", cfg);
      },
    };
  })();

  // Reusable MD3 Related Links Editor (Max 5 custom http/https links with crisp SVG icons)
  const MAX_RELATED_LINKS = 5;
  function createRelatedLinksEditor(hostId, initialLinks) {
    const host = $(hostId);
    if (!host) return null;
    let rows = Array.isArray(initialLinks)
      ? initialLinks.slice(0, MAX_RELATED_LINKS).map((x) => ({
          label: String((x && x.label) || ""),
          url: String((x && x.url) || ""),
        }))
      : [];

    function syncFromDom() {
      const domRows = host.querySelectorAll(".rel-link-edit-row");
      if (!domRows.length && rows.length === 0) return;
      const next = [];
      domRows.forEach((r) => {
        const lInp = r.querySelector(".rel-link-lbl-inp");
        const uInp = r.querySelector(".rel-link-url-inp");
        next.push({
          label: String((lInp && lInp.value) || ""),
          url: String((uInp && uInp.value) || ""),
        });
      });
      rows = next.slice(0, MAX_RELATED_LINKS);
    }

    function render() {
      const canAdd = rows.length < MAX_RELATED_LINKS;
      host.innerHTML = `
        <div class="rel-links-head">
          <div class="rel-links-title">
            <span class="tovi-ic" data-icon="add_link" data-icon-size="17"></span>
            <span>相关链接（可选，最多 ${MAX_RELATED_LINKS} 个）</span>
            <span class="rel-links-cnt">${rows.length} / ${MAX_RELATED_LINKS}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${rows.length ? `<mdui-button class="rel-links-inspect-btn" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="shield"></span>解析并检测</mdui-button>` : ""}
            <mdui-button class="rel-links-add-btn" variant="tonal" size="small" ${canAdd ? "" : "disabled"}>
              <span slot="icon" class="tovi-ic" data-icon="add"></span>
              添加链接
            </mdui-button>
          </div>
        </div>
        <div class="rel-links-list">
          ${rows.length ? rows.map((row, idx) => `
            <div class="rel-link-edit-row" data-ridx="${idx}">
              <mdui-text-field class="rel-link-lbl-inp" variant="outlined" label="链接名称（留空自动解析）" maxlength="28" placeholder="留空自动提取网站标题" value="${escHtml(row.label)}"></mdui-text-field>
              <mdui-text-field class="rel-link-url-inp" variant="outlined" label="网页地址 *" maxlength="320" placeholder="https://example.com" value="${escHtml(row.url)}"></mdui-text-field>
              <mdui-button-icon class="rel-link-del-btn" data-ridx="${idx}" title="移除此链接">
                <span class="tovi-ic" data-icon="delete" data-icon-size="18"></span>
              </mdui-button-icon>
            </div>
          `).join("") : `<div class="rel-links-empty">可添加最多 5 个相关网页链接，系统会自动解析网站标题与圆形站点 LOGO，并对风险网站打标、自动拦截删除恶意链接。</div>`}
        </div>
        <div class="rel-links-preview-strip"></div>
      `;
      mountIcons(host);
      const inspectBtn = host.querySelector(".rel-links-inspect-btn");
      if (inspectBtn) {
        inspectBtn.addEventListener("click", async () => {
          const check = api.getLinks(true);
          if (!check.ok) {
            snack(check.error || "请检查链接格式");
            return;
          }
          if (!check.links.length) {
            snack("请先填写至少一个网页地址");
            return;
          }
          inspectBtn.loading = true;
          try {
            const r = await apiJson("/api/v1/links/inspect", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ relatedLinks: check.links }),
            });
            if (r.data && r.data.ok) {
              const kept = r.data.relatedLinks || [];
              const removed = r.data.removedLinks || [];
              rows = kept.map((k) => ({ label: k.label || "", url: k.url || "" }));
              render();
              const prevBox = host.querySelector(".rel-links-preview-strip");
              if (prevBox) {
                let htmlOut = "";
                if (removed.length) {
                  htmlOut += `<div class="rel-links-removed-banner"><b>已自动拦截并主动删除 ${removed.length} 个恶意链接：</b>${removed.map((x) => `${escHtml(x.url)}（${escHtml(x.reason)}）`).join("；")}</div>`;
                }
                if (kept.length) {
                  htmlOut += kept.map((k) => {
                    const isD = k.riskLevel === "danger";
                    const fav = k.faviconUrl && /^https?:\/\//i.test(k.faviconUrl) ? k.faviconUrl : "";
                    return `<div class="det-link-card ${isD ? "is-danger" : ""}" style="padding:7px 10px;">
                      <div class="det-link-main">
                        <span class="det-link-ic-badge" style="width:32px;height:32px;">${fav ? `<img class="det-link-logo-img" src="${escHtml(fav)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';" />` : ""}<span class="tovi-ic" data-icon="globe" data-icon-size="16" style="${fav ? "display:none;" : ""}"></span></span>
                        <div class="det-link-meta">
                          <div class="det-link-label-row">
                            <span class="det-link-label" style="font-size:12px;">${escHtml(k.label || k.siteTitle || k.host || k.url)}</span>
                            ${isD ? `<span class="det-link-danger-pill"><span class="tovi-ic" data-icon="shield" data-icon-size="11"></span>${escHtml(k.riskTag || "危险网站")}</span>` : `<span style="font-size:10.5px;color:#15803d;font-weight:700;">已解析 · 安全</span>`}
                          </div>
                          ${isD && k.riskReason ? `<div class="det-link-risk-note">${escHtml(k.riskReason)}</div>` : `<div class="det-link-url">${escHtml(k.url)}</div>`}
                        </div>
                      </div>
                    </div>`;
                  }).join("");
                }
                prevBox.innerHTML = htmlOut;
                mountIcons(prevBox);
              }
              snack(removed.length ? `解析完成：保留 ${kept.length} 个，已主动删除 ${removed.length} 个恶意链接` : `已自动解析 ${kept.length} 个站点 LOGO 与安全状态`);
            } else {
              snack((r.data && r.data.error) || "解析失败");
            }
          } finally {
            inspectBtn.loading = false;
          }
        });
      }
      const addBtn = host.querySelector(".rel-links-add-btn");
      if (addBtn) {
        addBtn.addEventListener("click", () => {
          syncFromDom();
          if (rows.length >= MAX_RELATED_LINKS) {
            snack(`最多只能添加 ${MAX_RELATED_LINKS} 个相关链接`);
            return;
          }
          rows.push({ label: "", url: "" });
          render();
          const lastUrl = host.querySelectorAll(".rel-link-url-inp");
          if (lastUrl.length) {
            setTimeout(() => { try { lastUrl[lastUrl.length - 1].focus(); } catch (_) {} }, 30);
          }
        });
      }
      host.querySelectorAll(".rel-link-del-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          syncFromDom();
          const idx = Number(btn.dataset.ridx);
          if (!isNaN(idx) && idx >= 0 && idx < rows.length) {
            rows.splice(idx, 1);
            render();
          }
        });
      });
    }

    const api = {
      getLinks(strictValidate) {
        syncFromDom();
        const out = [];
        for (let i = 0; i < rows.length; i++) {
          const lbl = String(rows[i].label || "").trim();
          let url = String(rows[i].url || "").trim();
          if (!lbl && !url) continue;
          if (!url) {
            if (strictValidate) return { ok: false, error: `第 ${i + 1} 条相关链接尚未填写网页地址` };
            continue;
          }
          if (!/^https?:\/\//i.test(url)) {
            if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
              if (strictValidate) return { ok: false, error: `第 ${i + 1} 条相关链接仅支持 http:// 或 https:// 网址` };
              continue;
            }
            url = "https://" + url;
          }
          try {
            const u = new URL(url);
            if ((u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname || !u.hostname.includes(".")) {
              if (strictValidate) return { ok: false, error: `第 ${i + 1} 条相关链接格式无效，请填写完整域名` };
              continue;
            }
          } catch (_) {
            if (strictValidate) return { ok: false, error: `第 ${i + 1} 条相关链接格式无效` };
            continue;
          }
          out.push({ label: lbl.slice(0, 28), url: url.slice(0, 320) });
        }
        return { ok: true, links: out.slice(0, MAX_RELATED_LINKS) };
      },
      setLinks(newLinks) {
        rows = Array.isArray(newLinks)
          ? newLinks.slice(0, MAX_RELATED_LINKS).map((x) => ({
              label: String((x && x.label) || ""),
              url: String((x && x.url) || ""),
            }))
          : [];
        render();
      },
    };
    render();
    return api;
  }
  window.ToviRelatedLinksEditor = { create: createRelatedLinksEditor, MAX: MAX_RELATED_LINKS };
  let upLinksEditor = null;

  function formatTok(tok) {
    const t = String(tok || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    return t.length === 8 ? (t.slice(0, 4) + "-" + t.slice(4)) : t;
  }

  function renderVBadge(badge, compact) {
    if (!badge || !badge.tier) return "";
    const tier = Number(badge.tier || 0);
    const icMap = { 1: "badge_official", 2: "badge_core", 3: "badge_dev", 4: "badge_creator" };
    const ic = String(badge.icon || icMap[tier] || "badge_core");
    if (compact) {
      return `<span class="tovi-vbadge tier-${tier} compact icon-only" title="${escHtml(String(badge.label || badge.shortLabel || "认证"))}"><span class="tovi-ic" data-icon="${escHtml(ic)}" data-icon-size="15"></span></span>`;
    }
    const lbl = String(badge.label || "官方认证");
    const title = String(badge.desc || lbl);
    return `<span class="tovi-vbadge tier-${tier}" title="${escHtml(title)}"><span class="tovi-ic" data-icon="${escHtml(ic)}" data-icon-size="13"></span><span>${escHtml(lbl)}</span></span>`;
  }

  function normalizeTok(tok) {
    return String(tok || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  }

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }

  function safeLsGet(key, fallback) {
    try { return localStorage.getItem(key); } catch (_) { return fallback === undefined ? null : fallback; }
  }
  function safeLsSet(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
  }

  function applyTheme(dark, seed) {
    const html = document.documentElement;
    html.classList.remove("mdui-theme-light", "mdui-theme-dark");
    html.classList.add(dark ? "mdui-theme-dark" : "mdui-theme-light");
    safeLsSet(LS_THEME, dark ? "dark" : "light");
    const btn = $("theme-toggle-btn");
    if (btn) {
      const ic = btn.querySelector("[data-icon]");
      if (ic) {
        ic.setAttribute("data-icon", dark ? "light_mode" : "dark_mode");
        mountIcons(btn);
      }
    }
    if (seed && window.mdui && mdui.setColorScheme) {
      try { mdui.setColorScheme(seed); } catch (_) {}
      safeLsSet(LS_SEED, seed);
    }
  }

  function saveWatchState() {
    safeLsSet(LS_WATCHES, JSON.stringify(state.watches));
    safeLsSet(LS_ACTIVE, state.activeToken);
  }

  function loadWatchState() {
    try {
      const raw = JSON.parse(safeLsGet(LS_WATCHES) || "[]");
      state.watches = Array.isArray(raw) ? raw : [];
    } catch (e) {
      state.watches = [];
    }
    state.activeToken = safeLsGet(LS_ACTIVE) || (state.watches[0] ? state.watches[0].token : "");
  }

  function getActiveWatch() {
    return state.watches.find((w) => w.token === state.activeToken) || state.watches[0] || null;
  }

  async function apiJson(url, opts) {
    opts = opts || {};
    const headers = Object.assign({}, opts.headers || {});
    if (state.activeToken) headers["X-Watch-Token"] = state.activeToken;
    const aw = getActiveWatch();
    if (aw && aw.sessionToken && !headers["X-Web-Session"]) {
      headers["X-Web-Session"] = aw.sessionToken;
    }
    if (window.ToviI18n && typeof window.ToviI18n.getRequestLang === "function") {
      const rl = window.ToviI18n.getRequestLang();
      if (rl && !headers["X-Tovi-Lang"]) headers["X-Tovi-Lang"] = rl;
    }
    let res;
    try {
      res = await fetch(url, Object.assign({}, opts, { headers }));
    } catch (netErr) {
      return { status: 0, data: { ok: false, error: "网络连接超时或中断，请稍后重试" } };
    }
    const data = await res.json().catch(() => ({ ok: false, error: "响应解析失败" }));
    if (!res.ok && data && !data.error) data.error = "HTTP " + res.status;
    if (res.status === 403 && data && data.accountSuspended && data.suspension) {
      showAccountSuspendedScreen(data.suspension);
      return { status: res.status, data };
    }
    if (res.status === 401 && data && data.requireAuth && state.activeToken && url.indexOf("/api/v1/watch/bind") !== 0 && url.indexOf("/api/v1/watch/logout") !== 0) {
      if (!state._mfaPrompting) {
        state._mfaPrompting = true;
        snack(data.error || "安全会话已失效，请重新完成验证");
        bindToken(state.activeToken).finally(() => {
          state._mfaPrompting = false;
        });
      }
    }
    return { status: res.status, data };
  }

  function confirmAction(title, msg, onConfirm) {
    const dlg = $("dlg-confirm");
    dlg.setAttribute("headline", title || "请确认");
    $("dlg-confirm-msg").textContent = msg || "";
    state.confirmCb = onConfirm;
    dlg.open = true;
  }

  const COVER_PRESETS = {
    sunset: "linear-gradient(135deg, #FF6B4A 0%, #D84326 48%, #6D28D9 100%)",
    aurora: "linear-gradient(135deg, #0EA5E9 0%, #10B981 55%, #0F766E 100%)",
    midnight: "linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #3B82F6 100%)",
    sakura: "linear-gradient(135deg, #FB7185 0%, #F472B6 50%, #A78BFA 100%)",
    forest: "linear-gradient(135deg, #065F46 0%, #059669 50%, #F59E0B 100%)"
  };

  const BG_COLOR_PALETTE = [
    "#0F172A", "#1E293B", "#18181B", "#1F1215",
    "#064E3B", "#0C4A6E", "#312E81", "#4C1D95",
    "#701A75", "#7C2D12", "#F8FAFC", "#FFF1F2"
  ];

  function applyWebAppearance(p) {
    p = p || {};
    const layer = $("tovi-bg-layer");
    const mode = p.webBgMode || "none";
    const val = p.webBgValue || "";
    const dim = (p.webBgDim !== undefined && p.webBgDim !== null) ? Number(p.webBgDim) : 25;
    const blur = (p.webGlassBlur !== undefined && p.webGlassBlur !== null) ? Number(p.webGlassBlur) : 12;
    const alpha = (p.webCardOpacity !== undefined && p.webCardOpacity !== null) ? Number(p.webCardOpacity) : 92;
    document.documentElement.style.setProperty("--tovi-bg-dim", (Math.max(0, Math.min(75, dim)) / 100).toFixed(2));
    document.documentElement.style.setProperty("--tovi-glass-blur", blur + "px");
    document.documentElement.style.setProperty("--tovi-card-alpha", (Math.max(50, Math.min(100, alpha)) / 100).toFixed(2));
    if (layer) {
      if (mode === "preset") {
        layer.style.background = COVER_PRESETS[val] || COVER_PRESETS.aurora;
        layer.style.backgroundImage = COVER_PRESETS[val] || COVER_PRESETS.aurora;
      } else if (mode === "color" && val) {
        layer.style.backgroundImage = "none";
        layer.style.background = val;
      } else if (mode === "image" && val) {
        layer.style.background = "";
        layer.style.backgroundImage = `url("${val.replace(/"/g, "")}")`;
      } else {
        layer.style.background = "none";
        layer.style.backgroundImage = "none";
      }
    }
    const hasBg = mode !== "none" && !(mode === "image" && !val);
    document.body.classList.toggle("has-custom-bg", hasBg);
    const prefs = p.webPrefs || {};
    document.body.dataset.compact = prefs.compactCards ? "1" : "0";
    document.body.dataset.reduceMotion = prefs.reduceMotion ? "1" : "0";
    if (!state._prefsApplied && p && p.token) {
      state._prefsApplied = true;
      if (prefs.defaultSort) {
        state.lobbySort = prefs.defaultSort;
        if ($("lobby-sort")) $("lobby-sort").value = prefs.defaultSort;
      }
      if (prefs.pageSize) {
        const ps = Number(prefs.pageSize) || 20;
        if ([12, 20, 30, 40].includes(ps)) state.lobbyPageSize = ps;
      }
    }
  }

  function renderNavBadges() {
    const cnt = Number(state.unreadCount || 0);
    const txt = cnt > 99 ? "99+" : (cnt > 0 ? String(cnt) : "");
    ["rail-msg-badge", "bar-msg-badge"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.textContent = txt;
      el.classList.toggle("hidden", cnt <= 0);
    });
  }

  async function loadNotifications() {
    if (!state.activeToken) {
      state.notifications = [];
      state.unreadCount = 0;
      state.announcementsMeta = null;
      renderNavBadges();
      return;
    }
    try {
      const { data } = await apiJson("/api/v1/notifications?limit=60");
      if (data && data.ok) {
        state.notifications = Array.isArray(data.notifications) ? data.notifications : [];
        state.unreadCount = Number(data.unreadCount || 0);
        state.announcementsMeta = data.announcementsMeta || null;
        state.urgeMeta = data.urgeMeta || null;
        renderNavBadges();
      }
    } catch (e) {}
  }

  async function openNoticeReader(apiPath, fallbackActor, fallbackTime, onOpened) {
    const { data: bd } = await apiJson(apiPath);
    const dlgN = $("dlg-notice-body");
    if (bd && bd.ok && dlgN) {
      dlgN.headline = bd.title || "站内信";
      const actorStr = bd.actorName || fallbackActor || "Tovi工作室";
      const timeStr = bd.createdAtText || fallbackTime || "";
      $("notice-body-meta").textContent = timeStr ? `${actorStr} · ${timeStr}` : actorStr;
      $("notice-body-text").textContent = bd.body || "";
      $("notice-body-close").onclick = () => { dlgN.open = false; };
      dlgN.open = true;
      if (typeof onOpened === "function") onOpened(bd);
    }
  }

  function syncProfileUI() {
    const p = state.profile || {};
    const tok = state.activeToken || "";
    const topBtn = $("top-profile-btn");
    if (topBtn) topBtn.classList.toggle("hidden", !tok);
    const topSetBtn = $("top-settings-btn");
    if (topSetBtn) topSetBtn.classList.toggle("hidden", !tok);
    const topAv = $("top-profile-avatar");
    const topIc = $("top-profile-ic");
    const topNm = $("top-profile-name");
    if (topNm) topNm.textContent = p.nickname || (tok ? formatTok(tok) : "个人中心");
    if ($("prof-pwd-badge")) {
      $("prof-pwd-badge").textContent = p.hasPassword ? ("已设置 · " + (p.accountName || "账号")) : "未设置";
    }
    if ($("prof-acc-name") && p.accountName && !$("prof-acc-name").value) {
      $("prof-acc-name").value = p.accountName;
    }
    if (topAv && topIc) {
      if (p.avatarUrl) {
        delete topAv.dataset.fbUsed;
        topAv.dataset.fb = p.avatarUrlFallback || "";
        topAv.src = p.avatarUrl;
        topAv.classList.remove("hidden");
        topIc.classList.add("hidden");
      } else {
        topAv.classList.add("hidden");
        topIc.classList.remove("hidden");
      }
    }
    const upAuth = $("up-author");
    if (upAuth && !upAuth.value && p.hasCustomNickname && p.nickname) {
      upAuth.value = p.nickname;
    }
    const dName = $("prof-display-name");
    if (dName) dName.textContent = p.nickname || "未设置昵称";
    const wTok = $("prof-watch-tok");
    if (wTok) wTok.textContent = "绑定识别码（仅本人可见）：" + (tok ? formatTok(tok) : "--");
    const nickInp = $("prof-nickname");
    if (nickInp && document.activeElement !== nickInp) {
      nickInp.value = p.hasCustomNickname ? (p.nickname || "") : "";
    }
    const bioInp = $("prof-bio");
    if (bioInp && document.activeElement !== bioInp) {
      bioInp.value = p.bio || "";
    }
    const covBox = $("cover-preview-box");
    const covPreset = p.coverPreset || "sunset";
    if (covBox) {
      covBox.className = "creator-cover";
      if (p.coverUrl) {
        covBox.style.backgroundImage = `url("${String(p.coverUrl).replace(/"/g, "")}")`;
      } else {
        covBox.style.backgroundImage = "";
        covBox.classList.add("cover-preset-" + covPreset);
      }
    }
    document.querySelectorAll("#cover-preset-strip .preset-swatch").forEach((sw) => {
      sw.classList.toggle("active", !p.coverUrl && sw.dataset.coverPreset === covPreset);
    });
    state.draftWebBgMode = p.webBgMode || "none";
    state.draftWebBgValue = p.webBgValue || "aurora";
    state._syncingUI = true;
    clearTimeout(state._syncUITimer);
    state._syncUITimer = setTimeout(() => { state._syncingUI = false; }, 160);
    if ($("web-bg-mode-seg") && $("web-bg-mode-seg").value !== state.draftWebBgMode) {
      $("web-bg-mode-seg").value = state.draftWebBgMode;
    }
    document.querySelectorAll("#web-bg-preset-strip .preset-swatch").forEach((sw) => {
      sw.classList.toggle("active", state.draftWebBgMode === "preset" && sw.dataset.wbgPreset === state.draftWebBgValue);
    });
    const hexCur = /^#[0-9A-Fa-f]{6}$/.test(state.draftWebBgValue) ? state.draftWebBgValue.toUpperCase() : "#0F172A";
    if ($("web-bg-color-hex") && document.activeElement !== $("web-bg-color-hex")) {
      $("web-bg-color-hex").value = hexCur;
    }
    document.querySelectorAll("#web-bg-color-swatches .diy-sw-dot").forEach((sw) => {
      sw.classList.toggle("active", state.draftWebBgMode === "color" && sw.dataset.wbgCol === hexCur);
    });
    if ($("prof-show-following-sw")) $("prof-show-following-sw").checked = Boolean(p.showFollowingPublic);
    if ($("prof-show-followers-sw")) $("prof-show-followers-sw").checked = (p.showFollowersPublic !== false);
    const dimV = (p.webBgDim !== undefined && p.webBgDim !== null) ? Number(p.webBgDim) : 25;
    const blurV = (p.webGlassBlur !== undefined && p.webGlassBlur !== null) ? Number(p.webGlassBlur) : 12;
    const alphaV = (p.webCardOpacity !== undefined && p.webCardOpacity !== null) ? Number(p.webCardOpacity) : 92;
    if ($("web-bg-dim")) $("web-bg-dim").value = dimV;
    if ($("web-bg-dim-val")) $("web-bg-dim-val").textContent = dimV + "%";
    if ($("web-glass-blur")) $("web-glass-blur").value = blurV;
    if ($("web-blur-val")) $("web-blur-val").textContent = blurV + "px";
    if ($("web-card-opacity")) $("web-card-opacity").value = alphaV;
    if ($("web-alpha-val")) $("web-alpha-val").textContent = alphaV + "%";
    if ($("set-theme-dark-sw")) $("set-theme-dark-sw").checked = document.documentElement.classList.contains("mdui-theme-dark");
    const curSeed = (localStorage.getItem(LS_SEED) || "#D84326").toUpperCase();
    document.querySelectorAll("#set-seed-strip .preset-swatch").forEach((sw) => {
      sw.classList.toggle("active", (sw.dataset.setSeed || "").toUpperCase() === curSeed);
    });
    const prefs = p.webPrefs || {};
    if ($("pref-default-sort")) $("pref-default-sort").value = prefs.defaultSort || "default";
    if ($("pref-page-size")) $("pref-page-size").value = String(prefs.pageSize || 20);
    if ($("pref-compact-cards")) $("pref-compact-cards").checked = Boolean(prefs.compactCards);
    if ($("pref-reduce-motion")) $("pref-reduce-motion").checked = Boolean(prefs.reduceMotion);
    applyWebAppearance(p);
    const avImg = $("prof-avatar-img");
    const avPh = $("prof-avatar-ph");
    if (avImg && avPh) {
      if (p.avatarUrl) {
        delete avImg.dataset.fbUsed;
        avImg.dataset.fb = p.avatarUrlFallback || "";
        avImg.src = p.avatarUrl;
        avImg.classList.remove("hidden");
        avPh.classList.add("hidden");
      } else {
        avImg.classList.add("hidden");
        avPh.classList.remove("hidden");
      }
    }
    const hfOv = $("prof-hf-ov");
    if (hfOv) {
      if (p.headframeUrl) {
        hfOv.src = p.headframeUrl;
        hfOv.classList.remove("hidden");
      } else {
        hfOv.classList.add("hidden");
      }
    }
    const emInp = $("prof-email");
    if (emInp && document.activeElement !== emInp && p.qqEmail) emInp.value = p.qqEmail;
    const emBadge = $("prof-email-badge");
    if (emBadge) {
      emBadge.textContent = p.emailVerified ? "已验证" : "未验证";
      emBadge.style.color = p.emailVerified ? "#10B981" : "";
    }
    const tfaBadge = $("prof-2fa-badge");
    const offBox = $("prof-2fa-off-box");
    const onBox = $("prof-2fa-on-box");
    const enabled = Boolean(p.totpEnabled);
    if (tfaBadge) {
      tfaBadge.textContent = enabled ? "已开启" : "未开启";
      tfaBadge.style.color = enabled ? "#10B981" : "";
    }
    if (offBox) offBox.classList.toggle("hidden", enabled);
    if (onBox) onBox.classList.toggle("hidden", !enabled);
    if (enabled && $("prof-2fa-setup-area")) {
      $("prof-2fa-setup-area").classList.add("hidden");
    }
    const secSum = $("prof-sec-summary");
    if (secSum) {
      if (p.emailVerified && enabled) {
        secSum.textContent = "当前登录保护：QQ 邮箱验证 + 2FA 双重验证已开启（退出后重绑需双重校验）";
      } else if (p.emailVerified) {
        secSum.textContent = "当前登录保护：QQ 邮箱验证已开启（退出后重绑需邮箱验证码）";
      } else if (enabled) {
        secSum.textContent = "当前登录保护：2FA 两步验证已开启（退出后重绑需动态码）";
      } else {
        secSum.textContent = "当前登录保护：未开启（建议绑定 QQ 邮箱或开启 2FA，退出重绑时将强制校验）";
      }
    }
  }

  async function loadProfile() {
    if (!state.activeToken) {
      state.profile = null;
      syncProfileUI();
      return;
    }
    try {
      const { data } = await apiJson("/api/v1/profile");
      if (data && data.ok && data.profile) {
        state.profile = data.profile;
        if (data.publicId || data.profile.publicId) {
          state.activePublicId = String(data.publicId || data.profile.publicId || "");
        }
        syncProfileUI();
        if (window.ToviCreditLegal && window.ToviCreditLegal.refreshBalance) {
          window.ToviCreditLegal.refreshBalance();
        }
      }
    } catch (e) {}
  }

  window.__TOVI_AUTH_HEADERS__ = function () {
    const h = {};
    if (state.activeToken) h["X-Watch-Token"] = state.activeToken;
    const aw = getActiveWatch();
    if (aw && aw.sessionToken) h["X-Web-Session"] = aw.sessionToken;
    return h;
  };
  window.__TOVI_APP_STATE__ = {
    get activeWatch() {
      const aw = getActiveWatch();
      const p = state.profile || {};
      if (!aw) return null;
      return {
        watch_token: aw.token,
        watch_id: aw.watchId || aw.token,
        nickname: p.nickname || aw.alias || "",
        device_model: aw.model || p.deviceModel || "",
        avatar_url: p.avatarUrl || "",
      };
    },
  };

  function isAuthenticated() {
    if (!state.watches || !state.watches.length || !state.activeToken) return false;
    const valid = state.watches.filter((w) => w && w.token && !w._needsReauth);
    return valid.length > 0;
  }

  function enforceAuthGate(msg) {
    state.guestSandbox = false;
    state.forceLoginGate = true;
    syncShellVisibility();
    if (msg) snack(msg);
  }

  function ensureV1GuestBanner() {
    let bar = document.getElementById("v1-guest-preview-bar");
    const mainEl = document.querySelector(".main-container") || document.querySelector("mdui-layout-main");
    if (!bar && mainEl) {
      bar = document.createElement("div");
      bar.id = "v1-guest-preview-bar";
      bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;margin:0 0 12px;border-radius:14px;background:rgba(216,67,38,.08);border:1px solid rgba(216,67,38,.22);font-size:13px;";
      bar.innerHTML = `<div style="min-width:0;line-height:1.45;"><b>访客预览模式</b> · 当前仅可浏览与下载公开作品；推送至手表、评论、点赞、上传与 AI 助手需登录解锁。</div><mdui-button id="v1-guest-bar-login" variant="filled" size="small">绑定 / 登录手表</mdui-button>`;
      mainEl.insertBefore(bar, mainEl.firstChild);
      const lb = bar.querySelector("#v1-guest-bar-login");
      if (lb) lb.addEventListener("click", () => enforceAuthGate());
    }
    return bar;
  }

  function syncShellVisibility() {
    const hasWatch = isAuthenticated();
    const guestSb = !hasWatch && state.guestSandbox;
    const guestPreview = !hasWatch && !guestSb && !state.forceLoginGate;
    $("bind-gate").classList.toggle("hidden", hasWatch || guestSb || guestPreview);
    const shell = $("app-shell");
    shell.classList.toggle("hidden", !hasWatch && !guestSb && !guestPreview);
    if (guestSb) shell.setAttribute("data-guest-sandbox", "1");
    else shell.removeAttribute("data-guest-sandbox");
    if (guestPreview) shell.setAttribute("data-guest-preview", "1");
    else shell.removeAttribute("data-guest-preview");
    if ($("sb-guest-banner")) $("sb-guest-banner").classList.toggle("hidden", !guestSb);
    const gbar = ensureV1GuestBanner();
    if (gbar) gbar.style.display = guestPreview ? "flex" : "none";
    if ($("nav-rail")) $("nav-rail").classList.toggle("hidden", (!hasWatch && !guestPreview) || guestSb);
    if ($("nav-bar")) $("nav-bar").classList.toggle("hidden", (!hasWatch && !guestPreview) || guestSb);
    const topChannel = document.querySelector(".topbar-channel");
    if (topChannel) topChannel.classList.toggle("hidden", !hasWatch && !guestPreview);
    $("active-watch-chip").classList.toggle("hidden", !hasWatch);
    $("top-bind-btn").classList.toggle("hidden", !hasWatch && !guestPreview);
    const bindTxt = $("top-bind-btn") && $("top-bind-btn").querySelector(".top-bind-txt");
    if (bindTxt) bindTxt.textContent = hasWatch ? "加手表" : "登录手表";
    if ($("top-credit-btn")) $("top-credit-btn").classList.toggle("hidden", !hasWatch);
    if ($("top-profile-btn")) $("top-profile-btn").classList.toggle("hidden", !hasWatch);
    if ($("top-settings-btn")) $("top-settings-btn").classList.toggle("hidden", !hasWatch);
    if (!hasWatch) {
      if (guestSb) {
        document.querySelectorAll(".view-pane").forEach((el) => {
          el.classList.toggle("hidden", el.id !== "view-sandbox");
        });
        state.view = "sandbox";
      } else if (guestPreview) {
        const allowGuestViews = ["lobby", "rank", "author", "sandbox"];
        if (!allowGuestViews.includes(state.view)) state.view = "lobby";
        document.querySelectorAll(".view-pane").forEach((el) => {
          el.classList.toggle("hidden", el.id !== "view-" + state.view);
        });
      }
    }
    if (hasWatch) {
      state.guestSandbox = false;
      state.forceLoginGate = false;
      const aw = getActiveWatch();
      if (aw) {
        state.activeToken = aw.token;
        $("active-watch-label").textContent = aw.alias + " (" + formatTok(aw.token) + ")";
      }
      renderWatchChecklists();
    }
    syncProfileUI();
  }

  async function refreshAllBoundWatches() {
    if (!state.watches.length) return;
    const updated = [];
    for (const w of state.watches) {
      try {
        const { status, data } = await apiJson("/api/v1/watch/bind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: w.token, sessionToken: w.sessionToken || "" })
        });
        if (data && data.ok && data.watch) {
          updated.push(Object.assign({}, data.watch, { sessionToken: data.sessionToken || w.sessionToken || "" }));
        } else if (data && data.requireAuth) {
          updated.push(Object.assign({}, w, { _needsReauth: true }));
        } else if (!status || status >= 500) {
          updated.push(w);
        }
      } catch (e) {
        updated.push(w);
      }
    }
    state.watches = updated;
    if (!getActiveWatch()) state.activeToken = updated[0] ? updated[0].token : "";
    saveWatchState();
    syncShellVisibility();
    if (state.watches.length) {
      await Promise.all([loadFavorites(), loadProfile(), loadNotifications()]);
    } else {
      state.profile = null;
      state.favorites = [];
      state.notifications = [];
      state.unreadCount = 0;
      state._prefsApplied = false;
      syncProfileUI();
      renderNavBadges();
    }
  }

  async function loadFavorites() {
    if (!state.activeToken) {
      state.favorites = [];
      return;
    }
    try {
      const { data } = await apiJson(`/api/v1/watch/${encodeURIComponent(state.activeToken)}/favorites`);
      if (data && data.ok && Array.isArray(data.favorites)) {
        state.favorites = data.favorites;
        if (state.view === "lobby") renderLobbyCats();
      }
    } catch (e) {}
  }

  function openBindVerifyDialog(ch, rawToken) {
    state.loginChallenge = Object.assign({ token: rawToken }, ch);
    clearInterval(state.bvEmailTimer);
    state.bvEmailCooldown = 0;
    const sendBtn = $("bv-email-send-btn");
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.loading = false;
      sendBtn.textContent = "发送验证码";
    }
    const hint = $("bv-token-hint");
    if (hint) {
      const disp = String(ch.watchName || ch.publicId || formatTok(ch.token || rawToken) || "").trim();
      hint.textContent = disp
        ? `手表账号「${disp}」已开启安全保护，请先完成以下验证后再登录。`
        : "该手表账号已开启安全保护，请先完成以下验证后再登录。";
    }
    if ($("bv-email-box")) $("bv-email-box").classList.toggle("hidden", !ch.requireEmail);
    if ($("bv-email-masked")) $("bv-email-masked").textContent = ch.maskedEmail || "";
    if ($("bv-email-code")) $("bv-email-code").value = "";
    if ($("bv-totp-box")) $("bv-totp-box").classList.toggle("hidden", !ch.requireTotp);
    if ($("bv-totp-code")) $("bv-totp-code").value = "";
    if ($("dlg-bind") && $("dlg-bind").open) $("dlg-bind").open = false;
    const dlg = $("dlg-bind-verify");
    if (dlg) {
      dlg.open = true;
      mountIcons(dlg);
    }
  }

  async function completeBindSuccess(watch, sessionToken) {
    const entry = Object.assign({}, watch, { sessionToken: sessionToken || "" });
    const idx = state.watches.findIndex((x) => x.token === watch.token);
    if (idx >= 0) state.watches[idx] = entry;
    else state.watches.unshift(entry);

    state.activeToken = watch.token;
    saveWatchState();
    syncShellVisibility();
    if ($("dlg-bind")) $("dlg-bind").open = false;
    if ($("dlg-bind-verify")) $("dlg-bind-verify").open = false;
    snack("已绑定手表：" + watch.alias);
    await Promise.all([loadFavorites(), loadProfile(), loadNotifications()]);
    await loadMeta();
    if (state.studio) {
      state.studio.renderWatchChecklists();
      state.studio.refreshDraftCount();
    }
    switchView(state.view || "lobby");
    return true;
  }

  async function bindByQrTicket(ticket) {
    const t = String(ticket || "").trim();
    if (!t) {
      snack("未识别到有效的 1 分钟动态二维码，请重新扫描手表屏幕");
      return false;
    }
    const { data } = await apiJson("/api/v1/watch/bind", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrTicket: t })
    });
    if (data && data.requireAuth && data.challengeId) {
      openBindVerifyDialog(data, "");
      return false;
    }
    if (!data || !data.ok || !data.watch) {
      snack((data && data.error) || "二维码已过期或无效，请等待手表刷新后重试");
      return false;
    }
    return await completeBindSuccess(data.watch, data.sessionToken || "");
  }

  async function loginByPassword(account, password) {
    const acc = String(account || "").trim();
    const pwd = String(password || "");
    if (!acc || !pwd) {
      snack("请输入登录账号和密码");
      return false;
    }
    const { data } = await apiJson("/api/v1/auth/password-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account: acc, password: pwd })
    });
    if (data && data.requireAuth && data.challengeId) {
      openBindVerifyDialog(data, "");
      return false;
    }
    if (!data || !data.ok || !data.watch) {
      snack((data && data.error) || "账号或密码错误");
      return false;
    }
    return await completeBindSuccess(data.watch, data.sessionToken || "");
  }

  let _watchLoginPollTimer = null;
  function stopWatchLoginPoll() {
    if (_watchLoginPollTimer) {
      clearInterval(_watchLoginPollTimer);
      _watchLoginPollTimer = null;
    }
  }

  async function requestWatchTokenLogin(rawTok, statusEl, triggerBtn) {
    stopWatchLoginPoll();
    const tok = normalizeTok(rawTok);
    if (tok.length !== 8) {
      snack("请输入完整的 8 位手表识别令牌码（例如 AB12-CD34）");
      return false;
    }
    if (triggerBtn) triggerBtn.loading = true;
    try {
      const { data } = await apiJson("/api/v1/auth/watch-login/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tok })
      });
      if (!data || !data.ok || !data.reqId) {
        snack((data && data.error) || "发送授权请求失败");
        return false;
      }
      const reqId = data.reqId;
      let left = Number(data.expiresIn || 90);
      if (statusEl) {
        statusEl.classList.remove("hidden");
        statusEl.textContent = `已向手表发送授权请求，请确保手表已打开 Tovi Play 并点击确认（剩余 ${left} 秒）...`;
      }
      snack("授权请求已发送，请在手表 Tovi Play 内点击确认");
      _watchLoginPollTimer = setInterval(async () => {
        left -= 2;
        if (left <= 0) {
          stopWatchLoginPoll();
          if (statusEl) statusEl.textContent = "手表授权已超时，请确认手表已打开 Tovi Play 后重试。";
          return;
        }
        const res = await apiJson(`/api/v1/auth/watch-login/poll?reqId=${encodeURIComponent(reqId)}&token=${encodeURIComponent(tok)}`);
        const d = res && res.data;
        if (!d) return;
        if (d.status === "pending") {
          if (statusEl) statusEl.textContent = d.message || `等待手表确认（剩余 ${left} 秒）...`;
          return;
        }
        stopWatchLoginPoll();
        if (d.requireAuth && d.challengeId) {
          if (statusEl) statusEl.textContent = "手表已确认，请继续完成邮箱 / 2FA 二次验证";
          openBindVerifyDialog(d, "");
          return;
        }
        if (d.ok && d.watch) {
          if (statusEl) statusEl.classList.add("hidden");
          await completeBindSuccess(d.watch, d.sessionToken || "");
          return;
        }
        if (statusEl) statusEl.textContent = d.error || "手表端未通过本次登录授权";
        snack(d.error || "手表端未通过本次登录授权");
      }, 2000);
      return true;
    } finally {
      if (triggerBtn) triggerBtn.loading = false;
    }
  }

  async function openHeadframePickerDialog() {
    if (!state.activeToken) {
      snack("请先绑定手表");
      return;
    }
    const dlg = $("dlg-headframe");
    const grid = $("dlg-hf-grid");
    if (!dlg || !grid) return;
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;opacity:.7;">正在加载商店头像框...</div>`;
    dlg.open = true;
    const { data } = await apiJson("/api/v1/headframes");
    const items = (data && data.items) || [];
    const curId = (state.profile && state.profile.headframeId) || "";
    const myAv = (state.profile && state.profile.avatarUrl) || "/assets/logo_128.png";
    if (!items.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;opacity:.7;">暂无可用头像框</div>`;
      return;
    }
    grid.innerHTML = items.map((hf) => `
      <div class="tovi-hf-card ${curId === hf.id ? "active" : ""}" data-hf-id="${escHtml(hf.id)}">
        <div class="tovi-hf-prev">
          <img class="hf-base" src="${escHtml(myAv)}" alt="" />
          <img class="tovi-hf-ov" src="${escHtml(hf.frameUrl)}" alt="" />
        </div>
        <div class="tovi-hf-name">${escHtml(hf.name)}</div>
      </div>
    `).join("");
    grid.querySelectorAll(".tovi-hf-card").forEach((card) => {
      card.addEventListener("click", async () => {
        const hid = card.dataset.hfId;
        const r = await apiJson("/api/v1/profile/headframe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: hid, source: "manual" })
        });
        if (r.data && r.data.ok) {
          if (r.data.profile) {
            state.profile = Object.assign({}, state.profile || {}, r.data.profile);
            renderProfileUI();
          }
          snack(r.data.message || "头像框已更新");
          dlg.open = false;
          if (state.view === "author" && state.authorToken) openAuthorProfile(state.authorToken, state.authorTab);
        } else {
          snack((r.data && r.data.error) || "佩戴失败");
        }
      });
    });
  }

  async function bindToken(rawToken) {
    return await requestWatchTokenLogin(rawToken, $("gate-tok-status"), $("gate-tok-req-btn"));
  }

  async function logoutWatch(tok, silent) {
    const target = normalizeTok(tok);
    const w = state.watches.find((x) => x.token === target);
    const sid = w ? (w.sessionToken || "") : "";
    try {
      await apiJson("/api/v1/watch/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: target, sessionToken: sid })
      });
    } catch (e) {}
    state.watches = state.watches.filter((x) => x.token !== target);
    if (state.activeToken === target) {
      state.activeToken = state.watches[0] ? state.watches[0].token : "";
    }
    if (!state.activeToken) {
      state.profile = null;
      state.favorites = [];
      state.notifications = [];
      state.unreadCount = 0;
      state._prefsApplied = false;
      if (state.studio) state.studio.clearLineage();
      renderNavBadges();
    }
    saveWatchState();
    syncShellVisibility();
    syncProfileUI();
    if (state.watches.length) {
      await Promise.all([loadFavorites(), loadProfile(), loadNotifications()]);
      if (state.view === "settings" && state.settingsSection === "watches") renderWatchesView();
    }
    if (!silent) {
      snack("已安全退出登录，下次绑定需重新验证");
    }
  }

  function renderLevelPill(lvObj, compact) {
    if (!lvObj || !lvObj.level) return "";
    const lv = Math.max(1, Math.min(6, Number(lvObj.level) || 1));
    return `<span class="lv-badge lv-${lv}${compact ? " compact" : ""}" title="活跃纪念等级（Lv${lv} · ${Number(lvObj.xp || 0)} 经验），无任何附加特权">Lv${lv}</span>`;
  }

  function renderAboutVersion() {
    const el = $("about-app-ver");
    if (!el) return;
    const rpk = state.meta && state.meta.rpk;
    if (rpk && rpk.versionName) {
      const ch = rpk.releaseChannelLabel || (rpk.isBeta ? "测试版" : "正式版");
      el.textContent = `v${rpk.versionName} · ${ch}`;
    } else {
      el.textContent = "版本获取中…";
    }
  }

  function setSettingsSection(sec) {
    renderAboutVersion();
    const valid = ["account", "appearance", "store", "security", "watches", "client", "device", "about"];
    const target = valid.includes(sec) ? sec : "account";
    state.settingsSection = target;
    document.querySelectorAll("#settings-nav-list .settings-nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setSec === target);
    });
    valid.forEach((s) => {
      const el = $("set-sec-" + s);
      if (el) el.classList.toggle("hidden", s !== target);
    });
    if (target === "watches") renderWatchesView();
    else if (target === "client") renderAppView();
    else if (target === "security") {
      loadBindingStatus();
      if (window.ToviLoadQqBotCard) window.ToviLoadQqBotCard();
      if (window.ToviPM && $("v1-pm-settings-host")) window.ToviPM.mountSettingsCard($("v1-pm-settings-host"));
    }
    else if (target === "account" || target === "appearance") loadProfile();
    else if (target === "device" && window.ToviPlayUI && window.ToviPlayUI.loadDeviceInfo) window.ToviPlayUI.loadDeviceInfo();
  }

  async function loadBindingStatus() {
    const el = $("set-bound-summary");
    if (!el || !state.activeToken) return;
    try {
      const { data } = await apiJson("/api/v1/watch/binding-status");
      if (data && data.ok) {
        const cnt = Number(data.deviceCount || 0);
        el.textContent = cnt > 0
          ? `当前共有 ${cnt} 台网页设备绑定此手表`
          : "当前暂无活跃网页端会话";
      }
    } catch (e) {}
  }

  function openAuthorProfile(token, initialTab) {
    const aid = String(token || "OFFICIAL").trim() || "OFFICIAL";
    if ((state.activeToken && aid === state.activeToken) || (state.activePublicId && aid === state.activePublicId)) {
      state.myProfileTab = initialTab || "works";
      switchView("profile");
      return;
    }
    state.authorViewToken = aid;
    state.authorViewTab = initialTab || "works";
    switchView("author");
  }

  function renderUserRelGrid(container, users, emptyText) {
    if (!container) return;
    if (!users || !users.length) {
      container.innerHTML = `<div style="padding:32px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(emptyText || "暂无数据")}</div>`;
      return;
    }
    const grid = document.createElement("div");
    grid.className = "user-rel-grid";
    users.forEach((u) => {
      const card = document.createElement("div");
      card.className = "user-rel-card";
      const av = u.avatarUrl
        ? `<img src="${escHtml(u.avatarUrl)}" data-fb="${escHtml(u.avatarUrlFallback || "")}" alt="" />`
        : `<span class="tovi-ic" data-icon="user" data-icon-size="22"></span>`;
      const hfOv = u.headframeUrl ? `<img class="tovi-hf-ov" src="${escHtml(u.headframeUrl)}" alt="" />` : "";
      const followBtnHtml = (u.isSelf || (u.accountSuspended && !u.isFollowing)) ? "" : `<mdui-button class="urel-fbtn" variant="${u.isFollowing ? "tonal" : "filled"}" size="small">${u.isFollowing ? "已关注" : "关注"}</mdui-button>`;
      const uBadgeHtml = u.accountSuspended ? "" : renderVBadge(u.badge, true);
      const uSubText = u.accountSuspended ? (u.bio || "该账号因违反社区规定已被封禁") : (u.bio || ("粉丝 " + Number(u.followersCount || 0)));
      card.innerHTML = `
        <div class="user-rel-av${u.accountSuspended ? " is-suspended-av" : ""}">${av}${hfOv}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:4px;min-width:0;font-size:14px;font-weight:700;"><span class="tovi-name-ellipsis">${escHtml(u.nickname || "Tovi 创作者")}</span>${uBadgeHtml}</div>
          <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(uSubText)}</div>
        </div>
        ${followBtnHtml}
      `;
      card.addEventListener("click", () => openAuthorProfile(u.token));
      const fbtn = card.querySelector(".urel-fbtn");
      if (fbtn) {
        fbtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const { data } = await apiJson(`/api/v1/authors/${encodeURIComponent(u.token)}/follow`, { method: "POST" });
          if (data && data.ok) {
            u.isFollowing = Boolean(data.following);
            fbtn.setAttribute("variant", u.isFollowing ? "tonal" : "filled");
            fbtn.textContent = u.isFollowing ? "已关注" : "关注";
            snack(u.isFollowing ? "已关注 " + (u.nickname || "该作者") : "已取消关注");
          } else if (data && data.error) {
            snack(data.error);
          }
        });
      }
      grid.appendChild(card);
    });
    container.innerHTML = "";
    container.appendChild(grid);
    mountIcons(grid);
  }

  async function loadAuthorSubTab(prefix, token, tab, worksCache) {
    const contentEl = $(prefix === "my" ? "prof-social-content" : "auth-social-content");
    const tabsEl = $(prefix === "my" ? "prof-social-tabs" : "auth-social-tabs");
    if (!contentEl) return;
    if (tabsEl && tabsEl.value !== tab) {
      tabsEl._syncingTabs = true;
      tabsEl.value = tab;
      requestAnimationFrame(() => setTimeout(() => { tabsEl._syncingTabs = false; }, 60));
    }
    if (prefix === "my") state.myProfileTab = tab;
    else state.authorViewTab = tab;

    if (tab === "works") {
      const works = Array.isArray(worksCache) ? worksCache : [];
      const rpkWorks = (tabsEl && Array.isArray(tabsEl._rpkWorksCache)) ? tabsEl._rpkWorksCache : [];
      const curStoreTab = (tabsEl && tabsEl._worksStoreTab) || "rpk";

      contentEl.innerHTML = "";
      const swBar = document.createElement("div");
      swBar.className = "tp-dual-subbar";
      swBar.innerHTML = `
        <button type="button" class="tp-dual-subbtn ${curStoreTab === "rpk" ? "active" : ""}" data-ws="rpk">RPK 应用 (${rpkWorks.length})</button>
        <button type="button" class="tp-dual-subbtn ${curStoreTab === "theme" ? "active" : ""}" data-ws="theme">主题作品 (${works.length})</button>
      `;
      contentEl.appendChild(swBar);
      swBar.querySelectorAll(".tp-dual-subbtn").forEach((b) => {
        b.onclick = () => {
          if (tabsEl) tabsEl._worksStoreTab = b.dataset.ws;
          loadAuthorSubTab(prefix, token, "works", works);
        };
      });

      if (curStoreTab === "rpk") {
        if (!rpkWorks.length) {
          const emptyR = document.createElement("div");
          emptyR.className = "surface-panel";
          emptyR.style.cssText = "align-items:center;text-align:center;padding:30px 20px;";
          emptyR.innerHTML = `
            <div style="font-size:14.5px;font-weight:700;">暂无已上架的 RPK 快应用</div>
            ${works.length > 0
              ? `<div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">该创作者已发布 ${works.length} 个主题作品</div>
                 <mdui-button class="tp-jump-theme-btn" variant="tonal" size="small">查看 Ta 的 ${works.length} 个主题作品</mdui-button>`
              : `<div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">该创作者暂未发布快应用</div>`
            }
          `;
          contentEl.appendChild(emptyR);
          const jb = emptyR.querySelector(".tp-jump-theme-btn");
          if (jb) {
            jb.onclick = () => {
              if (tabsEl) tabsEl._worksStoreTab = "theme";
              loadAuthorSubTab(prefix, token, "works", works);
            };
          }
          return;
        }
        const rgrid = document.createElement("div");
        rgrid.className = "item-grid";
        rpkWorks.forEach((a) => {
          rgrid.appendChild(createResourceCard(a));
        });
        contentEl.appendChild(rgrid);
        return;
      }

      if (!works.length) {
        if (prefix === "my") {
          const emp = document.createElement("div");
          emp.innerHTML = `
            <div class="surface-panel" style="align-items:center;text-align:center;padding:34px 20px;">
              <div style="font-size:15px;font-weight:700;">还没有发布过主题作品</div>
              <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">在创作工坊制作表盘或上传字体/壁纸，发布后将展示在个人主页</div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px;">
                <mdui-button id="my-empty-diy" variant="filled">进入创作工坊</mdui-button>
                <mdui-button id="my-empty-up" variant="tonal">上传作品</mdui-button>
              </div>
            </div>
          `;
          contentEl.appendChild(emp);
          if ($("my-empty-diy")) $("my-empty-diy").addEventListener("click", () => switchView("diy"));
          if ($("my-empty-up")) $("my-empty-up").addEventListener("click", () => switchView("upload"));
        } else {
          const emp = document.createElement("div");
          emp.style.cssText = "padding:36px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));";
          emp.textContent = "暂无公开发布的主题作品";
          contentEl.appendChild(emp);
        }
        return;
      }
      const grid = document.createElement("div");
      grid.className = "item-grid";
      works.forEach((it) => grid.appendChild(createResourceCard(it)));
      contentEl.appendChild(grid);
      return;
    }

    contentEl.innerHTML = `<div style="padding:32px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">正在加载列表...</div>`;
    const ep = tab === "following" ? "following" : "followers";
    const { status, data } = await apiJson(`/api/v1/authors/${encodeURIComponent(token)}/${ep}`);
    if (status === 403 || (data && data.private)) {
      contentEl.innerHTML = `<div class="surface-panel" style="padding:28px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml((data && data.error) || "该创作者未公开此列表")}</div>`;
      return;
    }
    const users = (data && data.ok && Array.isArray(data.users)) ? data.users : [];
    renderUserRelGrid(contentEl, users, tab === "following" ? "暂未关注任何创作者" : "暂时还没有粉丝");
  }

  async function loadAuthorView(prefix, token, tab) {
    const heroEl = $(prefix === "my" ? "my-creator-hero" : "auth-creator-hero");
    const contentEl = $(prefix === "my" ? "prof-social-content" : "auth-social-content");
    if (!heroEl || !contentEl) return;
    if (!token) {
      heroEl.innerHTML = "";
      contentEl.innerHTML = `<div style="padding:36px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">请先绑定手表</div>`;
      return;
    }
    heroEl.innerHTML = `<div class="creator-hero"><div style="padding:32px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">正在加载创作者主页...</div></div>`;
    const { data } = await apiJson(`/api/v1/authors/${encodeURIComponent(token)}`);
    let a = (data && data.ok && data.author) ? data.author : null;
    let works = (data && data.ok && Array.isArray(data.themeWorks || data.works)) ? (data.themeWorks || data.works) : [];
    let rpkWorks = (data && data.ok && Array.isArray(data.rpkWorks)) ? data.rpkWorks : [];
    let isFallback = false;
    if (!a) {
      if (prefix === "my" && state.activeToken) {
        const p = state.profile || {};
        const aw = getActiveWatch();
        isFallback = true;
        a = {
          token: state.activeToken,
          nickname: p.nickname || (aw && aw.alias) || formatTok(state.activeToken),
          avatarUrl: p.avatarUrl || "",
          avatarUrlFallback: p.avatarUrlFallback || "",
          bio: p.bio || "",
          coverUrl: p.coverUrl || "",
          coverUrlFallback: p.coverUrlFallback || "",
          coverPreset: p.coverPreset || "sunset",
          followersCount: 0,
          followingCount: 0,
          totalLikes: 0,
          worksCount: 0,
          isFollowing: false,
          isSelf: true
        };
      } else {
        heroEl.innerHTML = `<div class="creator-hero"><div style="padding:32px;text-align:center;">未找到该创作者主页</div></div>`;
        contentEl.innerHTML = "";
        return;
      }
    }
    const activeTab = tab || "works";
    const tabsEl = $(prefix === "my" ? "prof-social-tabs" : "auth-social-tabs");
    if (a.accountSuspended) {
      if (tabsEl) tabsEl.classList.add("hidden");
      const bioBlock = a.bio ? `<div class="creator-bio">${escHtml(a.bio)}</div>` : "";
      heroEl.innerHTML = `
        <div class="creator-hero is-suspended">
          <div class="creator-cover cover-preset-suspended"></div>
          <div class="creator-body">
            <div class="creator-head-row">
              <div class="creator-ident">
                <div class="creator-avatar is-suspended-av"><span class="tovi-ic" data-icon="user" data-icon-size="34"></span></div>
                <div class="creator-name-wrap">
                  <div class="creator-name">${escHtml(a.nickname || "用户已重置")}</div>
                  ${bioBlock}
                </div>
              </div>
            </div>
            <div class="creator-stats is-suspended-stats">
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">作品</span></div>
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">关注</span></div>
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">粉丝</span></div>
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">获赞</span></div>
            </div>
          </div>
        </div>
      `;
      contentEl.innerHTML = `
        <div class="suspended-profile-empty">
          <div class="suspended-profile-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"></circle>
              <line x1="12" y1="8" x2="12" y2="12.5"></line>
              <circle cx="12" cy="16" r="0.8" fill="currentColor"></circle>
            </svg>
          </div>
          <div class="suspended-profile-title">${escHtml(a.suspendedHint || "该账号因违反社区规定已被封禁")}</div>
          <div class="suspended-profile-sub">相关作品与动态已隐藏</div>
        </div>
      `;
      mountIcons(heroEl);
      return;
    }
    if (tabsEl) tabsEl.classList.remove("hidden");
    const covStyle = a.coverUrl
      ? `style="background-image:url('${escHtml(a.coverUrl)}')" data-fb="${escHtml(a.coverUrlFallback || "")}"`
      : "";
    const covCls = a.coverUrl ? "creator-cover" : `creator-cover cover-preset-${escHtml(a.coverPreset || (a.token === "OFFICIAL" ? "official" : (a.token === "SAFETY_BOT" ? "safety" : "sunset")))}`;
    const coverEditFab = a.isSelf
      ? `<button type="button" class="cover-edit-fab"><span class="tovi-ic" data-icon="image" data-icon-size="14"></span>更换封面</button>`
      : "";
    const avHtml = (a.avatarUrl
      ? `<img src="${escHtml(a.avatarUrl)}" data-fb="${escHtml(a.avatarUrlFallback || "")}" alt="${escHtml(a.nickname || "")}" />`
      : `<span class="tovi-ic" data-icon="user" data-icon-size="34"></span>`) + (a.headframeUrl ? `<img class="tovi-hf-ov" src="${escHtml(a.headframeUrl)}" alt="" />` : "");
    const actionBtn = a.isSelf
      ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
           <mdui-button class="creator-edit-btn" variant="tonal"><span slot="icon" class="tovi-ic" data-icon="edit"></span>编辑资料</mdui-button>
           <mdui-button class="creator-hf-btn" variant="outlined"><span slot="icon" class="tovi-ic" data-icon="spark"></span>头像框</mdui-button>
           <mdui-button class="creator-pref-btn" variant="outlined"><span slot="icon" class="tovi-ic" data-icon="settings"></span>设置</mdui-button>
           ${isFallback ? `<mdui-button class="creator-retry-btn" variant="text">刷新</mdui-button>` : ""}
         </div>`
      : `<div style="display:flex;gap:8px;flex-wrap:wrap;">
           <mdui-button class="creator-follow-btn" variant="${a.isFollowing ? "tonal" : "filled"}"><span slot="icon" class="tovi-ic" data-icon="${a.isFollowing ? "check" : "add"}"></span><span>${a.isMutual ? "互相关注" : (a.isFollowing ? "已关注" : (a.isBlockedByMe ? "已拉黑" : "关注作者"))}</span></mdui-button>
           ${(!a.isBlockedByMe && !a.hasBlockedMe && a.token !== "OFFICIAL" && a.token !== "SAFETY_BOT") ? `<mdui-button class="creator-dm-btn" variant="outlined"><span slot="icon" class="tovi-ic" data-icon="bubble"></span><span>发私信</span></mdui-button>` : ""}
         </div>`;
    const badgeHtml = renderVBadge(a.badge, false);
    const levelHtml = a.level ? renderLevelPill(a.level, false) : "";
    const joinedTag = Number(a.joinedDays || 0) > 0 && a.token !== "OFFICIAL" && a.token !== "SAFETY_BOT"
      ? `<span class="creator-tok-badge" style="opacity:.85;">已陪伴 ${Number(a.joinedDays)} 天</span>`
      : "";
    const tokTag = (a.isSelf && a.bindCode)
      ? `<span class="creator-tok-badge" title="仅本人可见的手表识别码">我的识别码 ${escHtml(a.bindCode)}</span>`
      : "";
    const heroExtraCls = a.token === "OFFICIAL" ? " is-official" : (a.token === "SAFETY_BOT" ? " is-safety-bot" : "");
    const avRingCls = (a.badge && Number(a.badge.tier) === 1) ? " tier-1" : ((a.badge && Number(a.badge.tier) === 2) ? " tier-2" : "");
    const officialBarHtml = "";
    const muteBannerHtml = (a.isSelf && a.muteStatus && a.muteStatus.muted)
      ? `<div class="mute-status-banner"><span class="tovi-ic" data-icon="safety_shield" data-icon-size="16"></span><span>当前账号处于全端禁言期，剩余 ${escHtml(a.muteStatus.remainingText || "")} 解禁（预计 ${escHtml(a.muteStatus.muteUntilText || "")}）</span></div>`
      : "";
    const dlStatHtml = (a.token === "OFFICIAL" && Number(a.totalDownloads || 0) > 0)
      ? `<div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">${Number(a.totalDownloads || 0)}</span><span class="stat-lbl">总下载</span></div>`
      : "";

    heroEl.innerHTML = `
      <div class="creator-hero${heroExtraCls}">
        <div class="${covCls}" ${covStyle}>${coverEditFab}</div>
        <div class="creator-body">
          <div class="creator-head-row">
            <div class="creator-ident">
              <div class="creator-avatar${avRingCls}">${avHtml}</div>
              <div class="creator-name-wrap">
                <div class="creator-name">${escHtml(a.nickname || "Tovi 创作者")}${levelHtml}${badgeHtml}${joinedTag}${tokTag}</div>
                <div class="creator-bio">${escHtml(a.bio || (a.token === "OFFICIAL" ? "Tovi Play 官方团队" : "点击编辑资料添加个人签名，展示你的创作风格"))}</div>
              </div>
            </div>
            <div>${actionBtn}</div>
          </div>
          <div class="creator-stats">
            <button type="button" class="stat-pill-btn" data-jump-tab="works"><span class="stat-num">${Number(a.worksCount || 0)}</span><span class="stat-lbl">作品</span></button>
            <button type="button" class="stat-pill-btn" data-jump-tab="following"><span class="stat-num">${Number(a.followingCount || 0)}</span><span class="stat-lbl">关注</span></button>
            <button type="button" class="stat-pill-btn" data-jump-tab="followers"><span class="stat-num" id="${prefix}-followers-num">${Number(a.followersCount || 0)}</span><span class="stat-lbl">粉丝</span></button>
            <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">${Number(a.totalLikes || 0)}</span><span class="stat-lbl">获赞</span></div>
            ${dlStatHtml}
          </div>
          ${officialBarHtml}
          ${muteBannerHtml}
        </div>
      </div>
    `;
    mountIcons(heroEl);
    if (prefix === "my" && window.ToviPlayUI && window.ToviPlayUI.loadMyCheckinCalendar) {
      window.ToviPlayUI.loadMyCheckinCalendar();
    }

    const covBtn = heroEl.querySelector(".cover-edit-fab");
    if (covBtn) {
      covBtn.addEventListener("click", () => {
        state.settingsSection = "account";
        switchView("settings");
      });
    }
    const editBtn = heroEl.querySelector(".creator-edit-btn");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        state.settingsSection = "account";
        switchView("settings");
      });
    }
    const hfBtn = heroEl.querySelector(".creator-hf-btn");
    if (hfBtn) {
      hfBtn.addEventListener("click", openHeadframePickerDialog);
    }
    const prefBtn = heroEl.querySelector(".creator-pref-btn");
    if (prefBtn) {
      prefBtn.addEventListener("click", () => {
        state.settingsSection = "appearance";
        switchView("settings");
      });
    }
    const retryBtn = heroEl.querySelector(".creator-retry-btn");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => loadAuthorView(prefix, token, activeTab));
    }
    const dmBtn = heroEl.querySelector(".creator-dm-btn");
    if (dmBtn) {
      dmBtn.addEventListener("click", () => {
        if (window.ToviPM) {
          window.ToviPM.openDmWithUser(a.token, (tid) => {
            window.__toviPendingPmTid = tid;
            switchView("pm");
          });
        }
      });
    }
    const fBtn = heroEl.querySelector(".creator-follow-btn");
    if (fBtn) {
      const syncV1Follow = () => {
        const numEl = $(`${prefix}-followers-num`);
        if (numEl) numEl.textContent = String(a.followersCount || 0);
        fBtn.setAttribute("variant", a.isFollowing ? "tonal" : "filled");
        const ic = fBtn.querySelector("[data-icon]");
        if (ic) { ic.setAttribute("data-icon", a.isFollowing ? "check" : "add"); mountIcons(fBtn); }
        const span = fBtn.querySelector("span:last-child");
        if (span) span.textContent = a.isMutual ? "互相关注" : (a.isFollowing ? "已关注" : (a.isBlockedByMe ? "已拉黑" : "关注作者"));
        if (dmBtn) dmBtn.style.display = (a.isBlockedByMe || a.hasBlockedMe) ? "none" : "";
      };
      fBtn.addEventListener("click", async () => {
        if (a.isBlockedByMe) { snack("您已将对方拉入黑名单，请在设置中移出黑名单"); return; }
        if (a.isFollowing && window.ToviPM) {
          window.ToviPM.openFollowActionModal({
            targetToken: a.token,
            nickname: a.nickname || a.token,
            isMutual: Boolean(a.isMutual),
            onChanged: (st) => {
              a.isFollowing = Boolean(st.isFollowing);
              a.isMutual = Boolean(st.isMutual);
              a.isBlockedByMe = Boolean(st.isBlockedByMe);
              if (st.followersCount !== undefined) a.followersCount = Number(st.followersCount || 0);
              syncV1Follow();
            },
          });
          return;
        }
        const res = await apiJson(`/api/v1/authors/${encodeURIComponent(a.token)}/follow`, { method: "POST" });
        if (res.data && res.data.ok) {
          a.isFollowing = Boolean(res.data.following);
          a.isMutual = Boolean(res.data.isMutual);
          a.followersCount = Number(res.data.followersCount || 0);
          syncV1Follow();
          snack(a.isMutual ? "已互相关注，现可自由私信" : (a.isFollowing ? "已关注 " + (a.nickname || a.token) : "已取消关注"));
        } else if (res.data && res.data.error) {
          snack(res.data.error);
        }
      });
    }
    const tabFg = $(prefix === "my" ? "prof-tab-following" : "auth-tab-following");
    const tabFr = $(prefix === "my" ? "prof-tab-followers" : "auth-tab-followers");
    const canFg = a.isSelf || Boolean(a.canViewFollowing);
    const canFr = a.isSelf || Boolean(a.canViewFollowers);
    if (tabFg) tabFg.classList.toggle("hidden", !canFg);
    if (tabFr) tabFr.classList.toggle("hidden", !canFr);
    let safeTab = activeTab;
    if (safeTab === "following" && !canFg) safeTab = "works";
    if (safeTab === "followers" && !canFr) safeTab = "works";

    heroEl.querySelectorAll("[data-jump-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const jt = btn.dataset.jumpTab;
        if (jt === "following" && !canFg) {
          snack("该创作者仅限本人查看关注列表");
          return;
        }
        if (jt === "followers" && !canFr) {
          snack("该创作者已隐藏粉丝列表");
          return;
        }
        loadAuthorSubTab(prefix, a.token, jt, works);
      });
    });

    if (tabsEl) {
      tabsEl._worksCache = works;
      tabsEl._rpkWorksCache = rpkWorks;
      tabsEl._authorToken = a.token;
    }
    await loadAuthorSubTab(prefix, a.token, safeTab, works);
  }

  async function renderAnnouncementsFolder(listEl) {
    const chips = $("msg-filter-chips");
    const subhead = $("msg-ann-subhead");
    if (chips) chips.classList.add("hidden");
    if (subhead) {
      subhead.classList.remove("hidden");
      mountIcons(subhead);
    }
    const backBtn = $("msg-ann-back");
    if (backBtn) {
      backBtn.onclick = () => {
        state.msgAnnView = false;
        renderMessagesList();
      };
    }
    listEl.innerHTML = `<div class="surface-panel" style="text-align:center;padding:30px;color:rgb(var(--mdui-color-on-surface-variant));">正在读取 Tovi工作室更新公告...</div>`;
    const { data } = await apiJson("/api/v1/announcements?limit=50");
    const anns = (data && data.ok && Array.isArray(data.announcements)) ? data.announcements : [];
    if (!anns.length) {
      listEl.innerHTML = `<div class="surface-panel" style="text-align:center;padding:36px;color:rgb(var(--mdui-color-on-surface-variant));">暂无历史更新公告</div>`;
      return;
    }
    listEl.innerHTML = "";
    anns.forEach((ann) => {
      const card = document.createElement("div");
      card.className = "msg-card" + (ann.read ? "" : " unread");
      const av = ann.actorAvatar
        ? `<img src="${escHtml(ann.actorAvatar)}" alt="" />`
        : `<span class="tovi-ic" data-icon="badge_official" data-icon-size="20"></span>`;
      const verTag = ann.version ? `<span class="cmt-author-badge">${escHtml(ann.version)}</span>` : `<span class="cmt-author-badge">更新公告</span>`;
      const badgeHtml = renderVBadge(ann.actorBadge, true);
      card.innerHTML = `
        <div class="msg-av">${av}</div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">${escHtml(ann.actorName || "Tovi工作室")}</span>${badgeHtml}</span>
            ${verTag}
            <span class="msg-time">${escHtml(ann.createdAtText || "")}</span>
          </div>
          <div style="font-size:13.5px;font-weight:700;margin-top:4px;word-break:break-word;">${escHtml(ann.title || "更新公告")}</div>
          <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;word-break:break-word;">${escHtml(ann.snippet || "")} <span style="color:rgb(var(--mdui-color-primary));font-weight:700;">· 点击阅读全文</span></div>
        </div>
      `;
      card.addEventListener("click", () => {
        openNoticeReader(`/api/v1/announcements/${encodeURIComponent(ann.id)}`, ann.actorName, ann.createdAtText, () => {
          if (!ann.read) {
            ann.read = true;
            card.classList.remove("unread");
            loadNotifications();
          }
        });
      });
      listEl.appendChild(card);
    });
    mountIcons(listEl);
  }

  async function renderUrgeFolder(listEl) {
    const chips = $("msg-filter-chips");
    if (chips) chips.classList.add("hidden");
    listEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
        <mdui-button id="msg-urge-back-btn" variant="tonal" size="small">← 返回消息列表</mdui-button>
        <span style="font-size:14px;font-weight:700;">催更通知专栏（独立折叠，不刷屏主消息）</span>
      </div>
      <div class="surface-panel" style="padding:22px;text-align:center;">正在加载催更通知...</div>`;
    if ($("msg-urge-back-btn")) {
      $("msg-urge-back-btn").onclick = () => { state.msgUrgeView = false; renderMessagesList(); };
    }
    const { data } = await apiJson("/api/v1/notifications/urge");
    await apiJson("/api/v1/notifications/urge/read", { method: "POST" });
    loadNotifications();
    const items = (data && data.ok && Array.isArray(data.items)) ? data.items : [];
    const backBar = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
        <mdui-button id="msg-urge-back-btn" variant="tonal" size="small">← 返回消息列表</mdui-button>
        <span style="font-size:14px;font-weight:700;">催更通知（共 ${items.length} 条）</span>
      </div>`;
    if (!items.length) {
      listEl.innerHTML = backBar + `<div class="surface-panel" style="padding:28px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">暂时还没有收到催更提醒</div>`;
    } else {
      listEl.innerHTML = backBar + items.map((n) => `
        <div class="msg-card ${n.read ? "" : "unread"}">
          <div class="msg-av">${n.actorAvatar ? `<img src="${escHtml(n.actorAvatar)}" alt="" />` : `<span class="tovi-ic" data-icon="user" data-icon-size="20"></span>`}</div>
          <div style="flex:1;min-width:0;">
            <div class="msg-head-row">
              <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">${escHtml(n.actorName || "表友")}</span></span>
              <span class="cmt-author-badge">催更</span>
              <span class="msg-time">${escHtml(n.createdAtText || "")}</span>
            </div>
            <div style="font-size:13px;margin-top:3px;">${escHtml(n.snippet || "")}</div>
          </div>
        </div>`).join("");
    }
    if ($("msg-urge-back-btn")) {
      $("msg-urge-back-btn").onclick = () => { state.msgUrgeView = false; renderMessagesList(); };
    }
    mountIcons(listEl);
  }

  function renderMessagesList() {
    const listEl = $("msg-list");
    if (!listEl) return;
    if (state.msgAnnView) {
      renderAnnouncementsFolder(listEl);
      return;
    }
    if (state.msgUrgeView) {
      renderUrgeFolder(listEl);
      return;
    }
    const chips = $("msg-filter-chips");
    const subhead = $("msg-ann-subhead");
    if (chips) chips.classList.remove("hidden");
    if (subhead) subhead.classList.add("hidden");
    const f = state.msgFilter || "all";
    const rows = (state.notifications || []).filter((n) => {
      if (f === "all") return true;
      if (f === "safety") return n.type === "safety_warn" || n.type === "safety_mute" || n.type === "safety_notice";
      if (f === "new_work") return n.type === "new_work";
      if (f === "interact") return ["like", "comment", "reply", "urge", "rate"].includes(n.type);
      if (f === "follow") return n.type === "follow";
      return true;
    }).filter((n) => {
      const np = (window.ToviV5 && window.ToviV5.getNotifPrefs) ? window.ToviV5.getNotifPrefs() : null;
      if (!np) return true;
      if (n.type === "like" && np.like === false) return false;
      if ((n.type === "comment" || n.type === "reply") && np.comment === false) return false;
      if (n.type === "urge" && np.urge === false) return false;
      if (n.type === "rate" && np.rate === false) return false;
      return true;
    });
    listEl.innerHTML = "";
    const meta = state.announcementsMeta;
    if (f === "all" && meta && Number(meta.total || 0) > 0) {
      const folder = document.createElement("div");
      const annUnread = Number(meta.unreadCount || 0);
      folder.className = "msg-card msg-ann-folder" + (annUnread > 0 ? " unread" : "");
      folder.innerHTML = `
        <div class="msg-av"><img src="/assets/logo_128.png" alt="Tovi工作室" /></div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">更新公告</span>${renderVBadge({ tier: 1, label: "官方认证", icon: "badge_official" }, true)}</span>
            <span class="cmt-author-badge">共 ${Number(meta.total || 0)} 篇</span>
            ${annUnread > 0 ? `<span class="msg-folder-badge">${annUnread} 未读</span>` : ""}
            <span class="msg-time">${escHtml(meta.latestTime || "")}</span>
          </div>
          <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(meta.latestTitle || "点击查看 Tovi工作室全部更新公告")}</div>
        </div>
        <span class="tovi-ic" data-icon="chevron_right" data-icon-size="18" style="flex:0 0 auto;opacity:.65;"></span>
      `;
      folder.addEventListener("click", () => {
        state.msgAnnView = true;
        renderMessagesList();
      });
      listEl.appendChild(folder);
    }
    const umeta = state.urgeMeta;
    if (f === "all" && umeta && Number(umeta.totalCount || 0) > 0) {
      const ufolder = document.createElement("div");
      const uUnread = Number(umeta.unreadCount || 0);
      ufolder.className = "msg-card msg-ann-folder" + (uUnread > 0 ? " unread" : "");
      ufolder.innerHTML = `
        <div class="msg-av"><span class="tovi-ic" data-icon="sparkles" data-icon-size="22" style="color:rgb(var(--mdui-color-primary));"></span></div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">催更通知</span></span>
            <span class="cmt-author-badge">共 ${Number(umeta.totalCount || 0)} 条</span>
            ${uUnread > 0 ? `<span class="msg-folder-badge">${uUnread} 未读</span>` : ""}
            <span class="msg-time">${escHtml(umeta.latestTime || "")}</span>
          </div>
          <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(umeta.latestSnippet || "点击查看表友催更记录")}</div>
        </div>
        <span class="tovi-ic" data-icon="chevron_right" data-icon-size="18" style="flex:0 0 auto;opacity:.65;"></span>
      `;
      ufolder.addEventListener("click", () => {
        state.msgUrgeView = true;
        renderMessagesList();
      });
      listEl.appendChild(ufolder);
    }
    if (!rows.length && !listEl.children.length) {
      listEl.innerHTML = `<div class="surface-panel" style="text-align:center;padding:36px;color:rgb(var(--mdui-color-on-surface-variant));">暂无相关消息提醒，去大厅关注喜欢的创作者吧！</div>`;
      return;
    }
    rows.forEach((n) => {
      const card = document.createElement("div");
      const safetyCls = n.type === "safety_mute" ? " msg-safety-mute" : (n.type === "safety_warn" ? " msg-safety-warn" : "");
      card.className = "msg-card" + (n.read ? "" : " unread") + safetyCls;
      const av = (n.actorAvatar
        ? `<img src="${escHtml(n.actorAvatar)}" data-fb="${escHtml(n.actorAvatarFallback || "")}" alt="" />`
        : `<span class="tovi-ic" data-icon="user" data-icon-size="20"></span>`) + (n.actorHeadframe ? `<img class="tovi-hf-ov" src="${escHtml(n.actorHeadframe)}" alt="" />` : "");
      const notifTypeLabel = (tp) => {
        const m = {
          release_note: "更新公告",
          broadcast: "官方公告",
          notice: "全站公告",
          safety_notice: "安全说明",
          safety_mute: "禁言通知",
          safety_warn: "安全拦截",
          rpk_approved: "审核通过",
          rpk_submitted: "已提交审核",
          rpk_queued: "审核排队",
          rpk_quarantined: "安全复核",
          update_quarantined: "更新复核",
          quarantine_released: "隔离放行",
          quarantine_rejected: "隔离驳回",
          ai_rollback: "版本回滚",
          rpk_updated: "版本更新",
          rpk_update_live: "更新已上线",
          theme_update_live: "更新已上线",
          compat_fail: "实测异常",
          work_milestone: "里程碑",
          risk_alert: "异常预警",
          rpk_rejected: "审核未过",
          rpk_takedown: "应用下架",
          rpk_restored: "恢复上架",
          takedown: "作品下架",
          credit_incentive: "积分激励",
          credit_adjust: "积分变动",
          credit_refund: "积分退还",
          system: "系统通知",
          badge_approved: "认证通过",
          badge_rejected: "认证结果",
          urge: "催更提醒",
          rate: "收到评分",
          new_work: "关注新作",
          follow: "新粉丝",
          reply: "评论回复",
          like: "作品获赞",
          comment: "新评论",
        };
        return m[tp] || "系统通知";
      };
      const notifTypeCls = (tp) => {
        if (tp === "like") return "msg-type-like";
        if (tp === "comment") return "msg-type-comment";
        if (tp === "reply") return "msg-type-reply";
        if (tp === "urge") return "msg-type-urge";
        if (tp === "rate") return "msg-type-rate";
        if (["follow", "new_work", "rpk_approved", "badge_approved", "rpk_restored", "credit_incentive", "quarantine_released", "rpk_updated", "rpk_update_live", "theme_update_live", "work_milestone"].includes(tp)) return "msg-type-follow";
        if (["safety_mute", "safety_warn", "rpk_rejected", "rpk_takedown", "takedown", "badge_rejected", "rpk_quarantined", "update_quarantined", "quarantine_rejected", "ai_rollback", "risk_alert", "compat_fail"].includes(tp)) return "msg-type-danger";
        return "msg-type-info";
      };
      const typeTag = notifTypeLabel(n.type);
      const badgeHtml = renderVBadge(n.actorBadge, true);
      card.innerHTML = `
        <div class="msg-av">${av}</div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">${escHtml(n.actorName || "Tovi 用户")}</span>${badgeHtml}</span>
            <span class="msg-type-badge ${notifTypeCls(n.type)}">${typeTag}</span>
            <span class="msg-time">${escHtml(n.createdAtText || "")}</span>
          </div>
          <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface));margin-top:3px;word-break:break-word;">${n.hasBody && n.itemName ? `<b>${escHtml(n.itemName)}</b><br>` : ""}${escHtml(n.snippet || "")}${n.hasBody ? ` <span style="color:rgb(var(--mdui-color-primary));font-weight:700;">· 点击阅读全文</span>` : ""}</div>
        </div>
      `;
      card.addEventListener("click", async () => {
        if (["rpk_approved", "rpk_updated", "rpk_update_live", "theme_update_live", "quarantine_released", "risk_alert", "compat_fail", "work_milestone"].includes(n.type) && n.itemId) {
          openItemDetail(n.itemId);
          return;
        }
        if (n.hasBody || ["notice", "broadcast", "release_note", "safety_notice", "safety_warn", "safety_mute", "rpk_rejected", "rpk_takedown", "takedown", "system", "badge_approved", "badge_rejected"].includes(n.type)) {
          openNoticeReader(`/api/v1/notifications/${encodeURIComponent(n.id)}`, n.actorName, n.createdAtText, () => {
            n.read = true;
            card.classList.remove("unread");
            loadNotifications();
          });
          return;
        }
        if (n.itemId) {
          openItemDetail(n.itemId);
        } else if (n.actorToken) {
          openAuthorProfile(n.actorToken);
        }
      });
      listEl.appendChild(card);
    });
    mountIcons(listEl);
  }

  async function loadMessagesView() {
    state.msgAnnView = false;
    await loadNotifications();
    renderMessagesList();
  }

  const rankState = { store: "rpk", tab: "weekly", page: 1, totalPages: 1, bound: false };

  function bindRankControlsOnce() {
    if (rankState.bound) return;
    rankState.bound = true;
    const seg = $("rank-store-seg");
    if (seg) {
      seg.addEventListener("change", () => {
        rankState.store = seg.value || "rpk";
        rankState.page = 1;
        loadRankView();
      });
    }
    document.querySelectorAll("#rank-tab-chips mdui-chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        rankState.tab = ch.dataset.rtab || "weekly";
        rankState.page = 1;
        document.querySelectorAll("#rank-tab-chips mdui-chip").forEach((x) => { x.selected = x === ch; });
        loadRankView();
      });
    });
    if ($("rank-prev-btn")) $("rank-prev-btn").addEventListener("click", () => { if (rankState.page > 1) { rankState.page -= 1; loadRankView(); } });
    if ($("rank-next-btn")) $("rank-next-btn").addEventListener("click", () => { if (rankState.page < rankState.totalPages) { rankState.page += 1; loadRankView(); } });
    attachInlinePageJump("rank-page-info", () => rankState.page, () => rankState.totalPages, (p) => { rankState.page = p; loadRankView(); });
  }

  function attachInlinePageJump(elId, getCur, getMax, onJump) {
    const el = $(elId);
    if (!el || el._toviJumpBound) return;
    el._toviJumpBound = true;
    el.classList.add("pager-info-jump");
    el.title = "点击输入页码跳转";
    el.addEventListener("click", async () => {
      const cur = Math.max(1, Number(getCur() || 1));
      const maxP = Math.max(1, Number(getMax() || 1));
      if (maxP <= 1) {
        snack("当前仅 1 页");
        return;
      }
      const inp = await window.ToviUiModal.prompt({
        title: "跳转到指定页码",
        message: `当前位于第 ${cur} 页，共 ${maxP} 页`,
        label: `目标页码（1 ~ ${maxP}）`,
        placeholder: `输入 1 ~ ${maxP} 之间的整数`,
        value: String(cur),
        type: "number",
        min: 1,
        max: maxP,
        confirmText: "立即跳转",
      });
      if (inp === null) return;
      const raw = parseInt(String(inp).trim(), 10);
      if (isNaN(raw)) {
        snack(`请输入 1 ~ ${maxP} 之间的有效页码`);
        return;
      }
      const target = Math.max(1, Math.min(maxP, raw));
      if (target === cur) return;
      onJump(target);
      snack(`已跳转到第 ${target} 页`);
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (_) {}
    });
  }
  window.ToviAttachPageJump = attachInlinePageJump;

  async function loadRankView(forceStore) {
    bindRankControlsOnce();
    if (forceStore === "rpk" || forceStore === "theme") {
      rankState.store = forceStore;
      rankState.page = 1;
      if ($("rank-store-seg")) $("rank-store-seg").value = forceStore;
    } else if (!rankState._initedStore) {
      rankState._initedStore = true;
      const curM = (window.ToviPlayUI && window.ToviPlayUI.getStoreMode) ? window.ToviPlayUI.getStoreMode() : "theme";
      rankState.store = curM === "rpk" ? "rpk" : "theme";
      if ($("rank-store-seg")) $("rank-store-seg").value = rankState.store;
    }
    const podEl = $("rank-podium");
    const listEl = $("rank-list");
    if (!podEl || !listEl) return;
    listEl.innerHTML = `<div style="padding:24px;text-align:center;opacity:.7;">正在加载榜单数据...</div>`;
    try {
      const { data } = await apiJson(`/api/v1/leaderboard?store=${encodeURIComponent(rankState.store)}&tab=${encodeURIComponent(rankState.tab)}&page=${rankState.page}&pageSize=20`);
      if (!data || !data.ok) {
        listEl.innerHTML = `<div style="padding:24px;text-align:center;">${escHtml((data && data.error) || "榜单加载失败")}</div>`;
        return;
      }
      const isRpk = rankState.store === "rpk";
      const top3 = data.weeklyTop3 || [];
      const items = data.items || [];
      rankState.totalPages = Number(data.totalPages || 1);
      const tabTitleMap = { weekly: "本周热度总榜", hot: "历史综合热度榜", rating: "五星好评榜", newest: "最新上架榜" };
      if ($("rank-list-title")) $("rank-list-title").textContent = (isRpk ? "RPK 应用 · " : "个性主题 · ") + (tabTitleMap[rankState.tab] || "排行榜");
      if ($("rank-list-meta")) $("rank-list-meta").textContent = `共 ${data.total || 0} 款作品`;
      if ($("rank-podium-meta")) $("rank-podium-meta").textContent = isRpk ? "本周 RPK 快应用热度 Top 3" : "本周个性主题热度 Top 3";

      const openTarget = (it) => {
        if (!it || !it.id) return;
        openItemDetail(it.id);
      };

      // Render Weekly Top-3 Podium (Display order: #2 left, #1 center elevated, #3 right on desktop)
      podEl.innerHTML = "";
      if (!top3.length) {
        podEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:20px;opacity:.68;">本周暂无上榜作品</div>`;
      } else {
        const order = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;
        order.forEach((it) => {
          const rk = Number(it.rank || 1);
          const card = document.createElement("div");
          card.className = `rank-podium-card pos-${rk}`;
          const img = isRpk ? (it.iconUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
          const score = Number(it.weeklyHotScore != null ? it.weeklyHotScore : (it.hotScore || 0));
          const medalLabel = rk === 1 ? "本周冠军 · TOP 1" : (rk === 2 ? "本周亚军 · TOP 2" : "本周季军 · TOP 3");
          card.innerHTML = `
            <span class="rank-medal-tag m${rk}">${medalLabel}</span>
            <img class="rank-podium-icon" src="${escHtml(img)}" alt="${escHtml(it.name || "")}" />
            <div class="rank-podium-name">${escHtml(it.name || it.id)}</div>
            <div style="font-size:12px;opacity:.75;">${escHtml(it.author || "创作者")}</div>
            <span class="rank-heat-pill">热度 ${score}</span>
          `;
          card.addEventListener("click", () => openTarget(it));
          podEl.appendChild(card);
        });
      }

      // Render Full Ranked List
      listEl.innerHTML = "";
      if (!items.length) {
        listEl.innerHTML = `<div style="padding:24px;text-align:center;opacity:.68;">暂无作品</div>`;
      } else {
        items.forEach((it, idx) => {
          const rk = Number(it.rank || ((rankState.page - 1) * 20 + idx + 1));
          const row = document.createElement("div");
          row.className = "rank-row";
          const img = isRpk ? (it.iconUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
          const heatVal = Number(it.displayHotScore != null ? it.displayHotScore : (it.hotScore || 0));
          const ratingStr = Number(it.ratingCount || 0) > 0 ? `${Number(it.ratingAvg || 0).toFixed(1)}分(${it.ratingCount})` : "暂无评分";
          const sub = isRpk
            ? `v${escHtml(it.versionName || "1.0")} · ${escHtml(it.author || "创作者")} · 下载 ${it.downloads || 0} · ${ratingStr}`
            : `${escHtml(it.author || "创作者")} · 下载 ${it.downloads || 0} · 赞 ${it.likes || 0} · ${ratingStr}`;
          row.innerHTML = `
            <span class="rank-num ${rk <= 3 ? ("top" + rk) : ""}">${rk}</span>
            <img class="rank-row-icon" src="${escHtml(img)}" alt="" />
            <div class="rank-row-main">
              <div class="rank-row-name">${escHtml(it.name || it.id)}</div>
              <div class="rank-row-sub">${sub}</div>
            </div>
            <span class="rank-heat-pill">热度 ${heatVal}</span>
          `;
          row.addEventListener("click", () => openTarget(it));
          listEl.appendChild(row);
        });
      }

      const pager = $("rank-pager");
      if (pager) {
        pager.classList.toggle("hidden", rankState.totalPages <= 1);
        if ($("rank-page-info")) $("rank-page-info").textContent = `第 ${rankState.page} / ${rankState.totalPages} 页`;
        if ($("rank-prev-btn")) $("rank-prev-btn").disabled = rankState.page <= 1;
        if ($("rank-next-btn")) $("rank-next-btn").disabled = rankState.page >= rankState.totalPages;
      }
    } catch (e) {
      listEl.innerHTML = `<div style="padding:24px;text-align:center;">网络异常，加载榜单失败</div>`;
    }
  }

  function showAccountSuspendedScreen(sus) {
    if (!sus || !sus.sanctionId) return;
    state._suspension = sus;
    const scr = $("tovi-suspended-screen");
    if (!scr) return;
    if (window.ToviAI && window.ToviAI.isOpen && window.ToviAI.isOpen()) {
      try { window.ToviAI.close(true); } catch (_) {}
    }
    if ($("tsus-id")) $("tsus-id").textContent = sus.sanctionId || "-";
    if ($("tsus-policy")) $("tsus-policy").textContent = sus.policyLabel || "违反平台规范";
    if ($("tsus-expires")) $("tsus-expires").textContent = sus.isPermanent ? "永久暂停" : (sus.expiresAtText || "-");
    if ($("tsus-created")) $("tsus-created").textContent = sus.createdAtText || "-";
    if ($("tsus-reason")) $("tsus-reason").textContent = sus.reason || "违反社区安全规范";
    const expBtn = $("tsus-export-btn");
    if (expBtn) {
      expBtn.classList.toggle("hidden", sus.allowDataExport === false);
      expBtn.onclick = () => {
        const tok = encodeURIComponent(state.activeToken || sus.primaryToken || "");
        window.open(`/api/v1/account/suspension-export?token=${tok}`, "_blank");
      };
    }
    const apStatus = $("tsus-appeal-status");
    const apForm = $("tsus-appeal-form");
    if (sus.appealSubmitted) {
      if (apForm) apForm.classList.add("hidden");
      if (apStatus) {
        apStatus.classList.remove("hidden");
        const stTxt = sus.appealStatus === "rejected"
          ? `您于 ${sus.appealSubmittedAtText || ""} 提交的申诉已复核完毕：维持原决定。${sus.appealReviewNote ? "复核说明：" + sus.appealReviewNote : ""}`
          : `您已于 ${sus.appealSubmittedAtText || ""} 提交正式申诉，当前状态：安全团队人工复核中。请勿重复提交或创建新账号。`;
        apStatus.textContent = stTxt;
      }
    } else {
      if (apStatus) apStatus.classList.add("hidden");
      if (apForm) apForm.classList.remove("hidden");
    }
    const subBtn = $("tsus-appeal-submit");
    const errBox = $("tsus-appeal-err");
    const showAppealErr = (msg) => {
      if (errBox) {
        if (msg) {
          errBox.textContent = String(msg);
          errBox.classList.remove("hidden");
        } else {
          errBox.textContent = "";
          errBox.classList.add("hidden");
        }
      }
      if (msg) snack(msg);
    };
    showAppealErr("");
    if (subBtn) {
      subBtn.onclick = async () => {
        if (subBtn.loading) return;
        const txtField = $("tsus-appeal-text");
        const contactField = $("tsus-appeal-contact");
        let rawExp = txtField ? txtField.value : "";
        if (!rawExp && txtField && txtField.shadowRoot) {
          const inner = txtField.shadowRoot.querySelector("textarea, input");
          if (inner) rawExp = inner.value || "";
        }
        const exp = String(rawExp || "").trim();
        let rawContact = contactField ? contactField.value : "";
        if (!rawContact && contactField && contactField.shadowRoot) {
          const innerC = contactField.shadowRoot.querySelector("input, textarea");
          if (innerC) rawContact = innerC.value || "";
        }
        const contact = String(rawContact || "").trim();
        if (exp.length < 12) {
          showAppealErr(`申诉说明请至少填写 12 个字（当前已输入 ${exp.length} 字）`);
          return;
        }
        showAppealErr("");
        subBtn.loading = true;
        subBtn.disabled = true;
        try {
          const appHdr = { "Content-Type": "application/json", "X-Tovi-Client": "web", "X-Watch-Token": state.activeToken || sus.primaryToken || "" };
          const awSus = getActiveWatch && getActiveWatch();
          if (awSus && awSus.sessionToken) appHdr["X-Web-Session"] = awSus.sessionToken;
          const r = await fetch("/api/v1/account/suspension-appeal", {
            method: "POST",
            headers: appHdr,
            body: JSON.stringify({ sanctionId: sus.sanctionId, token: state.activeToken || sus.primaryToken || "", explanation: exp, contact }),
          });
          const d = await r.json().catch(() => ({ ok: false, error: "服务器响应异常，请稍后重试" }));
          if (d && d.ok) {
            showAppealErr("");
            snack(d.message || "申诉已提交，安全团队将尽快复核");
            showAccountSuspendedScreen(Object.assign({}, sus, { appealSubmitted: true, appealStatus: "pending", appealSubmittedAtText: (d.appeal && d.appeal.submittedAtText) || "刚刚" }));
          } else {
            showAppealErr((d && d.error) || "提交失败，请检查申诉说明后重试");
          }
        } catch (err) {
          showAppealErr("网络异常，申诉提交失败，请检查网络后重试");
        } finally {
          subBtn.loading = false;
          subBtn.disabled = false;
        }
      };
    }
    const outBtn = $("tsus-signout-btn");
    if (outBtn) {
      outBtn.onclick = () => {
        state.watches = [];
        state.activeToken = "";
        saveWatchState();
        scr.classList.add("hidden");
        location.reload();
      };
    }
    scr.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  async function openBetaHubDialog() {
    if (!state.activeToken) {
      snack("请先绑定手表后再进入内测通道");
      return;
    }
    const dlg = $("dlg-beta-hub");
    const box = $("beta-hub-lists");
    if (!dlg || !box) return;
    if ($("beta-redeem-input")) $("beta-redeem-input").value = "";
    box.innerHTML = `<div style="padding:14px;text-align:center;font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">正在读取我的内测通道...</div>`;
    dlg.open = true;
    const renderLists = async () => {
      try {
        const { data } = await apiJson("/api/v1/beta/mine");
        if (!data || !data.ok) {
          box.innerHTML = `<div style="padding:14px;text-align:center;font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">加载失败，请重试</div>`;
          return;
        }
        const owned = Array.isArray(data.owned) ? data.owned : [];
        const joined = Array.isArray(data.joined) ? data.joined : [];
        const renderItem = (w, isOwned) => `
          <div class="beta-hub-row" data-bid="${escHtml(w.itemId)}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));cursor:pointer;">
            <img src="${escHtml(w.thumbUrl || "/assets/logo_128.png")}" alt="" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(w.name || w.itemId)}</div>
              <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
                ${w.itemKind === "rpk" ? "RPK 应用" : "个性主题"} · ${isOwned ? `邀请码 <b>${escHtml(w.inviteCode || "-")}</b> · 测试者 ${Number(w.testerCount || 0)} 人` : `作者：${escHtml(w.author || "创作者")}`}
              </div>
            </div>
            ${isOwned && w.inviteCode ? `<mdui-button class="beta-copy-btn" data-code="${escHtml(w.inviteCode)}" variant="outlined" size="small">复制码</mdui-button>` : `<span style="font-size:12px;font-weight:700;color:rgb(var(--mdui-color-primary));">查看 →</span>`}
          </div>`;
        let html = "";
        if (owned.length) {
          html += `<div style="font-size:13px;font-weight:700;">我发起的灰度内测（${owned.length}）</div>` + owned.map((w) => renderItem(w, true)).join("");
        }
        if (joined.length) {
          html += `<div style="font-size:13px;font-weight:700;margin-top:4px;">我已加入的内测作品（${joined.length}）</div>` + joined.map((w) => renderItem(w, false)).join("");
        }
        if (!html) {
          html = `<div style="padding:18px;text-align:center;font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));background:rgb(var(--mdui-color-surface-container-low));border-radius:12px;">暂无进行中的内测作品。在上方输入 8 位内测码即可抢先体验，或在「上传校验」发布作品时勾选开启灰度内测。</div>`;
        }
        box.innerHTML = html;
        box.querySelectorAll(".beta-copy-btn").forEach((b) => {
          b.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const code = b.dataset.code || "";
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(code).then(() => snack(`已复制内测码：${code}`)).catch(() => snack(`内测码：${code}`));
            } else snack(`内测码：${code}`);
          });
        });
        box.querySelectorAll(".beta-hub-row").forEach((row) => {
          row.addEventListener("click", () => {
            const bid = row.dataset.bid;
            if (!bid) return;
            dlg.open = false;
            openItemDetail(bid);
          });
        });
      } catch (_) {}
    };
    await renderLists();
    const sub = $("beta-redeem-submit");
    if (sub) {
      sub.onclick = async () => {
        const code = String(($("beta-redeem-input") && $("beta-redeem-input").value) || "").trim();
        if (code.replace(/[^a-zA-Z0-9]/g, "").length < 8) {
          snack("请输入完整的 8 位内测邀请码");
          return;
        }
        sub.loading = true;
        try {
          const { data } = await apiJson("/api/v1/beta/redeem", { method: "POST", body: JSON.stringify({ code }) });
          if (data && data.ok) {
            snack(data.message || "已加入内测通道！");
            dlg.open = false;
            if (data.itemId) openItemDetail(data.itemId);
          } else {
            snack((data && data.error) || "内测码无效");
          }
        } finally { sub.loading = false; }
      };
    }
    if ($("dlg-beta-hub-close")) $("dlg-beta-hub-close").onclick = () => { dlg.open = false; };
  }

  // Bind Beta Hub & Upload Beta Toggles
  if ($("lobby-beta-redeem-btn")) {
    $("lobby-beta-redeem-btn").addEventListener("click", openBetaHubDialog);
  }
  if ($("up-beta-enable")) {
    $("up-beta-enable").addEventListener("change", (e) => {
      if ($("up-beta-wl-wrap")) $("up-beta-wl-wrap").classList.toggle("hidden", !e.target.checked);
    });
  }
  if ($("rpk-beta-enable")) {
    $("rpk-beta-enable").addEventListener("change", (e) => {
      if ($("rpk-beta-wl-wrap")) $("rpk-beta-wl-wrap").classList.toggle("hidden", !e.target.checked);
    });
  }

  let _cfbCatsCache = null;
  async function openCreatorFeedbackDialog(it, itemType) {
    const dlg = $("dlg-creator-feedback");
    if (!dlg || !it) return;
    if (!_cfbCatsCache) {
      try {
        const mr = await apiJson("/api/v1/creator-feedback/meta");
        if (mr.data && mr.data.ok && Array.isArray(mr.data.categories)) _cfbCatsCache = mr.data.categories;
      } catch (_) {}
      if (!_cfbCatsCache) {
        _cfbCatsCache = [
          { id: "bug", label: "功能 Bug / 闪退报错" },
          { id: "layout", label: "界面错位 / 显示异常" },
          { id: "compat", label: "手表机型适配 / 分辨率" },
          { id: "suggestion", label: "功能建议 / 体验优化" },
          { id: "i18n", label: "文字错漏 / 翻译问题" },
          { id: "custom", label: "自定义类型" },
        ];
      }
    }
    let selectedCat = "bug";
    let uploadedShots = [];
    if ($("cfb-target-banner")) $("cfb-target-banner").textContent = `反馈作品：${it.name || it.id}（ID: ${it.id}）`;
    if ($("cfb-content")) $("cfb-content").value = "";
    if ($("cfb-custom-cat")) { $("cfb-custom-cat").value = ""; $("cfb-custom-cat").classList.add("hidden"); }

    const renderCats = () => {
      const box = $("cfb-cat-grid");
      if (!box) return;
      box.innerHTML = _cfbCatsCache.map((c) => `<button type="button" class="cfb-cat-pill ${selectedCat === c.id ? "active" : ""}" data-cat="${escHtml(c.id)}">${escHtml(c.label)}</button>`).join("");
      box.querySelectorAll(".cfb-cat-pill").forEach((b) => {
        b.onclick = () => {
          selectedCat = b.dataset.cat || "bug";
          if ($("cfb-custom-cat")) $("cfb-custom-cat").classList.toggle("hidden", selectedCat !== "custom");
          renderCats();
        };
      });
    };
    const renderShots = () => {
      const box = $("cfb-shots-preview");
      if (!box) return;
      box.innerHTML = uploadedShots.map((u, idx) => `<div class="det-cmt-img-chip"><img src="${escHtml(u)}" alt="" /><button type="button" data-rm="${idx}">×</button></div>`).join("");
      box.querySelectorAll("button[data-rm]").forEach((rb) => {
        rb.onclick = () => { uploadedShots.splice(Number(rb.dataset.rm), 1); renderShots(); };
      });
    };
    renderCats();
    renderShots();

    const addBtn = $("cfb-shot-add-btn");
    const fileInp = $("cfb-shot-file");
    if (addBtn && fileInp) {
      addBtn.onclick = () => {
        if (uploadedShots.length >= 5) { snack("最多上传 5 张问题截图"); return; }
        fileInp.value = "";
        fileInp.click();
      };
      fileInp.onchange = async () => {
        const files = Array.from(fileInp.files || []);
        for (const f of files) {
          if (uploadedShots.length >= 5) break;
          addBtn.loading = true;
          try {
            const fd = new FormData();
            fd.append("file", f);
            const r = await apiJson("/api/v1/creator-feedback/screenshot", { method: "POST", body: fd });
            if (r.data && r.data.ok && r.data.url) {
              uploadedShots.push(r.data.url);
              renderShots();
            } else {
              snack((r.data && r.data.error) || "截图上传失败");
            }
          } finally { addBtn.loading = false; }
        }
      };
    }
    if ($("dlg-cfb-cancel")) $("dlg-cfb-cancel").onclick = () => { dlg.open = false; };
    if ($("dlg-cfb-submit")) {
      $("dlg-cfb-submit").onclick = async () => {
        const subB = $("dlg-cfb-submit");
        const content = String(($("cfb-content") && $("cfb-content").value) || "").trim();
        const customCategory = String(($("cfb-custom-cat") && $("cfb-custom-cat").value) || "").trim();
        if (selectedCat === "custom" && customCategory.length < 2) { snack("请填写至少 2 字的自定义反馈类型"); return; }
        if (content.length < 4) { snack("反馈内容请至少填写 4 个字"); return; }
        subB.loading = true;
        try {
          const aw = getActiveWatch();
          const r = await apiJson("/api/v1/creator-feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itemId: it.id,
              itemType: itemType || (String(it.id).startsWith("rpk_") ? "rpk" : "theme"),
              category: selectedCat,
              customCategory,
              content,
              screenshots: uploadedShots,
              deviceModel: (aw && aw.model) || "",
              source: "web",
            }),
          });
          if (r.data && r.data.ok) {
            dlg.open = false;
            snack(r.data.message || "反馈已送达作品作者");
          } else {
            snack((r.data && r.data.error) || "提交反馈失败");
          }
        } finally { subB.loading = false; }
      };
    }
    dlg.open = true;
  }

  async function openCreatorFeedbackInbox() {
    const dlg = $("dlg-creator-feedback-inbox");
    if (!dlg) return;
    const listEl = $("cfb-inbox-list");
    const tabsEl = $("cfb-inbox-tabs");
    if ($("dlg-cfb-inbox-close")) $("dlg-cfb-inbox-close").onclick = () => { dlg.open = false; };
    let dataCache = { received: [], sent: [] };
    let curTab = (tabsEl && tabsEl.value) || "received";

    const renderList = () => {
      if (!listEl) return;
      const arr = curTab === "sent" ? dataCache.sent : dataCache.received;
      if (!arr || !arr.length) {
        listEl.innerHTML = `<div style="padding:26px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));font-size:13px;">${curTab === "sent" ? "您尚未提交过创作者反馈" : "暂无收到的作品反馈"}</div>`;
        return;
      }
      listEl.innerHTML = arr.map((fb) => {
        const shots = Array.isArray(fb.screenshots) ? fb.screenshots : [];
        const shotsHtml = shots.length ? `<div class="det-cmt-imgs">${shots.map((u, idx) => `<img class="det-cmt-img-thumb cfb-shot-thumb" src="${escHtml(u)}" data-fb-id="${escHtml(fb.id)}" data-sidx="${idx}" alt="" />`).join("")}</div>` : "";
        const replyHtml = fb.authorReply ? `<div style="padding:8px 10px;border-radius:10px;background:rgba(var(--mdui-color-primary),0.08);font-size:12.5px;"><b>作者回复：</b>${escHtml(fb.authorReply)} <span style="opacity:.65;font-size:11px;">${escHtml(fb.repliedAtText || "")}</span></div>` : "";
        const authorOps = curTab === "received" ? `
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
            <mdui-button class="cfb-reply-btn" data-fb-id="${escHtml(fb.id)}" data-st="acknowledged" variant="outlined" size="small">已知悉并回复</mdui-button>
            <mdui-button class="cfb-reply-btn" data-fb-id="${escHtml(fb.id)}" data-st="accepted" variant="tonal" size="small">采纳计划</mdui-button>
            <mdui-button class="cfb-reply-btn" data-fb-id="${escHtml(fb.id)}" data-st="fixed" variant="filled" size="small">标记已修复</mdui-button>
          </div>` : "";
        return `<div class="cfb-card">
          <div class="cfb-card-head">
            <div style="font-size:13px;font-weight:700;">${escHtml(fb.itemName || fb.itemId)} · <span style="color:rgb(var(--mdui-color-primary));">[${escHtml(fb.categoryLabel || fb.category)}]</span></div>
            <span class="cfb-status-pill ${fb.status === "fixed" ? "fixed" : ""}">${escHtml(fb.statusLabel || fb.status)}</span>
          </div>
          <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">${curTab === "received" ? "来自 " + escHtml(fb.reporterName || "表友") : "已发给作者"} · ${escHtml(fb.deviceModel || "未知机型")} · ${escHtml(fb.createdAtText || "")}</div>
          <div style="font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word;">${escHtml(fb.content || "")}</div>
          ${shotsHtml}
          ${replyHtml}
          ${authorOps}
        </div>`;
      }).join("");
      listEl.querySelectorAll(".cfb-shot-thumb").forEach((img) => {
        img.onclick = () => {
          const fb = arr.find((x) => x.id === img.dataset.fbId);
          if (fb && Array.isArray(fb.screenshots) && window.ToviPlayUI && window.ToviPlayUI.openLightbox) {
            window.ToviPlayUI.openLightbox(fb.screenshots, Number(img.dataset.sidx || 0));
          }
        };
      });
      listEl.querySelectorAll(".cfb-reply-btn").forEach((btn) => {
        btn.onclick = async () => {
          const fbId = btn.dataset.fbId;
          const st = btn.dataset.st || "acknowledged";
          const reply = await window.ToviUiModal.prompt({
            title: "回复反馈并更新状态",
            message: "可选填写给反馈表友的回复说明（将推送到对方消息中心）：",
            label: "回复内容（选填）",
            value: "",
            confirmText: "保存并通知",
          });
          if (reply === null) return;
          const rr = await apiJson(`/api/v1/creator-feedback/${encodeURIComponent(fbId)}/reply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: st, reply }),
          });
          if (rr.data && rr.data.ok) {
            snack(rr.data.message || "已回复");
            openCreatorFeedbackInbox();
          } else {
            snack((rr.data && rr.data.error) || "操作失败");
          }
        };
      });
    };
    if (tabsEl) {
      tabsEl.onchange = () => { curTab = tabsEl.value || "received"; renderList(); };
    }
    dlg.open = true;
    if (listEl) listEl.innerHTML = `<div style="padding:20px;text-align:center;">正在加载反馈...</div>`;
    const r = await apiJson("/api/v1/creator-feedback/mine");
    if (r.data && r.data.ok) {
      dataCache.received = r.data.received || [];
      dataCache.sent = r.data.sent || [];
    }
    renderList();
  }

  function switchView(viewName) {
    if (!viewName) return;
    if (viewName !== "ai" && window.ToviAI && window.ToviAI.isOpen && window.ToviAI.isOpen()) {
      try { window.ToviAI.close(true); } catch (_) {}
    }
    if (viewName === "ai") {
      if (!isAuthenticated()) {
        enforceAuthGate("访客预览模式暂不可使用 Tovi AI，请先绑定手表登录");
        return;
      }
      if (window.ToviAI && window.ToviAI.open) {
        window.ToviAI.open(state.view || "lobby");
      }
      return;
    }
    // Strict guest-preview guard: unauthenticated visitors may browse lobby/rank/author/sandbox and download public works,
    // while all write/watch-bound/account views strictly require watch login.
    if (!isAuthenticated()) {
      const guestAllowed = ["lobby", "rank", "author", "sandbox"];
      if (!guestAllowed.includes(viewName)) {
        enforceAuthGate("访客预览模式受限：请先绑定并登录手表账号后使用该功能");
        return;
      }
      state.forceLoginGate = false;
      if (viewName === "sandbox") state.guestSandbox = true;
      else state.guestSandbox = false;
      syncShellVisibility();
    }
    if (viewName === "watches") {
      state.settingsSection = "watches";
      viewName = "settings";
    } else if (viewName === "app") {
      state.settingsSection = "client";
      viewName = "settings";
    } else if (viewName === "creator") {
      viewName = "credits";
      if (window.ToviCreditLegal && window.ToviCreditLegal.renderCreditDashboard) {
        setTimeout(() => window.ToviCreditLegal.renderCreditDashboard("creator"), 0);
      }
    }
    state.view = viewName;
    document.querySelectorAll(".view-pane").forEach((el) => {
      el.classList.toggle("hidden", el.id !== "view-" + viewName);
    });
    const railVal = ["lobby", "rank", "diy", "sandbox", "upload", "creator", "messages", "pm", "apply", "credits", "profile", "settings"].includes(viewName) ? viewName : "";
    const barVal = ["lobby", "rank", "diy", "sandbox", "upload", "messages", "pm", "apply", "credits", "profile", "settings"].includes(viewName) ? viewName : "";
    state._syncingNav = true;
    clearTimeout(state._navSyncTimer);
    if ($("nav-rail") && $("nav-rail").value !== railVal) $("nav-rail").value = railVal;
    if ($("nav-bar") && $("nav-bar").value !== barVal) $("nav-bar").value = barVal;
    requestAnimationFrame(() => {
      state._navSyncTimer = setTimeout(() => { state._syncingNav = false; }, 80);
    });
    if (viewName === "lobby") loadLobby();
    else if (viewName === "rank") loadRankView();
    else if (viewName === "creator" && window.ToviV5 && window.ToviV5.loadCreatorDashboard) window.ToviV5.loadCreatorDashboard();
    else if (viewName === "messages") loadMessagesView();
    else if (viewName === "pm") {
      if (window.ToviPM && $("v1-pm-standalone-host")) {
        window.ToviPM.mountWorkspace($("v1-pm-standalone-host"), {
          onExit: () => switchView("lobby"),
        });
      }
    }
    else if (viewName === "apply") loadMyApplications();
    else if (viewName === "credits" && window.ToviCreditLegal && window.ToviCreditLegal.renderCreditDashboard) window.ToviCreditLegal.renderCreditDashboard();
    else if (viewName === "profile") loadAuthorView("my", state.activeToken, state.myProfileTab);
    else if (viewName === "author") loadAuthorView("auth", state.authorViewToken, state.authorViewTab);
    else if (viewName === "legal" && window.ToviCreditLegal && window.ToviCreditLegal.renderLegalView) window.ToviCreditLegal.renderLegalView();
    else if (viewName === "settings") setSettingsSection(state.settingsSection);
    else if (viewName === "diy" && state.diyStudio) state.diyStudio.drawStage();
    else if (viewName === "sandbox" && window.ToviSandbox) {
      window.ToviSandbox.init();
      window.ToviSandbox.refreshMyRpks();
    }
  }

  async function loadMeta() {
    try {
      const { data } = await apiJson("/api/v1/meta");
      if (data && data.ok) {
        state.meta = data;
        if (data.accountSuspension && data.accountSuspension.suspended) {
          showAccountSuspendedScreen(data.accountSuspension);
          return;
        }
        renderAboutVersion();
        const rpk = data.rpk;
        const gateLbl = $("gate-rpk-label");
        const gateBtn = $("gate-rpk-btn");
        if (gateLbl && rpk && rpk.versionName) {
          const chLbl = rpk.releaseChannelLabel || (rpk.isBeta ? "测试版" : "正式版");
          const szLbl = rpk.sizeLabel || (rpk.sizeBytes ? (Math.round(rpk.sizeBytes / 1024) + " KB") : "");
          gateLbl.textContent = `下载手表端 v${rpk.versionName}`;
          if (gateBtn) gateBtn.title = `下载手表端 v${rpk.versionName} · ${chLbl}${szLbl ? (" (" + szLbl + ")") : ""}`;
        }
        renderLobbyCats();
        if (state.view === "settings" && state.settingsSection === "client") renderAppView();
      }
    } catch (e) {}
    loadLobbyTopicsAndTags();
  }

  async function loadLobbyTopicsAndTags() {
    try {
      const { data } = await apiJson("/api/v1/topics");
      if (data && data.ok) {
        state.topics = Array.isArray(data.topics) ? data.topics : [];
        state.topTags = Array.isArray(data.tags) ? data.tags : [];
        renderLobbyTopicsAndTags();
      }
    } catch (e) {}
  }

  function renderLobbyTopicsAndTags() {
    const tBox = $("lobby-topics");
    if (tBox) {
      tBox.innerHTML = "";
      (state.topics || []).forEach((tp) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "topic-chip" + (state.lobbyTopic === tp.id ? " active" : "");
        btn.innerHTML = `<span>${escHtml(tp.title)}</span><span style="opacity:.75;font-size:11px;">${Number(tp.count || 0)}</span>`;
        btn.title = tp.subtitle || tp.title;
        btn.addEventListener("click", () => {
          state.lobbyTopic = (state.lobbyTopic === tp.id) ? "" : tp.id;
          state.lobbyPage = 1;
          renderLobbyTopicsAndTags();
          loadLobby();
        });
        tBox.appendChild(btn);
      });
    }
    const gBox = $("lobby-tags");
    if (gBox) {
      gBox.innerHTML = "";
      (state.topTags || []).slice(0, 14).forEach((tg) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tag-pill-btn" + (state.lobbyTag === tg.tag ? " active" : "");
        b.textContent = "#" + tg.tag + " (" + tg.count + ")";
        b.addEventListener("click", () => {
          state.lobbyTag = (state.lobbyTag === tg.tag) ? "" : tg.tag;
          state.lobbyPage = 1;
          renderLobbyTopicsAndTags();
          loadLobby();
        });
        gBox.appendChild(b);
      });
    }
  }

  function renderLobbyCats() {
    const box = $("lobby-cats");
    const counts = (state.meta && state.meta.counts) || {};
    const totalAll = Object.keys(counts).filter((k) => k !== "diy").reduce((a, k) => a + (counts[k] || 0), 0);
    const list = [
      { id: "all", label: "推荐全部", cnt: totalAll },
      { id: "fav", label: "我的收藏", cnt: state.favorites.length },
      { id: "dial", label: "表盘", cnt: counts.dial || 0 },
      { id: "icon", label: "图标", cnt: counts.icon || 0 },
      { id: "font", label: "全局字体", cnt: counts.font || 0 },
      { id: "headframe", label: "头像框", cnt: counts.headframe || 0 },
      { id: "wallpaper", label: "壁纸", cnt: counts.wallpaper || 0 },
      { id: "personal_bg", label: "个人中心背景", cnt: counts.personal_bg || 0 },
      { id: "theme", label: "整套", cnt: counts.theme || 0 },
      { id: "diy", label: "DIY", cnt: counts.diy || 0 }
    ];
    if (counts.bubble > 0) {
      list.splice(6, 0, { id: "bubble", label: "聊天气泡", cnt: counts.bubble });
    }
    box.innerHTML = "";
    list.forEach((c) => {
      const chip = document.createElement("mdui-chip");
      chip.setAttribute("selectable", "");
      if (state.lobbyCat === c.id) chip.setAttribute("selected", "");
      chip.textContent = c.label + " (" + c.cnt + ")";
      chip.addEventListener("click", () => {
        state.lobbyCat = c.id;
        state.lobbyPage = 1;
        renderLobbyCats();
        loadLobby();
      });
      box.appendChild(chip);
    });
    // Merge Free / Paid filter directly into filter chips (no standalone bar)
    [
      { id: "free", label: "免费作品" },
      { id: "paid", label: "付费作品" },
    ].forEach((pf) => {
      const chip = document.createElement("mdui-chip");
      chip.setAttribute("selectable", "");
      if (state.lobbyPrice === pf.id) chip.setAttribute("selected", "");
      chip.textContent = pf.label;
      chip.addEventListener("click", () => {
        state.lobbyPrice = (state.lobbyPrice === pf.id) ? "all" : pf.id;
        state.lobbyPage = 1;
        renderLobbyCats();
        loadLobby();
      });
      box.appendChild(chip);
    });
  }

  function syncBatchBar() {
    const bar = $("lobby-batch-bar");
    const cnt = $("lobby-batch-count");
    if (bar) bar.classList.toggle("hidden", !state.batchMode);
    if (cnt) cnt.textContent = `已选 ${state.selectedBatch.length} 项`;
  }

  function fmtByteSize(bytes, fallbackKb) {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " MB";
    if (n > 0) return Math.max(1, Math.round(n / 1024)) + " KB";
    const kb = Number(fallbackKb || 0);
    if (kb >= 1024) return (kb / 1024).toFixed(2) + " MB";
    return kb + " KB";
  }

  function createResourceCard(it, opts) {
    opts = opts || {};
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    const allowBatch = !isRpk && state.batchMode && !opts.inInbox && !opts.inMine;
    const isSel = allowBatch && state.selectedBatch.includes(it.id);
    const card = document.createElement("div");
    card.className = "res-card" + (isSel ? " batch-selected" : "");
    const catLbl = isRpk ? (it.rpkCategoryLabel || "快应用") : (CAT_LABELS[it.category] || it.category || "资源");
    const cs = it.compatSummary || it.feedback || {};
    const riskTag = cs.riskLevel === "high"
      ? `<span class="res-comm-tag" style="background:rgba(211,47,47,0.92);color:#fff;">风险预警</span>`
      : (it.remixedFromId ? `<span class="res-comm-tag">复刻</span>` : "");
    const commBadge = riskTag
      || (isRpk ? `<span class="res-comm-tag">${it.featured ? "装机必备" : ("v" + escHtml(it.versionName || "1.0"))}</span>`
        : (it.isCommunity ? `<span class="res-comm-tag">${it.visibility === "private" ? "私有推送" : "社区过检"}</span>` : ""));
    const selBadge = allowBatch ? `<span class="res-sel-pill">${isSel ? "已选" : "点选"}</span>` : "";
    const dlCount = Number(it.downloads || 0);
    const lkCount = Number(it.likes || 0);
    const isLiked = Boolean(it.liked || it.isLiked);
    const authName = it.author || "Tovi工作室";
    const avHtml = it.authorAvatar ? `<img class="res-author-av" src="${escHtml(it.authorAvatar)}" data-fb="${escHtml(it.authorAvatarFallback || "")}" alt="" />` : "";
    const authBadgeMini = renderVBadge(it.authorBadge, true);
    const timeStr = it.updatedAtText || it.createdAtText || "";
    const totFb = Number(cs.okCount || 0) + Number(cs.failCount || 0);
    let tagsMini = "";
    if (isRpk) {
      const rpkPills = [];
      if (totFb > 0) rpkPills.push(`${Math.round((Number(cs.okCount || 0) / totFb) * 100)}%可用`);
      if (Number(it.previewCount || 0) > 0) rpkPills.push(`${Number(it.previewCount)}张截图`);
      if (rpkPills.length) {
        tagsMini = `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${rpkPills.map((t) => `<span style="font-size:10px;padding:1px 6px;border-radius:6px;background:rgb(var(--mdui-color-surface-container-highest));color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(t)}</span>`).join("")}</div>`;
      }
    } else if (Array.isArray(it.tags) && it.tags.length) {
      tagsMini = `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${it.tags.slice(0, 2).map((t) => `<span style="font-size:10px;padding:1px 6px;border-radius:6px;background:rgb(var(--mdui-color-surface-container-highest));color:rgb(var(--mdui-color-on-surface-variant));">#${escHtml(t)}</span>`).join("")}</div>`;
    }
    const thumbSrc = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
    const metaRight = isRpk
      ? `<span style="max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(it.packageName || "")}">${escHtml(it.packageName || ("v" + (it.versionName || "1.0")))}</span>`
      : `<span>${it.isCombo ? `套装(${it.partsCount || (it.parts ? it.parts.length : 0)}件)` : ("类型 " + it.resType)}</span>`;
    const ratingChip = Number(it.ratingCount || 0) > 0
      ? `<span class="res-stat-chip"><span class="tovi-ic" data-icon="star_filled" data-icon-size="13"></span>${Number(it.ratingAvg || 0).toFixed(1)}</span>`
      : "";
    const hotChip = Number(it.hotScore || 0) > 0
      ? `<span class="res-stat-chip" title="综合热度"><span class="tovi-ic" data-icon="sparkles" data-icon-size="12"></span>${Number(it.hotScore || 0)}</span>`
      : "";
    const cPrice = Math.max(0, Number(it.creditPrice || 0));
    const coinMini = `<img src="/assets/credit_logo.svg" alt="" style="width:13px;height:13px;display:inline-block;" />`;
    const creditPillHtml = cPrice > 0
      ? (it.unlocked || it.isOwner
        ? `<span class="tp-credit-badge unlocked">${coinMini}已解锁 · ${cPrice} Credit</span>`
        : `<span class="tp-credit-badge">${coinMini}${cPrice} Credit</span>`)
      : "";
    card.innerHTML = `
      <div class="res-thumb-box${isRpk ? " is-rpk" : ""}">
        <img src="${escHtml(thumbSrc)}" data-fb="${escHtml(it.previewUrlFallback || "")}" loading="lazy" alt="${escHtml(it.name)}" />
        <span class="res-cat-tag">${escHtml(catLbl)}</span>
        ${commBadge}
        ${selBadge}
      </div>
      <div class="res-body">
        <div class="res-title">${escHtml(it.name)}</div>
        <div class="res-meta">
          <span>${fmtByteSize(it.sizeBytes, it.sizeKb)}</span>
          ${creditPillHtml || metaRight}
        </div>
        ${tagsMini}
        <div class="res-author-row">
          <span class="res-author-pill" data-author-tok="${escHtml(it.authorToken || "OFFICIAL")}">${avHtml}<span class="res-author-name">${escHtml(authName)}</span>${authBadgeMini}</span>
          <span class="res-author-time">${escHtml(timeStr)}</span>
        </div>
        <div class="res-stat-row">
          <span class="res-stat-chip"><span class="tovi-ic" data-icon="download" data-icon-size="13"></span>${dlCount}</span>
          <span class="res-stat-chip"><span class="tovi-ic" data-icon="${isLiked ? "heart_filled" : "heart"}" data-icon-size="13"></span>${lkCount}</span>
          ${ratingChip}
          ${hotChip}
        </div>
      </div>
    `;
    mountIcons(card);
    const authPill = card.querySelector(".res-author-pill");
    if (authPill) {
      authPill.addEventListener("click", (ev) => {
        if (allowBatch) return;
        ev.stopPropagation();
        openAuthorProfile(authPill.dataset.authorTok || "OFFICIAL");
      });
    }
    card.addEventListener("click", () => {
      if (allowBatch) {
        let nowSel = false;
        if (state.selectedBatch.includes(it.id)) {
          state.selectedBatch = state.selectedBatch.filter((x) => x !== it.id);
          nowSel = false;
        } else {
          state.selectedBatch.push(it.id);
          nowSel = true;
        }
        card.classList.toggle("batch-selected", nowSel);
        const pill = card.querySelector(".res-sel-pill");
        if (pill) pill.textContent = nowSel ? "已选" : "点选";
        syncBatchBar();
        return;
      }
      openItemDetail(it.id, opts);
    });
    return card;
  }

  async function loadLobby() {
    const grid = $("lobby-grid");
    if (!grid) return;
    const reqSeq = ++state.lobbyReqSeq;
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:36px;color:rgb(var(--mdui-color-on-surface-variant));">正在加载资源...</div>`;
    const aw = getActiveWatch();
    const mName = aw ? (aw.model || "") : "";
    const u = `/api/v1/catalog?category=${encodeURIComponent(state.lobbyCat)}&q=${encodeURIComponent(state.lobbyQuery)}&sort=${encodeURIComponent(state.lobbySort)}&price=${encodeURIComponent(state.lobbyPrice || "all")}&tag=${encodeURIComponent(state.lobbyTag)}&topic=${encodeURIComponent(state.lobbyTopic)}&compatOnly=${state.lobbyCompatOnly ? "1" : "0"}&model=${encodeURIComponent(mName)}&page=${state.lobbyPage}&pageSize=${state.lobbyPageSize}`;
    const { data } = await apiJson(u);
    if (reqSeq !== state.lobbyReqSeq) return;
    if (!data || !data.ok) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:36px;">加载失败，请稍后重试</div>`;
      return;
    }
    state.lobbyTotal = data.total || 0;
    const items = data.items || [];
    grid.innerHTML = "";
    if (!items.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:rgb(var(--mdui-color-on-surface-variant));">当前分类或筛选条件下暂无内容</div>`;
    } else {
      items.forEach((it) => grid.appendChild(createResourceCard(it)));
    }
    const maxPage = Math.max(1, Math.ceil(state.lobbyTotal / state.lobbyPageSize));
    state.lobbyMaxPage = maxPage;
    if (state.lobbyPage > maxPage) state.lobbyPage = maxPage;
    $("lobby-pager").classList.toggle("hidden", state.lobbyTotal <= state.lobbyPageSize);
    $("lobby-page-info").textContent = `第 ${state.lobbyPage} / ${maxPage} 页（共 ${state.lobbyTotal} 项）`;
    $("lobby-prev").disabled = state.lobbyPage <= 1;
    $("lobby-next").disabled = state.lobbyPage >= maxPage;
  }

  let authorSearchSeq = 0;
  async function loadAuthorSearchPanel(q, pickToken, panelId) {
    const targetPanelId = panelId || "lobby-author-panel";
    const panel = $(targetPanelId);
    if (!panel) return;
    const seq = ++authorSearchSeq;
    q = String(q || "").trim();
    if (!q || /^\d{6}$/.test(q)) { panel.classList.add("hidden"); panel.innerHTML = ""; return; }
    const { data } = await apiJson(`/api/v1/authors/search?q=${encodeURIComponent(q)}`);
    if (seq !== authorSearchSeq) return;
    const list = (data && data.ok && Array.isArray(data.authors)) ? data.authors : [];
    if (!list.length) { panel.classList.add("hidden"); panel.innerHTML = ""; return; }
    const cur = list.find((a) => a.token === pickToken) || list[0];
    const avHtml = cur.avatarUrl ? `<img src="${escHtml(cur.avatarUrl)}" alt="" />` : `<span class="tovi-ic" data-icon="user"></span>`;
    const others = list.length > 1
      ? `<div class="asp-others">${list.map((a) => `<button type="button" class="asp-chip${a.token === cur.token ? " on" : ""}" data-asp-tok="${escHtml(a.token)}">${escHtml(a.nickname)}</button>`).join("")}</div>`
      : "";
    panel.innerHTML = `
      ${others}
      <div class="asp-card">
        <div class="asp-av${cur.accountSuspended ? " is-suspended-av" : ""}">${avHtml}</div>
        <div class="asp-main">
          <div class="asp-name" style="min-width:0;"><span class="tovi-name-ellipsis">${escHtml(cur.nickname)}</span>${cur.accountSuspended ? "" : renderVBadge(cur.badge, true)}</div>
          ${cur.accountSuspended
            ? `${cur.bio ? `<div class="asp-bio">${escHtml(cur.bio)}</div>` : ""}<div class="asp-stat" style="opacity:.72;">该账号因违反社区规定已被封禁</div>`
            : `<div class="asp-bio">${escHtml(cur.bio || "这位创作者还没有简介")}</div><div class="asp-stat">作品 ${Number(cur.worksCount || 0)} · 粉丝 ${Number(cur.followersCount || 0)}</div>`
          }
        </div>
        <mdui-button class="asp-go" variant="tonal">查看主页</mdui-button>
      </div>
      ${cur.accountSuspended ? "" : `<div class="asp-works-title">${escHtml(cur.nickname)} 的作品</div><div class="asp-works item-grid"><div class="asp-loading">正在加载...</div></div>`}`;
    panel.classList.remove("hidden");
    mountIcons(panel);
    panel.querySelectorAll("[data-asp-tok]").forEach((b) => b.addEventListener("click", () => loadAuthorSearchPanel(q, b.dataset.aspTok, targetPanelId)));
    const go = panel.querySelector(".asp-go");
    if (go) go.addEventListener("click", () => openAuthorProfile(cur.token));
    const nameEl = panel.querySelector(".asp-name");
    if (nameEl) nameEl.addEventListener("click", () => openAuthorProfile(cur.token));
    if (cur.accountSuspended) return;
    const wr = await apiJson(`/api/v1/authors/${encodeURIComponent(cur.token)}`);
    if (seq !== authorSearchSeq) return;
    const wEl = panel.querySelector(".asp-works");
    const isRpkPanel = targetPanelId === "rpk-author-panel";
    const works = isRpkPanel
      ? ((wr.data && wr.data.ok && Array.isArray(wr.data.rpkWorks)) ? wr.data.rpkWorks.slice(0, 8) : [])
      : ((wr.data && wr.data.ok && Array.isArray(wr.data.works)) ? wr.data.works.slice(0, 8) : []);
    wEl.innerHTML = "";
    if (!works.length) {
      wEl.innerHTML = `<div class="asp-loading">${isRpkPanel ? "还没有公开 RPK 应用" : "还没有公开作品"}</div>`;
    } else {
      works.forEach((it) => wEl.appendChild(createResourceCard(it)));
    }
    mountIcons(panel);
  }

  async function openItemDetail(itemId, opts) {
    opts = opts || {};
    const isRpkGuess = String(itemId || "").startsWith("rpk_");
    const { data } = await apiJson((isRpkGuess ? "/api/v1/rpk/item/" : "/api/v1/items/") + encodeURIComponent(itemId));
    if (!data || !data.ok || !data.item) {
      snack((data && data.error) || "未能获取资源详情");
      return;
    }
    const it = data.item;
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    const dlg = $("dlg-detail");
    dlg.setAttribute("headline", it.name || (isRpk ? "RPK 应用详情" : "资源详情"));

    const watchBoxes = state.watches.map((w) => `
      <mdui-checkbox class="det-push-chk" value="${escHtml(w.token)}" ${w.token === state.activeToken ? "checked" : ""}>
        ${escHtml(w.alias)} (${formatTok(w.token)})
      </mdui-checkbox>
    `).join("");

    const checksHtml = (it.checks && it.checks.length)
      ? `<div style="font-size:13px;font-weight:600;margin-top:8px;">固件合规校验记录</div><div class="check-report">${
          it.checks.map((c) => `
            <div class="check-row">
              <span class="${c.ok ? "check-ok" : "check-bad"}" data-icon="${c.ok ? "check" : "error"}" data-icon-size="18"></span>
              <div><b>${escHtml(c.name)}</b>：${escHtml(c.detail)}</div>
            </div>
          `).join("")
        }</div>`
      : "";

    const delHtml = (it.canDelete || it.isOwner)
      ? `<mdui-button id="det-del-btn" variant="outlined" size="small" style="color:rgb(var(--mdui-color-error))"><span slot="icon" class="tovi-ic" data-icon="delete"></span>下架作品</mdui-button>`
      : "";

    const inboxDelHtml = opts.inInbox && opts.inboxToken
      ? `<mdui-button id="det-unpush-btn" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="close"></span>移出推送箱</mdui-button>`
      : "";

    const editHtml = it.canEdit
      ? `<mdui-button id="det-edit-btn" variant="tonal" size="small"><span slot="icon" class="tovi-ic" data-icon="edit"></span>二次编辑</mdui-button>`
      : "";

    const forkHtml = (it.canRemix || (it.hasLayout && it.layout))
      ? `<mdui-button id="det-fork-btn" variant="tonal" size="small"><span slot="icon" class="tovi-ic" data-icon="fork"></span>复刻 / 二创</mdui-button>`
      : "";

    const allowRemixSwitchHtml = (it.canEdit || (it.hasProject && it.canDelete))
      ? `<label class="sw-label-row"><mdui-switch id="det-remix-switch" ${it.allowRemix !== false ? "checked" : ""}></mdui-switch><span>允许社区复刻</span></label>`
      : "";
    const betaInfoDet = it.betaInfo || null;
    const isBetaDet = Boolean(it.isBeta || (betaInfoDet && betaInfoDet.enabled));
    const betaOwnerPanelHtml = it.isOwner
      ? (isBetaDet
        ? `<div class="tp-sec-block" style="border:1px solid rgba(124,58,237,0.35);background:rgba(124,58,237,0.06);">
             <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
               <div>
                 <div class="tp-sec-title" style="margin:0;color:#7C3AED;">灰度内测中 · 仅邀请码与白名单手表可见</div>
                 <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;">
                   专属邀请码：<b id="det-beta-code-txt" style="font-family:monospace;font-size:13.5px;color:rgb(var(--mdui-color-on-surface));">${escHtml((betaInfoDet && betaInfoDet.inviteCode) || "-")}</b>
                   · 已加入测试者 <b>${Number((betaInfoDet && betaInfoDet.testerCount) || 0)}</b> 人
                 </div>
               </div>
               <div style="display:flex;gap:6px;flex-wrap:wrap;">
                 <mdui-button id="det-beta-copy-btn" variant="outlined" size="small">复制码</mdui-button>
                 <mdui-button id="det-beta-regen-btn" variant="outlined" size="small">换新码</mdui-button>
                 <mdui-button id="det-beta-wl-btn" variant="outlined" size="small">白名单</mdui-button>
                 <mdui-button id="det-beta-grad-btn" variant="filled" size="small">一键转正公开</mdui-button>
               </div>
             </div>
           </div>`
        : `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));">
             <span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">当前为公开发布状态；如需临时收回至灰度内测验证修复，可一键转入内测通道</span>
             <mdui-button id="det-beta-enable-btn" variant="outlined" size="small">转入灰度内测</mdui-button>
           </div>`)
      : (isBetaDet
        ? `<div class="tp-sec-block" style="border:1px solid rgba(124,58,237,0.3);background:rgba(124,58,237,0.06);font-size:12.5px;color:#7C3AED;font-weight:600;">您正处于「灰度内测 / 抢先体验」通道，欢迎使用上方「向作者反馈」提交实机体验与 Bug！</div>`
        : "");
    const allowWebDlSwitchHtml = it.isOwner
      ? `<label class="sw-label-row"><mdui-switch id="det-web-dl-switch" ${it.allowWebDownload !== false ? "checked" : ""}></mdui-switch><span>允许官网公开下载原包</span></label>`
      : "";
    const allowHistDlSwitchHtml = (isRpk && it.isOwner)
      ? `<label class="sw-label-row"><mdui-switch id="det-hist-dl-switch" ${it.allowHistoryDownload !== false ? "checked" : ""}></mdui-switch><span>公开历史版本下载</span></label>`
      : "";
    const webDlBlocked = Boolean((it.allowWebDownload === false && !it.isOwner) || it.webDownloadBlocked);

    const cs = it.compatSummary || it.feedback || { okCount: 0, failCount: 0, crashFailCount: 0, riskLevel: "normal", riskBanner: "", byModel: [], byMethod: [] };
    const previews = isRpk && Array.isArray(it.previewImages) ? it.previewImages : [];
    const rpkVersions = isRpk && Array.isArray(it.versions) ? it.versions : [];
    const rpkGalleryHtml = previews.length
      ? `<div class="tp-sec-block">
           <div class="tp-detail-gallery-head">
             <span>应用截图（${previews.length} / 10）</span>
             <span class="tp-gallery-hint">点击放大 · 双击全屏 · 左右滑动切换</span>
           </div>
           <div class="tp-gallery-strip" id="det-rpk-gallery">
             ${previews.map((p, idx) => `<img class="tp-gallery-thumb" data-gidx="${idx}" src="${escHtml(p.thumbUrl || p.webUrl || p.watchUrl || "")}" alt="截图 ${idx + 1}" />`).join("")}
           </div>
         </div>`
      : "";
    const rpkNoticeHtml = (isRpk && it.recommendChunkedWrite)
      ? `<div class="tp-info-callout">包体大于 1MB：手表端推荐使用「方式 4 · 云端分片直写」，避免小内存手表本地解压闪退。</div>`
      : "";
    const rpkChangelogHtml = (isRpk && it.changelog)
      ? `<div class="tp-sec-block"><div class="tp-sec-title">版本更新日志</div><div style="font-size:13px;line-height:1.65;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(it.changelog)}</div></div>`
      : "";
    const rpkPermsHtml = isRpk
      ? `<div class="tp-sec-block">
           <div class="tp-sec-title">声明权限与系统能力</div>
           <div class="tp-perm-wrap">${(it.permissions || []).map((p) => `<span class="tp-perm-pill">${escHtml(p)}</span>`).join("") || `<span style="font-size:12.5px;opacity:.7;">无特殊敏感权限声明</span>`}</div>
         </div>`
      : "";
    const rpkTakenDownBannerHtml = (isRpk && it.isTakenDown)
      ? `<div class="tp-err-banner" style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,.10);border:1px solid rgba(220,38,38,.3);color:#B91C1C;font-size:13px;line-height:1.55;">
           <b>该作品当前处于后台下架状态（仅作者本人可见）</b><br/>
           下架原因：${escHtml(it.takedownReason || "经平台审核下架")}
           <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
             <mdui-button id="det-td-appeal-btn" variant="tonal" size="small">发起正式申诉</mdui-button>
             <mdui-button id="det-td-reupload-btn" variant="filled" size="small">整改后重新提交审核</mdui-button>
           </div>
         </div>`
      : "";
    const rpkHistHtml = isRpk
      ? `<div class="tp-sec-block" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
           <div>
             <div class="tp-sec-title" style="margin:0;">RPK 历史版本（共 ${rpkVersions.length} 个旧版）</div>
             <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
               ${rpkVersions.length ? (it.allowHistoryDownload === false ? "可进入二级菜单查看历史版本清单（作者已关闭历史版本下载）" : "进入二级菜单查看全部历史版本、版本检测与独立下载") : "当前尚无历史迭代版本"}
             </div>
           </div>
           <mdui-button id="det-open-rpk-history-btn" variant="tonal" size="small" ${rpkVersions.length ? "" : "disabled"}>
             <span slot="icon" class="tovi-ic" data-icon="history"></span>
             查看历史版本 (${rpkVersions.length})
           </mdui-button>
         </div>`
      : "";
    const rpkUpdHtml = (isRpk && it.isOwner)
      ? `<mdui-button id="det-rpk-upd-btn" variant="tonal" size="small"><span slot="icon" class="tovi-ic" data-icon="cloud_upload"></span>发布新版更新</mdui-button>`
      : "";
    const rpkSideMetaHtml = isRpk
      ? `<div class="det-rpk-side-meta">
           <div><b>包名：</b>${escHtml(it.packageName || "-")}</div>
           <div><b>版本：</b>v${escHtml(it.versionName || "1.0")} (code ${Number(it.versionCode || 1)})</div>
           <div><b>大小：</b>${fmtByteSize(it.sizeBytes, it.sizeKb)} · ${Number(it.fileCount || 0)} 个文件</div>
           <div><b>更新：</b>${escHtml(it.updatedAtText || it.createdAtText || "-")}</div>
         </div>`
      : "";
    const rpkByMethodHtml = (isRpk && Array.isArray(cs.byMethod) && cs.byMethod.length)
      ? `<div class="tp-method-stats">${cs.byMethod.map((mt) => `<span class="tp-method-pill">${escHtml(mt.label)} · ${mt.ok}成功/${mt.fail}失败</span>`).join("")}</div>`
      : "";
    const rpkMethodSelectHtml = isRpk
      ? `<mdui-select id="det-fb-method" variant="outlined" value="3" label="所用安装方式">
           <mdui-menu-item value="3">方式3 · 本地解压直写</mdui-menu-item>
           <mdui-menu-item value="4">方式4 · 云端分片直写</mdui-menu-item>
           <mdui-menu-item value="1">方式1 · 系统安装器URL</mdui-menu-item>
           <mdui-menu-item value="2">方式2 · 缓存系统安装器</mdui-menu-item>
         </mdui-select>`
      : "";
    const riskBannerHtml = cs.riskBanner
      ? `<div class="risk-banner">${escHtml(cs.riskBanner)}</div>`
      : "";

    const remixOriginHtml = it.remixedFromId
      ? `<div style="font-size:12px;color:rgb(var(--mdui-color-primary));font-weight:600;cursor:pointer;" id="det-remix-origin">复刻自 @${escHtml(it.remixedFromAuthor || "原作者")} (${escHtml(it.remixedFromId)}) →</div>`
      : "";

    const tagsHtml = (Array.isArray(it.tags) && it.tags.length)
      ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${it.tags.map((tg) => `<span style="font-size:11px;padding:3px 9px;border-radius:999px;background:rgb(var(--mdui-color-surface-container));color:rgb(var(--mdui-color-on-surface-variant));">#${escHtml(tg)}</span>`).join("")}</div>`
      : "";

    const comboPartsHtml = (it.isCombo && Array.isArray(it.parts) && it.parts.length)
      ? `<div style="display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:14px;background:rgb(var(--mdui-color-surface-container));">
           <div style="font-size:13px;font-weight:700;">套装包含部件 (${it.parts.length} 件 · 点击可单独查看)</div>
           <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;">
             ${it.parts.map((pt) => `
               <div class="det-part-card" data-part-id="${escHtml(pt.id)}" style="display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:10px;background:rgb(var(--mdui-color-surface-container-low));cursor:pointer;">
                 <img src="${escHtml(pt.previewUrl || "/assets/logo_128.png")}" data-fb="${escHtml(pt.previewUrlFallback || "")}" style="width:36px;height:36px;border-radius:8px;object-fit:cover;flex-shrink:0;" alt="" />
                 <div style="min-width:0;">
                   <div style="font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(pt.name)}</div>
                   <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(CAT_LABELS[pt.category] || pt.category)} · ${Number(pt.sizeKb || 0)}KB</div>
                 </div>
               </div>
             `).join("")}
           </div>
         </div>`
      : "";

    const isFav = state.favorites.includes(it.id);
    const fontTesterHtml = Number(it.resType) === 19
      ? `<div class="font-tester-box">
           <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
             ${[
               { lbl: "混合示例", txt: "Tovi 个性字体 12:30" },
               { lbl: "日期时间", txt: "12:35 星期五 晴" },
               { lbl: "古诗排印", txt: "春眠不觉晓 处处闻啼鸟" },
               { lbl: "状态数据", txt: "电量 98% · 步数 6420" }
             ].map((ps) => `<button type="button" class="tag-pill-btn det-font-preset" data-ftxt="${escHtml(ps.txt)}">${escHtml(ps.lbl)}</button>`).join("")}
           </div>
           <mdui-text-field id="det-font-text" variant="outlined" label="在线中英混排预览" value="Tovi 个性字体 12:30" maxlength="24"></mdui-text-field>
           <img id="det-font-img" class="font-tester-img" src="/api/v1/font/preview?id=${encodeURIComponent(it.id)}&text=${encodeURIComponent("Tovi 个性字体 12:30")}" alt="字体实时试写" />
         </div>`
      : "";

    const feedbackBoxHtml = `
      <div class="feedback-box" id="det-fb-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:13px;font-weight:700;">${isRpk ? "多机型与安装方式实机反馈" : "社区各机型实机验证反馈"}</span>
          <span id="det-fb-totals" style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">可用 ${Number(cs.okCount || 0)} · 异常 ${Number(cs.failCount || 0)}</span>
        </div>
        <div id="det-fb-models" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
        ${rpkByMethodHtml}
        <div class="det-fb-actions">
          ${rpkMethodSelectHtml}
          <mdui-button id="det-fb-ok-btn" size="small" variant="${cs.myVote && cs.myVote.status === "ok" ? "filled" : "tonal"}">实测可用 ✓</mdui-button>
          <mdui-button id="det-fb-fail-btn" size="small" variant="${cs.myVote && cs.myVote.status === "fail" ? "filled" : "outlined"}">反馈异常 ✗</mdui-button>
        </div>
        <div id="det-fb-fail-form" class="hidden" style="display:flex;flex-direction:column;gap:8px;">
          <div id="det-fb-reason-seg" class="reason-pill-grid" data-val="black_screen">
            <button type="button" class="reason-pill active" data-rsn="black_screen">${isRpk ? "闪退/黑屏" : "应用黑屏"}</button>
            <button type="button" class="reason-pill" data-rsn="reboot">死机重启</button>
            <button type="button" class="reason-pill" data-rsn="layout">显示错位</button>
            <button type="button" class="reason-pill" data-rsn="install_err">安装报错</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <mdui-text-field id="det-fb-note" variant="outlined" label="补充说明（可选，如机型/固件）" maxlength="80" style="flex:1;min-width:0;"></mdui-text-field>
            <mdui-button id="det-fb-fail-submit" variant="filled" size="small">提交</mdui-button>
          </div>
        </div>
      </div>
    `;

    const bodyEl = $("dlg-detail-body");
    const publisherName = it.publisher || it.author || "Tovi工作室";
    const workAuthorName = it.workAuthor || publisherName;
    const authorAv = it.authorAvatar
      ? `<img class="det-author-av" src="${escHtml(it.authorAvatar)}" data-fb="${escHtml(it.authorAvatarFallback || "")}" alt="${escHtml(publisherName)}" />`
      : `<div class="det-author-av" style="display:flex;align-items:center;justify-content:center;"><span class="tovi-ic" data-icon="user" data-icon-size="18"></span></div>`;
    const authorLvPill = it.authorLevel ? renderLevelPill(it.authorLevel, true) : "";
    const isLiked = Boolean(it.liked || it.isLiked);
    const cmtCountInit = Number(it.commentsCount != null ? it.commentsCount : (it.commentCount || 0));
    const dlHref = isRpk ? (it.rpkUrl || it.rpkFallbackUrl || it.resUrl || "") : (it.resUrl || "");
    const dlFbHref = isRpk ? (it.rpkFallbackUrl || "") : (it.resUrlFallback || "");
    const mainThumbUrl = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
    const workIdChipHtml = `<button type="button" id="det-copy-work-id" class="det-id-copy-chip" title="点击复制作品编号（申诉或反馈时使用）">ID: ${escHtml(it.id)}</button>`;
    const cPriceDet = Math.max(0, Number(it.creditPrice || 0));
    const isLockedDet = Boolean(cPriceDet > 0 && !it.unlocked && !it.isOwner);
    const creditChipDet = cPriceDet > 0
      ? `<mdui-chip style="background:${isLockedDet ? "rgba(216,67,38,0.14)" : "rgba(22,163,74,0.14)"};color:${isLockedDet ? "#C63A1F" : "#15803D"};font-weight:700;"><img slot="icon" src="/assets/credit_logo.svg" alt="" style="width:15px;height:15px;" />${isLockedDet ? `${cPriceDet} Credit 兑换` : `已解锁 (${cPriceDet} Credit)`}</mdui-chip>`
      : `<mdui-chip>免费作品</mdui-chip>`;
    const metaChipsHtml = isRpk
      ? `<mdui-chip>${escHtml(it.rpkCategoryLabel || "快应用")}</mdui-chip>
         <mdui-chip>v${escHtml(it.versionName || "1.0")} (code ${Number(it.versionCode || 1)})</mdui-chip>
         <mdui-chip>${fmtByteSize(it.sizeBytes, it.sizeKb)}</mdui-chip>
         <mdui-chip>${Number(it.fileCount || 0)} 个文件</mdui-chip>
         ${creditChipDet}
         ${workIdChipHtml}`
      : `<mdui-chip>${escHtml(CAT_LABELS[it.category] || it.category)}</mdui-chip>
         <mdui-chip>${it.sizeKb || 0} KB</mdui-chip>
         <mdui-chip>resType ${it.resType} · key ${escHtml(it.resKey)}</mdui-chip>
         ${(Number(it.resType) === 9 && !it.isCombo) ? `<mdui-chip>全分辨率自适应 (320×360 等)</mdui-chip>` : ""}
         ${creditChipDet}
         ${workIdChipHtml}`;
    bodyEl.innerHTML = `
      <div>
        <img class="detail-preview${isRpk ? " is-rpk-icon" : ""}" src="${escHtml(mainThumbUrl)}" data-fb="${escHtml(it.previewUrlFallback || "")}" alt="${escHtml(it.name)}" />
        ${rpkSideMetaHtml}
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="det-author-bar clickable" id="det-author-bar">
          ${authorAv}
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;min-width:0;font-size:13.5px;font-weight:700;"><span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(var(--mdui-color-primary),0.12);color:rgb(var(--mdui-color-primary));flex:0 0 auto;">发布者</span><span class="tovi-name-ellipsis">${escHtml(publisherName)}</span>${authorLvPill}${renderVBadge(it.authorBadge, true)}<span style="flex:0 0 auto;white-space:nowrap;font-size:11px;font-weight:500;color:rgb(var(--mdui-color-primary));margin-left:auto;">查看主页 →</span></div>
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">
              ${(it.updatedAtText || it.createdAtText) ? ((isRpk ? "更新于 " : "发布于 ") + escHtml(it.updatedAtText || it.createdAtText)) : "官方精选"} · ↓ <span id="det-dl-cnt">${Number(it.downloads || 0)}</span> 次下载
            </div>
          </div>
        </div>
        <div class="det-meta-chips">
          ${metaChipsHtml}
        </div>
        <div class="det-interact-row">
          <mdui-button id="det-like-btn" variant="${isLiked ? "tonal" : "outlined"}" size="small">
            <span slot="icon" class="tovi-ic" data-icon="${isLiked ? "heart_filled" : "heart"}"></span>
            <span id="det-like-txt">${isLiked ? "已赞" : "点赞"} (${Number(it.likes || 0)})</span>
          </mdui-button>
          <mdui-button id="det-fav-btn" variant="${isFav ? "tonal" : "outlined"}" size="small">
            <span slot="icon" class="tovi-ic" data-icon="${isFav ? "star_filled" : "star"}"></span>
            <span id="det-fav-txt">${isFav ? "已收藏" : "收藏"}</span>
          </mdui-button>
          <mdui-button id="det-urge-btn" variant="outlined" size="small">
            <span slot="icon" class="tovi-ic" data-icon="sparkles"></span>
            <span id="det-urge-txt">催更 (${Number(it.urgeCount || 0)})</span>
          </mdui-button>
          <mdui-button id="det-cfb-btn" variant="outlined" size="small">
            <span slot="icon" class="tovi-ic" data-icon="bubble"></span>
            向作者反馈
          </mdui-button>
          <mdui-button id="det-report-btn" variant="text" size="small" style="color:#DC2626;">
            <span slot="icon" class="tovi-ic" data-icon="shield"></span>
            举报作品
          </mdui-button>
          <span class="tp-hot-pill" id="det-hot-pill">热度 ${Number(it.hotScore || 0)}</span>
        </div>
        <div class="tp-rate-box">
          <div class="tp-stars-row" id="det-stars-row" data-my="${Number(it.myRating || 0)}">
            ${[1, 2, 3, 4, 5].map((s) => `<button type="button" class="tp-star-btn ${Number(it.myRating || 0) >= s ? "filled" : ""}" data-star="${s}" title="评 ${s} 星">${Number(it.myRating || 0) >= s ? "★" : "☆"}</button>`).join("")}
          </div>
          <div class="tp-rate-meta" id="det-rate-meta">
            ${Number(it.ratingCount || 0) > 0 ? `<b>${Number(it.ratingAvg || 0).toFixed(1)} 分</b> (${Number(it.ratingCount)} 人评分)` : "暂无评分 · 点击星星打分"}
          </div>
        </div>
        ${rpkTakenDownBannerHtml}
        ${rpkNoticeHtml}
        ${rpkGalleryHtml}
        <div style="display:flex;flex-wrap:wrap;gap:8px 16px;padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">
          <span>作品作者：<b style="color:rgb(var(--mdui-color-on-surface));">${escHtml(workAuthorName)}</b></span>
          <span>发布者：<b style="color:rgb(var(--mdui-color-on-surface));">${escHtml(publisherName)}</b></span>
        </div>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(it.desc || (isRpk ? "手表快应用" : "已通过智能手表固件规范打包"))}</p>
        ${(() => {
          const rLinks = Array.isArray(it.relatedLinks) ? it.relatedLinks.filter((x) => x && /^https?:\/\//i.test(String(x.url || ""))) : [];
          if (!rLinks.length) return "";
          return `
            <div class="det-links-box">
              <div class="det-links-head">
                <span class="det-links-head-l">
                  <span class="tovi-ic" data-icon="add_link" data-icon-size="16"></span>
                  <span>相关链接 (${rLinks.length})</span>
                </span>
                <span style="font-size:11px;font-weight:500;color:rgb(var(--mdui-color-on-surface-variant));">系统自动解析站点与安全检测</span>
              </div>
              <div class="det-links-list">
                ${rLinks.map((lk, idx) => {
                  const isDanger = lk.riskLevel === "danger" || lk.riskLevel === "malicious";
                  const rawFav = String(lk.faviconUrl || "").trim();
                  let fallbackFav = "";
                  try { const uObj = new URL(lk.url); fallbackFav = `${uObj.protocol}//${uObj.host}/favicon.ico`; } catch (_) {}
                  const favSrc = /^https?:\/\//i.test(rawFav) ? rawFav : fallbackFav;
                  return `
                  <div class="det-link-card ${isDanger ? "is-danger" : ""}">
                    <div class="det-link-main">
                      <span class="det-link-ic-badge">
                        ${favSrc ? `<img class="det-link-logo-img" src="${escHtml(favSrc)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';" />` : ""}
                        <span class="tovi-ic" data-icon="globe" data-icon-size="18" style="${favSrc ? "display:none;" : ""}"></span>
                      </span>
                      <div class="det-link-meta">
                        <div class="det-link-label-row">
                          <div class="det-link-label" title="${escHtml(lk.label || lk.siteTitle || lk.url)}">${escHtml(lk.label || lk.siteTitle || lk.url)}</div>
                          ${isDanger ? `<span class="det-link-danger-pill" title="${escHtml(lk.riskReason || "高风险外部链接")}"><span class="tovi-ic" data-icon="shield" data-icon-size="12"></span>${escHtml(lk.riskTag || "危险网站")}</span>` : ""}
                        </div>
                        <div class="det-link-url" title="${escHtml(lk.url)}">${escHtml(lk.url)}</div>
                        ${isDanger && lk.riskReason ? `<div class="det-link-risk-note">风险提示：${escHtml(lk.riskReason)}</div>` : ""}
                      </div>
                    </div>
                    <div class="det-link-acts">
                      ${isDanger
                        ? `<mdui-button class="det-visit-danger-btn" variant="tonal" size="small" data-danger-url="${escHtml(lk.url)}" data-danger-reason="${escHtml(lk.riskReason || "该链接被系统标记为风险网站")}" style="--mdui-color-secondary-container:254,226,226;--mdui-color-on-secondary-container:185,28,28;"><span slot="icon" class="tovi-ic" data-icon="external_link"></span>谨慎访问</mdui-button>`
                        : `<mdui-button variant="tonal" size="small" href="${escHtml(lk.url)}" target="_blank" rel="noopener noreferrer"><span slot="icon" class="tovi-ic" data-icon="external_link"></span>访问</mdui-button>`
                      }
                      <mdui-button class="det-copy-link-btn" variant="outlined" size="small" data-copy-url="${escHtml(lk.url)}" data-lidx="${idx}">
                        <span slot="icon" class="tovi-ic" data-icon="copy"></span>
                        <span>复制</span>
                      </mdui-button>
                    </div>
                  </div>
                `;
                }).join("")}
              </div>
            </div>
          `;
        })()}
        ${rpkChangelogHtml}
        ${rpkPermsHtml}
        ${riskBannerHtml}
        ${remixOriginHtml}
        ${tagsHtml}
        ${comboPartsHtml}
        ${fontTesterHtml}
        ${feedbackBoxHtml}
        <div style="font-size:13px;font-weight:600;">推送到我绑定的手表：</div>
        <div class="watch-check-list">${watchBoxes}</div>
        <div class="det-actions-primary">
          <mdui-button id="det-push-btn" variant="filled">
            <span slot="icon" class="tovi-ic" data-icon="${isLockedDet ? "sparkles" : "push"}"></span>
            ${isLockedDet ? `使用 ${cPriceDet} Credit 兑换并推送` : "立即推送到手表"}
          </mdui-button>
          ${webDlBlocked ? "" : `<mdui-button id="det-dl-zip-btn" variant="tonal" ${isLockedDet ? "" : `href="${escHtml(dlHref)}" target="_blank"`}>
            <span slot="icon" class="tovi-ic" data-icon="${isLockedDet ? "sparkles" : "download"}"></span>
            ${isLockedDet ? `消耗 ${cPriceDet} Credit 解锁下载` : (isRpk ? "下载 .rpk 离线包" : "下载原 ZIP 包")}
          </mdui-button>`}
        </div>
        ${webDlBlocked ? `<div class="det-nodl-badge"><span class="tovi-ic" data-icon="shield_check" data-icon-size="16"></span><span>作者已开启原包保护：官网不提供公开下载链接，请使用「立即推送到手表」或在手表端安装</span></div>` : ""}
        <div class="det-actions-secondary">
          ${(!isLockedDet && !webDlBlocked && dlFbHref) ? `<mdui-button id="det-dl-fb-btn" variant="outlined" size="small" href="${escHtml(dlFbHref)}" target="_blank">备用直链</mdui-button>` : ""}
          ${it.isOwner ? `<mdui-button id="det-edit-price-btn" variant="outlined" size="small">修改 Credit 定价 (${cPriceDet})</mdui-button>` : ""}
          ${it.isOwner ? `<mdui-button id="det-edit-links-btn" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="add_link"></span>管理相关链接 (${(it.relatedLinks || []).length}/5)</mdui-button>` : ""}
          ${rpkUpdHtml}
          ${editHtml}
          ${forkHtml}
          ${delHtml}
          ${inboxDelHtml}
        </div>
        ${(allowRemixSwitchHtml || allowWebDlSwitchHtml || allowHistDlSwitchHtml) ? `<div style="display:flex;gap:14px;flex-wrap:wrap;">${allowRemixSwitchHtml}${allowWebDlSwitchHtml}${allowHistDlSwitchHtml}</div>` : ""}
        ${betaOwnerPanelHtml}
        ${rpkHistHtml}
        ${checksHtml}
        <div class="det-comments-box">
          <div style="font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
            <span class="tovi-ic" data-icon="bubble" data-icon-size="16"></span>
            <span>表友评论 (<span id="det-cmt-cnt">${cmtCountInit}</span>)</span>
          </div>
          <div id="det-reply-banner" class="det-reply-banner hidden">
            <span id="det-reply-label">正在回复</span>
            <mdui-button id="det-reply-cancel" variant="text" size="small">取消</mdui-button>
          </div>
          <div class="det-cmt-composer">
            <button type="button" id="det-cmt-emoji-btn" class="tovi-emoji-trigger" title="插入 Google Noto 表情"><img src="/assets/emoji/e05.png" alt="表情" /></button>
            <button type="button" id="det-cmt-img-btn" class="det-cmt-img-btn" title="添加评论图片（最多3张 · AI安全审核）"><span class="tovi-ic" data-icon="image" data-icon-size="18"></span></button>
            <input type="file" id="det-cmt-img-file" accept="image/*" multiple class="sr-file-input" />
            <mdui-text-field id="det-cmt-input" variant="outlined" label="写下评价或使用反馈（支持表情与晒图）..." maxlength="240" style="flex:1;"></mdui-text-field>
            <mdui-button id="det-cmt-send" variant="filled">
              <span slot="icon" class="tovi-ic" data-icon="send"></span>
              发表
            </mdui-button>
          </div>
          <div id="det-cmt-img-pending" class="det-cmt-img-pending hidden"></div>
          <div id="det-cmt-list" class="det-cmt-list"></div>
        </div>
      </div>
    `;
    mountIcons(bodyEl);

    if (previews.length) {
      bodyEl.querySelectorAll("#det-rpk-gallery .tp-gallery-thumb").forEach((imgEl) => {
        imgEl.addEventListener("click", () => {
          if (window.ToviPlayUI && window.ToviPlayUI.openLightbox) {
            window.ToviPlayUI.openLightbox(previews, Number(imgEl.dataset.gidx || 0));
          }
        });
      });
    }
    if ($("det-rpk-upd-btn")) {
      $("det-rpk-upd-btn").addEventListener("click", () => {
        dlg.open = false;
        if (window.ToviPlayUI && window.ToviPlayUI.openRpkUpdateFlow) {
          window.ToviPlayUI.openRpkUpdateFlow(it.id);
        }
      });
    }

    let replyState = null;
    function setReplyTarget(target) {
      replyState = target;
      const banner = $("det-reply-banner");
      const lbl = $("det-reply-label");
      if (banner && lbl) {
        if (target) {
          lbl.textContent = "回复 @" + (target.author || "表友");
          banner.classList.remove("hidden");
          if ($("det-cmt-input")) $("det-cmt-input").focus();
        } else {
          banner.classList.add("hidden");
        }
      }
    }
    if ($("det-reply-cancel")) {
      $("det-reply-cancel").addEventListener("click", () => setReplyTarget(null));
    }
    if ($("det-author-bar")) {
      $("det-author-bar").addEventListener("click", () => {
        dlg.open = false;
        openAuthorProfile(it.authorToken || "OFFICIAL");
      });
    }
    if ($("det-copy-work-id")) {
      $("det-copy-work-id").addEventListener("click", () => {
        const wid = String(it.id || "");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(wid).then(() => snack(`已复制作品 ID：${wid}`)).catch(() => snack(`作品 ID：${wid}`));
        } else {
          snack(`作品 ID：${wid}`);
        }
      });
    }

    if ($("det-cfb-btn")) {
      $("det-cfb-btn").addEventListener("click", () => openCreatorFeedbackDialog(it, isRpk ? "rpk" : "theme"));
    }
    if ($("det-report-btn")) {
      $("det-report-btn").addEventListener("click", () => openReportDialog(it, isRpk ? "rpk" : "theme"));
    }
    if ($("det-urge-btn")) {
      $("det-urge-btn").addEventListener("click", async () => {
        const ub = $("det-urge-btn");
        ub.disabled = true;
        try {
          const { data } = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/urge`, { method: "POST" });
          if (data && data.ok) {
            it.urgeCount = Number(data.urgeCount || (it.urgeCount || 0) + 1);
            $("det-urge-txt").textContent = `催更 (${it.urgeCount})`;
            if ($("det-hot-pill") && data.hotScore !== undefined) $("det-hot-pill").textContent = `热度 ${data.hotScore}`;
            snack(data.message || "催更已送达作者");
          } else {
            snack((data && data.error) || "催更失败");
          }
        } finally { ub.disabled = false; }
      });
    }
    if ($("det-stars-row")) {
      $("det-stars-row").querySelectorAll(".tp-star-btn").forEach((sb) => {
        sb.addEventListener("click", async () => {
          const stars = Number(sb.dataset.star || 0);
          if (!stars) return;
          const { data } = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/rate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stars }),
          });
          if (data && data.ok) {
            it.myRating = stars;
            it.ratingAvg = data.ratingAvg;
            it.ratingCount = data.ratingCount;
            $("det-stars-row").querySelectorAll(".tp-star-btn").forEach((b2) => {
              const v2 = Number(b2.dataset.star || 0);
              b2.classList.toggle("filled", v2 <= stars);
              b2.textContent = v2 <= stars ? "★" : "☆";
            });
            if ($("det-rate-meta")) $("det-rate-meta").innerHTML = `<b>${Number(data.ratingAvg || 0).toFixed(1)} 分</b> (${Number(data.ratingCount || 0)} 人评分 · 我评 ${stars} 星)`;
            if ($("det-hot-pill") && data.hotScore !== undefined) $("det-hot-pill").textContent = `热度 ${data.hotScore}`;
            snack(`已打 ${stars} 星`);
          } else {
            snack((data && data.error) || "请先登录后再评分");
          }
        });
      });
    }

    $("det-like-btn").addEventListener("click", async () => {
      const btn = $("det-like-btn");
      if (btn.loading) return;
      btn.loading = true;
      try {
        const r = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/like`, { method: "POST" });
        if (r.data && r.data.ok) {
          $("det-like-txt").textContent = `${r.data.liked ? "已赞" : "点赞"} (${r.data.likes})`;
          if ($("det-hot-pill") && r.data.hotScore !== undefined) $("det-hot-pill").textContent = `热度 ${r.data.hotScore}`;
          btn.setAttribute("variant", r.data.liked ? "tonal" : "outlined");
          const ic = btn.querySelector("[data-icon]");
          if (ic) {
            ic.setAttribute("data-icon", r.data.liked ? "heart_filled" : "heart");
            mountIcons(btn);
          }
          snack(r.data.liked ? "已点赞支持（与手表实时同步）" : "已取消点赞");
          if (state.view === "lobby") {
            if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
            else loadLobby();
          }
        } else {
          snack((r.data && r.data.error) || "点赞失败");
        }
      } finally {
        btn.loading = false;
      }
    });

    const webDlSw = $("det-web-dl-switch");
    if (webDlSw) {
      webDlSw.addEventListener("change", async (e) => {
        const allow = Boolean(e.target.checked);
        const ep = isRpk
          ? `/api/v1/rpk/${encodeURIComponent(it.id)}/download-policy`
          : `/api/v1/items/${encodeURIComponent(it.id)}/download-policy`;
        const { data } = await apiJson(ep, { method: "POST", body: JSON.stringify({ allowWebDownload: allow }) });
        if (data && data.ok) {
          snack(data.message || (allow ? "已允许官网公开下载" : "已禁止官网公开下载"));
        } else {
          e.target.checked = !allow;
          snack((data && data.error) || "更新失败");
        }
      });
    }

    const histDlSw = $("det-hist-dl-switch");
    if (histDlSw) {
      histDlSw.addEventListener("change", async (e) => {
        const allow = Boolean(e.target.checked);
        const { data } = await apiJson(`/api/v1/rpk/${encodeURIComponent(it.id)}/download-policy`, {
          method: "POST",
          body: JSON.stringify({ allowHistoryDownload: allow }),
        });
        if (data && data.ok) {
          it.allowHistoryDownload = allow;
          it.canDownloadHistory = Boolean(allow || it.isOwner);
          snack(data.message || (allow ? "已公开历史版本下载" : "已关闭历史版本下载"));
        } else {
          e.target.checked = !allow;
          snack((data && data.error) || "更新失败");
        }
      });
    }

    // Creator Beta Channel Controls inside Detail Modal
    if ($("det-beta-copy-btn")) {
      $("det-beta-copy-btn").addEventListener("click", () => {
        const code = ($("det-beta-code-txt") && $("det-beta-code-txt").textContent || "").trim();
        if (!code || code === "-") return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(() => snack(`已复制内测邀请码：${code}`)).catch(() => snack(`内测邀请码：${code}`));
        } else {
          snack(`内测邀请码：${code}`);
        }
      });
    }
    if ($("det-beta-regen-btn")) {
      $("det-beta-regen-btn").addEventListener("click", async () => {
        const ok = await window.ToviUiModal.confirm({ title: "重新生成内测邀请码", message: "更换后旧邀请码将失效（已加入的测试者不受影响），确认更换？", confirmText: "更换" });
        if (!ok) return;
        const r = await apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ regenerateCode: true }) });
        if (r.data && r.data.ok) {
          snack(r.data.message || "已更换内测码");
          openItemDetail(it.id);
        } else {
          snack((r.data && r.data.error) || "操作失败");
        }
      });
    }
    if ($("det-beta-wl-btn")) {
      $("det-beta-wl-btn").addEventListener("click", async () => {
        const curWl = ((it.betaInfo && it.betaInfo.whitelistTokens) || []).join(", ");
        const val = await window.ToviUiModal.prompt({
          title: "编辑内测白名单手表令牌",
          message: "白名单内的手表无需输入邀请码即可直接查看体验（多个令牌用空格或逗号分隔）：",
          label: "白名单手表令牌",
          value: curWl,
          confirmText: "保存白名单",
        });
        if (val === null) return;
        const r = await apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ whitelistTokens: val }) });
        if (r.data && r.data.ok) {
          snack("已更新内测白名单");
          openItemDetail(it.id);
        } else {
          snack((r.data && r.data.error) || "保存失败");
        }
      });
    }
    if ($("det-beta-grad-btn")) {
      $("det-beta-grad-btn").addEventListener("click", async () => {
        const ok = await window.ToviUiModal.confirm({
          title: "一键转正并公开发布",
          message: "转正后作品将立即出现在公共大厅供全体表友下载体验（原有评论、评分、反馈与版本记录全部保留），确认转正？",
          confirmText: "立即转正公开",
        });
        if (!ok) return;
        const r = await apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ graduate: true }) });
        if (r.data && r.data.ok) {
          snack(r.data.message || "已一键转正公开发布！");
          openItemDetail(it.id);
          loadCatalog();
        } else {
          snack((r.data && r.data.error) || "转正失败");
        }
      });
    }
    if ($("det-beta-enable-btn")) {
      $("det-beta-enable-btn").addEventListener("click", async () => {
        const ok = await window.ToviUiModal.confirm({
          title: "转入灰度内测通道",
          message: "开启后作品将暂时从公共大厅隐藏，仅您本人、白名单手表及凭新生成的 8 位内测码加入的测试者可见。",
          confirmText: "开启灰度内测",
        });
        if (!ok) return;
        const r = await apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ enabled: true }) });
        if (r.data && r.data.ok) {
          snack(r.data.message || "已转入灰度内测");
          openItemDetail(it.id);
          loadCatalog();
        } else {
          snack((r.data && r.data.error) || "操作失败");
        }
      });
    }

    const tdAppealBtn = $("det-td-appeal-btn");
    if (tdAppealBtn) {
      tdAppealBtn.addEventListener("click", () => {
        dlg.open = false;
        openWorkAppealDialog(it.id, "");
      });
    }
    const tdReupBtn = $("det-td-reupload-btn");
    if (tdReupBtn) {
      tdReupBtn.addEventListener("click", () => {
        dlg.open = false;
        switchView("upload");
        if (window.ToviPlayUI && window.ToviPlayUI.switchUploadTab) window.ToviPlayUI.switchUploadTab("rpk");
        snack("请上传整改后的 .rpk 包，系统将自动复用原作品编号提交管理员复审");
      });
    }

    const openHistBtn = $("det-open-rpk-history-btn");
    if (openHistBtn && rpkVersions.length) {
      openHistBtn.addEventListener("click", () => openRpkHistoryListDialog(it, isLockedDet, webDlBlocked));
    }

    const dlZipBtn = $("det-dl-zip-btn");
    if (dlZipBtn) {
      dlZipBtn.addEventListener("click", async (ev) => {
        if (isLockedDet && window.ToviCreditLegal && window.ToviCreditLegal.confirmAndPurchase) {
          ev.preventDefault();
          window.ToviCreditLegal.confirmAndPurchase(it, () => {
            openItemDetail(it.id, opts);
          });
          return;
        }
        const r = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/download`, { method: "POST" });
        if (r.data && r.data.ok && $("det-dl-cnt")) {
          $("det-dl-cnt").textContent = String(r.data.downloads || 0);
        }
      });
    }

    // Related links: dangerous-site safety confirmation + one-click copy & owner edit dialog
    bodyEl.querySelectorAll(".det-visit-danger-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const u = btn.dataset.dangerUrl || "";
        const reason = btn.dataset.dangerReason || "该外部网站存在安全风险";
        if (!u) return;
        const ok = await window.ToviUiModal.confirm({
          title: "高风险外部链接警告",
          message: `系统自动检测到目标网站存在风险：\n${reason}\n\n目标地址：${u}\n\n请勿在该网站输入手表账号、密码或向陌生人转账。确认仍要继续打开吗？`,
          confirmText: "我已知晓风险，继续打开",
          cancelText: "取消访问",
          danger: true,
        });
        if (ok) window.open(u, "_blank", "noopener,noreferrer");
      });
    });

    bodyEl.querySelectorAll(".det-copy-link-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const u = btn.dataset.copyUrl || "";
        if (!u) return;
        let ok = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(u);
            ok = true;
          }
        } catch (_) {}
        if (!ok) {
          try {
            const ta = document.createElement("textarea");
            ta.value = u;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            ok = document.execCommand("copy");
            document.body.removeChild(ta);
          } catch (_) {}
        }
        snack(ok ? "已复制相关链接到剪贴板" : `链接地址：${u}`);
        const ic = btn.querySelector(".tovi-ic");
        if (ic && ok) {
          ic.setAttribute("data-icon", "check");
          mountIcons(btn);
          setTimeout(() => {
            ic.setAttribute("data-icon", "copy");
            mountIcons(btn);
          }, 1400);
        }
      });
    });

    const editLinksBtn = $("det-edit-links-btn");
    if (editLinksBtn) {
      editLinksBtn.addEventListener("click", () => {
        const dlgLk = $("dlg-edit-links");
        if (!dlgLk) return;
        const ed = createRelatedLinksEditor("dlg-links-editor", it.relatedLinks || []);
        const cancelBtn = $("dlg-links-cancel");
        const saveBtn = $("dlg-links-save");
        if (cancelBtn) cancelBtn.onclick = () => { dlgLk.open = false; };
        if (saveBtn) {
          saveBtn.onclick = async () => {
            const res = ed ? ed.getLinks(true) : { ok: true, links: [] };
            if (!res.ok) {
              snack(res.error || "请检查相关链接格式");
              return;
            }
            saveBtn.loading = true;
            try {
              const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/links` : `/api/v1/items/${encodeURIComponent(it.id)}/links`;
              const r = await apiJson(ep, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ relatedLinks: res.links }),
              });
              if (r.data && r.data.ok) {
                dlgLk.open = false;
                snack(r.data.message || "相关链接已更新");
                openItemDetail(it.id, opts);
              } else {
                snack((r.data && r.data.error) || "保存相关链接失败");
              }
            } finally {
              saveBtn.loading = false;
            }
          };
        }
        dlgLk.open = true;
      });
    }

    const editPriceBtn = $("det-edit-price-btn");
    if (editPriceBtn) {
      editPriceBtn.addEventListener("click", async () => {
        const sum = (window.ToviCreditLegal && window.ToviCreditLegal.getSummary && window.ToviCreditLegal.getSummary()) || {};
        const maxP = Number(sum.maxPrice || 50);
        const inp = await window.ToviUiModal.prompt({
          title: "修改作品 Credit 定价",
          message: `设置新的兑换积分价格（0 表示免费上架，允许范围 0 ~ ${maxP} Credit）：`,
          label: `Credit 定价（0 ~ ${maxP}）`,
          value: String(cPriceDet),
          type: "number",
          min: 0,
          max: maxP,
          confirmText: "保存定价",
        });
        if (inp === null) return;
        const np = parseInt(String(inp).trim(), 10);
        if (isNaN(np) || np < 0 || np > maxP) {
          snack(`请输入 0 ~ ${maxP} 之间的整数`);
          return;
        }
        const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/price` : `/api/v1/items/${encodeURIComponent(it.id)}/price`;
        const r = await apiJson(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ creditPrice: np }),
        });
        if (r.data && r.data.ok) {
          snack(r.data.message || "定价已更新");
          openItemDetail(it.id, opts);
          if (state.view === "lobby") loadLobby();
        } else {
          snack((r.data && r.data.error) || "定价更新失败");
        }
      });
    }

    async function loadDetailComments() {
      const listEl = $("det-cmt-list");
      if (!listEl) return;
      const r = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/comments`);
      const cmts = (r.data && r.data.ok && Array.isArray(r.data.comments)) ? r.data.comments : [];
      if ($("det-cmt-cnt")) $("det-cmt-cnt").textContent = String(cmts.length);
      if (!cmts.length) {
        listEl.innerHTML = `<div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));padding:6px 0;">暂无评论，来发表第一条体验吧！</div>`;
        return;
      }
      const byId = {};
      cmts.forEach((c) => { if (c && c.id) byId[c.id] = c; });
      const roots = [];
      const repliesByRoot = {};
      cmts.forEach((c) => {
        if (!c) return;
        const rid = (c.rootId && byId[c.rootId]) ? c.rootId : ((c.replyToId && byId[c.replyToId]) ? c.replyToId : "");
        if (rid && rid !== c.id) {
          if (!repliesByRoot[rid]) repliesByRoot[rid] = [];
          repliesByRoot[rid].push(c);
        } else {
          roots.push(c);
        }
      });
      Object.keys(repliesByRoot).forEach((rk) => {
        repliesByRoot[rk].sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
      });
      const renderOneRow = (c, isSub, rootIdForRow) => {
        const cavInner = c.avatarUrl
          ? `<img class="det-cmt-av${isSub ? " sub" : ""}" data-cmt-tok="${escHtml(c.authorToken || "")}" src="${escHtml(c.avatarUrl)}" data-fb="${escHtml(c.avatarUrlFallback || "")}" alt="" style="cursor:pointer;" />`
          : `<div class="det-cmt-av${isSub ? " sub" : ""}" data-cmt-tok="${escHtml(c.authorToken || "")}" style="cursor:pointer;"><span class="tovi-ic" data-icon="user" data-icon-size="${isSub ? 13 : 16}"></span></div>`;
        const cav = `<div class="det-cmt-av-wrap${isSub ? " sub" : ""}">${cavInner}${c.headframeUrl ? `<img class="tovi-hf-ov" src="${escHtml(c.headframeUrl)}" alt="" />` : ""}</div>`;
        const delB = c.canDelete
          ? `<button type="button" class="det-cmt-act-btn danger det-cmt-del" data-cid="${escHtml(c.id)}">删除</button>`
          : "";
        const authBadge = c.isAuthor ? `<span class="cmt-author-badge">作者</span>` : "";
        const vBadgeCmt = renderVBadge(c.authorBadge, true);
        const lvCmt = renderLevelPill(c.authorLevel, true);
        const showMention = c.replyToAuthor && (!isSub || (c.replyToId && c.replyToId !== rootIdForRow));
        const replyTag = showMention ? `<span class="cmt-reply-tag">回复 @${escHtml(c.replyToAuthor)}</span>` : "";
        const cmtImgs = Array.isArray(c.images) ? c.images.filter((u) => typeof u === "string" && u) : [];
        const cmtImgsHtml = cmtImgs.length
          ? `<div class="det-cmt-imgs">${cmtImgs.map((u, idx) => `<img class="det-cmt-img-thumb" src="${escHtml(u)}" data-cmt-imgs='${escHtml(JSON.stringify(cmtImgs))}' data-iidx="${idx}" loading="lazy" alt="评论配图" />`).join("")}</div>`
          : "";
        return `
          <div class="${isSub ? "det-cmt-sub-item" : "det-cmt-item"}">
            ${cav}
            <div style="flex:1;min-width:0;">
              <div class="det-cmt-head-row">
                <span class="det-cmt-author" data-cmt-tok="${escHtml(c.authorToken || "")}"><span class="tovi-name-ellipsis">${escHtml(c.author || "表友")}</span>${lvCmt}${vBadgeCmt}${authBadge}</span>
                <span class="det-cmt-time">${escHtml(c.createdAtText || "")}</span>
              </div>
              <div class="det-cmt-body">${replyTag}${escHtml(c.text || "")}</div>
              ${cmtImgsHtml}
              <div class="det-cmt-ops">
                <button type="button" class="det-cmt-act-btn det-cmt-reply" data-cid="${escHtml(c.id)}" data-cauthor="${escHtml(c.author || "表友")}" data-ctok="${escHtml(c.authorToken || "")}">回复</button>
                ${delB}
              </div>
            </div>
          </div>
        `;
      };
      listEl.innerHTML = roots.map((root) => {
        const subs = repliesByRoot[root.id] || [];
        let subHtml = "";
        if (subs.length) {
          const needFold = subs.length > 2;
          const toggleBtn = needFold
            ? `<button type="button" class="det-cmt-fold-btn" data-thread-id="${escHtml(root.id)}" data-expanded="0">加载更多评论 (${subs.length - 2})</button>`
            : "";
          subHtml = `
            <div class="det-cmt-replies-box" data-replies-box="${escHtml(root.id)}">
              <div class="det-cmt-replies-list${needFold ? " folded" : ""}">${subs.map((s) => renderOneRow(s, true, root.id)).join("")}</div>
              ${toggleBtn}
            </div>`;
        }
        return `<div class="det-cmt-thread">${renderOneRow(root, false, root.id)}${subHtml}</div>`;
      }).join("");
      mountIcons(listEl);
      listEl.querySelectorAll(".det-cmt-fold-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const box = listEl.querySelector(`[data-replies-box="${btn.dataset.threadId}"]`);
          const listNode = box && box.querySelector(".det-cmt-replies-list");
          if (!listNode) return;
          const exp = btn.dataset.expanded === "1";
          btn.dataset.expanded = exp ? "0" : "1";
          listNode.classList.toggle("folded", exp);
          const total = listNode.children.length;
          btn.textContent = exp ? `加载更多评论 (${Math.max(1, total - 2)})` : `收起回复`;
        });
      });
      listEl.querySelectorAll("[data-cmt-tok]").forEach((el) => {
        el.addEventListener("click", () => {
          const ct = el.dataset.cmtTok;
          if (!ct) return;
          dlg.open = false;
          openAuthorProfile(ct);
        });
      });
      listEl.querySelectorAll(".det-cmt-reply").forEach((btn) => {
        btn.addEventListener("click", () => {
          setReplyTarget({
            id: btn.dataset.cid || "",
            author: btn.dataset.cauthor || "表友",
            token: btn.dataset.ctok || ""
          });
        });
      });
      listEl.querySelectorAll(".det-cmt-img-thumb").forEach((imgEl) => {
        imgEl.addEventListener("click", () => {
          try {
            const arr = JSON.parse(imgEl.dataset.cmtImgs || "[]");
            if (arr.length && window.ToviPlayUI && window.ToviPlayUI.openLightbox) {
              window.ToviPlayUI.openLightbox(arr, Number(imgEl.dataset.iidx || 0));
            }
          } catch (_) {}
        });
      });
      listEl.querySelectorAll(".det-cmt-del").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cid = btn.dataset.cid;
          const dr = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/comments/${encodeURIComponent(cid)}`, { method: "DELETE" });
          if (dr.data && dr.data.ok) {
            snack("评论已删除");
            loadDetailComments();
          }
        });
      });
    }

    let pendingCmtImgs = [];
    const renderPendingCmtImgs = () => {
      const box = $("det-cmt-img-pending");
      if (!box) return;
      box.classList.toggle("hidden", !pendingCmtImgs.length);
      box.innerHTML = pendingCmtImgs.map((u, idx) => `<div class="det-cmt-img-chip"><img src="${escHtml(u)}" alt="" /><button type="button" data-rm="${idx}">×</button></div>`).join("");
      box.querySelectorAll("button[data-rm]").forEach((b) => {
        b.onclick = () => { pendingCmtImgs.splice(Number(b.dataset.rm), 1); renderPendingCmtImgs(); };
      });
    };
    if ($("det-cmt-img-btn") && $("det-cmt-img-file")) {
      $("det-cmt-img-btn").addEventListener("click", () => {
        if (pendingCmtImgs.length >= 3) { snack("单条评论最多附带 3 张图片"); return; }
        $("det-cmt-img-file").value = "";
        $("det-cmt-img-file").click();
      });
      $("det-cmt-img-file").addEventListener("change", async () => {
        const files = Array.from($("det-cmt-img-file").files || []);
        for (const f of files) {
          if (pendingCmtImgs.length >= 3) break;
          snack("正在上传并进行 AI 视觉安全审核...");
          const fd = new FormData();
          fd.append("file", f);
          const ur = await apiJson("/api/v1/comments/image", { method: "POST", body: fd });
          if (ur.data && ur.data.ok && ur.data.url) {
            pendingCmtImgs.push(ur.data.url);
            renderPendingCmtImgs();
          } else {
            snack((ur.data && ur.data.error) || "图片上传失败");
          }
        }
      });
    }

    const sendComment = async () => {
      const btn = $("det-cmt-send");
      const inp = $("det-cmt-input");
      const txt = (inp.value || "").trim();
      if (!txt && !pendingCmtImgs.length) {
        snack("请输入评论内容或添加图片");
        return;
      }
      if (btn.loading) return;
      btn.loading = true;
      try {
        const payload = { text: txt, images: pendingCmtImgs.slice(0, 3) };
        if (replyState) {
          payload.replyToId = replyState.id || "";
          payload.replyToAuthor = replyState.author || "";
          payload.replyToToken = replyState.token || "";
        }
        const r = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/comments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (r.data && r.data.ok) {
          inp.value = "";
          pendingCmtImgs = [];
          renderPendingCmtImgs();
          setReplyTarget(null);
          snack("评论发布成功");
          loadDetailComments();
        } else {
          snack(r.data && r.data.error ? r.data.error : "发表评论失败");
          if (r.data && (r.data.blocked || r.data.muted)) {
            loadNotifications();
            loadProfile();
          }
        }
      } finally {
        btn.loading = false;
      }
    };
    $("det-cmt-send").addEventListener("click", sendComment);
    if ($("det-cmt-emoji-btn") && $("det-cmt-input")) {
      $("det-cmt-emoji-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.ToviEmoji) window.ToviEmoji.openPicker($("det-cmt-emoji-btn"), $("det-cmt-input"));
      });
    }
    if ($("det-cmt-input")) {
      $("det-cmt-input").addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendComment();
        }
      });
    }
    loadDetailComments();

    $("det-fav-btn").addEventListener("click", async () => {
      if (!state.activeToken) {
        snack("请先绑定手表");
        return;
      }
      const btn = $("det-fav-btn");
      if (btn.loading) return;
      btn.loading = true;
      try {
        const want = !state.favorites.includes(it.id);
        const r = await apiJson(`/api/v1/watch/${encodeURIComponent(state.activeToken)}/favorites`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: it.id, active: want })
        });
        if (r.data && r.data.ok) {
          state.favorites = r.data.favorites || [];
          btn.setAttribute("variant", want ? "tonal" : "outlined");
          $("det-fav-txt").textContent = want ? "已收藏" : "收藏";
          const ic = btn.querySelector("[data-icon]");
          if (ic) {
            ic.setAttribute("data-icon", want ? "star_filled" : "star");
            mountIcons(btn);
          }
          renderLobbyCats();
          if (state.view === "lobby") {
            if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
            else if (state.lobbyCat === "fav") loadLobby();
          }
          snack(want ? "已加入收藏夹" : "已移除收藏");
        } else {
          snack((r.data && r.data.error) || "收藏操作失败");
        }
      } finally {
        btn.loading = false;
      }
    });

    const renderFeedbackSummary = (sum) => {
      const s = sum || {};
      const totEl = $("det-fb-totals");
      if (totEl) totEl.textContent = `可用 ${Number(s.okCount || 0)} · 异常 ${Number(s.failCount || 0)}`;
      const modBox = $("det-fb-models");
      if (modBox) {
        const arr = s.byModel || [];
        modBox.innerHTML = arr.length
          ? arr.map((m) => `<span class="diag-cap-chip ${m.fail > m.ok ? "no" : "ok"}">${escHtml(m.model)}: ${m.ok}可用 / ${m.fail}异常</span>`).join("")
          : `<span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">暂无分机型实测记录，欢迎提交首条实测！</span>`;
      }
      if ($("det-fb-ok-btn")) $("det-fb-ok-btn").setAttribute("variant", s.myVote && s.myVote.status === "ok" ? "filled" : "tonal");
      if ($("det-fb-fail-btn")) $("det-fb-fail-btn").setAttribute("variant", s.myVote && s.myVote.status === "fail" ? "filled" : "outlined");
    };
    renderFeedbackSummary(cs);
    const submitFeedbackVote = async (status, reason, note) => {
      const awFb = getActiveWatch();
      const imEl = $("det-fb-method");
      const { data } = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reason: reason || "",
          note: note || "",
          model: awFb ? (awFb.model || "") : "",
          firmware: awFb ? (awFb.firmware || "") : "",
          installMethod: imEl ? (imEl.value || "3") : ""
        })
      });
      if (data && data.ok && data.summary) {
        renderFeedbackSummary(data.summary);
        if ($("det-fb-fail-form")) $("det-fb-fail-form").classList.add("hidden");
        snack(status === "ok" ? "感谢反馈！已标记本机实测可用" : "已记录异常反馈，将提示其他用户注意");
        if (state.view === "lobby") {
          if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
          else loadLobby();
        }
      } else {
        snack((data && data.error) || "提交反馈失败");
      }
    };
    if ($("det-fb-ok-btn")) {
      $("det-fb-ok-btn").addEventListener("click", () => submitFeedbackVote("ok"));
    }
    if ($("det-fb-fail-btn")) {
      $("det-fb-fail-btn").addEventListener("click", () => {
        if ($("det-fb-fail-form")) $("det-fb-fail-form").classList.toggle("hidden");
      });
    }
    if ($("det-fb-reason-seg")) {
      $("det-fb-reason-seg").querySelectorAll(".reason-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
          $("det-fb-reason-seg").dataset.val = pill.dataset.rsn || "black_screen";
          $("det-fb-reason-seg").querySelectorAll(".reason-pill").forEach((p2) => p2.classList.toggle("active", p2 === pill));
        });
      });
    }
    if ($("det-fb-fail-submit")) {
      $("det-fb-fail-submit").addEventListener("click", () => {
        const rsn = ($("det-fb-reason-seg") && $("det-fb-reason-seg").dataset.val) || "black_screen";
        const nt = ($("det-fb-note") && $("det-fb-note").value) || "";
        submitFeedbackVote("fail", rsn, nt);
      });
    }

    bodyEl.querySelectorAll(".det-part-card").forEach((el) => {
      el.addEventListener("click", () => {
        const pid = el.dataset.partId;
        if (pid) openItemDetail(pid);
      });
    });
    if ($("det-remix-origin")) {
      $("det-remix-origin").addEventListener("click", () => openItemDetail(it.remixedFromId));
    }

    const fontTxtEl = $("det-font-text");
    const fontImgEl = $("det-font-img");
    if (fontTxtEl && fontImgEl) {
      let ftTimer = null;
      const updateFontPrev = (val) => {
        const clean = String(val || "Tovi 12:30").trim() || "Tovi 12:30";
        fontImgEl.src = `/api/v1/font/preview?id=${encodeURIComponent(it.id)}&text=${encodeURIComponent(clean)}&t=${Date.now()}`;
      };
      fontTxtEl.addEventListener("input", (e) => {
        clearTimeout(ftTimer);
        ftTimer = setTimeout(() => updateFontPrev(e.target.value), 320);
      });
      bodyEl.querySelectorAll(".det-font-preset").forEach((b) => {
        b.addEventListener("click", () => {
          fontTxtEl.value = b.dataset.ftxt || "Tovi 12:30";
          updateFontPrev(fontTxtEl.value);
        });
      });
    }

    const loadIntoStudio = async (asEdit) => {
      if (!state.studio) return;
      const r = await apiJson(`/api/v1/studio/project/${encodeURIComponent(it.id)}`);
      if (r.data && r.data.ok && r.data.project) {
        await state.studio.loadProject(r.data.kind || "dial", r.data.project, {
          editItemId: asEdit ? it.id : "",
          remixedFromId: asEdit ? (it.remixedFromId || "") : it.id,
          remixedFromAuthor: asEdit ? (it.remixedFromAuthor || "") : (it.author || "原作者"),
          name: asEdit ? it.name : ((it.name || "作品") + " 复刻"),
          tags: it.tags || []
        });
        dlg.open = false;
        switchView("diy");
        snack(asEdit ? "已载入原作工程，保存后将原地更新" : "已载入工程，开始复刻二创！");
      } else if (it.layout && state.diyStudio) {
        state.studio.loadProject("dial", it.layout, {
          editItemId: asEdit ? it.id : "",
          remixedFromId: asEdit ? "" : it.id,
          remixedFromAuthor: it.author || "原作者",
          name: asEdit ? it.name : ((it.name || "DIY") + " 复刻"),
          tags: it.tags || []
        });
        dlg.open = false;
        switchView("diy");
      } else {
        snack((r.data && r.data.error) || "未找到工程数据");
      }
    };
    if ($("det-edit-btn")) $("det-edit-btn").addEventListener("click", () => loadIntoStudio(true));
    if ($("det-fork-btn")) $("det-fork-btn").addEventListener("click", () => loadIntoStudio(false));
    if ($("det-remix-switch")) {
      $("det-remix-switch").addEventListener("change", async (e) => {
        const { data } = await apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/remix-policy`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ allowRemix: Boolean(e.target.checked) })
        });
        if (data && data.ok) {
          snack(data.allowRemix ? "已允许社区复刻该作品" : "已禁止后续复刻此作品");
        } else {
          snack((data && data.error) || "设置失败");
        }
      });
    }

    $("det-push-btn").addEventListener("click", async () => {
      if (isLockedDet && window.ToviCreditLegal && window.ToviCreditLegal.confirmAndPurchase) {
        window.ToviCreditLegal.confirmAndPurchase(it, () => {
          openItemDetail(it.id, opts);
        });
        return;
      }
      const btn = $("det-push-btn");
      const targets = Array.from(document.querySelectorAll(".det-push-chk"))
        .filter((el) => el.checked)
        .map((el) => el.value);
      if (!targets.length) {
        snack("请先勾选至少一台手表");
        return;
      }
      if (btn.loading) return;
      btn.loading = true;
      try {
        const res = await apiJson("/api/v1/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: it.id, targetTokens: targets })
        });
        if (res.data && res.data.ok) {
          snack(isRpk
            ? ("已推送到 " + targets.length + " 台手表，可在手表端选择 4 种方式安装！")
            : ("已推送到 " + targets.length + " 台手表，手表端「推送」分类立即可下！"));
          if (state.view === "settings" && state.settingsSection === "watches") renderWatchesView();
        } else {
          snack(res.data && res.data.error ? res.data.error : "推送失败");
        }
      } finally {
        btn.loading = false;
      }
    });

    const delBtn = $("det-del-btn");
    if (delBtn) {
      delBtn.addEventListener("click", () => {
        dlg.open = false;
        const delUrl = isRpk
          ? ("/api/v1/rpk/" + encodeURIComponent(it.id))
          : ("/api/v1/uploads/" + encodeURIComponent(it.id));
        confirmAction("下架作品", `确定下架并移除「${it.name}」吗？下架后公共大厅与手表推送箱中均会移除。`, async () => {
          const r = await apiJson(delUrl, { method: "DELETE" });
          if (r.data && r.data.ok) {
            snack("已下架作品");
            await loadMeta();
            if (state.view === "lobby") {
              if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
              else loadLobby();
            }
            if (state.view === "my" && typeof loadAuthorView === "function") loadAuthorView("my", state.activeToken);
            if (state.view === "settings" && state.settingsSection === "watches") renderWatchesView();
          } else {
            snack(r.data && r.data.error ? r.data.error : "下架失败");
          }
        });
      });
    }

    const unpushBtn = $("det-unpush-btn");
    if (unpushBtn) {
      unpushBtn.addEventListener("click", async () => {
        const r = await apiJson(`/api/v1/watch/${encodeURIComponent(opts.inboxToken)}/inbox/${encodeURIComponent(it.id)}`, { method: "DELETE" });
        if (r.data && r.data.ok) {
          dlg.open = false;
          snack("已从推送箱移除");
          renderWatchesView();
        }
      });
    }

    dlg.open = true;
  }

  function renderWatchChecklists() {
    ["up-watch-checks", "diy-watch-checks"].forEach((boxId) => {
      const box = $(boxId);
      if (!box) return;
      box.innerHTML = "";
      state.watches.forEach((w) => {
        const chk = document.createElement("mdui-checkbox");
        chk.value = w.token;
        if (w.token === state.activeToken) chk.setAttribute("checked", "");
        chk.textContent = `${w.alias} (${formatTok(w.token)} · ${w.model || "W317"})`;
        box.appendChild(chk);
      });
    });
  }

  function getCheckedWatchTokens(boxId) {
    return Array.from($(boxId).querySelectorAll("mdui-checkbox"))
      .filter((el) => el.checked)
      .map((el) => el.value);
  }

  function setUpHint() {
    $("up-hint-text").textContent = KIND_HINTS[state.upKind] || "";
    const acceptMap = {
      font: ".ttf,.otf,.zip",
      dial: ".zip",
      icon: ".zip",
      headframe: ".png,.zip",
      wallpaper: "image/*",
      personal_bg: "image/*"
    };
    $("up-file-raw").setAttribute("accept", acceptMap[state.upKind] || "*");
  }

  async function inspectUploadFile(file) {
    const box = $("up-inspect-box");
    const chkEl = $("up-inspect-checks");
    const sprEl = $("up-inspect-sprites");
    if (!box || !file) return;
    if (!["font", "dial", "icon", "headframe", "wallpaper", "personal_bg"].includes(state.upKind)) {
      box.classList.add("hidden");
      return;
    }
    const seq = ++state.inspectSeq;
    box.classList.remove("hidden");
    chkEl.innerHTML = `<div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">正在解析包内切片与规格...</div>`;
    sprEl.innerHTML = "";
    const fd = new FormData();
    fd.append("kind", state.upKind);
    fd.append("file", file);
    try {
      const r = await fetch("/api/v1/upload/inspect", { method: "POST", body: fd });
      if (seq !== state.inspectSeq) return;
      if (r.status === 413) {
        chkEl.innerHTML = `<div class="check-row"><span class="check-bad" data-icon="error" data-icon-size="16"></span><div style="font-size:12px;">文件体积超过上传限制（最大 18MB）</div></div>`;
        mountIcons(chkEl);
        return;
      }
      const data = await r.json().catch(() => ({ ok: false, error: "响应解析失败" }));
      if (seq !== state.inspectSeq) return;
      const checks = data.checks || (data.error ? [{ name: "预检结果", ok: false, detail: data.error }] : []);
      chkEl.innerHTML = checks.map((c) => `
        <div class="check-row">
          <span class="${c.ok ? "check-ok" : "check-bad"}" data-icon="${c.ok ? "check" : "error"}" data-icon-size="16"></span>
          <div style="font-size:12px;"><b>${escHtml(c.name)}</b>：${escHtml(c.detail)}</div>
        </div>
      `).join("");
      mountIcons(chkEl);
      const sprites = data.sprites || [];
      let sprHtml = "";
      if (data.specimenDataUrl) {
        sprHtml += `
          <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:12px;font-weight:600;color:rgb(var(--mdui-color-on-surface-variant));">字体真机混排样张预览</div>
            <img src="${escHtml(data.specimenDataUrl)}" style="width:100%;max-width:340px;border-radius:12px;border:1px solid rgba(var(--mdui-color-outline-variant),0.4);" alt="字体试写" />
          </div>
        `;
      }
      sprHtml += sprites.map((s) => `
        <div class="sprite-chip">
          <img src="${escHtml(s.dataUrl)}" alt="${escHtml(s.name)}" />
          <span>${escHtml(s.name)} (${s.w}×${s.h})</span>
        </div>
      `).join("");
      sprEl.innerHTML = sprHtml;
    } catch (e) {
      if (seq === state.inspectSeq) box.classList.add("hidden");
    }
  }

  function handleSelectedUploadFile(file) {
    if (!file) return;
    state.upFile = file;
    $("up-dz-title").textContent = file.name;
    $("up-dz-sub").textContent = `${Math.max(1, Math.round(file.size / 1024))} KB · 点击或拖拽可替换`;
    if (!$("up-name").value.trim()) {
      $("up-name").value = file.name.replace(/\.[^.]+$/, "").slice(0, 24);
    }
    const prev = $("up-dz-preview");
    const icon = $("up-dz-icon");
    if (file.type && file.type.startsWith("image/")) {
      const r = new FileReader();
      r.onload = (ev) => {
        prev.src = ev.target.result;
        prev.classList.remove("hidden");
        icon.classList.add("hidden");
      };
      r.readAsDataURL(file);
    } else {
      prev.classList.add("hidden");
      icon.classList.remove("hidden");
      icon.setAttribute("data-icon", state.upKind === "font" ? "text" : "upload_file");
      mountIcons(icon.parentElement);
    }
    inspectUploadFile(file);
  }

  function submitUpload() {
    if (!state.upFile) {
      snack("请先点击或拖拽选择一个资源文件");
      return;
    }
    const name = ($("up-name").value || "").trim();
    if (!name) {
      snack("请填写作品名称");
      return;
    }
    const vis = $("up-vis").value || "private";
    const targets = getCheckedWatchTokens("up-watch-checks");
    if (vis === "private" && !targets.length) {
      snack("私有推送请至少勾选一台绑定手表");
      return;
    }
    const fd = new FormData();
    const termsChk = $("up-terms-check");
    const termsOk = (termsChk && termsChk.checked) || (window.ToviPlayUI && window.ToviPlayUI.isTermsAccepted && window.ToviPlayUI.isTermsAccepted());
    if (!termsOk) {
      snack("上传作品前请先阅读并勾选同意《Tovi Play 主题与应用上传分发管理办法》");
      return;
    }
    fd.append("termsAccepted", "1");
    fd.append("kind", state.upKind);
    fd.append("name", name);
    const upAuthEl = $("up-author");
    const authorVal = (upAuthEl && upAuthEl.value ? upAuthEl.value.trim() : "") || (state.profile && state.profile.nickname ? state.profile.nickname : "");
    if (authorVal) fd.append("author", authorVal);
    fd.append("desc", ($("up-desc").value || "").trim());
    fd.append("visibility", vis);
    fd.append("ownerToken", state.activeToken);
    fd.append("targetTokens", JSON.stringify(targets));
    const upCreditEl = $("up-credit-price");
    fd.append("creditPrice", String(Math.max(0, parseInt((upCreditEl && upCreditEl.value) || "0", 10) || 0)));
    const upAllowWd = $("up-allow-web-dl");
    fd.append("allowWebDownload", (upAllowWd && upAllowWd.checked === false) ? "0" : "1");
    const upBetaSw = $("up-beta-enable");
    if (upBetaSw && upBetaSw.checked) {
      fd.append("isBeta", "1");
      const wl = ($("up-beta-whitelist") && $("up-beta-whitelist").value || "").trim();
      if (wl) fd.append("betaWhitelist", wl);
    }
    if (upLinksEditor) {
      const lkRes = upLinksEditor.getLinks(true);
      if (!lkRes.ok) {
        snack(lkRes.error || "请检查相关链接格式");
        return;
      }
      if (lkRes.links.length) fd.append("relatedLinks", JSON.stringify(lkRes.links));
    }
    fd.append("file", state.upFile);

    const prog = $("up-progress");
    const btn = $("up-submit-btn");
    prog.classList.remove("hidden");
    prog.value = 10;
    btn.loading = true;
    btn.disabled = true;

    function sendUploadXhr(targetUrl, allowRelayFallback) {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", targetUrl, true);
      xhr.timeout = 100000;
      if (state.activeToken) xhr.setRequestHeader("X-Watch-Token", state.activeToken);
      const awUp = getActiveWatch();
      if (awUp && awUp.sessionToken) xhr.setRequestHeader("X-Web-Session", awUp.sessionToken);
      if (window.ToviI18n && typeof window.ToviI18n.getRequestLang === "function") {
        const rlUp = window.ToviI18n.getRequestLang();
        if (rlUp) xhr.setRequestHeader("X-Tovi-Lang", rlUp);
      }
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          prog.value = Math.min(82, Math.round((e.loaded / e.total) * 80));
        }
      };
      xhr.onload = async () => {
        if (allowRelayFallback && (xhr.status === 502 || xhr.status === 503) && window.__TOVI_API_RELAY__) {
          sendUploadXhr(String(window.__TOVI_API_RELAY__).replace(/\/+$/, "") + "/v1/upload", false);
          return;
        }
        prog.value = 100;
        btn.loading = false;
        btn.disabled = false;
        let resp = {};
        try { resp = JSON.parse(xhr.responseText); } catch (e) {}
        const checksBox = $("up-checks-panel");
        const checksList = $("up-checks-list");
        checksBox.classList.remove("hidden");
        const checks = resp.checks || [];
        checksList.innerHTML = checks.map((c) => `
          <div class="check-row">
            <span class="${c.ok ? "check-ok" : "check-bad"}" data-icon="${c.ok ? "check" : "error"}" data-icon-size="18"></span>
            <div><b>${escHtml(c.name)}</b>：${escHtml(c.detail)}</div>
          </div>
        `).join("");
        mountIcons(checksList);

        if (xhr.status >= 200 && xhr.status < 300 && resp.ok) {
          if (resp.betaInfo && resp.betaInfo.inviteCode) {
            snack(`已发布至灰度内测通道！邀请码：${resp.betaInfo.inviteCode}`);
          } else {
            snack("固件校验通过并上传成功！");
          }
          if (upLinksEditor) upLinksEditor.setLinks([]);
          await loadMeta();
          if (resp.item) openItemDetail(resp.item.id);
        } else if (xhr.status === 413) {
          snack("上传文件超过服务端 20MB 体积限制");
        } else if (xhr.status === 401 && resp.requireAuth && state.activeToken) {
          snack(resp.error || "安全会话已失效，请重新验证");
          bindToken(state.activeToken);
        } else {
          snack(resp.error || "固件校验未通过，请查看下方详细报告");
        }
      };
      xhr.ontimeout = () => {
        btn.loading = false;
        btn.disabled = false;
        prog.value = 0;
        snack("上传超时（超过 100 秒），请检查网络或文件大小后重试");
      };
      xhr.onabort = () => {
        btn.loading = false;
        btn.disabled = false;
      };
      xhr.onerror = () => {
        const netSt = (typeof window.__TOVI_NET_STATUS__ === "function") ? window.__TOVI_NET_STATUS__() : null;
        if (allowRelayFallback && window.__TOVI_API_RELAY__ && !(netSt && netSt.relayPaused)) {
          snack("直连线路波动，正在自动切换加速中继重传…");
          sendUploadXhr(String(window.__TOVI_API_RELAY__).replace(/\/+$/, "") + "/v1/upload", false);
          return;
        }
        btn.loading = false;
        btn.disabled = false;
        snack("网络上传异常，请重试");
      };
      xhr.send(fd);
    }
    sendUploadXhr("/api/v1/upload", true);
  }

  async function submitDiyLayoutPayload(diyPayload) {
    const btn = $("diy-create-btn");
    const vis = $("diy-vis").value || "private";
    const targets = getCheckedWatchTokens("diy-watch-checks");
    if (vis === "private" && !targets.length) {
      snack("请勾选至少一台要接收表盘的手表");
      return;
    }
    const hasWidgets = diyPayload.layout && diyPayload.layout.widgets && diyPayload.layout.widgets.length;
    const isRawMode = diyPayload.layout && diyPayload.layout.rawMode && diyPayload.layout.rawDialConf;
    if (!hasWidgets && !isRawMode) {
      snack("画布还没有任何控件，请先从左侧添加时间、指针等控件或使用 Raw DialConf");
      return;
    }
    btn.loading = true;
    btn.disabled = true;
    try {
      const valRes = await apiJson("/api/v1/diy/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: diyPayload.name, layout: diyPayload.layout })
      });
      if (valRes.data && valRes.data.ok === false) {
        const errMsg = (valRes.data.errors && valRes.data.errors[0]) ? `${valRes.data.errors[0].field}: ${valRes.data.errors[0].message}` : (valRes.data.error || "表盘固件校验未通过");
        snack(errMsg);
        return;
      }
      const rawTags = ($("diy-tags") && $("diy-tags").value) || "";
      const tags = rawTags.split(/[,，\s]+/).map((t) => t.trim().slice(0, 16)).filter(Boolean).slice(0, 5);
      const allowRemix = $("diy-allow-remix") ? ($("diy-allow-remix").checked !== false) : true;
      const allowWebDownload = $("diy-allow-web-dl") ? ($("diy-allow-web-dl").checked !== false) : true;
      const payload = {
        kind: "dial",
        name: diyPayload.name,
        author: (state.profile && state.profile.hasCustomNickname && state.profile.nickname) ? state.profile.nickname : "",
        spec: diyPayload.layout,
        layout: diyPayload.layout,
        visibility: vis,
        tags,
        allowRemix,
        allowWebDownload,
        editItemId: (state.studio && state.studio.editItemId) || "",
        remixedFromId: (state.studio && state.studio.remixedFromId) || "",
        remixedFromAuthor: (state.studio && state.studio.remixedFromAuthor) || "",
        ownerToken: state.activeToken,
        targetTokens: targets
      };
      const { data } = await apiJson("/api/v1/studio/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (data && data.ok && data.item) {
        const codeStr = data.code || data.item.diyCode || data.item.resKey || "";
        snack("自由表盘已 4x 超采样编译" + (codeStr ? "（口令 " + codeStr + "）" : "") + "并完成推送！");
        if (state.studio) state.studio.clearLineage();
        await loadMeta();
        openItemDetail(data.item.id);
      } else {
        snack(data && data.error ? data.error : "生成失败");
      }
    } catch (_) {
      snack("网络异常，生成表盘失败，请重试");
    } finally {
      btn.loading = false;
      btn.disabled = false;
    }
  }

  async function renderWatchesView() {
    await refreshAllBoundWatches();
    const box = $("watches-list");
    box.innerHTML = "";
    state.watches.forEach((w) => {
      const card = document.createElement("div");
      card.className = "watch-card" + (w.token === state.activeToken ? " active" : "");
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:17px;font-weight:700;">${escHtml(w.alias)}</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin:2px 0 8px;">型号 ${escHtml(w.model)} · 固件 ${escHtml(w.firmware || "未知")}</div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="watch-token-chip">${formatTok(w.token)}</span>
              <span style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">绑定码扫码请以手表端 1 分钟动态二维码为准</span>
            </div>
          </div>
        </div>
        <div class="watch-card-acts">
          <mdui-button class="wc-act" variant="${w.token === state.activeToken ? "filled" : "tonal"}" size="small">${w.token === state.activeToken ? "当前主手表" : "设为当前"}</mdui-button>
          <mdui-button class="wc-ren" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="edit"></span>改名</mdui-button>
          <mdui-button class="wc-del" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="close"></span>解绑</mdui-button>
        </div>
      `;
      card.querySelector(".wc-act").addEventListener("click", async () => {
        state.activeToken = w.token;
        state._prefsApplied = false;
        if (state.studio) state.studio.clearLineage();
        saveWatchState();
        syncShellVisibility();
        await Promise.all([loadFavorites(), loadProfile(), loadNotifications(), loadMeta()]);
        if (state.studio) {
          state.studio.renderWatchChecklists();
          state.studio.refreshDraftCount();
        }
        renderWatchesView();
      });
      card.querySelector(".wc-ren").addEventListener("click", () => {
        state.renameTargetToken = w.token;
        $("dlg-rename-input").value = w.alias;
        $("dlg-rename").open = true;
      });
      card.querySelector(".wc-del").addEventListener("click", () => {
        confirmAction("解除绑定并退出", `确定从网页移除手表「${w.alias}」并注销登录状态吗？下次绑定若已启用邮箱或 2FA 需重新验证。`, async () => {
          await logoutWatch(w.token, true);
          snack("已解绑并注销网页会话");
        });
      });
      box.appendChild(card);
    });
    mountIcons(box);

    const aw = getActiveWatch();
    if (!aw) return;
    loadWatchDiagPanel(aw.token);
    $("inbox-sub").textContent = `当前手表「${aw.alias} (${formatTok(aw.token)})」的私有推送收件箱`;
    const inboxGrid = $("inbox-grid");
    const rInbox = await apiJson(`/api/v1/watch/${encodeURIComponent(aw.token)}/inbox?page=1&pageSize=30`);
    inboxGrid.innerHTML = "";
    const ibItems = (rInbox.data && rInbox.data.items) || [];
    if (!ibItems.length) {
      inboxGrid.innerHTML = `<div style="grid-column:1/-1;padding:24px;color:rgb(var(--mdui-color-on-surface-variant));">推送箱暂无资源，可去「大厅」「上传校验」或「GUI表盘」推送</div>`;
    } else {
      ibItems.forEach((it) => inboxGrid.appendChild(createResourceCard(it, { inInbox: true, inboxToken: aw.token })));
    }

    const mineGrid = $("mine-grid");
    const [rMine, rRpkMine] = await Promise.all([
      apiJson(`/api/v1/uploads/mine?token=${encodeURIComponent(aw.token)}`),
      apiJson(`/api/v1/rpk/mine`),
    ]);
    mineGrid.innerHTML = "";
    const mItems = (rMine.data && rMine.data.items) || [];
    const tdThemes = (rMine.data && rMine.data.takedown) || [];
    const tdRpks = (rRpkMine.data && rRpkMine.data.takedown) || [];
    const allTakedowns = [
      ...tdRpks.map((x) => Object.assign({ _isRpk: true }, x)),
      ...tdThemes.map((x) => Object.assign({ _isRpk: false }, x)),
    ];
    if (allTakedowns.length) {
      const tdWrap = document.createElement("div");
      tdWrap.style.cssText = "grid-column:1/-1;display:flex;flex-direction:column;gap:10px;margin-bottom:8px;";
      tdWrap.innerHTML = `
        <div style="font-size:13.5px;font-weight:700;color:#B91C1C;">已被管理员下架的作品（${allTakedowns.length}）· 仅您本人可见，支持查看原因、发起申诉或整改重提</div>
        ${allTakedowns.map((td) => `
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:rgba(220,38,38,.06);border:1px solid rgba(220,38,38,.24);">
            <img src="${escHtml(td.iconUrl || td.previewUrl || "/assets/logo_128.png")}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;flex-shrink:0;" alt="" />
            <div style="flex:1;min-width:180px;">
              <div style="font-weight:700;font-size:14px;">${escHtml(td.name || td.id)} <span style="font-size:11px;padding:2px 7px;border-radius:999px;background:#DC2626;color:#fff;margin-left:4px;">已下架</span> <span style="font-size:11px;opacity:.75;">${td._isRpk ? "RPK" : "主题"}</span></div>
              <div style="font-size:12px;color:#B91C1C;margin-top:3px;">下架理由：${escHtml(td.takedownReason || "经平台审核下架")}</div>
              <div style="font-size:11.5px;opacity:.7;margin-top:2px;">ID: ${escHtml(td.id)}${td.packageName ? ` · 包名: ${escHtml(td.packageName)}` : ""}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${td._isRpk ? `<mdui-button variant="outlined" size="small" data-td-open="${escHtml(td.id)}">查看详情</mdui-button>` : ""}
              <mdui-button variant="tonal" size="small" data-td-appeal="${escHtml(td.id)}">发起申诉</mdui-button>
              ${td._isRpk ? `<mdui-button variant="filled" size="small" data-td-reup="${escHtml(td.id)}">整改重提审核</mdui-button>` : ""}
            </div>
          </div>
        `).join("")}
      `;
      tdWrap.querySelectorAll("[data-td-open]").forEach((b) => { b.onclick = () => openItemDetail(b.dataset.tdOpen); });
      tdWrap.querySelectorAll("[data-td-appeal]").forEach((b) => { b.onclick = () => openWorkAppealDialog(b.dataset.tdAppeal, ""); });
      tdWrap.querySelectorAll("[data-td-reup]").forEach((b) => {
        b.onclick = () => {
          switchView("upload");
          if (window.ToviPlayUI && window.ToviPlayUI.switchUploadTab) window.ToviPlayUI.switchUploadTab("rpk");
          snack("请上传整改后的同包名 .rpk 包，系统将自动复用原作品记录进入审核队列");
        };
      });
      mineGrid.appendChild(tdWrap);
    }
    if (!mItems.length && !allTakedowns.length) {
      mineGrid.innerHTML = `<div style="grid-column:1/-1;padding:24px;color:rgb(var(--mdui-color-on-surface-variant));">当前手表还未上传过自定义作品</div>`;
    } else {
      mItems.forEach((it) => mineGrid.appendChild(createResourceCard(it, { inMine: true })));
    }

    const histBox = $("history-list");
    if (histBox) {
      const rHist = await apiJson(`/api/v1/watch/${encodeURIComponent(aw.token)}/history`);
      const logs = (rHist.data && rHist.data.history) || [];
      if (!logs.length) {
        histBox.innerHTML = `<div style="padding:18px;color:rgb(var(--mdui-color-on-surface-variant));">暂无推送记录</div>`;
      } else {
        histBox.innerHTML = logs.map((h) => {
          const dt = new Date(Number(h.ts || 0) * 1000).toLocaleString();
          return `<div class="history-row clickable" data-hist-id="${escHtml(h.itemId || "")}" style="cursor:pointer;"><b>${escHtml(h.itemName || h.itemId)}</b><span>目标 ${(h.targetTokens || []).map(formatTok).join(", ")} · ${escHtml(dt)} →</span></div>`;
        }).join("");
        histBox.querySelectorAll("[data-hist-id]").forEach((row) => {
          row.addEventListener("click", () => {
            if (row.dataset.histId) openItemDetail(row.dataset.histId);
          });
        });
      }
    }
  }

  async function loadWatchDiagPanel(token) {
    const panel = $("watch-diag-panel");
    const sumEl = $("watch-diag-summary");
    const capsEl = $("watch-diag-caps");
    const evEl = $("watch-diag-events");
    if (!panel || !token) return;
    panel.classList.remove("hidden");
    try {
      const { data } = await apiJson(`/api/v1/watch/${encodeURIComponent(token)}/diag`);
      if (!data || !data.ok) return;
      const d = data.diag || {};
      const snap = d.snapshot || {};
      const w = data.watch || {};
      state._lastDiagDump = { watch: w, diag: d };
      if (sumEl) {
        const resStr = (snap.screenW && snap.screenH) ? `${snap.screenW}×${snap.screenH}` : "240×240";
        sumEl.textContent = `机型：${snap.model || w.model || "未知"} · 固件：${snap.firmware || w.firmware || "未知"} · 屏幕：${resStr} · 手表端版本：v${snap.rpkVersion || "?"} (${snap.ver || "?"}) · 更新于：${snap.updatedAtText || "暂无实机上报"}`;
      }
      if (capsEl) {
        const caps = snap.caps || {};
        const capEntries = [
          ["hasDownloadThemeRes", "个性主题下载接口"],
          ["hasSetTheme", "主题应用接口"],
          ["hasSaveToAlbum", "相册直装保存"],
          ["dial", "表盘"],
          ["icon", "桌面图标"],
          ["font", "全局字体"],
          ["headframe", "微聊头像框"],
          ["wallpaper", "高清壁纸"],
          ["themeBuiltIn", "内置主题切换"],
          ["themeCombo", "整套主题套装"]
        ];
        capsEl.innerHTML = Object.keys(caps).length
          ? capEntries.map(([k, lbl]) => {
              const ok = Boolean(caps[k]);
              return `<span class="diag-cap-chip ${ok ? "ok" : "no"}">${lbl}：${ok ? "支持" : "不支持"}</span>`;
            }).join("")
          : `<span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">打开手表端一次后将自动同步实机接口能力矩阵</span>`;
      }
      if (evEl) {
        const evs = d.events || [];
        evEl.innerHTML = evs.length
          ? evs.slice(0, 10).map((ev) => `<div style="padding:6px 10px;border-radius:10px;background:rgb(var(--mdui-color-surface-container));display:flex;justify-content:space-between;gap:10px;"><span><b>[${escHtml(ev.tag)}]</b> ${escHtml(ev.detail)}</span><span style="opacity:.7;white-space:nowrap;">${escHtml(ev.timeText || "")}</span></div>`).join("")
          : `<div style="opacity:.7;">暂无最近异常或自检日志</div>`;
      }
    } catch (e) {}
  }

  function renderAppView() {
    const rpk = state.meta && state.meta.rpk;
    const metaEl = $("app-rpk-meta");
    if (metaEl) {
      if (rpk && rpk.available) {
        const isBeta = Boolean(rpk.isBeta || /beta|alpha|rc/i.test(String(rpk.versionName || "")));
        const chLbl = rpk.releaseChannelLabel || (isBeta ? "测试版" : "正式版");
        const szLbl = rpk.sizeLabel || (rpk.sizeBytes ? (rpk.sizeBytes >= 1048576 ? (rpk.sizeBytes / 1048576).toFixed(2) + " MB" : Math.round(rpk.sizeBytes / 1024) + " KB") : "未知");
        const badgeStyle = isBeta
          ? "display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:rgba(245,184,65,0.2);color:#B45309;margin:0 4px;"
          : "display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:rgba(34,197,94,0.16);color:#15803D;margin:0 4px;";
        metaEl.innerHTML = `版本 <b>v${escHtml(rpk.versionName)}</b> <span style="${badgeStyle}">${escHtml(chLbl)}</span> · 构建 ${Number(rpk.versionCode || 0)} · 官方包大小 <b>${escHtml(szLbl)}</b>`;
      } else {
        metaEl.textContent = "暂无已托管 RPK";
      }
    }
    const counts = (state.meta && state.meta.counts) || {};
    const statsBox = $("app-stats-box");
    const pairs = [
      ["原厂与精品表盘", counts.dial || 0],
      ["桌面图标套件", counts.icon || 0],
      ["全局中文字体", counts.font || 0],
      ["微聊头像框", counts.headframe || 0],
      ["高清壁纸", counts.wallpaper || 0],
      ["个人中心背景", counts.personal_bg || 0],
      ["一键套装", counts.theme || 0],
      ["DIY 工坊作品", counts.diy || 0]
    ];
    statsBox.innerHTML = pairs.map((p) => `
      <div class="check-row" style="justify-content:space-between;">
        <span>${p[0]}</span>
        <b>${p[1]} 项</b>
      </div>
    `).join("");
  }

  function extractTokenFromQrText(text) {
    const s = String(text || "").trim();
    const m = s.match(/[?&]bind=([A-Za-z0-9-]{8,9})/i);
    if (m) return normalizeTok(m[1]);
    return normalizeTok(s);
  }

  function stopQrCamera() {
    if (state.qrTimer) {
      clearInterval(state.qrTimer);
      state.qrTimer = null;
    }
    if (state.qrStream) {
      state.qrStream.getTracks().forEach((t) => t.stop());
      state.qrStream = null;
    }
  }

  function extractQrTicketFromText(text) {
    const raw = String(text || "").trim();
    const m1 = raw.match(/[?&]qrb=([A-Za-z0-9_-]{8,48})/i);
    if (m1) return m1[1];
    const m2 = raw.match(/TOVIQR:[A-Za-z0-9-]+:([A-Za-z0-9_-]{8,48})/i);
    if (m2) return m2[1];
    return "";
  }

  function _getUserMediaCompat(constraints) {
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
      return navigator.mediaDevices.getUserMedia(constraints);
    }
    const legacy = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
    if (typeof legacy === "function") {
      return new Promise((resolve, reject) => legacy.call(navigator, constraints, resolve, reject));
    }
    return Promise.reject(Object.assign(new Error("NO_GUM_API"), { name: "NotSupportedError" }));
  }

  async function _acquireQrCameraStream() {
    if (window.isSecureContext === false && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
      throw Object.assign(new Error("INSECURE_CONTEXT"), { name: "SecurityError" });
    }
    const tries = [
      { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { facingMode: "environment" }, audio: false },
      { video: true, audio: false }
    ];
    let lastErr = null;
    for (let i = 0; i < tries.length; i++) {
      try {
        return await _getUserMediaCompat(tries[i]);
      } catch (err) {
        lastErr = err;
        const nm = (err && err.name) || "";
        if (nm === "NotAllowedError" || nm === "PermissionDeniedError" || nm === "SecurityError" || nm === "NotSupportedError") {
          throw err;
        }
      }
    }
    if (navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === "function") {
      try {
        const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
        devs.sort((a, b) => (/back|rear|environment/i.test(b.label) ? 1 : 0) - (/back|rear|environment/i.test(a.label) ? 1 : 0));
        for (let j = 0; j < devs.length; j++) {
          try {
            return await _getUserMediaCompat({ video: { deviceId: { exact: devs[j].deviceId } }, audio: false });
          } catch (err2) { lastErr = err2; }
        }
      } catch (_) {}
    }
    throw lastErr || new Error("CAMERA_OPEN_FAILED");
  }

  function _formatQrCamErr(err) {
    const nm = (err && err.name) || "";
    if (nm === "SecurityError") return "摄像头权限仅支持 HTTPS 安全连接，请使用 https://play.tovistudio.top 访问。";
    if (nm === "NotAllowedError" || nm === "PermissionDeniedError") return "浏览器已拒绝摄像头权限：请在地址栏或系统设置中允许本站使用「相机」，或直接点击下方「系统相机拍照扫码」。";
    if (nm === "NotFoundError" || nm === "DevicesNotFoundError") return "未检测到可用摄像头，请点击下方「系统相机拍照扫码」或改用手表令牌登录。";
    if (nm === "NotReadableError" || nm === "TrackStartError") return "摄像头正被其他程序占用或初始化失败，请重试或点击下方「系统相机拍照扫码」。";
    if (nm === "NotSupportedError") return "当前内置浏览器未开放网页摄像头接口，请直接点击下方「系统相机拍照扫码」完成扫码！";
    return `未能开启摄像头（${nm || "设备不兼容"}），请点击「申请 / 重开摄像头」或使用「系统相机拍照扫码」。`;
  }

  function openQrScannerDialog() {
    const dlg = $("dlg-scan");
    const vid = $("qr-video");
    const ph = $("qr-cam-placeholder");
    const cv = $("qr-scan-canvas");
    stopQrCamera();
    dlg.open = true;
    ph.textContent = "正在向系统申请摄像头权限，请在弹窗中点击「允许」…";
    ph.classList.remove("hidden");
    vid.classList.add("hidden");

    _acquireQrCameraStream().then((stream) => {
      state.qrStream = stream;
      vid.muted = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.setAttribute("playsinline", "true");
      vid.setAttribute("webkit-playsinline", "true");
      vid.classList.remove("hidden");
      ph.classList.add("hidden");
      vid.srcObject = stream;
      const playP = vid.play();
      if (playP && typeof playP.catch === "function") playP.catch(() => {});
      state.qrTimer = setInterval(() => {
        if (vid.readyState < 2 || !vid.videoWidth || !window.jsQR) return;
        cv.width = vid.videoWidth;
        cv.height = vid.videoHeight;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(vid, 0, 0, cv.width, cv.height);
        const img = ctx.getImageData(0, 0, cv.width, cv.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code && code.data) {
          const ticket = extractQrTicketFromText(code.data);
          if (ticket) {
            stopQrCamera();
            dlg.open = false;
            if ($("dlg-bind")) $("dlg-bind").open = false;
            bindByQrTicket(ticket);
          } else if (extractTokenFromQrText(code.data).length === 8) {
            stopQrCamera();
            dlg.open = false;
            snack("检测到旧版静态二维码，请升级手表端至最新版本使用 1 分钟动态码扫码");
          }
        }
      }, 250);
    }).catch((err) => {
      vid.classList.add("hidden");
      ph.classList.remove("hidden");
      ph.textContent = _formatQrCamErr(err);
    });
  }

  function scanQrFromFile(file) {
    if (!file || !window.jsQR) return;
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = async () => {
      const maxSide = 1280;
      const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
      const cv = $("qr-scan-canvas");
      cv.width = Math.max(1, Math.round(img.width * scale));
      cv.height = Math.max(1, Math.round(img.height * scale));
      const ctx = cv.getContext("2d");
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const imd = ctx.getImageData(0, 0, cv.width, cv.height);
      const code = jsQR(imd.data, imd.width, imd.height);
      URL.revokeObjectURL(objUrl);
      if (code && code.data) {
        const ticket = extractQrTicketFromText(code.data);
        if (ticket) {
          stopQrCamera();
          $("dlg-scan").open = false;
          if ($("dlg-bind")) $("dlg-bind").open = false;
          await bindByQrTicket(ticket);
          return;
        }
        if (extractTokenFromQrText(code.data).length === 8) {
          snack("检测到旧版静态二维码，请升级手表端至最新版本使用 1 分钟动态码扫码");
          return;
        }
      }
      snack("未能从照片中识别出有效的 Tovi 动态绑定二维码，请对焦清晰后重试");
    };
    img.onerror = () => { URL.revokeObjectURL(objUrl); snack("读取照片失败"); };
    img.src = objUrl;
  }

  function bindDropzone(zoneId, inputId, onFile) {
    const zone = $(zoneId);
    const inp = $(inputId);
    zone.addEventListener("click", () => inp.click());
    inp.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) onFile(e.target.files[0]);
      e.target.value = "";
    });
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("dragover");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        onFile(e.dataTransfer.files[0]);
      }
    });
  }

  async function init() {
    mountIcons(document);
    applyTheme(safeLsGet(LS_THEME) === "dark", safeLsGet(LS_SEED) || "#D84326");
    loadWatchState();

    $("theme-toggle-btn").addEventListener("click", () => {
      applyTheme(!document.documentElement.classList.contains("mdui-theme-dark"));
    });
    $("seed-menu").addEventListener("click", (e) => {
      const mi = e.target.closest("mdui-menu-item");
      if (mi && mi.dataset.seed) applyTheme(document.documentElement.classList.contains("mdui-theme-dark"), mi.dataset.seed);
    });

    if ($("gate-scan-btn")) $("gate-scan-btn").addEventListener("click", openQrScannerDialog);
    if ($("gate-guest-preview-btn")) {
      $("gate-guest-preview-btn").addEventListener("click", () => {
        state.forceLoginGate = false;
        state.guestSandbox = false;
        syncShellVisibility();
        switchView("lobby");
        loadLobby();
      });
    }
    if ($("gate-sandbox-btn")) {
      $("gate-sandbox-btn").addEventListener("click", () => {
        state.forceLoginGate = false;
        state.guestSandbox = true;
        syncShellVisibility();
        switchView("sandbox");
      });
    }
    if ($("gate-ai-btn")) {
      $("gate-ai-btn").addEventListener("click", () => {
        if (window.ToviAI && window.ToviAI.open) window.ToviAI.open("gate");
      });
    }
    if ($("sb-guest-login-btn")) {
      $("sb-guest-login-btn").addEventListener("click", () => {
        state.guestSandbox = false;
        syncShellVisibility();
      });
    }
    if ($("gate-pwd-login-btn")) {
      $("gate-pwd-login-btn").addEventListener("click", () => loginByPassword($("gate-pwd-account").value, $("gate-pwd-pass").value));
    }
    if ($("gate-pwd-pass")) {
      $("gate-pwd-pass").addEventListener("keydown", (e) => {
        if (e.key === "Enter") loginByPassword($("gate-pwd-account").value, $("gate-pwd-pass").value);
      });
    }
    if ($("gate-tok-req-btn")) {
      $("gate-tok-req-btn").addEventListener("click", () => requestWatchTokenLogin($("gate-tok-input").value, $("gate-tok-status"), $("gate-tok-req-btn")));
    }
    if ($("gate-tok-input")) {
      $("gate-tok-input").addEventListener("keydown", (e) => {
        if (e.key === "Enter") requestWatchTokenLogin($("gate-tok-input").value, $("gate-tok-status"), $("gate-tok-req-btn"));
      });
    }
    if ($("dlg-bind-tok-req-btn")) {
      $("dlg-bind-tok-req-btn").addEventListener("click", () => requestWatchTokenLogin($("dlg-bind-tok-input").value, $("dlg-bind-tok-status"), $("dlg-bind-tok-req-btn")));
    }
    if ($("prof-hf-btn")) {
      $("prof-hf-btn").addEventListener("click", openHeadframePickerDialog);
    }
    if ($("dlg-hf-close")) {
      $("dlg-hf-close").addEventListener("click", () => { $("dlg-headframe").open = false; });
    }
    if ($("dlg-hf-clear")) {
      $("dlg-hf-clear").addEventListener("click", async () => {
        const r = await apiJson("/api/v1/profile/headframe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clear: true, mode: "off", source: "off" })
        });
        if (r.data && r.data.ok) {
          if (r.data.profile) {
            state.profile = Object.assign({}, state.profile || {}, r.data.profile);
            renderProfileUI();
          }
          snack(r.data.message || "已关闭头像框显示");
          $("dlg-headframe").open = false;
          if (state.view === "author" && state.authorToken) openAuthorProfile(state.authorToken, state.authorTab);
        }
      });
    }
    if ($("dlg-hf-official")) {
      $("dlg-hf-official").addEventListener("click", async () => {
        const r = await apiJson("/api/v1/profile/headframe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "official", source: "official" })
        });
        if (r.data && r.data.ok) {
          if (r.data.profile) {
            state.profile = Object.assign({}, state.profile || {}, r.data.profile);
            renderProfileUI();
          }
          snack(r.data.message || "已恢复手表系统默认头像框");
          $("dlg-headframe").open = false;
          if (state.view === "author" && state.authorToken) openAuthorProfile(state.authorToken, state.authorTab);
        } else {
          snack((r.data && r.data.error) || "恢复失败");
        }
      });
    }
    if ($("btn-open-work-appeal")) {
      $("btn-open-work-appeal").addEventListener("click", () => openWorkAppealDialog("", ""));
    }
    if ($("btn-open-web-tour")) {
      $("btn-open-web-tour").addEventListener("click", () => {
        if (window.ToviWebTour) window.ToviWebTour.start(true);
      });
    }
    bindReportAndAppealDialogs();
    if ($("prof-bio-emoji-btn") && $("prof-bio")) {
      $("prof-bio-emoji-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.ToviEmoji) window.ToviEmoji.openPicker($("prof-bio-emoji-btn"), $("prof-bio"));
      });
    }
    const qrbInit = new URLSearchParams(location.search).get("qrb");
    if (qrbInit) {
      history.replaceState({}, "", location.pathname);
      setTimeout(() => bindByQrTicket(qrbInit), 250);
    }

    $("top-bind-btn").addEventListener("click", () => {
      if (!isAuthenticated()) {
        enforceAuthGate();
        return;
      }
      $("dlg-bind").open = true;
    });
    if ($("prof-avatar-btn") && $("prof-avatar-raw")) {
      $("prof-avatar-btn").addEventListener("click", () => $("prof-avatar-raw").click());
      $("prof-avatar-raw").addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = "";
        if (!file || !state.activeToken) return;
        const fd = new FormData();
        fd.append("file", file);
        const btn = $("prof-avatar-btn");
        btn.loading = true;
        try {
          const avHeaders = { "X-Watch-Token": state.activeToken };
          const awAv = getActiveWatch();
          if (awAv && awAv.sessionToken) avHeaders["X-Web-Session"] = awAv.sessionToken;
          const r = await fetch("/api/v1/profile/avatar", {
            method: "POST",
            headers: avHeaders,
            body: fd
          });
          const data = await r.json();
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            syncProfileUI();
            snack("头像已上传并同步更新");
          } else {
            snack(data && data.error ? data.error : "头像上传失败");
          }
        } catch (err) {
          snack("头像上传异常");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("prof-save-nick-btn")) {
      $("prof-save-nick-btn").addEventListener("click", async () => {
        const nick = ($("prof-nickname").value || "").trim();
        const bio = ($("prof-bio") ? $("prof-bio").value : "").trim();
        const payload = {
          nickname: nick,
          bio,
          showFollowingPublic: Boolean($("prof-show-following-sw") && $("prof-show-following-sw").checked),
          showFollowersPublic: $("prof-show-followers-sw") ? Boolean($("prof-show-followers-sw").checked) : true
        };
        const { data } = await apiJson("/api/v1/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          if ($("up-author")) $("up-author").value = data.profile.hasCustomNickname ? data.profile.nickname : "";
          syncProfileUI();
          snack("创作者资料、简介与隐私设置已保存");
        } else {
          snack(data && data.error ? data.error : "保存失败");
        }
      });
    }
    if ($("prof-show-following-sw")) {
      $("prof-show-following-sw").addEventListener("change", async (e) => {
        if (state._syncingUI) return;
        const { data } = await apiJson("/api/v1/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ showFollowingPublic: Boolean(e.target.checked) })
        });
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          snack(e.target.checked ? "已公开你的关注列表" : "关注列表已设为仅本人可见");
        }
      });
    }
    if ($("prof-show-followers-sw")) {
      $("prof-show-followers-sw").addEventListener("change", async (e) => {
        if (state._syncingUI) return;
        const { data } = await apiJson("/api/v1/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ showFollowersPublic: Boolean(e.target.checked) })
        });
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          snack(e.target.checked ? "已公开你的粉丝列表" : "粉丝列表已设为隐藏");
        }
      });
    }
    if ($("cover-preset-strip")) {
      $("cover-preset-strip").querySelectorAll("[data-cover-preset]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const preset = btn.dataset.coverPreset || "sunset";
          const { data } = await apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ coverPreset: preset, coverUrl: "" })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            syncProfileUI();
            snack("主页封面预设已更新");
          }
        });
      });
    }
    if ($("prof-cover-upload-btn") && $("prof-cover-raw")) {
      $("prof-cover-upload-btn").addEventListener("click", () => $("prof-cover-raw").click());
      $("prof-cover-raw").addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        e.target.value = "";
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) {
          snack("封面图片大小不能超过 2MB");
          return;
        }
        const btn = $("prof-cover-upload-btn");
        btn.loading = true;
        try {
          const fd = new FormData();
          fd.append("file", f);
          const { data } = await apiJson("/api/v1/profile/cover", { method: "POST", body: fd });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            syncProfileUI();
            snack("专属主页封面已上传并同步");
          } else {
            snack(data && data.error ? data.error : "封面上传失败");
          }
        } catch (err) {
          snack("封面上传异常");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("prof-cover-clear-btn")) {
      $("prof-cover-clear-btn").addEventListener("click", async () => {
        const { data } = await apiJson("/api/v1/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ coverUrl: "" })
        });
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          syncProfileUI();
          snack("已恢复渐变预设封面");
        }
      });
    }
    const previewDraftAppearance = () => {
      const dim = Number($("web-bg-dim") ? $("web-bg-dim").value : 25);
      const blur = Number($("web-glass-blur") ? $("web-glass-blur").value : 12);
      const alpha = Number($("web-card-opacity") ? $("web-card-opacity").value : 92);
      if ($("web-bg-dim-val")) $("web-bg-dim-val").textContent = dim + "%";
      if ($("web-blur-val")) $("web-blur-val").textContent = blur + "px";
      if ($("web-alpha-val")) $("web-alpha-val").textContent = alpha + "%";
      applyWebAppearance({
        webBgMode: state.draftWebBgMode,
        webBgValue: state.draftWebBgValue,
        webBgDim: dim,
        webGlassBlur: blur,
        webCardOpacity: alpha,
        webPrefs: {
          compactCards: Boolean($("pref-compact-cards") && $("pref-compact-cards").checked),
          reduceMotion: Boolean($("pref-reduce-motion") && $("pref-reduce-motion").checked)
        }
      });
    };
    const swatchHost = $("web-bg-color-swatches");
    if (swatchHost) {
      swatchHost.innerHTML = BG_COLOR_PALETTE.map((hex) => `
        <button type="button" class="diy-sw-dot" data-wbg-col="${hex}" style="background:${hex}" title="${hex}"></button>
      `).join("");
      swatchHost.querySelectorAll("[data-wbg-col]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const hex = btn.dataset.wbgCol || "#0F172A";
          state.draftWebBgMode = "color";
          state.draftWebBgValue = hex;
          if ($("web-bg-mode-seg")) $("web-bg-mode-seg").value = "color";
          if ($("web-bg-color-hex")) $("web-bg-color-hex").value = hex;
          swatchHost.querySelectorAll(".diy-sw-dot").forEach((d) => d.classList.toggle("active", d === btn));
          previewDraftAppearance();
        });
      });
    }
    if ($("web-bg-mode-seg")) {
      $("web-bg-mode-seg").addEventListener("change", (e) => {
        if (state._syncingUI) return;
        state.draftWebBgMode = e.target.value || "none";
        if (state.draftWebBgMode === "preset" && !COVER_PRESETS[state.draftWebBgValue]) {
          state.draftWebBgValue = "aurora";
        } else if (state.draftWebBgMode === "color" && !/^#[0-9A-Fa-f]{6}$/.test(state.draftWebBgValue || "")) {
          state.draftWebBgValue = ($("web-bg-color-hex") && $("web-bg-color-hex").value) || "#0F172A";
        } else if (state.draftWebBgMode === "image" && state.profile && state.profile.webBgMode === "image") {
          state.draftWebBgValue = state.profile.webBgValue || "";
        }
        previewDraftAppearance();
      });
    }
    if ($("web-bg-preset-strip")) {
      $("web-bg-preset-strip").querySelectorAll("[data-wbg-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.draftWebBgMode = "preset";
          state.draftWebBgValue = btn.dataset.wbgPreset || "aurora";
          if ($("web-bg-mode-seg")) $("web-bg-mode-seg").value = "preset";
          document.querySelectorAll("#web-bg-preset-strip .preset-swatch").forEach((sw) => {
            sw.classList.toggle("active", sw.dataset.wbgPreset === state.draftWebBgValue);
          });
          previewDraftAppearance();
        });
      });
    }
    if ($("web-bg-color-hex")) {
      $("web-bg-color-hex").addEventListener("input", (e) => {
        const raw = String(e.target.value || "").trim().toUpperCase();
        if (/^#[0-9A-Fa-f]{6}$/.test(raw)) {
          state.draftWebBgMode = "color";
          state.draftWebBgValue = raw;
          if ($("web-bg-mode-seg")) $("web-bg-mode-seg").value = "color";
          document.querySelectorAll("#web-bg-color-swatches .diy-sw-dot").forEach((sw) => {
            sw.classList.toggle("active", sw.dataset.wbgCol === raw);
          });
          previewDraftAppearance();
        }
      });
    }
    if ($("web-bg-upload-btn") && $("web-bg-raw")) {
      $("web-bg-upload-btn").addEventListener("click", () => $("web-bg-raw").click());
      $("web-bg-raw").addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0];
        e.target.value = "";
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) {
          snack("背景图片不能超过 2MB");
          return;
        }
        const btn = $("web-bg-upload-btn");
        btn.loading = true;
        try {
          const fd = new FormData();
          fd.append("file", f);
          const { data } = await apiJson("/api/v1/profile/web-bg", { method: "POST", body: fd });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            syncProfileUI();
            snack("全局背景图已上传并生效");
          } else {
            snack(data && data.error ? data.error : "上传失败");
          }
        } catch (err) {
          snack("背景上传异常");
        } finally {
          btn.loading = false;
        }
      });
    }
    ["web-bg-dim", "web-glass-blur", "web-card-opacity"].forEach((sid) => {
      if ($(sid)) {
        $(sid).addEventListener("input", previewDraftAppearance);
        $(sid).addEventListener("change", previewDraftAppearance);
      }
    });
    if ($("pref-compact-cards")) $("pref-compact-cards").addEventListener("change", () => { if (!state._syncingUI) previewDraftAppearance(); });
    if ($("pref-reduce-motion")) $("pref-reduce-motion").addEventListener("change", () => { if (!state._syncingUI) previewDraftAppearance(); });
    if ($("set-theme-dark-sw")) {
      $("set-theme-dark-sw").addEventListener("change", (e) => {
        if (state._syncingUI) return;
        applyTheme(Boolean(e.target.checked));
      });
    }
    if ($("set-seed-strip")) {
      $("set-seed-strip").querySelectorAll("[data-set-seed]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sd = btn.dataset.setSeed || "#D84326";
          applyTheme(document.documentElement.classList.contains("mdui-theme-dark"), sd);
          document.querySelectorAll("#set-seed-strip .preset-swatch").forEach((sw) => sw.classList.toggle("active", sw === btn));
        });
      });
    }
    if ($("web-appearance-save-btn")) {
      $("web-appearance-save-btn").addEventListener("click", async () => {
        const btn = $("web-appearance-save-btn");
        btn.loading = true;
        try {
          const prefs = {
            defaultSort: ($("pref-default-sort") && $("pref-default-sort").value) || "default",
            pageSize: Number(($("pref-page-size") && $("pref-page-size").value) || 20),
            compactCards: Boolean($("pref-compact-cards") && $("pref-compact-cards").checked),
            reduceMotion: Boolean($("pref-reduce-motion") && $("pref-reduce-motion").checked)
          };
          const { data } = await apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              webBgMode: state.draftWebBgMode || "none",
              webBgValue: state.draftWebBgValue || "",
              webBgDim: Number($("web-bg-dim") ? $("web-bg-dim").value : 25),
              webGlassBlur: Number($("web-glass-blur") ? $("web-glass-blur").value : 12),
              webCardOpacity: Number($("web-card-opacity") ? $("web-card-opacity").value : 92),
              webPrefs: prefs
            })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            state.lobbySort = prefs.defaultSort;
            state.lobbyPageSize = prefs.pageSize;
            state.lobbyPage = 1;
            if ($("lobby-sort")) $("lobby-sort").value = prefs.defaultSort;
            syncProfileUI();
            applyWebAppearance(data.profile);
            loadLobby();
            snack("网页外观与偏好设置已云端保存");
          } else {
            snack(data && data.error ? data.error : "保存失败");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("web-appearance-reset-btn")) {
      $("web-appearance-reset-btn").addEventListener("click", async () => {
        const { data } = await apiJson("/api/v1/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            webBgMode: "none",
            webBgValue: "",
            webBgDim: 25,
            webGlassBlur: 12,
            webCardOpacity: 92,
            webPrefs: { defaultSort: "default", pageSize: 20, compactCards: false, reduceMotion: false }
          })
        });
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          state.lobbySort = "default";
          state.lobbyPageSize = 20;
          state.lobbyPage = 1;
          if ($("lobby-sort")) $("lobby-sort").value = "default";
          applyTheme(false, "#D84326");
          syncProfileUI();
          loadLobby();
          snack("已恢复默认 MD3 外观");
        }
      });
    }
    if ($("set-export-cfg-btn")) {
      $("set-export-cfg-btn").addEventListener("click", () => {
        const dump = {
          exportedAt: new Date().toISOString(),
          activeToken: state.activeToken,
          theme: localStorage.getItem(LS_THEME) || "light",
          seed: localStorage.getItem(LS_SEED) || "#D84326",
          profile: state.profile || {}
        };
        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "tovi_settings_" + (state.activeToken || "watch") + ".json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        snack("已导出配置 JSON");
      });
    }
    if ($("set-clear-cache-btn")) {
      $("set-clear-cache-btn").addEventListener("click", async () => {
        localStorage.removeItem("tovi_diy_draft_v3");
        state.meta = null;
        await Promise.all([loadMeta(), loadProfile(), loadFavorites(), loadNotifications()]);
        snack("本地缓存已清理并重新同步云端数据");
      });
    }
    if ($("set-refresh-sessions-btn")) {
      $("set-refresh-sessions-btn").addEventListener("click", loadBindingStatus);
    }
    if ($("set-revoke-sessions-btn")) {
      $("set-revoke-sessions-btn").addEventListener("click", () => {
        confirmAction("下线全部已绑定网页设备", "确定注销当前手表在所有浏览器上的网页登录会话吗？本页面也将退出并需重新验证。", async () => {
          await apiJson("/api/v1/watch/sessions/revoke", { method: "POST" });
          if (state.activeToken) await logoutWatch(state.activeToken, true);
          snack("已下线所有网页设备");
        });
      });
    }
    if ($("prof-email-send-btn")) {
      $("prof-email-send-btn").addEventListener("click", async () => {
        if (state.emailCooldown > 0) return;
        const email = ($("prof-email").value || "").trim();
        const btn = $("prof-email-send-btn");
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/profile/email/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email })
          });
          if (data && data.ok) {
            snack(data.message || "验证码已发送，请查收 QQ 邮箱");
            state.emailCooldown = 60;
            clearInterval(state.emailTimer);
            btn.disabled = true;
            btn.textContent = "60s 后重发";
            state.emailTimer = setInterval(() => {
              state.emailCooldown--;
              if (state.emailCooldown <= 0) {
                clearInterval(state.emailTimer);
                btn.disabled = false;
                btn.textContent = "发送验证码";
              } else {
                btn.textContent = `${state.emailCooldown}s 后重发`;
              }
            }, 1000);
          } else {
            snack(data && data.error ? data.error : "发送验证码失败");
          }
        } catch (err) {
          snack("网络请求异常，请重试");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("prof-email-verify-btn")) {
      $("prof-email-verify-btn").addEventListener("click", async () => {
        const email = ($("prof-email").value || "").trim();
        const code = ($("prof-email-code").value || "").trim();
        const { data } = await apiJson("/api/v1/profile/email/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code })
        });
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          if (data.sessionToken) {
            const awEm = getActiveWatch();
            if (awEm) {
              awEm.sessionToken = data.sessionToken;
              saveWatchState();
            }
          }
          syncProfileUI();
          snack(data.message || "QQ 邮箱验证成功");
        } else {
          snack(data && data.error ? data.error : "验证码错误或已过期");
        }
      });
    }
    if ($("prof-2fa-setup-btn")) {
      $("prof-2fa-setup-btn").addEventListener("click", async () => {
        const btn = $("prof-2fa-setup-btn");
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/profile/2fa/setup", { method: "POST" });
          if (data && data.ok) {
            $("prof-2fa-qr").src = data.qrDataUrl || "";
            $("prof-2fa-secret").textContent = data.secret || "";
            $("prof-2fa-setup-area").classList.remove("hidden");
            snack("已生成 2FA 密钥，请用验证器扫码后输入 6 位码激活");
          } else {
            snack(data && data.error ? data.error : "生成失败");
          }
        } catch (err) {
          snack("网络请求异常，请重试");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("prof-2fa-copy-btn")) {
      $("prof-2fa-copy-btn").addEventListener("click", async () => {
        const sec = $("prof-2fa-secret").textContent || "";
        if (!sec) return;
        try { await navigator.clipboard.writeText(sec); snack("已复制 2FA Base32 密钥"); } catch (e) { snack(sec); }
      });
    }
    if ($("prof-2fa-verify-btn")) {
      $("prof-2fa-verify-btn").addEventListener("click", async () => {
        const btn = $("prof-2fa-verify-btn");
        const code = ($("prof-2fa-code").value || "").trim();
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/profile/2fa/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            if (data.sessionToken) {
              const awTfa = getActiveWatch();
              if (awTfa) {
                awTfa.sessionToken = data.sessionToken;
                saveWatchState();
              }
            }
            $("prof-2fa-code").value = "";
            syncProfileUI();
            snack("两步验证 (2FA) 已启用");
          } else {
            snack(data && data.error ? data.error : "动态码校验失败");
          }
        } catch (err) {
          snack("网络请求异常，请重试");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("prof-2fa-disable-btn")) {
      $("prof-2fa-disable-btn").addEventListener("click", async () => {
        const btn = $("prof-2fa-disable-btn");
        const code = ($("prof-2fa-disable-code").value || "").trim();
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/profile/2fa/disable", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            $("prof-2fa-disable-code").value = "";
            syncProfileUI();
            snack("已关闭 2FA 两步验证");
          } else {
            snack(data && data.error ? data.error : "动态码错误");
          }
        } catch (err) {
          snack("网络请求异常，请重试");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("prof-logout-btn")) {
      $("prof-logout-btn").addEventListener("click", () => {
        if (!state.activeToken) return;
        confirmAction("退出当前手表登录", "退出后将注销本浏览器的安全会话，重新输入 8 位绑定码时需要按已开启的 QQ 邮箱验证码或 2FA 动态码重新校验。", async () => {
          await logoutWatch(state.activeToken);
        });
      });
    }

    // Official QQ Bot 4-char one-time bind card (Settings -> Security)
    let _qqBotTimer = null;
    function renderQqBotCodeBox(codeObj) {
      const panel = $("qqbot-code-panel");
      if (!panel) return;
      if (_qqBotTimer) { clearInterval(_qqBotTimer); _qqBotTimer = null; }
      if (!codeObj || !codeObj.code || Number(codeObj.remainingSeconds || 0) <= 0) {
        panel.classList.add("hidden");
        return;
      }
      panel.classList.remove("hidden");
      const code = String(codeObj.code).toUpperCase();
      if ($("qqbot-code-val")) $("qqbot-code-val").textContent = code;
      if ($("qqbot-code-cmd")) $("qqbot-code-cmd").textContent = code;
      const expAt = Number(codeObj.expiresAt || (Math.floor(Date.now() / 1000) + Number(codeObj.remainingSeconds || 180)));
      const tick = () => {
        const left = Math.max(0, Math.floor(expAt - Date.now() / 1000));
        if ($("qqbot-code-ttl")) {
          if (left <= 0) {
            $("qqbot-code-ttl").textContent = "验证码已过期，请重新生成";
            panel.classList.add("hidden");
            clearInterval(_qqBotTimer);
            _qqBotTimer = null;
          } else {
            const mm = String(Math.floor(left / 60)).padStart(2, "0");
            const ss = String(left % 60).padStart(2, "0");
            $("qqbot-code-ttl").textContent = `剩余 ${mm}:${ss} · 单次有效 · 用后自动销毁`;
          }
        }
      };
      tick();
      _qqBotTimer = setInterval(tick, 1000);
      if ($("qqbot-copy-cmd-btn")) {
        $("qqbot-copy-cmd-btn").onclick = async () => {
          try {
            await navigator.clipboard.writeText(`/绑定 ${code}`);
            snack(`已复制指令：/绑定 ${code}，快去 QQ 群 @机器人 发送吧！`);
          } catch (_) {
            snack(`请在 QQ 群 @机器人 发送：/绑定 ${code}`);
          }
        };
      }
    }

    async function loadQqBotBindingCard() {
      if (!isAuthenticated()) return;
      const pill = $("qqbot-bind-pill");
      const desc = $("qqbot-bind-desc");
      const unbindBtn = $("qqbot-unbind-btn");
      if (!pill) return;
      const { data } = await apiJson("/api/v1/qqbot/my-binding");
      if (!data || !data.ok) {
        pill.textContent = "暂不可用";
        return;
      }
      if (data.bound) {
        pill.textContent = data.blocked ? "已限制使用" : "✓ 已绑定 QQ 机器人";
        pill.className = "sec-status-pill " + (data.blocked ? "warn" : "ok");
        if (desc) {
          const grpTxt = Number(data.seenGroupCount || 0) > 1 ? ` · 已同步 ${data.seenGroupCount} 个群聊` : " · 全群与私聊互通";
          desc.innerHTML = `已安全关联 QQ 账号（脱敏标识 <code>${escHtml(data.maskedQQOpenId || "-")}</code> · 绑定于 ${escHtml(data.boundAtText || "-")}${grpTxt}）。在官方群 <b>${escHtml(data.officialGroupNumber || "1141576689")}</b> @<b>${escHtml(data.botName || "Tovi Play")}</b> 即可使用 <code>/状态</code>、<code>/打卡</code>、<code>/榜单</code>、<code>/推送</code> 与实库 Tovi AI；重新生成验证码可换绑。`;
        }
        if (unbindBtn) unbindBtn.classList.remove("hidden");
      } else {
        pill.textContent = data.botEnabled ? "未绑定" : "未绑定（待超管启用）";
        pill.className = "sec-status-pill";
        if (desc) {
          desc.innerHTML = `生成 4 位一次性防混淆验证码（仅 <b>3 分钟</b>有效，使用或过期后立即失效）。在官方反馈群 <b>${escHtml(data.officialGroupNumber || "1141576689")}</b> 中 <b>@${escHtml(data.botName || "Tovi Play")}</b> 并发送 <code>/绑定 验证码</code> 即可安全绑定；群内全程脱敏展示，绝不暴露手表令牌、邮箱或密码。`;
        }
        if (unbindBtn) unbindBtn.classList.add("hidden");
      }
      const eyeSw = $("minor-eyecare-switch");
      const eyePill = $("minor-guard-pill");
      if (eyeSw && typeof data.minorEyeCare === "boolean") {
        eyeSw.checked = !!data.minorEyeCare;
      }
      if (eyePill) {
        eyePill.textContent = data.minorEyeCare ? "✓ 护眼自律已开启" : "全天候守护中";
        eyePill.className = "sec-status-pill ok";
      }
      renderQqBotCodeBox(data.activeCode || null);
    }

    if ($("minor-eyecare-switch")) {
      $("minor-eyecare-switch").addEventListener("change", async (e) => {
        if (!isAuthenticated()) return;
        const enabled = !!e.target.checked;
        const { data } = await apiJson("/api/v1/qqbot/minor-guard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eyeCareMode: enabled }),
        });
        if (data && data.ok) {
          const eyePill = $("minor-guard-pill");
          if (eyePill) eyePill.textContent = enabled ? "✓ 护眼自律已开启" : "全天候守护中";
          snack(enabled ? "已开启青少年护眼与夜间免打扰守护（官网与 QQ 机器人同步生效）" : "已关闭夜间免打扰模式（基础未成年人安全护盾仍持续生效）");
        } else {
          e.target.checked = !enabled;
          snack((data && data.error) || "保存护眼守护设置失败");
        }
      });
    }

    window.ToviLoadQqBotCard = loadQqBotBindingCard;

    if ($("qqbot-gen-code-btn")) {
      $("qqbot-gen-code-btn").addEventListener("click", async () => {
        if (!isAuthenticated()) return snack("请先绑定并登录手表账号");
        const btn = $("qqbot-gen-code-btn");
        btn.loading = true;
        try {
          const linkedTokens = (state.watches || []).map((w) => w.token).filter(Boolean);
          const { data } = await apiJson("/api/v1/qqbot/bind-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ linkedTokens })
          });
          if (data && data.ok && data.code) {
            renderQqBotCodeBox({ code: data.code, expiresAt: data.expiresAt, remainingSeconds: data.ttlSeconds || 180 });
            snack(`已生成 4 位绑定验证码：${data.code}（3 分钟内有效）`);
          } else {
            snack((data && data.error) || "生成验证码失败");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("qqbot-refresh-btn")) {
      $("qqbot-refresh-btn").addEventListener("click", () => {
        loadQqBotBindingCard();
        snack("已刷新 QQ 机器人绑定状态");
      });
    }
    if ($("qqbot-unbind-btn")) {
      $("qqbot-unbind-btn").addEventListener("click", () => {
        confirmAction("解除 QQ 机器人绑定", "解除后无法再通过 QQ 群查看手表状态或推送作品，随时可重新生成 4 位验证码绑定。确认解绑吗？", async () => {
          const { data } = await apiJson("/api/v1/qqbot/unbind", { method: "POST" });
          if (data && data.ok) {
            snack(data.message || "已解除绑定");
            loadQqBotBindingCard();
          } else {
            snack((data && data.error) || "解绑失败");
          }
        });
      });
    }
    if ($("bv-email-send-btn")) {
      $("bv-email-send-btn").addEventListener("click", async () => {
        if (state.bvEmailCooldown > 0 || !state.loginChallenge) return;
        const btn = $("bv-email-send-btn");
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/watch/bind/email-send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ challengeId: state.loginChallenge.challengeId })
          });
          if (data && data.ok) {
            snack(data.message || "登录验证码已发送，请查收 QQ 邮箱");
            state.bvEmailCooldown = 60;
            clearInterval(state.bvEmailTimer);
            btn.disabled = true;
            btn.textContent = "60s 后重发";
            state.bvEmailTimer = setInterval(() => {
              state.bvEmailCooldown--;
              if (state.bvEmailCooldown <= 0) {
                clearInterval(state.bvEmailTimer);
                btn.disabled = false;
                btn.textContent = "发送验证码";
              } else {
                btn.textContent = `${state.bvEmailCooldown}s 后重发`;
              }
            }, 1000);
          } else {
            snack(data && data.error ? data.error : "发送验证码失败");
          }
        } catch (err) {
          snack("网络请求异常，请重试");
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("bv-cancel")) {
      $("bv-cancel").addEventListener("click", () => {
        clearInterval(state.bvEmailTimer);
        state.loginChallenge = null;
        $("dlg-bind-verify").open = false;
      });
    }
    const submitBindVerify = async () => {
      if (!state.loginChallenge) return;
      const ch = state.loginChallenge;
      const emailCode = ($("bv-email-code") ? $("bv-email-code").value : "").trim();
      const totpCode = ($("bv-totp-code") ? $("bv-totp-code").value : "").trim();
      if (ch.requireEmail && emailCode.length !== 6) {
        snack("请输入 6 位 QQ 邮箱验证码");
        return;
      }
      if (ch.requireTotp && totpCode.length !== 6) {
        snack("请输入 6 位 2FA 动态码");
        return;
      }
      const btn = $("bv-ok");
      btn.loading = true;
      try {
        const { data } = await apiJson("/api/v1/watch/bind/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            challengeId: ch.challengeId,
            emailCode,
            totpCode
          })
        });
        if (data && data.ok && data.watch) {
          clearInterval(state.bvEmailTimer);
          state.loginChallenge = null;
          await completeBindSuccess(data.watch, data.sessionToken || "");
        } else {
          snack(data && data.error ? data.error : "身份验证失败");
        }
      } catch (err) {
        snack("网络请求异常，请重试");
      } finally {
        btn.loading = false;
      }
    };
    if ($("bv-ok")) $("bv-ok").addEventListener("click", submitBindVerify);
    if ($("bv-email-code")) {
      $("bv-email-code").addEventListener("keydown", (e) => { if (e.key === "Enter") submitBindVerify(); });
    }
    if ($("bv-totp-code")) {
      $("bv-totp-code").addEventListener("keydown", (e) => { if (e.key === "Enter") submitBindVerify(); });
    }
    $("watches-add-btn").addEventListener("click", () => { $("dlg-bind").open = true; });
    $("dlg-bind-cancel").addEventListener("click", () => { $("dlg-bind").open = false; });
    if ($("dlg-bind-pwd-btn")) {
      $("dlg-bind-pwd-btn").addEventListener("click", async () => {
        if (await loginByPassword($("dlg-bind-acc").value, $("dlg-bind-pwd").value)) {
          $("dlg-bind-pwd").value = "";
          $("dlg-bind").open = false;
        }
      });
    }
    if ($("prof-pwd-save-btn")) {
      $("prof-pwd-save-btn").addEventListener("click", async () => {
        const acc = ($("prof-acc-name") && $("prof-acc-name").value || "").trim();
        const p1 = ($("prof-acc-pass") && $("prof-acc-pass").value) || "";
        const p2 = ($("prof-acc-pass2") && $("prof-acc-pass2").value) || "";
        if (!acc) { snack("请填写登录账号（4~24位字母/数字/下划线）"); return; }
        if (p1.length < 8) { snack("密码长度至少需要 8 位"); return; }
        if (p1 !== p2) { snack("两次输入的密码不一致"); return; }
        const btn = $("prof-pwd-save-btn");
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/profile/password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accountName: acc, password: p1 }),
          });
          if (data && data.ok) {
            if ($("prof-acc-pass")) $("prof-acc-pass").value = "";
            if ($("prof-acc-pass2")) $("prof-acc-pass2").value = "";
            if (data.profile) { state.profile = data.profile; syncProfileUI(); }
            snack("账号与登录密码已保存");
          } else {
            snack((data && data.error) || "保存失败");
          }
        } finally { btn.loading = false; }
      });
    }
    $("dlg-bind-open-scan").addEventListener("click", openQrScannerDialog);
    if ($("dlg-scan-retry")) $("dlg-scan-retry").addEventListener("click", openQrScannerDialog);
    if ($("dlg-scan-cap-btn") && $("dlg-scan-cap-inp")) {
      $("dlg-scan-cap-btn").addEventListener("click", () => $("dlg-scan-cap-inp").click());
      $("dlg-scan-cap-inp").addEventListener("change", (e) => {
        const f = e.target.files && e.target.files[0];
        e.target.value = "";
        if (f) scanQrFromFile(f);
      });
    }
    $("dlg-scan-close").addEventListener("click", () => { stopQrCamera(); $("dlg-scan").open = false; });
    $("dlg-scan").addEventListener("close", stopQrCamera);

    $("dlg-detail-close").addEventListener("click", () => { $("dlg-detail").open = false; });
    $("dlg-rename-cancel").addEventListener("click", () => { $("dlg-rename").open = false; });
    $("dlg-rename-ok").addEventListener("click", async () => {
      const alias = ($("dlg-rename-input").value || "").trim();
      const { data } = await apiJson("/api/v1/watch/rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: state.renameTargetToken, alias })
      });
      if (data && data.ok && data.watch) {
        const idx = state.watches.findIndex((x) => x.token === data.watch.token);
        if (idx >= 0) state.watches[idx] = Object.assign({}, state.watches[idx], data.watch);
        saveWatchState();
        syncShellVisibility();
        $("dlg-rename").open = false;
        snack("已重命名为 " + data.watch.alias);
        renderWatchesView();
      } else {
        snack(data && data.error ? data.error : "重命名失败");
      }
    });

    $("dlg-confirm-cancel").addEventListener("click", () => { $("dlg-confirm").open = false; });
    $("dlg-confirm-ok").addEventListener("click", () => {
      $("dlg-confirm").open = false;
      if (state.confirmCb) state.confirmCb();
    });

    $("nav-rail").addEventListener("change", (e) => {
      if (state._syncingNav || e.target !== $("nav-rail")) return;
      const nextV = e.target.value;
      if (nextV && nextV !== state.view) switchView(nextV);
    });
    $("nav-bar").addEventListener("change", (e) => {
      if (state._syncingNav || e.target !== $("nav-bar")) return;
      const nextV = e.target.value;
      if (nextV && nextV !== state.view) switchView(nextV);
    });
    $("rail-fab").addEventListener("click", () => switchView("upload"));
    if ($("lobby-search")) {
      let _v1CreatorTimer = null;
      const runV1CreatorSearch = async (rawQ) => {
        const kw = String(rawQ || "").trim();
        let strip = $("v1-creator-search-strip");
        if (!strip && $("lobby-grid") && $("lobby-grid").parentNode) {
          strip = document.createElement("div");
          strip.id = "v1-creator-search-strip";
          strip.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-bottom:16px;";
          $("lobby-grid").parentNode.insertBefore(strip, $("lobby-grid"));
        }
        if (!strip) return;
        if (!kw) { strip.innerHTML = ""; return; }
        try {
          const { data } = await apiJson(`/api/v1/authors/search?q=${encodeURIComponent(kw)}&limit=6`);
          const list = (data && data.authors) || [];
          if (!list.length) { strip.innerHTML = ""; return; }
          strip.innerHTML = `
            <div style="font-size:13px;font-weight:700;color:var(--pm-ink2);">相似创作者 (${list.length})</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;">
              ${list.map((a) => `
                <div class="tcs-creator-card" style="padding:12px 14px;">
                  <div class="tcs-creator-top" style="gap:10px;">
                    <img class="tpm-av" style="width:42px;height:42px;cursor:pointer;" src="${escHtml(a.avatarUrl || "/assets/logo_128.png")}" data-v1cs-go="${escHtml(a.publicId || a.token)}" alt="" />
                    <div style="min-width:0;flex:1;cursor:pointer;" data-v1cs-go="${escHtml(a.publicId || a.token)}">
                      <div style="font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(a.nickname || "创作者")}</div>
                      <div style="font-size:11.5px;color:var(--pm-ink3);">粉丝 ${Number(a.followersCount || 0)} · 作品 ${Number(a.worksCount || 0)}</div>
                    </div>
                    ${!a.isSelf ? `<button type="button" class="tpm-btn primary" style="height:28px;font-size:12px;padding:0 10px;" data-v1cs-pm="${escHtml(a.publicId || a.token)}">发私信</button>` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
          `;
          strip.querySelectorAll("[data-v1cs-go]").forEach((el) => {
            el.onclick = () => openAuthorProfile(el.dataset.v1csGo);
          });
          strip.querySelectorAll("[data-v1cs-pm]").forEach((el) => {
            el.onclick = () => {
              if (!isAuthenticated()) { enforceAuthGate("请先绑定手表登录后发私信"); return; }
              if (window.ToviPM) window.ToviPM.openDmWithUser(el.dataset.v1csPm, (tid) => { window.__toviPendingPmTid = tid; switchView("pm"); });
            };
          });
        } catch (_) {}
      };
      $("lobby-search").addEventListener("input", () => {
        clearTimeout(_v1CreatorTimer);
        _v1CreatorTimer = setTimeout(() => runV1CreatorSearch($("lobby-search").value), 260);
      });
    }
    if ($("top-profile-btn")) $("top-profile-btn").addEventListener("click", () => switchView("profile"));
    if ($("top-settings-btn")) $("top-settings-btn").addEventListener("click", () => switchView("settings"));
    if ($("author-back-btn")) $("author-back-btn").addEventListener("click", () => switchView("lobby"));
    if ($("prof-preview-home-btn")) $("prof-preview-home-btn").addEventListener("click", () => switchView("profile"));
    if ($("settings-nav-list")) {
      $("settings-nav-list").querySelectorAll(".settings-nav-item").forEach((btn) => {
        btn.addEventListener("click", () => setSettingsSection(btn.dataset.setSec || "account"));
      });
    }
    if ($("settings-open-guide-btn")) $("settings-open-guide-btn").addEventListener("click", openCompatGuideDialog);
    if ($("prof-social-tabs")) {
      $("prof-social-tabs").addEventListener("change", (e) => {
        const el = $("prof-social-tabs");
        if (el._syncingTabs) return;
        loadAuthorSubTab("my", el._authorToken || state.activeToken, e.target.value || "works", el._worksCache || []);
      });
    }
    if ($("auth-social-tabs")) {
      $("auth-social-tabs").addEventListener("change", (e) => {
        const el = $("auth-social-tabs");
        if (el._syncingTabs) return;
        loadAuthorSubTab("auth", el._authorToken || state.authorViewToken, e.target.value || "works", el._worksCache || []);
      });
    }
    if ($("msg-open-cfb-inbox-btn")) {
      $("msg-open-cfb-inbox-btn").addEventListener("click", openCreatorFeedbackInbox);
    }
    if ($("msg-mark-read-btn")) {
      $("msg-mark-read-btn").addEventListener("click", async () => {
        const { data } = await apiJson("/api/v1/notifications/read", { method: "POST" });
        if (data && data.ok) {
          state.notifications = state.notifications.map((x) => Object.assign({}, x, { read: true }));
          state.unreadCount = 0;
          renderNavBadges();
          renderMessagesList();
          snack("已全部标为已读");
        }
      });
    }
    if ($("msg-filter-chips")) {
      $("msg-filter-chips").querySelectorAll("mdui-chip").forEach((ch) => {
        ch.addEventListener("click", () => {
          state.msgFilter = ch.dataset.msgCat || "all";
          $("msg-filter-chips").querySelectorAll("mdui-chip").forEach((c2) => {
            c2.selected = (c2 === ch);
          });
          const pmHost = $("v1-pm-host");
          const msgList = $("msg-list");
          if (state.msgFilter === "pm") {
            if (msgList) msgList.classList.add("hidden");
            if (pmHost) {
              pmHost.classList.remove("hidden");
              if (window.ToviPM) window.ToviPM.mountWorkspace(pmHost, {});
            }
          } else {
            if (pmHost) pmHost.classList.add("hidden");
            if (msgList) msgList.classList.remove("hidden");
            renderMessagesList();
          }
        });
      });
    }
    if ($("lobby-go-rank")) {
      $("lobby-go-rank").addEventListener("click", () => {
        const curM = (window.ToviPlayUI && window.ToviPlayUI.getStoreMode) ? window.ToviPlayUI.getStoreMode() : "theme";
        rankState._initedStore = true;
        rankState.store = curM === "rpk" ? "rpk" : "theme";
        rankState.page = 1;
        if ($("rank-store-seg")) $("rank-store-seg").value = rankState.store;
        switchView("rank");
      });
    }
    $("lobby-go-upload").addEventListener("click", () => switchView("upload"));
    $("lobby-go-diy").addEventListener("click", () => switchView("diy"));
    $("active-watch-chip").addEventListener("click", () => switchView("watches"));

    let searchTimer = null;
    $("lobby-search").addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.lobbyQuery = (e.target.value || "").trim();
        state.lobbyPage = 1;
        loadLobby();
        loadAuthorSearchPanel(state.lobbyQuery);
      }, 260);
    });
    $("lobby-sort").addEventListener("change", (e) => {
      state.lobbySort = e.target.value || "default";
      state.lobbyPage = 1;
      loadLobby();
    });
    if ($("lobby-compat-switch")) {
      $("lobby-compat-switch").addEventListener("change", (e) => {
        state.lobbyCompatOnly = Boolean(e.target.checked);
        state.lobbyPage = 1;
        loadLobby();
      });
    }
    $("lobby-prev").addEventListener("click", () => {
      if (state.lobbyPage > 1) { state.lobbyPage--; loadLobby(); }
    });
    $("lobby-next").addEventListener("click", () => {
      if (state.lobbyPage < (state.lobbyMaxPage || 1)) {
        state.lobbyPage++;
        loadLobby();
      }
    });
    attachInlinePageJump("lobby-page-info", () => state.lobbyPage, () => state.lobbyMaxPage || 1, (p) => {
      state.lobbyPage = p;
      loadLobby();
    });
    $("lobby-batch-toggle").addEventListener("click", () => {
      state.batchMode = !state.batchMode;
      if (!state.batchMode) state.selectedBatch = [];
      syncBatchBar();
      loadLobby();
    });
    $("lobby-batch-exit").addEventListener("click", () => {
      state.batchMode = false;
      state.selectedBatch = [];
      syncBatchBar();
      loadLobby();
    });
    $("lobby-batch-push").addEventListener("click", async () => {
      if (!state.selectedBatch.length) {
        snack("请先在下方点选要推送的资源");
        return;
      }
      if (!state.activeToken) {
        snack("请先绑定手表");
        return;
      }
      const r = await apiJson("/api/v1/push/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemIds: state.selectedBatch, targetTokens: [state.activeToken] })
      });
      if (r.data && r.data.ok) {
        snack(`已批量推送 ${r.data.pushedCount || state.selectedBatch.length} 项到当前手表`);
        state.batchMode = false;
        state.selectedBatch = [];
        syncBatchBar();
        loadLobby();
      } else {
        snack(r.data && r.data.error ? r.data.error : "批量推送失败");
      }
    });

    $("up-kind-group").addEventListener("change", (e) => {
      state.upKind = e.target.value || "font";
      state.upFile = null;
      $("up-dz-title").textContent = "点击或拖拽文件到此区域";
      $("up-dz-sub").textContent = "支持纯手工标准校验";
      $("up-dz-preview").classList.add("hidden");
      $("up-dz-icon").classList.remove("hidden");
      if ($("up-inspect-box")) $("up-inspect-box").classList.add("hidden");
      setUpHint();
    });
    setUpHint();
    bindDropzone("up-dropzone", "up-file-raw", handleSelectedUploadFile);
    $("up-submit-btn").addEventListener("click", submitUpload);

    if (window.ToviDiyEditor) {
      state.diyStudio = window.ToviDiyEditor.create({
        onNotify: snack,
        onSubmit: submitDiyLayoutPayload
      });
      state.diyStudio.initDOM();
    }
    if (window.ToviStudioModules) {
      state.studio = window.ToviStudioModules.create({
        apiJson: async (url, o) => {
          const opts = Object.assign({}, o || {});
          if (typeof opts.body === "string") {
            opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
          }
          const r = await apiJson(url, opts);
          return r.data || { ok: false, error: "请求失败" };
        },
        notify: snack,
        getWatches: () => state.watches,
        getActiveToken: () => state.activeToken,
        getDialEditor: () => state.diyStudio,
        onPublished: async (item) => {
          await loadMeta();
          if (item && item.id) openItemDetail(item.id);
        }
      });
      state.studio.initDOM();
    }
    if ($("diy-code-reset-conf-btn")) {
      $("diy-code-reset-conf-btn").addEventListener("click", () => {
        if (state.diyStudio && state.diyStudio.state) {
          state.diyStudio.state.rawDialConf = "";
          state.diyStudio.renderAll();
          snack("已清空自定义 DialConf");
        }
      });
    }
    if ($("watches-reinstall-favs-btn")) {
      $("watches-reinstall-favs-btn").addEventListener("click", async () => {
        const btn = $("watches-reinstall-favs-btn");
        if (!state.activeToken) return snack("请先绑定手表");
        if (!state.favorites.length) return snack("收藏夹暂无作品");
        if (btn.loading) return;
        btn.loading = true;
        try {
          const r = await apiJson("/api/v1/push/batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemIds: state.favorites.slice(0, 30), targetTokens: [state.activeToken] })
          });
          if (r.data && r.data.ok) {
            snack(`已将收藏夹 ${r.data.pushedCount || state.favorites.length} 项作品推送至当前手表！`);
            renderWatchesView();
          } else {
            snack((r.data && r.data.error) || "推送收藏夹失败");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("watch-diag-refresh-btn")) {
      $("watch-diag-refresh-btn").addEventListener("click", () => {
        if (state.activeToken) loadWatchDiagPanel(state.activeToken);
      });
    }
    if ($("watch-diag-copy-btn")) {
      $("watch-diag-copy-btn").addEventListener("click", async () => {
        const txt = JSON.stringify(state._lastDiagDump || {}, null, 2);
        try { await navigator.clipboard.writeText(txt); snack("已复制自检诊断摘要"); } catch (e) { snack("复制失败"); }
      });
    }

    $("inbox-refresh-btn").addEventListener("click", renderWatchesView);
    $("mine-refresh-btn").addEventListener("click", renderWatchesView);
    if ($("history-refresh-btn")) $("history-refresh-btn").addEventListener("click", renderWatchesView);
    $("copy-rpk-url-btn").addEventListener("click", async () => {
      const url = location.origin + "/rpk/latest.rpk";
      try { await navigator.clipboard.writeText(url); snack("已复制下载地址：" + url); } catch (e) { snack(url); }
    });
    if ($("top-guide-btn")) $("top-guide-btn").addEventListener("click", openCompatGuideDialog);
    if ($("up-guide-link")) $("up-guide-link").addEventListener("click", openCompatGuideDialog);
    if ($("dlg-compat-close")) $("dlg-compat-close").addEventListener("click", () => { $("dlg-compat-guide").open = false; });
    if ($("set-go-apply-btn")) $("set-go-apply-btn").addEventListener("click", () => switchView("apply"));
    bindApplyCenterEvents();

    await loadMeta();

    // Handle ?bind=XXXXXXXX auto-bind from QR scan
    const qp = new URLSearchParams(location.search);
    const qrTok = normalizeTok(qp.get("bind") || "");
    if (qrTok.length === 8) {
      history.replaceState({}, "", location.pathname);
      await bindToken(qrTok);
    } else {
      syncShellVisibility();
      if (state.watches.length) {
        await refreshAllBoundWatches();
        loadLobby();
      } else {
        // Guest preview mode: immediately load public storefront catalog & RPK apps for browsing & public downloads
        loadLobby();
      }
    }
  }

  async function openCompatGuideDialog() {
    const dlg = $("dlg-compat-guide");
    const body = $("compat-guide-body");
    if (!dlg || !body) return;
    body.innerHTML = `<div style="padding:18px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">正在加载实机兼容矩阵...</div>`;
    dlg.open = true;
    try {
      const { data } = await apiJson("/api/v1/compat-guide");
      if (!data || !data.ok) {
        body.innerHTML = `<div style="padding:16px;">暂无法读取兼容指南，请稍后重试。</div>`;
        return;
      }
      const cell = (v) => {
        if (v === true) return `<span class="compat-pill-ok">支持</span>`;
        if (v === "safe") return `<span class="compat-pill-ok">安全</span>`;
        if (v === "warn") return `<span class="compat-pill-warn">风险提示</span>`;
        return `<span class="compat-pill-no">不支持</span>`;
      };
      const rows = (data.models || []).map((m) => `
        <tr>
          <td><b>${escHtml(m.model)}</b><div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(m.firmware)}</div></td>
          <td>${cell(m.dial)}</td>
          <td>${cell(m.gifDial)}</td>
          <td>${cell(m.icon)}</td>
          <td>${cell(m.font)}</td>
          <td>${cell(m.themeBuiltIn)}</td>
          <td>${cell(m.themeCombo)}</td>
          <td>${cell(m.album)}</td>
        </tr>
      `).join("");
      const notes = (data.models || []).map((m) => `<div><b>${escHtml(m.model)}</b>：${escHtml(m.notes)}</div>`).join("");
      const guides = (data.guides || []).map((g) => `<div class="compat-note-card"><div style="font-weight:700;margin-bottom:4px;">${escHtml(g.title)}</div><div>${escHtml(g.body)}</div></div>`).join("");
      body.innerHTML = `
        <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(data.summary || "")}</div>
        <div class="compat-table-wrap">
          <table class="compat-table">
            <thead>
              <tr><th>机型 / 固件</th><th>表盘</th><th>GIF</th><th>图标</th><th>字体</th><th>内置主题</th><th>整套</th><th>相册直装</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="compat-note-card" style="display:flex;flex-direction:column;gap:6px;">${notes}</div>
        ${guides}
      `;
    } catch (e) {
      body.innerHTML = `<div style="padding:16px;">加载异常：${escHtml(e.message || e)}</div>`;
    }
  }

  // ==================== Developer Badge & Sub-Admin Application Center ====================
  let selectedApplyBadgeType = "creator_l4";

  const LEGAL_AGREEMENTS = {
    sub_admin: {
      title: "《Tovi Play 后台管理员安全、保密与权责合规协议》",
      checkboxId: "af-a-pledge",
      body: `【重要法律声明】
本协议由申请成为 Tovi Play 后台子管理员的自然人（以下简称“申请人”或“子管理员”）与 Tovi Play 运营团队（以下简称“Tovi 工作室”或“平台”）共同订立。请申请人审慎逐条阅读本协议全部条款；一经勾选同意并提交申请，即视为您具备相应的民事行为能力（未成年人须在法定监护人知情并同意下阅读签署），并自愿接受本协议项下全部法律义务与平台治理规则约束。

第一条 法律依据与身份定性
1.1 本协议严格依据《中华人民共和国民法典》《中华人民共和国网络安全法》《中华人民共和国数据安全法》《中华人民共和国个人信息保护法》及《未成年人网络保护条例》等相关法律法规制定。
1.2 子管理员系基于社区共建精神接受平台有限授权的志愿社区治理协作者，与 Tovi 工作室之间不构成《中华人民共和国劳动法》《中华人民共和国劳动合同法》项下的劳动关系、劳务派遣关系或合伙关系。平台有权依据社区安全需要随时调整、暂停或永久吊销该授权。

第二条 分级权限边界与严禁越权/提权/逃逸
2.1 子管理员仅享有平台明确授予的常规内容治理权限（包括：审批开发者认证标签申请、按规范下架违规作品、审核违规评论、执行合规用户禁言、使用本管理员专属署名账号发布过检作品等）。
2.2 子管理员严禁以任何技术或非技术手段尝试越权访问超级管理员或服务器命令行最高管理员专属功能（包括但不限于：审批后台管理员申请、批量下载全站资源、访问服务器控制台、篡改或撤销审计日志、篡改“Tovi工作室”官方主体资料或冒充官方工作室署名）。
2.3 严禁对后台接口实施未授权探测、重放攻击、参数注入、越权提权、权限逃逸或滥用后台辅助功能。

第三条 隐蔽入口、高安全凭据与 24 小时失效机制
3.1 审批通过后，平台将向申请人 QQ 邮箱私密发放：专属隐蔽后台入口地址、16 位登录 ID 及 32 位登录密钥。上述信息均属于平台核心机密，严禁向任何第三方转发、截图传播、公开张贴或共享共用。
3.2 初始 16+32 凭据自审批通过之时起严格仅在 24 小时内有效；逾期未首次登录的，系统将自动永久销毁凭据，申请人须重新提交申请。
3.3 首次登录后，子管理员应当立即在后台「安全设置」中绑定独立于官网个人中心的后台专属 QQ 邮箱与后台专属 2FA 动态口令（ToviAdmin）。系统将自动私密绑定申请人手表，遇异常网络环境或敏感操作时须使用本人设备摄像头扫描手表二维码核验身份，严禁尝试伪造或绕过扫码核验。

第四条 个人信息、隐私及未成年人网络保护保密义务
4.1 鉴于 Tovi Play 面向大量使用儿童智能手表的未成年人用户，子管理员在履职期间须严格履行《中华人民共和国个人信息保护法》与《未成年人网络保护条例》规定的最高级别保护义务。
4.2 子管理员严禁利用管理权限收集、查询、导出、截屏留存、交易、泄露或向任何第三方披露用户的手表绑定识别码、QQ 邮箱、IP 地址、设备标识、评论隐私、申诉记录或未公开作品数据。
4.3 本保密义务不因管理员身份到期、主动退出、被封禁或被吊销而终止，在离任后持续永久有效。

第五条 公正履职、强制留痕与超管撤销机制
5.1 下架任何作品、删除评论或禁言用户均须基于客观事实与社区规范，填写清晰、礼貌且真实的处理理由，不得公报私仇、恶意批量下架、偏袒亲友或滥用职权打压创作者。
5.2 子管理员在后台的一切登录、浏览敏感接口、审批、下架、禁言及安全事件均实时写入不可篡改的 SHA-256 哈希链审计日志，超级管理员有权审查全部操作并在发现不当时一键撤销回滚。

第六条 异常风控封禁、申诉通道与法律责任
6.1 后台内置反提权与异常行为交叉验证引擎。一旦检测到越权探测、高频异常下架、AI 反代滥用、伪造署名或逃逸尝试，系统有权不经事先通知直接封禁子管理员账号（常规封禁最长 144 小时，严重提权或逃逸行为直接永久封禁）并强制踢出全部在线会话。
6.2 超级管理员亦有权根据实际违规情节直接对子管理员处以 1~144 小时自定义封禁、永久封禁或永久吊销权限。被封禁子管理员如认为存在误判，可通过登录门户提交书面申诉，由超级管理员人工复核裁定。
6.3 如子管理员存在故意窃取或泄露用户个人信息、恶意破坏平台数据、非法侵入计算机信息系统、造成平台或第三方重大经济与商誉损失等违法犯罪行为的，依据《中华人民共和国民法典》《中华人民共和国网络安全法》及《中华人民共和国刑法》第 253 条之一、第 285 条、第 286 条之规定，平台有权固定不可篡改审计链与服务器日志证据，依法追究其民事赔偿责任，并向公安机关网络安全保卫部门报案处理。

第七条 协议生效与争议解决
7.1 本协议自申请人勾选“已完整阅读并同意签署”并提交申请表之时生效。
7.2 因本协议引起的或与本协议有关的任何争议，双方应首先友好协商解决；协商不成的，适用中华人民共和国法律（不含冲突规范），并提交平台运营方所在地有管辖权的人民法院依法诉讼解决。`,
    },
    dev_pledge: {
      title: "《Tovi Play 认证开发者安全规范与原创合规承诺书》",
      checkboxId: "af-d-pledge",
      body: `【开发者合规与安全承诺】
依据《中华人民共和国著作权法》《中华人民共和国网络安全法》《中华人民共和国民法典》及《未成年人网络保护条例》，申请 Tovi Play 认证开发者标签的申请人郑重作出如下承诺：

一、原创与知识产权合规
1. 本人提交认证所列举之代表作品、表盘配置（DialConf）、字体包、图标集、壁纸及代码工坊作品均系本人原创或已取得合法有效授权，绝不抄袭、盗搬、恶意篡改他人成果或侵犯第三方注册商标、肖像权与著作权。
2. 如因本人作品引发任何知识产权纠纷，由本人独立承担全部法律与赔偿责任，平台有权立即下架相关作品并撤销认证标签。

二、手表固件安全与防崩溃规范
1. 本人严格遵守智能手表固件安全规范（包括无非法路径遍历、无恶意损坏系统分区文件、无导致手表黑屏/死循环重启的未校验遮罩或异常二进制包体）。
2. 严禁利用代码工坊、自定义表盘、字体或社区评论传播任何违禁信息、恶意脚本、诱导未成年人消费或危害儿童身心健康的内容。

三、认证动态核查与撤销机制
1. 开发者认证标签并非终身制；如本人后续存在严重违规上传、冒用官方名义牟利、多次触发社区安全禁言或提供虚假认证材料等情形，平台管理员有权核查后撤销认证标签并将处理记录留痕公示。`,
    },
  };

  function openLegalAgreementModal(docKey) {
    const doc = LEGAL_AGREEMENTS[docKey];
    const dlg = $("dlg-legal-doc");
    if (!doc || !dlg) return;
    dlg.headline = doc.title;
    $("dlg-legal-body").textContent = doc.body;
    $("dlg-legal-cancel").onclick = () => { dlg.open = false; };
    $("dlg-legal-agree").onclick = () => {
      const cb = $(doc.checkboxId);
      if (cb) cb.checked = true;
      dlg.open = false;
      snack("已确认阅读并勾选同意该法律协议");
    };
    dlg.open = true;
  }

  function switchApplyBadgeType(btype) {
    selectedApplyBadgeType = btype;
    const titles = {
      creator_l4: ["优质创作者认证申请表（紫标）", "核验原创作品 ID、创作领域与素材版权声明，最高等级/超级/子管理员均可审批。"],
      dev_l3: ["认证开发者申请表（绿标）", "核验快应用/代码工坊/固件工具技术栈与真实技术贡献，需签署安全合规承诺。"],
      core_l2: ["核心认证申请表（蓝标）", "面向深度贡献者，需详述多机型实机测试、深度技术适配或官方精选供稿等核心成果。"],
      official_l1: ["1 级「官方认证」极严申请表（金标 · 仅超管审批）", "面向官方核心团队、知名开源手表项目维护者或合作组织，须提供主体信息、≥2 外部背书、公开归属核验方案及全部三项安全合规承诺。"],
    };
    document.querySelectorAll("#apply-tier-cards .apply-tier-card").forEach((el) => {
      el.classList.toggle("active", el.dataset.badgeType === btype);
    });
    ["creator_l4", "dev_l3", "core_l2", "official_l1"].forEach((k) => {
      const f = $("apply-form-" + k);
      if (f) f.classList.toggle("hidden", k !== btype);
    });
    if ($("apply-dev-form-title")) $("apply-dev-form-title").textContent = (titles[btype] || titles.creator_l4)[0];
    if ($("apply-dev-form-desc")) $("apply-dev-form-desc").textContent = (titles[btype] || titles.creator_l4)[1];
  }

  async function loadMyApplications() {
    const box = $("apply-mine-list");
    if (!box) return;
    box.innerHTML = `<div class="empty-tip">正在读取申请记录...</div>`;
    try {
      const { data } = await apiJson("/api/v1/applications/mine");
      const arr = (data && data.ok && Array.isArray(data.applications)) ? data.applications : [];
      if (!arr.length) {
        box.innerHTML = `<div class="empty-tip">您暂未提交过开发者认证或子管理员申请</div>`;
        return;
      }
      const stMap = {
        pending: ["待审核", "#B45309", "#FEF3C7"],
        approved: ["已通过", "#047857", "#D1FAE5"],
        rejected: ["已驳回", "#B91C1C", "#FEE2E2"],
      };
      box.innerHTML = arr.map((a) => {
        const [stLbl, stFg, stBg] = stMap[a.status] || [a.status, "#334155", "#E2E8F0"];
        const kindLbl = a.kind === "sub_admin" ? "后台子管理员招募" : `开发者认证 · ${a.badgeName || a.badgeType}`;
        return `
          <div class="surface-panel" style="gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div style="font-weight:700;font-size:15px;">${escHtml(kindLbl)}</div>
              <span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;color:${stFg};background:${stBg};">${stLbl}</span>
            </div>
            <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">
              申请单号：${escHtml(a.id)} · 提交时间：${escHtml(a.createdAtText || "")}
            </div>
            ${a.reviewNote ? `<div style="font-size:13px;padding:8px 12px;border-radius:10px;background:rgb(var(--mdui-color-surface-container));">审批备注（${escHtml(a.reviewedByName || "管理员")}）：${escHtml(a.reviewNote)}</div>` : ""}
          </div>
        `;
      }).join("");
    } catch (e) {
      box.innerHTML = `<div class="empty-tip">加载失败：${escHtml(e.message || e)}</div>`;
    }
  }

  function bindApplyCenterEvents() {
    const tabs = $("apply-tabs");
    if (tabs) {
      tabs.addEventListener("change", () => {
        const v = tabs.value || "dev";
        ["dev", "admin", "mine"].forEach((k) => {
          const p = $("apply-pane-" + k);
          if (p) p.classList.toggle("hidden", k !== v);
        });
        if (v === "mine") loadMyApplications();
      });
    }
    document.querySelectorAll("#apply-tier-cards .apply-tier-card").forEach((el) => {
      el.addEventListener("click", () => switchApplyBadgeType(el.dataset.badgeType));
    });
    if ($("btn-read-dev-legal")) $("btn-read-dev-legal").addEventListener("click", () => openLegalAgreementModal("dev_pledge"));
    if ($("btn-read-admin-legal")) $("btn-read-admin-legal").addEventListener("click", () => openLegalAgreementModal("sub_admin"));
    if ($("apply-mine-refresh")) $("apply-mine-refresh").addEventListener("click", loadMyApplications);

    if ($("apply-dev-submit-btn")) {
      $("apply-dev-submit-btn").addEventListener("click", async () => {
        const btn = $("apply-dev-submit-btn");
        let payload = { kind: "developer_badge", badgeType: selectedApplyBadgeType };
        if (selectedApplyBadgeType === "creator_l4") {
          payload.workIds = ($("af-c-works").value || "").trim();
          payload.specialty = ($("af-c-spec").value || "").trim();
          payload.originalityStatement = ($("af-c-orig").value || "").trim();
          payload.portfolioHighlight = ($("af-c-hl").value || "").trim();
          payload.contactEmail = ($("af-c-email").value || "").trim();
        } else if (selectedApplyBadgeType === "dev_l3") {
          payload.techStack = ($("af-d-stack").value || "").trim();
          payload.repoOrWorkLinks = ($("af-d-links").value || "").trim();
          payload.technicalContribution = ($("af-d-contrib").value || "").trim();
          payload.contactEmail = ($("af-d-email").value || "").trim();
          payload.securityPledge = !!$("af-d-pledge").checked;
        } else if (selectedApplyBadgeType === "official_l1") {
          payload.orgType = ($("af-o-orgtype").value || "").trim();
          payload.orgName = ($("af-o-orgname").value || "").trim();
          payload.leaderName = ($("af-o-leader").value || "").trim();
          payload.publicProofLinks = ($("af-o-links").value || "").trim();
          payload.representativeWorks = ($("af-o-works").value || "").trim();
          payload.ownershipVerification = ($("af-o-verify").value || "").trim();
          payload.securityResponsePlan = ($("af-o-secplan").value || "").trim();
          payload.detailedStatement = ($("af-o-stmt").value || "").trim();
          payload.contactEmail = ($("af-o-email").value || "").trim();
          payload.pledgeOriginal = Boolean($("af-o-p1") && $("af-o-p1").checked);
          payload.pledgeAudit = Boolean($("af-o-p2") && $("af-o-p2").checked);
          payload.pledgeAccountSecurity = Boolean($("af-o-p3") && $("af-o-p3").checked);
        } else {
          payload.contributionType = ($("af-k-type").value || "").trim();
          payload.evidenceSummary = ($("af-k-evid").value || "").trim();
          payload.referenceOrHistory = ($("af-k-ref").value || "").trim();
          payload.detailedStatement = ($("af-k-stmt").value || "").trim();
          payload.contactEmail = ($("af-k-email").value || "").trim();
        }
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/applications/submit", { method: "POST", body: JSON.stringify(payload) });
          if (data && data.ok) {
            snack(data.message || "认证申请已提交");
            if (tabs) { tabs.value = "mine"; tabs.dispatchEvent(new Event("change")); }
          } else {
            snack((data && data.error) || "提交失败，请检查必填项");
          }
        } finally {
          btn.loading = false;
        }
      });
    }

    if ($("apply-admin-submit-btn")) {
      $("apply-admin-submit-btn").addEventListener("click", async () => {
        const btn = $("apply-admin-submit-btn");
        const payload = {
          kind: "sub_admin",
          desiredAdminName: ($("af-a-name").value || "").trim(),
          qqEmail: ($("af-a-email").value || "").trim(),
          onlineSchedule: ($("af-a-sched").value || "").trim(),
          experience: ($("af-a-exp").value || "").trim(),
          scenarioAnswer: ($("af-a-scen").value || "").trim(),
          securityPledge: !!$("af-a-pledge").checked,
        };
        btn.loading = true;
        try {
          const { data } = await apiJson("/api/v1/applications/submit", { method: "POST", body: JSON.stringify(payload) });
          if (data && data.ok) {
            snack("子管理员申请已提交，审批结果将通知您的消息中心与 QQ 邮箱");
            if (tabs) { tabs.value = "mine"; tabs.dispatchEvent(new Event("change")); }
          } else {
            snack((data && data.error) || "提交失败，请检查申请表必填项");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
  }

  window.ToviAppBridge = {
    apiJson,
    snack,
    isAuthenticated,
    getActiveToken: () => state.activeToken,
    getActiveWatch,
    getWatches: () => state.watches || [],
    getCurrentNickname: () => (state.profile && state.profile.nickname) || (getActiveWatch() && getActiveWatch().alias) || "",
    renderLevelPill,
    switchView,
    openAuthorPage: openAuthorProfile,
    setSettingsSection,
    createResourceCard,
    openItemDetail,
    loadAuthorSearchPanel,
  };

  let _repCtx = { itemId: "", itemType: "theme", itemName: "", selected: new Set(), evidenceUrls: [] };
  let _aplEvidenceUrls = [];
  let _repMetaCache = null;

  async function ensureReportMeta() {
    if (_repMetaCache) return _repMetaCache;
    const r = await apiJson("/api/v1/reports/meta");
    if (r.data && r.data.ok) _repMetaCache = r.data;
    return _repMetaCache || { themeReasons: [], rpkReasons: [], appealCategories: [] };
  }

  function renderEvidencePreviews(boxEl, urls, onRemove) {
    if (!boxEl) return;
    boxEl.innerHTML = urls.map((u, idx) => `
      <div style="position:relative;width:64px;height:64px;border-radius:8px;overflow:hidden;border:1px solid rgba(var(--mdui-color-outline-variant),0.6);">
        <img src="${escHtml(u)}" style="width:100%;height:100%;object-fit:cover;" />
        <button type="button" data-ev-rm="${idx}" style="position:absolute;top:2px;right:2px;width:18px;height:18px;border:none;border-radius:9px;background:rgba(0,0,0,0.72);color:#fff;font-size:11px;cursor:pointer;line-height:1;">×</button>
      </div>
    `).join("");
    boxEl.querySelectorAll("[data-ev-rm]").forEach((b) => {
      b.onclick = () => onRemove(Number(b.dataset.evRm));
    });
  }

  function openRpkHistoryListDialog(it, isLockedDet, webDlBlocked) {
    const dlg = $("dlg-rpk-history");
    const body = $("dlg-rpk-history-body");
    if (!dlg || !body) return;
    const versions = Array.isArray(it.versions) ? it.versions : [];
    const canEnterDetail = Boolean(it.allowHistoryDownload !== false || it.canDownloadHistory || it.isOwner);
    dlg.setAttribute("headline", `${it.name || "RPK 应用"} · 历史版本（${versions.length}）`);
    body.innerHTML = `
      <div style="font-size:12.5px;padding:8px 12px;border-radius:10px;background:rgb(var(--mdui-color-surface-container));color:rgb(var(--mdui-color-on-surface-variant));line-height:1.5;">
        当前最新版本：<b>v${escHtml(it.versionName || "1.0.0")} (code ${Number(it.versionCode || 1)})</b>
        ${canEnterDetail
          ? " · 点击下方任意历史版本可查看独立详情、版本检测与下载"
          : " · <b style='color:#B45309;'>作者已关闭历史版本下载</b>（仅可查看版本清单，点击条目将提示不可进入详情下载）"}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:56vh;overflow:auto;">
        ${versions.map((v, idx) => `
          <div class="rpk-hist-item-card" data-hv-idx="${idx}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));border:1px solid rgba(128,128,128,.16);cursor:pointer;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <b style="font-size:14px;">v${escHtml(v.versionName || "1.0.0")}</b>
                <span style="font-size:11.5px;padding:1px 7px;border-radius:999px;background:rgba(var(--mdui-color-primary),.12);color:rgb(var(--mdui-color-primary));">code ${Number(v.versionCode || 0)}</span>
                <span style="font-size:11.5px;opacity:.72;">${fmtByteSize(v.sizeBytes)}</span>
                ${!canEnterDetail ? `<span style="font-size:11px;padding:1px 6px;border-radius:999px;background:rgba(217,119,6,.14);color:#B45309;">未公开下载</span>` : ""}
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(v.changelog || "历史迭代版本")}</div>
              <div style="font-size:11px;opacity:.65;margin-top:2px;">发布时间：${escHtml(v.updatedAtText || "历史存档")}</div>
            </div>
            <span style="font-size:12px;font-weight:700;color:rgb(var(--mdui-color-primary));flex-shrink:0;">详情 →</span>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelectorAll("[data-hv-idx]").forEach((row) => {
      row.onclick = () => {
        const v = versions[Number(row.dataset.hvIdx)];
        if (!v) return;
        if (!canEnterDetail) {
          if (window.ToviUiModal && window.ToviUiModal.alert) {
            window.ToviUiModal.alert({
              title: "不可查看历史版本详情",
              message: "作者已关闭该作品的历史版本下载权限，因此无法进入任意历史版本详情以获取下载。",
            });
          } else {
            snack("作者已关闭历史版本下载，无法进入历史版本详情以获取下载");
          }
          return;
        }
        openRpkHistVersionDetailDialog(it, v, isLockedDet, webDlBlocked);
      };
    });
    if ($("dlg-rpk-history-close")) $("dlg-rpk-history-close").onclick = () => { dlg.open = false; };
    dlg.open = true;
  }

  function openRpkHistVersionDetailDialog(it, v, isLockedDet, webDlBlocked) {
    const dlg = $("dlg-rpk-hist-detail");
    const body = $("dlg-rpk-hist-detail-body");
    if (!dlg || !body) return;
    const latestCode = Number(it.versionCode || 0);
    const vCode = Number(v.versionCode || 0);
    const delta = Math.max(0, latestCode - vCode);
    const verCheckText = delta > 0
      ? `检测到此版本为旧版（比当前最新 v${escHtml(it.versionName)} 低 ${delta} 个版本代号），最低快应用平台版本：${Number(v.minPlatformVersion || it.minPlatformVersion || 1050)}。`
      : `与当前最新版本代号一致（最低平台版本：${Number(v.minPlatformVersion || it.minPlatformVersion || 1050)}）。`;
    const hvUrl = v.rpkUrl || v.rpkFallbackUrl || "";
    const hvFb = v.rpkFallbackUrl && v.rpkFallbackUrl !== hvUrl ? v.rpkFallbackUrl : "";
    const cPriceDet = Math.max(0, Number(it.creditPrice || 0));
    dlg.setAttribute("headline", `${it.name || "RPK"} · v${v.versionName || "1.0.0"}`);
    body.innerHTML = `
      <div style="display:flex;gap:12px;align-items:center;">
        <img src="${escHtml(it.iconUrl || "/assets/logo_128.png")}" style="width:52px;height:52px;border-radius:13px;object-fit:cover;flex-shrink:0;" alt="" />
        <div style="min-width:0;">
          <div style="font-size:16px;font-weight:800;">${escHtml(it.name || it.id)} <span style="font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(var(--mdui-color-primary),.12);color:rgb(var(--mdui-color-primary));">历史版本 v${escHtml(v.versionName || "1.0.0")}</span></div>
          <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;">包名：${escHtml(it.packageName || "-")} · code ${vCode} · ${fmtByteSize(v.sizeBytes)} · ${Number(v.fileCount || 0)} 个文件</div>
          <div style="font-size:11.5px;opacity:.7;margin-top:2px;">归档时间：${escHtml(v.updatedAtText || "历史存档")}</div>
        </div>
      </div>
      <div style="padding:10px 12px;border-radius:12px;background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.22);font-size:12.5px;line-height:1.55;">
        <b>版本检测：</b>${verCheckText}
      </div>
      <div class="tp-sec-block" style="margin:0;">
        <div class="tp-sec-title">作品介绍</div>
        <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(v.desc || it.desc || "手表快应用历史版本")}</div>
      </div>
      <div class="tp-sec-block" style="margin:0;">
        <div class="tp-sec-title">此版本更新日志</div>
        <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(v.changelog || "无更新说明")}</div>
      </div>
      ${v.sha256 ? `<div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));word-break:break-all;"><b>SHA-256：</b><code>${escHtml(v.sha256)}</code></div>` : ""}
      <div class="tp-sec-block" style="margin:0;">
        <div class="tp-sec-title">此版本声明权限</div>
        <div class="tp-perm-wrap">${(v.permissions || []).map((p) => `<span class="tp-perm-pill">${escHtml(p)}</span>`).join("") || `<span style="font-size:12px;opacity:.7;">无特殊敏感权限声明</span>`}</div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:4px;">
        ${webDlBlocked
          ? `<div class="det-nodl-badge" style="width:100%;">作者已开启原包保护：官网不提供公开下载链接，请在手表端进入历史版本安装</div>`
          : (isLockedDet
            ? `<mdui-button id="det-hv-unlock-btn" variant="filled">消耗 ${cPriceDet} Credit 解锁主作品后下载</mdui-button>`
            : (hvUrl
              ? `<mdui-button variant="filled" href="${escHtml(hvUrl)}" target="_blank"><span slot="icon" class="tovi-ic" data-icon="download"></span>下载 v${escHtml(v.versionName)} (.rpk)</mdui-button>${hvFb ? `<mdui-button variant="outlined" size="small" href="${escHtml(hvFb)}" target="_blank">备用直链</mdui-button>` : ""}`
              : `<span style="font-size:12.5px;opacity:.7;">该历史版本暂无可用下载链接</span>`))
        }
      </div>
    `;
    mountIcons(body);
    const unlockBtn = $("det-hv-unlock-btn");
    if (unlockBtn) {
      unlockBtn.onclick = () => {
        if (window.ToviCreditLegal && window.ToviCreditLegal.confirmAndPurchase) {
          window.ToviCreditLegal.confirmAndPurchase(it, () => {
            dlg.open = false;
            if ($("dlg-rpk-history")) $("dlg-rpk-history").open = false;
            openItemDetail(it.id);
          });
        }
      };
    }
    if ($("dlg-rpk-hist-detail-back")) $("dlg-rpk-hist-detail-back").onclick = () => { dlg.open = false; };
    if ($("dlg-rpk-hist-detail-close")) $("dlg-rpk-hist-detail-close").onclick = () => {
      dlg.open = false;
      if ($("dlg-rpk-history")) $("dlg-rpk-history").open = false;
    };
    dlg.open = true;
  }

  async function uploadEvidenceFiles(fileList, targetArr, previewBox) {
    for (const f of Array.from(fileList || [])) {
      if (targetArr.length >= 4) { snack("最多上传 4 张证据截图"); break; }
      const fd = new FormData();
      fd.append("file", f);
      const r = await apiJson("/api/v1/reports/evidence", { method: "POST", body: fd });
      if (r.data && r.data.ok && r.data.url) {
        targetArr.push(r.data.url);
      } else {
        snack((r.data && r.data.error) || "截图上传失败");
      }
    }
    const onDelEvidence = (i) => {
      targetArr.splice(i, 1);
      renderEvidencePreviews(previewBox, targetArr, onDelEvidence);
    };
    renderEvidencePreviews(previewBox, targetArr, onDelEvidence);
  }

  async function openReportDialog(it, itemType) {
    if (!state.activeToken) { snack("请先绑定手表账号后再举报"); return; }
    const dlg = $("dlg-report");
    if (!dlg) return;
    const itype = itemType === "rpk" ? "rpk" : "theme";
    _repCtx = { itemId: it.id, itemType: itype, itemName: it.name || it.id, selected: new Set(), evidenceUrls: [] };
    if ($("rep-target-banner")) $("rep-target-banner").textContent = `举报目标（${itype === "rpk" ? "RPK 快应用" : "主题作品"}）：${_repCtx.itemName}（${it.id}）`;
    if ($("rep-custom")) $("rep-custom").value = "";
    if ($("rep-detail")) $("rep-detail").value = "";
    renderEvidencePreviews($("rep-ev-preview"), _repCtx.evidenceUrls, () => {});
    const meta = await ensureReportMeta();
    const list = itype === "rpk" ? (meta.rpkReasons || []) : (meta.themeReasons || []);
    const box = $("rep-reasons-box");
    if (box) {
      box.innerHTML = list.map((r) => `<mdui-chip selectable data-rep-rid="${escHtml(r.id)}" title="${escHtml(r.desc || "")}">${escHtml(r.label)}</mdui-chip>`).join("");
      box.querySelectorAll("[data-rep-rid]").forEach((ch) => {
        ch.addEventListener("click", () => {
          const id = ch.dataset.repRid;
          setTimeout(() => {
            if (ch.selected) _repCtx.selected.add(id);
            else _repCtx.selected.delete(id);
          }, 0);
        });
      });
    }
    dlg.style.zIndex = "2600";
    dlg.open = true;
  }

  async function openWorkAppealDialog(prefillItemId, prefillReportId) {
    if (!state.activeToken) { snack("请先绑定手表账号后再发起申诉"); return; }
    const dlg = $("dlg-work-appeal");
    if (!dlg) return;
    _aplEvidenceUrls = [];
    renderEvidencePreviews($("apl-ev-preview"), _aplEvidenceUrls, () => {});
    if ($("apl-work-manual")) $("apl-work-manual").value = prefillItemId || "";
    if ($("apl-rebuttal")) $("apl-rebuttal").value = "";
    if ($("apl-evid-sum")) $("apl-evid-sum").value = "";
    if ($("apl-fix-stmt")) $("apl-fix-stmt").value = "";
    if ($("apl-qq")) $("apl-qq").value = "";
    if ($("apl-pledge")) $("apl-pledge").checked = false;
    dlg.dataset.reportId = prefillReportId || "";
    const sel = $("apl-work-sel");
    if (sel) {
      sel.innerHTML = "";
      const r = await apiJson("/api/v1/work-appeals/mine");
      const qList = (r.data && r.data.quarantinedWorks) || [];
      const uList = (r.data && r.data.upheldReports) || [];
      const myList = (r.data && r.data.myWorks) || [];
      const seen = new Set();
      const opts = [];
      uList.forEach((x) => {
        if (!seen.has(x.itemId)) { seen.add(x.itemId); opts.push({ id: x.itemId, repId: x.id, label: `[举报下架] ${x.itemName} (${x.itemId})` }); }
      });
      qList.forEach((x) => {
        if (!seen.has(x.itemId)) { seen.add(x.itemId); opts.push({ id: x.itemId, repId: "", label: `[隔离区] ${x.itemName} (${x.itemId})` }); }
      });
      myList.forEach((x) => {
        if (!seen.has(x.itemId)) { seen.add(x.itemId); opts.push({ id: x.itemId, repId: "", label: `[${x.statusLabel || "我的作品"}] ${x.itemName} (${x.itemId})` }); }
      });
      if (opts.length) {
        sel.innerHTML = opts.map((o) => `<mdui-menu-item value="${escHtml(o.id)}" data-rep-id="${escHtml(o.repId)}">${escHtml(o.label)}</mdui-menu-item>`).join("");
        sel.value = prefillItemId || opts[0].id;
      } else {
        sel.innerHTML = `<mdui-menu-item value="">暂无可选作品（可在下方填写作品 ID）</mdui-menu-item>`;
        sel.value = "";
      }
    }
    dlg.style.zIndex = "2600";
    dlg.open = true;
  }

  function bindReportAndAppealDialogs() {
    if ($("dlg-rep-cancel")) $("dlg-rep-cancel").onclick = () => { $("dlg-report").open = false; };
    if ($("rep-ev-add-btn") && $("rep-ev-file")) {
      $("rep-ev-add-btn").onclick = () => $("rep-ev-file").click();
      $("rep-ev-file").onchange = async (e) => {
        await uploadEvidenceFiles(e.target.files, _repCtx.evidenceUrls, $("rep-ev-preview"));
        e.target.value = "";
      };
    }
    if ($("dlg-rep-submit")) {
      $("dlg-rep-submit").onclick = async () => {
        const btn = $("dlg-rep-submit");
        btn.loading = true;
        try {
          const r = await apiJson("/api/v1/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itemId: _repCtx.itemId,
              reasons: Array.from(_repCtx.selected),
              customReason: ($("rep-custom").value || "").trim(),
              detail: ($("rep-detail").value || "").trim(),
              evidenceUrls: _repCtx.evidenceUrls,
              source: "web",
            }),
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || "举报已提交，等待 AI 预审与人工判决");
            $("dlg-report").open = false;
          } else {
            snack((r.data && r.data.error) || "举报提交失败");
          }
        } finally {
          btn.loading = false;
        }
      };
    }
    if ($("dlg-apl-cancel")) $("dlg-apl-cancel").onclick = () => { $("dlg-work-appeal").open = false; };
    if ($("apl-ev-add-btn") && $("apl-ev-file")) {
      $("apl-ev-add-btn").onclick = () => $("apl-ev-file").click();
      $("apl-ev-file").onchange = async (e) => {
        await uploadEvidenceFiles(e.target.files, _aplEvidenceUrls, $("apl-ev-preview"));
        e.target.value = "";
      };
    }
    if ($("dlg-apl-submit")) {
      $("dlg-apl-submit").onclick = async () => {
        const btn = $("dlg-apl-submit");
        const iid = ($("apl-work-manual").value || "").trim() || ($("apl-work-sel").value || "").trim();
        let repId = $("dlg-work-appeal").dataset.reportId || "";
        if (!repId && $("apl-work-sel")) {
          const selItem = $("apl-work-sel").querySelector(`mdui-menu-item[value="${CSS.escape ? CSS.escape(iid) : iid}"]`);
          if (selItem && selItem.dataset && selItem.dataset.repId) repId = selItem.dataset.repId;
        }
        btn.loading = true;
        try {
          const r = await apiJson("/api/v1/work-appeals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itemId: iid,
              reportId: repId,
              category: $("apl-cat-sel").value || "original_proof",
              rebuttal: ($("apl-rebuttal").value || "").trim(),
              evidenceSummary: ($("apl-evid-sum").value || "").trim(),
              fixStatement: ($("apl-fix-stmt").value || "").trim(),
              contactQq: ($("apl-qq").value || "").trim(),
              pledgeConfirmed: Boolean($("apl-pledge") && $("apl-pledge").checked),
              evidenceUrls: _aplEvidenceUrls,
              source: "web",
            }),
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || "正式申诉已提交，等待管理员复核");
            $("dlg-work-appeal").open = false;
          } else {
            snack((r.data && r.data.error) || "申诉提交失败");
          }
        } finally {
          btn.loading = false;
        }
      };
    }
  }

  function syncTopbarHeight() {
    const tb = document.getElementById("tovi-topbar");
    if (!tb) return;
    const h = Math.ceil(tb.getBoundingClientRect().height || 64);
    if (h >= 48) document.documentElement.style.setProperty("--tovi-topbar-h", h + "px");
  }

  function bootMainApp() {
    if (window.__TOVI_APP_BOOTED__) return;
    window.__TOVI_APP_BOOTED__ = true;
    syncTopbarHeight();
    window.addEventListener("resize", syncTopbarHeight, { passive: true });
    const tb = document.getElementById("tovi-topbar");
    if (tb && typeof ResizeObserver === "function") {
      try { new ResizeObserver(syncTopbarHeight).observe(tb); } catch (_) {}
    }
    init();
    upLinksEditor = createRelatedLinksEditor("up-links-editor", []);
    const openDonateDlg = () => {
      const dlg = $("dlg-donate");
      if (dlg) { mountIcons(dlg); dlg.open = true; }
    };
    if ($("top-donate-btn")) $("top-donate-btn").addEventListener("click", openDonateDlg);
    if ($("tp-about-donate-btn")) $("tp-about-donate-btn").addEventListener("click", openDonateDlg);
    if ($("dlg-donate-close")) $("dlg-donate-close").addEventListener("click", () => { const dlg = $("dlg-donate"); if (dlg) dlg.open = false; });
    window.ToviOpenDonate = openDonateDlg;
    window.ToviOpenItemDetail = openItemDetail;
    window.ToviApiJson = apiJson;
    setTimeout(syncTopbarHeight, 250);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMainApp);
  } else {
    bootMainApp();
  }
})();
