// 主动关心（care）：对齐 whale_girl 的 services/care.js。
//
// 时机由规则判定（时间窗 + 频率 + 每日上限 + 对方活跃静默），内容由模型自主决定。
// 判定逻辑是纯函数，方便测试；定时器只负责轮询并触发。

import type { CareConfig } from "./config";

/** 解析 "09:00" -> 分钟数；解析失败返回 null。 */
function parseClock(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((s ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/** 解析 "09:00-23:00"（支持跨零点）-> [start, end]（分钟）。 */
function parseWindow(s: string): [number, number] | null {
  const parts = (s ?? "").split("-");
  if (parts.length !== 2) return null;
  const a = parseClock(parts[0]);
  const b = parseClock(parts[1]);
  if (a === null || b === null) return null;
  return [a, b];
}

function inWindow(minutesOfDay: number, [start, end]: [number, number]): boolean {
  if (start <= end) return minutesOfDay >= start && minutesOfDay <= end;
  // 跨零点：如 22:00-02:00
  return minutesOfDay >= start || minutesOfDay <= end;
}

/** 稳定抖动：同一个 lastSentTs 永远算出同一个偏移，避免轮询反复横跳。 */
function stableJitter(lastSentTs: number, jitterMinutes: number): number {
  if (!jitterMinutes) return 0;
  let x = Math.abs(Math.floor(Number(lastSentTs) || 0)) % 2147483647;
  x = (x ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  const span = jitterMinutes * 2;
  return (x % (span + 1)) - jitterMinutes;
}

export interface CareDecision {
  due: boolean;
  reason: string;
  gapMinutes: number | null;
  waitMinutes: number | null;
  sentToday: number;
  maxPerDay: number;
  now: string;
}

/** 现在该不该主动搭话。 */
export function careDue(
  config: CareConfig,
  opts: { lastSentTs?: number; sentToday?: number; now?: number; tzOffsetMin?: number } = {},
): CareDecision {
  const now = opts.now ?? Date.now();
  const lastSentTs = opts.lastSentTs ?? 0;
  const sentToday = opts.sentToday ?? 0;

  if (!config.enabled) return { due: false, reason: "disabled", gapMinutes: null, waitMinutes: null, sentToday, maxPerDay: config.maxPerDay, now: "" };

  // 当天分钟数（用本地时区）。
  const d = new Date(now);
  const minutesOfDay = d.getHours() * 60 + d.getMinutes();
  const windows = (config.windows?.length ? config.windows : ["09:00-23:00"])
    .map(parseWindow)
    .filter((w): w is [number, number] => w !== null);
  const activeWindows = windows.length ? windows : [parseWindow("09:00-23:00")!];

  const fmt = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (!activeWindows.some((w) => inWindow(minutesOfDay, w))) {
    return { due: false, reason: "out_of_window", gapMinutes: null, waitMinutes: null, sentToday, maxPerDay: config.maxPerDay, now: fmt };
  }

  if (sentToday >= config.maxPerDay) {
    return { due: false, reason: "daily_limit", gapMinutes: null, waitMinutes: null, sentToday, maxPerDay: config.maxPerDay, now: fmt };
  }

  const everyMs = Math.max(1, config.everyMinutes) * 60_000;
  const jitterMs = stableJitter(lastSentTs, Math.max(0, config.jitterMinutes)) * 60_000;
  const interval = Math.max(60_000, everyMs + jitterMs);
  const elapsed = lastSentTs > 0 ? now - lastSentTs : Infinity;
  const waitMinutes = lastSentTs > 0 ? Math.max(0, Math.ceil((interval - elapsed) / 60_000)) : 0;

  if (lastSentTs > 0 && elapsed < interval) {
    return { due: false, reason: "too_soon", gapMinutes: Math.round(elapsed / 60_000), waitMinutes, sentToday, maxPerDay: config.maxPerDay, now: fmt };
  }

  return { due: true, reason: "due", gapMinutes: lastSentTs ? Math.round(elapsed / 60_000) : null, waitMinutes: 0, sentToday, maxPerDay: config.maxPerDay, now: fmt };
}
