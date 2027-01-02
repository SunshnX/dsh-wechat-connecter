// UI 重构（v0.6.0）守卫：新外壳/设计系统进入构建产物，客户端按模块拆分且外壳保持轻薄。

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

test("客户端产物包含新 UI 外壳、设计系统与合并页签的 RPC 调用", () => {
  const src = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
  for (const token of [
    "wc-nav-item", "wc-header", "wc-card-head", "wc-fold", "wc-grid", "wc-item",
    "sidebar.panellist", "wc-mainPanel",
    "bridge.sendTasks", "bridge.sendTest", "diag.export", "group.members", "owner.set", "account.info", "setWorkspace",
  ]) {
    assert.ok(src.includes(token), `客户端产物缺少 ${token}`);
  }
});

test("客户端按 设计系统 / 状态 / 页签 拆分，外壳保持轻薄", () => {
  const root = new URL("../plugin-src/client/", import.meta.url);
  for (const rel of [
    "ui.tsx", "store.tsx", "panels.tsx", "api.ts",
    "tabs/ConnectionTab.tsx", "tabs/ChatTab.tsx", "tabs/PersonaTab.tsx", "tabs/MemoryTab.tsx", "tabs/AutomationTab.tsx",
  ]) {
    assert.ok(existsSync(new URL(rel, root)), `缺少模块 ${rel}`);
  }
  const panels = readFileSync(new URL("panels.tsx", root), "utf8");
  const lines = panels.split(/\r?\n/).length;
  assert.ok(lines < 180, `panels.tsx 应保持为薄外壳（当前 ${lines} 行），页面内容请放进 tabs/`);
});
