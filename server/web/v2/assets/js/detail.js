/* ==========================================================================
   Tovi Play 2.0 — Full-Page Immersive Google Play Detail View (v2.1)
   100% Backend-Aligned APIs + Emoji/Reply/Image Comments + Real Rating Bars +
   Combo Parts + Links + Full Beta/Price Controls + Evidence Report/Appeal
   ========================================================================== */
(function () {
  "use strict";
  const V2 = window.ToviV2;

  let _stickyObserver = null;

  function cleanupDetailObserver() {
    if (_stickyObserver) {
      _stickyObserver.disconnect();
      _stickyObserver = null;
    }
    V2.hideStickyBar();
  }

  function renderRatingBars(breakdown, total) {
    const tot = Math.max(0, Number(total || 0));
    return [5, 4, 3, 2, 1].map((s) => {
      const cnt = Number((breakdown && breakdown[String(s)]) || 0);
      const pct = tot > 0 ? Math.round((cnt / tot) * 100) : 0;
      return `
        <div class="v2-rbar-row">
          <span class="tabular" style="width:12px;">${s}</span>
          <div class="v2-rbar-track"><div class="v2-rbar-fill" style="width:${pct}%"></div></div>
          <span class="tabular" style="width:26px;text-align:right;font-size:11px;">${cnt}</span>
        </div>
      `;
    }).join("");
  }

  async function renderDetail(stage, storeHint, itemId, seq) {
    V2.updateNavHighlight(storeHint === "rpk" ? "apps" : "themes");
    cleanupDetailObserver();

    stage.innerHTML = `
      <div class="v2-det-backbar">
        <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-det-back">${V2.icon("chev_left", 16)}<span>返回</span></button>
      </div>
      <div class="v2-skel" style="height:260px;border-radius:var(--r-xl);margin-bottom:20px;"></div>
      <div class="v2-skel" style="height:180px;border-radius:var(--r-lg);"></div>
    `;
    stage.querySelector("#v2-det-back").onclick = () => V2.goBack("#/discover");

    const isRpkGuess = storeHint === "rpk" || String(itemId || "").startsWith("rpk_");
    const ep = (isRpkGuess ? "/api/v1/rpk/item/" : "/api/v1/items/") + encodeURIComponent(itemId);
    const { ok, data } = await V2.api(ep);
    if (seq && !V2.isRouteActive(seq)) return;

    if (!ok || !data || !data.item) {
      stage.innerHTML = `
        <div class="v2-det-backbar"><button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-det-back">${V2.icon("chev_left", 16)}<span>返回</span></button></div>
        <div class="v2-empty"><div class="v2-empty-title">无法加载作品详情</div><div>${V2.esc((data && data.error) || "该作品可能已下架或仅作者可见")}</div></div>
      `;
      stage.querySelector("#v2-det-back").onclick = () => V2.goBack("#/discover");
      return;
    }

    const it = data.item;
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    const iconSrc = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
    const previews = isRpk && Array.isArray(it.previewImages) ? it.previewImages : [];
    const rpkVersions = isRpk && Array.isArray(it.versions) ? it.versions : [];
    const cs = it.compatSummary || it.feedback || { okCount: 0, failCount: 0, byModel: [], byMethod: [] };
    const price = Math.max(0, Number(it.creditPrice || 0));
    const needBuy = price > 0 && !it.unlocked && !it.isOwner;
    const isFav = V2.state.favorites.includes(it.id);
    let isLiked = Boolean(it.liked || it.isLiked);
    let likeCnt = Number(it.likes || 0);
    const dlCnt = Number(it.downloads || 0);
    const ratingCnt = Number(it.ratingCount || 0);
    const ratingAvg = ratingCnt > 0 ? Number(it.ratingAvg || 0).toFixed(1) : "暂无";
    const myRating = Number(it.myRating || 0);
    const catLbl = isRpk ? (it.rpkCategoryLabel || "快应用") : (V2.CAT_LABELS[it.category] || "主题");
    const webDlBlocked = Boolean((it.allowWebDownload === false && !it.isOwner) || it.webDownloadBlocked);
    const dlUrl = it.rpkUrl || it.resUrl || it.downloadUrl || "";
    const descText = it.desc || it.description || "";
    const relatedLinks = Array.isArray(it.relatedLinks || it.links) ? (it.relatedLinks || it.links) : [];

    // Taken down author alert
    const takenDownHtml = it.isTakenDown
      ? `<div class="v2-card" style="background:var(--danger-soft);box-shadow:inset 0 0 0 1px rgba(217,48,37,0.28);">
           <div style="font-weight:700;color:var(--danger);margin-bottom:4px;">该作品已被后台下架（当前仅作者本人可见）</div>
           <div style="font-size:13.5px;color:var(--ink-primary);margin-bottom:12px;">下架原因：${V2.esc(it.takedownReason || "平台合规审核下架")}</div>
           <div style="display:flex;gap:8px;flex-wrap:wrap;">
             <button type="button" class="v2-btn v2-btn-danger v2-btn-sm" id="v2-det-appeal-btn">发起正式申诉</button>
             <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-det-reup-btn">整改后重新提交</button>
           </div>
         </div>`
      : "";

    // Beta owner bar (full controls: copy, regen, whitelist, graduate OR enable beta)
    const betaInfo = it.betaInfo || null;
    const isBeta = Boolean(it.isBeta || (betaInfo && betaInfo.enabled));
    const betaHtml = it.isOwner
      ? (isBeta
        ? `<div class="v2-card" style="background:var(--purple-soft);box-shadow:inset 0 0 0 1px rgba(124,58,237,0.28);">
             <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
               <div>
                 <div style="font-weight:700;color:var(--purple);">灰度内测中 · 测试人数 ${Number((betaInfo && betaInfo.testerCount) || 0)}</div>
                 <div style="font-size:13px;margin-top:4px;">邀请码：<code id="v2-beta-code-val" style="font-family:var(--font-mono);font-weight:700;">${V2.esc((betaInfo && betaInfo.inviteCode) || "-")}</code></div>
               </div>
               <div style="display:flex;gap:6px;flex-wrap:wrap;">
                 <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-beta-copy">复制码</button>
                 <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-beta-regen">换新码</button>
                 <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-beta-wl">白名单</button>
                 <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-beta-grad">一键转正公开</button>
               </div>
             </div>
           </div>`
        : "")
      : (isBeta ? `<div class="v2-card" style="background:var(--purple-soft);color:var(--purple);font-size:13.5px;font-weight:600;">您正在体验「灰度内测版本」，欢迎点击下方「向作者反馈」提交实机意见。</div>` : "");

    // Screenshot Gallery (Precision watch-bezel framing for crisp hardware showcase)
    const galleryHtml = previews.length
      ? `<div class="v2-card">
           <div class="v2-card-h"><span>应用截图</span><span style="font-size:12px;font-weight:500;color:var(--ink-tertiary);">${previews.length} 张 · 点击全屏缩放</span></div>
           <div class="v2-gallery" id="v2-det-gallery">
             ${previews.map((p, i) => `<div class="v2-shot-frame" data-gidx="${i}"><img class="v2-shot" src="${V2.esc(p.thumbUrl || p.webUrl || p.watchUrl || "")}" alt="截图 ${i + 1}" /></div>`).join("")}
           </div>
         </div>`
      : (!isRpk && it.previewUrl ? `<div class="v2-card"><div class="v2-card-h"><span>高清预览图</span></div><div class="v2-shot-frame" data-single-prev="1" style="display:inline-flex;"><img class="v2-shot" src="${V2.esc(it.previewUrl)}" data-fb="${V2.esc(it.previewUrlFallback || "")}" style="height:220px;" alt="" /></div></div>` : "");

    // Font Live Tester
    const fontHtml = Number(it.resType) === 19
      ? `<div class="v2-card">
           <div class="v2-card-h"><span>字体实时试写</span></div>
           <div class="v2-chip-row" style="margin-bottom:10px;">
             ${["Tovi 个性字体 12:30", "12:35 星期五 晴", "春眠不觉晓 处处闻啼鸟", "电量 98% · 步数 6420"].map((t) => `<button type="button" class="v2-chip" data-fpre="${V2.esc(t)}">${V2.esc(t.slice(0, 8))}</button>`).join("")}
           </div>
           <input type="text" class="v2-input" id="v2-font-inp" value="Tovi 个性字体 12:30" maxlength="24" style="margin-bottom:12px;" />
           <img id="v2-font-img" src="/api/v1/font/preview?id=${encodeURIComponent(it.id)}&text=${encodeURIComponent("Tovi 个性字体 12:30")}" style="width:100%;max-height:150px;object-fit:contain;border-radius:var(--r-sm);background:var(--bg-subtle);" alt="字体预览" />
         </div>`
      : "";

    // Combo Parts Breakdown
    const comboHtml = (it.isCombo && Array.isArray(it.parts) && it.parts.length)
      ? `<div class="v2-card">
           <div class="v2-card-h"><span>套装包含部件 (${it.parts.length} 件)</span></div>
           <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;">
             ${it.parts.map((pt) => `
               <a href="#/item/theme/${encodeURIComponent(pt.id)}" style="display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:var(--r-sm);background:var(--bg-subtle);">
                 <img src="${V2.esc(pt.previewUrl || "/assets/logo_128.png")}" data-fb="${V2.esc(pt.previewUrlFallback || "")}" style="width:40px;height:40px;border-radius:9px;object-fit:cover;flex-shrink:0;" alt="" />
                 <div style="min-width:0;">
                   <div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(pt.name)}</div>
                   <div style="font-size:11.5px;color:var(--ink-secondary);">${V2.esc(V2.CAT_LABELS[pt.category] || pt.category)} · ${Number(pt.sizeKb || 0)}KB</div>
                 </div>
               </a>
             `).join("")}
           </div>
         </div>`
      : "";

    // Related Links display (with safe link inspector + URL subtitle + copy)
    const linksHtml = relatedLinks.length
      ? `<div class="v2-card">
           <div class="v2-card-h"><span>相关链接</span><span style="font-size:12px;font-weight:500;color:var(--ink-tertiary);">${relatedLinks.length} 条</span></div>
           <div style="display:flex;flex-direction:column;gap:8px;">
             ${relatedLinks.map((lk) => {
               const u = String(lk.url || "");
               const host = u.replace(/^https?:\/\//i, "").split("/")[0] || u;
               return `
                 <div style="display:flex;align-items:center;gap:6px;">
                   <button type="button" class="v2-row-btn" data-safe-url="${V2.esc(u)}" style="flex:1;min-width:0;border:1px solid var(--border-hairline);border-radius:var(--r-sm);min-height:46px;padding:8px 12px;">
                     <span style="display:flex;align-items:center;gap:10px;min-width:0;">
                       ${V2.icon("link", 16)}
                       <span style="min-width:0;text-align:left;">
                         <b style="display:block;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(lk.label || lk.title || host)}</b>
                         <span style="display:block;font-size:11.5px;color:var(--ink-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(host)}</span>
                       </span>
                     </span>
                     ${V2.icon("external", 15)}
                   </button>
                   <button type="button" class="v2-icon-btn" data-copy-link="${V2.esc(u)}" title="复制链接" style="width:40px;height:40px;min-width:40px;">${V2.icon("copy", 15)}</button>
                 </div>
               `;
             }).join("")}
           </div>
         </div>`
      : "";

    // RPK Version History
    const historyHtml = isRpk
      ? `<div class="v2-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
           <div>
             <div style="font-size:15.5px;font-weight:700;">RPK 历史版本 (${rpkVersions.length})</div>
             <div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">${rpkVersions.length ? (it.allowHistoryDownload === false ? "作者未公开历史版本下载，可查看迭代记录" : "点击进入二级清单查看全部旧版详情与下载") : "当前为首发版本，暂无更早历史"}</div>
           </div>
           <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-open-hist" ${rpkVersions.length ? "" : "disabled"}>${V2.icon("history", 16)}<span>查看历史版本</span></button>
         </div>`
      : "";

    // Owner management card (Full v1 parity: Update, Price, Links, Download Policy, History Policy, Beta toggle, Remix toggle, Delete with confirm)
    const ownerCardHtml = it.isOwner
      ? `<div class="v2-card">
           <div class="v2-card-h"><span>创作者管理</span></div>
           <div style="display:flex;gap:8px;flex-wrap:wrap;">
             <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-own-upd">${isRpk ? "发布新版本" : "更新主题包"}</button>
             <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-own-price">定价 (${price} C)</button>
             <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-own-links">编辑相关链接</button>
             <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-own-dlpol">${it.allowWebDownload === false ? "开启官网下载" : "关闭官网下载"}</button>
             ${isRpk ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-own-histpol">${it.allowHistoryDownload === false ? "公开历史下载" : "隐藏历史下载"}</button>` : ""}
             ${!isBeta ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-own-beta-on">转入灰度内测</button>` : ""}
             ${!isRpk && it.hasProject ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-own-remix">${it.allowRemix === false ? "允许社区复刻" : "禁止社区复刻"}</button>` : ""}
             <button type="button" class="v2-btn v2-btn-danger v2-btn-sm" id="v2-own-del">下架作品</button>
           </div>
         </div>`
      : "";

    const sideInfoHtml = `
      <div class="v2-card">
        <div class="v2-card-h">
          <span>作品信息</span>
          <button type="button" class="v2-chip" id="v2-copy-wid" style="min-height:26px;font-size:11.5px;padding:0 9px;font-family:var(--font-mono);" title="复制作品 ID">${V2.icon("copy", 12)}<span>${V2.esc(it.id)}</span></button>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;font-size:13.5px;">
          <div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">分类</span><b>${V2.esc(catLbl)}</b></div>
          ${it.workAuthor && it.workAuthor !== it.author ? `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">原作者</span><b>${V2.esc(it.workAuthor)}</b></div>` : ""}
          ${isRpk ? `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">包名</span><span style="font-family:var(--font-mono);font-size:12px;word-break:break-all;text-align:right;">${V2.esc(it.packageName || "-")}</span></div>` : ""}
          ${isRpk ? `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">版本</span><b class="tabular">v${V2.esc(it.versionName || "1.0")} (${Number(it.versionCode || 1)})</b></div>` : ""}
          <div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">体积</span><b class="tabular">${V2.fmtSize(it.sizeBytes, it.sizeKb)}</b></div>
          ${Number(it.hotScore || 0) > 0 ? `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">综合热度</span><b class="tabular">${Number(it.hotScore).toFixed(1)}</b></div>` : ""}
          ${Number(it.urges || 0) > 0 ? `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">收到催更</span><b class="tabular">${Number(it.urges)} 次</b></div>` : ""}
          <div style="display:flex;justify-content:space-between;gap:8px;"><span style="color:var(--ink-secondary);">更新时间</span><span>${V2.esc(it.updatedAtText || it.createdAtText || "-")}</span></div>
        </div>
        ${isRpk && (it.recommendChunkedWrite || Number(it.sizeBytes || 0) >= 1048576) ? `
          <div style="margin-top:12px;padding:10px 12px;border-radius:var(--r-sm);background:var(--warn-soft);color:var(--warn);font-size:12.5px;line-height:1.55;">
            包体超过 1 MB，推荐在手表端使用「方式 4 · 云端分片直写」安装，避免手表内存不足。
          </div>
        ` : ""}
        ${Array.isArray(it.checks) && it.checks.length ? `
          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--divider);">
            <div style="font-size:12.5px;font-weight:600;margin-bottom:6px;">固件安全预检</div>
            <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink-secondary);">
              ${it.checks.slice(0, 6).map((ck) => `<div>✓ ${V2.esc(typeof ck === "string" ? ck : (ck.label || ck.msg || ck.name || ""))}</div>`).join("")}
            </div>
          </div>
        ` : ""}
        ${isRpk && Array.isArray(it.permissions) && it.permissions.length ? `
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--divider);">
            <div style="font-size:13px;font-weight:700;margin-bottom:8px;">声明权限</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">${it.permissions.map((p) => `<span class="v2-chip" style="min-height:28px;font-size:11.5px;padding:0 10px;">${V2.esc(p)}</span>`).join("")}</div>
          </div>
        ` : ""}
      </div>

      ${linksHtml}

      <div class="v2-card">
        <div class="v2-card-h"><span>互助与治理</span></div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm v2-btn-block" id="v2-det-cfb">${V2.icon("chat", 16)}<span>向作者反馈问题 / 建议</span></button>
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm v2-btn-block" id="v2-det-urge">${V2.icon("bell", 16)}<span>催促作者更新${Number(it.urges || 0) > 0 ? ` (${Number(it.urges)})` : ""}</span></button>
          <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm v2-btn-block" id="v2-det-report" style="color:var(--danger);">${V2.icon("flag", 16)}<span>举报违规作品</span></button>
        </div>
      </div>
    `;

    // Compat section
    const totFb = Number(cs.okCount || 0) + Number(cs.failCount || 0);
    const okPct = totFb > 0 ? Math.round((Number(cs.okCount || 0) / totFb) * 100) : 100;
    const compatHtml = `
      <div class="v2-card">
        <div class="v2-card-h">
          <span>实机兼容验证</span>
          <span class="tabular" style="font-size:12.5px;color:var(--ok);">${totFb > 0 ? `${okPct}% 实测可用 (${cs.okCount}✓ / ${cs.failCount}✗)` : "暂无异常报告"}</span>
        </div>
        ${cs.riskBanner ? `<div style="padding:10px 12px;border-radius:var(--r-sm);background:var(--danger-soft);color:var(--danger);font-size:13px;font-weight:600;margin-bottom:12px;">${V2.esc(cs.riskBanner)}</div>` : ""}
        ${Array.isArray(cs.byModel) && cs.byModel.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${cs.byModel.map((m) => `<span class="v2-chip" style="min-height:30px;font-size:12px;">${V2.esc(m.model || m.label)} · ${m.ok}✓/${m.fail}✗</span>`).join("")}</div>` : ""}
        ${isRpk && Array.isArray(cs.byMethod) && cs.byMethod.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">${cs.byMethod.map((mt) => `<span class="v2-chip" style="min-height:28px;font-size:11.5px;">${V2.esc(mt.label)} · ${mt.ok}✓/${mt.fail}✗</span>`).join("")}</div>` : ""}
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${isRpk ? V2.ui.selectHtml({
            id: "v2-fb-method",
            compact: true,
            options: [
              { value: "3", label: "方式3 · 本地解压直写" },
              { value: "4", label: "方式4 · 云端分片直写" },
              { value: "1", label: "方式1 · 系统安装器" },
              { value: "2", label: "方式2 · 缓存安装器" }
            ]
          }) : ""}
          <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-fb-ok">${V2.icon("check", 16)}<span>实测可用</span></button>
          <button type="button" class="v2-btn v2-btn-outline v2-btn-sm" id="v2-fb-fail">反馈闪退 / 异常</button>
        </div>
      </div>
    `;

    // Real Rating Histogram + Image/Emoji/Reply Comments
    const ratingsHtml = `
      <div class="v2-card" id="v2-det-reviews">
        <div class="v2-card-h"><span>评分与评论</span></div>
        <div class="v2-rating-wrap">
          <div>
            <div class="v2-rating-big" id="v2-rating-avg-txt">${ratingAvg}</div>
            <div style="font-size:12px;color:var(--ink-secondary);margin-top:6px;" id="v2-rating-cnt-txt">${ratingCnt} 条评分</div>
          </div>
          <div class="v2-rating-bars" id="v2-rating-bars">${renderRatingBars(it.ratingBreakdown, ratingCnt)}</div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0 14px;border-top:1px solid var(--divider);flex-wrap:wrap;">
          <span style="font-size:13.5px;font-weight:600;">${myRating > 0 ? `你已评 ${myRating} 星（点击可改分）` : "给这个作品打分"}</span>
          <div class="v2-star-picker" id="v2-star-picker">
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="v2-star-btn ${n <= myRating ? "on" : ""}" data-rate="${n}" aria-label="${n}星">${V2.icon("star", 22)}</button>`).join("")}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
          <div id="v2-cmt-reply-bar" class="hidden" style="display:flex;align-items:center;justify-content:space-between;padding:6px 12px;border-radius:var(--r-sm);background:var(--accent-soft);color:var(--accent-ink);font-size:12.5px;font-weight:600;">
            <span id="v2-cmt-reply-lbl"></span>
            <button type="button" id="v2-cmt-reply-x" style="font-weight:700;">取消</button>
          </div>
          <div style="position:relative;">
            <textarea class="v2-textarea" id="v2-cmt-inp" placeholder="分享你的实机使用体验、机型或建议（手表端完整显示 80 字内，支持 100 枚手表原生表情）…" rows="2" maxlength="240"></textarea>
            <div id="v2-cmt-char" class="tabular" style="font-size:11.5px;color:var(--ink-tertiary);text-align:right;margin-top:3px;">0 / 240</div>
          </div>
          <div id="v2-emoji-panel" class="v2-emoji-grid hidden">
            ${V2.buildEmojiPickerHtml()}
          </div>
          <div id="v2-cmt-img-previews" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;">
              <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cmt-emoji-btn">${V2.icon("smile", 16)}<span>表情</span></button>
              <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">
                ${V2.icon("image", 16)}<span id="v2-cmt-img-lbl">配图 (0/3)</span>
                <input type="file" id="v2-cmt-file" accept="image/*" multiple class="hidden" />
              </label>
            </div>
            <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-cmt-send">${V2.icon("send", 15)}<span>发表评论</span></button>
          </div>
        </div>
        <div id="v2-cmt-list"><div class="v2-skel" style="height:64px;"></div></div>
      </div>
    `;

    stage.innerHTML = `
      <div class="v2-det-backbar">
        <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-det-back">${V2.icon("chev_left", 16)}<span>返回</span></button>
        <div style="display:flex;gap:6px;">
          <button type="button" class="v2-icon-btn" id="v2-det-share" title="复制作品分享链接">${V2.icon("share")}</button>
        </div>
      </div>

      ${takenDownHtml}
      ${betaHtml}

      <section class="v2-det-hero" id="v2-det-hero">
        <div class="v2-det-top">
          <img class="v2-det-icon" src="${V2.esc(iconSrc)}" data-fb="${V2.esc(it.previewUrlFallback || "")}" alt="${V2.esc(it.name)}" />
          <div class="v2-det-head-left">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              <span class="v2-det-catpill">${V2.esc(catLbl)}</span>
              ${isRpk ? `<span class="tabular" style="font-size:12px;color:var(--ink-tertiary);">v${V2.esc(it.versionName || "1.0")}</span>` : ""}
            </div>
            <h1 class="v2-det-title">${V2.esc(it.name)}</h1>
            <a href="#/author/${encodeURIComponent(it.authorToken || "OFFICIAL")}" class="v2-det-author">
              ${V2.renderAvatar({ url: it.authorAvatar, fallback: it.authorAvatarFallback, headframeUrl: it.authorHeadframeUrl || "", size: 24 })}
              <span>${V2.esc(it.author || "Tovi工作室")}</span>
              ${V2.renderVBadge(it.authorBadge)}
            </a>
            ${it.remixedFromId ? `<div style="margin-top:6px;"><a href="#/item/theme/${encodeURIComponent(it.remixedFromId)}" style="font-size:12.5px;font-weight:600;color:var(--accent-ink);">复刻自 @${V2.esc(it.remixedFromAuthor || "原作者")} →</a></div>` : ""}
          </div>
        </div>

        <div class="v2-det-metrics">
          <div class="v2-metric">
            <span class="v2-metric-val">${ratingAvg}${ratingCnt > 0 ? `<span class="v2-star-gold">${V2.icon("star", 13)}</span>` : ""}</span>
            <span class="v2-metric-lbl">${ratingCnt} 评分</span>
          </div>
          <div class="v2-metric">
            <span class="v2-metric-val">${V2.fmtNum(dlCnt)}</span>
            <span class="v2-metric-lbl">下载量</span>
          </div>
          <div class="v2-metric">
            <span class="v2-metric-val">${V2.fmtSize(it.sizeBytes, it.sizeKb)}</span>
            <span class="v2-metric-lbl">${isRpk ? `v${V2.esc(it.versionName || "1.0")}` : V2.esc(catLbl)}</span>
          </div>
          <div class="v2-metric">
            <span class="v2-metric-val">${price > 0 ? `${price} C` : "免费"}</span>
            <span class="v2-metric-lbl">${needBuy ? "需解锁" : "直接装机"}</span>
          </div>
        </div>

        <div class="v2-det-actions" id="v2-det-cta-anchor">
          <button type="button" class="v2-btn v2-btn-primary v2-det-cta-main" id="v2-det-primary-btn">
            ${V2.icon(needBuy ? "coin" : "watch", 18)}
            <span>${needBuy ? `使用 ${price} Credit 解锁` : "推送到手表安装"}</span>
          </button>
          ${!webDlBlocked && dlUrl && !needBuy ? `<a href="${V2.esc(dlUrl)}" target="_blank" rel="noopener" class="v2-btn v2-btn-tonal" id="v2-det-dl-btn">${V2.icon("download", 17)}<span>下载原包</span></a>` : ""}
          <div class="v2-det-util-group">
            <button type="button" class="v2-btn v2-btn-outline v2-btn-sm" id="v2-det-fav-btn" aria-label="收藏">
              ${V2.icon(isFav ? "bookmark_on" : "bookmark", 16)}
              <span>${isFav ? "已收藏" : "收藏"}</span>
            </button>
            <button type="button" class="v2-btn v2-btn-outline v2-btn-sm" id="v2-det-like-btn" aria-label="点赞">
              ${V2.icon(isLiked ? "heart_on" : "heart", 16)}
              <span class="tabular" id="v2-det-like-cnt">${likeCnt}</span>
            </button>
            ${!isRpk && it.hasProject && (it.isOwner || it.allowRemix !== false) ? `<a href="/?ui=v1&embed=diy&remix=${encodeURIComponent(it.id)}" target="_blank" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-det-remix-btn">${V2.icon("sparkles", 15)}<span>${it.isOwner ? "二次编辑" : "复刻"}</span></a>` : ""}
            ${!webDlBlocked && !needBuy && (it.rpkFallbackUrl || it.resUrlFallback) ? `<a href="${V2.esc(it.rpkFallbackUrl || it.resUrlFallback)}" target="_blank" rel="noopener" class="v2-det-fb-link" id="v2-det-dl-fb" title="主线路异常时使用备用直链">备用直链</a>` : ""}
          </div>
        </div>
      </section>

      <div class="v2-det-grid">
        <div>
          ${galleryHtml}
          ${fontHtml}
          ${comboHtml}
          <div class="v2-card">
            <div class="v2-card-h"><span>关于此${isRpk ? "应用" : "作品"}</span></div>
            <div style="font-size:14.5px;line-height:1.68;color:var(--ink-secondary);white-space:pre-wrap;">${V2.esc(descText || "作者暂未填写详细介绍。")}</div>
            ${it.changelog ? `<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--divider);"><div style="font-size:13.5px;font-weight:700;margin-bottom:6px;">新版本更新日志</div><div style="font-size:13.5px;line-height:1.62;color:var(--ink-secondary);white-space:pre-wrap;">${V2.esc(it.changelog)}</div></div>` : ""}
            ${Array.isArray(it.tags) && it.tags.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px;">${it.tags.map((t) => `<span class="v2-chip" style="min-height:28px;font-size:12px;">#${V2.esc(t)}</span>`).join("")}</div>` : ""}
          </div>
          ${historyHtml}
          ${compatHtml}
          ${ratingsHtml}
        </div>
        <div>
          ${ownerCardHtml}
          ${sideInfoHtml}
        </div>
      </div>
    `;

    V2.ui.mountAll(stage);
    // Back, Share, Copy Work ID & Download Counter
    stage.querySelector("#v2-det-back").onclick = () => V2.goBack(isRpk ? "#/apps" : "#/themes");
    stage.querySelector("#v2-det-share").onclick = () => {
      V2.copyText(`${window.location.origin}/v2#/item/${isRpk ? "rpk" : "theme"}/${encodeURIComponent(it.id)}`, "已复制作品直达链接");
    };
    const cpWid = stage.querySelector("#v2-copy-wid");
    if (cpWid) cpWid.onclick = () => V2.copyText(it.id, `已复制作品 ID：${it.id}`);
    [stage.querySelector("#v2-det-dl-btn"), stage.querySelector("#v2-det-dl-fb")].forEach((dlEl) => {
      if (dlEl) {
        dlEl.addEventListener("click", () => {
          V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/download`, { method: "POST" });
        });
      }
    });

    // Safe Related Links check (FIXED: sends { relatedLinks } and checks removedLinks!)
    stage.querySelectorAll("[data-copy-link]").forEach((b) => {
      b.onclick = () => V2.copyText(b.dataset.copyLink, "已复制相关链接");
    });
    stage.querySelectorAll("[data-safe-url]").forEach((btn) => {
      btn.onclick = async () => {
        const u = btn.dataset.safeUrl;
        if (!u) return;
        const r = await V2.api("/api/v1/links/inspect", { method: "POST", body: JSON.stringify({ relatedLinks: [{ label: "link", url: u }] }) });
        const removed = (r.data && Array.isArray(r.data.removedLinks)) ? r.data.removedLinks : [];
        if (removed.length || (r.data && r.data.blocked)) {
          const reason = (removed[0] && removed[0].reason) || (r.data && r.data.reason) || "该外链存在风险";
          V2.toast("安全拦截：" + reason);
          return;
        }
        window.open(u, "_blank", "noopener");
      };
    });

    // Primary Push / Buy action
    const doPrimaryAction = async () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      if (needBuy) {
        const yes = await V2.confirm("解锁付费作品", `确认消耗 ${price} Credit 永久解锁「${it.name}」？\n当前余额：${V2.state.credits} Credit`, { okText: "确认解锁" });
        if (!yes) return;
        const r = await V2.api("/api/v1/credits/purchase", { method: "POST", body: JSON.stringify({ itemId: it.id }) });
        if (r.ok) { V2.toast("解锁成功！"); await V2.refreshSession(); renderDetail(stage, storeHint, itemId, seq); }
        else V2.toast((r.data && r.data.error) || "解锁失败");
        return;
      }
      if (V2.state.watches.length <= 1) {
        const r = await V2.api("/api/v1/push", { method: "POST", body: JSON.stringify({ itemId: it.id, tokens: [V2.state.activeToken] }) });
        V2.toast(r.ok ? "已推送到手表，请在手表端 Tovi Play 中查收安装" : ((r.data && r.data.error) || "推送失败"));
      } else {
        V2.openSheet({
          title: "选择要推送的手表",
          bodyHtml: `<div style="display:flex;flex-direction:column;gap:8px;">${V2.state.watches.map((w) => V2.ui.checkboxHtml({
            cls: "v2-push-w",
            value: w.token,
            checked: w.token === V2.state.activeToken,
            row: true,
            rawLabel: true,
            label: `<b>${V2.esc(w.alias || "我的手表")}</b> <span style="color:var(--ink-secondary);font-family:var(--font-mono);font-size:12.5px;">(${V2.formatTok(w.token)})</span>`
          })).join("")}</div>`,
          footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-pw-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-pw-ok">立即推送</button>`,
          onMount: (sh) => {
            sh.querySelector("#v2-pw-no").onclick = V2.closeSheet;
            sh.querySelector("#v2-pw-ok").onclick = async () => {
              const toks = Array.from(sh.querySelectorAll(".v2-push-w:checked")).map((c) => c.value);
              if (!toks.length) { V2.toast("请至少选择一台手表"); return; }
              const r = await V2.api("/api/v1/push", { method: "POST", body: JSON.stringify({ itemId: it.id, tokens: toks }) });
              V2.closeSheet();
              V2.toast(r.ok ? `已推送至 ${toks.length} 台手表` : ((r.data && r.data.error) || "推送失败"));
            };
          }
        });
      }
    };
    stage.querySelector("#v2-det-primary-btn").onclick = doPrimaryAction;

    // Sticky Install Bar
    const anchor = stage.querySelector("#v2-det-cta-anchor");
    if (anchor && "IntersectionObserver" in window) {
      _stickyObserver = new IntersectionObserver((entries) => {
        if (seq && !V2.isRouteActive(seq)) { cleanupDetailObserver(); return; }
        const visible = entries[0] && entries[0].isIntersecting;
        if (!visible) {
          V2.showStickyBar(`
            <img src="${V2.esc(iconSrc)}" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex-shrink:0;" alt="" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${V2.esc(it.name)}</div>
              <div style="font-size:12px;color:var(--ink-secondary);">${V2.fmtSize(it.sizeBytes, it.sizeKb)} · ${price > 0 ? `${price} Credit` : "免费"}</div>
            </div>
            <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-sticky-cta">${needBuy ? "解锁" : "推送手表"}</button>
          `, (bar) => {
            const sb = bar.querySelector("#v2-sticky-cta");
            if (sb) sb.onclick = doPrimaryAction;
          });
        } else {
          V2.hideStickyBar();
        }
      }, { threshold: 0.1 });
      _stickyObserver.observe(anchor);
    }

    // Optimistic Favorite & Like with Spring Pop Animation
    let favNow = isFav;
    const favBtn = stage.querySelector("#v2-det-fav-btn");
    favBtn.onclick = async () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      favNow = !favNow;
      favBtn.innerHTML = `${V2.icon(favNow ? "bookmark_on" : "bookmark", 17)}<span>${favNow ? "已收藏" : "收藏"}</span>`;
      favBtn.classList.remove("v2-anim-pop");
      void favBtn.offsetWidth;
      favBtn.classList.add("v2-anim-pop");
      const epF = favNow
        ? `/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/favorites`
        : `/api/v1/watch/${encodeURIComponent(V2.state.activeToken)}/favorites/${encodeURIComponent(it.id)}`;
      const r = await V2.api(epF, favNow ? { method: "POST", body: JSON.stringify({ itemId: it.id }) } : { method: "DELETE" });
      if (!r.ok) {
        favNow = !favNow;
        favBtn.innerHTML = `${V2.icon(favNow ? "bookmark_on" : "bookmark", 17)}<span>${favNow ? "已收藏" : "收藏"}</span>`;
        V2.toast("操作失败");
      } else {
        V2.toast(favNow ? "已加入收藏" : "已取消收藏");
        V2.refreshSession();
      }
    };

    const likeBtn = stage.querySelector("#v2-det-like-btn");
    likeBtn.onclick = async () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      isLiked = !isLiked;
      likeCnt = Math.max(0, likeCnt + (isLiked ? 1 : -1));
      likeBtn.innerHTML = `${V2.icon(isLiked ? "heart_on" : "heart", 17)}<span class="tabular">${likeCnt}</span>`;
      likeBtn.classList.remove("v2-anim-pop");
      void likeBtn.offsetWidth;
      likeBtn.classList.add("v2-anim-pop");
      const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/like`, { method: "POST" });
      if (!r.ok) {
        isLiked = !isLiked;
        likeCnt = Math.max(0, likeCnt + (isLiked ? 1 : -1));
        likeBtn.innerHTML = `${V2.icon(isLiked ? "heart_on" : "heart", 17)}<span class="tabular">${likeCnt}</span>`;
        V2.toast("点赞失败");
      }
    };

    // Gallery & Font Tester
    stage.querySelectorAll("[data-gidx]").forEach((img) => {
      img.onclick = () => V2.openLightbox(previews, Number(img.dataset.gidx || 0));
    });
    const singlePrev = stage.querySelector("[data-single-prev]");
    if (singlePrev) singlePrev.onclick = () => V2.openLightbox([it.previewUrl], 0);

    const fInp = stage.querySelector("#v2-font-inp");
    const fImg = stage.querySelector("#v2-font-img");
    if (fInp && fImg) {
      let ft = null;
      const updateFont = (v) => { fImg.src = `/api/v1/font/preview?id=${encodeURIComponent(it.id)}&text=${encodeURIComponent(v || "Tovi 字体")}`; };
      fInp.oninput = () => { clearTimeout(ft); ft = setTimeout(() => updateFont(fInp.value), 320); };
      stage.querySelectorAll("[data-fpre]").forEach((b) => { b.onclick = () => { fInp.value = b.dataset.fpre; updateFont(b.dataset.fpre); }; });
    }

    // RPK Version History
    const histBtn = stage.querySelector("#v2-open-hist");
    if (histBtn && rpkVersions.length) histBtn.onclick = () => openVersionHistorySheet(it, rpkVersions);

    // Compat Votes (FIXED: installMethod + watch model/firmware)
    const getSelMethod = () => {
      const mEl = stage.querySelector("#v2-fb-method");
      return mEl ? mEl.value : "";
    };
    const aw = V2.getActiveWatch();
    const fbOk = stage.querySelector("#v2-fb-ok");
    const fbFail = stage.querySelector("#v2-fb-fail");
    if (fbOk) fbOk.onclick = async () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/feedback`, {
        method: "POST",
        body: JSON.stringify({ status: "ok", installMethod: getSelMethod(), model: (aw && aw.model) || "", firmware: (aw && aw.firmware) || "" })
      });
      V2.toast(r.ok ? "感谢你的实机可用验证！" : ((r.data && r.data.error) || "提交失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };
    if (fbFail) fbFail.onclick = () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      V2.openSheet({
        title: "反馈实机异常",
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="v2-field"><label class="v2-label">异常类型</label>
              ${V2.ui.selectHtml({
                id: "v2-fbr-sel",
                options: [
                  { value: "black_screen", label: "闪退 / 黑屏" },
                  { value: "reboot", label: "死机 / 重启" },
                  { value: "layout", label: "界面显示错位" },
                  { value: "install_err", label: "安装报错" }
                ]
              })}
            </div>
            <div class="v2-field"><label class="v2-label">补充说明（机型/固件）</label><input class="v2-input" id="v2-fbr-note" maxlength="80" placeholder="例如：Z9 固件 4.2 安装报错" /></div>
          </div>
        `,
        footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-fbr-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-fbr-go">提交反馈</button>`,
        onMount: (sh) => {
          sh.querySelector("#v2-fbr-no").onclick = V2.closeSheet;
          sh.querySelector("#v2-fbr-go").onclick = async () => {
            const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/feedback`, {
              method: "POST",
              body: JSON.stringify({ status: "fail", reason: sh.querySelector("#v2-fbr-sel").value, note: sh.querySelector("#v2-fbr-note").value, installMethod: getSelMethod(), model: (aw && aw.model) || "", firmware: (aw && aw.firmware) || "" })
            });
            V2.closeSheet();
            V2.toast(r.ok ? "异常反馈已记录" : ((r.data && r.data.error) || "提交失败"));
            if (r.ok) renderDetail(stage, storeHint, itemId, seq);
          };
        }
      });
    };

    // Urge / Creator Feedback / Report / Appeal
    stage.querySelector("#v2-det-urge").onclick = async () => {
      if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
      const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/urge`, { method: "POST" });
      V2.toast(r.ok ? "已向作者发送催更提醒！" : ((r.data && r.data.error) || "今天已经催过啦"));
    };
    stage.querySelector("#v2-det-cfb").onclick = () => openCreatorFeedbackSheet(it);
    stage.querySelector("#v2-det-report").onclick = () => openReportSheet(it, isRpk);
    const aplBtn = stage.querySelector("#v2-det-appeal-btn");
    if (aplBtn) aplBtn.onclick = () => openWorkAppealSheet(it);
    const reupBtn = stage.querySelector("#v2-det-reup-btn");
    if (reupBtn) {
      reupBtn.onclick = () => V2.navigate(isRpk ? `#/console/upload-rpk?reupload=${encodeURIComponent(it.id)}` : `#/console/upload-theme?update=${encodeURIComponent(it.id)}`);
    }

    // Owner Controls (All backend-aligned!)
    const ownUpd = stage.querySelector("#v2-own-upd");
    if (ownUpd) ownUpd.onclick = () => V2.navigate(isRpk ? `#/console/upload-rpk?update=${encodeURIComponent(it.id)}` : `#/console/upload-theme?update=${encodeURIComponent(it.id)}`);

    const ownPrice = stage.querySelector("#v2-own-price");
    if (ownPrice) ownPrice.onclick = () => {
      V2.openSheet({
        title: "修改作品 Credit 定价",
        bodyHtml: `<div class="v2-field"><label class="v2-label">定价（0 = 免费公开）</label>${V2.ui.stepperHtml({ id: "v2-op-val", value: price, min: 0, max: 100, step: 5, suffix: "Credit" })}</div>`,
        footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-op-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-op-ok">保存定价</button>`,
        onMount: (sh) => {
          sh.querySelector("#v2-op-no").onclick = V2.closeSheet;
          sh.querySelector("#v2-op-ok").onclick = async () => {
            const p = Math.max(0, Number(sh.querySelector("#v2-op-val").value || 0));
            const pep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/price` : `/api/v1/items/${encodeURIComponent(it.id)}/price`;
            const r = await V2.api(pep, { method: "POST", body: JSON.stringify({ creditPrice: p }) });
            V2.closeSheet();
            V2.toast(r.ok ? "定价已更新" : ((r.data && r.data.error) || "修改失败"));
            if (r.ok) renderDetail(stage, storeHint, itemId, seq);
          };
        }
      });
    };

    const ownLinks = stage.querySelector("#v2-own-links");
    if (ownLinks) ownLinks.onclick = () => {
      const existing = relatedLinks.map((x) => `${x.label || x.title || "链接"} | ${x.url || ""}`).join("\n");
      V2.openSheet({
        title: "编辑作品相关链接",
        bodyHtml: `<div class="v2-field"><label class="v2-label">每行一条，格式：名称 | https://链接（最多 5 条）</label><textarea class="v2-textarea" id="v2-ol-txt" rows="5" placeholder="开源仓库 | https://github.com/...">${V2.esc(existing)}</textarea></div>`,
        footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ol-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-ol-ok">保存链接</button>`,
        onMount: (sh) => {
          sh.querySelector("#v2-ol-no").onclick = V2.closeSheet;
          sh.querySelector("#v2-ol-ok").onclick = async () => {
            const lines = sh.querySelector("#v2-ol-txt").value.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 5);
            const links = lines.map((ln) => {
              const parts = ln.split("|").map((s) => s.trim());
              return parts.length >= 2 ? { label: parts[0], url: parts[1] } : { label: "相关链接", url: parts[0] };
            }).filter((x) => /^https?:\/\//i.test(x.url));
            const lep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/links` : `/api/v1/items/${encodeURIComponent(it.id)}/links`;
            const r = await V2.api(lep, { method: "POST", body: JSON.stringify({ relatedLinks: links }) });
            V2.closeSheet();
            V2.toast(r.ok ? "相关链接已更新" : ((r.data && r.data.error) || "保存失败"));
            if (r.ok) renderDetail(stage, storeHint, itemId, seq);
          };
        }
      });
    };

    const ownDl = stage.querySelector("#v2-own-dlpol");
    if (ownDl) ownDl.onclick = async () => {
      const next = it.allowWebDownload === false;
      const dep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/download-policy` : `/api/v1/items/${encodeURIComponent(it.id)}/download-policy`;
      const r = await V2.api(dep, { method: "POST", body: JSON.stringify({ allowWebDownload: next }) });
      V2.toast(r.ok ? (next ? "已允许官网公开下载" : "已关闭官网下载，仅限手表安装") : ((r.data && r.data.error) || "修改失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };
    const ownHist = stage.querySelector("#v2-own-histpol");
    if (ownHist) ownHist.onclick = async () => {
      const next = it.allowHistoryDownload === false;
      const r = await V2.api(`/api/v1/rpk/${encodeURIComponent(it.id)}/download-policy`, { method: "POST", body: JSON.stringify({ allowHistoryDownload: next }) });
      V2.toast(r.ok ? (next ? "已公开历史版本下载" : "已关闭历史版本下载") : ((r.data && r.data.error) || "修改失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };
    const ownBetaOn = stage.querySelector("#v2-own-beta-on");
    if (ownBetaOn) ownBetaOn.onclick = async () => {
      const r = await V2.api(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ enabled: true }) });
      V2.toast(r.ok ? "已转入灰度内测通道！" : ((r.data && r.data.error) || "操作失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };
    const ownRemix = stage.querySelector("#v2-own-remix");
    if (ownRemix) ownRemix.onclick = async () => {
      const next = it.allowRemix === false;
      const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/remix-policy`, { method: "POST", body: JSON.stringify({ allowRemix: next }) });
      V2.toast(r.ok ? (next ? "已允许社区复刻" : "已禁止社区复刻") : ((r.data && r.data.error) || "操作失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };
    const ownDel = stage.querySelector("#v2-own-del");
    if (ownDel) ownDel.onclick = async () => {
      const yes = await V2.confirm("下架作品", `确认要下架「${it.name}」吗？下架后其他用户将无法在商店看到该作品。`, { danger: true, okText: "确认下架" });
      if (!yes) return;
      const r = await V2.api(isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/unpublish` : `/api/v1/uploads/${encodeURIComponent(it.id)}`, { method: isRpk ? "POST" : "DELETE" });
      V2.toast(r.ok ? "作品已下架" : ((r.data && r.data.error) || "下架失败"));
      if (r.ok) V2.navigate("#/console/works");
    };

    // Beta owner bar buttons (FIXED: exact backend fields regenerateCode & whitelistTokens!)
    const bCopy = stage.querySelector("#v2-beta-copy");
    if (bCopy) bCopy.onclick = () => V2.copyText((betaInfo && betaInfo.inviteCode) || "", "已复制内测邀请码");
    const bRegen = stage.querySelector("#v2-beta-regen");
    if (bRegen) bRegen.onclick = async () => {
      const r = await V2.api(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ regenerateCode: true }) });
      V2.toast(r.ok ? "已生成全新内测邀请码" : ((r.data && r.data.error) || "操作失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };
    const bWl = stage.querySelector("#v2-beta-wl");
    if (bWl) bWl.onclick = () => {
      const curWl = Array.isArray(betaInfo && (betaInfo.whitelistTokens || betaInfo.whitelist)) ? (betaInfo.whitelistTokens || betaInfo.whitelist).join("\n") : "";
      V2.openSheet({
        title: "内测白名单手表",
        bodyHtml: `<div class="v2-field"><label class="v2-label">每行输入一个 8 位手表令牌（免邀请码直接可见）</label><textarea class="v2-textarea" id="v2-bwl-txt" rows="4">${V2.esc(curWl)}</textarea></div>`,
        footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-bwl-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-bwl-ok">保存白名单</button>`,
        onMount: (sh) => {
          sh.querySelector("#v2-bwl-no").onclick = V2.closeSheet;
          sh.querySelector("#v2-bwl-ok").onclick = async () => {
            const list = sh.querySelector("#v2-bwl-txt").value.split(/[\s,]+/).map((x) => V2.normalizeTok(x)).filter(Boolean);
            const r = await V2.api(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ whitelistTokens: list }) });
            V2.closeSheet();
            V2.toast(r.ok ? "白名单已更新" : ((r.data && r.data.error) || "更新失败"));
            if (r.ok) renderDetail(stage, storeHint, itemId, seq);
          };
        }
      });
    };
    const bGrad = stage.querySelector("#v2-beta-grad");
    if (bGrad) bGrad.onclick = async () => {
      const yes = await V2.confirm("一键转正公开", "转正后全站所有用户均可浏览并安装此作品，并向粉丝推送上新通知。确认转正？", { okText: "确认转正" });
      if (!yes) return;
      const r = await V2.api(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ graduate: true }) });
      V2.toast(r.ok ? "已转正为全网公开发布！" : ((r.data && r.data.error) || "操作失败"));
      if (r.ok) renderDetail(stage, storeHint, itemId, seq);
    };

    // Rating Picker (FIXED: sends { stars } and updates live avg/bars!)
    stage.querySelectorAll("[data-rate]").forEach((btn) => {
      btn.onclick = async () => {
        if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
        const stars = Number(btn.dataset.rate || 5);
        stage.querySelectorAll("[data-rate]").forEach((b) => b.classList.toggle("on", Number(b.dataset.rate) <= stars));
        const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/rate`, { method: "POST", body: JSON.stringify({ stars }) });
        if (r.ok && r.data) {
          V2.toast(`已给出 ${stars} 星评分`);
          const avgEl = stage.querySelector("#v2-rating-avg-txt");
          const cntEl = stage.querySelector("#v2-rating-cnt-txt");
          const barsEl = stage.querySelector("#v2-rating-bars");
          if (avgEl && r.data.ratingAvg !== undefined) avgEl.textContent = Number(r.data.ratingAvg).toFixed(1);
          if (cntEl && r.data.ratingCount !== undefined) cntEl.textContent = `${r.data.ratingCount} 条评分`;
          if (barsEl && r.data.breakdown) barsEl.innerHTML = renderRatingBars(r.data.breakdown, r.data.ratingCount);
        } else {
          V2.toast((r.data && r.data.error) || "评分失败");
        }
      };
    });

    loadComments(stage, it, seq);
  }

  // ==================== RPK 2-LEVEL VERSION HISTORY (FIXED: rpkUrl & updatedAtText) ====================
  function openVersionHistorySheet(it, versions) {
    V2.openSheet({
      title: `历史版本清单 (${versions.length})`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${versions.map((v, idx) => `
            <button type="button" class="v2-row-btn" data-hidx="${idx}" style="border:1px solid var(--border-hairline);border-radius:var(--r-md);">
              <div>
                <div style="font-weight:700;font-size:14.5px;">v${V2.esc(v.versionName || "1.0")} <span class="tabular" style="font-size:12px;color:var(--ink-secondary);">(code ${Number(v.versionCode || 1)})</span></div>
                <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:2px;">${V2.fmtSize(v.sizeBytes, v.sizeKb)} · ${V2.esc(v.updatedAtText || v.createdAtText || "")}</div>
              </div>
              ${V2.icon("chev_right", 18)}
            </button>
          `).join("")}
        </div>
      `,
      onMount: (sh) => {
        sh.querySelectorAll("[data-hidx]").forEach((b) => {
          b.onclick = () => {
            const v = versions[Number(b.dataset.hidx)];
            if (!v) return;
            if (it.allowHistoryDownload === false && !it.isOwner) {
              V2.toast("作者已关闭历史版本查看与下载权限");
              return;
            }
            openVersionDetailSheet(it, v, versions);
          };
        });
      }
    });
  }

  function openVersionDetailSheet(it, v, versions) {
    const dlUrl = v.rpkUrl || v.rpkFallbackUrl || v.resUrl || v.downloadUrl || "";
    V2.openSheet({
      title: `${it.name} · v${v.versionName || "1.0"}`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px;border-radius:var(--r-md);background:var(--bg-subtle);font-size:13px;">
            <div><span style="color:var(--ink-secondary);">版本号</span><br/><b class="tabular">v${V2.esc(v.versionName || "1.0")} (${Number(v.versionCode || 1)})</b></div>
            <div><span style="color:var(--ink-secondary);">包体大小</span><br/><b class="tabular">${V2.fmtSize(v.sizeBytes, v.sizeKb)}</b></div>
          </div>
          <div style="font-size:13.5px;line-height:1.6;color:var(--ink-secondary);white-space:pre-wrap;">${V2.esc(v.changelog || v.desc || "此历史版本未附带单独更新说明。")}</div>
          ${dlUrl ? `<a href="${V2.esc(dlUrl)}" target="_blank" rel="noopener" class="v2-btn v2-btn-primary v2-btn-block">${V2.icon("download", 17)}<span>下载该历史版本 (.rpk)</span></a>` : `<div style="font-size:13px;color:var(--ink-secondary);">此版本暂不提供公开直链下载</div>`}
        </div>
      `,
      footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-vh-back">返回历史列表</button>`,
      onMount: (sh) => { sh.querySelector("#v2-vh-back").onclick = () => openVersionHistorySheet(it, versions); }
    });
  }

  // ==================== COMMENTS (FIXED: { text, images[] } via /api/v1/comments/image + Emoji + Reply + Delete) ====================
  async function loadComments(stage, it, seq) {
    const listEl = stage.querySelector("#v2-cmt-list");
    const inp = stage.querySelector("#v2-cmt-inp");
    const fileInp = stage.querySelector("#v2-cmt-file");
    const imgLbl = stage.querySelector("#v2-cmt-img-lbl");
    const imgPrevBox = stage.querySelector("#v2-cmt-img-previews");
    const emojiBtn = stage.querySelector("#v2-cmt-emoji-btn");
    const emojiPanel = stage.querySelector("#v2-emoji-panel");
    const replyBar = stage.querySelector("#v2-cmt-reply-bar");
    const replyLbl = stage.querySelector("#v2-cmt-reply-lbl");
    const replyX = stage.querySelector("#v2-cmt-reply-x");
    const sendBtn = stage.querySelector("#v2-cmt-send");

    let uploadedImages = [];
    let replyTarget = null;

    function syncImgPreviews() {
      if (imgLbl) imgLbl.textContent = `配图 (${uploadedImages.length}/3)`;
      if (!imgPrevBox) return;
      imgPrevBox.innerHTML = uploadedImages.map((u, idx) => `
        <div style="position:relative;">
          <img src="${V2.esc(u)}" style="width:56px;height:56px;border-radius:8px;object-fit:cover;" alt="" />
          <button type="button" data-rm-cimg="${idx}" style="position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:50%;background:var(--danger);color:#fff;font-size:12px;line-height:1;">×</button>
        </div>
      `).join("");
      imgPrevBox.querySelectorAll("[data-rm-cimg]").forEach((b) => {
        b.onclick = () => { uploadedImages.splice(Number(b.dataset.rmCimg), 1); syncImgPreviews(); };
      });
    }

    const charEl = stage.querySelector("#v2-cmt-char");
    if (inp && charEl) {
      inp.addEventListener("input", () => {
        charEl.textContent = `${inp.value.length} / 240`;
      });
    }

    if (emojiBtn && emojiPanel && inp) {
      V2.bindEmojiPicker(emojiBtn, emojiPanel, inp);
    }

    if (replyX) {
      replyX.onclick = () => {
        replyTarget = null;
        if (replyBar) replyBar.classList.add("hidden");
      };
    }

    if (fileInp) {
      fileInp.onchange = async () => {
        if (!V2.isAuthed()) { V2.social.openLoginSheet(); fileInp.value = ""; return; }
        const files = Array.from(fileInp.files || []).slice(0, 3 - uploadedImages.length);
        for (const f of files) {
          const fd = new FormData();
          fd.append("file", f);
          V2.toast("正在安全校验并上传图片…", 1600);
          const r = await V2.api("/api/v1/comments/image", { method: "POST", body: fd });
          if (r.ok && r.data && r.data.url) {
            uploadedImages.push(r.data.url);
            syncImgPreviews();
          } else {
            V2.toast((r.data && r.data.error) || "图片上传失败");
          }
        }
        fileInp.value = "";
      };
    }

    async function fetchAndDraw() {
      const { ok, data } = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/comments`);
      if (seq && !V2.isRouteActive(seq)) return;
      if (!listEl) return;
      const list = (data && data.comments) || [];
      if (!ok || !list.length) {
        listEl.innerHTML = `<div style="padding:18px 0;text-align:center;font-size:13.5px;color:var(--ink-secondary);">暂无评论，来发表第一条评价吧</div>`;
        return;
      }
      // Threaded comment grouping by rootId (matching V1 & Watch cmtList.js)
      const byId = Object.create(null);
      list.forEach((c) => { if (c && c.id) byId[c.id] = c; });
      const roots = [];
      const repliesByRoot = Object.create(null);
      list.forEach((c) => {
        if (!c) return;
        const rid = (c.rootId && byId[c.rootId]) ? String(c.rootId) : ((c.replyToId && byId[c.replyToId]) ? String(c.replyToId) : "");
        if (!rid || rid === String(c.id)) {
          roots.push(c);
        } else {
          let cur = byId[rid];
          let guard = 0;
          while (cur && cur.replyToId && byId[cur.replyToId] && guard < 10) {
            cur = byId[cur.replyToId];
            guard++;
          }
          const topId = (cur && cur.id) || rid;
          if (!repliesByRoot[topId]) repliesByRoot[topId] = [];
          repliesByRoot[topId].push(c);
        }
      });
      roots.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

      const renderOneCmt = (c, isSub, rootId) => {
        const imgs = Array.isArray(c.images) ? c.images : (c.imageUrl ? [c.imageUrl] : []);
        const cAuthor = c.author || c.nickname || "手表用户";
        const cTok = c.authorToken || c.publicId || "";
        const showAt = isSub && c.replyToAuthor && c.replyToId && c.replyToId !== rootId;
        const lvLbl = (c.authorLevel && (c.authorLevel.label || (c.authorLevel.level ? `LV.${c.authorLevel.level}` : ""))) || "";
        return `
          <div class="${isSub ? "v2-cmt-sub" : "v2-cmt-item"}">
            <a href="${cTok ? `#/author/${encodeURIComponent(cTok)}` : "javascript:void(0)"}" style="align-self:flex-start;flex-shrink:0;margin-top:2px;">
              ${V2.renderAvatar({ url: c.avatarUrl, fallback: c.avatarUrlFallback, headframeUrl: c.headframeUrl, size: isSub ? 30 : 38 })}
            </a>
            <div class="v2-cmt-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <a href="${cTok ? `#/author/${encodeURIComponent(cTok)}` : "javascript:void(0)"}" style="font-size:${isSub ? "13px" : "13.5px"};font-weight:700;display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;">
                  <span>${V2.esc(cAuthor)}</span>
                  ${lvLbl ? `<span class="v2-lv-pill">${V2.esc(lvLbl)}</span>` : ""}
                  ${c.isAuthor ? `<span class="v2-vbadge green" style="font-size:10px;padding:1px 6px;">作者</span>` : ""}
                  ${V2.renderVBadge(c.authorBadge)}
                </a>
                <span class="tabular" style="font-size:11.5px;color:var(--ink-tertiary);">${V2.esc(c.createdAtText || "")}</span>
              </div>
              ${showAt ? `<div style="font-size:12px;color:var(--accent-ink);margin-top:3px;">回复 @${V2.esc(c.replyToAuthor)}</div>` : ""}
              <div style="font-size:14px;line-height:1.58;margin-top:4px;white-space:pre-wrap;word-break:break-word;">${V2.renderTextWithEmoji(c.text || c.content || "")}</div>
              ${imgs.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">${imgs.map((u) => `<img class="v2-cmt-img" data-cimg="${V2.esc(u)}" src="${V2.esc(u)}" alt="评论图片" />`).join("")}</div>` : ""}
              <div style="display:flex;gap:6px;margin-top:6px;align-items:center;">
                <button type="button" class="v2-cmt-op-btn" data-creply="${V2.esc(c.id)}" data-rauthor="${V2.esc(cAuthor)}" data-rtok="${V2.esc(cTok)}">回复</button>
                ${c.canDelete ? `<button type="button" class="v2-cmt-op-btn danger" data-cdel="${V2.esc(c.id)}">删除</button>` : ""}
              </div>
            </div>
          </div>
        `;
      };

      listEl.innerHTML = roots.map((r) => {
        const subs = (repliesByRoot[r.id] || []).slice().sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
        return renderOneCmt(r, false, r.id) + (subs.length ? `<div class="v2-cmt-thread">${subs.map((s) => renderOneCmt(s, true, r.id)).join("")}</div>` : "");
      }).join("");

      listEl.querySelectorAll("[data-cimg]").forEach((im) => { im.onclick = () => V2.openLightbox([im.dataset.cimg], 0); });
      listEl.querySelectorAll("[data-creply]").forEach((b) => {
        b.onclick = () => {
          replyTarget = { id: b.dataset.creply, author: b.dataset.rauthor, token: b.dataset.rtok };
          if (replyBar && replyLbl) {
            replyLbl.textContent = `正在回复 @${replyTarget.author}`;
            replyBar.classList.remove("hidden");
          }
          if (inp) inp.focus();
        };
      });
      listEl.querySelectorAll("[data-cdel]").forEach((b) => {
        b.onclick = async () => {
          const yes = await V2.confirm("删除评论", "确认删除这条评论吗？", { danger: true, okText: "删除" });
          if (!yes) return;
          const r = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/comments/${encodeURIComponent(b.dataset.cdel)}`, { method: "DELETE" });
          V2.toast(r.ok ? "评论已删除" : ((r.data && r.data.error) || "删除失败"));
          if (r.ok) fetchAndDraw();
        };
      });
    }

    if (sendBtn) {
      sendBtn.onclick = async () => {
        if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
        const txt = String((inp && inp.value) || "").trim();
        if (!txt && !uploadedImages.length) { V2.toast("请输入评论内容或上传图片"); return; }
        sendBtn.disabled = true;
        const payload = { text: txt, images: uploadedImages };
        if (replyTarget) {
          payload.replyToId = replyTarget.id;
          payload.replyToAuthor = replyTarget.author;
          payload.replyToToken = replyTarget.token;
        }
        const res = await V2.api(`/api/v1/items/${encodeURIComponent(it.id)}/comments`, {
          method: "POST",
          body: JSON.stringify(payload)
        });
        sendBtn.disabled = false;
        if (res.ok) {
          if (inp) inp.value = "";
          if (charEl) charEl.textContent = "0 / 240";
          uploadedImages = [];
          syncImgPreviews();
          replyTarget = null;
          if (replyBar) replyBar.classList.add("hidden");
          if (emojiPanel) emojiPanel.classList.add("hidden");
          V2.toast("评论已发布");
          fetchAndDraw();
        } else {
          V2.toast((res.data && res.data.error) || "评论发布失败");
        }
      };
    }

    fetchAndDraw();
  }

  // ==================== CREATOR FEEDBACK SHEET (FIXED: real backend categories + customCategory) ====================
  function openCreatorFeedbackSheet(it) {
    if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
    let uploadedUrls = [];
    V2.openSheet({
      title: `向作者反馈 · ${it.name}`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="v2-field"><label class="v2-label">反馈类型</label>
            ${V2.ui.selectHtml({
              id: "v2-cfb-type",
              options: [
                { value: "bug", label: "功能异常 / Bug" },
                { value: "layout", label: "界面显示 / 排版问题" },
                { value: "compat", label: "机型兼容问题" },
                { value: "suggestion", label: "新功能 / 优化建议" },
                { value: "i18n", label: "文案 / 翻译建议" },
                { value: "custom", label: "自定义分类" }
              ]
            })}
          </div>
          <div class="v2-field hidden" id="v2-cfb-custom-wrap">
            <label class="v2-label">自定义分类名称（至少 2 字）</label>
            <input class="v2-input" id="v2-cfb-custom" maxlength="20" placeholder="例如：耗电反馈" />
          </div>
          <div class="v2-field"><label class="v2-label">详细说明</label><textarea class="v2-textarea" id="v2-cfb-txt" placeholder="请描述具体问题、复现步骤或手表型号…" maxlength="500"></textarea></div>
          <div id="v2-cfb-em-panel" class="v2-emoji-grid hidden">${V2.buildEmojiPickerHtml()}</div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cfb-em-btn">${V2.icon("smile", 16)}<span>表情</span></button>
            <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">
              ${V2.icon("image", 16)}<span>上传截图 (最多5张)</span>
              <input type="file" id="v2-cfb-file" accept="image/*" multiple class="hidden" />
            </label>
            <span id="v2-cfb-cnt" style="font-size:12.5px;color:var(--ink-secondary);">已上传 0 / 5</span>
          </div>
        </div>
      `,
      footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-cfb-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-cfb-go">提交给作者</button>`,
      onMount: (sh) => {
        sh.querySelector("#v2-cfb-no").onclick = V2.closeSheet;
        V2.bindEmojiPicker(sh.querySelector("#v2-cfb-em-btn"), sh.querySelector("#v2-cfb-em-panel"), sh.querySelector("#v2-cfb-txt"));
        const typeSel = sh.querySelector("#v2-cfb-type");
        const customWrap = sh.querySelector("#v2-cfb-custom-wrap");
        typeSel.onchange = () => customWrap.classList.toggle("hidden", typeSel.value !== "custom");
        const fi = sh.querySelector("#v2-cfb-file");
        const cntEl = sh.querySelector("#v2-cfb-cnt");
        fi.onchange = async () => {
          const files = Array.from(fi.files || []).slice(0, 5 - uploadedUrls.length);
          for (const f of files) {
            const fd = new FormData();
            fd.append("file", f);
            const r = await V2.api("/api/v1/creator-feedback/screenshot", { method: "POST", body: fd });
            if (r.ok && r.data && (r.data.url || r.data.screenshotUrl)) {
              uploadedUrls.push(r.data.url || r.data.screenshotUrl);
              cntEl.textContent = `已上传 ${uploadedUrls.length} / 5`;
            } else {
              V2.toast((r.data && r.data.error) || "图片上传失败");
            }
          }
          fi.value = "";
        };
        sh.querySelector("#v2-cfb-go").onclick = async () => {
          const detail = sh.querySelector("#v2-cfb-txt").value.trim();
          const cat = typeSel.value;
          const customCategory = sh.querySelector("#v2-cfb-custom").value.trim();
          if (cat === "custom" && customCategory.length < 2) { V2.toast("请填写至少 2 字的自定义分类"); return; }
          if (detail.length < 4) { V2.toast("请至少输入 4 个字的反馈说明"); return; }
          const aw = V2.getActiveWatch();
          const itemType = (it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_")) ? "rpk" : "theme";
          const r = await V2.api("/api/v1/creator-feedback", {
            method: "POST",
            body: JSON.stringify({ itemId: it.id, itemType, category: cat, customCategory, content: detail, screenshots: uploadedUrls, deviceModel: (aw && aw.model) || "", source: "web" })
          });
          V2.closeSheet();
          V2.toast(r.ok ? "已送达作品创作者！" : ((r.data && r.data.error) || "提交失败"));
        };
      }
    });
  }

  // ==================== VIOLATION REPORT SHEET (FIXED: dynamic /reports/meta + reasons[] + itemId + evidence) ====================
  async function openReportSheet(it, isRpk) {
    if (!V2.isAuthed()) { V2.social.openLoginSheet(); return; }
    const mr = await V2.api("/api/v1/reports/meta");
    const rawReasons = (mr.ok && mr.data)
      ? (isRpk ? (mr.data.rpkReasons || mr.data.reasons) : (mr.data.themeReasons || mr.data.reasons))
      : null;
    const reasonsList = (Array.isArray(rawReasons) && rawReasons.length)
      ? rawReasons
      : (isRpk
        ? [{ id: "copyright_repack", label: "抄袭搬运 / 恶意二次打包" }, { id: "malware_oom", label: "恶意代码 / 闪退死机" }, { id: "inappropriate", label: "违法违规 / 不良内容" }, { id: "other", label: "其他原因" }]
        : [{ id: "copyright", label: "抄袭搬运 / 侵权" }, { id: "broken_blackscreen", label: "资源损坏 / 黑屏无法使用" }, { id: "inappropriate", label: "违法违规 / 不良内容" }, { id: "other", label: "其他原因" }]);

    let evidenceUrls = [];
    V2.openSheet({
      title: `举报违规作品 · ${it.name}`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="v2-field">
            <label class="v2-label">选择举报理由（可多选）</label>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${reasonsList.map((r, i) => V2.ui.checkboxHtml({ cls: "v2-rep-chk", value: r.id, label: r.label || r.name || r.id, checked: i === 0, row: true })).join("")}
            </div>
          </div>
          <div class="v2-field"><label class="v2-label">详细说明（至少 6 字）</label><textarea class="v2-textarea" id="v2-rep-txt" placeholder="请客观描述违规情况，平台将尽快核查…" maxlength="400"></textarea></div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">
              ${V2.icon("image", 16)}<span>上传证据截图</span>
              <input type="file" id="v2-rep-file" accept="image/*" multiple class="hidden" />
            </label>
            <span id="v2-rep-ecnt" style="font-size:12.5px;color:var(--ink-secondary);">已上传 0 张</span>
          </div>
        </div>
      `,
      footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-rep-no">取消</button><button type="button" class="v2-btn v2-btn-danger v2-btn-sm" id="v2-rep-go">提交举报</button>`,
      onMount: (sh) => {
        sh.querySelector("#v2-rep-no").onclick = V2.closeSheet;
        const fi = sh.querySelector("#v2-rep-file");
        const ec = sh.querySelector("#v2-rep-ecnt");
        fi.onchange = async () => {
          for (const f of Array.from(fi.files || []).slice(0, 3 - evidenceUrls.length)) {
            const fd = new FormData();
            fd.append("file", f);
            const r = await V2.api("/api/v1/reports/evidence", { method: "POST", body: fd });
            if (r.ok && r.data && r.data.url) {
              evidenceUrls.push(r.data.url);
              ec.textContent = `已上传 ${evidenceUrls.length} 张`;
            }
          }
          fi.value = "";
        };
        sh.querySelector("#v2-rep-go").onclick = async () => {
          const reasons = Array.from(sh.querySelectorAll(".v2-rep-chk:checked")).map((c) => c.value);
          const detail = sh.querySelector("#v2-rep-txt").value.trim();
          if (!reasons.length) { V2.toast("请至少选择一项举报理由"); return; }
          if (detail.length < 6) { V2.toast("请填写至少 6 字的详细说明"); return; }
          const r = await V2.api("/api/v1/reports", {
            method: "POST",
            body: JSON.stringify({ itemId: it.id, reasons, detail, customReason: detail.slice(0, 40), evidenceUrls })
          });
          V2.closeSheet();
          V2.toast(r.ok ? "举报已受理，感谢维护社区安全" : ((r.data && r.data.error) || "举报失败"));
        };
      }
    });
  }

  // ==================== WORK TAKEDOWN APPEAL (FIXED: exact backend schema!) ====================
  function openWorkAppealSheet(it) {
    let evidenceUrls = [];
    V2.openSheet({
      title: `下架作品正式申诉 · ${it.name}`,
      wide: true,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="v2-field"><label class="v2-label">申诉类型</label>
            ${V2.ui.selectHtml({
              id: "v2-wapl-cat",
              options: [
                { value: "misjudgment", label: "误判申诉（未违规）" },
                { value: "bug_fixed", label: "已完成整改请求复核" },
                { value: "original_proof", label: "原创 / 授权证明申诉" },
                { value: "false_report", label: "遭遇恶意举报申诉" }
              ]
            })}
          </div>
          <div class="v2-field"><label class="v2-label">正式申诉陈述（至少 20 字）</label><textarea class="v2-textarea" id="v2-wapl-reb" placeholder="请详细陈述申诉事实与理由…" maxlength="800"></textarea></div>
          <div class="v2-field"><label class="v2-label">证据摘要（至少 10 字）</label><input class="v2-input" id="v2-wapl-evi" placeholder="例如：已提供工程源码与原创授权截图" maxlength="200" /></div>
          <div class="v2-field"><label class="v2-label">整改说明（至少 10 字）</label><input class="v2-input" id="v2-wapl-fix" placeholder="例如：已移除敏感字眼并重新打包测试通过" maxlength="200" /></div>
          <div class="v2-field"><label class="v2-label">联系 QQ / 邮箱（选填）</label><input class="v2-input" id="v2-wapl-qq" maxlength="64" /></div>
          <div style="display:flex;align-items:center;gap:10px;">
            <label class="v2-btn v2-btn-subtle v2-btn-sm" style="cursor:pointer;">${V2.icon("image", 16)}<span>附带证据截图</span><input type="file" id="v2-wapl-file" accept="image/*" multiple class="hidden" /></label>
            <span id="v2-wapl-ecnt" style="font-size:12.5px;color:var(--ink-secondary);">已上传 0 张</span>
          </div>
          ${V2.ui.checkboxHtml({ id: "v2-wapl-pledge", label: "我承诺以上申诉陈述与证明材料真实有效，愿承担相应审核责任", checked: true, row: true })}
        </div>
      `,
      footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-wapl-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-wapl-go">提交正式申诉</button>`,
      onMount: (sh) => {
        sh.querySelector("#v2-wapl-no").onclick = V2.closeSheet;
        const fi = sh.querySelector("#v2-wapl-file");
        const ec = sh.querySelector("#v2-wapl-ecnt");
        fi.onchange = async () => {
          for (const f of Array.from(fi.files || []).slice(0, 3 - evidenceUrls.length)) {
            const fd = new FormData();
            fd.append("file", f);
            const r = await V2.api("/api/v1/reports/evidence", { method: "POST", body: fd });
            if (r.ok && r.data && r.data.url) { evidenceUrls.push(r.data.url); ec.textContent = `已上传 ${evidenceUrls.length} 张`; }
          }
          fi.value = "";
        };
        sh.querySelector("#v2-wapl-go").onclick = async () => {
          const rebuttal = sh.querySelector("#v2-wapl-reb").value.trim();
          const evidenceSummary = sh.querySelector("#v2-wapl-evi").value.trim();
          const fixStatement = sh.querySelector("#v2-wapl-fix").value.trim();
          if (rebuttal.length < 20) { V2.toast("正式申诉陈述需至少 20 字"); return; }
          if (evidenceSummary.length < 10) { V2.toast("证据摘要需至少 10 字"); return; }
          if (fixStatement.length < 10) { V2.toast("整改说明需至少 10 字"); return; }
          if (!sh.querySelector("#v2-wapl-pledge").checked) { V2.toast("请勾选真实性承诺"); return; }
          const r = await V2.api("/api/v1/work-appeals", {
            method: "POST",
            body: JSON.stringify({
              itemId: it.id,
              category: sh.querySelector("#v2-wapl-cat").value,
              rebuttal,
              evidenceSummary,
              fixStatement,
              contactQq: sh.querySelector("#v2-wapl-qq").value.trim(),
              evidenceUrls,
              pledgeConfirmed: true
            })
          });
          V2.closeSheet();
          V2.toast(r.ok ? "正式申诉已提交，审核结果将通过消息中心通知" : ((r.data && r.data.error) || "提交失败"));
        };
      }
    });
  }

  V2.detail = { renderDetail, cleanupDetailObserver, openWorkAppealSheet };
})();
