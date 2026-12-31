// Pure ES5 Ultra-Fast Binary ZIP Packer (Local Binary Write + Single C++ Upload, with 96KB Chunked Fallback)
var fileMod = null;
try {
  var _fm = $app_require$("@app-module/system.file");
  fileMod = _fm && _fm.default ? _fm.default : _fm;
} catch (e) {}

var B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var CRC_TABLE = (function () {
  var t = [];
  var i, j, c;
  for (i = 0; i < 256; i++) {
    c = i;
    for (j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[i] = c >>> 0;
  }
  return t;
})();

var KNOWN_FILE_EXT_RE = /\.(js|json|png|jpg|jpeg|webp|gif|css|txt|svg|ttf|otf|sfon|mp3|wav|aac|bin|rpk|xml|html|htm|dat|ico|bmp|ux|map)$/i;

function crc32UpdateAsync(u8, cb) {
  var c = 0xFFFFFFFF;
  var pos = 0;
  var n = u8.length;
  var SLICE = 65536; // 64KB per tick: 4x faster than 16KB while keeping UI smooth
  if (n <= SLICE) {
    for (; pos < n; pos++) {
      c = CRC_TABLE[(c ^ u8[pos]) & 0xFF] ^ (c >>> 8);
    }
    cb((c ^ 0xFFFFFFFF) >>> 0);
    return;
  }
  function step() {
    var end = pos + SLICE;
    if (end > n) end = n;
    for (; pos < end; pos++) {
      c = CRC_TABLE[(c ^ u8[pos]) & 0xFF] ^ (c >>> 8);
    }
    if (pos < n) {
      setTimeout(step, 0);
    } else {
      cb((c ^ 0xFFFFFFFF) >>> 0);
    }
  }
  step();
}

function u8ToBase64(u8) {
  var parts = [];
  var chunk = "";
  var i = 0;
  var n = u8.length;
  var b0, b1, b2;
  while (i < n) {
    b0 = u8[i++];
    b1 = i < n ? u8[i++] : -1;
    b2 = i < n ? u8[i++] : -1;
    chunk +=
      B64_CHARS.charAt(b0 >> 2) +
      B64_CHARS.charAt(((b0 & 3) << 4) | (b1 >= 0 ? (b1 >> 4) : 0)) +
      (b1 >= 0 ? B64_CHARS.charAt(((b1 & 15) << 2) | (b2 >= 0 ? (b2 >> 6) : 0)) : "=") +
      (b2 >= 0 ? B64_CHARS.charAt(b2 & 63) : "=");
    if (chunk.length >= 2048) {
      parts.push(chunk);
      chunk = "";
    }
  }
  if (chunk) parts.push(chunk);
  return parts.join("");
}

function utf8Bytes(str) {
  var s = String(str || "");
  var out = [];
  var i, c;
  for (i = 0; i < s.length; i++) {
    c = s.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63));
    else out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
  }
  return out;
}

function normSlash(p) {
  return String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/");
}

function relFromBase(rawUri, baseNorm) {
  var u = normSlash(rawUri).replace(/\/+$/, "");
  var b = normSlash(baseNorm).replace(/\/+$/, "");
  var uLow = u.toLowerCase();
  var bLow = b.toLowerCase();
  var rel = u;
  if (uLow.indexOf(bLow + "/") === 0) {
    rel = u.slice(b.length + 1);
  } else if (uLow.indexOf(bLow) === 0) {
    rel = u.slice(b.length);
  }
  rel = rel.replace(/^\/+/, "");
  return rel;
}

