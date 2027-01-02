window.__ModuleLoader__.load({
  id: "dsh-wechat-connecter",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugin-src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var React3 = __toESM(require("react"), 1);

// plugin-src/client/api.ts
var RPC_ENDPOINT = "dsh-wechat-connecter/management";
var Api = class {
  constructor(connection) {
    this.connection = connection;
  }
  async call(method, payload = {}) {
    const result = await this.connection.rpc.call("/api", RPC_ENDPOINT, { method, payload });
    if (!result || typeof result !== "object" || typeof result.ok !== "boolean") {
      throw new Error("RPC \u54CD\u5E94\u683C\u5F0F\u9519\u8BEF");
    }
    if (result.ok !== true) {
      const error = result.error;
      throw new Error(error?.message ?? error?.code ?? "RPC \u8C03\u7528\u5931\u8D25");
    }
    return result.value;
  }
  status() {
    return this.call("bridge.status");
  }
  start() {
    return this.call("bridge.start");
  }
  stop() {
    return this.call("bridge.stop");
  }
  resetWatermark() {
    return this.call("bridge.resetWatermark");
  }
  listenerDiag() {
    return this.call("bridge.listenerDiag");
  }
  logs(afterSeq) {
    return this.call("bridge.logs", { afterSeq });
  }
  checkDeps() {
    return this.call("bridge.deps.check");
  }
  memoryGraph() {
    return this.call("bridge.memory.graph");
  }
  voiceCredential() {
    return this.call("voice.credential");
  }
  installDeps() {
    return this.call("bridge.deps.install");
  }
  repairPywin32() {
    return this.call("bridge.deps.repairPywin32");
  }
  /** 回退 wechatauto 到升级前版本（物理备份优先）。 */
  rollbackDeps() {
    return this.call("bridge.deps.rollback");
  }
  upgradeState(force = false) {
    return this.call("bridge.deps.upgradeState", { force });
  }
  sendActive(peer, text) {
    return this.call("bridge.sendActive", { peer, text });
  }
  /** 最近 40 条发送任务记录（新的在前）。 */
  sendTasks() {
    return this.call("bridge.sendTasks");
  }
  /** 发一条带随机编号的测试消息到「文件传输助手」。 */
  sendTest() {
    return this.call("bridge.sendTest");
  }
  /** 导出脱敏诊断包；includeLogs=true 才附带最近日志原文。 */
  exportDiagnostics(includeLogs = false) {
    return this.call("diag.export", { includeLogs });
  }
  listMoments(limit = 20) {
    return this.call("moments.list", { limit });
  }
  interactMoment(publisher, keyword, action, content = "", momentId = "") {
    return this.call("moments.interact", { publisher, keyword, action, content, momentId });
  }
  listAccounts() {
    return this.call("accounts.list");
  }
  careTest(peer = "") {
    return this.call("care.test", { peer });
  }
  getConfig() {
    return this.call("config.get");
  }
  /**
   * 保存配置。voiceApiKey 单独走一个字段：传字符串=设置新 Key，传 null=清除，
   * 不传=保持原值。这样前端不会因为拿到脱敏的空串而误清凭据。
   */
  setConfig(patch, voiceApiKey) {
    const payload = { patch };
    if (voiceApiKey !== void 0) payload.voiceApiKey = voiceApiKey === null ? "" : voiceApiKey;
    return this.call("config.set", payload);
  }
  savePersona(name, content) {
    return this.call("persona.save", { name, content });
  }
  // -- 朋友圈 --
  momentsPreview(limit = 10) {
    return this.call("moments.preview", { limit });
  }
  /** 可用 Agent 预设（DSH 0.3+ agentPresets 服务）。旧版返回 available:false。 */
  agentPresets() {
    return this.call("agentPresets.list");
  }
  // -- 梗库 --
  memesInfo() {
    return this.call("memes.info");
  }
  downloadMemes() {
    return this.call("memes.download");
  }
  // -- 人设 / 世界书 / 梗库（独立文件）--
  loreList() {
    return this.call("lore.list");
  }
  loreRead(kind, name) {
    return this.call("lore.read", { kind, name });
  }
  loreSave(kind, name, content) {
    return this.call("lore.save", { kind, name, content });
  }
  loreDelete(kind, name) {
    return this.call("lore.delete", { kind, name });
  }
  loreSetActive(kind, name) {
    return this.call("lore.setActive", { kind, name });
  }
  deletePersona(name) {
    return this.call("persona.delete", { name });
  }
  setActivePersona(name) {
    return this.call("persona.setActive", { name });
  }
  listSessions() {
    return this.call("sessions.list");
  }
  /** 读取群成员名单（成员级回复规则用；桥接需运行）。 */
  groupMembers(peer) {
    return this.call("group.members", { peer });
  }
  /** 指定 / 取消主人私聊（peer 传空串 = 取消）。 */
  setOwner(peer) {
    return this.call("owner.set", { peer });
  }
  /** 读取本机微信账号自己的昵称（「使用微信昵称」按钮用；桥接需运行）。 */
  selfNickname() {
    return this.call("account.info");
  }
  unbindSession(peer) {
    return this.call("sessions.unbind", { peer });
  }
  clearMemory(peer) {
    return this.call("sessions.clearMemory", { peer });
  }
  checkUpdate(channel = "prerelease") {
    return this.call("update.check", { channel });
  }
  installUpdate(channel = "prerelease") {
    return this.call("update.install", { channel });
  }
  listModels() {
    return this.call("model.list");
  }
  workspaceInfo() {
    return this.call("workspace.info");
  }
  setWorkspace(workspace) {
    return this.call("workspace.set", { workspace });
  }
};

// plugin-src/client/panels.tsx
var React2 = __toESM(require("react"), 1);

// plugin-src/client/graph3d.tsx
var React = __toESM(require("react"), 1);
var h = React.createElement;
var GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
var MIN_H = 520;
var PERSPECTIVE = 4;
function spherePositions(nodes, radius) {
  const sorted = [...nodes].sort((a, b) => {
    const byType = String(a.type).localeCompare(String(b.type));
    return byType !== 0 ? byType : String(a.id).localeCompare(String(b.id));
  });
  const n = Math.max(1, sorted.length);
  return sorted.map((node, i) => {
    const y = 1 - (i + 0.5) * 2 / n;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = i * GOLDEN_ANGLE;
    return {
      id: node.id,
      x: Math.cos(angle) * ring * radius,
      y: y * radius,
      z: Math.sin(angle) * ring * radius
    };
  });
}
function rotate(p, yaw, pitch) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  return { id: p.id, x: x1, y: p.y * cp - z1 * sp, z: p.y * sp + z1 * cp };
}
function project(p, yaw, pitch, zoom, w, hgt, radius) {
  const r = rotate(p, yaw, pitch);
  const k = radius * PERSPECTIVE;
  const scale = k / Math.max(k * 0.35, k + r.z) * zoom;
  const depth = Math.max(0, Math.min(1, (radius - r.z) / (2 * radius)));
  return {
    id: p.id,
    x: r.x,
    y: r.y,
    z: r.z,
    sx: w / 2 + r.x * scale,
    sy: hgt / 2 + r.y * scale,
    scale,
    depth
  };
}
var TYPE_COLORS = {
  scope: "#4c8bf5",
  core: "#f5a623",
  topic: "#30a46c"
};
var EDGE_STYLES = {
  "scope-core": { color: "rgba(245,166,35,.26)", width: 1, label: "\u6838\u5FC3\u5F52\u5C5E" },
  "scope-topic": { color: "rgba(48,164,108,.22)", width: 1, label: "\u4E3B\u9898\u5F52\u5C5E" },
  link: { color: "rgba(90,162,255,.72)", width: 1.6, label: "\u663E\u5F0F\u94FE\u63A5" },
  tag: { color: "rgba(180,140,245,.55)", width: 1.2, label: "\u5171\u4EAB\u6807\u7B7E" }
};
var EDGE_ORDER = ["link", "tag", "scope-core", "scope-topic"];
function MemoryGraph3D(props) {
  const { nodes, edges } = props;
  const wrapRef = React.useRef(null);
  const [size, setSize] = React.useState({ w: 720, h: props.height ?? MIN_H });
  const [yaw, setYaw] = React.useState(0.4);
  const [pitch, setPitch] = React.useState(-0.22);
  const [zoom, setZoom] = React.useState(1);
  const [hover, setHover] = React.useState(null);
  const [selected, setSelected] = React.useState(null);
  const [query, setQuery] = React.useState("");
  const [hiddenKinds, setHiddenKinds] = React.useState(/* @__PURE__ */ new Set());
  const drag = React.useRef(null);
  const [dragging, setDragging] = React.useState(false);
  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize({ w: Math.max(300, Math.round(rect.width)), h: Math.max(320, Math.round(props.height ?? MIN_H)) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [props.height]);
  const W = size.w;
  const H = size.h;
  const radius = Math.min(W, H) * 0.32;
  const base = React.useMemo(() => spherePositions(nodes, radius), [nodes, radius]);
  const projected = React.useMemo(
    () => base.map((p) => project(p, yaw, pitch, zoom, W, H, radius)).sort((a, b) => a.z - b.z),
    [base, yaw, pitch, zoom, W, H, radius]
  );
  const byId = React.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const posById = React.useMemo(() => new Map(projected.map((p) => [p.id, p])), [projected]);
  const visibleEdges = React.useMemo(
    () => edges.filter((e) => !hiddenKinds.has(e.kind)),
    [edges, hiddenKinds]
  );
  const focus = hover ?? selected;
  const neighbors = React.useMemo(() => {
    if (!focus) return null;
    const s = /* @__PURE__ */ new Set([focus]);
    for (const e of visibleEdges) {
      if (e.source === focus) s.add(e.target);
      if (e.target === focus) s.add(e.source);
    }
    return s;
  }, [focus, visibleEdges]);
  const matched = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const s = /* @__PURE__ */ new Set();
    for (const n of nodes) {
      if (n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)) s.add(n.id);
    }
    return s;
  }, [nodes, query]);
  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setZoom((z) => Math.max(0.45, Math.min(3, z * (e.deltaY > 0 ? 0.9 : 1.1))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const flyTo = (id) => {
    const p = base.find((b) => b.id === id);
    if (!p) return;
    const r = Math.hypot(p.x, p.z);
    setYaw(Math.atan2(p.x, p.z));
    setPitch(Math.max(-1.3, Math.min(1.3, r > 1 ? Math.atan2(-p.y, r) : 0)));
    setSelected(id);
  };
  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setYaw(drag.current.yaw + dx * 7e-3);
    setPitch(Math.max(-1.3, Math.min(1.3, drag.current.pitch + dy * 7e-3)));
  };
  const onUp = () => {
    drag.current = null;
    setDragging(false);
  };
  if (nodes.length === 0) {
    return h("p", { className: "wc-hint" }, "\u8BB0\u5FC6\u4E3A\u7A7A\uFF0C\u6682\u65E0\u53EF\u89C6\u5316\u5185\u5BB9\u3002Agent \u5199\u5165\u8BB0\u5FC6\u540E\u8FD9\u91CC\u4F1A\u751F\u6210 3D \u56FE\u8C31\u3002");
  }
  const labelFont = 12;
  const stats = {
    files: nodes.filter((n) => n.type !== "scope").length,
    links: edges.filter((e) => e.kind === "link").length,
    tags: edges.filter((e) => e.kind === "tag").length
  };
  const selectedNode = selected ? byId.get(selected) : null;
  const toggleKind = (kind) => {
    setHiddenKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };
  return h(
    "div",
    { className: "wc-graph-wrap" },
    // ---- 工具条 ----
    h(
      "div",
      { className: "wc-graph-tools" },
      h("input", {
        className: "wc-graph-search",
        placeholder: "\u641C\u7D22\u8BB0\u5FC6\uFF0C\u56DE\u8F66\u5B9A\u4F4D\u2026",
        value: query,
        onChange: (e) => setQuery(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter") {
            const first = nodes.find((n) => matched?.has(n.id));
            if (first) flyTo(first.id);
          }
        }
      }),
      h("button", {
        className: "wc-btn",
        onClick: () => {
          setYaw(0.4);
          setPitch(-0.22);
          setZoom(1);
          setSelected(null);
          setQuery("");
        },
        title: "\u91CD\u7F6E\u65CB\u8F6C\u4E0E\u7F29\u653E"
      }, "\u91CD\u7F6E\u89C6\u89D2"),
      h("span", { className: "wc-graph-stats" }, `${stats.files} \u7BC7 \xB7 ${stats.links} \u94FE\u63A5 \xB7 ${stats.tags} \u6807\u7B7E`)
    ),
    // ---- 画布 ----
    h(
      "div",
      { className: "wc-graph", ref: wrapRef, style: { minHeight: H } },
      h(
        "svg",
        {
          viewBox: `0 0 ${W} ${H}`,
          width: W,
          height: H,
          style: { touchAction: "none", cursor: dragging ? "grabbing" : "grab", display: "block", userSelect: "none" },
          onPointerDown: onDown,
          onPointerMove: onMove,
          onPointerUp: onUp,
          onPointerLeave: onUp,
          onClick: (e) => {
            if (e.target?.tagName === "svg") setSelected(null);
          }
        },
        // 球体轮廓：主圆 + 随俯仰压扁的赤道椭圆
        h(
          "g",
          { opacity: 0.5 },
          h("circle", {
            cx: W / 2,
            cy: H / 2,
            r: radius * zoom,
            fill: "none",
            stroke: "rgba(120,150,210,.16)",
            strokeWidth: 1,
            strokeDasharray: "4 6"
          }),
          h("ellipse", {
            cx: W / 2,
            cy: H / 2,
            rx: radius * zoom,
            ry: Math.max(2, radius * zoom * Math.abs(Math.sin(pitch))),
            fill: "none",
            stroke: "rgba(120,150,210,.12)",
            strokeWidth: 1
          })
        ),
        // 连线
        h(
          "g",
          null,
          visibleEdges.map((e, i) => {
            const a = posById.get(e.source);
            const b = posById.get(e.target);
            if (!a || !b) return null;
            const active = focus && (e.source === focus || e.target === focus);
            const dim = focus && !active;
            const style = EDGE_STYLES[e.kind] ?? { color: "rgba(150,160,180,.28)", width: 1, label: e.kind };
            return h("line", {
              key: `e${i}`,
              x1: a.sx,
              y1: a.sy,
              x2: b.sx,
              y2: b.sy,
              stroke: active ? "#7cb8ff" : style.color,
              strokeWidth: active ? style.width + 0.8 : style.width,
              opacity: dim ? 0.12 : 1
            });
          })
        ),
        // 节点
        h(
          "g",
          null,
          projected.map((p) => {
            const node = byId.get(p.id);
            if (!node) return null;
            const typeBase = node.type === "scope" ? 8.5 : 5.5;
            const degreeBoost = Math.min(7, Math.log2(1 + (node.degree ?? 0)) * 2.2);
            const r = Math.max(3, (typeBase + degreeBoost) * p.scale);
            const dim = neighbors && !neighbors.has(p.id) || matched && !matched.has(p.id);
            const showLabel = p.depth > 0.42 || focus === p.id || selected === p.id || Boolean(matched?.has(p.id));
            const label = node.label.length > 16 ? node.label.slice(0, 16) + "\u2026" : node.label;
            const ringed = selected === p.id || hover === p.id;
            return h(
              "g",
              {
                key: p.id,
                onMouseEnter: () => {
                  if (!dragging) setHover(p.id);
                },
                onMouseLeave: () => setHover(null),
                onClick: (e) => {
                  e.stopPropagation();
                  setSelected(p.id);
                },
                style: { cursor: "pointer" }
              },
              h("circle", {
                cx: p.sx,
                cy: p.sy,
                r,
                fill: TYPE_COLORS[node.type] ?? "#8b8f96",
                opacity: dim ? 0.16 : 0.45 + p.depth * 0.55,
                stroke: ringed ? "#fff" : "rgba(255,255,255,.22)",
                strokeWidth: ringed ? 2 : 0.8
              }),
              showLabel ? h("text", {
                x: p.sx + r + 4,
                y: p.sy + labelFont * 0.35,
                fontSize: labelFont,
                fontWeight: ringed ? 600 : 400,
                fill: selected === p.id ? "#fff" : "rgba(228,232,240,.92)",
                opacity: dim ? 0.14 : 1,
                stroke: "rgba(0,0,0,.55)",
                strokeWidth: 3,
                paintOrder: "stroke",
                strokeLinejoin: "round",
                style: { pointerEvents: "none" }
              }, label) : null
            );
          })
        )
      ),
      // 图例（可点：切换该种类边的显隐）
      h(
        "div",
        { className: "wc-graph-legend" },
        EDGE_ORDER.map((kind) => {
          const style = EDGE_STYLES[kind];
          const off = hiddenKinds.has(kind);
          return h(
            "button",
            {
              key: kind,
              className: `wc-legend-item${off ? " wc-legend-off" : ""}`,
              onClick: () => toggleKind(kind),
              title: off ? "\u70B9\u51FB\u663E\u793A" : "\u70B9\u51FB\u9690\u85CF"
            },
            h("i", { style: { background: style.color.replace(/[\d.]+\)$/, "1)") } }),
            style.label
          );
        }),
        h(
          "span",
          { className: "wc-hint", style: { marginLeft: "auto" } },
          `\u62D6\u62FD\u65CB\u8F6C / \u6EDA\u8F6E\u7F29\u653E \xB7 ${Math.round(zoom * 100)}%`
        )
      )
    ),
    // ---- 详情卡 ----
    selectedNode ? h(
      "div",
      { className: "wc-graph-detail" },
      h(
        "div",
        { className: "wc-graph-detail-head" },
        h("span", { className: "wc-graph-dot", style: { background: TYPE_COLORS[selectedNode.type] ?? "#8b8f96" } }),
        h("strong", null, selectedNode.label),
        h(
          "span",
          { className: "wc-graph-detail-kind" },
          selectedNode.type === "scope" ? "\u4F5C\u7528\u57DF" : selectedNode.type === "core" ? "\u6838\u5FC3\u8BB0\u5FC6" : "\u4E3B\u9898\u8BB0\u5FC6"
        ),
        h("button", { className: "wc-btn", style: { marginLeft: "auto", padding: "2px 8px" }, onClick: () => setSelected(null) }, "\u5173\u95ED")
      ),
      h(
        "div",
        { className: "wc-graph-detail-body" },
        h("code", { className: "wc-graph-path" }, selectedNode.id),
        h("span", null, `${(selectedNode.size / 1024).toFixed(1)} KB \xB7 ${selectedNode.degree} \u6761\u5173\u8054`),
        selectedNode.tags?.length ? h("span", null, `\u6807\u7B7E\uFF1A${selectedNode.tags.join(" ")}`) : null
      )
    ) : null
  );
}

