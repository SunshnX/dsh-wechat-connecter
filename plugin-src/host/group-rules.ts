// 群聊规则：按群/按成员覆盖、概率插话、冷却限流、追问窗口、防抢答、静默、
// 冷场开话题。全部为纯函数（时间 / 随机源 / 状态都由调用方传入），方便单测。
//
// 兼容性：未配置任何新字段时（probability=0、followUpMinutes=0、members 为空、
// topicContinuation=false、coldStart.enabled=false）判定结果与旧版 shouldReply 完全一致。

import type {
  GroupColdStartConfig,
  GroupMemberOverride,
  GroupRule,
  WechatConnecterConfig,
} from "./config";

export type { GroupColdStartConfig, GroupMemberOverride } from "./config";

/** 合并后的生效群规则（全局 group 默认 → perGroup[peerId] 覆盖）。 */
export interface EffectiveGroupRule {
  enabled: boolean;
  requireAt: boolean;
  triggerWords: string[];
  probability: number;
  cooldownSec: number;
  maxPerMinute: number;
  followUpMinutes: number;
  antiInterrupt: boolean;
  silenceMinutes: number;
  topicContinuation: boolean;
  coldStart: GroupColdStartConfig;
  members: Record<string, GroupMemberOverride>;
}

/** 取某群的生效规则（全局 → 按群覆盖）。 */
export function effectiveGroupRule(config: WechatConnecterConfig, peerId: string): EffectiveGroupRule {
  const g = config.group;
  const raw = g.perGroup && typeof g.perGroup === "object" ? g.perGroup[peerId] : undefined;
  const o: GroupRule = raw && typeof raw === "object" ? raw : {};
  const num = (v: unknown, fallback: number): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    enabled: o.enabled !== undefined ? Boolean(o.enabled) : Boolean(g.enabled),
    requireAt: Boolean(g.requireAt),
    triggerWords: Array.isArray(g.triggerWords) ? g.triggerWords : [],
    probability: num(o.probability, num(g.probability, 0)),
    cooldownSec: num(o.cooldownSec, num(g.cooldownSec, 0)),
    maxPerMinute: num(o.maxPerMinute, num(g.maxPerMinute, 0)),
    followUpMinutes: num(o.followUpMinutes, num(g.followUpMinutes, 0)),
    antiInterrupt: o.antiInterrupt !== undefined ? Boolean(o.antiInterrupt) : Boolean(g.antiInterrupt),
    silenceMinutes: num(o.silenceMinutes, num(g.silenceMinutes, 0)),
    topicContinuation: o.topicContinuation !== undefined ? Boolean(o.topicContinuation) : Boolean(g.topicContinuation),
    coldStart: { ...g.coldStart, ...(o.coldStart && typeof o.coldStart === "object" ? o.coldStart : {}) },
    members: o.members && typeof o.members === "object" ? o.members : {},
  };
}

/** 每个群的运行时状态（持久化到 dataDir/group-state.json）。 */
export interface GroupReplyState {
  /** 上次机器人回复该群的时间（毫秒） */
  lastReplyAt: number;
  /** 最近 60 秒内机器人回复的时间戳（用于每分钟限流） */
  recentReplyTs: number[];
  /** 机器人上一次回复的群成员 wxid（追问窗口用） */
  lastBotRepliedTo: string;
  lastBotReplyAt: number;
  /** 静默到期时间（毫秒，0 = 未静默） */
  silencedUntil: number;
  coldStartLastAt: number;
  /** 冷场开话题计数所属日期（YYYY-MM-DD）与次数 */
  coldStartDay: string;
  coldStartCount: number;
  /** 最近一次群消息时间（冷场判定的安静时长） */
  lastInboundAt: number;
}

export function emptyGroupState(): GroupReplyState {
  return {
    lastReplyAt: 0,
    recentReplyTs: [],
    lastBotRepliedTo: "",
    lastBotReplyAt: 0,
    silencedUntil: 0,
    coldStartLastAt: 0,
    coldStartDay: "",
    coldStartCount: 0,
    lastInboundAt: 0,
  };
}

/** 规整从磁盘读回的状态（字段缺失 / 类型不对时回退默认值）。 */
export function normalizeGroupState(input: unknown): GroupReplyState {
  const base = emptyGroupState();
  if (!input || typeof input !== "object") return base;
  const u = input as Record<string, unknown>;
  const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const recent = Array.isArray(u.recentReplyTs) ? u.recentReplyTs.map(Number).filter(Number.isFinite) : [];
  return {
    lastReplyAt: num(u.lastReplyAt),
    recentReplyTs: recent,
    lastBotRepliedTo: typeof u.lastBotRepliedTo === "string" ? u.lastBotRepliedTo : "",
    lastBotReplyAt: num(u.lastBotReplyAt),
    silencedUntil: num(u.silencedUntil),
    coldStartLastAt: num(u.coldStartLastAt),
    coldStartDay: typeof u.coldStartDay === "string" ? u.coldStartDay : "",
    coldStartCount: num(u.coldStartCount),
    lastInboundAt: num(u.lastInboundAt),
  };
}