function readWholeFileU8(uri, maxBytes, cb) {
  if (!fileMod || !fileMod.readArrayBuffer) {
    cb("系统不支持二进制文件读取", null);
    return;
  }
  var limit = maxBytes || 6291456;
  var CHUNK = 131072; // 128KB binary read slices
  var parts = [];
  var total = 0;
  var pos = 0;
  var guard = 0;

  function step() {
    if (guard++ > 400) {
      cb("文件读取超时", null);
      return;
    }
    try {
      fileMod.readArrayBuffer({
        uri: uri,
        position: pos,
        length: CHUNK,
        success: function (res) {
          var buf = res && res.buffer;
          var u8 = buf ? (buf instanceof Uint8Array ? buf : new Uint8Array(buf)) : null;
          if (!u8 || !u8.length) {
            finish();
            return;
          }
          if (total + u8.length > limit) {
            cb("文件超过上限", null);
            return;
          }
          parts.push(u8);
          total += u8.length;
          pos += u8.length;
          if (u8.length < CHUNK) finish();
          else setTimeout(step, 0);
        },
        fail: function (err, code) {
          if (total > 0) finish();
          else cb("读取失败(" + (code || "?") + ")", null);
        }
      });
    } catch (e) {
      cb("读取异常", null);
    }
  }

  function finish() {
    if (parts.length === 1) {
      cb(null, parts[0]);
      return;
    }
    var merged = new Uint8Array(total);
    var off = 0;
    var i;
    for (i = 0; i < parts.length; i++) {
      merged.set(parts[i], off);
      off += parts[i].length;
    }
    cb(null, merged);
  }

  step();
}

function streamFileChunks(uri, chunkSize, onChunk, onDone) {
  if (!fileMod || !fileMod.readArrayBuffer) {
    onDone("系统不支持二进制读取");
    return;
  }
  var CH = chunkSize || 98304; // 96KB chunks
  var pos = 0;
  var idx = 0;
  var guard = 0;

  function next() {
    if (guard++ > 800) {
      onDone("分片读取超限");
      return;
    }
    try {
      fileMod.readArrayBuffer({
        uri: uri,
        position: pos,
        length: CH,
        success: function (res) {
          var buf = res && res.buffer;
          var u8 = buf ? (buf instanceof Uint8Array ? buf : new Uint8Array(buf)) : null;
          if (!u8 || !u8.length) {
            if (idx === 0) onDone("文件为空");
            else onDone(null);
            return;
          }
          var b64 = u8ToBase64(u8);
          var isFirst = idx === 0;
          idx++;
          pos += u8.length;
          var more = u8.length >= CH;
          var tries = 0;
          function sendAttempt() {
            onChunk(b64, isFirst, pos, function (err) {
              if (err) {
                if (tries < 2) {
                  tries++;
                  setTimeout(sendAttempt, 400);
                  return;
                }
                onDone(err);
                return;
              }
              if (!more) onDone(null);
              else setTimeout(next, 0);
            });
          }
          sendAttempt();
        },
        fail: function (err, code) {
          if (idx > 0) onDone(null);
          else onDone("读取失败(" + (code || "?") + ")");
        }
      });
    } catch (e) {
      onDone("读取异常");
    }
  }
  next();
}

