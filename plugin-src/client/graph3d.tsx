// 记忆图谱 3D 球体（SVG 渲染，无第三方依赖）。
//
// 参照 dsh-plugin-memory 的 graph 系列：Fibonacci 球面分布 + 透视投影 +
// 深度排序 + hover 高亮邻域，另加我们需要的交互：边种类过滤、点击详情、
// 搜索飞行定位、重置视角。
//
// 关键点：viewBox 用容器的**实际像素尺寸**做 1:1 映射，字号就是真实像素，
// 不会因为 SVG 缩放而变小；球半径按容器短边自适应，保证不被裁切。

import * as React from "react";
import type { GraphEdge, GraphNode } from "./api";

const h = React.createElement;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const MIN_H = 520;
/** 透视强度：以球半径为单位，值越大透视越弱（1.33 近端 / 0.8 远端）。 */
const PERSPECTIVE = 4;

interface P3 { id: string; x: number; y: number; z: number; }
interface Projected extends P3 { sx: number; sy: number; scale: number; depth: number; }

/** 按类型排序后用 Fibonacci 球面均匀铺点，同类型聚成连续带。 */
function spherePositions(nodes: GraphNode[], radius: number): P3[] {
  const sorted = [...nodes].sort((a, b) => {
    const byType = String(a.type).localeCompare(String(b.type));
    return byType !== 0 ? byType : String(a.id).localeCompare(String(b.id));
  });
  const n = Math.max(1, sorted.length);
  return sorted.map((node, i) => {
    const y = 1 - ((i + 0.5) * 2) / n;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = i * GOLDEN_ANGLE;
    return {
      id: node.id,
      x: Math.cos(angle) * ring * radius,
      y: y * radius,
      z: Math.sin(angle) * ring * radius,
    };
  });
}

function rotate(p: P3, yaw: number, pitch: number): P3 {
  const cy = Math.cos(yaw); const sy = Math.sin(yaw);
  const cp = Math.cos(pitch); const sp = Math.sin(pitch);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  return { id: p.id, x: x1, y: p.y * cp - z1 * sp, z: p.y * sp + z1 * cp };
}

function project(p: P3, yaw: number, pitch: number, zoom: number, w: number, hgt: number, radius: number): Projected {
  const r = rotate(p, yaw, pitch);
  const k = radius * PERSPECTIVE;
  const scale = (k / Math.max(k * 0.35, k + r.z)) * zoom;
  const depth = Math.max(0, Math.min(1, (radius - r.z) / (2 * radius)));
  return {
    id: p.id, x: r.x, y: r.y, z: r.z,
    sx: w / 2 + r.x * scale,
    sy: hgt / 2 + r.y * scale,
    scale, depth,
  };
}

/** 节点颜色：作用域 / 核心 / 主题。 */
const TYPE_COLORS: Record<string, string> = {
  scope: "#4c8bf5",
  core: "#f5a623",
  topic: "#30a46c",
};

/** 边样式：结构边淡、内容关系边亮，便于一眼看出"真的有关联"。 */
const EDGE_STYLES: Record<string, { color: string; width: number; label: string }> = {
  "scope-core": { color: "rgba(245,166,35,.26)", width: 1, label: "核心归属" },
  "scope-topic": { color: "rgba(48,164,108,.22)", width: 1, label: "主题归属" },
  link: { color: "rgba(90,162,255,.72)", width: 1.6, label: "显式链接" },
  tag: { color: "rgba(180,140,245,.55)", width: 1.2, label: "共享标签" },
};

const EDGE_ORDER = ["link", "tag", "scope-core", "scope-topic"];

