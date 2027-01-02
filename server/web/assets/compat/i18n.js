(function() {
  "use strict";
  const LS_LANG = "tovi_lang_v6";
  const LS_MANUAL = "tovi_lang_manual_v6";
  const LS_LANG_OLD = "tovi_lang_v5";
  const LS_SHOW_ORIG = "tovi_lang_show_orig_v5";
  const LS_TR_CACHE = "tovi_i18n_tr_cache_v60";
  const LANGS = [
    {
      code: "zh-CN",
      label: "\u7B80\u4F53\u4E2D\u6587",
      short: "\u7B80\u4E2D",
      group: "core",
      badge: "CN"
    },
    {
      code: "zh-HK",
      label: "\u7E41\u9AD4\u4E2D\u6587\uFF08\u9999\u6E2F\uFF09",
      short: "\u7E41\u6E2F",
      group: "core",
      badge: "HK"
    },
    {
      code: "zh-TW",
      label: "\u7E41\u9AD4\u4E2D\u6587\uFF08\u53F0\u7063\uFF09",
      short: "\u7E41\u53F0",
      group: "core",
      badge: "TW"
    },
    {
      code: "en",
      label: "English",
      short: "EN",
      group: "core",
      badge: "EN"
    },
    {
      code: "ja",
      label: "\u65E5\u672C\u8A9E",
      short: "\u65E5\u672C\u8A9E",
      group: "core",
      badge: "JA"
    },
    {
      code: "ko",
      label: "\uD55C\uAD6D\uC5B4",
      short: "\uD55C\uAD6D\uC5B4",
      group: "core",
      badge: "KO"
    },
    {
      code: "es",
      label: "Espa\xF1ol",
      short: "ES",
      group: "ext",
      badge: "ES"
    },
    {
      code: "fr",
      label: "Fran\xE7ais",
      short: "FR",
      group: "ext",
      badge: "FR"
    },
    {
      code: "de",
      label: "Deutsch",
      short: "DE",
      group: "ext",
      badge: "DE"
    },
    {
      code: "ru",
      label: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439",
      short: "RU",
      group: "ext",
      badge: "RU"
    },
    {
      code: "th",
      label: "\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22",
      short: "TH",
      group: "ext",
      badge: "TH"
    },
    {
      code: "vi",
      label: "Ti\u1EBFng Vi\u1EC7t",
      short: "VI",
      group: "ext",
      badge: "VI"
    }
  ];
  const DICT = {
    "zh-HK": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u5E94\u7528\u4E0E\u4E3B\u9898\u5546\u5E97": "Tovi Play \xB7 \u667A\u80FD\u624B\u9336\u61C9\u7528\u8207\u4E3B\u984C\u5546\u5E97",
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 \u667A\u80FD\u624B\u9336\u4E3B\u984C\u8207 RPK \u61C9\u7528\u5546\u5E97",
      "Tovi Play \u5B89\u5168\u7BA1\u7406\u540E\u53F0": "Tovi Play \u5B89\u5168\u7BA1\u7406\u5F8C\u53F0",
      "\u53D1\u73B0": "\u63A2\u7D22",
      "\u5E94\u7528": "\u61C9\u7528",
      "\u4E3B\u9898": "\u4E3B\u984C",
      "\u6392\u884C\u699C": "\u6392\u884C\u699C",
      "\u6392\u884C": "\u6392\u884C",
      "\u521B\u4F5C\u4E2D\u5FC3": "\u5275\u4F5C\u4E2D\u5FC3",
      "\u521B\u4F5C": "\u5275\u4F5C",
      "\u641C\u7D22\u5E94\u7528\u3001\u4E3B\u9898\u3001\u4F5C\u8005\u2026": "\u641C\u5C0B\u61C9\u7528\u3001\u4E3B\u984C\u3001\u4F5C\u8005\u2026",
      "\u663E\u793A\u539F\u6587": "\u986F\u793A\u539F\u6587",
      "\u6062\u590D\u8BD1\u6587": "\u6062\u5FA9\u8B6F\u6587",
      "\u6B63\u5728\u7FFB\u8BD1...": "\u6B63\u5728\u8F49\u63DB...",
      "\u8BBE\u7F6E": "\u8A2D\u5B9A",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\u500B\u4EBA\u4E2D\u5FC3",
      "\u52A0\u624B\u8868": "\u7D81\u5B9A\u624B\u9336"
    },
    "zh-TW": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u5E94\u7528\u4E0E\u4E3B\u9898\u5546\u5E97": "Tovi Play \xB7 \u667A\u6167\u624B\u9336\u61C9\u7528\u8207\u4E3B\u984C\u5546\u5E97",
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 \u667A\u6167\u624B\u9336\u4E3B\u984C\u8207 RPK \u61C9\u7528\u5546\u5E97",
      "Tovi Play \u5B89\u5168\u7BA1\u7406\u540E\u53F0": "Tovi Play \u5B89\u5168\u7BA1\u7406\u5F8C\u53F0",
      "\u53D1\u73B0": "\u63A2\u7D22",
      "\u5E94\u7528": "\u61C9\u7528",
      "\u4E3B\u9898": "\u4E3B\u984C",
      "\u6392\u884C\u699C": "\u6392\u884C\u699C",
      "\u6392\u884C": "\u6392\u884C",
      "\u521B\u4F5C\u4E2D\u5FC3": "\u5275\u4F5C\u4E2D\u5FC3",
      "\u521B\u4F5C": "\u5275\u4F5C",
      "\u641C\u7D22\u5E94\u7528\u3001\u4E3B\u9898\u3001\u4F5C\u8005\u2026": "\u641C\u5C0B\u61C9\u7528\u3001\u4E3B\u984C\u3001\u4F5C\u8005\u2026",
      "\u663E\u793A\u539F\u6587": "\u986F\u793A\u539F\u6587",
      "\u6062\u590D\u8BD1\u6587": "\u6062\u5FA9\u8B6F\u6587",
      "\u6B63\u5728\u7FFB\u8BD1...": "\u6B63\u5728\u8F49\u63DB...",
      "\u8BBE\u7F6E": "\u8A2D\u5B9A",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\u500B\u4EBA\u4E2D\u5FC3",
      "\u52A0\u624B\u8868": "\u7D81\u5B9A\u624B\u9336"
    },
    "en": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u5E94\u7528\u4E0E\u4E3B\u9898\u5546\u5E97": "Tovi Play \xB7 Smartwatch App & Theme Store",
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 Smartwatch Theme & RPK App Store",
      "Tovi Play \u5B89\u5168\u7BA1\u7406\u540E\u53F0": "Tovi Play Security Admin Portal",
      "\u53D1\u73B0": "Discover",
      "\u5E94\u7528": "Apps",
      "\u4E3B\u9898": "Themes",
      "\u6392\u884C\u699C": "Top Charts",
      "\u6392\u884C": "Charts",
      "\u521B\u4F5C\u4E2D\u5FC3": "Play Console",
      "\u521B\u4F5C": "Console",
      "\u641C\u7D22\u5E94\u7528\u3001\u4E3B\u9898\u3001\u4F5C\u8005\u2026": "Search apps, themes, creators\u2026",
      "\u7ED1\u5B9A\u624B\u8868 / \u6388\u6743\u767B\u5F55": "Sign In / Bind Watch",
      "\u7ED1\u5B9A / \u767B\u5F55\u624B\u8868": "Sign In / Bind Watch",
      "\u624B\u8868\u4EE4\u724C": "Watch Token",
      "\u8D26\u53F7\u5BC6\u7801": "Password",
      "\u626B\u7801\u7ED1\u5B9A": "QR Code",
      "\u663E\u793A\u539F\u6587": "Original",
      "\u6062\u590D\u8BD1\u6587": "Translated",
      "\u6B63\u5728\u7FFB\u8BD1...": "Translating...",
      "\u8BBE\u7F6E": "Settings",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "Profile",
      "\u52A0\u624B\u8868": "Add Watch",
      "\u5927\u5385": "Store",
      "\u70ED\u5EA6\u699C": "Rankings",
      "\u521B\u4F5C\u5DE5\u574A": "Studio",
      "\u6E32\u67D3\u8C03\u8BD5": "Sandbox",
      "\u4E0A\u4F20\u6821\u9A8C": "Publish",
      "\u6570\u636E\u9762\u677F": "Analytics",
      "\u6D88\u606F": "Inbox",
      "\u8BA4\u8BC1\u7533\u8BF7": "Verify",
      "\u5B89\u5168\u8FD0\u8425\u603B\u89C8": "Security Overview",
      "\u4F5C\u54C1\u6CBB\u7406": "Works Moderation",
      "\u5168\u670D\u7FFB\u8BD1": "Global i18n",
      "\u5173\u95ED": "Close",
      "\u53D6\u6D88": "Cancel",
      "\u786E\u8BA4": "Confirm",
      "\u63D0\u4EA4": "Submit",
      "\u5237\u65B0\u6570\u636E": "Refresh"
    },
    "ja": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u5E94\u7528\u4E0E\u4E3B\u9898\u5546\u5E97": "Tovi Play \xB7 \u30B9\u30DE\u30FC\u30C8\u30A6\u30A9\u30C3\u30C1 \u30A2\u30D7\u30EA\uFF06\u30C6\u30FC\u30DE\u30B9\u30C8\u30A2",
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 \u30B9\u30DE\u30FC\u30C8\u30A6\u30A9\u30C3\u30C1 \u30C6\u30FC\u30DE\uFF06RPK\u30B9\u30C8\u30A2",
      "Tovi Play \u5B89\u5168\u7BA1\u7406\u540E\u53F0": "Tovi Play \u30BB\u30AD\u30E5\u30EA\u30C6\u30A3\u7BA1\u7406\u30B3\u30F3\u30BD\u30FC\u30EB",
      "\u53D1\u73B0": "\u898B\u3064\u3051\u308B",
      "\u5E94\u7528": "\u30A2\u30D7\u30EA",
      "\u4E3B\u9898": "\u30C6\u30FC\u30DE",
      "\u6392\u884C\u699C": "\u30E9\u30F3\u30AD\u30F3\u30B0",
      "\u6392\u884C": "\u9806\u4F4D",
      "\u521B\u4F5C\u4E2D\u5FC3": "\u30B3\u30F3\u30BD\u30FC\u30EB",
      "\u521B\u4F5C": "\u5236\u4F5C",
      "\u641C\u7D22\u5E94\u7528\u3001\u4E3B\u9898\u3001\u4F5C\u8005\u2026": "\u30A2\u30D7\u30EA\u30FB\u30C6\u30FC\u30DE\u30FB\u4F5C\u8005\u3092\u691C\u7D22\u2026",
      "\u663E\u793A\u539F\u6587": "\u539F\u6587\u8868\u793A",
      "\u6062\u590D\u8BD1\u6587": "\u7FFB\u8A33\u8868\u793A",
      "\u6B63\u5728\u7FFB\u8BD1...": "\u7FFB\u8A33\u4E2D...",
      "\u8BBE\u7F6E": "\u8A2D\u5B9A",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\u30DE\u30A4\u30DA\u30FC\u30B8",
      "\u52A0\u624B\u8868": "\u7AEF\u672B\u8FFD\u52A0",
      "\u5168\u670D\u7FFB\u8BD1": "\u591A\u8A00\u8A9E\u7FFB\u8A33",
      "\u5173\u95ED": "\u9589\u3058\u308B",
      "\u53D6\u6D88": "\u30AD\u30E3\u30F3\u30BB\u30EB",
      "\u786E\u8BA4": "\u78BA\u8A8D",
      "\u63D0\u4EA4": "\u9001\u4FE1",
      "\u5237\u65B0\u6570\u636E": "\u66F4\u65B0"
    },
    "ko": {
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u5E94\u7528\u4E0E\u4E3B\u9898\u5546\u5E97": "Tovi Play \xB7 \uC2A4\uB9C8\uD2B8\uC6CC\uCE58 \uC571 & \uD14C\uB9C8 \uC2A4\uD1A0\uC5B4",
      "Tovi Play \xB7 \u667A\u80FD\u624B\u8868\u4E3B\u9898\u4E0E RPK \u5E94\u7528\u5546\u5E97": "Tovi Play \xB7 \uC2A4\uB9C8\uD2B8\uC6CC\uCE58 \uD14C\uB9C8 & RPK \uC2A4\uD1A0\uC5B4",
      "Tovi Play \u5B89\u5168\u7BA1\u7406\u540E\u53F0": "Tovi Play \uBCF4\uC548 \uAD00\uB9AC\uC790 \uD3EC\uD138",
      "\u53D1\u73B0": "\uD0D0\uC0C9",
      "\u5E94\u7528": "\uC571",
      "\u4E3B\u9898": "\uD14C\uB9C8",
      "\u6392\u884C\u699C": "\uC778\uAE30 \uCC28\uD2B8",
      "\u6392\u884C": "\uCC28\uD2B8",
      "\u521B\u4F5C\u4E2D\u5FC3": "\uCF58\uC194",
      "\u521B\u4F5C": "\uC2A4\uD29C\uB514\uC624",
      "\u641C\u7D22\u5E94\u7528\u3001\u4E3B\u9898\u3001\u4F5C\u8005\u2026": "\uC571, \uD14C\uB9C8, \uD06C\uB9AC\uC5D0\uC774\uD130 \uAC80\uC0C9\u2026",
      "\u663E\u793A\u539F\u6587": "\uC6D0\uBB38 \uBCF4\uAE30",
      "\u6062\u590D\u8BD1\u6587": "\uBC88\uC5ED \uBCF4\uAE30",
      "\u6B63\u5728\u7FFB\u8BD1...": "\uBC88\uC5ED \uC911...",
      "\u8BBE\u7F6E": "\uC124\uC815",
      "\u4E2A\u4EBA\u4E2D\u5FC3": "\uB0B4 \uD504\uB85C\uD544",
      "\u52A0\u624B\u8868": "\uC6CC\uCE58 \uCD94\uAC00",
      "\u5168\u670D\u7FFB\u8BD1": "\uC804\uCCB4 \uBC88\uC5ED",
      "\u5173\u95ED": "\uB2EB\uAE30",
      "\u53D6\u6D88": "\uCDE8\uC18C",
      "\u786E\u8BA4": "\uD655\uC778",
      "\u63D0\u4EA4": "\uC81C\uCD9C",
      "\u5237\u65B0\u6570\u636E": "\uC0C8\uB85C\uACE0\uCE68"
    }
  };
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
  const SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "SVG", "NOSCRIPT", "CANVAS"]);
  const AUTHOR_CLASS_RE = /\b(author-name|v2-author-name|cmt-author|pub-author|work-author-raw|adm-raw-val)\b/;
  const ATTR_LIST = ["label", "placeholder", "title", "aria-label", "helper", "data-tip", "alt"];
  const MAX_LOCAL_CACHE = 2400;
  let curLang = "zh-CN";
  let isManualLang = false;
  let showOriginal = false;
  let trCache = {};
  let serverPacks = {};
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
  function safeLsGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (_) {
      return null;
    }
  }
  function safeLsSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (_) {
    }
  }
  function normalizeLangCode(raw) {
    const s = String(raw || "").trim().toLowerCase().replace(/_/g, "-");
    if (!s) return "";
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
    } catch (_) {
    }
    return "";
  }
  function detectSystemLang() {
    const urlLang = extractUrlLangParam();
    if (urlLang) return urlLang;
    const prefs = Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language || navigator.userLanguage || "zh-CN"];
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
      try {
        localStorage.removeItem("tovi_i18n_tr_cache_v54");
      } catch (_) {
      }
    } catch (_) {
    }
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
  function shouldSkipTokenText(s) {
    const t2 = String(s || "").trim();
    if (!t2 || !hasCjk(t2)) return true;
    if (t2.length > 1600) return true;
    return false;
  }
  function lookupLineSync(line, lang) {
    const t2 = String(line || "").trim();
    if (!t2 || lang === "zh-CN") return line;
    const sp = serverPacks[lang];
    if (sp && sp[t2]) return line.replace(t2, sp[t2]);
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
      if (shouldSkipTokenText(trm)) return ln;
      const hit = lookupLineSync(ln, lang);
      if (hit !== null) return hit;
      if (allowQueue) {
        const fk = cacheKey(lang, trm);
        const fi = failCounts[fk];
        const okRetry = !fi || fi.cnt < 3 || Date.now() - fi.ts > 12e3;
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
      if (tr !== el.getAttribute(attr)) el.setAttribute(attr, tr);
      el[kApp] = tr;
    }
    if (el.tagName === "INPUT" && (el.type === "button" || el.type === "submit") && el.value) {
      const curV = el.value;
      if (el._toviO_val === void 0) el._toviO_val = curV;
      else if (curV !== el._toviO_val && curV !== el._toviA_val) {
        el._toviO_val = curV;
        el._toviA_val = void 0;
      }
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
              if (restoreAll && (SKIP_TAGS.has(node2.tagName) || node2.id === "tovi-lang-dd" || node2.id === "tovi-lang-gate-dd" || node2.id === "sb-log-box" || node2.id === "adm-i18n-ovr-table")) {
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
      if (busy) origBtn.textContent = t("\u6B63\u5728\u7FFB\u8BD1...");
      else origBtn.textContent = showOriginal ? t("\u6062\u590D\u8BD1\u6587") : t("\u663E\u793A\u539F\u6587");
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
    } catch (_) {
    }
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
          if (batch.length >= 32 || batch.length >= 8 && charSum + s.length > 1800) break;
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
            const map = data && data.ok && data.translations ? data.translations : {};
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
    document.querySelectorAll(".tovi-lang-cur-flag").forEach((el) => {
      el.innerHTML = getFlagSvg(cur.code);
    });
    document.querySelectorAll(".tovi-lang-cur-short").forEach((el) => {
      el.textContent = cur.short;
    });
    document.querySelectorAll(".tovi-lang-orig-btn").forEach((origBtn) => {
      if (curLang === "zh-CN") {
        origBtn.style.display = "none";
      } else {
        origBtn.style.display = "";
        origBtn.textContent = showOriginal ? t("\u6062\u590D\u8BD1\u6587") : t("\u663E\u793A\u539F\u6587");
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
    } catch (_) {
    }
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
    } catch (_) {
    }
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
      <button type="button" class="tovi-lang-orig-btn" style="${curLang === "zh-CN" ? "display:none;" : ""}height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--border,rgba(128,128,128,.28));background:var(--bg-subtle,rgba(128,128,128,.08));color:var(--ink-primary,inherit);font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;" title="\u5207\u6362\u539F\u6587 / \u8BD1\u6587">${showOriginal ? "\u6062\u590D\u8BD1\u6587" : "\u663E\u793A\u539F\u6587"}</button>
      <button type="button" class="tovi-lang-trigger-btn ${btnClass || ""}" title="Language / \u5207\u6362\u5168\u670D\u8BED\u8A00 (12)" aria-label="Language" aria-haspopup="menu" aria-expanded="false" style="display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 10px;border-radius:999px;border:1px solid var(--border,rgba(128,128,128,.24));background:var(--bg-surface,transparent);color:var(--ink-primary,inherit);font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;">
        <span class="tovi-lang-cur-flag" style="display:inline-flex;align-items:center;">${getFlagSvg(cur.code)}</span>
        <span class="tovi-lang-cur-short">${cur.short}</span>
      </button>
      <div class="tovi-lang-popmenu" role="menu" style="display:none;position:absolute;top:calc(100% + 8px);right:0;min-width:206px;max-height:72vh;overflow-y:auto;padding:6px;border-radius:14px;background:var(--bg-surface,#ffffff);color:var(--ink-primary,#111827);border:1px solid var(--border,rgba(0,0,0,.1));box-shadow:0 14px 36px rgba(0,0,0,.18);z-index:9500;flex-direction:column;gap:2px;">
        <button type="button" role="menuitem" class="tovi-lang-auto-opt ${!isManualLang ? "active" : ""}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:9px;background:${!isManualLang ? "var(--bg-subtle,rgba(16,185,129,.12))" : "transparent"};color:var(--ink-primary,inherit);font-size:12px;font-weight:700;cursor:pointer;text-align:left;white-space:nowrap;">
          <span style="display:inline-flex;align-items:center;gap:8px;">${getFlagSvg(detectSystemLang())}<span>\u8DDF\u968F\u7CFB\u7EDF\u8BED\u8A00</span></span>
          <span style="font-size:10px;opacity:.6;font-weight:700;">AUTO</span>
        </button>
        <div style="height:1px;margin:4px 6px;background:var(--border,rgba(128,128,128,.18));"></div>
        <div style="padding:4px 8px 3px;font-size:10.5px;font-weight:700;opacity:.55;letter-spacing:.04em;">CORE \xB7 \u6838\u5FC3\u8BED\u79CD</div>
        ${coreLangs.map(optHtml).join("")}
        <div style="height:1px;margin:4px 6px;background:var(--border,rgba(128,128,128,.18));"></div>
        <div style="padding:3px 8px;font-size:10.5px;font-weight:700;opacity:.55;letter-spacing:.04em;">GLOBAL \xB7 \u56FD\u9645\u6269\u5C55</div>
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
      document.querySelectorAll(".tovi-lang-popmenu").forEach((m) => {
        m.style.display = "none";
      });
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
    const v2Actions = document.querySelector(".v2-top-actions");
    if (v2Actions && !document.getElementById("tovi-lang-dd")) {
      const w = buildPopoverWidget("tovi-lang-dd", "v2-icon-btn");
      const bell = document.getElementById("v2-btn-bell");
      if (bell && bell.parentElement === v2Actions) v2Actions.insertBefore(w, bell);
      else v2Actions.appendChild(w);
    }
    const v1Actions = document.querySelector(".topbar-actions");
    if (v1Actions && !document.getElementById("tovi-lang-dd")) {
      const w = buildPopoverWidget("tovi-lang-dd", "");
      const themeBtn = document.getElementById("theme-toggle-btn");
      if (themeBtn && themeBtn.parentElement === v1Actions) v1Actions.insertBefore(w, themeBtn);
      else v1Actions.appendChild(w);
    }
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
