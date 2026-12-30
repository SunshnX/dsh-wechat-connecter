// Python interpreter detection and bridge dependency management.

import { spawn } from "node:child_process";
import { existsSync, readdirSync, statSync, mkdirSync, readFileSync, writeFileSync, rmSync, cpSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { homedir } from "node:os";
import type { WechatConnecterConfig } from "./config";

/** 升级目标的兜底版本：GitHub 查不到最新 release 时用这个。 */
export const WECHATAUTO_VERSION = "1.3.0.10";

/** 升级目标来源仓库：取它的最新正式 release 作为升级目标。 */
export const WECHATAUTO_RELEASES_REPO = "fanyuantaier/wechatauto-replica";

/** 升级前的稳定基线：回退时若拿不到备份，至少能回到这个已知可用版本。 */
export const WECHATAUTO_BASELINE_VERSION = "1.3.0.2";

/** 最新 release 查询缓存 TTL（毫秒）：避免管理页轮询把 GitHub 匿名 API 配额打满。 */
const LATEST_RELEASE_TTL_MS = 10 * 60 * 1000;
/** 查询失败时的短缓存：别让每次轮询都去打一个已经超时的请求。 */
const LATEST_RELEASE_FAIL_TTL_MS = 60 * 1000;

/** 升级/回退状态文件名（放插件数据目录）。 */
const UPGRADE_STATE_FILE = "wechatauto-upgrade.json";
/** 升级前包目录的物理备份根目录（放插件数据目录）。 */
const UPGRADE_BACKUP_DIR = "wechatauto-backup";

export interface DepCheckResult {
  ok: boolean;
  python: string;
  pythonVersion: string;
  wechatautoInstalled: boolean;
  wechatautoVersion: string;
  message: string;
  /** 包已装但 import 失败（缺依赖 / Python 版本不兼容）——诊断用。 */
  importError?: string;
  /** pywin32 诊断详情（DLL 加载失败时附带）。 */
  pywin32Diag?: Awaited<ReturnType<typeof diagnosePywin32>>;
}

function runProcess(command: string, args: string[], options: { timeoutMs?: number } = {}) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
      // 中文 Windows 下 Python stderr 默认 GBK，会让「找不到指定的模块」
      // 变成乱码（用户看到「Ҳ错误信息...」）。强制子进程用 UTF-8 输出。
      env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    const timer = setTimeout(() => child.kill(), options.timeoutMs ?? 60_000);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr: String(error) });
    });
  });
}

/** Probe a Python executable: return its version string, or null. */
async function probePythonVersion(python: string): Promise<string | null> {
  const result = await runProcess(python, ["--version"], { timeoutMs: 15_000 });
  if (result.code !== 0) return null;
  const version = (result.stdout || result.stderr).trim();
  return version || null;
}

/** Resolve the DSH-bundled Python (primary-runtime), or null when not found. */
function resolveDshPython(): string | null {
  // 1. DSH_PRIMARY_RUNTIME 环境变量（DSH 主进程设置，指向 resources/runtime/primary-runtime）。
  const runtimeDir = process.env.DSH_PRIMARY_RUNTIME;
  if (runtimeDir) {
    const py = join(runtimeDir, "dependencies", "python", "python.exe");
    if (existsSync(py)) return py;
  }
  // 2. 从 process.execPath 推导（插件宿主半跑在 DSH 进程内，execPath 即 DeepSeek Harness.exe）。
  try {
    const py = join(
      dirname(process.execPath),
      "resources", "runtime", "primary-runtime", "dependencies", "python", "python.exe",
    );
    if (existsSync(py)) return py;
  } catch {
    /* ignore */
  }
  return null;
}

