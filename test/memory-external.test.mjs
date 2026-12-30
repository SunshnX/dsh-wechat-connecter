// 外部记忆模块兼容（让位）与导出到 memory-evolve 的回归测试。
//
// 原则：
// - 检测到外部记忆工具（memory / memory_*，不含我们自己的三个）时，内置记忆让位：
//   注入返回空串、工具 when() 返回 false；外部工具消失后自动恢复。
// - 导出到 memory-evolve：按小节拆条目、[微信·来源] 前缀、按内容去重、拿 .memory.lock 锁。

import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";

async function loadMemory() {
  const res = await build({
    entryPoints: [fileURLToPath(new URL("../plugin-src/host/memory.ts", import.meta.url))],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
    external: ["node:*"],
  });
  const dir = mkdtempSync(join(tmpdir(), "memory-mod-"));
  // 放一个 @deepseek-ai/dsh-tools 桩，让 installMemory 能注册工具（真实包里 defineTool 也是原样返回）。
  const stubDir = join(dir, "node_modules", "@deepseek-ai", "dsh-tools");
  mkdirSync(stubDir, { recursive: true });
  writeFileSync(join(stubDir, "package.json"), JSON.stringify({ name: "@deepseek-ai/dsh-tools", version: "0.0.0", main: "index.js" }));
  writeFileSync(join(stubDir, "index.js"), "exports.defineTool = (o) => o;\n");
  const file = join(dir, "memory.mjs");
  writeFileSync(file, res.outputFiles[0].text);
  return import(pathToFileURL(file).href);
}

function makeCtx(externalTools = []) {
  const tools = new Map();
  for (const n of externalTools) tools.set(n, { name: n });
  const sections = [];
  const registrations = [];
  const ctx = {
    systemPrompt: {
      section: (s) => { sections.push(s); return () => {}; },
    },
    tools: {
      definitions: () => [...tools.values()],
      get: (n) => tools.get(n),
      register: (def, opts) => { registrations.push({ def, opts }); return () => {}; },
    },
  };
  return { ctx, tools, sections, registrations };
}

test("外部记忆工具名判定：memory / memory_* 命中，我们自己的三个排除", async () => {
  const m = await loadMemory();
  assert.equal(m.isExternalMemoryToolName("memory"), true);
  assert.equal(m.isExternalMemoryToolName("memory_suggest"), true);
  assert.equal(m.isExternalMemoryToolName("memory-write"), true);
  assert.equal(m.isExternalMemoryToolName("memory_read"), false);
  assert.equal(m.isExternalMemoryToolName("memory_append"), false);
  assert.equal(m.isExternalMemoryToolName("memory_rewrite"), false);
  assert.equal(m.isExternalMemoryToolName("memories"), false);
  assert.equal(m.isExternalMemoryToolName(""), false);
});

test("检测到外部记忆工具时内置记忆让位（section 空串 + 工具 when=false），消失后恢复", async () => {
  const m = await loadMemory();
  const { ctx, tools, sections, registrations } = makeCtx([]);
  const handle = m.installMemory(ctx, () => ({
    enabled: true, inject: true, layered: true, scopeMode: "global",
    injectMaxChars: 8000, maxBytes: 1024 * 1024, order: 0.5,
  }), {}, () => "global");

  // 没有外部工具：section 正常求值，工具的 when() 为 true。
  const section = sections[0];
  assert.equal(section.name, "soul:memory");
  assert.equal(typeof section.text, "function");
  section.text({}); // 不应抛异常
  assert.equal(registrations.length, 3, "应注册三个记忆工具");
  for (const r of registrations) assert.equal(r.opts.when(), true);
  assert.equal(handle.externalStatus().active, false);

  // 外部记忆工具出现：让位。
  tools.set("memory", { name: "memory" });
  tools.set("memory_suggest", { name: "memory_suggest" });
  assert.equal(section.text({}), "");
  for (const r of registrations) assert.equal(r.opts.when(), false);
  const st = handle.externalStatus();
  assert.equal(st.active, true);
  assert.deepEqual(st.tools.sort(), ["memory", "memory_suggest"]);

  // 让位时直接调用工具 execute 会被拒绝。
  await assert.rejects(() => registrations[0].def.execute({}), /内置记忆已暂停/);

  // 外部工具消失：自动恢复。
  tools.delete("memory");
  tools.delete("memory_suggest");
  for (const r of registrations) assert.equal(r.opts.when(), true);
  assert.equal(handle.externalStatus().active, false);
  handle.close();
});

