// 角色：人设 / 世界书（列表 + 编辑器）、离线梗库、新建会话的 Agent 预设。

import * as React from "react";
import { Badge, Card, Field, Fold, Notice, ProgressBar, Segmented, SettingRow, h } from "../ui";
import { useWechat } from "../store";

export function PersonaTab() {
  const s = useWechat();
  const cfg = s.config!;
  const [kind, setKind] = React.useState<"persona" | "worldbook">("persona");
  const [name, setName] = React.useState("");
  const [content, setContent] = React.useState("");
  const [editing, setEditing] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [memesNotice, setMemesNotice] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const editorRef = React.useRef<HTMLDetailsElement | null>(null);

  const { refreshLore, refreshPresets } = s;
  React.useEffect(() => { refreshLore(); refreshPresets(); }, [refreshLore, refreshPresets]);

  const label = kind === "persona" ? "人设" : "世界书";
  const items = kind === "persona" ? (s.loreList?.personas ?? []) : (s.loreList?.worldbooks ?? []);

  const switchKind = (k: string) => {
    setKind(k as "persona" | "worldbook");
    setEditing(null);
    setName("");
    setContent("");
    setNotice(null);
    setError(null);
  };

  const startEdit = (n: string) => {
    setEditing(n);
    setName(n);
    setNotice(null);
    setError(null);
    if (editorRef.current) editorRef.current.open = true;
    s.api.loreRead(kind, n)
      .then((r) => setContent(r.content ?? ""))
      .catch(() => setContent(""));
  };

  const resetEditor = () => {
    setEditing(null);
    setName("");
    setContent("");
    setError(null);
  };

  const saveLore = () => {
    const trimmed = name.trim();
    if (!trimmed) { setError("名字不能为空"); return; }
    if (!content.trim()) { setError("内容不能为空"); return; }
    setError(null);
    s.api.loreSave(kind, trimmed, content)
      .then(() => {
        setNotice(`已保存「${trimmed}」到 ${kind === "persona" ? "personas" : "worldbooks"}/`);
        resetEditor();
        refreshLore();
      })
      .catch((err: any) => setError(String(err?.message ?? err ?? "保存失败")));
  };

  const importFile = (e: any) => {
    const file: File | undefined = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      if (!text.trim()) { setError("文件是空的"); return; }
      setContent(text);
      const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const base = file.name.replace(/\.(md|markdown|txt)$/i, "");
      if (!name.trim()) setName((heading || base).slice(0, 40));
      setError(null);
      setNotice(`已导入 ${file.name}（${text.length} 字符），确认无误后点「保存」`);
      if (editorRef.current) editorRef.current.open = true;
    };
    reader.onerror = () => setError("读取文件失败");
    reader.readAsText(file, "utf-8");
  };

  return h(
    "div",
    { className: "wc-pane" },

    // -- 人设 / 世界书 --
    h(
      Card,
      {
        icon: "user",
        title: "角色设定",
        desc: kind === "persona"
          ? "人设作为系统提示词注入微信会话（最高优先级），正文存为独立 .md 文件，可直接编辑、备份、分享。切换后对新会话生效，已有会话重启后生效。"
          : "世界书是世界观 / 地名 / 人物关系的设定集，按关键词触发注入。写法：每个 # 标题开一个条目，标题下写「关键词: 星海, 学院」；不写关键词的条目每轮常驻。",
        actions: h(Segmented, {
          options: [["persona", "人设"], ["worldbook", "世界书"]],
          value: kind,
          onChange: switchKind,
        }),
      },
      items.length === 0
        ? h("p", { className: "wc-hint" }, kind === "persona" ? "还没有人设文件，展开下方「新建 / 编辑」创建或导入 .md。" : "还没有世界书，展开下方「新建 / 编辑」创建。")
        : h(
            "div",
            { className: "wc-list" },
            items.map((item) =>
              h(
                "div",
                { className: "wc-item", key: item.name },
                h(
                  "div",
                  { className: "wc-item-row" },
                  h("span", { className: "wc-inline" },
                    h("span", { className: "wc-item-title" }, item.name),
                    item.active ? h(Badge, { tone: "running" }, "当前") : null,
                    h("span", { className: "wc-mono" },
                      kind === "persona"
                        ? `${(item.size / 1024).toFixed(1)} KB`
                        : `${item.entries ?? 0} 条目 · ${item.keys ?? 0} 关键词`),
                  ),
                  h("span", { className: "wc-actions" },
                    item.active
                      ? h("button", { className: "wc-btn wc-btn-sm", onClick: () => { void s.api.loreSetActive(kind, "").then(refreshLore); } }, "停用")
                      : h("button", { className: "wc-btn wc-btn-sm", onClick: () => { void s.api.loreSetActive(kind, item.name).then(refreshLore); } }, "启用"),
                    h("button", { className: "wc-btn wc-btn-sm", onClick: () => startEdit(item.name) }, "编辑"),
                    h("button", {
                      className: "wc-btn wc-btn-sm wc-btn-danger",
                      onClick: () => { if (window.confirm(`删除${label}「${item.name}」？`)) void s.api.loreDelete(kind, item.name).then(refreshLore); },
                    }, "删除"),
                  ),
                ),
                h("div", { className: "wc-item-preview" }, item.preview || "（空）"),
              ),
            ),
          ),
      h(
        "details",
        { className: "wc-fold", ref: editorRef, open: editing ? true : undefined },
        h("summary", null, editing ? `编辑${label}「${editing}」` : `新建 / 编辑${label}`),
        h(
          "div",
          { className: "wc-fold-body" },
          h(Field, { label: `名称` },
            h("input", {
              className: "wc-input", value: name,
              placeholder: kind === "persona" ? "小鲸" : "星海学院",
              onChange: (e: any) => setName(e.target.value),
            }),
          ),
          h(Field, { label: "内容（Markdown）" },
            h("textarea", {
              className: "wc-textarea",
              style: { minHeight: kind === "worldbook" ? 180 : 260 },
              value: content,
              onChange: (e: any) => setContent(e.target.value),
            }),
          ),
          h(
            "div",
            { className: "wc-actions" },
            h("button", { className: "wc-btn wc-btn-primary", onClick: saveLore }, `保存${label}`),
            h("button", { className: "wc-btn", onClick: () => fileRef.current?.click() }, "导入 .md"),
            h("input", { ref: fileRef, type: "file", accept: ".md,.markdown,.txt,text/markdown,text/plain", style: { display: "none" }, onChange: importFile }),
            editing ? h("button", { className: "wc-btn", onClick: resetEditor }, "取消编辑") : null,
            notice ? h("span", { className: "wc-success" }, notice) : null,
            error ? h("span", { className: "wc-error" }, error) : null,
          ),
        ),
      ),
    ),

    // -- 梗库 --
    h(
      Card,
      { icon: "tag", title: "自动懂梗（离线词库）", desc: "收到消息时先查本地词库，命中的梗把释义拼进本轮上下文，模型无需主动提问。" },
      h(SettingRow, {
        title: "启用自动懂梗",
        desc: s.loreList ? `当前词库 ${s.loreList.memesCount} 条` : "词库状态加载中…",
        checked: cfg.memes?.enabled !== false,
        onChange: (v) => { void s.patch({ memes: { ...cfg.memes, enabled: v } } as any); },
      }),
      h("div", { className: "wc-actions" },
        h("button", {
          className: "wc-btn",
          disabled: s.memesStatus.downloading,
          onClick: () => {
            setMemesNotice(null);
            s.api.downloadMemes()
              .then((r) => { setMemesNotice(r.message); void s.refreshStatus(); })
              .catch((err: any) => setMemesNotice(String(err?.message ?? err ?? "下载失败")));
          },
        }, s.memesStatus.downloading ? "下载中…" : "联网下载离线词库"),
        h("span", { className: "wc-hint" }, "从项目 release 拉完整词库；手工改过或自建的词条会保留，只补缺的。"),
      ),
      s.memesStatus.progress
        ? h(ProgressBar, {
            percent: s.memesStatus.progress.percent,
            phase: s.memesStatus.progress.phase,
            line: s.memesStatus.progress.line,
            done: s.memesStatus.progress.done,
            bad: s.memesStatus.progress.phase === "失败",
          })
        : null,
      memesNotice ? h(Notice, { kind: "info" }, memesNotice) : null,
      h(Fold, { title: "词库文件与格式" },
        h("p", { className: "wc-hint" }, "词库文件：", h("code", { className: "wc-graph-path" }, s.loreList?.dirs?.memes ?? "memes.json")),
        h("p", { className: "wc-hint" }, "键是梗名，值里写 summary（释义）/ aliases（别名）/ usage（怎么接）/ origin（出处）。词条名建议 ≥2 字，单字梗请补别名（如「典」加「典中典 / 太典了」），否则容易误中「字典」这类词。改完下一轮生效。"),
      ),
    ),

    // -- Agent 预设 --
    h(
      Card,
      { icon: "sliders", title: "新建会话的 Agent 预设", desc: "插件自动新建会话时挂载这个 Agent 预设（如「聊天模式」）。只影响之后新建的会话；选「不指定」则不挂任何预设。" },
      s.presetInfo && !s.presetInfo.available
        ? h(Notice, { kind: "info" }, "当前 DSH 没有 agentPresets 服务（需要 0.3.0+），此项不生效。")
        : h(Field, { label: "Agent 预设" },
            h("select", {
              className: "wc-select", value: cfg.agentPreset ?? "",
              onChange: (e: any) => { void s.patch({ agentPreset: e.target.value } as any); },
            },
              h("option", { value: "" }, "不指定（默认）"),
              (s.presetInfo?.presets ?? []).map((p) =>
                h("option", { key: p.id, value: p.id, disabled: p.broken },
                  `${p.name && p.name !== p.id ? `${p.name}（${p.id}）` : p.id}${p.broken ? " [不可用]" : ""}`),
              ),
            ),
          ),
    ),
  );
}