/** Discover candidate Python interpreters, best first. */
export function discoverPythonCandidates(): string[] {
  const candidates: string[] = [];

  // 1. DSH 自带 Python（优先，与 DSH 运行环境一致）。
  const dshPython = resolveDshPython();
  if (dshPython) candidates.push(dshPython);

  // 2. WorkBuddy-bundled Python (3.13.x) — 兜底，避免 py-launcher 3.15 的
  //    prebuilt-wheel 问题。
  const wbRoot = join(homedir(), ".workbuddy", "binaries", "python", "versions");
  if (existsSync(wbRoot)) {
    try {
      const versions = readdirSync(wbRoot)
        .map((name) => ({ name, path: join(wbRoot, name) }))
        .filter((entry) => statSync(entry.path).isDirectory())
        .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));
      for (const version of versions) {
        const py = join(version.path, "python.exe");
        if (existsSync(py)) candidates.push(py);
      }
    } catch {
      /* ignore */
    }
  }

  // 3. `python` on PATH（最后兜底）。
  candidates.push("python");

  return candidates;
}

/** Resolve the Python interpreter to use, or null when none is available. */
export async function resolvePython(config: WechatConnecterConfig): Promise<{
  python: string;
  version: string | null;
} | null> {
  if (config.pythonPath) {
    const version = await probePythonVersion(config.pythonPath);
    if (version) return { python: config.pythonPath, version };
  }
  for (const candidate of discoverPythonCandidates()) {
    const version = await probePythonVersion(candidate);
    if (version) return { python: candidate, version };
  }
  return null;
}

/** Check whether the bridge dependencies are installed. */
export async function checkDeps(config: WechatConnecterConfig): Promise<DepCheckResult> {
  const resolved = await resolvePython(config);
  if (!resolved) {
    return {
      ok: false,
      python: "",
      pythonVersion: "",
      wechatautoInstalled: false,
      wechatautoVersion: "",
      message: "未找到可用的 Python 解释器（建议 Python 3.13）。",
    };
  }
  const { python, version } = resolved;
  // 第一步：用 importlib.metadata 判断「包是否装上」——不执行 import，
  // 不会因子依赖缺失 / UIA 初始化失败而误判为未安装。
  const metaProbe = await runProcess(
    python,
    ["-c", `import importlib.metadata as m; print(m.version('wechatauto-replica'))`],
    { timeoutMs: 30_000 },
  );
  const installed = metaProbe.code === 0;
  const installedVersion = installed ? (metaProbe.stdout.trim() || metaProbe.stderr.trim()) : "";
  if (!installed) {
    return {
      ok: false,
      python,
      pythonVersion: version ?? "",
      wechatautoInstalled: false,
      wechatautoVersion: "",
      message: "wechatauto 未安装。",
    };
  }

  // 第二步：验证能否真正 import（桥接能否用它）。先显式注册 pywin32 的
  // DLL 目录（.pth bootstrap 在便携 Python / 未跑 post-install 时不生效），
  // 失败时给出具体原因，而不是让用户对着「未安装」干瞪眼。
  const importCode = [
    "import os,site",
    "",
    "for sp in site.getsitepackages()+[site.getusersitepackages()]:",
    "    d=os.path.join(sp,'pywin32_system32')",
    "    if os.path.isdir(d):",
    "        try: os.add_dll_directory(d)",
    "        except Exception: pass",
    "",
    "import wechatauto",
  ].join("\n");
  const importProbe = await runProcess(python, ["-c", importCode], { timeoutMs: 30_000 });
  const importError = importProbe.code === 0 ? "" : (importProbe.stderr.trim() || importProbe.stdout.trim() || "未知错误");
  const rawTail = importError.split(/[\r\n]+/).filter(Boolean).slice(-1)[0]?.slice(0, 200) ?? "";
  const errorTail = rawTail;
  const isDll = /win32ui|DLL load failed|找不到指定的模块|指定的模块/i.test(importError);
  let diag: Awaited<ReturnType<typeof diagnosePywin32>> | undefined;
  let hint = "";
  if (isDll) {
    diag = await diagnosePywin32(python);
    const mismatch = diag.pywin32Version !== "MISSING" && !diag.ok;
    hint = mismatch
      ? `；诊断：Python ${diag.pythonVersion} / pywin32 ${diag.pywin32Version} / 关键 DLL: ${diag.system32Dlls}，版本不匹配，请点下方「修复 pywin32」`
      : "；请点下方「修复 pywin32」";
  }
  return {
    ok: importProbe.code === 0,
    python,
    pythonVersion: version ?? "",
    wechatautoInstalled: true,
    wechatautoVersion: installedVersion,
    importError: errorTail || undefined,
    pywin32Diag: diag,
    message: importProbe.code === 0
      ? `wechatauto ${installedVersion} 已安装（Python ${version ?? ""}）`
      : `wechatauto ${installedVersion} 已安装，但导入失败：${errorTail || "缺少依赖"}${hint}`,
  };
}

