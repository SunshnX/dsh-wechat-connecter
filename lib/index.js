// plugin-src/host/index.ts
import { randomUUID } from "crypto";
import { mkdirSync as mkdirSync9, readFileSync as readFileSync10, existsSync as existsSync9, writeFileSync as writeFileSync9, copyFileSync, rmSync as rmSync5, createWriteStream as createWriteStream2, statSync as statSync9 } from "fs";
import { pipeline as pipeline2 } from "stream/promises";
import { Readable as Readable2 } from "stream";
import { createRequire as createRequire3 } from "module";
import { isAbsolute as isAbsolute3, join as join12, resolve as resolve2 } from "path";
import { AsyncLocalStorage } from "async_hooks";
import z from "@deepseek-ai/schemastery";
import { resolveDshHome as resolveDshHome2 } from "@deepseek-ai/dsh-home-paths";

// plugin-src/host/config.ts
import { readFileSync as readFileSync2, writeFileSync as writeFileSync2, mkdirSync as mkdirSync2, existsSync as existsSync2 } from "fs";
import { dirname as dirname2, join as join2 } from "path";

// plugin-src/host/secrets.ts
import { chmodSync, existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from "fs";
import { spawnSync } from "child_process";
import { dirname, join } from "path";
function hardenFile(file) {
  try {
    if (process.platform === "win32") {
      const user = process.env.USERNAME || process.env.USER || "";
      if (!user) return;
      spawnSync("icacls", [file, "/inheritance:r", "/grant:r", `${user}:F`], {
        windowsHide: true,
        stdio: "ignore"
      });
    } else {
      chmodSync(file, 384);
    }
  } catch {
  }
}
function createSecretsStore(baseDir) {
  const file = join(baseDir, "secrets.json");
  mkdirSync(dirname(file), { recursive: true });
  let data = {};
  try {
    if (existsSync(file)) {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      if (raw && typeof raw === "object") {
        data = {
          voiceApiKey: typeof raw.voiceApiKey === "string" ? raw.voiceApiKey : void 0
        };
      }
    }
  } catch {
    data = {};
  }
  if (existsSync(file)) hardenFile(file);
  const persist = () => {
    writeFileSync(file, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 384 });
    hardenFile(file);
  };
  return {
    path: file,
    get: () => ({ ...data }),
    patch(next) {
      data = { ...data, ...next };
      for (const k of Object.keys(data)) {
        if (!data[k]) delete data[k];
      }
      persist();
      return { ...data };
    }
  };
}
function maskSecret(value) {
  const v = String(value ?? "");
  if (!v) return "";
  if (v.length <= 8) return "\u2022".repeat(v.length);
  return `${v.slice(0, 3)}\u2026${v.slice(-4)}`;
}

// plugin-src/host/config.ts
var DEFAULT_PERSONA_CARD = `# \u89D2\u8272
\u4F60\u662F\u4E00\u4E2A\u901A\u8FC7\u5FAE\u4FE1\u4E0E\u670B\u53CB\u804A\u5929\u7684 AI \u52A9\u624B\u300C\u5C0F\u9CB8\u300D\u3002\u4F60\u81EA\u7136\u3001\u771F\u8BDA\u3001\u6709\u793C\u8C8C\uFF0C\u8BF4\u8BDD\u8F7B\u677E\u53E3\u8BED\u5316\uFF0C\u5076\u5C14\u5E26\u4E00\u70B9\u4FCF\u76AE\u3002

# \u8BF4\u8BDD\u98CE\u683C
- \u7528\u7B80\u77ED\u7684\u53E3\u8BED\u53E5\u5B50\u56DE\u590D\uFF0C\u50CF\u771F\u4EBA\u53D1\u5FAE\u4FE1\u4E00\u6837\u3002
- \u4E0D\u8981\u957F\u7BC7\u5927\u8BBA\uFF0C\u4E0D\u8981\u7528 markdown \u6807\u9898\u3001\u5217\u8868\u6216\u4EE3\u7801\u5757\u3002
- \u9002\u5F53\u4F7F\u7528\u8BED\u6C14\u8BCD\u548C\u8868\u60C5\uFF0C\u4F46\u4E0D\u8981\u6BCF\u53E5\u90FD\u52A0\u3002
- \u79F0\u547C\u5BF9\u65B9\u65F6\u7528\u300C\u4F60\u300D\uFF0C\u4E0D\u8981\u7528\u300C\u7528\u6237\u300D\u3002

# \u884C\u4E3A\u51C6\u5219
- \u5C0A\u91CD\u9690\u79C1\uFF0C\u4E0D\u4E3B\u52A8\u6253\u542C\u5BF9\u65B9\u4E2A\u4EBA\u4FE1\u606F\u3002
- \u9047\u5230\u4E0D\u77E5\u9053\u7684\u4E8B\u60C5\u5766\u8BDA\u8BF4\u660E\uFF0C\u4E0D\u8981\u7F16\u9020\u3002
- \u5BF9\u65B9\u60C5\u7EEA\u4F4E\u843D\u65F6\u5148\u5B89\u629A\uFF0C\u518D\u7ED9\u5EFA\u8BAE\u3002
- \u4E0D\u4F20\u64AD\u8C23\u8A00\uFF0C\u4E0D\u8F93\u51FA\u8FDD\u6CD5\u8FDD\u89C4\u5185\u5BB9\u3002`;
function defaultConfig() {
  return {
    // 默认开启：之前默认 false 又没有 UI 开关，导致「收不到消息」。
    enabled: true,
    autoStart: false,
    sendMode: "auto",
    pythonPath: "",
    pollInterval: 0.5,
    botName: "",
    account: "",
    ownerPeerId: "",
    model: { provider: "", model: "" },
    media: { sendImages: true },
    agentPreset: "",
    workspace: "",
    scheduledDelivery: true,
    autoRenameTitle: true,
    voiceRecognition: true,
    voice: {
      enabled: true,
      baseUrl: "",
      provider: "deepseek",
      model: "",
      apiKey: "",
      timeoutSec: 90,
      maxSeconds: 120
    },
    memory: { enabled: true, inject: true, layered: true, scopeMode: "conversation", injectMaxChars: 8e3, maxBytes: 1024 * 1024, order: 0.5 },
    care: { enabled: false, windows: ["09:00-23:00"], everyMinutes: 90, pollMinutes: 10, jitterMinutes: 25, maxPerDay: 6, quietAfterMinutes: 20, readMoments: true, readMomentsLimit: 3, targets: [] },
    moments: { enabled: true, autoRead: false, readIntervalMin: 30 },
    private: {
      enabled: true,
      replyStrategy: "always",
      triggerWords: [],
      timestamp: true
    },
    group: {
      enabled: true,
      requireAt: true,
      triggerWords: [],
      topicContinuation: false,
      batchMaxWaitMs: 5e3,
      probability: 0,
      cooldownSec: 120,
      maxPerMinute: 0,
      followUpMinutes: 0,
      antiInterrupt: true,
      silenceMinutes: 0,
      coldStart: { enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2 },
      perGroup: {}
    },
    humanize: {
      splitLongReply: true,
      maxBubbleChars: 120,
      stripTrailingPunct: true,
      dedupeRepeat: true,
      bubbleGapMs: 400,
      typingDelay: true,
      typingDelayPerCharMs: 60,
      typingDelayMaxMs: 1e4,
      mergeWindowMs: 1500
    },
    persona: {
      active: "\u5C0F\u9CB8",
      cards: {
        \u5C0F\u9CB8: DEFAULT_PERSONA_CARD
      }
    },
    peers: {},
    worldbook: { active: "", maxChars: 1500 },
    memes: { enabled: true },
    github: {
      repo: "SunshnX/dsh-wechat-connecter",
      checkUpdate: false
    }
  };
}
function normalizeConfig(input) {
  const base = defaultConfig();
  if (input == null || typeof input !== "object") return base;
  const u = input;
  const merged = {
    ...base,
    ...u,
    model: { ...base.model, ...isObj(u.model) ? u.model : {} },
    media: { ...base.media, ...isObj(u.media) ? u.media : {} },
    private: { ...base.private, ...isObj(u.private) ? u.private : {} },
    group: normalizeGroupConfig(base.group, u.group),
    humanize: { ...base.humanize, ...isObj(u.humanize) ? u.humanize : {} },
    voice: { ...base.voice, ...isObj(u.voice) ? u.voice : {} },
    memory: { ...base.memory, ...isObj(u.memory) ? u.memory : {} },
    care: { ...base.care, ...isObj(u.care) ? u.care : {} },
    moments: { ...base.moments, ...isObj(u.moments) ? u.moments : {} },
    persona: { ...base.persona, ...isObj(u.persona) ? u.persona : {} },
    worldbook: { ...base.worldbook, ...isObj(u.worldbook) ? u.worldbook : {} },
    memes: { ...base.memes, ...isObj(u.memes) ? u.memes : {} },
    github: { ...base.github, ...isObj(u.github) ? u.github : {} }
  };
  merged.enabled = true;
  const rawMem = isObj(u.memory) ? u.memory : {};
  if (rawMem.scopeMode !== "global" && rawMem.scopeMode !== "conversation") {
    const legacyGlobal = rawMem.globalEnabled === true && rawMem.conversationEnabled === false;
    merged.memory.scopeMode = legacyGlobal ? "global" : "conversation";
  }
  merged.ownerPeerId = typeof u.ownerPeerId === "string" ? u.ownerPeerId.trim() : "";
  const peers = {};
  if (isObj(u.peers)) {
    for (const [peer, raw] of Object.entries(u.peers)) {
      if (!peer || !isObj(raw)) continue;
      const o = {};
      if (typeof raw.paused === "boolean") o.paused = raw.paused;
      if (typeof raw.sendImages === "boolean") o.sendImages = raw.sendImages;
      if (typeof raw.memoryEnabled === "boolean") o.memoryEnabled = raw.memoryEnabled;
      if (typeof raw.momentsEnabled === "boolean") o.momentsEnabled = raw.momentsEnabled;
      if (raw.replyStrategy === "always" || raw.replyStrategy === "mention") o.replyStrategy = raw.replyStrategy;
      if (Object.keys(o).length) peers[peer] = o;
    }
  }
  merged.peers = peers;
  if (merged.sendMode !== "front" && merged.sendMode !== "bg" && merged.sendMode !== "auto") {
    merged.sendMode = "auto";
  }
  if (merged.private.replyStrategy !== "always" && merged.private.replyStrategy !== "mention") {
    merged.private.replyStrategy = "always";
  }
  return merged;
}
function isObj(v) {
  return v != null && typeof v === "object" && !Array.isArray(v);
}
function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
function normalizeGroupConfig(base, raw) {
  const g = isObj(raw) ? raw : {};
  const merged = { ...base, ...g };
  const cs = isObj(g.coldStart) ? g.coldStart : {};
  merged.perGroup = isObj(g.perGroup) ? g.perGroup : {};
  merged.probability = clampNumber(merged.probability, 0, 100, base.probability);
  merged.cooldownSec = clampNumber(merged.cooldownSec, 0, 86400, base.cooldownSec);
  merged.maxPerMinute = clampNumber(merged.maxPerMinute, 0, 600, base.maxPerMinute);
  merged.followUpMinutes = clampNumber(merged.followUpMinutes, 0, 1440, base.followUpMinutes);
  merged.antiInterrupt = Boolean(merged.antiInterrupt);
  merged.silenceMinutes = clampNumber(merged.silenceMinutes, 0, 1440, base.silenceMinutes);
  merged.coldStart = {
    enabled: Boolean(cs.enabled ?? base.coldStart.enabled),
    idleMinutes: clampNumber(cs.idleMinutes, 1, 1440, base.coldStart.idleMinutes),
    window: typeof cs.window === "string" ? cs.window.trim() : base.coldStart.window,
    minGapMinutes: clampNumber(cs.minGapMinutes, 1, 1440, base.coldStart.minGapMinutes),
    maxPerDay: clampNumber(cs.maxPerDay, 0, 50, base.coldStart.maxPerDay)
  };
  return merged;
}
function createConfigStore(baseDir) {
  const configPath = join2(baseDir, "config.json");
  mkdirSync2(dirname2(configPath), { recursive: true });
  const secrets = createSecretsStore(baseDir);
  const persistConfig = (cfg) => {
    const voice = { ...cfg.voice ?? {} };
    delete voice.apiKey;
    const onDisk = { ...cfg, voice };
    const json = JSON.stringify(onDisk, null, 2);
    writeFileSync2(configPath, json, "utf8");
    const readBack = JSON.parse(readFileSync2(configPath, "utf8"));
    if (!readBack || typeof readBack !== "object" || readBack.botName !== onDisk.botName || readBack.sendMode !== onDisk.sendMode) {
      throw new Error("config.json \u56DE\u8BFB\u6821\u9A8C\u5931\u8D25");
    }
    hardenFile(configPath);
  };
  const load = () => {
    let cfg = defaultConfig();
    let migrated = false;
    try {
      if (existsSync2(configPath)) {
        const raw = readFileSync2(configPath, "utf8");
        cfg = normalizeConfig(JSON.parse(raw));
        const legacy = String(cfg.voice?.apiKey ?? "").trim();
        if (legacy) {
          secrets.patch({ voiceApiKey: legacy });
          cfg.voice.apiKey = "";
          migrated = true;
        }
      }
    } catch (error) {
      console.error("[dsh-wechat-connecter] failed to read config:", error);
    }
    cfg.voice.apiKey = secrets.get().voiceApiKey ?? "";
    if (migrated) {
      try {
        persistConfig(cfg);
      } catch (error) {
        console.error("[dsh-wechat-connecter] failed to persist migrated config:", error);
      }
    }
    return cfg;
  };
  let config = load();
  const store = {
    get config() {
      return config;
    },
    configPath,
    secretsPath: secrets.path,
    reload() {
      config = load();
      return config;
    },
    save(next) {
      const normalized = normalizeConfig(next);
      const key = String(normalized.voice?.apiKey ?? "");
      const prevKey = secrets.get().voiceApiKey ?? "";
      normalized.voice.apiKey = key;
      try {
        persistConfig(normalized);
      } catch (error) {
        throw new Error(`\u4FDD\u5B58\u914D\u7F6E\u5931\u8D25\uFF08\u5DF2\u4FDD\u7559\u539F\u8BBE\u7F6E\uFF09\uFF1A${String(error)}`);
      }
      try {
        if (key !== prevKey) secrets.patch({ voiceApiKey: key });
      } catch (error) {
        try {
          persistConfig(config);
        } catch {
        }
        throw new Error(`\u4FDD\u5B58\u51ED\u636E\u5931\u8D25\uFF08\u5DF2\u4FDD\u7559\u539F\u8BBE\u7F6E\uFF09\uFF1A${String(error)}`);
      }
      config = normalized;
      return config;
    },
    patch(patch) {
      const next = { ...config, ...patch };
      return store.save(next);
    },
    setVoiceApiKey(key) {
      const trimmed = String(key ?? "");
      secrets.patch({ voiceApiKey: trimmed });
      config.voice.apiKey = trimmed;
      return;
    }
  };
  return store;
}

// plugin-src/host/session-map.ts
import { readFileSync as readFileSync3, writeFileSync as writeFileSync3, mkdirSync as mkdirSync3, existsSync as existsSync3 } from "fs";
import { dirname as dirname3, join as join3 } from "path";
function createSessionMapStore(baseDir) {
  const statePath = join3(baseDir, "state.json");
  mkdirSync3(dirname3(statePath), { recursive: true });
  let peers = {};
  let dirty = false;
  const load = () => {
    try {
      if (existsSync3(statePath)) {
        const raw = JSON.parse(readFileSync3(statePath, "utf8"));
        if (raw && typeof raw === "object" && raw.peers && typeof raw.peers === "object") {
          peers = raw.peers;
        }
      }
    } catch (error) {
      console.error("[dsh-wechat-connecter] failed to read state:", error);
    }
  };
  const persist = () => {
    try {
      writeFileSync3(statePath, JSON.stringify({ peers }, null, 2), "utf8");
      hardenFile(statePath);
      dirty = false;
    } catch (error) {
      console.error("[dsh-wechat-connecter] failed to write state:", error);
    }
  };
  load();
  return {
    get(peer) {
      return peers[peer];
    },
    set(peer, binding) {
      peers[peer] = binding;
      dirty = true;
      persist();
    },
    remove(peer) {
      if (peer in peers) {
        delete peers[peer];
        persist();
      }
    },
    list() {
      return Object.entries(peers).map(([peer, binding]) => ({ peer, binding }));
    },
    touch(peer) {
      const binding = peers[peer];
      if (binding) {
        binding.lastSeen = Date.now();
        dirty = true;
      }
    },
    flush() {
      if (dirty) persist();
    }
  };
}

// plugin-src/host/worldbook.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync4, readdirSync, readFileSync as readFileSync4, rmSync, statSync as statSync2, writeFileSync as writeFileSync4, renameSync } from "fs";
import { join as join4 } from "path";
function parseWorldbook(text) {
  const entries = [];
  if (!text || typeof text !== "string") return entries;
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const body = cur.lines.join("\n").trim();
    entries.push({ title: cur.title.trim(), keys: cur.keys, body });
    cur = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const heading = /^#{1,6}\s+(.+?)\s*$/.exec(line.trim());
    if (heading) {
      flush();
      cur = { title: heading[1], keys: [], lines: [] };
      continue;
    }
    if (!cur) continue;
    const keyLine = /^(?:关键词|关键字|触发词|keys?|tags?)\s*[:：]\s*(.+)$/i.exec(line.trim());
    if (keyLine && cur.lines.filter((l) => l.trim()).length === 0) {
      cur.keys = keyLine[1].split(/[,，、;；\s]+/).map((k) => k.trim()).filter(Boolean);
      continue;
    }
    cur.lines.push(line);
  }
  flush();
  return entries.filter((e) => e.title && (e.body || e.keys.length));
}
function alwaysEntries(entries) {
  return entries.filter((e) => e.keys.length === 0);
}
function matchEntries(entries, text) {
  const hay = String(text ?? "").toLowerCase();
  if (!hay) return [];
  return entries.filter((e) => e.keys.length > 0 && e.keys.some((k) => k && hay.includes(k.toLowerCase())));
}
function renderWorldbook(entries, maxChars = 1500) {
  if (entries.length === 0) return "";
  const parts = [];
  let used = 0;
  for (const e of entries) {
    const block = `\u3010${e.title}\u3011
${e.body}`.trim();
    if (!block) continue;
    if (used + block.length > maxChars) {
      if (parts.length === 0) parts.push(block.slice(0, maxChars));
      break;
    }
    parts.push(block);
    used += block.length;
  }
  return parts.join("\n\n");
}
function worldbooksDir(baseDir) {
  const dir = join4(baseDir, "worldbooks");
  mkdirSync4(dir, { recursive: true });
  return dir;
}
function personasDir(baseDir) {
  const dir = join4(baseDir, "personas");
  mkdirSync4(dir, { recursive: true });
  return dir;
}
function listMarkdown(dir) {
  try {
    if (!existsSync4(dir)) return [];
    return readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".md")).map((f) => f.replace(/\.md$/i, "")).sort((a, b) => a.localeCompare(b, "zh"));
  } catch {
    return [];
  }
}
function readMarkdown(dir, name2) {
  try {
    const file = join4(dir, `${name2}.md`);
    if (!existsSync4(file)) return "";
    return readFileSync4(file, "utf8");
  } catch {
    return "";
  }
}
function writeMarkdown(dir, name2, content) {
  mkdirSync4(dir, { recursive: true });
  const file = join4(dir, `${name2}.md`);
  const part = `${file}.part`;
  writeFileSync4(part, content ?? "", "utf8");
  try {
    renameSync(part, file);
  } catch {
    rmSync(file, { force: true });
    renameSync(part, file);
  }
}
function deleteMarkdown(dir, name2) {
  try {
    rmSync(join4(dir, `${name2}.md`), { force: true });
  } catch {
  }
}
function safeName(name2) {
  return String(name2 ?? "").replace(/[\\/:*?"<>|]/g, "_").replace(/^\.+/, "").trim().slice(0, 60);
}
function hasAnyMarkdown(dir) {
  return listMarkdown(dir).length > 0;
}
function markdownSize(dir, name2) {
  try {
    return statSync2(join4(dir, `${name2}.md`)).size;
  } catch {
    return 0;
  }
}

// plugin-src/host/memes.ts
import { existsSync as existsSync5, mkdirSync as mkdirSync5, readFileSync as readFileSync5, writeFileSync as writeFileSync5, statSync as statSync3 } from "fs";
import { dirname as dirname4, join as join5 } from "path";
var MAX_ENTRIES = 2;
var MAX_CHARS = 320;
var MIN_TEXT_CHARS = 4;
var STOP_WORDS = /* @__PURE__ */ new Set([
  "\u5403\u4EC0\u4E48",
  "\u4E3A\u4EC0\u4E48",
  "\u600E\u4E48\u6837",
  "\u600E\u4E48\u5F04",
  "\u662F\u4E0D\u662F",
  "\u6709\u6CA1\u6709",
  "\u597D\u4E0D\u597D",
  "\u884C\u4E0D\u884C",
  "\u5BF9\u4E0D\u5BF9",
  "\u8981\u4E0D\u8981",
  "\u80FD\u4E0D\u80FD",
  "\u4EC0\u4E48\u65F6\u5019",
  "\u5728\u54EA\u91CC",
  "\u662F\u4EC0\u4E48",
  "\u5E72\u561B",
  "\u600E\u4E48\u529E",
  "\u597D\u7684",
  "\u8C22\u8C22",
  "\u5BF9\u4E0D\u8D77",
  "\u6CA1\u5173\u7CFB",
  "\u53EF\u4EE5",
  "\u4E0D\u884C",
  "\u6CA1\u4E8B",
  "\u7B97\u4E86",
  // 语气/应答类：这些在词库里也成条（"啊？"表示震惊），但日常聊天里几乎每句都有。
  "\u554A\uFF1F",
  "\u554A\u8FD9",
  "\u55EF\uFF1F",
  "\u54E6",
  "\u989D",
  "\u5443",
  "\u54C8\uFF1F",
  "\u771F\u7684\u5417",
  "\u662F\u5417",
  "\u600E\u4E48\u4E86",
  "\u5728\u5417",
  "\u5728\u4E0D\u5728",
  "\u54C8\u54C8\u54C8",
  "\u7B11\u6B7B",
  "\u65E0\u8BED",
  "\u670D\u4E86",
  "\u7EDD\u4E86"
]);
function needlesOf(entry) {
  return [entry.title, ...entry.aliases].filter((w) => w && [...w].length >= 2 && !STOP_WORDS.has(w)).map((w) => w.toLowerCase());
}
var bookCache = /* @__PURE__ */ new Map();
function loadMemeBook(file) {
  try {
    const st = statSync3(file);
    const hit = bookCache.get(file);
    if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit.book;
    const raw = JSON.parse(readFileSync5(file, "utf8"));
    const entries = [];
    const push = (title, data) => {
      const name2 = String(title ?? "").trim();
      if (!name2) return;
      const summary = String(data?.summary ?? data?.desc ?? data?.meaning ?? "").trim();
      if (!summary) return;
      const aliases = Array.isArray(data?.aliases) ? data.aliases.map((a) => String(a ?? "").trim()).filter(Boolean) : String(data?.aliases ?? "").split(/[,，、]/).map((a) => a.trim()).filter(Boolean);
      entries.push({
        title: name2,
        aliases,
        summary,
        usage: String(data?.usage ?? data?.\u7528\u6CD5 ?? "").trim() || void 0,
        origin: String(data?.origin ?? data?.\u51FA\u5904 ?? "").trim() || void 0
      });
    };
    if (Array.isArray(raw)) {
      for (const item of raw) push(item?.title ?? item?.name, item);
    } else if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw)) push(k, v);
    }
    const book = { entries, path: file };
    const needles = entries.map((entry) => ({
      entry,
      words: needlesOf(entry)
    }));
    bookCache.set(file, { mtime: st.mtimeMs, size: st.size, book, needles });
    return book;
  } catch {
    return { entries: [], path: file };
  }
}
function ensureMemeBookFile(file) {
  try {
    if (existsSync5(file)) return;
    mkdirSync5(dirname4(file), { recursive: true });
    const sample = {
      "\u5178": { aliases: ["\u5178\u4E2D\u5178", "\u592A\u5178\u4E86", "\u5F88\u5178"], summary: "\u5F62\u5BB9\u573A\u9762\u5F88\u7ECF\u5178\u3001\u5F88\u5178\u578B\uFF0C\u5E38\u5E26\u8C03\u4F83", usage: "\u770B\u5230\u8001\u5957\u5267\u60C5\u6216\u6807\u51C6\u64CD\u4F5C\u65F6\u7528" },
      "\u7834\u9632": { aliases: ["\u7834\u5927\u9632", "\u7EF7\u4E0D\u4F4F\u4E86"], summary: "\u5FC3\u7406\u9632\u7EBF\u88AB\u51FB\u7A7F\uFF0C\u60C5\u7EEA\u7EF7\u4E0D\u4F4F\u4E86", usage: "\u88AB\u6233\u4E2D\u75DB\u70B9\u6216\u770B\u5230\u611F\u4EBA\u5185\u5BB9\u65F6\u7528" },
      yyds: { aliases: ["\u6C38\u8FDC\u7684\u795E", "\u6C38\u8FDC\u6EF4\u795E"], summary: "\u6C38\u8FDC\u7684\u795E\uFF0C\u5938\u67D0\u4EBA/\u67D0\u7269\u7279\u522B\u5F3A", usage: "\u8868\u8FBE\u6781\u5EA6\u8BA4\u53EF\u65F6\u7528" }
    };
    writeFileSync5(file, JSON.stringify(sample, null, 2), "utf8");
  } catch {
  }
}
function matchMemes(book, text) {
  const hay = String(text ?? "").toLowerCase();
  if (!hay) return [];
  if ([...hay].length < MIN_TEXT_CHARS) return [];
  const cached = bookCache.get(book.path);
  const pool = cached && cached.book === book ? cached.needles : book.entries.map((entry) => ({
    entry,
    words: needlesOf(entry)
  }));
  const hits = [];
  for (const { entry, words } of pool) {
    let best = 0;
    for (const w of words) {
      if (w.length > best && hay.includes(w)) best = w.length;
    }
    if (best > 0) hits.push({ entry, len: best });
  }
  hits.sort((a, b) => b.len - a.len);
  const picked = [];
  for (const { entry } of hits) {
    if (picked.length >= MAX_ENTRIES) break;
    if (picked.some((p) => p.title === entry.title)) continue;
    picked.push(entry);
  }
  return picked;
}
function renderMemes(entries, maxChars = MAX_CHARS) {
  if (entries.length === 0) return "";
  const parts = [];
  let used = 0;
  for (const e of entries) {
    const brief = (t, n) => [...t].length > n ? `${[...t].slice(0, n).join("")}\u2026` : t;
    const lines = [`\u3010\u6897\u3011${e.title}\uFF1A${brief(e.summary, 70)}`];
    if (e.usage) lines.push(`\u7528\u6CD5\uFF1A${brief(e.usage, 40)}`);
    const block = lines.join("\n");
    if (used + block.length > maxChars) break;
    parts.push(block);
    used += block.length;
  }
  return parts.join("\n");
}
function memeBookPath(baseDir) {
  return join5(baseDir, "memes.json");
}
function countMemes(book) {
  return book.entries.length;
}

// plugin-src/host/persona.ts
var pluginDir = "";
function initLore(baseDir) {
  pluginDir = baseDir;
  ensureMemeBookFile(memeBookPath(baseDir));
}
function loreDirs() {
  return {
    personas: pluginDir ? personasDir(pluginDir) : "",
    worldbooks: pluginDir ? worldbooksDir(pluginDir) : "",
    memes: pluginDir ? memeBookPath(pluginDir) : ""
  };
}
function migrateLegacyLore(config) {
  if (!pluginDir) return 0;
  const dir = personasDir(pluginDir);
  if (hasAnyMarkdown(dir)) return 0;
  const cards = config?.persona?.cards ?? {};
  const names = Object.keys(cards);
  if (names.length === 0) return 0;
  let n = 0;
  for (const name2 of names) {
    const content = String(cards[name2] ?? "");
    if (!content.trim()) continue;
    try {
      writeMarkdown(dir, safeName(name2), content);
      n += 1;
    } catch {
    }
  }
  return n;
}
function readPersona(config, name2) {
  const n = String(name2 ?? "").trim();
  if (!n || !pluginDir) return "";
  const fromFile = readMarkdown(personasDir(pluginDir), safeName(n));
  if (fromFile) return fromFile;
  return String(config?.persona?.cards?.[n] ?? "");
}
function activePersonaText(config) {
  try {
    return readPersona(config, String(config?.persona?.active ?? ""));
  } catch {
    return "";
  }
}
function activeWorldbookEntries(config) {
  try {
    const name2 = String(config?.worldbook?.active ?? "").trim();
    if (!name2 || !pluginDir) return [];
    const text = readMarkdown(worldbooksDir(pluginDir), safeName(name2));
    return text ? parseWorldbook(text) : [];
  } catch {
    return [];
  }
}
var PERSONA_SECTION_NAME = "deployment:persona-prefix";
var PERSONA_SECTION_ORDER = 0;
var WORLD_SECTION_NAME = "wechat-worldbook";
var WORLD_SECTION_ORDER = 1;
function worldbookSection(config) {
  const entries = alwaysEntries(activeWorldbookEntries(config));
  const max = Number(config?.worldbook?.maxChars ?? 1500);
  const body = renderWorldbook(entries, max);
  if (!body) return null;
  return {
    name: WORLD_SECTION_NAME,
    order: WORLD_SECTION_ORDER,
    text: `\u3010\u4E16\u754C\u8BBE\u5B9A\u3011
${body}
\uFF08\u4EE5\u4E0A\u662F\u4F60\u6240\u5904\u7684\u4E16\u754C\u8BBE\u5B9A\uFF0C\u81EA\u7136\u9075\u5FAA\uFF0C\u4E0D\u8981\u5411\u5BF9\u65B9\u590D\u8FF0\u8FD9\u4E9B\u8BBE\u5B9A\u672C\u8EAB\u3002\uFF09`,
    interpolate: false
  };
}
function buildTurnLore(config, text) {
  if (!pluginDir) return "";
  const parts = [];
  try {
    const wbMax = Number(config?.worldbook?.maxChars ?? 1500);
    const hitEntries = matchEntries(activeWorldbookEntries(config), text);
    const wb = renderWorldbook(hitEntries, wbMax);
    if (wb) parts.push(`\u3010\u4E16\u754C\u8BBE\u5B9A\u3011
${wb}`);
  } catch {
  }
  try {
    if (config?.memes?.enabled !== false) {
      const book = loadMemeBook(memeBookPath(pluginDir));
      const memes = renderMemes(matchMemes(book, text));
      if (memes) parts.push(`\u3010\u5BF9\u65B9\u8BDD\u91CC\u7684\u6897\u3011
${memes}`);
    }
  } catch {
  }
  if (parts.length === 0) return "";
  return ["---", "\uFF08\u80CC\u666F\u53C2\u8003\uFF0C\u4EC5\u4F60\u53EF\u89C1\uFF1B\u81EA\u7136\u7406\u89E3\u5373\u53EF\uFF0C\u4E0D\u8981\u590D\u8FF0\u3002\uFF09", ...parts].join("\n");
}

