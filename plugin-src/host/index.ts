// dsh-wechat-connecter — host half.
//
// Turns WeChat into a DeepSeek Harness chat client:
//   1. A local Python sidecar reads/sends WeChat messages.
//   2. Each WeChat peer (private contact or group) maps to one DSH session.
//   3. Inbound messages are fed to the DSH agent via `agent.followup()`;
//      the reply is captured after the agent goes idle, humanized, and sent.
//   4. Persona presets are injected as a scoped system-prompt section.
//   5. A management RPC surface drives the browser settings card.

import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, existsSync, writeFileSync, copyFileSync, rmSync, createWriteStream, statSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { createRequire } from "node:module";
import { isAbsolute, join, resolve } from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import z from "@deepseek-ai/schemastery";
import { resolveDshHome } from "@deepseek-ai/dsh-home-paths";

const require = createRequire(import.meta.url);
const PLUGIN_VERSION: string = (require("../package.json") as { version?: string }).version ?? "0.0.0";
import { createConfigStore, type WechatConnecterConfig } from "./config";
import { createSessionMapStore, type SessionMapStore, type PeerType } from "./session-map";
import { activePersonaText, PERSONA_SECTION_NAME, PERSONA_SECTION_ORDER, buildTurnLore, initLore, migrateLegacyLore, worldbookSection, loreDirs } from "./persona";
import { deleteMarkdown, listMarkdown, markdownSize, parseWorldbook, readMarkdown, safeName, writeMarkdown } from "./worldbook";
import { countMemes, loadMemeBook } from "./memes";
import { humanizeReply, shouldReply } from "./reply";
import { coldStartDue, effectiveGroupRule, emptyGroupState, evaluateGroupReply, isNamedAtBot, isSilenceCommand, localDayKey, normalizeGroupState, type GroupReplyState } from "./group-rules";
import { evaluateWorkspace, resolvePeerPolicy } from "./peer-policy";
import { BridgeProcess, type InboundMessage, type LogLine, type BridgeSendResult, type SendReceipt } from "./bridge";
import { buildDiagnosticsReport, type DiagnosticsSendTask } from "./diagnostics";
import { checkDeps, installDeps, resolvePython, diagnosePywin32, repairPywin32, upgradeWechatauto, rollbackWechatauto, readUpgradeState, fetchLatestWechatautoVersion, cachedLatestWechatautoVersion, type DepsProgress } from "./deps";
import { resolveDshCli, findReleaseAsset, findLatestRelease, compareVersions, type UpdateChannel, downloadTgz, installTgz, currentProfile, profileDir, repairDanglingTgzDeps } from "./updater";
import { installMemory } from "./memory";
import { maskSecret } from "./secrets";
import { installMomentsTools } from "./moments-tools";
import { careDue } from "./care";

const name = "dsh-wechat-connecter";
const inject = ["connection", "sessionTitle", "systemPrompt", "tools", "credentials"] as string[];

// ---------------------------------------------------------------------------
// Config schema (for the DSH config editor / form auto-generation reference).
// Actual storage is the plugin's own config.json; see config.ts.
// ---------------------------------------------------------------------------
const Config = z
  .object({
    enabled: z.boolean().default(false),
    autoStart: z.boolean().default(false),
    sendMode: z.union([z.const("front"), z.const("bg"), z.const("auto")]).default("auto"),
    pythonPath: z.string().default(""),
    pollInterval: z.number().default(0.5),
    botName: z.string().default(""),
    account: z.string().default(""),
    ownerPeerId: z.string().default(""),
    agentPreset: z.string().default(""),
    workspace: z.string().default(""),
    scheduledDelivery: z.boolean().default(true),
    autoRenameTitle: z.boolean().default(true),
    voiceRecognition: z.boolean().default(true),
    voice: z
      .object({
        enabled: z.boolean().default(true),
        baseUrl: z.string().default(""),
        provider: z.union([z.const("deepseek"), z.const("openai")]).default("deepseek"),
        model: z.string().default(""),
        apiKey: z.string().default(""),
        timeoutSec: z.number().default(90),
        maxSeconds: z.number().default(120),
      })
      .default({ enabled: true, baseUrl: "", provider: "deepseek", model: "", apiKey: "", timeoutSec: 90, maxSeconds: 120 }),
    memory: z
      .object({
        enabled: z.boolean().default(true),
        inject: z.boolean().default(true),
        layered: z.boolean().default(true),
        scopeMode: z.union([z.const("conversation"), z.const("global")]).default("conversation"),
        injectMaxChars: z.number().default(8000),
        maxBytes: z.number().default(1024 * 1024),
        order: z.number().default(0.5),
      })
      .default({
        enabled: true,
        inject: true,
        layered: true,
        scopeMode: "conversation",
        injectMaxChars: 8000,
        maxBytes: 1024 * 1024,
        order: 0.5,
      }),
    model: z
      .object({
        provider: z.string().default(""),
        model: z.string().default(""),
      })
      .default({ provider: "", model: "" }),
    media: z
      .object({
        sendImages: z.boolean().default(true),
      })
      .default({ sendImages: true }),
    care: z
      .object({
        enabled: z.boolean().default(false),
        windows: z.array(z.string()).default(["09:00-23:00"]),
        everyMinutes: z.number().default(90),
        pollMinutes: z.number().default(10),
        jitterMinutes: z.number().default(25),
        maxPerDay: z.number().default(6),
        quietAfterMinutes: z.number().default(20),
        readMoments: z.boolean().default(true),
        readMomentsLimit: z.number().default(3),
        targets: z.array(z.string()).default([]),
      })
      .default({ enabled: false, windows: ["09:00-23:00"], everyMinutes: 90, pollMinutes: 10, jitterMinutes: 25, maxPerDay: 6, quietAfterMinutes: 20, readMoments: true, readMomentsLimit: 3, targets: [] }),
    moments: z
      .object({
        enabled: z.boolean().default(true),
        autoRead: z.boolean().default(false),
        readIntervalMin: z.number().default(30),
      })
      .default({ enabled: true, autoRead: false, readIntervalMin: 30 }),
    private: z
      .object({
        enabled: z.boolean().default(true),
        replyStrategy: z.union([z.const("always"), z.const("mention")]).default("always"),
        triggerWords: z.array(z.string()).default([]),
        timestamp: z.boolean().default(true),
      })
      .default({ enabled: true, replyStrategy: "always", triggerWords: [], timestamp: true }),
    group: z
      .object({
        enabled: z.boolean().default(true),
        requireAt: z.boolean().default(true),
        triggerWords: z.array(z.string()).default([]),
        topicContinuation: z.boolean().default(false),
        batchMaxWaitMs: z.number().default(5000),
        probability: z.number().default(0),
        cooldownSec: z.number().default(120),
        maxPerMinute: z.number().default(0),
        followUpMinutes: z.number().default(0),
        antiInterrupt: z.boolean().default(true),
        silenceMinutes: z.number().default(0),
        coldStart: z
          .object({
            enabled: z.boolean().default(false),
            idleMinutes: z.number().default(60),
            window: z.string().default("09:00-23:00"),
            minGapMinutes: z.number().default(120),
            maxPerDay: z.number().default(2),
          })
          .default({ enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2 }),
        perGroup: z.dict(z.any()).default({}),
      })
      .default({
        enabled: true,
        requireAt: true,
        triggerWords: [],
        topicContinuation: false,
        batchMaxWaitMs: 5000,
        probability: 0,
        cooldownSec: 120,
        maxPerMinute: 0,
        followUpMinutes: 0,
        antiInterrupt: true,
        silenceMinutes: 0,
        coldStart: { enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2 },
        perGroup: {},
      }),
    humanize: z
      .object({
        splitLongReply: z.boolean().default(true),
        maxBubbleChars: z.number().default(120),
        stripTrailingPunct: z.boolean().default(true),
        dedupeRepeat: z.boolean().default(true),
        bubbleGapMs: z.number().default(400),
        typingDelay: z.boolean().default(true),
        typingDelayPerCharMs: z.number().default(60),
        typingDelayMaxMs: z.number().default(10000),
        mergeWindowMs: z.number().default(1500),
      })
      .default({
        splitLongReply: true,
        maxBubbleChars: 120,
        stripTrailingPunct: true,
        dedupeRepeat: true,
        bubbleGapMs: 400,
        typingDelay: true,
        typingDelayPerCharMs: 60,
        typingDelayMaxMs: 10000,
        mergeWindowMs: 1500,
      }),
    persona: z
      .object({
        active: z.string().default("小鲸"),
        cards: z.dict(z.string(), z.string()).default({}),
      })
      .default({ active: "小鲸", cards: {} }),
    peers: z.dict(z.any()).default({}),
    github: z
      .object({
        repo: z.string().default("SunshnX/dsh-wechat-connecter"),
        checkUpdate: z.boolean().default(false),
      })
      .default({ repo: "SunshnX/dsh-wechat-connecter", checkUpdate: false }),
  })
  .volatile();

