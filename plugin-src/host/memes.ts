// 梗库（memes）：让模型「无感懂梗」。
//
// 参考 dsh-memewiki 的核心思路 —— **预查注入**：在模型看到消息之前，
// 插件先扫一遍这句话里出现的梗，把对应词条拼进本轮上下文，模型不用主动查工具。
//
// 与他们一致的三条原则：
// 1. 宁可不注入，不硬塞：只认词库里的词条，不做联想猜测。
// 2. 一条都不多：命中哪条就只给哪条，最多 MAX_ENTRIES 条。
// 3. 永远不联网：查库全在本地，聊天内容不出本机。
//
// 词库文件：$DSH_HOME/dsh-wechat-connecter/memes.json
//   {
//     "典": { "aliases": ["典中典"], "summary": "形容很经典/很典型的场面", "usage": "看到老套剧情时刷" },
//     "破防": { "summary": "心理防线被击穿", "origin": "游戏术语" }
//   }

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface MemeEntry {
  /** 词条名（词库的 key） */
  title: string;
  /** 别名 */
  aliases: string[];
  /** 一句话释义（必填，展示用） */
  summary: string;
  /** 怎么用 / 怎么接 */
  usage?: string;
  /** 出处 */
  origin?: string;
}

export interface MemeBook {
  entries: MemeEntry[];
  /** 词库文件路径，便于界面展示 */
  path: string;
}

const MAX_ENTRIES = 3;
const MAX_CHARS = 600;

/** 读取并规范化词库；文件不存在/损坏时返回空词库，绝不抛错。 */
export function loadMemeBook(file: string): MemeBook {
  const out: MemeBook = { entries: [], path: file };
  try {
    if (!existsSync(file)) return out;
    const raw = JSON.parse(readFileSync(file, "utf8"));
    const entries: MemeEntry[] = [];
    // 支持两种形态：{ "词": {...} } 或 [{ title, ... }]
    const push = (title: string, data: any) => {
      const name = String(title ?? "").trim();
      if (!name) return;
      const summary = String(data?.summary ?? data?.desc ?? data?.meaning ?? "").trim();
      if (!summary) return;  // 没有释义的条目没用，跳过
      const aliases = Array.isArray(data?.aliases)
        ? data.aliases.map((a: any) => String(a ?? "").trim()).filter(Boolean)
        : String(data?.aliases ?? "").split(/[,，、]/).map((a) => a.trim()).filter(Boolean);
      entries.push({
        title: name,
        aliases,
        summary,
        usage: String(data?.usage ?? data?.用法 ?? "").trim() || undefined,
        origin: String(data?.origin ?? data?.出处 ?? "").trim() || undefined,
      });
    };
    if (Array.isArray(raw)) {
      for (const item of raw) push(item?.title ?? item?.name, item);
    } else if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw)) push(k, v);
    }
    out.entries = entries;
  } catch {
    /* 词库坏了就当没有，不影响收发消息 */
  }
  return out;
}

/** 首次使用时生成一份带示例的空词库，降低上手成本。 */
export function ensureMemeBookFile(file: string): void {
  try {
    if (existsSync(file)) return;
    mkdirSync(dirname(file), { recursive: true });
    const sample = {
      "典": { aliases: ["典中典", "太典了", "很典"], summary: "形容场面很经典、很典型，常带调侃", usage: "看到老套剧情或标准操作时用" },
      "破防": { aliases: ["破大防", "绷不住了"], summary: "心理防线被击穿，情绪绷不住了", usage: "被戳中痛点或看到感人内容时用" },
      yyds: { aliases: ["永远的神", "永远滴神"], summary: "永远的神，夸某人/某物特别强", usage: "表达极度认可时用" },
    };
    writeFileSync(file, JSON.stringify(sample, null, 2), "utf8");
  } catch {
    /* ignore */
  }
}

/**
 * 在文本里找命中的梗。
 * 匹配规则：词条名或任意别名出现在文本中（长度 >= 2，避免单字乱中）。
 * 长词优先，避免「破防」和「破大防」同时命中时重复注入。
 */
export function matchMemes(book: MemeBook, text: string): MemeEntry[] {
  const hay = String(text ?? "").toLowerCase();
  if (!hay) return [];
  const hits: Array<{ entry: MemeEntry; len: number }> = [];
  for (const entry of book.entries) {
    const candidates = [entry.title, ...entry.aliases].filter((w) => w.length >= 2);
    const hitWord = candidates.find((w) => hay.includes(w.toLowerCase()));
    if (hitWord) hits.push({ entry, len: hitWord.length });
  }
  // 长词优先；同长度保持原序。
  hits.sort((a, b) => b.len - a.len);
  const picked: MemeEntry[] = [];
  for (const { entry } of hits) {
    if (picked.length >= MAX_ENTRIES) break;
    if (picked.some((p) => p.title === entry.title)) continue;
    picked.push(entry);
  }
  return picked;
}

/** 渲染成注入块。 */
export function renderMemes(entries: MemeEntry[], maxChars = MAX_CHARS): string {
  if (entries.length === 0) return "";
  const parts: string[] = [];
  let used = 0;
  for (const e of entries) {
    const lines = [`【梗】${e.title}：${e.summary}`];
    if (e.usage) lines.push(`用法：${e.usage}`);
    if (e.origin) lines.push(`出处：${e.origin}`);
    const block = lines.join("\n");
    if (used + block.length > maxChars) break;
    parts.push(block);
    used += block.length;
  }
  return parts.join("\n");
}

/** 词库文件路径。 */
export function memeBookPath(baseDir: string): string {
  return join(baseDir, "memes.json");
}

/** 统计条数，界面展示用。 */
export function countMemes(book: MemeBook): number {
  return book.entries.length;
}
