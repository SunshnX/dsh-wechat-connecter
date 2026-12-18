// 图片内容块格式的回归测试。
//
// 事故：DSH 0.3 的 UserMessage 图片块必须是 `{ type:"image", attachment: ImageAttachmentRef }`，
// 即先经 ctx.attachments.saveImages() 存成持久化附件。之前直接塞
// `{ type:"image", mediaType, data }`（内嵌 base64），DSH 不识别、降级成
// `@long-text:"{...}"` 文本，模型收到巨型 base64 后底层传输失败
// （DeepSeek Messages transport failed）。此测试钉住正确格式，防止回退。

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const host = readFileSync(new URL("../plugin-src/host/index.ts", import.meta.url), "utf8");

test("图片经 attachments.saveImages 存成附件引用", () => {
  assert.ok(/ctx\.get\?\.\("attachments"\)/.test(host), "应通过 ctx.get('attachments') 取附件服务");
  assert.ok(/saveImages\(\[/.test(host), "应调用 saveImages 持久化图片");
  assert.ok(/data:\s*new Uint8Array\(/.test(host), "saveImages 输入应为 Uint8Array 字节");
});

test("内容块使用 attachment 引用，不再内嵌 base64", () => {
  assert.ok(/\{\s*type:\s*["']image["']\s*,\s*attachment:\s*ref\s*\}/.test(host),
    "应构造 { type: 'image', attachment: ref } 块");
  // 旧的非法格式不能再出现：type:'image' 同块里带 mediaType/data。
  const bad = /type:\s*["']image["']\s*,\s*mediaType:\s*[^,]+,\s*data:/;
  assert.equal(bad.test(host), false, "不应再直接把 mediaType/data 塞进 image 内容块");
});

test("入站图片与朋友圈图片都走附件化", () => {
  // toImageBlock 应在两处被调用：入站消息与主动搭话朋友圈。
  const calls = (host.match(/toImageBlock\(/g) || []).length;
  assert.ok(calls >= 3, `toImageBlock 调用次数应 >=3（定义+入站+朋友圈），实际 ${calls}`);
});