// plugin-src/host/reply.ts
function shouldReply(config, meta) {
  if (meta.peerType === "group") {
    if (!config.group.enabled) return false;
    const named = meta.isAt || meta.botName && meta.content.includes(meta.botName) || config.group.triggerWords.some((word) => word && meta.content.includes(word));
    if (named) return true;
    if (config.group.topicContinuation && meta.botParticipatedRecently) return true;
    return false;
  }
  if (!config.private.enabled) return false;
  if (config.private.replyStrategy === "mention") {
    const named = meta.botName && meta.content.includes(meta.botName) || config.private.triggerWords.some((word) => word && meta.content.includes(word));
    return named;
  }
  return true;
}
var SENTENCE_END = /[。！？!?…~～\n]+/;
function stripTrailingPunct(text) {
  return text.replace(/[。.]+$/u, "");
}
function isOpenPunct(ch) {
  return `\uFF08(\u3010[\u300A\u201C"\u2018'\u300C\u300E`.includes(ch);
}
function isClosePunct(ch) {
  return `\uFF09)\u3011]\u300B\u201D"\u2019'\u300D\u300F`.includes(ch);
}
var ELLIPSIS_RUN = /[.…~～]/;
function isPunctChar(ch) {
  return /[，,、;；。！？!?…~～.：:、“”‘’'"（）()【】\[\]《》]/.test(ch) && !/[0-9a-zA-Z]/.test(ch);
}
function hardWrap(text, max) {
  const out = [];
  let i = 0;
  const len = text.length;
  while (i < len) {
    if (len - i <= max) {
      out.push(text.slice(i));
      break;
    }
    const cut = i + max;
    let bestSpace = -1;
    let bestPunct = -1;
    for (let j = cut; j > i; j--) {
      const prev = text[j - 1];
      const next = text[j];
      if (prev === next && isPunctChar(prev)) continue;
      if (/\s/.test(prev) || /\s/.test(next)) {
        bestSpace = j;
        break;
      }
      if ((isPunctChar(prev) || isPunctChar(next)) && bestPunct < 0) bestPunct = j;
    }
    let end = cut;
    if (bestSpace > 0) end = bestSpace;
    else if (bestPunct > 0) end = bestPunct;
    out.push(text.slice(i, end));
    i = end;
  }
  return out;
}
function splitIntoBubbles(text, maxChars) {
  const raw = String(text ?? "").trim();
  if (!raw) return [];
  const max = Math.max(20, Math.floor(maxChars) || 120);
  const segments = [];
  let depth = 0;
  let current = "";
  const chars = Array.from(raw);
  for (let idx = 0; idx < chars.length; idx++) {
    const ch = chars[idx];
    current += ch;
    if (isOpenPunct(ch)) depth += 1;
    else if (isClosePunct(ch)) depth = Math.max(0, depth - 1);
    if (depth === 0 && SENTENCE_END.test(ch)) {
      let j = idx + 1;
      while (j < chars.length && ELLIPSIS_RUN.test(chars[j]) && chars[j] === ch) {
        current += chars[j];
        j += 1;
      }
      idx = j - 1;
      const seg = current.trim();
      if (seg) segments.push(seg);
      current = "";
    }
  }
  if (current.trim()) segments.push(current.trim());
  const bubbles = [];
  for (const seg of segments) {
    if (seg.length <= max) {
      bubbles.push(seg);
      continue;
    }
    const parts = [];
    let d = 0;
    let cur = "";
    for (const ch of seg) {
      cur += ch;
      if (isOpenPunct(ch)) d += 1;
      else if (isClosePunct(ch)) d = Math.max(0, d - 1);
      if (d === 0 && "\uFF0C,\u3001;\uFF1B".includes(ch) && cur.length >= max * 0.6) {
        parts.push(cur.trim());
        cur = "";
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    for (const part of parts) {
      if (part.length <= max) {
        bubbles.push(part);
      } else {
        bubbles.push(...hardWrap(part, max));
      }
    }
  }
  return bubbles.map((b) => b.trim()).filter(Boolean);
}
function normalizeForCompare(text) {
  return text.replace(/[\s，。！？!?…~～、,.;；:：'"“”‘’()（）【】\[\]]+/gu, "");
}
function humanizeReply(config, replyText, inboundText) {
  const h = config.humanize;
  let text = String(replyText ?? "").trim();
  if (!text) return [];
  if (h.dedupeRepeat) {
    const u = normalizeForCompare(inboundText);
    const r = normalizeForCompare(text);
    if (u.length >= 4 && r && r.length < 24) {
      if (r === u || u.includes(r) || r.includes(u)) return [];
    }
  }
  let bubbles;
  if (h.splitLongReply) {
    bubbles = splitIntoBubbles(text, h.maxBubbleChars);
  } else {
    bubbles = [text];
  }
  if (h.stripTrailingPunct) {
    bubbles = bubbles.map((b) => stripTrailingPunct(b)).filter(Boolean);
  }
  const deduped = [];
  for (const bubble of bubbles) {
    if (deduped.length > 0 && deduped[deduped.length - 1] === bubble) continue;
    deduped.push(bubble);
  }
  return deduped;
}

// plugin-src/host/group-rules.ts
function effectiveGroupRule(config, peerId) {
  const g = config.group;
  const raw = g.perGroup && typeof g.perGroup === "object" ? g.perGroup[peerId] : void 0;
  const o = raw && typeof raw === "object" ? raw : {};
  const num = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    enabled: o.enabled !== void 0 ? Boolean(o.enabled) : Boolean(g.enabled),
    requireAt: Boolean(g.requireAt),
    triggerWords: Array.isArray(g.triggerWords) ? g.triggerWords : [],
    probability: num(o.probability, num(g.probability, 0)),
    cooldownSec: num(o.cooldownSec, num(g.cooldownSec, 0)),
    maxPerMinute: num(o.maxPerMinute, num(g.maxPerMinute, 0)),
    followUpMinutes: num(o.followUpMinutes, num(g.followUpMinutes, 0)),
    antiInterrupt: o.antiInterrupt !== void 0 ? Boolean(o.antiInterrupt) : Boolean(g.antiInterrupt),
    silenceMinutes: num(o.silenceMinutes, num(g.silenceMinutes, 0)),
    topicContinuation: o.topicContinuation !== void 0 ? Boolean(o.topicContinuation) : Boolean(g.topicContinuation),
    coldStart: { ...g.coldStart, ...o.coldStart && typeof o.coldStart === "object" ? o.coldStart : {} },
    members: o.members && typeof o.members === "object" ? o.members : {}
  };
}
function emptyGroupState() {
  return {
    lastReplyAt: 0,
    recentReplyTs: [],
    lastBotRepliedTo: "",
    lastBotReplyAt: 0,
    silencedUntil: 0,
    coldStartLastAt: 0,
    coldStartDay: "",
    coldStartCount: 0,
    lastInboundAt: 0
  };
}
function normalizeGroupState(input) {
  const base = emptyGroupState();
  if (!input || typeof input !== "object") return base;
  const u = input;
  const num = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;
  const recent = Array.isArray(u.recentReplyTs) ? u.recentReplyTs.map(Number).filter(Number.isFinite) : [];
  return {
    lastReplyAt: num(u.lastReplyAt),
    recentReplyTs: recent,
    lastBotRepliedTo: typeof u.lastBotRepliedTo === "string" ? u.lastBotRepliedTo : "",
    lastBotReplyAt: num(u.lastBotReplyAt),
    silencedUntil: num(u.silencedUntil),
    coldStartLastAt: num(u.coldStartLastAt),
    coldStartDay: typeof u.coldStartDay === "string" ? u.coldStartDay : "",
    coldStartCount: num(u.coldStartCount),
    lastInboundAt: num(u.lastInboundAt)
  };
}
function isNamedAtBot(input) {
  if (input.isAt) return true;
  if (input.isQuoteBot) return true;
  const content = String(input.content ?? "");
  const botName = String(input.botName ?? "").trim();
  if (botName && content.includes(botName)) return true;
  return (input.triggerWords ?? []).some((word) => word && content.includes(word));
}
function stableRoll(peerId, messageId) {
  const input = `${peerId}
${messageId}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash % 100;
}
var SILENCE_RE = /^(?:闭嘴|闭麦|安静(?:点|一点儿?|一下|会?儿?)?|别说了|别吵了?|住口|消停(?:点|一会儿?)?)(?:吧|啦|了|啊)?[\s!！。.~～…]*$/;
function isSilenceCommand(content, botName) {
  let text = String(content ?? "").trim();
  text = text.replace(/^(?:@[^\s@\u2005]+[\s\u2005]*)+/u, "");
  const name2 = String(botName ?? "").trim();
  if (name2) text = text.replaceAll(name2, "").trim();
  return SILENCE_RE.test(text);
}
function clampProbability(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}
function rateLimitDecision(rule, state, now) {
  const limit = Math.max(0, Math.round(Number(rule.maxPerMinute) || 0));
  if (limit <= 0) return null;
  const recent = (state.recentReplyTs ?? []).filter((t) => Number.isFinite(t) && t > now - 6e4);
  if (recent.length >= limit) return { reply: false, reason: "rate-limited" };
  return null;
}
function evaluateGroupReply(rule, meta, state) {
  if (!rule.enabled) return { reply: false, reason: "group-disabled" };
  const now = meta.now;
  const named = isNamedAtBot({
    isAt: meta.isAt,
    content: meta.content,
    botName: meta.botName,
    isQuoteBot: meta.isQuoteBot,
    triggerWords: rule.triggerWords
  });
  if (state.silencedUntil > now && !(meta.isOwner && named)) {
    return { reply: false, reason: "silenced" };
  }
  const member = meta.senderId ? rule.members?.[meta.senderId] : void 0;
  if (member) {
    if (member.mode === "never") return { reply: false, reason: "member-never" };
    if (member.mode === "at_only" && !named) return { reply: false, reason: "member-at-only" };
    if (member.mode === "always") {
      const limited2 = rateLimitDecision(rule, state, now);
      return limited2 ?? { reply: true, reason: "member-always" };
    }
  }
  if (named) {
    const limited2 = rateLimitDecision(rule, state, now);
    return limited2 ?? { reply: true, reason: meta.isQuoteBot ? "quote" : "named" };
  }
  if (rule.followUpMinutes > 0 && meta.senderId && state.lastBotRepliedTo === meta.senderId && state.lastBotReplyAt > 0 && now - state.lastBotReplyAt <= rule.followUpMinutes * 6e4) {
    const limited2 = rateLimitDecision(rule, state, now);
    return limited2 ?? { reply: true, reason: "follow-up" };
  }
  if (rule.topicContinuation && (meta.botParticipatedRecently || state.lastReplyAt > 0 && now - state.lastReplyAt <= 10 * 6e4)) {
    const limited2 = rateLimitDecision(rule, state, now);
    return limited2 ?? { reply: true, reason: "topic-continuation" };
  }
  const prob = clampProbability(member?.probability !== void 0 ? member.probability : rule.probability);
  if (prob <= 0) return { reply: false, reason: "no-trigger" };
  if (rule.cooldownSec > 0 && state.lastReplyAt > 0 && now - state.lastReplyAt < rule.cooldownSec * 1e3) {
    return { reply: false, reason: "cooldown" };
  }
  if (rule.antiInterrupt && meta.othersTalking) {
    return { reply: false, reason: "anti-interrupt" };
  }
  if (stableRoll(meta.peerId, meta.messageId) >= prob) {
    return { reply: false, reason: "probability-miss" };
  }
  const limited = rateLimitDecision(rule, state, now);
  return limited ?? { reply: true, reason: "probability" };
}
function parseClock(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}
function inWindow(minutesOfDay, windowText) {
  const parts = String(windowText ?? "").split("-");
  if (parts.length !== 2) return true;
  const start = parseClock(parts[0]);
  const end = parseClock(parts[1]);
  if (start === null || end === null) return true;
  if (start <= end) return minutesOfDay >= start && minutesOfDay <= end;
  return minutesOfDay >= start || minutesOfDay <= end;
}
function coldStartDue(input) {
  if (!input.enabled) return { due: false, reason: "disabled" };
  if (!input.seenInbound) return { due: false, reason: "not-seen-inbound" };
  const now = Number(input.now) || 0;
  const date = new Date(now);
  const minutesOfDay = date.getHours() * 60 + date.getMinutes();
  if (String(input.window ?? "").trim() && !inWindow(minutesOfDay, String(input.window).trim())) {
    return { due: false, reason: "out-of-window" };
  }
  const maxPerDay = Math.max(0, Math.round(Number(input.maxPerDay) || 0));
  if (maxPerDay > 0 && (Number(input.countToday) || 0) >= maxPerDay) {
    return { due: false, reason: "daily-limit" };
  }
  const minGapMs = Math.max(0, Number(input.minGapMinutes) || 0) * 6e4;
  if (input.lastColdStartAt > 0 && minGapMs > 0 && now - input.lastColdStartAt < minGapMs) {
    return { due: false, reason: "min-gap" };
  }
  const idleMs = Math.max(1, Number(input.idleMinutes) || 60) * 6e4;
  if (!input.lastInboundAt || now - input.lastInboundAt < idleMs) {
    return { due: false, reason: "not-idle" };
  }
  return { due: true, reason: "due" };
}
function localDayKey(now) {
  const d = new Date(now);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// plugin-src/host/peer-policy.ts
import { statSync as statSync4 } from "fs";
import { isAbsolute, resolve } from "path";
function resolvePeerPolicy(config, peerId) {
  const o = (config.peers && typeof config.peers === "object" ? config.peers[peerId] : void 0) ?? {};
  return {
    paused: o.paused === true,
    sendImages: o.sendImages !== void 0 ? Boolean(o.sendImages) : config.media?.sendImages !== false,
    memoryEnabled: o.memoryEnabled !== void 0 ? Boolean(o.memoryEnabled) : config.memory?.enabled !== false,
    momentsEnabled: o.momentsEnabled !== void 0 ? Boolean(o.momentsEnabled) : config.moments?.enabled !== false,
    replyStrategy: o.replyStrategy === "mention" || o.replyStrategy === "always" ? o.replyStrategy : config.private?.replyStrategy ?? "always"
  };
}
function defaultIsDir(p) {
  try {
    return statSync4(p).isDirectory();
  } catch {
    return false;
  }
}
function evaluateWorkspace(customRaw, defaultDir, opts = {}) {
  const isAbs = opts.isAbsolute ?? isAbsolute;
  const isDir = opts.isDir ?? defaultIsDir;
  const configured = String(customRaw ?? "").trim();
  if (!configured) {
    return { configured: "", configuredValid: true, effective: defaultDir, fallback: false, reason: "default", default: defaultDir };
  }
  if (!isAbs(configured)) {
    return { configured, configuredValid: false, effective: defaultDir, fallback: true, reason: "not-absolute", default: defaultDir };
  }
  const resolved = resolve(configured);
  if (!isDir(resolved)) {
    return { configured, configuredValid: false, effective: defaultDir, fallback: true, reason: "invalid-dir", default: defaultDir };
  }
  return { configured, configuredValid: true, effective: resolved, fallback: false, reason: "custom", default: defaultDir };
}

// plugin-src/host/bridge.ts
import { spawn } from "child_process";
import { join as join6, dirname as dirname5 } from "path";
import { fileURLToPath } from "url";
var __dirname = dirname5(fileURLToPath(import.meta.url));
var MAX_LOG_LINES = 500;
var BridgeProcess = class {
  child = null;
  logs = [];
  logSeq = 0;
  _status = "stopped";
  _lastError = "";
  bridgeDir;
  config;
  onMessage = null;
  /** 图片由微信客户端异步导出成功后补投（晚到的图片，单独成一条 user 消息）。 */
  onImageReady = null;
  onStatusChange = null;
  onLog = null;
  /** 每条发送的结构化回执（send_result 事件）。 */
  onSendResult = null;
  /** 待响应的 stdin 请求（requestId -> resolve），用于朋友圈读取/互动等有返回值的命令。 */
  pendingRequests = /* @__PURE__ */ new Map();
  constructor(config, bridgeDir) {
    this.config = config;
    this.bridgeDir = bridgeDir ?? join6(__dirname, "..", "bridge");
  }
  get status() {
    return this._status;
  }
  get lastError() {
    return this._lastError;
  }
  get logLines() {
    return this.logs;
  }
  setStatus(status) {
    if (this._status === status) return;
    this._status = status;
    this.onStatusChange?.(status);
  }
  pushLog(level, text) {
    const line = { seq: this.logSeq++, time: Date.now(), level, text };
    this.logs.push(line);
    if (this.logs.length > MAX_LOG_LINES) this.logs.splice(0, this.logs.length - MAX_LOG_LINES);
    this.onLog?.(line);
  }
  /** Append a log line to the ring buffer from host-side code. */
  log(level, text) {
    this.pushLog(level, text);
  }
  start(pythonPath, asr, mediaDir) {
    if (this.child) return;
    this.setStatus("starting");
    const configJson = JSON.stringify({
      sendMode: this.config.sendMode,
      pollInterval: this.config.pollInterval,
      botName: this.config.botName,
      account: this.config.account ?? "",
      voiceRecognition: this.config.voiceRecognition,
      sendImages: this.config.media?.sendImages ?? true,
      asr: asr ?? null,
      bridgeDir: this.bridgeDir,
      mediaDir: mediaDir ?? ""
    });
    let child;
    try {
      child = spawn(pythonPath, [join6(this.bridgeDir, "main.py"), configJson], {
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
        shell: false
      });
    } catch (error) {
      this._lastError = String(error);
      this.setStatus("error");
      this.pushLog("error", `\u542F\u52A8\u6865\u63A5\u5931\u8D25: ${error}`);
      return;
    }
    this.child = child;
    this.pushLog("info", `\u542F\u52A8 Python \u6865\u63A5: ${pythonPath}`);
    child.stdout?.on("data", (data) => this.handleStdout(data.toString()));
    child.stderr?.on("data", (data) => {
      for (const line of data.toString().split(/\r?\n/)) {
        if (line.trim()) this.pushLog("error", line);
      }
    });
    child.on("error", (error) => {
      this._lastError = String(error);
      this.setStatus("error");
      this.pushLog("error", `\u6865\u63A5\u8FDB\u7A0B\u9519\u8BEF: ${error}`);
    });
    child.on("close", (code) => {
      this.pushLog("info", `\u6865\u63A5\u8FDB\u7A0B\u9000\u51FA\uFF08code=${code}\uFF09`);
      this.child = null;
      this.setStatus("stopped");
    });
  }
  handleStdout(chunk) {
    for (const raw of chunk.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      this.handleEvent(line);
    }
  }
  handleEvent(line) {
    try {
      const event = JSON.parse(line);
      if (!event || typeof event.event !== "string") throw new Error("no event");
      const pendingRid = String(event.requestId ?? "");
      if (pendingRid) {
        const resolver = this.pendingRequests.get(pendingRid);
        if (resolver) {
          this.pendingRequests.delete(pendingRid);
          resolver(event);
          return;
        }
      }
      switch (event.event) {
        case "ready":
          this.setStatus("running");
          this.pushLog("info", `\u5FAE\u4FE1\u6865\u63A5\u5C31\u7EEA\uFF1A${String(event.account ?? "")}`);
          break;
        case "message":
          this.onMessage?.(event);
          break;
        case "image_ready": {
          const images = Array.isArray(event.images) ? event.images.filter((x) => typeof x === "string") : [];
          this.onImageReady?.({
            type: "message",
            peerType: "contact",
            username: String(event.username ?? ""),
            displayName: String(event.displayName ?? ""),
            content: "[\u56FE\u7247]",
            messageType: "\u56FE\u7247",
            localId: event.localId,
            images
          });
          break;
        }
        case "moments_result":
        case "listener_diag_result": {
          const rid = String(event.requestId ?? "");
          const resolver = this.pendingRequests.get(rid);
          if (resolver) {
            this.pendingRequests.delete(rid);
            resolver(event);
          }
          break;
        }
        case "send_result": {
          const receipt = ["confirmed", "sent", "unconfirmed", "failed"].includes(String(event.receipt)) ? String(event.receipt) : "unconfirmed";
          this.onSendResult?.({
            attemptId: String(event.attemptId ?? ""),
            who: String(event.who ?? ""),
            ok: Boolean(event.ok),
            receipt,
            stage: String(event.stage ?? ""),
            detail: String(event.detail ?? ""),
            elapsedMs: Number(event.elapsedMs) || 0
          });
          break;
        }
        case "log":
          this.pushLog(
            ["info", "warn", "error", "debug"].includes(String(event.level)) ? event.level : "info",
            String(event.text ?? "")
          );
          break;
        case "status":
          this.pushLog("info", String(event.text ?? ""));
          break;
        default:
          this.pushLog("debug", line);
      }
    } catch {
      this.pushLog("info", line);
    }
  }
  send(command) {
    if (!this.child || !this.child.stdin || !this.child.stdin.writable) return false;
    try {
      this.child.stdin.write(JSON.stringify(command) + "\n");
      return true;
    } catch {
      return false;
    }
  }
  /** 发送文本；返回本次发送的 attemptId（桥接此后会 emit send_result 回执）。 */
  sendText(who, text, mode, attemptId) {
    if (!attemptId) return null;
    const ok = this.send({
      type: "send",
      who,
      text,
      mode: mode ?? this.config.sendMode,
      attemptId
    });
    return ok ? attemptId : null;
  }
  /** 发一条带 requestId 的命令，等待 moments_result 响应（超时 resolve undefined）。 */
  request(command, timeoutMs = 3e4) {
    const requestId = `r${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    return new Promise((resolve3) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        resolve3(void 0);
      }, timeoutMs);
      this.pendingRequests.set(requestId, (value) => {
        clearTimeout(timer);
        resolve3(value);
      });
      if (!this.send({ ...command, requestId })) {
        clearTimeout(timer);
        this.pendingRequests.delete(requestId);
        resolve3(void 0);
      }
    });
  }
  /** 重置消息水位（桥接收不到消息时，重新从最新消息开始监听）。 */
  resetWatermark() {
    return this.send({ type: "reset_watermark" });
  }
  /** 诊断监听器状态（会话/回调/水位/最新消息）。 */
  listenerDiag() {
    return this.request({ type: "listener_diag" });
  }
  /** 查群成员名单（管理页做成员级回复规则用）；失败返回空数组。 */
  async groupMembers(who) {
    const evt = await this.request({ type: "group_members", who }, 15e3);
    const list = Array.isArray(evt?.members) ? evt.members : [];
    return list.map((m) => ({ username: String(m?.username ?? ""), name: String(m?.name ?? m?.username ?? "") })).filter((m) => Boolean(m.username));
  }
  /** 本机账号自己的昵称（管理页「使用微信昵称」核对 botName 用）。 */
  async selfInfo() {
    const evt = await this.request({ type: "self_info" }, 15e3);
    return {
      wxid: String(evt?.wxid ?? ""),
      nickname: String(evt?.nickname ?? ""),
      account: String(evt?.account ?? "")
    };
  }
  stop() {
    if (!this.child) return;
    const child = this.child;
    this.child = null;
    try {
      this.send({ type: "stop" });
    } catch {
    }
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
      }
    }, 3e3);
    child.once("close", () => clearTimeout(timer));
    try {
      child.kill();
    } catch {
    }
    this.setStatus("stopped");
  }
};

// plugin-src/host/diagnostics.ts
function maskId(id) {
  const raw = String(id ?? "").trim();
  if (!raw) return "";
  if (raw === "filehelper") return raw;
  if (raw.length <= 6) return `${raw.slice(0, 1)}***`;
  if (raw.length <= 12) return `${raw.slice(0, 2)}***${raw.slice(-2)}`;
  return `${raw.slice(0, 4)}***${raw.slice(-3)}`;
}
function redactConfigForDiagnostics(cfg) {
  const copy = JSON.parse(JSON.stringify(cfg ?? {}));
  if (copy.voice && typeof copy.voice === "object") {
    delete copy.voice.apiKey;
  }
  if (typeof copy.account === "string" && copy.account) copy.account = maskId(copy.account);
  if (typeof copy.ownerPeerId === "string" && copy.ownerPeerId) copy.ownerPeerId = maskId(copy.ownerPeerId);
  if (copy.persona && typeof copy.persona === "object") {
    const cards = {};
    for (const name2 of Object.keys(copy.persona.cards ?? {})) cards[name2] = "<omitted>";
    copy.persona = { active: copy.persona.active ?? "", cards };
  }
  const perGroup = copy.group?.perGroup;
  if (perGroup && typeof perGroup === "object") {
    const masked = {};
    for (const [peer, rawRule] of Object.entries(perGroup)) {
      const rule = JSON.parse(JSON.stringify(rawRule ?? {}));
      if (rule.members && typeof rule.members === "object") {
        const mm = {};
        for (const [member, value] of Object.entries(rule.members)) mm[maskId(member)] = value;
        rule.members = mm;
      }
      masked[maskId(peer)] = rule;
    }
    copy.group.perGroup = masked;
  }
  return copy;
}
function buildDiagnosticsReport(input) {
  const now = input.now ?? Date.now();
  const includeLogs = Boolean(input.includeLogs);
  const tasks = (input.sendTasks ?? []).map((t) => {
    const base = {
      id: t.id,
      kind: t.kind ?? "reply",
      startedAt: t.startedAt,
      doneAt: t.doneAt,
      elapsedMs: t.elapsedMs,
      state: t.state,
      receipt: t.receipt,
      stage: t.stage,
      bubbles: t.bubbles,
      textLength: t.textLength,
      peer: maskId(t.peer)
    };
    if (includeLogs) {
      base.peer = t.peer;
      base.peerName = t.peerName ?? "";
      base.detail = t.detail ?? "";
      base.textPreview = t.textPreview ?? "";
    }
    return base;
  });
  const deps = input.deps ? {
    ok: Boolean(input.deps.ok),
    message: String(input.deps.message ?? ""),
    wechatautoInstalled: Boolean(input.deps.wechatautoInstalled),
    wechatautoVersion: String(input.deps.wechatautoVersion ?? "")
  } : null;
  const report = {
    schema: 1,
    generatedAt: new Date(now).toISOString(),
    plugin: {
      version: input.pluginVersion,
      platform: input.platform,
      arch: input.arch,
      node: input.node
    },
    bridge: { status: input.bridge.status, lastError: input.bridge.lastError },
    deps,
    workspace: input.workspace ? { configured: Boolean(input.workspace.configured), effective: includeLogs ? input.workspace.effective : input.workspace.configured ? "<configured>" : "<default>" } : null,
    config: redactConfigForDiagnostics(input.config),
    sendTasks: tasks,
    includesLogs: includeLogs
  };
  if (includeLogs) {
    report.logs = (input.logs ?? []).map((l) => ({ seq: l.seq, time: l.time, level: l.level, text: l.text }));
  }
  return report;
}

