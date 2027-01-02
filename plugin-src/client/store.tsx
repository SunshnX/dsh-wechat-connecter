// 全局状态与数据动作：所有 RPC 调用、轮询、配置保存集中在这里；
// 各 tab 只消费本 store 做展示，新增/调整界面不用碰状态逻辑。

import * as React from "react";
import {
  Api,
  type Config,
  type LogLine,
  type ModelListResult,
  type SessionBinding,
  type WorkspaceInfo,
  type GraphNode,
  type GraphEdge,
  type LoreList,
  type UpdateChannel,
  type SendTaskRecord,
} from "./api";
import { usePoll } from "./ui";

// 日志缓存放在模块级：切 tab 卸载/重挂后仍保留已拉到的日志，不会闪空。
const logCache: { logs: LogLine[]; lastSeq: number } = { logs: [], lastSeq: -1 };

function mergeLogs(existing: LogLine[], incoming: LogLine[]): LogLine[] {
  const bySeq = new Map<number, LogLine>();
  for (const l of existing) bySeq.set(l.seq, l);
  for (const l of incoming) bySeq.set(l.seq, l);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-500);
}

export type TabKey = "connection" | "chat" | "persona" | "memory" | "automation";

export function useWechatStore(api: Api) {
  const [status, setStatus] = React.useState<"stopped" | "starting" | "running" | "error">("stopped");
  const [lastError, setLastError] = React.useState("");
  const [config, setConfig] = React.useState<Config | null>(null);
  const [logs, setLogs] = React.useState<LogLine[]>(logCache.logs);
  const lastSeqRef = React.useRef<number>(logCache.lastSeq);
  const [autoScroll, setAutoScroll] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const logBox = React.useRef<HTMLDivElement | null>(null);

  const [depsInstalling, setDepsInstalling] = React.useState(false);
  const [depsInfo, setDepsInfo] = React.useState<any>(null);
  const [depsProgress, setDepsProgress] = React.useState<{ percent: number; phase: string; line: string; done: boolean } | null>(null);
  const [upgradeInfo, setUpgradeInfo] = React.useState<any>(null);

  const [updateResult, setUpdateResult] = React.useState<any>(null);
  const [updateChannel, setUpdateChannel] = React.useState<UpdateChannel>("prerelease");
  const [updating, setUpdating] = React.useState(false);
  const [updateProgress, setUpdateProgress] = React.useState<{ percent: number; phase: string; line: string; done: boolean } | null>(null);
  const [updateNotice, setUpdateNotice] = React.useState<{ ok: boolean; message: string } | null>(null);

  const [sessions, setSessions] = React.useState<SessionBinding[]>([]);
  const [models, setModels] = React.useState<ModelListResult | null>(null);
  const [workspaceInfo, setWorkspaceInfo] = React.useState<WorkspaceInfo | null>(null);
  const [workspaceInput, setWorkspaceInput] = React.useState("");
  const [workspaceNotice, setWorkspaceNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [graphData, setGraphData] = React.useState<{ nodes: GraphNode[]; edges: GraphEdge[]; empty: boolean } | null>(null);
  const [graphLoading, setGraphLoading] = React.useState(false);
  const [voiceCred, setVoiceCred] = React.useState<{ available: boolean; source: string }>({ available: false, source: "none" });

  const [loreList, setLoreList] = React.useState<LoreList | null>(null);
  const [presetInfo, setPresetInfo] = React.useState<{
    available: boolean;
    presets: Array<{ id: string; name: string; description?: string; broken?: boolean }>;
  } | null>(null);
  const [memesStatus, setMemesStatus] = React.useState<{
    downloading: boolean;
    progress: { percent: number; phase: string; line: string; done: boolean } | null;
  }>({ downloading: false, progress: null });

  const [sendTasks, setSendTasks] = React.useState<SendTaskRecord[]>([]);

  const refreshStatus = React.useCallback(async () => {
    try {
      const s = await api.status();
      setStatus(s.status);
      setLastError(s.lastError);
      setConfig(s.config);
      setDepsInstalling(s.depsInstalling);
      setDepsProgress(s.depsProgress ?? null);
      if (s.upgradeState) setUpgradeInfo(s.upgradeState);
      if (s.upgradeResult && !s.depsInstalling) {
        setNotice({ kind: s.upgradeResult.ok ? "success" : "error", text: s.upgradeResult.message });
      }
      setUpdating(Boolean(s.updating));
      setUpdateProgress(s.updateProgress ?? null);
      setMemesStatus({ downloading: Boolean(s.memesDownloading), progress: s.memesProgress ?? null });
      if (s.updateResult && !s.updating) setUpdateNotice(s.updateResult);
      if (s.depsResult && !s.depsInstalling) setDepsInfo(s.depsResult);
    } catch {
      /* transient */
    }
  }, [api]);

  const refreshLogs = React.useCallback(async () => {
    try {
      const r = await api.logs(lastSeqRef.current);
      if (r.logs.length > 0) {
        const merged = mergeLogs(logCache.logs, r.logs);
        logCache.logs = merged;
        logCache.lastSeq = r.lastSeq;
        lastSeqRef.current = r.lastSeq;
        setLogs(merged);
      }
    } catch {
      /* transient */
    }
  }, [api]);

  React.useEffect(() => {
    void refreshStatus();
    void api.listSessions().then(setSessions).catch(() => undefined);
    void api.listModels().then(setModels).catch(() => undefined);
    void api.workspaceInfo().then((info) => {
      setWorkspaceInfo(info);
      setWorkspaceInput(info.custom);
    }).catch(() => undefined);
  }, [api, refreshStatus]);

  usePoll(refreshStatus, updating || depsInstalling ? 500 : 2000);
  usePoll(refreshLogs, 1000);

  const refreshGraph = React.useCallback(() => {
    setGraphLoading(true);
    void api.memoryGraph()
      .then((g) => setGraphData({ nodes: g.nodes ?? [], edges: g.edges ?? [], empty: Boolean(g.empty) }))
      .catch(() => setGraphData({ nodes: [], edges: [], empty: true }))
      .finally(() => setGraphLoading(false));
  }, [api]);

  const refreshVoiceCred = React.useCallback(() => {
    void api.voiceCredential()
      .then((s) => setVoiceCred({ available: Boolean(s.available), source: String(s.source ?? "none") }))
      .catch(() => setVoiceCred({ available: false, source: "none" }));
  }, [api]);

  const refreshLore = React.useCallback(() => {
    void api.loreList().then(setLoreList).catch(() => setLoreList(null));
  }, [api]);

  const refreshPresets = React.useCallback(() => {
    if (presetInfo) return;
    api.agentPresets()
      .then((r) => setPresetInfo(r))
      .catch(() => setPresetInfo({ available: false, presets: [] }));
  }, [api, presetInfo]);

  const refreshSendTasks = React.useCallback(() => {
    void api.sendTasks().then((r) => setSendTasks(r.tasks ?? [])).catch(() => undefined);
  }, [api]);

  // 日志自动滚动：layoutEffect + 双 rAF，确保新行排版完成后再贴底。
  React.useLayoutEffect(() => {
    const box = logBox.current;
    if (!box || !autoScroll) return;
    const stick = () => { box.scrollTop = box.scrollHeight; };
    stick();
    const raf1 = requestAnimationFrame(() => {
      stick();
      requestAnimationFrame(stick);
    });
    return () => cancelAnimationFrame(raf1);
  }, [logs, autoScroll]);

  const run = React.useCallback((fn: () => Promise<any>) => {
    setBusy(true);
    setNotice(null);
    return fn()
      .then((result) => {
        setNotice({ kind: "success", text: result?.message ?? "完成" });
        void refreshStatus();
      })
      .catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) }))
      .finally(() => setBusy(false));
  }, [refreshStatus]);

  const patch = React.useCallback((p: Partial<Config>, voiceApiKey?: string | null) => {
    const req = voiceApiKey === undefined ? api.setConfig(p) : api.setConfig(p, voiceApiKey);
    return req.then((next) => {
      setConfig(next);
      return next;
    });
  }, [api]);

  const clearLogs = React.useCallback(() => {
    logCache.logs = [];
    setLogs([]);
  }, []);

  return {
    api,
    status, lastError, config, setConfig, logs, setLogs, clearLogs, autoScroll, setAutoScroll, logBox, lastSeqRef,
    busy, notice, setNotice, run, patch,
    depsInstalling, depsInfo, setDepsInfo, depsProgress, upgradeInfo, setUpgradeInfo,
    updateResult, setUpdateResult, updateChannel, setUpdateChannel, updating, updateProgress, setUpdateProgress, updateNotice, setUpdateNotice,
    sessions, setSessions, models, workspaceInfo, setWorkspaceInfo, workspaceInput, setWorkspaceInput, workspaceNotice, setWorkspaceNotice,
    graphData, graphLoading, refreshGraph,
    voiceCred, refreshVoiceCred,
    loreList, refreshLore, presetInfo, refreshPresets,
    memesStatus, sendTasks, refreshSendTasks,
    refreshStatus, refreshLogs,
  };
}

export type WechatStore = ReturnType<typeof useWechatStore>;

export const StoreContext = React.createContext<WechatStore | null>(null);

export function useWechat(): WechatStore {
  const store = React.useContext(StoreContext);
  if (!store) throw new Error("WechatStore missing");
  return store;
}