/** 诊断 pywin32 安装状态：版本是否匹配、关键 DLL 是否齐全。 */
export async function diagnosePywin32(python: string): Promise<{
  pythonVersion: string;
  pywin32Version: string;
  system32Dlls: string;
  win32ui: string;
  ok: boolean;
}> {
  const code = [
    "import sys,os,site,importlib.metadata as md",
    "print('PYVER='+sys.version.split()[0])",
    "try: print('PYWIN32='+md.version('pywin32'))",
    "except Exception as e: print('PYWIN32=MISSING '+type(e).__name__)",
    "dlls=[]",
    "for sp in site.getsitepackages()+[site.getusersitepackages()]:",
    "    d=os.path.join(sp,'pywin32_system32')",
    "    if os.path.isdir(d): dlls=os.listdir(d)",
    "print('DLLS='+','.join(sorted(dlls)))",
    "ui='NONE'",
    "for sp in site.getsitepackages()+[site.getusersitepackages()]:",
    "    p=os.path.join(sp,'pythonwin','win32ui.pyd')",
    "    if os.path.isfile(p): ui=p",
    "print('WIN32UI='+ui)",
  ].join("\n");
  const r = await runProcess(python, ["-c", code], { timeoutMs: 30_000 });
  const out = r.stdout + "\n" + r.stderr;
  const get = (k: string) => out.split(/[\r\n]+/).find((l) => l.startsWith(k + "="))?.slice(k.length + 1) ?? "";
  const dlls = get("DLLS");
  const pyver = get("PYVER");
  // pywin32 的 DLL 名带 Python 小版本号，如 pythoncom312.dll / pywintypes312.dll。
  const majorMinor = pyver.split(".").slice(0, 2).join("");
  const needDll = dlls.includes(`pythoncom${majorMinor}.dll`) && dlls.includes(`pywintypes${majorMinor}.dll`);
  return {
    pythonVersion: pyver,
    pywin32Version: get("PYWIN32"),
    system32Dlls: dlls || "(无 pywin32_system32 目录)",
    win32ui: get("WIN32UI"),
    ok: needDll && get("WIN32UI") !== "NONE",
  };
}

export interface DepsProgress {
  /** 0-100；-1 表示尚未开始/未知。 */
  percent: number;
  /** 阶段描述，如「下载 wechatauto-replica」。 */
  phase: string;
  /** 最新一行 pip 输出。 */
  line: string;
  done: boolean;
}

// ---------------------------------------------------------------------------
// wechatauto 升级 / 回退
//
// 设计目标：**升级前先把已安装的包物理备份**，升级后校验版本与可导入性；
// 任何一步失败都自动还原备份，保证「升级后一定能回到升级前可用状态」。
// 这样即便新版本在用户机器上不兼容，也能一键回退，而不是把环境搞坏。
// ---------------------------------------------------------------------------

export interface WechatautoLatestVersion {
  version: string;
  /** github = 真的从 GitHub 最新 release 取到；fallback = 网络/格式异常，退回内置兜底版本。 */
  source: "github" | "fallback";
  tag?: string;
  error?: string;
}

let latestCache: { value: WechatautoLatestVersion; fetchedAt: number } | null = null;

/** 把 GitHub release tag 规整成版本号：去掉前缀 v，只接受「数字.数字...」形态。 */
export function normalizeWechatautoTag(tag: string): string | null {
  const v = String(tag ?? "").trim().replace(/^v/i, "");
  return /^\d+(\.\d+)+$/.test(v) ? v : null;
}