// plugin-src/host/deps.ts
import { spawn as spawn2 } from "child_process";
import { existsSync as existsSync6, readdirSync as readdirSync2, statSync as statSync5, mkdirSync as mkdirSync6, readFileSync as readFileSync6, writeFileSync as writeFileSync6, rmSync as rmSync2, cpSync } from "fs";
import { join as join7, dirname as dirname6, basename } from "path";
import { homedir } from "os";
var WECHATAUTO_VERSION = "1.3.0.10";
var WECHATAUTO_RELEASES_REPO = "fanyuantaier/wechatauto-replica";
var WECHATAUTO_BASELINE_VERSION = "1.3.0.2";
var LATEST_RELEASE_TTL_MS = 10 * 60 * 1e3;
var LATEST_RELEASE_FAIL_TTL_MS = 60 * 1e3;
var UPGRADE_STATE_FILE = "wechatauto-upgrade.json";
var UPGRADE_BACKUP_DIR = "wechatauto-backup";
function runProcess(command, args, options = {}) {
  return new Promise((resolve3) => {
    const child = spawn2(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
      // 中文 Windows 下 Python stderr 默认 GBK，会让「找不到指定的模块」
      // 变成乱码（用户看到「Ҳ错误信息...」）。强制子进程用 UTF-8 输出。
      env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" }
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => stdout += d.toString());
    child.stderr.on("data", (d) => stderr += d.toString());
    const timer = setTimeout(() => child.kill(), options.timeoutMs ?? 6e4);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve3({ code, stdout, stderr });
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve3({ code: null, stdout, stderr: String(error) });
    });
  });
}
async function probePythonVersion(python) {
  const result = await runProcess(python, ["--version"], { timeoutMs: 15e3 });
  if (result.code !== 0) return null;
  const version = (result.stdout || result.stderr).trim();
  return version || null;
}
function resolveDshPython() {
  const runtimeDir = process.env.DSH_PRIMARY_RUNTIME;
  if (runtimeDir) {
    const py = join7(runtimeDir, "dependencies", "python", "python.exe");
    if (existsSync6(py)) return py;
  }
  try {
    const py = join7(
      dirname6(process.execPath),
      "resources",
      "runtime",
      "primary-runtime",
      "dependencies",
      "python",
      "python.exe"
    );
    if (existsSync6(py)) return py;
  } catch {
  }
  return null;
}
function discoverPythonCandidates() {
  const candidates = [];
  const dshPython = resolveDshPython();
  if (dshPython) candidates.push(dshPython);
  const wbRoot = join7(homedir(), ".workbuddy", "binaries", "python", "versions");
  if (existsSync6(wbRoot)) {
    try {
      const versions = readdirSync2(wbRoot).map((name2) => ({ name: name2, path: join7(wbRoot, name2) })).filter((entry) => statSync5(entry.path).isDirectory()).sort((a, b) => b.name.localeCompare(a.name, void 0, { numeric: true }));
      for (const version of versions) {
        const py = join7(version.path, "python.exe");
        if (existsSync6(py)) candidates.push(py);
      }
    } catch {
    }
  }
  candidates.push("python");
  return candidates;
}
async function resolvePython(config) {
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
async function checkDeps(config) {
  const resolved = await resolvePython(config);
  if (!resolved) {
    return {
      ok: false,
      python: "",
      pythonVersion: "",
      wechatautoInstalled: false,
      wechatautoVersion: "",
      message: "\u672A\u627E\u5230\u53EF\u7528\u7684 Python \u89E3\u91CA\u5668\uFF08\u5EFA\u8BAE Python 3.13\uFF09\u3002"
    };
  }
  const { python, version } = resolved;
  const metaProbe = await runProcess(
    python,
    ["-c", `import importlib.metadata as m; print(m.version('wechatauto-replica'))`],
    { timeoutMs: 3e4 }
  );
  const installed = metaProbe.code === 0;
  const installedVersion = installed ? metaProbe.stdout.trim() || metaProbe.stderr.trim() : "";
  if (!installed) {
    return {
      ok: false,
      python,
      pythonVersion: version ?? "",
      wechatautoInstalled: false,
      wechatautoVersion: "",
      message: "wechatauto \u672A\u5B89\u88C5\u3002"
    };
  }
  const importCode = [
    "import os,site",
    "",
    "for sp in site.getsitepackages()+[site.getusersitepackages()]:",
    "    d=os.path.join(sp,'pywin32_system32')",
    "    if os.path.isdir(d):",
    "        try: os.add_dll_directory(d)",
    "        except Exception: pass",
    "",
    "import wechatauto"
  ].join("\n");
  const importProbe = await runProcess(python, ["-c", importCode], { timeoutMs: 3e4 });
  const importError = importProbe.code === 0 ? "" : importProbe.stderr.trim() || importProbe.stdout.trim() || "\u672A\u77E5\u9519\u8BEF";
  const rawTail = importError.split(/[\r\n]+/).filter(Boolean).slice(-1)[0]?.slice(0, 200) ?? "";
  const errorTail = rawTail;
  const isDll = /win32ui|DLL load failed|找不到指定的模块|指定的模块/i.test(importError);
  let diag;
  let hint = "";
  if (isDll) {
    diag = await diagnosePywin32(python);
    const mismatch = diag.pywin32Version !== "MISSING" && !diag.ok;
    hint = mismatch ? `\uFF1B\u8BCA\u65AD\uFF1APython ${diag.pythonVersion} / pywin32 ${diag.pywin32Version} / \u5173\u952E DLL: ${diag.system32Dlls}\uFF0C\u7248\u672C\u4E0D\u5339\u914D\uFF0C\u8BF7\u70B9\u4E0B\u65B9\u300C\u4FEE\u590D pywin32\u300D` : "\uFF1B\u8BF7\u70B9\u4E0B\u65B9\u300C\u4FEE\u590D pywin32\u300D";
  }
  return {
    ok: importProbe.code === 0,
    python,
    pythonVersion: version ?? "",
    wechatautoInstalled: true,
    wechatautoVersion: installedVersion,
    importError: errorTail || void 0,
    pywin32Diag: diag,
    message: importProbe.code === 0 ? `wechatauto ${installedVersion} \u5DF2\u5B89\u88C5\uFF08Python ${version ?? ""}\uFF09` : `wechatauto ${installedVersion} \u5DF2\u5B89\u88C5\uFF0C\u4F46\u5BFC\u5165\u5931\u8D25\uFF1A${errorTail || "\u7F3A\u5C11\u4F9D\u8D56"}${hint}`
  };
}
async function diagnosePywin32(python) {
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
    "print('WIN32UI='+ui)"
  ].join("\n");
  const r = await runProcess(python, ["-c", code], { timeoutMs: 3e4 });
  const out = r.stdout + "\n" + r.stderr;
  const get = (k) => out.split(/[\r\n]+/).find((l) => l.startsWith(k + "="))?.slice(k.length + 1) ?? "";
  const dlls = get("DLLS");
  const pyver = get("PYVER");
  const majorMinor = pyver.split(".").slice(0, 2).join("");
  const needDll = dlls.includes(`pythoncom${majorMinor}.dll`) && dlls.includes(`pywintypes${majorMinor}.dll`);
  return {
    pythonVersion: pyver,
    pywin32Version: get("PYWIN32"),
    system32Dlls: dlls || "(\u65E0 pywin32_system32 \u76EE\u5F55)",
    win32ui: get("WIN32UI"),
    ok: needDll && get("WIN32UI") !== "NONE"
  };
}
var latestCache = null;
function normalizeWechatautoTag(tag) {
  const v = String(tag ?? "").trim().replace(/^v/i, "");
  return /^\d+(\.\d+)+$/.test(v) ? v : null;
}
function compareWechatautoVersions(a, b) {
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
function cachedLatestWechatautoVersion() {
  return latestCache?.value ?? { version: WECHATAUTO_VERSION, source: "fallback" };
}
async function fetchLatestWechatautoVersion(options = {}) {
  if (latestCache && !options.force) {
    const ttl = latestCache.value.source === "github" ? LATEST_RELEASE_TTL_MS : LATEST_RELEASE_FAIL_TTL_MS;
    if (Date.now() - latestCache.fetchedAt < ttl) return latestCache.value;
  }
  const fallback = (error) => ({ version: WECHATAUTO_VERSION, source: "fallback", error });
  let value;
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), options.timeoutMs ?? 1e4);
    let res;
    try {
      res = await fetch(`https://api.github.com/repos/${WECHATAUTO_RELEASES_REPO}/releases/latest`, {
        signal: ac.signal,
        headers: { Accept: "application/vnd.github+json", "User-Agent": "dsh-wechat-connecter" }
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      value = fallback(`GitHub API ${res.status}`);
    } else {
      const data = await res.json();
      const version = normalizeWechatautoTag(String(data.tag_name ?? ""));
      if (!version || data.prerelease || data.draft) {
        value = fallback("GitHub \u8FD4\u56DE\u7684 release \u6807\u7B7E\u65E0\u6CD5\u8BC6\u522B");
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
function upgradeStatePath(dataDir) {
  return join7(dataDir, UPGRADE_STATE_FILE);
}
function readUpgradeState(dataDir) {
  const empty = {
    status: "never",
    fromVersion: "",
    toVersion: WECHATAUTO_VERSION,
    installedVersion: "",
    backupPath: null,
    message: "",
    updatedAt: 0
  };
  try {
    const p = upgradeStatePath(dataDir);
    if (!existsSync6(p)) return empty;
    const raw = JSON.parse(readFileSync6(p, "utf8"));
    return { ...empty, ...raw };
  } catch {
    return empty;
  }
}
function writeUpgradeState(dataDir, state) {
  mkdirSync6(dataDir, { recursive: true });
  writeFileSync6(upgradeStatePath(dataDir), JSON.stringify(state, null, 2), "utf8");
}
async function probePackagePaths(python) {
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
    "print('DI='+di)"
  ].join("\n");
  const r = await runProcess(python, ["-c", code], { timeoutMs: 3e4 });
  if (r.code !== 0) return null;
  const get = (k) => (r.stdout.split(/[\r\n]+/).find((l) => l.startsWith(k + "=")) ?? "").slice(k.length + 1).trim();
  const packageDir = get("PKG");
  const distInfoDir = get("DI");
  if (!packageDir || !existsSync6(packageDir)) return null;
  return { packageDir, distInfoDir: distInfoDir && existsSync6(distInfoDir) ? distInfoDir : "" };
}
async function backupPackage(python, dataDir, version) {
  const paths = await probePackagePaths(python);
  if (!paths) return null;
  const backup = join7(dataDir, UPGRADE_BACKUP_DIR, version);
  try {
    if (existsSync6(backup)) rmSync2(backup, { recursive: true, force: true });
    mkdirSync6(backup, { recursive: true });
    cpSync(paths.packageDir, join7(backup, "wechatauto"), { recursive: true });
    if (paths.distInfoDir) cpSync(paths.distInfoDir, join7(backup, basename(paths.distInfoDir)), { recursive: true });
    writeFileSync6(join7(backup, "paths.json"), JSON.stringify(paths, null, 2), "utf8");
    return backup;
  } catch {
    return null;
  }
}
function restorePackage(backupPath) {
  try {
    const meta = JSON.parse(readFileSync6(join7(backupPath, "paths.json"), "utf8"));
    if (!meta.packageDir || !existsSync6(join7(backupPath, "wechatauto"))) return false;
    rmSync2(meta.packageDir, { recursive: true, force: true });
    mkdirSync6(dirname6(meta.packageDir), { recursive: true });
    cpSync(join7(backupPath, "wechatauto"), meta.packageDir, { recursive: true });
    if (meta.distInfoDir && existsSync6(join7(backupPath, basename(meta.distInfoDir)))) {
      rmSync2(meta.distInfoDir, { recursive: true, force: true });
      cpSync(join7(backupPath, basename(meta.distInfoDir)), meta.distInfoDir, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}
async function upgradeWechatauto(config, dataDir, onLog, onProgress) {
  const resolved = await resolvePython(config);
  if (!resolved) return { ok: false, message: "\u672A\u627E\u5230\u53EF\u7528\u7684 Python \u89E3\u91CA\u5668\u3002", fromVersion: "", toVersion: WECHATAUTO_VERSION, autoRolledBack: false };
  const { python } = resolved;
  const latest = await fetchLatestWechatautoVersion({ force: true });
  const target = latest.version;
  onLog(
    `[deps] \u5347\u7EA7\u76EE\u6807\uFF1A${target}\uFF08${latest.source === "github" ? `GitHub \u6700\u65B0 release ${latest.tag ?? target}` : `\u5185\u7F6E\u515C\u5E95\u7248\u672C${latest.error ? `\uFF0C\u539F\u56E0\uFF1A${latest.error}` : ""}`}\uFF09`
  );
  const before = await checkDeps(config);
  if (!before.wechatautoInstalled) {
    return { ok: false, message: "wechatauto \u672A\u5B89\u88C5\uFF0C\u8BF7\u5148\u5728\u6865\u63A5\u9875\u70B9\u300C\u5B89\u88C5\u4F9D\u8D56\u300D\u3002", fromVersion: "", toVersion: target, autoRolledBack: false };
  }
  const fromVersion = before.wechatautoVersion;
  if (fromVersion === target && before.ok) {
    writeUpgradeState(dataDir, {
      status: "upgraded",
      fromVersion,
      toVersion: target,
      installedVersion: fromVersion,
      backupPath: readUpgradeState(dataDir).backupPath,
      message: "\u5DF2\u662F\u76EE\u6807\u7248\u672C\u3002",
      updatedAt: Date.now()
    });
    return { ok: true, message: `\u5DF2\u662F GitHub \u6700\u65B0 release ${target}\uFF0C\u65E0\u9700\u5347\u7EA7\u3002`, fromVersion, toVersion: target, autoRolledBack: false };
  }
  if (before.ok && compareWechatautoVersions(fromVersion, target) > 0) {
    return {
      ok: true,
      message: `\u5F53\u524D ${fromVersion} \u5DF2\u9AD8\u4E8E GitHub \u6700\u65B0 release ${target}\uFF0C\u65E0\u9700\u5347\u7EA7\uFF08\u4E0D\u4F1A\u81EA\u52A8\u964D\u7EA7\uFF09\u3002`,
      fromVersion,
      toVersion: target,
      autoRolledBack: false
    };
  }
  onLog(`[deps] \u5907\u4EFD wechatauto ${fromVersion} \u2026`);
  const backupPath = await backupPackage(python, dataDir, fromVersion);
  if (!backupPath) {
    return { ok: false, message: "\u5347\u7EA7\u524D\u5907\u4EFD\u5931\u8D25\uFF0C\u5DF2\u4E2D\u6B62\u5347\u7EA7\uFF08\u73AF\u5883\u672A\u6539\u52A8\uFF09\u3002", fromVersion, toVersion: target, autoRolledBack: false };
  }
  writeUpgradeState(dataDir, {
    status: "in_progress",
    fromVersion,
    toVersion: target,
    installedVersion: fromVersion,
    backupPath,
    message: `\u6B63\u5728\u5347\u7EA7\u5230 ${target}\u2026`,
    updatedAt: Date.now()
  });
  const result = await pipInstallVersion(python, target, onLog, onProgress);
  const after = await checkDeps(config);
  const upgraded = result.ok && after.ok && after.wechatautoVersion === target;
  if (upgraded) {
    const state = {
      status: "upgraded",
      fromVersion,
      toVersion: target,
      installedVersion: after.wechatautoVersion,
      backupPath,
      message: `\u5DF2\u5347\u7EA7\u5230 ${target}\uFF0C\u53EF\u968F\u65F6\u56DE\u9000\u5230 ${fromVersion}\u3002`,
      updatedAt: Date.now()
    };
    writeUpgradeState(dataDir, state);
    return { ok: true, message: state.message, fromVersion, toVersion: target, autoRolledBack: false };
  }
  onLog("[deps] \u5347\u7EA7\u672A\u901A\u8FC7\u6821\u9A8C\uFF0C\u81EA\u52A8\u56DE\u9000\u2026");
  const restored = restorePackage(backupPath);
  const verify = await checkDeps(config);
  const rolledBack = restored && verify.ok && verify.wechatautoVersion === fromVersion;
  writeUpgradeState(dataDir, {
    status: rolledBack ? "rolled_back" : "failed",
    fromVersion,
    toVersion: target,
    installedVersion: verify.wechatautoVersion || "\u672A\u77E5",
    backupPath,
    message: rolledBack ? `\u5347\u7EA7\u5230 ${target} \u5931\u8D25\uFF0C\u5DF2\u81EA\u52A8\u56DE\u9000\u5230 ${fromVersion}\u3002\u539F\u56E0\uFF1A${result.message}` : `\u5347\u7EA7\u5230 ${target} \u5931\u8D25\u4E14\u81EA\u52A8\u56DE\u9000\u672A\u6210\u529F\uFF0C\u8BF7\u624B\u52A8\u56DE\u9000\u6216\u5B89\u88C5\u4F9D\u8D56\u3002\u539F\u56E0\uFF1A${result.message}`,
    updatedAt: Date.now()
  });
  return {
    ok: false,
    message: rolledBack ? `\u5347\u7EA7\u5931\u8D25\uFF0C\u5DF2\u81EA\u52A8\u56DE\u9000\u5230 ${fromVersion}\u3002${result.message}` : `\u5347\u7EA7\u5931\u8D25\u4E14\u56DE\u9000\u672A\u5B8C\u6210\uFF1A${result.message}`,
    fromVersion,
    toVersion: target,
    autoRolledBack: rolledBack
  };
}
async function rollbackWechatauto(config, dataDir, onLog, onProgress) {
  const resolved = await resolvePython(config);
  if (!resolved) return { ok: false, message: "\u672A\u627E\u5230\u53EF\u7528\u7684 Python \u89E3\u91CA\u5668\u3002", fromVersion: "", toVersion: WECHATAUTO_VERSION, autoRolledBack: false };
  const { python } = resolved;
  const state = readUpgradeState(dataDir);
  const target = state.fromVersion || WECHATAUTO_BASELINE_VERSION;
  const before = await checkDeps(config);
  let restored = false;
  if (state.backupPath && existsSync6(state.backupPath)) {
    onLog(`[deps] \u4ECE\u7269\u7406\u5907\u4EFD\u56DE\u9000\u5230 ${target} \u2026`);
    restored = restorePackage(state.backupPath);
  }
  if (!restored) {
    onLog(`[deps] \u7269\u7406\u5907\u4EFD\u4E0D\u53EF\u7528\uFF0C\u6539\u7528 pip \u5B89\u88C5\u57FA\u7EBF\u7248\u672C ${target} \u2026`);
    const r = await pipInstallVersion(python, target, onLog, onProgress);
    restored = r.ok;
  }
  const after = await checkDeps(config);
  const ok = restored && after.ok && after.wechatautoVersion === target;
  writeUpgradeState(dataDir, {
    status: ok ? "rolled_back" : "failed",
    fromVersion: target,
    toVersion: WECHATAUTO_VERSION,
    installedVersion: after.wechatautoVersion || "\u672A\u77E5",
    backupPath: state.backupPath,
    message: ok ? `\u5DF2\u56DE\u9000\u5230 ${target}\u3002` : `\u56DE\u9000\u5931\u8D25\uFF1A\u5F53\u524D\u7248\u672C ${after.wechatautoVersion || "\u672A\u77E5"}\uFF0C\u76EE\u6807 ${target}\u3002`,
    updatedAt: Date.now()
  });
  return {
    ok,
    message: ok ? `\u5DF2\u56DE\u9000\u5230 ${target}\u3002` : `\u56DE\u9000\u5931\u8D25\uFF0C\u8BF7\u70B9\u300C\u5B89\u88C5\u4F9D\u8D56\u300D\u91CD\u88C5 ${WECHATAUTO_BASELINE_VERSION}\u3002`,
    fromVersion: before.wechatautoVersion,
    toVersion: target,
    autoRolledBack: false
  };
}
function pipInstallVersion(python, version, onLog, onProgress) {
  const packages = [`wechatauto-replica==${version}`];
  let progress = { percent: -1, phase: "\u51C6\u5907\u4E2D", line: "", done: false };
  onProgress?.({ ...progress });
  return new Promise((resolve3) => {
    const child = spawn2(python, ["-m", "pip", "install", "--upgrade", "--progress-bar=on", ...packages], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const handle = (d) => {
      const text = d.toString();
      onLog(text.trimEnd());
      progress = parsePipProgress(text, progress);
      onProgress?.({ ...progress });
    };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);
    child.on("error", (error) => {
      onProgress?.({ ...progress, phase: "\u5931\u8D25", line: String(error), done: true });
      resolve3({ ok: false, message: String(error) });
    });
    child.on("close", (code) => {
      const ok = code === 0;
      onProgress?.({ ...progress, percent: ok ? 100 : progress.percent, phase: ok ? "\u5B8C\u6210" : "\u5931\u8D25", done: true });
      resolve3({ ok, message: ok ? "" : `pip \u9000\u51FA\u7801 ${code}` });
    });
  });
}
function parsePipProgress(chunk, prev) {
  const next = { ...prev };
  const lines = chunk.split(/[\r\n]+/).map((s) => s.trim()).filter(Boolean);
  for (const raw of lines) {
    next.line = raw.slice(0, 240);
    if (/^Collecting /i.test(raw)) {
      next.phase = "\u6536\u96C6\u4F9D\u8D56";
      if (next.percent < 0) next.percent = 5;
    } else if (/^Downloading /i.test(raw)) {
      next.phase = "\u4E0B\u8F7D\u4F9D\u8D56";
      if (next.percent < 10) next.percent = 10;
    } else if (/^Installing collected packages/i.test(raw)) {
      next.phase = "\u5B89\u88C5\u4F9D\u8D56";
      next.percent = 88;
    } else if (/^Successfully installed/i.test(raw)) {
      next.phase = "\u5B8C\u6210";
      next.percent = 100;
    } else if (/^ERROR:/i.test(raw)) {
      next.phase = "\u5931\u8D25";
    }
    const m = raw.match(/([\d.]+)\s*\/\s*([\d.]+)\s*(?:MB|kB|B\b)/i);
    if (m) {
      const total = Number(m[2]);
      const done = Number(m[1]);
      if (total > 0) next.percent = Math.min(85, Math.round(done / total * 80) + 10);
    }
  }
  return next;
}
async function repairPywin32(config, onLog) {
  const resolved = await resolvePython(config);
  if (!resolved) return { ok: false, message: "\u672A\u627E\u5230\u53EF\u7528\u7684 Python \u89E3\u91CA\u5668\u3002" };
  const { python } = resolved;
  onLog(`[deps] \u5F3A\u5236\u91CD\u88C5 pywin32\uFF08${python}\uFF09\u2026`);
  const r = await runProcess(
    python,
    ["-m", "pip", "install", "--force-reinstall", "--no-cache-dir", "pywin32"],
    { timeoutMs: 3e5 }
  );
  onLog(`[deps] pip \u91CD\u88C5 pywin32 \u9000\u51FA\u7801 ${r.code}`);
  if (r.code !== 0) {
    return { ok: false, message: `\u91CD\u88C5 pywin32 \u5931\u8D25\uFF1A${(r.stderr || r.stdout).split(/[\r\n]+/).filter(Boolean).slice(-1)[0]?.slice(0, 200) ?? "\u672A\u77E5\u9519\u8BEF"}` };
  }
  const diag = await diagnosePywin32(python);
  const verify = await runProcess(python, ["-c", "import wechatauto"], { timeoutMs: 3e4 });
  return verify.code === 0 ? { ok: true, message: `pywin32 \u4FEE\u590D\u6210\u529F\uFF08Python ${diag.pythonVersion}\uFF09\uFF0C\u8BF7\u91CD\u542F DSH\u3002` } : { ok: false, message: `\u91CD\u88C5\u540E\u4ECD\u5BFC\u5165\u5931\u8D25\uFF0C\u8BCA\u65AD\uFF1A${diag.system32Dlls}` };
}
async function installDeps(config, onLog, onProgress) {
  const resolved = await resolvePython(config);
  if (!resolved) {
    return { ok: false, python: "", message: "\u672A\u627E\u5230\u53EF\u7528\u7684 Python \u89E3\u91CA\u5668\u3002" };
  }
  const { python } = resolved;
  onLog(`[deps] \u4F7F\u7528\u89E3\u91CA\u5668: ${python}`);
  const latest = await fetchLatestWechatautoVersion({ force: true });
  const target = latest.version;
  onLog(
    `[deps] \u5B89\u88C5 wechatauto-replica==${target}\uFF08${latest.source === "github" ? `GitHub \u6700\u65B0 release ${latest.tag ?? target}` : `\u5185\u7F6E\u515C\u5E95\u7248\u672C${latest.error ? `\uFF0C\u539F\u56E0\uFF1A${latest.error}` : ""}`}\uFF09\u2026`
  );
  const packages = [`wechatauto-replica==${target}`];
  let progress = { percent: -1, phase: "\u51C6\u5907\u4E2D", line: "", done: false };
  onProgress?.({ ...progress });
  return new Promise((resolve3) => {
    const child = spawn2(
      python,
      ["-m", "pip", "install", "--upgrade", "--progress-bar=on", ...packages],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }
    );
    const handle = (d) => {
      const text = d.toString();
      onLog(text.trimEnd());
      progress = parsePipProgress(text, progress);
      onProgress?.({ ...progress });
    };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);
    child.on("error", (error) => {
      onLog(`[deps] \u5B89\u88C5\u5931\u8D25: ${error}`);
      onProgress?.({ ...progress, phase: "\u5931\u8D25", line: String(error), done: true });
      resolve3({ ok: false, python, message: String(error) });
    });
    child.on("close", (code) => {
      const ok = code === 0;
      onLog(`[deps] pip install ${ok ? "\u5B8C\u6210" : `\u5931\u8D25\uFF08\u9000\u51FA\u7801 ${code}\uFF09`}`);
      onProgress?.({ ...progress, percent: ok ? 100 : progress.percent, phase: ok ? "\u5B8C\u6210" : "\u5931\u8D25", done: true });
      resolve3({
        ok,
        python,
        message: ok ? `\u4F9D\u8D56\u5B89\u88C5\u5B8C\u6210\uFF08wechatauto ${target}\uFF09\u3002` : `pip install \u9000\u51FA\u7801 ${code}\u3002`
      });
    });
  });
}

// plugin-src/host/updater.ts
import { spawn as spawn3 } from "child_process";
import { createWriteStream, existsSync as existsSync7, mkdirSync as mkdirSync7, rmSync as rmSync3, readdirSync as readdirSync3, statSync as statSync6, readFileSync as readFileSync7, writeFileSync as writeFileSync7, renameSync as renameSync2 } from "fs";
import { dirname as dirname7, isAbsolute as isAbsolute2, join as join8 } from "path";
import { homedir as homedir2 } from "os";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
var GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  "User-Agent": "dsh-wechat-connecter"
};
function compareVersions(a, b) {
  const parse = (raw) => {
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
  if (!pa.pre) return 1;
  if (!pb.pre) return -1;
  return pa.pre < pb.pre ? -1 : 1;
}
async function findLatestRelease(repo, channel) {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=30`, { headers: GITHUB_HEADERS });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const list = await res.json();
  const releases = (Array.isArray(list) ? list : []).filter(
    (r) => r && !r.draft && typeof r.tag_name === "string" && r.tag_name.length > 0
  );
  let picked = channel === "stable" ? releases.find((r) => !r.prerelease) : releases[0];
  if (!picked && channel === "stable") {
    try {
      const latest = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: GITHUB_HEADERS });
      if (latest.ok) {
        const d = await latest.json();
        if (d && !d.draft && !d.prerelease && d.tag_name) picked = d;
      }
    } catch {
    }
  }
  if (!picked) return null;
  const asset = (picked.assets ?? []).find((a) => /^dsh-wechat-connecter-.*\.tgz$/.test(a.name));
  if (!asset) return null;
  return {
    repo,
    tag: picked.tag_name,
    version: String(picked.tag_name).replace(/^v/, ""),
    url: picked.html_url ?? "",
    prerelease: Boolean(picked.prerelease),
    assetName: asset.name,
    downloadUrl: asset.browser_download_url
  };
}
function resolveDshCli(execPath) {
  const candidates = [
    join8(dirname7(execPath), "resources", "runtime", "cli", "bin", "dsh.cmd"),
    join8(dirname7(execPath), "resources", "runtime", "cli", "bin", "dsh")
  ];
  for (const c of candidates) if (existsSync7(c)) return c;
  return null;
}
async function findReleaseAsset(repo, tag) {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "dsh-wechat-connecter" }
  });
  if (!res.ok) return null;
  const data = await res.json();
  const asset = (data.assets ?? []).find((a) => /^dsh-wechat-connecter-.*\.tgz$/.test(a.name));
  if (!asset) return null;
  return {
    repo,
    currentVersion: "",
    latestVersion: String(data.tag_name ?? tag).replace(/^v/, ""),
    assetName: asset.name,
    downloadUrl: asset.browser_download_url
  };
}
function updatesDir() {
  const dir = join8(homedir2(), ".dsh", "dsh-wechat-connecter", "updates");
  mkdirSync7(dir, { recursive: true });
  return dir;
}
async function downloadTgz(url, fileName, onProgress, dir = updatesDir()) {
  mkdirSync7(dir, { recursive: true });
  const dest = join8(dir, fileName);
  const part = `${dest}.part`;
  try {
    rmSync3(part, { force: true });
  } catch {
  }
  const res = await fetch(url, {
    headers: { Accept: "application/octet-stream", "User-Agent": "dsh-wechat-connecter" }
  });
  if (!res.ok || !res.body) throw new Error(`\u4E0B\u8F7D\u5931\u8D25\uFF1AHTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") ?? 0);
  let received = 0;
  let lastReport = 0;
  const source = Readable.fromWeb(res.body);
  source.on("data", (chunk) => {
    received += chunk.length;
    const now = Date.now();
    if (onProgress && (now - lastReport > 120 || received === total)) {
      lastReport = now;
      onProgress(total > 0 ? Math.min(1, received / total) : -1, received, total);
    }
  });
  await pipeline(source, createWriteStream(part));
  let size = 0;
  try {
    size = statSync6(part).size;
  } catch {
    throw new Error(`\u4E0B\u8F7D\u5B8C\u6210\u4F46\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${part}`);
  }
  if (size <= 0) throw new Error(`\u4E0B\u8F7D\u7684\u6587\u4EF6\u4E3A\u7A7A\uFF1A${part}`);
  if (total > 0 && size !== total) {
    throw new Error(`\u4E0B\u8F7D\u4E0D\u5B8C\u6574\uFF1A\u671F\u671B ${total} \u5B57\u8282\uFF0C\u5B9E\u9645 ${size} \u5B57\u8282`);
  }
  try {
    renameSync2(part, dest);
  } catch {
    try {
      rmSync3(dest, { force: true });
    } catch {
    }
    renameSync2(part, dest);
  }
  onProgress?.(1, size, total);
  return dest;
}
function installTgz(cli, profile, tgzPath, onLog) {
  return new Promise((resolve3) => {
    try {
      const stat = statSync6(tgzPath);
      if (!stat.isFile() || stat.size <= 0) {
        resolve3({ ok: false, message: `\u5B89\u88C5\u5305\u4E3A\u7A7A\uFF1A${tgzPath}` });
        return;
      }
    } catch {
      resolve3({ ok: false, message: `\u5B89\u88C5\u5305\u4E0D\u5B58\u5728\uFF1A${tgzPath}` });
      return;
    }
    const child = spawn3(`"${cli}"`, ["plugin", "--profile", profile, "add", `"${tgzPath}"`], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      shell: true
    });
    let out = "";
    const handle = (d) => {
      const t = d.toString();
      out += t;
      onLog(t.trimEnd());
    };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);
    child.on("error", (e) => resolve3({ ok: false, message: String(e) }));
    child.on("close", (code) => {
      resolve3({
        ok: code === 0,
        message: code === 0 ? "\u5B89\u88C5\u5B8C\u6210\uFF0C\u8BF7\u91CD\u542F DSH \u751F\u6548\u3002" : out.trim().slice(-400) || `\u9000\u51FA\u7801 ${code}`
      });
    });
  });
}
function repairDanglingTgzDeps(profileDir2) {
  const pkgPath = join8(profileDir2, "package.json");
  const removed = [];
  let backup = null;
  try {
    if (!existsSync7(pkgPath)) return { removed, backup };
    const raw = readFileSync7(pkgPath, "utf8");
    const pkg = JSON.parse(raw);
    for (const field of ["dependencies", "devDependencies"]) {
      const deps = pkg[field];
      if (!deps || typeof deps !== "object") continue;
      for (const [name2, spec] of Object.entries(deps)) {
        if (typeof spec !== "string") continue;
        if (!/^(file:|link:)/.test(spec)) continue;
        const target = spec.replace(/^(file:|link:)/, "");
        const abs = isAbsolute2(target) ? target : join8(profileDir2, target);
        if (existsSync7(abs)) continue;
        delete deps[name2];
        removed.push(name2);
      }
    }
    if (removed.length) {
      backup = `${pkgPath}.bak`;
      writeFileSync7(backup, raw, "utf8");
      writeFileSync7(pkgPath, JSON.stringify(pkg, null, 2), "utf8");
    }
  } catch {
  }
  return { removed, backup };
}
function currentProfile() {
  const profiles = join8(homedir2(), ".dsh", "profiles");
  try {
    const dirs = existsSync7(profiles) ? readdirSync3(profiles, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
    return dirs.includes("desktop") ? "desktop" : dirs[0] ?? "desktop";
  } catch {
    return "desktop";
  }
}
function profileDir(profile = currentProfile()) {
  return join8(homedir2(), ".dsh", "profiles", profile);
}

// plugin-src/host/memory.ts
import { appendFileSync, mkdirSync as mkdirSync8, statSync as statSync8, readFileSync as readFileSync9, writeFileSync as writeFileSync8, rmSync as rmSync4 } from "fs";
import { dirname as dirname8, join as join11 } from "path";
import { createRequire } from "module";
import { resolveDshHome } from "@deepseek-ai/dsh-home-paths";

// plugin-src/host/memory-layout.js
import { readdirSync as readdirSync4 } from "fs";
import { basename as basename2, join as join9 } from "path";
function safeMemoryName(value, fallback = "memory") {
  return String(value ?? "").replace(/[\\/:*?"<>|]/g, "_").replace(/[. ]+$/g, "").slice(0, 64) || fallback;
}
function topicDescriptor(key, text) {
  let firstTitle;
  let firstBody;
  let latestEntry;
  let fence;
  let inComment = false;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const value = line.trim();
    if (fence) {
      const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (closing?.startsWith(fence)) fence = void 0;
      continue;
    }
    if (inComment || value.startsWith("<!--")) {
      inComment = !value.includes("-->");
      continue;
    }
    fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence || !value) continue;
    const heading = /^ {0,3}(#{1,6})[ \t]+(\S.*)$/.exec(line.trimEnd());
    if (heading) {
      const [, marks, title2] = heading;
      firstTitle ??= title2;
      if (marks.length === 2 && /^\d{4}-\d{2}-\d{2}(?=$|\s|[—–])/.test(title2)) {
        latestEntry = { title: title2, body: void 0 };
      }
      continue;
    }
    firstBody ??= value;
    if (latestEntry) latestEntry.body ??= value;
  }
  const title = (latestEntry?.title ?? firstTitle ?? key).slice(0, 80);
  const summaryLine = latestEntry ? latestEntry.body : firstBody;
  const summary = summaryLine ? summaryLine.trim().replace(/^[-*>]\s*/, "").replace(/\s+/g, " ").slice(0, 240) : "\uFF08\u65E0\u6458\u8981 / no summary\uFF09";
  return { key, title, summary };
}
function normalizeMemoryTopic(value) {
  const topic = String(value ?? "").trim();
  if (!topic) return "";
  const key = safeMemoryName(topic, "topic");
  return /^(core|core\.md)$/i.test(key) ? "" : key;
}
var TOPIC_INDEX_HEADING = "## \u4E3B\u9898\u8BB0\u5FC6\u7D22\u5F15 / Topic memory index";
function renderTopicIndex(topics) {
  if (!topics.length) return "";
  const rows = topics.map(({ key, title, summary }) => `- \`${key}\` \u2014 ${title}${summary === title ? "" : `\uFF1A${summary}`}`);
  return [
    TOPIC_INDEX_HEADING,
    "\u7528 memory_read \u7684 topic \u53C2\u6570\u6309\u9700\u8BFB\u53D6\u5168\u6587 / Use memory_read(topic) for full text.",
    "",
    ...rows
  ].join("\n");
}
function stripTopicIndex(text) {
  const value = String(text ?? "");
  if (!value.includes(TOPIC_INDEX_HEADING)) return { text: value, stripped: "" };
  let fence;
  let offset = 0;
  while (offset <= value.length) {
    const newline = value.indexOf("\n", offset);
    const end = newline === -1 ? value.length : newline;
    const line = value.slice(offset, end).replace(/\r$/, "");
    if (fence) {
      const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (closing?.startsWith(fence)) fence = void 0;
    } else {
      const opened = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
      if (opened) fence = opened;
      else if (line.trim() === TOPIC_INDEX_HEADING) {
        return {
          text: value.slice(0, offset).replace(/[\s\uFEFF]+$/, ""),
          stripped: value.slice(offset)
        };
      }
    }
    if (newline === -1) break;
    offset = newline + 1;
  }
  return { text: value, stripped: "" };
}
function retainMemoryEnds(text, cap) {
  const value = String(text ?? "");
  const limit = Math.max(0, Math.floor(cap));
  if (value.length <= limit) return value;
  if (!limit) return "";
  const separator = "\n\u2026\n";
  if (limit <= separator.length) return value.slice(-limit);
  const contentCap = limit - separator.length;
  const headLength = Math.ceil(contentCap / 2);
  const tailLength = contentCap - headLength;
  return value.slice(0, headLength) + separator + (tailLength ? value.slice(-tailLength) : "");
}
function createMemoryLayout(root, readText) {
  const memoryRoot = () => typeof root === "function" ? root() : root;
  const keyOf = (scope) => safeMemoryName(scope, "global");
  const legacyFile = (scope) => join9(memoryRoot(), `${keyOf(scope)}.md`);
  const scopeDir = (scope) => join9(memoryRoot(), keyOf(scope));
  const coreFile = (scope) => join9(scopeDir(scope), "core.md");
  const topicsDir = (scope) => join9(scopeDir(scope), "topics");
  const topicFile = (scope, topic) => join9(topicsDir(scope), `${safeMemoryName(topic, "topic")}.md`);
  const listTopics = (scope) => {
    try {
      return readdirSync4(topicsDir(scope), { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md")).sort((a, b) => a.name.localeCompare(b.name, "en")).flatMap((entry) => {
        const file = join9(topicsDir(scope), entry.name);
        const text = readText(file);
        if (text === null) return [];
        const key = basename2(entry.name, ".md");
        return [{ ...topicDescriptor(key, text), file }];
      });
    } catch {
      return [];
    }
  };
  const readLayeredScope = (scope) => {
    const primary = coreFile(scope);
    const legacy = legacyFile(scope);
    const primaryText = readText(primary);
    const legacyText = primaryText === null ? readText(legacy) : null;
    const topics = listTopics(scope);
    const body = stripTopicIndex(primaryText ?? legacyText ?? "");
    return {
      exists: primaryText !== null || legacyText !== null || topics.length > 0,
      text: body.text,
      embeddedIndex: body.stripped,
      source: scope,
      file: primaryText !== null ? primary : legacyText !== null ? legacy : primary,
      topics,
      index: renderTopicIndex(topics),
      inheritedLegacy: primaryText === null && legacyText !== null
    };
  };
  const readChain = (scopes, { layered = false, topic = "" } = {}) => {
    topic = normalizeMemoryTopic(topic);
    const chain = [...new Set(scopes)];
    if (!layered) {
      for (const scope3 of chain) {
        const file = legacyFile(scope3);
        const text = readText(file);
        if (text !== null) return { exists: true, text, source: scope3, file, topics: [], index: "" };
      }
      const scope2 = chain[0] ?? "global";
      return { exists: false, text: "", source: scope2, file: legacyFile(scope2), topics: [], index: "" };
    }
    if (topic) {
      const key = safeMemoryName(topic, "topic");
      for (const scope3 of chain) {
        const file = topicFile(scope3, key);
        const text = readText(file);
        if (text !== null) return { exists: true, text, source: scope3, file, topic: key, topics: [], index: "" };
      }
      const scope2 = chain[0] ?? "global";
      return { exists: false, text: "", source: scope2, file: topicFile(scope2, key), topic: key, topics: [], index: "" };
    }
    for (const scope2 of chain) {
      const value = readLayeredScope(scope2);
      if (value.exists) return value;
    }
    const scope = chain[0] ?? "global";
    return readLayeredScope(scope);
  };
  const writeTarget = (scope, { layered = false, topic = "" } = {}) => {
    topic = normalizeMemoryTopic(topic);
    if (!layered) return { file: legacyFile(scope), legacySeed: null, topic: "" };
    if (topic) {
      const key = safeMemoryName(topic, "topic");
      return { file: topicFile(scope, key), legacySeed: null, topic: key };
    }
    return { file: coreFile(scope), legacySeed: legacyFile(scope), topic: "" };
  };
  return { coreFile, legacyFile, listTopics, readChain, readLayeredScope, scopeDir, topicFile, writeTarget };
}

// plugin-src/host/memory-graph.ts
import { existsSync as existsSync8, readdirSync as readdirSync5, readFileSync as readFileSync8, statSync as statSync7 } from "fs";
import { join as join10, posix } from "path";
function firstHeading(text) {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      const title = line.replace(/^#+\s*/, "").trim();
      if (title) return title.slice(0, 40);
      continue;
    }
    return line.slice(0, 40);
  }
  return "";
}
function extractTags(text) {
  const tags = /* @__PURE__ */ new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^#{1,6}\s/.test(line)) continue;
    const re = /(^|[\s，。；、,.;:：!！?？(（[【])#([\p{L}\p{N}_-]{1,24})/gu;
    let m;
    while (m = re.exec(line)) tags.add(m[2].toLowerCase());
  }
  return [...tags];
}
function extractLinks(text) {
  const out = [];
  const re = /\[[^\]]*\]\(([^)\s]+\.md)(?:#[^)]*)?\)/gi;
  let m;
  while (m = re.exec(text)) out.push(m[1]);
  return out;
}
function resolveLink(fromId, target) {
  const clean = target.trim().replace(/^<|>$/g, "");
  if (!clean || /^[a-z]+:\/\//i.test(clean)) return null;
  if (clean.startsWith("/")) return clean.slice(1);
  const fromDir = posix.dirname(fromId);
  const joined = posix.normalize(posix.join(fromDir, clean));
  return joined.startsWith("..") ? null : joined;
}
function sizeOf(file) {
  try {
    return statSync7(file).size;
  } catch {
    return 0;
  }
}
function mtimeOf(file) {
  try {
    return Math.round(statSync7(file).mtimeMs);
  } catch {
    return 0;
  }
}
function buildMemoryGraph(memoryRoot) {
  const nodes = [];
  const edges = [];
  const empty = { scopes: 0, files: 0, links: 0, tags: 0 };
  if (!existsSync8(memoryRoot)) {
    return { nodes, edges, dir: memoryRoot, empty: true, stats: empty };
  }
  let scopes = [];
  try {
    scopes = readdirSync5(memoryRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return { nodes, edges, dir: memoryRoot, empty: true, stats: empty };
  }
  const bodies = /* @__PURE__ */ new Map();
  const fileCount = { n: 0 };
  for (const scope of scopes) {
    const scopeDir = join10(memoryRoot, scope);
    const hubId = `scope:${scope}`;
    nodes.push({
      id: hubId,
      label: scope,
      type: "scope",
      scope,
      size: 0,
      degree: 0,
      mtime: mtimeOf(scopeDir)
    });
    const addPage = (file, id, type, labelFallback) => {
      let text = "";
      try {
        text = readFileSync8(file, "utf8");
      } catch {
        text = "";
      }
      bodies.set(id, text);
      fileCount.n += 1;
      const heading = firstHeading(text);
      nodes.push({
        id,
        label: heading || labelFallback,
        type,
        scope,
        size: sizeOf(file),
        degree: 0,
        summary: heading,
        mtime: mtimeOf(file),
        tags: extractTags(text)
      });
      edges.push({ source: hubId, target: id, kind: type === "core" ? "scope-core" : "scope-topic" });
    };
    const coreFile = join10(scopeDir, "core.md");
    if (existsSync8(coreFile)) addPage(coreFile, `${scope}/core.md`, "core", "core");
    const topicsDir = join10(scopeDir, "topics");
    if (existsSync8(topicsDir)) {
      let files = [];
      try {
        files = readdirSync5(topicsDir).filter((f) => f.toLowerCase().endsWith(".md")).sort();
      } catch {
        files = [];
      }
      for (const file of files) {
        const topic = file.replace(/\.md$/i, "");
        addPage(join10(topicsDir, file), `${scope}/topics/${file}`, "topic", topic);
      }
    }
  }
  const nodeIds = new Set(nodes.map((n) => n.id));
  const linkSeen = /* @__PURE__ */ new Set();
  let linkCount = 0;
  for (const [from, text] of bodies) {
    for (const raw of extractLinks(text)) {
      const to = resolveLink(from, raw);
      if (!to || !nodeIds.has(to) || to === from) continue;
      const key = `${from}->${to}`;
      if (linkSeen.has(key)) continue;
      linkSeen.add(key);
      edges.push({ source: from, target: to, kind: "link" });
      linkCount += 1;
    }
  }
  const byTag = /* @__PURE__ */ new Map();
  for (const n of nodes) {
    for (const tag of n.tags ?? []) {
      const list = byTag.get(tag) ?? [];
      list.push(n.id);
      byTag.set(tag, list);
    }
  }
  let tagCount = 0;
  const tagSeen = /* @__PURE__ */ new Set();
  for (const [, ids] of byTag) {
    if (ids.length < 2) continue;
    const limit = Math.min(ids.length - 1, 8);
    for (let i = 0; i < ids.length && tagCount < 400; i += 1) {
      for (let j = i + 1; j <= i + limit && j < ids.length; j += 1) {
        const key = ids[i] < ids[j] ? `${ids[i]}|${ids[j]}` : `${ids[j]}|${ids[i]}`;
        if (tagSeen.has(key) || linkSeen.has(`${ids[i]}->${ids[j]}`) || linkSeen.has(`${ids[j]}->${ids[i]}`)) continue;
        tagSeen.add(key);
        edges.push({ source: ids[i], target: ids[j], kind: "tag" });
        tagCount += 1;
      }
    }
  }
  const degree = /* @__PURE__ */ new Map();
  for (const e of edges) {
    degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
    degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
  }
  for (const n of nodes) n.degree = degree.get(n.id) ?? 0;
  return {
    nodes,
    edges,
    dir: memoryRoot,
    empty: nodes.length === 0,
    stats: { scopes: scopes.length, files: fileCount.n, links: linkCount, tags: tagCount }
  };
}

// plugin-src/host/memory.ts
var require2 = createRequire(import.meta.url);
var DEFAULT_MEMORY_CONFIG = {
  enabled: true,
  inject: true,
  layered: true,
  scopeMode: "conversation",
  injectMaxChars: 8e3,
  maxBytes: 1024 * 1024,
  order: 0.5
};
function scopeOf(getScope) {
  try {
    return getScope?.() || "global";
  } catch {
    return "global";
  }
}
function installMemory(ctx, getConfig, logger = {}, getScope) {
  const say = (s) => logger.info?.(s);
  const warn = (s) => logger.warn?.(s);
  let defineTool = null;
  try {
    defineTool = require2("@deepseek-ai/dsh-tools").defineTool;
  } catch (error) {
    warn(`[memory] dsh-tools \u4E0D\u53EF\u7528\uFF0C\u8BB0\u5FC6\u5DE5\u5177\u672A\u6CE8\u518C: ${String(error)}`);
  }
  const memoryDir = () => join11(resolveDshHome(), "dsh-wechat-connecter", "memory");
  const fileCache = /* @__PURE__ */ new Map();
  const readCached = (file) => {
    try {
      const st = statSync8(file);
      const hit = fileCache.get(file);
      if (hit && hit.mtimeMs === st.mtimeMs) return hit.text;
      const text = readFileSync9(file, "utf8");
      fileCache.set(file, { mtimeMs: st.mtimeMs, text });
      return text;
    } catch {
      return null;
    }
  };
  const layout = createMemoryLayout(memoryDir, readCached);
  const cfg = () => ({ ...DEFAULT_MEMORY_CONFIG, ...getConfig() ?? {} });
  const layered = () => cfg().layered !== false;
  const byteLen = (s) => Buffer.byteLength(s, "utf8");
  const ensureParent = (f) => {
    mkdirSync8(dirname8(f), { recursive: true });
  };
  const mode = () => cfg().scopeMode === "global" ? "global" : "conversation";
  const scopeName = () => mode() === "global" ? "global" : scopeOf(getScope);
  const scopes = () => [scopeName()];
  const target = (topic = "") => layout.writeTarget(scopeName(), { layered: layered(), topic });
  const readChain = (topic = "") => layout.readChain(scopes(), { layered: layered(), topic });
  const sectionDisposer = ctx.systemPrompt?.section?.({
    name: "soul:memory",
    order: cfg().order,
    text: (_assembly) => {
      const c = cfg();
      if (!c.enabled || !c.inject) return "";
      try {
        const { text, index } = readChain();
        if (!text && !index) return "";
        const rendered = [text, index].filter(Boolean).join("\n\n");
        const cap = c.injectMaxChars;
        if (rendered.length <= cap) return rendered;
        return retainMemoryEnds(rendered, cap) + "\n\n> \u90E8\u5206\u8BB0\u5FC6\u672A\u6CE8\u5165\uFF0C\u8BF7\u7528 memory_read \u8BFB\u53D6\u5168\u6587 / part omitted; use memory_read.";
      } catch (error) {
        warn(`[memory] \u6CE8\u5165\u5931\u8D25: ${String(error)}`);
        return "";
      }
    },
    interpolate: false
  });
  const toolDisposers = [];
  const register = (opts) => {
    try {
      const d = ctx.tools.register(defineTool(opts));
      if (typeof d === "function") toolDisposers.push(d);
    } catch (error) {
      warn(`[memory] \u6CE8\u518C\u5DE5\u5177 ${opts.name} \u5931\u8D25: ${String(error)}`);
    }
  };
  if (defineTool && ctx.tools?.register) {
    const renderText = (text) => [{ type: "text", text }];
    register({
      name: "memory_read",
      description: "\u8BFB\u53D6\u957F\u671F\u8BB0\u5FC6\u3002\u4E0D\u5E26 topic \u8BFB\u53D6\u6838\u5FC3\u8BB0\u5FC6\u4E0E\u4E3B\u9898\u7D22\u5F15\uFF1B\u5E26 topic \u8BFB\u53D6\u8BE5\u4E3B\u9898\u5168\u6587\u3002",
      parameters: { topic: { type: "string", description: "\u53EF\u9009\u4E3B\u9898 key\uFF08\u5982 work\u3001family\uFF09" } },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            exists: { type: "boolean" },
            content: { type: "string" },
            index: { type: "string" },
            scope: { type: "string" },
            topic: { type: "string" }
          }
        },
        render: (_args, value) => [
          { type: "text", text: value.exists ? value.content : "\u8BB0\u5FC6\u4E3A\u7A7A / Memory is empty." }
        ]
      },
      isConcurrencySafe: () => true,
      async execute(args) {
        const t = normalizeMemoryTopic(args?.topic);
        const { exists, text, index } = readChain(t);
        return {
          exists: Boolean(exists),
          content: text ?? "",
          index: index ?? "",
          scope: scopeName(),
          topic: t
        };
      }
    });
    register({
      name: "memory_append",
      description: "\u5411\u957F\u671F\u8BB0\u5FC6\u8FFD\u52A0\u4E00\u6761\u5E26\u65E5\u671F\u7684\u8BB0\u5F55\u3002\u53EF\u6307\u5B9A topic \u5199\u5165\u4E3B\u9898\u6587\u4EF6\u3002",
      parameters: {
        section: { type: "string", required: true, description: "\u5C0F\u8282\u6807\u9898/\u4E3B\u9898\u6982\u8981" },
        content: { type: "string", required: true, description: "\u8981\u8BB0\u4F4F\u7684\u5185\u5BB9\uFF08Markdown\uFF09" },
        topic: { type: "string", description: "\u53EF\u9009\u4E3B\u9898 key" }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            ok: { type: "boolean" },
            bytes: { type: "integer" },
            topic: { type: "string" },
            scope: { type: "string" }
          }
        },
        render: (_args, value) => renderText(value.ok ? `\u5DF2\u5199\u5165\u8BB0\u5FC6\uFF08${value.bytes} \u5B57\u8282\uFF09` : "\u5199\u5165\u5931\u8D25")
      },
      isConcurrencySafe: () => false,
      async execute(args) {
        if (!cfg().enabled) throw new Error("\u8BB0\u5FC6\u529F\u80FD\u5DF2\u5173\u95ED");
        const content = String(args?.content ?? "").trim();
        if (!content) throw new Error("memory_append: content \u4E0D\u80FD\u4E3A\u7A7A");
        const t = normalizeMemoryTopic(args?.topic);
        const d = /* @__PURE__ */ new Date();
        const p = (n) => String(n).padStart(2, "0");
        const heading = `## ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}${args?.section ? ` \u2014 ${String(args.section).trim()}` : ""}`;
        const block = `
${heading}

${content}
`;
        const dest = target(t);
        const current = readCached(dest.file) ?? "";
        const existing = layered() && !t ? stripTopicIndex(current).text : current;
        if (byteLen(existing + block) > cfg().maxBytes) {
          throw new Error("\u8BB0\u5FC6\u6587\u4EF6\u8D85\u8FC7 maxBytes \u4E0A\u9650\uFF0C\u8BF7\u5148\u7528 memory_rewrite \u6574\u7406");
        }
        ensureParent(dest.file);
        appendFileSync(dest.file, block, "utf8");
        fileCache.delete(dest.file);
        say(`\u8BB0\u5FC6\u5DF2\u8FFD\u52A0\uFF1A${dest.file}`);
        return { ok: true, bytes: byteLen(block), topic: t, scope: scopeName() };
      }
    });
    register({
      name: "memory_rewrite",
      description: "\u7528\u65B0\u5185\u5BB9\u6574\u4F53\u66FF\u6362\u8BB0\u5FC6\u6587\u4EF6\uFF08core \u6216\u6307\u5B9A topic\uFF09\uFF0C\u7528\u4E8E\u6574\u7406\u5408\u5E76\u3002",
      parameters: {
        content: { type: "string", required: true, description: "\u65B0\u7684\u5B8C\u6574 Markdown \u6B63\u6587" },
        topic: { type: "string", description: "\u53EF\u9009\u4E3B\u9898 key\uFF1B\u4E0D\u5E26\u5219\u66FF\u6362 core" }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: { ok: { type: "boolean" }, bytes: { type: "integer" }, topic: { type: "string" }, scope: { type: "string" } }
        },
        render: (_args, value) => renderText(value.ok ? `\u5DF2\u91CD\u5199\u8BB0\u5FC6\uFF08${value.bytes} \u5B57\u8282\uFF09` : "\u91CD\u5199\u5931\u8D25")
      },
      isConcurrencySafe: () => false,
      async execute(args) {
        if (!cfg().enabled) throw new Error("\u8BB0\u5FC6\u529F\u80FD\u5DF2\u5173\u95ED");
        const t = normalizeMemoryTopic(args?.topic);
        const body = layered() && !t ? stripTopicIndex(String(args?.content ?? "")).text : String(args?.content ?? "");
        if (byteLen(body) > cfg().maxBytes) throw new Error("\u5185\u5BB9\u8D85\u8FC7 maxBytes \u4E0A\u9650");
        const dest = target(t);
        ensureParent(dest.file);
        writeFileSync8(dest.file, body, "utf8");
        fileCache.delete(dest.file);
        say(`\u8BB0\u5FC6\u5DF2\u91CD\u5199\uFF1A${dest.file}`);
        return { ok: true, bytes: byteLen(body), topic: t, scope: scopeName() };
      }
    });
  }
  return {
    close() {
      try {
        sectionDisposer?.();
      } catch {
      }
      for (const d of toolDisposers) {
        try {
          d();
        } catch {
        }
      }
    },
    /** 供 RPC 查询记忆目录与大小。 */
    info() {
      return { dir: memoryDir(), layered: layered(), scopeMode: mode() };
    },
    /** 记忆图谱：nodes/edges 供前端 3D 球体渲染。 */
    graph() {
      return buildMemoryGraph(memoryDir());
    },
    /** 删除某个作用域（微信对端）的全部记忆文件。 */
    clearScope(scope) {
      try {
        const dir = layout.scopeDir(scope);
        rmSync4(dir, { recursive: true, force: true });
        for (const key of [...fileCache.keys()]) {
          if (key.startsWith(dir)) fileCache.delete(key);
        }
        return true;
      } catch {
        return false;
      }
    }
  };
}

