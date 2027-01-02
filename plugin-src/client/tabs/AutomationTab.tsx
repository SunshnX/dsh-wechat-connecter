// 自动化：主动关心（care）+ 朋友圈（自动读取 / 缓存预览诊断）。

import * as React from "react";
import { Card, Field, Fold, Notice, SettingRow, formatMomentTime, h } from "../ui";
import { useWechat } from "../store";
import type { MomentPreview } from "../api";

export function AutomationTab() {
  const s = useWechat();
  const cfg = s.config!;
  const care = cfg.care;
  const moments = cfg.moments;
  const [careTestPeer, setCareTestPeer] = React.useState("");
  const [preview, setPreview] = React.useState<MomentPreview | null>(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const [previewError, setPreviewError] = React.useState<string | null>(null);

  const setCare = (p: Record<string, any>) => { void s.patch({ care: { ...care, ...p } } as any); };
  const setMoments = (p: Record<string, any>) => { void s.patch({ moments: { ...moments, ...p } } as any); };

  const loadPreview = () => {
    setPreviewError(null);
    setPreviewLoading(true);
    s.api.momentsPreview(10)
      .then((r) => setPreview(r))
      .catch((err: any) => setPreviewError(String(err?.message ?? err ?? "读取失败")))
      .finally(() => setPreviewLoading(false));
  };

  return h(
    "div",
    { className: "wc-pane" },

    // -- 主动关心 --
    h(
      Card,
      { icon: "heart", title: "主动关心", desc: "没事时让模型主动找对方说句话：时机由规则判定，内容由模型自主决定（回复「(跳过)」则不发）。" },
      h(SettingRow, { title: "启用主动关心", checked: care?.enabled ?? false, onChange: (v) => setCare({ enabled: v }) }),
      h(SettingRow, {
        title: "搭话前看一眼朋友圈",
        desc: "触发时读最新一条朋友圈，带发布时间；有配图会一起发给模型。读不到就按原样打招呼",
        checked: care?.readMoments !== false,
        onChange: (v) => setCare({ readMoments: v }),
      }),
      h("div", { className: "wc-grid" },
        h(Field, { label: "时间窗（逗号分隔，如 09:00-23:00）", style: { gridColumn: "span 2" } },
          h("input", {
            className: "wc-input", value: (care?.windows ?? ["09:00-23:00"]).join(","),
            onChange: (e: any) => setCare({ windows: e.target.value.split(/[,，]/).map((x: string) => x.trim()).filter(Boolean) }),
          }),
        ),
        h(Field, { label: "最小间隔（分钟）" },
          h("input", { className: "wc-input", type: "number", min: 1, value: care?.everyMinutes ?? 90, onChange: (e: any) => setCare({ everyMinutes: Math.max(1, Number(e.target.value) || 1) }) }),
        ),
        h(Field, { label: "每日上限" },
          h("input", { className: "wc-input", type: "number", min: 0, value: care?.maxPerDay ?? 6, onChange: (e: any) => setCare({ maxPerDay: Math.max(0, Number(e.target.value) || 0) }) }),
        ),
        h(Field, { label: "对方活跃静默（分钟）" },
          h("input", { className: "wc-input", type: "number", min: 0, value: care?.quietAfterMinutes ?? 20, onChange: (e: any) => setCare({ quietAfterMinutes: Math.max(0, Number(e.target.value) || 0) }) }),
        ),
        h(Field, { label: "轮询间隔（分钟）" },
          h("input", { className: "wc-input", type: "number", min: 1, max: 1440, value: care?.pollMinutes ?? 10, onChange: (e: any) => setCare({ pollMinutes: Math.max(1, Math.min(1440, Number(e.target.value) || 1)) }) }),
        ),
        h(Field, { label: "白名单对端（wxid 或名字，逗号分隔；空 = 所有已绑定对端）", style: { gridColumn: "span 2" } },
          h("input", {
            className: "wc-input", value: (care?.targets ?? []).join(","),
            onChange: (e: any) => setCare({ targets: e.target.value.split(/[,，]/).map((x: string) => x.trim()).filter(Boolean) }),
          }),
        ),
      ),
      h("p", { className: "wc-hint" }, `每 ${care?.pollMinutes ?? 10} 分钟轮询一次：时间窗内、距上次超过间隔、未超每日上限、对方不在静默期时才会触发一次。`),
      h("div", { className: "wc-divider" }),
      h("div", { className: "wc-row", style: { alignItems: "flex-end" } },
        h(Field, { label: "测试一次（绕过频率/时间窗，不计入上限）", style: { flex: "1 1 260px" } },
          h("input", {
            className: "wc-input", placeholder: "测试对端 wxid（留空 = 第一个绑定对端）", value: careTestPeer, spellCheck: false,
            onChange: (e: any) => setCareTestPeer(e.target.value),
          }),
        ),
        h("button", { className: "wc-btn wc-btn-primary", disabled: s.busy, onClick: () => s.run(() => s.api.careTest(careTestPeer.trim())) }, "测试一次"),
      ),
      s.notice ? h(Notice, { kind: s.notice.kind }, s.notice.text) : null,
    ),

    // -- 朋友圈 --
    h(
      Card,
      { icon: "camera", title: "朋友圈", desc: "读取本地缓存的时间线；提供 wechat_moments_read / wechat_moments_comment 两个工具，模型可在对话里按需调用。" },
      h(SettingRow, { title: "启用朋友圈功能", desc: "总开关：关闭后朋友圈工具与自动循环都不生效", checked: moments?.enabled ?? true, onChange: (v) => setMoments({ enabled: v }) }),
      h(SettingRow, { title: "自动读取", desc: "定时读朋友圈，把新动态喂给模型，由其自主决定要不要评论", checked: moments?.autoRead ?? false, onChange: (v) => setMoments({ autoRead: v }) }),
      h("div", { className: "wc-grid" },
        h(Field, { label: "自动读取间隔（分钟）" },
          h("input", { className: "wc-input", type: "number", min: 5, value: moments?.readIntervalMin ?? 30, onChange: (e: any) => setMoments({ readIntervalMin: Math.max(5, Number(e.target.value) || 5) }) }),
        ),
      ),
      h(
        Fold,
        { title: "缓存预览（诊断）", desc: "看看插件从微信本地库里读到了什么；排查「纯图/纯视频识别不出来」时先看这里——若原始字段里没有 images/videos，说明这个 wechatauto 版本换了字段名。" },
        h("div", { className: "wc-actions" },
          h("button", { className: "wc-btn wc-btn-sm", disabled: previewLoading, onClick: loadPreview }, previewLoading ? "读取中…" : "读取缓存"),
          previewError ? h("span", { className: "wc-error" }, previewError) : null,
        ),
        preview
          ? h(
              "div",
              { className: "wc-list" },
              h("p", { className: "wc-hint" },
                `本地库共 ${preview.total} 条，下面是最新 ${preview.items.length} 条。` +
                (preview.fields.length ? `原始字段：${preview.fields.join(", ")}` : "")),
              preview.items.length === 0
                ? h("p", { className: "wc-hint" }, "没读到任何动态（本地缓存为空，或在微信里还没加载过朋友圈）。")
                : preview.items.map((m) =>
                    h(
                      "div",
                      { className: "wc-item", key: m.id || m.nickname + m.create_time },
                      h("div", { className: "wc-item-row" },
                        h("span", { className: "wc-inline" },
                          h("span", { className: "wc-item-title" }, m.nickname || "（无昵称）"),
                          m.own ? h("span", { className: "wc-badge wc-badge-info" }, "自己") : null,
                          h("span", { className: "wc-mono" }, formatMomentTime(m.create_time)),
                        ),
                      ),
                      h("div", { className: "wc-item-preview" },
                        (m.text || "").trim() ? (m.text || "").replace(/\s+/g, " ").slice(0, 90) : (m.mediaHint ? `[${m.mediaHint}]` : "（无正文）")),
                      h("div", { className: "wc-mono" }, `id:${m.id || "—"} · 图 ${m.imageCount} · 视频 ${m.videoCount}${m.mediaHint ? ` · ${m.mediaHint}` : ""}`),
                    ),
                  ),
            )
          : null,
      ),
    ),
  );
}
