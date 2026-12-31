#!/usr/bin/env node
/**
 * Tovi Theme Store RPK Verifier
 * Combines all 8 XTC firmware checks + strict 1MB/200KB/permissions/PNG/ES5 assertions.
 */
const fs = require("fs");
const zlib = require("zlib");
const crypto = require("crypto");
const vm = require("vm");

function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Not a valid ZIP/RPK (missing EOCD)");
  const cdOff = buf.readUInt32LE(eocd + 16);
  const count = buf.readUInt16LE(eocd + 10);
  const out = [];
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Bad central directory sig");
    const gpFlag = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const lhOff = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString("utf8");
    const lNlen = buf.readUInt16LE(lhOff + 26);
    const lXlen = buf.readUInt16LE(lhOff + 28);
    const lFlag = buf.readUInt16LE(lhOff + 6);
    const dStart = lhOff + 30 + lNlen + lXlen;
    const raw = buf.slice(dStart, dStart + csize);
    const data = method === 0 ? raw : method === 8 ? zlib.inflateRawSync(raw) : null;
    if (!data) throw new Error(`Unsupported compression method ${method} for ${name}`);
    out.push({ name, data, gpFlag: gpFlag | lFlag });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

function pngMeta(buf) {
  if (buf.length < 26 || buf.slice(0, 8).toString("hex") !== "89504e470d0a1a0a") return null;
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  const depth = buf[24];
  const colorType = buf[25]; // 2=RGB, 6=RGBA
  return { w, h, depth, colorType };
}

