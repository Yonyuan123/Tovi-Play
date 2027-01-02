/* ==========================================================================
   Tovi Play · Shared MD3 Private Messages (私信) & Collaboration Groups (协作组)
   Powers BOTH Web V2 and Classic V1 with 100% parity & strict zero-"聊天" wording
   ========================================================================== */
(function () {
  "use strict";

  const EMOJI_LIST = [
    "😀","😄","😁","😂","🤣","😊","😇","😉","😍","🥰","😘","😋","😜","🤪","😎","🤩","🥳","😏","🤔","🤨",
    "😐","🙄","😌","😴","😷","🤒","🤯","😳","🥺","😢","😭","😱","😡","🤬","😈","👻","💀","💩","👍","👎",
    "👏","🙏","💪","👌","✌️","🤝","❤️","💔","🔥","✨","💯","🎉","🏆","🎮","🎵","⌚","🥹","🤗","🫣","🫡",
    "🫠","🤫","🤭","🤤","🥵","🥶","🥱","😤","🤡","🤖","👾","👋","🙌","🫶","🤞","🤙","👀","👑","💎","🐱"
  ];

  const SVG = {
    userMinus: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`,
    shieldBan: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
    back: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    more: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`,
    mutual: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    pm: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
    plus: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    lock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function renderEmojis(txt) {
    const safe = esc(txt || "");
    return safe.replace(/\[e(\d{2})\]/g, (m, num) => {
      const idx = parseInt(num, 10);
      return (idx >= 0 && idx < EMOJI_LIST.length) ? EMOJI_LIST[idx] : m;
    });
  }

  function visibleLen(txt) {
    return String(txt || "").replace(/\[e(?:[0-8]\d|9[0-7])\]/g, "").trim().length;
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
    else alert(String(msg || ""));
  }

  async function api(url, opts) {
    const o = Object.assign({ credentials: "same-origin" }, opts || {});
    const isForm = (o.body instanceof FormData);
    o.headers = getAuthHeaders(Object.assign(isForm ? {} : { "Content-Type": "application/json" }, o.headers || {}));
    const r = await fetch(url, o);
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok && data.ok !== false, status: r.status, data };
  }

  function openModal(html, onBind) {
    const mask = document.createElement("div");
    mask.className = "tpm-modal-mask";
    mask.innerHTML = `<div class="tpm-modal">${html}</div>`;
    const close = () => { if (mask.parentNode) mask.parentNode.removeChild(mask); };
    mask.addEventListener("click", (e) => { if (e.target === mask) close(); });
    document.body.appendChild(mask);
    if (onBind) onBind(mask.querySelector(".tpm-modal"), close);
    return close;
  }

  // 1. Dual-SVG Follow Action Modal (取消关注 + 拉入黑名单并取消关注)
  function openFollowActionModal({ targetToken, nickname, isMutual, onChanged }) {
    openModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-size:16px;font-weight:800;">${isMutual ? "互相关注管理" : "关注关系管理"}</div>
          <div style="font-size:12.5px;color:var(--pm-ink3);margin-top:2px;">对象：${esc(nickname || targetToken)}</div>
        </div>
        <button type="button" class="tpm-hbtn" data-close>关闭</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:9px;margin-top:4px;">
        <button type="button" class="tpm-opt-btn" id="tpm-opt-unfollow">
          <span style="display:inline-flex;color:var(--pm-ink);">${SVG.userMinus}</span>
          <div>
            <div>取消关注</div>
            <div style="font-size:11.5px;font-weight:500;color:var(--pm-ink3);">取消后未互关状态下私信将恢复 1+1 防骚扰限制</div>
          </div>
        </button>
        <button type="button" class="tpm-opt-btn danger" id="tpm-opt-block">
          <span style="display:inline-flex;">${SVG.shieldBan}</span>
          <div>
            <div>拉入黑名单并取消关注</div>
            <div style="font-size:11.5px;font-weight:500;opacity:.85;">解除双方关注并彻底禁止彼此私信与邀请，可在设置移出</div>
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
        if (!confirm(`确认将「${nickname || targetToken}」拉入黑名单并取消关注？`)) return;
        const r = await api(`/api/v1/authors/${encodeURIComponent(targetToken)}/block`, { method: "POST" });
        if (r.ok) {
          toast("已拉入黑名单并取消关注");
          close();
          if (onChanged) onChanged({ isFollowing: false, isMutual: false, isBlockedByMe: true, followersCount: r.data.followersCount });
        } else toast((r.data && r.data.error) || "操作失败");
      };
    });
  }

  async function openDmWithUser(targetToken, onOpened) {
    const r = await api("/api/v1/pm/dm/open", { method: "POST", body: JSON.stringify({ targetToken }) });
    if (!r.ok) {
      toast((r.data && r.data.error) || "无法发起私信");
      return;
    }
    const tid = r.data.threadId;
    if (onOpened) { onOpened(tid); return; }
    if (window.ToviV2 && window.ToviV2.navigate) {
      window.ToviV2.navigate(`#/messages?tab=pm&tid=${encodeURIComponent(tid)}`);
    } else {
      window.__toviPendingPmTid = tid;
      const navMsg = document.querySelector('[value="messages"], [data-go-view="messages"]');
      if (navMsg) navMsg.click();
    }
  }

  // 2. Full Master-Grade MD3 Workspace (私信与协作组)
  function mountWorkspace(container, opts) {
    opts = opts || {};
    let activeTid = opts.initialTid || window.__toviPendingPmTid || "";
    window.__toviPendingPmTid = "";
    let threads = [];
    let invites = [];
    let canCreateGroup = false;
    let activeMeta = null;
    let messages = [];
    let detailOpen = false;
    let quoteMsg = null;
    let selectedMentions = [];
    let selectMode = false;
    let selectedSeqs = new Set();
    let emojiOpen = false;
    let atOpen = false;
    let pollTimer = null;
    let destroyed = false;

    container.innerHTML = `<div class="tpm-shell" id="tpm-shell-root"><div style="padding:36px;text-align:center;color:var(--pm-ink3);grid-column:1/-1;">正在加密载入私信与协作组...</div></div>`;

    function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
    function startPoll() {
      stopPoll();
      pollTimer = setInterval(async () => {
        if (destroyed || document.hidden || !document.body.contains(container)) {
          if (!document.body.contains(container)) { destroyed = true; stopPoll(); }
          return;
        }
        if (activeTid && !detailOpen) {
          const lastSeq = messages.length ? messages[messages.length - 1].seq : 0;
          const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages?afterSeq=${lastSeq}`);
          if (r.ok && r.data) {
            activeMeta = r.data.meta || activeMeta;
            const inc = r.data.messages || [];
            if (inc.length) {
              const map = new Map(messages.map((m) => [m.seq, m]));
              inc.forEach((m) => map.set(m.seq, m));
              messages = Array.from(map.values()).sort((a, b) => a.seq - b.seq);
              renderMain();
            }
          }
        }
      }, 3500);
    }

    async function loadThreads(autoSelect) {
      const r = await api("/api/v1/pm/threads");
      if (!r.ok) {
        container.innerHTML = `<div style="padding:28px;text-align:center;color:var(--pm-ink3);">请先登录并绑定手表账号后使用私信与协作组功能</div>`;
        return;
      }
      threads = r.data.threads || [];
      invites = r.data.invites || [];
      canCreateGroup = Boolean(r.data.canCreateGroup);
      if (autoSelect && !activeTid && threads.length) activeTid = threads[0].threadId;
      renderShell();
      if (activeTid) await loadRoom(activeTid);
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
      const r = await api(`/api/v1/pm/threads/${encodeURIComponent(tid)}/messages?afterSeq=0`);
      if (!r.ok) {
        toast((r.data && r.data.error) || "无法进入该会话");
        activeMeta = null;
        messages = [];
        renderShell();
        return;
      }
      activeMeta = r.data.meta;
      messages = r.data.messages || [];
      renderShell();
      const stream = container.querySelector(".tpm-stream");
      if (stream) stream.scrollTop = stream.scrollHeight;
    }

    function openCreateGroupModal() {
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16px;">新建 5 人开发者协作组（内测）</strong>
          <button type="button" class="tpm-hbtn" data-close>取消</button>
        </div>
        <div style="font-size:12px;color:var(--pm-ink3);">仅绿色认证开发者及以上可建；每组上限 5 人，强制全量 AI 严格审查。</div>
        <input id="tpm-cg-title" class="tpm-input" maxlength="24" placeholder="协作组名称（2-24字）" />
        <input id="tpm-cg-ann" class="tpm-input" maxlength="120" placeholder="初始组公告（选填）" />
        <div style="font-size:12.5px;font-weight:700;">勾选要邀请的互关好友（最多 4 人，需对方同意入组）：</div>
        <div id="tpm-cg-muts" style="max-height:160px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">加载互关好友...</div>
        <button type="button" class="tpm-send" id="tpm-cg-go" style="width:100%;">立即创建协作组</button>
      `, async (box, close) => {
        box.querySelector("[data-close]").onclick = close;
        const mutBox = box.querySelector("#tpm-cg-muts");
        const mr = await api("/api/v1/pm/share-candidates?kind=mutual");
        const list = (mr.ok && mr.data.items) || [];
        mutBox.innerHTML = list.length ? list.map((u) => `
          <label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:var(--pm-bg);cursor:pointer;">
            <input type="checkbox" value="${esc(u.token)}" class="tpm-cg-chk" />
            <span style="font-weight:600;font-size:13px;">${esc(u.nickname)}</span>
            <span style="font-size:11px;color:var(--pm-ink3);">${esc(u.token)}</span>
          </label>
        `).join("") : `<div style="font-size:12px;color:var(--pm-ink3);">暂无互关好友，建组后可随时在详情页邀请</div>`;
        box.querySelector("#tpm-cg-go").onclick = async () => {
          const title = box.querySelector("#tpm-cg-title").value.trim();
          const announcement = box.querySelector("#tpm-cg-ann").value.trim();
          const inviteTokens = Array.from(box.querySelectorAll(".tpm-cg-chk:checked")).map((c) => c.value).slice(0, 4);
          const cr = await api("/api/v1/pm/groups", { method: "POST", body: JSON.stringify({ title, announcement, inviteTokens }) });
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
          <button type="button" class="tpm-hbtn" data-close>关闭</button>
        </div>
        <input id="tpm-sh-q" class="tpm-input" placeholder="输入作品名称搜索..." />
        <div id="tpm-sh-list" style="max-height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">加载中...</div>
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
                <div style="font-size:11.5px;font-weight:500;color:var(--pm-ink3);">${isBeta ? ("内测邀请码：" + esc(it.redeemCode)) : esc(it.category || it.store)}</div>
              </div>
            </button>
          `).join("") : `<div style="padding:20px;text-align:center;color:var(--pm-ink3);">暂无可分享作品</div>`;
          listEl.querySelectorAll("[data-sid]").forEach((b) => {
            b.onclick = async () => {
              const sr = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages`, {
                method: "POST",
                body: JSON.stringify({ msgType: isBeta ? "beta_card" : "work_card", itemId: b.dataset.sid }),
              });
              if (sr.ok) {
                close();
                messages.push(sr.data.message);
                renderMain();
              } else toast((sr.data && sr.data.error) || "发送失败");
            };
          });
        }
        qEl.oninput = () => fetchList();
        fetchList();
      });
    }

    function openGroupRpkUploadModal() {
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16px;">发送严格审核 RPK（组长专属）</strong>
          <button type="button" class="tpm-hbtn" data-close>取消</button>
        </div>
        <div style="font-size:12px;color:var(--pm-ink3);">未上架独立 .rpk 将先经完整静态检测与 AI 严格审查，通过后仅本协作组成员可下载安装，解散即吊销。</div>
        <input type="file" id="tpm-rpk-file" accept=".rpk" />
        <input id="tpm-rpk-note" class="tpm-input" maxlength="80" placeholder="版本说明（选填，不超过80字）" />
        <button type="button" class="tpm-send" id="tpm-rpk-go" style="width:100%;">提交严格安全审查并发送</button>
      `, (box, close) => {
        box.querySelector("[data-close]").onclick = close;
        box.querySelector("#tpm-rpk-go").onclick = async () => {
          const f = box.querySelector("#tpm-rpk-file").files[0];
          if (!f) { toast("请先选择 .rpk 文件"); return; }
          const btn = box.querySelector("#tpm-rpk-go");
          btn.disabled = true; btn.textContent = "静态校验与 AI 严格审查中...";
          const fd = new FormData();
          fd.append("file", f);
          fd.append("note", box.querySelector("#tpm-rpk-note").value.trim());
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/rpk`, { method: "POST", body: fd });
          btn.disabled = false; btn.textContent = "提交严格安全审查并发送";
          if (r.ok) {
            toast("严格安全审查通过，已发送至协作组");
            close();
            messages.push(r.data.message);
            renderMain();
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
          <button type="button" class="tpm-hbtn" data-close>取消</button>
        </div>
        <div style="font-size:12px;color:var(--pm-ink3);">仅支持转发到已加入的协作组或已互相关注的私信对话（强制安全复审）</div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto;">
          ${targets.length ? targets.map((t) => `
            <button type="button" class="tpm-opt-btn" data-ftid="${esc(t.threadId)}">
              <img class="tpm-av" style="width:32px;height:32px;" src="${esc(t.avatarUrl || "/assets/logo_128.png")}" alt="" />
              <div>
                <div>${esc(t.title)}</div>
                <div style="font-size:11px;font-weight:500;color:var(--pm-ink3);">${t.kind === "group" ? ("协作组 · " + t.memberCount + "/5") : "互关私信"}</div>
              </div>
            </button>
          `).join("") : `<div style="padding:18px;text-align:center;color:var(--pm-ink3);">暂无其他可转发的协作组或互关私信</div>`}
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
              renderMain();
            } else toast((fr.data && fr.data.error) || "转发失败");
          };
        });
      });
    }

    function renderSideHtml() {
      const invHtml = invites.map((inv) => `
        <div class="tpm-inv-card">
          <div style="font-size:12.5px;font-weight:700;">协作组邀请：${esc(inv.groupTitle)}</div>
          <div style="font-size:11.5px;color:var(--pm-ink2);">来自互关开发者 ${esc((inv.inviter && inv.inviter.nickname) || "")}</div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="tpm-hbtn" style="background:var(--pm-accent);color:#fff;flex:1;" data-inv-ok="${esc(inv.inviteId)}">同意入组</button>
            <button type="button" class="tpm-hbtn" style="flex:1;" data-inv-no="${esc(inv.inviteId)}">拒绝</button>
          </div>
        </div>
      `).join("");

      const tHtml = threads.length ? threads.map((t) => `
        <button type="button" class="tpm-thread-btn ${t.threadId === activeTid ? "active" : ""}" data-tid="${esc(t.threadId)}">
          <img class="tpm-av" src="${esc(t.avatarUrl || "/assets/logo_128.png")}" alt="" />
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(t.title)}</span>
              <span style="font-size:11px;color:var(--pm-ink3);flex-shrink:0;">${esc(t.updatedAtText)}</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:2px;">
              <span style="font-size:12px;color:var(--pm-ink3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${t.mentionUnread > 0 ? `<b style="color:var(--pm-danger);">[有人@你] </b>` : ""}
                ${t.kind === "group" ? `[协作组 ${t.memberCount}/5] ` : (t.isMutual ? "" : "[未互关] ")}
                ${renderEmojis(t.lastPreview || "暂无私信记录")}
              </span>
              ${t.unreadCount > 0 ? `<span class="tpm-badge-unread">${t.unreadCount > 99 ? "99+" : t.unreadCount}</span>` : ""}
            </div>
          </div>
        </button>
      `).join("") : `<div style="padding:28px 12px;text-align:center;font-size:12.5px;color:var(--pm-ink3);">暂无私信或协作组，可前往任意作者主页点击「发私信」</div>`;

      return `
        <div class="tpm-side-top">
          <span class="tpm-side-title">私信与协作组</span>
          ${canCreateGroup ? `<button type="button" class="tpm-hbtn" id="tpm-btn-newgrp" style="background:var(--pm-accent);color:#fff;">${SVG.plus}<span>建协作组</span></button>` : `<span style="font-size:11px;color:var(--pm-ink3);">${SVG.lock} 端云加密</span>`}
        </div>
        <div class="tpm-side-list">${invHtml}${tHtml}</div>
      `;
    }

    function renderBubbleInner(m) {
      if (m.recalled) return `<span style="font-size:12px;opacity:.7;font-style:italic;">该条私信已撤回</span>`;
      let html = "";
      if (m.quote && m.quote.preview) {
        html += `<div class="tpm-quote-box">引用 ${esc(m.quote.senderName || "")}：${renderEmojis(m.quote.preview)}</div>`;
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
              <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.name)}</div>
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
              <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.name)}</div>
              <div style="font-size:11px;color:var(--pm-ink3);">分享码：<code>${esc(c.redeemCode)}</code></div>
            </div>
          </div>
        </div>`;
      } else if (m.msgType === "group_rpk" && m.card) {
        const c = m.card;
        html += `<div class="tpm-card-msg" data-dl-grpk="${esc(c.downloadUrl)}">
          <div style="font-size:11px;color:var(--pm-ok);font-weight:800;">✔ 协作组严格审核 RPK（${esc(c.aiVerdict || "SAFE")}）</div>
          <div style="font-size:14px;font-weight:800;">${esc(c.appName)} <span style="font-size:11.5px;font-weight:500;">v${esc(c.versionName)}</span></div>
          <div style="font-size:11px;color:var(--pm-ink3);">${Math.max(1, Math.round((c.sizeBytes || 0) / 1024))} KB · 点击直接下载</div>
        </div>`;
      } else if (m.msgType === "forward_bundle" && m.card) {
        const c = m.card;
        html += `<div class="tpm-card-msg" style="cursor:default;">
          <div style="font-size:12px;font-weight:800;color:var(--pm-accent);">${esc(c.title || "转发私信记录")}</div>
          ${(c.lines || []).slice(0, 6).map((l) => `<div style="font-size:12px;color:var(--pm-ink2);"><b>${esc(l.sender)}：</b>${renderEmojis(l.text)}</div>`).join("")}
        </div>`;
      }
      if (m.text) html += `<div>${renderEmojis(m.text)}</div>`;
      return html;
    }

    function renderDetailOverlayHtml() {
      if (!detailOpen || !activeMeta) return "";
      const isGrp = activeMeta.kind === "group";
      const isOwn = Boolean(activeMeta.isOwner);
      return `
        <div class="tpm-detail-pane">
          <div class="tpm-head">
            <div><button type="button" class="tpm-hbtn" id="tpm-det-back">${SVG.back}<span>返回</span></button></div>
            <div class="tpm-head-mid"><div class="tpm-head-name">${isGrp ? "协作组详情" : "私信详情"}</div></div>
            <div></div>
          </div>
          <div class="tpm-detail-body">
            ${isGrp ? `
              <div class="tpm-sec">
                <div style="display:flex;align-items:center;gap:12px;">
                  <img class="tpm-av" style="width:52px;height:52px;" src="${esc(activeMeta.avatarUrl)}" alt="" />
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:16px;font-weight:800;">${esc(activeMeta.title)}</div>
                    <div style="font-size:12px;color:var(--pm-ink3);">人数 ${activeMeta.memberCount}/${activeMeta.maxMembers} · 严格全量 AI 审核</div>
                  </div>
                  ${isOwn ? `<label class="tpm-hbtn" style="cursor:pointer;">换头像<input type="file" id="tpm-det-avup" accept="image/*" style="display:none;" /></label>` : ""}
                </div>
                ${isOwn ? `
                  <div style="display:flex;gap:6px;margin-top:6px;">
                    <input id="tpm-det-gname" class="tpm-input" maxlength="24" value="${esc(activeMeta.title)}" placeholder="修改协作组名称" />
                    <button type="button" class="tpm-hbtn" id="tpm-det-save-name">改名</button>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <input id="tpm-det-gann" class="tpm-input" maxlength="120" value="${esc(activeMeta.announcement || "")}" placeholder="发布/修改协作组公告" />
                    <button type="button" class="tpm-hbtn" id="tpm-det-save-ann">发公告</button>
                  </div>
                ` : (activeMeta.announcement ? `<div style="font-size:13px;color:var(--pm-ink2);"><b>协作组公告：</b>${esc(activeMeta.announcement)}</div>` : "")}
              </div>
              <div class="tpm-sec">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="tpm-sec-h">协作成员（${activeMeta.memberCount}/${activeMeta.maxMembers}）</span>
                  ${(isOwn && activeMeta.memberCount < activeMeta.maxMembers) ? `<button type="button" class="tpm-hbtn" id="tpm-det-invbtn">+ 邀请互关</button>` : ""}
                </div>
                ${(activeMeta.members || []).map((m) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <img class="tpm-av" style="width:30px;height:30px;" src="${esc(m.avatarUrl || "/assets/logo_128.png")}" alt="" />
                      <span style="font-size:13px;font-weight:700;">${esc(m.nickname)}</span>
                      ${m.role === "owner" ? `<span style="font-size:10.5px;padding:1px 6px;border-radius:999px;background:var(--pm-accent-soft);color:var(--pm-accent);font-weight:700;">组长</span>` : ""}
                    </div>
                    ${(isOwn && m.role !== "owner") ? `<button type="button" class="tpm-act-mini danger" data-kick="${esc(m.token)}">移出</button>` : ""}
                  </div>
                `).join("")}
              </div>
              ${isOwn ? `
                <div class="tpm-sec">
                  <span class="tpm-sec-h">组长专属分发工具</span>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="tpm-hbtn" id="tpm-det-up-rpk">上传严格审核 RPK</button>
                    <button type="button" class="tpm-hbtn" id="tpm-det-sh-beta">一键发内测作品+码</button>
                    <button type="button" class="tpm-hbtn" id="tpm-det-clr-grp">清空组记录</button>
                    <button type="button" class="tpm-hbtn" id="tpm-det-dissolve" style="background:var(--pm-danger-soft);color:var(--pm-danger);">解散协作组</button>
                  </div>
                </div>
              ` : `
                <div class="tpm-sec">
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="tpm-hbtn" id="tpm-det-clr-me">清空本人记录</button>
                    <button type="button" class="tpm-hbtn" id="tpm-det-leave" style="background:var(--pm-danger-soft);color:var(--pm-danger);">退出协作组</button>
                  </div>
                </div>
              `}
            ` : `
              <div class="tpm-sec">
                <div style="display:flex;align-items:center;gap:12px;">
                  <img class="tpm-av" style="width:52px;height:52px;" src="${esc((activeMeta.peer && activeMeta.peer.avatarUrl) || "/assets/logo_128.png")}" alt="" />
                  <div>
                    <div style="font-size:16px;font-weight:800;">${esc((activeMeta.peer && activeMeta.peer.nickname) || "")}</div>
                    <div style="font-size:12px;color:var(--pm-ink3);">${activeMeta.relation && activeMeta.relation.isMutual ? "已互相关注（30条/分钟）" : "未互关（1+1防骚扰）"}</div>
                  </div>
                </div>
              </div>
              <div class="tpm-sec">
                <span class="tpm-sec-h">私信记录与隐私操作（当前上限 ${(activeMeta.prefs && activeMeta.prefs.maxKeep) || 200} 条，可在设置修改）</span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="tpm-hbtn" id="tpm-det-sh-beta">一键发内测作品+码</button>
                  <button type="button" class="tpm-hbtn" id="tpm-det-clr-me">删除/清空私信记录</button>
                  <button type="button" class="tpm-hbtn" id="tpm-det-blk" style="background:var(--pm-danger-soft);color:var(--pm-danger);">拉入黑名单并取关</button>
                </div>
              </div>
            `}
          </div>
        </div>
      `;
    }

    function renderMain() {
      const mainEl = container.querySelector(".tpm-main");
      if (!mainEl) return;
      if (!activeMeta) {
        mainEl.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--pm-ink3);gap:8px;padding:24px;text-align:center;">
          <div style="font-size:15px;font-weight:700;color:var(--pm-ink);">选择左侧私信或协作组开始沟通</div>
          <div style="font-size:12.5px;">全量 AES-256-GCM 密文落盘 · 先审后发 · 严禁站外引流</div>
        </div>`;
        return;
      }
      const isGrp = activeMeta.kind === "group";
      const msgsHtml = messages.length ? messages.map((m) => {
        if (m.msgType === "system_notice") return `<div class="tpm-sys">${renderEmojis(m.text)}</div>`;
        const sel = selectedSeqs.has(m.seq);
        return `
          <div class="tpm-row ${m.isMine ? "mine" : "peer"}" data-seq="${m.seq}">
            ${selectMode ? `<button type="button" class="tpm-sel-chk ${sel ? "on" : ""}" data-togglesel="${m.seq}">${sel ? "✓" : ""}</button>` : ""}
            <img class="tpm-av" style="width:32px;height:32px;" src="${esc((m.sender && m.sender.avatarUrl) || "/assets/logo_128.png")}" alt="" />
            <div class="tpm-bcol">
              <div class="tpm-meta">
                <span>${esc((m.sender && m.sender.nickname) || "")}</span>
                <span>${esc(m.createdAtText)}</span>
              </div>
              <div class="tpm-bubble">${renderBubbleInner(m)}</div>
              ${!m.recalled ? `
                <div class="tpm-msg-acts">
                  <button type="button" class="tpm-act-mini" data-act-quote="${m.seq}">引用</button>
                  <button type="button" class="tpm-act-mini" data-act-sel="${m.seq}">多选</button>
                  ${m.canRecall ? `<button type="button" class="tpm-act-mini" data-act-recall="${m.seq}">撤回</button>` : ""}
                  ${!m.isMine ? `<button type="button" class="tpm-act-mini danger" data-act-report="${m.seq}">举报</button>` : ""}
                </div>
              ` : ""}
            </div>
          </div>
        `;
      }).join("") : `<div class="tpm-sys">暂无私信记录，发送第一条安全私信吧</div>`;

      mainEl.innerHTML = `
        <div class="tpm-head">
          <div><button type="button" class="tpm-hbtn" id="tpm-btn-exit">${SVG.back}<span>退出</span></button></div>
          <div class="tpm-head-mid">
            <div class="tpm-head-name">${esc(activeMeta.title)}</div>
            <div class="tpm-head-sub">${isGrp ? `协作组 · ${activeMeta.memberCount}/${activeMeta.maxMembers}人` : (activeMeta.relation && activeMeta.relation.isMutual ? "互相关注 · 加密私信" : "未互关 · 1+1防骚扰")}</div>
          </div>
          <div class="tpm-head-right"><button type="button" class="tpm-hbtn" id="tpm-btn-detail">${SVG.more}<span>详情</span></button></div>
        </div>
        ${activeMeta.limitHint ? `<div class="tpm-banner"><span>${esc(activeMeta.limitHint)}</span><span>${SVG.lock} 密文存储</span></div>` : ""}
        ${selectMode ? `
          <div class="tpm-banner" style="background:var(--pm-surf2);">
            <span>多选模式：已选 <b>${selectedSeqs.size}</b> 条</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tpm-hbtn" id="tpm-fwd-go" style="background:var(--pm-accent);color:#fff;">转发到其他私信/协作组</button>
              <button type="button" class="tpm-hbtn" id="tpm-fwd-cancel">取消</button>
            </div>
          </div>
        ` : ""}
        <div class="tpm-stream">${msgsHtml}</div>
        <div class="tpm-composer">
          ${quoteMsg ? `<div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;padding:4px 9px;border-radius:8px;background:var(--pm-surf2);"><span>引用 ${esc(quoteMsg.senderName)}：${renderEmojis(quoteMsg.preview)}</span><button type="button" class="tpm-act-mini" id="tpm-q-clr">×</button></div>` : ""}
          ${selectedMentions.length ? `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11.5px;">${selectedMentions.map((u) => `<span class="tpm-mpill" style="background:var(--pm-accent-soft);color:var(--pm-accent);">@${esc(u.nickname)} <b style="cursor:pointer;" data-rm-at="${esc(u.token)}">×</b></span>`).join("")}</div>` : ""}
          ${emojiOpen ? `<div class="tpm-popover-panel">${EMOJI_LIST.map((e, i) => `<button type="button" class="tpm-emo-btn" data-emo="[e${String(i).padStart(2, "0")}]">${e}</button>`).join("")}</div>` : ""}
          ${(atOpen && isGrp) ? `<div class="tpm-popover-panel">${(activeMeta.members || []).map((m) => `<button type="button" class="tpm-tool-btn" data-pick-at="${esc(m.token)}" data-pick-atn="${esc(m.nickname)}">@${esc(m.nickname)}</button>`).join("")}</div>` : ""}
          <div class="tpm-comp-tools">
            <button type="button" class="tpm-tool-btn" id="tpm-t-emo">😊 表情</button>
            ${isGrp ? `<button type="button" class="tpm-tool-btn" id="tpm-t-at">@ 提及成员</button>` : ""}
            <button type="button" class="tpm-tool-btn" id="tpm-t-work">分享作品</button>
            <button type="button" class="tpm-tool-btn" id="tpm-t-beta">内测码分享</button>
            ${(isGrp && activeMeta.isOwner) ? `<button type="button" class="tpm-tool-btn" id="tpm-t-rpk">发严审 RPK</button>` : ""}
          </div>
          <div class="tpm-comp-row">
            <input id="tpm-text-inp" class="tpm-input" placeholder="${activeMeta.canSend ? "输入私信内容（限 80 字，支持表情，先审后发）..." : "当前状态暂不可发送"}" ${activeMeta.canSend ? "" : "disabled"} />
            <span class="tpm-cnt" id="tpm-char-cnt">0/80</span>
            <button type="button" class="tpm-send" id="tpm-send-btn" ${activeMeta.canSend ? "" : "disabled"}>发送</button>
          </div>
        </div>
        ${renderDetailOverlayHtml()}
      `;

      bindMainEvents(mainEl);
    }

    function bindMainEvents(mainEl) {
      const exitBtn = mainEl.querySelector("#tpm-btn-exit");
      if (exitBtn) exitBtn.onclick = () => {
        const sh = container.querySelector("#tpm-shell-root");
        if (window.innerWidth <= 780 && sh) { sh.classList.remove("mobile-room"); }
        else if (opts.onExit) opts.onExit();
        else { activeTid = ""; activeMeta = null; renderShell(); }
      };
      const detBtn = mainEl.querySelector("#tpm-btn-detail");
      if (detBtn) detBtn.onclick = () => { detailOpen = true; renderMain(); };

      // Message actions (Quote / Multi-select / Recall / Report)
      mainEl.querySelectorAll("[data-act-quote]").forEach((b) => {
        b.onclick = () => {
          const m = messages.find((x) => x.seq === Number(b.dataset.actQuote));
          if (!m) return;
          quoteMsg = { seq: m.seq, senderName: (m.sender && m.sender.nickname) || "", preview: (m.text || "[卡片]").slice(0, 36) };
          renderMain();
        };
      });
      mainEl.querySelectorAll("[data-act-sel]").forEach((b) => {
        b.onclick = () => { selectMode = true; selectedSeqs.add(Number(b.dataset.actSel)); renderMain(); };
      });
      mainEl.querySelectorAll("[data-togglesel]").forEach((b) => {
        b.onclick = () => {
          const s = Number(b.dataset.togglesel);
          if (selectedSeqs.has(s)) selectedSeqs.delete(s); else if (selectedSeqs.size < 10) selectedSeqs.add(s);
          renderMain();
        };
      });
      mainEl.querySelectorAll("[data-act-recall]").forEach((b) => {
        b.onclick = async () => {
          const seq = Number(b.dataset.actRecall);
          const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages/${seq}/recall`, { method: "POST" });
          if (r.ok) {
            const m = messages.find((x) => x.seq === seq);
            if (m) { m.recalled = true; m.text = ""; m.card = null; }
            toast("已撤回");
            renderMain();
          } else toast((r.data && r.data.error) || "撤回失败");
        };
      });
      mainEl.querySelectorAll("[data-act-report]").forEach((b) => {
        b.onclick = async () => {
          const reason = prompt("请填写举报理由（仅锁定此单条违规证据提交审核）：", "涉嫌违规或骚扰引流");
          if (!reason) return;
          const seq = Number(b.dataset.actReport);
          const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages/${seq}/report`, {
            method: "POST", body: JSON.stringify({ reason }),
          });
          toast((r.data && r.data.message) || (r.ok ? "已提交举报" : "举报失败"));
        };
      });
      // Card clicks (work / auto-redeem beta / group RPK download)
      mainEl.querySelectorAll("[data-open-work]").forEach((el) => {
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
      mainEl.querySelectorAll("[data-dl-grpk]").forEach((el) => {
        el.onclick = async () => {
          const url = el.dataset.dlGrpk;
          const res = await fetch(url, { headers: getAuthHeaders(), credentials: "same-origin" });
          if (!res.ok) { toast("下载受限或协作组已解散"); return; }
          const blob = await res.blob();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "tovi_group_app.rpk";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        };
      });

      const fwdGo = mainEl.querySelector("#tpm-fwd-go");
      if (fwdGo) fwdGo.onclick = openForwardModal;
      const fwdCan = mainEl.querySelector("#tpm-fwd-cancel");
      if (fwdCan) fwdCan.onclick = () => { selectMode = false; selectedSeqs.clear(); renderMain(); };

      // Composer controls
      const qClr = mainEl.querySelector("#tpm-q-clr");
      if (qClr) qClr.onclick = () => { quoteMsg = null; renderMain(); };
      mainEl.querySelectorAll("[data-rm-at]").forEach((el) => {
        el.onclick = () => { selectedMentions = selectedMentions.filter((x) => x.token !== el.dataset.rmAt); renderMain(); };
      });
      const inp = mainEl.querySelector("#tpm-text-inp");
      const cntEl = mainEl.querySelector("#tpm-char-cnt");
      const syncCnt = () => {
        if (!inp || !cntEl) return;
        const n = visibleLen(inp.value);
        cntEl.textContent = `${n}/80`;
        cntEl.style.color = n > 80 ? "var(--pm-danger)" : "var(--pm-ink3)";
      };
      if (inp) inp.oninput = syncCnt;
      const tEmo = mainEl.querySelector("#tpm-t-emo");
      if (tEmo) tEmo.onclick = () => { emojiOpen = !emojiOpen; atOpen = false; renderMain(); };
      const tAt = mainEl.querySelector("#tpm-t-at");
      if (tAt) tAt.onclick = () => { atOpen = !atOpen; emojiOpen = false; renderMain(); };
      const tWork = mainEl.querySelector("#tpm-t-work");
      if (tWork) tWork.onclick = () => openShareModal("work");
      const tBeta = mainEl.querySelector("#tpm-t-beta");
      if (tBeta) tBeta.onclick = () => openShareModal("beta");
      const tRpk = mainEl.querySelector("#tpm-t-rpk");
      if (tRpk) tRpk.onclick = openGroupRpkUploadModal;
      mainEl.querySelectorAll("[data-emo]").forEach((b) => {
        b.onclick = () => { if (inp) { inp.value += b.dataset.emo; syncCnt(); inp.focus(); } };
      });
      mainEl.querySelectorAll("[data-pick-at]").forEach((b) => {
        b.onclick = () => {
          if (!selectedMentions.some((x) => x.token === b.dataset.pickAt)) {
            selectedMentions.push({ token: b.dataset.pickAt, nickname: b.dataset.pickAtn });
          }
          atOpen = false;
          renderMain();
        };
      });

      const doSend = async () => {
        if (!inp || !activeMeta.canSend) return;
        const txt = inp.value.trim();
        if (!txt) return;
        if (visibleLen(txt) > 80) { toast("单条私信正文不能超过 80 字"); return; }
        const btn = mainEl.querySelector("#tpm-send-btn");
        if (btn) btn.disabled = true;
        const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/messages`, {
          method: "POST",
          body: JSON.stringify({
            msgType: "text",
            text: txt,
            quoteSeq: quoteMsg ? quoteMsg.seq : 0,
            mentions: selectedMentions.map((x) => x.token),
          }),
        });
        if (btn) btn.disabled = false;
        if (r.ok) {
          inp.value = "";
          quoteMsg = null; selectedMentions = []; emojiOpen = false; atOpen = false;
          messages.push(r.data.message);
          if (activeMeta.kind === "dm" && activeMeta.relation && !activeMeta.relation.isMutual) {
            activeMeta.canSend = false;
            activeMeta.limitHint = "已用完未互关 1 条私信额度，互相关注后解锁 30 条/分钟";
          }
          renderMain();
          const st = mainEl.querySelector(".tpm-stream");
          if (st) st.scrollTop = st.scrollHeight;
        } else {
          toast((r.data && r.data.error) || "发送失败");
        }
      };
      const sendBtn = mainEl.querySelector("#tpm-send-btn");
      if (sendBtn) sendBtn.onclick = doSend;
      if (inp) inp.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); doSend(); } };

      // Detail panel bindings
      if (detailOpen) {
        const dBack = mainEl.querySelector("#tpm-det-back");
        if (dBack) dBack.onclick = () => { detailOpen = false; renderMain(); };
        const dAv = mainEl.querySelector("#tpm-det-avup");
        if (dAv) dAv.onchange = async () => {
          const f = dAv.files[0]; if (!f) return;
          const fd = new FormData(); fd.append("avatar", f);
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/avatar`, { method: "POST", body: fd });
          toast((r.data && r.data.message) || (r.ok ? "头像已更新" : "审核未通过"));
          if (r.ok) { activeMeta.avatarUrl = r.data.avatarUrl; renderMain(); }
        };
        const dName = mainEl.querySelector("#tpm-det-save-name");
        if (dName) dName.onclick = async () => {
          const val = mainEl.querySelector("#tpm-det-gname").value.trim();
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/update`, { method: "POST", body: JSON.stringify({ title: val }) });
          toast((r.data && r.data.message) || (r.ok ? "已改名" : "失败"));
          if (r.ok) { activeMeta.title = val; renderShell(); }
        };
        const dAnn = mainEl.querySelector("#tpm-det-save-ann");
        if (dAnn) dAnn.onclick = async () => {
          const val = mainEl.querySelector("#tpm-det-gann").value.trim();
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/update`, { method: "POST", body: JSON.stringify({ announcement: val }) });
          toast((r.data && r.data.message) || (r.ok ? "已发布公告" : "失败"));
          if (r.ok) { activeMeta.announcement = val; renderMain(); }
        };
        const dInv = mainEl.querySelector("#tpm-det-invbtn");
        if (dInv) dInv.onclick = () => {
          openModal(`
            <div style="display:flex;justify-content:space-between;align-items:center;"><strong>邀请互关好友加入协作组</strong><button type="button" class="tpm-hbtn" data-close>关闭</button></div>
            <div id="tpm-inv-muts" style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">加载中...</div>
          `, async (b, close) => {
            b.querySelector("[data-close]").onclick = close;
            const mr = await api("/api/v1/pm/share-candidates?kind=mutual");
            const curSet = new Set((activeMeta.members || []).map((x) => x.token));
            const avail = ((mr.ok && mr.data.items) || []).filter((u) => !curSet.has(u.token));
            const el = b.querySelector("#tpm-inv-muts");
            el.innerHTML = avail.length ? avail.map((u) => `<button type="button" class="tpm-opt-btn" data-invu="${esc(u.token)}"><span>${esc(u.nickname)}</span><span style="font-size:11px;color:var(--pm-ink3);margin-left:auto;">发送邀请</span></button>`).join("") : `<div style="padding:16px;text-align:center;color:var(--pm-ink3);">暂无可邀请的互关好友</div>`;
            el.querySelectorAll("[data-invu]").forEach((btn) => {
              btn.onclick = async () => {
                const ir = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/invite`, { method: "POST", body: JSON.stringify({ targetToken: btn.dataset.invu }) });
                toast((ir.data && ir.data.message) || (ir.ok ? "已发送邀请" : "邀请失败"));
                if (ir.ok) close();
              };
            });
          });
        };
        mainEl.querySelectorAll("[data-kick]").forEach((b) => {
          b.onclick = async () => {
            if (!confirm("确认将该成员移出协作组？")) return;
            const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/kick`, { method: "POST", body: JSON.stringify({ targetToken: b.dataset.kick }) });
            toast((r.data && r.data.message) || "");
            if (r.ok) await loadRoom(activeTid);
          };
        });
        const dUpRpk = mainEl.querySelector("#tpm-det-up-rpk");
        if (dUpRpk) dUpRpk.onclick = openGroupRpkUploadModal;
        const dShBeta = mainEl.querySelector("#tpm-det-sh-beta");
        if (dShBeta) dShBeta.onclick = () => openShareModal("beta");
        const dClrGrp = mainEl.querySelector("#tpm-det-clr-grp");
        if (dClrGrp) dClrGrp.onclick = async () => {
          if (!confirm("确认清空本协作组全体可见私信记录？")) return;
          const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/clear`, { method: "POST", body: JSON.stringify({ groupWide: true }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) { messages = []; detailOpen = false; renderMain(); }
        };
        const dClrMe = mainEl.querySelector("#tpm-det-clr-me");
        if (dClrMe) dClrMe.onclick = async () => {
          if (!confirm("确认清空本人侧的私信记录？（不影响对方）")) return;
          const r = await api(`/api/v1/pm/threads/${encodeURIComponent(activeTid)}/clear`, { method: "POST", body: JSON.stringify({ groupWide: false }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) { messages = []; detailOpen = false; renderMain(); }
        };
        const dDis = mainEl.querySelector("#tpm-det-dissolve");
        if (dDis) dDis.onclick = async () => {
          if (!confirm("解散后不可恢复，组内专属 RPK 权限也将同步吊销，确认解散？")) return;
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/dissolve`, { method: "POST" });
          toast((r.data && r.data.message) || "");
          if (r.ok) { activeTid = ""; activeMeta = null; detailOpen = false; await loadThreads(true); }
        };
        const dLv = mainEl.querySelector("#tpm-det-leave");
        if (dLv) dLv.onclick = async () => {
          if (!confirm("确认退出该协作组？")) return;
          const r = await api(`/api/v1/pm/groups/${encodeURIComponent(activeTid)}/leave`, { method: "POST" });
          toast((r.data && r.data.message) || "");
          if (r.ok) { activeTid = ""; activeMeta = null; detailOpen = false; await loadThreads(true); }
        };
        const dBlk = mainEl.querySelector("#tpm-det-blk");
        if (dBlk && activeMeta.peer) dBlk.onclick = async () => {
          if (!confirm("确认拉入黑名单并取消关注？")) return;
          const r = await api(`/api/v1/authors/${encodeURIComponent(activeMeta.peer.token)}/block`, { method: "POST" });
          toast((r.data && r.data.message) || "");
          if (r.ok) { activeTid = ""; activeMeta = null; detailOpen = false; await loadThreads(true); }
        };
      }
    }

    function renderShell() {
      const mobileRoom = Boolean(activeTid && activeMeta);
      container.innerHTML = `
        <div class="tpm-shell ${mobileRoom ? "mobile-room" : ""}" id="tpm-shell-root">
          <aside class="tpm-side">${renderSideHtml()}</aside>
          <section class="tpm-main"></section>
        </div>
      `;
      const newGrpBtn = container.querySelector("#tpm-btn-newgrp");
      if (newGrpBtn) newGrpBtn.onclick = openCreateGroupModal;
      container.querySelectorAll("[data-tid]").forEach((b) => {
        b.onclick = () => loadRoom(b.dataset.tid);
      });
      container.querySelectorAll("[data-inv-ok]").forEach((b) => {
        b.onclick = async () => {
          const r = await api(`/api/v1/pm/invites/${encodeURIComponent(b.dataset.invOk)}/decide`, { method: "POST", body: JSON.stringify({ accept: true }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) { activeTid = r.data.threadId || ""; await loadThreads(false); }
        };
      });
      container.querySelectorAll("[data-inv-no]").forEach((b) => {
        b.onclick = async () => {
          const r = await api(`/api/v1/pm/invites/${encodeURIComponent(b.dataset.invNo)}/decide`, { method: "POST", body: JSON.stringify({ accept: false }) });
          toast((r.data && r.data.message) || "");
          if (r.ok) await loadThreads(false);
        };
      });
      renderMain();
    }

    loadThreads(true).then(() => startPoll());
    return { destroy: () => { destroyed = true; stopPoll(); } };
  }

  // 3. Settings Card (Retention Limit 50/100/200/500 + Privacy Switches + Blacklist Manager)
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
          <a href="${window.ToviV2 ? "#/legal/pm_protocol" : "/v2#/legal/pm_protocol"}" style="font-size:12px;color:var(--pm-accent);font-weight:600;text-decoration:none;">《私信与协作组合规协议》→</a>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:13px;">
          <span>单会话保留私信上限（默认 200 条）</span>
          <div style="display:flex;gap:6px;">
            ${[50, 100, 200, 500].map((n) => `<button type="button" class="tpm-hbtn" data-pm-keep="${n}" style="${prefs.maxKeep === n ? "background:var(--pm-accent);color:#fff;" : ""}">${n} 条</button>`).join("")}
          </div>
        </div>
        <label style="display:flex;align-items:center;justify-content:space-between;font-size:13px;cursor:pointer;">
          <span>允许未互关用户发送 1 条打招呼私信</span>
          <input type="checkbox" id="tpm-set-stranger" ${prefs.allowStrangerOne ? "checked" : ""} />
        </label>
        <label style="display:flex;align-items:center;justify-content:space-between;font-size:13px;cursor:pointer;">
          <span>未成年人夜间防打扰（22:00–07:00 静默）</span>
          <input type="checkbox" id="tpm-set-dnd" ${prefs.nightDnd ? "checked" : ""} />
        </label>
        <div style="margin-top:4px;">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:6px;">黑名单管理（${blocks.length} 人）</div>
          ${blocks.length ? blocks.map((u) => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;font-size:13px;">
              <span>${esc(u.nickname)} <span style="font-size:11px;color:var(--pm-ink3);">(${esc(u.token)})</span></span>
              <button type="button" class="tpm-act-mini" data-unblk="${esc(u.token)}">移出黑名单</button>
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
    container.querySelector("#tpm-set-stranger").onchange = (e) => saveP({ allowStrangerOne: e.target.checked });
    container.querySelector("#tpm-set-dnd").onchange = (e) => saveP({ nightDnd: e.target.checked });
    container.querySelectorAll("[data-unblk]").forEach((b) => {
      b.onclick = async () => {
        const r = await api(`/api/v1/blacklist/${encodeURIComponent(b.dataset.unblk)}`, { method: "DELETE" });
        if (r.ok) { toast("已移出黑名单"); mountSettingsCard(container); }
      };
    });
  }

  window.ToviPM = {
    SVG,
    openFollowActionModal,
    openDmWithUser,
    mountWorkspace,
    mountSettingsCard,
  };
})();
