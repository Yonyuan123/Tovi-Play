// Tovi Play Full-Site 100% 5-Language Localization Engine (v5.0.4 — Zero-Freeze Architecture)
// - O(1) TreeWalker FILTER_REJECT skips hidden views/dialogs (ZERO getBoundingClientRect layout thrashing!)
// - Debounced childList-only MutationObserver with takeRecords() guard (ZERO feedback loops!)
// - Translates 100% of visible UI, work titles/descriptions, comments, author names, and legal agreements.
(function () {
  const LS_LANG = "tovi_lang_v5";
  const LS_SHOW_ORIG = "tovi_lang_show_orig_v5";
  const LS_TR_CACHE = "tovi_i18n_tr_cache_v54";

  const LANGS = [
    {
      code: "zh-CN",
      label: "简体中文",
      short: "简中",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#DE2910"/><polygon fill="#FFDE00" points="4.5,2.4 5.2,4.5 7.4,4.5 5.6,5.8 6.3,7.9 4.5,6.6 2.7,7.9 3.4,5.8 1.6,4.5 3.8,4.5"/><circle cx="9.2" cy="2.6" r="0.7" fill="#FFDE00"/><circle cx="10.4" cy="4.2" r="0.7" fill="#FFDE00"/><circle cx="10.4" cy="6.4" r="0.7" fill="#FFDE00"/><circle cx="9.2" cy="8.0" r="0.7" fill="#FFDE00"/></svg>`
    },
    {
      code: "zh-HK",
      label: "繁體中文",
      short: "繁中",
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
      label: "日本語",
      short: "日本語",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="0.6"/><circle cx="12" cy="8" r="4.3" fill="#BC002D"/></svg>`
    },
    {
      code: "ko",
      label: "한국어",
      short: "한국어",
      flagSvg: `<svg viewBox="0 0 24 16" width="20" height="14" class="tovi-flag-svg"><rect width="24" height="16" rx="2" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="0.6"/><path d="M12,4.2 A3.8,3.8 0 0,1 12,11.8 A1.9,1.9 0 0,1 12,8 A1.9,1.9 0 0,0 12,4.2 Z" fill="#CD2E3A"/><path d="M12,11.8 A3.8,3.8 0 0,1 12,4.2 A1.9,1.9 0 0,1 12,8 A1.9,1.9 0 0,0 12,11.8 Z" fill="#0047A0"/><g stroke="#111827" stroke-width="0.9"><line x1="4" y1="3.4" x2="6.6" y2="5.4"/><line x1="3.2" y1="4.6" x2="5.8" y2="6.6"/><line x1="17.4" y1="5.4" x2="20" y2="3.4"/><line x1="18.2" y1="6.6" x2="20.8" y2="4.6"/><line x1="3.2" y1="11.4" x2="5.8" y2="9.4"/><line x1="4" y1="12.6" x2="6.6" y2="10.6"/><line x1="17.4" y1="10.6" x2="20" y2="12.6"/><line x1="18.2" y1="9.4" x2="20.8" y2="11.4"/></g></svg>`
    }
  ];

  const DICT = {
    "zh-HK": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · 智慧手錶應用與主題商店",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · 智慧手錶主題與 RPK 應用商店",
      "发现": "探索",
      "应用": "應用",
      "主题": "主題",
      "排行榜": "排行榜",
      "排行": "排行",
      "创作中心": "創作中心",
      "创作": "創作",
      "搜索应用、主题、作者…": "搜尋應用、主題、作者…",
      "绑定手表 / 授权登录": "綁定手錶 / 授權登入",
      "绑定 / 登录手表": "綁定 / 登入手錶",
      "手表令牌": "手錶令牌",
      "账号密码": "帳號密碼",
      "扫码绑定": "掃碼綁定",
      "8 位手表令牌": "8 位手錶令牌",
      "向手表发送登录确认": "向手錶傳送登入確認",
      "登录账号 / 已验证邮箱 / 手表令牌": "登入帳號 / 已驗證信箱 / 手錶令牌",
      "登录密码": "登入密碼",
      "密码登录": "密碼登入",
      "开启摄像头扫码": "開啟相機掃碼",
      "系统相机拍照扫码": "系統相機拍照掃碼",
      "从相册选择二维码图片识别": "從相簿選擇 QR Code 圖片辨識",
      "连接手表，开启完整 Tovi Play 体验": "連接手錶，開啟完整 Tovi Play 體驗",
      "扫码、令牌授权或密码登录即可一键推送 RPK 应用、表盘字体与云端作品。": "掃碼、令牌授權或密碼登入即可一鍵推送 RPK 應用、錶盤字體與雲端作品。",
      "未登录访客": "未登入訪客",
      "绑定手表解锁推送与创作": "綁定手錶解鎖推送與創作",
      "编辑精选 · 热门快应用": "編輯精選 · 熱門快應用",
      "视觉美学 · 精选表盘与字体": "視覺美學 · 精選錶盤與字體",
      "创作者工作台与手表闪传": "創作者工作台與手錶閃傳",
      "实时热门榜单": "即時熱門榜單",
      "全站高口碑与下载飙升作品": "全站高口碑與下載飆升作品",
      "完整榜单": "完整榜單",
      "更多": "更多",
      "查看": "查看",
      "浏览": "瀏覽",
      "进入": "進入",
      "开放平台": "開放平台",
      "主题 · 快应用": "主題 · 快應用",
      "大厅": "大廳",
      "热度榜": "熱度榜",
      "创作工坊": "創作工坊",
      "渲染调试": "渲染除錯",
      "上传校验": "上傳校驗",
      "数据面板": "數據面板",
      "消息": "訊息",
      "认证申请": "認證申請",
      "个人中心": "個人中心",
      "设置": "設定",
      "加手表": "綁定手錶",
      "显示原文": "顯示原文",
      "恢复译文": "恢復譯文",
      "正在翻译...": "正在轉換..."
    },
    "en": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · Smartwatch App & Theme Store",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · Smartwatch Theme & RPK App Store",
      "发现": "Discover",
      "应用": "Apps",
      "主题": "Themes",
      "排行榜": "Top Charts",
      "排行": "Charts",
      "创作中心": "Play Console",
      "创作": "Console",
      "搜索应用、主题、作者…": "Search apps, themes, creators…",
      "绑定手表 / 授权登录": "Sign In / Bind Watch",
      "绑定 / 登录手表": "Sign In / Bind Watch",
      "手表令牌": "Watch Token",
      "账号密码": "Password",
      "扫码绑定": "QR Code",
      "8 位手表令牌": "8-Character Watch Token",
      "例如：ABCD-1234": "e.g. ABCD-1234",
      "输入手表端「我的 → 绑定网页」显示的 8 位识别令牌，并在手表屏幕上点击「同意登录」。": "Enter the 8-character token shown under Me → Bind Web on your watch, then tap Approve on the watch.",
      "向手表发送登录确认": "Send Login Request to Watch",
      "已发送授权请求，请确保手表已打开 Tovi Play 并点击「确认授权登录」…": "Approval request sent. Open Tovi Play on your watch and tap Approve…",
      "登录账号 / 已验证邮箱 / 手表令牌": "Username / Verified Email / Watch Token",
      "输入账号或绑定邮箱": "Enter username, email, or watch token",
      "登录密码": "Password",
      "输入密码": "Enter password",
      "密码登录": "Sign In with Password",
      "扫描手表屏幕上的 1 分钟动态绑定二维码。点击下方按钮将立即向浏览器申请摄像头权限，如内置浏览器限制网页摄像头，可使用「系统相机拍照扫码」。": "Scan the 1-minute dynamic QR code on your watch. Tap below to request camera access, or use System Camera if restricted.",
      "开启摄像头扫码": "Scan with Camera",
      "系统相机拍照扫码": "Take Photo to Scan",
      "从相册选择二维码图片识别": "Choose QR Image from Gallery",
      "登录或绑定即表示您已阅读并同意": "By signing in or binding, you agree to the",
      "《用户服务协议》": "Terms of Service",
      "与": "and",
      "《个人信息与未成年人隐私保护政策》": "Privacy & Minor Protection Policy",
      "验证并登录": "Verify & Sign In",
      "连接手表，开启完整 Tovi Play 体验": "Connect Your Watch for the Full Tovi Play Experience",
      "扫码、令牌授权或密码登录即可一键推送 RPK 应用、表盘字体与云端作品。": "Sign in via QR code, watch token, or password to push RPK apps, watch faces, fonts, and cloud builds in one tap.",
      "未登录访客": "Guest Visitor",
      "绑定手表解锁推送与创作": "Bind a watch to push apps & publish",
      "编辑精选 · 热门快应用": "EDITORS' CHOICE · TOP QUICKAPPS",
      "探索手表 RPK 生态": "Explore Watch RPK Ecosystem",
      "轻量化高口碑快应用，支持一键推送手表与历史版本回溯。": "Lightweight, community-rated QuickApps with one-tap watch push and version rollback.",
      "视觉美学 · 精选表盘与字体": "VISUAL CRAFT · WATCH FACES & FONTS",
      "定制你的专属腕间风格": "Customize Your Wrist Style",
      "表盘、图标、7000+ 字全局字体、头像框与壁纸一站装齐。": "Watch faces, icons, global fonts, avatar frames, and wallpapers in one place.",
      "创作者工作台与手表闪传": "Creator Studio & Watch Drop",
      "发布 RPK 与主题资源、追踪实机兼容矩阵与转化漏斗，并接收手表 30 分钟加密临时闪传文件。": "Publish RPK apps & themes, track real-device compatibility, and receive 30-min ephemeral watch file drops.",
      "开放平台": "Open Platform",
      "发布 · 数据 · DIY · 闪传": "Publish · Analytics · DIY · Drop",
      "实时热门榜单": "Top Charts",
      "全站高口碑与下载飙升作品": "Highest-rated and trending community releases",
      "完整榜单": "Full Charts",
      "热门 RPK 快应用": "Trending RPK Apps",
      "最受手表用户欢迎的精选快应用": "Most popular smartwatch QuickApps",
      "最新上架快应用": "New & Updated Apps",
      "刚刚通过安全校验的新鲜作品": "Freshly verified community releases",
      "热门个性主题": "Popular Watch Themes",
      "高颜值表盘、全局字体与精选壁纸": "Watch faces, global fonts, icon packs & wallpapers",
      "编辑推荐": "Editors' Pick",
      "更多": "More",
      "查看": "View",
      "浏览": "Explore",
      "进入": "Open",
      "一键切回经典旧版 (v1)": "Switch to Classic UI (v1)",
      "切回经典旧版 (v1)": "Switch to Classic UI (v1)",
      "GitHub 开源仓库（GNU AGPL-3.0）": "GitHub Open-Source Repo (GNU AGPL-3.0)",
      "机型兼容与使用指南": "Device Compatibility & Guide",
      "用户协议、隐私政策与分发办法": "Terms, Privacy & Legal Center",
      "关于 Tovi Play、手表客户端下载与交流群": "About Tovi Play, Watch RPK & Community",
      "自愿赞赏支持 Tovi Play 服务器运维": "Support Tovi Play Server Hosting",
      "下载最新手表客户端 (.rpk)": "Download Latest Watch Client (.rpk)",
      "访问 GitHub 仓库": "View on GitHub",
      "主题 · 快应用": "Themes · QuickApps",
      "大厅": "Store",
      "热度榜": "Rankings",
      "创作工坊": "Studio",
      "渲染调试": "Sandbox",
      "上传校验": "Publish",
      "数据面板": "Analytics",
      "消息": "Inbox",
      "认证申请": "Verify",
      "个人中心": "Profile",
      "设置": "Settings",
      "加手表": "Add Watch",
      "创作者面板": "Creator Dashboard",
      "个性主题大厅": "Watch Theme Store",
      "RPK 快应用商店": "RPK QuickApp Store",
      "进入创作工坊": "Open Studio",
      "上传作品": "Publish Work",
      "显示原文": "Original",
      "恢复译文": "Translated",
      "近 7 天": "Last 7 Days",
      "近 30 天": "Last 30 Days",
      "刷新数据": "Refresh",
      "查看详情": "Details",
      "关闭": "Close",
      "取消": "Cancel",
      "确认": "Confirm",
      "提交": "Submit",
      "正在翻译...": "Translating..."
    },
    "ja": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · スマートウォッチ アプリ＆テーマストア",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · スマートウォッチ テーマ＆RPKアプリストア",
      "发现": "見つける",
      "应用": "アプリ",
      "主题": "テーマ",
      "排行榜": "ランキング",
      "排行": "順位",
      "创作中心": "コンソール",
      "创作": "制作",
      "搜索应用、主题、作者…": "アプリ・テーマ・作者を検索…",
      "绑定手表 / 授权登录": "ログイン / ウォッチ連携",
      "绑定 / 登录手表": "ログイン / ウォッチ連携",
      "手表令牌": "トークン",
      "账号密码": "パスワード",
      "扫码绑定": "QRコード",
      "密码登录": "パスワードでログイン",
      "向手表发送登录确认": "ウォッチに認証を送信",
      "连接手表，开启完整 Tovi Play 体验": "ウォッチを連携して Tovi Play をフル活用",
      "实时热门榜单": "人気ランキング",
      "更多": "もっと見る",
      "主题 · 快应用": "テーマ・アプリ",
      "大厅": "ストア",
      "热度榜": "ランキング",
      "创作工坊": "制作工房",
      "渲染调试": "デバッグ",
      "上传校验": "公開・検証",
      "数据面板": "データ分析",
      "消息": "通知",
      "认证申请": "認証申請",
      "个人中心": "マイページ",
      "设置": "設定",
      "加手表": "端末追加",
      "创作者面板": "クリエイター分析",
      "显示原文": "原文表示",
      "恢复译文": "翻訳表示",
      "查看详情": "詳細を見る",
      "关闭": "閉じる",
      "取消": "キャンセル",
      "正在翻译...": "翻訳中..."
    },
    "ko": {
      "Tovi Play · 智能手表应用与主题商店": "Tovi Play · 스마트워치 앱 & 테마 스토어",
      "Tovi Play · 智能手表主题与 RPK 应用商店": "Tovi Play · 스마트워치 테마 & RPK 앱 스토어",
      "发现": "탐색",
      "应用": "앱",
      "主题": "테마",
      "排行榜": "인기 차트",
      "排行": "차트",
      "创作中心": "콘솔",
      "创作": "스튜디오",
      "搜索应用、主题、作者…": "앱, 테마, 크리에이터 검색…",
      "绑定手表 / 授权登录": "로그인 / 워치 연결",
      "绑定 / 登录手表": "로그인 / 워치 연결",
      "手表令牌": "워치 토큰",
      "账号密码": "비밀번호",
      "扫码绑定": "QR 코드",
      "密码登录": "비밀번호로 로그인",
      "向手表发送登录确认": "워치로 로그인 요청 보내기",
      "连接手表，开启完整 Tovi Play 体验": "워치를 연결하고 Tovi Play의 모든 기능을 이용하세요",
      "实时热门榜单": "실시간 인기 차트",
      "更多": "더보기",
      "主题 · 快应用": "테마 · 퀵앱",
      "大厅": "스토어",
      "热度榜": "인기 순위",
      "创作工坊": "제작 스튜디오",
      "渲染调试": "디버거",
      "上传校验": "게시 · 검증",
      "数据面板": "데이터 분석",
      "消息": "알림",
      "认证申请": "인증 신청",
      "个人中心": "내 프로필",
      "设置": "설정",
      "加手表": "워치 추가",
      "创作者面板": "크리에이터 대시보드",
      "显示原文": "원문 보기",
      "恢复译文": "번역 보기",
      "查看详情": "자세히 보기",
      "关闭": "닫기",
      "取消": "취소",
      "正在翻译...": "번역 중..."
    }
  };

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "SVG", "NOSCRIPT", "CANVAS"]);

  let curLang = "zh-CN";
  let showOriginal = false;
  let trCache = {};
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
    // Non-CJK international browsers default cleanly to English
    return "en";
  }

  try {
    const qsLang = new URLSearchParams(window.location.search).get("lang");
    let saved = localStorage.getItem(LS_LANG);
    if (saved === "zh-TW") {
      saved = "zh-HK";
      localStorage.setItem(LS_LANG, "zh-HK");
    }
    if (qsLang) {
      curLang = detectSystemLang();
    } else if (saved && LANGS.some((l) => l.code === saved)) {
      curLang = saved;
    } else {
      curLang = detectSystemLang();
    }
    showOriginal = localStorage.getItem(LS_SHOW_ORIG) === "1";
    const rawCache = localStorage.getItem(LS_TR_CACHE);
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      if (parsed && typeof parsed === "object") trCache = parsed;
    }
  } catch (_) {}

  function saveCacheDebounced() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const keys = Object.keys(trCache);
        if (keys.length > 4000) {
          for (let i = 0; i < 800; i++) delete trCache[keys[i]];
        }
        localStorage.setItem(LS_TR_CACHE, JSON.stringify(trCache));
      } catch (_) {}
    }, 600);
  }

  function cacheKey(lang, src) {
    return lang + "\u0001" + src;
  }

  function hasCjk(s) {
    return /[\u4e00-\u9fff]/.test(s);
  }

  function lookupLineSync(line, lang) {
    const t = String(line || "").trim();
    if (!t || lang === "zh-CN") return line;
    const dict = DICT[lang];
    if (dict && dict[t]) return line.replace(t, dict[t]);
    const ck = cacheKey(lang, t);
    if (trCache[ck]) return line.replace(t, trCache[ck]);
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
        const okRetry = !fi || fi.cnt < 3 || (Date.now() - fi.ts > 10000);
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
    // O(1) visibility check — ZERO getBoundingClientRect() layout thrashing!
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
      if (tr !== el.getAttribute(attr)) {
        el.setAttribute(attr, tr);
      }
      el[kApp] = tr;
    }
  }

  function scanVisibleDom(restoreAll) {
    if (!document.body) return;
    const lang = curLang;
    const allowQueue = (lang !== "zh-CN" && !showOriginal);

    // Pause observer while applying DOM changes to prevent ANY feedback loop!
    muteUntil = Date.now() + 180;
    if (observer) observer.disconnect();

    try {
      // Translate document.title
      if (!allowQueue) {
        if (document.title !== origDocTitle) document.title = origDocTitle;
      } else if (hasCjk(origDocTitle)) {
        const tTitle = resolveTextOrQueue(origDocTitle, lang, true);
        if (tTitle !== document.title) document.title = tTitle;
      }

      // Single-pass O(N_visible) TreeWalker: FILTER_REJECT skips entire hidden views/dialogs in O(1)!
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        {
          acceptNode: function (node) {
            if (node.nodeType === 1) {
              if (!restoreAll && isSkippedSubtree(node)) return NodeFilter.FILTER_REJECT;
              if (restoreAll && (SKIP_TAGS.has(node.tagName) || node.id === "tovi-lang-dd" || node.id === "sb-log-box")) {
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
    if (busy) origBtn.textContent = t("正在翻译...");
    else origBtn.textContent = showOriginal ? t("恢复译文") : t("显示原文");
  }

  function scheduleFlush() {
    if (flushTimer || flushRunning) return;
    flushTimer = setTimeout(flushLoop, 80);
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
        origBtn.textContent = showOriginal ? t("恢复译文") : t("显示原文");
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
    } catch (_) {}
    updateControlsUi();
    // Use requestAnimationFrame so dropdown menu closes cleanly & never stalls clicks!
    requestAnimationFrame(() => scanVisibleDom(code === "zh-CN"));
    try {
      window.dispatchEvent(new CustomEvent("tovi:langchange", { detail: { lang: code } }));
    } catch (_) {}
  }

  function toggleOriginal() {
    showOriginal = !showOriginal;
    try { localStorage.setItem(LS_SHOW_ORIG, showOriginal ? "1" : "0"); } catch (_) {}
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
    if (document.getElementById("tovi-lang-dd")) return;
    const v1Actions = document.querySelector(".topbar-actions");
    const v2Actions = !v1Actions ? document.querySelector(".v2-top-actions") : null;
    if (!v1Actions && !v2Actions) return;

    const wrap = document.createElement("div");
    wrap.id = "tovi-lang-dd";
    wrap.setAttribute("data-i18n-skip", "1");
    const cur = getLangObj(curLang);

    if (v2Actions) {
      // Self-authored zero-native-control V2 glass popover language switcher
      wrap.style.cssText = "position:relative;display:inline-flex;align-items:center;";
      wrap.innerHTML = `
        <button type="button" id="tovi-v2-lang-btn" class="v2-icon-btn" title="Language / 切换语言" aria-label="Language" aria-haspopup="menu" aria-expanded="false" style="gap:5px;padding:0 10px;width:auto;min-width:44px;font-size:12.5px;font-weight:700;">
          <span id="tovi-lang-cur-flag" style="display:inline-flex;align-items:center;">${cur.flagSvg}</span>
          <span id="tovi-lang-cur-short">${cur.short}</span>
        </button>
        <div id="tovi-v2-lang-menu" role="menu" style="display:none;position:absolute;top:calc(100% + 8px);right:0;min-width:154px;padding:6px;border-radius:14px;background:var(--bg-surface,#fff);border:1px solid var(--border,rgba(0,0,0,.08));box-shadow:var(--shadow-card,0 12px 32px rgba(0,0,0,.14));z-index:900;flex-direction:column;gap:2px;">
          ${LANGS.map((l) => `
            <button type="button" role="menuitem" class="tovi-lang-opt ${l.code === curLang ? "active" : ""}" data-lang="${l.code}" style="display:flex;align-items:center;gap:9px;width:100%;padding:8px 10px;border:0;border-radius:10px;background:${l.code === curLang ? "var(--bg-subtle,rgba(0,0,0,.06))" : "transparent"};color:var(--ink-primary,inherit);font-size:13px;font-weight:600;cursor:pointer;text-align:left;">
              <span style="display:inline-flex;align-items:center;">${l.flagSvg}</span>
              <span>${l.label}</span>
            </button>
          `).join("")}
        </div>
      `;
      const bellBtn = document.getElementById("v2-btn-bell");
      if (bellBtn && bellBtn.parentElement === v2Actions) {
        v2Actions.insertBefore(wrap, bellBtn);
      } else {
        v2Actions.appendChild(wrap);
      }
      const btn = wrap.querySelector("#tovi-v2-lang-btn");
      const menu = wrap.querySelector("#tovi-v2-lang-menu");
      const closeMenu = () => {
        menu.style.display = "none";
        btn.setAttribute("aria-expanded", "false");
      };
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.style.display !== "flex";
        menu.style.display = open ? "flex" : "none";
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      document.addEventListener("click", (e) => {
        if (!wrap.contains(e.target)) closeMenu();
      });
      wrap.querySelectorAll(".tovi-lang-opt").forEach((item) => {
        item.addEventListener("click", () => {
          closeMenu();
          setLang(item.dataset.lang);
          wrap.querySelectorAll(".tovi-lang-opt").forEach((o) => {
            o.style.background = o.dataset.lang === curLang ? "var(--bg-subtle,rgba(0,0,0,.06))" : "transparent";
          });
        });
      });
      return;
    }

    const actions = v1Actions;
    wrap.style.cssText = "display:inline-flex;align-items:center;gap:4px;";

    wrap.innerHTML = `
      <button type="button" id="tovi-lang-orig-btn" class="tovi-lang-orig-pill ${curLang === "zh-CN" ? "hidden" : ""}" title="切换原文 / 译文">显示原文</button>
      <mdui-dropdown id="tovi-lang-dropdown">
        <button type="button" slot="trigger" class="tovi-lang-trigger" title="切换网站语言 (5种语言)">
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
    // Lightweight childList-ONLY observer (NO attributes / NO characterData -> ZERO LitElement feedback loops!)
    observer = new MutationObserver(() => {
      if (curLang === "zh-CN" || showOriginal) return;
      if (Date.now() < muteUntil) return;
      scheduleScan(260);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Also rescan smoothly after user clicks a tab, filter, channel switcher, or modal trigger
    document.addEventListener("click", (ev) => {
      if (curLang === "zh-CN" || showOriginal) return;
      if (ev.target && ev.target.closest && ev.target.closest("#tovi-lang-dd")) return;
      scheduleScan(160);
    }, { passive: true });
    window.addEventListener("hashchange", () => {
      if (curLang === "zh-CN" || showOriginal) return;
      scheduleScan(100);
      setTimeout(() => scheduleScan(240), 500);
    });
  }

  function init() {
    mountTopbarLanguagePicker();
    updateControlsUi();
    startObserver();
    if (curLang !== "zh-CN" && !showOriginal) {
      scanVisibleDom(false);
      setTimeout(() => scheduleScan(120), 450);
      setTimeout(() => scheduleScan(120), 1400);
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
