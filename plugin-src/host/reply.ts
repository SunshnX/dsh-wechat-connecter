// Reply-trigger judgment and humanization (bubble splitting, punctuation
// trimming, anti-parroting de-duplication).

import type { HumanizeConfig, WechatConnecterConfig } from "./config";

export interface InboundMeta {
  peerType: "contact" | "group";
  content: string;
  isAt: boolean;
  botName: string;
  /** Whether the bot has recently replied in this group (for topic continuation). */
  botParticipatedRecently?: boolean;
}

/** Decide whether the bot should reply to an inbound message. */
export function shouldReply(config: WechatConnecterConfig, meta: InboundMeta): boolean {
  if (meta.peerType === "group") {
    if (!config.group.enabled) return false;
    const named =
      meta.isAt ||
      (meta.botName && meta.content.includes(meta.botName)) ||
      config.group.triggerWords.some((word) => word && meta.content.includes(word));
    if (named) return true;
    // Topic continuation: only when the bot already took part in the chat.
    if (config.group.topicContinuation && meta.botParticipatedRecently) return true;
    return false;
  }
  // Private chat.
  if (!config.private.enabled) return false;
  if (config.private.replyStrategy === "mention") {
    const named =
      (meta.botName && meta.content.includes(meta.botName)) ||
      config.private.triggerWords.some((word) => word && meta.content.includes(word));
    return named;
  }
  return true;
}

const SENTENCE_END = /[。！？!?…~～\n]+/;

/** Trim trailing periods (句号) from a bubble — keep all other punctuation. */
export function stripTrailingPunct(text: string): string {
  return text.replace(/[。.]+$/u, "");
}

function isOpenPunct(ch: string): boolean {
  return "（(【[《“\"‘'「『".includes(ch);
}

function isClosePunct(ch: string): boolean {
  return "）)】]》”\"’'」』".includes(ch);
}

/** 省略号/波浪号这类「连续相同标点」：算一个整体，别把「……」切成「…」「…」。 */
const ELLIPSIS_RUN = /[.…~～]/;

