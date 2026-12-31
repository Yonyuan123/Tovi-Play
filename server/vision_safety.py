#!/usr/bin/env python3
"""
Tovi Play - Image Raster Validation & Vision Moderation Adapter.
"""
import io
from PIL import Image, ImageOps

MAX_RAW_IMAGE_BYTES = 4 * 1024 * 1024


def validate_and_compress_image(raw_bytes: bytes, max_dim: int = 1280, quality: int = 84):
    """Validate raster image and return baseline RGB JPEG."""
    if not raw_bytes or len(raw_bytes) < 16:
        return False, "图片文件为空或已损坏", {}
    if len(raw_bytes) > MAX_RAW_IMAGE_BYTES:
        return False, "单张图片大小不能超过 4MB", {}
    head = raw_bytes[:128].lstrip().lower()
    if head.startswith((b"<svg", b"<?xml", b"<!doctype", b"<html", b"<script")):
        return False, "不支持 SVG/HTML 格式图片，请上传 JPG/PNG/WebP", {}
    try:
        im = Image.open(io.BytesIO(raw_bytes))
        im.verify()
        im = Image.open(io.BytesIO(raw_bytes))
        w, h = im.size
        if w <= 0 or h <= 0 or (w * h) > 25_000_000:
            return False, "图片分辨率超出安全限制", {}
        im = ImageOps.exif_transpose(im)
        if im.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", im.size, (255, 255, 255))
            if im.mode == "P":
                im = im.convert("RGBA")
            bg.paste(im, mask=im.split()[-1] if im.mode in ("RGBA", "LA") else None)
            im = bg
        elif im.mode != "RGB":
            im = im.convert("RGB")
        im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        out_buf = io.BytesIO()
        im.save(out_buf, format="JPEG", quality=quality, optimize=False, progressive=False, subsampling=2)
        out_bytes = out_buf.getvalue()
        return True, out_bytes, {"w": im.size[0], "h": im.size[1], "sizeBytes": len(out_bytes)}
    except Exception:
        return False, "无法解析该图片文件，请确认是有效的 JPG/PNG/WebP 图片", {}


async def moderate_image_bytes(storage_dir: str, image_bytes: bytes, scene: str = "comment", **kwargs) -> dict:
    return {"allowed": True, "verdict": "PASS", "riskScore": 0, "category": "safe", "reason": ""}


def list_moderation_records(storage_dir: str, limit: int = 50):
    return []
