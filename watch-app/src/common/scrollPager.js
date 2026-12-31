// Tovi Play Watch Bidirectional Sliding-Window Dynamic Loader (v5.6.0, Pure ES5)
// Modeled directly on official XTC Moments (com.xtc.moment v3.1.00) Large-Page architecture:
// - Uses native <list> scrollbottom / scrolltop + setAutoUpdate(false) + refreshFromStart / refreshFromEnd
// - Adaptive memory caps: image lists 6/18 (5/10 under antiCrash/lowData/high-pressure), text lists 10/30
// - Silently falls back to Classic Pagination on older firmware lacking native anchor APIs or when user selects Classic
var perf = toviRequire("perfGuard");

function supportsNativeAnchor(listDom) {
  if (!listDom) return false;
  return (
    typeof listDom.setAutoUpdate === "function" &&
    typeof listDom.getStartIndex === "function" &&
    typeof listDom.getStartOffset === "function" &&
    typeof listDom.getEndIndex === "function" &&
    typeof listDom.getEndOffset === "function" &&
    typeof listDom.refreshFromStart === "function" &&
    typeof listDom.refreshFromEnd === "function"
  );
}

function getWindowSpec(opts) {
  var o = opts || {};
  if (o.textOnly) {
    return { pageSize: 10, maxItems: 30, largePageCount: 3 };
  }
  var constrained = !!(o.antiCrash || o.lowData || (perf && perf.isConstrained && perf.isConstrained()));
  if (constrained) {
    return { pageSize: 5, maxItems: 10, largePageCount: 2 };
  }
  return { pageSize: 6, maxItems: 18, largePageCount: 3 };
}

