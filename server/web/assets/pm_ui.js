/* ==========================================================================
   Tovi Play · Standalone WeChat / Bilibili-Style Private Messages (私信) &
   5-Member Collaboration Groups (协作组) Engine (v5.8.7)
   - 100% HD Google Noto PNG Emojis (/assets/emoji/e00.png..e99.png)
   - 100% Custom Controls (Zero confirm/prompt/checkbox/file/native-emoji)
   - Non-destructive incremental polling (zero typing interruption!)
   - Rich contenteditable composer with inline PNG emojis + @mention popup
   - Right slide-out detail drawer + hover/right-click action menus
   ========================================================================== */
(function () {
  "use strict";

  const EMOJI_TABS = [
    { label: "常用", start: 0, count: 21 },
    { label: "表情", start: 21, count: 21 },
    { label: "情绪", start: 42, count: 21 },
    { label: "手势", start: 63, count: 21 },
    { label: "更多", start: 84, count: 16 },
  ];

  const SVG = {
    userMinus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`,
    shieldBan: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
    back: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    more: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/><circle cx="5" cy="12" r="1.2"/></svg>`,
    mutual: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    pm: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    plus: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    lock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    search: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    smile: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`,
    at: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>`,
    cube: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    key: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>`,
    upload: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    quote: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`,
    checks: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    undo: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>`,
    flag: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
    pin: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
    send: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    close: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    shieldOk: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function emojiUrl(idx) {
    const n = String(idx).padStart(2, "0");
    return `/assets/emoji/e${n}.png`;
  }

  // Convert both [eXX] codes AND any Unicode emojis from Watch IME into crisp Noto PNG <img> (Zero native Emoji!)
  function renderEmojis(txt, small) {
    const cls = small ? "tpm-emo-img tpm-emo-sm" : "tpm-emo-img";
    let safe = esc(txt || "");
    safe = safe.replace(/\[e(\d{2})\]/g, (m, num) => {
      const idx = parseInt(num, 10);
      if (idx >= 0 && idx <= 99) {
        return `<img class="${cls}" src="${emojiUrl(idx)}" alt="[e${num}]" loading="lazy" />`;
      }
      return m;
    });
    if (window.ToviEmoji && Array.isArray(window.ToviEmoji.list)) {
      window.ToviEmoji.list.forEach((it, idx) => {
        if (it && it.ch && safe.includes(it.ch)) {
          safe = safe.split(it.ch).join(`<img class="${cls}" src="${emojiUrl(idx)}" alt="${esc(it.label || "")}" loading="lazy" />`);
        }
      });
    }
    return safe;
  }

  function visibleLen(txt) {
    return String(txt || "").replace(/\[e\d{2}\]/g, "").trim().length;
  }

  function getAuthPair() {
    if (window.ToviV2 && window.ToviV2.state && window.ToviV2.state.activeToken) {
      const tok = String(window.ToviV2.state.activeToken || "").trim();
      const aw = (window.ToviV2.getActiveWatch && window.ToviV2.getActiveWatch())
        || (Array.isArray(window.ToviV2.state.watches) ? window.ToviV2.state.watches.find((w) => w && w.token === tok) : null);
      return { token: tok, session: String((aw && aw.sessionToken) || "").trim() };
    }
    try {
      const raw = localStorage.getItem("tovi_bound_watches_v3") || localStorage.getItem("tovi_bound_watches_v2");
      if (raw) {
        const parsed = JSON.parse(raw);
        const tok = String((parsed && parsed.activeToken) || "").trim();
        const arr = Array.isArray(parsed && parsed.watches) ? parsed.watches : [];
        const aw = arr.find((w) => w && w.token === tok) || arr[0] || null;
        return {
          token: tok || String((aw && aw.token) || "").trim(),
          session: String((aw && aw.sessionToken) || "").trim(),
        };
      }
      return { token: String(localStorage.getItem("tovi_watch_token") || "").trim(), session: "" };
    } catch (_) { return { token: "", session: "" }; }
  }

  function getAuthHeaders(extra) {
    if (window.ToviV2 && typeof window.ToviV2.authHeaders === "function") {
      return window.ToviV2.authHeaders(extra || {});
    }
    const h = Object.assign({ "X-Tovi-Client": "web" }, extra || {});
    const { token, session } = getAuthPair();
    if (token && !h["X-Watch-Token"]) h["X-Watch-Token"] = token;
    if (session && !h["X-Web-Session"]) h["X-Web-Session"] = session;
    return h;
  }

  function toast(msg) {
    if (window.ToviV2 && window.ToviV2.toast) window.ToviV2.toast(msg);
    else if (window.mdui && window.mdui.snackbar) window.mdui.snackbar({ message: String(msg || "") });
  }

  async function api(url, opts) {
    const o = Object.assign({ credentials: "same-origin" }, opts || {});
    const isForm = (o.body instanceof FormData);
    o.headers = getAuthHeaders(Object.assign(isForm ? {} : { "Content-Type": "application/json" }, o.headers || {}));
    const r = await fetch(url, o);
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok && data.ok !== false, status: r.status, data };
  }

  // 100% Custom Modal / Confirm / Prompt (ZERO native browser confirm/prompt!)
  function openModal(html, onBind) {
    const mask = document.createElement("div");
    mask.className = "tpm-modal-mask";
    mask.innerHTML = `<div class="tpm-modal" role="dialog" aria-modal="true">${html}</div>`;
    const close = () => {
      document.removeEventListener("keydown", onEsc);
      if (mask.parentNode) mask.parentNode.removeChild(mask);
    };
    const onEsc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onEsc);
    mask.addEventListener("click", (e) => { if (e.target === mask) close(); });
    document.body.appendChild(mask);
    if (onBind) onBind(mask.querySelector(".tpm-modal"), close);
    return close;
  }

  function openConfirmDialog({ title, desc, confirmText = "确认", cancelText = "取消", danger = false }) {
    return new Promise((resolve) => {
      openModal(`
        <div style="font-size:16px;font-weight:800;">${esc(title)}</div>
        <div style="font-size:13px;color:var(--pm-ink2);line-height:1.6;">${esc(desc)}</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
          <button type="button" class="tpm-btn" data-no>${esc(cancelText)}</button>
          <button type="button" class="tpm-btn ${danger ? "danger" : "primary"}" data-yes>${esc(confirmText)}</button>
        </div>
      `, (box, close) => {
        box.querySelector("[data-no]").onclick = () => { close(); resolve(false); };
        box.querySelector("[data-yes]").onclick = () => { close(); resolve(true); };
      });
    });
  }

  function openPromptDialog({ title, desc, placeholder = "", defaultValue = "", confirmText = "提交" }) {
    return new Promise((resolve) => {
      openModal(`
        <div style="font-size:16px;font-weight:800;">${esc(title)}</div>
        ${desc ? `<div style="font-size:12.5px;color:var(--pm-ink2);line-height:1.55;">${esc(desc)}</div>` : ""}
        <textarea class="tpm-textarea" id="tpm-pr-val" placeholder="${esc(placeholder)}">${esc(defaultValue)}</textarea>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="tpm-btn" data-no>取消</button>
          <button type="button" class="tpm-btn primary" data-yes>${esc(confirmText)}</button>
        </div>
      `, (box, close) => {
        const ta = box.querySelector("#tpm-pr-val");
        setTimeout(() => ta && ta.focus(), 30);
        box.querySelector("[data-no]").onclick = () => { close(); resolve(null); };
        box.querySelector("[data-yes]").onclick = () => { const v = ta.value.trim(); close(); resolve(v || null); };
      });
    });
  }

  // Global Unread Badge Sync across Topbar / Rail / Bottom Nav
  let _lastGlobalUnread = 0;
  function updateGlobalPmBadges(count) {
    _lastGlobalUnread = Math.max(0, Number(count || 0));
    document.querySelectorAll("[data-pm-unread-badge]").forEach((el) => {
      if (_lastGlobalUnread > 0) {
        el.textContent = _lastGlobalUnread > 99 ? "99+" : String(_lastGlobalUnread);
        el.classList.remove("hidden");
      } else {
        el.textContent = "";
        el.classList.add("hidden");
      }
    });
  }

  async function syncGlobalUnreadBadge() {
    const { token } = getAuthPair();
    if (!token) { updateGlobalPmBadges(0); return 0; }
    const r = await api("/api/v1/pm/threads");
    if (!r.ok || !r.data) return _lastGlobalUnread;
    const threads = r.data.threads || [];
    const invites = r.data.invites || [];
    const total = threads.reduce((acc, t) => acc + Number(t.unreadCount || 0), 0) + invites.length;
    updateGlobalPmBadges(total);
    return total;
  }

  // Dual-SVG Follow Action Modal (取消关注 + 拉入黑名单并取消关注)
  function openFollowActionModal({ targetToken, nickname, isMutual, onChanged }) {
    openModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-size:16px;font-weight:800;">${isMutual ? "互相关注管理" : "关注关系管理"}</div>
          <div style="font-size:12.5px;color:var(--pm-ink3);margin-top:2px;">对象：${esc(nickname || targetToken)}</div>
        </div>
        <button type="button" class="tpm-btn icon-only" data-close aria-label="关闭">${SVG.close}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        <button type="button" class="tpm-opt-btn" id="tpm-opt-unfollow">
          <span style="display:inline-flex;color:var(--pm-ink);">${SVG.userMinus}</span>
          <div>
            <div>取消关注</div>
            <div style="font-size:11.5px;font-weight:500;color:var(--pm-ink3);margin-top:2px;">取消后未互关状态下私信将恢复 1+1 防骚扰限制</div>
          </div>
        </button>
        <button type="button" class="tpm-opt-btn danger" id="tpm-opt-block">
          <span style="display:inline-flex;">${SVG.shieldBan}</span>
          <div>
            <div>拉入黑名单并取消关注</div>
            <div style="font-size:11.5px;font-weight:500;opacity:.85;margin-top:2px;">原子解除双方关注并彻底拦截私信与邀请，可在设置移出</div>
          </div>
        </button>
      </div>
    `, (box, close) => {
      box.querySelector("[data-close]").onclick = close;
      box.querySelector("#tpm-opt-unfollow").onclick = async () => {
        const r = await api(`/api/v1/authors/${encodeURIComponent(targetToken)}/unfollow`, { method: "POST" });
        if (r.ok) {
          toast("已取消关注");
          close();
          if (onChanged) onChanged({ isFollowing: false, isMutual: false, isBlockedByMe: false, followersCount: r.data.followersCount });
        } else toast((r.data && r.data.error) || "操作失败");
      };
      box.querySelector("#tpm-opt-block").onclick = async () => {
        const yes = await openConfirmDialog({
          title: "拉入黑名单并取消关注",
          desc: `确认将「${nickname || targetToken}」拉入黑名单？双方关注将被解除，且对方无法向您发送任何私信或协作组邀请。`,
          confirmText: "确认拉黑",
          danger: true,
        });
        if (!yes) return;
        const r = await api(`/api/v1/authors/${encodeURIComponent(targetToken)}/block`, { method: "POST" });
        if (r.ok) {
          toast("已拉入黑名单并取消关注");
          close();
          if (onChanged) onChanged({ isFollowing: false, isMutual: false, isBlockedByMe: true, followersCount: r.data.followersCount });
        } else toast((r.data && r.data.error) || "操作失败");
      };
    });
  }

  // Open Standalone Private Message Page (#/pm) directly with user
  async function openDmWithUser(targetToken, onOpened) {
    const r = await api("/api/v1/pm/dm/open", { method: "POST", body: JSON.stringify({ targetToken }) });
    if (!r.ok) {
      toast((r.data && r.data.error) || "无法发起私信");
      return;
    }
    const tid = r.data.threadId;
    if (onOpened) { onOpened(tid); return; }
    if (window.ToviV2 && window.ToviV2.navigate) {
      window.ToviV2.navigate(`#/pm?tid=${encodeURIComponent(tid)}`);
    } else {
      window.__toviPendingPmTid = tid;
      const navPm = document.querySelector('[value="pm"], [data-go-view="pm"]');
      if (navPm) navPm.click();
    }
  }

  // Local pinned thread storage
  function loadPinnedSet() {
    try { return new Set(JSON.parse(localStorage.getItem("tovi_pm_pinned_v1") || "[]")); } catch (_) { return new Set(); }
  }
  function savePinnedSet(set) {
    try { localStorage.setItem("tovi_pm_pinned_v1", JSON.stringify(Array.from(set))); } catch (_) {}
  }

  // Serialize contenteditable rich composer (inline Noto PNG <img> -> [eXX])
  function serializeEditor(editorEl) {
    if (!editorEl) return "";
    let out = "";
    function walk(node) {
      if (node.nodeType === 3) {
        out += node.nodeValue || "";
      } else if (node.nodeType === 1) {
        const tag = node.tagName.toUpperCase();
        if (tag === "IMG" && node.dataset && node.dataset.code) {
          out += node.dataset.code;
        } else if (tag === "BR") {
          out += "\n";
        } else {
          if ((tag === "DIV" || tag === "P") && out && !out.endsWith("\n")) out += "\n";
          for (let i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
        }
      }
    }
    walk(editorEl);
    return out.replace(/\u00A0/g, " ").trim();
  }

  function insertNodeAtCaret(editorEl, node) {
    editorEl.focus();
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !editorEl.contains(sel.anchorNode)) {
      editorEl.appendChild(node);
      const r = document.createRange();
      r.setStartAfter(node);
      r.collapse(true);
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
      return;
    }
    const range = sel.getRangeAt(0);
    range.deleteContents();
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function formatTimeSep(tsSec) {
    if (!tsSec) return "";
    const d = new Date(tsSec * 1000);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return `${hh}:${mm}`;
    const yest = new Date(now.getTime() - 86400000);
    if (d.toDateString() === yest.toDateString()) return `昨天 ${hh}:${mm}`;
    return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
  }

  // Standalone Fullscreen Workspace (WeChat Desktop + Bilibili PM Fusion)
  function mountWorkspace(container, opts) {
    opts = opts || {};
    let activeTid = opts.initialTid || window.__toviPendingPmTid || "";
    window.__toviPendingPmTid = "";
    let threads = [];
    let invites = [];
    let canCreateGroup = false;
    let activeMeta = null;
    let messages = [];
    let sideQuery = "";
    let sideFilter = "all"; // all | unread | group
    let pinnedSet = loadPinnedSet();
    let detailOpen = false;
    let quoteMsg = null;
    let selectedMentions = [];
    let selectMode = false;
    let selectedSeqs = new Set();
    let emojiOpen = false;
    let emojiTab = 0;
    let atOpen = false;
    let atFocusIdx = 0;
    let pollTimer = null;
    let destroyed = false;
    let ctxMenuEl = null;

    container.innerHTML = `
      <div class="tpm-page-wrap">
        <div class="tpm-shell" id="tpm-shell-root">
          <aside class="tpm-side" id="tpm-side-pane"></aside>
          <section class="tpm-center" id="tpm-center-pane"></section>
          <aside class="tpm-drawer-right" id="tpm-right-drawer" style="display:none;"></aside>
        </div>
      </div>
    `;

    const shellEl = container.querySelector("#tpm-shell-root");
    const sidePane = container.querySelector("#tpm-side-pane");
    const centerPane = container.querySelector("#tpm-center-pane");
    const drawerPane = container.querySelector("#tpm-right-drawer");

    function closeCtxMenu() {
      if (ctxMenuEl && ctxMenuEl.parentNode) ctxMenuEl.parentNode.removeChild(ctxMenuEl);
      ctxMenuEl = null;
    }
    const onGlobalDocClick = (e) => {
      if (ctxMenuEl && !ctxMenuEl.contains(e.target)) closeCtxMenu();
    };
    document.addEventListener("click", onGlobalDocClick);

    function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
    function startPoll() {
      stopPoll();
      pollTimer = setInterval(async () => {
        if (destroyed || document.hidden || !document.body.contains(container)) {
          if (!document.body.contains(container)) { destroy(); }
          return;
        }
        // Refresh unread badge & sidebar silently without disturbing active editor!
        const tr = await api("/api/v1/pm/threads");
        if (tr.ok && tr.data) {
          threads = tr.data.threads || [];
          invites = tr.data.invites || [];
          canCreateGroup = Boolean(tr.data.canCreateGroup);
          const totU = threads.reduce((a, t) => a + Number(t.unreadCount || 0), 0) + invites.length;
          updateGlobalPmBadges(totU);
          renderSidebarListOnly();
        }
        if (activeTid) {
          const lastSeq = messages.length ? messages[messages.length - 1].seq : 0;
          const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages?afterSeq=${lastSeq}`);
          if (r.ok && r.data) {
            if (r.data.meta) activeMeta = r.data.meta;
            const inc = r.data.messages || [];
            if (inc.length) {
              const map = new Map(messages.map((m) => [m.seq, m]));
              inc.forEach((m) => map.set(m.seq, m));
              messages = Array.from(map.values()).sort((a, b) => a.seq - b.seq);
              renderStreamOnly(true);
            }
          }
        }
      }, 3600);
    }

    function destroy() {
      destroyed = true;
      stopPoll();
      closeCtxMenu();
      document.removeEventListener("click", onGlobalDocClick);
    }

    // Build Left Sidebar once (keeping search input focus intact!)
    function initSidebarChrome() {
      sidePane.innerHTML = `
        <div class="tpm-side-top">
          <span class="tpm-side-title">${SVG.pm}<span>私信与协作组</span></span>
          <span id="tpm-side-top-act"></span>
        </div>
        <div class="tpm-side-search">
          ${SVG.search}
          <input type="text" id="tpm-side-q" placeholder="搜索会话或协作成员..." value="${esc(sideQuery)}" />
        </div>
        <div class="tpm-side-filters">
          <button type="button" class="tpm-fchip ${sideFilter === "all" ? "active" : ""}" data-sf="all">全部</button>
          <button type="button" class="tpm-fchip ${sideFilter === "unread" ? "active" : ""}" data-sf="unread">未读</button>
          <button type="button" class="tpm-fchip ${sideFilter === "group" ? "active" : ""}" data-sf="group">协作组</button>
        </div>
        <div class="tpm-side-list" id="tpm-side-list"></div>
      `;
      const qInp = sidePane.querySelector("#tpm-side-q");
      qInp.oninput = () => { sideQuery = qInp.value.trim().toLowerCase(); renderSidebarListOnly(); };
      sidePane.querySelectorAll("[data-sf]").forEach((b) => {
        b.onclick = () => {
          sideFilter = b.dataset.sf;
          sidePane.querySelectorAll("[data-sf]").forEach((x) => x.classList.toggle("active", x.dataset.sf === sideFilter));
          renderSidebarListOnly();
        };
      });
    }

    function renderSidebarListOnly() {
      const topAct = sidePane.querySelector("#tpm-side-top-act");
      if (topAct) {
        topAct.innerHTML = canCreateGroup
          ? `<button type="button" class="tpm-btn primary" id="tpm-btn-newgrp" style="height:30px;padding:0 10px;font-size:12px;">${SVG.plus}<span>建协作组</span></button>`
          : `<span style="font-size:11px;color:var(--pm-ink3);display:inline-flex;align-items:center;gap:4px;">${SVG.lock}端云加密</span>`;
        const ng = topAct.querySelector("#tpm-btn-newgrp");
        if (ng) ng.onclick = openCreateGroupModal;
      }

      const listEl = sidePane.querySelector("#tpm-side-list");
      if (!listEl) return;

      const invHtml = invites.map((inv) => `
        <div class="tpm-inv-card">
          <div style="font-size:13px;font-weight:800;">协作组邀请：${esc(inv.groupTitle)}</div>
          <div style="font-size:11.5px;color:var(--pm-ink2);">来自互关开发者 ${esc((inv.inviter && inv.inviter.nickname) || "")}</div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="tpm-btn primary" style="flex:1;height:30px;font-size:12px;" data-inv-ok="${esc(inv.inviteId)}">同意入组</button>
            <button type="button" class="tpm-btn" style="flex:1;height:30px;font-size:12px;" data-inv-no="${esc(inv.inviteId)}">拒绝</button>
          </div>
        </div>
      `).join("");

      const filtered = threads.filter((t) => {
        if (sideFilter === "unread" && !(t.unreadCount > 0)) return false;
        if (sideFilter === "group" && t.kind !== "group") return false;
        if (sideQuery && !String(t.title || "").toLowerCase().includes(sideQuery)) return false;
        return true;
      }).sort((a, b) => {
        const pa = pinnedSet.has(a.threadId) ? 1 : 0;
        const pb = pinnedSet.has(b.threadId) ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
      });

      const tHtml = filtered.length ? filtered.map((t) => {
        const isPin = pinnedSet.has(t.threadId);
        return `
          <div class="tpm-thread-item ${t.threadId === activeTid ? "active" : ""} ${isPin ? "pinned" : ""}" data-tid="${esc(t.threadId)}">
            <div class="tpm-av-wrap">
              <img class="tpm-av" src="${esc(t.avatarUrl || "/assets/logo_128.png")}" alt="" />
              ${isPin ? `<span class="tpm-pin-dot" title="已置顶">${SVG.pin}</span>` : ""}
            </div>
            <div class="tpm-thread-meta">
              <div class="tpm-thread-row1">
                <span class="tpm-thread-name">
                  <span style="overflow:hidden;text-overflow:ellipsis;">${esc(t.title)}</span>
                  ${t.kind === "group" ? `<span class="tpm-kind-pill">组 ${t.memberCount}/5</span>` : (!t.isMutual ? `<span class="tpm-kind-pill muted">1+1</span>` : "")}
                </span>
                <span class="tpm-thread-time">${esc(t.updatedAtText)}</span>
              </div>
              <div class="tpm-thread-row2">
                <span class="tpm-thread-prev">
                  ${t.mentionUnread > 0 ? `<b style="color:var(--pm-danger);">[有人@你]</b>` : ""}
                  <span>${renderEmojis(t.lastPreview || "暂无私信记录", true)}</span>
                </span>
                ${t.unreadCount > 0 ? `<span class="tpm-badge-unread">${t.unreadCount > 99 ? "99+" : t.unreadCount}</span>` : ""}
              </div>
            </div>
            <button type="button" class="tpm-pin-btn" data-pin="${esc(t.threadId)}" title="${isPin ? "取消置顶" : "置顶会话"}">${SVG.pin}</button>
          </div>
        `;
      }).join("") : `<div style="padding:36px 14px;text-align:center;font-size:12.5px;color:var(--pm-ink3);line-height:1.6;">暂无符合条件的私信<br/>可在顶部搜索框搜创作者发起私信</div>`;

      listEl.innerHTML = invHtml + tHtml;
      listEl.querySelectorAll("[data-tid]").forEach((el) => {
        el.onclick = (e) => {
          if (e.target.closest("[data-pin]")) return;
          loadRoom(el.dataset.tid);
        };
      });
      listEl.querySelectorAll("[data-pin]").forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          const id = b.dataset.pin;
          if (pinnedSet.has(id)) pinnedSet.delete(id); else pinnedSet.add(id);
          savePinnedSet(pinnedSet);
          renderSidebarListOnly();
        };
      });
      listEl.querySelectorAll("[data-inv-ok]").forEach((b) => {
        b.onclick = async () => {
          const r = await api(`/api/v1/pm/invites/${encodeURIComponent(b.dataset.invOk)}/decide`, { method: "POST", body: JSON.stringify({ accept: true }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) { activeTid = r.data.threadId || ""; await loadThreads(false); }
        };
      });
      listEl.querySelectorAll("[data-inv-no]").forEach((b) => {
        b.onclick = async () => {
          const r = await api(`/api/v1/pm/invites/${encodeURIComponent(b.dataset.invNo)}/decide`, { method: "POST", body: JSON.stringify({ accept: false }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) await loadThreads(false);
        };
      });
    }

    // Create 5-Member Collaboration Group Modal (100% Custom Checkboxes)
    function openCreateGroupModal() {
      const picked = new Set();
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16px;">新建 5 人开发者协作组（内测）</strong>
          <button type="button" class="tpm-btn icon-only" data-close>${SVG.close}</button>
        </div>
        <div style="font-size:12px;color:var(--pm-ink3);line-height:1.5;">仅绿色认证开发者及以上可建；每组上限 5 人，强制全量实时 AI 严审。</div>
        <input id="tpm-cg-title" class="tpm-input" maxlength="24" placeholder="协作组名称（2-24字）" />
        <input id="tpm-cg-ann" class="tpm-input" maxlength="120" placeholder="初始协作组公告（选填）" />
        <div style="font-size:12.5px;font-weight:700;">点选邀请互关好友（最多 4 人，需对方同意入组）：</div>
        <div id="tpm-cg-muts" style="max-height:175px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">加载互关好友...</div>
        <button type="button" class="tpm-btn primary" id="tpm-cg-go" style="width:100%;height:40px;font-size:14px;">立即创建协作组</button>
      `, async (box, close) => {
        box.querySelector("[data-close]").onclick = close;
        const mutBox = box.querySelector("#tpm-cg-muts");
        const mr = await api("/api/v1/pm/share-candidates?kind=mutual");
        const list = (mr.ok && mr.data.items) || [];
        function drawMuts() {
          mutBox.innerHTML = list.length ? list.map((u) => {
            const on = picked.has(u.token);
            return `
              <button type="button" class="tpm-opt-btn" style="padding:9px 11px;" data-pick-m="${esc(u.token)}">
                <span class="tpm-check ${on ? "on" : ""}">${on ? SVG.check : ""}</span>
                <span style="font-weight:700;font-size:13px;">${esc(u.nickname)}</span>
                <span style="font-size:11px;color:var(--pm-ink3);margin-left:auto;">${esc(u.token)}</span>
              </button>
            `;
          }).join("") : `<div style="font-size:12px;color:var(--pm-ink3);padding:10px 0;">暂无互关好友，建组后可随时在右侧详情抽屉邀请</div>`;
          mutBox.querySelectorAll("[data-pick-m]").forEach((b) => {
            b.onclick = () => {
              const t = b.dataset.pickM;
              if (picked.has(t)) picked.delete(t);
              else if (picked.size < 4) picked.add(t);
              else toast("内测协作组最多再邀请 4 位成员");
              drawMuts();
            };
          });
        }
        drawMuts();
        box.querySelector("#tpm-cg-go").onclick = async () => {
          const title = box.querySelector("#tpm-cg-title").value.trim();
          const announcement = box.querySelector("#tpm-cg-ann").value.trim();
          const cr = await api("/api/v1/pm/groups", {
            method: "POST",
            body: JSON.stringify({ title, announcement, inviteTokens: Array.from(picked) }),
          });
          if (cr.ok) {
            toast(cr.data.message || "协作组已创建");
            close();
            activeTid = cr.data.threadId;
            await loadThreads(false);
          } else toast((cr.data && cr.data.error) || "创建失败");
        };
      });
    }

    function openShareModal(kind) {
      const isBeta = (kind === "beta");
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16px;">${isBeta ? "一键带分享码分享内测作品" : "分享已过审正式作品"}</strong>
          <button type="button" class="tpm-btn icon-only" data-close>${SVG.close}</button>
        </div>
        <input id="tpm-sh-q" class="tpm-input" placeholder="输入作品名称搜索..." />
        <div id="tpm-sh-list" style="max-height:270px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">加载中...</div>
      `, async (box, close) => {
        box.querySelector("[data-close]").onclick = close;
        const listEl = box.querySelector("#tpm-sh-list");
        const qEl = box.querySelector("#tpm-sh-q");
        async function fetchList() {
          const r = await api(`/api/v1/pm/share-candidates?kind=${encodeURIComponent(kind)}&q=${encodeURIComponent(qEl.value.trim())}`);
          const items = (r.ok && r.data.items) || [];
          listEl.innerHTML = items.length ? items.map((it) => `
            <button type="button" class="tpm-opt-btn" data-sid="${esc(it.itemId)}">
              <img class="tpm-card-thumb" src="${esc(it.previewUrl || "/assets/logo_128.png")}" alt="" />
              <div style="min-width:0;flex:1;">
                <div style="font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.name)}</div>
                <div style="font-size:11.5px;font-weight:500;color:var(--pm-ink3);margin-top:2px;">${isBeta ? ("内测邀请码：" + esc(it.redeemCode)) : esc(it.category || it.store)}</div>
              </div>
            </button>
          `).join("") : `<div style="padding:22px;text-align:center;color:var(--pm-ink3);font-size:13px;">暂无可分享作品</div>`;
          listEl.querySelectorAll("[data-sid]").forEach((b) => {
            b.onclick = async () => {
              const sr = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages`, {
                method: "POST",
                body: JSON.stringify({ msgType: isBeta ? "beta_card" : "work_card", itemId: b.dataset.sid }),
              });
              if (sr.ok) {
                close();
                messages.push(sr.data.message);
                renderStreamOnly(true);
              } else toast((sr.data && sr.data.error) || "发送失败");
            };
          });
        }
        qEl.oninput = () => fetchList();
        fetchList();
      });
    }

    // Custom Dropzone Group RPK Upload Modal (ZERO native <input type="file"> chrome!)
    function openGroupRpkUploadModal() {
      let chosenFile = null;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16px;">发送严格审核 RPK（组长专属）</strong>
          <button type="button" class="tpm-btn icon-only" data-close>${SVG.close}</button>
        </div>
        <div style="font-size:12px;color:var(--pm-ink3);line-height:1.55;">未上架独立 .rpk 将先经完整静态检测与 AI 严格审查，通过后仅本协作组成员可下载安装，解散即自动吊销。</div>
        <div class="tpm-dropzone" id="tpm-rpk-dz">
          <div style="color:var(--pm-accent);">${SVG.upload}</div>
          <div id="tpm-rpk-fname" style="font-size:13.5px;font-weight:700;">点击或拖拽 .rpk 安装包至此</div>
          <div style="font-size:11.5px;color:var(--pm-ink3);">支持标准快应用 .rpk 包</div>
        </div>
        <input id="tpm-rpk-note" class="tpm-input" maxlength="80" placeholder="版本说明（选填，不超过80字）" />
        <button type="button" class="tpm-btn primary" id="tpm-rpk-go" style="width:100%;height:40px;">提交严格安全审查并发送</button>
      `, (box, close) => {
        box.querySelector("[data-close]").onclick = close;
        const dz = box.querySelector("#tpm-rpk-dz");
        const fnEl = box.querySelector("#tpm-rpk-fname");
        const hiddenInput = document.createElement("input");
        hiddenInput.type = "file";
        hiddenInput.accept = ".rpk";
        hiddenInput.onchange = () => {
          if (hiddenInput.files && hiddenInput.files[0]) {
            chosenFile = hiddenInput.files[0];
            fnEl.textContent = `${chosenFile.name} (${Math.max(1, Math.round(chosenFile.size / 1024))} KB)`;
          }
        };
        dz.onclick = () => hiddenInput.click();
        dz.ondragover = (e) => { e.preventDefault(); dz.style.borderColor = "var(--pm-accent)"; };
        dz.ondragleave = () => { dz.style.borderColor = ""; };
        dz.ondrop = (e) => {
          e.preventDefault(); dz.style.borderColor = "";
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
            chosenFile = e.dataTransfer.files[0];
            fnEl.textContent = `${chosenFile.name} (${Math.max(1, Math.round(chosenFile.size / 1024))} KB)`;
          }
        };
        box.querySelector("#tpm-rpk-go").onclick = async () => {
          if (!chosenFile) { toast("请先选择 .rpk 安装包"); return; }
          const btn = box.querySelector("#tpm-rpk-go");
          btn.disabled = true; btn.textContent = "静态检测与 AI 严格审查中...";
          const fd = new FormData();
          fd.append("file", chosenFile);
          fd.append("note", box.querySelector("#tpm-rpk-note").value.trim());
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/rpk`, { method: "POST", body: fd });
          btn.disabled = false; btn.textContent = "提交严格安全审查并发送";
          if (r.ok) {
            toast("严格安全审查通过，已发送至协作组");
            close();
            messages.push(r.data.message);
            renderStreamOnly(true);
          } else toast((r.data && r.data.error) || "审核未通过");
        };
      });
    }

    function openForwardModal() {
      const seqs = Array.from(selectedSeqs);
      if (!seqs.length) { toast("请先勾选要转发的私信"); return; }
      const targets = threads.filter((t) => t.threadId !== activeTid && (t.kind === "group" || t.isMutual));
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16px;">转发选中的 ${seqs.length} 条私信</strong>
          <button type="button" class="tpm-btn icon-only" data-close>${SVG.close}</button>
        </div>
        <div style="font-size:12px;color:var(--pm-ink3);">仅支持转发到已加入的协作组或已互相关注的私信对话（强制安全复审）</div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:270px;overflow-y:auto;">
          ${targets.length ? targets.map((t) => `
            <button type="button" class="tpm-opt-btn" data-ftid="${esc(t.threadId)}">
              <img class="tpm-av" style="width:34px;height:34px;" src="${esc(t.avatarUrl || "/assets/logo_128.png")}" alt="" />
              <div>
                <div>${esc(t.title)}</div>
                <div style="font-size:11px;font-weight:500;color:var(--pm-ink3);">${t.kind === "group" ? ("协作组 · " + t.memberCount + "/5") : "互关私信"}</div>
              </div>
            </button>
          `).join("") : `<div style="padding:20px;text-align:center;color:var(--pm-ink3);font-size:13px;">暂无其他可转发的协作组或互关私信</div>`}
        </div>
      `, (box, close) => {
        box.querySelector("[data-close]").onclick = close;
        box.querySelectorAll("[data-ftid]").forEach((b) => {
          b.onclick = async () => {
            const fr = await api("/api/v1/pm/forward", {
              method: "POST",
              body: JSON.stringify({ sourceThreadId: activeTid, targetThreadId: b.dataset.ftid, seqs }),
            });
            if (fr.ok) {
              toast(fr.data.message || "转发成功");
              selectMode = false; selectedSeqs.clear();
              close();
              renderSelectBannerOnly();
              renderStreamOnly(false);
            } else toast((fr.data && fr.data.error) || "转发失败");
          };
        });
      });
    }

    function renderBubbleInner(m) {
      if (m.recalled) return `<span>该条私信已撤回</span>`;
      let html = "";
      if (m.quote && m.quote.preview) {
        html += `<div class="tpm-quote-box">引用 ${esc(m.quote.senderName || "")}：${renderEmojis(m.quote.preview, true)}</div>`;
      }
      if (m.mentions && m.mentions.length) {
        html += `<div class="tpm-mentions">${m.mentions.map((u) => `<span class="tpm-mpill">@${esc(u.nickname)}</span>`).join("")}</div>`;
      }
      if (m.msgType === "work_card" && m.card) {
        const c = m.card;
        html += `<div class="tpm-card-msg" data-open-work="${esc(c.itemId)}" data-work-store="${esc(c.store || "theme")}">
          <div class="tpm-card-top">
            <img class="tpm-card-thumb" src="${esc(c.previewUrl || "/assets/logo_128.png")}" alt="" />
            <div style="min-width:0;flex:1;">
              <div style="font-size:11px;color:var(--pm-accent);font-weight:700;">官方已过审作品</div>
              <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">${esc(c.name)}</div>
            </div>
          </div>
        </div>`;
      } else if (m.msgType === "beta_card" && m.card) {
        const c = m.card;
        html += `<div class="tpm-card-msg" data-redeem-code="${esc(c.redeemCode)}" data-open-work="${esc(c.itemId)}" data-work-store="${esc(c.store || "theme")}">
          <div class="tpm-card-top">
            <img class="tpm-card-thumb" src="${esc(c.previewUrl || "/assets/logo_128.png")}" alt="" />
            <div style="min-width:0;flex:1;">
              <div style="font-size:11px;color:#8B5CF6;font-weight:800;">内测作品 · 点此一键兑换进入</div>
              <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">${esc(c.name)}</div>
              <div style="font-size:11px;color:var(--pm-ink3);margin-top:2px;">分享码：<code>${esc(c.redeemCode)}</code></div>
            </div>
          </div>
        </div>`;
      } else if (m.msgType === "group_rpk" && m.card) {
        const c = m.card;
        html += `<div class="tpm-card-msg" data-dl-grpk="${esc(c.downloadUrl)}">
          <div style="font-size:11px;color:var(--pm-accent);font-weight:800;display:flex;align-items:center;gap:4px;">${SVG.shieldOk}<span>协作组严审 RPK（${esc(c.aiVerdict || "SAFE")}）</span></div>
          <div style="font-size:14px;font-weight:800;">${esc(c.appName)} <span style="font-size:11.5px;font-weight:500;">v${esc(c.versionName)}</span></div>
          <div style="font-size:11px;color:var(--pm-ink3);">${Math.max(1, Math.round((c.sizeBytes || 0) / 1024))} KB · 点击下载</div>
        </div>`;
      } else if (m.msgType === "forward_bundle" && m.card) {
        const c = m.card;
        html += `<div class="tpm-card-msg" style="cursor:default;">
          <div style="font-size:12px;font-weight:800;color:var(--pm-accent);">${esc(c.title || "转发私信记录")}</div>
          ${(c.lines || []).slice(0, 6).map((l) => `<div style="font-size:12px;color:var(--pm-ink2);"><b>${esc(l.sender)}：</b>${renderEmojis(l.text, true)}</div>`).join("")}
        </div>`;
      }
      if (m.text) html += `<div>${renderEmojis(m.text, false)}</div>`;
      return html;
    }

    async function doActionOnMsg(act, seq) {
      const m = messages.find((x) => x.seq === Number(seq));
      if (!m || m.recalled) return;
      if (act === "quote") {
        quoteMsg = { seq: m.seq, senderName: (m.sender && m.sender.nickname) || "", preview: (m.text || "[卡片]").slice(0, 36) };
        renderComposerExtrasOnly();
        const ed = centerPane.querySelector("#tpm-rich-editor");
        if (ed) ed.focus();
      } else if (act === "select") {
        selectMode = true;
        selectedSeqs.add(m.seq);
        renderSelectBannerOnly();
        renderStreamOnly(false);
      } else if (act === "recall") {
        const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages/${m.seq}/recall`, { method: "POST" });
        if (r.ok) {
          m.recalled = true; m.text = ""; m.card = null;
          toast("已撤回该条私信");
          renderStreamOnly(false);
        } else toast((r.data && r.data.error) || "撤回失败");
      } else if (act === "report") {
        const reason = await openPromptDialog({
          title: "举报此条违规私信",
          desc: "系统将仅锁定此单条涉案证据供安全团队核查，不会查看您与对方的其他正常私信内容。",
          placeholder: "请简述违规情况（如站外引流、辱骂骚扰、欺诈诱导等）",
          defaultValue: "涉嫌违规或骚扰引流",
          confirmText: "提交举报",
        });
        if (!reason) return;
        const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages/${m.seq}/report`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        });
        toast((r.data && r.data.message) || (r.ok ? "已提交举报" : "举报失败"));
      }
    }

    function openContextMenu(e, m) {
      e.preventDefault();
      closeCtxMenu();
      const menu = document.createElement("div");
      menu.className = "tpm-ctx-menu";
      menu.innerHTML = `
        <button type="button" class="tpm-ctx-item" data-ca="quote">${SVG.quote}<span>引用回复</span></button>
        <button type="button" class="tpm-ctx-item" data-ca="select">${SVG.checks}<span>多选转发</span></button>
        ${m.canRecall ? `<button type="button" class="tpm-ctx-item" data-ca="recall">${SVG.undo}<span>撤回私信</span></button>` : ""}
        ${!m.isMine ? `<button type="button" class="tpm-ctx-item danger" data-ca="report">${SVG.flag}<span>举报此条</span></button>` : ""}
      `;
      menu.style.left = Math.min(window.innerWidth - 172, e.clientX) + "px";
      menu.style.top = Math.min(window.innerHeight - 170, e.clientY) + "px";
      menu.querySelectorAll("[data-ca]").forEach((b) => {
        b.onclick = () => { closeCtxMenu(); doActionOnMsg(b.dataset.ca, m.seq); };
      });
      document.body.appendChild(menu);
      ctxMenuEl = menu;
    }

    function renderSelectBannerOnly() {
      const slot = centerPane.querySelector("#tpm-sel-slot");
      if (!slot) return;
      if (!selectMode) { slot.innerHTML = ""; return; }
      slot.innerHTML = `
        <div class="tpm-banner sel">
          <span style="font-size:13px;font-weight:700;">多选转发模式：已选 <b style="color:var(--pm-accent);">${selectedSeqs.size}</b> 条私信</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="tpm-btn primary" id="tpm-fwd-go" style="height:30px;">转发到其他私信/协作组</button>
            <button type="button" class="tpm-btn" id="tpm-fwd-cancel" style="height:30px;">取消</button>
          </div>
        </div>
      `;
      slot.querySelector("#tpm-fwd-go").onclick = openForwardModal;
      slot.querySelector("#tpm-fwd-cancel").onclick = () => {
        selectMode = false; selectedSeqs.clear();
        renderSelectBannerOnly(); renderStreamOnly(false);
      };
    }

    function renderStreamOnly(autoScrollBottom) {
      const stream = centerPane.querySelector("#tpm-stream-el");
      if (!stream || !activeMeta) return;
      const nearBottom = autoScrollBottom || (stream.scrollHeight - stream.scrollTop - stream.clientHeight < 110);
      const isGrp = activeMeta.kind === "group";
      let html = "";
      let prevTs = 0;
      if (!messages.length) {
        html = `<div class="tpm-sys">暂无私信记录，在下方输入内容开始加密沟通</div>`;
      } else {
        messages.forEach((m) => {
          const ts = Number(m.createdAt || 0);
          if (ts && (!prevTs || ts - prevTs >= 300)) {
            html += `<div class="tpm-time-sep">${esc(formatTimeSep(ts))}</div>`;
            prevTs = ts;
          }
          if (m.msgType === "system_notice") {
            html += `<div class="tpm-sys">${renderEmojis(m.text, true)}</div>`;
            return;
          }
          const sel = selectedSeqs.has(m.seq);
          const av = (m.sender && m.sender.avatarUrl) || "/assets/logo_128.png";
          const stoken = (m.sender && m.sender.token) || "";
          html += `
            <div class="tpm-row ${m.isMine ? "mine" : "peer"}" data-seq="${m.seq}">
              ${selectMode && !m.recalled ? `<button type="button" class="tpm-check ${sel ? "on" : ""}" style="margin-top:8px;" data-togglesel="${m.seq}">${sel ? SVG.check : ""}</button>` : ""}
              <img class="tpm-row-av" src="${esc(av)}" alt="" data-go-author="${esc(stoken)}" title="查看创作者主页" />
              <div class="tpm-bcol">
                ${(isGrp && !m.isMine) ? `<div class="tpm-row-nick">${esc((m.sender && m.sender.nickname) || "")}</div>` : ""}
                <div class="tpm-bubble-wrap">
                  <div class="tpm-bubble ${m.recalled ? "recalled" : ""}" data-ctx-seq="${m.seq}">${renderBubbleInner(m)}</div>
                  ${!m.recalled ? `
                    <div class="tpm-hover-acts">
                      <button type="button" class="tpm-hact" data-ha="quote" data-seq="${m.seq}" title="引用回复">${SVG.quote}</button>
                      <button type="button" class="tpm-hact" data-ha="select" data-seq="${m.seq}" title="多选转发">${SVG.checks}</button>
                      ${m.canRecall ? `<button type="button" class="tpm-hact" data-ha="recall" data-seq="${m.seq}" title="撤回">${SVG.undo}</button>` : ""}
                      ${!m.isMine ? `<button type="button" class="tpm-hact danger" data-ha="report" data-seq="${m.seq}" title="举报">${SVG.flag}</button>` : ""}
                    </div>
                  ` : ""}
                </div>
              </div>
            </div>
          `;
        });
      }
      stream.innerHTML = html;

      stream.querySelectorAll("[data-go-author]").forEach((img) => {
        img.onclick = () => {
          const t = img.dataset.goAuthor;
          if (!t) return;
          if (window.ToviV2 && window.ToviV2.navigate) window.ToviV2.navigate(`#/author/${encodeURIComponent(t)}`);
          else window.location.href = `/v2#/author/${encodeURIComponent(t)}`;
        };
      });
      stream.querySelectorAll("[data-ha]").forEach((b) => {
        b.onclick = () => doActionOnMsg(b.dataset.ha, b.dataset.seq);
      });
      stream.querySelectorAll("[data-ctx-seq]").forEach((b) => {
        b.oncontextmenu = (e) => {
          const m = messages.find((x) => x.seq === Number(b.dataset.ctxSeq));
          if (m && !m.recalled) openContextMenu(e, m);
        };
      });
      stream.querySelectorAll("[data-togglesel]").forEach((b) => {
        b.onclick = () => {
          const s = Number(b.dataset.togglesel);
          if (selectedSeqs.has(s)) selectedSeqs.delete(s); else if (selectedSeqs.size < 10) selectedSeqs.add(s);
          renderSelectBannerOnly();
          renderStreamOnly(false);
        };
      });
      stream.querySelectorAll("[data-open-work]").forEach((el) => {
        el.onclick = async () => {
          const code = el.dataset.redeemCode;
          if (code) {
            const rr = await api("/api/v1/beta/redeem", { method: "POST", body: JSON.stringify({ code }) });
            toast((rr.data && rr.data.message) || (rr.ok ? "已自动兑换内测资格！" : "正在打开内测作品"));
          }
          const st = el.dataset.workStore === "rpk" ? "rpk" : "theme";
          const id = el.dataset.openWork;
          if (window.ToviV2 && window.ToviV2.navigate) window.ToviV2.navigate(`#/item/${st}/${encodeURIComponent(id)}`);
          else window.location.href = `/v2#/item/${st}/${encodeURIComponent(id)}`;
        };
      });
      stream.querySelectorAll("[data-dl-grpk]").forEach((el) => {
        el.onclick = async () => {
          const res = await fetch(el.dataset.dlGrpk, { headers: getAuthHeaders(), credentials: "same-origin" });
          if (!res.ok) { toast("下载受限或协作组已解散"); return; }
          const blob = await res.blob();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "tovi_group_app.rpk";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        };
      });

      if (nearBottom) stream.scrollTop = stream.scrollHeight;
    }

    function renderComposerExtrasOnly() {
      const slot = centerPane.querySelector("#tpm-comp-chips-slot");
      if (!slot) return;
      let html = "";
      if (quoteMsg) {
        html += `<span class="tpm-comp-chip"><span>引用 ${esc(quoteMsg.senderName)}：${renderEmojis(quoteMsg.preview, true)}</span><button type="button" id="tpm-q-clr">${SVG.close}</button></span>`;
      }
      selectedMentions.forEach((u) => {
        html += `<span class="tpm-comp-chip" style="background:var(--pm-accent-soft);color:var(--pm-accent);font-weight:700;">@${esc(u.nickname)}<button type="button" data-rm-at="${esc(u.token)}">${SVG.close}</button></span>`;
      });
      slot.innerHTML = html ? `<div class="tpm-comp-chips">${html}</div>` : "";
      const qc = slot.querySelector("#tpm-q-clr");
      if (qc) qc.onclick = () => { quoteMsg = null; renderComposerExtrasOnly(); };
      slot.querySelectorAll("[data-rm-at]").forEach((b) => {
        b.onclick = () => { selectedMentions = selectedMentions.filter((x) => x.token !== b.dataset.rmAt); renderComposerExtrasOnly(); };
      });
    }

    function renderPopoversOnly() {
      const popSlot = centerPane.querySelector("#tpm-pop-slot");
      if (!popSlot) return;
      const isGrp = activeMeta && activeMeta.kind === "group";
      if (emojiOpen) {
        const tab = EMOJI_TABS[emojiTab] || EMOJI_TABS[0];
        let cells = "";
        for (let i = tab.start; i < tab.start + tab.count && i <= 99; i++) {
          const code = `[e${String(i).padStart(2, "0")}]`;
          cells += `<button type="button" class="tpm-emo-cell" data-ins-emo="${code}" data-emo-idx="${i}"><img src="${emojiUrl(i)}" alt="${code}" loading="lazy" /></button>`;
        }
        popSlot.innerHTML = `
          <div class="tpm-emo-panel">
            <div class="tpm-emo-tabs">
              ${EMOJI_TABS.map((t, idx) => `<button type="button" class="tpm-emo-tab ${idx === emojiTab ? "active" : ""}" data-etab="${idx}">${t.label}</button>`).join("")}
            </div>
            <div class="tpm-emo-grid">${cells}</div>
          </div>
        `;
        popSlot.querySelectorAll("[data-etab]").forEach((b) => {
          b.onclick = () => { emojiTab = Number(b.dataset.etab); renderPopoversOnly(); };
        });
        popSlot.querySelectorAll("[data-ins-emo]").forEach((b) => {
          b.onclick = () => {
            const ed = centerPane.querySelector("#tpm-rich-editor");
            if (!ed || !activeMeta.canSend) return;
            const img = document.createElement("img");
            img.className = "tpm-emo-img";
            img.src = emojiUrl(Number(b.dataset.emoIdx));
            img.dataset.code = b.dataset.insEmo;
            img.alt = b.dataset.insEmo;
            insertNodeAtCaret(ed, img);
            syncCounter();
          };
        });
        return;
      }
      if (atOpen && isGrp) {
        const mems = (activeMeta.members || []);
        popSlot.innerHTML = `
          <div class="tpm-at-pop">
            <div style="font-size:11px;font-weight:700;color:var(--pm-ink3);padding:4px 8px;">选择要 @提及 的协作成员</div>
            ${mems.map((m, idx) => `
              <button type="button" class="tpm-at-item ${idx === atFocusIdx ? "focused" : ""}" data-pick-at="${esc(m.token)}" data-pick-atn="${esc(m.nickname)}">
                <img class="tpm-av" style="width:24px;height:24px;" src="${esc(m.avatarUrl || "/assets/logo_128.png")}" alt="" />
                <span>${esc(m.nickname)}</span>
              </button>
            `).join("")}
          </div>
        `;
        popSlot.querySelectorAll("[data-pick-at]").forEach((b) => {
          b.onclick = () => pickAtMember(b.dataset.pickAt, b.dataset.pickAtn);
        });
        return;
      }
      popSlot.innerHTML = "";
    }

    function pickAtMember(tok, nick) {
      if (!selectedMentions.some((x) => x.token === tok)) {
        selectedMentions.push({ token: tok, nickname: nick });
      }
      atOpen = false;
      renderPopoversOnly();
      renderComposerExtrasOnly();
      const ed = centerPane.querySelector("#tpm-rich-editor");
      if (ed) ed.focus();
    }

    function syncCounter() {
      const ed = centerPane.querySelector("#tpm-rich-editor");
      const cnt = centerPane.querySelector("#tpm-char-cnt");
      if (!ed || !cnt) return;
      const n = visibleLen(serializeEditor(ed));
      cnt.textContent = `${n}/80`;
      cnt.classList.toggle("over", n > 80);
    }

    function renderDetailDrawer() {
      if (!detailOpen || !activeMeta) {
        drawerPane.style.display = "none";
        drawerPane.innerHTML = "";
        return;
      }
      drawerPane.style.display = "flex";
      const isGrp = activeMeta.kind === "group";
      const isOwn = Boolean(activeMeta.isOwner);
      drawerPane.innerHTML = `
        <div class="tpm-head" style="padding:0 14px;">
          <strong style="font-size:14.5px;">${isGrp ? "协作组详情与治理" : "私信详情与隐私"}</strong>
          <button type="button" class="tpm-btn icon-only" id="tpm-drw-close">${SVG.close}</button>
        </div>
        <div class="tpm-drawer-body">
          ${isGrp ? `
            <div class="tpm-sec">
              <div style="display:flex;align-items:center;gap:12px;">
                <img class="tpm-av" style="width:52px;height:52px;" src="${esc(activeMeta.avatarUrl)}" alt="" />
                <div style="flex:1;min-width:0;">
                  <div style="font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(activeMeta.title)}</div>
                  <div style="font-size:11.5px;color:var(--pm-ink3);margin-top:2px;">成员 ${activeMeta.memberCount}/${activeMeta.maxMembers} · 严格全量 AI 审查</div>
                </div>
              </div>
              ${isOwn ? `
                <button type="button" class="tpm-btn" id="tpm-det-avbtn" style="width:100%;">${SVG.upload}<span>更换协作组头像（视觉 AI 审核）</span></button>
                <div style="display:flex;gap:6px;">
                  <input id="tpm-det-gname" class="tpm-input" maxlength="24" value="${esc(activeMeta.title)}" placeholder="协作组名称" />
                  <button type="button" class="tpm-btn primary" id="tpm-det-save-name" style="flex-shrink:0;">改名</button>
                </div>
                <div style="display:flex;gap:6px;">
                  <input id="tpm-det-gann" class="tpm-input" maxlength="120" value="${esc(activeMeta.announcement || "")}" placeholder="协作组公告" />
                  <button type="button" class="tpm-btn" id="tpm-det-save-ann" style="flex-shrink:0;">发布</button>
                </div>
              ` : (activeMeta.announcement ? `<div style="font-size:12.5px;color:var(--pm-ink2);line-height:1.55;"><b>组公告：</b>${esc(activeMeta.announcement)}</div>` : "")}
            </div>
            <div class="tpm-sec">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="tpm-sec-h">协作成员（${activeMeta.memberCount}/${activeMeta.maxMembers}）</span>
                ${(isOwn && activeMeta.memberCount < activeMeta.maxMembers) ? `<button type="button" class="tpm-btn primary" id="tpm-det-invbtn" style="height:28px;font-size:11.5px;">${SVG.plus}<span>邀请互关</span></button>` : ""}
              </div>
              ${(activeMeta.members || []).map((m) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <img class="tpm-av" style="width:30px;height:30px;" src="${esc(m.avatarUrl || "/assets/logo_128.png")}" alt="" />
                    <span style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m.nickname)}</span>
                    ${m.role === "owner" ? `<span class="tpm-kind-pill">组长</span>` : ""}
                  </div>
                  ${(isOwn && m.role !== "owner") ? `<button type="button" class="tpm-btn danger" style="height:26px;padding:0 8px;font-size:11px;" data-kick="${esc(m.token)}">移出</button>` : ""}
                </div>
              `).join("")}
            </div>
            <div class="tpm-sec">
              <span class="tpm-sec-h">${isOwn ? "组长工具箱" : "协作组操作"}</span>
              ${isOwn ? `
                <button type="button" class="tpm-btn" id="tpm-det-up-rpk" style="width:100%;">${SVG.upload}<span>上传严格审核专属 RPK</span></button>
                <button type="button" class="tpm-btn" id="tpm-det-sh-beta" style="width:100%;">${SVG.key}<span>一键发内测作品 + 分享码</span></button>
                <button type="button" class="tpm-btn" id="tpm-det-clr-grp" style="width:100%;">清空全组私信记录</button>
                <button type="button" class="tpm-btn danger" id="tpm-det-dissolve" style="width:100%;">解散协作组（吊销专属 RPK）</button>
              ` : `
                <button type="button" class="tpm-btn" id="tpm-det-clr-me" style="width:100%;">清空本人侧记录</button>
                <button type="button" class="tpm-btn danger" id="tpm-det-leave" style="width:100%;">退出协作组</button>
              `}
            </div>
          ` : `
            <div class="tpm-sec">
              <div style="display:flex;align-items:center;gap:12px;">
                <img class="tpm-av" style="width:52px;height:52px;" src="${esc((activeMeta.peer && activeMeta.peer.avatarUrl) || "/assets/logo_128.png")}" alt="" />
                <div style="min-width:0;flex:1;">
                  <div style="font-size:15px;font-weight:800;">${esc((activeMeta.peer && activeMeta.peer.nickname) || "")}</div>
                  <div style="font-size:11.5px;color:var(--pm-ink3);margin-top:2px;">${activeMeta.relation && activeMeta.relation.isMutual ? "已互相关注（30条/分钟）" : "未互关（1+1防骚扰）"}</div>
                </div>
              </div>
              <button type="button" class="tpm-btn" id="tpm-det-goprof" style="width:100%;">访问对方创作者主页</button>
            </div>
            <div class="tpm-sec">
              <span class="tpm-sec-h">留存上限 ${(activeMeta.prefs && activeMeta.prefs.maxKeep) || 200} 条（可在设置调整）</span>
              <button type="button" class="tpm-btn" id="tpm-det-sh-beta" style="width:100%;">${SVG.key}<span>一键发内测作品 + 分享码</span></button>
              <button type="button" class="tpm-btn" id="tpm-det-clr-me" style="width:100%;">清空本人私信记录</button>
              <button type="button" class="tpm-btn danger" id="tpm-det-blk" style="width:100%;">${SVG.shieldBan}<span>拉入黑名单并取消关注</span></button>
            </div>
          `}
        </div>
      `;

      drawerPane.querySelector("#tpm-drw-close").onclick = () => { detailOpen = false; renderDetailDrawer(); };
      const goProf = drawerPane.querySelector("#tpm-det-goprof");
      if (goProf && activeMeta.peer) goProf.onclick = () => {
        const t = activeMeta.peer.token;
        if (window.ToviV2 && window.ToviV2.navigate) window.ToviV2.navigate(`#/author/${encodeURIComponent(t)}`);
        else window.location.href = `/v2#/author/${encodeURIComponent(t)}`;
      };
      const avBtn = drawerPane.querySelector("#tpm-det-avbtn");
      if (avBtn) avBtn.onclick = () => {
        const fi = document.createElement("input");
        fi.type = "file"; fi.accept = "image/*";
        fi.onchange = async () => {
          if (!fi.files || !fi.files[0]) return;
          const fd = new FormData(); fd.append("avatar", fi.files[0]);
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/avatar`, { method: "POST", body: fd });
          toast((r.data && r.data.message) || (r.ok ? "协作组头像已更新" : "审核未通过"));
          if (r.ok) { activeMeta.avatarUrl = r.data.avatarUrl; renderDetailDrawer(); loadThreads(false); }
        };
        fi.click();
      };
      const dName = drawerPane.querySelector("#tpm-det-save-name");
      if (dName) dName.onclick = async () => {
        const val = drawerPane.querySelector("#tpm-det-gname").value.trim();
        const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/update`, { method: "POST", body: JSON.stringify({ title: val }) });
        toast((r.data && r.data.message) || (r.ok ? "已改名" : "失败"));
        if (r.ok) { activeMeta.title = val; renderCenterRoom(); loadThreads(false); }
      };
      const dAnn = drawerPane.querySelector("#tpm-det-save-ann");
      if (dAnn) dAnn.onclick = async () => {
        const val = drawerPane.querySelector("#tpm-det-gann").value.trim();
        const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/update`, { method: "POST", body: JSON.stringify({ announcement: val }) });
        toast((r.data && r.data.message) || (r.ok ? "已发布公告" : "失败"));
        if (r.ok) { activeMeta.announcement = val; renderDetailDrawer(); }
      };
      const dInv = drawerPane.querySelector("#tpm-det-invbtn");
      if (dInv) dInv.onclick = () => {
        openModal(`
          <div style="display:flex;justify-content:space-between;align-items:center;"><strong>邀请互关好友加入协作组</strong><button type="button" class="tpm-btn icon-only" data-close>${SVG.close}</button></div>
          <div id="tpm-inv-muts" style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">加载中...</div>
        `, async (b, close) => {
          b.querySelector("[data-close]").onclick = close;
          const mr = await api("/api/v1/pm/share-candidates?kind=mutual");
          const curSet = new Set((activeMeta.members || []).map((x) => x.token));
          const avail = ((mr.ok && mr.data.items) || []).filter((u) => !curSet.has(u.token));
          const el = b.querySelector("#tpm-inv-muts");
          el.innerHTML = avail.length ? avail.map((u) => `<button type="button" class="tpm-opt-btn" data-invu="${esc(u.token)}"><span>${esc(u.nickname)}</span><span style="font-size:11.5px;color:var(--pm-accent);margin-left:auto;">发送邀请</span></button>`).join("") : `<div style="padding:18px;text-align:center;color:var(--pm-ink3);font-size:13px;">暂无可邀请的互关好友</div>`;
          el.querySelectorAll("[data-invu]").forEach((btn) => {
            btn.onclick = async () => {
              const ir = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/invite`, { method: "POST", body: JSON.stringify({ targetToken: btn.dataset.invu }) });
              toast((ir.data && ir.data.message) || (ir.ok ? "已发出邀请" : "邀请失败"));
              if (ir.ok) close();
            };
          });
        });
      };
      drawerPane.querySelectorAll("[data-kick]").forEach((b) => {
        b.onclick = async () => {
          if (!(await openConfirmDialog({ title: "移出协作成员", desc: "确认将该成员移出当前协作组？", confirmText: "确认移出", danger: true }))) return;
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/kick`, { method: "POST", body: JSON.stringify({ targetToken: b.dataset.kick }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) await loadRoom(activeTid);
        };
      });
      const dUpRpk = drawerPane.querySelector("#tpm-det-up-rpk");
      if (dUpRpk) dUpRpk.onclick = openGroupRpkUploadModal;
      const dShBeta = drawerPane.querySelector("#tpm-det-sh-beta");
      if (dShBeta) dShBeta.onclick = () => openShareModal("beta");
      const dClrGrp = drawerPane.querySelector("#tpm-det-clr-grp");
      if (dClrGrp) dClrGrp.onclick = async () => {
        if (!(await openConfirmDialog({ title: "清空全组记录", desc: "清空后全体成员均不再显示此前私信（合规审计密文仍按法规独立留存）。", confirmText: "确认清空", danger: true }))) return;
        const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/clear`, { method: "POST", body: JSON.stringify({ groupWide: true }) });
        toast((r.data && r.data.message) || "");
        if (r.ok) { messages = []; renderStreamOnly(false); }
      };
      const dClrMe = drawerPane.querySelector("#tpm-det-clr-me");
      if (dClrMe) dClrMe.onclick = async () => {
        if (!(await openConfirmDialog({ title: "清空本人私信记录", desc: "仅清空您自己侧的私信展示，不影响对方。", confirmText: "确认清空" }))) return;
        const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/clear`, { method: "POST", body: JSON.stringify({ groupWide: false }) });
        toast((r.data && r.data.message) || "");
        if (r.ok) { messages = []; renderStreamOnly(false); }
      };
      const dDis = drawerPane.querySelector("#tpm-det-dissolve");
      if (dDis) dDis.onclick = async () => {
        if (!(await openConfirmDialog({ title: "解散协作组", desc: "解散后不可恢复，组内专属严格审核 RPK 下载权限也将同步吊销。", confirmText: "确认解散", danger: true }))) return;
        const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/dissolve`, { method: "POST" });
        toast((r.data && r.data.message) || "");
        if (r.ok) { activeTid = ""; activeMeta = null; detailOpen = false; renderDetailDrawer(); await loadThreads(true); }
      };
      const dLv = drawerPane.querySelector("#tpm-det-leave");
      if (dLv) dLv.onclick = async () => {
        if (!(await openConfirmDialog({ title: "退出协作组", desc: "退出后将无法再接收组内私信与专属 RPK。", confirmText: "确认退出", danger: true }))) return;
        const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/leave`, { method: "POST" });
        toast((r.data && r.data.message) || "");
        if (r.ok) { activeTid = ""; activeMeta = null; detailOpen = false; renderDetailDrawer(); await loadThreads(true); }
      };
      const dBlk = drawerPane.querySelector("#tpm-det-blk");
      if (dBlk && activeMeta.peer) dBlk.onclick = async () => {
        if (!(await openConfirmDialog({ title: "拉入黑名单并取消关注", desc: "拉黑后将原子解除双方关注并彻底屏蔽所有私信。", confirmText: "确认拉黑", danger: true }))) return;
        const r = await api(`/api/v1/authors/${encodeURIComponent(activeMeta.peer.token)}/block`, { method: "POST" });
        toast((r.data && r.data.message) || "");
        if (r.ok) { activeTid = ""; activeMeta = null; detailOpen = false; renderDetailDrawer(); await loadThreads(true); }
      };
    }

    function renderCenterRoom() {
      if (!activeMeta) {
        shellEl.classList.remove("mobile-room");
        centerPane.innerHTML = `
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--pm-ink3);gap:10px;padding:32px;text-align:center;">
            <div style="width:56px;height:56px;border-radius:18px;background:var(--pm-accent-soft);color:var(--pm-accent);display:flex;align-items:center;justify-content:center;">${SVG.pm}</div>
            <div style="font-size:16px;font-weight:800;color:var(--pm-ink);">选择左侧私信或协作组开始沟通</div>
            <div style="font-size:12.5px;max-width:340px;line-height:1.6;">全量 AES-256-GCM 密文落盘 · 先审后发 · 严禁站外引流<br/>也可在顶部搜索栏搜索任意创作者直接发起私信</div>
          </div>
        `;
        renderDetailDrawer();
        return;
      }
      shellEl.classList.add("mobile-room");
      const isGrp = activeMeta.kind === "group";
      centerPane.innerHTML = `
        <div class="tpm-head">
          <div class="tpm-head-left">
            <button type="button" class="tpm-btn" id="tpm-btn-exit">${SVG.back}<span>返回</span></button>
          </div>
          <div class="tpm-head-mid">
            <div class="tpm-head-name">${esc(activeMeta.title)}</div>
            <div class="tpm-head-sub">
              ${SVG.lock}
              <span>${isGrp ? `开发者协作组 · ${activeMeta.memberCount}/${activeMeta.maxMembers} 人 · 强制 AI 严审` : (activeMeta.relation && activeMeta.relation.isMutual ? "互相关注 · 端云加密私信" : "未互关 · 1+1 防骚扰")}</span>
            </div>
          </div>
          <div class="tpm-head-right">
            <button type="button" class="tpm-btn ${detailOpen ? "primary" : ""}" id="tpm-btn-detail">${SVG.more}<span>详情</span></button>
          </div>
        </div>
        ${activeMeta.limitHint ? `<div class="tpm-banner"><span>${esc(activeMeta.limitHint)}</span><span style="display:inline-flex;align-items:center;gap:4px;">${SVG.lock}密文落盘</span></div>` : ""}
        <div id="tpm-sel-slot"></div>
        <div class="tpm-stream" id="tpm-stream-el"></div>
        <div class="tpm-composer">
          <div id="tpm-pop-slot"></div>
          <div id="tpm-comp-chips-slot"></div>
          <div class="tpm-comp-bar">
            <button type="button" class="tpm-tool-ic" id="tpm-t-emo" title="官方高清表情">${SVG.smile}<span>表情</span></button>
            ${isGrp ? `<button type="button" class="tpm-tool-ic" id="tpm-t-at" title="@提及成员">${SVG.at}<span>提及</span></button>` : ""}
            <button type="button" class="tpm-tool-ic" id="tpm-t-work" title="分享正式作品">${SVG.cube}<span>分享作品</span></button>
            <button type="button" class="tpm-tool-ic" id="tpm-t-beta" title="一键带分享码发内测作品">${SVG.key}<span>内测码</span></button>
            ${(isGrp && activeMeta.isOwner) ? `<button type="button" class="tpm-tool-ic" id="tpm-t-rpk" title="组长上传严审RPK">${SVG.upload}<span>严审 RPK</span></button>` : ""}
          </div>
          <div class="tpm-editor" id="tpm-rich-editor" contenteditable="${activeMeta.canSend ? "true" : "false"}" data-placeholder="${activeMeta.canSend ? "输入私信内容（Enter 发送，Shift+Enter 换行，支持官方高清表情，限 80 字）..." : "当前状态暂不可发送"}"></div>
          <div class="tpm-comp-foot">
            <span class="tpm-comp-hint">${SVG.shieldOk}<span>先审后发 · 严禁微信/QQ/外链引流</span></span>
            <div class="tpm-comp-right">
              <span class="tpm-cnt" id="tpm-char-cnt">0/80</span>
              <button type="button" class="tpm-btn primary" id="tpm-send-btn" ${activeMeta.canSend ? "" : "disabled"}>${SVG.send}<span>发送</span></button>
            </div>
          </div>
        </div>
      `;

      centerPane.querySelector("#tpm-btn-exit").onclick = () => {
        if (window.innerWidth <= 780) { shellEl.classList.remove("mobile-room"); }
        else if (opts.onExit) opts.onExit();
        else { activeTid = ""; activeMeta = null; detailOpen = false; renderCenterRoom(); renderSidebarListOnly(); }
      };
      centerPane.querySelector("#tpm-btn-detail").onclick = () => {
        detailOpen = !detailOpen;
        centerPane.querySelector("#tpm-btn-detail").classList.toggle("primary", detailOpen);
        renderDetailDrawer();
      };

      const ed = centerPane.querySelector("#tpm-rich-editor");
      ed.oninput = () => {
        syncCounter();
        // Auto-open @mention picker when typing @ in collaboration group!
        if (isGrp) {
          const raw = serializeEditor(ed);
          if (raw.endsWith("@") && !atOpen) {
            atOpen = true; emojiOpen = false; atFocusIdx = 0;
            renderPopoversOnly();
          }
        }
      };
      // Strip pasted HTML into clean plain text
      ed.onpaste = (e) => {
        e.preventDefault();
        const plain = (e.clipboardData && e.clipboardData.getData("text/plain")) || "";
        document.execCommand("insertText", false, plain);
      };

      const doSend = async () => {
        if (!activeMeta || !activeMeta.canSend) return;
        const txt = serializeEditor(ed);
        if (!txt) return;
        if (visibleLen(txt) > 80) { toast("单条私信正文不能超过 80 字"); return; }
        const btn = centerPane.querySelector("#tpm-send-btn");
        btn.disabled = true;
        const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages`, {
          method: "POST",
          body: JSON.stringify({
            msgType: "text",
            text: txt,
            quoteSeq: quoteMsg ? quoteMsg.seq : 0,
            mentions: selectedMentions.map((x) => x.token),
          }),
        });
        btn.disabled = false;
        if (r.ok) {
          ed.innerHTML = "";
          quoteMsg = null; selectedMentions = []; emojiOpen = false; atOpen = false;
          renderPopoversOnly();
          renderComposerExtrasOnly();
          syncCounter();
          messages.push(r.data.message);
          if (activeMeta.kind === "dm" && activeMeta.relation && !activeMeta.relation.isMutual) {
            activeMeta.canSend = false;
            activeMeta.limitHint = "已用完未互关 1 条私信额度，互相关注后解锁 30 条/分钟";
            renderCenterRoom();
          } else {
            renderStreamOnly(true);
            ed.focus();
          }
        } else {
          toast((r.data && r.data.error) || "发送未通过");
        }
      };

      ed.onkeydown = (e) => {
        if (atOpen && isGrp) {
          const mems = activeMeta.members || [];
          if (e.key === "ArrowDown") { e.preventDefault(); atFocusIdx = (atFocusIdx + 1) % Math.max(1, mems.length); renderPopoversOnly(); return; }
          if (e.key === "ArrowUp") { e.preventDefault(); atFocusIdx = (atFocusIdx - 1 + mems.length) % Math.max(1, mems.length); renderPopoversOnly(); return; }
          if (e.key === "Enter" && mems[atFocusIdx]) { e.preventDefault(); pickAtMember(mems[atFocusIdx].token, mems[atFocusIdx].nickname); return; }
          if (e.key === "Escape") { e.preventDefault(); atOpen = false; renderPopoversOnly(); return; }
        }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          doSend();
        }
      };
      centerPane.querySelector("#tpm-send-btn").onclick = doSend;
      centerPane.querySelector("#tpm-t-emo").onclick = () => {
        emojiOpen = !emojiOpen; atOpen = false;
        centerPane.querySelector("#tpm-t-emo").classList.toggle("active", emojiOpen);
        renderPopoversOnly();
      };
      const tAt = centerPane.querySelector("#tpm-t-at");
      if (tAt) tAt.onclick = () => { atOpen = !atOpen; emojiOpen = false; atFocusIdx = 0; renderPopoversOnly(); };
      centerPane.querySelector("#tpm-t-work").onclick = () => openShareModal("work");
      centerPane.querySelector("#tpm-t-beta").onclick = () => openShareModal("beta");
      const tRpk = centerPane.querySelector("#tpm-t-rpk");
      if (tRpk) tRpk.onclick = openGroupRpkUploadModal;

      renderSelectBannerOnly();
      renderComposerExtrasOnly();
      renderStreamOnly(true);
      renderDetailDrawer();
    }

    async function loadThreads(autoSelect) {
      const r = await api("/api/v1/pm/threads");
      if (!r.ok) {
        container.innerHTML = `<div class="tpm-sec" style="max-width:480px;margin:48px auto;text-align:center;padding:36px 24px;">
          <div style="font-size:17px;font-weight:800;">登录并绑定手表后使用私信与协作组</div>
          <div style="font-size:13px;color:var(--pm-ink3);">全量 AES-256-GCM 密文落盘 · 与手表端实时互通</div>
          <div><a href="#/login" class="tpm-btn primary" style="text-decoration:none;">立即登录</a></div>
        </div>`;
        return;
      }
      threads = r.data.threads || [];
      invites = r.data.invites || [];
      canCreateGroup = Boolean(r.data.canCreateGroup);
      const totU = threads.reduce((a, t) => a + Number(t.unreadCount || 0), 0) + invites.length;
      updateGlobalPmBadges(totU);
      if (autoSelect && !activeTid && threads.length && window.innerWidth > 780) {
        activeTid = threads[0].threadId;
      }
      renderSidebarListOnly();
      if (activeTid) await loadRoom(activeTid);
      else renderCenterRoom();
    }

    async function loadRoom(tid) {
      activeTid = tid;
      detailOpen = false;
      quoteMsg = null;
      selectedMentions = [];
      selectMode = false;
      selectedSeqs.clear();
      emojiOpen = false;
      atOpen = false;
      renderSidebarListOnly();
      const r = await api(`/api/v1/pm/threads/${encodeURIComponent(tid)}/messages?afterSeq=0`);
      if (!r.ok) {
        toast((r.data && r.data.error) || "无法进入该会话");
        activeMeta = null;
        messages = [];
        renderCenterRoom();
        return;
      }
      activeMeta = r.data.meta;
      messages = r.data.messages || [];
      // Zero local unread badge for opened thread immediately
      const thObj = threads.find((t) => t.threadId === tid);
      if (thObj) { thObj.unreadCount = 0; thObj.mentionUnread = 0; }
      const totU = threads.reduce((a, t) => a + Number(t.unreadCount || 0), 0) + invites.length;
      updateGlobalPmBadges(totU);
      renderSidebarListOnly();
      renderCenterRoom();
    }

    initSidebarChrome();
    loadThreads(true).then(() => startPoll());
    return { destroy };
  }

  // Settings Card (100% Custom Spring Switches, ZERO native checkboxes!)
  async function mountSettingsCard(container) {
    if (!container) return;
    const [pr, br] = await Promise.all([api("/api/v1/pm/prefs"), api("/api/v1/blacklist")]);
    if (!pr.ok) return;
    const prefs = pr.data.prefs || { maxKeep: 200, allowStrangerOne: true, nightDnd: true };
    const blocks = (br.ok && br.data.items) || [];
    container.innerHTML = `
      <div class="tpm-sec" style="background:var(--pm-surf);">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <strong style="font-size:15px;">私信与协作组隐私设置</strong>
          <a href="${window.ToviV2 ? "#/legal/pm_protocol" : "/v2#/legal/pm_protocol"}" style="font-size:12px;color:var(--pm-accent);font-weight:700;text-decoration:none;">《私信与协作组合规协议》→</a>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:13px;">
          <span>单会话保留私信上限（默认 200 条）</span>
          <div style="display:flex;gap:6px;">
            ${[50, 100, 200, 500].map((n) => `<button type="button" class="tpm-btn ${prefs.maxKeep === n ? "primary" : ""}" style="height:30px;padding:0 10px;" data-pm-keep="${n}">${n} 条</button>`).join("")}
          </div>
        </div>
        <div class="tpm-switch-row" id="tpm-sw-stranger-row">
          <span style="font-size:13px;">允许未互关用户发送 1 条打招呼私信</span>
          <button type="button" role="switch" aria-checked="${prefs.allowStrangerOne ? "true" : "false"}" class="tpm-switch ${prefs.allowStrangerOne ? "on" : ""}" id="tpm-sw-stranger"></button>
        </div>
        <div class="tpm-switch-row" id="tpm-sw-dnd-row">
          <span style="font-size:13px;">未成年人夜间防打扰（22:00–07:00 静默）</span>
          <button type="button" role="switch" aria-checked="${prefs.nightDnd ? "true" : "false"}" class="tpm-switch ${prefs.nightDnd ? "on" : ""}" id="tpm-sw-dnd"></button>
        </div>
        <div style="margin-top:4px;padding-top:10px;border-top:1px solid var(--pm-border);">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:6px;">黑名单管理（${blocks.length} 人）</div>
          ${blocks.length ? blocks.map((u) => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;font-size:13px;">
              <span>${esc(u.nickname)} <span style="font-size:11px;color:var(--pm-ink3);">(${esc(u.token)})</span></span>
              <button type="button" class="tpm-btn" style="height:28px;font-size:12px;" data-unblk="${esc(u.token)}">移出黑名单</button>
            </div>
          `).join("") : `<div style="font-size:12px;color:var(--pm-ink3);">当前黑名单为空</div>`}
        </div>
      </div>
    `;
    const saveP = async (patch) => {
      const r = await api("/api/v1/pm/prefs", { method: "POST", body: JSON.stringify(patch) });
      if (r.ok) { toast("私信设置已保存"); mountSettingsCard(container); }
    };
    container.querySelectorAll("[data-pm-keep]").forEach((b) => { b.onclick = () => saveP({ maxKeep: Number(b.dataset.pmKeep) }); });
    container.querySelector("#tpm-sw-stranger-row").onclick = () => saveP({ allowStrangerOne: !prefs.allowStrangerOne });
    container.querySelector("#tpm-sw-dnd-row").onclick = () => saveP({ nightDnd: !prefs.nightDnd });
    container.querySelectorAll("[data-unblk]").forEach((b) => {
      b.onclick = async () => {
        const r = await api(`/api/v1/blacklist/${encodeURIComponent(b.dataset.unblk)}`, { method: "DELETE" });
        if (r.ok) { toast("已移出黑名单"); mountSettingsCard(container); }
      };
    });
  }

  window.ToviPM = {
    SVG,
    renderEmojis,
    openModal,
    openConfirmDialog,
    openPromptDialog,
    openFollowActionModal,
    openDmWithUser,
    mountWorkspace,
    mountSettingsCard,
    syncGlobalUnreadBadge,
    updateGlobalPmBadges,
  };
})();
