// Python sidecar process management (spawn / stop / log ring buffer / JSON
// line protocol over stdin/stdout).

import { spawn, type ChildProcess } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { WechatConnecterConfig, SendMode } from "./config";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** 云端 ASR 运行时配置（Key 由宿主半解析后传入，不落盘）。 */
export interface AsrRuntimeConfig {
  enabled: boolean;
  baseUrl: string;
  provider: "deepseek" | "openai";
  model: string;
  apiKey: string;
  timeoutSec: number;
  maxSeconds: number;
}

export type BridgeStatus = "stopped" | "starting" | "running" | "error";

/** 四级发送回执：confirmed 查到自身发出记录；sent 提交完成但未见 DB 记录；
 *  unconfirmed 提交后无法确认（绝不自动重发）；failed 未提交成功。 */
export type SendReceipt = "confirmed" | "sent" | "unconfirmed" | "failed";

export interface BridgeSendResult {
  attemptId: string;
  who: string;
  ok: boolean;
  receipt: SendReceipt;
  stage: string;
  detail: string;
  elapsedMs: number;
}

export interface InboundMessage {
  type: "message";
  peerType: "contact" | "group" | "self" | "system";
  username: string;
  displayName: string;
  senderId?: string;
  senderName?: string;
  content: string;
  isAt?: boolean;
  messageType?: string;
  localId?: number | string;
  createTime?: number;
  /** 合并多条消息时预拼好的入站文本（processMessage 直接用，不再二次拼装）。 */
  prebuilt?: string;
  /** 图片源文件本地路径（桥接已解密落盘）；宿主侧读成 base64 再投给模型。 */
  images?: string[];
  /** 引用回复：被引用消息的发送者昵称 / 原话 / 是否引用的是机器人自己的消息。 */
  quotedBy?: string;
  quotedText?: string;
  isQuoteBot?: boolean;
}

export interface BridgeEvent {
  event: string;
  [key: string]: unknown;
}

export interface LogLine {
  seq: number;
  time: number;
  level: "info" | "warn" | "error" | "debug";
  text: string;
}

const MAX_LOG_LINES = 500;

export class BridgeProcess {
  private child: ChildProcess | null = null;
  private logs: LogLine[] = [];
  private logSeq = 0;
  private _status: BridgeStatus = "stopped";
  private _lastError = "";
  private bridgeDir: string;
  private config: WechatConnecterConfig;

  onMessage: ((msg: InboundMessage) => void) | null = null;
  /** 图片由微信客户端异步导出成功后补投（晚到的图片，单独成一条 user 消息）。 */
  onImageReady: ((msg: InboundMessage) => void) | null = null;
  onStatusChange: ((status: BridgeStatus) => void) | null = null;
  onLog: ((line: LogLine) => void) | null = null;
  /** 每条发送的结构化回执（send_result 事件）。 */
  onSendResult: ((result: BridgeSendResult) => void) | null = null;
  /** 待响应的 stdin 请求（requestId -> resolve），用于朋友圈读取/互动等有返回值的命令。 */
  private pendingRequests = new Map<string, (value: unknown) => void>();

  constructor(config: WechatConnecterConfig, bridgeDir?: string) {
    this.config = config;
    this.bridgeDir = bridgeDir ?? join(__dirname, "..", "bridge");
  }

  get status(): BridgeStatus {
    return this._status;
  }

  get lastError(): string {
    return this._lastError;
  }

  get logLines(): LogLine[] {
    return this.logs;
  }

  private setStatus(status: BridgeStatus) {
    if (this._status === status) return;
    this._status = status;
    this.onStatusChange?.(status);
  }

  private pushLog(level: LogLine["level"], text: string) {
    const line: LogLine = { seq: this.logSeq++, time: Date.now(), level, text };
    this.logs.push(line);
    if (this.logs.length > MAX_LOG_LINES) this.logs.splice(0, this.logs.length - MAX_LOG_LINES);
    this.onLog?.(line);
  }

