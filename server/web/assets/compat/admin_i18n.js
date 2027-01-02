(function() {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let _pollTimer = null;
  function bridge() {
    return window.ToviAdminBridge || {};
  }
  function esc(s) {
    return bridge().esc ? bridge().esc(s) : String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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
        <div class="adm-kpi"><div class="adm-kpi-lbl">SQLite \u603B\u7F13\u5B58\u8BCD\u6761</div><div class="adm-kpi-val">${st.totalCached || 0}</div></div>
        <div class="adm-kpi"><div class="adm-kpi-lbl">\u4EBA\u5DE5\u7EA0\u504F\u8BCD\u6761</div><div class="adm-kpi-val">${st.totalOverrides || 0}</div></div>
        <div class="adm-kpi"><div class="adm-kpi-lbl">\u7F13\u5B58\u547D\u4E2D\u7387</div><div class="adm-kpi-val">${st.hitRatePct || 100}%</div></div>
        <div class="adm-kpi"><div class="adm-kpi-lbl">\u7FFB\u8BD1\u5E93\u4F53\u79EF (WAL)</div><div class="adm-kpi-val">${fmtBytes(st.dbBytes)}</div></div>
      `;
    }
    const pwHost = $("adm-i18n-prewarm-status");
    if (pwHost) {
      if (pw.running) {
        const pct = pw.total ? Math.min(100, Math.round(pw.done / pw.total * 100)) : 0;
        pwHost.innerHTML = `<span style="color:#047857;font-weight:700;">\u6B63\u5728\u540E\u53F0\u4F4E\u4F18\u5148\u7EA7\u9884\u70ED [${esc(pw.currentLang)}]\uFF1A${pw.done}/${pw.total} (${pct}%) \xB7 \u65B0\u589E\u7FFB\u8BD1 ${pw.translated} \xB7 \u547D\u4E2D\u7F13\u5B58 ${pw.cached}</span>`;
        if (!_pollTimer) {
          _pollTimer = setInterval(() => loadStats(), 2500);
        }
      } else {
        if (_pollTimer) {
          clearInterval(_pollTimer);
          _pollTimer = null;
        }
        const fin = pw.finishedAt ? new Date(pw.finishedAt * 1e3).toLocaleString() : "\u5C1A\u672A\u8FD0\u884C";
        pwHost.innerHTML = `\u7A7A\u95F2\u4E2D \xB7 \u4E0A\u6B21\u5B8C\u6210\uFF1A${esc(fin)}\uFF08\u65B0\u589E\u7FFB\u8BD1 ${pw.translated || 0} \u6761\uFF0C\u547D\u4E2D\u7F13\u5B58 ${pw.cached || 0} \u6761\uFF09${pw.lastError ? ` \xB7 \u63D0\u793A\uFF1A${esc(pw.lastError)}` : ""}`;
      }
    }
    const langGrid = $("adm-i18n-lang-grid");
    if (langGrid) {
      const isSuper = bridge().getAdmin && bridge().getAdmin() && bridge().getAdmin().role === "super_admin";
      langGrid.innerHTML = (st.langs || []).filter((l) => l.code !== "zh-CN").map((l) => `
        <div class="adm-card" style="padding:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <div style="font-weight:700;font-size:13.5px;">${esc(l.label)} <span style="opacity:.55;font-size:11.5px;">(${esc(l.code)})</span></div>
            <div style="font-size:12px;opacity:.72;margin-top:2px;">${l.group === "core" ? "\u6838\u5FC3\u8BED\u79CD" : "\u6269\u5C55\u8BED\u79CD"} \xB7 \u7F13\u5B58 ${l.cached} \u6761 \xB7 \u4EBA\u5DE5\u7EA0\u504F ${l.overrides} \u6761</div>
          </div>
          ${isSuper && l.code !== "zh-HK" && l.code !== "zh-TW" ? `<mdui-button size="small" variant="text" data-purge-lang="${esc(l.code)}">\u6E05\u7A7AAI\u7F13\u5B58</mdui-button>` : ""}
        </div>
      `).join("");
      langGrid.querySelectorAll("[data-purge-lang]").forEach((btn) => {
        btn.onclick = async () => {
          const lg = btn.dataset.purgeLang;
          if (!confirm(`\u786E\u8BA4\u6E05\u7A7A [${lg}] \u7684\u6240\u6709 AI \u7FFB\u8BD1\u7F13\u5B58\uFF1F\uFF08\u4EBA\u5DE5\u7EA0\u504F\u8BCD\u6761\u4F1A\u5B8C\u6574\u4FDD\u7559\uFF09`)) return;
          const r = await bridge().admFetch("/api/admin/v1/i18n/purge", { method: "POST", body: JSON.stringify({ lang: lg }) });
          bridge().snack(r && r.data && (r.data.message || r.data.error) || "\u64CD\u4F5C\u5B8C\u6210");
          loadStats();
        };
      });
    }
  }
  async function loadOverrides() {
    const lang = $("adm-i18n-filter-lang") && $("adm-i18n-filter-lang").value || "";
    const q = $("adm-i18n-filter-q") && $("adm-i18n-filter-q").value.trim() || "";
    const qs = new URLSearchParams();
    if (lang) qs.set("lang", lang);
    if (q) qs.set("q", q);
    const res = await bridge().admFetch("/api/admin/v1/i18n/overrides" + (qs.toString() ? "?" + qs.toString() : ""), { noCache: true });
    const host = $("adm-i18n-ovr-table");
    if (!host) return;
    if (!res || !res.ok || !res.data) {
      host.innerHTML = `<div class="adm-hint-line">\u52A0\u8F7D\u4EBA\u5DE5\u7EA0\u504F\u8BCD\u6761\u5931\u8D25</div>`;
      return;
    }
    const rows = res.data.overrides || [];
    if (!rows.length) {
      host.innerHTML = `<div class="adm-hint-line">\u6682\u65E0\u4EBA\u5DE5\u7EA0\u504F\u8BCD\u6761\uFF08\u53EF\u5728\u4E0A\u65B9\u6DFB\u52A0\uFF0C\u4F18\u5148\u7EA7\u9AD8\u4E8E\u4E00\u5207 AI \u7F13\u5B58\u5E76\u5373\u65F6\u5168\u670D\u751F\u6548\uFF09</div>`;
      return;
    }
    host.innerHTML = rows.map((r) => `
      <div class="adm-card" style="padding:10px 12px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
        <div style="min-width:0;flex:1;">
          <div style="font-size:11.5px;opacity:.65;margin-bottom:3px;"><b>[${esc(r.lang)}]</b> \xB7 \u4FEE\u6539\u4EBA\uFF1A${esc(r.updatedBy || "admin")}</div>
          <div style="font-size:13px;word-break:break-word;"><b>\u539F\u6587\uFF1A</b>${esc(r.src)}</div>
          <div style="font-size:13px;color:var(--mdui-color-primary,#047857);margin-top:2px;word-break:break-word;"><b>\u8BD1\u6587\uFF1A</b>${esc(r.dst)}</div>
        </div>
        <mdui-button size="small" variant="text" data-del-ovr-lang="${esc(r.lang)}" data-del-ovr-hash="${esc(r.hash)}">\u5220\u9664</mdui-button>
      </div>
    `).join("");
    host.querySelectorAll("[data-del-ovr-hash]").forEach((btn) => {
      btn.onclick = async () => {
        const lg = btn.dataset.delOvrLang;
        const hs = btn.dataset.delOvrHash;
        const r = await bridge().admFetch(`/api/admin/v1/i18n/overrides?lang=${encodeURIComponent(lg)}&hash=${encodeURIComponent(hs)}`, { method: "DELETE" });
        if (r && r.ok) {
          bridge().snack("\u5DF2\u5220\u9664\u7EA0\u504F\u8BCD\u6761");
          loadOverrides();
          loadStats();
          if (window.ToviI18n && window.ToviI18n.reloadPack) window.ToviI18n.reloadPack();
        } else {
          bridge().snack(r && r.data && r.data.error || "\u5220\u9664\u5931\u8D25");
        }
      };
    });
  }
  let _wired = false;
  function wireOnce() {
    if (_wired) return;
    _wired = true;
    const refBtn = $("adm-i18n-refresh-btn");
    if (refBtn) refBtn.onclick = () => {
      loadStats();
      loadOverrides();
    };
    const pwBtn = $("adm-i18n-prewarm-btn");
    if (pwBtn) {
      pwBtn.onclick = async () => {
        pwBtn.loading = true;
        try {
          const r = await bridge().admFetch("/api/admin/v1/i18n/prewarm", {
            method: "POST",
            body: JSON.stringify({ langs: ["en", "ja", "ko"] })
          });
          bridge().snack(r && r.data && (r.data.message || r.data.error) || "\u9884\u70ED\u8BF7\u6C42\u5DF2\u63D0\u4EA4");
          loadStats();
        } finally {
          pwBtn.loading = false;
        }
      };
    }
    const addBtn = $("adm-i18n-ovr-save");
    if (addBtn) {
      addBtn.onclick = async () => {
        const lang = $("adm-i18n-ovr-lang") && $("adm-i18n-ovr-lang").value || "en";
        const src = $("adm-i18n-ovr-src") && $("adm-i18n-ovr-src").value.trim() || "";
        const dst = $("adm-i18n-ovr-dst") && $("adm-i18n-ovr-dst").value.trim() || "";
        if (!src || !dst) {
          bridge().snack("\u8BF7\u586B\u5199\u4E2D\u6587\u539F\u6587\u548C\u76EE\u6807\u8BD1\u6587");
          return;
        }
        addBtn.loading = true;
        try {
          const r = await bridge().admFetch("/api/admin/v1/i18n/overrides", {
            method: "POST",
            body: JSON.stringify({ lang, src, dst })
          });
          if (r && r.ok) {
            bridge().snack("\u4EBA\u5DE5\u7EA0\u504F\u8BCD\u6761\u5DF2\u751F\u6548\uFF08\u6700\u9AD8\u4F18\u5148\u7EA7\uFF09");
            if ($("adm-i18n-ovr-src")) $("adm-i18n-ovr-src").value = "";
            if ($("adm-i18n-ovr-dst")) $("adm-i18n-ovr-dst").value = "";
            loadOverrides();
            loadStats();
            if (window.ToviI18n && window.ToviI18n.reloadPack) window.ToviI18n.reloadPack();
          } else {
            bridge().snack(r && r.data && r.data.error || "\u4FDD\u5B58\u5931\u8D25");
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
    load: function() {
      wireOnce();
      loadStats();
      loadOverrides();
    }
  };
})();
