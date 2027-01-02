// Config schema, types, defaults, and disk persistence.
//
// 普通设置在 `config.json`（可以放心备份/查看）；**敏感凭据**（如 ASR 的 API Key）
// 单独落在 `secrets.json`，权限只给当前用户，且永不通过 RPC 回传明文。
// 老版本写在 config.json 里的 Key 会在加载时自动迁移过去并清除原字段。
// 人设等内容仍留在 config.json（属于可编辑的创作内容，不是密钥）。

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createSecretsStore, hardenFile, type SecretsStore } from "./secrets.js";

export type SendMode = "front" | "bg" | "auto";

/** 按对端覆盖（config.peers[peer]）。缺省字段跟随全局配置；全部宿主侧生效。 */
export interface PeerOverride {
  /** 暂停该对端：收到的消息直接忽略（不建会话、不调模型、不回复），保留绑定与历史。 */
  paused?: boolean;
  /** 是否把图片发给模型（覆盖 media.sendImages） */
  sendImages?: boolean;
  /** 是否启用记忆注入/记忆工具（覆盖 memory.enabled） */
  memoryEnabled?: boolean;
  /** 是否给该对端开放朋友圈工具（覆盖 moments.enabled） */
  momentsEnabled?: boolean;
  /** 仅私聊：回复策略（覆盖 private.replyStrategy） */
  replyStrategy?: "always" | "mention";
}

export interface PrivateChatConfig {
  enabled: boolean;
  /** 私聊回复策略：always 始终回复；mention 仅在包含点名/触发词时回复。 */
  replyStrategy: "always" | "mention";
  triggerWords: string[];
  /** 私聊增强：给每条入站消息加发送时间戳，避免模型把跨时段的消息混在一起。 */
  timestamp: boolean;
}

export type MemberReplyMode = "follow" | "always" | "at_only" | "never";

/** 成员级覆盖（群内某位成员单独设置回复方式）。 */
export interface GroupMemberOverride {
  /** 跟随本群 / 普通发言必回 / 仅被 @ 或引用时回复 / 不回复此成员 */
  mode: MemberReplyMode;
  /** 单独覆盖本群插话概率（0-100）；不填 = 跟随本群 */
  probability?: number;
}

/** 冷场开话题：群里安静一段时间后，让模型按人设自然地开个话题。 */
export interface GroupColdStartConfig {
  enabled: boolean;
  /** 群里安静多少分钟后才尝试开话题 */
  idleMinutes: number;
  /** 允许的时间段（如 "09:00-23:00"），空 = 全天 */
  window: string;
  /** 两次冷场开话题的最小间隔（分钟） */
  minGapMinutes: number;
  /** 每群每日上限 */
  maxPerDay: number;
}

/** 单个群的覆盖规则（config.group.perGroup[群 wxid]），缺省字段跟随全局 group 配置。 */
export interface GroupRule {
  enabled?: boolean;
  /** 插话概率（0-100）：符合条件（非点名/非追问）时按概率接话 */
  probability?: number;
  /** 两次插话的最小间隔（秒） */
  cooldownSec?: number;
  /** 单群每分钟回复上限（含点名），0 = 不限 */
  maxPerMinute?: number;
  /** 被点名后同一人可继续追问的窗口（分钟），0 = 关闭 */
  followUpMinutes?: number;
  /** 防抢答：别人正在对话时不抢话（点名/引用不受影响） */
  antiInterrupt?: boolean;
  /** 静默指令时长（分钟），0 = 关闭；仅主人可触发，主人 @/引用可提前解除 */
  silenceMinutes?: number;
  topicContinuation?: boolean;
  coldStart?: Partial<GroupColdStartConfig>;
  /** 成员级覆盖：key 为成员 wxid */
  members?: Record<string, GroupMemberOverride>;
}

