/* Tovi Play Admin — Privacy-Strict PM & Collaboration Group Intelligence Panel */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function getSid() {
    try { return localStorage.getItem("tovi_admin_sid") || ""; } catch (_) { return ""; }
  }

  async function api(url, opts) {
    const o = Object.assign({ credentials: "same-origin" }, opts || {});
    o.headers = Object.assign({ "Content-Type": "application/json" }, o.headers || {});
    const sid = getSid();
    if (sid) o.headers["X-Admin-Session"] = sid;
    const r = await fetch(url, o);
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok && data.ok !== false, status: r.status, data };
  }

  function toast(msg) {
    if (window.mdui && window.mdui.snackbar) window.mdui.snackbar({ message: String(msg || "") });
    else alert(String(msg || ""));
  }

  let _tab = "groups";
  let _cache = null;

  function riskBadge(lv, score) {
    if (lv === "high") return `<span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#FEE2E2;color:#B91C1C;">高风险 · ${score}</span>`;
    if (lv === "medium") return `<span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#FEF3C7;color:#B45309;">关注 · ${score}</span>`;
    return `<span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#DCFCE7;color:#15803D;">健康 · ${score}</span>`;
  }

  function render() {
    const box = $("adm-pm-root");
    if (!box) return;
    if (!_cache) {
      box.innerHTML = `<div style="padding:28px;text-align:center;opacity:.65;">正在加载私信与协作组智能监管引擎...</div>`;
      return;
    }
    const sm = _cache.summary || {};
    const groups = _cache.groups || [];
    const dms = _cache.dms || [];
    const events = _cache.safetyEvents || [];

    const kpis = [
      { l: "活跃协作组", v: `${sm.activeGroups || 0} / ${sm.totalGroups || 0}`, sub: "仅 Tier 1-3 认证开发者可建" },
      { l: "私信会话数", v: sm.totalDmThreads || 0, sub: "AES-256-GCM 密文隔离" },
      { l: "累计私信量", v: sm.totalMessages || 0, sub: `180天合规审计 ${sm.auditVaultCount || 0} 条` },
      { l: "智能安全拦截", v: sm.totalIntercepts || 0, sub: `待审安全事件 ${sm.openSafetyEvents || 0} 起` },
      { l: "用户举报单", v: sm.totalReports || 0, sub: `全站黑名单对 ${sm.blacklistPairs || 0}` },
    ];

    let bodyHtml = "";
    if (_tab === "groups") {
      if (!groups.length) {
        bodyHtml = `<div style="padding:36px;text-align:center;opacity:.65;">暂无已创建的认证开发者 5 人协作组</div>`;
      } else {
        bodyHtml = `<div style="display:grid;gap:12px;">` + groups.map((g) => {
          const own = g.owner || {};
          const memStr = (g.members || []).map((m) => `${esc(m.nickname || "用户")}(${esc(m.token || "")})`).join("、");
          return `
            <mdui-card variant="outlined" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong style="font-size:15px;">${esc(g.title || "协作组")}</strong>
                  <code style="font-size:11px;opacity:.7;">${esc(g.threadId)}</code>
                  ${riskBadge(g.riskLevel, g.riskScore)}
                  <span style="padding:2px 8px;border-radius:999px;font-size:11px;background:rgba(37,99,235,.12);color:#2563EB;">${g.status === "active" ? "运行中" : "已解散"}</span>
                  <span style="padding:2px 8px;border-radius:999px;font-size:11px;background:rgba(16,185,129,.12);color:#047857;">🔒 正文加密零窥探</span>
                </div>
                <div style="display:flex;gap:8px;">
                  ${g.status === "active" ? `<mdui-button variant="outlined" size="small" data-pm-dissolve="${esc(g.threadId)}">强制解散</mdui-button>` : ""}
                </div>
              </div>
              <div style="font-size:13px;opacity:.85;display:flex;flex-wrap:wrap;gap:14px;">
                <span>组长：<b>${esc(own.nickname || "-")}</b> (${esc(own.token || "-")})</span>
                <span>人数：<b>${g.memberCount}/5</b></span>
                <span>累计消息：<b>${g.totalMessages}</b>（24h: ${g.messages24h}）</span>
                <span>安全拦截：<b>${g.interceptCount}</b> · 举报：<b>${g.reportCount}</b></span>
                <span>组内严审 RPK：<b>${g.groupRpkApproved}/${g.groupRpkCount}</b></span>
              </div>
              <div style="font-size:12px;opacity:.7;">成员名单：${memStr || "-"} · 更新于 ${esc(g.updatedAtText || "-")}</div>
            </mdui-card>
          `;
        }).join("") + `</div>`;
      }
    } else if (_tab === "dms") {
      if (!dms.length) {
        bodyHtml = `<div style="padding:36px;text-align:center;opacity:.65;">暂无已新建的 1 对 1 私信会话</div>`;
      } else {
        bodyHtml = `<div style="display:grid;gap:10px;">` + dms.map((d) => {
          const ps = (d.participants || []).map((u) => `<b>${esc(u.nickname || "用户")}</b>(${esc(u.token || "")})`).join(" ↔ ");
          return `
            <mdui-card variant="outlined" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
              <div>
                <div style="font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span>${ps || esc(d.threadId)}</span>
                  ${riskBadge(d.riskLevel, d.riskScore)}
                  <span style="padding:2px 8px;border-radius:999px;font-size:11px;background:rgba(16,185,129,.12);color:#047857;">🔒 正文加密不可见</span>
                </div>
                <div style="font-size:12px;opacity:.75;margin-top:4px;">
                  累计 ${d.totalMessages} 条（24h: ${d.messages24h}）· 拦截 ${d.interceptCount} · 举报 ${d.reportCount} · 创建 ${esc(d.createdAtText)} · 最近活跃 ${esc(d.updatedAtText)}
                </div>
              </div>
              <code style="font-size:11px;opacity:.6;">${esc(d.threadId)}</code>
            </mdui-card>
          `;
        }).join("") + `</div>`;
      }
    } else {
      if (!events.length) {
        bodyHtml = `<div style="padding:36px;text-align:center;opacity:.65;">暂无安全拦截或用户举报证据</div>`;
      } else {
        bodyHtml = `<div style="display:grid;gap:12px;">` + events.map((ev) => {
          const snd = ev.sender || {};
          const rep = ev.reporter || null;
          const kindLbl = ev.eventKind === "report" ? "用户举报单条证据" : "安全引擎事前拦截";
          return `
            <mdui-card variant="outlined" style="padding:14px;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${ev.eventKind === "report" ? "#FEE2E2" : "#FEF3C7"};color:${ev.eventKind === "report" ? "#B91C1C" : "#B45309"};">${kindLbl}</span>
                  <strong>${esc(ev.category || "合规事件")}</strong>
                  <span style="font-size:12px;opacity:.75;">发送者：${esc(snd.nickname || "-")} (${esc(snd.token || "-")})</span>
                  ${rep ? `<span style="font-size:12px;opacity:.75;">举报人：${esc(rep.nickname || "-")}</span>` : ""}
                </div>
                <span style="font-size:12px;opacity:.7;">${esc(ev.createdAtText)} · 状态：<b>${esc(ev.status)}</b></span>
              </div>
              <div style="font-size:13px;padding:8px 10px;border-radius:8px;background:rgba(128,128,128,.1);">
                <div style="font-size:11px;opacity:.7;margin-bottom:3px;">仅解锁此涉案单条证据（其余私信严格加密隔离）：</div>
                <div>${esc(ev.evidenceSnippet || "-")}</div>
                <div style="font-size:12px;opacity:.75;margin-top:4px;">触发理由：${esc(ev.reason || "-")}</div>
              </div>
              ${ev.status === "open" ? `
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <mdui-button variant="outlined" size="small" data-pm-ev="${esc(ev.eventId)}" data-pm-st="dismissed" data-pm-mute="0" data-pm-snd="${esc(snd.token || "")}">标记无异常</mdui-button>
                  <mdui-button variant="filled" size="small" data-pm-ev="${esc(ev.eventId)}" data-pm-st="resolved" data-pm-mute="24" data-pm-snd="${esc(snd.token || "")}">核实违规并禁言 24h</mdui-button>
                  <mdui-button variant="tonal" size="small" data-pm-ev="${esc(ev.eventId)}" data-pm-st="resolved" data-pm-mute="72" data-pm-snd="${esc(snd.token || "")}">严重违规禁言 72h</mdui-button>
                </div>
              ` : `<div style="font-size:12px;opacity:.7;">已由 ${esc(ev.handledBy || "管理员")} 处置：${esc(ev.handleNote || ev.status)}</div>`}
            </mdui-card>
          `;
        }).join("") + `</div>`;
      }
    }

    box.innerHTML = `
      <div style="padding:12px 14px;border-radius:12px;background:rgba(16,185,129,.10);border:1px solid rgba(16,185,129,.28);font-size:13px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <span>🔒 <b>隐私合规硬隔离：</b>${esc(_cache.privacyGuarantee || "")}</span>
        <mdui-button variant="tonal" size="small" id="adm-pm-refresh">刷新实时态势</mdui-button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin-bottom:14px;">
        ${kpis.map((k) => `
          <mdui-card variant="outlined" style="padding:12px;">
            <div style="font-size:12px;opacity:.7;">${k.l}</div>
            <div style="font-size:22px;font-weight:800;margin:4px 0;">${k.v}</div>
            <div style="font-size:11px;opacity:.65;">${k.sub}</div>
          </mdui-card>
        `).join("")}
      </div>
      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
        <mdui-chip selectable ${(_tab === "groups") ? "selected" : ""} data-pm-tab="groups">5 人协作组 (${groups.length})</mdui-chip>
        <mdui-chip selectable ${(_tab === "dms") ? "selected" : ""} data-pm-tab="dms">1 对 1 私信元数据 (${dms.length})</mdui-chip>
        <mdui-chip selectable ${(_tab === "events") ? "selected" : ""} data-pm-tab="events">涉案安全拦截与举报 (${events.length})</mdui-chip>
      </div>
      ${bodyHtml}
    `;

    const refBtn = $("adm-pm-refresh");
    if (refBtn) refBtn.onclick = () => load();
    box.querySelectorAll("[data-pm-tab]").forEach((el) => {
      el.onclick = () => { _tab = el.dataset.pmTab; render(); };
    });
    box.querySelectorAll("[data-pm-dissolve]").forEach((el) => {
      el.onclick = async () => {
        if (!confirm("确认强制解散该协作组并立即吊销组内专属 RPK 下载权限？")) return;
        const r = await api("/api/admin/v1/pm/action", { method: "POST", body: JSON.stringify({ action: "dissolve_group", threadId: el.dataset.pmDissolve }) });
        toast((r.data && r.data.message) || (r.ok ? "已解散" : "操作失败"));
        if (r.ok) load();
      };
    });
    box.querySelectorAll("[data-pm-ev]").forEach((el) => {
      el.onclick = async () => {
        const r = await api("/api/admin/v1/pm/action", {
          method: "POST",
          body: JSON.stringify({
            action: "handle_event",
            eventId: el.dataset.pmEv,
            status: el.dataset.pmSt,
            muteHours: Number(el.dataset.pmMute || 0),
            senderToken: el.dataset.pmSnd || "",
            note: Number(el.dataset.pmMute || 0) > 0 ? `违规私信禁言 ${el.dataset.pmMute}h` : "复核无异常",
          }),
        });
        toast((r.data && r.data.message) || (r.ok ? "已处置" : "失败"));
        if (r.ok) load();
      };
    });
  }

  async function load() {
    _cache = null;
    render();
    const r = await api("/api/admin/v1/pm/overview");
    if (!r.ok) {
      const box = $("adm-pm-root");
      if (box) box.innerHTML = `<div style="padding:24px;color:#EF4444;">加载失败：${esc((r.data && r.data.error) || r.status)}</div>`;
      return;
    }
    _cache = r.data;
    render();
  }

  window.ToviAdminPM = { load };
})();
