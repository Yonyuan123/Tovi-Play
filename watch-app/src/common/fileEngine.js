// Tovi Play Watch Zero-OOM File Workbench Engine (v5.7.6, Pure ES5)
// - Line-by-line safe text editing (readEditableText up to 16KB / 500 lines, JSON auto-pretty, CRLF preservation, .bak backup)
// - Independent per-pane caches (Pane A & Pane B NEVER collide or abort each other in Split Mode!)
// - 20 MD3 + MT Manager format icons covering 100+ extensions (code, json, log, md, txt, bak, img, audio, video, rpk, apk, zip, doc, db, font, cert, bin)
// - ZERO child file.list() during probing -> O(1) file.get + 1-byte readArrayBuffer on tap ONLY
// - Single-pass pre-allocated primitive arrays for huge dirs (>80 items, 40/tick 20ms yield, no sort)
// - Bounded-by-default readers (8KB/16KB text cap, 128B HEX + shrink-probe 64->16->1B) + .bak one-tap restore
function nativeMod(name) {
  try {
    var m = $app_require$("@app-module/" + name);
    return m && m.default ? m.default : m;
  } catch (e) {
    return null;
  }
}

var fileMod = nativeMod("system.file");
var reqMod = nativeMod("system.request");
var zipMod = nativeMod("system.zip");
var xtcMod = nativeMod("system.xtc");
var mediaMod = nativeMod("system.media");
var cache = toviRequire("cache");
var api = toviRequire("api");
var miniUnzip = toviRequire("miniUnzip");
var miniZip = toviRequire("miniZip");
var rpkInst = toviRequire("rpkInstaller");

var MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
var MAX_EDIT_BYTES = 16 * 1024;
var TEXT_PAGE_BYTES = 2048;
var TEXT_READ_CAP = 8192;
var MAX_SAFE_BARE_READ_BYTES = 262144;
var MAX_SAFE_IMAGE_BYTES = 10 * 1024 * 1024;
var HEX_PAGE_BYTES = 128;
var ZIP_TAIL_BYTES = 65536;
var MAX_JS_UNZIP_BYTES = 2 * 1024 * 1024;

var D_ROOT_DIRS = [
  "quickapp", "Photos", "PhotosSmallJPG", "ThemeStore", "DialRes", "font",
  "Audio", "Video", "Alarm", "apps", "alipay_files", "bp", "chatface",
  "config", "datacenter", "Ebook", "Filearray", "head_image", "hecaiyun",
  "hideapps", "imInfo", "LIBJPEG_TMPFILE_", "network", "official_forbidden",
  "official_headportrait", "offline_bp", "osbanner", "others", "personalCenter",
  "quickH", "qrcode_scan_", "shake", "SMS", "System", "Thumb", "hcyThumb",
  "ulog", "UDISKTEST", "vCard", "wifi_digital_bp", "xtcalarm", "xtc_onoff",
  "xtcmicrochat", "xtc_sqlite3", "zlog"
];
var D_ROOT_FILES = ["duerapp.cfg"];

var QUICK_ROOTS = [
  { id: "D:/", label: "存储根目录 (D:/)", desc: "手表主存储根目录(全部系统与用户目录)" },
  { id: "D:/quickapp/install", label: "快应用安装目录", desc: "D:/quickapp/install" },
  { id: "D:/quickapp/data", label: "快应用数据目录", desc: "D:/quickapp/data (敏感)" },
  { id: "D:/quickapp/system", label: "系统应用清单目录", desc: "D:/quickapp/system (受保护)" },
  { id: "D:/Photos", label: "手表相册目录 (Photos)", desc: "照片与截图（超大目录防卡顿）" },
  { id: "D:/PhotosSmallJPG", label: "相册缩略图目录", desc: "D:/PhotosSmallJPG" },
  { id: "D:/ThemeStore", label: "系统主题资源目录", desc: "D:/ThemeStore" },
  { id: "internal://cache", label: "商店缓存目录", desc: "internal://cache" },
  { id: "internal://files", label: "商店私有文件", desc: "internal://files" }
];

var CODE_EXTS = {
  js: 1, ts: 1, mjs: 1, cjs: 1, jsx: 1, tsx: 1, py: 1, c: 1, h: 1, cpp: 1, cc: 1, hpp: 1,
  java: 1, kt: 1, go: 1, rs: 1, php: 1, rb: 1, sh: 1, bash: 1, bat: 1, ps1: 1,
  css: 1, scss: 1, less: 1, html: 1, htm: 1, ux: 1, vue: 1, svelte: 1, sql: 1, lua: 1
};
var JSON_EXTS = {
  json: 1, jsonc: 1, yaml: 1, yml: 1, xml: 1, plist: 1, ini: 1, cfg: 1, conf: 1,
  toml: 1, env: 1, properties: 1, manifest: 1, svg: 1
};
var LOG_EXTS = { log: 1, out: 1, err: 1, trace: 1, crash: 1 };
var MD_EXTS = { md: 1, markdown: 1, csv: 1, tsv: 1, lrc: 1, srt: 1, vtt: 1, ass: 1 };
var TXT_EXTS = { txt: 1, text: 1, gitignore: 1, editorconfig: 1, license: 1, readme: 1 };
var BAK_EXTS = { bak: 1, old: 1, orig: 1, swp: 1 };
var IMG_EXTS = { png: 1, jpg: 1, jpeg: 1, webp: 1, gif: 1, bmp: 1, ico: 1, heic: 1 };
var AUDIO_EXTS = { mp3: 1, wav: 1, m4a: 1, aac: 1, ogg: 1, amr: 1, flac: 1, opus: 1, wma: 1, mid: 1 };
var VIDEO_EXTS = { mp4: 1, mkv: 1, avi: 1, mov: 1, wmv: 1, flv: 1, webm: 1, m4v: 1, "3gp": 1 };
var APK_EXTS = { apk: 1, theme: 1, wgt: 1, hap: 1, ipa: 1 };
var ZIP_EXTS = { zip: 1, jar: 1, rar: 1, "7z": 1, tar: 1, gz: 1, tgz: 1, bz2: 1, xz: 1 };
var DOC_EXTS = { pdf: 1, doc: 1, docx: 1, xls: 1, xlsx: 1, ppt: 1, pptx: 1, epub: 1, mobi: 1, rtf: 1 };
var ZIP_VIEWABLE_DOC_EXTS = { docx: 1, xlsx: 1, pptx: 1, epub: 1 };
var DB_EXTS = { db: 1, sqlite: 1, sqlite3: 1, realm: 1, ldb: 1 };
var FONT_EXTS = { ttf: 1, otf: 1, woff: 1, woff2: 1, ttc: 1 };
var CERT_EXTS = { pem: 1, key: 1, crt: 1, cer: 1, p12: 1, pfx: 1, jks: 1, sig: 1, pub: 1 };
var BIN_EXTS = {
  rpk: 1, bin: 1, dat: 1, so: 1, tmp: 1, cache: 1, lock: 1, idx: 1, pb: 1, proto: 1,
  pak: 1, dex: 1, exe: 1, o: 1, a: 1, elf: 1, class: 1, wasm: 1
};

var KIND_LABELS = {
  dir: "文件夹",
  code: "代码",
  json: "配置",
  log: "日志",
  md: "文档",
  text: "文本",
  bak: "备份",
  image: "图片",
  audio: "音频",
  video: "视频",
  rpk: "快应用",
  apk: "安装包",
  zip: "压缩包",
  doc: "文档",
  db: "数据库",
  font: "字体",
  cert: "证书",
  other: "文件"
};

// Independent per-pane cache map ("A", "B") so Split Mode panes NEVER cancel or overwrite each other!
var _paneCaches = {};
var _paneSeqs = {};

function _pk(paneKey) {
  return paneKey === "B" ? "B" : "A";
}

