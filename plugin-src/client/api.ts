// Browser half — RPC client helpers and shared types.

export const RPC_ENDPOINT = "dsh-wechat-connecter/management";

/** 人设 / 世界书共用一套文件接口。 */
export type LoreKind = "persona" | "worldbook";

export interface LoreItem {
  name: string;
  preview: string;
  size: number;
  active: boolean;
  /** 仅世界书：条目数与关键词总数。 */
  entries?: number;
  keys?: number;
}

/** 朋友圈缓存预览（诊断用）。 */
export interface MomentPreviewItem {
  id: string;
  nickname: string;
  text: string;
  mediaHint: string;
  imageCount: number;
  videoCount: number;
  create_time: number;
  own: boolean;
  likedByMe?: boolean;
}

export interface MomentPreview {
  total: number;
  /** 最近几条动态的原始字段名，用于排查 wechatauto 版本差异。 */
  fields: string[];
  items: MomentPreviewItem[];
}

export interface LoreList {
  personas: LoreItem[];
  worldbooks: LoreItem[];
  activePersona: string;
  activeWorldbook: string;
  memesEnabled: boolean;
  memesCount: number;
  dirs: { personas: string; worldbooks: string; memes: string };
}

export interface RpcConnection {
  rpc: {
    call(scope: string, endpoint: string, payload: unknown, signal?: AbortSignal): Promise<any>;
  };
}

export interface BridgeStatus {
  status: "stopped" | "starting" | "running" | "error";
  lastError: string;
  enabled: boolean;
  depsInstalling: boolean;
  depsResult: { ok: boolean; message: string } | null;
  depsProgress: { percent: number; phase: string; line: string; done: boolean } | null;
  upgradeState?: { status: string; fromVersion: string; toVersion: string; installedVersion: string; backupPath: string | null; message: string; updatedAt: number };
  upgradeResult?: { ok: boolean; message: string; autoRolledBack?: boolean } | null;
  updating: boolean;
  updateProgress: { percent: number; phase: string; line: string; done: boolean } | null;
  memesDownloading?: boolean;
  memesProgress?: { percent: number; phase: string; line: string; done: boolean } | null;
  updateResult: { ok: boolean; message: string } | null;
  config: Config;
}

export interface Config {
  enabled: boolean;
  autoStart: boolean;
  sendMode: "front" | "bg" | "auto";
  pythonPath: string;
  pollInterval: number;
  botName: string;
  account: string;
  /** 主人私聊对端 wxid（会话页指定）。 */
  ownerPeerId?: string;
  model: { provider: string; model: string };
  /** 媒体消息处理。 */
  media?: { sendImages: boolean };
  /** 插件为微信会话新建 agent 时挂载的 Agent 预设 id（DSH 0.3+）；空=不挂。 */
  agentPreset?: string;
  workspace: string;
  scheduledDelivery: boolean;
  autoRenameTitle: boolean;
  voiceRecognition: boolean;
  voice: {
    enabled: boolean;
    baseUrl: string;
    provider: "deepseek" | "openai";
    model: string;
    /** 服务端永远回传空串（凭据存在 secrets.json，不回显）。要改请用 setConfig 的第二个参数。 */
    apiKey: string;
    timeoutSec: number;
    maxSeconds: number;
  };
  /** 是否已配置 ASR 密钥。 */
  voiceApiKeySet?: boolean;
  /** 掩码提示，如 sk-…a1b2。 */
  voiceApiKeyMask?: string;
  memory: {
    enabled: boolean;
    inject: boolean;
    layered: boolean;
    scopeMode: "conversation" | "global";
    injectMaxChars: number;
    maxBytes: number;
    order: number;
  };
  private: {
    enabled: boolean;
    replyStrategy: "always" | "mention";
    triggerWords: string[];
    timestamp: boolean;
  };
  group: {
    enabled: boolean;
    requireAt: boolean;
    triggerWords: string[];
    topicContinuation: boolean;
    batchMaxWaitMs: number;
    /** 群聊插话概率 0-100（默认 0=关） */
    probability?: number;
    cooldownSec?: number;
    maxPerMinute?: number;
    followUpMinutes?: number;
    antiInterrupt?: boolean;
    silenceMinutes?: number;
    coldStart?: GroupColdStartConfig;
    /** 按群覆盖：key 为群 wxid */
    perGroup?: Record<string, GroupRuleConfig>;
  };
  humanize: {
    splitLongReply: boolean;
    maxBubbleChars: number;
    stripTrailingPunct: boolean;
    dedupeRepeat: boolean;
    bubbleGapMs: number;
    typingDelay: boolean;
    typingDelayPerCharMs: number;
    typingDelayMaxMs: number;
    mergeWindowMs: number;
  };
  care: {
    enabled: boolean;
    windows: string[];
    everyMinutes: number;
    /** 轮询间隔（分钟）：多久检查一次是否该主动搭话。 */
    pollMinutes?: number;
    jitterMinutes: number;
    maxPerDay: number;
    quietAfterMinutes: number;
    /** 主动搭话前是否读最近的朋友圈当话题素材。 */
    readMoments?: boolean;
    readMomentsLimit?: number;
    targets: string[];
  };
  moments: {
    enabled: boolean;
    autoRead: boolean;
    readIntervalMin: number;
  };
  persona: {
    active: string;
    /** 旧版内嵌正文，迁移后为空；正文现在存在 personas/<名字>.md。 */
    cards: Record<string, string>;
  };
  worldbook: {
    active: string;
    maxChars: number;
  };
  memes: {
    enabled: boolean;
    /** 词库下载地址；留空用内置默认（release asset）。 */
    url?: string;
  };
  github: {
    repo: string;
    checkUpdate: boolean;
  };
  /** 按对端覆盖（key 为对端 wxid）。 */
  peers?: Record<string, PeerOverrideConfig>;
}

