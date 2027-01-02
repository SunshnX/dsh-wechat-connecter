// 设计系统：CSS + 基础组件（Card / Fold / Switch / SettingRow / Segmented / Field / Notice / Progress）。
// 所有页面只通过这里的组件和 token 拼装，改视觉只动这个文件。

import * as React from "react";

export const h = React.createElement;

export const CSS = `
/* ---------- 布局 ---------- */
.wc-mainPanel{box-sizing:border-box;height:100%;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:28px clamp(20px,4vw,48px) 56px}
.wc-mainPanel>*{width:100%;max-width:960px}
.wc-root{display:flex;flex-direction:column;gap:14px;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary,#e6e6e6);width:100%;max-width:800px;margin:0 auto}
.wc-root *{box-sizing:border-box;min-width:0}
.wc-root button,.wc-root input,.wc-root select,.wc-root textarea{font-family:inherit}

/* ---------- 顶栏 ---------- */
.wc-header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:18px 20px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:16px;background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.02))}
.wc-brand{display:flex;flex-direction:column;gap:3px;min-width:0}
.wc-brand-title{font-size:18px;font-weight:650;letter-spacing:-.01em;line-height:1.3}
.wc-brand-sub{font-size:12px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.wc-header-side{display:flex;align-items:center;gap:10px;flex-wrap:wrap}

/* ---------- 导航 ---------- */
.wc-nav{display:flex;align-items:center;gap:2px;padding:4px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08));border-radius:12px;background:var(--dsw-alias-bg-layer-2,rgba(20,22,27,.72));backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);position:sticky;top:0;z-index:30;overflow-x:auto}
.wc-nav-item{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#c9c9c9);font-size:13px;font-weight:500;padding:8px 16px;border-radius:8px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background .15s,color .15s}
.wc-nav-item:hover{color:var(--dsw-alias-label-primary,#e6e6e6);background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.05))}
.wc-nav-item-active{background:var(--dsw-alias-bg-layer-4,rgba(255,255,255,.11));color:var(--dsw-alias-label-primary,#e6e6e6);font-weight:600}
.wc-pane{display:flex;flex-direction:column;gap:14px}

/* ---------- 卡片 ---------- */
.wc-card{display:flex;flex-direction:column;gap:14px;padding:18px 20px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.09));border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.032),rgba(255,255,255,.012))}
.wc-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.wc-card-title{font-size:14px;font-weight:650;line-height:1.4;margin:0}
.wc-card-desc{font-size:12px;color:var(--dsw-alias-label-tertiary,#8a8a8a);line-height:1.6;margin:3px 0 0}
.wc-section{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.06));border-radius:12px;background:rgba(255,255,255,.022)}
.wc-divider{height:1px;background:var(--dsw-alias-border-l1,rgba(255,255,255,.07));margin:2px 0}
.wc-hint{font-size:12px;color:var(--dsw-alias-label-tertiary,#8a8a8a);margin:0;line-height:1.65}
.wc-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#f85149);margin:0;line-height:1.6}
.wc-success{font-size:12px;color:var(--dsw-alias-state-success-primary,#3fb950);margin:0;line-height:1.6}
.wc-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-mono{font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);word-break:break-all}
.wc-key-state{margin-left:8px;font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace}

/* ---------- 按钮 ---------- */
.wc-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#e6e6e6);border-radius:9px;padding:7px 14px;font-size:12.5px;font-weight:500;line-height:1.35;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,opacity .15s}
.wc-btn:hover:not(:disabled){background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.2)}
.wc-btn:disabled{opacity:.42;cursor:default}
.wc-btn:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(57,100,254,.28)}
.wc-btn-primary{border-color:transparent;background:var(--dsw-alias-state-business-primary,#3964fe);color:#fff;box-shadow:0 2px 8px rgba(57,100,254,.28)}
.wc-btn-primary:hover:not(:disabled){background:var(--dsw-alias-state-business-primary,#3964fe);filter:brightness(1.08)}
.wc-btn-danger{border-color:transparent;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding:5px 9px}
.wc-btn-danger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary,#f85149);background:rgba(248,81,73,.08);border-color:transparent}
.wc-btn-sm{padding:4px 10px;font-size:12px;border-radius:8px}
.wc-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-row{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap}
.wc-inline{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap}
.wc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px 12px}

/* ---------- 表单 ---------- */
.wc-field{display:flex;flex-direction:column;gap:6px;flex:1;min-width:150px}
.wc-input,.wc-select,.wc-textarea{width:100%;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#e6e6e6);border-radius:9px;padding:7px 11px;font-size:13px;line-height:1.45;transition:border-color .15s,box-shadow .15s}
.wc-input::placeholder,.wc-textarea::placeholder{color:var(--dsw-alias-label-tertiary,#8a8a8a);opacity:.75}
.wc-input:focus,.wc-select:focus,.wc-textarea:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#3964fe);box-shadow:0 0 0 3px rgba(57,100,254,.16)}
.wc-select{appearance:none;cursor:pointer;padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,var(--dsw-alias-label-tertiary,#8a8a8a) 50%),linear-gradient(135deg,var(--dsw-alias-label-tertiary,#8a8a8a) 50%,transparent 50%);background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
.wc-textarea{min-height:200px;resize:vertical;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.7}
.wc-input-group{display:flex;align-items:center;gap:8px;width:100%}
.wc-input-group>.wc-input{flex:1 1 auto}
.wc-input-group>.wc-btn{flex:0 0 auto}

/* ---------- 开关 ---------- */
.wc-switch{position:relative;display:inline-block;width:38px;height:22px;flex-shrink:0;cursor:pointer}
.wc-switch input{opacity:0;width:0;height:0}
.wc-slider{position:absolute;inset:0;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);border-radius:999px;transition:.2s}
.wc-slider::before{content:"";position:absolute;height:16px;width:16px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.wc-switch input:checked + .wc-slider{background:var(--dsw-alias-state-business-primary,#3964fe);border-color:var(--dsw-alias-state-business-primary,#3964fe)}
.wc-switch input:checked + .wc-slider::before{transform:translateX(16px)}
.wc-switch-disabled{cursor:not-allowed;filter:grayscale(.6);opacity:.6}
.wc-setting{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 0}
.wc-setting + .wc-setting{border-top:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.05))}
.wc-setting-disabled{opacity:.55}
.wc-setting-info{display:flex;flex-direction:column;gap:2px;min-width:0}
.wc-setting-title{font-size:13px;line-height:1.5}
.wc-setting-desc{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);line-height:1.55}

/* ---------- 分段 ---------- */
.wc-seg{display:inline-flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:9px;background:rgba(255,255,255,.03)}
.wc-seg-item{padding:5px 12px;font-size:12px;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#c9c9c9);border-radius:6px;cursor:pointer;transition:all .15s;white-space:nowrap}
.wc-seg-item:hover:not(:disabled){color:var(--dsw-alias-label-primary,#e6e6e6)}
.wc-seg-item:disabled{opacity:.5;cursor:default}
.wc-seg-active{background:var(--dsw-alias-bg-layer-4,rgba(255,255,255,.12));color:var(--dsw-alias-label-primary,#e6e6e6);font-weight:600}

/* ---------- 折叠（高级设置） ---------- */
.wc-fold{border-top:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.06));padding-top:12px;margin-top:2px}
.wc-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;font-weight:550;color:var(--dsw-alias-label-secondary,#c9c9c9);user-select:none}
.wc-fold>summary::-webkit-details-marker{display:none}
.wc-fold>summary::after{content:"展开";font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary,#8a8a8a);padding:2px 8px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:6px}
.wc-fold[open]>summary::after{content:"收起"}
.wc-fold>summary:hover{color:var(--dsw-alias-label-primary,#e6e6e6)}
.wc-fold-body{display:flex;flex-direction:column;gap:10px;padding-top:12px}
.wc-fold-desc{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);line-height:1.6;margin:0}

/* ---------- 徽标 / 提示 ---------- */
.wc-badge{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:500;padding:2px 9px;border-radius:999px;line-height:1.6;background:rgba(255,255,255,.06);color:var(--dsw-alias-label-secondary,#c9c9c9);white-space:nowrap}
.wc-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex-shrink:0}
.wc-badge-plain::before{display:none}
.wc-badge-stopped{color:var(--dsw-alias-label-tertiary,#8a8a8a);background:rgba(138,138,138,.12)}
.wc-badge-starting{color:#4a9eff;background:rgba(74,158,255,.12)}
.wc-badge-running{color:var(--dsw-alias-state-success-primary,#3fb950);background:rgba(63,185,80,.12)}
.wc-badge-error{color:var(--dsw-alias-state-error-primary,#f85149);background:rgba(248,81,73,.12)}
.wc-badge-info{color:#5aa2ff;background:rgba(90,162,255,.12)}
.wc-notice{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.6;padding:8px 11px;border-radius:9px;margin:0}
.wc-notice-info{background:rgba(90,162,255,.08);color:var(--dsw-alias-label-secondary,#c9c9c9);border:1px solid rgba(90,162,255,.18)}
.wc-notice-success{background:rgba(63,185,80,.08);color:var(--dsw-alias-state-success-primary,#3fb950);border:1px solid rgba(63,185,80,.2)}
.wc-notice-error{background:rgba(248,81,73,.08);color:var(--dsw-alias-state-error-primary,#f85149);border:1px solid rgba(248,81,73,.2)}
.wc-notice-warn{background:rgba(210,153,34,.09);color:#d29922;border:1px solid rgba(210,153,34,.22)}

/* ---------- 列表项 ---------- */
.wc-list{display:flex;flex-direction:column;gap:8px}
.wc-item{display:flex;flex-direction:column;gap:6px;padding:11px 13px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.07));border-radius:11px;background:rgba(255,255,255,.022)}
.wc-item-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.wc-item-title{font-size:12.5px;font-weight:600}
.wc-item-meta{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,"SF Mono",Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.wc-item-preview{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- 进度 ---------- */
.wc-progress-wrap{display:flex;flex-direction:column;gap:6px}
.wc-progress-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px;color:var(--dsw-alias-label-secondary,#c9c9c9)}
.wc-progress-pct{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-primary,#e6e6e6)}
.wc-progress-track{height:6px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;position:relative}
.wc-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#4c8bf5,#6aa8ff);transition:width .25s ease}
.wc-progress-ok{background:linear-gradient(90deg,#2ea043,#57c96a)}
.wc-progress-bad{background:linear-gradient(90deg,#d1453b,#f0705f)}
.wc-progress-indeterminate{width:35%!important;animation:wc-indeterminate 1.1s ease-in-out infinite}
@keyframes wc-indeterminate{0%{transform:translateX(-100%)}100%{transform:translateX(320%)}}
.wc-progress-line{font-size:11px;color:var(--dsw-alias-label-tertiary,#8a8a8a);font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- 日志 ---------- */
.wc-log{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));background:#0b0f14;color:#c9d1d9;border-radius:12px;padding:12px 14px;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.65;height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all}
.wc-log-line{display:block;color:#c9d1d9}
.wc-log-time{color:#6e7681;margin-right:8px}
.wc-log .error{color:#ff7b72}
.wc-log .warn{color:#d29922}
.wc-autoscroll{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--dsw-alias-label-secondary,#c9c9c9);cursor:pointer;user-select:none}

/* ---------- 链接 ---------- */
.wc-link{color:var(--dsw-alias-label-accent,#5aa2ff);text-decoration:none;border-bottom:1px dashed rgba(90,162,255,.4);word-break:break-all}
.wc-link:hover{border-bottom-style:solid}

/* ---------- 3D 图谱（graph3d.tsx 依赖，勿改名） ---------- */
.wc-graph{display:flex;flex-direction:column;border-radius:12px;background:radial-gradient(circle at 50% 45%,rgba(76,139,245,.12),rgba(0,0,0,.20));overflow:hidden;position:relative}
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
`;

