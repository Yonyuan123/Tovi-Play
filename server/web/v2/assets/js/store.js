/* ==========================================================================
   Tovi Play 2.0 — Storefront (v2.1: Zero DOM Thrash, Real Filters, Batch Push,
   Race Guards, Partner NovaStore, Minor Notice, Staggered Animations)
   ========================================================================== */
(function () {
  "use strict";
  const V2 = window.ToviV2;

  const storeState = {
    appCat: "all",
    appSort: "hot",
    appPrice: "all",
    appPage: 1,
    themeCat: "all",
    themeSort: "default",
    themePrice: "all",
    themeCompat: false,
    themeTopic: "",
    themeTag: "",
    themeFavOnly: false,
    themePage: 1,
    batchMode: false,
    batchIds: [],
    rankStore: "rpk",
    rankTab: "hot",
    rankPage: 1,
    searchQ: "",
    topics: [],
    topTags: []
  };

  function loginCalloutHtml(title, desc) {
    return `
      <div class="v2-callout">
        <div style="min-width:0;">
          <div style="font-size:15.5px;font-weight:700;letter-spacing:-0.015em;">${V2.esc(title || "访客预览模式 · 支持浏览与下载公开作品")}</div>
          <div style="font-size:13.5px;color:var(--ink-secondary);margin-top:3px;">${V2.esc(desc || "未登录可浏览全站并下载开放直链的公开作品；绑定手表登录后解锁一键推送、评论点赞、发布作品与 Tovi AI 助手。")}</div>
        </div>
        <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-guest-login-btn">${V2.icon("watch", 17)}<span>绑定 / 登录手表</span></button>
      </div>
    `;
  }

  function bindGuestBtn(root) {
    const b = root.querySelector("#v2-guest-login-btn");
    if (b) b.onclick = () => V2.social.openLoginSheet();
  }

  function renderChartRow(it, rankNum) {
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    const img = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
    const rating = Number(it.ratingCount || 0) > 0 ? Number(it.ratingAvg || 0).toFixed(1) : "";
    const catLbl = isRpk ? (it.rpkCategoryLabel || "快应用") : (V2.CAT_LABELS[it.category] || "主题");
    return `
      <a href="#/item/${isRpk ? "rpk" : "theme"}/${encodeURIComponent(it.id)}" class="v2-chart-row v2-stagger" style="--i:${Math.min(rankNum - 1, 10)}">
        <span class="v2-chart-rank ${rankNum <= 3 ? "top" : ""}">${rankNum}</span>
        <img class="v2-chart-ic" src="${V2.esc(img)}" data-fb="${V2.esc(it.previewUrlFallback || "")}" loading="lazy" alt="" />
        <div class="v2-chart-info">
          <div class="v2-chart-name" style="display:flex;align-items:center;gap:5px;"><span style="overflow:hidden;text-overflow:ellipsis;">${V2.esc(it.name)}</span>${V2.renderVBadge(it.authorBadge, true)}</div>
          <div class="v2-chart-meta tabular">
            <span>${V2.esc(catLbl)}</span>
            ${rating ? `<span class="v2-star">${rating}${V2.ICONS.star}</span>` : ""}
            <span>${V2.fmtNum(it.downloads || 0)} 次下载</span>
          </div>
        </div>
      </a>
    `;
  }

  // ==================== 1. DISCOVER ====================
  async function renderDiscover(stage, seq) {
    V2.hideStickyBar();
    stage.innerHTML = `
      <div class="v2-boot-skeleton">
        <div class="v2-skel v2-skel-hero"></div>
        <div class="v2-skel-row"><div class="v2-skel v2-skel-card"></div><div class="v2-skel v2-skel-card"></div><div class="v2-skel v2-skel-card"></div><div class="v2-skel v2-skel-card"></div></div>
      </div>
    `;

    const [rpkHot, rpkNew, thHot, lbRpk, tpRes, novaRes] = await Promise.all([
      V2.api("/api/v1/rpk/catalog?category=all&sort=hot&page=1&pageSize=12"),
      V2.api("/api/v1/rpk/catalog?category=all&sort=newest&page=1&pageSize=10"),
      V2.api("/api/v1/catalog?category=all&sort=hot&page=1&pageSize=12"),
      V2.api("/api/v1/leaderboard?store=rpk&tab=hot&page=1&pageSize=9"),
      V2.api("/api/v1/topics"),
      V2.api("/api/v1/partner/novastore")
    ]);
    if (seq && !V2.isRouteActive(seq)) return;

    const appsHot = (rpkHot.data && rpkHot.data.items) || [];
    const appsNew = (rpkNew.data && rpkNew.data.items) || [];
    const themesHot = (thHot.data && thHot.data.items) || [];
    const topCharts = (lbRpk.data && (lbRpk.data.items || lbRpk.data.list)) || appsHot.slice(0, 9);
    storeState.topics = (tpRes.data && tpRes.data.topics) || [];
    if (tpRes.data && Array.isArray(tpRes.data.topTags) && tpRes.data.topTags.length) {
      storeState.topTags = tpRes.data.topTags;
    }
    const nova = (novaRes.ok && novaRes.data && (novaRes.data.partner || novaRes.data)) || null;

    const heroApp = appsHot[0] || null;
    const heroTheme = themesHot[0] || null;
    const heroAppRating = heroApp && Number(heroApp.ratingCount || 0) > 0 ? `${Number(heroApp.ratingAvg || 0).toFixed(1)} 分` : "编辑推荐";
    const heroCardsHtml = `
      <div class="v2-hero-track" aria-label="编辑精选">
        <article class="v2-hero-card v2-hero-editorial" data-hero-href="${heroApp ? `#/item/rpk/${encodeURIComponent(heroApp.id)}` : "#/apps"}">
          <div class="v2-hero-top">
            <span class="v2-hero-eyebrow">编辑精选 · 热门快应用</span>
            <h2 class="v2-hero-title">${V2.esc(heroApp ? heroApp.name : "探索手表 RPK 生态")}</h2>
            <p class="v2-hero-desc">${V2.esc(heroApp ? (heroApp.desc || "轻量化高口碑快应用，支持一键推送手表与历史版本回溯。").slice(0, 68) : "轻量化快应用、工具与小游戏，专为方屏手表打磨。")}</p>
          </div>
          <div class="v2-hero-appbar">
            ${heroApp ? `<img class="v2-hero-thumb" src="${V2.esc(heroApp.iconUrl || heroApp.previewUrl || "/assets/logo_128.png")}" alt="" />` : ""}
            <div class="v2-hero-meta">
              <div class="v2-hero-meta-main">${V2.esc(heroApp ? (heroApp.author || "Tovi 开发者") : "RPK 频道")}</div>
              <div class="v2-hero-meta-sub tabular">${heroApp ? `${heroAppRating} · ${V2.fmtNum(heroApp.downloads || 0)} 次下载` : "支持多线路直写安装"}</div>
            </div>
            <span class="v2-hero-cta">查看</span>
          </div>
        </article>

        <article class="v2-hero-card v2-hero-dark" data-hero-href="${heroTheme ? `#/item/theme/${encodeURIComponent(heroTheme.id)}` : "#/themes"}">
          <div class="v2-hero-top">
            <span class="v2-hero-eyebrow">视觉美学 · 精选表盘与字体</span>
            <h2 class="v2-hero-title">${V2.esc(heroTheme ? heroTheme.name : "定制你的专属腕间风格")}</h2>
            <p class="v2-hero-desc">${V2.esc(heroTheme ? (heroTheme.desc || `由 ${heroTheme.author || "Tovi 创作者"} 打造，支持一键直推手表装机。`).slice(0, 68) : "表盘、图标、7000+ 字全局字体、头像框与壁纸一站装齐。")}</p>
          </div>
          <div class="v2-hero-appbar">
            ${heroTheme ? `<img class="v2-hero-thumb" src="${V2.esc(heroTheme.previewUrl || "/assets/logo_128.png")}" data-fb="${V2.esc(heroTheme.previewUrlFallback || "")}" alt="" />` : ""}
            <div class="v2-hero-meta">
              <div class="v2-hero-meta-main">${V2.esc(heroTheme ? (heroTheme.author || "Tovi 创作者") : "主题频道")}</div>
              <div class="v2-hero-meta-sub tabular">${heroTheme ? `${V2.fmtNum(heroTheme.downloads || 0)} 次装机 · ${V2.fmtSize(heroTheme.sizeBytes, heroTheme.sizeKb)}` : "支持批量推送装机"}</div>
            </div>
            <span class="v2-hero-cta">浏览</span>
          </div>
        </article>

        <article class="v2-hero-card v2-hero-studio" data-hero-href="#/console">
          <div class="v2-hero-top">
            <span class="v2-hero-eyebrow">PLAY CONSOLE</span>
            <h2 class="v2-hero-title">创作者工作台与手表闪传</h2>
            <p class="v2-hero-desc">发布 RPK 与主题资源、追踪实机兼容矩阵与转化漏斗，并接收手表 30 分钟加密临时闪传文件。</p>
          </div>
          <div class="v2-hero-appbar">
            <div class="v2-hero-icbox">${V2.icon("studio", 22)}</div>
            <div class="v2-hero-meta">
              <div class="v2-hero-meta-main">开放平台</div>
              <div class="v2-hero-meta-sub">发布 · 数据 · DIY · 闪传</div>
            </div>
            <span class="v2-hero-cta">进入</span>
          </div>
        </article>
      </div>
    `;

    const minorHtml = "";

    const renderShelf = (title, sub, moreHref, items) => {
      if (!items || !items.length) return "";
      return `
        <section class="v2-sec">
          <div class="v2-sec-head">
            <div>
              <h2 class="v2-sec-title">${V2.esc(title)}</h2>
              ${sub ? `<p class="v2-sec-sub">${V2.esc(sub)}</p>` : ""}
            </div>
            <a href="${moreHref}" class="v2-sec-more">更多 ${V2.icon("chev_right", 16)}</a>
          </div>
          <div class="v2-shelf">${items.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>
        </section>
      `;
    };

    const chartHtml = topCharts.length
      ? `
        <section class="v2-sec">
          <div class="v2-sec-head">
            <div>
              <h2 class="v2-sec-title">实时热门榜单</h2>
              <p class="v2-sec-sub">全站高口碑与下载飙升作品</p>
            </div>
            <a href="#/ranks" class="v2-sec-more">完整榜单 ${V2.icon("chev_right", 16)}</a>
          </div>
          <div class="v2-chart-grid">
            ${topCharts.slice(0, 9).map((it, idx) => renderChartRow(it, idx + 1)).join("")}
          </div>
        </section>
      `
      : "";

    const topicsHtml = storeState.topics.length
      ? `
        <section class="v2-sec">
          <div class="v2-sec-head">
            <div><h2 class="v2-sec-title">精选专题</h2><p class="v2-sec-sub">按风格与场景整理的高品质合集</p></div>
          </div>
          <div class="v2-chip-row">
            ${storeState.topics.map((tp) => `<button type="button" class="v2-chip" data-topic-jump="${V2.esc(tp.id || tp.slug || tp.name)}">${V2.esc(tp.title || tp.name)}</button>`).join("")}
          </div>
        </section>
      `
      : "";

    const partnerHtml = (nova && (nova.name || nova.title))
      ? `
        <section class="v2-sec">
          <div class="v2-callout">
            <div style="display:flex;align-items:center;gap:14px;min-width:0;">
              ${nova.logoUrl ? `<img src="${V2.esc(nova.logoUrl)}" style="width:44px;height:44px;border-radius:11px;object-fit:cover;flex-shrink:0;box-shadow:var(--shadow-xs);" alt="NovaStore" />` : ""}
              <div style="min-width:0;">
                <div style="font-size:11.5px;font-weight:700;letter-spacing:0.04em;color:var(--ink-tertiary);text-transform:uppercase;">生态合作伙伴</div>
                <div style="font-size:15.5px;font-weight:700;margin-top:2px;">${V2.esc(nova.name || nova.title || "NovaStore")}${nova.versionName ? ` <span style="font-size:12px;font-weight:500;color:var(--ink-secondary);">v${V2.esc(nova.versionName)}</span>` : ""}</div>
                <div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">${V2.esc(nova.tagline || nova.desc || nova.summary || "携手共建高质量智能手表应用与开源生态")}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${nova.rpkUrl ? `<a href="${V2.esc(nova.rpkUrl)}" target="_blank" rel="noopener" class="v2-btn v2-btn-subtle v2-btn-sm">${V2.icon("download", 15)}<span>下载 RPK</span></a>` : ""}
              ${(nova.website || nova.url) ? `<a href="${V2.esc(nova.website || nova.url)}" target="_blank" rel="noopener" class="v2-btn v2-btn-tonal v2-btn-sm">访问官网 ${V2.icon("external", 14)}</a>` : ""}
            </div>
          </div>
        </section>
      `
      : "";

    const watchClientStrip = `
      <section class="v2-sec">
        <div class="v2-callout">
          <div style="display:flex;align-items:center;gap:14px;min-width:0;">
            <img src="/assets/logo_128.png" style="width:44px;height:44px;border-radius:11px;flex-shrink:0;box-shadow:var(--shadow-xs);" alt="Tovi Play" />
            <div style="min-width:0;">
              <div style="font-size:15.5px;font-weight:700;letter-spacing:-0.015em;">获取 Tovi Play 手表客户端 (.rpk)</div>
              <div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">支持直推安装、分片直写、文件工作台闪传与 100 枚高清原生表情。</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="/rpk/latest.rpk" target="_blank" rel="noopener" class="v2-btn v2-btn-primary v2-btn-sm">${V2.icon("download", 15)}<span>下载最新手表端</span></a>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-copy-rpk-url">${V2.icon("copy", 15)}<span>复制直链</span></button>
          </div>
        </div>
      </section>
    `;

    const legalFooterHtml = `
      <footer class="v2-footer" aria-label="法律协议与合规链接">
        <div>
          <div style="font-weight:700;color:var(--ink-primary);margin-bottom:4px;">Tovi Play · 智能手表独立应用与主题商店</div>
          <div>遵循中华人民共和国现行法律法规运营 · 严格保护未成年人与创作者合法权益</div>
        </div>
        <nav class="v2-footer-links" aria-label="法律协议导航">
          <a href="#/legal/terms">用户服务协议</a>
          <a href="#/legal/privacy">隐私与未成年人保护</a>
          <a href="#/legal/credits">Credit 积分协议</a>
          <a href="#/legal/creator">创作者激励与版权</a>
          <a href="#/legal/distribution">上传分发管理办法</a>
          <a href="#/legal/safety">社区安全与申诉</a>
          <a href="#/legal/sandbox">手表沙盒声明</a>
          <a href="#/legal" style="color:var(--accent-ink);font-weight:700;">全部 10 份法律协议 →</a>
        </nav>
      </footer>
    `;

    stage.innerHTML = `
      <section class="v2-sec">${heroCardsHtml}</section>
      ${minorHtml}
      ${!V2.isAuthed() ? loginCalloutHtml() : ""}
      ${renderShelf("热门 RPK 快应用", "高口碑手表应用与实用工具", "#/apps", appsHot)}
      ${renderShelf("精选主题与字体", "表盘、图标、全局字体与动态壁纸", "#/themes", themesHot)}
      ${chartHtml}
      ${renderShelf("近期全新上架", "创作者刚刚发布的新鲜作品", "#/apps?sort=newest", appsNew)}
      ${topicsHtml}
      ${watchClientStrip}
      ${partnerHtml}
      ${legalFooterHtml}
    `;

    bindGuestBtn(stage);
    const cpRpk = stage.querySelector("#v2-copy-rpk-url");
    if (cpRpk) cpRpk.onclick = () => V2.copyText(`${window.location.origin}/rpk/latest.rpk`, "已复制手表客户端直链");
    stage.querySelectorAll("[data-hero-href]").forEach((el) => {
      el.onclick = () => V2.navigate(el.getAttribute("data-hero-href"));
    });
    stage.querySelectorAll("[data-topic-jump]").forEach((btn) => {
      btn.onclick = () => {
        storeState.themeTopic = btn.getAttribute("data-topic-jump") || "";
        storeState.themePage = 1;
        V2.navigate("#/themes");
      };
    });
  }

  // ==================== 2. APPS CHANNEL (In-Place Refresh, Zero Toolbar Thrash) ====================
  async function renderApps(stage, queryParams, seq) {
    V2.hideStickyBar();
    if (queryParams && queryParams.get("sort")) storeState.appSort = queryParams.get("sort");

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">RPK 应用商店</h1>
          <p class="v2-sec-sub">经安全校验的智能手表快应用，支持一键推送与历史版本回溯</p>
        </div>
        <a href="#/console/upload-rpk" class="v2-btn v2-btn-tonal v2-btn-sm">${V2.icon("upload", 16)}<span>发布应用</span></a>
      </div>
      <div class="v2-toolbar">
        <div class="v2-chip-row" id="v2-app-cats">
          ${V2.RPK_CATS.map((c) => `<button type="button" class="v2-chip ${storeState.appCat === c.id ? "active" : ""}" data-acat="${c.id}">${V2.esc(c.label)}</button>`).join("")}
        </div>
        <div class="v2-toolbar-row">
          <div class="v2-seg" id="v2-app-sort">
            ${[["hot", "热门"], ["newest", "最新"], ["rating", "高分"], ["downloads", "下载"], ["size_asc", "体积↑"], ["size_desc", "体积↓"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${storeState.appSort === k ? "active" : ""}" data-asort="${k}">${l}</button>`).join("")}
          </div>
          <div class="v2-seg" id="v2-app-price">
            ${[["all", "全部"], ["free", "免费"], ["paid", "付费"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${storeState.appPrice === k ? "active" : ""}" data-aprice="${k}">${l}</button>`).join("")}
          </div>
        </div>
      </div>
      <div id="v2-app-list">${V2.skelGrid(10)}</div>
      <div id="v2-app-pager" style="display:flex;justify-content:center;gap:12px;align-items:center;margin-top:24px;"></div>
    `;

    let fetchId = 0;
    async function loadList() {
      const myFetch = ++fetchId;
      const listBox = stage.querySelector("#v2-app-list");
      const pagerBox = stage.querySelector("#v2-app-pager");
      if (!listBox) return;
      stage.querySelectorAll("[data-acat]").forEach((b) => b.classList.toggle("active", b.dataset.acat === storeState.appCat));
      stage.querySelectorAll("[data-asort]").forEach((b) => b.classList.toggle("active", b.dataset.asort === storeState.appSort));
      stage.querySelectorAll("[data-aprice]").forEach((b) => b.classList.toggle("active", b.dataset.aprice === storeState.appPrice));
      listBox.innerHTML = V2.skelGrid(10);
      if (pagerBox) pagerBox.innerHTML = "";

      if (storeState.appCat === "fav" && !V2.isAuthed()) {
        listBox.innerHTML = loginCalloutHtml("登录后查看你收藏的 RPK 应用");
        bindGuestBtn(listBox);
        return;
      }

      // FIXED: pass category=fav directly to backend so favorites beyond top-60 never vanish!
      const qs = new URLSearchParams({
        category: storeState.appCat,
        sort: storeState.appSort,
        price: storeState.appPrice,
        page: String(storeState.appPage),
        pageSize: "20"
      });
      const { ok, data } = await V2.api(`/api/v1/rpk/catalog?${qs.toString()}`);
      if (myFetch !== fetchId || (seq && !V2.isRouteActive(seq))) return;

      if (!ok) {
        listBox.innerHTML = !V2.isAuthed()
          ? loginCalloutHtml("登录后浏览全部 RPK 应用", data.error)
          : `<div class="v2-empty"><div class="v2-empty-title">加载失败</div><div>${V2.esc(data.error || "请稍后重试")}</div></div>`;
        bindGuestBtn(listBox);
        return;
      }

      const items = data.items || [];
      if (!items.length) {
        listBox.innerHTML = `<div class="v2-empty"><div class="v2-empty-title">${storeState.appCat === "fav" ? "还没有收藏过 RPK 应用" : "该分类暂无已上架应用"}</div><div>去发现页逛逛或切换筛选条件吧</div></div>`;
        return;
      }
      listBox.innerHTML = `<div class="v2-grid">${items.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>`;

      const tp = Number(data.totalPages || 1);
      if (pagerBox && tp > 1) {
        pagerBox.innerHTML = `
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ap-prev" ${storeState.appPage <= 1 ? "disabled" : ""}>上一页</button>
          <span class="tabular" style="font-size:13px;color:var(--ink-secondary);">第 ${storeState.appPage} / ${tp} 页 · 共 ${data.total || items.length} 款</span>
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ap-next" ${storeState.appPage >= tp ? "disabled" : ""}>下一页</button>
        `;
        pagerBox.querySelector("#v2-ap-prev").onclick = () => { storeState.appPage--; window.scrollTo(0, 0); loadList(); };
        pagerBox.querySelector("#v2-ap-next").onclick = () => { storeState.appPage++; window.scrollTo(0, 0); loadList(); };
      }
    }

    stage.querySelectorAll("[data-acat]").forEach((b) => {
      b.onclick = () => { storeState.appCat = b.dataset.acat; storeState.appPage = 1; loadList(); };
    });
    stage.querySelectorAll("[data-asort]").forEach((b) => {
      b.onclick = () => { storeState.appSort = b.dataset.asort; storeState.appPage = 1; loadList(); };
    });
    stage.querySelectorAll("[data-aprice]").forEach((b) => {
      b.onclick = () => { storeState.appPrice = b.dataset.aprice; storeState.appPage = 1; loadList(); };
    });

    await loadList();
  }

  // ==================== 3. THEMES CHANNEL (Batch Push, Tags, Real Compat Model) ====================
  async function renderThemes(stage, seq) {
    V2.hideStickyBar();
    const themeCats = ["all", "dial", "icon", "font", "headframe", "bubble", "wallpaper", "personal_bg", "theme", "diy"];

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">主题与个性装扮</h1>
          <p class="v2-sec-sub">表盘、图标、7000+ 字全局字体、头像框与壁纸一站装齐</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-batch-toggle">${storeState.batchMode ? "退出批量" : "批量推送"}</button>
          <a href="#/console/upload-theme" class="v2-btn v2-btn-tonal v2-btn-sm">${V2.icon("upload", 16)}<span>上传主题</span></a>
        </div>
      </div>

      <div id="v2-batch-bar" class="v2-batch-bar ${storeState.batchMode ? "" : "hidden"}">
        <span style="font-size:13.5px;font-weight:700;">已选 <b class="tabular" id="v2-batch-cnt">${storeState.batchIds.length}</b> 项资源</span>
        <div style="display:flex;gap:8px;">
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-batch-clr">清空</button>
          <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-batch-go">一键批量推送手表</button>
        </div>
      </div>

      <div class="v2-toolbar">
        <div class="v2-chip-row">
          ${themeCats.map((c) => `<button type="button" class="v2-chip ${storeState.themeCat === c && !storeState.themeTopic && !storeState.themeFavOnly ? "active" : ""}" data-tcat="${c}">${V2.esc(V2.CAT_LABELS[c] || c)}</button>`).join("")}
          <button type="button" class="v2-chip ${storeState.themeFavOnly ? "active" : ""}" id="v2-t-fav">我的收藏</button>
        </div>
        <div class="v2-toolbar-row">
          <div class="v2-seg">
            ${[["default", "推荐"], ["hot", "热门"], ["newest", "最新"], ["rating", "高分"], ["downloads", "下载"], ["size_asc", "体积↑"], ["size_desc", "体积↓"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${storeState.themeSort === k ? "active" : ""}" data-tsort="${k}">${l}</button>`).join("")}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <div class="v2-seg">
              ${[["all", "全部"], ["free", "免费"], ["paid", "付费"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${storeState.themePrice === k ? "active" : ""}" data-tprice="${k}">${l}</button>`).join("")}
            </div>
            <span id="v2-topic-pill-slot"></span>
            <button type="button" class="v2-chip ${storeState.themeCompat ? "active" : ""}" id="v2-t-compat">仅看适配我的手表</button>
          </div>
        </div>
        <div id="v2-theme-tags-row" class="v2-chip-row hidden"></div>
      </div>
      <div id="v2-theme-list">${V2.skelGrid(10)}</div>
      <div id="v2-theme-pager" style="display:flex;justify-content:center;gap:12px;align-items:center;margin-top:24px;"></div>
    `;

    // Fetch hot tags from /api/v1/topics (backend returns topTags here!)
    if (!storeState.topTags.length) {
      V2.api("/api/v1/topics").then((mr) => {
        if (mr.ok && mr.data && Array.isArray(mr.data.topTags) && mr.data.topTags.length) {
          storeState.topTags = mr.data.topTags;
          drawTags();
        }
      });
    }

    function drawTags() {
      const row = stage.querySelector("#v2-theme-tags-row");
      if (!row || !storeState.topTags.length) return;
      row.classList.remove("hidden");
      row.innerHTML = storeState.topTags.slice(0, 14).map((tg) => {
        const name = typeof tg === "string" ? tg : (tg.tag || tg.name || "");
        return `<button type="button" class="v2-chip ${storeState.themeTag === name ? "active" : ""}" data-ttag="${V2.esc(name)}">#${V2.esc(name)}</button>`;
      }).join("");
      row.querySelectorAll("[data-ttag]").forEach((b) => {
        b.onclick = () => {
          storeState.themeTag = (storeState.themeTag === b.dataset.ttag) ? "" : b.dataset.ttag;
          storeState.themePage = 1;
          drawTags();
          loadThemes();
        };
      });
    }
    drawTags();

    function syncBatchUi() {
      const bar = stage.querySelector("#v2-batch-bar");
      const cnt = stage.querySelector("#v2-batch-cnt");
      const btn = stage.querySelector("#v2-batch-toggle");
      if (bar) bar.classList.toggle("hidden", !storeState.batchMode);
      if (cnt) cnt.textContent = String(storeState.batchIds.length);
      if (btn) btn.textContent = storeState.batchMode ? "退出批量" : "批量推送";
    }

    let fetchId = 0;
    async function loadThemes() {
      const myFetch = ++fetchId;
      const listBox = stage.querySelector("#v2-theme-list");
      const pagerBox = stage.querySelector("#v2-theme-pager");
      if (!listBox) return;

      stage.querySelectorAll("[data-tcat]").forEach((b) => {
        b.classList.toggle("active", b.dataset.tcat === storeState.themeCat && !storeState.themeTopic && !storeState.themeFavOnly);
      });
      stage.querySelectorAll("[data-tsort]").forEach((b) => b.classList.toggle("active", b.dataset.tsort === storeState.themeSort));
      stage.querySelectorAll("[data-tprice]").forEach((b) => b.classList.toggle("active", b.dataset.tprice === storeState.themePrice));
      const favChip = stage.querySelector("#v2-t-fav");
      if (favChip) favChip.classList.toggle("active", storeState.themeFavOnly);
      const cmpChip = stage.querySelector("#v2-t-compat");
      if (cmpChip) cmpChip.classList.toggle("active", storeState.themeCompat);
      const tpSlot = stage.querySelector("#v2-topic-pill-slot");
      if (tpSlot) {
        tpSlot.innerHTML = storeState.themeTopic ? `<button type="button" class="v2-chip active" id="v2-clr-topic">专题：${V2.esc(storeState.themeTopic)} ×</button>` : "";
        const clr = tpSlot.querySelector("#v2-clr-topic");
        if (clr) clr.onclick = () => { storeState.themeTopic = ""; storeState.themePage = 1; loadThemes(); };
      }

      listBox.innerHTML = V2.skelGrid(10);
      if (pagerBox) pagerBox.innerHTML = "";

      if (storeState.themeFavOnly && !V2.isAuthed()) {
        listBox.innerHTML = loginCalloutHtml("登录后查看你的主题收藏");
        bindGuestBtn(listBox);
        return;
      }

      const aw = V2.getActiveWatch();
      const qs = new URLSearchParams({
        category: storeState.themeFavOnly ? "fav" : storeState.themeCat,
        sort: storeState.themeSort,
        price: storeState.themePrice,
        topic: storeState.themeTopic,
        tag: storeState.themeTag,
        compatOnly: storeState.themeCompat ? "1" : "0",
        page: String(storeState.themePage),
        pageSize: "20"
      });
      if (storeState.themeCompat && aw && aw.model) qs.set("model", aw.model);

      const { ok, data } = await V2.api(`/api/v1/catalog?${qs.toString()}`);
      if (myFetch !== fetchId || (seq && !V2.isRouteActive(seq))) return;

      if (!ok) {
        listBox.innerHTML = !V2.isAuthed()
          ? loginCalloutHtml("登录后浏览主题与表盘", data.error)
          : `<div class="v2-empty"><div class="v2-empty-title">加载失败</div><div>${V2.esc(data.error || "请稍后重试")}</div></div>`;
        bindGuestBtn(listBox);
        return;
      }

      const items = data.items || [];
      if (!items.length) {
        listBox.innerHTML = `<div class="v2-empty"><div class="v2-empty-title">暂无匹配的主题资源</div><div>尝试清除筛选条件查看全部作品</div></div>`;
        return;
      }
      listBox.innerHTML = `<div class="v2-grid">${items.map((it, i) => V2.renderAppCard(it, i, { selected: storeState.batchIds.includes(it.id) })).join("")}</div>`;

      if (storeState.batchMode) {
        listBox.querySelectorAll(".v2-app-card").forEach((card) => {
          card.onclick = (e) => {
            e.preventDefault();
            const id = card.dataset.itemId;
            if (storeState.batchIds.includes(id)) {
              storeState.batchIds = storeState.batchIds.filter((x) => x !== id);
              card.classList.remove("batch-on");
            } else {
              storeState.batchIds.push(id);
              card.classList.add("batch-on");
            }
            syncBatchUi();
          };
        });
      }

      const tp = Number(data.totalPages || Math.ceil((data.total || items.length) / 20) || 1);
      if (pagerBox && tp > 1) {
        pagerBox.innerHTML = `
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-th-prev" ${storeState.themePage <= 1 ? "disabled" : ""}>上一页</button>
          <span class="tabular" style="font-size:13px;color:var(--ink-secondary);">第 ${storeState.themePage} / ${tp} 页 · 共 ${data.total || items.length} 项</span>
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-th-next" ${storeState.themePage >= tp ? "disabled" : ""}>下一页</button>
        `;
        pagerBox.querySelector("#v2-th-prev").onclick = () => { storeState.themePage--; window.scrollTo(0, 0); loadThemes(); };
        pagerBox.querySelector("#v2-th-next").onclick = () => { storeState.themePage++; window.scrollTo(0, 0); loadThemes(); };
      }
    }

    stage.querySelector("#v2-batch-toggle").onclick = () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      storeState.batchMode = !storeState.batchMode;
      if (!storeState.batchMode) storeState.batchIds = [];
      syncBatchUi();
      loadThemes();
    };
    stage.querySelector("#v2-batch-clr").onclick = () => { storeState.batchIds = []; syncBatchUi(); loadThemes(); };
    stage.querySelector("#v2-batch-go").onclick = async () => {
      if (!storeState.batchIds.length) { V2.toast("请先点击选择要推送的主题"); return; }
      const r = await V2.api("/api/v1/push/batch", {
        method: "POST",
        body: JSON.stringify({ itemIds: storeState.batchIds, tokens: [V2.state.activeToken] })
      });
      V2.toast(r.ok ? `已批量推送 ${storeState.batchIds.length} 项至手表！` : ((r.data && r.data.error) || "批量推送失败"));
      if (r.ok) { storeState.batchIds = []; storeState.batchMode = false; syncBatchUi(); loadThemes(); }
    };

    stage.querySelectorAll("[data-tcat]").forEach((b) => {
      b.onclick = () => { storeState.themeCat = b.dataset.tcat; storeState.themeTopic = ""; storeState.themeFavOnly = false; storeState.themePage = 1; loadThemes(); };
    });
    stage.querySelector("#v2-t-fav").onclick = () => { storeState.themeFavOnly = !storeState.themeFavOnly; storeState.themePage = 1; loadThemes(); };
    stage.querySelectorAll("[data-tsort]").forEach((b) => {
      b.onclick = () => { storeState.themeSort = b.dataset.tsort; storeState.themePage = 1; loadThemes(); };
    });
    stage.querySelectorAll("[data-tprice]").forEach((b) => {
      b.onclick = () => { storeState.themePrice = b.dataset.tprice; storeState.themePage = 1; loadThemes(); };
    });
    stage.querySelector("#v2-t-compat").onclick = () => { storeState.themeCompat = !storeState.themeCompat; storeState.themePage = 1; loadThemes(); };

    await loadThemes();
  }

  // ==================== 4. RANKINGS (Exact Backend Tabs: hot/weekly/rating/newest) ====================
  async function renderRanks(stage, seq) {
    V2.hideStickyBar();
    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">排行榜</h1>
          <p class="v2-sec-sub">依据真实下载量、周榜增速、评分与互动实时更新</p>
        </div>
      </div>
      <div class="v2-toolbar">
        <div class="v2-toolbar-row">
          <div class="v2-seg">
            <button type="button" class="v2-seg-btn ${storeState.rankStore === "rpk" ? "active" : ""}" data-rstore="rpk">RPK 应用榜</button>
            <button type="button" class="v2-seg-btn ${storeState.rankStore === "theme" ? "active" : ""}" data-rstore="theme">主题资源榜</button>
          </div>
          <div class="v2-chip-row" style="padding:0;">
            ${[["hot", "综合热度"], ["weekly", "本周飙升"], ["rating", "高分口碑"], ["newest", "最新上架"]].map(([k, l]) => `<button type="button" class="v2-chip ${storeState.rankTab === k ? "active" : ""}" data-rtab="${k}">${l}</button>`).join("")}
          </div>
        </div>
      </div>
      <div id="v2-rank-body">${V2.skelGrid(6)}</div>
    `;

    let fetchId = 0;
    async function loadRank() {
      const myFetch = ++fetchId;
      const box = stage.querySelector("#v2-rank-body");
      if (!box) return;
      stage.querySelectorAll("[data-rstore]").forEach((b) => b.classList.toggle("active", b.dataset.rstore === storeState.rankStore));
      stage.querySelectorAll("[data-rtab]").forEach((b) => b.classList.toggle("active", b.dataset.rtab === storeState.rankTab));
      box.innerHTML = V2.skelGrid(6);

      const { ok, data } = await V2.api(`/api/v1/leaderboard?store=${encodeURIComponent(storeState.rankStore)}&tab=${encodeURIComponent(storeState.rankTab)}&page=${storeState.rankPage}&pageSize=30`);
      if (myFetch !== fetchId || (seq && !V2.isRouteActive(seq))) return;
      const list = (data && (data.items || data.list)) || [];
      if (!ok || !list.length) {
        box.innerHTML = `<div class="v2-empty"><div class="v2-empty-title">榜单暂无数据</div><div>${V2.esc((data && data.error) || "稍后再来看看吧")}</div></div>`;
        return;
      }
      const baseRank = (storeState.rankPage - 1) * 30;
      const podiumHtml = (storeState.rankPage === 1 && list.length >= 3)
        ? `
          <div class="v2-podium">
            ${[1, 0, 2].map((pi) => {
              const it = list[pi];
              const rk = pi + 1;
              const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
              const img = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
              return `
                <a href="#/item/${isRpk ? "rpk" : "theme"}/${encodeURIComponent(it.id)}" class="v2-podium-card rk-${rk}">
                  <span class="v2-podium-rk">#${rk}</span>
                  <img class="v2-podium-ic" src="${V2.esc(img)}" data-fb="${V2.esc(it.previewUrlFallback || "")}" alt="" />
                  <div class="v2-podium-name">${V2.esc(it.name)}</div>
                  <div class="v2-podium-meta tabular">${V2.fmtNum(it.downloads || 0)} 次下载${Number(it.ratingCount || 0) > 0 ? ` · ★${Number(it.ratingAvg).toFixed(1)}` : ""}</div>
                </a>
              `;
            }).join("")}
          </div>
        `
        : "";
      const rest = (storeState.rankPage === 1 && list.length >= 3) ? list.slice(3) : list;
      const restStart = (storeState.rankPage === 1 && list.length >= 3) ? 4 : (baseRank + 1);
      const tp = Number(data.totalPages || Math.ceil(Number(data.total || list.length) / 30) || 1);
      box.innerHTML = `
        ${podiumHtml}
        ${rest.length ? `<div class="v2-card" style="padding:10px;"><div class="v2-chart-grid">${rest.map((it, idx) => renderChartRow(it, restStart + idx)).join("")}</div></div>` : ""}
        ${tp > 1 ? `
          <div style="display:flex;justify-content:center;gap:12px;align-items:center;margin-top:20px;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-rk-prev" ${storeState.rankPage <= 1 ? "disabled" : ""}>上一页</button>
            <span class="tabular" style="font-size:13px;color:var(--ink-secondary);">第 ${storeState.rankPage} / ${tp} 页</span>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-rk-next" ${storeState.rankPage >= tp ? "disabled" : ""}>下一页</button>
          </div>
        ` : ""}
      `;
      const rp = box.querySelector("#v2-rk-prev");
      const rn = box.querySelector("#v2-rk-next");
      if (rp) rp.onclick = () => { storeState.rankPage--; window.scrollTo(0, 0); loadRank(); };
      if (rn) rn.onclick = () => { storeState.rankPage++; window.scrollTo(0, 0); loadRank(); };
    }

    stage.querySelectorAll("[data-rstore]").forEach((b) => { b.onclick = () => { storeState.rankStore = b.dataset.rstore; storeState.rankPage = 1; loadRank(); }; });
    stage.querySelectorAll("[data-rtab]").forEach((b) => { b.onclick = () => { storeState.rankTab = b.dataset.rtab; storeState.rankPage = 1; loadRank(); }; });
    await loadRank();
  }

  // ==================== 5. GLOBAL SEARCH (Bilibili / Douyin Creator Fuzzy Search + Live Suggest) ====================
  function highlightKw(text, kw) {
    const raw = String(text || "");
    const q = String(kw || "").trim();
    if (!q) return V2.esc(raw);
    const escRe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return V2.esc(raw).replace(new RegExp(escRe, "gi"), (m) => `<span class="tcs-hl">${m}</span>`);
  }

  function renderCreatorSearchCard(a, kw) {
    const pubId = a.publicId || a.token;
    const followLbl = a.isBlockedByMe ? "已拉黑" : (a.isMutual ? "互相关注" : (a.isFollowing ? "已关注" : "+ 关注"));
    const followCls = a.isBlockedByMe ? "v2-btn-subtle" : ((a.isFollowing || a.isMutual) ? "v2-btn-tonal" : "v2-btn-primary");
    const samples = Array.isArray(a.sampleWorks) ? a.sampleWorks.slice(0, 3) : [];
    const lvNum = (a.level && a.level.lv) ? `Lv.${a.level.lv}` : "";
    return `
      <div class="tcs-creator-card" data-creator-tok="${V2.esc(pubId)}">
        <div class="tcs-creator-top">
          <a href="#/author/${encodeURIComponent(pubId)}" style="text-decoration:none;flex-shrink:0;">
            ${V2.renderAvatar({ url: a.avatarUrl, fallback: a.avatarUrlFallback, headframeUrl: a.headframeUrl, size: 54 })}
          </a>
          <div class="tcs-creator-info">
            <a href="#/author/${encodeURIComponent(pubId)}" class="tcs-creator-name" style="text-decoration:none;">
              <span>${highlightKw(a.nickname || "创作者", kw)}</span>
              ${V2.renderVBadge(a.badge)}
              ${lvNum ? `<span style="font-size:11px;padding:1px 6px;border-radius:6px;background:var(--pm-surf2);color:var(--pm-ink2);font-weight:700;">${lvNum}</span>` : ""}
            </a>
            <div class="tcs-creator-bio">${V2.esc(a.bio || "Tovi Play 创作者")}</div>
            <div class="tcs-creator-stats tabular">
              <span>粉丝 <b>${V2.fmtNum(a.followersCount || 0)}</b></span>
              <span>作品 <b>${V2.fmtNum(a.worksCount || 0)}</b></span>
              <span>获赞 <b>${V2.fmtNum(a.totalLikes || 0)}</b></span>
            </div>
          </div>
          ${!a.isSelf ? `
            <div class="tcs-creator-acts">
              <button type="button" class="v2-btn ${followCls} v2-btn-sm" data-cs-follow="${V2.esc(pubId)}" data-cs-name="${V2.esc(a.nickname || "")}" data-cs-following="${a.isFollowing ? "1" : "0"}" data-cs-mutual="${a.isMutual ? "1" : "0"}" data-cs-blocked="${a.isBlockedByMe ? "1" : "0"}">${followLbl}</button>
              <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-cs-pm="${V2.esc(pubId)}">发私信</button>
            </div>
          ` : `<span style="font-size:12px;color:var(--pm-ink3);">我自己</span>`}
        </div>
        ${samples.length ? `
          <div class="tcs-samples">
            ${samples.map((w) => `
              <a href="#/item/${w.store === "rpk" ? "rpk" : "theme"}/${encodeURIComponent(w.id)}" class="tcs-sample-tile">
                <img src="${V2.esc(w.previewUrl || "/assets/logo_128.png")}" loading="lazy" alt="" />
                <div style="min-width:0;flex:1;">
                  <div class="tcs-sample-name">${V2.esc(w.name || "作品")}</div>
                  <div style="font-size:11px;color:var(--pm-ink3);">${w.store === "rpk" ? "RPK 应用" : "个性主题"}</div>
                </div>
              </a>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  async function renderSearch(stage, queryParams, seq) {
    V2.hideStickyBar();
    const initQ = (queryParams && queryParams.get("q")) || storeState.searchQ || "";
    storeState.searchQ = initQ;
    let activeTab = "all"; // all | creators | apps | themes
    let lastData = { kw: "", apps: [], themes: [], authors: [], appTotal: 0, thTotal: 0 };

    stage.innerHTML = `
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:16px;">
        <button type="button" class="v2-icon-btn" id="v2-srch-back" aria-label="返回">${V2.icon("chev_left")}</button>
        <div class="v2-search-box" style="position:relative;">
          <span class="v2-search-box-ic">${V2.icon("search", 17)}</span>
          <input type="text" class="v2-input v2-search-box-inp" id="v2-srch-inp" placeholder="搜索应用、主题或任意创作者名称…" value="${V2.esc(initQ)}" autofocus autocomplete="off" />
          <button type="button" class="v2-search-clear ${initQ ? "" : "hidden"}" id="v2-srch-clr" aria-label="清空">${V2.icon("close", 14)}</button>
          <div id="v2-srch-suggest" class="tcs-suggest-pop hidden"></div>
        </div>
        <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-srch-go">搜索</button>
      </div>
      <div id="v2-srch-tabs" style="margin-bottom:16px;"></div>
      <div id="v2-srch-res"></div>
    `;

    const inp = stage.querySelector("#v2-srch-inp");
    const clrBtn = stage.querySelector("#v2-srch-clr");
    const sugBox = stage.querySelector("#v2-srch-suggest");
    const tabsBox = stage.querySelector("#v2-srch-tabs");
    const resBox = stage.querySelector("#v2-srch-res");
    stage.querySelector("#v2-srch-back").onclick = () => V2.goBack("#/discover");

    function hideSuggest() { if (sugBox) sugBox.classList.add("hidden"); }
    document.addEventListener("click", (e) => { if (sugBox && !stage.contains(e.target)) hideSuggest(); }, { once: true });

    if (clrBtn) {
      clrBtn.onclick = () => {
        inp.value = "";
        clrBtn.classList.add("hidden");
        hideSuggest();
        inp.focus();
        runSearch("");
      };
    }

    function bindCreatorCardEvents(root) {
      root.querySelectorAll("[data-cs-pm]").forEach((b) => {
        b.onclick = () => {
          if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
          if (window.ToviPM) window.ToviPM.openDmWithUser(b.dataset.csPm);
        };
      });
      root.querySelectorAll("[data-cs-follow]").forEach((b) => {
        b.onclick = async () => {
          if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
          const tok = b.dataset.csFollow;
          if (b.dataset.csBlocked === "1") { V2.toast("您已将对方拉黑，请在设置黑名单中移出"); return; }
          if (b.dataset.csFollowing === "1" && window.ToviPM) {
            window.ToviPM.openFollowActionModal({
              targetToken: tok,
              nickname: b.dataset.csName || tok,
              isMutual: b.dataset.csMutual === "1",
              onChanged: (st) => {
                b.dataset.csFollowing = st.isFollowing ? "1" : "0";
                b.dataset.csMutual = st.isMutual ? "1" : "0";
                b.dataset.csBlocked = st.isBlockedByMe ? "1" : "0";
                b.textContent = st.isBlockedByMe ? "已拉黑" : (st.isMutual ? "互相关注" : (st.isFollowing ? "已关注" : "+ 关注"));
                b.className = `v2-btn ${st.isBlockedByMe ? "v2-btn-subtle" : ((st.isFollowing || st.isMutual) ? "v2-btn-tonal" : "v2-btn-primary")} v2-btn-sm`;
              },
            });
            return;
          }
          const r = await V2.api(`/api/v1/authors/${encodeURIComponent(tok)}/follow`, { method: "POST" });
          if (r.ok && r.data) {
            b.dataset.csFollowing = r.data.following ? "1" : "0";
            b.dataset.csMutual = r.data.isMutual ? "1" : "0";
            b.textContent = r.data.isMutual ? "互相关注" : (r.data.following ? "已关注" : "+ 关注");
            b.className = `v2-btn ${(r.data.following || r.data.isMutual) ? "v2-btn-tonal" : "v2-btn-primary"} v2-btn-sm`;
            V2.toast(r.data.isMutual ? "已互相关注，可自由私信" : "已关注该创作者");
          }
        };
      });
    }

    function paintResults() {
      const { kw, apps, themes, authors, appTotal, thTotal } = lastData;
      if (!kw) { tabsBox.innerHTML = ""; return; }
      tabsBox.innerHTML = `
        <div class="v2-seg">
          <button type="button" class="v2-seg-btn ${activeTab === "all" ? "active" : ""}" data-stab="all">综合</button>
          <button type="button" class="v2-seg-btn ${activeTab === "creators" ? "active" : ""}" data-stab="creators">创作者 (${authors.length})</button>
          <button type="button" class="v2-seg-btn ${activeTab === "apps" ? "active" : ""}" data-stab="apps">RPK 应用 (${appTotal})</button>
          <button type="button" class="v2-seg-btn ${activeTab === "themes" ? "active" : ""}" data-stab="themes">主题 (${thTotal})</button>
        </div>
      `;
      tabsBox.querySelectorAll("[data-stab]").forEach((b) => {
        b.onclick = () => { activeTab = b.dataset.stab; paintResults(); };
      });

      if (!apps.length && !themes.length && !authors.length) {
        resBox.innerHTML = `<div class="v2-empty"><div class="v2-empty-title">未找到与「${V2.esc(kw)}」相关的内容</div><div>试试更短的关键词，或搜索创作者昵称片段</div></div>`;
        return;
      }

      let html = "";
      if ((activeTab === "all" || activeTab === "creators") && authors.length) {
        const showList = activeTab === "all" ? authors.slice(0, 3) : authors;
        html += `
          <section class="v2-sec">
            <div class="v2-sec-head" style="margin-bottom:12px;">
              <h2 class="v2-sec-title">相关创作者 (${authors.length})</h2>
              ${(activeTab === "all" && authors.length > 3) ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-srch-all-creators">查看全部 ${authors.length} 位创作者 →</button>` : ""}
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              ${showList.map((a) => renderCreatorSearchCard(a, kw)).join("")}
            </div>
          </section>
        `;
      } else if (activeTab === "creators") {
        html += `<div class="v2-empty"><div class="v2-empty-title">未找到名称与「${V2.esc(kw)}」相似的创作者</div></div>`;
      }

      if ((activeTab === "all" || activeTab === "apps") && apps.length) {
        html += `<section class="v2-sec"><h2 class="v2-sec-title" style="margin-bottom:12px;">RPK 应用 (${appTotal})</h2><div class="v2-grid" id="v2-srch-apps">${apps.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>${appTotal > apps.length ? `<div style="text-align:center;margin-top:14px;"><button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-srch-more-apps" data-page="2">加载更多 RPK (${apps.length}/${appTotal})</button></div>` : ""}</section>`;
      } else if (activeTab === "apps") {
        html += `<div class="v2-empty"><div class="v2-empty-title">未找到相关 RPK 应用</div></div>`;
      }

      if ((activeTab === "all" || activeTab === "themes") && themes.length) {
        html += `<section class="v2-sec"><h2 class="v2-sec-title" style="margin-bottom:12px;">主题资源 (${thTotal})</h2><div class="v2-grid" id="v2-srch-themes">${themes.map((it, i) => V2.renderAppCard(it, i)).join("")}</div>${thTotal > themes.length ? `<div style="text-align:center;margin-top:14px;"><button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-srch-more-themes" data-page="2">加载更多主题 (${themes.length}/${thTotal})</button></div>` : ""}</section>`;
      } else if (activeTab === "themes") {
        html += `<div class="v2-empty"><div class="v2-empty-title">未找到相关主题资源</div></div>`;
      }

      resBox.innerHTML = html;
      bindCreatorCardEvents(resBox);
      const allCrBtn = resBox.querySelector("#v2-srch-all-creators");
      if (allCrBtn) allCrBtn.onclick = () => { activeTab = "creators"; paintResults(); };

      const moreAppsBtn = resBox.querySelector("#v2-srch-more-apps");
      if (moreAppsBtn) {
        moreAppsBtn.onclick = async () => {
          const pg = Number(moreAppsBtn.dataset.page || 2);
          moreAppsBtn.disabled = true;
          const mr = await V2.api(`/api/v1/rpk/catalog?q=${encodeURIComponent(kw)}&page=${pg}&pageSize=30`);
          if (seq && !V2.isRouteActive(seq)) return;
          const next = (mr.data && mr.data.items) || [];
          const grid = resBox.querySelector("#v2-srch-apps");
          if (grid && next.length) grid.insertAdjacentHTML("beforeend", next.map((it, i) => V2.renderAppCard(it, i)).join(""));
          const shown = grid ? grid.children.length : apps.length;
          if (shown >= appTotal || !next.length) moreAppsBtn.remove();
          else { moreAppsBtn.dataset.page = String(pg + 1); moreAppsBtn.textContent = `加载更多 RPK (${shown}/${appTotal})`; moreAppsBtn.disabled = false; }
        };
      }
      const moreThBtn = resBox.querySelector("#v2-srch-more-themes");
      if (moreThBtn) {
        moreThBtn.onclick = async () => {
          const pg = Number(moreThBtn.dataset.page || 2);
          moreThBtn.disabled = true;
          const mr = await V2.api(`/api/v1/catalog?category=all&q=${encodeURIComponent(kw)}&page=${pg}&pageSize=30`);
          if (seq && !V2.isRouteActive(seq)) return;
          const next = (mr.data && mr.data.items) || [];
          const grid = resBox.querySelector("#v2-srch-themes");
          if (grid && next.length) grid.insertAdjacentHTML("beforeend", next.map((it, i) => V2.renderAppCard(it, i)).join(""));
          const shown = grid ? grid.children.length : themes.length;
          if (shown >= thTotal || !next.length) moreThBtn.remove();
          else { moreThBtn.dataset.page = String(pg + 1); moreThBtn.textContent = `加载更多主题 (${shown}/${thTotal})`; moreThBtn.disabled = false; }
        };
      }
    }

    let sugSeq = 0;
    async function runSuggest(q) {
      const myS = ++sugSeq;
      const kw = String(q || "").trim();
      if (!kw) { hideSuggest(); return; }
      const r = await V2.api(`/api/v1/authors/search?q=${encodeURIComponent(kw)}&limit=5`);
      if (myS !== sugSeq || !sugBox) return;
      const list = (r.data && r.data.authors) || [];
      if (!list.length) { hideSuggest(); return; }
      sugBox.innerHTML = `
        <div class="tcs-suggest-head"><span>相似创作者联想</span><span>点击直达主页</span></div>
        ${list.map((a) => `
          <a href="#/author/${encodeURIComponent(a.publicId || a.token)}" class="tcs-suggest-row">
            ${V2.renderAvatar({ url: a.avatarUrl, fallback: a.avatarUrlFallback, headframeUrl: a.headframeUrl, size: 34 })}
            <div style="min-width:0;flex:1;">
              <div style="font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:5px;">
                <span>${highlightKw(a.nickname || "创作者", kw)}</span>
                ${V2.renderVBadge(a.badge, true)}
              </div>
              <div style="font-size:11.5px;color:var(--pm-ink3);">粉丝 ${V2.fmtNum(a.followersCount || 0)} · 作品 ${V2.fmtNum(a.worksCount || 0)}</div>
            </div>
            <span style="font-size:11.5px;color:var(--pm-accent);font-weight:700;">主页 →</span>
          </a>
        `).join("")}
      `;
      sugBox.classList.remove("hidden");
    }

    let searchSeq = 0;
    async function runSearch(q) {
      hideSuggest();
      const mySeq = ++searchSeq;
      const kw = String(q || "").trim();
      storeState.searchQ = kw;
      if (!kw) {
        tabsBox.innerHTML = "";
        resBox.innerHTML = `
          <div class="v2-empty">
            <div class="v2-empty-title">搜点什么？</div>
            <div>支持模糊检索任意创作者昵称、RPK 应用、表盘与全局字体</div>
            <div class="v2-chip-row wrap-tags" style="justify-content:center;margin-top:8px;">
              ${["Tovi工作室", "表盘", "字体", "工具", "游戏", "天气"].map((w) => `<button type="button" class="v2-chip" data-hotq="${w}">${w}</button>`).join("")}
            </div>
          </div>
        `;
        resBox.querySelectorAll("[data-hotq]").forEach((b) => {
          b.onclick = () => { inp.value = b.dataset.hotq; runSearch(b.dataset.hotq); };
        });
        return;
      }
      resBox.innerHTML = V2.skelGrid(6);
      const [r1, r2, r3] = await Promise.all([
        V2.api(`/api/v1/rpk/catalog?q=${encodeURIComponent(kw)}&page=1&pageSize=30`),
        V2.api(`/api/v1/catalog?category=all&q=${encodeURIComponent(kw)}&page=1&pageSize=30`),
        V2.api(`/api/v1/authors/search?q=${encodeURIComponent(kw)}&limit=24`)
      ]);
      if (mySeq !== searchSeq || (seq && !V2.isRouteActive(seq))) return;

      lastData = {
        kw,
        apps: (r1.data && r1.data.items) || [],
        themes: (r2.data && r2.data.items) || [],
        authors: (r3.data && (r3.data.authors || r3.data.items)) || [],
        appTotal: Number((r1.data && r1.data.total) || 0),
        thTotal: Number((r2.data && r2.data.total) || 0),
      };
      paintResults();
    }

    let timer = null;
    let sugTimer = null;
    inp.oninput = () => {
      if (clrBtn) clrBtn.classList.toggle("hidden", !inp.value);
      clearTimeout(sugTimer);
      sugTimer = setTimeout(() => runSuggest(inp.value), 180);
      clearTimeout(timer);
      timer = setTimeout(() => runSearch(inp.value), 420);
    };
    inp.onkeydown = (e) => { if (e.key === "Enter") { clearTimeout(timer); clearTimeout(sugTimer); runSearch(inp.value); } };
    stage.querySelector("#v2-srch-go").onclick = () => runSearch(inp.value);
    runSearch(initQ);
  }

  function resetBatchState() {
    storeState.batchMode = false;
    if (storeState.batchIds && storeState.batchIds.clear) storeState.batchIds.clear();
  }

  V2.store = { renderDiscover, renderApps, renderThemes, renderRanks, renderSearch, resetBatchState };
})();
