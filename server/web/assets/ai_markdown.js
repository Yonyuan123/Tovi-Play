/* ==========================================================================
   Tovi AI · Full Markdown + Self-Hosted MathJax LaTeX Engine
   - Zero CDN dependency (lazy-loads local /assets/vendor/mathjax/tex-svg.js)
   - Full GFM Markdown: headings, setext, fenced/indented code + copy button,
     GFM tables with alignment, nested lists, custom-SVG task lists (zero native
     checkboxes), nested blockquotes, footnotes, images, inline code, links,
     auto-links, strikethrough, bold/italic, hard line breaks, and special
     tovi://recommend-panel in-site interactive links.
   - Full LaTeX protection: $$...$$, $...$, \[...\], \(...\), \begin{env}...\end{env}
   ========================================================================== */
(function (global) {
  "use strict";

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);
  }

  // Protect LaTeX formulas before Markdown parsing so _, *, \, [] are never mangled
  const MATH_RE = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$|\\begin\{[a-zA-Z*]+\}[\s\S]*?\\end\{[a-zA-Z*]+\}/g;
  const MATH_PH = "\u0000MATH";
  const MATH_PH_END = "\u0000";

  function protectMath(src) {
    const store = [];
    // First shield fenced/inline code from math extraction
    const codeStore = [];
    let text = String(src == null ? "" : src).replace(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g, (m) => {
      codeStore.push(m);
      return "\u0000CODE" + (codeStore.length - 1) + "\u0000";
    });
    text = text.replace(MATH_RE, (m) => {
      // Avoid matching plain currency like "$10 and $20"
      if (m.startsWith("$") && !m.startsWith("$$")) {
        const inner = m.slice(1, -1);
        if (/^\s|\s$/.test(inner)) return m;
      }
      store.push(m);
      return MATH_PH + (store.length - 1) + MATH_PH_END;
    });
    text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeStore[Number(i)] || "");
    return [text, store];
  }

  function restoreMath(html, store) {
    if (!store || !store.length) return html;
    const re = new RegExp(MATH_PH + "(\\d+)" + MATH_PH_END, "g");
    return String(html).replace(re, (_, i) => {
      const raw = store[Number(i)];
      return raw == null ? "" : escapeHtml(raw);
    });
  }

  function collectRefs(text) {
    const refs = {};
    const re = /^ {0,3}\[([^\]]+)\]:\s*(\S+)(?:\s+"([^"]*)")?\s*$/gm;
    let m;
    while ((m = re.exec(text))) {
      refs[m[1].toLowerCase()] = { href: m[2], title: m[3] || "" };
    }
    return refs;
  }

  function safeHref(href) {
    const h = String(href || "").trim();
    if (/^(https?:\/\/|mailto:|#|tovi:\/\/)/i.test(h)) return h;
    return "#";
  }

  function renderLinkTag(labelHtml, href, title) {
    const safe = safeHref(href);
    if (safe.startsWith("tovi://")) {
      const action = safe.slice(7);
      return `<button type="button" class="tai-inline-action-link" data-tovi-link="${escapeHtml(action)}">${labelHtml}<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>`;
    }
    const isExt = /^https?:\/\//i.test(safe);
    return `<a class="tai-md-link" href="${escapeHtml(safe)}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ""}${title ? ` title="${escapeHtml(title)}"` : ""}>${labelHtml}</a>`;
  }

  function inlineEmph(s) {
    return s
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g, "<del>$1</del>")
      .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>")
      .replace(/__(?=\S)([\s\S]*?\S)__/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*(?=\S)([^*\n]*?\S)\*/g, "$1<em>$2</em>")
      .replace(/(^|[^_])_(?=\S)([^_\n]*?\S)_/g, "$1<em>$2</em>");
  }

  function parseInline(text, ctx) {
    const slots = [];
    const keep = (html) => `\u0001${slots.push(html) - 1}\u0001`;
    let s = String(text || "");

    // 1) Inline code
    s = s.replace(/(`+)([\s\S]*?)\1/g, (_, ticks, code) => {
      const clean = code.replace(/^ | $/g, "");
      return keep(`<code class="tai-md-code">${escapeHtml(clean)}</code>`);
    });

    // 2) Images
    s = s.replace(/!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?(?:\s+["']([^"']*)["'])?\s*\)/g, (_, alt, src, title) => {
      const safe = safeHref(src);
      if (safe === "#") return keep(escapeHtml(alt));
      return keep(`<img class="tai-md-img" src="${escapeHtml(safe)}" alt="${escapeHtml(alt)}"${title ? ` title="${escapeHtml(title)}"` : ""} loading="lazy" />`);
    });

    // 3) Inline links & reference links
    s = s.replace(/\[([^\]]+)\]\(\s*<?([^\s)>]+)>?(?:\s+["']([^"']*)["'])?\s*\)/g, (_, label, href, title) =>
      keep(renderLinkTag(inlineEmph(escapeHtml(label)), href, title))
    );
    s = s.replace(/\[([^\]]+)\]\[([^\]]*)\]/g, (m, label, id) => {
      const ref = (ctx.refs || {})[(id || label).toLowerCase()];
      return ref ? keep(renderLinkTag(inlineEmph(escapeHtml(label)), ref.href, ref.title)) : m;
    });

    // 4) Footnote references [^1]
    s = s.replace(/\[\^([^\]]+)\]/g, (_, id) => {
      if (ctx.footnotes && !ctx.footnotes.has(id)) ctx.footnotes.set(id, id);
      return keep(`<sup class="tai-md-fnref"><a href="#tai-fn-${escapeHtml(id)}">${escapeHtml(id)}</a></sup>`);
    });

    // 5) Citation badges [1], [2] when sources exist
    s = s.replace(/\[(\d{1,2})\](?!\()/g, (m, num) => keep(`<span class="tai-cite-badge" data-cite-idx="${num}">${num}</span>`));

    // 6) Angle autolinks
    s = s.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/g, (_, u) =>
      keep(renderLinkTag(escapeHtml(u), u, ""))
    );

    // 7) Escaped markdown symbols
    s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~>])/g, (_, ch) => keep(escapeHtml(ch)));

    // 8) Escape remaining text
    s = escapeHtml(s);

    // 9) Bare URLs
    s = s.replace(/\b(https?:\/\/[^\s<>\u0000\u0001]+)/g, (u) => {
      const clean = u.replace(/[.,;:!?)]+$/, "");
      const trail = u.slice(clean.length);
      return `<a class="tai-md-link" href="${clean}" target="_blank" rel="noopener noreferrer">${clean.replace(/^https?:\/\//, "")}</a>${trail}`;
    });

    // 10) Emphasis & hard line breaks
    s = inlineEmph(s);
    s = s.replace(/ {2,}\n/g, "<br />");
    s = s.replace(/\n/g, "<br />");

    // Restore inline slots
    s = s.replace(/\u0001(\d+)\u0001/g, (_, n) => slots[Number(n)] || "");
    return s;
  }

  function isTableSep(line) {
    const t = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    if (!t || !t.includes("-")) return false;
    const cols = t.split("|").map((c) => c.trim());
    return cols.length >= 1 && cols.every((c) => /^:?-{2,}:?$/.test(c));
  }

  function splitTableRow(line) {
    let t = line.trim();
    if (t.startsWith("|")) t = t.slice(1);
    if (t.endsWith("|")) t = t.slice(0, -1);
    return t.split("|").map((c) => c.trim());
  }

  function isBlockStart(line) {
    if (!line || !line.trim()) return true;
    return (
      /^ {0,3}(`{3,}|~{3,})/.test(line) ||
      /^ {0,3}#{1,6}(?:\s|$)/.test(line) ||
      /^ {0,3}(?:[-*_]\s*){3,}$/.test(line) ||
      /^ {0,3}>/.test(line) ||
      /^ {0,3}([-*+]|\d{1,9}[.)])(?:\s|$)/.test(line) ||
      /^ {0,3}\[\^([^\]]+)\]:\s*/.test(line)
    );
  }

  function parseList(lines, start, ctx) {
    const first = /^( {0,3})([-*+]|\d{1,9}[.)])(?:\s+(.*))?$/.exec(lines[start]);
    const baseIndent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const startNum = ordered ? parseInt(first[2], 10) : 1;
    const items = [];
    let i = start;
    let loose = false;

    while (i < lines.length) {
      const m = /^( {0,3})([-*+]|\d{1,9}[.)])(?:\s+(.*))?$/.exec(lines[i]);
      if (!m || m[1].length > baseIndent + 3) break;
      if (i > start && /\d/.test(m[2]) !== ordered) break;
      const content = [m[3] || ""];
      i++;
      while (i < lines.length) {
        const ln = lines[i];
        if (!ln.trim()) {
          if (i + 1 < lines.length && /^ {2,}/.test(lines[i + 1]) && !/^( {0,3})([-*+]|\d{1,9}[.)])(?:\s|$)/.test(lines[i + 1])) {
            content.push("");
            loose = true;
            i++;
            continue;
          }
          break;
        }
        const ind = (ln.match(/^ */) || [""])[0].length;
        if (/^( {0,3})([-*+]|\d{1,9}[.)])(?:\s|$)/.test(ln) && ind <= baseIndent + 3) break;
        if (ind <= baseIndent && isBlockStart(ln)) break;
        content.push(ln.replace(/^ {0,4}/, ""));
        i++;
      }
      items.push(content);
      if (i < lines.length && !lines[i].trim()) {
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        const nm = j < lines.length ? /^( {0,3})([-*+]|\d{1,9}[.)])(?:\s|$)/.exec(lines[j]) : null;
        if (nm && nm[1].length <= baseIndent + 3) {
          loose = true;
          i = j;
          continue;
        }
        break;
      }
    }

    const tag = ordered ? "ol" : "ul";
    const attrs = ordered && startNum !== 1 ? ` start="${startNum}"` : "";
    const body = items.map((item) => {
      let task = null;
      const head = item[0] || "";
      const tm = /^\[( |x|X)\]\s+(.*)$/.exec(head);
      if (tm) {
        task = tm[1].toLowerCase() === "x";
        item[0] = tm[2];
      }
      const inner = item.join("\n").trim();
      const html = loose || /\n\s*\n/.test(inner) ? parseBlocks(item, ctx) : parseInline(inner, ctx);
      // Custom SVG checkbox (zero native <input type="checkbox">)
      const box = task === null ? "" : (
        task
          ? '<span class="tai-md-task checked" aria-label="已完成"><svg viewBox="0 0 16 16" width="14" height="14"><rect x="1" y="1" width="14" height="14" rx="4" fill="currentColor"/><path d="m4.2 8.2 2.4 2.4 5-5.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
          : '<span class="tai-md-task" aria-label="未完成"><svg viewBox="0 0 16 16" width="14" height="14"><rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></span>'
      );
      return `<li${task === null ? "" : ' class="tai-md-task-item"'}>${box}<span>${html}</span></li>`;
    }).join("");
    return { html: `<${tag}${attrs} class="tai-md-list">${body}</${tag}>`, next: i };
  }

  function parseBlocks(lines, ctx) {
    const out = [];
    let i = 0;
    const push = (h) => h && out.push(h);

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      // Reference definition (already collected)
      if (/^ {0,3}\[([^\]]+)\]:\s*\S+/.test(line) && !/^ {0,3}\[\^/.test(line)) {
        i++;
        continue;
      }

      // Footnote definition
      const fnm = /^ {0,3}\[\^([^\]]+)\]:\s*(.*)$/.exec(line);
      if (fnm) {
        if (ctx.footnotes) ctx.footnotes.set(fnm[1], fnm[2]);
        i++;
        continue;
      }

      // Fenced code block
      const fence = /^ {0,3}(`{3,}|~{3,})\s*([^`]*)$/.exec(line);
      if (fence) {
        const marker = fence[1][0];
        const len = fence[1].length;
        const lang = (fence[2] || "").trim().split(/\s+/)[0] || "text";
        const body = [];
        i++;
        const closeRe = new RegExp("^ {0,3}" + (marker === "`" ? "`" : "~") + "{" + len + ",}\\s*$");
        while (i < lines.length) {
          if (closeRe.test(lines[i])) { i++; break; }
          body.push(lines[i]);
          i++;
        }
        const codeTxt = body.join("\n");
        push(
          `<div class="tai-code-wrap">` +
            `<div class="tai-code-head">` +
              `<span class="tai-code-lang">${escapeHtml(lang)}</span>` +
              `<button type="button" class="tai-code-copy" data-copy-code="1">复制代码</button>` +
            `</div>` +
            `<pre class="tai-md-pre"><code>${escapeHtml(codeTxt)}</code></pre>` +
          `</div>`
        );
        continue;
      }

      // Horizontal rule
      if (/^ {0,3}(?:([-*_])\s*){3,}$/.test(line) && !/^ {0,3}-+\s*$/.test(line) || /^ {0,3}(?:[-*_]\s*){3,}$/.test(line) && (i === 0 || !lines[i - 1].trim())) {
        push('<hr class="tai-md-hr" />');
        i++;
        continue;
      }

      // ATX Heading
      const hm = /^ {0,3}(#{1,6})\s+(.*?)\s*#*$/.exec(line);
      if (hm) {
        const lvl = hm[1].length;
        push(`<h${lvl} class="tai-md-h tai-md-h${lvl}">${parseInline(hm[2], ctx)}</h${lvl}>`);
        i++;
        continue;
      }

      // Setext Heading
      if (i + 1 < lines.length && /^ {0,3}(=+|-+)\s*$/.test(lines[i + 1]) && !isBlockStart(line)) {
        const lvl = lines[i + 1].trim().startsWith("=") ? 1 : 2;
        push(`<h${lvl} class="tai-md-h tai-md-h${lvl}">${parseInline(line.trim(), ctx)}</h${lvl}>`);
        i += 2;
        continue;
      }

      // Blockquote
      if (/^ {0,3}>/.test(line)) {
        const bq = [];
        while (i < lines.length && (/^ {0,3}>/.test(lines[i]) || (lines[i].trim() && !isBlockStart(lines[i])))) {
          bq.push(lines[i].replace(/^ {0,3}>\s?/, ""));
          i++;
        }
        push(`<blockquote class="tai-md-quote">${parseBlocks(bq, ctx)}</blockquote>`);
        continue;
      }

      // GFM Table
      if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const headers = splitTableRow(line);
        const seps = splitTableRow(lines[i + 1]);
        const aligns = seps.map((c) => {
          if (c.startsWith(":") && c.endsWith(":")) return "center";
          if (c.endsWith(":")) return "right";
          return "left";
        });
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        const ths = headers.map((h, idx) => `<th style="text-align:${aligns[idx] || "left"}">${parseInline(h, ctx)}</th>`).join("");
        const trs = rows.map((r) => {
          const tds = headers.map((_, idx) => `<td style="text-align:${aligns[idx] || "left"}">${parseInline(r[idx] || "", ctx)}</td>`).join("");
          return `<tr>${tds}</tr>`;
        }).join("");
        push(`<div class="tai-table-scroll"><table class="tai-md-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`);
        continue;
      }

      // Lists
      if (/^ {0,3}([-*+]|\d{1,9}[.)])(?:\s|$)/.test(line)) {
        const res = parseList(lines, i, ctx);
        push(res.html);
        i = res.next;
        continue;
      }

      // Paragraph
      const para = [];
      while (i < lines.length && lines[i].trim()) {
        if (para.length > 0) {
          if (isBlockStart(lines[i])) break;
          if (lines[i].includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) break;
        }
        para.push(lines[i]);
        i++;
      }
      if (para.length) {
        push(`<p class="tai-md-p">${parseInline(para.join("\n"), ctx)}</p>`);
      }
    }
    return out.join("\n");
  }

  function renderMarkdown(src) {
    let text = String(src == null ? "" : src).replace(/\r\n?/g, "\n");
    if (!text.trim()) return "";
    const pm = protectMath(text);
    text = pm[0];
    const mathStore = pm[1];
    const footnotes = new Map();
    const refs = collectRefs(text);
    let out = parseBlocks(text.split("\n"), { footnotes, refs });
    if (footnotes.size) {
      const items = Array.from(footnotes.entries())
        .map(([id, body]) => `<li id="tai-fn-${escapeHtml(id)}">${parseInline(body, { footnotes, refs })}</li>`)
        .join("");
      out += `<hr class="tai-md-hr" /><ol class="tai-md-footnotes">${items}</ol>`;
    }
    return restoreMath(out, mathStore);
  }

  // --- Self-Hosted MathJax Lazy Loader & Serialized Typesetter ---
  let _mjPromise = null;
  let _typesetChain = Promise.resolve();

  function hasMathSyntax(text) {
    return /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\\begin\{|\$[^$\n]+\$)/.test(String(text || ""));
  }

  function ensureMathJax() {
    if (global.MathJax && global.MathJax.typesetPromise) return Promise.resolve(global.MathJax);
    if (_mjPromise) return _mjPromise;
    global.MathJax = {
      tex: {
        inlineMath: [["$", "$"], ["\\(", "\\)"]],
        displayMath: [["$$", "$$"], ["\\[", "\\]"]],
        processEscapes: true,
        processEnvironments: true,
      },
      svg: { fontCache: "none" },
      options: {
        skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code"],
      },
      startup: { typeset: false },
    };
    _mjPromise = new Promise((resolve) => {
      const originSrc = "/assets/vendor/mathjax/tex-svg.js?v=570";
      const cdnBase = (global.__TOVI_CDN_BASE__ || "").replace(/\/+$/, "");
      const primarySrc = cdnBase ? `${cdnBase}/vendor/mathjax/tex-svg.js?v=570` : originSrc;
      const loadScript = (url, allowFallback) => {
        const sc = document.createElement("script");
        sc.src = url;
        sc.async = true;
        sc.onload = () => {
          if (global.MathJax && global.MathJax.startup && global.MathJax.startup.promise) {
            global.MathJax.startup.promise.then(() => resolve(global.MathJax)).catch(() => resolve(null));
          } else {
            resolve(global.MathJax || null);
          }
        };
        sc.onerror = () => {
          if (allowFallback && url !== originSrc) loadScript(originSrc, false);
          else resolve(null);
        };
        document.head.appendChild(sc);
      };
      loadScript(primarySrc, true);
    });
    return _mjPromise;
  }

  function typesetMath(el, rawText) {
    if (!el || !hasMathSyntax(rawText || el.textContent)) return Promise.resolve();
    _typesetChain = _typesetChain.then(async () => {
      const mj = await ensureMathJax();
      if (!mj || !mj.typesetPromise || !el.isConnected) return;
      try {
        if (mj.typesetClear) mj.typesetClear([el]);
        await mj.typesetPromise([el]);
      } catch (e) {}
    });
    return _typesetChain;
  }

  global.ToviAIMarkdown = {
    escapeHtml,
    renderMarkdown,
    typesetMath,
    hasMathSyntax,
  };
})(window);