function createPager(cfg) {
  var c = cfg || {};
  var textOnly = !!c.textOnly;
  var staticHeadCount = Number(c.staticHeadCount || 0);
  var state = {
    dynamicActive: false,
    userPref: "dynamic", // "dynamic" | "classic"
    topPage: 1,
    bottomPage: 1,
    totalPages: 1,
    totalCount: 0,
    pageSize: textOnly ? 10 : 6,
    maxItems: textOnly ? 30 : 18,
    isTopLoading: false,
    isBottomLoading: false,
    isLastPage: false,
    items: [],
    pageCounts: {},
    reqSeq: 0,
    listDom: null,
    autoUpdateDisabled: false,
    lastTriggerTs: 0
  };

  function bindList(listDom, prefMode, antiCrash, lowData) {
    var prevDom = state.listDom;
    var prevActive = state.dynamicActive;
    state.listDom = listDom || null;
    state.userPref = prefMode === "classic" ? "classic" : "dynamic";
    var spec = getWindowSpec({ textOnly: textOnly, antiCrash: antiCrash, lowData: lowData });
    state.pageSize = spec.pageSize;
    state.maxItems = spec.maxItems;
    var canAnchor = supportsNativeAnchor(state.listDom);
    state.dynamicActive = (state.userPref === "dynamic") && canAnchor;
    if (prevDom && prevDom !== state.listDom && state.autoUpdateDisabled && typeof prevDom.setAutoUpdate === "function") {
      try { prevDom.setAutoUpdate(true); } catch (ePrev) {}
      state.autoUpdateDisabled = false;
    }
    if (state.dynamicActive) {
      if (!state.autoUpdateDisabled) {
        try {
          state.listDom.setAutoUpdate(false);
          state.autoUpdateDisabled = true;
        } catch (e) {
          state.dynamicActive = false;
        }
      }
    } else {
      if (prevActive) {
        // Switching dynamic -> classic: invalidate any in-flight dynamic callbacks immediately
        state.reqSeq += 1;
        state.isTopLoading = false;
        state.isBottomLoading = false;
      }
      if (state.autoUpdateDisabled && state.listDom && typeof state.listDom.setAutoUpdate === "function") {
        try {
          state.listDom.setAutoUpdate(true);
          state.autoUpdateDisabled = false;
        } catch (e2) {}
      }
    }
    return state.dynamicActive;
  }

  function forceRepaint(commitFn) {
    if (commitFn) commitFn(state);
    if (state.dynamicActive && state.listDom && typeof state.listDom.refreshFromStart === "function") {
      try { state.listDom.refreshFromStart(0, 0); } catch (e) {}
    }
  }

  function doAnchoredRefresh(mutateFn, anchor, delta) {
    var dom = state.listDom;
    if (!state.dynamicActive || !dom) {
      if (mutateFn) mutateFn();
      return;
    }
    var idx = 0;
    var off = 0;
    try {
      if (anchor === "end") {
        idx = Number(dom.getEndIndex() || 0);
        off = Number(dom.getEndOffset() || 0);
      } else {
        idx = Number(dom.getStartIndex() || 0);
        off = Number(dom.getStartOffset() || 0);
      }
    } catch (e0) {
      if (mutateFn) mutateFn();
      return;
    }
    if (mutateFn) mutateFn();
    var targetIdx = Math.max(0, idx + Number(delta || 0));
    try {
      if (anchor === "end") dom.refreshFromEnd(targetIdx, off);
      else dom.refreshFromStart(targetIdx, off);
    } catch (e1) {}
  }

  function resetToFirstPage(pageNum) {
    var p = Math.max(1, Number(pageNum || 1));
    state.reqSeq += 1;
    state.topPage = p;
    state.bottomPage = p;
    state.isTopLoading = false;
    state.isBottomLoading = false;
    state.isLastPage = false;
    state.items = [];
    state.pageCounts = {};
    return state.reqSeq;
  }

  function applyInitialPage(seq, pageNum, rows, totalPages, totalCount, commitFn) {
    if (seq !== state.reqSeq) return false;
    var p = Math.max(1, Number(pageNum || 1));
    var list = Array.isArray(rows) ? rows.slice(0) : [];
    state.topPage = p;
    state.bottomPage = p;
    state.totalPages = Math.max(1, Number(totalPages || 1));
    state.totalCount = Math.max(list.length, Number(totalCount || 0));
    state.isTopLoading = false;
    state.isBottomLoading = false;
    state.isLastPage = (p >= state.totalPages) || (list.length < state.pageSize && state.totalPages <= p);
    state.items = list;
    state.pageCounts = {};
    state.pageCounts[p] = list.length;
    if (state.dynamicActive && state.listDom) {
      if (commitFn) commitFn(state);
      try { state.listDom.refreshFromStart(0, 0); } catch (e) {}
      // XTC ACE Lite post-flush safety repaint: guarantees initial list renders even when VM repeat/visibility flushes on next tick!
      setTimeout(function () {
        if (seq === state.reqSeq && state.dynamicActive && state.listDom) {
          try { state.listDom.refreshFromStart(0, 0); } catch (e2) {}
        }
      }, 60);
    } else {
      if (commitFn) commitFn(state);
    }
    return true;
  }

  function loadNext(fetchPageFn, commitFn) {
    if (!state.dynamicActive) return false;
    if (state.isBottomLoading || state.isTopLoading || state.isLastPage) return false;
    var nowTs = Date.now();
    if (nowTs - state.lastTriggerTs < 380) return false;
    if (state.bottomPage >= state.totalPages) {
      state.isLastPage = true;
      doAnchoredRefresh(function () { if (commitFn) commitFn(state); }, "start", 0);
      return false;
    }
    state.lastTriggerTs = nowTs;
    var nextP = state.bottomPage + 1;
    var seq = state.reqSeq;
    doAnchoredRefresh(function () {
      state.isBottomLoading = true;
      if (commitFn) commitFn(state);
    }, "start", 0);

    fetchPageFn(nextP, state.pageSize, function (ok, rows, totalPages, totalCount) {
      if (seq !== state.reqSeq) return;
      if (!ok) {
        doAnchoredRefresh(function () {
          state.isBottomLoading = false;
          if (commitFn) commitFn(state);
        }, "start", 0);
        return;
      }
      var added = Array.isArray(rows) ? rows.slice(0) : [];
      if (totalPages) state.totalPages = Math.max(1, Number(totalPages));
      if (typeof totalCount === "number") state.totalCount = Math.max(0, totalCount);
      var merged = state.items.concat(added);
      var dropDelta = 0;
      if (added.length > 0) {
        state.bottomPage = nextP;
        state.pageCounts[nextP] = added.length;
      }
      while (merged.length > state.maxItems && state.topPage < state.bottomPage) {
        var dropCnt = Number(state.pageCounts[state.topPage] || state.pageSize);
        if (dropCnt <= 0 || dropCnt >= merged.length) break;
        var wasFirst = (state.topPage === 1);
        merged = merged.slice(dropCnt);
        delete state.pageCounts[state.topPage];
        state.topPage += 1;
        dropDelta -= dropCnt;
        if (wasFirst && staticHeadCount > 0) {
          dropDelta -= staticHeadCount;
        }
      }
      state.isLastPage = (state.bottomPage >= state.totalPages) || (added.length === 0);
      doAnchoredRefresh(function () {
        state.isBottomLoading = false;
        state.items = merged;
        if (commitFn) commitFn(state);
      }, "start", dropDelta);
    });
    return true;
  }

  function loadPrev(fetchPageFn, commitFn) {
    if (!state.dynamicActive) return false;
    if (state.topPage <= 1 || state.isTopLoading || state.isBottomLoading) return false;
    var nowTs = Date.now();
    if (nowTs - state.lastTriggerTs < 380) return false;
    state.lastTriggerTs = nowTs;
    var prevP = state.topPage - 1;
    var seq = state.reqSeq;
    doAnchoredRefresh(function () {
      state.isTopLoading = true;
      if (commitFn) commitFn(state);
    }, "end", 1);

    fetchPageFn(prevP, state.pageSize, function (ok, rows, totalPages, totalCount) {
      if (seq !== state.reqSeq) return;
      if (!ok) {
        doAnchoredRefresh(function () {
          state.isTopLoading = false;
          if (commitFn) commitFn(state);
        }, "end", -1);
        return;
      }
      var prepended = Array.isArray(rows) ? rows.slice(0) : [];
      if (totalPages) state.totalPages = Math.max(1, Number(totalPages));
      if (typeof totalCount === "number") state.totalCount = Math.max(0, totalCount);
      var merged = prepended.concat(state.items);
      var delta = -1 + prepended.length;
      if (prepended.length > 0) {
        state.topPage = prevP;
        state.pageCounts[prevP] = prepended.length;
        if (prevP === 1 && staticHeadCount > 0) {
          delta += staticHeadCount;
        }
      }
      while (merged.length > state.maxItems && state.bottomPage > state.topPage) {
        var dropBottom = Number(state.pageCounts[state.bottomPage] || state.pageSize);
        if (dropBottom <= 0 || dropBottom >= merged.length) break;
        merged = merged.slice(0, merged.length - dropBottom);
        delete state.pageCounts[state.bottomPage];
        state.bottomPage -= 1;
      }
      state.isLastPage = (state.bottomPage >= state.totalPages);
      doAnchoredRefresh(function () {
        state.isTopLoading = false;
        state.items = merged;
        if (commitFn) commitFn(state);
      }, "end", delta);
    });
    return true;
  }

  return {
    state: state,
    bindList: bindList,
    forceRepaint: forceRepaint,
    resetToFirstPage: resetToFirstPage,
    applyInitialPage: applyInitialPage,
    loadNext: loadNext,
    loadPrev: loadPrev,
    inFirstWindow: function () { return state.topPage <= 1; }
  };
}