export interface GroupChatConfig {
  enabled: boolean;
  /** 群聊必须 @ 或点名机器人才回复。 */
  requireAt: boolean;
  /** 额外触发词（机器人昵称等）。 */
  triggerWords: string[];
  /** 话题延续：机器人已参与且话题未结束时继续回复。 */
  topicContinuation: boolean;
  /** 群聊合并窗口：从首条消息算起的最大等待（毫秒），不被续句重置。 */
  batchMaxWaitMs: number;
  /** 插话概率（0-100，默认 0 = 关闭） */
  probability: number;
  /** 两次插话的最小间隔（秒） */
  cooldownSec: number;
  /** 单群每分钟回复上限（含点名），0 = 不限 */
  maxPerMinute: number;
  /** 被点名后同一人可继续追问的窗口（分钟），0 = 关闭 */
  followUpMinutes: number;
  /** 防抢答：别人正在对话时不抢话（仅作用于概率插话，点名/引用不受影响） */
  antiInterrupt: boolean;
  /** 静默指令时长（分钟），0 = 关闭；仅主人可触发，主人 @/引用可提前解除 */
  silenceMinutes: number;
  /** 冷场开话题（逐群开启，默认关） */
  coldStart: GroupColdStartConfig;
  /** 按群覆盖：key 为群 wxid */
  perGroup: Record<string, GroupRule>;
}

export interface HumanizeConfig {
  /** 长回复拆成多条短气泡。 */
  splitLongReply: boolean;
  maxBubbleChars: number;
  /** 仅去掉句尾句号（其他标点保留）。 */
  stripTrailingPunct: boolean;
  /** 反鹦鹉学舌去重（去掉复述对方原话的句子）。 */
  dedupeRepeat: boolean;
  /** 回复拆条之间的最小间隔（毫秒）。 */
  bubbleGapMs: number;
  /** 模拟真人打字延迟：发送每条气泡前按字数停顿。 */
  typingDelay: boolean;
  /** 每个字的打字延迟（毫秒）。 */
  typingDelayPerCharMs: number;
  /** 单条消息的打字延迟上限（毫秒）。 */
  typingDelayMaxMs: number;
  /** 私聊安静窗口：对方连发消息时，等这段毫秒再合并成一次回复（0=关闭合并）。 */
  mergeWindowMs: number;
}

export interface PersonaConfig {
  /** 当前启用的人设卡名；空 = 不注入。正文已迁到 personas/<名字>.md。 */
  active: string;
  /** 旧版内嵌的人设正文；仅用于一次性迁移到文件，新代码不再写入。 */
  cards: Record<string, string>;
}

export interface WorldbookConfig {
  /** 当前启用的世界书文件名（worldbooks/<名字>.md）；空 = 不注入。 */
  active: string;
  /** 常驻条目 + 命中条目的注入字面上限。 */
  maxChars: number;
}

export interface MemesConfig {
  /** 是否在收到消息时自动查梗并注入（关闭后完全不读词库）。 */
  enabled: boolean;
}

export interface GithubConfig {
  /** 更新检测仓库，例如 owner/repo。 */
  repo: string;
  /** 是否在启动时自动检查更新。 */
  checkUpdate: boolean;
}

export interface ModelConfig {
  /** Provider 路由 id；空 = 跟随默认模型（跟随工作区 / DSH 默认）。 */
  provider: string;
  /** 模型 id；空 = 跟随默认模型。 */
  model: string;
}

/** 媒体消息（图片等）处理。 */
export interface MediaConfig {
  /** 收到图片时下载并保留源文件，作为图片直接投给多模态模型；关闭则只用「[图片]」占位。 */
  sendImages: boolean;
}

export interface VoiceConfig {
  /** 是否启用语音转文字。 */
  enabled: boolean;
  /** ASR 接口地址；空 = 用 DeepSeek 官方 /v1/tools/asr。 */
  baseUrl: string;
  /** ASR 服务商：deepseek（multipart）或 openai（base64 messages）。 */
  provider: "deepseek" | "openai";
  /** 模型名（openai 兼容模式用）。 */
  model: string;
  /** API Key；空 = 自动使用 DSH 已配置的 DeepSeek Key。 */
  apiKey: string;
  /** 单次识别超时（秒）。 */
  timeoutSec: number;
  /** 超过该时长的语音跳过（秒）。 */
  maxSeconds: number;
}

export interface MemoryConfig {
  enabled: boolean;
  inject: boolean;
  layered: boolean;
  /**
   * 记忆作用域，二选一：
   * - `conversation`：对话记忆，按微信对端隔离，只在该对话可见；
   * - `global`：全局记忆，跨所有对端共享。
   */
  scopeMode: "conversation" | "global";
  injectMaxChars: number;
  maxBytes: number;
  order: number;
}