// Fast XTC recursive directory walk: skips slow file.list probe on known file extensions!
function collectFolderFiles(rootUri, cb) {
  if (!fileMod || !fileMod.list) {
    cb("系统不支持目录遍历", []);
    return;
  }
  var baseNorm = normSlash(rootUri).replace(/\/+$/, "");
  var queue = [String(rootUri || "").replace(/[\\/]+$/, "")];
  var results = [];
  var visitedDirs = 0;
  var seen = {};

  function probeIsDir(uri, done) {
    var settled = false;
    var tm = setTimeout(function () {
      if (!settled) { settled = true; done(false, null); }
    }, 600);
    try {
      fileMod.list({
        uri: uri,
        success: function (r) {
          if (settled) return;
          settled = true;
          clearTimeout(tm);
          done(true, (r && r.fileList) ? r.fileList : []);
        },
        fail: function () {
          if (settled) return;
          settled = true;
          clearTimeout(tm);
          done(false, null);
        }
      });
    } catch (e) {
      if (!settled) { settled = true; clearTimeout(tm); done(false, null); }
    }
  }

  function processList(list, afterDir) {
    var i = 0;
    function handleOne() {
      if (i >= list.length) { afterDir(); return; }
      var ent = list[i++] || {};
      var u = String(ent.uri || "");
      if (!u) { handleOne(); return; }
      var rel = relFromBase(u, baseNorm);
      if (!rel || rel.indexOf("..") >= 0 || seen[rel]) { handleOne(); return; }
      var sz = Number(ent.length || 0);
      if (ent.type === "dir") {
        seen[rel] = true;
        queue.push(u);
        handleOne();
        return;
      }
      if (sz > 0 || KNOWN_FILE_EXT_RE.test(rel)) {
        seen[rel] = true;
        results.push({ uri: u, rel: rel, size: sz });
        handleOne();
        return;
      }
      probeIsDir(u, function (isD, subList) {
        seen[rel] = true;
        if (isD) {
          if (subList && subList.length) {
            processList(subList, function () { setTimeout(handleOne, 0); });
            return;
          }
        } else {
          results.push({ uri: u, rel: rel, size: 0 });
        }
        setTimeout(handleOne, 0);
      });
    }
    handleOne();
  }

  function popNext() {
    if (!queue.length || visitedDirs > 120) {
      cb(null, results);
      return;
    }
    var cur = queue.shift();
    visitedDirs++;
    try {
      fileMod.list({
        uri: cur,
        success: function (res) {
          var list = (res && res.fileList) ? res.fileList : [];
          processList(list, function () { setTimeout(popNext, 0); });
        },
        fail: function () { setTimeout(popNext, 0); }
      });
    } catch (e) {
      setTimeout(popNext, 0);
    }
  }

  popNext();
}

function writeU16(arr, off, v) {
  arr[off] = v & 0xFF;
  arr[off + 1] = (v >>> 8) & 0xFF;
}

function writeU32(arr, off, v) {
  arr[off] = v & 0xFF;
  arr[off + 1] = (v >>> 8) & 0xFF;
  arr[off + 2] = (v >>> 16) & 0xFF;
  arr[off + 3] = (v >>> 24) & 0xFF;
}

function buildCentralTail(records, cdOffset) {
  var cdLen = 0;
  var i, r, j;
  for (i = 0; i < records.length; i++) cdLen += 46 + records[i].nb.length;
  var tail = new Uint8Array(cdLen + 22);
  var cur = 0;
  for (i = 0; i < records.length; i++) {
    r = records[i];
    writeU32(tail, cur, 0x02014B50);
    writeU16(tail, cur + 4, 20);
    writeU16(tail, cur + 6, 20);
    writeU16(tail, cur + 8, 0);
    writeU16(tail, cur + 10, 0);
    writeU16(tail, cur + 12, 0);
    writeU16(tail, cur + 14, 0x21);
    writeU32(tail, cur + 16, r.crc);
    writeU32(tail, cur + 20, r.size);
    writeU32(tail, cur + 24, r.size);
    writeU16(tail, cur + 28, r.nb.length);
    writeU16(tail, cur + 30, 0);
    writeU16(tail, cur + 32, 0);
    writeU16(tail, cur + 34, 0);
    writeU16(tail, cur + 36, 0);
    writeU32(tail, cur + 38, 0);
    writeU32(tail, cur + 42, r.lhOff);
    for (j = 0; j < r.nb.length; j++) tail[cur + 46 + j] = r.nb[j];
    cur += 46 + r.nb.length;
  }
  writeU32(tail, cur, 0x06054B50);
  writeU16(tail, cur + 4, 0);
  writeU16(tail, cur + 6, 0);
  writeU16(tail, cur + 8, records.length);
  writeU16(tail, cur + 10, records.length);
  writeU32(tail, cur + 12, cdLen);
  writeU32(tail, cur + 16, cdOffset);
  writeU16(tail, cur + 20, 0);
  return tail;
}