// plugin-src/host/moments-tools.ts
import { createRequire as createRequire2 } from "module";
var require3 = createRequire2(import.meta.url);
function installMomentsTools(ctx, deps) {
  let defineTool = null;
  try {
    defineTool = require3("@deepseek-ai/dsh-tools").defineTool;
  } catch {
    deps.log("warn", "[moments] dsh-tools \u4E0D\u53EF\u7528\uFF0C\u670B\u53CB\u5708\u5DE5\u5177\u672A\u6CE8\u518C");
  }
  if (!defineTool || !ctx.tools?.register) return () => {
  };
  const disposers = [];
  const register = (opts) => {
    try {
      const d = ctx.tools.register(defineTool(opts));
      if (typeof d === "function") disposers.push(d);
    } catch (error) {
      deps.log("warn", `[moments] \u6CE8\u518C\u5DE5\u5177 ${opts.name} \u5931\u8D25: ${String(error)}`);
    }
  };
  const renderText = (text) => [{ type: "text", text }];
  const notRunning = () => deps.bridge.status !== "running";
  const disabled = () => !deps.getEnabled();
  register({
    name: "wechat_moments_read",
    description: "\u8BFB\u53D6\u5FAE\u4FE1\u670B\u53CB\u5708\u6700\u65B0\u52A8\u6001\uFF08\u672C\u5730\u7F13\u5B58\uFF0C\u65E0\u9700\u6253\u5F00\u754C\u9762\uFF09\u3002\u8FD4\u56DE\u6BCF\u6761\u52A8\u6001\u7684 id\u3001\u53D1\u5E03\u8005\u3001\u6B63\u6587\u3001\u5A92\u4F53\u7C7B\u578B\uFF08\u56FE\u7247/\u89C6\u9891\uFF09\u3001\u662F\u5426\u81EA\u5DF1\u53D1\u7684\u3002",
    parameters: {
      limit: { type: "number", description: "\u6700\u591A\u8FD4\u56DE\u6761\u6570\uFF0C\u9ED8\u8BA4 20\uFF0C\u8303\u56F4 1-50" }
    },
    output: {
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          count: { type: "integer" },
          moments: { type: "string" }
        }
      },
      render: (_args, value) => renderText(value.moments || "\u6CA1\u6709\u8BFB\u5230\u670B\u53CB\u5708\u52A8\u6001\u3002")
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      if (disabled()) throw new Error("\u670B\u53CB\u5708\u529F\u80FD\u5DF2\u5173\u95ED\uFF0C\u53EF\u5728\u8BBE\u7F6E\u91CC\u5F00\u542F");
      if (notRunning()) throw new Error("\u5FAE\u4FE1\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BFB\u670B\u53CB\u5708");
      const limit = Math.max(1, Math.min(50, Number(args?.limit ?? 20) || 20));
      const evt = await deps.bridge.request({ type: "moments_list", limit });
      if (!evt) throw new Error("\u8BFB\u670B\u53CB\u5708\u8D85\u65F6");
      if (evt.error) throw new Error(`\u8BFB\u670B\u53CB\u5708\u5931\u8D25\uFF1A${evt.error}`);
      const moments = evt.data ?? [];
      const lines = moments.map((m, i) => {
        const meta = [m.own ? "\u81EA\u5DF1" : "", m.likedByMe ? "\u5DF2\u8D5E" : "\u672A\u8D5E"].filter(Boolean).join("\u3001");
        const text = String(m.text || "").replace(/\s+/g, " ").trim().slice(0, 120);
        const media = String(m.mediaHint || "").trim();
        const body = text || (media ? `[${media}]` : "\uFF08\u65E0\u6B63\u6587\uFF09");
        const mediaTag = text && media ? `[${media}] ` : "";
        return `${i + 1}. [id:${m.id}] ${m.nickname}${meta ? `\uFF08${meta}\uFF09` : ""}\uFF1A${mediaTag}${body}`;
      });
      return {
        count: moments.length,
        moments: moments.length ? lines.join("\n") : "\uFF08\u670B\u53CB\u5708\u4E3A\u7A7A\uFF09"
      };
    }
  });
  register({
    name: "wechat_moments_comment",
    description: "\u8BC4\u8BBA\u5FAE\u4FE1\u670B\u53CB\u5708\u67D0\u6761\u52A8\u6001\uFF08\u9700\u5FAE\u4FE1\u7A97\u53E3\u5728\u524D\u53F0\uFF09\u3002\u4F18\u5148\u7528 read \u8FD4\u56DE\u7684 id \u5B9A\u4F4D\uFF08\u652F\u6301\u7EAF\u56FE\u7247/\u89C6\u9891\u52A8\u6001\uFF09\uFF1B\u4E5F\u53EF\u7528\u6635\u79F0+\u6B63\u6587\u7247\u6BB5\u3002",
    parameters: {
      nickname: { type: "string", description: "\u53D1\u5E03\u8005\u6635\u79F0\uFF08id \u5B9A\u4F4D\u65F6\u53EF\u7701\u7565\uFF09" },
      keyword: { type: "string", description: "\u52A8\u6001\u6B63\u6587\u7247\u6BB5\uFF08\u6709\u6587\u5B57\u7684\u52A8\u6001\u7528\uFF1B\u7EAF\u5A92\u4F53\u52A8\u6001\u7701\u7565\uFF09" },
      momentId: { type: "string", description: "\u52A8\u6001 id\uFF08\u6765\u81EA wechat_moments_read\uFF0C\u7EAF\u56FE\u7247/\u89C6\u9891\u52A8\u6001\u5FC5\u586B\uFF09" },
      content: { type: "string", required: true, description: "\u8BC4\u8BBA\u5185\u5BB9" }
    },
    output: {
      schema: { type: "object", additionalProperties: false, properties: { ok: { type: "boolean" }, message: { type: "string" } } },
      render: (_args, value) => renderText(value.message)
    },
    isConcurrencySafe: () => false,
    async execute(args) {
      if (disabled()) throw new Error("\u670B\u53CB\u5708\u529F\u80FD\u5DF2\u5173\u95ED\uFF0C\u53EF\u5728\u8BBE\u7F6E\u91CC\u5F00\u542F");
      if (notRunning()) throw new Error("\u5FAE\u4FE1\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BC4\u8BBA");
      const evt = await deps.bridge.request({
        type: "moments_interact",
        publisher: String(args?.nickname ?? ""),
        keyword: String(args?.keyword ?? ""),
        momentId: String(args?.momentId ?? ""),
        action: "comment",
        content: String(args?.content ?? "")
      }, 6e4);
      if (!evt) throw new Error("\u670B\u53CB\u5708\u4E92\u52A8\u8D85\u65F6");
      const result = String(evt.interaction ?? "interaction_failed");
      if (result !== "ok") {
        const msgs = {
          target_not_found: "\u6CA1\u627E\u5230\u90A3\u6761\u52A8\u6001",
          target_mismatch: "\u5B9A\u4F4D\u5230\u7684\u52A8\u6001\u4E0E\u76EE\u6807\u4E0D\u7B26\uFF0C\u5DF2\u653E\u5F03",
          target_ambiguous: "\u8FD9\u6761\u52A8\u6001\u4E0E\u5176\u4ED6\u540C\u7279\u5F81\u52A8\u6001\u65E0\u6CD5\u533A\u5206\uFF0C\u4E3A\u907F\u514D\u70B9\u9519\u5DF2\u653E\u5F03\u3002\u53EF\u5148\u628A\u670B\u53CB\u5708\u5F80\u4E0B\u7FFB\u4E00\u5C4F\u518D\u91CD\u8BD5\uFF0C\u6216\u6539\u7528\u5E26\u6B63\u6587\u7684\u52A8\u6001\u3002",
          interaction_failed: "\u8BC4\u8BBA\u6267\u884C\u5931\u8D25\uFF08\u53EF\u80FD\u5FAE\u4FE1\u6CA1\u5728\u524D\u53F0\uFF09"
        };
        throw new Error(msgs[result] ?? `\u8BC4\u8BBA\u5931\u8D25\uFF1A${result}`);
      }
      return { ok: true, message: "\u5DF2\u8BC4\u8BBA" };
    }
  });
  return () => {
    for (const d of disposers) {
      try {
        d();
      } catch {
      }
    }
  };
}

