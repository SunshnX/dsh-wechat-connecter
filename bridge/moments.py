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


def _media_lists(row: dict) -> tuple[list, list]:
    """取出图片/视频列表。

    不同版本的 wechatauto 字段名不一致：新的是 images / videos，
    旧的可能只有一个 media 列表，靠 type 区分（6 = 视频）。
    纯图/纯视频动态正文为空，媒体信息取不到就等于「什么都没读到」，
    所以这里把几种形态都兜住。
    """
    imgs = list(row.get("images") or row.get("image_list") or [])
    vids = list(row.get("videos") or row.get("video_list") or [])
    if not imgs and not vids:
        media = row.get("media") or row.get("mediaList") or row.get("media_list") or []
        if isinstance(media, (list, tuple)):
            for item in media:
                if not isinstance(item, dict):
                    continue
                kind = str(item.get("type") or item.get("media_type") or "")
                url = str(item.get("url") or "").lower()
                if kind in ("6", "2", "video") or any(ext in url for ext in (".mp4", ".mov", ".avi")):
                    vids.append(item)
                else:
                    imgs.append(item)
    return imgs, vids


def _media_hint(row: dict, imgs: list | None = None, vids: list | None = None) -> str:
    """给纯媒体动态生成可读提示（UIA Name 里也有「包含N张图片/视频」）。"""
    if imgs is None or vids is None:
        imgs, vids = _media_lists(row)
    parts = []
    if imgs:
        parts.append(f"包含{len(imgs)}张图片")
    if vids:
        parts.append("视频" if len(vids) == 1 else f"包含{len(vids)}个视频")
    if not parts and not str(row.get("text") or "").strip():
        # 正文和媒体都没解析出来：至少告诉模型这是条纯媒体动态，别当成空内容。
        parts.append("纯媒体动态（图片或视频，类型未识别）")
    return "、".join(parts)


def _media_tokens(row: dict) -> list[str]:
    """给定位用的 UIA Name 特征（多值是「或」关系，取其一即可）。"""
    imgs, vids = _media_lists(row)
    tokens = []
    if imgs:
        tokens.append(f"包含{len(imgs)}张图片")
    if len(vids) == 1:
        tokens.append("视频")
    elif len(vids) > 1:
        tokens.append(f"包含{len(vids)}个视频")
    return tokens


def list_moments(db, limit: int = 20, with_media: bool = False) -> list[dict]:
    """读朋友圈时间线，只返回展示所需字段（不泄漏媒体路径/评论者 wxid）。"""
    from wechatauto import MomentDB

    self_wxid = str(getattr(db, "wxid", "") or "")
    rows = MomentDB(db).get_moments(limit=max(1, min(50, int(limit or 20))))

    # 诊断：遇到「正文空 + 媒体也空」的动态，把字段名打出来。
    # 不同 wechatauto 版本的媒体字段可能叫别的名字，看这行就能确认。
    for probe in rows[:5]:
        p_imgs, p_vids = _media_lists(probe)
        if not str(probe.get("text") or "").strip() and not p_imgs and not p_vids:
            log("debug", "朋友圈纯媒体动态字段：%s" % ",".join(sorted(str(k) for k in probe.keys())))
            break

    out = []
    for row in rows:
        imgs, vids = _media_lists(row)
        item = {
            "id": str(row.get("id") or row.get("tid") or "")[:120],
            "nickname": str(row.get("nickname") or "")[:120],
            "text": str(row.get("text") or "")[:6000],
            "mediaHint": _media_hint(row, imgs, vids),
            "imageCount": len(imgs),
            "videoCount": len(vids),
            "create_time": row.get("create_time") or 0,
            "own": bool(self_wxid and str(row.get("username") or "") == self_wxid),
            "likedByMe": any(str((like or {}).get("username") or "") == self_wxid
                             for like in (row.get("likes") or []) if isinstance(like, dict)),
        }
        # 只有主动关心需要真的把图取下来，默认不带——read 工具不需要图片 URL。
        if with_media and imgs:
            item["mediaUrls"] = [str(x.get("url") or "") for x in imgs if str(x.get("url") or "")]
        out.append(item)
    return out


def _collect_uia_cells(moment, max_steps=45):
    """小步滚动，按 UIA 出现顺序收集所有动态 cell。

    去重方式很关键：不能按 Name 去重。同一个人连发两条纯视频时，
    两条 cell 的 Name 完全一样（都可能只有「视频」二字），按 Name 去重会把
    第二条直接丢掉，于是「多条纯视频无法区分」——明明只有一条，却被判成多条。

    这里改为「按相邻两屏的重叠部分跳过」：上一屏的尾部与这一屏的开头对齐后，
    只取新增的部分。这样重名的 cell 会各自保留，滚动时也不会重复收集。
    """
    import time

    cells = []
    moment._scroll_to_top()
    time.sleep(0.5)
    prev_names: list[str] = []
    stagnant = 0

    for _ in range(max_steps):
        vis = moment._read_visible_items(refresh=True) or []
        names = [(getattr(getattr(it, "control", None), "Name", "") or "").strip() for it in vis]

        # 找上一屏尾部与当前屏开头的最长重合，跳过它。
        overlap = 0
        for k in range(min(len(prev_names), len(names)), 0, -1):
            if prev_names[-k:] == names[:k]:
                overlap = k
                break

        for it, name in list(zip(vis, names))[overlap:]:
            c = getattr(it, "control", None)
            if c is None or not name:
                continue
            cells.append((name, it))

        # 屏内容没变说明已经滚不动了。
        stagnant = stagnant + 1 if names == prev_names else 0
        prev_names = names
        if stagnant >= 3:
            break
        moment._scroll(delta=-120, times=2)
        time.sleep(0.2)

    return cells


