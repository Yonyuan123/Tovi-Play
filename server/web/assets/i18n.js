// Tovi Play Full-Server 100% 12-Language Dynamic Localization Engine (v6.0.0)
// - Surfaces: Web V1 (Classic + compat), Web V2 (Play 2.0), Admin Security Portal (Gate + Shell)
// - 12 Languages: 6 Core (zh-CN, zh-HK, zh-TW, en, ja, ko) + 6 Extended (es, fr, de, ru, th, vi)
// - Collaborates with backend X-Tovi-Lang middleware + /api/v1/i18n/ui-pack (including Admin overrides)
// - O(1) TreeWalker + Attribute Scanner + Author-Name & Technical-Token Preservation + 1200-entry Safe LRU
(function () {
  "use strict";

  const LS_LANG = "tovi_lang_v6";
  const LS_MANUAL = "tovi_lang_manual_v6";
  const LS_LANG_OLD = "tovi_lang_v5";
  const LS_SHOW_ORIG = "tovi_lang_show_orig_v5";
  const LS_TR_CACHE = "tovi_i18n_tr_cache_v60";

  const LANGS = [
    {
      code: "zh-CN", label: "简体中文", short: "简中", group: "core",
      badge: "CN"
    },
    {
      code: "zh-HK", label: "繁體中文（香港）", short: "繁港", group: "core",
      badge: "HK"
    },
    {
      code: "zh-TW", label: "繁體中文（台灣）", short: "繁台", group: "core",
      badge: "TW"
    },
    {
      code: "en", label: "English", short: "EN", group: "core",
      badge: "EN"
    },
    {
      code: "ja", label: "日本語", short: "日本語", group: "core",
      badge: "JA"
    },
    {
      code: "ko", label: "한국어", short: "한국어", group: "core",
      badge: "KO"
    },
    {
      code: "es", label: "Español", short: "ES", group: "ext",
      badge: "ES"
    },
    {
      code: "fr", label: "Français", short: "FR", group: "ext",
      badge: "FR"
    },
    {
      code: "de", label: "Deutsch", short: "DE", group: "ext",
      badge: "DE"
    },
    {
      code: "ru", label: "Русский", short: "RU", group: "ext",
      badge: "RU"
    },
    {
      code: "th", label: "ภาษาไทย", short: "TH", group: "ext",
      badge: "TH"
    },
    {
      code: "vi", label: "Tiếng Việt", short: "VI", group: "ext",
      badge: "VI"
    }
  ];

  // Built-in instant zero-latency UI dictionaries for core languages (overlaid by server /ui-pack & admin overrides)
  const DICT = {
    "zh-HK": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · 智能手錶應用與主題商店",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · 智能手錶主題與 RPK 應用商店",
      "Tovi Play 安全管理后台": "Tovi Play 安全管理後台",
      "发现": "探索", "应用": "應用", "主题": "主題", "排行榜": "排行榜", "排行": "排行",
      "创作中心": "創作中心", "创作": "創作", "搜索应用、主题、作者…": "搜尋應用、主題、作者…",
      "显示原文": "顯示原文", "恢复译文": "恢復譯文", "正在翻译...": "正在轉換...",
      "设置": "設定", "个人中心": "個人中心", "加手表": "綁定手錶"
    },
    "zh-TW": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · 智慧手錶應用與主題商店",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · 智慧手錶主題與 RPK 應用商店",
      "Tovi Play 安全管理后台": "Tovi Play 安全管理後台",
      "发现": "探索", "应用": "應用", "主题": "主題", "排行榜": "排行榜", "排行": "排行",
      "创作中心": "創作中心", "创作": "創作", "搜索应用、主题、作者…": "搜尋應用、主題、作者…",
      "显示原文": "顯示原文", "恢复译文": "恢復譯文", "正在翻译...": "正在轉換...",
      "设置": "設定", "个人中心": "個人中心", "加手表": "綁定手錶"
    },
    "en": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · Smartwatch App & Theme Store",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · Smartwatch Theme & RPK App Store",
      "Tovi Play 安全管理后台": "Tovi Play Security Admin Portal",
      "发现": "Discover", "应用": "Apps", "主题": "Themes", "排行榜": "Top Charts", "排行": "Charts",
      "创作中心": "Play Console", "创作": "Console", "搜索应用、主题、作者…": "Search apps, themes, creators…",
      "绑定手表 / 授权登录": "Sign In / Bind Watch", "绑定 / 登录手表": "Sign In / Bind Watch",
      "手表令牌": "Watch Token", "账号密码": "Password", "扫码绑定": "QR Code",
      "显示原文": "Original", "恢复译文": "Translated", "正在翻译...": "Translating...",
      "设置": "Settings", "个人中心": "Profile", "加手表": "Add Watch",
      "大厅": "Store", "热度榜": "Rankings", "创作工坊": "Studio", "渲染调试": "Sandbox",
      "上传校验": "Publish", "数据面板": "Analytics", "消息": "Inbox", "认证申请": "Verify",
      "安全运营总览": "Security Overview", "作品治理": "Works Moderation", "全服翻译": "Global i18n",
      "关闭": "Close", "取消": "Cancel", "确认": "Confirm", "提交": "Submit", "刷新数据": "Refresh"
    },
    "ja": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · スマートウォッチ アプリ＆テーマストア",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · スマートウォッチ テーマ＆RPKストア",
      "Tovi Play 安全管理后台": "Tovi Play セキュリティ管理コンソール",
      "发现": "見つける", "应用": "アプリ", "主题": "テーマ", "排行榜": "ランキング", "排行": "順位",
      "创作中心": "コンソール", "创作": "制作", "搜索应用、主题、作者…": "アプリ・テーマ・作者を検索…",
      "显示原文": "原文表示", "恢复译文": "翻訳表示", "正在翻译...": "翻訳中...",
      "设置": "設定", "个人中心": "マイページ", "加手表": "端末追加", "全服翻译": "多言語翻訳",
      "关闭": "閉じる", "取消": "キャンセル", "确认": "確認", "提交": "送信", "刷新数据": "更新"
    },
    "ko": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · 스마트워치 앱 & 테마 스토어",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · 스마트워치 테마 & RPK 스토어",
      "Tovi Play 安全管理后台": "Tovi Play 보안 관리자 포털",
      "发现": "탐색", "应用": "앱", "主题": "테마", "排行榜": "인기 차트", "排行": "차트",
      "创作中心": "콘솔", "创作": "스튜디오", "搜索应用、主题、作者…": "앱, 테마, 크리에이터 검색…",
      "显示原文": "원문 보기", "恢复译文": "번역 보기", "正在翻译...": "번역 중...",
      "设置": "설정", "个人中心": "내 프로필", "加手表": "워치 추가", "全服翻译": "전체 번역",
      "关闭": "닫기", "取消": "취소", "确认": "확인", "提交": "제출", "刷新数据": "새로고침"
    }
  };

  // Crisp rounded inline SVG flags (renders identically on Windows/macOS/iOS/Android; zero emoji fallback issues)
  function _flagWrap(inner) {
    return `<svg viewBox="0 0 24 16" width="18" height="12" style="display:block;flex-shrink:0;border-radius:2.5px;box-shadow:0 0 0 0.75px rgba(128,128,128,.32);overflow:hidden;" aria-hidden="true">${inner}</svg>`;
  }
  const FLAG_SVGS = {
    "zh-CN": _flagWrap('<rect width="24" height="16" fill="#DE2910"/><polygon fill="#FFDE00" points="4.8,2.1 5.5,4.2 7.7,4.2 5.9,5.5 6.6,7.6 4.8,6.3 3.0,7.6 3.7,5.5 1.9,4.2 4.1,4.2"/><circle cx="9.6" cy="2.3" r="0.7" fill="#FFDE00"/><circle cx="11.1" cy="3.8" r="0.7" fill="#FFDE00"/><circle cx="11.1" cy="5.8" r="0.7" fill="#FFDE00"/><circle cx="9.6" cy="7.3" r="0.7" fill="#FFDE00"/>'),
    "zh-HK": _flagWrap('<rect width="24" height="16" fill="#DE2910"/><g transform="translate(12,8)" fill="#FFFFFF"><ellipse cx="0" cy="-3.2" rx="1.4" ry="2.7"/><ellipse cx="0" cy="-3.2" rx="1.4" ry="2.7" transform="rotate(72)"/><ellipse cx="0" cy="-3.2" rx="1.4" ry="2.7" transform="rotate(144)"/><ellipse cx="0" cy="-3.2" rx="1.4" ry="2.7" transform="rotate(216)"/><ellipse cx="0" cy="-3.2" rx="1.4" ry="2.7" transform="rotate(288)"/><circle r="1.2" fill="#DE2910"/></g>'),
    "zh-TW": _flagWrap('<rect width="24" height="16" fill="#DE2910"/><polygon fill="#FFDE00" points="4.8,2.1 5.5,4.2 7.7,4.2 5.9,5.5 6.6,7.6 4.8,6.3 3.0,7.6 3.7,5.5 1.9,4.2 4.1,4.2"/><circle cx="9.6" cy="2.3" r="0.7" fill="#FFDE00"/><circle cx="11.1" cy="3.8" r="0.7" fill="#FFDE00"/><circle cx="11.1" cy="5.8" r="0.7" fill="#FFDE00"/><circle cx="9.6" cy="7.3" r="0.7" fill="#FFDE00"/>'),
    "en": _flagWrap('<rect width="24" height="16" fill="#FFFFFF"/><g fill="#B22234"><rect y="0" width="24" height="1.3"/><rect y="2.5" width="24" height="1.3"/><rect y="5" width="24" height="1.3"/><rect y="7.5" width="24" height="1.3"/><rect y="10" width="24" height="1.3"/><rect y="12.5" width="24" height="1.3"/><rect y="14.8" width="24" height="1.2"/></g><rect width="10.5" height="8.8" fill="#3C3B6E"/><g fill="#FFFFFF"><circle cx="2.2" cy="2" r="0.65"/><circle cx="5.2" cy="2" r="0.65"/><circle cx="8.2" cy="2" r="0.65"/><circle cx="3.7" cy="4.3" r="0.65"/><circle cx="6.7" cy="4.3" r="0.65"/><circle cx="2.2" cy="6.6" r="0.65"/><circle cx="5.2" cy="6.6" r="0.65"/><circle cx="8.2" cy="6.6" r="0.65"/></g>'),
    "ja": _flagWrap('<rect width="24" height="16" fill="#FFFFFF"/><circle cx="12" cy="8" r="4.5" fill="#BC002D"/>'),
    "ko": _flagWrap('<rect width="24" height="16" fill="#FFFFFF"/><path d="M12,4 A4,4 0 0,1 12,12 A2,2 0 0,1 12,8 A2,2 0 0,0 12,4 Z" fill="#CD2E3A"/><path d="M12,12 A4,4 0 0,1 12,4 A2,2 0 0,1 12,8 A2,2 0 0,0 12,12 Z" fill="#0047A0"/><g stroke="#111111" stroke-width="0.9" stroke-linecap="round"><line x1="3.2" y1="4.6" x2="6" y2="2.6"/><line x1="4.2" y1="5.8" x2="7" y2="3.8"/><line x1="18" y1="2.6" x2="20.8" y2="4.6"/><line x1="17" y1="3.8" x2="19.8" y2="5.8"/><line x1="3.2" y1="11.4" x2="6" y2="13.4"/><line x1="4.2" y1="10.2" x2="7" y2="12.2"/><line x1="18" y1="13.4" x2="20.8" y2="11.4"/><line x1="17" y1="12.2" x2="19.8" y2="10.2"/></g>'),
    "es": _flagWrap('<rect width="24" height="16" fill="#AA151B"/><rect y="4" width="24" height="8" fill="#F1BF00"/><rect x="5.2" y="6" width="2.6" height="3.8" rx="0.8" fill="#AA151B"/>'),
    "fr": _flagWrap('<rect width="8" height="16" fill="#002395"/><rect x="8" width="8" height="16" fill="#FFFFFF"/><rect x="16" width="8" height="16" fill="#ED2939"/>'),
    "de": _flagWrap('<rect width="24" height="5.34" fill="#111111"/><rect y="5.33" width="24" height="5.34" fill="#DD0000"/><rect y="10.66" width="24" height="5.34" fill="#FFCE00"/>'),
    "ru": _flagWrap('<rect width="24" height="5.34" fill="#FFFFFF"/><rect y="5.33" width="24" height="5.34" fill="#0039A6"/><rect y="10.66" width="24" height="5.34" fill="#D52B1E"/>'),
    "th": _flagWrap('<rect width="24" height="16" fill="#A51931"/><rect y="2.6" width="24" height="10.8" fill="#F4F5F8"/><rect y="5.2" width="24" height="5.6" fill="#2D2A4A"/>'),
    "vi": _flagWrap('<rect width="24" height="16" fill="#DA251D"/><polygon fill="#FFFF00" points="12,3.4 13.3,7.3 17.4,7.3 14.1,9.7 15.3,13.6 12,11.2 8.7,13.6 9.9,9.7 6.6,7.3 10.7,7.3"/>')
  };
  function getFlagSvg(code) {
    return FLAG_SVGS[code] || FLAG_SVGS["zh-CN"];
  }
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "SVG", "NOSCRIPT", "CANVAS"]);
  const AUTHOR_CLASS_RE = /\b(author-name|v2-author-name|cmt-author|pub-author|work-author-raw|adm-raw-val)\b/;
  const ATTR_LIST = ["label", "placeholder", "title", "aria-label", "helper", "data-tip", "alt"];
  const MAX_LOCAL_CACHE = 2400;

  let curLang = "zh-CN";
  let isManualLang = false;
  let showOriginal = false;
  let trCache = {};
  let serverPacks = {}; // lang -> { src: dst } (includes Admin manual overrides, takes top precedence!)
  let pendingQueue = new Set();
  let inFlight = new Set();
  let failCounts = {};
  let flushRunning = false;
  let scanTimer = null;
  let flushTimer = null;
  let saveTimer = null;
  let observer = null;
  let muteUntil = 0;
  let origDocTitle = document.title || "Tovi Play";

  function safeLsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function safeLsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }

  function normalizeLangCode(raw) {
    const s = String(raw || "").trim().toLowerCase().replace(/_/g, "-");
    if (!s) return "";
    // Full BCP-47 Chinese tags including Apple Safari iOS/macOS (zh-Hans-CN, zh-Hant-TW, zh-Hant-HK, zh-Hant-MO)
    if (s === "zh" || s === "zh-cn" || s === "zh-sg" || s.indexOf("zh-hans") === 0) return "zh-CN";
    if (s === "zh-tw" || s === "zh-hant-tw" || s.indexOf("zh-tw-") === 0) return "zh-TW";
    if (s === "zh-hk" || s === "zh-mo" || s === "zh-hant" || s.indexOf("zh-hant") === 0) return "zh-HK";
    for (let i = 0; i < LANGS.length; i++) {
      const lc = LANGS[i].code.toLowerCase();
      if (s === lc || s.indexOf(lc + "-") === 0) return LANGS[i].code;
    }
    return "";
  }

  function extractUrlLangParam() {
    try {
      const qs = new URLSearchParams(window.location.search).get("lang");
      const nq = normalizeLangCode(qs);
      if (nq) return nq;
      const hash = String(window.location.hash || "");
      const qIdx = hash.indexOf("?");
      if (qIdx >= 0) {
        const hq = new URLSearchParams(hash.slice(qIdx + 1)).get("lang");
        const nh = normalizeLangCode(hq);
        if (nh) return nh;
      }
    } catch (_) {}
    return "";
  }

  function detectSystemLang() {
    const urlLang = extractUrlLangParam();
    if (urlLang) return urlLang;
    const prefs = (Array.isArray(navigator.languages) && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || navigator.userLanguage || "zh-CN"];
    for (let i = 0; i < prefs.length; i++) {
      const norm = normalizeLangCode(prefs[i]);
      if (norm) return norm;
    }
    return "en";
  }

  (function hydrateBootState() {
    try {
      const urlLang = extractUrlLangParam();
      const manualFlag = safeLsGet(LS_MANUAL) === "1";
      const saved = normalizeLangCode(safeLsGet(LS_LANG));
      if (urlLang) {
        curLang = urlLang;
        isManualLang = false;
      } else if (manualFlag && saved) {
        curLang = saved;
        isManualLang = true;
      } else {
        // Always auto-detect live OS/browser system language from ANY entry route unless user explicitly chose otherwise
        curLang = detectSystemLang();
        isManualLang = false;
      }
      showOriginal = safeLsGet(LS_SHOW_ORIG) === "1";
      document.documentElement.lang = curLang;
      const rawCache = safeLsGet(LS_TR_CACHE);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (parsed && typeof parsed === "object") trCache = parsed;
      }
      try { localStorage.removeItem("tovi_i18n_tr_cache_v54"); } catch (_) {}
    } catch (_) {}
  })();

  function saveCacheDebounced() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const keys = Object.keys(trCache);
        if (keys.length > MAX_LOCAL_CACHE) {
          const drop = keys.length - Math.floor(MAX_LOCAL_CACHE * 0.8);
          for (let i = 0; i < drop; i++) delete trCache[keys[i]];
        }
        safeLsSet(LS_TR_CACHE, JSON.stringify(trCache));
      } catch (_) {}
    }, 600);
  }

  function cacheKey(lang, src) {
    return lang + "\u0001" + src;
  }

  function hasCjk(s) {
    return /[\u4e00-\u9fff]/.test(s);
  }

  function shouldSkipTokenText(s) {
    const t = String(s || "").trim();
    if (!t || !hasCjk(t)) return true;
    if (t.length > 1600) return true;
    return false;
  }

  function lookupLineSync(line, lang) {
    const t = String(line || "").trim();
    if (!t || lang === "zh-CN") return line;
    // 1. Server UI pack + Admin manual overrides (highest priority!)
    const sp = serverPacks[lang];
    if (sp && sp[t]) return line.replace(t, sp[t]);
    // 2. Built-in instant dict
    const dict = DICT[lang];
    if (dict && dict[t]) return line.replace(t, dict[t]);
    // 3. LocalStorage LRU cache
    const ck = cacheKey(lang, t);
    if (trCache[ck]) return line.replace(t, trCache[ck]);
    return null;
  }

  function resolveTextOrQueue(orig, lang, allowQueue) {
    if (!orig || lang === "zh-CN" || showOriginal) return orig;
    const lines = String(orig).split("\n");
    const outLines = lines.map((ln) => {
      const trm = ln.trim();
      if (shouldSkipTokenText(trm)) return ln;
      const hit = lookupLineSync(ln, lang);
      if (hit !== null) return hit;
      if (allowQueue) {
        const fk = cacheKey(lang, trm);
        const fi = failCounts[fk];
        const okRetry = !fi || fi.cnt < 3 || (Date.now() - fi.ts > 12000);
        if (!inFlight.has(fk) && okRetry) {
          pendingQueue.add(trm);
        }
      }
      return ln;
    });
    return outLines.join("\n");
  }

  function isSkippedSubtree(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS.has(el.tagName)) return true;
    const id = el.id;
    if (id === "tovi-lang-dd" || id === "tovi-lang-gate-dd" || id === "sb-log-box" || id === "adm-i18n-ovr-table") return true;
    if (el.getAttribute("data-i18n-skip") === "1" || el.getAttribute("data-i18n-author") === "1") return true;
    if (el.className && typeof el.className === "string" && AUTHOR_CLASS_RE.test(el.className)) return true;
    if (el.classList && el.classList.contains("hidden")) return true;
    if (el.tagName === "MDUI-DIALOG" && !el.open && !el.hasAttribute("open")) return true;
    return false;
  }

  function translateTextNode(node, lang, allowQueue) {
    const curVal = node.nodeValue || "";
    if (!curVal.trim()) return;
    if (node._toviOrig === undefined) {
      node._toviOrig = curVal;
    } else if (curVal !== node._toviOrig && curVal !== node._toviApplied) {
      node._toviOrig = curVal;
      node._toviApplied = undefined;
    }
    const orig = node._toviOrig;
    if (lang === "zh-CN" || showOriginal) {
      if (node.nodeValue !== orig) node.nodeValue = orig;
      node._toviApplied = orig;
      return;
    }
    if (!hasCjk(orig)) return;
    const tr = resolveTextOrQueue(orig, lang, allowQueue);
    if (tr !== node.nodeValue) node.nodeValue = tr;
    node._toviApplied = tr;
  }

  function translateElementAttrs(el, lang, allowQueue) {
    for (let i = 0; i < ATTR_LIST.length; i++) {
      const attr = ATTR_LIST[i];
      if (!el.hasAttribute(attr)) continue;
      const curAttr = el.getAttribute(attr) || "";
      if (!curAttr.trim()) continue;
      const kOrig = "_toviO_" + attr;
      const kApp = "_toviA_" + attr;
      if (el[kOrig] === undefined) {
        el[kOrig] = curAttr;
      } else if (curAttr !== el[kOrig] && curAttr !== el[kApp]) {
        el[kOrig] = curAttr;
        el[kApp] = undefined;
      }
      const orig = el[kOrig];
      if (lang === "zh-CN" || showOriginal) {
        if (el.getAttribute(attr) !== orig) el.setAttribute(attr, orig);
        el[kApp] = orig;
        continue;
      }
      if (!hasCjk(orig)) continue;
      const tr = resolveTextOrQueue(orig, lang, allowQueue);
      if (tr !== el.getAttribute(attr)) el.setAttribute(attr, tr);
      el[kApp] = tr;
    }
    if (el.tagName === "INPUT" && (el.type === "button" || el.type === "submit") && el.value) {
      const curV = el.value;
      if (el._toviO_val === undefined) el._toviO_val = curV;
      else if (curV !== el._toviO_val && curV !== el._toviA_val) { el._toviO_val = curV; el._toviA_val = undefined; }
      const origV = el._toviO_val;
      if (lang === "zh-CN" || showOriginal) {
        if (el.value !== origV) el.value = origV;
        el._toviA_val = origV;
      } else if (hasCjk(origV)) {
        const trV = resolveTextOrQueue(origV, lang, allowQueue);
        if (trV !== el.value) el.value = trV;
        el._toviA_val = trV;
      }
    }
  }

  function scanVisibleDom(restoreAll) {
    if (!document.body) return;
    const lang = curLang;
    const allowQueue = (lang !== "zh-CN" && !showOriginal);

    muteUntil = Date.now() + 180;
    if (observer) observer.disconnect();

    try {
      if (!allowQueue) {
        if (document.title !== origDocTitle) document.title = origDocTitle;
      } else if (hasCjk(origDocTitle)) {
        const tTitle = resolveTextOrQueue(origDocTitle, lang, true);
        if (tTitle !== document.title) document.title = tTitle;
      }

      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        {
          acceptNode: function (node) {
            if (node.nodeType === 1) {
              if (!restoreAll && isSkippedSubtree(node)) return NodeFilter.FILTER_REJECT;
              if (restoreAll && (SKIP_TAGS.has(node.tagName) || node.id === "tovi-lang-dd" || node.id === "tovi-lang-gate-dd" || node.id === "sb-log-box" || node.id === "adm-i18n-ovr-table")) {
                return NodeFilter.FILTER_REJECT;
              }
              return NodeFilter.FILTER_ACCEPT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeType === 3) {
          translateTextNode(node, lang, allowQueue);
        } else if (node.nodeType === 1) {
          translateElementAttrs(node, lang, allowQueue);
        }
      }
    } finally {
      if (observer && document.body) {
        observer.takeRecords();
        observer.observe(document.body, { childList: true, subtree: true });
      }
      muteUntil = Date.now() + 140;
    }

    if (pendingQueue.size > 0 && allowQueue) {
      scheduleFlush();
    }
    updateBusyIndicator();
  }

  function scheduleScan(delayMs) {
    if (curLang === "zh-CN" || showOriginal) return;
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      scanTimer = null;
      if (curLang !== "zh-CN" && !showOriginal) scanVisibleDom(false);
    }, delayMs != null ? delayMs : 220);
  }

  function updateBusyIndicator() {
    const busy = (pendingQueue.size > 0 || inFlight.size > 0) && curLang !== "zh-CN" && !showOriginal;
    document.querySelectorAll(".tovi-lang-orig-btn").forEach((origBtn) => {
      if (curLang === "zh-CN") return;
      if (busy) origBtn.textContent = t("正在翻译...");
      else origBtn.textContent = showOriginal ? t("恢复译文") : t("显示原文");
    });
  }

  async function hydrateServerPack(lang) {
    if (!lang || lang === "zh-CN") return;
    try {
      const resp = await fetch("/api/v1/i18n/ui-pack?lang=" + encodeURIComponent(lang));
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && data.ok && data.entries && typeof data.entries === "object") {
        serverPacks[lang] = data.entries;
        if (curLang === lang && !showOriginal) {
          scanVisibleDom(false);
        }
      }
    } catch (_) {}
  }

  function scheduleFlush() {
    if (flushTimer || flushRunning) return;
    flushTimer = setTimeout(flushLoop, 70);
  }

  async function flushLoop() {
    flushTimer = null;
    if (flushRunning) return;
    if (curLang === "zh-CN" || showOriginal) {
      pendingQueue.clear();
      updateBusyIndicator();
      return;
    }
    flushRunning = true;
    updateBusyIndicator();

    try {
      while (pendingQueue.size > 0 && curLang !== "zh-CN" && !showOriginal) {
        const lang = curLang;
        const batch = [];
        let charSum = 0;
        for (const s of pendingQueue) {
          if (batch.length >= 32 || (batch.length >= 8 && charSum + s.length > 1800)) break;
          pendingQueue.delete(s);
          batch.push(s);
          charSum += s.length;
        }
        if (!batch.length) break;

        batch.forEach((s) => inFlight.add(cacheKey(lang, s)));
        updateBusyIndicator();

        try {
          const resp = await fetch("/api/v1/i18n/translate-batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lang, texts: batch })
          });
          if (resp.ok) {
            const data = await resp.json();
            const map = (data && data.ok && data.translations) ? data.translations : {};
            let gotNew = false;
            batch.forEach((src) => {
              const fk = cacheKey(lang, src);
              const dst = map[src];
              if (dst && (lang === "zh-HK" || lang === "zh-TW" || dst !== src || !hasCjk(src))) {
                trCache[fk] = dst;
                delete failCounts[fk];
                gotNew = true;
              } else {
                const prev = failCounts[fk] ? failCounts[fk].cnt : 0;
                failCounts[fk] = { cnt: prev + 1, ts: Date.now() };
              }
            });
            if (gotNew) {
              saveCacheDebounced();
              if (curLang === lang && !showOriginal) scanVisibleDom(false);
            }
          } else {
            batch.forEach((src) => {
              const fk = cacheKey(lang, src);
              const prev = failCounts[fk] ? failCounts[fk].cnt : 0;
              failCounts[fk] = { cnt: prev + 1, ts: Date.now() };
            });
          }
        } catch (_) {
          batch.forEach((src) => {
            const fk = cacheKey(lang, src);
            const prev = failCounts[fk] ? failCounts[fk].cnt : 0;
            failCounts[fk] = { cnt: prev + 1, ts: Date.now() };
          });
        } finally {
          batch.forEach((s) => inFlight.delete(cacheKey(lang, s)));
        }
      }
    } finally {
      flushRunning = false;
      updateBusyIndicator();
      if (pendingQueue.size > 0 && curLang !== "zh-CN" && !showOriginal) {
        scheduleFlush();
      }
    }
  }

  function getLangObj(code) {
    return LANGS.find((l) => l.code === code) || LANGS[0];
  }

  function updateControlsUi() {
    const cur = getLangObj(curLang);
    document.querySelectorAll(".tovi-lang-cur-flag").forEach((el) => { el.innerHTML = getFlagSvg(cur.code); });
    document.querySelectorAll(".tovi-lang-cur-short").forEach((el) => { el.textContent = cur.short; });
    document.querySelectorAll(".tovi-lang-orig-btn").forEach((origBtn) => {
      if (curLang === "zh-CN") {
        origBtn.style.display = "none";
      } else {
        origBtn.style.display = "";
        origBtn.textContent = showOriginal ? t("恢复译文") : t("显示原文");
      }
    });
    document.querySelectorAll(".tovi-lang-auto-opt").forEach((el) => {
      el.classList.toggle("active", !isManualLang);
      el.style.background = !isManualLang ? "var(--bg-subtle,rgba(16,185,129,.12))" : "transparent";
    });
    document.querySelectorAll(".tovi-lang-opt").forEach((el) => {
      const active = el.dataset.lang === curLang;
      el.classList.toggle("active", active);
      if (el.tagName === "BUTTON") {
        el.style.background = active ? "var(--bg-subtle,rgba(16,185,129,.12))" : "transparent";
      }
    });
    document.documentElement.lang = curLang;
  }

  function setLang(code, opts) {
    const manual = !(opts && opts.manual === false);
    const norm = normalizeLangCode(code);
    if (!norm) return;
    curLang = norm;
    isManualLang = manual;
    showOriginal = false;
    pendingQueue.clear();
    failCounts = {};
    safeLsSet(LS_LANG, norm);
    safeLsSet(LS_MANUAL, manual ? "1" : "0");
    safeLsSet(LS_SHOW_ORIG, "0");
    updateControlsUi();
    hydrateServerPack(norm);
    requestAnimationFrame(() => scanVisibleDom(norm === "zh-CN"));
    try {
      window.dispatchEvent(new CustomEvent("tovi:langchange", { detail: { lang: norm, showOriginal: false, manual } }));
    } catch (_) {}
  }

  function followSystemLang() {
    safeLsSet(LS_MANUAL, "0");
    const sys = detectSystemLang();
    setLang(sys, { manual: false });
  }

  function toggleOriginal() {
    showOriginal = !showOriginal;
    safeLsSet(LS_SHOW_ORIG, showOriginal ? "1" : "0");
    updateControlsUi();
    requestAnimationFrame(() => scanVisibleDom(showOriginal));
    try {
      window.dispatchEvent(new CustomEvent("tovi:langchange", { detail: { lang: curLang, showOriginal } }));
    } catch (_) {}
  }

  function getRequestLang() {
    if (curLang === "zh-CN" || showOriginal) return "";
    return curLang;
  }

  function t(zhText) {
    const s = String(zhText || "");
    if (curLang === "zh-CN" || showOriginal) return s;
    const hit = lookupLineSync(s, curLang);
    return hit !== null ? hit : s;
  }

  function buildPopoverWidget(id, btnClass) {
    const wrap = document.createElement("div");
    wrap.id = id;
    wrap.setAttribute("data-i18n-skip", "1");
    wrap.style.cssText = "position:relative;display:inline-flex;align-items:center;gap:6px;";
    const cur = getLangObj(curLang);
    const coreLangs = LANGS.filter((l) => l.group === "core");
    const extLangs = LANGS.filter((l) => l.group === "ext");

    const optHtml = (l) => `
      <button type="button" role="menuitem" class="tovi-lang-opt ${l.code === curLang ? "active" : ""}" data-lang="${l.code}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:9px;background:${l.code === curLang ? "var(--bg-subtle,rgba(16,185,129,.12))" : "transparent"};color:var(--ink-primary,inherit);font-size:12.5px;font-weight:600;cursor:pointer;text-align:left;white-space:nowrap;">
        <span style="display:inline-flex;align-items:center;gap:8px;">${getFlagSvg(l.code)}<span>${l.label}</span></span>
        <span style="font-size:10.5px;opacity:.55;font-weight:700;">${l.badge}</span>
      </button>
    `;

    wrap.innerHTML = `
      <button type="button" class="tovi-lang-orig-btn" style="${curLang === "zh-CN" ? "display:none;" : ""}height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--border,rgba(128,128,128,.28));background:var(--bg-subtle,rgba(128,128,128,.08));color:var(--ink-primary,inherit);font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;" title="切换原文 / 译文">${showOriginal ? "恢复译文" : "显示原文"}</button>
      <button type="button" class="tovi-lang-trigger-btn ${btnClass || ""}" title="Language / 切换全服语言 (12)" aria-label="Language" aria-haspopup="menu" aria-expanded="false" style="display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 10px;border-radius:999px;border:1px solid var(--border,rgba(128,128,128,.24));background:var(--bg-surface,transparent);color:var(--ink-primary,inherit);font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;">
        <span class="tovi-lang-cur-flag" style="display:inline-flex;align-items:center;">${getFlagSvg(cur.code)}</span>
        <span class="tovi-lang-cur-short">${cur.short}</span>
      </button>
      <div class="tovi-lang-popmenu" role="menu" style="display:none;position:absolute;top:calc(100% + 8px);right:0;min-width:206px;max-height:72vh;overflow-y:auto;padding:6px;border-radius:14px;background:var(--bg-surface,#ffffff);color:var(--ink-primary,#111827);border:1px solid var(--border,rgba(0,0,0,.1));box-shadow:0 14px 36px rgba(0,0,0,.18);z-index:9500;flex-direction:column;gap:2px;">
        <button type="button" role="menuitem" class="tovi-lang-auto-opt ${!isManualLang ? "active" : ""}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:9px;background:${!isManualLang ? "var(--bg-subtle,rgba(16,185,129,.12))" : "transparent"};color:var(--ink-primary,inherit);font-size:12px;font-weight:700;cursor:pointer;text-align:left;white-space:nowrap;">
          <span style="display:inline-flex;align-items:center;gap:8px;">${getFlagSvg(detectSystemLang())}<span>跟随系统语言</span></span>
          <span style="font-size:10px;opacity:.6;font-weight:700;">AUTO</span>
        </button>
        <div style="height:1px;margin:4px 6px;background:var(--border,rgba(128,128,128,.18));"></div>
        <div style="padding:4px 8px 3px;font-size:10.5px;font-weight:700;opacity:.55;letter-spacing:.04em;">CORE · 核心语种</div>
        ${coreLangs.map(optHtml).join("")}
        <div style="height:1px;margin:4px 6px;background:var(--border,rgba(128,128,128,.18));"></div>
        <div style="padding:3px 8px;font-size:10.5px;font-weight:700;opacity:.55;letter-spacing:.04em;">GLOBAL · 国际扩展</div>
        ${extLangs.map(optHtml).join("")}
      </div>
    `;

    const origBtn = wrap.querySelector(".tovi-lang-orig-btn");
    const trig = wrap.querySelector(".tovi-lang-trigger-btn");
    const menu = wrap.querySelector(".tovi-lang-popmenu");
    const closeMenu = () => {
      menu.style.display = "none";
      trig.setAttribute("aria-expanded", "false");
    };
    origBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleOriginal();
    });
    trig.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = menu.style.display !== "flex";
      document.querySelectorAll(".tovi-lang-popmenu").forEach((m) => { m.style.display = "none"; });
      menu.style.display = open ? "flex" : "none";
      trig.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) closeMenu();
    });
    const autoOpt = wrap.querySelector(".tovi-lang-auto-opt");
    if (autoOpt) {
      autoOpt.addEventListener("click", () => {
        closeMenu();
        followSystemLang();
      });
    }
    wrap.querySelectorAll(".tovi-lang-opt").forEach((item) => {
      item.addEventListener("click", () => {
        closeMenu();
        setLang(item.dataset.lang, { manual: true });
      });
    });
    return wrap;
  }

  function mountTopbarLanguagePicker() {
    // 1. Web V2 topbar
    const v2Actions = document.querySelector(".v2-top-actions");
    if (v2Actions && !document.getElementById("tovi-lang-dd")) {
      const w = buildPopoverWidget("tovi-lang-dd", "v2-icon-btn");
      const bell = document.getElementById("v2-btn-bell");
      if (bell && bell.parentElement === v2Actions) v2Actions.insertBefore(w, bell);
      else v2Actions.appendChild(w);
    }

    // 2. Web V1 topbar
    const v1Actions = document.querySelector(".topbar-actions");
    if (v1Actions && !document.getElementById("tovi-lang-dd")) {
      const w = buildPopoverWidget("tovi-lang-dd", "");
      const themeBtn = document.getElementById("theme-toggle-btn");
      if (themeBtn && themeBtn.parentElement === v1Actions) v1Actions.insertBefore(w, themeBtn);
      else v1Actions.appendChild(w);
    }

    // 3. Admin Shell topbar & Admin Login Gate
    const admActions = document.querySelector(".adm-top-actions");
    if (admActions && !document.getElementById("tovi-lang-dd")) {
      const w = buildPopoverWidget("tovi-lang-dd", "");
      const themeBtn = document.getElementById("adm-theme-btn");
      if (themeBtn && themeBtn.parentElement === admActions) admActions.insertBefore(w, themeBtn);
      else admActions.appendChild(w);
    }
    const admGateHead = document.querySelector("#admin-login-gate .adm-gate-head");
    if (admGateHead && !document.getElementById("tovi-lang-gate-dd")) {
      const gw = buildPopoverWidget("tovi-lang-gate-dd", "");
      gw.style.marginLeft = "auto";
      admGateHead.appendChild(gw);
    }
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(() => {
      if (curLang === "zh-CN" || showOriginal) return;
      if (Date.now() < muteUntil) return;
      scheduleScan(220);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    document.addEventListener("click", (ev) => {
      if (curLang === "zh-CN" || showOriginal) return;
      if (ev.target && ev.target.closest && (ev.target.closest("#tovi-lang-dd") || ev.target.closest("#tovi-lang-gate-dd"))) return;
      scheduleScan(150);
    }, { passive: true });
    window.addEventListener("hashchange", () => {
      const hl = extractUrlLangParam();
      if (hl && hl !== curLang) {
        setLang(hl, { manual: false });
        return;
      }
      if (curLang === "zh-CN" || showOriginal) return;
      scheduleScan(100);
      setTimeout(() => scheduleScan(240), 480);
    });
    window.addEventListener("languagechange", () => {
      if (!isManualLang) {
        const nextSys = detectSystemLang();
        if (nextSys && nextSys !== curLang) setLang(nextSys, { manual: false });
      }
    });
  }

  function init() {
    mountTopbarLanguagePicker();
    updateControlsUi();
    startObserver();
    if (curLang !== "zh-CN" && !showOriginal) {
      hydrateServerPack(curLang);
      scanVisibleDom(false);
      setTimeout(() => scheduleScan(120), 450);
      setTimeout(() => scheduleScan(120), 1400);
    }
  }

  window.ToviI18n = {
    LANGS,
    getLang: () => curLang,
    getRequestLang,
    setLang,
    followSystemLang,
    isAutoLang: () => !isManualLang,
    toggleOriginal,
    isShowingOriginal: () => showOriginal,
    t,
    refresh: () => scheduleScan(120),
    reloadPack: () => hydrateServerPack(curLang)
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