function normPath(p) {
  var s = String(p || "D:/").replace(/\\/g, "/").replace(/^\s+|\s+$/g, "");
  if (!s) return "D:/";
  if (s.indexOf("internal://") === 0) {
    s = "internal://" + s.slice(11).replace(/\/+/g, "/").replace(/\/+$/, "");
    return s === "internal://" ? "internal://files" : s;
  }
  s = s.replace(/\/+/g, "/");
  if (/^[A-Za-z]:$/.test(s)) return s.charAt(0).toUpperCase() + ":/";
  if (/^[A-Za-z]:\//.test(s)) s = s.charAt(0).toUpperCase() + s.slice(1);
  if (s.length > 3 && s.charAt(s.length - 1) === "/") s = s.slice(0, -1);
  return s;
}

function parentPath(p) {
  var s = normPath(p);
  if (/^[A-Za-z]:\/?$/.test(s)) return s.slice(0, 2) + "/";
  if (s === "internal://cache" || s === "internal://files") return s;
  var idx = s.lastIndexOf("/");
  if (idx <= 0) return "D:/";
  var par = s.slice(0, idx);
  if (/^[A-Za-z]:$/.test(par)) return par + "/";
  if (par === "internal:/") return "internal://files";
  return par;
}

function baseName(p) {
  var s = normPath(p);
  if (/^[A-Za-z]:\/$/.test(s)) return s;
  var idx = s.lastIndexOf("/");
  return idx >= 0 ? s.slice(idx + 1) : s;
}

function joinPath(dir, name) {
  var d = normPath(dir);
  var n = String(name || "").replace(/^\/+/, "");
  if (!n) return d;
  if (d.charAt(d.length - 1) === "/") return d + n;
  return d + "/" + n;
}

function extOf(name) {
  var n = String(name || "");
  var dot = n.lastIndexOf(".");
  if (dot <= 0 || dot >= n.length - 1) return "";
  return n.slice(dot + 1).toLowerCase();
}

function isKnownFileExt(ext) {
  if (!ext) return false;
  return !!(
    CODE_EXTS[ext] || JSON_EXTS[ext] || LOG_EXTS[ext] || MD_EXTS[ext] || TXT_EXTS[ext] ||
    BAK_EXTS[ext] || IMG_EXTS[ext] || AUDIO_EXTS[ext] || VIDEO_EXTS[ext] || APK_EXTS[ext] ||
    ZIP_EXTS[ext] || DOC_EXTS[ext] || DB_EXTS[ext] || FONT_EXTS[ext] || CERT_EXTS[ext] || BIN_EXTS[ext]
  );
}

function isTextKind(kind) {
  return kind === "text" || kind === "code" || kind === "json" || kind === "log" || kind === "md" || kind === "bak" || kind === "cert";
}

function isArchiveKind(kind, name) {
  if (kind === "zip" || kind === "rpk" || kind === "apk") return true;
  if (kind === "doc" && ZIP_VIEWABLE_DOC_EXTS[extOf(name)]) return true;
  return false;
}

function isExplicitBinaryFile(name) {
  var low = String(name || "").toLowerCase();
  if (low === "kvstore") return true;
  var ext = extOf(low);
  return !!(
    BIN_EXTS[ext] || DB_EXTS[ext] || FONT_EXTS[ext] || IMG_EXTS[ext] ||
    AUDIO_EXTS[ext] || VIDEO_EXTS[ext] || ZIP_EXTS[ext] || APK_EXTS[ext] || DOC_EXTS[ext]
  );
}

function detectKind(name, isDir) {
  if (isDir) return "dir";
  var low = String(name || "").toLowerCase();
  if (low === "kvstore") return "db";
  var ext = extOf(low);
  if (ext === "rpk") return "rpk";
  if (APK_EXTS[ext]) return "apk";
  if (ZIP_EXTS[ext]) return "zip";
  if (IMG_EXTS[ext]) return "image";
  if (AUDIO_EXTS[ext]) return "audio";
  if (VIDEO_EXTS[ext]) return "video";
  if (DB_EXTS[ext]) return "db";
  if (FONT_EXTS[ext]) return "font";
  if (DOC_EXTS[ext]) return "doc";
  if (CERT_EXTS[ext]) return "cert";
  if (BAK_EXTS[ext]) return "bak";
  if (JSON_EXTS[ext]) return "json";
  if (CODE_EXTS[ext]) return "code";
  if (LOG_EXTS[ext]) return "log";
  if (MD_EXTS[ext]) return "md";
  if (TXT_EXTS[ext]) return "text";
  return "other";
}

function iconForKind(kind) {
  if (kind === "dir") return "/common/img/ic/folder.png";
  if (kind === "code") return "/common/img/ic/file_code.png";
  if (kind === "json") return "/common/img/ic/file_json.png";
  if (kind === "log") return "/common/img/ic/file_log.png";
  if (kind === "md") return "/common/img/ic/file_md.png";
  if (kind === "text") return "/common/img/ic/file_txt.png";
  if (kind === "bak") return "/common/img/ic/file_bak.png";
  if (kind === "image") return "/common/img/ic/file_img.png";
  if (kind === "audio") return "/common/img/ic/file_audio.png";
  if (kind === "video") return "/common/img/ic/file_video.png";
  if (kind === "rpk") return "/common/img/ic/file_rpk.png";
  if (kind === "apk") return "/common/img/ic/file_apk.png";
  if (kind === "zip") return "/common/img/ic/file_zip.png";
  if (kind === "doc") return "/common/img/ic/file_pdf.png";
  if (kind === "db") return "/common/img/ic/file_db.png";
  if (kind === "font") return "/common/img/ic/file_font.png";
  if (kind === "cert") return "/common/img/ic/file_cert.png";
  return "/common/img/ic/file_bin.png";
}

function fmtSize(bytes) {
  var n = Number(bytes || 0);
  if (n <= 0) return "0B";
  if (n < 1024) return n + "B";
  if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + "K";
  return (n / 1048576).toFixed(2) + "M";
}

function isProtectedPath(p) {
  var low = normPath(p).toLowerCase();
  if (low.indexOf("/quickapp/system") >= 0) return true;
  if (low.indexOf("package.json") >= 0) return true;
  if (low.indexOf("com.xtc.") >= 0) return true;
  if (low.indexOf("com.tovi.themestore") >= 0) return true;
  if (low.indexOf(".tovi_sec_lock") >= 0) return true;
  return false;
}

function isSensitiveUploadPath(p) {
  if (isProtectedPath(p)) return true;
  var low = normPath(p).toLowerCase();
  if (low.indexOf("/quickapp/data") >= 0) return true;
  if (low.indexOf("kvstore") >= 0) return true;
  var ext = extOf(baseName(low));
  if (CERT_EXTS[ext] || DB_EXTS[ext] || ext === "env") return true;
  return false;
}

function purgeDirCache(paneKey) {
  if (paneKey) {
    var k = _pk(paneKey);
    if (_paneCaches[k]) {
      _paneCaches[k].names = null;
      _paneCaches[k].sizes = null;
      _paneCaches[k].flags = null;
      delete _paneCaches[k];
    }
    return;
  }
  for (var p in _paneCaches) {
    if (_paneCaches[p]) {
      _paneCaches[p].names = null;
      _paneCaches[p].sizes = null;
      _paneCaches[p].flags = null;
    }
  }
  _paneCaches = {};
}

function hasCachedDir(dirPath, paneKey) {
  var target = normPath(dirPath);
  var c = _paneCaches[_pk(paneKey)];
  return !!(c && c.path === target && c.names);
}

function _setKeepAlive(on) {
  try {
    var pg = toviRequire("perfGuard");
    if (pg && pg.acquireWakeLock && pg.releaseWakeLock) {
      if (on) pg.acquireWakeLock("fileEngine", 150000);
      else pg.releaseWakeLock("fileEngine");
      return;
    }
  } catch (ePg) {}
  if (xtcMod && xtcMod.setAliveWhenScreenOff) {
    var flag = !!on;
    try { xtcMod.setAliveWhenScreenOff({ aliveWhenScreenOff: flag, isAlive: flag, success: function () {}, fail: function () {} }); } catch (e) {}
  }
}

function _buildCompactCache(pk, target, sMode, mySeq, fastMode, recs) {
  var len = recs.length;
  var names = new Array(len);
  var sizes = new Array(len);
  var flags = new Array(len);
  for (var i = 0; i < len; i++) {
    names[i] = recs[i].n;
    sizes[i] = recs[i].s;
    flags[i] = recs[i].f;
  }
  _paneCaches[pk] = {
    path: target,
    prefix: target.charAt(target.length - 1) === "/" ? target : (target + "/"),
    sortMode: sMode,
    seq: mySeq,
    total: len,
    fastMode: !!fastMode,
    names: names,
    sizes: sizes,
    flags: flags
  };
}

function _sortRecs(arr, sMode) {
  var cmp = function (a, b) {
    var an = a.n.toLowerCase();
    var bn = b.n.toLowerCase();
    if (sMode === "size_desc") return (b.s - a.s) || (an < bn ? -1 : (an > bn ? 1 : 0));
    if (sMode === "time_desc") return (b.t - a.t) || (an < bn ? -1 : (an > bn ? 1 : 0));
    if (sMode === "name_desc") return an > bn ? -1 : (an < bn ? 1 : 0);
    return an < bn ? -1 : (an > bn ? 1 : 0);
  };
  try { arr.sort(cmp); } catch (e) {}
  return arr;
}

function _listDRoot(pk, mySeq, sMode, cb) {
  var dirs = [];
  var files = [];
  var seen = {};
  var i;
  for (i = 0; i < D_ROOT_DIRS.length; i++) {
    var dn = D_ROOT_DIRS[i];
    seen[dn] = 1;
    dirs.push({ n: dn, s: 0, t: 0, f: 1 });
  }
  for (i = 0; i < D_ROOT_FILES.length; i++) {
    var fn = D_ROOT_FILES[i];
    seen[fn] = 1;
    files.push({ n: fn, s: 0, t: 0, f: 0 });
  }

  var finished = false;
  function done() {
    if (finished || mySeq !== _paneSeqs[pk]) return;
    finished = true;
    _sortRecs(dirs, sMode);
    _sortRecs(files, sMode);
    var merged = dirs.concat(files);
    _buildCompactCache(pk, "D:/", sMode, mySeq, false, merged);
    cb(true, { total: merged.length, fastMode: false, cached: false, rootFallback: true });
  }

  if (!fileMod || !fileMod.list) { done(); return; }
  var tm = setTimeout(done, 700);
  try {
    fileMod.list({
      uri: "D:/",
      success: function (res) {
        clearTimeout(tm);
        var raw = (res && res.fileList && typeof res.fileList.length === "number") ? res.fileList : [];
        var lim = Math.min(raw.length, 200);
        for (var k = 0; k < lim; k++) {
          var it = raw[k];
          if (!it || !it.uri) continue;
          var nm = baseName(it.uri);
          if (!nm || nm === "." || nm === ".." || seen[nm]) continue;
          seen[nm] = 1;
          var sz = Number(it.length || it.size || 0) || 0;
          var isD = (it.type === "dir" || it.type === 1 || it.isDirectory === true);
          var flg = isD ? 1 : (sz > 0 ? 0 : (isKnownFileExt(extOf(nm)) ? 0 : 3));
          var rec = { n: nm, s: sz > 0 ? sz : 0, t: Number(it.lastModifiedTime || 0) || 0, f: flg };
          if (flg & 1) dirs.push(rec);
          else files.push(rec);
        }
        done();
      },
      fail: function () { clearTimeout(tm); done(); }
    });
  } catch (e0) {
    clearTimeout(tm);
    done();
  }
}

function probeEntrySafeO1(uri, cb) {
  var u = normPath(uri);
  var knownFile = isKnownFileExt(extOf(baseName(u)));
  if (!fileMod) { cb({ isDir: !knownFile, size: 0 }); return; }

  function try1ByteProbe() {
    if (!fileMod.readArrayBuffer) { cb({ isDir: !knownFile, size: 0 }); return; }
    var done2 = false;
    var tm2 = setTimeout(function () { if (!done2) { done2 = true; cb({ isDir: !knownFile, size: 0 }); } }, 800);
    try {
      fileMod.readArrayBuffer({
        uri: u,
        position: 0,
        length: 1,
        success: function (r) {
          if (done2) return;
          done2 = true;
          clearTimeout(tm2);
          var sz = Number((r && (r.size || r.totalSize || (r.buffer && r.buffer.length))) || 0) || 0;
          cb({ isDir: false, size: sz });
        },
        fail: function () {
          if (done2) return;
          done2 = true;
          clearTimeout(tm2);
          if (knownFile && fileMod.readText) {
            try {
              fileMod.readText({
                uri: u,
                encoding: "utf-8",
                length: 64,
                success: function () { cb({ isDir: false, size: 0 }); },
                fail: function () { cb({ isDir: false, size: 0 }); }
              });
              return;
            } catch (eT) {}
          }
          cb({ isDir: !knownFile, size: 0 });
        }
      });
    } catch (e2) {
      if (!done2) { done2 = true; clearTimeout(tm2); cb({ isDir: !knownFile, size: 0 }); }
    }
  }

  if (!fileMod.get) { try1ByteProbe(); return; }
  var done1 = false;
  var tm1 = setTimeout(function () { if (!done1) { done1 = true; try1ByteProbe(); } }, 900);
  try {
    fileMod.get({
      uri: u,
      success: function (r) {
        if (done1) return;
        done1 = true;
        clearTimeout(tm1);
        var tp = r && r.type;
        var len = Number((r && (r.length !== undefined ? r.length : r.size)) || 0) || 0;
        if (tp === "dir" || tp === 1) { cb({ isDir: true, size: 0 }); return; }
        if (len > 0) { cb({ isDir: false, size: len }); return; }
        try1ByteProbe();
      },
      fail: function (err, code) {
        if (done1) return;
        done1 = true;
        clearTimeout(tm1);
        var txt = String(code || "") + " " + String(err || "");
        if (/dir|directory|文件夹|目录|ISDIR|is a directory/i.test(txt)) {
          cb({ isDir: true, size: 0 });
          return;
        }
        try1ByteProbe();
      }
    });
  } catch (e1) {
    if (!done1) { done1 = true; clearTimeout(tm1); try1ByteProbe(); }
  }
}

function loadDirectoryIndex(dirPath, sortMode, force, cb, onScanProgress, paneKey) {
  var pk = _pk(paneKey);
  var target = normPath(dirPath);
  var sMode = String(sortMode || "name_asc");
  var cur = _paneCaches[pk];
  if (!force && cur && cur.path === target && cur.sortMode === sMode && cur.names) {
    cb(true, { total: cur.total, fastMode: cur.fastMode, cached: true });
    return;
  }
  var mySeq = (_paneSeqs[pk] || 0) + 1;
  _paneSeqs[pk] = mySeq;
  purgeDirCache(pk);

  if (target === "D:/") {
    _listDRoot(pk, mySeq, sMode, cb);
    return;
  }

  if (!fileMod || !fileMod.list) {
    cb(false, { error: "当前固件不支持 system.file.list" });
    return;
  }
  _setKeepAlive(true);

  var cands = [target];
  if (target.charAt(target.length - 1) !== "/") {
    cands.push(target + "/");
  } else if (target !== "D:/" && target !== "internal://files/" && target !== "internal://cache/" && target.length > 3) {
    cands.push(target.replace(/\/+$/, ""));
  }

  function onListSuccess(res) {
    if (mySeq !== _paneSeqs[pk]) { _setKeepAlive(false); return; }
    var raw = (res && res.fileList && typeof res.fileList.length === "number") ? res.fileList : [];
    var total = raw.length;
    var fastMode = total > 80;
    var prefix = target.charAt(target.length - 1) === "/" ? target : (target + "/");

    if (fastMode) {
      var names = new Array(total);
      var sizes = new Array(total);
      var flags = new Array(total);
      var writePos = 0;
      var idx = 0;
      var SLICE = 40;

      function pumpHuge() {
        if (mySeq !== _paneSeqs[pk]) { raw = null; names = null; sizes = null; flags = null; _setKeepAlive(false); return; }
        var end = idx + SLICE;
        if (end > total) end = total;
        for (; idx < end; idx++) {
          var it = raw[idx];
          raw[idx] = null;
          if (!it || !it.uri) continue;
          var u = String(it.uri).replace(/\\/g, "/").replace(/\/+$/, "");
          var sl = u.lastIndexOf("/");
          var nm = sl >= 0 ? u.slice(sl + 1) : u;
          if (!nm || nm === "." || nm === "..") continue;
          var sz = Number(it.length || it.size || 0) || 0;
          var explicitDir = (it.type === "dir" || it.type === 1 || it.isDirectory === true);
          var flg = 0;
          if (explicitDir) flg = 1;
          else if (sz > 0) flg = 0;
          else if (isKnownFileExt(extOf(nm))) flg = 2;
          else flg = 3;
          names[writePos] = nm;
          sizes[writePos] = (flg & 1) ? 0 : sz;
          flags[writePos] = flg;
          writePos++;
        }
        if (idx < total) {
          if (onScanProgress && (idx % 160 === 0 || idx === SLICE)) {
            try { onScanProgress(idx, total); } catch (eP) {}
          }
          setTimeout(pumpHuge, 20);
          return;
        }
        raw = null;
        if (writePos < total) {
          names.length = writePos;
          sizes.length = writePos;
          flags.length = writePos;
        }
        _paneCaches[pk] = {
          path: target,
          prefix: prefix,
          sortMode: sMode,
          seq: mySeq,
          total: writePos,
          fastMode: true,
          names: names,
          sizes: sizes,
          flags: flags
        };
        _setKeepAlive(false);
        cb(true, { total: writePos, fastMode: true, cached: false });
      }
      pumpHuge();
      return;
    }

    var dirs = [];
    var files = [];
    for (var i = 0; i < total; i++) {
      var it2 = raw[i];
      if (!it2 || !it2.uri) continue;
      var u2 = String(it2.uri).replace(/\\/g, "/").replace(/\/+$/, "");
      var sl2 = u2.lastIndexOf("/");
      var nm2 = sl2 >= 0 ? u2.slice(sl2 + 1) : u2;
      if (!nm2 || nm2 === "." || nm2 === "..") continue;
      var sz2 = Number(it2.length || it2.size || 0) || 0;
      var mt2 = Number(it2.lastModifiedTime || it2.mtime || 0) || 0;
      var expD = (it2.type === "dir" || it2.type === 1 || it2.isDirectory === true);
      var flg2 = expD ? 1 : (sz2 > 0 ? 0 : (isKnownFileExt(extOf(nm2)) ? 2 : 3));
      var rec2 = { n: nm2, s: (flg2 & 1) ? 0 : sz2, t: mt2, f: flg2 };
      if (flg2 & 1) dirs.push(rec2);
      else files.push(rec2);
    }
    raw = null;
    _sortRecs(dirs, sMode);
    _sortRecs(files, sMode);
    var merged = dirs.concat(files);
    _buildCompactCache(pk, target, sMode, mySeq, false, merged);
    _setKeepAlive(false);
    cb(true, { total: merged.length, fastMode: false, cached: false });
  }

  function finishEmptyDir() {
    if (mySeq !== _paneSeqs[pk]) { _setKeepAlive(false); return; }
    _buildCompactCache(pk, target, sMode, mySeq, false, []);
    _setKeepAlive(false);
    cb(true, { total: 0, fastMode: false, cached: false, emptyByCode: true });
  }

  function handleAllListFailed(lastCode) {
    if (mySeq !== _paneSeqs[pk]) { _setKeepAlive(false); return; }
    var cs = String(lastCode || "");
    var isSoftCode = (cs === "200" || cs === "204" || cs.indexOf("200") >= 0 || cs.indexOf("204") >= 0);
    if (isSoftCode) {
      var checkedGet = false;
      function afterGet(isFileFlag, fileSizeVal, confirmedDir) {
        if (mySeq !== _paneSeqs[pk]) { _setKeepAlive(false); return; }
        if (isFileFlag) {
          _setKeepAlive(false);
          cb(false, { isActuallyFile: true, size: fileSizeVal || 0, error: "此项为文件，正在直接打开" });
          return;
        }
        if (confirmedDir) {
          finishEmptyDir();
          return;
        }
        if (fileMod.access) {
          try {
            fileMod.access({
              uri: target,
              success: function () { finishEmptyDir(); },
              fail: function () {
                _setKeepAlive(false);
                cb(false, { error: "目录为空或固件权限受限(" + (cs || "受限") + ")" });
              }
            });
            return;
          } catch (eAcc) {}
        }
        _setKeepAlive(false);
        cb(false, { error: "目录为空或固件权限受限(" + (cs || "受限") + ")" });
      }
      if (fileMod.get) {
        try {
          fileMod.get({
            uri: target,
            success: function (r) {
              var tp = r && r.type;
              var len = Number((r && (r.length !== undefined ? r.length : r.size)) || 0) || 0;
              if (tp === "dir" || tp === 1) { afterGet(false, 0, true); return; }
              if (len > 0 || tp === "file" || tp === 0) { afterGet(true, len, false); return; }
              afterGet(false, 0, true);
            },
            fail: function () { afterGet(false, 0, false); }
          });
          checkedGet = true;
          return;
        } catch (eGet) {
          checkedGet = false;
        }
      }
      if (!checkedGet) afterGet(false, 0, false);
      return;
    }
    _setKeepAlive(false);
    cb(false, { error: "无法读取目录(" + (cs || "权限受限") + ")" });
  }

  var attempts = [];
  for (var ci = 0; ci < cands.length; ci++) {
    attempts.push({ key: "uri", val: cands[ci] });
  }
  attempts.push({ key: "path", val: target });

  function runAttempt(aIdx, lastErr) {
    if (mySeq !== _paneSeqs[pk]) { _setKeepAlive(false); return; }
    if (aIdx >= attempts.length) {
      handleAllListFailed(lastErr);
      return;
    }
    var a = attempts[aIdx];
    var opts = {
      success: onListSuccess,
      fail: function (err, code) {
        runAttempt(aIdx + 1, String(code || err || lastErr || ""));
      }
    };
    opts[a.key] = a.val;
    try {
      fileMod.list(opts);
    } catch (e0) {
      runAttempt(aIdx + 1, String(e0 || lastErr || ""));
    }
  }
  runAttempt(0, "");
}

function getPageSlice(dirPath, page, pageSize, paneKey) {
  var target = normPath(dirPath);
  var c = _paneCaches[_pk(paneKey)];
  if (!c || c.path !== target || !c.names) {
    return { rows: [], total: 0, totalPages: 1, fastMode: false, cacheMiss: true };
  }
  var ps = Math.max(4, Number(pageSize || 6));
  var tot = c.total;
  var tp = Math.max(1, Math.ceil(Math.max(1, tot) / ps));
  var p = Math.max(1, Math.min(tp, Number(page || 1)));
  var s = (p - 1) * ps;
  var e = Math.min(tot, s + ps);
  var out = [];
  var pfx = c.prefix;
  for (var i = s; i < e; i++) {
    var nm = c.names[i];
    var sz = c.sizes[i];
    var flg = c.flags[i];
    var isD = !!(flg & 1);
    var unc = !!(flg & 2);
    var u = pfx + nm;
    var kind = detectKind(nm, isD);
    var prot = isProtectedPath(u);
    var kLbl = KIND_LABELS[kind] || "文件";
    var subTxt = isD
      ? (prot ? "受保护目录" : "文件夹")
      : (kLbl + (sz > 0 ? (" · " + fmtSize(sz)) : "") + (prot ? " · 锁" : ""));
    out.push({
      uri: u,
      name: nm,
      shortName: nm.length > 13 ? (nm.slice(0, 7) + "…" + nm.slice(-4)) : nm,
      splitName: nm.length > 7 ? (nm.slice(0, 6) + "…") : nm,
      isDir: isD,
      dirUncertain: unc,
      kind: kind,
      size: sz,
      sub: subTxt,
      icon: iconForKind(kind),
      isProt: prot
    });
  }
  return { rows: out, total: tot, totalPages: tp, fastMode: !!c.fastMode, cacheMiss: false };
}

function updateCacheEntryFlag(uri, isDir, size, paneKey) {
  var c = _paneCaches[_pk(paneKey)];
  if (!c || !c.names) return;
  var nm = baseName(uri);
  for (var i = 0; i < c.total; i++) {
    if (c.names[i] === nm) {
      c.flags[i] = isDir ? 1 : 0;
      if (!isDir && size > 0) c.sizes[i] = size;
      break;
    }
  }
}

function statFile(uri, cb) {
  var u = normPath(uri);
  if (!fileMod) { cb(false, null); return; }

  function tryZeroLenProbe(fallbackInfo) {
    if (!fileMod.readArrayBuffer) { cb(!!fallbackInfo, fallbackInfo); return; }
    try {
      fileMod.readArrayBuffer({
        uri: u,
        position: 0,
        length: 0,
        success: function (r) {
          var sz = Number((r && (r.size || r.totalSize || (r.buffer && r.buffer.length))) || 0) || 0;
          cb(true, {
            uri: u,
            name: baseName(u),
            isDir: !!(fallbackInfo && fallbackInfo.isDir),
            size: sz || (fallbackInfo ? fallbackInfo.size : 0),
            mtime: fallbackInfo ? fallbackInfo.mtime : 0
          });
        },
        fail: function () { cb(!!fallbackInfo, fallbackInfo); }
      });
    } catch (e1) { cb(!!fallbackInfo, fallbackInfo); }
  }

  if (!fileMod.get) { tryZeroLenProbe(null); return; }
  var done = false;
  var tm = setTimeout(function () { if (!done) { done = true; tryZeroLenProbe(null); } }, 1500);
  try {
    fileMod.get({
      uri: u,
      success: function (res) {
        if (done) return;
        done = true;
        clearTimeout(tm);
        var rawSz = (res && res.length !== undefined) ? Number(res.length) : ((res && res.size !== undefined) ? Number(res.size) : 0);
        if (isNaN(rawSz) || rawSz < 0) rawSz = 0;
        var info = {
          uri: u,
          name: baseName(u),
          isDir: !!(res && (res.type === "dir" || res.type === 1)),
          size: rawSz,
          mtime: Number((res && res.lastModifiedTime) || 0)
        };
        if (rawSz > 0 || info.isDir) cb(true, info);
        else tryZeroLenProbe(info);
      },
      fail: function () {
        if (done) return;
        done = true;
        clearTimeout(tm);
        tryZeroLenProbe(null);
      }
    });
  } catch (e) {
    if (!done) { done = true; clearTimeout(tm); tryZeroLenProbe(null); }
  }
}

function _bytesToUtf8Safe(u8) {
  var out = "";
  var i = 0;
  var n = u8.length;
  while (i < n) {
    var c = u8[i++];
    if (c < 128) {
      out += (c >= 32 || c === 9 || c === 10 || c === 13) ? String.fromCharCode(c) : ".";
    } else if ((c & 0xE0) === 0xC0 && i < n) {
      var c2 = u8[i++] & 63;
      out += String.fromCharCode(((c & 31) << 6) | c2);
    } else if ((c & 0xF0) === 0xE0 && i + 1 < n) {
      var b2 = u8[i++] & 63;
      var b3 = u8[i++] & 63;
      out += String.fromCharCode(((c & 15) << 12) | (b2 << 6) | b3);
    } else if ((c & 0xF8) === 0xF0 && i + 2 < n) {
      var d2 = u8[i++] & 63;
      var d3 = u8[i++] & 63;
      var d4 = u8[i++] & 63;
      var cp = (((c & 7) << 18) | (d2 << 12) | (d3 << 6) | d4) - 0x10000;
      if (cp >= 0 && cp <= 0xFFFFF) out += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF));
      else out += "?";
    } else {
      out += "?";
    }
  }
  return out;
}

