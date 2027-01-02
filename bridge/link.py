# -*- coding: utf-8 -*-
"""把微信 appmsg XML（类型 49 文件/链接/卡片）解析成人类可读文本。

微信转发链接、小程序、群邀请、引用回复都存成 appmsg XML，原始 XML 模型
根本读不懂。这里对齐 whale_girl.receiver_mixin 的解析策略，收敛成一行可读文本：

  - 群邀请（title=邀请你加入群聊）→「邀请你加入群聊 <群名>（来自 <邀请人>）」
  - 普通链接/小程序 →「分享了一个链接：<标题> <url>」
  - 视频号卡片 → 返回 None（装死不回，避免瞎猜）
  - 引用回复 →「（引用 <某人>「<原话>」）<新说的话>」
  - 拍一拍 →「<谁>拍了拍<谁>」

返回 None 表示这条消息没有可读正文，调用方应跳过。
"""

from __future__ import annotations

import html
import re

_URL_RE = re.compile(r"<url>(.*?)</url>", re.S)
_TITLE_RE = re.compile(r"<title>(.*?)</title>", re.S)
_DES_RE = re.compile(r"<des>(.*?)</des>", re.S)
_TYPE_RE = re.compile(r"<type>(\d+)</type>")
_DISPLAYNAME_RE = re.compile(r"<displayname>(.*?)</displayname>", re.S)


def _strip_cdata(value: str) -> str:
    v = html.unescape(value or "").strip()
    # 剥掉 <![CDATA[ ... ]]> 包裹。
    if v.startswith("<![CDATA[") and v.endswith("]]>"):
        v = v[len("<![CDATA["):-len("]]>")].strip()
    return v


def _xml_text(pattern: re.Pattern, content: str) -> str:
    m = pattern.search(content)
    return _strip_cdata(m.group(1)) if m else ""


def parse_appmsg(content: str) -> str | None:
    """解析一条 appmsg XML，返回可读文本或 None（无正文/视频号等应装死）。"""
    raw = str(content or "")
    if "<appmsg" not in raw and "<msg>" not in raw:
        return None

    low = raw.lower()
    title = _xml_text(_TITLE_RE, raw)
    url = _xml_text(_URL_RE, raw)
    des = _xml_text(_DES_RE, raw)
    typ = _xml_text(_TYPE_RE, raw)

    # 视频号卡片：装死，不识别不回。
    if "finderfeed" in low or typ == "51" or ("视频号" in title and url):
        return None

    # 引用回复（refermsg 存在）：拆出被引用原话 + 新打的字。
    if "<refermsg>" in raw:
        quoted_by = _xml_text(_DISPLAYNAME_RE, raw)
        qm = re.search(r"<refermsg>.*?</refermsg>", raw, re.S)
        quoted = ""
        if qm:
            cm = re.search(r"<content>(.*?)</content>", qm.group(0), re.S)
            if cm:
                quoted = _strip_cdata(cm.group(1))
        # 新打的字在 </msg> 之后
        tail = html.unescape(raw.rsplit("</msg>", 1)[-1]).strip() if "</msg>" in raw else ""
        reply = tail or title
        parts = []
        if quoted:
            parts.append(f"（引用{quoted_by or '对方'}「{quoted}」）")
        if reply:
            parts.append(reply)
        return "".join(parts) if parts else None

    # 拍一拍（appmsg 无 url，标题含「拍了拍」）。
    if "拍了拍" in raw:
        return title or des or None

    # 群邀请：title=邀请你加入群聊，des 里带邀请人和群名。
    if title == "邀请你加入群聊" or "addchatroombyinvite" in url:
        # des 形如：「"某某"邀请你加入群聊"群名"，进入可查看详情。」
        # 引号可能是中文「」或英文 ""。
        inviter = ""
        group = ""
        m = re.search(r'["「]([^"」]+)["」]邀请你加入群聊', des)
        if m:
            inviter = m.group(1).strip()
        g = re.search(r'邀请你加入群聊["「]([^"」]+)["」]', des)
        if g:
            group = g.group(1).strip()
        result = "邀请你加入群聊"
        if group:
            result += f"「{group}」"
        if inviter:
            result += f"（来自 {inviter}）"
        return result

    # 普通链接 / 小程序卡片。
    if url:
        t = (title or "")[:60]
        return f"分享了一个链接：{t} {url}".strip()

    # 有标题无链接（如一些系统卡片）。
    if title:
        return title[:120]

    return None


def parse_quote_ref(content: str, my_wxid: str = "") -> dict | None:
    """解析引用回复的 refermsg 结构。

    返回 {quotedBy, quotedText, quotedFrom, isSelf}；不是引用消息或解析失败返回 None。
    isSelf 表示被引用的是机器人自己（本机账号 wxid）发过的消息——宿主据此判断
    「引用机器人消息」触发和主人叫回静默。
    """
    raw = str(content or "")
    if "<refermsg>" not in raw:
        return None
    m = re.search(r"<refermsg>(.*?)</refermsg>", raw, re.S)
    if not m:
        return None
    block = m.group(1)

    def pick(tag: str) -> str:
        mm = re.search(rf"<{tag}>(.*?)</{tag}>", block, re.S)
        return _strip_cdata(mm.group(1)) if mm else ""

    quoted_by = pick("displayname")
    quoted_from = pick("fromusr").strip()
    quoted_text = pick("content")
    # 被引用的内容本身可能是 XML（图片/卡片/语音），剥成一行可读纯文本。
    if "<" in quoted_text and ">" in quoted_text:
        quoted_text = re.sub(r"<[^>]+>", " ", quoted_text)
        quoted_text = html.unescape(quoted_text)
    quoted_text = re.sub(r"\s+", " ", quoted_text).strip()[:300]
    is_self = bool(my_wxid and quoted_from and quoted_from == my_wxid)
    return {
        "quotedBy": quoted_by,
        "quotedText": quoted_text,
        "quotedFrom": quoted_from,
        "isSelf": is_self,
    }


def detect_media_placeholder(content: str, msg_type: str | None = None) -> str | None:
    """媒体消息（图片/视频/表情）→ 可读占位符；非媒体返回 None。

    wechatauto 会把图片/视频/表情的原始 XML 直接塞进 content（图片带 aeskey、
    cdnthumburl 等一大串 CDN 参数），模型根本读不懂，还会带着时间戳污染上下文。
    这里统一换成占位符，模型据此判断「对方发了张图/视频/表情」即可。
    """
    raw = str(content or "")
    if not raw.strip():
        return None
    low = raw.lower()
    t = str(msg_type or "")
    is_xml = "<msg" in low or "<?xml" in low
    if t == "图片" or (is_xml and "<img" in low and ("aeskey" in low or "cdnthumb" in low)):
        return "[图片]"
    if t == "视频" or (is_xml and "<videomsg" in low):
        return "[视频]"
    if t == "表情" or (is_xml and "<emoji" in low):
        return "[表情]"
    return None
