// Pure ES5 Zero-Dependency ZIP/RPK Unpacker (STORE=0 & DEFLATE=8) for XTC ACE Lite watches
function readU16(b, p) {
  return (b[p] | (b[p + 1] << 8)) & 0xffff;
}

function readU32(b, p) {
  return ((b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0);
}

function utf8Decode(bytes) {
  var out = "";
  var i = 0;
  var n = bytes.length;
  var c, c2, c3, c4, cp;
  while (i < n) {
    c = bytes[i++];
    if (c < 128) {
      out += String.fromCharCode(c);
    } else if (c < 224) {
      c2 = bytes[i++] & 63;
      out += String.fromCharCode(((c & 31) << 6) | c2);
    } else if (c < 240) {
      c2 = bytes[i++] & 63;
      c3 = bytes[i++] & 63;
      out += String.fromCharCode(((c & 15) << 12) | (c2 << 6) | c3);
    } else {
      c2 = bytes[i++] & 63;
      c3 = bytes[i++] & 63;
      c4 = bytes[i++] & 63;
      cp = (((c & 7) << 18) | (c2 << 12) | (c3 << 6) | c4) - 65536;
      out += String.fromCharCode(55296 + (cp >> 10), 56320 + (cp & 1023));
    }
  }
  return out;
}

var LEN_BASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
var LEN_EXTRA = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
var DIST_BASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
var DIST_EXTRA = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
var CL_ORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

function buildHuff(lengths, maxSym) {
  var count = [];
  var i, bits, code = 0;
  for (i = 0; i <= 15; i++) count[i] = 0;
  var maxLen = 0;
  for (i = 0; i < maxSym; i++) {
    var l = lengths[i] || 0;
    if (l > 0) {
      count[l]++;
      if (l > maxLen) maxLen = l;
    }
  }
  var nextCode = [];
  for (bits = 1; bits <= 15; bits++) {
    code = (code + count[bits - 1]) << 1;
    nextCode[bits] = code;
  }
  var table = {};
  for (i = 0; i < maxSym; i++) {
    var len = lengths[i] || 0;
    if (len > 0) {
      var c = nextCode[len]++;
      table[(len << 16) | c] = i;
    }
  }
  return { table: table, maxLen: maxLen };
}

var FIXED_LIT = null;
var FIXED_DIST = null;
function ensureFixed() {
  if (FIXED_LIT) return;
  var ll = [];
  var i;
  for (i = 0; i <= 143; i++) ll[i] = 8;
  for (i = 144; i <= 255; i++) ll[i] = 9;
  for (i = 256; i <= 279; i++) ll[i] = 7;
  for (i = 280; i <= 287; i++) ll[i] = 8;
  FIXED_LIT = buildHuff(ll, 288);
  var dl = [];
  for (i = 0; i < 32; i++) dl[i] = 5;
  FIXED_DIST = buildHuff(dl, 32);
}

function inflateRaw(src, expectedSize) {
  ensureFixed();
  var pos = 0;
  var bitBuf = 0;
  var bitCnt = 0;
  var srcLen = src.length;
  var outCap = Math.max(expectedSize || 1024, 256);
  var out = new Uint8Array(outCap);
  var outPos = 0;

  function ensureCap(need) {
    if (outPos + need <= out.length) return;
    var nextLen = out.length * 2;
    while (nextLen < outPos + need) nextLen *= 2;
    var nb = new Uint8Array(nextLen);
    nb.set(out.subarray(0, outPos), 0);
    out = nb;
  }

  function needBits(n) {
    while (bitCnt < n) {
      if (pos >= srcLen) throw new Error("unexpected eof");
      bitBuf |= (src[pos++] << bitCnt);
      bitCnt += 8;
    }
  }

  function readBits(n) {
    if (n === 0) return 0;
    needBits(n);
    var v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  }

  function decodeSym(huff) {
    var code = 0;
    var maxL = huff.maxLen;
    var tbl = huff.table;
    for (var len = 1; len <= maxL; len++) {
      needBits(1);
      code = (code << 1) | (bitBuf & 1);
      bitBuf >>>= 1;
      bitCnt -= 1;
      var sym = tbl[(len << 16) | code];
      if (sym !== undefined) return sym;
    }
    throw new Error("bad huffman code");
  }

  var bfinal = 0;
  while (!bfinal) {
    bfinal = readBits(1);
    var btype = readBits(2);
    if (btype === 0) {
      bitBuf = 0;
      bitCnt = 0;
      if (pos + 4 > srcLen) throw new Error("bad stored block");
      var slen = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      if (pos + slen > srcLen) throw new Error("truncated stored block");
      ensureCap(slen);
      for (var s = 0; s < slen; s++) {
        out[outPos++] = src[pos++];
      }
    } else if (btype === 1 || btype === 2) {
      var litHuff = FIXED_LIT;
      var distHuff = FIXED_DIST;
      if (btype === 2) {
        var hlit = readBits(5) + 257;
        var hdist = readBits(5) + 1;
        var hclen = readBits(4) + 4;
        var clLens = [];
        var ci;
        for (ci = 0; ci < 19; ci++) clLens[ci] = 0;
        for (ci = 0; ci < hclen; ci++) clLens[CL_ORDER[ci]] = readBits(3);
        var clHuff = buildHuff(clLens, 19);
        var totalLens = hlit + hdist;
        var allLens = [];
        var idx = 0;
        while (idx < totalLens) {
          var sym = decodeSym(clHuff);
          if (sym < 16) {
            allLens[idx++] = sym;
          } else {
            var rep = 0;
            var val = 0;
            if (sym === 16) {
              rep = readBits(2) + 3;
              val = idx > 0 ? allLens[idx - 1] : 0;
            } else if (sym === 17) {
              rep = readBits(3) + 3;
              val = 0;
            } else {
              rep = readBits(7) + 11;
              val = 0;
            }
            while (rep-- > 0 && idx < totalLens) {
              allLens[idx++] = val;
            }
          }
        }
        litHuff = buildHuff(allLens.slice(0, hlit), hlit);
        distHuff = buildHuff(allLens.slice(hlit, totalLens), hdist);
      }

      for (;;) {
        var c = decodeSym(litHuff);
        if (c < 256) {
          ensureCap(1);
          out[outPos++] = c;
        } else if (c === 256) {
          break;
        } else {
          var lIdx = c - 257;
          var length = LEN_BASE[lIdx] + readBits(LEN_EXTRA[lIdx]);
          var dIdx = decodeSym(distHuff);
          var dist = DIST_BASE[dIdx] + readBits(DIST_EXTRA[dIdx]);
          ensureCap(length);
          var from = outPos - dist;
          if (from < 0) throw new Error("bad lz77 back-reference");
          for (var k = 0; k < length; k++) {
            out[outPos++] = out[from + k];
          }
        }
      }
    } else {
      throw new Error("unsupported deflate block " + btype);
    }
  }
  return out.subarray(0, outPos);
}

function unzip(rawInput) {
  var buf = rawInput instanceof Uint8Array ? rawInput : new Uint8Array(rawInput);
  var eocd = -1;
  var minOff = Math.max(0, buf.length - 22 - 65536);
  var i;
  for (i = buf.length - 22; i >= minOff; i--) {
    if (readU32(buf, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("无效压缩包(EOCD缺失)");
  var cdOff = readU32(buf, eocd + 16);
  var totalEntries = readU16(buf, eocd + 10);
  var map = {};
  var names = [];
  var p = cdOff;
  for (i = 0; i < totalEntries && p + 46 <= buf.length && readU32(buf, p) === 0x02014b50; i++) {
    var method = readU16(buf, p + 10);
    var csize = readU32(buf, p + 20);
    var usize = readU32(buf, p + 24);
    var nlen = readU16(buf, p + 28);
    var xlen = readU16(buf, p + 30);
    var clen = readU16(buf, p + 32);
    var lhOff = readU32(buf, p + 42);
    var name = utf8Decode(buf.subarray(p + 46, p + 46 + nlen)).replace(/\\/g, "/").replace(/^\/+/, "");
    if (name && name.indexOf("..") < 0 && !map[name]) {
      map[name] = { method: method, csize: csize, usize: usize, lhOff: lhOff };
      names.push(name);
    }
    p += 46 + nlen + xlen + clen;
  }

  function readBytes(name) {
    var e = map[name];
    if (!e) throw new Error("缺少条目: " + name);
    var lh = e.lhOff;
    var dataOff = lh + 30 + readU16(buf, lh + 26) + readU16(buf, lh + 28);
    var comp = buf.subarray(dataOff, dataOff + e.csize);
    if (e.method === 0) {
      var copy = new Uint8Array(comp.length);
      copy.set(comp, 0);
      return copy;
    }
    if (e.method === 8) {
      return inflateRaw(comp, e.usize);
    }
    throw new Error("不支持的压缩算法: " + e.method);
  }

  function readText(name) {
    return utf8Decode(readBytes(name));
  }

  function readJson(name) {
    var txt = readText(name).replace(/^\uFEFF/, "");
    try {
      return JSON.parse(txt);
    } catch (e) {
      return null;
    }
  }

  return {
    names: names,
    readBytes: readBytes,
    readText: readText,
    readJson: readJson
  };
}

module.exports = {
  unzip: unzip
};
