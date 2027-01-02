# -*- coding: utf-8 -*-
"""dsh-wechat-connecter Python bridge (sidecar).

Reads WeChat messages from the local SQLCipher database via
`wechatauto-replica` (WeChatDB + Listener), and sends replies via
`guia.quick_send` (UIA) with an optional background PostMessage channel.

Protocol with the Node host (newline-delimited JSON):

  Python -> Node (stdout):
    {"event": "ready", "account": "wxid_xxx"}
    {"event": "message", "peerType": "...", "username": "...", "content": "..."}
    {"event": "log", "level": "info|warn|error", "text": "..."}

  Node -> Python (stdin):
    {"type": "send", "who": "wxid_xxx", "text": "hello", "mode": "auto"}
    {"type": "stop"}

All structured output is flushed line-by-line. Unstructured output (tracebacks,
third-party warnings) is emitted as plain lines on stderr and is surfaced by the
host as error log lines.
"""

from __future__ import annotations

import json
import os
import sys
import threading
import time

# Ensure UTF-8 on every stream: Windows console defaults to GBK.
for _stream in (sys.stdin, sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except Exception:
        pass


def _bootstrap_pywin32_dlls():
    """确保 pywin32 的 win32ui.pyd 能找到依赖 DLL（pythoncomXXX.dll 等）。

    pywin32 的 .pth bootstrap 在部分环境不生效（便携版 Python / 未跑
    post-install），导致 import win32ui 报「DLL load failed」。这里显式把
    pywin32_system32 加进 DLL 搜索路径，必须在 import wechatauto 之前调用。
    """
    try:
        import site
        for sp in site.getsitepackages() + [site.getusersitepackages()]:
            dll_dir = os.path.join(sp, "pywin32_system32")
            if os.path.isdir(dll_dir):
                os.add_dll_directory(dll_dir)
    except Exception:
        pass


_bootstrap_pywin32_dlls()


def emit(event: str, **payload) -> None:
    """Write one structured event to stdout and flush."""
    obj = {"event": event, **payload}
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def log(level: str, text: str | None = None) -> None:
    """写一条日志。

    兼容两种调用方式：新式 log("info", "消息")，以及模块内部沿用的
    旧式 log("消息")（那些模块把 log 当单参数回调用）。少了这层兼容，
    朋友圈互动会报 log() missing 1 required positional argument: 'text'。
    """
    if text is None:
        level, text = "info", str(level)
    emit("log", level=level, text=str(text))


# 语音识别（云端 ASR）：模块顶层导入，供 WeChatRuntime._on_message 回调引用。
# 之前放在 main() 里 import 会变成局部变量，类方法里访问不到 → NameError。
# 导入失败降级为不识别，不影响收发消息。
try:
    from voice import configure as voice_configure, transcribe_voice
    VOICE_AVAILABLE = True
except Exception:  # noqa: BLE001
    VOICE_AVAILABLE = False

    def transcribe_voice(*args, **kwargs):  # noqa: F811
        return ""

    def voice_configure(*args, **kwargs):
        pass


def load_config(argv) -> dict:
    if len(argv) > 1:
        try:
            return json.loads(argv[1])
        except Exception:
            log("warn", "无法解析桥接配置参数，使用默认值")
    return {}


def main() -> int:
    config = load_config(sys.argv)
    send_mode = str(config.get("sendMode", "auto"))
    poll_interval = float(config.get("pollInterval", 0.5))
    bot_name = str(config.get("botName", ""))
    voice_recognition = bool(config.get("voiceRecognition", True))
    send_images = bool(config.get("sendImages", True))
    media_dir = str(config.get("mediaDir", "") or "").strip()
    if not media_dir:
        media_dir = os.path.join(os.path.expanduser("~"), ".dsh", "dsh-wechat-connecter", "media")

    log("info", "桥接启动，正在导入 wechatauto…")
    try:
        from wechatauto import WeChatDB, quick_send, WeChatGUI
        # 注意：顶层 `wechatauto.Listener` 是 wx.Listener（空抽象基类，不接受参数）；
        # 真正从本地数据库轮询消息的监听器在 `wechatauto.db.Listener`。
        try:
            from wechatauto.db import Listener
        except ImportError:
            from wechatauto import Listener
    except Exception as exc:  # noqa: BLE001
        log("error", f"导入 wechatauto 失败：{exc}")
        log("error", "请在管理页点击「安装依赖」，或手动执行：pip install wechatauto-replica==1.3.0.2")
        return 1

    db: WeChatDB
    try:
        account = str(config.get("account", "") or "").strip()
        if account:
            db = WeChatDB(account=account)
            log("info", f"已固定微信账号：{account}")
        else:
            db = WeChatDB()
    except Exception as exc:  # noqa: BLE001
        log("error", f"打开微信数据库失败（请确认微信已登录）：{exc}")
        return 2

    # 语音识别模块已在顶层导入；导入失败则降级为不识别。
    if not VOICE_AVAILABLE:
        log("warn", "语音识别模块不可用，语音消息将按占位处理")
        voice_recognition = False

    # 注入 Node 宿主半解析好的 ASR 配置（apiKey 不落盘，仅存在于进程内存）。
    voice_configure(config.get("asr"))

    # 图片不再靠扫微信内存抠 AES 密钥（个人微信本地库多台机器派生不出来）。
    # 改为：本地有解密副本就直接读，否则后台驱动微信客户端导出明文，见 _download_image。

    runtime = WeChatRuntime(db, send_mode=send_mode, bot_name=bot_name,
                            voice_recognition=voice_recognition,
                            send_images=send_images, media_dir=media_dir)
    runtime.start_listener(interval=poll_interval)
    log("info", f"监听器已启动（间隔 {poll_interval}s，发送模式 {send_mode}）")
    if voice_recognition and (config.get("asr") or {}).get("enabled"):
        log("info", "云端语音识别已启用")
    emit("ready", account=str(getattr(db, "wxid", "") or ""))

    # stdin command loop
    try:
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                cmd = json.loads(line)
            except Exception:
                log("warn", f"无法解析 stdin 命令：{line[:120]}")
                continue
            cmd_type = cmd.get("type")
            if cmd_type == "stop":
                log("info", "收到停止指令，桥接退出")
                break
            if cmd_type == "reset_watermark":
                # 手动重置消息水位：之后会重新推送当前所有会话的最新消息。
                try:
                    import os
                    wm_path = os.path.join(str(getattr(db, "workdir", "") or ""), "listener_watermark.json")
                    if os.path.isfile(wm_path):
                        os.remove(wm_path)
                        log("info", "已重置消息水位，将从最新消息开始监听")
                        if runtime._listener is not None:  # noqa: SLF001
                            runtime._listener._watermark = {}  # noqa: SLF001
                    else:
                        log("info", "消息水位文件不存在，无需重置")
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"重置水位失败：{exc}")
                continue
            if cmd_type == "listener_diag":
                # 诊断监听器为什么收不到消息：会话数/回调数/水位/各会话最新消息。
                try:
                    ss = db.get_sessions(limit=500)
                    lis = getattr(runtime, "_listener", None)
                    cbs = list(getattr(lis, "_callbacks", {}).keys()) if lis else []
                    wm = dict(getattr(lis, "_watermark", {}) or {}) if lis else {}
                    infos = []
                    for s in ss[:10]:
                        u = s["username"]
                        msgs = db.get_messages(u, limit=1)
                        seq = int(msgs[0].get("sort_seq") or 0) if msgs else 0
                        info_wm = int(wm.get(u, 0))
                        infos.append({
                            "user": u,
                            "hasCallback": u in cbs,
                            "watermark": info_wm,
                            "latestSeq": seq,
                            "lagging": seq - info_wm,
                            "lastSender": str(msgs[0].get("sender_username") or "") if msgs else "",
                            "lastType": str(msgs[0].get("type") or "") if msgs else "",
                            "lastContent": str(msgs[0].get("content") or "")[:40] if msgs else "",
                        })
                    thread = getattr(lis, "_thread", None) if lis else None
                    emit("listener_diag_result", requestId=cmd.get("requestId"),
                         wxid=str(getattr(db, "wxid", "") or ""),
                         account=str(getattr(db, "account", "") or ""),
                         sessions=len(ss), callbacks=len(cbs),
                         listenerAlive=bool(thread and thread.is_alive()),
                         items=infos)
                except Exception as exc:  # noqa: BLE001
                    emit("listener_diag_result", requestId=cmd.get("requestId"), error=str(exc))
                continue
            if cmd_type == "group_members":
                # 查群成员名单（管理页做成员级回复规则用）。
                try:
                    who = str(cmd.get("who", "") or "")
                    members = []
                    for m in (db.get_group_members(who) or []):
                        uname = str(m.get("username") or "").strip()
                        if not uname:
                            continue
                        name = str(m.get("remark") or m.get("nick_name") or m.get("name") or "").strip()
                        members.append({"username": uname, "name": name or uname})
                    emit("group_members_result", requestId=cmd.get("requestId"), members=members)
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"读取群成员失败：{exc}")
                    emit("group_members_result", requestId=cmd.get("requestId"), members=[], error=str(exc)[:200])
            elif cmd_type == "self_info":
                # 本机账号自己的昵称（管理页「使用微信昵称」核对 botName 用）。
                try:
                    my = str(getattr(db, "wxid", "") or "")
                    nick = ""
                    try:
                        nick = str(db.get_nickname(my) or "").strip()
                    except Exception:
                        nick = ""
                    emit("self_info_result", requestId=cmd.get("requestId"),
                         wxid=my, nickname=nick, account=str(getattr(db, "account", "") or ""))
                except Exception as exc:  # noqa: BLE001
                    emit("self_info_result", requestId=cmd.get("requestId"), wxid="", nickname="", error=str(exc)[:200])
            if cmd_type == "send":
                who = str(cmd.get("who", ""))
                text = str(cmd.get("text", ""))
                mode = str(cmd.get("mode", send_mode))
                attempt_id = str(cmd.get("attemptId", "") or "")
                if not who or not text:
                    log("warn", "send 命令缺少 who/text")
                    emit("send_result", attemptId=attempt_id, who=who, ok=False,
                         receipt="failed", stage="bad-command", detail="缺少 who/text", elapsedMs=0)
                    continue
                runtime.send_text(who, text, mode, attempt_id)
            elif cmd_type == "moments_list":
                try:
                    from moments import list_moments
                    rid = cmd.get("requestId")
                    data = list_moments(db, limit=int(cmd.get("limit", 20)), with_media=bool(cmd.get("withMedia")))
                    emit("moments_result", requestId=rid, data=data)
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"读朋友圈失败：{exc}")
                    emit("moments_result", requestId=cmd.get("requestId"), data=[], error=str(exc)[:200])
            elif cmd_type == "moments_debug":
                try:
                    from moments import debug_moments
                    rid = cmd.get("requestId")
                    data = debug_moments(db, limit=int(cmd.get("limit", 10)))
                    emit("moments_debug_result", requestId=rid, data=data)
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"朋友圈诊断失败：{exc}")
                    emit("moments_debug_result", requestId=cmd.get("requestId"), data=None, error=str(exc)[:200])
            elif cmd_type == "accounts_list":
                try:
                    from wechatauto.db import _find_account_dirs, auto_detect_db_dir
                    db_dir = auto_detect_db_dir()
                    accounts = []
                    if db_dir:
                        for p in _find_account_dirs(db_dir):
                            import os
                            accounts.append(os.path.basename(p))
                    current = str(getattr(db, "account", "") or "")
                    emit("moments_result", requestId=cmd.get("requestId"), accounts=accounts, current=current)
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"枚举账号失败：{exc}")
                    emit("moments_result", requestId=cmd.get("requestId"), accounts=[], error=str(exc)[:200])
            elif cmd_type == "moments_interact":
                try:
                    from moments import interact
                    rid = cmd.get("requestId")
                    result = interact(
                        db,
                        publisher=str(cmd.get("publisher", "")),
                        keyword=str(cmd.get("keyword", "")),
                        action=str(cmd.get("action", "")),
                        content=str(cmd.get("content", "")),
                        log=log,
                        gui=runtime._get_gui(),  # noqa: SLF001
                        moment_id=str(cmd.get("momentId", "")),
                    )
                    emit("moments_result", requestId=rid, interaction=result)
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"朋友圈互动失败：{exc}")
                    emit("moments_result", requestId=cmd.get("requestId"), interaction="interaction_failed")
    except KeyboardInterrupt:
        pass
    finally:
        runtime.stop()
        log("info", "桥接已停止")
    return 0