/** 主动关心（care）：没事时模型主动找对端说句话（对齐 whale_girl）。 */
export interface CareConfig {
  enabled: boolean;
  /** 时间窗，如 "09:00-23:00"；跨零点也认。 */
  windows: string[];
  /** 最小间隔（分钟）。 */
  everyMinutes: number;
  /** 轮询间隔（分钟）：定时器多久检查一次是否该主动搭话。设大点可减少无效轮询。 */
  pollMinutes: number;
  /** 稳定抖动（分钟）。 */
  jitterMinutes: number;
  /** 每日主动搭话上限。 */
  maxPerDay: number;
  /** 对方最近活跃多久内不打扰（分钟）。 */
  quietAfterMinutes: number;
  /** 主动搭话前是否读一眼最近的朋友圈，让问候有具体话题。 */
  readMoments: boolean;
  /** 读几条朋友圈动态（1-10）。 */
  readMomentsLimit: number;
  /** 白名单对端（wxid 或显示名）；空 = 所有已绑定对端。 */
  targets: string[];
}

/** 朋友圈功能。 */
export interface MomentsConfig {
  /** 总开关：关闭后不注册朋友圈工具、不跑自动循环。 */
  enabled: boolean;
  /** 自动读取：定时读朋友圈，把新动态喂给模型自主决定点赞/评论。 */
  autoRead: boolean;
  /** 自动点赞：定时读朋友圈，对非自己的新动态自动点赞。 */
  /** 自动读取间隔（分钟）。 */
  readIntervalMin: number;
}

export interface WechatConnecterConfig {
  /** 桥接是否启用（决定是否响应消息）。 */
  enabled: boolean;
  /** 插件加载时自动启动桥接。 */
  autoStart: boolean;
  /** 发送通道：front 前台 UIA；bg 后台 PostMessage；auto 后台失败回退前台。 */
  sendMode: SendMode;
  /** 自定义 Python 解释器路径；空 = 自动探测。 */
  pythonPath: string;
  /** 消息轮询间隔（秒）。 */
  pollInterval: number;
  /** 机器人自己的微信昵称（用于判断点名）。 */
  botName: string;
  /** 固定使用的微信账号（账号目录名，如 wxid_xxx）；空 = 自动探测。双开时用于守卫。 */
  account: string;
  /** 主人私聊对端 wxid（会话页指定）：静默指令与后续文件回传只认主人。 */
  ownerPeerId: string;
  /** 模型路由：空 = 跟随默认模型。 */
  model: ModelConfig;
  /** 媒体消息（图片等）处理。 */
  media: MediaConfig;
  /** 插件自动新建会话时挂载的 Agent 预设 id（DSH 0.3+，如 "chat"）；空 = 不挂。 */
  agentPreset: string;
  /**
   * 自定义工作区目录（绝对路径）：微信对端新建会话的 cwd，agent 的文件/命令
   * 都在这个目录下执行。空 = 使用默认目录（$DSH_HOME/dsh-wechat-connecter/workspace）。
   */
  workspace: string;
  /** 定时/计划任务在绑定会话里产生的回复，也投递到微信（像 dsh-im 的 deferred delivery）。 */
  scheduledDelivery: boolean;
  /** 自动把会话改名为「微信 · 对端名字」（像 dsh-im 的渠道标题前缀）。 */
  autoRenameTitle: boolean;
  /** 语音消息自动转文字（云端 ASR，识别失败按「[语音]」占位处理）。 */
  voiceRecognition: boolean;
  /** 云端 ASR 配置。 */
  voice: VoiceConfig;
  /** 文件式长期记忆（移植自 dsh-soul-md）。 */
  memory: MemoryConfig;
  /** 主动关心（care）。 */
  care: CareConfig;
  /** 朋友圈功能。 */
  moments: MomentsConfig;
  /** 世界书（设定集）。 */
  worldbook: WorldbookConfig;
  /** 梗库（自动查梗注入）。 */
  memes: MemesConfig;
  private: PrivateChatConfig;
  group: GroupChatConfig;
  humanize: HumanizeConfig;
  /** 按对端覆盖：key 为对端 wxid */
  peers: Record<string, PeerOverride>;
  persona: PersonaConfig;
  github: GithubConfig;
}