export interface LogLine {
  seq: number;
  time: number;
  level: "info" | "warn" | "error" | "debug";
  text: string;
}

export interface LogsResult {
  logs: LogLine[];
  lastSeq: number;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  scope: string;
  size: number;
  degree: number;
  summary?: string;
  mtime?: number;
  tags?: string[];
}

export interface GraphEdge {
  source: string;
  target: string;
  kind: string;
}

export type UpdateChannel = "stable" | "prerelease";

export interface UpdateCheckResult {
  repo: string;
  channel?: UpdateChannel;
  tag?: string;
  currentVersion: string;
  latestVersion: string | null;
  latestPrerelease?: boolean;
  hasUpdate: boolean;
  url?: string;
  message: string;
}

export interface ModelGroup {
  id: string;
  name: string;
  models: { id: string; name: string }[];
}

export interface ModelListResult {
  groups: ModelGroup[];
  current: { provider: string; model: string };
  selected: { provider: string; model: string };
}

export interface WorkspaceInfo {
  custom: string;
  effective: string;
  default: string;
  /** 配置的自定义目录是否有效（存在且是目录）。 */
  configuredValid?: boolean;
  /** 配置目录无效时是否已回退默认目录。 */
  fallback?: boolean;
  reason?: string;
}

export interface GroupColdStartConfig {
  enabled: boolean;
  idleMinutes: number;
  window: string;
  minGapMinutes: number;
  maxPerDay: number;
}

export type SendReceipt = "confirmed" | "sent" | "unconfirmed" | "failed";

export interface SendTaskRecord {
  id: string;
  peer: string;
  peerName?: string;
  kind?: string;
  startedAt: number;
  doneAt?: number;
  elapsedMs?: number;
  state: "queued" | "generating" | "sending" | SendReceipt | string;
  receipt?: SendReceipt | string;
  stage?: string;
  detail?: string;
  textPreview?: string;
  textLength?: number;
  bubbles?: number;
}

export interface SendTestResult {
  taskId: string;
  code: string;
  receipt: SendReceipt;
  stage: string;
  detail?: string;
  ok: boolean;
}

export interface DiagExportResult {
  path: string;
  bytes: number;
  includeLogs: boolean;
}

/** 按对端覆盖（config.peers[peer]）。 */
export interface PeerOverrideConfig {
  paused?: boolean;
  sendImages?: boolean;
  memoryEnabled?: boolean;
  momentsEnabled?: boolean;
  replyStrategy?: "always" | "mention";
}

export interface GroupMemberOverrideConfig {
  mode: "follow" | "always" | "at_only" | "never";
  /** 单独覆盖本群插话概率 0-100；不填跟随本群 */
  probability?: number;
}