class WeChatRuntime:
    """Owns the DB Listener and the send path."""

    def __init__(self, db, send_mode: str = "auto", bot_name: str = "",
                 voice_recognition: bool = True, send_images: bool = True,
                 media_dir: str = ""):
        self.db = db
        self.send_mode = send_mode
        self.bot_name = bot_name
        self.voice_recognition = voice_recognition
        self.send_images = send_images
        self.media_dir = media_dir
        self._image_key_hint_once = False
        self._image_key_warming = False
        self._listener = None
        self._send_lock = threading.Lock()
        self._gui = None
        # peer → 入站时捕获的显示名，供发送时解析 UI 可搜索名。
        self._peer_names: dict[str, str] = {}

    # -- receive -----------------------------------------------------------
    def start_listener(self, interval: float = 0.5) -> None:
        # 真正的 DB 监听器在 wechatauto.db.Listener（顶层 wechatauto.Listener 是空抽象基类）。
        try:
            from wechatauto.db import Listener
        except ImportError:
            from wechatauto import Listener

        # 水位自愈：如果 listener_watermark.json 里的 seq 比当前数据库最新消息
        # 还大（常见于换了电脑/换了微信数据目录、或拷贝了旧 profile），
        # Listener 会把所有新消息当成「已处理」而完全收不到。检测到就重置。
        self._maybe_reset_watermark()

        listener = Listener(self.db, interval=interval)
        listener.add_all(self._on_message, discover=True)
        listener.start()
        self._listener = listener

    def _maybe_reset_watermark(self) -> None:
        """水位高于数据库最新 seq 时重置，避免永久收不到消息。"""
        try:
            import json
            import os
            workdir = str(getattr(self.db, "workdir", "") or "")
            if not workdir:
                return
            path = os.path.join(workdir, "listener_watermark.json")
            if not os.path.isfile(path):
                return
            wm = json.load(open(path, encoding="utf-8"))
            if not isinstance(wm, dict) or not wm:
                return
            # 取所有水位的最大值，与数据库最新 sort_seq 比较。
            max_wm = max((int(v) for v in wm.values() if isinstance(v, (int, float))), default=0)
            if not max_wm:
                return
            db_max = 0
            for s in self.db.get_sessions(limit=500):
                try:
                    msgs = self.db.get_messages(s["username"], limit=1)
                    if msgs:
                        db_max = max(db_max, int(msgs[0].get("sort_seq") or 0))
                except Exception:
                    continue
            if db_max and max_wm > db_max:
                log("warn", f"消息水位({max_wm})高于数据库最新({db_max})，重置水位以恢复收消息")
                os.remove(path)
        except Exception as exc:  # noqa: BLE001
            log("warn", f"检查消息水位异常：{exc}")

    def _download_image(self, username: str, local_id, shard) -> str | None:
        """获取一条图片消息的明文文件，返回落盘绝对路径；失败返回 None。

        对齐 dsh-im 的思路：**由持有凭证的一侧去取图，不自己抠解密密钥**。
        dsh-im 用 iLink Bot 消息里的 CDN URL + aeskey 下载解密；本项目走的是个人
        微信本地库，wechatauto 实测（源码 2026-11-21 注释）CDN blob 在 4.x 是
        filekey、无 URL、直下不可行，本地 .dat 的 AES 密钥又依赖扫微信内存、
        多台机器上派生不出来（cfg_dword/image_digest 均缺失）。所以这里改走
        wechatauto 官方在「密钥拿不到时」的唯一出路：让微信客户端自己把图另存
        成明文（download_image_original 的「保存」兜底 / save_visible_image），
        我们再读这份明文。

        **绝不阻塞监听线程**：整段放进后台线程，监听器立刻继续收消息；图片拿到
        后由 on_image_ready 回调补投给对应会话。拿不到就退回「[图片]」文字。
        """
        try:
            os.makedirs(self.media_dir, exist_ok=True)
            from wechatauto.media import MediaDownloader
            # 关键：限制内存扫描超时，避免旧版本（1.3.0.2）在监听线程里
            # 扫微信内存等密钥长达 53 秒，把收消息流水线卡死（回归防护）。
            # 1.3.0.10 走 kvcomm 离线派生，毫秒级命中，这个上限不会触发。
            dl = MediaDownloader(self.db, save_dir=self.media_dir, image_key_scan_timeout=2.0)
            # 免界面快路：本机若已有解密好的原图/压缩图，直接拿，最快且不碰 UI。
            try:
                quick = dl.download_image(
                    username, int(local_id), tier="best", shard=(shard or None))
            except Exception:  # noqa: BLE001 —— 密钥派生失败属预期，往下走客户端导出
                quick = None
            if quick:
                log("info", f"图片已就绪（本地副本，{username}/{local_id}）：{quick}")
                return quick
            log("debug", f"本地图片需客户端导出（{username}/{local_id}）：无可用解密密钥")
            return None
        except Exception as exc:  # noqa: BLE001
            log("warn", f"获取图片失败（{username}/{local_id}）：{exc}")
            return None

    def _image_key_hint(self) -> None:
        if not self._image_key_hint_once:
            self._image_key_hint_once = True
            log("warn", "图片暂以「[图片]」转发：个人微信本地库图片需微信客户端解密，"
                        "当前无法自动导出明文。可在微信里点开该图确认可读。")

    def _export_image_from_wechat_async(self, username: str, local_id, shard, display: str) -> None:
        """后台驱动微信把图另存为明文（唯一不依赖 AES 密钥的路径）。

        走 wechatauto 的 download_image_original：它内部先查盘、命中离线快路就
        直接给明文；否则驱动界面点开原图，并从「保存」对话框兜底拿到明文文件。
        整段在后台线程，UI 操作最多 60 秒也不会卡住消息接收。
        """
        def _run() -> None:
            try:
                from wechatauto.media import MediaDownloader
                dl = MediaDownloader(self.db, save_dir=self.media_dir, image_key_scan_timeout=5.0)
                path = dl.download_image_original(
                    username, int(local_id), save_dir=self.media_dir,
                    chat_name=display or username, timeout=60.0,
                    shard=(shard or None), scroll=True)
                if path:
                    log("info", f"图片已由微信客户端导出（{username}/{local_id}）：{path}")
                    emit("image_ready", username=username, localId=local_id,
                         images=[path], displayName=display)
                else:
                    log("debug", f"微信客户端导出图片未果（{username}/{local_id}）")
            except Exception as exc:  # noqa: BLE001
                log("warn", f"微信客户端导出图片异常（{username}/{local_id}）：{exc}")

        threading.Thread(target=_run, name="export-image", daemon=True).start()

    def _on_message(self, msg: dict, _listener) -> None:
        """Listener callback: `msg` dict 字段（wechatauto 1.3.0.2）：
        local_id / type(中文名，如"文本") / sender_id(数字 rowid，非 wxid) /
        sender_username(真实发送者 wxid) / create_time / content / sort_seq /
        username(会话 wxid)。"""
        try:
            username = str(msg.get("username", "") or "")
            if not username:
                return
            content = str(msg.get("content", "") or "")
            msg_type = msg.get("type")
            sender_username = str(msg.get("sender_username", "") or "")
            my_wxid = str(getattr(self.db, "wxid", "") or "")
            # 每条被 listener 读到的消息都打日志：收不到消息时能确认
            # 是「桥接没读到」还是「读到后被过滤」。
            log("info", f"listener 读到消息：会话={username} 发送者={sender_username or '?'} 类型={msg_type or '?'} 内容={content[:40]}")

            # 跳过自己发出的消息（sender_username 是本机账号的 wxid），避免
            # 把自己发的话当成对方消息再回复一次。
            if my_wxid and sender_username and sender_username == my_wxid:
                # 自己发的消息：正常跳过，但打日志避免「收不到消息」的困惑。
                log("info", f"跳过自己发的消息（{username}）：{content[:40]}；如需桥接响应自己发的消息，请用另一个账号发给大号测试")
                return

            peer_type = self._classify(username)

            # 跳过非文本消息（图片/语音/文件等无正文内容）。
            if msg_type not in ("文本", None) and not content:
                return

            # 语音消息：尝试转文字（识别失败/模型未就绪则保持「[语音]」占位）。
            if msg_type == "语音" and self.voice_recognition:
                try:
                    text = transcribe_voice(
                        self.db, username,
                        msg.get("local_id"), msg.get("shard", ""), log)
                    if text:
                        content = text
                        log("info", f"语音识别（{username}）：{text}")
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"语音识别异常：{exc}")

            # 图片/视频/表情：原始 XML 换成可读占位符，别把 CDN XML 当正文发给模型。
            images: list[str] = []
            if content:
                try:
                    from link import detect_media_placeholder
                    placeholder = detect_media_placeholder(content, msg_type)
                    if placeholder is not None:
                        content = placeholder
                        log("info", f"媒体消息（{username}）→ {placeholder}")
                        # 图片直传：本地快路命中就随消息带明文路径；
                        # 未命中则后台驱动微信客户端导出，稍后 image_ready 补投。
                        if placeholder == "[图片]" and self.send_images:
                            p = self._download_image(
                                username, msg.get("local_id"), msg.get("shard"))
                            if p:
                                images.append(p)
                            else:
                                self._image_key_hint()
                                self._export_image_from_wechat_async(
                                    username, msg.get("local_id"),
                                    msg.get("shard"), self._display_name(username))
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"媒体占位符处理异常：{exc}")

            # 引用回复：先取出被引用的对象（是否引用机器人自己的消息）+ 原话。
            quoted_by = ""
            quoted_text = ""
            is_quote_bot = False
            if msg_type in ("文件/链接/卡片",) and content:
                try:
                    from link import parse_quote_ref
                    ref = parse_quote_ref(content, my_wxid)
                    if ref:
                        quoted_by = ref.get("quotedBy", "")
                        quoted_text = ref.get("quotedText", "")
                        is_quote_bot = bool(ref.get("isSelf"))
                except Exception as exc:  # noqa: BLE001
                    log("debug", f"引用解析异常：{exc}")

            # 链接/卡片/小程序/群邀请/引用（类型 49 appmsg XML）→ 解析成可读文本。
            if msg_type in ("文件/链接/卡片",) and content:
                try:
                    from link import parse_appmsg
                    parsed = parse_appmsg(content)
                    if parsed:
                        content = parsed
                    else:
                        # 视频号等无正文卡片：跳过，不回。
                        log("debug", f"跳过无正文卡片（{username}）")
                        return
                except Exception as exc:  # noqa: BLE001
                    log("warn", f"链接解析异常：{exc}")

            is_at = self._detect_at(content, username)
            # 会话标题用：备注/昵称优先，查不到再退回 wxid。
            display_name = self._display_name(username)
            if display_name and display_name != username:
                self._peer_names[username] = display_name
            sender_name = self._display_name(sender_username) if sender_username else ""
            emit(
                "message",
                peerType=peer_type,
                username=username,
                displayName=display_name,
                senderId=sender_username,
                senderName=sender_name,
                content=content,
                isAt=is_at,
                messageType=str(msg_type or ""),
                localId=msg.get("local_id"),
                createTime=msg.get("create_time"),
                images=images,
                quotedBy=quoted_by,
                quotedText=quoted_text,
                isQuoteBot=is_quote_bot,
            )
        except Exception as exc:  # noqa: BLE001
            log("error", f"处理消息回调异常：{exc}")

    def _display_name(self, username: str) -> str:
        """备注 > 昵称 > 群名/成员名 > wxid；失败回退 wxid，绝不让标题查询拖垮收消息。"""
        if not username:
            return ""
        try:
            name = str(self.db.get_nickname(username) or "").strip()
            if name and name != username:
                return name
            # 群聊数据库常无群名 → 用成员拼接名（与微信侧栏显示一致）。
            if str(username).lower().endswith("@chatroom"):
                from chat_names import resolve_chat_names
                names = resolve_chat_names(self.db, username)
                if names:
                    return names[0]
            return username
        except Exception:  # noqa: BLE001
            return username

    def _classify(self, username: str) -> str:
        if username.endswith("@chatroom"):
            return "group"
        my_wxid = str(getattr(self.db, "wxid", "") or "")
        if my_wxid and username == my_wxid:
            return "self"
        # filehelper / notifications / official accounts.
        if username in ("filehelper", "medianote", "floatbottle", "fmessage") or username.startswith("gh_"):
            return "system"
        return "contact"

    def _detect_at(self, content: str, username: str) -> bool:
        if "@" in content:
            return True
        if self.bot_name and self.bot_name in content:
            return True
        return False

    # -- send --------------------------------------------------------------
    def _get_gui(self):
        """复用单个 WeChatGUI 实例：其内部缓存了「当前会话 + 输入框」，连续发送
        同一会话时走快速路径，不再每条重新搜索输入框（拆分多条气泡时尤其明显）。"""
        if self._gui is None:
            from wechatauto import WeChatGUI

            self._gui = WeChatGUI()
            # 加速节奏：缩短打字/休眠间隔，提升连续发送吞吐。
            try:
                from wechatauto import rhythm

                rhythm.set_profile("fast")
            except Exception:  # noqa: BLE001
                pass
        return self._gui

    def _names_for(self, who: str) -> list[str]:
        """目标会话的 UI 可搜索名候选（带入站捕获的显示名）。"""
        from chat_names import resolve_chat_names

        shown = getattr(self, "_peer_names", {}).get(who, "")
        return resolve_chat_names(self.db, who, shown=shown)

    def open_chat_resolved(self, gui, who: str) -> bool:
        """切到目标会话（wxid 需解析成 UI 名）。严格匹配，绝不发错人。"""
        from chat_match import any_chat_name_matches

        names = self._names_for(who)
        if not names:
            log("warn", f"无法解析会话名（{who}），放弃打开聊天")
            return False

        # 读当前会话显示名，严格相等才算「已在目标」。
        try:
            uia = gui._get_uia()
            current = uia.current_chat() if uia is not None else None
        except Exception:  # noqa: BLE001
            current = None
        if current and any_chat_name_matches(current, names):
            return True

        # 若刚切换过会话，清空输入框坐标缓存（跨会话复用旧坐标会打错窗口）。
        if not (current and any_chat_name_matches(current, names)):
            try:
                gui._last_input_box = None
            except Exception:  # noqa: BLE001
                pass
        for nm in names:
            try:
                if gui.open_chat(nm):
                    return True
            except Exception:  # noqa: BLE001
                continue
        log("warn", f"所有候选名都打不开会话：{names}")
        return False

    def _verify_sent_in_db(self, who: str, text: str, since_ts: float, timeout: float = 1.5) -> bool:
        """发完后在本地库核对「自己发出的这条消息」：查到才算 confirmed。

        查不到（库还没落盘 / 接口差异）不重试发送，只把回执降级为 sent/unconfirmed。
        """
        try:
            my = str(getattr(self.db, "wxid", "") or "")
            target = "".join(str(text or "").split())
            if not my or not target:
                return False
            deadline = time.time() + timeout
            while True:
                try:
                    msgs = self.db.get_messages(who, limit=12) or []
                except Exception:  # noqa: BLE001
                    msgs = []
                for m in msgs:
                    try:
                        if str(m.get("sender_username", "") or "") != my:
                            continue
                        ct = float(m.get("create_time") or 0)
                        if ct and ct < since_ts - 5:
                            continue
                        content = "".join(str(m.get("content", "") or "").split())
                        if content and (target == content or target in content or content in target):
                            return True
                    except Exception:  # noqa: BLE001
                        continue
                if time.time() >= deadline:
                    return False
                time.sleep(0.25)
        except Exception:  # noqa: BLE001
            return False

    def send_text(self, who: str, text: str, mode: str = "auto", attempt_id: str = "") -> dict:
        """发送一条文本并返回结构化回执；同时 emit("send_result") 给宿主。

        receipt 四级：confirmed（库里查到自身发出记录）/ sent（提交完成且前端核验
        通过，但未见 DB 记录）/ unconfirmed（提交后无法确认，绝不自动重发）/
        failed（前置核验失败或未提交成功）。
        """
        started = time.time()
        result = {"attemptId": attempt_id, "who": who, "ok": False, "receipt": "failed",
                  "stage": "init", "detail": "", "elapsedMs": 0}

        def finish(receipt: str, stage: str, detail: str = "") -> dict:
            result["receipt"] = receipt
            result["stage"] = stage
            result["detail"] = detail[:300]
            result["ok"] = receipt in ("confirmed", "sent")
            result["elapsedMs"] = int((time.time() - started) * 1000)
            emit("send_result", **result)
            return result

        with self._send_lock:
            try:
                if mode == "bg":
                    r = self._send_background(who, text)
                    if isinstance(r, dict) and r.get("ok"):
                        log("info", f"[bg] 已提交给 {who}")
                        if self._verify_sent_in_db(who, text, started):
                            return finish("confirmed", "db-confirmed")
                        return finish("sent", "bg-submitted", str(r.get("detail", "")))
                    stage = str(r.get("stage") or "bg-failed") if isinstance(r, dict) else "bg-failed"
                    detail = str(r.get("detail") or "") if isinstance(r, dict) else ""
                    log("warn", f"后台发送失败（{stage} {detail}），回退前台 UIA 发送")
                fr = self._send_front(who, text)
                return finish(str(fr.get("receipt") or "failed"), str(fr.get("stage") or "front-failed"), str(fr.get("detail") or ""))
            except Exception as exc:  # noqa: BLE001
                log("error", f"发送给 {who} 失败：{exc}")
                return finish("unconfirmed", "exception", str(exc)[:200])

    def _send_front(self, who: str, text: str) -> dict:
        """前台 UIA 发送：逐步核验目标会话 → 写入输入框 → 提交 → 回执核对。"""
        t0 = time.time()
        gui = self._get_gui()
        # 已是当前会话则跳过 open_chat（侧栏搜索+点击+固定等待是主要耗时点）。
        if not self.open_chat_resolved(gui, who):
            log("warn", f"[front] 打开会话失败：{who}")
            return {"receipt": "failed", "stage": "open-chat-failed", "detail": "无法打开目标会话"}
        # 最后防线：输入前再读一次当前会话，严格确认是目标，防止发错人。
        from chat_match import any_chat_name_matches
        try:
            uia = gui._get_uia()
            current = uia.current_chat() if uia is not None else None
        except Exception:  # noqa: BLE001
            current = None
        if current and not any_chat_name_matches(current, self._names_for(who)):
            log("warn", f"[front] 当前会话 {current!r} 与目标 {who} 不符，放弃发送")
            return {"receipt": "failed", "stage": "chat-mismatch", "detail": f"当前会话 {current!r} 与目标不符"}
        # 快速路径：复用上次成功发送缓存的输入框坐标，不再重新探测。
        box = getattr(gui, "_last_input_box", None)
        input_ok = False
        submitted = False
        try:
            if box is not None and gui.input_text(text, box=box, fast=True):
                input_ok = True
                submitted = bool(gui.click_send(fast=True))
            if not input_ok:
                # 完整路径（会重新探测输入框并缓存，供下次快速路径使用）。
                if gui.input_text(text):
                    input_ok = True
                    submitted = bool(gui.click_send())
        except Exception as exc:  # noqa: BLE001
            if input_ok:
                # 正文已写入但提交动作异常：结果不明 → 待核对，绝不重发。
                log("warn", f"[front] 提交时异常，结果待核对：{exc}")
                return {"receipt": "unconfirmed", "stage": "submit-unknown", "detail": str(exc)[:200]}
            log("warn", f"[front] 输入异常：{exc}")
            return {"receipt": "failed", "stage": "input-failed", "detail": str(exc)[:200]}
        if not input_ok:
            log("warn", f"[front] 发送失败（输入框未写入）：{who}")
            return {"receipt": "failed", "stage": "input-failed", "detail": "输入框写入失败"}
        if not submitted:
            log("warn", f"[front] 提交未成功，结果待核对：{who}")
            return {"receipt": "unconfirmed", "stage": "submit-unconfirmed", "detail": "点击发送未成功"}
        if self._verify_sent_in_db(who, text, t0):
            log("info", f"[front] 已发送给 {who}（已核对发出记录）")
            return {"receipt": "confirmed", "stage": "db-confirmed", "detail": ""}
        log("info", f"[front] 已提交给 {who}（暂未查到发出记录，回执 sent）")
        return {"receipt": "sent", "stage": "submitted", "detail": ""}

    def _send_background(self, who: str, text: str) -> dict:
        # 测试版 v2：完整 SPI_SETSCREENREADER + accessibility gate + FindAll + PostMessage 方案
        try:
            from bg_send_v2 import send_background_v2

            ok, reason = send_background_v2(
                who, text, db=self.db, log=lambda m: log("info", m),
                shown=getattr(self, "_peer_names", {}).get(who, ""),
            )
            if ok:
                return {"ok": True, "stage": "bgv2", "detail": str(reason or "")}
            log("info", f"bgv2 发送失败（{reason}），回退 v1")
        except Exception as exc:  # noqa: BLE001
            log("debug", f"bgv2 通道不可用：{exc}")
            reason = type(exc).__name__
        # v1：UIA 拿输入框句柄 + PostMessage（尽力而为）
        try:
            from bg_send import send_background  # noqa: PLC0415
            from chat_names import resolve_chat_names  # noqa: PLC0415

            ok1 = send_background(self._get_gui(), who, text,
                                  names=resolve_chat_names(self.db, who))
            if ok1:
                return {"ok": True, "stage": "bgv1", "detail": "sent"}
            return {"ok": False, "stage": f"bg:{reason}", "detail": "后台通道未提交成功"}
        except Exception as exc:  # noqa: BLE001
            log("debug", f"后台发送通道不可用：{exc}")
            return {"ok": False, "stage": f"bg:{reason}", "detail": str(exc)[:200]}

    def stop(self) -> None:
        try:
            if self._listener is not None:
                self._listener.stop()
        except Exception:  # noqa: BLE001
            pass


if __name__ == "__main__":
    sys.exit(main())
