// 发送回执与诊断包（v0.5.8）回归测试：
// 脱敏函数、诊断报告默认不含日志/消息预览、构建产物包含新 RPC 与桥接回执协议。

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

async function loadDiagnostics() {
  const res = await build({
    entryPoints: [fileURLToPath(new URL("../plugin-src/host/diagnostics.ts", import.meta.url))],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
  });
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

const CONFIG = {
  enabled: true,
  sendMode: "auto",
  account: "wxid_okfyoxistgse29_a1c5",
  ownerPeerId: "wxid_owner123456",
  botName: "小鲸",
  workspace: "G:\\Nanmi",
  voiceRecognition: true,
  voice: { enabled: true, provider: "deepseek", apiKey: "sk-super-secret-key", baseUrl: "https://api.deepseek.com" },
  persona: { active: "七海", cards: { 七海: "# 很长的私密人设正文" } },
  group: {
    enabled: true,
    perGroup: {
      "123456789@chatroom": {
        probability: 50,
        members: { wxid_member_abcdefg123: { mode: "always" }, wxid_short: { mode: "never" } },
      },
    },
  },
};

const TASKS = [
  {
    id: "t1", peer: "wxid_peer_12345678", peerName: "张三", kind: "reply", startedAt: 1000, doneAt: 2000,
    elapsedMs: 1000, state: "sent", receipt: "sent", stage: "submitted", detail: "some chat nickname detail",
    textPreview: "这是不该默认导出的聊天内容", textLength: 12, bubbles: 1,
  },
  {
    id: "t2", peer: "123456789@chatroom", peerName: "家人群", kind: "reply", startedAt: 3000, doneAt: 4000,
    elapsedMs: 1000, state: "unconfirmed", receipt: "unconfirmed", stage: "submit-unknown", detail: "异常细节",
    textPreview: "待核对内容", textLength: 5, bubbles: 2,
  },
];

test("maskId：保留头尾、不暴露完整 wxid、公共会话不打码", async () => {
  const { maskId } = await loadDiagnostics();
  assert.equal(maskId("filehelper"), "filehelper");
  assert.equal(maskId(""), "");
  const masked = maskId("wxid_okfyoxistgse29_a1c5");
  assert.ok(!masked.includes("okfyoxistgse29"));
  assert.ok(masked.startsWith("wxid") && masked.endsWith("c5"));
  assert.ok(maskId("123456789@chatroom").includes("***"));
});

test("配置脱敏：去掉 API Key、wxid 打码、人设正文打码、群/成员 wxid 打码", async () => {
  const { redactConfigForDiagnostics } = await loadDiagnostics();
  const red = redactConfigForDiagnostics(CONFIG);
  assert.equal(red.voice.apiKey, undefined);
  assert.ok(!JSON.stringify(red).includes("sk-super-secret-key"));
  assert.ok(!JSON.stringify(red).includes("wxid_okfyoxistgse29_a1c5"));
  assert.ok(!JSON.stringify(red).includes("wxid_owner123456"));
  assert.ok(!JSON.stringify(red).includes("wxid_member_abcdefg123"));
  assert.ok(!JSON.stringify(red).includes("123456789@chatroom"));
  assert.ok(!JSON.stringify(red).includes("很长的私密人设正文"));
  assert.equal(red.persona.active, "七海");
  assert.equal(red.persona.cards["七海"], "<omitted>");
  // 非敏感字段保留
  assert.equal(red.voice.provider, "deepseek");
  assert.equal(red.botName, "小鲸");
  // 原对象不被修改
  assert.equal(CONFIG.voice.apiKey, "sk-super-secret-key");
});

test("诊断报告：默认脱敏，不含日志原文 / 消息预览 / 对端昵称 / 明文 peer", async () => {
  const { buildDiagnosticsReport } = await loadDiagnostics();
  const report = buildDiagnosticsReport({
    pluginVersion: "0.5.8", platform: "win32", arch: "x64", node: "v22.0.0",
    bridge: { status: "running", lastError: "" },
    deps: { ok: true, message: "ok", wechatautoInstalled: true, wechatautoVersion: "1.3.0.16" },
    workspace: { configured: true, effective: "G:\\Nanmi" },
    config: CONFIG, sendTasks: TASKS,
    logs: [{ seq: 1, time: 123, level: "info", text: "收到私聊内容：秘密消息" }],
    includeLogs: false, now: 1_800_000_000_000,
  });
  const text = JSON.stringify(report);
  assert.equal(report.includesLogs, false);
  assert.equal(report.logs, undefined);
  assert.ok(!text.includes("秘密消息"));
  assert.ok(!text.includes("这是不该默认导出的聊天内容"));
  assert.ok(!text.includes("张三"));
  assert.ok(!text.includes("wxid_peer_12345678"));
  assert.ok(!text.includes("sk-super-secret-key"));
  assert.ok(!text.includes("some chat nickname detail"));
  assert.equal(report.sendTasks.length, 2);
  assert.equal(report.sendTasks[0].state, "sent");
  assert.equal(report.sendTasks[1].state, "unconfirmed");
  assert.equal(report.sendTasks[0].textLength, 12);
});

test("诊断报告：显式勾选包含日志后才附带日志原文与消息预览", async () => {
  const { buildDiagnosticsReport } = await loadDiagnostics();
  const report = buildDiagnosticsReport({
    pluginVersion: "0.5.8", platform: "win32", arch: "x64", node: "v22.0.0",
    bridge: { status: "running", lastError: "" },
    deps: null, workspace: null,
    config: CONFIG, sendTasks: TASKS,
    logs: [{ seq: 1, time: 123, level: "info", text: "日志原文内容" }],
    includeLogs: true, now: 1_800_000_000_000,
  });
  assert.equal(report.includesLogs, true);
  assert.equal(report.logs.length, 1);
  assert.equal(report.logs[0].text, "日志原文内容");
  assert.equal(report.sendTasks[0].textPreview, "这是不该默认导出的聊天内容");
  assert.equal(report.sendTasks[0].peer, "wxid_peer_12345678");
});

test("构建产物：宿主暴露发送记录/测试发送/诊断导出 RPC，桥接有四级回执协议", () => {
  const host = readFileSync(new URL("../lib/index.js", import.meta.url), "utf8");
  const client = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
  const bridge = readFileSync(new URL("../bridge/main.py", import.meta.url), "utf8");
  assert.ok(host.includes("bridge.sendTasks"));
  assert.ok(host.includes("bridge.sendTest"));
  assert.ok(host.includes("diag.export"));
  assert.ok(host.includes("send_result"));
  assert.ok(host.includes("no-bridge-result"), "桥接超时应落到 unconfirmed");
  assert.ok(bridge.includes("_verify_sent_in_db"));
  assert.ok(bridge.includes('emit("send_result"'));
  assert.ok(client.includes("bridge.sendTasks"));
  assert.ok(client.includes("bridge.sendTest"));
  assert.ok(client.includes("diag.export"));
  assert.ok(client.includes("sendReceiptLabel"));
});
