// 记忆图谱数据：把 memory 目录里的文件结构 + 内容关系转成 nodes / edges。
//
// 参考 dsh-plugin-memory 的 graph.js：图谱的价值不在"把文件列出来"，而在
// 把存储里**已经存在但没被画出来**的关系还原出来。这里做三类边：
//
// - `link`  显式 markdown 链接（`[工作](topics/work.md)`）——最强信号
// - `tag`   共享标签（正文里的 `#标签`）——同主题聚集
// - `scope-core` / `scope-topic`  结构归属边（作用域 → 文件）
//
// 节点带 degree（连接数），前端据此放大枢纽节点、区分主次。
// 只读、无依赖、失败降级为空图，绝不抛异常拖垮面板。

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";

export interface GraphNode {
  id: string;
  label: string;
  /** scope | core | topic */
  type: string;
  /** 所属作用域（global 或微信对端） */
  scope: string;
  /** 字节数，用于节点大小 */
  size: number;
  /** 连接数（入度 + 出度），用于突出枢纽 */
  degree: number;
  /** 主题文件的首行摘要（可选） */
  summary?: string;
  /** 最后修改时间（ms） */
  mtime?: number;
  /** 正文里的标签 */
  tags?: string[];
}

export interface GraphEdge {
  source: string;
  target: string;
  /** scope-core | scope-topic | link | tag */
  kind: string;
}

export interface MemoryGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  dir: string;
  empty: boolean;
  /** 统计信息，前端角标用 */
  stats: { scopes: number; files: number; links: number; tags: number };
}

/** 读取 markdown 的第一个非空标题行作为摘要。 */
function firstHeading(text: string): string {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      const title = line.replace(/^#+\s*/, "").trim();
      if (title) return title.slice(0, 40);
      continue;
    }
    return line.slice(0, 40);
  }
  return "";
}

/**
 * 提取正文里的标签。
 * 只认行内 `#xxx`（前面不是行首、不是 markdown 标题），避免把 `## 标题` 当标签。
 * 中文/字母/数字/下划线/连字符都算合法标签字符。
 */
