// 记忆图谱 3D 球体（SVG 渲染，无第三方依赖）。
//
// 算法参考 dsh-plugin-memory 的 graph-3d：Fibonacci 球面均匀分布 + 透视投影，
// 支持拖拽旋转、滚轮缩放、hover 高亮邻居。纯函数、确定性布局。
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
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  return { id: p.id, x: x1, y: p.y * cp - z1 * sp, z: p.y * sp + z1 * cp };
}

function project(p: P3, yaw: number, pitch: number, zoom: number, w: number, hgt: number, radius: number): Projected {
  const r = rotate(p, yaw, pitch);
  // 以半径归一的透视：近端 scale≈1.33、赤道 1、远端 0.8，球体始终占满可用空间。
  const k = radius * PERSPECTIVE;
  const scale = (k / Math.max(k * 0.35, k + r.z)) * zoom;
  const depth = Math.max(0, Math.min(1, (radius - r.z) / (2 * radius)));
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
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ w: 640, h: props.height ?? MIN_H });

  const [yaw, setYaw] = React.useState(0.4);
  const [pitch, setPitch] = React.useState(-0.22);
  const [zoom, setZoom] = React.useState(1);
  const [hover, setHover] = React.useState<string | null>(null);
  const drag = React.useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const [dragging, setDragging] = React.useState(false);

  // 容器尺寸：用实际像素做 viewBox，字号 1:1，不会被 SVG 缩放压小。
  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize({
        w: Math.max(300, Math.round(rect.width)),
        h: Math.max(320, Math.round(props.height ?? MIN_H)),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [props.height]);

  const W = size.w;
  const H = size.h;
  // 球半径按短边自适应（0.32 留出边缘标签空间，保证不被裁切）。
  const radius = Math.min(W, H) * 0.32;

  const base = React.useMemo(() => spherePositions(nodes, radius), [nodes, radius]);

  const projected = React.useMemo(
    () => base.map((p) => project(p, yaw, pitch, zoom, W, H, radius)).sort((a, b) => a.z - b.z),
    [base, yaw, pitch, zoom, W, H, radius],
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

  return h(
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
      },
      // 球体轮廓：主圆 + 随俯仰压扁的赤道椭圆，给"球"一个明确的边界
      h(
        "g",
        { opacity: 0.5 },
        h("circle", {
          cx: W / 2, cy: H / 2, r: radius * zoom,
          fill: "none", stroke: "rgba(120,150,210,.18)", strokeWidth: 1,
          strokeDasharray: "4 6",
        }),
        h("ellipse", {
          cx: W / 2, cy: H / 2,
          rx: radius * zoom,
          ry: Math.max(2, radius * zoom * Math.abs(Math.sin(pitch))),
          fill: "none", stroke: "rgba(120,150,210,.14)", strokeWidth: 1,
        }),
      ),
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
            stroke: active ? "#4c8bf5" : "rgba(150,160,180,.30)",
            strokeWidth: active ? 2 : 1,
            opacity: dim ? 0.15 : 1,
          });
        }),
      ),
      // 节点 + 标签
      h(
        "g",
        null,
        projected.map((p) => {
          const node = byId.get(p.id);
          if (!node) return null;
          const baseR = node.type === "scope" ? 10 : 6.5;
          const r = Math.max(3, baseR * p.scale);
          const dim = hover && !neighbors.has(p.id);
          // 靠前的节点常显标签，字号固定 12px 不随 scale 缩小。
          const showLabel = p.depth > 0.42 || hover === p.id;
          const label = node.label.length > 16 ? node.label.slice(0, 16) + "…" : node.label;
          return h(
            "g",
            {
              key: p.id,
              onMouseEnter: () => { if (!dragging) setHover(p.id); },
              onMouseLeave: () => setHover(null),
              style: { cursor: "pointer" },
            },
            h("circle", {
              cx: p.sx, cy: p.sy, r,
              fill: TYPE_COLORS[node.type] ?? "#8b8f96",
              opacity: dim ? 0.2 : 0.45 + p.depth * 0.55,
              stroke: hover === p.id ? "#fff" : "rgba(255,255,255,.25)",
              strokeWidth: hover === p.id ? 2 : 0.8,
            }),
            showLabel
              ? h(
                  "text",
                  {
                    x: p.sx + r + 4,
                    y: p.sy + labelFont * 0.35,
                    fontSize: labelFont,
                    fontWeight: hover === p.id ? 600 : 400,
                    fill: hover === p.id ? "#fff" : "rgba(228,232,240,.92)",
                    opacity: dim ? 0.18 : 1,
                    stroke: "rgba(0,0,0,.55)",
                    strokeWidth: 3,
                    paintOrder: "stroke",
                    strokeLinejoin: "round",
                    style: { pointerEvents: "none" },
                  },
                  label,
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
      h("span", { className: "wc-hint" }, `${nodes.length} 个节点 · 拖拽旋转 / 滚轮缩放 · ${Math.round(zoom * 100)}%`),
    ),
  );
}