  /** Append a log line to the ring buffer from host-side code. */
  log(level: LogLine["level"], text: string) {
    this.pushLog(level, text);
  }

  start(pythonPath: string, asr?: AsrRuntimeConfig, mediaDir?: string): void {
    if (this.child) return;
    this.setStatus("starting");
    const configJson = JSON.stringify({
      sendMode: this.config.sendMode,
      pollInterval: this.config.pollInterval,
      botName: this.config.botName,
      account: (this.config as any).account ?? "",
      voiceRecognition: this.config.voiceRecognition,
      sendImages: (this.config as any).media?.sendImages ?? true,
      asr: asr ?? null,
      bridgeDir: this.bridgeDir,
      mediaDir: mediaDir ?? "",
    });

    let child: ChildProcess;
    try {
      child = spawn(pythonPath, [join(this.bridgeDir, "main.py"), configJson], {
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
        shell: false,
      });
    } catch (error) {
      this._lastError = String(error);
      this.setStatus("error");
      this.pushLog("error", `启动桥接失败: ${error}`);
      return;
    }
    this.child = child;
    this.pushLog("info", `启动 Python 桥接: ${pythonPath}`);

    child.stdout?.on("data", (data: Buffer) => this.handleStdout(data.toString()));
    child.stderr?.on("data", (data: Buffer) => {
      for (const line of data.toString().split(/\r?\n/)) {
        if (line.trim()) this.pushLog("error", line);
      }
    });
    child.on("error", (error) => {
      this._lastError = String(error);
      this.setStatus("error");
      this.pushLog("error", `桥接进程错误: ${error}`);
    });
    child.on("close", (code) => {
      this.pushLog("info", `桥接进程退出（code=${code}）`);
      this.child = null;
      this.setStatus("stopped");
    });
  }

  private handleStdout(chunk: string) {
    for (const raw of chunk.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      this.handleEvent(line);
    }
  }

  private handleEvent(line: string) {
    try {
      const event = JSON.parse(line) as BridgeEvent;
      if (!event || typeof event.event !== "string") throw new Error("no event");

      // 通用应答：只要带 requestId 且有人在等，就直接交付。
      // 之前这里是 switch 白名单，新加一个命令（比如 moments_debug）忘了登记，
      // 桥接明明回了数据，前端却一直等到超时——报「读取超时（桥接没有响应）」。
      const pendingRid = String((event as any).requestId ?? "");
      if (pendingRid) {
        const resolver = this.pendingRequests.get(pendingRid);
        if (resolver) {
          this.pendingRequests.delete(pendingRid);
          resolver(event);
          return;
        }
      }

      switch (event.event) {
        case "ready":
          this.setStatus("running");
          this.pushLog("info", `微信桥接就绪：${String(event.account ?? "")}`);
          break;
        case "message":
          this.onMessage?.(event as unknown as InboundMessage);
          break;
        case "image_ready": {
          // 图片晚到：作为一条纯图片的用户消息补投到对应会话，让模型看到图。
          const images = Array.isArray(event.images) ? (event.images as string[]).filter((x) => typeof x === "string") : [];
          this.onImageReady?.({
            type: "message",
            peerType: "contact",
            username: String(event.username ?? ""),
            displayName: String(event.displayName ?? ""),
            content: "[图片]",
            messageType: "图片",
            localId: event.localId as number | string | undefined,
            images,
          });
          break;
        }
        case "moments_result":
        case "listener_diag_result": {
          const rid = String(event.requestId ?? "");
          const resolver = this.pendingRequests.get(rid);
          if (resolver) {
            this.pendingRequests.delete(rid);
            resolver(event);
          }
          break;
        }
        case "send_result": {
          const receipt = ["confirmed", "sent", "unconfirmed", "failed"].includes(String(event.receipt))
            ? (String(event.receipt) as SendReceipt)
            : "unconfirmed";
          this.onSendResult?.({
            attemptId: String(event.attemptId ?? ""),
            who: String(event.who ?? ""),
            ok: Boolean(event.ok),
            receipt,
            stage: String(event.stage ?? ""),
            detail: String(event.detail ?? ""),
            elapsedMs: Number(event.elapsedMs) || 0,
          });
          break;
        }
        case "log":
          this.pushLog(
            (["info", "warn", "error", "debug"].includes(String(event.level))
              ? (event.level as LogLine["level"])
              : "info"),
            String(event.text ?? ""),
          );
          break;
        case "status":
          this.pushLog("info", String(event.text ?? ""));
          break;
        default:
          this.pushLog("debug", line);
      }
    } catch {
      // Not a structured event: treat as a plain log line.
      this.pushLog("info", line);
    }
  }