function _utf8ToBytes(str) {
  var s = String(str || "");
  var out = [];
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63));
    else out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
  }
  return new Uint8Array(out);
}

function _looksBinary(u8) {
  if (!u8 || u8.length === 0) return false;
  var lim = Math.min(u8.length, 64);
  var bad = 0;
  for (var i = 0; i < lim; i++) {
    var c = u8[i];
    if (c === 0) return true;
    if (c < 32 && c !== 9 && c !== 10 && c !== 13) bad++;
  }
  return (bad / lim) > 0.25;
}

function _looksBinaryText(str) {
  var s = String(str || "");
  if (!s.length) return false;
  var lim = Math.min(s.length, 96);
  var bad = 0;
  for (var i = 0; i < lim; i++) {
    var c = s.charCodeAt(i);
    if (c === 0) return true;
    if (c < 32 && c !== 9 && c !== 10 && c !== 13) bad++;
  }
  return (bad / lim) > 0.25;
}

function detectMagicHeader(u8) {
  if (!u8 || u8.length < 4) return "未知/空文件";
  var b0 = u8[0], b1 = u8[1], b2 = u8[2], b3 = u8[3];
  if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4E && b3 === 0x47) return "PNG 图像";
  if (b0 === 0xFF && b1 === 0xD8 && b2 === 0xFF) return "JPEG 图像";
  if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46 && b3 === 0x38) return "GIF 动图";
  if (b0 === 0x52 && b1 === 0x49 && b2 === 0x46 && b3 === 0x46) return "RIFF (WEBP/WAV/AVI)";
  if (b0 === 0x50 && b1 === 0x4B && (b2 === 0x03 || b2 === 0x05)) return "ZIP / RPK / APK 压缩包";
  if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) return "PDF 文档";
  if (b0 === 0x7F && b1 === 0x45 && b2 === 0x4C && b3 === 0x46) return "ELF 可执行/动态库";
  if (b0 === 0x49 && b1 === 0x44 && b2 === 0x33) return "MP3 音频 (ID3)";
  if (b0 === 0x4F && b1 === 0x67 && b2 === 0x67 && b3 === 0x53) return "OGG 音频";
  if (u8.length >= 16 && b0 === 0x53 && b1 === 0x51 && b2 === 0x4C && b3 === 0x69) {
    var pgSz = u8.length >= 18 ? ((u8[16] << 8) | u8[17]) : 0;
    return "SQLite3 数据库" + (pgSz ? (" (页=" + pgSz + "B)") : "");
  }
  if (b0 === 0x00 && b1 === 0x01 && b2 === 0x00 && b3 === 0x00) {
    var nt = u8.length >= 6 ? ((u8[4] << 8) | u8[5]) : 0;
    return "TrueType 字体 (TTF" + (nt ? (" · " + nt + "表") : "") + ")";
  }
  if (b0 === 0x4F && b1 === 0x54 && b2 === 0x54 && b3 === 0x4F) return "OpenType 字体 (OTF)";
  if (u8.length >= 8 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) return "MP4 / M4A 媒体";
  if (!_looksBinary(u8)) return "纯文本 / UTF-8 数据";
  return "二进制数据 (BIN)";
}

