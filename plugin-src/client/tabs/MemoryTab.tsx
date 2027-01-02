// 记忆：记忆设置、3D 记忆图谱、已绑定会话（主人 / 按对端覆盖 / 清空 / 解绑）。

import * as React from "react";
import { Badge, Card, Field, Fold, Notice, Segmented, SettingRow, h } from "../ui";
import { useWechat } from "../store";
import { MemoryGraph3D } from "../graph3d";
import type { PeerOverrideConfig, SessionBinding } from "../api";

export function MemoryTab() {
  const s = useWechat();
  const cfg = s.config!;
  const [peerEditPeer, setPeerEditPeer] = React.useState("");
  const [notice, setNotice] = React.useState<{ kind: "error" | "success"; text: string } | null>(null);

  const { refreshGraph } = s;
  React.useEffect(() => { refreshGraph(); }, [refreshGraph]);

  const mem = cfg.memory ?? ({} as any);
  const setMemory = (p: Record<string, any>) => { void s.patch({ memory: { ...mem, ...p } } as any); };

  const setOwnerPeer = (peer: string) => {
    setNotice(null);
    s.api.setOwner(peer)
      .then((r) => {
        if (r?.config) s.setConfig(r.config);
        setNotice({ kind: "success", text: r.ownerPeerId ? `已设为主人：${r.ownerPeerId}` : "已取消主人" });
        void s.refreshStatus();
      })
      .catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) }));
  };

  const peersCfg: Record<string, PeerOverrideConfig> = cfg.peers ?? {};
  const savePeerOverride = (peer: string, next: PeerOverrideConfig) => {
    const all: Record<string, PeerOverrideConfig> = { ...peersCfg };
    const cleaned: PeerOverrideConfig = {};
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined) (cleaned as any)[k] = v;
    }
    if (Object.keys(cleaned).length) all[peer] = cleaned;
    else delete all[peer];
    setNotice(null);
    s.patch({ peers: all } as any)
      .then(() => setNotice({ kind: "success", text: `已更新对端设置：${peer}` }))
      .catch((e: any) => setNotice({ kind: "error", text: String(e?.message ?? e) }));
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

  const renderPeerEditor = (b: SessionBinding) => {
    const peer = b.peer;
    const o = peersCfg[peer] ?? {};
    return h(
      "div",
      { className: "wc-section", style: { marginTop: "2px" } },
      h(SettingRow, {
        title: "暂停该对端",
        desc: "暂停后该聊天发来的消息直接忽略（不建会话、不调模型、不回复），绑定与历史保留；恢复后只处理新消息",
        checked: Boolean(o.paused),
        onChange: (v) => savePeerOverride(peer, { ...o, paused: v ? true : undefined }),
      }),
      h("div", { className: "wc-grid" },
        h(Field, { label: "把图片发给模型" }, triBool(o.sendImages, cfg.media?.sendImages !== false, (v) => savePeerOverride(peer, { ...o, sendImages: v }))),
        h(Field, { label: "长期记忆" }, triBool(o.memoryEnabled, cfg.memory?.enabled !== false, (v) => savePeerOverride(peer, { ...o, memoryEnabled: v }))),
        h(Field, { label: "朋友圈工具" }, triBool(o.momentsEnabled, cfg.moments?.enabled !== false, (v) => savePeerOverride(peer, { ...o, momentsEnabled: v }))),
        b.binding.peerType === "contact"
          ? h(Field, { label: "私聊回复策略" },
              h("select", {
                className: "wc-select",
                value: o.replyStrategy ?? "",
                onChange: (e: any) => savePeerOverride(peer, { ...o, replyStrategy: e.target.value === "" ? undefined : (e.target.value as "always" | "mention") }),
              },
                h("option", { value: "" }, `跟随全局（${cfg.private.replyStrategy === "mention" ? "仅点名" : "始终回复"}）`),
                h("option", { value: "always" }, "始终回复"),
                h("option", { value: "mention" }, "仅点名/触发词时回复"),
              ),
            )
          : null,
      ),
      Object.keys(o).length > 0
        ? h("div", { className: "wc-actions" },
            h("button", {
              className: "wc-btn wc-btn-sm wc-btn-danger",
              onClick: () => {
                setNotice(null);
                const all = { ...peersCfg };
                delete all[peer];
                s.patch({ peers: all } as any)
                  .then(() => setNotice({ kind: "success", text: "已清除该对端覆盖" }))
                  .catch((e: any) => setNotice({ kind: "error", text: String(e?.message ?? e) }));
              },
            }, "清除该对端覆盖"))
        : null,
    );
  };

  return h(
    "div",
    { className: "wc-pane" },

    // -- 记忆设置 --
    h(
      Card,
      { icon: "database", title: "长期记忆", desc: "文件式长期记忆：Agent 用 memory_read / memory_append / memory_rewrite 自主读写，并自动注入提示词。" },
      h(SettingRow, {
        title: "启用文件式长期记忆",
        checked: mem.enabled ?? true,
        onChange: (v) => setMemory({ enabled: v }),
      }),
      h("div", { className: "wc-grid" },
        h(Field, { label: "记忆作用域", hint: (mem.scopeMode ?? "conversation") === "global" ? "全局记忆：所有对话共用同一份，跨对端积累。" : "对话记忆：每个微信对端各自一份，互不干扰。" },
          h(Segmented, {
            options: [["conversation", "对话记忆"], ["global", "全局记忆"]],
            value: mem.scopeMode ?? "conversation",
            onChange: (v) => setMemory({ scopeMode: v }),
          }),
        ),
      ),
      h(SettingRow, { title: "自动注入提示词", desc: "每次装配提示词时注入已启用记忆；关闭则只保留工具，不自动注入", checked: mem.inject ?? true, onChange: (v) => setMemory({ inject: v }) }),
      h(SettingRow, { title: "分层存储", desc: "core.md 存核心 + topics/*.md 存主题，附带主题索引", checked: mem.layered ?? true, onChange: (v) => setMemory({ layered: v }) }),
      h(
        Fold,
        { title: "预算与上限" },
        h("div", { className: "wc-grid" },
          h(Field, { label: "注入上限（字符）" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 500, value: mem.injectMaxChars ?? 8000, onChange: (e: any) => setMemory({ injectMaxChars: Math.max(0, Number(e.target.value) || 0) }) }),
          ),
          h(Field, { label: "单文件上限（字节）" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 1024, value: mem.maxBytes ?? 1048576, onChange: (e: any) => setMemory({ maxBytes: Math.max(0, Number(e.target.value) || 0) }) }),
          ),
        ),
      ),
    ),

    // -- 记忆图谱 --
    h(
      Card,
      {
        icon: "share2",
        title: "记忆图谱",
        desc: "蓝色=作用域、橙色=核心记忆、绿色=主题记忆；节点越大关联越多。亮蓝线是正文显式链接，紫线是共享标签，淡线是归属关系。",
        actions: h("button", { className: "wc-btn wc-btn-sm", disabled: s.graphLoading, onClick: s.refreshGraph }, s.graphLoading ? "加载中…" : "刷新"),
      },
      s.graphData
        ? h(MemoryGraph3D, { nodes: s.graphData.nodes, edges: s.graphData.edges })
        : h("p", { className: "wc-hint" }, s.graphLoading ? "正在读取记忆…" : "暂无数据。"),
    ),

    // -- 已绑定会话 --
    h(
      Card,
      { icon: "messageSquare", title: `已绑定会话 · ${s.sessions.length}`, desc: "每个微信对端对应一个 DSH 会话。私聊对端可「设为主人」（静默指令只认主人）；也可按对端暂停或覆盖发图/记忆/朋友圈/私聊策略。" },
      s.sessions.length === 0
        ? h("p", { className: "wc-hint" }, "还没有微信对端绑定到 DSH 会话。收到消息后会自动建立绑定。")
        : h(
            "div",
            { className: "wc-list" },
            s.sessions.map((b) => {
              const po = peersCfg[b.peer] ?? {};
              const opened = peerEditPeer === b.peer;
              const overridden = Object.keys(po).length > 0;
              return h(
                "div",
                { className: "wc-item", key: b.peer },
                h(
                  "div",
                  { className: "wc-item-row" },
                  h("span", { className: "wc-inline" },
                    h("span", { className: "wc-item-title" }, b.binding.displayName || b.peer),
                    b.binding.displayName ? h("span", { className: "wc-mono" }, b.peer) : null,
                    cfg.ownerPeerId === b.peer ? h(Badge, { tone: "info" }, "主人") : null,
                    po.paused ? h(Badge, { tone: "stopped" }, "已暂停") : null,
                    overridden && !po.paused ? h(Badge, { tone: "plain" }, "已覆盖") : null,
                  ),
                  h("span", { className: "wc-actions" },
                    b.binding.peerType === "contact"
                      ? (cfg.ownerPeerId === b.peer
                          ? h("button", { className: "wc-btn wc-btn-sm", onClick: () => setOwnerPeer("") }, "取消主人")
                          : h("button", { className: "wc-btn wc-btn-sm", title: "设为「主人」：静默指令与后续文件回传只认主人", onClick: () => setOwnerPeer(b.peer) }, "设为主人"))
                      : null,
                    h("button", { className: "wc-btn wc-btn-sm", onClick: () => setPeerEditPeer(opened ? "" : b.peer) }, opened ? "收起" : "按对端设置"),
                    h("button", {
                      className: "wc-btn wc-btn-sm wc-btn-danger",
                      title: "清空后，下次该对端发消息会用全新会话，之前的聊天记忆不再保留",
                      onClick: () => {
                        if (window.confirm(`清空与「${b.peer}」的对话记忆？\n\n该对端下次发消息会开启全新会话，之前的上下文将不再保留。`)) {
                          s.api.clearMemory(b.peer)
                            .then((list) => { s.setSessions(list); void s.refreshStatus(); })
                            .catch((e) => window.alert(String(e?.message ?? e)));
                        }
                      },
                    }, "清空记忆"),
                    h("button", { className: "wc-btn wc-btn-sm wc-btn-danger", onClick: () => { void s.api.unbindSession(b.peer).then(s.setSessions); } }, "解绑"),
                  ),
                ),
                h("div", { className: "wc-item-meta" }, `session ${b.binding.sessionId}`),
                opened ? renderPeerEditor(b) : null,
              );
            }),
          ),
      notice ? h(Notice, { kind: notice.kind }, notice.text) : null,
    ),
  );
}