function isPunctChar(ch: string): boolean {
  return /[，,、;；。！？!?…~～.：:、“”‘’'"（）()【】\[\]《》]/.test(ch) && !/[0-9a-zA-Z]/.test(ch);
}

/**
 * 最后手段硬换行：优先断在空白，其次断在标点前后；但**绝不在连续相同标点
 * 中间切**（例如「……」“......”“===”）。找不到安全断点才按 max 硬切。
 */
function hardWrap(text: string, max: number): string[] {
  const out: string[] = [];
  let i = 0;
  const len = text.length;
  while (i < len) {
    if (len - i <= max) {
      out.push(text.slice(i));
      break;
    }
    const cut = i + max;
    let bestSpace = -1;
    let bestPunct = -1;
    for (let j = cut; j > i; j--) {
      const prev = text[j - 1];
      const next = text[j];
      // 连续相同标点中间不切。
      if (prev === next && isPunctChar(prev)) continue;
      if (/\s/.test(prev) || /\s/.test(next)) {
        bestSpace = j;
        break;
      }
      if ((isPunctChar(prev) || isPunctChar(next)) && bestPunct < 0) bestPunct = j;
    }
    let end = cut;
    if (bestSpace > 0) end = bestSpace;
    else if (bestPunct > 0) end = bestPunct;
    out.push(text.slice(i, end));
    i = end;
  }
  return out;
}

/**
 * Split a long reply into short bubbles.
 *
 * Splits on sentence-ending punctuation, but keeps parenthetical asides
 * (「（笑）」「（托腮）」 etc.) attached to their preceding sentence instead of
 * emitting them as a dangling bubble — this fixes whale_girl's split bug.
 * Overlong segments are further split on commas, then hard-wrapped.
 */
export function splitIntoBubbles(text: string, maxChars: number): string[] {
  const raw = String(text ?? "").trim();
  if (!raw) return [];
  const max = Math.max(20, Math.floor(maxChars) || 120);

  // First pass: split into sentence-level segments, tracking bracket depth so
  // parenthetical asides stay with the sentence that opened them.
  const segments: string[] = [];
  let depth = 0;
  let current = "";
  const chars = Array.from(raw);
  for (let idx = 0; idx < chars.length; idx++) {
    const ch = chars[idx];
    current += ch;
    if (isOpenPunct(ch)) depth += 1;
    else if (isClosePunct(ch)) depth = Math.max(0, depth - 1);
    if (depth === 0 && SENTENCE_END.test(ch)) {
      // 连续的省略号/波浪号当做一个整体，别拆成「…」「…」两条。
      let j = idx + 1;
      while (j < chars.length && ELLIPSIS_RUN.test(chars[j]) && chars[j] === ch) {
        current += chars[j];
        j += 1;
      }
      idx = j - 1;
      const seg = current.trim();
      if (seg) segments.push(seg);
      current = "";
    }
  }
  if (current.trim()) segments.push(current.trim());

  // Second pass: break overlong segments.
  const bubbles: string[] = [];
  for (const seg of segments) {
    if (seg.length <= max) {
      bubbles.push(seg);
      continue;
    }
    // Split on commas first, keeping bracket content together.
    const parts: string[] = [];
    let d = 0;
    let cur = "";
    for (const ch of seg) {
      cur += ch;
      if (isOpenPunct(ch)) d += 1;
      else if (isClosePunct(ch)) d = Math.max(0, d - 1);
      if (d === 0 && "，,、;；".includes(ch) && cur.length >= max * 0.6) {
        parts.push(cur.trim());
        cur = "";
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    for (const part of parts) {
      if (part.length <= max) {
        bubbles.push(part);
      } else {
        bubbles.push(...hardWrap(part, max));
      }
    }
  }
  return bubbles.map((b) => b.trim()).filter(Boolean);
}

function normalizeForCompare(text: string): string {
  return text.replace(/[\s，。！？!?…~～、,.;；:：'"“”‘’()（）【】\[\]]+/gu, "");
}

/**
 * Apply humanization to a reply. Returns an array of bubbles to send (may be
 * empty when the reply is suppressed as a parroted repeat).
 */
export function humanizeReply(
  config: WechatConnecterConfig,
  replyText: string,
  inboundText: string,
): string[] {
  const h: HumanizeConfig = config.humanize;
  let text = String(replyText ?? "").trim();
  if (!text) return [];

  // Anti-parroting: drop replies that merely echo the inbound message.
  //
  // 注意：`"".includes("")` / `x.includes("")` 在 JS 里恒为 true。主动搭话和
  // 定时投递没有「收到的消息」，传进来的是空串 —— 若不先排除，任何短回复都会
  // 被当成复读丢掉（表现为「拟人化后没有可发送内容」）。
  if (h.dedupeRepeat) {
    const u = normalizeForCompare(inboundText);
    const r = normalizeForCompare(text);
    if (u.length >= 4 && r && r.length < 24) {
      // 完全一致、回复只是原话的一小段、或回复仅把原话包起来 —— 都算复读。
      if (r === u || u.includes(r) || r.includes(u)) return [];
    }
  }

  let bubbles: string[];
  if (h.splitLongReply) {
    bubbles = splitIntoBubbles(text, h.maxBubbleChars);
  } else {
    bubbles = [text];
  }

  if (h.stripTrailingPunct) {
    bubbles = bubbles.map((b) => stripTrailingPunct(b)).filter(Boolean);
  }

  // De-duplicate consecutive identical bubbles (model repetition).
  const deduped: string[] = [];
  for (const bubble of bubbles) {
    if (deduped.length > 0 && deduped[deduped.length - 1] === bubble) continue;
    deduped.push(bubble);
  }
  return deduped;
}