test("我们自己的 memory_* 工具不会触发让位", async () => {
  const m = await loadMemory();
  const { ctx, tools, sections, registrations } = makeCtx([]);
  const handle = m.installMemory(ctx, () => ({
    enabled: true, inject: true, layered: true, scopeMode: "global",
    injectMaxChars: 8000, maxBytes: 1024 * 1024, order: 0.5,
  }), {}, () => "global");
  // 模拟 DSH 里我们自己的三个工具也已注册。
  for (const n of ["memory_read", "memory_append", "memory_rewrite"]) tools.set(n, { name: n });
  for (const r of registrations) assert.equal(r.opts.when(), true);
  assert.equal(handle.externalStatus().active, false);
  assert.equal(typeof sections[0].text({}), "string"); // 没被让位，正常返回注入文本（内容取决于本机记忆目录）
  handle.close();
});

test("projectHash 与 memory-evolve 一致（sha1(cwd) 前 12 位）", async () => {
  const m = await loadMemory();
  const cwd = "G:/dsh-wechat-connecter";
  const expected = createHash("sha1").update(cwd).digest("hex").slice(0, 12);
  assert.equal(m.projectHash(cwd), expected);
});

test("按小节拆分与条目格式：日期 + [微信·来源] + 小节标题", async () => {
  const m = await loadMemory();
  const text = [
    "## 2026-12-30 10:00 — 喜好",
    "喜欢喝美式",
    "",
    "## 2026-12-29 09:00 — 工作",
    "在做一个插件",
    "",
  ].join("\n");
  const sections = m.splitMemorySections(text, "2026-12-01");
  assert.equal(sections.length, 2);
  assert.deepEqual(sections[0], { date: "2026-12-30", title: "喜好", body: "喜欢喝美式" });
  assert.equal(m.formatExportEntry("alice", sections[0]), "[2026-12-30] [微信·alice] 喜好\n喜欢喝美式");
  assert.equal(m.formatExportEntry("alice/宠物", sections[1]), "[2026-12-29] [微信·alice/宠物] 工作\n在做一个插件");

  // 无标题内容归到 fallbackDate。
  const plain = m.splitMemorySections("一段没有日期标题的记忆", "2026-12-05");
  assert.equal(plain.length, 1);
  assert.equal(plain[0].date, "2026-12-05");
  assert.equal(plain[0].title, "");
  assert.equal(m.formatExportEntry("bob", plain[0]), "[2026-12-05] [微信·bob]\n一段没有日期标题的记忆");
});