// plugin-src/client/panels.tsx
var h2 = React2.createElement;
var logCache = { logs: [], lastSeq: -1 };
function mergeLogs(existing, incoming) {
  const bySeq = /* @__PURE__ */ new Map();
  for (const l of existing) bySeq.set(l.seq, l);
  for (const l of incoming) bySeq.set(l.seq, l);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-500);
}
function sendReceiptLabel(state) {
  switch (state) {
    case "confirmed":
      return "\u5DF2\u786E\u8BA4";
    case "sent":
      return "\u5DF2\u53D1\u9001";
    case "unconfirmed":
      return "\u5F85\u6838\u5BF9";
    case "failed":
      return "\u5931\u8D25";
    case "generating":
      return "\u751F\u6210\u4E2D";
    case "sending":
      return "\u53D1\u9001\u4E2D";
    case "queued":
      return "\u6392\u961F\u4E2D";
    default:
      return state || "\u672A\u77E5";
  }
}
var CSS = `
.wc-mainPanel{box-sizing:border-box;height:100%;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:28px clamp(24px,4vw,48px) 48px}
.wc-mainPanel>*{width:100%;max-width:960px}
.wc-root{display:flex;flex-direction:column;gap:16px;font-size:13px;color:var(--dsw-alias-label-primary,#e6e6e6);width:100%;max-width:760px}
.wc-root *{box-sizing:border-box;min-width:0}
.wc-card{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:12px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.02))}
.wc-card-title{display:flex;align-items:center;gap:8px;margin:0;font-size:14px;font-weight:600;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.06))}
.wc-hint{font-size:12px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin:0;line-height:1.6}
.wc-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.wc-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-autoscroll{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--dsw-alias-label-secondary,#c9c9c9);cursor:pointer}

.wc-btn{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#e6e6e6);border-radius:8px;padding:7px 16px;font:inherit;font-size:13px;line-height:1.4;cursor:pointer;transition:all .15s}
.wc-btn:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-btn:disabled{opacity:.45;cursor:default}
.wc-btn-primary{border-color:var(--dsw-alias-state-business-primary,#3964fe);background:var(--dsw-alias-state-business-primary,#3964fe);color:#fff}
.wc-btn-primary:hover:not(:disabled){opacity:.9}
.wc-btn-danger{border-color:transparent;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding:5px 10px}
.wc-btn-danger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary,#f85149);background:rgba(248,81,73,.08)}

.wc-badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;padding:2px 10px;border-radius:999px;line-height:1.6}
.wc-badge::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.wc-badge-stopped{color:var(--dsw-alias-label-tertiary,#8a8a8a);background:rgba(138,138,138,.12)}
.wc-badge-starting{color:#4a9eff;background:rgba(74,158,255,.12)}
.wc-badge-running{color:var(--dsw-alias-state-success-primary,#3fb950);background:rgba(63,185,80,.12)}
.wc-badge-error{color:var(--dsw-alias-state-error-primary,#f85149);background:rgba(248,81,73,.12)}

/* \u5F00\u5173 */
.wc-switch{position:relative;display:inline-block;width:38px;height:22px;flex-shrink:0;cursor:pointer}
.wc-switch input{opacity:0;width:0;height:0}
.wc-slider{position:absolute;top:0;left:0;right:0;bottom:0;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.08));border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));border-radius:999px;transition:.2s}
.wc-slider::before{content:"";position:absolute;height:16px;width:16px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s}
.wc-switch input:checked + .wc-slider{background:var(--dsw-alias-state-business-primary,#3964fe);border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-switch input:checked + .wc-slider::before{transform:translateX(16px)}

/* \u8BBE\u7F6E\u884C */
.wc-setting{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:7px 0}
.wc-setting-disabled{opacity:.55}
.wc-setting-disabled .wc-setting-title{color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.wc-switch-disabled{cursor:not-allowed;filter:grayscale(.6)}
.wc-key-state{margin-left:8px;font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace}
.wc-input-group{display:flex;align-items:center;gap:8px;width:100%}
.wc-input-group>.wc-input{flex:1 1 auto;min-width:0}
.wc-input-group>.wc-btn{flex:0 0 auto;white-space:nowrap}
.wc-setting-info{display:flex;flex-direction:column;gap:2px}
.wc-setting-title{font-size:13px;line-height:1.5}
.wc-setting-desc{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);line-height:1.5}

/* \u8868\u5355\u5B57\u6BB5 */
.wc-field{display:flex;flex-direction:column;gap:6px;flex:1;min-width:180px}
.wc-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));border-radius:8px;overflow:hidden;width:fit-content}
.wc-seg-item{padding:6px 16px;font-size:12px;background:transparent;border:0;color:var(--dsw-alias-label-secondary,#c9c9c9);cursor:pointer;transition:background .15s,color .15s}
.wc-seg-item:hover{background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.06))}
.wc-seg-item+.wc-seg-item{border-left:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14))}
.wc-seg-active{background:var(--dsw-alias-bg-accent,#4c8bf5);color:#fff;font-weight:600}
.wc-graph{display:flex;flex-direction:column;border-radius:10px;background:radial-gradient(circle at 50% 45%,rgba(76,139,245,.12),rgba(0,0,0,.20));overflow:hidden;position:relative}
.wc-graph-legend{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);border-top:1px solid rgba(255,255,255,.06)}
.wc-graph-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:middle}
.wc-graph-wrap{display:flex;flex-direction:column;gap:8px}
.wc-graph-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-graph-search{flex:1;min-width:140px;background:rgba(255,255,255,.04);border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));border-radius:8px;padding:6px 10px;font-size:12px;color:var(--dsw-alias-label-primary,#e6e6e6);outline:none}
.wc-graph-search:focus{border-color:rgba(90,162,255,.5)}
.wc-graph-stats{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);white-space:nowrap}
.wc-legend-item{display:inline-flex;align-items:center;border:0;background:transparent;color:inherit;font:inherit;font-size:11px;padding:2px 6px;border-radius:6px;cursor:pointer}
.wc-legend-item:hover{background:rgba(255,255,255,.06)}
.wc-legend-off{opacity:.35;text-decoration:line-through}
.wc-graph-detail{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:rgba(255,255,255,.03)}
.wc-graph-detail-head{display:flex;align-items:center;gap:8px;font-size:12px}
.wc-graph-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0}
.wc-graph-detail-kind{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding:1px 6px;border-radius:5px;background:rgba(255,255,255,.07)}
.wc-graph-detail-body{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:11px;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-graph-path{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:#7cb8ff;background:rgba(90,162,255,.1);padding:2px 7px;border-radius:5px;word-break:break-all}
.wc-link{color:var(--dsw-alias-label-accent,#5aa2ff);text-decoration:none;border-bottom:1px dashed rgba(90,162,255,.45);word-break:break-all}
.wc-link:hover{color:#7cb8ff;border-bottom-style:solid}
.wc-progress{display:flex;flex-direction:column;gap:6px;margin:2px 0 4px}
.wc-progress-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-progress-pct{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-primary,#e6e6e6)}
.wc-progress-track{height:6px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;position:relative}
.wc-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#4c8bf5,#6aa8ff);transition:width .25s ease}
.wc-progress-ok{background:linear-gradient(90deg,#2ea043,#57c96a)}
.wc-progress-bad{background:linear-gradient(90deg,#d1453b,#f0705f)}
.wc-progress-indeterminate{width:35%!important;animation:wc-indeterminate 1.1s ease-in-out infinite}
@keyframes wc-indeterminate{0%{transform:translateX(-100%)}100%{transform:translateX(320%)}}
.wc-progress-line{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-input,.wc-select,.wc-textarea{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#e6e6e6);border-radius:8px;padding:7px 11px;font:inherit;font-size:13px;width:100%;transition:border-color .15s}
.wc-input:focus,.wc-select:focus,.wc-textarea:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-select{appearance:none;cursor:pointer}
.wc-textarea{min-height:150px;resize:vertical;font-family:ui-monospace,Consolas,monospace;font-size:12px;line-height:1.7}

/* \u65E5\u5FD7\uFF1A\u56FA\u5B9A\u6DF1\u8272\u5E95 + \u56FA\u5B9A\u6D45\u8272\u5B57\uFF0C\u4E0D\u968F\u4E3B\u9898\u53D8\u5316\uFF08\u6D45\u8272\u4E3B\u9898\u4E0B\u7EE7\u627F\u6D45\u8272\u5B57\u4F1A\u770B\u4E0D\u89C1\uFF09 */
.wc-log{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));background:#0d1117;color:#c9d1d9;border-radius:10px;padding:10px 12px;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.6;height:280px;overflow:auto;white-space:pre-wrap;word-break:break-all}
.wc-log-line{display:block;color:#c9d1d9}
.wc-log-time{color:#6e7681;margin-right:8px}
.wc-log .error{color:#ff7b72}
.wc-log .warn{color:#d29922}

/* \u4F1A\u8BDD\u7ED1\u5B9A */
.wc-sessions{display:flex;flex-direction:column;gap:8px}
.wc-session-row{display:flex;align-items:center;gap:10px;font-size:12px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:8px;padding:8px 12px}
.wc-session-peer{font-family:ui-monospace,Consolas,monospace;font-weight:600}
.wc-session-id{color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace;font-size:11px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* \u4EBA\u8BBE\u5361 */
.wc-persona-card{display:flex;align-items:center;gap:12px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:10px;padding:10px 14px}
.wc-persona-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.wc-persona-title{display:flex;align-items:center;gap:8px}
.wc-persona-name{font-weight:600;font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-divider{height:1px;background:var(--dsw-alias-border-l2,rgba(255,255,255,.1));margin:6px 0}
.wc-persona-preview{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wc-persona-actions{display:flex;align-items:center;gap:4px;flex-shrink:0}

.wc-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#f85149)}
.wc-success{font-size:12px;color:var(--dsw-alias-state-success-primary,#3fb950)}

/* \u9876\u680F\u5206\u6BB5 tab\uFF08\u5BF9\u9F50\u58C1\u7EB8\u5F15\u64CE\u98CE\u683C\uFF09 */
.wc-tabs{display:flex;align-items:center;gap:4px;background:var(--dsw-alias-bg-layer-2,rgba(20,22,27,.92));border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08));border-radius:10px;padding:4px;overflow-x:auto;position:sticky;top:0;z-index:30;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 4px 12px rgba(0,0,0,.18)}
.wc-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#c9c9c9);font:inherit;font-size:13px;padding:7px 16px;border-radius:7px;cursor:pointer;white-space:nowrap;transition:all .15s;flex-shrink:0}
.wc-tab:hover{color:var(--dsw-alias-label-primary,#e6e6e6);background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.05))}
.wc-tab-active{background:var(--dsw-alias-bg-layer-4,rgba(255,255,255,.12));color:var(--dsw-alias-label-primary,#e6e6e6);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.wc-pane{display:flex;flex-direction:column;gap:16px}

/* \u4F9D\u8D56\u5B89\u88C5\u8FDB\u5EA6 */
.wc-progress-wrap{display:flex;flex-direction:column;gap:6px;margin-top:4px}
.wc-progress-track{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.08));overflow:hidden}
.wc-progress-fill{height:100%;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3964fe);transition:width .25s}
.wc-progress-line{font-size:11px;font-family:ui-monospace,Consolas,monospace;color:var(--dsw-alias-label-tertiary,#8a8a8a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;
function injectCss() {
  const tagId = "dsh-wechat-connecter/main.css";
  if (typeof document !== "undefined" && !document.querySelector(`style[data-plugin-css="${tagId}"]`)) {
    const tag = document.createElement("style");
    tag.dataset.plugin = "dsh-wechat-connecter";
    tag.dataset.pluginCss = tagId;
    tag.textContent = CSS;
    document.head.appendChild(tag);
  }
}
injectCss();
function usePoll(cb, ms) {
  React2.useEffect(() => {
    cb();
    const timer = setInterval(cb, ms);
    return () => clearInterval(timer);
  }, [cb, ms]);
}
function Switch(props) {
  return h2(
    "label",
    { className: "wc-switch" + (props.disabled ? " wc-switch-disabled" : "") },
    h2("input", {
      type: "checkbox",
      checked: props.checked,
      disabled: props.disabled,
      onChange: (e) => {
        if (!props.disabled) props.onChange(e.target.checked);
      }
    }),
    h2("span", { className: "wc-slider" })
  );
}
function SettingRow(props) {
  return h2(
    "div",
    { className: "wc-setting" + (props.disabled ? " wc-setting-disabled" : ""), "aria-disabled": props.disabled || void 0 },
    h2(
      "div",
      { className: "wc-setting-info" },
      h2("div", { className: "wc-setting-title" }, props.title),
      props.desc ? h2("div", { className: "wc-setting-desc" }, props.desc) : null
    ),
    h2(Switch, { checked: props.checked, disabled: props.disabled, onChange: props.onChange })
  );
}
function fmtTime(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function formatMomentTime(ts) {
  if (!ts) return "\u672A\u77E5\u65F6\u95F4";
  const d = new Date(ts * 1e3);
  const p = (n) => String(n).padStart(2, "0");
  const now = /* @__PURE__ */ new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return sameDay ? `\u4ECA\u5929 ${hm}` : `${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}`;
}
function WechatPanel(props) {
  const { api } = props;
  const [status, setStatus] = React2.useState("stopped");
  const [lastError, setLastError] = React2.useState("");
  const [config, setConfig] = React2.useState(null);
  const [logs, setLogs] = React2.useState(logCache.logs);
  const lastSeqRef = React2.useRef(logCache.lastSeq);
  const [autoScroll, setAutoScroll] = React2.useState(true);
  const [busy, setBusy] = React2.useState(false);
  const [notice, setNotice] = React2.useState(null);
  const [depsInstalling, setDepsInstalling] = React2.useState(false);
  const [depsInfo, setDepsInfo] = React2.useState(null);
  const [upgradeInfo, setUpgradeInfo] = React2.useState(null);
  const [updateResult, setUpdateResult] = React2.useState(null);
  const [updateChannel, setUpdateChannel] = React2.useState("prerelease");
  const [updating, setUpdating] = React2.useState(false);
  const [updateProgress, setUpdateProgress] = React2.useState(null);
  const [updateNotice, setUpdateNotice] = React2.useState(null);
  const [sessions, setSessions] = React2.useState([]);
  const [models, setModels] = React2.useState(null);
  const [depsProgress, setDepsProgress] = React2.useState(null);
  const [activeTab, setActiveTab] = React2.useState("bridge");
  const [accounts, setAccounts] = React2.useState([]);
  const [careTestPeer, setCareTestPeer] = React2.useState("");
  const logBox = React2.useRef(null);
  const [workspaceInfo, setWorkspaceInfo] = React2.useState(null);
  const [workspaceInput, setWorkspaceInput] = React2.useState("");
  const [workspaceNotice, setWorkspaceNotice] = React2.useState(null);
  const [graphData, setGraphData] = React2.useState(null);
  const [graphLoading, setGraphLoading] = React2.useState(false);
  const [voiceCred, setVoiceCred] = React2.useState({ available: false, source: "none" });
  const [voiceNotice, setVoiceNotice] = React2.useState(null);
  const [voiceKeyInput, setVoiceKeyInput] = React2.useState("");
  const [groupEditPeer, setGroupEditPeer] = React2.useState("");
  const [groupMembers, setGroupMembers] = React2.useState([]);
  const [groupMembersLoading, setGroupMembersLoading] = React2.useState(false);
  const [groupMembersError, setGroupMembersError] = React2.useState("");
  const [groupNotice, setGroupNotice] = React2.useState(null);
  const [sendTasks, setSendTasks] = React2.useState([]);
  const [onlyProblems, setOnlyProblems] = React2.useState(false);
  const [sendTestBusy, setSendTestBusy] = React2.useState(false);
  const [sendTestResult, setSendTestResult] = React2.useState(null);
  const [sendNotice, setSendNotice] = React2.useState(null);
  const [diagIncludeLogs, setDiagIncludeLogs] = React2.useState(false);
  const [diagBusy, setDiagBusy] = React2.useState(false);
  const [diagResult, setDiagResult] = React2.useState(null);
  const [peerEditPeer, setPeerEditPeer] = React2.useState("");
  const [peerNotice, setPeerNotice] = React2.useState(null);
  const [botNameNotice, setBotNameNotice] = React2.useState(null);
  const [presetInfo, setPresetInfo] = React2.useState(null);
  const [memesStatus, setMemesStatus] = React2.useState({ downloading: false, progress: null });
  const [memesNotice, setMemesNotice] = React2.useState(null);
  const [momentPreview, setMomentPreview] = React2.useState(null);
  const [momentPreviewLoading, setMomentPreviewLoading] = React2.useState(false);
  const [momentPreviewError, setMomentPreviewError] = React2.useState(null);
  const [personaName, setPersonaName] = React2.useState("");
  const [personaContent, setPersonaContent] = React2.useState("");
  const [editing, setEditing] = React2.useState(null);
  const [personaNotice, setPersonaNotice] = React2.useState(null);
  const [personaError, setPersonaError] = React2.useState(null);
  const personaFileRef = React2.useRef(null);
  const [loreKind, setLoreKind] = React2.useState("persona");
  const [loreList, setLoreList] = React2.useState(null);
  const refreshStatus = React2.useCallback(async () => {
    try {
      const s = await api.status();
      setStatus(s.status);
      setLastError(s.lastError);
      setConfig(s.config);
      setDepsInstalling(s.depsInstalling);
      setDepsProgress(s.depsProgress ?? null);
      if (s.upgradeState) setUpgradeInfo(s.upgradeState);
      if (s.upgradeResult && !s.depsInstalling) {
        setNotice({ kind: s.upgradeResult.ok ? "success" : "error", text: s.upgradeResult.message });
      }
      setUpdating(Boolean(s.updating));
      setUpdateProgress(s.updateProgress ?? null);
      setMemesStatus({
        downloading: Boolean(s.memesDownloading),
        progress: s.memesProgress ?? null
      });
      if (s.updateResult && !s.updating) setUpdateNotice(s.updateResult);
      if (s.depsResult && !s.depsInstalling) setDepsInfo(s.depsResult);
    } catch {
    }
  }, [api]);
  const refreshLogs = React2.useCallback(async () => {
    try {
      const r = await api.logs(lastSeqRef.current);
      if (r.logs.length > 0) {
        const merged = mergeLogs(logCache.logs, r.logs);
        logCache.logs = merged;
        logCache.lastSeq = r.lastSeq;
        lastSeqRef.current = r.lastSeq;
        setLogs(merged);
      }
    } catch {
    }
  }, [api]);
  React2.useEffect(() => {
    void refreshStatus();
    void api.listSessions().then(setSessions).catch(() => void 0);
    void api.listModels().then(setModels).catch(() => void 0);
    void api.workspaceInfo().then((info) => {
      setWorkspaceInfo(info);
      setWorkspaceInput(info.custom);
    }).catch(() => void 0);
  }, [api, refreshStatus]);
  const refreshGraph = React2.useCallback(() => {
    setGraphLoading(true);
    void api.memoryGraph().then((g) => setGraphData({ nodes: g.nodes ?? [], edges: g.edges ?? [], empty: Boolean(g.empty) })).catch(() => setGraphData({ nodes: [], edges: [], empty: true })).finally(() => setGraphLoading(false));
  }, [api]);
  React2.useEffect(() => {
    if (activeTab === "memory") refreshGraph();
  }, [activeTab, refreshGraph]);
  const refreshVoiceCred = React2.useCallback(() => {
    void api.voiceCredential().then((s) => setVoiceCred({ available: Boolean(s.available), source: String(s.source ?? "none") })).catch(() => setVoiceCred({ available: false, source: "none" }));
  }, [api]);
  React2.useEffect(() => {
    if (activeTab === "reply") refreshVoiceCred();
  }, [activeTab, refreshVoiceCred, config?.voiceApiKeySet]);
  usePoll(refreshStatus, updating || depsInstalling ? 500 : 2e3);
  usePoll(refreshLogs, 1e3);
  const refreshSendTasks = React2.useCallback(() => {
    void api.sendTasks().then((r) => setSendTasks(r.tasks ?? [])).catch(() => void 0);
  }, [api]);
  React2.useEffect(() => {
    if (activeTab !== "bridge") return;
    refreshSendTasks();
    const timer = setInterval(refreshSendTasks, 2e3);
    return () => clearInterval(timer);
  }, [activeTab, refreshSendTasks]);
  React2.useLayoutEffect(() => {
    const box = logBox.current;
    if (!box || !autoScroll) return;
    const stick = () => {
      box.scrollTop = box.scrollHeight;
    };
    stick();
    const raf1 = requestAnimationFrame(() => {
      stick();
      requestAnimationFrame(stick);
    });
    return () => cancelAnimationFrame(raf1);
  }, [logs, autoScroll]);
  const refreshLore = React2.useCallback(() => {
    void api.loreList().then(setLoreList).catch(() => setLoreList(null));
  }, [api]);
  React2.useEffect(() => {
    if (activeTab === "persona") refreshLore();
  }, [activeTab, refreshLore]);
  React2.useEffect(() => {
    if (activeTab !== "persona" || presetInfo) return;
    api.agentPresets().then((r) => setPresetInfo(r)).catch(() => setPresetInfo({ available: false, presets: [] }));
  }, [activeTab, presetInfo, api]);
  if (!config) return h2("div", { className: "wc-root" }, h2("p", { className: "wc-hint" }, "\u52A0\u8F7D\u4E2D\u2026"));
  const run = (fn) => {
    setBusy(true);
    setNotice(null);
    return fn().then((result) => {
      setNotice({ kind: "success", text: result?.message ?? "\u5B8C\u6210" });
      void refreshStatus();
    }).catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) })).finally(() => setBusy(false));
  };
  const patch = (p, voiceApiKey) => voiceApiKey === void 0 ? api.setConfig(p).then(setConfig) : api.setConfig(p, voiceApiKey).then(setConfig);
  const gcfg = config.group;
  const gDefaults = {
    enabled: false,
    idleMinutes: 60,
    window: "09:00-23:00",
    minGapMinutes: 120,
    maxPerDay: 2,
    ...gcfg.coldStart ?? {}
  };
  const gPerGroup = gcfg.perGroup ?? {};
  const groupPeers = sessions.filter((s) => s.binding.peerType === "group" || s.peer.endsWith("@chatroom"));
  const saveGroupPatch = (p, okText) => {
    setGroupNotice(null);
    return patch({ group: { ...config.group, ...p } }).then(() => {
      if (okText) setGroupNotice({ kind: "success", text: okText });
    }).catch((e) => setGroupNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const setGroupDefaults = (p) => {
    void saveGroupPatch(p);
  };
  const saveGroupRule = (peer, rule) => saveGroupPatch({ perGroup: { ...gPerGroup, [peer]: rule } }, "\u5DF2\u4FDD\u5B58\u8BE5\u7FA4\u8BBE\u7F6E");
  const clearGroupRule = (peer) => {
    if (!window.confirm("\u6E05\u9664\u8BE5\u7FA4\u7684\u5355\u72EC\u8BBE\u7F6E\uFF1F\u6E05\u9664\u540E\u8BE5\u7FA4\u8DDF\u968F\u5168\u5C40\u7FA4\u804A\u8BBE\u7F6E\u3002")) return;
    const next = { ...gPerGroup };
    delete next[peer];
    saveGroupPatch({ perGroup: next }, "\u5DF2\u6E05\u9664\u8BE5\u7FA4\u5355\u72EC\u8BBE\u7F6E");
  };
  const loadGroupMembers = (peer) => {
    setGroupMembers([]);
    setGroupMembersError("");
    setGroupMembersLoading(true);
    api.groupMembers(peer).then((r) => setGroupMembers(r.members ?? [])).catch((e) => setGroupMembersError(String(e?.message ?? e))).finally(() => setGroupMembersLoading(false));
  };
  const toggleGroupEditor = (peer) => {
    if (groupEditPeer === peer) {
      setGroupEditPeer("");
      return;
    }
    setGroupEditPeer(peer);
    loadGroupMembers(peer);
  };
  const setMemberOverride = (peer, wxid, next) => {
    const rule = { ...gPerGroup[peer] ?? {} };
    const members = { ...rule.members ?? {} };
    if (next === null || next.mode === "follow" && next.probability === void 0) {
      delete members[wxid];
    } else {
      members[wxid] = next;
    }
    void saveGroupRule(peer, { ...rule, members });
  };
  const setOwnerPeer = (peer) => {
    setGroupNotice(null);
    api.setOwner(peer).then((r) => {
      if (r?.config) setConfig(r.config);
      setGroupNotice({ kind: "success", text: r.ownerPeerId ? `\u5DF2\u8BBE\u4E3A\u4E3B\u4EBA\uFF1A${r.ownerPeerId}` : "\u5DF2\u53D6\u6D88\u4E3B\u4EBA" });
      void refreshStatus();
    }).catch((e) => setGroupNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const doSendTest = () => {
    if (!window.confirm("\u5411\u5FAE\u4FE1\u300C\u6587\u4EF6\u4F20\u8F93\u52A9\u624B\u300D\u53D1\u9001\u4E00\u6761\u5E26\u968F\u673A\u7F16\u53F7\u7684\u6D4B\u8BD5\u6D88\u606F\uFF1F\n\n\u4F1A\u771F\u5B9E\u53D1\u9001\u4E00\u6761\u6D88\u606F\uFF0C\u7528\u4E8E\u6838\u5BF9\u53D1\u9001\u94FE\u8DEF\u4E0E\u56DE\u6267\u3002")) return;
    setSendNotice(null);
    setSendTestResult(null);
    setSendTestBusy(true);
    api.sendTest().then((r) => {
      setSendTestResult(r);
      setSendNotice(null);
      refreshSendTasks();
    }).catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) })).finally(() => setSendTestBusy(false));
  };
  const doExportDiag = () => {
    setSendNotice(null);
    setDiagBusy(true);
    api.exportDiagnostics(diagIncludeLogs).then((r) => {
      setDiagResult(r);
      setSendNotice({ kind: "success", text: `\u8BCA\u65AD\u5305\u5DF2\u5BFC\u51FA\uFF1A${r.path}` });
    }).catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) })).finally(() => setDiagBusy(false));
  };
  const peersCfg = config.peers ?? {};
  const savePeerOverride = (peer, next) => {
    const all = { ...peersCfg };
    const cleaned = {};
    for (const [k, v] of Object.entries(next)) {
      if (v !== void 0) cleaned[k] = v;
    }
    if (Object.keys(cleaned).length) all[peer] = cleaned;
    else delete all[peer];
    setPeerNotice(null);
    patch({ peers: all }).then(() => setPeerNotice({ kind: "success", text: `\u5DF2\u66F4\u65B0\u5BF9\u7AEF\u8BBE\u7F6E\uFF1A${peer}` })).catch((e) => setPeerNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const useWechatNickname = () => {
    setBotNameNotice(null);
    api.selfNickname().then((r) => {
      const n = String(r.nickname ?? "").trim();
      if (!n) {
        setBotNameNotice("\u6CA1\u8BFB\u5230\u5FAE\u4FE1\u6635\u79F0\uFF08\u53EF\u80FD\u5FAE\u4FE1\u672A\u767B\u5F55\u6216\u8D26\u53F7\u7F13\u5B58\u65E0\u6635\u79F0\uFF09\uFF0C\u8BF7\u624B\u52A8\u586B\u5199\u7535\u8111\u5FAE\u4FE1\u767B\u5F55\u8D26\u53F7\u7684\u6635\u79F0\u3002");
        return;
      }
      return patch({ botName: n }).then(() => setBotNameNotice(`\u5DF2\u586B\u5165\u5FAE\u4FE1\u6635\u79F0\uFF1A${n}`));
    }).catch((e) => setBotNameNotice(String(e?.message ?? e)));
  };
  const triBool = (value, globalValue, onChange) => h2(
    "select",
    {
      className: "wc-select",
      value: value === void 0 ? "" : value ? "on" : "off",
      onChange: (e) => {
        const v = e.target.value;
        onChange(v === "" ? void 0 : v === "on");
      }
    },
    h2("option", { value: "" }, `\u8DDF\u968F\u5168\u5C40\uFF08${globalValue ? "\u5F00" : "\u5173"}\uFF09`),
    h2("option", { value: "on" }, "\u5F00\u542F"),
    h2("option", { value: "off" }, "\u5173\u95ED")
  );
  const renderPeerEditor = (s) => {
    const peer = s.peer;
    const o = peersCfg[peer] ?? {};
    const field = (label, node) => h2("div", { className: "wc-field", style: { minWidth: "180px" } }, h2("span", { className: "wc-label" }, label), node);
    return h2(
      "div",
      { className: "wc-section", style: { marginTop: "4px" } },
      h2(SettingRow, {
        title: "\u6682\u505C\u8BE5\u5BF9\u7AEF",
        desc: "\u6682\u505C\u540E\u8BE5\u804A\u5929\u53D1\u6765\u7684\u6D88\u606F\u76F4\u63A5\u5FFD\u7565\uFF08\u4E0D\u5EFA\u4F1A\u8BDD\u3001\u4E0D\u8C03\u6A21\u578B\u3001\u4E0D\u56DE\u590D\uFF09\uFF0C\u7ED1\u5B9A\u4E0E\u5386\u53F2\u4FDD\u7559\uFF1B\u6062\u590D\u540E\u53EA\u5904\u7406\u65B0\u6D88\u606F",
        checked: Boolean(o.paused),
        onChange: (v) => savePeerOverride(peer, { ...o, paused: v ? true : void 0 })
      }),
      h2(
        "div",
        { className: "wc-row" },
        field("\u628A\u56FE\u7247\u53D1\u7ED9\u6A21\u578B", triBool(o.sendImages, config.media?.sendImages !== false, (v) => savePeerOverride(peer, { ...o, sendImages: v }))),
        field("\u957F\u671F\u8BB0\u5FC6", triBool(o.memoryEnabled, config.memory.enabled !== false, (v) => savePeerOverride(peer, { ...o, memoryEnabled: v }))),
        field("\u670B\u53CB\u5708\u5DE5\u5177", triBool(o.momentsEnabled, config.moments.enabled !== false, (v) => savePeerOverride(peer, { ...o, momentsEnabled: v }))),
        s.binding.peerType === "contact" ? field("\u79C1\u804A\u56DE\u590D\u7B56\u7565", h2(
          "select",
          {
            className: "wc-select",
            value: o.replyStrategy ?? "",
            onChange: (e) => savePeerOverride(peer, { ...o, replyStrategy: e.target.value === "" ? void 0 : e.target.value })
          },
          h2("option", { value: "" }, `\u8DDF\u968F\u5168\u5C40\uFF08${config.private.replyStrategy === "mention" ? "\u4EC5\u70B9\u540D" : "\u59CB\u7EC8\u56DE\u590D"}\uFF09`),
          h2("option", { value: "always" }, "\u59CB\u7EC8\u56DE\u590D"),
          h2("option", { value: "mention" }, "\u4EC5\u70B9\u540D/\u89E6\u53D1\u8BCD\u65F6\u56DE\u590D")
        )) : null
      ),
      Object.keys(o).length > 0 ? h2(
        "div",
        { className: "wc-actions" },
        h2("button", {
          className: "wc-btn wc-btn-danger",
          onClick: () => {
            setPeerNotice(null);
            const all = { ...peersCfg };
            delete all[peer];
            patch({ peers: all }).then(() => setPeerNotice({ kind: "success", text: "\u5DF2\u6E05\u9664\u8BE5\u5BF9\u7AEF\u8986\u76D6" })).catch((e) => setPeerNotice({ kind: "error", text: String(e?.message ?? e) }));
          }
        }, "\u6E05\u9664\u8BE5\u5BF9\u7AEF\u8986\u76D6")
      ) : null
    );
  };
  const numInput = (value, placeholder, min, max, onValue) => h2("input", {
    className: "wc-input",
    type: "number",
    min,
    max,
    placeholder,
    value: value ?? "",
    onChange: (e) => {
      const raw = e.target.value;
      if (raw === "") return onValue(void 0);
      onValue(Math.min(max, Math.max(min, Number(raw) || 0)));
    }
  });
  const renderGroupEditor = (peer, rule) => {
    const cs = { ...gDefaults, ...rule.coldStart ?? {} };
    const ruleMembers = rule.members ?? {};
    const merged = [];
    const seen = /* @__PURE__ */ new Set();
    for (const m of groupMembers) {
      if (!m.username || seen.has(m.username)) continue;
      seen.add(m.username);
      merged.push({ username: m.username, name: m.name || m.username, known: true });
    }
    for (const wxid of Object.keys(ruleMembers)) {
      if (seen.has(wxid)) continue;
      seen.add(wxid);
      merged.push({ username: wxid, name: wxid, known: false });
    }
    return h2(
      "div",
      { className: "wc-section", style: { marginTop: "8px" } },
      h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u672C\u7FA4\u63D2\u8BDD\u6982\u7387\uFF080-100\uFF0C\u7559\u7A7A\u8DDF\u968F\u5168\u5C40\uFF09"),
          numInput(rule.probability, String(gcfg.probability ?? 0), 0, 100, (v) => saveGroupRule(peer, { ...rule, probability: v }))
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u672C\u7FA4\u51B7\u5374\uFF08\u79D2\uFF09"),
          numInput(rule.cooldownSec, String(gcfg.cooldownSec ?? 120), 0, 86400, (v) => saveGroupRule(peer, { ...rule, cooldownSec: v }))
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u6BCF\u5206\u949F\u4E0A\u9650\uFF080=\u4E0D\u9650\uFF09"),
          numInput(rule.maxPerMinute, String(gcfg.maxPerMinute ?? 0), 0, 600, (v) => saveGroupRule(peer, { ...rule, maxPerMinute: v }))
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u8FFD\u95EE\u7A97\u53E3\uFF08\u5206\u949F\uFF09"),
          numInput(rule.followUpMinutes, String(gcfg.followUpMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, followUpMinutes: v }))
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u9759\u9ED8\u65F6\u957F\uFF08\u5206\u949F\uFF0C0=\u5173\uFF09"),
          numInput(rule.silenceMinutes, String(gcfg.silenceMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, silenceMinutes: v }))
        )
      ),
      h2(SettingRow, {
        title: "\u672C\u7FA4\u9632\u62A2\u7B54",
        desc: "\u522B\u4EBA\u6B63\u5728\u5BF9\u8BDD\u65F6\u4E0D\u968F\u673A\u63D2\u8BDD\uFF08\u70B9\u540D/\u5F15\u7528\u4E0D\u53D7\u5F71\u54CD\uFF09",
        checked: rule.antiInterrupt ?? gcfg.antiInterrupt ?? true,
        onChange: (v) => saveGroupRule(peer, { ...rule, antiInterrupt: v })
      }),
      h2(SettingRow, {
        title: "\u672C\u7FA4\u51B7\u573A\u5F00\u8BDD\u9898",
        desc: "\u8BE5\u7FA4\u5B89\u9759\u591F\u4E45\u540E\u8BA9\u6A21\u578B\u6309\u4EBA\u8BBE\u81EA\u7136\u5F00\u4E2A\u8BDD\u9898\uFF08\u9700\u5728\u6B64\u5355\u72EC\u5F00\u542F\uFF09",
        checked: Boolean(rule.coldStart?.enabled),
        onChange: (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, enabled: v } })
      }),
      rule.coldStart?.enabled ? h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u5B89\u9759\u591A\u4E45\u540E\uFF08\u5206\u949F\uFF09"),
          numInput(rule.coldStart?.idleMinutes, String(gDefaults.idleMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, idleMinutes: v } }))
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u65F6\u95F4\u7A97"),
          h2("input", {
            className: "wc-input",
            type: "text",
            placeholder: gDefaults.window,
            value: rule.coldStart?.window ?? "",
            spellCheck: false,
            onChange: (e) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, window: e.target.value } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09"),
          numInput(rule.coldStart?.minGapMinutes, String(gDefaults.minGapMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, minGapMinutes: v } }))
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u6BCF\u65E5\u4E0A\u9650"),
          numInput(rule.coldStart?.maxPerDay, String(gDefaults.maxPerDay), 0, 50, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, maxPerDay: v } }))
        )
      ) : null,
      h2("div", { className: "wc-label", style: { marginTop: "8px" } }, "\u6210\u5458\u7EA7\u8986\u76D6"),
      groupMembersLoading ? h2("p", { className: "wc-hint" }, "\u6B63\u5728\u8BFB\u53D6\u7FA4\u6210\u5458\u2026") : null,
      groupMembersError ? h2("p", { className: "wc-error" }, `\u8BFB\u53D6\u7FA4\u6210\u5458\u5931\u8D25\uFF1A${groupMembersError}\uFF08\u53EF\u5148\u7528\u4E0B\u65B9\u5DF2\u6709\u6210\u5458\u8BBE\u7F6E\uFF09`) : null,
      merged.length === 0 ? h2("p", { className: "wc-hint" }, "\u6682\u65E0\u6210\u5458\u540D\u5355\uFF08\u6865\u63A5\u672A\u8FD0\u884C\u6216\u8BE5\u7FA4\u6CA1\u6709\u6210\u5458\u7F13\u5B58\uFF09\u3002") : merged.map((m) => {
        const mo = ruleMembers[m.username];
        const mode = mo?.mode ?? "follow";
        return h2(
          "div",
          { className: "wc-row", key: m.username, style: { alignItems: "center" } },
          h2("span", { style: { minWidth: "120px" } }, m.name, h2("span", { className: "wc-hint", style: { marginLeft: "6px" } }, m.username)),
          h2(
            "select",
            {
              className: "wc-select",
              value: mode,
              onChange: (e) => {
                const v = e.target.value;
                if (v === "follow" && mo?.probability === void 0) setMemberOverride(peer, m.username, null);
                else setMemberOverride(peer, m.username, { mode: v, ...mo?.probability !== void 0 ? { probability: mo.probability } : {} });
              }
            },
            h2("option", { value: "follow" }, "\u8DDF\u968F\u672C\u7FA4"),
            h2("option", { value: "always" }, "\u666E\u901A\u53D1\u8A00\u5FC5\u56DE"),
            h2("option", { value: "at_only" }, "\u4EC5\u88AB @ / \u5F15\u7528\u65F6\u56DE\u590D"),
            h2("option", { value: "never" }, "\u4E0D\u56DE\u590D\u6B64\u6210\u5458")
          ),
          h2(
            "div",
            { className: "wc-field", style: { width: "140px" } },
            numInput(mo?.probability, "\u5355\u72EC\u6982\u7387%", 0, 100, (v) => {
              if (v === void 0 && mode === "follow") setMemberOverride(peer, m.username, null);
              else setMemberOverride(peer, m.username, { mode, ...v !== void 0 ? { probability: v } : {} });
            })
          )
        );
      }),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", { className: "wc-btn wc-btn-danger", onClick: () => clearGroupRule(peer) }, "\u6E05\u9664\u8BE5\u7FA4\u5355\u72EC\u8BBE\u7F6E")
      )
    );
  };
  const groupRuleSection = h2(
    "div",
    { className: "wc-section" },
    h2("div", { className: "wc-card-title" }, "\u7FA4\u804A\u89C4\u5219"),
    h2("p", { className: "wc-hint" }, "\u9ED8\u8BA4\u5168\u90E8\u5173\u95ED\uFF0C\u4FDD\u6301\u65E7\u884C\u4E3A\u3002\u6309\u7FA4\u7684\u8986\u76D6\u4F18\u5148\u4E8E\u5168\u5C40\uFF1B\u6210\u5458\u8986\u76D6\u4F18\u5148\u4E8E\u672C\u7FA4\u3002\u6982\u7387\u63D2\u8BDD\u4EC5\u7528\u4E8E\u975E\u70B9\u540D/\u975E\u8FFD\u95EE\u7684\u666E\u901A\u95F2\u804A\uFF0C\u70B9\u540D\u4E0E\u5F15\u7528\u6C38\u8FDC\u56DE\u590D\u3002"),
    h2(
      "div",
      { className: "wc-row" },
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u63D2\u8BDD\u6982\u7387\uFF080-100\uFF09"),
        numInput(gcfg.probability ?? 0, "0", 0, 100, (v) => setGroupDefaults({ probability: v ?? 0 }))
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u63D2\u8BDD\u51B7\u5374\uFF08\u79D2\uFF09"),
        numInput(gcfg.cooldownSec ?? 120, "120", 0, 86400, (v) => setGroupDefaults({ cooldownSec: v ?? 120 }))
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u6BCF\u5206\u949F\u4E0A\u9650\uFF080=\u4E0D\u9650\uFF09"),
        numInput(gcfg.maxPerMinute ?? 0, "0", 0, 600, (v) => setGroupDefaults({ maxPerMinute: v ?? 0 }))
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u8FFD\u95EE\u7A97\u53E3\uFF08\u5206\u949F\uFF09"),
        numInput(gcfg.followUpMinutes ?? 0, "0", 0, 1440, (v) => setGroupDefaults({ followUpMinutes: v ?? 0 }))
      )
    ),
    h2(SettingRow, {
      title: "\u9632\u62A2\u7B54",
      desc: "\u522B\u4EBA\u6B63\u5728\u5BF9\u8BDD\u65F6\u4E0D\u968F\u673A\u63D2\u8BDD\uFF08\u70B9\u540D/\u5F15\u7528\u4E0D\u53D7\u5F71\u54CD\uFF09",
      checked: gcfg.antiInterrupt ?? true,
      onChange: (v) => setGroupDefaults({ antiInterrupt: v })
    }),
    h2(SettingRow, {
      title: "\u9759\u9ED8\u6307\u4EE4\uFF08\u4EC5\u4E3B\u4EBA\u53EF\u89E6\u53D1\uFF09",
      desc: "\u5F00\u542F\u540E\uFF0C\u4E3B\u4EBA\u5728\u7FA4\u91CC @\u673A\u5668\u4EBA \u8BF4\u300C\u95ED\u5634 / \u5B89\u9759\u70B9\u300D\u4F1A\u9759\u9ED8\u4E00\u6BB5\u65F6\u95F4\uFF1B\u4E3B\u4EBA\u518D @ \u6216\u5F15\u7528\u673A\u5668\u4EBA\u53EF\u63D0\u524D\u5524\u56DE",
      checked: (gcfg.silenceMinutes ?? 0) > 0,
      onChange: (v) => setGroupDefaults({ silenceMinutes: v ? 10 : 0 })
    }),
    (gcfg.silenceMinutes ?? 0) > 0 ? h2(
      "div",
      { className: "wc-row" },
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u9759\u9ED8\u65F6\u957F\uFF08\u5206\u949F\uFF09"),
        numInput(gcfg.silenceMinutes ?? 10, "10", 0, 1440, (v) => setGroupDefaults({ silenceMinutes: v ?? 10 }))
      )
    ) : null,
    h2(SettingRow, {
      title: "\u51B7\u573A\u5F00\u8BDD\u9898\uFF08\u5168\u5C40\u9ED8\u8BA4\uFF09",
      desc: "\u7FA4\u91CC\u5B89\u9759\u591F\u4E45\u540E\u8BA9\u6A21\u578B\u6309\u4EBA\u8BBE\u81EA\u7136\u5F00\u4E2A\u8BDD\u9898\uFF1B\u5EFA\u8BAE\u6309\u7FA4\u5355\u72EC\u5F00\u542F",
      checked: gDefaults.enabled,
      onChange: (v) => setGroupDefaults({ coldStart: { ...gDefaults, enabled: v } })
    }),
    gDefaults.enabled ? h2(
      "div",
      { className: "wc-row" },
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u5B89\u9759\u591A\u4E45\u540E\uFF08\u5206\u949F\uFF09"),
        numInput(gDefaults.idleMinutes, "60", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, idleMinutes: v ?? 60 } }))
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u65F6\u95F4\u7A97"),
        h2("input", {
          className: "wc-input",
          type: "text",
          placeholder: "09:00-23:00",
          spellCheck: false,
          value: gDefaults.window,
          onChange: (e) => setGroupDefaults({ coldStart: { ...gDefaults, window: e.target.value } })
        })
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09"),
        numInput(gDefaults.minGapMinutes, "120", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, minGapMinutes: v ?? 120 } }))
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u6BCF\u65E5\u4E0A\u9650"),
        numInput(gDefaults.maxPerDay, "2", 0, 50, (v) => setGroupDefaults({ coldStart: { ...gDefaults, maxPerDay: v ?? 2 } }))
      )
    ) : null,
    h2("div", { className: "wc-label", style: { marginTop: "10px" } }, `\u6309\u7FA4\u8BBE\u7F6E\uFF08${groupPeers.length}\uFF09`),
    groupPeers.length === 0 ? h2("p", { className: "wc-hint" }, "\u8FD8\u6CA1\u6709\u7FA4\u804A\u7ED1\u5B9A\u5230\u4F1A\u8BDD\u3002\u6536\u5230\u7FA4\u6D88\u606F\u540E\u4F1A\u81EA\u52A8\u51FA\u73B0\u5728\u8FD9\u91CC\u3002") : groupPeers.map((s) => {
      const rule = gPerGroup[s.peer] ?? {};
      const opened = groupEditPeer === s.peer;
      const overridden = Object.keys(rule).length > 0;
      return h2(
        "div",
        { key: s.peer, className: "wc-section", style: { marginBottom: "6px", padding: "8px" } },
        h2(
          "div",
          { className: "wc-row", style: { justifyContent: "space-between", alignItems: "center" } },
          h2("span", { className: "wc-session-peer" }, `${s.binding.displayName || s.peer}\uFF08${s.peer}\uFF09`),
          h2(
            "span",
            { style: { display: "inline-flex", gap: "6px", alignItems: "center" } },
            overridden ? h2("span", { className: "wc-badge" }, "\u5DF2\u8986\u76D6") : null,
            h2("button", { className: "wc-btn", onClick: () => toggleGroupEditor(s.peer) }, opened ? "\u6536\u8D77" : "\u8BBE\u7F6E")
          )
        ),
        opened ? renderGroupEditor(s.peer, rule) : null
      );
    }),
    groupNotice ? h2("p", { className: groupNotice.kind === "error" ? "wc-error" : "wc-success" }, groupNotice.text) : null
  );
  const badge = status === "running" ? h2("span", { className: "wc-badge wc-badge-running" }, "\u8FD0\u884C\u4E2D") : status === "starting" ? h2("span", { className: "wc-badge wc-badge-starting" }, "\u542F\u52A8\u4E2D") : status === "error" ? h2("span", { className: "wc-badge wc-badge-error" }, "\u9519\u8BEF") : h2("span", { className: "wc-badge wc-badge-stopped" }, "\u5DF2\u505C\u6B62");
  const modelValue = config.model?.provider && config.model?.model ? `${config.model.provider}/${config.model.model}` : "";
  const followLabel = models?.current?.provider ? `\u8DDF\u968F\u9ED8\u8BA4\uFF08${models.current.provider} / ${models.current.model}\uFF09` : "\u8DDF\u968F\u9ED8\u8BA4\uFF08\u5DE5\u4F5C\u533A\uFF09";
  const onModelChange = (v) => {
    if (!v) return patch({ model: { provider: "", model: "" } });
    const idx = v.indexOf("/");
    const provider = v.slice(0, idx);
    const model = v.slice(idx + 1);
    return patch({ model: { provider, model } });
  };
  const persona = config.persona ?? {};
  const cards = persona.cards ?? {};
  const cardNames = Object.keys(cards).sort();
  const applyWorkspace = () => {
    setWorkspaceNotice(null);
    api.setWorkspace(workspaceInput).then((info) => {
      setWorkspaceInfo(info);
      setWorkspaceInput(info.custom);
      setWorkspaceNotice({ kind: "success", text: `\u5DF2\u5E94\u7528\uFF1A${info.effective}` });
      void refreshStatus();
    }).catch((e) => setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const resetWorkspace = () => {
    setWorkspaceNotice(null);
    api.setWorkspace("").then((info) => {
      setWorkspaceInfo(info);
      setWorkspaceInput("");
      setWorkspaceNotice({ kind: "success", text: "\u5DF2\u6062\u590D\u9ED8\u8BA4\u5DE5\u4F5C\u533A" });
      void refreshStatus();
    }).catch((e) => setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const saveLore = () => {
    const trimmed = personaName.trim();
    if (!trimmed) return setPersonaError("\u540D\u5B57\u4E0D\u80FD\u4E3A\u7A7A");
    if (!personaContent.trim()) return setPersonaError("\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
    setPersonaError(null);
    api.loreSave(loreKind, trimmed, personaContent).then(() => {
      setPersonaNotice(`\u5DF2\u4FDD\u5B58\u300C${trimmed}\u300D\u5230 ${loreKind === "persona" ? "personas" : "worldbooks"}/`);
      setPersonaName("");
      setPersonaContent("");
      setEditing(null);
      refreshLore();
    }).catch((err) => setPersonaError(String(err?.message ?? err ?? "\u4FDD\u5B58\u5931\u8D25")));
  };
  const loadMomentPreview = () => {
    setMomentPreviewError(null);
    setMomentPreviewLoading(true);
    api.momentsPreview(10).then((r) => setMomentPreview(r)).catch((err) => setMomentPreviewError(String(err?.message ?? err ?? "\u8BFB\u53D6\u5931\u8D25"))).finally(() => setMomentPreviewLoading(false));
  };
  const startEdit = (n) => {
    setEditing(n);
    setPersonaName(n);
    setPersonaNotice(null);
    setPersonaError(null);
    api.loreRead(loreKind, n).then((r) => setPersonaContent(r.content ?? "")).catch(() => setPersonaContent(""));
  };
  const tabs = [
    { key: "bridge", label: "\u6865\u63A5" },
    { key: "reply", label: "\u56DE\u590D" },
    { key: "persona", label: "\u4EBA\u8BBE" },
    { key: "memory", label: "\u8BB0\u5FC6" },
    { key: "active", label: "\u4E3B\u52A8" },
    { key: "workspace", label: "\u5DE5\u4F5C\u533A" },
    { key: "moments", label: "\u670B\u53CB\u5708" },
    { key: "update", label: "\u66F4\u65B0" }
  ];
  const installProgress = depsInstalling && depsProgress ? h2(
    "div",
    { className: "wc-progress-wrap" },
    h2(
      "div",
      { className: "wc-progress-track" },
      h2("div", {
        className: "wc-progress-fill",
        style: { width: `${Math.max(0, depsProgress.percent)}%` }
      })
    ),
    h2(
      "span",
      { className: "wc-progress-line" },
      `${depsProgress.percent >= 0 ? depsProgress.percent + "%" : "\u2026"} ${depsProgress.phase}${depsProgress.line ? " \xB7 " + depsProgress.line : ""}`
    )
  ) : null;
  return h2(
    "div",
    { className: "wc-root" },
    // -- 顶栏 tab --
    h2(
      "div",
      { className: "wc-tabs", role: "tablist" },
      ...tabs.map(
        (t) => h2("button", {
          key: t.key,
          role: "tab",
          className: "wc-tab" + (activeTab === t.key ? " wc-tab-active" : ""),
          "aria-selected": activeTab === t.key,
          onClick: () => setActiveTab(t.key)
        }, t.label)
      )
    ),
    // -- 桥接状态（bridge tab）--
    activeTab === "bridge" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u6865\u63A5\u72B6\u6001"),
      h2("div", { className: "wc-row" }, badge, lastError ? h2("span", { className: "wc-error" }, lastError) : null),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", { className: "wc-btn wc-btn-primary", disabled: busy || status === "running" || status === "starting", onClick: () => run(() => api.start()) }, "\u542F\u52A8\u6865\u63A5"),
        h2("button", { className: "wc-btn", disabled: busy || status === "stopped", onClick: () => run(() => api.stop()) }, "\u505C\u6B62\u6865\u63A5"),
        h2("button", { className: "wc-btn", disabled: busy || depsInstalling, onClick: () => run(() => api.checkDeps().then(setDepsInfo)) }, "\u68C0\u67E5\u4F9D\u8D56"),
        h2("button", { className: "wc-btn", disabled: busy || depsInstalling, title: "\u5B89\u88C5\u4F9D\u8D56\uFF1B\u5DF2\u88C5\u65E7\u7248 wechatauto \u65F6\u4F1A\u5148\u5907\u4EFD\u518D\u5347\u5230 GitHub \u6700\u65B0 release", onClick: () => run(() => api.installDeps()) }, depsInstalling ? "\u5B89\u88C5\u4E2D\u2026" : "\u5B89\u88C5\u4F9D\u8D56"),
        depsInfo?.importError ? h2("button", {
          className: "wc-btn wc-btn-primary",
          disabled: busy || depsInstalling,
          title: "\u5F3A\u5236\u91CD\u88C5\u4E0E\u5F53\u524D Python \u5339\u914D\u7684 pywin32\uFF08\u4FEE\u590D win32ui DLL \u52A0\u8F7D\u5931\u8D25\uFF09",
          onClick: () => run(() => api.repairPywin32())
        }, "\u4FEE\u590D pywin32") : null,
        notice ? h2("span", { className: notice.kind === "error" ? "wc-error" : "wc-success" }, notice.text) : null
      ),
      depsInfo ? h2(
        "div",
        {},
        h2("p", { className: "wc-hint" }, `Python: ${depsInfo.python || "\u2014"} \uFF5C wechatauto: ${depsInfo.wechatautoVersion || "\u672A\u5B89\u88C5"}`),
        depsInfo.message ? h2("p", { className: depsInfo.ok ? "wc-hint" : "wc-error" }, depsInfo.message) : null
      ) : null,
      installProgress,
      // -- wechatauto 版本 / 回退 --
      h2(
        "div",
        { className: "wc-section" },
        h2("div", { className: "wc-card-title" }, "wechatauto \u7248\u672C / \u56DE\u9000"),
        h2(
          "p",
          { className: "wc-hint" },
          `\u300C\u5B89\u88C5\u4F9D\u8D56\u300D\u4F1A\u81EA\u52A8\u88C5 GitHub \u4E0A wechatauto-replica \u7684\u6700\u65B0\u6B63\u5F0F release${upgradeInfo?.targetVersion ? `\uFF08\u5F53\u524D ${upgradeInfo.targetVersion}${upgradeInfo.targetSource === "fallback" ? "\uFF0C\u67E5\u8BE2\u5931\u8D25\u65F6\u9000\u56DE\u5185\u7F6E\u515C\u5E95\u7248\u672C" : ""}\uFF09` : ""}\u3002\u5DF2\u88C5\u65E7\u7248\u65F6\u4F1A\u5148\u7269\u7406\u5907\u4EFD\u518D\u5347\u7EA7\uFF0C\u5931\u8D25\u81EA\u52A8\u56DE\u9000\uFF1B\u88C5\u5B8C\u53EF\u4E00\u952E\u56DE\u5230\u5347\u7EA7\u524D\u7248\u672C\u3002`
        ),
        upgradeInfo?.state ? h2(
          "p",
          { className: "wc-hint" },
          `\u5F53\u524D\uFF1A${upgradeInfo.state.installedVersion || depsInfo?.wechatautoVersion || "\u2014"} \uFF5C \u6700\u65B0\uFF1A${upgradeInfo.targetVersion || "\u2014"} \uFF5C \u5907\u4EFD\uFF1A${upgradeInfo.state.fromVersion || "\u65E0"}`
        ) : null,
        upgradeInfo?.state?.message ? h2("p", {
          className: upgradeInfo.state.status === "failed" ? "wc-error" : "wc-hint"
        }, upgradeInfo.state.message) : null,
        h2(
          "div",
          { className: "wc-actions" },
          h2("button", {
            className: "wc-btn",
            disabled: busy || depsInstalling || !upgradeInfo?.state?.backupPath,
            title: "\u56DE\u9000\u5230\u5347\u7EA7\u524D\u7684\u7248\u672C\uFF08\u4ECE\u7269\u7406\u5907\u4EFD\u7CBE\u786E\u8FD8\u539F\uFF09",
            onClick: () => run(() => api.rollbackDeps())
          }, "\u56DE\u9000\u5230\u5347\u7EA7\u524D\u7248\u672C"),
          h2("button", {
            className: "wc-btn",
            disabled: busy || depsInstalling,
            title: "\u91CD\u65B0\u53BB GitHub \u67E5\u8BE2\u6700\u65B0 release",
            onClick: () => run(() => api.upgradeState(true).then(setUpgradeInfo))
          }, "\u5237\u65B0\u72B6\u6001")
        )
      )
    ),
    // -- 账号设置（bridge tab）--
    activeTab === "bridge" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u8D26\u53F7\u8BBE\u7F6E"),
      h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u56FA\u5B9A\u8D26\u53F7\uFF08\u53CC\u5F00\u5B88\u536B\uFF0C\u7559\u7A7A = \u81EA\u52A8\u63A2\u6D4B\uFF09"),
          h2("input", {
            className: "wc-input",
            placeholder: "\u4F8B\u5982 wxid_xxx\uFF0C\u6216\u7559\u7A7A\u81EA\u52A8",
            value: config.account ?? "",
            spellCheck: false,
            onChange: (e) => patch({ account: e.target.value })
          })
        ),
        h2("button", {
          className: "wc-btn",
          onClick: () => api.listAccounts().then((r) => setAccounts(r.accounts)).catch(() => setAccounts([]))
        }, "\u679A\u4E3E\u8D26\u53F7")
      ),
      accounts.length > 0 ? h2(
        "div",
        { className: "wc-actions" },
        h2("span", { className: "wc-hint" }, "\u672C\u673A\u8D26\u53F7\uFF1A"),
        accounts.map(
          (a) => h2("button", {
            className: "wc-btn",
            key: a,
            style: config.account === a ? { borderColor: "var(--dsw-alias-state-business-primary,#3964fe)" } : void 0,
            onClick: () => patch({ account: a })
          }, a)
        )
      ) : null,
      h2("p", { className: "wc-hint" }, "\u53CC\u5F00\u5FAE\u4FE1\u65F6\uFF0C\u56FA\u5B9A\u5230\u6307\u5B9A\u8D26\u53F7\u53EF\u907F\u514D\u8BFB\u5E93/\u53D1\u6D88\u606F\u843D\u5230\u9519\u8BEF\u7684\u8D26\u53F7\u3002\u6539\u5B8C\u9700\u91CD\u542F\u6865\u63A5\u751F\u6548\u3002")
    ),
    // -- 回复设置（reply tab）--
    activeTab === "reply" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u56DE\u590D\u8BBE\u7F6E"),
      h2(SettingRow, { title: "\u542F\u52A8 DSH \u81EA\u52A8\u542F\u52A8\u6865\u63A5", desc: "\u6253\u5F00 DSH \u540E\u81EA\u52A8\u62C9\u8D77 Python \u6865\u63A5\u8FDB\u7A0B", checked: config.autoStart, onChange: (v) => patch({ autoStart: v }) }),
      h2(SettingRow, { title: "\u5B9A\u65F6\u4EFB\u52A1\u6295\u9012", desc: "\u5B9A\u65F6/\u8BA1\u5212\u4EFB\u52A1\u5728\u7ED1\u5B9A\u4F1A\u8BDD\u91CC\u7684\u56DE\u590D\u4E5F\u53D1\u5230\u5FAE\u4FE1", checked: config.scheduledDelivery, onChange: (v) => patch({ scheduledDelivery: v }) }),
      h2(SettingRow, {
        title: "\u628A\u56FE\u7247\u53D1\u7ED9\u6A21\u578B\u770B",
        desc: "\u6536\u5230\u56FE\u7247\u65F6\u4E0B\u8F7D\u5E76\u4FDD\u7559\u6E90\u6587\u4EF6\uFF0C\u4F5C\u4E3A\u56FE\u7247\u76F4\u63A5\u6295\u7ED9\u591A\u6A21\u6001\u6A21\u578B\u5206\u6790\uFF08\u9700\u8981\u89C6\u89C9\u6A21\u578B\uFF1B\u5931\u8D25\u81EA\u52A8\u9000\u56DE\u300C[\u56FE\u7247]\u300D\u6587\u5B57\uFF09",
        checked: config.media?.sendImages ?? true,
        onChange: (v) => patch({ media: { ...config.media ?? { sendImages: true }, sendImages: v } })
      }),
      h2(SettingRow, {
        title: "\u8BED\u97F3\u8F6C\u6587\u5B57",
        desc: voiceCred.source === "manual" ? "\u5DF2\u586B\u5199 API Key\uFF0C\u5BF9\u65B9\u53D1\u7684\u8BED\u97F3\u4F1A\u8BC6\u522B\u6210\u6587\u5B57" : voiceCred.source === "dsh-file" ? "\u5C1A\u672A\u586B\u5199 API Key" : "\u5FC5\u987B\u5148\u586B\u5199 API Key \u624D\u80FD\u5F00\u542F\u8BED\u97F3\u8BC6\u522B",
        checked: Boolean(config.voiceRecognition),
        // 没填 Key 时禁止「打开」；已开启的仍允许「关闭」。
        disabled: !voiceCred.available && !config.voiceRecognition,
        onChange: (v) => {
          if (v && !voiceCred.available) {
            setVoiceNotice("\u65E0\u6CD5\u5F00\u542F\uFF1A\u8BF7\u5148\u5728\u4E0B\u65B9\u586B\u5199 API Key");
            return;
          }
          patch({ voiceRecognition: v }).catch((err) => setVoiceNotice(String(err?.message ?? err ?? "\u5F00\u542F\u5931\u8D25")));
        }
      }),
      // 只有「已开启但缺 Key」才需要额外警告；未开启时上面的描述已经说明原因。
      config.voiceRecognition && !voiceCred.available ? h2("p", { className: "wc-error" }, "\u8BED\u97F3\u8BC6\u522B\u5DF2\u5F00\u542F\u4F46\u7F3A\u5C11 API Key\uFF0C\u8BC6\u522B\u4F1A\u5931\u8D25\u3002\u8BF7\u586B\u5199\u6216\u5173\u95ED\u8BE5\u5F00\u5173\u3002") : null,
      voiceNotice ? h2("p", { className: "wc-error" }, voiceNotice) : null,
      voiceNotice ? h2("p", { className: "wc-error" }, voiceNotice) : null,
      // 凭据不可用时也要露出输入框，否则用户无处填写、永远解不开锁。
      config.voiceRecognition || !voiceCred.available ? h2(
        "div",
        { className: "wc-section" },
        h2(
          "div",
          { className: "wc-row", style: { alignItems: "flex-start" } },
          h2(
            "div",
            { className: "wc-field" },
            h2("span", { className: "wc-label" }, "\u670D\u52A1\u5546"),
            h2(
              "select",
              {
                className: "wc-input",
                value: config.voice?.provider ?? "deepseek",
                onChange: (e) => patch({ voice: { ...config.voice, provider: e.target.value } })
              },
              h2("option", { value: "deepseek" }, "DeepSeek"),
              h2("option", { value: "openai" }, "OpenAI \u517C\u5BB9")
            )
          ),
          h2(
            "div",
            { className: "wc-field" },
            h2(
              "span",
              { className: "wc-label" },
              "API Key",
              config.voiceApiKeySet ? h2("span", { className: "wc-key-state" }, `\u5DF2\u914D\u7F6E ${config.voiceApiKeyMask ?? ""}`) : null
            ),
            h2(
              "div",
              { className: "wc-input-group" },
              h2("input", {
                className: "wc-input",
                type: "password",
                autoComplete: "new-password",
                // 服务端不回传明文，这里只放用户新输入的内容。
                placeholder: config.voiceApiKeySet ? "\u7559\u7A7A\u5219\u4FDD\u6301\u73B0\u6709 Key" : "sk-\u2026",
                value: voiceKeyInput,
                onChange: (e) => {
                  setVoiceNotice(null);
                  setVoiceKeyInput(e.target.value);
                },
                onKeyDown: (e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                },
                onBlur: () => {
                  const v = voiceKeyInput.trim();
                  if (!v) return;
                  patch({}, v).then(() => {
                    setVoiceKeyInput("");
                    setVoiceNotice("API Key \u5DF2\u66F4\u65B0");
                    refreshVoiceCred();
                  }).catch((err) => setVoiceNotice(String(err?.message ?? err ?? "\u4FDD\u5B58\u5931\u8D25")));
                }
              }),
              config.voiceApiKeySet ? h2("button", {
                className: "wc-btn wc-btn-danger",
                onClick: () => {
                  if (!window.confirm("\u5220\u9664\u5DF2\u4FDD\u5B58\u7684 API Key\uFF1F\u5220\u9664\u540E\u8BED\u97F3\u8BC6\u522B\u4F1A\u7ACB\u5373\u5173\u95ED\u3002")) return;
                  patch({ voiceRecognition: false }, null).then(() => {
                    setVoiceKeyInput("");
                    setVoiceNotice("API Key \u5DF2\u6E05\u9664");
                    refreshVoiceCred();
                  }).catch((err) => setVoiceNotice(String(err?.message ?? err ?? "\u6E05\u9664\u5931\u8D25")));
                }
              }, "\u6E05\u9664") : null
            )
          )
        ),
        h2("p", { className: "wc-hint" }, "\u5BC6\u94A5\u5B58\u653E\u5728 secrets.json\uFF08\u4EC5\u5F53\u524D\u7528\u6237\u53EF\u8BFB\uFF09\uFF0C\u4E0D\u4F1A\u5199\u8FDB config.json\uFF0C\u4E5F\u4E0D\u4F1A\u56DE\u663E\u660E\u6587\u3002"),
        h2(
          "div",
          { className: "wc-row" },
          h2(
            "div",
            { className: "wc-field" },
            h2("span", { className: "wc-label" }, "\u63A5\u53E3\u5730\u5740\uFF08\u7559\u7A7A=\u5B98\u65B9\uFF09"),
            h2("input", {
              className: "wc-input",
              type: "text",
              placeholder: (config.voice?.provider ?? "deepseek") === "deepseek" ? "https://api.deepseek.com/v1/tools/asr" : "OpenAI \u517C\u5BB9 ASR \u5730\u5740",
              value: config.voice?.baseUrl ?? "",
              onChange: (e) => patch({ voice: { ...config.voice, baseUrl: e.target.value } })
            })
          )
        ),
        h2("p", { className: "wc-hint" }, "\u4E91\u7AEF\u8BC6\u522B\u6BCF\u6761\u8BED\u97F3\u90FD\u4F1A\u8C03\u7528\u63A5\u53E3\uFF1BKey \u53EA\u4FDD\u5B58\u5728\u672C\u673A\u914D\u7F6E\uFF0C\u4E0D\u968F\u6D88\u606F\u53D1\u9001\u3002\u6539\u5B8C\u9700\u91CD\u542F\u6865\u63A5\u751F\u6548\u3002")
      ) : null,
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u6A21\u578B"),
        h2(
          "select",
          { className: "wc-select", value: modelValue, onChange: (e) => onModelChange(e.target.value) },
          h2("option", { value: "" }, followLabel),
          ...(models?.groups ?? []).map(
            (g) => h2(
              "optgroup",
              { label: g.name, key: g.id },
              ...g.models.map((m) => h2("option", { value: `${g.id}/${m.id}`, key: m.id }, m.name))
            )
          )
        )
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u53D1\u9001\u901A\u9053"),
        h2(
          "select",
          { className: "wc-select", value: config.sendMode, onChange: (e) => patch({ sendMode: e.target.value }) },
          h2("option", { value: "auto" }, "\u81EA\u52A8\uFF08\u540E\u53F0\u5931\u8D25\u56DE\u9000\u524D\u53F0\uFF09"),
          h2("option", { value: "front" }, "\u524D\u53F0 UIA"),
          h2("option", { value: "bg" }, "\u540E\u53F0 PostMessage")
        )
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u673A\u5668\u4EBA\u6635\u79F0\uFF08\u7528\u4E8E\u5224\u65AD @ / \u70B9\u540D\uFF09"),
        h2(
          "div",
          { className: "wc-input-group" },
          h2("input", {
            className: "wc-input",
            value: config.botName,
            placeholder: "\u5C0F\u9CB8\uFF08\u586B\u7535\u8111\u5FAE\u4FE1\u767B\u5F55\u8D26\u53F7\u7684\u6635\u79F0\uFF09",
            onChange: (e) => {
              setBotNameNotice(null);
              patch({ botName: e.target.value });
            }
          }),
          h2("button", {
            className: "wc-btn",
            disabled: status !== "running",
            title: status !== "running" ? "\u6865\u63A5\u8FD0\u884C\u4E2D\u624D\u80FD\u8BFB\u53D6\u5FAE\u4FE1\u6635\u79F0" : "\u8BFB\u53D6\u7535\u8111\u5FAE\u4FE1\u767B\u5F55\u8D26\u53F7\u7684\u6635\u79F0\u5E76\u586B\u5165",
            onClick: useWechatNickname
          }, "\u4F7F\u7528\u5FAE\u4FE1\u6635\u79F0")
        ),
        botNameNotice ? h2("p", { className: "wc-hint" }, botNameNotice) : null,
        !config.botName ? h2("p", { className: "wc-hint" }, "\u7559\u7A7A\u4F1A\u964D\u4F4E\u7FA4\u804A @ \u5224\u5B9A\u51C6\u786E\u5EA6\uFF0C\u5EFA\u8BAE\u586B\u5199\u6216\u70B9\u300C\u4F7F\u7528\u5FAE\u4FE1\u6635\u79F0\u300D\u81EA\u52A8\u586B\u5165\u3002") : null
      ),
      h2(SettingRow, { title: "\u79C1\u804A\u56DE\u590D", checked: config.private.enabled, onChange: (v) => patch({ private: { ...config.private, enabled: v } }) }),
      h2(SettingRow, { title: "\u79C1\u804A\u6D88\u606F\u5E26\u65F6\u95F4\u6233", desc: "\u6BCF\u6761\u6D88\u606F\u524D\u52A0\u53D1\u9001\u65F6\u95F4\uFF08\u5982 [2026-12-07 22:56:47]\uFF09\uFF0C\u907F\u514D\u6A21\u578B\u628A\u4E0D\u540C\u65F6\u6BB5\u7684\u6D88\u606F\u6DF7\u4E3A\u4E00\u65F6\uFF0C\u5BFC\u81F4\u56DE\u590D\u65F6\u95F4\u9519\u4E71", checked: config.private.timestamp ?? true, onChange: (v) => patch({ private: { ...config.private, timestamp: v } }) }),
      h2(SettingRow, { title: "\u7FA4\u804A\u56DE\u590D", checked: config.group.enabled, onChange: (v) => patch({ group: { ...config.group, enabled: v } }) }),
      h2(SettingRow, { title: "\u7FA4\u804A\u9700 @ / \u70B9\u540D\u624D\u56DE\u590D", checked: config.group.requireAt, onChange: (v) => patch({ group: { ...config.group, requireAt: v } }) }),
      groupRuleSection,
      h2(SettingRow, { title: "\u957F\u56DE\u590D\u62C6\u6210\u591A\u6761\u77ED\u6C14\u6CE1", desc: "\u50CF\u771F\u4EBA\u53D1\u5FAE\u4FE1\u4E00\u6837\u5206\u6BB5", checked: config.humanize.splitLongReply, onChange: (v) => patch({ humanize: { ...config.humanize, splitLongReply: v } }) }),
      h2(SettingRow, { title: "\u4EC5\u53BB\u6389\u53E5\u5C3E\u53E5\u53F7", desc: "\u5176\u4ED6\u6807\u70B9\u4FDD\u7559", checked: config.humanize.stripTrailingPunct, onChange: (v) => patch({ humanize: { ...config.humanize, stripTrailingPunct: v } }) }),
      h2(SettingRow, { title: "\u53CD\u9E66\u9E49\u5B66\u820C\u53BB\u91CD", desc: "\u4E0D\u91CD\u590D\u5BF9\u65B9\u539F\u8BDD", checked: config.humanize.dedupeRepeat, onChange: (v) => patch({ humanize: { ...config.humanize, dedupeRepeat: v } }) }),
      h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u79C1\u804A\u5408\u5E76\u7A97\u53E3 (ms\uFF0C0=\u5173\u95ED)"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 100,
            value: config.humanize.mergeWindowMs ?? 1500,
            onChange: (e) => patch({ humanize: { ...config.humanize, mergeWindowMs: Math.max(0, Number(e.target.value) || 0) } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u7FA4\u804A\u5408\u5E76\u6700\u5927\u7B49\u5F85 (ms)"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 100,
            value: config.group.batchMaxWaitMs ?? 5e3,
            onChange: (e) => patch({ group: { ...config.group, batchMaxWaitMs: Math.max(0, Number(e.target.value) || 0) } })
          })
        )
      ),
      h2("p", { className: "wc-hint" }, "\u5BF9\u65B9\u8FDE\u53D1\u591A\u6761\u65F6\uFF0C\u7B49\u5B89\u9759\u7A97\u53E3\u7ED3\u675F\u518D\u5408\u5E76\u6210\u4E00\u6B21\u56DE\u590D\uFF0C\u50CF\u771F\u4EBA\u4E00\u6837\u7B49\u5BF9\u65B9\u8BF4\u5B8C\uFF1B\u8BED\u97F3/\u56FE\u7247/\u94FE\u63A5\u4E0D\u5408\u5E76\uFF0C\u7ACB\u5373\u56DE\u590D\u3002"),
      h2(SettingRow, { title: "\u6A21\u62DF\u771F\u4EBA\u6253\u5B57\u5EF6\u8FDF", desc: "\u53D1\u9001\u524D\u6309\u5B57\u6570\u505C\u987F\uFF0C\u6A21\u62DF\u771F\u4EBA\u9010\u5B57\u8F93\u5165", checked: config.humanize.typingDelay, onChange: (v) => patch({ humanize: { ...config.humanize, typingDelay: v } }) }),
      config.humanize.typingDelay ? h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u6BCF\u5B57\u5EF6\u8FDF (ms)"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 10,
            value: config.humanize.typingDelayPerCharMs,
            onChange: (e) => patch({ humanize: { ...config.humanize, typingDelayPerCharMs: Math.max(0, Number(e.target.value) || 0) } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u5355\u6761\u4E0A\u9650 (ms)"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 500,
            value: config.humanize.typingDelayMaxMs,
            onChange: (e) => patch({ humanize: { ...config.humanize, typingDelayMaxMs: Math.max(0, Number(e.target.value) || 0) } })
          })
        )
      ) : null,
      config.humanize.typingDelay ? h2("p", { className: "wc-hint" }, `\u4F8B\uFF1A100 \u5B57 \u2248 ${Math.min(100 * config.humanize.typingDelayPerCharMs, config.humanize.typingDelayMaxMs) / 1e3}s \u540E\u53D1\u51FA`) : null
    ),
    // -- 工作区（workspace tab）--
    activeTab === "workspace" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u5DE5\u4F5C\u533A"),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u81EA\u5B9A\u4E49\u5DE5\u4F5C\u533A\u76EE\u5F55\uFF08\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u7559\u7A7A = \u9ED8\u8BA4\uFF09"),
        h2("input", {
          className: "wc-input",
          value: workspaceInput,
          placeholder: workspaceInfo?.default ?? "",
          spellCheck: false,
          onChange: (e) => setWorkspaceInput(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") applyWorkspace();
          }
        })
      ),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", { className: "wc-btn wc-btn-primary", onClick: applyWorkspace }, "\u5E94\u7528"),
        h2("button", { className: "wc-btn", onClick: resetWorkspace }, "\u6062\u590D\u9ED8\u8BA4"),
        workspaceNotice ? h2("span", { className: workspaceNotice.kind === "error" ? "wc-error" : "wc-success" }, workspaceNotice.text) : null
      ),
      workspaceInfo?.fallback ? h2(
        "p",
        { className: "wc-error" },
        `\u26A0 \u914D\u7F6E\u7684\u76EE\u5F55\u65E0\u6548\uFF08${workspaceInfo.reason === "not-absolute" ? "\u4E0D\u662F\u7EDD\u5BF9\u8DEF\u5F84" : "\u4E0D\u5B58\u5728\u6216\u4E0D\u662F\u76EE\u5F55"}\uFF09\uFF0C\u5DF2\u56DE\u9000\u9ED8\u8BA4\u5DE5\u4F5C\u533A\uFF1A${workspaceInfo.effective}\u3002\u8BF7\u4FEE\u6B63\u8DEF\u5F84\u6216\u70B9\u300C\u6062\u590D\u9ED8\u8BA4\u300D\u3002`
      ) : null,
      h2(
        "p",
        { className: "wc-hint" },
        `\u5F53\u524D\u751F\u6548\uFF1A${workspaceInfo?.effective ?? "\u2026"}` + (workspaceInfo?.custom ? workspaceInfo?.configuredValid === false ? "\uFF08\u914D\u7F6E\u65E0\u6548\uFF0C\u5DF2\u56DE\u9000\u9ED8\u8BA4\uFF09" : "\uFF08\u81EA\u5B9A\u4E49\uFF09" : "\uFF08\u9ED8\u8BA4\uFF09") + ` \uFF5C \u5FAE\u4FE1\u5BF9\u7AEF\u65B0\u5EFA\u4F1A\u8BDD\u4F1A\u5728\u6B64\u76EE\u5F55\u4E0B\u8FD0\u884C\uFF1B\u4FEE\u6539\u53EA\u5F71\u54CD\u4E4B\u540E\u65B0\u5EFA\u7684\u4F1A\u8BDD\uFF0C\u5DF2\u6709\u4F1A\u8BDD\u4FDD\u6301\u539F\u76EE\u5F55\u3002`
      )
    ),
    // -- 朋友圈（moments tab）--
    activeTab === "moments" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u670B\u53CB\u5708"),
      h2(SettingRow, { title: "\u542F\u7528\u670B\u53CB\u5708\u529F\u80FD", desc: "\u603B\u5F00\u5173\uFF1A\u5173\u95ED\u540E\u670B\u53CB\u5708\u5DE5\u5177\u4E0E\u81EA\u52A8\u5FAA\u73AF\u90FD\u4E0D\u751F\u6548", checked: config.moments?.enabled ?? true, onChange: (v) => patch({ moments: { ...config.moments, enabled: v } }) }),
      h2(SettingRow, { title: "\u81EA\u52A8\u8BFB\u53D6", desc: "\u5B9A\u65F6\u8BFB\u670B\u53CB\u5708\uFF0C\u628A\u65B0\u52A8\u6001\u5582\u7ED9\u6A21\u578B\uFF0C\u7531\u5176\u81EA\u4E3B\u51B3\u5B9A\u8981\u4E0D\u8981\u8BC4\u8BBA", checked: config.moments?.autoRead ?? false, onChange: (v) => patch({ moments: { ...config.moments, autoRead: v } }) }),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u81EA\u52A8\u8BFB\u53D6\u95F4\u9694\uFF08\u5206\u949F\uFF09"),
        h2("input", {
          className: "wc-input",
          type: "number",
          min: 5,
          value: config.moments?.readIntervalMin ?? 30,
          onChange: (e) => patch({ moments: { ...config.moments, readIntervalMin: Math.max(5, Number(e.target.value) || 5) } })
        })
      ),
      h2("p", { className: "wc-hint" }, "\u670B\u53CB\u5708\u63D0\u4F9B wechat_moments_read / wechat_moments_comment \u4E24\u4E2A\u5DE5\u5177\uFF0C\u6A21\u578B\u53EF\u5728\u5BF9\u8BDD\u91CC\u6309\u9700\u8C03\u7528\uFF08\u5982\u300C\u770B\u770B\u670B\u53CB\u5708\u300D\u300C\u7ED9\u8001\u738B\u90A3\u6761\u8BC4\u8BBA\u4E00\u53E5\u300D\uFF09\u3002"),
      h2("div", { className: "wc-divider" }),
      h2(
        "div",
        { className: "wc-actions" },
        h2("span", { className: "wc-label" }, "\u7F13\u5B58\u9884\u89C8\uFF08\u8BCA\u65AD\uFF09"),
        h2("button", {
          className: "wc-btn",
          disabled: momentPreviewLoading,
          onClick: loadMomentPreview
        }, momentPreviewLoading ? "\u8BFB\u53D6\u4E2D\u2026" : "\u8BFB\u53D6\u7F13\u5B58"),
        momentPreviewError ? h2("span", { className: "wc-error" }, momentPreviewError) : null
      ),
      !momentPreview && !momentPreviewError ? h2(
        "p",
        { className: "wc-hint" },
        "\u70B9\u300C\u8BFB\u53D6\u7F13\u5B58\u300D\u770B\u770B\u63D2\u4EF6\u4ECE\u5FAE\u4FE1\u672C\u5730\u5E93\u91CC\u8BFB\u5230\u4E86\u4EC0\u4E48\uFF1A\u603B\u6761\u6570\u3001\u539F\u59CB\u5B57\u6BB5\u540D\u3001\u6BCF\u6761\u7684\u5185\u5BB9\u548C\u5A92\u4F53\u6807\u8BB0\u3002\u6392\u67E5\u300C\u7EAF\u56FE/\u7EAF\u89C6\u9891\u8BC6\u522B\u4E0D\u51FA\u6765\u300D\u65F6\u5148\u770B\u8FD9\u91CC\u2014\u2014\u5982\u679C\u5B57\u6BB5\u91CC\u6CA1\u6709 images/videos\uFF0C\u8BF4\u660E\u8FD9\u4E2A wechatauto \u7248\u672C\u6362\u4E86\u5B57\u6BB5\u540D\u3002"
      ) : null,
      momentPreview ? h2(
        "div",
        null,
        h2(
          "p",
          { className: "wc-hint" },
          `\u672C\u5730\u5E93\u5171 ${momentPreview.total} \u6761\uFF0C\u4E0B\u9762\u662F\u6700\u8FD1 ${momentPreview.items.length} \u6761\u3002` + (momentPreview.fields.length ? `\u539F\u59CB\u5B57\u6BB5\uFF1A${momentPreview.fields.join(", ")}` : "")
        ),
        h2(
          "div",
          { className: "wc-sessions" },
          momentPreview.items.length === 0 ? h2("p", { className: "wc-hint" }, "\u6CA1\u8BFB\u5230\u4EFB\u4F55\u52A8\u6001\uFF08\u672C\u5730\u7F13\u5B58\u4E3A\u7A7A\uFF0C\u6216\u5728\u5FAE\u4FE1\u91CC\u8FD8\u6CA1\u52A0\u8F7D\u8FC7\u670B\u53CB\u5708\uFF09\u3002") : momentPreview.items.map(
            (m) => h2(
              "div",
              { className: "wc-persona-card", key: m.id || m.nickname + m.create_time },
              h2(
                "div",
                { className: "wc-persona-main" },
                h2(
                  "div",
                  { className: "wc-persona-title" },
                  h2("span", { className: "wc-persona-name" }, m.nickname || "\uFF08\u65E0\u6635\u79F0\uFF09"),
                  m.own ? h2("span", { className: "wc-badge" }, "\u81EA\u5DF1") : null,
                  h2("span", { className: "wc-key-state" }, formatMomentTime(m.create_time))
                ),
                h2(
                  "div",
                  { className: "wc-persona-preview" },
                  (m.text || "").trim() ? (m.text || "").replace(/\s+/g, " ").slice(0, 90) : m.mediaHint ? `[${m.mediaHint}]` : "\uFF08\u65E0\u6B63\u6587\uFF09"
                ),
                h2(
                  "div",
                  { className: "wc-key-state", style: { marginTop: 2 } },
                  `id:${m.id || "\u2014"} \xB7 \u56FE ${m.imageCount} \xB7 \u89C6\u9891 ${m.videoCount}` + (m.mediaHint ? ` \xB7 ${m.mediaHint}` : "")
                )
              )
            )
          )
        )
      ) : null
    ),
    // -- 更新（update tab）--
    activeTab === "update" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u66F4\u65B0"),
      // 项目地址：直接给出仓库主页，方便查 release / 提 issue。
      h2(
        "p",
        { className: "wc-hint" },
        "\u9879\u76EE\u5730\u5740\uFF1A",
        h2("a", {
          href: `https://github.com/${config.github?.repo || "SunshnX/dsh-wechat-connecter"}`,
          target: "_blank",
          rel: "noreferrer",
          className: "wc-link"
        }, `github.com/${config.github?.repo || "SunshnX/dsh-wechat-connecter"}`)
      ),
      // 更新通道选择：正式版 / 开发版。
      h2(
        "div",
        { className: "wc-row" },
        h2("span", { className: "wc-setting-title" }, "\u66F4\u65B0\u901A\u9053"),
        h2(
          "div",
          { className: "wc-seg" },
          [["stable", "\u6B63\u5F0F\u7248"], ["prerelease", "\u5F00\u53D1\u7248"]].map(
            ([key, label]) => h2("button", {
              key,
              type: "button",
              className: `wc-seg-item${updateChannel === key ? " wc-seg-active" : ""}`,
              disabled: busy || updating,
              onClick: () => {
                if (updateChannel === key) return;
                setUpdateChannel(key);
                setUpdateResult(null);
                setUpdateNotice(null);
              }
            }, label)
          )
        ),
        h2(
          "span",
          { className: "wc-hint" },
          updateChannel === "stable" ? "\u6B63\u5F0F\u7248\uFF1A\u53EA\u66F4\u65B0\u6807\u8BB0\u4E3A\u975E\u9884\u53D1\u5E03\u7684\u7248\u672C" : "\u5F00\u53D1\u7248\uFF1A\u5305\u542B\u9884\u53D1\u5E03\u7684\u6700\u65B0\u7248\u672C"
        )
      ),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", {
          className: "wc-btn",
          disabled: busy || updating,
          onClick: () => run(() => api.checkUpdate(updateChannel).then((r) => setUpdateResult(r)))
        }, "\u68C0\u67E5\u66F4\u65B0"),
        h2("button", {
          className: "wc-btn wc-btn-primary",
          disabled: busy || updating,
          onClick: () => {
            setUpdateProgress(null);
            run(() => api.installUpdate(updateChannel));
          }
        }, updating ? "\u66F4\u65B0\u4E2D\u2026" : `\u66F4\u65B0${updateChannel === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248"}`),
        updateResult ? h2("span", { className: updateResult.hasUpdate ? "wc-error" : "wc-success" }, updateResult.message) : null
      ),
      // 进度条：下载阶段按字节推进，安装阶段按 CLI 输出推进。
      updateProgress ? h2(
        "div",
        { className: "wc-progress" },
        h2(
          "div",
          { className: "wc-progress-head" },
          h2("span", null, updateProgress.phase),
          h2("span", { className: "wc-progress-pct" }, updateProgress.percent < 0 ? "\u2026" : `${updateProgress.percent}%`)
        ),
        h2(
          "div",
          { className: "wc-progress-track" },
          h2("div", {
            className: `wc-progress-fill${updateProgress.done ? updateNotice?.ok === false ? " wc-progress-bad" : " wc-progress-ok" : ""}${updateProgress.percent < 0 ? " wc-progress-indeterminate" : ""}`,
            style: updateProgress.percent < 0 ? void 0 : { width: `${Math.max(2, Math.min(100, updateProgress.percent))}%` }
          })
        ),
        updateProgress.line ? h2("div", { className: "wc-progress-line" }, updateProgress.line) : null
      ) : null,
      updateResult ? h2(
        "p",
        { className: "wc-hint" },
        `\u5F53\u524D ${updateResult.currentVersion} \uFF5C ${(updateResult.channel ?? updateChannel) === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248"}\u6700\u65B0 ${updateResult.latestVersion ?? "\u2014"}${updateResult.url ? ` \uFF5C ${updateResult.url}` : ""}`
      ) : null,
      updateNotice ? h2("p", { className: updateNotice.ok ? "wc-success" : "wc-error" }, updateNotice.message) : null,
      h2(
        "p",
        { className: "wc-hint" },
        `\u300C\u66F4\u65B0${updateChannel === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248"}\u300D\u4F1A\u81EA\u52A8\u4E0B\u8F7D\u5E76\u5B89\u88C5\u5BF9\u5E94\u901A\u9053\u7684\u6700\u65B0\u5B89\u88C5\u5305\u5230\u5F53\u524D DSH profile\uFF1B\u88C5\u5B8C\u9700\u5F7B\u5E95\u9000\u51FA\u5E76\u91CD\u5F00 DSH \u751F\u6548\u3002\u5FAE\u4FE1\u91CC\u53D1 /update \u9ED8\u8BA4\u66F4\u65B0\u5F00\u53D1\u7248\uFF0C/update stable \u66F4\u65B0\u6B63\u5F0F\u7248\u3002`
      )
    ),
    // -- 主动关心（active tab）--
    activeTab === "active" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u4E3B\u52A8\u5173\u5FC3\uFF08care\uFF09"),
      h2(SettingRow, { title: "\u542F\u7528\u4E3B\u52A8\u5173\u5FC3", desc: "\u6CA1\u4E8B\u65F6\u8BA9\u6A21\u578B\u4E3B\u52A8\u627E\u5BF9\u65B9\u8BF4\u53E5\u8BDD\uFF0C\u65F6\u673A\u7531\u89C4\u5219\u5224\u5B9A\u3001\u5185\u5BB9\u7531\u6A21\u578B\u81EA\u4E3B\u51B3\u5B9A", checked: config.care?.enabled ?? false, onChange: (v) => patch({ care: { ...config.care, enabled: v } }) }),
      h2(SettingRow, {
        title: "\u642D\u8BDD\u524D\u770B\u4E00\u773C\u670B\u53CB\u5708",
        desc: "\u89E6\u53D1\u4E3B\u52A8\u5173\u5FC3\u65F6\u8BFB\u6700\u65B0\u4E00\u6761\u670B\u53CB\u5708\uFF0C\u5E26\u53D1\u5E03\u65F6\u95F4\uFF1B\u6709\u914D\u56FE\u4F1A\u4E00\u8D77\u53D1\u7ED9\u6A21\u578B\u3002\u8BFB\u4E0D\u5230\u5C31\u6309\u539F\u6837\u6253\u62DB\u547C",
        checked: config.care?.readMoments !== false,
        onChange: (v) => patch({ care: { ...config.care, readMoments: v } })
      }),
      h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u65F6\u95F4\u7A97\uFF08\u9017\u53F7\u5206\u9694\uFF0C\u5982 09:00-23:00\uFF09"),
          h2("input", {
            className: "wc-input",
            value: (config.care?.windows ?? ["09:00-23:00"]).join(","),
            onChange: (e) => patch({ care: { ...config.care, windows: e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean) } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 1,
            value: config.care?.everyMinutes ?? 90,
            onChange: (e) => patch({ care: { ...config.care, everyMinutes: Math.max(1, Number(e.target.value) || 1) } })
          })
        )
      ),
      h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u6BCF\u65E5\u4E0A\u9650"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            value: config.care?.maxPerDay ?? 6,
            onChange: (e) => patch({ care: { ...config.care, maxPerDay: Math.max(0, Number(e.target.value) || 0) } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u5BF9\u65B9\u6D3B\u8DC3\u9759\u9ED8\uFF08\u5206\u949F\uFF09"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            value: config.care?.quietAfterMinutes ?? 20,
            onChange: (e) => patch({ care: { ...config.care, quietAfterMinutes: Math.max(0, Number(e.target.value) || 0) } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u8F6E\u8BE2\u95F4\u9694\uFF08\u5206\u949F\uFF09"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 1,
            max: 1440,
            value: config.care?.pollMinutes ?? 10,
            onChange: (e) => patch({ care: { ...config.care, pollMinutes: Math.max(1, Math.min(1440, Number(e.target.value) || 1)) } })
          })
        )
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u767D\u540D\u5355\u5BF9\u7AEF\uFF08wxid \u6216\u540D\u5B57\uFF0C\u9017\u53F7\u5206\u9694\uFF1B\u7A7A = \u6240\u6709\u5DF2\u7ED1\u5B9A\u5BF9\u7AEF\uFF09"),
        h2("input", {
          className: "wc-input",
          value: (config.care?.targets ?? []).join(","),
          onChange: (e) => patch({ care: { ...config.care, targets: e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean) } })
        })
      ),
      h2("p", { className: "wc-hint" }, `\u6BCF ${config.care?.pollMinutes ?? 10} \u5206\u949F\u8F6E\u8BE2\u4E00\u6B21\uFF1A\u65F6\u95F4\u7A97\u5185\u3001\u8DDD\u4E0A\u6B21\u8D85\u8FC7\u95F4\u9694\u3001\u672A\u8D85\u6BCF\u65E5\u4E0A\u9650\u3001\u5BF9\u65B9\u4E0D\u5728\u9759\u9ED8\u671F\u65F6\uFF0C\u624D\u4F1A\u89E6\u53D1\u4E00\u6B21\uFF0C\u7531\u6A21\u578B\u51B3\u5B9A\u53D1\u4EC0\u4E48\uFF08\u56DE\u590D\u300C(\u8DF3\u8FC7)\u300D\u5219\u4E0D\u53D1\uFF09\u3002`),
      h2(
        "div",
        { className: "wc-actions" },
        h2("input", {
          className: "wc-input",
          placeholder: "\u6D4B\u8BD5\u5BF9\u7AEF wxid\uFF08\u7559\u7A7A=\u7B2C\u4E00\u4E2A\u7ED1\u5B9A\u5BF9\u7AEF\uFF09",
          value: careTestPeer,
          spellCheck: false,
          style: { maxWidth: 320 },
          onChange: (e) => setCareTestPeer(e.target.value)
        }),
        h2("button", {
          className: "wc-btn wc-btn-primary",
          disabled: busy,
          onClick: () => run(() => api.careTest(careTestPeer.trim()))
        }, "\u6D4B\u8BD5\u4E00\u6B21")
      ),
      h2("p", { className: "wc-hint" }, "\u6D4B\u8BD5\u4F1A\u7ED5\u8FC7\u9891\u7387/\u65F6\u95F4\u7A97/\u9759\u9ED8\u5224\u5B9A\uFF0C\u7ACB\u5373\u8BA9\u6A21\u578B\u51B3\u5B9A\u662F\u5426\u53D1\u4E00\u6761\uFF1B\u4E0D\u4F1A\u8BA1\u5165\u6BCF\u65E5\u4E0A\u9650\u3002")
    ),
    // -- 记忆设置（memory tab）--
    activeTab === "memory" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u8BB0\u5FC6\u8BBE\u7F6E"),
      h2(SettingRow, { title: "\u542F\u7528\u6587\u4EF6\u5F0F\u957F\u671F\u8BB0\u5FC6", desc: "Agent \u7528 memory_read / memory_append / memory_rewrite \u8BFB\u5199\u8BB0\u5FC6\uFF0C\u81EA\u52A8\u6CE8\u5165\u63D0\u793A\u8BCD", checked: config.memory?.enabled ?? true, onChange: (v) => patch({ memory: { ...config.memory ?? { inject: true, layered: true, scopeMode: "conversation", injectMaxChars: 8e3, maxBytes: 1048576, order: 0.5 }, enabled: v } }) }),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u8BB0\u5FC6\u4F5C\u7528\u57DF\uFF08\u4E8C\u9009\u4E00\uFF09"),
        h2(
          "div",
          { className: "wc-seg" },
          [
            ["conversation", "\u5BF9\u8BDD\u8BB0\u5FC6", "\u6309\u5FAE\u4FE1\u5BF9\u7AEF\u9694\u79BB\uFF0C\u53EA\u5728\u8BE5\u5BF9\u8BDD\u53EF\u89C1\u3001\u53EF\u5199"],
            ["global", "\u5168\u5C40\u8BB0\u5FC6", "\u8DE8\u6240\u6709\u5FAE\u4FE1\u5BF9\u7AEF\u5171\u4EAB\uFF0C\u6240\u6709\u5BF9\u8BDD\u90FD\u80FD\u8BFB\u5199"]
          ].map(
            ([key, label, desc]) => h2("button", {
              key,
              type: "button",
              className: `wc-seg-item${(config.memory?.scopeMode ?? "conversation") === key ? " wc-seg-active" : ""}`,
              title: desc,
              onClick: () => patch({ memory: { ...config.memory, scopeMode: key } })
            }, label)
          )
        ),
        h2("p", { className: "wc-hint" }, (config.memory?.scopeMode ?? "conversation") === "global" ? "\u5168\u5C40\u8BB0\u5FC6\uFF1A\u6240\u6709\u5BF9\u8BDD\u5171\u7528\u540C\u4E00\u4EFD\u8BB0\u5FC6\uFF0C\u8DE8\u5BF9\u7AEF\u79EF\u7D2F\u3002" : "\u5BF9\u8BDD\u8BB0\u5FC6\uFF1A\u6BCF\u4E2A\u5FAE\u4FE1\u5BF9\u7AEF\u5404\u81EA\u4E00\u4EFD\u8BB0\u5FC6\uFF0C\u4E92\u4E0D\u5E72\u6270\u3002")
      ),
      h2(SettingRow, { title: "\u81EA\u52A8\u6CE8\u5165\u63D0\u793A\u8BCD", desc: "\u6BCF\u6B21\u88C5\u914D\u63D0\u793A\u8BCD\u65F6\u6CE8\u5165\u5DF2\u542F\u7528\u8BB0\u5FC6\uFF08\u5BF9\u8BDD\u8BB0\u5FC6\u4F18\u5148\uFF0C\u518D\u62FC\u5168\u5C40\u8BB0\u5FC6\uFF09\uFF1B\u5173\u95ED\u5219\u53EA\u4FDD\u7559\u5DE5\u5177\uFF0C\u4E0D\u81EA\u52A8\u6CE8\u5165", checked: config.memory?.inject ?? true, onChange: (v) => patch({ memory: { ...config.memory, inject: v } }) }),
      h2(SettingRow, { title: "\u5206\u5C42\u5B58\u50A8", desc: "core.md \u5B58\u6838\u5FC3 + topics/*.md \u5B58\u4E3B\u9898\uFF0C\u9644\u5E26\u4E3B\u9898\u7D22\u5F15", checked: config.memory?.layered ?? true, onChange: (v) => patch({ memory: { ...config.memory, layered: v } }) }),
      h2(
        "div",
        { className: "wc-row" },
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, `\u6CE8\u5165\u4E0A\u9650\uFF08\u5B57\u7B26\uFF0C\u5F53\u524D ${config.memory?.injectMaxChars ?? 8e3}\uFF09`),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 500,
            value: config.memory?.injectMaxChars ?? 8e3,
            onChange: (e) => patch({ memory: { ...config.memory, injectMaxChars: Math.max(0, Number(e.target.value) || 0) } })
          })
        ),
        h2(
          "div",
          { className: "wc-field" },
          h2("span", { className: "wc-label" }, "\u5355\u6587\u4EF6\u4E0A\u9650\uFF08\u5B57\u8282\uFF09"),
          h2("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 1024,
            value: config.memory?.maxBytes ?? 1048576,
            onChange: (e) => patch({ memory: { ...config.memory, maxBytes: Math.max(0, Number(e.target.value) || 0) } })
          })
        )
      ),
      h2("p", { className: "wc-hint" }, "\u8BB0\u5FC6\u6309\u6240\u9009\u4F5C\u7528\u57DF\u5B58\u50A8\uFF1A\u5BF9\u8BDD\u8BB0\u5FC6\u6309\u5FAE\u4FE1\u5BF9\u7AEF\u9694\u79BB\uFF0C\u5168\u5C40\u8BB0\u5FC6\u6240\u6709\u5BF9\u8BDD\u5171\u7528\u3002\u4E0B\u65B9\u5217\u8868\u53EF\u7BA1\u7406\u5DF2\u7ED1\u5B9A\u7684\u4F1A\u8BDD\u3002")
    ),
    // -- 记忆图谱（memory tab）--
    activeTab === "memory" && h2(
      "div",
      { className: "wc-card" },
      h2(
        "div",
        { className: "wc-card-title" },
        "\u8BB0\u5FC6\u56FE\u8C31\uFF083D\uFF09",
        h2("button", { className: "wc-btn", style: { marginLeft: "auto", padding: "3px 10px" }, disabled: graphLoading, onClick: refreshGraph }, graphLoading ? "\u52A0\u8F7D\u4E2D\u2026" : "\u5237\u65B0")
      ),
      graphData ? h2(MemoryGraph3D, { nodes: graphData.nodes, edges: graphData.edges }) : h2("p", { className: "wc-hint" }, graphLoading ? "\u6B63\u5728\u8BFB\u53D6\u8BB0\u5FC6\u2026" : "\u5207\u5230\u6B64\u9875\u540E\u81EA\u52A8\u52A0\u8F7D\u3002"),
      h2("p", { className: "wc-hint" }, "\u84DD\u8272=\u4F5C\u7528\u57DF\u3001\u6A59\u8272=\u6838\u5FC3\u8BB0\u5FC6\u3001\u7EFF\u8272=\u4E3B\u9898\u8BB0\u5FC6\uFF1B\u8282\u70B9\u8D8A\u5927\u8868\u793A\u5173\u8054\u8D8A\u591A\u3002\u4EAE\u84DD\u7EBF\u662F\u6B63\u6587\u91CC\u7684\u663E\u5F0F\u94FE\u63A5\uFF0C\u7D2B\u7EBF\u662F\u5171\u4EAB\u6807\u7B7E\uFF0C\u6DE1\u7EBF\u662F\u5F52\u5C5E\u5173\u7CFB\uFF08\u70B9\u56FE\u4F8B\u53EF\u5F00\u5173\uFF09\u3002\u70B9\u51FB\u8282\u70B9\u770B\u8BE6\u60C5\uFF0C\u641C\u7D22\u56DE\u8F66\u53EF\u76F4\u63A5\u98DE\u5230\u76EE\u6807\u3002")
    ),
    // -- 会话绑定（memory tab）--
    activeTab === "memory" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, `\u5DF2\u7ED1\u5B9A\u4F1A\u8BDD\uFF08${sessions.length}\uFF09`),
      sessions.length === 0 ? h2("p", { className: "wc-hint" }, "\u8FD8\u6CA1\u6709\u5FAE\u4FE1\u5BF9\u7AEF\u7ED1\u5B9A\u5230 DSH \u4F1A\u8BDD\u3002\u6536\u5230\u6D88\u606F\u540E\u4F1A\u81EA\u52A8\u5EFA\u7ACB\u7ED1\u5B9A\u3002") : h2(
        "div",
        { className: "wc-sessions" },
        sessions.map((s) => {
          const po = peersCfg[s.peer] ?? {};
          const opened = peerEditPeer === s.peer;
          const overridden = Object.keys(po).length > 0;
          return h2(
            "div",
            { className: "wc-session-row", key: s.peer, style: { flexDirection: "column", alignItems: "stretch", gap: "4px" } },
            h2(
              "div",
              { className: "wc-row", style: { justifyContent: "space-between", alignItems: "center" } },
              h2(
                "span",
                {},
                h2("span", { className: "wc-session-peer" }, s.peer),
                " ",
                po.paused ? h2("span", { className: "wc-badge" }, "\u5DF2\u6682\u505C") : null,
                overridden && !po.paused ? h2("span", { className: "wc-badge" }, "\u5DF2\u8986\u76D6") : null
              ),
              h2("span", { className: "wc-session-id" }, s.binding.sessionId),
              h2(
                "span",
                { style: { display: "inline-flex", gap: "6px", alignItems: "center" } },
                s.binding.peerType === "contact" ? config.ownerPeerId === s.peer ? h2(
                  React2.Fragment,
                  null,
                  h2("span", { key: "owner", className: "wc-badge" }, "\u4E3B\u4EBA"),
                  h2("button", { key: "ownerbtn", className: "wc-btn", onClick: () => setOwnerPeer("") }, "\u53D6\u6D88\u4E3B\u4EBA")
                ) : h2("button", { key: "ownerbtn", className: "wc-btn", title: "\u8BBE\u4E3A\u300C\u4E3B\u4EBA\u300D\uFF1A\u9759\u9ED8\u6307\u4EE4\u4E0E\u540E\u7EED\u6587\u4EF6\u56DE\u4F20\u53EA\u8BA4\u4E3B\u4EBA", onClick: () => setOwnerPeer(s.peer) }, "\u8BBE\u4E3A\u4E3B\u4EBA") : null,
                h2("button", { className: "wc-btn", onClick: () => setPeerEditPeer(opened ? "" : s.peer) }, opened ? "\u6536\u8D77" : "\u6309\u5BF9\u7AEF\u8BBE\u7F6E"),
                h2("button", {
                  className: "wc-btn wc-btn-danger",
                  title: "\u6E05\u7A7A\u540E\uFF0C\u4E0B\u6B21\u8BE5\u5BF9\u7AEF\u53D1\u6D88\u606F\u4F1A\u7528\u5168\u65B0\u4F1A\u8BDD\uFF0C\u4E4B\u524D\u7684\u804A\u5929\u8BB0\u5FC6\u4E0D\u518D\u4FDD\u7559",
                  onClick: () => {
                    if (window.confirm(`\u6E05\u7A7A\u4E0E\u300C${s.peer}\u300D\u7684\u5BF9\u8BDD\u8BB0\u5FC6\uFF1F

\u8BE5\u5BF9\u7AEF\u4E0B\u6B21\u53D1\u6D88\u606F\u4F1A\u5F00\u542F\u5168\u65B0\u4F1A\u8BDD\uFF0C\u4E4B\u524D\u7684\u4E0A\u4E0B\u6587\u5C06\u4E0D\u518D\u4FDD\u7559\u3002`)) {
                      api.clearMemory(s.peer).then((list) => {
                        setSessions(list);
                        void refreshStatus();
                      }).catch((e) => window.alert(String(e?.message ?? e)));
                    }
                  }
                }, "\u6E05\u7A7A\u8BB0\u5FC6"),
                h2("button", { className: "wc-btn wc-btn-danger", onClick: () => api.unbindSession(s.peer).then(setSessions) }, "\u89E3\u7ED1")
              )
            ),
            opened ? renderPeerEditor(s) : null
          );
        })
      ),
      sessions.length > 0 ? h2("p", { className: "wc-hint" }, "\u300C\u6E05\u7A7A\u8BB0\u5FC6\u300D\u4F1A\u8BA9\u8BE5\u5BF9\u7AEF\u4E0B\u6B21\u53D1\u6D88\u606F\u65F6\u5F00\u542F\u5168\u65B0\u4F1A\u8BDD\uFF0C\u6B64\u524D\u4E0A\u4E0B\u6587\u4E0D\u518D\u4FDD\u7559\uFF08\u6B63\u5728\u56DE\u590D\u65F6\u65E0\u6CD5\u6E05\u7A7A\uFF09\u3002\u79C1\u804A\u5BF9\u7AEF\u53EF\u300C\u8BBE\u4E3A\u4E3B\u4EBA\u300D\uFF1A\u9759\u9ED8\u6307\u4EE4\u4E0E\u540E\u7EED\u6587\u4EF6\u56DE\u4F20\u53EA\u8BA4\u4E3B\u4EBA\uFF1B\u300C\u6309\u5BF9\u7AEF\u8BBE\u7F6E\u300D\u53EF\u5355\u72EC\u6682\u505C/\u63A7\u5236\u53D1\u56FE\u3001\u8BB0\u5FC6\u3001\u670B\u53CB\u5708\u4E0E\u79C1\u804A\u7B56\u7565\u3002") : null,
      groupNotice ? h2("p", { className: groupNotice.kind === "error" ? "wc-error" : "wc-success" }, groupNotice.text) : null,
      peerNotice ? h2("p", { className: peerNotice.kind === "error" ? "wc-error" : "wc-success" }, peerNotice.text) : null
    ),
    // -- 人设管理（persona tab）--
    activeTab === "persona" && h2(
      "div",
      { className: "wc-card" },
      h2(
        "div",
        { className: "wc-card-title" },
        loreKind === "persona" ? "\u4EBA\u8BBE\u7BA1\u7406" : "\u4E16\u754C\u4E66\u7BA1\u7406",
        h2(
          "div",
          { className: "wc-seg", style: { marginLeft: "auto" } },
          [["persona", "\u4EBA\u8BBE"], ["worldbook", "\u4E16\u754C\u4E66"]].map(
            ([k, label]) => h2("button", {
              key: k,
              type: "button",
              className: `wc-seg-item${loreKind === k ? " wc-seg-active" : ""}`,
              onClick: () => {
                setLoreKind(k);
                setEditing(null);
                setPersonaName("");
                setPersonaContent("");
              }
            }, label)
          )
        )
      ),
      h2(
        "p",
        { className: "wc-hint" },
        loreKind === "persona" ? "\u4EBA\u8BBE\u4F5C\u4E3A\u7CFB\u7EDF\u63D0\u793A\u8BCD\u6CE8\u5165\u5FAE\u4FE1\u4F1A\u8BDD\uFF08\u6700\u9AD8\u4F18\u5148\u7EA7\uFF09\u3002\u6B63\u6587\u5B58\u4E3A\u72EC\u7ACB\u7684 .md \u6587\u4EF6\uFF0C\u53EF\u76F4\u63A5\u7F16\u8F91\u3001\u5907\u4EFD\u3001\u5206\u4EAB\u3002\u5207\u6362\u540E\u5BF9\u65B0\u4F1A\u8BDD\u751F\u6548\uFF0C\u5DF2\u6709\u4F1A\u8BDD\u91CD\u542F\u540E\u751F\u6548\u3002" : "\u4E16\u754C\u4E66\u662F\u4E16\u754C\u89C2 / \u5730\u540D / \u4EBA\u7269\u5173\u7CFB\u7684\u8BBE\u5B9A\u96C6\uFF0C\u6309\u5173\u952E\u8BCD\u89E6\u53D1\u6CE8\u5165\u3002\u5199\u6CD5\uFF1A\u6BCF\u4E2A # \u6807\u9898\u5F00\u4E00\u4E2A\u6761\u76EE\uFF0C\u6807\u9898\u4E0B\u5199\u300C\u5173\u952E\u8BCD: \u661F\u6D77, \u5B66\u9662\u300D\uFF1B\u4E0D\u5199\u5173\u952E\u8BCD\u7684\u6761\u76EE\u6BCF\u8F6E\u5E38\u9A7B\u3002"
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2(
          "span",
          { className: "wc-label" },
          editing ? `\u7F16\u8F91${loreKind === "persona" ? "\u4EBA\u8BBE" : "\u4E16\u754C\u4E66"}\u300C${editing}\u300D\u2014 \u540D\u79F0` : `\u65B0\u5EFA${loreKind === "persona" ? "\u4EBA\u8BBE" : "\u4E16\u754C\u4E66"} \u2014 \u540D\u79F0`
        ),
        h2("input", {
          className: "wc-input",
          value: personaName,
          placeholder: loreKind === "persona" ? "\u5C0F\u9CB8" : "\u661F\u6D77\u5B66\u9662",
          onChange: (e) => setPersonaName(e.target.value)
        })
      ),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u5185\u5BB9\uFF08Markdown\uFF09"),
        h2("textarea", {
          className: "wc-textarea",
          style: { minHeight: loreKind === "worldbook" ? 180 : 240 },
          value: personaContent,
          onChange: (e) => setPersonaContent(e.target.value)
        })
      ),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", { className: "wc-btn wc-btn-primary", onClick: saveLore }, `\u4FDD\u5B58${loreKind === "persona" ? "\u4EBA\u8BBE" : "\u4E16\u754C\u4E66"}`),
        h2("button", { className: "wc-btn", onClick: () => personaFileRef.current?.click() }, "\u5BFC\u5165 .md"),
        h2("input", {
          ref: personaFileRef,
          type: "file",
          accept: ".md,.markdown,.txt,text/markdown,text/plain",
          style: { display: "none" },
          onChange: (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const text = String(reader.result ?? "");
              if (!text.trim()) {
                setPersonaError("\u6587\u4EF6\u662F\u7A7A\u7684");
                return;
              }
              setPersonaContent(text);
              const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
              const base = file.name.replace(/\.(md|markdown|txt)$/i, "");
              if (!personaName.trim()) setPersonaName((heading || base).slice(0, 40));
              setPersonaError(null);
              setPersonaNotice(`\u5DF2\u5BFC\u5165 ${file.name}\uFF08${text.length} \u5B57\u7B26\uFF09\uFF0C\u786E\u8BA4\u65E0\u8BEF\u540E\u70B9\u300C\u4FDD\u5B58\u300D`);
            };
            reader.onerror = () => setPersonaError("\u8BFB\u53D6\u6587\u4EF6\u5931\u8D25");
            reader.readAsText(file, "utf-8");
          }
        }),
        editing ? h2("button", { className: "wc-btn", onClick: () => {
          setEditing(null);
          setPersonaName("");
          setPersonaContent("");
        } }, "\u53D6\u6D88\u7F16\u8F91") : null,
        personaNotice ? h2("span", { className: "wc-success" }, personaNotice) : null,
        personaError ? h2("span", { className: "wc-error" }, personaError) : null
      ),
      loreKind === "persona" ? h2(
        "div",
        { className: "wc-sessions" },
        (loreList?.personas ?? []).length === 0 ? h2("p", { className: "wc-hint" }, "\u8FD8\u6CA1\u6709\u4EBA\u8BBE\u6587\u4EF6\uFF0C\u5148\u5728\u4E0A\u9762\u65B0\u5EFA\u4E00\u4E2A\u6216\u5BFC\u5165 .md\u3002") : (loreList?.personas ?? []).map(
          (item) => h2(
            "div",
            { className: "wc-persona-card", key: item.name },
            h2(
              "div",
              { className: "wc-persona-main" },
              h2(
                "div",
                { className: "wc-persona-title" },
                h2("span", { className: "wc-persona-name" }, item.name),
                item.active ? h2("span", { className: "wc-badge wc-badge-running" }, "\u5F53\u524D") : null,
                h2("span", { className: "wc-key-state" }, `${(item.size / 1024).toFixed(1)} KB`)
              ),
              h2("div", { className: "wc-persona-preview" }, item.preview || "\uFF08\u7A7A\uFF09")
            ),
            h2(
              "div",
              { className: "wc-persona-actions" },
              item.active ? h2("button", { className: "wc-btn", onClick: () => api.loreSetActive("persona", "").then(refreshLore) }, "\u505C\u7528") : h2("button", { className: "wc-btn", onClick: () => api.loreSetActive("persona", item.name).then(refreshLore) }, "\u542F\u7528"),
              h2("button", { className: "wc-btn", onClick: () => startEdit(item.name) }, "\u7F16\u8F91"),
              h2("button", {
                className: "wc-btn wc-btn-danger",
                onClick: () => {
                  if (window.confirm(`\u5220\u9664\u4EBA\u8BBE\u300C${item.name}\u300D\uFF1F`)) void api.loreDelete("persona", item.name).then(refreshLore);
                }
              }, "\u5220\u9664")
            )
          )
        )
      ) : h2(
        "div",
        { className: "wc-sessions" },
        (loreList?.worldbooks ?? []).length === 0 ? h2("p", { className: "wc-hint" }, "\u8FD8\u6CA1\u6709\u4E16\u754C\u4E66\u3002\u65B0\u5EFA\u4E00\u4E2A\uFF0C\u7528 # \u5206\u6761\u76EE\u3001\u5173\u952E\u8BCD: \u58F0\u660E\u89E6\u53D1\u8BCD\u3002") : (loreList?.worldbooks ?? []).map(
          (item) => h2(
            "div",
            { className: "wc-persona-card", key: item.name },
            h2(
              "div",
              { className: "wc-persona-main" },
              h2(
                "div",
                { className: "wc-persona-title" },
                h2("span", { className: "wc-persona-name" }, item.name),
                item.active ? h2("span", { className: "wc-badge wc-badge-running" }, "\u5F53\u524D") : null,
                h2("span", { className: "wc-key-state" }, `${item.entries ?? 0} \u6761\u76EE \xB7 ${item.keys ?? 0} \u5173\u952E\u8BCD`)
              ),
              h2("div", { className: "wc-persona-preview" }, item.preview || "\uFF08\u7A7A\uFF09")
            ),
            h2(
              "div",
              { className: "wc-persona-actions" },
              item.active ? h2("button", { className: "wc-btn", onClick: () => api.loreSetActive("worldbook", "").then(refreshLore) }, "\u505C\u7528") : h2("button", { className: "wc-btn", onClick: () => api.loreSetActive("worldbook", item.name).then(refreshLore) }, "\u542F\u7528"),
              h2("button", { className: "wc-btn", onClick: () => startEdit(item.name) }, "\u7F16\u8F91"),
              h2("button", {
                className: "wc-btn wc-btn-danger",
                onClick: () => {
                  if (window.confirm(`\u5220\u9664\u4E16\u754C\u4E66\u300C${item.name}\u300D\uFF1F`)) void api.loreDelete("worldbook", item.name).then(refreshLore);
                }
              }, "\u5220\u9664")
            )
          )
        )
      ),
      h2("div", { className: "wc-divider" }),
      h2(SettingRow, {
        title: "\u81EA\u52A8\u61C2\u6897",
        desc: loreList ? `\u6536\u5230\u6D88\u606F\u65F6\u5148\u67E5\u672C\u5730\u8BCD\u5E93\uFF0C\u547D\u4E2D\u7684\u6897\u628A\u89E3\u91CA\u62FC\u8FDB\u672C\u8F6E\u4E0A\u4E0B\u6587\uFF0C\u6A21\u578B\u65E0\u9700\u4E3B\u52A8\u63D0\u95EE\uFF08\u5F53\u524D ${loreList.memesCount} \u6761\uFF09` : "\u6536\u5230\u6D88\u606F\u65F6\u5148\u67E5\u672C\u5730\u8BCD\u5E93\uFF0C\u547D\u4E2D\u7684\u6897\u81EA\u52A8\u6CE8\u5165\u4E0A\u4E0B\u6587",
        checked: config.memes?.enabled !== false,
        onChange: (v) => patch({ memes: { ...config.memes, enabled: v } })
      }),
      h2(
        "p",
        { className: "wc-hint" },
        "\u8BCD\u5E93\u6587\u4EF6\uFF1A",
        h2("code", { className: "wc-graph-path" }, loreList?.dirs?.memes ?? "memes.json")
      ),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", {
          className: "wc-btn",
          disabled: memesStatus.downloading,
          onClick: () => {
            setMemesNotice(null);
            api.downloadMemes().then((r) => {
              setMemesNotice(r.message);
              refreshStatus();
            }).catch((err) => setMemesNotice(String(err?.message ?? err ?? "\u4E0B\u8F7D\u5931\u8D25")));
          }
        }, memesStatus.downloading ? "\u4E0B\u8F7D\u4E2D\u2026" : "\u8054\u7F51\u4E0B\u8F7D\u79BB\u7EBF\u8BCD\u5E93"),
        h2("span", { className: "wc-hint" }, "\u4ECE\u9879\u76EE release \u62C9\u4E00\u4EFD\u5B8C\u6574\u8BCD\u5E93\uFF1B\u4F60\u624B\u5DE5\u6539\u8FC7\u6216\u81EA\u5EFA\u7684\u8BCD\u6761\u4F1A\u4FDD\u7559\uFF0C\u53EA\u8865\u7F3A\u7684\u3002"),
        memesNotice ? h2("span", { className: "wc-success" }, memesNotice) : null
      ),
      // 下载进度条（复用更新页的样式）
      memesStatus.progress ? h2(
        "div",
        { className: "wc-progress" },
        h2(
          "div",
          { className: "wc-progress-head" },
          h2("span", null, memesStatus.progress.phase),
          h2(
            "span",
            { className: "wc-progress-pct" },
            memesStatus.progress.percent < 0 ? "\u2026" : `${memesStatus.progress.percent}%`
          )
        ),
        h2(
          "div",
          { className: "wc-progress-bar" },
          h2("div", {
            className: "wc-progress-fill" + (memesStatus.progress.done && memesStatus.progress.phase === "\u5931\u8D25" ? " error" : ""),
            style: { width: `${Math.max(2, Math.min(100, memesStatus.progress.percent < 0 ? 8 : memesStatus.progress.percent))}%` }
          })
        ),
        memesStatus.progress.line ? h2("div", { className: "wc-progress-line" }, memesStatus.progress.line) : null
      ) : null,
      h2("p", { className: "wc-hint" }, "\u952E\u662F\u6897\u540D\uFF0C\u503C\u91CC\u5199 summary\uFF08\u91CA\u4E49\uFF09/ aliases\uFF08\u522B\u540D\uFF09/ usage\uFF08\u600E\u4E48\u63A5\uFF09/ origin\uFF08\u51FA\u5904\uFF09\u3002\u8BCD\u6761\u540D\u5EFA\u8BAE \u22652 \u5B57\uFF0C\u5355\u5B57\u6897\u8BF7\u8865\u522B\u540D\uFF08\u5982\u300C\u5178\u300D\u52A0\u300C\u5178\u4E2D\u5178 / \u592A\u5178\u4E86\u300D\uFF09\uFF0C\u5426\u5219\u5BB9\u6613\u8BEF\u4E2D\u300C\u5B57\u5178\u300D\u8FD9\u7C7B\u8BCD\u3002\u6539\u5B8C\u4E0B\u4E00\u8F6E\u751F\u6548\u3002"),
      h2("div", { className: "wc-divider" }),
      h2(
        "div",
        { className: "wc-field" },
        h2("span", { className: "wc-label" }, "\u65B0\u5EFA\u4F1A\u8BDD\u7684 Agent \u9884\u8BBE"),
        presetInfo && !presetInfo.available ? h2("span", { className: "wc-hint" }, "\u5F53\u524D DSH \u6CA1\u6709 agentPresets \u670D\u52A1\uFF08\u9700\u8981 0.3.0+\uFF09\uFF0C\u6B64\u9879\u4E0D\u751F\u6548") : h2(
          "select",
          {
            className: "wc-input",
            value: config.agentPreset ?? "",
            onChange: (e) => patch({ agentPreset: e.target.value })
          },
          h2("option", { value: "" }, "\u4E0D\u6307\u5B9A\uFF08\u9ED8\u8BA4\uFF09"),
          (presetInfo?.presets ?? []).map(
            (p) => h2(
              "option",
              { key: p.id, value: p.id, disabled: p.broken },
              `${p.name && p.name !== p.id ? `${p.name}\uFF08${p.id}\uFF09` : p.id}${p.broken ? " [\u4E0D\u53EF\u7528]" : ""}`
            )
          )
        )
      ),
      h2(
        "p",
        { className: "wc-hint" },
        "\u63D2\u4EF6\u81EA\u52A8\u65B0\u5EFA\u4F1A\u8BDD\u65F6\u6302\u8F7D\u8FD9\u4E2A Agent \u9884\u8BBE\uFF08\u5982\u300C\u804A\u5929\u6A21\u5F0F\u300D\uFF09\u3002\u53EA\u5F71\u54CD\u4E4B\u540E\u65B0\u5EFA\u7684\u4F1A\u8BDD\uFF1B\u9009\u300C\u4E0D\u6307\u5B9A\u300D\u5219\u4E0D\u6302\u4EFB\u4F55\u9884\u8BBE\u3002"
      )
    ),
    activeTab === "bridge" && h2(
      "div",
      { className: "wc-card" },
      h2(
        "div",
        { className: "wc-card-title", style: { justifyContent: "space-between" } },
        "\u5B9E\u65F6\u65E5\u5FD7",
        h2(
          "div",
          { className: "wc-actions" },
          h2(
            "label",
            { className: "wc-autoscroll", title: "\u65B0\u65E5\u5FD7\u81EA\u52A8\u6EDA\u52A8\u5230\u5E95\u90E8" },
            h2("span", null, "\u81EA\u52A8\u6EDA\u52A8"),
            h2(Switch, { checked: autoScroll, onChange: setAutoScroll })
          ),
          h2("button", { className: "wc-btn", onClick: () => {
            logCache.logs = [];
            setLogs([]);
          } }, "\u6E05\u7A7A")
        )
      ),
      h2(
        "div",
        { className: "wc-log", ref: logBox, onWheel: (e) => {
          if (e.deltaY < 0 && autoScroll) setAutoScroll(false);
        } },
        logs.length === 0 ? h2("span", { className: "wc-log-line", style: { color: "#6e7681" } }, "\u6682\u65E0\u65E5\u5FD7\u3002\u542F\u52A8\u6865\u63A5\u540E\u4F1A\u5728\u8FD9\u91CC\u5B9E\u65F6\u663E\u793A\u3002") : logs.map(
          (l) => h2(
            "div",
            { className: "wc-log-line" + (l.level === "error" ? " error" : l.level === "warn" ? " warn" : ""), key: l.seq },
            h2("span", { className: "wc-log-time" }, `[${fmtTime(l.time)}]`),
            l.text
          )
        )
      )
    ),
    // -- 发送与诊断（bridge tab，v0.5.8）--
    activeTab === "bridge" && h2(
      "div",
      { className: "wc-card" },
      h2("div", { className: "wc-card-title" }, "\u53D1\u9001\u4E0E\u8BCA\u65AD"),
      h2(
        "div",
        { className: "wc-actions" },
        h2("button", {
          className: "wc-btn wc-btn-primary",
          disabled: sendTestBusy || status !== "running",
          title: status !== "running" ? "\u6865\u63A5\u8FD0\u884C\u4E2D\u624D\u80FD\u6D4B\u8BD5\u53D1\u9001" : "\u5411\u5FAE\u4FE1\u300C\u6587\u4EF6\u4F20\u8F93\u52A9\u624B\u300D\u53D1\u4E00\u6761\u5E26\u968F\u673A\u7F16\u53F7\u7684\u6D4B\u8BD5\u6D88\u606F",
          onClick: doSendTest
        }, sendTestBusy ? "\u53D1\u9001\u4E2D\u2026" : "\u6D4B\u8BD5\u53D1\u9001\u5230\u6587\u4EF6\u4F20\u8F93\u52A9\u624B"),
        h2(
          "label",
          { className: "wc-autoscroll", title: "\u9ED8\u8BA4\u5BFC\u51FA\u8131\u654F\u5305\uFF08\u4E0D\u542B\u65E5\u5FD7\u539F\u6587\u548C\u6D88\u606F\u9884\u89C8\uFF09\uFF1B\u52FE\u9009\u540E\u624D\u9644\u5E26\u6700\u8FD1\u65E5\u5FD7\u539F\u6587" },
          h2("span", null, "\u5305\u542B\u65E5\u5FD7\u539F\u6587"),
          h2(Switch, { checked: diagIncludeLogs, onChange: setDiagIncludeLogs })
        ),
        h2("button", { className: "wc-btn", disabled: diagBusy, onClick: doExportDiag }, diagBusy ? "\u5BFC\u51FA\u4E2D\u2026" : "\u5BFC\u51FA\u8BCA\u65AD\u5305")
      ),
      sendNotice ? h2("p", { className: sendNotice.kind === "error" ? "wc-error" : "wc-success" }, sendNotice.text) : null,
      sendTestResult ? h2(
        "p",
        { className: sendTestResult.ok ? "wc-success" : "wc-error" },
        `\u6D4B\u8BD5\u7ED3\u679C\uFF1A\u7F16\u53F7 ${sendTestResult.code} \xB7 ${sendReceiptLabel(sendTestResult.receipt)} \xB7 ${sendTestResult.stage}` + (sendTestResult.detail ? `\uFF08${sendTestResult.detail}\uFF09` : "")
      ) : null,
      diagResult ? h2("p", { className: "wc-hint" }, `\u8BCA\u65AD\u5305\uFF1A${diagResult.path}\uFF08${(diagResult.bytes / 1024).toFixed(1)} KB\uFF0C${diagResult.includeLogs ? "\u542B\u65E5\u5FD7\u539F\u6587" : "\u5DF2\u8131\u654F"}\uFF09`) : null,
      h2(
        "div",
        { className: "wc-card-title", style: { justifyContent: "space-between", marginTop: "10px" } },
        `\u53D1\u9001\u8BB0\u5F55\uFF08${sendTasks.length}\uFF09`,
        h2(
          "div",
          { className: "wc-actions" },
          h2(
            "label",
            { className: "wc-autoscroll" },
            h2("span", null, "\u53EA\u770B\u5F02\u5E38"),
            h2(Switch, { checked: onlyProblems, onChange: setOnlyProblems })
          ),
          h2("button", { className: "wc-btn", onClick: () => {
            refreshSendTasks();
          } }, "\u5237\u65B0")
        )
      ),
      (() => {
        const list = onlyProblems ? sendTasks.filter((t) => ["failed", "unconfirmed"].includes(String(t.receipt ?? t.state))) : sendTasks;
        if (list.length === 0) {
          return h2("p", { className: "wc-hint" }, sendTasks.length === 0 ? "\u8FD8\u6CA1\u6709\u53D1\u9001\u8BB0\u5F55\u3002\u6536\u53D1\u6D88\u606F\u540E\u4F1A\u5728\u8FD9\u91CC\u663E\u793A\u6BCF\u6761\u56DE\u590D\u7684\u56DE\u6267\u72B6\u6001\u3002" : "\u6CA1\u6709\u5F02\u5E38\u8BB0\u5F55\u3002");
        }
        return h2(
          "div",
          { className: "wc-sessions" },
          list.map(
            (t) => h2(
              "div",
              { className: "wc-session-row", key: t.id, style: { flexDirection: "column", alignItems: "stretch", gap: "2px" } },
              h2(
                "div",
                { className: "wc-row", style: { justifyContent: "space-between", alignItems: "center" } },
                h2("span", { className: "wc-session-peer" }, `${fmtTime(t.startedAt)} \xB7 ${t.peerName || t.peer}`),
                h2(
                  "span",
                  {},
                  h2("span", { className: "wc-badge" }, sendReceiptLabel(String(t.state))),
                  " ",
                  h2("span", { className: "wc-hint" }, `${t.kind ?? "reply"}${t.bubbles ? ` \xB7 ${t.bubbles}\u6761` : ""}${t.elapsedMs !== void 0 ? ` \xB7 ${t.elapsedMs}ms` : ""}${t.stage ? ` \xB7 ${t.stage}` : ""}`)
                )
              ),
              h2("div", { className: "wc-hint" }, `${t.textPreview || (t.textLength ? `\uFF08${t.textLength} \u5B57\uFF09` : "\u2014")}${t.detail ? ` \uFF5C ${t.detail}` : ""}`)
            )
          )
        );
      })(),
      h2("p", { className: "wc-hint" }, "\u56DE\u6267\u56DB\u7EA7\uFF1A\u5DF2\u786E\u8BA4\uFF08\u5FAE\u4FE1\u5E93\u6838\u5230\u53D1\u51FA\u8BB0\u5F55\uFF09/ \u5DF2\u53D1\u9001\uFF08\u63D0\u4EA4\u5B8C\u6210\u4F46\u672A\u89C1 DB \u8BB0\u5F55\uFF09/ \u5F85\u6838\u5BF9\uFF08\u63D0\u4EA4\u540E\u7ED3\u679C\u4E0D\u660E\uFF0C\u5148\u770B\u5FAE\u4FE1\u539F\u4F1A\u8BDD\uFF0C\u4E0D\u8981\u91CD\u590D\u70B9\u53D1\u9001\uFF09/ \u5931\u8D25\u3002\u5F85\u6838\u5BF9\u4E0E\u5931\u8D25\u90FD\u4E0D\u4F1A\u81EA\u52A8\u91CD\u53D1\u3002")
    )
  );
}

