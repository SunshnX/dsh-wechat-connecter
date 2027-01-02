// 管理页外壳：顶栏（品牌 + 桥接状态 + 主操作）+ 5 个合并后的页签 + 内容区。
//
// 页面结构：
//   连接 ConnectionTab  —— 桥接/依赖、发送记录与诊断、日志、账号、更新
//   对话 ChatTab        —— 触发规则（私聊/群聊/群聊高级规则）、拟人化、语音、模型、工作区
//   角色 PersonaTab     —— 人设/世界书、梗库、Agent 预设
//   记忆 MemoryTab      —— 记忆设置、3D 图谱、已绑定会话（主人/按对端覆盖/清空/解绑）
//   自动化 AutomationTab —— 主动关心、朋友圈
//
// 状态与 RPC 全部在 store.tsx；视觉组件在 ui.tsx；新增/修改界面只需改对应 tab 文件。

import * as React from "react";
import { Api } from "./api";
import { Badge, Icon, h, injectCss, useWcTheme } from "./ui";
import { StoreContext, useWechatStore, type TabKey } from "./store";
import { ConnectionTab } from "./tabs/ConnectionTab";
import { ChatTab } from "./tabs/ChatTab";
import { PersonaTab } from "./tabs/PersonaTab";
import { MemoryTab } from "./tabs/MemoryTab";
import { AutomationTab } from "./tabs/AutomationTab";

injectCss();

const TABS: Array<{ key: TabKey; label: string; icon: string }> = [
  { key: "connection", label: "连接", icon: "link" },
  { key: "chat", label: "对话", icon: "chat" },
  { key: "persona", label: "角色", icon: "user" },
  { key: "memory", label: "记忆", icon: "database" },
  { key: "automation", label: "自动化", icon: "zap" },
];

export function WechatPanel(props: { api: Api }) {
  const store = useWechatStore(props.api);
  const [tab, setTab] = React.useState<TabKey>("connection");
  const theme = useWcTheme();
  const cfg = store.config;

  if (!cfg) {
    return h("div", { className: "wc-root", "data-wc-theme": theme }, h("p", { className: "wc-hint" }, "加载中…"));
  }

  const badge =
    store.status === "running" ? h(Badge, { tone: "running" }, "运行中")
      : store.status === "starting" ? h(Badge, { tone: "starting" }, "启动中")
        : store.status === "error" ? h(Badge, { tone: "error" }, "错误")
          : h(Badge, { tone: "stopped" }, "已停止");

  const running = store.status === "running" || store.status === "starting";
  const toggleBridge = () => {
    void store.run(() => (running ? store.api.stop() : store.api.start()));
  };

  return h(
    StoreContext.Provider,
    { value: store },
    h(
      "div",
      { className: "wc-root", "data-wc-theme": theme },
      h(
        "header",
        { className: "wc-header" },
        h(
          "div",
          { className: "wc-brand" },
          h("span", { className: "wc-brand-mark" }, h(Icon, { name: "chat", size: 20 })),
          h(
            "div",
            { className: "wc-brand-title-wrap" },
            h("div", { className: "wc-brand-title" }, "微信连接器"),
            h("div", { className: "wc-brand-sub" }, "把微信接入 DeepSeek Harness · 每个对端一个会话"),
          ),
        ),
        h(
          "div",
          { className: "wc-header-side" },
          badge,
          h("button", {
            className: "wc-btn" + (running ? "" : " wc-btn-primary"),
            disabled: store.busy || store.status === "starting",
            onClick: toggleBridge,
          }, store.status === "starting" ? "启动中…" : running ? "停止桥接" : "启动桥接"),
        ),
      ),
      h(
        "nav",
        { className: "wc-nav", role: "tablist" },
        ...TABS.map((t) =>
          h(
            "button",
            {
              key: t.key,
              type: "button",
              role: "tab",
              "aria-selected": tab === t.key,
              className: "wc-nav-item" + (tab === t.key ? " wc-nav-item-active" : ""),
              onClick: () => setTab(t.key),
            },
            h(Icon, { name: t.icon, size: 15 }),
            t.label,
          ),
        ),
      ),
      tab === "connection" ? h(ConnectionTab) : null,
      tab === "chat" ? h(ChatTab) : null,
      tab === "persona" ? h(PersonaTab) : null,
      tab === "memory" ? h(MemoryTab) : null,
      tab === "automation" ? h(AutomationTab) : null,
    ),
  );
}
