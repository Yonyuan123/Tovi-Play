/* ==========================================================================
   Tovi Play 2.0 — Play Console (v2.1: 100% Backend-Aligned My Works,
   RPK/Theme Upload & Update, Analytics SVG + Funnel, Feedback Sent/Received,
   Ephemeral Drop Live TTL + Preview, DIY/Sandbox Shell)
   ========================================================================== */
(function () {
  "use strict";
  const V2 = window.ToviV2;

  const TABS = [
    { id: "works", icon: "apps", label: "我的作品" },
    { id: "upload-rpk", icon: "upload", label: "发布 RPK" },
    { id: "upload-theme", icon: "palette", label: "上传主题" },
    { id: "analytics", icon: "chart", label: "数据与兼容" },
    { id: "feedback", icon: "chat", label: "用户反馈" },
    { id: "drop", icon: "folder", label: "手表闪传" },
    { id: "diy", icon: "sparkles", label: "DIY 工坊" },
    { id: "sandbox", icon: "watch", label: "手表沙盒" }
  ];

  let _dropTicker = null;
  function cleanupConsoleTimers() {
    if (_dropTicker) { clearInterval(_dropTicker); _dropTicker = null; }
  }

  async function renderConsole(stage, tab, queryParams, seq) {
    cleanupConsoleTimers();
    V2.hideStickyBar();
    const curTab = TABS.some((t) => t.id === tab) ? tab : "works";

    if (!V2.isAuthed() && curTab !== "sandbox") {
      stage.innerHTML = `
        <div class="v2-sec-head"><h1 class="v2-sec-title" style="font-size:24px;">Play Console 创作中心</h1></div>
        <div class="v2-card" style="text-align:center;padding:42px 20px;">
          <div style="font-size:18px;font-weight:700;margin-bottom:8px;">登录手表账号以进入创作者工作台</div>
          <p style="font-size:14px;color:var(--ink-secondary);max-width:420px;margin:0 auto 20px;">发布与更新 RPK/主题、查看实时机型转化漏斗、回复用户反馈以及管理手表临时闪传文件。</p>
          <button type="button" class="v2-btn v2-btn-primary" id="v2-con-login">${V2.icon("watch", 18)}<span>绑定 / 登录手表</span></button>
        </div>
      `;
      stage.querySelector("#v2-con-login").onclick = () => V2.social.openLoginSheet();
      return;
    }

    stage.innerHTML = `
      <div class="v2-sec-head" style="margin-bottom:14px;">
        <div>
          <h1 class="v2-sec-title" style="font-size:24px;">Play Console 创作中心</h1>
          <p class="v2-sec-sub">面向创作者与开发者的作品发布、数据洞察与工具工作台</p>
        </div>
      </div>
      <div class="v2-console-shell">
        <nav class="v2-console-nav" aria-label="创作中心导航">
          ${TABS.map((t) => `<a href="#/console/${t.id}" class="v2-cnav-btn ${curTab === t.id ? "active" : ""}">${V2.icon(t.icon, 18)}<span>${t.label}</span></a>`).join("")}
        </nav>
        <div id="v2-console-pane"><div class="v2-skel" style="height:260px;border-radius:var(--r-lg);"></div></div>
      </div>
    `;

    const pane = stage.querySelector("#v2-console-pane");
    if (curTab === "works") return renderMyWorks(pane, seq);
    if (curTab === "upload-rpk") return renderUploadRpk(pane, queryParams);
    if (curTab === "upload-theme") return renderUploadTheme(pane, queryParams);
    if (curTab === "analytics") return renderAnalytics(pane, "30d", "all", seq);
    if (curTab === "feedback") return renderCreatorFeedbacks(pane, "received", seq);
    if (curTab === "drop") return renderEphemeralDrop(pane, seq);
    if (curTab === "diy") return renderEmbedStudio(pane, "diy", "DIY 主题可视化创作工坊");
    if (curTab === "sandbox") return renderEmbedStudio(pane, "sandbox", "在线手表 RPK 沙盒模拟器");
  }

  // ==================== 1. MY WORKS (FIXED: published + takedown + pending + quarantine!) ====================
  async function renderMyWorks(pane, seq) {
    const [rpkRes, thRes] = await Promise.all([
      V2.api("/api/v1/rpk/mine"),
      V2.api("/api/v1/uploads/mine")
    ]);
    if (seq && !V2.isRouteActive(seq)) return;

    const rd = rpkRes.data || {};
    const td = thRes.data || {};
    const tagList = (arr, store, st) => (Array.isArray(arr) ? arr : []).map((x) => Object.assign({}, x, { _store: store, _bucket: st }));
    const rpksPub = tagList(rd.published, "rpk", "published");
    const rpksPen = tagList(rd.pending, "rpk", "pending");
    const rpksQua = tagList(rd.quarantine, "rpk", "quarantine");
    const rpksTd = tagList(rd.takedown, "rpk", "takedown");
    const thPub = tagList(td.items || td.uploads, "theme", "published");
    const thTd = tagList(td.takedown, "theme", "takedown");
    const all = rpksPub.concat(thPub, rpksPen, rpksQua, rpksTd, thTd);

    let filter = "all";

    const statusBadge = (it) => {
      if (it._bucket === "takedown" || it.isTakenDown) return `<span class="v2-vbadge" style="background:var(--danger-soft);color:var(--danger);">已下架 · 可申诉/整改</span>`;
      if (it._bucket === "quarantine" || it.quarantined) return `<span class="v2-vbadge" style="background:var(--warn-soft);color:var(--warn);">隔离审查中</span>`;
      if (it._bucket === "pending") return `<span class="v2-vbadge purple">审核中</span>`;
      if (it.isBeta) return `<span class="v2-vbadge purple">灰度内测</span>`;
      return `<span class="v2-vbadge green">已上架</span>`;
    };

    function draw() {
      const shown = filter === "all" ? all : all.filter((x) => x._bucket === filter);
      pane.innerHTML = `
        <div class="v2-kpi-grid">
          <div class="v2-kpi"><div class="v2-kpi-val">${all.length}</div><div class="v2-kpi-lbl">全部作品</div></div>
          <div class="v2-kpi"><div class="v2-kpi-val">${rpksPub.length + thPub.length}</div><div class="v2-kpi-lbl">已上架</div></div>
          <div class="v2-kpi"><div class="v2-kpi-val">${rpksPen.length + rpksQua.length}</div><div class="v2-kpi-lbl">审核 / 隔离</div></div>
          <div class="v2-kpi"><div class="v2-kpi-val">${rpksTd.length + thTd.length}</div><div class="v2-kpi-lbl">被下架</div></div>
        </div>
        <div class="v2-chip-row" style="margin-bottom:14px;">
          ${[
            ["all", `全部 (${all.length})`],
            ["published", `已上架 (${rpksPub.length + thPub.length})`],
            ["pending", `审核中 (${rpksPen.length})`],
            ["quarantine", `隔离区 (${rpksQua.length})`],
            ["takedown", `已下架 (${rpksTd.length + thTd.length})`]
          ].map(([k, l]) => `<button type="button" class="v2-chip ${filter === k ? "active" : ""}" data-wf="${k}">${l}</button>`).join("")}
        </div>
        ${!shown.length ? `
          <div class="v2-card v2-empty">
            <div class="v2-empty-title">当前分组暂无作品</div>
            <div style="display:flex;gap:10px;margin-top:6px;">
              <a href="#/console/upload-rpk" class="v2-btn v2-btn-primary v2-btn-sm">发布 RPK 应用</a>
              <a href="#/console/upload-theme" class="v2-btn v2-btn-tonal v2-btn-sm">上传主题资源</a>
            </div>
          </div>
        ` : `
          <div class="v2-list-card">
            ${shown.map((it, idx) => {
              const isRpk = it._store === "rpk" || String(it.id || it.itemId || "").startsWith("rpk_");
              const img = isRpk ? (it.iconUrl || it.previewUrl || "/assets/logo_128.png") : (it.previewUrl || "/assets/logo_128.png");
              const title = it.name || it.itemName || it.packageName || it.id || it.quarantineId || "未命名作品";
              const reasonTxt = it.takedownReason || it.quarantineReason || (Array.isArray(it.reasons) ? it.reasons.join(" / ") : "") || it.updatedAtText || it.createdAtText || "";
              const needsSheet = (it._bucket === "quarantine") || (it._bucket === "pending") || (it._bucket === "takedown" && !isRpk);
              const href = it.id ? `#/item/${isRpk ? "rpk" : "theme"}/${encodeURIComponent(it.id)}` : "#/console/works";
              if (needsSheet) {
                return `
                  <button type="button" class="v2-row-btn" data-work-sheet="${idx}">
                    <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                      <img src="${V2.esc(img)}" style="width:46px;height:46px;border-radius:11px;object-fit:cover;flex-shrink:0;background:var(--bg-subtle);" alt="" />
                      <div style="min-width:0;flex:1;">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(title)}</b>
                          ${statusBadge(it)}
                        </div>
                        <div class="tabular" style="font-size:12.5px;color:var(--ink-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                          ${isRpk && it.versionName ? `v${V2.esc(it.versionName)} · ` : ""}${it.sizeBytes || it.sizeKb ? V2.fmtSize(it.sizeBytes, it.sizeKb) + " · " : ""}${V2.esc(reasonTxt)}
                        </div>
                      </div>
                    </div>
                    ${V2.icon("chev_right", 18)}
                  </button>
                `;
              }
              return `
                <a href="${href}" class="v2-row-btn">
                  <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                    <img src="${V2.esc(img)}" style="width:46px;height:46px;border-radius:11px;object-fit:cover;flex-shrink:0;background:var(--bg-subtle);" alt="" />
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(title)}</b>
                        ${statusBadge(it)}
                      </div>
                      <div class="tabular" style="font-size:12.5px;color:var(--ink-secondary);margin-top:3px;">
                        ${isRpk ? `v${V2.esc(it.versionName || "1.0")} · ` : ""}${it.sizeBytes || it.sizeKb ? V2.fmtSize(it.sizeBytes, it.sizeKb) + " · " : ""}${V2.esc(reasonTxt)}
                      </div>
                    </div>
                  </div>
                  ${V2.icon("chev_right", 18)}
                </a>
              `;
            }).join("")}
          </div>
        `}
      `;
      pane.querySelectorAll("[data-wf]").forEach((b) => { b.onclick = () => { filter = b.dataset.wf; draw(); }; });
      pane.querySelectorAll("[data-work-sheet]").forEach((b) => {
        b.onclick = () => {
          const it = shown[Number(b.dataset.workSheet)];
          if (!it) return;
          const title = it.name || it.itemName || it.packageName || it.id || "作品状态";
          const reason = it.takedownReason || it.quarantineReason || (Array.isArray(it.reasons) ? it.reasons.join("\n") : "") || "正在排队等待平台合规与安全复核";
          if (it._bucket === "takedown") {
            V2.openSheet({
              title: `已下架作品 · ${title}`,
              bodyHtml: `
                <div style="padding:12px 14px;border-radius:var(--r-sm);background:var(--danger-soft);color:var(--danger);font-size:13.5px;line-height:1.6;margin-bottom:14px;">
                  <b>下架原因：</b>${V2.esc(reason)}
                </div>
                <p style="margin:0;font-size:13.5px;color:var(--ink-secondary);line-height:1.6;">如您认为存在误判或已完成整改，可直接发起正式申诉或提交整改后的新包。</p>
              `,
              footHtml: `
                <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-td-reup">整改重提</button>
                <button type="button" class="v2-btn v2-btn-danger v2-btn-sm" id="v2-td-apl">发起正式申诉</button>
              `,
              onMount: (sh) => {
                sh.querySelector("#v2-td-reup").onclick = () => {
                  V2.closeSheet();
                  V2.navigate(`#/console/upload-theme?update=${encodeURIComponent(it.id || it.itemId || "")}`);
                };
                sh.querySelector("#v2-td-apl").onclick = () => {
                  V2.closeSheet();
                  if (V2.detail && V2.detail.openWorkAppealSheet) {
                    V2.detail.openWorkAppealSheet({ id: it.id || it.itemId, name: title });
                  }
                };
              }
            });
          } else {
            V2.openSheet({
              title: `${it._bucket === "quarantine" ? "隔离复核中" : "审核排队中"} · ${title}`,
              bodyHtml: `
                <div style="display:flex;flex-direction:column;gap:10px;font-size:13.5px;line-height:1.6;">
                  <div><span style="color:var(--ink-secondary);">记录编号：</span><code style="font-family:var(--font-mono);">${V2.esc(it.quarantineId || it.id || it.itemId || "-")}</code></div>
                  ${it.packageName ? `<div><span style="color:var(--ink-secondary);">应用包名：</span><code style="font-family:var(--font-mono);">${V2.esc(it.packageName)}</code></div>` : ""}
                  <div style="padding:12px 14px;border-radius:var(--r-sm);background:var(--bg-subtle);white-space:pre-wrap;">${V2.esc(reason)}</div>
                </div>
              `,
              footHtml: it.itemId ? `<a href="#/item/rpk/${encodeURIComponent(it.itemId)}" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-q-open">查看线上旧版</a>` : "",
              onMount: (sh) => { const lk = sh.querySelector("#v2-q-open"); if (lk) lk.onclick = V2.closeSheet; }
            });
          }
        };
      });
    }
    draw();
  }

  async function openDistributionTermsSheet() {
    return V2.openLegal("distribution");
  }

  // ==================== 2. UPLOAD / UPDATE / REUPLOAD RPK (100% Backend-Aligned) ====================
  function renderUploadRpk(pane, queryParams) {
    const updId = (queryParams && queryParams.get("update")) || "";
    const reupId = (queryParams && queryParams.get("reupload")) || "";
    const isUpdateOnly = Boolean(updId && !reupId);

    pane.innerHTML = `
      <div class="v2-card">
        <div class="v2-card-h">
          <span>${isUpdateOnly ? `发布 RPK 新版本 (${V2.esc(updId)})` : (reupId ? `整改重提 RPK (${V2.esc(reupId)})` : "发布全新 RPK 快应用")}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-rpk-terms-btn">《分发管理办法》</button>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-rpk-creator-btn">《创作者版权协议》</button>
          </div>
        </div>
        <form id="v2-up-rpk-form" style="display:flex;flex-direction:column;gap:14px;">
          <div class="v2-field">
            <label class="v2-label">选择 .rpk 安装包（云端自动解析 manifest、图标与合规校验）</label>
            ${V2.ui.dropzoneHtml({ id: "v2-rpk-file", accept: ".rpk,.zip", title: "点击选择或拖拽 .rpk 安装包", sub: "自动安全扫描 · 解析包名与版本号", icon: "upload" })}
            <div id="v2-rpk-inspect-box" style="font-size:13px;color:var(--ink-secondary);"></div>
          </div>
          ${!isUpdateOnly ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
              <div class="v2-field"><label class="v2-label">应用名称</label><input class="v2-input" id="v2-rpk-name" placeholder="自动识别或手动填写" maxlength="32" /></div>
              <div class="v2-field"><label class="v2-label">应用分类</label>
                ${V2.ui.selectHtml({
                  id: "v2-rpk-cat",
                  options: V2.RPK_CATS.filter((c) => !["all", "featured", "fav"].includes(c.id)).map((c) => ({ value: c.id, label: c.label }))
                })}
              </div>
              <div class="v2-field"><label class="v2-label">原作者署名（选填）</label><input class="v2-input" id="v2-rpk-author" placeholder="默认使用你的昵称" maxlength="24" /></div>
            </div>
          ` : ""}
          <div class="v2-field"><label class="v2-label">${isUpdateOnly ? "本次版本更新日志" : "应用简介"}</label><textarea class="v2-textarea" id="v2-rpk-desc" placeholder="${isUpdateOnly ? "说明本次修复、新增功能或适配改动（不会覆盖原应用简介）…" : "清晰介绍应用亮点、操作说明或兼容提示…"}" maxlength="600"></textarea></div>
          ${isUpdateOnly ? `<div class="v2-field"><label class="v2-label">更新应用简介（选填，留空保持原有简介不变）</label><textarea class="v2-textarea" id="v2-rpk-newdesc" rows="2" placeholder="仅在需要修改商店简介时填写…" maxlength="600"></textarea></div>` : ""}
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
            <div class="v2-field">
              <label class="v2-label">Credit 定价（0 = 免费，普通上限 50 / 认证 100）</label>
              ${V2.ui.stepperHtml({ id: "v2-rpk-price", value: 0, min: 0, max: 100, step: 5, suffix: "Credit" })}
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                ${[0, 10, 20, 50, 100].map((v) => `<button type="button" class="v2-chip" data-rpk-pchip="${v}" style="min-height:26px;font-size:11.5px;padding:0 10px;">${v === 0 ? "免费" : v + " C"}</button>`).join("")}
              </div>
            </div>
            <div class="v2-field">
              <label class="v2-label">应用截图（可选，最多 10 张）</label>
              ${V2.ui.dropzoneHtml({ id: "v2-rpk-shots", accept: "image/*", multiple: true, title: "点击或拖拽上传应用截图", sub: "支持多选 PNG / JPG / WebP", icon: "image" })}
              <div id="v2-rpk-shots-prev" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;"></div>
            </div>
          </div>
          ${!isUpdateOnly ? `
            <div class="v2-field">
              <label class="v2-label">相关链接（选填，每行一条：名称 | https://链接，最多 5 条）</label>
              <textarea class="v2-textarea" id="v2-rpk-links" rows="2" placeholder="开源仓库 | https://github.com/..."></textarea>
            </div>
          ` : ""}
          <div class="v2-toggle-grid">
            ${V2.ui.switchHtml({ id: "v2-rpk-webdl", label: "允许官网公开下载原包", checked: true, row: true })}
            ${V2.ui.switchHtml({ id: "v2-rpk-histdl", label: "公开历史版本下载", checked: true, row: true })}
            ${V2.ui.switchHtml({ id: "v2-rpk-beta", label: "先发灰度内测版", desc: "仅凭内测码或白名单手表可见", checked: false, row: true })}
            ${V2.ui.checkboxHtml({ id: "v2-rpk-agree", label: "我已阅读并同意《Tovi Play 分发管理办法》", checked: true, row: true })}
          </div>
          <div class="v2-field hidden" id="v2-rpk-beta-wl-wrap">
            <label class="v2-label">灰度内测白名单令牌（选填，多个以空格或换行分隔）</label>
            <input class="v2-input" id="v2-rpk-beta-wl" placeholder="例如：ABCD1234 EFGH5678" />
          </div>
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button type="submit" class="v2-btn v2-btn-primary" id="v2-rpk-sub">${V2.icon("upload", 17)}<span>${isUpdateOnly ? "提交新版本" : "提交上架审核"}</span></button>
          </div>
        </form>
      </div>
    `;

    V2.ui.mountAll(pane);
    pane.querySelector("#v2-rpk-terms-btn").onclick = openDistributionTermsSheet;
    const rpkCrBtn = pane.querySelector("#v2-rpk-creator-btn");
    if (rpkCrBtn) rpkCrBtn.onclick = () => V2.openLegal("creator");
    pane.querySelectorAll("[data-rpk-pchip]").forEach((b) => {
      b.onclick = () => { pane.querySelector("#v2-rpk-price").value = b.dataset.rpkPchip; };
    });
    const betaChk = pane.querySelector("#v2-rpk-beta");
    const betaWlWrap = pane.querySelector("#v2-rpk-beta-wl-wrap");
    if (betaChk && betaWlWrap) betaChk.onchange = () => betaWlWrap.classList.toggle("hidden", !betaChk.checked);

    let selectedShots = [];
    const shotsInp = pane.querySelector("#v2-rpk-shots");
    const shotsPrev = pane.querySelector("#v2-rpk-shots-prev");
    function drawShotThumbs() {
      const dz = shotsInp && shotsInp.closest(".v2-dropzone");
      if (dz) {
        const tEl = dz.querySelector(".v2-dz-title");
        const pEl = dz.querySelector(".v2-dz-pill");
        if (selectedShots.length) {
          if (tEl) tEl.textContent = `已添加 ${selectedShots.length} 张应用截图`;
          if (pEl) pEl.textContent = "继续添加";
          dz.classList.add("has-file");
        } else {
          if (tEl) tEl.textContent = dz.getAttribute("data-dz-default") || "点击或拖拽上传应用截图";
          if (pEl) pEl.textContent = "选择文件";
          dz.classList.remove("has-file");
        }
      }
      if (!shotsPrev) return;
      if (shotsPrev._blobUrls) {
        shotsPrev._blobUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
      }
      shotsPrev._blobUrls = [];
      shotsPrev.innerHTML = selectedShots.map((f, i) => {
        const u = URL.createObjectURL(f);
        shotsPrev._blobUrls.push(u);
        return `
        <div style="position:relative;">
          <img src="${u}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;" alt="" />
          <button type="button" data-rm-rshot="${i}" style="position:absolute;top:-5px;right:-5px;width:18px;height:18px;border-radius:50%;background:var(--danger);color:#fff;font-size:11px;">×</button>
        </div>
      `;
      }).join("");
      shotsPrev.querySelectorAll("[data-rm-rshot]").forEach((b) => {
        b.onclick = () => { selectedShots.splice(Number(b.dataset.rmRshot), 1); drawShotThumbs(); };
      });
    }
    if (shotsInp) {
      shotsInp.onchange = () => {
        selectedShots = selectedShots.concat(Array.from(shotsInp.files || [])).slice(0, 10);
        shotsInp.value = "";
        drawShotThumbs();
      };
    }

    const fileEl = pane.querySelector("#v2-rpk-file");
    const inspBox = pane.querySelector("#v2-rpk-inspect-box");
    fileEl.onchange = async () => {
      const f = fileEl.files && fileEl.files[0];
      if (!f) return;
      inspBox.textContent = "正在云端安全扫描并解析 manifest…";
      const fd = new FormData();
      fd.append("file", f);
      const r = await V2.api("/api/v1/rpk/inspect", { method: "POST", body: fd });
      if (r.ok && r.data) {
        // FIXED: backend returns { inspect: { packageName, name, versionName, versionCode, compatReport } }
        const mf = r.data.inspect || r.data.manifest || r.data;
        const cr = mf.compatReport || null;
        let html = `<div><span style="color:var(--ok);font-weight:700;">校验通过</span> · 包名 <code>${V2.esc(mf.packageName || mf.package || "-")}</code> · v${V2.esc(mf.versionName || "1.0")} (code ${Number(mf.versionCode || 1)}) · ${V2.fmtSize(f.size)}</div>`;
        if (cr) {
          const gClr = cr.healthGrade === "A" ? "var(--ok)" : (cr.healthGrade === "B" ? "#D97706" : "var(--danger)");
          const oomClr = cr.oomRisk === "LOW" ? "var(--ok)" : (cr.oomRisk === "MEDIUM" ? "#D97706" : "var(--danger)");
          const mtx = (cr.firmwareMatrix || []).map((m) => {
            const c = m.status === "ok" ? "var(--ok)" : (m.status === "caution" ? "#D97706" : "var(--danger)");
            return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:11.5px;background:var(--bg-subtle);border:1px solid var(--border);"><span style="width:6px;height:6px;border-radius:50%;background:${c};"></span><b>${V2.esc(m.tier)}</b></span>`;
          }).join("");
          const advs = (cr.advisories || []).slice(0, 6).map((a) => {
            const isW = a.severity === "warn";
            const bdr = isW ? "rgba(217,119,6,.35)" : "var(--border)";
            const bg = isW ? "rgba(217,119,6,.07)" : "var(--bg-subtle)";
            const tag = isW ? `<span style="color:#D97706;font-weight:700;">[注意]</span>` : `<span style="color:var(--accent-ink);font-weight:700;">[提示]</span>`;
            return `<div style="padding:8px 10px;border-radius:10px;border:1px solid ${bdr};background:${bg};font-size:12px;line-height:1.55;"><div>${tag} <b>${V2.esc(a.title)}</b></div><div style="color:var(--ink-secondary);margin-top:2px;">${V2.esc(a.detail)}</div><div style="color:var(--ink-tertiary);margin-top:2px;">建议：${V2.esc(a.advice)}</div></div>`;
          }).join("");
          html += `
            <div style="margin-top:10px;padding:12px;border-radius:var(--r-md);border:1px solid var(--border);background:var(--bg-surface);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;">
                <span>静态健康评级：<b style="color:${gClr};">${V2.esc(cr.healthGrade || "A")}</b></span>
                <span>OOM 风险：<b style="color:${oomClr};">${V2.esc(cr.oomRisk || "LOW")}</b></span>
                ${cr.totalImageRamKb ? `<span style="color:var(--ink-secondary);">图片显存估算：${V2.esc(String(cr.totalImageRamKb))} KB</span>` : ""}
              </div>
              ${mtx ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${mtx}</div>` : ""}
              ${advs ? `<div style="display:flex;flex-direction:column;gap:6px;">${advs}</div>` : `<div style="font-size:12px;color:var(--ok);">未发现 OOM 或固件模块兼容风险，可直接发布。</div>`}
            </div>
          `;
        }
        inspBox.innerHTML = html;
        const nmInp = pane.querySelector("#v2-rpk-name");
        if (nmInp && !nmInp.value && mf.name) nmInp.value = mf.name;
      } else {
        inspBox.innerHTML = `<span style="color:var(--danger);font-weight:600;">校验提示：${V2.esc((r.data && r.data.error) || "解析失败")}</span>`;
      }
    };

    pane.querySelector("#v2-up-rpk-form").onsubmit = async (e) => {
      e.preventDefault();
      const f = fileEl.files && fileEl.files[0];
      if (!f) { V2.toast("请先选择 .rpk 文件"); return; }
      if (!pane.querySelector("#v2-rpk-agree").checked) { V2.toast("请先同意《分发管理办法》"); return; }
      const btn = pane.querySelector("#v2-rpk-sub");
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span>正在上传与安全校验…</span>`;
      try {
        const fd = new FormData();
        fd.append("file", f);
        fd.append("termsAccepted", "1");
        const txt = pane.querySelector("#v2-rpk-desc").value.trim();
        if (isUpdateOnly) {
          fd.append("changelog", txt);
          const ndEl = pane.querySelector("#v2-rpk-newdesc");
          const nd = ndEl ? ndEl.value.trim() : "";
          if (nd) fd.append("desc", nd);
        } else {
          fd.append("name", (pane.querySelector("#v2-rpk-name").value || "").trim());
          fd.append("rpkCategory", pane.querySelector("#v2-rpk-cat").value);
          fd.append("category", pane.querySelector("#v2-rpk-cat").value);
          const wa = (pane.querySelector("#v2-rpk-author") && pane.querySelector("#v2-rpk-author").value.trim()) || "";
          if (wa) { fd.append("author", wa); fd.append("workAuthor", wa); }
          fd.append("desc", txt);
          const lksRaw = (pane.querySelector("#v2-rpk-links") && pane.querySelector("#v2-rpk-links").value) || "";
          const lks = lksRaw.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 5).map((ln) => {
            const p = ln.split("|").map((s) => s.trim());
            return p.length >= 2 ? { label: p[0], url: p[1] } : { label: "相关链接", url: p[0] };
          }).filter((x) => /^https?:\/\//i.test(x.url));
          if (lks.length) fd.append("relatedLinks", JSON.stringify(lks));
        }
        fd.append("creditPrice", String(Math.max(0, Number(pane.querySelector("#v2-rpk-price").value || 0))));
        fd.append("allowWebDownload", pane.querySelector("#v2-rpk-webdl").checked ? "1" : "0");
        fd.append("allowHistoryDownload", pane.querySelector("#v2-rpk-histdl").checked ? "1" : "0");
        fd.append("isBeta", pane.querySelector("#v2-rpk-beta").checked ? "1" : "0");
        const wlRaw = (pane.querySelector("#v2-rpk-beta-wl") && pane.querySelector("#v2-rpk-beta-wl").value.trim()) || "";
        if (pane.querySelector("#v2-rpk-beta").checked && wlRaw) {
          fd.append("betaWhitelist", wlRaw.split(/[\s,]+/).map((x) => V2.normalizeTok(x)).filter(Boolean).join(","));
        }
        selectedShots.slice(0, 10).forEach((sf) => fd.append("previews", sf));

        const ep = isUpdateOnly ? `/api/v1/rpk/${encodeURIComponent(updId)}/update` : "/api/v1/rpk/upload";
        const r = await V2.api(ep, { method: "POST", body: fd });
        if (r.ok) {
          V2.toast(isUpdateOnly ? "新版本提交成功！" : "RPK 提交成功！");
          V2.navigate("#/console/works");
        } else {
          V2.toast((r.data && r.data.error) || "提交失败");
        }
      } catch (_) {
        V2.toast("网络上传异常或超时，请稍后重试");
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    };
  }

  // ==================== 3. UPLOAD / UPDATE THEME (FIXED: termsAccepted, desc, inspect & update!) ====================
  function renderUploadTheme(pane, queryParams) {
    const updId = (queryParams && queryParams.get("update")) || "";
    pane.innerHTML = `
      <div class="v2-card">
        <div class="v2-card-h">
          <span>${updId ? `更新主题资源包 (${V2.esc(updId)})` : "上传主题 / 字体 / 表盘 / 壁纸资源"}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-th-terms-btn">《分发管理办法》</button>
            <button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-th-creator-btn">《创作者版权协议》</button>
          </div>
        </div>
        <form id="v2-up-th-form" style="display:flex;flex-direction:column;gap:14px;">
          ${!updId ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
              <div class="v2-field"><label class="v2-label">资源类型</label>
                ${V2.ui.selectHtml({
                  id: "v2-th-kind",
                  options: [
                    { value: "font", label: "全局字体 (.ttf / .otf / .zip)" },
                    { value: "dial", label: "表盘资源 (.zip)" },
                    { value: "icon", label: "桌面图标 (.zip)" },
                    { value: "headframe", label: "头像框 (.png / .zip)" },
                    { value: "wallpaper", label: "手表壁纸 (.png / .jpg / .webp)" },
                    { value: "personal_bg", label: "个人中心背景 (.png / .jpg)" }
                  ]
                })}
              </div>
              <div class="v2-field"><label class="v2-label">作品名称</label><input class="v2-input" id="v2-th-name" placeholder="给作品起个响亮的名字" maxlength="32" required /></div>
              <div class="v2-field"><label class="v2-label">原作者署名（选填）</label><input class="v2-input" id="v2-th-author" placeholder="默认使用你的昵称" maxlength="24" /></div>
            </div>
          ` : `
            <div class="v2-field"><label class="v2-label">修改作品名称（选填，留空保持原名）</label><input class="v2-input" id="v2-th-name" placeholder="留空不修改名称" maxlength="32" /></div>
          `}
          <div class="v2-field">
            <label class="v2-label">${updId ? "替换资源文件（选填，留空仅更新文案/日志）" : "选择资源文件（云端自动转码与固件合规预检）"}</label>
            ${V2.ui.dropzoneHtml({ id: "v2-th-file", title: updId ? "点击或拖拽替换资源文件（可选）" : "点击选择或拖拽主题 / 字体 / 图片文件", sub: "云端自动转码 · 固件规范校验", icon: "upload" })}
            <div id="v2-th-insp" style="font-size:13px;color:var(--ink-secondary);"></div>
          </div>
          <div class="v2-field"><label class="v2-label">${updId ? "本次更新日志" : "简介说明"}</label><textarea class="v2-textarea" id="v2-th-desc" placeholder="${updId ? "说明本次更新内容（不会覆盖原有简介）…" : "介绍风格、适配说明或亮点…"}" maxlength="400"></textarea></div>
          ${updId ? `<div class="v2-field"><label class="v2-label">修改作品简介（选填，留空保持原简介不变）</label><textarea class="v2-textarea" id="v2-th-newdesc" rows="2" maxlength="400"></textarea></div>` : ""}
          ${!updId ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
              <div class="v2-field"><label class="v2-label">可见范围</label>
                ${V2.ui.selectHtml({
                  id: "v2-th-vis",
                  options: [
                    { value: "public", label: "公开上架商店大厅" },
                    { value: "private", label: "仅自己手表私有推送" }
                  ]
                })}
              </div>
              <div class="v2-field">
                <label class="v2-label">Credit 定价（0 = 免费，普通上限 50 / 认证 100）</label>
                ${V2.ui.stepperHtml({ id: "v2-th-price", value: 0, min: 0, max: 100, step: 5, suffix: "Credit" })}
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                  ${[0, 10, 20, 50, 100].map((v) => `<button type="button" class="v2-chip" data-th-pchip="${v}" style="min-height:26px;font-size:11.5px;padding:0 10px;">${v === 0 ? "免费" : v + " C"}</button>`).join("")}
                </div>
              </div>
            </div>
            <div class="v2-field">
              <label class="v2-label">相关链接（选填，每行一条：名称 | https://链接，最多 5 条）</label>
              <textarea class="v2-textarea" id="v2-th-links" rows="2" placeholder="作品主页 | https://..."></textarea>
            </div>
            <div class="v2-toggle-grid">
              ${V2.ui.switchHtml({ id: "v2-th-webdl", label: "允许官网公开下载", checked: true, row: true })}
              ${V2.ui.switchHtml({ id: "v2-th-beta", label: "先发灰度内测版", desc: "仅凭邀请码或白名单可见", checked: false, row: true })}
            </div>
            <div class="v2-field">
              <label class="v2-label">内测白名单手表令牌（选填，逗号/空格分隔，开启内测时生效）</label>
              <input class="v2-input" id="v2-th-beta-wl" placeholder="如 AB12CD34, EF56GH78" maxlength="160" />
            </div>
          ` : ""}
          ${V2.ui.checkboxHtml({ id: "v2-th-agree", label: "我已阅读并同意《Tovi Play 分发管理办法》", checked: true, row: true })}
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="v2-btn v2-btn-primary" id="v2-th-sub">${V2.icon("upload", 17)}<span>${updId ? "提交主题更新" : "校验并发布"}</span></button>
          </div>
        </form>
      </div>
    `;

    V2.ui.mountAll(pane);
    pane.querySelector("#v2-th-terms-btn").onclick = openDistributionTermsSheet;
    const thCrBtn = pane.querySelector("#v2-th-creator-btn");
    if (thCrBtn) thCrBtn.onclick = () => V2.openLegal("creator");
    pane.querySelectorAll("[data-th-pchip]").forEach((b) => {
      b.onclick = () => { pane.querySelector("#v2-th-price").value = b.dataset.thPchip; };
    });
    const fEl = pane.querySelector("#v2-th-file");
    const inspEl = pane.querySelector("#v2-th-insp");
    fEl.onchange = async () => {
      const f = fEl.files && fEl.files[0];
      if (!f || updId) return;
      inspEl.textContent = "正在执行固件合规预检…";
      const fd = new FormData();
      fd.append("kind", pane.querySelector("#v2-th-kind").value);
      fd.append("file", f);
      const r = await V2.api("/api/v1/upload/inspect", { method: "POST", body: fd });
      if (r.ok && r.data) {
        inspEl.innerHTML = `<span style="color:var(--ok);font-weight:600;">预检通过</span> · ${V2.fmtSize(f.size)}`;
      } else {
        inspEl.innerHTML = `<span style="color:var(--warn);font-weight:600;">预检提示：${V2.esc((r.data && r.data.error) || "请核对文件格式")}</span>`;
      }
    };

    pane.querySelector("#v2-up-th-form").onsubmit = async (e) => {
      e.preventDefault();
      const f = fEl.files && fEl.files[0];
      if (!f && !updId) { V2.toast("请选择文件"); return; }
      if (!pane.querySelector("#v2-th-agree").checked) { V2.toast("请同意分发管理办法"); return; }
      const btn = pane.querySelector("#v2-th-sub");
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span>正在上传与固件校验…</span>`;
      try {
        const fd = new FormData();
        if (f) fd.append("file", f);
        fd.append("termsAccepted", "1");
        const txt = pane.querySelector("#v2-th-desc").value.trim();
        if (updId) {
          fd.append("changelog", txt);
          const nm = (pane.querySelector("#v2-th-name") && pane.querySelector("#v2-th-name").value.trim()) || "";
          if (nm) fd.append("name", nm);
          const nd = (pane.querySelector("#v2-th-newdesc") && pane.querySelector("#v2-th-newdesc").value.trim()) || "";
          if (nd) fd.append("desc", nd);
        } else {
          fd.append("desc", txt);
          fd.append("kind", pane.querySelector("#v2-th-kind").value);
          fd.append("name", pane.querySelector("#v2-th-name").value.trim());
          const wa = (pane.querySelector("#v2-th-author") && pane.querySelector("#v2-th-author").value.trim()) || "";
          if (wa) { fd.append("author", wa); fd.append("workAuthor", wa); }
          fd.append("visibility", pane.querySelector("#v2-th-vis").value);
          fd.append("creditPrice", String(Math.max(0, Number(pane.querySelector("#v2-th-price").value || 0))));
          fd.append("allowWebDownload", (pane.querySelector("#v2-th-webdl") && pane.querySelector("#v2-th-webdl").checked) ? "1" : "0");
          fd.append("isBeta", (pane.querySelector("#v2-th-beta") && pane.querySelector("#v2-th-beta").checked) ? "1" : "0");
          const thWl = (pane.querySelector("#v2-th-beta-wl") && pane.querySelector("#v2-th-beta-wl").value.trim()) || "";
          if (pane.querySelector("#v2-th-beta") && pane.querySelector("#v2-th-beta").checked && thWl) {
            fd.append("betaWhitelist", thWl.split(/[\s,]+/).map((x) => V2.normalizeTok(x)).filter(Boolean).join(","));
          }
          const lksRaw = (pane.querySelector("#v2-th-links") && pane.querySelector("#v2-th-links").value) || "";
          const lks = lksRaw.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 5).map((ln) => {
            const p = ln.split("|").map((s) => s.trim());
            return p.length >= 2 ? { label: p[0], url: p[1] } : { label: "相关链接", url: p[0] };
          }).filter((x) => /^https?:\/\//i.test(x.url));
          if (lks.length) fd.append("relatedLinks", JSON.stringify(lks));
        }
        const ep = updId ? `/api/v1/items/${encodeURIComponent(updId)}/update` : "/api/v1/upload";
        const r = await V2.api(ep, { method: "POST", body: fd });
        if (r.ok) {
          V2.toast(updId ? "主题更新成功！" : "主题资源发布成功！");
          V2.navigate("#/console/works");
        } else {
          V2.toast((r.data && r.data.error) || "上传校验未通过");
        }
      } catch (_) {
        V2.toast("网络上传异常或超时，请稍后重试");
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    };
  }

  // ==================== 4. CREATOR ANALYTICS (FIXED: dailySeries + conversionFunnel OBJECT + creditSummary + alertModels!) ====================
  async function renderAnalytics(pane, range, channel, seq) {
    const rng = range === "7d" ? "7d" : "30d";
    const ch = channel || "all";
    const { ok, data } = await V2.api(`/api/v1/creator/analytics?range=${encodeURIComponent(rng)}&channel=${encodeURIComponent(ch)}`);
    if (seq && !V2.isRouteActive(seq)) return;

    if (!ok || !data) {
      pane.innerHTML = `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无创作者数据</div><div>${V2.esc((data && data.error) || "发布作品后即可查看真实转化漏斗与机型兼容矩阵")}</div></div>`;
      return;
    }
    const s = data.totals || data.summary || {};
    const per = data.periodTotals || {};
    const ct = data.compatTotals || {};
    const cs = data.creditSummary || {};
    const passRate = ct.passRatePct !== undefined ? Number(ct.passRatePct) : (ct.okCount || ct.failCount ? Math.round((Number(ct.okCount || 0) / Math.max(1, Number(ct.okCount || 0) + Number(ct.failCount || 0))) * 100) : 100);
    const models = data.modelCompatMatrix || [];
    const alertModels = Array.isArray(data.alertModels) ? data.alertModels : [];
    const funnelObj = (data.conversionFunnel && !Array.isArray(data.conversionFunnel)) ? data.conversionFunnel : null;
    const works = data.works || data.topWorks || [];
    const daily = Array.isArray(data.dailySeries) ? data.dailySeries : (Array.isArray(data.daily) ? data.daily : []);

    let activeMetric = "downloads";
    const metricDefs = [
      { key: "downloads", label: "下载", color: "var(--accent)" },
      { key: "views", label: "浏览", color: "#2563EB" },
      { key: "likes", label: "点赞", color: "#DB2777" },
      { key: "comments", label: "评论", color: "#7C3AED" },
      { key: "urges", label: "催更", color: "#D97706" }
    ];

    const funnelStages = funnelObj ? [
      { label: "详情页浏览", count: Number(funnelObj.views || 0), pct: 100 },
      { label: "装机 / 下载转化", count: Number(funnelObj.downloads || 0), pct: Number(funnelObj.dlRatePct || 0) },
      { label: "作品获赞互动", count: Number(funnelObj.likes || 0), pct: Number(funnelObj.likeRatePct || 0) },
      ...(Number(funnelObj.paidViews || 0) > 0 || Number(funnelObj.paidUnlocks || 0) > 0
        ? [{ label: "付费解锁转化", count: Number(funnelObj.paidUnlocks || 0), pct: Number(funnelObj.paidConvPct || 0) }]
        : [])
    ] : [];

    pane.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div class="v2-seg">
          ${[["all", "全频道"], ["rpk", "RPK 应用"], ["theme", "主题资源"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${ch === k ? "active" : ""}" data-ach="${k}">${l}</button>`).join("")}
        </div>
        <div class="v2-seg">
          ${[["7d", "近 7 天"], ["30d", "近 30 天"]].map(([k, l]) => `<button type="button" class="v2-seg-btn ${rng === k ? "active" : ""}" data-arng="${k}">${l}</button>`).join("")}
        </div>
      </div>

      <div class="v2-kpi-grid">
        <div class="v2-kpi"><div class="v2-kpi-val">${V2.fmtNum(s.downloads || 0)}</div><div class="v2-kpi-lbl">累计下载 · 周期 +${V2.fmtNum(per.downloads || 0)}</div></div>
        <div class="v2-kpi"><div class="v2-kpi-val">${V2.fmtNum(s.views || 0)}</div><div class="v2-kpi-lbl">作品浏览 · 周期 +${V2.fmtNum(per.views || 0)}</div></div>
        <div class="v2-kpi"><div class="v2-kpi-val">${V2.fmtNum(s.likes || 0)} / ${V2.fmtNum(s.comments || 0)}</div><div class="v2-kpi-lbl">点赞 / 评论 · 催更 ${V2.fmtNum(s.urges || 0)}</div></div>
        <div class="v2-kpi"><div class="v2-kpi-val">${passRate}%</div><div class="v2-kpi-lbl">实机可用率 (${Number(ct.okCount || 0)}✓/${Number(ct.failCount || 0)}✗)</div></div>
      </div>

      ${(Number(cs.totalEarned || 0) > 0 || Number(cs.totalSales || 0) > 0) ? `
        <div class="v2-card" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--ink-tertiary);text-transform:uppercase;">CREATOR INCENTIVE</div>
            <div class="tabular" style="font-size:20px;font-weight:800;margin-top:2px;">累计分成 ${Number(cs.totalEarned || 0)} Credit · 售出 ${Number(cs.totalSales || 0)} 份</div>
          </div>
          <span class="v2-chip" style="min-height:30px;">激励比例 ${Math.round(Number(cs.incentiveRate || 0.7) * 100)}%</span>
        </div>
      ` : ""}

      ${alertModels.length ? `
        <div class="v2-card" style="background:var(--danger-soft);box-shadow:inset 0 0 0 1px rgba(217,48,37,0.24);">
          <div style="font-weight:700;color:var(--danger);font-size:14px;margin-bottom:4px;">机型异常预警 (${alertModels.length} 款机型可用率偏低)</div>
          <div style="font-size:13px;color:var(--ink-primary);">${alertModels.map((m) => `${V2.esc(m.model || m.label)} (${m.passRatePct || 0}% · ${m.fail || m.failCount || 0}次异常)`).join(" · ")}</div>
        </div>
      ` : ""}

      ${daily.length ? `
        <div class="v2-card">
          <div class="v2-card-h">
            <span>近 ${rng === "7d" ? "7" : "30"} 天流量趋势</span>
            <div class="v2-chip-row" style="padding:0;margin:0;" id="v2-an-mchips">
              ${metricDefs.map((m) => `<button type="button" class="v2-chip ${m.key === activeMetric ? "active" : ""}" data-ametric="${m.key}" style="min-height:28px;font-size:12px;padding:0 10px;">${m.label}</button>`).join("")}
            </div>
          </div>
          <div id="v2-an-svg-host"></div>
          <div id="v2-an-tip" class="tabular" style="font-size:12px;color:var(--ink-secondary);margin-top:8px;min-height:18px;">悬停或点击柱状查看每日精确数值</div>
        </div>
      ` : ""}

      ${funnelStages.length ? `
        <div class="v2-card">
          <div class="v2-card-h"><span>作品转化漏斗（${rng === "7d" ? "近 7 天" : "近 30 天"}）</span></div>
          ${funnelStages.map((st) => `
            <div style="margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><b>${V2.esc(st.label)}</b><span class="tabular">${V2.fmtNum(st.count)} (${st.pct}%)</span></div>
              <div class="v2-rbar-track"><div class="v2-rbar-fill" style="width:${Math.min(100, Math.max(st.count > 0 ? 3 : 0, st.pct))}%"></div></div>
            </div>
          `).join("")}
        </div>
      ` : ""}

      <div class="v2-card">
        <div class="v2-card-h"><span>各机型实测兼容矩阵</span></div>
        ${models.length ? models.map((m) => {
          const okN = Number(m.ok || m.okCount || 0);
          const failN = Number(m.fail || m.failCount || 0);
          const tot = Math.max(1, okN + failN);
          const pct = m.passRatePct !== undefined ? Number(m.passRatePct) : Math.round((okN / tot) * 100);
          return `<div style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;"><b>${V2.esc(m.model || m.label)}</b><span class="tabular">${pct}% 可用 (${okN}✓ / ${failN}✗)</span></div><div class="v2-rbar-track"><div class="v2-rbar-fill" style="width:${pct}%"></div></div></div>`;
        }).join("") : `<div style="font-size:13.5px;color:var(--ink-secondary);">暂未收集到足够的多机型验证数据。</div>`}
      </div>

      ${works.length ? `
        <div class="v2-card">
          <div class="v2-card-h"><span>作品表现明细 (${works.length})</span></div>
          ${works.slice(0, 20).map((w) => `
            <a href="#/item/${w.store === "rpk" || String(w.id || "").startsWith("rpk_") ? "rpk" : "theme"}/${encodeURIComponent(w.id)}" style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid var(--divider);font-size:13.5px;gap:10px;">
              <b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${V2.esc(w.name || w.id)}</b>
              <span class="tabular" style="color:var(--ink-secondary);flex-shrink:0;font-size:12.5px;">浏览 ${w.views || 0} · 下载 ${w.downloads || 0} · 赞 ${w.likes || 0} · 催更 ${w.urges || 0}</span>
            </a>
          `).join("")}
        </div>
      ` : ""}
    `;

    function drawChart() {
      const host = pane.querySelector("#v2-an-svg-host");
      const tip = pane.querySelector("#v2-an-tip");
      if (!host || !daily.length) return;
      const def = metricDefs.find((m) => m.key === activeMetric) || metricDefs[0];
      const maxV = Math.max(1, ...daily.map((d) => Number(d[def.key] || 0)));
      const bw = Math.max(8, Math.floor(540 / daily.length) - 4);
      const totalW = daily.length * (bw + 4);
      host.innerHTML = `
        <svg viewBox="0 0 ${totalW} 116" style="width:100%;height:124px;display:block;">
          ${daily.map((d, i) => {
            const v = Number(d[def.key] || 0);
            const h = Math.max(4, Math.round((v / maxV) * 90));
            return `<rect data-didx="${i}" x="${i * (bw + 4)}" y="${102 - h}" width="${bw}" height="${h}" rx="3" fill="${def.color}" opacity="${v > 0 ? "0.86" : "0.18"}" style="cursor:pointer;"><title>${V2.esc(d.date || d.label || "")}: ${def.label} ${v}</title></rect>`;
          }).join("")}
        </svg>
      `;
      host.querySelectorAll("[data-didx]").forEach((r) => {
        const show = () => {
          const d = daily[Number(r.dataset.didx)];
          if (d && tip) {
            tip.textContent = `${d.date || d.label} · 浏览 ${d.views || 0} · 下载 ${d.downloads || 0} · 点赞 ${d.likes || 0} · 评论 ${d.comments || 0} · 催更 ${d.urges || 0}`;
          }
        };
        r.onmouseenter = show;
        r.onclick = show;
      });
    }
    drawChart();
    pane.querySelectorAll("[data-ametric]").forEach((b) => {
      b.onclick = () => {
        activeMetric = b.dataset.ametric;
        pane.querySelectorAll("[data-ametric]").forEach((x) => x.classList.toggle("active", x.dataset.ametric === activeMetric));
        drawChart();
      };
    });
    pane.querySelectorAll("[data-arng]").forEach((b) => { b.onclick = () => renderAnalytics(pane, b.dataset.arng, ch, seq); });
    pane.querySelectorAll("[data-ach]").forEach((b) => { b.onclick = () => renderAnalytics(pane, rng, b.dataset.ach, seq); });
  }

  // ==================== 5. CREATOR FEEDBACKS (FIXED: received/sent tabs, categoryLabel, authorReply, status) ====================
  async function renderCreatorFeedbacks(pane, tab, seq) {
    const cur = tab === "sent" ? "sent" : "received";
    const { ok, data } = await V2.api("/api/v1/creator-feedback/mine");
    if (seq && !V2.isRouteActive(seq)) return;
    const received = (data && data.received) || [];
    const sent = (data && data.sent) || [];
    const list = cur === "sent" ? sent : received;

    pane.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap;">
        <div class="v2-seg">
          <button type="button" class="v2-seg-btn ${cur === "received" ? "active" : ""}" data-fbt="received">我收到的 (${received.length})</button>
          <button type="button" class="v2-seg-btn ${cur === "sent" ? "active" : ""}" data-fbt="sent">我发出的 (${sent.length})</button>
        </div>
      </div>
      ${!ok || !list.length ? `<div class="v2-card v2-empty"><div class="v2-empty-title">暂无反馈记录</div><div>作品详情页提交的问题、建议与截图会汇总在此处</div></div>` : list.map((fb) => {
        const shots = Array.isArray(fb.screenshots) ? fb.screenshots : [];
        const replyTxt = fb.authorReply || fb.reply || "";
        return `
          <div class="v2-card">
            <div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:6px;flex-wrap:wrap;">
              <b>${V2.esc(fb.itemName || fb.itemId || "作品反馈")} · <span style="color:var(--accent-ink);">${V2.esc(fb.categoryLabel || fb.category || "反馈")}</span></b>
              <span style="font-size:12px;color:var(--ink-tertiary);">${V2.esc(fb.createdAtText || "")}</span>
            </div>
            <div style="font-size:14px;line-height:1.6;margin-bottom:10px;white-space:pre-wrap;">${V2.renderTextWithEmoji(fb.content || "")}</div>
            ${shots.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">${shots.map((u) => `<img src="${V2.esc(u)}" data-fbimg="${V2.esc(u)}" class="v2-cmt-img" style="max-width:100px;max-height:100px;" alt="" />`).join("")}</div>` : ""}
            ${replyTxt ? `<div style="padding:10px 12px;border-radius:var(--r-sm);background:var(--bg-subtle);font-size:13px;"><b>作者回复：</b>${V2.renderTextWithEmoji(replyTxt)}</div>` : (cur === "received" ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                ${V2.ui.selectHtml({
                  compact: true,
                  dataAttr: `data-fbst="${V2.esc(fb.id)}"`,
                  options: [
                    { value: "acknowledged", label: "已收到" },
                    { value: "accepted", label: "已采纳" },
                    { value: "fixed", label: "已修复" },
                    { value: "wontfix", label: "暂不处理" }
                  ]
                })}
                <input class="v2-input" data-fbrep-in="${V2.esc(fb.id)}" placeholder="回复用户反馈…" style="flex:1;min-width:160px;" />
                <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" data-fbrep-go="${V2.esc(fb.id)}">回复</button>
              </div>
            ` : `<div style="font-size:12.5px;color:var(--ink-tertiary);">等待作者回复中…</div>`)}
          </div>
        `;
      }).join("")}
    `;

    V2.ui.mountAll(pane);
    pane.querySelectorAll("[data-fbt]").forEach((b) => { b.onclick = () => renderCreatorFeedbacks(pane, b.dataset.fbt, seq); });
    pane.querySelectorAll("[data-fbimg]").forEach((im) => { im.onclick = () => V2.openLightbox([im.dataset.fbimg], 0); });
    pane.querySelectorAll("[data-fbrep-go]").forEach((btn) => {
      btn.onclick = async () => {
        const fid = btn.dataset.fbrepGo;
        const inp = pane.querySelector(`[data-fbrep-in="${CSS.escape(fid)}"]`);
        const stSel = pane.querySelector(`[data-fbst="${CSS.escape(fid)}"]`);
        const txt = (inp && inp.value || "").trim();
        if (!txt) { V2.toast("请输入回复内容"); return; }
        const r = await V2.api(`/api/v1/creator-feedback/${encodeURIComponent(fid)}/reply`, {
          method: "POST",
          body: JSON.stringify({ reply: txt, status: stSel ? stSel.value : "acknowledged" })
        });
        V2.toast(r.ok ? "回复已发送" : ((r.data && r.data.error) || "回复失败"));
        if (r.ok) renderCreatorFeedbacks(pane, cur, seq);
      };
    });
  }

  // ==================== 6. EPHEMERAL DROP (FIXED: isSensitive, remainingSeconds, Live Ticker + Preview!) ====================
  async function renderEphemeralDrop(pane, seq) {
    cleanupConsoleTimers();
    const { ok, data } = await V2.api("/api/v1/ephemeral/list");
    if (seq && !V2.isRouteActive(seq)) return;
    const items = (data && data.items) || [];

    const fmtTtl = (sec) => {
      const s = Math.max(0, Number(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${r < 10 ? "0" + r : r}`;
    };

    const quota = (data && data.quota) || {};
    const qUsedFiles = Number(quota.usedFiles !== undefined ? quota.usedFiles : items.length);
    const qMaxFiles = Number(quota.maxFiles || 8);
    const qUsedBytes = Number(quota.usedBytes || 0);
    const qMaxBytes = Number(quota.maxBytes || 40 * 1024 * 1024);

    pane.innerHTML = `
      <div class="v2-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <div style="font-size:16px;font-weight:700;">手表文件临时闪传中转站</div>
          <div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">手表文件工作台上传的文件保留 30 分钟后自动物理粉碎；高危目录文件需输入手表 6 位 5 分钟一次性授权码下载。</div>
          <div class="tabular" style="font-size:12px;color:var(--ink-tertiary);margin-top:6px;">当前配额：${qUsedFiles} / ${qMaxFiles} 个文件 · ${V2.fmtSize(qUsedBytes)} / ${V2.fmtSize(qMaxBytes)}</div>
        </div>
        <button type="button" class="v2-btn v2-btn-tonal v2-btn-sm" id="v2-drop-ref">刷新列表</button>
      </div>
      ${!ok || !items.length ? `<div class="v2-card v2-empty"><div class="v2-empty-title">当前没有闪传中的文件</div><div>在手表 Tovi Play「设置 → 文件工作台」长按任意文件选择「闪传到官网」即可在此下载</div></div>` : `
        <div class="v2-list-card">
          ${items.map((f) => {
            const isSens = Boolean(f.isSensitive || f.sensitive);
            const rem = Number(f.remainingSeconds !== undefined ? f.remainingSeconds : (f.remainingSec || 0));
            const authLocked = isSens && Boolean(f.authCodeLocked || f.authCodeUsed);
            const authRem = isSens && f.authCodeExpiresAt ? Math.max(0, Math.round(Number(f.authCodeExpiresAt) - Date.now() / 1000)) : 0;
            const autoFmt = Boolean(f.autoFormatted);
            return `
              <div class="v2-row-btn" style="cursor:default;flex-wrap:wrap;">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <b>${V2.esc(f.filename || f.fileId)}</b>
                    ${isSens ? `<span class="v2-vbadge" style="background:var(--danger-soft);color:var(--danger);">${authLocked ? (f.authCodeUsed ? "授权码已使用" : "授权码已锁定") : `高危 · 授权码${authRem > 0 ? " " + fmtTtl(authRem) : "有效"}`}</span>` : `<span class="v2-vbadge green">普通文件</span>`}
                    ${autoFmt ? `<span class="v2-vbadge blue">已自动智能排版</span>` : ""}
                  </div>
                  <div class="tabular" style="font-size:12.5px;color:var(--ink-secondary);margin-top:2px;">${V2.fmtSize(f.sizeBytes)} · 来源 ${V2.esc(f.sourcePath || "-")} · 剩余 <b data-ttl="${rem}">${fmtTtl(rem)}</b></div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  ${!isSens ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-drop-prev="${V2.esc(f.fileId)}" data-fn="${V2.esc(f.filename || "")}">预览</button>` : ""}
                  <button type="button" class="v2-btn v2-btn-primary v2-btn-sm" data-drop-dl="${V2.esc(f.fileId)}" data-sens="${isSens ? "1" : "0"}" data-raw="0" data-fn="${V2.esc(f.filename || "file")}" ${authLocked ? "disabled" : ""}>${autoFmt ? "下载美化版" : "下载"}</button>
                  ${autoFmt ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" data-drop-dl="${V2.esc(f.fileId)}" data-sens="${isSens ? "1" : "0"}" data-raw="1" data-fn="${V2.esc(f.filename || "file")}" ${authLocked ? "disabled" : ""}>原文件</button>` : ""}
                  <button type="button" class="v2-btn v2-btn-danger v2-btn-sm" data-drop-del="${V2.esc(f.fileId)}">销毁</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `}
    `;

    pane.querySelector("#v2-drop-ref").onclick = () => renderEphemeralDrop(pane, seq);

    // Live 1-second TTL ticker
    if (items.length) {
      _dropTicker = setInterval(() => {
        pane.querySelectorAll("[data-ttl]").forEach((el) => {
          const next = Math.max(0, Number(el.dataset.ttl || 0) - 1);
          el.dataset.ttl = String(next);
          el.textContent = next > 0 ? fmtTtl(next) : "已过期";
        });
      }, 1000);
    }

    async function doDownloadDrop(fid, fname, code, raw) {
      const hdr = V2.authHeaders(code ? { "X-Ephemeral-Auth-Code": code } : {});
      const qs = raw ? "?raw=1" : "";
      const r = await fetch(`/api/v1/ephemeral/${encodeURIComponent(fid)}/download${qs}`, { headers: hdr, credentials: "same-origin" });
      if (!r.ok) {
        let err = "下载失败";
        try { const j = await r.json(); err = j.error || err; } catch (_) {}
        V2.toast(err);
        return;
      }
      const blob = await r.blob();
      const u = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = u;
      a.download = fname || "watch_file";
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 2000);
      V2.toast(raw ? "开始下载原始文件" : "开始下载文件");
    }

    // FIXED: Supports BOTH JSON text preview AND binary image/media FileResponse via Content-Type!
    pane.querySelectorAll("[data-drop-prev]").forEach((btn) => {
      btn.onclick = async () => {
        try {
          const resp = await fetch(`/api/v1/ephemeral/${encodeURIComponent(btn.dataset.dropPrev)}/preview`, {
            headers: V2.authHeaders(),
            credentials: "same-origin"
          });
          const ct = (resp.headers.get("content-type") || "").toLowerCase();
          if (!resp.ok) {
            let err = "不支持在线预览，请直接下载";
            try { const j = await resp.json(); err = j.error || err; } catch (_) {}
            V2.toast(err);
            return;
          }
          if (ct.includes("application/json")) {
            const j = await resp.json();
            const txt = j.text !== undefined ? j.text : JSON.stringify(j, null, 2);
            V2.openSheet({
              title: `预览 · ${btn.dataset.fn}`,
              wide: true,
              bodyHtml: `<pre style="margin:0;white-space:pre-wrap;word-break:break-all;font-family:var(--font-mono);font-size:12.5px;max-height:60vh;overflow:auto;background:var(--bg-subtle);padding:14px;border-radius:var(--r-sm);">${V2.esc(txt)}</pre>`
            });
          } else if (ct.startsWith("image/")) {
            const blob = await resp.blob();
            const objUrl = URL.createObjectURL(blob);
            V2.openSheet({
              title: `图片预览 · ${btn.dataset.fn}`,
              wide: true,
              bodyHtml: `<div style="text-align:center;"><img src="${objUrl}" style="max-width:100%;max-height:62vh;border-radius:var(--r-sm);margin:0 auto;object-fit:contain;" alt="" /></div>`,
              onClose: () => URL.revokeObjectURL(objUrl)
            });
          } else {
            V2.toast("该文件格式请直接下载查看");
          }
        } catch (_) {
          V2.toast("预览加载失败");
        }
      };
    });

    pane.querySelectorAll("[data-drop-dl]").forEach((btn) => {
      btn.onclick = () => {
        const fid = btn.dataset.dropDl;
        const fn = btn.dataset.fn;
        const raw = btn.dataset.raw === "1";
        if (btn.dataset.sens === "1") {
          V2.openSheet({
            title: "输入手表 5 分钟一次性授权码",
            bodyHtml: `<div class="v2-field"><label class="v2-label">此文件来自敏感目录，请输入手表屏幕上展示的 6 位临时授权码</label><input class="v2-input" id="v2-ep-code" placeholder="输入 6 位授权码" maxlength="12" autofocus /></div>`,
            footHtml: `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-ep-no">取消</button><button type="button" class="v2-btn v2-btn-primary v2-btn-sm" id="v2-ep-ok">验证并下载</button>`,
            onMount: (sh) => {
              sh.querySelector("#v2-ep-no").onclick = V2.closeSheet;
              sh.querySelector("#v2-ep-ok").onclick = () => {
                const code = sh.querySelector("#v2-ep-code").value.trim();
                if (!code) { V2.toast("请输入授权码"); return; }
                V2.closeSheet();
                doDownloadDrop(fid, fn, code, raw);
              };
            }
          });
        } else {
          doDownloadDrop(fid, fn, "", raw);
        }
      };
    });

    pane.querySelectorAll("[data-drop-del]").forEach((btn) => {
      btn.onclick = async () => {
        const yes = await V2.confirm("立即销毁闪传文件", "销毁后将无法恢复，确认立即删除？", { danger: true, okText: "确认销毁" });
        if (!yes) return;
        const r = await V2.api(`/api/v1/ephemeral/${encodeURIComponent(btn.dataset.dropDel)}`, { method: "DELETE" });
        V2.toast(r.ok ? "已立即永久销毁" : "销毁失败");
        if (r.ok) renderEphemeralDrop(pane, seq);
      };
    });
  }

  function renderEmbedStudio(pane, mode, title) {
    const dark = V2.getThemePrefs().isDark ? "1" : "0";
    pane.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px;flex-wrap:wrap;">
        <div style="font-size:15px;font-weight:700;">${V2.esc(title)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${mode === "sandbox" ? `<button type="button" class="v2-btn v2-btn-subtle v2-btn-sm" id="v2-emb-sb-leg">${V2.icon("shield", 15)}<span>《沙盒使用与免责声明》</span></button>` : ""}
          <a href="/?ui=v1&embed=${encodeURIComponent(mode)}" target="_blank" class="v2-btn v2-btn-subtle v2-btn-sm">新窗口全屏打开</a>
        </div>
      </div>
      <iframe class="v2-embed-frame" src="/?ui=v1&embed=${encodeURIComponent(mode)}&dark=${dark}" title="${V2.esc(title)}"></iframe>
    `;
    const sbLeg = pane.querySelector("#v2-emb-sb-leg");
    if (sbLeg) sbLeg.onclick = () => V2.openLegal("sandbox");
  }

  V2.console = { renderConsole, cleanupConsoleTimers };
})();
