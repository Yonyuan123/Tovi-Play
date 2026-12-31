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
(function() {
  const LS_LANG = "tovi_lang_v5";
  const LS_SHOW_ORIG = "tovi_lang_show_orig_v5";
  const LS_TR_CACHE = "tovi_i18n_tr_cache_v54";
  const LANGS = [
    {
      code: "zh-CN",
      label: "\u7B80\u4F53\u4E2D\u6587",
      short: "\u7B80\u4E2D",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#DE2910"/><polygon fill="#FFDE00" points="4.5,2.4 5.2,4.5 7.4,4.5 5.6,5.8 6.3,7.9 4.5,6.6 2.7,7.9 3.4,5.8 1.6,4.5 3.8,4.5"/><circle cx="9.2" cy="2.6" r="0.7" fill="#FFDE00"/><circle cx="10.4" cy="4.2" r="0.7" fill="#FFDE00"/><circle cx="10.4" cy="6.4" r="0.7" fill="#FFDE00"/><circle cx="9.2" cy="8.0" r="0.7" fill="#FFDE00"/></svg>`
    },
    {
      code: "zh-HK",
      label: "\u7E41\u9AD4\u4E2D\u6587",
      short: "\u7E41\u4E2D",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#DE2910"/><g fill="#FFFFFF" transform="translate(12,8)"><path d="M0,-4.6 C1.3,-3.6 1.5,-1.8 0,0 C-1.1,-1.5 -1.1,-3.3 0,-4.6 Z"/><path d="M0,-4.6 C1.3,-3.6 1.5,-1.8 0,0 C-1.1,-1.5 -1.1,-3.3 0,-4.6 Z" transform="rotate(72)"/><path d="M0,-4.6 C1.3,-3.6 1.5,-1.8 0,0 C-1.1,-1.5 -1.1,-3.3 0,-4.6 Z" transform="rotate(144)"/><path d="M0,-4.6 C1.3,-3.6 1.5,-1.8 0,0 C-1.1,-1.5 -1.1,-3.3 0,-4.6 Z" transform="rotate(216)"/><path d="M0,-4.6 C1.3,-3.6 1.5,-1.8 0,0 C-1.1,-1.5 -1.1,-3.3 0,-4.6 Z" transform="rotate(288)"/><circle r="0.7" fill="#DE2910"/></g></svg>`
    },
    {
      code: "en",
      label: "English",
      short: "EN",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#FFFFFF"/><rect y="0" width="24" height="1.35" fill="#B22234"/><rect y="2.5" width="24" height="1.35" fill="#B22234"/><rect y="5.0" width="24" height="1.35" fill="#B22234"/><rect y="7.5" width="24" height="1.35" fill="#B22234"/><rect y="10.0" width="24" height="1.35" fill="#B22234"/><rect y="12.5" width="24" height="1.35" fill="#B22234"/><rect y="14.7" width="24" height="1.3" fill="#B22234"/><rect width="10.5" height="8.8" fill="#3C3B6E"/><circle cx="2.2" cy="2" r="0.6" fill="#FFF"/><circle cx="5.2" cy="2" r="0.6" fill="#FFF"/><circle cx="8.2" cy="2" r="0.6" fill="#FFF"/><circle cx="3.7" cy="4.4" r="0.6" fill="#FFF"/><circle cx="6.7" cy="4.4" r="0.6" fill="#FFF"/><circle cx="2.2" cy="6.8" r="0.6" fill="#FFF"/><circle cx="5.2" cy="6.8" r="0.6" fill="#FFF"/><circle cx="8.2" cy="6.8" r="0.6" fill="#FFF"/></svg>`
    },
    {
      code: "ja",
      label: "\u65E5\u672C\u8A9E",
      short: "\u65E5\u672C\u8A9E",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="0.6"/><circle cx="12" cy="8" r="4.3" fill="#BC002D"/></svg>`
    },
    {
      code: "ko",
      label: "\uD55C\uAD6D\uC5B4",
      short: "\uD55C\uAD6D\uC5B4",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="0.6"/><path d="M12,4.2 A3.8,3.8 0 0,1 12,11.8 A1.9,1.9 0 0,1 12,8 A1.9,1.9 0 0,0 12,4.2 Z" fill="#CD2E3A"/><path d="M12,11.8 A3.8,3.8 0 0,1 12,4.2 A1.9,1.9 0 0,1 12,8 A1.9,1.9 0 0,0 12,11.8 Z" fill="#0047A0"/><g stroke="#111827" stroke-width="0.9"><line x1="4" y1="3.4" x2="6.6" y2="5.4"/><line x1="3.2" y1="4.6" x2="5.8" y2="6.6"/><line x1="17.4" y1="5.4" x2="20" y2="3.4"/><line x1="18.2" y1="6.6" x2="20.8" y2="4.6"/><line x1="3.2" y1="11.4" x2="5.8" y2="9.4"/><line x1="4" y1="12.6" x2="6.6" y2="10.6"/><line x1="17.4" y1="10.6" x2="20" y2="12.6"/><line x1="18.2" y1="9.4" x2="20.8" y2="11.4"/></g></svg>`
    }
  ];
  const DICT = {
    "zh-HK": {
      "\u4E3B\u9898 \xB7 \u5FEB\u5E94\u7528": "\u4E3B\u984C \xB7 \u5FEB\u61C9\u7528",
      "\u4E3B\u9898": "\u4E3B\u984C",
      "\u5E94\u7528": "\u61C9\u7528",
      "\u5927\u5385": "\u5927\u5EF3",
      "\u70ED\u5EA6\u699C": "\u71B1\u5EA6\u699C",
      "\u521B\u4F5C\u5DE5\u574A": "\u5275\u4F5C\u5DE5\u574A",
      "\u6E32\u67D3\u8C03\u8BD5": "\u6E32\u67D3\u9664\u932F",
      "\u4E0A\u4F20\u6821\u9A8C": "\u4E0A\u50B3\u6821\u9A57",
      "\u6570\u636E\u9762\u677F": "\u6578\u64DA\u9762\u677F",
      "\u6D88\u606F": "\u8A0A\u606F",
      "\u8BA4\u8BC1\u7533\u8BF7": "\u8A8D\u8B49\u7533\u8ACB",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\u500B\u4EBA\u4E2D\u5FC3",
      "\u8BBE\u7F6E": "\u8A2D\u5B9A",
      "\u52A0\u624B\u8868": "\u7D81\u5B9A\u624B\u9336",
      "\u663E\u793A\u539F\u6587": "\u986F\u793A\u539F\u6587",
      "\u6062\u590D\u8BD1\u6587": "\u6062\u5FA9\u8B6F\u6587",
      "\u6B63\u5728\u7FFB\u8BD1...": "\u6B63\u5728\u8F49\u63DB..."
    },
    "en": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 Smartwatch Theme & RPK App Store",
      "\u4E3B\u9898 \xB7 \u5FEB\u5E94\u7528": "Themes \xB7 QuickApps",
      "\u4E3B\u9898": "Themes",
      "\u5E94\u7528": "Apps",
      "\u5927\u5385": "Store",
      "\u70ED\u5EA6\u699C": "Rankings",
      "\u521B\u4F5C\u5DE5\u574A": "Studio",
      "\u6E32\u67D3\u8C03\u8BD5": "Sandbox",
      "\u4E0A\u4F20\u6821\u9A8C": "Publish",
      "\u6570\u636E\u9762\u677F": "Analytics",
      "\u6D88\u606F": "Inbox",
      "\u8BA4\u8BC1\u7533\u8BF7": "Verify",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "Profile",
      "\u8BBE\u7F6E": "Settings",
      "\u52A0\u624B\u8868": "Add Watch",
      "\u521B\u4F5C\u8005\u9762\u677F": "Creator Dashboard",
      "\u4E2A\u6027\u4E3B\u9898\u5927\u5385": "Watch Theme Store",
      "RPK \u5FEB\u5E94\u7528\u5546\u5E97": "RPK QuickApp Store",
      "\u8FDB\u5165\u521B\u4F5C\u5DE5\u574A": "Open Studio",
      "\u4E0A\u4F20\u4F5C\u54C1": "Publish Work",
      "\u663E\u793A\u539F\u6587": "Original",
      "\u6062\u590D\u8BD1\u6587": "Translated",
      "\u8FD1 7 \u5929": "Last 7 Days",
      "\u8FD1 30 \u5929": "Last 30 Days",
      "\u5237\u65B0\u6570\u636E": "Refresh",
      "\u67E5\u770B\u8BE6\u60C5": "Details",
      "\u5173\u95ED": "Close",
      "\u53D6\u6D88": "Cancel",
      "\u786E\u8BA4": "Confirm",
      "\u63D0\u4EA4": "Submit",
      "\u6B63\u5728\u7FFB\u8BD1...": "Translating..."
    },
    "ja": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 \u30B9\u30DE\u30FC\u30C8\u30A6\u30A9\u30C3\u30C1 \u30C6\u30FC\u30DE\uFF06RPK\u30A2\u30D7\u30EA\u30B9\u30C8\u30A2",
      "\u4E3B\u9898 \xB7 \u5FEB\u5E94\u7528": "\u30C6\u30FC\u30DE\u30FB\u30A2\u30D7\u30EA",
      "\u4E3B\u9898": "\u30C6\u30FC\u30DE",
      "\u5E94\u7528": "\u30A2\u30D7\u30EA",
      "\u5927\u5385": "\u30B9\u30C8\u30A2",
      "\u70ED\u5EA6\u699C": "\u30E9\u30F3\u30AD\u30F3\u30B0",
      "\u521B\u4F5C\u5DE5\u574A": "\u5236\u4F5C\u5DE5\u623F",
      "\u6E32\u67D3\u8C03\u8BD5": "\u30C7\u30D0\u30C3\u30B0",
      "\u4E0A\u4F20\u6821\u9A8C": "\u516C\u958B\u30FB\u691C\u8A3C",
      "\u6570\u636E\u9762\u677F": "\u30C7\u30FC\u30BF\u5206\u6790",
      "\u6D88\u606F": "\u901A\u77E5",
      "\u8BA4\u8BC1\u7533\u8BF7": "\u8A8D\u8A3C\u7533\u8ACB",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\u30DE\u30A4\u30DA\u30FC\u30B8",
      "\u8BBE\u7F6E": "\u8A2D\u5B9A",
      "\u52A0\u624B\u8868": "\u7AEF\u672B\u8FFD\u52A0",
      "\u521B\u4F5C\u8005\u9762\u677F": "\u30AF\u30EA\u30A8\u30A4\u30BF\u30FC\u5206\u6790",
      "\u663E\u793A\u539F\u6587": "\u539F\u6587\u8868\u793A",
      "\u6062\u590D\u8BD1\u6587": "\u7FFB\u8A33\u8868\u793A",
      "\u67E5\u770B\u8BE6\u60C5": "\u8A73\u7D30\u3092\u898B\u308B",
      "\u5173\u95ED": "\u9589\u3058\u308B",
      "\u6B63\u5728\u7FFB\u8BD1...": "\u7FFB\u8A33\u4E2D..."
    },
    "ko": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 \uC2A4\uB9C8\uD2B8\uC6CC\uCE58 \uD14C\uB9C8 & RPK \uC571 \uC2A4\uD1A0\uC5B4",
      "\u4E3B\u9898 \xB7 \u5FEB\u5E94\u7528": "\uD14C\uB9C8 \xB7 \uD035\uC571",
      "\u4E3B\u9898": "\uD14C\uB9C8",
      "\u5E94\u7528": "\uC571",
      "\u5927\u5385": "\uC2A4\uD1A0\uC5B4",
      "\u70ED\u5EA6\u699C": "\uC778\uAE30 \uC21C\uC704",
      "\u521B\u4F5C\u5DE5\u574A": "\uC81C\uC791 \uC2A4\uD29C\uB514\uC624",
      "\u6E32\u67D3\u8C03\u8BD5": "\uB514\uBC84\uAC70",
      "\u4E0A\u4F20\u6821\u9A8C": "\uAC8C\uC2DC \xB7 \uAC80\uC99D",
      "\u6570\u636E\u9762\u677F": "\uB370\uC774\uD130 \uBD84\uC11D",
      "\u6D88\u606F": "\uC54C\uB9BC",
      "\u8BA4\u8BC1\u7533\u8BF7": "\uC778\uC99D \uC2E0\uCCAD",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\uB0B4 \uD504\uB85C\uD544",
      "\u8BBE\u7F6E": "\uC124\uC815",
      "\u52A0\u624B\u8868": "\uC6CC\uCE58 \uCD94\uAC00",
      "\u521B\u4F5C\u8005\u9762\u677F": "\uD06C\uB9AC\uC5D0\uC774\uD130 \uB300\uC2DC\uBCF4\uB4DC",
      "\u663E\u793A\u539F\u6587": "\uC6D0\uBB38 \uBCF4\uAE30",
      "\u6062\u590D\u8BD1\u6587": "\uBC88\uC5ED \uBCF4\uAE30",
      "\u67E5\u770B\u8BE6\u60C5": "\uC790\uC138\uD788 \uBCF4\uAE30",
      "\u5173\u95ED": "\uB2EB\uAE30",
      "\u6B63\u5728\u7FFB\u8BD1...": "\uBC88\uC5ED \uC911..."
    }
  };
  const SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "SVG", "NOSCRIPT", "CANVAS"]);
  let curLang = "zh-CN";
  let showOriginal = false;
  let trCache = {};
  let pendingQueue = /* @__PURE__ */ new Set();
  let inFlight = /* @__PURE__ */ new Set();
  let failCounts = {};
  let flushRunning = false;
  let scanTimer = null;
  let flushTimer = null;
  let saveTimer = null;
  let observer = null;
  let muteUntil = 0;
  let origDocTitle = document.title || "Tovi Play";
  function detectSystemLang() {
    try {
      const qs = new URLSearchParams(window.location.search).get("lang");
      if (qs) {
        const q = qs.trim().toLowerCase();
        if (q === "zh" || q === "zh-cn" || q === "zh-hans") return "zh-CN";
        if (q === "zh-hk" || q === "zh-tw" || q === "zh-hant") return "zh-HK";
        if (q.startsWith("ja")) return "ja";
        if (q.startsWith("ko")) return "ko";
        if (q.startsWith("en")) return "en";
      }
    } catch (_) {}
    const prefs = (Array.isArray(navigator.languages) && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || navigator.userLanguage || "zh-CN"];
    for (const raw of prefs) {
      const l = String(raw || "").trim().toLowerCase();
      if (!l) continue;
      if (l === "zh-tw" || l === "zh-hk" || l === "zh-mo" || l.includes("hant")) return "zh-HK";
      if (l.startsWith("zh")) return "zh-CN";
      if (l.startsWith("ja")) return "ja";
      if (l.startsWith("ko")) return "ko";
      if (l.startsWith("en")) return "en";
    }
    return "en";
  }
  try {
    const qsLang = new URLSearchParams(window.location.search).get("lang");
    let saved = localStorage.getItem(LS_LANG);
    if (saved === "zh-TW") {
      saved = "zh-HK";
      localStorage.setItem(LS_LANG, "zh-HK");
    }
    if (qsLang) curLang = detectSystemLang();
    else if (saved && LANGS.some((l) => l.code === saved)) curLang = saved;
    else curLang = detectSystemLang();
    showOriginal = localStorage.getItem(LS_SHOW_ORIG) === "1";
    const rawCache = localStorage.getItem(LS_TR_CACHE);
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      if (parsed && typeof parsed === "object") trCache = parsed;
    }
  } catch (_) {
  }
  function saveCacheDebounced() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const keys = Object.keys(trCache);
        if (keys.length > 4e3) {
          for (let i = 0; i < 800; i++) delete trCache[keys[i]];
        }
        localStorage.setItem(LS_TR_CACHE, JSON.stringify(trCache));
      } catch (_) {
      }
    }, 600);
  }
  function cacheKey(lang, src) {
    return lang + "" + src;
  }
  function hasCjk(s) {
    return /[\u4e00-\u9fff]/.test(s);
  }
  function lookupLineSync(line, lang) {
    const t2 = String(line || "").trim();
    if (!t2 || lang === "zh-CN") return line;
    const dict = DICT[lang];
    if (dict && dict[t2]) return line.replace(t2, dict[t2]);
    const ck = cacheKey(lang, t2);
    if (trCache[ck]) return line.replace(t2, trCache[ck]);
    return null;
  }
  function resolveTextOrQueue(orig, lang, allowQueue) {
    if (!orig || lang === "zh-CN" || showOriginal) return orig;
    const lines = String(orig).split("\n");
    const outLines = lines.map((ln) => {
      const trm = ln.trim();
      if (!trm || !hasCjk(trm)) return ln;
      const hit = lookupLineSync(ln, lang);
      if (hit !== null) return hit;
      if (allowQueue) {
        const fk = cacheKey(lang, trm);
        const fi = failCounts[fk];
        const okRetry = !fi || fi.cnt < 3 || Date.now() - fi.ts > 1e4;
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
    if (id === "tovi-lang-dd" || id === "sb-log-box") return true;
    if (el.getAttribute("data-i18n-skip") === "1") return true;
    if (el.classList && el.classList.contains("hidden")) return true;
    if (el.tagName === "MDUI-DIALOG" && !el.open && !el.hasAttribute("open")) return true;
    return false;
  }
  function translateTextNode(node, lang, allowQueue) {
    const curVal = node.nodeValue || "";
    if (!curVal.trim()) return;
    if (node._toviOrig === void 0) {
      node._toviOrig = curVal;
    } else if (curVal !== node._toviOrig && curVal !== node._toviApplied) {
      node._toviOrig = curVal;
      node._toviApplied = void 0;
    }
    const orig = node._toviOrig;
    if (lang === "zh-CN" || showOriginal) {
      if (node.nodeValue !== orig) node.nodeValue = orig;
      node._toviApplied = orig;
      return;
    }
    if (!hasCjk(orig)) return;
    const tr = resolveTextOrQueue(orig, lang, allowQueue);
    if (tr !== node.nodeValue) {
      node.nodeValue = tr;
    }
    node._toviApplied = tr;
  }
  function translateElementAttrs(el, lang, allowQueue) {
    const attrs = ["label", "placeholder", "title"];
    for (let i = 0; i < attrs.length; i++) {
      const attr = attrs[i];
      if (!el.hasAttribute(attr)) continue;
      const curAttr = el.getAttribute(attr) || "";
      if (!curAttr.trim()) continue;
      const kOrig = "_toviO_" + attr;
      const kApp = "_toviA_" + attr;
      if (el[kOrig] === void 0) {
        el[kOrig] = curAttr;
      } else if (curAttr !== el[kOrig] && curAttr !== el[kApp]) {
        el[kOrig] = curAttr;
        el[kApp] = void 0;
      }
      const orig = el[kOrig];
      if (lang === "zh-CN" || showOriginal) {
        if (el.getAttribute(attr) !== orig) el.setAttribute(attr, orig);
        el[kApp] = orig;
        continue;
      }
      if (!hasCjk(orig)) continue;
      const tr = resolveTextOrQueue(orig, lang, allowQueue);
      if (tr !== el.getAttribute(attr)) {
        el.setAttribute(attr, tr);
      }
      el[kApp] = tr;
    }
  }
  function scanVisibleDom(restoreAll) {
    if (!document.body) return;
    const lang = curLang;
    const allowQueue = lang !== "zh-CN" && !showOriginal;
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
          acceptNode: function(node2) {
            if (node2.nodeType === 1) {
              if (!restoreAll && isSkippedSubtree(node2)) return NodeFilter.FILTER_REJECT;
              if (restoreAll && (SKIP_TAGS.has(node2.tagName) || node2.id === "tovi-lang-dd" || node2.id === "sb-log-box")) {
                return NodeFilter.FILTER_REJECT;
              }
              return NodeFilter.FILTER_ACCEPT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );
      let node;
      while (node = walker.nextNode()) {
        if (node.nodeType === 3) {
          translateTextNode(node, lang, allowQueue);
        } else if (node.nodeType === 1) {
          if (node.hasAttribute("label") || node.hasAttribute("placeholder") || node.hasAttribute("title")) {
            translateElementAttrs(node, lang, allowQueue);
          }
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
      if (curLang !== "zh-CN" && !showOriginal) {
        scanVisibleDom(false);
      }
    }, delayMs != null ? delayMs : 260);
  }
  function updateBusyIndicator() {
    const busy = (pendingQueue.size > 0 || inFlight.size > 0) && curLang !== "zh-CN" && !showOriginal;
    const origBtn = document.getElementById("tovi-lang-orig-btn");
    if (!origBtn || curLang === "zh-CN") return;
    if (busy) origBtn.textContent = t("\u6B63\u5728\u7FFB\u8BD1...");
    else origBtn.textContent = showOriginal ? t("\u6062\u590D\u8BD1\u6587") : t("\u663E\u793A\u539F\u6587");
  }
  function scheduleFlush() {
    if (flushTimer || flushRunning) return;
    flushTimer = setTimeout(flushLoop, 80);
  }
  function flushLoop() {
    return __async(this, null, function* () {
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
            if (batch.length >= 32 || batch.length >= 8 && charSum + s.length > 1800) break;
            pendingQueue.delete(s);
            batch.push(s);
            charSum += s.length;
          }
          if (!batch.length) break;
          batch.forEach((s) => inFlight.add(cacheKey(lang, s)));
          updateBusyIndicator();
          try {
            const resp = yield fetch("/api/v1/i18n/translate-batch", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lang, texts: batch })
            });
            if (resp.ok) {
              const data = yield resp.json();
              const map = data && data.ok && data.translations ? data.translations : {};
              let gotNew = false;
              batch.forEach((src) => {
                const fk = cacheKey(lang, src);
                const dst = map[src];
                if (dst && (lang === "zh-HK" || dst !== src || !hasCjk(src))) {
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
                if (curLang === lang && !showOriginal) {
                  scanVisibleDom(false);
                }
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
    });
  }
  function getLangObj(code) {
    return LANGS.find((l) => l.code === code) || LANGS[0];
  }
  function updateControlsUi() {
    const cur = getLangObj(curLang);
    const btnFlag = document.getElementById("tovi-lang-cur-flag");
    const btnShort = document.getElementById("tovi-lang-cur-short");
    const origBtn = document.getElementById("tovi-lang-orig-btn");
    if (btnFlag) btnFlag.innerHTML = cur.flagSvg;
    if (btnShort) btnShort.textContent = cur.short;
    if (origBtn) {
      if (curLang === "zh-CN") {
        origBtn.classList.add("hidden");
      } else {
        origBtn.classList.remove("hidden");
        origBtn.textContent = showOriginal ? t("\u6062\u590D\u8BD1\u6587") : t("\u663E\u793A\u539F\u6587");
      }
    }
    document.querySelectorAll(".tovi-lang-opt").forEach((el) => {
      el.classList.toggle("active", el.dataset.lang === curLang);
    });
    document.documentElement.lang = curLang;
  }
  function setLang(code) {
    if (code === "zh-TW") code = "zh-HK";
    if (!LANGS.some((l) => l.code === code)) return;
    curLang = code;
    showOriginal = false;
    pendingQueue.clear();
    failCounts = {};
    try {
      localStorage.setItem(LS_LANG, code);
      localStorage.setItem(LS_SHOW_ORIG, "0");
    } catch (_) {
    }
    updateControlsUi();
    requestAnimationFrame(() => scanVisibleDom(code === "zh-CN"));
    try {
      window.dispatchEvent(new CustomEvent("tovi:langchange", { detail: { lang: code } }));
    } catch (_) {
    }
  }
  function toggleOriginal() {
    showOriginal = !showOriginal;
    try {
      localStorage.setItem(LS_SHOW_ORIG, showOriginal ? "1" : "0");
    } catch (_) {
    }
    updateControlsUi();
    requestAnimationFrame(() => scanVisibleDom(showOriginal));
  }
  function t(zhText) {
    const s = String(zhText || "");
    if (curLang === "zh-CN" || showOriginal) return s;
    const hit = lookupLineSync(s, curLang);
    return hit !== null ? hit : s;
  }
  function mountTopbarLanguagePicker() {
    const actions = document.querySelector(".topbar-actions");
    if (!actions || document.getElementById("tovi-lang-dd")) return;
    const wrap = document.createElement("div");
    wrap.id = "tovi-lang-dd";
    wrap.setAttribute("data-i18n-skip", "1");
    wrap.style.cssText = "display:inline-flex;align-items:center;gap:4px;";
    const cur = getLangObj(curLang);
    wrap.innerHTML = `
      <button type="button" id="tovi-lang-orig-btn" class="tovi-lang-orig-pill ${curLang === "zh-CN" ? "hidden" : ""}" title="\u5207\u6362\u539F\u6587 / \u8BD1\u6587">\u663E\u793A\u539F\u6587</button>
      <mdui-dropdown id="tovi-lang-dropdown">
        <button type="button" slot="trigger" class="tovi-lang-trigger" title="\u5207\u6362\u7F51\u7AD9\u8BED\u8A00 (5\u79CD\u8BED\u8A00)">
          <span id="tovi-lang-cur-flag" class="tovi-flag-wrap">${cur.flagSvg}</span>
          <span id="tovi-lang-cur-short" class="tovi-lang-short">${cur.short}</span>
        </button>
        <mdui-menu id="tovi-lang-menu">
          ${LANGS.map((l) => `
            <mdui-menu-item class="tovi-lang-opt ${l.code === curLang ? "active" : ""}" data-lang="${l.code}">
              <span slot="icon" class="tovi-flag-wrap">${l.flagSvg}</span>
              ${l.label}
            </mdui-menu-item>
          `).join("")}
        </mdui-menu>
      </mdui-dropdown>
    `;
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn && themeBtn.parentElement === actions) {
      actions.insertBefore(wrap, themeBtn);
    } else {
      actions.appendChild(wrap);
    }
    const origBtn = document.getElementById("tovi-lang-orig-btn");
    if (origBtn) origBtn.onclick = () => toggleOriginal();
    const dd = document.getElementById("tovi-lang-dropdown");
    wrap.querySelectorAll(".tovi-lang-opt").forEach((item) => {
      item.addEventListener("click", () => {
        if (dd) dd.open = false;
        setLang(item.dataset.lang);
      });
    });
  }
  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(() => {
      if (curLang === "zh-CN" || showOriginal) return;
      if (Date.now() < muteUntil) return;
      scheduleScan(260);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", (ev) => {
      if (curLang === "zh-CN" || showOriginal) return;
      if (ev.target && ev.target.closest && ev.target.closest("#tovi-lang-dd")) return;
      scheduleScan(320);
    }, { passive: true });
  }
  function init() {
    mountTopbarLanguagePicker();
    updateControlsUi();
    startObserver();
    if (curLang !== "zh-CN" && !showOriginal) {
      scheduleScan(200);
      setTimeout(() => scheduleScan(200), 1100);
    }
  }
  window.ToviI18n = {
    LANGS,
    getLang: () => curLang,
    setLang,
    toggleOriginal,
    isShowingOriginal: () => showOriginal,
    t,
    refresh: () => scheduleScan(120)
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