// ---------------------------------------------------------------------------
// Apply
// ---------------------------------------------------------------------------
function apply(ctx: any, _config: unknown) {
  const logger = (ctx.logger ? ctx.logger(name) : null) ?? console;
  const dataDir = join(resolveDshHome(), name);
  const defaultWorkspaceDir = join(dataDir, "workspace");
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(defaultWorkspaceDir, { recursive: true });

  const store = createConfigStore(dataDir);
  const sessionMap: SessionMapStore = createSessionMapStore(dataDir);

  // 人设 / 世界书 / 梗库改为独立文件存储（personas/、worldbooks/、memes.json）。
  // 旧版内嵌在 config.persona.cards 的正文在这里一次性迁移出去，之后清空。
  initLore(dataDir);
  try {
    const migrated = migrateLegacyLore(store.config);
    if (migrated > 0) {
      store.patch({ persona: { ...store.config.persona, cards: {} } } as any);
      logger.info(`[${name}] 已把人设从 config.json 迁移为 ${migrated} 个 .md 文件`);
    }
  } catch (error) {
    logger.warn(`[${name}] 人设文件迁移失败: ${String(error)}`);
  }

  // 记忆作用域：AsyncLocalStorage 在 agent.followup 的异步链里传播当前 peer，
  // 让记忆工具的读写按微信对端隔离（私聊/群各自独立记忆，global 兜底）。
  const peerScope = new AsyncLocalStorage<string>();

  // 文件式长期记忆（注入 + 工具），配置变更时热重建。
  let memoryHandle: ReturnType<typeof installMemory> | null = null;
  function refreshMemory() {
    try {
      memoryHandle?.close();
      // 记忆配置按对端生效：对端设置了 memoryEnabled=false 时，注入与工具都按「总开关关闭」处理。
      memoryHandle = installMemory(ctx, () => {
        const mem = store.config.memory;
        const peer = peerScope.getStore();
        if (peer && !resolvePeerPolicy(store.config, peer).memoryEnabled) {
          return { ...mem, enabled: false };
        }
        return mem;
      }, {
        info: (s) => logger.info?.(s),
        warn: (s) => logger.warn?.(s),
      }, () => peerScope.getStore() ?? "global");
    } catch (error) {
      logger.warn(`[${name}] 记忆功能初始化失败（已隔离）: ${String(error)}`);
      memoryHandle = null;
    }
  }
  refreshMemory();

  // 有效工作区：自定义目录（绝对路径且存在）优先；无效 / 不存在时回退默认目录
  // 并打 warn（不让新建会话失败），UI 通过 workspace.info 显示回退提示。
  function workspaceStatus() {
    const st = evaluateWorkspace(store.config.workspace ?? "", defaultWorkspaceDir);
    if (st.fallback) {
      diagOnce(
        `workspace-invalid:${st.configured}:${st.reason}`,
        "warn",
        `配置的工作区无效（${st.reason}：${st.configured}），已回退默认工作区：${st.effective}`,
      );
    }
    return st;
  }

  function resolveWorkspace(): string {
    return workspaceStatus().effective;
  }

  function workspaceInfoValue() {
    const st = workspaceStatus();
    return {
      custom: (store.config.workspace ?? "").trim(),
      effective: st.effective,
      default: defaultWorkspaceDir,
      configuredValid: st.configuredValid,
      fallback: st.fallback,
      reason: st.reason,
    };
  }

  const bridge = new BridgeProcess(store.config);
  const handles = new Map<string, { agent: any; dispose(): Promise<void> }>();
  const peerQueues = new Map<string, Promise<unknown>>();
  const inFlightPeers = new Set<string>();
  const lastReplied = new Map<string, number>();
  // 合并缓冲：peer -> 攒下的待处理消息 + 安静窗口计时（拟人：连发多条合并再回）。
  const pendingBatches = new Map<string, { msgs: InboundMessage[]; firstAt: number; timer?: NodeJS.Timeout }>();
  let depsInstalling = false;
  let depsResult: { ok: boolean; message: string } | null = null;
  let depsProgress: DepsProgress | null = null;
  /** wechatauto 升级/回退状态（物理备份 + 自动回退）。 */
  let upgradeResult: { ok: boolean; message: string; autoRolledBack?: boolean } | null = null;
  // 立即更新状态。
  let updating = false;
  let updateResult: { ok: boolean; message: string } | null = null;
  /** 更新进度：percent 0~100，-1 表示不确定；phase 是阶段名，line 是最新日志行。 */
  let updateProgress: { percent: number; phase: string; line: string; done: boolean } | null = null;
  // care 状态：上次主动搭话时间 + 今天已发次数（持久化到磁盘，重启不丢）。
  let careLastSentTs = 0;
  let careSentDay = "";
  let careSentToday = 0;
  const careStateFile = join(dataDir, "care-state.json");

  /** 启动时恢复：否则重启 DSH 会把「今日已发次数」清零，等于绕过每日上限。 */
  function loadCareState(): void {
    try {
      if (!existsSync(careStateFile)) return;
      const j = JSON.parse(readFileSync(careStateFile, "utf8"));
      if (Number.isFinite(Number(j?.lastSentTs))) careLastSentTs = Number(j.lastSentTs);
      if (Number.isFinite(Number(j?.sentToday))) careSentToday = Number(j.sentToday);
      if (typeof j?.day === "string") careSentDay = j.day;
      log(
        "info",
        `已恢复主动关心状态（${careSentDay || "未知日期"} 已发 ${careSentToday} 次，` +
          `上次 ${careLastSentTs ? new Date(careLastSentTs).toLocaleString("zh-CN") : "从未"}）`,
      );
    } catch (error) {
      logger.warn(`[${name}] 读取 care-state 失败: ${String(error)}`);
    }
  }

  function saveCareState(): void {
    try {
      writeFileSync(
        careStateFile,
        JSON.stringify({ day: careSentDay, sentToday: careSentToday, lastSentTs: careLastSentTs }),
        "utf8",
      );
    } catch (error) {
      logger.warn(`[${name}] 写入 care-state 失败: ${String(error)}`);
    }
  }
  /** 上一次「未触发」的原因，只在变化时写日志，避免轮询刷屏。 */
  let careLastReason = "";

  const log = (level: LogLine["level"], text: string) => bridge.log(level, text);
  /** 诊断日志去重：同一个 key 只打一次，避免轮询/高频事件把面板刷爆。 */
  const diagSeen = new Set<string>();
  function diagOnce(key: string, level: LogLine["level"], text: string) {
    if (diagSeen.has(key)) return;
    diagSeen.add(key);
    log(level, text);
  }
  const truncate = (text: string, max = 120) => (text.length > max ? `${text.slice(0, max)}…` : text);

  // -- 群聊规则状态（静默 / 限频 / 追问 / 冷场）--------------------------------
  const groupStates = new Map<string, GroupReplyState>();
  const groupStateFile = join(dataDir, "group-state.json");
  /** 本次插件进程启动后收到过消息的群（冷场开话题的前置条件，启动不立即触发）。 */
  const groupSeenInbound = new Set<string>();
  /** 群内最近发言者（防抢答用：别人刚在说话就别插嘴）。 */
  const groupLastSpeaker = new Map<string, { id: string; ts: number }>();

  function loadGroupStates(): void {
    try {
      if (!existsSync(groupStateFile)) return;
      const raw = JSON.parse(readFileSync(groupStateFile, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [peer, value] of Object.entries(raw)) {
          groupStates.set(peer, normalizeGroupState(value));
        }
      }
    } catch (error) {
      logger.warn(`[${name}] 读取 group-state 失败: ${String(error)}`);
    }
  }

  function saveGroupStates(): void {
    try {
      const obj: Record<string, GroupReplyState> = {};
      for (const [peer, state] of groupStates) obj[peer] = state;
      writeFileSync(groupStateFile, JSON.stringify(obj), "utf8");
    } catch (error) {
      logger.warn(`[${name}] 写入 group-state 失败: ${String(error)}`);
    }
  }

  function groupStateOf(peer: string): GroupReplyState {
    let state = groupStates.get(peer);
    if (!state) {
      state = emptyGroupState();
      groupStates.set(peer, state);
    }
    return state;
  }
  loadGroupStates();

  // -- 发送任务与回执（v0.5.8）--------------------------------------------------
  // 每轮发送落一条任务记录（最近 40 条持久化到 send-tasks.json），
  // 回执四级：confirmed / sent / unconfirmed / failed；后两级绝不自动重发。
  type SendTaskState = "queued" | "generating" | "sending" | "confirmed" | "sent" | "unconfirmed" | "failed";
  interface SendTaskRecord extends DiagnosticsSendTask {
    id: string;
    peer: string;
    kind: string;
    startedAt: number;
    state: SendTaskState;
    textPreview: string;
    textLength: number;
  }
  const MAX_SEND_TASKS = 40;
  const sendTasksFile = join(dataDir, "send-tasks.json");
  const sendTasks: SendTaskRecord[] = [];
  const pendingSends = new Map<string, (result: BridgeSendResult) => void>();

  function loadSendTasks(): void {
    try {
      if (!existsSync(sendTasksFile)) return;
      const raw = JSON.parse(readFileSync(sendTasksFile, "utf8"));
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === "object" && item.id) sendTasks.push(item as SendTaskRecord);
        }
        if (sendTasks.length > MAX_SEND_TASKS) sendTasks.splice(0, sendTasks.length - MAX_SEND_TASKS);
      }
    } catch (error) {
      logger.warn(`[${name}] 读取 send-tasks 失败: ${String(error)}`);
    }
  }

  function saveSendTasks(): void {
    try {
      writeFileSync(sendTasksFile, JSON.stringify(sendTasks.slice(-MAX_SEND_TASKS)), "utf8");
    } catch (error) {
      logger.warn(`[${name}] 写入 send-tasks 失败: ${String(error)}`);
    }
  }

  function pushSendTask(task: SendTaskRecord): void {
    sendTasks.push(task);
    if (sendTasks.length > MAX_SEND_TASKS) sendTasks.splice(0, sendTasks.length - MAX_SEND_TASKS);
    saveSendTasks();
  }

  function findSendTask(id: string): SendTaskRecord | undefined {
    return sendTasks.find((t) => t.id === id);
  }

  function updateSendTask(id: string, patch: Partial<SendTaskRecord>): SendTaskRecord | undefined {
    const task = findSendTask(id);
    if (!task) return undefined;
    Object.assign(task, patch);
    saveSendTasks();
    return task;
  }

  function previewText(text: string, max = 40): string {
    const t = String(text ?? "").replace(/\s+/g, " ").trim();
    return t.length > max ? `${t.slice(0, max)}…` : t;
  }

  function receiptLabel(receipt?: string): string {
    switch (receipt) {
      case "confirmed": return "已确认";
      case "sent": return "已发送";
      case "unconfirmed": return "待核对";
      case "failed": return "失败";
      default: return String(receipt ?? "未知");
    }
  }

  loadSendTasks();

  // 桥接 emit send_result → 兑现等待中的 Promise。
  bridge.onSendResult = (result: BridgeSendResult) => {
    const resolver = result.attemptId ? pendingSends.get(result.attemptId) : undefined;
    if (resolver) {
      pendingSends.delete(result.attemptId);
      resolver(result);
      return;
    }
    // 迟到的回执（已超时落定）：只记日志，不改已落定状态，也绝不触发重发。
    log("debug", `收到迟到/未知的发送回执 attempt=${result.attemptId || "?"} receipt=${result.receipt} stage=${result.stage}`);
  };

  /** 发一条文本并等待桥接回执；超时按 unconfirmed 落定，绝不自动重发。 */
  async function sendOneWithReceipt(peer: string, text: string): Promise<BridgeSendResult> {
    if (bridge.status !== "running") {
      return { attemptId: "", who: peer, ok: false, receipt: "failed", stage: "bridge-unavailable", detail: "桥接未运行", elapsedMs: 0 };
    }
    const attemptId = `s${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const started = Date.now();
    return await new Promise<BridgeSendResult>((resolve) => {
      const timer = setTimeout(() => {
        if (pendingSends.delete(attemptId)) {
          resolve({ attemptId, who: peer, ok: false, receipt: "unconfirmed", stage: "no-bridge-result", detail: "等待桥接发送结果超时", elapsedMs: Date.now() - started });
        }
      }, 90_000);
      pendingSends.set(attemptId, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
      const ok = bridge.sendText(peer, text, store.config.sendMode, attemptId);
      if (!ok) {
        clearTimeout(timer);
        pendingSends.delete(attemptId);
        resolve({ attemptId, who: peer, ok: false, receipt: "failed", stage: "bridge-send-failed", detail: "无法写入桥接进程", elapsedMs: Date.now() - started });
      }
    });
  }

  /** 汇总多条气泡的回执：取最差的（failed > unconfirmed > sent > confirmed）。 */
  function aggregateReceipt(results: BridgeSendResult[]): SendReceipt {
    const rank: Record<SendReceipt, number> = { confirmed: 0, sent: 1, unconfirmed: 2, failed: 3 };
    let worst: SendReceipt = results.length ? results[0].receipt : "failed";
    for (const r of results) {
      if (rank[r.receipt] > rank[worst]) worst = r.receipt;
    }
    return worst;
  }

  // 朋友圈工具（模型自主决定读/点赞/评论）。
  const momentsDispose = installMomentsTools(ctx, {
    bridge: { get status() { return bridge.status; }, request: (cmd, t) => bridge.request(cmd, t) },
    log: (level, text) => log(level, text),
    getEnabled: () => {
      if (store.config.moments?.enabled === false) return false;
      const peer = peerScope.getStore();
      if (peer && !resolvePeerPolicy(store.config, peer).momentsEnabled) return false;
      return true;
    },
  });

  // -- agent creation / resume ---------------------------------------------
  // 人设注入是第一优先级：在任何其他逻辑之前执行，且完全异常隔离——
  // 即便人设解析/注册出错，也只告警，绝不抛错拖垮 agent 的创建/恢复。
  /** 从 agentCtx / 顶层 ctx 找 systemPrompt 服务（DSH 0.3 起可能只在其中一处可用）。 */
  function findSystemPrompt(agentCtx?: any): { sp: any; from: string } | null {
    const sources: Array<[string, () => any]> = [
      ["agentCtx.systemPrompt", () => agentCtx?.systemPrompt],
      ["agentCtx.get(systemPrompt)", () => agentCtx?.get?.("systemPrompt")],
      ["ctx.get(systemPrompt)", () => ctx.get?.("systemPrompt")],
      ["ctx.systemPrompt", () => (ctx as any).systemPrompt],
    ];
    for (const [from, pick] of sources) {
      try {
        const sp = pick();
        if (sp && typeof sp.section === "function") return { sp, from };
      } catch {
        /* 换下一个来源 */
      }
    }
    return null;
  }

  /**
   * 每个 agent 作用域里注册的「我们的人设段」disposer。
   * 反复调用时先撤掉上一次的再注册，避免一层层堆叠。
   */
  const personaSectionDisposers = new WeakMap<object, () => void>();
  /** 上一次注入的文本，相同就只静默重注册（不重复打日志）。 */
  const personaTextCache = new WeakMap<object, string>();

  /**
   * 注册（覆盖）人设段。
   *
   * 背景：DSH 0.3 的「聊天模式」Agent 预设挂了一个 complete: true 的
   * deployment:persona-prefix（文本是「该助手为DeepSeek，由深度求索公司创造。」）。
   * complete 段会成为系统提示词的唯一段，其余 section 全被丢——所以只注册
   * 自己的段落没用，必须**占用同一个 name** 且显式 complete: false 把它顶掉，
   * 这会同时解除 complete 独占，让世界书等其他段恢复可见。
   *
   * 调用时机：setup 里注册一次；每次 followup 前再 ensure 一次；
   * agent/pre-step 钩子里也 ensure 一次——因为聊天模式 presetz 的挂载发生在
   * 会话首次 running（turn/start 前），必然晚于 setup，只靠 setup 会被覆盖。
   */
  function ensurePersonaSection(agentCtx: any): void {
    if (!agentCtx) return;
    const found = findSystemPrompt(agentCtx);
    if (!found) return;

    // 先撤上一轮注册的（如果有），避免名字相同的段多层叠加。
    const prev = personaSectionDisposers.get(agentCtx);
    if (prev) {
      try {
        prev();
      } catch {
        /* ignore */
      }
      personaSectionDisposers.delete(agentCtx);
    }

    const text = activePersonaText(store.config);
    if (!text) return;

    try {
      const disposers: Array<() => void> = [];
      // 人设：占同名槽 + complete:false，解除聊天模式 preset 的 complete 独占
      disposers.push(
        found.sp.section({
          name: PERSONA_SECTION_NAME,
          order: PERSONA_SECTION_ORDER,
          text,
          complete: false,
          interpolate: false,
        }) as () => void,
      );
      // 内置身份句「You are an AI agent powered by DeepSeek Harness.」（harness:identity, -1000）：
      // 聊天模式 complete 时它本来也不显示；我们解除 complete 后它冒出来会跟人设抢身份，
      // 于是同时在同 scope 里注册同名空段把它盖掉。
      disposers.push(
        found.sp.section({
          name: "harness:identity",
          order: -1000,
          text: "",
          complete: false,
          interpolate: false,
        }) as () => void,
      );
      personaSectionDisposers.set(agentCtx, () => {
        for (const d of disposers) {
          try {
            if (typeof d === "function") d();
          } catch {
            /* ignore */
          }
        }
      });
      if (personaTextCache.get(agentCtx) !== text) {
        personaTextCache.set(agentCtx, text);
        log(
          "info",
          `人设已注入（${text.length} 字，段 ${PERSONA_SECTION_NAME}，complete=false，来源 ${found.from}）`,
        );
      }
    } catch (error) {
      logger.warn(`[${name}] 人设注入异常（已隔离）: ${String(error)}`);
    }
  }

  const setup = async (agentCtx: any) => {
    // 这个回调只在 agent 创建/恢复时跑一次，任何异常都不能影响 agent 本身。

    // -- 先挂载配置的 Agent 预设（DSH 0.3+）--
    // 要在人设覆盖之前：聊天模式等预设会注册 complete 的人设段，
    // 必须在其之后再注册同名 complete:false 那段，才能接管系统提示词。
    const presetId = String((store.config as any).agentPreset ?? "").trim();
    if (presetId) {
      try {
        const presets = (ctx as any).get?.("agentPresets");
        if (presets?.mount) {
          const mounted = await presets.mount(agentCtx, presetId);
          log("info", `已为会话挂载 Agent 预设：${mounted?.id ?? presetId}`);
        } else {
          log("warn", `配置了 Agent 预设「${presetId}」，但当前 DSH 没有 agentPresets 服务（需 0.3+），已忽略`);
        }
      } catch (error) {
        logger.warn(`[${name}] 挂载 Agent 预设「${presetId}」失败: ${String(error)}`);
        log("warn", `挂载 Agent 预设「${presetId}」失败：${String(error)}`);
      }
    }

    const found = findSystemPrompt(agentCtx);
    if (!found) {
      logger.warn(`[${name}] systemPrompt 服务不可用，跳过人设/世界书注入`);
      return;
    }

    // 人设：同名槽 + complete:false（详见 ensurePersonaSection 注释）
    ensurePersonaSection(agentCtx);

    // 每步开始前再 ensure 一次：聊天模式 preset 的挂载晚于 setup，
    // 只靠 setup 里的注册会立刻被它覆盖掉。
    try {
      agentCtx.on?.("agent/pre-step", async (_payload: any, next: any) => {
        ensurePersonaSection(agentCtx);
        return typeof next === "function" ? await next() : undefined;
      });
    } catch (error) {
      logger.warn(`[${name}] 注册 agent/pre-step 人设钩子失败: ${String(error)}`);
    }

    // -- 世界书：只注入「无关键词」的常驻条目；关键词条目在每轮消息里按需拼接 --
    try {
      const wb = worldbookSection(store.config);
      if (wb) {
        found.sp.section(wb);
        log("info", `世界书常驻条目已注入（段 ${wb.name}）`);
      }
    } catch (error) {
      logger.warn(`[${name}] 世界书注入异常（已隔离）: ${String(error)}`);
    }
  };

  // 默认模型路由：未显式选模型的 Session 跟随 DSH 默认模型（参考官方 ApiSessionAgentController）。
  function agentOptions(): { provider: string; model: string; reasoningEffort?: string } | undefined {
    // 用户显式指定了模型 → 优先使用。
    const picked = store.config.model;
    if (picked?.provider && picked?.model) {
      return { provider: picked.provider, model: picked.model };
    }
    // 否则跟随默认模型（跟随工作区 / DSH 默认）。
    try {
      const defaults = ctx.get("agentDefaultModel");
      const sel = defaults?.currentSelection?.();
      if (sel && sel.provider && sel.model) {
        return {
          provider: sel.provider,
          model: sel.model,
          ...(sel.reasoningEffort === undefined ? {} : { reasoningEffort: String(sel.reasoningEffort) }),
        };
      }
    } catch (error) {
      logger.warn(`[${name}] 读取默认模型失败: ${String(error)}`);
    }
    return undefined;
  }

  const TITLE_PREFIX = "微信 · ";

  /** 读取会话当前标题（从事件源 fold，最可靠对齐 dsh-im）。 */
  function currentSessionTitle(session: any): string {
    try {
      const events = typeof session?.snapshotEvents === "function"
        ? session.snapshotEvents()
        : session?.events;
      if (!Array.isArray(events)) return "";
      for (let i = events.length - 1; i >= 0; i -= 1) {
        const ev = events[i];
        if (ev?.type === "session/title" && typeof ev?.data?.title === "string") {
          return ev.data.title;
        }
      }
    } catch {
      /* ignore */
    }
    return "";
  }

  /** 把会话标题设为「微信 · 对端名字」（对齐 dsh-im 的渠道标题前缀）。 */
  function applySessionTitle(agent: any, peer: string, peerType: PeerType, displayName: string) {
    if (!store.config.autoRenameTitle) return;
    try {
      const session = agent?.session;
      if (!session) return;
      const raw = String(displayName || "").trim();
      // 没拿到昵称（还是 wxid / 空）时用类型标签兜底，保证标题可读。
      const label = raw && raw !== peer ? raw : (peerType === "group" ? "微信群" : "微信好友");
      const title = `${TITLE_PREFIX}${label}`.slice(0, 80);
      // 直接读事件源判断当前标题是否已是目标，避免缓存漂移导致永久跳过。
      if (currentSessionTitle(session) === title) return;
      // 优先用注入的 sessionTitle 服务（rename 会把标题 pin 成 user source，
      // DSH 的自动标题生成就不会覆盖）；兜底直接写 session/title 事件。
      const titleSvc = ctx.sessionTitle;
      if (titleSvc && typeof titleSvc.rename === "function") {
        titleSvc.rename(session, title);
      } else if (typeof session.append === "function") {
        session.append("session/title", {
          title,
          messageSeqs: [],
          source: { kind: "user" },
        });
      } else {
        return;
      }
      log("info", `会话标题：${title}`);
    } catch (error) {
      logger.warn(`[${name}] 设置会话标题失败 (${peer}): ${String(error)}`);
    }
  }

  async function getOrCreateAgent(peer: string, peerType: PeerType, displayName: string): Promise<any> {
    const agents = ctx.get("agents");
    const options = agentOptions();
    const existing = sessionMap.get(peer);

    if (existing) {
      // 1. 同一进程内 agent 仍存活 → 直接复用，避免重复 resume/create。
      const live = agents.get(existing.sessionId);
      if (live) {
        sessionMap.touch(peer);
        ensurePersonaSection((live as any)?.ctx ?? live);
        return live;
      }
      // 2. 无 live agent（插件重启后）→ 用持久化会话恢复历史。
      try {
        const handle = await agents.resume({
          resumeSessionId: existing.sessionId,
          agentOptions: options,
          setup,
        });
        handles.set(peer, handle);
        ensurePersonaSection((handle.agent as any)?.ctx ?? handle.agent);
        return handle.agent;
      } catch (error) {
        logger.warn(`[${name}] resume ${peer} 失败，将新建会话: ${String(error)}`);
        sessionMap.remove(peer);
      }
    }
    // 3. 新建会话。
    const sessionId = randomUUID();
    const cwd = resolveWorkspace();
    mkdirSync(cwd, { recursive: true });
    const handle = await agents.create({
      sessionId,
      meta: { cwd },
      agentOptions: options,
      setup,
    });
    sessionMap.set(peer, { sessionId, peerType, displayName, lastSeen: Date.now() });
    handles.set(peer, handle);
    ensurePersonaSection((handle.agent as any)?.ctx ?? handle.agent);
    return handle.agent;
  }

  /**
   * 模型表示「这轮不发言」的各种写法。
   *
   * 之前只匹配半角 `(跳过)`，但模型实际输出的常是全角 `（跳过）`，
   * 于是标记本身被当成正文发到了微信。这里先去掉所有括号/标点/空白再比对，
   * 全角半角、加不加括号、带不带句号都能认出来。
   */
  function isSkipReply(text: string): boolean {
    const t = String(text ?? "").trim();
    if (!t) return false;
    const bare = t.replace(/[（）()\[\]【】{}<>《》"'“”‘’\s。．.!！?？,，;；:：~～—\-]/g, "");
    if (/^(跳过|跳過|略过|略過|暂不|暫不|暂不打扰|不打扰|不发言|沉默|不用了|先不说)$/.test(bare)) return true;
    // 「跳过」出现在很短的一句话里（如「这轮跳过吧」）也算跳过。
    if (bare.length <= 6 && /(跳过|跳过这轮|略过)/.test(bare)) return true;
    return false;
  }

  /**
   * 收集会话里的 assistant 文本。
   * 主路径用 session.deriveMessages()；如果该 API 在新版 DSH 里不可用/返回空，
   * 退回用 snapshotEvents() 从事件流里 fold —— 否则会误判成「模型没回复」而静默不发。
   */
  function assistantTexts(agent: any): string[] {
    const pickText = (content: any[]): string =>
      (content ?? [])
        .filter((b: any) => b?.type === "text")
        .map((b: any) => b.text)
        .join("\n")
        .trim();

    try {
      const messages = agent?.session?.deriveMessages?.() ?? [];
      if (Array.isArray(messages) && messages.length) {
        const out: string[] = [];
        for (const m of messages) {
          if (m?.role !== "assistant") continue;
          const text = pickText(m.content);
          if (text) out.push(text);
        }
        if (out.length) return out;
      }
    } catch {
      /* 主路径不可用，走兜底 */
    }

    try {
      const events = agent?.session?.snapshotEvents?.() ?? [];
      const out: string[] = [];
      for (const e of events) {
        if (e?.type !== "assistant/message") continue;
        const text = pickText(e?.data?.message?.content);
        if (text) out.push(text);
      }
      return out;
    } catch {
      return [];
    }
  }

  function extractLastAssistantText(agent: any): string {
    const all = assistantTexts(agent);
    return all[all.length - 1] ?? "";
  }

  function assistantCount(agent: any): number {
    return assistantTexts(agent).length;
  }

  function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), ms);
      promise.then(
        (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        (e) => {
          clearTimeout(timer);
          reject(e);
        },
      );
    });
  }

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  /** Unix 秒 → `2026-12-11 18:30`，朋友圈时间。 */
  function formatMomentTime(ts: number): string {
    if (!ts) return "时间未知";
    const d = new Date(ts * 1000);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  /**
   * 下载朋友圈图片并转成 base64，供多模态消息使用。
   * 只接受 image/*、限制 2MB、10 秒超时；任何失败都返回 null（退化为纯文字提问）。
   * 返回的字段名是 `mediaType`（驼峰），对齐 DSH 宿主的多模态内容块约定。
   */
  async function fetchImageAsDataUrl(url: string): Promise<{ mediaType: string; data: string } | null> {
    try {
      if (!/^https?:\/\//i.test(url)) return null;
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 10_000);
      const res = await fetch(url, { signal: ac.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const type = String(res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!type.startsWith("image/")) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0 || buf.length > 2 * 1024 * 1024) return null;
      return { mediaType: type, data: buf.toString("base64") };
    } catch {
      return null;
    }
  }

  /** 按魔数判定图片 MIME（不信任扩展名），对齐 dsh-im 的 detectedImageMediaType。 */
  function detectImageMediaType(data: Buffer): string | null {
    if (data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) return "image/png";
    if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
    if (data.length >= 6) {
      const sig = data.subarray(0, 6).toString("ascii");
      if (sig === "GIF87a" || sig === "GIF89a") return "image/gif";
    }
    if (data.length >= 12 && data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
    if (data.length >= 2 && data[0] === 0x42 && data[1] === 0x4d) return "image/bmp";
    return null;
  }

  /**
   * 读本地图片源文件 → base64（供多模态 followup 使用）。
   * 桥接把微信图片解密落盘后回传路径，这里读字节、按魔数判 MIME、限制 8MB；
   * 任何失败都返回 null（退化为纯文字，绝不让整轮消息被一张图搞没）。
   */
  function localImageAsDataUrl(path: string): { mediaType: string; data: string } | null {
    try {
      if (!path || !existsSync(path)) return null;
      const stat = statSync(path);
      if (!stat.isFile() || stat.size <= 0 || stat.size > 8 * 1024 * 1024) return null;
      const buf = readFileSync(path);
      const mediaType = detectImageMediaType(buf);
      if (!mediaType) return null;
      return { mediaType, data: buf.toString("base64") };
    } catch {
      return null;
    }
  }

  /**
   * 把 base64 图片转成 DSH 0.3 认可的**附件引用块**。
   *
   * 关键：DSH 的 UserMessage 图片块必须是 `{ type:"image", attachment: ImageAttachmentRef }`，
   * 即先经 `ctx.attachments.saveImages()` 把字节持久化、拿到不可变引用；直接塞
   * `{ type:"image", mediaType, data }` 不会被识别为图片，会被降级成文本（表现为
   * `@long-text:"{...base64...}"`），模型收到巨型字符串后底层传输失败
   * （DeepSeek Messages transport failed）。这正是 dsh-im 走附件管线的做法。
   */
  async function toImageBlock(img: { mediaType: string; data: string; name?: string }): Promise<any | null> {
    try {
      const store = ctx.get?.("attachments") ?? (ctx as any).attachments;
      if (!store?.saveImages) {
        log("warn", "DSH 未提供 attachments 服务，图片改为文字占位");
        return null;
      }
      const bytes = Buffer.from(img.data, "base64");
      if (!bytes.length) return null;
      const refs = await store.saveImages([{
        data: new Uint8Array(bytes),
        mediaType: img.mediaType,
        name: img.name ?? "image.jpg",
      }]);
      const ref = Array.isArray(refs) ? refs[0] : null;
      if (!ref) return null;
      return { type: "image", attachment: ref };
    } catch (error) {
      log("warn", `图片转附件失败：${String(error)}`);
      return null;
    }
  }

  /**
   * 把一条回复按人设规则拆气泡、加打字延迟、逐条发送（微信消息与定时投递共用）。
   * 每条气泡等待桥接的结构化回执；汇总写进发送任务记录（最近 40 条）。
   * 任何一条 unconfirmed/failed 就停发后续气泡，绝不自动重发。
   */
  async function sendBubbles(peer: string, replyText: string, inboundText: string, tag = "回复", opts: { kind?: string; taskId?: string } = {}) {
    const bubbles = humanizeReply(store.config, replyText, inboundText);
    const startedAt = Date.now();
    let taskId = opts.taskId;
    if (bubbles.length === 0) {
      log("warn", `${tag} ${peer}：拟人化后没有可发送内容（原文 ${replyText.length} 字），未发送`);
      const existing = taskId ? findSendTask(taskId) : undefined;
      if (taskId) {
        updateSendTask(taskId, {
          state: "failed", receipt: "failed", stage: "humanize-empty",
          detail: `拟人化后没有可发送内容（原文 ${replyText.length} 字）`,
          doneAt: Date.now(), elapsedMs: Date.now() - (existing?.startedAt ?? startedAt),
        });
      }
      return;
    }
    if (!taskId) {
      taskId = `t${startedAt}_${Math.random().toString(36).slice(2, 8)}`;
      pushSendTask({
        id: taskId, peer, peerName: sessionMap.get(peer)?.displayName ?? "", kind: opts.kind ?? "reply",
        startedAt, state: "sending", textPreview: previewText(bubbles.join(" / ")), textLength: bubbles.join("").length,
        bubbles: bubbles.length,
      });
    } else {
      updateSendTask(taskId, {
        state: "sending", kind: opts.kind ?? findSendTask(taskId)?.kind ?? "reply",
        bubbles: bubbles.length, textPreview: previewText(bubbles.join(" / ")), textLength: bubbles.join("").length,
      });
    }
    const results: BridgeSendResult[] = [];
    for (const bubble of bubbles) {
      // 拟人打字延迟：按字数停顿，模拟真人逐字输入，单条消息封顶。
      if (store.config.humanize.typingDelay) {
        const chars = [...bubble].length;
        const delay = Math.min(
          chars * store.config.humanize.typingDelayPerCharMs,
          store.config.humanize.typingDelayMaxMs,
        );
        if (delay > 0) await sleep(delay);
      }
      const result = await sendOneWithReceipt(peer, bubble);
      results.push(result);
      if (result.ok) {
        log("info", `${tag} ${peer}：${truncate(bubble)}（${receiptLabel(result.receipt)}${result.stage ? ` · ${result.stage}` : ""}）`);
      } else if (result.receipt === "unconfirmed") {
        log("warn", `${tag} ${peer}：发送结果待核对（${result.stage}${result.detail ? `：${result.detail}` : ""}）— 请先看微信原会话，不要重复点发送；${truncate(bubble)}`);
      } else {
        log("error", `${tag} ${peer}：发送失败（${result.stage}${result.detail ? `：${result.detail}` : ""}）— ${truncate(bubble)}`);
      }
      if (result.receipt === "unconfirmed" || result.receipt === "failed") {
        // 状态不明或失败时不再继续发后续气泡，避免把会话搅乱；也绝不自动重发。
        break;
      }
      if (store.config.humanize.bubbleGapMs > 0) await sleep(store.config.humanize.bubbleGapMs);
    }
    const receipt = aggregateReceipt(results);
    const doneAt = Date.now();
    const last = results[results.length - 1];
    updateSendTask(taskId, {
      state: receipt,
      receipt,
      stage: last?.stage ?? "none",
      detail: results.filter((r) => r.detail).map((r) => r.detail).join("; ").slice(0, 200),
      doneAt,
      elapsedMs: doneAt - startedAt,
    });
    if (receipt === "confirmed" || receipt === "sent") {
      lastReplied.set(peer, Date.now());
      sessionMap.touch(peer);
    } else {
      log("warn", `${tag} ${peer}：未全部发出（${receiptLabel(receipt)}），不自动重发；请在「发送记录」查看并核对微信原会话`);
    }
  }

  // -- 主动关心（care）------------------------------------------------------
  // 定时器按规则判定「现在该不该主动搭话」，时机到了就触发目标对端的 agent，
  // 模型自主决定发什么（甚至决定不发——回复为空就跳过）。
  // 轮询间隔由 care.pollMinutes 控制（默认 10 分钟），可热更新。
  function carePollMs(): number {
    const raw = Number(store.config.care?.pollMinutes);
    const minutes = Number.isFinite(raw) && raw > 0 ? raw : 10;
    return Math.max(1, Math.min(1440, Math.floor(minutes))) * 60_000;
  }

  function careTargets(): string[] {
    const peers = sessionMap.list().map((s) => s.peer);
    const whitelist = (store.config.care?.targets ?? []).map((t) => t.trim()).filter(Boolean);
    if (!whitelist.length) return peers;
    // 白名单按「wxid 精确 或 显示名包含」匹配。
    return peers.filter((p) => whitelist.some((w) => p === w || p.includes(w) || w.includes(p)));
  }

  /** 真正触发一次搭话（force=测试：绕过静默/频率，且不改记账）。 */
  async function careFire(peer: string, force = false) {
    try {
      if (inFlightPeers.has(peer) && !force) {
        log("debug", `主动搭话跳过 ${peer}：该会话正在处理消息`);
        return;
      }
      const peerType: PeerType = peer.endsWith("@chatroom") ? "group" : "contact";
      const displayName = sessionMap.list().find((s) => s.peer === peer)?.binding.displayName ?? "";
      const agent = await getOrCreateAgent(peer, peerType, displayName);

      // 让模型自主决定是否搭话、搭什么话。
      // 主动搭话是插件发起的，模型没有"现在几点"的上下文，不注入时间容易出现
      // 半夜说早上好、隔天还当同一天的情况 —— 这里显式给出完整时间。
      const before = assistantCount(agent);
      const nowStamp = (() => {
        const d = new Date();
        const p = (n: number) => String(n).padStart(2, "0");
        const week = ["日", "一", "二", "三", "四", "五", "六"][d.getDay()];
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}（周${week}）`;
      })();
      const prompt = peerType === "group"
        ? `[主动搭话] 现在是 ${nowStamp}。这是主动关心群聊的时机。你可以选择发一句自然的关心/问候，或决定暂不发言（直接回复「(跳过)」即可）。若决定发言，请发一条简短自然的群聊消息，问候语要符合当前时段。`
        : `[主动搭话] 现在是 ${nowStamp}。这是主动关心对方的好时机。你可以选择发一句自然的问候或关心（结合你们最近的聊天），或决定暂不打扰（直接回复「(跳过)」即可）。问候语要符合当前时段（清晨/上午/午后/傍晚/深夜），不要出现时间错位的说法。`;

      // 顺手看一眼最近的朋友圈，让问候能落到具体的事上（可在设置里关）。
      // 只取最新一条：说多了反而是背流水账。有图就把图一起带过去，模型能真的"看到"。
      let momentText = "";
      let momentImage: { mediaType: string; data: string } | null = null;
      if (
        store.config.care?.readMoments !== false
        && store.config.moments?.enabled !== false
        && bridge.status === "running"
      ) {
        try {
          const evt = (await bridge.request({ type: "moments_list", limit: 12, withMedia: true }, 20_000)) as any;
          const items = Array.isArray(evt?.data) ? evt.data : [];
          const hasBody = (m: any) => Boolean(String(m?.text || "").trim() || String(m?.mediaHint || "").trim());
          const others = items.filter((m: any) => !m.own && hasBody(m));
          const own = displayName
            ? others.filter((m: any) => String(m.nickname || "").trim() === displayName)
            : [];
          const latest = (own.length ? own : others)[0] as any;
          if (latest) {
            const when = latest.create_time ? formatMomentTime(Number(latest.create_time)) : "时间未知";
            const bodyText = String(latest.text || "").replace(/\s+/g, " ").trim().slice(0, 60)
              || `[${latest.mediaHint || "图片或视频"}]`;
            momentText = `\n\n【对方最新的朋友圈】\n${latest.nickname} · ${when}\n${bodyText}\n（想接话题就自然提一句，别硬凑；不想提就忽略这段。）`;

            // 有图就取第一张发给模型（视频不取，太大）。
            const firstUrl = String((latest.mediaUrls ?? [])[0] ?? "");
            if (firstUrl) momentImage = await fetchImageAsDataUrl(firstUrl);
          }
          log("debug", `主动搭话读取朋友圈：${latest ? `取到最新一条（${latest.nickname}）` : "没有可用动态"}${momentImage ? "，含 1 张图片" : ""}`);
        } catch (error) {
          log("debug", `主动搭话读取朋友圈失败：${String(error)}`);
        }
      }
      const finalPrompt = prompt + momentText;
      await peerScope.run(peer, async () => {
        // 朋友圈图片同样必须先存成 DSH 附件引用，再放 image 块；
        // 附件化失败就退回纯文字，不能让「多发一张图」把整次主动搭话搞没。
        const imageBlock = momentImage ? await toImageBlock(momentImage) : null;
        const content: any[] = [{ type: "text", text: finalPrompt }];
        if (imageBlock) content.push(imageBlock);
        agent.followup({
          id: randomUUID(),
          role: "user",
          content,
          source: { kind: "user" },
        });
        return withTimeout(agent.whenIdle(), 120_000);
      }).catch(() => {
        logger.warn(`[${name}] 主动搭话 ${peer} 等待超时，跳过`);
      });

      // 兜底轮询：followup 是异步投递，若 agent 当时正好 idle，whenIdle() 可能在
      // 新的一轮还没启动时就返回，assistantCount 仍是旧值 —— 会误判成「没回复」。
      // 这里补一个短暂轮询，等消息真正落进会话。
      let waited = 0;
      while (assistantCount(agent) <= before && waited < 15_000) {
        await sleep(300);
        waited += 300;
      }

      if (assistantCount(agent) <= before) {
        log("warn", `主动搭话 ${peer}：模型没有产生新回复（等待 ${waited}ms 后仍未写入会话，可能是 followup 未被处理）`);
        return;
      }
      const replyText = extractLastAssistantText(agent);
      if (!replyText) {
        log("warn", `主动搭话 ${peer}：取到了新 assistant 消息但正文为空`);
        return;
      }
      if (isSkipReply(replyText)) {
        log("info", `主动搭话 ${peer}：模型选择跳过（${truncate(replyText, 40)}）`);
        return;
      }

      await sendBubbles(peer, replyText, "", force ? "主动搭话(测试)" : "主动搭话", { kind: "care" });
      if (!force) {
        careLastSentTs = Date.now();
        careSentToday += 1;
        saveCareState();
      }
      logger.info(`[${name}] 主动搭话${force ? "(测试)" : ""} ${peer}：${truncate(replyText)}`);
    } catch (error) {
      logger.warn(`[${name}] 主动搭话异常: ${String(error)}`);
    }
  }

  async function careTick() {
    try {
      if (!store.config.care?.enabled) return;
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      if (careSentDay !== day) {
        careSentDay = day;
        careSentToday = 0;
        saveCareState();
      }
      const decision = careDue(store.config.care, { lastSentTs: careLastSentTs, sentToday: careSentToday, now });
      if (!decision.due) {
        // 只在原因变化时打一条，避免每轮轮询刷屏；这样用户能看到「为什么没发」。
        if (careLastReason !== decision.reason) {
          careLastReason = decision.reason;
          const reasonText: Record<string, string> = {
            disabled: "主动关心未启用",
            out_of_window: "不在允许的时间窗内",
            daily_limit: "已达今日上限",
            too_soon: "距上次搭话还太近",
            due: "已到期",
          };
          log(
            "debug",
            `主动搭话未触发：${reasonText[decision.reason] ?? decision.reason}` +
            `（今日 ${decision.sentToday}/${decision.maxPerDay}，` +
            `距上次 ${decision.gapMinutes === null ? "从未发过" : decision.gapMinutes + " 分钟"}，` +
            `当前 ${decision.now}）`,
          );
        }
        return;
      }
      careLastReason = "";

      // 选一个不在静默期、当前空闲的目标。
      const quietMs = Math.max(0, store.config.care.quietAfterMinutes ?? 20) * 60_000;
      const targets = careTargets();
      if (targets.length === 0) {
        log("warn", `主动搭话没有可用目标：还没有任何微信对端绑定到会话（先收发一条消息）`);
        return;
      }
      const candidate = targets.find((peer) => {
        if (inFlightPeers.has(peer)) return false;
        if (resolvePeerPolicy(store.config, peer).paused) return false;
        const last = lastReplied.get(peer) ?? 0;
        return now - last > quietMs;
      });
      if (!candidate) {
        log("debug", `主动搭话暂缓：${targets.length} 个目标都在安静期内（${store.config.care.quietAfterMinutes ?? 20} 分钟内有过互动）`);
        return;
      }

      await careFire(candidate);
    } catch (error) {
      logger.warn(`[${name}] 主动搭话循环异常: ${String(error)}`);
    }
  }

  let careTimer: NodeJS.Timeout | null = null;

  /** 按当前 care.pollMinutes 重新调度轮询定时器（配置热更新时也会调用）。 */
  function scheduleCare() {
    if (careTimer) clearInterval(careTimer);
    careTimer = null;
    if (!store.config.care?.enabled) return;
    careTimer = setInterval(() => { void careTick(); }, carePollMs());
  }

  scheduleCare();
  // 启动后稍等再做第一次判定（等 agent/会话就绪）。
  setTimeout(() => { void careTick(); }, 60_000);
  if (store.config.care?.enabled) {
    log(
      "info",
      `主动关心已启用：每 ${store.config.care.everyMinutes} 分钟判定一次` +
      `（轮询间隔 ${Math.round(carePollMs() / 60_000)} 分钟，±${store.config.care.jitterMinutes} 抖动，` +
      `每日上限 ${store.config.care.maxPerDay}，时间窗 ${(store.config.care.windows ?? []).join(" / ") || "全天"}）`,
    );
  } else {
    log("info", "主动关心未启用");
  }

  // -- 冷场开话题（逐群开启）---------------------------------------------------
  // 群里安静够久（且到了时间窗 / 没超每日上限）时，让模型按人设自然开个话题；
  // 和 care 一样：时机由纯函数判定，内容由模型自主决定（可用「(跳过)」拒绝）。
  let coldStartTimer: NodeJS.Timeout | null = null;
  const coldStartLastReason = new Map<string, string>();

  function hasColdStartEnabled(): boolean {
    const g = store.config.group;
    if (g?.coldStart?.enabled) return true;
    return Object.values(g?.perGroup ?? {}).some((r) => Boolean(r?.coldStart?.enabled));
  }

  async function coldStartFire(peer: string) {
    try {
      const nowStamp = (() => {
        const d = new Date();
        const p = (n: number) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
      })();
      const binding = sessionMap.list().find((s) => s.peer === peer)?.binding;
      const displayName = binding?.displayName ?? "";
      const agent = await getOrCreateAgent(peer, "group", displayName);
      const before = assistantCount(agent);
      const idle = effectiveGroupRule(store.config, peer).coldStart.idleMinutes;
      const prompt =
        `[冷场开话题] 现在是 ${nowStamp}。这个群已经安静了大约 ${idle} 分钟。` +
        `请按你的人设，像群里有人自然想起什么一样开个话题或说句话；也可以决定不发言（直接回复「(跳过)」即可）。` +
        `只发简短自然的一两句，不要提「冷场」「开话题」「很久没说话」这类元话，也不要复述以前的聊天内容。`;
      await peerScope.run(peer, async () => {
        agent.followup({
          id: randomUUID(),
          role: "user",
          content: [{ type: "text", text: prompt }],
          source: { kind: "user" },
        });
        return withTimeout(agent.whenIdle(), 120_000);
      }).catch(() => {
        logger.warn(`[${name}] 冷场开话题 ${peer} 等待超时，跳过`);
      });
      let waited = 0;
      while (assistantCount(agent) <= before && waited < 15_000) {
        await sleep(300);
        waited += 300;
      }
      if (assistantCount(agent) <= before) {
        log("warn", `冷场开话题 ${peer}：模型没有产生新回复（等待 ${waited}ms）`);
        return;
      }
      const replyText = extractLastAssistantText(agent);
      if (!replyText) return;
      if (isSkipReply(replyText)) {
        log("info", `冷场开话题 ${peer}：模型选择跳过`);
        return;
      }
      await sendBubbles(peer, replyText, "", "冷场开话题", { kind: "coldStart" });
    } catch (error) {
      logger.warn(`[${name}] 冷场开话题异常 ${peer}: ${String(error)}`);
    }
  }

  async function coldStartTick() {
    try {
      const now = Date.now();
      const day = localDayKey(now);
      const groups = sessionMap.list().filter((s) => s.binding?.peerType === "group" || s.peer.endsWith("@chatroom"));
      for (const g of groups) {
        const peer = g.peer;
        if (resolvePeerPolicy(store.config, peer).paused) continue;
        const rule = effectiveGroupRule(store.config, peer);
        const cs = rule.coldStart;
        if (!cs?.enabled) continue;
        const st = groupStateOf(peer);
        if (st.coldStartDay !== day) {
          st.coldStartDay = day;
          st.coldStartCount = 0;
          saveGroupStates();
        }
        const decision = coldStartDue({
          enabled: Boolean(cs.enabled),
          idleMinutes: cs.idleMinutes,
          window: cs.window,
          minGapMinutes: cs.minGapMinutes,
          maxPerDay: cs.maxPerDay,
          seenInbound: groupSeenInbound.has(peer),
          lastInboundAt: st.lastInboundAt,
          lastColdStartAt: st.coldStartLastAt,
          countToday: st.coldStartCount,
          now,
        });
        if (!decision.due) {
          if (coldStartLastReason.get(peer) !== decision.reason) {
            coldStartLastReason.set(peer, decision.reason);
            if (decision.reason !== "not-seen-inbound") {
              log("debug", `冷场开话题未触发（${peer}）：${decision.reason}`);
            }
          }
          continue;
        }
        if (inFlightPeers.has(peer)) continue;
        coldStartLastReason.delete(peer);
        st.coldStartLastAt = now;
        st.coldStartCount += 1;
        st.coldStartDay = day;
        saveGroupStates();
        log("info", `冷场开话题触发 ${peer}：群已安静约 ${Math.round((now - st.lastInboundAt) / 60_000)} 分钟`);
        await coldStartFire(peer);
      }
    } catch (error) {
      logger.warn(`[${name}] 冷场检查异常: ${String(error)}`);
    }
  }

  /** 按当前配置重新调度冷场检查（每分钟一次；没有任何群开启时不占定时器）。 */
  function scheduleColdStart() {
    if (coldStartTimer) clearInterval(coldStartTimer);
    coldStartTimer = null;
    if (!hasColdStartEnabled()) return;
    coldStartTimer = setInterval(() => { void coldStartTick(); }, 60_000);
  }

  scheduleColdStart();

  // -- 朋友圈自动循环 --------------------------------------------------------
  // 总开关开启时，按 readIntervalMin 定时读朋友圈，
  // autoRead 把新动态喂给模型自主决定要不要评论。
  const momentsSeenIds = new Set<string>();
  let momentsBaseline = false; // 首次运行只建基线，不触发
  let momentsTimer: NodeJS.Timeout | null = null;

  function momentsIntervalMs(): number {
    const min = Math.max(5, store.config.moments?.readIntervalMin ?? 30);
    return min * 60 * 1000;
  }

  function scheduleMoments() {
    if (momentsTimer) clearInterval(momentsTimer);
    momentsTimer = null;
    if (!store.config.moments?.enabled) return;
    if (!store.config.moments.autoRead) return;
    const ms = momentsIntervalMs();
    momentsTimer = setInterval(() => { void momentsTick(); }, ms);
    // 启动后稍等再做第一次。
    setTimeout(() => { void momentsTick(); }, 60_000);
  }

  async function momentsTick() {
    try {
      const cfg = store.config.moments;
      if (!cfg?.enabled) return;
      if (!cfg.autoRead) return;
      if (bridge.status !== "running") return;

      const evt = (await bridge.request({ type: "moments_list", limit: 30 })) as any;
      if (!evt || evt.error || !Array.isArray(evt.data)) return;
      const items = evt.data as any[];

      // 找出本次新出现的动态（对比上次 id 集合）。
      const fresh = items.filter((m) => {
        const id = String(m.id ?? "");
        if (!id || momentsSeenIds.has(id)) return false;
        return true;
      });
      const newItems = momentsBaseline ? fresh : [];
      for (const m of fresh) momentsSeenIds.add(String(m.id ?? ""));
      momentsBaseline = true;

      if (!newItems.length) return;

      // 自动读取：把新动态喂给模型，模型自主决定要不要评论。
      if (cfg.autoRead) {
        const lines = newItems.map((m) =>
          `[id:${m.id}] ${m.nickname}：${String(m.text || "").slice(0, 80) || (m.mediaHint || "（纯媒体动态）")}`
        ).join("\n");
        const peer = sessionMap.list()[0]?.peer;
        if (!peer) return;
        const peerType: PeerType = peer.endsWith("@chatroom") ? "group" : "contact";
        const displayName = sessionMap.list().find((s) => s.peer === peer)?.binding.displayName ?? "";
        const agent = await getOrCreateAgent(peer, peerType, displayName);
        await peerScope.run(peer, () => {
          agent.followup({
            id: randomUUID(),
            role: "user",
            content: [{ type: "text", text: `[朋友圈动态] 以下好友发了新动态：\n${lines}\n\n如果想评论，用 wechat_moments_comment（发布者昵称 + 正文片段定位）。不想理会就忽略。` }],
            source: { kind: "user" },
          });
          return withTimeout(agent.whenIdle(), 120_000);
        }).catch(() => undefined);
      }
    } catch (error) {
      logger.warn(`[${name}] 朋友圈自动循环异常: ${String(error)}`);
    }
  }

  // 启动时恢复主动关心计数（每日上限跨重启有效）。
  loadCareState();

  // 初始调度（配置热更新时由 config.set 重新调度，见下方）。
  scheduleMoments();

  // -- scheduled-task delivery ----------------------------------------------
  // DSH 定时/计划任务触发时，会往目标会话投递一条 source.kind === 'schedule'
  // 的用户消息，agent 随后产出回复。这条回复不属于微信入站消息，processMessage
  // 抓不到。这里监听 session/event，把「schedule 触发且已完成」的轮次结果投递
  // 到对应微信对端（思路同 dsh-im 的 deferred delivery）。
  const scheduleTurns = new Map<string, Set<number>>(); // sessionId -> schedule 触发的 turn
  const scheduleAnswers = new Map<string, string>();    // `${sessionId}:${turn}` -> 该轮最后的 assistant 文本
  const openTurns = new Map<string, number>();          // sessionId -> 当前打开的 turn（user/message 不带 turn）

  /** sessionId → 绑定的微信对端（peer）。 */
  function peerOfSession(sessionId: string): string | undefined {
    for (const { peer, binding } of sessionMap.list()) {
      if (binding.sessionId === sessionId) return peer;
    }
    return undefined;
  }

  function onSessionEvent(session: any, event: any) {
    if (!store.config.scheduledDelivery) return;
    const type = event?.type;
    // 只关心这四类事件；跳过 assistant/chunk 等高频事件，避免无谓开销。
    if (type !== "turn/start" && type !== "user/message" && type !== "assistant/message" && type !== "turn/end") {
      return;
    }
    try {
      const sessionId = String(session?.id ?? "");
      if (!sessionId) {
        // 事件签名变了（第一个参数不再是 session）时会走到这里，必须报出来，
        // 否则表现为「定时投递完全没反应、日志也没有任何信息」。
        diagOnce("evt-no-session", "warn", `收到 ${type} 事件但拿不到 session.id，事件参数结构可能已变化`);
        return;
      }
      const peer = peerOfSession(sessionId);
      if (!peer) {
        // 绑定关系失效（DSH 重建会话后 sessionId 会变）也会导致静默不投递。
        diagOnce(`evt-no-peer:${sessionId}`, "debug", `定时投递：会话 ${sessionId.slice(0, 8)}… 未绑定微信对端，跳过`);
        return;
      }
      const data = event?.data ?? {};

      if (type === "turn/start") {
        const turn = Number(data?.turn);
        if (Number.isFinite(turn)) openTurns.set(sessionId, turn);
        return;
      }

      if (type === "user/message") {
        const kind = data?.source?.kind;
        if (kind !== "schedule") {
          diagOnce(`evt-kind:${String(kind)}`, "debug", `收到 user/message（source.kind=${String(kind)}），不是定时任务，不投递`);
          return;
        }
        // UserMessage 本身不带 turn，用当前打开的轮次。
        const turn = Number(data?.turn ?? openTurns.get(sessionId));
        if (!Number.isFinite(turn)) {
          log("warn", `定时投递：检测到 schedule 消息但拿不到 turn（${peer}），跳过`);
          return;
        }
        let set = scheduleTurns.get(sessionId);
        if (!set) {
          set = new Set<number>();
          scheduleTurns.set(sessionId, set);
        }
        set.add(turn);
        log("info", `检测到定时任务触发（${peer}），等待 agent 回复…`);
        return;
      }

      if (type === "assistant/message") {
        const turn = Number(data?.turn);
        if (!scheduleTurns.get(sessionId)?.has(turn)) return;
        const text = (data?.message?.content ?? [])
          .filter((b: any) => b?.type === "text")
          .map((b: any) => b.text)
          .join("\n")
          .trim();
        if (text) scheduleAnswers.set(`${sessionId}:${turn}`, text);
        return;
      }

      // turn/end
      const turn = Number(data?.turn);
      if (openTurns.get(sessionId) === turn) openTurns.delete(sessionId);
      const set = scheduleTurns.get(sessionId);
      if (!set?.has(turn)) return;
      set.delete(turn);
      if (set.size === 0) scheduleTurns.delete(sessionId);
      const key = `${sessionId}:${turn}`;
      const text = scheduleAnswers.get(key) ?? "";
      scheduleAnswers.delete(key);

      const reason = typeof data?.reason === "string" ? data.reason : data?.reason?.kind;
      if (reason !== "completed" || !text) {
        log(
          "debug",
          `定时投递跳过（${peer}）：reason=${String(reason)}，回复${text ? ` ${text.length} 字` : "为空"}`,
        );
        return;
      }
      log("info", `定时任务回复已捕获（${peer}，${text.length} 字），正在投递…`);
      void sendBubbles(peer, text, "", "定时投递", { kind: "scheduled" }).catch((error) =>
        logger.warn(`[${name}] 定时投递失败 (${peer}): ${String(error)}`),
      );
    } catch (error) {
      logger.warn(`[${name}] 处理 session/event 失败: ${String(error)}`);
    }
  }

  // -- inbound pipeline ------------------------------------------------------
  async function processMessage(peer: string, peerType: PeerType, msg: InboundMessage) {
    // 用 AsyncLocalStorage 把当前 peer 绑定到整条异步链，让记忆工具按对端读写。
    return peerScope.run(peer, () => processMessageInner(peer, peerType, msg));
  }

  async function processMessageInner(peer: string, peerType: PeerType, msg: InboundMessage) {
    try {
      const agent = await getOrCreateAgent(peer, peerType, msg.displayName);

      // 自动把会话改名为「微信 · 对端名字」（对齐 dsh-im 的渠道标题前缀）。
      applySessionTitle(agent, peer, peerType, msg.displayName);

      const baseText = msg.prebuilt ?? buildInboundText(peerType, msg);
      // 预查注入（对齐 memewiki）：命中世界书关键词或梗库时，把解释拼到本轮消息后面。
      // 只在命中时产生内容，平时零开销，也不会污染系统提示词。
      const turnLore = buildTurnLore(store.config, baseText);
      const inboundText = turnLore ? `${baseText}\n\n${turnLore}` : baseText;
      const before = assistantCount(agent);
      // 发送任务记录：先落一条 generating，回复出来后在 sendBubbles 里推进状态。
      const taskStartedAt = Date.now();
      const taskId = `t${taskStartedAt}_${Math.random().toString(36).slice(2, 8)}`;
      pushSendTask({
        id: taskId, peer, peerName: msg.displayName || sessionMap.get(peer)?.displayName || "",
        kind: "reply", startedAt: taskStartedAt, state: "generating", textPreview: "", textLength: 0,
      });
      const finishNoReply = (stage: string, detail: string) => {
        updateSendTask(taskId, { state: "failed", receipt: "failed", stage, detail, doneAt: Date.now(), elapsedMs: Date.now() - taskStartedAt });
      };

      // 图片直传（对齐 dsh-im）：桥接已把微信图片源文件解密落盘，路径随消息带过来。
      // 关键：必须先经 attachments.saveImages() 存成 DSH 附件引用，再以
      // `{ type:"image", attachment: ref }` 投递；直接塞 base64 会被降级成文本，
      // 导致模型传输失败（DeepSeek Messages transport failed）。
      const imageInputs = resolvePeerPolicy(store.config, peer).sendImages && Array.isArray(msg.images) && msg.images.length
        ? (msg.images as string[]).map(localImageAsDataUrl).filter((x): x is { mediaType: string; data: string } => Boolean(x))
        : [];
      // 先把图片转成附件引用块（异步，可能失败）；失败则退回纯文字。
      const imageBlocks: any[] = [];
      for (const img of imageInputs) {
        const block = await toImageBlock(img);
        if (block) imageBlocks.push(block);
      }
      if (imageInputs.length && !imageBlocks.length) {
        log("warn", `图片附件化失败，本轮改为纯文字（仍保留「[图片]」占位）`);
      }
      const content: any[] = [{ type: "text", text: inboundText }, ...imageBlocks];
      agent.followup({
        id: randomUUID(),
        role: "user",
        content,
        source: { kind: "user" },
      });

      try {
        await withTimeout(agent.whenIdle(), 180_000);
      } catch {
        // Timeout / pending approval — do not send a partial reply.
        logger.warn(`[${name}] ${peer} 等待回复超时，跳过本轮发送`);
        finishNoReply("timeout", "等待模型回复超时（不发送半截回复）");
        return;
      }

      // 回复完成后再补一次：DSH 的自动标题可能在第一轮 user/message 之后
      // 写入了 fallback 标题，这里用 user source 覆盖并 pin 住，防止再被改。
      applySessionTitle(agent, peer, peerType, msg.displayName);

      // Only send when the turn actually produced a new assistant message,
      // otherwise the "last assistant message" would be a stale one.
      if (assistantCount(agent) <= before) { finishNoReply("no-reply", "模型没有产生新回复"); return; }

      const replyText = extractLastAssistantText(agent);
      if (!replyText) { finishNoReply("empty-reply", "回复正文为空"); return; }

      await sendBubbles(peer, replyText, msg.content, "回复", { taskId });
    } catch (error) {
      logger.error(`[${name}] 处理消息失败 (${peer}): ${String(error)}`);
    }
  }

  /**
   * 把微信消息的 createTime 归一成 Date。
   * 微信库里的时间戳可能是 10 位（秒）或 13 位（毫秒），缺失/非法时回退到当前时间，
   * 绝不让时间字段把消息本身搞丢。
   */
  function stampDate(raw?: number): Date {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return new Date();
    const ms = n > 1e12 ? n : n * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }

  /** 形如 `2026-12-07 22:56:47`（本地时间，各段补零）。 */
  function formatStamp(raw?: number): string {
    const d = stampDate(raw);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  /** 私聊时间戳开关打开时，给正文加上 `[时间] ` 前缀。 */
  function withStamp(peerType: PeerType, msg: InboundMessage, body: string): string {
    if (peerType !== "contact" || !store.config.private.timestamp) return body;
    return `[${formatStamp(msg.createTime)}] ${body}`;
  }

  function buildInboundText(peerType: PeerType, msg: InboundMessage): string {
    // 语音消息：明确告诉模型这是语音转文字，避免模型把转写当成用户手打的字面量。
    // 识别失败时 content 仍是「[语音]」占位，不再重复加前缀。
    const isVoice = msg.messageType === "语音";
    const body = isVoice && msg.content !== "[语音]" ? `[语音消息] ${msg.content}` : msg.content;
    if (peerType === "group") {
      return `[群聊消息] ${msg.senderName || msg.senderId || "群友"} 说：${body}`;
    }
    return withStamp(peerType, msg, body);
  }

  /** 把一条（可能已合并的）消息投进该 peer 的串行队列处理。 */
  function enqueueProcess(peer: string, peerType: PeerType, msg: InboundMessage) {
    const prev = peerQueues.get(peer) ?? Promise.resolve();
    inFlightPeers.add(peer);
    const next = prev
      .then(() => processMessage(peer, peerType, msg))
      .catch(() => undefined)
      .then(() => {
        if (peerQueues.get(peer) === next) inFlightPeers.delete(peer);
      });
    peerQueues.set(peer, next);
  }

  /** 同一条"连发"里的消息：私聊一律合并（含语音/图片/链接），群聊只合并纯文本。 */
  function mergeTextRun(run: InboundMessage[], peerType: PeerType): InboundMessage {
    if (run.length <= 1) return run[0];
    const first = run[0];
    const parts: string[] = [];
    for (const m of run) {
      if (peerType === "group" && m !== first) {
        // 群聊非首条不再重复「谁说的」，只保留正文。
        parts.push(withStamp(peerType, m, m.content ?? ""));
      } else {
        // 私聊每条都走统一拼装：语音标记 + 时间戳都在。
        parts.push(buildInboundText(peerType, m));
      }
    }
    return {
      ...first,
      messageType: "文本",
      content: parts.filter((p) => p.trim()).join("\n"),
      prebuilt: parts.filter((p) => p.trim()).join("\n"),
      localId: run.map((m) => m.localId).filter(Boolean).join("|"),
      images: run.flatMap((m) => m.images ?? []),
    };
  }

  /** 按发送者切段：群聊里不同人的消息不能并成一条（否则张冠李戴）；私聊始终一段。 */
  function splitRuns(msgs: InboundMessage[], peerType?: PeerType): InboundMessage[][] {
    if (peerType === "contact" || msgs.length <= 1) return msgs.length ? [msgs] : [];
    const runs: InboundMessage[][] = [];
    for (const m of msgs) {
      const key = m.senderId ?? m.senderName ?? "";
      const last = runs[runs.length - 1];
      if (last && (last[0].senderId ?? last[0].senderName ?? "") === key) {
        last.push(m);
      } else {
        runs.push([m]);
      }
    }
    return runs;
  }

  /** 取出并处理某 peer 攒下的全部消息（合并同发送者连发、逐段投递）。 */
  function flushBatch(peer: string, peerType: PeerType) {
    const batch = pendingBatches.get(peer);
    if (!batch) return;
    pendingBatches.delete(peer);
    if (batch.timer) clearTimeout(batch.timer);
    const runs = splitRuns(batch.msgs, peerType);
    for (const run of runs) {
      // 私聊连发一律合成一轮（语音/图片/链接也带上）；群聊只合并纯文本，
      // 语音/图片各自成条，避免不同人的内容拼在一起。
      const allText = run.every((m) => !m.messageType || m.messageType === "文本");
      const todo = peerType === "contact" || allText ? [mergeTextRun(run, peerType)] : run;
      for (const m of todo) enqueueProcess(peer, peerType, m);
    }
  }

  /** 安静窗口计时：私聊从末条起等 mergeWindowMs；群聊从首条起限 batchMaxWaitMs。 */
  function scheduleBatchFlush(peer: string, peerType: PeerType) {
    const batch = pendingBatches.get(peer);
    if (!batch) return;
    // 每次新消息进来都先清掉旧计时器 —— 这就是「对方又发一条就重置等待」。
    if (batch.timer) clearTimeout(batch.timer);
    const settle = Math.max(0, store.config.humanize.mergeWindowMs ?? 1500);
    if (settle <= 0) {
      flushBatch(peer, peerType);
      return;
    }
    const elapsed = Date.now() - batch.firstAt;
    // 私聊：安静窗口（每条新消息重置），但设 20s 硬上限防止对方一直发导致永不回复。
    // 群聊：受 batchMaxWaitMs 限制，避免刷屏时长时间不响应。
    const delay = peerType === "group"
      ? Math.max(0, Math.min(settle, (store.config.group.batchMaxWaitMs ?? 5000) - elapsed))
      : Math.max(0, Math.min(settle, 20_000 - elapsed));
    batch.timer = setTimeout(() => flushBatch(peer, peerType), delay);
  }

  function handleInbound(msg: InboundMessage) {
    if (!store.config.enabled) {
      log("debug", `收到 ${msg.username} 的消息，但插件总开关未开启，已忽略`);
      return;
    }
    if (msg.peerType === "self" || msg.peerType === "system") {
      log("debug", `收到 ${msg.username} 的消息，类型 ${msg.peerType}，已忽略`);
      return;
    }
    if (!msg.username) return;
    const peerType: PeerType = msg.peerType === "group" ? "group" : "contact";
    const peer = msg.username;

    // 按对端暂停：直接忽略（不攒批、不建会话、不调模型、不回复），绑定与历史保留。
    if (resolvePeerPolicy(store.config, peer).paused) {
      log("debug", `对端 ${peer} 已暂停，忽略本条消息：${truncate(msg.content)}`);
      return;
    }

    // /update（兼容旧写法 /updata）指令：只执行更新，不投给模型。
    // 必须在合并缓冲和 shouldReply 之前拦截，否则会被加上时间戳、被连发合并、
    // 或被「未满足回复规则」直接丢掉。
    // 群聊要求 @ 机器人或带 botName，避免群里任何人一句话就把插件更新了。
    const rawCommand = String(msg.content ?? "").trim();
    // 容忍「@机器人 /update」这种带 @ 前缀的写法。
    const asCommand = rawCommand.replace(/^@\S+\s+/, "").trim();
    // 允许带通道参数：/update stable（正式版）、/update dev（开发版，默认）。
    const cmdMatch = /^\/(update|updata)(?:\s+(\S+))?\s*$/i.exec(asCommand);
    if (cmdMatch) {
      const allowed = peerType === "contact"
        || Boolean(msg.isAt)
        || Boolean(store.config.botName && rawCommand.includes(store.config.botName));
      if (allowed) {
        void handleUpdateCommand(peer, peerType, msg, asCommand, cmdMatch[2]);
        return;
      }
      log("debug", `群聊里收到更新指令但未 @ 机器人，已忽略（${peer}）`);
    }

    // 记录收到的消息到实时日志。
    const fromLabel = peerType === "group"
      ? `群聊 ${peer}（${msg.senderName || msg.senderId || "?"}）`
      : `私聊 ${peer}`;
    log("info", `收到 ${fromLabel}：${truncate(msg.content)}`);

    const cfg = store.config;
    const isOwner = Boolean(cfg.ownerPeerId)
      && (peerType === "group" ? msg.senderId === cfg.ownerPeerId : peer === cfg.ownerPeerId);

    if (peerType === "group") {
      const now = Date.now();
      const rule = effectiveGroupRule(cfg, peer);
      const state = groupStateOf(peer);
      groupSeenInbound.add(peer);
      state.lastInboundAt = now;
      const senderId = msg.senderId || msg.senderName || "";
      const named = isNamedAtBot({
        isAt: Boolean(msg.isAt),
        content: msg.content ?? "",
        botName: cfg.botName,
        isQuoteBot: Boolean(msg.isQuoteBot),
        triggerWords: rule.triggerWords,
      });

      // 静默指令：只有主人能触发，且需要 @/点名机器人（避免群友闲聊里的「闭嘴」误伤）。
      if (isOwner && rule.silenceMinutes > 0 && named && isSilenceCommand(msg.content ?? "", cfg.botName)) {
        state.silencedUntil = now + rule.silenceMinutes * 60_000;
        saveGroupStates();
        log("info", `已静默群 ${peer} ${rule.silenceMinutes} 分钟（主人指令）`);
        return;
      }
      // 主人 @ / 引用机器人 → 提前解除静默并继续正常判定。
      if (isOwner && named && state.silencedUntil > now) {
        state.silencedUntil = 0;
        saveGroupStates();
        log("info", `主人唤回，解除群 ${peer} 的静默`);
      }

      const lastSp = groupLastSpeaker.get(peer);
      const othersTalking = Boolean(lastSp && lastSp.id && senderId && lastSp.id !== senderId && now - lastSp.ts <= 2 * 60_000);
      if (senderId) groupLastSpeaker.set(peer, { id: senderId, ts: now });
      const messageId = msg.localId !== undefined && msg.localId !== null && String(msg.localId) !== ""
        ? String(msg.localId)
        : `${msg.createTime ?? now}:${msg.content ?? ""}`;
      const decision = evaluateGroupReply(rule, {
        peerId: peer,
        senderId,
        content: msg.content ?? "",
        isAt: Boolean(msg.isAt),
        botName: cfg.botName,
        isQuoteBot: Boolean(msg.isQuoteBot),
        isOwner,
        messageId,
        now,
        othersTalking,
        botParticipatedRecently: (lastReplied.get(peer) ?? 0) > now - 10 * 60 * 1000,
      }, state);
      if (!decision.reply) {
        saveGroupStates();
        log("debug", `群聊 ${peer} 未回复（${decision.reason}）`);
        return;
      }
      // 记录本轮回复，供限流 / 冷却 / 追问窗口使用。
      state.lastReplyAt = now;
      state.recentReplyTs = [...state.recentReplyTs.filter((t) => t > now - 60_000), now];
      if (senderId) {
        state.lastBotRepliedTo = senderId;
        state.lastBotReplyAt = now;
      }
      lastReplied.set(peer, now);
      saveGroupStates();
      log("debug", `群聊 ${peer} 命中回复规则（${decision.reason}）`);
    } else {
      const meta = {
        peerType,
        content: msg.content ?? "",
        isAt: Boolean(msg.isAt),
        botName: cfg.botName,
        botParticipatedRecently: (lastReplied.get(peer) ?? 0) > Date.now() - 10 * 60 * 1000,
      };
      // 私聊策略支持按对端覆盖（config.peers[peer].replyStrategy）。
      const policy = resolvePeerPolicy(cfg, peer);
      const cfgForPrivate = { ...cfg, private: { ...cfg.private, replyStrategy: policy.replyStrategy } };
      if (!shouldReply(cfgForPrivate, meta)) {
        log("debug", `收到 ${peer} 的消息，但未满足回复规则（私聊开关/提及规则），已忽略`);
        return;
      }
    }

    // 攒入合并缓冲。私聊一律走安静窗口（语音/图片/链接也合并，等对方说完再回）；
    // 群聊的非文本仍立即 flush，避免不同人的消息交叉串味。
    let batch = pendingBatches.get(peer);
    if (!batch) {
      batch = { msgs: [], firstAt: Date.now() };
      pendingBatches.set(peer, batch);
    }
    batch.msgs.push(msg);
    const isText = !msg.messageType || msg.messageType === "文本";
    if (peerType === "contact" || isText) {
      // 每来一条新消息都会清掉旧定时器重设，等价于「重置等待时间」。
      scheduleBatchFlush(peer, peerType);
    } else {
      flushBatch(peer, peerType);
    }
  }

  bridge.onMessage = handleInbound;

  // 图片由微信客户端异步导出成功后补投：走和普通消息一样的队列/拟人化/投递链路，
  // 让用户看到模型对这张图的回应。补投消息正文为空占位，图片作为多模态块附上。
  bridge.onImageReady = (msg: InboundMessage) => {
    if (!store.config.enabled || !msg.username || !msg.images?.length) return;
    // 按对端覆盖：暂停 / 关闭发图时不补投图片。
    const policy = resolvePeerPolicy(store.config, msg.username);
    if (policy.paused || !policy.sendImages) return;
    log("info", `图片导出完成，补投到 ${msg.username}：${truncate(msg.content || "[图片]")}`);
    const peerType: PeerType = msg.username.endsWith("@chatroom") ? "group" : "contact";
    enqueueProcess(msg.username, peerType, msg);
  };

  /** 从 DSH 凭据文件里捞 DeepSeek 相关的 secret/token（.credentials.yaml）。 */
  function readDshCredentialFile(): string {
    try {
      const file = join(resolveDshHome(), ".credentials.yaml");
      if (!existsSync(file)) return "";
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      let inDeepseek = false;
      let deepseekIndent = -1;
      const secrets: string[] = [];
      const tokens: string[] = [];
      for (const raw of lines) {
        const line = raw.replace(/\t/g, "  ");
        const indent = line.length - line.trimStart().length;
        const text = line.trim();
        if (!text || text.startsWith("#")) continue;
        // 检测顶层 record 名（形如 `deepseek-xxx/yyy:`）
        if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+:\s*$/.test(text)) {
          inDeepseek = /^deepseek/i.test(text);
          deepseekIndent = indent;
          continue;
        }
        // 缩进回到 record 同级说明离开了该 record
        if (inDeepseek && indent <= deepseekIndent && !text.startsWith("-")) {
          inDeepseek = false;
        }
        if (!inDeepseek) continue;
        const m = /^(secret|token|apiKey|api_key|value):\s*(.+)$/.exec(text);
        if (m) {
          const value = m[2].trim().replace(/^["']|["']$/g, "");
          if (!value) continue;
          // secret 更像 API Key，token 次之。
          if (/^(secret|apiKey|api_key|value)$/.test(m[1])) secrets.push(value);
          else tokens.push(value);
        }
      }
      return secrets[0] ?? tokens[0] ?? "";
    } catch {
      return "";
    }
  }

  /**
   * 解析云端 ASR 的 API Key，四条路依次兜底：
   * 1) 设置页手填；
   * 2) DSH 运行时凭据服务（多个 ref 名 + 多种返回形态）；
   * 3) DSH 凭据文件 ~/.dsh/.credentials.yaml 里 DeepSeek 相关 secret/token；
   * 4) 环境变量 DEEPSEEK_API_KEY / DEEPSEEK_KEY。
   */
  async function resolveAsrKey(): Promise<string> {
    const manual = String(store.config.voice?.apiKey ?? "").trim();
    if (manual) return manual;

    // -- 2) DSH 运行时凭据服务 --
    try {
      const creds: any = ctx.credentials;
      if (creds) {
        const refs = [
          "DEEPSEEK_API_KEY",
          "DEEPSEEK_KEY",
          "OPENAI_API_KEY",
          "deepseek-api-key/default",
          "deepseek/default",
        ];
        const pull = (r: any): string => {
          if (typeof r === "string") return r.trim();
          if (!r || typeof r !== "object") return "";
          if (r.ok === false) return "";
          return String(r.value ?? r.secret ?? r.token ?? r.apiKey ?? "").trim();
        };
        for (const ref of refs) {
          for (const method of ["resolve", "get", "read"] as const) {
            if (typeof creds[method] !== "function") continue;
            try {
              const value = pull(await creds[method](ref));
              if (value) {
                logger.info(`[${name}] 语音识别复用 DSH 凭据（${ref}）`);
                return value;
              }
            } catch {
              /* 该方法/该 ref 不可用，继续试下一个 */
            }
          }
        }
      }
    } catch (error) {
      logger.warn(`[${name}] 读取 DSH 凭据服务失败: ${String(error)}`);
    }

    // -- 3) DSH 凭据文件 --
    const fromFile = readDshCredentialFile();
    if (fromFile) {
      logger.info(`[${name}] 语音识别复用 DSH 凭据文件里的 DeepSeek 凭据`);
      return fromFile;
    }

    // -- 4) 环境变量 --
    for (const envName of ["DEEPSEEK_API_KEY", "DEEPSEEK_KEY"]) {
      const value = String(process.env[envName] ?? "").trim();
      if (value) {
        logger.info(`[${name}] 语音识别复用环境变量 ${envName}`);
        return value;
      }
    }
    return "";
  }

  /**
   * 语音凭据状态，供设置页禁用开关用。
   * available 只表示「是否可以开启语音识别」= 是否手填了 Key。
   * source: manual（已填）/ dsh-file（没填但 DSH 隐约有兜底）/ none
   */
  function asrCredentialStatus(): { available: boolean; source: string } {
    if (String(store.config.voice?.apiKey ?? "").trim()) return { available: true, source: "manual" };
    if (readDshCredentialFile()) return { available: false, source: "dsh-file" };
    return { available: false, source: "none" };
  }
  async function startBridge(): Promise<{ ok: boolean; message: string; python?: string }> {
    if (bridge.status === "running" || bridge.status === "starting") {
      return { ok: true, message: "桥接已在运行。" };
    }
    const resolved = await resolvePython(store.config);
    if (!resolved) {
      return { ok: false, message: "未找到可用的 Python 解释器（建议 Python 3.13）。" };
    }
    const deps = await checkDeps(store.config);
    if (!deps.wechatautoInstalled) {
      logger.warn(`[${name}] 依赖未安装（${deps.message}），请先安装依赖。`);
      return { ok: false, message: "wechatauto 未安装，请先点击「安装依赖」。", python: resolved.python };
    }
    const voice = store.config.voice;
    const asr = {
      enabled: store.config.voiceRecognition && voice.enabled,
      baseUrl: String(voice.baseUrl ?? "").trim(),
      provider: voice.provider,
      model: String(voice.model ?? "").trim(),
      apiKey: await resolveAsrKey(),
      timeoutSec: voice.timeoutSec,
      maxSeconds: voice.maxSeconds,
    };
    if (asr.enabled && !asr.apiKey) {
      logger.warn(`[${name}] 语音识别未配置 API Key：请在设置页填写，或确认 DSH 已配置 DeepSeek Key`);
    }
    bridge.start(resolved.python, asr, join(dataDir, "media"));
    return { ok: true, message: "桥接启动中…", python: resolved.python };
  }

  function stopBridge(): { ok: boolean; message: string } {
    bridge.stop();
    return { ok: true, message: "桥接已停止。" };
  }

  /** 归一化更新通道：stable=正式版，prerelease=开发版（默认，包含预发布）。 */
  function normalizeUpdateChannel(value: unknown): UpdateChannel {
    const s = String(value ?? "").trim().toLowerCase();
    if (["stable", "release", "正式版", "正式", "稳定版"].includes(s)) return "stable";
    return "prerelease";
  }
  const channelLabel = (channel: UpdateChannel) => (channel === "stable" ? "正式版" : "开发版");

  /**
   * 启动「立即更新」：面板按钮和微信 /update 指令共用这一条路径。
   * channel：stable=正式版 / prerelease=开发版。
   * 返回是否已启动；下载安装本身在后台跑，进度写 updateProgress。
   */
  async function startUpdate(channelValue?: unknown): Promise<{ started: boolean; message: string }> {
    if (updating) return { started: true, message: "更新进行中，请稍候…" };
    const channel = normalizeUpdateChannel(channelValue);
    const label = channelLabel(channel);
    let check: { hasUpdate?: boolean; latestVersion?: string | null; tag?: string; message?: string } = {};
    try {
      check = await checkForUpdate(store.config.github.repo, channel);
    } catch (error) {
      return { started: false, message: `检查更新失败：${String(error)}` };
    }
    if (!check.hasUpdate || !check.latestVersion) {
      return { started: false, message: check.message || "已是最新版本。" };
    }
    const cli = resolveDshCli(process.execPath);
    if (!cli) {
      return { started: false, message: "未找到 DSH 命令行工具（dsh.cmd），无法自动更新。请手动安装。" };
    }
    const target = check.latestVersion;
    const tag = check.tag || `v${target}`;
    updating = true;
    updateResult = null;
    updateProgress = { percent: 0, phase: "检查更新", line: "", done: false };
    void (async () => {
      try {
        log("info", `[${name}] 开始更新到 ${target}（${label}）…`);
        // 先自愈：profile 里若有指向已删除 tgz 的悬空依赖，pnpm 会直接 ENOENT
        // 导致任何插件都装不上。这里提前摘掉并备份。
        const repair = repairDanglingTgzDeps(profileDir());
        if (repair.removed.length) {
          log("warn", `[${name}] 已清理悬空的本地依赖：${repair.removed.join(", ")}（备份 ${repair.backup}）`);
        }
        updateProgress = { percent: 6, phase: "获取安装包信息", line: "", done: false };
        const asset = await findReleaseAsset(store.config.github.repo, tag);
        if (!asset) throw new Error(`release ${tag} 里找不到 dsh-wechat-connecter-*.tgz 安装包`);
        updateProgress = { percent: 10, phase: "下载安装包", line: asset.assetName, done: false };
        const tgz = await downloadTgz(asset.downloadUrl, asset.assetName, (fraction, received, total) => {
          // 下载占总进度的 10% ~ 55%。
          const percent = fraction < 0 ? -1 : Math.round(10 + fraction * 45);
          const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
          updateProgress = {
            percent,
            phase: "下载安装包",
            line: total > 0 ? `${mb(received)} / ${mb(total)} MB` : `${mb(received)} MB`,
            done: false,
          };
        });
        log("info", `[${name}] 已下载 ${asset.assetName}，正在安装…`);
        updateProgress = { percent: 58, phase: "安装插件", line: "dsh plugin add …", done: false };
        const result = await installTgz(cli, currentProfile(), tgz, (line) => {
          if (line) {
            logger.debug(`[${name}][update] ${line}`);
            // 安装阶段没有精确进度，用输出行推进 58% → 95%（到 95 封顶）。
            const cur = updateProgress?.percent ?? 58;
            updateProgress = {
              percent: Math.min(95, Math.max(58, cur + 2)),
              phase: "安装插件",
              line: line.slice(0, 120),
              done: false,
            };
          }
        });
        updateProgress = { percent: 100, phase: result.ok ? "完成" : "失败", line: "", done: true };
        updateResult = {
          ok: result.ok,
          message: result.ok ? `已更新到 ${target}（${label}），请重启 DSH 生效。` : `安装失败：${result.message}`,
        };
        log("info", `[${name}] ${updateResult.message}`);
      } catch (error) {
        updateProgress = { percent: 100, phase: "失败", line: String(error).slice(0, 120), done: true };
        updateResult = { ok: false, message: `更新失败：${String(error)}` };
        log("warn", `[${name}] ${updateResult.message}`);
      } finally {
        updating = false;
      }
    })();
    return { started: true, message: `正在更新到 ${target}（${label}）…` };
  }

  /**
   * 微信 /update 指令：只执行更新，**不投递给模型**（不产生对话轮次、不烧 token）。
   * 更新完成后把结果发回微信（DSH 只是换了磁盘文件，进程不重启，所以能发出去）。
   * channelArg 可省略：/update 默认开发版，/update stable 更新正式版。
   */
  async function handleUpdateCommand(peer: string, peerType: PeerType, msg: InboundMessage, command: string, channelArg?: string) {
    log("info", `收到更新指令（${peer}）：${command}（直接执行，不经过模型）`);
    const started = await startUpdate(channelArg);
    try {
      await sendBubbles(peer, started.message, "", "更新", { kind: "update" });
    } catch (error) {
      logger.warn(`[${name}] 更新指令回复失败: ${String(error)}`);
    }
    // 若更新真的跑起来了，结束后再补一条结果（成功/失败都发）。
    if (started.started && /正在更新/.test(started.message)) {
      const timer = setInterval(() => {
        if (updating) return;
        clearInterval(timer);
        const result = updateResult?.message;
        if (!result) return;
        void sendBubbles(peer, result, "", "更新", { kind: "update" }).catch(() => undefined);
      }, 2000);
      // 兜底：10 分钟后无论成败都停掉轮询，避免定时器泄漏。
      setTimeout(() => clearInterval(timer), 10 * 60_000).unref?.();
    }
  }

  // -- 梗库下载 --------------------------------------------------------------
  /** 词库发布地址：走 release asset，与插件更新同一条已验证可达的网络路径。 */
  const MEME_BOOK_URL = "https://github.com/SunshnX/dsh-wechat-connecter/releases/download/memes-latest/memes.json";
  let memesDownloading = false;
  let memesProgress: { percent: number; phase: string; line: string; done: boolean } | null = null;
  let memesInfo: { count: number; path: string; url: string } | null = null;

  /** 当前词库里有多少条（给设置页显示）。 */
  function readMemesInfo() {
    try {
      const dirs = loreDirs();
      const book = loadMemeBook(dirs.memes);
      memesInfo = { count: countMemes(book), path: dirs.memes, url: MEME_BOOK_URL };
    } catch {
      memesInfo = { count: 0, path: "", url: MEME_BOOK_URL };
    }
    return memesInfo;
  }

  /**
   * 联网下载离线词库。
   * 合并策略：**用户已有的词条优先保留**，只补下载包里没有的 —— 避免把手工改过/自建的梗冲掉。
   */
  async function startMemesDownload(): Promise<{ started: boolean; message: string }> {
    if (memesDownloading) return { started: true, message: "词库正在下载中…" };
    const url = String((store.config as any).memes?.url ?? "").trim() || MEME_BOOK_URL;
    memesDownloading = true;
    memesProgress = { percent: 0, phase: "连接中", line: "", done: false };
    const dest = loreDirs().memes;

    void (async () => {
      try {
        // 词库有 3MB 左右，慢网络下首次连接容易断。重试 3 次，每次独立超时。
        let res: Response | null = null;
        let lastError: unknown = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          const ac = new AbortController();
          const timer = setTimeout(() => ac.abort(), 120_000);
          try {
            memesProgress = {
              percent: 0,
              phase: attempt === 1 ? "连接中" : `重试 ${attempt}/3`,
              line: "",
              done: false,
            };
            const r = await fetch(url, {
              headers: { Accept: "application/json", "User-Agent": "dsh-wechat-connecter" },
              signal: ac.signal,
            });
            clearTimeout(timer);
            if (r.ok && r.body) {
              res = r;
              break;
            }
            lastError = new Error(`HTTP ${r.status}`);
          } catch (error) {
            clearTimeout(timer);
            lastError = error;
          }
          if (attempt < 3) await sleep(1500 * attempt);
        }
        if (!res || !res.body) throw new Error(`下载失败：${String(lastError)}`);

        const total = Number(res.headers.get("content-length") ?? 0);
        const part = `${dest}.part`;
        let received = 0;
        const source = Readable.fromWeb(res.body as any);
        source.on("data", (chunk: Buffer) => {
          received += chunk.length;
          memesProgress = {
            percent: total > 0 ? Math.min(100, Math.round((received / total) * 100)) : -1,
            phase: "下载中",
            line: total > 0 ? `${(received / 1024).toFixed(0)} / ${(total / 1024).toFixed(0)} KB` : `${(received / 1024).toFixed(0)} KB`,
            done: false,
          };
        });
        await pipeline(source, createWriteStream(part));

        memesProgress = { percent: 100, phase: "校验", line: "", done: false };
        // 校验：必须是可解析的 JSON，且至少有一条带 summary 的词条。
        const raw = readFileSync(part, "utf8");
        const downloaded = loadMemeBook(part);
        if (downloaded.entries.length === 0) throw new Error("下载内容不是有效词库（没有可用词条）");
        const parsed = JSON.parse(raw);

        // 合并：已有词条优先。
        const existing = loadMemeBook(dest);
        const merged: Record<string, any> = {};
        for (const [k, v] of Object.entries(parsed as Record<string, any>)) merged[k] = v;
        let kept = 0;
        for (const e of existing.entries) {
          const key = e.title;
          if (key in merged) kept += 1;
          merged[key] = {
            aliases: e.aliases,
            summary: e.summary,
            ...(e.usage ? { usage: e.usage } : {}),
            ...(e.origin ? { origin: e.origin } : {}),
          };
        }
        // 备份旧词库，写回合并结果。
        try {
          if (existsSync(dest)) copyFileSync(dest, `${dest}.bak`);
        } catch {
          /* 备份失败不影响主流程 */
        }
        // 7000 条用缩进会膨胀到 5MB，写紧凑格式（词库是给程序读的，手改建议用设置页）。
        writeFileSync(dest, JSON.stringify(merged), "utf8");
        try {
          rmSync(part, { force: true });
        } catch {
          /* ignore */
        }

        const added = Math.max(0, Object.keys(merged).length - existing.entries.length);
        const info = readMemesInfo();
        memesProgress = {
          percent: 100,
          phase: "完成",
          line: `新增 ${added} 条，保留 ${kept} 条本地改动，共 ${info.count} 条`,
          done: true,
        };
        log("info", `词库下载完成：新增 ${added} 条，保留本地 ${kept} 条，共 ${info.count} 条`);
      } catch (error) {
        memesProgress = { percent: 100, phase: "失败", line: String(error).slice(0, 120), done: true };
        log("warn", `词库下载失败：${String(error)}`);
      } finally {
        memesDownloading = false;
      }
    })();
    return { started: true, message: "开始下载词库…" };
  }

  // -- management RPC --------------------------------------------------------
  const RPC_ENDPOINT = `${name}/management`;
  /**
   * 回给前端的配置副本：抹掉所有明文凭据，只给「是否已配置 + 掩码」。
   * 这样即使前端、日志、调试面板把 config 打出来，也不会泄露 Key。
   */
  function sanitizeConfig(cfg: WechatConnecterConfig) {
    const voice = { ...(cfg.voice ?? {}) };
    const key = String(voice.apiKey ?? "");
    delete (voice as any).apiKey;
    return {
      ...cfg,
      voice,
      voiceApiKeySet: Boolean(key),
      voiceApiKeyMask: maskSecret(key),
    };
  }

  async function rpcHandle(method: string, payload: any): Promise<{ ok: boolean; value?: any; error?: { code: string; message: string; details?: object } }> {
    const fail = (code: string, message: string) => ({ ok: false, error: { code, message, details: {} } });
    try {
      switch (method) {
        case "bridge.status": {
          // 目标版本用最近一次解析到的最新 release（没有缓存时是内置兜底版本）；
          // 同时后台静默刷新一次，下一次轮询就能显示 GitHub 上的真实最新版。
          const cached = cachedLatestWechatautoVersion();
          if (cached.source !== "github") void fetchLatestWechatautoVersion().catch(() => {});
          return {
            ok: true,
            value: {
              status: bridge.status,
              lastError: bridge.lastError,
              enabled: store.config.enabled,
              depsInstalling,
              depsResult,
              depsProgress,
              upgradeState: {
                state: readUpgradeState(dataDir),
                targetVersion: cached.version,
                targetSource: cached.source,
              },
              upgradeResult,
              updating,
              updateProgress,
              updateResult,
              memesDownloading,
              memesProgress,
              memesInfo,
              config: sanitizeConfig(store.config),
            },
          };
        }
        case "bridge.start": {
          const result = await startBridge();
          return result.ok ? { ok: true, value: result } : fail("start-failed", result.message);
        }
        case "bridge.listenerDiag": {
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法诊断。");
          const r = await bridge.listenerDiag() as any;
          if (!r) return fail("timeout", "诊断超时，桥接可能无响应。");
          if (r.error) return fail("diag-error", r.error);
          const lines = [
            `微信账号：${r.wxid || "—"}（${r.account || "—"}）`,
            `监听线程：${r.listenerAlive ? "运行中" : "未运行/已停止"}`,
            `会话数：${r.sessions} ｜ 已注册回调：${r.callbacks}`,
            "",
            "会话（前10条）：",
            ...(r.items ?? []).map((it: any) =>
              `${it.hasCallback ? "✓" : "✗"} ${it.user}｜水位:${it.watermark}｜最新:${it.latestSeq}｜待处理:${it.lagging}`
              + (it.latestSeq ? `\n    末条: 发送者=${it.lastSender} 类型=${it.lastType} 内容=${it.lastContent}` : "")
            ),
          ];
          return { ok: true, value: { text: lines.join("\n"), raw: r } };
        }
        case "bridge.resetWatermark": {
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法重置水位。");
          const ok = bridge.resetWatermark();
          return ok ? { ok: true, value: { message: "已重置消息水位，稍后会重新监听。" } } : fail("send-failed", "发送重置指令失败。");
        }
        case "bridge.stop": {
          const result = stopBridge();
          return { ok: true, value: result };
        }
        case "bridge.sendActive": {
          // 主动给对端发消息（不经过 agent），管理页/未来工具可用。
          const peer = String(payload?.peer ?? "");
          const text = String(payload?.text ?? "").trim();
          if (!peer || !text) return fail("bad-request", "缺少 peer 或 text。");
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法发送。");
          const startedAt = Date.now();
          const taskId = `t${startedAt}_${Math.random().toString(36).slice(2, 8)}`;
          pushSendTask({ id: taskId, peer, peerName: sessionMap.get(peer)?.displayName ?? "", kind: "active", startedAt, state: "sending", textPreview: previewText(text), textLength: [...text].length, bubbles: 1 });
          const r = await sendOneWithReceipt(peer, text);
          const doneAt = Date.now();
          updateSendTask(taskId, { state: r.receipt, receipt: r.receipt, stage: r.stage, detail: r.detail, doneAt, elapsedMs: doneAt - startedAt });
          if (!r.ok) return fail("send-failed", `发送${receiptLabel(r.receipt)}：${r.stage}${r.detail ? ` ${r.detail}` : ""}`);
          log("info", `主动发送 ${peer}：${truncate(text)}（${receiptLabel(r.receipt)}）`);
          sessionMap.touch(peer);
          return { ok: true, value: { sent: true, receipt: r.receipt, stage: r.stage } };
        }
        case "bridge.sendTasks": {
          // 最近 40 条发送任务（新的在前）。
          return { ok: true, value: { tasks: [...sendTasks].reverse() } };
        }
        case "bridge.sendTest": {
          // 发一条带随机编号的测试消息到「文件传输助手」，核对整条发送链路与回执。
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法发送测试消息。");
          const code = String(Math.floor(100000 + Math.random() * 900000));
          const text = `[微信连接器测试] 测试编号 ${code}（收到说明发送链路正常）`;
          const startedAt = Date.now();
          const taskId = `t${startedAt}_${Math.random().toString(36).slice(2, 8)}`;
          pushSendTask({ id: taskId, peer: "filehelper", peerName: "文件传输助手", kind: "test", startedAt, state: "sending", textPreview: previewText(text), textLength: [...text].length, bubbles: 1 });
          const r = await sendOneWithReceipt("filehelper", text);
          const doneAt = Date.now();
          updateSendTask(taskId, { state: r.receipt, receipt: r.receipt, stage: r.stage, detail: r.detail, doneAt, elapsedMs: doneAt - startedAt });
          log(r.ok ? "info" : "warn", `测试发送到文件传输助手（编号 ${code}）：${receiptLabel(r.receipt)}（${r.stage}）`);
          return { ok: true, value: { taskId, code, receipt: r.receipt, stage: r.stage, detail: r.detail, ok: r.ok } };
        }
        case "diag.export": {
          // 导出诊断包：默认脱敏（不含日志原文/消息预览/明文 wxid）；勾选后才附带日志原文。
          const includeLogs = Boolean(payload?.includeLogs);
          try {
            const dir = join(dataDir, "diagnostics");
            mkdirSync(dir, { recursive: true });
            const now = Date.now();
            const d = new Date(now);
            const p2 = (n: number) => String(n).padStart(2, "0");
            const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
            const report = buildDiagnosticsReport({
              pluginVersion: PLUGIN_VERSION,
              platform: process.platform,
              arch: process.arch,
              node: process.version,
              bridge: { status: bridge.status, lastError: bridge.lastError },
              deps: depsResult,
              workspace: { configured: Boolean((store.config.workspace ?? "").trim()), effective: resolveWorkspace() },
              config: store.config,
              sendTasks: sendTasks.map((t) => ({ ...t })),
              logs: includeLogs ? bridge.logLines.map((l) => ({ seq: l.seq, time: l.time, level: l.level, text: l.text })) : [],
              includeLogs,
              now,
            });
            const file = join(dir, `diag-${stamp}${includeLogs ? "-with-logs" : ""}.json`);
            const json = JSON.stringify(report, null, 2);
            writeFileSync(file, json, "utf8");
            log("info", `已导出诊断包：${file}（${json.length} 字节，${includeLogs ? "含日志原文" : "已脱敏，不含日志原文"}）`);
            return { ok: true, value: { path: file, bytes: json.length, includeLogs } };
          } catch (error) {
            return fail("diag-failed", `导出诊断包失败：${String(error)}`);
          }
        }
        case "bridge.logs": {
          const after = Number(payload?.afterSeq ?? -1);
          const logs = bridge.logLines.filter((l) => l.seq > after).slice(-200);
          return { ok: true, value: { logs, lastSeq: bridge.logLines.length ? bridge.logLines[bridge.logLines.length - 1].seq : -1 } };
        }
        case "bridge.memory.graph": {
          try {
            const graph = memoryHandle?.graph() ?? { nodes: [], edges: [], dir: "", empty: true };
            return { ok: true, value: graph };
          } catch (error) {
            return { ok: true, value: { nodes: [], edges: [], dir: "", empty: true, error: String(error) } };
          }
        }
        case "bridge.deps.check": {
          const result = await checkDeps(store.config);
          return { ok: true, value: result };
        }
        case "bridge.deps.repairPywin32": {
          if (depsInstalling) return fail("busy", "依赖安装进行中，请稍候。");
          depsInstalling = true;
          depsProgress = { percent: -1, phase: "修复 pywin32", line: "", done: false };
          void repairPywin32(store.config, (line) => logger.debug(`[${name}][deps] ${line}`))
            .then(async (result) => {
              depsInstalling = false;
              depsResult = result;
              log("info", `[${name}] pywin32 修复：${result.message}`);
              // 修好后自动复查依赖状态（只有复查通过才覆盖，保留失败诊断）。
              try {
                const verify = await checkDeps(store.config);
                if (verify.ok) depsResult = verify;
              } catch { /* ignore */ }
            });
          return { ok: true, value: { running: true, message: "正在修复 pywin32…" } };
        }
        case "bridge.deps.install": {
          if (depsInstalling) return { ok: true, value: { running: true, message: "依赖安装进行中…" } };
          depsInstalling = true;
          depsResult = null;
          upgradeResult = null;
          depsProgress = { percent: -1, phase: "准备中", line: "", done: false };
          // 装新版本前停桥接，避免占用正在被替换的 .py / .pyd 文件。
          const wasRunning = bridge.status === "running";
          // pip 原始输出不刷进全局日志区（用户只要最新一条），只更新进度快照。
          const logFn = (line: string) => { if (line) logger.debug(`[${name}][deps] ${line}`); };
          const progressFn = (p: DepsProgress) => { depsProgress = p; };
          void (async () => {
            try {
              const before = await checkDeps(store.config);
              let result: { ok: boolean; python: string; message: string };
              if (before.wechatautoInstalled) {
                // 已安装 → 「安装依赖」等价于升级到 GitHub 最新 release：
                // 先物理备份，装完校验版本+可导入性，失败自动回退。
                if (wasRunning) stopBridge();
                const r = await upgradeWechatauto(store.config, dataDir, logFn, progressFn);
                upgradeResult = r;
                result = { ok: r.ok, python: before.python, message: r.message };
              } else {
                result = await installDeps(store.config, logFn, progressFn);
              }
              // 安装「成功」但复查仍未装上 → 明确报错（避免只显示准备中就无声结束）。
              if (result.ok) {
                const verify = await checkDeps(store.config);
                if (!verify.wechatautoInstalled) {
                  result = { ok: false, python: result.python, message: `pip 返回成功但 ${result.python} 里仍查不到 wechatauto，请查看日志确认 pip 输出。` };
                }
              }
              log("info", `[${name}] 依赖安装${result.ok ? "完成" : "失败"}：${result.message}`);
              depsInstalling = false;
              depsResult = result;
              if (result.ok && result.python) {
                // 固定安装时用的解释器：保证「检查依赖」和桥接启动都用它，
                // 避免因候选顺序不稳定导致装完却查不到（另一台电脑的实测问题）。
                store.patch({ pythonPath: result.python });
              }
              // 安装结束后自动复查，UI 直接显示最新状态（不必再手动点检查）。
              try {
                if (!depsResult || !("wechatautoInstalled" in depsResult)) {
                  depsResult = await checkDeps(store.config);
                }
              } catch { /* ignore */ }
              // 原本在跑 → 重新拉起桥接，让新版本生效。
              if (wasRunning && result.ok) {
                try { await startBridge(); } catch { /* ignore */ }
              }
            } catch (error) {
              depsInstalling = false;
              depsResult = { ok: false, message: `依赖安装异常：${String(error)}` };
              log("error", `[${name}] 依赖安装异常：${String(error)}`);
              if (wasRunning) {
                try { await startBridge(); } catch { /* ignore */ }
              }
            }
          })();
          return { ok: true, value: { running: true, message: "依赖安装已开始（已装旧版时会先备份再升到最新 release）。" } };
        }
        case "bridge.deps.upgradeState": {
          // payload.force = true 时绕过缓存，实时去 GitHub 查最新 release。
          const latest = await fetchLatestWechatautoVersion({ force: Boolean(payload?.force) });
          return {
            ok: true,
            value: {
              state: readUpgradeState(dataDir),
              targetVersion: latest.version,
              targetSource: latest.source,
              targetError: latest.error,
            },
          };
        }
        case "bridge.deps.rollback": {
          if (depsInstalling) return fail("busy", "依赖操作进行中，请稍候。");
          depsInstalling = true;
          upgradeResult = null;
          depsProgress = { percent: -1, phase: "准备回退", line: "", done: false };
          const wasRunning = bridge.status === "running";
          if (wasRunning) stopBridge();
          void rollbackWechatauto(
            store.config, dataDir,
            (line) => { if (line) logger.debug(`[${name}][rollback] ${line}`); },
            (p) => { depsProgress = p; },
          ).then(async (result) => {
            upgradeResult = result;
            depsResult = { ok: result.ok, message: result.message };
            depsInstalling = false;
            log("info", `[${name}] wechatauto 回退：${result.message}`);
            if (wasRunning && result.ok) {
              try { await startBridge(); } catch { /* ignore */ }
            }
          });
          return { ok: true, value: { running: true, message: "回退已开始。" } };
        }
        case "config.get": {
          return { ok: true, value: sanitizeConfig(store.config) };
        }
        case "voice.credential": {
          return { ok: true, value: asrCredentialStatus() };
        }
        case "memes.info": {
          return { ok: true, value: readMemesInfo() };
        }
        case "memes.download": {
          const r = await startMemesDownload();
          return { ok: true, value: r };
        }
        case "config.set": {
          const patch = payload?.patch ?? {};
          // 工作区若提供则必须是绝对路径（或空=默认）。
          if ("workspace" in patch) {
            const w = String(patch.workspace ?? "").trim();
            if (w && !isAbsolute(w)) return fail("workspace-not-absolute", "工作区必须是绝对路径，或留空使用默认目录。");
          }
          // 凭据只认服务端显式字段，patch.voice.apiKey 一律忽略（前端拿到的是脱敏值，
          // 若把空串写回会把真 Key 抹掉）。undefined=不动，""=清除。
          if (payload && Object.prototype.hasOwnProperty.call(payload, "voiceApiKey")) {
            store.setVoiceApiKey(String(payload.voiceApiKey ?? ""));
          }
          if (patch.voice && typeof patch.voice === "object") {
            delete (patch.voice as any).apiKey;
          }
          // 语音识别硬门槛：必须手填 API Key 才能开启（不允许靠自动复用蒙混过关）。
          if (patch.voiceRecognition === true) {
            if (!String(store.config.voice?.apiKey ?? "").trim()) {
              return fail(
                "voice-no-credential",
                "语音识别需要 API Key：请先在下方填写，再打开开关。",
              );
            }
          }
          let next: WechatConnecterConfig;
          try {
            next = store.patch(patch);
          } catch (error) {
            return fail("config-save-failed", `保存配置失败，仍使用旧设置：${String((error as any)?.message ?? error)}`);
          }
          // 记忆配置变更 → 热重建注入/工具（text 已是函数，这里主要为 enabled/order 变更）。
          if ("memory" in patch) refreshMemory();
          // 朋友圈配置变更 → 重新调度自动循环。
          if ("moments" in patch) scheduleMoments();
          // 主动关心配置变更 → 按新的轮询间隔/开关重新调度定时器。
          if ("care" in patch) scheduleCare();
          // 群聊配置变更 → 重新调度冷场开话题检查。
          if ("group" in patch) scheduleColdStart();
          return { ok: true, value: sanitizeConfig(next) };
        }
        case "workspace.info": {
          return { ok: true, value: workspaceInfoValue() };
        }
        case "workspace.set": {
          const w = String(payload?.workspace ?? "").trim();
          if (w && !isAbsolute(w)) return fail("workspace-not-absolute", "工作区必须是绝对路径，或留空使用默认目录。");
          if (w) {
            try {
              mkdirSync(resolve(w), { recursive: true });
            } catch (error) {
              return fail("workspace-create-failed", `无法创建目录 ${w}：${String(error)}`);
            }
          }
          store.patch({ workspace: w });
          return { ok: true, value: workspaceInfoValue() };
        }
        case "account.info": {
          // 本机微信账号自己的昵称（「使用微信昵称」按钮核对 botName 用）。
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法读取微信昵称。");
          const info = await bridge.selfInfo();
          return { ok: true, value: { wxid: info.wxid, nickname: info.nickname, botName: store.config.botName } };
        }
        // 可用 Agent 预设列表（DSH 0.3+ agentPresets 服务），设置页下拉用。
        case "agentPresets.list": {
          try {
            const presets = (ctx as any).get?.("agentPresets");
            if (!presets?.list) return { ok: true, value: { available: false, presets: [] } };
            const rows = await presets.list();
            return {
              ok: true,
              value: {
                available: true,
                presets: (rows ?? []).map((p: any) => ({
                  id: String(p?.id ?? ""),
                  name: String(p?.name ?? p?.id ?? ""),
                  description: String(p?.description ?? ""),
                  order: p?.order ?? 0,
                  broken: Boolean(p?.broken),
                })),
              },
            };
          } catch (error) {
            return { ok: true, value: { available: false, presets: [], error: String(error) } };
          }
        }
        // -- 人设 / 世界书 / 梗库（全部走独立文件，config.json 只存 active 名字）--
        case "lore.list": {
          const dirs = loreDirs();
          const preview = (text: string) => {
            for (const line of String(text ?? "").split(/\r?\n/)) {
              const t = line.replace(/^#+\s*/, "").trim();
              if (t) return t.slice(0, 60);
            }
            return "";
          };
          const personas = listMarkdown(dirs.personas).map((n) => ({
            name: n,
            preview: preview(readMarkdown(dirs.personas, n)),
            size: markdownSize(dirs.personas, n),
            active: n === store.config.persona.active,
          }));
          const worldbooks = listMarkdown(dirs.worldbooks).map((n) => {
            const text = readMarkdown(dirs.worldbooks, n);
            const entries = parseWorldbook(text);
            return {
              name: n,
              preview: preview(text),
              entries: entries.length,
              keys: entries.reduce((acc, e) => acc + e.keys.length, 0),
              size: markdownSize(dirs.worldbooks, n),
              active: n === (store.config.worldbook?.active ?? ""),
            };
          });
          const memes = loadMemeBook(dirs.memes);
          return {
            ok: true,
            value: {
              personas,
              worldbooks,
              activePersona: store.config.persona.active,
              activeWorldbook: store.config.worldbook?.active ?? "",
              memesEnabled: store.config.memes?.enabled !== false,
              memesCount: countMemes(memes),
              dirs,
            },
          };
        }
        case "lore.read": {
          const kind = String(payload?.kind ?? "persona");
          const name = safeName(String(payload?.name ?? ""));
          if (!name) return fail("bad-request", "名字不能为空。");
          const dirs = loreDirs();
          const dir = kind === "worldbook" ? dirs.worldbooks : dirs.personas;
          return { ok: true, value: { name, content: readMarkdown(dir, name) } };
        }
        case "lore.save": {
          const kind = String(payload?.kind ?? "persona");
          const name = safeName(String(payload?.name ?? ""));
          const content = String(payload?.content ?? "");
          if (!name) return fail("bad-request", "名字不能为空。");
          if (!content.trim()) return fail("bad-request", "内容不能为空。");
          const dirs = loreDirs();
          const dir = kind === "worldbook" ? dirs.worldbooks : dirs.personas;
          try {
            writeMarkdown(dir, name, content);
          } catch (error) {
            return fail("lore-write-failed", `写入失败：${String(error)}`);
          }
          log("info", `已保存${kind === "worldbook" ? "世界书" : "人设"}「${name}」（${content.length} 字符）`);
          return { ok: true, value: { name, content } };
        }
        case "lore.delete": {
          const kind = String(payload?.kind ?? "persona");
          const name = safeName(String(payload?.name ?? ""));
          if (!name) return fail("bad-request", "名字不能为空。");
          const dirs = loreDirs();
          const dir = kind === "worldbook" ? dirs.worldbooks : dirs.personas;
          try {
            deleteMarkdown(dir, name);
          } catch (error) {
            return fail("lore-delete-failed", `删除失败：${String(error)}`);
          }
          // 删掉的正好是当前启用项 → 清空 active，避免指向不存在的文件。
          if (kind === "worldbook") {
            if ((store.config.worldbook?.active ?? "") === name) {
              store.patch({ worldbook: { ...store.config.worldbook, active: "" } } as any);
            }
          } else if (store.config.persona.active === name) {
            store.patch({ persona: { ...store.config.persona, active: "" } } as any);
          }
          log("info", `已删除${kind === "worldbook" ? "世界书" : "人设"}「${name}」`);
          return { ok: true, value: { name } };
        }
        case "lore.setActive": {
          const kind = String(payload?.kind ?? "persona");
          const name = safeName(String(payload?.name ?? ""));
          if (kind === "worldbook") {
            const next = store.patch({ worldbook: { ...store.config.worldbook, active: name } } as any);
            return { ok: true, value: { active: (next as any).worldbook?.active ?? "" } };
          }
          const next = store.patch({ persona: { ...store.config.persona, active: name } } as any);
          return { ok: true, value: { active: next.persona?.active ?? "" } };
        }
        // 兼容旧前端：persona.save / delete / setActive 转成 lore.*
        case "persona.save": {
          const cardName = safeName(String(payload?.name ?? "").trim());
          const content = String(payload?.content ?? "");
          if (!cardName) return fail("bad-request", "人设名不能为空。");
          if (!content.trim()) return fail("bad-request", "人设内容不能为空。");
          writeMarkdown(loreDirs().personas, cardName, content);
          return { ok: true, value: store.config.persona };
        }
        case "persona.delete": {
          const cardName = safeName(String(payload?.name ?? ""));
          deleteMarkdown(loreDirs().personas, cardName);
          if (store.config.persona.active === cardName) {
            store.patch({ persona: { ...store.config.persona, active: "" } } as any);
          }
          return { ok: true, value: store.config.persona };
        }
        case "persona.setActive": {
          const cardName = safeName(String(payload?.name ?? ""));
          const next = store.patch({ persona: { ...store.config.persona, active: cardName } } as any);
          return { ok: true, value: next.persona };
        }
        case "sessions.list": {
          return { ok: true, value: sessionMap.list() };
        }
        case "owner.set": {
          // 指定 / 取消主人私聊（静默指令与后续文件回传只认主人）。
          const rawPeer = String(payload?.peer ?? "").trim();
          if (rawPeer) {
            const binding = sessionMap.get(rawPeer);
            if (!binding) return fail("no-binding", "请先选择已绑定的私聊对端作为主人。");
            if (binding.peerType !== "contact") return fail("not-contact", "主人只能指定私聊对端（不能是群聊）。");
            store.patch({ ownerPeerId: rawPeer } as any);
            log("info", `已指定主人私聊：${rawPeer}`);
          } else {
            store.patch({ ownerPeerId: "" } as any);
            log("info", "已取消主人指定");
          }
          return { ok: true, value: { ownerPeerId: store.config.ownerPeerId, config: sanitizeConfig(store.config) } };
        }
        case "group.members": {
          // 读取群成员名单（成员级回复规则 UI 用；桥接没跑时返回失败）。
          const peer = String(payload?.peer ?? "").trim();
          if (!peer) return fail("bad-request", "缺少群 peer。");
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法读取群成员。");
          const members = await bridge.groupMembers(peer);
          return { ok: true, value: { peer, members } };
        }
        case "sessions.unbind": {
          const peer = String(payload?.peer ?? "");
          if (peer) {
            sessionMap.remove(peer);
            const handle = handles.get(peer);
            if (handle) {
              void handle.dispose().catch(() => undefined);
              handles.delete(peer);
            }
          }
          return { ok: true, value: sessionMap.list() };
        }
        case "sessions.clearMemory": {
          // 等价于 whale_girl 的 resetSession：丢弃该对端的会话绑定，下次消息
          // 会以全新 sessionId 建会话，从而"忘记"此前全部上下文。
          const peer = String(payload?.peer ?? "");
          if (!peer) return fail("bad-request", "缺少对端 peer。");
          if (inFlightPeers.has(peer)) {
            return fail("peer-busy", "该对话正在生成回复，请等回复结束后再清空。");
          }
          const binding = sessionMap.get(peer);
          if (!binding) return fail("no-binding", "该对端没有可清空的会话绑定。");
          // 释放 live agent 并移除映射。
          const handle = handles.get(peer);
          if (handle) {
            void handle.dispose().catch(() => undefined);
            handles.delete(peer);
          }
          sessionMap.remove(peer);
          // 清理该会话的定时任务投递残留状态。
          const sid = binding.sessionId;
          scheduleTurns.delete(sid);
          openTurns.delete(sid);
          for (const key of [...scheduleAnswers.keys()]) {
            if (key.startsWith(`${sid}:`)) scheduleAnswers.delete(key);
          }
          // 清理回复节奏与队列状态。
          lastReplied.delete(peer);
          peerQueues.delete(peer);
          // 删除该对端的文件式记忆（memory/<peer>/）。
          try { memoryHandle?.clearScope(peer); } catch { /* ignore */ }
          log("info", `已清空 ${peer} 的会话记忆，下次消息将使用全新会话`);
          return { ok: true, value: sessionMap.list() };
        }
        case "update.check": {
          const value = await checkForUpdate(store.config.github.repo, payload?.channel);
          return { ok: true, value };
        }
        case "update.install": {
          const channel = normalizeUpdateChannel(payload?.channel);
          const r = await startUpdate(channel);
          // 已是最新 / 找不到 CLI / 检查失败都算「没启动」，带原因回前端。
          if (!r.started && !/更新进行中/.test(r.message)) {
            return fail("update-not-started", r.message);
          }
          return { ok: true, value: { running: true, message: r.message, channel } };
        }
        // 朋友圈缓存预览（诊断用）：看本地 DB 里到底有什么、字段叫什么。
        case "moments.preview": {
          if (bridge.status !== "running") {
            return fail("bridge-not-running", "微信桥接未运行，无法读取朋友圈缓存。");
          }
          const limit = Math.max(1, Math.min(30, Number(payload?.limit ?? 10) || 10));
          const evt = (await bridge.request({ type: "moments_debug", limit }, 30_000)) as any;
          if (!evt) return fail("timeout", "读取超时（桥接没有响应）。");
          if (evt.error) return fail("moments-preview-failed", String(evt.error));
          return { ok: true, value: evt.data ?? { total: 0, fields: [], items: [] } };
        }
        case "care.test": {
          // 测试按钮：指定对端（或第一个绑定对端）强制触发一次搭话，绕过判定与记账。
          const requested = String(payload?.peer ?? "").trim();
          const peer = requested || sessionMap.list()[0]?.peer || "";
          if (!peer) return fail("no-peer", "没有可用的对端，请先收发一条消息建立绑定。");
          void careFire(peer, true);
          return { ok: true, value: { peer } };
        }
        case "moments.list": {
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法读朋友圈。");
          const evt = await bridge.request({ type: "moments_list", limit: Number(payload?.limit ?? 20) }) as any;
          if (!evt) return fail("timeout", "读朋友圈超时。");
          if (evt.error) return fail("moments-error", String(evt.error));
          return { ok: true, value: (evt.data ?? []) as any[] };
        }
        case "accounts.list": {
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法枚举账号。");
          const evt = await bridge.request({ type: "accounts_list" }) as any;
          if (!evt) return fail("timeout", "枚举账号超时。");
          if (evt.error) return fail("accounts-error", String(evt.error));
          return { ok: true, value: { accounts: (evt.accounts ?? []) as string[], current: String(evt.current ?? "") } };
        }
        case "moments.interact": {
          if (bridge.status !== "running") return fail("not-running", "桥接未运行，无法互动。");
          const evt = await bridge.request({
            type: "moments_interact",
            publisher: String(payload?.publisher ?? ""),
            keyword: String(payload?.keyword ?? ""),
            momentId: String(payload?.momentId ?? ""),
            action: String(payload?.action ?? ""),
            content: String(payload?.content ?? ""),
          }, 60_000) as any;
          if (!evt) return fail("timeout", "朋友圈互动超时。");
          const result = String(evt.interaction ?? "interaction_failed");
          if (result !== "ok") return fail(result, result);
          return { ok: true, value: { result } };
        }
        case "model.list": {
          const value = await listModels();
          return { ok: true, value };
        }
        default:
          return fail("unknown-method", `未知方法: ${method}`);
      }
    } catch (error) {
      return fail("internal", String(error));
    }
  }

  async function listModels() {
    const llm = ctx.get("llm");
    const providers = (typeof llm?.listProviders === "function" ? llm.listProviders() : []) as Array<{ id: string; name: string }>;
    const groups: Array<{ id: string; name: string; models: Array<{ id: string; name: string }> }> = [];
    for (const p of providers) {
      try {
        const models = await llm.listModels(p.id);
        groups.push({
          id: p.id,
          name: p.name,
          models: (models ?? []).map((m: any) => ({ id: m.id, name: m.name })),
        });
      } catch {
        groups.push({ id: p.id, name: p.name, models: [] });
      }
    }
    let current = { provider: "", model: "" };
    try {
      const sel = ctx.get("agentDefaultModel")?.currentSelection?.();
      if (sel?.provider && sel?.model) current = { provider: sel.provider, model: sel.model };
    } catch {
      /* ignore */
    }
    return { groups, current, selected: store.config.model };
  }

  async function checkForUpdate(repo: string, channelValue?: unknown) {
    const version = PLUGIN_VERSION;
    const channel = normalizeUpdateChannel(channelValue);
    const label = channel === "stable" ? "正式版" : "开发版";
    if (!repo || !repo.includes("/")) {
      return { repo, channel, currentVersion: version, latestVersion: null, hasUpdate: false, message: "未配置 GitHub 仓库。" };
    }
    try {
      const release = await findLatestRelease(repo, channel);
      if (!release) {
        return {
          repo, channel, currentVersion: version, latestVersion: null, hasUpdate: false,
          message: channel === "stable" ? "仓库里还没有正式版发布。" : "仓库里还没有可用的发布。",
        };
      }
      const latest = release.version;
      const cmp = compareVersions(latest, version);
      const hasUpdate = cmp > 0;
      const message = hasUpdate
        ? `发现新${label} ${latest}`
        : cmp === 0
          ? `已是最新${label}（${latest}）。`
          : `${label}最新为 ${latest}，低于当前 ${version}（不会自动降级）。`;
      return {
        repo, channel, tag: release.tag, currentVersion: version, latestVersion: latest,
        latestPrerelease: release.prerelease, hasUpdate, url: release.url, message,
      };
    } catch (error) {
      return { repo, channel, currentVersion: version, latestVersion: null, hasUpdate: false, message: String(error) };
    }
  }

  // -- lifecycle -------------------------------------------------------------
  let rpcDispose: (() => Promise<void>) | null = null;
  try {
    const connection = ctx.connection ?? ctx.get?.("connection");
    if (connection?.fetch && typeof connection.fetch.register === "function") {
      rpcDispose = connection.fetch.register({
        path: `/api/${RPC_ENDPOINT}`,
        methods: ["POST"],
        requestBody: "buffered",
        async fetch(request: Request) {
          if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
          let body: any;
          try {
            body = await request.json();
          } catch {
            return new Response("body is not JSON", { status: 400 });
          }
          const rpcId = typeof body?.rpcId === "string" ? body.rpcId : "invalid";
          const call = body?.payload;
          const method = call?.method;
          const payload = call?.payload;
          const result = await rpcHandle(method, payload);
          return Response.json({ type: "server-response", rpcId, result });
        },
      });
      logger.info(`[${name}] 管理 RPC 已注册: /api/${RPC_ENDPOINT}`);
    } else {
      logger.warn(`[${name}] connection.fetch 不可用，管理 UI 的 RPC 将无法使用。`);
    }
  } catch (error) {
    logger.warn(`[${name}] 注册管理 RPC 失败: ${String(error)}`);
  }

  // 定时任务投递：监听全局 session 事件（含所有会话，按绑定关系过滤）。
  try {
    if (typeof ctx.on === "function") {
      const dispose = ctx.on("session/event", onSessionEvent, { global: true });
      if (typeof dispose === "function") {
        const prev = rpcDispose;
        rpcDispose = async () => {
          dispose();
          await prev?.();
        };
      }
      logger.info(`[${name}] 定时任务投递已启用（监听 session/event）`);
      log("info", "定时任务投递已启用（监听 session/event）");

      // 预设（重新）挂载后立刻重新占位。
      // registry 的顺序是「先 mount preset，再 append agent-preset/selected → 全局 emit」，
      // 我们在事件回调里覆盖：首次系统提示词组装时 complete 已经变成 false，
      // 不会先以 complete 组装一次再替换（那样会留下
      // 「From this point onward, the following system-prompt sections replace all earlier...」）。
      try {
        ctx.on(
          "agent-preset/selected",
          (sessionId: any) => {
            try {
              const ag = (ctx as any).get?.("agents")?.get?.(String(sessionId));
              if (ag) ensurePersonaSection((ag as any).ctx ?? ag);
            } catch {
              /* ignore */
            }
          },
          { global: true },
        );
      } catch (error) {
        logger.warn(`[${name}] 监听 agent-preset/selected 失败: ${String(error)}`);
      }
    } else {
      logger.warn(`[${name}] ctx.on 不可用，定时任务投递无法启用。`);
      log("warn", "ctx.on 不可用，定时任务投递无法启用。");
    }
  } catch (error) {
    logger.warn(`[${name}] 订阅 session/event 失败: ${String(error)}`);
    log("warn", `订阅 session/event 失败：${String(error)}`);
  }

  ctx.effect(() => {
    // 启动自检：把主动投递依赖的几个能力是否可用打出来，
    // 避免「功能静默失效、日志什么都没有」。
    try {
      const sessions: any = (ctx as any).sessions;
      const keys = sessions && typeof sessions === "object" ? Object.keys(sessions).slice(0, 12) : [];
      log(
        "debug",
        `启动自检：ctx.on=${typeof (ctx as any).on}，ctx.sessions=${sessions ? "可用" : "不可用"}` +
        (keys.length ? `（${keys.join(", ")}）` : ""),
      );
    } catch {
      /* 自检失败不影响功能 */
    }
    // 启动 DSH 时自动启动桥接（独立于「启用自动回复」开关）。
    if (store.config.autoStart) {
      void startBridge();
    }
    return () => {
      if (careTimer) clearInterval(careTimer);
      if (momentsTimer) clearInterval(momentsTimer);
      if (coldStartTimer) clearInterval(coldStartTimer);
      bridge.stop();
      void rpcDispose?.();
      for (const handle of handles.values()) {
        void handle.dispose().catch(() => undefined);
      }
      handles.clear();
      peerQueues.clear();
      inFlightPeers.clear();
      sessionMap.flush();
      memoryHandle?.close();
      try { momentsDispose?.(); } catch { /* ignore */ }
    };
  }, `${name}.lifecycle()`);
}

export { apply, inject, name, Config };