function _toU8(buf) {
  if (!buf) return new Uint8Array(0);
  if (buf instanceof Uint8Array) return buf;
  try { return new Uint8Array(buf); } catch (e) { return new Uint8Array(0); }
}

function _readTextBounded(u, maxLen, cb, knownTotalSz) {
  var cap = Math.min(Number(maxLen || TEXT_READ_CAP), MAX_EDIT_BYTES);
  if (!fileMod || !fileMod.readText) { cb(false, "", "no_readText"); return; }
  var canBare = !knownTotalSz || knownTotalSz <= MAX_SAFE_BARE_READ_BYTES;
  var tries = [
    { uri: u, encoding: "utf-8", length: cap }
  ];
  if (canBare) {
    tries.push({ uri: u, encoding: "utf-8" });
    tries.push({ uri: u });
    tries.push({ path: u, encoding: "utf-8" });
  } else {
    tries.push({ path: u, encoding: "utf-8", length: cap });
  }
  function step(idx, lastErr) {
    if (idx >= tries.length) { cb(false, "", String(lastErr || "")); return; }
    var opt = tries[idx];
    var callObj = {
      success: function (r) {
        var raw = String((r && (r.text !== undefined ? r.text : r.result)) || "");
        cb(true, raw.length > cap ? raw.slice(0, cap) : raw, "");
      },
      fail: function (e1, c1) {
        step(idx + 1, String(c1 || e1 || lastErr || ""));
      }
    };
    if (opt.uri !== undefined) callObj.uri = opt.uri;
    if (opt.path !== undefined) callObj.path = opt.path;
    if (opt.encoding !== undefined) callObj.encoding = opt.encoding;
    if (opt.length !== undefined) callObj.length = opt.length;
    try {
      fileMod.readText(callObj);
    } catch (ex) {
      step(idx + 1, String(ex || lastErr || ""));
    }
  }
  step(0, "");
}