export function injectCss() {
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

export function usePoll(cb: () => void, ms: number) {
  React.useEffect(() => {
    cb();
    const timer = setInterval(cb, ms);
    return () => clearInterval(timer);
  }, [cb, ms]);
}

// ---------------------------------------------------------------------------
// 展示辅助
// ---------------------------------------------------------------------------
export function fmtTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Unix 秒 → `今天 14:23` / `12-09 22:10` */
export function formatMomentTime(ts: number): string {
  if (!ts) return "未知时间";
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return sameDay ? `今天 ${hm}` : `${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}`;
}

export function sendReceiptLabel(state: string): string {
  switch (state) {
    case "confirmed": return "已确认";
    case "sent": return "已发送";
    case "unconfirmed": return "待核对";
    case "failed": return "失败";
    case "generating": return "生成中";
    case "sending": return "发送中";
    case "queued": return "排队中";
    default: return state || "未知";
  }
}

// ---------------------------------------------------------------------------
// 基础组件
// ---------------------------------------------------------------------------
export function Switch(props: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return h(
    "label",
    { className: "wc-switch" + (props.disabled ? " wc-switch-disabled" : "") },
    h("input", {
      type: "checkbox",
      checked: props.checked,
      disabled: props.disabled,
      onChange: (e: any) => { if (!props.disabled) props.onChange(e.target.checked); },
    }),
    h("span", { className: "wc-slider" }),
  );
}

export function SettingRow(props: { title: string; desc?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return h(
    "div",
    { className: "wc-setting" + (props.disabled ? " wc-setting-disabled" : ""), "aria-disabled": props.disabled || undefined },
    h(
      "div",
      { className: "wc-setting-info" },
      h("div", { className: "wc-setting-title" }, props.title),
      props.desc ? h("div", { className: "wc-setting-desc" }, props.desc) : null,
    ),
    h(Switch, { checked: props.checked, disabled: props.disabled, onChange: props.onChange }),
  );
}

/** 卡片：标题 + 说明 + 右侧操作区 + 内容 */
export function Card(props: { title?: string; desc?: string; actions?: any; children?: any; className?: string }) {
  return h(
    "section",
    { className: "wc-card" + (props.className ? " " + props.className : "") },
    props.title || props.actions
      ? h(
          "div",
          { className: "wc-card-head" },
          h(
            "div",
            null,
            props.title ? h("h3", { className: "wc-card-title" }, props.title) : null,
            typeof props.desc === "string" && props.desc
              ? h("p", { className: "wc-card-desc" }, props.desc)
              : props.desc ?? null,
          ),
          props.actions ? h("div", { className: "wc-actions" }, props.actions) : null,
        )
      : null,
    props.children,
  );
}

/** 折叠区块：折叠态只显示标题，适合「高级设置」类低频项。 */
export function Fold(props: { title: string; desc?: string; defaultOpen?: boolean; children?: any }) {
  return h(
    "details",
    { className: "wc-fold", open: props.defaultOpen || undefined },
    h("summary", null, props.title),
    h(
      "div",
      { className: "wc-fold-body" },
      props.desc ? h("p", { className: "wc-fold-desc" }, props.desc) : null,
      props.children,
    ),
  );
}

export function Field(props: { label?: string; hint?: string; style?: any; children?: any }) {
  return h(
    "div",
    { className: "wc-field", style: props.style },
    props.label ? h("span", { className: "wc-label" }, props.label) : null,
    props.children,
    props.hint ? h("p", { className: "wc-hint" }, props.hint) : null,
  );
}

export type SegOption = [string, string] | [string, string, string];

export function Segmented(props: { options: SegOption[]; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return h(
    "div",
    { className: "wc-seg" },
    ...props.options.map((opt) =>
      h(
        "button",
        {
          key: opt[0],
          type: "button",
          className: "wc-seg-item" + (props.value === opt[0] ? " wc-seg-active" : ""),
          disabled: props.disabled,
          title: opt[2],
          onClick: () => { if (props.value !== opt[0]) props.onChange(opt[0]); },
        },
        opt[1],
      ),
    ),
  );
}

export function Notice(props: { kind?: "info" | "success" | "error" | "warn"; children?: any; style?: any }) {
  return h("div", { className: `wc-notice wc-notice-${props.kind ?? "info"}`, style: props.style }, props.children);
}

export function ProgressBar(props: { percent: number; phase?: string; line?: string; done?: boolean; bad?: boolean }) {
  const pct = props.percent;
  const indeterminate = pct < 0;
  return h(
    "div",
    { className: "wc-progress-wrap" },
    props.phase
      ? h(
          "div",
          { className: "wc-progress-head" },
          h("span", null, props.phase),
          h("span", { className: "wc-progress-pct" }, indeterminate ? "…" : `${pct}%`),
        )
      : null,
    h(
      "div",
      { className: "wc-progress-track" },
      h("div", {
        className: "wc-progress-fill" + (props.done ? (props.bad ? " wc-progress-bad" : " wc-progress-ok") : "") + (indeterminate ? " wc-progress-indeterminate" : ""),
        style: indeterminate ? undefined : { width: `${Math.max(2, Math.min(100, pct))}%` },
      }),
    ),
    props.line ? h("div", { className: "wc-progress-line" }, props.line) : null,
  );
}

export function Badge(props: { tone?: "running" | "starting" | "error" | "stopped" | "info" | "plain"; children?: any; title?: string }) {
  const tone = props.tone && props.tone !== "plain" ? ` wc-badge-${props.tone}` : "";
  return h("span", { className: "wc-badge" + tone + (props.tone === "plain" ? " wc-badge-plain" : ""), title: props.title }, props.children);
}