/** 单个群的覆盖规则（缺省字段跟随全局 group 配置）。 */
export interface GroupRuleConfig {
  enabled?: boolean;
  probability?: number;
  cooldownSec?: number;
  maxPerMinute?: number;
  followUpMinutes?: number;
  antiInterrupt?: boolean;
  silenceMinutes?: number;
  topicContinuation?: boolean;
  coldStart?: Partial<GroupColdStartConfig>;
  /** 成员级覆盖：key 为成员 wxid */
  members?: Record<string, GroupMemberOverrideConfig>;
}

export interface SessionBinding {
  peer: string;
  binding: {
    sessionId: string;
    peerType: "contact" | "group";
    displayName: string;
    lastSeen: number;
  };
}

export class Api {
  constructor(private connection: RpcConnection) {}

  async call<T = any>(method: string, payload: Record<string, unknown> = {}): Promise<T> {
    const result = await this.connection.rpc.call("/api", RPC_ENDPOINT, { method, payload });
    if (!result || typeof result !== "object" || typeof (result as any).ok !== "boolean") {
      throw new Error("RPC 响应格式错误");
    }
    if ((result as any).ok !== true) {
      const error = (result as any).error;
      throw new Error(error?.message ?? error?.code ?? "RPC 调用失败");
    }
    return (result as any).value as T;
  }

  status(): Promise<BridgeStatus> {
    return this.call("bridge.status");
  }
  start(): Promise<{ ok: boolean; message: string; python?: string }> {
    return this.call("bridge.start");
  }
  stop(): Promise<{ ok: boolean; message: string }> {
    return this.call("bridge.stop");
  }
  resetWatermark(): Promise<{ message: string }> {
    return this.call("bridge.resetWatermark");
  }
  listenerDiag(): Promise<{ text: string }> {
    return this.call("bridge.listenerDiag");
  }
  logs(afterSeq: number): Promise<LogsResult> {
    return this.call("bridge.logs", { afterSeq });
  }
  checkDeps(): Promise<any> {
    return this.call("bridge.deps.check");
  }
  memoryGraph(): Promise<{ nodes: GraphNode[]; edges: GraphEdge[]; dir: string; empty: boolean; stats?: { scopes: number; files: number; links: number; tags: number } }> {
    return this.call("bridge.memory.graph");
  }
  voiceCredential(): Promise<{ available: boolean; source: string }> {
    return this.call("voice.credential");
  }
  installDeps(): Promise<{ running: boolean; message: string }> {
    return this.call("bridge.deps.install");
  }
  repairPywin32(): Promise<{ running: boolean; message: string }> {
    return this.call("bridge.deps.repairPywin32");
  }
  /** 回退 wechatauto 到升级前版本（物理备份优先）。 */
  rollbackDeps(): Promise<{ running: boolean; message: string }> {
    return this.call("bridge.deps.rollback");
  }
  upgradeState(force = false): Promise<{ state: {
    status: "never" | "upgraded" | "rolled_back" | "in_progress" | "failed";
    fromVersion: string; toVersion: string; installedVersion: string;
    backupPath: string | null; message: string; updatedAt: number;
  }; targetVersion: string; targetSource?: "github" | "fallback"; targetError?: string }> {
    return this.call("bridge.deps.upgradeState", { force });
  }
  sendActive(peer: string, text: string): Promise<{ sent: boolean; receipt?: SendReceipt; stage?: string }> {
    return this.call("bridge.sendActive", { peer, text });
  }
  /** 最近 40 条发送任务记录（新的在前）。 */
  sendTasks(): Promise<{ tasks: SendTaskRecord[] }> {
    return this.call("bridge.sendTasks");
  }
  /** 发一条带随机编号的测试消息到「文件传输助手」。 */
  sendTest(): Promise<SendTestResult> {
    return this.call("bridge.sendTest");
  }
  /** 导出脱敏诊断包；includeLogs=true 才附带最近日志原文。 */
  exportDiagnostics(includeLogs = false): Promise<DiagExportResult> {
    return this.call("diag.export", { includeLogs });
  }
  listMoments(limit = 20): Promise<any[]> {
    return this.call("moments.list", { limit });
  }
  interactMoment(publisher: string, keyword: string, action: string, content = "", momentId = ""): Promise<{ result: string }> {
    return this.call("moments.interact", { publisher, keyword, action, content, momentId });
  }
  listAccounts(): Promise<{ accounts: string[]; current: string }> {
    return this.call("accounts.list");
  }
  careTest(peer = ""): Promise<{ peer: string }> {
    return this.call("care.test", { peer });
  }
  getConfig(): Promise<Config> {
    return this.call("config.get");
  }
  /**
   * 保存配置。voiceApiKey 单独走一个字段：传字符串=设置新 Key，传 null=清除，
   * 不传=保持原值。这样前端不会因为拿到脱敏的空串而误清凭据。
   */
  setConfig(patch: Partial<Config>, voiceApiKey?: string | null): Promise<Config> {
    const payload: any = { patch };
    if (voiceApiKey !== undefined) payload.voiceApiKey = voiceApiKey === null ? "" : voiceApiKey;
    return this.call("config.set", payload);
  }
  savePersona(name: string, content: string): Promise<Config["persona"]> {
    return this.call("persona.save", { name, content });
  }