// FAST PATH: Pack folder directly into a local binary .rpk file (ZERO Base64, ready for single C++ system.request.upload!)
function packFolderToLocalRpk(rootUri, outUri, onProgress, onDone) {
  if (!fileMod || !fileMod.writeArrayBuffer) {
    onDone("no_writeArrayBuffer", null, 0);
    return;
  }
  if (onProgress) onProgress(0, 0, "极速扫描目录...");

  function startPack() {
    collectFolderFiles(rootUri, function (err, files) {
      if (err || !files || !files.length) {
        onDone(err || "应用目录为空或无权读取", null, 0);
        return;
      }
      var records = [];
      var idx = 0;
      var offset = 0;
      var writePos = 0;
      var BUF_LIMIT = 131072; // Flush 128KB binary blocks to flash for max write speed
      var pending = [];
      var pendingLen = 0;
      var lastProgTs = 0;

      function emitProg(cur, tot, label, force) {
        if (!onProgress) return;
        var now = Date.now();
        if (!force && (now - lastProgTs) < 200) return;
        lastProgTs = now;
        onProgress(cur, tot, label);
      }

      function flushToDisk(force, cbFlush) {
        if (!pendingLen || (!force && pendingLen < BUF_LIMIT)) {
          cbFlush(null);
          return;
        }
        var merged;
        if (pending.length === 1) {
          merged = pending[0];
        } else {
          merged = new Uint8Array(pendingLen);
          var p = 0;
          for (var k = 0; k < pending.length; k++) {
            merged.set(pending[k], p);
            p += pending[k].length;
          }
        }
        pending = [];
        pendingLen = 0;
        var posNow = writePos;
        writePos += merged.length;
        try {
          fileMod.writeArrayBuffer({
            uri: outUri,
            buffer: merged,
            position: posNow,
            success: function () { cbFlush(null); },
            fail: function (e, c) { cbFlush("写入失败(" + (c || e || "?") + ")"); }
          });
        } catch (ex) {
          cbFlush("写入异常");
        }
      }

      function nextFile() {
        if (idx >= files.length) {
          var tail = buildCentralTail(records, offset);
          pending.push(tail);
          pendingLen += tail.length;
          flushToDisk(true, function (ferr) {
            if (ferr) onDone(ferr, null, 0);
            else onDone(null, outUri, writePos);
          });
          return;
        }
        var f = files[idx++];
        emitProg(idx, files.length, f.rel, idx === 1 || idx === files.length);
        readWholeFileU8(f.uri, 6291456, function (rerr, data) {
          if (rerr || !data) {
            setTimeout(nextFile, 0);
            return;
          }
          var nb = utf8Bytes(f.rel);
          crc32UpdateAsync(data, function (crc) {
            var lh = new Uint8Array(30 + nb.length);
            writeU32(lh, 0, 0x04034B50);
            writeU16(lh, 4, 20);
            writeU16(lh, 6, 0);
            writeU16(lh, 8, 0);
            writeU16(lh, 10, 0);
            writeU16(lh, 12, 0x21);
            writeU32(lh, 14, crc);
            writeU32(lh, 18, data.length);
            writeU32(lh, 22, data.length);
            writeU16(lh, 26, nb.length);
            writeU16(lh, 28, 0);
            for (var j = 0; j < nb.length; j++) lh[30 + j] = nb[j];
            records.push({ nb: nb, crc: crc, size: data.length, lhOff: offset });
            offset += lh.length + data.length;
            pending.push(lh);
            pending.push(data);
            pendingLen += lh.length + data.length;
            if (pendingLen >= BUF_LIMIT) {
              flushToDisk(false, function (aerr) {
                if (aerr) { onDone(aerr, null, 0); return; }
                setTimeout(nextFile, 0);
              });
            } else {
              nextFile();
            }
          });
        });
      }
      nextFile();
    });
  }

  // Delete stale temp archive before packing
  if (fileMod.delete) {
    try {
      fileMod.delete({ uri: outUri, success: startPack, fail: startPack });
      return;
    } catch (e0) {}
  }
  startPack();
}

