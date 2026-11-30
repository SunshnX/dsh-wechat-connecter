# -*- coding: utf-8 -*-
"""把微信内部 id（wxid / xxx@chatroom）解析成 UI 可搜索的会话名候选。

微信搜索框和会话列表只认昵称/备注/微信号，不认 wxid / 群 id。很多群在
本地数据库里 nick_name 是空的，微信侧栏却显示「成员甲、成员乙...」——
所以群聊要额外用成员昵称拼一个候选名（对齐 whale_girl.account_mixin）。

所有候选都剔除原始 id 本身（搜了也是白搜十几秒）。
"""

from __future__ import annotations

import re
import unicodedata

RAW_ID_RE = re.compile(r"^(?:wxid_[A-Za-z0-9_-]+|[A-Za-z0-9_-]+@chatroom)$", re.I)


def is_raw_chat_id(value: str) -> bool:
    """是否是微信内部 id（不可用于 UI 搜索）。"""
    s = str(value or "").strip()
    return bool(RAW_ID_RE.match(s))


def _visible(value: str) -> bool:
    """是否有可见字符（排除 U+3164 韩文填充符等纯空白昵称）。"""
    return any(not unicodedata.category(ch).startswith("C") and not ch.isspace()
               for ch in str(value or ""))


def _clean(value) -> str:
    return str(value or "").strip()


def resolve_chat_names(db, who: str, shown: str = "") -> list[str]:
    """返回 `who` 对应的 UI 搜索候选名列表（已去重、已剔除原始 id）。

    Args:
        db: wechatauto.WeChatDB 实例（可为 None）。
        who: 会话 username（wxid 或 xxx@chatroom）。
        shown: 调用方已知的显示名（如入站消息带的 displayName）。

    Returns:
        候选名列表；至少可能为空（表示无法解析，调用方应放弃 open_chat）。
    """
    who = _clean(who)
    shown = _clean(shown)
    out: list[str] = []

    def add(name) -> None:
        n = _clean(name)
        if n and n != who and not is_raw_chat_id(n) and n not in out:
            out.append(n)

    # filehelper 在微信里固定叫「文件传输助手」。
    if who.lower() == "filehelper" or shown.lower() == "filehelper":
        return ["文件传输助手"]

    # 调用方给的显示名优先。
    add(shown)

    if db is not None:
        try:
            # 精确查昵称/备注（群和联系人都适用）。
            add(db.get_nickname(who))
        except Exception:
            pass
        try:
            for hit in (db.search_contact(who) or []):
                add(hit.get("remark"))
                add(hit.get("nick_name"))
        except Exception:
            pass
        # 群聊：数据库常查不到群名，用成员昵称拼出侧栏显示名。
        if who.lower().endswith("@chatroom"):
            try:
                me = _clean(getattr(db, "wxid", ""))
                nicks = []
                for m in (db.get_group_members(who) or []):
                    if _clean(m.get("username")) == me:
                        continue
                    n = _clean(m.get("remark")) or _clean(m.get("nick_name"))
                    if n and not is_raw_chat_id(n) and _visible(n):
                        nicks.append(n)
                if nicks:
                    add("、".join(nicks))
            except Exception:
                pass

    return out
