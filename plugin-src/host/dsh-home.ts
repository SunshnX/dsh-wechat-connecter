// DSH 数据目录（$DSH_HOME，默认 ~/.dsh）解析。
//
// 以前直接用 @deepseek-ai/dsh-home-paths 的 resolveDshHome。DSH 0.3 起这个包
// 已经不在运行时依赖里了，继续静态 import 会让插件在加载阶段就抛
// ERR_MODULE_NOT_FOUND —— 整个插件都起不来，不只是缺某个功能。
//
// 所以这里自己做，顺序是：
//   1. 环境变量（DSH_HOME / DSH_DATA_DIR），用户显式指定的最优先
//   2. 旧包如果还在，用包的结果（不同版本可能有额外规则）
//   3. 兜底 ~/.dsh（DSH 一直以来的默认位置）

import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";

export function resolveDshHome(): string {
  for (const key of ["DSH_HOME", "DSH_DATA_DIR", "DSH_USER_DIR"]) {
    const value = process.env[key];
    if (value && value.trim()) return value.trim();
  }

  try {
    const req = createRequire(import.meta.url);
    const mod = req("@deepseek-ai/dsh-home-paths");
    if (typeof mod?.resolveDshHome === "function") {
      const resolved = mod.resolveDshHome();
      if (typeof resolved === "string" && resolved.trim()) return resolved;
    }
  } catch {
    /* 新版没有这个包，走兜底 */
  }

  return join(homedir(), ".dsh");
}
