#!/usr/bin/env python3
"""
Tovi Play - Related Links Standard Validator.
"""
import json
import urllib.parse


async def inspect_and_filter_links(raw_links):
    if not raw_links:
        return True, [], [], ""
    items = raw_links
    if isinstance(raw_links, str):
        try:
            items = json.loads(raw_links)
        except Exception:
            return False, [], [], "相关链接格式无效"
    if not isinstance(items, list):
        return False, [], [], "相关链接格式无效"
    cleaned = []
    for entry in items[:5]:
        if not isinstance(entry, dict):
            continue
        url = str(entry.get("url") or "").strip()
        label = str(entry.get("label") or "相关链接").strip()[:24]
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            return False, [], [], f"仅支持标准 http/https 链接: {url[:40]}"
        cleaned.append({"label": label or "相关链接", "url": url, "risk": "safe"})
    return True, cleaned, [], ""
