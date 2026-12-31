var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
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
(function(global) {
  "use strict";
  const ALLOWED_CLIENT_HOSTS = /* @__PURE__ */ new Set(["play.example.com", "api.example.com", "localhost", "127.0.0.1"]);
  const SVG = {
    sidebar: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    newChat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
    watch: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="7" y="5" width="10" height="14" rx="3"/><path d="M9 5V3h6v2M9 19v2h6v-2" stroke-linecap="round"/></svg>',
    globe: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3a13.5 13.5 0 0 1 3.6 9 13.5 13.5 0 0 1-3.6 9 13.5 13.5 0 0 1-3.6-9A13.5 13.5 0 0 1 12 3Z"/></svg>',
    image: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.4" fill="currentColor" stroke="none"/><path d="m4 17 5-5 3.5 3.5 2.5-2.5 5 4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/></svg>',
    apps: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M9.5 4h5M7 7v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" stroke-linecap="round"/></svg>',
    retry: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4.5V9H15"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 14 20 4M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/></svg>',
    theme: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20.3 14.3A8.5 8.5 0 0 1 9.7 3.7a8.5 8.5 0 1 0 10.6 10.6Z" stroke-linejoin="round"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>'
  };
  const QUICK_ACTIONS = {
    compat: { prompt: "\u8BF7\u5E2E\u6211\u4F53\u68C0\u4E00\u4E0B\u5F53\u524D\u7ED1\u5B9A\u624B\u8868\u7684\u517C\u5BB9\u80FD\u529B\u4E0E\u6CE8\u610F\u4E8B\u9879", skill: "compat" },
    fonts: { prompt: "\u6211\u8FD9\u53F0\u673A\u578B\u53EF\u4EE5\u7528\u54EA\u4E9B\u5B57\u4F53\uFF1F\u8BF7\u6574\u7406\u5E76\u7ED9\u6211\u63A8\u8350\u5927\u9762\u677F", skill: "recommend" },
    dials: { prompt: "\u5E2E\u6211\u63A8\u8350\u51E0\u6B3E\u514D\u8D39\u53C8\u7CBE\u81F4\u7684\u624B\u8868\u8868\u76D8", skill: "recommend" },
    rpk: { prompt: "\u63A8\u8350\u51E0\u6B3E\u5B9E\u7528\u3001\u7A33\u5B9A\u7684 RPK \u5FEB\u5E94\u7528", skill: "recommend" },
    rescue: { prompt: "RPK \u5B89\u88C5\u65B9\u5F0F 1 \u5230 4 \u6709\u4EC0\u4E48\u533A\u522B\uFF1F\u4E07\u4E00\u4E3B\u9898\u9ED1\u5C4F\u600E\u4E48\u6025\u6551\uFF1F", skill: "troubleshoot" }
  };
  const WELCOME_CHIPS = [
    { label: "\u4F53\u68C0\u6211\u7684\u624B\u8868", sub: "10 \u9879\u786C\u4EF6\u80FD\u529B\u4E0E\u7CFB\u7EDF\u517C\u5BB9\u8BCA\u65AD", icon: "watch", action: "compat" },
    { label: "\u67E5\u6211\u673A\u578B\u53EF\u7528\u5B57\u4F53", sub: "\u6309\u8BBE\u5907\u81EA\u52A8\u7B5B\u9009\u5E76\u5C55\u5F00\u63A8\u8350\u9762\u677F", icon: "spark", action: "fonts" },
    { label: "\u63A8\u8350\u514D\u8D39\u7CBE\u9009\u8868\u76D8", sub: "\u63A2\u7D22\u70ED\u95E8\u8868\u76D8\u4E0E DIY \u521B\u610F\u4F5C\u54C1", icon: "apps", action: "dials" },
    { label: "\u5B89\u88C5\u4E0E\u9ED1\u5C4F\u6025\u6551", sub: "RPK \u65B9\u5F0F 1~4 \u5BF9\u6BD4\u4E0E\u4E00\u952E\u8FD8\u539F", icon: "wrench", action: "rescue" }
  ];
  const aiState = {
    mounted: false,
    open: false,
    prevView: "lobby",
    sidebarCollapsed: false,
    mobileSidebarOpen: false,
    status: null,
    ticket: "",
    selectedDeviceToken: "",
    mode: "fast",
    thinking: "standard",
    webSearch: "auto",
    allowCreditOverage: false,
    threads: [],
    activeThreadId: "",
    streaming: false,
    abortCtrl: null,
    pendingImages: [],
    // [{ imageId, url, sizeBytes, localPreview }]
    uploadingImage: false,
    recRegistry: {},
    latestRecPanelId: "",
    activeRecPanelId: "",
    recFilter: "all",
    sourcesRegistry: {},
    // msgKey -> sources[]
    pendingOverageSend: null
  };
  function bridge() {
    return global.ToviAppBridge || {};
  }
  function md() {
    return global.ToviAIMarkdown || { escapeHtml: (s) => String(s || ""), renderMarkdown: (s) => String(s || ""), typesetMath: () => Promise.resolve() };
  }
  function esc(s) {
    return md().escapeHtml(s);
  }
  function getToken() {
    return bridge().getActiveToken && bridge().getActiveToken() || "";
  }
  function toast(msg) {
    if (bridge().snack) bridge().snack(msg);
  }
  function $(id) {
    return document.getElementById(id);
  }
  function isOfficialHost() {
    try {
      return ALLOWED_CLIENT_HOSTS.has(String(global.location.hostname || "").toLowerCase());
    } catch (e) {
      return false;
    }
  }
  function consentKey() {
    return "tovi_ai_device_consent_" + (getToken() || "guest");
  }
  function threadsKey() {
    return "tovi_ai_threads_v1_" + (getToken() || "guest");
  }
  function getDeviceConsent() {
    try {
      return localStorage.getItem(consentKey()) || "";
    } catch (e) {
      return "";
    }
  }
  function setDeviceConsent(val) {
    try {
      if (!val) localStorage.removeItem(consentKey());
      else localStorage.setItem(consentKey(), val);
    } catch (e) {
    }
  }
  function loadThreads() {
    try {
      const raw = localStorage.getItem(threadsKey());
      const arr = raw ? JSON.parse(raw) : [];
      aiState.threads = Array.isArray(arr) ? arr.slice(0, 40) : [];
    } catch (e) {
      aiState.threads = [];
    }
    aiState.recRegistry = {};
    aiState.threads.forEach((th) => {
      (th.messages || []).forEach((m) => {
        if (m.recommendations && m.recommendations.panelId) {
          aiState.recRegistry[m.recommendations.panelId] = m.recommendations;
        }
      });
    });
  }
  function saveThreads() {
    try {
      localStorage.setItem(threadsKey(), JSON.stringify(aiState.threads.slice(0, 40)));
    } catch (e) {
    }
  }
  function getActiveThread() {
    return aiState.threads.find((t) => t.id === aiState.activeThreadId) || null;
  }
  function createNewThread(initialTitle) {
    const id = "th_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    const th = {
      id,
      title: initialTitle || "\u65B0\u5BF9\u8BDD",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      contextTokens: 0,
      contextSummary: "",
      messages: []
    };
    aiState.threads.unshift(th);
    aiState.activeThreadId = id;
    saveThreads();
    return th;
  }
  function renderSafeThumb(url, name, isLarge) {
    const letter = esc((String(name || "T").trim()[0] || "T").toUpperCase());
    const fbCls = isLarge ? "tai-rec-card-fallback" : "tai-work-fallback";
    if (!url) return `<span class="${fbCls}">${letter}</span>`;
    return `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" /><span class="${fbCls}" style="display:none;align-items:center;justify-content:center;">${letter}</span>`;
  }
  function renderRealFavicon(src) {
    const dom = String(src && src.domain || "W").trim();
    const letter = esc((dom[0] || "W").toUpperCase());
    const fav = src && src.faviconUrl || (dom ? `/api/v1/ai/favicon?domain=${encodeURIComponent(dom)}` : "");
    if (!fav) return `<span class="tai-fav-fb">${letter}</span>`;
    return `<img src="${esc(fav)}" alt="" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" /><span class="tai-fav-fb" style="display:none;align-items:center;justify-content:center;">${letter}</span>`;
  }
  function ensureMounted() {
    if (aiState.mounted) return;
    aiState.mounted = true;
    const root = document.createElement("div");
    root.id = "tovi-ai-screen";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = `
      <div class="tai-mobile-backdrop" id="tai-mobile-backdrop"></div>
      <aside class="tai-sidebar" id="tai-sidebar">
        <div class="tai-sb-top">
          <div class="tai-sb-brand">
            <img class="tai-brand-logo" src="/assets/logo.svg" alt="Tovi Play" />
            <span>Tovi AI</span>
          </div>
          <button type="button" class="tai-icon-btn" id="tai-sb-collapse" title="\u6536\u8D77\u4FA7\u8FB9\u680F">${SVG.sidebar}</button>
        </div>

        <button type="button" class="tai-sb-new" id="tai-new-chat">
          ${SVG.newChat}
          <span>\u5F00\u542F\u65B0\u5BF9\u8BDD</span>
        </button>

        <button type="button" class="tai-sb-back" id="tai-back-store">
          ${SVG.back}
          <span>\u8FD4\u56DE Tovi Play \u5546\u5E97</span>
        </button>

        <div class="tai-sb-tools">
          <button type="button" class="tai-sb-tool-btn" data-quick-act="compat"><span class="tai-sb-tool-ic">${SVG.watch}</span><span>\u624B\u8868\u517C\u5BB9\u4F53\u68C0</span></button>
          <button type="button" class="tai-sb-tool-btn" data-quick-act="fonts"><span class="tai-sb-tool-ic">${SVG.spark}</span><span>\u517C\u5BB9\u5B57\u4F53\u4E0E\u4E3B\u9898\u63A8\u8350</span></button>
          <button type="button" class="tai-sb-tool-btn" data-quick-act="rpk"><span class="tai-sb-tool-ic">${SVG.apps}</span><span>RPK \u5FEB\u5E94\u7528\u7CBE\u9009</span></button>
        </div>

        <div class="tai-sb-sec-head">
          <span>\u5386\u53F2\u5BF9\u8BDD</span>
          <button type="button" class="tai-sb-clear" id="tai-clear-all" title="\u6E05\u7A7A\u672C\u5730\u5386\u53F2">\u6E05\u7A7A</button>
        </div>
        <div class="tai-sb-history" id="tai-history-list"></div>

        <div class="tai-sb-footer">
          <div class="tai-sb-user" id="tai-sb-user-card" role="button" tabindex="0" title="\u7BA1\u7406\u8BBE\u5907\u4FE1\u606F\u6388\u6743">
            <div class="tai-sb-avatar" id="tai-user-av">T</div>
            <div class="tai-sb-user-meta">
              <div class="tai-sb-user-name" id="tai-user-name">\u672A\u7ED1\u5B9A\u7528\u6237</div>
              <div class="tai-sb-user-sub" id="tai-user-sub">\u8BF7\u5148\u7ED1\u5B9A\u667A\u80FD\u624B\u8868</div>
            </div>
          </div>
        </div>
      </aside>

      <main class="tai-main">
        <header class="tai-topbar">
          <div class="tai-topbar-left">
            <button type="button" class="tai-icon-btn" id="tai-top-sb-toggle" title="\u4FA7\u8FB9\u680F">${SVG.sidebar}</button>
            <button type="button" class="tai-pill-btn" id="tai-top-back-btn">${SVG.back}<span>\u8FD4\u56DE\u5546\u5E97</span></button>
          </div>
          <div class="tai-topbar-right">
            <div class="tai-ctx-pill" id="tai-ctx-pill" title="\u4E0A\u4E0B\u6587\u4E25\u683C\u63A7\u5236\u5728 64K \u4EE5\u5185\uFF0C\u8D85\u9650\u81EA\u52A8\u65E0\u611F\u538B\u7F29">
              <span id="tai-ctx-text">0 / 64K</span>
              <span class="tai-ctx-bar"><i id="tai-ctx-bar-fill"></i></span>
            </div>
            <button type="button" class="tai-pill-btn" id="tai-top-quota-pill" title="\u70B9\u51FB\u67E5\u770B Tovi AI \u989D\u5EA6\u4E0E Credit \u62B5\u6263\u4EF7\u683C\u516C\u793A\u8868">\u514D\u8D39 40/40</button>
            <button type="button" class="tai-icon-btn" id="tai-theme-toggle" title="\u5207\u6362\u6DF1\u8272 / \u6D45\u8272">${SVG.theme}</button>
          </div>
        </header>

        <section class="tai-body is-welcome" id="tai-body">
          <div class="tai-welcome-hero">
            <div class="tai-welcome-logo-row">
              <img class="tai-welcome-logo" src="/assets/logo.svg" alt="Tovi Play" />
              <div class="tai-wordmark">Tovi AI</div>
            </div>
            <div class="tai-welcome-sub">\u667A\u80FD\u624B\u8868\u751F\u6001\u52A9\u624B \xB7 \u8BC6\u56FE\u6392\u969C \xB7 \u517C\u5BB9\u63A8\u8350 \xB7 \u6DF1\u5EA6\u601D\u8003</div>
          </div>

          <div class="tai-thread-wrap" id="tai-thread-wrap">
            <div class="tai-thread" id="tai-thread"></div>
          </div>

          <div class="tai-composer-dock" id="tai-composer-dock">
            <div class="tai-composer-card" id="tai-composer-card">
              <!-- Device Selector Popover (Multi-Watch Support) -->
              <div class="tai-popover left-anchor" id="tai-dev-popover">
                <div class="tai-pop-head">\u9009\u62E9\u5F53\u524D\u54A8\u8BE2\u7684\u624B\u8868\u8BBE\u5907</div>
                <div class="tai-dev-list" id="tai-dev-pop-list"></div>
                <div class="tai-pop-sep"></div>
                <button type="button" class="tai-pop-opt" id="tai-dev-pop-off">
                  <div>
                    <div class="tai-pop-title">\u6682\u4E0D\u9644\u5E26\u8BBE\u5907\u4FE1\u606F</div>
                    <div class="tai-pop-desc">\u4EC5\u8FDB\u884C\u901A\u7528\u95EE\u7B54\uFF0C\u968F\u65F6\u53EF\u91CD\u65B0\u5F00\u542F</div>
                  </div>
                  <span class="tai-mode-chk" id="tai-dev-off-chk" style="opacity:0">${SVG.check}</span>
                </button>
              </div>

              <!-- Clean Mode Popover (ZERO raw model names) -->
              <div class="tai-popover" id="tai-mode-popover">
                <button type="button" class="tai-pop-opt selected" data-mode-opt="fast">
                  <div>
                    <div class="tai-pop-title">\u5FEB\u901F\u6A21\u5F0F</div>
                    <div class="tai-pop-desc">\u8F7B\u91CF\u79D2\u7B54 \xB7 \u65E5\u5E38\u95EE\u7B54\u3001\u8BC6\u56FE\u4E0E\u63A8\u8350</div>
                  </div>
                  <span class="tai-mode-chk" data-chk="fast">${SVG.check}</span>
                </button>
                <button type="button" class="tai-pop-opt" data-mode-opt="deep">
                  <div>
                    <div class="tai-pop-title">\u6DF1\u5EA6\u601D\u8003</div>
                    <div class="tai-pop-desc">\u590D\u6742\u6392\u969C\u3001\u6570\u5B66\u63A8\u5BFC\u4E0E\u4EE3\u7801\u6DF1\u5EA6\u5206\u6790</div>
                  </div>
                  <span class="tai-mode-chk" data-chk="deep" style="opacity:0">${SVG.check}</span>
                </button>
                <div class="tai-pop-sep"></div>
                <div class="tai-pop-row">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span>\u601D\u8003\u5F3A\u5EA6</span>
                    <span style="font-size:11.5px;color:var(--tai-text-3);" id="tai-think-val-lbl">\u6807\u51C6</span>
                  </div>
                  <div class="tai-seg-group">
                    <button type="button" class="tai-seg-btn active" data-think-opt="standard">\u6807\u51C6</button>
                    <button type="button" class="tai-seg-btn" data-think-opt="advanced">\u8FDB\u9636</button>
                  </div>
                </div>
              </div>

              <!-- Attached Images Preview Strip -->
              <div class="tai-attach-strip" id="tai-attach-strip"></div>

              <textarea id="tai-input" class="tai-input" rows="2" maxlength="500" placeholder="\u8BE2\u95EE\u624B\u8868\u517C\u5BB9\u3001\u5B57\u4F53/\u8868\u76D8/RPK \u63A8\u8350\uFF0C\u6216\u7C98\u8D34/\u4E0A\u4F20\u62A5\u9519\u622A\u56FE..."></textarea>
              <input type="file" id="tai-file-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple style="display:none;" />

              <div class="tai-composer-bar">
                <div class="tai-composer-left">
                  <button type="button" class="tai-tool-chip" id="tai-chip-img" title="\u4E0A\u4F20\u56FE\u7247\uFF08\u6700\u591A 3 \u5F20\uFF0C\u5355\u5F20 \u2264 3MB\uFF0C2 \u5C0F\u65F6\u540E\u670D\u52A1\u5668\u81EA\u52A8\u5220\u9664\uFF09">
                    ${SVG.image}<span id="tai-chip-img-lbl">\u4F20\u56FE</span>
                  </button>
                  <button type="button" class="tai-tool-chip" id="tai-chip-device" title="\u9009\u62E9\u624B\u8868\u8BBE\u5907\u6216\u7BA1\u7406\u8131\u654F\u4FE1\u606F\u6388\u6743">
                    ${SVG.watch}<span id="tai-chip-dev-lbl">\u9009\u62E9\u8BBE\u5907</span>${SVG.chevronDown}
                  </button>
                  <button type="button" class="tai-tool-chip" id="tai-chip-web" title="\u5207\u6362\u5B9E\u65F6\u8054\u7F51\u641C\u7D22\uFF08\u81EA\u52A8 / \u5F00\u542F\uFF09">
                    ${SVG.globe}<span id="tai-chip-web-lbl">\u8054\u7F51:\u81EA\u52A8</span>
                  </button>
                </div>
                <div class="tai-composer-right">
                  <button type="button" class="tai-mode-trigger" id="tai-mode-btn">
                    <span id="tai-mode-lbl">\u5FEB\u901F</span>
                    <span class="tai-mode-sub" id="tai-mode-sub">\u6807\u51C6</span>
                    ${SVG.chevronDown}
                  </button>
                  <button type="button" class="tai-send-btn" id="tai-send-btn" title="\u53D1\u9001\uFF08Enter\uFF09" disabled>${SVG.send}</button>
                </div>
              </div>
            </div>
            <div class="tai-composer-hint" id="tai-composer-hint">\u6BCF\u65E5\u514D\u8D39 40 \u6B21 \xB7 64K \u957F\u4E0A\u4E0B\u6587\u81EA\u52A8\u538B\u7F29 \xB7 \u56FE\u7247 2 \u5C0F\u65F6\u540E\u81EA\u52A8\u9500\u6BC1</div>
          </div>

          <div class="tai-skill-chips" id="tai-skill-chips"></div>
        </section>
      </main>

      <!-- Full-Width Recommendation Explorer Panel -->
      <div class="tai-overlay-panel" id="tai-rec-overlay">
        <div class="tai-rec-sheet">
          <div class="tai-rec-sheet-head">
            <div>
              <div class="tai-rec-sheet-title" id="tai-rec-title">\u63A8\u8350\u4F5C\u54C1\u5408\u96C6</div>
              <div class="tai-rec-sheet-sub" id="tai-rec-sub"></div>
            </div>
            <button type="button" class="tai-icon-btn" id="tai-rec-close" title="\u5173\u95ED\u9762\u677F">${SVG.close}</button>
          </div>
          <div class="tai-rec-warn" id="tai-rec-warn" style="display:none;"></div>
          <div class="tai-rec-filters" id="tai-rec-filters"></div>
          <div class="tai-rec-gallery" id="tai-rec-gallery"></div>
        </div>
      </div>

      <!-- Compact Web Sources Popover Panel (Opened from Sources Capsule Pill) -->
      <div class="tai-overlay-panel" id="tai-sources-overlay">
        <div class="tai-src-sheet">
          <div class="tai-rec-sheet-head">
            <div>
              <div class="tai-rec-sheet-title" id="tai-src-title">\u8054\u7F51\u53C2\u8003\u6765\u6E90</div>
              <div class="tai-rec-sheet-sub" id="tai-src-sub">\u70B9\u51FB\u4EFB\u610F\u6761\u76EE\u5373\u53EF\u5728\u65B0\u6807\u7B7E\u9875\u8BBF\u95EE\u539F\u7F51\u7AD9</div>
            </div>
            <button type="button" class="tai-icon-btn" id="tai-src-close" title="\u5173\u95ED\u9762\u677F">${SVG.close}</button>
          </div>
          <div class="tai-src-list" id="tai-src-list"></div>
        </div>
      </div>

      <!-- Custom Device Info Consent Modal -->
      <div class="tai-overlay-panel" id="tai-consent-overlay">
        <div class="tai-modal-card">
          <div class="tai-modal-title">\u662F\u5426\u6388\u6743 Tovi AI \u8BFB\u53D6\u8131\u654F\u624B\u8868\u4FE1\u606F\uFF1F</div>
          <div class="tai-modal-desc">
            \u540C\u610F\u540E\uFF0CTovi AI \u4F1A\u7ED3\u5408\u60A8\u7684\u624B\u8868\u578B\u53F7\u4E0E\u56FA\u4EF6\u80FD\u529B\uFF0C\u7CBE\u51C6\u63A8\u8350\u517C\u5BB9\u5B57\u4F53\u3001\u8868\u76D8\u4E0E\u5FEB\u5E94\u7528\uFF0C\u907F\u5F00\u4E0D\u517C\u5BB9\u9879\u76EE\u3002\u60A8\u53EF\u968F\u65F6\u4E00\u952E\u64A4\u9500\u3002
          </div>
          <div class="tai-modal-box" id="tai-consent-preview">\u6B63\u5728\u8BFB\u53D6\u8BBE\u5907\u6982\u51B5...</div>
          <div class="tai-modal-desc" style="font-size:12px;">
            <b>\u9690\u79C1\u4FDD\u62A4\uFF1A</b>\u4EC5\u53D1\u9001\u8131\u654F\u578B\u53F7\u3001\u56FA\u4EF6\u7248\u672C\u3001\u5C4F\u5E55\u5206\u8FA8\u7387\u4E0E 10 \u9879\u517C\u5BB9\u77E9\u9635\uFF1B<b>\u7EDD\u4E0D\u53D1\u9001</b> watchId\u3001\u7ED1\u5B9A\u7801\u3001QQ \u90AE\u7BB1\u6216 IP\u3002
          </div>
          <div class="tai-modal-actions">
            <button type="button" class="tai-btn" id="tai-consent-decline">\u6682\u4E0D\u6388\u6743</button>
            <button type="button" class="tai-btn primary" id="tai-consent-accept">\u540C\u610F\u6388\u6743\uFF08\u968F\u65F6\u53EF\u64A4\uFF09</button>
          </div>
        </div>
      </div>

      <!-- Custom Credit Overage Confirmation Modal -->
      <div class="tai-overlay-panel" id="tai-credit-overlay">
        <div class="tai-modal-card">
          <div class="tai-modal-title">\u4ECA\u65E5 40 \u6B21\u514D\u8D39\u5BF9\u8BDD\u5DF2\u7528\u5B8C</div>
          <div class="tai-modal-desc">
            \u53EF\u542F\u7528 Credit \u79EF\u5206\u6309\u91CF\u62B5\u6263\u7EE7\u7EED\u4F7F\u7528\uFF1A\u6309\u5F53\u6B21\u8F93\u5165\u3001\u7F13\u5B58\u547D\u4E2D\u4E0E\u8F93\u51FA Token \u7684\u771F\u5B9E\u7B97\u529B\u57FA\u51C6\u4EF7\u6298\u7B97\uFF0C\u4E0D\u6D89\u53CA\u73B0\u91D1\u6D88\u8D39\u3002<button type="button" class="tai-price-link" id="tai-credit-open-price">\u67E5\u770B\u5B8C\u6574\u4EF7\u683C\u516C\u793A\u8868</button>
          </div>
          <div class="tai-modal-box" id="tai-credit-box"></div>
          <div class="tai-modal-actions">
            <button type="button" class="tai-btn" id="tai-credit-cancel">\u660E\u65E5\u518D\u7528\u514D\u8D39\u989D\u5EA6</button>
            <button type="button" class="tai-btn primary" id="tai-credit-confirm">\u786E\u8BA4\u542F\u7528\u6309\u91CF\u62B5\u6263</button>
          </div>
        </div>
      </div>

      <!-- Redesigned Flagship Pricing Schedule Sheet (RMB Primary + USD Secondary, Live-Synced) -->
      <div class="tai-overlay-panel" id="tai-pricing-overlay">
        <div class="tai-price-sheet">
          <div class="tai-price-hero">
            <div>
              <div class="tai-price-live-badge" id="tai-price-live-badge">\u25CF \u5F53\u524D\u65F6\u6BB5\uFF1A\u95F2\u65F6\u4F18\u60E0</div>
              <div class="tai-rec-sheet-title">Tovi AI \u514D\u8D39\u989D\u5EA6\u4E0E Credit \u8BA1\u4EF7\u516C\u793A</div>
              <div class="tai-rec-sheet-sub" id="tai-price-live-sub">\u4EBA\u6C11\u5E01\u4E3A\u4E3B \xB7 \u4FDD\u7559\u7F8E\u5143\u57FA\u51C6 \xB7 \u5B9E\u65F6\u540C\u6B65\u7AD9\u5185\u89C4\u5219</div>
            </div>
            <button type="button" class="tai-icon-btn" id="tai-price-close" title="\u5173\u95ED\u516C\u793A\u8868">${SVG.close}</button>
          </div>
          <div class="tai-price-body" id="tai-price-body"></div>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    renderWelcomeChips();
    bindEvents();
  }
  function renderWelcomeChips() {
    const box = $("tai-skill-chips");
    if (!box) return;
    box.innerHTML = WELCOME_CHIPS.map((c) => `
      <button type="button" class="tai-skill-chip" data-quick-act="${esc(c.action)}">
        <span class="tai-skill-ic">${SVG[c.icon] || SVG.spark}</span>
        <div style="min-width:0;">
          <div class="tai-skill-title">${esc(c.label)}</div>
          <div class="tai-skill-sub">${esc(c.sub || "")}</div>
        </div>
      </button>
    `).join("");
  }
  function closePopovers() {
    if ($("tai-mode-popover")) $("tai-mode-popover").classList.remove("open");
    if ($("tai-dev-popover")) $("tai-dev-popover").classList.remove("open");
    if ($("tai-mode-btn")) $("tai-mode-btn").classList.remove("open");
  }
  function getBoundWatches() {
    const arr = bridge().getWatches && bridge().getWatches() || [];
    return Array.isArray(arr) ? arr.filter((w) => w && w.token) : [];
  }
  function getSelectedDeviceToken() {
    const ws = getBoundWatches();
    if (aiState.selectedDeviceToken && ws.some((w) => w.token === aiState.selectedDeviceToken)) {
      return aiState.selectedDeviceToken;
    }
    const active = getToken();
    if (active) {
      aiState.selectedDeviceToken = active;
      return active;
    }
    return ws[0] ? ws[0].token : "";
  }
  function getSelectedWatchObj() {
    const sel = getSelectedDeviceToken();
    return getBoundWatches().find((w) => w.token === sel) || null;
  }
  function renderDevicePopover() {
    const listEl = $("tai-dev-pop-list");
    if (!listEl) return;
    const ws = getBoundWatches();
    const selTok = getSelectedDeviceToken();
    const consented = getDeviceConsent() === "granted";
    if (!ws.length) {
      listEl.innerHTML = '<div style="padding:10px 12px;font-size:12px;color:var(--tai-text-3);">\u5F53\u524D\u5C1A\u672A\u7ED1\u5B9A\u624B\u8868\uFF0C\u8BF7\u5148\u8FD4\u56DE\u5546\u5E97\u626B\u7801\u7ED1\u5B9A</div>';
    } else {
      listEl.innerHTML = ws.map((w) => {
        const snap = w.deviceSnapshot || {};
        const model = snap.model || w.model || "\u672A\u77E5\u673A\u578B";
        const fw = snap.osVersionName || snap.firmware || w.firmware || "";
        const alias = (w.alias || w.nickname || "").trim();
        const title = alias && alias !== model ? `${alias} (${model})` : model;
        const sub = [fw ? `\u56FA\u4EF6 ${fw}` : "", w.token === getToken() ? "\u5F53\u524D\u4E3B\u8BBE\u5907" : "\u5DF2\u7ED1\u5B9A\u8BBE\u5907"].filter(Boolean).join(" \xB7 ");
        const isSel = consented && w.token === selTok;
        return `
          <button type="button" class="tai-pop-opt${isSel ? " selected" : ""}" data-select-dev-tok="${esc(w.token)}">
            <div style="min-width:0;">
              <div class="tai-pop-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(title)}</div>
              <div class="tai-pop-desc">${esc(sub || "\u70B9\u51FB\u5207\u6362\u4E3A\u6B64\u624B\u8868\u8BCA\u65AD\u4E0E\u63A8\u8350")}</div>
            </div>
            <span class="tai-mode-chk" style="opacity:${isSel ? 1 : 0};flex-shrink:0;">${SVG.check}</span>
          </button>
        `;
      }).join("");
    }
    if ($("tai-dev-pop-off")) $("tai-dev-pop-off").classList.toggle("selected", !consented);
    if ($("tai-dev-off-chk")) $("tai-dev-off-chk").style.opacity = consented ? "0" : "1";
  }
  function syncControlsUI() {
    const modeLbl = aiState.mode === "deep" ? "\u6DF1\u5EA6" : "\u5FEB\u901F";
    const thinkLbl = aiState.thinking === "advanced" ? "\u8FDB\u9636" : "\u6807\u51C6";
    if ($("tai-mode-lbl")) $("tai-mode-lbl").textContent = modeLbl;
    if ($("tai-mode-sub")) $("tai-mode-sub").textContent = thinkLbl;
    if ($("tai-think-val-lbl")) $("tai-think-val-lbl").textContent = thinkLbl;
    document.querySelectorAll("[data-mode-opt]").forEach((el) => {
      const m = el.getAttribute("data-mode-opt");
      el.classList.toggle("selected", m === aiState.mode);
      const chk = el.querySelector("[data-chk]");
      if (chk) chk.style.opacity = m === aiState.mode ? "1" : "0";
    });
    document.querySelectorAll("[data-think-opt]").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-think-opt") === aiState.thinking);
    });
    const isWebOn = aiState.webSearch === "on";
    if ($("tai-chip-web")) $("tai-chip-web").classList.toggle("web-on", isWebOn);
    if ($("tai-chip-web-lbl")) $("tai-chip-web-lbl").textContent = isWebOn ? "\u8054\u7F51:\u5F00\u542F" : "\u8054\u7F51:\u81EA\u52A8";
    const consented = getDeviceConsent() === "granted";
    const selW = getSelectedWatchObj();
    const devModel = aiState.status && aiState.status.devicePreview && aiState.status.devicePreview.model || selW && (selW.deviceSnapshot && selW.deviceSnapshot.model || selW.model) || "";
    const devAlias = selW && (selW.alias || "").trim();
    const devDisplay = devAlias && devModel && devAlias !== devModel ? `${devAlias}\xB7${devModel}` : devModel || devAlias || "\u5DF2\u6388\u6743\u8BBE\u5907";
    if ($("tai-chip-device")) $("tai-chip-device").classList.toggle("on", consented && !!devModel);
    if ($("tai-chip-dev-lbl")) {
      $("tai-chip-dev-lbl").textContent = consented ? devDisplay : getBoundWatches().length > 1 ? "\u9009\u62E9\u8BBE\u5907" : "\u6388\u6743\u8BBE\u5907";
    }
    renderDevicePopover();
    const maxImgs = aiState.status && aiState.status.maxImagesPerMsg || 3;
    const cnt = aiState.pendingImages.length;
    if ($("tai-chip-img")) $("tai-chip-img").classList.toggle("on", cnt > 0);
    if ($("tai-chip-img-lbl")) $("tai-chip-img-lbl").textContent = aiState.uploadingImage ? "\u4E0A\u4F20\u4E2D..." : cnt > 0 ? `\u56FE\u7247 ${cnt}/${maxImgs}` : "\u4F20\u56FE";
  }
  function renderPendingImages() {
    const strip = $("tai-attach-strip");
    if (!strip) return;
    const imgs = aiState.pendingImages;
    strip.classList.toggle("has-items", imgs.length > 0);
    if (!imgs.length) {
      strip.innerHTML = "";
      syncControlsUI();
      updateSendButton();
      return;
    }
    const maxImgs = aiState.status && aiState.status.maxImagesPerMsg || 3;
    const ttlMin = aiState.status && aiState.status.imageTtlMinutes || 120;
    strip.innerHTML = imgs.map((im, idx) => `
      <div class="tai-attach-item">
        <img src="${esc(im.localPreview || im.url)}" alt="" />
        <button type="button" class="tai-attach-rm" data-rm-img="${idx}" title="\u79FB\u9664\u56FE\u7247">\xD7</button>
      </div>
    `).join("") + `<span class="tai-attach-note">${imgs.length}/${maxImgs} \u5F20 \xB7 \u5355\u5F20 \u2264 3MB \xB7 ${Math.round(ttlMin / 60)} \u5C0F\u65F6\u540E\u81EA\u52A8\u5220\u9664</span>`;
    syncControlsUI();
    updateSendButton();
  }
  function handleImageFiles(fileList) {
    return __async(this, null, function* () {
      if (!isOfficialHost()) {
        toast("\u68C0\u6D4B\u5230\u975E\u5B98\u65B9\u57DF\u540D\uFF0C\u5DF2\u62E6\u622A\u4E0A\u4F20");
        return;
      }
      if (!getToken()) {
        toast("\u8BF7\u5148\u7ED1\u5B9A\u667A\u80FD\u624B\u8868\u540E\u518D\u4E0A\u4F20\u56FE\u7247");
        return;
      }
      const maxImgs = aiState.status && aiState.status.maxImagesPerMsg || 3;
      const maxMB = aiState.status && aiState.status.maxImageMB || 3;
      const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith("image/"));
      if (!files.length) return;
      if (aiState.pendingImages.length >= maxImgs) {
        toast(`\u5355\u6B21\u63D0\u95EE\u6700\u591A\u4E0A\u4F20 ${maxImgs} \u5F20\u56FE\u7247`);
        return;
      }
      if (!aiState.ticket) yield refreshStatus();
      aiState.uploadingImage = true;
      syncControlsUI();
      try {
        for (const f of files) {
          if (aiState.pendingImages.length >= maxImgs) {
            toast(`\u5355\u6B21\u63D0\u95EE\u6700\u591A\u4E0A\u4F20 ${maxImgs} \u5F20\u56FE\u7247`);
            break;
          }
          if (f.size > maxMB * 1024 * 1024) {
            toast(`\u300C${f.name}\u300D\u8D85\u8FC7 ${maxMB} MB \u5927\u5C0F\u9650\u5236`);
            continue;
          }
          const fd = new FormData();
          fd.append("file", f);
          const r = yield fetch("/api/v1/ai/upload-image", {
            method: "POST",
            headers: {
              "X-Watch-Token": getToken(),
              "X-Tovi-AI-Ticket": aiState.ticket || ""
            },
            credentials: "same-origin",
            body: fd
          });
          const d = yield r.json().catch(() => ({}));
          if (r.ok && d && d.ok && d.imageId) {
            const localPreview = URL.createObjectURL(f);
            aiState.pendingImages.push({
              imageId: d.imageId,
              url: d.url,
              sizeBytes: d.sizeBytes,
              localPreview
            });
            renderPendingImages();
          } else {
            toast(d && d.error || "\u56FE\u7247\u4E0A\u4F20\u5931\u8D25");
          }
        }
      } finally {
        aiState.uploadingImage = false;
        syncControlsUI();
      }
    });
  }
  function syncStatusUI() {
    var _a, _b, _c, _d, _e;
    const st = aiState.status;
    const nick = bridge().getCurrentNickname && bridge().getCurrentNickname() || (st && st.bound ? "Tovi \u8868\u53CB" : "\u672A\u7ED1\u5B9A\u6E38\u5BA2");
    if ($("tai-user-name")) $("tai-user-name").textContent = nick;
    if ($("tai-user-av")) $("tai-user-av").textContent = (nick[0] || "T").toUpperCase();
    if (!st || !st.bound) {
      if ($("tai-user-sub")) $("tai-user-sub").textContent = "\u7ED1\u5B9A\u624B\u8868\u540E\u6BCF\u65E5\u514D\u8D39 40 \u6B21";
      if ($("tai-top-quota-pill")) $("tai-top-quota-pill").textContent = "\u7ED1\u5B9A\u540E\u53EF\u7528";
      if ($("tai-composer-hint")) $("tai-composer-hint").textContent = "\u5F53\u524D\u4E3A\u9884\u89C8\u754C\u9762 \xB7 \u8BF7\u5148\u8FD4\u56DE\u5546\u5E97\u626B\u7801\u7ED1\u5B9A\u667A\u80FD\u624B\u8868\uFF0C\u5373\u53EF\u6BCF\u65E5\u514D\u8D39\u5BF9\u8BDD 40 \u6B21";
      syncControlsUI();
      return;
    }
    const q = st.quota || {};
    const freeRem = Number((_a = q.freeRemaining) != null ? _a : 40);
    const freeLim = Number((_b = q.freeLimit) != null ? _b : 40);
    const crSpent = Number((_c = q.creditSpent) != null ? _c : 0);
    const crCap = Number((_d = q.creditCap) != null ? _d : 80);
    const bal = Number((_e = st.creditBalance) != null ? _e : 0);
    const consented = getDeviceConsent() === "granted";
    if ($("tai-user-sub")) $("tai-user-sub").textContent = `${bal} Credit \xB7 ${consented ? "\u5DF2\u6388\u6743\u8BBE\u5907" : "\u70B9\u51FB\u6388\u6743\u8BBE\u5907"}`;
    if ($("tai-top-quota-pill")) {
      $("tai-top-quota-pill").textContent = freeRem > 0 ? `\u514D\u8D39 ${freeRem}/${freeLim}` : `\u62B5\u6263 ${crSpent}/${crCap} Cr`;
    }
    if ($("tai-composer-hint")) {
      const priceLink = ' \xB7 <button type="button" class="tai-price-link" data-open-pricing="1">\u4EF7\u683C\u516C\u793A\u8868</button>';
      if (freeRem > 0) {
        $("tai-composer-hint").innerHTML = `\u4ECA\u65E5\u514D\u8D39\u5269 ${freeRem}/${freeLim} \u6B21 \xB7 \u652F\u6301\u4F20\u56FE\uFF08\u22643\u5F20/3MB\uFF0C2\u5C0F\u65F6\u9500\u6BC1\uFF09\xB7 \u8D85\u51FA\u53EF Credit \u62B5\u6263${priceLink}`;
      } else if (crSpent < crCap) {
        $("tai-composer-hint").innerHTML = `\u514D\u8D39\u6B21\u6570\u5DF2\u7528\u5B8C \xB7 \u4F59\u989D ${bal} Credit \xB7 \u4ECA\u65E5\u5DF2\u62B5\u6263 ${crSpent}/${crCap} Credit${priceLink}`;
      } else {
        $("tai-composer-hint").innerHTML = `\u4ECA\u65E5\u514D\u8D39\u4E0E ${crCap} Credit \u9650\u8D2D\u5DF2\u7528\u5B8C\uFF0C\u660E\u65E5 0 \u70B9\u6062\u590D 40 \u6B21\u514D\u8D39\u989D\u5EA6${priceLink}`;
      }
    }
    const th = getActiveThread();
    const ctxTok = th ? Number(th.contextTokens || 0) : 0;
    const pct = Math.min(100, Math.max(2, Math.round(ctxTok / 65536 * 100)));
    const kLabel = ctxTok >= 1e3 ? (ctxTok / 1e3).toFixed(1) + "K" : String(ctxTok);
    if ($("tai-ctx-text")) $("tai-ctx-text").textContent = `${kLabel} / 64K`;
    if ($("tai-ctx-bar-fill")) $("tai-ctx-bar-fill").style.width = pct + "%";
    syncControlsUI();
  }
  function refreshStatus() {
    return __async(this, null, function* () {
      if (!isOfficialHost()) return;
      try {
        const headers = {};
        const tok = getToken();
        if (tok) headers["X-Watch-Token"] = tok;
        const devTok = getSelectedDeviceToken();
        const qs = devTok ? `?deviceToken=${encodeURIComponent(devTok)}` : "";
        const r = yield fetch("/api/v1/ai/status" + qs, { headers, credentials: "same-origin" });
        const d = yield r.json();
        if (d && d.ok) {
          aiState.status = d;
          if (d.ticket) aiState.ticket = d.ticket;
          syncStatusUI();
        }
      } catch (e) {
      }
    });
  }
  function renderHistorySidebar() {
    const box = $("tai-history-list");
    if (!box) return;
    if (!aiState.threads.length) {
      box.innerHTML = '<div class="tai-sb-empty">\u6682\u65E0\u5386\u53F2\u5BF9\u8BDD</div>';
      return;
    }
    box.innerHTML = aiState.threads.map((th) => `
      <div class="tai-hist-item${th.id === aiState.activeThreadId ? " active" : ""}" data-th-id="${esc(th.id)}">
        <span class="tai-hist-title">${esc(th.title || "\u65B0\u5BF9\u8BDD")}</span>
        <button type="button" class="tai-hist-del" data-th-del="${esc(th.id)}" title="\u5220\u9664\u5BF9\u8BDD">${SVG.trash}</button>
      </div>
    `).join("");
  }
  function renderThinkingBoxHtml(m, idx, isLiveThinking) {
    const rtxt = String(m.reasoning || "").trim();
    if (!rtxt && !isLiveThinking) return "";
    const expanded = isLiveThinking ? true : !!m._thinkExpanded;
    const sec = m.thinkSec ? `${Number(m.thinkSec).toFixed(1)} \u79D2` : "";
    const label = isLiveThinking ? `\u6B63\u5728\u6DF1\u5EA6\u601D\u8003${sec ? "\uFF08" + sec + "\uFF09" : "..."}` : `\u5DF2\u6DF1\u5EA6\u601D\u8003${sec ? "\uFF08\u7528\u65F6 " + sec + "\uFF09" : ""}`;
    return `
      <div class="tai-think-box${expanded ? " expanded" : ""}${isLiveThinking ? " is-thinking" : ""}" data-think-box="${idx}">
        <button type="button" class="tai-think-head" data-toggle-think="${idx}">
          <span class="tai-think-head-left">
            <span class="tai-think-dot"></span>
            <span data-think-lbl="${idx}">${esc(label)}</span>
          </span>
          <span class="tai-think-chev">${SVG.chevronDown}</span>
        </button>
        <div class="tai-think-body">
          <div class="tai-think-inner" data-think-body="${idx}">${md().renderMarkdown(rtxt)}</div>
        </div>
      </div>
    `;
  }
  function renderDeviceCardHtml(dev) {
    if (!dev) return "";
    const cells = (dev.matrix || []).slice(0, 8).map((row) => {
      const cls = row.status === "ok" ? "st-ok" : row.status === "warn" ? "st-warn" : "st-no";
      return `<div class="tai-dev-cell"><span>${esc(row.name)}</span><span class="${cls}">${esc(row.badge)}</span></div>`;
    }).join("");
    return `
      <div class="tai-dev-card">
        <div class="tai-dev-card-head">
          <div class="tai-dev-card-title">${SVG.watch}<span>${esc(dev.model)} \xB7 ${esc(dev.tier)}</span></div>
          <span class="tai-dev-score">\u517C\u5BB9\u5206 ${Number(dev.score || 0)} / 100</span>
        </div>
        <div style="font-size:12px;color:var(--tai-text-3);margin-bottom:8px;">
          \u56FA\u4EF6 ${esc(dev.firmware || "-")} \xB7 \u5206\u8FA8\u7387 ${esc(dev.screen || "-")} \xB7 \u624B\u8868\u7AEF ${esc(dev.appVersion || "-")}
          ${dev.freeSpaceMB ? ` \xB7 \u53EF\u7528\u7EA6 ${dev.freeSpaceMB} MB` : ""}
        </div>
        <div class="tai-dev-grid">${cells}</div>
      </div>
    `;
  }
  function renderSourcesCapsuleHtml(sources, msgKey) {
    if (!Array.isArray(sources) || !sources.length) return "";
    aiState.sourcesRegistry[msgKey] = sources;
    const rings = sources.slice(0, 4).map(
      (s) => `<span class="tai-fav-ring" title="${esc(s.domain || "")}">${renderRealFavicon(s)}</span>`
    ).join("");
    return `
      <button type="button" class="tai-sources-pill" data-open-sources="${esc(msgKey)}">
        <span class="tai-fav-stack">${rings}</span>
        <span class="tai-sources-pill-meta">\u5DF2\u53C2\u8003 ${sources.length} \u4E2A\u7F51\u9875\u6765\u6E90</span>
        ${SVG.chevronRight}
      </button>
    `;
  }
  function openSourcesPanel(msgKey, highlightIdx) {
    const sources = aiState.sourcesRegistry[msgKey];
    if (!Array.isArray(sources) || !sources.length) return;
    $("tai-src-title").textContent = `\u8054\u7F51\u53C2\u8003\u6765\u6E90\uFF08\u5171 ${sources.length} \u6761\uFF09`;
    $("tai-src-list").innerHTML = sources.map((s) => `
      <a class="tai-src-row${Number(highlightIdx) === Number(s.index) ? " highlight" : ""}" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" data-src-row="${Number(s.index || 0)}">
        <span class="tai-src-fav">${renderRealFavicon(s)}</span>
        <div class="tai-src-body">
          <div class="tai-src-top">
            <span class="tai-source-num">${Number(s.index || 0)}</span>
            <span style="font-weight:700;color:var(--tai-text-2);">${esc(s.domain || "\u7F51\u9875")}</span>
            ${s.engine ? `<span>\xB7 ${esc(s.engine)}</span>` : ""}
          </div>
          <div class="tai-src-title">${esc(s.title)}</div>
          ${s.snippet ? `<div class="tai-src-snip">${esc(s.snippet)}</div>` : ""}
        </div>
        <span style="color:var(--tai-text-3);flex-shrink:0;margin-top:2px;">${SVG.ext}</span>
      </a>
    `).join("");
    $("tai-sources-overlay").classList.add("open");
    if (highlightIdx) {
      const target = $("tai-src-list").querySelector(`[data-src-row="${highlightIdx}"]`);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    }
  }
  function renderRecommendationsInlineHtml(rec) {
    if (!rec || !Array.isArray(rec.items) || !rec.items.length) return "";
    aiState.recRegistry[rec.panelId] = rec;
    aiState.latestRecPanelId = rec.panelId;
    const preview = rec.items.slice(0, 4).map((it) => {
      const price = it.creditPrice > 0 ? `${it.creditPrice} Credit` : "\u514D\u8D39";
      return `
        <button type="button" class="tai-work-card" data-open-work-id="${esc(it.id)}" data-open-work-store="${esc(it.store)}">
          <div class="tai-work-thumb-box">${renderSafeThumb(it.previewUrl, it.name, false)}</div>
          <div class="tai-work-info">
            <div class="tai-work-name">${esc(it.name)}</div>
            <div class="tai-work-meta">
              <span class="tai-work-price">${esc(price)}</span>
              <span>${esc(it.categoryLabel || "")}</span>
            </div>
          </div>
        </button>
      `;
    }).join("");
    return `
      <div class="tai-rec-inline">
        <div class="tai-rec-inline-head">
          <div style="min-width:0;">
            <div class="tai-rec-inline-title">${esc(rec.title)}</div>
            <div class="tai-rec-inline-sub">${esc(rec.subtitle)}</div>
          </div>
          <button type="button" class="tai-rec-open-btn" data-open-rec-panel="${esc(rec.panelId)}">
            <span>\u67E5\u770B\u5168\u90E8\u63A8\u8350\uFF08${rec.totalCount} \u6B3E\uFF09</span>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
          </button>
        </div>
        <div class="tai-rec-mini-grid">${preview}</div>
      </div>
    `;
  }
  function renderStepsHtml(steps) {
    if (!Array.isArray(steps) || !steps.length) return "";
    return `<div class="tai-steps-box">` + steps.map((st) => {
      const cls = st.kind === "compress" ? "compress" : st.running ? "running" : "";
      const ic = st.running ? '<span class="tai-spin"></span>' : SVG.check;
      return `<span class="tai-step-pill ${cls}">${ic}<span>${esc(st.label)}</span></span>`;
    }).join("") + `</div>`;
  }
  function renderActiveThread() {
    const body = $("tai-body");
    const list = $("tai-thread");
    const th = getActiveThread();
    const msgs = th ? th.messages || [] : [];
    body.classList.toggle("is-welcome", msgs.length === 0);
    if (!msgs.length) {
      list.innerHTML = "";
      syncStatusUI();
      return;
    }
    list.innerHTML = msgs.map((m, idx) => {
      if (m.role === "user") {
        const imgsHtml = Array.isArray(m.images) && m.images.length ? `<div class="tai-user-imgs">${m.images.map(
          (im) => `<img class="tai-user-img-thumb" src="${esc(im.url)}" alt="" data-zoom-img="${esc(im.url)}" onerror="this.style.display='none';" />`
        ).join("")}</div>` : "";
        return `<div class="tai-msg tai-msg-user">${imgsHtml}<div class="tai-user-bubble">${esc(m.content)}</div></div>`;
      }
      const msgKey = (th ? th.id : "m") + "_" + idx;
      const tierTag = m.tierLabel ? `<span class="tai-ai-tier-tag">${esc(m.tierLabel)}</span>` : "";
      const cacheTag = m.cacheHit ? `<span class="tai-ai-tier-tag" style="color:var(--tai-ok);background:var(--tai-ok-bg);">\u7F13\u5B58\u79D2\u7B54</span>` : "";
      const creditNote = m.creditCharged > 0 ? `\u672C\u6B21\u62B5\u6263 ${m.creditCharged} Credit${m.billingDetail && m.billingDetail.cnyCost ? `\uFF08\u7EA6 \xA5${Number(m.billingDetail.cnyCost).toFixed(4)} / $${Number(m.billingDetail.usdCost || 0).toFixed(5)}\uFF09` : ""}` : m.billingDetail && m.billingDetail.cachedTokens > 0 ? `\u7F13\u5B58\u547D\u4E2D ${m.billingDetail.cachedTokens} tokens` : "";
      return `
        <div class="tai-msg tai-msg-ai" data-msg-idx="${idx}" data-msg-key="${esc(msgKey)}">
          <div class="tai-ai-head">
            <img class="tai-ai-avatar-img" src="/assets/logo.svg" alt="Tovi AI" />
            <span>Tovi AI</span>
            ${tierTag}
            ${cacheTag}
          </div>
          <div data-steps-slot="${idx}">${renderStepsHtml(m.steps)}</div>
          <div data-think-slot="${idx}" style="width:100%;">${renderThinkingBoxHtml(m, idx, false)}</div>
          <div data-device-slot="${idx}" style="width:100%;">${m.deviceCard ? renderDeviceCardHtml(m.deviceCard) : ""}</div>
          <div class="tai-ai-content" data-md-body="${idx}">${md().renderMarkdown(m.content || "")}</div>
          ${m.recommendations ? renderRecommendationsInlineHtml(m.recommendations) : ""}
          ${m.webSources && m.webSources.length ? `<div>${renderSourcesCapsuleHtml(m.webSources, msgKey)}</div>` : ""}
          <div class="tai-msg-foot">
            <button type="button" class="tai-foot-btn" data-copy-msg="${idx}">${SVG.copy}<span>\u590D\u5236</span></button>
            ${idx === msgs.length - 1 && !aiState.streaming ? `<button type="button" class="tai-foot-btn" data-retry-msg="${idx}">${SVG.retry}<span>\u91CD\u8BD5</span></button>` : ""}
            <span class="tai-foot-meta">${esc(creditNote)}</span>
          </div>
        </div>
      `;
    }).join("");
    list.querySelectorAll("[data-md-body]").forEach((el) => {
      const idx = Number(el.getAttribute("data-md-body"));
      const raw = msgs[idx] ? msgs[idx].content : "";
      if (md().hasMathSyntax(raw)) md().typesetMath(el, raw);
    });
    list.querySelectorAll("[data-think-body]").forEach((el) => {
      const idx = Number(el.getAttribute("data-think-body"));
      const raw = msgs[idx] ? msgs[idx].reasoning : "";
      if (md().hasMathSyntax(raw)) md().typesetMath(el, raw);
    });
    scrollToBottom(true);
    syncStatusUI();
  }
  function scrollToBottom(force) {
    const wrap = $("tai-thread-wrap");
    if (!wrap) return;
    const dist = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight;
    if (force || dist < 140) wrap.scrollTop = wrap.scrollHeight;
  }
  function openRecommendationPanel(panelId) {
    const rec = aiState.recRegistry[panelId] || aiState.recRegistry[aiState.latestRecPanelId];
    if (!rec) {
      toast("\u5F53\u524D\u6682\u65E0\u53EF\u5C55\u5F00\u7684\u63A8\u8350\u5217\u8868");
      return;
    }
    aiState.activeRecPanelId = rec.panelId;
    aiState.recFilter = "all";
    $("tai-rec-title").textContent = rec.title || "\u63A8\u8350\u4F5C\u54C1\u5408\u96C6";
    $("tai-rec-sub").textContent = rec.subtitle || "";
    const warnEl = $("tai-rec-warn");
    if (rec.compatWarning) {
      warnEl.textContent = rec.compatWarning;
      warnEl.style.display = "block";
    } else {
      warnEl.style.display = "none";
    }
    renderRecPanelBody(rec);
    $("tai-rec-overlay").classList.add("open");
  }
  function renderRecPanelBody(rec) {
    const items = rec.items || [];
    const cats = Array.from(new Set(items.map((x) => x.categoryLabel || x.category)));
    const filters = [
      { id: "all", label: `\u5168\u90E8 (${items.length})` },
      { id: "free", label: `\u514D\u8D39 (${items.filter((x) => !x.creditPrice).length})` },
      { id: "paid", label: `Credit (${items.filter((x) => x.creditPrice > 0).length})` },
      ...cats.slice(0, 5).map((c) => ({ id: "cat:" + c, label: c }))
    ];
    $("tai-rec-filters").innerHTML = filters.map(
      (f) => `<button type="button" class="tai-pill-btn${aiState.recFilter === f.id ? " active" : ""}" data-rec-filter="${esc(f.id)}">${esc(f.label)}</button>`
    ).join("");
    const filtered = items.filter((it) => {
      if (aiState.recFilter === "free") return !it.creditPrice;
      if (aiState.recFilter === "paid") return it.creditPrice > 0;
      if (aiState.recFilter.startsWith("cat:")) return (it.categoryLabel || it.category) === aiState.recFilter.slice(4);
      return true;
    });
    $("tai-rec-gallery").innerHTML = filtered.map((it) => {
      const price = it.creditPrice > 0 ? `${it.creditPrice} Credit` : "\u514D\u8D39";
      return `
        <div class="tai-rec-card" data-open-work-id="${esc(it.id)}" data-open-work-store="${esc(it.store)}" role="button" tabindex="0">
          <div class="tai-rec-card-cover">
            ${renderSafeThumb(it.previewUrl, it.name, true)}
            <span class="tai-rec-card-badge">${esc(it.compatBadge || it.categoryLabel || "\u7CBE\u9009")}</span>
          </div>
          <div class="tai-rec-card-body">
            <div class="tai-rec-card-name">${esc(it.name)}</div>
            <div class="tai-rec-card-desc">${esc(it.desc || "\u70B9\u51FB\u67E5\u770B\u4F5C\u54C1\u8BE6\u60C5\u5E76\u4E00\u952E\u63A8\u9001\u81F3\u624B\u8868")}</div>
            <div class="tai-rec-card-foot">
              <span class="tai-work-price">${esc(price)}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.author || "")}${it.sizeLabel ? " \xB7 " + esc(it.sizeLabel) : ""}</span>
            </div>
          </div>
        </div>
      `;
    }).join("") || '<div style="padding:32px;text-align:center;color:var(--tai-text-3);grid-column:1/-1;">\u5F53\u524D\u7B5B\u9009\u4E0B\u6682\u65E0\u4F5C\u54C1</div>';
  }
  function jumpToStoreWork(workId, storeType) {
    if (!workId) return;
    if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
      toast("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7\u540E\u518D\u67E5\u770B\u4F5C\u54C1\u8BE6\u60C5");
      return;
    }
    $("tai-rec-overlay").classList.remove("open");
    closeWorkspace();
    setTimeout(() => {
      if (storeType === "rpk" && global.ToviPlayUI && global.ToviPlayUI.openRpkDetail) {
        global.ToviPlayUI.openRpkDetail(workId);
      } else if (bridge().openItemDetail) {
        bridge().openItemDetail(workId);
      } else if (global.ToviOpenItemDetail) {
        global.ToviOpenItemDetail(workId);
      }
    }, 120);
  }
  function openConsentModal() {
    const dev = aiState.status && aiState.status.devicePreview;
    const box = $("tai-consent-preview");
    if (dev) {
      box.innerHTML = `
        <div><b>\u5373\u5C06\u5171\u4EAB\u7684\u8131\u654F\u8BBE\u5907\u4FE1\u606F\uFF1A</b></div>
        <div>\u2022 \u578B\u53F7\uFF1A<b>${esc(dev.model)}</b>\uFF08${esc(dev.tier)} \xB7 \u517C\u5BB9\u5206 ${Number(dev.score || 0)}/100\uFF09</div>
        <div>\u2022 \u56FA\u4EF6\uFF1A${esc(dev.firmware || "-")} \xB7 \u5206\u8FA8\u7387\uFF1A${esc(dev.screen || "-")}</div>
        <div>\u2022 \u624B\u8868\u7AEF\u7248\u672C\uFF1A${esc(dev.appVersion || "-")}${dev.freeSpaceMB ? ` \xB7 \u53EF\u7528\u7A7A\u95F4\u7EA6 ${dev.freeSpaceMB} MB` : ""}</div>
      `;
    } else {
      box.innerHTML = `<div>\u6682\u672A\u68C0\u6D4B\u5230\u624B\u8868\u786C\u4EF6\u5FEB\u7167\uFF1B\u540C\u610F\u540E\uFF0C\u5F53\u624B\u8868\u6253\u5F00\u300C\u8BBE\u7F6E \u2192 \u5173\u4E8E\u8BBE\u5907\u300D\u540C\u6B65\u5FEB\u7167\uFF0C\u5373\u53EF\u81EA\u52A8\u5F00\u542F\u7CBE\u51C6\u8BCA\u65AD\u3002</div>`;
    }
    $("tai-consent-overlay").classList.add("open");
  }
  function openCreditConfirmModal(errData, retryArgs) {
    var _a, _b, _c, _d;
    aiState.pendingOverageSend = retryArgs;
    const q = errData && errData.quota || aiState.status && aiState.status.quota || {};
    const pr = aiState.status && aiState.status.pricing || {};
    const bal = Number((_b = (_a = errData && errData.creditBalance) != null ? _a : aiState.status && aiState.status.creditBalance) != null ? _b : 0);
    const remCap = Number((_d = (_c = q.creditRemaining) != null ? _c : pr.dailyCreditCap) != null ? _d : 80);
    const cap = Number(q.creditCap || pr.dailyCreditCap || 80);
    const cnyU = Number(pr.creditCnyUnit || 36e-4).toFixed(4);
    const usdU = Number(pr.creditUsdUnit || 5e-4).toFixed(4);
    const period = aiState.status && aiState.status.pricingPeriod || "\u95F2\u65F6\u4F18\u60E0";
    $("tai-credit-box").innerHTML = `
      <div>\u2022 \u5F53\u524D\u79EF\u5206\u4F59\u989D\uFF1A<b>${bal} Credit</b></div>
      <div>\u2022 \u4ECA\u65E5\u5269\u4F59\u62B5\u6263\u9650\u989D\uFF1A<b>${remCap} / ${cap} Credit</b></div>
      <div>\u2022 \u6298\u7B97\u6807\u51C6\uFF1A<b>1 Credit \u2248 \xA5${cnyU}</b>\uFF08$${usdU}\uFF0C\u5F53\u524D <b>${esc(period)}</b>\uFF0C\u6700\u4F4E ${Number(pr.minCreditsPerTurn || 1)} Credit/\u6761\uFF09</div>
      <div>\u2022 \u6D88\u8D39\u4FDD\u969C\uFF1A\u7EDD\u4E0D\u6263\u6210\u8D1F\u6570\uFF0C\u6BCF\u7B14\u6263\u51CF\u5747\u5728\u300C\u79EF\u5206\u660E\u7EC6\u300D\u900F\u660E\u53EF\u67E5\u3002</div>
    `;
    $("tai-credit-overlay").classList.add("open");
  }
  function sendMessage(rawText, opts) {
    return __async(this, null, function* () {
      const o = opts || {};
      if (aiState.streaming || aiState.uploadingImage) return;
      if (!isOfficialHost()) {
        toast("\u7981\u6B62\u975E\u5B98\u65B9\u57DF\u540D\u53CD\u4EE3\u8C03\u7528 Tovi AI");
        return;
      }
      const text = String(rawText != null ? rawText : $("tai-input") ? $("tai-input").value : "").trim();
      const attached = o.images ? o.images : aiState.pendingImages.slice();
      if (!text && !attached.length) return;
      if (!getToken()) {
        toast("\u8BF7\u5148\u8FD4\u56DE\u5546\u5E97\u626B\u7801\u7ED1\u5B9A\u667A\u80FD\u624B\u8868\u540E\u518D\u4F7F\u7528 Tovi AI");
        return;
      }
      if (text.length > 500) {
        toast("\u5355\u6761\u63D0\u95EE\u8BF7\u63A7\u5236\u5728 500 \u5B57\u4EE5\u5185");
        return;
      }
      if (!aiState.ticket) yield refreshStatus();
      const finalPrompt = text || "\u8BF7\u5E2E\u6211\u5206\u6790\u8FD9\u4E9B\u56FE\u7247\u7684\u5185\u5BB9\u3002";
      closePopovers();
      let th = getActiveThread();
      if (!th) th = createNewThread(finalPrompt.slice(0, 22));
      if (th.messages.length === 0) th.title = finalPrompt.slice(0, 26);
      const historyPayload = th.messages.slice(-24).map((m) => ({
        role: m.role,
        content: String(m.content || "").slice(0, 8e3)
      }));
      th.messages.push({
        role: "user",
        content: finalPrompt,
        images: attached.map((x) => ({ imageId: x.imageId, url: x.url })),
        ts: Date.now()
      });
      const aiMsg = {
        role: "assistant",
        content: "",
        reasoning: "",
        thinkSec: 0,
        _thinkExpanded: false,
        steps: [],
        deviceCard: null,
        recommendations: null,
        webSources: null,
        tierLabel: "",
        cacheHit: false,
        creditCharged: 0,
        billingDetail: null,
        ts: Date.now()
      };
      th.messages.push(aiMsg);
      th.updatedAt = Date.now();
      if ($("tai-input")) {
        $("tai-input").value = "";
        autoResizeInput();
      }
      aiState.pendingImages = [];
      renderPendingImages();
      aiState.streaming = true;
      updateSendButton();
      renderHistorySidebar();
      renderActiveThread();
      const msgIdx = th.messages.length - 1;
      const msgRow = document.querySelector(`[data-msg-idx="${msgIdx}"]`);
      const stepsSlot = msgRow ? msgRow.querySelector(`[data-steps-slot="${msgIdx}"]`) : null;
      const thinkSlot = msgRow ? msgRow.querySelector(`[data-think-slot="${msgIdx}"]`) : null;
      const devSlot = msgRow ? msgRow.querySelector(`[data-device-slot="${msgIdx}"]`) : null;
      const contentEl = msgRow ? msgRow.querySelector(`[data-md-body="${msgIdx}"]`) : null;
      let pendingReason = "";
      let displayedReason = "";
      let pendingContent = "";
      let displayedContent = "";
      let thinkStartedAt = 0;
      let thinkCollapsedOnce = false;
      let streamFinished = false;
      let rafId = 0;
      let lastPaintAt = 0;
      function ensureThinkDom(isThinking) {
        if (!thinkSlot) return null;
        let box = thinkSlot.querySelector(`[data-think-box="${msgIdx}"]`);
        if (!box) {
          thinkSlot.innerHTML = renderThinkingBoxHtml(aiMsg, msgIdx, isThinking);
          box = thinkSlot.querySelector(`[data-think-box="${msgIdx}"]`);
        }
        return box;
      }
      function paintLive(isFinal) {
        if (displayedReason) {
          const stillThinking = !displayedContent && !pendingContent && !isFinal;
          const box = ensureThinkDom(stillThinking);
          if (box) {
            box.classList.toggle("is-thinking", stillThinking);
            if (!stillThinking && !thinkCollapsedOnce) {
              thinkCollapsedOnce = true;
              box.classList.remove("expanded");
              aiMsg._thinkExpanded = false;
            }
            if (thinkStartedAt && stillThinking) {
              aiMsg.thinkSec = (performance.now() - thinkStartedAt) / 1e3;
            }
            const lbl = box.querySelector(`[data-think-lbl="${msgIdx}"]`);
            const sec = aiMsg.thinkSec ? `${aiMsg.thinkSec.toFixed(1)} \u79D2` : "";
            if (lbl) {
              lbl.textContent = stillThinking ? `\u6B63\u5728\u6DF1\u5EA6\u601D\u8003${sec ? "\uFF08" + sec + "\uFF09" : "..."}` : `\u5DF2\u6DF1\u5EA6\u601D\u8003${sec ? "\uFF08\u7528\u65F6 " + sec + "\uFF09" : ""}`;
            }
            const tb = box.querySelector(`[data-think-body="${msgIdx}"]`);
            if (tb) {
              tb.innerHTML = md().renderMarkdown(displayedReason);
              if (stillThinking && tb.parentElement) tb.parentElement.scrollTop = tb.parentElement.scrollHeight;
            }
          }
        }
        if (contentEl && (displayedContent || isFinal)) {
          contentEl.innerHTML = md().renderMarkdown(displayedContent) + (isFinal ? "" : '<span class="tai-caret"></span>');
        }
        scrollToBottom(false);
      }
      function drainFrame(ts) {
        let dirty = false;
        if (pendingReason.length > 0) {
          const rl = pendingReason.length;
          const rTake = rl > 120 ? Math.ceil(rl / 4) : rl > 32 ? Math.ceil(rl / 6) : Math.max(2, Math.min(5, rl));
          displayedReason += pendingReason.slice(0, rTake);
          pendingReason = pendingReason.slice(rTake);
          aiMsg.reasoning = displayedReason;
          dirty = true;
        } else if (pendingContent.length > 0) {
          if (thinkStartedAt && !aiMsg.thinkSec) {
            aiMsg.thinkSec = (performance.now() - thinkStartedAt) / 1e3;
          }
          const cl = pendingContent.length;
          const cTake = cl > 120 ? Math.ceil(cl / 5) : cl > 40 ? Math.ceil(cl / 7) : cl > 12 ? 3 : cl > 4 ? 2 : 1;
          displayedContent += pendingContent.slice(0, cTake);
          pendingContent = pendingContent.slice(cTake);
          aiMsg.content = displayedContent;
          dirty = true;
        }
        if (dirty && (!lastPaintAt || ts - lastPaintAt >= 32)) {
          lastPaintAt = ts;
          paintLive(false);
        }
        if (!streamFinished || pendingReason.length > 0 || pendingContent.length > 0) {
          rafId = requestAnimationFrame(drainFrame);
        } else {
          rafId = 0;
          aiMsg.reasoning = displayedReason;
          aiMsg.content = displayedContent;
          saveThreads();
          renderActiveThread();
        }
      }
      function ensureDraining() {
        if (!rafId) rafId = requestAnimationFrame(drainFrame);
      }
      const ctrl = new AbortController();
      aiState.abortCtrl = ctrl;
      const reqBody = {
        message: finalPrompt,
        imageIds: attached.map((x) => x.imageId),
        history: historyPayload,
        contextSummary: th.contextSummary || "",
        mode: aiState.mode,
        thinking: aiState.thinking,
        webSearch: o.forceWeb ? "on" : aiState.webSearch,
        includeDeviceInfo: getDeviceConsent() === "granted",
        deviceToken: getSelectedDeviceToken(),
        skill: o.skill || "",
        allowCreditOverage: !!(o.allowCreditOverage || aiState.allowCreditOverage)
      };
      try {
        const doPost = () => fetch("/api/v1/ai/chat/stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Watch-Token": getToken(),
            "X-Tovi-AI-Ticket": aiState.ticket || ""
          },
          credentials: "same-origin",
          body: JSON.stringify(reqBody),
          signal: ctrl.signal
        });
        let resp = yield doPost();
        if (resp.status === 403) {
          yield refreshStatus();
          resp = yield doPost();
        }
        if (!resp.ok) {
          let errObj = {};
          try {
            errObj = yield resp.json();
          } catch (e) {
          }
          th.messages.pop();
          th.messages.pop();
          aiState.streaming = false;
          aiState.abortCtrl = null;
          updateSendButton();
          renderActiveThread();
          if (errObj && errObj.needCreditConfirm) {
            openCreditConfirmModal(errObj, { text: finalPrompt, opts: __spreadProps(__spreadValues({}, o), { images: attached }) });
            return;
          }
          toast(errObj && errObj.error || `\u8BF7\u6C42\u5931\u8D25 (${resp.status})`);
          return;
        }
        const reader = resp.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let sseBuf = "";
        while (true) {
          const { value, done } = yield reader.read();
          if (done) break;
          sseBuf += decoder.decode(value, { stream: true });
          let sepIdx;
          while ((sepIdx = sseBuf.indexOf("\n\n")) !== -1) {
            const rawEv = sseBuf.slice(0, sepIdx).trim();
            sseBuf = sseBuf.slice(sepIdx + 2);
            if (!rawEv.startsWith("data:")) continue;
            const jsonStr = rawEv.slice(5).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;
            let ev;
            try {
              ev = JSON.parse(jsonStr);
            } catch (e) {
              continue;
            }
            if (ev.type === "tool_start") {
              aiMsg.steps.push({ tool: ev.tool, label: ev.label, running: true });
              if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
              scrollToBottom(false);
            } else if (ev.type === "tool_done") {
              const found = aiMsg.steps.find((s) => s.tool === ev.tool && s.running);
              if (found) {
                found.running = false;
                found.label = ev.label || found.label;
              } else aiMsg.steps.push({ tool: ev.tool, label: ev.label, running: false });
              if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
              scrollToBottom(false);
            } else if (ev.type === "compressing") {
              aiMsg.steps.push({ tool: "compress", kind: "compress", label: ev.label || "\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587\uFF0864K\uFF09...", running: true });
              if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
              scrollToBottom(false);
            } else if (ev.type === "compressed") {
              const cstep = aiMsg.steps.find((s) => s.tool === "compress");
              const lbl = `\u4E0A\u4E0B\u6587\u5DF2\u538B\u7F29\u81F3 ${(Number(ev.afterTokens || 0) / 1e3).toFixed(1)}K / 64K`;
              if (cstep) {
                cstep.running = false;
                cstep.label = lbl;
              } else aiMsg.steps.push({ tool: "compress", kind: "compress", label: lbl, running: false });
              if (ev.summary) th.contextSummary = ev.summary;
              if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
            } else if (ev.type === "device_card" && ev.device) {
              aiMsg.deviceCard = ev.device;
              if (devSlot) devSlot.innerHTML = renderDeviceCardHtml(ev.device);
            } else if (ev.type === "recommendations" && ev.data) {
              aiMsg.recommendations = ev.data;
              aiState.recRegistry[ev.data.panelId] = ev.data;
              aiState.latestRecPanelId = ev.data.panelId;
            } else if (ev.type === "web_sources" && Array.isArray(ev.sources)) {
              aiMsg.webSources = ev.sources;
            } else if (ev.type === "meta") {
              aiMsg.tierLabel = ev.tierLabel || "";
              aiMsg.cacheHit = !!ev.cacheHit;
            } else if (ev.type === "reasoning_delta" && ev.text) {
              if (!thinkStartedAt) thinkStartedAt = performance.now();
              pendingReason += ev.text;
              ensureDraining();
            } else if (ev.type === "delta" && ev.text) {
              if (thinkStartedAt && !aiMsg.thinkSec) aiMsg.thinkSec = (performance.now() - thinkStartedAt) / 1e3;
              pendingContent += ev.text;
              ensureDraining();
            } else if (ev.type === "done") {
              if (ev.contextTokens != null) th.contextTokens = Number(ev.contextTokens || 0);
              if (ev.contextSummary != null) th.contextSummary = ev.contextSummary;
              if (ev.quota && aiState.status) aiState.status.quota = ev.quota;
              if (ev.creditBalance != null && aiState.status) {
                aiState.status.creditBalance = Number(ev.creditBalance);
                const topCr = document.getElementById("top-credit-val");
                if (topCr) topCr.textContent = `${ev.creditBalance} Credit`;
              }
              aiMsg.creditCharged = Number(ev.creditCharged || 0);
              aiMsg.billingDetail = ev.billingDetail || null;
              aiMsg.tierLabel = ev.tierLabel || aiMsg.tierLabel;
            } else if (ev.type === "error") {
              pendingContent += (displayedContent || pendingContent ? "\n\n" : "") + `> \u26A0 ${ev.error || "\u751F\u6210\u4E2D\u65AD"}`;
              ensureDraining();
            }
          }
        }
      } catch (err) {
        if (err && err.name === "AbortError") {
          if (!displayedContent && !pendingContent) aiMsg.content = "\u5DF2\u505C\u6B62\u751F\u6210\u3002";
        } else {
          pendingContent += "\n\n> \u26A0 \u7F51\u7EDC\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
          ensureDraining();
        }
      } finally {
        streamFinished = true;
        aiState.streaming = false;
        aiState.abortCtrl = null;
        updateSendButton();
        if (!rafId) {
          aiMsg.reasoning = displayedReason + pendingReason;
          aiMsg.content = displayedContent + pendingContent;
          pendingReason = "";
          pendingContent = "";
          saveThreads();
          renderActiveThread();
        }
      }
    });
  }
  function stopStreaming() {
    if (aiState.abortCtrl) {
      try {
        aiState.abortCtrl.abort();
      } catch (e) {
      }
    }
  }
  function copyTextWithFeedback(text, btn, restoreHtml, doneLabel, isHtmlRestore) {
    const applyAnim = () => {
      if (!btn) return;
      clearTimeout(btn._copyTimer);
      btn.classList.remove("copied");
      void btn.offsetWidth;
      btn.classList.add("copied");
      btn.innerHTML = `<span class="tai-copy-chk"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 12.8 5 5L19.5 6.8"/></svg></span><span>${esc(doneLabel || "\u5DF2\u590D\u5236")}</span>`;
      btn._copyTimer = setTimeout(() => {
        btn.classList.remove("copied");
        if (isHtmlRestore) btn.innerHTML = restoreHtml;
        else btn.textContent = restoreHtml;
      }, 1800);
    };
    const str = String(text || "");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(applyAnim).catch(() => {
        try {
          const ta = document.createElement("textarea");
          ta.value = str;
          ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          applyAnim();
        } catch (err) {
        }
      });
    } else {
      try {
        const ta = document.createElement("textarea");
        ta.value = str;
        ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        applyAnim();
      } catch (err) {
      }
    }
  }
  function updateSendButton() {
    const btn = $("tai-send-btn");
    const inp = $("tai-input");
    if (!btn) return;
    if (aiState.streaming) {
      btn.disabled = false;
      btn.classList.add("streaming");
      btn.innerHTML = SVG.stop;
      btn.title = "\u505C\u6B62\u751F\u6210";
    } else {
      btn.classList.remove("streaming");
      btn.innerHTML = SVG.send;
      btn.title = "\u53D1\u9001\uFF08Enter\uFF09";
      const hasInput = inp && inp.value.trim().length > 0 || aiState.pendingImages.length > 0;
      btn.disabled = !hasInput || aiState.uploadingImage;
    }
  }
  function autoResizeInput() {
    const inp = $("tai-input");
    if (!inp) return;
    inp.style.height = "auto";
    inp.style.height = Math.min(170, Math.max(44, inp.scrollHeight)) + "px";
    updateSendButton();
  }
  function bindEvents() {
    const root = $("tovi-ai-screen");
    $("tai-sb-collapse").addEventListener("click", () => {
      if (window.innerWidth <= 820) {
        aiState.mobileSidebarOpen = false;
        root.classList.remove("mobile-sidebar-open");
      } else {
        aiState.sidebarCollapsed = !aiState.sidebarCollapsed;
        root.classList.toggle("sidebar-collapsed", aiState.sidebarCollapsed);
      }
    });
    $("tai-top-sb-toggle").addEventListener("click", () => {
      if (window.innerWidth <= 820) {
        aiState.mobileSidebarOpen = !aiState.mobileSidebarOpen;
        root.classList.toggle("mobile-sidebar-open", aiState.mobileSidebarOpen);
      } else {
        aiState.sidebarCollapsed = !aiState.sidebarCollapsed;
        root.classList.toggle("sidebar-collapsed", aiState.sidebarCollapsed);
      }
    });
    $("tai-mobile-backdrop").addEventListener("click", () => {
      aiState.mobileSidebarOpen = false;
      root.classList.remove("mobile-sidebar-open");
    });
    $("tai-back-store").addEventListener("click", closeWorkspace);
    $("tai-top-back-btn").addEventListener("click", closeWorkspace);
    $("tai-new-chat").addEventListener("click", () => {
      if (aiState.streaming) stopStreaming();
      aiState.activeThreadId = "";
      aiState.pendingImages = [];
      renderPendingImages();
      aiState.mobileSidebarOpen = false;
      root.classList.remove("mobile-sidebar-open");
      renderHistorySidebar();
      renderActiveThread();
      if ($("tai-input")) $("tai-input").focus();
    });
    $("tai-clear-all").addEventListener("click", () => __async(null, null, function* () {
      if (!aiState.threads.length) return;
      const ok = global.ToviUiModal && global.ToviUiModal.confirm ? yield global.ToviUiModal.confirm({ title: "\u6E05\u7A7A\u5386\u53F2\u5BF9\u8BDD", message: "\u786E\u5B9A\u6E05\u7A7A\u672C\u673A\u4FDD\u5B58\u7684\u5168\u90E8 Tovi AI \u5386\u53F2\u5BF9\u8BDD\u5417\uFF1F", danger: true }) : window.confirm("\u786E\u5B9A\u6E05\u7A7A\u672C\u673A\u4FDD\u5B58\u7684\u5168\u90E8 Tovi AI \u5386\u53F2\u5BF9\u8BDD\u5417\uFF1F");
      if (!ok) return;
      aiState.threads = [];
      aiState.activeThreadId = "";
      saveThreads();
      renderHistorySidebar();
      renderActiveThread();
      toast("\u5DF2\u6E05\u7A7A\u5386\u53F2\u5BF9\u8BDD");
    }));
    $("tai-theme-toggle").addEventListener("click", () => {
      const btn = document.getElementById("theme-toggle-btn");
      if (btn) btn.click();
    });
    $("tai-history-list").addEventListener("click", (e) => {
      const delBtn = e.target.closest("[data-th-del]");
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.getAttribute("data-th-del");
        aiState.threads = aiState.threads.filter((t) => t.id !== id);
        if (aiState.activeThreadId === id) aiState.activeThreadId = aiState.threads[0] ? aiState.threads[0].id : "";
        saveThreads();
        renderHistorySidebar();
        renderActiveThread();
        return;
      }
      const item = e.target.closest("[data-th-id]");
      if (item) {
        if (aiState.streaming) stopStreaming();
        aiState.activeThreadId = item.getAttribute("data-th-id");
        aiState.mobileSidebarOpen = false;
        root.classList.remove("mobile-sidebar-open");
        renderHistorySidebar();
        renderActiveThread();
      }
    });
    $("tai-chip-img").addEventListener("click", () => {
      const fi = $("tai-file-input");
      if (fi) {
        fi.value = "";
        fi.click();
      }
    });
    $("tai-file-input").addEventListener("change", (e) => {
      if (e.target.files && e.target.files.length) handleImageFiles(e.target.files);
    });
    const compCard = $("tai-composer-card");
    compCard.addEventListener("dragover", (e) => {
      e.preventDefault();
      compCard.classList.add("drag-over");
    });
    compCard.addEventListener("dragleave", () => compCard.classList.remove("drag-over"));
    compCard.addEventListener("drop", (e) => {
      e.preventDefault();
      compCard.classList.remove("drag-over");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleImageFiles(e.dataTransfer.files);
      }
    });
    $("tai-input").addEventListener("paste", (e) => {
      const items = e.clipboardData && e.clipboardData.items || [];
      const imgs = [];
      for (const it of items) {
        if (it.type && it.type.startsWith("image/")) {
          const f = it.getAsFile();
          if (f) imgs.push(f);
        }
      }
      if (imgs.length) {
        e.preventDefault();
        handleImageFiles(imgs);
      }
    });
    root.addEventListener("click", (e) => {
      const rmImg = e.target.closest("[data-rm-img]");
      if (rmImg) {
        const idx = Number(rmImg.getAttribute("data-rm-img"));
        aiState.pendingImages.splice(idx, 1);
        renderPendingImages();
        return;
      }
      const zoomImg = e.target.closest("[data-zoom-img]");
      if (zoomImg) {
        const u = zoomImg.getAttribute("data-zoom-img");
        if (global.ToviPlayUI && global.ToviPlayUI.openLightbox) global.ToviPlayUI.openLightbox([u], 0);
        else if (u) window.open(u, "_blank", "noopener");
        return;
      }
      const togThink = e.target.closest("[data-toggle-think]");
      if (togThink) {
        const idx = Number(togThink.getAttribute("data-toggle-think"));
        const box = togThink.closest(`[data-think-box="${idx}"]`);
        const th = getActiveThread();
        if (box) {
          const next = !box.classList.contains("expanded");
          box.classList.toggle("expanded", next);
          if (th && th.messages[idx]) {
            th.messages[idx]._thinkExpanded = next;
            if (next) {
              const tb = box.querySelector(`[data-think-body="${idx}"]`);
              const rawR = th.messages[idx].reasoning || "";
              if (tb && md().hasMathSyntax(rawR)) md().typesetMath(tb, rawR);
            }
          }
        }
        return;
      }
      const openPrice = e.target.closest("[data-open-pricing]");
      if (openPrice) {
        openPricingModal();
        return;
      }
      const openSrc = e.target.closest("[data-open-sources]");
      if (openSrc) {
        openSourcesPanel(openSrc.getAttribute("data-open-sources"));
        return;
      }
      const cite = e.target.closest("[data-cite-idx]");
      if (cite) {
        const row = cite.closest(".tai-msg-ai");
        const mk = row && row.getAttribute("data-msg-key");
        if (mk && aiState.sourcesRegistry[mk]) {
          openSourcesPanel(mk, Number(cite.getAttribute("data-cite-idx")));
        }
        return;
      }
      const actBtn = e.target.closest("[data-quick-act]");
      if (actBtn) {
        const qa = QUICK_ACTIONS[actBtn.getAttribute("data-quick-act")];
        if (qa) {
          aiState.mobileSidebarOpen = false;
          root.classList.remove("mobile-sidebar-open");
          sendMessage(qa.prompt, { skill: qa.skill });
        }
        return;
      }
      const recBtn = e.target.closest("[data-open-rec-panel]");
      if (recBtn) {
        openRecommendationPanel(recBtn.getAttribute("data-open-rec-panel"));
        return;
      }
      const toviLink = e.target.closest("[data-tovi-link]");
      if (toviLink) {
        const act = toviLink.getAttribute("data-tovi-link");
        if (act === "recommend-panel" || act.startsWith("recommend")) openRecommendationPanel(aiState.latestRecPanelId);
        return;
      }
      const workCard = e.target.closest("[data-open-work-id]");
      if (workCard) {
        jumpToStoreWork(workCard.getAttribute("data-open-work-id"), workCard.getAttribute("data-open-work-store"));
        return;
      }
      const copyCode = e.target.closest("[data-copy-code]");
      if (copyCode) {
        const pre = copyCode.closest(".tai-code-wrap") && copyCode.closest(".tai-code-wrap").querySelector("code");
        if (pre) {
          copyTextWithFeedback(pre.textContent || "", copyCode, "\u590D\u5236\u4EE3\u7801", "\u5DF2\u590D\u5236");
        }
        return;
      }
      const copyMsg = e.target.closest("[data-copy-msg]");
      if (copyMsg) {
        const th = getActiveThread();
        const m = th && th.messages[Number(copyMsg.getAttribute("data-copy-msg"))];
        if (m) {
          copyTextWithFeedback(m.content || "", copyMsg, `${SVG.copy}<span>\u590D\u5236</span>`, "\u5DF2\u590D\u5236", true);
        }
        return;
      }
      const retryMsg = e.target.closest("[data-retry-msg]");
      if (retryMsg && !aiState.streaming) {
        const th = getActiveThread();
        if (th && th.messages.length >= 2) {
          th.messages.pop();
          const lastUser = th.messages.pop();
          if (lastUser && lastUser.role === "user") sendMessage(lastUser.content, { images: lastUser.images || [] });
        }
        return;
      }
      const recFilterBtn = e.target.closest("[data-rec-filter]");
      if (recFilterBtn) {
        aiState.recFilter = recFilterBtn.getAttribute("data-rec-filter");
        const rec = aiState.recRegistry[aiState.activeRecPanelId];
        if (rec) renderRecPanelBody(rec);
        return;
      }
      const selDevBtn = e.target.closest("[data-select-dev-tok]");
      if (selDevBtn) {
        const nextTok = selDevBtn.getAttribute("data-select-dev-tok") || "";
        closePopovers();
        if (nextTok) {
          aiState.selectedDeviceToken = nextTok;
          refreshStatus().then(() => {
            if (getDeviceConsent() !== "granted") {
              openConsentModal();
            } else {
              const m = aiState.status && aiState.status.devicePreview && aiState.status.devicePreview.model || "\u624B\u8868";
              toast(`\u5DF2\u5207\u6362\u5F53\u524D\u54A8\u8BE2\u8BBE\u5907\uFF1A${m}`);
            }
          });
        }
        return;
      }
      if (!e.target.closest(".tai-popover") && !e.target.closest("#tai-mode-btn") && !e.target.closest("#tai-chip-device")) closePopovers();
    });
    $("tai-mode-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      const pop = $("tai-mode-popover");
      const open = !pop.classList.contains("open");
      closePopovers();
      if (open) {
        pop.classList.add("open");
        $("tai-mode-btn").classList.add("open");
      }
    });
    document.querySelectorAll("[data-mode-opt]").forEach((el) => {
      el.addEventListener("click", () => {
        aiState.mode = el.getAttribute("data-mode-opt") || "fast";
        syncControlsUI();
      });
    });
    document.querySelectorAll("[data-think-opt]").forEach((el) => {
      el.addEventListener("click", () => {
        aiState.thinking = el.getAttribute("data-think-opt") || "standard";
        syncControlsUI();
      });
    });
    function openDevicePopoverOrConsent(e) {
      if (e) e.stopPropagation();
      if (!getToken()) {
        toast("\u8BF7\u5148\u7ED1\u5B9A\u667A\u80FD\u624B\u8868\u540E\u518D\u9009\u62E9\u8BBE\u5907");
        return;
      }
      const ws = getBoundWatches();
      if (ws.length > 1 || getDeviceConsent() === "granted") {
        const pop = $("tai-dev-popover");
        const open = !pop.classList.contains("open");
        closePopovers();
        if (open) {
          renderDevicePopover();
          pop.classList.add("open");
        }
        return;
      }
      openConsentModal();
    }
    $("tai-chip-device").addEventListener("click", openDevicePopoverOrConsent);
    $("tai-sb-user-card").addEventListener("click", openDevicePopoverOrConsent);
    $("tai-dev-pop-off").addEventListener("click", () => {
      closePopovers();
      setDeviceConsent("declined");
      syncStatusUI();
      toast("\u5DF2\u5173\u95ED\u672C\u6B21\u5BF9\u8BDD\u7684\u8BBE\u5907\u4FE1\u606F\u9644\u5E26");
    });
    $("tai-chip-web").addEventListener("click", () => {
      aiState.webSearch = aiState.webSearch === "on" ? "auto" : "on";
      syncControlsUI();
    });
    $("tai-consent-accept").addEventListener("click", () => {
      setDeviceConsent("granted");
      $("tai-consent-overlay").classList.remove("open");
      syncStatusUI();
      toast("\u5DF2\u6388\u6743\u8BFB\u53D6\u8131\u654F\u624B\u8868\u4FE1\u606F\uFF08\u968F\u65F6\u53EF\u4E00\u952E\u64A4\u9500\uFF09");
    });
    $("tai-consent-decline").addEventListener("click", () => {
      setDeviceConsent("declined");
      $("tai-consent-overlay").classList.remove("open");
      syncStatusUI();
    });
    $("tai-credit-cancel").addEventListener("click", () => {
      aiState.pendingOverageSend = null;
      $("tai-credit-overlay").classList.remove("open");
    });
    $("tai-credit-confirm").addEventListener("click", () => {
      aiState.allowCreditOverage = true;
      $("tai-credit-overlay").classList.remove("open");
      const pend = aiState.pendingOverageSend;
      aiState.pendingOverageSend = null;
      if (pend) sendMessage(pend.text, __spreadProps(__spreadValues({}, pend.opts || {}), { allowCreditOverage: true }));
    });
    $("tai-rec-close").addEventListener("click", () => $("tai-rec-overlay").classList.remove("open"));
    $("tai-rec-overlay").addEventListener("click", (e) => {
      if (e.target === $("tai-rec-overlay")) $("tai-rec-overlay").classList.remove("open");
    });
    $("tai-src-close").addEventListener("click", () => $("tai-sources-overlay").classList.remove("open"));
    $("tai-sources-overlay").addEventListener("click", (e) => {
      if (e.target === $("tai-sources-overlay")) $("tai-sources-overlay").classList.remove("open");
    });
    $("tai-top-quota-pill").addEventListener("click", openPricingModal);
    $("tai-credit-open-price").addEventListener("click", openPricingModal);
    $("tai-price-close").addEventListener("click", () => $("tai-pricing-overlay").classList.remove("open"));
    $("tai-pricing-overlay").addEventListener("click", (e) => {
      if (e.target === $("tai-pricing-overlay")) $("tai-pricing-overlay").classList.remove("open");
    });
    $("tai-input").addEventListener("input", autoResizeInput);
    $("tai-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (!aiState.streaming) sendMessage();
      } else if (e.key === "Escape") {
        closePopovers();
      }
    });
    $("tai-send-btn").addEventListener("click", () => {
      if (aiState.streaming) stopStreaming();
      else sendMessage();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && aiState.open) {
        if ($("tai-pricing-overlay").classList.contains("open")) $("tai-pricing-overlay").classList.remove("open");
        else if ($("tai-sources-overlay").classList.contains("open")) $("tai-sources-overlay").classList.remove("open");
        else if ($("tai-rec-overlay").classList.contains("open")) $("tai-rec-overlay").classList.remove("open");
        else if ($("tai-consent-overlay").classList.contains("open")) $("tai-consent-overlay").classList.remove("open");
        else if ($("tai-credit-overlay").classList.contains("open")) $("tai-credit-overlay").classList.remove("open");
      }
    });
  }
  function openPricingModal() {
    var _a, _b, _c, _d, _e, _f, _g;
    const st = aiState.status || {};
    const q = st.quota || {};
    const pr = st.pricing || {};
    const off = pr.offPeak || { inputMissCny: 1.08, inputMissUsd: 0.15, inputHitCny: 0.022, inputHitUsd: 3e-3, outputCny: 4.32, outputUsd: 0.6 };
    const pk = pr.peak || { inputMissCny: 2.16, inputMissUsd: 0.3, inputHitCny: 0.043, inputHitUsd: 6e-3, outputCny: 8.64, outputUsd: 1.2 };
    const freeLim = Number((_b = (_a = pr.dailyFreeLimit) != null ? _a : q.freeLimit) != null ? _b : 40);
    const crCap = Number((_d = (_c = pr.dailyCreditCap) != null ? _c : q.creditCap) != null ? _d : 80);
    const cnyUnit = Number(pr.creditCnyUnit || 36e-4);
    const usdUnit = Number(pr.creditUsdUnit || 5e-4);
    const minCr = Number(pr.minCreditsPerTurn || 1);
    const cacheCr = Number((_e = pr.cacheHitCredits) != null ? _e : 1);
    const isPeak = !!st.isPeak;
    const period = st.pricingPeriod || (isPeak ? "\u9AD8\u5CF0\u65F6\u6BB5" : "\u95F2\u65F6\u4F18\u60E0");
    const badge = $("tai-price-live-badge");
    if (badge) {
      badge.classList.toggle("is-peak", isPeak);
      badge.textContent = `\u25CF \u5F53\u524D\u8BA1\u4EF7\u65F6\u6BB5\uFF1A${period}`;
    }
    const sub = $("tai-price-live-sub");
    if (sub) {
      sub.textContent = st.bound ? `\u4ECA\u65E5\u514D\u8D39\u5269 ${Number((_f = q.freeRemaining) != null ? _f : freeLim)}/${freeLim} \u6B21 \xB7 \u4F59\u989D ${Number((_g = st.creditBalance) != null ? _g : 0)} Credit \xB7 \u6309\u4EBA\u6C11\u5E01\u4E3A\u4E3B\u6807\u4EF7` : `\u4EBA\u6C11\u5E01\u4E3A\u4E3B\uFF08\u9644\u7F8E\u5143\u53C2\u8003\uFF09\xB7 \u516C\u5F00\u900F\u660E \xB7 \u4E25\u683C\u9075\u5FAA Credit \u975E\u8D27\u5E01\u89C4\u8303`;
    }
    const estCr = (tier, miss, hit, out) => {
      const usd = miss / 1e6 * tier.inputMissUsd + hit / 1e6 * tier.inputHitUsd + out / 1e6 * tier.outputUsd;
      const cny = usd * Number(pr.usdToCny || 7.2);
      return { cr: Math.max(minCr, Math.ceil(usd / usdUnit)), cny: cny.toFixed(4), usd: usd.toFixed(5) };
    };
    const s1Off = estCr(off, 800, 1200, 600), s1Pk = estCr(pk, 800, 1200, 600);
    const s2Off = estCr(off, 2e3, 1500, 2200), s2Pk = estCr(pk, 2e3, 1500, 2200);
    const s3Off = estCr(off, 8e3, 12e3, 4e3), s3Pk = estCr(pk, 8e3, 12e3, 4e3);
    const body = $("tai-price-body");
    if (body) {
      body.innerHTML = `
        <div class="tai-price-kpis">
          <div class="tai-price-kpi">
            <div class="tai-price-kpi-v">${freeLim} \u6B21 / \u5929</div>
            <div class="tai-price-kpi-l">\u6BCF\u65E5\u514D\u8D39\u5BF9\u8BDD\uFF080 \u70B9\u81EA\u52A8\u91CD\u7F6E\uFF09</div>
          </div>
          <div class="tai-price-kpi">
            <div class="tai-price-kpi-v">${crCap} Credit / \u5929</div>
            <div class="tai-price-kpi-l">\u8D85\u989D\u6309\u91CF\u62B5\u6263\u6BCF\u65E5\u4E0A\u9650</div>
          </div>
          <div class="tai-price-kpi">
            <div class="tai-price-kpi-v">\xA5${cnyUnit.toFixed(4)}</div>
            <div class="tai-price-kpi-l">\u6BCF 1 Credit \u6298\u7B97\u57FA\u51C6\uFF08$${usdUnit.toFixed(4)}\uFF09</div>
          </div>
        </div>

        <div class="tai-price-cards">
          <div class="tai-rate-card${!isPeak ? " featured" : ""}">
            <div class="tai-rate-head">
              <span class="tai-rate-name">\u95F2\u65F6\u4F18\u60E0</span>
              <span class="tai-rate-tag off">\u7701 50%</span>
            </div>
            <div class="tai-rate-time">\u5468\u672B\u5168\u5929 \xB7 \u5DE5\u4F5C\u65E5\u975E\u9AD8\u5CF0\u65F6\u6BB5</div>
            <div class="tai-rate-rows">
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">\u65B0\u589E\u8F93\u5165</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">\xA5${Number(off.inputMissCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${off.inputMissUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">\u7F13\u5B58\u547D\u4E2D</span>
                <span class="tai-rate-val"><span class="tai-rate-cny" style="color:var(--tai-ok);">\xA5${Number(off.inputHitCny).toFixed(3)}</span><span class="tai-rate-usd">/ 1M ($${off.inputHitUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">\u8F93\u51FA\uFF08\u542B\u601D\u8003\uFF09</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">\xA5${Number(off.outputCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${off.outputUsd})</span></span>
              </div>
            </div>
          </div>

          <div class="tai-rate-card${isPeak ? " featured" : ""}">
            <div class="tai-rate-head">
              <span class="tai-rate-name">\u9AD8\u5CF0\u65F6\u6BB5</span>
              <span class="tai-rate-tag peak">\u5DE5\u4F5C\u65E5\u9AD8\u5CF0</span>
            </div>
            <div class="tai-rate-time">\u5468\u4E00\u81F3\u5468\u4E94 09:00\u201312:00 / 14:00\u201318:00</div>
            <div class="tai-rate-rows">
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">\u65B0\u589E\u8F93\u5165</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">\xA5${Number(pk.inputMissCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${pk.inputMissUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">\u7F13\u5B58\u547D\u4E2D</span>
                <span class="tai-rate-val"><span class="tai-rate-cny" style="color:var(--tai-ok);">\xA5${Number(pk.inputHitCny).toFixed(3)}</span><span class="tai-rate-usd">/ 1M ($${pk.inputHitUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">\u8F93\u51FA\uFF08\u542B\u601D\u8003\uFF09</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">\xA5${Number(pk.outputCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${pk.outputUsd})</span></span>
              </div>
            </div>
          </div>
        </div>

        <div class="tai-conv-banner">
          <div class="tai-conv-formula">\u6298\u7B97\u516C\u5F0F\uFF1A1 Credit \u2248 \xA5${cnyUnit.toFixed(4)}\uFF08$${usdUnit.toFixed(4)}\uFF09</div>
          <div class="tai-conv-sub">\u5411\u4E0A\u53D6\u6574 \xB7 \u5355\u6761\u6700\u4F4E ${minCr} Credit \xB7 FAQ \u7F13\u5B58\u4EC5 ${cacheCr} Credit \xB7 \u7EBF\u8DEF\u6545\u969C 0 \u6263\u8D39</div>
        </div>

        <div class="tai-scen-list">
          <div class="tai-scen-row">
            <div>
              <div class="tai-scen-name">\u65E5\u5E38\u77ED\u95EE\u7B54 / \u7F13\u5B58\u547D\u4E2D</div>
              <div class="tai-scen-desc">\u8F93\u5165 2K\uFF08\u7F13\u5B58 1.2K\uFF09\xB7 \u8F93\u51FA 600 Tokens</div>
            </div>
            <div class="tai-scen-cost">
              <div class="tai-scen-cr">\u95F2\u65F6 ${s1Off.cr} / \u9AD8\u5CF0 ${s1Pk.cr} Credit</div>
              <div class="tai-scen-rmb">\u7EA6 \xA5${s1Off.cny}\u2013\xA5${s1Pk.cny}\uFF08$${s1Off.usd}\u2013$${s1Pk.usd}\uFF09</div>
            </div>
          </div>
          <div class="tai-scen-row">
            <div>
              <div class="tai-scen-name">\u5E26\u601D\u8003\u94FE\u7684\u624B\u8868\u6392\u969C / \u4F5C\u54C1\u63A8\u8350</div>
              <div class="tai-scen-desc">\u8F93\u5165 3.5K\uFF08\u7F13\u5B58 1.5K\uFF09\xB7 \u8F93\u51FA 2.2K Tokens</div>
            </div>
            <div class="tai-scen-cost">
              <div class="tai-scen-cr">\u95F2\u65F6 ${s2Off.cr} / \u9AD8\u5CF0 ${s2Pk.cr} Credit</div>
              <div class="tai-scen-rmb">\u7EA6 \xA5${s2Off.cny}\u2013\xA5${s2Pk.cny}\uFF08$${s2Off.usd}\u2013$${s2Pk.usd}\uFF09</div>
            </div>
          </div>
          <div class="tai-scen-row">
            <div>
              <div class="tai-scen-name">20K \u957F\u5BF9\u8BDD + \u6DF1\u5EA6\u957F\u6587\u8F93\u51FA</div>
              <div class="tai-scen-desc">\u8F93\u5165 20K\uFF08\u7F13\u5B58 12K\uFF09\xB7 \u8F93\u51FA 4K Tokens</div>
            </div>
            <div class="tai-scen-cost">
              <div class="tai-scen-cr">\u95F2\u65F6 ${s3Off.cr} / \u9AD8\u5CF0 ${s3Pk.cr} Credit</div>
              <div class="tai-scen-rmb">\u7EA6 \xA5${s3Off.cny}\u2013\xA5${s3Pk.cny}\uFF08$${s3Off.usd}\u2013$${s3Pk.usd}\uFF09</div>
            </div>
          </div>
        </div>

        <div class="tai-price-notes">
          <div class="tai-price-note"><b>\u975E\u8D27\u5E01 \xB7 \u96F6\u5145\u503C</b>Credit \u4EC5\u901A\u8FC7\u514D\u8D39\u7B7E\u5230\u3001\u6D3B\u52A8\u4E0E\u521B\u4F5C\u6FC0\u52B1\u83B7\u5F97\uFF0C\u6C38\u4E45\u7981\u6B62\u5145\u503C\u6216\u63D0\u73B0\u3002</div>
          <div class="tai-price-note"><b>\u4E8C\u6B21\u786E\u8BA4 \xB7 \u53CC\u91CD\u5C01\u9876</b>\u514D\u8D39\u7528\u5B8C\u987B\u7ECF\u786E\u8BA4\u624D\u4F1A\u62B5\u6263\uFF0C\u53D7\u6BCF\u65E5\u9650\u989D\u4E0E\u4F59\u989D\u53CC\u91CD\u5C01\u9876\uFF0C\u6C38\u4E0D\u900F\u652F\u3002</div>
          <div class="tai-price-note"><b>\u8D26\u5355\u900F\u660E\u53EF\u67E5</b>\u6BCF\u7B14\u62B5\u6263\u5747\u5B8C\u6574\u8BB0\u5F55\u4E8E\u300C\u79EF\u5206\u4E2D\u5FC3 \u2192 \u79EF\u5206\u660E\u7EC6\u300D\uFF0C\u968F\u65F6\u53EF\u6838\u5BF9\u3002</div>
        </div>
      `;
    }
    $("tai-pricing-overlay").classList.add("open");
  }
  function _syncAiViewportHeight() {
    const root = $("tovi-ai-screen");
    if (!root || !aiState.open) return;
    if (window.visualViewport && window.innerWidth <= 820) {
      root.style.height = Math.round(window.visualViewport.height) + "px";
      root.style.top = Math.round(window.visualViewport.offsetTop || 0) + "px";
    } else {
      root.style.height = "";
      root.style.top = "";
    }
  }
  function openWorkspace(prevViewName) {
    return __async(this, null, function* () {
      if (!isOfficialHost()) {
        toast("\u8BF7\u5728 Tovi Play \u5B98\u65B9\u57DF\u540D\uFF08https://play.example.com\uFF09\u4E0B\u4F7F\u7528 Tovi AI");
        return;
      }
      ensureMounted();
      if (prevViewName && prevViewName !== "ai") aiState.prevView = prevViewName;
      aiState.open = true;
      loadThreads();
      renderHistorySidebar();
      renderActiveThread();
      const root = $("tovi-ai-screen");
      document.documentElement.classList.add("tovi-ai-open");
      root.classList.add("open");
      root.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      _syncAiViewportHeight();
      if (window.visualViewport && !aiState._vvBound) {
        aiState._vvBound = true;
        window.visualViewport.addEventListener("resize", _syncAiViewportHeight);
        window.visualViewport.addEventListener("scroll", _syncAiViewportHeight);
      }
      yield refreshStatus();
      if ($("tai-input") && window.innerWidth > 820) $("tai-input").focus();
      if (aiState.status && aiState.status.bound && !getDeviceConsent()) {
        setTimeout(() => {
          if (aiState.open && !getDeviceConsent()) openConsentModal();
        }, 320);
      }
    });
  }
  function closeWorkspace(skipSwitch) {
    if (!aiState.mounted) return;
    aiState.open = false;
    const root = $("tovi-ai-screen");
    document.documentElement.classList.remove("tovi-ai-open");
    root.classList.remove("open", "mobile-sidebar-open");
    root.style.height = "";
    root.style.top = "";
    root.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    closePopovers();
    if (skipSwitch) return;
    const target = aiState.prevView || "lobby";
    const authed = !!(bridge().isAuthenticated && bridge().isAuthenticated());
    if (bridge().switchView && target && target !== "gate") {
      if (authed || target === "sandbox") {
        bridge().switchView(target);
      }
    }
  }
  global.ToviAI = {
    open: openWorkspace,
    close: closeWorkspace,
    isOpen: () => aiState.open,
    openRecommendationPanel
  };
})(window);