/** 比较版本号：按数字段逐段比较（wechatauto 用 4 段，如 1.3.0.16）。 */
export function compareWechatautoVersions(a: string, b: string): number {
  const pa = String(a ?? "").split(/[^\d]+/).filter(Boolean).map(Number);
  const pb = String(b ?? "").split(/[^\d]+/).filter(Boolean).map(Number);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

/** 同步读最近一次解析到的最新版本（未查过就用内置兜底版本）。 */
export function cachedLatestWechatautoVersion(): WechatautoLatestVersion {
  return latestCache?.value ?? { version: WECHATAUTO_VERSION, source: "fallback" };
}

/**
 * 查询 wechatauto-replica 在 GitHub 上的最新正式 release（不含 prerelease / draft）。
 * 网络失败或返回格式不对时退回内置兜底版本，保证升级流程仍能继续。
 */
export async function fetchLatestWechatautoVersion(
  options: { force?: boolean; timeoutMs?: number } = {},
): Promise<WechatautoLatestVersion> {
  if (latestCache && !options.force) {
    const ttl = latestCache.value.source === "github" ? LATEST_RELEASE_TTL_MS : LATEST_RELEASE_FAIL_TTL_MS;
    if (Date.now() - latestCache.fetchedAt < ttl) return latestCache.value;
  }
  const fallback = (error: string): WechatautoLatestVersion => ({ version: WECHATAUTO_VERSION, source: "fallback", error });
  let value: WechatautoLatestVersion;
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), options.timeoutMs ?? 10_000);
    let res: Response;
    try {
      res = await fetch(`https://api.github.com/repos/${WECHATAUTO_RELEASES_REPO}/releases/latest`, {
        signal: ac.signal,
        headers: { Accept: "application/vnd.github+json", "User-Agent": "dsh-wechat-connecter" },
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      value = fallback(`GitHub API ${res.status}`);
    } else {
      const data = (await res.json()) as { tag_name?: string; prerelease?: boolean; draft?: boolean };
      const version = normalizeWechatautoTag(String(data.tag_name ?? ""));
      if (!version || data.prerelease || data.draft) {
        value = fallback("GitHub 返回的 release 标签无法识别");
      } else {
        value = { version, source: "github", tag: String(data.tag_name) };
      }
    }
  } catch (error) {
    value = fallback(String(error));
  }
  latestCache = { value, fetchedAt: Date.now() };
  return value;
}

export type UpgradeStatus =
  | "never"        // 从未升级过（当前就是基线/任意版本，无备份）
  | "upgraded"     // 已升级到目标版本，且有备份
  | "rolled_back"  // 已回退，备份仍在（可再次升级）
  | "in_progress"
  | "failed";

export interface WechatautoUpgradeState {
  status: UpgradeStatus;
  /** 升级前版本（备份来源）。 */
  fromVersion: string;
  /** 升级目标版本。 */
  toVersion: string;
  /** 当前实际安装版本（校验后写入）。 */
  installedVersion: string;
  /** 备份目录绝对路径（含 wechatauto 包与 dist-info）。 */
  backupPath: string | null;
  message: string;
  updatedAt: number;
}

function upgradeStatePath(dataDir: string): string {
  return join(dataDir, UPGRADE_STATE_FILE);
}

export function readUpgradeState(dataDir: string): WechatautoUpgradeState {
  const empty: WechatautoUpgradeState = {
    status: "never", fromVersion: "", toVersion: WECHATAUTO_VERSION,
    installedVersion: "", backupPath: null, message: "", updatedAt: 0,
  };
  try {
    const p = upgradeStatePath(dataDir);
    if (!existsSync(p)) return empty;
    const raw = JSON.parse(readFileSync(p, "utf8")) as Partial<WechatautoUpgradeState>;
    return { ...empty, ...raw };
  } catch {
    return empty;
  }
}

function writeUpgradeState(dataDir: string, state: WechatautoUpgradeState): void {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(upgradeStatePath(dataDir), JSON.stringify(state, null, 2), "utf8");
}