def _find_by_index(moment, db, target_id: str, log=None):
    """纯媒体动态定位：按 UIA 顺序 + 媒体特征 / 发布者昵称匹配 DB 目标。

    之前只靠「包含N张图片/视频」这种 UIA Name 文案定位，取不到就直接放弃，
    于是纯图/纯视频动态一律点不上。现在分两级：
    1) 媒体特征 + 昵称，唯一命中就用；
    2) 媒体特征不可用时退化为「按昵称唯一匹配」，多条同名一律放弃，避免误点。
    """
    log = log or (lambda *_a: None)
    try:
        from wechatauto import MomentDB
        db_posts = MomentDB(db).get_moments(limit=500)
        target = next((f for f in db_posts if str(f.get("id") or f.get("tid") or "") == str(target_id)), None)
        if target is None:
            log("debug", "朋友圈定位：DB 里找不到 id %s" % target_id)
            return None

        target_nick = str(target.get("nickname") or "").strip().strip("\u3164 ")
        tokens = _media_tokens(target)
        cells = _collect_uia_cells(moment)
        if not cells:
            log("warn", "朋友圈定位：UI 上没读到任何动态")
            return None

        # 1) 媒体特征 + 昵称
        if tokens:
            matched = [
                it for name, it in cells
                if any(tok in name for tok in tokens) and (not target_nick or target_nick in name)
            ]
            if len(matched) == 1:
                return matched[0]
            if len(matched) > 1:
                # 同一发布者可能连发多条同类型动态（比如三条纯视频）。
                # DB 按 tid 倒序、UIA 也按时间倒序，两个列表顺序一致，
                # 只要候选数与该发布者同类型动态数相等，就能按序号对上。
                if target_nick:
                    def _nick_of(f):
                        return str(f.get("nickname") or "").strip().strip("\u3164 ")

                    def _id_of(f):
                        return str(f.get("id") or f.get("tid") or "")

                    same_kind_db = [
                        f for f in db_posts
                        if _nick_of(f) == target_nick and set(_media_tokens(f)) == set(tokens)
                    ]
                    idx = next((i for i, f in enumerate(same_kind_db) if _id_of(f) == str(target_id)), -1)
                    if idx >= 0 and len(matched) == len(same_kind_db):
                        log("debug", "朋友圈定位：该发布者第 %s 条同类型动态，按顺序对齐" % (idx + 1))
                        return matched[idx]
                    log("debug",
                        "朋友圈定位：候选 %s 条 / DB 同类型 %s 条，数量对不上，放弃"
                        % (len(matched), len(same_kind_db)))
                else:
                    log("debug", "朋友圈定位：「%s」匹配到 %s 条且无发布者，放弃" % (tokens, len(matched)))
                return "ambiguous"
            log("debug", "朋友圈定位：UIA 里没找到「%s」" % tokens)

        # 2) 退化为昵称唯一匹配
        if target_nick:
            by_nick = [it for name, it in cells if target_nick in name]
            if len(by_nick) == 1:
                log("debug", "朋友圈定位：媒体特征不可用，按昵称「%s」唯一匹配" % target_nick)
                return by_nick[0]
            if len(by_nick) > 1:
                log("debug", "朋友圈定位：昵称「%s」匹配到 %s 条，放弃" % (target_nick, len(by_nick)))
                return "ambiguous"
        return None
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
            # 纯媒体：核对 UIA Name。
            # 媒体特征（「包含N张图片」）依赖微信版本的文案，取不到很常见；
            # 所以只要「媒体特征匹配」或「发布者昵称匹配」任一成立就放行，
            # 两者都不成立才判定点错了。
            name = (getattr(getattr(item, "control", None), "Name", "") or "")
            try:
                from wechatauto import MomentDB
                target = next((f for f in MomentDB(db).get_moments(limit=200)
                               if str(f.get("id") or f.get("tid") or "") == str(moment_id)), None)
                expect_tokens = _media_tokens(target) if target else []
                publisher = str((target or {}).get("nickname") or "").strip().strip("\u3164 ")
            except Exception:
                expect_tokens, publisher = [], ""

            media_ok = bool(expect_tokens) and any(tok in name for tok in expect_tokens)
            pub_ok = bool(publisher) and publisher in name
            if (expect_tokens or publisher) and not (media_ok or pub_ok):
                log("warn", "朋友圈核对失败：期望媒体「%s」或发布者「%s」，实际「%s」"
                    % (expect_tokens, publisher, name[:40]))
                return "target_mismatch"
            if expect_tokens and not media_ok:
                log("debug", "朋友圈核对：媒体特征未匹配，但发布者命中，继续互动")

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


def debug_moments(db, limit: int = 10) -> dict:
    """诊断用：DB 总数 + 最近几条的字段名 + 处理后的动态列表。

    字段名是排查「某版本 wechatauto 把媒体字段改名了」的关键线索，
    所以这里把原始 row 的 key 一并返回。只给字段名和条目摘要，
    不带媒体 URL、点赞者 wxid 这类敏感内容。
    """
    from wechatauto import MomentDB

    mdb = MomentDB(db)
    total = 0
    try:
        total = int(mdb.count())
    except Exception:  # noqa: BLE001
        total = 0

    rows = []
    try:
        rows = mdb.get_moments(limit=max(1, min(30, int(limit or 10))))
    except Exception:  # noqa: BLE001
        rows = []

    fields = sorted({str(k) for r in rows[:3] for k in r.keys()})
    return {
        "total": total,
        "fields": fields,
        "items": list_moments(db, limit=limit),
    }
