#!/usr/bin/env python3
"""
Tovi Play - Relay Health Adapter (defaults to direct self-hosted mode).
"""


def get_public_hint(storage_dir=""):
    return {"mode": "direct", "recommendedRoute": "direct", "degraded": False}


def get_admin_status(storage_dir=""):
    return {"mode": "direct", "degraded": False, "history": []}


def set_override_mode(storage_dir="", mode="auto", updated_by="admin"):
    return {"ok": True, "mode": mode}


def record_probe(storage_dir="", payload=None):
    return {"ok": True, "mode": "direct"}