function extractTags(text: string): string[] {
  const tags = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^#{1,6}\s/.test(line)) continue;  // 标题行跳过
    const re = /(^|[\s，。；、,.;:：!！?？(（[【])#([\p{L}\p{N}_-]{1,24})/gu;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) tags.add(m[2].toLowerCase());
  }
  return [...tags];
}

/** 提取 markdown 链接目标（只保留 .md）。 */
function extractLinks(text: string): string[] {
  const out: string[] = [];
  const re = /\[[^\]]*\]\(([^)\s]+\.md)(?:#[^)]*)?\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m[1]);
  return out;
}

/** 把链接目标解析成相对于 memory 根目录的 node id（形如 scope/topics/x.md）。 */
function resolveLink(fromId: string, target: string): string | null {
  const clean = target.trim().replace(/^<|>$/g, "");
  if (!clean || /^[a-z]+:\/\//i.test(clean)) return null;  // 外链忽略
  if (clean.startsWith("/")) return clean.slice(1);
  const fromDir = posix.dirname(fromId);
  const joined = posix.normalize(posix.join(fromDir, clean));
  return joined.startsWith("..") ? null : joined;
}

function sizeOf(file: string): number {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
}

function mtimeOf(file: string): number {
  try {
    return Math.round(statSync(file).mtimeMs);
  } catch {
    return 0;
  }
}

/**
 * 扫描记忆目录，生成图谱。
 * @param memoryRoot 记忆根目录（.../memory）
 */
export function buildMemoryGraph(memoryRoot: string): MemoryGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const empty = { scopes: 0, files: 0, links: 0, tags: 0 };
  if (!existsSync(memoryRoot)) {
    return { nodes, edges, dir: memoryRoot, empty: true, stats: empty };
  }

  let scopes: string[] = [];
  try {
    scopes = readdirSync(memoryRoot, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    return { nodes, edges, dir: memoryRoot, empty: true, stats: empty };
  }

  // 每篇页面的正文，供后面的关系推导复用。
  const bodies = new Map<string, string>();
  const fileCount = { n: 0 };

  for (const scope of scopes) {
    const scopeDir = join(memoryRoot, scope);
    const hubId = `scope:${scope}`;
    nodes.push({
      id: hubId, label: scope, type: "scope", scope, size: 0, degree: 0,
      mtime: mtimeOf(scopeDir),
    });

    const addPage = (file: string, id: string, type: "core" | "topic", labelFallback: string) => {
      let text = "";
      try {
        text = readFileSync(file, "utf8");
      } catch {
        text = "";
      }
      bodies.set(id, text);
      fileCount.n += 1;
      const heading = firstHeading(text);
      nodes.push({
        id,
        label: heading || labelFallback,
        type,
        scope,
        size: sizeOf(file),
        degree: 0,
        summary: heading,
        mtime: mtimeOf(file),
        tags: extractTags(text),
      });
      edges.push({ source: hubId, target: id, kind: type === "core" ? "scope-core" : "scope-topic" });
    };

    const coreFile = join(scopeDir, "core.md");
    if (existsSync(coreFile)) addPage(coreFile, `${scope}/core.md`, "core", "core");

    const topicsDir = join(scopeDir, "topics");
    if (existsSync(topicsDir)) {
      let files: string[] = [];
      try {
        files = readdirSync(topicsDir).filter((f) => f.toLowerCase().endsWith(".md")).sort();
      } catch {
        files = [];
      }
      for (const file of files) {
        const topic = file.replace(/\.md$/i, "");
        addPage(join(topicsDir, file), `${scope}/topics/${file}`, "topic", topic);
      }
    }
  }

  // -- 显式链接边 ---------------------------------------------------------
  const nodeIds = new Set(nodes.map((n) => n.id));
  const linkSeen = new Set<string>();
  let linkCount = 0;
  for (const [from, text] of bodies) {
    for (const raw of extractLinks(text)) {
      const to = resolveLink(from, raw);
      if (!to || !nodeIds.has(to) || to === from) continue;
      const key = `${from}->${to}`;
      if (linkSeen.has(key)) continue;
      linkSeen.add(key);
      edges.push({ source: from, target: to, kind: "link" });
      linkCount += 1;
    }
  }

  // -- 共享标签边 ---------------------------------------------------------
  // 同一标签下的页面两两相连；一个标签最多连 8 条边，避免大标签把图糊成毛球。
  const byTag = new Map<string, string[]>();
  for (const n of nodes) {
    for (const tag of n.tags ?? []) {
      const list = byTag.get(tag) ?? [];
      list.push(n.id);
      byTag.set(tag, list);
    }
  }
  let tagCount = 0;
  const tagSeen = new Set<string>();
  for (const [, ids] of byTag) {
    if (ids.length < 2) continue;
    const limit = Math.min(ids.length - 1, 8);
    for (let i = 0; i < ids.length && tagCount < 400; i += 1) {
      for (let j = i + 1; j <= i + limit && j < ids.length; j += 1) {
        const key = ids[i] < ids[j] ? `${ids[i]}|${ids[j]}` : `${ids[j]}|${ids[i]}`;
        if (tagSeen.has(key) || linkSeen.has(`${ids[i]}->${ids[j]}`) || linkSeen.has(`${ids[j]}->${ids[i]}`)) continue;
        tagSeen.add(key);
        edges.push({ source: ids[i], target: ids[j], kind: "tag" });
        tagCount += 1;
      }
    }
  }

  // -- 度数统计 -----------------------------------------------------------
  const degree = new Map<string, number>();
  for (const e of edges) {
    degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
    degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
  }
  for (const n of nodes) n.degree = degree.get(n.id) ?? 0;

  return {
    nodes,
    edges,
    dir: memoryRoot,
    empty: nodes.length === 0,
    stats: { scopes: scopes.length, files: fileCount.n, links: linkCount, tags: tagCount },
  };
}