export interface GroupReplyMeta {
  peerId: string;
  senderId: string;
  content: string;
  isAt: boolean;
  botName: string;
  /** 引用的是机器人的消息 */
  isQuoteBot?: boolean;
  /** 发送者是否是主人（wxid === config.ownerPeerId） */
  isOwner?: boolean;
  /** 消息唯一标识（localId 或 createTime 兜底），用于概率的确定性掷骰 */
  messageId: string;
  now: number;
  /** 最近 2 分钟内有其他成员在说话（防抢答用） */
  othersTalking?: boolean;
  /** 机器人最近 10 分钟在群里发过言（话题延续，沿用旧语义） */
  botParticipatedRecently?: boolean;
}

export interface GroupReplyDecision {
  reply: boolean;
  reason: string;
}

/** 是否在叫机器人（@ / 昵称 / 触发词 / 引用机器人消息）。 */
export function isNamedAtBot(input: {
  isAt?: boolean;
  content?: string;
  botName?: string;
  isQuoteBot?: boolean;
  triggerWords?: string[];
}): boolean {
  if (input.isAt) return true;
  if (input.isQuoteBot) return true;
  const content = String(input.content ?? "");
  const botName = String(input.botName ?? "").trim();
  if (botName && content.includes(botName)) return true;
  return (input.triggerWords ?? []).some((word) => word && content.includes(word));
}

/**
 * 稳定掷骰：对「群 id + 消息 id」做 FNV-1a 哈希取模 100。
 * 同一条消息永远得到同一个结果（便于测试与重放），范围 0..99。
 */
