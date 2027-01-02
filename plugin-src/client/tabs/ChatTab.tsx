// 对话：触发规则（私聊/群聊 + 群聊高级规则）、拟人化、语音、模型与工作区。
// 合并原「回复」「工作区」两个 tab 的全部内容。

import * as React from "react";
import { Card, Field, Fold, Notice, SettingRow, h } from "../ui";
import { useWechat } from "../store";
import type { GroupColdStartConfig, GroupMemberOverrideConfig, GroupRuleConfig } from "../api";

/** 小型数字输入：空串 = 未设置（undefined），非法值回退 0。 */
function numInput(
  value: number | undefined,
  placeholder: string,
  min: number,
  max: number,
  onValue: (v: number | undefined) => void,
) {
  return h("input", {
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
}

export function ChatTab() {
  const s = useWechat();
  const cfg = s.config!;
  const gcfg = cfg.group;
  const [botNameNotice, setBotNameNotice] = React.useState<string | null>(null);
  const [voiceKeyInput, setVoiceKeyInput] = React.useState("");
  const [voiceNotice, setVoiceNotice] = React.useState<string | null>(null);
  const [groupNotice, setGroupNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [groupEditPeer, setGroupEditPeer] = React.useState("");
  const [groupMembers, setGroupMembers] = React.useState<Array<{ username: string; name: string }>>([]);
  const [groupMembersLoading, setGroupMembersLoading] = React.useState(false);
  const [groupMembersError, setGroupMembersError] = React.useState("");

  const { refreshVoiceCred } = s;
  React.useEffect(() => { refreshVoiceCred(); }, [refreshVoiceCred, cfg.voiceApiKeySet]);

  // -- 保存辅助 --------------------------------------------------------------
  const setPrivate = (p: Record<string, any>) => { void s.patch({ private: { ...cfg.private, ...p } } as any); };
  const setGroup = (p: Record<string, any>) => { void s.patch({ group: { ...cfg.group, ...p } } as any); };
  const setHumanize = (p: Record<string, any>) => { void s.patch({ humanize: { ...cfg.humanize, ...p } } as any); };

  const useWechatNickname = () => {
    setBotNameNotice(null);
    s.api.selfNickname()
      .then((r) => {
        const n = String(r.nickname ?? "").trim();
        if (!n) { setBotNameNotice("没读到微信昵称（可能微信未登录或账号缓存无昵称），请手动填写电脑微信登录账号的昵称。"); return; }
        return s.patch({ botName: n }).then(() => setBotNameNotice(`已填入微信昵称：${n}`));
      })
      .catch((e) => setBotNameNotice(String(e?.message ?? e)));
  };

  const modelValue = cfg.model?.provider && cfg.model?.model ? `${cfg.model.provider}/${cfg.model.model}` : "";
  const followLabel = s.models?.current?.provider
    ? `跟随默认（${s.models.current.provider} / ${s.models.current.model}）`
    : "跟随默认（工作区）";
  const onModelChange = (v: string) => {
    if (!v) { void s.patch({ model: { provider: "", model: "" } } as any); return; }
    const idx = v.indexOf("/");
    void s.patch({ model: { provider: v.slice(0, idx), model: v.slice(idx + 1) } } as any);
  };

  const saveVoiceKey = () => {
    const v = voiceKeyInput.trim();
    if (!v) return;
    s.patch({}, v)
      .then(() => { setVoiceKeyInput(""); setVoiceNotice("API Key 已更新"); refreshVoiceCred(); })
      .catch((err: any) => setVoiceNotice(String(err?.message ?? err ?? "保存失败")));
  };
  const clearVoiceKey = () => {
    if (!window.confirm("删除已保存的 API Key？删除后语音识别会立即关闭。")) return;
    s.patch({ voiceRecognition: false }, null)
      .then(() => { setVoiceKeyInput(""); setVoiceNotice("API Key 已清除"); refreshVoiceCred(); })
      .catch((err: any) => setVoiceNotice(String(err?.message ?? err ?? "清除失败")));
  };

  // -- 群聊规则 --------------------------------------------------------------
  const gDefaults: GroupColdStartConfig = {
    enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2,
    ...(gcfg.coldStart ?? {}),
  };
  const gPerGroup: Record<string, GroupRuleConfig> = gcfg.perGroup ?? {};
  const groupPeers = s.sessions.filter((x) => x.binding.peerType === "group" || x.peer.endsWith("@chatroom"));

  const saveGroupPatch = (p: Record<string, any>, okText?: string) => {
    setGroupNotice(null);
    return s.patch({ group: { ...cfg.group, ...p } } as any)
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
    void saveGroupPatch({ perGroup: next }, "已清除该群单独设置");
  };
  const loadGroupMembers = (peer: string) => {
    setGroupMembers([]);
    setGroupMembersError("");
    setGroupMembersLoading(true);
    s.api.groupMembers(peer)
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
    if (next === null || (next.mode === "follow" && next.probability === undefined)) delete members[wxid];
    else members[wxid] = next;
    void saveGroupRule(peer, { ...rule, members });
  };

  const renderGroupEditor = (peer: string, rule: GroupRuleConfig) => {
    const cs: GroupColdStartConfig = { ...gDefaults, ...(rule.coldStart ?? {}) };
    const ruleMembers = rule.members ?? {};
    const merged: Array<{ username: string; name: string }> = [];
    const seen = new Set<string>();
    for (const m of groupMembers) {
      if (!m.username || seen.has(m.username)) continue;
      seen.add(m.username);
      merged.push({ username: m.username, name: m.name || m.username });
    }
    for (const wxid of Object.keys(ruleMembers)) {
      if (!seen.has(wxid)) { seen.add(wxid); merged.push({ username: wxid, name: wxid }); }
    }
    return h(
      "div",
      { className: "wc-section", style: { marginTop: "4px" } },
      h("div", { className: "wc-grid" },
        h(Field, { label: "本群插话概率（留空跟随全局）" }, numInput(rule.probability, String(gcfg.probability ?? 0), 0, 100, (v) => saveGroupRule(peer, { ...rule, probability: v }))),
        h(Field, { label: "本群冷却（秒）" }, numInput(rule.cooldownSec, String(gcfg.cooldownSec ?? 120), 0, 86400, (v) => saveGroupRule(peer, { ...rule, cooldownSec: v }))),
        h(Field, { label: "每分钟上限（0=不限）" }, numInput(rule.maxPerMinute, String(gcfg.maxPerMinute ?? 0), 0, 600, (v) => saveGroupRule(peer, { ...rule, maxPerMinute: v }))),
        h(Field, { label: "追问窗口（分钟）" }, numInput(rule.followUpMinutes, String(gcfg.followUpMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, followUpMinutes: v }))),
        h(Field, { label: "静默时长（分钟，0=关）" }, numInput(rule.silenceMinutes, String(gcfg.silenceMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, silenceMinutes: v }))),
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
        ? h("div", { className: "wc-grid" },
            h(Field, { label: "安静多久后（分钟）" }, numInput(cs.idleMinutes, String(gDefaults.idleMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), idleMinutes: v } }))),
            h(Field, { label: "时间窗" },
              h("input", {
                className: "wc-input", type: "text", placeholder: gDefaults.window, spellCheck: false,
                value: rule.coldStart?.window ?? "",
                onChange: (e: any) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), window: e.target.value } }),
              }),
            ),
            h(Field, { label: "最小间隔（分钟）" }, numInput(cs.minGapMinutes, String(gDefaults.minGapMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), minGapMinutes: v } }))),
            h(Field, { label: "每日上限" }, numInput(cs.maxPerDay, String(gDefaults.maxPerDay), 0, 50, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...(rule.coldStart ?? {}), maxPerDay: v } }))),
          )
        : null,
      h("div", { className: "wc-divider" }),
      h("span", { className: "wc-label" }, "成员级覆盖"),
      groupMembersLoading ? h("p", { className: "wc-hint" }, "正在读取群成员…") : null,
      groupMembersError ? h("p", { className: "wc-error" }, `读取群成员失败：${groupMembersError}`) : null,
      merged.length === 0
        ? h("p", { className: "wc-hint" }, "暂无成员名单（桥接未运行或该群没有成员缓存）。")
        : merged.map((m) => {
            const mo = ruleMembers[m.username];
            const mode = mo?.mode ?? "follow";
            return h(
              "div",
              { className: "wc-item-row", key: m.username },
              h("span", { className: "wc-inline" },
                h("span", { className: "wc-item-title" }, m.name),
                m.name !== m.username ? h("span", { className: "wc-mono" }, m.username) : null,
              ),
              h("span", { className: "wc-inline" },
                h("select", {
                  className: "wc-select", style: { width: "160px" }, value: mode,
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
                h("div", { style: { width: "110px" } },
                  numInput(mo?.probability, "单独概率%", 0, 100, (v) => {
                    if (v === undefined && mode === "follow") setMemberOverride(peer, m.username, null);
                    else setMemberOverride(peer, m.username, { mode, ...(v !== undefined ? { probability: v } : {}) });
                  }),
                ),
              ),
            );
          }),
      h("div", { className: "wc-actions" },
        h("button", { className: "wc-btn wc-btn-danger", onClick: () => clearGroupRule(peer) }, "清除该群单独设置"),
      ),
    );
  };

  const groupRulesFold = h(
    Fold,
    { title: "群聊规则（插话概率 / 静默指令 / 冷场开话题 / 按群设置）", desc: "默认全部关闭；按群覆盖优先于全局，成员覆盖优先于本群。概率插话只作用于非点名/非追问的普通闲聊，点名与引用永远回复。" },
    h("div", { className: "wc-grid" },
      h(Field, { label: "插话概率（0-100）" }, numInput(gcfg.probability ?? 0, "0", 0, 100, (v) => setGroupDefaults({ probability: v ?? 0 }))),
      h(Field, { label: "插话冷却（秒）" }, numInput(gcfg.cooldownSec ?? 120, "120", 0, 86400, (v) => setGroupDefaults({ cooldownSec: v ?? 120 }))),
      h(Field, { label: "每分钟上限（0=不限）" }, numInput(gcfg.maxPerMinute ?? 0, "0", 0, 600, (v) => setGroupDefaults({ maxPerMinute: v ?? 0 }))),
      h(Field, { label: "追问窗口（分钟）" }, numInput(gcfg.followUpMinutes ?? 0, "0", 0, 1440, (v) => setGroupDefaults({ followUpMinutes: v ?? 0 }))),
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
      ? h("div", { className: "wc-grid" },
          h(Field, { label: "静默时长（分钟）" }, numInput(gcfg.silenceMinutes ?? 10, "10", 0, 1440, (v) => setGroupDefaults({ silenceMinutes: v ?? 10 }))),
        )
      : null,
    h(SettingRow, {
      title: "冷场开话题（全局默认）",
      desc: "群里安静够久后让模型按人设自然开个话题；建议按群单独开启",
      checked: gDefaults.enabled,
      onChange: (v) => setGroupDefaults({ coldStart: { ...gDefaults, enabled: v } }),
    }),
    gDefaults.enabled
      ? h("div", { className: "wc-grid" },
          h(Field, { label: "安静多久后（分钟）" }, numInput(gDefaults.idleMinutes, "60", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, idleMinutes: v ?? 60 } }))),
          h(Field, { label: "时间窗" },
            h("input", {
              className: "wc-input", type: "text", placeholder: "09:00-23:00", spellCheck: false, value: gDefaults.window,
              onChange: (e: any) => setGroupDefaults({ coldStart: { ...gDefaults, window: e.target.value } }),
            }),
          ),
          h(Field, { label: "最小间隔（分钟）" }, numInput(gDefaults.minGapMinutes, "120", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, minGapMinutes: v ?? 120 } }))),
          h(Field, { label: "每日上限" }, numInput(gDefaults.maxPerDay, "2", 0, 50, (v) => setGroupDefaults({ coldStart: { ...gDefaults, maxPerDay: v ?? 2 } }))),
        )
      : null,
    h("div", { className: "wc-divider" }),
    h("span", { className: "wc-label" }, `按群设置（${groupPeers.length}）`),
    groupPeers.length === 0
      ? h("p", { className: "wc-hint" }, "还没有群聊绑定到会话。收到群消息后会自动出现在这里。")
      : h(
          "div",
          { className: "wc-list" },
          groupPeers.map((x) => {
            const rule = gPerGroup[x.peer] ?? {};
            const opened = groupEditPeer === x.peer;
            const overridden = Object.keys(rule).length > 0;
            return h(
              "div",
              { key: x.peer, className: "wc-item" },
              h("div", { className: "wc-item-row" },
                h("span", { className: "wc-inline" },
                  h("span", { className: "wc-item-title" }, x.binding.displayName || x.peer),
                  overridden ? h("span", { className: "wc-badge wc-badge-info" }, "已覆盖") : null,
                ),
                h("button", { className: "wc-btn wc-btn-sm", onClick: () => toggleGroupEditor(x.peer) }, opened ? "收起" : "设置"),
              ),
              opened ? renderGroupEditor(x.peer, rule) : null,
            );
          }),
        ),
    groupNotice ? h(Notice, { kind: groupNotice.kind }, groupNotice.text) : null,
  );

  // -- 工作区 ----------------------------------------------------------------
  const applyWorkspace = () => {
    s.setWorkspaceNotice(null);
    s.api.setWorkspace(s.workspaceInput)
      .then((info) => {
        s.setWorkspaceInfo(info);
        s.setWorkspaceInput(info.custom);
        s.setWorkspaceNotice({ kind: "success", text: `已应用：${info.effective}` });
        void s.refreshStatus();
      })
      .catch((e) => s.setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const resetWorkspace = () => {
    s.setWorkspaceNotice(null);
    s.api.setWorkspace("")
      .then((info) => {
        s.setWorkspaceInfo(info);
        s.setWorkspaceInput("");
        s.setWorkspaceNotice({ kind: "success", text: "已恢复默认工作区" });
        void s.refreshStatus();
      })
      .catch((e) => s.setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };

  return h(
    "div",
    { className: "wc-pane" },

    // -- 基础与模型 --
    h(
      Card,
      { icon: "chat", title: "对话基础", desc: "机器人身份、模型路由、发送通道与图片/定时投递开关。" },
      h(Field, { label: "机器人昵称（用于判断 @ / 点名）" },
        h("div", { className: "wc-input-group" },
          h("input", {
            className: "wc-input", value: cfg.botName, placeholder: "小鲸（填电脑微信登录账号的昵称）",
            onChange: (e: any) => { setBotNameNotice(null); void s.patch({ botName: e.target.value }); },
          }),
          h("button", {
            className: "wc-btn", disabled: s.status !== "running",
            title: s.status !== "running" ? "桥接运行中才能读取微信昵称" : "读取电脑微信登录账号的昵称并填入",
            onClick: useWechatNickname,
          }, "使用微信昵称"),
        ),
        botNameNotice ? h("p", { className: "wc-hint" }, botNameNotice) : null,
        !cfg.botName ? h("p", { className: "wc-hint" }, "留空会降低群聊 @ 判定准确度，建议填写或点「使用微信昵称」。") : null,
      ),
      h("div", { className: "wc-grid" },
        h(Field, { label: "模型" },
          h("select", { className: "wc-select", value: modelValue, onChange: (e: any) => onModelChange(e.target.value) },
            h("option", { value: "" }, followLabel),
            ...(s.models?.groups ?? []).map((g) =>
              h("optgroup", { label: g.name, key: g.id },
                ...g.models.map((m) => h("option", { value: `${g.id}/${m.id}`, key: m.id }, m.name)),
              ),
            ),
          ),
        ),
        h(Field, { label: "发送通道" },
          h("select", { className: "wc-select", value: cfg.sendMode, onChange: (e: any) => { void s.patch({ sendMode: e.target.value }); } },
            h("option", { value: "auto" }, "自动（后台失败回退前台）"),
            h("option", { value: "front" }, "前台 UIA"),
            h("option", { value: "bg" }, "后台 PostMessage"),
          ),
        ),
      ),
      h(SettingRow, { title: "启动 DSH 自动启动桥接", desc: "打开 DSH 后自动拉起 Python 桥接进程", checked: cfg.autoStart, onChange: (v) => { void s.patch({ autoStart: v }); } }),
      h(SettingRow, { title: "定时任务投递", desc: "定时/计划任务在绑定会话里的回复也发到微信", checked: cfg.scheduledDelivery, onChange: (v) => { void s.patch({ scheduledDelivery: v }); } }),
      h(SettingRow, {
        title: "把图片发给模型看",
        desc: "收到图片时下载并保留源文件，作为图片直接投给多模态模型分析（需要视觉模型；失败自动退回「[图片]」文字）",
        checked: cfg.media?.sendImages ?? true,
        onChange: (v) => { void s.patch({ media: { ...(cfg.media ?? { sendImages: true }), sendImages: v } } as any); },
      }),
      h(
        Fold,
        { title: "工作区（新建会话的运行目录）", desc: "微信对端新建会话会在此目录下运行；修改只影响之后新建的会话，已有会话保持原目录。" },
        h(Field, { label: "自定义工作区目录（绝对路径，留空 = 默认）" },
          h("input", {
            className: "wc-input", value: s.workspaceInput, placeholder: s.workspaceInfo?.default ?? "", spellCheck: false,
            onChange: (e: any) => s.setWorkspaceInput(e.target.value),
            onKeyDown: (e: any) => { if (e.key === "Enter") applyWorkspace(); },
          }),
        ),
        h("div", { className: "wc-actions" },
          h("button", { className: "wc-btn wc-btn-primary", onClick: applyWorkspace }, "应用"),
          h("button", { className: "wc-btn", onClick: resetWorkspace }, "恢复默认"),
          s.workspaceNotice ? h("span", { className: s.workspaceNotice.kind === "error" ? "wc-error" : "wc-success" }, s.workspaceNotice.text) : null,
        ),
        s.workspaceInfo?.fallback
          ? h(Notice, { kind: "warn" },
              `配置的目录无效（${s.workspaceInfo.reason === "not-absolute" ? "不是绝对路径" : "不存在或不是目录"}），已回退默认工作区：${s.workspaceInfo.effective}。请修正路径或点「恢复默认」。`)
          : null,
        h("p", { className: "wc-hint" },
          `当前生效：${s.workspaceInfo?.effective ?? "…"}` +
          (s.workspaceInfo?.custom ? (s.workspaceInfo?.configuredValid === false ? "（配置无效，已回退默认）" : "（自定义）") : "（默认）"),
        ),
      ),
    ),

    // -- 私聊与群聊 --
    h(
      Card,
      { icon: "zap", title: "触发规则", desc: "什么时候回复、群聊怎么参与。" },
      h("div", { className: "wc-section" },
        h("span", { className: "wc-label" }, "私聊"),
        h(SettingRow, { title: "私聊回复", checked: cfg.private.enabled, onChange: (v) => setPrivate({ enabled: v }) }),
        h(SettingRow, { title: "私聊消息带时间戳", desc: "每条消息前加发送时间，避免模型把不同时段的消息混为一时", checked: cfg.private.timestamp ?? true, onChange: (v) => setPrivate({ timestamp: v }) }),
        h(Field, { label: "私聊回复策略" },
          h("select", { className: "wc-select", value: cfg.private.replyStrategy, onChange: (e: any) => setPrivate({ replyStrategy: e.target.value }) },
            h("option", { value: "always" }, "始终回复"),
            h("option", { value: "mention" }, "仅点名 / 触发词时回复"),
          ),
        ),
      ),
      h("div", { className: "wc-section" },
        h("span", { className: "wc-label" }, "群聊"),
        h(SettingRow, { title: "群聊回复", checked: cfg.group.enabled, onChange: (v) => setGroup({ enabled: v }) }),
        h(SettingRow, { title: "群聊需 @ / 点名才回复", checked: cfg.group.requireAt, onChange: (v) => setGroup({ requireAt: v }) }),
        h(Field, { label: "群聊合并最大等待（毫秒）", style: { maxWidth: "220px" } },
          h("input", {
            className: "wc-input", type: "number", min: 0, step: 100, value: cfg.group.batchMaxWaitMs ?? 5000,
            onChange: (e: any) => setGroup({ batchMaxWaitMs: Math.max(0, Number(e.target.value) || 0) }),
          }),
        ),
        groupRulesFold,
      ),
    ),

    // -- 拟人化 --
    h(
      Card,
      { icon: "smile", title: "拟人化", desc: "把长回复拆成短气泡，按真人节奏发送。" },
      h(SettingRow, { title: "长回复拆成多条短气泡", desc: "像真人发微信一样分段", checked: cfg.humanize.splitLongReply, onChange: (v) => setHumanize({ splitLongReply: v }) }),
      h(SettingRow, { title: "仅去掉句尾句号", desc: "其他标点保留", checked: cfg.humanize.stripTrailingPunct, onChange: (v) => setHumanize({ stripTrailingPunct: v }) }),
      h(SettingRow, { title: "反鹦鹉学舌去重", desc: "不重复对方原话", checked: cfg.humanize.dedupeRepeat, onChange: (v) => setHumanize({ dedupeRepeat: v }) }),
      h(SettingRow, { title: "模拟真人打字延迟", desc: "发送前按字数停顿，模拟真人逐字输入", checked: cfg.humanize.typingDelay, onChange: (v) => setHumanize({ typingDelay: v }) }),
      cfg.humanize.typingDelay
        ? h("div", { className: "wc-grid" },
            h(Field, { label: "每字延迟（毫秒）" },
              h("input", { className: "wc-input", type: "number", min: 0, step: 10, value: cfg.humanize.typingDelayPerCharMs, onChange: (e: any) => setHumanize({ typingDelayPerCharMs: Math.max(0, Number(e.target.value) || 0) }) }),
            ),
            h(Field, { label: "单条上限（毫秒）" },
              h("input", { className: "wc-input", type: "number", min: 0, step: 500, value: cfg.humanize.typingDelayMaxMs, onChange: (e: any) => setHumanize({ typingDelayMaxMs: Math.max(0, Number(e.target.value) || 0) }) }),
            ),
          )
        : null,
      cfg.humanize.typingDelay
        ? h("p", { className: "wc-hint" }, `例：100 字 ≈ ${Math.min(100 * cfg.humanize.typingDelayPerCharMs, cfg.humanize.typingDelayMaxMs) / 1000}s 后发出`)
        : null,
      h(
        Fold,
        { title: "气泡与合并细节" },
        h("div", { className: "wc-grid" },
          h(Field, { label: "单条气泡上限（字）" },
            h("input", { className: "wc-input", type: "number", min: 20, step: 10, value: cfg.humanize.maxBubbleChars ?? 120, onChange: (e: any) => setHumanize({ maxBubbleChars: Math.max(20, Number(e.target.value) || 120) }) }),
          ),
          h(Field, { label: "私聊合并窗口（毫秒，0=关闭）" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 100, value: cfg.humanize.mergeWindowMs ?? 1500, onChange: (e: any) => setHumanize({ mergeWindowMs: Math.max(0, Number(e.target.value) || 0) }) }),
          ),
          h(Field, { label: "气泡间隔（毫秒）" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 50, value: cfg.humanize.bubbleGapMs ?? 400, onChange: (e: any) => setHumanize({ bubbleGapMs: Math.max(0, Number(e.target.value) || 0) }) }),
          ),
        ),
        h("p", { className: "wc-hint" }, "对方连发多条时，等安静窗口结束再合并成一次回复；语音/图片/链接不合并，立即回复。"),
      ),
    ),

    // -- 语音 --
    h(
      Card,
      { icon: "mic", title: "语音转文字", desc: "对方发的语音自动识别成文字（云端 ASR），发给模型时带 [语音消息] 标识。" },
      h(SettingRow, {
        title: "语音转文字",
        desc: s.voiceCred.source === "manual"
          ? "已填写 API Key，对方发的语音会识别成文字"
          : s.voiceCred.source === "dsh-file" ? "尚未填写 API Key" : "必须先填写 API Key 才能开启语音识别",
        checked: Boolean(cfg.voiceRecognition),
        disabled: !s.voiceCred.available && !cfg.voiceRecognition,
        onChange: (v) => {
          if (v && !s.voiceCred.available) { setVoiceNotice("无法开启：请先在下方填写 API Key"); return; }
          s.patch({ voiceRecognition: v }).catch((err: any) => setVoiceNotice(String(err?.message ?? err ?? "开启失败")));
        },
      }),
      cfg.voiceRecognition && !s.voiceCred.available
        ? h(Notice, { kind: "error" }, "语音识别已开启但缺少 API Key，识别会失败。请填写或关闭该开关。")
        : null,
      voiceNotice ? h(Notice, { kind: "info" }, voiceNotice) : null,
      (cfg.voiceRecognition || !s.voiceCred.available)
        ? h(
            Fold,
            { title: "语音服务配置（API Key / 服务商 / 接口地址）", defaultOpen: !s.voiceCred.available },
            h("div", { className: "wc-grid" },
              h(Field, { label: "服务商" },
                h("select", { className: "wc-select", value: cfg.voice?.provider ?? "deepseek", onChange: (e: any) => { void s.patch({ voice: { ...cfg.voice, provider: e.target.value } } as any); } },
                  h("option", { value: "deepseek" }, "DeepSeek"),
                  h("option", { value: "openai" }, "OpenAI 兼容"),
                ),
              ),
              h(Field, { label: "API Key", hint: cfg.voiceApiKeySet ? `已配置 ${cfg.voiceApiKeyMask ?? ""}` : undefined },
                h("div", { className: "wc-input-group" },
                  h("input", {
                    className: "wc-input", type: "password", autoComplete: "new-password",
                    placeholder: cfg.voiceApiKeySet ? "留空则保持现有 Key" : "sk-…",
                    value: voiceKeyInput,
                    onChange: (e: any) => { setVoiceNotice(null); setVoiceKeyInput(e.target.value); },
                    onKeyDown: (e: any) => { if (e.key === "Enter") e.currentTarget.blur(); },
                    onBlur: saveVoiceKey,
                  }),
                  cfg.voiceApiKeySet ? h("button", { className: "wc-btn wc-btn-danger", onClick: clearVoiceKey }, "清除") : null,
                ),
              ),
              h(Field, { label: "接口地址（留空 = 官方）" },
                h("input", {
                  className: "wc-input", type: "text",
                  placeholder: (cfg.voice?.provider ?? "deepseek") === "deepseek" ? "https://api.deepseek.com/v1/tools/asr" : "OpenAI 兼容 ASR 地址",
                  value: cfg.voice?.baseUrl ?? "",
                  onChange: (e: any) => { void s.patch({ voice: { ...cfg.voice, baseUrl: e.target.value } } as any); },
                }),
              ),
            ),
            h("p", { className: "wc-hint" }, "密钥存放在 secrets.json（仅当前用户可读），不回显明文；每条语音都会调用云端接口。改完需重启桥接生效。"),
          )
        : null,
    ),
  );
}
