// 连接：桥接状态/依赖、发送记录与诊断、实时日志、账号与更新（合并原「桥接」「更新」）。

import * as React from "react";
import { Badge, Card, Field, Fold, Notice, ProgressBar, Segmented, Switch, fmtTime, h, sendReceiptLabel } from "../ui";
import { useWechat } from "../store";
import type { DiagExportResult, SendTestResult } from "../api";

export function ConnectionTab() {
  const s = useWechat();
  const cfg = s.config!;
  const [accounts, setAccounts] = React.useState<string[]>([]);
  const [sendNotice, setSendNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [sendTestBusy, setSendTestBusy] = React.useState(false);
  const [sendTestResult, setSendTestResult] = React.useState<SendTestResult | null>(null);
  const [diagIncludeLogs, setDiagIncludeLogs] = React.useState(false);
  const [diagBusy, setDiagBusy] = React.useState(false);
  const [diagResult, setDiagResult] = React.useState<DiagExportResult | null>(null);
  const [onlyProblems, setOnlyProblems] = React.useState(false);

  const { refreshSendTasks } = s;
  React.useEffect(() => {
    refreshSendTasks();
    const timer = setInterval(refreshSendTasks, 2000);
    return () => clearInterval(timer);
  }, [refreshSendTasks]);

  const badge =
    s.status === "running" ? h(Badge, { tone: "running" }, "运行中")
      : s.status === "starting" ? h(Badge, { tone: "starting" }, "启动中")
        : s.status === "error" ? h(Badge, { tone: "error" }, "错误")
          : h(Badge, { tone: "stopped" }, "已停止");

  const installProgress = s.depsInstalling && s.depsProgress
    ? h(ProgressBar, {
        percent: s.depsProgress.percent,
        phase: s.depsProgress.phase,
        line: s.depsProgress.line,
      })
    : null;

  const loadAccounts = () => {
    s.api.listAccounts().then((r) => setAccounts(r.accounts)).catch(() => setAccounts([]));
  };

  const doSendTest = () => {
    if (!window.confirm("向微信「文件传输助手」发送一条带随机编号的测试消息？\n\n会真实发送一条消息，用于核对发送链路与回执。")) return;
    setSendNotice(null);
    setSendTestResult(null);
    setSendTestBusy(true);
    s.api.sendTest()
      .then((r) => { setSendTestResult(r); refreshSendTasks(); })
      .catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) }))
      .finally(() => setSendTestBusy(false));
  };

  const doExportDiag = () => {
    setSendNotice(null);
    setDiagBusy(true);
    s.api.exportDiagnostics(diagIncludeLogs)
      .then((r) => { setDiagResult(r); setSendNotice({ kind: "success", text: `诊断包已导出：${r.path}` }); })
      .catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) }))
      .finally(() => setDiagBusy(false));
  };

  const checkUpdates = () => {
    s.setUpdateNotice(null);
    void s.run(() => s.api.checkUpdate(s.updateChannel).then((r) => { s.setUpdateResult(r); return r; }));
  };
  const installUpdate = () => {
    s.setUpdateProgress(null);
    void s.run(() => s.api.installUpdate(s.updateChannel));
  };

  const tasks = onlyProblems
    ? s.sendTasks.filter((t) => ["failed", "unconfirmed"].includes(String(t.receipt ?? t.state)))
    : s.sendTasks;

  return h(
    "div",
    { className: "wc-pane" },

    // -- 桥接状态 --
    h(
      Card,
      {
        icon: "link",
        title: "微信桥接",
        desc: "本地 Python 桥接读取微信消息并通过桌面前台/后台通道发送；改账号或发送通道后需重启桥接生效。",
        actions: [
          h("button", {
            key: "start", className: "wc-btn wc-btn-primary",
            disabled: s.busy || s.status === "running" || s.status === "starting",
            onClick: () => s.run(() => s.api.start()),
          }, "启动桥接"),
          h("button", {
            key: "stop", className: "wc-btn",
            disabled: s.busy || s.status === "stopped",
            onClick: () => s.run(() => s.api.stop()),
          }, "停止"),
          h("button", {
            key: "check", className: "wc-btn",
            disabled: s.busy || s.depsInstalling,
            onClick: () => s.run(() => s.api.checkDeps().then(s.setDepsInfo)),
          }, "检查依赖"),
          h("button", {
            key: "install", className: "wc-btn",
            disabled: s.busy || s.depsInstalling,
            title: "安装依赖；已装旧版 wechatauto 时会先备份再升到 GitHub 最新 release",
            onClick: () => s.run(() => s.api.installDeps()),
          }, s.depsInstalling ? "安装中…" : "安装依赖"),
          s.depsInfo?.importError
            ? h("button", {
                key: "pywin32", className: "wc-btn wc-btn-primary",
                disabled: s.busy || s.depsInstalling,
                onClick: () => s.run(() => s.api.repairPywin32()),
              }, "修复 pywin32")
            : null,
        ].filter(Boolean),
      },
      h("div", { className: "wc-inline" }, badge, s.lastError ? h("span", { className: "wc-error" }, s.lastError) : null),
      s.notice ? h(Notice, { kind: s.notice.kind }, s.notice.text) : null,
      s.depsInfo
        ? h("p", { className: "wc-hint" }, `Python：${s.depsInfo.python || "—"} ｜ wechatauto：${s.depsInfo.wechatautoVersion || "未安装"}`)
        : null,
      s.depsInfo?.message ? h("p", { className: s.depsInfo.ok ? "wc-hint" : "wc-error" }, s.depsInfo.message) : null,
      installProgress,
      h(
        Fold,
        { title: "wechatauto 版本与回退", desc: "「安装依赖」会自动安装 GitHub 上 wechatauto-replica 的最新正式 release；已装旧版时先物理备份再升级，失败自动回退。" },
        h("p", { className: "wc-hint" },
          s.upgradeInfo?.targetVersion
            ? `目标版本：${s.upgradeInfo.targetVersion}${s.upgradeInfo.targetSource === "fallback" ? "（查询失败，退回内置兜底版本）" : ""}`
            : "目标版本：检查依赖后显示"),
        s.upgradeInfo?.state
          ? h("p", { className: "wc-hint" },
              `当前：${s.upgradeInfo.state.installedVersion || s.depsInfo?.wechatautoVersion || "—"} ｜ 升级前备份：${s.upgradeInfo.state.fromVersion || "无"}`)
          : null,
        s.upgradeInfo?.state?.message
          ? h("p", { className: s.upgradeInfo.state.status === "failed" ? "wc-error" : "wc-hint" }, s.upgradeInfo.state.message)
          : null,
        h(
          "div",
          { className: "wc-actions" },
          h("button", {
            className: "wc-btn",
            disabled: s.busy || s.depsInstalling || !s.upgradeInfo?.state?.backupPath,
            title: "回退到升级前的版本（从物理备份精确还原）",
            onClick: () => s.run(() => s.api.rollbackDeps()),
          }, "回退到升级前版本"),
          h("button", {
            className: "wc-btn",
            disabled: s.busy || s.depsInstalling,
            onClick: () => s.run(() => s.api.upgradeState(true).then(s.setUpgradeInfo)),
          }, "刷新状态"),
        ),
      ),
    ),

    // -- 发送与诊断 --
    h(
      Card,
      {
        icon: "send",
        title: "发送与诊断",
        desc: "核对每条回复的回执状态、测试发送链路，或导出一份脱敏诊断包。",
        actions: [
          h("button", {
            key: "test", className: "wc-btn wc-btn-primary",
            disabled: sendTestBusy || s.status !== "running",
            title: s.status !== "running" ? "桥接运行中才能测试发送" : "向微信「文件传输助手」发一条带随机编号的测试消息",
            onClick: doSendTest,
          }, sendTestBusy ? "发送中…" : "测试发送"),
          h("label", { key: "logs", className: "wc-autoscroll", title: "默认导出脱敏包（不含日志原文和消息预览）；勾选后才附带最近日志原文" },
            h("span", null, "包含日志原文"),
            h(Switch, { checked: diagIncludeLogs, onChange: setDiagIncludeLogs }),
          ),
          h("button", { key: "diag", className: "wc-btn", disabled: diagBusy, onClick: doExportDiag }, diagBusy ? "导出中…" : "导出诊断包"),
        ],
      },
      sendNotice ? h(Notice, { kind: sendNotice.kind }, sendNotice.text) : null,
      sendTestResult
        ? h(Notice, { kind: sendTestResult.ok ? "success" : "error" },
            `测试编号 ${sendTestResult.code} · ${sendReceiptLabel(sendTestResult.receipt)} · ${sendTestResult.stage}` +
            (sendTestResult.detail ? `（${sendTestResult.detail}）` : ""))
        : null,
      diagResult
        ? h("p", { className: "wc-hint" }, `诊断包：${diagResult.path}（${(diagResult.bytes / 1024).toFixed(1)} KB，${diagResult.includeLogs ? "含日志原文" : "已脱敏"}）`)
        : null,
      h(
        "div",
        { className: "wc-card-head", style: { marginTop: "2px" } },
        h("h3", { className: "wc-card-title" }, `发送记录 · ${s.sendTasks.length}`),
        h("div", { className: "wc-actions" },
          h("label", { className: "wc-autoscroll" },
            h("span", null, "只看异常"),
            h(Switch, { checked: onlyProblems, onChange: setOnlyProblems }),
          ),
          h("button", { className: "wc-btn wc-btn-sm", onClick: refreshSendTasks }, "刷新"),
        ),
      ),
      tasks.length === 0
        ? h("p", { className: "wc-hint" }, s.sendTasks.length === 0 ? "还没有发送记录。收发消息后会在这里显示每条回复的回执状态。" : "没有异常记录。")
        : h(
            "div",
            { className: "wc-list" },
            tasks.map((t) =>
              h(
                "div",
                { className: "wc-item", key: t.id },
                h(
                  "div",
                  { className: "wc-item-row" },
                  h("span", { className: "wc-item-title" }, `${fmtTime(t.startedAt)} · ${t.peerName || t.peer}`),
                  h("span", { className: "wc-inline" },
                    h(Badge, { tone: t.state === "failed" ? "error" : t.state === "unconfirmed" ? "starting" : t.state === "sent" || t.state === "confirmed" ? "running" : "plain" }, sendReceiptLabel(String(t.state))),
                    h("span", { className: "wc-mono" }, `${t.kind ?? "reply"}${t.bubbles ? ` · ${t.bubbles}条` : ""}${t.elapsedMs !== undefined ? ` · ${t.elapsedMs}ms` : ""}${t.stage ? ` · ${t.stage}` : ""}`),
                  ),
                ),
                h("div", { className: "wc-item-preview" }, `${t.textPreview || (t.textLength ? `（${t.textLength} 字）` : "—")}${t.detail ? ` ｜ ${t.detail}` : ""}`),
              ),
            ),
          ),
      h("p", { className: "wc-hint" }, "回执四级：已确认（微信库核到发出记录）· 已发送（提交完成，未见 DB 记录）· 待核对（提交后结果不明，先看微信原会话，不要重复点发送）· 失败。待核对与失败都不会自动重发。"),
    ),

    // -- 实时日志 --
    h(
      Card,
      {
        icon: "terminal",
        title: "实时日志",
        actions: [
          h("label", { key: "auto", className: "wc-autoscroll", title: "新日志自动滚动到底部" },
            h("span", null, "自动滚动"),
            h(Switch, { checked: s.autoScroll, onChange: s.setAutoScroll }),
          ),
          h("button", {
            key: "clear", className: "wc-btn wc-btn-sm",
            onClick: s.clearLogs,
          }, "清空"),
        ],
      },
      h(
        "div",
        { className: "wc-log", ref: s.logBox, onWheel: (e: any) => { if (e.deltaY < 0 && s.autoScroll) s.setAutoScroll(false); } },
        s.logs.length === 0
          ? h("span", { className: "wc-log-line", style: { color: "#6e7681" } }, "暂无日志。启动桥接后会在这里实时显示。")
          : s.logs.map((l) =>
              h("div", { className: "wc-log-line" + (l.level === "error" ? " error" : l.level === "warn" ? " warn" : ""), key: l.seq },
                h("span", { className: "wc-log-time" }, `[${fmtTime(l.time)}]`),
                l.text,
              ),
            ),
      ),
    ),

    // -- 账号与更新 --
    h(
      Card,
      { icon: "user", title: "账号与更新", desc: "固定微信账号（双开守卫）与插件版本更新。" },
      h(
        "div",
        { className: "wc-row", style: { alignItems: "flex-end" } },
        h(Field, { label: "固定账号（账号目录名，留空 = 自动探测）", style: { flex: "1 1 260px" } },
          h("input", {
            className: "wc-input", value: cfg.account ?? "", placeholder: "例如 wxid_xxx，或留空自动",
            spellCheck: false, onChange: (e: any) => { void s.patch({ account: e.target.value } as any); },
          }),
        ),
        h("button", { className: "wc-btn", onClick: loadAccounts }, "枚举账号"),
      ),
      accounts.length > 0
        ? h("div", { className: "wc-actions" },
            h("span", { className: "wc-hint" }, "本机账号："),
            accounts.map((a) =>
              h("button", {
                key: a,
                className: "wc-btn wc-btn-sm" + (cfg.account === a ? " wc-btn-primary" : ""),
                onClick: () => { void s.patch({ account: a } as any); },
              }, a),
            ),
          )
        : null,
      h("p", { className: "wc-hint" }, "双开微信时固定到指定账号，避免读库/发消息落到错误账号；改完需重启桥接。"),
      h("div", { className: "wc-divider" }),
      h(
        "div",
        { className: "wc-inline", style: { justifyContent: "space-between" } },
        h("div", null,
          h("div", { className: "wc-card-title" }, "插件更新"),
          h("p", { className: "wc-card-desc" },
            "项目地址：",
            h("a", { href: `https://github.com/${cfg.github?.repo || "SunshnX/dsh-wechat-connecter"}`, target: "_blank", rel: "noreferrer", className: "wc-link" },
              `github.com/${cfg.github?.repo || "SunshnX/dsh-wechat-connecter"}`),
          ),
        ),
        h(Segmented, {
          options: [["stable", "正式版"], ["prerelease", "开发版"]],
          value: s.updateChannel,
          disabled: s.busy || s.updating,
          onChange: (v) => { s.setUpdateChannel(v as any); s.setUpdateResult(null); s.setUpdateNotice(null); },
        }),
      ),
      h("div", { className: "wc-actions" },
        h("button", { className: "wc-btn", disabled: s.busy || s.updating, onClick: checkUpdates }, "检查更新"),
        h("button", { className: "wc-btn wc-btn-primary", disabled: s.busy || s.updating, onClick: installUpdate }, s.updating ? "更新中…" : `更新${s.updateChannel === "stable" ? "正式版" : "开发版"}`),
        h("span", { className: "wc-hint" }, s.updateChannel === "stable" ? "只更新标记为非预发布的版本" : "包含预发布的最新版本"),
      ),
      s.updateProgress ? h(ProgressBar, { percent: s.updateProgress.percent, phase: s.updateProgress.phase, line: s.updateProgress.line, done: s.updateProgress.done, bad: s.updateNotice?.ok === false }) : null,
      s.updateResult
        ? h(Notice, { kind: s.updateResult.hasUpdate ? "warn" : "success" },
            `${s.updateResult.message}（当前 ${s.updateResult.currentVersion} ｜ ${(s.updateResult.channel ?? s.updateChannel) === "stable" ? "正式版" : "开发版"}最新 ${s.updateResult.latestVersion ?? "—"}）`)
        : null,
      s.updateNotice && !s.updateResult ? h(Notice, { kind: s.updateNotice.ok ? "success" : "error" }, s.updateNotice.message) : null,
      h("p", { className: "wc-hint" }, `更新会自动下载并安装到当前 DSH profile；装完需彻底退出并重开 DSH。微信里发 /update 默认更新开发版，/update stable 更新正式版。`),
    ),
  );
}
