# -*- coding: utf-8 -*-
"""语音消息识别：从微信本地媒体库提取语音 → WAV → 云端 ASR 转文字。

链路（对齐 whale_girl）：
  1. MediaDownloader.download_voice(to_wav=True) 把 SILK 解码成 24kHz 单声道 WAV；
  2. 按配置把 WAV 交给云端识别接口（DeepSeek multipart / OpenAI base64 messages）。

API Key 由 Node 宿主半解析后随启动配置传入（用户手填 或 DSH 已配置的 DeepSeek Key）。
识别失败/未配置 Key 时返回空串，调用方按「[语音]」占位处理，不阻塞收发。
"""

from __future__ import annotations

import json
import os
import uuid
import wave

DEEPSEEK_ASR_URL = "https://api.deepseek.com/v1/tools/asr"
SAMPLE_RATE = 24000

# 由 main.py 启动时注入的 ASR 配置（dict）。
_asr_config: dict = {}


def configure(config: dict | None) -> None:
    """由桥接启动时注入云端 ASR 配置。"""
    global _asr_config
    _asr_config = config or {}


def _enabled() -> bool:
    return bool(_asr_config.get("enabled", False))


def _open_url(req, timeout):
    import urllib.request

    return urllib.request.urlopen(req, timeout=timeout)


def _deepseek_transcribe(wav_bytes: bytes, api_key: str, base_url: str, timeout: int) -> str:
    """multipart/form-data 上传 WAV（DeepSeek /v1/tools/asr 约定）。"""
    import urllib.error
    import urllib.request

    boundary = "----dshwxc" + uuid.uuid4().hex
    head = (
        "--%s\r\n"
        'Content-Disposition: form-data; name="file"; filename="voice.wav"\r\n'
        "Content-Type: audio/wav\r\n\r\n" % boundary
    ).encode("utf-8")
    tail = ("\r\n--%s--\r\n" % boundary).encode("utf-8")
    body = head + wav_bytes + tail
    req = urllib.request.Request(
        base_url,
        data=body,
        headers={
            "Authorization": "Bearer " + api_key,
            "Content-Type": "multipart/form-data; boundary=" + boundary,
            "Content-Length": str(len(body)),
        },
    )
    try:
        with _open_url(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as exc:
        # 只记状态码，不回显响应正文（可能含音频信息）。
        raise RuntimeError("DeepSeek ASR HTTP %s" % exc.code)
    return str(data.get("text") or "").strip()


def _openai_transcribe(wav_bytes: bytes, api_key: str, base_url: str,
                       model: str, timeout: int) -> str:
    """OpenAI 兼容：WAV base64 塞进 messages[].content[].audio。"""
    import base64
    import urllib.request

    payload = {
        "model": model or "whisper-large-v3",
        "input": {
            "messages": [{
                "role": "user",
                "content": [{
                    "audio": "data:audio/wav;base64," + base64.b64encode(wav_bytes).decode()
                }],
            }]
        },
    }
    req = urllib.request.Request(
        base_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": "Bearer " + api_key, "Content-Type": "application/json"},
    )
    with _open_url(req, timeout=timeout) as resp:
        data = json.loads(resp.read().decode("utf-8", "replace"))
    try:
        text = data["output"]["choices"][0]["message"]["content"][0]["text"]
    except Exception:
        text = data.get("text", "")
    return str(text or "").strip()


def clean_transcript(text: str) -> str:
    """去掉只剩标点的转写结果。"""
    t = str(text or "").strip().strip("，,。.！!？?…~～、 ")
    return t if len(t) >= 1 else ""


def transcribe(wav_path: str, log) -> str:
    """把 WAV 文件交给云端 ASR，返回文字（失败返回空串）。"""
    api_key = str(_asr_config.get("apiKey", "") or "").strip()
    if not api_key:
        log("warn", "语音识别未配置 API Key，跳过")
        return ""
    provider = str(_asr_config.get("provider", "deepseek") or "deepseek")
    base_url = str(_asr_config.get("baseUrl", "") or "").strip()
    if not base_url:
        base_url = DEEPSEEK_ASR_URL if provider == "deepseek" else ""
    if not base_url:
        log("warn", "语音识别未配置接口地址（openai 模式需要 baseUrl），跳过")
        return ""
    timeout = int(_asr_config.get("timeoutSec", 90) or 90)

    try:
        with open(wav_path, "rb") as f:
            wav_bytes = f.read()
        if provider == "openai":
            text = _openai_transcribe(
                wav_bytes, api_key, base_url, str(_asr_config.get("model", "") or ""), timeout)
        else:
            text = _deepseek_transcribe(wav_bytes, api_key, base_url, timeout)
        return clean_transcript(text)
    except Exception as exc:  # noqa: BLE001
        log("warn", f"云端语音识别失败：{exc}")
        return ""


def transcribe_voice(db, username, local_id, shard, log) -> str:
    """下载一条语音并识别。返回文字（空串 = 无法识别，调用方退回占位符）。"""
    if not _enabled():
        return ""
    try:
        from wechatauto.media import MediaDownloader

        dl = MediaDownloader(db)
        wav = dl.download_voice(
            username, local_id, shard=(shard or None), to_wav=True
        )
        if not wav:
            log("debug", f"语音 {username}/{local_id} 未取到音频（可能未在本地落盘）")
            return ""
        try:
            # 时长闸门：过短/过长都跳过，避免浪费 API 额度。
            try:
                with wave.open(wav, "rb") as wf:
                    frames = wf.getnframes()
                    rate = wf.getframerate() or SAMPLE_RATE
                seconds = frames / float(rate)
                max_seconds = int(_asr_config.get("maxSeconds", 120) or 120)
                if seconds < 0.3:
                    log("info", f"语音太短（{seconds:.1f}s），跳过")
                    return ""
                if seconds > max_seconds:
                    log("info", f"语音太长（{seconds:.0f}s > {max_seconds}s），跳过")
                    return ""
            except Exception:
                pass
            text = transcribe(wav, log)
            if text:
                log("info", f"语音识别：{text}")
            return text
        finally:
            # 清理临时音频文件（wav 与可能的 .silk）。
            for p in (wav, os.path.splitext(wav)[0] + ".silk"):
                try:
                    if p and os.path.exists(p):
                        os.remove(p)
                except OSError:
                    pass
    except Exception as exc:  # noqa: BLE001
        log("warn", f"语音处理异常：{exc}")
        return ""