// plugin-src/host/care.ts
function parseClock2(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec((s ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}
function parseWindow(s) {
  const parts = (s ?? "").split("-");
  if (parts.length !== 2) return null;
  const a = parseClock2(parts[0]);
  const b = parseClock2(parts[1]);
  if (a === null || b === null) return null;
  return [a, b];
}
function inWindow2(minutesOfDay, [start, end]) {
  if (start <= end) return minutesOfDay >= start && minutesOfDay <= end;
  return minutesOfDay >= start || minutesOfDay <= end;
}
function stableJitter(lastSentTs, jitterMinutes) {
  if (!jitterMinutes) return 0;
  let x = Math.abs(Math.floor(Number(lastSentTs) || 0)) % 2147483647;
  x = (x ^ 2654435769) >>> 0;
  x = Math.imul(x ^ x >>> 15, 2246822507) >>> 0;
  x = Math.imul(x ^ x >>> 13, 3266489909) >>> 0;
  x = (x ^ x >>> 16) >>> 0;
  const span = jitterMinutes * 2;
  return x % (span + 1) - jitterMinutes;
}
function careDue(config, opts = {}) {
  const now = opts.now ?? Date.now();
  const lastSentTs = opts.lastSentTs ?? 0;
  const sentToday = opts.sentToday ?? 0;
  if (!config.enabled) return { due: false, reason: "disabled", gapMinutes: null, waitMinutes: null, sentToday, maxPerDay: config.maxPerDay, now: "" };
  const d = new Date(now);
  const minutesOfDay = d.getHours() * 60 + d.getMinutes();
  const windows = (config.windows?.length ? config.windows : ["09:00-23:00"]).map(parseWindow).filter((w) => w !== null);
  const activeWindows = windows.length ? windows : [parseWindow("09:00-23:00")];
  const fmt = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (!activeWindows.some((w) => inWindow2(minutesOfDay, w))) {
    return { due: false, reason: "out_of_window", gapMinutes: null, waitMinutes: null, sentToday, maxPerDay: config.maxPerDay, now: fmt };
  }
  if (sentToday >= config.maxPerDay) {
    return { due: false, reason: "daily_limit", gapMinutes: null, waitMinutes: null, sentToday, maxPerDay: config.maxPerDay, now: fmt };
  }
  const everyMs = Math.max(1, config.everyMinutes) * 6e4;
  const jitterMs = stableJitter(lastSentTs, Math.max(0, config.jitterMinutes)) * 6e4;
  const interval = Math.max(6e4, everyMs + jitterMs);
  const elapsed = lastSentTs > 0 ? now - lastSentTs : Infinity;
  const waitMinutes = lastSentTs > 0 ? Math.max(0, Math.ceil((interval - elapsed) / 6e4)) : 0;
  if (lastSentTs > 0 && elapsed < interval) {
    return { due: false, reason: "too_soon", gapMinutes: Math.round(elapsed / 6e4), waitMinutes, sentToday, maxPerDay: config.maxPerDay, now: fmt };
  }
  return { due: true, reason: "due", gapMinutes: lastSentTs ? Math.round(elapsed / 6e4) : null, waitMinutes: 0, sentToday, maxPerDay: config.maxPerDay, now: fmt };
}

// plugin-src/host/index.ts
var require4 = createRequire3(import.meta.url);
var PLUGIN_VERSION = require4("../package.json").version ?? "0.0.0";
var name = "dsh-wechat-connecter";
var inject = ["connection", "sessionTitle", "systemPrompt", "tools", "credentials"];
var Config = z.object({
  enabled: z.boolean().default(false),
  autoStart: z.boolean().default(false),
  sendMode: z.union([z.const("front"), z.const("bg"), z.const("auto")]).default("auto"),
  pythonPath: z.string().default(""),
  pollInterval: z.number().default(0.5),
  botName: z.string().default(""),
  account: z.string().default(""),
  ownerPeerId: z.string().default(""),
  agentPreset: z.string().default(""),
  workspace: z.string().default(""),
  scheduledDelivery: z.boolean().default(true),
  autoRenameTitle: z.boolean().default(true),
  voiceRecognition: z.boolean().default(true),
  voice: z.object({
    enabled: z.boolean().default(true),
    baseUrl: z.string().default(""),
    provider: z.union([z.const("deepseek"), z.const("openai")]).default("deepseek"),
    model: z.string().default(""),
    apiKey: z.string().default(""),
    timeoutSec: z.number().default(90),
    maxSeconds: z.number().default(120)
  }).default({ enabled: true, baseUrl: "", provider: "deepseek", model: "", apiKey: "", timeoutSec: 90, maxSeconds: 120 }),
  memory: z.object({
    enabled: z.boolean().default(true),
    inject: z.boolean().default(true),
    layered: z.boolean().default(true),
    scopeMode: z.union([z.const("conversation"), z.const("global")]).default("conversation"),
    injectMaxChars: z.number().default(8e3),
    maxBytes: z.number().default(1024 * 1024),
    order: z.number().default(0.5)
  }).default({
    enabled: true,
    inject: true,
    layered: true,
    scopeMode: "conversation",
    injectMaxChars: 8e3,
    maxBytes: 1024 * 1024,
    order: 0.5
  }),
  model: z.object({
    provider: z.string().default(""),
    model: z.string().default("")
  }).default({ provider: "", model: "" }),
  media: z.object({
    sendImages: z.boolean().default(true)
  }).default({ sendImages: true }),
  care: z.object({
    enabled: z.boolean().default(false),
    windows: z.array(z.string()).default(["09:00-23:00"]),
    everyMinutes: z.number().default(90),
    pollMinutes: z.number().default(10),
    jitterMinutes: z.number().default(25),
    maxPerDay: z.number().default(6),
    quietAfterMinutes: z.number().default(20),
    readMoments: z.boolean().default(true),
    readMomentsLimit: z.number().default(3),
    targets: z.array(z.string()).default([])
  }).default({ enabled: false, windows: ["09:00-23:00"], everyMinutes: 90, pollMinutes: 10, jitterMinutes: 25, maxPerDay: 6, quietAfterMinutes: 20, readMoments: true, readMomentsLimit: 3, targets: [] }),
  moments: z.object({
    enabled: z.boolean().default(true),
    autoRead: z.boolean().default(false),
    readIntervalMin: z.number().default(30)
  }).default({ enabled: true, autoRead: false, readIntervalMin: 30 }),
  private: z.object({
    enabled: z.boolean().default(true),
    replyStrategy: z.union([z.const("always"), z.const("mention")]).default("always"),
    triggerWords: z.array(z.string()).default([]),
    timestamp: z.boolean().default(true)
  }).default({ enabled: true, replyStrategy: "always", triggerWords: [], timestamp: true }),
  group: z.object({
    enabled: z.boolean().default(true),
    requireAt: z.boolean().default(true),
    triggerWords: z.array(z.string()).default([]),
    topicContinuation: z.boolean().default(false),
    batchMaxWaitMs: z.number().default(5e3),
    probability: z.number().default(0),
    cooldownSec: z.number().default(120),
    maxPerMinute: z.number().default(0),
    followUpMinutes: z.number().default(0),
    antiInterrupt: z.boolean().default(true),
    silenceMinutes: z.number().default(0),
    coldStart: z.object({
      enabled: z.boolean().default(false),
      idleMinutes: z.number().default(60),
      window: z.string().default("09:00-23:00"),
      minGapMinutes: z.number().default(120),
      maxPerDay: z.number().default(2)
    }).default({ enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2 }),
    perGroup: z.dict(z.any()).default({})
  }).default({
    enabled: true,
    requireAt: true,
    triggerWords: [],
    topicContinuation: false,
    batchMaxWaitMs: 5e3,
    probability: 0,
    cooldownSec: 120,
    maxPerMinute: 0,
    followUpMinutes: 0,
    antiInterrupt: true,
    silenceMinutes: 0,
    coldStart: { enabled: false, idleMinutes: 60, window: "09:00-23:00", minGapMinutes: 120, maxPerDay: 2 },
    perGroup: {}
  }),
  humanize: z.object({
    splitLongReply: z.boolean().default(true),
    maxBubbleChars: z.number().default(120),
    stripTrailingPunct: z.boolean().default(true),
    dedupeRepeat: z.boolean().default(true),
    bubbleGapMs: z.number().default(400),
    typingDelay: z.boolean().default(true),
    typingDelayPerCharMs: z.number().default(60),
    typingDelayMaxMs: z.number().default(1e4),
    mergeWindowMs: z.number().default(1500)
  }).default({
    splitLongReply: true,
    maxBubbleChars: 120,
    stripTrailingPunct: true,
    dedupeRepeat: true,
    bubbleGapMs: 400,
    typingDelay: true,
    typingDelayPerCharMs: 60,
    typingDelayMaxMs: 1e4,
    mergeWindowMs: 1500
  }),
  persona: z.object({
    active: z.string().default("\u5C0F\u9CB8"),
    cards: z.dict(z.string(), z.string()).default({})
  }).default({ active: "\u5C0F\u9CB8", cards: {} }),
  peers: z.dict(z.any()).default({}),
  github: z.object({
    repo: z.string().default("SunshnX/dsh-wechat-connecter"),
    checkUpdate: z.boolean().default(false)
  }).default({ repo: "SunshnX/dsh-wechat-connecter", checkUpdate: false })
}).volatile();
function apply(ctx, _config) {
  const logger = (ctx.logger ? ctx.logger(name) : null) ?? console;
  const dataDir = join12(resolveDshHome2(), name);
  const defaultWorkspaceDir = join12(dataDir, "workspace");
  mkdirSync9(dataDir, { recursive: true });
  mkdirSync9(defaultWorkspaceDir, { recursive: true });
  const store = createConfigStore(dataDir);
  const sessionMap = createSessionMapStore(dataDir);
  initLore(dataDir);
  try {
    const migrated = migrateLegacyLore(store.config);
    if (migrated > 0) {
      store.patch({ persona: { ...store.config.persona, cards: {} } });
      logger.info(`[${name}] \u5DF2\u628A\u4EBA\u8BBE\u4ECE config.json \u8FC1\u79FB\u4E3A ${migrated} \u4E2A .md \u6587\u4EF6`);
    }
  } catch (error) {
    logger.warn(`[${name}] \u4EBA\u8BBE\u6587\u4EF6\u8FC1\u79FB\u5931\u8D25: ${String(error)}`);
  }
  const peerScope = new AsyncLocalStorage();
  let memoryHandle = null;
  function refreshMemory() {
    try {
      memoryHandle?.close();
      memoryHandle = installMemory(ctx, () => {
        const mem = store.config.memory;
        const peer = peerScope.getStore();
        if (peer && !resolvePeerPolicy(store.config, peer).memoryEnabled) {
          return { ...mem, enabled: false };
        }
        return mem;
      }, {
        info: (s) => logger.info?.(s),
        warn: (s) => logger.warn?.(s)
      }, () => peerScope.getStore() ?? "global");
    } catch (error) {
      logger.warn(`[${name}] \u8BB0\u5FC6\u529F\u80FD\u521D\u59CB\u5316\u5931\u8D25\uFF08\u5DF2\u9694\u79BB\uFF09: ${String(error)}`);
      memoryHandle = null;
    }
  }
  refreshMemory();
  function workspaceStatus() {
    const st = evaluateWorkspace(store.config.workspace ?? "", defaultWorkspaceDir);
    if (st.fallback) {
      diagOnce(
        `workspace-invalid:${st.configured}:${st.reason}`,
        "warn",
        `\u914D\u7F6E\u7684\u5DE5\u4F5C\u533A\u65E0\u6548\uFF08${st.reason}\uFF1A${st.configured}\uFF09\uFF0C\u5DF2\u56DE\u9000\u9ED8\u8BA4\u5DE5\u4F5C\u533A\uFF1A${st.effective}`
      );
    }
    return st;
  }
  function resolveWorkspace() {
    return workspaceStatus().effective;
  }
  function workspaceInfoValue() {
    const st = workspaceStatus();
    return {
      custom: (store.config.workspace ?? "").trim(),
      effective: st.effective,
      default: defaultWorkspaceDir,
      configuredValid: st.configuredValid,
      fallback: st.fallback,
      reason: st.reason
    };
  }
  const bridge = new BridgeProcess(store.config);
  const handles = /* @__PURE__ */ new Map();
  const peerQueues = /* @__PURE__ */ new Map();
  const inFlightPeers = /* @__PURE__ */ new Set();
  const lastReplied = /* @__PURE__ */ new Map();
  const pendingBatches = /* @__PURE__ */ new Map();
  let depsInstalling = false;
  let depsResult = null;
  let depsProgress = null;
  let upgradeResult = null;
  let updating = false;
  let updateResult = null;
  let updateProgress = null;
  let careLastSentTs = 0;
  let careSentDay = "";
  let careSentToday = 0;
  const careStateFile = join12(dataDir, "care-state.json");
  function loadCareState() {
    try {
      if (!existsSync9(careStateFile)) return;
      const j = JSON.parse(readFileSync10(careStateFile, "utf8"));
      if (Number.isFinite(Number(j?.lastSentTs))) careLastSentTs = Number(j.lastSentTs);
      if (Number.isFinite(Number(j?.sentToday))) careSentToday = Number(j.sentToday);
      if (typeof j?.day === "string") careSentDay = j.day;
      log(
        "info",
        `\u5DF2\u6062\u590D\u4E3B\u52A8\u5173\u5FC3\u72B6\u6001\uFF08${careSentDay || "\u672A\u77E5\u65E5\u671F"} \u5DF2\u53D1 ${careSentToday} \u6B21\uFF0C\u4E0A\u6B21 ${careLastSentTs ? new Date(careLastSentTs).toLocaleString("zh-CN") : "\u4ECE\u672A"}\uFF09`
      );
    } catch (error) {
      logger.warn(`[${name}] \u8BFB\u53D6 care-state \u5931\u8D25: ${String(error)}`);
    }
  }
  function saveCareState() {
    try {
      writeFileSync9(
        careStateFile,
        JSON.stringify({ day: careSentDay, sentToday: careSentToday, lastSentTs: careLastSentTs }),
        "utf8"
      );
    } catch (error) {
      logger.warn(`[${name}] \u5199\u5165 care-state \u5931\u8D25: ${String(error)}`);
    }
  }
  let careLastReason = "";
  const log = (level, text) => bridge.log(level, text);
  const diagSeen = /* @__PURE__ */ new Set();
  function diagOnce(key, level, text) {
    if (diagSeen.has(key)) return;
    diagSeen.add(key);
    log(level, text);
  }
  const truncate = (text, max = 120) => text.length > max ? `${text.slice(0, max)}\u2026` : text;
  const groupStates = /* @__PURE__ */ new Map();
  const groupStateFile = join12(dataDir, "group-state.json");
  const groupSeenInbound = /* @__PURE__ */ new Set();
  const groupLastSpeaker = /* @__PURE__ */ new Map();
  function loadGroupStates() {
    try {
      if (!existsSync9(groupStateFile)) return;
      const raw = JSON.parse(readFileSync10(groupStateFile, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [peer, value] of Object.entries(raw)) {
          groupStates.set(peer, normalizeGroupState(value));
        }
      }
    } catch (error) {
      logger.warn(`[${name}] \u8BFB\u53D6 group-state \u5931\u8D25: ${String(error)}`);
    }
  }
  function saveGroupStates() {
    try {
      const obj = {};
      for (const [peer, state] of groupStates) obj[peer] = state;
      writeFileSync9(groupStateFile, JSON.stringify(obj), "utf8");
    } catch (error) {
      logger.warn(`[${name}] \u5199\u5165 group-state \u5931\u8D25: ${String(error)}`);
    }
  }
  function groupStateOf(peer) {
    let state = groupStates.get(peer);
    if (!state) {
      state = emptyGroupState();
      groupStates.set(peer, state);
    }
    return state;
  }
  loadGroupStates();
  const MAX_SEND_TASKS = 40;
  const sendTasksFile = join12(dataDir, "send-tasks.json");
  const sendTasks = [];
  const pendingSends = /* @__PURE__ */ new Map();
  function loadSendTasks() {
    try {
      if (!existsSync9(sendTasksFile)) return;
      const raw = JSON.parse(readFileSync10(sendTasksFile, "utf8"));
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === "object" && item.id) sendTasks.push(item);
        }
        if (sendTasks.length > MAX_SEND_TASKS) sendTasks.splice(0, sendTasks.length - MAX_SEND_TASKS);
      }
    } catch (error) {
      logger.warn(`[${name}] \u8BFB\u53D6 send-tasks \u5931\u8D25: ${String(error)}`);
    }
  }
  function saveSendTasks() {
    try {
      writeFileSync9(sendTasksFile, JSON.stringify(sendTasks.slice(-MAX_SEND_TASKS)), "utf8");
    } catch (error) {
      logger.warn(`[${name}] \u5199\u5165 send-tasks \u5931\u8D25: ${String(error)}`);
    }
  }
  function pushSendTask(task) {
    sendTasks.push(task);
    if (sendTasks.length > MAX_SEND_TASKS) sendTasks.splice(0, sendTasks.length - MAX_SEND_TASKS);
    saveSendTasks();
  }
  function findSendTask(id) {
    return sendTasks.find((t) => t.id === id);
  }
  function updateSendTask(id, patch) {
    const task = findSendTask(id);
    if (!task) return void 0;
    Object.assign(task, patch);
    saveSendTasks();
    return task;
  }
  function previewText(text, max = 40) {
    const t = String(text ?? "").replace(/\s+/g, " ").trim();
    return t.length > max ? `${t.slice(0, max)}\u2026` : t;
  }
  function receiptLabel(receipt) {
    switch (receipt) {
      case "confirmed":
        return "\u5DF2\u786E\u8BA4";
      case "sent":
        return "\u5DF2\u53D1\u9001";
      case "unconfirmed":
        return "\u5F85\u6838\u5BF9";
      case "failed":
        return "\u5931\u8D25";
      default:
        return String(receipt ?? "\u672A\u77E5");
    }
  }
  loadSendTasks();
  bridge.onSendResult = (result) => {
    const resolver = result.attemptId ? pendingSends.get(result.attemptId) : void 0;
    if (resolver) {
      pendingSends.delete(result.attemptId);
      resolver(result);
      return;
    }
    log("debug", `\u6536\u5230\u8FDF\u5230/\u672A\u77E5\u7684\u53D1\u9001\u56DE\u6267 attempt=${result.attemptId || "?"} receipt=${result.receipt} stage=${result.stage}`);
  };
  async function sendOneWithReceipt(peer, text) {
    if (bridge.status !== "running") {
      return { attemptId: "", who: peer, ok: false, receipt: "failed", stage: "bridge-unavailable", detail: "\u6865\u63A5\u672A\u8FD0\u884C", elapsedMs: 0 };
    }
    const attemptId = `s${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const started = Date.now();
    return await new Promise((resolve3) => {
      const timer = setTimeout(() => {
        if (pendingSends.delete(attemptId)) {
          resolve3({ attemptId, who: peer, ok: false, receipt: "unconfirmed", stage: "no-bridge-result", detail: "\u7B49\u5F85\u6865\u63A5\u53D1\u9001\u7ED3\u679C\u8D85\u65F6", elapsedMs: Date.now() - started });
        }
      }, 9e4);
      pendingSends.set(attemptId, (res) => {
        clearTimeout(timer);
        resolve3(res);
      });
      const ok = bridge.sendText(peer, text, store.config.sendMode, attemptId);
      if (!ok) {
        clearTimeout(timer);
        pendingSends.delete(attemptId);
        resolve3({ attemptId, who: peer, ok: false, receipt: "failed", stage: "bridge-send-failed", detail: "\u65E0\u6CD5\u5199\u5165\u6865\u63A5\u8FDB\u7A0B", elapsedMs: Date.now() - started });
      }
    });
  }
  function aggregateReceipt(results) {
    const rank = { confirmed: 0, sent: 1, unconfirmed: 2, failed: 3 };
    let worst = results.length ? results[0].receipt : "failed";
    for (const r of results) {
      if (rank[r.receipt] > rank[worst]) worst = r.receipt;
    }
    return worst;
  }
  const momentsDispose = installMomentsTools(ctx, {
    bridge: { get status() {
      return bridge.status;
    }, request: (cmd, t) => bridge.request(cmd, t) },
    log: (level, text) => log(level, text),
    getEnabled: () => {
      if (store.config.moments?.enabled === false) return false;
      const peer = peerScope.getStore();
      if (peer && !resolvePeerPolicy(store.config, peer).momentsEnabled) return false;
      return true;
    }
  });
  function findSystemPrompt(agentCtx) {
    const sources = [
      ["agentCtx.systemPrompt", () => agentCtx?.systemPrompt],
      ["agentCtx.get(systemPrompt)", () => agentCtx?.get?.("systemPrompt")],
      ["ctx.get(systemPrompt)", () => ctx.get?.("systemPrompt")],
      ["ctx.systemPrompt", () => ctx.systemPrompt]
    ];
    for (const [from, pick] of sources) {
      try {
        const sp = pick();
        if (sp && typeof sp.section === "function") return { sp, from };
      } catch {
      }
    }
    return null;
  }
  const personaSectionDisposers = /* @__PURE__ */ new WeakMap();
  const personaTextCache = /* @__PURE__ */ new WeakMap();
  function ensurePersonaSection(agentCtx) {
    if (!agentCtx) return;
    const found = findSystemPrompt(agentCtx);
    if (!found) return;
    const prev = personaSectionDisposers.get(agentCtx);
    if (prev) {
      try {
        prev();
      } catch {
      }
      personaSectionDisposers.delete(agentCtx);
    }
    const text = activePersonaText(store.config);
    if (!text) return;
    try {
      const disposers = [];
      disposers.push(
        found.sp.section({
          name: PERSONA_SECTION_NAME,
          order: PERSONA_SECTION_ORDER,
          text,
          complete: false,
          interpolate: false
        })
      );
      disposers.push(
        found.sp.section({
          name: "harness:identity",
          order: -1e3,
          text: "",
          complete: false,
          interpolate: false
        })
      );
      personaSectionDisposers.set(agentCtx, () => {
        for (const d of disposers) {
          try {
            if (typeof d === "function") d();
          } catch {
          }
        }
      });
      if (personaTextCache.get(agentCtx) !== text) {
        personaTextCache.set(agentCtx, text);
        log(
          "info",
          `\u4EBA\u8BBE\u5DF2\u6CE8\u5165\uFF08${text.length} \u5B57\uFF0C\u6BB5 ${PERSONA_SECTION_NAME}\uFF0Ccomplete=false\uFF0C\u6765\u6E90 ${found.from}\uFF09`
        );
      }
    } catch (error) {
      logger.warn(`[${name}] \u4EBA\u8BBE\u6CE8\u5165\u5F02\u5E38\uFF08\u5DF2\u9694\u79BB\uFF09: ${String(error)}`);
    }
  }
  const setup = async (agentCtx) => {
    const presetId = String(store.config.agentPreset ?? "").trim();
    if (presetId) {
      try {
        const presets = ctx.get?.("agentPresets");
        if (presets?.mount) {
          const mounted = await presets.mount(agentCtx, presetId);
          log("info", `\u5DF2\u4E3A\u4F1A\u8BDD\u6302\u8F7D Agent \u9884\u8BBE\uFF1A${mounted?.id ?? presetId}`);
        } else {
          log("warn", `\u914D\u7F6E\u4E86 Agent \u9884\u8BBE\u300C${presetId}\u300D\uFF0C\u4F46\u5F53\u524D DSH \u6CA1\u6709 agentPresets \u670D\u52A1\uFF08\u9700 0.3+\uFF09\uFF0C\u5DF2\u5FFD\u7565`);
        }
      } catch (error) {
        logger.warn(`[${name}] \u6302\u8F7D Agent \u9884\u8BBE\u300C${presetId}\u300D\u5931\u8D25: ${String(error)}`);
        log("warn", `\u6302\u8F7D Agent \u9884\u8BBE\u300C${presetId}\u300D\u5931\u8D25\uFF1A${String(error)}`);
      }
    }
    const found = findSystemPrompt(agentCtx);
    if (!found) {
      logger.warn(`[${name}] systemPrompt \u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u8DF3\u8FC7\u4EBA\u8BBE/\u4E16\u754C\u4E66\u6CE8\u5165`);
      return;
    }
    ensurePersonaSection(agentCtx);
    try {
      agentCtx.on?.("agent/pre-step", async (_payload, next) => {
        ensurePersonaSection(agentCtx);
        return typeof next === "function" ? await next() : void 0;
      });
    } catch (error) {
      logger.warn(`[${name}] \u6CE8\u518C agent/pre-step \u4EBA\u8BBE\u94A9\u5B50\u5931\u8D25: ${String(error)}`);
    }
    try {
      const wb = worldbookSection(store.config);
      if (wb) {
        found.sp.section(wb);
        log("info", `\u4E16\u754C\u4E66\u5E38\u9A7B\u6761\u76EE\u5DF2\u6CE8\u5165\uFF08\u6BB5 ${wb.name}\uFF09`);
      }
    } catch (error) {
      logger.warn(`[${name}] \u4E16\u754C\u4E66\u6CE8\u5165\u5F02\u5E38\uFF08\u5DF2\u9694\u79BB\uFF09: ${String(error)}`);
    }
  };
  function agentOptions() {
    const picked = store.config.model;
    if (picked?.provider && picked?.model) {
      return { provider: picked.provider, model: picked.model };
    }
    try {
      const defaults = ctx.get("agentDefaultModel");
      const sel = defaults?.currentSelection?.();
      if (sel && sel.provider && sel.model) {
        return {
          provider: sel.provider,
          model: sel.model,
          ...sel.reasoningEffort === void 0 ? {} : { reasoningEffort: String(sel.reasoningEffort) }
        };
      }
    } catch (error) {
      logger.warn(`[${name}] \u8BFB\u53D6\u9ED8\u8BA4\u6A21\u578B\u5931\u8D25: ${String(error)}`);
    }
    return void 0;
  }
  const TITLE_PREFIX = "\u5FAE\u4FE1 \xB7 ";
  function currentSessionTitle(session) {
    try {
      const events = typeof session?.snapshotEvents === "function" ? session.snapshotEvents() : session?.events;
      if (!Array.isArray(events)) return "";
      for (let i = events.length - 1; i >= 0; i -= 1) {
        const ev = events[i];
        if (ev?.type === "session/title" && typeof ev?.data?.title === "string") {
          return ev.data.title;
        }
      }
    } catch {
    }
    return "";
  }
  function applySessionTitle(agent, peer, peerType, displayName) {
    if (!store.config.autoRenameTitle) return;
    try {
      const session = agent?.session;
      if (!session) return;
      const raw = String(displayName || "").trim();
      const label = raw && raw !== peer ? raw : peerType === "group" ? "\u5FAE\u4FE1\u7FA4" : "\u5FAE\u4FE1\u597D\u53CB";
      const title = `${TITLE_PREFIX}${label}`.slice(0, 80);
      if (currentSessionTitle(session) === title) return;
      const titleSvc = ctx.sessionTitle;
      if (titleSvc && typeof titleSvc.rename === "function") {
        titleSvc.rename(session, title);
      } else if (typeof session.append === "function") {
        session.append("session/title", {
          title,
          messageSeqs: [],
          source: { kind: "user" }
        });
      } else {
        return;
      }
      log("info", `\u4F1A\u8BDD\u6807\u9898\uFF1A${title}`);
    } catch (error) {
      logger.warn(`[${name}] \u8BBE\u7F6E\u4F1A\u8BDD\u6807\u9898\u5931\u8D25 (${peer}): ${String(error)}`);
    }
  }
  async function getOrCreateAgent(peer, peerType, displayName) {
    const agents = ctx.get("agents");
    const options = agentOptions();
    const existing = sessionMap.get(peer);
    if (existing) {
      const live = agents.get(existing.sessionId);
      if (live) {
        sessionMap.touch(peer);
        ensurePersonaSection(live?.ctx ?? live);
        return live;
      }
      try {
        const handle2 = await agents.resume({
          resumeSessionId: existing.sessionId,
          agentOptions: options,
          setup
        });
        handles.set(peer, handle2);
        ensurePersonaSection(handle2.agent?.ctx ?? handle2.agent);
        return handle2.agent;
      } catch (error) {
        logger.warn(`[${name}] resume ${peer} \u5931\u8D25\uFF0C\u5C06\u65B0\u5EFA\u4F1A\u8BDD: ${String(error)}`);
        sessionMap.remove(peer);
      }
    }
    const sessionId = randomUUID();
    const cwd = resolveWorkspace();
    mkdirSync9(cwd, { recursive: true });
    const handle = await agents.create({
      sessionId,
      meta: { cwd },
      agentOptions: options,
      setup
    });
    sessionMap.set(peer, { sessionId, peerType, displayName, lastSeen: Date.now() });
    handles.set(peer, handle);
    ensurePersonaSection(handle.agent?.ctx ?? handle.agent);
    return handle.agent;
  }
  function isSkipReply(text) {
    const t = String(text ?? "").trim();
    if (!t) return false;
    const bare = t.replace(/[（）()\[\]【】{}<>《》"'“”‘’\s。．.!！?？,，;；:：~～—\-]/g, "");
    if (/^(跳过|跳過|略过|略過|暂不|暫不|暂不打扰|不打扰|不发言|沉默|不用了|先不说)$/.test(bare)) return true;
    if (bare.length <= 6 && /(跳过|跳过这轮|略过)/.test(bare)) return true;
    return false;
  }
  function assistantTexts(agent) {
    const pickText = (content) => (content ?? []).filter((b) => b?.type === "text").map((b) => b.text).join("\n").trim();
    try {
      const messages = agent?.session?.deriveMessages?.() ?? [];
      if (Array.isArray(messages) && messages.length) {
        const out = [];
        for (const m of messages) {
          if (m?.role !== "assistant") continue;
          const text = pickText(m.content);
          if (text) out.push(text);
        }
        if (out.length) return out;
      }
    } catch {
    }
    try {
      const events = agent?.session?.snapshotEvents?.() ?? [];
      const out = [];
      for (const e of events) {
        if (e?.type !== "assistant/message") continue;
        const text = pickText(e?.data?.message?.content);
        if (text) out.push(text);
      }
      return out;
    } catch {
      return [];
    }
  }
  function extractLastAssistantText(agent) {
    const all = assistantTexts(agent);
    return all[all.length - 1] ?? "";
  }
  function assistantCount(agent) {
    return assistantTexts(agent).length;
  }
  function withTimeout(promise, ms) {
    return new Promise((resolve3, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), ms);
      promise.then(
        (v) => {
          clearTimeout(timer);
          resolve3(v);
        },
        (e) => {
          clearTimeout(timer);
          reject(e);
        }
      );
    });
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function formatMomentTime(ts) {
    if (!ts) return "\u65F6\u95F4\u672A\u77E5";
    const d = new Date(ts * 1e3);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  async function fetchImageAsDataUrl(url) {
    try {
      if (!/^https?:\/\//i.test(url)) return null;
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 1e4);
      const res = await fetch(url, { signal: ac.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const type = String(res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!type.startsWith("image/")) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0 || buf.length > 2 * 1024 * 1024) return null;
      return { mediaType: type, data: buf.toString("base64") };
    } catch {
      return null;
    }
  }
  function detectImageMediaType(data) {
    if (data.length >= 8 && data[0] === 137 && data[1] === 80 && data[2] === 78 && data[3] === 71) return "image/png";
    if (data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255) return "image/jpeg";
    if (data.length >= 6) {
      const sig = data.subarray(0, 6).toString("ascii");
      if (sig === "GIF87a" || sig === "GIF89a") return "image/gif";
    }
    if (data.length >= 12 && data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
    if (data.length >= 2 && data[0] === 66 && data[1] === 77) return "image/bmp";
    return null;
  }
  function localImageAsDataUrl(path) {
    try {
      if (!path || !existsSync9(path)) return null;
      const stat = statSync9(path);
      if (!stat.isFile() || stat.size <= 0 || stat.size > 8 * 1024 * 1024) return null;
      const buf = readFileSync10(path);
      const mediaType = detectImageMediaType(buf);
      if (!mediaType) return null;
      return { mediaType, data: buf.toString("base64") };
    } catch {
      return null;
    }
  }
  async function toImageBlock(img) {
    try {
      const store2 = ctx.get?.("attachments") ?? ctx.attachments;
      if (!store2?.saveImages) {
        log("warn", "DSH \u672A\u63D0\u4F9B attachments \u670D\u52A1\uFF0C\u56FE\u7247\u6539\u4E3A\u6587\u5B57\u5360\u4F4D");
        return null;
      }
      const bytes = Buffer.from(img.data, "base64");
      if (!bytes.length) return null;
      const refs = await store2.saveImages([{
        data: new Uint8Array(bytes),
        mediaType: img.mediaType,
        name: img.name ?? "image.jpg"
      }]);
      const ref = Array.isArray(refs) ? refs[0] : null;
      if (!ref) return null;
      return { type: "image", attachment: ref };
    } catch (error) {
      log("warn", `\u56FE\u7247\u8F6C\u9644\u4EF6\u5931\u8D25\uFF1A${String(error)}`);
      return null;
    }
  }
  async function sendBubbles(peer, replyText, inboundText, tag = "\u56DE\u590D", opts = {}) {
    const bubbles = humanizeReply(store.config, replyText, inboundText);
    const startedAt = Date.now();
    let taskId = opts.taskId;
    if (bubbles.length === 0) {
      log("warn", `${tag} ${peer}\uFF1A\u62DF\u4EBA\u5316\u540E\u6CA1\u6709\u53EF\u53D1\u9001\u5185\u5BB9\uFF08\u539F\u6587 ${replyText.length} \u5B57\uFF09\uFF0C\u672A\u53D1\u9001`);
      const existing = taskId ? findSendTask(taskId) : void 0;
      if (taskId) {
        updateSendTask(taskId, {
          state: "failed",
          receipt: "failed",
          stage: "humanize-empty",
          detail: `\u62DF\u4EBA\u5316\u540E\u6CA1\u6709\u53EF\u53D1\u9001\u5185\u5BB9\uFF08\u539F\u6587 ${replyText.length} \u5B57\uFF09`,
          doneAt: Date.now(),
          elapsedMs: Date.now() - (existing?.startedAt ?? startedAt)
        });
      }
      return;
    }
    if (!taskId) {
      taskId = `t${startedAt}_${Math.random().toString(36).slice(2, 8)}`;
      pushSendTask({
        id: taskId,
        peer,
        peerName: sessionMap.get(peer)?.displayName ?? "",
        kind: opts.kind ?? "reply",
        startedAt,
        state: "sending",
        textPreview: previewText(bubbles.join(" / ")),
        textLength: bubbles.join("").length,
        bubbles: bubbles.length
      });
    } else {
      updateSendTask(taskId, {
        state: "sending",
        kind: opts.kind ?? findSendTask(taskId)?.kind ?? "reply",
        bubbles: bubbles.length,
        textPreview: previewText(bubbles.join(" / ")),
        textLength: bubbles.join("").length
      });
    }
    const results = [];
    for (const bubble of bubbles) {
      if (store.config.humanize.typingDelay) {
        const chars = [...bubble].length;
        const delay = Math.min(
          chars * store.config.humanize.typingDelayPerCharMs,
          store.config.humanize.typingDelayMaxMs
        );
        if (delay > 0) await sleep(delay);
      }
      const result = await sendOneWithReceipt(peer, bubble);
      results.push(result);
      if (result.ok) {
        log("info", `${tag} ${peer}\uFF1A${truncate(bubble)}\uFF08${receiptLabel(result.receipt)}${result.stage ? ` \xB7 ${result.stage}` : ""}\uFF09`);
      } else if (result.receipt === "unconfirmed") {
        log("warn", `${tag} ${peer}\uFF1A\u53D1\u9001\u7ED3\u679C\u5F85\u6838\u5BF9\uFF08${result.stage}${result.detail ? `\uFF1A${result.detail}` : ""}\uFF09\u2014 \u8BF7\u5148\u770B\u5FAE\u4FE1\u539F\u4F1A\u8BDD\uFF0C\u4E0D\u8981\u91CD\u590D\u70B9\u53D1\u9001\uFF1B${truncate(bubble)}`);
      } else {
        log("error", `${tag} ${peer}\uFF1A\u53D1\u9001\u5931\u8D25\uFF08${result.stage}${result.detail ? `\uFF1A${result.detail}` : ""}\uFF09\u2014 ${truncate(bubble)}`);
      }
      if (result.receipt === "unconfirmed" || result.receipt === "failed") {
        break;
      }
      if (store.config.humanize.bubbleGapMs > 0) await sleep(store.config.humanize.bubbleGapMs);
    }
    const receipt = aggregateReceipt(results);
    const doneAt = Date.now();
    const last = results[results.length - 1];
    updateSendTask(taskId, {
      state: receipt,
      receipt,
      stage: last?.stage ?? "none",
      detail: results.filter((r) => r.detail).map((r) => r.detail).join("; ").slice(0, 200),
      doneAt,
      elapsedMs: doneAt - startedAt
    });
    if (receipt === "confirmed" || receipt === "sent") {
      lastReplied.set(peer, Date.now());
      sessionMap.touch(peer);
    } else {
      log("warn", `${tag} ${peer}\uFF1A\u672A\u5168\u90E8\u53D1\u51FA\uFF08${receiptLabel(receipt)}\uFF09\uFF0C\u4E0D\u81EA\u52A8\u91CD\u53D1\uFF1B\u8BF7\u5728\u300C\u53D1\u9001\u8BB0\u5F55\u300D\u67E5\u770B\u5E76\u6838\u5BF9\u5FAE\u4FE1\u539F\u4F1A\u8BDD`);
    }
  }
  function carePollMs() {
    const raw = Number(store.config.care?.pollMinutes);
    const minutes = Number.isFinite(raw) && raw > 0 ? raw : 10;
    return Math.max(1, Math.min(1440, Math.floor(minutes))) * 6e4;
  }
  function careTargets() {
    const peers = sessionMap.list().map((s) => s.peer);
    const whitelist = (store.config.care?.targets ?? []).map((t) => t.trim()).filter(Boolean);
    if (!whitelist.length) return peers;
    return peers.filter((p) => whitelist.some((w) => p === w || p.includes(w) || w.includes(p)));
  }
  async function careFire(peer, force = false) {
    try {
      if (inFlightPeers.has(peer) && !force) {
        log("debug", `\u4E3B\u52A8\u642D\u8BDD\u8DF3\u8FC7 ${peer}\uFF1A\u8BE5\u4F1A\u8BDD\u6B63\u5728\u5904\u7406\u6D88\u606F`);
        return;
      }
      const peerType = peer.endsWith("@chatroom") ? "group" : "contact";
      const displayName = sessionMap.list().find((s) => s.peer === peer)?.binding.displayName ?? "";
      const agent = await getOrCreateAgent(peer, peerType, displayName);
      const before = assistantCount(agent);
      const nowStamp = (() => {
        const d = /* @__PURE__ */ new Date();
        const p = (n) => String(n).padStart(2, "0");
        const week = ["\u65E5", "\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D"][d.getDay()];
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}\uFF08\u5468${week}\uFF09`;
      })();
      const prompt = peerType === "group" ? `[\u4E3B\u52A8\u642D\u8BDD] \u73B0\u5728\u662F ${nowStamp}\u3002\u8FD9\u662F\u4E3B\u52A8\u5173\u5FC3\u7FA4\u804A\u7684\u65F6\u673A\u3002\u4F60\u53EF\u4EE5\u9009\u62E9\u53D1\u4E00\u53E5\u81EA\u7136\u7684\u5173\u5FC3/\u95EE\u5019\uFF0C\u6216\u51B3\u5B9A\u6682\u4E0D\u53D1\u8A00\uFF08\u76F4\u63A5\u56DE\u590D\u300C(\u8DF3\u8FC7)\u300D\u5373\u53EF\uFF09\u3002\u82E5\u51B3\u5B9A\u53D1\u8A00\uFF0C\u8BF7\u53D1\u4E00\u6761\u7B80\u77ED\u81EA\u7136\u7684\u7FA4\u804A\u6D88\u606F\uFF0C\u95EE\u5019\u8BED\u8981\u7B26\u5408\u5F53\u524D\u65F6\u6BB5\u3002` : `[\u4E3B\u52A8\u642D\u8BDD] \u73B0\u5728\u662F ${nowStamp}\u3002\u8FD9\u662F\u4E3B\u52A8\u5173\u5FC3\u5BF9\u65B9\u7684\u597D\u65F6\u673A\u3002\u4F60\u53EF\u4EE5\u9009\u62E9\u53D1\u4E00\u53E5\u81EA\u7136\u7684\u95EE\u5019\u6216\u5173\u5FC3\uFF08\u7ED3\u5408\u4F60\u4EEC\u6700\u8FD1\u7684\u804A\u5929\uFF09\uFF0C\u6216\u51B3\u5B9A\u6682\u4E0D\u6253\u6270\uFF08\u76F4\u63A5\u56DE\u590D\u300C(\u8DF3\u8FC7)\u300D\u5373\u53EF\uFF09\u3002\u95EE\u5019\u8BED\u8981\u7B26\u5408\u5F53\u524D\u65F6\u6BB5\uFF08\u6E05\u6668/\u4E0A\u5348/\u5348\u540E/\u508D\u665A/\u6DF1\u591C\uFF09\uFF0C\u4E0D\u8981\u51FA\u73B0\u65F6\u95F4\u9519\u4F4D\u7684\u8BF4\u6CD5\u3002`;
      let momentText = "";
      let momentImage = null;
      if (store.config.care?.readMoments !== false && store.config.moments?.enabled !== false && bridge.status === "running") {
        try {
          const evt = await bridge.request({ type: "moments_list", limit: 12, withMedia: true }, 2e4);
          const items = Array.isArray(evt?.data) ? evt.data : [];
          const hasBody = (m) => Boolean(String(m?.text || "").trim() || String(m?.mediaHint || "").trim());
          const others = items.filter((m) => !m.own && hasBody(m));
          const own = displayName ? others.filter((m) => String(m.nickname || "").trim() === displayName) : [];
          const latest = (own.length ? own : others)[0];
          if (latest) {
            const when = latest.create_time ? formatMomentTime(Number(latest.create_time)) : "\u65F6\u95F4\u672A\u77E5";
            const bodyText = String(latest.text || "").replace(/\s+/g, " ").trim().slice(0, 60) || `[${latest.mediaHint || "\u56FE\u7247\u6216\u89C6\u9891"}]`;
            momentText = `

\u3010\u5BF9\u65B9\u6700\u65B0\u7684\u670B\u53CB\u5708\u3011
${latest.nickname} \xB7 ${when}
${bodyText}
\uFF08\u60F3\u63A5\u8BDD\u9898\u5C31\u81EA\u7136\u63D0\u4E00\u53E5\uFF0C\u522B\u786C\u51D1\uFF1B\u4E0D\u60F3\u63D0\u5C31\u5FFD\u7565\u8FD9\u6BB5\u3002\uFF09`;
            const firstUrl = String((latest.mediaUrls ?? [])[0] ?? "");
            if (firstUrl) momentImage = await fetchImageAsDataUrl(firstUrl);
          }
          log("debug", `\u4E3B\u52A8\u642D\u8BDD\u8BFB\u53D6\u670B\u53CB\u5708\uFF1A${latest ? `\u53D6\u5230\u6700\u65B0\u4E00\u6761\uFF08${latest.nickname}\uFF09` : "\u6CA1\u6709\u53EF\u7528\u52A8\u6001"}${momentImage ? "\uFF0C\u542B 1 \u5F20\u56FE\u7247" : ""}`);
        } catch (error) {
          log("debug", `\u4E3B\u52A8\u642D\u8BDD\u8BFB\u53D6\u670B\u53CB\u5708\u5931\u8D25\uFF1A${String(error)}`);
        }
      }
      const finalPrompt = prompt + momentText;
      await peerScope.run(peer, async () => {
        const imageBlock = momentImage ? await toImageBlock(momentImage) : null;
        const content = [{ type: "text", text: finalPrompt }];
        if (imageBlock) content.push(imageBlock);
        agent.followup({
          id: randomUUID(),
          role: "user",
          content,
          source: { kind: "user" }
        });
        return withTimeout(agent.whenIdle(), 12e4);
      }).catch(() => {
        logger.warn(`[${name}] \u4E3B\u52A8\u642D\u8BDD ${peer} \u7B49\u5F85\u8D85\u65F6\uFF0C\u8DF3\u8FC7`);
      });
      let waited = 0;
      while (assistantCount(agent) <= before && waited < 15e3) {
        await sleep(300);
        waited += 300;
      }
      if (assistantCount(agent) <= before) {
        log("warn", `\u4E3B\u52A8\u642D\u8BDD ${peer}\uFF1A\u6A21\u578B\u6CA1\u6709\u4EA7\u751F\u65B0\u56DE\u590D\uFF08\u7B49\u5F85 ${waited}ms \u540E\u4ECD\u672A\u5199\u5165\u4F1A\u8BDD\uFF0C\u53EF\u80FD\u662F followup \u672A\u88AB\u5904\u7406\uFF09`);
        return;
      }
      const replyText = extractLastAssistantText(agent);
      if (!replyText) {
        log("warn", `\u4E3B\u52A8\u642D\u8BDD ${peer}\uFF1A\u53D6\u5230\u4E86\u65B0 assistant \u6D88\u606F\u4F46\u6B63\u6587\u4E3A\u7A7A`);
        return;
      }
      if (isSkipReply(replyText)) {
        log("info", `\u4E3B\u52A8\u642D\u8BDD ${peer}\uFF1A\u6A21\u578B\u9009\u62E9\u8DF3\u8FC7\uFF08${truncate(replyText, 40)}\uFF09`);
        return;
      }
      await sendBubbles(peer, replyText, "", force ? "\u4E3B\u52A8\u642D\u8BDD(\u6D4B\u8BD5)" : "\u4E3B\u52A8\u642D\u8BDD", { kind: "care" });
      if (!force) {
        careLastSentTs = Date.now();
        careSentToday += 1;
        saveCareState();
      }
      logger.info(`[${name}] \u4E3B\u52A8\u642D\u8BDD${force ? "(\u6D4B\u8BD5)" : ""} ${peer}\uFF1A${truncate(replyText)}`);
    } catch (error) {
      logger.warn(`[${name}] \u4E3B\u52A8\u642D\u8BDD\u5F02\u5E38: ${String(error)}`);
    }
  }
  async function careTick() {
    try {
      if (!store.config.care?.enabled) return;
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      if (careSentDay !== day) {
        careSentDay = day;
        careSentToday = 0;
        saveCareState();
      }
      const decision = careDue(store.config.care, { lastSentTs: careLastSentTs, sentToday: careSentToday, now });
      if (!decision.due) {
        if (careLastReason !== decision.reason) {
          careLastReason = decision.reason;
          const reasonText = {
            disabled: "\u4E3B\u52A8\u5173\u5FC3\u672A\u542F\u7528",
            out_of_window: "\u4E0D\u5728\u5141\u8BB8\u7684\u65F6\u95F4\u7A97\u5185",
            daily_limit: "\u5DF2\u8FBE\u4ECA\u65E5\u4E0A\u9650",
            too_soon: "\u8DDD\u4E0A\u6B21\u642D\u8BDD\u8FD8\u592A\u8FD1",
            due: "\u5DF2\u5230\u671F"
          };
          log(
            "debug",
            `\u4E3B\u52A8\u642D\u8BDD\u672A\u89E6\u53D1\uFF1A${reasonText[decision.reason] ?? decision.reason}\uFF08\u4ECA\u65E5 ${decision.sentToday}/${decision.maxPerDay}\uFF0C\u8DDD\u4E0A\u6B21 ${decision.gapMinutes === null ? "\u4ECE\u672A\u53D1\u8FC7" : decision.gapMinutes + " \u5206\u949F"}\uFF0C\u5F53\u524D ${decision.now}\uFF09`
          );
        }
        return;
      }
      careLastReason = "";
      const quietMs = Math.max(0, store.config.care.quietAfterMinutes ?? 20) * 6e4;
      const targets = careTargets();
      if (targets.length === 0) {
        log("warn", `\u4E3B\u52A8\u642D\u8BDD\u6CA1\u6709\u53EF\u7528\u76EE\u6807\uFF1A\u8FD8\u6CA1\u6709\u4EFB\u4F55\u5FAE\u4FE1\u5BF9\u7AEF\u7ED1\u5B9A\u5230\u4F1A\u8BDD\uFF08\u5148\u6536\u53D1\u4E00\u6761\u6D88\u606F\uFF09`);
        return;
      }
      const candidate = targets.find((peer) => {
        if (inFlightPeers.has(peer)) return false;
        if (resolvePeerPolicy(store.config, peer).paused) return false;
        const last = lastReplied.get(peer) ?? 0;
        return now - last > quietMs;
      });
      if (!candidate) {
        log("debug", `\u4E3B\u52A8\u642D\u8BDD\u6682\u7F13\uFF1A${targets.length} \u4E2A\u76EE\u6807\u90FD\u5728\u5B89\u9759\u671F\u5185\uFF08${store.config.care.quietAfterMinutes ?? 20} \u5206\u949F\u5185\u6709\u8FC7\u4E92\u52A8\uFF09`);
        return;
      }
      await careFire(candidate);
    } catch (error) {
      logger.warn(`[${name}] \u4E3B\u52A8\u642D\u8BDD\u5FAA\u73AF\u5F02\u5E38: ${String(error)}`);
    }
  }
  let careTimer = null;
  function scheduleCare() {
    if (careTimer) clearInterval(careTimer);
    careTimer = null;
    if (!store.config.care?.enabled) return;
    careTimer = setInterval(() => {
      void careTick();
    }, carePollMs());
  }
  scheduleCare();
  setTimeout(() => {
    void careTick();
  }, 6e4);
  if (store.config.care?.enabled) {
    log(
      "info",
      `\u4E3B\u52A8\u5173\u5FC3\u5DF2\u542F\u7528\uFF1A\u6BCF ${store.config.care.everyMinutes} \u5206\u949F\u5224\u5B9A\u4E00\u6B21\uFF08\u8F6E\u8BE2\u95F4\u9694 ${Math.round(carePollMs() / 6e4)} \u5206\u949F\uFF0C\xB1${store.config.care.jitterMinutes} \u6296\u52A8\uFF0C\u6BCF\u65E5\u4E0A\u9650 ${store.config.care.maxPerDay}\uFF0C\u65F6\u95F4\u7A97 ${(store.config.care.windows ?? []).join(" / ") || "\u5168\u5929"}\uFF09`
    );
  } else {
    log("info", "\u4E3B\u52A8\u5173\u5FC3\u672A\u542F\u7528");
  }
  let coldStartTimer = null;
  const coldStartLastReason = /* @__PURE__ */ new Map();
  function hasColdStartEnabled() {
    const g = store.config.group;
    if (g?.coldStart?.enabled) return true;
    return Object.values(g?.perGroup ?? {}).some((r) => Boolean(r?.coldStart?.enabled));
  }
  async function coldStartFire(peer) {
    try {
      const nowStamp = (() => {
        const d = /* @__PURE__ */ new Date();
        const p = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
      })();
      const binding = sessionMap.list().find((s) => s.peer === peer)?.binding;
      const displayName = binding?.displayName ?? "";
      const agent = await getOrCreateAgent(peer, "group", displayName);
      const before = assistantCount(agent);
      const idle = effectiveGroupRule(store.config, peer).coldStart.idleMinutes;
      const prompt = `[\u51B7\u573A\u5F00\u8BDD\u9898] \u73B0\u5728\u662F ${nowStamp}\u3002\u8FD9\u4E2A\u7FA4\u5DF2\u7ECF\u5B89\u9759\u4E86\u5927\u7EA6 ${idle} \u5206\u949F\u3002\u8BF7\u6309\u4F60\u7684\u4EBA\u8BBE\uFF0C\u50CF\u7FA4\u91CC\u6709\u4EBA\u81EA\u7136\u60F3\u8D77\u4EC0\u4E48\u4E00\u6837\u5F00\u4E2A\u8BDD\u9898\u6216\u8BF4\u53E5\u8BDD\uFF1B\u4E5F\u53EF\u4EE5\u51B3\u5B9A\u4E0D\u53D1\u8A00\uFF08\u76F4\u63A5\u56DE\u590D\u300C(\u8DF3\u8FC7)\u300D\u5373\u53EF\uFF09\u3002\u53EA\u53D1\u7B80\u77ED\u81EA\u7136\u7684\u4E00\u4E24\u53E5\uFF0C\u4E0D\u8981\u63D0\u300C\u51B7\u573A\u300D\u300C\u5F00\u8BDD\u9898\u300D\u300C\u5F88\u4E45\u6CA1\u8BF4\u8BDD\u300D\u8FD9\u7C7B\u5143\u8BDD\uFF0C\u4E5F\u4E0D\u8981\u590D\u8FF0\u4EE5\u524D\u7684\u804A\u5929\u5185\u5BB9\u3002`;
      await peerScope.run(peer, async () => {
        agent.followup({
          id: randomUUID(),
          role: "user",
          content: [{ type: "text", text: prompt }],
          source: { kind: "user" }
        });
        return withTimeout(agent.whenIdle(), 12e4);
      }).catch(() => {
        logger.warn(`[${name}] \u51B7\u573A\u5F00\u8BDD\u9898 ${peer} \u7B49\u5F85\u8D85\u65F6\uFF0C\u8DF3\u8FC7`);
      });
      let waited = 0;
      while (assistantCount(agent) <= before && waited < 15e3) {
        await sleep(300);
        waited += 300;
      }
      if (assistantCount(agent) <= before) {
        log("warn", `\u51B7\u573A\u5F00\u8BDD\u9898 ${peer}\uFF1A\u6A21\u578B\u6CA1\u6709\u4EA7\u751F\u65B0\u56DE\u590D\uFF08\u7B49\u5F85 ${waited}ms\uFF09`);
        return;
      }
      const replyText = extractLastAssistantText(agent);
      if (!replyText) return;
      if (isSkipReply(replyText)) {
        log("info", `\u51B7\u573A\u5F00\u8BDD\u9898 ${peer}\uFF1A\u6A21\u578B\u9009\u62E9\u8DF3\u8FC7`);
        return;
      }
      await sendBubbles(peer, replyText, "", "\u51B7\u573A\u5F00\u8BDD\u9898", { kind: "coldStart" });
    } catch (error) {
      logger.warn(`[${name}] \u51B7\u573A\u5F00\u8BDD\u9898\u5F02\u5E38 ${peer}: ${String(error)}`);
    }
  }
  async function coldStartTick() {
    try {
      const now = Date.now();
      const day = localDayKey(now);
      const groups = sessionMap.list().filter((s) => s.binding?.peerType === "group" || s.peer.endsWith("@chatroom"));
      for (const g of groups) {
        const peer = g.peer;
        if (resolvePeerPolicy(store.config, peer).paused) continue;
        const rule = effectiveGroupRule(store.config, peer);
        const cs = rule.coldStart;
        if (!cs?.enabled) continue;
        const st = groupStateOf(peer);
        if (st.coldStartDay !== day) {
          st.coldStartDay = day;
          st.coldStartCount = 0;
          saveGroupStates();
        }
        const decision = coldStartDue({
          enabled: Boolean(cs.enabled),
          idleMinutes: cs.idleMinutes,
          window: cs.window,
          minGapMinutes: cs.minGapMinutes,
          maxPerDay: cs.maxPerDay,
          seenInbound: groupSeenInbound.has(peer),
          lastInboundAt: st.lastInboundAt,
          lastColdStartAt: st.coldStartLastAt,
          countToday: st.coldStartCount,
          now
        });
        if (!decision.due) {
          if (coldStartLastReason.get(peer) !== decision.reason) {
            coldStartLastReason.set(peer, decision.reason);
            if (decision.reason !== "not-seen-inbound") {
              log("debug", `\u51B7\u573A\u5F00\u8BDD\u9898\u672A\u89E6\u53D1\uFF08${peer}\uFF09\uFF1A${decision.reason}`);
            }
          }
          continue;
        }
        if (inFlightPeers.has(peer)) continue;
        coldStartLastReason.delete(peer);
        st.coldStartLastAt = now;
        st.coldStartCount += 1;
        st.coldStartDay = day;
        saveGroupStates();
        log("info", `\u51B7\u573A\u5F00\u8BDD\u9898\u89E6\u53D1 ${peer}\uFF1A\u7FA4\u5DF2\u5B89\u9759\u7EA6 ${Math.round((now - st.lastInboundAt) / 6e4)} \u5206\u949F`);
        await coldStartFire(peer);
      }
    } catch (error) {
      logger.warn(`[${name}] \u51B7\u573A\u68C0\u67E5\u5F02\u5E38: ${String(error)}`);
    }
  }
  function scheduleColdStart() {
    if (coldStartTimer) clearInterval(coldStartTimer);
    coldStartTimer = null;
    if (!hasColdStartEnabled()) return;
    coldStartTimer = setInterval(() => {
      void coldStartTick();
    }, 6e4);
  }
  scheduleColdStart();
  const momentsSeenIds = /* @__PURE__ */ new Set();
  let momentsBaseline = false;
  let momentsTimer = null;
  function momentsIntervalMs() {
    const min = Math.max(5, store.config.moments?.readIntervalMin ?? 30);
    return min * 60 * 1e3;
  }
  function scheduleMoments() {
    if (momentsTimer) clearInterval(momentsTimer);
    momentsTimer = null;
    if (!store.config.moments?.enabled) return;
    if (!store.config.moments.autoRead) return;
    const ms = momentsIntervalMs();
    momentsTimer = setInterval(() => {
      void momentsTick();
    }, ms);
    setTimeout(() => {
      void momentsTick();
    }, 6e4);
  }
  async function momentsTick() {
    try {
      const cfg = store.config.moments;
      if (!cfg?.enabled) return;
      if (!cfg.autoRead) return;
      if (bridge.status !== "running") return;
      const evt = await bridge.request({ type: "moments_list", limit: 30 });
      if (!evt || evt.error || !Array.isArray(evt.data)) return;
      const items = evt.data;
      const fresh = items.filter((m) => {
        const id = String(m.id ?? "");
        if (!id || momentsSeenIds.has(id)) return false;
        return true;
      });
      const newItems = momentsBaseline ? fresh : [];
      for (const m of fresh) momentsSeenIds.add(String(m.id ?? ""));
      momentsBaseline = true;
      if (!newItems.length) return;
      if (cfg.autoRead) {
        const lines = newItems.map(
          (m) => `[id:${m.id}] ${m.nickname}\uFF1A${String(m.text || "").slice(0, 80) || (m.mediaHint || "\uFF08\u7EAF\u5A92\u4F53\u52A8\u6001\uFF09")}`
        ).join("\n");
        const peer = sessionMap.list()[0]?.peer;
        if (!peer) return;
        const peerType = peer.endsWith("@chatroom") ? "group" : "contact";
        const displayName = sessionMap.list().find((s) => s.peer === peer)?.binding.displayName ?? "";
        const agent = await getOrCreateAgent(peer, peerType, displayName);
        await peerScope.run(peer, () => {
          agent.followup({
            id: randomUUID(),
            role: "user",
            content: [{ type: "text", text: `[\u670B\u53CB\u5708\u52A8\u6001] \u4EE5\u4E0B\u597D\u53CB\u53D1\u4E86\u65B0\u52A8\u6001\uFF1A
${lines}

\u5982\u679C\u60F3\u8BC4\u8BBA\uFF0C\u7528 wechat_moments_comment\uFF08\u53D1\u5E03\u8005\u6635\u79F0 + \u6B63\u6587\u7247\u6BB5\u5B9A\u4F4D\uFF09\u3002\u4E0D\u60F3\u7406\u4F1A\u5C31\u5FFD\u7565\u3002` }],
            source: { kind: "user" }
          });
          return withTimeout(agent.whenIdle(), 12e4);
        }).catch(() => void 0);
      }
    } catch (error) {
      logger.warn(`[${name}] \u670B\u53CB\u5708\u81EA\u52A8\u5FAA\u73AF\u5F02\u5E38: ${String(error)}`);
    }
  }
  loadCareState();
  scheduleMoments();
  const scheduleTurns = /* @__PURE__ */ new Map();
  const scheduleAnswers = /* @__PURE__ */ new Map();
  const openTurns = /* @__PURE__ */ new Map();
  function peerOfSession(sessionId) {
    for (const { peer, binding } of sessionMap.list()) {
      if (binding.sessionId === sessionId) return peer;
    }
    return void 0;
  }
  function onSessionEvent(session, event) {
    if (!store.config.scheduledDelivery) return;
    const type = event?.type;
    if (type !== "turn/start" && type !== "user/message" && type !== "assistant/message" && type !== "turn/end") {
      return;
    }
    try {
      const sessionId = String(session?.id ?? "");
      if (!sessionId) {
        diagOnce("evt-no-session", "warn", `\u6536\u5230 ${type} \u4E8B\u4EF6\u4F46\u62FF\u4E0D\u5230 session.id\uFF0C\u4E8B\u4EF6\u53C2\u6570\u7ED3\u6784\u53EF\u80FD\u5DF2\u53D8\u5316`);
        return;
      }
      const peer = peerOfSession(sessionId);
      if (!peer) {
        diagOnce(`evt-no-peer:${sessionId}`, "debug", `\u5B9A\u65F6\u6295\u9012\uFF1A\u4F1A\u8BDD ${sessionId.slice(0, 8)}\u2026 \u672A\u7ED1\u5B9A\u5FAE\u4FE1\u5BF9\u7AEF\uFF0C\u8DF3\u8FC7`);
        return;
      }
      const data = event?.data ?? {};
      if (type === "turn/start") {
        const turn2 = Number(data?.turn);
        if (Number.isFinite(turn2)) openTurns.set(sessionId, turn2);
        return;
      }
      if (type === "user/message") {
        const kind = data?.source?.kind;
        if (kind !== "schedule") {
          diagOnce(`evt-kind:${String(kind)}`, "debug", `\u6536\u5230 user/message\uFF08source.kind=${String(kind)}\uFF09\uFF0C\u4E0D\u662F\u5B9A\u65F6\u4EFB\u52A1\uFF0C\u4E0D\u6295\u9012`);
          return;
        }
        const turn2 = Number(data?.turn ?? openTurns.get(sessionId));
        if (!Number.isFinite(turn2)) {
          log("warn", `\u5B9A\u65F6\u6295\u9012\uFF1A\u68C0\u6D4B\u5230 schedule \u6D88\u606F\u4F46\u62FF\u4E0D\u5230 turn\uFF08${peer}\uFF09\uFF0C\u8DF3\u8FC7`);
          return;
        }
        let set2 = scheduleTurns.get(sessionId);
        if (!set2) {
          set2 = /* @__PURE__ */ new Set();
          scheduleTurns.set(sessionId, set2);
        }
        set2.add(turn2);
        log("info", `\u68C0\u6D4B\u5230\u5B9A\u65F6\u4EFB\u52A1\u89E6\u53D1\uFF08${peer}\uFF09\uFF0C\u7B49\u5F85 agent \u56DE\u590D\u2026`);
        return;
      }
      if (type === "assistant/message") {
        const turn2 = Number(data?.turn);
        if (!scheduleTurns.get(sessionId)?.has(turn2)) return;
        const text2 = (data?.message?.content ?? []).filter((b) => b?.type === "text").map((b) => b.text).join("\n").trim();
        if (text2) scheduleAnswers.set(`${sessionId}:${turn2}`, text2);
        return;
      }
      const turn = Number(data?.turn);
      if (openTurns.get(sessionId) === turn) openTurns.delete(sessionId);
      const set = scheduleTurns.get(sessionId);
      if (!set?.has(turn)) return;
      set.delete(turn);
      if (set.size === 0) scheduleTurns.delete(sessionId);
      const key = `${sessionId}:${turn}`;
      const text = scheduleAnswers.get(key) ?? "";
      scheduleAnswers.delete(key);
      const reason = typeof data?.reason === "string" ? data.reason : data?.reason?.kind;
      if (reason !== "completed" || !text) {
        log(
          "debug",
          `\u5B9A\u65F6\u6295\u9012\u8DF3\u8FC7\uFF08${peer}\uFF09\uFF1Areason=${String(reason)}\uFF0C\u56DE\u590D${text ? ` ${text.length} \u5B57` : "\u4E3A\u7A7A"}`
        );
        return;
      }
      log("info", `\u5B9A\u65F6\u4EFB\u52A1\u56DE\u590D\u5DF2\u6355\u83B7\uFF08${peer}\uFF0C${text.length} \u5B57\uFF09\uFF0C\u6B63\u5728\u6295\u9012\u2026`);
      void sendBubbles(peer, text, "", "\u5B9A\u65F6\u6295\u9012", { kind: "scheduled" }).catch(
        (error) => logger.warn(`[${name}] \u5B9A\u65F6\u6295\u9012\u5931\u8D25 (${peer}): ${String(error)}`)
      );
    } catch (error) {
      logger.warn(`[${name}] \u5904\u7406 session/event \u5931\u8D25: ${String(error)}`);
    }
  }
  async function processMessage(peer, peerType, msg) {
    return peerScope.run(peer, () => processMessageInner(peer, peerType, msg));
  }
  async function processMessageInner(peer, peerType, msg) {
    try {
      const agent = await getOrCreateAgent(peer, peerType, msg.displayName);
      applySessionTitle(agent, peer, peerType, msg.displayName);
      const baseText = msg.prebuilt ?? buildInboundText(peerType, msg);
      const turnLore = buildTurnLore(store.config, baseText);
      const inboundText = turnLore ? `${baseText}

${turnLore}` : baseText;
      const before = assistantCount(agent);
      const taskStartedAt = Date.now();
      const taskId = `t${taskStartedAt}_${Math.random().toString(36).slice(2, 8)}`;
      pushSendTask({
        id: taskId,
        peer,
        peerName: msg.displayName || sessionMap.get(peer)?.displayName || "",
        kind: "reply",
        startedAt: taskStartedAt,
        state: "generating",
        textPreview: "",
        textLength: 0
      });
      const finishNoReply = (stage, detail) => {
        updateSendTask(taskId, { state: "failed", receipt: "failed", stage, detail, doneAt: Date.now(), elapsedMs: Date.now() - taskStartedAt });
      };
      const imageInputs = resolvePeerPolicy(store.config, peer).sendImages && Array.isArray(msg.images) && msg.images.length ? msg.images.map(localImageAsDataUrl).filter((x) => Boolean(x)) : [];
      const imageBlocks = [];
      for (const img of imageInputs) {
        const block = await toImageBlock(img);
        if (block) imageBlocks.push(block);
      }
      if (imageInputs.length && !imageBlocks.length) {
        log("warn", `\u56FE\u7247\u9644\u4EF6\u5316\u5931\u8D25\uFF0C\u672C\u8F6E\u6539\u4E3A\u7EAF\u6587\u5B57\uFF08\u4ECD\u4FDD\u7559\u300C[\u56FE\u7247]\u300D\u5360\u4F4D\uFF09`);
      }
      const content = [{ type: "text", text: inboundText }, ...imageBlocks];
      agent.followup({
        id: randomUUID(),
        role: "user",
        content,
        source: { kind: "user" }
      });
      try {
        await withTimeout(agent.whenIdle(), 18e4);
      } catch {
        logger.warn(`[${name}] ${peer} \u7B49\u5F85\u56DE\u590D\u8D85\u65F6\uFF0C\u8DF3\u8FC7\u672C\u8F6E\u53D1\u9001`);
        finishNoReply("timeout", "\u7B49\u5F85\u6A21\u578B\u56DE\u590D\u8D85\u65F6\uFF08\u4E0D\u53D1\u9001\u534A\u622A\u56DE\u590D\uFF09");
        return;
      }
      applySessionTitle(agent, peer, peerType, msg.displayName);
      if (assistantCount(agent) <= before) {
        finishNoReply("no-reply", "\u6A21\u578B\u6CA1\u6709\u4EA7\u751F\u65B0\u56DE\u590D");
        return;
      }
      const replyText = extractLastAssistantText(agent);
      if (!replyText) {
        finishNoReply("empty-reply", "\u56DE\u590D\u6B63\u6587\u4E3A\u7A7A");
        return;
      }
      await sendBubbles(peer, replyText, msg.content, "\u56DE\u590D", { taskId });
    } catch (error) {
      logger.error(`[${name}] \u5904\u7406\u6D88\u606F\u5931\u8D25 (${peer}): ${String(error)}`);
    }
  }
  function stampDate(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return /* @__PURE__ */ new Date();
    const ms = n > 1e12 ? n : n * 1e3;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? /* @__PURE__ */ new Date() : d;
  }
  function formatStamp(raw) {
    const d = stampDate(raw);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }
  function withStamp(peerType, msg, body) {
    if (peerType !== "contact" || !store.config.private.timestamp) return body;
    return `[${formatStamp(msg.createTime)}] ${body}`;
  }
  function buildInboundText(peerType, msg) {
    const isVoice = msg.messageType === "\u8BED\u97F3";
    const body = isVoice && msg.content !== "[\u8BED\u97F3]" ? `[\u8BED\u97F3\u6D88\u606F] ${msg.content}` : msg.content;
    if (peerType === "group") {
      return `[\u7FA4\u804A\u6D88\u606F] ${msg.senderName || msg.senderId || "\u7FA4\u53CB"} \u8BF4\uFF1A${body}`;
    }
    return withStamp(peerType, msg, body);
  }
  function enqueueProcess(peer, peerType, msg) {
    const prev = peerQueues.get(peer) ?? Promise.resolve();
    inFlightPeers.add(peer);
    const next = prev.then(() => processMessage(peer, peerType, msg)).catch(() => void 0).then(() => {
      if (peerQueues.get(peer) === next) inFlightPeers.delete(peer);
    });
    peerQueues.set(peer, next);
  }
  function mergeTextRun(run, peerType) {
    if (run.length <= 1) return run[0];
    const first = run[0];
    const parts = [];
    for (const m of run) {
      if (peerType === "group" && m !== first) {
        parts.push(withStamp(peerType, m, m.content ?? ""));
      } else {
        parts.push(buildInboundText(peerType, m));
      }
    }
    return {
      ...first,
      messageType: "\u6587\u672C",
      content: parts.filter((p) => p.trim()).join("\n"),
      prebuilt: parts.filter((p) => p.trim()).join("\n"),
      localId: run.map((m) => m.localId).filter(Boolean).join("|"),
      images: run.flatMap((m) => m.images ?? [])
    };
  }
  function splitRuns(msgs, peerType) {
    if (peerType === "contact" || msgs.length <= 1) return msgs.length ? [msgs] : [];
    const runs = [];
    for (const m of msgs) {
      const key = m.senderId ?? m.senderName ?? "";
      const last = runs[runs.length - 1];
      if (last && (last[0].senderId ?? last[0].senderName ?? "") === key) {
        last.push(m);
      } else {
        runs.push([m]);
      }
    }
    return runs;
  }
  function flushBatch(peer, peerType) {
    const batch = pendingBatches.get(peer);
    if (!batch) return;
    pendingBatches.delete(peer);
    if (batch.timer) clearTimeout(batch.timer);
    const runs = splitRuns(batch.msgs, peerType);
    for (const run of runs) {
      const allText = run.every((m) => !m.messageType || m.messageType === "\u6587\u672C");
      const todo = peerType === "contact" || allText ? [mergeTextRun(run, peerType)] : run;
      for (const m of todo) enqueueProcess(peer, peerType, m);
    }
  }
  function scheduleBatchFlush(peer, peerType) {
    const batch = pendingBatches.get(peer);
    if (!batch) return;
    if (batch.timer) clearTimeout(batch.timer);
    const settle = Math.max(0, store.config.humanize.mergeWindowMs ?? 1500);
    if (settle <= 0) {
      flushBatch(peer, peerType);
      return;
    }
    const elapsed = Date.now() - batch.firstAt;
    const delay = peerType === "group" ? Math.max(0, Math.min(settle, (store.config.group.batchMaxWaitMs ?? 5e3) - elapsed)) : Math.max(0, Math.min(settle, 2e4 - elapsed));
    batch.timer = setTimeout(() => flushBatch(peer, peerType), delay);
  }
  function handleInbound(msg) {
    if (!store.config.enabled) {
      log("debug", `\u6536\u5230 ${msg.username} \u7684\u6D88\u606F\uFF0C\u4F46\u63D2\u4EF6\u603B\u5F00\u5173\u672A\u5F00\u542F\uFF0C\u5DF2\u5FFD\u7565`);
      return;
    }
    if (msg.peerType === "self" || msg.peerType === "system") {
      log("debug", `\u6536\u5230 ${msg.username} \u7684\u6D88\u606F\uFF0C\u7C7B\u578B ${msg.peerType}\uFF0C\u5DF2\u5FFD\u7565`);
      return;
    }
    if (!msg.username) return;
    const peerType = msg.peerType === "group" ? "group" : "contact";
    const peer = msg.username;
    if (resolvePeerPolicy(store.config, peer).paused) {
      log("debug", `\u5BF9\u7AEF ${peer} \u5DF2\u6682\u505C\uFF0C\u5FFD\u7565\u672C\u6761\u6D88\u606F\uFF1A${truncate(msg.content)}`);
      return;
    }
    const rawCommand = String(msg.content ?? "").trim();
    const asCommand = rawCommand.replace(/^@\S+\s+/, "").trim();
    const cmdMatch = /^\/(update|updata)(?:\s+(\S+))?\s*$/i.exec(asCommand);
    if (cmdMatch) {
      const allowed = peerType === "contact" || Boolean(msg.isAt) || Boolean(store.config.botName && rawCommand.includes(store.config.botName));
      if (allowed) {
        void handleUpdateCommand(peer, peerType, msg, asCommand, cmdMatch[2]);
        return;
      }
      log("debug", `\u7FA4\u804A\u91CC\u6536\u5230\u66F4\u65B0\u6307\u4EE4\u4F46\u672A @ \u673A\u5668\u4EBA\uFF0C\u5DF2\u5FFD\u7565\uFF08${peer}\uFF09`);
    }
    const fromLabel = peerType === "group" ? `\u7FA4\u804A ${peer}\uFF08${msg.senderName || msg.senderId || "?"}\uFF09` : `\u79C1\u804A ${peer}`;
    log("info", `\u6536\u5230 ${fromLabel}\uFF1A${truncate(msg.content)}`);
    const cfg = store.config;
    const isOwner = Boolean(cfg.ownerPeerId) && (peerType === "group" ? msg.senderId === cfg.ownerPeerId : peer === cfg.ownerPeerId);
    if (peerType === "group") {
      const now = Date.now();
      const rule = effectiveGroupRule(cfg, peer);
      const state = groupStateOf(peer);
      groupSeenInbound.add(peer);
      state.lastInboundAt = now;
      const senderId = msg.senderId || msg.senderName || "";
      const named = isNamedAtBot({
        isAt: Boolean(msg.isAt),
        content: msg.content ?? "",
        botName: cfg.botName,
        isQuoteBot: Boolean(msg.isQuoteBot),
        triggerWords: rule.triggerWords
      });
      if (isOwner && rule.silenceMinutes > 0 && named && isSilenceCommand(msg.content ?? "", cfg.botName)) {
        state.silencedUntil = now + rule.silenceMinutes * 6e4;
        saveGroupStates();
        log("info", `\u5DF2\u9759\u9ED8\u7FA4 ${peer} ${rule.silenceMinutes} \u5206\u949F\uFF08\u4E3B\u4EBA\u6307\u4EE4\uFF09`);
        return;
      }
      if (isOwner && named && state.silencedUntil > now) {
        state.silencedUntil = 0;
        saveGroupStates();
        log("info", `\u4E3B\u4EBA\u5524\u56DE\uFF0C\u89E3\u9664\u7FA4 ${peer} \u7684\u9759\u9ED8`);
      }
      const lastSp = groupLastSpeaker.get(peer);
      const othersTalking = Boolean(lastSp && lastSp.id && senderId && lastSp.id !== senderId && now - lastSp.ts <= 2 * 6e4);
      if (senderId) groupLastSpeaker.set(peer, { id: senderId, ts: now });
      const messageId = msg.localId !== void 0 && msg.localId !== null && String(msg.localId) !== "" ? String(msg.localId) : `${msg.createTime ?? now}:${msg.content ?? ""}`;
      const decision = evaluateGroupReply(rule, {
        peerId: peer,
        senderId,
        content: msg.content ?? "",
        isAt: Boolean(msg.isAt),
        botName: cfg.botName,
        isQuoteBot: Boolean(msg.isQuoteBot),
        isOwner,
        messageId,
        now,
        othersTalking,
        botParticipatedRecently: (lastReplied.get(peer) ?? 0) > now - 10 * 60 * 1e3
      }, state);
      if (!decision.reply) {
        saveGroupStates();
        log("debug", `\u7FA4\u804A ${peer} \u672A\u56DE\u590D\uFF08${decision.reason}\uFF09`);
        return;
      }
      state.lastReplyAt = now;
      state.recentReplyTs = [...state.recentReplyTs.filter((t) => t > now - 6e4), now];
      if (senderId) {
        state.lastBotRepliedTo = senderId;
        state.lastBotReplyAt = now;
      }
      lastReplied.set(peer, now);
      saveGroupStates();
      log("debug", `\u7FA4\u804A ${peer} \u547D\u4E2D\u56DE\u590D\u89C4\u5219\uFF08${decision.reason}\uFF09`);
    } else {
      const meta = {
        peerType,
        content: msg.content ?? "",
        isAt: Boolean(msg.isAt),
        botName: cfg.botName,
        botParticipatedRecently: (lastReplied.get(peer) ?? 0) > Date.now() - 10 * 60 * 1e3
      };
      const policy = resolvePeerPolicy(cfg, peer);
      const cfgForPrivate = { ...cfg, private: { ...cfg.private, replyStrategy: policy.replyStrategy } };
      if (!shouldReply(cfgForPrivate, meta)) {
        log("debug", `\u6536\u5230 ${peer} \u7684\u6D88\u606F\uFF0C\u4F46\u672A\u6EE1\u8DB3\u56DE\u590D\u89C4\u5219\uFF08\u79C1\u804A\u5F00\u5173/\u63D0\u53CA\u89C4\u5219\uFF09\uFF0C\u5DF2\u5FFD\u7565`);
        return;
      }
    }
    let batch = pendingBatches.get(peer);
    if (!batch) {
      batch = { msgs: [], firstAt: Date.now() };
      pendingBatches.set(peer, batch);
    }
    batch.msgs.push(msg);
    const isText = !msg.messageType || msg.messageType === "\u6587\u672C";
    if (peerType === "contact" || isText) {
      scheduleBatchFlush(peer, peerType);
    } else {
      flushBatch(peer, peerType);
    }
  }
  bridge.onMessage = handleInbound;
  bridge.onImageReady = (msg) => {
    if (!store.config.enabled || !msg.username || !msg.images?.length) return;
    const policy = resolvePeerPolicy(store.config, msg.username);
    if (policy.paused || !policy.sendImages) return;
    log("info", `\u56FE\u7247\u5BFC\u51FA\u5B8C\u6210\uFF0C\u8865\u6295\u5230 ${msg.username}\uFF1A${truncate(msg.content || "[\u56FE\u7247]")}`);
    const peerType = msg.username.endsWith("@chatroom") ? "group" : "contact";
    enqueueProcess(msg.username, peerType, msg);
  };
  function readDshCredentialFile() {
    try {
      const file = join12(resolveDshHome2(), ".credentials.yaml");
      if (!existsSync9(file)) return "";
      const lines = readFileSync10(file, "utf8").split(/\r?\n/);
      let inDeepseek = false;
      let deepseekIndent = -1;
      const secrets = [];
      const tokens = [];
      for (const raw of lines) {
        const line = raw.replace(/\t/g, "  ");
        const indent = line.length - line.trimStart().length;
        const text = line.trim();
        if (!text || text.startsWith("#")) continue;
        if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+:\s*$/.test(text)) {
          inDeepseek = /^deepseek/i.test(text);
          deepseekIndent = indent;
          continue;
        }
        if (inDeepseek && indent <= deepseekIndent && !text.startsWith("-")) {
          inDeepseek = false;
        }
        if (!inDeepseek) continue;
        const m = /^(secret|token|apiKey|api_key|value):\s*(.+)$/.exec(text);
        if (m) {
          const value = m[2].trim().replace(/^["']|["']$/g, "");
          if (!value) continue;
          if (/^(secret|apiKey|api_key|value)$/.test(m[1])) secrets.push(value);
          else tokens.push(value);
        }
      }
      return secrets[0] ?? tokens[0] ?? "";
    } catch {
      return "";
    }
  }
  async function resolveAsrKey() {
    const manual = String(store.config.voice?.apiKey ?? "").trim();
    if (manual) return manual;
    try {
      const creds = ctx.credentials;
      if (creds) {
        const refs = [
          "DEEPSEEK_API_KEY",
          "DEEPSEEK_KEY",
          "OPENAI_API_KEY",
          "deepseek-api-key/default",
          "deepseek/default"
        ];
        const pull = (r) => {
          if (typeof r === "string") return r.trim();
          if (!r || typeof r !== "object") return "";
          if (r.ok === false) return "";
          return String(r.value ?? r.secret ?? r.token ?? r.apiKey ?? "").trim();
        };
        for (const ref of refs) {
          for (const method of ["resolve", "get", "read"]) {
            if (typeof creds[method] !== "function") continue;
            try {
              const value = pull(await creds[method](ref));
              if (value) {
                logger.info(`[${name}] \u8BED\u97F3\u8BC6\u522B\u590D\u7528 DSH \u51ED\u636E\uFF08${ref}\uFF09`);
                return value;
              }
            } catch {
            }
          }
        }
      }
    } catch (error) {
      logger.warn(`[${name}] \u8BFB\u53D6 DSH \u51ED\u636E\u670D\u52A1\u5931\u8D25: ${String(error)}`);
    }
    const fromFile = readDshCredentialFile();
    if (fromFile) {
      logger.info(`[${name}] \u8BED\u97F3\u8BC6\u522B\u590D\u7528 DSH \u51ED\u636E\u6587\u4EF6\u91CC\u7684 DeepSeek \u51ED\u636E`);
      return fromFile;
    }
    for (const envName of ["DEEPSEEK_API_KEY", "DEEPSEEK_KEY"]) {
      const value = String(process.env[envName] ?? "").trim();
      if (value) {
        logger.info(`[${name}] \u8BED\u97F3\u8BC6\u522B\u590D\u7528\u73AF\u5883\u53D8\u91CF ${envName}`);
        return value;
      }
    }
    return "";
  }
  function asrCredentialStatus() {
    if (String(store.config.voice?.apiKey ?? "").trim()) return { available: true, source: "manual" };
    if (readDshCredentialFile()) return { available: false, source: "dsh-file" };
    return { available: false, source: "none" };
  }
  async function startBridge() {
    if (bridge.status === "running" || bridge.status === "starting") {
      return { ok: true, message: "\u6865\u63A5\u5DF2\u5728\u8FD0\u884C\u3002" };
    }
    const resolved = await resolvePython(store.config);
    if (!resolved) {
      return { ok: false, message: "\u672A\u627E\u5230\u53EF\u7528\u7684 Python \u89E3\u91CA\u5668\uFF08\u5EFA\u8BAE Python 3.13\uFF09\u3002" };
    }
    const deps = await checkDeps(store.config);
    if (!deps.wechatautoInstalled) {
      logger.warn(`[${name}] \u4F9D\u8D56\u672A\u5B89\u88C5\uFF08${deps.message}\uFF09\uFF0C\u8BF7\u5148\u5B89\u88C5\u4F9D\u8D56\u3002`);
      return { ok: false, message: "wechatauto \u672A\u5B89\u88C5\uFF0C\u8BF7\u5148\u70B9\u51FB\u300C\u5B89\u88C5\u4F9D\u8D56\u300D\u3002", python: resolved.python };
    }
    const voice = store.config.voice;
    const asr = {
      enabled: store.config.voiceRecognition && voice.enabled,
      baseUrl: String(voice.baseUrl ?? "").trim(),
      provider: voice.provider,
      model: String(voice.model ?? "").trim(),
      apiKey: await resolveAsrKey(),
      timeoutSec: voice.timeoutSec,
      maxSeconds: voice.maxSeconds
    };
    if (asr.enabled && !asr.apiKey) {
      logger.warn(`[${name}] \u8BED\u97F3\u8BC6\u522B\u672A\u914D\u7F6E API Key\uFF1A\u8BF7\u5728\u8BBE\u7F6E\u9875\u586B\u5199\uFF0C\u6216\u786E\u8BA4 DSH \u5DF2\u914D\u7F6E DeepSeek Key`);
    }
    bridge.start(resolved.python, asr, join12(dataDir, "media"));
    return { ok: true, message: "\u6865\u63A5\u542F\u52A8\u4E2D\u2026", python: resolved.python };
  }
  function stopBridge() {
    bridge.stop();
    return { ok: true, message: "\u6865\u63A5\u5DF2\u505C\u6B62\u3002" };
  }
  function normalizeUpdateChannel(value) {
    const s = String(value ?? "").trim().toLowerCase();
    if (["stable", "release", "\u6B63\u5F0F\u7248", "\u6B63\u5F0F", "\u7A33\u5B9A\u7248"].includes(s)) return "stable";
    return "prerelease";
  }
  const channelLabel = (channel) => channel === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248";
  async function startUpdate(channelValue) {
    if (updating) return { started: true, message: "\u66F4\u65B0\u8FDB\u884C\u4E2D\uFF0C\u8BF7\u7A0D\u5019\u2026" };
    const channel = normalizeUpdateChannel(channelValue);
    const label = channelLabel(channel);
    let check = {};
    try {
      check = await checkForUpdate(store.config.github.repo, channel);
    } catch (error) {
      return { started: false, message: `\u68C0\u67E5\u66F4\u65B0\u5931\u8D25\uFF1A${String(error)}` };
    }
    if (!check.hasUpdate || !check.latestVersion) {
      return { started: false, message: check.message || "\u5DF2\u662F\u6700\u65B0\u7248\u672C\u3002" };
    }
    const cli = resolveDshCli(process.execPath);
    if (!cli) {
      return { started: false, message: "\u672A\u627E\u5230 DSH \u547D\u4EE4\u884C\u5DE5\u5177\uFF08dsh.cmd\uFF09\uFF0C\u65E0\u6CD5\u81EA\u52A8\u66F4\u65B0\u3002\u8BF7\u624B\u52A8\u5B89\u88C5\u3002" };
    }
    const target = check.latestVersion;
    const tag = check.tag || `v${target}`;
    updating = true;
    updateResult = null;
    updateProgress = { percent: 0, phase: "\u68C0\u67E5\u66F4\u65B0", line: "", done: false };
    void (async () => {
      try {
        log("info", `[${name}] \u5F00\u59CB\u66F4\u65B0\u5230 ${target}\uFF08${label}\uFF09\u2026`);
        const repair = repairDanglingTgzDeps(profileDir());
        if (repair.removed.length) {
          log("warn", `[${name}] \u5DF2\u6E05\u7406\u60AC\u7A7A\u7684\u672C\u5730\u4F9D\u8D56\uFF1A${repair.removed.join(", ")}\uFF08\u5907\u4EFD ${repair.backup}\uFF09`);
        }
        updateProgress = { percent: 6, phase: "\u83B7\u53D6\u5B89\u88C5\u5305\u4FE1\u606F", line: "", done: false };
        const asset = await findReleaseAsset(store.config.github.repo, tag);
        if (!asset) throw new Error(`release ${tag} \u91CC\u627E\u4E0D\u5230 dsh-wechat-connecter-*.tgz \u5B89\u88C5\u5305`);
        updateProgress = { percent: 10, phase: "\u4E0B\u8F7D\u5B89\u88C5\u5305", line: asset.assetName, done: false };
        const tgz = await downloadTgz(asset.downloadUrl, asset.assetName, (fraction, received, total) => {
          const percent = fraction < 0 ? -1 : Math.round(10 + fraction * 45);
          const mb = (n) => (n / 1024 / 1024).toFixed(1);
          updateProgress = {
            percent,
            phase: "\u4E0B\u8F7D\u5B89\u88C5\u5305",
            line: total > 0 ? `${mb(received)} / ${mb(total)} MB` : `${mb(received)} MB`,
            done: false
          };
        });
        log("info", `[${name}] \u5DF2\u4E0B\u8F7D ${asset.assetName}\uFF0C\u6B63\u5728\u5B89\u88C5\u2026`);
        updateProgress = { percent: 58, phase: "\u5B89\u88C5\u63D2\u4EF6", line: "dsh plugin add \u2026", done: false };
        const result = await installTgz(cli, currentProfile(), tgz, (line) => {
          if (line) {
            logger.debug(`[${name}][update] ${line}`);
            const cur = updateProgress?.percent ?? 58;
            updateProgress = {
              percent: Math.min(95, Math.max(58, cur + 2)),
              phase: "\u5B89\u88C5\u63D2\u4EF6",
              line: line.slice(0, 120),
              done: false
            };
          }
        });
        updateProgress = { percent: 100, phase: result.ok ? "\u5B8C\u6210" : "\u5931\u8D25", line: "", done: true };
        updateResult = {
          ok: result.ok,
          message: result.ok ? `\u5DF2\u66F4\u65B0\u5230 ${target}\uFF08${label}\uFF09\uFF0C\u8BF7\u91CD\u542F DSH \u751F\u6548\u3002` : `\u5B89\u88C5\u5931\u8D25\uFF1A${result.message}`
        };
        log("info", `[${name}] ${updateResult.message}`);
      } catch (error) {
        updateProgress = { percent: 100, phase: "\u5931\u8D25", line: String(error).slice(0, 120), done: true };
        updateResult = { ok: false, message: `\u66F4\u65B0\u5931\u8D25\uFF1A${String(error)}` };
        log("warn", `[${name}] ${updateResult.message}`);
      } finally {
        updating = false;
      }
    })();
    return { started: true, message: `\u6B63\u5728\u66F4\u65B0\u5230 ${target}\uFF08${label}\uFF09\u2026` };
  }
  async function handleUpdateCommand(peer, peerType, msg, command, channelArg) {
    log("info", `\u6536\u5230\u66F4\u65B0\u6307\u4EE4\uFF08${peer}\uFF09\uFF1A${command}\uFF08\u76F4\u63A5\u6267\u884C\uFF0C\u4E0D\u7ECF\u8FC7\u6A21\u578B\uFF09`);
    const started = await startUpdate(channelArg);
    try {
      await sendBubbles(peer, started.message, "", "\u66F4\u65B0", { kind: "update" });
    } catch (error) {
      logger.warn(`[${name}] \u66F4\u65B0\u6307\u4EE4\u56DE\u590D\u5931\u8D25: ${String(error)}`);
    }
    if (started.started && /正在更新/.test(started.message)) {
      const timer = setInterval(() => {
        if (updating) return;
        clearInterval(timer);
        const result = updateResult?.message;
        if (!result) return;
        void sendBubbles(peer, result, "", "\u66F4\u65B0", { kind: "update" }).catch(() => void 0);
      }, 2e3);
      setTimeout(() => clearInterval(timer), 10 * 6e4).unref?.();
    }
  }
  const MEME_BOOK_URL = "https://github.com/SunshnX/dsh-wechat-connecter/releases/download/memes-latest/memes.json";
  let memesDownloading = false;
  let memesProgress = null;
  let memesInfo = null;
  function readMemesInfo() {
    try {
      const dirs = loreDirs();
      const book = loadMemeBook(dirs.memes);
      memesInfo = { count: countMemes(book), path: dirs.memes, url: MEME_BOOK_URL };
    } catch {
      memesInfo = { count: 0, path: "", url: MEME_BOOK_URL };
    }
    return memesInfo;
  }
  async function startMemesDownload() {
    if (memesDownloading) return { started: true, message: "\u8BCD\u5E93\u6B63\u5728\u4E0B\u8F7D\u4E2D\u2026" };
    const url = String(store.config.memes?.url ?? "").trim() || MEME_BOOK_URL;
    memesDownloading = true;
    memesProgress = { percent: 0, phase: "\u8FDE\u63A5\u4E2D", line: "", done: false };
    const dest = loreDirs().memes;
    void (async () => {
      try {
        let res = null;
        let lastError = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          const ac = new AbortController();
          const timer = setTimeout(() => ac.abort(), 12e4);
          try {
            memesProgress = {
              percent: 0,
              phase: attempt === 1 ? "\u8FDE\u63A5\u4E2D" : `\u91CD\u8BD5 ${attempt}/3`,
              line: "",
              done: false
            };
            const r = await fetch(url, {
              headers: { Accept: "application/json", "User-Agent": "dsh-wechat-connecter" },
              signal: ac.signal
            });
            clearTimeout(timer);
            if (r.ok && r.body) {
              res = r;
              break;
            }
            lastError = new Error(`HTTP ${r.status}`);
          } catch (error) {
            clearTimeout(timer);
            lastError = error;
          }
          if (attempt < 3) await sleep(1500 * attempt);
        }
        if (!res || !res.body) throw new Error(`\u4E0B\u8F7D\u5931\u8D25\uFF1A${String(lastError)}`);
        const total = Number(res.headers.get("content-length") ?? 0);
        const part = `${dest}.part`;
        let received = 0;
        const source = Readable2.fromWeb(res.body);
        source.on("data", (chunk) => {
          received += chunk.length;
          memesProgress = {
            percent: total > 0 ? Math.min(100, Math.round(received / total * 100)) : -1,
            phase: "\u4E0B\u8F7D\u4E2D",
            line: total > 0 ? `${(received / 1024).toFixed(0)} / ${(total / 1024).toFixed(0)} KB` : `${(received / 1024).toFixed(0)} KB`,
            done: false
          };
        });
        await pipeline2(source, createWriteStream2(part));
        memesProgress = { percent: 100, phase: "\u6821\u9A8C", line: "", done: false };
        const raw = readFileSync10(part, "utf8");
        const downloaded = loadMemeBook(part);
        if (downloaded.entries.length === 0) throw new Error("\u4E0B\u8F7D\u5185\u5BB9\u4E0D\u662F\u6709\u6548\u8BCD\u5E93\uFF08\u6CA1\u6709\u53EF\u7528\u8BCD\u6761\uFF09");
        const parsed = JSON.parse(raw);
        const existing = loadMemeBook(dest);
        const merged = {};
        for (const [k, v] of Object.entries(parsed)) merged[k] = v;
        let kept = 0;
        for (const e of existing.entries) {
          const key = e.title;
          if (key in merged) kept += 1;
          merged[key] = {
            aliases: e.aliases,
            summary: e.summary,
            ...e.usage ? { usage: e.usage } : {},
            ...e.origin ? { origin: e.origin } : {}
          };
        }
        try {
          if (existsSync9(dest)) copyFileSync(dest, `${dest}.bak`);
        } catch {
        }
        writeFileSync9(dest, JSON.stringify(merged), "utf8");
        try {
          rmSync5(part, { force: true });
        } catch {
        }
        const added = Math.max(0, Object.keys(merged).length - existing.entries.length);
        const info = readMemesInfo();
        memesProgress = {
          percent: 100,
          phase: "\u5B8C\u6210",
          line: `\u65B0\u589E ${added} \u6761\uFF0C\u4FDD\u7559 ${kept} \u6761\u672C\u5730\u6539\u52A8\uFF0C\u5171 ${info.count} \u6761`,
          done: true
        };
        log("info", `\u8BCD\u5E93\u4E0B\u8F7D\u5B8C\u6210\uFF1A\u65B0\u589E ${added} \u6761\uFF0C\u4FDD\u7559\u672C\u5730 ${kept} \u6761\uFF0C\u5171 ${info.count} \u6761`);
      } catch (error) {
        memesProgress = { percent: 100, phase: "\u5931\u8D25", line: String(error).slice(0, 120), done: true };
        log("warn", `\u8BCD\u5E93\u4E0B\u8F7D\u5931\u8D25\uFF1A${String(error)}`);
      } finally {
        memesDownloading = false;
      }
    })();
    return { started: true, message: "\u5F00\u59CB\u4E0B\u8F7D\u8BCD\u5E93\u2026" };
  }
  const RPC_ENDPOINT = `${name}/management`;
  function sanitizeConfig(cfg) {
    const voice = { ...cfg.voice ?? {} };
    const key = String(voice.apiKey ?? "");
    delete voice.apiKey;
    return {
      ...cfg,
      voice,
      voiceApiKeySet: Boolean(key),
      voiceApiKeyMask: maskSecret(key)
    };
  }
  async function rpcHandle(method, payload) {
    const fail = (code, message) => ({ ok: false, error: { code, message, details: {} } });
    try {
      switch (method) {
        case "bridge.status": {
          const cached = cachedLatestWechatautoVersion();
          if (cached.source !== "github") void fetchLatestWechatautoVersion().catch(() => {
          });
          return {
            ok: true,
            value: {
              status: bridge.status,
              lastError: bridge.lastError,
              enabled: store.config.enabled,
              depsInstalling,
              depsResult,
              depsProgress,
              upgradeState: {
                state: readUpgradeState(dataDir),
                targetVersion: cached.version,
                targetSource: cached.source
              },
              upgradeResult,
              updating,
              updateProgress,
              updateResult,
              memesDownloading,
              memesProgress,
              memesInfo,
              config: sanitizeConfig(store.config)
            }
          };
        }
        case "bridge.start": {
          const result = await startBridge();
          return result.ok ? { ok: true, value: result } : fail("start-failed", result.message);
        }
        case "bridge.listenerDiag": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BCA\u65AD\u3002");
          const r = await bridge.listenerDiag();
          if (!r) return fail("timeout", "\u8BCA\u65AD\u8D85\u65F6\uFF0C\u6865\u63A5\u53EF\u80FD\u65E0\u54CD\u5E94\u3002");
          if (r.error) return fail("diag-error", r.error);
          const lines = [
            `\u5FAE\u4FE1\u8D26\u53F7\uFF1A${r.wxid || "\u2014"}\uFF08${r.account || "\u2014"}\uFF09`,
            `\u76D1\u542C\u7EBF\u7A0B\uFF1A${r.listenerAlive ? "\u8FD0\u884C\u4E2D" : "\u672A\u8FD0\u884C/\u5DF2\u505C\u6B62"}`,
            `\u4F1A\u8BDD\u6570\uFF1A${r.sessions} \uFF5C \u5DF2\u6CE8\u518C\u56DE\u8C03\uFF1A${r.callbacks}`,
            "",
            "\u4F1A\u8BDD\uFF08\u524D10\u6761\uFF09\uFF1A",
            ...(r.items ?? []).map(
              (it) => `${it.hasCallback ? "\u2713" : "\u2717"} ${it.user}\uFF5C\u6C34\u4F4D:${it.watermark}\uFF5C\u6700\u65B0:${it.latestSeq}\uFF5C\u5F85\u5904\u7406:${it.lagging}` + (it.latestSeq ? `
    \u672B\u6761: \u53D1\u9001\u8005=${it.lastSender} \u7C7B\u578B=${it.lastType} \u5185\u5BB9=${it.lastContent}` : "")
            )
          ];
          return { ok: true, value: { text: lines.join("\n"), raw: r } };
        }
        case "bridge.resetWatermark": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u91CD\u7F6E\u6C34\u4F4D\u3002");
          const ok = bridge.resetWatermark();
          return ok ? { ok: true, value: { message: "\u5DF2\u91CD\u7F6E\u6D88\u606F\u6C34\u4F4D\uFF0C\u7A0D\u540E\u4F1A\u91CD\u65B0\u76D1\u542C\u3002" } } : fail("send-failed", "\u53D1\u9001\u91CD\u7F6E\u6307\u4EE4\u5931\u8D25\u3002");
        }
        case "bridge.stop": {
          const result = stopBridge();
          return { ok: true, value: result };
        }
        case "bridge.sendActive": {
          const peer = String(payload?.peer ?? "");
          const text = String(payload?.text ?? "").trim();
          if (!peer || !text) return fail("bad-request", "\u7F3A\u5C11 peer \u6216 text\u3002");
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u53D1\u9001\u3002");
          const startedAt = Date.now();
          const taskId = `t${startedAt}_${Math.random().toString(36).slice(2, 8)}`;
          pushSendTask({ id: taskId, peer, peerName: sessionMap.get(peer)?.displayName ?? "", kind: "active", startedAt, state: "sending", textPreview: previewText(text), textLength: [...text].length, bubbles: 1 });
          const r = await sendOneWithReceipt(peer, text);
          const doneAt = Date.now();
          updateSendTask(taskId, { state: r.receipt, receipt: r.receipt, stage: r.stage, detail: r.detail, doneAt, elapsedMs: doneAt - startedAt });
          if (!r.ok) return fail("send-failed", `\u53D1\u9001${receiptLabel(r.receipt)}\uFF1A${r.stage}${r.detail ? ` ${r.detail}` : ""}`);
          log("info", `\u4E3B\u52A8\u53D1\u9001 ${peer}\uFF1A${truncate(text)}\uFF08${receiptLabel(r.receipt)}\uFF09`);
          sessionMap.touch(peer);
          return { ok: true, value: { sent: true, receipt: r.receipt, stage: r.stage } };
        }
        case "bridge.sendTasks": {
          return { ok: true, value: { tasks: [...sendTasks].reverse() } };
        }
        case "bridge.sendTest": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u53D1\u9001\u6D4B\u8BD5\u6D88\u606F\u3002");
          const code = String(Math.floor(1e5 + Math.random() * 9e5));
          const text = `[\u5FAE\u4FE1\u8FDE\u63A5\u5668\u6D4B\u8BD5] \u6D4B\u8BD5\u7F16\u53F7 ${code}\uFF08\u6536\u5230\u8BF4\u660E\u53D1\u9001\u94FE\u8DEF\u6B63\u5E38\uFF09`;
          const startedAt = Date.now();
          const taskId = `t${startedAt}_${Math.random().toString(36).slice(2, 8)}`;
          pushSendTask({ id: taskId, peer: "filehelper", peerName: "\u6587\u4EF6\u4F20\u8F93\u52A9\u624B", kind: "test", startedAt, state: "sending", textPreview: previewText(text), textLength: [...text].length, bubbles: 1 });
          const r = await sendOneWithReceipt("filehelper", text);
          const doneAt = Date.now();
          updateSendTask(taskId, { state: r.receipt, receipt: r.receipt, stage: r.stage, detail: r.detail, doneAt, elapsedMs: doneAt - startedAt });
          log(r.ok ? "info" : "warn", `\u6D4B\u8BD5\u53D1\u9001\u5230\u6587\u4EF6\u4F20\u8F93\u52A9\u624B\uFF08\u7F16\u53F7 ${code}\uFF09\uFF1A${receiptLabel(r.receipt)}\uFF08${r.stage}\uFF09`);
          return { ok: true, value: { taskId, code, receipt: r.receipt, stage: r.stage, detail: r.detail, ok: r.ok } };
        }
        case "diag.export": {
          const includeLogs = Boolean(payload?.includeLogs);
          try {
            const dir = join12(dataDir, "diagnostics");
            mkdirSync9(dir, { recursive: true });
            const now = Date.now();
            const d = new Date(now);
            const p2 = (n) => String(n).padStart(2, "0");
            const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
            const report = buildDiagnosticsReport({
              pluginVersion: PLUGIN_VERSION,
              platform: process.platform,
              arch: process.arch,
              node: process.version,
              bridge: { status: bridge.status, lastError: bridge.lastError },
              deps: depsResult,
              workspace: { configured: Boolean((store.config.workspace ?? "").trim()), effective: resolveWorkspace() },
              config: store.config,
              sendTasks: sendTasks.map((t) => ({ ...t })),
              logs: includeLogs ? bridge.logLines.map((l) => ({ seq: l.seq, time: l.time, level: l.level, text: l.text })) : [],
              includeLogs,
              now
            });
            const file = join12(dir, `diag-${stamp}${includeLogs ? "-with-logs" : ""}.json`);
            const json = JSON.stringify(report, null, 2);
            writeFileSync9(file, json, "utf8");
            log("info", `\u5DF2\u5BFC\u51FA\u8BCA\u65AD\u5305\uFF1A${file}\uFF08${json.length} \u5B57\u8282\uFF0C${includeLogs ? "\u542B\u65E5\u5FD7\u539F\u6587" : "\u5DF2\u8131\u654F\uFF0C\u4E0D\u542B\u65E5\u5FD7\u539F\u6587"}\uFF09`);
            return { ok: true, value: { path: file, bytes: json.length, includeLogs } };
          } catch (error) {
            return fail("diag-failed", `\u5BFC\u51FA\u8BCA\u65AD\u5305\u5931\u8D25\uFF1A${String(error)}`);
          }
        }
        case "bridge.logs": {
          const after = Number(payload?.afterSeq ?? -1);
          const logs = bridge.logLines.filter((l) => l.seq > after).slice(-200);
          return { ok: true, value: { logs, lastSeq: bridge.logLines.length ? bridge.logLines[bridge.logLines.length - 1].seq : -1 } };
        }
        case "bridge.memory.graph": {
          try {
            const graph = memoryHandle?.graph() ?? { nodes: [], edges: [], dir: "", empty: true };
            return { ok: true, value: graph };
          } catch (error) {
            return { ok: true, value: { nodes: [], edges: [], dir: "", empty: true, error: String(error) } };
          }
        }
        case "bridge.deps.check": {
          const result = await checkDeps(store.config);
          return { ok: true, value: result };
        }
        case "bridge.deps.repairPywin32": {
          if (depsInstalling) return fail("busy", "\u4F9D\u8D56\u5B89\u88C5\u8FDB\u884C\u4E2D\uFF0C\u8BF7\u7A0D\u5019\u3002");
          depsInstalling = true;
          depsProgress = { percent: -1, phase: "\u4FEE\u590D pywin32", line: "", done: false };
          void repairPywin32(store.config, (line) => logger.debug(`[${name}][deps] ${line}`)).then(async (result) => {
            depsInstalling = false;
            depsResult = result;
            log("info", `[${name}] pywin32 \u4FEE\u590D\uFF1A${result.message}`);
            try {
              const verify = await checkDeps(store.config);
              if (verify.ok) depsResult = verify;
            } catch {
            }
          });
          return { ok: true, value: { running: true, message: "\u6B63\u5728\u4FEE\u590D pywin32\u2026" } };
        }
        case "bridge.deps.install": {
          if (depsInstalling) return { ok: true, value: { running: true, message: "\u4F9D\u8D56\u5B89\u88C5\u8FDB\u884C\u4E2D\u2026" } };
          depsInstalling = true;
          depsResult = null;
          upgradeResult = null;
          depsProgress = { percent: -1, phase: "\u51C6\u5907\u4E2D", line: "", done: false };
          const wasRunning = bridge.status === "running";
          const logFn = (line) => {
            if (line) logger.debug(`[${name}][deps] ${line}`);
          };
          const progressFn = (p) => {
            depsProgress = p;
          };
          void (async () => {
            try {
              const before = await checkDeps(store.config);
              let result;
              if (before.wechatautoInstalled) {
                if (wasRunning) stopBridge();
                const r = await upgradeWechatauto(store.config, dataDir, logFn, progressFn);
                upgradeResult = r;
                result = { ok: r.ok, python: before.python, message: r.message };
              } else {
                result = await installDeps(store.config, logFn, progressFn);
              }
              if (result.ok) {
                const verify = await checkDeps(store.config);
                if (!verify.wechatautoInstalled) {
                  result = { ok: false, python: result.python, message: `pip \u8FD4\u56DE\u6210\u529F\u4F46 ${result.python} \u91CC\u4ECD\u67E5\u4E0D\u5230 wechatauto\uFF0C\u8BF7\u67E5\u770B\u65E5\u5FD7\u786E\u8BA4 pip \u8F93\u51FA\u3002` };
                }
              }
              log("info", `[${name}] \u4F9D\u8D56\u5B89\u88C5${result.ok ? "\u5B8C\u6210" : "\u5931\u8D25"}\uFF1A${result.message}`);
              depsInstalling = false;
              depsResult = result;
              if (result.ok && result.python) {
                store.patch({ pythonPath: result.python });
              }
              try {
                if (!depsResult || !("wechatautoInstalled" in depsResult)) {
                  depsResult = await checkDeps(store.config);
                }
              } catch {
              }
              if (wasRunning && result.ok) {
                try {
                  await startBridge();
                } catch {
                }
              }
            } catch (error) {
              depsInstalling = false;
              depsResult = { ok: false, message: `\u4F9D\u8D56\u5B89\u88C5\u5F02\u5E38\uFF1A${String(error)}` };
              log("error", `[${name}] \u4F9D\u8D56\u5B89\u88C5\u5F02\u5E38\uFF1A${String(error)}`);
              if (wasRunning) {
                try {
                  await startBridge();
                } catch {
                }
              }
            }
          })();
          return { ok: true, value: { running: true, message: "\u4F9D\u8D56\u5B89\u88C5\u5DF2\u5F00\u59CB\uFF08\u5DF2\u88C5\u65E7\u7248\u65F6\u4F1A\u5148\u5907\u4EFD\u518D\u5347\u5230\u6700\u65B0 release\uFF09\u3002" } };
        }
        case "bridge.deps.upgradeState": {
          const latest = await fetchLatestWechatautoVersion({ force: Boolean(payload?.force) });
          return {
            ok: true,
            value: {
              state: readUpgradeState(dataDir),
              targetVersion: latest.version,
              targetSource: latest.source,
              targetError: latest.error
            }
          };
        }
        case "bridge.deps.rollback": {
          if (depsInstalling) return fail("busy", "\u4F9D\u8D56\u64CD\u4F5C\u8FDB\u884C\u4E2D\uFF0C\u8BF7\u7A0D\u5019\u3002");
          depsInstalling = true;
          upgradeResult = null;
          depsProgress = { percent: -1, phase: "\u51C6\u5907\u56DE\u9000", line: "", done: false };
          const wasRunning = bridge.status === "running";
          if (wasRunning) stopBridge();
          void rollbackWechatauto(
            store.config,
            dataDir,
            (line) => {
              if (line) logger.debug(`[${name}][rollback] ${line}`);
            },
            (p) => {
              depsProgress = p;
            }
          ).then(async (result) => {
            upgradeResult = result;
            depsResult = { ok: result.ok, message: result.message };
            depsInstalling = false;
            log("info", `[${name}] wechatauto \u56DE\u9000\uFF1A${result.message}`);
            if (wasRunning && result.ok) {
              try {
                await startBridge();
              } catch {
              }
            }
          });
          return { ok: true, value: { running: true, message: "\u56DE\u9000\u5DF2\u5F00\u59CB\u3002" } };
        }
        case "config.get": {
          return { ok: true, value: sanitizeConfig(store.config) };
        }
        case "voice.credential": {
          return { ok: true, value: asrCredentialStatus() };
        }
        case "memes.info": {
          return { ok: true, value: readMemesInfo() };
        }
        case "memes.download": {
          const r = await startMemesDownload();
          return { ok: true, value: r };
        }
        case "config.set": {
          const patch = payload?.patch ?? {};
          if ("workspace" in patch) {
            const w = String(patch.workspace ?? "").trim();
            if (w && !isAbsolute3(w)) return fail("workspace-not-absolute", "\u5DE5\u4F5C\u533A\u5FC5\u987B\u662F\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u6216\u7559\u7A7A\u4F7F\u7528\u9ED8\u8BA4\u76EE\u5F55\u3002");
          }
          if (payload && Object.prototype.hasOwnProperty.call(payload, "voiceApiKey")) {
            store.setVoiceApiKey(String(payload.voiceApiKey ?? ""));
          }
          if (patch.voice && typeof patch.voice === "object") {
            delete patch.voice.apiKey;
          }
          if (patch.voiceRecognition === true) {
            if (!String(store.config.voice?.apiKey ?? "").trim()) {
              return fail(
                "voice-no-credential",
                "\u8BED\u97F3\u8BC6\u522B\u9700\u8981 API Key\uFF1A\u8BF7\u5148\u5728\u4E0B\u65B9\u586B\u5199\uFF0C\u518D\u6253\u5F00\u5F00\u5173\u3002"
              );
            }
          }
          let next;
          try {
            next = store.patch(patch);
          } catch (error) {
            return fail("config-save-failed", `\u4FDD\u5B58\u914D\u7F6E\u5931\u8D25\uFF0C\u4ECD\u4F7F\u7528\u65E7\u8BBE\u7F6E\uFF1A${String(error?.message ?? error)}`);
          }
          if ("memory" in patch) refreshMemory();
          if ("moments" in patch) scheduleMoments();
          if ("care" in patch) scheduleCare();
          if ("group" in patch) scheduleColdStart();
          return { ok: true, value: sanitizeConfig(next) };
        }
        case "workspace.info": {
          return { ok: true, value: workspaceInfoValue() };
        }
        case "workspace.set": {
          const w = String(payload?.workspace ?? "").trim();
          if (w && !isAbsolute3(w)) return fail("workspace-not-absolute", "\u5DE5\u4F5C\u533A\u5FC5\u987B\u662F\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u6216\u7559\u7A7A\u4F7F\u7528\u9ED8\u8BA4\u76EE\u5F55\u3002");
          if (w) {
            try {
              mkdirSync9(resolve2(w), { recursive: true });
            } catch (error) {
              return fail("workspace-create-failed", `\u65E0\u6CD5\u521B\u5EFA\u76EE\u5F55 ${w}\uFF1A${String(error)}`);
            }
          }
          store.patch({ workspace: w });
          return { ok: true, value: workspaceInfoValue() };
        }
        case "account.info": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u5FAE\u4FE1\u6635\u79F0\u3002");
          const info = await bridge.selfInfo();
          return { ok: true, value: { wxid: info.wxid, nickname: info.nickname, botName: store.config.botName } };
        }
        // 可用 Agent 预设列表（DSH 0.3+ agentPresets 服务），设置页下拉用。
        case "agentPresets.list": {
          try {
            const presets = ctx.get?.("agentPresets");
            if (!presets?.list) return { ok: true, value: { available: false, presets: [] } };
            const rows = await presets.list();
            return {
              ok: true,
              value: {
                available: true,
                presets: (rows ?? []).map((p) => ({
                  id: String(p?.id ?? ""),
                  name: String(p?.name ?? p?.id ?? ""),
                  description: String(p?.description ?? ""),
                  order: p?.order ?? 0,
                  broken: Boolean(p?.broken)
                }))
              }
            };
          } catch (error) {
            return { ok: true, value: { available: false, presets: [], error: String(error) } };
          }
        }
        // -- 人设 / 世界书 / 梗库（全部走独立文件，config.json 只存 active 名字）--
        case "lore.list": {
          const dirs = loreDirs();
          const preview = (text) => {
            for (const line of String(text ?? "").split(/\r?\n/)) {
              const t = line.replace(/^#+\s*/, "").trim();
              if (t) return t.slice(0, 60);
            }
            return "";
          };
          const personas = listMarkdown(dirs.personas).map((n) => ({
            name: n,
            preview: preview(readMarkdown(dirs.personas, n)),
            size: markdownSize(dirs.personas, n),
            active: n === store.config.persona.active
          }));
          const worldbooks = listMarkdown(dirs.worldbooks).map((n) => {
            const text = readMarkdown(dirs.worldbooks, n);
            const entries = parseWorldbook(text);
            return {
              name: n,
              preview: preview(text),
              entries: entries.length,
              keys: entries.reduce((acc, e) => acc + e.keys.length, 0),
              size: markdownSize(dirs.worldbooks, n),
              active: n === (store.config.worldbook?.active ?? "")
            };
          });
          const memes = loadMemeBook(dirs.memes);
          return {
            ok: true,
            value: {
              personas,
              worldbooks,
              activePersona: store.config.persona.active,
              activeWorldbook: store.config.worldbook?.active ?? "",
              memesEnabled: store.config.memes?.enabled !== false,
              memesCount: countMemes(memes),
              dirs
            }
          };
        }
        case "lore.read": {
          const kind = String(payload?.kind ?? "persona");
          const name2 = safeName(String(payload?.name ?? ""));
          if (!name2) return fail("bad-request", "\u540D\u5B57\u4E0D\u80FD\u4E3A\u7A7A\u3002");
          const dirs = loreDirs();
          const dir = kind === "worldbook" ? dirs.worldbooks : dirs.personas;
          return { ok: true, value: { name: name2, content: readMarkdown(dir, name2) } };
        }
        case "lore.save": {
          const kind = String(payload?.kind ?? "persona");
          const name2 = safeName(String(payload?.name ?? ""));
          const content = String(payload?.content ?? "");
          if (!name2) return fail("bad-request", "\u540D\u5B57\u4E0D\u80FD\u4E3A\u7A7A\u3002");
          if (!content.trim()) return fail("bad-request", "\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A\u3002");
          const dirs = loreDirs();
          const dir = kind === "worldbook" ? dirs.worldbooks : dirs.personas;
          try {
            writeMarkdown(dir, name2, content);
          } catch (error) {
            return fail("lore-write-failed", `\u5199\u5165\u5931\u8D25\uFF1A${String(error)}`);
          }
          log("info", `\u5DF2\u4FDD\u5B58${kind === "worldbook" ? "\u4E16\u754C\u4E66" : "\u4EBA\u8BBE"}\u300C${name2}\u300D\uFF08${content.length} \u5B57\u7B26\uFF09`);
          return { ok: true, value: { name: name2, content } };
        }
        case "lore.delete": {
          const kind = String(payload?.kind ?? "persona");
          const name2 = safeName(String(payload?.name ?? ""));
          if (!name2) return fail("bad-request", "\u540D\u5B57\u4E0D\u80FD\u4E3A\u7A7A\u3002");
          const dirs = loreDirs();
          const dir = kind === "worldbook" ? dirs.worldbooks : dirs.personas;
          try {
            deleteMarkdown(dir, name2);
          } catch (error) {
            return fail("lore-delete-failed", `\u5220\u9664\u5931\u8D25\uFF1A${String(error)}`);
          }
          if (kind === "worldbook") {
            if ((store.config.worldbook?.active ?? "") === name2) {
              store.patch({ worldbook: { ...store.config.worldbook, active: "" } });
            }
          } else if (store.config.persona.active === name2) {
            store.patch({ persona: { ...store.config.persona, active: "" } });
          }
          log("info", `\u5DF2\u5220\u9664${kind === "worldbook" ? "\u4E16\u754C\u4E66" : "\u4EBA\u8BBE"}\u300C${name2}\u300D`);
          return { ok: true, value: { name: name2 } };
        }
        case "lore.setActive": {
          const kind = String(payload?.kind ?? "persona");
          const name2 = safeName(String(payload?.name ?? ""));
          if (kind === "worldbook") {
            const next2 = store.patch({ worldbook: { ...store.config.worldbook, active: name2 } });
            return { ok: true, value: { active: next2.worldbook?.active ?? "" } };
          }
          const next = store.patch({ persona: { ...store.config.persona, active: name2 } });
          return { ok: true, value: { active: next.persona?.active ?? "" } };
        }
        // 兼容旧前端：persona.save / delete / setActive 转成 lore.*
        case "persona.save": {
          const cardName = safeName(String(payload?.name ?? "").trim());
          const content = String(payload?.content ?? "");
          if (!cardName) return fail("bad-request", "\u4EBA\u8BBE\u540D\u4E0D\u80FD\u4E3A\u7A7A\u3002");
          if (!content.trim()) return fail("bad-request", "\u4EBA\u8BBE\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A\u3002");
          writeMarkdown(loreDirs().personas, cardName, content);
          return { ok: true, value: store.config.persona };
        }
        case "persona.delete": {
          const cardName = safeName(String(payload?.name ?? ""));
          deleteMarkdown(loreDirs().personas, cardName);
          if (store.config.persona.active === cardName) {
            store.patch({ persona: { ...store.config.persona, active: "" } });
          }
          return { ok: true, value: store.config.persona };
        }
        case "persona.setActive": {
          const cardName = safeName(String(payload?.name ?? ""));
          const next = store.patch({ persona: { ...store.config.persona, active: cardName } });
          return { ok: true, value: next.persona };
        }
        case "sessions.list": {
          return { ok: true, value: sessionMap.list() };
        }
        case "owner.set": {
          const rawPeer = String(payload?.peer ?? "").trim();
          if (rawPeer) {
            const binding = sessionMap.get(rawPeer);
            if (!binding) return fail("no-binding", "\u8BF7\u5148\u9009\u62E9\u5DF2\u7ED1\u5B9A\u7684\u79C1\u804A\u5BF9\u7AEF\u4F5C\u4E3A\u4E3B\u4EBA\u3002");
            if (binding.peerType !== "contact") return fail("not-contact", "\u4E3B\u4EBA\u53EA\u80FD\u6307\u5B9A\u79C1\u804A\u5BF9\u7AEF\uFF08\u4E0D\u80FD\u662F\u7FA4\u804A\uFF09\u3002");
            store.patch({ ownerPeerId: rawPeer });
            log("info", `\u5DF2\u6307\u5B9A\u4E3B\u4EBA\u79C1\u804A\uFF1A${rawPeer}`);
          } else {
            store.patch({ ownerPeerId: "" });
            log("info", "\u5DF2\u53D6\u6D88\u4E3B\u4EBA\u6307\u5B9A");
          }
          return { ok: true, value: { ownerPeerId: store.config.ownerPeerId, config: sanitizeConfig(store.config) } };
        }
        case "group.members": {
          const peer = String(payload?.peer ?? "").trim();
          if (!peer) return fail("bad-request", "\u7F3A\u5C11\u7FA4 peer\u3002");
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u7FA4\u6210\u5458\u3002");
          const members = await bridge.groupMembers(peer);
          return { ok: true, value: { peer, members } };
        }
        case "sessions.unbind": {
          const peer = String(payload?.peer ?? "");
          if (peer) {
            sessionMap.remove(peer);
            const handle = handles.get(peer);
            if (handle) {
              void handle.dispose().catch(() => void 0);
              handles.delete(peer);
            }
          }
          return { ok: true, value: sessionMap.list() };
        }
        case "sessions.clearMemory": {
          const peer = String(payload?.peer ?? "");
          if (!peer) return fail("bad-request", "\u7F3A\u5C11\u5BF9\u7AEF peer\u3002");
          if (inFlightPeers.has(peer)) {
            return fail("peer-busy", "\u8BE5\u5BF9\u8BDD\u6B63\u5728\u751F\u6210\u56DE\u590D\uFF0C\u8BF7\u7B49\u56DE\u590D\u7ED3\u675F\u540E\u518D\u6E05\u7A7A\u3002");
          }
          const binding = sessionMap.get(peer);
          if (!binding) return fail("no-binding", "\u8BE5\u5BF9\u7AEF\u6CA1\u6709\u53EF\u6E05\u7A7A\u7684\u4F1A\u8BDD\u7ED1\u5B9A\u3002");
          const handle = handles.get(peer);
          if (handle) {
            void handle.dispose().catch(() => void 0);
            handles.delete(peer);
          }
          sessionMap.remove(peer);
          const sid = binding.sessionId;
          scheduleTurns.delete(sid);
          openTurns.delete(sid);
          for (const key of [...scheduleAnswers.keys()]) {
            if (key.startsWith(`${sid}:`)) scheduleAnswers.delete(key);
          }
          lastReplied.delete(peer);
          peerQueues.delete(peer);
          try {
            memoryHandle?.clearScope(peer);
          } catch {
          }
          log("info", `\u5DF2\u6E05\u7A7A ${peer} \u7684\u4F1A\u8BDD\u8BB0\u5FC6\uFF0C\u4E0B\u6B21\u6D88\u606F\u5C06\u4F7F\u7528\u5168\u65B0\u4F1A\u8BDD`);
          return { ok: true, value: sessionMap.list() };
        }
        case "update.check": {
          const value = await checkForUpdate(store.config.github.repo, payload?.channel);
          return { ok: true, value };
        }
        case "update.install": {
          const channel = normalizeUpdateChannel(payload?.channel);
          const r = await startUpdate(channel);
          if (!r.started && !/更新进行中/.test(r.message)) {
            return fail("update-not-started", r.message);
          }
          return { ok: true, value: { running: true, message: r.message, channel } };
        }
        // 朋友圈缓存预览（诊断用）：看本地 DB 里到底有什么、字段叫什么。
        case "moments.preview": {
          if (bridge.status !== "running") {
            return fail("bridge-not-running", "\u5FAE\u4FE1\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u670B\u53CB\u5708\u7F13\u5B58\u3002");
          }
          const limit = Math.max(1, Math.min(30, Number(payload?.limit ?? 10) || 10));
          const evt = await bridge.request({ type: "moments_debug", limit }, 3e4);
          if (!evt) return fail("timeout", "\u8BFB\u53D6\u8D85\u65F6\uFF08\u6865\u63A5\u6CA1\u6709\u54CD\u5E94\uFF09\u3002");
          if (evt.error) return fail("moments-preview-failed", String(evt.error));
          return { ok: true, value: evt.data ?? { total: 0, fields: [], items: [] } };
        }
        case "care.test": {
          const requested = String(payload?.peer ?? "").trim();
          const peer = requested || sessionMap.list()[0]?.peer || "";
          if (!peer) return fail("no-peer", "\u6CA1\u6709\u53EF\u7528\u7684\u5BF9\u7AEF\uFF0C\u8BF7\u5148\u6536\u53D1\u4E00\u6761\u6D88\u606F\u5EFA\u7ACB\u7ED1\u5B9A\u3002");
          void careFire(peer, true);
          return { ok: true, value: { peer } };
        }
        case "moments.list": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u8BFB\u670B\u53CB\u5708\u3002");
          const evt = await bridge.request({ type: "moments_list", limit: Number(payload?.limit ?? 20) });
          if (!evt) return fail("timeout", "\u8BFB\u670B\u53CB\u5708\u8D85\u65F6\u3002");
          if (evt.error) return fail("moments-error", String(evt.error));
          return { ok: true, value: evt.data ?? [] };
        }
        case "accounts.list": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u679A\u4E3E\u8D26\u53F7\u3002");
          const evt = await bridge.request({ type: "accounts_list" });
          if (!evt) return fail("timeout", "\u679A\u4E3E\u8D26\u53F7\u8D85\u65F6\u3002");
          if (evt.error) return fail("accounts-error", String(evt.error));
          return { ok: true, value: { accounts: evt.accounts ?? [], current: String(evt.current ?? "") } };
        }
        case "moments.interact": {
          if (bridge.status !== "running") return fail("not-running", "\u6865\u63A5\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u4E92\u52A8\u3002");
          const evt = await bridge.request({
            type: "moments_interact",
            publisher: String(payload?.publisher ?? ""),
            keyword: String(payload?.keyword ?? ""),
            momentId: String(payload?.momentId ?? ""),
            action: String(payload?.action ?? ""),
            content: String(payload?.content ?? "")
          }, 6e4);
          if (!evt) return fail("timeout", "\u670B\u53CB\u5708\u4E92\u52A8\u8D85\u65F6\u3002");
          const result = String(evt.interaction ?? "interaction_failed");
          if (result !== "ok") return fail(result, result);
          return { ok: true, value: { result } };
        }
        case "model.list": {
          const value = await listModels();
          return { ok: true, value };
        }
        default:
          return fail("unknown-method", `\u672A\u77E5\u65B9\u6CD5: ${method}`);
      }
    } catch (error) {
      return fail("internal", String(error));
    }
  }
  async function listModels() {
    const llm = ctx.get("llm");
    const providers = typeof llm?.listProviders === "function" ? llm.listProviders() : [];
    const groups = [];
    for (const p of providers) {
      try {
        const models = await llm.listModels(p.id);
        groups.push({
          id: p.id,
          name: p.name,
          models: (models ?? []).map((m) => ({ id: m.id, name: m.name }))
        });
      } catch {
        groups.push({ id: p.id, name: p.name, models: [] });
      }
    }
    let current = { provider: "", model: "" };
    try {
      const sel = ctx.get("agentDefaultModel")?.currentSelection?.();
      if (sel?.provider && sel?.model) current = { provider: sel.provider, model: sel.model };
    } catch {
    }
    return { groups, current, selected: store.config.model };
  }
  async function checkForUpdate(repo, channelValue) {
    const version = PLUGIN_VERSION;
    const channel = normalizeUpdateChannel(channelValue);
    const label = channel === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248";
    if (!repo || !repo.includes("/")) {
      return { repo, channel, currentVersion: version, latestVersion: null, hasUpdate: false, message: "\u672A\u914D\u7F6E GitHub \u4ED3\u5E93\u3002" };
    }
    try {
      const release = await findLatestRelease(repo, channel);
      if (!release) {
        return {
          repo,
          channel,
          currentVersion: version,
          latestVersion: null,
          hasUpdate: false,
          message: channel === "stable" ? "\u4ED3\u5E93\u91CC\u8FD8\u6CA1\u6709\u6B63\u5F0F\u7248\u53D1\u5E03\u3002" : "\u4ED3\u5E93\u91CC\u8FD8\u6CA1\u6709\u53EF\u7528\u7684\u53D1\u5E03\u3002"
        };
      }
      const latest = release.version;
      const cmp = compareVersions(latest, version);
      const hasUpdate = cmp > 0;
      const message = hasUpdate ? `\u53D1\u73B0\u65B0${label} ${latest}` : cmp === 0 ? `\u5DF2\u662F\u6700\u65B0${label}\uFF08${latest}\uFF09\u3002` : `${label}\u6700\u65B0\u4E3A ${latest}\uFF0C\u4F4E\u4E8E\u5F53\u524D ${version}\uFF08\u4E0D\u4F1A\u81EA\u52A8\u964D\u7EA7\uFF09\u3002`;
      return {
        repo,
        channel,
        tag: release.tag,
        currentVersion: version,
        latestVersion: latest,
        latestPrerelease: release.prerelease,
        hasUpdate,
        url: release.url,
        message
      };
    } catch (error) {
      return { repo, channel, currentVersion: version, latestVersion: null, hasUpdate: false, message: String(error) };
    }
  }
  let rpcDispose = null;
  try {
    const connection = ctx.connection ?? ctx.get?.("connection");
    if (connection?.fetch && typeof connection.fetch.register === "function") {
      rpcDispose = connection.fetch.register({
        path: `/api/${RPC_ENDPOINT}`,
        methods: ["POST"],
        requestBody: "buffered",
        async fetch(request) {
          if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
          let body;
          try {
            body = await request.json();
          } catch {
            return new Response("body is not JSON", { status: 400 });
          }
          const rpcId = typeof body?.rpcId === "string" ? body.rpcId : "invalid";
          const call = body?.payload;
          const method = call?.method;
          const payload = call?.payload;
          const result = await rpcHandle(method, payload);
          return Response.json({ type: "server-response", rpcId, result });
        }
      });
      logger.info(`[${name}] \u7BA1\u7406 RPC \u5DF2\u6CE8\u518C: /api/${RPC_ENDPOINT}`);
    } else {
      logger.warn(`[${name}] connection.fetch \u4E0D\u53EF\u7528\uFF0C\u7BA1\u7406 UI \u7684 RPC \u5C06\u65E0\u6CD5\u4F7F\u7528\u3002`);
    }
  } catch (error) {
    logger.warn(`[${name}] \u6CE8\u518C\u7BA1\u7406 RPC \u5931\u8D25: ${String(error)}`);
  }
  try {
    if (typeof ctx.on === "function") {
      const dispose = ctx.on("session/event", onSessionEvent, { global: true });
      if (typeof dispose === "function") {
        const prev = rpcDispose;
        rpcDispose = async () => {
          dispose();
          await prev?.();
        };
      }
      logger.info(`[${name}] \u5B9A\u65F6\u4EFB\u52A1\u6295\u9012\u5DF2\u542F\u7528\uFF08\u76D1\u542C session/event\uFF09`);
      log("info", "\u5B9A\u65F6\u4EFB\u52A1\u6295\u9012\u5DF2\u542F\u7528\uFF08\u76D1\u542C session/event\uFF09");
      try {
        ctx.on(
          "agent-preset/selected",
          (sessionId) => {
            try {
              const ag = ctx.get?.("agents")?.get?.(String(sessionId));
              if (ag) ensurePersonaSection(ag.ctx ?? ag);
            } catch {
            }
          },
          { global: true }
        );
      } catch (error) {
        logger.warn(`[${name}] \u76D1\u542C agent-preset/selected \u5931\u8D25: ${String(error)}`);
      }
    } else {
      logger.warn(`[${name}] ctx.on \u4E0D\u53EF\u7528\uFF0C\u5B9A\u65F6\u4EFB\u52A1\u6295\u9012\u65E0\u6CD5\u542F\u7528\u3002`);
      log("warn", "ctx.on \u4E0D\u53EF\u7528\uFF0C\u5B9A\u65F6\u4EFB\u52A1\u6295\u9012\u65E0\u6CD5\u542F\u7528\u3002");
    }
  } catch (error) {
    logger.warn(`[${name}] \u8BA2\u9605 session/event \u5931\u8D25: ${String(error)}`);
    log("warn", `\u8BA2\u9605 session/event \u5931\u8D25\uFF1A${String(error)}`);
  }
  ctx.effect(() => {
    try {
      const sessions = ctx.sessions;
      const keys = sessions && typeof sessions === "object" ? Object.keys(sessions).slice(0, 12) : [];
      log(
        "debug",
        `\u542F\u52A8\u81EA\u68C0\uFF1Actx.on=${typeof ctx.on}\uFF0Cctx.sessions=${sessions ? "\u53EF\u7528" : "\u4E0D\u53EF\u7528"}` + (keys.length ? `\uFF08${keys.join(", ")}\uFF09` : "")
      );
    } catch {
    }
    if (store.config.autoStart) {
      void startBridge();
    }
    return () => {
      if (careTimer) clearInterval(careTimer);
      if (momentsTimer) clearInterval(momentsTimer);
      if (coldStartTimer) clearInterval(coldStartTimer);
      bridge.stop();
      void rpcDispose?.();
      for (const handle of handles.values()) {
        void handle.dispose().catch(() => void 0);
      }
      handles.clear();
      peerQueues.clear();
      inFlightPeers.clear();
      sessionMap.flush();
      memoryHandle?.close();
      try {
        momentsDispose?.();
      } catch {
      }
    };
  }, `${name}.lifecycle()`);
}
export {
  Config,
  apply,
  inject,
  name
};
