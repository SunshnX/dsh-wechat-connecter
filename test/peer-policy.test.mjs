// 按对端覆盖 + 工作区校验 + 配置保存失败保留旧值（v0.5.9）回归测试。

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

async function loadTs(rel) {
  const res = await build({
    entryPoints: [fileURLToPath(new URL(rel, import.meta.url))],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
  });
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

function makeConfig(overrides = {}) {
  return {
    media: { sendImages: true },
    memory: { enabled: true },
    moments: { enabled: true },
    private: { replyStrategy: "always" },
    peers: {},
    ...overrides,
  };
}

test("resolvePeerPolicy：未设置覆盖时跟随全局", async () => {
  const { resolvePeerPolicy } = await loadTs("../plugin-src/host/peer-policy.ts");
  const cfg = makeConfig({ media: { sendImages: false }, memory: { enabled: false }, moments: { enabled: false }, private: { replyStrategy: "mention" } });
  const p = resolvePeerPolicy(cfg, "wxid_a");
  assert.deepEqual(p, { paused: false, sendImages: false, memoryEnabled: false, momentsEnabled: false, replyStrategy: "mention" });
});

test("resolvePeerPolicy：按对端覆盖各项且互不影响", async () => {
  const { resolvePeerPolicy } = await loadTs("../plugin-src/host/peer-policy.ts");
  const cfg = makeConfig({
    peers: {
      wxid_a: { paused: true, sendImages: false, memoryEnabled: false, momentsEnabled: false, replyStrategy: "mention" },
      wxid_b: { sendImages: true },
    },
  });
  assert.deepEqual(resolvePeerPolicy(cfg, "wxid_a"), { paused: true, sendImages: false, memoryEnabled: false, momentsEnabled: false, replyStrategy: "mention" });
  const b = resolvePeerPolicy(cfg, "wxid_b");
  assert.equal(b.paused, false);
  assert.equal(b.sendImages, true);
  assert.equal(b.memoryEnabled, true);
  assert.equal(b.replyStrategy, "always");
  assert.equal(resolvePeerPolicy(cfg, "wxid_other").paused, false);
});

test("evaluateWorkspace：空=默认；非绝对路径/不存在=回退默认；有效自定义=生效", async () => {
  const { evaluateWorkspace } = await loadTs("../plugin-src/host/peer-policy.ts");
  const def = "C:\\Users\\me\\.dsh\\dsh-wechat-connecter\\workspace";
  const base = evaluateWorkspace("", def, { isAbsolute: () => true, isDir: () => true });
  assert.equal(base.effective, def);
  assert.equal(base.fallback, false);
  assert.equal(base.reason, "default");

  const rel = evaluateWorkspace("Nanami", def, { isAbsolute: () => false, isDir: () => true });
  assert.equal(rel.effective, def);
  assert.equal(rel.fallback, true);
  assert.equal(rel.reason, "not-absolute");
  assert.equal(rel.configuredValid, false);

  const missing = evaluateWorkspace("G:\\Nanami", def, { isAbsolute: () => true, isDir: () => false });
  assert.equal(missing.effective, def);
  assert.equal(missing.fallback, true);
  assert.equal(missing.reason, "invalid-dir");

  const custom = evaluateWorkspace("G:\\Nanami", def, { isAbsolute: () => true, isDir: () => true });
  assert.equal(custom.fallback, false);
  assert.equal(custom.reason, "custom");
  assert.equal(custom.configuredValid, true);
});

test("evaluateWorkspace：真实文件系统——不存在的目录回退默认", async () => {
  const { evaluateWorkspace } = await loadTs("../plugin-src/host/peer-policy.ts");
  const dir = mkdtempSync(join(tmpdir(), "wc-ws-"));
  try {
    const def = join(dir, "default");
    mkdirSync(def);
    const missing = evaluateWorkspace(join(dir, "not-exist"), def);
    assert.equal(missing.fallback, true);
    assert.equal(missing.effective, def);
    const ok = evaluateWorkspace(dir, def);
    assert.equal(ok.fallback, false);
    assert.equal(ok.effective, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("normalizeConfig：peers 只保留合法字段，空对象不入库", async () => {
  const { normalizeConfig } = await loadTs("../plugin-src/host/config.ts");
  const cfg = normalizeConfig({
    peers: {
      wxid_a: { paused: true, sendImages: false, bogus: 1, replyStrategy: "bad" },
      wxid_b: { bogus: 2 },
      "": { paused: true },
      wxid_c: { replyStrategy: "mention", memoryEnabled: false },
    },
  });
  assert.deepEqual(cfg.peers, {
    wxid_a: { paused: true, sendImages: false },
    wxid_c: { memoryEnabled: false, replyStrategy: "mention" },
  });
});

test("createConfigStore：写盘失败时抛错且保留旧配置（不假装成功）", async () => {
  const { createConfigStore } = await loadTs("../plugin-src/host/config.ts");
  const dir = mkdtempSync(join(tmpdir(), "wc-cfg-"));
  try {
    const store = createConfigStore(dir);
    store.patch({ botName: "A" });
    assert.equal(store.config.botName, "A");
    // 把 config.json 删掉并占成目录 → 后续写盘必然失败
    const cfgPath = join(dir, "config.json");
    rmSync(cfgPath, { force: true });
    mkdirSync(cfgPath);
    assert.throws(() => store.save({ ...store.config, botName: "B" }), /保存配置失败/);
    assert.equal(store.config.botName, "A", "保存失败后内存配置必须保持旧值");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