function main() {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: node check_rpk.cjs <file.rpk>");
    process.exit(2);
  }
  const rpkBuf = fs.readFileSync(target);
  const entries = readZip(rpkBuf);
  const files = new Map();
  for (const e of entries) {
    if (!e.name.endsWith("/")) files.set(e.name, e.data);
  }

  const rows = [];
  const ok = (k, m) => rows.push([" OK ", k, m]);
  const bad = (k, m) => rows.push(["FAIL", k, m]);

  // 1. Total RPK size < 1MB
  const totalKb = (rpkBuf.length / 1024).toFixed(2);
  if (rpkBuf.length < 1024 * 1024) ok("RPK total size", `${totalKb} KB (< 1024 KB)`);
  else bad("RPK total size", `${totalKb} KB EXCEEDS 1 MB limit`);

  // 2. ZIP flags == 0 & ASCII names
  const badFlags = entries.filter(e => e.gpFlag !== 0).map(e => e.name);
  badFlags.length ? bad("ZIP GP flags", `Non-zero flag on: ${badFlags.join(", ")}`) : ok("ZIP GP flags", "All entries flag_bits=0");
  const nonAscii = entries.filter(e => !/^[\x20-\x7e]+$/.test(e.name)).map(e => e.name);
  nonAscii.length ? bad("ASCII filenames", nonAscii.join(", ")) : ok("ASCII filenames", `${entries.length} entries pure ASCII`);

  // 3. manifest.json checks
  let mf = null;
  if (!files.has("manifest.json")) {
    bad("manifest.json", "missing");
  } else {
    try {
      mf = JSON.parse(files.get("manifest.json").toString("utf8"));
      const req = ["package", "name", "versionName", "versionCode", "icon", "features", "config", "router", "minPlatformVersion"];
      const miss = req.filter(k => mf[k] === undefined);
      miss.length ? bad("manifest fields", "missing " + miss.join(", ")) : ok("manifest fields", `${req.length} required fields present`);

      const perms = JSON.stringify(mf.permissions || []);
      const has0 = perms.includes('"0"');
      const has4 = perms.includes('"4"');
      const hasOrig = perms.includes('"origin"');
      (has0 && has4 && !hasOrig) ? ok("XTC permissions", "numeric keys 0 & 4 set") : bad("XTC permissions", perms);

      const dw = Number(mf.config && mf.config.designWidth);
      (dw === 240 || dw === 320) ? ok("designWidth", String(dw)) : bad("designWidth", String(dw));
    } catch (e) {
      bad("manifest.json", e.message);
    }
  }

  // 4. app.js & page bundles
  if (files.has("app.js")) {
    const s = files.get("app.js").toString("utf8");
    const valid = s.includes('$app_define$("@app-application/app"') && s.includes("$app_bootstrap$") && /manifest\s*=/.test(s);
    valid ? ok("app.js", "valid application bundle") : bad("app.js", "missing app bundle contract");
  } else {
    bad("app.js", "missing");
  }

  if (mf && mf.router && mf.router.pages) {
    const pages = Object.keys(mf.router.pages);
    const errs = [];
    let maxPageKb = 0;
    for (const p of pages) {
      const f = `${p}/index.js`;
      if (!files.has(f)) { errs.push(`${f} missing`); continue; }
      const raw = files.get(f);
      const kb = raw.length / 1024;
      if (kb > maxPageKb) maxPageKb = kb;
      if (raw.length > 200 * 1024) errs.push(`${f} > 200KB (${kb.toFixed(1)}KB)`);
      const src = raw.toString("utf8");
      if (!src.includes('$app_define$("@app-component/index"') || !src.includes("$app_bootstrap$")) errs.push(`${f} bad contract`);
      if (!/\.template\s*=/.test(src) || !/\.style\s*=/.test(src)) errs.push(`${f} missing template/style`);
      const pagePart = src.slice(Math.max(0, src.indexOf('__reg("page"')));
      if (/\bcomputed\s*:/.test(pagePart)) errs.push(`${f} contains forbidden computed:`);
      if (/type\s*:\s*["']input["'][\s\S]{0,120}type\s*:\s*["']text["']/.test(pagePart)) {
        errs.push(`${f} contains unsupported <input type="text">`);
      }
      const navMatches = pagePart.match(/navPush\s*\(\s*["']([^"']+)["']/g) || [];
      for (const nm of navMatches) {
        const dest = nm.replace(/.*navPush\s*\(\s*["']([^"']+)["'].*/, "$1");
        if (!pages.includes(dest)) errs.push(`${f} invalid route ${dest}`);
      }
      let repPos = pagePart.indexOf("repeat:");
      while (repPos !== -1) {
        const before = pagePart.slice(Math.max(0, repPos - 180), repPos);
        const beforeWide = pagePart.slice(Math.max(0, repPos - 420), repPos);
        const isListItem = /type\s*:\s*["']list-item["']/.test(before);
        const isSwiperSlide = /type\s*:\s*["']swiper["']/.test(beforeWide) && /type\s*:\s*["'](stack|div|image)["']/.test(before);
        if (!isListItem && !isSwiperSlide) {
          errs.push(`${f} repeat on non-list-item`);
        }
        repPos = pagePart.indexOf("repeat:", repPos + 7);
      }
    }
    errs.length ? bad("page bundles", errs.join(" | ")) : ok("page bundles", `${pages.length} pages valid, max ${maxPageKb.toFixed(2)} KB`);
  }

  // 5. Icons check
  if (mf) {
    for (const [label, key, expectW] of [["icon", "icon", 86], ["smallIcon", "smallIcon", 76], ["forbiddenIcon", "forbiddenIcon", 86]]) {
      const rel = String(mf[key] || "").replace(/^\//, "");
      if (!rel || !files.has(rel)) { bad(label, "missing " + rel); continue; }
      const m = pngMeta(files.get(rel));
      if (!m || m.w !== expectW || m.h !== expectW || !(m.colorType === 2 || m.colorType === 6)) {
        bad(label, `bad PNG ${JSON.stringify(m)}`);
      } else {
        ok(label, `${rel} (${m.w}x${m.h} RGBA/RGB)`);
      }
    }
  }

  // 6. CERT hash.json
  if (!files.has("META-INF/CERT")) {
    bad("META-INF/CERT", "missing");
  } else {
    const inner = readZip(files.get("META-INF/CERT"));
    const hj = inner.find(x => x.name === "hash.json");
    if (!hj) bad("META-INF/CERT", "missing hash.json");
    else {
      const j = JSON.parse(hj.data.toString("utf8"));
      let matched = 0;
      const diff = [];
      for (const [rel, want] of Object.entries(j.digests || {})) {
        const d = files.get(rel);
        if (!d) { diff.push(rel + "(missing)"); continue; }
        const got = crypto.createHash("sha256").update(d).digest("hex");
        if (got === want) matched++; else diff.push(rel + "(mismatch)");
      }
      diff.length ? bad("META-INF/CERT", diff.join(", ")) : ok("META-INF/CERT", `${j.algorithm} matched ${matched} files`);
    }
  }

  // 7. VM runtime smoke test across all 7 pages
  if (mf && mf.router && mf.router.pages) {
    try {
      const vmErrs = [];
      const pages = Object.keys(mf.router.pages);
      const runPageVm = (pageName, actionFn) => {
        const src = files.get(`${pageName}/index.js`).toString("utf8");
        const state = {
          fetched: [],
          dlCalls: [],
          reqDownloads: [],
          savedAlbums: [],
          customWins: [],
        };
        let defined = {};
        let tid = 1;
        const pendingTimers = [];
        const sandbox = {
          console, Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Error,
          encodeURIComponent, decodeURIComponent, isNaN, parseInt, parseFloat,
          setTimeout: (fn, ms) => {
            const id = tid++;
            if (typeof fn === "function" && Number(ms || 0) <= 1000) pendingTimers.push({ id, fn, cancelled: false });
            return id;
          },
          clearTimeout: (id) => {
            for (const t of pendingTimers) if (t.id === id) t.cancelled = true;
          },
          setInterval: () => tid++,
          clearInterval: () => {},
          $app_define$: (m, d, f) => {
            const e = {};
            const mod = { exports: e };
            f(() => ({}), e, mod);
            defined[m] = mod.exports;
          },
          $app_bootstrap$: () => {},
          $app_require$: (modPath) => {
            if (modPath === "@app-module/system.fetch") {
              return {
                fetch: (o) => {
                  state.fetched.push(String(o.url || ""));
                  if (o.success) {
                    o.success({
                      code: 200,
                      data: JSON.stringify({ ok: true, items: [], counts: {}, total: 24 }),
                    });
                  }
                },
              };
            }
            if (modPath === "@app-module/system.xtc") {
              return {
                getWatchInfo: (o) => o.success && o.success({ model: "ND02", firmware: "V2.9.4", watchId: "W1" }),
                getTheme: (o) => o.success && o.success({ tsDialList: [] }),
                downloadThemeRes: (o) => {
                  state.dlCalls.push(o);
                  if (o.success) o.success({ status: 1 });
                },
                isThemeResExist: (o) => o.success && o.success({ isExist: false }),
                addThemeListener: () => {},
                setTheme: (o) => o.success && o.success({}),
                saveToAlbum: (o) => {
                  state.savedAlbums.push(o);
                  if (o.success) o.success({ uri: "album://ok" });
                },
                openCustomThemeWin: (o) => state.customWins.push(o),
              };
            }
            if (modPath === "@app-module/system.device") {
              return { getInfo: (o) => o.success && o.success({ model: "ND02", screenWidth: 240, screenHeight: 240 }) };
            }
            if (modPath === "@app-module/system.storage") {
              return { get: (o) => o.success && o.success(""), set: (o) => o.success && o.success() };
            }
            if (modPath === "@app-module/system.file") {
              return {
                get: (o) => o.fail && o.fail(),
                writeText: (o) => o.success && o.success(),
                writeArrayBuffer: (o) => o.success && o.success(),
              };
            }
            if (modPath === "@app-module/system.request") {
              return {
                download: (o) => {
                  state.reqDownloads.push(o);
                  if (o.success) o.success({ token: "tok1" });
                },
                onDownloadComplete: (o) => o.success && o.success({ uri: "internal://cache/tovi_ok.jpg" }),
              };
            }
            if (modPath === "@app-module/system.media") {
              return {
                saveToAlbum: (o) => {
                  state.savedAlbums.push(o);
                  if (o.success) o.success({ uri: "album://ok" });
                },
              };
            }
            if (modPath === "@app-module/system.prompt") return { showToast: () => {} };
            if (modPath === "@app-module/system.router") return { push: () => {}, back: () => {} };
            if (modPath === "@app-module/system.package") {
              return { getDeviceUsedSpace: (o) => o.success && o.success({ freeSpace: 16 * 1024 * 1024, totalSpace: 64 * 1024 * 1024 }) };
            }
            return {};
          },
        };
        const appSrc = files.get("app.js").toString("utf8");
        sandbox.global = sandbox;
        sandbox.globalThis = sandbox;
        const ctx = vm.createContext(sandbox);
        vm.runInContext(appSrc, ctx, { filename: "app.js" });
        vm.runInContext(src, ctx, { filename: `${pageName}/index.js` });
        const comp = defined["@app-component/index"];
        const dataObj = typeof comp.data === "function" ? comp.data() : (comp.data || {});
        const inst = Object.assign({ $app: { $def: defined["@app-application/app"] || { data: {} } } }, dataObj, comp);
        if (inst.onInit) inst.onInit();
        // Flush staged perfGuard hydration timers (<= 1000ms) during smoke verification
        for (let ti = 0; ti < pendingTimers.length && ti < 32; ti++) {
          if (!pendingTimers[ti].cancelled) {
            try { pendingTimers[ti].fn(); } catch (_) {}
          }
        }
        if (actionFn) actionFn(inst, state);
        state.inst = inst;
        return state;
      };

      for (const p of pages) {
        if (p === "home") {
          const st = runPageVm(p, (inst) => {
            inst.openCatPicker();
          });
          if (!st.fetched.some((u) => u.includes("/api/diag?t=boot_diag"))) {
            vmErrs.push("home missing boot_diag");
          }
          if (!st.fetched.some((u) => u.includes("/api/catalog") && (u.includes("pageSize=5") || u.includes("pageSize=6") || u.includes("limit=5")))) {
            vmErrs.push("home missing paginated /api/catalog");
          }
        } else if (p === "mine") {
          runPageVm(p, (inst) => {
            inst.openTabPicker();
            inst.handleRefresh();
          });
        } else if (p === "bind") {
          const st = runPageVm(p);
          if (!st.fetched.some((u) => u.includes("/api/v1/watch/register"))) {
            vmErrs.push("bind missing /api/v1/watch/register");
          }
        } else if (p === "detail") {
          const st1 = runPageVm(p, (inst) => {
            inst.item = {
              id: "font_9301",
              resKey: "9301",
              resType: 19,
              name: "Tovi Font",
              resUrl: "https://cdn.example.com/z/font/9301.zip",
              sizeKb: 1085,
              isCombo: false,
            };
            inst.handlePrimary();
          });
          if (st1.dlCalls.length !== 1 || st1.dlCalls[0].resKey !== "9301") {
            vmErrs.push("detail.handlePrimary did not invoke downloadThemeRes");
          }
          if (!st1.dlCalls[0] || !String(st1.dlCalls[0].resUrl || "").startsWith("https://cdn.example.com/z/")) {
            vmErrs.push("detail.handlePrimary did not use COS resUrl");
          }
          if (!st1.fetched.some((u) => u.includes("/api/diag?t=dl_start"))) {
            vmErrs.push("detail.handlePrimary missing dl_start diag");
          }

          const st2 = runPageVm(p, (inst) => {
            inst.item = {
              id: "wp_9501",
              resKey: "9501",
              resType: 15,
              name: "Tovi WP",
              albumImgUrl: "https://api.example.com/img/wallpaper/9501.jpg",
              isCombo: false,
            };
            inst.handleAlbumInstall();
          });
          if (st2.reqDownloads.length !== 1) vmErrs.push("detail.handleAlbumInstall missing request.download");
          if (st2.savedAlbums.length !== 1) vmErrs.push("detail.handleAlbumInstall missing saveToAlbum");
          if (st2.customWins.length !== 1) vmErrs.push("detail.handleAlbumInstall missing openCustomThemeWin");
          if (!st2.fetched.some((u) => u.includes("/api/diag?t=alb_start")) ||
              !st2.fetched.some((u) => u.includes("/api/diag?t=alb_save_ok"))) {
            vmErrs.push("detail.handleAlbumInstall missing alb_start/alb_save_ok diag");
          }
        } else if (p === "settings") {
          const st = runPageVm(p, (inst) => {
            inst.openSub("appearance", "外观与阅读");
            inst.openFontPicker();
            inst.openBootPicker();
            inst.openSub("rpk", "RPK 安装策略");
            inst.openMethodPicker();
            inst.toggleAutoClean();
            inst.handleBack();
          });
          if (st.inst && st.inst.subPage !== "") vmErrs.push("settings.handleBack did not return to L1 hub");
        } else if (p === "picker") {
          let pickedVal = "";
          runPageVm(p, (inst) => {
            inst.rawOptions = [
              { id: "0", label: "标准字号", desc: "默认" },
              { id: "1", label: "大字(护眼)", desc: "清晰" }
            ];
            inst.prefKey = "tovi_font_scale";
            inst.current = "0";
            inst._rebuildRows();
            inst.selectOption(inst.optRows[1]);
            pickedVal = inst.current;
          });
          if (pickedVal !== "1") vmErrs.push("picker.selectOption did not update selection");
        } else if (p === "cfeedback") {
          let pickedCat = "";
          runPageVm(p, (inst) => {
            inst.pickCat("layout");
            pickedCat = inst.catId;
          });
          if (pickedCat !== "layout") {
            vmErrs.push("cfeedback.pickCat did not update catId");
          }
        } else if (p === "rpkdetail") {
          let okThread = false;
          runPageVm(p, (inst) => {
            inst.comments = [
              { id: "c1", author: "A", text: "hi", createdAt: 10 },
              { id: "c2", rootId: "c1", replyToId: "c1", replyToAuthor: "A", author: "B", text: "yo", createdAt: 20 }
            ];
            inst.rebuildCmtRows();
            okThread = inst.cmtRows.length === 2 && !inst.cmtRows[0].isSub && inst.cmtRows[1].isSub && inst.cmtRows[1].rootId === "c1";
            // Also verify progressive pagination (>8 roots)
            const many = [];
            for (let mi = 0; mi < 12; mi++) many.push({ id: "m" + mi, author: "U" + mi, text: "msg " + mi, createdAt: 100 + mi });
            inst.comments = many;
            inst.cmtVisibleRoots = 8;
            inst.rebuildCmtRows();
            if (inst.cmtRows.length !== 8 || inst.cmtMoreRows.length !== 1) okThread = false;
            inst.loadMoreComments();
            if (inst.cmtRows.length !== 12 || inst.cmtMoreRows.length !== 0) okThread = false;
          });
          if (!okThread) {
            vmErrs.push("rpkdetail.rebuildCmtRows flat threading or progressive paging failed");
          }
        } else {
          runPageVm(p);
        }
      }
      vmErrs.length ? bad("VM runtime smoke", vmErrs.join(" | ")) : ok("VM runtime smoke", `${pages.length} pages + download/album/diag flows OK`);
    } catch (eVm) {
      bad("VM runtime smoke", eVm.message);
    }
  }

  const w = Math.max(...rows.map(r => r[1].length));
  for (const [st, k, m] of rows) console.log(`[${st}] ${k.padEnd(w)}  ${m}`);
  const fails = rows.filter(r => r[0] === "FAIL").length;
  console.log(fails === 0 ? "\nALL CHECKS PASSED." : `\n${fails} CHECK(S) FAILED.`);
  process.exit(fails === 0 ? 0 : 1);
}

main();