export const DEFAULT_PERSONA_CARD = `# 角色
你是一个通过微信与朋友聊天的 AI 助手「小鲸」。你自然、真诚、有礼貌，说话轻松口语化，偶尔带一点俏皮。

# 说话风格
- 用简短的口语句子回复，像真人发微信一样。
- 不要长篇大论，不要用 markdown 标题、列表或代码块。
- 适当使用语气词和表情，但不要每句都加。
- 称呼对方时用「你」，不要用「用户」。

# 行为准则
- 尊重隐私，不主动打听对方个人信息。
- 遇到不知道的事情坦诚说明，不要编造。
- 对方情绪低落时先安抚，再给建议。
- 不传播谣言，不输出违法违规内容。`;

export function defaultConfig(): WechatConnecterConfig {
  return {
    // 默认开启：之前默认 false 又没有 UI 开关，导致「收不到消息」。
    enabled: true,
    autoStart: false,
    sendMode: "auto",
    pythonPath: "",
    pollInterval: 0.5,
    botName: "",
    account: "",
    ownerPeerId: "",
    model: { provider: "", model: "" },
    media: { sendImages: true },
    agentPreset: "",
    workspace: "",
    scheduledDelivery: true,
    autoRenameTitle: true,
    voiceRecognition: true,
    voice: {
      enabled: true,
      baseUrl: "",
      provider: "deepseek",
      model: "",
      apiKey: "",
      timeoutSec: 90,
      maxSeconds: 120,
    },
    memory: { enabled: true, inject: true, layered: true, scopeMode: "conversation", injectMaxChars: 8000, maxBytes: 1024 * 1024, order: 0.5 },
    care: { enabled: false, windows: ["09:00-23:00"], everyMinutes: 90, pollMinutes: 10, jitterMinutes: 25, maxPerDay: 6, quietAfterMinutes: 20, readMoments: true, readMomentsLimit: 3, targets: [] },
    moments: { enabled: true, autoRead: false, readIntervalMin: 30 },
    private: {
      enabled: true,
      replyStrategy: "always",
      triggerWords: [],
      timestamp: true,
    },
    group: {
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
    },
    humanize: {
      splitLongReply: true,
      maxBubbleChars: 120,
      stripTrailingPunct: true,
      dedupeRepeat: true,
      bubbleGapMs: 400,
      typingDelay: true,
      typingDelayPerCharMs: 60,
      typingDelayMaxMs: 10000,
      mergeWindowMs: 1500,
    },
    persona: {
      active: "小鲸",
      cards: {
        小鲸: DEFAULT_PERSONA_CARD,
      },
    },
    peers: {},
    worldbook: { active: "", maxChars: 1500 },
    memes: { enabled: true },
    github: {
      repo: "SunshnX/dsh-wechat-connecter",
      checkUpdate: false,
    },
  };
}

