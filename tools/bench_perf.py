#!/usr/bin/env python3
"""
Reproducible local/CI performance benchmark for Tovi Play core backend & toolchain paths.
Zero network dependencies; safe to run in CI or developer machines.

Usage:
  python tools/bench_perf.py
  python tools/bench_perf.py --json
"""
import asyncio
import io
import json
import os
import statistics
import subprocess
import sys
import tempfile
import time
import zipfile

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERVER_DIR = os.path.join(ROOT_DIR, "server")
if SERVER_DIR not in sys.path:
    sys.path.insert(0, SERVER_DIR)


def _pct(samples, q):
    if not samples:
        return 0.0
    s = sorted(samples)
    idx = min(len(s) - 1, max(0, int(round((len(s) - 1) * q))))
    return round(s[idx], 3)


def _make_sample_rpk():
    from PIL import Image

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("manifest.json", json.dumps({
            "package": "com.tovi.bench",
            "name": "Bench App",
            "versionName": "1.0.0",
            "versionCode": 100,
            "minPlatformVersion": 1000,
            "features": [{"name": "system.fetch"}],
        }))
        zf.writestr("app.js", "var x = 1; function init() { return x + 1; }\n" * 400)
        ib = io.BytesIO()
        Image.new("RGBA", (240, 240), (30, 120, 220, 255)).save(ib, "PNG")
        zf.writestr("common/preview.png", ib.getvalue())
    return buf.getvalue()


def bench_rpk_analyzer(runs=25):
    import rpk_engine

    raw = _make_sample_rpk()
    samples = []
    for _ in range(runs):
        t0 = time.perf_counter()
        ok, _ = rpk_engine.inspect_rpk_bytes(raw)
        assert ok
        samples.append((time.perf_counter() - t0) * 1000.0)
    return {
        "name": "rpk_engine.inspect_rpk_bytes",
        "runs": runs,
        "p50_ms": _pct(samples, 0.50),
        "p95_ms": _pct(samples, 0.95),
        "avg_ms": round(statistics.mean(samples), 3),
    }


def bench_i18n_engine(runs=80):
    import i18n_service as svc

    payload = {
        "ok": True,
        "items": [
            {
                "id": f"theme_{i}",
                "author": "Tovi工作室",
                "name": "国潮古韵表盘与壁纸网络设置",
                "desc": "支持智能手表快速登录与自定义软件界面，实测可用",
                "tags": ["官方精选", "个性主题", "全局字体"],
            }
            for i in range(10)
        ],
    }

    with tempfile.TemporaryDirectory() as td:
        try:
            # Seed cached English translations for cache-hit path benchmark
            svc._store_many(td, "en", {
                "国潮古韵表盘与壁纸网络设置": "Classic Watch Face & Wallpaper Network Settings",
                "支持智能手表快速登录与自定义软件界面，实测可用": "Supports fast smartwatch login and custom UI, field-verified",
                "官方精选": "Editor's Pick",
                "个性主题": "Custom Theme",
                "全局字体": "Global Font",
            }, source="bench")

            tw_samples = []
            en_samples = []
            for _ in range(runs):
                t0 = time.perf_counter()
                out_tw, ch_tw = asyncio.run(svc.translate_json_payload(td, "zh-TW", payload))
                assert ch_tw and out_tw["items"][0]["author"] == "Tovi工作室"
                tw_samples.append((time.perf_counter() - t0) * 1000.0)

                t1 = time.perf_counter()
                out_en, ch_en = asyncio.run(svc.translate_json_payload(td, "en", payload))
                assert ch_en and out_en["items"][0]["name"].startswith("Classic")
                en_samples.append((time.perf_counter() - t1) * 1000.0)
        finally:
            for _, c in list(svc._DB_CONNS.items()):
                try:
                    c.close()
                except Exception:
                    pass
            svc._DB_CONNS.clear()

    return [
        {
            "name": "i18n.translate_json_payload(zh-TW, 10 items)",
            "runs": runs,
            "p50_ms": _pct(tw_samples, 0.50),
            "p95_ms": _pct(tw_samples, 0.95),
            "avg_ms": round(statistics.mean(tw_samples), 3),
        },
        {
            "name": "i18n.translate_json_payload(en LRU/WAL hit, 10 items)",
            "runs": runs,
            "p50_ms": _pct(en_samples, 0.50),
            "p95_ms": _pct(en_samples, 0.95),
            "avg_ms": round(statistics.mean(en_samples), 3),
        },
    ]


def bench_perf_guard_node():
    test_js = os.path.join(ROOT_DIR, "tools", "test_perf_guard.cjs")
    t0 = time.perf_counter()
    p = subprocess.run(["node", test_js], capture_output=True, text=True, timeout=15)
    dt = (time.perf_counter() - t0) * 1000.0
    assert p.returncode == 0, f"test_perf_guard failed: {p.stderr or p.stdout}"
    return {
        "name": "watch.perfGuard queue suite (node)",
        "runs": 1,
        "p50_ms": round(dt, 3),
        "p95_ms": round(dt, 3),
        "avg_ms": round(dt, 3),
    }


def main():
    as_json = "--json" in sys.argv
    results = [bench_rpk_analyzer()]
    results.extend(bench_i18n_engine())
    results.append(bench_perf_guard_node())

    if as_json:
        print(json.dumps({"ok": True, "benchmarks": results}, ensure_ascii=False, indent=2))
        return

    print("| Benchmark | Runs | p50 (ms) | p95 (ms) | Avg (ms) |")
    print("| :--- | :---: | :---: | :---: | :---: |")
    for r in results:
        print(f"| `{r['name']}` | {r['runs']} | {r['p50_ms']:.3f} | {r['p95_ms']:.3f} | {r['avg_ms']:.3f} |")


if __name__ == "__main__":
    main()
