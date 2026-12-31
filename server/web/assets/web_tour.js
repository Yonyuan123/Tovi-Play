// Tovi Play Web Dedicated Interactive Spotlight Onboarding Tour (v5.0.0 Incremental Update)
// Returning users who completed v4.6.1 ONLY see the newly added v5.0.0 feature steps;
// Brand-new users see the complete guide from step 1; Settings review mode shows all steps & allows skipping/closing.
(function () {
  const LEGACY_DONE_KEY = "tovi_web_tour_v461_done";
  const DONE_KEY = "tovi_web_tour_v500_done";
  const STEP_KEY = "tovi_web_tour_v500_step";

  function pickVisible(selectors) {
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width > 4 && r.height > 4 && cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0") {
          return el;
        }
      } catch (_) {}
    }
    return null;
  }

  const STEPS = [
    {
      badge: "第 1 步 · 欢迎导览",
      title: "欢迎来到 Tovi Play 网页端！",
      body: "本网页端新手教程与手表端相互独立，接下来将用聚光灯精准指向网页端各核心功能区（支持电脑与手机浏览器自适应）。首次进入须完整浏览至最后一页方可关闭；日后可在「设置」中随时重新打开并自由跳过。",
      selectors: [".topbar-brand"],
      placement: "bottom"
    },
    {
      badge: "第 2 步 · 双频道切换",
      title: "顶部「主题 ↔ 应用」双频道一键切换",
      body: "点击这里可随时在「个性主题大厅（表盘、图标、全局中文字体、头像框、壁纸、个人中心背景）」与「RPK 快应用商店」之间无缝切换，两套频道数据独立且账号互通。",
      selectors: [".tp-store-switcher"],
      placement: "bottom"
    },
    {
      badge: "第 3 步 · 大厅与搜作者",
      title: "资源大厅、搜索与「搜作者直达卡片」",
      body: "在大厅中可按分类、标签与排序筛选资源；在搜索框输入创作者名称后，搜索框下方会自动弹出该作者的专属卡片，点击即可直达其个人主页并筛选对方的 RPK 与主题作品。",
      selectors: ["#lobby-search", "#rpk-search", "#nav-rail mdui-navigation-rail-item[value='lobby']", "#nav-bar mdui-navigation-bar-item[value='lobby']"],
      placement: "bottom"
    },
    {
      badge: "第 4 步 · 综合热度榜",
      title: "全站双频道热度排行榜",
      body: "「热度榜」聚合展示本周综合热度最高的前三甲及全站榜单，涵盖主题与 RPK 两大频道，可直观查看热度值、评分与下载量，点击任意条目直接打开作品详情。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='rank']", "#nav-bar mdui-navigation-bar-item[value='rank']"],
      placement: "right"
    },
    {
      badge: "第 5 步 · 创作工坊",
      title: "高自由度 DIY 创作工坊",
      body: "在「创作工坊」中，你可以高度自定义表盘布局、桌面图标与视觉组件，同时支持直接编辑底层代码参数，并实时预览智能手表实机效果与一键生成可安装资源包。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='diy']", "#nav-bar mdui-navigation-bar-item[value='diy']"],
      placement: "right"
    },
    {
      badge: "第 6 步 · 发布与校验",
      title: "作品上传、RPK 自动解析与 7000+ 字字体编译",
      body: "「上传校验」支持发布主题与 RPK 快应用：上传 RPK 时会自动识别包名、应用图标与版本号并支持上传最多 10 张截图；上传 TTF/OTF 字体时服务端会自动编译为 7000+ 字全局中文字库并严守固件体积安全线。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='upload']", "#nav-bar mdui-navigation-bar-item[value='upload']"],
      placement: "right",
      ver: 1
    },
    {
      badge: "第 7 步 · 消息与安全助手",
      title: "消息中心、官方公告与 Tovi 安全助手",
      body: "「消息」汇总了官方更新公告、作品催更提醒、评论二级回复、作品审核结果以及 Tovi 安全助手推送的风控通知；未读时图标上会自动亮起红点提示。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='messages']", "#nav-bar mdui-navigation-bar-item[value='messages']"],
      placement: "right"
    },
    {
      badge: "第 8 步 · 个人中心与装扮",
      title: "个人主页、默认官方头像框与 100 枚表情简介",
      body: "在「个人中心」可自定义唯一昵称、带 100 枚 Google Noto 表情的个人简介、网页背景、每日陪伴打卡（Lv1~Lv6），并可管理全站头像框（默认自动同步手表系统默认头像框，支持切换商店框、恢复默认或关闭）。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='profile']", "#nav-bar mdui-navigation-bar-item[value='profile']"],
      placement: "right"
    },
    {
      badge: "第 9 步 · 互动与维权举报",
      title: "详情推送、100 枚表情评论与作品举报系统",
      body: "点开任意主题或 RPK 卡片，可一键推送至绑定的手表、提交多机型实测反馈、使用 100 枚 Google Noto 表情或任意系统输入法表情互动评论；若发现侵权或恶意代码，可点「举报作品」多选理由并上传证据截图交由 AI 预审与人工判决。",
      selectors: ["#lobby-grid", "#rpk-grid", "#view-lobby", ".tovi-topbar"],
      placement: "center"
    },
    {
      badge: "第 10 步 · 认证与申诉",
      title: "官方/开发者认证与子管理员招募",
      body: "「认证申请」支持申报优质创作者、认证开发者、核心认证、超严谨 1 级「官方认证」（仅超级管理员审批）以及高安全后台子管理员；若作品遭遇误判或恶意举报，可在「设置」打开「被下架作品申诉入口」提交反证。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='apply']", "#nav-bar mdui-navigation-bar-item[value='apply']"],
      placement: "right"
    },
    {
      badge: "第 11 步 · 顶部快捷操作",
      title: "外观配色、深浅色与多手表管理",
      body: "右上角工具栏支持随时切换浅色/深色模式、更换 Material Design 3 主题色、查看机型兼容指南，以及绑定多台手表并在顶部标签中快速切换当前推送目标。",
      selectors: [".topbar-actions"],
      placement: "bottom"
    },
    {
      badge: "第 12 步 · 设置与重温",
      title: "设置中心（随时可重温本教程）",
      body: "在「设置」中可管理登录密码、QQ 邮箱验证、2FA 动态令牌、语言与阅读字号、通知偏好与作品申诉；日后随时可重温本引导（重温模式支持随时跳过或退出）。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='settings']", "#nav-bar mdui-navigation-bar-item[value='settings']"],
      placement: "right",
      ver: 1
    },
    {
      badge: "v5.0 新增 · 创作者面板",
      title: "全新「创作者数据面板」上线",
      body: "点击侧边栏「数据面板」或在设置中进入，即可通过动态折线图查看近 7 天或近 30 天的作品浏览、下载、点赞、评论与催更趋势，并逐项查看每款作品的催更数、评分与作品 ID。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='creator']", "#view-creator", ".topbar-brand"],
      placement: "right",
      ver: 2
    },
    {
      badge: "v5.0 新增 · 5 国语言切换",
      title: "全站 5 种语言实时切换（含作品与评论译文）",
      body: "点击顶部国旗语言菜单，即可在简体中文、繁體中文、English、日本語、한국어之间一键切换，网站界面、协议条款乃至作品标题、简介、评论与作者名均可自动译文展示，并支持随时切换「显示原文」。",
      selectors: ["#tovi-lang-dd", ".topbar-actions"],
      placement: "bottom",
      ver: 2
    },
    {
      badge: "v5.0 新增 · 精细通知与作品编号",
      title: "分类互动提醒、可复制作品 ID 与生态合作",
      body: "点赞、评论、回复、催更与评分现均在消息中心以独立彩色标签精准通知；任意作品详情均已展示可一键复制的作品 ID（便于申诉与反馈）；同时新增生态合作推荐与强化未成年人保护巡逻机制。",
      selectors: ["#nav-rail mdui-navigation-rail-item[value='messages']", "#tovi-novastore-banner", ".topbar-brand"],
      placement: "bottom",
      ver: 2
    }
  ];

  let activeSteps = STEPS;
  let overlay = null;
  let spotEl = null;
  let cardEl = null;
  let activeIdx = 0;
  let reviewMode = false;
  let deltaMode = false;
  let active = false;

  function ensureDom() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.id = "tovi-web-tour-root";
    overlay.className = "tovi-tour-root hidden";
    overlay.innerHTML = `
      <div class="tovi-tour-backdrop" id="tovi-tour-backdrop"></div>
      <div class="tovi-tour-spotlight" id="tovi-tour-spotlight"></div>
      <div class="tovi-tour-card" id="tovi-tour-card" role="dialog" aria-modal="true">
        <div class="tovi-tour-head">
          <span class="tovi-tour-badge" id="tovi-tour-badge"></span>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="tovi-tour-count" id="tovi-tour-count"></span>
            <button type="button" class="tovi-tour-close hidden" id="tovi-tour-close" title="退出教程">×</button>
          </div>
        </div>
        <div class="tovi-tour-prog-track"><div class="tovi-tour-prog-fill" id="tovi-tour-prog"></div></div>
        <h3 class="tovi-tour-title" id="tovi-tour-title"></h3>
        <p class="tovi-tour-body" id="tovi-tour-body"></p>
        <div class="tovi-tour-hint" id="tovi-tour-hint"></div>
        <div class="tovi-tour-actions">
          <button type="button" class="tovi-tour-btn ghost hidden" id="tovi-tour-skip">跳过教程</button>
          <div style="flex:1;"></div>
          <button type="button" class="tovi-tour-btn tonal" id="tovi-tour-prev">上一步</button>
          <button type="button" class="tovi-tour-btn primary" id="tovi-tour-next">下一步</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    spotEl = document.getElementById("tovi-tour-spotlight");
    cardEl = document.getElementById("tovi-tour-card");

    document.getElementById("tovi-tour-prev").onclick = () => {
      if (activeIdx > 0) renderStep(activeIdx - 1);
    };
    document.getElementById("tovi-tour-next").onclick = () => {
      if (activeIdx < activeSteps.length - 1) {
        renderStep(activeIdx + 1);
      } else {
        finishTour();
      }
    };
    document.getElementById("tovi-tour-skip").onclick = () => {
      if (reviewMode) closeTour();
    };
    document.getElementById("tovi-tour-close").onclick = () => {
      if (reviewMode) closeTour();
    };
    document.getElementById("tovi-tour-backdrop").onclick = () => {
      if (reviewMode) closeTour();
    };
    document.addEventListener("keydown", (e) => {
      if (!active) return;
      if (e.key === "Escape") {
        if (reviewMode) closeTour();
        else { e.preventDefault(); e.stopPropagation(); }
      }
    }, true);
    window.addEventListener("resize", () => { if (active) positionCardAndSpotlight(); }, { passive: true });
    window.addEventListener("scroll", () => { if (active) positionCardAndSpotlight(); }, { passive: true });
  }

  function positionCardAndSpotlight() {
    if (!active || !spotEl || !cardEl) return;
    const step = activeSteps[activeIdx] || activeSteps[0];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 768;
    const target = step.placement === "center" ? null : pickVisible(step.selectors || []);

    if (target) {
      const r = target.getBoundingClientRect();
      const pad = 6;
      const sx = Math.max(4, r.left - pad);
      const sy = Math.max(4, r.top - pad);
      const sw = Math.min(vw - sx - 4, r.width + pad * 2);
      const sh = Math.min(vh - sy - 4, r.height + pad * 2);
      spotEl.style.display = "block";
      spotEl.style.left = sx + "px";
      spotEl.style.top = sy + "px";
      spotEl.style.width = sw + "px";
      spotEl.style.height = sh + "px";

      if (isMobile) {
        const topbarEl = document.getElementById("tovi-topbar");
        const topClear = topbarEl ? Math.max(72, Math.ceil(topbarEl.getBoundingClientRect().bottom) + 8) : 98;
        const botClear = 84;
        cardEl.style.width = Math.min(360, vw - 24) + "px";
        cardEl.style.left = Math.max(12, Math.round((vw - Math.min(360, vw - 24)) / 2)) + "px";
        const cardH = cardEl.offsetHeight || 250;
        if (r.top > vh * 0.55) {
          cardEl.style.top = Math.max(topClear, Math.min(r.top - cardH - 16, vh - cardH - botClear)) + "px";
        } else {
          cardEl.style.top = Math.min(vh - cardH - botClear, Math.max(r.bottom + 14, topClear)) + "px";
        }
      } else {
        const cw = Math.min(400, vw - 32);
        cardEl.style.width = cw + "px";
        const ch = cardEl.offsetHeight || 240;
        let cx = r.right + 16;
        let cy = r.top;
        if (step.placement === "bottom" || cx + cw > vw - 16) {
          cx = Math.max(16, Math.min(r.left, vw - cw - 16));
          cy = r.bottom + 16;
        }
        if (cy + ch > vh - 16) {
          cy = Math.max(16, r.top - ch - 16);
        }
        if (cy < 16) cy = Math.max(16, Math.round((vh - ch) / 2));
        cardEl.style.left = Math.round(cx) + "px";
        cardEl.style.top = Math.round(cy) + "px";
      }
    } else {
      spotEl.style.display = "none";
      const cw = Math.min(420, vw - 24);
      cardEl.style.width = cw + "px";
      const ch = cardEl.offsetHeight || 250;
      cardEl.style.left = Math.round((vw - cw) / 2) + "px";
      cardEl.style.top = Math.max(20, Math.round((vh - ch) / 2)) + "px";
    }
  }

  function renderStep(idx) {
    activeIdx = Math.max(0, Math.min(activeSteps.length - 1, idx));
    const step = activeSteps[activeIdx];
    const isLast = activeIdx === activeSteps.length - 1;
    if (!reviewMode) {
      try { localStorage.setItem(STEP_KEY, String(activeIdx)); } catch (_) {}
    }
    document.getElementById("tovi-tour-badge").textContent = step.badge;
    document.getElementById("tovi-tour-count").textContent = `${activeIdx + 1} / ${activeSteps.length}`;
    document.getElementById("tovi-tour-prog").style.width = `${Math.round(((activeIdx + 1) * 100) / activeSteps.length)}%`;
    document.getElementById("tovi-tour-title").textContent = step.title;
    document.getElementById("tovi-tour-body").textContent = step.body;
    document.getElementById("tovi-tour-hint").textContent = reviewMode
      ? "当前为设置重温模式：可随时点击「跳过教程」或右上角 × 退出。"
      : (deltaMode
        ? "v5.0.0 新功能增量引导：老用户仅需快速了解本次新增功能，完成后不再弹出。"
        : "首次进入完整引导：请完整浏览至最后一页，完成后后续不再重复弹出。");

    document.getElementById("tovi-tour-skip").classList.toggle("hidden", !reviewMode);
    document.getElementById("tovi-tour-close").classList.toggle("hidden", !reviewMode);
    const prevBtn = document.getElementById("tovi-tour-prev");
    prevBtn.disabled = activeIdx === 0;
    prevBtn.style.opacity = activeIdx === 0 ? "0.45" : "1";
    const nextBtn = document.getElementById("tovi-tour-next");
    nextBtn.textContent = isLast ? (reviewMode ? "完成并退出" : "我已了解，开始使用") : "下一步";

    const target = step.placement === "center" ? null : pickVisible(step.selectors || []);
    if (target && typeof target.scrollIntoView === "function") {
      try { target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" }); } catch (_) {}
    }
    requestAnimationFrame(positionCardAndSpotlight);
    setTimeout(positionCardAndSpotlight, 120);
  }

  function start(isReview) {
    ensureDom();
    reviewMode = Boolean(isReview);
    const completedLegacy = !reviewMode && localStorage.getItem(LEGACY_DONE_KEY) === "1" && localStorage.getItem(DONE_KEY) !== "1";
    deltaMode = completedLegacy;
    activeSteps = deltaMode ? STEPS.filter((s) => Number(s.ver || 1) >= 2) : STEPS;
    if (!activeSteps.length) activeSteps = STEPS;
    active = true;
    overlay.classList.remove("hidden");
    let startAt = 0;
    if (!reviewMode) {
      try {
        const saved = parseInt(localStorage.getItem(STEP_KEY) || "0", 10);
        if (!isNaN(saved) && saved >= 0 && saved < activeSteps.length) startAt = saved;
      } catch (_) {}
    }
    renderStep(startAt);
  }

  function closeTour() {
    active = false;
    if (overlay) overlay.classList.add("hidden");
  }

  function finishTour() {
    if (!reviewMode) {
      try {
        localStorage.setItem(LEGACY_DONE_KEY, "1");
        localStorage.setItem(DONE_KEY, "1");
        localStorage.setItem(STEP_KEY, String(activeSteps.length - 1));
      } catch (_) {}
    }
    closeTour();
  }

  function maybeAutoStartMandatory() {
    if (active) return;
    try {
      if (localStorage.getItem(DONE_KEY) === "1") return;
    } catch (_) {
      return;
    }
    const shell = document.getElementById("app-shell");
    if (!shell || shell.classList.contains("hidden")) return;
    const guestSb = document.getElementById("sb-guest-banner");
    if (guestSb && !guestSb.classList.contains("hidden")) return;
    setTimeout(() => {
      const g2 = document.getElementById("sb-guest-banner");
      if (g2 && !g2.classList.contains("hidden")) return;
      if (!active && shell && !shell.classList.contains("hidden")) {
        start(false);
      }
    }, 450);
  }

  function bootWebTour() {
    const shell = document.getElementById("app-shell");
    if (shell) {
      const obs = new MutationObserver(() => maybeAutoStartMandatory());
      obs.observe(shell, { attributes: true, attributeFilter: ["class"] });
      maybeAutoStartMandatory();
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootWebTour);
  } else {
    bootWebTour();
  }

  window.ToviWebTour = {
    start,
    close: closeTour,
    stepsCount: STEPS.length,
    isDone: () => { try { return localStorage.getItem(DONE_KEY) === "1"; } catch (_) { return false; } },
  };
})();
