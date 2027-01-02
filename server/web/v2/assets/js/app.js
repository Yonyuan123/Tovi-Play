/* ==========================================================================
   Tovi Play 2.0 — App Orchestrator, Hash Router, QR Deep-Link & Shortcuts
   ========================================================================== */
(function () {
  "use strict";
  const V2 = window.ToviV2;

  function parseHash() {
    const raw = (window.location.hash || "#/discover").replace(/^#\/?/, "");
    const [pathPart, qsPart] = raw.split("?");
    const segs = pathPart.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
    const qs = new URLSearchParams(qsPart || "");
    return { segs, qs, full: "#/" + raw };
  }

  async function dispatchRoute() {
    const stage = document.getElementById("v2-stage");
    if (!stage) return;
    if (V2.closeAllSelects) V2.closeAllSelects();
    if (V2.ui && V2.ui.closeAllSelects) V2.ui.closeAllSelects();
    if (V2.detail && V2.detail.cleanupDetailObserver) V2.detail.cleanupDetailObserver();
    if (V2.console && V2.console.cleanupConsoleTimers) V2.console.cleanupConsoleTimers();
    if (V2.social && V2.social.cleanupLoginResources) V2.social.cleanupLoginResources();

    if (V2.state.suspension) {
      V2.social.renderSuspendedView(V2.state.suspension);
      return;
    }

    const seq = V2.nextRouteSeq();
    const { segs, qs, full } = parseHash();
    V2.state.route = full;
    const head = (segs[0] || "discover").toLowerCase();
    document.body.classList.toggle("v2-on-search", head === "search");
    document.body.classList.toggle("v2-on-login", head === "login");
    const navKey = (head === "home") ? "discover" : (head === "rank" ? "ranks" : (["discover", "apps", "themes", "ranks", "events", "pm", "console", "settings"].includes(head) ? head : ""));
    V2.updateNavHighlight(navKey);
    if (head !== "themes" && V2.store && typeof V2.store.resetBatchState === "function") {
      V2.store.resetBatchState();
    }

    if (head === "login") {
      V2.social.renderLoginPage(stage, qs);
    } else if (head === "discover" || head === "home") {
      await V2.store.renderDiscover(stage, seq);
    } else if (head === "apps") {
      await V2.store.renderApps(stage, qs, seq);
    } else if (head === "themes") {
      await V2.store.renderThemes(stage, seq);
    } else if (head === "ranks" || head === "rank") {
      await V2.store.renderRanks(stage, seq);
    } else if (head === "search") {
      await V2.store.renderSearch(stage, qs, seq);
    } else if (head === "item" && segs.length >= 2) {
      const storeHint = segs.length >= 3 ? segs[1] : (String(segs[1]).startsWith("rpk_") ? "rpk" : "theme");
      const itemId = segs.length >= 3 ? segs[2] : segs[1];
      await V2.detail.renderDetail(stage, storeHint, itemId, seq);
    } else if (head === "console") {
      await V2.console.renderConsole(stage, segs[1] || "works", qs, seq);
    } else if (head === "profile") {
      await V2.social.renderAuthorOrProfile(stage, "", seq);
    } else if (head === "author" && segs[1]) {
      await V2.social.renderAuthorOrProfile(stage, segs[1], seq);
    } else if (head === "pm") {
      await V2.social.renderPmPage(stage, qs, seq);
    } else if (head === "messages" || head === "notices") {
      await V2.social.renderMessages(stage, seq);
    } else if (head === "credits" || head === "checkin") {
      await V2.social.renderCredits(stage, seq);
    } else if (head === "events" || head === "activities") {
      await V2.social.renderEventsCenter(stage, seq);
    } else if (head === "apply") {
      await V2.social.renderApplyCenter(stage, seq);
    } else if (head === "legal") {
      await V2.social.renderLegalCenter(stage, segs[1] || "terms", seq);
    } else if (head === "settings") {
      V2.social.renderSettings(stage);
    } else {
      await V2.store.renderDiscover(stage, seq);
    }

    if (!V2.isRouteActive(seq)) return;
    if (V2.ui) V2.ui.mountAll(stage);
    const savedY = V2.state.scrollMap[full];
    if (typeof savedY === "number" && head !== "item") {
      window.scrollTo(0, savedY);
    } else {
      window.scrollTo(0, 0);
    }
  }

  async function handleQrDeepLink() {
    try {
      const sp = new URLSearchParams(window.location.search || "");
      const qrb = (sp.get("qrb") || "").trim();
      if (!qrb) return;
      const r = await V2.api("/api/v1/watch/bind", {
        method: "POST",
        body: JSON.stringify({ qrTicket: qrb })
      });
      if (r.ok && r.data && r.data.watch) {
        V2.upsertWatch(r.data.watch, r.data.sessionToken);
        V2.toast("二维码绑定手表成功！");
        const cleanUrl = window.location.pathname + (window.location.hash || "#/discover");
        window.history.replaceState({}, "", cleanUrl);
      } else if (r.data && r.data.requireAuth && r.data.challengeId) {
        V2.social.openMfaSheet(r.data);
      }
    } catch (_) {}
  }

  function initGlobalBindings() {
    V2.mountIcons(document);
    V2.initLightboxEvents();

    const srch = document.getElementById("v2-search-trigger");
    if (srch) srch.onclick = () => V2.navigate("#/search");

    const con = document.getElementById("v2-btn-console");
    if (con) con.onclick = () => V2.navigate("#/console");

    const ai = document.getElementById("v2-btn-ai");
    if (ai) ai.onclick = () => V2.social.openAiDrawer();

    const pmBtn = document.getElementById("v2-btn-pm");
    if (pmBtn) pmBtn.onclick = () => V2.navigate("#/pm");

    const bell = document.getElementById("v2-btn-bell");
    if (bell) bell.onclick = () => V2.navigate("#/messages");

    const av = document.getElementById("v2-btn-avatar");
    if (av) av.onclick = () => V2.social.openAvatarDrawer();

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        V2.navigate("#/search");
      } else if (e.key === "Escape") {
        if (V2.ui) V2.ui.closeAllSelects();
        V2.closeTopOverlay();
      }
    });

    if (window.matchMedia) {
      try {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
          if (V2.getThemePrefs().mode === "system") V2.applyTheme("system", V2.getThemePrefs().accent);
        });
      } catch (_) {}
    }

    window.addEventListener("hashchange", dispatchRoute);
  }

  async function boot() {
    try {
      initGlobalBindings();
      V2.loadWatchesLocal();
      window.__TOVI_V2_BOOTED__ = true;
      await handleQrDeepLink();
      await V2.refreshSession();
      if (window.ToviPM && window.ToviPM.syncGlobalUnreadBadge) {
        window.ToviPM.syncGlobalUnreadBadge().catch(() => {});
      }
      await dispatchRoute();
    } catch (e) {
      const fb = document.getElementById("v2-boot-fallback");
      if (fb) fb.classList.add("show");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
