// 敏感凭据单独存放，不再混在 config.json 明文里。
//
// 设计取舍：
// - 插件是本地进程，任何"加密"都必然要在本机留解密手段，挡不住拿到整机权限的攻击者。
//   所以这里不搞假加密，而是做「分离 + 收紧权限 + 不回显」：
//   config.json 可以随便备份/查看/分享而不泄露 Key；secrets.json 权限只给当前用户。
// - 老版本把 Key 写在 config.json 里，load 时自动迁移并清除原字段。
//
// 内存里仍然保留明文（ASR 调用需要），但绝不再落盘到 config.json，也不通过 RPC 回传前端。

import { chmodSync, existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";

export interface Secrets {
  voiceApiKey?: string;
}

/** 把文件权限收紧到「仅当前用户」（Windows 用 icacls，类 Unix 用 chmod 600）。 */
export function hardenFile(file: string): void {
  try {
    if (process.platform === "win32") {
      const user = process.env.USERNAME || process.env.USER || "";
      if (!user) return;
      // /inheritance:r 去掉继承的 Everyone/Users，再显式只授权当前用户。
      spawnSync("icacls", [file, "/inheritance:r", "/grant:r", `${user}:F`], {
        windowsHide: true,
        stdio: "ignore",
      });
    } else {
      chmodSync(file, 0o600);
    }
  } catch {
    /* 权限收紧失败不阻断功能，最多保持原权限 */
  }
}

/** 读现有文件的权限是否已经过于宽松（仅用于给用户提示）。 */
export function isWorldReadable(file: string): boolean {
  try {
    const mode = statSync(file).mode;
    // 类 Unix 下检查 other 读位；Windows 的 mode 无意义，直接返回 false。
    if (process.platform === "win32") return false;
    return (mode & 0o004) !== 0;
  } catch {
    return false;
  }
}

export interface SecretsStore {
  get(): Secrets;
  /** 合并写入并落盘。 */
  patch(next: Partial<Secrets>): Secrets;
  path: string;
}

export function createSecretsStore(baseDir: string): SecretsStore {
  const file = join(baseDir, "secrets.json");
  mkdirSync(dirname(file), { recursive: true });

  let data: Secrets = {};
  try {
    if (existsSync(file)) {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      if (raw && typeof raw === "object") {
        data = {
          voiceApiKey: typeof raw.voiceApiKey === "string" ? raw.voiceApiKey : undefined,
        };
      }
    }
  } catch {
    data = {};
  }
  // 首次创建或每次加载都收紧一次权限，成本可忽略。
  if (existsSync(file)) hardenFile(file);

  const persist = () => {
    writeFileSync(file, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
    hardenFile(file);
  };

  return {
    path: file,
    get: () => ({ ...data }),
    patch(next) {
      data = { ...data, ...next };
      // 空字符串视为删除，避免文件里留一堆空字段。
      for (const k of Object.keys(data) as Array<keyof Secrets>) {
        if (!data[k]) delete data[k];
      }
      persist();
      return { ...data };
    },
  };
}

/** 生成掩码提示，例如 `sk-…a1b2`，用于告诉用户"已配置"而不泄露内容。 */
export function maskSecret(value: string): string {
  const v = String(value ?? "");
  if (!v) return "";
  if (v.length <= 8) return "•".repeat(v.length);
  return `${v.slice(0, 3)}…${v.slice(-4)}`;
}
