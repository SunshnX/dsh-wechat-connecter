# -*- coding: utf-8 -*-
"""会话名严格匹配 —— 防止把群聊消息发到私聊、私聊消息发到群聊。

背景：曾经用双向子串匹配（``cur in a or a in cur``），当私聊对象的昵称恰好
是群成员拼接名的一部分时（群名常显示成「成员甲、成员乙」），会误判「当前
会话就是目标」→ 跳过切换 → 发错人。这是发错人的严重 bug。

本模块只做**严格相等**（归一化后），彻底禁用子串包含判断。
归一化只去掉微信 UI 附加的后缀（未读、人数、语音输入提示等），不改变身份。
"""

from __future__ import annotations

import re

_TAILS = ("长按鼠标", "语音输入", "按住说话", "按 Enter", "按回车")
_COUNT_RE = re.compile(r"^(.*?)\s*[（(]\s*\d+\s*[）)]\s*$")
_WS_RE = re.compile(r"[\s\u2005\u2009\u3000]+")


def norm_chat_name(text) -> str:
    """归一化微信会话显示名：去换行尾巴、去人数后缀、压缩空白。"""
    head = str(text or "").split("\n", 1)[0].strip()
    for tail in _TAILS:
        if tail in head:
            head = head.split(tail, 1)[0].strip()
    m = _COUNT_RE.match(head)
    if m and m.group(1).strip():
        head = m.group(1).strip()
    return _WS_RE.sub("", head).strip()


def chat_name_matches(current, candidate) -> bool:
    """当前会话名是否就是目标候选名（严格相等，不做子串包含）。

    仅在一种受限情况下放宽：候选名比当前名多一个「未读数字」之类前缀时，
    norm_chat_name 已处理；其余一律不等就是不相等，宁可多切一次会话也
    绝不发错人。
    """
    cur = norm_chat_name(current)
    cand = norm_chat_name(candidate)
    return bool(cur) and bool(cand) and cur == cand


def any_chat_name_matches(current, candidates) -> bool:
    return any(chat_name_matches(current, c) for c in (candidates or []))
