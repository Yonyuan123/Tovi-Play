var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
(function() {
  "use strict";
  const LS_WATCHES = "tovi_bound_watches_v3";
  const LS_ACTIVE = "tovi_active_watch_v3";
  const LS_THEME = "tovi_md3_theme_v3";
  const LS_SEED = "tovi_md3_seed_v3";
  const CAT_LABELS = {
    all: "\u63A8\u8350\u5168\u90E8",
    dial: "\u8868\u76D8",
    icon: "\u56FE\u6807",
    font: "\u5168\u5C40\u5B57\u4F53",
    headframe: "\u5934\u50CF\u6846",
    bubble: "\u804A\u5929\u6C14\u6CE1",
    wallpaper: "\u58C1\u7EB8",
    personal_bg: "\u4E2A\u4EBA\u4E2D\u5FC3\u80CC\u666F",
    theme: "\u6574\u5957\u4E3B\u9898",
    diy: "DIY\u4F5C\u54C1"
  };
  const KIND_HINTS = {
    font: "\u4E0A\u4F20 .ttf / .otf\uFF08\u6700\u5927 18MB\uFF0C\u8D85\u51FA 3.85MB \u81EA\u52A8\u88C1\u526A\u6269\u5C55\u6C49\u5B57\uFF09\u6216\u5408\u89C4\u5B57\u4F53 .zip\uFF0C\u670D\u52A1\u7AEF\u5C06\u81EA\u52A8\u7F16\u8BD1\u4E3A 7000+ \u5B57\u5168\u5C40\u4E2D\u6587\u5B57\u5E93\u5E76\u5B8C\u6210\u56FA\u4EF6\u6821\u9A8C\u3002",
    dial: "\u4E0A\u4F20\u5305\u542B\u4E25\u683C cJSON DialConf.txt \u4E0E\u7EAF ASCII PNG/GIF \u7684\u8868\u76D8 .zip\uFF08\u9759\u6001 <=3.5MB\uFF0C\u5B9E\u9A8C\u6027\u9002\u914D 240\xD7240 \u81F3 480\xD7480 \u5927\u5C4F\uFF1B\u542B GIF \u987B IsHaveDynamic=1\u3001ChangeTimerPeriod 50~5000ms\u3001\u5355 GIF <=600KB/<=40\u5E27\uFF09",
    icon: "\u4E0A\u4F20\u5305\u542B\u81F3\u5C11 3 \u679A ic_ts_*.png\uFF08\u7EAF ASCII\uFF09\u7684\u684C\u9762\u56FE\u6807 .zip\uFF0C\u81EA\u52A8\u4FDD\u7559 240\xD7240 ic_ts_bg.png\u3001\u8865\u9F50\u9632\u5D29\u906E\u7F69\u5E76\u7EDF\u4E00\u91CD\u7F16\u7801\u4E3A 86\xD786 \u7EAF\u51C0 RGBA\u3002",
    headframe: "\u4E0A\u4F20\u900F\u660E\u80CC\u666F .png\uFF08>= 64\xD764\uFF09\u6216\u5934\u50CF\u6846 .zip\uFF0C\u670D\u52A1\u7AEF\u5C06\u81EA\u52A8\u89C4\u8303\u4E3A\u5B9E\u673A\u56FA\u4EF6\u8981\u6C42\u7684 130\xD7130 \u4E0E 88\xD788 RGBA \u53CC\u56FE\u3002",
    wallpaper: "\u4E0A\u4F20\u4EFB\u610F\u5E38\u89C1\u56FE\u7247\uFF08.png / .jpg / .webp\uFF0C>= 120\xD7120\uFF09\uFF0C\u81EA\u52A8\u5C45\u4E2D\u88C1\u526A\u81F3 240\xD7240 \u7EAF 8-bit RGBA PNG + Baseline YUV 4:2:0 JPEG \u5E76\u5C01\u88C5 WallPaperInfo.txt\u3002",
    personal_bg: "\u4E0A\u4F20\u4EFB\u610F\u56FE\u7247\uFF08>= 160\xD7180\uFF0C\u6700\u5927 8MB\uFF09\uFF0C\u670D\u52A1\u7AEF\u6309\u624B\u8868\u7CFB\u7EDF\u4E2A\u4EBA\u4E2D\u5FC3 8:9 \u6BD4\u4F8B\u81EA\u52A8\u8F6C\u7801\u4E3A 320\xD7360 \u6807\u51C6\u89C4\u683C\u771F RGBA PNG\uFF08\u9632\u9ED1\u5C4F\u9632\u5361\u987F\uFF09\u5E76\u4E0A\u67B6\u81F3\u5927\u5385\uFF08\u624B\u8868\u7AEF\u4EC5\u90E8\u5206\u5F00\u653E\u672C\u5730\u76EE\u5F55\u5199\u6743\u9650\u7684\u673A\u578B\u751F\u6548\uFF09\u3002"
  };
  const state = {
    watches: [],
    activeToken: "",
    activePublicId: "",
    profile: null,
    emailTimer: null,
    emailCooldown: 0,
    view: "lobby",
    meta: null,
    favorites: [],
    batchMode: false,
    selectedBatch: [],
    inspectSeq: 0,
    lobbyCat: "all",
    lobbyTopic: "",
    lobbyTag: "",
    lobbyCompatOnly: false,
    lobbyQuery: "",
    lobbySort: "default",
    lobbyPrice: "all",
    lobbyPage: 1,
    lobbyPageSize: 20,
    lobbyMaxPage: 1,
    lobbyTotal: 0,
    lobbyReqSeq: 0,
    topics: [],
    topTags: [],
    upKind: "font",
    upFile: null,
    diyStudio: null,
    studio: null,
    qrStream: null,
    qrTimer: null,
    renameTargetToken: "",
    confirmCb: null,
    loginChallenge: null,
    bvEmailTimer: null,
    bvEmailCooldown: 0,
    _mfaPrompting: false,
    settingsSection: "account",
    authorViewToken: "",
    authorViewTab: "works",
    myProfileTab: "works",
    msgFilter: "all",
    notifications: [],
    unreadCount: 0,
    _prefsApplied: false,
    draftWebBgMode: "none",
    draftWebBgValue: "aurora"
  };
  function $(id) {
    return document.getElementById(id);
  }
  document.addEventListener("error", (ev) => {
    const t = ev && ev.target;
    if (!t || t.tagName !== "IMG") return;
    const fb = t.dataset && t.dataset.fb;
    if (fb && !t.dataset.fbUsed && t.src !== fb) {
      t.dataset.fbUsed = "1";
      t.src = fb;
    }
  }, true);
  function mountIcons(scope) {
    if (window.ToviIcons) window.ToviIcons.mount(scope || document);
  }
  function snack(msg) {
    if (window.mdui && mdui.snackbar) {
      const sb = mdui.snackbar({ message: String(msg || ""), placement: "bottom" });
      if (sb && sb.style) sb.style.zIndex = "9999";
      return;
    }
    try {
      let box = document.getElementById("tovi-fallback-toast");
      if (!box) {
        box = document.createElement("div");
        box.id = "tovi-fallback-toast";
        box.style.cssText = "position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99999;background:#2b2726;color:#fff;padding:10px 18px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.32);pointer-events:none;transition:opacity 0.2s;";
        document.body.appendChild(box);
      }
      box.textContent = String(msg || "");
      box.style.opacity = "1";
      clearTimeout(box._t);
      box._t = setTimeout(() => {
        box.style.opacity = "0";
      }, 2800);
    } catch (_) {
    }
  }
  (function initToviUiModal() {
    let activeFinish = null;
    function openModal(mode, opts) {
      return new Promise((resolve) => {
        const dlg = $("dlg-tovi-ui-modal");
        const msgEl = $("tovi-um-msg");
        const wrapEl = $("tovi-um-input-wrap");
        const inpEl = $("tovi-um-input");
        const cancelBtn = $("tovi-um-cancel");
        const okBtn = $("tovi-um-ok");
        if (!dlg || !okBtn || !cancelBtn) {
          resolve(mode === "confirm" ? false : null);
          return;
        }
        if (activeFinish) {
          const prev = activeFinish;
          activeFinish = null;
          prev(mode === "confirm" ? false : null);
        }
        const cfg = typeof opts === "string" ? { message: opts } : opts || {};
        dlg.headline = cfg.title || (mode === "confirm" ? "\u64CD\u4F5C\u786E\u8BA4" : mode === "alert" ? "\u63D0\u793A" : "\u8BF7\u8F93\u5165\u5185\u5BB9");
        if (msgEl) {
          msgEl.textContent = String(cfg.message || "");
          msgEl.classList.toggle("hidden", !cfg.message);
        }
        cancelBtn.textContent = cfg.cancelText || "\u53D6\u6D88";
        cancelBtn.classList.toggle("hidden", mode === "alert");
        okBtn.textContent = cfg.confirmText || (mode === "alert" ? "\u6211\u77E5\u9053\u4E86" : "\u786E\u8BA4");
        if (cfg.danger) {
          okBtn.style.setProperty("--mdui-color-primary", "186, 26, 26");
        } else {
          okBtn.style.removeProperty("--mdui-color-primary");
        }
        if (wrapEl && inpEl) {
          if (mode === "prompt") {
            wrapEl.classList.remove("hidden");
            inpEl.label = cfg.label || "";
            inpEl.placeholder = cfg.placeholder || "";
            inpEl.type = cfg.type || "text";
            if (cfg.min !== void 0) inpEl.min = cfg.min;
            else inpEl.removeAttribute("min");
            if (cfg.max !== void 0) inpEl.max = cfg.max;
            else inpEl.removeAttribute("max");
            inpEl.value = cfg.value !== void 0 && cfg.value !== null ? String(cfg.value) : "";
          } else {
            wrapEl.classList.add("hidden");
          }
        }
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          activeFinish = null;
          okBtn.removeEventListener("click", onOk);
          cancelBtn.removeEventListener("click", onCancel);
          dlg.removeEventListener("closed", onClosed);
          if (inpEl) inpEl.removeEventListener("keydown", onKey);
          dlg.open = false;
          resolve(val);
        };
        const onOk = () => finish(mode === "confirm" || mode === "alert" ? true : inpEl ? String(inpEl.value || "") : "");
        const onCancel = () => finish(mode === "confirm" ? false : mode === "alert" ? true : null);
        const onClosed = () => finish(mode === "confirm" ? false : mode === "alert" ? true : null);
        const onKey = (ev) => {
          if (ev.key === "Enter") {
            ev.preventDefault();
            onOk();
          } else if (ev.key === "Escape") {
            ev.preventDefault();
            onCancel();
          }
        };
        activeFinish = finish;
        okBtn.addEventListener("click", onOk);
        cancelBtn.addEventListener("click", onCancel);
        dlg.addEventListener("closed", onClosed);
        if (inpEl && mode === "prompt") inpEl.addEventListener("keydown", onKey);
        dlg.open = true;
        if (inpEl && mode === "prompt") {
          setTimeout(() => {
            try {
              inpEl.focus();
            } catch (_) {
            }
          }, 60);
        }
      });
    }
    window.ToviUiModal = {
      toast: snack,
      alert: (opts) => openModal("alert", opts),
      confirm: (opts) => openModal("confirm", opts),
      prompt: (opts, defaultVal) => {
        const cfg = typeof opts === "string" ? { message: opts, value: defaultVal } : Object.assign({}, opts);
        return openModal("prompt", cfg);
      }
    };
  })();
  const MAX_RELATED_LINKS = 5;
  function createRelatedLinksEditor(hostId, initialLinks) {
    const host = $(hostId);
    if (!host) return null;
    let rows = Array.isArray(initialLinks) ? initialLinks.slice(0, MAX_RELATED_LINKS).map((x) => ({
      label: String(x && x.label || ""),
      url: String(x && x.url || "")
    })) : [];
    function syncFromDom() {
      const domRows = host.querySelectorAll(".rel-link-edit-row");
      if (!domRows.length && rows.length === 0) return;
      const next = [];
      domRows.forEach((r) => {
        const lInp = r.querySelector(".rel-link-lbl-inp");
        const uInp = r.querySelector(".rel-link-url-inp");
        next.push({
          label: String(lInp && lInp.value || ""),
          url: String(uInp && uInp.value || "")
        });
      });
      rows = next.slice(0, MAX_RELATED_LINKS);
    }
    function render() {
      const canAdd = rows.length < MAX_RELATED_LINKS;
      host.innerHTML = `
        <div class="rel-links-head">
          <div class="rel-links-title">
            <span class="tovi-ic" data-icon="add_link" data-icon-size="17"></span>
            <span>\u76F8\u5173\u94FE\u63A5\uFF08\u53EF\u9009\uFF0C\u6700\u591A ${MAX_RELATED_LINKS} \u4E2A\uFF09</span>
            <span class="rel-links-cnt">${rows.length} / ${MAX_RELATED_LINKS}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${rows.length ? `<mdui-button class="rel-links-inspect-btn" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="shield"></span>\u89E3\u6790\u5E76\u68C0\u6D4B</mdui-button>` : ""}
            <mdui-button class="rel-links-add-btn" variant="tonal" size="small" ${canAdd ? "" : "disabled"}>
              <span slot="icon" class="tovi-ic" data-icon="add"></span>
              \u6DFB\u52A0\u94FE\u63A5
            </mdui-button>
          </div>
        </div>
        <div class="rel-links-list">
          ${rows.length ? rows.map((row, idx) => `
            <div class="rel-link-edit-row" data-ridx="${idx}">
              <mdui-text-field class="rel-link-lbl-inp" variant="outlined" label="\u94FE\u63A5\u540D\u79F0\uFF08\u7559\u7A7A\u81EA\u52A8\u89E3\u6790\uFF09" maxlength="28" placeholder="\u7559\u7A7A\u81EA\u52A8\u63D0\u53D6\u7F51\u7AD9\u6807\u9898" value="${escHtml(row.label)}"></mdui-text-field>
              <mdui-text-field class="rel-link-url-inp" variant="outlined" label="\u7F51\u9875\u5730\u5740 *" maxlength="320" placeholder="https://example.com" value="${escHtml(row.url)}"></mdui-text-field>
              <mdui-button-icon class="rel-link-del-btn" data-ridx="${idx}" title="\u79FB\u9664\u6B64\u94FE\u63A5">
                <span class="tovi-ic" data-icon="delete" data-icon-size="18"></span>
              </mdui-button-icon>
            </div>
          `).join("") : `<div class="rel-links-empty">\u53EF\u6DFB\u52A0\u6700\u591A 5 \u4E2A\u76F8\u5173\u7F51\u9875\u94FE\u63A5\uFF0C\u7CFB\u7EDF\u4F1A\u81EA\u52A8\u89E3\u6790\u7F51\u7AD9\u6807\u9898\u4E0E\u5706\u5F62\u7AD9\u70B9 LOGO\uFF0C\u5E76\u5BF9\u98CE\u9669\u7F51\u7AD9\u6253\u6807\u3001\u81EA\u52A8\u62E6\u622A\u5220\u9664\u6076\u610F\u94FE\u63A5\u3002</div>`}
        </div>
        <div class="rel-links-preview-strip"></div>
      `;
      mountIcons(host);
      const inspectBtn = host.querySelector(".rel-links-inspect-btn");
      if (inspectBtn) {
        inspectBtn.addEventListener("click", () => __async(null, null, function* () {
          const check = api.getLinks(true);
          if (!check.ok) {
            snack(check.error || "\u8BF7\u68C0\u67E5\u94FE\u63A5\u683C\u5F0F");
            return;
          }
          if (!check.links.length) {
            snack("\u8BF7\u5148\u586B\u5199\u81F3\u5C11\u4E00\u4E2A\u7F51\u9875\u5730\u5740");
            return;
          }
          inspectBtn.loading = true;
          try {
            const r = yield apiJson("/api/v1/links/inspect", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ relatedLinks: check.links })
            });
            if (r.data && r.data.ok) {
              const kept = r.data.relatedLinks || [];
              const removed = r.data.removedLinks || [];
              rows = kept.map((k) => ({ label: k.label || "", url: k.url || "" }));
              render();
              const prevBox = host.querySelector(".rel-links-preview-strip");
              if (prevBox) {
                let htmlOut = "";
                if (removed.length) {
                  htmlOut += `<div class="rel-links-removed-banner"><b>\u5DF2\u81EA\u52A8\u62E6\u622A\u5E76\u4E3B\u52A8\u5220\u9664 ${removed.length} \u4E2A\u6076\u610F\u94FE\u63A5\uFF1A</b>${removed.map((x) => `${escHtml(x.url)}\uFF08${escHtml(x.reason)}\uFF09`).join("\uFF1B")}</div>`;
                }
                if (kept.length) {
                  htmlOut += kept.map((k) => {
                    const isD = k.riskLevel === "danger";
                    const fav = k.faviconUrl && /^https?:\/\//i.test(k.faviconUrl) ? k.faviconUrl : "";
                    return `<div class="det-link-card ${isD ? "is-danger" : ""}" style="padding:7px 10px;">
                      <div class="det-link-main">
                        <span class="det-link-ic-badge" style="width:32px;height:32px;">${fav ? `<img class="det-link-logo-img" src="${escHtml(fav)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';" />` : ""}<span class="tovi-ic" data-icon="globe" data-icon-size="16" style="${fav ? "display:none;" : ""}"></span></span>
                        <div class="det-link-meta">
                          <div class="det-link-label-row">
                            <span class="det-link-label" style="font-size:12px;">${escHtml(k.label || k.siteTitle || k.host || k.url)}</span>
                            ${isD ? `<span class="det-link-danger-pill"><span class="tovi-ic" data-icon="shield" data-icon-size="11"></span>${escHtml(k.riskTag || "\u5371\u9669\u7F51\u7AD9")}</span>` : `<span style="font-size:10.5px;color:#15803d;font-weight:700;">\u5DF2\u89E3\u6790 \xB7 \u5B89\u5168</span>`}
                          </div>
                          ${isD && k.riskReason ? `<div class="det-link-risk-note">${escHtml(k.riskReason)}</div>` : `<div class="det-link-url">${escHtml(k.url)}</div>`}
                        </div>
                      </div>
                    </div>`;
                  }).join("");
                }
                prevBox.innerHTML = htmlOut;
                mountIcons(prevBox);
              }
              snack(removed.length ? `\u89E3\u6790\u5B8C\u6210\uFF1A\u4FDD\u7559 ${kept.length} \u4E2A\uFF0C\u5DF2\u4E3B\u52A8\u5220\u9664 ${removed.length} \u4E2A\u6076\u610F\u94FE\u63A5` : `\u5DF2\u81EA\u52A8\u89E3\u6790 ${kept.length} \u4E2A\u7AD9\u70B9 LOGO \u4E0E\u5B89\u5168\u72B6\u6001`);
            } else {
              snack(r.data && r.data.error || "\u89E3\u6790\u5931\u8D25");
            }
          } finally {
            inspectBtn.loading = false;
          }
        }));
      }
      const addBtn = host.querySelector(".rel-links-add-btn");
      if (addBtn) {
        addBtn.addEventListener("click", () => {
          syncFromDom();
          if (rows.length >= MAX_RELATED_LINKS) {
            snack(`\u6700\u591A\u53EA\u80FD\u6DFB\u52A0 ${MAX_RELATED_LINKS} \u4E2A\u76F8\u5173\u94FE\u63A5`);
            return;
          }
          rows.push({ label: "", url: "" });
          render();
          const lastUrl = host.querySelectorAll(".rel-link-url-inp");
          if (lastUrl.length) {
            setTimeout(() => {
              try {
                lastUrl[lastUrl.length - 1].focus();
              } catch (_) {
              }
            }, 30);
          }
        });
      }
      host.querySelectorAll(".rel-link-del-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          syncFromDom();
          const idx = Number(btn.dataset.ridx);
          if (!isNaN(idx) && idx >= 0 && idx < rows.length) {
            rows.splice(idx, 1);
            render();
          }
        });
      });
    }
    const api = {
      getLinks(strictValidate) {
        syncFromDom();
        const out = [];
        for (let i = 0; i < rows.length; i++) {
          const lbl = String(rows[i].label || "").trim();
          let url = String(rows[i].url || "").trim();
          if (!lbl && !url) continue;
          if (!url) {
            if (strictValidate) return { ok: false, error: `\u7B2C ${i + 1} \u6761\u76F8\u5173\u94FE\u63A5\u5C1A\u672A\u586B\u5199\u7F51\u9875\u5730\u5740` };
            continue;
          }
          if (!/^https?:\/\//i.test(url)) {
            if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
              if (strictValidate) return { ok: false, error: `\u7B2C ${i + 1} \u6761\u76F8\u5173\u94FE\u63A5\u4EC5\u652F\u6301 http:// \u6216 https:// \u7F51\u5740` };
              continue;
            }
            url = "https://" + url;
          }
          try {
            const u = new URL(url);
            if (u.protocol !== "http:" && u.protocol !== "https:" || !u.hostname || !u.hostname.includes(".")) {
              if (strictValidate) return { ok: false, error: `\u7B2C ${i + 1} \u6761\u76F8\u5173\u94FE\u63A5\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u586B\u5199\u5B8C\u6574\u57DF\u540D` };
              continue;
            }
          } catch (_) {
            if (strictValidate) return { ok: false, error: `\u7B2C ${i + 1} \u6761\u76F8\u5173\u94FE\u63A5\u683C\u5F0F\u65E0\u6548` };
            continue;
          }
          out.push({ label: lbl.slice(0, 28), url: url.slice(0, 320) });
        }
        return { ok: true, links: out.slice(0, MAX_RELATED_LINKS) };
      },
      setLinks(newLinks) {
        rows = Array.isArray(newLinks) ? newLinks.slice(0, MAX_RELATED_LINKS).map((x) => ({
          label: String(x && x.label || ""),
          url: String(x && x.url || "")
        })) : [];
        render();
      }
    };
    render();
    return api;
  }
  window.ToviRelatedLinksEditor = { create: createRelatedLinksEditor, MAX: MAX_RELATED_LINKS };
  let upLinksEditor = null;
  function formatTok(tok) {
    const t = String(tok || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    return t.length === 8 ? t.slice(0, 4) + "-" + t.slice(4) : t;
  }
  function renderVBadge(badge, compact) {
    if (!badge || !badge.tier) return "";
    const tier = Number(badge.tier || 0);
    const icMap = { 1: "badge_official", 2: "badge_core", 3: "badge_dev", 4: "badge_creator" };
    const ic = String(badge.icon || icMap[tier] || "badge_core");
    if (compact) {
      return `<span class="tovi-vbadge tier-${tier} compact icon-only" title="${escHtml(String(badge.label || badge.shortLabel || "\u8BA4\u8BC1"))}"><span class="tovi-ic" data-icon="${escHtml(ic)}" data-icon-size="15"></span></span>`;
    }
    const lbl = String(badge.label || "\u5B98\u65B9\u8BA4\u8BC1");
    const title = String(badge.desc || lbl);
    return `<span class="tovi-vbadge tier-${tier}" title="${escHtml(title)}"><span class="tovi-ic" data-icon="${escHtml(ic)}" data-icon-size="13"></span><span>${escHtml(lbl)}</span></span>`;
  }
  function normalizeTok(tok) {
    return String(tok || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  }
  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function(c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function applyTheme(dark, seed) {
    const html = document.documentElement;
    html.classList.remove("mdui-theme-light", "mdui-theme-dark");
    html.classList.add(dark ? "mdui-theme-dark" : "mdui-theme-light");
    localStorage.setItem(LS_THEME, dark ? "dark" : "light");
    const btn = $("theme-toggle-btn");
    if (btn) {
      const ic = btn.querySelector("[data-icon]");
      if (ic) {
        ic.setAttribute("data-icon", dark ? "light_mode" : "dark_mode");
        mountIcons(btn);
      }
    }
    if (seed && window.mdui && mdui.setColorScheme) {
      mdui.setColorScheme(seed);
      localStorage.setItem(LS_SEED, seed);
    }
  }
  function saveWatchState() {
    localStorage.setItem(LS_WATCHES, JSON.stringify(state.watches));
    localStorage.setItem(LS_ACTIVE, state.activeToken);
  }
  function loadWatchState() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_WATCHES) || "[]");
      state.watches = Array.isArray(raw) ? raw : [];
    } catch (e) {
      state.watches = [];
    }
    state.activeToken = localStorage.getItem(LS_ACTIVE) || (state.watches[0] ? state.watches[0].token : "");
  }
  function getActiveWatch() {
    return state.watches.find((w) => w.token === state.activeToken) || state.watches[0] || null;
  }
  function apiJson(url, opts) {
    return __async(this, null, function* () {
      opts = opts || {};
      const headers = Object.assign({}, opts.headers || {});
      if (state.activeToken) headers["X-Watch-Token"] = state.activeToken;
      const aw = getActiveWatch();
      if (aw && aw.sessionToken && !headers["X-Web-Session"]) {
        headers["X-Web-Session"] = aw.sessionToken;
      }
      const res = yield fetch(url, Object.assign({}, opts, { headers }));
      const data = yield res.json().catch(() => ({ ok: false, error: "\u54CD\u5E94\u89E3\u6790\u5931\u8D25" }));
      if (!res.ok && data && !data.error) data.error = "HTTP " + res.status;
      if (res.status === 403 && data && data.accountSuspended && data.suspension) {
        showAccountSuspendedScreen(data.suspension);
        return { status: res.status, data };
      }
      if (res.status === 401 && data && data.requireAuth && state.activeToken && url.indexOf("/api/v1/watch/bind") !== 0 && url.indexOf("/api/v1/watch/logout") !== 0) {
        if (!state._mfaPrompting) {
          state._mfaPrompting = true;
          snack(data.error || "\u5B89\u5168\u4F1A\u8BDD\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u5B8C\u6210\u9A8C\u8BC1");
          bindToken(state.activeToken).finally(() => {
            state._mfaPrompting = false;
          });
        }
      }
      return { status: res.status, data };
    });
  }
  function confirmAction(title, msg, onConfirm) {
    const dlg = $("dlg-confirm");
    dlg.setAttribute("headline", title || "\u8BF7\u786E\u8BA4");
    $("dlg-confirm-msg").textContent = msg || "";
    state.confirmCb = onConfirm;
    dlg.open = true;
  }
  const COVER_PRESETS = {
    sunset: "linear-gradient(135deg, #FF6B4A 0%, #D84326 48%, #6D28D9 100%)",
    aurora: "linear-gradient(135deg, #0EA5E9 0%, #10B981 55%, #0F766E 100%)",
    midnight: "linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #3B82F6 100%)",
    sakura: "linear-gradient(135deg, #FB7185 0%, #F472B6 50%, #A78BFA 100%)",
    forest: "linear-gradient(135deg, #065F46 0%, #059669 50%, #F59E0B 100%)"
  };
  const BG_COLOR_PALETTE = [
    "#0F172A",
    "#1E293B",
    "#18181B",
    "#1F1215",
    "#064E3B",
    "#0C4A6E",
    "#312E81",
    "#4C1D95",
    "#701A75",
    "#7C2D12",
    "#F8FAFC",
    "#FFF1F2"
  ];
  function applyWebAppearance(p) {
    p = p || {};
    const layer = $("tovi-bg-layer");
    const mode = p.webBgMode || "none";
    const val = p.webBgValue || "";
    const dim = p.webBgDim !== void 0 && p.webBgDim !== null ? Number(p.webBgDim) : 25;
    const blur = p.webGlassBlur !== void 0 && p.webGlassBlur !== null ? Number(p.webGlassBlur) : 12;
    const alpha = p.webCardOpacity !== void 0 && p.webCardOpacity !== null ? Number(p.webCardOpacity) : 92;
    document.documentElement.style.setProperty("--tovi-bg-dim", (Math.max(0, Math.min(75, dim)) / 100).toFixed(2));
    document.documentElement.style.setProperty("--tovi-glass-blur", blur + "px");
    document.documentElement.style.setProperty("--tovi-card-alpha", (Math.max(50, Math.min(100, alpha)) / 100).toFixed(2));
    if (layer) {
      if (mode === "preset") {
        layer.style.background = COVER_PRESETS[val] || COVER_PRESETS.aurora;
        layer.style.backgroundImage = COVER_PRESETS[val] || COVER_PRESETS.aurora;
      } else if (mode === "color" && val) {
        layer.style.backgroundImage = "none";
        layer.style.background = val;
      } else if (mode === "image" && val) {
        layer.style.background = "";
        layer.style.backgroundImage = `url("${val.replace(/"/g, "")}")`;
      } else {
        layer.style.background = "none";
        layer.style.backgroundImage = "none";
      }
    }
    const hasBg = mode !== "none" && !(mode === "image" && !val);
    document.body.classList.toggle("has-custom-bg", hasBg);
    const prefs = p.webPrefs || {};
    document.body.dataset.compact = prefs.compactCards ? "1" : "0";
    document.body.dataset.reduceMotion = prefs.reduceMotion ? "1" : "0";
    if (!state._prefsApplied && p && p.token) {
      state._prefsApplied = true;
      if (prefs.defaultSort) {
        state.lobbySort = prefs.defaultSort;
        if ($("lobby-sort")) $("lobby-sort").value = prefs.defaultSort;
      }
      if (prefs.pageSize) {
        const ps = Number(prefs.pageSize) || 20;
        if ([12, 20, 30, 40].includes(ps)) state.lobbyPageSize = ps;
      }
    }
  }
  function renderNavBadges() {
    const cnt = Number(state.unreadCount || 0);
    const txt = cnt > 99 ? "99+" : cnt > 0 ? String(cnt) : "";
    ["rail-msg-badge", "bar-msg-badge"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.textContent = txt;
      el.classList.toggle("hidden", cnt <= 0);
    });
  }
  function loadNotifications() {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        state.notifications = [];
        state.unreadCount = 0;
        state.announcementsMeta = null;
        renderNavBadges();
        return;
      }
      try {
        const { data } = yield apiJson("/api/v1/notifications?limit=60");
        if (data && data.ok) {
          state.notifications = Array.isArray(data.notifications) ? data.notifications : [];
          state.unreadCount = Number(data.unreadCount || 0);
          state.announcementsMeta = data.announcementsMeta || null;
          state.urgeMeta = data.urgeMeta || null;
          renderNavBadges();
        }
      } catch (e) {
      }
    });
  }
  function openNoticeReader(apiPath, fallbackActor, fallbackTime, onOpened) {
    return __async(this, null, function* () {
      const { data: bd } = yield apiJson(apiPath);
      const dlgN = $("dlg-notice-body");
      if (bd && bd.ok && dlgN) {
        dlgN.headline = bd.title || "\u7AD9\u5185\u4FE1";
        const actorStr = bd.actorName || fallbackActor || "Tovi\u5DE5\u4F5C\u5BA4";
        const timeStr = bd.createdAtText || fallbackTime || "";
        $("notice-body-meta").textContent = timeStr ? `${actorStr} \xB7 ${timeStr}` : actorStr;
        $("notice-body-text").textContent = bd.body || "";
        $("notice-body-close").onclick = () => {
          dlgN.open = false;
        };
        dlgN.open = true;
        if (typeof onOpened === "function") onOpened(bd);
      }
    });
  }
  function syncProfileUI() {
    const p = state.profile || {};
    const tok = state.activeToken || "";
    const topBtn = $("top-profile-btn");
    if (topBtn) topBtn.classList.toggle("hidden", !tok);
    const topSetBtn = $("top-settings-btn");
    if (topSetBtn) topSetBtn.classList.toggle("hidden", !tok);
    const topAv = $("top-profile-avatar");
    const topIc = $("top-profile-ic");
    const topNm = $("top-profile-name");
    if (topNm) topNm.textContent = p.nickname || (tok ? formatTok(tok) : "\u4E2A\u4EBA\u4E2D\u5FC3");
    if ($("prof-pwd-badge")) {
      $("prof-pwd-badge").textContent = p.hasPassword ? "\u5DF2\u8BBE\u7F6E \xB7 " + (p.accountName || "\u8D26\u53F7") : "\u672A\u8BBE\u7F6E";
    }
    if ($("prof-acc-name") && p.accountName && !$("prof-acc-name").value) {
      $("prof-acc-name").value = p.accountName;
    }
    if (topAv && topIc) {
      if (p.avatarUrl) {
        delete topAv.dataset.fbUsed;
        topAv.dataset.fb = p.avatarUrlFallback || "";
        topAv.src = p.avatarUrl;
        topAv.classList.remove("hidden");
        topIc.classList.add("hidden");
      } else {
        topAv.classList.add("hidden");
        topIc.classList.remove("hidden");
      }
    }
    const upAuth = $("up-author");
    if (upAuth && !upAuth.value && p.hasCustomNickname && p.nickname) {
      upAuth.value = p.nickname;
    }
    const dName = $("prof-display-name");
    if (dName) dName.textContent = p.nickname || "\u672A\u8BBE\u7F6E\u6635\u79F0";
    const wTok = $("prof-watch-tok");
    if (wTok) wTok.textContent = "\u7ED1\u5B9A\u8BC6\u522B\u7801\uFF08\u4EC5\u672C\u4EBA\u53EF\u89C1\uFF09\uFF1A" + (tok ? formatTok(tok) : "--");
    const nickInp = $("prof-nickname");
    if (nickInp && document.activeElement !== nickInp) {
      nickInp.value = p.hasCustomNickname ? p.nickname || "" : "";
    }
    const bioInp = $("prof-bio");
    if (bioInp && document.activeElement !== bioInp) {
      bioInp.value = p.bio || "";
    }
    const covBox = $("cover-preview-box");
    const covPreset = p.coverPreset || "sunset";
    if (covBox) {
      covBox.className = "creator-cover";
      if (p.coverUrl) {
        covBox.style.backgroundImage = `url("${String(p.coverUrl).replace(/"/g, "")}")`;
      } else {
        covBox.style.backgroundImage = "";
        covBox.classList.add("cover-preset-" + covPreset);
      }
    }
    document.querySelectorAll("#cover-preset-strip .preset-swatch").forEach((sw) => {
      sw.classList.toggle("active", !p.coverUrl && sw.dataset.coverPreset === covPreset);
    });
    state.draftWebBgMode = p.webBgMode || "none";
    state.draftWebBgValue = p.webBgValue || "aurora";
    state._syncingUI = true;
    clearTimeout(state._syncUITimer);
    state._syncUITimer = setTimeout(() => {
      state._syncingUI = false;
    }, 160);
    if ($("web-bg-mode-seg") && $("web-bg-mode-seg").value !== state.draftWebBgMode) {
      $("web-bg-mode-seg").value = state.draftWebBgMode;
    }
    document.querySelectorAll("#web-bg-preset-strip .preset-swatch").forEach((sw) => {
      sw.classList.toggle("active", state.draftWebBgMode === "preset" && sw.dataset.wbgPreset === state.draftWebBgValue);
    });
    const hexCur = /^#[0-9A-Fa-f]{6}$/.test(state.draftWebBgValue) ? state.draftWebBgValue.toUpperCase() : "#0F172A";
    if ($("web-bg-color-hex") && document.activeElement !== $("web-bg-color-hex")) {
      $("web-bg-color-hex").value = hexCur;
    }
    document.querySelectorAll("#web-bg-color-swatches .diy-sw-dot").forEach((sw) => {
      sw.classList.toggle("active", state.draftWebBgMode === "color" && sw.dataset.wbgCol === hexCur);
    });
    if ($("prof-show-following-sw")) $("prof-show-following-sw").checked = Boolean(p.showFollowingPublic);
    if ($("prof-show-followers-sw")) $("prof-show-followers-sw").checked = p.showFollowersPublic !== false;
    const dimV = p.webBgDim !== void 0 && p.webBgDim !== null ? Number(p.webBgDim) : 25;
    const blurV = p.webGlassBlur !== void 0 && p.webGlassBlur !== null ? Number(p.webGlassBlur) : 12;
    const alphaV = p.webCardOpacity !== void 0 && p.webCardOpacity !== null ? Number(p.webCardOpacity) : 92;
    if ($("web-bg-dim")) $("web-bg-dim").value = dimV;
    if ($("web-bg-dim-val")) $("web-bg-dim-val").textContent = dimV + "%";
    if ($("web-glass-blur")) $("web-glass-blur").value = blurV;
    if ($("web-blur-val")) $("web-blur-val").textContent = blurV + "px";
    if ($("web-card-opacity")) $("web-card-opacity").value = alphaV;
    if ($("web-alpha-val")) $("web-alpha-val").textContent = alphaV + "%";
    if ($("set-theme-dark-sw")) $("set-theme-dark-sw").checked = document.documentElement.classList.contains("mdui-theme-dark");
    const curSeed = (localStorage.getItem(LS_SEED) || "#D84326").toUpperCase();
    document.querySelectorAll("#set-seed-strip .preset-swatch").forEach((sw) => {
      sw.classList.toggle("active", (sw.dataset.setSeed || "").toUpperCase() === curSeed);
    });
    const prefs = p.webPrefs || {};
    if ($("pref-default-sort")) $("pref-default-sort").value = prefs.defaultSort || "default";
    if ($("pref-page-size")) $("pref-page-size").value = String(prefs.pageSize || 20);
    if ($("pref-compact-cards")) $("pref-compact-cards").checked = Boolean(prefs.compactCards);
    if ($("pref-reduce-motion")) $("pref-reduce-motion").checked = Boolean(prefs.reduceMotion);
    applyWebAppearance(p);
    const avImg = $("prof-avatar-img");
    const avPh = $("prof-avatar-ph");
    if (avImg && avPh) {
      if (p.avatarUrl) {
        delete avImg.dataset.fbUsed;
        avImg.dataset.fb = p.avatarUrlFallback || "";
        avImg.src = p.avatarUrl;
        avImg.classList.remove("hidden");
        avPh.classList.add("hidden");
      } else {
        avImg.classList.add("hidden");
        avPh.classList.remove("hidden");
      }
    }
    const hfOv = $("prof-hf-ov");
    if (hfOv) {
      if (p.headframeUrl) {
        hfOv.src = p.headframeUrl;
        hfOv.classList.remove("hidden");
      } else {
        hfOv.classList.add("hidden");
      }
    }
    const emInp = $("prof-email");
    if (emInp && document.activeElement !== emInp && p.qqEmail) emInp.value = p.qqEmail;
    const emBadge = $("prof-email-badge");
    if (emBadge) {
      emBadge.textContent = p.emailVerified ? "\u5DF2\u9A8C\u8BC1" : "\u672A\u9A8C\u8BC1";
      emBadge.style.color = p.emailVerified ? "#10B981" : "";
    }
    const tfaBadge = $("prof-2fa-badge");
    const offBox = $("prof-2fa-off-box");
    const onBox = $("prof-2fa-on-box");
    const enabled = Boolean(p.totpEnabled);
    if (tfaBadge) {
      tfaBadge.textContent = enabled ? "\u5DF2\u5F00\u542F" : "\u672A\u5F00\u542F";
      tfaBadge.style.color = enabled ? "#10B981" : "";
    }
    if (offBox) offBox.classList.toggle("hidden", enabled);
    if (onBox) onBox.classList.toggle("hidden", !enabled);
    if (enabled && $("prof-2fa-setup-area")) {
      $("prof-2fa-setup-area").classList.add("hidden");
    }
    const secSum = $("prof-sec-summary");
    if (secSum) {
      if (p.emailVerified && enabled) {
        secSum.textContent = "\u5F53\u524D\u767B\u5F55\u4FDD\u62A4\uFF1AQQ \u90AE\u7BB1\u9A8C\u8BC1 + 2FA \u53CC\u91CD\u9A8C\u8BC1\u5DF2\u5F00\u542F\uFF08\u9000\u51FA\u540E\u91CD\u7ED1\u9700\u53CC\u91CD\u6821\u9A8C\uFF09";
      } else if (p.emailVerified) {
        secSum.textContent = "\u5F53\u524D\u767B\u5F55\u4FDD\u62A4\uFF1AQQ \u90AE\u7BB1\u9A8C\u8BC1\u5DF2\u5F00\u542F\uFF08\u9000\u51FA\u540E\u91CD\u7ED1\u9700\u90AE\u7BB1\u9A8C\u8BC1\u7801\uFF09";
      } else if (enabled) {
        secSum.textContent = "\u5F53\u524D\u767B\u5F55\u4FDD\u62A4\uFF1A2FA \u4E24\u6B65\u9A8C\u8BC1\u5DF2\u5F00\u542F\uFF08\u9000\u51FA\u540E\u91CD\u7ED1\u9700\u52A8\u6001\u7801\uFF09";
      } else {
        secSum.textContent = "\u5F53\u524D\u767B\u5F55\u4FDD\u62A4\uFF1A\u672A\u5F00\u542F\uFF08\u5EFA\u8BAE\u7ED1\u5B9A QQ \u90AE\u7BB1\u6216\u5F00\u542F 2FA\uFF0C\u9000\u51FA\u91CD\u7ED1\u65F6\u5C06\u5F3A\u5236\u6821\u9A8C\uFF09";
      }
    }
  }
  function loadProfile() {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        state.profile = null;
        syncProfileUI();
        return;
      }
      try {
        const { data } = yield apiJson("/api/v1/profile");
        if (data && data.ok && data.profile) {
          state.profile = data.profile;
          if (data.publicId || data.profile.publicId) {
            state.activePublicId = String(data.publicId || data.profile.publicId || "");
          }
          syncProfileUI();
          if (window.ToviCreditLegal && window.ToviCreditLegal.refreshBalance) {
            window.ToviCreditLegal.refreshBalance();
          }
        }
      } catch (e) {
      }
    });
  }
  window.__TOVI_AUTH_HEADERS__ = function() {
    const h = {};
    if (state.activeToken) h["X-Watch-Token"] = state.activeToken;
    const aw = getActiveWatch();
    if (aw && aw.sessionToken) h["X-Web-Session"] = aw.sessionToken;
    return h;
  };
  window.__TOVI_APP_STATE__ = {
    get activeWatch() {
      const aw = getActiveWatch();
      const p = state.profile || {};
      if (!aw) return null;
      return {
        watch_token: aw.token,
        watch_id: aw.watchId || aw.token,
        nickname: p.nickname || aw.alias || "",
        device_model: aw.model || p.deviceModel || "",
        avatar_url: p.avatarUrl || ""
      };
    }
  };
  function isAuthenticated() {
    if (!state.watches || !state.watches.length || !state.activeToken) return false;
    const valid = state.watches.filter((w) => w && w.token && !w._needsReauth);
    return valid.length > 0;
  }
  function enforceAuthGate(msg) {
    state.guestSandbox = false;
    syncShellVisibility();
    if (msg) snack(msg);
  }
  function syncShellVisibility() {
    const hasWatch = isAuthenticated();
    const guestSb = !hasWatch && state.guestSandbox;
    $("bind-gate").classList.toggle("hidden", hasWatch || guestSb);
    const shell = $("app-shell");
    shell.classList.toggle("hidden", !hasWatch && !guestSb);
    if (guestSb) shell.setAttribute("data-guest-sandbox", "1");
    else shell.removeAttribute("data-guest-sandbox");
    if ($("sb-guest-banner")) $("sb-guest-banner").classList.toggle("hidden", !guestSb);
    if ($("nav-rail")) $("nav-rail").classList.toggle("hidden", !hasWatch || guestSb);
    if ($("nav-bar")) $("nav-bar").classList.toggle("hidden", !hasWatch || guestSb);
    const topChannel = document.querySelector(".topbar-channel");
    if (topChannel) topChannel.classList.toggle("hidden", !hasWatch);
    $("active-watch-chip").classList.toggle("hidden", !hasWatch);
    $("top-bind-btn").classList.toggle("hidden", !hasWatch);
    if ($("top-credit-btn")) $("top-credit-btn").classList.toggle("hidden", !hasWatch);
    if ($("top-profile-btn")) $("top-profile-btn").classList.toggle("hidden", !hasWatch);
    if ($("top-settings-btn")) $("top-settings-btn").classList.toggle("hidden", !hasWatch);
    if (!hasWatch) {
      document.querySelectorAll(".view-pane").forEach((el) => {
        el.classList.toggle("hidden", !(guestSb && el.id === "view-sandbox"));
      });
      if (guestSb) state.view = "sandbox";
    }
    if (hasWatch) {
      state.guestSandbox = false;
      const aw = getActiveWatch();
      if (aw) {
        state.activeToken = aw.token;
        $("active-watch-label").textContent = aw.alias + " (" + formatTok(aw.token) + ")";
      }
      renderWatchChecklists();
    }
    syncProfileUI();
  }
  function refreshAllBoundWatches() {
    return __async(this, null, function* () {
      if (!state.watches.length) return;
      const updated = [];
      for (const w of state.watches) {
        try {
          const { status, data } = yield apiJson("/api/v1/watch/bind", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: w.token, sessionToken: w.sessionToken || "" })
          });
          if (data && data.ok && data.watch) {
            updated.push(Object.assign({}, data.watch, { sessionToken: data.sessionToken || w.sessionToken || "" }));
          } else if (data && data.requireAuth) {
            updated.push(Object.assign({}, w, { _needsReauth: true }));
          } else if (!status || status >= 500) {
            updated.push(w);
          }
        } catch (e) {
          updated.push(w);
        }
      }
      state.watches = updated;
      if (!getActiveWatch()) state.activeToken = updated[0] ? updated[0].token : "";
      saveWatchState();
      syncShellVisibility();
      if (state.watches.length) {
        yield Promise.all([loadFavorites(), loadProfile(), loadNotifications()]);
      } else {
        state.profile = null;
        state.favorites = [];
        state.notifications = [];
        state.unreadCount = 0;
        state._prefsApplied = false;
        syncProfileUI();
        renderNavBadges();
      }
    });
  }
  function loadFavorites() {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        state.favorites = [];
        return;
      }
      try {
        const { data } = yield apiJson(`/api/v1/watch/${encodeURIComponent(state.activeToken)}/favorites`);
        if (data && data.ok && Array.isArray(data.favorites)) {
          state.favorites = data.favorites;
          if (state.view === "lobby") renderLobbyCats();
        }
      } catch (e) {
      }
    });
  }
  function openBindVerifyDialog(ch, rawToken) {
    state.loginChallenge = Object.assign({ token: rawToken }, ch);
    clearInterval(state.bvEmailTimer);
    state.bvEmailCooldown = 0;
    const sendBtn = $("bv-email-send-btn");
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.loading = false;
      sendBtn.textContent = "\u53D1\u9001\u9A8C\u8BC1\u7801";
    }
    const hint = $("bv-token-hint");
    if (hint) {
      const disp = String(ch.watchName || ch.publicId || formatTok(ch.token || rawToken) || "").trim();
      hint.textContent = disp ? `\u624B\u8868\u8D26\u53F7\u300C${disp}\u300D\u5DF2\u5F00\u542F\u5B89\u5168\u4FDD\u62A4\uFF0C\u8BF7\u5148\u5B8C\u6210\u4EE5\u4E0B\u9A8C\u8BC1\u540E\u518D\u767B\u5F55\u3002` : "\u8BE5\u624B\u8868\u8D26\u53F7\u5DF2\u5F00\u542F\u5B89\u5168\u4FDD\u62A4\uFF0C\u8BF7\u5148\u5B8C\u6210\u4EE5\u4E0B\u9A8C\u8BC1\u540E\u518D\u767B\u5F55\u3002";
    }
    if ($("bv-email-box")) $("bv-email-box").classList.toggle("hidden", !ch.requireEmail);
    if ($("bv-email-masked")) $("bv-email-masked").textContent = ch.maskedEmail || "";
    if ($("bv-email-code")) $("bv-email-code").value = "";
    if ($("bv-totp-box")) $("bv-totp-box").classList.toggle("hidden", !ch.requireTotp);
    if ($("bv-totp-code")) $("bv-totp-code").value = "";
    if ($("dlg-bind") && $("dlg-bind").open) $("dlg-bind").open = false;
    const dlg = $("dlg-bind-verify");
    if (dlg) {
      dlg.open = true;
      mountIcons(dlg);
    }
  }
  function completeBindSuccess(watch, sessionToken) {
    return __async(this, null, function* () {
      const entry = Object.assign({}, watch, { sessionToken: sessionToken || "" });
      const idx = state.watches.findIndex((x) => x.token === watch.token);
      if (idx >= 0) state.watches[idx] = entry;
      else state.watches.unshift(entry);
      state.activeToken = watch.token;
      saveWatchState();
      syncShellVisibility();
      if ($("dlg-bind")) $("dlg-bind").open = false;
      if ($("dlg-bind-verify")) $("dlg-bind-verify").open = false;
      snack("\u5DF2\u7ED1\u5B9A\u624B\u8868\uFF1A" + watch.alias);
      yield Promise.all([loadFavorites(), loadProfile(), loadNotifications()]);
      yield loadMeta();
      if (state.studio) {
        state.studio.renderWatchChecklists();
        state.studio.refreshDraftCount();
      }
      switchView(state.view || "lobby");
      return true;
    });
  }
  function bindByQrTicket(ticket) {
    return __async(this, null, function* () {
      const t = String(ticket || "").trim();
      if (!t) {
        snack("\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 1 \u5206\u949F\u52A8\u6001\u4E8C\u7EF4\u7801\uFF0C\u8BF7\u91CD\u65B0\u626B\u63CF\u624B\u8868\u5C4F\u5E55");
        return false;
      }
      const { data } = yield apiJson("/api/v1/watch/bind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrTicket: t })
      });
      if (data && data.requireAuth && data.challengeId) {
        openBindVerifyDialog(data, "");
        return false;
      }
      if (!data || !data.ok || !data.watch) {
        snack(data && data.error || "\u4E8C\u7EF4\u7801\u5DF2\u8FC7\u671F\u6216\u65E0\u6548\uFF0C\u8BF7\u7B49\u5F85\u624B\u8868\u5237\u65B0\u540E\u91CD\u8BD5");
        return false;
      }
      return yield completeBindSuccess(data.watch, data.sessionToken || "");
    });
  }
  function loginByPassword(account, password) {
    return __async(this, null, function* () {
      const acc = String(account || "").trim();
      const pwd = String(password || "");
      if (!acc || !pwd) {
        snack("\u8BF7\u8F93\u5165\u767B\u5F55\u8D26\u53F7\u548C\u5BC6\u7801");
        return false;
      }
      const { data } = yield apiJson("/api/v1/auth/password-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: acc, password: pwd })
      });
      if (data && data.requireAuth && data.challengeId) {
        openBindVerifyDialog(data, "");
        return false;
      }
      if (!data || !data.ok || !data.watch) {
        snack(data && data.error || "\u8D26\u53F7\u6216\u5BC6\u7801\u9519\u8BEF");
        return false;
      }
      return yield completeBindSuccess(data.watch, data.sessionToken || "");
    });
  }
  let _watchLoginPollTimer = null;
  function stopWatchLoginPoll() {
    if (_watchLoginPollTimer) {
      clearInterval(_watchLoginPollTimer);
      _watchLoginPollTimer = null;
    }
  }
  function requestWatchTokenLogin(rawTok, statusEl, triggerBtn) {
    return __async(this, null, function* () {
      stopWatchLoginPoll();
      const tok = normalizeTok(rawTok);
      if (tok.length !== 8) {
        snack("\u8BF7\u8F93\u5165\u5B8C\u6574\u7684 8 \u4F4D\u624B\u8868\u8BC6\u522B\u4EE4\u724C\u7801\uFF08\u4F8B\u5982 AB12-CD34\uFF09");
        return false;
      }
      if (triggerBtn) triggerBtn.loading = true;
      try {
        const { data } = yield apiJson("/api/v1/auth/watch-login/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tok })
        });
        if (!data || !data.ok || !data.reqId) {
          snack(data && data.error || "\u53D1\u9001\u6388\u6743\u8BF7\u6C42\u5931\u8D25");
          return false;
        }
        const reqId = data.reqId;
        let left = Number(data.expiresIn || 90);
        if (statusEl) {
          statusEl.classList.remove("hidden");
          statusEl.textContent = `\u5DF2\u5411\u624B\u8868\u53D1\u9001\u6388\u6743\u8BF7\u6C42\uFF0C\u8BF7\u786E\u4FDD\u624B\u8868\u5DF2\u6253\u5F00 Tovi Play \u5E76\u70B9\u51FB\u786E\u8BA4\uFF08\u5269\u4F59 ${left} \u79D2\uFF09...`;
        }
        snack("\u6388\u6743\u8BF7\u6C42\u5DF2\u53D1\u9001\uFF0C\u8BF7\u5728\u624B\u8868 Tovi Play \u5185\u70B9\u51FB\u786E\u8BA4");
        _watchLoginPollTimer = setInterval(() => __async(null, null, function* () {
          left -= 2;
          if (left <= 0) {
            stopWatchLoginPoll();
            if (statusEl) statusEl.textContent = "\u624B\u8868\u6388\u6743\u5DF2\u8D85\u65F6\uFF0C\u8BF7\u786E\u8BA4\u624B\u8868\u5DF2\u6253\u5F00 Tovi Play \u540E\u91CD\u8BD5\u3002";
            return;
          }
          const res = yield apiJson(`/api/v1/auth/watch-login/poll?reqId=${encodeURIComponent(reqId)}&token=${encodeURIComponent(tok)}`);
          const d = res && res.data;
          if (!d) return;
          if (d.status === "pending") {
            if (statusEl) statusEl.textContent = d.message || `\u7B49\u5F85\u624B\u8868\u786E\u8BA4\uFF08\u5269\u4F59 ${left} \u79D2\uFF09...`;
            return;
          }
          stopWatchLoginPoll();
          if (d.requireAuth && d.challengeId) {
            if (statusEl) statusEl.textContent = "\u624B\u8868\u5DF2\u786E\u8BA4\uFF0C\u8BF7\u7EE7\u7EED\u5B8C\u6210\u90AE\u7BB1 / 2FA \u4E8C\u6B21\u9A8C\u8BC1";
            openBindVerifyDialog(d, "");
            return;
          }
          if (d.ok && d.watch) {
            if (statusEl) statusEl.classList.add("hidden");
            yield completeBindSuccess(d.watch, d.sessionToken || "");
            return;
          }
          if (statusEl) statusEl.textContent = d.error || "\u624B\u8868\u7AEF\u672A\u901A\u8FC7\u672C\u6B21\u767B\u5F55\u6388\u6743";
          snack(d.error || "\u624B\u8868\u7AEF\u672A\u901A\u8FC7\u672C\u6B21\u767B\u5F55\u6388\u6743");
        }), 2e3);
        return true;
      } finally {
        if (triggerBtn) triggerBtn.loading = false;
      }
    });
  }
  function openHeadframePickerDialog() {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868");
        return;
      }
      const dlg = $("dlg-headframe");
      const grid = $("dlg-hf-grid");
      if (!dlg || !grid) return;
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;opacity:.7;">\u6B63\u5728\u52A0\u8F7D\u5546\u5E97\u5934\u50CF\u6846...</div>`;
      dlg.open = true;
      const { data } = yield apiJson("/api/v1/headframes");
      const items = data && data.items || [];
      const curId = state.profile && state.profile.headframeId || "";
      const myAv = state.profile && state.profile.avatarUrl || "/assets/logo_128.png";
      if (!items.length) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;opacity:.7;">\u6682\u65E0\u53EF\u7528\u5934\u50CF\u6846</div>`;
        return;
      }
      grid.innerHTML = items.map((hf) => `
      <div class="tovi-hf-card ${curId === hf.id ? "active" : ""}" data-hf-id="${escHtml(hf.id)}">
        <div class="tovi-hf-prev">
          <img class="hf-base" src="${escHtml(myAv)}" alt="" />
          <img class="tovi-hf-ov" src="${escHtml(hf.frameUrl)}" alt="" />
        </div>
        <div class="tovi-hf-name">${escHtml(hf.name)}</div>
      </div>
    `).join("");
      grid.querySelectorAll(".tovi-hf-card").forEach((card) => {
        card.addEventListener("click", () => __async(null, null, function* () {
          const hid = card.dataset.hfId;
          const r = yield apiJson("/api/v1/profile/headframe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: hid, source: "manual" })
          });
          if (r.data && r.data.ok) {
            if (r.data.profile) {
              state.profile = Object.assign({}, state.profile || {}, r.data.profile);
              renderProfileUI();
            }
            snack(r.data.message || "\u5934\u50CF\u6846\u5DF2\u66F4\u65B0");
            dlg.open = false;
            if (state.view === "author" && state.authorToken) openAuthorProfile(state.authorToken, state.authorTab);
          } else {
            snack(r.data && r.data.error || "\u4F69\u6234\u5931\u8D25");
          }
        }));
      });
    });
  }
  function bindToken(rawToken) {
    return __async(this, null, function* () {
      return yield requestWatchTokenLogin(rawToken, $("gate-tok-status"), $("gate-tok-req-btn"));
    });
  }
  function logoutWatch(tok, silent) {
    return __async(this, null, function* () {
      const target = normalizeTok(tok);
      const w = state.watches.find((x) => x.token === target);
      const sid = w ? w.sessionToken || "" : "";
      try {
        yield apiJson("/api/v1/watch/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: target, sessionToken: sid })
        });
      } catch (e) {
      }
      state.watches = state.watches.filter((x) => x.token !== target);
      if (state.activeToken === target) {
        state.activeToken = state.watches[0] ? state.watches[0].token : "";
      }
      if (!state.activeToken) {
        state.profile = null;
        state.favorites = [];
        state.notifications = [];
        state.unreadCount = 0;
        state._prefsApplied = false;
        if (state.studio) state.studio.clearLineage();
        renderNavBadges();
      }
      saveWatchState();
      syncShellVisibility();
      syncProfileUI();
      if (state.watches.length) {
        yield Promise.all([loadFavorites(), loadProfile(), loadNotifications()]);
        if (state.view === "settings" && state.settingsSection === "watches") renderWatchesView();
      }
      if (!silent) {
        snack("\u5DF2\u5B89\u5168\u9000\u51FA\u767B\u5F55\uFF0C\u4E0B\u6B21\u7ED1\u5B9A\u9700\u91CD\u65B0\u9A8C\u8BC1");
      }
    });
  }
  function renderLevelPill(lvObj, compact) {
    if (!lvObj || !lvObj.level) return "";
    const lv = Math.max(1, Math.min(6, Number(lvObj.level) || 1));
    return `<span class="lv-badge lv-${lv}${compact ? " compact" : ""}" title="\u6D3B\u8DC3\u7EAA\u5FF5\u7B49\u7EA7\uFF08Lv${lv} \xB7 ${Number(lvObj.xp || 0)} \u7ECF\u9A8C\uFF09\uFF0C\u65E0\u4EFB\u4F55\u9644\u52A0\u7279\u6743">Lv${lv}</span>`;
  }
  function renderAboutVersion() {
    const el = $("about-app-ver");
    if (!el) return;
    const rpk = state.meta && state.meta.rpk;
    if (rpk && rpk.versionName) {
      const ch = rpk.releaseChannelLabel || (rpk.isBeta ? "\u6D4B\u8BD5\u7248" : "\u6B63\u5F0F\u7248");
      el.textContent = `v${rpk.versionName} \xB7 ${ch}`;
    } else {
      el.textContent = "\u7248\u672C\u83B7\u53D6\u4E2D\u2026";
    }
  }
  function setSettingsSection(sec) {
    renderAboutVersion();
    const valid = ["account", "appearance", "store", "security", "watches", "client", "device", "about"];
    const target = valid.includes(sec) ? sec : "account";
    state.settingsSection = target;
    document.querySelectorAll("#settings-nav-list .settings-nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setSec === target);
    });
    valid.forEach((s) => {
      const el = $("set-sec-" + s);
      if (el) el.classList.toggle("hidden", s !== target);
    });
    if (target === "watches") renderWatchesView();
    else if (target === "client") renderAppView();
    else if (target === "security") {
      loadBindingStatus();
      if (window.ToviLoadQqBotCard) window.ToviLoadQqBotCard();
    } else if (target === "account" || target === "appearance") loadProfile();
    else if (target === "device" && window.ToviPlayUI && window.ToviPlayUI.loadDeviceInfo) window.ToviPlayUI.loadDeviceInfo();
  }
  function loadBindingStatus() {
    return __async(this, null, function* () {
      const el = $("set-bound-summary");
      if (!el || !state.activeToken) return;
      try {
        const { data } = yield apiJson("/api/v1/watch/binding-status");
        if (data && data.ok) {
          const cnt = Number(data.deviceCount || 0);
          el.textContent = cnt > 0 ? `\u5F53\u524D\u5171\u6709 ${cnt} \u53F0\u7F51\u9875\u8BBE\u5907\u7ED1\u5B9A\u6B64\u624B\u8868` : "\u5F53\u524D\u6682\u65E0\u6D3B\u8DC3\u7F51\u9875\u7AEF\u4F1A\u8BDD";
        }
      } catch (e) {
      }
    });
  }
  function openAuthorProfile(token, initialTab) {
    if (!isAuthenticated()) {
      enforceAuthGate("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7\u540E\u518D\u67E5\u770B\u4F5C\u8005\u4E3B\u9875");
      return;
    }
    const aid = String(token || "OFFICIAL").trim() || "OFFICIAL";
    if (state.activeToken && aid === state.activeToken || state.activePublicId && aid === state.activePublicId) {
      state.myProfileTab = initialTab || "works";
      switchView("profile");
      return;
    }
    state.authorViewToken = aid;
    state.authorViewTab = initialTab || "works";
    switchView("author");
  }
  function renderUserRelGrid(container, users, emptyText) {
    if (!container) return;
    if (!users || !users.length) {
      container.innerHTML = `<div style="padding:32px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(emptyText || "\u6682\u65E0\u6570\u636E")}</div>`;
      return;
    }
    const grid = document.createElement("div");
    grid.className = "user-rel-grid";
    users.forEach((u) => {
      const card = document.createElement("div");
      card.className = "user-rel-card";
      const av = u.avatarUrl ? `<img src="${escHtml(u.avatarUrl)}" data-fb="${escHtml(u.avatarUrlFallback || "")}" alt="" />` : `<span class="tovi-ic" data-icon="user" data-icon-size="22"></span>`;
      const hfOv = u.headframeUrl ? `<img class="tovi-hf-ov" src="${escHtml(u.headframeUrl)}" alt="" />` : "";
      const followBtnHtml = u.isSelf || u.accountSuspended && !u.isFollowing ? "" : `<mdui-button class="urel-fbtn" variant="${u.isFollowing ? "tonal" : "filled"}" size="small">${u.isFollowing ? "\u5DF2\u5173\u6CE8" : "\u5173\u6CE8"}</mdui-button>`;
      const uBadgeHtml = u.accountSuspended ? "" : renderVBadge(u.badge, true);
      const uSubText = u.accountSuspended ? u.bio || "\u8BE5\u8D26\u53F7\u56E0\u8FDD\u53CD\u793E\u533A\u89C4\u5B9A\u5DF2\u88AB\u5C01\u7981" : u.bio || "\u7C89\u4E1D " + Number(u.followersCount || 0);
      card.innerHTML = `
        <div class="user-rel-av${u.accountSuspended ? " is-suspended-av" : ""}">${av}${hfOv}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:4px;min-width:0;font-size:14px;font-weight:700;"><span class="tovi-name-ellipsis">${escHtml(u.nickname || "Tovi \u521B\u4F5C\u8005")}</span>${uBadgeHtml}</div>
          <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(uSubText)}</div>
        </div>
        ${followBtnHtml}
      `;
      card.addEventListener("click", () => openAuthorProfile(u.token));
      const fbtn = card.querySelector(".urel-fbtn");
      if (fbtn) {
        fbtn.addEventListener("click", (ev) => __async(null, null, function* () {
          ev.stopPropagation();
          const { data } = yield apiJson(`/api/v1/authors/${encodeURIComponent(u.token)}/follow`, { method: "POST" });
          if (data && data.ok) {
            u.isFollowing = Boolean(data.following);
            fbtn.setAttribute("variant", u.isFollowing ? "tonal" : "filled");
            fbtn.textContent = u.isFollowing ? "\u5DF2\u5173\u6CE8" : "\u5173\u6CE8";
            snack(u.isFollowing ? "\u5DF2\u5173\u6CE8 " + (u.nickname || "\u8BE5\u4F5C\u8005") : "\u5DF2\u53D6\u6D88\u5173\u6CE8");
          } else if (data && data.error) {
            snack(data.error);
          }
        }));
      }
      grid.appendChild(card);
    });
    container.innerHTML = "";
    container.appendChild(grid);
    mountIcons(grid);
  }
  function loadAuthorSubTab(prefix, token, tab, worksCache) {
    return __async(this, null, function* () {
      const contentEl = $(prefix === "my" ? "prof-social-content" : "auth-social-content");
      const tabsEl = $(prefix === "my" ? "prof-social-tabs" : "auth-social-tabs");
      if (!contentEl) return;
      if (tabsEl && tabsEl.value !== tab) {
        tabsEl._syncingTabs = true;
        tabsEl.value = tab;
        requestAnimationFrame(() => setTimeout(() => {
          tabsEl._syncingTabs = false;
        }, 60));
      }
      if (prefix === "my") state.myProfileTab = tab;
      else state.authorViewTab = tab;
      if (tab === "works") {
        const works = Array.isArray(worksCache) ? worksCache : [];
        const rpkWorks = tabsEl && Array.isArray(tabsEl._rpkWorksCache) ? tabsEl._rpkWorksCache : [];
        const curStoreTab = tabsEl && tabsEl._worksStoreTab || "rpk";
        contentEl.innerHTML = "";
        const swBar = document.createElement("div");
        swBar.className = "tp-dual-subbar";
        swBar.innerHTML = `
        <button type="button" class="tp-dual-subbtn ${curStoreTab === "rpk" ? "active" : ""}" data-ws="rpk">RPK \u5E94\u7528 (${rpkWorks.length})</button>
        <button type="button" class="tp-dual-subbtn ${curStoreTab === "theme" ? "active" : ""}" data-ws="theme">\u4E3B\u9898\u4F5C\u54C1 (${works.length})</button>
      `;
        contentEl.appendChild(swBar);
        swBar.querySelectorAll(".tp-dual-subbtn").forEach((b) => {
          b.onclick = () => {
            if (tabsEl) tabsEl._worksStoreTab = b.dataset.ws;
            loadAuthorSubTab(prefix, token, "works", works);
          };
        });
        if (curStoreTab === "rpk") {
          if (!rpkWorks.length) {
            const emptyR = document.createElement("div");
            emptyR.className = "surface-panel";
            emptyR.style.cssText = "align-items:center;text-align:center;padding:30px 20px;";
            emptyR.innerHTML = `
            <div style="font-size:14.5px;font-weight:700;">\u6682\u65E0\u5DF2\u4E0A\u67B6\u7684 RPK \u5FEB\u5E94\u7528</div>
            ${works.length > 0 ? `<div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u8BE5\u521B\u4F5C\u8005\u5DF2\u53D1\u5E03 ${works.length} \u4E2A\u4E3B\u9898\u4F5C\u54C1</div>
                 <mdui-button class="tp-jump-theme-btn" variant="tonal" size="small">\u67E5\u770B Ta \u7684 ${works.length} \u4E2A\u4E3B\u9898\u4F5C\u54C1</mdui-button>` : `<div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u8BE5\u521B\u4F5C\u8005\u6682\u672A\u53D1\u5E03\u5FEB\u5E94\u7528</div>`}
          `;
            contentEl.appendChild(emptyR);
            const jb = emptyR.querySelector(".tp-jump-theme-btn");
            if (jb) {
              jb.onclick = () => {
                if (tabsEl) tabsEl._worksStoreTab = "theme";
                loadAuthorSubTab(prefix, token, "works", works);
              };
            }
            return;
          }
          const rgrid = document.createElement("div");
          rgrid.className = "item-grid";
          rpkWorks.forEach((a) => {
            rgrid.appendChild(createResourceCard(a));
          });
          contentEl.appendChild(rgrid);
          return;
        }
        if (!works.length) {
          if (prefix === "my") {
            const emp = document.createElement("div");
            emp.innerHTML = `
            <div class="surface-panel" style="align-items:center;text-align:center;padding:34px 20px;">
              <div style="font-size:15px;font-weight:700;">\u8FD8\u6CA1\u6709\u53D1\u5E03\u8FC7\u4E3B\u9898\u4F5C\u54C1</div>
              <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">\u5728\u521B\u4F5C\u5DE5\u574A\u5236\u4F5C\u8868\u76D8\u6216\u4E0A\u4F20\u5B57\u4F53/\u58C1\u7EB8\uFF0C\u53D1\u5E03\u540E\u5C06\u5C55\u793A\u5728\u4E2A\u4EBA\u4E3B\u9875</div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px;">
                <mdui-button id="my-empty-diy" variant="filled">\u8FDB\u5165\u521B\u4F5C\u5DE5\u574A</mdui-button>
                <mdui-button id="my-empty-up" variant="tonal">\u4E0A\u4F20\u4F5C\u54C1</mdui-button>
              </div>
            </div>
          `;
            contentEl.appendChild(emp);
            if ($("my-empty-diy")) $("my-empty-diy").addEventListener("click", () => switchView("diy"));
            if ($("my-empty-up")) $("my-empty-up").addEventListener("click", () => switchView("upload"));
          } else {
            const emp = document.createElement("div");
            emp.style.cssText = "padding:36px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));";
            emp.textContent = "\u6682\u65E0\u516C\u5F00\u53D1\u5E03\u7684\u4E3B\u9898\u4F5C\u54C1";
            contentEl.appendChild(emp);
          }
          return;
        }
        const grid = document.createElement("div");
        grid.className = "item-grid";
        works.forEach((it) => grid.appendChild(createResourceCard(it)));
        contentEl.appendChild(grid);
        return;
      }
      contentEl.innerHTML = `<div style="padding:32px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u52A0\u8F7D\u5217\u8868...</div>`;
      const ep = tab === "following" ? "following" : "followers";
      const { status, data } = yield apiJson(`/api/v1/authors/${encodeURIComponent(token)}/${ep}`);
      if (status === 403 || data && data.private) {
        contentEl.innerHTML = `<div class="surface-panel" style="padding:28px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(data && data.error || "\u8BE5\u521B\u4F5C\u8005\u672A\u516C\u5F00\u6B64\u5217\u8868")}</div>`;
        return;
      }
      const users = data && data.ok && Array.isArray(data.users) ? data.users : [];
      renderUserRelGrid(contentEl, users, tab === "following" ? "\u6682\u672A\u5173\u6CE8\u4EFB\u4F55\u521B\u4F5C\u8005" : "\u6682\u65F6\u8FD8\u6CA1\u6709\u7C89\u4E1D");
    });
  }
  function loadAuthorView(prefix, token, tab) {
    return __async(this, null, function* () {
      const heroEl = $(prefix === "my" ? "my-creator-hero" : "auth-creator-hero");
      const contentEl = $(prefix === "my" ? "prof-social-content" : "auth-social-content");
      if (!heroEl || !contentEl) return;
      if (!token) {
        heroEl.innerHTML = "";
        contentEl.innerHTML = `<div style="padding:36px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868</div>`;
        return;
      }
      heroEl.innerHTML = `<div class="creator-hero"><div style="padding:32px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u52A0\u8F7D\u521B\u4F5C\u8005\u4E3B\u9875...</div></div>`;
      const { data } = yield apiJson(`/api/v1/authors/${encodeURIComponent(token)}`);
      let a = data && data.ok && data.author ? data.author : null;
      let works = data && data.ok && Array.isArray(data.themeWorks || data.works) ? data.themeWorks || data.works : [];
      let rpkWorks = data && data.ok && Array.isArray(data.rpkWorks) ? data.rpkWorks : [];
      let isFallback = false;
      if (!a) {
        if (prefix === "my" && state.activeToken) {
          const p = state.profile || {};
          const aw = getActiveWatch();
          isFallback = true;
          a = {
            token: state.activeToken,
            nickname: p.nickname || aw && aw.alias || formatTok(state.activeToken),
            avatarUrl: p.avatarUrl || "",
            avatarUrlFallback: p.avatarUrlFallback || "",
            bio: p.bio || "",
            coverUrl: p.coverUrl || "",
            coverUrlFallback: p.coverUrlFallback || "",
            coverPreset: p.coverPreset || "sunset",
            followersCount: 0,
            followingCount: 0,
            totalLikes: 0,
            worksCount: 0,
            isFollowing: false,
            isSelf: true
          };
        } else {
          heroEl.innerHTML = `<div class="creator-hero"><div style="padding:32px;text-align:center;">\u672A\u627E\u5230\u8BE5\u521B\u4F5C\u8005\u4E3B\u9875</div></div>`;
          contentEl.innerHTML = "";
          return;
        }
      }
      const activeTab = tab || "works";
      const tabsEl = $(prefix === "my" ? "prof-social-tabs" : "auth-social-tabs");
      if (a.accountSuspended) {
        if (tabsEl) tabsEl.classList.add("hidden");
        const bioBlock = a.bio ? `<div class="creator-bio">${escHtml(a.bio)}</div>` : "";
        heroEl.innerHTML = `
        <div class="creator-hero is-suspended">
          <div class="creator-cover cover-preset-suspended"></div>
          <div class="creator-body">
            <div class="creator-head-row">
              <div class="creator-ident">
                <div class="creator-avatar is-suspended-av"><span class="tovi-ic" data-icon="user" data-icon-size="34"></span></div>
                <div class="creator-name-wrap">
                  <div class="creator-name">${escHtml(a.nickname || "\u7528\u6237\u5DF2\u91CD\u7F6E")}</div>
                  ${bioBlock}
                </div>
              </div>
            </div>
            <div class="creator-stats is-suspended-stats">
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">\u4F5C\u54C1</span></div>
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">\u5173\u6CE8</span></div>
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">\u7C89\u4E1D</span></div>
              <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">0</span><span class="stat-lbl">\u83B7\u8D5E</span></div>
            </div>
          </div>
        </div>
      `;
        contentEl.innerHTML = `
        <div class="suspended-profile-empty">
          <div class="suspended-profile-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"></circle>
              <line x1="12" y1="8" x2="12" y2="12.5"></line>
              <circle cx="12" cy="16" r="0.8" fill="currentColor"></circle>
            </svg>
          </div>
          <div class="suspended-profile-title">${escHtml(a.suspendedHint || "\u8BE5\u8D26\u53F7\u56E0\u8FDD\u53CD\u793E\u533A\u89C4\u5B9A\u5DF2\u88AB\u5C01\u7981")}</div>
          <div class="suspended-profile-sub">\u76F8\u5173\u4F5C\u54C1\u4E0E\u52A8\u6001\u5DF2\u9690\u85CF</div>
        </div>
      `;
        mountIcons(heroEl);
        return;
      }
      if (tabsEl) tabsEl.classList.remove("hidden");
      const covStyle = a.coverUrl ? `style="background-image:url('${escHtml(a.coverUrl)}')" data-fb="${escHtml(a.coverUrlFallback || "")}"` : "";
      const covCls = a.coverUrl ? "creator-cover" : `creator-cover cover-preset-${escHtml(a.coverPreset || (a.token === "OFFICIAL" ? "official" : a.token === "SAFETY_BOT" ? "safety" : "sunset"))}`;
      const coverEditFab = a.isSelf ? `<button type="button" class="cover-edit-fab"><span class="tovi-ic" data-icon="image" data-icon-size="14"></span>\u66F4\u6362\u5C01\u9762</button>` : "";
      const avHtml = (a.avatarUrl ? `<img src="${escHtml(a.avatarUrl)}" data-fb="${escHtml(a.avatarUrlFallback || "")}" alt="${escHtml(a.nickname || "")}" />` : `<span class="tovi-ic" data-icon="user" data-icon-size="34"></span>`) + (a.headframeUrl ? `<img class="tovi-hf-ov" src="${escHtml(a.headframeUrl)}" alt="" />` : "");
      const actionBtn = a.isSelf ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
           <mdui-button class="creator-edit-btn" variant="tonal"><span slot="icon" class="tovi-ic" data-icon="edit"></span>\u7F16\u8F91\u8D44\u6599</mdui-button>
           <mdui-button class="creator-hf-btn" variant="outlined"><span slot="icon" class="tovi-ic" data-icon="spark"></span>\u5934\u50CF\u6846</mdui-button>
           <mdui-button class="creator-pref-btn" variant="outlined"><span slot="icon" class="tovi-ic" data-icon="settings"></span>\u8BBE\u7F6E</mdui-button>
           ${isFallback ? `<mdui-button class="creator-retry-btn" variant="text">\u5237\u65B0</mdui-button>` : ""}
         </div>` : `<mdui-button class="creator-follow-btn" variant="${a.isFollowing ? "tonal" : "filled"}"><span slot="icon" class="tovi-ic" data-icon="${a.isFollowing ? "check" : "add"}"></span><span>${a.isFollowing ? "\u5DF2\u5173\u6CE8" : "\u5173\u6CE8\u4F5C\u8005"}</span></mdui-button>`;
      const badgeHtml = renderVBadge(a.badge, false);
      const levelHtml = a.level ? renderLevelPill(a.level, false) : "";
      const joinedTag = Number(a.joinedDays || 0) > 0 && a.token !== "OFFICIAL" && a.token !== "SAFETY_BOT" ? `<span class="creator-tok-badge" style="opacity:.85;">\u5DF2\u966A\u4F34 ${Number(a.joinedDays)} \u5929</span>` : "";
      const tokTag = a.isSelf && a.bindCode ? `<span class="creator-tok-badge" title="\u4EC5\u672C\u4EBA\u53EF\u89C1\u7684\u624B\u8868\u8BC6\u522B\u7801">\u6211\u7684\u8BC6\u522B\u7801 ${escHtml(a.bindCode)}</span>` : "";
      const heroExtraCls = a.token === "OFFICIAL" ? " is-official" : a.token === "SAFETY_BOT" ? " is-safety-bot" : "";
      const avRingCls = a.badge && Number(a.badge.tier) === 1 ? " tier-1" : a.badge && Number(a.badge.tier) === 2 ? " tier-2" : "";
      const officialBarHtml = "";
      const muteBannerHtml = a.isSelf && a.muteStatus && a.muteStatus.muted ? `<div class="mute-status-banner"><span class="tovi-ic" data-icon="safety_shield" data-icon-size="16"></span><span>\u5F53\u524D\u8D26\u53F7\u5904\u4E8E\u5168\u7AEF\u7981\u8A00\u671F\uFF0C\u5269\u4F59 ${escHtml(a.muteStatus.remainingText || "")} \u89E3\u7981\uFF08\u9884\u8BA1 ${escHtml(a.muteStatus.muteUntilText || "")}\uFF09</span></div>` : "";
      const dlStatHtml = a.token === "OFFICIAL" && Number(a.totalDownloads || 0) > 0 ? `<div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">${Number(a.totalDownloads || 0)}</span><span class="stat-lbl">\u603B\u4E0B\u8F7D</span></div>` : "";
      heroEl.innerHTML = `
      <div class="creator-hero${heroExtraCls}">
        <div class="${covCls}" ${covStyle}>${coverEditFab}</div>
        <div class="creator-body">
          <div class="creator-head-row">
            <div class="creator-ident">
              <div class="creator-avatar${avRingCls}">${avHtml}</div>
              <div class="creator-name-wrap">
                <div class="creator-name">${escHtml(a.nickname || "Tovi \u521B\u4F5C\u8005")}${levelHtml}${badgeHtml}${joinedTag}${tokTag}</div>
                <div class="creator-bio">${escHtml(a.bio || (a.token === "OFFICIAL" ? "Tovi Play \u5B98\u65B9\u56E2\u961F" : "\u70B9\u51FB\u7F16\u8F91\u8D44\u6599\u6DFB\u52A0\u4E2A\u4EBA\u7B7E\u540D\uFF0C\u5C55\u793A\u4F60\u7684\u521B\u4F5C\u98CE\u683C"))}</div>
              </div>
            </div>
            <div>${actionBtn}</div>
          </div>
          <div class="creator-stats">
            <button type="button" class="stat-pill-btn" data-jump-tab="works"><span class="stat-num">${Number(a.worksCount || 0)}</span><span class="stat-lbl">\u4F5C\u54C1</span></button>
            <button type="button" class="stat-pill-btn" data-jump-tab="following"><span class="stat-num">${Number(a.followingCount || 0)}</span><span class="stat-lbl">\u5173\u6CE8</span></button>
            <button type="button" class="stat-pill-btn" data-jump-tab="followers"><span class="stat-num" id="${prefix}-followers-num">${Number(a.followersCount || 0)}</span><span class="stat-lbl">\u7C89\u4E1D</span></button>
            <div class="stat-pill-btn" style="cursor:default;"><span class="stat-num">${Number(a.totalLikes || 0)}</span><span class="stat-lbl">\u83B7\u8D5E</span></div>
            ${dlStatHtml}
          </div>
          ${officialBarHtml}
          ${muteBannerHtml}
        </div>
      </div>
    `;
      mountIcons(heroEl);
      if (prefix === "my" && window.ToviPlayUI && window.ToviPlayUI.loadMyCheckinCalendar) {
        window.ToviPlayUI.loadMyCheckinCalendar();
      }
      const covBtn = heroEl.querySelector(".cover-edit-fab");
      if (covBtn) {
        covBtn.addEventListener("click", () => {
          state.settingsSection = "account";
          switchView("settings");
        });
      }
      const editBtn = heroEl.querySelector(".creator-edit-btn");
      if (editBtn) {
        editBtn.addEventListener("click", () => {
          state.settingsSection = "account";
          switchView("settings");
        });
      }
      const hfBtn = heroEl.querySelector(".creator-hf-btn");
      if (hfBtn) {
        hfBtn.addEventListener("click", openHeadframePickerDialog);
      }
      const prefBtn = heroEl.querySelector(".creator-pref-btn");
      if (prefBtn) {
        prefBtn.addEventListener("click", () => {
          state.settingsSection = "appearance";
          switchView("settings");
        });
      }
      const retryBtn = heroEl.querySelector(".creator-retry-btn");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => loadAuthorView(prefix, token, activeTab));
      }
      const fBtn = heroEl.querySelector(".creator-follow-btn");
      if (fBtn) {
        fBtn.addEventListener("click", () => __async(null, null, function* () {
          const res = yield apiJson(`/api/v1/authors/${encodeURIComponent(a.token)}/follow`, { method: "POST" });
          if (res.data && res.data.ok) {
            a.isFollowing = Boolean(res.data.following);
            a.followersCount = Number(res.data.followersCount || 0);
            const numEl = $(`${prefix}-followers-num`);
            if (numEl) numEl.textContent = String(a.followersCount);
            fBtn.setAttribute("variant", a.isFollowing ? "tonal" : "filled");
            const ic = fBtn.querySelector("[data-icon]");
            if (ic) {
              ic.setAttribute("data-icon", a.isFollowing ? "check" : "add");
              mountIcons(fBtn);
            }
            const span = fBtn.querySelector("span:last-child");
            if (span) span.textContent = a.isFollowing ? "\u5DF2\u5173\u6CE8" : "\u5173\u6CE8\u4F5C\u8005";
            snack(a.isFollowing ? "\u5DF2\u5173\u6CE8 " + (a.nickname || a.token) : "\u5DF2\u53D6\u6D88\u5173\u6CE8");
          } else if (res.data && res.data.error) {
            snack(res.data.error);
          }
        }));
      }
      const tabFg = $(prefix === "my" ? "prof-tab-following" : "auth-tab-following");
      const tabFr = $(prefix === "my" ? "prof-tab-followers" : "auth-tab-followers");
      const canFg = a.isSelf || Boolean(a.canViewFollowing);
      const canFr = a.isSelf || Boolean(a.canViewFollowers);
      if (tabFg) tabFg.classList.toggle("hidden", !canFg);
      if (tabFr) tabFr.classList.toggle("hidden", !canFr);
      let safeTab = activeTab;
      if (safeTab === "following" && !canFg) safeTab = "works";
      if (safeTab === "followers" && !canFr) safeTab = "works";
      heroEl.querySelectorAll("[data-jump-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const jt = btn.dataset.jumpTab;
          if (jt === "following" && !canFg) {
            snack("\u8BE5\u521B\u4F5C\u8005\u4EC5\u9650\u672C\u4EBA\u67E5\u770B\u5173\u6CE8\u5217\u8868");
            return;
          }
          if (jt === "followers" && !canFr) {
            snack("\u8BE5\u521B\u4F5C\u8005\u5DF2\u9690\u85CF\u7C89\u4E1D\u5217\u8868");
            return;
          }
          loadAuthorSubTab(prefix, a.token, jt, works);
        });
      });
      if (tabsEl) {
        tabsEl._worksCache = works;
        tabsEl._rpkWorksCache = rpkWorks;
        tabsEl._authorToken = a.token;
      }
      yield loadAuthorSubTab(prefix, a.token, safeTab, works);
    });
  }
  function renderAnnouncementsFolder(listEl) {
    return __async(this, null, function* () {
      const chips = $("msg-filter-chips");
      const subhead = $("msg-ann-subhead");
      if (chips) chips.classList.add("hidden");
      if (subhead) {
        subhead.classList.remove("hidden");
        mountIcons(subhead);
      }
      const backBtn = $("msg-ann-back");
      if (backBtn) {
        backBtn.onclick = () => {
          state.msgAnnView = false;
          renderMessagesList();
        };
      }
      listEl.innerHTML = `<div class="surface-panel" style="text-align:center;padding:30px;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u8BFB\u53D6 Tovi\u5DE5\u4F5C\u5BA4\u66F4\u65B0\u516C\u544A...</div>`;
      const { data } = yield apiJson("/api/v1/announcements?limit=50");
      const anns = data && data.ok && Array.isArray(data.announcements) ? data.announcements : [];
      if (!anns.length) {
        listEl.innerHTML = `<div class="surface-panel" style="text-align:center;padding:36px;color:rgb(var(--mdui-color-on-surface-variant));">\u6682\u65E0\u5386\u53F2\u66F4\u65B0\u516C\u544A</div>`;
        return;
      }
      listEl.innerHTML = "";
      anns.forEach((ann) => {
        const card = document.createElement("div");
        card.className = "msg-card" + (ann.read ? "" : " unread");
        const av = ann.actorAvatar ? `<img src="${escHtml(ann.actorAvatar)}" alt="" />` : `<span class="tovi-ic" data-icon="badge_official" data-icon-size="20"></span>`;
        const verTag = ann.version ? `<span class="cmt-author-badge">${escHtml(ann.version)}</span>` : `<span class="cmt-author-badge">\u66F4\u65B0\u516C\u544A</span>`;
        const badgeHtml = renderVBadge(ann.actorBadge, true);
        card.innerHTML = `
        <div class="msg-av">${av}</div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">${escHtml(ann.actorName || "Tovi\u5DE5\u4F5C\u5BA4")}</span>${badgeHtml}</span>
            ${verTag}
            <span class="msg-time">${escHtml(ann.createdAtText || "")}</span>
          </div>
          <div style="font-size:13.5px;font-weight:700;margin-top:4px;word-break:break-word;">${escHtml(ann.title || "\u66F4\u65B0\u516C\u544A")}</div>
          <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;word-break:break-word;">${escHtml(ann.snippet || "")} <span style="color:rgb(var(--mdui-color-primary));font-weight:700;">\xB7 \u70B9\u51FB\u9605\u8BFB\u5168\u6587</span></div>
        </div>
      `;
        card.addEventListener("click", () => {
          openNoticeReader(`/api/v1/announcements/${encodeURIComponent(ann.id)}`, ann.actorName, ann.createdAtText, () => {
            if (!ann.read) {
              ann.read = true;
              card.classList.remove("unread");
              loadNotifications();
            }
          });
        });
        listEl.appendChild(card);
      });
      mountIcons(listEl);
    });
  }
  function renderUrgeFolder(listEl) {
    return __async(this, null, function* () {
      const chips = $("msg-filter-chips");
      if (chips) chips.classList.add("hidden");
      listEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
        <mdui-button id="msg-urge-back-btn" variant="tonal" size="small">\u2190 \u8FD4\u56DE\u6D88\u606F\u5217\u8868</mdui-button>
        <span style="font-size:14px;font-weight:700;">\u50AC\u66F4\u901A\u77E5\u4E13\u680F\uFF08\u72EC\u7ACB\u6298\u53E0\uFF0C\u4E0D\u5237\u5C4F\u4E3B\u6D88\u606F\uFF09</span>
      </div>
      <div class="surface-panel" style="padding:22px;text-align:center;">\u6B63\u5728\u52A0\u8F7D\u50AC\u66F4\u901A\u77E5...</div>`;
      if ($("msg-urge-back-btn")) {
        $("msg-urge-back-btn").onclick = () => {
          state.msgUrgeView = false;
          renderMessagesList();
        };
      }
      const { data } = yield apiJson("/api/v1/notifications/urge");
      yield apiJson("/api/v1/notifications/urge/read", { method: "POST" });
      loadNotifications();
      const items = data && data.ok && Array.isArray(data.items) ? data.items : [];
      const backBar = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
        <mdui-button id="msg-urge-back-btn" variant="tonal" size="small">\u2190 \u8FD4\u56DE\u6D88\u606F\u5217\u8868</mdui-button>
        <span style="font-size:14px;font-weight:700;">\u50AC\u66F4\u901A\u77E5\uFF08\u5171 ${items.length} \u6761\uFF09</span>
      </div>`;
      if (!items.length) {
        listEl.innerHTML = backBar + `<div class="surface-panel" style="padding:28px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u6682\u65F6\u8FD8\u6CA1\u6709\u6536\u5230\u50AC\u66F4\u63D0\u9192</div>`;
      } else {
        listEl.innerHTML = backBar + items.map((n) => `
        <div class="msg-card ${n.read ? "" : "unread"}">
          <div class="msg-av">${n.actorAvatar ? `<img src="${escHtml(n.actorAvatar)}" alt="" />` : `<span class="tovi-ic" data-icon="user" data-icon-size="20"></span>`}</div>
          <div style="flex:1;min-width:0;">
            <div class="msg-head-row">
              <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">${escHtml(n.actorName || "\u8868\u53CB")}</span></span>
              <span class="cmt-author-badge">\u50AC\u66F4</span>
              <span class="msg-time">${escHtml(n.createdAtText || "")}</span>
            </div>
            <div style="font-size:13px;margin-top:3px;">${escHtml(n.snippet || "")}</div>
          </div>
        </div>`).join("");
      }
      if ($("msg-urge-back-btn")) {
        $("msg-urge-back-btn").onclick = () => {
          state.msgUrgeView = false;
          renderMessagesList();
        };
      }
      mountIcons(listEl);
    });
  }
  function renderMessagesList() {
    const listEl = $("msg-list");
    if (!listEl) return;
    if (state.msgAnnView) {
      renderAnnouncementsFolder(listEl);
      return;
    }
    if (state.msgUrgeView) {
      renderUrgeFolder(listEl);
      return;
    }
    const chips = $("msg-filter-chips");
    const subhead = $("msg-ann-subhead");
    if (chips) chips.classList.remove("hidden");
    if (subhead) subhead.classList.add("hidden");
    const f = state.msgFilter || "all";
    const rows = (state.notifications || []).filter((n) => {
      if (f === "all") return true;
      if (f === "safety") return n.type === "safety_warn" || n.type === "safety_mute" || n.type === "safety_notice";
      if (f === "new_work") return n.type === "new_work";
      if (f === "interact") return ["like", "comment", "reply", "urge", "rate"].includes(n.type);
      if (f === "follow") return n.type === "follow";
      return true;
    }).filter((n) => {
      const np = window.ToviV5 && window.ToviV5.getNotifPrefs ? window.ToviV5.getNotifPrefs() : null;
      if (!np) return true;
      if (n.type === "like" && np.like === false) return false;
      if ((n.type === "comment" || n.type === "reply") && np.comment === false) return false;
      if (n.type === "urge" && np.urge === false) return false;
      if (n.type === "rate" && np.rate === false) return false;
      return true;
    });
    listEl.innerHTML = "";
    const meta = state.announcementsMeta;
    if (f === "all" && meta && Number(meta.total || 0) > 0) {
      const folder = document.createElement("div");
      const annUnread = Number(meta.unreadCount || 0);
      folder.className = "msg-card msg-ann-folder" + (annUnread > 0 ? " unread" : "");
      folder.innerHTML = `
        <div class="msg-av"><img src="/assets/logo_128.png" alt="Tovi\u5DE5\u4F5C\u5BA4" /></div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">\u66F4\u65B0\u516C\u544A</span>${renderVBadge({ tier: 1, label: "\u5B98\u65B9\u8BA4\u8BC1", icon: "badge_official" }, true)}</span>
            <span class="cmt-author-badge">\u5171 ${Number(meta.total || 0)} \u7BC7</span>
            ${annUnread > 0 ? `<span class="msg-folder-badge">${annUnread} \u672A\u8BFB</span>` : ""}
            <span class="msg-time">${escHtml(meta.latestTime || "")}</span>
          </div>
          <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(meta.latestTitle || "\u70B9\u51FB\u67E5\u770B Tovi\u5DE5\u4F5C\u5BA4\u5168\u90E8\u66F4\u65B0\u516C\u544A")}</div>
        </div>
        <span class="tovi-ic" data-icon="chevron_right" data-icon-size="18" style="flex:0 0 auto;opacity:.65;"></span>
      `;
      folder.addEventListener("click", () => {
        state.msgAnnView = true;
        renderMessagesList();
      });
      listEl.appendChild(folder);
    }
    const umeta = state.urgeMeta;
    if (f === "all" && umeta && Number(umeta.totalCount || 0) > 0) {
      const ufolder = document.createElement("div");
      const uUnread = Number(umeta.unreadCount || 0);
      ufolder.className = "msg-card msg-ann-folder" + (uUnread > 0 ? " unread" : "");
      ufolder.innerHTML = `
        <div class="msg-av"><span class="tovi-ic" data-icon="sparkles" data-icon-size="22" style="color:rgb(var(--mdui-color-primary));"></span></div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">\u50AC\u66F4\u901A\u77E5</span></span>
            <span class="cmt-author-badge">\u5171 ${Number(umeta.totalCount || 0)} \u6761</span>
            ${uUnread > 0 ? `<span class="msg-folder-badge">${uUnread} \u672A\u8BFB</span>` : ""}
            <span class="msg-time">${escHtml(umeta.latestTime || "")}</span>
          </div>
          <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(umeta.latestSnippet || "\u70B9\u51FB\u67E5\u770B\u8868\u53CB\u50AC\u66F4\u8BB0\u5F55")}</div>
        </div>
        <span class="tovi-ic" data-icon="chevron_right" data-icon-size="18" style="flex:0 0 auto;opacity:.65;"></span>
      `;
      ufolder.addEventListener("click", () => {
        state.msgUrgeView = true;
        renderMessagesList();
      });
      listEl.appendChild(ufolder);
    }
    if (!rows.length && !listEl.children.length) {
      listEl.innerHTML = `<div class="surface-panel" style="text-align:center;padding:36px;color:rgb(var(--mdui-color-on-surface-variant));">\u6682\u65E0\u76F8\u5173\u6D88\u606F\u63D0\u9192\uFF0C\u53BB\u5927\u5385\u5173\u6CE8\u559C\u6B22\u7684\u521B\u4F5C\u8005\u5427\uFF01</div>`;
      return;
    }
    rows.forEach((n) => {
      const card = document.createElement("div");
      const safetyCls = n.type === "safety_mute" ? " msg-safety-mute" : n.type === "safety_warn" ? " msg-safety-warn" : "";
      card.className = "msg-card" + (n.read ? "" : " unread") + safetyCls;
      const av = (n.actorAvatar ? `<img src="${escHtml(n.actorAvatar)}" data-fb="${escHtml(n.actorAvatarFallback || "")}" alt="" />` : `<span class="tovi-ic" data-icon="user" data-icon-size="20"></span>`) + (n.actorHeadframe ? `<img class="tovi-hf-ov" src="${escHtml(n.actorHeadframe)}" alt="" />` : "");
      const notifTypeLabel = (tp) => {
        const m = {
          release_note: "\u66F4\u65B0\u516C\u544A",
          broadcast: "\u5B98\u65B9\u516C\u544A",
          notice: "\u5168\u7AD9\u516C\u544A",
          safety_notice: "\u5B89\u5168\u8BF4\u660E",
          safety_mute: "\u7981\u8A00\u901A\u77E5",
          safety_warn: "\u5B89\u5168\u62E6\u622A",
          rpk_approved: "\u5BA1\u6838\u901A\u8FC7",
          rpk_submitted: "\u5DF2\u63D0\u4EA4\u5BA1\u6838",
          rpk_queued: "\u5BA1\u6838\u6392\u961F",
          rpk_quarantined: "\u5B89\u5168\u590D\u6838",
          update_quarantined: "\u66F4\u65B0\u590D\u6838",
          quarantine_released: "\u9694\u79BB\u653E\u884C",
          quarantine_rejected: "\u9694\u79BB\u9A73\u56DE",
          ai_rollback: "\u7248\u672C\u56DE\u6EDA",
          rpk_updated: "\u7248\u672C\u66F4\u65B0",
          rpk_update_live: "\u66F4\u65B0\u5DF2\u4E0A\u7EBF",
          theme_update_live: "\u66F4\u65B0\u5DF2\u4E0A\u7EBF",
          compat_fail: "\u5B9E\u6D4B\u5F02\u5E38",
          work_milestone: "\u91CC\u7A0B\u7891",
          risk_alert: "\u5F02\u5E38\u9884\u8B66",
          rpk_rejected: "\u5BA1\u6838\u672A\u8FC7",
          rpk_takedown: "\u5E94\u7528\u4E0B\u67B6",
          rpk_restored: "\u6062\u590D\u4E0A\u67B6",
          takedown: "\u4F5C\u54C1\u4E0B\u67B6",
          credit_incentive: "\u79EF\u5206\u6FC0\u52B1",
          credit_adjust: "\u79EF\u5206\u53D8\u52A8",
          credit_refund: "\u79EF\u5206\u9000\u8FD8",
          system: "\u7CFB\u7EDF\u901A\u77E5",
          badge_approved: "\u8BA4\u8BC1\u901A\u8FC7",
          badge_rejected: "\u8BA4\u8BC1\u7ED3\u679C",
          urge: "\u50AC\u66F4\u63D0\u9192",
          rate: "\u6536\u5230\u8BC4\u5206",
          new_work: "\u5173\u6CE8\u65B0\u4F5C",
          follow: "\u65B0\u7C89\u4E1D",
          reply: "\u8BC4\u8BBA\u56DE\u590D",
          like: "\u4F5C\u54C1\u83B7\u8D5E",
          comment: "\u65B0\u8BC4\u8BBA"
        };
        return m[tp] || "\u7CFB\u7EDF\u901A\u77E5";
      };
      const notifTypeCls = (tp) => {
        if (tp === "like") return "msg-type-like";
        if (tp === "comment") return "msg-type-comment";
        if (tp === "reply") return "msg-type-reply";
        if (tp === "urge") return "msg-type-urge";
        if (tp === "rate") return "msg-type-rate";
        if (["follow", "new_work", "rpk_approved", "badge_approved", "rpk_restored", "credit_incentive", "quarantine_released", "rpk_updated", "rpk_update_live", "theme_update_live", "work_milestone"].includes(tp)) return "msg-type-follow";
        if (["safety_mute", "safety_warn", "rpk_rejected", "rpk_takedown", "takedown", "badge_rejected", "rpk_quarantined", "update_quarantined", "quarantine_rejected", "ai_rollback", "risk_alert", "compat_fail"].includes(tp)) return "msg-type-danger";
        return "msg-type-info";
      };
      const typeTag = notifTypeLabel(n.type);
      const badgeHtml = renderVBadge(n.actorBadge, true);
      card.innerHTML = `
        <div class="msg-av">${av}</div>
        <div style="flex:1;min-width:0;">
          <div class="msg-head-row">
            <span class="msg-actor-wrap"><span class="tovi-name-ellipsis">${escHtml(n.actorName || "Tovi \u7528\u6237")}</span>${badgeHtml}</span>
            <span class="msg-type-badge ${notifTypeCls(n.type)}">${typeTag}</span>
            <span class="msg-time">${escHtml(n.createdAtText || "")}</span>
          </div>
          <div style="font-size:13px;color:rgb(var(--mdui-color-on-surface));margin-top:3px;word-break:break-word;">${n.hasBody && n.itemName ? `<b>${escHtml(n.itemName)}</b><br>` : ""}${escHtml(n.snippet || "")}${n.hasBody ? ` <span style="color:rgb(var(--mdui-color-primary));font-weight:700;">\xB7 \u70B9\u51FB\u9605\u8BFB\u5168\u6587</span>` : ""}</div>
        </div>
      `;
      card.addEventListener("click", () => __async(null, null, function* () {
        if (["rpk_approved", "rpk_updated", "rpk_update_live", "theme_update_live", "quarantine_released", "risk_alert", "compat_fail", "work_milestone"].includes(n.type) && n.itemId) {
          openItemDetail(n.itemId);
          return;
        }
        if (n.hasBody || ["notice", "broadcast", "release_note", "safety_notice", "safety_warn", "safety_mute", "rpk_rejected", "rpk_takedown", "takedown", "system", "badge_approved", "badge_rejected"].includes(n.type)) {
          openNoticeReader(`/api/v1/notifications/${encodeURIComponent(n.id)}`, n.actorName, n.createdAtText, () => {
            n.read = true;
            card.classList.remove("unread");
            loadNotifications();
          });
          return;
        }
        if (n.itemId) {
          openItemDetail(n.itemId);
        } else if (n.actorToken) {
          openAuthorProfile(n.actorToken);
        }
      }));
      listEl.appendChild(card);
    });
    mountIcons(listEl);
  }
  function loadMessagesView() {
    return __async(this, null, function* () {
      state.msgAnnView = false;
      yield loadNotifications();
      renderMessagesList();
    });
  }
  const rankState = { store: "rpk", tab: "weekly", page: 1, totalPages: 1, bound: false };
  function bindRankControlsOnce() {
    if (rankState.bound) return;
    rankState.bound = true;
    const seg = $("rank-store-seg");
    if (seg) {
      seg.addEventListener("change", () => {
        rankState.store = seg.value || "rpk";
        rankState.page = 1;
        loadRankView();
      });
    }
    document.querySelectorAll("#rank-tab-chips mdui-chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        rankState.tab = ch.dataset.rtab || "weekly";
        rankState.page = 1;
        document.querySelectorAll("#rank-tab-chips mdui-chip").forEach((x) => {
          x.selected = x === ch;
        });
        loadRankView();
      });
    });
    if ($("rank-prev-btn")) $("rank-prev-btn").addEventListener("click", () => {
      if (rankState.page > 1) {
        rankState.page -= 1;
        loadRankView();
      }
    });
    if ($("rank-next-btn")) $("rank-next-btn").addEventListener("click", () => {
      if (rankState.page < rankState.totalPages) {
        rankState.page += 1;
        loadRankView();
      }
    });
    attachInlinePageJump("rank-page-info", () => rankState.page, () => rankState.totalPages, (p) => {
      rankState.page = p;
      loadRankView();
    });
  }
  function attachInlinePageJump(elId, getCur, getMax, onJump) {
    const el = $(elId);
    if (!el || el._toviJumpBound) return;
    el._toviJumpBound = true;
    el.classList.add("pager-info-jump");
    el.title = "\u70B9\u51FB\u8F93\u5165\u9875\u7801\u8DF3\u8F6C";
    el.addEventListener("click", () => __async(null, null, function* () {
      const cur = Math.max(1, Number(getCur() || 1));
      const maxP = Math.max(1, Number(getMax() || 1));
      if (maxP <= 1) {
        snack("\u5F53\u524D\u4EC5 1 \u9875");
        return;
      }
      const inp = yield window.ToviUiModal.prompt({
        title: "\u8DF3\u8F6C\u5230\u6307\u5B9A\u9875\u7801",
        message: `\u5F53\u524D\u4F4D\u4E8E\u7B2C ${cur} \u9875\uFF0C\u5171 ${maxP} \u9875`,
        label: `\u76EE\u6807\u9875\u7801\uFF081 ~ ${maxP}\uFF09`,
        placeholder: `\u8F93\u5165 1 ~ ${maxP} \u4E4B\u95F4\u7684\u6574\u6570`,
        value: String(cur),
        type: "number",
        min: 1,
        max: maxP,
        confirmText: "\u7ACB\u5373\u8DF3\u8F6C"
      });
      if (inp === null) return;
      const raw = parseInt(String(inp).trim(), 10);
      if (isNaN(raw)) {
        snack(`\u8BF7\u8F93\u5165 1 ~ ${maxP} \u4E4B\u95F4\u7684\u6709\u6548\u9875\u7801`);
        return;
      }
      const target = Math.max(1, Math.min(maxP, raw));
      if (target === cur) return;
      onJump(target);
      snack(`\u5DF2\u8DF3\u8F6C\u5230\u7B2C ${target} \u9875`);
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (_) {
      }
    }));
  }
  window.ToviAttachPageJump = attachInlinePageJump;
  function loadRankView(forceStore) {
    return __async(this, null, function* () {
      bindRankControlsOnce();
      if (forceStore === "rpk" || forceStore === "theme") {
        rankState.store = forceStore;
        rankState.page = 1;
        if ($("rank-store-seg")) $("rank-store-seg").value = forceStore;
      } else if (!rankState._initedStore) {
        rankState._initedStore = true;
        const curM = window.ToviPlayUI && window.ToviPlayUI.getStoreMode ? window.ToviPlayUI.getStoreMode() : "theme";
        rankState.store = curM === "rpk" ? "rpk" : "theme";
        if ($("rank-store-seg")) $("rank-store-seg").value = rankState.store;
      }
      const podEl = $("rank-podium");
      const listEl = $("rank-list");
      if (!podEl || !listEl) return;
      listEl.innerHTML = `<div style="padding:24px;text-align:center;opacity:.7;">\u6B63\u5728\u52A0\u8F7D\u699C\u5355\u6570\u636E...</div>`;
      try {
        const { data } = yield apiJson(`/api/v1/leaderboard?store=${encodeURIComponent(rankState.store)}&tab=${encodeURIComponent(rankState.tab)}&page=${rankState.page}&pageSize=20`);
        if (!data || !data.ok) {
          listEl.innerHTML = `<div style="padding:24px;text-align:center;">${escHtml(data && data.error || "\u699C\u5355\u52A0\u8F7D\u5931\u8D25")}</div>`;
          return;
        }
        const isRpk = rankState.store === "rpk";
        const top3 = data.weeklyTop3 || [];
        const items = data.items || [];
        rankState.totalPages = Number(data.totalPages || 1);
        const tabTitleMap = { weekly: "\u672C\u5468\u70ED\u5EA6\u603B\u699C", hot: "\u5386\u53F2\u7EFC\u5408\u70ED\u5EA6\u699C", rating: "\u4E94\u661F\u597D\u8BC4\u699C", newest: "\u6700\u65B0\u4E0A\u67B6\u699C" };
        if ($("rank-list-title")) $("rank-list-title").textContent = (isRpk ? "RPK \u5E94\u7528 \xB7 " : "\u4E2A\u6027\u4E3B\u9898 \xB7 ") + (tabTitleMap[rankState.tab] || "\u6392\u884C\u699C");
        if ($("rank-list-meta")) $("rank-list-meta").textContent = `\u5171 ${data.total || 0} \u6B3E\u4F5C\u54C1`;
        if ($("rank-podium-meta")) $("rank-podium-meta").textContent = isRpk ? "\u672C\u5468 RPK \u5FEB\u5E94\u7528\u70ED\u5EA6 Top 3" : "\u672C\u5468\u4E2A\u6027\u4E3B\u9898\u70ED\u5EA6 Top 3";
        const openTarget = (it) => {
          if (!it || !it.id) return;
          openItemDetail(it.id);
        };
        podEl.innerHTML = "";
        if (!top3.length) {
          podEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:20px;opacity:.68;">\u672C\u5468\u6682\u65E0\u4E0A\u699C\u4F5C\u54C1</div>`;
        } else {
          const order = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;
          order.forEach((it) => {
            const rk = Number(it.rank || 1);
            const card = document.createElement("div");
            card.className = `rank-podium-card pos-${rk}`;
            const img = isRpk ? it.iconUrl || "/assets/logo_128.png" : it.previewUrl || "/assets/logo_128.png";
            const score = Number(it.weeklyHotScore != null ? it.weeklyHotScore : it.hotScore || 0);
            const medalLabel = rk === 1 ? "\u672C\u5468\u51A0\u519B \xB7 TOP 1" : rk === 2 ? "\u672C\u5468\u4E9A\u519B \xB7 TOP 2" : "\u672C\u5468\u5B63\u519B \xB7 TOP 3";
            card.innerHTML = `
            <span class="rank-medal-tag m${rk}">${medalLabel}</span>
            <img class="rank-podium-icon" src="${escHtml(img)}" alt="${escHtml(it.name || "")}" />
            <div class="rank-podium-name">${escHtml(it.name || it.id)}</div>
            <div style="font-size:12px;opacity:.75;">${escHtml(it.author || "\u521B\u4F5C\u8005")}</div>
            <span class="rank-heat-pill">\u70ED\u5EA6 ${score}</span>
          `;
            card.addEventListener("click", () => openTarget(it));
            podEl.appendChild(card);
          });
        }
        listEl.innerHTML = "";
        if (!items.length) {
          listEl.innerHTML = `<div style="padding:24px;text-align:center;opacity:.68;">\u6682\u65E0\u4F5C\u54C1</div>`;
        } else {
          items.forEach((it, idx) => {
            const rk = Number(it.rank || (rankState.page - 1) * 20 + idx + 1);
            const row = document.createElement("div");
            row.className = "rank-row";
            const img = isRpk ? it.iconUrl || "/assets/logo_128.png" : it.previewUrl || "/assets/logo_128.png";
            const heatVal = Number(it.displayHotScore != null ? it.displayHotScore : it.hotScore || 0);
            const ratingStr = Number(it.ratingCount || 0) > 0 ? `${Number(it.ratingAvg || 0).toFixed(1)}\u5206(${it.ratingCount})` : "\u6682\u65E0\u8BC4\u5206";
            const sub = isRpk ? `v${escHtml(it.versionName || "1.0")} \xB7 ${escHtml(it.author || "\u521B\u4F5C\u8005")} \xB7 \u4E0B\u8F7D ${it.downloads || 0} \xB7 ${ratingStr}` : `${escHtml(it.author || "\u521B\u4F5C\u8005")} \xB7 \u4E0B\u8F7D ${it.downloads || 0} \xB7 \u8D5E ${it.likes || 0} \xB7 ${ratingStr}`;
            row.innerHTML = `
            <span class="rank-num ${rk <= 3 ? "top" + rk : ""}">${rk}</span>
            <img class="rank-row-icon" src="${escHtml(img)}" alt="" />
            <div class="rank-row-main">
              <div class="rank-row-name">${escHtml(it.name || it.id)}</div>
              <div class="rank-row-sub">${sub}</div>
            </div>
            <span class="rank-heat-pill">\u70ED\u5EA6 ${heatVal}</span>
          `;
            row.addEventListener("click", () => openTarget(it));
            listEl.appendChild(row);
          });
        }
        const pager = $("rank-pager");
        if (pager) {
          pager.classList.toggle("hidden", rankState.totalPages <= 1);
          if ($("rank-page-info")) $("rank-page-info").textContent = `\u7B2C ${rankState.page} / ${rankState.totalPages} \u9875`;
          if ($("rank-prev-btn")) $("rank-prev-btn").disabled = rankState.page <= 1;
          if ($("rank-next-btn")) $("rank-next-btn").disabled = rankState.page >= rankState.totalPages;
        }
      } catch (e) {
        listEl.innerHTML = `<div style="padding:24px;text-align:center;">\u7F51\u7EDC\u5F02\u5E38\uFF0C\u52A0\u8F7D\u699C\u5355\u5931\u8D25</div>`;
      }
    });
  }
  function showAccountSuspendedScreen(sus) {
    if (!sus || !sus.sanctionId) return;
    state._suspension = sus;
    const scr = $("tovi-suspended-screen");
    if (!scr) return;
    if (window.ToviAI && window.ToviAI.isOpen && window.ToviAI.isOpen()) {
      try {
        window.ToviAI.close(true);
      } catch (_) {
      }
    }
    if ($("tsus-id")) $("tsus-id").textContent = sus.sanctionId || "-";
    if ($("tsus-policy")) $("tsus-policy").textContent = sus.policyLabel || "\u8FDD\u53CD\u5E73\u53F0\u89C4\u8303";
    if ($("tsus-expires")) $("tsus-expires").textContent = sus.isPermanent ? "\u6C38\u4E45\u6682\u505C" : sus.expiresAtText || "-";
    if ($("tsus-created")) $("tsus-created").textContent = sus.createdAtText || "-";
    if ($("tsus-reason")) $("tsus-reason").textContent = sus.reason || "\u8FDD\u53CD\u793E\u533A\u5B89\u5168\u89C4\u8303";
    const expBtn = $("tsus-export-btn");
    if (expBtn) {
      expBtn.classList.toggle("hidden", sus.allowDataExport === false);
      expBtn.onclick = () => {
        const tok = encodeURIComponent(state.activeToken || sus.primaryToken || "");
        window.open(`/api/v1/account/suspension-export?token=${tok}`, "_blank");
      };
    }
    const apStatus = $("tsus-appeal-status");
    const apForm = $("tsus-appeal-form");
    if (sus.appealSubmitted) {
      if (apForm) apForm.classList.add("hidden");
      if (apStatus) {
        apStatus.classList.remove("hidden");
        const stTxt = sus.appealStatus === "rejected" ? `\u60A8\u4E8E ${sus.appealSubmittedAtText || ""} \u63D0\u4EA4\u7684\u7533\u8BC9\u5DF2\u590D\u6838\u5B8C\u6BD5\uFF1A\u7EF4\u6301\u539F\u51B3\u5B9A\u3002${sus.appealReviewNote ? "\u590D\u6838\u8BF4\u660E\uFF1A" + sus.appealReviewNote : ""}` : `\u60A8\u5DF2\u4E8E ${sus.appealSubmittedAtText || ""} \u63D0\u4EA4\u6B63\u5F0F\u7533\u8BC9\uFF0C\u5F53\u524D\u72B6\u6001\uFF1A\u5B89\u5168\u56E2\u961F\u4EBA\u5DE5\u590D\u6838\u4E2D\u3002\u8BF7\u52FF\u91CD\u590D\u63D0\u4EA4\u6216\u521B\u5EFA\u65B0\u8D26\u53F7\u3002`;
        apStatus.textContent = stTxt;
      }
    } else {
      if (apStatus) apStatus.classList.add("hidden");
      if (apForm) apForm.classList.remove("hidden");
    }
    const subBtn = $("tsus-appeal-submit");
    const errBox = $("tsus-appeal-err");
    const showAppealErr = (msg) => {
      if (errBox) {
        if (msg) {
          errBox.textContent = String(msg);
          errBox.classList.remove("hidden");
        } else {
          errBox.textContent = "";
          errBox.classList.add("hidden");
        }
      }
      if (msg) snack(msg);
    };
    showAppealErr("");
    if (subBtn) {
      subBtn.onclick = () => __async(null, null, function* () {
        if (subBtn.loading) return;
        const txtField = $("tsus-appeal-text");
        const contactField = $("tsus-appeal-contact");
        let rawExp = txtField ? txtField.value : "";
        if (!rawExp && txtField && txtField.shadowRoot) {
          const inner = txtField.shadowRoot.querySelector("textarea, input");
          if (inner) rawExp = inner.value || "";
        }
        const exp = String(rawExp || "").trim();
        let rawContact = contactField ? contactField.value : "";
        if (!rawContact && contactField && contactField.shadowRoot) {
          const innerC = contactField.shadowRoot.querySelector("input, textarea");
          if (innerC) rawContact = innerC.value || "";
        }
        const contact = String(rawContact || "").trim();
        if (exp.length < 12) {
          showAppealErr(`\u7533\u8BC9\u8BF4\u660E\u8BF7\u81F3\u5C11\u586B\u5199 12 \u4E2A\u5B57\uFF08\u5F53\u524D\u5DF2\u8F93\u5165 ${exp.length} \u5B57\uFF09`);
          return;
        }
        showAppealErr("");
        subBtn.loading = true;
        subBtn.disabled = true;
        try {
          const r = yield fetch("/api/v1/account/suspension-appeal", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Watch-Token": state.activeToken || sus.primaryToken || "" },
            body: JSON.stringify({ sanctionId: sus.sanctionId, token: state.activeToken || sus.primaryToken || "", explanation: exp, contact })
          });
          const d = yield r.json().catch(() => ({ ok: false, error: "\u670D\u52A1\u5668\u54CD\u5E94\u5F02\u5E38\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" }));
          if (d && d.ok) {
            showAppealErr("");
            snack(d.message || "\u7533\u8BC9\u5DF2\u63D0\u4EA4\uFF0C\u5B89\u5168\u56E2\u961F\u5C06\u5C3D\u5FEB\u590D\u6838");
            showAccountSuspendedScreen(Object.assign({}, sus, { appealSubmitted: true, appealStatus: "pending", appealSubmittedAtText: d.appeal && d.appeal.submittedAtText || "\u521A\u521A" }));
          } else {
            showAppealErr(d && d.error || "\u63D0\u4EA4\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7533\u8BC9\u8BF4\u660E\u540E\u91CD\u8BD5");
          }
        } catch (err) {
          showAppealErr("\u7F51\u7EDC\u5F02\u5E38\uFF0C\u7533\u8BC9\u63D0\u4EA4\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5");
        } finally {
          subBtn.loading = false;
          subBtn.disabled = false;
        }
      });
    }
    const outBtn = $("tsus-signout-btn");
    if (outBtn) {
      outBtn.onclick = () => {
        state.watches = [];
        state.activeToken = "";
        saveWatchState();
        scr.classList.add("hidden");
        location.reload();
      };
    }
    scr.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
  function openBetaHubDialog() {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868\u540E\u518D\u8FDB\u5165\u5185\u6D4B\u901A\u9053");
        return;
      }
      const dlg = $("dlg-beta-hub");
      const box = $("beta-hub-lists");
      if (!dlg || !box) return;
      if ($("beta-redeem-input")) $("beta-redeem-input").value = "";
      box.innerHTML = `<div style="padding:14px;text-align:center;font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u8BFB\u53D6\u6211\u7684\u5185\u6D4B\u901A\u9053...</div>`;
      dlg.open = true;
      const renderLists = () => __async(null, null, function* () {
        try {
          const { data } = yield apiJson("/api/v1/beta/mine");
          if (!data || !data.ok) {
            box.innerHTML = `<div style="padding:14px;text-align:center;font-size:13px;color:rgb(var(--mdui-color-on-surface-variant));">\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5</div>`;
            return;
          }
          const owned = Array.isArray(data.owned) ? data.owned : [];
          const joined = Array.isArray(data.joined) ? data.joined : [];
          const renderItem = (w, isOwned) => `
          <div class="beta-hub-row" data-bid="${escHtml(w.itemId)}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container));cursor:pointer;">
            <img src="${escHtml(w.thumbUrl || "/assets/logo_128.png")}" alt="" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(w.name || w.itemId)}</div>
              <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
                ${w.itemKind === "rpk" ? "RPK \u5E94\u7528" : "\u4E2A\u6027\u4E3B\u9898"} \xB7 ${isOwned ? `\u9080\u8BF7\u7801 <b>${escHtml(w.inviteCode || "-")}</b> \xB7 \u6D4B\u8BD5\u8005 ${Number(w.testerCount || 0)} \u4EBA` : `\u4F5C\u8005\uFF1A${escHtml(w.author || "\u521B\u4F5C\u8005")}`}
              </div>
            </div>
            ${isOwned && w.inviteCode ? `<mdui-button class="beta-copy-btn" data-code="${escHtml(w.inviteCode)}" variant="outlined" size="small">\u590D\u5236\u7801</mdui-button>` : `<span style="font-size:12px;font-weight:700;color:rgb(var(--mdui-color-primary));">\u67E5\u770B \u2192</span>`}
          </div>`;
          let html = "";
          if (owned.length) {
            html += `<div style="font-size:13px;font-weight:700;">\u6211\u53D1\u8D77\u7684\u7070\u5EA6\u5185\u6D4B\uFF08${owned.length}\uFF09</div>` + owned.map((w) => renderItem(w, true)).join("");
          }
          if (joined.length) {
            html += `<div style="font-size:13px;font-weight:700;margin-top:4px;">\u6211\u5DF2\u52A0\u5165\u7684\u5185\u6D4B\u4F5C\u54C1\uFF08${joined.length}\uFF09</div>` + joined.map((w) => renderItem(w, false)).join("");
          }
          if (!html) {
            html = `<div style="padding:18px;text-align:center;font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));background:rgb(var(--mdui-color-surface-container-low));border-radius:12px;">\u6682\u65E0\u8FDB\u884C\u4E2D\u7684\u5185\u6D4B\u4F5C\u54C1\u3002\u5728\u4E0A\u65B9\u8F93\u5165 8 \u4F4D\u5185\u6D4B\u7801\u5373\u53EF\u62A2\u5148\u4F53\u9A8C\uFF0C\u6216\u5728\u300C\u4E0A\u4F20\u6821\u9A8C\u300D\u53D1\u5E03\u4F5C\u54C1\u65F6\u52FE\u9009\u5F00\u542F\u7070\u5EA6\u5185\u6D4B\u3002</div>`;
          }
          box.innerHTML = html;
          box.querySelectorAll(".beta-copy-btn").forEach((b) => {
            b.addEventListener("click", (ev) => {
              ev.stopPropagation();
              const code = b.dataset.code || "";
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).then(() => snack(`\u5DF2\u590D\u5236\u5185\u6D4B\u7801\uFF1A${code}`)).catch(() => snack(`\u5185\u6D4B\u7801\uFF1A${code}`));
              } else snack(`\u5185\u6D4B\u7801\uFF1A${code}`);
            });
          });
          box.querySelectorAll(".beta-hub-row").forEach((row) => {
            row.addEventListener("click", () => {
              const bid = row.dataset.bid;
              if (!bid) return;
              dlg.open = false;
              openItemDetail(bid);
            });
          });
        } catch (_) {
        }
      });
      yield renderLists();
      const sub = $("beta-redeem-submit");
      if (sub) {
        sub.onclick = () => __async(null, null, function* () {
          const code = String($("beta-redeem-input") && $("beta-redeem-input").value || "").trim();
          if (code.replace(/[^a-zA-Z0-9]/g, "").length < 8) {
            snack("\u8BF7\u8F93\u5165\u5B8C\u6574\u7684 8 \u4F4D\u5185\u6D4B\u9080\u8BF7\u7801");
            return;
          }
          sub.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/beta/redeem", { method: "POST", body: JSON.stringify({ code }) });
            if (data && data.ok) {
              snack(data.message || "\u5DF2\u52A0\u5165\u5185\u6D4B\u901A\u9053\uFF01");
              dlg.open = false;
              if (data.itemId) openItemDetail(data.itemId);
            } else {
              snack(data && data.error || "\u5185\u6D4B\u7801\u65E0\u6548");
            }
          } finally {
            sub.loading = false;
          }
        });
      }
      if ($("dlg-beta-hub-close")) $("dlg-beta-hub-close").onclick = () => {
        dlg.open = false;
      };
    });
  }
  if ($("lobby-beta-redeem-btn")) {
    $("lobby-beta-redeem-btn").addEventListener("click", openBetaHubDialog);
  }
  if ($("up-beta-enable")) {
    $("up-beta-enable").addEventListener("change", (e) => {
      if ($("up-beta-wl-wrap")) $("up-beta-wl-wrap").classList.toggle("hidden", !e.target.checked);
    });
  }
  if ($("rpk-beta-enable")) {
    $("rpk-beta-enable").addEventListener("change", (e) => {
      if ($("rpk-beta-wl-wrap")) $("rpk-beta-wl-wrap").classList.toggle("hidden", !e.target.checked);
    });
  }
  let _cfbCatsCache = null;
  function openCreatorFeedbackDialog(it, itemType) {
    return __async(this, null, function* () {
      const dlg = $("dlg-creator-feedback");
      if (!dlg || !it) return;
      if (!_cfbCatsCache) {
        try {
          const mr = yield apiJson("/api/v1/creator-feedback/meta");
          if (mr.data && mr.data.ok && Array.isArray(mr.data.categories)) _cfbCatsCache = mr.data.categories;
        } catch (_) {
        }
        if (!_cfbCatsCache) {
          _cfbCatsCache = [
            { id: "bug", label: "\u529F\u80FD Bug / \u95EA\u9000\u62A5\u9519" },
            { id: "layout", label: "\u754C\u9762\u9519\u4F4D / \u663E\u793A\u5F02\u5E38" },
            { id: "compat", label: "\u624B\u8868\u673A\u578B\u9002\u914D / \u5206\u8FA8\u7387" },
            { id: "suggestion", label: "\u529F\u80FD\u5EFA\u8BAE / \u4F53\u9A8C\u4F18\u5316" },
            { id: "i18n", label: "\u6587\u5B57\u9519\u6F0F / \u7FFB\u8BD1\u95EE\u9898" },
            { id: "custom", label: "\u81EA\u5B9A\u4E49\u7C7B\u578B" }
          ];
        }
      }
      let selectedCat = "bug";
      let uploadedShots = [];
      if ($("cfb-target-banner")) $("cfb-target-banner").textContent = `\u53CD\u9988\u4F5C\u54C1\uFF1A${it.name || it.id}\uFF08ID: ${it.id}\uFF09`;
      if ($("cfb-content")) $("cfb-content").value = "";
      if ($("cfb-custom-cat")) {
        $("cfb-custom-cat").value = "";
        $("cfb-custom-cat").classList.add("hidden");
      }
      const renderCats = () => {
        const box = $("cfb-cat-grid");
        if (!box) return;
        box.innerHTML = _cfbCatsCache.map((c) => `<button type="button" class="cfb-cat-pill ${selectedCat === c.id ? "active" : ""}" data-cat="${escHtml(c.id)}">${escHtml(c.label)}</button>`).join("");
        box.querySelectorAll(".cfb-cat-pill").forEach((b) => {
          b.onclick = () => {
            selectedCat = b.dataset.cat || "bug";
            if ($("cfb-custom-cat")) $("cfb-custom-cat").classList.toggle("hidden", selectedCat !== "custom");
            renderCats();
          };
        });
      };
      const renderShots = () => {
        const box = $("cfb-shots-preview");
        if (!box) return;
        box.innerHTML = uploadedShots.map((u, idx) => `<div class="det-cmt-img-chip"><img src="${escHtml(u)}" alt="" /><button type="button" data-rm="${idx}">\xD7</button></div>`).join("");
        box.querySelectorAll("button[data-rm]").forEach((rb) => {
          rb.onclick = () => {
            uploadedShots.splice(Number(rb.dataset.rm), 1);
            renderShots();
          };
        });
      };
      renderCats();
      renderShots();
      const addBtn = $("cfb-shot-add-btn");
      const fileInp = $("cfb-shot-file");
      if (addBtn && fileInp) {
        addBtn.onclick = () => {
          if (uploadedShots.length >= 5) {
            snack("\u6700\u591A\u4E0A\u4F20 5 \u5F20\u95EE\u9898\u622A\u56FE");
            return;
          }
          fileInp.value = "";
          fileInp.click();
        };
        fileInp.onchange = () => __async(null, null, function* () {
          const files = Array.from(fileInp.files || []);
          for (const f of files) {
            if (uploadedShots.length >= 5) break;
            addBtn.loading = true;
            try {
              const fd = new FormData();
              fd.append("file", f);
              const r = yield apiJson("/api/v1/creator-feedback/screenshot", { method: "POST", body: fd });
              if (r.data && r.data.ok && r.data.url) {
                uploadedShots.push(r.data.url);
                renderShots();
              } else {
                snack(r.data && r.data.error || "\u622A\u56FE\u4E0A\u4F20\u5931\u8D25");
              }
            } finally {
              addBtn.loading = false;
            }
          }
        });
      }
      if ($("dlg-cfb-cancel")) $("dlg-cfb-cancel").onclick = () => {
        dlg.open = false;
      };
      if ($("dlg-cfb-submit")) {
        $("dlg-cfb-submit").onclick = () => __async(null, null, function* () {
          const subB = $("dlg-cfb-submit");
          const content = String($("cfb-content") && $("cfb-content").value || "").trim();
          const customCategory = String($("cfb-custom-cat") && $("cfb-custom-cat").value || "").trim();
          if (selectedCat === "custom" && customCategory.length < 2) {
            snack("\u8BF7\u586B\u5199\u81F3\u5C11 2 \u5B57\u7684\u81EA\u5B9A\u4E49\u53CD\u9988\u7C7B\u578B");
            return;
          }
          if (content.length < 4) {
            snack("\u53CD\u9988\u5185\u5BB9\u8BF7\u81F3\u5C11\u586B\u5199 4 \u4E2A\u5B57");
            return;
          }
          subB.loading = true;
          try {
            const aw = getActiveWatch();
            const r = yield apiJson("/api/v1/creator-feedback", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                itemId: it.id,
                itemType: itemType || (String(it.id).startsWith("rpk_") ? "rpk" : "theme"),
                category: selectedCat,
                customCategory,
                content,
                screenshots: uploadedShots,
                deviceModel: aw && aw.model || "",
                source: "web"
              })
            });
            if (r.data && r.data.ok) {
              dlg.open = false;
              snack(r.data.message || "\u53CD\u9988\u5DF2\u9001\u8FBE\u4F5C\u54C1\u4F5C\u8005");
            } else {
              snack(r.data && r.data.error || "\u63D0\u4EA4\u53CD\u9988\u5931\u8D25");
            }
          } finally {
            subB.loading = false;
          }
        });
      }
      dlg.open = true;
    });
  }
  function openCreatorFeedbackInbox() {
    return __async(this, null, function* () {
      const dlg = $("dlg-creator-feedback-inbox");
      if (!dlg) return;
      const listEl = $("cfb-inbox-list");
      const tabsEl = $("cfb-inbox-tabs");
      if ($("dlg-cfb-inbox-close")) $("dlg-cfb-inbox-close").onclick = () => {
        dlg.open = false;
      };
      let dataCache = { received: [], sent: [] };
      let curTab = tabsEl && tabsEl.value || "received";
      const renderList = () => {
        if (!listEl) return;
        const arr = curTab === "sent" ? dataCache.sent : dataCache.received;
        if (!arr || !arr.length) {
          listEl.innerHTML = `<div style="padding:26px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));font-size:13px;">${curTab === "sent" ? "\u60A8\u5C1A\u672A\u63D0\u4EA4\u8FC7\u521B\u4F5C\u8005\u53CD\u9988" : "\u6682\u65E0\u6536\u5230\u7684\u4F5C\u54C1\u53CD\u9988"}</div>`;
          return;
        }
        listEl.innerHTML = arr.map((fb) => {
          const shots = Array.isArray(fb.screenshots) ? fb.screenshots : [];
          const shotsHtml = shots.length ? `<div class="det-cmt-imgs">${shots.map((u, idx) => `<img class="det-cmt-img-thumb cfb-shot-thumb" src="${escHtml(u)}" data-fb-id="${escHtml(fb.id)}" data-sidx="${idx}" alt="" />`).join("")}</div>` : "";
          const replyHtml = fb.authorReply ? `<div style="padding:8px 10px;border-radius:10px;background:rgba(var(--mdui-color-primary),0.08);font-size:12.5px;"><b>\u4F5C\u8005\u56DE\u590D\uFF1A</b>${escHtml(fb.authorReply)} <span style="opacity:.65;font-size:11px;">${escHtml(fb.repliedAtText || "")}</span></div>` : "";
          const authorOps = curTab === "received" ? `
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
            <mdui-button class="cfb-reply-btn" data-fb-id="${escHtml(fb.id)}" data-st="acknowledged" variant="outlined" size="small">\u5DF2\u77E5\u6089\u5E76\u56DE\u590D</mdui-button>
            <mdui-button class="cfb-reply-btn" data-fb-id="${escHtml(fb.id)}" data-st="accepted" variant="tonal" size="small">\u91C7\u7EB3\u8BA1\u5212</mdui-button>
            <mdui-button class="cfb-reply-btn" data-fb-id="${escHtml(fb.id)}" data-st="fixed" variant="filled" size="small">\u6807\u8BB0\u5DF2\u4FEE\u590D</mdui-button>
          </div>` : "";
          return `<div class="cfb-card">
          <div class="cfb-card-head">
            <div style="font-size:13px;font-weight:700;">${escHtml(fb.itemName || fb.itemId)} \xB7 <span style="color:rgb(var(--mdui-color-primary));">[${escHtml(fb.categoryLabel || fb.category)}]</span></div>
            <span class="cfb-status-pill ${fb.status === "fixed" ? "fixed" : ""}">${escHtml(fb.statusLabel || fb.status)}</span>
          </div>
          <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">${curTab === "received" ? "\u6765\u81EA " + escHtml(fb.reporterName || "\u8868\u53CB") : "\u5DF2\u53D1\u7ED9\u4F5C\u8005"} \xB7 ${escHtml(fb.deviceModel || "\u672A\u77E5\u673A\u578B")} \xB7 ${escHtml(fb.createdAtText || "")}</div>
          <div style="font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word;">${escHtml(fb.content || "")}</div>
          ${shotsHtml}
          ${replyHtml}
          ${authorOps}
        </div>`;
        }).join("");
        listEl.querySelectorAll(".cfb-shot-thumb").forEach((img) => {
          img.onclick = () => {
            const fb = arr.find((x) => x.id === img.dataset.fbId);
            if (fb && Array.isArray(fb.screenshots) && window.ToviPlayUI && window.ToviPlayUI.openLightbox) {
              window.ToviPlayUI.openLightbox(fb.screenshots, Number(img.dataset.sidx || 0));
            }
          };
        });
        listEl.querySelectorAll(".cfb-reply-btn").forEach((btn) => {
          btn.onclick = () => __async(null, null, function* () {
            const fbId = btn.dataset.fbId;
            const st = btn.dataset.st || "acknowledged";
            const reply = yield window.ToviUiModal.prompt({
              title: "\u56DE\u590D\u53CD\u9988\u5E76\u66F4\u65B0\u72B6\u6001",
              message: "\u53EF\u9009\u586B\u5199\u7ED9\u53CD\u9988\u8868\u53CB\u7684\u56DE\u590D\u8BF4\u660E\uFF08\u5C06\u63A8\u9001\u5230\u5BF9\u65B9\u6D88\u606F\u4E2D\u5FC3\uFF09\uFF1A",
              label: "\u56DE\u590D\u5185\u5BB9\uFF08\u9009\u586B\uFF09",
              value: "",
              confirmText: "\u4FDD\u5B58\u5E76\u901A\u77E5"
            });
            if (reply === null) return;
            const rr = yield apiJson(`/api/v1/creator-feedback/${encodeURIComponent(fbId)}/reply`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: st, reply })
            });
            if (rr.data && rr.data.ok) {
              snack(rr.data.message || "\u5DF2\u56DE\u590D");
              openCreatorFeedbackInbox();
            } else {
              snack(rr.data && rr.data.error || "\u64CD\u4F5C\u5931\u8D25");
            }
          });
        });
      };
      if (tabsEl) {
        tabsEl.onchange = () => {
          curTab = tabsEl.value || "received";
          renderList();
        };
      }
      dlg.open = true;
      if (listEl) listEl.innerHTML = `<div style="padding:20px;text-align:center;">\u6B63\u5728\u52A0\u8F7D\u53CD\u9988...</div>`;
      const r = yield apiJson("/api/v1/creator-feedback/mine");
      if (r.data && r.data.ok) {
        dataCache.received = r.data.received || [];
        dataCache.sent = r.data.sent || [];
      }
      renderList();
    });
  }
  function switchView(viewName) {
    if (!viewName) return;
    if (viewName !== "ai" && window.ToviAI && window.ToviAI.isOpen && window.ToviAI.isOpen()) {
      try {
        window.ToviAI.close(true);
      } catch (_) {
      }
    }
    if (viewName === "ai") {
      if (window.ToviAI && window.ToviAI.open) {
        window.ToviAI.open(isAuthenticated() ? state.view || "lobby" : state.guestSandbox ? "sandbox" : "gate");
      }
      return;
    }
    if (!isAuthenticated()) {
      if (viewName === "sandbox" && state.guestSandbox) {
        state.view = "sandbox";
        document.querySelectorAll(".view-pane").forEach((el) => {
          el.classList.toggle("hidden", el.id !== "view-sandbox");
        });
        if (window.ToviSandbox) {
          window.ToviSandbox.init();
        }
        return;
      }
      enforceAuthGate("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7\u540E\u518D\u8BBF\u95EE\u5B8C\u6574\u5546\u5E97");
      return;
    }
    if (viewName === "watches") {
      state.settingsSection = "watches";
      viewName = "settings";
    } else if (viewName === "app") {
      state.settingsSection = "client";
      viewName = "settings";
    } else if (viewName === "creator") {
      viewName = "credits";
      if (window.ToviCreditLegal && window.ToviCreditLegal.renderCreditDashboard) {
        setTimeout(() => window.ToviCreditLegal.renderCreditDashboard("creator"), 0);
      }
    }
    state.view = viewName;
    document.querySelectorAll(".view-pane").forEach((el) => {
      el.classList.toggle("hidden", el.id !== "view-" + viewName);
    });
    const railVal = ["lobby", "rank", "diy", "sandbox", "upload", "creator", "messages", "apply", "credits", "profile", "settings"].includes(viewName) ? viewName : "";
    const barVal = ["lobby", "rank", "diy", "sandbox", "upload", "messages", "apply", "credits", "profile", "settings"].includes(viewName) ? viewName : "";
    state._syncingNav = true;
    clearTimeout(state._navSyncTimer);
    if ($("nav-rail") && $("nav-rail").value !== railVal) $("nav-rail").value = railVal;
    if ($("nav-bar") && $("nav-bar").value !== barVal) $("nav-bar").value = barVal;
    requestAnimationFrame(() => {
      state._navSyncTimer = setTimeout(() => {
        state._syncingNav = false;
      }, 80);
    });
    if (viewName === "lobby") loadLobby();
    else if (viewName === "rank") loadRankView();
    else if (viewName === "creator" && window.ToviV5 && window.ToviV5.loadCreatorDashboard) window.ToviV5.loadCreatorDashboard();
    else if (viewName === "messages") loadMessagesView();
    else if (viewName === "apply") loadMyApplications();
    else if (viewName === "credits" && window.ToviCreditLegal && window.ToviCreditLegal.renderCreditDashboard) window.ToviCreditLegal.renderCreditDashboard();
    else if (viewName === "profile") loadAuthorView("my", state.activeToken, state.myProfileTab);
    else if (viewName === "author") loadAuthorView("auth", state.authorViewToken, state.authorViewTab);
    else if (viewName === "legal" && window.ToviCreditLegal && window.ToviCreditLegal.renderLegalView) window.ToviCreditLegal.renderLegalView();
    else if (viewName === "settings") setSettingsSection(state.settingsSection);
    else if (viewName === "diy" && state.diyStudio) state.diyStudio.drawStage();
    else if (viewName === "sandbox" && window.ToviSandbox) {
      window.ToviSandbox.init();
      window.ToviSandbox.refreshMyRpks();
    }
  }
  function loadMeta() {
    return __async(this, null, function* () {
      try {
        const { data } = yield apiJson("/api/v1/meta");
        if (data && data.ok) {
          state.meta = data;
          if (data.accountSuspension && data.accountSuspension.suspended) {
            showAccountSuspendedScreen(data.accountSuspension);
            return;
          }
          renderAboutVersion();
          const rpk = data.rpk;
          const gateLbl = $("gate-rpk-label");
          const gateBtn = $("gate-rpk-btn");
          if (gateLbl && rpk && rpk.versionName) {
            const chLbl = rpk.releaseChannelLabel || (rpk.isBeta ? "\u6D4B\u8BD5\u7248" : "\u6B63\u5F0F\u7248");
            const szLbl = rpk.sizeLabel || (rpk.sizeBytes ? Math.round(rpk.sizeBytes / 1024) + " KB" : "");
            gateLbl.textContent = `\u4E0B\u8F7D\u624B\u8868\u7AEF v${rpk.versionName}`;
            if (gateBtn) gateBtn.title = `\u4E0B\u8F7D\u624B\u8868\u7AEF v${rpk.versionName} \xB7 ${chLbl}${szLbl ? " (" + szLbl + ")" : ""}`;
          }
          renderLobbyCats();
          if (state.view === "settings" && state.settingsSection === "client") renderAppView();
        }
      } catch (e) {
      }
      loadLobbyTopicsAndTags();
    });
  }
  function loadLobbyTopicsAndTags() {
    return __async(this, null, function* () {
      try {
        const { data } = yield apiJson("/api/v1/topics");
        if (data && data.ok) {
          state.topics = Array.isArray(data.topics) ? data.topics : [];
          state.topTags = Array.isArray(data.tags) ? data.tags : [];
          renderLobbyTopicsAndTags();
        }
      } catch (e) {
      }
    });
  }
  function renderLobbyTopicsAndTags() {
    const tBox = $("lobby-topics");
    if (tBox) {
      tBox.innerHTML = "";
      (state.topics || []).forEach((tp) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "topic-chip" + (state.lobbyTopic === tp.id ? " active" : "");
        btn.innerHTML = `<span>${escHtml(tp.title)}</span><span style="opacity:.75;font-size:11px;">${Number(tp.count || 0)}</span>`;
        btn.title = tp.subtitle || tp.title;
        btn.addEventListener("click", () => {
          state.lobbyTopic = state.lobbyTopic === tp.id ? "" : tp.id;
          state.lobbyPage = 1;
          renderLobbyTopicsAndTags();
          loadLobby();
        });
        tBox.appendChild(btn);
      });
    }
    const gBox = $("lobby-tags");
    if (gBox) {
      gBox.innerHTML = "";
      (state.topTags || []).slice(0, 14).forEach((tg) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tag-pill-btn" + (state.lobbyTag === tg.tag ? " active" : "");
        b.textContent = "#" + tg.tag + " (" + tg.count + ")";
        b.addEventListener("click", () => {
          state.lobbyTag = state.lobbyTag === tg.tag ? "" : tg.tag;
          state.lobbyPage = 1;
          renderLobbyTopicsAndTags();
          loadLobby();
        });
        gBox.appendChild(b);
      });
    }
  }
  function renderLobbyCats() {
    const box = $("lobby-cats");
    const counts = state.meta && state.meta.counts || {};
    const totalAll = Object.keys(counts).filter((k) => k !== "diy").reduce((a, k) => a + (counts[k] || 0), 0);
    const list = [
      { id: "all", label: "\u63A8\u8350\u5168\u90E8", cnt: totalAll },
      { id: "fav", label: "\u6211\u7684\u6536\u85CF", cnt: state.favorites.length },
      { id: "dial", label: "\u8868\u76D8", cnt: counts.dial || 0 },
      { id: "icon", label: "\u56FE\u6807", cnt: counts.icon || 0 },
      { id: "font", label: "\u5168\u5C40\u5B57\u4F53", cnt: counts.font || 0 },
      { id: "headframe", label: "\u5934\u50CF\u6846", cnt: counts.headframe || 0 },
      { id: "wallpaper", label: "\u58C1\u7EB8", cnt: counts.wallpaper || 0 },
      { id: "personal_bg", label: "\u4E2A\u4EBA\u4E2D\u5FC3\u80CC\u666F", cnt: counts.personal_bg || 0 },
      { id: "theme", label: "\u6574\u5957", cnt: counts.theme || 0 },
      { id: "diy", label: "DIY", cnt: counts.diy || 0 }
    ];
    if (counts.bubble > 0) {
      list.splice(6, 0, { id: "bubble", label: "\u804A\u5929\u6C14\u6CE1", cnt: counts.bubble });
    }
    box.innerHTML = "";
    list.forEach((c) => {
      const chip = document.createElement("mdui-chip");
      chip.setAttribute("selectable", "");
      if (state.lobbyCat === c.id) chip.setAttribute("selected", "");
      chip.textContent = c.label + " (" + c.cnt + ")";
      chip.addEventListener("click", () => {
        state.lobbyCat = c.id;
        state.lobbyPage = 1;
        renderLobbyCats();
        loadLobby();
      });
      box.appendChild(chip);
    });
    [
      { id: "free", label: "\u514D\u8D39\u4F5C\u54C1" },
      { id: "paid", label: "\u4ED8\u8D39\u4F5C\u54C1" }
    ].forEach((pf) => {
      const chip = document.createElement("mdui-chip");
      chip.setAttribute("selectable", "");
      if (state.lobbyPrice === pf.id) chip.setAttribute("selected", "");
      chip.textContent = pf.label;
      chip.addEventListener("click", () => {
        state.lobbyPrice = state.lobbyPrice === pf.id ? "all" : pf.id;
        state.lobbyPage = 1;
        renderLobbyCats();
        loadLobby();
      });
      box.appendChild(chip);
    });
  }
  function syncBatchBar() {
    const bar = $("lobby-batch-bar");
    const cnt = $("lobby-batch-count");
    if (bar) bar.classList.toggle("hidden", !state.batchMode);
    if (cnt) cnt.textContent = `\u5DF2\u9009 ${state.selectedBatch.length} \u9879`;
  }
  function fmtByteSize(bytes, fallbackKb) {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + " MB";
    if (n > 0) return Math.max(1, Math.round(n / 1024)) + " KB";
    const kb = Number(fallbackKb || 0);
    if (kb >= 1024) return (kb / 1024).toFixed(2) + " MB";
    return kb + " KB";
  }
  function createResourceCard(it, opts) {
    opts = opts || {};
    const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
    const allowBatch = !isRpk && state.batchMode && !opts.inInbox && !opts.inMine;
    const isSel = allowBatch && state.selectedBatch.includes(it.id);
    const card = document.createElement("div");
    card.className = "res-card" + (isSel ? " batch-selected" : "");
    const catLbl = isRpk ? it.rpkCategoryLabel || "\u5FEB\u5E94\u7528" : CAT_LABELS[it.category] || it.category || "\u8D44\u6E90";
    const cs = it.compatSummary || it.feedback || {};
    const riskTag = cs.riskLevel === "high" ? `<span class="res-comm-tag" style="background:rgba(211,47,47,0.92);color:#fff;">\u98CE\u9669\u9884\u8B66</span>` : it.remixedFromId ? `<span class="res-comm-tag">\u590D\u523B</span>` : "";
    const commBadge = riskTag || (isRpk ? `<span class="res-comm-tag">${it.featured ? "\u88C5\u673A\u5FC5\u5907" : "v" + escHtml(it.versionName || "1.0")}</span>` : it.isCommunity ? `<span class="res-comm-tag">${it.visibility === "private" ? "\u79C1\u6709\u63A8\u9001" : "\u793E\u533A\u8FC7\u68C0"}</span>` : "");
    const selBadge = allowBatch ? `<span class="res-sel-pill">${isSel ? "\u5DF2\u9009" : "\u70B9\u9009"}</span>` : "";
    const dlCount = Number(it.downloads || 0);
    const lkCount = Number(it.likes || 0);
    const isLiked = Boolean(it.liked || it.isLiked);
    const authName = it.author || "Tovi\u5DE5\u4F5C\u5BA4";
    const avHtml = it.authorAvatar ? `<img class="res-author-av" src="${escHtml(it.authorAvatar)}" data-fb="${escHtml(it.authorAvatarFallback || "")}" alt="" />` : "";
    const authBadgeMini = renderVBadge(it.authorBadge, true);
    const timeStr = it.updatedAtText || it.createdAtText || "";
    const totFb = Number(cs.okCount || 0) + Number(cs.failCount || 0);
    let tagsMini = "";
    if (isRpk) {
      const rpkPills = [];
      if (totFb > 0) rpkPills.push(`${Math.round(Number(cs.okCount || 0) / totFb * 100)}%\u53EF\u7528`);
      if (Number(it.previewCount || 0) > 0) rpkPills.push(`${Number(it.previewCount)}\u5F20\u622A\u56FE`);
      if (rpkPills.length) {
        tagsMini = `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${rpkPills.map((t) => `<span style="font-size:10px;padding:1px 6px;border-radius:6px;background:rgb(var(--mdui-color-surface-container-highest));color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(t)}</span>`).join("")}</div>`;
      }
    } else if (Array.isArray(it.tags) && it.tags.length) {
      tagsMini = `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${it.tags.slice(0, 2).map((t) => `<span style="font-size:10px;padding:1px 6px;border-radius:6px;background:rgb(var(--mdui-color-surface-container-highest));color:rgb(var(--mdui-color-on-surface-variant));">#${escHtml(t)}</span>`).join("")}</div>`;
    }
    const thumbSrc = isRpk ? it.iconUrl || it.previewUrl || "/assets/logo_128.png" : it.previewUrl || "/assets/logo_128.png";
    const metaRight = isRpk ? `<span style="max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escHtml(it.packageName || "")}">${escHtml(it.packageName || "v" + (it.versionName || "1.0"))}</span>` : `<span>${it.isCombo ? `\u5957\u88C5(${it.partsCount || (it.parts ? it.parts.length : 0)}\u4EF6)` : "\u7C7B\u578B " + it.resType}</span>`;
    const ratingChip = Number(it.ratingCount || 0) > 0 ? `<span class="res-stat-chip"><span class="tovi-ic" data-icon="star_filled" data-icon-size="13"></span>${Number(it.ratingAvg || 0).toFixed(1)}</span>` : "";
    const hotChip = Number(it.hotScore || 0) > 0 ? `<span class="res-stat-chip" title="\u7EFC\u5408\u70ED\u5EA6"><span class="tovi-ic" data-icon="sparkles" data-icon-size="12"></span>${Number(it.hotScore || 0)}</span>` : "";
    const cPrice = Math.max(0, Number(it.creditPrice || 0));
    const coinMini = `<img src="/assets/credit_logo.svg" alt="" style="width:13px;height:13px;display:inline-block;" />`;
    const creditPillHtml = cPrice > 0 ? it.unlocked || it.isOwner ? `<span class="tp-credit-badge unlocked">${coinMini}\u5DF2\u89E3\u9501 \xB7 ${cPrice} Credit</span>` : `<span class="tp-credit-badge">${coinMini}${cPrice} Credit</span>` : "";
    card.innerHTML = `
      <div class="res-thumb-box${isRpk ? " is-rpk" : ""}">
        <img src="${escHtml(thumbSrc)}" data-fb="${escHtml(it.previewUrlFallback || "")}" loading="lazy" alt="${escHtml(it.name)}" />
        <span class="res-cat-tag">${escHtml(catLbl)}</span>
        ${commBadge}
        ${selBadge}
      </div>
      <div class="res-body">
        <div class="res-title">${escHtml(it.name)}</div>
        <div class="res-meta">
          <span>${fmtByteSize(it.sizeBytes, it.sizeKb)}</span>
          ${creditPillHtml || metaRight}
        </div>
        ${tagsMini}
        <div class="res-author-row">
          <span class="res-author-pill" data-author-tok="${escHtml(it.authorToken || "OFFICIAL")}">${avHtml}<span class="res-author-name">${escHtml(authName)}</span>${authBadgeMini}</span>
          <span class="res-author-time">${escHtml(timeStr)}</span>
        </div>
        <div class="res-stat-row">
          <span class="res-stat-chip"><span class="tovi-ic" data-icon="download" data-icon-size="13"></span>${dlCount}</span>
          <span class="res-stat-chip"><span class="tovi-ic" data-icon="${isLiked ? "heart_filled" : "heart"}" data-icon-size="13"></span>${lkCount}</span>
          ${ratingChip}
          ${hotChip}
        </div>
      </div>
    `;
    mountIcons(card);
    const authPill = card.querySelector(".res-author-pill");
    if (authPill) {
      authPill.addEventListener("click", (ev) => {
        if (allowBatch) return;
        ev.stopPropagation();
        openAuthorProfile(authPill.dataset.authorTok || "OFFICIAL");
      });
    }
    card.addEventListener("click", () => {
      if (allowBatch) {
        let nowSel = false;
        if (state.selectedBatch.includes(it.id)) {
          state.selectedBatch = state.selectedBatch.filter((x) => x !== it.id);
          nowSel = false;
        } else {
          state.selectedBatch.push(it.id);
          nowSel = true;
        }
        card.classList.toggle("batch-selected", nowSel);
        const pill = card.querySelector(".res-sel-pill");
        if (pill) pill.textContent = nowSel ? "\u5DF2\u9009" : "\u70B9\u9009";
        syncBatchBar();
        return;
      }
      openItemDetail(it.id, opts);
    });
    return card;
  }
  function loadLobby() {
    return __async(this, null, function* () {
      if (!isAuthenticated()) return;
      const grid = $("lobby-grid");
      const reqSeq = ++state.lobbyReqSeq;
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:36px;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u52A0\u8F7D\u8D44\u6E90...</div>`;
      const aw = getActiveWatch();
      const mName = aw ? aw.model || "" : "";
      const u = `/api/v1/catalog?category=${encodeURIComponent(state.lobbyCat)}&q=${encodeURIComponent(state.lobbyQuery)}&sort=${encodeURIComponent(state.lobbySort)}&price=${encodeURIComponent(state.lobbyPrice || "all")}&tag=${encodeURIComponent(state.lobbyTag)}&topic=${encodeURIComponent(state.lobbyTopic)}&compatOnly=${state.lobbyCompatOnly ? "1" : "0"}&model=${encodeURIComponent(mName)}&page=${state.lobbyPage}&pageSize=${state.lobbyPageSize}`;
      const { data } = yield apiJson(u);
      if (reqSeq !== state.lobbyReqSeq) return;
      if (!data || !data.ok) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:36px;">\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5</div>`;
        return;
      }
      state.lobbyTotal = data.total || 0;
      const items = data.items || [];
      grid.innerHTML = "";
      if (!items.length) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:rgb(var(--mdui-color-on-surface-variant));">\u5F53\u524D\u5206\u7C7B\u6216\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u5185\u5BB9</div>`;
      } else {
        items.forEach((it) => grid.appendChild(createResourceCard(it)));
      }
      const maxPage = Math.max(1, Math.ceil(state.lobbyTotal / state.lobbyPageSize));
      state.lobbyMaxPage = maxPage;
      if (state.lobbyPage > maxPage) state.lobbyPage = maxPage;
      $("lobby-pager").classList.toggle("hidden", state.lobbyTotal <= state.lobbyPageSize);
      $("lobby-page-info").textContent = `\u7B2C ${state.lobbyPage} / ${maxPage} \u9875\uFF08\u5171 ${state.lobbyTotal} \u9879\uFF09`;
      $("lobby-prev").disabled = state.lobbyPage <= 1;
      $("lobby-next").disabled = state.lobbyPage >= maxPage;
    });
  }
  let authorSearchSeq = 0;
  function loadAuthorSearchPanel(q, pickToken, panelId) {
    return __async(this, null, function* () {
      const targetPanelId = panelId || "lobby-author-panel";
      const panel = $(targetPanelId);
      if (!panel) return;
      const seq = ++authorSearchSeq;
      q = String(q || "").trim();
      if (!q || /^\d{6}$/.test(q)) {
        panel.classList.add("hidden");
        panel.innerHTML = "";
        return;
      }
      const { data } = yield apiJson(`/api/v1/authors/search?q=${encodeURIComponent(q)}`);
      if (seq !== authorSearchSeq) return;
      const list = data && data.ok && Array.isArray(data.authors) ? data.authors : [];
      if (!list.length) {
        panel.classList.add("hidden");
        panel.innerHTML = "";
        return;
      }
      const cur = list.find((a) => a.token === pickToken) || list[0];
      const avHtml = cur.avatarUrl ? `<img src="${escHtml(cur.avatarUrl)}" alt="" />` : `<span class="tovi-ic" data-icon="user"></span>`;
      const others = list.length > 1 ? `<div class="asp-others">${list.map((a) => `<button type="button" class="asp-chip${a.token === cur.token ? " on" : ""}" data-asp-tok="${escHtml(a.token)}">${escHtml(a.nickname)}</button>`).join("")}</div>` : "";
      panel.innerHTML = `
      ${others}
      <div class="asp-card">
        <div class="asp-av${cur.accountSuspended ? " is-suspended-av" : ""}">${avHtml}</div>
        <div class="asp-main">
          <div class="asp-name" style="min-width:0;"><span class="tovi-name-ellipsis">${escHtml(cur.nickname)}</span>${cur.accountSuspended ? "" : renderVBadge(cur.badge, true)}</div>
          ${cur.accountSuspended ? `${cur.bio ? `<div class="asp-bio">${escHtml(cur.bio)}</div>` : ""}<div class="asp-stat" style="opacity:.72;">\u8BE5\u8D26\u53F7\u56E0\u8FDD\u53CD\u793E\u533A\u89C4\u5B9A\u5DF2\u88AB\u5C01\u7981</div>` : `<div class="asp-bio">${escHtml(cur.bio || "\u8FD9\u4F4D\u521B\u4F5C\u8005\u8FD8\u6CA1\u6709\u7B80\u4ECB")}</div><div class="asp-stat">\u4F5C\u54C1 ${Number(cur.worksCount || 0)} \xB7 \u7C89\u4E1D ${Number(cur.followersCount || 0)}</div>`}
        </div>
        <mdui-button class="asp-go" variant="tonal">\u67E5\u770B\u4E3B\u9875</mdui-button>
      </div>
      ${cur.accountSuspended ? "" : `<div class="asp-works-title">${escHtml(cur.nickname)} \u7684\u4F5C\u54C1</div><div class="asp-works item-grid"><div class="asp-loading">\u6B63\u5728\u52A0\u8F7D...</div></div>`}`;
      panel.classList.remove("hidden");
      mountIcons(panel);
      panel.querySelectorAll("[data-asp-tok]").forEach((b) => b.addEventListener("click", () => loadAuthorSearchPanel(q, b.dataset.aspTok, targetPanelId)));
      const go = panel.querySelector(".asp-go");
      if (go) go.addEventListener("click", () => openAuthorProfile(cur.token));
      const nameEl = panel.querySelector(".asp-name");
      if (nameEl) nameEl.addEventListener("click", () => openAuthorProfile(cur.token));
      if (cur.accountSuspended) return;
      const wr = yield apiJson(`/api/v1/authors/${encodeURIComponent(cur.token)}`);
      if (seq !== authorSearchSeq) return;
      const wEl = panel.querySelector(".asp-works");
      const isRpkPanel = targetPanelId === "rpk-author-panel";
      const works = isRpkPanel ? wr.data && wr.data.ok && Array.isArray(wr.data.rpkWorks) ? wr.data.rpkWorks.slice(0, 8) : [] : wr.data && wr.data.ok && Array.isArray(wr.data.works) ? wr.data.works.slice(0, 8) : [];
      wEl.innerHTML = "";
      if (!works.length) {
        wEl.innerHTML = `<div class="asp-loading">${isRpkPanel ? "\u8FD8\u6CA1\u6709\u516C\u5F00 RPK \u5E94\u7528" : "\u8FD8\u6CA1\u6709\u516C\u5F00\u4F5C\u54C1"}</div>`;
      } else {
        works.forEach((it) => wEl.appendChild(createResourceCard(it)));
      }
      mountIcons(panel);
    });
  }
  function openItemDetail(itemId, opts) {
    return __async(this, null, function* () {
      if (!isAuthenticated()) {
        enforceAuthGate("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7\u540E\u518D\u67E5\u770B\u4F5C\u54C1\u8BE6\u60C5");
        return;
      }
      opts = opts || {};
      const isRpkGuess = String(itemId || "").startsWith("rpk_");
      const { data } = yield apiJson((isRpkGuess ? "/api/v1/rpk/item/" : "/api/v1/items/") + encodeURIComponent(itemId));
      if (!data || !data.ok || !data.item) {
        snack(data && data.error || "\u672A\u80FD\u83B7\u53D6\u8D44\u6E90\u8BE6\u60C5");
        return;
      }
      const it = data.item;
      const isRpk = it.store === "rpk" || it.category === "rpk" || String(it.id || "").startsWith("rpk_");
      const dlg = $("dlg-detail");
      dlg.setAttribute("headline", it.name || (isRpk ? "RPK \u5E94\u7528\u8BE6\u60C5" : "\u8D44\u6E90\u8BE6\u60C5"));
      const watchBoxes = state.watches.map((w) => `
      <mdui-checkbox class="det-push-chk" value="${escHtml(w.token)}" ${w.token === state.activeToken ? "checked" : ""}>
        ${escHtml(w.alias)} (${formatTok(w.token)})
      </mdui-checkbox>
    `).join("");
      const checksHtml = it.checks && it.checks.length ? `<div style="font-size:13px;font-weight:600;margin-top:8px;">\u56FA\u4EF6\u5408\u89C4\u6821\u9A8C\u8BB0\u5F55</div><div class="check-report">${it.checks.map((c) => `
            <div class="check-row">
              <span class="${c.ok ? "check-ok" : "check-bad"}" data-icon="${c.ok ? "check" : "error"}" data-icon-size="18"></span>
              <div><b>${escHtml(c.name)}</b>\uFF1A${escHtml(c.detail)}</div>
            </div>
          `).join("")}</div>` : "";
      const delHtml = it.canDelete || it.isOwner ? `<mdui-button id="det-del-btn" variant="outlined" size="small" style="color:rgb(var(--mdui-color-error))"><span slot="icon" class="tovi-ic" data-icon="delete"></span>\u4E0B\u67B6\u4F5C\u54C1</mdui-button>` : "";
      const inboxDelHtml = opts.inInbox && opts.inboxToken ? `<mdui-button id="det-unpush-btn" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="close"></span>\u79FB\u51FA\u63A8\u9001\u7BB1</mdui-button>` : "";
      const editHtml = it.canEdit ? `<mdui-button id="det-edit-btn" variant="tonal" size="small"><span slot="icon" class="tovi-ic" data-icon="edit"></span>\u4E8C\u6B21\u7F16\u8F91</mdui-button>` : "";
      const forkHtml = it.canRemix || it.hasLayout && it.layout ? `<mdui-button id="det-fork-btn" variant="tonal" size="small"><span slot="icon" class="tovi-ic" data-icon="fork"></span>\u590D\u523B / \u4E8C\u521B</mdui-button>` : "";
      const allowRemixSwitchHtml = it.canEdit || it.hasProject && it.canDelete ? `<label class="sw-label-row"><mdui-switch id="det-remix-switch" ${it.allowRemix !== false ? "checked" : ""}></mdui-switch><span>\u5141\u8BB8\u793E\u533A\u590D\u523B</span></label>` : "";
      const betaInfoDet = it.betaInfo || null;
      const isBetaDet = Boolean(it.isBeta || betaInfoDet && betaInfoDet.enabled);
      const betaOwnerPanelHtml = it.isOwner ? isBetaDet ? `<div class="tp-sec-block" style="border:1px solid rgba(124,58,237,0.35);background:rgba(124,58,237,0.06);">
             <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
               <div>
                 <div class="tp-sec-title" style="margin:0;color:#7C3AED;">\u7070\u5EA6\u5185\u6D4B\u4E2D \xB7 \u4EC5\u9080\u8BF7\u7801\u4E0E\u767D\u540D\u5355\u624B\u8868\u53EF\u89C1</div>
                 <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;">
                   \u4E13\u5C5E\u9080\u8BF7\u7801\uFF1A<b id="det-beta-code-txt" style="font-family:monospace;font-size:13.5px;color:rgb(var(--mdui-color-on-surface));">${escHtml(betaInfoDet && betaInfoDet.inviteCode || "-")}</b>
                   \xB7 \u5DF2\u52A0\u5165\u6D4B\u8BD5\u8005 <b>${Number(betaInfoDet && betaInfoDet.testerCount || 0)}</b> \u4EBA
                 </div>
               </div>
               <div style="display:flex;gap:6px;flex-wrap:wrap;">
                 <mdui-button id="det-beta-copy-btn" variant="outlined" size="small">\u590D\u5236\u7801</mdui-button>
                 <mdui-button id="det-beta-regen-btn" variant="outlined" size="small">\u6362\u65B0\u7801</mdui-button>
                 <mdui-button id="det-beta-wl-btn" variant="outlined" size="small">\u767D\u540D\u5355</mdui-button>
                 <mdui-button id="det-beta-grad-btn" variant="filled" size="small">\u4E00\u952E\u8F6C\u6B63\u516C\u5F00</mdui-button>
               </div>
             </div>
           </div>` : `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));">
             <span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u5F53\u524D\u4E3A\u516C\u5F00\u53D1\u5E03\u72B6\u6001\uFF1B\u5982\u9700\u4E34\u65F6\u6536\u56DE\u81F3\u7070\u5EA6\u5185\u6D4B\u9A8C\u8BC1\u4FEE\u590D\uFF0C\u53EF\u4E00\u952E\u8F6C\u5165\u5185\u6D4B\u901A\u9053</span>
             <mdui-button id="det-beta-enable-btn" variant="outlined" size="small">\u8F6C\u5165\u7070\u5EA6\u5185\u6D4B</mdui-button>
           </div>` : isBetaDet ? `<div class="tp-sec-block" style="border:1px solid rgba(124,58,237,0.3);background:rgba(124,58,237,0.06);font-size:12.5px;color:#7C3AED;font-weight:600;">\u60A8\u6B63\u5904\u4E8E\u300C\u7070\u5EA6\u5185\u6D4B / \u62A2\u5148\u4F53\u9A8C\u300D\u901A\u9053\uFF0C\u6B22\u8FCE\u4F7F\u7528\u4E0A\u65B9\u300C\u5411\u4F5C\u8005\u53CD\u9988\u300D\u63D0\u4EA4\u5B9E\u673A\u4F53\u9A8C\u4E0E Bug\uFF01</div>` : "";
      const allowWebDlSwitchHtml = it.isOwner ? `<label class="sw-label-row"><mdui-switch id="det-web-dl-switch" ${it.allowWebDownload !== false ? "checked" : ""}></mdui-switch><span>\u5141\u8BB8\u5B98\u7F51\u516C\u5F00\u4E0B\u8F7D\u539F\u5305</span></label>` : "";
      const allowHistDlSwitchHtml = isRpk && it.isOwner ? `<label class="sw-label-row"><mdui-switch id="det-hist-dl-switch" ${it.allowHistoryDownload !== false ? "checked" : ""}></mdui-switch><span>\u516C\u5F00\u5386\u53F2\u7248\u672C\u4E0B\u8F7D</span></label>` : "";
      const webDlBlocked = Boolean(it.allowWebDownload === false && !it.isOwner || it.webDownloadBlocked);
      const cs = it.compatSummary || it.feedback || { okCount: 0, failCount: 0, crashFailCount: 0, riskLevel: "normal", riskBanner: "", byModel: [], byMethod: [] };
      const previews = isRpk && Array.isArray(it.previewImages) ? it.previewImages : [];
      const rpkVersions = isRpk && Array.isArray(it.versions) ? it.versions : [];
      const rpkGalleryHtml = previews.length ? `<div class="tp-sec-block">
           <div class="tp-detail-gallery-head">
             <span>\u5E94\u7528\u622A\u56FE\uFF08${previews.length} / 10\uFF09</span>
             <span class="tp-gallery-hint">\u70B9\u51FB\u653E\u5927 \xB7 \u53CC\u51FB\u5168\u5C4F \xB7 \u5DE6\u53F3\u6ED1\u52A8\u5207\u6362</span>
           </div>
           <div class="tp-gallery-strip" id="det-rpk-gallery">
             ${previews.map((p, idx) => `<img class="tp-gallery-thumb" data-gidx="${idx}" src="${escHtml(p.thumbUrl || p.webUrl || p.watchUrl || "")}" alt="\u622A\u56FE ${idx + 1}" />`).join("")}
           </div>
         </div>` : "";
      const rpkNoticeHtml = isRpk && it.recommendChunkedWrite ? `<div class="tp-info-callout">\u5305\u4F53\u5927\u4E8E 1MB\uFF1A\u624B\u8868\u7AEF\u63A8\u8350\u4F7F\u7528\u300C\u65B9\u5F0F 4 \xB7 \u4E91\u7AEF\u5206\u7247\u76F4\u5199\u300D\uFF0C\u907F\u514D\u5C0F\u5185\u5B58\u624B\u8868\u672C\u5730\u89E3\u538B\u95EA\u9000\u3002</div>` : "";
      const rpkChangelogHtml = isRpk && it.changelog ? `<div class="tp-sec-block"><div class="tp-sec-title">\u7248\u672C\u66F4\u65B0\u65E5\u5FD7</div><div style="font-size:13px;line-height:1.65;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(it.changelog)}</div></div>` : "";
      const rpkPermsHtml = isRpk ? `<div class="tp-sec-block">
           <div class="tp-sec-title">\u58F0\u660E\u6743\u9650\u4E0E\u7CFB\u7EDF\u80FD\u529B</div>
           <div class="tp-perm-wrap">${(it.permissions || []).map((p) => `<span class="tp-perm-pill">${escHtml(p)}</span>`).join("") || `<span style="font-size:12.5px;opacity:.7;">\u65E0\u7279\u6B8A\u654F\u611F\u6743\u9650\u58F0\u660E</span>`}</div>
         </div>` : "";
      const rpkTakenDownBannerHtml = isRpk && it.isTakenDown ? `<div class="tp-err-banner" style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,.10);border:1px solid rgba(220,38,38,.3);color:#B91C1C;font-size:13px;line-height:1.55;">
           <b>\u8BE5\u4F5C\u54C1\u5F53\u524D\u5904\u4E8E\u540E\u53F0\u4E0B\u67B6\u72B6\u6001\uFF08\u4EC5\u4F5C\u8005\u672C\u4EBA\u53EF\u89C1\uFF09</b><br/>
           \u4E0B\u67B6\u539F\u56E0\uFF1A${escHtml(it.takedownReason || "\u7ECF\u5E73\u53F0\u5BA1\u6838\u4E0B\u67B6")}
           <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
             <mdui-button id="det-td-appeal-btn" variant="tonal" size="small">\u53D1\u8D77\u6B63\u5F0F\u7533\u8BC9</mdui-button>
             <mdui-button id="det-td-reupload-btn" variant="filled" size="small">\u6574\u6539\u540E\u91CD\u65B0\u63D0\u4EA4\u5BA1\u6838</mdui-button>
           </div>
         </div>` : "";
      const rpkHistHtml = isRpk ? `<div class="tp-sec-block" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
           <div>
             <div class="tp-sec-title" style="margin:0;">RPK \u5386\u53F2\u7248\u672C\uFF08\u5171 ${rpkVersions.length} \u4E2A\u65E7\u7248\uFF09</div>
             <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:2px;">
               ${rpkVersions.length ? it.allowHistoryDownload === false ? "\u53EF\u8FDB\u5165\u4E8C\u7EA7\u83DC\u5355\u67E5\u770B\u5386\u53F2\u7248\u672C\u6E05\u5355\uFF08\u4F5C\u8005\u5DF2\u5173\u95ED\u5386\u53F2\u7248\u672C\u4E0B\u8F7D\uFF09" : "\u8FDB\u5165\u4E8C\u7EA7\u83DC\u5355\u67E5\u770B\u5168\u90E8\u5386\u53F2\u7248\u672C\u3001\u7248\u672C\u68C0\u6D4B\u4E0E\u72EC\u7ACB\u4E0B\u8F7D" : "\u5F53\u524D\u5C1A\u65E0\u5386\u53F2\u8FED\u4EE3\u7248\u672C"}
             </div>
           </div>
           <mdui-button id="det-open-rpk-history-btn" variant="tonal" size="small" ${rpkVersions.length ? "" : "disabled"}>
             <span slot="icon" class="tovi-ic" data-icon="history"></span>
             \u67E5\u770B\u5386\u53F2\u7248\u672C (${rpkVersions.length})
           </mdui-button>
         </div>` : "";
      const rpkUpdHtml = isRpk && it.isOwner ? `<mdui-button id="det-rpk-upd-btn" variant="tonal" size="small"><span slot="icon" class="tovi-ic" data-icon="cloud_upload"></span>\u53D1\u5E03\u65B0\u7248\u66F4\u65B0</mdui-button>` : "";
      const rpkSideMetaHtml = isRpk ? `<div class="det-rpk-side-meta">
           <div><b>\u5305\u540D\uFF1A</b>${escHtml(it.packageName || "-")}</div>
           <div><b>\u7248\u672C\uFF1A</b>v${escHtml(it.versionName || "1.0")} (code ${Number(it.versionCode || 1)})</div>
           <div><b>\u5927\u5C0F\uFF1A</b>${fmtByteSize(it.sizeBytes, it.sizeKb)} \xB7 ${Number(it.fileCount || 0)} \u4E2A\u6587\u4EF6</div>
           <div><b>\u66F4\u65B0\uFF1A</b>${escHtml(it.updatedAtText || it.createdAtText || "-")}</div>
         </div>` : "";
      const rpkByMethodHtml = isRpk && Array.isArray(cs.byMethod) && cs.byMethod.length ? `<div class="tp-method-stats">${cs.byMethod.map((mt) => `<span class="tp-method-pill">${escHtml(mt.label)} \xB7 ${mt.ok}\u6210\u529F/${mt.fail}\u5931\u8D25</span>`).join("")}</div>` : "";
      const rpkMethodSelectHtml = isRpk ? `<mdui-select id="det-fb-method" variant="outlined" value="3" label="\u6240\u7528\u5B89\u88C5\u65B9\u5F0F">
           <mdui-menu-item value="3">\u65B9\u5F0F3 \xB7 \u672C\u5730\u89E3\u538B\u76F4\u5199</mdui-menu-item>
           <mdui-menu-item value="4">\u65B9\u5F0F4 \xB7 \u4E91\u7AEF\u5206\u7247\u76F4\u5199</mdui-menu-item>
           <mdui-menu-item value="1">\u65B9\u5F0F1 \xB7 \u7CFB\u7EDF\u5B89\u88C5\u5668URL</mdui-menu-item>
           <mdui-menu-item value="2">\u65B9\u5F0F2 \xB7 \u7F13\u5B58\u7CFB\u7EDF\u5B89\u88C5\u5668</mdui-menu-item>
         </mdui-select>` : "";
      const riskBannerHtml = cs.riskBanner ? `<div class="risk-banner">${escHtml(cs.riskBanner)}</div>` : "";
      const remixOriginHtml = it.remixedFromId ? `<div style="font-size:12px;color:rgb(var(--mdui-color-primary));font-weight:600;cursor:pointer;" id="det-remix-origin">\u590D\u523B\u81EA @${escHtml(it.remixedFromAuthor || "\u539F\u4F5C\u8005")} (${escHtml(it.remixedFromId)}) \u2192</div>` : "";
      const tagsHtml = Array.isArray(it.tags) && it.tags.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${it.tags.map((tg) => `<span style="font-size:11px;padding:3px 9px;border-radius:999px;background:rgb(var(--mdui-color-surface-container));color:rgb(var(--mdui-color-on-surface-variant));">#${escHtml(tg)}</span>`).join("")}</div>` : "";
      const comboPartsHtml = it.isCombo && Array.isArray(it.parts) && it.parts.length ? `<div style="display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:14px;background:rgb(var(--mdui-color-surface-container));">
           <div style="font-size:13px;font-weight:700;">\u5957\u88C5\u5305\u542B\u90E8\u4EF6 (${it.parts.length} \u4EF6 \xB7 \u70B9\u51FB\u53EF\u5355\u72EC\u67E5\u770B)</div>
           <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;">
             ${it.parts.map((pt) => `
               <div class="det-part-card" data-part-id="${escHtml(pt.id)}" style="display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:10px;background:rgb(var(--mdui-color-surface-container-low));cursor:pointer;">
                 <img src="${escHtml(pt.previewUrl || "/assets/logo_128.png")}" data-fb="${escHtml(pt.previewUrlFallback || "")}" style="width:36px;height:36px;border-radius:8px;object-fit:cover;flex-shrink:0;" alt="" />
                 <div style="min-width:0;">
                   <div style="font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(pt.name)}</div>
                   <div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(CAT_LABELS[pt.category] || pt.category)} \xB7 ${Number(pt.sizeKb || 0)}KB</div>
                 </div>
               </div>
             `).join("")}
           </div>
         </div>` : "";
      const isFav = state.favorites.includes(it.id);
      const fontTesterHtml = Number(it.resType) === 19 ? `<div class="font-tester-box">
           <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
             ${[
        { lbl: "\u6DF7\u5408\u793A\u4F8B", txt: "Tovi \u4E2A\u6027\u5B57\u4F53 12:30" },
        { lbl: "\u65E5\u671F\u65F6\u95F4", txt: "12:35 \u661F\u671F\u4E94 \u6674" },
        { lbl: "\u53E4\u8BD7\u6392\u5370", txt: "\u6625\u7720\u4E0D\u89C9\u6653 \u5904\u5904\u95FB\u557C\u9E1F" },
        { lbl: "\u72B6\u6001\u6570\u636E", txt: "\u7535\u91CF 98% \xB7 \u6B65\u6570 6420" }
      ].map((ps) => `<button type="button" class="tag-pill-btn det-font-preset" data-ftxt="${escHtml(ps.txt)}">${escHtml(ps.lbl)}</button>`).join("")}
           </div>
           <mdui-text-field id="det-font-text" variant="outlined" label="\u5728\u7EBF\u4E2D\u82F1\u6DF7\u6392\u9884\u89C8" value="Tovi \u4E2A\u6027\u5B57\u4F53 12:30" maxlength="24"></mdui-text-field>
           <img id="det-font-img" class="font-tester-img" src="/api/v1/font/preview?id=${encodeURIComponent(it.id)}&text=${encodeURIComponent("Tovi \u4E2A\u6027\u5B57\u4F53 12:30")}" alt="\u5B57\u4F53\u5B9E\u65F6\u8BD5\u5199" />
         </div>` : "";
      const feedbackBoxHtml = `
      <div class="feedback-box" id="det-fb-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:13px;font-weight:700;">${isRpk ? "\u591A\u673A\u578B\u4E0E\u5B89\u88C5\u65B9\u5F0F\u5B9E\u673A\u53CD\u9988" : "\u793E\u533A\u5404\u673A\u578B\u5B9E\u673A\u9A8C\u8BC1\u53CD\u9988"}</span>
          <span id="det-fb-totals" style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u53EF\u7528 ${Number(cs.okCount || 0)} \xB7 \u5F02\u5E38 ${Number(cs.failCount || 0)}</span>
        </div>
        <div id="det-fb-models" style="display:flex;gap:6px;flex-wrap:wrap;"></div>
        ${rpkByMethodHtml}
        <div class="det-fb-actions">
          ${rpkMethodSelectHtml}
          <mdui-button id="det-fb-ok-btn" size="small" variant="${cs.myVote && cs.myVote.status === "ok" ? "filled" : "tonal"}">\u5B9E\u6D4B\u53EF\u7528 \u2713</mdui-button>
          <mdui-button id="det-fb-fail-btn" size="small" variant="${cs.myVote && cs.myVote.status === "fail" ? "filled" : "outlined"}">\u53CD\u9988\u5F02\u5E38 \u2717</mdui-button>
        </div>
        <div id="det-fb-fail-form" class="hidden" style="display:flex;flex-direction:column;gap:8px;">
          <div id="det-fb-reason-seg" class="reason-pill-grid" data-val="black_screen">
            <button type="button" class="reason-pill active" data-rsn="black_screen">${isRpk ? "\u95EA\u9000/\u9ED1\u5C4F" : "\u5E94\u7528\u9ED1\u5C4F"}</button>
            <button type="button" class="reason-pill" data-rsn="reboot">\u6B7B\u673A\u91CD\u542F</button>
            <button type="button" class="reason-pill" data-rsn="layout">\u663E\u793A\u9519\u4F4D</button>
            <button type="button" class="reason-pill" data-rsn="install_err">\u5B89\u88C5\u62A5\u9519</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <mdui-text-field id="det-fb-note" variant="outlined" label="\u8865\u5145\u8BF4\u660E\uFF08\u53EF\u9009\uFF0C\u5982\u673A\u578B/\u56FA\u4EF6\uFF09" maxlength="80" style="flex:1;min-width:0;"></mdui-text-field>
            <mdui-button id="det-fb-fail-submit" variant="filled" size="small">\u63D0\u4EA4</mdui-button>
          </div>
        </div>
      </div>
    `;
      const bodyEl = $("dlg-detail-body");
      const publisherName = it.publisher || it.author || "Tovi\u5DE5\u4F5C\u5BA4";
      const workAuthorName = it.workAuthor || publisherName;
      const authorAv = it.authorAvatar ? `<img class="det-author-av" src="${escHtml(it.authorAvatar)}" data-fb="${escHtml(it.authorAvatarFallback || "")}" alt="${escHtml(publisherName)}" />` : `<div class="det-author-av" style="display:flex;align-items:center;justify-content:center;"><span class="tovi-ic" data-icon="user" data-icon-size="18"></span></div>`;
      const authorLvPill = it.authorLevel ? renderLevelPill(it.authorLevel, true) : "";
      const isLiked = Boolean(it.liked || it.isLiked);
      const cmtCountInit = Number(it.commentsCount != null ? it.commentsCount : it.commentCount || 0);
      const dlHref = isRpk ? it.rpkUrl || it.rpkFallbackUrl || it.resUrl || "" : it.resUrl || "";
      const dlFbHref = isRpk ? it.rpkFallbackUrl || "" : it.resUrlFallback || "";
      const mainThumbUrl = isRpk ? it.iconUrl || it.previewUrl || "/assets/logo_128.png" : it.previewUrl || "/assets/logo_128.png";
      const workIdChipHtml = `<button type="button" id="det-copy-work-id" class="det-id-copy-chip" title="\u70B9\u51FB\u590D\u5236\u4F5C\u54C1\u7F16\u53F7\uFF08\u7533\u8BC9\u6216\u53CD\u9988\u65F6\u4F7F\u7528\uFF09">ID: ${escHtml(it.id)}</button>`;
      const cPriceDet = Math.max(0, Number(it.creditPrice || 0));
      const isLockedDet = Boolean(cPriceDet > 0 && !it.unlocked && !it.isOwner);
      const creditChipDet = cPriceDet > 0 ? `<mdui-chip style="background:${isLockedDet ? "rgba(216,67,38,0.14)" : "rgba(22,163,74,0.14)"};color:${isLockedDet ? "#C63A1F" : "#15803D"};font-weight:700;"><img slot="icon" src="/assets/credit_logo.svg" alt="" style="width:15px;height:15px;" />${isLockedDet ? `${cPriceDet} Credit \u5151\u6362` : `\u5DF2\u89E3\u9501 (${cPriceDet} Credit)`}</mdui-chip>` : `<mdui-chip>\u514D\u8D39\u4F5C\u54C1</mdui-chip>`;
      const metaChipsHtml = isRpk ? `<mdui-chip>${escHtml(it.rpkCategoryLabel || "\u5FEB\u5E94\u7528")}</mdui-chip>
         <mdui-chip>v${escHtml(it.versionName || "1.0")} (code ${Number(it.versionCode || 1)})</mdui-chip>
         <mdui-chip>${fmtByteSize(it.sizeBytes, it.sizeKb)}</mdui-chip>
         <mdui-chip>${Number(it.fileCount || 0)} \u4E2A\u6587\u4EF6</mdui-chip>
         ${creditChipDet}
         ${workIdChipHtml}` : `<mdui-chip>${escHtml(CAT_LABELS[it.category] || it.category)}</mdui-chip>
         <mdui-chip>${it.sizeKb || 0} KB</mdui-chip>
         <mdui-chip>resType ${it.resType} \xB7 key ${escHtml(it.resKey)}</mdui-chip>
         ${Number(it.resType) === 9 && !it.isCombo ? `<mdui-chip>\u5168\u5206\u8FA8\u7387\u81EA\u9002\u5E94 (320\xD7360 \u7B49)</mdui-chip>` : ""}
         ${creditChipDet}
         ${workIdChipHtml}`;
      bodyEl.innerHTML = `
      <div>
        <img class="detail-preview${isRpk ? " is-rpk-icon" : ""}" src="${escHtml(mainThumbUrl)}" data-fb="${escHtml(it.previewUrlFallback || "")}" alt="${escHtml(it.name)}" />
        ${rpkSideMetaHtml}
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="det-author-bar clickable" id="det-author-bar">
          ${authorAv}
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;min-width:0;font-size:13.5px;font-weight:700;"><span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(var(--mdui-color-primary),0.12);color:rgb(var(--mdui-color-primary));flex:0 0 auto;">\u53D1\u5E03\u8005</span><span class="tovi-name-ellipsis">${escHtml(publisherName)}</span>${authorLvPill}${renderVBadge(it.authorBadge, true)}<span style="flex:0 0 auto;white-space:nowrap;font-size:11px;font-weight:500;color:rgb(var(--mdui-color-primary));margin-left:auto;">\u67E5\u770B\u4E3B\u9875 \u2192</span></div>
            <div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">
              ${it.updatedAtText || it.createdAtText ? (isRpk ? "\u66F4\u65B0\u4E8E " : "\u53D1\u5E03\u4E8E ") + escHtml(it.updatedAtText || it.createdAtText) : "\u5B98\u65B9\u7CBE\u9009"} \xB7 \u2193 <span id="det-dl-cnt">${Number(it.downloads || 0)}</span> \u6B21\u4E0B\u8F7D
            </div>
          </div>
        </div>
        <div class="det-meta-chips">
          ${metaChipsHtml}
        </div>
        <div class="det-interact-row">
          <mdui-button id="det-like-btn" variant="${isLiked ? "tonal" : "outlined"}" size="small">
            <span slot="icon" class="tovi-ic" data-icon="${isLiked ? "heart_filled" : "heart"}"></span>
            <span id="det-like-txt">${isLiked ? "\u5DF2\u8D5E" : "\u70B9\u8D5E"} (${Number(it.likes || 0)})</span>
          </mdui-button>
          <mdui-button id="det-fav-btn" variant="${isFav ? "tonal" : "outlined"}" size="small">
            <span slot="icon" class="tovi-ic" data-icon="${isFav ? "star_filled" : "star"}"></span>
            <span id="det-fav-txt">${isFav ? "\u5DF2\u6536\u85CF" : "\u6536\u85CF"}</span>
          </mdui-button>
          <mdui-button id="det-urge-btn" variant="outlined" size="small">
            <span slot="icon" class="tovi-ic" data-icon="sparkles"></span>
            <span id="det-urge-txt">\u50AC\u66F4 (${Number(it.urgeCount || 0)})</span>
          </mdui-button>
          <mdui-button id="det-cfb-btn" variant="outlined" size="small">
            <span slot="icon" class="tovi-ic" data-icon="bubble"></span>
            \u5411\u4F5C\u8005\u53CD\u9988
          </mdui-button>
          <mdui-button id="det-report-btn" variant="text" size="small" style="color:#DC2626;">
            <span slot="icon" class="tovi-ic" data-icon="shield"></span>
            \u4E3E\u62A5\u4F5C\u54C1
          </mdui-button>
          <span class="tp-hot-pill" id="det-hot-pill">\u70ED\u5EA6 ${Number(it.hotScore || 0)}</span>
        </div>
        <div class="tp-rate-box">
          <div class="tp-stars-row" id="det-stars-row" data-my="${Number(it.myRating || 0)}">
            ${[1, 2, 3, 4, 5].map((s) => `<button type="button" class="tp-star-btn ${Number(it.myRating || 0) >= s ? "filled" : ""}" data-star="${s}" title="\u8BC4 ${s} \u661F">${Number(it.myRating || 0) >= s ? "\u2605" : "\u2606"}</button>`).join("")}
          </div>
          <div class="tp-rate-meta" id="det-rate-meta">
            ${Number(it.ratingCount || 0) > 0 ? `<b>${Number(it.ratingAvg || 0).toFixed(1)} \u5206</b> (${Number(it.ratingCount)} \u4EBA\u8BC4\u5206)` : "\u6682\u65E0\u8BC4\u5206 \xB7 \u70B9\u51FB\u661F\u661F\u6253\u5206"}
          </div>
        </div>
        ${rpkTakenDownBannerHtml}
        ${rpkNoticeHtml}
        ${rpkGalleryHtml}
        <div style="display:flex;flex-wrap:wrap;gap:8px 16px;padding:10px 12px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">
          <span>\u4F5C\u54C1\u4F5C\u8005\uFF1A<b style="color:rgb(var(--mdui-color-on-surface));">${escHtml(workAuthorName)}</b></span>
          <span>\u53D1\u5E03\u8005\uFF1A<b style="color:rgb(var(--mdui-color-on-surface));">${escHtml(publisherName)}</b></span>
        </div>
        <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(it.desc || (isRpk ? "\u624B\u8868\u5FEB\u5E94\u7528" : "\u5DF2\u901A\u8FC7\u667A\u80FD\u624B\u8868\u56FA\u4EF6\u89C4\u8303\u6253\u5305"))}</p>
        ${(() => {
        const rLinks = Array.isArray(it.relatedLinks) ? it.relatedLinks.filter((x) => x && /^https?:\/\//i.test(String(x.url || ""))) : [];
        if (!rLinks.length) return "";
        return `
            <div class="det-links-box">
              <div class="det-links-head">
                <span class="det-links-head-l">
                  <span class="tovi-ic" data-icon="add_link" data-icon-size="16"></span>
                  <span>\u76F8\u5173\u94FE\u63A5 (${rLinks.length})</span>
                </span>
                <span style="font-size:11px;font-weight:500;color:rgb(var(--mdui-color-on-surface-variant));">\u7CFB\u7EDF\u81EA\u52A8\u89E3\u6790\u7AD9\u70B9\u4E0E\u5B89\u5168\u68C0\u6D4B</span>
              </div>
              <div class="det-links-list">
                ${rLinks.map((lk, idx) => {
          const isDanger = lk.riskLevel === "danger" || lk.riskLevel === "malicious";
          const rawFav = String(lk.faviconUrl || "").trim();
          let fallbackFav = "";
          try {
            const uObj = new URL(lk.url);
            fallbackFav = `${uObj.protocol}//${uObj.host}/favicon.ico`;
          } catch (_) {
          }
          const favSrc = /^https?:\/\//i.test(rawFav) ? rawFav : fallbackFav;
          return `
                  <div class="det-link-card ${isDanger ? "is-danger" : ""}">
                    <div class="det-link-main">
                      <span class="det-link-ic-badge">
                        ${favSrc ? `<img class="det-link-logo-img" src="${escHtml(favSrc)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';" />` : ""}
                        <span class="tovi-ic" data-icon="globe" data-icon-size="18" style="${favSrc ? "display:none;" : ""}"></span>
                      </span>
                      <div class="det-link-meta">
                        <div class="det-link-label-row">
                          <div class="det-link-label" title="${escHtml(lk.label || lk.siteTitle || lk.url)}">${escHtml(lk.label || lk.siteTitle || lk.url)}</div>
                          ${isDanger ? `<span class="det-link-danger-pill" title="${escHtml(lk.riskReason || "\u9AD8\u98CE\u9669\u5916\u90E8\u94FE\u63A5")}"><span class="tovi-ic" data-icon="shield" data-icon-size="12"></span>${escHtml(lk.riskTag || "\u5371\u9669\u7F51\u7AD9")}</span>` : ""}
                        </div>
                        <div class="det-link-url" title="${escHtml(lk.url)}">${escHtml(lk.url)}</div>
                        ${isDanger && lk.riskReason ? `<div class="det-link-risk-note">\u98CE\u9669\u63D0\u793A\uFF1A${escHtml(lk.riskReason)}</div>` : ""}
                      </div>
                    </div>
                    <div class="det-link-acts">
                      ${isDanger ? `<mdui-button class="det-visit-danger-btn" variant="tonal" size="small" data-danger-url="${escHtml(lk.url)}" data-danger-reason="${escHtml(lk.riskReason || "\u8BE5\u94FE\u63A5\u88AB\u7CFB\u7EDF\u6807\u8BB0\u4E3A\u98CE\u9669\u7F51\u7AD9")}" style="--mdui-color-secondary-container:254,226,226;--mdui-color-on-secondary-container:185,28,28;"><span slot="icon" class="tovi-ic" data-icon="external_link"></span>\u8C28\u614E\u8BBF\u95EE</mdui-button>` : `<mdui-button variant="tonal" size="small" href="${escHtml(lk.url)}" target="_blank" rel="noopener noreferrer"><span slot="icon" class="tovi-ic" data-icon="external_link"></span>\u8BBF\u95EE</mdui-button>`}
                      <mdui-button class="det-copy-link-btn" variant="outlined" size="small" data-copy-url="${escHtml(lk.url)}" data-lidx="${idx}">
                        <span slot="icon" class="tovi-ic" data-icon="copy"></span>
                        <span>\u590D\u5236</span>
                      </mdui-button>
                    </div>
                  </div>
                `;
        }).join("")}
              </div>
            </div>
          `;
      })()}
        ${rpkChangelogHtml}
        ${rpkPermsHtml}
        ${riskBannerHtml}
        ${remixOriginHtml}
        ${tagsHtml}
        ${comboPartsHtml}
        ${fontTesterHtml}
        ${feedbackBoxHtml}
        <div style="font-size:13px;font-weight:600;">\u63A8\u9001\u5230\u6211\u7ED1\u5B9A\u7684\u624B\u8868\uFF1A</div>
        <div class="watch-check-list">${watchBoxes}</div>
        <div class="det-actions-primary">
          <mdui-button id="det-push-btn" variant="filled">
            <span slot="icon" class="tovi-ic" data-icon="${isLockedDet ? "sparkles" : "push"}"></span>
            ${isLockedDet ? `\u4F7F\u7528 ${cPriceDet} Credit \u5151\u6362\u5E76\u63A8\u9001` : "\u7ACB\u5373\u63A8\u9001\u5230\u624B\u8868"}
          </mdui-button>
          ${webDlBlocked ? "" : `<mdui-button id="det-dl-zip-btn" variant="tonal" ${isLockedDet ? "" : `href="${escHtml(dlHref)}" target="_blank"`}>
            <span slot="icon" class="tovi-ic" data-icon="${isLockedDet ? "sparkles" : "download"}"></span>
            ${isLockedDet ? `\u6D88\u8017 ${cPriceDet} Credit \u89E3\u9501\u4E0B\u8F7D` : isRpk ? "\u4E0B\u8F7D .rpk \u79BB\u7EBF\u5305" : "\u4E0B\u8F7D\u539F ZIP \u5305"}
          </mdui-button>`}
        </div>
        ${webDlBlocked ? `<div class="det-nodl-badge"><span class="tovi-ic" data-icon="shield_check" data-icon-size="16"></span><span>\u4F5C\u8005\u5DF2\u5F00\u542F\u539F\u5305\u4FDD\u62A4\uFF1A\u5B98\u7F51\u4E0D\u63D0\u4F9B\u516C\u5F00\u4E0B\u8F7D\u94FE\u63A5\uFF0C\u8BF7\u4F7F\u7528\u300C\u7ACB\u5373\u63A8\u9001\u5230\u624B\u8868\u300D\u6216\u5728\u624B\u8868\u7AEF\u5B89\u88C5</span></div>` : ""}
        <div class="det-actions-secondary">
          ${!isLockedDet && !webDlBlocked && dlFbHref ? `<mdui-button id="det-dl-fb-btn" variant="outlined" size="small" href="${escHtml(dlFbHref)}" target="_blank">\u5907\u7528\u76F4\u94FE</mdui-button>` : ""}
          ${it.isOwner ? `<mdui-button id="det-edit-price-btn" variant="outlined" size="small">\u4FEE\u6539 Credit \u5B9A\u4EF7 (${cPriceDet})</mdui-button>` : ""}
          ${it.isOwner ? `<mdui-button id="det-edit-links-btn" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="add_link"></span>\u7BA1\u7406\u76F8\u5173\u94FE\u63A5 (${(it.relatedLinks || []).length}/5)</mdui-button>` : ""}
          ${rpkUpdHtml}
          ${editHtml}
          ${forkHtml}
          ${delHtml}
          ${inboxDelHtml}
        </div>
        ${allowRemixSwitchHtml || allowWebDlSwitchHtml || allowHistDlSwitchHtml ? `<div style="display:flex;gap:14px;flex-wrap:wrap;">${allowRemixSwitchHtml}${allowWebDlSwitchHtml}${allowHistDlSwitchHtml}</div>` : ""}
        ${betaOwnerPanelHtml}
        ${rpkHistHtml}
        ${checksHtml}
        <div class="det-comments-box">
          <div style="font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
            <span class="tovi-ic" data-icon="bubble" data-icon-size="16"></span>
            <span>\u8868\u53CB\u8BC4\u8BBA (<span id="det-cmt-cnt">${cmtCountInit}</span>)</span>
          </div>
          <div id="det-reply-banner" class="det-reply-banner hidden">
            <span id="det-reply-label">\u6B63\u5728\u56DE\u590D</span>
            <mdui-button id="det-reply-cancel" variant="text" size="small">\u53D6\u6D88</mdui-button>
          </div>
          <div class="det-cmt-composer">
            <button type="button" id="det-cmt-emoji-btn" class="tovi-emoji-trigger" title="\u63D2\u5165 Google Noto \u8868\u60C5"><img src="/assets/emoji/e05.png" alt="\u8868\u60C5" /></button>
            <button type="button" id="det-cmt-img-btn" class="det-cmt-img-btn" title="\u6DFB\u52A0\u8BC4\u8BBA\u56FE\u7247\uFF08\u6700\u591A3\u5F20 \xB7 AI\u5B89\u5168\u5BA1\u6838\uFF09"><span class="tovi-ic" data-icon="image" data-icon-size="18"></span></button>
            <input type="file" id="det-cmt-img-file" accept="image/*" multiple class="sr-file-input" />
            <mdui-text-field id="det-cmt-input" variant="outlined" label="\u5199\u4E0B\u8BC4\u4EF7\u6216\u4F7F\u7528\u53CD\u9988\uFF08\u652F\u6301\u8868\u60C5\u4E0E\u6652\u56FE\uFF09..." maxlength="240" style="flex:1;"></mdui-text-field>
            <mdui-button id="det-cmt-send" variant="filled">
              <span slot="icon" class="tovi-ic" data-icon="send"></span>
              \u53D1\u8868
            </mdui-button>
          </div>
          <div id="det-cmt-img-pending" class="det-cmt-img-pending hidden"></div>
          <div id="det-cmt-list" class="det-cmt-list"></div>
        </div>
      </div>
    `;
      mountIcons(bodyEl);
      if (previews.length) {
        bodyEl.querySelectorAll("#det-rpk-gallery .tp-gallery-thumb").forEach((imgEl) => {
          imgEl.addEventListener("click", () => {
            if (window.ToviPlayUI && window.ToviPlayUI.openLightbox) {
              window.ToviPlayUI.openLightbox(previews, Number(imgEl.dataset.gidx || 0));
            }
          });
        });
      }
      if ($("det-rpk-upd-btn")) {
        $("det-rpk-upd-btn").addEventListener("click", () => {
          dlg.open = false;
          if (window.ToviPlayUI && window.ToviPlayUI.openRpkUpdateFlow) {
            window.ToviPlayUI.openRpkUpdateFlow(it.id);
          }
        });
      }
      let replyState = null;
      function setReplyTarget(target) {
        replyState = target;
        const banner = $("det-reply-banner");
        const lbl = $("det-reply-label");
        if (banner && lbl) {
          if (target) {
            lbl.textContent = "\u56DE\u590D @" + (target.author || "\u8868\u53CB");
            banner.classList.remove("hidden");
            if ($("det-cmt-input")) $("det-cmt-input").focus();
          } else {
            banner.classList.add("hidden");
          }
        }
      }
      if ($("det-reply-cancel")) {
        $("det-reply-cancel").addEventListener("click", () => setReplyTarget(null));
      }
      if ($("det-author-bar")) {
        $("det-author-bar").addEventListener("click", () => {
          dlg.open = false;
          openAuthorProfile(it.authorToken || "OFFICIAL");
        });
      }
      if ($("det-copy-work-id")) {
        $("det-copy-work-id").addEventListener("click", () => {
          const wid = String(it.id || "");
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(wid).then(() => snack(`\u5DF2\u590D\u5236\u4F5C\u54C1 ID\uFF1A${wid}`)).catch(() => snack(`\u4F5C\u54C1 ID\uFF1A${wid}`));
          } else {
            snack(`\u4F5C\u54C1 ID\uFF1A${wid}`);
          }
        });
      }
      if ($("det-cfb-btn")) {
        $("det-cfb-btn").addEventListener("click", () => openCreatorFeedbackDialog(it, isRpk ? "rpk" : "theme"));
      }
      if ($("det-report-btn")) {
        $("det-report-btn").addEventListener("click", () => openReportDialog(it, isRpk ? "rpk" : "theme"));
      }
      if ($("det-urge-btn")) {
        $("det-urge-btn").addEventListener("click", () => __async(null, null, function* () {
          const ub = $("det-urge-btn");
          ub.disabled = true;
          try {
            const { data: data2 } = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/urge`, { method: "POST" });
            if (data2 && data2.ok) {
              it.urgeCount = Number(data2.urgeCount || (it.urgeCount || 0) + 1);
              $("det-urge-txt").textContent = `\u50AC\u66F4 (${it.urgeCount})`;
              if ($("det-hot-pill") && data2.hotScore !== void 0) $("det-hot-pill").textContent = `\u70ED\u5EA6 ${data2.hotScore}`;
              snack(data2.message || "\u50AC\u66F4\u5DF2\u9001\u8FBE\u4F5C\u8005");
            } else {
              snack(data2 && data2.error || "\u50AC\u66F4\u5931\u8D25");
            }
          } finally {
            ub.disabled = false;
          }
        }));
      }
      if ($("det-stars-row")) {
        $("det-stars-row").querySelectorAll(".tp-star-btn").forEach((sb) => {
          sb.addEventListener("click", () => __async(null, null, function* () {
            const stars = Number(sb.dataset.star || 0);
            if (!stars) return;
            const { data: data2 } = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/rate`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ stars })
            });
            if (data2 && data2.ok) {
              it.myRating = stars;
              it.ratingAvg = data2.ratingAvg;
              it.ratingCount = data2.ratingCount;
              $("det-stars-row").querySelectorAll(".tp-star-btn").forEach((b2) => {
                const v2 = Number(b2.dataset.star || 0);
                b2.classList.toggle("filled", v2 <= stars);
                b2.textContent = v2 <= stars ? "\u2605" : "\u2606";
              });
              if ($("det-rate-meta")) $("det-rate-meta").innerHTML = `<b>${Number(data2.ratingAvg || 0).toFixed(1)} \u5206</b> (${Number(data2.ratingCount || 0)} \u4EBA\u8BC4\u5206 \xB7 \u6211\u8BC4 ${stars} \u661F)`;
              if ($("det-hot-pill") && data2.hotScore !== void 0) $("det-hot-pill").textContent = `\u70ED\u5EA6 ${data2.hotScore}`;
              snack(`\u5DF2\u6253 ${stars} \u661F`);
            } else {
              snack(data2 && data2.error || "\u8BF7\u5148\u767B\u5F55\u540E\u518D\u8BC4\u5206");
            }
          }));
        });
      }
      $("det-like-btn").addEventListener("click", () => __async(null, null, function* () {
        const btn = $("det-like-btn");
        if (btn.loading) return;
        btn.loading = true;
        try {
          const r = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/like`, { method: "POST" });
          if (r.data && r.data.ok) {
            $("det-like-txt").textContent = `${r.data.liked ? "\u5DF2\u8D5E" : "\u70B9\u8D5E"} (${r.data.likes})`;
            if ($("det-hot-pill") && r.data.hotScore !== void 0) $("det-hot-pill").textContent = `\u70ED\u5EA6 ${r.data.hotScore}`;
            btn.setAttribute("variant", r.data.liked ? "tonal" : "outlined");
            const ic = btn.querySelector("[data-icon]");
            if (ic) {
              ic.setAttribute("data-icon", r.data.liked ? "heart_filled" : "heart");
              mountIcons(btn);
            }
            snack(r.data.liked ? "\u5DF2\u70B9\u8D5E\u652F\u6301\uFF08\u4E0E\u624B\u8868\u5B9E\u65F6\u540C\u6B65\uFF09" : "\u5DF2\u53D6\u6D88\u70B9\u8D5E");
            if (state.view === "lobby") {
              if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
              else loadLobby();
            }
          } else {
            snack(r.data && r.data.error || "\u70B9\u8D5E\u5931\u8D25");
          }
        } finally {
          btn.loading = false;
        }
      }));
      const webDlSw = $("det-web-dl-switch");
      if (webDlSw) {
        webDlSw.addEventListener("change", (e) => __async(null, null, function* () {
          const allow = Boolean(e.target.checked);
          const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/download-policy` : `/api/v1/items/${encodeURIComponent(it.id)}/download-policy`;
          const { data: data2 } = yield apiJson(ep, { method: "POST", body: JSON.stringify({ allowWebDownload: allow }) });
          if (data2 && data2.ok) {
            snack(data2.message || (allow ? "\u5DF2\u5141\u8BB8\u5B98\u7F51\u516C\u5F00\u4E0B\u8F7D" : "\u5DF2\u7981\u6B62\u5B98\u7F51\u516C\u5F00\u4E0B\u8F7D"));
          } else {
            e.target.checked = !allow;
            snack(data2 && data2.error || "\u66F4\u65B0\u5931\u8D25");
          }
        }));
      }
      const histDlSw = $("det-hist-dl-switch");
      if (histDlSw) {
        histDlSw.addEventListener("change", (e) => __async(null, null, function* () {
          const allow = Boolean(e.target.checked);
          const { data: data2 } = yield apiJson(`/api/v1/rpk/${encodeURIComponent(it.id)}/download-policy`, {
            method: "POST",
            body: JSON.stringify({ allowHistoryDownload: allow })
          });
          if (data2 && data2.ok) {
            it.allowHistoryDownload = allow;
            it.canDownloadHistory = Boolean(allow || it.isOwner);
            snack(data2.message || (allow ? "\u5DF2\u516C\u5F00\u5386\u53F2\u7248\u672C\u4E0B\u8F7D" : "\u5DF2\u5173\u95ED\u5386\u53F2\u7248\u672C\u4E0B\u8F7D"));
          } else {
            e.target.checked = !allow;
            snack(data2 && data2.error || "\u66F4\u65B0\u5931\u8D25");
          }
        }));
      }
      if ($("det-beta-copy-btn")) {
        $("det-beta-copy-btn").addEventListener("click", () => {
          const code = ($("det-beta-code-txt") && $("det-beta-code-txt").textContent || "").trim();
          if (!code || code === "-") return;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => snack(`\u5DF2\u590D\u5236\u5185\u6D4B\u9080\u8BF7\u7801\uFF1A${code}`)).catch(() => snack(`\u5185\u6D4B\u9080\u8BF7\u7801\uFF1A${code}`));
          } else {
            snack(`\u5185\u6D4B\u9080\u8BF7\u7801\uFF1A${code}`);
          }
        });
      }
      if ($("det-beta-regen-btn")) {
        $("det-beta-regen-btn").addEventListener("click", () => __async(null, null, function* () {
          const ok = yield window.ToviUiModal.confirm({ title: "\u91CD\u65B0\u751F\u6210\u5185\u6D4B\u9080\u8BF7\u7801", message: "\u66F4\u6362\u540E\u65E7\u9080\u8BF7\u7801\u5C06\u5931\u6548\uFF08\u5DF2\u52A0\u5165\u7684\u6D4B\u8BD5\u8005\u4E0D\u53D7\u5F71\u54CD\uFF09\uFF0C\u786E\u8BA4\u66F4\u6362\uFF1F", confirmText: "\u66F4\u6362" });
          if (!ok) return;
          const r = yield apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ regenerateCode: true }) });
          if (r.data && r.data.ok) {
            snack(r.data.message || "\u5DF2\u66F4\u6362\u5185\u6D4B\u7801");
            openItemDetail(it.id);
          } else {
            snack(r.data && r.data.error || "\u64CD\u4F5C\u5931\u8D25");
          }
        }));
      }
      if ($("det-beta-wl-btn")) {
        $("det-beta-wl-btn").addEventListener("click", () => __async(null, null, function* () {
          const curWl = (it.betaInfo && it.betaInfo.whitelistTokens || []).join(", ");
          const val = yield window.ToviUiModal.prompt({
            title: "\u7F16\u8F91\u5185\u6D4B\u767D\u540D\u5355\u624B\u8868\u4EE4\u724C",
            message: "\u767D\u540D\u5355\u5185\u7684\u624B\u8868\u65E0\u9700\u8F93\u5165\u9080\u8BF7\u7801\u5373\u53EF\u76F4\u63A5\u67E5\u770B\u4F53\u9A8C\uFF08\u591A\u4E2A\u4EE4\u724C\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694\uFF09\uFF1A",
            label: "\u767D\u540D\u5355\u624B\u8868\u4EE4\u724C",
            value: curWl,
            confirmText: "\u4FDD\u5B58\u767D\u540D\u5355"
          });
          if (val === null) return;
          const r = yield apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ whitelistTokens: val }) });
          if (r.data && r.data.ok) {
            snack("\u5DF2\u66F4\u65B0\u5185\u6D4B\u767D\u540D\u5355");
            openItemDetail(it.id);
          } else {
            snack(r.data && r.data.error || "\u4FDD\u5B58\u5931\u8D25");
          }
        }));
      }
      if ($("det-beta-grad-btn")) {
        $("det-beta-grad-btn").addEventListener("click", () => __async(null, null, function* () {
          const ok = yield window.ToviUiModal.confirm({
            title: "\u4E00\u952E\u8F6C\u6B63\u5E76\u516C\u5F00\u53D1\u5E03",
            message: "\u8F6C\u6B63\u540E\u4F5C\u54C1\u5C06\u7ACB\u5373\u51FA\u73B0\u5728\u516C\u5171\u5927\u5385\u4F9B\u5168\u4F53\u8868\u53CB\u4E0B\u8F7D\u4F53\u9A8C\uFF08\u539F\u6709\u8BC4\u8BBA\u3001\u8BC4\u5206\u3001\u53CD\u9988\u4E0E\u7248\u672C\u8BB0\u5F55\u5168\u90E8\u4FDD\u7559\uFF09\uFF0C\u786E\u8BA4\u8F6C\u6B63\uFF1F",
            confirmText: "\u7ACB\u5373\u8F6C\u6B63\u516C\u5F00"
          });
          if (!ok) return;
          const r = yield apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ graduate: true }) });
          if (r.data && r.data.ok) {
            snack(r.data.message || "\u5DF2\u4E00\u952E\u8F6C\u6B63\u516C\u5F00\u53D1\u5E03\uFF01");
            openItemDetail(it.id);
            loadCatalog();
          } else {
            snack(r.data && r.data.error || "\u8F6C\u6B63\u5931\u8D25");
          }
        }));
      }
      if ($("det-beta-enable-btn")) {
        $("det-beta-enable-btn").addEventListener("click", () => __async(null, null, function* () {
          const ok = yield window.ToviUiModal.confirm({
            title: "\u8F6C\u5165\u7070\u5EA6\u5185\u6D4B\u901A\u9053",
            message: "\u5F00\u542F\u540E\u4F5C\u54C1\u5C06\u6682\u65F6\u4ECE\u516C\u5171\u5927\u5385\u9690\u85CF\uFF0C\u4EC5\u60A8\u672C\u4EBA\u3001\u767D\u540D\u5355\u624B\u8868\u53CA\u51ED\u65B0\u751F\u6210\u7684 8 \u4F4D\u5185\u6D4B\u7801\u52A0\u5165\u7684\u6D4B\u8BD5\u8005\u53EF\u89C1\u3002",
            confirmText: "\u5F00\u542F\u7070\u5EA6\u5185\u6D4B"
          });
          if (!ok) return;
          const r = yield apiJson(`/api/v1/beta/${encodeURIComponent(it.id)}/config`, { method: "POST", body: JSON.stringify({ enabled: true }) });
          if (r.data && r.data.ok) {
            snack(r.data.message || "\u5DF2\u8F6C\u5165\u7070\u5EA6\u5185\u6D4B");
            openItemDetail(it.id);
            loadCatalog();
          } else {
            snack(r.data && r.data.error || "\u64CD\u4F5C\u5931\u8D25");
          }
        }));
      }
      const tdAppealBtn = $("det-td-appeal-btn");
      if (tdAppealBtn) {
        tdAppealBtn.addEventListener("click", () => {
          dlg.open = false;
          openWorkAppealDialog(it.id, "");
        });
      }
      const tdReupBtn = $("det-td-reupload-btn");
      if (tdReupBtn) {
        tdReupBtn.addEventListener("click", () => {
          dlg.open = false;
          switchView("upload");
          if (window.ToviPlayUI && window.ToviPlayUI.switchUploadTab) window.ToviPlayUI.switchUploadTab("rpk");
          snack("\u8BF7\u4E0A\u4F20\u6574\u6539\u540E\u7684 .rpk \u5305\uFF0C\u7CFB\u7EDF\u5C06\u81EA\u52A8\u590D\u7528\u539F\u4F5C\u54C1\u7F16\u53F7\u63D0\u4EA4\u7BA1\u7406\u5458\u590D\u5BA1");
        });
      }
      const openHistBtn = $("det-open-rpk-history-btn");
      if (openHistBtn && rpkVersions.length) {
        openHistBtn.addEventListener("click", () => openRpkHistoryListDialog(it, isLockedDet, webDlBlocked));
      }
      const dlZipBtn = $("det-dl-zip-btn");
      if (dlZipBtn) {
        dlZipBtn.addEventListener("click", (ev) => __async(null, null, function* () {
          if (isLockedDet && window.ToviCreditLegal && window.ToviCreditLegal.confirmAndPurchase) {
            ev.preventDefault();
            window.ToviCreditLegal.confirmAndPurchase(it, () => {
              openItemDetail(it.id, opts);
            });
            return;
          }
          const r = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/download`, { method: "POST" });
          if (r.data && r.data.ok && $("det-dl-cnt")) {
            $("det-dl-cnt").textContent = String(r.data.downloads || 0);
          }
        }));
      }
      bodyEl.querySelectorAll(".det-visit-danger-btn").forEach((btn) => {
        btn.addEventListener("click", () => __async(null, null, function* () {
          const u = btn.dataset.dangerUrl || "";
          const reason = btn.dataset.dangerReason || "\u8BE5\u5916\u90E8\u7F51\u7AD9\u5B58\u5728\u5B89\u5168\u98CE\u9669";
          if (!u) return;
          const ok = yield window.ToviUiModal.confirm({
            title: "\u9AD8\u98CE\u9669\u5916\u90E8\u94FE\u63A5\u8B66\u544A",
            message: `\u7CFB\u7EDF\u81EA\u52A8\u68C0\u6D4B\u5230\u76EE\u6807\u7F51\u7AD9\u5B58\u5728\u98CE\u9669\uFF1A
${reason}

\u76EE\u6807\u5730\u5740\uFF1A${u}

\u8BF7\u52FF\u5728\u8BE5\u7F51\u7AD9\u8F93\u5165\u624B\u8868\u8D26\u53F7\u3001\u5BC6\u7801\u6216\u5411\u964C\u751F\u4EBA\u8F6C\u8D26\u3002\u786E\u8BA4\u4ECD\u8981\u7EE7\u7EED\u6253\u5F00\u5417\uFF1F`,
            confirmText: "\u6211\u5DF2\u77E5\u6653\u98CE\u9669\uFF0C\u7EE7\u7EED\u6253\u5F00",
            cancelText: "\u53D6\u6D88\u8BBF\u95EE",
            danger: true
          });
          if (ok) window.open(u, "_blank", "noopener,noreferrer");
        }));
      });
      bodyEl.querySelectorAll(".det-copy-link-btn").forEach((btn) => {
        btn.addEventListener("click", () => __async(null, null, function* () {
          const u = btn.dataset.copyUrl || "";
          if (!u) return;
          let ok = false;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              yield navigator.clipboard.writeText(u);
              ok = true;
            }
          } catch (_) {
          }
          if (!ok) {
            try {
              const ta = document.createElement("textarea");
              ta.value = u;
              ta.style.position = "fixed";
              ta.style.opacity = "0";
              document.body.appendChild(ta);
              ta.select();
              ok = document.execCommand("copy");
              document.body.removeChild(ta);
            } catch (_) {
            }
          }
          snack(ok ? "\u5DF2\u590D\u5236\u76F8\u5173\u94FE\u63A5\u5230\u526A\u8D34\u677F" : `\u94FE\u63A5\u5730\u5740\uFF1A${u}`);
          const ic = btn.querySelector(".tovi-ic");
          if (ic && ok) {
            ic.setAttribute("data-icon", "check");
            mountIcons(btn);
            setTimeout(() => {
              ic.setAttribute("data-icon", "copy");
              mountIcons(btn);
            }, 1400);
          }
        }));
      });
      const editLinksBtn = $("det-edit-links-btn");
      if (editLinksBtn) {
        editLinksBtn.addEventListener("click", () => {
          const dlgLk = $("dlg-edit-links");
          if (!dlgLk) return;
          const ed = createRelatedLinksEditor("dlg-links-editor", it.relatedLinks || []);
          const cancelBtn = $("dlg-links-cancel");
          const saveBtn = $("dlg-links-save");
          if (cancelBtn) cancelBtn.onclick = () => {
            dlgLk.open = false;
          };
          if (saveBtn) {
            saveBtn.onclick = () => __async(null, null, function* () {
              const res = ed ? ed.getLinks(true) : { ok: true, links: [] };
              if (!res.ok) {
                snack(res.error || "\u8BF7\u68C0\u67E5\u76F8\u5173\u94FE\u63A5\u683C\u5F0F");
                return;
              }
              saveBtn.loading = true;
              try {
                const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/links` : `/api/v1/items/${encodeURIComponent(it.id)}/links`;
                const r = yield apiJson(ep, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ relatedLinks: res.links })
                });
                if (r.data && r.data.ok) {
                  dlgLk.open = false;
                  snack(r.data.message || "\u76F8\u5173\u94FE\u63A5\u5DF2\u66F4\u65B0");
                  openItemDetail(it.id, opts);
                } else {
                  snack(r.data && r.data.error || "\u4FDD\u5B58\u76F8\u5173\u94FE\u63A5\u5931\u8D25");
                }
              } finally {
                saveBtn.loading = false;
              }
            });
          }
          dlgLk.open = true;
        });
      }
      const editPriceBtn = $("det-edit-price-btn");
      if (editPriceBtn) {
        editPriceBtn.addEventListener("click", () => __async(null, null, function* () {
          const sum = window.ToviCreditLegal && window.ToviCreditLegal.getSummary && window.ToviCreditLegal.getSummary() || {};
          const maxP = Number(sum.maxPrice || 50);
          const inp = yield window.ToviUiModal.prompt({
            title: "\u4FEE\u6539\u4F5C\u54C1 Credit \u5B9A\u4EF7",
            message: `\u8BBE\u7F6E\u65B0\u7684\u5151\u6362\u79EF\u5206\u4EF7\u683C\uFF080 \u8868\u793A\u514D\u8D39\u4E0A\u67B6\uFF0C\u5141\u8BB8\u8303\u56F4 0 ~ ${maxP} Credit\uFF09\uFF1A`,
            label: `Credit \u5B9A\u4EF7\uFF080 ~ ${maxP}\uFF09`,
            value: String(cPriceDet),
            type: "number",
            min: 0,
            max: maxP,
            confirmText: "\u4FDD\u5B58\u5B9A\u4EF7"
          });
          if (inp === null) return;
          const np = parseInt(String(inp).trim(), 10);
          if (isNaN(np) || np < 0 || np > maxP) {
            snack(`\u8BF7\u8F93\u5165 0 ~ ${maxP} \u4E4B\u95F4\u7684\u6574\u6570`);
            return;
          }
          const ep = isRpk ? `/api/v1/rpk/${encodeURIComponent(it.id)}/price` : `/api/v1/items/${encodeURIComponent(it.id)}/price`;
          const r = yield apiJson(ep, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ creditPrice: np })
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || "\u5B9A\u4EF7\u5DF2\u66F4\u65B0");
            openItemDetail(it.id, opts);
            if (state.view === "lobby") loadLobby();
          } else {
            snack(r.data && r.data.error || "\u5B9A\u4EF7\u66F4\u65B0\u5931\u8D25");
          }
        }));
      }
      function loadDetailComments() {
        return __async(this, null, function* () {
          const listEl = $("det-cmt-list");
          if (!listEl) return;
          const r = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/comments`);
          const cmts = r.data && r.data.ok && Array.isArray(r.data.comments) ? r.data.comments : [];
          if ($("det-cmt-cnt")) $("det-cmt-cnt").textContent = String(cmts.length);
          if (!cmts.length) {
            listEl.innerHTML = `<div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));padding:6px 0;">\u6682\u65E0\u8BC4\u8BBA\uFF0C\u6765\u53D1\u8868\u7B2C\u4E00\u6761\u4F53\u9A8C\u5427\uFF01</div>`;
            return;
          }
          const byId = {};
          cmts.forEach((c) => {
            if (c && c.id) byId[c.id] = c;
          });
          const roots = [];
          const repliesByRoot = {};
          cmts.forEach((c) => {
            if (!c) return;
            const rid = c.rootId && byId[c.rootId] ? c.rootId : c.replyToId && byId[c.replyToId] ? c.replyToId : "";
            if (rid && rid !== c.id) {
              if (!repliesByRoot[rid]) repliesByRoot[rid] = [];
              repliesByRoot[rid].push(c);
            } else {
              roots.push(c);
            }
          });
          Object.keys(repliesByRoot).forEach((rk) => {
            repliesByRoot[rk].sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
          });
          const renderOneRow = (c, isSub, rootIdForRow) => {
            const cavInner = c.avatarUrl ? `<img class="det-cmt-av${isSub ? " sub" : ""}" data-cmt-tok="${escHtml(c.authorToken || "")}" src="${escHtml(c.avatarUrl)}" data-fb="${escHtml(c.avatarUrlFallback || "")}" alt="" style="cursor:pointer;" />` : `<div class="det-cmt-av${isSub ? " sub" : ""}" data-cmt-tok="${escHtml(c.authorToken || "")}" style="cursor:pointer;"><span class="tovi-ic" data-icon="user" data-icon-size="${isSub ? 13 : 16}"></span></div>`;
            const cav = `<div class="det-cmt-av-wrap${isSub ? " sub" : ""}">${cavInner}${c.headframeUrl ? `<img class="tovi-hf-ov" src="${escHtml(c.headframeUrl)}" alt="" />` : ""}</div>`;
            const delB = c.canDelete ? `<button type="button" class="det-cmt-act-btn danger det-cmt-del" data-cid="${escHtml(c.id)}">\u5220\u9664</button>` : "";
            const authBadge = c.isAuthor ? `<span class="cmt-author-badge">\u4F5C\u8005</span>` : "";
            const vBadgeCmt = renderVBadge(c.authorBadge, true);
            const lvCmt = renderLevelPill(c.authorLevel, true);
            const showMention = c.replyToAuthor && (!isSub || c.replyToId && c.replyToId !== rootIdForRow);
            const replyTag = showMention ? `<span class="cmt-reply-tag">\u56DE\u590D @${escHtml(c.replyToAuthor)}</span>` : "";
            const cmtImgs = Array.isArray(c.images) ? c.images.filter((u) => typeof u === "string" && u) : [];
            const cmtImgsHtml = cmtImgs.length ? `<div class="det-cmt-imgs">${cmtImgs.map((u, idx) => `<img class="det-cmt-img-thumb" src="${escHtml(u)}" data-cmt-imgs='${escHtml(JSON.stringify(cmtImgs))}' data-iidx="${idx}" loading="lazy" alt="\u8BC4\u8BBA\u914D\u56FE" />`).join("")}</div>` : "";
            return `
          <div class="${isSub ? "det-cmt-sub-item" : "det-cmt-item"}">
            ${cav}
            <div style="flex:1;min-width:0;">
              <div class="det-cmt-head-row">
                <span class="det-cmt-author" data-cmt-tok="${escHtml(c.authorToken || "")}"><span class="tovi-name-ellipsis">${escHtml(c.author || "\u8868\u53CB")}</span>${lvCmt}${vBadgeCmt}${authBadge}</span>
                <span class="det-cmt-time">${escHtml(c.createdAtText || "")}</span>
              </div>
              <div class="det-cmt-body">${replyTag}${escHtml(c.text || "")}</div>
              ${cmtImgsHtml}
              <div class="det-cmt-ops">
                <button type="button" class="det-cmt-act-btn det-cmt-reply" data-cid="${escHtml(c.id)}" data-cauthor="${escHtml(c.author || "\u8868\u53CB")}" data-ctok="${escHtml(c.authorToken || "")}">\u56DE\u590D</button>
                ${delB}
              </div>
            </div>
          </div>
        `;
          };
          listEl.innerHTML = roots.map((root) => {
            const subs = repliesByRoot[root.id] || [];
            let subHtml = "";
            if (subs.length) {
              const needFold = subs.length > 2;
              const toggleBtn = needFold ? `<button type="button" class="det-cmt-fold-btn" data-thread-id="${escHtml(root.id)}" data-expanded="0">\u52A0\u8F7D\u66F4\u591A\u8BC4\u8BBA (${subs.length - 2})</button>` : "";
              subHtml = `
            <div class="det-cmt-replies-box" data-replies-box="${escHtml(root.id)}">
              <div class="det-cmt-replies-list${needFold ? " folded" : ""}">${subs.map((s) => renderOneRow(s, true, root.id)).join("")}</div>
              ${toggleBtn}
            </div>`;
            }
            return `<div class="det-cmt-thread">${renderOneRow(root, false, root.id)}${subHtml}</div>`;
          }).join("");
          mountIcons(listEl);
          listEl.querySelectorAll(".det-cmt-fold-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
              const box = listEl.querySelector(`[data-replies-box="${btn.dataset.threadId}"]`);
              const listNode = box && box.querySelector(".det-cmt-replies-list");
              if (!listNode) return;
              const exp = btn.dataset.expanded === "1";
              btn.dataset.expanded = exp ? "0" : "1";
              listNode.classList.toggle("folded", exp);
              const total = listNode.children.length;
              btn.textContent = exp ? `\u52A0\u8F7D\u66F4\u591A\u8BC4\u8BBA (${Math.max(1, total - 2)})` : `\u6536\u8D77\u56DE\u590D`;
            });
          });
          listEl.querySelectorAll("[data-cmt-tok]").forEach((el) => {
            el.addEventListener("click", () => {
              const ct = el.dataset.cmtTok;
              if (!ct) return;
              dlg.open = false;
              openAuthorProfile(ct);
            });
          });
          listEl.querySelectorAll(".det-cmt-reply").forEach((btn) => {
            btn.addEventListener("click", () => {
              setReplyTarget({
                id: btn.dataset.cid || "",
                author: btn.dataset.cauthor || "\u8868\u53CB",
                token: btn.dataset.ctok || ""
              });
            });
          });
          listEl.querySelectorAll(".det-cmt-img-thumb").forEach((imgEl) => {
            imgEl.addEventListener("click", () => {
              try {
                const arr = JSON.parse(imgEl.dataset.cmtImgs || "[]");
                if (arr.length && window.ToviPlayUI && window.ToviPlayUI.openLightbox) {
                  window.ToviPlayUI.openLightbox(arr, Number(imgEl.dataset.iidx || 0));
                }
              } catch (_) {
              }
            });
          });
          listEl.querySelectorAll(".det-cmt-del").forEach((btn) => {
            btn.addEventListener("click", () => __async(null, null, function* () {
              const cid = btn.dataset.cid;
              const dr = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/comments/${encodeURIComponent(cid)}`, { method: "DELETE" });
              if (dr.data && dr.data.ok) {
                snack("\u8BC4\u8BBA\u5DF2\u5220\u9664");
                loadDetailComments();
              }
            }));
          });
        });
      }
      let pendingCmtImgs = [];
      const renderPendingCmtImgs = () => {
        const box = $("det-cmt-img-pending");
        if (!box) return;
        box.classList.toggle("hidden", !pendingCmtImgs.length);
        box.innerHTML = pendingCmtImgs.map((u, idx) => `<div class="det-cmt-img-chip"><img src="${escHtml(u)}" alt="" /><button type="button" data-rm="${idx}">\xD7</button></div>`).join("");
        box.querySelectorAll("button[data-rm]").forEach((b) => {
          b.onclick = () => {
            pendingCmtImgs.splice(Number(b.dataset.rm), 1);
            renderPendingCmtImgs();
          };
        });
      };
      if ($("det-cmt-img-btn") && $("det-cmt-img-file")) {
        $("det-cmt-img-btn").addEventListener("click", () => {
          if (pendingCmtImgs.length >= 3) {
            snack("\u5355\u6761\u8BC4\u8BBA\u6700\u591A\u9644\u5E26 3 \u5F20\u56FE\u7247");
            return;
          }
          $("det-cmt-img-file").value = "";
          $("det-cmt-img-file").click();
        });
        $("det-cmt-img-file").addEventListener("change", () => __async(null, null, function* () {
          const files = Array.from($("det-cmt-img-file").files || []);
          for (const f of files) {
            if (pendingCmtImgs.length >= 3) break;
            snack("\u6B63\u5728\u4E0A\u4F20\u5E76\u8FDB\u884C AI \u89C6\u89C9\u5B89\u5168\u5BA1\u6838...");
            const fd = new FormData();
            fd.append("file", f);
            const ur = yield apiJson("/api/v1/comments/image", { method: "POST", body: fd });
            if (ur.data && ur.data.ok && ur.data.url) {
              pendingCmtImgs.push(ur.data.url);
              renderPendingCmtImgs();
            } else {
              snack(ur.data && ur.data.error || "\u56FE\u7247\u4E0A\u4F20\u5931\u8D25");
            }
          }
        }));
      }
      const sendComment = () => __async(null, null, function* () {
        const btn = $("det-cmt-send");
        const inp = $("det-cmt-input");
        const txt = (inp.value || "").trim();
        if (!txt && !pendingCmtImgs.length) {
          snack("\u8BF7\u8F93\u5165\u8BC4\u8BBA\u5185\u5BB9\u6216\u6DFB\u52A0\u56FE\u7247");
          return;
        }
        if (btn.loading) return;
        btn.loading = true;
        try {
          const payload = { text: txt, images: pendingCmtImgs.slice(0, 3) };
          if (replyState) {
            payload.replyToId = replyState.id || "";
            payload.replyToAuthor = replyState.author || "";
            payload.replyToToken = replyState.token || "";
          }
          const r = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/comments`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          if (r.data && r.data.ok) {
            inp.value = "";
            pendingCmtImgs = [];
            renderPendingCmtImgs();
            setReplyTarget(null);
            snack("\u8BC4\u8BBA\u53D1\u5E03\u6210\u529F");
            loadDetailComments();
          } else {
            snack(r.data && r.data.error ? r.data.error : "\u53D1\u8868\u8BC4\u8BBA\u5931\u8D25");
            if (r.data && (r.data.blocked || r.data.muted)) {
              loadNotifications();
              loadProfile();
            }
          }
        } finally {
          btn.loading = false;
        }
      });
      $("det-cmt-send").addEventListener("click", sendComment);
      if ($("det-cmt-emoji-btn") && $("det-cmt-input")) {
        $("det-cmt-emoji-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          if (window.ToviEmoji) window.ToviEmoji.openPicker($("det-cmt-emoji-btn"), $("det-cmt-input"));
        });
      }
      if ($("det-cmt-input")) {
        $("det-cmt-input").addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendComment();
          }
        });
      }
      loadDetailComments();
      $("det-fav-btn").addEventListener("click", () => __async(null, null, function* () {
        if (!state.activeToken) {
          snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868");
          return;
        }
        const btn = $("det-fav-btn");
        if (btn.loading) return;
        btn.loading = true;
        try {
          const want = !state.favorites.includes(it.id);
          const r = yield apiJson(`/api/v1/watch/${encodeURIComponent(state.activeToken)}/favorites`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: it.id, active: want })
          });
          if (r.data && r.data.ok) {
            state.favorites = r.data.favorites || [];
            btn.setAttribute("variant", want ? "tonal" : "outlined");
            $("det-fav-txt").textContent = want ? "\u5DF2\u6536\u85CF" : "\u6536\u85CF";
            const ic = btn.querySelector("[data-icon]");
            if (ic) {
              ic.setAttribute("data-icon", want ? "star_filled" : "star");
              mountIcons(btn);
            }
            renderLobbyCats();
            if (state.view === "lobby") {
              if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
              else if (state.lobbyCat === "fav") loadLobby();
            }
            snack(want ? "\u5DF2\u52A0\u5165\u6536\u85CF\u5939" : "\u5DF2\u79FB\u9664\u6536\u85CF");
          } else {
            snack(r.data && r.data.error || "\u6536\u85CF\u64CD\u4F5C\u5931\u8D25");
          }
        } finally {
          btn.loading = false;
        }
      }));
      const renderFeedbackSummary = (sum) => {
        const s = sum || {};
        const totEl = $("det-fb-totals");
        if (totEl) totEl.textContent = `\u53EF\u7528 ${Number(s.okCount || 0)} \xB7 \u5F02\u5E38 ${Number(s.failCount || 0)}`;
        const modBox = $("det-fb-models");
        if (modBox) {
          const arr = s.byModel || [];
          modBox.innerHTML = arr.length ? arr.map((m) => `<span class="diag-cap-chip ${m.fail > m.ok ? "no" : "ok"}">${escHtml(m.model)}: ${m.ok}\u53EF\u7528 / ${m.fail}\u5F02\u5E38</span>`).join("") : `<span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u6682\u65E0\u5206\u673A\u578B\u5B9E\u6D4B\u8BB0\u5F55\uFF0C\u6B22\u8FCE\u63D0\u4EA4\u9996\u6761\u5B9E\u6D4B\uFF01</span>`;
        }
        if ($("det-fb-ok-btn")) $("det-fb-ok-btn").setAttribute("variant", s.myVote && s.myVote.status === "ok" ? "filled" : "tonal");
        if ($("det-fb-fail-btn")) $("det-fb-fail-btn").setAttribute("variant", s.myVote && s.myVote.status === "fail" ? "filled" : "outlined");
      };
      renderFeedbackSummary(cs);
      const submitFeedbackVote = (status, reason, note) => __async(null, null, function* () {
        const awFb = getActiveWatch();
        const imEl = $("det-fb-method");
        const { data: data2 } = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/feedback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            reason: reason || "",
            note: note || "",
            model: awFb ? awFb.model || "" : "",
            firmware: awFb ? awFb.firmware || "" : "",
            installMethod: imEl ? imEl.value || "3" : ""
          })
        });
        if (data2 && data2.ok && data2.summary) {
          renderFeedbackSummary(data2.summary);
          if ($("det-fb-fail-form")) $("det-fb-fail-form").classList.add("hidden");
          snack(status === "ok" ? "\u611F\u8C22\u53CD\u9988\uFF01\u5DF2\u6807\u8BB0\u672C\u673A\u5B9E\u6D4B\u53EF\u7528" : "\u5DF2\u8BB0\u5F55\u5F02\u5E38\u53CD\u9988\uFF0C\u5C06\u63D0\u793A\u5176\u4ED6\u7528\u6237\u6CE8\u610F");
          if (state.view === "lobby") {
            if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
            else loadLobby();
          }
        } else {
          snack(data2 && data2.error || "\u63D0\u4EA4\u53CD\u9988\u5931\u8D25");
        }
      });
      if ($("det-fb-ok-btn")) {
        $("det-fb-ok-btn").addEventListener("click", () => submitFeedbackVote("ok"));
      }
      if ($("det-fb-fail-btn")) {
        $("det-fb-fail-btn").addEventListener("click", () => {
          if ($("det-fb-fail-form")) $("det-fb-fail-form").classList.toggle("hidden");
        });
      }
      if ($("det-fb-reason-seg")) {
        $("det-fb-reason-seg").querySelectorAll(".reason-pill").forEach((pill) => {
          pill.addEventListener("click", () => {
            $("det-fb-reason-seg").dataset.val = pill.dataset.rsn || "black_screen";
            $("det-fb-reason-seg").querySelectorAll(".reason-pill").forEach((p2) => p2.classList.toggle("active", p2 === pill));
          });
        });
      }
      if ($("det-fb-fail-submit")) {
        $("det-fb-fail-submit").addEventListener("click", () => {
          const rsn = $("det-fb-reason-seg") && $("det-fb-reason-seg").dataset.val || "black_screen";
          const nt = $("det-fb-note") && $("det-fb-note").value || "";
          submitFeedbackVote("fail", rsn, nt);
        });
      }
      bodyEl.querySelectorAll(".det-part-card").forEach((el) => {
        el.addEventListener("click", () => {
          const pid = el.dataset.partId;
          if (pid) openItemDetail(pid);
        });
      });
      if ($("det-remix-origin")) {
        $("det-remix-origin").addEventListener("click", () => openItemDetail(it.remixedFromId));
      }
      const fontTxtEl = $("det-font-text");
      const fontImgEl = $("det-font-img");
      if (fontTxtEl && fontImgEl) {
        let ftTimer = null;
        const updateFontPrev = (val) => {
          const clean = String(val || "Tovi 12:30").trim() || "Tovi 12:30";
          fontImgEl.src = `/api/v1/font/preview?id=${encodeURIComponent(it.id)}&text=${encodeURIComponent(clean)}&t=${Date.now()}`;
        };
        fontTxtEl.addEventListener("input", (e) => {
          clearTimeout(ftTimer);
          ftTimer = setTimeout(() => updateFontPrev(e.target.value), 320);
        });
        bodyEl.querySelectorAll(".det-font-preset").forEach((b) => {
          b.addEventListener("click", () => {
            fontTxtEl.value = b.dataset.ftxt || "Tovi 12:30";
            updateFontPrev(fontTxtEl.value);
          });
        });
      }
      const loadIntoStudio = (asEdit) => __async(null, null, function* () {
        if (!state.studio) return;
        const r = yield apiJson(`/api/v1/studio/project/${encodeURIComponent(it.id)}`);
        if (r.data && r.data.ok && r.data.project) {
          yield state.studio.loadProject(r.data.kind || "dial", r.data.project, {
            editItemId: asEdit ? it.id : "",
            remixedFromId: asEdit ? it.remixedFromId || "" : it.id,
            remixedFromAuthor: asEdit ? it.remixedFromAuthor || "" : it.author || "\u539F\u4F5C\u8005",
            name: asEdit ? it.name : (it.name || "\u4F5C\u54C1") + " \u590D\u523B",
            tags: it.tags || []
          });
          dlg.open = false;
          switchView("diy");
          snack(asEdit ? "\u5DF2\u8F7D\u5165\u539F\u4F5C\u5DE5\u7A0B\uFF0C\u4FDD\u5B58\u540E\u5C06\u539F\u5730\u66F4\u65B0" : "\u5DF2\u8F7D\u5165\u5DE5\u7A0B\uFF0C\u5F00\u59CB\u590D\u523B\u4E8C\u521B\uFF01");
        } else if (it.layout && state.diyStudio) {
          state.studio.loadProject("dial", it.layout, {
            editItemId: asEdit ? it.id : "",
            remixedFromId: asEdit ? "" : it.id,
            remixedFromAuthor: it.author || "\u539F\u4F5C\u8005",
            name: asEdit ? it.name : (it.name || "DIY") + " \u590D\u523B",
            tags: it.tags || []
          });
          dlg.open = false;
          switchView("diy");
        } else {
          snack(r.data && r.data.error || "\u672A\u627E\u5230\u5DE5\u7A0B\u6570\u636E");
        }
      });
      if ($("det-edit-btn")) $("det-edit-btn").addEventListener("click", () => loadIntoStudio(true));
      if ($("det-fork-btn")) $("det-fork-btn").addEventListener("click", () => loadIntoStudio(false));
      if ($("det-remix-switch")) {
        $("det-remix-switch").addEventListener("change", (e) => __async(null, null, function* () {
          const { data: data2 } = yield apiJson(`/api/v1/items/${encodeURIComponent(it.id)}/remix-policy`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ allowRemix: Boolean(e.target.checked) })
          });
          if (data2 && data2.ok) {
            snack(data2.allowRemix ? "\u5DF2\u5141\u8BB8\u793E\u533A\u590D\u523B\u8BE5\u4F5C\u54C1" : "\u5DF2\u7981\u6B62\u540E\u7EED\u590D\u523B\u6B64\u4F5C\u54C1");
          } else {
            snack(data2 && data2.error || "\u8BBE\u7F6E\u5931\u8D25");
          }
        }));
      }
      $("det-push-btn").addEventListener("click", () => __async(null, null, function* () {
        if (isLockedDet && window.ToviCreditLegal && window.ToviCreditLegal.confirmAndPurchase) {
          window.ToviCreditLegal.confirmAndPurchase(it, () => {
            openItemDetail(it.id, opts);
          });
          return;
        }
        const btn = $("det-push-btn");
        const targets = Array.from(document.querySelectorAll(".det-push-chk")).filter((el) => el.checked).map((el) => el.value);
        if (!targets.length) {
          snack("\u8BF7\u5148\u52FE\u9009\u81F3\u5C11\u4E00\u53F0\u624B\u8868");
          return;
        }
        if (btn.loading) return;
        btn.loading = true;
        try {
          const res = yield apiJson("/api/v1/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: it.id, targetTokens: targets })
          });
          if (res.data && res.data.ok) {
            snack(isRpk ? "\u5DF2\u63A8\u9001\u5230 " + targets.length + " \u53F0\u624B\u8868\uFF0C\u53EF\u5728\u624B\u8868\u7AEF\u9009\u62E9 4 \u79CD\u65B9\u5F0F\u5B89\u88C5\uFF01" : "\u5DF2\u63A8\u9001\u5230 " + targets.length + " \u53F0\u624B\u8868\uFF0C\u624B\u8868\u7AEF\u300C\u63A8\u9001\u300D\u5206\u7C7B\u7ACB\u5373\u53EF\u4E0B\uFF01");
            if (state.view === "settings" && state.settingsSection === "watches") renderWatchesView();
          } else {
            snack(res.data && res.data.error ? res.data.error : "\u63A8\u9001\u5931\u8D25");
          }
        } finally {
          btn.loading = false;
        }
      }));
      const delBtn = $("det-del-btn");
      if (delBtn) {
        delBtn.addEventListener("click", () => {
          dlg.open = false;
          const delUrl = isRpk ? "/api/v1/rpk/" + encodeURIComponent(it.id) : "/api/v1/uploads/" + encodeURIComponent(it.id);
          confirmAction("\u4E0B\u67B6\u4F5C\u54C1", `\u786E\u5B9A\u4E0B\u67B6\u5E76\u79FB\u9664\u300C${it.name}\u300D\u5417\uFF1F\u4E0B\u67B6\u540E\u516C\u5171\u5927\u5385\u4E0E\u624B\u8868\u63A8\u9001\u7BB1\u4E2D\u5747\u4F1A\u79FB\u9664\u3002`, () => __async(null, null, function* () {
            const r = yield apiJson(delUrl, { method: "DELETE" });
            if (r.data && r.data.ok) {
              snack("\u5DF2\u4E0B\u67B6\u4F5C\u54C1");
              yield loadMeta();
              if (state.view === "lobby") {
                if (isRpk && window.ToviPlayUI && window.ToviPlayUI.reloadRpkCatalog) window.ToviPlayUI.reloadRpkCatalog();
                else loadLobby();
              }
              if (state.view === "my" && typeof loadAuthorView === "function") loadAuthorView("my", state.activeToken);
              if (state.view === "settings" && state.settingsSection === "watches") renderWatchesView();
            } else {
              snack(r.data && r.data.error ? r.data.error : "\u4E0B\u67B6\u5931\u8D25");
            }
          }));
        });
      }
      const unpushBtn = $("det-unpush-btn");
      if (unpushBtn) {
        unpushBtn.addEventListener("click", () => __async(null, null, function* () {
          const r = yield apiJson(`/api/v1/watch/${encodeURIComponent(opts.inboxToken)}/inbox/${encodeURIComponent(it.id)}`, { method: "DELETE" });
          if (r.data && r.data.ok) {
            dlg.open = false;
            snack("\u5DF2\u4ECE\u63A8\u9001\u7BB1\u79FB\u9664");
            renderWatchesView();
          }
        }));
      }
      dlg.open = true;
    });
  }
  function renderWatchChecklists() {
    ["up-watch-checks", "diy-watch-checks"].forEach((boxId) => {
      const box = $(boxId);
      if (!box) return;
      box.innerHTML = "";
      state.watches.forEach((w) => {
        const chk = document.createElement("mdui-checkbox");
        chk.value = w.token;
        if (w.token === state.activeToken) chk.setAttribute("checked", "");
        chk.textContent = `${w.alias} (${formatTok(w.token)} \xB7 ${w.model || "W317"})`;
        box.appendChild(chk);
      });
    });
  }
  function getCheckedWatchTokens(boxId) {
    return Array.from($(boxId).querySelectorAll("mdui-checkbox")).filter((el) => el.checked).map((el) => el.value);
  }
  function setUpHint() {
    $("up-hint-text").textContent = KIND_HINTS[state.upKind] || "";
    const acceptMap = {
      font: ".ttf,.otf,.zip",
      dial: ".zip",
      icon: ".zip",
      headframe: ".png,.zip",
      wallpaper: "image/*",
      personal_bg: "image/*"
    };
    $("up-file-raw").setAttribute("accept", acceptMap[state.upKind] || "*");
  }
  function inspectUploadFile(file) {
    return __async(this, null, function* () {
      const box = $("up-inspect-box");
      const chkEl = $("up-inspect-checks");
      const sprEl = $("up-inspect-sprites");
      if (!box || !file) return;
      if (!["font", "dial", "icon", "headframe", "wallpaper", "personal_bg"].includes(state.upKind)) {
        box.classList.add("hidden");
        return;
      }
      const seq = ++state.inspectSeq;
      box.classList.remove("hidden");
      chkEl.innerHTML = `<div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u89E3\u6790\u5305\u5185\u5207\u7247\u4E0E\u89C4\u683C...</div>`;
      sprEl.innerHTML = "";
      const fd = new FormData();
      fd.append("kind", state.upKind);
      fd.append("file", file);
      try {
        const r = yield fetch("/api/v1/upload/inspect", { method: "POST", body: fd });
        if (seq !== state.inspectSeq) return;
        if (r.status === 413) {
          chkEl.innerHTML = `<div class="check-row"><span class="check-bad" data-icon="error" data-icon-size="16"></span><div style="font-size:12px;">\u6587\u4EF6\u4F53\u79EF\u8D85\u8FC7\u4E0A\u4F20\u9650\u5236\uFF08\u6700\u5927 18MB\uFF09</div></div>`;
          mountIcons(chkEl);
          return;
        }
        const data = yield r.json().catch(() => ({ ok: false, error: "\u54CD\u5E94\u89E3\u6790\u5931\u8D25" }));
        if (seq !== state.inspectSeq) return;
        const checks = data.checks || (data.error ? [{ name: "\u9884\u68C0\u7ED3\u679C", ok: false, detail: data.error }] : []);
        chkEl.innerHTML = checks.map((c) => `
        <div class="check-row">
          <span class="${c.ok ? "check-ok" : "check-bad"}" data-icon="${c.ok ? "check" : "error"}" data-icon-size="16"></span>
          <div style="font-size:12px;"><b>${escHtml(c.name)}</b>\uFF1A${escHtml(c.detail)}</div>
        </div>
      `).join("");
        mountIcons(chkEl);
        const sprites = data.sprites || [];
        let sprHtml = "";
        if (data.specimenDataUrl) {
          sprHtml += `
          <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:12px;font-weight:600;color:rgb(var(--mdui-color-on-surface-variant));">\u5B57\u4F53\u771F\u673A\u6DF7\u6392\u6837\u5F20\u9884\u89C8</div>
            <img src="${escHtml(data.specimenDataUrl)}" style="width:100%;max-width:340px;border-radius:12px;border:1px solid rgba(var(--mdui-color-outline-variant),0.4);" alt="\u5B57\u4F53\u8BD5\u5199" />
          </div>
        `;
        }
        sprHtml += sprites.map((s) => `
        <div class="sprite-chip">
          <img src="${escHtml(s.dataUrl)}" alt="${escHtml(s.name)}" />
          <span>${escHtml(s.name)} (${s.w}\xD7${s.h})</span>
        </div>
      `).join("");
        sprEl.innerHTML = sprHtml;
      } catch (e) {
        if (seq === state.inspectSeq) box.classList.add("hidden");
      }
    });
  }
  function handleSelectedUploadFile(file) {
    if (!file) return;
    state.upFile = file;
    $("up-dz-title").textContent = file.name;
    $("up-dz-sub").textContent = `${Math.max(1, Math.round(file.size / 1024))} KB \xB7 \u70B9\u51FB\u6216\u62D6\u62FD\u53EF\u66FF\u6362`;
    if (!$("up-name").value.trim()) {
      $("up-name").value = file.name.replace(/\.[^.]+$/, "").slice(0, 24);
    }
    const prev = $("up-dz-preview");
    const icon = $("up-dz-icon");
    if (file.type && file.type.startsWith("image/")) {
      const r = new FileReader();
      r.onload = (ev) => {
        prev.src = ev.target.result;
        prev.classList.remove("hidden");
        icon.classList.add("hidden");
      };
      r.readAsDataURL(file);
    } else {
      prev.classList.add("hidden");
      icon.classList.remove("hidden");
      icon.setAttribute("data-icon", state.upKind === "font" ? "text" : "upload_file");
      mountIcons(icon.parentElement);
    }
    inspectUploadFile(file);
  }
  function submitUpload() {
    if (!state.upFile) {
      snack("\u8BF7\u5148\u70B9\u51FB\u6216\u62D6\u62FD\u9009\u62E9\u4E00\u4E2A\u8D44\u6E90\u6587\u4EF6");
      return;
    }
    const name = ($("up-name").value || "").trim();
    if (!name) {
      snack("\u8BF7\u586B\u5199\u4F5C\u54C1\u540D\u79F0");
      return;
    }
    const vis = $("up-vis").value || "private";
    const targets = getCheckedWatchTokens("up-watch-checks");
    if (vis === "private" && !targets.length) {
      snack("\u79C1\u6709\u63A8\u9001\u8BF7\u81F3\u5C11\u52FE\u9009\u4E00\u53F0\u7ED1\u5B9A\u624B\u8868");
      return;
    }
    const fd = new FormData();
    const termsChk = $("up-terms-check");
    const termsOk = termsChk && termsChk.checked || window.ToviPlayUI && window.ToviPlayUI.isTermsAccepted && window.ToviPlayUI.isTermsAccepted();
    if (!termsOk) {
      snack("\u4E0A\u4F20\u4F5C\u54C1\u524D\u8BF7\u5148\u9605\u8BFB\u5E76\u52FE\u9009\u540C\u610F\u300ATovi Play \u4E3B\u9898\u4E0E\u5E94\u7528\u4E0A\u4F20\u5206\u53D1\u7BA1\u7406\u529E\u6CD5\u300B");
      return;
    }
    fd.append("termsAccepted", "1");
    fd.append("kind", state.upKind);
    fd.append("name", name);
    const upAuthEl = $("up-author");
    const authorVal = (upAuthEl && upAuthEl.value ? upAuthEl.value.trim() : "") || (state.profile && state.profile.nickname ? state.profile.nickname : "");
    if (authorVal) fd.append("author", authorVal);
    fd.append("desc", ($("up-desc").value || "").trim());
    fd.append("visibility", vis);
    fd.append("ownerToken", state.activeToken);
    fd.append("targetTokens", JSON.stringify(targets));
    const upCreditEl = $("up-credit-price");
    fd.append("creditPrice", String(Math.max(0, parseInt(upCreditEl && upCreditEl.value || "0", 10) || 0)));
    const upAllowWd = $("up-allow-web-dl");
    fd.append("allowWebDownload", upAllowWd && upAllowWd.checked === false ? "0" : "1");
    const upBetaSw = $("up-beta-enable");
    if (upBetaSw && upBetaSw.checked) {
      fd.append("isBeta", "1");
      const wl = ($("up-beta-whitelist") && $("up-beta-whitelist").value || "").trim();
      if (wl) fd.append("betaWhitelist", wl);
    }
    if (upLinksEditor) {
      const lkRes = upLinksEditor.getLinks(true);
      if (!lkRes.ok) {
        snack(lkRes.error || "\u8BF7\u68C0\u67E5\u76F8\u5173\u94FE\u63A5\u683C\u5F0F");
        return;
      }
      if (lkRes.links.length) fd.append("relatedLinks", JSON.stringify(lkRes.links));
    }
    fd.append("file", state.upFile);
    const prog = $("up-progress");
    const btn = $("up-submit-btn");
    prog.classList.remove("hidden");
    prog.value = 10;
    btn.loading = true;
    btn.disabled = true;
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/v1/upload", true);
    if (state.activeToken) xhr.setRequestHeader("X-Watch-Token", state.activeToken);
    const awUp = getActiveWatch();
    if (awUp && awUp.sessionToken) xhr.setRequestHeader("X-Web-Session", awUp.sessionToken);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        prog.value = Math.min(82, Math.round(e.loaded / e.total * 80));
      }
    };
    xhr.onload = () => __async(null, null, function* () {
      prog.value = 100;
      btn.loading = false;
      btn.disabled = false;
      let resp = {};
      try {
        resp = JSON.parse(xhr.responseText);
      } catch (e) {
      }
      const checksBox = $("up-checks-panel");
      const checksList = $("up-checks-list");
      checksBox.classList.remove("hidden");
      const checks = resp.checks || [];
      checksList.innerHTML = checks.map((c) => `
        <div class="check-row">
          <span class="${c.ok ? "check-ok" : "check-bad"}" data-icon="${c.ok ? "check" : "error"}" data-icon-size="18"></span>
          <div><b>${escHtml(c.name)}</b>\uFF1A${escHtml(c.detail)}</div>
        </div>
      `).join("");
      mountIcons(checksList);
      if (xhr.status >= 200 && xhr.status < 300 && resp.ok) {
        if (resp.betaInfo && resp.betaInfo.inviteCode) {
          snack(`\u5DF2\u53D1\u5E03\u81F3\u7070\u5EA6\u5185\u6D4B\u901A\u9053\uFF01\u9080\u8BF7\u7801\uFF1A${resp.betaInfo.inviteCode}`);
        } else {
          snack("\u56FA\u4EF6\u6821\u9A8C\u901A\u8FC7\u5E76\u4E0A\u4F20\u6210\u529F\uFF01");
        }
        if (upLinksEditor) upLinksEditor.setLinks([]);
        yield loadMeta();
        if (resp.item) openItemDetail(resp.item.id);
      } else if (xhr.status === 413) {
        snack("\u4E0A\u4F20\u6587\u4EF6\u8D85\u8FC7\u670D\u52A1\u7AEF 20MB \u4F53\u79EF\u9650\u5236");
      } else if (xhr.status === 401 && resp.requireAuth && state.activeToken) {
        snack(resp.error || "\u5B89\u5168\u4F1A\u8BDD\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u9A8C\u8BC1");
        bindToken(state.activeToken);
      } else {
        snack(resp.error || "\u56FA\u4EF6\u6821\u9A8C\u672A\u901A\u8FC7\uFF0C\u8BF7\u67E5\u770B\u4E0B\u65B9\u8BE6\u7EC6\u62A5\u544A");
      }
    });
    xhr.onerror = () => {
      btn.loading = false;
      btn.disabled = false;
      snack("\u7F51\u7EDC\u4E0A\u4F20\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
    };
    xhr.send(fd);
  }
  function submitDiyLayoutPayload(diyPayload) {
    return __async(this, null, function* () {
      const btn = $("diy-create-btn");
      const vis = $("diy-vis").value || "private";
      const targets = getCheckedWatchTokens("diy-watch-checks");
      if (vis === "private" && !targets.length) {
        snack("\u8BF7\u52FE\u9009\u81F3\u5C11\u4E00\u53F0\u8981\u63A5\u6536\u8868\u76D8\u7684\u624B\u8868");
        return;
      }
      const hasWidgets = diyPayload.layout && diyPayload.layout.widgets && diyPayload.layout.widgets.length;
      const isRawMode = diyPayload.layout && diyPayload.layout.rawMode && diyPayload.layout.rawDialConf;
      if (!hasWidgets && !isRawMode) {
        snack("\u753B\u5E03\u8FD8\u6CA1\u6709\u4EFB\u4F55\u63A7\u4EF6\uFF0C\u8BF7\u5148\u4ECE\u5DE6\u4FA7\u6DFB\u52A0\u65F6\u95F4\u3001\u6307\u9488\u7B49\u63A7\u4EF6\u6216\u4F7F\u7528 Raw DialConf");
        return;
      }
      btn.loading = true;
      btn.disabled = true;
      const valRes = yield apiJson("/api/v1/diy/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: diyPayload.name, layout: diyPayload.layout })
      });
      if (valRes.data && valRes.data.ok === false) {
        btn.loading = false;
        btn.disabled = false;
        const errMsg = valRes.data.errors && valRes.data.errors[0] ? `${valRes.data.errors[0].field}: ${valRes.data.errors[0].message}` : "\u8868\u76D8\u56FA\u4EF6\u6821\u9A8C\u672A\u901A\u8FC7";
        snack(errMsg);
        return;
      }
      const rawTags = $("diy-tags") && $("diy-tags").value || "";
      const tags = rawTags.split(/[,，\s]+/).map((t) => t.trim().slice(0, 16)).filter(Boolean).slice(0, 5);
      const allowRemix = $("diy-allow-remix") ? $("diy-allow-remix").checked !== false : true;
      const allowWebDownload = $("diy-allow-web-dl") ? $("diy-allow-web-dl").checked !== false : true;
      const payload = {
        kind: "dial",
        name: diyPayload.name,
        author: state.profile && state.profile.hasCustomNickname && state.profile.nickname ? state.profile.nickname : "",
        spec: diyPayload.layout,
        layout: diyPayload.layout,
        visibility: vis,
        tags,
        allowRemix,
        allowWebDownload,
        editItemId: state.studio && state.studio.editItemId || "",
        remixedFromId: state.studio && state.studio.remixedFromId || "",
        remixedFromAuthor: state.studio && state.studio.remixedFromAuthor || "",
        ownerToken: state.activeToken,
        targetTokens: targets
      };
      const { data } = yield apiJson("/api/v1/studio/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      btn.loading = false;
      btn.disabled = false;
      if (data && data.ok && data.item) {
        const codeStr = data.code || data.item.diyCode || data.item.resKey || "";
        snack("\u81EA\u7531\u8868\u76D8\u5DF2 4x \u8D85\u91C7\u6837\u7F16\u8BD1" + (codeStr ? "\uFF08\u53E3\u4EE4 " + codeStr + "\uFF09" : "") + "\u5E76\u5B8C\u6210\u63A8\u9001\uFF01");
        if (state.studio) state.studio.clearLineage();
        yield loadMeta();
        openItemDetail(data.item.id);
      } else {
        snack(data && data.error ? data.error : "\u751F\u6210\u5931\u8D25");
      }
    });
  }
  function renderWatchesView() {
    return __async(this, null, function* () {
      yield refreshAllBoundWatches();
      const box = $("watches-list");
      box.innerHTML = "";
      state.watches.forEach((w) => {
        const card = document.createElement("div");
        card.className = "watch-card" + (w.token === state.activeToken ? " active" : "");
        card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:17px;font-weight:700;">${escHtml(w.alias)}</div>
            <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin:2px 0 8px;">\u578B\u53F7 ${escHtml(w.model)} \xB7 \u56FA\u4EF6 ${escHtml(w.firmware || "\u672A\u77E5")}</div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="watch-token-chip">${formatTok(w.token)}</span>
              <span style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));">\u7ED1\u5B9A\u7801\u626B\u7801\u8BF7\u4EE5\u624B\u8868\u7AEF 1 \u5206\u949F\u52A8\u6001\u4E8C\u7EF4\u7801\u4E3A\u51C6</span>
            </div>
          </div>
        </div>
        <div class="watch-card-acts">
          <mdui-button class="wc-act" variant="${w.token === state.activeToken ? "filled" : "tonal"}" size="small">${w.token === state.activeToken ? "\u5F53\u524D\u4E3B\u624B\u8868" : "\u8BBE\u4E3A\u5F53\u524D"}</mdui-button>
          <mdui-button class="wc-ren" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="edit"></span>\u6539\u540D</mdui-button>
          <mdui-button class="wc-del" variant="outlined" size="small"><span slot="icon" class="tovi-ic" data-icon="close"></span>\u89E3\u7ED1</mdui-button>
        </div>
      `;
        card.querySelector(".wc-act").addEventListener("click", () => __async(null, null, function* () {
          state.activeToken = w.token;
          state._prefsApplied = false;
          if (state.studio) state.studio.clearLineage();
          saveWatchState();
          syncShellVisibility();
          yield Promise.all([loadFavorites(), loadProfile(), loadNotifications(), loadMeta()]);
          if (state.studio) {
            state.studio.renderWatchChecklists();
            state.studio.refreshDraftCount();
          }
          renderWatchesView();
        }));
        card.querySelector(".wc-ren").addEventListener("click", () => {
          state.renameTargetToken = w.token;
          $("dlg-rename-input").value = w.alias;
          $("dlg-rename").open = true;
        });
        card.querySelector(".wc-del").addEventListener("click", () => {
          confirmAction("\u89E3\u9664\u7ED1\u5B9A\u5E76\u9000\u51FA", `\u786E\u5B9A\u4ECE\u7F51\u9875\u79FB\u9664\u624B\u8868\u300C${w.alias}\u300D\u5E76\u6CE8\u9500\u767B\u5F55\u72B6\u6001\u5417\uFF1F\u4E0B\u6B21\u7ED1\u5B9A\u82E5\u5DF2\u542F\u7528\u90AE\u7BB1\u6216 2FA \u9700\u91CD\u65B0\u9A8C\u8BC1\u3002`, () => __async(null, null, function* () {
            yield logoutWatch(w.token, true);
            snack("\u5DF2\u89E3\u7ED1\u5E76\u6CE8\u9500\u7F51\u9875\u4F1A\u8BDD");
          }));
        });
        box.appendChild(card);
      });
      mountIcons(box);
      const aw = getActiveWatch();
      if (!aw) return;
      loadWatchDiagPanel(aw.token);
      $("inbox-sub").textContent = `\u5F53\u524D\u624B\u8868\u300C${aw.alias} (${formatTok(aw.token)})\u300D\u7684\u79C1\u6709\u63A8\u9001\u6536\u4EF6\u7BB1`;
      const inboxGrid = $("inbox-grid");
      const rInbox = yield apiJson(`/api/v1/watch/${encodeURIComponent(aw.token)}/inbox?page=1&pageSize=30`);
      inboxGrid.innerHTML = "";
      const ibItems = rInbox.data && rInbox.data.items || [];
      if (!ibItems.length) {
        inboxGrid.innerHTML = `<div style="grid-column:1/-1;padding:24px;color:rgb(var(--mdui-color-on-surface-variant));">\u63A8\u9001\u7BB1\u6682\u65E0\u8D44\u6E90\uFF0C\u53EF\u53BB\u300C\u5927\u5385\u300D\u300C\u4E0A\u4F20\u6821\u9A8C\u300D\u6216\u300CGUI\u8868\u76D8\u300D\u63A8\u9001</div>`;
      } else {
        ibItems.forEach((it) => inboxGrid.appendChild(createResourceCard(it, { inInbox: true, inboxToken: aw.token })));
      }
      const mineGrid = $("mine-grid");
      const [rMine, rRpkMine] = yield Promise.all([
        apiJson(`/api/v1/uploads/mine?token=${encodeURIComponent(aw.token)}`),
        apiJson(`/api/v1/rpk/mine`)
      ]);
      mineGrid.innerHTML = "";
      const mItems = rMine.data && rMine.data.items || [];
      const tdThemes = rMine.data && rMine.data.takedown || [];
      const tdRpks = rRpkMine.data && rRpkMine.data.takedown || [];
      const allTakedowns = [
        ...tdRpks.map((x) => Object.assign({ _isRpk: true }, x)),
        ...tdThemes.map((x) => Object.assign({ _isRpk: false }, x))
      ];
      if (allTakedowns.length) {
        const tdWrap = document.createElement("div");
        tdWrap.style.cssText = "grid-column:1/-1;display:flex;flex-direction:column;gap:10px;margin-bottom:8px;";
        tdWrap.innerHTML = `
        <div style="font-size:13.5px;font-weight:700;color:#B91C1C;">\u5DF2\u88AB\u7BA1\u7406\u5458\u4E0B\u67B6\u7684\u4F5C\u54C1\uFF08${allTakedowns.length}\uFF09\xB7 \u4EC5\u60A8\u672C\u4EBA\u53EF\u89C1\uFF0C\u652F\u6301\u67E5\u770B\u539F\u56E0\u3001\u53D1\u8D77\u7533\u8BC9\u6216\u6574\u6539\u91CD\u63D0</div>
        ${allTakedowns.map((td) => `
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:rgba(220,38,38,.06);border:1px solid rgba(220,38,38,.24);">
            <img src="${escHtml(td.iconUrl || td.previewUrl || "/assets/logo_128.png")}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;flex-shrink:0;" alt="" />
            <div style="flex:1;min-width:180px;">
              <div style="font-weight:700;font-size:14px;">${escHtml(td.name || td.id)} <span style="font-size:11px;padding:2px 7px;border-radius:999px;background:#DC2626;color:#fff;margin-left:4px;">\u5DF2\u4E0B\u67B6</span> <span style="font-size:11px;opacity:.75;">${td._isRpk ? "RPK" : "\u4E3B\u9898"}</span></div>
              <div style="font-size:12px;color:#B91C1C;margin-top:3px;">\u4E0B\u67B6\u7406\u7531\uFF1A${escHtml(td.takedownReason || "\u7ECF\u5E73\u53F0\u5BA1\u6838\u4E0B\u67B6")}</div>
              <div style="font-size:11.5px;opacity:.7;margin-top:2px;">ID: ${escHtml(td.id)}${td.packageName ? ` \xB7 \u5305\u540D: ${escHtml(td.packageName)}` : ""}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${td._isRpk ? `<mdui-button variant="outlined" size="small" data-td-open="${escHtml(td.id)}">\u67E5\u770B\u8BE6\u60C5</mdui-button>` : ""}
              <mdui-button variant="tonal" size="small" data-td-appeal="${escHtml(td.id)}">\u53D1\u8D77\u7533\u8BC9</mdui-button>
              ${td._isRpk ? `<mdui-button variant="filled" size="small" data-td-reup="${escHtml(td.id)}">\u6574\u6539\u91CD\u63D0\u5BA1\u6838</mdui-button>` : ""}
            </div>
          </div>
        `).join("")}
      `;
        tdWrap.querySelectorAll("[data-td-open]").forEach((b) => {
          b.onclick = () => openItemDetail(b.dataset.tdOpen);
        });
        tdWrap.querySelectorAll("[data-td-appeal]").forEach((b) => {
          b.onclick = () => openWorkAppealDialog(b.dataset.tdAppeal, "");
        });
        tdWrap.querySelectorAll("[data-td-reup]").forEach((b) => {
          b.onclick = () => {
            switchView("upload");
            if (window.ToviPlayUI && window.ToviPlayUI.switchUploadTab) window.ToviPlayUI.switchUploadTab("rpk");
            snack("\u8BF7\u4E0A\u4F20\u6574\u6539\u540E\u7684\u540C\u5305\u540D .rpk \u5305\uFF0C\u7CFB\u7EDF\u5C06\u81EA\u52A8\u590D\u7528\u539F\u4F5C\u54C1\u8BB0\u5F55\u8FDB\u5165\u5BA1\u6838\u961F\u5217");
          };
        });
        mineGrid.appendChild(tdWrap);
      }
      if (!mItems.length && !allTakedowns.length) {
        mineGrid.innerHTML = `<div style="grid-column:1/-1;padding:24px;color:rgb(var(--mdui-color-on-surface-variant));">\u5F53\u524D\u624B\u8868\u8FD8\u672A\u4E0A\u4F20\u8FC7\u81EA\u5B9A\u4E49\u4F5C\u54C1</div>`;
      } else {
        mItems.forEach((it) => mineGrid.appendChild(createResourceCard(it, { inMine: true })));
      }
      const histBox = $("history-list");
      if (histBox) {
        const rHist = yield apiJson(`/api/v1/watch/${encodeURIComponent(aw.token)}/history`);
        const logs = rHist.data && rHist.data.history || [];
        if (!logs.length) {
          histBox.innerHTML = `<div style="padding:18px;color:rgb(var(--mdui-color-on-surface-variant));">\u6682\u65E0\u63A8\u9001\u8BB0\u5F55</div>`;
        } else {
          histBox.innerHTML = logs.map((h) => {
            const dt = new Date(Number(h.ts || 0) * 1e3).toLocaleString();
            return `<div class="history-row clickable" data-hist-id="${escHtml(h.itemId || "")}" style="cursor:pointer;"><b>${escHtml(h.itemName || h.itemId)}</b><span>\u76EE\u6807 ${(h.targetTokens || []).map(formatTok).join(", ")} \xB7 ${escHtml(dt)} \u2192</span></div>`;
          }).join("");
          histBox.querySelectorAll("[data-hist-id]").forEach((row) => {
            row.addEventListener("click", () => {
              if (row.dataset.histId) openItemDetail(row.dataset.histId);
            });
          });
        }
      }
    });
  }
  function loadWatchDiagPanel(token) {
    return __async(this, null, function* () {
      const panel = $("watch-diag-panel");
      const sumEl = $("watch-diag-summary");
      const capsEl = $("watch-diag-caps");
      const evEl = $("watch-diag-events");
      if (!panel || !token) return;
      panel.classList.remove("hidden");
      try {
        const { data } = yield apiJson(`/api/v1/watch/${encodeURIComponent(token)}/diag`);
        if (!data || !data.ok) return;
        const d = data.diag || {};
        const snap = d.snapshot || {};
        const w = data.watch || {};
        state._lastDiagDump = { watch: w, diag: d };
        if (sumEl) {
          const resStr = snap.screenW && snap.screenH ? `${snap.screenW}\xD7${snap.screenH}` : "240\xD7240";
          sumEl.textContent = `\u673A\u578B\uFF1A${snap.model || w.model || "\u672A\u77E5"} \xB7 \u56FA\u4EF6\uFF1A${snap.firmware || w.firmware || "\u672A\u77E5"} \xB7 \u5C4F\u5E55\uFF1A${resStr} \xB7 \u624B\u8868\u7AEF\u7248\u672C\uFF1Av${snap.rpkVersion || "?"} (${snap.ver || "?"}) \xB7 \u66F4\u65B0\u4E8E\uFF1A${snap.updatedAtText || "\u6682\u65E0\u5B9E\u673A\u4E0A\u62A5"}`;
        }
        if (capsEl) {
          const caps = snap.caps || {};
          const capEntries = [
            ["hasDownloadThemeRes", "\u4E2A\u6027\u4E3B\u9898\u4E0B\u8F7D\u63A5\u53E3"],
            ["hasSetTheme", "\u4E3B\u9898\u5E94\u7528\u63A5\u53E3"],
            ["hasSaveToAlbum", "\u76F8\u518C\u76F4\u88C5\u4FDD\u5B58"],
            ["dial", "\u8868\u76D8"],
            ["icon", "\u684C\u9762\u56FE\u6807"],
            ["font", "\u5168\u5C40\u5B57\u4F53"],
            ["headframe", "\u5FAE\u804A\u5934\u50CF\u6846"],
            ["wallpaper", "\u9AD8\u6E05\u58C1\u7EB8"],
            ["themeBuiltIn", "\u5185\u7F6E\u4E3B\u9898\u5207\u6362"],
            ["themeCombo", "\u6574\u5957\u4E3B\u9898\u5957\u88C5"]
          ];
          capsEl.innerHTML = Object.keys(caps).length ? capEntries.map(([k, lbl]) => {
            const ok = Boolean(caps[k]);
            return `<span class="diag-cap-chip ${ok ? "ok" : "no"}">${lbl}\uFF1A${ok ? "\u652F\u6301" : "\u4E0D\u652F\u6301"}</span>`;
          }).join("") : `<span style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));">\u6253\u5F00\u624B\u8868\u7AEF\u4E00\u6B21\u540E\u5C06\u81EA\u52A8\u540C\u6B65\u5B9E\u673A\u63A5\u53E3\u80FD\u529B\u77E9\u9635</span>`;
        }
        if (evEl) {
          const evs = d.events || [];
          evEl.innerHTML = evs.length ? evs.slice(0, 10).map((ev) => `<div style="padding:6px 10px;border-radius:10px;background:rgb(var(--mdui-color-surface-container));display:flex;justify-content:space-between;gap:10px;"><span><b>[${escHtml(ev.tag)}]</b> ${escHtml(ev.detail)}</span><span style="opacity:.7;white-space:nowrap;">${escHtml(ev.timeText || "")}</span></div>`).join("") : `<div style="opacity:.7;">\u6682\u65E0\u6700\u8FD1\u5F02\u5E38\u6216\u81EA\u68C0\u65E5\u5FD7</div>`;
        }
      } catch (e) {
      }
    });
  }
  function renderAppView() {
    const rpk = state.meta && state.meta.rpk;
    const metaEl = $("app-rpk-meta");
    if (metaEl) {
      if (rpk && rpk.available) {
        const isBeta = Boolean(rpk.isBeta || /beta|alpha|rc/i.test(String(rpk.versionName || "")));
        const chLbl = rpk.releaseChannelLabel || (isBeta ? "\u6D4B\u8BD5\u7248" : "\u6B63\u5F0F\u7248");
        const szLbl = rpk.sizeLabel || (rpk.sizeBytes ? rpk.sizeBytes >= 1048576 ? (rpk.sizeBytes / 1048576).toFixed(2) + " MB" : Math.round(rpk.sizeBytes / 1024) + " KB" : "\u672A\u77E5");
        const badgeStyle = isBeta ? "display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:rgba(245,184,65,0.2);color:#B45309;margin:0 4px;" : "display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:rgba(34,197,94,0.16);color:#15803D;margin:0 4px;";
        metaEl.innerHTML = `\u7248\u672C <b>v${escHtml(rpk.versionName)}</b> <span style="${badgeStyle}">${escHtml(chLbl)}</span> \xB7 \u6784\u5EFA ${Number(rpk.versionCode || 0)} \xB7 \u5B98\u65B9\u5305\u5927\u5C0F <b>${escHtml(szLbl)}</b>`;
      } else {
        metaEl.textContent = "\u6682\u65E0\u5DF2\u6258\u7BA1 RPK";
      }
    }
    const counts = state.meta && state.meta.counts || {};
    const statsBox = $("app-stats-box");
    const pairs = [
      ["\u539F\u5382\u4E0E\u7CBE\u54C1\u8868\u76D8", counts.dial || 0],
      ["\u684C\u9762\u56FE\u6807\u5957\u4EF6", counts.icon || 0],
      ["\u5168\u5C40\u4E2D\u6587\u5B57\u4F53", counts.font || 0],
      ["\u5FAE\u804A\u5934\u50CF\u6846", counts.headframe || 0],
      ["\u9AD8\u6E05\u58C1\u7EB8", counts.wallpaper || 0],
      ["\u4E2A\u4EBA\u4E2D\u5FC3\u80CC\u666F", counts.personal_bg || 0],
      ["\u4E00\u952E\u5957\u88C5", counts.theme || 0],
      ["DIY \u5DE5\u574A\u4F5C\u54C1", counts.diy || 0]
    ];
    statsBox.innerHTML = pairs.map((p) => `
      <div class="check-row" style="justify-content:space-between;">
        <span>${p[0]}</span>
        <b>${p[1]} \u9879</b>
      </div>
    `).join("");
  }
  function extractTokenFromQrText(text) {
    const s = String(text || "").trim();
    const m = s.match(/[?&]bind=([A-Za-z0-9-]{8,9})/i);
    if (m) return normalizeTok(m[1]);
    return normalizeTok(s);
  }
  function stopQrCamera() {
    if (state.qrTimer) {
      clearInterval(state.qrTimer);
      state.qrTimer = null;
    }
    if (state.qrStream) {
      state.qrStream.getTracks().forEach((t) => t.stop());
      state.qrStream = null;
    }
  }
  function extractQrTicketFromText(text) {
    const raw = String(text || "").trim();
    const m1 = raw.match(/[?&]qrb=([A-Za-z0-9_-]{8,48})/i);
    if (m1) return m1[1];
    const m2 = raw.match(/TOVIQR:[A-Za-z0-9-]+:([A-Za-z0-9_-]{8,48})/i);
    if (m2) return m2[1];
    return "";
  }
  function _getUserMediaCompat(constraints) {
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
      return navigator.mediaDevices.getUserMedia(constraints);
    }
    const legacy = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
    if (typeof legacy === "function") {
      return new Promise((resolve, reject) => legacy.call(navigator, constraints, resolve, reject));
    }
    return Promise.reject(Object.assign(new Error("NO_GUM_API"), { name: "NotSupportedError" }));
  }
  function _acquireQrCameraStream() {
    return __async(this, null, function* () {
      if (window.isSecureContext === false && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
        throw Object.assign(new Error("INSECURE_CONTEXT"), { name: "SecurityError" });
      }
      const tries = [
        { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { facingMode: "environment" }, audio: false },
        { video: true, audio: false }
      ];
      let lastErr = null;
      for (let i = 0; i < tries.length; i++) {
        try {
          return yield _getUserMediaCompat(tries[i]);
        } catch (err) {
          lastErr = err;
          const nm = (err && err.name) || "";
          if (nm === "NotAllowedError" || nm === "PermissionDeniedError" || nm === "SecurityError" || nm === "NotSupportedError") {
            throw err;
          }
        }
      }
      if (navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === "function") {
        try {
          const devs = (yield navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
          devs.sort((a, b) => (/back|rear|environment/i.test(b.label) ? 1 : 0) - (/back|rear|environment/i.test(a.label) ? 1 : 0));
          for (let j = 0; j < devs.length; j++) {
            try {
              return yield _getUserMediaCompat({ video: { deviceId: { exact: devs[j].deviceId } }, audio: false });
            } catch (err2) { lastErr = err2; }
          }
        } catch (_) {}
      }
      throw lastErr || new Error("CAMERA_OPEN_FAILED");
    });
  }
  function _formatQrCamErr(err) {
    const nm = (err && err.name) || "";
    if (nm === "SecurityError") return "摄像头权限仅支持 HTTPS 安全连接，请使用 https://play.example.com 访问。";
    if (nm === "NotAllowedError" || nm === "PermissionDeniedError") return "浏览器已拒绝摄像头权限：请在地址栏或系统设置中允许本站使用「相机」，或直接点击下方「系统相机拍照扫码」。";
    if (nm === "NotFoundError" || nm === "DevicesNotFoundError") return "未检测到可用摄像头，请点击下方「系统相机拍照扫码」或改用手表令牌登录。";
    if (nm === "NotReadableError" || nm === "TrackStartError") return "摄像头正被其他程序占用或初始化失败，请重试或点击下方「系统相机拍照扫码」。";
    if (nm === "NotSupportedError") return "当前内置浏览器未开放网页摄像头接口，请直接点击下方「系统相机拍照扫码」完成扫码！";
    return "未能开启摄像头（" + (nm || "设备不兼容") + "），请点击「申请 / 重开摄像头」或使用「系统相机拍照扫码」。";
  }
  function openQrScannerDialog() {
    const dlg = $("dlg-scan");
    const vid = $("qr-video");
    const ph = $("qr-cam-placeholder");
    const cv = $("qr-scan-canvas");
    stopQrCamera();
    dlg.open = true;
    ph.textContent = "正在向系统申请摄像头权限，请在弹窗中点击「允许」…";
    ph.classList.remove("hidden");
    vid.classList.add("hidden");
    _acquireQrCameraStream().then((stream) => {
      state.qrStream = stream;
      vid.muted = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.setAttribute("playsinline", "true");
      vid.setAttribute("webkit-playsinline", "true");
      vid.classList.remove("hidden");
      ph.classList.add("hidden");
      vid.srcObject = stream;
      const playP = vid.play();
      if (playP && typeof playP.catch === "function") playP.catch(() => {});
      state.qrTimer = setInterval(() => {
        if (vid.readyState < 2 || !vid.videoWidth || !window.jsQR) return;
        cv.width = vid.videoWidth;
        cv.height = vid.videoHeight;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(vid, 0, 0, cv.width, cv.height);
        const img = ctx.getImageData(0, 0, cv.width, cv.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code && code.data) {
          const ticket = extractQrTicketFromText(code.data);
          if (ticket) {
            stopQrCamera();
            dlg.open = false;
            if ($("dlg-bind")) $("dlg-bind").open = false;
            bindByQrTicket(ticket);
          } else if (extractTokenFromQrText(code.data).length === 8) {
            stopQrCamera();
            dlg.open = false;
            snack("检测到旧版静态二维码，请升级手表端至最新版本使用 1 分钟动态码扫码");
          }
        }
      }, 250);
    }).catch((err) => {
      vid.classList.add("hidden");
      ph.classList.remove("hidden");
      ph.textContent = _formatQrCamErr(err);
    });
  }
  function scanQrFromFile(file) {
    if (!file || !window.jsQR) return;
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => __async(null, null, function* () {
      const maxSide = 1280;
      const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
      const cv = $("qr-scan-canvas");
      cv.width = Math.max(1, Math.round(img.width * scale));
      cv.height = Math.max(1, Math.round(img.height * scale));
      const ctx = cv.getContext("2d");
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const imd = ctx.getImageData(0, 0, cv.width, cv.height);
      const code = jsQR(imd.data, imd.width, imd.height);
      URL.revokeObjectURL(objUrl);
      if (code && code.data) {
        const ticket = extractQrTicketFromText(code.data);
        if (ticket) {
          stopQrCamera();
          $("dlg-scan").open = false;
          if ($("dlg-bind")) $("dlg-bind").open = false;
          yield bindByQrTicket(ticket);
          return;
        }
        if (extractTokenFromQrText(code.data).length === 8) {
          snack("检测到旧版静态二维码，请升级手表端至最新版本使用 1 分钟动态码扫码");
          return;
        }
      }
      snack("未能从照片中识别出有效的 Tovi 动态绑定二维码，请对焦清晰后重试");
    });
    img.onerror = () => { URL.revokeObjectURL(objUrl); snack("读取照片失败"); };
    img.src = objUrl;
  }
  function bindDropzone(zoneId, inputId, onFile) {
    const zone = $(zoneId);
    const inp = $(inputId);
    zone.addEventListener("click", () => inp.click());
    inp.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) onFile(e.target.files[0]);
      e.target.value = "";
    });
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("dragover");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        onFile(e.dataTransfer.files[0]);
      }
    });
  }
  function init() {
    return __async(this, null, function* () {
      mountIcons(document);
      applyTheme(localStorage.getItem(LS_THEME) === "dark", localStorage.getItem(LS_SEED) || "#D84326");
      loadWatchState();
      $("theme-toggle-btn").addEventListener("click", () => {
        applyTheme(!document.documentElement.classList.contains("mdui-theme-dark"));
      });
      $("seed-menu").addEventListener("click", (e) => {
        const mi = e.target.closest("mdui-menu-item");
        if (mi && mi.dataset.seed) applyTheme(document.documentElement.classList.contains("mdui-theme-dark"), mi.dataset.seed);
      });
      if ($("gate-scan-btn")) $("gate-scan-btn").addEventListener("click", openQrScannerDialog);
      if ($("gate-sandbox-btn")) {
        $("gate-sandbox-btn").addEventListener("click", () => {
          state.guestSandbox = true;
          syncShellVisibility();
          switchView("sandbox");
        });
      }
      if ($("gate-ai-btn")) {
        $("gate-ai-btn").addEventListener("click", () => {
          if (window.ToviAI && window.ToviAI.open) window.ToviAI.open("gate");
        });
      }
      if ($("sb-guest-login-btn")) {
        $("sb-guest-login-btn").addEventListener("click", () => {
          state.guestSandbox = false;
          syncShellVisibility();
        });
      }
      if ($("gate-pwd-login-btn")) {
        $("gate-pwd-login-btn").addEventListener("click", () => loginByPassword($("gate-pwd-account").value, $("gate-pwd-pass").value));
      }
      if ($("gate-pwd-pass")) {
        $("gate-pwd-pass").addEventListener("keydown", (e) => {
          if (e.key === "Enter") loginByPassword($("gate-pwd-account").value, $("gate-pwd-pass").value);
        });
      }
      if ($("gate-tok-req-btn")) {
        $("gate-tok-req-btn").addEventListener("click", () => requestWatchTokenLogin($("gate-tok-input").value, $("gate-tok-status"), $("gate-tok-req-btn")));
      }
      if ($("gate-tok-input")) {
        $("gate-tok-input").addEventListener("keydown", (e) => {
          if (e.key === "Enter") requestWatchTokenLogin($("gate-tok-input").value, $("gate-tok-status"), $("gate-tok-req-btn"));
        });
      }
      if ($("dlg-bind-tok-req-btn")) {
        $("dlg-bind-tok-req-btn").addEventListener("click", () => requestWatchTokenLogin($("dlg-bind-tok-input").value, $("dlg-bind-tok-status"), $("dlg-bind-tok-req-btn")));
      }
      if ($("prof-hf-btn")) {
        $("prof-hf-btn").addEventListener("click", openHeadframePickerDialog);
      }
      if ($("dlg-hf-close")) {
        $("dlg-hf-close").addEventListener("click", () => {
          $("dlg-headframe").open = false;
        });
      }
      if ($("dlg-hf-clear")) {
        $("dlg-hf-clear").addEventListener("click", () => __async(null, null, function* () {
          const r = yield apiJson("/api/v1/profile/headframe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clear: true, mode: "off", source: "off" })
          });
          if (r.data && r.data.ok) {
            if (r.data.profile) {
              state.profile = Object.assign({}, state.profile || {}, r.data.profile);
              renderProfileUI();
            }
            snack(r.data.message || "\u5DF2\u5173\u95ED\u5934\u50CF\u6846\u663E\u793A");
            $("dlg-headframe").open = false;
            if (state.view === "author" && state.authorToken) openAuthorProfile(state.authorToken, state.authorTab);
          }
        }));
      }
      if ($("dlg-hf-official")) {
        $("dlg-hf-official").addEventListener("click", () => __async(null, null, function* () {
          const r = yield apiJson("/api/v1/profile/headframe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "official", source: "official" })
          });
          if (r.data && r.data.ok) {
            if (r.data.profile) {
              state.profile = Object.assign({}, state.profile || {}, r.data.profile);
              renderProfileUI();
            }
            snack(r.data.message || "\u5DF2\u6062\u590D\u624B\u8868\u7CFB\u7EDF\u9ED8\u8BA4\u5934\u50CF\u6846");
            $("dlg-headframe").open = false;
            if (state.view === "author" && state.authorToken) openAuthorProfile(state.authorToken, state.authorTab);
          } else {
            snack(r.data && r.data.error || "\u6062\u590D\u5931\u8D25");
          }
        }));
      }
      if ($("btn-open-work-appeal")) {
        $("btn-open-work-appeal").addEventListener("click", () => openWorkAppealDialog("", ""));
      }
      if ($("btn-open-web-tour")) {
        $("btn-open-web-tour").addEventListener("click", () => {
          if (window.ToviWebTour) window.ToviWebTour.start(true);
        });
      }
      bindReportAndAppealDialogs();
      if ($("prof-bio-emoji-btn") && $("prof-bio")) {
        $("prof-bio-emoji-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          if (window.ToviEmoji) window.ToviEmoji.openPicker($("prof-bio-emoji-btn"), $("prof-bio"));
        });
      }
      const qrbInit = new URLSearchParams(location.search).get("qrb");
      if (qrbInit) {
        history.replaceState({}, "", location.pathname);
        setTimeout(() => bindByQrTicket(qrbInit), 250);
      }
      $("top-bind-btn").addEventListener("click", () => {
        $("dlg-bind").open = true;
      });
      if ($("prof-avatar-btn") && $("prof-avatar-raw")) {
        $("prof-avatar-btn").addEventListener("click", () => $("prof-avatar-raw").click());
        $("prof-avatar-raw").addEventListener("change", (e) => __async(null, null, function* () {
          const file = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!file || !state.activeToken) return;
          const fd = new FormData();
          fd.append("file", file);
          const btn = $("prof-avatar-btn");
          btn.loading = true;
          try {
            const avHeaders = { "X-Watch-Token": state.activeToken };
            const awAv = getActiveWatch();
            if (awAv && awAv.sessionToken) avHeaders["X-Web-Session"] = awAv.sessionToken;
            const r = yield fetch("/api/v1/profile/avatar", {
              method: "POST",
              headers: avHeaders,
              body: fd
            });
            const data = yield r.json();
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              syncProfileUI();
              snack("\u5934\u50CF\u5DF2\u4E0A\u4F20\u5E76\u540C\u6B65\u66F4\u65B0");
            } else {
              snack(data && data.error ? data.error : "\u5934\u50CF\u4E0A\u4F20\u5931\u8D25");
            }
          } catch (err) {
            snack("\u5934\u50CF\u4E0A\u4F20\u5F02\u5E38");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("prof-save-nick-btn")) {
        $("prof-save-nick-btn").addEventListener("click", () => __async(null, null, function* () {
          const nick = ($("prof-nickname").value || "").trim();
          const bio = ($("prof-bio") ? $("prof-bio").value : "").trim();
          const payload = {
            nickname: nick,
            bio,
            showFollowingPublic: Boolean($("prof-show-following-sw") && $("prof-show-following-sw").checked),
            showFollowersPublic: $("prof-show-followers-sw") ? Boolean($("prof-show-followers-sw").checked) : true
          };
          const { data } = yield apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            if ($("up-author")) $("up-author").value = data.profile.hasCustomNickname ? data.profile.nickname : "";
            syncProfileUI();
            snack("\u521B\u4F5C\u8005\u8D44\u6599\u3001\u7B80\u4ECB\u4E0E\u9690\u79C1\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
          } else {
            snack(data && data.error ? data.error : "\u4FDD\u5B58\u5931\u8D25");
          }
        }));
      }
      if ($("prof-show-following-sw")) {
        $("prof-show-following-sw").addEventListener("change", (e) => __async(null, null, function* () {
          if (state._syncingUI) return;
          const { data } = yield apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ showFollowingPublic: Boolean(e.target.checked) })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            snack(e.target.checked ? "\u5DF2\u516C\u5F00\u4F60\u7684\u5173\u6CE8\u5217\u8868" : "\u5173\u6CE8\u5217\u8868\u5DF2\u8BBE\u4E3A\u4EC5\u672C\u4EBA\u53EF\u89C1");
          }
        }));
      }
      if ($("prof-show-followers-sw")) {
        $("prof-show-followers-sw").addEventListener("change", (e) => __async(null, null, function* () {
          if (state._syncingUI) return;
          const { data } = yield apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ showFollowersPublic: Boolean(e.target.checked) })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            snack(e.target.checked ? "\u5DF2\u516C\u5F00\u4F60\u7684\u7C89\u4E1D\u5217\u8868" : "\u7C89\u4E1D\u5217\u8868\u5DF2\u8BBE\u4E3A\u9690\u85CF");
          }
        }));
      }
      if ($("cover-preset-strip")) {
        $("cover-preset-strip").querySelectorAll("[data-cover-preset]").forEach((btn) => {
          btn.addEventListener("click", () => __async(null, null, function* () {
            const preset = btn.dataset.coverPreset || "sunset";
            const { data } = yield apiJson("/api/v1/profile", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ coverPreset: preset, coverUrl: "" })
            });
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              syncProfileUI();
              snack("\u4E3B\u9875\u5C01\u9762\u9884\u8BBE\u5DF2\u66F4\u65B0");
            }
          }));
        });
      }
      if ($("prof-cover-upload-btn") && $("prof-cover-raw")) {
        $("prof-cover-upload-btn").addEventListener("click", () => $("prof-cover-raw").click());
        $("prof-cover-raw").addEventListener("change", (e) => __async(null, null, function* () {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 2 * 1024 * 1024) {
            snack("\u5C01\u9762\u56FE\u7247\u5927\u5C0F\u4E0D\u80FD\u8D85\u8FC7 2MB");
            return;
          }
          const btn = $("prof-cover-upload-btn");
          btn.loading = true;
          try {
            const fd = new FormData();
            fd.append("file", f);
            const { data } = yield apiJson("/api/v1/profile/cover", { method: "POST", body: fd });
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              syncProfileUI();
              snack("\u4E13\u5C5E\u4E3B\u9875\u5C01\u9762\u5DF2\u4E0A\u4F20\u5E76\u540C\u6B65");
            } else {
              snack(data && data.error ? data.error : "\u5C01\u9762\u4E0A\u4F20\u5931\u8D25");
            }
          } catch (err) {
            snack("\u5C01\u9762\u4E0A\u4F20\u5F02\u5E38");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("prof-cover-clear-btn")) {
        $("prof-cover-clear-btn").addEventListener("click", () => __async(null, null, function* () {
          const { data } = yield apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ coverUrl: "" })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            syncProfileUI();
            snack("\u5DF2\u6062\u590D\u6E10\u53D8\u9884\u8BBE\u5C01\u9762");
          }
        }));
      }
      const previewDraftAppearance = () => {
        const dim = Number($("web-bg-dim") ? $("web-bg-dim").value : 25);
        const blur = Number($("web-glass-blur") ? $("web-glass-blur").value : 12);
        const alpha = Number($("web-card-opacity") ? $("web-card-opacity").value : 92);
        if ($("web-bg-dim-val")) $("web-bg-dim-val").textContent = dim + "%";
        if ($("web-blur-val")) $("web-blur-val").textContent = blur + "px";
        if ($("web-alpha-val")) $("web-alpha-val").textContent = alpha + "%";
        applyWebAppearance({
          webBgMode: state.draftWebBgMode,
          webBgValue: state.draftWebBgValue,
          webBgDim: dim,
          webGlassBlur: blur,
          webCardOpacity: alpha,
          webPrefs: {
            compactCards: Boolean($("pref-compact-cards") && $("pref-compact-cards").checked),
            reduceMotion: Boolean($("pref-reduce-motion") && $("pref-reduce-motion").checked)
          }
        });
      };
      const swatchHost = $("web-bg-color-swatches");
      if (swatchHost) {
        swatchHost.innerHTML = BG_COLOR_PALETTE.map((hex) => `
        <button type="button" class="diy-sw-dot" data-wbg-col="${hex}" style="background:${hex}" title="${hex}"></button>
      `).join("");
        swatchHost.querySelectorAll("[data-wbg-col]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const hex = btn.dataset.wbgCol || "#0F172A";
            state.draftWebBgMode = "color";
            state.draftWebBgValue = hex;
            if ($("web-bg-mode-seg")) $("web-bg-mode-seg").value = "color";
            if ($("web-bg-color-hex")) $("web-bg-color-hex").value = hex;
            swatchHost.querySelectorAll(".diy-sw-dot").forEach((d) => d.classList.toggle("active", d === btn));
            previewDraftAppearance();
          });
        });
      }
      if ($("web-bg-mode-seg")) {
        $("web-bg-mode-seg").addEventListener("change", (e) => {
          if (state._syncingUI) return;
          state.draftWebBgMode = e.target.value || "none";
          if (state.draftWebBgMode === "preset" && !COVER_PRESETS[state.draftWebBgValue]) {
            state.draftWebBgValue = "aurora";
          } else if (state.draftWebBgMode === "color" && !/^#[0-9A-Fa-f]{6}$/.test(state.draftWebBgValue || "")) {
            state.draftWebBgValue = $("web-bg-color-hex") && $("web-bg-color-hex").value || "#0F172A";
          } else if (state.draftWebBgMode === "image" && state.profile && state.profile.webBgMode === "image") {
            state.draftWebBgValue = state.profile.webBgValue || "";
          }
          previewDraftAppearance();
        });
      }
      if ($("web-bg-preset-strip")) {
        $("web-bg-preset-strip").querySelectorAll("[data-wbg-preset]").forEach((btn) => {
          btn.addEventListener("click", () => {
            state.draftWebBgMode = "preset";
            state.draftWebBgValue = btn.dataset.wbgPreset || "aurora";
            if ($("web-bg-mode-seg")) $("web-bg-mode-seg").value = "preset";
            document.querySelectorAll("#web-bg-preset-strip .preset-swatch").forEach((sw) => {
              sw.classList.toggle("active", sw.dataset.wbgPreset === state.draftWebBgValue);
            });
            previewDraftAppearance();
          });
        });
      }
      if ($("web-bg-color-hex")) {
        $("web-bg-color-hex").addEventListener("input", (e) => {
          const raw = String(e.target.value || "").trim().toUpperCase();
          if (/^#[0-9A-Fa-f]{6}$/.test(raw)) {
            state.draftWebBgMode = "color";
            state.draftWebBgValue = raw;
            if ($("web-bg-mode-seg")) $("web-bg-mode-seg").value = "color";
            document.querySelectorAll("#web-bg-color-swatches .diy-sw-dot").forEach((sw) => {
              sw.classList.toggle("active", sw.dataset.wbgCol === raw);
            });
            previewDraftAppearance();
          }
        });
      }
      if ($("web-bg-upload-btn") && $("web-bg-raw")) {
        $("web-bg-upload-btn").addEventListener("click", () => $("web-bg-raw").click());
        $("web-bg-raw").addEventListener("change", (e) => __async(null, null, function* () {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 2 * 1024 * 1024) {
            snack("\u80CC\u666F\u56FE\u7247\u4E0D\u80FD\u8D85\u8FC7 2MB");
            return;
          }
          const btn = $("web-bg-upload-btn");
          btn.loading = true;
          try {
            const fd = new FormData();
            fd.append("file", f);
            const { data } = yield apiJson("/api/v1/profile/web-bg", { method: "POST", body: fd });
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              syncProfileUI();
              snack("\u5168\u5C40\u80CC\u666F\u56FE\u5DF2\u4E0A\u4F20\u5E76\u751F\u6548");
            } else {
              snack(data && data.error ? data.error : "\u4E0A\u4F20\u5931\u8D25");
            }
          } catch (err) {
            snack("\u80CC\u666F\u4E0A\u4F20\u5F02\u5E38");
          } finally {
            btn.loading = false;
          }
        }));
      }
      ["web-bg-dim", "web-glass-blur", "web-card-opacity"].forEach((sid) => {
        if ($(sid)) {
          $(sid).addEventListener("input", previewDraftAppearance);
          $(sid).addEventListener("change", previewDraftAppearance);
        }
      });
      if ($("pref-compact-cards")) $("pref-compact-cards").addEventListener("change", () => {
        if (!state._syncingUI) previewDraftAppearance();
      });
      if ($("pref-reduce-motion")) $("pref-reduce-motion").addEventListener("change", () => {
        if (!state._syncingUI) previewDraftAppearance();
      });
      if ($("set-theme-dark-sw")) {
        $("set-theme-dark-sw").addEventListener("change", (e) => {
          if (state._syncingUI) return;
          applyTheme(Boolean(e.target.checked));
        });
      }
      if ($("set-seed-strip")) {
        $("set-seed-strip").querySelectorAll("[data-set-seed]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const sd = btn.dataset.setSeed || "#D84326";
            applyTheme(document.documentElement.classList.contains("mdui-theme-dark"), sd);
            document.querySelectorAll("#set-seed-strip .preset-swatch").forEach((sw) => sw.classList.toggle("active", sw === btn));
          });
        });
      }
      if ($("web-appearance-save-btn")) {
        $("web-appearance-save-btn").addEventListener("click", () => __async(null, null, function* () {
          const btn = $("web-appearance-save-btn");
          btn.loading = true;
          try {
            const prefs = {
              defaultSort: $("pref-default-sort") && $("pref-default-sort").value || "default",
              pageSize: Number($("pref-page-size") && $("pref-page-size").value || 20),
              compactCards: Boolean($("pref-compact-cards") && $("pref-compact-cards").checked),
              reduceMotion: Boolean($("pref-reduce-motion") && $("pref-reduce-motion").checked)
            };
            const { data } = yield apiJson("/api/v1/profile", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                webBgMode: state.draftWebBgMode || "none",
                webBgValue: state.draftWebBgValue || "",
                webBgDim: Number($("web-bg-dim") ? $("web-bg-dim").value : 25),
                webGlassBlur: Number($("web-glass-blur") ? $("web-glass-blur").value : 12),
                webCardOpacity: Number($("web-card-opacity") ? $("web-card-opacity").value : 92),
                webPrefs: prefs
              })
            });
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              state.lobbySort = prefs.defaultSort;
              state.lobbyPageSize = prefs.pageSize;
              state.lobbyPage = 1;
              if ($("lobby-sort")) $("lobby-sort").value = prefs.defaultSort;
              syncProfileUI();
              applyWebAppearance(data.profile);
              loadLobby();
              snack("\u7F51\u9875\u5916\u89C2\u4E0E\u504F\u597D\u8BBE\u7F6E\u5DF2\u4E91\u7AEF\u4FDD\u5B58");
            } else {
              snack(data && data.error ? data.error : "\u4FDD\u5B58\u5931\u8D25");
            }
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("web-appearance-reset-btn")) {
        $("web-appearance-reset-btn").addEventListener("click", () => __async(null, null, function* () {
          const { data } = yield apiJson("/api/v1/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              webBgMode: "none",
              webBgValue: "",
              webBgDim: 25,
              webGlassBlur: 12,
              webCardOpacity: 92,
              webPrefs: { defaultSort: "default", pageSize: 20, compactCards: false, reduceMotion: false }
            })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            state.lobbySort = "default";
            state.lobbyPageSize = 20;
            state.lobbyPage = 1;
            if ($("lobby-sort")) $("lobby-sort").value = "default";
            applyTheme(false, "#D84326");
            syncProfileUI();
            loadLobby();
            snack("\u5DF2\u6062\u590D\u9ED8\u8BA4 MD3 \u5916\u89C2");
          }
        }));
      }
      if ($("set-export-cfg-btn")) {
        $("set-export-cfg-btn").addEventListener("click", () => {
          const dump = {
            exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
            activeToken: state.activeToken,
            theme: localStorage.getItem(LS_THEME) || "light",
            seed: localStorage.getItem(LS_SEED) || "#D84326",
            profile: state.profile || {}
          };
          const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "tovi_settings_" + (state.activeToken || "watch") + ".json";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1e3);
          snack("\u5DF2\u5BFC\u51FA\u914D\u7F6E JSON");
        });
      }
      if ($("set-clear-cache-btn")) {
        $("set-clear-cache-btn").addEventListener("click", () => __async(null, null, function* () {
          localStorage.removeItem("tovi_diy_draft_v3");
          state.meta = null;
          yield Promise.all([loadMeta(), loadProfile(), loadFavorites(), loadNotifications()]);
          snack("\u672C\u5730\u7F13\u5B58\u5DF2\u6E05\u7406\u5E76\u91CD\u65B0\u540C\u6B65\u4E91\u7AEF\u6570\u636E");
        }));
      }
      if ($("set-refresh-sessions-btn")) {
        $("set-refresh-sessions-btn").addEventListener("click", loadBindingStatus);
      }
      if ($("set-revoke-sessions-btn")) {
        $("set-revoke-sessions-btn").addEventListener("click", () => {
          confirmAction("\u4E0B\u7EBF\u5168\u90E8\u5DF2\u7ED1\u5B9A\u7F51\u9875\u8BBE\u5907", "\u786E\u5B9A\u6CE8\u9500\u5F53\u524D\u624B\u8868\u5728\u6240\u6709\u6D4F\u89C8\u5668\u4E0A\u7684\u7F51\u9875\u767B\u5F55\u4F1A\u8BDD\u5417\uFF1F\u672C\u9875\u9762\u4E5F\u5C06\u9000\u51FA\u5E76\u9700\u91CD\u65B0\u9A8C\u8BC1\u3002", () => __async(null, null, function* () {
            yield apiJson("/api/v1/watch/sessions/revoke", { method: "POST" });
            if (state.activeToken) yield logoutWatch(state.activeToken, true);
            snack("\u5DF2\u4E0B\u7EBF\u6240\u6709\u7F51\u9875\u8BBE\u5907");
          }));
        });
      }
      if ($("prof-email-send-btn")) {
        $("prof-email-send-btn").addEventListener("click", () => __async(null, null, function* () {
          if (state.emailCooldown > 0) return;
          const email = ($("prof-email").value || "").trim();
          const btn = $("prof-email-send-btn");
          btn.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/profile/email/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email })
            });
            if (data && data.ok) {
              snack(data.message || "\u9A8C\u8BC1\u7801\u5DF2\u53D1\u9001\uFF0C\u8BF7\u67E5\u6536 QQ \u90AE\u7BB1");
              state.emailCooldown = 60;
              clearInterval(state.emailTimer);
              btn.disabled = true;
              btn.textContent = "60s \u540E\u91CD\u53D1";
              state.emailTimer = setInterval(() => {
                state.emailCooldown--;
                if (state.emailCooldown <= 0) {
                  clearInterval(state.emailTimer);
                  btn.disabled = false;
                  btn.textContent = "\u53D1\u9001\u9A8C\u8BC1\u7801";
                } else {
                  btn.textContent = `${state.emailCooldown}s \u540E\u91CD\u53D1`;
                }
              }, 1e3);
            } else {
              snack(data && data.error ? data.error : "\u53D1\u9001\u9A8C\u8BC1\u7801\u5931\u8D25");
            }
          } catch (err) {
            snack("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("prof-email-verify-btn")) {
        $("prof-email-verify-btn").addEventListener("click", () => __async(null, null, function* () {
          const email = ($("prof-email").value || "").trim();
          const code = ($("prof-email-code").value || "").trim();
          const { data } = yield apiJson("/api/v1/profile/email/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, code })
          });
          if (data && data.ok && data.profile) {
            state.profile = data.profile;
            if (data.sessionToken) {
              const awEm = getActiveWatch();
              if (awEm) {
                awEm.sessionToken = data.sessionToken;
                saveWatchState();
              }
            }
            syncProfileUI();
            snack(data.message || "QQ \u90AE\u7BB1\u9A8C\u8BC1\u6210\u529F");
          } else {
            snack(data && data.error ? data.error : "\u9A8C\u8BC1\u7801\u9519\u8BEF\u6216\u5DF2\u8FC7\u671F");
          }
        }));
      }
      if ($("prof-2fa-setup-btn")) {
        $("prof-2fa-setup-btn").addEventListener("click", () => __async(null, null, function* () {
          const btn = $("prof-2fa-setup-btn");
          btn.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/profile/2fa/setup", { method: "POST" });
            if (data && data.ok) {
              $("prof-2fa-qr").src = data.qrDataUrl || "";
              $("prof-2fa-secret").textContent = data.secret || "";
              $("prof-2fa-setup-area").classList.remove("hidden");
              snack("\u5DF2\u751F\u6210 2FA \u5BC6\u94A5\uFF0C\u8BF7\u7528\u9A8C\u8BC1\u5668\u626B\u7801\u540E\u8F93\u5165 6 \u4F4D\u7801\u6FC0\u6D3B");
            } else {
              snack(data && data.error ? data.error : "\u751F\u6210\u5931\u8D25");
            }
          } catch (err) {
            snack("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("prof-2fa-copy-btn")) {
        $("prof-2fa-copy-btn").addEventListener("click", () => __async(null, null, function* () {
          const sec = $("prof-2fa-secret").textContent || "";
          if (!sec) return;
          try {
            yield navigator.clipboard.writeText(sec);
            snack("\u5DF2\u590D\u5236 2FA Base32 \u5BC6\u94A5");
          } catch (e) {
            snack(sec);
          }
        }));
      }
      if ($("prof-2fa-verify-btn")) {
        $("prof-2fa-verify-btn").addEventListener("click", () => __async(null, null, function* () {
          const btn = $("prof-2fa-verify-btn");
          const code = ($("prof-2fa-code").value || "").trim();
          btn.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/profile/2fa/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code })
            });
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              if (data.sessionToken) {
                const awTfa = getActiveWatch();
                if (awTfa) {
                  awTfa.sessionToken = data.sessionToken;
                  saveWatchState();
                }
              }
              $("prof-2fa-code").value = "";
              syncProfileUI();
              snack("\u4E24\u6B65\u9A8C\u8BC1 (2FA) \u5DF2\u542F\u7528");
            } else {
              snack(data && data.error ? data.error : "\u52A8\u6001\u7801\u6821\u9A8C\u5931\u8D25");
            }
          } catch (err) {
            snack("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("prof-2fa-disable-btn")) {
        $("prof-2fa-disable-btn").addEventListener("click", () => __async(null, null, function* () {
          const btn = $("prof-2fa-disable-btn");
          const code = ($("prof-2fa-disable-code").value || "").trim();
          btn.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/profile/2fa/disable", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code })
            });
            if (data && data.ok && data.profile) {
              state.profile = data.profile;
              $("prof-2fa-disable-code").value = "";
              syncProfileUI();
              snack("\u5DF2\u5173\u95ED 2FA \u4E24\u6B65\u9A8C\u8BC1");
            } else {
              snack(data && data.error ? data.error : "\u52A8\u6001\u7801\u9519\u8BEF");
            }
          } catch (err) {
            snack("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("prof-logout-btn")) {
        $("prof-logout-btn").addEventListener("click", () => {
          if (!state.activeToken) return;
          confirmAction("\u9000\u51FA\u5F53\u524D\u624B\u8868\u767B\u5F55", "\u9000\u51FA\u540E\u5C06\u6CE8\u9500\u672C\u6D4F\u89C8\u5668\u7684\u5B89\u5168\u4F1A\u8BDD\uFF0C\u91CD\u65B0\u8F93\u5165 8 \u4F4D\u7ED1\u5B9A\u7801\u65F6\u9700\u8981\u6309\u5DF2\u5F00\u542F\u7684 QQ \u90AE\u7BB1\u9A8C\u8BC1\u7801\u6216 2FA \u52A8\u6001\u7801\u91CD\u65B0\u6821\u9A8C\u3002", () => __async(null, null, function* () {
            yield logoutWatch(state.activeToken);
          }));
        });
      }
      let _qqBotTimer = null;
      function renderQqBotCodeBox(codeObj) {
        const panel = $("qqbot-code-panel");
        if (!panel) return;
        if (_qqBotTimer) {
          clearInterval(_qqBotTimer);
          _qqBotTimer = null;
        }
        if (!codeObj || !codeObj.code || Number(codeObj.remainingSeconds || 0) <= 0) {
          panel.classList.add("hidden");
          return;
        }
        panel.classList.remove("hidden");
        const code = String(codeObj.code).toUpperCase();
        if ($("qqbot-code-val")) $("qqbot-code-val").textContent = code;
        if ($("qqbot-code-cmd")) $("qqbot-code-cmd").textContent = code;
        const expAt = Number(codeObj.expiresAt || Math.floor(Date.now() / 1e3) + Number(codeObj.remainingSeconds || 180));
        const tick = () => {
          const left = Math.max(0, Math.floor(expAt - Date.now() / 1e3));
          if ($("qqbot-code-ttl")) {
            if (left <= 0) {
              $("qqbot-code-ttl").textContent = "\u9A8C\u8BC1\u7801\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u751F\u6210";
              panel.classList.add("hidden");
              clearInterval(_qqBotTimer);
              _qqBotTimer = null;
            } else {
              const mm = String(Math.floor(left / 60)).padStart(2, "0");
              const ss = String(left % 60).padStart(2, "0");
              $("qqbot-code-ttl").textContent = `\u5269\u4F59 ${mm}:${ss} \xB7 \u5355\u6B21\u6709\u6548 \xB7 \u7528\u540E\u81EA\u52A8\u9500\u6BC1`;
            }
          }
        };
        tick();
        _qqBotTimer = setInterval(tick, 1e3);
        if ($("qqbot-copy-cmd-btn")) {
          $("qqbot-copy-cmd-btn").onclick = () => __async(null, null, function* () {
            try {
              yield navigator.clipboard.writeText(`/\u7ED1\u5B9A ${code}`);
              snack(`\u5DF2\u590D\u5236\u6307\u4EE4\uFF1A/\u7ED1\u5B9A ${code}\uFF0C\u5FEB\u53BB QQ \u7FA4 @\u673A\u5668\u4EBA \u53D1\u9001\u5427\uFF01`);
            } catch (_) {
              snack(`\u8BF7\u5728 QQ \u7FA4 @\u673A\u5668\u4EBA \u53D1\u9001\uFF1A/\u7ED1\u5B9A ${code}`);
            }
          });
        }
      }
      function loadQqBotBindingCard() {
        return __async(this, null, function* () {
          if (!isAuthenticated()) return;
          const pill = $("qqbot-bind-pill");
          const desc = $("qqbot-bind-desc");
          const unbindBtn = $("qqbot-unbind-btn");
          if (!pill) return;
          const { data } = yield apiJson("/api/v1/qqbot/my-binding");
          if (!data || !data.ok) {
            pill.textContent = "\u6682\u4E0D\u53EF\u7528";
            return;
          }
          if (data.bound) {
            pill.textContent = data.blocked ? "\u5DF2\u9650\u5236\u4F7F\u7528" : "\u2713 \u5DF2\u7ED1\u5B9A QQ \u673A\u5668\u4EBA";
            pill.className = "sec-status-pill " + (data.blocked ? "warn" : "ok");
            if (desc) {
              const grpTxt = Number(data.seenGroupCount || 0) > 1 ? ` \xB7 \u5DF2\u540C\u6B65 ${data.seenGroupCount} \u4E2A\u7FA4\u804A` : " \xB7 \u5168\u7FA4\u4E0E\u79C1\u804A\u4E92\u901A";
              desc.innerHTML = `\u5DF2\u5B89\u5168\u5173\u8054 QQ \u8D26\u53F7\uFF08\u8131\u654F\u6807\u8BC6 <code>${escHtml(data.maskedQQOpenId || "-")}</code> \xB7 \u7ED1\u5B9A\u4E8E ${escHtml(data.boundAtText || "-")}${grpTxt}\uFF09\u3002\u5728\u5B98\u65B9\u7FA4 <b>${escHtml(data.officialGroupNumber || "YOUR_COMMUNITY_GROUP")}</b> @<b>${escHtml(data.botName || "Tovi Play")}</b> \u5373\u53EF\u4F7F\u7528 <code>/\u72B6\u6001</code>\u3001<code>/\u6253\u5361</code>\u3001<code>/\u699C\u5355</code>\u3001<code>/\u63A8\u9001</code> \u4E0E\u5B9E\u5E93 Tovi AI\uFF1B\u91CD\u65B0\u751F\u6210\u9A8C\u8BC1\u7801\u53EF\u6362\u7ED1\u3002`;
            }
            if (unbindBtn) unbindBtn.classList.remove("hidden");
          } else {
            pill.textContent = data.botEnabled ? "\u672A\u7ED1\u5B9A" : "\u672A\u7ED1\u5B9A\uFF08\u5F85\u8D85\u7BA1\u542F\u7528\uFF09";
            pill.className = "sec-status-pill";
            if (desc) {
              desc.innerHTML = `\u751F\u6210 4 \u4F4D\u4E00\u6B21\u6027\u9632\u6DF7\u6DC6\u9A8C\u8BC1\u7801\uFF08\u4EC5 <b>3 \u5206\u949F</b>\u6709\u6548\uFF0C\u4F7F\u7528\u6216\u8FC7\u671F\u540E\u7ACB\u5373\u5931\u6548\uFF09\u3002\u5728\u5B98\u65B9\u53CD\u9988\u7FA4 <b>${escHtml(data.officialGroupNumber || "YOUR_COMMUNITY_GROUP")}</b> \u4E2D <b>@${escHtml(data.botName || "Tovi Play")}</b> \u5E76\u53D1\u9001 <code>/\u7ED1\u5B9A \u9A8C\u8BC1\u7801</code> \u5373\u53EF\u5B89\u5168\u7ED1\u5B9A\uFF1B\u7FA4\u5185\u5168\u7A0B\u8131\u654F\u5C55\u793A\uFF0C\u7EDD\u4E0D\u66B4\u9732\u624B\u8868\u4EE4\u724C\u3001\u90AE\u7BB1\u6216\u5BC6\u7801\u3002`;
            }
            if (unbindBtn) unbindBtn.classList.add("hidden");
          }
          const eyeSw = $("minor-eyecare-switch");
          const eyePill = $("minor-guard-pill");
          if (eyeSw && typeof data.minorEyeCare === "boolean") {
            eyeSw.checked = !!data.minorEyeCare;
          }
          if (eyePill) {
            eyePill.textContent = data.minorEyeCare ? "\u2713 \u62A4\u773C\u81EA\u5F8B\u5DF2\u5F00\u542F" : "\u5168\u5929\u5019\u5B88\u62A4\u4E2D";
            eyePill.className = "sec-status-pill ok";
          }
          renderQqBotCodeBox(data.activeCode || null);
        });
      }
      if ($("minor-eyecare-switch")) {
        $("minor-eyecare-switch").addEventListener("change", (e) => __async(null, null, function* () {
          if (!isAuthenticated()) return;
          const enabled = !!e.target.checked;
          const { data } = yield apiJson("/api/v1/qqbot/minor-guard", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ eyeCareMode: enabled })
          });
          if (data && data.ok) {
            const eyePill = $("minor-guard-pill");
            if (eyePill) eyePill.textContent = enabled ? "\u2713 \u62A4\u773C\u81EA\u5F8B\u5DF2\u5F00\u542F" : "\u5168\u5929\u5019\u5B88\u62A4\u4E2D";
            snack(enabled ? "\u5DF2\u5F00\u542F\u9752\u5C11\u5E74\u62A4\u773C\u4E0E\u591C\u95F4\u514D\u6253\u6270\u5B88\u62A4\uFF08\u5B98\u7F51\u4E0E QQ \u673A\u5668\u4EBA\u540C\u6B65\u751F\u6548\uFF09" : "\u5DF2\u5173\u95ED\u591C\u95F4\u514D\u6253\u6270\u6A21\u5F0F\uFF08\u57FA\u7840\u672A\u6210\u5E74\u4EBA\u5B89\u5168\u62A4\u76FE\u4ECD\u6301\u7EED\u751F\u6548\uFF09");
          } else {
            e.target.checked = !enabled;
            snack(data && data.error || "\u4FDD\u5B58\u62A4\u773C\u5B88\u62A4\u8BBE\u7F6E\u5931\u8D25");
          }
        }));
      }
      window.ToviLoadQqBotCard = loadQqBotBindingCard;
      if ($("qqbot-gen-code-btn")) {
        $("qqbot-gen-code-btn").addEventListener("click", () => __async(null, null, function* () {
          if (!isAuthenticated()) return snack("\u8BF7\u5148\u7ED1\u5B9A\u5E76\u767B\u5F55\u624B\u8868\u8D26\u53F7");
          const btn = $("qqbot-gen-code-btn");
          btn.loading = true;
          try {
            const linkedTokens = (state.watches || []).map((w) => w.token).filter(Boolean);
            const { data } = yield apiJson("/api/v1/qqbot/bind-code", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ linkedTokens })
            });
            if (data && data.ok && data.code) {
              renderQqBotCodeBox({ code: data.code, expiresAt: data.expiresAt, remainingSeconds: data.ttlSeconds || 180 });
              snack(`\u5DF2\u751F\u6210 4 \u4F4D\u7ED1\u5B9A\u9A8C\u8BC1\u7801\uFF1A${data.code}\uFF083 \u5206\u949F\u5185\u6709\u6548\uFF09`);
            } else {
              snack(data && data.error || "\u751F\u6210\u9A8C\u8BC1\u7801\u5931\u8D25");
            }
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("qqbot-refresh-btn")) {
        $("qqbot-refresh-btn").addEventListener("click", () => {
          loadQqBotBindingCard();
          snack("\u5DF2\u5237\u65B0 QQ \u673A\u5668\u4EBA\u7ED1\u5B9A\u72B6\u6001");
        });
      }
      if ($("qqbot-unbind-btn")) {
        $("qqbot-unbind-btn").addEventListener("click", () => {
          confirmAction("\u89E3\u9664 QQ \u673A\u5668\u4EBA\u7ED1\u5B9A", "\u89E3\u9664\u540E\u65E0\u6CD5\u518D\u901A\u8FC7 QQ \u7FA4\u67E5\u770B\u624B\u8868\u72B6\u6001\u6216\u63A8\u9001\u4F5C\u54C1\uFF0C\u968F\u65F6\u53EF\u91CD\u65B0\u751F\u6210 4 \u4F4D\u9A8C\u8BC1\u7801\u7ED1\u5B9A\u3002\u786E\u8BA4\u89E3\u7ED1\u5417\uFF1F", () => __async(null, null, function* () {
            const { data } = yield apiJson("/api/v1/qqbot/unbind", { method: "POST" });
            if (data && data.ok) {
              snack(data.message || "\u5DF2\u89E3\u9664\u7ED1\u5B9A");
              loadQqBotBindingCard();
            } else {
              snack(data && data.error || "\u89E3\u7ED1\u5931\u8D25");
            }
          }));
        });
      }
      if ($("bv-email-send-btn")) {
        $("bv-email-send-btn").addEventListener("click", () => __async(null, null, function* () {
          if (state.bvEmailCooldown > 0 || !state.loginChallenge) return;
          const btn = $("bv-email-send-btn");
          btn.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/watch/bind/email-send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ challengeId: state.loginChallenge.challengeId })
            });
            if (data && data.ok) {
              snack(data.message || "\u767B\u5F55\u9A8C\u8BC1\u7801\u5DF2\u53D1\u9001\uFF0C\u8BF7\u67E5\u6536 QQ \u90AE\u7BB1");
              state.bvEmailCooldown = 60;
              clearInterval(state.bvEmailTimer);
              btn.disabled = true;
              btn.textContent = "60s \u540E\u91CD\u53D1";
              state.bvEmailTimer = setInterval(() => {
                state.bvEmailCooldown--;
                if (state.bvEmailCooldown <= 0) {
                  clearInterval(state.bvEmailTimer);
                  btn.disabled = false;
                  btn.textContent = "\u53D1\u9001\u9A8C\u8BC1\u7801";
                } else {
                  btn.textContent = `${state.bvEmailCooldown}s \u540E\u91CD\u53D1`;
                }
              }, 1e3);
            } else {
              snack(data && data.error ? data.error : "\u53D1\u9001\u9A8C\u8BC1\u7801\u5931\u8D25");
            }
          } catch (err) {
            snack("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("bv-cancel")) {
        $("bv-cancel").addEventListener("click", () => {
          clearInterval(state.bvEmailTimer);
          state.loginChallenge = null;
          $("dlg-bind-verify").open = false;
        });
      }
      const submitBindVerify = () => __async(null, null, function* () {
        if (!state.loginChallenge) return;
        const ch = state.loginChallenge;
        const emailCode = ($("bv-email-code") ? $("bv-email-code").value : "").trim();
        const totpCode = ($("bv-totp-code") ? $("bv-totp-code").value : "").trim();
        if (ch.requireEmail && emailCode.length !== 6) {
          snack("\u8BF7\u8F93\u5165 6 \u4F4D QQ \u90AE\u7BB1\u9A8C\u8BC1\u7801");
          return;
        }
        if (ch.requireTotp && totpCode.length !== 6) {
          snack("\u8BF7\u8F93\u5165 6 \u4F4D 2FA \u52A8\u6001\u7801");
          return;
        }
        const btn = $("bv-ok");
        btn.loading = true;
        try {
          const { data } = yield apiJson("/api/v1/watch/bind/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              challengeId: ch.challengeId,
              emailCode,
              totpCode
            })
          });
          if (data && data.ok && data.watch) {
            clearInterval(state.bvEmailTimer);
            state.loginChallenge = null;
            yield completeBindSuccess(data.watch, data.sessionToken || "");
          } else {
            snack(data && data.error ? data.error : "\u8EAB\u4EFD\u9A8C\u8BC1\u5931\u8D25");
          }
        } catch (err) {
          snack("\u7F51\u7EDC\u8BF7\u6C42\u5F02\u5E38\uFF0C\u8BF7\u91CD\u8BD5");
        } finally {
          btn.loading = false;
        }
      });
      if ($("bv-ok")) $("bv-ok").addEventListener("click", submitBindVerify);
      if ($("bv-email-code")) {
        $("bv-email-code").addEventListener("keydown", (e) => {
          if (e.key === "Enter") submitBindVerify();
        });
      }
      if ($("bv-totp-code")) {
        $("bv-totp-code").addEventListener("keydown", (e) => {
          if (e.key === "Enter") submitBindVerify();
        });
      }
      $("watches-add-btn").addEventListener("click", () => {
        $("dlg-bind").open = true;
      });
      $("dlg-bind-cancel").addEventListener("click", () => {
        $("dlg-bind").open = false;
      });
      if ($("dlg-bind-pwd-btn")) {
        $("dlg-bind-pwd-btn").addEventListener("click", () => __async(null, null, function* () {
          if (yield loginByPassword($("dlg-bind-acc").value, $("dlg-bind-pwd").value)) {
            $("dlg-bind-pwd").value = "";
            $("dlg-bind").open = false;
          }
        }));
      }
      if ($("prof-pwd-save-btn")) {
        $("prof-pwd-save-btn").addEventListener("click", () => __async(null, null, function* () {
          const acc = ($("prof-acc-name") && $("prof-acc-name").value || "").trim();
          const p1 = $("prof-acc-pass") && $("prof-acc-pass").value || "";
          const p2 = $("prof-acc-pass2") && $("prof-acc-pass2").value || "";
          if (!acc) {
            snack("\u8BF7\u586B\u5199\u767B\u5F55\u8D26\u53F7\uFF084~24\u4F4D\u5B57\u6BCD/\u6570\u5B57/\u4E0B\u5212\u7EBF\uFF09");
            return;
          }
          if (p1.length < 8) {
            snack("\u5BC6\u7801\u957F\u5EA6\u81F3\u5C11\u9700\u8981 8 \u4F4D");
            return;
          }
          if (p1 !== p2) {
            snack("\u4E24\u6B21\u8F93\u5165\u7684\u5BC6\u7801\u4E0D\u4E00\u81F4");
            return;
          }
          const btn = $("prof-pwd-save-btn");
          btn.loading = true;
          try {
            const { data } = yield apiJson("/api/v1/profile/password", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ accountName: acc, password: p1 })
            });
            if (data && data.ok) {
              if ($("prof-acc-pass")) $("prof-acc-pass").value = "";
              if ($("prof-acc-pass2")) $("prof-acc-pass2").value = "";
              if (data.profile) {
                state.profile = data.profile;
                syncProfileUI();
              }
              snack("\u8D26\u53F7\u4E0E\u767B\u5F55\u5BC6\u7801\u5DF2\u4FDD\u5B58");
            } else {
              snack(data && data.error || "\u4FDD\u5B58\u5931\u8D25");
            }
          } finally {
            btn.loading = false;
          }
        }));
      }
      $("dlg-bind-open-scan").addEventListener("click", openQrScannerDialog);
      if ($("dlg-scan-retry")) $("dlg-scan-retry").addEventListener("click", openQrScannerDialog);
      if ($("dlg-scan-cap-btn") && $("dlg-scan-cap-inp")) {
        $("dlg-scan-cap-btn").addEventListener("click", () => $("dlg-scan-cap-inp").click());
        $("dlg-scan-cap-inp").addEventListener("change", (e) => {
          const f = e.target.files && e.target.files[0];
          e.target.value = "";
          if (f) scanQrFromFile(f);
        });
      }
      $("dlg-scan-close").addEventListener("click", () => {
        stopQrCamera();
        $("dlg-scan").open = false;
      });
      $("dlg-scan").addEventListener("close", stopQrCamera);
      $("dlg-detail-close").addEventListener("click", () => {
        $("dlg-detail").open = false;
      });
      $("dlg-rename-cancel").addEventListener("click", () => {
        $("dlg-rename").open = false;
      });
      $("dlg-rename-ok").addEventListener("click", () => __async(null, null, function* () {
        const alias = ($("dlg-rename-input").value || "").trim();
        const { data } = yield apiJson("/api/v1/watch/rename", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: state.renameTargetToken, alias })
        });
        if (data && data.ok && data.watch) {
          const idx = state.watches.findIndex((x) => x.token === data.watch.token);
          if (idx >= 0) state.watches[idx] = Object.assign({}, state.watches[idx], data.watch);
          saveWatchState();
          syncShellVisibility();
          $("dlg-rename").open = false;
          snack("\u5DF2\u91CD\u547D\u540D\u4E3A " + data.watch.alias);
          renderWatchesView();
        } else {
          snack(data && data.error ? data.error : "\u91CD\u547D\u540D\u5931\u8D25");
        }
      }));
      $("dlg-confirm-cancel").addEventListener("click", () => {
        $("dlg-confirm").open = false;
      });
      $("dlg-confirm-ok").addEventListener("click", () => {
        $("dlg-confirm").open = false;
        if (state.confirmCb) state.confirmCb();
      });
      $("nav-rail").addEventListener("change", (e) => {
        if (state._syncingNav || e.target !== $("nav-rail")) return;
        const nextV = e.target.value;
        if (nextV && nextV !== state.view) switchView(nextV);
      });
      $("nav-bar").addEventListener("change", (e) => {
        if (state._syncingNav || e.target !== $("nav-bar")) return;
        const nextV = e.target.value;
        if (nextV && nextV !== state.view) switchView(nextV);
      });
      $("rail-fab").addEventListener("click", () => switchView("upload"));
      if ($("top-profile-btn")) $("top-profile-btn").addEventListener("click", () => switchView("profile"));
      if ($("top-settings-btn")) $("top-settings-btn").addEventListener("click", () => switchView("settings"));
      if ($("author-back-btn")) $("author-back-btn").addEventListener("click", () => switchView("lobby"));
      if ($("prof-preview-home-btn")) $("prof-preview-home-btn").addEventListener("click", () => switchView("profile"));
      if ($("settings-nav-list")) {
        $("settings-nav-list").querySelectorAll(".settings-nav-item").forEach((btn) => {
          btn.addEventListener("click", () => setSettingsSection(btn.dataset.setSec || "account"));
        });
      }
      if ($("settings-open-guide-btn")) $("settings-open-guide-btn").addEventListener("click", openCompatGuideDialog);
      if ($("prof-social-tabs")) {
        $("prof-social-tabs").addEventListener("change", (e) => {
          const el = $("prof-social-tabs");
          if (el._syncingTabs) return;
          loadAuthorSubTab("my", el._authorToken || state.activeToken, e.target.value || "works", el._worksCache || []);
        });
      }
      if ($("auth-social-tabs")) {
        $("auth-social-tabs").addEventListener("change", (e) => {
          const el = $("auth-social-tabs");
          if (el._syncingTabs) return;
          loadAuthorSubTab("auth", el._authorToken || state.authorViewToken, e.target.value || "works", el._worksCache || []);
        });
      }
      if ($("msg-open-cfb-inbox-btn")) {
        $("msg-open-cfb-inbox-btn").addEventListener("click", openCreatorFeedbackInbox);
      }
      if ($("msg-mark-read-btn")) {
        $("msg-mark-read-btn").addEventListener("click", () => __async(null, null, function* () {
          const { data } = yield apiJson("/api/v1/notifications/read", { method: "POST" });
          if (data && data.ok) {
            state.notifications = state.notifications.map((x) => Object.assign({}, x, { read: true }));
            state.unreadCount = 0;
            renderNavBadges();
            renderMessagesList();
            snack("\u5DF2\u5168\u90E8\u6807\u4E3A\u5DF2\u8BFB");
          }
        }));
      }
      if ($("msg-filter-chips")) {
        $("msg-filter-chips").querySelectorAll("mdui-chip").forEach((ch) => {
          ch.addEventListener("click", () => {
            state.msgFilter = ch.dataset.msgCat || "all";
            $("msg-filter-chips").querySelectorAll("mdui-chip").forEach((c2) => {
              c2.selected = c2 === ch;
            });
            renderMessagesList();
          });
        });
      }
      if ($("lobby-go-rank")) {
        $("lobby-go-rank").addEventListener("click", () => {
          const curM = window.ToviPlayUI && window.ToviPlayUI.getStoreMode ? window.ToviPlayUI.getStoreMode() : "theme";
          rankState._initedStore = true;
          rankState.store = curM === "rpk" ? "rpk" : "theme";
          rankState.page = 1;
          if ($("rank-store-seg")) $("rank-store-seg").value = rankState.store;
          switchView("rank");
        });
      }
      $("lobby-go-upload").addEventListener("click", () => switchView("upload"));
      $("lobby-go-diy").addEventListener("click", () => switchView("diy"));
      $("active-watch-chip").addEventListener("click", () => switchView("watches"));
      let searchTimer = null;
      $("lobby-search").addEventListener("input", (e) => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.lobbyQuery = (e.target.value || "").trim();
          state.lobbyPage = 1;
          loadLobby();
          loadAuthorSearchPanel(state.lobbyQuery);
        }, 260);
      });
      $("lobby-sort").addEventListener("change", (e) => {
        state.lobbySort = e.target.value || "default";
        state.lobbyPage = 1;
        loadLobby();
      });
      if ($("lobby-compat-switch")) {
        $("lobby-compat-switch").addEventListener("change", (e) => {
          state.lobbyCompatOnly = Boolean(e.target.checked);
          state.lobbyPage = 1;
          loadLobby();
        });
      }
      $("lobby-prev").addEventListener("click", () => {
        if (state.lobbyPage > 1) {
          state.lobbyPage--;
          loadLobby();
        }
      });
      $("lobby-next").addEventListener("click", () => {
        if (state.lobbyPage < (state.lobbyMaxPage || 1)) {
          state.lobbyPage++;
          loadLobby();
        }
      });
      attachInlinePageJump("lobby-page-info", () => state.lobbyPage, () => state.lobbyMaxPage || 1, (p) => {
        state.lobbyPage = p;
        loadLobby();
      });
      $("lobby-batch-toggle").addEventListener("click", () => {
        state.batchMode = !state.batchMode;
        if (!state.batchMode) state.selectedBatch = [];
        syncBatchBar();
        loadLobby();
      });
      $("lobby-batch-exit").addEventListener("click", () => {
        state.batchMode = false;
        state.selectedBatch = [];
        syncBatchBar();
        loadLobby();
      });
      $("lobby-batch-push").addEventListener("click", () => __async(null, null, function* () {
        if (!state.selectedBatch.length) {
          snack("\u8BF7\u5148\u5728\u4E0B\u65B9\u70B9\u9009\u8981\u63A8\u9001\u7684\u8D44\u6E90");
          return;
        }
        if (!state.activeToken) {
          snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868");
          return;
        }
        const r = yield apiJson("/api/v1/push/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemIds: state.selectedBatch, targetTokens: [state.activeToken] })
        });
        if (r.data && r.data.ok) {
          snack(`\u5DF2\u6279\u91CF\u63A8\u9001 ${r.data.pushedCount || state.selectedBatch.length} \u9879\u5230\u5F53\u524D\u624B\u8868`);
          state.batchMode = false;
          state.selectedBatch = [];
          syncBatchBar();
          loadLobby();
        } else {
          snack(r.data && r.data.error ? r.data.error : "\u6279\u91CF\u63A8\u9001\u5931\u8D25");
        }
      }));
      $("up-kind-group").addEventListener("change", (e) => {
        state.upKind = e.target.value || "font";
        state.upFile = null;
        $("up-dz-title").textContent = "\u70B9\u51FB\u6216\u62D6\u62FD\u6587\u4EF6\u5230\u6B64\u533A\u57DF";
        $("up-dz-sub").textContent = "\u652F\u6301\u7EAF\u624B\u5DE5\u6807\u51C6\u6821\u9A8C";
        $("up-dz-preview").classList.add("hidden");
        $("up-dz-icon").classList.remove("hidden");
        if ($("up-inspect-box")) $("up-inspect-box").classList.add("hidden");
        setUpHint();
      });
      setUpHint();
      bindDropzone("up-dropzone", "up-file-raw", handleSelectedUploadFile);
      $("up-submit-btn").addEventListener("click", submitUpload);
      if (window.ToviDiyEditor) {
        state.diyStudio = window.ToviDiyEditor.create({
          onNotify: snack,
          onSubmit: submitDiyLayoutPayload
        });
        state.diyStudio.initDOM();
      }
      if (window.ToviStudioModules) {
        state.studio = window.ToviStudioModules.create({
          apiJson: (url, o) => __async(null, null, function* () {
            const opts = Object.assign({}, o || {});
            if (typeof opts.body === "string") {
              opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
            }
            const r = yield apiJson(url, opts);
            return r.data || { ok: false, error: "\u8BF7\u6C42\u5931\u8D25" };
          }),
          notify: snack,
          getWatches: () => state.watches,
          getActiveToken: () => state.activeToken,
          getDialEditor: () => state.diyStudio,
          onPublished: (item) => __async(null, null, function* () {
            yield loadMeta();
            if (item && item.id) openItemDetail(item.id);
          })
        });
        state.studio.initDOM();
      }
      if ($("diy-code-reset-conf-btn")) {
        $("diy-code-reset-conf-btn").addEventListener("click", () => {
          if (state.diyStudio && state.diyStudio.state) {
            state.diyStudio.state.rawDialConf = "";
            state.diyStudio.renderAll();
            snack("\u5DF2\u6E05\u7A7A\u81EA\u5B9A\u4E49 DialConf");
          }
        });
      }
      if ($("watches-reinstall-favs-btn")) {
        $("watches-reinstall-favs-btn").addEventListener("click", () => __async(null, null, function* () {
          const btn = $("watches-reinstall-favs-btn");
          if (!state.activeToken) return snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868");
          if (!state.favorites.length) return snack("\u6536\u85CF\u5939\u6682\u65E0\u4F5C\u54C1");
          if (btn.loading) return;
          btn.loading = true;
          try {
            const r = yield apiJson("/api/v1/push/batch", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ itemIds: state.favorites.slice(0, 30), targetTokens: [state.activeToken] })
            });
            if (r.data && r.data.ok) {
              snack(`\u5DF2\u5C06\u6536\u85CF\u5939 ${r.data.pushedCount || state.favorites.length} \u9879\u4F5C\u54C1\u63A8\u9001\u81F3\u5F53\u524D\u624B\u8868\uFF01`);
              renderWatchesView();
            } else {
              snack(r.data && r.data.error || "\u63A8\u9001\u6536\u85CF\u5939\u5931\u8D25");
            }
          } finally {
            btn.loading = false;
          }
        }));
      }
      if ($("watch-diag-refresh-btn")) {
        $("watch-diag-refresh-btn").addEventListener("click", () => {
          if (state.activeToken) loadWatchDiagPanel(state.activeToken);
        });
      }
      if ($("watch-diag-copy-btn")) {
        $("watch-diag-copy-btn").addEventListener("click", () => __async(null, null, function* () {
          const txt = JSON.stringify(state._lastDiagDump || {}, null, 2);
          try {
            yield navigator.clipboard.writeText(txt);
            snack("\u5DF2\u590D\u5236\u81EA\u68C0\u8BCA\u65AD\u6458\u8981");
          } catch (e) {
            snack("\u590D\u5236\u5931\u8D25");
          }
        }));
      }
      $("inbox-refresh-btn").addEventListener("click", renderWatchesView);
      $("mine-refresh-btn").addEventListener("click", renderWatchesView);
      if ($("history-refresh-btn")) $("history-refresh-btn").addEventListener("click", renderWatchesView);
      $("copy-rpk-url-btn").addEventListener("click", () => __async(null, null, function* () {
        const url = location.origin + "/rpk/latest.rpk";
        try {
          yield navigator.clipboard.writeText(url);
          snack("\u5DF2\u590D\u5236\u4E0B\u8F7D\u5730\u5740\uFF1A" + url);
        } catch (e) {
          snack(url);
        }
      }));
      if ($("top-guide-btn")) $("top-guide-btn").addEventListener("click", openCompatGuideDialog);
      if ($("up-guide-link")) $("up-guide-link").addEventListener("click", openCompatGuideDialog);
      if ($("dlg-compat-close")) $("dlg-compat-close").addEventListener("click", () => {
        $("dlg-compat-guide").open = false;
      });
      if ($("set-go-apply-btn")) $("set-go-apply-btn").addEventListener("click", () => switchView("apply"));
      bindApplyCenterEvents();
      yield loadMeta();
      const qp = new URLSearchParams(location.search);
      const qrTok = normalizeTok(qp.get("bind") || "");
      if (qrTok.length === 8) {
        history.replaceState({}, "", location.pathname);
        yield bindToken(qrTok);
      } else {
        syncShellVisibility();
        if (state.watches.length) {
          yield refreshAllBoundWatches();
          loadLobby();
        }
      }
    });
  }
  function openCompatGuideDialog() {
    return __async(this, null, function* () {
      const dlg = $("dlg-compat-guide");
      const body = $("compat-guide-body");
      if (!dlg || !body) return;
      body.innerHTML = `<div style="padding:18px;text-align:center;color:rgb(var(--mdui-color-on-surface-variant));">\u6B63\u5728\u52A0\u8F7D\u5B9E\u673A\u517C\u5BB9\u77E9\u9635...</div>`;
      dlg.open = true;
      try {
        const { data } = yield apiJson("/api/v1/compat-guide");
        if (!data || !data.ok) {
          body.innerHTML = `<div style="padding:16px;">\u6682\u65E0\u6CD5\u8BFB\u53D6\u517C\u5BB9\u6307\u5357\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002</div>`;
          return;
        }
        const cell = (v) => {
          if (v === true) return `<span class="compat-pill-ok">\u652F\u6301</span>`;
          if (v === "safe") return `<span class="compat-pill-ok">\u5B89\u5168</span>`;
          if (v === "warn") return `<span class="compat-pill-warn">\u98CE\u9669\u63D0\u793A</span>`;
          return `<span class="compat-pill-no">\u4E0D\u652F\u6301</span>`;
        };
        const rows = (data.models || []).map((m) => `
        <tr>
          <td><b>${escHtml(m.model)}</b><div style="font-size:11px;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(m.firmware)}</div></td>
          <td>${cell(m.dial)}</td>
          <td>${cell(m.gifDial)}</td>
          <td>${cell(m.icon)}</td>
          <td>${cell(m.font)}</td>
          <td>${cell(m.themeBuiltIn)}</td>
          <td>${cell(m.themeCombo)}</td>
          <td>${cell(m.album)}</td>
        </tr>
      `).join("");
        const notes = (data.models || []).map((m) => `<div><b>${escHtml(m.model)}</b>\uFF1A${escHtml(m.notes)}</div>`).join("");
        const guides = (data.guides || []).map((g) => `<div class="compat-note-card"><div style="font-weight:700;margin-bottom:4px;">${escHtml(g.title)}</div><div>${escHtml(g.body)}</div></div>`).join("");
        body.innerHTML = `
        <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(data.summary || "")}</div>
        <div class="compat-table-wrap">
          <table class="compat-table">
            <thead>
              <tr><th>\u673A\u578B / \u56FA\u4EF6</th><th>\u8868\u76D8</th><th>GIF</th><th>\u56FE\u6807</th><th>\u5B57\u4F53</th><th>\u5185\u7F6E\u4E3B\u9898</th><th>\u6574\u5957</th><th>\u76F8\u518C\u76F4\u88C5</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="compat-note-card" style="display:flex;flex-direction:column;gap:6px;">${notes}</div>
        ${guides}
      `;
      } catch (e) {
        body.innerHTML = `<div style="padding:16px;">\u52A0\u8F7D\u5F02\u5E38\uFF1A${escHtml(e.message || e)}</div>`;
      }
    });
  }
  let selectedApplyBadgeType = "creator_l4";
  const LEGAL_AGREEMENTS = {
    sub_admin: {
      title: "\u300ATovi Play \u540E\u53F0\u7BA1\u7406\u5458\u5B89\u5168\u3001\u4FDD\u5BC6\u4E0E\u6743\u8D23\u5408\u89C4\u534F\u8BAE\u300B",
      checkboxId: "af-a-pledge",
      body: `\u3010\u91CD\u8981\u6CD5\u5F8B\u58F0\u660E\u3011
\u672C\u534F\u8BAE\u7531\u7533\u8BF7\u6210\u4E3A Tovi Play \u540E\u53F0\u5B50\u7BA1\u7406\u5458\u7684\u81EA\u7136\u4EBA\uFF08\u4EE5\u4E0B\u7B80\u79F0\u201C\u7533\u8BF7\u4EBA\u201D\u6216\u201C\u5B50\u7BA1\u7406\u5458\u201D\uFF09\u4E0E Tovi Play \u8FD0\u8425\u56E2\u961F\uFF08\u4EE5\u4E0B\u7B80\u79F0\u201CTovi \u5DE5\u4F5C\u5BA4\u201D\u6216\u201C\u5E73\u53F0\u201D\uFF09\u5171\u540C\u8BA2\u7ACB\u3002\u8BF7\u7533\u8BF7\u4EBA\u5BA1\u614E\u9010\u6761\u9605\u8BFB\u672C\u534F\u8BAE\u5168\u90E8\u6761\u6B3E\uFF1B\u4E00\u7ECF\u52FE\u9009\u540C\u610F\u5E76\u63D0\u4EA4\u7533\u8BF7\uFF0C\u5373\u89C6\u4E3A\u60A8\u5177\u5907\u76F8\u5E94\u7684\u6C11\u4E8B\u884C\u4E3A\u80FD\u529B\uFF08\u672A\u6210\u5E74\u4EBA\u987B\u5728\u6CD5\u5B9A\u76D1\u62A4\u4EBA\u77E5\u60C5\u5E76\u540C\u610F\u4E0B\u9605\u8BFB\u7B7E\u7F72\uFF09\uFF0C\u5E76\u81EA\u613F\u63A5\u53D7\u672C\u534F\u8BAE\u9879\u4E0B\u5168\u90E8\u6CD5\u5F8B\u4E49\u52A1\u4E0E\u5E73\u53F0\u6CBB\u7406\u89C4\u5219\u7EA6\u675F\u3002

\u7B2C\u4E00\u6761 \u6CD5\u5F8B\u4F9D\u636E\u4E0E\u8EAB\u4EFD\u5B9A\u6027
1.1 \u672C\u534F\u8BAE\u4E25\u683C\u4F9D\u636E\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u6C11\u6CD5\u5178\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u7F51\u7EDC\u5B89\u5168\u6CD5\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u6570\u636E\u5B89\u5168\u6CD5\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u4E2A\u4EBA\u4FE1\u606F\u4FDD\u62A4\u6CD5\u300B\u53CA\u300A\u672A\u6210\u5E74\u4EBA\u7F51\u7EDC\u4FDD\u62A4\u6761\u4F8B\u300B\u7B49\u76F8\u5173\u6CD5\u5F8B\u6CD5\u89C4\u5236\u5B9A\u3002
1.2 \u5B50\u7BA1\u7406\u5458\u7CFB\u57FA\u4E8E\u793E\u533A\u5171\u5EFA\u7CBE\u795E\u63A5\u53D7\u5E73\u53F0\u6709\u9650\u6388\u6743\u7684\u5FD7\u613F\u793E\u533A\u6CBB\u7406\u534F\u4F5C\u8005\uFF0C\u4E0E Tovi \u5DE5\u4F5C\u5BA4\u4E4B\u95F4\u4E0D\u6784\u6210\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u52B3\u52A8\u6CD5\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u52B3\u52A8\u5408\u540C\u6CD5\u300B\u9879\u4E0B\u7684\u52B3\u52A8\u5173\u7CFB\u3001\u52B3\u52A1\u6D3E\u9063\u5173\u7CFB\u6216\u5408\u4F19\u5173\u7CFB\u3002\u5E73\u53F0\u6709\u6743\u4F9D\u636E\u793E\u533A\u5B89\u5168\u9700\u8981\u968F\u65F6\u8C03\u6574\u3001\u6682\u505C\u6216\u6C38\u4E45\u540A\u9500\u8BE5\u6388\u6743\u3002

\u7B2C\u4E8C\u6761 \u5206\u7EA7\u6743\u9650\u8FB9\u754C\u4E0E\u4E25\u7981\u8D8A\u6743/\u63D0\u6743/\u9003\u9038
2.1 \u5B50\u7BA1\u7406\u5458\u4EC5\u4EAB\u6709\u5E73\u53F0\u660E\u786E\u6388\u4E88\u7684\u5E38\u89C4\u5185\u5BB9\u6CBB\u7406\u6743\u9650\uFF08\u5305\u62EC\uFF1A\u5BA1\u6279\u5F00\u53D1\u8005\u8BA4\u8BC1\u6807\u7B7E\u7533\u8BF7\u3001\u6309\u89C4\u8303\u4E0B\u67B6\u8FDD\u89C4\u4F5C\u54C1\u3001\u5BA1\u6838\u8FDD\u89C4\u8BC4\u8BBA\u3001\u6267\u884C\u5408\u89C4\u7528\u6237\u7981\u8A00\u3001\u4F7F\u7528\u672C\u7BA1\u7406\u5458\u4E13\u5C5E\u7F72\u540D\u8D26\u53F7\u53D1\u5E03\u8FC7\u68C0\u4F5C\u54C1\u7B49\uFF09\u3002
2.2 \u5B50\u7BA1\u7406\u5458\u4E25\u7981\u4EE5\u4EFB\u4F55\u6280\u672F\u6216\u975E\u6280\u672F\u624B\u6BB5\u5C1D\u8BD5\u8D8A\u6743\u8BBF\u95EE\u8D85\u7EA7\u7BA1\u7406\u5458\u6216\u670D\u52A1\u5668\u547D\u4EE4\u884C\u6700\u9AD8\u7BA1\u7406\u5458\u4E13\u5C5E\u529F\u80FD\uFF08\u5305\u62EC\u4F46\u4E0D\u9650\u4E8E\uFF1A\u5BA1\u6279\u540E\u53F0\u7BA1\u7406\u5458\u7533\u8BF7\u3001\u6279\u91CF\u4E0B\u8F7D\u5168\u7AD9\u8D44\u6E90\u3001\u8BBF\u95EE\u670D\u52A1\u5668\u63A7\u5236\u53F0\u3001\u7BE1\u6539\u6216\u64A4\u9500\u5BA1\u8BA1\u65E5\u5FD7\u3001\u7BE1\u6539\u201CTovi\u5DE5\u4F5C\u5BA4\u201D\u5B98\u65B9\u4E3B\u4F53\u8D44\u6599\u6216\u5192\u5145\u5B98\u65B9\u5DE5\u4F5C\u5BA4\u7F72\u540D\uFF09\u3002
2.3 \u4E25\u7981\u5BF9\u540E\u53F0\u63A5\u53E3\u5B9E\u65BD\u672A\u6388\u6743\u63A2\u6D4B\u3001\u91CD\u653E\u653B\u51FB\u3001\u53C2\u6570\u6CE8\u5165\u3001\u8D8A\u6743\u63D0\u6743\u3001\u6743\u9650\u9003\u9038\u6216\u6EE5\u7528\u540E\u53F0\u8F85\u52A9\u529F\u80FD\u3002

\u7B2C\u4E09\u6761 \u9690\u853D\u5165\u53E3\u3001\u9AD8\u5B89\u5168\u51ED\u636E\u4E0E 24 \u5C0F\u65F6\u5931\u6548\u673A\u5236
3.1 \u5BA1\u6279\u901A\u8FC7\u540E\uFF0C\u5E73\u53F0\u5C06\u5411\u7533\u8BF7\u4EBA QQ \u90AE\u7BB1\u79C1\u5BC6\u53D1\u653E\uFF1A\u4E13\u5C5E\u9690\u853D\u540E\u53F0\u5165\u53E3\u5730\u5740\u300116 \u4F4D\u767B\u5F55 ID \u53CA 32 \u4F4D\u767B\u5F55\u5BC6\u94A5\u3002\u4E0A\u8FF0\u4FE1\u606F\u5747\u5C5E\u4E8E\u5E73\u53F0\u6838\u5FC3\u673A\u5BC6\uFF0C\u4E25\u7981\u5411\u4EFB\u4F55\u7B2C\u4E09\u65B9\u8F6C\u53D1\u3001\u622A\u56FE\u4F20\u64AD\u3001\u516C\u5F00\u5F20\u8D34\u6216\u5171\u4EAB\u5171\u7528\u3002
3.2 \u521D\u59CB 16+32 \u51ED\u636E\u81EA\u5BA1\u6279\u901A\u8FC7\u4E4B\u65F6\u8D77\u4E25\u683C\u4EC5\u5728 24 \u5C0F\u65F6\u5185\u6709\u6548\uFF1B\u903E\u671F\u672A\u9996\u6B21\u767B\u5F55\u7684\uFF0C\u7CFB\u7EDF\u5C06\u81EA\u52A8\u6C38\u4E45\u9500\u6BC1\u51ED\u636E\uFF0C\u7533\u8BF7\u4EBA\u987B\u91CD\u65B0\u63D0\u4EA4\u7533\u8BF7\u3002
3.3 \u9996\u6B21\u767B\u5F55\u540E\uFF0C\u5B50\u7BA1\u7406\u5458\u5E94\u5F53\u7ACB\u5373\u5728\u540E\u53F0\u300C\u5B89\u5168\u8BBE\u7F6E\u300D\u4E2D\u7ED1\u5B9A\u72EC\u7ACB\u4E8E\u5B98\u7F51\u4E2A\u4EBA\u4E2D\u5FC3\u7684\u540E\u53F0\u4E13\u5C5E QQ \u90AE\u7BB1\u4E0E\u540E\u53F0\u4E13\u5C5E 2FA \u52A8\u6001\u53E3\u4EE4\uFF08ToviAdmin\uFF09\u3002\u7CFB\u7EDF\u5C06\u81EA\u52A8\u79C1\u5BC6\u7ED1\u5B9A\u7533\u8BF7\u4EBA\u624B\u8868\uFF0C\u9047\u5F02\u5E38\u7F51\u7EDC\u73AF\u5883\u6216\u654F\u611F\u64CD\u4F5C\u65F6\u987B\u4F7F\u7528\u672C\u4EBA\u8BBE\u5907\u6444\u50CF\u5934\u626B\u63CF\u624B\u8868\u4E8C\u7EF4\u7801\u6838\u9A8C\u8EAB\u4EFD\uFF0C\u4E25\u7981\u5C1D\u8BD5\u4F2A\u9020\u6216\u7ED5\u8FC7\u626B\u7801\u6838\u9A8C\u3002

\u7B2C\u56DB\u6761 \u4E2A\u4EBA\u4FE1\u606F\u3001\u9690\u79C1\u53CA\u672A\u6210\u5E74\u4EBA\u7F51\u7EDC\u4FDD\u62A4\u4FDD\u5BC6\u4E49\u52A1
4.1 \u9274\u4E8E Tovi Play \u9762\u5411\u5927\u91CF\u4F7F\u7528\u513F\u7AE5\u667A\u80FD\u624B\u8868\u7684\u672A\u6210\u5E74\u4EBA\u7528\u6237\uFF0C\u5B50\u7BA1\u7406\u5458\u5728\u5C65\u804C\u671F\u95F4\u987B\u4E25\u683C\u5C65\u884C\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u4E2A\u4EBA\u4FE1\u606F\u4FDD\u62A4\u6CD5\u300B\u4E0E\u300A\u672A\u6210\u5E74\u4EBA\u7F51\u7EDC\u4FDD\u62A4\u6761\u4F8B\u300B\u89C4\u5B9A\u7684\u6700\u9AD8\u7EA7\u522B\u4FDD\u62A4\u4E49\u52A1\u3002
4.2 \u5B50\u7BA1\u7406\u5458\u4E25\u7981\u5229\u7528\u7BA1\u7406\u6743\u9650\u6536\u96C6\u3001\u67E5\u8BE2\u3001\u5BFC\u51FA\u3001\u622A\u5C4F\u7559\u5B58\u3001\u4EA4\u6613\u3001\u6CC4\u9732\u6216\u5411\u4EFB\u4F55\u7B2C\u4E09\u65B9\u62AB\u9732\u7528\u6237\u7684\u624B\u8868\u7ED1\u5B9A\u8BC6\u522B\u7801\u3001QQ \u90AE\u7BB1\u3001IP \u5730\u5740\u3001\u8BBE\u5907\u6807\u8BC6\u3001\u8BC4\u8BBA\u9690\u79C1\u3001\u7533\u8BC9\u8BB0\u5F55\u6216\u672A\u516C\u5F00\u4F5C\u54C1\u6570\u636E\u3002
4.3 \u672C\u4FDD\u5BC6\u4E49\u52A1\u4E0D\u56E0\u7BA1\u7406\u5458\u8EAB\u4EFD\u5230\u671F\u3001\u4E3B\u52A8\u9000\u51FA\u3001\u88AB\u5C01\u7981\u6216\u88AB\u540A\u9500\u800C\u7EC8\u6B62\uFF0C\u5728\u79BB\u4EFB\u540E\u6301\u7EED\u6C38\u4E45\u6709\u6548\u3002

\u7B2C\u4E94\u6761 \u516C\u6B63\u5C65\u804C\u3001\u5F3A\u5236\u7559\u75D5\u4E0E\u8D85\u7BA1\u64A4\u9500\u673A\u5236
5.1 \u4E0B\u67B6\u4EFB\u4F55\u4F5C\u54C1\u3001\u5220\u9664\u8BC4\u8BBA\u6216\u7981\u8A00\u7528\u6237\u5747\u987B\u57FA\u4E8E\u5BA2\u89C2\u4E8B\u5B9E\u4E0E\u793E\u533A\u89C4\u8303\uFF0C\u586B\u5199\u6E05\u6670\u3001\u793C\u8C8C\u4E14\u771F\u5B9E\u7684\u5904\u7406\u7406\u7531\uFF0C\u4E0D\u5F97\u516C\u62A5\u79C1\u4EC7\u3001\u6076\u610F\u6279\u91CF\u4E0B\u67B6\u3001\u504F\u8892\u4EB2\u53CB\u6216\u6EE5\u7528\u804C\u6743\u6253\u538B\u521B\u4F5C\u8005\u3002
5.2 \u5B50\u7BA1\u7406\u5458\u5728\u540E\u53F0\u7684\u4E00\u5207\u767B\u5F55\u3001\u6D4F\u89C8\u654F\u611F\u63A5\u53E3\u3001\u5BA1\u6279\u3001\u4E0B\u67B6\u3001\u7981\u8A00\u53CA\u5B89\u5168\u4E8B\u4EF6\u5747\u5B9E\u65F6\u5199\u5165\u4E0D\u53EF\u7BE1\u6539\u7684 SHA-256 \u54C8\u5E0C\u94FE\u5BA1\u8BA1\u65E5\u5FD7\uFF0C\u8D85\u7EA7\u7BA1\u7406\u5458\u6709\u6743\u5BA1\u67E5\u5168\u90E8\u64CD\u4F5C\u5E76\u5728\u53D1\u73B0\u4E0D\u5F53\u65F6\u4E00\u952E\u64A4\u9500\u56DE\u6EDA\u3002

\u7B2C\u516D\u6761 \u5F02\u5E38\u98CE\u63A7\u5C01\u7981\u3001\u7533\u8BC9\u901A\u9053\u4E0E\u6CD5\u5F8B\u8D23\u4EFB
6.1 \u540E\u53F0\u5185\u7F6E\u53CD\u63D0\u6743\u4E0E\u5F02\u5E38\u884C\u4E3A\u4EA4\u53C9\u9A8C\u8BC1\u5F15\u64CE\u3002\u4E00\u65E6\u68C0\u6D4B\u5230\u8D8A\u6743\u63A2\u6D4B\u3001\u9AD8\u9891\u5F02\u5E38\u4E0B\u67B6\u3001AI \u53CD\u4EE3\u6EE5\u7528\u3001\u4F2A\u9020\u7F72\u540D\u6216\u9003\u9038\u5C1D\u8BD5\uFF0C\u7CFB\u7EDF\u6709\u6743\u4E0D\u7ECF\u4E8B\u5148\u901A\u77E5\u76F4\u63A5\u5C01\u7981\u5B50\u7BA1\u7406\u5458\u8D26\u53F7\uFF08\u5E38\u89C4\u5C01\u7981\u6700\u957F 144 \u5C0F\u65F6\uFF0C\u4E25\u91CD\u63D0\u6743\u6216\u9003\u9038\u884C\u4E3A\u76F4\u63A5\u6C38\u4E45\u5C01\u7981\uFF09\u5E76\u5F3A\u5236\u8E22\u51FA\u5168\u90E8\u5728\u7EBF\u4F1A\u8BDD\u3002
6.2 \u8D85\u7EA7\u7BA1\u7406\u5458\u4EA6\u6709\u6743\u6839\u636E\u5B9E\u9645\u8FDD\u89C4\u60C5\u8282\u76F4\u63A5\u5BF9\u5B50\u7BA1\u7406\u5458\u5904\u4EE5 1~144 \u5C0F\u65F6\u81EA\u5B9A\u4E49\u5C01\u7981\u3001\u6C38\u4E45\u5C01\u7981\u6216\u6C38\u4E45\u540A\u9500\u6743\u9650\u3002\u88AB\u5C01\u7981\u5B50\u7BA1\u7406\u5458\u5982\u8BA4\u4E3A\u5B58\u5728\u8BEF\u5224\uFF0C\u53EF\u901A\u8FC7\u767B\u5F55\u95E8\u6237\u63D0\u4EA4\u4E66\u9762\u7533\u8BC9\uFF0C\u7531\u8D85\u7EA7\u7BA1\u7406\u5458\u4EBA\u5DE5\u590D\u6838\u88C1\u5B9A\u3002
6.3 \u5982\u5B50\u7BA1\u7406\u5458\u5B58\u5728\u6545\u610F\u7A83\u53D6\u6216\u6CC4\u9732\u7528\u6237\u4E2A\u4EBA\u4FE1\u606F\u3001\u6076\u610F\u7834\u574F\u5E73\u53F0\u6570\u636E\u3001\u975E\u6CD5\u4FB5\u5165\u8BA1\u7B97\u673A\u4FE1\u606F\u7CFB\u7EDF\u3001\u9020\u6210\u5E73\u53F0\u6216\u7B2C\u4E09\u65B9\u91CD\u5927\u7ECF\u6D4E\u4E0E\u5546\u8A89\u635F\u5931\u7B49\u8FDD\u6CD5\u72AF\u7F6A\u884C\u4E3A\u7684\uFF0C\u4F9D\u636E\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u6C11\u6CD5\u5178\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u7F51\u7EDC\u5B89\u5168\u6CD5\u300B\u53CA\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u5211\u6CD5\u300B\u7B2C 253 \u6761\u4E4B\u4E00\u3001\u7B2C 285 \u6761\u3001\u7B2C 286 \u6761\u4E4B\u89C4\u5B9A\uFF0C\u5E73\u53F0\u6709\u6743\u56FA\u5B9A\u4E0D\u53EF\u7BE1\u6539\u5BA1\u8BA1\u94FE\u4E0E\u670D\u52A1\u5668\u65E5\u5FD7\u8BC1\u636E\uFF0C\u4F9D\u6CD5\u8FFD\u7A76\u5176\u6C11\u4E8B\u8D54\u507F\u8D23\u4EFB\uFF0C\u5E76\u5411\u516C\u5B89\u673A\u5173\u7F51\u7EDC\u5B89\u5168\u4FDD\u536B\u90E8\u95E8\u62A5\u6848\u5904\u7406\u3002

\u7B2C\u4E03\u6761 \u534F\u8BAE\u751F\u6548\u4E0E\u4E89\u8BAE\u89E3\u51B3
7.1 \u672C\u534F\u8BAE\u81EA\u7533\u8BF7\u4EBA\u52FE\u9009\u201C\u5DF2\u5B8C\u6574\u9605\u8BFB\u5E76\u540C\u610F\u7B7E\u7F72\u201D\u5E76\u63D0\u4EA4\u7533\u8BF7\u8868\u4E4B\u65F6\u751F\u6548\u3002
7.2 \u56E0\u672C\u534F\u8BAE\u5F15\u8D77\u7684\u6216\u4E0E\u672C\u534F\u8BAE\u6709\u5173\u7684\u4EFB\u4F55\u4E89\u8BAE\uFF0C\u53CC\u65B9\u5E94\u9996\u5148\u53CB\u597D\u534F\u5546\u89E3\u51B3\uFF1B\u534F\u5546\u4E0D\u6210\u7684\uFF0C\u9002\u7528\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u6CD5\u5F8B\uFF08\u4E0D\u542B\u51B2\u7A81\u89C4\u8303\uFF09\uFF0C\u5E76\u63D0\u4EA4\u5E73\u53F0\u8FD0\u8425\u65B9\u6240\u5728\u5730\u6709\u7BA1\u8F96\u6743\u7684\u4EBA\u6C11\u6CD5\u9662\u4F9D\u6CD5\u8BC9\u8BBC\u89E3\u51B3\u3002`
    },
    dev_pledge: {
      title: "\u300ATovi Play \u8BA4\u8BC1\u5F00\u53D1\u8005\u5B89\u5168\u89C4\u8303\u4E0E\u539F\u521B\u5408\u89C4\u627F\u8BFA\u4E66\u300B",
      checkboxId: "af-d-pledge",
      body: `\u3010\u5F00\u53D1\u8005\u5408\u89C4\u4E0E\u5B89\u5168\u627F\u8BFA\u3011
\u4F9D\u636E\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u8457\u4F5C\u6743\u6CD5\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u7F51\u7EDC\u5B89\u5168\u6CD5\u300B\u300A\u4E2D\u534E\u4EBA\u6C11\u5171\u548C\u56FD\u6C11\u6CD5\u5178\u300B\u53CA\u300A\u672A\u6210\u5E74\u4EBA\u7F51\u7EDC\u4FDD\u62A4\u6761\u4F8B\u300B\uFF0C\u7533\u8BF7 Tovi Play \u8BA4\u8BC1\u5F00\u53D1\u8005\u6807\u7B7E\u7684\u7533\u8BF7\u4EBA\u90D1\u91CD\u4F5C\u51FA\u5982\u4E0B\u627F\u8BFA\uFF1A

\u4E00\u3001\u539F\u521B\u4E0E\u77E5\u8BC6\u4EA7\u6743\u5408\u89C4
1. \u672C\u4EBA\u63D0\u4EA4\u8BA4\u8BC1\u6240\u5217\u4E3E\u4E4B\u4EE3\u8868\u4F5C\u54C1\u3001\u8868\u76D8\u914D\u7F6E\uFF08DialConf\uFF09\u3001\u5B57\u4F53\u5305\u3001\u56FE\u6807\u96C6\u3001\u58C1\u7EB8\u53CA\u4EE3\u7801\u5DE5\u574A\u4F5C\u54C1\u5747\u7CFB\u672C\u4EBA\u539F\u521B\u6216\u5DF2\u53D6\u5F97\u5408\u6CD5\u6709\u6548\u6388\u6743\uFF0C\u7EDD\u4E0D\u6284\u88AD\u3001\u76D7\u642C\u3001\u6076\u610F\u7BE1\u6539\u4ED6\u4EBA\u6210\u679C\u6216\u4FB5\u72AF\u7B2C\u4E09\u65B9\u6CE8\u518C\u5546\u6807\u3001\u8096\u50CF\u6743\u4E0E\u8457\u4F5C\u6743\u3002
2. \u5982\u56E0\u672C\u4EBA\u4F5C\u54C1\u5F15\u53D1\u4EFB\u4F55\u77E5\u8BC6\u4EA7\u6743\u7EA0\u7EB7\uFF0C\u7531\u672C\u4EBA\u72EC\u7ACB\u627F\u62C5\u5168\u90E8\u6CD5\u5F8B\u4E0E\u8D54\u507F\u8D23\u4EFB\uFF0C\u5E73\u53F0\u6709\u6743\u7ACB\u5373\u4E0B\u67B6\u76F8\u5173\u4F5C\u54C1\u5E76\u64A4\u9500\u8BA4\u8BC1\u6807\u7B7E\u3002

\u4E8C\u3001\u624B\u8868\u56FA\u4EF6\u5B89\u5168\u4E0E\u9632\u5D29\u6E83\u89C4\u8303
1. \u672C\u4EBA\u4E25\u683C\u9075\u5B88\u667A\u80FD\u624B\u8868\u56FA\u4EF6\u5B89\u5168\u89C4\u8303\uFF08\u5305\u62EC\u65E0\u975E\u6CD5\u8DEF\u5F84\u904D\u5386\u3001\u65E0\u6076\u610F\u635F\u574F\u7CFB\u7EDF\u5206\u533A\u6587\u4EF6\u3001\u65E0\u5BFC\u81F4\u624B\u8868\u9ED1\u5C4F/\u6B7B\u5FAA\u73AF\u91CD\u542F\u7684\u672A\u6821\u9A8C\u906E\u7F69\u6216\u5F02\u5E38\u4E8C\u8FDB\u5236\u5305\u4F53\uFF09\u3002
2. \u4E25\u7981\u5229\u7528\u4EE3\u7801\u5DE5\u574A\u3001\u81EA\u5B9A\u4E49\u8868\u76D8\u3001\u5B57\u4F53\u6216\u793E\u533A\u8BC4\u8BBA\u4F20\u64AD\u4EFB\u4F55\u8FDD\u7981\u4FE1\u606F\u3001\u6076\u610F\u811A\u672C\u3001\u8BF1\u5BFC\u672A\u6210\u5E74\u4EBA\u6D88\u8D39\u6216\u5371\u5BB3\u513F\u7AE5\u8EAB\u5FC3\u5065\u5EB7\u7684\u5185\u5BB9\u3002

\u4E09\u3001\u8BA4\u8BC1\u52A8\u6001\u6838\u67E5\u4E0E\u64A4\u9500\u673A\u5236
1. \u5F00\u53D1\u8005\u8BA4\u8BC1\u6807\u7B7E\u5E76\u975E\u7EC8\u8EAB\u5236\uFF1B\u5982\u672C\u4EBA\u540E\u7EED\u5B58\u5728\u4E25\u91CD\u8FDD\u89C4\u4E0A\u4F20\u3001\u5192\u7528\u5B98\u65B9\u540D\u4E49\u725F\u5229\u3001\u591A\u6B21\u89E6\u53D1\u793E\u533A\u5B89\u5168\u7981\u8A00\u6216\u63D0\u4F9B\u865A\u5047\u8BA4\u8BC1\u6750\u6599\u7B49\u60C5\u5F62\uFF0C\u5E73\u53F0\u7BA1\u7406\u5458\u6709\u6743\u6838\u67E5\u540E\u64A4\u9500\u8BA4\u8BC1\u6807\u7B7E\u5E76\u5C06\u5904\u7406\u8BB0\u5F55\u7559\u75D5\u516C\u793A\u3002`
    }
  };
  function openLegalAgreementModal(docKey) {
    const doc = LEGAL_AGREEMENTS[docKey];
    const dlg = $("dlg-legal-doc");
    if (!doc || !dlg) return;
    dlg.headline = doc.title;
    $("dlg-legal-body").textContent = doc.body;
    $("dlg-legal-cancel").onclick = () => {
      dlg.open = false;
    };
    $("dlg-legal-agree").onclick = () => {
      const cb = $(doc.checkboxId);
      if (cb) cb.checked = true;
      dlg.open = false;
      snack("\u5DF2\u786E\u8BA4\u9605\u8BFB\u5E76\u52FE\u9009\u540C\u610F\u8BE5\u6CD5\u5F8B\u534F\u8BAE");
    };
    dlg.open = true;
  }
  function switchApplyBadgeType(btype) {
    selectedApplyBadgeType = btype;
    const titles = {
      creator_l4: ["\u4F18\u8D28\u521B\u4F5C\u8005\u8BA4\u8BC1\u7533\u8BF7\u8868\uFF08\u7D2B\u6807\uFF09", "\u6838\u9A8C\u539F\u521B\u4F5C\u54C1 ID\u3001\u521B\u4F5C\u9886\u57DF\u4E0E\u7D20\u6750\u7248\u6743\u58F0\u660E\uFF0C\u6700\u9AD8\u7B49\u7EA7/\u8D85\u7EA7/\u5B50\u7BA1\u7406\u5458\u5747\u53EF\u5BA1\u6279\u3002"],
      dev_l3: ["\u8BA4\u8BC1\u5F00\u53D1\u8005\u7533\u8BF7\u8868\uFF08\u7EFF\u6807\uFF09", "\u6838\u9A8C\u5FEB\u5E94\u7528/\u4EE3\u7801\u5DE5\u574A/\u56FA\u4EF6\u5DE5\u5177\u6280\u672F\u6808\u4E0E\u771F\u5B9E\u6280\u672F\u8D21\u732E\uFF0C\u9700\u7B7E\u7F72\u5B89\u5168\u5408\u89C4\u627F\u8BFA\u3002"],
      core_l2: ["\u6838\u5FC3\u8BA4\u8BC1\u7533\u8BF7\u8868\uFF08\u84DD\u6807\uFF09", "\u9762\u5411\u6DF1\u5EA6\u8D21\u732E\u8005\uFF0C\u9700\u8BE6\u8FF0\u591A\u673A\u578B\u5B9E\u673A\u6D4B\u8BD5\u3001\u6DF1\u5EA6\u6280\u672F\u9002\u914D\u6216\u5B98\u65B9\u7CBE\u9009\u4F9B\u7A3F\u7B49\u6838\u5FC3\u6210\u679C\u3002"],
      official_l1: ["1 \u7EA7\u300C\u5B98\u65B9\u8BA4\u8BC1\u300D\u6781\u4E25\u7533\u8BF7\u8868\uFF08\u91D1\u6807 \xB7 \u4EC5\u8D85\u7BA1\u5BA1\u6279\uFF09", "\u9762\u5411\u5B98\u65B9\u6838\u5FC3\u56E2\u961F\u3001\u77E5\u540D\u5F00\u6E90\u624B\u8868\u9879\u76EE\u7EF4\u62A4\u8005\u6216\u5408\u4F5C\u7EC4\u7EC7\uFF0C\u987B\u63D0\u4F9B\u4E3B\u4F53\u4FE1\u606F\u3001\u22652 \u5916\u90E8\u80CC\u4E66\u3001\u516C\u5F00\u5F52\u5C5E\u6838\u9A8C\u65B9\u6848\u53CA\u5168\u90E8\u4E09\u9879\u5B89\u5168\u5408\u89C4\u627F\u8BFA\u3002"]
    };
    document.querySelectorAll("#apply-tier-cards .apply-tier-card").forEach((el) => {
      el.classList.toggle("active", el.dataset.badgeType === btype);
    });
    ["creator_l4", "dev_l3", "core_l2", "official_l1"].forEach((k) => {
      const f = $("apply-form-" + k);
      if (f) f.classList.toggle("hidden", k !== btype);
    });
    if ($("apply-dev-form-title")) $("apply-dev-form-title").textContent = (titles[btype] || titles.creator_l4)[0];
    if ($("apply-dev-form-desc")) $("apply-dev-form-desc").textContent = (titles[btype] || titles.creator_l4)[1];
  }
  function loadMyApplications() {
    return __async(this, null, function* () {
      const box = $("apply-mine-list");
      if (!box) return;
      box.innerHTML = `<div class="empty-tip">\u6B63\u5728\u8BFB\u53D6\u7533\u8BF7\u8BB0\u5F55...</div>`;
      try {
        const { data } = yield apiJson("/api/v1/applications/mine");
        const arr = data && data.ok && Array.isArray(data.applications) ? data.applications : [];
        if (!arr.length) {
          box.innerHTML = `<div class="empty-tip">\u60A8\u6682\u672A\u63D0\u4EA4\u8FC7\u5F00\u53D1\u8005\u8BA4\u8BC1\u6216\u5B50\u7BA1\u7406\u5458\u7533\u8BF7</div>`;
          return;
        }
        const stMap = {
          pending: ["\u5F85\u5BA1\u6838", "#B45309", "#FEF3C7"],
          approved: ["\u5DF2\u901A\u8FC7", "#047857", "#D1FAE5"],
          rejected: ["\u5DF2\u9A73\u56DE", "#B91C1C", "#FEE2E2"]
        };
        box.innerHTML = arr.map((a) => {
          const [stLbl, stFg, stBg] = stMap[a.status] || [a.status, "#334155", "#E2E8F0"];
          const kindLbl = a.kind === "sub_admin" ? "\u540E\u53F0\u5B50\u7BA1\u7406\u5458\u62DB\u52DF" : `\u5F00\u53D1\u8005\u8BA4\u8BC1 \xB7 ${a.badgeName || a.badgeType}`;
          return `
          <div class="surface-panel" style="gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div style="font-weight:700;font-size:15px;">${escHtml(kindLbl)}</div>
              <span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;color:${stFg};background:${stBg};">${stLbl}</span>
            </div>
            <div style="font-size:12.5px;color:rgb(var(--mdui-color-on-surface-variant));">
              \u7533\u8BF7\u5355\u53F7\uFF1A${escHtml(a.id)} \xB7 \u63D0\u4EA4\u65F6\u95F4\uFF1A${escHtml(a.createdAtText || "")}
            </div>
            ${a.reviewNote ? `<div style="font-size:13px;padding:8px 12px;border-radius:10px;background:rgb(var(--mdui-color-surface-container));">\u5BA1\u6279\u5907\u6CE8\uFF08${escHtml(a.reviewedByName || "\u7BA1\u7406\u5458")}\uFF09\uFF1A${escHtml(a.reviewNote)}</div>` : ""}
          </div>
        `;
        }).join("");
      } catch (e) {
        box.innerHTML = `<div class="empty-tip">\u52A0\u8F7D\u5931\u8D25\uFF1A${escHtml(e.message || e)}</div>`;
      }
    });
  }
  function bindApplyCenterEvents() {
    const tabs = $("apply-tabs");
    if (tabs) {
      tabs.addEventListener("change", () => {
        const v = tabs.value || "dev";
        ["dev", "admin", "mine"].forEach((k) => {
          const p = $("apply-pane-" + k);
          if (p) p.classList.toggle("hidden", k !== v);
        });
        if (v === "mine") loadMyApplications();
      });
    }
    document.querySelectorAll("#apply-tier-cards .apply-tier-card").forEach((el) => {
      el.addEventListener("click", () => switchApplyBadgeType(el.dataset.badgeType));
    });
    if ($("btn-read-dev-legal")) $("btn-read-dev-legal").addEventListener("click", () => openLegalAgreementModal("dev_pledge"));
    if ($("btn-read-admin-legal")) $("btn-read-admin-legal").addEventListener("click", () => openLegalAgreementModal("sub_admin"));
    if ($("apply-mine-refresh")) $("apply-mine-refresh").addEventListener("click", loadMyApplications);
    if ($("apply-dev-submit-btn")) {
      $("apply-dev-submit-btn").addEventListener("click", () => __async(null, null, function* () {
        const btn = $("apply-dev-submit-btn");
        let payload = { kind: "developer_badge", badgeType: selectedApplyBadgeType };
        if (selectedApplyBadgeType === "creator_l4") {
          payload.workIds = ($("af-c-works").value || "").trim();
          payload.specialty = ($("af-c-spec").value || "").trim();
          payload.originalityStatement = ($("af-c-orig").value || "").trim();
          payload.portfolioHighlight = ($("af-c-hl").value || "").trim();
          payload.contactEmail = ($("af-c-email").value || "").trim();
        } else if (selectedApplyBadgeType === "dev_l3") {
          payload.techStack = ($("af-d-stack").value || "").trim();
          payload.repoOrWorkLinks = ($("af-d-links").value || "").trim();
          payload.technicalContribution = ($("af-d-contrib").value || "").trim();
          payload.contactEmail = ($("af-d-email").value || "").trim();
          payload.securityPledge = !!$("af-d-pledge").checked;
        } else if (selectedApplyBadgeType === "official_l1") {
          payload.orgType = ($("af-o-orgtype").value || "").trim();
          payload.orgName = ($("af-o-orgname").value || "").trim();
          payload.leaderName = ($("af-o-leader").value || "").trim();
          payload.publicProofLinks = ($("af-o-links").value || "").trim();
          payload.representativeWorks = ($("af-o-works").value || "").trim();
          payload.ownershipVerification = ($("af-o-verify").value || "").trim();
          payload.securityResponsePlan = ($("af-o-secplan").value || "").trim();
          payload.detailedStatement = ($("af-o-stmt").value || "").trim();
          payload.contactEmail = ($("af-o-email").value || "").trim();
          payload.pledgeOriginal = Boolean($("af-o-p1") && $("af-o-p1").checked);
          payload.pledgeAudit = Boolean($("af-o-p2") && $("af-o-p2").checked);
          payload.pledgeAccountSecurity = Boolean($("af-o-p3") && $("af-o-p3").checked);
        } else {
          payload.contributionType = ($("af-k-type").value || "").trim();
          payload.evidenceSummary = ($("af-k-evid").value || "").trim();
          payload.referenceOrHistory = ($("af-k-ref").value || "").trim();
          payload.detailedStatement = ($("af-k-stmt").value || "").trim();
          payload.contactEmail = ($("af-k-email").value || "").trim();
        }
        btn.loading = true;
        try {
          const { data } = yield apiJson("/api/v1/applications/submit", { method: "POST", body: JSON.stringify(payload) });
          if (data && data.ok) {
            snack(data.message || "\u8BA4\u8BC1\u7533\u8BF7\u5DF2\u63D0\u4EA4");
            if (tabs) {
              tabs.value = "mine";
              tabs.dispatchEvent(new Event("change"));
            }
          } else {
            snack(data && data.error || "\u63D0\u4EA4\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5FC5\u586B\u9879");
          }
        } finally {
          btn.loading = false;
        }
      }));
    }
    if ($("apply-admin-submit-btn")) {
      $("apply-admin-submit-btn").addEventListener("click", () => __async(null, null, function* () {
        const btn = $("apply-admin-submit-btn");
        const payload = {
          kind: "sub_admin",
          desiredAdminName: ($("af-a-name").value || "").trim(),
          qqEmail: ($("af-a-email").value || "").trim(),
          onlineSchedule: ($("af-a-sched").value || "").trim(),
          experience: ($("af-a-exp").value || "").trim(),
          scenarioAnswer: ($("af-a-scen").value || "").trim(),
          securityPledge: !!$("af-a-pledge").checked
        };
        btn.loading = true;
        try {
          const { data } = yield apiJson("/api/v1/applications/submit", { method: "POST", body: JSON.stringify(payload) });
          if (data && data.ok) {
            snack("\u5B50\u7BA1\u7406\u5458\u7533\u8BF7\u5DF2\u63D0\u4EA4\uFF0C\u5BA1\u6279\u7ED3\u679C\u5C06\u901A\u77E5\u60A8\u7684\u6D88\u606F\u4E2D\u5FC3\u4E0E QQ \u90AE\u7BB1");
            if (tabs) {
              tabs.value = "mine";
              tabs.dispatchEvent(new Event("change"));
            }
          } else {
            snack(data && data.error || "\u63D0\u4EA4\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7533\u8BF7\u8868\u5FC5\u586B\u9879");
          }
        } finally {
          btn.loading = false;
        }
      }));
    }
  }
  window.ToviAppBridge = {
    apiJson,
    snack,
    isAuthenticated,
    getActiveToken: () => state.activeToken,
    getActiveWatch,
    getWatches: () => state.watches || [],
    getCurrentNickname: () => state.profile && state.profile.nickname || getActiveWatch() && getActiveWatch().alias || "",
    renderLevelPill,
    switchView,
    openAuthorPage: openAuthorProfile,
    setSettingsSection,
    createResourceCard,
    openItemDetail,
    loadAuthorSearchPanel
  };
  let _repCtx = { itemId: "", itemType: "theme", itemName: "", selected: /* @__PURE__ */ new Set(), evidenceUrls: [] };
  let _aplEvidenceUrls = [];
  let _repMetaCache = null;
  function ensureReportMeta() {
    return __async(this, null, function* () {
      if (_repMetaCache) return _repMetaCache;
      const r = yield apiJson("/api/v1/reports/meta");
      if (r.data && r.data.ok) _repMetaCache = r.data;
      return _repMetaCache || { themeReasons: [], rpkReasons: [], appealCategories: [] };
    });
  }
  function renderEvidencePreviews(boxEl, urls, onRemove) {
    if (!boxEl) return;
    boxEl.innerHTML = urls.map((u, idx) => `
      <div style="position:relative;width:64px;height:64px;border-radius:8px;overflow:hidden;border:1px solid rgba(var(--mdui-color-outline-variant),0.6);">
        <img src="${escHtml(u)}" style="width:100%;height:100%;object-fit:cover;" />
        <button type="button" data-ev-rm="${idx}" style="position:absolute;top:2px;right:2px;width:18px;height:18px;border:none;border-radius:9px;background:rgba(0,0,0,0.72);color:#fff;font-size:11px;cursor:pointer;line-height:1;">\xD7</button>
      </div>
    `).join("");
    boxEl.querySelectorAll("[data-ev-rm]").forEach((b) => {
      b.onclick = () => onRemove(Number(b.dataset.evRm));
    });
  }
  function openRpkHistoryListDialog(it, isLockedDet, webDlBlocked) {
    const dlg = $("dlg-rpk-history");
    const body = $("dlg-rpk-history-body");
    if (!dlg || !body) return;
    const versions = Array.isArray(it.versions) ? it.versions : [];
    const canEnterDetail = Boolean(it.allowHistoryDownload !== false || it.canDownloadHistory || it.isOwner);
    dlg.setAttribute("headline", `${it.name || "RPK \u5E94\u7528"} \xB7 \u5386\u53F2\u7248\u672C\uFF08${versions.length}\uFF09`);
    body.innerHTML = `
      <div style="font-size:12.5px;padding:8px 12px;border-radius:10px;background:rgb(var(--mdui-color-surface-container));color:rgb(var(--mdui-color-on-surface-variant));line-height:1.5;">
        \u5F53\u524D\u6700\u65B0\u7248\u672C\uFF1A<b>v${escHtml(it.versionName || "1.0.0")} (code ${Number(it.versionCode || 1)})</b>
        ${canEnterDetail ? " \xB7 \u70B9\u51FB\u4E0B\u65B9\u4EFB\u610F\u5386\u53F2\u7248\u672C\u53EF\u67E5\u770B\u72EC\u7ACB\u8BE6\u60C5\u3001\u7248\u672C\u68C0\u6D4B\u4E0E\u4E0B\u8F7D" : " \xB7 <b style='color:#B45309;'>\u4F5C\u8005\u5DF2\u5173\u95ED\u5386\u53F2\u7248\u672C\u4E0B\u8F7D</b>\uFF08\u4EC5\u53EF\u67E5\u770B\u7248\u672C\u6E05\u5355\uFF0C\u70B9\u51FB\u6761\u76EE\u5C06\u63D0\u793A\u4E0D\u53EF\u8FDB\u5165\u8BE6\u60C5\u4E0B\u8F7D\uFF09"}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:56vh;overflow:auto;">
        ${versions.map((v, idx) => `
          <div class="rpk-hist-item-card" data-hv-idx="${idx}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;border-radius:12px;background:rgb(var(--mdui-color-surface-container-low));border:1px solid rgba(128,128,128,.16);cursor:pointer;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <b style="font-size:14px;">v${escHtml(v.versionName || "1.0.0")}</b>
                <span style="font-size:11.5px;padding:1px 7px;border-radius:999px;background:rgba(var(--mdui-color-primary),.12);color:rgb(var(--mdui-color-primary));">code ${Number(v.versionCode || 0)}</span>
                <span style="font-size:11.5px;opacity:.72;">${fmtByteSize(v.sizeBytes)}</span>
                ${!canEnterDetail ? `<span style="font-size:11px;padding:1px 6px;border-radius:999px;background:rgba(217,119,6,.14);color:#B45309;">\u672A\u516C\u5F00\u4E0B\u8F7D</span>` : ""}
              </div>
              <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(v.changelog || "\u5386\u53F2\u8FED\u4EE3\u7248\u672C")}</div>
              <div style="font-size:11px;opacity:.65;margin-top:2px;">\u53D1\u5E03\u65F6\u95F4\uFF1A${escHtml(v.updatedAtText || "\u5386\u53F2\u5B58\u6863")}</div>
            </div>
            <span style="font-size:12px;font-weight:700;color:rgb(var(--mdui-color-primary));flex-shrink:0;">\u8BE6\u60C5 \u2192</span>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelectorAll("[data-hv-idx]").forEach((row) => {
      row.onclick = () => {
        const v = versions[Number(row.dataset.hvIdx)];
        if (!v) return;
        if (!canEnterDetail) {
          if (window.ToviUiModal && window.ToviUiModal.alert) {
            window.ToviUiModal.alert({
              title: "\u4E0D\u53EF\u67E5\u770B\u5386\u53F2\u7248\u672C\u8BE6\u60C5",
              message: "\u4F5C\u8005\u5DF2\u5173\u95ED\u8BE5\u4F5C\u54C1\u7684\u5386\u53F2\u7248\u672C\u4E0B\u8F7D\u6743\u9650\uFF0C\u56E0\u6B64\u65E0\u6CD5\u8FDB\u5165\u4EFB\u610F\u5386\u53F2\u7248\u672C\u8BE6\u60C5\u4EE5\u83B7\u53D6\u4E0B\u8F7D\u3002"
            });
          } else {
            snack("\u4F5C\u8005\u5DF2\u5173\u95ED\u5386\u53F2\u7248\u672C\u4E0B\u8F7D\uFF0C\u65E0\u6CD5\u8FDB\u5165\u5386\u53F2\u7248\u672C\u8BE6\u60C5\u4EE5\u83B7\u53D6\u4E0B\u8F7D");
          }
          return;
        }
        openRpkHistVersionDetailDialog(it, v, isLockedDet, webDlBlocked);
      };
    });
    if ($("dlg-rpk-history-close")) $("dlg-rpk-history-close").onclick = () => {
      dlg.open = false;
    };
    dlg.open = true;
  }
  function openRpkHistVersionDetailDialog(it, v, isLockedDet, webDlBlocked) {
    const dlg = $("dlg-rpk-hist-detail");
    const body = $("dlg-rpk-hist-detail-body");
    if (!dlg || !body) return;
    const latestCode = Number(it.versionCode || 0);
    const vCode = Number(v.versionCode || 0);
    const delta = Math.max(0, latestCode - vCode);
    const verCheckText = delta > 0 ? `\u68C0\u6D4B\u5230\u6B64\u7248\u672C\u4E3A\u65E7\u7248\uFF08\u6BD4\u5F53\u524D\u6700\u65B0 v${escHtml(it.versionName)} \u4F4E ${delta} \u4E2A\u7248\u672C\u4EE3\u53F7\uFF09\uFF0C\u6700\u4F4E\u5FEB\u5E94\u7528\u5E73\u53F0\u7248\u672C\uFF1A${Number(v.minPlatformVersion || it.minPlatformVersion || 1050)}\u3002` : `\u4E0E\u5F53\u524D\u6700\u65B0\u7248\u672C\u4EE3\u53F7\u4E00\u81F4\uFF08\u6700\u4F4E\u5E73\u53F0\u7248\u672C\uFF1A${Number(v.minPlatformVersion || it.minPlatformVersion || 1050)}\uFF09\u3002`;
    const hvUrl = v.rpkUrl || v.rpkFallbackUrl || "";
    const hvFb = v.rpkFallbackUrl && v.rpkFallbackUrl !== hvUrl ? v.rpkFallbackUrl : "";
    const cPriceDet = Math.max(0, Number(it.creditPrice || 0));
    dlg.setAttribute("headline", `${it.name || "RPK"} \xB7 v${v.versionName || "1.0.0"}`);
    body.innerHTML = `
      <div style="display:flex;gap:12px;align-items:center;">
        <img src="${escHtml(it.iconUrl || "/assets/logo_128.png")}" style="width:52px;height:52px;border-radius:13px;object-fit:cover;flex-shrink:0;" alt="" />
        <div style="min-width:0;">
          <div style="font-size:16px;font-weight:800;">${escHtml(it.name || it.id)} <span style="font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(var(--mdui-color-primary),.12);color:rgb(var(--mdui-color-primary));">\u5386\u53F2\u7248\u672C v${escHtml(v.versionName || "1.0.0")}</span></div>
          <div style="font-size:12px;color:rgb(var(--mdui-color-on-surface-variant));margin-top:3px;">\u5305\u540D\uFF1A${escHtml(it.packageName || "-")} \xB7 code ${vCode} \xB7 ${fmtByteSize(v.sizeBytes)} \xB7 ${Number(v.fileCount || 0)} \u4E2A\u6587\u4EF6</div>
          <div style="font-size:11.5px;opacity:.7;margin-top:2px;">\u5F52\u6863\u65F6\u95F4\uFF1A${escHtml(v.updatedAtText || "\u5386\u53F2\u5B58\u6863")}</div>
        </div>
      </div>
      <div style="padding:10px 12px;border-radius:12px;background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.22);font-size:12.5px;line-height:1.55;">
        <b>\u7248\u672C\u68C0\u6D4B\uFF1A</b>${verCheckText}
      </div>
      <div class="tp-sec-block" style="margin:0;">
        <div class="tp-sec-title">\u4F5C\u54C1\u4ECB\u7ECD</div>
        <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(v.desc || it.desc || "\u624B\u8868\u5FEB\u5E94\u7528\u5386\u53F2\u7248\u672C")}</div>
      </div>
      <div class="tp-sec-block" style="margin:0;">
        <div class="tp-sec-title">\u6B64\u7248\u672C\u66F4\u65B0\u65E5\u5FD7</div>
        <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;color:rgb(var(--mdui-color-on-surface-variant));">${escHtml(v.changelog || "\u65E0\u66F4\u65B0\u8BF4\u660E")}</div>
      </div>
      ${v.sha256 ? `<div style="font-size:11.5px;color:rgb(var(--mdui-color-on-surface-variant));word-break:break-all;"><b>SHA-256\uFF1A</b><code>${escHtml(v.sha256)}</code></div>` : ""}
      <div class="tp-sec-block" style="margin:0;">
        <div class="tp-sec-title">\u6B64\u7248\u672C\u58F0\u660E\u6743\u9650</div>
        <div class="tp-perm-wrap">${(v.permissions || []).map((p) => `<span class="tp-perm-pill">${escHtml(p)}</span>`).join("") || `<span style="font-size:12px;opacity:.7;">\u65E0\u7279\u6B8A\u654F\u611F\u6743\u9650\u58F0\u660E</span>`}</div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:4px;">
        ${webDlBlocked ? `<div class="det-nodl-badge" style="width:100%;">\u4F5C\u8005\u5DF2\u5F00\u542F\u539F\u5305\u4FDD\u62A4\uFF1A\u5B98\u7F51\u4E0D\u63D0\u4F9B\u516C\u5F00\u4E0B\u8F7D\u94FE\u63A5\uFF0C\u8BF7\u5728\u624B\u8868\u7AEF\u8FDB\u5165\u5386\u53F2\u7248\u672C\u5B89\u88C5</div>` : isLockedDet ? `<mdui-button id="det-hv-unlock-btn" variant="filled">\u6D88\u8017 ${cPriceDet} Credit \u89E3\u9501\u4E3B\u4F5C\u54C1\u540E\u4E0B\u8F7D</mdui-button>` : hvUrl ? `<mdui-button variant="filled" href="${escHtml(hvUrl)}" target="_blank"><span slot="icon" class="tovi-ic" data-icon="download"></span>\u4E0B\u8F7D v${escHtml(v.versionName)} (.rpk)</mdui-button>${hvFb ? `<mdui-button variant="outlined" size="small" href="${escHtml(hvFb)}" target="_blank">\u5907\u7528\u76F4\u94FE</mdui-button>` : ""}` : `<span style="font-size:12.5px;opacity:.7;">\u8BE5\u5386\u53F2\u7248\u672C\u6682\u65E0\u53EF\u7528\u4E0B\u8F7D\u94FE\u63A5</span>`}
      </div>
    `;
    mountIcons(body);
    const unlockBtn = $("det-hv-unlock-btn");
    if (unlockBtn) {
      unlockBtn.onclick = () => {
        if (window.ToviCreditLegal && window.ToviCreditLegal.confirmAndPurchase) {
          window.ToviCreditLegal.confirmAndPurchase(it, () => {
            dlg.open = false;
            if ($("dlg-rpk-history")) $("dlg-rpk-history").open = false;
            openItemDetail(it.id);
          });
        }
      };
    }
    if ($("dlg-rpk-hist-detail-back")) $("dlg-rpk-hist-detail-back").onclick = () => {
      dlg.open = false;
    };
    if ($("dlg-rpk-hist-detail-close")) $("dlg-rpk-hist-detail-close").onclick = () => {
      dlg.open = false;
      if ($("dlg-rpk-history")) $("dlg-rpk-history").open = false;
    };
    dlg.open = true;
  }
  function uploadEvidenceFiles(fileList, targetArr, previewBox) {
    return __async(this, null, function* () {
      for (const f of Array.from(fileList || [])) {
        if (targetArr.length >= 4) {
          snack("\u6700\u591A\u4E0A\u4F20 4 \u5F20\u8BC1\u636E\u622A\u56FE");
          break;
        }
        const fd = new FormData();
        fd.append("file", f);
        const r = yield apiJson("/api/v1/reports/evidence", { method: "POST", body: fd });
        if (r.data && r.data.ok && r.data.url) {
          targetArr.push(r.data.url);
        } else {
          snack(r.data && r.data.error || "\u622A\u56FE\u4E0A\u4F20\u5931\u8D25");
        }
      }
      const onDelEvidence = (i) => {
        targetArr.splice(i, 1);
        renderEvidencePreviews(previewBox, targetArr, onDelEvidence);
      };
      renderEvidencePreviews(previewBox, targetArr, onDelEvidence);
    });
  }
  function openReportDialog(it, itemType) {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868\u8D26\u53F7\u540E\u518D\u4E3E\u62A5");
        return;
      }
      const dlg = $("dlg-report");
      if (!dlg) return;
      const itype = itemType === "rpk" ? "rpk" : "theme";
      _repCtx = { itemId: it.id, itemType: itype, itemName: it.name || it.id, selected: /* @__PURE__ */ new Set(), evidenceUrls: [] };
      if ($("rep-target-banner")) $("rep-target-banner").textContent = `\u4E3E\u62A5\u76EE\u6807\uFF08${itype === "rpk" ? "RPK \u5FEB\u5E94\u7528" : "\u4E3B\u9898\u4F5C\u54C1"}\uFF09\uFF1A${_repCtx.itemName}\uFF08${it.id}\uFF09`;
      if ($("rep-custom")) $("rep-custom").value = "";
      if ($("rep-detail")) $("rep-detail").value = "";
      renderEvidencePreviews($("rep-ev-preview"), _repCtx.evidenceUrls, () => {
      });
      const meta = yield ensureReportMeta();
      const list = itype === "rpk" ? meta.rpkReasons || [] : meta.themeReasons || [];
      const box = $("rep-reasons-box");
      if (box) {
        box.innerHTML = list.map((r) => `<mdui-chip selectable data-rep-rid="${escHtml(r.id)}" title="${escHtml(r.desc || "")}">${escHtml(r.label)}</mdui-chip>`).join("");
        box.querySelectorAll("[data-rep-rid]").forEach((ch) => {
          ch.addEventListener("click", () => {
            const id = ch.dataset.repRid;
            setTimeout(() => {
              if (ch.selected) _repCtx.selected.add(id);
              else _repCtx.selected.delete(id);
            }, 0);
          });
        });
      }
      dlg.style.zIndex = "2600";
      dlg.open = true;
    });
  }
  function openWorkAppealDialog(prefillItemId, prefillReportId) {
    return __async(this, null, function* () {
      if (!state.activeToken) {
        snack("\u8BF7\u5148\u7ED1\u5B9A\u624B\u8868\u8D26\u53F7\u540E\u518D\u53D1\u8D77\u7533\u8BC9");
        return;
      }
      const dlg = $("dlg-work-appeal");
      if (!dlg) return;
      _aplEvidenceUrls = [];
      renderEvidencePreviews($("apl-ev-preview"), _aplEvidenceUrls, () => {
      });
      if ($("apl-work-manual")) $("apl-work-manual").value = prefillItemId || "";
      if ($("apl-rebuttal")) $("apl-rebuttal").value = "";
      if ($("apl-evid-sum")) $("apl-evid-sum").value = "";
      if ($("apl-fix-stmt")) $("apl-fix-stmt").value = "";
      if ($("apl-qq")) $("apl-qq").value = "";
      if ($("apl-pledge")) $("apl-pledge").checked = false;
      dlg.dataset.reportId = prefillReportId || "";
      const sel = $("apl-work-sel");
      if (sel) {
        sel.innerHTML = "";
        const r = yield apiJson("/api/v1/work-appeals/mine");
        const qList = r.data && r.data.quarantinedWorks || [];
        const uList = r.data && r.data.upheldReports || [];
        const myList = r.data && r.data.myWorks || [];
        const seen = /* @__PURE__ */ new Set();
        const opts = [];
        uList.forEach((x) => {
          if (!seen.has(x.itemId)) {
            seen.add(x.itemId);
            opts.push({ id: x.itemId, repId: x.id, label: `[\u4E3E\u62A5\u4E0B\u67B6] ${x.itemName} (${x.itemId})` });
          }
        });
        qList.forEach((x) => {
          if (!seen.has(x.itemId)) {
            seen.add(x.itemId);
            opts.push({ id: x.itemId, repId: "", label: `[\u9694\u79BB\u533A] ${x.itemName} (${x.itemId})` });
          }
        });
        myList.forEach((x) => {
          if (!seen.has(x.itemId)) {
            seen.add(x.itemId);
            opts.push({ id: x.itemId, repId: "", label: `[${x.statusLabel || "\u6211\u7684\u4F5C\u54C1"}] ${x.itemName} (${x.itemId})` });
          }
        });
        if (opts.length) {
          sel.innerHTML = opts.map((o) => `<mdui-menu-item value="${escHtml(o.id)}" data-rep-id="${escHtml(o.repId)}">${escHtml(o.label)}</mdui-menu-item>`).join("");
          sel.value = prefillItemId || opts[0].id;
        } else {
          sel.innerHTML = `<mdui-menu-item value="">\u6682\u65E0\u53EF\u9009\u4F5C\u54C1\uFF08\u53EF\u5728\u4E0B\u65B9\u586B\u5199\u4F5C\u54C1 ID\uFF09</mdui-menu-item>`;
          sel.value = "";
        }
      }
      dlg.style.zIndex = "2600";
      dlg.open = true;
    });
  }
  function bindReportAndAppealDialogs() {
    if ($("dlg-rep-cancel")) $("dlg-rep-cancel").onclick = () => {
      $("dlg-report").open = false;
    };
    if ($("rep-ev-add-btn") && $("rep-ev-file")) {
      $("rep-ev-add-btn").onclick = () => $("rep-ev-file").click();
      $("rep-ev-file").onchange = (e) => __async(null, null, function* () {
        yield uploadEvidenceFiles(e.target.files, _repCtx.evidenceUrls, $("rep-ev-preview"));
        e.target.value = "";
      });
    }
    if ($("dlg-rep-submit")) {
      $("dlg-rep-submit").onclick = () => __async(null, null, function* () {
        const btn = $("dlg-rep-submit");
        btn.loading = true;
        try {
          const r = yield apiJson("/api/v1/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itemId: _repCtx.itemId,
              reasons: Array.from(_repCtx.selected),
              customReason: ($("rep-custom").value || "").trim(),
              detail: ($("rep-detail").value || "").trim(),
              evidenceUrls: _repCtx.evidenceUrls,
              source: "web"
            })
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || "\u4E3E\u62A5\u5DF2\u63D0\u4EA4\uFF0C\u7B49\u5F85 AI \u9884\u5BA1\u4E0E\u4EBA\u5DE5\u5224\u51B3");
            $("dlg-report").open = false;
          } else {
            snack(r.data && r.data.error || "\u4E3E\u62A5\u63D0\u4EA4\u5931\u8D25");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
    if ($("dlg-apl-cancel")) $("dlg-apl-cancel").onclick = () => {
      $("dlg-work-appeal").open = false;
    };
    if ($("apl-ev-add-btn") && $("apl-ev-file")) {
      $("apl-ev-add-btn").onclick = () => $("apl-ev-file").click();
      $("apl-ev-file").onchange = (e) => __async(null, null, function* () {
        yield uploadEvidenceFiles(e.target.files, _aplEvidenceUrls, $("apl-ev-preview"));
        e.target.value = "";
      });
    }
    if ($("dlg-apl-submit")) {
      $("dlg-apl-submit").onclick = () => __async(null, null, function* () {
        const btn = $("dlg-apl-submit");
        const iid = ($("apl-work-manual").value || "").trim() || ($("apl-work-sel").value || "").trim();
        let repId = $("dlg-work-appeal").dataset.reportId || "";
        if (!repId && $("apl-work-sel")) {
          const selItem = $("apl-work-sel").querySelector(`mdui-menu-item[value="${CSS.escape ? CSS.escape(iid) : iid}"]`);
          if (selItem && selItem.dataset && selItem.dataset.repId) repId = selItem.dataset.repId;
        }
        btn.loading = true;
        try {
          const r = yield apiJson("/api/v1/work-appeals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itemId: iid,
              reportId: repId,
              category: $("apl-cat-sel").value || "original_proof",
              rebuttal: ($("apl-rebuttal").value || "").trim(),
              evidenceSummary: ($("apl-evid-sum").value || "").trim(),
              fixStatement: ($("apl-fix-stmt").value || "").trim(),
              contactQq: ($("apl-qq").value || "").trim(),
              pledgeConfirmed: Boolean($("apl-pledge") && $("apl-pledge").checked),
              evidenceUrls: _aplEvidenceUrls,
              source: "web"
            })
          });
          if (r.data && r.data.ok) {
            snack(r.data.message || "\u6B63\u5F0F\u7533\u8BC9\u5DF2\u63D0\u4EA4\uFF0C\u7B49\u5F85\u7BA1\u7406\u5458\u590D\u6838");
            $("dlg-work-appeal").open = false;
          } else {
            snack(r.data && r.data.error || "\u7533\u8BC9\u63D0\u4EA4\u5931\u8D25");
          }
        } finally {
          btn.loading = false;
        }
      });
    }
  }
  function syncTopbarHeight() {
    const tb = document.getElementById("tovi-topbar");
    if (!tb) return;
    const h = Math.ceil(tb.getBoundingClientRect().height || 64);
    if (h >= 48) document.documentElement.style.setProperty("--tovi-topbar-h", h + "px");
  }
  function bootMainApp() {
    if (window.__TOVI_APP_BOOTED__) return;
    window.__TOVI_APP_BOOTED__ = true;
    syncTopbarHeight();
    window.addEventListener("resize", syncTopbarHeight, { passive: true });
    const tb = document.getElementById("tovi-topbar");
    if (tb && typeof ResizeObserver === "function") {
      try {
        new ResizeObserver(syncTopbarHeight).observe(tb);
      } catch (_) {
      }
    }
    init();
    upLinksEditor = createRelatedLinksEditor("up-links-editor", []);
    const openDonateDlg = () => {
      const dlg = $("dlg-donate");
      if (dlg) {
        mountIcons(dlg);
        dlg.open = true;
      }
    };
    if ($("top-donate-btn")) $("top-donate-btn").addEventListener("click", openDonateDlg);
    if ($("tp-about-donate-btn")) $("tp-about-donate-btn").addEventListener("click", openDonateDlg);
    if ($("dlg-donate-close")) $("dlg-donate-close").addEventListener("click", () => {
      const dlg = $("dlg-donate");
      if (dlg) dlg.open = false;
    });
    window.ToviOpenDonate = openDonateDlg;
    window.ToviOpenItemDetail = openItemDetail;
    window.ToviApiJson = apiJson;
    setTimeout(syncTopbarHeight, 250);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMainApp);
  } else {
    bootMainApp();
  }
})();