// plugin-src/client/index.tsx
var h3 = React3.createElement;
var PANEL_ID = "wechat-connecter";
var LOCALE_NS = "dshWechatConnecter";
var inject = ["slots", "connection", "locale"];
function WechatSidebarIcon(props) {
  const size = typeof props?.size === "number" ? props.size : 16;
  return h3(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true"
    },
    h3("path", { d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" }),
    h3("circle", { cx: 8.5, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
    h3("circle", { cx: 12, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
    h3("circle", { cx: 15.5, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" })
  );
}
function apply(ctx) {
  const api = new Api(ctx.connection);
  try {
    ctx.locale?.register?.(LOCALE_NS, {
      zh: { title: "wechat-connecter", panel: "\u5FAE\u4FE1\u8FDE\u63A5\u5668" },
      en: { title: "wechat-connecter", panel: "WeChat Connecter" }
    });
  } catch {
  }
  const t = (key, fallback) => {
    try {
      return ctx.locale?.bind?.(LOCALE_NS)?.(key) || fallback;
    } catch {
      return fallback;
    }
  };
  ctx.slots.inject("settings.section", () => {
    const unregister = ctx.slots.register(
      {
        name: "settings.section",
        id: "dsh-wechat-connecter",
        order: 30,
        label: () => "wechat-connecter",
        locale: LOCALE_NS
      },
      () => h3(WechatPanel, { api })
    );
    return () => unregister();
  });
  ctx.slots.inject("main", () => {
    const unregister = ctx.slots.register(
      {
        name: "main",
        key: PANEL_ID,
        locale: LOCALE_NS
      },
      () => h3("div", { className: "wc-mainPanel" }, h3(WechatPanel, { api }))
    );
    return () => unregister();
  });
  ctx.slots.inject("sidebar.panellist", () => {
    const unregister = ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL_ID,
        order: 20,
        label: () => t("panel", "\u5FAE\u4FE1\u8FDE\u63A5\u5668"),
        locale: LOCALE_NS
      },
      WechatSidebarIcon
    );
    return () => unregister();
  });
}

    return module.exports;
  }
});