// FALLBACK PATH: 96KB-buffered STORE ZIP streamer with per-chunk retry
function streamFolderAsRpkChunks(rootUri, onProgress, onChunk, onDone) {
  if (onProgress) onProgress(0, 0, "扫描应用目录...");
  collectFolderFiles(rootUri, function (err, files) {
    if (err || !files || !files.length) {
      onDone(err || "应用目录为空或无权读取");
      return;
    }
    var records = [];
    var idx = 0;
    var offset = 0;
    var isFirstChunk = true;
    var FLUSH_BYTES = 98304; // 96KB chunks: 3x fewer HTTP round-trips!
    var pendingParts = [];
    var pendingLen = 0;
    var lastProgTs = 0;

    function emitProg(cur, tot, label, force) {
      if (!onProgress) return;
      var now = Date.now();
      if (!force && (now - lastProgTs) < 220) return;
      lastProgTs = now;
      onProgress(cur, tot, label);
    }

    function flushBuffer(force, cbFlush) {
      if (!pendingLen || (!force && pendingLen < FLUSH_BYTES)) {
        cbFlush(null);
        return;
      }
      var merged = new Uint8Array(pendingLen);
      var pos = 0;
      for (var k = 0; k < pendingParts.length; k++) {
        merged.set(pendingParts[k], pos);
        pos += pendingParts[k].length;
      }
      pendingParts = [];
      pendingLen = 0;

      var sOff = 0;
      function sendSlice() {
        if (sOff >= merged.length) { cbFlush(null); return; }
        var end = Math.min(merged.length, sOff + FLUSH_BYTES);
        var sub = (sOff === 0 && end === merged.length) ? merged : merged.subarray(sOff, end);
        var b64 = u8ToBase64(sub);
        var firstFlag = isFirstChunk;
        isFirstChunk = false;
        sOff = end;
        var tries = 0;
        function attempt() {
          onChunk(b64, firstFlag, function (cerr) {
            if (cerr) {
              if (tries < 2) { tries++; setTimeout(attempt, 400); return; }
              cbFlush(cerr);
              return;
            }
            setTimeout(sendSlice, 0);
          });
        }
        attempt();
      }
      sendSlice();
    }

    function appendAndMaybeFlush(u8, cbAppend) {
      if (u8 && u8.length) {
        pendingParts.push(u8);
        pendingLen += u8.length;
      }
      if (pendingLen >= FLUSH_BYTES) flushBuffer(false, cbAppend);
      else cbAppend(null);
    }

    function nextFile() {
      if (idx >= files.length) {
        var tail = buildCentralTail(records, offset);
        pendingParts.push(tail);
        pendingLen += tail.length;
        flushBuffer(true, function (ferr) { onDone(ferr); });
        return;
      }
      var f = files[idx++];
      emitProg(idx, files.length, f.rel, idx === 1 || idx === files.length);
      readWholeFileU8(f.uri, 6291456, function (rerr, data) {
        if (rerr || !data) {
          setTimeout(nextFile, 0);
          return;
        }
        var nb = utf8Bytes(f.rel);
        crc32UpdateAsync(data, function (crc) {
          var lh = new Uint8Array(30 + nb.length);
          writeU32(lh, 0, 0x04034B50);
          writeU16(lh, 4, 20);
          writeU16(lh, 6, 0);
          writeU16(lh, 8, 0);
          writeU16(lh, 10, 0);
          writeU16(lh, 12, 0x21);
          writeU32(lh, 14, crc);
          writeU32(lh, 18, data.length);
          writeU32(lh, 22, data.length);
          writeU16(lh, 26, nb.length);
          writeU16(lh, 28, 0);
          for (var j = 0; j < nb.length; j++) lh[30 + j] = nb[j];
          records.push({ nb: nb, crc: crc, size: data.length, lhOff: offset });
          offset += lh.length + data.length;
          pendingParts.push(lh);
          pendingLen += lh.length;
          appendAndMaybeFlush(data, function (aerr) {
            if (aerr) { onDone(aerr); return; }
            setTimeout(nextFile, 0);
          });
        });
      });
    }

    nextFile();
  });
}

module.exports = {
  u8ToBase64: u8ToBase64,
  readWholeFileU8: readWholeFileU8,
  streamFileChunks: streamFileChunks,
  collectFolderFiles: collectFolderFiles,
  packFolderToLocalRpk: packFolderToLocalRpk,
  streamFolderAsRpkChunks: streamFolderAsRpkChunks
};
