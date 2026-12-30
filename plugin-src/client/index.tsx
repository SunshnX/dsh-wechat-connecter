// Browser half — client entry (ModuleLoader bundle).
//
// Registers:
//   1. A settings section "dsh-wechat-connecter" (settings modal).
//   2. A sidebar quick entry + matching main panel (the same management page),
//      so users can open the plugin settings from the home sidebar directly.

import * as React from "react";
import { Api } from "./api";
import { WechatPanel } from "./panels";

const h = React.createElement;

/** Shared id of the sidebar entry and the main panel it opens. */
const PANEL_ID = "wechat-connecter";
const LOCALE_NS = "dshWechatConnecter";

export const inject = ["slots", "connection", "locale"];

/** Sidebar glyph: a simple chat bubble in the sidebar's line-icon style. */
function WechatSidebarIcon(props: any) {
  const size = typeof props?.size === "number" ? props.size : 16;
  return h(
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
      "aria-hidden": "true",
    },
    h("path", { d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" }),
    h("circle", { cx: 8.5, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
    h("circle", { cx: 12, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
    h("circle", { cx: 15.5, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
  );
}

export function apply(ctx: any) {
  const api = new Api(ctx.connection);

  try {
    ctx.locale?.register?.(LOCALE_NS, {
      zh: { title: "wechat-connecter", panel: "微信连接器" },
      en: { title: "wechat-connecter", panel: "WeChat Connecter" },
    });
  } catch {
    /* locale registration is best-effort */
  }
  const t = (key: string, fallback: string) => {
    try {
      return ctx.locale?.bind?.(LOCALE_NS)?.(key) || fallback;
    } catch {
      return fallback;
    }
  };

  // 1) Settings modal section (kept: Settings → wechat-connecter).
  ctx.slots.inject("settings.section", () => {
    const unregister = ctx.slots.register(
      {
        name: "settings.section",
        id: "dsh-wechat-connecter",
        order: 30,
        label: () => "wechat-connecter",
        locale: LOCALE_NS,
      },
      () => h(WechatPanel, { api }),
    );
    return () => unregister();
  });

  // 2) Sidebar quick entry: a global panel in the main column showing the
  //    same management page. Clicking the sidebar row selects PANEL_ID.
  ctx.slots.inject("main", () => {
    const unregister = ctx.slots.register(
      {
        name: "main",
        key: PANEL_ID,
        locale: LOCALE_NS,
      },
      () => h("div", { className: "wc-mainPanel" }, h(WechatPanel, { api })),
    );
    return () => unregister();
  });

  ctx.slots.inject("sidebar.panellist", () => {
    const unregister = ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL_ID,
        order: 20,
        label: () => t("panel", "微信连接器"),
        locale: LOCALE_NS,
      },
      WechatSidebarIcon,
    );
    return () => unregister();
  });
}
