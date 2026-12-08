// 立即更新：从 GitHub release 下载最新 tgz，调用 DSH CLI 安装到当前 profile。
// 安装成功后需重启 DSH 生效（插件无法热替换自身的 Node 代码）。

import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, rmSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir, tmpdir } from "node:os";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

export interface UpdateInfo {
  repo: string;
  currentVersion: string;
  latestVersion: string | null;
  assetName: string;
  downloadUrl: string;
}

/** 找 DSH CLI：优先 process.execPath 同级的 resources/runtime/cli/bin/dsh.cmd。 */
export function resolveDshCli(execPath: string): string | null {
  const candidates = [
    join(dirname(execPath), "resources", "runtime", "cli", "bin", "dsh.cmd"),
    join(dirname(execPath), "resources", "runtime", "cli", "bin", "dsh"),
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  return null;
}

/** 找 release 里名字匹配 dsh-wechat-connecter-*.tgz 的资产。 */
export async function findReleaseAsset(repo: string, tag: string): Promise<UpdateInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "dsh-wechat-connecter" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    tag_name?: string;
    assets?: Array<{ name: string; browser_download_url: string }>;
  };
  const asset = (data.assets ?? []).find((a) => /^dsh-wechat-connecter-.*\.tgz$/.test(a.name));
  if (!asset) return null;
  return {
    repo,
    currentVersion: "",
    latestVersion: String(data.tag_name ?? tag).replace(/^v/, ""),
    assetName: asset.name,
    downloadUrl: asset.browser_download_url,
  };
}

/** 下载 tgz 到临时目录，返回本地路径。onProgress 回调 0~1 或 -1（未知总长）。 */
export async function downloadTgz(
  url: string,
  fileName: string,
  onProgress?: (fraction: number, received: number, total: number) => void,
): Promise<string> {
  const dir = join(tmpdir(), "dsh-wechat-connecter-updates");
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, fileName);
  const res = await fetch(url, {
    headers: { Accept: "application/octet-stream", "User-Agent": "dsh-wechat-connecter" },
  });
  if (!res.ok || !res.body) throw new Error(`下载失败：HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") ?? 0);
  let received = 0;
  let lastReport = 0;
  const source = Readable.fromWeb(res.body as any);
  source.on("data", (chunk: Buffer) => {
    received += chunk.length;
    // 节流：每 5% 或 200KB 报一次，避免刷爆日志。
    const now = Date.now();
    if (onProgress && (now - lastReport > 120 || received === total)) {
      lastReport = now;
      onProgress(total > 0 ? Math.min(1, received / total) : -1, received, total);
    }
  });
  await pipeline(source, createWriteStream(dest));
  onProgress?.(1, received, total);
  return dest;
}

/** 调用 DSH CLI 安装 tgz：dsh plugin --profile <profile> add <tgz>。 */
export function installTgz(
  cli: string,
  profile: string,
  tgzPath: string,
  onLog: (line: string) => void,
): Promise<{ ok: boolean; message: string }> {
  return new Promise((resolve) => {
    // .cmd 是批处理，必须经 shell 执行；用 shell:true 让 Node 走 cmd.exe。
    const child = spawn(`"${cli}"`, ["plugin", "--profile", profile, "add", `"${tgzPath}"`], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      shell: true,
    });
    let out = "";
    const handle = (d: Buffer) => { const t = d.toString(); out += t; onLog(t.trimEnd()); };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);
    child.on("error", (e) => resolve({ ok: false, message: String(e) }));
    child.on("close", (code) => {
      // 安装成功后清理下载的临时 tgz（不影响 Node 侧运行）。
      try { rmSync(tgzPath, { force: true }); } catch { /* ignore */ }
      resolve({
        ok: code === 0,
        message: code === 0 ? "安装完成，请重启 DSH 生效。" : (out.trim().slice(-400) || `退出码 ${code}`),
      });
    });
  });
}

/** 当前 profile 名：从 ~/.dsh/profiles 下找，默认 desktop。 */
export function currentProfile(): string {
  const profiles = join(homedir(), ".dsh", "profiles");
  try {
    const dirs = existsSync(profiles)
      ? readdirSync(profiles, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
      : [];
    return dirs.includes("desktop") ? "desktop" : (dirs[0] ?? "desktop");
  } catch {
    return "desktop";
  }
}