  send(command: Record<string, unknown>): boolean {
    if (!this.child || !this.child.stdin || !this.child.stdin.writable) return false;
    try {
      this.child.stdin.write(JSON.stringify(command) + "\n");
      return true;
    } catch {
      return false;
    }
  }

  /** 发送文本；返回本次发送的 attemptId（桥接此后会 emit send_result 回执）。 */
  sendText(who: string, text: string, mode?: SendMode, attemptId?: string): string | null {
    if (!attemptId) return null;
    const ok = this.send({
      type: "send",
      who,
      text,
      mode: mode ?? this.config.sendMode,
      attemptId,
    });
    return ok ? attemptId : null;
  }

  /** 发一条带 requestId 的命令，等待 moments_result 响应（超时 resolve undefined）。 */
  request(command: Record<string, unknown>, timeoutMs = 30_000): Promise<unknown> {
    const requestId = `r${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        resolve(undefined);
      }, timeoutMs);
      this.pendingRequests.set(requestId, (value) => {
        clearTimeout(timer);
        resolve(value);
      });
      if (!this.send({ ...command, requestId })) {
        clearTimeout(timer);
        this.pendingRequests.delete(requestId);
        resolve(undefined);
      }
    });
  }

  /** 重置消息水位（桥接收不到消息时，重新从最新消息开始监听）。 */
  resetWatermark(): boolean {
    return this.send({ type: "reset_watermark" });
  }

  /** 诊断监听器状态（会话/回调/水位/最新消息）。 */
  listenerDiag(): Promise<unknown> {
    return this.request({ type: "listener_diag" });
  }

  /** 查群成员名单（管理页做成员级回复规则用）；失败返回空数组。 */
  async groupMembers(who: string): Promise<Array<{ username: string; name: string }>> {
    const evt = (await this.request({ type: "group_members", who }, 15_000)) as any;
    const list = Array.isArray(evt?.members) ? evt.members : [];
    return list
      .map((m: any) => ({ username: String(m?.username ?? ""), name: String(m?.name ?? m?.username ?? "") }))
      .filter((m: { username: string }) => Boolean(m.username));
  }

  /** 本机账号自己的昵称（管理页「使用微信昵称」核对 botName 用）。 */
  async selfInfo(): Promise<{ wxid: string; nickname: string; account: string }> {
    const evt = (await this.request({ type: "self_info" }, 15_000)) as any;
    return {
      wxid: String(evt?.wxid ?? ""),
      nickname: String(evt?.nickname ?? ""),
      account: String(evt?.account ?? ""),
    };
  }

  stop(): void {
    if (!this.child) return;
    const child = this.child;
    this.child = null;
    // Ask politely, then force.
    try {
      this.send({ type: "stop" });
    } catch {
      /* ignore */
    }
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        /* ignore */
      }
    }, 3000);
    child.once("close", () => clearTimeout(timer));
    try {
      child.kill();
    } catch {
      /* ignore */
    }
    this.setStatus("stopped");
  }
}