function _readSliceBytes(u, pos, wantLen, totalSz, cb) {
  if (!fileMod || !fileMod.readArrayBuffer) { cb(false, null, "固件不支持二进制读取"); return; }
  if (totalSz > 0 && pos >= totalSz) { cb(true, new Uint8Array(0), "", totalSz); return; }
  var safeWant = Math.min(wantLen, 16384);
  var reqLen = totalSz > 0 ? Math.min(safeWant, totalSz - pos) : safeWant;
  if (reqLen <= 0) { cb(true, new Uint8Array(0), "", totalSz); return; }

  function checkEmptyFileFallback(lastErr) {
    var es = String(lastErr || "");
    if (pos === 0 && (es === "204" || es === "200" || es.indexOf("204") >= 0 || es.indexOf("200") >= 0) && fileMod.access) {
      try {
        fileMod.access({
          uri: u,
          success: function () { cb(true, new Uint8Array(0), "", 0); },
          fail: function () { cb(false, null, "code=" + (es || "err")); }
        });
        return;
      } catch (eAcc) {}
    }
    cb(false, null, "code=" + (es || "err"));
  }

  function tryBareIfKnownSmall(lastErr) {
    if (pos === 0 && (totalSz <= 0 || totalSz <= MAX_SAFE_BARE_READ_BYTES)) {
      try {
        fileMod.readArrayBuffer({
          uri: u,
          success: function (res2) {
            var full = _toU8(res2 && res2.buffer);
            var end2 = Math.min(full.length, pos + safeWant);
            var sl = pos < full.length ? full.subarray(pos, end2) : new Uint8Array(0);
            cb(true, sl, "", full.length);
          },
          fail: function (e2, c2) { checkEmptyFileFallback(c2 || e2 || lastErr); }
        });
        return;
      } catch (ex2) {}
    }
    checkEmptyFileFallback(lastErr);
  }

  function tryShrinkProbe(steps, idx, lastErr) {
    if (idx >= steps.length) { tryBareIfKnownSmall(lastErr); return; }
    var tryLen = steps[idx];
    if (tryLen >= reqLen) { tryShrinkProbe(steps, idx + 1, lastErr); return; }
    try {
      fileMod.readArrayBuffer({
        uri: u,
        position: pos,
        length: tryLen,
        success: function (r) {
          var u8 = _toU8(r && r.buffer);
          cb(true, u8, "", totalSz || u8.length);
        },
        fail: function (eS, cS) { tryShrinkProbe(steps, idx + 1, cS || eS || lastErr); }
      });
    } catch (exS) { tryShrinkProbe(steps, idx + 1, lastErr); }
  }

  try {
    fileMod.readArrayBuffer({
      uri: u,
      position: pos,
      length: reqLen,
      success: function (res) {
        var u8 = _toU8(res && res.buffer);
        var reportedSz = Number((res && (res.size || res.totalSize)) || 0) || 0;
        cb(true, u8, "", totalSz || reportedSz || u8.length);
      },
      fail: function (err, code) {
        var ec = String(code || err || "");
        if (totalSz <= 0 && pos === 0) tryShrinkProbe([4096, 1024, 256, 64, 16, 1], 0, ec);
        else tryBareIfKnownSmall(ec);
      }
    });
  } catch (ex) {
    tryBareIfKnownSmall(String(ex));
  }
}

function readEditableText(uri, knownSizeOrCb, maybeCb) {
  var cb = typeof knownSizeOrCb === "function" ? knownSizeOrCb : maybeCb;
  var knownSz = typeof knownSizeOrCb === "number" ? knownSizeOrCb : 0;
  var u = normPath(uri);
  var nm = baseName(u);
  var MAX_EDIT_LINES = 1200;

  if (isExplicitBinaryFile(nm)) {
    cb(true, {
      editable: false,
      isBinaryIntercept: true,
      magic: (KIND_LABELS[detectKind(nm, false)] || "二进制") + "(." + (extOf(nm) || "bin") + ")",
      totalSize: knownSz
    });
    return;
  }

  function finishEditable(rawTxt, realSz, maybeTruncated) {
    if (_looksBinaryText(rawTxt)) {
      cb(true, {
        editable: false,
        isBinaryIntercept: true,
        magic: "二进制数据 (BIN)",
        totalSize: realSz
      });
      return;
    }
    var byteLen = _utf8ToBytes(rawTxt).length;
    var effSz = Math.max(realSz || 0, byteLen);
    if (maybeTruncated || effSz > MAX_EDIT_BYTES) {
      cb(true, {
        editable: false,
        tooLarge: true,
        totalSize: effSz,
        reason: "文件超过 16KB 上限，已切为安全分页只读"
      });
      return;
    }
    var eol = (rawTxt.indexOf("\r\n") >= 0) ? "\r\n" : "\n";
    var displayTxt = rawTxt;
    var prettyJson = false;
    if ((extOf(nm) === "json" || nm.toLowerCase() === "manifest.json") && rawTxt.length > 0 && rawTxt.length <= 6144) {
      var rawLines = rawTxt.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
      if (rawLines.length <= 2) {
        try {
          var parsed = JSON.parse(rawTxt);
          displayTxt = JSON.stringify(parsed, null, 2);
          prettyJson = true;
        } catch (eJ) {}
      }
    }
    var norm = displayTxt.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var lines = norm.length > 0 ? norm.split("\n") : [""];
    if (lines.length > MAX_EDIT_LINES) {
      cb(true, {
        editable: false,
        tooLarge: true,
        totalSize: effSz,
        reason: "超过 1200 行，已切为分页只读防卡顿"
      });
      return;
    }
    cb(true, {
      editable: true,
      lines: lines,
      lineCount: lines.length,
      totalSize: effSz,
      eol: eol,
      prettyJson: prettyJson
    });
  }

  statFile(u, function (sok, info) {
    var totalSz = (sok && info && info.size > 0) ? info.size : (knownSz > 0 ? knownSz : 0);
    if (totalSz > MAX_EDIT_BYTES) {
      cb(true, {
        editable: false,
        tooLarge: true,
        totalSize: totalSz,
        reason: "文件超过 16KB 上限，已切为安全分页只读"
      });
      return;
    }
    _readTextBounded(u, MAX_EDIT_BYTES, function (okT, txtT, errT) {
      if (okT) {
        var trunc = (totalSz <= 0 && txtT.length >= MAX_EDIT_BYTES);
        finishEditable(txtT, totalSz || txtT.length, trunc);
        return;
      }
      _readSliceBytes(u, 0, MAX_EDIT_BYTES, totalSz, function (okB, u8, errB, knownTot) {
        if (!okB) {
          if (sok && info && !info.isDir && Number(info.size || 0) === 0) {
            finishEditable("", 0, false);
            return;
          }
          cb(false, { error: "无法读取(" + (errT || errB || "权限受限") + ")" });
          return;
        }
        var realSz2 = knownTot || totalSz || (u8 ? u8.length : 0);
        if (u8 && u8.length > 0 && _looksBinary(u8)) {
          cb(true, {
            editable: false,
            isBinaryIntercept: true,
            magic: detectMagicHeader(u8),
            totalSize: realSz2
          });
          return;
        }
        var trunc2 = (totalSz <= 0 && u8 && u8.length >= MAX_EDIT_BYTES);
        finishEditable(_bytesToUtf8Safe(u8 || new Uint8Array(0)), realSz2, trunc2);
      });
    }, totalSz);
  });
}

function readTextSlice(uri, pageIdx, knownSizeOrCb, maybeCb) {
  var cb = typeof knownSizeOrCb === "function" ? knownSizeOrCb : maybeCb;
  var knownSz = typeof knownSizeOrCb === "number" ? knownSizeOrCb : 0;
  var u = normPath(uri);
  var p = Math.max(0, Number(pageIdx || 0));
  var nm = baseName(u);

  if (p === 0 && isExplicitBinaryFile(nm)) {
    cb(true, {
      isBinaryIntercept: true,
      magic: (KIND_LABELS[detectKind(nm, false)] || "二进制") + "(." + (extOf(nm) || "bin") + ")",
      totalSize: knownSz,
      text: "",
      page: 0,
      totalPages: 1,
      hasMore: true,
      canEdit: false
    });
    return;
  }

  statFile(u, function (sok, info) {
    var totalSz = (sok && info && info.size > 0) ? info.size : (knownSz > 0 ? knownSz : 0);
    var pos = p * TEXT_PAGE_BYTES;

    if (p === 0) {
      _readTextBounded(u, TEXT_READ_CAP, function (okT, txtT, errT) {
        if (okT) {
          var realSz = totalSz || txtT.length;
          var displayTxt = txtT;
          if ((extOf(nm) === "json" || nm.toLowerCase() === "manifest.json") && txtT.length <= 6144) {
            try {
              var parsed = JSON.parse(txtT);
              displayTxt = JSON.stringify(parsed, null, 2);
            } catch (eJ) {}
          }
          var chunk = displayTxt.slice(0, TEXT_PAGE_BYTES);
          var hasMore = (displayTxt.length > TEXT_PAGE_BYTES) || (totalSz > TEXT_PAGE_BYTES);
          var tp = Math.max(1, Math.ceil(Math.max(realSz, displayTxt.length, 1) / TEXT_PAGE_BYTES));
          cb(true, {
            text: chunk,
            fullText: (realSz <= MAX_EDIT_BYTES && txtT.length <= TEXT_PAGE_BYTES) ? txtT : "",
            page: 0,
            totalPages: tp,
            totalSize: realSz,
            hasMore: hasMore,
            canEdit: realSz > 0 && realSz <= TEXT_PAGE_BYTES
          });
          return;
        }
        _readSliceBytes(u, 0, TEXT_PAGE_BYTES, totalSz, function (okB, u8, errB, knownTot) {
          if (!okB) { cb(false, { error: "无法读取(" + (errT || errB || "权限受限") + ")" }); return; }
          var realSz2 = knownTot || totalSz || (u8 ? u8.length : 0);
          if (u8 && u8.length > 0 && _looksBinary(u8)) {
            cb(true, {
              isBinaryIntercept: true,
              magic: detectMagicHeader(u8),
              totalSize: realSz2,
              text: "",
              page: 0,
              totalPages: Math.max(1, Math.ceil(realSz2 / HEX_PAGE_BYTES)),
              hasMore: realSz2 > HEX_PAGE_BYTES,
              canEdit: false
            });
            return;
          }
          var txt2 = _bytesToUtf8Safe(u8 || new Uint8Array(0));
          cb(true, {
            text: txt2,
            fullText: (realSz2 <= TEXT_PAGE_BYTES) ? txt2 : "",
            page: 0,
            totalPages: Math.max(1, Math.ceil(Math.max(realSz2, 1) / TEXT_PAGE_BYTES)),
            totalSize: realSz2,
            hasMore: realSz2 > (u8 ? u8.length : 0),
            canEdit: realSz2 > 0 && realSz2 <= TEXT_PAGE_BYTES
          });
        });
      }, totalSz);
      return;
    }

    _readSliceBytes(u, pos, TEXT_PAGE_BYTES, totalSz, function (okB2, u8, errB2, knownTot2) {
      if (okB2) {
        var realSz3 = knownTot2 || totalSz || (pos + (u8 ? u8.length : 0));
        cb(true, {
          text: _bytesToUtf8Safe(u8 || new Uint8Array(0)),
          fullText: "",
          page: p,
          totalPages: Math.max(p + 1, Math.ceil(Math.max(realSz3, 1) / TEXT_PAGE_BYTES)),
          totalSize: realSz3,
          hasMore: realSz3 > pos + (u8 ? u8.length : 0),
          canEdit: false
        });
        return;
      }
      if (pos < TEXT_READ_CAP) {
        _readTextBounded(u, TEXT_READ_CAP, function (okT2, txtT2) {
          if (!okT2) { cb(false, { error: "翻页读取失败(" + (errB2 || "") + ")" }); return; }
          var slice = txtT2.slice(pos, pos + TEXT_PAGE_BYTES);
          cb(true, {
            text: slice || "(已到文本末尾)",
            fullText: "",
            page: p,
            totalPages: Math.max(p + 1, Math.ceil(Math.max(txtT2.length, 1) / TEXT_PAGE_BYTES)),
            totalSize: totalSz || txtT2.length,
            hasMore: pos + TEXT_PAGE_BYTES < txtT2.length,
            canEdit: false
          });
        });
        return;
      }
      cb(false, { error: "翻页读取失败(" + (errB2 || "") + ")" });
    });
  });
}

