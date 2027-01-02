/* ==========================================================================
   Tovi AI · Tovi Play Native Full-Screen Workspace Controller (v572)
   - Complete real-time collapsible Model Thinking Chain (buffered smooth stream)
   - Compact Web Sources Capsule Pill with overlapping real website favicons
     + click-to-open Sources Drawer Panel
   - Multimodal image upload (max 3 images, max 3 MB each, 2h server TTL auto-delete)
     supporting click, drag-and-drop, and Ctrl+V paste
   - Anti-reverse-proxy host guard + HMAC session ticket verification
   - Full Markdown + self-hosted MathJax LaTeX rendering (zero render bugs)
   - ZERO raw model names exposed; ZERO browser-native controls
   ========================================================================== */
(function (global) {
  "use strict";

  const ALLOWED_CLIENT_HOSTS = new Set(["play.tovistudio.top", "tovi.xfane.com", "localhost", "127.0.0.1"]);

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
    wrench: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>',
  };

  const QUICK_ACTIONS = {
    compat: { prompt: "请帮我体检一下当前绑定手表的兼容能力与注意事项", skill: "compat" },
    fonts: { prompt: "我这台机型可以用哪些字体？请整理并给我推荐大面板", skill: "recommend" },
    dials: { prompt: "帮我推荐几款免费又精致的手表表盘", skill: "recommend" },
    rpk: { prompt: "推荐几款实用、稳定的 RPK 快应用", skill: "recommend" },
    rescue: { prompt: "RPK 安装方式 1 到 4 有什么区别？万一主题黑屏怎么急救？", skill: "troubleshoot" },
  };

  const WELCOME_CHIPS = [
    { label: "体检我的手表", sub: "10 项硬件能力与系统兼容诊断", icon: "watch", action: "compat" },
    { label: "查我机型可用字体", sub: "按设备自动筛选并展开推荐面板", icon: "spark", action: "fonts" },
    { label: "推荐免费精选表盘", sub: "探索热门表盘与 DIY 创意作品", icon: "apps", action: "dials" },
    { label: "安装与黑屏急救", sub: "RPK 方式 1~4 对比与一键还原", icon: "wrench", action: "rescue" },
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
    pendingImages: [],      // [{ imageId, url, sizeBytes, localPreview }]
    uploadingImage: false,
    recRegistry: {},
    latestRecPanelId: "",
    activeRecPanelId: "",
    recFilter: "all",
    sourcesRegistry: {},    // msgKey -> sources[]
    pendingOverageSend: null,
  };

  function bridge() { return global.ToviAppBridge || {}; }
  function md() { return global.ToviAIMarkdown || { escapeHtml: (s) => String(s || ""), renderMarkdown: (s) => String(s || ""), typesetMath: () => Promise.resolve() }; }
  function esc(s) { return md().escapeHtml(s); }
  function getToken() { return (bridge().getActiveToken && bridge().getActiveToken()) || ""; }
  function toast(msg) { if (bridge().snack) bridge().snack(msg); }
  function $(id) { return document.getElementById(id); }

  function isOfficialHost() {
    try { return ALLOWED_CLIENT_HOSTS.has(String(global.location.hostname || "").toLowerCase()); }
    catch (e) { return false; }
  }

  function consentKey() { return "tovi_ai_device_consent_" + (getToken() || "guest"); }
  function threadsKey() { return "tovi_ai_threads_v1_" + (getToken() || "guest"); }

  function getDeviceConsent() {
    try { return localStorage.getItem(consentKey()) || ""; } catch (e) { return ""; }
  }
  function setDeviceConsent(val) {
    try {
      if (!val) localStorage.removeItem(consentKey());
      else localStorage.setItem(consentKey(), val);
    } catch (e) {}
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
    } catch (e) {}
  }

  function getActiveThread() {
    return aiState.threads.find((t) => t.id === aiState.activeThreadId) || null;
  }

  function createNewThread(initialTitle) {
    const id = "th_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    const th = {
      id,
      title: initialTitle || "新对话",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      contextTokens: 0,
      contextSummary: "",
      messages: [],
    };
    aiState.threads.unshift(th);
    aiState.activeThreadId = id;
    saveThreads();
    return th;
  }

  // Safe image tag with guaranteed monogram fallback
  function renderSafeThumb(url, name, isLarge) {
    const letter = esc((String(name || "T").trim()[0] || "T").toUpperCase());
    const fbCls = isLarge ? "tai-rec-card-fallback" : "tai-work-fallback";
    if (!url) return `<span class="${fbCls}">${letter}</span>`;
    return `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" /><span class="${fbCls}" style="display:none;align-items:center;justify-content:center;">${letter}</span>`;
  }

  // Real website favicon with instant initial fallback
  function renderRealFavicon(src) {
    const dom = String((src && src.domain) || "W").trim();
    const letter = esc((dom[0] || "W").toUpperCase());
    const fav = (src && src.faviconUrl) || (dom ? `/api/v1/ai/favicon?domain=${encodeURIComponent(dom)}` : "");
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
          <button type="button" class="tai-icon-btn" id="tai-sb-collapse" title="收起侧边栏">${SVG.sidebar}</button>
        </div>

        <button type="button" class="tai-sb-new" id="tai-new-chat">
          ${SVG.newChat}
          <span>开启新对话</span>
        </button>

        <button type="button" class="tai-sb-back" id="tai-back-store">
          ${SVG.back}
          <span>返回 Tovi Play 商店</span>
        </button>

        <div class="tai-sb-tools">
          <button type="button" class="tai-sb-tool-btn" data-quick-act="compat"><span class="tai-sb-tool-ic">${SVG.watch}</span><span>手表兼容体检</span></button>
          <button type="button" class="tai-sb-tool-btn" data-quick-act="fonts"><span class="tai-sb-tool-ic">${SVG.spark}</span><span>兼容字体与主题推荐</span></button>
          <button type="button" class="tai-sb-tool-btn" data-quick-act="rpk"><span class="tai-sb-tool-ic">${SVG.apps}</span><span>RPK 快应用精选</span></button>
        </div>

        <div class="tai-sb-sec-head">
          <span>历史对话</span>
          <button type="button" class="tai-sb-clear" id="tai-clear-all" title="清空本地历史">清空</button>
        </div>
        <div class="tai-sb-history" id="tai-history-list"></div>

        <div class="tai-sb-footer">
          <div class="tai-sb-user" id="tai-sb-user-card" role="button" tabindex="0" title="管理设备信息授权">
            <div class="tai-sb-avatar" id="tai-user-av">T</div>
            <div class="tai-sb-user-meta">
              <div class="tai-sb-user-name" id="tai-user-name">未绑定用户</div>
              <div class="tai-sb-user-sub" id="tai-user-sub">请先绑定智能手表</div>
            </div>
          </div>
        </div>
      </aside>

      <main class="tai-main">
        <header class="tai-topbar">
          <div class="tai-topbar-left">
            <button type="button" class="tai-icon-btn" id="tai-top-sb-toggle" title="侧边栏">${SVG.sidebar}</button>
            <button type="button" class="tai-pill-btn" id="tai-top-back-btn">${SVG.back}<span>返回商店</span></button>
          </div>
          <div class="tai-topbar-right">
            <div class="tai-ctx-pill" id="tai-ctx-pill" title="上下文严格控制在 64K 以内，超限自动无感压缩">
              <span id="tai-ctx-text">0 / 64K</span>
              <span class="tai-ctx-bar"><i id="tai-ctx-bar-fill"></i></span>
            </div>
            <button type="button" class="tai-pill-btn" id="tai-top-quota-pill" title="点击查看 Tovi AI 额度与 Credit 抵扣价格公示表">免费 40/40</button>
            <button type="button" class="tai-icon-btn" id="tai-theme-toggle" title="切换深色 / 浅色">${SVG.theme}</button>
          </div>
        </header>

        <section class="tai-body is-welcome" id="tai-body">
          <div class="tai-welcome-hero">
            <div class="tai-welcome-logo-row">
              <img class="tai-welcome-logo" src="/assets/logo.svg" alt="Tovi Play" />
              <div class="tai-wordmark">Tovi AI</div>
            </div>
            <div class="tai-welcome-sub">智能手表生态助手 · 识图排障 · 兼容推荐 · 深度思考</div>
          </div>

          <div class="tai-thread-wrap" id="tai-thread-wrap">
            <div class="tai-thread" id="tai-thread"></div>
          </div>

          <div class="tai-composer-dock" id="tai-composer-dock">
            <div class="tai-composer-card" id="tai-composer-card">
              <!-- Device Selector Popover (Multi-Watch Support) -->
              <div class="tai-popover left-anchor" id="tai-dev-popover">
                <div class="tai-pop-head">选择当前咨询的手表设备</div>
                <div class="tai-dev-list" id="tai-dev-pop-list"></div>
                <div class="tai-pop-sep"></div>
                <button type="button" class="tai-pop-opt" id="tai-dev-pop-off">
                  <div>
                    <div class="tai-pop-title">暂不附带设备信息</div>
                    <div class="tai-pop-desc">仅进行通用问答，随时可重新开启</div>
                  </div>
                  <span class="tai-mode-chk" id="tai-dev-off-chk" style="opacity:0">${SVG.check}</span>
                </button>
              </div>

              <!-- Clean Mode Popover (ZERO raw model names) -->
              <div class="tai-popover" id="tai-mode-popover">
                <button type="button" class="tai-pop-opt selected" data-mode-opt="fast">
                  <div>
                    <div class="tai-pop-title">快速模式</div>
                    <div class="tai-pop-desc">轻量秒答 · 日常问答、识图与推荐</div>
                  </div>
                  <span class="tai-mode-chk" data-chk="fast">${SVG.check}</span>
                </button>
                <button type="button" class="tai-pop-opt" data-mode-opt="deep">
                  <div>
                    <div class="tai-pop-title">深度思考</div>
                    <div class="tai-pop-desc">复杂排障、数学推导与代码深度分析</div>
                  </div>
                  <span class="tai-mode-chk" data-chk="deep" style="opacity:0">${SVG.check}</span>
                </button>
                <div class="tai-pop-sep"></div>
                <div class="tai-pop-row">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span>思考强度</span>
                    <span style="font-size:11.5px;color:var(--tai-text-3);" id="tai-think-val-lbl">标准</span>
                  </div>
                  <div class="tai-seg-group">
                    <button type="button" class="tai-seg-btn active" data-think-opt="standard">标准</button>
                    <button type="button" class="tai-seg-btn" data-think-opt="advanced">进阶</button>
                  </div>
                </div>
              </div>

              <!-- Attached Images Preview Strip -->
              <div class="tai-attach-strip" id="tai-attach-strip"></div>

              <textarea id="tai-input" class="tai-input" rows="2" maxlength="500" placeholder="询问手表兼容、字体/表盘/RPK 推荐，或粘贴/上传报错截图..."></textarea>
              <input type="file" id="tai-file-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple style="display:none;" />

              <div class="tai-composer-bar">
                <div class="tai-composer-left">
                  <button type="button" class="tai-tool-chip" id="tai-chip-img" title="上传图片（最多 3 张，单张 ≤ 3MB，2 小时后服务器自动删除）">
                    ${SVG.image}<span id="tai-chip-img-lbl">传图</span>
                  </button>
                  <button type="button" class="tai-tool-chip" id="tai-chip-device" title="选择手表设备或管理脱敏信息授权">
                    ${SVG.watch}<span id="tai-chip-dev-lbl">选择设备</span>${SVG.chevronDown}
                  </button>
                  <button type="button" class="tai-tool-chip" id="tai-chip-web" title="切换实时联网搜索（自动 / 开启）">
                    ${SVG.globe}<span id="tai-chip-web-lbl">联网:自动</span>
                  </button>
                </div>
                <div class="tai-composer-right">
                  <button type="button" class="tai-mode-trigger" id="tai-mode-btn">
                    <span id="tai-mode-lbl">快速</span>
                    <span class="tai-mode-sub" id="tai-mode-sub">标准</span>
                    ${SVG.chevronDown}
                  </button>
                  <button type="button" class="tai-send-btn" id="tai-send-btn" title="发送（Enter）" disabled>${SVG.send}</button>
                </div>
              </div>
            </div>
            <div class="tai-composer-hint" id="tai-composer-hint">每日免费 40 次 · 64K 长上下文自动压缩 · 图片 2 小时后自动销毁</div>
          </div>

          <div class="tai-skill-chips" id="tai-skill-chips"></div>
        </section>
      </main>

      <!-- Full-Width Recommendation Explorer Panel -->
      <div class="tai-overlay-panel" id="tai-rec-overlay">
        <div class="tai-rec-sheet">
          <div class="tai-rec-sheet-head">
            <div>
              <div class="tai-rec-sheet-title" id="tai-rec-title">推荐作品合集</div>
              <div class="tai-rec-sheet-sub" id="tai-rec-sub"></div>
            </div>
            <button type="button" class="tai-icon-btn" id="tai-rec-close" title="关闭面板">${SVG.close}</button>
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
              <div class="tai-rec-sheet-title" id="tai-src-title">联网参考来源</div>
              <div class="tai-rec-sheet-sub" id="tai-src-sub">点击任意条目即可在新标签页访问原网站</div>
            </div>
            <button type="button" class="tai-icon-btn" id="tai-src-close" title="关闭面板">${SVG.close}</button>
          </div>
          <div class="tai-src-list" id="tai-src-list"></div>
        </div>
      </div>

      <!-- Custom Device Info Consent Modal -->
      <div class="tai-overlay-panel" id="tai-consent-overlay">
        <div class="tai-modal-card">
          <div class="tai-modal-title">是否授权 Tovi AI 读取脱敏手表信息？</div>
          <div class="tai-modal-desc">
            同意后，Tovi AI 会结合您的手表型号与固件能力，精准推荐兼容字体、表盘与快应用，避开不兼容项目。您可随时一键撤销。
          </div>
          <div class="tai-modal-box" id="tai-consent-preview">正在读取设备概况...</div>
          <div class="tai-modal-desc" style="font-size:12px;">
            <b>隐私保护：</b>仅发送脱敏型号、固件版本、屏幕分辨率与 10 项兼容矩阵；<b>绝不发送</b> watchId、绑定码、QQ 邮箱或 IP。
          </div>
          <div class="tai-modal-actions">
            <button type="button" class="tai-btn" id="tai-consent-decline">暂不授权</button>
            <button type="button" class="tai-btn primary" id="tai-consent-accept">同意授权（随时可撤）</button>
          </div>
        </div>
      </div>

      <!-- Custom Credit Overage Confirmation Modal -->
      <div class="tai-overlay-panel" id="tai-credit-overlay">
        <div class="tai-modal-card">
          <div class="tai-modal-title">今日 40 次免费对话已用完</div>
          <div class="tai-modal-desc">
            可启用 Credit 积分按量抵扣继续使用：按当次输入、缓存命中与输出 Token 的真实算力基准价折算，不涉及现金消费。<button type="button" class="tai-price-link" id="tai-credit-open-price">查看完整价格公示表</button>
          </div>
          <div class="tai-modal-box" id="tai-credit-box"></div>
          <div class="tai-modal-actions">
            <button type="button" class="tai-btn" id="tai-credit-cancel">明日再用免费额度</button>
            <button type="button" class="tai-btn primary" id="tai-credit-confirm">确认启用按量抵扣</button>
          </div>
        </div>
      </div>

      <!-- Redesigned Flagship Pricing Schedule Sheet (RMB Primary + USD Secondary, Live-Synced) -->
      <div class="tai-overlay-panel" id="tai-pricing-overlay">
        <div class="tai-price-sheet">
          <div class="tai-price-hero">
            <div>
              <div class="tai-price-live-badge" id="tai-price-live-badge">● 当前时段：闲时优惠</div>
              <div class="tai-rec-sheet-title">Tovi AI 免费额度与 Credit 计价公示</div>
              <div class="tai-rec-sheet-sub" id="tai-price-live-sub">人民币为主 · 保留美元基准 · 实时同步站内规则</div>
            </div>
            <button type="button" class="tai-icon-btn" id="tai-price-close" title="关闭公示表">${SVG.close}</button>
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
    const arr = (bridge().getWatches && bridge().getWatches()) || [];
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
      listEl.innerHTML = '<div style="padding:10px 12px;font-size:12px;color:var(--tai-text-3);">当前尚未绑定手表，请先返回商店扫码绑定</div>';
    } else {
      listEl.innerHTML = ws.map((w) => {
        const snap = w.deviceSnapshot || {};
        const model = snap.model || w.model || "未知机型";
        const fw = snap.osVersionName || snap.firmware || w.firmware || "";
        const alias = (w.alias || w.nickname || "").trim();
        const title = alias && alias !== model ? `${alias} (${model})` : model;
        const sub = [fw ? `固件 ${fw}` : "", w.token === getToken() ? "当前主设备" : "已绑定设备"].filter(Boolean).join(" · ");
        const isSel = consented && w.token === selTok;
        return `
          <button type="button" class="tai-pop-opt${isSel ? " selected" : ""}" data-select-dev-tok="${esc(w.token)}">
            <div style="min-width:0;">
              <div class="tai-pop-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(title)}</div>
              <div class="tai-pop-desc">${esc(sub || "点击切换为此手表诊断与推荐")}</div>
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
    const modeLbl = aiState.mode === "deep" ? "深度" : "快速";
    const thinkLbl = aiState.thinking === "advanced" ? "进阶" : "标准";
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
    if ($("tai-chip-web-lbl")) $("tai-chip-web-lbl").textContent = isWebOn ? "联网:开启" : "联网:自动";

    const consented = getDeviceConsent() === "granted";
    const selW = getSelectedWatchObj();
    const devModel = (aiState.status && aiState.status.devicePreview && aiState.status.devicePreview.model)
      || (selW && ((selW.deviceSnapshot && selW.deviceSnapshot.model) || selW.model)) || "";
    const devAlias = selW && (selW.alias || "").trim();
    const devDisplay = devAlias && devModel && devAlias !== devModel ? `${devAlias}·${devModel}` : (devModel || devAlias || "已授权设备");
    if ($("tai-chip-device")) $("tai-chip-device").classList.toggle("on", consented && !!devModel);
    if ($("tai-chip-dev-lbl")) {
      $("tai-chip-dev-lbl").textContent = consented ? devDisplay : (getBoundWatches().length > 1 ? "选择设备" : "授权设备");
    }
    renderDevicePopover();

    const maxImgs = (aiState.status && aiState.status.maxImagesPerMsg) || 3;
    const cnt = aiState.pendingImages.length;
    if ($("tai-chip-img")) $("tai-chip-img").classList.toggle("on", cnt > 0);
    if ($("tai-chip-img-lbl")) $("tai-chip-img-lbl").textContent = aiState.uploadingImage ? "上传中..." : (cnt > 0 ? `图片 ${cnt}/${maxImgs}` : "传图");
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
    const maxImgs = (aiState.status && aiState.status.maxImagesPerMsg) || 3;
    const ttlMin = (aiState.status && aiState.status.imageTtlMinutes) || 120;
    strip.innerHTML = imgs.map((im, idx) => `
      <div class="tai-attach-item">
        <img src="${esc(im.localPreview || im.url)}" alt="" />
        <button type="button" class="tai-attach-rm" data-rm-img="${idx}" title="移除图片">×</button>
      </div>
    `).join("") + `<span class="tai-attach-note">${imgs.length}/${maxImgs} 张 · 单张 ≤ 3MB · ${Math.round(ttlMin / 60)} 小时后自动删除</span>`;
    syncControlsUI();
    updateSendButton();
  }

  async function handleImageFiles(fileList) {
    if (!isOfficialHost()) { toast("检测到非官方域名，已拦截上传"); return; }
    if (!getToken()) { toast("请先绑定智能手表后再上传图片"); return; }
    const maxImgs = (aiState.status && aiState.status.maxImagesPerMsg) || 3;
    const maxMB = (aiState.status && aiState.status.maxImageMB) || 3;
    const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith("image/"));
    if (!files.length) return;
    if (aiState.pendingImages.length >= maxImgs) {
      toast(`单次提问最多上传 ${maxImgs} 张图片`);
      return;
    }
    if (!aiState.ticket) await refreshStatus();

    aiState.uploadingImage = true;
    syncControlsUI();
    try {
      for (const f of files) {
        if (aiState.pendingImages.length >= maxImgs) {
          toast(`单次提问最多上传 ${maxImgs} 张图片`);
          break;
        }
        if (f.size > maxMB * 1024 * 1024) {
          toast(`「${f.name}」超过 ${maxMB} MB 大小限制`);
          continue;
        }
        const fd = new FormData();
        fd.append("file", f);
        const upHdr = { "X-Tovi-Client": "web", "X-Watch-Token": getToken(), "X-Tovi-AI-Ticket": aiState.ticket || "" };
        try {
          const rawS = localStorage.getItem("tovi_bound_watches_v3");
          if (rawS) {
            const ps = JSON.parse(rawS);
            const aw = (ps && Array.isArray(ps.watches)) ? ps.watches.find((w) => w && w.token === upHdr["X-Watch-Token"]) : null;
            if (aw && aw.sessionToken) upHdr["X-Web-Session"] = aw.sessionToken;
          }
        } catch (_) {}
        const r = await fetch("/api/v1/ai/upload-image", {
          method: "POST",
          headers: upHdr,
          credentials: "same-origin",
          body: fd,
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d && d.ok && d.imageId) {
          const localPreview = URL.createObjectURL(f);
          aiState.pendingImages.push({
            imageId: d.imageId,
            url: d.url,
            sizeBytes: d.sizeBytes,
            localPreview,
          });
          renderPendingImages();
        } else {
          toast((d && d.error) || "图片上传失败");
        }
      }
    } finally {
      aiState.uploadingImage = false;
      syncControlsUI();
    }
  }

  function syncStatusUI() {
    const st = aiState.status;
    const nick = (bridge().getCurrentNickname && bridge().getCurrentNickname()) || (st && st.bound ? "Tovi 表友" : "未绑定游客");
    if ($("tai-user-name")) $("tai-user-name").textContent = nick;
    if ($("tai-user-av")) $("tai-user-av").textContent = (nick[0] || "T").toUpperCase();

    if (!st || !st.bound) {
      if ($("tai-user-sub")) $("tai-user-sub").textContent = "绑定手表后每日免费 40 次";
      if ($("tai-top-quota-pill")) $("tai-top-quota-pill").textContent = "绑定后可用";
      if ($("tai-composer-hint")) $("tai-composer-hint").textContent = "当前为预览界面 · 请先返回商店扫码绑定智能手表，即可每日免费对话 40 次";
      syncControlsUI();
      return;
    }

    const q = st.quota || {};
    const freeRem = Number(q.freeRemaining ?? 40);
    const freeLim = Number(q.freeLimit ?? 40);
    const crSpent = Number(q.creditSpent ?? 0);
    const crCap = Number(q.creditCap ?? 80);
    const bal = Number(st.creditBalance ?? 0);
    const consented = getDeviceConsent() === "granted";

    if ($("tai-user-sub")) $("tai-user-sub").textContent = `${bal} Credit · ${consented ? "已授权设备" : "点击授权设备"}`;
    if ($("tai-top-quota-pill")) {
      $("tai-top-quota-pill").textContent = freeRem > 0 ? `免费 ${freeRem}/${freeLim}` : `抵扣 ${crSpent}/${crCap} Cr`;
    }
    if ($("tai-composer-hint")) {
      const priceLink = ' · <button type="button" class="tai-price-link" data-open-pricing="1">价格公示表</button>';
      if (freeRem > 0) {
        $("tai-composer-hint").innerHTML = `今日免费剩 ${freeRem}/${freeLim} 次 · 支持传图（≤3张/3MB，2小时销毁）· 超出可 Credit 抵扣${priceLink}`;
      } else if (crSpent < crCap) {
        $("tai-composer-hint").innerHTML = `免费次数已用完 · 余额 ${bal} Credit · 今日已抵扣 ${crSpent}/${crCap} Credit${priceLink}`;
      } else {
        $("tai-composer-hint").innerHTML = `今日免费与 ${crCap} Credit 限购已用完，明日 0 点恢复 40 次免费额度${priceLink}`;
      }
    }

    const th = getActiveThread();
    const ctxTok = th ? Number(th.contextTokens || 0) : 0;
    const pct = Math.min(100, Math.max(2, Math.round((ctxTok / 65536) * 100)));
    const kLabel = ctxTok >= 1000 ? (ctxTok / 1000).toFixed(1) + "K" : String(ctxTok);
    if ($("tai-ctx-text")) $("tai-ctx-text").textContent = `${kLabel} / 64K`;
    if ($("tai-ctx-bar-fill")) $("tai-ctx-bar-fill").style.width = pct + "%";

    syncControlsUI();
  }

  async function refreshStatus() {
    if (!isOfficialHost()) return;
    try {
      const headers = { "X-Tovi-Client": "web" };
      const tok = getToken();
      if (tok) headers["X-Watch-Token"] = tok;
      try {
        const rawS = localStorage.getItem("tovi_bound_watches_v3");
        if (rawS && tok) {
          const ps = JSON.parse(rawS);
          const aw = (ps && Array.isArray(ps.watches)) ? ps.watches.find((w) => w && w.token === tok) : null;
          if (aw && aw.sessionToken) headers["X-Web-Session"] = aw.sessionToken;
        }
      } catch (_) {}
      const devTok = getSelectedDeviceToken();
      const qs = devTok ? `?deviceToken=${encodeURIComponent(devTok)}` : "";
      const r = await fetch("/api/v1/ai/status" + qs, { headers, credentials: "same-origin" });
      const d = await r.json();
      if (d && d.ok) {
        aiState.status = d;
        if (d.ticket) aiState.ticket = d.ticket;
        syncStatusUI();
      }
    } catch (e) {}
  }

  function renderHistorySidebar() {
    const box = $("tai-history-list");
    if (!box) return;
    if (!aiState.threads.length) {
      box.innerHTML = '<div class="tai-sb-empty">暂无历史对话</div>';
      return;
    }
    box.innerHTML = aiState.threads.map((th) => `
      <div class="tai-hist-item${th.id === aiState.activeThreadId ? " active" : ""}" data-th-id="${esc(th.id)}">
        <span class="tai-hist-title">${esc(th.title || "新对话")}</span>
        <button type="button" class="tai-hist-del" data-th-del="${esc(th.id)}" title="删除对话">${SVG.trash}</button>
      </div>
    `).join("");
  }

  // --- Rich Message Components ---
  function renderThinkingBoxHtml(m, idx, isLiveThinking) {
    const rtxt = String(m.reasoning || "").trim();
    if (!rtxt && !isLiveThinking) return "";
    const expanded = isLiveThinking ? true : !!m._thinkExpanded;
    const sec = m.thinkSec ? `${Number(m.thinkSec).toFixed(1)} 秒` : "";
    const label = isLiveThinking
      ? `正在深度思考${sec ? "（" + sec + "）" : "..."}`
      : `已深度思考${sec ? "（用时 " + sec + "）" : ""}`;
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
      const cls = row.status === "ok" ? "st-ok" : (row.status === "warn" ? "st-warn" : "st-no");
      return `<div class="tai-dev-cell"><span>${esc(row.name)}</span><span class="${cls}">${esc(row.badge)}</span></div>`;
    }).join("");
    return `
      <div class="tai-dev-card">
        <div class="tai-dev-card-head">
          <div class="tai-dev-card-title">${SVG.watch}<span>${esc(dev.model)} · ${esc(dev.tier)}</span></div>
          <span class="tai-dev-score">兼容分 ${Number(dev.score || 0)} / 100</span>
        </div>
        <div style="font-size:12px;color:var(--tai-text-3);margin-bottom:8px;">
          固件 ${esc(dev.firmware || "-")} · 分辨率 ${esc(dev.screen || "-")} · 手表端 ${esc(dev.appVersion || "-")}
          ${dev.freeSpaceMB ? ` · 可用约 ${dev.freeSpaceMB} MB` : ""}
        </div>
        <div class="tai-dev-grid">${cells}</div>
      </div>
    `;
  }

  // Compact Web Sources Capsule Pill (stacked real favicons -> click pops up full Sources Panel)
  function renderSourcesCapsuleHtml(sources, msgKey) {
    if (!Array.isArray(sources) || !sources.length) return "";
    aiState.sourcesRegistry[msgKey] = sources;
    const rings = sources.slice(0, 4).map((s) =>
      `<span class="tai-fav-ring" title="${esc(s.domain || "")}">${renderRealFavicon(s)}</span>`
    ).join("");
    return `
      <button type="button" class="tai-sources-pill" data-open-sources="${esc(msgKey)}">
        <span class="tai-fav-stack">${rings}</span>
        <span class="tai-sources-pill-meta">已参考 ${sources.length} 个网页来源</span>
        ${SVG.chevronRight}
      </button>
    `;
  }

  function openSourcesPanel(msgKey, highlightIdx) {
    const sources = aiState.sourcesRegistry[msgKey];
    if (!Array.isArray(sources) || !sources.length) return;
    $("tai-src-title").textContent = `联网参考来源（共 ${sources.length} 条）`;
    $("tai-src-list").innerHTML = sources.map((s) => `
      <a class="tai-src-row${Number(highlightIdx) === Number(s.index) ? " highlight" : ""}" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" data-src-row="${Number(s.index || 0)}">
        <span class="tai-src-fav">${renderRealFavicon(s)}</span>
        <div class="tai-src-body">
          <div class="tai-src-top">
            <span class="tai-source-num">${Number(s.index || 0)}</span>
            <span style="font-weight:700;color:var(--tai-text-2);">${esc(s.domain || "网页")}</span>
            ${s.engine ? `<span>· ${esc(s.engine)}</span>` : ""}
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
      const price = it.creditPrice > 0 ? `${it.creditPrice} Credit` : "免费";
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
            <span>查看全部推荐（${rec.totalCount} 款）</span>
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
      const cls = st.kind === "compress" ? "compress" : (st.running ? "running" : "");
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
        const imgsHtml = (Array.isArray(m.images) && m.images.length)
          ? `<div class="tai-user-imgs">${m.images.map((im) =>
              `<img class="tai-user-img-thumb" src="${esc(im.url)}" alt="" data-zoom-img="${esc(im.url)}" onerror="this.style.display='none';" />`
            ).join("")}</div>`
          : "";
        return `<div class="tai-msg tai-msg-user">${imgsHtml}<div class="tai-user-bubble">${esc(m.content)}</div></div>`;
      }
      const msgKey = (th ? th.id : "m") + "_" + idx;
      const tierTag = m.tierLabel ? `<span class="tai-ai-tier-tag">${esc(m.tierLabel)}</span>` : "";
      const cacheTag = m.cacheHit ? `<span class="tai-ai-tier-tag" style="color:var(--tai-ok);background:var(--tai-ok-bg);">缓存秒答</span>` : "";
      const creditNote = m.creditCharged > 0
        ? `本次抵扣 ${m.creditCharged} Credit${m.billingDetail && m.billingDetail.cnyCost ? `（约 ¥${Number(m.billingDetail.cnyCost).toFixed(4)} / $${Number(m.billingDetail.usdCost || 0).toFixed(5)}）` : ""}`
        : (m.billingDetail && m.billingDetail.cachedTokens > 0 ? `缓存命中 ${m.billingDetail.cachedTokens} tokens` : "");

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
            <button type="button" class="tai-foot-btn" data-copy-msg="${idx}">${SVG.copy}<span>复制</span></button>
            ${idx === msgs.length - 1 && !aiState.streaming ? `<button type="button" class="tai-foot-btn" data-retry-msg="${idx}">${SVG.retry}<span>重试</span></button>` : ""}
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

  // --- Full-Width Recommendation Explorer Panel ---
  function openRecommendationPanel(panelId) {
    const rec = aiState.recRegistry[panelId] || aiState.recRegistry[aiState.latestRecPanelId];
    if (!rec) { toast("当前暂无可展开的推荐列表"); return; }
    aiState.activeRecPanelId = rec.panelId;
    aiState.recFilter = "all";
    $("tai-rec-title").textContent = rec.title || "推荐作品合集";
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
      { id: "all", label: `全部 (${items.length})` },
      { id: "free", label: `免费 (${items.filter((x) => !x.creditPrice).length})` },
      { id: "paid", label: `Credit (${items.filter((x) => x.creditPrice > 0).length})` },
      ...cats.slice(0, 5).map((c) => ({ id: "cat:" + c, label: c })),
    ];
    $("tai-rec-filters").innerHTML = filters.map((f) =>
      `<button type="button" class="tai-pill-btn${aiState.recFilter === f.id ? " active" : ""}" data-rec-filter="${esc(f.id)}">${esc(f.label)}</button>`
    ).join("");

    const filtered = items.filter((it) => {
      if (aiState.recFilter === "free") return !it.creditPrice;
      if (aiState.recFilter === "paid") return it.creditPrice > 0;
      if (aiState.recFilter.startsWith("cat:")) return (it.categoryLabel || it.category) === aiState.recFilter.slice(4);
      return true;
    });

    $("tai-rec-gallery").innerHTML = filtered.map((it) => {
      const price = it.creditPrice > 0 ? `${it.creditPrice} Credit` : "免费";
      return `
        <div class="tai-rec-card" data-open-work-id="${esc(it.id)}" data-open-work-store="${esc(it.store)}" role="button" tabindex="0">
          <div class="tai-rec-card-cover">
            ${renderSafeThumb(it.previewUrl, it.name, true)}
            <span class="tai-rec-card-badge">${esc(it.compatBadge || it.categoryLabel || "精选")}</span>
          </div>
          <div class="tai-rec-card-body">
            <div class="tai-rec-card-name">${esc(it.name)}</div>
            <div class="tai-rec-card-desc">${esc(it.desc || "点击查看作品详情并一键推送至手表")}</div>
            <div class="tai-rec-card-foot">
              <span class="tai-work-price">${esc(price)}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.author || "")}${it.sizeLabel ? " · " + esc(it.sizeLabel) : ""}</span>
            </div>
          </div>
        </div>
      `;
    }).join("") || '<div style="padding:32px;text-align:center;color:var(--tai-text-3);grid-column:1/-1;">当前筛选下暂无作品</div>';
  }

  function jumpToStoreWork(workId, storeType) {
    if (!workId) return;
    if (!bridge().isAuthenticated || !bridge().isAuthenticated()) {
      toast("请先绑定并登录手表账号后再查看作品详情");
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
        <div><b>即将共享的脱敏设备信息：</b></div>
        <div>• 型号：<b>${esc(dev.model)}</b>（${esc(dev.tier)} · 兼容分 ${Number(dev.score || 0)}/100）</div>
        <div>• 固件：${esc(dev.firmware || "-")} · 分辨率：${esc(dev.screen || "-")}</div>
        <div>• 手表端版本：${esc(dev.appVersion || "-")}${dev.freeSpaceMB ? ` · 可用空间约 ${dev.freeSpaceMB} MB` : ""}</div>
      `;
    } else {
      box.innerHTML = `<div>暂未检测到手表硬件快照；同意后，当手表打开「设置 → 关于设备」同步快照，即可自动开启精准诊断。</div>`;
    }
    $("tai-consent-overlay").classList.add("open");
  }

  function openCreditConfirmModal(errData, retryArgs) {
    aiState.pendingOverageSend = retryArgs;
    const q = (errData && errData.quota) || (aiState.status && aiState.status.quota) || {};
    const pr = (aiState.status && aiState.status.pricing) || {};
    const bal = Number((errData && errData.creditBalance) ?? (aiState.status && aiState.status.creditBalance) ?? 0);
    const remCap = Number(q.creditRemaining ?? pr.dailyCreditCap ?? 80);
    const cap = Number(q.creditCap || pr.dailyCreditCap || 80);
    const cnyU = Number(pr.creditCnyUnit || 0.0036).toFixed(4);
    const usdU = Number(pr.creditUsdUnit || 0.0005).toFixed(4);
    const period = (aiState.status && aiState.status.pricingPeriod) || "闲时优惠";
    $("tai-credit-box").innerHTML = `
      <div>• 当前积分余额：<b>${bal} Credit</b></div>
      <div>• 今日剩余抵扣限额：<b>${remCap} / ${cap} Credit</b></div>
      <div>• 折算标准：<b>1 Credit ≈ ¥${cnyU}</b>（$${usdU}，当前 <b>${esc(period)}</b>，最低 ${Number(pr.minCreditsPerTurn || 1)} Credit/条）</div>
      <div>• 消费保障：绝不扣成负数，每笔扣减均在「积分明细」透明可查。</div>
    `;
    $("tai-credit-overlay").classList.add("open");
  }

  // --- Core Send + Dual Buffered Typewriter Stream (Thinking Chain + Answer) ---
  async function sendMessage(rawText, opts) {
    const o = opts || {};
    if (aiState.streaming || aiState.uploadingImage) return;
    if (!isOfficialHost()) {
      toast("禁止非官方域名反代调用 Tovi AI");
      return;
    }
    const text = String(rawText != null ? rawText : ($("tai-input") ? $("tai-input").value : "")).trim();
    const attached = o.images ? o.images : aiState.pendingImages.slice();
    if (!text && !attached.length) return;

    if (!getToken()) {
      toast("请先返回商店扫码绑定智能手表后再使用 Tovi AI");
      return;
    }
    if (text.length > 500) {
      toast("单条提问请控制在 500 字以内");
      return;
    }
    if (!aiState.ticket) await refreshStatus();

    const finalPrompt = text || "请帮我分析这些图片的内容。";
    closePopovers();

    let th = getActiveThread();
    if (!th) th = createNewThread(finalPrompt.slice(0, 22));
    if (th.messages.length === 0) th.title = finalPrompt.slice(0, 26);

    const historyPayload = th.messages.slice(-24).map((m) => ({
      role: m.role,
      content: String(m.content || "").slice(0, 8000),
    }));

    th.messages.push({
      role: "user",
      content: finalPrompt,
      images: attached.map((x) => ({ imageId: x.imageId, url: x.url })),
      ts: Date.now(),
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
      ts: Date.now(),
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

    // Silky dual character buffers (reasoning + content)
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
            aiMsg.thinkSec = (performance.now() - thinkStartedAt) / 1000;
          }
          const lbl = box.querySelector(`[data-think-lbl="${msgIdx}"]`);
          const sec = aiMsg.thinkSec ? `${aiMsg.thinkSec.toFixed(1)} 秒` : "";
          if (lbl) {
            lbl.textContent = stillThinking
              ? `正在深度思考${sec ? "（" + sec + "）" : "..."}`
              : `已深度思考${sec ? "（用时 " + sec + "）" : ""}`;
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
        const rTake = rl > 120 ? Math.ceil(rl / 4) : (rl > 32 ? Math.ceil(rl / 6) : Math.max(2, Math.min(5, rl)));
        displayedReason += pendingReason.slice(0, rTake);
        pendingReason = pendingReason.slice(rTake);
        aiMsg.reasoning = displayedReason;
        dirty = true;
      } else if (pendingContent.length > 0) {
        if (thinkStartedAt && !aiMsg.thinkSec) {
          aiMsg.thinkSec = (performance.now() - thinkStartedAt) / 1000;
        }
        const cl = pendingContent.length;
        const cTake = cl > 120 ? Math.ceil(cl / 5) : (cl > 40 ? Math.ceil(cl / 7) : (cl > 12 ? 3 : (cl > 4 ? 2 : 1)));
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
      allowCreditOverage: !!(o.allowCreditOverage || aiState.allowCreditOverage),
    };

    try {
      const doPost = () => {
        const chHdr = { "Content-Type": "application/json", "X-Tovi-Client": "web", "X-Watch-Token": getToken(), "X-Tovi-AI-Ticket": aiState.ticket || "" };
        try {
          const rawS = localStorage.getItem("tovi_bound_watches_v3");
          if (rawS && chHdr["X-Watch-Token"]) {
            const ps = JSON.parse(rawS);
            const aw = (ps && Array.isArray(ps.watches)) ? ps.watches.find((w) => w && w.token === chHdr["X-Watch-Token"]) : null;
            if (aw && aw.sessionToken) chHdr["X-Web-Session"] = aw.sessionToken;
          }
        } catch (_) {}
        return fetch("/api/v1/ai/chat/stream", {
          method: "POST",
          headers: chHdr,
          credentials: "same-origin",
          body: JSON.stringify(reqBody),
          signal: ctrl.signal,
        });
      };

      let resp = await doPost();
      if (resp.status === 403) {
        // Silently refresh ephemeral anti-proxy ticket once in case it aged past 30m
        await refreshStatus();
        resp = await doPost();
      }

      if (!resp.ok) {
        let errObj = {};
        try { errObj = await resp.json(); } catch (e) {}
        th.messages.pop();
        th.messages.pop();
        aiState.streaming = false;
        aiState.abortCtrl = null;
        updateSendButton();
        renderActiveThread();
        if (errObj && errObj.needCreditConfirm) {
          openCreditConfirmModal(errObj, { text: finalPrompt, opts: { ...o, images: attached } });
          return;
        }
        toast((errObj && errObj.error) || `请求失败 (${resp.status})`);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let sseBuf = "";

      while (true) {
        const { value, done } = await reader.read();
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
          try { ev = JSON.parse(jsonStr); } catch (e) { continue; }

          if (ev.type === "tool_start") {
            aiMsg.steps.push({ tool: ev.tool, label: ev.label, running: true });
            if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
            scrollToBottom(false);
          } else if (ev.type === "tool_done") {
            const found = aiMsg.steps.find((s) => s.tool === ev.tool && s.running);
            if (found) { found.running = false; found.label = ev.label || found.label; }
            else aiMsg.steps.push({ tool: ev.tool, label: ev.label, running: false });
            if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
            scrollToBottom(false);
          } else if (ev.type === "compressing") {
            aiMsg.steps.push({ tool: "compress", kind: "compress", label: ev.label || "正在压缩上下文（64K）...", running: true });
            if (stepsSlot) stepsSlot.innerHTML = renderStepsHtml(aiMsg.steps);
            scrollToBottom(false);
          } else if (ev.type === "compressed") {
            const cstep = aiMsg.steps.find((s) => s.tool === "compress");
            const lbl = `上下文已压缩至 ${(Number(ev.afterTokens || 0) / 1000).toFixed(1)}K / 64K`;
            if (cstep) { cstep.running = false; cstep.label = lbl; }
            else aiMsg.steps.push({ tool: "compress", kind: "compress", label: lbl, running: false });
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
            if (thinkStartedAt && !aiMsg.thinkSec) aiMsg.thinkSec = (performance.now() - thinkStartedAt) / 1000;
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
            pendingContent += (displayedContent || pendingContent ? "\n\n" : "") + `> ⚠ ${ev.error || "生成中断"}`;
            ensureDraining();
          }
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        if (!displayedContent && !pendingContent) aiMsg.content = "已停止生成。";
      } else {
        pendingContent += "\n\n> ⚠ 网络连接中断，请稍后重试。";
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
  }

  function stopStreaming() {
    if (aiState.abortCtrl) {
      try { aiState.abortCtrl.abort(); } catch (e) {}
    }
  }

  function copyTextWithFeedback(text, btn, restoreHtml, doneLabel, isHtmlRestore) {
    const applyAnim = () => {
      if (!btn) return;
      clearTimeout(btn._copyTimer);
      btn.classList.remove("copied");
      void btn.offsetWidth;
      btn.classList.add("copied");
      btn.innerHTML = `<span class="tai-copy-chk"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 12.8 5 5L19.5 6.8"/></svg></span><span>${esc(doneLabel || "已复制")}</span>`;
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
        } catch (err) {}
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
      } catch (err) {}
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
      btn.title = "停止生成";
    } else {
      btn.classList.remove("streaming");
      btn.innerHTML = SVG.send;
      btn.title = "发送（Enter）";
      const hasInput = (inp && inp.value.trim().length > 0) || aiState.pendingImages.length > 0;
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

    $("tai-clear-all").addEventListener("click", async () => {
      if (!aiState.threads.length) return;
      const ok = global.ToviUiModal && global.ToviUiModal.confirm
        ? await global.ToviUiModal.confirm({ title: "清空历史对话", message: "确定清空本机保存的全部 Tovi AI 历史对话吗？", danger: true })
        : window.confirm("确定清空本机保存的全部 Tovi AI 历史对话吗？");
      if (!ok) return;
      aiState.threads = [];
      aiState.activeThreadId = "";
      saveThreads();
      renderHistorySidebar();
      renderActiveThread();
      toast("已清空历史对话");
    });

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

    // Image picker, drag-drop & paste
    $("tai-chip-img").addEventListener("click", () => {
      const fi = $("tai-file-input");
      if (fi) { fi.value = ""; fi.click(); }
    });
    $("tai-file-input").addEventListener("change", (e) => {
      if (e.target.files && e.target.files.length) handleImageFiles(e.target.files);
    });
    const compCard = $("tai-composer-card");
    compCard.addEventListener("dragover", (e) => { e.preventDefault(); compCard.classList.add("drag-over"); });
    compCard.addEventListener("dragleave", () => compCard.classList.remove("drag-over"));
    compCard.addEventListener("drop", (e) => {
      e.preventDefault();
      compCard.classList.remove("drag-over");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleImageFiles(e.dataTransfer.files);
      }
    });
    $("tai-input").addEventListener("paste", (e) => {
      const items = (e.clipboardData && e.clipboardData.items) || [];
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
      if (recBtn) { openRecommendationPanel(recBtn.getAttribute("data-open-rec-panel")); return; }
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
          copyTextWithFeedback(pre.textContent || "", copyCode, "复制代码", "已复制");
        }
        return;
      }
      const copyMsg = e.target.closest("[data-copy-msg]");
      if (copyMsg) {
        const th = getActiveThread();
        const m = th && th.messages[Number(copyMsg.getAttribute("data-copy-msg"))];
        if (m) {
          copyTextWithFeedback(m.content || "", copyMsg, `${SVG.copy}<span>复制</span>`, "已复制", true);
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
              const m = (aiState.status && aiState.status.devicePreview && aiState.status.devicePreview.model) || "手表";
              toast(`已切换当前咨询设备：${m}`);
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
      if (open) { pop.classList.add("open"); $("tai-mode-btn").classList.add("open"); }
    });
    document.querySelectorAll("[data-mode-opt]").forEach((el) => {
      el.addEventListener("click", () => { aiState.mode = el.getAttribute("data-mode-opt") || "fast"; syncControlsUI(); });
    });
    document.querySelectorAll("[data-think-opt]").forEach((el) => {
      el.addEventListener("click", () => { aiState.thinking = el.getAttribute("data-think-opt") || "standard"; syncControlsUI(); });
    });

    function openDevicePopoverOrConsent(e) {
      if (e) e.stopPropagation();
      if (!getToken()) { toast("请先绑定智能手表后再选择设备"); return; }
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
      toast("已关闭本次对话的设备信息附带");
    });

    $("tai-chip-web").addEventListener("click", () => {
      aiState.webSearch = aiState.webSearch === "on" ? "auto" : "on";
      syncControlsUI();
    });

    $("tai-consent-accept").addEventListener("click", () => {
      setDeviceConsent("granted");
      $("tai-consent-overlay").classList.remove("open");
      syncStatusUI();
      toast("已授权读取脱敏手表信息（随时可一键撤销）");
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
      if (pend) sendMessage(pend.text, { ...(pend.opts || {}), allowCreditOverage: true });
    });

    $("tai-rec-close").addEventListener("click", () => $("tai-rec-overlay").classList.remove("open"));
    $("tai-rec-overlay").addEventListener("click", (e) => { if (e.target === $("tai-rec-overlay")) $("tai-rec-overlay").classList.remove("open"); });

    $("tai-src-close").addEventListener("click", () => $("tai-sources-overlay").classList.remove("open"));
    $("tai-sources-overlay").addEventListener("click", (e) => { if (e.target === $("tai-sources-overlay")) $("tai-sources-overlay").classList.remove("open"); });

    $("tai-top-quota-pill").addEventListener("click", openPricingModal);
    $("tai-credit-open-price").addEventListener("click", openPricingModal);
    $("tai-price-close").addEventListener("click", () => $("tai-pricing-overlay").classList.remove("open"));
    $("tai-pricing-overlay").addEventListener("click", (e) => { if (e.target === $("tai-pricing-overlay")) $("tai-pricing-overlay").classList.remove("open"); });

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
    const st = aiState.status || {};
    const q = st.quota || {};
    const pr = st.pricing || {};
    const off = pr.offPeak || { inputMissCny: 1.08, inputMissUsd: 0.15, inputHitCny: 0.022, inputHitUsd: 0.003, outputCny: 4.32, outputUsd: 0.60 };
    const pk = pr.peak || { inputMissCny: 2.16, inputMissUsd: 0.30, inputHitCny: 0.043, inputHitUsd: 0.006, outputCny: 8.64, outputUsd: 1.20 };
    const freeLim = Number(pr.dailyFreeLimit ?? q.freeLimit ?? 40);
    const crCap = Number(pr.dailyCreditCap ?? q.creditCap ?? 80);
    const cnyUnit = Number(pr.creditCnyUnit || 0.0036);
    const usdUnit = Number(pr.creditUsdUnit || 0.0005);
    const minCr = Number(pr.minCreditsPerTurn || 1);
    const cacheCr = Number(pr.cacheHitCredits ?? 1);
    const isPeak = !!st.isPeak;
    const period = st.pricingPeriod || (isPeak ? "高峰时段" : "闲时优惠");

    const badge = $("tai-price-live-badge");
    if (badge) {
      badge.classList.toggle("is-peak", isPeak);
      badge.textContent = `● 当前计价时段：${period}`;
    }
    const sub = $("tai-price-live-sub");
    if (sub) {
      sub.textContent = st.bound
        ? `今日免费剩 ${Number(q.freeRemaining ?? freeLim)}/${freeLim} 次 · 余额 ${Number(st.creditBalance ?? 0)} Credit · 按人民币为主标价`
        : `人民币为主（附美元参考）· 公开透明 · 严格遵循 Credit 非货币规范`;
    }

    const estCr = (tier, miss, hit, out) => {
      const usd = (miss / 1e6) * tier.inputMissUsd + (hit / 1e6) * tier.inputHitUsd + (out / 1e6) * tier.outputUsd;
      const cny = usd * Number(pr.usdToCny || 7.2);
      return { cr: Math.max(minCr, Math.ceil(usd / usdUnit)), cny: cny.toFixed(4), usd: usd.toFixed(5) };
    };
    const s1Off = estCr(off, 800, 1200, 600), s1Pk = estCr(pk, 800, 1200, 600);
    const s2Off = estCr(off, 2000, 1500, 2200), s2Pk = estCr(pk, 2000, 1500, 2200);
    const s3Off = estCr(off, 8000, 12000, 4000), s3Pk = estCr(pk, 8000, 12000, 4000);

    const body = $("tai-price-body");
    if (body) {
      body.innerHTML = `
        <div class="tai-price-kpis">
          <div class="tai-price-kpi">
            <div class="tai-price-kpi-v">${freeLim} 次 / 天</div>
            <div class="tai-price-kpi-l">每日免费对话（0 点自动重置）</div>
          </div>
          <div class="tai-price-kpi">
            <div class="tai-price-kpi-v">${crCap} Credit / 天</div>
            <div class="tai-price-kpi-l">超额按量抵扣每日上限</div>
          </div>
          <div class="tai-price-kpi">
            <div class="tai-price-kpi-v">¥${cnyUnit.toFixed(4)}</div>
            <div class="tai-price-kpi-l">每 1 Credit 折算基准（$${usdUnit.toFixed(4)}）</div>
          </div>
        </div>

        <div class="tai-price-cards">
          <div class="tai-rate-card${!isPeak ? " featured" : ""}">
            <div class="tai-rate-head">
              <span class="tai-rate-name">闲时优惠</span>
              <span class="tai-rate-tag off">省 50%</span>
            </div>
            <div class="tai-rate-time">周末全天 · 工作日非高峰时段</div>
            <div class="tai-rate-rows">
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">新增输入</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">¥${Number(off.inputMissCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${off.inputMissUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">缓存命中</span>
                <span class="tai-rate-val"><span class="tai-rate-cny" style="color:var(--tai-ok);">¥${Number(off.inputHitCny).toFixed(3)}</span><span class="tai-rate-usd">/ 1M ($${off.inputHitUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">输出（含思考）</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">¥${Number(off.outputCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${off.outputUsd})</span></span>
              </div>
            </div>
          </div>

          <div class="tai-rate-card${isPeak ? " featured" : ""}">
            <div class="tai-rate-head">
              <span class="tai-rate-name">高峰时段</span>
              <span class="tai-rate-tag peak">工作日高峰</span>
            </div>
            <div class="tai-rate-time">周一至周五 09:00–12:00 / 14:00–18:00</div>
            <div class="tai-rate-rows">
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">新增输入</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">¥${Number(pk.inputMissCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${pk.inputMissUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">缓存命中</span>
                <span class="tai-rate-val"><span class="tai-rate-cny" style="color:var(--tai-ok);">¥${Number(pk.inputHitCny).toFixed(3)}</span><span class="tai-rate-usd">/ 1M ($${pk.inputHitUsd})</span></span>
              </div>
              <div class="tai-rate-row">
                <span class="tai-rate-lbl">输出（含思考）</span>
                <span class="tai-rate-val"><span class="tai-rate-cny">¥${Number(pk.outputCny).toFixed(2)}</span><span class="tai-rate-usd">/ 1M ($${pk.outputUsd})</span></span>
              </div>
            </div>
          </div>
        </div>

        <div class="tai-conv-banner">
          <div class="tai-conv-formula">折算公式：1 Credit ≈ ¥${cnyUnit.toFixed(4)}（$${usdUnit.toFixed(4)}）</div>
          <div class="tai-conv-sub">向上取整 · 单条最低 ${minCr} Credit · FAQ 缓存仅 ${cacheCr} Credit · 线路故障 0 扣费</div>
        </div>

        <div class="tai-scen-list">
          <div class="tai-scen-row">
            <div>
              <div class="tai-scen-name">日常短问答 / 缓存命中</div>
              <div class="tai-scen-desc">输入 2K（缓存 1.2K）· 输出 600 Tokens</div>
            </div>
            <div class="tai-scen-cost">
              <div class="tai-scen-cr">闲时 ${s1Off.cr} / 高峰 ${s1Pk.cr} Credit</div>
              <div class="tai-scen-rmb">约 ¥${s1Off.cny}–¥${s1Pk.cny}（$${s1Off.usd}–$${s1Pk.usd}）</div>
            </div>
          </div>
          <div class="tai-scen-row">
            <div>
              <div class="tai-scen-name">带思考链的手表排障 / 作品推荐</div>
              <div class="tai-scen-desc">输入 3.5K（缓存 1.5K）· 输出 2.2K Tokens</div>
            </div>
            <div class="tai-scen-cost">
              <div class="tai-scen-cr">闲时 ${s2Off.cr} / 高峰 ${s2Pk.cr} Credit</div>
              <div class="tai-scen-rmb">约 ¥${s2Off.cny}–¥${s2Pk.cny}（$${s2Off.usd}–$${s2Pk.usd}）</div>
            </div>
          </div>
          <div class="tai-scen-row">
            <div>
              <div class="tai-scen-name">20K 长对话 + 深度长文输出</div>
              <div class="tai-scen-desc">输入 20K（缓存 12K）· 输出 4K Tokens</div>
            </div>
            <div class="tai-scen-cost">
              <div class="tai-scen-cr">闲时 ${s3Off.cr} / 高峰 ${s3Pk.cr} Credit</div>
              <div class="tai-scen-rmb">约 ¥${s3Off.cny}–¥${s3Pk.cny}（$${s3Off.usd}–$${s3Pk.usd}）</div>
            </div>
          </div>
        </div>

        <div class="tai-price-notes">
          <div class="tai-price-note"><b>非货币 · 零充值</b>Credit 仅通过免费签到、活动与创作激励获得，永久禁止充值或提现。</div>
          <div class="tai-price-note"><b>二次确认 · 双重封顶</b>免费用完须经确认才会抵扣，受每日限额与余额双重封顶，永不透支。</div>
          <div class="tai-price-note"><b>账单透明可查</b>每笔抵扣均完整记录于「积分中心 → 积分明细」，随时可核对。</div>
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

  async function openWorkspace(prevViewName) {
    if (!isOfficialHost()) {
      toast("请在 Tovi Play 官方域名（https://play.tovistudio.top）下使用 Tovi AI");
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

    await refreshStatus();
    if ($("tai-input") && window.innerWidth > 820) $("tai-input").focus();

    if (aiState.status && aiState.status.bound && !getDeviceConsent()) {
      setTimeout(() => {
        if (aiState.open && !getDeviceConsent()) openConsentModal();
      }, 320);
    }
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
    openRecommendationPanel,
  };
})(window);
