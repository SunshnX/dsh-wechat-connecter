// 群聊规则（v0.5.7）回归测试：默认行为兼容、概率插话、冷却/限流、成员覆盖、
// 追问窗口、防抢答、静默与主人唤回、冷场开话题到期判定。

import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

async function loadGroupRules() {
  const res = await build({
    entryPoints: [fileURLToPath(new URL("../plugin-src/host/group-rules.ts", import.meta.url))],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
  });
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

function makeConfig(overrides = {}) {
  const group = {
    enabled: true,
    requireAt: true,
    triggerWords: [],
    topicContinuation: false,
    batchMaxWaitMs: 5000,
    probability: 0,
    cooldownSec: 0,
    maxPerMinute: 0,
    followUpMinutes: 0,
    antiInterrupt: true,
    silenceMinutes: 0,
    coldStart: { enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2 },
    perGroup: {},
    ...overrides,
  };
  return { group };
}

const NOW = 1_800_000_000_000;

function state(overrides = {}) {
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
    ...overrides,
  };
}

function meta(overrides = {}) {
  return {
    peerId: "123@chatroom",
    senderId: "wxid_a",
    content: "随便聊聊",
    isAt: false,
    botName: "小鲸",
    isQuoteBot: false,
    isOwner: false,
    messageId: "m1",
    now: NOW,
    ...overrides,
  };
}

test("默认配置下：只回点名/引用，普通闲聊不回（旧行为兼容）", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(makeConfig(), "123@chatroom");
  const st = state();
  assert.equal(evaluateGroupReply(rule, meta({ content: "今天天气不错" }), st).reply, false);
  assert.equal(evaluateGroupReply(rule, meta({ isAt: true }), st).reason, "named");
  assert.equal(evaluateGroupReply(rule, meta({ content: "小鲸在吗" }), st).reply, true);
  assert.equal(evaluateGroupReply(rule, meta({ isQuoteBot: true }), st).reason, "quote");
});

test("概率插话：确定性掷骰、100% 必回、0% 不回", async () => {
  const { effectiveGroupRule, evaluateGroupReply, stableRoll } = await loadGroupRules();
  const st = state();
  const off = effectiveGroupRule(makeConfig({ probability: 0 }), "123@chatroom");
  assert.equal(evaluateGroupReply(off, meta(), st).reply, false);
  const full = effectiveGroupRule(makeConfig({ probability: 100, antiInterrupt: false }), "123@chatroom");
  const d1 = evaluateGroupReply(full, meta(), st);
  assert.equal(d1.reply, true);
  assert.equal(d1.reason, "probability");
  // 同一条消息重复判定结果相同（确定性）
  assert.equal(evaluateGroupReply(full, meta(), st).reply, true);
  const roll = stableRoll("123@chatroom", "m1");
  assert.ok(roll >= 0 && roll < 100);
  assert.equal(stableRoll("123@chatroom", "m1"), roll);
});

test("概率插话：冷却时间内不再插话", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(makeConfig({ probability: 100, cooldownSec: 60, antiInterrupt: false }), "123@chatroom");
  const d = evaluateGroupReply(rule, meta(), state({ lastReplyAt: NOW - 10_000 }));
  assert.equal(d.reply, false);
  assert.equal(d.reason, "cooldown");
  // 点名不受冷却限制
  assert.equal(evaluateGroupReply(rule, meta({ isAt: true }), state({ lastReplyAt: NOW - 10_000 })).reply, true);
});

test("概率插话：防抢答——别人在说话时不插话，点名不受影响", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(makeConfig({ probability: 100, antiInterrupt: true }), "123@chatroom");
  const d = evaluateGroupReply(rule, meta({ othersTalking: true }), state());
  assert.equal(d.reply, false);
  assert.equal(d.reason, "anti-interrupt");
  assert.equal(evaluateGroupReply(rule, meta({ othersTalking: true, isAt: true }), state()).reply, true);
});

test("每分钟上限：连点名也限流", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(makeConfig({ maxPerMinute: 2 }), "123@chatroom");
  const st = state({ recentReplyTs: [NOW - 5000, NOW - 1000] });
  const d = evaluateGroupReply(rule, meta({ isAt: true }), st);
  assert.equal(d.reply, false);
  assert.equal(d.reason, "rate-limited");
  // 一分钟之前的记录不计入
  assert.equal(evaluateGroupReply(rule, meta({ isAt: true }), state({ recentReplyTs: [NOW - 61_000, NOW - 1000] })).reply, true);
});

test("追问窗口：同一人刚被回复过，窗口内继续说话算追问；换人则不算", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(makeConfig({ followUpMinutes: 6 }), "123@chatroom");
  const st = state({ lastBotRepliedTo: "wxid_a", lastBotReplyAt: NOW - 2 * 60_000, lastReplyAt: NOW - 2 * 60_000 });
  const d = evaluateGroupReply(rule, meta({ senderId: "wxid_a" }), st);
  assert.equal(d.reply, true);
  assert.equal(d.reason, "follow-up");
  assert.equal(evaluateGroupReply(rule, meta({ senderId: "wxid_b" }), st).reply, false);
});

