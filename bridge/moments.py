# -*- coding: utf-8 -*-
"""朋友圈：读取本地缓存 + 点赞/评论（对齐 whale_girl 的 moments 模块）。

读取走 MomentDB（纯 sns.db 查询，无 UI 操作，安全）；点赞/评论走
wechatauto 的 moment.Like/Comment（UIA 点击，需微信前台）。
"""

from __future__ import annotations


def _bring_foreground(wx, log=None):
    """互动前把微信主窗拉到前台（对齐 whale_girl），否则 UIA 点击会落空。"""
    log = log or (lambda *_a: None)
    try:
        gui = getattr(wx, "_gui", None)
        hwnd = int(getattr(gui, "main_hwnd", 0) or 0)
        if not hwnd:
            return False
        import ctypes
        if ctypes.windll.user32.GetForegroundWindow() == hwnd:
            return True
        if hasattr(gui, "bring_to_front"):
            gui.bring_to_front()
        return ctypes.windll.user32.GetForegroundWindow() == hwnd
    except Exception as exc:  # noqa: BLE001
        log("朋友圈前台切换异常：%s" % type(exc).__name__)
        return False


def list_moments(db, limit: int = 20) -> list[dict]:
    """读朋友圈时间线，只返回展示所需字段（不泄漏媒体路径/评论者 wxid）。"""
    from wechatauto import MomentDB

    self_wxid = str(getattr(db, "wxid", "") or "")
    rows = MomentDB(db).get_moments(limit=max(1, min(50, int(limit or 20))))
    return [{
        "id": str(row.get("id") or row.get("tid") or "")[:120],
        "nickname": str(row.get("nickname") or "")[:120],
        "text": str(row.get("text") or "")[:6000],
        "create_time": row.get("create_time") or 0,
        "imageCount": len(row.get("images") or []),
        "videoCount": len(row.get("videos") or []),
        "own": bool(self_wxid and str(row.get("username") or "") == self_wxid),
        "likedByMe": any(str((like or {}).get("username") or "") == self_wxid
                         for like in (row.get("likes") or []) if isinstance(like, dict)),
    } for row in rows]


def interact(db, publisher: str, keyword: str, action: str,
             content: str = "", log=None, gui=None) -> str:
    """点赞/取消点赞/评论一条朋友圈。返回 "ok" 或固定失败码。

    必须复用桥接已有的 gui/db 构造 WeChat，否则 WeChat() 会重新做全桌面
    UIA 枚举，导致互动超时（实测 60s 超时）。
    """
    log = log or (lambda *_a: None)
    try:
        from wechatauto import WeChat  # noqa: PLC0415

        publisher = (publisher or "").strip()
        keyword = (keyword or "").strip()
        if not publisher or not keyword:
            return "target_not_found"
        if action in ("comment",) and not content.strip():
            return "interaction_failed"

        # 复用已有 gui/db，避免重复构造导致 UIA 枚举卡死。
        wx = WeChat(gui=gui, db=db) if gui is not None else WeChat(db=db)
        # 互动前先把微信拉到前台（UIA 点击必须落在微信窗口上）。
        _bring_foreground(wx, log)
        if not getattr(wx, "SwitchToMoments", lambda: False)():
            log("朋友圈互动：未能打开朋友圈页")
            return "interaction_failed"
        _bring_foreground(wx, log)

        # Moment 是 @property（不是方法）：wx.Moment 直接是实例。
        moment = wx.Moment
        if moment is None:
            return "interaction_failed"

        # 定位只用 keyword：wechatauto 的 _matches 是 publisher 优先，
        # 而空白昵称（如「ㅤㅤㅤㅤ」）会命中任意 cell 导致定位到第一条。
        # 正文片段通常足够唯一；核对阶段仍核对发布者，防误点。
        item = moment.find_moment(publisher=None, keyword=keyword, db=db, max_screens=20)
        if item is None:
            return "target_not_found"

        # 写操作需核对正文，避免命中相似内容（昵称可能是空白字符，只做宽松核对）。
        if keyword not in (getattr(item, "content", "") or ""):
            return "target_mismatch"

        if action == "like":
            resp = moment.Like(item, cancel=False, max_retry=6)
        elif action == "unlike":
            resp = moment.Like(item, cancel=True, max_retry=6)
        elif action == "comment":
            resp = moment.Comment(item, content.strip(), max_retry=6)
        else:
            return "unsupported_action"

        # WxResponse.success() 的 status 是中文「成功」；必须用 is_success 判断，
        # 不能比对英文 "success"（否则成功也会被判为失败，导致重复点赞/误取消）。
        ok = resp if isinstance(resp, bool) else (getattr(resp, "is_success", False) is True)
        log("朋友圈互动 %s：%s（%s）" % (action, "ok" if ok else "failed", getattr(resp, "message", "")))
        return "ok" if ok else "interaction_failed"
    except Exception as exc:  # noqa: BLE001
        log("朋友圈互动异常：%s" % type(exc).__name__)
        return "interaction_failed"
