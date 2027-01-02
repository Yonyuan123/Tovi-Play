// Tovi Play Admin Panel — Full-Server Dynamic i18n Operations Center
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  let _pollTimer = null;

  function bridge() {
    return window.ToviAdminBridge || {};
  }

  function esc(s) {
    return bridge().esc ? bridge().esc(s) : String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  }

  function fmtBytes(b) {
    const n = Number(b || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " MB";
    return Math.max(1, Math.round(n / 1024)) + " KB";
  }

  async function loadStats() {
    const res = await bridge().admFetch("/api/admin/v1/i18n/stats", { noCache: true });
    if (!res || !res.ok || !res.data || !res.data.stats) return;
    const st = res.data.stats;
    const pw = st.prewarm || {};

    const kpiHost = $("adm-i18n-kpis");
    if (kpiHost) {
      kpiHost.innerHTML = `
        <div class="adm-kpi"><div class="adm-kpi-lbl">SQLite 总缓存词条</div><div class="adm-kpi-val">${st.totalCached || 0}</div></div>
        <div class="adm-kpi"><div class="adm-kpi-lbl">人工纠偏词条</div><div class="adm-kpi-val">${st.totalOverrides || 0}</div></div>
        <div class="adm-kpi"><div class="adm-kpi-lbl">缓存命中率</div><div class="adm-kpi-val">${st.hitRatePct || 100}%</div></div>
        <div class="adm-kpi"><div class="adm-kpi-lbl">翻译库体积 (WAL)</div><div class="adm-kpi-val">${fmtBytes(st.dbBytes)}</div></div>
      `;
    }

    const pwHost = $("adm-i18n-prewarm-status");
    if (pwHost) {
      if (pw.running) {
        const pct = pw.total ? Math.min(100, Math.round((pw.done / pw.total) * 100)) : 0;
        pwHost.innerHTML = `<span style="color:#047857;font-weight:700;">正在后台低优先级预热 [${esc(pw.currentLang)}]：${pw.done}/${pw.total} (${pct}%) · 新增翻译 ${pw.translated} · 命中缓存 ${pw.cached}</span>`;
        if (!_pollTimer) {
          _pollTimer = setInterval(() => loadStats(), 2500);
        }
      } else {
        if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
        const fin = pw.finishedAt ? new Date(pw.finishedAt * 1000).toLocaleString() : "尚未运行";
        pwHost.innerHTML = `空闲中 · 上次完成：${esc(fin)}（新增翻译 ${pw.translated || 0} 条，命中缓存 ${pw.cached || 0} 条）${pw.lastError ? ` · 提示：${esc(pw.lastError)}` : ""}`;
      }
    }

    const langGrid = $("adm-i18n-lang-grid");
    if (langGrid) {
      const isSuper = bridge().getAdmin && bridge().getAdmin() && bridge().getAdmin().role === "super_admin";
      langGrid.innerHTML = (st.langs || []).filter((l) => l.code !== "zh-CN").map((l) => `
        <div class="adm-card" style="padding:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <div style="font-weight:700;font-size:13.5px;">${esc(l.label)} <span style="opacity:.55;font-size:11.5px;">(${esc(l.code)})</span></div>
            <div style="font-size:12px;opacity:.72;margin-top:2px;">${l.group === "core" ? "核心语种" : "扩展语种"} · 缓存 ${l.cached} 条 · 人工纠偏 ${l.overrides} 条</div>
          </div>
          ${isSuper && l.code !== "zh-HK" && l.code !== "zh-TW" ? `<mdui-button size="small" variant="text" data-purge-lang="${esc(l.code)}">清空AI缓存</mdui-button>` : ""}
        </div>
      `).join("");
      langGrid.querySelectorAll("[data-purge-lang]").forEach((btn) => {
        btn.onclick = async () => {
          const lg = btn.dataset.purgeLang;
          if (!confirm(`确认清空 [${lg}] 的所有 AI 翻译缓存？（人工纠偏词条会完整保留）`)) return;
          const r = await bridge().admFetch("/api/admin/v1/i18n/purge", { method: "POST", body: JSON.stringify({ lang: lg }) });
          bridge().snack((r && r.data && (r.data.message || r.data.error)) || "操作完成");
          loadStats();
        };
      });
    }
  }

  async function loadOverrides() {
    const lang = ($("adm-i18n-filter-lang") && $("adm-i18n-filter-lang").value) || "";
    const q = ($("adm-i18n-filter-q") && $("adm-i18n-filter-q").value.trim()) || "";
    const qs = new URLSearchParams();
    if (lang) qs.set("lang", lang);
    if (q) qs.set("q", q);
    const res = await bridge().admFetch("/api/admin/v1/i18n/overrides" + (qs.toString() ? "?" + qs.toString() : ""), { noCache: true });
    const host = $("adm-i18n-ovr-table");
    if (!host) return;
    if (!res || !res.ok || !res.data) {
      host.innerHTML = `<div class="adm-hint-line">加载人工纠偏词条失败</div>`;
      return;
    }
    const rows = res.data.overrides || [];
    if (!rows.length) {
      host.innerHTML = `<div class="adm-hint-line">暂无人工纠偏词条（可在上方添加，优先级高于一切 AI 缓存并即时全服生效）</div>`;
      return;
    }
    host.innerHTML = rows.map((r) => `
      <div class="adm-card" style="padding:10px 12px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
        <div style="min-width:0;flex:1;">
          <div style="font-size:11.5px;opacity:.65;margin-bottom:3px;"><b>[${esc(r.lang)}]</b> · 修改人：${esc(r.updatedBy || "admin")}</div>
          <div style="font-size:13px;word-break:break-word;"><b>原文：</b>${esc(r.src)}</div>
          <div style="font-size:13px;color:var(--mdui-color-primary,#047857);margin-top:2px;word-break:break-word;"><b>译文：</b>${esc(r.dst)}</div>
        </div>
        <mdui-button size="small" variant="text" data-del-ovr-lang="${esc(r.lang)}" data-del-ovr-hash="${esc(r.hash)}">删除</mdui-button>
      </div>
    `).join("");
    host.querySelectorAll("[data-del-ovr-hash]").forEach((btn) => {
      btn.onclick = async () => {
        const lg = btn.dataset.delOvrLang;
        const hs = btn.dataset.delOvrHash;
        const r = await bridge().admFetch(`/api/admin/v1/i18n/overrides?lang=${encodeURIComponent(lg)}&hash=${encodeURIComponent(hs)}`, { method: "DELETE" });
        if (r && r.ok) {
          bridge().snack("已删除纠偏词条");
          loadOverrides();
          loadStats();
          if (window.ToviI18n && window.ToviI18n.reloadPack) window.ToviI18n.reloadPack();
        } else {
          bridge().snack((r && r.data && r.data.error) || "删除失败");
        }
      };
    });
  }

  let _wired = false;
  function wireOnce() {
    if (_wired) return;
    _wired = true;
    const refBtn = $("adm-i18n-refresh-btn");
    if (refBtn) refBtn.onclick = () => { loadStats(); loadOverrides(); };

    const pwBtn = $("adm-i18n-prewarm-btn");
    if (pwBtn) {
      pwBtn.onclick = async () => {
        pwBtn.loading = true;
        try {
          const r = await bridge().admFetch("/api/admin/v1/i18n/prewarm", {
            method: "POST",
            body: JSON.stringify({ langs: ["en", "ja", "ko"] })
          });
          bridge().snack((r && r.data && (r.data.message || r.data.error)) || "预热请求已提交");
          loadStats();
        } finally {
          pwBtn.loading = false;
        }
      };
    }

    const addBtn = $("adm-i18n-ovr-save");
    if (addBtn) {
      addBtn.onclick = async () => {
        const lang = ($("adm-i18n-ovr-lang") && $("adm-i18n-ovr-lang").value) || "en";
        const src = ($("adm-i18n-ovr-src") && $("adm-i18n-ovr-src").value.trim()) || "";
        const dst = ($("adm-i18n-ovr-dst") && $("adm-i18n-ovr-dst").value.trim()) || "";
        if (!src || !dst) { bridge().snack("请填写中文原文和目标译文"); return; }
        addBtn.loading = true;
        try {
          const r = await bridge().admFetch("/api/admin/v1/i18n/overrides", {
            method: "POST",
            body: JSON.stringify({ lang, src, dst })
          });
          if (r && r.ok) {
            bridge().snack("人工纠偏词条已生效（最高优先级）");
            if ($("adm-i18n-ovr-src")) $("adm-i18n-ovr-src").value = "";
            if ($("adm-i18n-ovr-dst")) $("adm-i18n-ovr-dst").value = "";
            loadOverrides();
            loadStats();
            if (window.ToviI18n && window.ToviI18n.reloadPack) window.ToviI18n.reloadPack();
          } else {
            bridge().snack((r && r.data && r.data.error) || "保存失败");
          }
        } finally {
          addBtn.loading = false;
        }
      };
    }

    const fltBtn = $("adm-i18n-filter-btn");
    if (fltBtn) fltBtn.onclick = () => loadOverrides();
  }

  window.ToviAdminI18n = {
    load: function () {
      wireOnce();
      loadStats();
      loadOverrides();
    }
  };
})();