test("成员覆盖：always / at_only / never / 单独概率优先于本群", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(
    makeConfig({
      probability: 0,
      perGroup: {
        "123@chatroom": {
          members: {
            wxid_always: { mode: "always" },
            wxid_at: { mode: "at_only" },
            wxid_never: { mode: "never" },
            wxid_hot: { mode: "follow", probability: 100 },
          },
        },
      },
    }),
    "123@chatroom",
  );
  const st = state();
  assert.equal(evaluateGroupReply(rule, meta({ senderId: "wxid_always" }), st).reason, "member-always");
  assert.equal(evaluateGroupReply(rule, meta({ senderId: "wxid_at" }), st).reason, "member-at-only");
  assert.equal(evaluateGroupReply(rule, meta({ senderId: "wxid_at", isAt: true }), st).reply, true);
  assert.equal(evaluateGroupReply(rule, meta({ senderId: "wxid_never", isAt: true }), st).reason, "member-never");
  // 单独概率 100%，即使本群概率是 0
  const ruleHot = effectiveGroupRule(
    makeConfig({ probability: 0, antiInterrupt: false, perGroup: { "123@chatroom": { members: { wxid_hot: { mode: "follow", probability: 100 } } } } }),
    "123@chatroom",
  );
  assert.equal(evaluateGroupReply(ruleHot, meta({ senderId: "wxid_hot" }), st).reason, "probability");
});

test("按群覆盖：单群概率覆盖全局，且互不影响其他群", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const cfg = makeConfig({
    probability: 0,
    antiInterrupt: false,
    perGroup: { "123@chatroom": { probability: 100 } },
  });
  const hot = effectiveGroupRule(cfg, "123@chatroom");
  const cold = effectiveGroupRule(cfg, "456@chatroom");
  assert.equal(evaluateGroupReply(hot, meta(), state()).reply, true);
  assert.equal(evaluateGroupReply(cold, meta({ peerId: "456@chatroom" }), state()).reply, false);
});

test("静默：静默期内非主人一律不回；主人 @ / 引用可越过", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const rule = effectiveGroupRule(makeConfig(), "123@chatroom");
  const silenced = state({ silencedUntil: NOW + 60_000 });
  assert.equal(evaluateGroupReply(rule, meta({ isAt: true }), silenced).reason, "silenced");
  assert.equal(evaluateGroupReply(rule, meta({ isAt: true, isOwner: true }), silenced).reply, true);
  assert.equal(evaluateGroupReply(rule, meta({ isQuoteBot: true, isOwner: true }), silenced).reply, true);
  // 静默结束后恢复正常
  assert.equal(evaluateGroupReply(rule, meta({ isAt: true }), state({ silencedUntil: NOW - 1 })).reply, true);
});

test("话题延续：开启且机器人最近发过言时回复", async () => {
  const { effectiveGroupRule, evaluateGroupReply } = await loadGroupRules();
  const on = effectiveGroupRule(makeConfig({ topicContinuation: true }), "123@chatroom");
  assert.equal(evaluateGroupReply(on, meta({ botParticipatedRecently: true }), state()).reason, "topic-continuation");
  assert.equal(evaluateGroupReply(on, meta({ botParticipatedRecently: false }), state()).reply, false);
});

test("静默指令识别：@机器人 说「闭嘴/安静点」等才算", async () => {
  const { isSilenceCommand } = await loadGroupRules();
  assert.equal(isSilenceCommand("闭嘴"), true);
  assert.equal(isSilenceCommand("@小鲸 闭嘴"), true);
  assert.equal(isSilenceCommand("@小鲸\u2005安静点吧！"), true);
  assert.equal(isSilenceCommand("别说了"), true);
  assert.equal(isSilenceCommand("小鲸别吵了", "小鲸"), true);
  assert.equal(isSilenceCommand("今天天气不错"), false);
  assert.equal(isSilenceCommand("闭嘴这个话题回头再聊"), false);
});

test("冷场开话题：时间窗 / 未见消息 / 每日上限 / 间隔 / 安静时长", async () => {
  const { coldStartDue } = await loadGroupRules();
  const at10 = new Date(2027, 0, 2, 10, 0, 0).getTime();
  const base = {
    enabled: true,
    idleMinutes: 60,
    window: "09:00-23:00",
    minGapMinutes: 120,
    maxPerDay: 2,
    seenInbound: true,
    lastInboundAt: at10 - 61 * 60_000,
    lastColdStartAt: 0,
    countToday: 0,
    now: at10,
  };
  assert.equal(coldStartDue({ ...base, enabled: false }).reason, "disabled");
  assert.equal(coldStartDue({ ...base, seenInbound: false }).reason, "not-seen-inbound");
  assert.equal(coldStartDue({ ...base, window: "14:00-18:00" }).reason, "out-of-window");
  assert.equal(coldStartDue({ ...base, countToday: 2 }).reason, "daily-limit");
  assert.equal(coldStartDue({ ...base, lastColdStartAt: at10 - 30 * 60_000 }).reason, "min-gap");
  assert.equal(coldStartDue({ ...base, lastInboundAt: at10 - 10 * 60_000 }).reason, "not-idle");
  assert.equal(coldStartDue(base).due, true);
  // 跨零点时间窗
  const at1 = new Date(2027, 0, 2, 1, 0, 0).getTime();
  assert.equal(coldStartDue({ ...base, window: "22:00-02:00", lastInboundAt: at1 - 61 * 60_000, now: at1 }).due, true);
});
