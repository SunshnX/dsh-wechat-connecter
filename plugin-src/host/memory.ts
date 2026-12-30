// 文件式长期记忆（移植自 dsh-soul-md 的核心机制）。
//
// - 注入：ctx.systemPrompt.section({ name: "soul:memory", order: 0.5, text: fn })
//   text 是函数，DSH 每次装配提示词时重新读取记忆文件（切换/写入即时生效）。
// - 工具：memory_read / memory_append / memory_rewrite / memory_search
//   通过 ctx.tools.register(defineTool(...)) 注册，agent 按需读写。
// - 目录：$DSH_HOME/dsh-wechat-connecter/memory/<scope>/{core.md,topics/*.md}
//
// 人设专属（soul_read/soul_update）不在本模块——我们的人设在插件自己的 config.json。

import { appendFileSync, mkdirSync, statSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync, openSync, closeSync, unlinkSync, renameSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { basename, dirname, join } from "node:path";
import { createRequire } from "node:module";
import { resolveDshHome } from "@deepseek-ai/dsh-home-paths";
import {
  createMemoryLayout,
  normalizeMemoryTopic,
  retainMemoryEnds,
  stripTopicIndex,
} from "./memory-layout.js";
import { buildMemoryGraph } from "./memory-graph.js";

const require = createRequire(import.meta.url);

export interface MemoryConfig {
  enabled: boolean;
  inject: boolean;
  layered: boolean;
  scopeMode: "conversation" | "global";
  injectMaxChars: number;
  maxBytes: number;
  order: number;
}

export const DEFAULT_MEMORY_CONFIG: MemoryConfig = {
  enabled: true,
  inject: true,
  layered: true,
  scopeMode: "conversation",
  injectMaxChars: 8000,
  maxBytes: 1024 * 1024,
  order: 0.5,
};

/** 消息/工具里统一的记忆作用域：由调用方注入的 getScope 决定（当前微信对端 peer）。 */
function scopeOf(getScope: (() => string) | undefined): string {
  try {
    return getScope?.() || "global";
  } catch {
    return "global";
  }
}

// ---------------------------------------------------------------------------
// 外部记忆模块兼容（让位）
//
// 生态里已有 dsh-memory-evolve 这类记忆插件（默认注册工具 `memory`、`memory_suggest`）。
// 检测到它们在场时，内置记忆自动暂停：不注入提示词、不注册记忆工具，由外部记忆
// 接管；外部插件卸载/禁用后自动恢复。判定放在每次装配/每步激活时求值，
// 因此不依赖插件加载顺序。
// ---------------------------------------------------------------------------

/** 我们自己的记忆工具名——探测外部记忆时排除，避免自己把自己当成外部模块。 */
const SELF_MEMORY_TOOL_NAMES = new Set(["memory_read", "memory_append", "memory_rewrite"]);

/** 一个工具名是否属于「外部记忆模块」：memory 或 memory_ / memory- 开头，且不是我们自己的。 */
export function isExternalMemoryToolName(name: string): boolean {
  const n = String(name ?? "").trim();
  if (!n || SELF_MEMORY_TOOL_NAMES.has(n)) return false;
  return n === "memory" || /^memory[_-]/i.test(n);
}

/** 探测 ctx.tools 里已注册的外部记忆工具名。 */
function findExternalMemoryTools(ctx: any): string[] {
  const found = new Set<string>();
  try {
    const defs = ctx?.tools?.definitions?.();
    if (Array.isArray(defs)) {
      for (const d of defs) {
        const n = String((d as any)?.name ?? "");
        if (isExternalMemoryToolName(n)) found.add(n);
      }
    }
  } catch { /* ignore */ }
  try {
    // definitions() 在某些版本可能拿不到全部层，再按 memory-evolve 的默认工具名直接探一次。
    for (const n of ["memory", "memory_suggest"]) {
      if (found.has(n)) continue;
      if (ctx?.tools?.get?.(n)) found.add(n);
    }
  } catch { /* ignore */ }
  return [...found];
}

// ---------------------------------------------------------------------------
// 导出内置记忆到 memory-evolve（~/.dsh/memories）
//
// memory-evolve 的约定（核对自其源码 lib/store.js）：
// - 根目录 <dshHome>/memories；轨道文件：MEMORY.md（全局事实）/ USER.md（用户档案）/
//   projects/<sha1(cwd) 前 12 位>/KEY.md（项目关键记忆）
// - 条目以 "\n§\n" 分隔，每条一般以 "[YYYY-MM-DD] " 开头；[id:xxxx] 身份码只在开了
//   Git 同步时补发，这里不写
// - 写盘前要拿目录锁 "<dir>/.memory.lock"（wx 独占创建，内容 {pid, token}，10 秒 stale）
// ---------------------------------------------------------------------------

export type MemoryExportTarget = "key" | "memory" | "user";

export const MEMORY_EXPORT_TARGET_LABELS: Record<MemoryExportTarget, string> = {
  key: "项目关键记忆（KEY）",
  memory: "全局事实（MEMORY.md）",
  user: "用户档案（USER.md）",
};

const MEMORY_EVOLVE_ENTRY_DELIMITER = "\n§\n";
const MEMORY_EVOLVE_STALE_LOCK_MS = 10_000;
const MEMORY_EVOLVE_LOCK_TIMEOUT_MS = 5_000;

/** 与 memory-evolve 的 projectHash 一致：sha1(cwd) 前 12 位。 */
export function projectHash(cwd: string): string {
  return createHash("sha1").update(String(cwd ?? "")).digest("hex").slice(0, 12);
}

/** 目标轨道对应的文件路径。 */
export function resolveMemoryExportFile(memoriesDir: string, target: MemoryExportTarget, cwd: string): string {
  if (target === "memory") return join(memoriesDir, "MEMORY.md");
  if (target === "user") return join(memoriesDir, "USER.md");
  return join(memoriesDir, "projects", projectHash(cwd), "KEY.md");
}

function parseExternalEntries(text: string): string[] {
  return String(text ?? "").split(MEMORY_EVOLVE_ENTRY_DELIMITER).map((e) => e.trim()).filter(Boolean);
}

function normalizeEntry(text: string): string {
  return String(text ?? "").replace(/\r\n/g, "\n").trim();
}

const SECTION_HEADING_RE = /^##\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?\s*(?:[—–-]\s*)?(.*)$/;

export interface MemorySection {
  date: string;
  title: string;
  body: string;
}

/** 把内置记忆文件按 `## YYYY-MM-DD HH:MM — 小节` 拆成条目；无标题的开头段落归到 fallbackDate。 */
export function splitMemorySections(text: string, fallbackDate: string): MemorySection[] {
  const src = String(text ?? "").replace(/\r\n/g, "\n");
  const out: MemorySection[] = [];
  let cur: { date: string; title: string; lines: string[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const body = cur.lines.join("\n").trim();
    if (body || cur.title) out.push({ date: cur.date || fallbackDate, title: cur.title, body });
    cur = null;
  };
  for (const line of src.split("\n")) {
    const m = SECTION_HEADING_RE.exec(line.trimEnd());
    if (m) {
      flush();
      cur = { date: m[1], title: (m[3] ?? "").trim(), lines: [] };
      continue;
    }
    if (!cur) cur = { date: fallbackDate, title: "", lines: [] };
    cur.lines.push(line);
  }
  flush();
  return out;
}

function dateStamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 每条最终写入 memory-evolve 的文本：`[日期] [微信·来源] 小节` + 正文。 */
export function formatExportEntry(source: string, section: MemorySection): string {
  const head = `[${section.date}] [微信·${source}]${section.title ? ` ${section.title}` : ""}`;
  return section.body ? `${head}\n${section.body}` : head;
}

interface ScopeFileGroup {
  scope: string;
  core: { text: string; mtimeMs: number } | null;
  topics: Array<{ name: string; text: string; mtimeMs: number }>;
}

/** 扫描内置记忆目录：每个 scope 的 core（含 legacy <scope>.md）与 topics/*.md。 */
function collectScopeGroups(memoryDir: string): ScopeFileGroup[] {
  const groups: ScopeFileGroup[] = [];
  if (!existsSync(memoryDir)) return groups;
  const readFileInfo = (file: string) => {
    try {
      const st = statSync(file);
      return { text: readFileSync(file, "utf8"), mtimeMs: st.mtimeMs };
    } catch { return null; }
  };
  let entries: any[] = [];
  try { entries = readdirSync(memoryDir, { withFileTypes: true }); } catch { return groups; }
  for (const entry of entries) {
    const name = String(entry.name ?? "");
    if (name.startsWith(".")) continue;
    if (entry.isDirectory()) {
      const dir = join(memoryDir, name);
      const core = readFileInfo(join(dir, "core.md")) ?? readFileInfo(join(memoryDir, `${name}.md`));
      const topics: ScopeFileGroup["topics"] = [];
      try {
        for (const t of readdirSync(join(dir, "topics"), { withFileTypes: true })) {
          if (!t.isFile() || !t.name.toLowerCase().endsWith(".md")) continue;
          const info = readFileInfo(join(dir, "topics", t.name));
          if (info) topics.push({ name: basename(t.name, ".md"), ...info });
        }
      } catch { /* no topics dir */ }
      if (core || topics.length) groups.push({ scope: name, core, topics });
    } else if (entry.isFile() && name.toLowerCase().endsWith(".md")) {
      // 旧版非分层布局：memory/<scope>.md
      const info = readFileInfo(join(memoryDir, name));
      if (info) groups.push({ scope: basename(name, ".md"), core: info, topics: [] });
    }
  }
  groups.sort((a, b) => a.scope.localeCompare(b.scope, "en"));
  return groups;
}

export interface MemoryExportEntry {
  source: string;
  date: string;
  title: string;
  text: string;
  /** 目标文件里已有相同条目 → 写入时跳过。 */
  exists: boolean;
}

export interface MemoryExportPreview {
  target: MemoryExportTarget;
  targetLabel: string;
  targetFile: string;
  entries: MemoryExportEntry[];
  newCount: number;
  skipped: number;
  scopeCount: number;
}

export interface MemoryExportResult {
  ok: boolean;
  added: number;
  skipped: number;
  total: number;
  targetFile: string;
  message: string;
}

function buildEntries(memoryDir: string, existing: Set<string>) {
  const groups = collectScopeGroups(memoryDir);
  const entries: MemoryExportEntry[] = [];
  const seen = new Set(existing);
  for (const g of groups) {
    if (g.core) {
      const body = stripTopicIndex(g.core.text).text;
      for (const section of splitMemorySections(body, dateStamp(g.core.mtimeMs))) {
        const text = formatExportEntry(g.scope, section);
        const key = normalizeEntry(text);
        const exists = seen.has(key);
        seen.add(key);
        entries.push({ source: g.scope, date: section.date, title: section.title, text, exists });
      }
    }
    for (const t of g.topics) {
      for (const section of splitMemorySections(t.text, dateStamp(t.mtimeMs))) {
        const source = `${g.scope}/${t.name}`;
        const text = formatExportEntry(source, section);
        const key = normalizeEntry(text);
        const exists = seen.has(key);
        seen.add(key);
        entries.push({ source, date: section.date, title: section.title, text, exists });
      }
    }
  }
  return { entries, scopeCount: groups.length };
}

export function buildMemoryExportPreview(opts: { memoryDir: string; memoriesDir: string; target: MemoryExportTarget; cwd: string }): MemoryExportPreview {
  const targetFile = resolveMemoryExportFile(opts.memoriesDir, opts.target, opts.cwd);
  const existingRaw = existsSync(targetFile) ? readFileSync(targetFile, "utf8") : "";
  const existing = new Set(parseExternalEntries(existingRaw).map(normalizeEntry));
  const { entries, scopeCount } = buildEntries(opts.memoryDir, existing);
  const newCount = entries.filter((e) => !e.exists).length;
  return {
    target: opts.target,
    targetLabel: MEMORY_EXPORT_TARGET_LABELS[opts.target],
    targetFile,
    entries,
    newCount,
    skipped: entries.length - newCount,
    scopeCount,
  };
}

function sleepSync(ms: number): void {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch { /* ignore */ }
}

function isStaleMemoryLock(lockPath: string): boolean {
  try {
    const st = statSync(lockPath);
    let owner: any = null;
    try { owner = JSON.parse(readFileSync(lockPath, "utf8")); } catch { /* ignore */ }
    if (owner && typeof owner.pid === "number") {
      try { process.kill(owner.pid, 0); return false; } catch (e: any) { return e?.code === "ESRCH"; }
    }
    return Date.now() - st.mtimeMs > MEMORY_EVOLVE_STALE_LOCK_MS;
  } catch {
    return false;
  }
}

/** 与 memory-evolve 的 withLock 兼容的目录锁（.memory.lock，wx 独占创建，10 秒 stale）。 */
function withMemoryDirLock<T>(dir: string, fn: () => T): T {
  mkdirSync(dir, { recursive: true });
  const lockPath = join(dir, ".memory.lock");
  const token = randomUUID();
  const deadline = Date.now() + MEMORY_EVOLVE_LOCK_TIMEOUT_MS;
  for (;;) {
    let acquired = false;
    try {
      const fd = openSync(lockPath, "wx");
      try { writeFileSync(fd, JSON.stringify({ pid: process.pid, token })); } finally { closeSync(fd); }
      acquired = true;
    } catch (error: any) {
      if (error?.code !== "EEXIST") throw error;
    }
    if (acquired) break;
    if (isStaleMemoryLock(lockPath)) { try { unlinkSync(lockPath); } catch { /* ignore */ } continue; }
    if (Date.now() > deadline) throw new Error("获取记忆目录锁超时（外部记忆模块可能正在写入）");
    sleepSync(25);
  }
  try { return fn(); } finally { try { unlinkSync(lockPath); } catch { /* ignore */ } }
}

/** 把内置记忆按小节导出到 memory-evolve 的轨道文件：拿锁、按内容去重、追加、校验。 */
export function exportMemoryToExternal(opts: { memoryDir: string; memoriesDir: string; target: MemoryExportTarget; cwd: string }): MemoryExportResult {
  const targetFile = resolveMemoryExportFile(opts.memoriesDir, opts.target, opts.cwd);
  const dir = dirname(targetFile);
  return withMemoryDirLock(dir, () => {
    const existingRaw = existsSync(targetFile) ? readFileSync(targetFile, "utf8") : "";
    const existing = parseExternalEntries(existingRaw);
    const existingSet = new Set(existing.map(normalizeEntry));
    const { entries } = buildEntries(opts.memoryDir, existingSet);
    const toAdd = entries.filter((e) => !e.exists).map((e) => e.text);
    const skipped = entries.length - toAdd.length;
    if (!toAdd.length) {
      return {
        ok: true, added: 0, skipped, total: existing.length, targetFile,
        message: entries.length ? "没有新的记忆可导出（全部已存在于目标文件）。" : "内置记忆为空，没有可导出的内容。",
      };
    }
    const next = [...existing, ...toAdd];
    const content = next.join(MEMORY_EVOLVE_ENTRY_DELIMITER) + "\n";
    const tmp = `${targetFile}.tmp-${process.pid}`;
    writeFileSync(tmp, content, "utf8");
    renameSync(tmp, targetFile);
    const verify = parseExternalEntries(readFileSync(targetFile, "utf8"));
    if (verify.length !== existing.length + toAdd.length) {
      throw new Error(`写入校验失败：期望 ${existing.length + toAdd.length} 条，实际 ${verify.length} 条`);
    }
    return {
      ok: true, added: toAdd.length, skipped, total: verify.length, targetFile,
      message: `已导出 ${toAdd.length} 条记忆到 ${targetFile}${skipped ? `（跳过已存在 ${skipped} 条）` : ""}。`,
    };
  });
}

export function installMemory(
  ctx: any,
  getConfig: () => MemoryConfig,
  logger: { info?: (s: string) => void; warn?: (s: string) => void } = {},
  getScope?: () => string,
) {
  const say = (s: string) => logger.info?.(s);
  const warn = (s: string) => logger.warn?.(s);

  // dsh-tools 是 DSH 主程序自带包；拿不到就只保留注入、不注册工具。
  let defineTool: ((opts: any) => any) | null = null;
  try {
    defineTool = require("@deepseek-ai/dsh-tools").defineTool;
  } catch (error) {
    warn(`[memory] dsh-tools 不可用，记忆工具未注册: ${String(error)}`);
  }

  const memoryDir = () => join(resolveDshHome(), "dsh-wechat-connecter", "memory");
  /** memory-evolve 等外部记忆模块的根目录（默认 <dshHome>/memories）。 */
  const memoriesDir = () => join(resolveDshHome(), "memories");
  const fileCache = new Map<string, { mtimeMs: number; text: string }>();

  // ---- 外部记忆模块检测（让位）--------------------------------------------
  // 每次装配提示词 / 每步工具激活时求值：有外部记忆工具在场就不注入、不注册工具。
  let externalActiveLast: boolean | null = null;
  const externalState = () => {
    const tools = findExternalMemoryTools(ctx);
    const active = tools.length > 0;
    if (externalActiveLast !== active) {
      externalActiveLast = active;
      if (active) say(`[memory] 检测到外部记忆模块（${tools.join(", ")}），内置记忆已暂停：不注入提示词、不注册记忆工具`);
      else say("[memory] 外部记忆模块已不在，内置记忆已恢复");
    }
    return { active, tools };
  };
  const ensureBuiltInActive = () => {
    const st = externalState();
    if (st.active) {
      throw new Error(`内置记忆已暂停：检测到外部记忆模块（${st.tools.join(", ")}），请改用外部记忆工具`);
    }
  };

  const readCached = (file: string): string | null => {
    try {
      const st = statSync(file);
      const hit = fileCache.get(file);
      if (hit && hit.mtimeMs === st.mtimeMs) return hit.text;
      const text = readFileSync(file, "utf8");
      fileCache.set(file, { mtimeMs: st.mtimeMs, text });
      return text;
    } catch {
      return null;
    }
  };

  const layout = createMemoryLayout(memoryDir, readCached);
  const cfg = () => ({ ...DEFAULT_MEMORY_CONFIG, ...(getConfig() ?? {}) });
  const layered = () => cfg().layered !== false;
  const byteLen = (s: string) => Buffer.byteLength(s, "utf8");
  const ensureParent = (f: string) => { mkdirSync(dirname(f), { recursive: true }); };

  // 记忆作用域二选一（全局 / 对话），由设置决定，不再同时启用。
  // - conversation：scope = 当前微信对端，按对话隔离
  // - global：scope = "global"，跨所有对端共享
  const mode = (): "conversation" | "global" => (cfg().scopeMode === "global" ? "global" : "conversation");
  const scopeName = () => (mode() === "global" ? "global" : scopeOf(getScope));
  const scopes = () => [scopeName()];
  const target = (topic = "") => layout.writeTarget(scopeName(), { layered: layered(), topic });
  const readChain = (topic = "") => layout.readChain(scopes(), { layered: layered(), topic });

  // ---- 注入 section -------------------------------------------------------
  const sectionDisposer = ctx.systemPrompt?.section?.({
    name: "soul:memory",
    order: cfg().order,
    text: (_assembly: any) => {
      const c = cfg();
      if (!c.enabled || !c.inject) return "";
      try {
        // 检测到外部记忆模块 → 不注入，交给它接管。
        if (externalState().active) return "";
        const { text, index } = readChain();
        if (!text && !index) return "";
        const rendered = [text, index].filter(Boolean).join("\n\n");
        const cap = c.injectMaxChars;
        if (rendered.length <= cap) return rendered;
        return retainMemoryEnds(rendered, cap)
          + "\n\n> 部分记忆未注入，请用 memory_read 读取全文 / part omitted; use memory_read.";
      } catch (error) {
        warn(`[memory] 注入失败: ${String(error)}`);
        return "";
      }
    },
    interpolate: false,
  });

  // ---- 工具注册 -----------------------------------------------------------
  const toolDisposers: Array<() => void> = [];
  const register = (opts: any) => {
    try {
      // when：每步激活条件。检测到外部记忆模块时工具对模型既不可见也不可调用。
      const d = ctx.tools.register(defineTool!(opts), { when: () => !externalState().active });
      if (typeof d === "function") toolDisposers.push(d);
    } catch (error) {
      warn(`[memory] 注册工具 ${opts.name} 失败: ${String(error)}`);
    }
  };

  if (defineTool && ctx.tools?.register) {
    const renderText = (text: string) => [{ type: "text", text }];

    // memory_read：读取 core（不带 topic）或某个主题全文。
    register({
      name: "memory_read",
      description: "读取长期记忆。不带 topic 读取核心记忆与主题索引；带 topic 读取该主题全文。",
      parameters: { topic: { type: "string", description: "可选主题 key（如 work、family）" } },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            exists: { type: "boolean" },
            content: { type: "string" },
            index: { type: "string" },
            scope: { type: "string" },
            topic: { type: "string" },
          },
        },
        render: (_args: any, value: any) => [
          { type: "text", text: value.exists ? value.content : "记忆为空 / Memory is empty." },
        ],
      },
      isConcurrencySafe: () => true,
      async execute(args: any) {
        ensureBuiltInActive();
        const t = normalizeMemoryTopic(args?.topic);
        const { exists, text, index } = readChain(t);
        return {
          exists: Boolean(exists),
          content: text ?? "",
          index: index ?? "",
          scope: scopeName(),
          topic: t,
        };
      },
    });

    // memory_append：按日期追加一条记忆。
    register({
      name: "memory_append",
      description: "向长期记忆追加一条带日期的记录。可指定 topic 写入主题文件。",
      parameters: {
        section: { type: "string", required: true, description: "小节标题/主题概要" },
        content: { type: "string", required: true, description: "要记住的内容（Markdown）" },
        topic: { type: "string", description: "可选主题 key" },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            ok: { type: "boolean" },
            bytes: { type: "integer" },
            topic: { type: "string" },
            scope: { type: "string" },
          },
        },
        render: (_args: any, value: any) => renderText(value.ok ? `已写入记忆（${value.bytes} 字节）` : "写入失败"),
      },
      isConcurrencySafe: () => false,
      async execute(args: any) {
        ensureBuiltInActive();
        if (!cfg().enabled) throw new Error("记忆功能已关闭");
        const content = String(args?.content ?? "").trim();
        if (!content) throw new Error("memory_append: content 不能为空");
        const t = normalizeMemoryTopic(args?.topic);
        const d = new Date();
        const p = (n: number) => String(n).padStart(2, "0");
        const heading = `## ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}${args?.section ? ` — ${String(args.section).trim()}` : ""}`;
        const block = `\n${heading}\n\n${content}\n`;
        const dest = target(t);
        const current = readCached(dest.file) ?? "";
        const existing = layered() && !t ? stripTopicIndex(current).text : current;
        if (byteLen(existing + block) > cfg().maxBytes) {
          throw new Error("记忆文件超过 maxBytes 上限，请先用 memory_rewrite 整理");
        }
        ensureParent(dest.file);
        appendFileSync(dest.file, block, "utf8");
        fileCache.delete(dest.file);
        say(`记忆已追加：${dest.file}`);
        return { ok: true, bytes: byteLen(block), topic: t, scope: scopeName() };
      },
    });

    // memory_rewrite：整文件替换（用于整理/合并）。
    register({
      name: "memory_rewrite",
      description: "用新内容整体替换记忆文件（core 或指定 topic），用于整理合并。",
      parameters: {
        content: { type: "string", required: true, description: "新的完整 Markdown 正文" },
        topic: { type: "string", description: "可选主题 key；不带则替换 core" },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: { ok: { type: "boolean" }, bytes: { type: "integer" }, topic: { type: "string" }, scope: { type: "string" } },
        },
        render: (_args: any, value: any) => renderText(value.ok ? `已重写记忆（${value.bytes} 字节）` : "重写失败"),
      },
      isConcurrencySafe: () => false,
      async execute(args: any) {
        ensureBuiltInActive();
        if (!cfg().enabled) throw new Error("记忆功能已关闭");
        const t = normalizeMemoryTopic(args?.topic);
        const body = layered() && !t
          ? stripTopicIndex(String(args?.content ?? "")).text
          : String(args?.content ?? "");
        if (byteLen(body) > cfg().maxBytes) throw new Error("内容超过 maxBytes 上限");
        const dest = target(t);
        ensureParent(dest.file);
        writeFileSync(dest.file, body, "utf8");
        fileCache.delete(dest.file);
        say(`记忆已重写：${dest.file}`);
        return { ok: true, bytes: byteLen(body), topic: t, scope: scopeName() };
      },
    });
  }

  return {
    close() {
      try { sectionDisposer?.(); } catch { /* ignore */ }
      for (const d of toolDisposers) { try { d(); } catch { /* ignore */ } }
    },
    /** 供 RPC 查询记忆目录与大小。 */
    info() {
      return { dir: memoryDir(), layered: layered(), scopeMode: mode() };
    },
    /** 外部记忆模块状态（供 UI 横幅与导出按钮判断）。 */
    externalStatus() {
      const st = externalState();
      return { active: st.active, tools: st.tools, dir: memoriesDir(), memoryDir: memoryDir() };
    },
    /** 导出预览：把内置记忆按小节转成 memory-evolve 条目，标出已存在的。 */
    exportPreview(target: MemoryExportTarget, cwd: string) {
      return buildMemoryExportPreview({ memoryDir: memoryDir(), memoriesDir: memoriesDir(), target, cwd });
    },
    /** 导出到 memory-evolve：拿锁、按内容去重、追加、校验。 */
    exportToExternal(target: MemoryExportTarget, cwd: string) {
      return exportMemoryToExternal({ memoryDir: memoryDir(), memoriesDir: memoriesDir(), target, cwd });
    },
    /** 记忆图谱：nodes/edges 供前端 3D 球体渲染。 */
    graph() {
      return buildMemoryGraph(memoryDir());
    },
    /** 删除某个作用域（微信对端）的全部记忆文件。 */
    clearScope(scope: string) {
      try {
        const dir = layout.scopeDir(scope);
        rmSync(dir, { recursive: true, force: true });
        for (const key of [...fileCache.keys()]) {
          if (key.startsWith(dir)) fileCache.delete(key);
        }
        return true;
      } catch {
        return false;
      }
    },
  };
}