function _formatHexResult(u8, pos, p, realTot) {
  var totalPages = realTot > 0 ? Math.max(1, Math.ceil(realTot / HEX_PAGE_BYTES)) : (p + 1);
  var magic = p === 0 ? detectMagicHeader(u8) : "";
  var hexDigits = "0123456789ABCDEF";
  var lines = [];
  for (var off = 0; off < u8.length; off += 8) {
    var addr = (pos + off).toString(16).toUpperCase();
    while (addr.length < 4) addr = "0" + addr;
    var hx = "";
    var asc = "";
    for (var j = 0; j < 8; j++) {
      if (off + j < u8.length) {
        var b = u8[off + j];
        hx += hexDigits.charAt((b >> 4) & 15) + hexDigits.charAt(b & 15) + " ";
        asc += (b >= 32 && b <= 126) ? String.fromCharCode(b) : ".";
      } else {
        hx += "   ";
      }
    }
    lines.push(addr + " " + hx + asc);
  }
  return {
    text: lines.join("\n") || "(空文件)",
    lines: lines.length ? lines : ["(空文件)"],
    magic: magic,
    page: p,
    totalPages: totalPages,
    totalSize: realTot,
    hasMore: realTot > 0 ? (pos + u8.length < realTot) : (u8.length >= HEX_PAGE_BYTES)
  };
}

function readHexSlice(uri, pageIdx, knownSizeOrCb, maybeCb) {
  var cb = typeof knownSizeOrCb === "function" ? knownSizeOrCb : maybeCb;
  var knownSz = typeof knownSizeOrCb === "number" ? knownSizeOrCb : 0;
  var u = normPath(uri);
  var p = Math.max(0, Number(pageIdx || 0));
  statFile(u, function (sok, info) {
    var totalSz = (sok && info && info.size > 0) ? info.size : (knownSz > 0 ? knownSz : 0);
    var pos = p * HEX_PAGE_BYTES;
    _readSliceBytes(u, pos, HEX_PAGE_BYTES, totalSz, function (ok, u8, errMsg, knownTotal) {
      if (ok) {
        var realTot = knownTotal || totalSz || (u8 ? u8.length : 0);
        cb(true, _formatHexResult(u8 || new Uint8Array(0), pos, p, realTot));
        return;
      }
      if (pos < 2048) {
        _readTextBounded(u, 2048, function (okT, txtT) {
          if (okT) {
            var allB = _utf8ToBytes(txtT);
            var sl = pos < allB.length ? allB.subarray(pos, Math.min(allB.length, pos + HEX_PAGE_BYTES)) : new Uint8Array(0);
            cb(true, _formatHexResult(sl, pos, p, totalSz || allB.length));
            return;
          }
          cb(false, { error: "二进制读取失败(" + (errMsg || "权限受限") + ")" });
        });
        return;
      }
      cb(false, { error: "二进制读取失败(" + (errMsg || "权限受限") + ")" });
    });
  });
}

function restoreBackupSafe(bakUri, dangerUnlocked, cb) {
  var src = normPath(bakUri);
  if (!/\.bak$/i.test(src)) { cb(false, "不是 .bak 备份文件"); return; }
  var dst = src.slice(0, src.length - 4);
  if (!dst) { cb(false, "无法识别还原目标"); return; }
  if (isProtectedPath(dst) && !dangerUnlocked) {
    cb(false, "目标为受保护系统文件，请先在右上角开启高危解锁");
    return;
  }
  copyFileSafe(src, dst, dangerUnlocked, function (ok, msg) {
    if (ok) purgeDirCache();
    cb(ok, ok ? ("已还原至 " + baseName(dst)) : msg);
  });
}

function prepareAudioPlayUri(uri, cb) {
  var u = normPath(uri);
  if (u.indexOf("internal://") === 0 || !fileMod || !fileMod.copy) {
    cb(u, "");
    return;
  }
  var fn = baseName(u).replace(/[^A-Za-z0-9._-]/g, "_") || ("track_" + Date.now() + ".mp3");
  var dst = "internal://cache/tovi_play_" + fn;
  ensureDir("internal://cache", function () {
    try {
      fileMod.copy({
        srcUri: u,
        dstUri: dst,
        success: function () { cb(dst, dst); },
        fail: function () { cb(u, ""); }
      });
    } catch (e) { cb(u, ""); }
  });
}

function playVideoNative(uri, cb) {
  if (!mediaMod || !mediaMod.playVideo) {
    if (cb) cb(false, "当前固件不支持原生视频播放");
    return;
  }
  try {
    mediaMod.playVideo({
      src: normPath(uri),
      playcount: 1,
      success: function () { if (cb) cb(true, ""); },
      fail: function (err, code) { if (cb) cb(false, "视频播放失败(" + String(code || err || "") + ")"); }
    });
  } catch (e) {
    if (cb) cb(false, "视频播放异常");
  }
}

function saveTextWithBackup(uri, newText, dangerUnlocked, cb) {
  var u = normPath(uri);
  if (isProtectedPath(u) && !dangerUnlocked) {
    cb(false, "受保护系统文件禁止修改，请在菜单开启高危解锁");
    return;
  }
  var txt = String(newText === undefined || newText === null ? "" : newText);
  var bytes = _utf8ToBytes(txt);
  if (bytes.length > MAX_EDIT_BYTES * 2) {
    cb(false, "保存内容超过 32KB 保护上限");
    return;
  }
  if (!fileMod || (!fileMod.writeText && !fileMod.writeArrayBuffer)) { cb(false, "固件不支持写入文件"); return; }
  function doWrite(bakMsg) {
    if (fileMod.writeArrayBuffer) {
      fileMod.writeArrayBuffer({
        uri: u,
        buffer: bytes,
        success: function () { cb(true, bakMsg ? "已保存(原文件已备份.bak)" : "已保存"); },
        fail: function (err, code) {
          if (fileMod.writeText) {
            fileMod.writeText({
              uri: u,
              text: txt,
              success: function () { cb(true, bakMsg ? "已保存(原文件已备份.bak)" : "已保存"); },
              fail: function (e2, c2) { cb(false, "保存失败(" + String(c2 || e2 || code || "") + ")"); }
            });
          } else {
            cb(false, "保存失败(" + String(code || err || "") + ")");
          }
        }
      });
      return;
    }
    fileMod.writeText({
      uri: u,
      text: txt,
      success: function () { cb(true, bakMsg ? "已保存(原文件已备份.bak)" : "已保存"); },
      fail: function (err, code) { cb(false, "保存失败(" + String(code || err || "") + ")"); }
    });
  }
  if (fileMod.copy) {
    try {
      fileMod.copy({
        srcUri: u,
        dstUri: u + ".bak",
        success: function () { doWrite(true); },
        fail: function () { doWrite(false); }
      });
      return;
    } catch (e0) {}
  }
  doWrite(false);
}

function ensureDir(dirUri, cb) {
  var d = normPath(dirUri);
  if (!fileMod || !fileMod.mkdir) { cb(); return; }
  if (!fileMod.access) {
    try { fileMod.mkdir({ uri: d, recursive: true, success: function () { cb(); }, fail: function () { cb(); } }); } catch (e) { cb(); }
    return;
  }
  fileMod.access({
    uri: d,
    success: function () { cb(); },
    fail: function () {
      try {
        fileMod.mkdir({ uri: d, recursive: true, success: function () { cb(); }, fail: function () { cb(); } });
      } catch (e) { cb(); }
    }
  });
}

function copyFileSafe(srcUri, dstUri, dangerUnlocked, cb) {
  var s = normPath(srcUri);
  var d = normPath(dstUri);
  if (isProtectedPath(d) && !dangerUnlocked) { cb(false, "目标位于受保护系统目录，已拦截"); return; }
  if (!fileMod || !fileMod.copy) { cb(false, "固件不支持 file.copy"); return; }
  fileMod.copy({
    srcUri: s,
    dstUri: d,
    success: function () { cb(true, "复制成功"); },
    fail: function (err, code) { cb(false, "复制失败(" + String(code || err || "") + ")"); }
  });
}

