// 诊断包与脱敏（纯函数，方便单测）。
//
// 默认导出「脱敏包」：版本 / 依赖状态 / 发送记录摘要（不含正文与对端昵称）/
// 配置脱敏副本（去掉 API Key、wxid 打码、人设正文与人设卡内容打码）。
// 只有显式勾选「包含日志原文」时才附带最近日志原文、发送记录的消息预览与明文对端。

import type { WechatConnecterConfig } from "./config";

/** 微信 id（wxid / 群 chatroom / 账号目录）打码：保留头尾便于对照日志，不暴露完整 id。 */
export function maskId(id: string): string {
  const raw = String(id ?? "").trim();
  if (!raw) return "";
  if (raw === "filehelper") return raw; // 文件传输助手是公共会话，不算隐私
  if (raw.length <= 6) return `${raw.slice(0, 1)}***`;
  if (raw.length <= 12) return `${raw.slice(0, 2)}***${raw.slice(-2)}`;
  return `${raw.slice(0, 4)}***${raw.slice(-3)}`;
}

/**
 * 配置脱敏副本：深拷贝后抹掉敏感字段。
 * - voice.apiKey 删除；
 * - account / ownerPeerId 打码；
 * - 人设卡正文（含旧版内嵌 cards）替换为占位符；
 * - group.perGroup 的群 wxid 与成员 wxid 打码。
 */
export function redactConfigForDiagnostics(cfg: WechatConnecterConfig | any): any {
  const copy = JSON.parse(JSON.stringify(cfg ?? {}));
  if (copy.voice && typeof copy.voice === "object") {
    delete copy.voice.apiKey;
  }
  if (typeof copy.account === "string" && copy.account) copy.account = maskId(copy.account);
  if (typeof copy.ownerPeerId === "string" && copy.ownerPeerId) copy.ownerPeerId = maskId(copy.ownerPeerId);
  if (copy.persona && typeof copy.persona === "object") {
    const cards: Record<string, string> = {};
    for (const name of Object.keys(copy.persona.cards ?? {})) cards[name] = "<omitted>";
    copy.persona = { active: copy.persona.active ?? "", cards };
  }
  const perGroup = copy.group?.perGroup;
  if (perGroup && typeof perGroup === "object") {
    const masked: Record<string, any> = {};
    for (const [peer, rawRule] of Object.entries(perGroup)) {
      const rule = JSON.parse(JSON.stringify(rawRule ?? {}));
      if (rule.members && typeof rule.members === "object") {
        const mm: Record<string, any> = {};
        for (const [member, value] of Object.entries(rule.members)) mm[maskId(member)] = value;
        rule.members = mm;
      }
      masked[maskId(peer)] = rule;
    }
    copy.group.perGroup = masked;
  }
  return copy;
}

export interface DiagnosticsSendTask {
  id: string;
  peer: string;
  peerName?: string;
  kind?: string;
  startedAt: number;
  doneAt?: number;
  elapsedMs?: number;
  state: string;
  receipt?: string;
  stage?: string;
  detail?: string;
  textPreview?: string;
  textLength?: number;
  bubbles?: number;
}

export interface DiagnosticsInput {
  pluginVersion: string;
  platform: string;
  arch: string;
  node: string;
  bridge: { status: string; lastError: string };
  deps?: any | null;
  workspace?: { configured: boolean; effective: string } | null;
  config: WechatConnecterConfig;
  sendTasks: DiagnosticsSendTask[];
  logs?: Array<{ seq: number; time: number; level: string; text: string }>;
  includeLogs: boolean;
  now?: number;
}

/** 组装诊断报告对象（写盘由调用方负责）。 */
export function buildDiagnosticsReport(input: DiagnosticsInput): any {
  const now = input.now ?? Date.now();
  const includeLogs = Boolean(input.includeLogs);
  const tasks = (input.sendTasks ?? []).map((t) => {
    const base: any = {
      id: t.id,
      kind: t.kind ?? "reply",
      startedAt: t.startedAt,
      doneAt: t.doneAt,
      elapsedMs: t.elapsedMs,
      state: t.state,
      receipt: t.receipt,
      stage: t.stage,
      bubbles: t.bubbles,
      textLength: t.textLength,
      peer: maskId(t.peer),
    };
    if (includeLogs) {
      base.peer = t.peer;
      base.peerName = t.peerName ?? "";
      base.detail = t.detail ?? "";
      base.textPreview = t.textPreview ?? "";
    }
    return base;
  });
  const deps = input.deps
    ? {
        ok: Boolean(input.deps.ok),
        message: String(input.deps.message ?? ""),
        wechatautoInstalled: Boolean(input.deps.wechatautoInstalled),
        wechatautoVersion: String(input.deps.wechatautoVersion ?? ""),
      }
    : null;
  const report: any = {
    schema: 1,
    generatedAt: new Date(now).toISOString(),
    plugin: {
      version: input.pluginVersion,
      platform: input.platform,
      arch: input.arch,
      node: input.node,
    },
    bridge: { status: input.bridge.status, lastError: input.bridge.lastError },
    deps,
    workspace: input.workspace
      ? { configured: Boolean(input.workspace.configured), effective: includeLogs ? input.workspace.effective : (input.workspace.configured ? "<configured>" : "<default>") }
      : null,
    config: redactConfigForDiagnostics(input.config),
    sendTasks: tasks,
    includesLogs: includeLogs,
  };
  if (includeLogs) {
    report.logs = (input.logs ?? []).map((l) => ({ seq: l.seq, time: l.time, level: l.level, text: l.text }));
  }
  return report;
}
