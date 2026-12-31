/* Tovi Play Legacy Browser & Old Chromium WebView Compatibility Layer (ES5 Safe)
 * Targets: Chromium 54+, Android 6+ WebView, QQ/WeChat X5, Safari 12+, older Edge/Firefox
 * Loaded synchronously first in <head> before mdui.global.js
 */
(function (w, d) {
  "use strict";

  // 1. globalThis (Chrome 71)
  if (typeof w.globalThis === "undefined") {
    try { w.globalThis = w; } catch (_) {}
  }

  // 2. Object.fromEntries (Chrome 73) & Object.hasOwn (Chrome 93)
  if (!Object.fromEntries) {
    Object.fromEntries = function (entries) {
      var obj = {};
      if (!entries) return obj;
      if (typeof entries.forEach === "function") {
        entries.forEach(function (pair) {
          if (pair && pair.length >= 1) obj[pair[0]] = pair[1];
        });
      } else {
        for (var i = 0; i < entries.length; i++) {
          var p = entries[i];
          if (p && p.length >= 1) obj[p[0]] = p[1];
        }
      }
      return obj;
    };
  }
  if (!Object.hasOwn) {
    Object.hasOwn = function (obj, prop) {
      return obj != null && Object.prototype.hasOwnProperty.call(obj, prop);
    };
  }

  // 3. String.prototype.replaceAll (Chrome 85) & .at() (Chrome 92)
  if (!String.prototype.replaceAll) {
    String.prototype.replaceAll = function (search, replacement) {
      var str = String(this);
      if (search instanceof RegExp) {
        if (!search.global) throw new TypeError("replaceAll must be called with a global RegExp");
        return str.replace(search, replacement);
      }
      var needle = String(search);
      if (needle === "") {
        var out = "";
        for (var i = 0; i < str.length; i++) {
          out += (typeof replacement === "function" ? replacement("", i, str) : String(replacement)) + str.charAt(i);
        }
        return out + (typeof replacement === "function" ? replacement("", str.length, str) : String(replacement));
      }
      if (typeof replacement === "function") {
        var res = "";
        var pos = 0;
        var idx;
        while ((idx = str.indexOf(needle, pos)) !== -1) {
          res += str.slice(pos, idx) + replacement(needle, idx, str);
          pos = idx + needle.length;
        }
        return res + str.slice(pos);
      }
      return str.split(needle).join(String(replacement));
    };
  }
  if (!String.prototype.at) {
    String.prototype.at = function (n) {
      var s = String(this);
      var i = Math.trunc ? Math.trunc(n) || 0 : (n | 0);
      if (i < 0) i += s.length;
      if (i < 0 || i >= s.length) return undefined;
      return s.charAt(i);
    };
  }

  // 4. Array.prototype.at (Chrome 92), flat & flatMap (Chrome 69)
  if (!Array.prototype.at) {
    Array.prototype.at = function (n) {
      var i = Math.trunc ? Math.trunc(n) || 0 : (n | 0);
      if (i < 0) i += this.length;
      if (i < 0 || i >= this.length) return undefined;
      return this[i];
    };
  }
  if (!Array.prototype.flat) {
    Array.prototype.flat = function (depth) {
      var d0 = depth === undefined ? 1 : Number(depth);
      var res = [];
      (function flatten(arr, dep) {
        for (var i = 0; i < arr.length; i++) {
          if (!(i in arr)) continue;
          var el = arr[i];
          if (Array.isArray(el) && dep > 0) flatten(el, dep - 1);
          else res.push(el);
        }
      })(this, d0);
      return res;
    };
  }
  if (!Array.prototype.flatMap) {
    Array.prototype.flatMap = function (fn, thisArg) {
      return this.map(fn, thisArg).flat(1);
    };
  }

  // 5. Promise.allSettled (Chrome 76) & queueMicrotask (Chrome 71)
  if (typeof Promise !== "undefined" && !Promise.allSettled) {
    Promise.allSettled = function (promises) {
      return Promise.all(
        Array.prototype.map.call(promises, function (p) {
          return Promise.resolve(p).then(
            function (value) { return { status: "fulfilled", value: value }; },
            function (reason) { return { status: "rejected", reason: reason }; }
          );
        })
      );
    };
  }
  if (typeof w.queueMicrotask !== "function") {
    w.queueMicrotask = function (cb) {
      if (typeof Promise !== "undefined") {
        Promise.resolve().then(cb).catch(function (e) { setTimeout(function () { throw e; }, 0); });
      } else {
        setTimeout(cb, 0);
      }
    };
  }

  // 6. structuredClone (Chrome 98)
  if (typeof w.structuredClone !== "function") {
    w.structuredClone = function (val) {
      if (val === null || typeof val !== "object") return val;
      try { return JSON.parse(JSON.stringify(val)); } catch (_) { return val; }
    };
  }

  // 7. Element.prototype.replaceChildren (Chrome 86) & NodeList.forEach (Chrome 51)
  if (typeof Element !== "undefined" && !Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      for (var i = 0; i < arguments.length; i++) {
        var node = arguments[i];
        this.appendChild(typeof node === "string" ? d.createTextNode(node) : node);
      }
    };
  }
  if (typeof NodeList !== "undefined" && NodeList.prototype && !NodeList.prototype.forEach) {
    NodeList.prototype.forEach = Array.prototype.forEach;
  }

  // 8. crypto.randomUUID (Chrome 92)
  try {
    if (w.crypto && typeof w.crypto.randomUUID !== "function") {
      w.crypto.randomUUID = function () {
        var rnd = new Uint8Array(16);
        if (w.crypto.getRandomValues) w.crypto.getRandomValues(rnd);
        else for (var i = 0; i < 16; i++) rnd[i] = Math.floor(Math.random() * 256);
        rnd[6] = (rnd[6] & 0x0f) | 0x40;
        rnd[8] = (rnd[8] & 0x3f) | 0x80;
        var hex = [];
        for (var j = 0; j < 16; j++) hex.push((rnd[j] + 256).toString(16).slice(1));
        return hex.slice(0, 4).join("") + "-" + hex.slice(4, 6).join("") + "-" +
          hex.slice(6, 8).join("") + "-" + hex.slice(8, 10).join("") + "-" + hex.slice(10, 16).join("");
      };
    }
  } catch (_) {}

  // 9. AbortSignal.timeout (Chrome 103)
  try {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout !== "function" && typeof AbortController !== "undefined") {
      AbortSignal.timeout = function (ms) {
        var ac = new AbortController();
        setTimeout(function () { try { ac.abort(); } catch (_) {} }, ms);
        return ac.signal;
      };
    }
  } catch (_) {}

  // 10. Constructable Stylesheets Shim (Chrome 54-72 / Safari <16.4 / old Android WebView)
  // Needed by Lit / MDUI 2 Shadow DOM components so styles render instead of throwing Illegal constructor.
  var supportsConstructable = false;
  try {
    var testSheet = new CSSStyleSheet();
    if (typeof testSheet.replaceSync === "function" && ("adoptedStyleSheets" in d)) {
      testSheet.replaceSync("");
      supportsConstructable = true;
    }
  } catch (_) {
    supportsConstructable = false;
  }
  if (!supportsConstructable) {
    w.__TOVI_SHIM_ADOPTED_CSS__ = true;
    var CompatCSSStyleSheet = function () {
      this._cssText = "";
      this._hosts = [];
    };
    CompatCSSStyleSheet.prototype.replaceSync = function (text) {
      this._cssText = String(text || "");
      for (var i = 0; i < this._hosts.length; i++) {
        var el = this._hosts[i];
        if (el) el.textContent = this._cssText;
      }
    };
    CompatCSSStyleSheet.prototype.replace = function (text) {
      this.replaceSync(text);
      return Promise.resolve(this);
    };
    try { w.CSSStyleSheet = CompatCSSStyleSheet; } catch (_) {}

    var installAdoptedProp = function (proto, isDoc) {
      if (!proto) return;
      try {
        Object.defineProperty(proto, "adoptedStyleSheets", {
          configurable: true,
          get: function () { return this.__toviAdoptedSheets || []; },
          set: function (sheets) {
            var list = Array.isArray(sheets) ? sheets : [];
            this.__toviAdoptedSheets = list;
            var target = isDoc ? (d.head || d.documentElement) : this;
            if (!target) return;
            var old = target.querySelectorAll ? target.querySelectorAll("style[data-tovi-adopted]") : [];
            for (var k = 0; k < old.length; k++) {
              if (old[k].parentNode) old[k].parentNode.removeChild(old[k]);
            }
            for (var i = 0; i < list.length; i++) {
              var sh = list[i];
              if (!sh) continue;
              var st = d.createElement("style");
              st.setAttribute("data-tovi-adopted", "1");
              st.textContent = sh._cssText || "";
              if (sh._hosts) sh._hosts.push(st);
              target.appendChild(st);
            }
          }
        });
      } catch (_) {}
    };
    if (typeof ShadowRoot !== "undefined") installAdoptedProp(ShadowRoot.prototype, false);
    if (typeof Document !== "undefined") installAdoptedProp(Document.prototype, true);
  }

  // 11. Element.prototype.attachInternals safe stub (Chrome 54-76 / old WebViews)
  try {
    if (typeof HTMLElement !== "undefined" && !HTMLElement.prototype.attachInternals) {
      HTMLElement.prototype.attachInternals = function () {
        var noop = function () {};
        return {
          form: null,
          shadowRoot: this.shadowRoot || null,
          states: { add: noop, delete: noop, has: function () { return false; } },
          setFormValue: noop,
          setValidity: noop,
          checkValidity: function () { return true; },
          reportValidity: function () { return true; },
          validity: { valid: true },
          validationMessage: "",
          willValidate: false,
          labels: []
        };
      };
    }
  } catch (_) {}

  // 12. Feature-detect ES2020 syntax (?. and ??) to auto-route spoofed ancient UAs to ?compat=1
  var supportsES2020 = true;
  try {
    /* eslint-disable no-new-func */
    var fn = new Function("var o={a:1}; return (o?.a ?? 0) === 1;");
    supportsES2020 = !!fn();
  } catch (_) {
    supportsES2020 = false;
  }
  w.__TOVI_SUPPORTS_ES2020__ = supportsES2020;

  // If server did not already serve compat bundle and browser lacks ES2020, redirect once to ?compat=1
  if (!supportsES2020 && !w.__TOVI_COMPAT_MODE__) {
    try {
      var alreadyTried = false;
      try { alreadyTried = w.sessionStorage && w.sessionStorage.getItem("__tovi_compat_redir__") === "1"; } catch (_) {}
      if (!alreadyTried && w.location && w.location.search.indexOf("compat=1") === -1) {
        try { if (w.sessionStorage) w.sessionStorage.setItem("__tovi_compat_redir__", "1"); } catch (_) {}
        var sep = w.location.search ? "&" : "?";
        w.location.replace(w.location.pathname + w.location.search + sep + "compat=1" + (w.location.hash || ""));
        return;
      }
    } catch (_) {}
  }

  // 13. Ancient browser / MDUI upgrade failure watchdog:
  // Ensures page stays usable & readable even if Web Components fail to register or CDN stalls.
  function injectFallbackCss() {
    if (d.getElementById("tovi-legacy-fallback-css")) return;
    var st = d.createElement("style");
    st.id = "tovi-legacy-fallback-css";
    st.textContent =
      "mdui-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 16px;border-radius:999px;background:#D84326;color:#fff;font-weight:700;cursor:pointer;border:1px solid transparent;text-decoration:none;font-size:14px;}" +
      "mdui-button[variant='outlined'],mdui-button[variant='text']{background:#fff;color:#D84326;border-color:#e0c5bc;}" +
      "mdui-button[variant='tonal']{background:#FCEAE4;color:#8D2612;}" +
      "mdui-card{display:block;background:#fff;border:1px solid #ece3df;border-radius:16px;padding:14px;}" +
      "mdui-chip{display:inline-flex;align-items:center;padding:5px 12px;border-radius:999px;border:1px solid #e2d5cf;background:#fff;font-size:13px;cursor:pointer;margin:2px;}" +
      "mdui-text-field{display:block;margin:6px 0;}" +
      "mdui-dialog{display:none;position:fixed;top:0;right:0;bottom:0;left:0;background:rgba(0,0,0,.45);z-index:9999;padding:20px;overflow:auto;}" +
      "mdui-dialog[open]{display:block;}" +
      "mdui-layout,mdui-layout-main{display:block;}" +
      "mdui-navigation-rail,mdui-navigation-bar{display:flex;flex-wrap:wrap;gap:6px;padding:8px;}" +
      "mdui-navigation-rail-item,mdui-navigation-bar-item{display:inline-flex;align-items:center;gap:4px;padding:6px 12px;border-radius:999px;cursor:pointer;background:#f7efe9;}";
    (d.head || d.documentElement).appendChild(st);
  }

  function showCompatBanner(msg, showNocdnBtn) {
    if (d.getElementById("tovi-compat-banner")) return;
    if (!d.body) return;
    var bar = d.createElement("div");
    bar.id = "tovi-compat-banner";
    bar.style.cssText =
      "position:fixed;top:0;left:0;right:0;z-index:2147483640;background:#FFF3E0;color:#5D2E0C;" +
      "border-bottom:1px solid #F0C28A;padding:10px 14px;font-size:13px;line-height:1.5;" +
      "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;" +
      "box-shadow:0 4px 16px rgba(0,0,0,.12);font-family:system-ui,-apple-system,sans-serif;";
    var txt = d.createElement("span");
    txt.textContent = msg;
    bar.appendChild(txt);
    var actions = d.createElement("span");
    actions.style.cssText = "display:inline-flex;gap:8px;align-items:center;flex-shrink:0;";
    if (showNocdnBtn && w.location && w.location.search.indexOf("nocdn=1") === -1) {
      var retry = d.createElement("a");
      var sep = w.location.search ? "&" : "?";
      retry.href = w.location.pathname + w.location.search + sep + "nocdn=1&compat=1";
      retry.textContent = "切换兼容直连模式";
      retry.style.cssText = "background:#D84326;color:#fff;padding:5px 12px;border-radius:999px;text-decoration:none;font-weight:700;";
      actions.appendChild(retry);
    }
    var closeBtn = d.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "关闭";
    closeBtn.style.cssText = "background:transparent;border:1px solid #C89B6E;color:#5D2E0C;padding:4px 10px;border-radius:999px;cursor:pointer;";
    closeBtn.onclick = function () { if (bar.parentNode) bar.parentNode.removeChild(bar); };
    actions.appendChild(closeBtn);
    bar.appendChild(actions);
    d.body.insertBefore(bar, d.body.firstChild);
  }

  // Schedule non-intrusive health check 4.5s after page load
  w.addEventListener("load", function () {
    setTimeout(function () {
      var mduiReady = !!(w.customElements && typeof w.customElements.get === "function" && w.customElements.get("mdui-button"));
      var appReady = !!(w.__TOVI_APP_BOOTED__ || w.__TOVI_ADMIN_BOOTED__);
      if (!mduiReady) {
        injectFallbackCss();
        showCompatBanner(
          "检测到当前浏览器内核较旧或组件资源被拦截，已自动启用兼容显示模式；建议升级浏览器或使用 Chrome / Edge / 系统自带浏览器访问。",
          true
        );
      } else if (!appReady) {
        // Attempt automatic same-origin recovery if main script failed silently
        if (typeof w.__TOVI_RECOVER_ORIGIN__ === "function") {
          w.__TOVI_RECOVER_ORIGIN__();
        }
        setTimeout(function () {
          if (!(w.__TOVI_APP_BOOTED__ || w.__TOVI_ADMIN_BOOTED__)) {
            showCompatBanner(
              "部分页面脚本加载超时，点击右侧按钮可一键切换为「兼容直连模式」正常打开。",
              true
            );
          }
        }, 2500);
      }
    }, 4500);
  });
})(window, document);
