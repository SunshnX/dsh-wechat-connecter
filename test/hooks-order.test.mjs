// 防止 hooks 顺序事故再发生。
//
// 事故经过：人设页新增的 useCallback/useEffect 被写在 `if (!config) return` 之后。
// 首次渲染 config 还是 null，代码在 early return 处就停了；等配置加载完再次渲染，
// hooks 数量变了 —— React 直接抛 "Rendered more hooks than during the previous render"，
// 整个设置面板白屏消失。
//
// 这里用文本扫描守住这条线：early return 之后不允许再出现任何 React.use*。

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const HOOK = /React\.use(State|Effect|Callback|Memo|Ref|LayoutEffect|Reducer|Context|ImperativeHandle|DeferredValue|Transition|SyncExternalStore)/;

function checkFile(path, earlyReturnPattern) {
  const lines = readFileSync(new URL(path, import.meta.url), "utf8").split(/\r?\n/);
  const early = lines.findIndex((l) => earlyReturnPattern.test(l));
  assert.ok(early > 0, `${path}: 找不到 early return 位置，检查需同步更新`);
  const offending = [];
  for (let i = early + 1; i < lines.length; i++) {
    if (HOOK.test(lines[i])) offending.push(`  第 ${i + 1} 行: ${lines[i].trim()}`);
  }
  assert.equal(
    offending.length,
    0,
    `${path}: early return 之后仍有 hooks（会导致设置面板白屏）：\n${offending.join("\n")}`,
  );
}

test("panels.tsx 的 hooks 全部位于 `if (!cfg) return` 之前", () => {
  checkFile("../plugin-src/client/panels.tsx", /if \(!cfg\)/);
});

test("各 tab 页面里 hooks 都在任何条件 return 之前（无中途早退）", () => {
  for (const file of ["ConnectionTab", "ChatTab", "PersonaTab", "MemoryTab", "AutomationTab"]) {
    const lines = readFileSync(new URL(`../plugin-src/client/tabs/${file}.tsx`, import.meta.url), "utf8").split(/\r?\n/);
    // 这些组件不允许出现顶层 early return；有的话必须改成条件渲染。
    const early = lines.findIndex((l) => /^\s+if \(!.+\) return /.test(l));
    assert.equal(early, -1, `${file}.tsx 不应有 early return（第 ${early + 1} 行），请用条件渲染`);
  }
});