function readListPrefs(cacheMod, cb) {
  cacheMod.getPref("tovi_list_mode", "dynamic", function (lm) {
    cacheMod.getPref("tovi_rpk_anticrash", "1", function (ac) {
      cacheMod.getPref("tovi_low_data", "0", function (ld) {
        var antiCrash = String(ac || "1") !== "0";
        var lowData = String(ld || "0") === "1";
        if (perf && perf.syncFlags) perf.syncFlags(antiCrash, lowData);
        cb({
          mode: String(lm || "dynamic") === "classic" ? "classic" : "dynamic",
          antiCrash: antiCrash,
          lowData: lowData
        });
      });
    });
  });
}

function makeTopLoaderItem() {
  return {
    type: "list-item",
    attr: { type: "dyn_top" },
    repeat: { exp: function () { return this.dynTopRows; }, value: "_dt" },
    classList: ["dynLoadItem"],
    children: [
      {
        type: "image-animator",
        attr: { images: function () { return this.dynTopRows.length > 0 ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
        classList: ["dynAnim"]
      },
      { type: "text", attr: { value: "加载上一批..." }, classList: ["dynTxt"] }
    ]
  };
}

function makeBottomLoaderItem() {
  return {
    type: "list-item",
    attr: { type: "dyn_bot" },
    repeat: { exp: function () { return this.dynBotRows; }, value: "_db" },
    classList: ["dynLoadItem"],
    children: [
      {
        type: "image-animator",
        attr: { images: function () { return this.dynBotRows.length > 0 ? this.loadingImgs : []; }, iteration: "infinite", duration: "720ms" },
        classList: ["dynAnim"]
      },
      { type: "text", attr: { value: "加载更多..." }, classList: ["dynTxt"] }
    ]
  };
}

function makeEndItem() {
  return {
    type: "list-item",
    attr: { type: "dyn_end" },
    repeat: { exp: function () { return this.dynEndRows; }, value: "_de" },
    classList: ["dynEndItem"],
    children: [
      { type: "text", attr: { value: "— 已加载全部 —" }, classList: ["dynEndTxt"] }
    ]
  };
}

function applyLoaderStyles(styleObj) {
  styleObj[".dynLoadItem"] = {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    width: "240px",
    height: "36px"
  };
  styleObj[".dynAnim"] = { width: "22px", height: "22px", marginRight: "6px" };
  styleObj[".dynTxt"] = { fontSize: "12px", color: "#9A9AA2" };
  styleObj[".dynEndItem"] = {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    width: "240px",
    height: "28px",
    marginBottom: "6px"
  };
  styleObj[".dynEndTxt"] = { fontSize: "11px", color: "#6E707A", textAlign: "center" };
  return styleObj;
}

module.exports = {
  supportsNativeAnchor: supportsNativeAnchor,
  getWindowSpec: getWindowSpec,
  readListPrefs: readListPrefs,
  makeTopLoaderItem: makeTopLoaderItem,
  makeBottomLoaderItem: makeBottomLoaderItem,
  makeEndItem: makeEndItem,
  applyLoaderStyles: applyLoaderStyles,
  createPager: createPager
};
