// 记忆图谱 3D 球体（SVG 渲染，无第三方依赖）。
//
// 算法参考 dsh-plugin-memory 的 graph-3d：Fibonacci 球面均匀分布 + 透视投影，
// 支持拖拽旋转、滚轮缩放、hover 高亮邻居。纯函数、确定性布局。

import * as React from "react";
import type { GraphEdge, GraphNode } from "./api";

const h = React.createElement;

/** 球面参数。 */
const RADIUS = 210;
const FOCAL = 900;
const CAMERA = 340;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

interface P3 {
  id: string;
  x: number;
  y: number;
  z: number;
}

interface Projected extends P3 {
  sx: number;
  sy: number;
  scale: number;
  depth: number;
}

/** 按类型排序后用 Fibonacci 球面均匀铺点，同类型聚成连续带。 */
function spherePositions(nodes: GraphNode[]): P3[] {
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
      x: Math.cos(angle) * ring * RADIUS,
      y: y * RADIUS,
      z: Math.sin(angle) * ring * RADIUS,
    };
  });
}

function rotate(p: P3, yaw: number, pitch: number): P3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  return { id: p.id, x: x1, y: p.y * cp - z1 * sp, z: p.y * sp + z1 * cp };
}

function project(p: P3, yaw: number, pitch: number, zoom: number, w: number, hgt: number): Projected {
  const r = rotate(p, yaw, pitch);
  const scale = (FOCAL / Math.max(60, FOCAL + r.z + CAMERA)) * zoom;
  const depth = Math.max(0, Math.min(1, (RADIUS - r.z) / (2 * RADIUS)));
  return {
    id: p.id,
    x: r.x,
    y: r.y,
    z: r.z,
    sx: w / 2 + r.x * scale,
    sy: hgt / 2 + r.y * scale,
    scale,
    depth,
  };
}

const TYPE_COLORS: Record<string, string> = {
  scope: "#4c8bf5",
  core: "#f5a623",
  topic: "#30a46c",
};

export function MemoryGraph3D(props: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  height?: number;
}) {
  const { nodes, edges } = props;
  const H = props.height ?? 380;
  const W = 640;

  const [yaw, setYaw] = React.useState(0.4);
  const [pitch, setPitch] = React.useState(-0.25);
  const [zoom, setZoom] = React.useState(1);
  const [hover, setHover] = React.useState<string | null>(null);
  const drag = React.useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const base = React.useMemo(() => spherePositions(nodes), [nodes]);

  const projected = React.useMemo(
    () => base.map((p) => project(p, yaw, pitch, zoom, W, H)).sort((a, b) => a.z - b.z),
    [base, yaw, pitch, zoom, H],
  );

  const byId = React.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const posById = React.useMemo(() => new Map(projected.map((p) => [p.id, p])), [projected]);

  // hover 的邻居集合（用于高亮连线）
  const neighbors = React.useMemo(() => {
    if (!hover) return new Set<string>();
    const s = new Set<string>([hover]);
    for (const e of edges) {
      if (e.source === hover) s.add(e.target);
      if (e.target === hover) s.add(e.source);
    }
    return s;
  }, [hover, edges]);

  if (nodes.length === 0) {
    return h("p", { className: "wc-hint" }, "记忆为空，暂无可视化内容。Agent 写入记忆后这里会生成 3D 图谱。");
  }

  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setYaw(drag.current.yaw + dx * 0.008);
    setPitch(Math.max(-1.2, Math.min(1.2, drag.current.pitch + dy * 0.008)));
  };
  const onUp = () => { drag.current = null; };
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.45, Math.min(2.4, z * (e.deltaY > 0 ? 0.92 : 1.08))));
  };

  return h(
    "div",
    { className: "wc-graph" },
    h(
      "svg",
      {
        viewBox: `0 0 ${W} ${H}`,
        width: "100%",
        style: { touchAction: "none", cursor: drag.current ? "grabbing" : "grab", display: "block" },
        onPointerDown: onDown,
        onPointerMove: onMove,
        onPointerUp: onUp,
        onPointerLeave: onUp,
        onWheel,
      },
      // 连线
      h(
        "g",
        null,
        edges.map((e, i) => {
          const a = posById.get(e.source);
          const b = posById.get(e.target);
          if (!a || !b) return null;
          const active = hover && (e.source === hover || e.target === hover);
          const dim = hover && !active;
          return h("line", {
            key: `e${i}`,
            x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy,
            stroke: active ? "#4c8bf5" : "rgba(150,160,180,.28)",
            strokeWidth: active ? 1.6 : 0.9,
            opacity: dim ? 0.18 : 1,
          });
        }),
      ),
      // 节点
      h(
        "g",
        null,
        projected.map((p) => {
          const node = byId.get(p.id);
          if (!node) return null;
          const r = (node.type === "scope" ? 9 : 5.5) * p.scale;
          const dim = hover && !neighbors.has(p.id);
          return h(
            "g",
            { key: p.id, onMouseEnter: () => setHover(p.id), onMouseLeave: () => setHover(null), style: { cursor: "pointer" } },
            h("circle", {
              cx: p.sx, cy: p.sy, r: Math.max(2, r),
              fill: TYPE_COLORS[node.type] ?? "#8b8f96",
              opacity: dim ? 0.22 : 0.35 + p.depth * 0.65,
              stroke: hover === p.id ? "#fff" : "transparent",
              strokeWidth: hover === p.id ? 1.5 : 0,
            }),
            // 靠前的节点显示标签
            p.depth > 0.62 || hover === p.id
              ? h(
                  "text",
                  {
                    x: p.sx + r + 3,
                    y: p.sy + 3,
                    fontSize: 9,
                    fill: hover === p.id ? "#fff" : "rgba(220,225,235,.75)",
                    opacity: dim ? 0.2 : 1,
                    style: { pointerEvents: "none" },
                  },
                  node.label.length > 14 ? node.label.slice(0, 14) + "…" : node.label,
                )
              : null,
          );
        }),
      ),
    ),
    h(
      "div",
      { className: "wc-graph-legend" },
      h("span", null, h("i", { style: { background: TYPE_COLORS.scope } }), "作用域"),
      h("span", null, h("i", { style: { background: TYPE_COLORS.core } }), "核心"),
      h("span", null, h("i", { style: { background: TYPE_COLORS.topic } }), "主题"),
      h("span", { className: "wc-hint" }, `共 ${nodes.length} 个节点 · 拖拽旋转 / 滚轮缩放`),
    ),
  );
}
