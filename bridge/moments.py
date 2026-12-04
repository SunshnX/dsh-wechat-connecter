# -*- coding: utf-8 -*-
"""朋友圈：读取本地缓存 + 点赞/评论（对齐 whale_girl 的 moments 模块）。

读取走 MomentDB（纯 sns.db 查询，无 UI 操作，安全）；点赞/评论走
wechatauto 的 moment.Like/Comment（UIA 点击，需微信前台）。
"""

from __future__ import annotations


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
             content: str = "", log=None) -> str:
    """点赞/取消点赞/评论一条朋友圈。返回 "ok" 或固定失败码。"""
    log = log or (lambda *_a: None)
    try:
        from wechatauto import WeChat  # noqa: PLC0415
        from wechatauto.moment import MomentItem

        publisher = (publisher or "").strip()
        keyword = (keyword or "").strip()
        if not publisher or not keyword:
            return "target_not_found"
        if action in ("comment",) and not content.strip():
            return "interaction_failed"

        wx = WeChat()
        # 打开朋友圈页。
        if not getattr(wx, "SwitchToMoments", lambda: False)():
            log("朋友圈互动：未能打开朋友圈页")
            return "interaction_failed"

        moment = wx.moment if hasattr(wx, "moment") else None
        if moment is None:
            # 尝试直接从 wechatauto 构造 moment 驱动。
            from wechatauto.moment import MomentDriver
            moment = MomentDriver(wx._cur() if hasattr(wx, "_cur") else wx)

        item = moment.find_moment(publisher=publisher, keyword=keyword, db=db)
        if item is None:
            return "target_not_found"

        # 写操作需核对发布者和正文，避免命中相似昵称。
        if getattr(item, "nickname", "").strip() != publisher or keyword not in (getattr(item, "content", "") or ""):
            return "target_mismatch"

        if action == "like":
            resp = moment.Like(item, cancel=False)
        elif action == "unlike":
            resp = moment.Like(item, cancel=True)
        elif action == "comment":
            resp = moment.Comment(item, content.strip())
        else:
            return "unsupported_action"

        ok = bool(getattr(resp, "status", None) == "success" or getattr(resp, "ok", False))
        log("朋友圈互动 %s：%s" % (action, "ok" if ok else "failed"))
        return "ok" if ok else "interaction_failed"
    except Exception as exc:  # noqa: BLE001
        log("朋友圈互动异常：%s" % type(exc).__name__)
        return "interaction_failed"
