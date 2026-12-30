// 依赖升级/回退的回归测试。
//
// 原则：升级前必须物理备份，回退要能精确还原；状态文件读写要健壮
// （文件缺失/损坏都要能安全降级，不能让管理页白屏）。

import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function loadDeps() {
  const res = await build({
    entryPoints: [fileURLToPath(new URL("../plugin-src/host/deps.ts", import.meta.url))],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
    external: ["node:*", "@deepseek-ai/*"],
  });
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

test("兜底升级目标是 1.3.0.10，回退基线是 1.3.0.2", async () => {
  const deps = await loadDeps();
  assert.equal(deps.WECHATAUTO_VERSION, "1.3.0.10");
  assert.equal(deps.WECHATAUTO_BASELINE_VERSION, "1.3.0.2");
  assert.equal(deps.WECHATAUTO_RELEASES_REPO, "fanyuantaier/wechatauto-replica");
});

test("GitHub release 标签规整：去掉 v 前缀，拒绝非法标签", async () => {
  const deps = await loadDeps();
  assert.equal(deps.normalizeWechatautoTag("v1.3.0.16"), "1.3.0.16");
  assert.equal(deps.normalizeWechatautoTag("1.3.0.10"), "1.3.0.10");
  assert.equal(deps.normalizeWechatautoTag(" v1.3.0.11 "), "1.3.0.11");
  assert.equal(deps.normalizeWechatautoTag("latest"), null);
  assert.equal(deps.normalizeWechatautoTag("v1.3.0-rc1"), null);
  assert.equal(deps.normalizeWechatautoTag(""), null);
});

test("版本号按段比较：1.3.0.16 > 1.3.0.10 > 1.3.0.2", async () => {
  const deps = await loadDeps();
  assert.equal(deps.compareWechatautoVersions("1.3.0.16", "1.3.0.10"), 1);
  assert.equal(deps.compareWechatautoVersions("1.3.0.10", "1.3.0.2"), 1);
  assert.equal(deps.compareWechatautoVersions("1.3.0.10", "1.3.0.10"), 0);
  assert.equal(deps.compareWechatautoVersions("1.3.0.2", "1.3.0.16"), -1);
  assert.equal(deps.compareWechatautoVersions("1.3", "1.3.0.0"), 0);
});

test("未查过 GitHub 时 cachedLatestWechatautoVersion 返回兜底版本", async () => {
  const deps = await loadDeps();
  const v = deps.cachedLatestWechatautoVersion();
  assert.equal(v.version, "1.3.0.10");
  assert.equal(v.source, "fallback");
});

test("无状态文件时 readUpgradeState 返回安全的 never 默认值", async () => {
  const deps = await loadDeps();
  const dir = mkdtempSync(join(tmpdir(), "deps-state-"));
  const state = deps.readUpgradeState(dir);
  assert.equal(state.status, "never");
  assert.equal(state.backupPath, null);
  assert.equal(state.toVersion, "1.3.0.10");
});

test("状态文件损坏时 readUpgradeState 不抛异常，降级为 never", async () => {
  const deps = await loadDeps();
  const dir = mkdtempSync(join(tmpdir(), "deps-state-"));
  writeFileSync(join(dir, "wechatauto-upgrade.json"), "{not json", "utf8");
  const state = deps.readUpgradeState(dir);
  assert.equal(state.status, "never");
});

test("已升级状态能被正确读回（含备份路径与升级前版本）", async () => {
  const deps = await loadDeps();
  const dir = mkdtempSync(join(tmpdir(), "deps-state-"));
  const stored = {
    status: "upgraded",
    fromVersion: "1.3.0.2",
    toVersion: "1.3.0.10",
    installedVersion: "1.3.0.10",
    backupPath: "C:/some/wechatauto-backup/1.3.0.2",
    message: "已升级",
    updatedAt: 123,
  };
  writeFileSync(join(dir, "wechatauto-upgrade.json"), JSON.stringify(stored), "utf8");
  const state = deps.readUpgradeState(dir);
  assert.deepEqual(state, stored);
  // 回退依赖 fromVersion 与 backupPath 都存在。
  assert.ok(state.fromVersion && state.backupPath);
});