  // -- 朋友圈 --
  momentsPreview(limit = 10): Promise<MomentPreview> {
    return this.call("moments.preview", { limit });
  }

  /** 可用 Agent 预设（DSH 0.3+ agentPresets 服务）。旧版返回 available:false。 */
  agentPresets(): Promise<{
    available: boolean;
    presets: Array<{ id: string; name: string; description?: string; order?: number; broken?: boolean }>;
  }> {
    return this.call("agentPresets.list");
  }

  // -- 梗库 --
  memesInfo(): Promise<{ count: number; path: string; url: string }> {
    return this.call("memes.info");
  }
  downloadMemes(): Promise<{ started: boolean; message: string }> {
    return this.call("memes.download");
  }

  // -- 人设 / 世界书 / 梗库（独立文件）--
  loreList(): Promise<LoreList> {
    return this.call("lore.list");
  }
  loreRead(kind: LoreKind, name: string): Promise<{ name: string; content: string }> {
    return this.call("lore.read", { kind, name });
  }
  loreSave(kind: LoreKind, name: string, content: string): Promise<{ name: string; content: string }> {
    return this.call("lore.save", { kind, name, content });
  }
  loreDelete(kind: LoreKind, name: string): Promise<{ name: string }> {
    return this.call("lore.delete", { kind, name });
  }
  loreSetActive(kind: LoreKind, name: string): Promise<{ active: string }> {
    return this.call("lore.setActive", { kind, name });
  }
  deletePersona(name: string): Promise<Config["persona"]> {
    return this.call("persona.delete", { name });
  }
  setActivePersona(name: string): Promise<Config["persona"]> {
    return this.call("persona.setActive", { name });
  }
  listSessions(): Promise<SessionBinding[]> {
    return this.call("sessions.list");
  }
  /** 读取群成员名单（成员级回复规则用；桥接需运行）。 */
  groupMembers(peer: string): Promise<{ peer: string; members: Array<{ username: string; name: string }> }> {
    return this.call("group.members", { peer });
  }
  /** 指定 / 取消主人私聊（peer 传空串 = 取消）。 */
  setOwner(peer: string): Promise<{ ownerPeerId: string; config: Config }> {
    return this.call("owner.set", { peer });
  }
  /** 读取本机微信账号自己的昵称（「使用微信昵称」按钮用；桥接需运行）。 */
  selfNickname(): Promise<{ wxid: string; nickname: string; botName: string }> {
    return this.call("account.info");
  }
  unbindSession(peer: string): Promise<SessionBinding[]> {
    return this.call("sessions.unbind", { peer });
  }
  clearMemory(peer: string): Promise<SessionBinding[]> {
    return this.call("sessions.clearMemory", { peer });
  }
  checkUpdate(channel: UpdateChannel = "prerelease"): Promise<UpdateCheckResult> {
    return this.call("update.check", { channel });
  }
  installUpdate(channel: UpdateChannel = "prerelease"): Promise<{ running?: boolean; message?: string; channel?: UpdateChannel }> {
    return this.call("update.install", { channel });
  }
  listModels(): Promise<ModelListResult> {
    return this.call("model.list");
  }
  workspaceInfo(): Promise<WorkspaceInfo> {
    return this.call("workspace.info");
  }
  setWorkspace(workspace: string): Promise<WorkspaceInfo> {
    return this.call("workspace.set", { workspace });
  }
}