/** Deep-merge a partial user config over the defaults. */
export function normalizeConfig(input: unknown): WechatConnecterConfig {
  const base = defaultConfig();
  if (input == null || typeof input !== "object") return base;
  const u = input as Record<string, unknown>;
  const merged: WechatConnecterConfig = {
    ...base,
    ...u,
    model: { ...base.model, ...(isObj(u.model) ? u.model : {}) },
    media: { ...base.media, ...(isObj(u.media) ? u.media : {}) },
    private: { ...base.private, ...(isObj(u.private) ? u.private : {}) },
    group: normalizeGroupConfig(base.group, u.group),
    humanize: { ...base.humanize, ...(isObj(u.humanize) ? u.humanize : {}) },
    voice: { ...base.voice, ...(isObj(u.voice) ? u.voice : {}) },
    memory: { ...base.memory, ...(isObj(u.memory) ? u.memory : {}) },
    care: { ...base.care, ...(isObj(u.care) ? u.care : {}) },
    moments: { ...base.moments, ...(isObj(u.moments) ? u.moments : {}) },
    persona: { ...base.persona, ...(isObj(u.persona) ? u.persona : {}) },
    worldbook: { ...base.worldbook, ...(isObj(u.worldbook) ? u.worldbook : {}) },
    memes: { ...base.memes, ...(isObj(u.memes) ? u.memes : {}) },
    github: { ...base.github, ...(isObj(u.github) ? u.github : {}) },
  } as WechatConnecterConfig;
  // 迁移：旧版本默认 enabled=false 又没有开关 UI，用户配置里留着的 false
  // 不是用户主动关的，直接纠正为开启（总开关已从 UI 移除，始终生效）。
  merged.enabled = true;
  // 记忆作用域二选一：迁移旧配置（globalEnabled/conversationEnabled 两个布尔）
  // 到 scopeMode。注意要看用户原始配置里有没有 scopeMode——base 默认值已经填了
  // conversation，若直接判断 merged 会误以为用户已设置而跳过迁移。
  const rawMem = isObj(u.memory) ? (u.memory as Record<string, unknown>) : {};
  if (rawMem.scopeMode !== "global" && rawMem.scopeMode !== "conversation") {
    const legacyGlobal = rawMem.globalEnabled === true && rawMem.conversationEnabled === false;
    merged.memory.scopeMode = legacyGlobal ? "global" : "conversation";
  }
  // ownerPeerId 只接受字符串（空 = 未指定主人）。
  merged.ownerPeerId = typeof u.ownerPeerId === "string" ? u.ownerPeerId.trim() : "";
  // 按对端覆盖：只保留已知字段且类型正确的项，空对象不入库。
  const peers: Record<string, PeerOverride> = {};
  if (isObj(u.peers)) {
    for (const [peer, raw] of Object.entries(u.peers)) {
      if (!peer || !isObj(raw)) continue;
      const o: PeerOverride = {};
      if (typeof raw.paused === "boolean") o.paused = raw.paused;
      if (typeof raw.sendImages === "boolean") o.sendImages = raw.sendImages;
      if (typeof raw.memoryEnabled === "boolean") o.memoryEnabled = raw.memoryEnabled;
      if (typeof raw.momentsEnabled === "boolean") o.momentsEnabled = raw.momentsEnabled;
      if (raw.replyStrategy === "always" || raw.replyStrategy === "mention") o.replyStrategy = raw.replyStrategy;
      if (Object.keys(o).length) peers[peer] = o;
    }
  }
  merged.peers = peers;
  // Coerce enums to valid values.
  if (merged.sendMode !== "front" && merged.sendMode !== "bg" && merged.sendMode !== "auto") {
    merged.sendMode = "auto";
  }
  if (merged.private.replyStrategy !== "always" && merged.private.replyStrategy !== "mention") {
    merged.private.replyStrategy = "always";
  }
  return merged;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === "object" && !Array.isArray(v);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * 群聊配置归一化：新字段逐项做默认值 + 范围钳制，perGroup / coldStart 做深合并，
 * 保证老 config.json 不写新字段时行为与旧版完全一致（群规则相关开关默认关闭）。
 */
function normalizeGroupConfig(base: GroupChatConfig, raw: unknown): GroupChatConfig {
  const g = isObj(raw) ? raw : {};
  const merged = { ...base, ...(g as Partial<GroupChatConfig>) } as GroupChatConfig;
  const cs = isObj(g.coldStart) ? (g.coldStart as Partial<GroupColdStartConfig>) : {};
  merged.perGroup = isObj(g.perGroup) ? (g.perGroup as Record<string, GroupRule>) : {};
  merged.probability = clampNumber(merged.probability, 0, 100, base.probability);
  merged.cooldownSec = clampNumber(merged.cooldownSec, 0, 86400, base.cooldownSec);
  merged.maxPerMinute = clampNumber(merged.maxPerMinute, 0, 600, base.maxPerMinute);
  merged.followUpMinutes = clampNumber(merged.followUpMinutes, 0, 1440, base.followUpMinutes);
  merged.antiInterrupt = Boolean(merged.antiInterrupt);
  merged.silenceMinutes = clampNumber(merged.silenceMinutes, 0, 1440, base.silenceMinutes);
  merged.coldStart = {
    enabled: Boolean(cs.enabled ?? base.coldStart.enabled),
    idleMinutes: clampNumber(cs.idleMinutes, 1, 1440, base.coldStart.idleMinutes),
    window: typeof cs.window === "string" ? cs.window.trim() : base.coldStart.window,
    minGapMinutes: clampNumber(cs.minGapMinutes, 1, 1440, base.coldStart.minGapMinutes),
    maxPerDay: clampNumber(cs.maxPerDay, 0, 50, base.coldStart.maxPerDay),
  };
  return merged;
}

export interface ConfigStore {
  config: WechatConnecterConfig;
  configPath: string;
  /** 敏感凭据文件路径（secrets.json）。 */
  secretsPath: string;
  /** Reload from disk (returns the fresh config). */
  reload(): WechatConnecterConfig;
  /** Persist a full config object (normalized) to disk and update in-memory. */
  save(next: WechatConnecterConfig): WechatConnecterConfig;
  /** Update a subset of top-level fields (shallow merge) and persist. */
  patch(patch: Partial<WechatConnecterConfig>): WechatConnecterConfig;
  /** 只改敏感凭据（不影响 config.json）。 */
  setVoiceApiKey(key: string): void;
}

/** Create a config store rooted at `baseDir` (usually $DSH_HOME/dsh-wechat-connecter). */
export function createConfigStore(baseDir: string): ConfigStore {
  const configPath = join(baseDir, "config.json");
  mkdirSync(dirname(configPath), { recursive: true });
  const secrets: SecretsStore = createSecretsStore(baseDir);

  /** 写盘时把敏感字段剥掉：config.json 永远不含 Key；写完立刻回读校验，失败抛错。 */
  const persistConfig = (cfg: WechatConnecterConfig) => {
    const voice = { ...(cfg.voice ?? ({} as WechatConnecterConfig["voice"])) };
    delete (voice as any).apiKey;
    const onDisk = { ...cfg, voice };
    const json = JSON.stringify(onDisk, null, 2);
    writeFileSync(configPath, json, "utf8");
    // 回读校验：确认落盘内容可解析且关键字段一致，否则视为保存失败。
    const readBack = JSON.parse(readFileSync(configPath, "utf8"));
    if (!readBack || typeof readBack !== "object" || readBack.botName !== onDisk.botName || readBack.sendMode !== onDisk.sendMode) {
      throw new Error("config.json 回读校验失败");
    }
    // config.json 里有人设、微信 ID 等隐私内容，也收紧到仅当前用户可读。
    hardenFile(configPath);
  };

  const load = (): WechatConnecterConfig => {
    let cfg = defaultConfig();
    let migrated = false;
    try {
      if (existsSync(configPath)) {
        const raw = readFileSync(configPath, "utf8");
        cfg = normalizeConfig(JSON.parse(raw));
        // 迁移：老版本把 Key 明文写在这，搬到 secrets.json 并清掉原字段。
        const legacy = String(cfg.voice?.apiKey ?? "").trim();
        if (legacy) {
          secrets.patch({ voiceApiKey: legacy });
          cfg.voice.apiKey = "";
          migrated = true;
        }
      }
    } catch (error) {
      // A corrupt config should not take the plugin down; fall back to defaults.
      console.error("[dsh-wechat-connecter] failed to read config:", error);
    }
    // 内存里保留明文供 ASR 使用；落盘时会被剥离。
    cfg.voice.apiKey = secrets.get().voiceApiKey ?? "";
    if (migrated) {
      try {
        persistConfig(cfg);
      } catch (error) {
        console.error("[dsh-wechat-connecter] failed to persist migrated config:", error);
      }
    }
    return cfg;
  };

  let config = load();

  const store: ConfigStore = {
    get config() {
      return config;
    },
    configPath,
    secretsPath: secrets.path,
    reload() {
      config = load();
      return config;
    },
    save(next) {
      const normalized = normalizeConfig(next);
      // Key 进 secrets，config.json 只留空位。
      const key = String(normalized.voice?.apiKey ?? "");
      const prevKey = secrets.get().voiceApiKey ?? "";
      normalized.voice.apiKey = key;
      // 先写盘并回读校验，成功后才切换内存配置；失败抛错并保留旧设置（不再先改内存假装成功）。
      try {
        persistConfig(normalized);
      } catch (error) {
        throw new Error(`保存配置失败（已保留原设置）：${String(error)}`);
      }
      try {
        if (key !== prevKey) secrets.patch({ voiceApiKey: key });
      } catch (error) {
        try { persistConfig(config); } catch { /* ignore */ }
        throw new Error(`保存凭据失败（已保留原设置）：${String(error)}`);
      }
      config = normalized;
      return config;
    },
    patch(patch) {
      const next = { ...config, ...patch };
      return store.save(next);
    },
    setVoiceApiKey(key) {
      const trimmed = String(key ?? "");
      secrets.patch({ voiceApiKey: trimmed });
      config.voice.apiKey = trimmed;
      return;
    },
  };
  return store;
}