/** 定位已安装的 wechatauto 包目录与 dist-info 目录（用于物理备份/还原）。 */
async function probePackagePaths(python: string): Promise<{ packageDir: string; distInfoDir: string } | null> {
  const code = [
    "import importlib.metadata as md, os, site, sys",
    "d=md.distribution('wechatauto-replica')",
    "root=d.locate_file('')",
    "pkg=os.path.join(root,'wechatauto')",
    "infos=[p for p in site.getsitepackages()+[site.getusersitepackages()] if os.path.isdir(p)]",
    "di=''",
    "for sp in infos:",
    "    for n in os.listdir(sp):",
    "        if n.lower().startswith('wechatauto_replica-') and n.lower().endswith('.dist-info'):",
    "            di=os.path.join(sp,n); break",
    "    if di: break",
    "print('PKG='+pkg)",
    "print('DI='+di)",
  ].join("\n");
  const r = await runProcess(python, ["-c", code], { timeoutMs: 30_000 });
  if (r.code !== 0) return null;
  const get = (k: string) => (r.stdout.split(/[\r\n]+/).find((l) => l.startsWith(k + "=")) ?? "").slice(k.length + 1).trim();
  const packageDir = get("PKG");
  const distInfoDir = get("DI");
  if (!packageDir || !existsSync(packageDir)) return null;
  return { packageDir, distInfoDir: distInfoDir && existsSync(distInfoDir) ? distInfoDir : "" };
}

/** 物理备份当前 wechatauto 包：返回备份目录；失败返回 null。 */
async function backupPackage(python: string, dataDir: string, version: string): Promise<string | null> {
  const paths = await probePackagePaths(python);
  if (!paths) return null;
  const backup = join(dataDir, UPGRADE_BACKUP_DIR, version);
  try {
    if (existsSync(backup)) rmSync(backup, { recursive: true, force: true });
    mkdirSync(backup, { recursive: true });
    cpSync(paths.packageDir, join(backup, "wechatauto"), { recursive: true });
    if (paths.distInfoDir) cpSync(paths.distInfoDir, join(backup, basename(paths.distInfoDir)), { recursive: true });
    // 记录原始绝对路径，回退时精确还原到同一位置。
    writeFileSync(join(backup, "paths.json"), JSON.stringify(paths, null, 2), "utf8");
    return backup;
  } catch {
    return null;
  }
}

