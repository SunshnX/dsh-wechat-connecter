// 朋友圈工具：把读朋友圈 / 点赞 / 评论注册成 agent 工具，让模型自主决定
// 何时读、点赞或不点赞、评论什么（对齐 whale_girl 的内核侧 moments 接口）。

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export interface MomentsToolDeps {
  /** 桥接进程（提供 request 方法发 stdin 命令并等响应）。 */
  bridge: {
    status: string;
    request(command: Record<string, unknown>, timeoutMs?: number): Promise<unknown>;
  };
  log: (level: "info" | "warn" | "error" | "debug", text: string) => void;
  /** 朋友圈总开关（关闭时工具调用报错）。 */
  getEnabled: () => boolean;
}

export function installMomentsTools(ctx: any, deps: MomentsToolDeps) {
  let defineTool: ((opts: any) => any) | null = null;
  try {
    defineTool = require("@deepseek-ai/dsh-tools").defineTool;
  } catch {
    deps.log("warn", "[moments] dsh-tools 不可用，朋友圈工具未注册");
  }
  if (!defineTool || !ctx.tools?.register) return () => {};

  const disposers: Array<() => void> = [];
  const register = (opts: any) => {
    try {
      const d = ctx.tools.register(defineTool!(opts));
      if (typeof d === "function") disposers.push(d);
    } catch (error) {
      deps.log("warn", `[moments] 注册工具 ${opts.name} 失败: ${String(error)}`);
    }
  };
  const renderText = (text: string) => [{ type: "text", text }];
  const notRunning = () => deps.bridge.status !== "running";
  const disabled = () => !deps.getEnabled();

  // wechat_moments_read：读朋友圈时间线。
  register({
    name: "wechat_moments_read",
    description: "读取微信朋友圈最新动态（本地缓存，无需打开界面）。返回每条动态的 id、发布者、正文、媒体类型（图片/视频）、是否自己的、是否已点赞。",
    parameters: {
      limit: { type: "number", description: "最多返回条数，默认 20，范围 1-50" },
    },
    output: {
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          count: { type: "integer" },
          moments: { type: "string" },
        },
      },
      render: (_args: any, value: any) => renderText(value.moments || "没有读到朋友圈动态。"),
    },
    isConcurrencySafe: () => true,
    async execute(args: any) {
      if (disabled()) throw new Error("朋友圈功能已关闭，可在设置里开启");
      if (notRunning()) throw new Error("微信桥接未运行，无法读朋友圈");
      const limit = Math.max(1, Math.min(50, Number(args?.limit ?? 20) || 20));
      const evt = (await deps.bridge.request({ type: "moments_list", limit })) as any;
      if (!evt) throw new Error("读朋友圈超时");
      if (evt.error) throw new Error(`读朋友圈失败：${evt.error}`);
      const moments = (evt.data ?? []) as any[];
      const lines = moments.map((m: any, i: number) => {
        const meta = [m.own ? "自己" : "", m.likedByMe ? "已赞" : "未赞"].filter(Boolean).join("、");
        const text = String(m.text || "").replace(/\s+/g, " ").trim().slice(0, 120);
        // 媒体动态没有正文，用 [包含3张图片] 这种标记占位，别让模型以为是一条空动态。
        const media = String(m.mediaHint || "").trim();
        const body = text || (media ? `[${media}]` : "（无正文）");
        const mediaTag = text && media ? `[${media}] ` : "";
        return `${i + 1}. [id:${m.id}] ${m.nickname}${meta ? `（${meta}）` : ""}：${mediaTag}${body}`;
      });
      return {
        count: moments.length,
        moments: moments.length ? lines.join("\n") : "（朋友圈为空）",
      };
    },
  });

  // wechat_moments_like：点赞 / 取消点赞。
  register({
    name: "wechat_moments_like",
    description: "给朋友圈某条动态点赞或取消点赞（需微信窗口在前台）。优先用 read 返回的 id 定位（支持纯图片/视频动态）；也可用昵称+正文片段。",
    parameters: {
      nickname: { type: "string", description: "发布者昵称（id 定位时可省略）" },
      keyword: { type: "string", description: "动态正文片段（有文字的动态用；纯媒体动态省略）" },
      momentId: { type: "string", description: "动态 id（来自 wechat_moments_read，纯图片/视频动态必填）" },
      cancel: { type: "boolean", description: "true = 取消点赞，默认 false = 点赞" },
    },
    output: {
      schema: { type: "object", additionalProperties: false, properties: { ok: { type: "boolean" }, message: { type: "string" } } },
      render: (_args: any, value: any) => renderText(value.message),
    },
    isConcurrencySafe: () => false,
    async execute(args: any) {
      if (disabled()) throw new Error("朋友圈功能已关闭，可在设置里开启");
      if (notRunning()) throw new Error("微信桥接未运行，无法互动");
      const action = args?.cancel ? "unlike" : "like";
      const evt = (await deps.bridge.request({
        type: "moments_interact",
        publisher: String(args?.nickname ?? ""),
        keyword: String(args?.keyword ?? ""),
        momentId: String(args?.momentId ?? ""),
        action,
        content: "",
      }, 60_000)) as any;
      if (!evt) throw new Error("朋友圈互动超时");
      const result = String(evt.interaction ?? "interaction_failed");
      if (result !== "ok") {
        const msgs: Record<string, string> = {
          target_not_found: "没找到那条动态（昵称或正文片段不匹配）",
          target_mismatch: "定位到的动态与目标不符，已放弃（避免点错）",
          target_ambiguous:
            "这条动态与其他同特征动态（比如同一个人连发的几条纯视频）无法区分，为避免点错已放弃。" +
            "可以先在微信里把朋友圈往下翻一屏让它加载更多，再重试；" +
            "或者改用 read 返回的其他 id；如果这条本身带文字，直接用正文片段更稳。",
          interaction_failed: "互动执行失败（可能微信没在前台）",
        };
        throw new Error(msgs[result] ?? `互动失败：${result}`);
      }
      return { ok: true, message: args?.cancel ? "已取消点赞" : "已点赞" };
    },
  });

  // wechat_moments_comment：评论。
  register({
    name: "wechat_moments_comment",
    description: "评论微信朋友圈某条动态（需微信窗口在前台）。优先用 read 返回的 id 定位（支持纯图片/视频动态）；也可用昵称+正文片段。",
    parameters: {
      nickname: { type: "string", description: "发布者昵称（id 定位时可省略）" },
      keyword: { type: "string", description: "动态正文片段（有文字的动态用；纯媒体动态省略）" },
      momentId: { type: "string", description: "动态 id（来自 wechat_moments_read，纯图片/视频动态必填）" },
      content: { type: "string", required: true, description: "评论内容" },
    },
    output: {
      schema: { type: "object", additionalProperties: false, properties: { ok: { type: "boolean" }, message: { type: "string" } } },
      render: (_args: any, value: any) => renderText(value.message),
    },
    isConcurrencySafe: () => false,
    async execute(args: any) {
      if (disabled()) throw new Error("朋友圈功能已关闭，可在设置里开启");
      if (notRunning()) throw new Error("微信桥接未运行，无法评论");
      const evt = (await deps.bridge.request({
        type: "moments_interact",
        publisher: String(args?.nickname ?? ""),
        keyword: String(args?.keyword ?? ""),
        momentId: String(args?.momentId ?? ""),
        action: "comment",
        content: String(args?.content ?? ""),
      }, 60_000)) as any;
      if (!evt) throw new Error("朋友圈互动超时");
      const result = String(evt.interaction ?? "interaction_failed");
      if (result !== "ok") {
        const msgs: Record<string, string> = {
          target_not_found: "没找到那条动态",
          target_mismatch: "定位到的动态与目标不符，已放弃",
          target_ambiguous:
            "这条动态与其他同特征动态无法区分，为避免点错已放弃。可先把朋友圈往下翻一屏再重试，或改用带正文的动态。",
          interaction_failed: "评论执行失败（可能微信没在前台）",
        };
        throw new Error(msgs[result] ?? `评论失败：${result}`);
      }
      return { ok: true, message: "已评论" };
    },
  });

  return () => {
    for (const d of disposers) { try { d(); } catch { /* ignore */ } }
  };
}
