// Tovi Play Watch Smart Pressure Relief Engine (v5.6.0, Pure ES5)
// Prevents UI stutter & OOM on XTC W317 RTOS via:
// 1. Staged page hydration with automatic lifecycle cleanup (onHide/onDestroy)
// 2. Concurrent HTTP fetch queue throttling (caps RTOS socket/SSL pressure)
// 3. Real-time pressure level monitoring (0=smooth, 1=elevated, 2=high)
// 4. Cooperative cache trimming & heavy-page tracking
var _pressureLevel = 0;
var _slowHits = 0;
var _heavyDepth = 0;
var _antiCrashOn = true;
var _lowDataOn = false;
var _activeFetches = 0;
var _fetchQueue = [];
var _pageTimers = {};
var _pageSeq = 0;

function maxConcurrency() {
  if (_pressureLevel >= 2) return 1;
  if (_antiCrashOn || _pressureLevel >= 1) return 2;
  return 3;
}

function drainQueue() {
  var lim = maxConcurrency();
  while (_activeFetches < lim && _fetchQueue.length > 0) {
    var job = _fetchQueue.shift();
    if (!job || job.cancelled) continue;
    _activeFetches += 1;
    (function (j) {
      var done = false;
      var t0 = Date.now();
      function finish() {
        if (done) return;
        done = true;
        _activeFetches = Math.max(0, _activeFetches - 1);
        recordLatency(Date.now() - t0);
        setTimeout(drainQueue, 16);
      }
      try {
        j.run(finish);
      } catch (e) {
        finish();
      }
    })(job);
  }
}

var MAX_QUEUE_LEN = 14;

function enqueueNet(runFn, priority, onDrop) {
  var isPri = !!priority;
  var job = {
    run: runFn,
    priority: isPri,
    cancelled: false,
    onDrop: (typeof onDrop === "function" ? onDrop : null)
  };
  if (isPri) {
    // Insert at end of existing priority prefix so priority jobs stay FIFO
    // ahead of all normal jobs (and never starve earlier priority jobs).
    var insertAt = 0;
    while (insertAt < _fetchQueue.length && _fetchQueue[insertAt] && _fetchQueue[insertAt].priority) {
      insertAt += 1;
    }
    _fetchQueue.splice(insertAt, 0, job);
  } else {
    _fetchQueue.push(job);
  }
  // Bound queue length under extreme rapid scrolling so stale requests never pile up;
  // ALWAYS evict the oldest LOW-priority job first so high-priority requests are never
  // dropped on overflow (only evict oldest high-priority if the entire queue is high-priority),
  // and ALWAYS notify onDrop so callers never leak loading=true forever!
  while (_fetchQueue.length > MAX_QUEUE_LEN) {
    var dropIdx = -1;
    for (var i = 0; i < _fetchQueue.length; i++) {
      if (_fetchQueue[i] && !_fetchQueue[i].priority) {
        dropIdx = i;
        break;
      }
    }
    if (dropIdx < 0) dropIdx = 0;
    var dropped = _fetchQueue.splice(dropIdx, 1)[0];
    if (dropped) {
      dropped.cancelled = true;
      if (dropped.onDrop) {
        try { dropped.onDrop(); } catch (e) {}
      }
    }
  }
  drainQueue();
  return function cancel() { job.cancelled = true; };
}

function recordLatency(ms) {
  var v = Number(ms || 0);
  if (v >= 1800) {
    _slowHits = Math.min(6, _slowHits + 2);
  } else if (v >= 900) {
    _slowHits = Math.min(6, _slowHits + 1);
  } else if (v > 0 && v < 450 && _slowHits > 0) {
    _slowHits -= 1;
  }
  recalcPressure();
}

function recalcPressure() {
  var score = 0;
  if (_heavyDepth >= 2) score += 1;
  if (_slowHits >= 3) score += 1;
  if (_slowHits >= 5) score += 1;
  if (_activeFetches >= 3) score += 1;
  if (score >= 2) _pressureLevel = 2;
  else if (score >= 1) _pressureLevel = 1;
  else _pressureLevel = 0;
}

function syncFlags(antiCrash, lowData) {
  if (typeof antiCrash === "boolean") _antiCrashOn = antiCrash;
  if (typeof lowData === "boolean") _lowDataOn = lowData;
  recalcPressure();
}

function getLevel() {
  return _pressureLevel;
}

function isConstrained() {
  return !!(_antiCrashOn || _lowDataOn || _pressureLevel >= 2);
}

function enterPage(isHeavy) {
  var pid = "p_" + (++_pageSeq);
  _pageTimers[pid] = [];
  if (isHeavy) {
    _heavyDepth += 1;
    recalcPressure();
  }
  return {
    id: pid,
    heavy: !!isHeavy,
    alive: true,
    defer: function (fn, delayMs) {
      if (!this.alive || typeof fn !== "function") return null;
      var base = Number(delayMs || 180);
      if (_pressureLevel >= 2) base = Math.round(base * 1.6);
      else if (_pressureLevel === 1) base = Math.round(base * 1.25);
      var selfTok = this;
      var tid = setTimeout(function () {
        if (!selfTok.alive) return;
        try { fn(); } catch (e) {}
      }, base);
      if (_pageTimers[pid]) _pageTimers[pid].push(tid);
      return tid;
    },
    pause: function () {
      var list = _pageTimers[pid] || [];
      for (var i = 0; i < list.length; i++) {
        try { clearTimeout(list[i]); } catch (e) {}
      }
      _pageTimers[pid] = [];
    },
    destroy: function () {
      if (!this.alive) return;
      this.alive = false;
      this.pause();
      delete _pageTimers[pid];
      if (this.heavy) {
        _heavyDepth = Math.max(0, _heavyDepth - 1);
        recalcPressure();
      }
    }
  };
}

function trimMemory(cacheMod) {
  try {
    if (cacheMod && typeof cacheMod.trimMemoryCache === "function") {
      cacheMod.trimMemoryCache(_pressureLevel >= 2 ? 10 : 22);
    }
  } catch (e) {}
}

function getStatusLabel() {
  if (_pressureLevel >= 2) return "高负载减压中";
  if (_pressureLevel === 1) return "均衡减压保护";
  return "流畅低负载";
}

function getQueueLength() {
  return _fetchQueue.length;
}

module.exports = {
  MAX_QUEUE_LEN: MAX_QUEUE_LEN,
  enqueueNet: enqueueNet,
  recordLatency: recordLatency,
  syncFlags: syncFlags,
  getLevel: getLevel,
  isConstrained: isConstrained,
  enterPage: enterPage,
  trimMemory: trimMemory,
  getStatusLabel: getStatusLabel,
  getQueueLength: getQueueLength
};