/** 从物理备份还原 wechatauto 包；成功 true。 */
function restorePackage(backupPath: string): boolean {
  try {
    const meta = JSON.parse(readFileSync(join(backupPath, "paths.json"), "utf8")) as { packageDir: string; distInfoDir: string };
    if (!meta.packageDir || !existsSync(join(backupPath, "wechatauto"))) return false;
    rmSync(meta.packageDir, { recursive: true, force: true });
    mkdirSync(dirname(meta.packageDir), { recursive: true });
    cpSync(join(backupPath, "wechatauto"), meta.packageDir, { recursive: true });
    if (meta.distInfoDir && existsSync(join(backupPath, basename(meta.distInfoDir)))) {
      rmSync(meta.distInfoDir, { recursive: true, force: true });
      cpSync(join(backupPath, basename(meta.distInfoDir)), meta.distInfoDir, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

export interface UpgradeResult {
  ok: boolean;
  message: string;
  fromVersion: string;
  toVersion: string;
  /** 是否触发了自动回退。 */
  autoRolledBack: boolean;
}

/**
 * 升级 wechatauto 到 GitHub 上的最新正式 release。
 * 流程：查最新 release → 校验当前状态 → 物理备份 → pip 升级 → 校验版本+可导入 → 落状态。
 * 任一步失败自动从备份还原，保证回到升级前可用状态。
 */
export async function upgradeWechatauto(
  config: WechatConnecterConfig,
  dataDir: string,
  onLog: (line: string) => void,
  onProgress?: (p: DepsProgress) => void,
): Promise<UpgradeResult> {
  const resolved = await resolvePython(config);
  if (!resolved) return { ok: false, message: "未找到可用的 Python 解释器。", fromVersion: "", toVersion: WECHATAUTO_VERSION, autoRolledBack: false };
  const { python } = resolved;

  // 目标版本：GitHub 上 wechatauto-replica 的最新正式 release；查不到时退回内置兜底版本。
  const latest = await fetchLatestWechatautoVersion({ force: true });
  const target = latest.version;
  onLog(
    `[deps] 升级目标：${target}（` +
    `${latest.source === "github" ? `GitHub 最新 release ${latest.tag ?? target}` : `内置兜底版本${latest.error ? `，原因：${latest.error}` : ""}`}）`,
  );

  const before = await checkDeps(config);
  if (!before.wechatautoInstalled) {
    return { ok: false, message: "wechatauto 未安装，请先在桥接页点「安装依赖」。", fromVersion: "", toVersion: target, autoRolledBack: false };
  }
  const fromVersion = before.wechatautoVersion;
  if (fromVersion === target && before.ok) {
    writeUpgradeState(dataDir, {
      status: "upgraded", fromVersion, toVersion: target,
      installedVersion: fromVersion, backupPath: readUpgradeState(dataDir).backupPath,
      message: "已是目标版本。", updatedAt: Date.now(),
    });
    return { ok: true, message: `已是 GitHub 最新 release ${target}，无需升级。`, fromVersion, toVersion: target, autoRolledBack: false };
  }
  if (before.ok && compareWechatautoVersions(fromVersion, target) > 0) {
    // 本地装的比 GitHub 最新 release 还新（比如手动装过更新版），不做自动降级。
    return {
      ok: true,
      message: `当前 ${fromVersion} 已高于 GitHub 最新 release ${target}，无需升级（不会自动降级）。`,
      fromVersion, toVersion: target, autoRolledBack: false,
    };
  }

  onLog(`[deps] 备份 wechatauto ${fromVersion} …`);
  const backupPath = await backupPackage(python, dataDir, fromVersion);
  if (!backupPath) {
    return { ok: false, message: "升级前备份失败，已中止升级（环境未改动）。", fromVersion, toVersion: target, autoRolledBack: false };
  }

  writeUpgradeState(dataDir, {
    status: "in_progress", fromVersion, toVersion: target,
    installedVersion: fromVersion, backupPath, message: `正在升级到 ${target}…`, updatedAt: Date.now(),
  });

  const result = await pipInstallVersion(python, target, onLog, onProgress);
  const after = await checkDeps(config);
  const upgraded = result.ok && after.ok && after.wechatautoVersion === target;

  if (upgraded) {
    const state: WechatautoUpgradeState = {
      status: "upgraded", fromVersion, toVersion: target,
      installedVersion: after.wechatautoVersion, backupPath,
      message: `已升级到 ${target}，可随时回退到 ${fromVersion}。`, updatedAt: Date.now(),
    };
    writeUpgradeState(dataDir, state);
    return { ok: true, message: state.message, fromVersion, toVersion: target, autoRolledBack: false };
  }

  // 升级失败或校验不通过 → 自动回退到物理备份。
  onLog("[deps] 升级未通过校验，自动回退…");
  const restored = restorePackage(backupPath);
  const verify = await checkDeps(config);
  const rolledBack = restored && verify.ok && verify.wechatautoVersion === fromVersion;
  writeUpgradeState(dataDir, {
    status: rolledBack ? "rolled_back" : "failed", fromVersion, toVersion: target,
    installedVersion: verify.wechatautoVersion || "未知", backupPath,
    message: rolledBack
      ? `升级到 ${target} 失败，已自动回退到 ${fromVersion}。原因：${result.message}`
      : `升级到 ${target} 失败且自动回退未成功，请手动回退或安装依赖。原因：${result.message}`,
    updatedAt: Date.now(),
  });
  return {
    ok: false,
    message: rolledBack ? `升级失败，已自动回退到 ${fromVersion}。${result.message}` : `升级失败且回退未完成：${result.message}`,
    fromVersion, toVersion: target, autoRolledBack: rolledBack,
  };
}

/** 回退到升级前版本：优先物理还原备份，失败则用 pip 装回基线版本。 */
export async function rollbackWechatauto(
  config: WechatConnecterConfig,
  dataDir: string,
  onLog: (line: string) => void,
  onProgress?: (p: DepsProgress) => void,
): Promise<UpgradeResult> {
  const resolved = await resolvePython(config);
  if (!resolved) return { ok: false, message: "未找到可用的 Python 解释器。", fromVersion: "", toVersion: WECHATAUTO_VERSION, autoRolledBack: false };
  const { python } = resolved;

  const state = readUpgradeState(dataDir);
  const target = state.fromVersion || WECHATAUTO_BASELINE_VERSION;
  const before = await checkDeps(config);

  let restored = false;
  if (state.backupPath && existsSync(state.backupPath)) {
    onLog(`[deps] 从物理备份回退到 ${target} …`);
    restored = restorePackage(state.backupPath);
  }
  if (!restored) {
    onLog(`[deps] 物理备份不可用，改用 pip 安装基线版本 ${target} …`);
    const r = await pipInstallVersion(python, target, onLog, onProgress);
    restored = r.ok;
  }

  const after = await checkDeps(config);
  const ok = restored && after.ok && after.wechatautoVersion === target;
  // 保留 fromVersion 为「升级前版本」——回退后仍可再次升级再回退，备份来源不丢。
  writeUpgradeState(dataDir, {
    status: ok ? "rolled_back" : "failed", fromVersion: target, toVersion: WECHATAUTO_VERSION,
    installedVersion: after.wechatautoVersion || "未知", backupPath: state.backupPath,
    message: ok ? `已回退到 ${target}。` : `回退失败：当前版本 ${after.wechatautoVersion || "未知"}，目标 ${target}。`,
    updatedAt: Date.now(),
  });
  return {
    ok, message: ok ? `已回退到 ${target}。` : `回退失败，请点「安装依赖」重装 ${WECHATAUTO_BASELINE_VERSION}。`,
    fromVersion: before.wechatautoVersion, toVersion: target, autoRolledBack: false,
  };
}

/** 安装指定版本的 wechatauto-replica（升级/回退共用的 pip 调用）。 */
function pipInstallVersion(
  python: string,
  version: string,
  onLog: (line: string) => void,
  onProgress?: (p: DepsProgress) => void,
): Promise<{ ok: boolean; message: string }> {
  const packages = [`wechatauto-replica==${version}`];
  let progress: DepsProgress = { percent: -1, phase: "准备中", line: "", done: false };
  onProgress?.({ ...progress });
  return new Promise((resolve) => {
    const child = spawn(python, ["-m", "pip", "install", "--upgrade", "--progress-bar=on", ...packages], {
      windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    });
    const handle = (d: Buffer) => {
      const text = d.toString();
      onLog(text.trimEnd());
      progress = parsePipProgress(text, progress);
      onProgress?.({ ...progress });
    };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);
    child.on("error", (error) => {
      onProgress?.({ ...progress, phase: "失败", line: String(error), done: true });
      resolve({ ok: false, message: String(error) });
    });
    child.on("close", (code) => {
      const ok = code === 0;
      onProgress?.({ ...progress, percent: ok ? 100 : progress.percent, phase: ok ? "完成" : "失败", done: true });
      resolve({ ok, message: ok ? "" : `pip 退出码 ${code}` });
    });
  });
}

/** Parse one pip output chunk into a progress snapshot. */
function parsePipProgress(chunk: string, prev: DepsProgress): DepsProgress {
  const next: DepsProgress = { ...prev };
  // pip 进度条用 \r 刷新，日志用 \n；两种都当作行分隔。
  const lines = chunk.split(/[\r\n]+/).map((s) => s.trim()).filter(Boolean);
  for (const raw of lines) {
    next.line = raw.slice(0, 240);
    if (/^Collecting /i.test(raw)) {
      next.phase = "收集依赖";
      if (next.percent < 0) next.percent = 5;
    } else if (/^Downloading /i.test(raw)) {
      next.phase = "下载依赖";
      if (next.percent < 10) next.percent = 10;
    } else if (/^Installing collected packages/i.test(raw)) {
      next.phase = "安装依赖";
      next.percent = 88;
    } else if (/^Successfully installed/i.test(raw)) {
      next.phase = "完成";
      next.percent = 100;
    } else if (/^ERROR:/i.test(raw)) {
      next.phase = "失败";
    }
    // pip 进度条："1.2/1.2 MB 3.4 MB/s" —— 取 x/y 算百分比。
    const m = raw.match(/([\d.]+)\s*\/\s*([\d.]+)\s*(?:MB|kB|B\b)/i);
    if (m) {
      const total = Number(m[2]);
      const done = Number(m[1]);
      if (total > 0) next.percent = Math.min(85, Math.round((done / total) * 80) + 10);
    }
  }
  return next;
}

/** 修复 pywin32：强制重装与当前 Python 匹配的版本（DLL 装载失败的兜底）。 */
export async function repairPywin32(
  config: WechatConnecterConfig,
  onLog: (line: string) => void,
): Promise<{ ok: boolean; message: string }> {
  const resolved = await resolvePython(config);
  if (!resolved) return { ok: false, message: "未找到可用的 Python 解释器。" };
  const { python } = resolved;
  onLog(`[deps] 强制重装 pywin32（${python}）…`);
  // --force-reinstall --no-cache-dir：绕开缓存里可能不匹配版本的 wheel。
  const r = await runProcess(
    python,
    ["-m", "pip", "install", "--force-reinstall", "--no-cache-dir", "pywin32"],
    { timeoutMs: 300_000 },
  );
  onLog(`[deps] pip 重装 pywin32 退出码 ${r.code}`);
  if (r.code !== 0) {
    return { ok: false, message: `重装 pywin32 失败：${(r.stderr || r.stdout).split(/[\r\n]+/).filter(Boolean).slice(-1)[0]?.slice(0, 200) ?? "未知错误"}` };
  }
  // 验证 import 是否恢复。
  const diag = await diagnosePywin32(python);
  const verify = await runProcess(python, ["-c", "import wechatauto"], { timeoutMs: 30_000 });
  return verify.code === 0
    ? { ok: true, message: `pywin32 修复成功（Python ${diag.pythonVersion}），请重启 DSH。` }
    : { ok: false, message: `重装后仍导入失败，诊断：${diag.system32Dlls}` };
}

/** Install bridge dependencies (best-effort streaming to callbacks). */
export async function installDeps(
  config: WechatConnecterConfig,
  onLog: (line: string) => void,
  onProgress?: (p: DepsProgress) => void,
): Promise<{ ok: boolean; python: string; message: string }> {
  const resolved = await resolvePython(config);
  if (!resolved) {
    return { ok: false, python: "", message: "未找到可用的 Python 解释器。" };
  }
  const { python } = resolved;
  onLog(`[deps] 使用解释器: ${python}`);

  // 安装目标 = GitHub 上 wechatauto-replica 的最新正式 release；查不到退回内置兜底版本。
  const latest = await fetchLatestWechatautoVersion({ force: true });
  const target = latest.version;
  onLog(
    `[deps] 安装 wechatauto-replica==${target}（` +
    `${latest.source === "github" ? `GitHub 最新 release ${latest.tag ?? target}` : `内置兜底版本${latest.error ? `，原因：${latest.error}` : ""}`}）…`,
  );

  // 云端 ASR 只用 Python 标准库（urllib）发请求，无需额外语音依赖。
  const packages = [`wechatauto-replica==${target}`];
  let progress: DepsProgress = { percent: -1, phase: "准备中", line: "", done: false };
  onProgress?.({ ...progress });

  return new Promise((resolve) => {
    const child = spawn(
      python,
      ["-m", "pip", "install", "--upgrade", "--progress-bar=on", ...packages],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    const handle = (d: Buffer) => {
      const text = d.toString();
      onLog(text.trimEnd());
      progress = parsePipProgress(text, progress);
      onProgress?.({ ...progress });
    };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);
    child.on("error", (error) => {
      onLog(`[deps] 安装失败: ${error}`);
      onProgress?.({ ...progress, phase: "失败", line: String(error), done: true });
      resolve({ ok: false, python, message: String(error) });
    });
    child.on("close", (code) => {
      const ok = code === 0;
      onLog(`[deps] pip install ${ok ? "完成" : `失败（退出码 ${code}）`}`);
      // 注：pywin32 新版靠 .pth bootstrap 注册 DLL，旧版才需 postinstall；
      // 桥接 main.py 与 checkDeps 都已内置显式 add_dll_directory 兜底，
      // 这里不再跑 postinstall（新版没有该模块，跑了只会产生无意义报错）。
      onProgress?.({ ...progress, percent: ok ? 100 : progress.percent, phase: ok ? "完成" : "失败", done: true });
      resolve({
        ok,
        python,
        message: ok ? `依赖安装完成（wechatauto ${target}）。` : `pip install 退出码 ${code}。`,
      });
    });
  });
}
