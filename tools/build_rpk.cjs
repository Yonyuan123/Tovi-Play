#!/usr/bin/env node
/**
 * Tovi Theme Store Zero-Dependency RPK Builder (Node 24 / ES5 ACE Lite output)
 * Produces:
 *   - app.js (@app-application/app)
 *   - <page>/index.js (@app-component/index)
 *   - common/img/*.png + manifest.json
 *   - META-INF/build.txt + META-INF/CERT (inner ZIP with hash.json)
 * Packed as standard ASCII-only ZIP with GP flag = 0.
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const vm = require("vm");

const ROOT = path.dirname(__dirname);
const WATCH_DIR = path.join(ROOT, "watch-app");
const DIST_DIR = path.join(ROOT, "dist");

const ES5_FORBIDDEN = [
  { name: "arrow function (=>)", re: /=>/ },
  { name: "let/const declaration", re: /\b(?:let|const)\s+[A-Za-z_$]/ },
  { name: "template literal (`)", re: /`/ },
  { name: "async/await", re: /\b(?:async|await)\b/ },
  { name: "class keyword", re: /\bclass\s+[A-Za-z_$]/ },
  { name: "CSS max-lines", re: /max-lines|maxLines/ },
  { name: "CSS keyframes", re: /@keyframes/ },
];

function checkEs5Source(label, code) {
  for (const rule of ES5_FORBIDDEN) {
    if (rule.re.test(code)) {
      throw new Error(`${label} violates ES5/XTC rule (${rule.name})`);
    }
  }
  const m = code.match(/setInterval\s*\([\s\S]*?,\s*(\d+)\s*\)/g);
  if (m) {
    for (const hit of m) {
      const mNum = hit.match(/,\s*(\d+)\s*\)$/);
      const n = mNum ? Number(mNum[1]) : 99999;
      if (n < 3000) {
        throw new Error(`${label} has setInterval < 3000ms (${hit})`);
      }
    }
  }
}

function zipEntries(entries) {
  const chunks = [];
  const central = [];
  let off = 0;
  for (const e of entries) {
    if (!/^[\x20-\x7e]+$/.test(e.name)) {
      throw new Error("Non-ASCII ZIP entry name forbidden: " + e.name);
    }
    const crc = zlib.crc32(e.data) >>> 0;
    let method = 8;
    let data = zlib.deflateRawSync(e.data, { level: 9 });
    if (e.store || data.length >= e.data.length) {
      method = 0;
      data = e.data;
    }
    const nb = Buffer.from(e.name, "ascii");
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0, 6); // GP flag = 0 (no UTF-8 flag)
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18);
    lh.writeUInt32LE(e.data.length, 22);
    lh.writeUInt16LE(nb.length, 26);
    lh.writeUInt16LE(0, 28);
    chunks.push(lh, nb, data);
    central.push({ nb, crc, csize: data.length, usize: e.data.length, lhOff: off, method });
    off += 30 + nb.length + data.length;
  }
  const cdStart = off;
  for (const c of central) {
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0, 8);
    ch.writeUInt16LE(c.method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(c.crc, 16);
    ch.writeUInt32LE(c.csize, 20);
    ch.writeUInt32LE(c.usize, 24);
    ch.writeUInt16LE(c.nb.length, 28);
    ch.writeUInt32LE(c.lhOff, 42);
    chunks.push(ch, c.nb);
    off += 46 + c.nb.length;
  }
  const cdSize = off - cdStart;
  const n = central.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(n, 8);
  eocd.writeUInt16LE(n, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(cdStart, 16);
  chunks.push(eocd);
  return Buffer.concat(chunks);
}

function loadCommonModules() {
  const commonDir = path.join(WATCH_DIR, "src", "common");
  const order = ["themeStyles.js", "perfGuard.js", "scrollPager.js", "emoji.js", "cmtList.js", "cache.js", "api.js", "xtcBridge.js", "xtcBridgeLite.js", "miniUnzip.js", "miniZip.js", "rpkInstaller.js", "fileEngine.js"];
  const mods = {};
  for (const fn of order) {
    const full = path.join(commonDir, fn);
    const code = fs.readFileSync(full, "utf8");
    checkEs5Source("common/" + fn, code);
    mods[fn.replace(/\.js$/, "")] = code;
  }
  return mods;
}

const LITE_BRIDGE_EXPORTS = new Set([
  "toast", "navPush", "navBack", "getRouterParams", "readRouteParams",
  "enableSwipeBack", "setSwipeBack", "setKeepAlive", "openInputMethod",
  "getWatchAndDeviceInfo", "ensureWatchBinding",
  "checkWatchLoginPending", "startWatchLoginPoller", "stopWatchLoginPoller"
]);

// Token-safe zero-dependency ES5 JS minifier (strips comments, blank lines & indent while preserving strings, regexes & ASI)
function minifyEs5(code) {
  let out = "";
  const n = code.length;
  let i = 0;
  let prevNonWs = "";
  let prevWord = "";
  const regexPrevTokens = new Set(["", "(", "[", "{", ",", ";", ":", "=", "!", "&", "|", "?", "+", "-", "*", "%", "^", "~", "<", ">", "\n"]);
  const regexPrevWords = new Set(["return", "throw", "case", "in", "typeof", "void", "delete", "new", "else", "do"]);

  while (i < n) {
    const ch = code[i];
    const next = i + 1 < n ? code[i + 1] : "";

    // String literals
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < n) {
        if (code[j] === "\\") { j += 2; continue; }
        if (code[j] === q) { j++; break; }
        j++;
      }
      out += code.slice(i, j);
      prevNonWs = q;
      prevWord = "";
      i = j;
      continue;
    }

    // Single-line comment
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < n && code[i] !== "\n") i++;
      continue;
    }

    // Multi-line comment
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < n && !(code[i] === "*" && code[i + 1] === "/")) i++;
      i += 2;
      if (out.length && /[A-Za-z0-9_$]/.test(out[out.length - 1])) out += " ";
      continue;
    }

    // Regex literal
    if (ch === "/" && (regexPrevTokens.has(prevNonWs) || regexPrevWords.has(prevWord))) {
      let j = i + 1;
      let inClass = false;
      while (j < n) {
        if (code[j] === "\\") { j += 2; continue; }
        if (code[j] === "[") inClass = true;
        else if (code[j] === "]") inClass = false;
        else if (code[j] === "/" && !inClass) { j++; break; }
        j++;
      }
      while (j < n && /[gimsuy]/.test(code[j])) j++;
      out += code.slice(i, j);
      prevNonWs = "/";
      prevWord = "";
      i = j;
      continue;
    }

    // Whitespace & newlines
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      let hasNl = (ch === "\n");
      let j = i + 1;
      while (j < n && (code[j] === " " || code[j] === "\t" || code[j] === "\r" || code[j] === "\n")) {
        if (code[j] === "\n") hasNl = true;
        j++;
      }
      const nextCh = j < n ? code[j] : "";
      if (hasNl) {
        if (out.length && out[out.length - 1] !== "\n" && out[out.length - 1] !== "{" && out[out.length - 1] !== ";" && out[out.length - 1] !== "," && nextCh !== "" && nextCh !== "}") {
          out += "\n";
          prevNonWs = "\n";
          prevWord = "";
        }
      } else if (out.length && nextCh) {
        const lastCh = out[out.length - 1];
        const needSpace = (/[A-Za-z0-9_$]/.test(lastCh) && /[A-Za-z0-9_$]/.test(nextCh)) ||
          (lastCh === "+" && nextCh === "+") ||
          (lastCh === "-" && nextCh === "-") ||
          (lastCh === "/" && (nextCh === "/" || nextCh === "*"));
        if (needSpace) out += " ";
      }
      i = j;
      continue;
    }

    // Identifier / keyword tracking
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      out += word;
      prevNonWs = word[word.length - 1];
      prevWord = word;
      i = j;
      continue;
    }

    out += ch;
    prevNonWs = ch;
    prevWord = "";
    i++;
  }
  return out.trim();
}

function pageCanUseLiteBridge(pageCode) {
  const m = pageCode.match(/\bbridge\.([A-Za-z0-9_]+)\s*\(/g) || [];
  for (const hit of m) {
    const fn = hit.replace(/^bridge\.([A-Za-z0-9_]+)\s*\($/, "$1");
    if (!LITE_BRIDGE_EXPORTS.has(fn)) return false;
  }
  return true;
}

function resolvePageDeps(pageName, pageCode, commonMods) {
  const useLite = pageCanUseLiteBridge(pageCode);
  const directReqs = new Set();
  const re = /toviRequire\(\s*["']([^"']+)["']\s*\)/g;
  let m;
  while ((m = re.exec(pageCode)) !== null) directReqs.add(m[1]);
  const needed = new Set();
  const queue = [...directReqs];
  while (queue.length) {
    const modName = queue.shift();
    if (needed.has(modName)) continue;
    const srcKey = (modName === "xtcBridge" && useLite) ? "xtcBridgeLite" : modName;
    if (!commonMods[srcKey]) continue;
    needed.add(modName);
    const modSrc = commonMods[srcKey];
    let sub;
    const subRe = /toviRequire\(\s*["']([^"']+)["']\s*\)/g;
    while ((sub = subRe.exec(modSrc)) !== null) {
      // Skip api/cache inside xtcBridgeLite if page doesn't call ensureWatchBinding/getWatchAndDeviceInfo/WatchLogin
      if (srcKey === "xtcBridgeLite" && sub[1] === "api" && !pageCode.includes("ensureWatchBinding") && !pageCode.includes("WatchLogin")) continue;
      if (srcKey === "xtcBridgeLite" && sub[1] === "cache" && !pageCode.includes("ensureWatchBinding") && !pageCode.includes("getWatchAndDeviceInfo") && !pageCode.includes("WatchLogin")) continue;
      if (!needed.has(sub[1])) queue.push(sub[1]);
    }
  }
  const order = ["themeStyles", "emoji", "cache", "api", "xtcBridge", "miniUnzip", "miniZip", "rpkInstaller"];
  return order.filter(k => needed.has(k)).map(k => [k, (k === "xtcBridge" && useLite) ? commonMods.xtcBridgeLite : commonMods[k]]);
}

// Shared common modules are bundled ONCE in app.js and exposed via JerryScript shared global __TOVI_Q__
// Heavy feature-specific modules (e.g. fileEngine, ~36 KB minified, used only by filemgr/fileview/filezip)
// are lazily registered on first entry to keep app.js well below the 200 KB firmware OOM ceiling!
const SHARED_APP_MODS = ["themeStyles", "perfGuard", "scrollPager", "emoji", "cmtList", "cache", "api", "xtcBridge", "miniUnzip", "miniZip", "rpkInstaller"];
const LAZY_PAGE_MODS = ["fileEngine"];

function esbuildMinifyBatch(fileMap) {
  const os = require("os");
  const cp = require("child_process");
  const tmpIn = fs.mkdtempSync(path.join(os.tmpdir(), "tovi-rpk-in-"));
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), "tovi-rpk-out-"));
  try {
    const jsKeys = [];
    for (const [rel, buf] of fileMap.entries()) {
      if (!rel.endsWith(".js")) continue;
      const inP = path.join(tmpIn, rel);
      fs.mkdirSync(path.dirname(inP), { recursive: true });
      fs.writeFileSync(inP, buf);
      jsKeys.push(rel);
    }
    const args = jsKeys.map((r) => path.join(tmpIn, r)).concat([
      "--outdir=" + tmpOut,
      "--outbase=" + tmpIn,
      "--target=es5",
      "--minify-whitespace",
      "--minify-identifiers",
      "--minify-syntax",
      "--charset=utf8",
    ]);
    const bin = process.platform === "win32" ? "npx.cmd" : "npx";
    const res = cp.spawnSync(bin, ["--no-install", "esbuild"].concat(args), {
      encoding: "utf8",
      shell: process.platform === "win32",
    });
    if (res.status !== 0) {
      console.warn("[build_rpk] esbuild unavailable, falling back to built-in ES5 minifier");
      return;
    }
    let saved = 0;
    for (const rel of jsKeys) {
      const outP = path.join(tmpOut, rel);
      if (!fs.existsSync(outP)) continue;
      const minBuf = fs.readFileSync(outP);
      // Verify output is syntactically valid & pure ES5
      new vm.Script(minBuf.toString("utf8"), { filename: rel });
      saved += fileMap.get(rel).length - minBuf.length;
      fileMap.set(rel, minBuf);
    }
    console.log(`[build_rpk] esbuild ES5 minify shaved ${(saved / 1024).toFixed(1)} KB raw JS across ${jsKeys.length} bundles`);
  } finally {
    try { fs.rmSync(tmpIn, { recursive: true, force: true }); } catch (_) {}
    try { fs.rmSync(tmpOut, { recursive: true, force: true }); } catch (_) {}
  }
}

function buildPageBundle(pageName, commonMods, pageCode) {
  checkEs5Source(`pages/${pageName}/page.js`, pageCode);
  const parts = [];
  parts.push('$app_define$("@app-component/index",[],function(req,exports,module){');
  parts.push('var __G=(typeof globalThis!=="undefined"?globalThis:(typeof global!=="undefined"?global:(function(){return this;})()));var __q=(__G&&__G.__TOVI_Q__)?__G.__TOVI_Q__:function(){return{};};var __pm={exports:{}};');
  for (const lm of LAZY_PAGE_MODS) {
    if (commonMods[lm] && (pageCode.includes(`toviRequire("${lm}")`) || pageCode.includes(`toviRequire('${lm}')`))) {
      parts.push(`if(__G&&__G.__TOVI_REG__&&!__G.__TOVI_L_${lm}__){__G.__TOVI_L_${lm}__=1;__G.__TOVI_REG__("${lm}",function(exports,module,toviRequire){\n${minifyEs5(commonMods[lm])}\n});}`);
    }
  }
  parts.push(`(function(exports,module,toviRequire){\n${minifyEs5(pageCode)}\n})(__pm.exports,__pm,__q);`);
  parts.push('var __d=__pm.exports,__b=typeof __d==="function"?__d(__q):__d,__v=__b.vm||{};if(typeof __v.data==="function"){__v.data=__v.data();}module.exports=__v;module.exports.template=__b.template;module.exports.style=__b.style;');
  parts.push("});");
  parts.push('$app_bootstrap$("@app-component/index",{packagerVersion:"1.9.16"});');
  const out = parts.join("\n");

  // Validate syntax via vm.Script (mocks globals absent during parse only)
  new vm.Script(out, { filename: `${pageName}/index.js` });
  if (Buffer.byteLength(out, "utf8") > 200 * 1024) {
    throw new Error(`${pageName}/index.js exceeds 200 KB limit`);
  }
  return Buffer.from(out, "utf8");
}

function buildAppBundle(manifest, commonMods) {
  const appCode = fs.readFileSync(path.join(WATCH_DIR, "src", "app.js"), "utf8");
  checkEs5Source("src/app.js", appCode);
  const parts = [];
  parts.push('$app_define$("@app-application/app",[],function(req,exports,module){');
  parts.push("var __f={},__m={};function __reg(n,fn){__f[n]=fn;}function __q(n){if(__m[n])return __m[n];var m={exports:{}};__m[n]=m.exports;if(__f[n]){__f[n](m.exports,m,__q);__m[n]=m.exports;}return __m[n];}");
  for (const k of SHARED_APP_MODS) {
    if (commonMods[k]) {
      parts.push(`__reg("${k}",function(exports,module,toviRequire){\n${minifyEs5(commonMods[k])}\n});`);
    }
  }
  parts.push('var __G=(typeof globalThis!=="undefined"?globalThis:(typeof global!=="undefined"?global:(function(){return this;})()));if(__G){__G.__TOVI_Q__=__q;__G.__TOVI_REG__=__reg;}');
  parts.push(minifyEs5(appCode));
  parts.push("module.exports.__TOVI_Q__=__q;");
  parts.push(`module.exports.manifest=${JSON.stringify(manifest)};`);
  parts.push("module.exports.style={list:[{}]};");
  parts.push("});");
  parts.push('$app_bootstrap$("@app-application/app",{packagerVersion:"1.9.16"});');
  const out = parts.join("\n");
  new vm.Script(out, { filename: "app.js" });
  return Buffer.from(out, "utf8");
}

function collectCommonAssets(baseDir, relPrefix, outMap) {
  if (!fs.existsSync(baseDir)) return;
  for (const ent of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const p = path.join(baseDir, ent.name);
    const rel = relPrefix + "/" + ent.name;
    if (ent.isDirectory()) collectCommonAssets(p, rel, outMap);
    else outMap.set(rel, fs.readFileSync(p));
  }
}

function main() {
  const manifestPath = path.join(WATCH_DIR, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const tsCode = fs.readFileSync(path.join(WATCH_DIR, "src", "common", "themeStyles.js"), "utf8");
  const appSrcCode = fs.readFileSync(path.join(WATCH_DIR, "src", "app.js"), "utf8");
  const mCode = tsCode.match(/APP_VERSION_CODE:\s*(\d+)/);
  const mName = tsCode.match(/APP_VERSION_NAME:\s*"([^"]+)"/);
  const mAppName = appSrcCode.match(/versionName:\s*"([^"]+)"/);
  if (!mCode || Number(mCode[1]) !== Number(manifest.versionCode) || !mName || mName[1] !== String(manifest.versionName)) {
    throw new Error(
      `Version mismatch! manifest=(${manifest.versionName}/${manifest.versionCode}) vs themeStyles=(${mName ? mName[1] : "?"}/${mCode ? mCode[1] : "?"})`
    );
  }
  if (!mAppName || mAppName[1] !== String(manifest.versionName)) {
    throw new Error(
      `Version mismatch! manifest=${manifest.versionName} vs src/app.js=${mAppName ? mAppName[1] : "?"}`
    );
  }
  // Cross-check server/app.py STORE_VERSION / STORE_VERSION_CODE / RPK_COS_URL / BETA_* to prevent endless update popups!
  const srvAppPath = path.join(ROOT, "server", "app.py");
  if (fs.existsSync(srvAppPath)) {
    const srvCode = fs.readFileSync(srvAppPath, "utf8");
    const svName = srvCode.match(/^STORE_VERSION\s*=\s*"([^"]+)"/m);
    const svCode = srvCode.match(/^STORE_VERSION_CODE\s*=\s*(\d+)/m);
    const svCos = srvCode.match(/tovi_play_([0-9]+\.[0-9]+\.[0-9]+)\.rpk/);
    if (!svName || svName[1] !== String(manifest.versionName) || !svCode || Number(svCode[1]) !== Number(manifest.versionCode)) {
      throw new Error(
        `Server version mismatch! watch=(${manifest.versionName}/${manifest.versionCode}) vs server/app.py=(${svName ? svName[1] : "?"}/${svCode ? svCode[1] : "?"})`
      );
    }
    if (!svCos || svCos[1] !== String(manifest.versionName)) {
      throw new Error(
        `Server RPK_COS_URL mismatch! watch=${manifest.versionName} vs server/app.py RPK_COS_URL=${svCos ? svCos[1] : "?"}`
      );
    }
  }
  const commonMods = loadCommonModules();

  const fileMap = new Map();
  fileMap.set("manifest.json", Buffer.from(JSON.stringify(manifest), "utf8"));
  fileMap.set("app.js", buildAppBundle(manifest, commonMods));

  const pages = Object.keys(manifest.router.pages);
  for (const page of pages) {
    const pageJsPath = path.join(WATCH_DIR, "src", "pages", page, "page.js");
    const pageCode = fs.readFileSync(pageJsPath, "utf8");
    fileMap.set(`${page}/index.js`, buildPageBundle(page, commonMods, pageCode));
  }

  esbuildMinifyBatch(fileMap);
  for (const [rel, buf] of fileMap.entries()) {
    if (rel.endsWith(".js") && buf.length > 200 * 1024) {
      throw new Error(`${rel} exceeds 200 KB limit after minify (${buf.length} B)`);
    }
  }

  collectCommonAssets(path.join(WATCH_DIR, "common"), "common", fileMap);

  const buildTxt = [
    "originType=cmd",
    "toolkit=1.9.16",
    "timeStamp=" + new Date().toISOString(),
    "node=" + process.version,
    "platform=" + process.platform,
    "arch=" + process.arch,
  ].join("\n");
  const buildBuf = Buffer.from(buildTxt, "utf8");

  const digests = {};
  for (const [rel, buf] of [...fileMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    digests[rel] = crypto.createHash("sha256").update(buf).digest("hex");
  }
  digests["META-INF/build.txt"] = crypto.createHash("sha256").update(buildBuf).digest("hex");

  const hashJsonBuf = Buffer.from(JSON.stringify({ algorithm: "SHA-256", digests }), "utf8");
  const certZip = zipEntries([{ name: "hash.json", data: hashJsonBuf }]);

  // Collect directories cleanly
  const dirSet = new Set(["META-INF/"]);
  for (const rel of fileMap.keys()) {
    const parts = rel.split("/");
    for (let i = 1; i < parts.length; i++) {
      dirSet.add(parts.slice(0, i).join("/") + "/");
    }
  }

  const entries = [];
  entries.push({ name: "META-INF/", data: Buffer.alloc(0), store: true });
  entries.push({ name: "META-INF/CERT", data: certZip });
  entries.push({ name: "META-INF/build.txt", data: buildBuf });
  for (const d of [...dirSet].sort()) {
    if (d === "META-INF/") continue;
    entries.push({ name: d, data: Buffer.alloc(0), store: true });
  }
  for (const [rel, buf] of [...fileMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    entries.push({ name: rel, data: buf });
  }

  const rpkBuf = zipEntries(entries);
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const outName = `${manifest.package}.release.${manifest.versionName}.rpk`;
  const outPath = path.join(DIST_DIR, outName);
  fs.writeFileSync(outPath, rpkBuf);

  console.log(`Built ${outPath}`);
  console.log(`Total size: ${rpkBuf.length} bytes (${(rpkBuf.length / 1024).toFixed(2)} KB)`);
  for (const [rel, buf] of [...fileMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`  ${rel.padEnd(28)} ${(buf.length / 1024).toFixed(2).padStart(7)} KB`);
  }
}

main();