function moveOrRenameSafe(srcUri, dstUri, dangerUnlocked, cb) {
  var s = normPath(srcUri);
  var d = normPath(dstUri);
  if ((isProtectedPath(s) || isProtectedPath(d)) && !dangerUnlocked) {
    cb(false, "受保护系统路径禁止移动或重命名");
    return;
  }
  if (!fileMod) { cb(false, "固件不支持移动/重命名"); return; }
  if (fileMod.move) {
    fileMod.move({
      srcUri: s,
      dstUri: d,
      success: function () { purgeDirCache(); cb(true, "操作成功"); },
      fail: function () {
        if (fileMod.copy && fileMod.delete) {
          fileMod.copy({
            srcUri: s,
            dstUri: d,
            success: function () {
              fileMod.delete({ uri: s, complete: function () { purgeDirCache(); cb(true, "操作成功"); } });
            },
            fail: function (e2, c2) { cb(false, "操作失败(" + String(c2 || e2 || "") + ")"); }
          });
        } else {
          cb(false, "操作失败");
        }
      }
    });
    return;
  }
  cb(false, "固件不支持移动/重命名");
}

function deleteSafe(uri, isDir, dangerUnlocked, cb) {
  var u = normPath(uri);
  if (isProtectedPath(u) && !dangerUnlocked) {
    cb(false, "受保护系统目录/文件禁止删除！如需操作请先开启高危解锁");
    return;
  }
  if (!fileMod) { cb(false, "固件不支持删除"); return; }
  if (isDir && fileMod.rmdir) {
    fileMod.rmdir({
      uri: u,
      recursive: true,
      success: function () { purgeDirCache(); cb(true, "已删除文件夹"); },
      fail: function (err, code) { cb(false, "删除失败(" + String(code || err || "") + ")"); }
    });
    return;
  }
  if (fileMod.delete) {
    fileMod.delete({
      uri: u,
      success: function () { purgeDirCache(); cb(true, "已删除文件"); },
      fail: function (err, code) { cb(false, "删除失败(" + String(code || err || "") + ")"); }
    });
    return;
  }
  cb(false, "当前固件不支持删除接口");
}