test("导出到 memory-evolve：拆条目、去重、追加、锁释放", async () => {
  const m = await loadMemory();
  const memoryDir = mkdtempSync(join(tmpdir(), "our-memory-"));
  const memoriesDir = mkdtempSync(join(tmpdir(), "evolve-memory-"));
  const cwd = "G:/ws";

  mkdirSync(join(memoryDir, "alice", "topics"), { recursive: true });
  writeFileSync(join(memoryDir, "alice", "core.md"), [
    "## 2026-12-30 10:00 — 喜好",
    "喜欢喝美式",
    "",
    "## 2026-12-29 09:00 — 工作",
    "在做一个插件",
  ].join("\n"), "utf8");
  writeFileSync(join(memoryDir, "alice", "topics", "宠物.md"), "## 2026-12-28 20:00 — 猫\n养了只猫叫团子\n", "utf8");
  writeFileSync(join(memoryDir, "bob.md"), "## 2026-12-27 08:00 — 备注\n老同学\n", "utf8"); // 旧版非分层

  const preview = m.buildMemoryExportPreview({ memoryDir, memoriesDir, target: "key", cwd });
  assert.equal(preview.entries.length, 4);
  assert.equal(preview.newCount, 4);
  assert.equal(preview.skipped, 0);
  assert.equal(preview.scopeCount, 2);
  assert.equal(preview.targetFile, join(memoriesDir, "projects", m.projectHash(cwd), "KEY.md"));
  assert.ok(preview.entries.some((e) => e.text === "[2026-12-28] [微信·alice/宠物] 猫\n养了只猫叫团子"));
  assert.ok(preview.entries.some((e) => e.text.startsWith("[2026-12-27] [微信·bob] 备注")));

  // 首次写入。
  const first = m.exportMemoryToExternal({ memoryDir, memoriesDir, target: "key", cwd });
  assert.equal(first.ok, true);
  assert.equal(first.added, 4);
  assert.equal(first.total, 4);
  const raw = readFileSync(preview.targetFile, "utf8");
  assert.equal(raw.split("\n§\n").length, 4);
  assert.ok(raw.endsWith("\n"));
  // 锁已释放。
  assert.equal(existsSync(join(dirname(preview.targetFile), ".memory.lock")), false);

  // 再导一次：全部已存在 → 不重复写入。
  const second = m.exportMemoryToExternal({ memoryDir, memoriesDir, target: "key", cwd });
  assert.equal(second.added, 0);
  assert.equal(second.skipped, 4);
  assert.equal(second.total, 4);
  const again = m.buildMemoryExportPreview({ memoryDir, memoriesDir, target: "key", cwd });
  assert.equal(again.newCount, 0);
  assert.equal(again.skipped, 4);

  // 新增一条后只追加这条，已有条目不重复。
  writeFileSync(join(memoryDir, "alice", "core.md"), readFileSync(join(memoryDir, "alice", "core.md"), "utf8")
    + "\n\n## 2026-12-31 00:10 — 新事\n今天加了个功能\n", "utf8");
  const third = m.exportMemoryToExternal({ memoryDir, memoriesDir, target: "key", cwd });
  assert.equal(third.added, 1);
  assert.equal(third.total, 5);
  const raw3 = readFileSync(preview.targetFile, "utf8");
  assert.equal(raw3.split("\n§\n").length, 5);
  assert.ok(raw3.includes("[2026-12-31] [微信·alice] 新事"));

  // 其他轨道写到对应文件（此时内置共 5 条：alice 3 + topic 1 + bob 1）。
  const g = m.exportMemoryToExternal({ memoryDir, memoriesDir, target: "memory", cwd });
  assert.equal(g.targetFile, join(memoriesDir, "MEMORY.md"));
  assert.equal(g.added, 5);
  const u = m.exportMemoryToExternal({ memoryDir, memoriesDir, target: "user", cwd });
  assert.equal(u.targetFile, join(memoriesDir, "USER.md"));
  assert.equal(u.added, 5);
});

test("导出时保留目标文件里已有的其他条目（不覆盖外部记忆）", async () => {
  const m = await loadMemory();
  const memoryDir = mkdtempSync(join(tmpdir(), "our-memory-"));
  const memoriesDir = mkdtempSync(join(tmpdir(), "evolve-memory-"));
  mkdirSync(join(memoryDir, "alice"), { recursive: true });
  writeFileSync(join(memoryDir, "alice", "core.md"), "## 2026-12-30 10:00 — 喜好\n喜欢喝美式\n", "utf8");
  const existing = "[2026-12-01] 已有的全局记忆条目\n内容\n";
  writeFileSync(join(memoriesDir, "MEMORY.md"), existing, "utf8");

  const r = m.exportMemoryToExternal({ memoryDir, memoriesDir, target: "memory", cwd: "G:/ws" });
  assert.equal(r.added, 1);
  const raw = readFileSync(join(memoriesDir, "MEMORY.md"), "utf8");
  assert.ok(raw.startsWith("[2026-12-01] 已有的全局记忆条目\n内容\n§\n"), "已有条目应保留在最前");
  assert.ok(raw.includes("[2026-12-30] [微信·alice] 喜好\n喜欢喝美式"));
});
