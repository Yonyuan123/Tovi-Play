#!/usr/bin/env python3
"""
Tovi Play - AI Assistant Pluggable Adapter.
Connect your own OpenAI-compatible LLM provider here if desired.
"""
from aiohttp import web


def load_ai_admin_config(storage_dir=""):
    return {"enabled": False, "providers": [], "defaultModel": ""}


def save_ai_admin_config(storage_dir="", payload=None):
    return True, "已保存配置", load_ai_admin_config(storage_dir)


def get_admin_config_view(storage_dir=""):
    return load_ai_admin_config(storage_dir)


def get_admin_telemetry_overview(storage_dir=""):
    return {"totalCalls": 0, "todayCalls": 0, "activeUsers": 0, "enabled": False}


async def fetch_provider_models_live(*args, **kwargs):
    return False, [], "请先在 server/ai_assistant.py 配置模型接入"


def admin_reset_user_today_quota(storage_dir="", watch_token=""):
    return True, "已重置今日配额"


def admin_set_user_ai_block(storage_dir="", watch_token="", blocked=False, reason=""):
    return True, "已更新状态"


def register_ai_routes(app, *args, **kwargs):
    async def handle_ai_status(request):
        return web.json_response({
            "ok": True,
            "enabled": False,
            "remainingFree": 0,
            "dailyFreeLimit": 0,
            "message": "未配置 AI 模型服务，可在 server/ai_assistant.py 接入 OpenAI 兼容接口",
        })

    async def handle_ai_disabled(request):
        return web.json_response({"ok": False, "error": "当前实例未启用 AI 助手模块"}, status=503)

    app.router.add_get("/api/v1/ai/status", handle_ai_status)
    app.router.add_post("/api/v1/ai/ticket", handle_ai_disabled)
    app.router.add_post("/api/v1/ai/chat/stream", handle_ai_disabled)