function createEntrySafe(dirPath, name, isDir, dangerUnlocked, cb) {
  var clean = String(name || "").replace(/[\\/:*?"<>|]/g, "").replace(/^\s+|\s+$/g, "");
  if (!clean) { cb(false, "名称不能为空"); return; }
  var target = joinPath(dirPath, clean);
  if (isProtectedPath(target) && !dangerUnlocked) { cb(false, "受保护系统目录禁止新建"); return; }
  if (isDir) {
    fileMod.mkdir({
      uri: target,
      recursive: true,
      success: function () { purgeDirCache(); cb(true, "文件夹已创建"); },
      fail: function (err, code) { cb(false, "创建失败(" + String(code || err || "") + ")"); }
    });
  } else {
    saveTextWithBackup(target, "Tovi Play 文件工作台创建", dangerUnlocked, function (ok, msg) {
      if (ok) purgeDirCache();
      cb(ok, ok ? "文件已创建" : msg);
    });
  }
}

function _parseZipTailBuffer(b, pos, totalSz, cb) {
  if (!b || b.length < 22) { cb(false, { error: "读取压缩包尾部失败" }); return; }
  function u16(o) { return (b[o] | (b[o + 1] << 8)) & 0xFFFF; }
  function u32(o) { return ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0); }
  var eocd = -1;
  for (var i = b.length - 22; i >= 0; i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4B && b[i + 2] === 0x05 && b[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) { cb(false, { error: "非有效 ZIP 格式(未找到目录尾)" }); return; }
  var totalEntries = u16(eocd + 10);
  var cdSize = u32(eocd + 12);
  var cdOff = u32(eocd + 16);
  var relOff = cdOff - pos;
  if (relOff < 0 || relOff >= b.length) {
    cb(true, { totalSize: totalSz, totalEntries: totalEntries, entries: [], truncatedToc: true });
    return;
  }
  var entries = [];
  var cur = relOff;
  var lim = Math.min(b.length, relOff + cdSize);
  while (cur + 46 <= lim && entries.length < 120) {
    if (b[cur] !== 0x50 || b[cur + 1] !== 0x4B || b[cur + 2] !== 0x01 || b[cur + 3] !== 0x02) break;
    var compSz = u32(cur + 20);
    var rawSz = u32(cur + 24);
    var nameLen = u16(cur + 28);
    var extraLen = u16(cur + 30);
    var cmtLen = u16(cur + 32);
    if (cur + 46 + nameLen > b.length) break;
    var nm = _bytesToUtf8Safe(b.subarray(cur + 46, cur + 46 + nameLen));
    var isD = nm.length > 0 && nm.charAt(nm.length - 1) === "/";
    entries.push({ name: nm, isDir: isD, size: rawSz, compSize: compSz, sizeTxt: isD ? "目录" : fmtSize(rawSz) });
    cur += 46 + nameLen + extraLen + cmtLen;
  }
  cb(true, {
    totalSize: totalSz,
    totalEntries: totalEntries || entries.length,
    entries: entries,
    truncatedToc: totalEntries > entries.length
  });
}

function readZipDirectoryTail(zipUri, cb) {
  var u = normPath(zipUri);
  if (!fileMod || !fileMod.readArrayBuffer) { cb(false, { error: "固件不支持读取压缩包" }); return; }
  statFile(u, function (sok, info) {
    var totalSz = (sok && info) ? info.size : 0;
    if (totalSz < 22) { cb(false, { error: "文件过小或无法获取大小，可点右上角直接尝试原生解压" }); return; }
    var readLen = Math.min(totalSz, ZIP_TAIL_BYTES);
    var pos = totalSz - readLen;
    fileMod.readArrayBuffer({
      uri: u,
      position: pos,
      length: readLen,
      success: function (res) {
        var b = _toU8(res && res.buffer);
        _parseZipTailBuffer(b, pos, totalSz, cb);
      },
      fail: function (err, code) {
        if (totalSz <= MAX_SAFE_BARE_READ_BYTES) {
          fileMod.readArrayBuffer({
            uri: u,
            success: function (r2) { _parseZipTailBuffer(_toU8(r2 && r2.buffer), 0, totalSz, cb); },
            fail: function (e2, c2) { cb(false, { error: "读取压缩包失败(" + String(c2 || e2 || "") + ")" }); }
          });
        } else {
          cb(false, { error: "读取压缩包尾部失败(" + String(code || err || "") + ")" });
        }
      }
    });
  });
}

function extractArchiveSafe(zipUri, dstDir, dangerUnlocked, onProg, cb) {
  var src = normPath(zipUri);
  var dst = normPath(dstDir);
  if (isProtectedPath(dst) && !dangerUnlocked) {
    cb(false, "目标路径位于受保护系统目录，已拦截解压");
    return;
  }
  statFile(src, function (sok, info) {
    var sz = (sok && info) ? info.size : 0;
    rpkInst.checkInstallSpace(sz, function (sp) {
      if (!sp.ok) { cb(false, sp.error); return; }
      _setKeepAlive(true);
      function done(ok, msg) {
        _setKeepAlive(false);
        purgeDirCache();
        cb(ok, msg);
      }
      ensureDir(dst, function () {
        if (zipMod && zipMod.decompress) {
          if (onProg) onProg(35, "原生 C++ 引擎零内存解压中...");
          try {
            zipMod.decompress({
              srcUri: src,
              dstUri: dst + "/",
              success: function () {
                if (onProg) onProg(100, "解压完成");
                done(true, "已解压至 " + dst);
              },
              fail: function () { _extractJsFallback(src, dst, sz, onProg, done); }
            });
            return;
          } catch (e0) {}
        }
        _extractJsFallback(src, dst, sz, onProg, done);
      });
    });
  });
}

function _extractJsFallback(src, dst, sz, onProg, done) {
  if (sz <= 0 || sz > MAX_JS_UNZIP_BYTES) {
    done(false, "压缩包体积未知或超 2MB 且无原生解压引擎，为防 OOM 死机已拦截");
    return;
  }
  if (!fileMod || !fileMod.readArrayBuffer || !fileMod.writeArrayBuffer) {
    done(false, "固件缺少二进制读写接口");
    return;
  }
  if (onProg) onProg(15, "读取压缩包(防崩溃模式)...");
  fileMod.readArrayBuffer({
    uri: src,
    success: function (res) {
      var u8 = _toU8(res && res.buffer);
      if (!u8 || u8.length < 22) { done(false, "压缩包损坏或为空"); return; }
      var z = null;
      try { z = miniUnzip.unzip(u8); } catch (e1) { done(false, "解压失败: " + String(e1.message || e1)); return; }
      u8 = null;
      var files = [];
      for (var i = 0; i < z.names.length; i++) {
        var n = z.names[i];
        if (!n || n.charAt(n.length - 1) === "/" || n.indexOf("..") >= 0) continue;
        files.push(n);
      }
      var fails = 0;
      function writeNext(k) {
        if (k >= files.length) {
          done(fails === 0, fails === 0 ? ("已解压 " + files.length + " 个文件至 " + dst) : ("部分失败(" + fails + "个)"));
          return;
        }
        var rel = files[k];
        var pct = Math.min(98, 20 + Math.round((k / Math.max(1, files.length)) * 78));
        if (onProg && (k === 0 || k % 3 === 0 || k === files.length - 1)) onProg(pct, "写入 " + (k + 1) + "/" + files.length);
        var outPath = joinPath(dst, rel);
        var par = parentPath(outPath);
        var bytes = null;
        try { bytes = z.readBytes(rel); } catch (e2) {}
        if (!bytes) { fails++; setTimeout(function () { writeNext(k + 1); }, 80); return; }
        ensureDir(par, function () {
          fileMod.writeArrayBuffer({
            uri: outPath,
            buffer: bytes,
            success: function () { bytes = null; setTimeout(function () { writeNext(k + 1); }, 80); },
            fail: function () { bytes = null; fails++; setTimeout(function () { writeNext(k + 1); }, 80); }
          });
        });
      }
      writeNext(0);
    },
    fail: function (err, code) { done(false, "读取压缩包失败(" + String(code || err || "") + ")"); }
  });
}

function _u8ToB64(u8) {
  var C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var out = [];
  var s = "";
  var i = 0;
  var n = u8.length;
  while (i < n) {
    var b0 = u8[i++];
    var b1 = i < n ? u8[i++] : -1;
    var b2 = i < n ? u8[i++] : -1;
    s += C.charAt(b0 >> 2) +
         C.charAt(((b0 & 3) << 4) | (b1 >= 0 ? (b1 >> 4) : 0)) +
         (b1 >= 0 ? C.charAt(((b1 & 15) << 2) | (b2 >= 0 ? (b2 >> 6) : 0)) : "=") +
         (b2 >= 0 ? C.charAt(b2 & 63) : "=");
    if (s.length >= 2048) { out.push(s); s = ""; }
  }
  if (s) out.push(s);
  return out.join("");
}

function uploadEphemeral(srcUri, isDir, onProg, cb) {
  var src = normPath(srcUri);
  var origName = baseName(src);
  var sensitive = isSensitiveUploadPath(src);
  var cancelled = false;
  var tempZip = "";
  var handle = {
    cancel: function () {
      cancelled = true;
      cleanupTemp();
    }
  };

  function cleanupTemp() {
    _setKeepAlive(false);
    if (tempZip && fileMod && fileMod.delete) {
      try { fileMod.delete({ uri: tempZip }); } catch (e) {}
      tempZip = "";
    }
  }
  function finish(ok, dataOrErr) {
    cleanupTemp();
    if (cancelled) { cb(false, "已取消上传"); return; }
    cb(ok, dataOrErr);
  }
  function emit(pct, txt) {
    if (!cancelled && onProg) { try { onProg(pct, txt); } catch (e) {} }
  }

  _setKeepAlive(true);

  function proceedFile(fileUri, upName) {
    if (cancelled) { finish(false, "已取消"); return; }
    statFile(fileUri, function (sok, info) {
      var sz = (sok && info) ? info.size : 0;
      if (sz <= 0) { finish(false, "文件为空或无法获取大小"); return; }
      if (sz > MAX_UPLOAD_BYTES) { finish(false, "文件超过 15MB 闪传上限(" + fmtSize(sz) + ")"); return; }
      if (sz > 2 * 1024 * 1024 && reqMod && reqMod.upload) {
        _uploadNativeMultipart(fileUri, upName, src, sensitive, sz, emit, function (okM, resM) {
          if (okM || cancelled) { finish(okM, resM); return; }
          _uploadChunked(fileUri, upName, src, sensitive, sz, function () { return cancelled; }, emit, finish);
        });
      } else {
        _uploadChunked(fileUri, upName, src, sensitive, sz, function () { return cancelled; }, emit, finish);
      }
    });
  }

  if (isDir) {
    if (!miniZip || !miniZip.packFolderToLocalRpk) {
      finish(false, "当前版本暂不支持打包文件夹");
      return handle;
    }
    tempZip = "internal://cache/tovi_drop_" + Date.now() + ".zip";
    emit(5, "正在打包文件夹(防崩溃节流)...");
    miniZip.packFolderToLocalRpk(src, tempZip, function (cur, tot, label) {
      if (cancelled) return;
      var p = (tot > 0) ? Math.round((cur / tot) * 35) : 10;
      emit(Math.min(35, Math.max(5, p)), label ? ("打包 " + String(label).slice(0, 14)) : "打包中...");
    }, function (errZ, outUri) {
      if (errZ || !outUri || cancelled) { finish(false, errZ || "文件夹打包失败"); return; }
      proceedFile(outUri, origName + ".zip");
    });
  } else {
    proceedFile(src, origName);
  }
  return handle;
}

function packFolderToZip(srcDir, dstZipUri, dangerUnlocked, onProg, cb) {
  var src = normPath(srcDir);
  var dst = normPath(dstZipUri);
  if (isProtectedPath(dst) && !dangerUnlocked) { cb(false, "目标位于受保护系统目录，已拦截"); return; }
  if (!miniZip || !miniZip.packFolderToLocalRpk) { cb(false, "不支持本地打包"); return; }
  _setKeepAlive(true);
  miniZip.packFolderToLocalRpk(src, dst, function (cur, tot, label) {
    if (onProg) {
      var pct = tot > 0 ? Math.min(96, Math.round((cur / tot) * 95)) : 12;
      onProg(pct, tot > 0 ? ("打包 " + cur + "/" + tot) : (label || "扫描目录..."));
    }
  }, function (err, outUri, totalBytes) {
    _setKeepAlive(false);
    purgeDirCache();
    if (err || !outUri) cb(false, String(err || "打包失败"));
    else {
      if (onProg) onProg(100, "打包完成");
      cb(true, "已打包 " + fmtSize(totalBytes) + " -> " + baseName(dst));
    }
  });
}

function _uploadNativeMultipart(fileUri, upName, srcPath, sensitive, sz, emit, done) {
  emit(20, "C++ 原生高速通道上传中(" + fmtSize(sz) + ")...");
  cache.getApiBase(function (base) {
    cache.getPref("tovi_watch_token", "", function (tok) {
      var hdr = { "X-Tovi-Client": "watch" };
      if (tok) hdr["X-Watch-Token"] = tok;
      try {
        reqMod.upload({
          url: String(base || cache.DEFAULT_API_BASE).replace(/\/+$/, "") + "/api/v1/ephemeral/upload",
          header: hdr,
          files: [{ uri: fileUri, name: "file", filename: upName, type: "application/octet-stream" }],
          data: [
            { name: "filename", value: upName },
            { name: "sourcePath", value: srcPath },
            { name: "sensitive", value: sensitive ? "1" : "0" }
          ],
          success: function (res) {
            emit(96, "服务端校验落盘...");
            var parsed = null;
            try { parsed = typeof res.data === "string" ? JSON.parse(res.data) : res.data; } catch (e) {}
            if (parsed && parsed.ok) { emit(100, "上传完成"); done(true, parsed); }
            else done(false, (parsed && parsed.error) || "原生上传返回异常");
          },
          fail: function (err, code) { done(false, "原生上传失败(" + String(code || err || "") + ")"); }
        });
      } catch (e0) { done(false, String(e0)); }
    });
  });
}

function _uploadChunked(fileUri, upName, srcPath, sensitive, totalSz, isCancelled, emit, done) {
  if (!fileMod || !fileMod.readArrayBuffer) { done(false, "固件不支持分片读取"); return; }
  var CHUNK = 64 * 1024;
  emit(8, "初始化安全分片上传...");
  api.fetchJson("/api/v1/ephemeral/chunk-init", {
    method: "POST",
    body: { filename: upName, sourcePath: srcPath, totalSize: totalSz, sensitive: !!sensitive }
  }, function (ok0, res0, err0) {
    if (isCancelled()) { done(false, "已取消"); return; }
    if (!ok0 || !res0 || !res0.ok || !res0.stageId) {
      done(false, api.humanError(res0, err0, "初始化上传失败"));
      return;
    }
    var stageId = String(res0.stageId);
    var offset = 0;

    function sendNext() {
      if (isCancelled()) { done(false, "已取消"); return; }
      if (offset >= totalSz) {
        emit(96, "合并校验并生成30分钟倒计时...");
        api.fetchJson("/api/v1/ephemeral/commit", {
          method: "POST",
          body: { stageId: stageId }
        }, function (okC, resC, errC) {
          if (okC && resC && resC.ok) { emit(100, "上传完成"); done(true, resC); }
          else done(false, api.humanError(resC, errC, "提交文件失败"));
        });
        return;
      }
      var len = Math.min(CHUNK, totalSz - offset);
      var pct = Math.min(94, 10 + Math.round((offset / Math.max(1, totalSz)) * 84));
      emit(pct, "上传中 " + fmtSize(offset) + "/" + fmtSize(totalSz));
      fileMod.readArrayBuffer({
        uri: fileUri,
        position: offset,
        length: len,
        success: function (r) {
          if (isCancelled()) { done(false, "已取消"); return; }
          var u8 = _toU8(r && r.buffer);
          if (!u8 || u8.length === 0) { done(false, "分片读取异常"); return; }
          var b64 = _u8ToB64(u8);
          var adv = u8.length;
          u8 = null;
          api.fetchJson("/api/v1/ephemeral/chunk", {
            method: "POST",
            body: { stageId: stageId, dataBase64: b64 }
          }, function (okA, resA, errA) {
            b64 = null;
            if (!okA || !resA || !resA.ok) { done(false, api.humanError(resA, errA, "分片上传中断")); return; }
            offset += adv;
            setTimeout(sendNext, 25);
          });
        },
        fail: function (err, code) { done(false, "分片读取失败(" + String(code || err || "") + ")"); }
      });
    }
    sendNext();
  });
}

module.exports = {
  QUICK_ROOTS: QUICK_ROOTS,
  D_ROOT_DIRS: D_ROOT_DIRS,
  KIND_LABELS: KIND_LABELS,
  MAX_UPLOAD_BYTES: MAX_UPLOAD_BYTES,
  MAX_EDIT_BYTES: MAX_EDIT_BYTES,
  MAX_SAFE_IMAGE_BYTES: MAX_SAFE_IMAGE_BYTES,
  normPath: normPath,
  parentPath: parentPath,
  baseName: baseName,
  joinPath: joinPath,
  extOf: extOf,
  isTextKind: isTextKind,
  isArchiveKind: isArchiveKind,
  detectKind: detectKind,
  iconForKind: iconForKind,
  fmtSize: fmtSize,
  isProtectedPath: isProtectedPath,
  isSensitiveUploadPath: isSensitiveUploadPath,
  purgeDirCache: purgeDirCache,
  hasCachedDir: hasCachedDir,
  loadDirectoryIndex: loadDirectoryIndex,
  getPageSlice: getPageSlice,
  updateCacheEntryFlag: updateCacheEntryFlag,
  probeEntrySafeO1: probeEntrySafeO1,
  statFile: statFile,
  detectMagicHeader: detectMagicHeader,
  readEditableText: readEditableText,
  readTextSlice: readTextSlice,
  readHexSlice: readHexSlice,
  restoreBackupSafe: restoreBackupSafe,
  prepareAudioPlayUri: prepareAudioPlayUri,
  playVideoNative: playVideoNative,
  saveTextWithBackup: saveTextWithBackup,
  ensureDir: ensureDir,
  copyFileSafe: copyFileSafe,
  moveOrRenameSafe: moveOrRenameSafe,
  deleteSafe: deleteSafe,
  createEntrySafe: createEntrySafe,
  readZipDirectoryTail: readZipDirectoryTail,
  extractArchiveSafe: extractArchiveSafe,
  packFolderToZip: packFolderToZip,
  uploadEphemeral: uploadEphemeral
};
