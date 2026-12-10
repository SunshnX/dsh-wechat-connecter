// 世界书（worldbook / lorebook）：用 markdown 写的设定集，按关键词触发注入。
//
// 文件格式（每个 `#` 标题开一个条目）：
//
//   # 星海学院
//   关键词: 学院, 学校, 星海
//   星海学院位于……
//
//   # 黑猫
//   它叫煤球，是学院的守夜者。      ← 没写关键词 = 常驻
//
// 设计取舍：
// - 用 markdown 而不是 JSON，是为了能手写、能用编辑器改、能直接扔给别人。
// - 关键词用中文逗号/英文逗号/空格都能分隔，别让用户记语法。
// - 常驻条目跟人设一起注入；关键词条目只在本轮消息命中时才拼进去，
//   这样长设定集也不会每轮烧 token（对齐 memewiki 的「预查注入」思路）。

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";

export interface WorldbookEntry {
  /** 条目标题（`#` 后的文字） */
  title: string;
  /** 触发关键词；为空表示常驻 */
  keys: string[];
  /** 正文 */
  body: string;
}

/** 解析一份世界书 markdown。解析失败不抛错，返回空数组。 */
export function parseWorldbook(text: string): WorldbookEntry[] {
  const entries: WorldbookEntry[] = [];
  if (!text || typeof text !== "string") return entries;

  let cur: { title: string; keys: string[]; lines: string[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const body = cur.lines.join("\n").trim();
    entries.push({ title: cur.title.trim(), keys: cur.keys, body });
    cur = null;
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const heading = /^#{1,6}\s+(.+?)\s*$/.exec(line.trim());
    if (heading) {
      flush();
      cur = { title: heading[1], keys: [], lines: [] };
      continue;
    }
    if (!cur) continue;
    // 关键词声明行：条目开头附近出现即可，不要求在正文里排除。
    const keyLine = /^(?:关键词|关键字|触发词|keys?|tags?)\s*[:：]\s*(.+)$/i.exec(line.trim());
    if (keyLine && cur.lines.filter((l) => l.trim()).length === 0) {
      cur.keys = keyLine[1]
        .split(/[,，、;；\s]+/)
        .map((k) => k.trim())
        .filter(Boolean);
      continue;
    }
    cur.lines.push(line);
  }
  flush();

  return entries.filter((e) => e.title && (e.body || e.keys.length));
}

/** 常驻条目（无关键词）。 */
export function alwaysEntries(entries: WorldbookEntry[]): WorldbookEntry[] {
  return entries.filter((e) => e.keys.length === 0);
}

/** 本轮消息命中的关键词条目。 */
export function matchEntries(entries: WorldbookEntry[], text: string): WorldbookEntry[] {
  const hay = String(text ?? "").toLowerCase();
  if (!hay) return [];
  return entries.filter((e) => e.keys.length > 0 && e.keys.some((k) => k && hay.includes(k.toLowerCase())));
}

/** 把条目渲染成注入块；超出 maxChars 时按条目粒度截断。 */
export function renderWorldbook(entries: WorldbookEntry[], maxChars = 1500): string {
  if (entries.length === 0) return "";
  const parts: string[] = [];
  let used = 0;
  for (const e of entries) {
    const block = `【${e.title}】\n${e.body}`.trim();
    if (!block) continue;
    if (used + block.length > maxChars) {
      // 至少放进去一条，避免 maxChars 太小导致完全没内容。
      if (parts.length === 0) parts.push(block.slice(0, maxChars));
      break;
    }
    parts.push(block);
    used += block.length;
  }
  return parts.join("\n\n");
}

// -- 文件管理 ---------------------------------------------------------------

export function worldbooksDir(baseDir: string): string {
  const dir = join(baseDir, "worldbooks");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function personasDir(baseDir: string): string {
  const dir = join(baseDir, "personas");
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** 列出目录下的 .md 名字（不含扩展名），按名称排序。 */
export function listMarkdown(dir: string): string[] {
  try {
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith(".md"))
      .map((f) => f.replace(/\.md$/i, ""))
      .sort((a, b) => a.localeCompare(b, "zh"));
  } catch {
    return [];
  }
}

/** 读取单个 markdown 文件；不存在返回空串。 */
export function readMarkdown(dir: string, name: string): string {
  try {
    const file = join(dir, `${name}.md`);
    if (!existsSync(file)) return "";
    return readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

/** 写入（先写临时文件再改名，避免写一半被读到）。 */
export function writeMarkdown(dir: string, name: string, content: string): void {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.md`);
  const part = `${file}.part`;
  writeFileSync(part, content ?? "", "utf8");
  try {
    renameSync(part, file);
  } catch {
    rmSync(file, { force: true });
    renameSync(part, file);
  }
}

/** 删除文件；不存在也不报错。 */
export function deleteMarkdown(dir: string, name: string): void {
  try {
    rmSync(join(dir, `${name}.md`), { force: true });
  } catch {
    /* ignore */
  }
}

/** 文件名清洗：去掉 Windows 非法字符，防止路径穿越。 */
export function safeName(name: string): string {
  return String(name ?? "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 60);
}

/** 文件是否存在且非空，用于判断是否需要迁移旧的内嵌人设。 */
export function hasAnyMarkdown(dir: string): boolean {
  return listMarkdown(dir).length > 0;
}

/** 文件大小，用于界面显示。 */
export function markdownSize(dir: string, name: string): number {
  try {
    return statSync(join(dir, `${name}.md`)).size;
  } catch {
    return 0;
  }
}
