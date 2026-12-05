// Python interpreter detection and bridge dependency management.

import { spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import type { WechatConnecterConfig } from "./config";

export const WECHATAUTO_VERSION = "1.3.0.2";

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
  onLog(`[deps] 安装 wechatauto-replica==${WECHATAUTO_VERSION} …`);

  // 云端 ASR 只用 Python 标准库（urllib）发请求，无需额外语音依赖。
  const packages = [`wechatauto-replica==${WECHATAUTO_VERSION}`];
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
        message: ok ? "依赖安装完成。" : `pip install 退出码 ${code}。`,
      });
    });
  });
}