export function stableRoll(peerId: string, messageId: string): number {
  const input = `${peerId}\n${messageId}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % 100;
}

/** 静默指令：「闭嘴 / 闭麦 / 安静点 / 别说了 / 住口」等（去掉开头 @ 与昵称后整句匹配）。 */
const SILENCE_RE = /^(?:闭嘴|闭麦|安静(?:点|一点儿?|一下|会?儿?)?|别说了|别吵了?|住口|消停(?:点|一会儿?)?)(?:吧|啦|了|啊)?[\s!！。.~～…]*$/;

export function isSilenceCommand(content: string, botName?: string): boolean {
  let text = String(content ?? "").trim();
  // 去掉开头的 @xxx（微信 @ 后常跟空格或 U+2005）。
  text = text.replace(/^(?:@[^\s@\u2005]+[\s\u2005]*)+/u, "");
  const name = String(botName ?? "").trim();
  if (name) text = text.replaceAll(name, "").trim();
  return SILENCE_RE.test(text);
}

function clampProbability(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

/** 单群每分钟限流检查；未触发返回 null。 */
function rateLimitDecision(rule: EffectiveGroupRule, state: GroupReplyState, now: number): GroupReplyDecision | null {
  const limit = Math.max(0, Math.round(Number(rule.maxPerMinute) || 0));
  if (limit <= 0) return null;
  const recent = (state.recentReplyTs ?? []).filter((t) => Number.isFinite(t) && t > now - 60_000);
  if (recent.length >= limit) return { reply: false, reason: "rate-limited" };
  return null;
}

/**
 * 群聊是否回复的核心判定（纯函数）。
 *
 * 优先级：群开关 → 静默（仅主人 @/引用可越过）→ 成员 never / at_only / always →
 * 单群每分钟限流 → 点名（@/昵称/触发词/引用）→ 追问窗口 → 话题延续 →
 * 概率插话（冷却 → 防抢答 → 确定性掷骰）。
 */
export function evaluateGroupReply(
  rule: EffectiveGroupRule,
  meta: GroupReplyMeta,
  state: GroupReplyState,
): GroupReplyDecision {
  if (!rule.enabled) return { reply: false, reason: "group-disabled" };
  const now = meta.now;
  const named = isNamedAtBot({
    isAt: meta.isAt,
    content: meta.content,
    botName: meta.botName,
    isQuoteBot: meta.isQuoteBot,
    triggerWords: rule.triggerWords,
  });

  // 静默期间：只有主人 @ 或引用机器人才能继续（由调用方负责清除静默状态）。
  if (state.silencedUntil > now && !(meta.isOwner && named)) {
    return { reply: false, reason: "silenced" };
  }

  const member = meta.senderId ? rule.members?.[meta.senderId] : undefined;
  if (member) {
    if (member.mode === "never") return { reply: false, reason: "member-never" };
    if (member.mode === "at_only" && !named) return { reply: false, reason: "member-at-only" };
    if (member.mode === "always") {
      const limited = rateLimitDecision(rule, state, now);
      return limited ?? { reply: true, reason: "member-always" };
    }
  }

  if (named) {
    const limited = rateLimitDecision(rule, state, now);
    return limited ?? { reply: true, reason: meta.isQuoteBot ? "quote" : "named" };
  }

  // 追问窗口：同一成员刚被回复过，在窗口内继续说话也算点名。
  if (
    rule.followUpMinutes > 0 &&
    meta.senderId &&
    state.lastBotRepliedTo === meta.senderId &&
    state.lastBotReplyAt > 0 &&
    now - state.lastBotReplyAt <= rule.followUpMinutes * 60_000
  ) {
    const limited = rateLimitDecision(rule, state, now);
    return limited ?? { reply: true, reason: "follow-up" };
  }

  // 话题延续（旧行为）：机器人刚参与过且开启 topicContinuation。
  if (
    rule.topicContinuation &&
    (meta.botParticipatedRecently || (state.lastReplyAt > 0 && now - state.lastReplyAt <= 10 * 60_000))
  ) {
    const limited = rateLimitDecision(rule, state, now);
    return limited ?? { reply: true, reason: "topic-continuation" };
  }

  // 概率插话：成员单独概率优先于本群 / 全局概率。
  const prob = clampProbability(member?.probability !== undefined ? member.probability : rule.probability);
  if (prob <= 0) return { reply: false, reason: "no-trigger" };
  if (rule.cooldownSec > 0 && state.lastReplyAt > 0 && now - state.lastReplyAt < rule.cooldownSec * 1000) {
    return { reply: false, reason: "cooldown" };
  }
  if (rule.antiInterrupt && meta.othersTalking) {
    return { reply: false, reason: "anti-interrupt" };
  }
  if (stableRoll(meta.peerId, meta.messageId) >= prob) {
    return { reply: false, reason: "probability-miss" };
  }
  const limited = rateLimitDecision(rule, state, now);
  return limited ?? { reply: true, reason: "probability" };
}

// -- 冷场开话题 -------------------------------------------------------------

function parseClock(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function inWindow(minutesOfDay: number, windowText: string): boolean {
  const parts = String(windowText ?? "").split("-");
  if (parts.length !== 2) return true; // 空 / 非法 = 全天
  const start = parseClock(parts[0]);
  const end = parseClock(parts[1]);
  if (start === null || end === null) return true;
  if (start <= end) return minutesOfDay >= start && minutesOfDay <= end;
  return minutesOfDay >= start || minutesOfDay <= end; // 跨零点
}

export interface ColdStartDueInput {
  enabled: boolean;
  idleMinutes: number;
  /** 时间窗（如 "09:00-23:00"），空 = 全天 */
  window: string;
  minGapMinutes: number;
  maxPerDay: number;
  /** 本次桥接/插件运行后是否收到过该群的消息（避免一启动就开话题） */
  seenInbound: boolean;
  lastInboundAt: number;
  lastColdStartAt: number;
  /** 今天（本地日期）已开过几次 */
  countToday: number;
  now: number;
}

export interface ColdStartDecision {
  due: boolean;
  reason: string;
}

/** 冷场开话题到期判定（纯函数）。 */
export function coldStartDue(input: ColdStartDueInput): ColdStartDecision {
  if (!input.enabled) return { due: false, reason: "disabled" };
  if (!input.seenInbound) return { due: false, reason: "not-seen-inbound" };
  const now = Number(input.now) || 0;
  const date = new Date(now);
  const minutesOfDay = date.getHours() * 60 + date.getMinutes();
  if (String(input.window ?? "").trim() && !inWindow(minutesOfDay, String(input.window).trim())) {
    return { due: false, reason: "out-of-window" };
  }
  const maxPerDay = Math.max(0, Math.round(Number(input.maxPerDay) || 0));
  if (maxPerDay > 0 && (Number(input.countToday) || 0) >= maxPerDay) {
    return { due: false, reason: "daily-limit" };
  }
  const minGapMs = Math.max(0, Number(input.minGapMinutes) || 0) * 60_000;
  if (input.lastColdStartAt > 0 && minGapMs > 0 && now - input.lastColdStartAt < minGapMs) {
    return { due: false, reason: "min-gap" };
  }
  const idleMs = Math.max(1, Number(input.idleMinutes) || 60) * 60_000;
  if (!input.lastInboundAt || now - input.lastInboundAt < idleMs) {
    return { due: false, reason: "not-idle" };
  }
  return { due: true, reason: "due" };
}

/** 本地日期字符串 YYYY-MM-DD（冷场计数按本地自然日重置）。 */
export function localDayKey(now: number): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
