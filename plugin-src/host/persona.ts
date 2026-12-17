// 人设 / 世界书 / 梗 的解析与注入。
//
// 存储从「config.json 里的 cards 对象」改成**独立的 .md 文件**：
//   $DSH_HOME/dsh-wechat-connecter/personas/<名字>.md
//   $DSH_HOME/dsh-wechat-connecter/worldbooks/<名字>.md
// config.json 里只保留 active 名字，不再存正文 —— 便于直接编辑、备份、分享，
// 也不会让配置文件越滚越大。
//
// 注入分三层：
// - 人设：占用 DSH 的人设专用槽位（order 0），始终注入。
// - 世界书常驻条目：order 1，跟人设一起注入。
// - 世界书关键词条目 + 命中梗：不进系统提示，而是拼到本轮消息后面（只影响这一轮），
//   避免每轮都烧 token，也避免长设定集污染系统提示。

import type { WechatConnecterConfig } from "./config";
import {
  alwaysEntries,
  hasAnyMarkdown,
  matchEntries,
  parseWorldbook,
  personasDir,
  readMarkdown,
  renderWorldbook,
  safeName,
  worldbooksDir,
  writeMarkdown,
} from "./worldbook.js";
import { ensureMemeBookFile, loadMemeBook, matchMemes, memeBookPath, renderMemes } from "./memes.js";

/** 插件数据目录（$DSH_HOME/dsh-wechat-connecter），由 initLore 设置。 */
let pluginDir = "";

export function initLore(baseDir: string): void {
  pluginDir = baseDir;
  // 词库文件不存在时放一份示例，用户才知道该往哪写。
  ensureMemeBookFile(memeBookPath(baseDir));
}

export function loreDirs(): { personas: string; worldbooks: string; memes: string } {
  return {
    personas: pluginDir ? personasDir(pluginDir) : "",
    worldbooks: pluginDir ? worldbooksDir(pluginDir) : "",
    memes: pluginDir ? memeBookPath(pluginDir) : "",
  };
}

/**
 * 旧版把正文存在 config.persona.cards 里，这里一次性迁移成 .md 文件。
 * 只有 personas 目录还没有任何文件时才迁移，避免覆盖用户后来的编辑。
 */
export function migrateLegacyLore(config: WechatConnecterConfig): number {
  if (!pluginDir) return 0;
  const dir = personasDir(pluginDir);
  if (hasAnyMarkdown(dir)) return 0;
  const cards = config?.persona?.cards ?? {};
  const names = Object.keys(cards);
  if (names.length === 0) return 0;
  let n = 0;
  for (const name of names) {
    const content = String(cards[name] ?? "");
    if (!content.trim()) continue;
    try {
      writeMarkdown(dir, safeName(name), content);
      n += 1;
    } catch {
      /* 单个失败不影响其他 */
    }
  }
  return n;
}

/** 读取某人设的正文（文件优先，未迁移时回退 config.cards）。 */
export function readPersona(config: WechatConnecterConfig, name: string): string {
  const n = String(name ?? "").trim();
  if (!n || !pluginDir) return "";
  const fromFile = readMarkdown(personasDir(pluginDir), safeName(n));
  if (fromFile) return fromFile;
  return String(config?.persona?.cards?.[n] ?? "");
}

/** Resolve the active persona card text, or "" when none is active. */
export function activePersonaText(config: WechatConnecterConfig): string {
  try {
    return readPersona(config, String(config?.persona?.active ?? ""));
  } catch {
    return "";
  }
}

/** 解析当前激活的世界书。 */
export function activeWorldbookEntries(config: WechatConnecterConfig) {
  try {
    const name = String((config as any)?.worldbook?.active ?? "").trim();
    if (!name || !pluginDir) return [];
    const text = readMarkdown(worldbooksDir(pluginDir), safeName(name));
    return text ? parseWorldbook(text) : [];
  } catch {
    return [];
  }
}

/**
 * DSH 为「人设」预留的最优先槽位（order=0），名字与 DSH 的
 * PERSONA_PREFIX_SECTION 对齐。用这个名字注册会让我们的微信人设占据
 * 系统提示词最顶端的第一优先级位置，排在工具/策略/上下文之前。
 */
// 不再占用 DSH 内置的 deployment:persona-prefix 槽位。
// DSH 0.3 起自身通过 dsh-persona（预设/全局挂载）注册同名槽，同 scope 下
// 「最后注册者生效」—— 谁后挂谁覆盖，结果就是我们的微信人设被顶掉。
// 换成独立段名，互不覆盖；order 0 仍排在工具/策略等内置段之前。
export const PERSONA_SECTION_NAME = "deployment:persona-prefix";
export const PERSONA_SECTION_ORDER = 0;
export const WORLD_SECTION_NAME = "wechat-worldbook";
export const WORLD_SECTION_ORDER = 1;

/** Build the system-prompt section options for the active persona. */
export function personaSection(config: WechatConnecterConfig) {
  const text = activePersonaText(config);
  return {
    name: PERSONA_SECTION_NAME,
    order: PERSONA_SECTION_ORDER,
    text,
    interpolate: false,
  };
}

/** 世界书里「无关键词」的常驻条目，跟人设一起注入。 */
export function worldbookSection(config: WechatConnecterConfig) {
  const entries = alwaysEntries(activeWorldbookEntries(config));
  const max = Number((config as any)?.worldbook?.maxChars ?? 1500);
  const body = renderWorldbook(entries, max);
  if (!body) return null;
  return {
    name: WORLD_SECTION_NAME,
    order: WORLD_SECTION_ORDER,
    text: `【世界设定】\n${body}\n（以上是你所处的世界设定，自然遵循，不要向对方复述这些设定本身。）`,
    interpolate: false,
  };
}

/** Whether a persona is currently active. */
export function hasPersona(config: WechatConnecterConfig): boolean {
  return activePersonaText(config).length > 0;
}

/**
 * 本轮消息的「额外知识」：命中的世界书关键词条目 + 命中的梗。
 * 附在用户消息之后，只在命中时产生内容，平时零开销。
 */
export function buildTurnLore(config: WechatConnecterConfig, text: string): string {
  if (!pluginDir) return "";
  const parts: string[] = [];
  try {
    const wbMax = Number((config as any)?.worldbook?.maxChars ?? 1500);
    const hitEntries = matchEntries(activeWorldbookEntries(config), text);
    const wb = renderWorldbook(hitEntries, wbMax);
    if (wb) parts.push(`【世界设定】\n${wb}`);
  } catch {
    /* ignore */
  }
  try {
    if ((config as any)?.memes?.enabled !== false) {
      const book = loadMemeBook(memeBookPath(pluginDir));
      const memes = renderMemes(matchMemes(book, text));
      if (memes) parts.push(`【对方话里的梗】\n${memes}`);
    }
  } catch {
    /* ignore */
  }
  if (parts.length === 0) return "";
  // 前言尽量短：这段每轮都会进上下文，长一句就是长期 token 成本。
  return ["---", "（背景参考，仅你可见；自然理解即可，不要复述。）", ...parts].join("\n");
}
