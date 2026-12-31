#!/usr/bin/env python3
"""
Tovi Play - QQ Bot Pluggable Adapter.
"""


def load_bot_config(storage_dir=""):
    return {"enabled": False, "botName": "Tovi Play 助手", "officialGroupNumber": ""}


def save_bot_config(storage_dir="", payload=None):
    return True, "已保存", load_bot_config(storage_dir)


def get_public_config_view(storage_dir="", is_super=False):
    return load_bot_config(storage_dir)


def get_admin_qqbot_overview(storage_dir=""):
    return {"enabled": False, "groups": [], "boundUsers": 0, "stats": {}}


def get_group_policy(storage_dir="", group_openid=""):
    return {}


def update_group_policy(storage_dir="", group_openid="", payload=None):
    return True, "已更新", {}


def mask_openid(s=""):
    raw = str(s or "")
    return (raw[:4] + "****" + raw[-4:]) if len(raw) > 8 else raw


def _record_mod_event(*args, **kwargs):
    return None


def admin_user_action(*args, **kwargs):
    return False, "当前实例未启用 QQ 机器人模块"


def get_access_token_sync(*args, **kwargs):
    return ""


def send_qq_message_sync(*args, **kwargs):
    return False, "未启用 QQ 机器人"


def mute_group_member_sync(*args, **kwargs):
    return False, "未启用 QQ 机器人"


def kick_group_member_sync(*args, **kwargs):
    return False, "未启用 QQ 机器人"


def recall_group_message_sync(*args, **kwargs):
    return False, "未启用 QQ 机器人"


def sync_official_menus_sync(*args, **kwargs):
    return False, "未启用 QQ 机器人"


async def process_bot_message(*args, **kwargs):
    return {"ok": False, "reply": "当前实例未启用 QQ 机器人模块"}


def register_qqbot_routes(app, *args, **kwargs):
    return None
