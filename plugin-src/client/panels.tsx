// Browser half — combined management page (bridge + persona + model).

import * as React from "react";
import { Api, type Config, type LogLine, type ModelListResult, type SessionBinding, type WorkspaceInfo, type GraphNode, type GraphEdge, type LoreList, type MomentPreview, type UpdateChannel, type GroupColdStartConfig, type GroupRuleConfig, type GroupMemberOverrideConfig, type SendTaskRecord, type SendTestResult, type DiagExportResult, type PeerOverrideConfig } from "./api";
import { MemoryGraph3D } from "./graph3d";

const h = React.createElement;

// ---------------------------------------------------------------------------
// Module-level log cache: survives tab switches (component unmount/remount),
// so the log feed keeps polling and never blanks out when navigating away.
// ---------------------------------------------------------------------------
const logCache: { logs: LogLine[]; lastSeq: number } = { logs: [], lastSeq: -1 };

function mergeLogs(existing: LogLine[], incoming: LogLine[]): LogLine[] {
  const bySeq = new Map<number, LogLine>();
  for (const l of existing) bySeq.set(l.seq, l);
  for (const l of incoming) bySeq.set(l.seq, l);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-500);
}

function sendReceiptLabel(state: string): string {
  switch (state) {
    case "confirmed": return "已确认";
    case "sent": return "已发送";
    case "unconfirmed": return "待核对";
    case "failed": return "失败";
    case "generating": return "生成中";
    case "sending": return "发送中";
    case "queued": return "排队中";
    default: return state || "未知";
  }
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------
const CSS = `
.wc-mainPanel{box-sizing:border-box;height:100%;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:28px clamp(24px,4vw,48px) 48px}
.wc-mainPanel>*{width:100%;max-width:960px}
.wc-root{display:flex;flex-direction:column;gap:16px;font-size:13px;color:var(--dsw-alias-label-primary,#e6e6e6);width:100%;max-width:760px}
.wc-root *{box-sizing:border-box;min-width:0}
.wc-card{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:12px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.02))}
.wc-card-title{display:flex;align-items:center;gap:8px;margin:0;font-size:14px;font-weight:600;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.06))}
.wc-hint{font-size:12px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin:0;line-height:1.6}
.wc-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.wc-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-autoscroll{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--dsw-alias-label-secondary,#c9c9c9);cursor:pointer}

.wc-btn{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#e6e6e6);border-radius:8px;padding:7px 16px;font:inherit;font-size:13px;line-height:1.4;cursor:pointer;transition:all .15s}
.wc-btn:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-btn:disabled{opacity:.45;cursor:default}
.wc-btn-primary{border-color:var(--dsw-alias-state-business-primary,#3964fe);background:var(--dsw-alias-state-business-primary,#3964fe);color:#fff}
.wc-btn-primary:hover:not(:disabled){opacity:.9}
.wc-btn-danger{border-color:transparent;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding:5px 10px}
.wc-btn-danger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary,#f85149);background:rgba(248,81,73,.08)}

.wc-badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;padding:2px 10px;border-radius:999px;line-height:1.6}
.wc-badge::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.wc-badge-stopped{color:var(--dsw-alias-label-tertiary,#8a8a8a);background:rgba(138,138,138,.12)}
.wc-badge-starting{color:#4a9eff;background:rgba(74,158,255,.12)}
.wc-badge-running{color:var(--dsw-alias-state-success-primary,#3fb950);background:rgba(63,185,80,.12)}
.wc-badge-error{color:var(--dsw-alias-state-error-primary,#f85149);background:rgba(248,81,73,.12)}

/* 开关 */
.wc-switch{position:relative;display:inline-block;width:38px;height:22px;flex-shrink:0;cursor:pointer}
.wc-switch input{opacity:0;width:0;height:0}
.wc-slider{position:absolute;top:0;left:0;right:0;bottom:0;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.08));border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));border-radius:999px;transition:.2s}
.wc-slider::before{content:"";position:absolute;height:16px;width:16px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s}
.wc-switch input:checked + .wc-slider{background:var(--dsw-alias-state-business-primary,#3964fe);border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-switch input:checked + .wc-slider::before{transform:translateX(16px)}

/* 设置行 */
.wc-setting{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:7px 0}
.wc-setting-disabled{opacity:.55}
.wc-setting-disabled .wc-setting-title{color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.wc-switch-disabled{cursor:not-allowed;filter:grayscale(.6)}
.wc-key-state{margin-left:8px;font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace}
.wc-input-group{display:flex;align-items:center;gap:8px;width:100%}
.wc-input-group>.wc-input{flex:1 1 auto;min-width:0}
.wc-input-group>.wc-btn{flex:0 0 auto;white-space:nowrap}
.wc-setting-info{display:flex;flex-direction:column;gap:2px}
.wc-setting-title{font-size:13px;line-height:1.5}
.wc-setting-desc{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);line-height:1.5}

/* 表单字段 */
.wc-field{display:flex;flex-direction:column;gap:6px;flex:1;min-width:180px}
.wc-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));border-radius:8px;overflow:hidden;width:fit-content}
.wc-seg-item{padding:6px 16px;font-size:12px;background:transparent;border:0;color:var(--dsw-alias-label-secondary,#c9c9c9);cursor:pointer;transition:background .15s,color .15s}
.wc-seg-item:hover{background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.06))}
.wc-seg-item+.wc-seg-item{border-left:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14))}
.wc-seg-active{background:var(--dsw-alias-bg-accent,#4c8bf5);color:#fff;font-weight:600}
.wc-graph{display:flex;flex-direction:column;border-radius:10px;background:radial-gradient(circle at 50% 45%,rgba(76,139,245,.12),rgba(0,0,0,.20));overflow:hidden;position:relative}
.wc-graph-legend{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);border-top:1px solid rgba(255,255,255,.06)}
.wc-graph-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:middle}
.wc-graph-wrap{display:flex;flex-direction:column;gap:8px}
.wc-graph-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-graph-search{flex:1;min-width:140px;background:rgba(255,255,255,.04);border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));border-radius:8px;padding:6px 10px;font-size:12px;color:var(--dsw-alias-label-primary,#e6e6e6);outline:none}
.wc-graph-search:focus{border-color:rgba(90,162,255,.5)}
.wc-graph-stats{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);white-space:nowrap}
.wc-legend-item{display:inline-flex;align-items:center;border:0;background:transparent;color:inherit;font:inherit;font-size:11px;padding:2px 6px;border-radius:6px;cursor:pointer}
.wc-legend-item:hover{background:rgba(255,255,255,.06)}
.wc-legend-off{opacity:.35;text-decoration:line-through}
.wc-graph-detail{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:rgba(255,255,255,.03)}
.wc-graph-detail-head{display:flex;align-items:center;gap:8px;font-size:12px}
.wc-graph-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0}
.wc-graph-detail-kind{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding:1px 6px;border-radius:5px;background:rgba(255,255,255,.07)}
.wc-graph-detail-body{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:11px;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-graph-path{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:#7cb8ff;background:rgba(90,162,255,.1);padding:2px 7px;border-radius:5px;word-break:break-all}
.wc-link{color:var(--dsw-alias-label-accent,#5aa2ff);text-decoration:none;border-bottom:1px dashed rgba(90,162,255,.45);word-break:break-all}
.wc-link:hover{color:#7cb8ff;border-bottom-style:solid}
.wc-progress{display:flex;flex-direction:column;gap:6px;margin:2px 0 4px}
.wc-progress-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-progress-pct{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-primary,#e6e6e6)}
.wc-progress-track{height:6px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;position:relative}
.wc-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#4c8bf5,#6aa8ff);transition:width .25s ease}
.wc-progress-ok{background:linear-gradient(90deg,#2ea043,#57c96a)}
.wc-progress-bad{background:linear-gradient(90deg,#d1453b,#f0705f)}
.wc-progress-indeterminate{width:35%!important;animation:wc-indeterminate 1.1s ease-in-out infinite}
@keyframes wc-indeterminate{0%{transform:translateX(-100%)}100%{transform:translateX(320%)}}
.wc-progress-line{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-input,.wc-select,.wc-textarea{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#e6e6e6);border-radius:8px;padding:7px 11px;font:inherit;font-size:13px;width:100%;transition:border-color .15s}
.wc-input:focus,.wc-select:focus,.wc-textarea:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-select{appearance:none;cursor:pointer}
.wc-textarea{min-height:150px;resize:vertical;font-family:ui-monospace,Consolas,monospace;font-size:12px;line-height:1.7}

/* 日志：固定深色底 + 固定浅色字，不随主题变化（浅色主题下继承浅色字会看不见） */
.wc-log{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));background:#0d1117;color:#c9d1d9;border-radius:10px;padding:10px 12px;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.6;height:280px;overflow:auto;white-space:pre-wrap;word-break:break-all}
.wc-log-line{display:block;color:#c9d1d9}
.wc-log-time{color:#6e7681;margin-right:8px}
.wc-log .error{color:#ff7b72}
.wc-log .warn{color:#d29922}

/* 会话绑定 */
.wc-sessions{display:flex;flex-direction:column;gap:8px}
.wc-session-row{display:flex;align-items:center;gap:10px;font-size:12px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:8px;padding:8px 12px}
.wc-session-peer{font-family:ui-monospace,Consolas,monospace;font-weight:600}
.wc-session-id{color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace;font-size:11px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* 人设卡 */
.wc-persona-card{display:flex;align-items:center;gap:12px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:10px;padding:10px 14px}
.wc-persona-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.wc-persona-title{display:flex;align-items:center;gap:8px}
.wc-persona-name{font-weight:600;font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-divider{height:1px;background:var(--dsw-alias-border-l2,rgba(255,255,255,.1));margin:6px 0}
.wc-persona-preview{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-persona-actions{display:flex;align-items:center;gap:4px;flex-shrink:0}

.wc-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#f85149)}
.wc-success{font-size:12px;color:var(--dsw-alias-state-success-primary,#3fb950)}

/* 顶栏分段 tab（对齐壁纸引擎风格） */
.wc-tabs{display:flex;align-items:center;gap:4px;background:var(--dsw-alias-bg-layer-2,rgba(20,22,27,.92));border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08));border-radius:10px;padding:4px;overflow-x:auto;position:sticky;top:0;z-index:30;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 4px 12px rgba(0,0,0,.18)}
.wc-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#c9c9c9);font:inherit;font-size:13px;padding:7px 16px;border-radius:7px;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0}
.wc-tab:hover{color:var(--dsw-alias-label-primary,#e6e6e6);background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.05))}
.wc-tab-active{background:var(--dsw-alias-bg-layer-4,rgba(255,255,255,.12));color:var(--dsw-alias-label-primary,#e6e6e6);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.wc-pane{display:flex;flex-direction:column;gap:16px}

/* 依赖安装进度 */
.wc-progress-wrap{display:flex;flex-direction:column;gap:6px;margin-top:4px}
.wc-progress-track{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.08));overflow:hidden}
.wc-progress-fill{height:100%;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3964fe);transition:width .25s}
.wc-progress-line{font-size:11px;font-family:ui-monospace,Consolas,monospace;color:var(--dsw-alias-label-tertiary,#8a8a8a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;

function injectCss() {
  const tagId = "dsh-wechat-connecter/main.css";
  if (typeof document !== "undefined" && !document.querySelector(`style[data-plugin-css="${tagId}"]`)) {
    const tag = document.createElement("style");
    tag.dataset.plugin = "dsh-wechat-connecter";
    tag.dataset.pluginCss = tagId;
    tag.textContent = CSS;
    document.head.appendChild(tag);
  }
}
injectCss();

function usePoll(cb: () => void, ms: number) {
  React.useEffect(() => {
    cb();
    const timer = setInterval(cb, ms);
    return () => clearInterval(timer);
  }, [cb, ms]);
}

function Switch(props: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return h(
    "label",
    { className: "wc-switch" + (props.disabled ? " wc-switch-disabled" : "") },
    h("input", {
      type: "checkbox",
      checked: props.checked,
      disabled: props.disabled,
      onChange: (e: any) => { if (!props.disabled) props.onChange(e.target.checked); },
    }),
    h("span", { className: "wc-slider" }),
  );
}

function SettingRow(props: { title: string; desc?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return h(
    "div",
    { className: "wc-setting" + (props.disabled ? " wc-setting-disabled" : ""), "aria-disabled": props.disabled || undefined },
    h(
      "div",
      { className: "wc-setting-info" },
      h("div", { className: "wc-setting-title" }, props.title),
      props.desc ? h("div", { className: "wc-setting-desc" }, props.desc) : null,
    ),
    h(Switch, { checked: props.checked, disabled: props.disabled, onChange: props.onChange }),
  );
}

function fmtTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Unix 秒 → `今天 14:23` / `12-09 22:10`，诊断列表用。 */
function formatMomentTime(ts: number): string {
  if (!ts) return "未知时间";
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return sameDay ? `今天 ${hm}` : `${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}`;
}

function firstLine(md: string): string {
  const line = (md ?? "").split("\n").find((l) => l.trim() && !l.trim().startsWith("#"));
  return line ? line.trim().slice(0, 60) : "";
}

// ---------------------------------------------------------------------------
// Combined panel
// ---------------------------------------------------------------------------
export function WechatPanel(props: { api: Api }) {
  const { api } = props;

  // -- bridge state --
  const [status, setStatus] = React.useState<"stopped" | "starting" | "running" | "error">("stopped");
  const [lastError, setLastError] = React.useState("");
  const [config, setConfig] = React.useState<Config | null>(null);
  const [logs, setLogs] = React.useState<LogLine[]>(logCache.logs);
  const lastSeqRef = React.useRef<number>(logCache.lastSeq);
  const [autoScroll, setAutoScroll] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [depsInstalling, setDepsInstalling] = React.useState(false);
  const [depsInfo, setDepsInfo] = React.useState<any>(null);
  // wechatauto 升级/回退状态（含升级前备份信息）。
  const [upgradeInfo, setUpgradeInfo] = React.useState<any>(null);
  const [updateResult, setUpdateResult] = React.useState<any>(null);
  // 更新通道：stable=正式版（只取非预发布），prerelease=开发版（含预发布，默认）。
  const [updateChannel, setUpdateChannel] = React.useState<UpdateChannel>("prerelease");
  const [updating, setUpdating] = React.useState(false);
  const [updateProgress, setUpdateProgress] = React.useState<{ percent: number; phase: string; line: string; done: boolean } | null>(null);
  const [updateNotice, setUpdateNotice] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [sessions, setSessions] = React.useState<SessionBinding[]>([]);
  const [models, setModels] = React.useState<ModelListResult | null>(null);
  const [depsProgress, setDepsProgress] = React.useState<{ percent: number; phase: string; line: string; done: boolean } | null>(null);
  const [activeTab, setActiveTab] = React.useState<string>("bridge");
  const [accounts, setAccounts] = React.useState<string[]>([]);
  const [careTestPeer, setCareTestPeer] = React.useState("");
  const logBox = React.useRef<HTMLDivElement | null>(null);

  // -- workspace state --
  const [workspaceInfo, setWorkspaceInfo] = React.useState<WorkspaceInfo | null>(null);
  const [workspaceInput, setWorkspaceInput] = React.useState("");
  const [workspaceNotice, setWorkspaceNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [graphData, setGraphData] = React.useState<{ nodes: GraphNode[]; edges: GraphEdge[]; empty: boolean } | null>(null);
  const [graphLoading, setGraphLoading] = React.useState(false);
  // 语音凭据可用性：没有可用 Key 时开关禁用（手动填写后刷新）。
  const [voiceCred, setVoiceCred] = React.useState<{ available: boolean; source: string }>({ available: false, source: "none" });
  const [voiceNotice, setVoiceNotice] = React.useState<string | null>(null);
  // API Key 输入框的本地缓冲：服务端不回传明文，只有用户新输入时才发出去。
  const [voiceKeyInput, setVoiceKeyInput] = React.useState("");
  // 群聊规则（按群/按成员覆盖、静默、冷场开话题）
  const [groupEditPeer, setGroupEditPeer] = React.useState("");
  const [groupMembers, setGroupMembers] = React.useState<Array<{ username: string; name: string }>>([]);
  const [groupMembersLoading, setGroupMembersLoading] = React.useState(false);
  const [groupMembersError, setGroupMembersError] = React.useState("");
  const [groupNotice, setGroupNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  // 发送记录与诊断（v0.5.8）
  const [sendTasks, setSendTasks] = React.useState<SendTaskRecord[]>([]);
  const [onlyProblems, setOnlyProblems] = React.useState(false);
  const [sendTestBusy, setSendTestBusy] = React.useState(false);
  const [sendTestResult, setSendTestResult] = React.useState<SendTestResult | null>(null);
  const [sendNotice, setSendNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [diagIncludeLogs, setDiagIncludeLogs] = React.useState(false);
  const [diagBusy, setDiagBusy] = React.useState(false);
  const [diagResult, setDiagResult] = React.useState<DiagExportResult | null>(null);
  // 按对端覆盖（v0.5.9）与机器人昵称提示
  const [peerEditPeer, setPeerEditPeer] = React.useState("");
  const [peerNotice, setPeerNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [botNameNotice, setBotNameNotice] = React.useState<string | null>(null);
  // Agent 预设列表（DSH 0.3+；切到人设页时拉一次）
  const [presetInfo, setPresetInfo] = React.useState<{
    available: boolean;
    presets: Array<{ id: string; name: string; description?: string; broken?: boolean }>;
  } | null>(null);
  // 词库下载状态（进度由 status 轮询带回）
  const [memesStatus, setMemesStatus] = React.useState<{
    downloading: boolean;
    progress: { percent: number; phase: string; line: string; done: boolean } | null;
  }>({ downloading: false, progress: null });
  const [memesNotice, setMemesNotice] = React.useState<string | null>(null);
  // 朋友圈缓存预览（诊断）
  const [momentPreview, setMomentPreview] = React.useState<MomentPreview | null>(null);
  const [momentPreviewLoading, setMomentPreviewLoading] = React.useState(false);
  const [momentPreviewError, setMomentPreviewError] = React.useState<string | null>(null);

  // -- persona state --
  const [personaName, setPersonaName] = React.useState("");
  const [personaContent, setPersonaContent] = React.useState("");
  const [editing, setEditing] = React.useState<string | null>(null);
  const [personaNotice, setPersonaNotice] = React.useState<string | null>(null);
  const [personaError, setPersonaError] = React.useState<string | null>(null);
  const personaFileRef = React.useRef<HTMLInputElement | null>(null);
  // 人设 / 世界书（独立文件）与梗库状态
  const [loreKind, setLoreKind] = React.useState<"persona" | "worldbook">("persona");
  const [loreList, setLoreList] = React.useState<LoreList | null>(null);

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
      setMemesStatus({
        downloading: Boolean(s.memesDownloading),
        progress: s.memesProgress ?? null,
      });
      if (s.updateResult && !s.updating) setUpdateNotice(s.updateResult);
      // 安装依赖结束后宿主半会带最新 depsResult，直接用它刷新显示，
      // 不必再手动点「检查依赖」（另一台电脑装完仍显示未安装的问题）。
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

  // 记忆图谱：切到记忆 tab 时按需加载。
  const refreshGraph = React.useCallback(() => {
    setGraphLoading(true);
    void api.memoryGraph()
      .then((g) => setGraphData({ nodes: g.nodes ?? [], edges: g.edges ?? [], empty: Boolean(g.empty) }))
      .catch(() => setGraphData({ nodes: [], edges: [], empty: true }))
      .finally(() => setGraphLoading(false));
  }, [api]);
  React.useEffect(() => {
    if (activeTab === "memory") refreshGraph();
  }, [activeTab, refreshGraph]);

  // 语音凭据状态：切到回复页时刷新（config 已脱敏，直接看 voiceApiKeySet 即可）。
  const refreshVoiceCred = React.useCallback(() => {
    void api.voiceCredential()
      .then((s) => setVoiceCred({ available: Boolean(s.available), source: String(s.source ?? "none") }))
      .catch(() => setVoiceCred({ available: false, source: "none" }));
  }, [api]);
  React.useEffect(() => {
    if (activeTab === "reply") refreshVoiceCred();
  }, [activeTab, refreshVoiceCred, config?.voiceApiKeySet]);

  // 更新/装依赖进行中时加快轮询，让进度条走得顺；平时 2 秒足够。
  usePoll(refreshStatus, updating || depsInstalling ? 500 : 2000);
  usePoll(refreshLogs, 1000);

  // 发送记录：桥接 tab 打开时每 2 秒刷新。
  const refreshSendTasks = React.useCallback(() => {
    void api.sendTasks().then((r) => setSendTasks(r.tasks ?? [])).catch(() => undefined);
  }, [api]);
  React.useEffect(() => {
    if (activeTab !== "bridge") return;
    refreshSendTasks();
    const timer = setInterval(refreshSendTasks, 2000);
    return () => clearInterval(timer);
  }, [activeTab, refreshSendTasks]);

  // 实时日志自动滚动：用 layoutEffect + 双 rAF 确保 DOM 布局完成后再贴底，
  // 否则新行还没排版，scrollHeight 仍是旧值，滚到一半就停住了。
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

  // 人设 / 世界书列表：hooks 必须放在任何 early return 之前，
  // 否则 config 从 null 变成有值时 hooks 数量变化，React 会直接抛错、整块 UI 消失。
  const refreshLore = React.useCallback(() => {
    void api.loreList().then(setLoreList).catch(() => setLoreList(null));
  }, [api]);
  React.useEffect(() => {
    if (activeTab === "persona") refreshLore();
  }, [activeTab, refreshLore]);
  React.useEffect(() => {
    if (activeTab !== "persona" || presetInfo) return;
    api.agentPresets()
      .then((r) => setPresetInfo(r))
      .catch(() => setPresetInfo({ available: false, presets: [] }));
  }, [activeTab, presetInfo, api]);

  if (!config) return h("div", { className: "wc-root" }, h("p", { className: "wc-hint" }, "加载中…"));

  const run = (fn: () => Promise<any>) => {
    setBusy(true);
    setNotice(null);
    return fn()
      .then((result) => {
        setNotice({ kind: "success", text: result?.message ?? "完成" });
        void refreshStatus();
      })
      .catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) }))
      .finally(() => setBusy(false));
  };

  const patch = (p: Partial<Config>, voiceApiKey?: string | null) =>
    voiceApiKey === undefined ? api.setConfig(p).then(setConfig) : api.setConfig(p, voiceApiKey).then(setConfig);

  // -- 群聊规则（v0.5.7）：全局默认 + 按群 / 按成员覆盖 ------------------------
  const gcfg = config.group;
  const gDefaults: GroupColdStartConfig = {
    enabled: false,
    idleMinutes: 60,
    window: "09:00-23:00",
    minGapMinutes: 120,
    maxPerDay: 2,
    ...(gcfg.coldStart ?? {}),
  };
  const gPerGroup: Record<string, GroupRuleConfig> = gcfg.perGroup ?? {};
  const groupPeers = sessions.filter((s) => s.binding.peerType === "group" || s.peer.endsWith("@chatroom"));
  const saveGroupPatch = (p: Record<string, any>, okText?: string) => {
    setGroupNotice(null);
    return patch({ group: { ...config.group, ...p } } as any)
      .then(() => { if (okText) setGroupNotice({ kind: "success", text: okText }); })
      .catch((e: any) => setGroupNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const setGroupDefaults = (p: Record<string, any>) => { void saveGroupPatch(p); };
  const saveGroupRule = (peer: string, rule: GroupRuleConfig) =>
    saveGroupPatch({ perGroup: { ...gPerGroup, [peer]: rule } }, "已保存该群设置");
  const clearGroupRule = (peer: string) => {
    if (!window.confirm("清除该群的单独设置？清除后该群跟随全局群聊设置。")) return;
    const next = { ...gPerGroup };
    delete next[peer];
    saveGroupPatch({ perGroup: next }, "已清除该群单独设置");
  };
  const loadGroupMembers = (peer: string) => {
    setGroupMembers([]);
    setGroupMembersError("");
    setGroupMembersLoading(true);
    api.groupMembers(peer)
      .then((r) => setGroupMembers(r.members ?? []))
      .catch((e) => setGroupMembersError(String(e?.message ?? e)))
      .finally(() => setGroupMembersLoading(false));
  };
  const toggleGroupEditor = (peer: string) => {
    if (groupEditPeer === peer) { setGroupEditPeer(""); return; }
    setGroupEditPeer(peer);
    loadGroupMembers(peer);
  };
  const setMemberOverride = (peer: string, wxid: string, next: GroupMemberOverrideConfig | null) => {
    const rule = { ...(gPerGroup[peer] ?? {}) };
    const members = { ...(rule.members ?? {}) };
    if (next === null || (next.mode === "follow" && next.probability === undefined)) {
      delete members[wxid];
    } else {
      members[wxid] = next;
    }
    void saveGroupRule(peer, { ...rule, members });
  };
  const setOwnerPeer = (peer: string) => {
    setGroupNotice(null);
    api.setOwner(peer)
      .then((r) => {
        if (r?.config) setConfig(r.config);
        setGroupNotice({ kind: "success", text: r.ownerPeerId ? `已设为主人：${r.ownerPeerId}` : "已取消主人" });
        void refreshStatus();
      })
      .catch((e) => setGroupNotice({ kind: "error", text: String(e?.message ?? e) }));
  };

  const doSendTest = () => {
    if (!window.confirm("向微信「文件传输助手」发送一条带随机编号的测试消息？\n\n会真实发送一条消息，用于核对发送链路与回执。")) return;
    setSendNotice(null);
    setSendTestResult(null);
    setSendTestBusy(true);
    api.sendTest()
      .then((r) => { setSendTestResult(r); setSendNotice(null); refreshSendTasks(); })
      .catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) }))
      .finally(() => setSendTestBusy(false));
  };
  const doExportDiag = () => {
    setSendNotice(null);
    setDiagBusy(true);
    api.exportDiagnostics(diagIncludeLogs)
      .then((r) => {
        setDiagResult(r);
        setSendNotice({ kind: "success", text: `诊断包已导出：${r.path}` });
      })
      .catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) }))
      .finally(() => setDiagBusy(false));
  };

  // -- 按对端覆盖（v0.5.9）-----------------------------------------------------
  const peersCfg: Record<string, PeerOverrideConfig> = config.peers ?? {};
  const savePeerOverride = (peer: string, next: PeerOverrideConfig) => {
    const all: Record<string, PeerOverrideConfig> = { ...peersCfg };
    const cleaned: PeerOverrideConfig = {};
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined) (cleaned as any)[k] = v;
    }
    if (Object.keys(cleaned).length) all[peer] = cleaned;
    else delete all[peer];
    setPeerNotice(null);
    patch({ peers: all } as any)
      .then(() => setPeerNotice({ kind: "success", text: `已更新对端设置：${peer}` }))
      .catch((e: any) => setPeerNotice({ kind: "error", text: String(e?.message ?? e) }));
  };

  const useWechatNickname = () => {
    setBotNameNotice(null);
    api.selfNickname()
      .then((r) => {
        const n = String(r.nickname ?? "").trim();
        if (!n) {
          setBotNameNotice("没读到微信昵称（可能微信未登录或账号缓存无昵称），请手动填写电脑微信登录账号的昵称。");
          return;
        }
        return patch({ botName: n }).then(() => setBotNameNotice(`已填入微信昵称：${n}`));
      })
      .catch((e) => setBotNameNotice(String(e?.message ?? e)));
  };

  const triBool = (value: boolean | undefined, globalValue: boolean, onChange: (v: boolean | undefined) => void) =>
    h("select", {
      className: "wc-select",
      value: value === undefined ? "" : value ? "on" : "off",
      onChange: (e: any) => {
        const v = e.target.value;
        onChange(v === "" ? undefined : v === "on");
      },
    },
      h("option", { value: "" }, `跟随全局（${globalValue ? "开" : "关"}）`),
      h("option", { value: "on" }, "开启"),
      h("option", { value: "off" }, "关闭"),
    );

  const renderPeerEditor = (s: SessionBinding) => {
    const peer = s.peer;
    const o = peersCfg[peer] ?? {};
    const field = (label: string, node: any) =>
      h("div", { className: "wc-field", style: { minWidth: "180px" } }, h("span", { className: "wc-label" }, label), node);
    return h(
      "div",
      { className: "wc-section", style: { marginTop: "4px" } },
      h(SettingRow, {
        title: "暂停该对端",
        desc: "暂停后该聊天发来的消息直接忽略（不建会话、不调模型、不回复），绑定与历史保留；恢复后只处理新消息",
        checked: Boolean(o.paused),
        onChange: (v) => savePeerOverride(peer, { ...o, paused: v ? true : undefined }),
      }),
      h("div", { className: "wc-row" },
        field("把图片发给模型", triBool(o.sendImages, config.media?.sendImages !== false, (v) => savePeerOverride(peer, { ...o, sendImages: v }))),
        field("长期记忆", triBool(o.memoryEnabled, config.memory.enabled !== false, (v) => savePeerOverride(peer, { ...o, memoryEnabled: v }))),
        field("朋友圈工具", triBool(o.momentsEnabled, config.moments.enabled !== false, (v) => savePeerOverride(peer, { ...o, momentsEnabled: v }))),
        s.binding.peerType === "contact"
          ? field("私聊回复策略", h("select", {
              className: "wc-select",
              value: o.replyStrategy ?? "",
              onChange: (e: any) => savePeerOverride(peer, { ...o, replyStrategy: e.target.value === "" ? undefined : (e.target.value as "always" | "mention") }),
            },
              h("option", { value: "" }, `跟随全局（${config.private.replyStrategy === "mention" ? "仅点名" : "始终回复"}）`),
              h("option", { value: "always" }, "始终回复"),
              h("option", { value: "mention" }, "仅点名/触发词时回复"),
            ))
          : null,
      ),
      Object.keys(o).length > 0
        ? h("div", { className: "wc-actions" },
            h("button", {
              className: "wc-btn wc-btn-danger",
              onClick: () => {
                setPeerNotice(null);
                const all = { ...peersCfg };
                delete all[peer];
                patch({ peers: all } as any)
                  .then(() => setPeerNotice({ kind: "success", text: "已清除该对端覆盖" }))
                  .catch((e: any) => setPeerNotice({ kind: "error", text: String(e?.message ?? e) }));
              },
            }, "清除该对端覆盖"))
        : null,
    );
  };

  const numInput = (
    value: number | undefined,
    placeholder: string,
    min: number,
    max: number,
    onValue: (v: number | undefined) => void,
  ) =>
    h("input", {
      className: "wc-input",
      type: "number",
      min,
      max,
      placeholder,
      value: value ?? "",
      onChange: (e: any) => {
        const raw = e.target.value;
        if (raw === "") return onValue(undefined);
        onValue(Math.min(max, Math.max(min, Number(raw) || 0)));
      },
    });

  const renderGroupEditor = (peer: string, rule: GroupRuleConfig) => {
    const cs: GroupColdStartConfig = { ...gDefaults, ...(rule.coldStart ?? {}) };
    const ruleMembers = rule.members ?? {};
    const merged: Array<{ username: string; name: string; known: boolean }> = [];
    const seen = new Set<string>();
    for (const m of groupMembers) {
      if (!m.username || seen.has(m.username)) continue;
      seen.add(m.username);
      merged.push({ username: m.username, name: m.name || m.username, known: true });
    }
    for (const wxid of Object.keys(ruleMembers)) {
      if (seen.has(wxid)) continue;
      seen.add(wxid);
      merged.push({ username: wxid, name: wxid, known: false });
    }
    return h(
      "div",
      { className: "wc-section", style: { marginTop: "8px" } },
      h(
        "div",
        { className: "wc-row" },
        h("div", { className: "wc-field" },
          h("span", { className: "wc-label" }, "本群插话概率（0-100，留空跟随全局）"),
          numInput(rule.probability, String(gcfg.probability ?? 0), 0, 100, (v) => saveGroupRule(peer, { ...rule, probability: v })),
        ),
        h("div", { className: "wc-field" },
          h("span", { className: "wc-label" }, "本群冷却（秒）"),
          numInput(rule.cooldownSec, String(gcfg.cooldownSec ?? 120), 0, 86400, (v) => saveGroupRule(peer, { ...rule, cooldownSec: v })),
        ),
        h("div", { className: "wc-field" },
          h("span", { className: "wc-label" }, "每分钟上限（0=不限）"),
          numInput(rule.maxPerMinute, String(gcfg.maxPerMinute ?? 0), 0, 600, (v) => saveGroupRule(peer, { ...rule, maxPerMinute: v })),
        ),
        h("div", { className: "wc-field" },
          h("span", { className: "wc-label" }, "追问窗口（分钟）"),
          numInput(rule.followUpMinutes, String(gcfg.followUpMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, followUpMinutes: v })),
        ),
        h("div", { className: "wc-field" },
          h("span", { className: "wc-label" }, "静默时长（分钟，0=关）"),
          numInput(rule.silenceMinutes, String(gcfg.silenceMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, silenceMinutes: v })),
        ),
      ),
      h(SettingRow, {
        title: "本群防抢答",
        desc: "别人正在对话时不随机插话（点名/引用不受影响）",
        checked: rule.antiInterrupt ?? gcfg.antiInterrupt ?? true,
        onChange: (v) => saveGroupRule(peer, { ...rule, antiInterrupt: v }),
      }),
      h(SettingRow, {
        title: "本群冷场开话题",
        desc: "该群安静够久后让模型按人设自然开个话题（需在此单独开启）",
        checked: Boolean(rule.coldStart?.enabled),
        onChange: (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), enabled: v } }),
      }),
      rule.coldStart?.enabled
        ? h(
            "div",
            { className: "wc-row" },
            h("div", { className: "wc-field" },
              h("span", { className: "wc-label" }, "安静多久后（分钟）"),
              numInput(rule.coldStart?.idleMinutes, String(gDefaults.idleMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), idleMinutes: v } })),
            ),
            h("div", { className: "wc-field" },
              h("span", { className: "wc-label" }, "时间窗"),
              h("input", {
                className: "wc-input", type: "text", placeholder: gDefaults.window,
                value: rule.coldStart?.window ?? "", spellCheck: false,
                onChange: (e: any) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), window: e.target.value } }),
              }),
            ),
            h("div", { className: "wc-field" },
              h("span", { className: "wc-label" }, "最小间隔（分钟）"),
              numInput(rule.coldStart?.minGapMinutes, String(gDefaults.minGapMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), minGapMinutes: v } })),
            ),
            h("div", { className: "wc-field" },
              h("span", { className: "wc-label" }, "每日上限"),
              numInput(rule.coldStart?.maxPerDay, String(gDefaults.maxPerDay), 0, 50, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), maxPerDay: v } })),
            ),
          )
        : null,
      h("div", { className: "wc-label", style: { marginTop: "8px" } }, "成员级覆盖"),
      groupMembersLoading
        ? h("p", { className: "wc-hint" }, "正在读取群成员…")
        : null,
      groupMembersError
        ? h("p", { className: "wc-error" }, `读取群成员失败：${groupMembersError}（可先用下方已有成员设置）`)
        : null,
      merged.length === 0
        ? h("p", { className: "wc-hint" }, "暂无成员名单（桥接未运行或该群没有成员缓存）。")
        : merged.map((m) => {
            const mo = ruleMembers[m.username];
            const mode = mo?.mode ?? "follow";
            return h(
              "div",
              { className: "wc-row", key: m.username, style: { alignItems: "center" } },
              h("span", { style: { minWidth: "120px" } }, m.name, h("span", { className: "wc-hint", style: { marginLeft: "6px" } }, m.username)),
              h(
                "select",
                {
                  className: "wc-select",
                  value: mode,
                  onChange: (e: any) => {
                    const v = e.target.value as GroupMemberOverrideConfig["mode"];
                    if (v === "follow" && mo?.probability === undefined) setMemberOverride(peer, m.username, null);
                    else setMemberOverride(peer, m.username, { mode: v, ...(mo?.probability !== undefined ? { probability: mo.probability } : {}) });
                  },
                },
                h("option", { value: "follow" }, "跟随本群"),
                h("option", { value: "always" }, "普通发言必回"),
                h("option", { value: "at_only" }, "仅被 @ / 引用时回复"),
                h("option", { value: "never" }, "不回复此成员"),
              ),
              h(
                "div",
                { className: "wc-field", style: { width: "140px" } },
                numInput(mo?.probability, "单独概率%", 0, 100, (v) => {
                  if (v === undefined && mode === "follow") setMemberOverride(peer, m.username, null);
                  else setMemberOverride(peer, m.username, { mode, ...(v !== undefined ? { probability: v } : {}) });
                }),
              ),
            );
          }),
      h(
        "div",
        { className: "wc-actions" },
        h("button", { className: "wc-btn wc-btn-danger", onClick: () => clearGroupRule(peer) }, "清除该群单独设置"),
      ),
    );
  };

  const groupRuleSection = h(
    "div",
    { className: "wc-section" },
    h("div", { className: "wc-card-title" }, "群聊规则"),
    h("p", { className: "wc-hint" }, "默认全部关闭，保持旧行为。按群的覆盖优先于全局；成员覆盖优先于本群。概率插话仅用于非点名/非追问的普通闲聊，点名与引用永远回复。"),
    h(
      "div",
      { className: "wc-row" },
      h("div", { className: "wc-field" },
        h("span", { className: "wc-label" }, "插话概率（0-100）"),
        numInput(gcfg.probability ?? 0, "0", 0, 100, (v) => setGroupDefaults({ probability: v ?? 0 })),
      ),
      h("div", { className: "wc-field" },
        h("span", { className: "wc-label" }, "插话冷却（秒）"),
        numInput(gcfg.cooldownSec ?? 120, "120", 0, 86400, (v) => setGroupDefaults({ cooldownSec: v ?? 120 })),
      ),
      h("div", { className: "wc-field" },
        h("span", { className: "wc-label" }, "每分钟上限（0=不限）"),
        numInput(gcfg.maxPerMinute ?? 0, "0", 0, 600, (v) => setGroupDefaults({ maxPerMinute: v ?? 0 })),
      ),
      h("div", { className: "wc-field" },
        h("span", { className: "wc-label" }, "追问窗口（分钟）"),
        numInput(gcfg.followUpMinutes ?? 0, "0", 0, 1440, (v) => setGroupDefaults({ followUpMinutes: v ?? 0 })),
      ),
    ),
    h(SettingRow, {
      title: "防抢答",
      desc: "别人正在对话时不随机插话（点名/引用不受影响）",
      checked: gcfg.antiInterrupt ?? true,
      onChange: (v) => setGroupDefaults({ antiInterrupt: v }),
    }),
    h(SettingRow, {
      title: "静默指令（仅主人可触发）",
      desc: "开启后，主人在群里 @机器人 说「闭嘴 / 安静点」会静默一段时间；主人再 @ 或引用机器人可提前唤回",
      checked: (gcfg.silenceMinutes ?? 0) > 0,
      onChange: (v) => setGroupDefaults({ silenceMinutes: v ? 10 : 0 }),
    }),
    (gcfg.silenceMinutes ?? 0) > 0
      ? h("div", { className: "wc-row" },
          h("div", { className: "wc-field" },
            h("span", { className: "wc-label" }, "静默时长（分钟）"),
            numInput(gcfg.silenceMinutes ?? 10, "10", 0, 1440, (v) => setGroupDefaults({ silenceMinutes: v ?? 10 })),
          ),
        )
      : null,
    h(SettingRow, {
      title: "冷场开话题（全局默认）",
      desc: "群里安静够久后让模型按人设自然开个话题；建议按群单独开启",
      checked: gDefaults.enabled,
      onChange: (v) => setGroupDefaults({ coldStart: { ...gDefaults, enabled: v } }),
    }),
    gDefaults.enabled
      ? h("div", { className: "wc-row" },
          h("div", { className: "wc-field" },
            h("span", { className: "wc-label" }, "安静多久后（分钟）"),
            numInput(gDefaults.idleMinutes, "60", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, idleMinutes: v ?? 60 } })),
          ),
          h("div", { className: "wc-field" },
            h("span", { className: "wc-label" }, "时间窗"),
            h("input", {
              className: "wc-input", type: "text", placeholder: "09:00-23:00", spellCheck: false,
              value: gDefaults.window,
              onChange: (e: any) => setGroupDefaults({ coldStart: { ...gDefaults, window: e.target.value } }),
            }),
          ),
          h("div", { className: "wc-field" },
            h("span", { className: "wc-label" }, "最小间隔（分钟）"),
            numInput(gDefaults.minGapMinutes, "120", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, minGapMinutes: v ?? 120 } })),
          ),
          h("div", { className: "wc-field" },
            h("span", { className: "wc-label" }, "每日上限"),
            numInput(gDefaults.maxPerDay, "2", 0, 50, (v) => setGroupDefaults({ coldStart: { ...gDefaults, maxPerDay: v ?? 2 } })),
          ),
        )
      : null,
    h("div", { className: "wc-label", style: { marginTop: "10px" } }, `按群设置（${groupPeers.length}）`),
    groupPeers.length === 0
      ? h("p", { className: "wc-hint" }, "还没有群聊绑定到会话。收到群消息后会自动出现在这里。")
      : groupPeers.map((s) => {
          const rule = gPerGroup[s.peer] ?? {};
          const opened = groupEditPeer === s.peer;
          const overridden = Object.keys(rule).length > 0;
          return h(
            "div",
            { key: s.peer, className: "wc-section", style: { marginBottom: "6px", padding: "8px" } },
            h(
              "div",
              { className: "wc-row", style: { justifyContent: "space-between", alignItems: "center" } },
              h("span", { className: "wc-session-peer" }, `${s.binding.displayName || s.peer}（${s.peer}）`),
              h(
                "span",
                { style: { display: "inline-flex", gap: "6px", alignItems: "center" } },
                overridden ? h("span", { className: "wc-badge" }, "已覆盖") : null,
                h("button", { className: "wc-btn", onClick: () => toggleGroupEditor(s.peer) }, opened ? "收起" : "设置"),
              ),
            ),
            opened ? renderGroupEditor(s.peer, rule) : null,
          );
        }),
    groupNotice
      ? h("p", { className: groupNotice.kind === "error" ? "wc-error" : "wc-success" }, groupNotice.text)
      : null,
  );

  const badge =
    status === "running"
      ? h("span", { className: "wc-badge wc-badge-running" }, "运行中")
      : status === "starting"
        ? h("span", { className: "wc-badge wc-badge-starting" }, "启动中")
        : status === "error"
          ? h("span", { className: "wc-badge wc-badge-error" }, "错误")
          : h("span", { className: "wc-badge wc-badge-stopped" }, "已停止");

  // -- model select --
  const modelValue = config.model?.provider && config.model?.model ? `${config.model.provider}/${config.model.model}` : "";
  const followLabel = models?.current?.provider
    ? `跟随默认（${models.current.provider} / ${models.current.model}）`
    : "跟随默认（工作区）";
  const onModelChange = (v: string) => {
    if (!v) return patch({ model: { provider: "", model: "" } } as any);
    const idx = v.indexOf("/");
    const provider = v.slice(0, idx);
    const model = v.slice(idx + 1);
    return patch({ model: { provider, model } } as any);
  };

  // -- persona --
  const persona = config.persona ?? {};
  const cards = persona.cards ?? {};
  const cardNames = Object.keys(cards).sort();

  // -- workspace --
  const applyWorkspace = () => {
    setWorkspaceNotice(null);
    api.setWorkspace(workspaceInput)
      .then((info) => {
        setWorkspaceInfo(info);
        setWorkspaceInput(info.custom);
        setWorkspaceNotice({ kind: "success", text: `已应用：${info.effective}` });
        void refreshStatus();
      })
      .catch((e) => setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const resetWorkspace = () => {
    setWorkspaceNotice(null);
    api.setWorkspace("")
      .then((info) => {
        setWorkspaceInfo(info);
        setWorkspaceInput("");
        setWorkspaceNotice({ kind: "success", text: "已恢复默认工作区" });
        void refreshStatus();
      })
      .catch((e) => setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };

  /** 保存人设或世界书（同一个接口，按 loreKind 区分）。 */
  const saveLore = () => {
    const trimmed = personaName.trim();
    if (!trimmed) return setPersonaError("名字不能为空");
    if (!personaContent.trim()) return setPersonaError("内容不能为空");
    setPersonaError(null);
    api.loreSave(loreKind, trimmed, personaContent)
      .then(() => {
        setPersonaNotice(`已保存「${trimmed}」到 ${loreKind === "persona" ? "personas" : "worldbooks"}/`);
        setPersonaName("");
        setPersonaContent("");
        setEditing(null);
        refreshLore();
      })
      .catch((err: any) => setPersonaError(String(err?.message ?? err ?? "保存失败")));
  };

  /** 读一次朋友圈缓存，用于诊断「读到了什么」。 */
  const loadMomentPreview = () => {
    setMomentPreviewError(null);
    setMomentPreviewLoading(true);
    api.momentsPreview(10)
      .then((r) => setMomentPreview(r))
      .catch((err: any) => setMomentPreviewError(String(err?.message ?? err ?? "读取失败")))
      .finally(() => setMomentPreviewLoading(false));
  };

  /** 把某个文件载入编辑区。 */
  const startEdit = (n: string) => {
    setEditing(n);
    setPersonaName(n);
    setPersonaNotice(null);
    setPersonaError(null);
    api.loreRead(loreKind, n)
      .then((r) => setPersonaContent(r.content ?? ""))
      .catch(() => setPersonaContent(""));
  };

  const tabs = [
    { key: "bridge", label: "桥接" },
    { key: "reply", label: "回复" },
    { key: "persona", label: "人设" },
    { key: "memory", label: "记忆" },
    { key: "active", label: "主动" },
    { key: "workspace", label: "工作区" },
    { key: "moments", label: "朋友圈" },
    { key: "update", label: "更新" },
  ];

  // 安装进度展示：只显示最新一条日志 + 进度条。
  const installProgress = depsInstalling && depsProgress
    ? h(
        "div",
        { className: "wc-progress-wrap" },
        h(
          "div",
          { className: "wc-progress-track" },
          h("div", {
            className: "wc-progress-fill",
            style: { width: `${Math.max(0, depsProgress.percent)}%` },
          }),
        ),
        h("span", { className: "wc-progress-line" },
          `${depsProgress.percent >= 0 ? depsProgress.percent + "%" : "…"} ${depsProgress.phase}${depsProgress.line ? " · " + depsProgress.line : ""}`),
      )
    : null;

  return h(
    "div",
    { className: "wc-root" },

    // -- 顶栏 tab --
    h(
      "div",
      { className: "wc-tabs", role: "tablist" },
      ...tabs.map((t) =>
        h("button", {
          key: t.key,
          role: "tab",
          className: "wc-tab" + (activeTab === t.key ? " wc-tab-active" : ""),
          "aria-selected": activeTab === t.key,
          onClick: () => setActiveTab(t.key),
        }, t.label),
      ),
    ),

    // -- 桥接状态（bridge tab）--
    activeTab === "bridge" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "桥接状态"),
      h("div", { className: "wc-row" }, badge, lastError ? h("span", { className: "wc-error" }, lastError) : null),
      h(
        "div",
        { className: "wc-actions" },
        h("button", { className: "wc-btn wc-btn-primary", disabled: busy || status === "running" || status === "starting", onClick: () => run(() => api.start()) }, "启动桥接"),
        h("button", { className: "wc-btn", disabled: busy || status === "stopped", onClick: () => run(() => api.stop()) }, "停止桥接"),
        h("button", { className: "wc-btn", disabled: busy || depsInstalling, onClick: () => run(() => api.checkDeps().then(setDepsInfo)) }, "检查依赖"),
        h("button", { className: "wc-btn", disabled: busy || depsInstalling, title: "安装依赖；已装旧版 wechatauto 时会先备份再升到 GitHub 最新 release", onClick: () => run(() => api.installDeps()) }, depsInstalling ? "安装中…" : "安装依赖"),
        depsInfo?.importError
          ? h("button", {
              className: "wc-btn wc-btn-primary",
              disabled: busy || depsInstalling,
              title: "强制重装与当前 Python 匹配的 pywin32（修复 win32ui DLL 加载失败）",
              onClick: () => run(() => api.repairPywin32()),
            }, "修复 pywin32")
          : null,
        notice ? h("span", { className: notice.kind === "error" ? "wc-error" : "wc-success" }, notice.text) : null,
      ),
      depsInfo
        ? h("div", {},
            h("p", { className: "wc-hint" }, `Python: ${depsInfo.python || "—"} ｜ wechatauto: ${depsInfo.wechatautoVersion || "未安装"}`),
            depsInfo.message ? h("p", { className: depsInfo.ok ? "wc-hint" : "wc-error" }, depsInfo.message) : null,
          )
        : null,
      installProgress,

      // -- wechatauto 版本 / 回退 --
      h("div", { className: "wc-section" },
        h("div", { className: "wc-card-title" }, "wechatauto 版本 / 回退"),
        h("p", { className: "wc-hint" },
          `「安装依赖」会自动装 GitHub 上 wechatauto-replica 的最新正式 release${upgradeInfo?.targetVersion ? `（当前 ${upgradeInfo.targetVersion}${upgradeInfo.targetSource === "fallback" ? "，查询失败时退回内置兜底版本" : ""}）` : ""}。已装旧版时会先物理备份再升级，失败自动回退；装完可一键回到升级前版本。`),
        upgradeInfo?.state
          ? h("p", { className: "wc-hint" },
              `当前：${upgradeInfo.state.installedVersion || depsInfo?.wechatautoVersion || "—"} ｜ 最新：${upgradeInfo.targetVersion || "—"} ｜ 备份：${upgradeInfo.state.fromVersion || "无"}`)
          : null,
        upgradeInfo?.state?.message
          ? h("p", {
              className: upgradeInfo.state.status === "failed" ? "wc-error" : "wc-hint",
            }, upgradeInfo.state.message)
          : null,
        h(
          "div",
          { className: "wc-actions" },
          h("button", {
            className: "wc-btn",
            disabled: busy || depsInstalling || !upgradeInfo?.state?.backupPath,
            title: "回退到升级前的版本（从物理备份精确还原）",
            onClick: () => run(() => api.rollbackDeps()),
          }, "回退到升级前版本"),
          h("button", {
            className: "wc-btn",
            disabled: busy || depsInstalling,
            title: "重新去 GitHub 查询最新 release",
            onClick: () => run(() => api.upgradeState(true).then(setUpgradeInfo)),
          }, "刷新状态"),
        ),
      ),
    ),

    // -- 账号设置（bridge tab）--
    activeTab === "bridge" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "账号设置"),
      h(
        "div",
        { className: "wc-row" },
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "固定账号（双开守卫，留空 = 自动探测）"),
          h("input", {
            className: "wc-input",
            placeholder: "例如 wxid_xxx，或留空自动",
            value: config.account ?? "",
            spellCheck: false,
            onChange: (e: any) => patch({ account: e.target.value } as any),
          }),
        ),
        h("button", {
          className: "wc-btn",
          onClick: () => api.listAccounts()
            .then((r) => setAccounts(r.accounts))
            .catch(() => setAccounts([])),
        }, "枚举账号"),
      ),
      accounts.length > 0
        ? h(
            "div",
            { className: "wc-actions" },
            h("span", { className: "wc-hint" }, "本机账号："),
            accounts.map((a) =>
              h("button", {
                className: "wc-btn",
                key: a,
                style: config.account === a ? { borderColor: "var(--dsw-alias-state-business-primary,#3964fe)" } : undefined,
                onClick: () => patch({ account: a } as any),
              }, a),
            ),
          )
        : null,
      h("p", { className: "wc-hint" }, "双开微信时，固定到指定账号可避免读库/发消息落到错误的账号。改完需重启桥接生效。"),
    ),

    // -- 回复设置（reply tab）--
    activeTab === "reply" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "回复设置"),
      h(SettingRow, { title: "启动 DSH 自动启动桥接", desc: "打开 DSH 后自动拉起 Python 桥接进程", checked: config.autoStart, onChange: (v) => patch({ autoStart: v }) }),
      h(SettingRow, { title: "定时任务投递", desc: "定时/计划任务在绑定会话里的回复也发到微信", checked: config.scheduledDelivery, onChange: (v) => patch({ scheduledDelivery: v }) }),
      h(SettingRow, {
        title: "把图片发给模型看",
        desc: "收到图片时下载并保留源文件，作为图片直接投给多模态模型分析（需要视觉模型；失败自动退回「[图片]」文字）",
        checked: config.media?.sendImages ?? true,
        onChange: (v) => patch({ media: { ...(config.media ?? { sendImages: true }), sendImages: v } } as any),
      }),
      h(SettingRow, {
        title: "语音转文字",
        desc: voiceCred.source === "manual"
          ? "已填写 API Key，对方发的语音会识别成文字"
          : voiceCred.source === "dsh-file"
            ? "尚未填写 API Key"
            : "必须先填写 API Key 才能开启语音识别",
        checked: Boolean(config.voiceRecognition),
        // 没填 Key 时禁止「打开」；已开启的仍允许「关闭」。
        disabled: !voiceCred.available && !config.voiceRecognition,
        onChange: (v) => {
          if (v && !voiceCred.available) {
            setVoiceNotice("无法开启：请先在下方填写 API Key");
            return;
          }
          patch({ voiceRecognition: v }).catch((err: any) => setVoiceNotice(String(err?.message ?? err ?? "开启失败")));
        },
      }),
      // 只有「已开启但缺 Key」才需要额外警告；未开启时上面的描述已经说明原因。
      config.voiceRecognition && !voiceCred.available
        ? h("p", { className: "wc-error" }, "语音识别已开启但缺少 API Key，识别会失败。请填写或关闭该开关。")
        : null,
      voiceNotice
        ? h("p", { className: "wc-error" }, voiceNotice)
        : null,
      voiceNotice
        ? h("p", { className: "wc-error" }, voiceNotice)
        : null,
      // 凭据不可用时也要露出输入框，否则用户无处填写、永远解不开锁。
      (config.voiceRecognition || !voiceCred.available)
        ? h(
            "div",
            { className: "wc-section" },
            h(
              "div",
              { className: "wc-row", style: { alignItems: "flex-start" } },
              h(
                "div",
                { className: "wc-field" },
                h("span", { className: "wc-label" }, "服务商"),
                h("select", {
                  className: "wc-input",
                  value: config.voice?.provider ?? "deepseek",
                  onChange: (e: any) => patch({ voice: { ...config.voice, provider: e.target.value } } as any),
                },
                  h("option", { value: "deepseek" }, "DeepSeek"),
                  h("option", { value: "openai" }, "OpenAI 兼容"),
                ),
              ),
              h(
                "div",
                { className: "wc-field" },
                h("span", { className: "wc-label" },
                  "API Key",
                  config.voiceApiKeySet
                    ? h("span", { className: "wc-key-state" }, `已配置 ${config.voiceApiKeyMask ?? ""}`)
                    : null,
                ),
                h(
                  "div",
                  { className: "wc-input-group" },
                  h("input", {
                    className: "wc-input",
                    type: "password",
                    autoComplete: "new-password",
                    // 服务端不回传明文，这里只放用户新输入的内容。
                    placeholder: config.voiceApiKeySet ? "留空则保持现有 Key" : "sk-…",
                    value: voiceKeyInput,
                    onChange: (e: any) => { setVoiceNotice(null); setVoiceKeyInput(e.target.value); },
                    onKeyDown: (e: any) => { if (e.key === "Enter") { e.currentTarget.blur(); } },
                    onBlur: () => {
                      const v = voiceKeyInput.trim();
                      if (!v) return;  // 留空 = 不修改，避免误清
                      patch({}, v)
                        .then(() => { setVoiceKeyInput(""); setVoiceNotice("API Key 已更新"); refreshVoiceCred(); })
                        .catch((err: any) => setVoiceNotice(String(err?.message ?? err ?? "保存失败")));
                    },
                  }),
                  config.voiceApiKeySet
                    ? h("button", {
                        className: "wc-btn wc-btn-danger",
                        onClick: () => {
                          if (!window.confirm("删除已保存的 API Key？删除后语音识别会立即关闭。")) return;
                          patch({ voiceRecognition: false }, null)
                            .then(() => { setVoiceKeyInput(""); setVoiceNotice("API Key 已清除"); refreshVoiceCred(); })
                            .catch((err: any) => setVoiceNotice(String(err?.message ?? err ?? "清除失败")));
                        },
                      }, "清除")
                    : null,
                ),
              ),
            ),
            h("p", { className: "wc-hint" }, "密钥存放在 secrets.json（仅当前用户可读），不会写进 config.json，也不会回显明文。"),
            h(
              "div",
              { className: "wc-row" },
              h(
                "div",
                { className: "wc-field" },
                h("span", { className: "wc-label" }, "接口地址（留空=官方）"),
                h("input", {
                  className: "wc-input",
                  type: "text",
                  placeholder: (config.voice?.provider ?? "deepseek") === "deepseek" ? "https://api.deepseek.com/v1/tools/asr" : "OpenAI 兼容 ASR 地址",
                  value: config.voice?.baseUrl ?? "",
                  onChange: (e: any) => patch({ voice: { ...config.voice, baseUrl: e.target.value } } as any),
                }),
              ),
            ),
            h("p", { className: "wc-hint" }, "云端识别每条语音都会调用接口；Key 只保存在本机配置，不随消息发送。改完需重启桥接生效。"),
          )
        : null,
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "模型"),
        h(
          "select",
          { className: "wc-select", value: modelValue, onChange: (e: any) => onModelChange(e.target.value) },
          h("option", { value: "" }, followLabel),
          ...(models?.groups ?? []).map((g) =>
            h(
              "optgroup",
              { label: g.name, key: g.id },
              ...g.models.map((m) => h("option", { value: `${g.id}/${m.id}`, key: m.id }, m.name)),
            ),
          ),
        ),
      ),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "发送通道"),
        h(
          "select",
          { className: "wc-select", value: config.sendMode, onChange: (e: any) => patch({ sendMode: e.target.value }) },
          h("option", { value: "auto" }, "自动（后台失败回退前台）"),
          h("option", { value: "front" }, "前台 UIA"),
          h("option", { value: "bg" }, "后台 PostMessage"),
        ),
      ),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "机器人昵称（用于判断 @ / 点名）"),
        h(
          "div",
          { className: "wc-input-group" },
          h("input", {
            className: "wc-input",
            value: config.botName,
            placeholder: "小鲸（填电脑微信登录账号的昵称）",
            onChange: (e: any) => { setBotNameNotice(null); patch({ botName: e.target.value }); },
          }),
          h("button", {
            className: "wc-btn",
            disabled: status !== "running",
            title: status !== "running" ? "桥接运行中才能读取微信昵称" : "读取电脑微信登录账号的昵称并填入",
            onClick: useWechatNickname,
          }, "使用微信昵称"),
        ),
        botNameNotice ? h("p", { className: "wc-hint" }, botNameNotice) : null,
        !config.botName ? h("p", { className: "wc-hint" }, "留空会降低群聊 @ 判定准确度，建议填写或点「使用微信昵称」自动填入。") : null,
      ),
      h(SettingRow, { title: "私聊回复", checked: config.private.enabled, onChange: (v) => patch({ private: { ...config.private, enabled: v } } as any) }),
      h(SettingRow, { title: "私聊消息带时间戳", desc: "每条消息前加发送时间（如 [2026-12-07 22:56:47]），避免模型把不同时段的消息混为一时，导致回复时间错乱", checked: config.private.timestamp ?? true, onChange: (v) => patch({ private: { ...config.private, timestamp: v } } as any) }),
      h(SettingRow, { title: "群聊回复", checked: config.group.enabled, onChange: (v) => patch({ group: { ...config.group, enabled: v } } as any) }),
      h(SettingRow, { title: "群聊需 @ / 点名才回复", checked: config.group.requireAt, onChange: (v) => patch({ group: { ...config.group, requireAt: v } } as any) }),
      groupRuleSection,
      h(SettingRow, { title: "长回复拆成多条短气泡", desc: "像真人发微信一样分段", checked: config.humanize.splitLongReply, onChange: (v) => patch({ humanize: { ...config.humanize, splitLongReply: v } } as any) }),
      h(SettingRow, { title: "仅去掉句尾句号", desc: "其他标点保留", checked: config.humanize.stripTrailingPunct, onChange: (v) => patch({ humanize: { ...config.humanize, stripTrailingPunct: v } } as any) }),
      h(SettingRow, { title: "反鹦鹉学舌去重", desc: "不重复对方原话", checked: config.humanize.dedupeRepeat, onChange: (v) => patch({ humanize: { ...config.humanize, dedupeRepeat: v } } as any) }),
      h(
        "div",
        { className: "wc-row" },
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "私聊合并窗口 (ms，0=关闭)"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 100,
            value: config.humanize.mergeWindowMs ?? 1500,
            onChange: (e: any) => patch({ humanize: { ...config.humanize, mergeWindowMs: Math.max(0, Number(e.target.value) || 0) } } as any),
          }),
        ),
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "群聊合并最大等待 (ms)"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 100,
            value: config.group.batchMaxWaitMs ?? 5000,
            onChange: (e: any) => patch({ group: { ...config.group, batchMaxWaitMs: Math.max(0, Number(e.target.value) || 0) } } as any),
          }),
        ),
      ),
      h("p", { className: "wc-hint" }, "对方连发多条时，等安静窗口结束再合并成一次回复，像真人一样等对方说完；语音/图片/链接不合并，立即回复。"),
      h(SettingRow, { title: "模拟真人打字延迟", desc: "发送前按字数停顿，模拟真人逐字输入", checked: config.humanize.typingDelay, onChange: (v) => patch({ humanize: { ...config.humanize, typingDelay: v } } as any) }),
      config.humanize.typingDelay
        ? h(
            "div",
            { className: "wc-row" },
            h(
              "div",
              { className: "wc-field" },
              h("span", { className: "wc-label" }, "每字延迟 (ms)"),
              h("input", {
                className: "wc-input",
                type: "number",
                min: 0,
                step: 10,
                value: config.humanize.typingDelayPerCharMs,
                onChange: (e: any) => patch({ humanize: { ...config.humanize, typingDelayPerCharMs: Math.max(0, Number(e.target.value) || 0) } } as any),
              }),
            ),
            h(
              "div",
              { className: "wc-field" },
              h("span", { className: "wc-label" }, "单条上限 (ms)"),
              h("input", {
                className: "wc-input",
                type: "number",
                min: 0,
                step: 500,
                value: config.humanize.typingDelayMaxMs,
                onChange: (e: any) => patch({ humanize: { ...config.humanize, typingDelayMaxMs: Math.max(0, Number(e.target.value) || 0) } } as any),
              }),
            ),
          )
        : null,
      config.humanize.typingDelay
        ? h("p", { className: "wc-hint" }, `例：100 字 ≈ ${Math.min(100 * config.humanize.typingDelayPerCharMs, config.humanize.typingDelayMaxMs) / 1000}s 后发出`)
        : null,
    ),

    // -- 工作区（workspace tab）--
    activeTab === "workspace" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "工作区"),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "自定义工作区目录（绝对路径，留空 = 默认）"),
        h("input", {
          className: "wc-input",
          value: workspaceInput,
          placeholder: workspaceInfo?.default ?? "",
          spellCheck: false,
          onChange: (e: any) => setWorkspaceInput(e.target.value),
          onKeyDown: (e: any) => { if (e.key === "Enter") applyWorkspace(); },
        }),
      ),
      h(
        "div",
        { className: "wc-actions" },
        h("button", { className: "wc-btn wc-btn-primary", onClick: applyWorkspace }, "应用"),
        h("button", { className: "wc-btn", onClick: resetWorkspace }, "恢复默认"),
        workspaceNotice ? h("span", { className: workspaceNotice.kind === "error" ? "wc-error" : "wc-success" }, workspaceNotice.text) : null,
      ),
      workspaceInfo?.fallback
        ? h("p", { className: "wc-error" },
            `⚠ 配置的目录无效（${workspaceInfo.reason === "not-absolute" ? "不是绝对路径" : "不存在或不是目录"}），已回退默认工作区：${workspaceInfo.effective}。请修正路径或点「恢复默认」。`)
        : null,
      h(
        "p",
        { className: "wc-hint" },
        `当前生效：${workspaceInfo?.effective ?? "…"}` +
        (workspaceInfo?.custom ? (workspaceInfo?.configuredValid === false ? "（配置无效，已回退默认）" : "（自定义）") : "（默认）") +
        ` ｜ 微信对端新建会话会在此目录下运行；修改只影响之后新建的会话，已有会话保持原目录。`,
      ),
    ),

    // -- 朋友圈（moments tab）--
    activeTab === "moments" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "朋友圈"),
      h(SettingRow, { title: "启用朋友圈功能", desc: "总开关：关闭后朋友圈工具与自动循环都不生效", checked: config.moments?.enabled ?? true, onChange: (v) => patch({ moments: { ...config.moments, enabled: v } } as any) }),
      h(SettingRow, { title: "自动读取", desc: "定时读朋友圈，把新动态喂给模型，由其自主决定要不要评论", checked: config.moments?.autoRead ?? false, onChange: (v) => patch({ moments: { ...config.moments, autoRead: v } } as any) }),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "自动读取间隔（分钟）"),
        h("input", {
          className: "wc-input",
          type: "number",
          min: 5,
          value: config.moments?.readIntervalMin ?? 30,
          onChange: (e: any) => patch({ moments: { ...config.moments, readIntervalMin: Math.max(5, Number(e.target.value) || 5) } } as any),
        }),
      ),
      h("p", { className: "wc-hint" }, "朋友圈提供 wechat_moments_read / wechat_moments_comment 两个工具，模型可在对话里按需调用（如「看看朋友圈」「给老王那条评论一句」）。"),
      h("div", { className: "wc-divider" }),
      h(
        "div",
        { className: "wc-actions" },
        h("span", { className: "wc-label" }, "缓存预览（诊断）"),
        h("button", {
          className: "wc-btn",
          disabled: momentPreviewLoading,
          onClick: loadMomentPreview,
        }, momentPreviewLoading ? "读取中…" : "读取缓存"),
        momentPreviewError ? h("span", { className: "wc-error" }, momentPreviewError) : null,
      ),
      !momentPreview && !momentPreviewError
        ? h("p", { className: "wc-hint" },
            "点「读取缓存」看看插件从微信本地库里读到了什么：总条数、原始字段名、每条的内容和媒体标记。" +
            "排查「纯图/纯视频识别不出来」时先看这里——如果字段里没有 images/videos，" +
            "说明这个 wechatauto 版本换了字段名。")
        : null,
      momentPreview
        ? h(
            "div",
            null,
            h("p", { className: "wc-hint" },
              `本地库共 ${momentPreview.total} 条，下面是最近 ${momentPreview.items.length} 条。` +
              (momentPreview.fields.length ? `原始字段：${momentPreview.fields.join(", ")}` : "")),
            h(
              "div",
              { className: "wc-sessions" },
              momentPreview.items.length === 0
                ? h("p", { className: "wc-hint" }, "没读到任何动态（本地缓存为空，或在微信里还没加载过朋友圈）。")
                : momentPreview.items.map((m) =>
                    h(
                      "div",
                      { className: "wc-persona-card", key: m.id || m.nickname + m.create_time },
                      h(
                        "div",
                        { className: "wc-persona-main" },
                        h(
                          "div",
                          { className: "wc-persona-title" },
                          h("span", { className: "wc-persona-name" }, m.nickname || "（无昵称）"),
                          m.own ? h("span", { className: "wc-badge" }, "自己") : null,
                          h("span", { className: "wc-key-state" }, formatMomentTime(m.create_time)),
                        ),
                        h("div", { className: "wc-persona-preview" },
                          (m.text || "").trim()
                            ? (m.text || "").replace(/\s+/g, " ").slice(0, 90)
                            : (m.mediaHint ? `[${m.mediaHint}]` : "（无正文）")),
                        h("div", { className: "wc-key-state", style: { marginTop: 2 } },
                          `id:${m.id || "—"} · 图 ${m.imageCount} · 视频 ${m.videoCount}` +
                          (m.mediaHint ? ` · ${m.mediaHint}` : "")),
                      ),
                    ),
                  ),
            ),
          )
        : null,
    ),

    // -- 更新（update tab）--
    activeTab === "update" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "更新"),
      // 项目地址：直接给出仓库主页，方便查 release / 提 issue。
      h("p", { className: "wc-hint" },
        "项目地址：",
        h("a", {
          href: `https://github.com/${config.github?.repo || "SunshnX/dsh-wechat-connecter"}`,
          target: "_blank",
          rel: "noreferrer",
          className: "wc-link",
        }, `github.com/${config.github?.repo || "SunshnX/dsh-wechat-connecter"}`),
      ),
      // 更新通道选择：正式版 / 开发版。
      h(
        "div",
        { className: "wc-row" },
        h("span", { className: "wc-setting-title" }, "更新通道"),
        h(
          "div",
          { className: "wc-seg" },
          ([["stable", "正式版"], ["prerelease", "开发版"]] as const).map(([key, label]) =>
            h("button", {
              key,
              type: "button",
              className: `wc-seg-item${updateChannel === key ? " wc-seg-active" : ""}`,
              disabled: busy || updating,
              onClick: () => {
                if (updateChannel === key) return;
                setUpdateChannel(key);
                setUpdateResult(null);
                setUpdateNotice(null);
              },
            }, label)
          ),
        ),
        h("span", { className: "wc-hint" },
          updateChannel === "stable" ? "正式版：只更新标记为非预发布的版本" : "开发版：包含预发布的最新版本"),
      ),
      h(
        "div",
        { className: "wc-actions" },
        h("button", {
          className: "wc-btn",
          disabled: busy || updating,
          onClick: () => run(() => api.checkUpdate(updateChannel).then((r) => setUpdateResult(r))),
        }, "检查更新"),
        h("button", {
          className: "wc-btn wc-btn-primary",
          disabled: busy || updating,
          onClick: () => { setUpdateProgress(null); run(() => api.installUpdate(updateChannel)); },
        }, updating ? "更新中…" : `更新${updateChannel === "stable" ? "正式版" : "开发版"}`),
        updateResult ? h("span", { className: updateResult.hasUpdate ? "wc-error" : "wc-success" }, updateResult.message) : null,
      ),
      // 进度条：下载阶段按字节推进，安装阶段按 CLI 输出推进。
      updateProgress
        ? h(
            "div",
            { className: "wc-progress" },
            h(
              "div",
              { className: "wc-progress-head" },
              h("span", null, updateProgress.phase),
              h("span", { className: "wc-progress-pct" }, updateProgress.percent < 0 ? "…" : `${updateProgress.percent}%`),
            ),
            h(
              "div",
              { className: "wc-progress-track" },
              h("div", {
                className: `wc-progress-fill${updateProgress.done ? (updateNotice?.ok === false ? " wc-progress-bad" : " wc-progress-ok") : ""}${updateProgress.percent < 0 ? " wc-progress-indeterminate" : ""}`,
                style: updateProgress.percent < 0 ? undefined : { width: `${Math.max(2, Math.min(100, updateProgress.percent))}%` },
              }),
            ),
            updateProgress.line ? h("div", { className: "wc-progress-line" }, updateProgress.line) : null,
          )
        : null,
      updateResult
        ? h("p", { className: "wc-hint" },
            `当前 ${updateResult.currentVersion} ｜ ${(updateResult.channel ?? updateChannel) === "stable" ? "正式版" : "开发版"}最新 ${updateResult.latestVersion ?? "—"}${updateResult.url ? ` ｜ ${updateResult.url}` : ""}`)
        : null,
      updateNotice
        ? h("p", { className: updateNotice.ok ? "wc-success" : "wc-error" }, updateNotice.message)
        : null,
      h("p", { className: "wc-hint" },
        `「更新${updateChannel === "stable" ? "正式版" : "开发版"}」会自动下载并安装对应通道的最新安装包到当前 DSH profile；装完需彻底退出并重开 DSH 生效。微信里发 /update 默认更新开发版，/update stable 更新正式版。`),
    ),

    // -- 主动关心（active tab）--
    activeTab === "active" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "主动关心（care）"),
      h(SettingRow, { title: "启用主动关心", desc: "没事时让模型主动找对方说句话，时机由规则判定、内容由模型自主决定", checked: config.care?.enabled ?? false, onChange: (v) => patch({ care: { ...config.care, enabled: v } } as any) }),
      h(SettingRow, {
        title: "搭话前看一眼朋友圈",
        desc: "触发主动关心时读最新一条朋友圈，带发布时间；有配图会一起发给模型。读不到就按原样打招呼",
        checked: config.care?.readMoments !== false,
        onChange: (v) => patch({ care: { ...config.care, readMoments: v } } as any),
      }),
      h(
        "div",
        { className: "wc-row" },
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "时间窗（逗号分隔，如 09:00-23:00）"),
          h("input", {
            className: "wc-input",
            value: (config.care?.windows ?? ["09:00-23:00"]).join(","),
            onChange: (e: any) => patch({ care: { ...config.care, windows: e.target.value.split(/[,，]/).map((s: string) => s.trim()).filter(Boolean) } } as any),
          }),
        ),
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "最小间隔（分钟）"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 1,
            value: config.care?.everyMinutes ?? 90,
            onChange: (e: any) => patch({ care: { ...config.care, everyMinutes: Math.max(1, Number(e.target.value) || 1) } } as any),
          }),
        ),
      ),
      h(
        "div",
        { className: "wc-row" },
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "每日上限"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            value: config.care?.maxPerDay ?? 6,
            onChange: (e: any) => patch({ care: { ...config.care, maxPerDay: Math.max(0, Number(e.target.value) || 0) } } as any),
          }),
        ),
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "对方活跃静默（分钟）"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            value: config.care?.quietAfterMinutes ?? 20,
            onChange: (e: any) => patch({ care: { ...config.care, quietAfterMinutes: Math.max(0, Number(e.target.value) || 0) } } as any),
          }),
        ),
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "轮询间隔（分钟）"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 1,
            max: 1440,
            value: config.care?.pollMinutes ?? 10,
            onChange: (e: any) => patch({ care: { ...config.care, pollMinutes: Math.max(1, Math.min(1440, Number(e.target.value) || 1)) } } as any),
          }),
        ),
      ),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "白名单对端（wxid 或名字，逗号分隔；空 = 所有已绑定对端）"),
        h("input", {
          className: "wc-input",
          value: (config.care?.targets ?? []).join(","),
          onChange: (e: any) => patch({ care: { ...config.care, targets: e.target.value.split(/[,，]/).map((s: string) => s.trim()).filter(Boolean) } } as any),
        }),
      ),
      h("p", { className: "wc-hint" }, `每 ${config.care?.pollMinutes ?? 10} 分钟轮询一次：时间窗内、距上次超过间隔、未超每日上限、对方不在静默期时，才会触发一次，由模型决定发什么（回复「(跳过)」则不发）。`),
      h(
        "div",
        { className: "wc-actions" },
        h("input", {
          className: "wc-input",
          placeholder: "测试对端 wxid（留空=第一个绑定对端）",
          value: careTestPeer,
          spellCheck: false,
          style: { maxWidth: 320 },
          onChange: (e: any) => setCareTestPeer(e.target.value),
        }),
        h("button", {
          className: "wc-btn wc-btn-primary",
          disabled: busy,
          onClick: () => run(() => api.careTest(careTestPeer.trim())),
        }, "测试一次"),
      ),
      h("p", { className: "wc-hint" }, "测试会绕过频率/时间窗/静默判定，立即让模型决定是否发一条；不会计入每日上限。"),
    ),

    // -- 记忆设置（memory tab）--
    activeTab === "memory" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "记忆设置"),
      h(SettingRow, { title: "启用文件式长期记忆", desc: "Agent 用 memory_read / memory_append / memory_rewrite 读写记忆，自动注入提示词", checked: config.memory?.enabled ?? true, onChange: (v) => patch({ memory: { ...(config.memory ?? { inject: true, layered: true, scopeMode: "conversation", injectMaxChars: 8000, maxBytes: 1048576, order: 0.5 }), enabled: v } } as any) }),
      h("div", { className: "wc-field" },
        h("span", { className: "wc-label" }, "记忆作用域（二选一）"),
        h("div", { className: "wc-seg" },
          [["conversation", "对话记忆", "按微信对端隔离，只在该对话可见、可写"],
           ["global", "全局记忆", "跨所有微信对端共享，所有对话都能读写"]].map(([key, label, desc]) =>
            h("button", {
              key,
              type: "button",
              className: `wc-seg-item${(config.memory?.scopeMode ?? "conversation") === key ? " wc-seg-active" : ""}`,
              title: desc,
              onClick: () => patch({ memory: { ...config.memory, scopeMode: key as "conversation" | "global" } } as any),
            }, label),
          ),
        ),
        h("p", { className: "wc-hint" }, (config.memory?.scopeMode ?? "conversation") === "global"
          ? "全局记忆：所有对话共用同一份记忆，跨对端积累。"
          : "对话记忆：每个微信对端各自一份记忆，互不干扰。"),
      ),
      h(SettingRow, { title: "自动注入提示词", desc: "每次装配提示词时注入已启用记忆（对话记忆优先，再拼全局记忆）；关闭则只保留工具，不自动注入", checked: config.memory?.inject ?? true, onChange: (v) => patch({ memory: { ...config.memory, inject: v } } as any) }),
      h(SettingRow, { title: "分层存储", desc: "core.md 存核心 + topics/*.md 存主题，附带主题索引", checked: config.memory?.layered ?? true, onChange: (v) => patch({ memory: { ...config.memory, layered: v } } as any) }),
      h(
        "div",
        { className: "wc-row" },
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, `注入上限（字符，当前 ${config.memory?.injectMaxChars ?? 8000}）`),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 500,
            value: config.memory?.injectMaxChars ?? 8000,
            onChange: (e: any) => patch({ memory: { ...config.memory, injectMaxChars: Math.max(0, Number(e.target.value) || 0) } } as any),
          }),
        ),
        h(
          "div",
          { className: "wc-field" },
          h("span", { className: "wc-label" }, "单文件上限（字节）"),
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 1024,
            value: config.memory?.maxBytes ?? 1048576,
            onChange: (e: any) => patch({ memory: { ...config.memory, maxBytes: Math.max(0, Number(e.target.value) || 0) } } as any),
          }),
        ),
      ),
      h("p", { className: "wc-hint" }, "记忆按所选作用域存储：对话记忆按微信对端隔离，全局记忆所有对话共用。下方列表可管理已绑定的会话。"),
      ),

    // -- 记忆图谱（memory tab）--
    activeTab === "memory" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" },
        "记忆图谱（3D）",
        h("button", { className: "wc-btn", style: { marginLeft: "auto", padding: "3px 10px" }, disabled: graphLoading, onClick: refreshGraph }, graphLoading ? "加载中…" : "刷新"),
      ),
      graphData
        ? h(MemoryGraph3D, { nodes: graphData.nodes, edges: graphData.edges })
        : h("p", { className: "wc-hint" }, graphLoading ? "正在读取记忆…" : "切到此页后自动加载。"),
      h("p", { className: "wc-hint" }, "蓝色=作用域、橙色=核心记忆、绿色=主题记忆；节点越大表示关联越多。亮蓝线是正文里的显式链接，紫线是共享标签，淡线是归属关系（点图例可开关）。点击节点看详情，搜索回车可直接飞到目标。"),
    ),

    // -- 会话绑定（memory tab）--
    activeTab === "memory" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, `已绑定会话（${sessions.length}）`),
      sessions.length === 0
        ? h("p", { className: "wc-hint" }, "还没有微信对端绑定到 DSH 会话。收到消息后会自动建立绑定。")
        : h(
            "div",
            { className: "wc-sessions" },
            sessions.map((s) => {
              const po = peersCfg[s.peer] ?? {};
              const opened = peerEditPeer === s.peer;
              const overridden = Object.keys(po).length > 0;
              return h(
                "div",
                { className: "wc-session-row", key: s.peer, style: { flexDirection: "column", alignItems: "stretch", gap: "4px" } },
                h(
                  "div",
                  { className: "wc-row", style: { justifyContent: "space-between", alignItems: "center" } },
                  h("span", {},
                    h("span", { className: "wc-session-peer" }, s.peer),
                    " ",
                    po.paused ? h("span", { className: "wc-badge" }, "已暂停") : null,
                    overridden && !po.paused ? h("span", { className: "wc-badge" }, "已覆盖") : null,
                  ),
                  h("span", { className: "wc-session-id" }, s.binding.sessionId),
                  h("span", { style: { display: "inline-flex", gap: "6px", alignItems: "center" } },
                    s.binding.peerType === "contact"
                      ? (config.ownerPeerId === s.peer
                          ? h(React.Fragment, null,
                              h("span", { key: "owner", className: "wc-badge" }, "主人"),
                              h("button", { key: "ownerbtn", className: "wc-btn", onClick: () => setOwnerPeer("") }, "取消主人"),
                            )
                          : h("button", { key: "ownerbtn", className: "wc-btn", title: "设为「主人」：静默指令与后续文件回传只认主人", onClick: () => setOwnerPeer(s.peer) }, "设为主人"))
                      : null,
                    h("button", { className: "wc-btn", onClick: () => setPeerEditPeer(opened ? "" : s.peer) }, opened ? "收起" : "按对端设置"),
                    h("button", {
                      className: "wc-btn wc-btn-danger",
                      title: "清空后，下次该对端发消息会用全新会话，之前的聊天记忆不再保留",
                      onClick: () => {
                        if (window.confirm(`清空与「${s.peer}」的对话记忆？\n\n该对端下次发消息会开启全新会话，之前的上下文将不再保留。`)) {
                          api.clearMemory(s.peer)
                            .then((list) => { setSessions(list); void refreshStatus(); })
                            .catch((e) => window.alert(String(e?.message ?? e)));
                        }
                      },
                    }, "清空记忆"),
                    h("button", { className: "wc-btn wc-btn-danger", onClick: () => api.unbindSession(s.peer).then(setSessions) }, "解绑"),
                  ),
                ),
                opened ? renderPeerEditor(s) : null,
              );
            }),
          ),
      sessions.length > 0
        ? h("p", { className: "wc-hint" }, "「清空记忆」会让该对端下次发消息时开启全新会话，此前上下文不再保留（正在回复时无法清空）。私聊对端可「设为主人」：静默指令与后续文件回传只认主人；「按对端设置」可单独暂停/控制发图、记忆、朋友圈与私聊策略。")
        : null,
      groupNotice
        ? h("p", { className: groupNotice.kind === "error" ? "wc-error" : "wc-success" }, groupNotice.text)
        : null,
      peerNotice
        ? h("p", { className: peerNotice.kind === "error" ? "wc-error" : "wc-success" }, peerNotice.text)
        : null,
    ),

    // -- 人设管理（persona tab）--
    activeTab === "persona" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" },
        loreKind === "persona" ? "人设管理" : "世界书管理",
        h("div", { className: "wc-seg", style: { marginLeft: "auto" } },
          [["persona", "人设"], ["worldbook", "世界书"]].map(([k, label]) =>
            h("button", {
              key: k,
              type: "button",
              className: `wc-seg-item${loreKind === k ? " wc-seg-active" : ""}`,
              onClick: () => { setLoreKind(k as any); setEditing(null); setPersonaName(""); setPersonaContent(""); },
            }, label),
          ),
        ),
      ),
      h("p", { className: "wc-hint" },
        loreKind === "persona"
          ? "人设作为系统提示词注入微信会话（最高优先级）。正文存为独立的 .md 文件，可直接编辑、备份、分享。切换后对新会话生效，已有会话重启后生效。"
          : "世界书是世界观 / 地名 / 人物关系的设定集，按关键词触发注入。写法：每个 # 标题开一个条目，标题下写「关键词: 星海, 学院」；不写关键词的条目每轮常驻。",
      ),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" },
          editing
            ? `编辑${loreKind === "persona" ? "人设" : "世界书"}「${editing}」— 名称`
            : `新建${loreKind === "persona" ? "人设" : "世界书"} — 名称`,
        ),
        h("input", {
          className: "wc-input",
          value: personaName,
          placeholder: loreKind === "persona" ? "小鲸" : "星海学院",
          onChange: (e: any) => setPersonaName(e.target.value),
        }),
      ),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "内容（Markdown）"),
        h("textarea", {
          className: "wc-textarea",
          style: { minHeight: loreKind === "worldbook" ? 180 : 240 },
          value: personaContent,
          onChange: (e: any) => setPersonaContent(e.target.value),
        }),
      ),
      h(
        "div",
        { className: "wc-actions" },
        h("button", { className: "wc-btn wc-btn-primary", onClick: saveLore }, `保存${loreKind === "persona" ? "人设" : "世界书"}`),
        h("button", { className: "wc-btn", onClick: () => personaFileRef.current?.click() }, "导入 .md"),
        h("input", {
          ref: personaFileRef,
          type: "file",
          accept: ".md,.markdown,.txt,text/markdown,text/plain",
          style: { display: "none" },
          onChange: (e: any) => {
            const file: File | undefined = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const text = String(reader.result ?? "");
              if (!text.trim()) { setPersonaError("文件是空的"); return; }
              setPersonaContent(text);
              const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
              const base = file.name.replace(/\.(md|markdown|txt)$/i, "");
              if (!personaName.trim()) setPersonaName((heading || base).slice(0, 40));
              setPersonaError(null);
              setPersonaNotice(`已导入 ${file.name}（${text.length} 字符），确认无误后点「保存」`);
            };
            reader.onerror = () => setPersonaError("读取文件失败");
            reader.readAsText(file, "utf-8");
          },
        }),
        editing
          ? h("button", { className: "wc-btn", onClick: () => { setEditing(null); setPersonaName(""); setPersonaContent(""); } }, "取消编辑")
          : null,
        personaNotice ? h("span", { className: "wc-success" }, personaNotice) : null,
        personaError ? h("span", { className: "wc-error" }, personaError) : null,
      ),
      loreKind === "persona"
        ? h(
            "div",
            { className: "wc-sessions" },
            (loreList?.personas ?? []).length === 0
              ? h("p", { className: "wc-hint" }, "还没有人设文件，先在上面新建一个或导入 .md。")
              : (loreList?.personas ?? []).map((item) =>
                  h(
                    "div",
                    { className: "wc-persona-card", key: item.name },
                    h(
                      "div",
                      { className: "wc-persona-main" },
                      h(
                        "div",
                        { className: "wc-persona-title" },
                        h("span", { className: "wc-persona-name" }, item.name),
                        item.active ? h("span", { className: "wc-badge wc-badge-running" }, "当前") : null,
                        h("span", { className: "wc-key-state" }, `${(item.size / 1024).toFixed(1)} KB`),
                      ),
                      h("div", { className: "wc-persona-preview" }, item.preview || "（空）"),
                    ),
                    h(
                      "div",
                      { className: "wc-persona-actions" },
                      item.active
                        ? h("button", { className: "wc-btn", onClick: () => api.loreSetActive("persona", "").then(refreshLore) }, "停用")
                        : h("button", { className: "wc-btn", onClick: () => api.loreSetActive("persona", item.name).then(refreshLore) }, "启用"),
                      h("button", { className: "wc-btn", onClick: () => startEdit(item.name) }, "编辑"),
                      h("button", {
                        className: "wc-btn wc-btn-danger",
                        onClick: () => { if (window.confirm(`删除人设「${item.name}」？`)) void api.loreDelete("persona", item.name).then(refreshLore); },
                      }, "删除"),
                    ),
                  ),
                ),
          )
        : h(
            "div",
            { className: "wc-sessions" },
            (loreList?.worldbooks ?? []).length === 0
              ? h("p", { className: "wc-hint" }, "还没有世界书。新建一个，用 # 分条目、关键词: 声明触发词。")
              : (loreList?.worldbooks ?? []).map((item) =>
                  h(
                    "div",
                    { className: "wc-persona-card", key: item.name },
                    h(
                      "div",
                      { className: "wc-persona-main" },
                      h(
                        "div",
                        { className: "wc-persona-title" },
                        h("span", { className: "wc-persona-name" }, item.name),
                        item.active ? h("span", { className: "wc-badge wc-badge-running" }, "当前") : null,
                        h("span", { className: "wc-key-state" }, `${item.entries ?? 0} 条目 · ${item.keys ?? 0} 关键词`),
                      ),
                      h("div", { className: "wc-persona-preview" }, item.preview || "（空）"),
                    ),
                    h(
                      "div",
                      { className: "wc-persona-actions" },
                      item.active
                        ? h("button", { className: "wc-btn", onClick: () => api.loreSetActive("worldbook", "").then(refreshLore) }, "停用")
                        : h("button", { className: "wc-btn", onClick: () => api.loreSetActive("worldbook", item.name).then(refreshLore) }, "启用"),
                      h("button", { className: "wc-btn", onClick: () => startEdit(item.name) }, "编辑"),
                      h("button", {
                        className: "wc-btn wc-btn-danger",
                        onClick: () => { if (window.confirm(`删除世界书「${item.name}」？`)) void api.loreDelete("worldbook", item.name).then(refreshLore); },
                      }, "删除"),
                    ),
                  ),
                ),
          ),
      h("div", { className: "wc-divider" }),
      h(SettingRow, {
        title: "自动懂梗",
        desc: loreList
          ? `收到消息时先查本地词库，命中的梗把解释拼进本轮上下文，模型无需主动提问（当前 ${loreList.memesCount} 条）`
          : "收到消息时先查本地词库，命中的梗自动注入上下文",
        checked: config.memes?.enabled !== false,
        onChange: (v) => patch({ memes: { ...config.memes, enabled: v } } as any),
      }),
      h("p", { className: "wc-hint" },
        "词库文件：",
        h("code", { className: "wc-graph-path" }, loreList?.dirs?.memes ?? "memes.json"),
      ),
      h(
        "div",
        { className: "wc-actions" },
        h("button", {
          className: "wc-btn",
          disabled: memesStatus.downloading,
          onClick: () => {
            setMemesNotice(null);
            api.downloadMemes()
              .then((r) => { setMemesNotice(r.message); refreshStatus(); })
              .catch((err: any) => setMemesNotice(String(err?.message ?? err ?? "下载失败")));
          },
        }, memesStatus.downloading ? "下载中…" : "联网下载离线词库"),
        h("span", { className: "wc-hint" }, "从项目 release 拉一份完整词库；你手工改过或自建的词条会保留，只补缺的。"),
        memesNotice ? h("span", { className: "wc-success" }, memesNotice) : null,
      ),
      // 下载进度条（复用更新页的样式）
      memesStatus.progress
        ? h(
            "div",
            { className: "wc-progress" },
            h(
              "div",
              { className: "wc-progress-head" },
              h("span", null, memesStatus.progress.phase),
              h("span", { className: "wc-progress-pct" },
                memesStatus.progress.percent < 0 ? "…" : `${memesStatus.progress.percent}%`),
            ),
            h(
              "div",
              { className: "wc-progress-bar" },
              h("div", {
                className: "wc-progress-fill" + (memesStatus.progress.done && memesStatus.progress.phase === "失败" ? " error" : ""),
                style: { width: `${Math.max(2, Math.min(100, memesStatus.progress.percent < 0 ? 8 : memesStatus.progress.percent))}%` },
              }),
            ),
            memesStatus.progress.line
              ? h("div", { className: "wc-progress-line" }, memesStatus.progress.line)
              : null,
          )
        : null,
      h("p", { className: "wc-hint" }, "键是梗名，值里写 summary（释义）/ aliases（别名）/ usage（怎么接）/ origin（出处）。词条名建议 ≥2 字，单字梗请补别名（如「典」加「典中典 / 太典了」），否则容易误中「字典」这类词。改完下一轮生效。"),
      h("div", { className: "wc-divider" }),
      h(
        "div",
        { className: "wc-field" },
        h("span", { className: "wc-label" }, "新建会话的 Agent 预设"),
        presetInfo && !presetInfo.available
          ? h("span", { className: "wc-hint" }, "当前 DSH 没有 agentPresets 服务（需要 0.3.0+），此项不生效")
          : h(
              "select",
              {
                className: "wc-input",
                value: config.agentPreset ?? "",
                onChange: (e: any) => patch({ agentPreset: e.target.value } as any),
              },
              h("option", { value: "" }, "不指定（默认）"),
              (presetInfo?.presets ?? []).map((p) =>
                h(
                  "option",
                  { key: p.id, value: p.id, disabled: p.broken },
                  `${p.name && p.name !== p.id ? `${p.name}（${p.id}）` : p.id}${p.broken ? " [不可用]" : ""}`,
                ),
              ),
            ),
      ),
      h(
        "p",
        { className: "wc-hint" },
        "插件自动新建会话时挂载这个 Agent 预设（如「聊天模式」）。只影响之后新建的会话；选「不指定」则不挂任何预设。",
      ),
    ),
    activeTab === "bridge" && h(
      "div",
      { className: "wc-card" },
      h(
        "div",
        { className: "wc-card-title", style: { justifyContent: "space-between" } },
        "实时日志",
        h(
          "div",
          { className: "wc-actions" },
          h(
            "label",
            { className: "wc-autoscroll", title: "新日志自动滚动到底部" },
            h("span", null, "自动滚动"),
            h(Switch, { checked: autoScroll, onChange: setAutoScroll }),
          ),
          h("button", { className: "wc-btn", onClick: () => { logCache.logs = []; setLogs([]); } }, "清空"),
        ),
      ),
      h(
        "div",
        { className: "wc-log", ref: logBox, onWheel: (e: any) => { if (e.deltaY < 0 && autoScroll) setAutoScroll(false); } },
        logs.length === 0
          ? h("span", { className: "wc-log-line", style: { color: "#6e7681" } }, "暂无日志。启动桥接后会在这里实时显示。")
          : logs.map((l) =>
              h(
                "div",
                { className: "wc-log-line" + (l.level === "error" ? " error" : l.level === "warn" ? " warn" : ""), key: l.seq },
                h("span", { className: "wc-log-time" }, `[${fmtTime(l.time)}]`),
                l.text,
              ),
            ),
      ),
    ),

    // -- 发送与诊断（bridge tab，v0.5.8）--
    activeTab === "bridge" && h(
      "div",
      { className: "wc-card" },
      h("div", { className: "wc-card-title" }, "发送与诊断"),
      h(
        "div",
        { className: "wc-actions" },
        h("button", {
          className: "wc-btn wc-btn-primary",
          disabled: sendTestBusy || status !== "running",
          title: status !== "running" ? "桥接运行中才能测试发送" : "向微信「文件传输助手」发一条带随机编号的测试消息",
          onClick: doSendTest,
        }, sendTestBusy ? "发送中…" : "测试发送到文件传输助手"),
        h(
          "label",
          { className: "wc-autoscroll", title: "默认导出脱敏包（不含日志原文和消息预览）；勾选后才附带最近日志原文" },
          h("span", null, "包含日志原文"),
          h(Switch, { checked: diagIncludeLogs, onChange: setDiagIncludeLogs }),
        ),
        h("button", { className: "wc-btn", disabled: diagBusy, onClick: doExportDiag }, diagBusy ? "导出中…" : "导出诊断包"),
      ),
      sendNotice
        ? h("p", { className: sendNotice.kind === "error" ? "wc-error" : "wc-success" }, sendNotice.text)
        : null,
      sendTestResult
        ? h("p", { className: sendTestResult.ok ? "wc-success" : "wc-error" },
            `测试结果：编号 ${sendTestResult.code} · ${sendReceiptLabel(sendTestResult.receipt)} · ${sendTestResult.stage}` +
            (sendTestResult.detail ? `（${sendTestResult.detail}）` : ""))
        : null,
      diagResult
        ? h("p", { className: "wc-hint" }, `诊断包：${diagResult.path}（${(diagResult.bytes / 1024).toFixed(1)} KB，${diagResult.includeLogs ? "含日志原文" : "已脱敏"}）`)
        : null,
      h(
        "div",
        { className: "wc-card-title", style: { justifyContent: "space-between", marginTop: "10px" } },
        `发送记录（${sendTasks.length}）`,
        h(
          "div",
          { className: "wc-actions" },
          h(
            "label",
            { className: "wc-autoscroll" },
            h("span", null, "只看异常"),
            h(Switch, { checked: onlyProblems, onChange: setOnlyProblems }),
          ),
          h("button", { className: "wc-btn", onClick: () => { refreshSendTasks(); } }, "刷新"),
        ),
      ),
      (() => {
        const list = onlyProblems
          ? sendTasks.filter((t) => ["failed", "unconfirmed"].includes(String(t.receipt ?? t.state)))
          : sendTasks;
        if (list.length === 0) {
          return h("p", { className: "wc-hint" }, sendTasks.length === 0 ? "还没有发送记录。收发消息后会在这里显示每条回复的回执状态。" : "没有异常记录。");
        }
        return h(
          "div",
          { className: "wc-sessions" },
          list.map((t) =>
            h(
              "div",
              { className: "wc-session-row", key: t.id, style: { flexDirection: "column", alignItems: "stretch", gap: "2px" } },
              h(
                "div",
                { className: "wc-row", style: { justifyContent: "space-between", alignItems: "center" } },
                h("span", { className: "wc-session-peer" }, `${fmtTime(t.startedAt)} · ${t.peerName || t.peer}`),
                h("span", {},
                  h("span", { className: "wc-badge" }, sendReceiptLabel(String(t.state))),
                  " ",
                  h("span", { className: "wc-hint" }, `${t.kind ?? "reply"}${t.bubbles ? ` · ${t.bubbles}条` : ""}${t.elapsedMs !== undefined ? ` · ${t.elapsedMs}ms` : ""}${t.stage ? ` · ${t.stage}` : ""}`),
                ),
              ),
              h("div", { className: "wc-hint" }, `${t.textPreview || (t.textLength ? `（${t.textLength} 字）` : "—")}${t.detail ? ` ｜ ${t.detail}` : ""}`),
            ),
          ),
        );
      })(),
      h("p", { className: "wc-hint" }, "回执四级：已确认（微信库核到发出记录）/ 已发送（提交完成但未见 DB 记录）/ 待核对（提交后结果不明，先看微信原会话，不要重复点发送）/ 失败。待核对与失败都不会自动重发。"),
    ),
  );
}
