// 设计系统：主题令牌 + CSS + 基础组件（Icon / Card / Fold / Switch / SettingRow / Segmented / Field / Notice / Progress / Badge）。
// 所有页面只通过这里的组件和 token 拼装，改视觉只动这个文件。
//
// 主题策略：颜色优先跟随宿主 --dsw-alias-* 变量（亮暗自动切换）；本文件的
// data-wc-theme="dark" 令牌块兜底（宿主无变量时用），并通过 useWcTheme()
// 读取宿主背景亮度动态设置。

import * as React from "react";

export const h = React.createElement;

export const CSS = `
/* ---------- 令牌（亮色为默认；宿主变量存在时优先） ---------- */
.wc-root{
  --wc-accent:#07c160;
  --wc-accent-hover:#06ad56;
  --wc-accent-active:#059c4e;
  --wc-accent-ring:rgba(7,193,96,.22);
  --wc-accent-soft:rgba(7,193,96,.10);
  --wc-ok-text:#067d45;
  --wc-danger:#e5484d;
  --wc-label:var(--dsw-alias-label-primary,#1f2329);
  --wc-label-2:var(--dsw-alias-label-secondary,rgba(31,35,41,.66));
  --wc-label-3:var(--dsw-alias-label-tertiary,rgba(31,35,41,.45));
  --wc-border:var(--dsw-alias-border-l2,rgba(9,30,66,.13));
  --wc-border-soft:var(--dsw-alias-border-l1,rgba(9,30,66,.08));
  --wc-card-bg:var(--dsw-alias-bg-layer-1,#ffffff);
  --wc-inset-bg:var(--dsw-alias-bg-layer-2,rgba(9,30,66,.035));
  --wc-inset-bg-2:var(--dsw-alias-bg-layer-3,rgba(9,30,66,.06));
  --wc-hover-bg:var(--dsw-alias-bg-layer-3,rgba(9,30,66,.05));
  --wc-active-bg:var(--dsw-alias-bg-layer-1,#ffffff);
  --wc-card-shadow:0 1px 2px rgba(9,30,66,.05),0 3px 14px rgba(9,30,66,.06);
  --wc-btn-shadow:0 1px 1.5px rgba(9,30,66,.10);
  --wc-float-shadow:0 1px 3px rgba(9,30,66,.10),0 4px 14px rgba(9,30,66,.08);
}
.wc-root[data-wc-theme="dark"]{
  --wc-ok-text:#3ddc84;
  --wc-label:#e8eaed;
  --wc-label-2:rgba(232,234,237,.72);
  --wc-label-3:rgba(232,234,237,.46);
  --wc-border:rgba(255,255,255,.13);
  --wc-border-soft:rgba(255,255,255,.08);
  --wc-card-bg:rgba(255,255,255,.045);
  --wc-inset-bg:rgba(255,255,255,.045);
  --wc-inset-bg-2:rgba(255,255,255,.08);
  --wc-hover-bg:rgba(255,255,255,.08);
  --wc-active-bg:rgba(255,255,255,.15);
  --wc-card-shadow:0 1px 2px rgba(0,0,0,.28),0 3px 14px rgba(0,0,0,.22);
  --wc-btn-shadow:none;
  --wc-float-shadow:0 2px 10px rgba(0,0,0,.35);
}

/* ---------- 布局 ---------- */
.wc-mainPanel{box-sizing:border-box;height:100%;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:28px clamp(20px,4vw,48px) 56px}
.wc-mainPanel>*{width:100%;max-width:960px}
.wc-root{display:flex;flex-direction:column;gap:16px;font-size:13px;line-height:1.5;color:var(--wc-label);width:100%;max-width:800px;margin:0 auto}
.wc-root *{box-sizing:border-box;min-width:0}
.wc-root button,.wc-root input,.wc-root select,.wc-root textarea{font-family:inherit}
.wc-pane{display:flex;flex-direction:column;gap:16px}

/* ---------- 顶栏 ---------- */
.wc-header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:16px 20px;border:1px solid var(--wc-border-soft);border-radius:14px;background:var(--wc-card-bg);box-shadow:var(--wc-card-shadow)}
.wc-brand{display:flex;align-items:center;gap:12px;min-width:0}
.wc-brand-mark{width:38px;height:38px;border-radius:11px;flex-shrink:0;background:linear-gradient(150deg,#1fdf7c,#07c160 55%,#059c4e);display:inline-flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 3px 10px rgba(7,193,96,.35),inset 0 1px 0 rgba(255,255,255,.25)}
.wc-brand-title-wrap{display:flex;flex-direction:column;gap:2px;min-width:0}
.wc-brand-title{font-size:17px;font-weight:700;letter-spacing:-.01em;line-height:1.3}
.wc-brand-sub{font-size:12px;color:var(--wc-label-3);line-height:1.45}
.wc-header-side{display:flex;align-items:center;gap:10px;flex-wrap:wrap}

/* ---------- 导航（一段式分段控件；高特异性选择器防宿主全局样式污染） ---------- */
.wc-nav{display:flex;align-items:stretch;gap:3px;padding:4px;border:1px solid var(--wc-border-soft);border-radius:12px;background:var(--wc-card-bg);box-shadow:var(--wc-card-shadow);position:sticky;top:8px;z-index:30;overflow-x:auto}
.wc-root button.wc-nav-item{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;border:0;background:transparent;color:var(--wc-label-2);font-size:13px;font-weight:500;padding:0 14px;border-radius:9px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background .15s,color .15s}
.wc-root button.wc-nav-item:hover{color:var(--wc-label);background:var(--wc-hover-bg)}
.wc-root button.wc-nav-item-active,.wc-root button.wc-nav-item-active:hover{background:var(--wc-active-bg);color:var(--wc-label);font-weight:600;box-shadow:var(--wc-float-shadow),inset 0 0 0 1px var(--wc-border-soft)}
.wc-nav-item svg{color:var(--wc-label-3);flex-shrink:0}
.wc-nav-item:hover svg{color:var(--wc-label-2)}
.wc-root button.wc-nav-item-active svg,.wc-root button.wc-nav-item-active:hover svg{color:var(--wc-accent)}
.wc-nav-item-active svg{color:var(--wc-accent)}

/* ---------- 卡片 ---------- */
.wc-card{display:flex;flex-direction:column;gap:14px;padding:18px 20px;border:1px solid var(--wc-border-soft);border-radius:14px;background:var(--wc-card-bg);box-shadow:var(--wc-card-shadow)}
.wc-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.wc-card-title-wrap{display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto}
.wc-card-icon{width:27px;height:27px;border-radius:8px;background:var(--wc-accent-soft);color:var(--wc-ok-text);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.wc-card-title{font-size:14px;font-weight:650;line-height:1.4;margin:0}
.wc-card-desc{font-size:12px;color:var(--wc-label-3);line-height:1.6;margin:3px 0 0}
.wc-section{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border:1px solid var(--wc-border-soft);border-radius:11px;background:var(--wc-inset-bg)}
.wc-divider{height:1px;background:var(--wc-border-soft);margin:2px 0}
.wc-hint{font-size:12px;color:var(--wc-label-3);margin:0;line-height:1.65}
.wc-error{font-size:12px;color:var(--wc-danger);margin:0;line-height:1.6}
.wc-success{font-size:12px;color:var(--wc-ok-text);margin:0;line-height:1.6}
.wc-label{font-size:12px;font-weight:600;color:var(--wc-label-2)}
.wc-mono{font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:11px;color:var(--wc-label-3);word-break:break-all}
.wc-key-state{margin-left:8px;font-size:11px;font-weight:400;color:var(--wc-label-3);font-family:ui-monospace,Consolas,monospace}

/* ---------- 按钮 ---------- */
.wc-root button.wc-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 14px;border:1px solid var(--wc-border);background:var(--wc-card-bg);color:var(--wc-label);border-radius:10px;font-size:12.5px;font-weight:500;line-height:1.35;cursor:pointer;white-space:nowrap;box-shadow:var(--wc-btn-shadow);transition:background .15s,border-color .15s,box-shadow .15s,transform .06s}
.wc-root button.wc-btn:hover:not(:disabled){background:var(--wc-hover-bg);border-color:var(--wc-border)}
.wc-root button.wc-btn:active:not(:disabled){transform:translateY(.5px)}
.wc-root button.wc-btn:disabled{opacity:.42;cursor:default;box-shadow:none}
.wc-root button.wc-btn:focus-visible{outline:none;border-color:var(--wc-accent);box-shadow:0 0 0 3px var(--wc-accent-ring)}
.wc-root button.wc-btn-primary{border-color:transparent;background:var(--wc-accent);color:#fff;box-shadow:0 1px 2px rgba(7,193,96,.35),inset 0 1px 0 rgba(255,255,255,.20)}
.wc-root button.wc-btn-primary:hover:not(:disabled){background:var(--wc-accent-hover);border-color:transparent}
.wc-root button.wc-btn-primary:active:not(:disabled){background:var(--wc-accent-active)}
.wc-root button.wc-btn-danger{border-color:transparent;background:transparent;color:var(--wc-label-3);padding:0 9px;box-shadow:none}
.wc-root button.wc-btn-danger:hover:not(:disabled){color:var(--wc-danger);background:rgba(229,72,77,.08);border-color:transparent}
.wc-root button.wc-btn-sm{height:26px;padding:0 10px;font-size:12px;border-radius:8px}
.wc-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-row{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap}
.wc-inline{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap}
.wc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px 12px}

/* ---------- 表单 ---------- */
.wc-field{display:flex;flex-direction:column;gap:6px;flex:1;min-width:150px}
.wc-root .wc-input,.wc-root .wc-select,.wc-root .wc-textarea{width:100%;border:1px solid var(--wc-border);background:var(--wc-inset-bg);color:var(--wc-label);border-radius:10px;padding:6px 12px;font-size:13px;line-height:1.5;transition:border-color .15s,box-shadow .15s}
.wc-root .wc-input::placeholder,.wc-root .wc-textarea::placeholder{color:var(--wc-label-3);opacity:.8}
.wc-root .wc-input:focus,.wc-root .wc-select:focus,.wc-root .wc-textarea:focus{outline:none;border-color:var(--wc-accent);box-shadow:0 0 0 3px var(--wc-accent-ring)}
.wc-root .wc-select{appearance:none;cursor:pointer;padding-right:30px;background-image:linear-gradient(45deg,transparent 50%,var(--wc-label-3) 50%),linear-gradient(135deg,var(--wc-label-3) 50%,transparent 50%);background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
.wc-textarea{min-height:200px;resize:vertical;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.7}
.wc-input-group{display:flex;align-items:center;gap:8px;width:100%}
.wc-input-group>.wc-input{flex:1 1 auto}
.wc-input-group>.wc-btn{flex:0 0 auto}

/* ---------- 开关 ---------- */
.wc-switch{position:relative;display:inline-block;width:40px;height:22px;flex-shrink:0;cursor:pointer}
.wc-switch input{opacity:0;width:0;height:0}
.wc-slider{position:absolute;inset:0;background:var(--wc-inset-bg-2);border:1px solid var(--wc-border);border-radius:999px;transition:.2s}
.wc-slider::before{content:"";position:absolute;height:16px;width:16px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.25),0 0 0 .5px rgba(9,30,66,.06)}
.wc-root .wc-switch input:checked + .wc-slider{background:var(--wc-accent);border-color:transparent}
.wc-root .wc-switch input:checked + .wc-slider::before{transform:translateX(18px)}
.wc-root .wc-switch input:focus-visible + .wc-slider{box-shadow:0 0 0 3px var(--wc-accent-ring)}
.wc-switch-disabled{cursor:not-allowed;filter:grayscale(.6);opacity:.6}
.wc-setting{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:9px 0}
.wc-setting + .wc-setting{border-top:1px solid var(--wc-border-soft)}
.wc-setting-disabled{opacity:.55}
.wc-setting-info{display:flex;flex-direction:column;gap:2px;min-width:0}
.wc-setting-title{font-size:13px;line-height:1.5}
.wc-setting-desc{font-size:11.5px;color:var(--wc-label-3);line-height:1.55}

/* ---------- 分段 ---------- */
.wc-seg{display:inline-flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--wc-border-soft);border-radius:10px;background:var(--wc-inset-bg)}
.wc-root button.wc-seg-item{padding:5px 12px;font-size:12px;border:0;background:transparent;color:var(--wc-label-2);border-radius:7px;cursor:pointer;transition:all .15s;white-space:nowrap}
.wc-root button.wc-seg-item:hover:not(:disabled){color:var(--wc-label)}
.wc-root button.wc-seg-item:disabled{opacity:.5;cursor:default}
.wc-root button.wc-seg-active{background:var(--wc-active-bg);color:var(--wc-label);font-weight:600;box-shadow:var(--wc-btn-shadow),inset 0 0 0 1px var(--wc-border-soft)}

/* ---------- 折叠（高级设置） ---------- */
.wc-fold{border-top:1px solid var(--wc-border-soft);padding-top:12px;margin-top:2px}
.wc-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:550;color:var(--wc-label-2);user-select:none}
.wc-fold>summary::-webkit-details-marker{display:none}
.wc-fold-chevron{display:inline-flex;transition:transform .18s;color:var(--wc-label-3)}
.wc-fold[open]>summary .wc-fold-chevron{transform:rotate(90deg);color:var(--wc-accent)}
.wc-fold-foldtag{margin-left:auto;font-size:11px;font-weight:400;color:var(--wc-label-3);padding:2px 8px;border:1px solid var(--wc-border-soft);border-radius:6px}
.wc-fold>summary:hover{color:var(--wc-label)}
.wc-fold-body{display:flex;flex-direction:column;gap:10px;padding-top:12px}
.wc-fold-desc{font-size:11.5px;color:var(--wc-label-3);line-height:1.6;margin:0}

/* ---------- 徽标 / 提示 ---------- */
.wc-badge{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:500;padding:2.5px 10px;border-radius:999px;line-height:1.6;background:var(--wc-inset-bg-2);color:var(--wc-label-2);white-space:nowrap}
.wc-badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex-shrink:0}
.wc-badge-plain::before{display:none}
.wc-badge-stopped{color:var(--wc-label-3);background:var(--wc-inset-bg-2)}
.wc-badge-starting{color:#3b82d6;background:rgba(59,130,214,.12)}
.wc-badge-running{color:var(--wc-ok-text);background:var(--wc-accent-soft)}
.wc-badge-running::before{animation:wc-pulse 2.2s ease-out infinite}
@keyframes wc-pulse{0%{box-shadow:0 0 0 0 rgba(7,193,96,.45)}70%{box-shadow:0 0 0 6px rgba(7,193,96,0)}100%{box-shadow:0 0 0 0 rgba(7,193,96,0)}}
.wc-badge-error{color:var(--wc-danger);background:rgba(229,72,77,.10)}
.wc-badge-info{color:#3b82d6;background:rgba(59,130,214,.12)}
.wc-notice{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.6;padding:9px 12px;border-radius:10px;margin:0}
.wc-notice-info{background:rgba(59,130,214,.08);color:var(--wc-label-2);border:1px solid rgba(59,130,214,.20)}
.wc-notice-success{background:var(--wc-accent-soft);color:var(--wc-ok-text);border:1px solid rgba(7,193,96,.25)}
.wc-notice-error{background:rgba(229,72,77,.07);color:var(--wc-danger);border:1px solid rgba(229,72,77,.22)}
.wc-notice-warn{background:rgba(210,153,34,.09);color:#b57e14;border:1px solid rgba(210,153,34,.24)}
.wc-root[data-wc-theme="dark"] .wc-notice-warn{color:#d29922}

/* ---------- 列表项 ---------- */
.wc-list{display:flex;flex-direction:column;gap:8px}
.wc-item{display:flex;flex-direction:column;gap:6px;padding:11px 13px;border:1px solid var(--wc-border-soft);border-radius:11px;background:var(--wc-inset-bg)}
.wc-item-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.wc-item-title{font-size:12.5px;font-weight:600}
.wc-item-meta{font-size:11px;color:var(--wc-label-3);font-family:ui-monospace,"SF Mono",Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.wc-item-preview{font-size:11.5px;color:var(--wc-label-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- 进度 ---------- */
.wc-progress-wrap{display:flex;flex-direction:column;gap:6px}
.wc-progress-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px;color:var(--wc-label-2)}
.wc-progress-pct{font-variant-numeric:tabular-nums;font-weight:600;color:var(--wc-label)}
.wc-progress-track{height:6px;border-radius:999px;background:var(--wc-inset-bg-2);overflow:hidden;position:relative}
.wc-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#10d269,#07c160);transition:width .25s ease}
.wc-progress-ok{background:linear-gradient(90deg,#10d269,#07c160)}
.wc-progress-bad{background:linear-gradient(90deg,#e5484d,#f0705f)}
.wc-progress-indeterminate{width:35%!important;animation:wc-indeterminate 1.1s ease-in-out infinite}
@keyframes wc-indeterminate{0%{transform:translateX(-100%)}100%{transform:translateX(320%)}}
.wc-progress-line{font-size:11px;color:var(--wc-label-3);font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- 日志 ---------- */
.wc-log{border:1px solid var(--wc-border);background:#0d1117;color:#c9d1d9;border-radius:12px;padding:12px 14px;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.65;height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all}
.wc-log-line{display:block;color:#c9d1d9}
.wc-log-time{color:#6e7681;margin-right:8px}
.wc-log .error{color:#ff7b72}
.wc-log .warn{color:#d29922}
.wc-autoscroll{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--wc-label-2);cursor:pointer;user-select:none}

/* ---------- 链接 ---------- */
.wc-link{color:var(--wc-ok-text);text-decoration:none;border-bottom:1px dashed rgba(7,193,96,.45);word-break:break-all}
.wc-link:hover{border-bottom-style:solid}

/* ---------- 3D 图谱（graph3d.tsx 依赖，勿改名） ---------- */
.wc-graph{display:flex;flex-direction:column;border-radius:12px;background:radial-gradient(circle at 50% 45%,rgba(76,139,245,.12),rgba(0,0,0,.20));overflow:hidden;position:relative}
.wc-graph-legend{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;font-size:11px;color:var(--wc-label-3);border-top:1px solid rgba(255,255,255,.06)}
.wc-graph-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:middle}
.wc-graph-wrap{display:flex;flex-direction:column;gap:8px}
.wc-graph-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wc-graph-search{flex:1;min-width:140px;background:rgba(255,255,255,.04);border:1px solid var(--wc-border);border-radius:8px;padding:6px 10px;font-size:12px;color:var(--wc-label);outline:none}
.wc-graph-search:focus{border-color:rgba(90,162,255,.5)}
.wc-graph-stats{font-size:11px;color:var(--wc-label-3);white-space:nowrap}
.wc-legend-item{display:inline-flex;align-items:center;border:0;background:transparent;color:inherit;font:inherit;font-size:11px;padding:2px 6px;border-radius:6px;cursor:pointer}
.wc-legend-item:hover{background:rgba(255,255,255,.06)}
.wc-legend-off{opacity:.35;text-decoration:line-through}
.wc-graph-detail{border:1px solid var(--wc-border);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:rgba(255,255,255,.03)}
.wc-graph-detail-head{display:flex;align-items:center;gap:8px;font-size:12px}
.wc-graph-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0}
.wc-graph-detail-kind{font-size:11px;color:var(--wc-label-3);padding:1px 6px;border-radius:5px;background:rgba(255,255,255,.07)}
.wc-graph-detail-body{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:11px;color:var(--wc-label-2)}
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

// ---------------------------------------------------------------------------
// 主题探测：读宿主背景变量亮度 → 设置 data-wc-theme（暗色兜底令牌依赖它）
// ---------------------------------------------------------------------------
function parseColorLuminance(raw: string): number | null {
  const v = String(raw || "").trim().toLowerCase();
  try {
    if (v.startsWith("#")) {
      const hex = v.slice(1);
      const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex.slice(0, 6);
      if (full.length !== 6 || /[^0-9a-f]/.test(full)) return null;
      const r = parseInt(full.slice(0, 2), 16) / 255;
      const g = parseInt(full.slice(2, 4), 16) / 255;
      const b = parseInt(full.slice(4, 6), 16) / 255;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const m = v.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
    if (m) {
      const r = Math.min(1, Number(m[1]) / 255);
      const g = Math.min(1, Number(m[2]) / 255);
      const b = Math.min(1, Number(m[3]) / 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
  } catch { /* ignore */ }
  return null;
}

function readHostTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  try {
    const cs = getComputedStyle(document.documentElement);
    for (const name of ["--dsw-alias-bg-layer-1", "--dsw-alias-bg-primary", "--dsw-alias-bg-base", "--dsw-alias-bg-page"]) {
      const v = cs.getPropertyValue(name);
      if (v) {
        const lum = parseColorLuminance(v);
        if (lum != null) return lum < 0.5 ? "dark" : "light";
      }
    }
  } catch { /* ignore */ }
  try {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  } catch { /* ignore */ }
  return "light";
}

export function useWcTheme(): "light" | "dark" {
  const [theme, setTheme] = React.useState<"light" | "dark">(() => readHostTheme());
  React.useEffect(() => {
    const update = () => setTheme(readHostTheme());
    update();
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
      mq?.addEventListener?.("change", update);
    } catch { /* ignore */ }
    const timer = setInterval(update, 2000);
    let mo: MutationObserver | null = null;
    try {
      mo = new MutationObserver(update);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
      if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    } catch { /* ignore */ }
    return () => {
      clearInterval(timer);
      try { mq?.removeEventListener?.("change", update); } catch { /* ignore */ }
      try { mo?.disconnect(); } catch { /* ignore */ }
    };
  }, []);
  return theme;
}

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
// 图标（内联 SVG 线性图标，统一 1.8 描边，无外部依赖）
// ---------------------------------------------------------------------------
const ICONS: Record<string, string> = {
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  share2: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  messageSquare: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  chevronRight: '<polyline points="9 18 15 12 9 6"/>',
};

export function Icon(props: { name: string; size?: number; strokeWidth?: number }) {
  const inner = ICONS[props.name] ?? "";
  return h("svg", {
    width: props.size ?? 15,
    height: props.size ?? 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: props.strokeWidth ?? 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    dangerouslySetInnerHTML: { __html: inner },
  });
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

/** 卡片：标题（可选图标 chip）+ 说明 + 右侧操作区 + 内容 */
export function Card(props: { title?: string; desc?: string; icon?: string; actions?: any; children?: any; className?: string }) {
  return h(
    "section",
    { className: "wc-card" + (props.className ? " " + props.className : "") },
    props.title || props.actions
      ? h(
          "div",
          { className: "wc-card-head" },
          h(
            "div",
            { className: "wc-card-title-wrap" },
            props.icon ? h("span", { className: "wc-card-icon" }, h(Icon, { name: props.icon, size: 15 })) : null,
            h(
              "div",
              null,
              props.title ? h("h3", { className: "wc-card-title" }, props.title) : null,
              typeof props.desc === "string" && props.desc
                ? h("p", { className: "wc-card-desc" }, props.desc)
                : props.desc ?? null,
            ),
          ),
          props.actions ? h("div", { className: "wc-actions" }, props.actions) : null,
        )
      : null,
    props.children,
  );
}

/** 折叠区块：折叠态只显示标题，适合「高级设置」类低频项。 */
export function Fold(props: { title: string; desc?: string; defaultOpen?: boolean; children?: any }) {
  const [open, setOpen] = React.useState(Boolean(props.defaultOpen));
  return h(
    "details",
    {
      className: "wc-fold",
      open: open || undefined,
      onToggle: (e: any) => {
        const next = Boolean(e?.target?.open);
        if (next !== open) setOpen(next);
      },
    },
    h(
      "summary",
      null,
      h("span", { className: "wc-fold-chevron" }, h(Icon, { name: "chevronRight", size: 13, strokeWidth: 2 })),
      props.title,
      h("span", { className: "wc-fold-foldtag" }, open ? "收起" : "展开"),
    ),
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
