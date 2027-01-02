// 按对端生效策略 + 工作区有效性判定（纯逻辑，方便单测）。
//
// 合并顺序：全局配置 → config.peers[peerId] 覆盖。所有覆盖项都在宿主侧生效，
// 不改桥接；对端暂停只是忽略消息，会话绑定与历史保留。

import { statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import type { PeerOverride, WechatConnecterConfig } from "./config";

export interface EffectivePeerPolicy {
  paused: boolean;
  sendImages: boolean;
  memoryEnabled: boolean;
  momentsEnabled: boolean;
  replyStrategy: "always" | "mention";
}

/** 计算某对端最终生效的策略（全局默认 → 按对端覆盖）。 */
export function resolvePeerPolicy(config: WechatConnecterConfig, peerId: string): EffectivePeerPolicy {
  const o: PeerOverride =
    (config.peers && typeof config.peers === "object" ? config.peers[peerId] : undefined) ?? {};
  return {
    paused: o.paused === true,
    sendImages: o.sendImages !== undefined ? Boolean(o.sendImages) : config.media?.sendImages !== false,
    memoryEnabled: o.memoryEnabled !== undefined ? Boolean(o.memoryEnabled) : config.memory?.enabled !== false,
    momentsEnabled: o.momentsEnabled !== undefined ? Boolean(o.momentsEnabled) : config.moments?.enabled !== false,
    replyStrategy: o.replyStrategy === "mention" || o.replyStrategy === "always" ? o.replyStrategy : (config.private?.replyStrategy ?? "always"),
  };
}

export interface WorkspaceStatus {
  configured: string;
  configuredValid: boolean;
  effective: string;
  fallback: boolean;
  reason: "default" | "custom" | "not-absolute" | "invalid-dir";
  default: string;
}

function defaultIsDir(p: string): boolean {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/**
 * 工作区判定：
 * - 空 → 默认目录（有效）；
 * - 非绝对路径 / 不存在 / 不是目录 → 回退默认目录并标记 fallback（不让新建会话失败）；
 * - 有效自定义目录 → 原样生效。
 */
export function evaluateWorkspace(
  customRaw: string,
  defaultDir: string,
  opts: { isAbsolute?: (p: string) => boolean; isDir?: (p: string) => boolean } = {},
): WorkspaceStatus {
  const isAbs = opts.isAbsolute ?? isAbsolute;
  const isDir = opts.isDir ?? defaultIsDir;
  const configured = String(customRaw ?? "").trim();
  if (!configured) {
    return { configured: "", configuredValid: true, effective: defaultDir, fallback: false, reason: "default", default: defaultDir };
  }
  if (!isAbs(configured)) {
    return { configured, configuredValid: false, effective: defaultDir, fallback: true, reason: "not-absolute", default: defaultDir };
  }
  const resolved = resolve(configured);
  if (!isDir(resolved)) {
    return { configured, configuredValid: false, effective: defaultDir, fallback: true, reason: "invalid-dir", default: defaultDir };
  }
  return { configured, configuredValid: true, effective: resolved, fallback: false, reason: "custom", default: defaultDir };
}
