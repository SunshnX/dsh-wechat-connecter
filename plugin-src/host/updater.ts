// 立即更新：从 GitHub release 下载最新 tgz，调用 DSH CLI 安装到当前 profile。
// 安装成功后需重启 DSH 生效（插件无法热替换自身的 Node 代码）。

import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, rmSync, readdirSync, statSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { homedir } from "node:os";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

export interface UpdateInfo {
  repo: string;
  currentVersion: string;
  latestVersion: string | null;
  assetName: string;
  downloadUrl: string;
}

/** 更新通道：stable=正式版（非 prerelease），prerelease=开发版（含预发布的最新发布）。 */
export type UpdateChannel = "stable" | "prerelease";

export interface ReleaseInfo {
  repo: string;
  tag: string;
  version: string;
  url: string;
  prerelease: boolean;
  assetName: string;
  downloadUrl: string;
}

const GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  "User-Agent": "dsh-wechat-connecter",
};

/** 比较两个版本号（x.y.z 或 x.y.z-pre.1）；a>b 返回 1，相等 0，a<b 返回 -1。 */
export function compareVersions(a: string, b: string): number {
  const parse = (raw: string) => {
    const s = String(raw ?? "").trim().replace(/^v/i, "");
    const dash = s.indexOf("-");
    const core = dash >= 0 ? s.slice(0, dash) : s;
    const pre = dash >= 0 ? s.slice(dash + 1) : "";
    const nums = core.split(".").map((part) => {
      const m = /^\d+/.exec(part.trim());
      return m ? Number(m[0]) : 0;
    });
    return { nums, pre };
  };
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.nums.length, pb.nums.length, 3);
  for (let i = 0; i < len; i++) {
    const x = pa.nums[i] ?? 0;
    const y = pb.nums[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  if (pa.pre === pb.pre) return 0;
  // 同核心版本号：有预发布后缀的低于正式版（1.0.0 > 1.0.0-rc.1）。
  if (!pa.pre) return 1;
  if (!pb.pre) return -1;
  return pa.pre < pb.pre ? -1 : 1;
}

/**
 * 按更新通道找最新 release。
 * - stable：最新的正式版（prerelease=false）；
 * - prerelease：最新的发布，包含预发布（开发版）。
 *
 * 找不到（没有对应类型的 release，或 release 里没有 tgz 资产）返回 null；
 * HTTP 失败直接抛错，让上层拿到状态码。
 */
export async function findLatestRelease(repo: string, channel: UpdateChannel): Promise<ReleaseInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=30`, { headers: GITHUB_HEADERS });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const list = (await res.json()) as Array<{
    tag_name?: string;
    html_url?: string;
    prerelease?: boolean;
    draft?: boolean;
    assets?: Array<{ name: string; browser_download_url: string }>;
  }>;
  const releases = (Array.isArray(list) ? list : []).filter(
    (r) => r && !r.draft && typeof r.tag_name === "string" && r.tag_name.length > 0,
  );
  let picked = channel === "stable" ? releases.find((r) => !r.prerelease) : releases[0];
  if (!picked && channel === "stable") {
    // 最近 30 条都被预发布占满时，退回 /releases/latest（GitHub 只返回正式版）。
    try {
      const latest = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: GITHUB_HEADERS });
      if (latest.ok) {
        const d = (await latest.json()) as { tag_name?: string; html_url?: string; draft?: boolean; prerelease?: boolean; assets?: Array<{ name: string; browser_download_url: string }> };
        if (d && !d.draft && !d.prerelease && d.tag_name) picked = d;
      }
    } catch {
      /* ignore */
    }
  }
  if (!picked) return null;
  const asset = (picked.assets ?? []).find((a) => /^dsh-wechat-connecter-.*\.tgz$/.test(a.name));
  if (!asset) return null;
  return {
    repo,
    tag: picked.tag_name as string,
    version: String(picked.tag_name).replace(/^v/, ""),
    url: picked.html_url ?? "",
    prerelease: Boolean(picked.prerelease),
    assetName: asset.name,
    downloadUrl: asset.browser_download_url,
  };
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

/**
 * 更新包下载目录。
 *
 * 不用系统 %TEMP%：那里会被 Windows 存储感知、杀毒软件、清理工具随时清空，
 * 表现为「刚下载完，安装时却 ENOENT」。改放到插件自己的持久目录，确定可写、
 * 不会被别人清理，失败时也能保留文件供手动安装或重试。
 */
export function updatesDir(): string {
  const dir = join(homedir(), ".dsh", "dsh-wechat-connecter", "updates");
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** 下载 tgz 到持久目录，返回本地路径。onProgress 回调 0~1 或 -1（未知总长）。 */
export async function downloadTgz(
  url: string,
  fileName: string,
  onProgress?: (fraction: number, received: number, total: number) => void,
  dir: string = updatesDir(),
): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, fileName);
  // 先写 .part 再原子改名：同名旧包可能正被 profile 的 package.json 引用，
  // 直接覆盖会让 pnpm 在校验瞬间读到半个文件。
  const part = `${dest}.part`;
  try {
    rmSync(part, { force: true });
  } catch {
    /* ignore */
  }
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
  await pipeline(source, createWriteStream(part));
  // 落盘后立刻校验：大小对得上才算下载成功，否则明确报错而不是把问题推到安装阶段。
  let size = 0;
  try {
    size = statSync(part).size;
  } catch {
    throw new Error(`下载完成但文件不存在：${part}`);
  }
  if (size <= 0) throw new Error(`下载的文件为空：${part}`);
  if (total > 0 && size !== total) {
    throw new Error(`下载不完整：期望 ${total} 字节，实际 ${size} 字节`);
  }
  try {
    renameSync(part, dest);
  } catch {
    // 极少数文件系统（网络盘/被占用）不支持覆盖重命名，退化为先删后改名。
    try { rmSync(dest, { force: true }); } catch { /* ignore */ }
    renameSync(part, dest);
  }
  onProgress?.(1, size, total);
  return dest;
}

/**
 * 调用 DSH CLI 安装 tgz：dsh plugin --profile <profile> add <tgz>。
 *
 * 注意：**安装后不删除 tgz**。pnpm 会把 `file:<tgz路径>` 写进 profile 的
 * package.json，之后每次 add/install 都要校验这个文件；一删就变成
 * `ENOENT ... .tgz` 并且整条 pnpm 命令失败，后续任何插件都装不上。
 */
export function installTgz(
  cli: string,
  profile: string,
  tgzPath: string,
  onLog: (line: string) => void,
): Promise<{ ok: boolean; message: string }> {
  return new Promise((resolve) => {
    // 装前校验：文件不在就立刻给出明确原因，别让 pnpm 抛一长串栈。
    try {
      const stat = statSync(tgzPath);
      if (!stat.isFile() || stat.size <= 0) {
        resolve({ ok: false, message: `安装包为空：${tgzPath}` });
        return;
      }
    } catch {
      resolve({ ok: false, message: `安装包不存在：${tgzPath}` });
      return;
    }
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
      resolve({
        ok: code === 0,
        message: code === 0
          ? "安装完成，请重启 DSH 生效。"
          : (out.trim().slice(-400) || `退出码 ${code}`),
      });
    });
  });
}

/**
 * 自愈：清掉 profile 里指向「已不存在的本地 tgz」的依赖项。
 *
 * 典型现场：上一版把更新包放 %TEMP% 并安装后删除，package.json 里留下
 * `"dsh-wechat-connecter": "file:C:/.../Temp/.../xxx.tgz"`。之后用户再装任何
 * 插件，pnpm 在 resolve 阶段就 ENOENT，表现为「什么都装不上」。
 * 这里在更新前把这种悬空引用摘掉（带 .bak 备份），让 pnpm 能正常跑。
 *
 * @returns 被清理掉的依赖名列表
 */
export function repairDanglingTgzDeps(profileDir: string): { removed: string[]; backup: string | null } {
  const pkgPath = join(profileDir, "package.json");
  const removed: string[] = [];
  let backup: string | null = null;
  try {
    if (!existsSync(pkgPath)) return { removed, backup };
    const raw = readFileSync(pkgPath, "utf8");
    const pkg = JSON.parse(raw);
    for (const field of ["dependencies", "devDependencies"] as const) {
      const deps = pkg[field];
      if (!deps || typeof deps !== "object") continue;
      for (const [name, spec] of Object.entries(deps)) {
        if (typeof spec !== "string") continue;
        if (!/^(file:|link:)/.test(spec)) continue;
        const target = spec.replace(/^(file:|link:)/, "");
        const abs = isAbsolute(target) ? target : join(profileDir, target);
        if (existsSync(abs)) continue;  // 文件还在，别动
        delete deps[name];
        removed.push(name);
      }
    }
    if (removed.length) {
      backup = `${pkgPath}.bak`;
      writeFileSync(backup, raw, "utf8");
      writeFileSync(pkgPath, JSON.stringify(pkg, null, 2), "utf8");
    }
  } catch {
    /* 解析失败就不动它，交给 pnpm 自己报错 */
  }
  return { removed, backup };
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

/** profile 目录绝对路径，例如 ~/.dsh/profiles/desktop。 */
export function profileDir(profile = currentProfile()): string {
  return join(homedir(), ".dsh", "profiles", profile);
}
