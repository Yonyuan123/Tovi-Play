#!/usr/bin/env python3
"""
Process-Isolated Font Compilation Worker for Tovi Play.

Runs heavy CPU/fontTools/sfon compilation in an isolated OS subprocess (never touching
the main aiohttp server's CPython GIL!) with concurrency semaphore and hard timeout.
Prevents font uploads from EVER freezing or slowing down the main web/watch event loop.
"""
import asyncio
import json
import os
import sys
import tempfile
import uuid

MAX_FONT_UPLOAD_BYTES = 18 * 1024 * 1024
MAX_FONT_CONCURRENCY = 2
MAX_FONT_WAITING = 4
DEFAULT_QUEUE_TIMEOUT_SEC = 20.0

_FONT_SEM = None
_FONT_WAITING = 0


class FontQueueBusyError(RuntimeError):
    """Raised when the font compilation queue is saturated or acquiring a slot times out."""


def _get_font_sem():
    global _FONT_SEM
    if _FONT_SEM is None:
        _FONT_SEM = asyncio.Semaphore(MAX_FONT_CONCURRENCY)
    return _FONT_SEM


async def _acquire_font_slot(queue_timeout_sec=DEFAULT_QUEUE_TIMEOUT_SEC):
    global _FONT_WAITING
    if _FONT_WAITING >= MAX_FONT_WAITING:
        raise FontQueueBusyError("当前字体编译队列已满，请 15 秒后重试")
    _FONT_WAITING += 1
    try:
        await asyncio.wait_for(_get_font_sem().acquire(), timeout=float(queue_timeout_sec))
    except asyncio.TimeoutError:
        raise FontQueueBusyError(f"字体编译排队超过 {int(queue_timeout_sec)} 秒，请稍后重试")
    finally:
        _FONT_WAITING = max(0, _FONT_WAITING - 1)


async def run_validate_and_pack_font(raw_bytes, filename, title, rk, out_zip, out_thumb, storage_dir, timeout_sec=95, queue_timeout_sec=DEFAULT_QUEUE_TIMEOUT_SEC):
    """Run validator.validate_and_pack_font in an isolated child Python process."""
    if not raw_bytes:
        return False, [{"name": "字体文件校验", "ok": False, "detail": "字体文件为空"}], {}
    if len(raw_bytes) > MAX_FONT_UPLOAD_BYTES:
        return False, [{"name": "字体体积校验", "ok": False, "detail": f"字体文件不能超过 {MAX_FONT_UPLOAD_BYTES // (1024 * 1024)}MB"}], {"tooLarge": True}
    try:
        await _acquire_font_slot(queue_timeout_sec=queue_timeout_sec)
    except FontQueueBusyError as busy_err:
        return False, [{"name": "字体编译队列繁忙", "ok": False, "detail": str(busy_err)}], {"queueBusy": True}
    tmp_dir = os.path.join(storage_dir, "_tmp_upload")
    os.makedirs(tmp_dir, exist_ok=True)
    job_id = uuid.uuid4().hex[:10]
    in_path = os.path.join(tmp_dir, f"fw_{job_id}.bin")
    res_path = os.path.join(tmp_dir, f"fw_{job_id}.json")
    try:
        with open(in_path, "wb") as fp:
            fp.write(raw_bytes)
        worker_py = os.path.abspath(__file__)
        cmd = [
            sys.executable,
            worker_py,
            "pack_font",
            in_path,
            str(filename or ""),
            str(title or ""),
            str(rk),
            out_zip,
            out_thumb,
            storage_dir,
            res_path,
        ]
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout_sec)
        except asyncio.TimeoutError:
            try:
                proc.kill()
                await proc.wait()
            except Exception:
                pass
            return False, [{"name": "字体编译超时", "ok": False, "detail": f"字体文件过于复杂，编译超过 {timeout_sec} 秒，请精简字形后重试"}], {}
        if os.path.isfile(res_path):
            with open(res_path, "r", encoding="utf-8") as fp:
                data = json.load(fp)
            return bool(data.get("ok")), data.get("checks") or [], data.get("info") or {}
        err_txt = (stderr_b or stdout_b or b"").decode("utf-8", "replace").strip()[-240:]
        return False, [{"name": "字体编译进程异常", "ok": False, "detail": err_txt or f"退出码 {proc.returncode}"}], {}
    finally:
        _get_font_sem().release()
        for p in (in_path, res_path):
            if os.path.isfile(p):
                try:
                    os.remove(p)
                except Exception:
                    pass


