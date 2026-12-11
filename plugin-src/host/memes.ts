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

import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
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

const MAX_ENTRIES = 2;
const MAX_CHARS = 320;
/** 少于这个字数的消息不查梗：像「啊？」「嗯」「哈哈」这种，查了只会白烧 token。 */
const MIN_TEXT_CHARS = 4;

/**
 * 日常口语词条不参与匹配。
 *
 * 梗库是从社区词库转来的，里面混着「吃什么」「为什么」这种本身是日常用语的条目
 * （它们的梗义其实来自某个具体作品）。日常聊天里高频出现，注入只会干扰模型。
 */
const STOP_WORDS = new Set([
  "吃什么", "为什么", "怎么样", "怎么弄", "是不是", "有没有", "好不好", "行不行",
  "对不对", "要不要", "能不能", "什么时候", "在哪里", "是什么", "干嘛", "怎么办",
  "好的", "谢谢", "对不起", "没关系", "可以", "不行", "没事", "算了",
  // 语气/应答类：这些在词库里也成条（"啊？"表示震惊），但日常聊天里几乎每句都有。
  "啊？", "啊这", "嗯？", "哦", "额", "呃", "哈？", "真的吗", "是吗", "怎么了",
  "在吗", "在不在", "哈哈哈", "笑死", "无语", "服了", "绝了",
]);

/** 把条目名/别名整理成可匹配的小写候选（≥2 字、排除停用词）。 */
function needlesOf(entry: MemeEntry): string[] {
  return [entry.title, ...entry.aliases]
    .filter((w) => w && [...w].length >= 2 && !STOP_WORDS.has(w))
    .map((w) => w.toLowerCase());
}

/**
 * 加载结果缓存。
 * 完整词库有 7000 条、接近 3MB，每条消息都重新读盘 + JSON.parse 会明显拖慢回复，
 * 所以按「路径 + mtime + 大小」缓存；用户改完文件下一轮会自动失效重载。
 */
interface BookCacheEntry {
  mtime: number;
  size: number;
  book: MemeBook;
  /** 预小写化的小写候选词，避免每次匹配都对上千条重复 toLowerCase。 */
  needles: Array<{ entry: MemeEntry; words: string[] }>;
}
const bookCache = new Map<string, BookCacheEntry>();

/** 读取并规范化词库；文件不存在/损坏时返回空词库，绝不抛错。 */
export function loadMemeBook(file: string): MemeBook {
  try {
    const st = statSync(file);
    const hit = bookCache.get(file);
    if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit.book;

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

    const book: MemeBook = { entries, path: file };
    const needles = entries.map((entry) => ({
      entry,
      words: needlesOf(entry),
    }));
    bookCache.set(file, { mtime: st.mtimeMs, size: st.size, book, needles });
    return book;
  } catch {
    /* 词库坏了就当没有，不影响收发消息 */
    return { entries: [], path: file };
  }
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
  if ([...hay].length < MIN_TEXT_CHARS) return [];

  // 优先用加载时预小写化的索引；没有（缓存未命中路径）就现场算一遍。
  const cached = bookCache.get(book.path);
  const pool = cached && cached.book === book
    ? cached.needles
    : book.entries.map((entry) => ({
        entry,
        words: needlesOf(entry),
      }));

  const hits: Array<{ entry: MemeEntry; len: number }> = [];
  for (const { entry, words } of pool) {
    let best = 0;
    for (const w of words) {
      if (w.length > best && hay.includes(w)) best = w.length;
    }
    if (best > 0) hits.push({ entry, len: best });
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
    const brief = (t: string, n: number) => ([...t].length > n ? `${[...t].slice(0, n).join("")}…` : t);
    const lines = [`【梗】${e.title}：${brief(e.summary, 70)}`];
    // 用法只留一句，出处直接不注入（summary 通常已含来源）。
    if (e.usage) lines.push(`用法：${brief(e.usage, 40)}`);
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
