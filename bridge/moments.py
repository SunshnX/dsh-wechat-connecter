# -*- coding: utf-8 -*-
"""朋友圈：读取本地缓存 + 点赞/评论（对齐 whale_girl 的 moments 模块）。

读取走 MomentDB（纯 sns.db 查询，无 UI 操作，安全）；点赞/评论走
wechatauto 的 moment.Like/Comment（UIA 点击，需微信前台）。

定位策略：优先用正文 keyword；纯图片/视频动态（正文为空）改用「按数据库
索引定位」——把目标 DB 索引注入 moment 的匹配函数，复用 wechatauto 自身的
滚动/对齐逻辑，避免纯媒体动态无法定位。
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
        log("warn", "朋友圈前台切换异常：%s" % type(exc).__name__)
        return False


def _media_hint(row: dict) -> str:
    """给纯媒体动态生成可读提示（UIA Name 里也有「包含N张图片/视频」）。"""
    imgs = len(row.get("images") or [])
    vids = len(row.get("videos") or [])
    parts = []
    if imgs:
        parts.append(f"包含{imgs}张图片")
    if vids:
        parts.append("视频" if vids == 1 else f"包含{vids}个视频")
    return "、".join(parts)


def _media_tokens(row: dict) -> list[str]:
    """给定位用的 UIA Name 特征（多值是「或」关系，取其一即可）。"""
    imgs = len(row.get("images") or [])
    vids = len(row.get("videos") or [])
    tokens = []
    if imgs:
        tokens.append(f"包含{imgs}张图片")
    if vids == 1:
        tokens.append("视频")
    elif vids > 1:
        tokens.append(f"包含{vids}个视频")
    return tokens


def list_moments(db, limit: int = 20) -> list[dict]:
    """读朋友圈时间线，只返回展示所需字段（不泄漏媒体路径/评论者 wxid）。"""
    from wechatauto import MomentDB

    self_wxid = str(getattr(db, "wxid", "") or "")
    rows = MomentDB(db).get_moments(limit=max(1, min(50, int(limit or 20))))
    return [{
        "id": str(row.get("id") or row.get("tid") or "")[:120],
        "nickname": str(row.get("nickname") or "")[:120],
        "text": str(row.get("text") or "")[:6000],
        "mediaHint": _media_hint(row),
        "create_time": row.get("create_time") or 0,
        "imageCount": len(row.get("images") or []),
        "videoCount": len(row.get("videos") or []),
        "own": bool(self_wxid and str(row.get("username") or "") == self_wxid),
        "likedByMe": any(str((like or {}).get("username") or "") == self_wxid
                         for like in (row.get("likes") or []) if isinstance(like, dict)),
    } for row in rows]


def _collect_uia_cells(moment, max_steps=45):
    """小步滚动，按 UIA 出现顺序收集所有动态 cell（用 Name 去重）。"""
    import time
    cells = []
    moment._scroll_to_top()
    time.sleep(0.5)
    stagnant = 0
    last_top = None
    for _ in range(max_steps):
        vis = moment._read_visible_items(refresh=True) or []
        for it in vis:
            c = getattr(it, "control", None)
            if c is None:
                continue
            name = (c.Name or "").strip()
            if not name:
                continue
            if any((x[0] or "").strip() == name for x in cells):
                continue
            cells.append((name, it))
        # 卡死：连续多屏最后一条 cell 不变就停。
        top_name = cells[-1][0] if cells else ""
        stagnant = stagnant + 1 if top_name == last_top else 0
        last_top = top_name
        if stagnant >= 4:
            break
        moment._scroll(delta=-120, times=2)
        time.sleep(0.2)
    return cells


def _find_by_index(moment, db, target_id: str, log=None):
    """纯媒体动态定位：按 UIA 顺序 + 媒体特征匹配 DB 目标。"""
    log = log or (lambda *_a: None)
    try:
        from wechatauto import MomentDB
        db_posts = MomentDB(db).get_moments(limit=500)
        target = next((f for f in db_posts if str(f.get("id") or f.get("tid") or "") == str(target_id)), None)
        if target is None:
            return None
        target_nick = str(target.get("nickname") or "").strip()
        tokens = _media_tokens(target)  # 如 ["包含1张图片"] 或 ["视频"]
        if not tokens:
            return None

        cells = _collect_uia_cells(moment)
        # 目标昵称 + 任一媒体特征匹配的 cell（空白昵称只匹配媒体特征）。
        matched = [
            it for name, it in cells
            if any(tok in name for tok in tokens)
            and (not target_nick.strip("ㅤ ") or target_nick in name)
        ]
        if not matched:
            log("debug", "朋友圈定位：UIA 里没找到「%s」" % tokens)
            return None
        if len(matched) > 1:
            # 多条同特征（如多条「视频」）无法区分，宁可放弃也不误点。
            log("debug", "朋友圈定位：「%s」匹配到 %s 条，无法区分，放弃" % (tokens, len(matched)))
            return "ambiguous"
        return matched[0]
    except Exception as exc:  # noqa: BLE001
        log("warn", "朋友圈按索引定位异常：%s" % type(exc).__name__)
        return None


def interact(db, publisher: str, keyword: str, action: str,
             content: str = "", log=None, gui=None, moment_id: str = "") -> str:
    """点赞/取消点赞/评论一条朋友圈。返回 "ok" 或固定失败码。"""
    log = log or (lambda *_a: None)
    try:
        from wechatauto import WeChat  # noqa: PLC0415

        publisher = (publisher or "").strip()
        keyword = (keyword or "").strip()
        if not publisher and not moment_id:
            return "target_not_found"
        if action in ("comment",) and not content.strip():
            return "interaction_failed"

        # 复用已有 gui/db，避免重复构造导致 UIA 枚举卡死。
        wx = WeChat(gui=gui, db=db) if gui is not None else WeChat(db=db)
        # 互动前把微信拉到前台（UIA 点击必须落在微信窗口上）。
        _bring_foreground(wx, log)
        if not getattr(wx, "SwitchToMoments", lambda: False)():
            log("warn", "朋友圈互动：未能打开朋友圈页")
            return "interaction_failed"
        _bring_foreground(wx, log)

        moment = wx.Moment  # @property，直接是实例
        if moment is None:
            return "interaction_failed"

        if keyword:
            # 有正文：正文片段定位（不传 publisher，空白昵称会误命中）。
            item = moment.find_moment(publisher=None, keyword=keyword, db=db, max_screens=20)
        elif moment_id:
            # 纯媒体（正文为空）：按媒体特征从 UIA 里找，必须唯一匹配才操作（防误点）。
            item = _find_by_index(moment, db, moment_id, log)
        else:
            return "target_not_found"

        if isinstance(item, str) and item == "ambiguous":
            return "target_ambiguous"
        if item is None:
            return "target_not_found"

        # 写操作核对：有正文核正文；纯媒体核对发布者（空白昵称跳过）。
        if keyword:
            if keyword not in (getattr(item, "content", "") or ""):
                return "target_mismatch"
        else:
            # 纯媒体：核对 UIA Name 里的媒体特征（从 DB 目标算出）。
            name = (getattr(getattr(item, "control", None), "Name", "") or "")
            try:
                from wechatauto import MomentDB
                target = next((f for f in MomentDB(db).get_moments(limit=200)
                               if str(f.get("id") or f.get("tid") or "") == str(moment_id)), None)
                expect_tokens = _media_tokens(target) if target else []
            except Exception:
                expect_tokens = []
            if expect_tokens and not any(tok in name for tok in expect_tokens):
                log("warn", "朋友圈核对失败：期望任一「%s」，实际「%s」" % (expect_tokens, name[:40]))
                return "target_mismatch"

        if action == "like":
            resp = moment.Like(item, cancel=False, max_retry=6)
        elif action == "unlike":
            resp = moment.Like(item, cancel=True, max_retry=6)
        elif action == "comment":
            resp = moment.Comment(item, content.strip(), max_retry=6)
        else:
            return "unsupported_action"

        # WxResponse.success() 的 status 是中文「成功」，必须用 is_success。
        ok = resp if isinstance(resp, bool) else (getattr(resp, "is_success", False) is True)
        log("info", "朋友圈互动 %s：%s（%s）" % (action, "ok" if ok else "failed", getattr(resp, "message", "")))
        return "ok" if ok else "interaction_failed"
    except Exception as exc:  # noqa: BLE001
        import traceback
        log("warn", "朋友圈互动异常：%s | %s" % (type(exc).__name__, traceback.format_exc(limit=3)))
        return "interaction_failed"
