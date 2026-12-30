import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";

test("host bundle exports the DSH plugin contract", async () => {
  const mod = await import("../lib/index.js");
  assert.equal(typeof mod.name, "string");
  assert.ok(mod.name.length > 0);
  assert.ok(Array.isArray(mod.inject));
  assert.equal(typeof mod.apply, "function");
  assert.ok(mod.Config, "Config schema should be exported");
});

test("client bundle registers via ModuleLoader", () => {
  const src = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.ok(src.includes("__ModuleLoader__.load"));
  assert.ok(src.includes("settings.section"));
  assert.ok(src.includes("dsh-wechat-connecter/management"));
});

test("插件图标已声明且文件存在（≤256 KiB）", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.icon, "icon.png");
  const icon = new URL("../icon.png", import.meta.url);
  assert.ok(existsSync(icon), "icon.png 应存在");
  assert.ok(statSync(icon).size <= 256 * 1024, "icon 不得超过 256 KiB");
  assert.ok(pkg.files.includes("icon.png"), "icon.png 应包含在发布文件列表中");
});

test("侧边栏快速入口已注册（main 面板 + sidebar.panellist）", () => {
  const src = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.ok(src.includes("sidebar.panellist"), "应注册 sidebar.panellist 入口");
  assert.ok(src.includes("wc-mainPanel"), "应渲染 main 面板容器");
});

test("安装依赖自动装最新 wechatauto，不再有单独的升级入口", () => {
  const host = readFileSync(new URL("../lib/index.js", import.meta.url), "utf8");
  const client = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
  assert.ok(!host.includes('"bridge.deps.upgrade"'), "不应再暴露 bridge.deps.upgrade RPC");
  assert.ok(!client.includes("upgradeDeps"), "前端不应再调用 upgradeDeps");
  assert.ok(host.includes("releases/latest"), "应通过 GitHub 最新 release 解析 wechatauto 版本");
  assert.ok(host.includes("upgradeWechatauto"), "已装旧版时应走备份+升级流程");
});
