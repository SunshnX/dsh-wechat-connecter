// 记忆图谱数据：把 memory 目录里的文件结构转成 nodes / edges。
//
// 我们的记忆存储是两层：memory/<scope>/{core.md, topics/<topic>.md}。
// 图谱按「作用域 = 星系、文件 = 节点」来投影：
// - 每个 scope 一个 hub 节点（type=scope）
// - core.md 一个节点（type=core）
// - 每个 topic 一个节点（type=topic）
// 边：hub→core、hub→topic（同属一个作用域），外加 topic 之间的共现关系（弱）。
//
// 只读、无依赖、失败降级为空图，绝不抛异常拖垮面板。

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface GraphNode {
  id: string;
  label: string;
  /** scope | core | topic */
  type: string;
  /** 所属作用域（global 或微信对端） */
  scope: string;
  /** 字节数，用于节点大小 */
  size: number;
  /** 主题文件的首行摘要（可选） */
  summary?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  /** scope-core | scope-topic | topic-topic */
  kind: string;
}

export interface MemoryGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  dir: string;
  empty: boolean;
}

/** 读取 markdown 的第一个非空标题行作为摘要。 */
function firstHeading(text: string): string {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) return line.replace(/^#+\s*/, "").slice(0, 40);
    return line.slice(0, 40);
  }
  return "";
}

function sizeOf(file: string): number {
  try {
    return statSync(file).size;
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
  if (!existsSync(memoryRoot)) {
    return { nodes, edges, dir: memoryRoot, empty: true };
  }

  let scopes: string[] = [];
  try {
    scopes = readdirSync(memoryRoot, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    return { nodes, edges, dir: memoryRoot, empty: true };
  }

  for (const scope of scopes) {
    const scopeDir = join(memoryRoot, scope);
    const hubId = `scope:${scope}`;
    nodes.push({ id: hubId, label: scope, type: "scope", scope, size: 0 });

    // core.md
    const coreFile = join(scopeDir, "core.md");
    if (existsSync(coreFile)) {
      let summary = "";
      try {
        summary = firstHeading(readFileSync(coreFile, "utf8"));
      } catch {
        /* ignore */
      }
      const id = `${scope}/core.md`;
      nodes.push({ id, label: summary || "core", type: "core", scope, size: sizeOf(coreFile), summary });
      edges.push({ source: hubId, target: id, kind: "scope-core" });
    }

    // topics/*.md
    const topicsDir = join(scopeDir, "topics");
    if (existsSync(topicsDir)) {
      let files: string[] = [];
      try {
        files = readdirSync(topicsDir).filter((f) => f.toLowerCase().endsWith(".md")).sort();
      } catch {
        files = [];
      }
      const topicIds: string[] = [];
      for (const file of files) {
        const full = join(topicsDir, file);
        let summary = "";
        try {
          summary = firstHeading(readFileSync(full, "utf8"));
        } catch {
          /* ignore */
        }
        const topic = file.replace(/\.md$/i, "");
        const id = `${scope}/topics/${file}`;
        nodes.push({ id, label: summary || topic, type: "topic", scope, size: sizeOf(full), summary });
        edges.push({ source: hubId, target: id, kind: "scope-topic" });
        topicIds.push(id);
      }
      // 同一作用域内主题之间的弱关联（环形），让球体有结构而不是纯星形。
      for (let i = 0; i < topicIds.length; i += 1) {
        const next = topicIds[(i + 1) % topicIds.length];
        if (topicIds.length > 2 && topicIds[i] !== next) {
          edges.push({ source: topicIds[i], target: next, kind: "topic-topic" });
        }
      }
    }
  }

  return { nodes, edges, dir: memoryRoot, empty: nodes.length === 0 };
}