async def run_compile_diy_font(raw_bytes, raw_name, res_key, out_zip, out_png, storage_dir, timeout_sec=95, queue_timeout_sec=DEFAULT_QUEUE_TIMEOUT_SEC):
    """Run DIY font compilation in an isolated child Python process (raises ValueError/FontQueueBusyError on failure)."""
    if not raw_bytes or len(raw_bytes) > MAX_FONT_UPLOAD_BYTES:
        raise ValueError(f"字体文件大小无效（上限 {MAX_FONT_UPLOAD_BYTES // (1024 * 1024)}MB）")
    await _acquire_font_slot(queue_timeout_sec=queue_timeout_sec)
    tmp_dir = os.path.join(storage_dir, "_tmp_upload")
    os.makedirs(tmp_dir, exist_ok=True)
    job_id = uuid.uuid4().hex[:10]
    in_path = os.path.join(tmp_dir, f"dfw_{job_id}.bin")
    res_path = os.path.join(tmp_dir, f"dfw_{job_id}.json")
    try:
        with open(in_path, "wb") as fp:
            fp.write(raw_bytes)
        worker_py = os.path.abspath(__file__)
        cmd = [
            sys.executable,
            worker_py,
            "diy_font",
            in_path,
            str(raw_name or ""),
            str(res_key),
            out_zip,
            out_png,
            storage_dir,
            res_path,
        ]
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout_sec)
        except asyncio.TimeoutError:
            try:
                proc.kill()
                await proc.wait()
            except Exception:
                pass
            raise ValueError(f"字体文件过于复杂，编译超过 {timeout_sec} 秒，请精简后重试")
        if os.path.isfile(res_path):
            with open(res_path, "r", encoding="utf-8") as fp:
                data = json.load(fp)
            if data.get("ok"):
                return data.get("info") or {}
            raise ValueError(data.get("error") or "字体编译失败")
        err_txt = (stderr_b or stdout_b or b"").decode("utf-8", "replace").strip()[-240:]
        raise ValueError(err_txt or f"字体编译进程退出({proc.returncode})")
    finally:
        _get_font_sem().release()
        for p in (in_path, res_path):
            if os.path.isfile(p):
                try:
                    os.remove(p)
                except Exception:
                    pass


def _cli_main():
    server_dir = os.path.dirname(os.path.abspath(__file__))
    if server_dir not in sys.path:
        sys.path.insert(0, server_dir)
    mode = sys.argv[1]
    if mode == "pack_font":
        _, _, in_path, filename, title, rk, out_zip, out_thumb, storage_dir, res_path = sys.argv[:10]
        import validator
        with open(in_path, "rb") as fp:
            raw_bytes = fp.read()
        ok, checks, info = validator.validate_and_pack_font(raw_bytes, filename, title, rk, out_zip, out_thumb, storage_dir)
        with open(res_path, "w", encoding="utf-8") as fp:
            json.dump({"ok": bool(ok), "checks": checks, "info": info}, fp, ensure_ascii=False)
    elif mode == "diy_font":
        _, _, in_path, raw_name, res_key, out_zip, out_png, storage_dir, res_path = sys.argv[:9]
        from seed_assets import render_font_specimen_thumb, subset_ttf_for_watch
        from sfon_compiler import MAX_HAN_SFON_BYTES, compile_han_sfon_bounded, compile_ttf_to_sfon, verify_sfon
        import validator
        with open(in_path, "rb") as fp:
            raw_bytes = fp.read()
        try:
            if not validator._sfnt_has_glyf(raw_bytes):
                raise ValueError("该 OTF 字体仅含 CFF 轮廓且无 TrueType glyf 字形表，请转换为 TrueType (.ttf) 后再上传")
            tmp_dir = os.path.join(storage_dir, "_tmp_diy_font")
            os.makedirs(tmp_dir, exist_ok=True)
            src_tmp = os.path.join(tmp_dir, f"{res_key}_raw.ttf")
            sub_tmp = os.path.join(tmp_dir, f"{res_key}_sub.ttf")
            try:
                with open(src_tmp, "wb") as fp:
                    fp.write(raw_bytes)
                if len(raw_bytes) <= 3_850_000:
                    use_ttf = src_tmp
                else:
                    subset_ttf_for_watch(src_tmp, sub_tmp, level=2)
                    if not os.path.exists(sub_tmp) or os.path.getsize(sub_tmp) > 3_850_000:
                        subset_ttf_for_watch(src_tmp, sub_tmp, level=1)
                    use_ttf = sub_tmp
                    if not os.path.exists(use_ttf) or os.path.getsize(use_ttf) > 3_950_000:
                        raise ValueError("裁剪后仍超过手表 3.9MB 上限")
                with open(use_ttf, "rb") as fp:
                    js_bytes = fp.read()
                latin_bytes = compile_ttf_to_sfon(use_ttf, script="latn")
                vl = verify_sfon(latin_bytes)
                han_bytes = compile_han_sfon_bounded(use_ttf, target_chars=7200, max_bytes=MAX_HAN_SFON_BYTES)
                vh = verify_sfon(han_bytes)
                dir_name = f"ToviDiyFont_{res_key}"
                validator.write_flat_zip(out_zip, {
                    f"{dir_name}/js.ttf": js_bytes,
                    f"{dir_name}/latin.lib": latin_bytes,
                    f"{dir_name}/han.lib": han_bytes,
                })
                if os.path.getsize(out_zip) > 7_800_000:
                    if os.path.isfile(out_zip):
                        os.remove(out_zip)
                    raise ValueError("编译后字体包超出 7.8MB 手表闪存上限")
                render_font_specimen_thumb(raw_name, res_key, use_ttf, out_png, latin_ttf_path=use_ttf)
                info = {"sizeKb": max(1, os.path.getsize(out_zip) // 1024), "hanGlyphs": vh["glyphs"], "latinGlyphs": vl["glyphs"]}
                with open(res_path, "w", encoding="utf-8") as fp:
                    json.dump({"ok": True, "info": info}, fp, ensure_ascii=False)
            finally:
                for p in (src_tmp, sub_tmp):
                    if os.path.exists(p):
                        try:
                            os.remove(p)
                        except Exception:
                            pass
        except Exception as e:
            with open(res_path, "w", encoding="utf-8") as fp:
                json.dump({"ok": False, "error": str(e)}, fp, ensure_ascii=False)


if __name__ == "__main__":
    _cli_main()
