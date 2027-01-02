#!/usr/bin/env python3
"""
Tovi Play Shared Persistent SQLite WAL AI Cache (storage/ai_cache.db).
Safely deduplicates deterministic AI verdicts & FAQ answers across service restarts
to maximize cache hit rate and minimize LLM / Vision API balance burn without reducing safety:
  - safety_text: normalized text moderation verdicts (7d SAFE / 24h DANGER)
  - safety_rpk:  RPK static+AI review verdicts keyed by sha256+meta_hash (14d SAFE / 24h DANGER)
  - vision_img:  Vision AI image moderation PASS/BLOCK verdicts keyed by image SHA-256 (30d; NEVER caches transient REVIEW/errors)
  - ai_faq:      Tovi AI single-turn deterministic FAQ responses (6h)
"""
from collections import OrderedDict
import json
import os
import sqlite3
import threading
import time

_LOCK = threading.RLock()
_CONNS = {}
_LRU = OrderedDict()  # (db_path, ns, k) -> (expires_at, parsed_val)
_MAX_LRU = 8192
_STATS = {"hits": 0, "misses": 0, "writes": 0}


def _default_storage_dir():
    env_sd = (os.environ.get("TOVI_STORAGE_DIR") or "").strip()
    if env_sd:
        return env_sd
    return os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storage")


def _db_path(storage_dir=None):
    sd = storage_dir or _default_storage_dir()
    return os.path.join(sd, "ai_cache.db")


def _get_conn(storage_dir=None):
    p = _db_path(storage_dir)
    with _LOCK:
        c = _CONNS.get(p)
        if c is not None:
            return c
        os.makedirs(os.path.dirname(p), exist_ok=True)
        c = sqlite3.connect(p, timeout=12.0, check_same_thread=False)
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA synchronous=NORMAL")
        c.execute("PRAGMA temp_store=MEMORY")
        c.execute(
            "CREATE TABLE IF NOT EXISTS ai_kv ("
            "ns TEXT NOT NULL, k TEXT NOT NULL, val TEXT NOT NULL, "
            "expires_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, "
            "PRIMARY KEY(ns, k))"
        )
        c.execute("CREATE INDEX IF NOT EXISTS idx_ai_kv_exp ON ai_kv(ns, expires_at)")
        c.commit()
        _CONNS[p] = c
        return c


def cache_get(ns, key, storage_dir=None):
    """Return cached JSON-deserialized object or None if missing/expired."""
    if not ns or not key:
        return None
    p = _db_path(storage_dir)
    lk = (p, str(ns), str(key))
    now = int(time.time())
    with _LOCK:
        mem = _LRU.get(lk)
        if mem is not None:
            exp, val = mem
            if exp > now:
                _LRU.move_to_end(lk)
                _STATS["hits"] += 1
                return val
            _LRU.pop(lk, None)
        try:
            conn = _get_conn(storage_dir)
            row = conn.execute(
                "SELECT val, expires_at FROM ai_kv WHERE ns=? AND k=?",
                (str(ns), str(key)),
            ).fetchone()
            if not row:
                _STATS["misses"] += 1
                return None
            raw_val, exp = row[0], int(row[1] or 0)
            if exp <= now:
                _STATS["misses"] += 1
                return None
            parsed = json.loads(raw_val)
            _LRU[lk] = (exp, parsed)
            _LRU.move_to_end(lk)
            while len(_LRU) > _MAX_LRU:
                _LRU.popitem(last=False)
            _STATS["hits"] += 1
            return parsed
        except Exception:
            _STATS["misses"] += 1
            return None


def cache_set(ns, key, val, ttl_sec=86400, storage_dir=None, max_rows_ns=15000):
    """Persist JSON-serializable value into SQLite WAL + in-memory LRU."""
    if not ns or not key or ttl_sec <= 0:
        return False
    p = _db_path(storage_dir)
    lk = (p, str(ns), str(key))
    now = int(time.time())
    exp = now + int(ttl_sec)
    try:
        raw_val = json.dumps(val, ensure_ascii=False, separators=(",", ":"))
    except Exception:
        return False
    with _LOCK:
        _LRU[lk] = (exp, val)
        _LRU.move_to_end(lk)
        while len(_LRU) > _MAX_LRU:
            _LRU.popitem(last=False)
        try:
            conn = _get_conn(storage_dir)
            conn.execute(
                "INSERT OR REPLACE INTO ai_kv(ns, k, val, expires_at, updated_at) VALUES (?,?,?,?,?)",
                (str(ns), str(key), raw_val, exp, now),
            )
            _STATS["writes"] += 1
            # Occasional lightweight pruning every 128 writes
            if _STATS["writes"] % 128 == 0:
                conn.execute("DELETE FROM ai_kv WHERE expires_at <= ?", (now,))
                cnt = conn.execute("SELECT COUNT(*) FROM ai_kv WHERE ns=?", (str(ns),)).fetchone()[0]
                if cnt > max_rows_ns:
                    drop_n = cnt - int(max_rows_ns * 0.85)
                    conn.execute(
                        "DELETE FROM ai_kv WHERE rowid IN ("
                        "SELECT rowid FROM ai_kv WHERE ns=? ORDER BY updated_at ASC LIMIT ?)",
                        (str(ns), drop_n),
                    )
            conn.commit()
            return True
        except Exception:
            return False


def get_stats():
    with _LOCK:
        return dict(_STATS, lruSize=len(_LRU))


def close_all():
    with _LOCK:
        for c in list(_CONNS.values()):
            try:
                c.close()
            except Exception:
                pass
        _CONNS.clear()
        _LRU.clear()