export function MemoryGraph3D(props: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  height?: number;
}) {
  const { nodes, edges } = props;
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ w: 720, h: props.height ?? MIN_H });

  const [yaw, setYaw] = React.useState(0.4);
  const [pitch, setPitch] = React.useState(-0.22);
  const [zoom, setZoom] = React.useState(1);
  const [hover, setHover] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [hiddenKinds, setHiddenKinds] = React.useState<Set<string>>(new Set());
  const drag = React.useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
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
    [base, yaw, pitch, zoom, W, H, radius],
  );

  const byId = React.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const posById = React.useMemo(() => new Map(projected.map((p) => [p.id, p])), [projected]);

  // 当前可见的边：按种类过滤。
  const visibleEdges = React.useMemo(
    () => edges.filter((e) => !hiddenKinds.has(e.kind)),
    [edges, hiddenKinds],
  );

  // 高亮集合：hover 优先，其次选中节点；都没有就全亮。
  const focus = hover ?? selected;
  const neighbors = React.useMemo(() => {
    if (!focus) return null;
    const s = new Set<string>([focus]);
    for (const e of visibleEdges) {
      if (e.source === focus) s.add(e.target);
      if (e.target === focus) s.add(e.source);
    }
    return s;
  }, [focus, visibleEdges]);

  const matched = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const s = new Set<string>();
    for (const n of nodes) {
      if (n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)) s.add(n.id);
    }
    return s;
  }, [nodes, query]);

  // 滚轮必须用原生监听 + passive:false，否则 preventDefault 无效，页面会跟着滚。
  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setZoom((z) => Math.max(0.45, Math.min(3, z * (e.deltaY > 0 ? 0.9 : 1.1))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // 把某个节点转到正面：让它的 z 最靠近相机。
  const flyTo = (id: string) => {
    const p = base.find((b) => b.id === id);
    if (!p) return;
    const r = Math.hypot(p.x, p.z);
    setYaw(Math.atan2(p.x, p.z));
    setPitch(Math.max(-1.3, Math.min(1.3, r > 1 ? Math.atan2(-p.y, r) : 0)));
    setSelected(id);
  };

  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    setDragging(true);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setYaw(drag.current.yaw + dx * 0.007);
    setPitch(Math.max(-1.3, Math.min(1.3, drag.current.pitch + dy * 0.007)));
  };
  const onUp = () => { drag.current = null; setDragging(false); };

  if (nodes.length === 0) {
    return h("p", { className: "wc-hint" }, "记忆为空，暂无可视化内容。Agent 写入记忆后这里会生成 3D 图谱。");
  }

  const labelFont = 12;
  const stats = {
    files: nodes.filter((n) => n.type !== "scope").length,
    links: edges.filter((e) => e.kind === "link").length,
    tags: edges.filter((e) => e.kind === "tag").length,
  };
  const selectedNode = selected ? byId.get(selected) : null;

  const toggleKind = (kind: string) => {
    setHiddenKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind); else next.add(kind);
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
        placeholder: "搜索记忆，回车定位…",
        value: query,
        onChange: (e: any) => setQuery(e.target.value),
        onKeyDown: (e: any) => {
          if (e.key === "Enter") {
            const first = nodes.find((n) => matched?.has(n.id));
            if (first) flyTo(first.id);
          }
        },
      }),
      h("button", {
        className: "wc-btn",
        onClick: () => { setYaw(0.4); setPitch(-0.22); setZoom(1); setSelected(null); setQuery(""); },
        title: "重置旋转与缩放",
      }, "重置视角"),
      h("span", { className: "wc-graph-stats" }, `${stats.files} 篇 · ${stats.links} 链接 · ${stats.tags} 标签`),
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
          onClick: (e: any) => { if (e.target?.tagName === "svg") setSelected(null); },
        },
        // 球体轮廓：主圆 + 随俯仰压扁的赤道椭圆
        h("g", { opacity: 0.5 },
          h("circle", {
            cx: W / 2, cy: H / 2, r: radius * zoom,
            fill: "none", stroke: "rgba(120,150,210,.16)", strokeWidth: 1, strokeDasharray: "4 6",
          }),
          h("ellipse", {
            cx: W / 2, cy: H / 2, rx: radius * zoom,
            ry: Math.max(2, radius * zoom * Math.abs(Math.sin(pitch))),
            fill: "none", stroke: "rgba(120,150,210,.12)", strokeWidth: 1,
          }),
        ),
        // 连线
        h("g", null,
          visibleEdges.map((e, i) => {
            const a = posById.get(e.source);
            const b = posById.get(e.target);
            if (!a || !b) return null;
            const active = focus && (e.source === focus || e.target === focus);
            const dim = focus && !active;
            const style = EDGE_STYLES[e.kind] ?? { color: "rgba(150,160,180,.28)", width: 1, label: e.kind };
            return h("line", {
              key: `e${i}`,
              x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy,
              stroke: active ? "#7cb8ff" : style.color,
              strokeWidth: active ? style.width + 0.8 : style.width,
              opacity: dim ? 0.12 : 1,
            });
          }),
        ),
        // 节点
        h("g", null,
          projected.map((p) => {
            const node = byId.get(p.id);
            if (!node) return null;
            // 基础半径：类型定基调，degree 放大枢纽，log 压缩避免巨型节点。
            const typeBase = node.type === "scope" ? 8.5 : 5.5;
            const degreeBoost = Math.min(7, Math.log2(1 + (node.degree ?? 0)) * 2.2);
            const r = Math.max(3, (typeBase + degreeBoost) * p.scale);
            const dim = (neighbors && !neighbors.has(p.id)) || (matched && !matched.has(p.id));
            const showLabel = p.depth > 0.42 || focus === p.id || selected === p.id || Boolean(matched?.has(p.id));
            const label = node.label.length > 16 ? node.label.slice(0, 16) + "…" : node.label;
            const ringed = selected === p.id || hover === p.id;
            return h(
              "g",
              {
                key: p.id,
                onMouseEnter: () => { if (!dragging) setHover(p.id); },
                onMouseLeave: () => setHover(null),
                onClick: (e: any) => { e.stopPropagation(); setSelected(p.id); },
                style: { cursor: "pointer" },
              },
              h("circle", {
                cx: p.sx, cy: p.sy, r,
                fill: TYPE_COLORS[node.type] ?? "#8b8f96",
                opacity: dim ? 0.16 : 0.45 + p.depth * 0.55,
                stroke: ringed ? "#fff" : "rgba(255,255,255,.22)",
                strokeWidth: ringed ? 2 : 0.8,
              }),
              showLabel
                ? h("text", {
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
                    style: { pointerEvents: "none" },
                  }, label)
                : null,
            );
          }),
        ),
      ),
      // 图例（可点：切换该种类边的显隐）
      h(
        "div",
        { className: "wc-graph-legend" },
        EDGE_ORDER.map((kind) => {
          const style = EDGE_STYLES[kind];
          const off = hiddenKinds.has(kind);
          return h("button", {
            key: kind,
            className: `wc-legend-item${off ? " wc-legend-off" : ""}`,
            onClick: () => toggleKind(kind),
            title: off ? "点击显示" : "点击隐藏",
          },
            h("i", { style: { background: style.color.replace(/[\d.]+\)$/, "1)") } }),
            style.label,
          );
        }),
        h("span", { className: "wc-hint", style: { marginLeft: "auto" } },
          `拖拽旋转 / 滚轮缩放 · ${Math.round(zoom * 100)}%`),
      ),
    ),
    // ---- 详情卡 ----
    selectedNode
      ? h("div", { className: "wc-graph-detail" },
          h("div", { className: "wc-graph-detail-head" },
            h("span", { className: "wc-graph-dot", style: { background: TYPE_COLORS[selectedNode.type] ?? "#8b8f96" } }),
            h("strong", null, selectedNode.label),
            h("span", { className: "wc-graph-detail-kind" },
              selectedNode.type === "scope" ? "作用域" : selectedNode.type === "core" ? "核心记忆" : "主题记忆"),
            h("button", { className: "wc-btn", style: { marginLeft: "auto", padding: "2px 8px" }, onClick: () => setSelected(null) }, "关闭"),
          ),
          h("div", { className: "wc-graph-detail-body" },
            h("code", { className: "wc-graph-path" }, selectedNode.id),
            h("span", null, `${(selectedNode.size / 1024).toFixed(1)} KB · ${selectedNode.degree} 条关联`),
            selectedNode.tags?.length ? h("span", null, `标签：${selectedNode.tags.join(" ")}`) : null,
          ),
        )
      : null,
  );
}
