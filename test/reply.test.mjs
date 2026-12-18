// 回复拟人化的回归测试。
//
// 重点覆盖一个真实事故：主动搭话 / 定时投递没有「收到的消息」，inboundText 传空串，
// 而 `字符串.includes("")` 恒为 true，导致所有 24 字以内的回复被当成「复读」丢弃，
// 表现为「拟人化后没有可发送内容（原文 N 字），未发送」。

import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const humanize = {
  splitLongReply: true,
  maxBubbleChars: 120,
  stripTrailingPunct: true,
  dedupeRepeat: true,
  bubbleGapMs: 0,
  typingDelay: false,
  typingDelayPerCharMs: 0,
  typingDelayMaxMs: 0,
  mergeWindowMs: 1500,
};

async function loadReply() {
  const res = await build({
    entryPoints: [fileURLToPath(new URL("../plugin-src/host/reply.ts", import.meta.url))],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
  });
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

const cfg = { humanize };

test("空 inboundText 时不应丢弃短回复（定时投递事故回归）", async () => {
  const { humanizeReply } = await loadReply();
  // 原文 24 字、normalize 后不足 24，正是当时被误杀的情况。
  const reply = "今天降温了，记得多穿点。";
  const bubbles = humanizeReply(cfg, reply, "");
  assert.ok(bubbles.length > 0, "空 inboundText 不应触发复读判定");
  assert.equal(bubbles.join(""), "今天降温了，记得多穿点");
});

test("空 inboundText 时短句也能发出", async () => {
  const { humanizeReply } = await loadReply();
  for (const text of ["好的", "嗯嗯", "在的", "晚安"]) {
    const bubbles = humanizeReply(cfg, text, "");
    assert.ok(bubbles.length > 0, `短回复「${text}」被误杀`);
  }
});

test("完全复读原消息仍应被丢弃", async () => {
  const { humanizeReply } = await loadReply();
  const inbound = "今天天气不错要不要出去走走";
  assert.deepEqual(humanizeReply(cfg, inbound, inbound), []);
});

test("回复是原消息的一小段（复读）应丢弃", async () => {
  const { humanizeReply } = await loadReply();
  const inbound = "今天天气不错要不要出去走走";
  assert.deepEqual(humanizeReply(cfg, "要不要出去走走", inbound), []);
});

test("原消息太短时不做复读判定，避免误伤", async () => {
  const { humanizeReply } = await loadReply();
  // 用户只发「好」，模型回「好的」不该被当成复读。
  assert.ok(humanizeReply(cfg, "好的", "好").length > 0);
});

test("长回复不会被复读规则误杀", async () => {
  const { humanizeReply } = await loadReply();
  const inbound = "今天天气不错要不要出去走走";
  const long = "我看了下天气预报，下午可能有阵雨，出门带把伞比较稳妥，回来的时候顺便买点水果？";
  assert.ok(humanizeReply(cfg, long, inbound).length > 0);
});

test("空回复返回空数组", async () => {
  const { humanizeReply } = await loadReply();
  assert.deepEqual(humanizeReply(cfg, "   ", ""), []);
});

test("拆分长回复时不能把「……」切成两个「…」", async () => {
  const { splitIntoBubbles } = await loadReply();
  // 整句只有省略号时，应保持一个气泡，而不是「…」「…」两条。
  assert.deepEqual(splitIntoBubbles("………………", 120), ["………………"]);
  assert.deepEqual(splitIntoBubbles("嗯……", 120), ["嗯……"]);
});

test("拆分长回复时不能把「......」拆成两个「...」", async () => {
  const { splitIntoBubbles } = await loadReply();
  // 6 个 ASCII 点必须落在同一条气泡里，哪怕它正好横跨硬换行边界。
  const bubbles = splitIntoBubbles("这是一句特别长特别长特别长没有任何标点的话用来把省略号顶到边界上......收尾", 30);
  const anySplit = bubbles.some((b) => /\.{1,5}$/.test(b) && bubbles.some((x) => /^\.+/.test(x) && x !== b));
  assert.equal(anySplit, false, `省略号被拆开：${JSON.stringify(bubbles)}`);
  // 完整 6 个点至少在某一条气泡里连在一起。
  assert.ok(bubbles.some((b) => b.includes("......")), `「......」没保持完整：${JSON.stringify(bubbles)}`);
});

test("硬换行不拆开连续相同标点", async () => {
  const { splitIntoBubbles } = await loadReply();
  const bubbles = splitIntoBubbles("AAAAAAAA......BBBBBBBB", 8);
  // 6 个点必须连在一条气泡里。
  assert.ok(bubbles.some((b) => b.includes("......")), `点被拆开：${JSON.stringify(bubbles)}`);
});
