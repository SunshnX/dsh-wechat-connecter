window.__ModuleLoader__.load({
  id: "dsh-wechat-connecter",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugin-src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var React10 = __toESM(require("react"), 1);

// plugin-src/client/api.ts
var RPC_ENDPOINT = "dsh-wechat-connecter/management";
var Api = class {
  constructor(connection) {
    this.connection = connection;
  }
  async call(method, payload = {}) {
    const result = await this.connection.rpc.call("/api", RPC_ENDPOINT, { method, payload });
    if (!result || typeof result !== "object" || typeof result.ok !== "boolean") {
      throw new Error("RPC \u54CD\u5E94\u683C\u5F0F\u9519\u8BEF");
    }
    if (result.ok !== true) {
      const error = result.error;
      throw new Error(error?.message ?? error?.code ?? "RPC \u8C03\u7528\u5931\u8D25");
    }
    return result.value;
  }
  status() {
    return this.call("bridge.status");
  }
  start() {
    return this.call("bridge.start");
  }
  stop() {
    return this.call("bridge.stop");
  }
  resetWatermark() {
    return this.call("bridge.resetWatermark");
  }
  listenerDiag() {
    return this.call("bridge.listenerDiag");
  }
  logs(afterSeq) {
    return this.call("bridge.logs", { afterSeq });
  }
  checkDeps() {
    return this.call("bridge.deps.check");
  }
  memoryGraph() {
    return this.call("bridge.memory.graph");
  }
  voiceCredential() {
    return this.call("voice.credential");
  }
  installDeps() {
    return this.call("bridge.deps.install");
  }
  repairPywin32() {
    return this.call("bridge.deps.repairPywin32");
  }
  /** 回退 wechatauto 到升级前版本（物理备份优先）。 */
  rollbackDeps() {
    return this.call("bridge.deps.rollback");
  }
  upgradeState(force = false) {
    return this.call("bridge.deps.upgradeState", { force });
  }
  sendActive(peer, text) {
    return this.call("bridge.sendActive", { peer, text });
  }
  /** 最近 40 条发送任务记录（新的在前）。 */
  sendTasks() {
    return this.call("bridge.sendTasks");
  }
  /** 发一条带随机编号的测试消息到「文件传输助手」。 */
  sendTest() {
    return this.call("bridge.sendTest");
  }
  /** 导出脱敏诊断包；includeLogs=true 才附带最近日志原文。 */
  exportDiagnostics(includeLogs = false) {
    return this.call("diag.export", { includeLogs });
  }
  listMoments(limit = 20) {
    return this.call("moments.list", { limit });
  }
  interactMoment(publisher, keyword, action, content = "", momentId = "") {
    return this.call("moments.interact", { publisher, keyword, action, content, momentId });
  }
  listAccounts() {
    return this.call("accounts.list");
  }
  careTest(peer = "") {
    return this.call("care.test", { peer });
  }
  getConfig() {
    return this.call("config.get");
  }
  /**
   * 保存配置。voiceApiKey 单独走一个字段：传字符串=设置新 Key，传 null=清除，
   * 不传=保持原值。这样前端不会因为拿到脱敏的空串而误清凭据。
   */
  setConfig(patch, voiceApiKey) {
    const payload = { patch };
    if (voiceApiKey !== void 0) payload.voiceApiKey = voiceApiKey === null ? "" : voiceApiKey;
    return this.call("config.set", payload);
  }
  savePersona(name, content) {
    return this.call("persona.save", { name, content });
  }
  // -- 朋友圈 --
  momentsPreview(limit = 10) {
    return this.call("moments.preview", { limit });
  }
  /** 可用 Agent 预设（DSH 0.3+ agentPresets 服务）。旧版返回 available:false。 */
  agentPresets() {
    return this.call("agentPresets.list");
  }
  // -- 梗库 --
  memesInfo() {
    return this.call("memes.info");
  }
  downloadMemes() {
    return this.call("memes.download");
  }
  // -- 人设 / 世界书 / 梗库（独立文件）--
  loreList() {
    return this.call("lore.list");
  }
  loreRead(kind, name) {
    return this.call("lore.read", { kind, name });
  }
  loreSave(kind, name, content) {
    return this.call("lore.save", { kind, name, content });
  }
  loreDelete(kind, name) {
    return this.call("lore.delete", { kind, name });
  }
  loreSetActive(kind, name) {
    return this.call("lore.setActive", { kind, name });
  }
  deletePersona(name) {
    return this.call("persona.delete", { name });
  }
  setActivePersona(name) {
    return this.call("persona.setActive", { name });
  }
  listSessions() {
    return this.call("sessions.list");
  }
  /** 读取群成员名单（成员级回复规则用；桥接需运行）。 */
  groupMembers(peer) {
    return this.call("group.members", { peer });
  }
  /** 指定 / 取消主人私聊（peer 传空串 = 取消）。 */
  setOwner(peer) {
    return this.call("owner.set", { peer });
  }
  /** 读取本机微信账号自己的昵称（「使用微信昵称」按钮用；桥接需运行）。 */
  selfNickname() {
    return this.call("account.info");
  }
  unbindSession(peer) {
    return this.call("sessions.unbind", { peer });
  }
  clearMemory(peer) {
    return this.call("sessions.clearMemory", { peer });
  }
  checkUpdate(channel = "prerelease") {
    return this.call("update.check", { channel });
  }
  installUpdate(channel = "prerelease") {
    return this.call("update.install", { channel });
  }
  listModels() {
    return this.call("model.list");
  }
  workspaceInfo() {
    return this.call("workspace.info");
  }
  setWorkspace(workspace) {
    return this.call("workspace.set", { workspace });
  }
};

// plugin-src/client/panels.tsx
var React9 = __toESM(require("react"), 1);

// plugin-src/client/ui.tsx
var React = __toESM(require("react"), 1);
var h = React.createElement;
var CSS = `
/* ---------- \u4EE4\u724C\uFF08\u4EAE\u8272\u4E3A\u9ED8\u8BA4\uFF1B\u5BBF\u4E3B\u53D8\u91CF\u5B58\u5728\u65F6\u4F18\u5148\uFF09 ---------- */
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

/* ---------- \u5E03\u5C40 ---------- */
.wc-mainPanel{box-sizing:border-box;height:100%;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:28px clamp(20px,4vw,48px) 56px}
.wc-mainPanel>*{width:100%;max-width:960px}
.wc-root{display:flex;flex-direction:column;gap:16px;font-size:13px;line-height:1.5;color:var(--wc-label);width:100%;max-width:800px;margin:0 auto}
.wc-root *{box-sizing:border-box;min-width:0}
.wc-root button,.wc-root input,.wc-root select,.wc-root textarea{font-family:inherit}
.wc-pane{display:flex;flex-direction:column;gap:16px}

/* ---------- \u9876\u680F ---------- */
.wc-header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:16px 20px;border:1px solid var(--wc-border-soft);border-radius:14px;background:var(--wc-card-bg);box-shadow:var(--wc-card-shadow)}
.wc-brand{display:flex;align-items:center;gap:12px;min-width:0}
.wc-brand-mark{width:38px;height:38px;border-radius:11px;flex-shrink:0;background:linear-gradient(150deg,#1fdf7c,#07c160 55%,#059c4e);display:inline-flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 3px 10px rgba(7,193,96,.35),inset 0 1px 0 rgba(255,255,255,.25)}
.wc-brand-title-wrap{display:flex;flex-direction:column;gap:2px;min-width:0}
.wc-brand-title{font-size:17px;font-weight:700;letter-spacing:-.01em;line-height:1.3}
.wc-brand-sub{font-size:12px;color:var(--wc-label-3);line-height:1.45}
.wc-header-side{display:flex;align-items:center;gap:10px;flex-wrap:wrap}

/* ---------- \u5BFC\u822A\uFF08\u4E00\u6BB5\u5F0F\u5206\u6BB5\u63A7\u4EF6\uFF1B\u9AD8\u7279\u5F02\u6027\u9009\u62E9\u5668\u9632\u5BBF\u4E3B\u5168\u5C40\u6837\u5F0F\u6C61\u67D3\uFF09 ---------- */
.wc-nav{display:flex;align-items:stretch;gap:3px;padding:4px;border:1px solid var(--wc-border-soft);border-radius:12px;background:var(--wc-card-bg);box-shadow:var(--wc-card-shadow);position:sticky;top:8px;z-index:30;overflow-x:auto}
.wc-root button.wc-nav-item{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;border:0;background:transparent;color:var(--wc-label-2);font-size:13px;font-weight:500;padding:0 14px;border-radius:9px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background .15s,color .15s}
.wc-root button.wc-nav-item:hover{color:var(--wc-label);background:var(--wc-hover-bg)}
.wc-root button.wc-nav-item-active,.wc-root button.wc-nav-item-active:hover{background:var(--wc-active-bg);color:var(--wc-label);font-weight:600;box-shadow:var(--wc-float-shadow),inset 0 0 0 1px var(--wc-border-soft)}
.wc-nav-item svg{color:var(--wc-label-3);flex-shrink:0}
.wc-nav-item:hover svg{color:var(--wc-label-2)}
.wc-root button.wc-nav-item-active svg,.wc-root button.wc-nav-item-active:hover svg{color:var(--wc-accent)}
.wc-nav-item-active svg{color:var(--wc-accent)}

/* ---------- \u5361\u7247 ---------- */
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

/* ---------- \u6309\u94AE ---------- */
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

/* ---------- \u8868\u5355 ---------- */
.wc-field{display:flex;flex-direction:column;gap:6px;flex:1;min-width:150px}
.wc-root .wc-input,.wc-root .wc-select,.wc-root .wc-textarea{width:100%;border:1px solid var(--wc-border);background:var(--wc-inset-bg);color:var(--wc-label);border-radius:10px;padding:6px 12px;font-size:13px;line-height:1.5;transition:border-color .15s,box-shadow .15s}
.wc-root .wc-input::placeholder,.wc-root .wc-textarea::placeholder{color:var(--wc-label-3);opacity:.8}
.wc-root .wc-input:focus,.wc-root .wc-select:focus,.wc-root .wc-textarea:focus{outline:none;border-color:var(--wc-accent);box-shadow:0 0 0 3px var(--wc-accent-ring)}
.wc-root .wc-select{appearance:none;cursor:pointer;padding-right:30px;background-image:linear-gradient(45deg,transparent 50%,var(--wc-label-3) 50%),linear-gradient(135deg,var(--wc-label-3) 50%,transparent 50%);background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
.wc-textarea{min-height:200px;resize:vertical;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.7}
.wc-input-group{display:flex;align-items:center;gap:8px;width:100%}
.wc-input-group>.wc-input{flex:1 1 auto}
.wc-input-group>.wc-btn{flex:0 0 auto}

/* ---------- \u5F00\u5173 ---------- */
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

/* ---------- \u5206\u6BB5 ---------- */
.wc-seg{display:inline-flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--wc-border-soft);border-radius:10px;background:var(--wc-inset-bg)}
.wc-root button.wc-seg-item{padding:5px 12px;font-size:12px;border:0;background:transparent;color:var(--wc-label-2);border-radius:7px;cursor:pointer;transition:all .15s;white-space:nowrap}
.wc-root button.wc-seg-item:hover:not(:disabled){color:var(--wc-label)}
.wc-root button.wc-seg-item:disabled{opacity:.5;cursor:default}
.wc-root button.wc-seg-active{background:var(--wc-active-bg);color:var(--wc-label);font-weight:600;box-shadow:var(--wc-btn-shadow),inset 0 0 0 1px var(--wc-border-soft)}

/* ---------- \u6298\u53E0\uFF08\u9AD8\u7EA7\u8BBE\u7F6E\uFF09 ---------- */
.wc-fold{border-top:1px solid var(--wc-border-soft);padding-top:12px;margin-top:2px}
.wc-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:550;color:var(--wc-label-2);user-select:none}
.wc-fold>summary::-webkit-details-marker{display:none}
.wc-fold-chevron{display:inline-flex;transition:transform .18s;color:var(--wc-label-3)}
.wc-fold[open]>summary .wc-fold-chevron{transform:rotate(90deg);color:var(--wc-accent)}
.wc-fold-foldtag{margin-left:auto;font-size:11px;font-weight:400;color:var(--wc-label-3);padding:2px 8px;border:1px solid var(--wc-border-soft);border-radius:6px}
.wc-fold>summary:hover{color:var(--wc-label)}
.wc-fold-body{display:flex;flex-direction:column;gap:10px;padding-top:12px}
.wc-fold-desc{font-size:11.5px;color:var(--wc-label-3);line-height:1.6;margin:0}

/* ---------- \u5FBD\u6807 / \u63D0\u793A ---------- */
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

/* ---------- \u5217\u8868\u9879 ---------- */
.wc-list{display:flex;flex-direction:column;gap:8px}
.wc-item{display:flex;flex-direction:column;gap:6px;padding:11px 13px;border:1px solid var(--wc-border-soft);border-radius:11px;background:var(--wc-inset-bg)}
.wc-item-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.wc-item-title{font-size:12.5px;font-weight:600}
.wc-item-meta{font-size:11px;color:var(--wc-label-3);font-family:ui-monospace,"SF Mono",Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.wc-item-preview{font-size:11.5px;color:var(--wc-label-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- \u8FDB\u5EA6 ---------- */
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

/* ---------- \u65E5\u5FD7 ---------- */
.wc-log{border:1px solid var(--wc-border);background:#0d1117;color:#c9d1d9;border-radius:12px;padding:12px 14px;font-family:ui-monospace,"SF Mono",Consolas,monospace;font-size:12px;line-height:1.65;height:300px;overflow:auto;white-space:pre-wrap;word-break:break-all}
.wc-log-line{display:block;color:#c9d1d9}
.wc-log-time{color:#6e7681;margin-right:8px}
.wc-log .error{color:#ff7b72}
.wc-log .warn{color:#d29922}
.wc-autoscroll{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--wc-label-2);cursor:pointer;user-select:none}

/* ---------- \u94FE\u63A5 ---------- */
.wc-link{color:var(--wc-ok-text);text-decoration:none;border-bottom:1px dashed rgba(7,193,96,.45);word-break:break-all}
.wc-link:hover{border-bottom-style:solid}

/* ---------- 3D \u56FE\u8C31\uFF08graph3d.tsx \u4F9D\u8D56\uFF0C\u52FF\u6539\u540D\uFF09 ---------- */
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
function injectCss() {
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
function parseColorLuminance(raw) {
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
  } catch {
  }
  return null;
}
function readHostTheme() {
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
  } catch {
  }
  try {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  } catch {
  }
  return "light";
}
function useWcTheme() {
  const [theme, setTheme] = React.useState(() => readHostTheme());
  React.useEffect(() => {
    const update = () => setTheme(readHostTheme());
    update();
    let mq = null;
    try {
      mq = window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
      mq?.addEventListener?.("change", update);
    } catch {
    }
    const timer = setInterval(update, 2e3);
    let mo = null;
    try {
      mo = new MutationObserver(update);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
      if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    } catch {
    }
    return () => {
      clearInterval(timer);
      try {
        mq?.removeEventListener?.("change", update);
      } catch {
      }
      try {
        mo?.disconnect();
      } catch {
      }
    };
  }, []);
  return theme;
}
function usePoll(cb, ms) {
  React.useEffect(() => {
    cb();
    const timer = setInterval(cb, ms);
    return () => clearInterval(timer);
  }, [cb, ms]);
}
function fmtTime(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function formatMomentTime(ts) {
  if (!ts) return "\u672A\u77E5\u65F6\u95F4";
  const d = new Date(ts * 1e3);
  const p = (n) => String(n).padStart(2, "0");
  const now = /* @__PURE__ */ new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return sameDay ? `\u4ECA\u5929 ${hm}` : `${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}`;
}
function sendReceiptLabel(state) {
  switch (state) {
    case "confirmed":
      return "\u5DF2\u786E\u8BA4";
    case "sent":
      return "\u5DF2\u53D1\u9001";
    case "unconfirmed":
      return "\u5F85\u6838\u5BF9";
    case "failed":
      return "\u5931\u8D25";
    case "generating":
      return "\u751F\u6210\u4E2D";
    case "sending":
      return "\u53D1\u9001\u4E2D";
    case "queued":
      return "\u6392\u961F\u4E2D";
    default:
      return state || "\u672A\u77E5";
  }
}
var ICONS = {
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
  chevronRight: '<polyline points="9 18 15 12 9 6"/>'
};
function Icon(props) {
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
    dangerouslySetInnerHTML: { __html: inner }
  });
}
function Switch(props) {
  return h(
    "label",
    { className: "wc-switch" + (props.disabled ? " wc-switch-disabled" : "") },
    h("input", {
      type: "checkbox",
      checked: props.checked,
      disabled: props.disabled,
      onChange: (e) => {
        if (!props.disabled) props.onChange(e.target.checked);
      }
    }),
    h("span", { className: "wc-slider" })
  );
}
function SettingRow(props) {
  return h(
    "div",
    { className: "wc-setting" + (props.disabled ? " wc-setting-disabled" : ""), "aria-disabled": props.disabled || void 0 },
    h(
      "div",
      { className: "wc-setting-info" },
      h("div", { className: "wc-setting-title" }, props.title),
      props.desc ? h("div", { className: "wc-setting-desc" }, props.desc) : null
    ),
    h(Switch, { checked: props.checked, disabled: props.disabled, onChange: props.onChange })
  );
}
function Card(props) {
  return h(
    "section",
    { className: "wc-card" + (props.className ? " " + props.className : "") },
    props.title || props.actions ? h(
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
          typeof props.desc === "string" && props.desc ? h("p", { className: "wc-card-desc" }, props.desc) : props.desc ?? null
        )
      ),
      props.actions ? h("div", { className: "wc-actions" }, props.actions) : null
    ) : null,
    props.children
  );
}
function Fold(props) {
  const [open, setOpen] = React.useState(Boolean(props.defaultOpen));
  return h(
    "details",
    {
      className: "wc-fold",
      open: open || void 0,
      onToggle: (e) => {
        const next = Boolean(e?.target?.open);
        if (next !== open) setOpen(next);
      }
    },
    h(
      "summary",
      null,
      h("span", { className: "wc-fold-chevron" }, h(Icon, { name: "chevronRight", size: 13, strokeWidth: 2 })),
      props.title,
      h("span", { className: "wc-fold-foldtag" }, open ? "\u6536\u8D77" : "\u5C55\u5F00")
    ),
    h(
      "div",
      { className: "wc-fold-body" },
      props.desc ? h("p", { className: "wc-fold-desc" }, props.desc) : null,
      props.children
    )
  );
}
function Field(props) {
  return h(
    "div",
    { className: "wc-field", style: props.style },
    props.label ? h("span", { className: "wc-label" }, props.label) : null,
    props.children,
    props.hint ? h("p", { className: "wc-hint" }, props.hint) : null
  );
}
function Segmented(props) {
  return h(
    "div",
    { className: "wc-seg" },
    ...props.options.map(
      (opt) => h(
        "button",
        {
          key: opt[0],
          type: "button",
          className: "wc-seg-item" + (props.value === opt[0] ? " wc-seg-active" : ""),
          disabled: props.disabled,
          title: opt[2],
          onClick: () => {
            if (props.value !== opt[0]) props.onChange(opt[0]);
          }
        },
        opt[1]
      )
    )
  );
}
function Notice(props) {
  return h("div", { className: `wc-notice wc-notice-${props.kind ?? "info"}`, style: props.style }, props.children);
}
function ProgressBar(props) {
  const pct = props.percent;
  const indeterminate = pct < 0;
  return h(
    "div",
    { className: "wc-progress-wrap" },
    props.phase ? h(
      "div",
      { className: "wc-progress-head" },
      h("span", null, props.phase),
      h("span", { className: "wc-progress-pct" }, indeterminate ? "\u2026" : `${pct}%`)
    ) : null,
    h(
      "div",
      { className: "wc-progress-track" },
      h("div", {
        className: "wc-progress-fill" + (props.done ? props.bad ? " wc-progress-bad" : " wc-progress-ok" : "") + (indeterminate ? " wc-progress-indeterminate" : ""),
        style: indeterminate ? void 0 : { width: `${Math.max(2, Math.min(100, pct))}%` }
      })
    ),
    props.line ? h("div", { className: "wc-progress-line" }, props.line) : null
  );
}
function Badge(props) {
  const tone = props.tone && props.tone !== "plain" ? ` wc-badge-${props.tone}` : "";
  return h("span", { className: "wc-badge" + tone + (props.tone === "plain" ? " wc-badge-plain" : ""), title: props.title }, props.children);
}

// plugin-src/client/store.tsx
var React2 = __toESM(require("react"), 1);
var logCache = { logs: [], lastSeq: -1 };
function mergeLogs(existing, incoming) {
  const bySeq = /* @__PURE__ */ new Map();
  for (const l of existing) bySeq.set(l.seq, l);
  for (const l of incoming) bySeq.set(l.seq, l);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-500);
}
function useWechatStore(api) {
  const [status, setStatus] = React2.useState("stopped");
  const [lastError, setLastError] = React2.useState("");
  const [config, setConfig] = React2.useState(null);
  const [logs, setLogs] = React2.useState(logCache.logs);
  const lastSeqRef = React2.useRef(logCache.lastSeq);
  const [autoScroll, setAutoScroll] = React2.useState(true);
  const [busy, setBusy] = React2.useState(false);
  const [notice, setNotice] = React2.useState(null);
  const logBox = React2.useRef(null);
  const [depsInstalling, setDepsInstalling] = React2.useState(false);
  const [depsInfo, setDepsInfo] = React2.useState(null);
  const [depsProgress, setDepsProgress] = React2.useState(null);
  const [upgradeInfo, setUpgradeInfo] = React2.useState(null);
  const [updateResult, setUpdateResult] = React2.useState(null);
  const [updateChannel, setUpdateChannel] = React2.useState("prerelease");
  const [updating, setUpdating] = React2.useState(false);
  const [updateProgress, setUpdateProgress] = React2.useState(null);
  const [updateNotice, setUpdateNotice] = React2.useState(null);
  const [sessions, setSessions] = React2.useState([]);
  const [models, setModels] = React2.useState(null);
  const [workspaceInfo, setWorkspaceInfo] = React2.useState(null);
  const [workspaceInput, setWorkspaceInput] = React2.useState("");
  const [workspaceNotice, setWorkspaceNotice] = React2.useState(null);
  const [graphData, setGraphData] = React2.useState(null);
  const [graphLoading, setGraphLoading] = React2.useState(false);
  const [voiceCred, setVoiceCred] = React2.useState({ available: false, source: "none" });
  const [loreList, setLoreList] = React2.useState(null);
  const [presetInfo, setPresetInfo] = React2.useState(null);
  const [memesStatus, setMemesStatus] = React2.useState({ downloading: false, progress: null });
  const [sendTasks, setSendTasks] = React2.useState([]);
  const refreshStatus = React2.useCallback(async () => {
    try {
      const s = await api.status();
      setStatus(s.status);
      setLastError(s.lastError);
      setConfig(s.config);
      setDepsInstalling(s.depsInstalling);
      setDepsProgress(s.depsProgress ?? null);
      if (s.upgradeState) setUpgradeInfo(s.upgradeState);
      if (s.upgradeResult && !s.depsInstalling) {
        setNotice({ kind: s.upgradeResult.ok ? "success" : "error", text: s.upgradeResult.message });
      }
      setUpdating(Boolean(s.updating));
      setUpdateProgress(s.updateProgress ?? null);
      setMemesStatus({ downloading: Boolean(s.memesDownloading), progress: s.memesProgress ?? null });
      if (s.updateResult && !s.updating) setUpdateNotice(s.updateResult);
      if (s.depsResult && !s.depsInstalling) setDepsInfo(s.depsResult);
    } catch {
    }
  }, [api]);
  const refreshLogs = React2.useCallback(async () => {
    try {
      const r = await api.logs(lastSeqRef.current);
      if (r.logs.length > 0) {
        const merged = mergeLogs(logCache.logs, r.logs);
        logCache.logs = merged;
        logCache.lastSeq = r.lastSeq;
        lastSeqRef.current = r.lastSeq;
        setLogs(merged);
      }
    } catch {
    }
  }, [api]);
  React2.useEffect(() => {
    void refreshStatus();
    void api.listSessions().then(setSessions).catch(() => void 0);
    void api.listModels().then(setModels).catch(() => void 0);
    void api.workspaceInfo().then((info) => {
      setWorkspaceInfo(info);
      setWorkspaceInput(info.custom);
    }).catch(() => void 0);
  }, [api, refreshStatus]);
  usePoll(refreshStatus, updating || depsInstalling ? 500 : 2e3);
  usePoll(refreshLogs, 1e3);
  const refreshGraph = React2.useCallback(() => {
    setGraphLoading(true);
    void api.memoryGraph().then((g) => setGraphData({ nodes: g.nodes ?? [], edges: g.edges ?? [], empty: Boolean(g.empty) })).catch(() => setGraphData({ nodes: [], edges: [], empty: true })).finally(() => setGraphLoading(false));
  }, [api]);
  const refreshVoiceCred = React2.useCallback(() => {
    void api.voiceCredential().then((s) => setVoiceCred({ available: Boolean(s.available), source: String(s.source ?? "none") })).catch(() => setVoiceCred({ available: false, source: "none" }));
  }, [api]);
  const refreshLore = React2.useCallback(() => {
    void api.loreList().then(setLoreList).catch(() => setLoreList(null));
  }, [api]);
  const refreshPresets = React2.useCallback(() => {
    if (presetInfo) return;
    api.agentPresets().then((r) => setPresetInfo(r)).catch(() => setPresetInfo({ available: false, presets: [] }));
  }, [api, presetInfo]);
  const refreshSendTasks = React2.useCallback(() => {
    void api.sendTasks().then((r) => setSendTasks(r.tasks ?? [])).catch(() => void 0);
  }, [api]);
  React2.useLayoutEffect(() => {
    const box = logBox.current;
    if (!box || !autoScroll) return;
    const stick = () => {
      box.scrollTop = box.scrollHeight;
    };
    stick();
    const raf1 = requestAnimationFrame(() => {
      stick();
      requestAnimationFrame(stick);
    });
    return () => cancelAnimationFrame(raf1);
  }, [logs, autoScroll]);
  const run = React2.useCallback((fn) => {
    setBusy(true);
    setNotice(null);
    return fn().then((result) => {
      setNotice({ kind: "success", text: result?.message ?? "\u5B8C\u6210" });
      void refreshStatus();
    }).catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) })).finally(() => setBusy(false));
  }, [refreshStatus]);
  const patch = React2.useCallback((p, voiceApiKey) => {
    const req = voiceApiKey === void 0 ? api.setConfig(p) : api.setConfig(p, voiceApiKey);
    return req.then((next) => {
      setConfig(next);
      return next;
    });
  }, [api]);
  const clearLogs = React2.useCallback(() => {
    logCache.logs = [];
    setLogs([]);
  }, []);
  return {
    api,
    status,
    lastError,
    config,
    setConfig,
    logs,
    setLogs,
    clearLogs,
    autoScroll,
    setAutoScroll,
    logBox,
    lastSeqRef,
    busy,
    notice,
    setNotice,
    run,
    patch,
    depsInstalling,
    depsInfo,
    setDepsInfo,
    depsProgress,
    upgradeInfo,
    setUpgradeInfo,
    updateResult,
    setUpdateResult,
    updateChannel,
    setUpdateChannel,
    updating,
    updateProgress,
    setUpdateProgress,
    updateNotice,
    setUpdateNotice,
    sessions,
    setSessions,
    models,
    workspaceInfo,
    setWorkspaceInfo,
    workspaceInput,
    setWorkspaceInput,
    workspaceNotice,
    setWorkspaceNotice,
    graphData,
    graphLoading,
    refreshGraph,
    voiceCred,
    refreshVoiceCred,
    loreList,
    refreshLore,
    presetInfo,
    refreshPresets,
    memesStatus,
    sendTasks,
    refreshSendTasks,
    refreshStatus,
    refreshLogs
  };
}
var StoreContext = React2.createContext(null);
function useWechat() {
  const store = React2.useContext(StoreContext);
  if (!store) throw new Error("WechatStore missing");
  return store;
}

// plugin-src/client/tabs/ConnectionTab.tsx
var React3 = __toESM(require("react"), 1);
function ConnectionTab() {
  const s = useWechat();
  const cfg = s.config;
  const [accounts, setAccounts] = React3.useState([]);
  const [sendNotice, setSendNotice] = React3.useState(null);
  const [sendTestBusy, setSendTestBusy] = React3.useState(false);
  const [sendTestResult, setSendTestResult] = React3.useState(null);
  const [diagIncludeLogs, setDiagIncludeLogs] = React3.useState(false);
  const [diagBusy, setDiagBusy] = React3.useState(false);
  const [diagResult, setDiagResult] = React3.useState(null);
  const [onlyProblems, setOnlyProblems] = React3.useState(false);
  const { refreshSendTasks } = s;
  React3.useEffect(() => {
    refreshSendTasks();
    const timer = setInterval(refreshSendTasks, 2e3);
    return () => clearInterval(timer);
  }, [refreshSendTasks]);
  const badge = s.status === "running" ? h(Badge, { tone: "running" }, "\u8FD0\u884C\u4E2D") : s.status === "starting" ? h(Badge, { tone: "starting" }, "\u542F\u52A8\u4E2D") : s.status === "error" ? h(Badge, { tone: "error" }, "\u9519\u8BEF") : h(Badge, { tone: "stopped" }, "\u5DF2\u505C\u6B62");
  const installProgress = s.depsInstalling && s.depsProgress ? h(ProgressBar, {
    percent: s.depsProgress.percent,
    phase: s.depsProgress.phase,
    line: s.depsProgress.line
  }) : null;
  const loadAccounts = () => {
    s.api.listAccounts().then((r) => setAccounts(r.accounts)).catch(() => setAccounts([]));
  };
  const doSendTest = () => {
    if (!window.confirm("\u5411\u5FAE\u4FE1\u300C\u6587\u4EF6\u4F20\u8F93\u52A9\u624B\u300D\u53D1\u9001\u4E00\u6761\u5E26\u968F\u673A\u7F16\u53F7\u7684\u6D4B\u8BD5\u6D88\u606F\uFF1F\n\n\u4F1A\u771F\u5B9E\u53D1\u9001\u4E00\u6761\u6D88\u606F\uFF0C\u7528\u4E8E\u6838\u5BF9\u53D1\u9001\u94FE\u8DEF\u4E0E\u56DE\u6267\u3002")) return;
    setSendNotice(null);
    setSendTestResult(null);
    setSendTestBusy(true);
    s.api.sendTest().then((r) => {
      setSendTestResult(r);
      refreshSendTasks();
    }).catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) })).finally(() => setSendTestBusy(false));
  };
  const doExportDiag = () => {
    setSendNotice(null);
    setDiagBusy(true);
    s.api.exportDiagnostics(diagIncludeLogs).then((r) => {
      setDiagResult(r);
      setSendNotice({ kind: "success", text: `\u8BCA\u65AD\u5305\u5DF2\u5BFC\u51FA\uFF1A${r.path}` });
    }).catch((e) => setSendNotice({ kind: "error", text: String(e?.message ?? e) })).finally(() => setDiagBusy(false));
  };
  const checkUpdates = () => {
    s.setUpdateNotice(null);
    void s.run(() => s.api.checkUpdate(s.updateChannel).then((r) => {
      s.setUpdateResult(r);
      return r;
    }));
  };
  const installUpdate = () => {
    s.setUpdateProgress(null);
    void s.run(() => s.api.installUpdate(s.updateChannel));
  };
  const tasks = onlyProblems ? s.sendTasks.filter((t) => ["failed", "unconfirmed"].includes(String(t.receipt ?? t.state))) : s.sendTasks;
  return h(
    "div",
    { className: "wc-pane" },
    // -- 桥接状态 --
    h(
      Card,
      {
        icon: "link",
        title: "\u5FAE\u4FE1\u6865\u63A5",
        desc: "\u672C\u5730 Python \u6865\u63A5\u8BFB\u53D6\u5FAE\u4FE1\u6D88\u606F\u5E76\u901A\u8FC7\u684C\u9762\u524D\u53F0/\u540E\u53F0\u901A\u9053\u53D1\u9001\uFF1B\u6539\u8D26\u53F7\u6216\u53D1\u9001\u901A\u9053\u540E\u9700\u91CD\u542F\u6865\u63A5\u751F\u6548\u3002",
        actions: [
          h("button", {
            key: "start",
            className: "wc-btn wc-btn-primary",
            disabled: s.busy || s.status === "running" || s.status === "starting",
            onClick: () => s.run(() => s.api.start())
          }, "\u542F\u52A8\u6865\u63A5"),
          h("button", {
            key: "stop",
            className: "wc-btn",
            disabled: s.busy || s.status === "stopped",
            onClick: () => s.run(() => s.api.stop())
          }, "\u505C\u6B62"),
          h("button", {
            key: "check",
            className: "wc-btn",
            disabled: s.busy || s.depsInstalling,
            onClick: () => s.run(() => s.api.checkDeps().then(s.setDepsInfo))
          }, "\u68C0\u67E5\u4F9D\u8D56"),
          h("button", {
            key: "install",
            className: "wc-btn",
            disabled: s.busy || s.depsInstalling,
            title: "\u5B89\u88C5\u4F9D\u8D56\uFF1B\u5DF2\u88C5\u65E7\u7248 wechatauto \u65F6\u4F1A\u5148\u5907\u4EFD\u518D\u5347\u5230 GitHub \u6700\u65B0 release",
            onClick: () => s.run(() => s.api.installDeps())
          }, s.depsInstalling ? "\u5B89\u88C5\u4E2D\u2026" : "\u5B89\u88C5\u4F9D\u8D56"),
          s.depsInfo?.importError ? h("button", {
            key: "pywin32",
            className: "wc-btn wc-btn-primary",
            disabled: s.busy || s.depsInstalling,
            onClick: () => s.run(() => s.api.repairPywin32())
          }, "\u4FEE\u590D pywin32") : null
        ].filter(Boolean)
      },
      h("div", { className: "wc-inline" }, badge, s.lastError ? h("span", { className: "wc-error" }, s.lastError) : null),
      s.notice ? h(Notice, { kind: s.notice.kind }, s.notice.text) : null,
      s.depsInfo ? h("p", { className: "wc-hint" }, `Python\uFF1A${s.depsInfo.python || "\u2014"} \uFF5C wechatauto\uFF1A${s.depsInfo.wechatautoVersion || "\u672A\u5B89\u88C5"}`) : null,
      s.depsInfo?.message ? h("p", { className: s.depsInfo.ok ? "wc-hint" : "wc-error" }, s.depsInfo.message) : null,
      installProgress,
      h(
        Fold,
        { title: "wechatauto \u7248\u672C\u4E0E\u56DE\u9000", desc: "\u300C\u5B89\u88C5\u4F9D\u8D56\u300D\u4F1A\u81EA\u52A8\u5B89\u88C5 GitHub \u4E0A wechatauto-replica \u7684\u6700\u65B0\u6B63\u5F0F release\uFF1B\u5DF2\u88C5\u65E7\u7248\u65F6\u5148\u7269\u7406\u5907\u4EFD\u518D\u5347\u7EA7\uFF0C\u5931\u8D25\u81EA\u52A8\u56DE\u9000\u3002" },
        h(
          "p",
          { className: "wc-hint" },
          s.upgradeInfo?.targetVersion ? `\u76EE\u6807\u7248\u672C\uFF1A${s.upgradeInfo.targetVersion}${s.upgradeInfo.targetSource === "fallback" ? "\uFF08\u67E5\u8BE2\u5931\u8D25\uFF0C\u9000\u56DE\u5185\u7F6E\u515C\u5E95\u7248\u672C\uFF09" : ""}` : "\u76EE\u6807\u7248\u672C\uFF1A\u68C0\u67E5\u4F9D\u8D56\u540E\u663E\u793A"
        ),
        s.upgradeInfo?.state ? h(
          "p",
          { className: "wc-hint" },
          `\u5F53\u524D\uFF1A${s.upgradeInfo.state.installedVersion || s.depsInfo?.wechatautoVersion || "\u2014"} \uFF5C \u5347\u7EA7\u524D\u5907\u4EFD\uFF1A${s.upgradeInfo.state.fromVersion || "\u65E0"}`
        ) : null,
        s.upgradeInfo?.state?.message ? h("p", { className: s.upgradeInfo.state.status === "failed" ? "wc-error" : "wc-hint" }, s.upgradeInfo.state.message) : null,
        h(
          "div",
          { className: "wc-actions" },
          h("button", {
            className: "wc-btn",
            disabled: s.busy || s.depsInstalling || !s.upgradeInfo?.state?.backupPath,
            title: "\u56DE\u9000\u5230\u5347\u7EA7\u524D\u7684\u7248\u672C\uFF08\u4ECE\u7269\u7406\u5907\u4EFD\u7CBE\u786E\u8FD8\u539F\uFF09",
            onClick: () => s.run(() => s.api.rollbackDeps())
          }, "\u56DE\u9000\u5230\u5347\u7EA7\u524D\u7248\u672C"),
          h("button", {
            className: "wc-btn",
            disabled: s.busy || s.depsInstalling,
            onClick: () => s.run(() => s.api.upgradeState(true).then(s.setUpgradeInfo))
          }, "\u5237\u65B0\u72B6\u6001")
        )
      )
    ),
    // -- 发送与诊断 --
    h(
      Card,
      {
        icon: "send",
        title: "\u53D1\u9001\u4E0E\u8BCA\u65AD",
        desc: "\u6838\u5BF9\u6BCF\u6761\u56DE\u590D\u7684\u56DE\u6267\u72B6\u6001\u3001\u6D4B\u8BD5\u53D1\u9001\u94FE\u8DEF\uFF0C\u6216\u5BFC\u51FA\u4E00\u4EFD\u8131\u654F\u8BCA\u65AD\u5305\u3002",
        actions: [
          h("button", {
            key: "test",
            className: "wc-btn wc-btn-primary",
            disabled: sendTestBusy || s.status !== "running",
            title: s.status !== "running" ? "\u6865\u63A5\u8FD0\u884C\u4E2D\u624D\u80FD\u6D4B\u8BD5\u53D1\u9001" : "\u5411\u5FAE\u4FE1\u300C\u6587\u4EF6\u4F20\u8F93\u52A9\u624B\u300D\u53D1\u4E00\u6761\u5E26\u968F\u673A\u7F16\u53F7\u7684\u6D4B\u8BD5\u6D88\u606F",
            onClick: doSendTest
          }, sendTestBusy ? "\u53D1\u9001\u4E2D\u2026" : "\u6D4B\u8BD5\u53D1\u9001"),
          h(
            "label",
            { key: "logs", className: "wc-autoscroll", title: "\u9ED8\u8BA4\u5BFC\u51FA\u8131\u654F\u5305\uFF08\u4E0D\u542B\u65E5\u5FD7\u539F\u6587\u548C\u6D88\u606F\u9884\u89C8\uFF09\uFF1B\u52FE\u9009\u540E\u624D\u9644\u5E26\u6700\u8FD1\u65E5\u5FD7\u539F\u6587" },
            h("span", null, "\u5305\u542B\u65E5\u5FD7\u539F\u6587"),
            h(Switch, { checked: diagIncludeLogs, onChange: setDiagIncludeLogs })
          ),
          h("button", { key: "diag", className: "wc-btn", disabled: diagBusy, onClick: doExportDiag }, diagBusy ? "\u5BFC\u51FA\u4E2D\u2026" : "\u5BFC\u51FA\u8BCA\u65AD\u5305")
        ]
      },
      sendNotice ? h(Notice, { kind: sendNotice.kind }, sendNotice.text) : null,
      sendTestResult ? h(
        Notice,
        { kind: sendTestResult.ok ? "success" : "error" },
        `\u6D4B\u8BD5\u7F16\u53F7 ${sendTestResult.code} \xB7 ${sendReceiptLabel(sendTestResult.receipt)} \xB7 ${sendTestResult.stage}` + (sendTestResult.detail ? `\uFF08${sendTestResult.detail}\uFF09` : "")
      ) : null,
      diagResult ? h("p", { className: "wc-hint" }, `\u8BCA\u65AD\u5305\uFF1A${diagResult.path}\uFF08${(diagResult.bytes / 1024).toFixed(1)} KB\uFF0C${diagResult.includeLogs ? "\u542B\u65E5\u5FD7\u539F\u6587" : "\u5DF2\u8131\u654F"}\uFF09`) : null,
      h(
        "div",
        { className: "wc-card-head", style: { marginTop: "2px" } },
        h("h3", { className: "wc-card-title" }, `\u53D1\u9001\u8BB0\u5F55 \xB7 ${s.sendTasks.length}`),
        h(
          "div",
          { className: "wc-actions" },
          h(
            "label",
            { className: "wc-autoscroll" },
            h("span", null, "\u53EA\u770B\u5F02\u5E38"),
            h(Switch, { checked: onlyProblems, onChange: setOnlyProblems })
          ),
          h("button", { className: "wc-btn wc-btn-sm", onClick: refreshSendTasks }, "\u5237\u65B0")
        )
      ),
      tasks.length === 0 ? h("p", { className: "wc-hint" }, s.sendTasks.length === 0 ? "\u8FD8\u6CA1\u6709\u53D1\u9001\u8BB0\u5F55\u3002\u6536\u53D1\u6D88\u606F\u540E\u4F1A\u5728\u8FD9\u91CC\u663E\u793A\u6BCF\u6761\u56DE\u590D\u7684\u56DE\u6267\u72B6\u6001\u3002" : "\u6CA1\u6709\u5F02\u5E38\u8BB0\u5F55\u3002") : h(
        "div",
        { className: "wc-list" },
        tasks.map(
          (t) => h(
            "div",
            { className: "wc-item", key: t.id },
            h(
              "div",
              { className: "wc-item-row" },
              h("span", { className: "wc-item-title" }, `${fmtTime(t.startedAt)} \xB7 ${t.peerName || t.peer}`),
              h(
                "span",
                { className: "wc-inline" },
                h(Badge, { tone: t.state === "failed" ? "error" : t.state === "unconfirmed" ? "starting" : t.state === "sent" || t.state === "confirmed" ? "running" : "plain" }, sendReceiptLabel(String(t.state))),
                h("span", { className: "wc-mono" }, `${t.kind ?? "reply"}${t.bubbles ? ` \xB7 ${t.bubbles}\u6761` : ""}${t.elapsedMs !== void 0 ? ` \xB7 ${t.elapsedMs}ms` : ""}${t.stage ? ` \xB7 ${t.stage}` : ""}`)
              )
            ),
            h("div", { className: "wc-item-preview" }, `${t.textPreview || (t.textLength ? `\uFF08${t.textLength} \u5B57\uFF09` : "\u2014")}${t.detail ? ` \uFF5C ${t.detail}` : ""}`)
          )
        )
      ),
      h("p", { className: "wc-hint" }, "\u56DE\u6267\u56DB\u7EA7\uFF1A\u5DF2\u786E\u8BA4\uFF08\u5FAE\u4FE1\u5E93\u6838\u5230\u53D1\u51FA\u8BB0\u5F55\uFF09\xB7 \u5DF2\u53D1\u9001\uFF08\u63D0\u4EA4\u5B8C\u6210\uFF0C\u672A\u89C1 DB \u8BB0\u5F55\uFF09\xB7 \u5F85\u6838\u5BF9\uFF08\u63D0\u4EA4\u540E\u7ED3\u679C\u4E0D\u660E\uFF0C\u5148\u770B\u5FAE\u4FE1\u539F\u4F1A\u8BDD\uFF0C\u4E0D\u8981\u91CD\u590D\u70B9\u53D1\u9001\uFF09\xB7 \u5931\u8D25\u3002\u5F85\u6838\u5BF9\u4E0E\u5931\u8D25\u90FD\u4E0D\u4F1A\u81EA\u52A8\u91CD\u53D1\u3002")
    ),
    // -- 实时日志 --
    h(
      Card,
      {
        icon: "terminal",
        title: "\u5B9E\u65F6\u65E5\u5FD7",
        actions: [
          h(
            "label",
            { key: "auto", className: "wc-autoscroll", title: "\u65B0\u65E5\u5FD7\u81EA\u52A8\u6EDA\u52A8\u5230\u5E95\u90E8" },
            h("span", null, "\u81EA\u52A8\u6EDA\u52A8"),
            h(Switch, { checked: s.autoScroll, onChange: s.setAutoScroll })
          ),
          h("button", {
            key: "clear",
            className: "wc-btn wc-btn-sm",
            onClick: s.clearLogs
          }, "\u6E05\u7A7A")
        ]
      },
      h(
        "div",
        { className: "wc-log", ref: s.logBox, onWheel: (e) => {
          if (e.deltaY < 0 && s.autoScroll) s.setAutoScroll(false);
        } },
        s.logs.length === 0 ? h("span", { className: "wc-log-line", style: { color: "#6e7681" } }, "\u6682\u65E0\u65E5\u5FD7\u3002\u542F\u52A8\u6865\u63A5\u540E\u4F1A\u5728\u8FD9\u91CC\u5B9E\u65F6\u663E\u793A\u3002") : s.logs.map(
          (l) => h(
            "div",
            { className: "wc-log-line" + (l.level === "error" ? " error" : l.level === "warn" ? " warn" : ""), key: l.seq },
            h("span", { className: "wc-log-time" }, `[${fmtTime(l.time)}]`),
            l.text
          )
        )
      )
    ),
    // -- 账号与更新 --
    h(
      Card,
      { icon: "user", title: "\u8D26\u53F7\u4E0E\u66F4\u65B0", desc: "\u56FA\u5B9A\u5FAE\u4FE1\u8D26\u53F7\uFF08\u53CC\u5F00\u5B88\u536B\uFF09\u4E0E\u63D2\u4EF6\u7248\u672C\u66F4\u65B0\u3002" },
      h(
        "div",
        { className: "wc-row", style: { alignItems: "flex-end" } },
        h(
          Field,
          { label: "\u56FA\u5B9A\u8D26\u53F7\uFF08\u8D26\u53F7\u76EE\u5F55\u540D\uFF0C\u7559\u7A7A = \u81EA\u52A8\u63A2\u6D4B\uFF09", style: { flex: "1 1 260px" } },
          h("input", {
            className: "wc-input",
            value: cfg.account ?? "",
            placeholder: "\u4F8B\u5982 wxid_xxx\uFF0C\u6216\u7559\u7A7A\u81EA\u52A8",
            spellCheck: false,
            onChange: (e) => {
              void s.patch({ account: e.target.value });
            }
          })
        ),
        h("button", { className: "wc-btn", onClick: loadAccounts }, "\u679A\u4E3E\u8D26\u53F7")
      ),
      accounts.length > 0 ? h(
        "div",
        { className: "wc-actions" },
        h("span", { className: "wc-hint" }, "\u672C\u673A\u8D26\u53F7\uFF1A"),
        accounts.map(
          (a) => h("button", {
            key: a,
            className: "wc-btn wc-btn-sm" + (cfg.account === a ? " wc-btn-primary" : ""),
            onClick: () => {
              void s.patch({ account: a });
            }
          }, a)
        )
      ) : null,
      h("p", { className: "wc-hint" }, "\u53CC\u5F00\u5FAE\u4FE1\u65F6\u56FA\u5B9A\u5230\u6307\u5B9A\u8D26\u53F7\uFF0C\u907F\u514D\u8BFB\u5E93/\u53D1\u6D88\u606F\u843D\u5230\u9519\u8BEF\u8D26\u53F7\uFF1B\u6539\u5B8C\u9700\u91CD\u542F\u6865\u63A5\u3002"),
      h("div", { className: "wc-divider" }),
      h(
        "div",
        { className: "wc-inline", style: { justifyContent: "space-between" } },
        h(
          "div",
          null,
          h("div", { className: "wc-card-title" }, "\u63D2\u4EF6\u66F4\u65B0"),
          h(
            "p",
            { className: "wc-card-desc" },
            "\u9879\u76EE\u5730\u5740\uFF1A",
            h(
              "a",
              { href: `https://github.com/${cfg.github?.repo || "SunshnX/dsh-wechat-connecter"}`, target: "_blank", rel: "noreferrer", className: "wc-link" },
              `github.com/${cfg.github?.repo || "SunshnX/dsh-wechat-connecter"}`
            )
          )
        ),
        h(Segmented, {
          options: [["stable", "\u6B63\u5F0F\u7248"], ["prerelease", "\u5F00\u53D1\u7248"]],
          value: s.updateChannel,
          disabled: s.busy || s.updating,
          onChange: (v) => {
            s.setUpdateChannel(v);
            s.setUpdateResult(null);
            s.setUpdateNotice(null);
          }
        })
      ),
      h(
        "div",
        { className: "wc-actions" },
        h("button", { className: "wc-btn", disabled: s.busy || s.updating, onClick: checkUpdates }, "\u68C0\u67E5\u66F4\u65B0"),
        h("button", { className: "wc-btn wc-btn-primary", disabled: s.busy || s.updating, onClick: installUpdate }, s.updating ? "\u66F4\u65B0\u4E2D\u2026" : `\u66F4\u65B0${s.updateChannel === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248"}`),
        h("span", { className: "wc-hint" }, s.updateChannel === "stable" ? "\u53EA\u66F4\u65B0\u6807\u8BB0\u4E3A\u975E\u9884\u53D1\u5E03\u7684\u7248\u672C" : "\u5305\u542B\u9884\u53D1\u5E03\u7684\u6700\u65B0\u7248\u672C")
      ),
      s.updateProgress ? h(ProgressBar, { percent: s.updateProgress.percent, phase: s.updateProgress.phase, line: s.updateProgress.line, done: s.updateProgress.done, bad: s.updateNotice?.ok === false }) : null,
      s.updateResult ? h(
        Notice,
        { kind: s.updateResult.hasUpdate ? "warn" : "success" },
        `${s.updateResult.message}\uFF08\u5F53\u524D ${s.updateResult.currentVersion} \uFF5C ${(s.updateResult.channel ?? s.updateChannel) === "stable" ? "\u6B63\u5F0F\u7248" : "\u5F00\u53D1\u7248"}\u6700\u65B0 ${s.updateResult.latestVersion ?? "\u2014"}\uFF09`
      ) : null,
      s.updateNotice && !s.updateResult ? h(Notice, { kind: s.updateNotice.ok ? "success" : "error" }, s.updateNotice.message) : null,
      h("p", { className: "wc-hint" }, `\u66F4\u65B0\u4F1A\u81EA\u52A8\u4E0B\u8F7D\u5E76\u5B89\u88C5\u5230\u5F53\u524D DSH profile\uFF1B\u88C5\u5B8C\u9700\u5F7B\u5E95\u9000\u51FA\u5E76\u91CD\u5F00 DSH\u3002\u5FAE\u4FE1\u91CC\u53D1 /update \u9ED8\u8BA4\u66F4\u65B0\u5F00\u53D1\u7248\uFF0C/update stable \u66F4\u65B0\u6B63\u5F0F\u7248\u3002`)
    )
  );
}

// plugin-src/client/tabs/ChatTab.tsx
var React4 = __toESM(require("react"), 1);
function numInput(value, placeholder, min, max, onValue) {
  return h("input", {
    className: "wc-input",
    type: "number",
    min,
    max,
    placeholder,
    value: value ?? "",
    onChange: (e) => {
      const raw = e.target.value;
      if (raw === "") return onValue(void 0);
      onValue(Math.min(max, Math.max(min, Number(raw) || 0)));
    }
  });
}
function ChatTab() {
  const s = useWechat();
  const cfg = s.config;
  const gcfg = cfg.group;
  const [botNameNotice, setBotNameNotice] = React4.useState(null);
  const [voiceKeyInput, setVoiceKeyInput] = React4.useState("");
  const [voiceNotice, setVoiceNotice] = React4.useState(null);
  const [groupNotice, setGroupNotice] = React4.useState(null);
  const [groupEditPeer, setGroupEditPeer] = React4.useState("");
  const [groupMembers, setGroupMembers] = React4.useState([]);
  const [groupMembersLoading, setGroupMembersLoading] = React4.useState(false);
  const [groupMembersError, setGroupMembersError] = React4.useState("");
  const { refreshVoiceCred } = s;
  React4.useEffect(() => {
    refreshVoiceCred();
  }, [refreshVoiceCred, cfg.voiceApiKeySet]);
  const setPrivate = (p) => {
    void s.patch({ private: { ...cfg.private, ...p } });
  };
  const setGroup = (p) => {
    void s.patch({ group: { ...cfg.group, ...p } });
  };
  const setHumanize = (p) => {
    void s.patch({ humanize: { ...cfg.humanize, ...p } });
  };
  const useWechatNickname = () => {
    setBotNameNotice(null);
    s.api.selfNickname().then((r) => {
      const n = String(r.nickname ?? "").trim();
      if (!n) {
        setBotNameNotice("\u6CA1\u8BFB\u5230\u5FAE\u4FE1\u6635\u79F0\uFF08\u53EF\u80FD\u5FAE\u4FE1\u672A\u767B\u5F55\u6216\u8D26\u53F7\u7F13\u5B58\u65E0\u6635\u79F0\uFF09\uFF0C\u8BF7\u624B\u52A8\u586B\u5199\u7535\u8111\u5FAE\u4FE1\u767B\u5F55\u8D26\u53F7\u7684\u6635\u79F0\u3002");
        return;
      }
      return s.patch({ botName: n }).then(() => setBotNameNotice(`\u5DF2\u586B\u5165\u5FAE\u4FE1\u6635\u79F0\uFF1A${n}`));
    }).catch((e) => setBotNameNotice(String(e?.message ?? e)));
  };
  const modelValue = cfg.model?.provider && cfg.model?.model ? `${cfg.model.provider}/${cfg.model.model}` : "";
  const followLabel = s.models?.current?.provider ? `\u8DDF\u968F\u9ED8\u8BA4\uFF08${s.models.current.provider} / ${s.models.current.model}\uFF09` : "\u8DDF\u968F\u9ED8\u8BA4\uFF08\u5DE5\u4F5C\u533A\uFF09";
  const onModelChange = (v) => {
    if (!v) {
      void s.patch({ model: { provider: "", model: "" } });
      return;
    }
    const idx = v.indexOf("/");
    void s.patch({ model: { provider: v.slice(0, idx), model: v.slice(idx + 1) } });
  };
  const saveVoiceKey = () => {
    const v = voiceKeyInput.trim();
    if (!v) return;
    s.patch({}, v).then(() => {
      setVoiceKeyInput("");
      setVoiceNotice("API Key \u5DF2\u66F4\u65B0");
      refreshVoiceCred();
    }).catch((err) => setVoiceNotice(String(err?.message ?? err ?? "\u4FDD\u5B58\u5931\u8D25")));
  };
  const clearVoiceKey = () => {
    if (!window.confirm("\u5220\u9664\u5DF2\u4FDD\u5B58\u7684 API Key\uFF1F\u5220\u9664\u540E\u8BED\u97F3\u8BC6\u522B\u4F1A\u7ACB\u5373\u5173\u95ED\u3002")) return;
    s.patch({ voiceRecognition: false }, null).then(() => {
      setVoiceKeyInput("");
      setVoiceNotice("API Key \u5DF2\u6E05\u9664");
      refreshVoiceCred();
    }).catch((err) => setVoiceNotice(String(err?.message ?? err ?? "\u6E05\u9664\u5931\u8D25")));
  };
  const gDefaults = {
    enabled: false,
    idleMinutes: 60,
    window: "09:00-23:00",
    minGapMinutes: 120,
    maxPerDay: 2,
    ...gcfg.coldStart ?? {}
  };
  const gPerGroup = gcfg.perGroup ?? {};
  const groupPeers = s.sessions.filter((x) => x.binding.peerType === "group" || x.peer.endsWith("@chatroom"));
  const saveGroupPatch = (p, okText) => {
    setGroupNotice(null);
    return s.patch({ group: { ...cfg.group, ...p } }).then(() => {
      if (okText) setGroupNotice({ kind: "success", text: okText });
    }).catch((e) => setGroupNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const setGroupDefaults = (p) => {
    void saveGroupPatch(p);
  };
  const saveGroupRule = (peer, rule) => saveGroupPatch({ perGroup: { ...gPerGroup, [peer]: rule } }, "\u5DF2\u4FDD\u5B58\u8BE5\u7FA4\u8BBE\u7F6E");
  const clearGroupRule = (peer) => {
    if (!window.confirm("\u6E05\u9664\u8BE5\u7FA4\u7684\u5355\u72EC\u8BBE\u7F6E\uFF1F\u6E05\u9664\u540E\u8BE5\u7FA4\u8DDF\u968F\u5168\u5C40\u7FA4\u804A\u8BBE\u7F6E\u3002")) return;
    const next = { ...gPerGroup };
    delete next[peer];
    void saveGroupPatch({ perGroup: next }, "\u5DF2\u6E05\u9664\u8BE5\u7FA4\u5355\u72EC\u8BBE\u7F6E");
  };
  const loadGroupMembers = (peer) => {
    setGroupMembers([]);
    setGroupMembersError("");
    setGroupMembersLoading(true);
    s.api.groupMembers(peer).then((r) => setGroupMembers(r.members ?? [])).catch((e) => setGroupMembersError(String(e?.message ?? e))).finally(() => setGroupMembersLoading(false));
  };
  const toggleGroupEditor = (peer) => {
    if (groupEditPeer === peer) {
      setGroupEditPeer("");
      return;
    }
    setGroupEditPeer(peer);
    loadGroupMembers(peer);
  };
  const setMemberOverride = (peer, wxid, next) => {
    const rule = { ...gPerGroup[peer] ?? {} };
    const members = { ...rule.members ?? {} };
    if (next === null || next.mode === "follow" && next.probability === void 0) delete members[wxid];
    else members[wxid] = next;
    void saveGroupRule(peer, { ...rule, members });
  };
  const renderGroupEditor = (peer, rule) => {
    const cs = { ...gDefaults, ...rule.coldStart ?? {} };
    const ruleMembers = rule.members ?? {};
    const merged = [];
    const seen = /* @__PURE__ */ new Set();
    for (const m of groupMembers) {
      if (!m.username || seen.has(m.username)) continue;
      seen.add(m.username);
      merged.push({ username: m.username, name: m.name || m.username });
    }
    for (const wxid of Object.keys(ruleMembers)) {
      if (!seen.has(wxid)) {
        seen.add(wxid);
        merged.push({ username: wxid, name: wxid });
      }
    }
    return h(
      "div",
      { className: "wc-section", style: { marginTop: "4px" } },
      h(
        "div",
        { className: "wc-grid" },
        h(Field, { label: "\u672C\u7FA4\u63D2\u8BDD\u6982\u7387\uFF08\u7559\u7A7A\u8DDF\u968F\u5168\u5C40\uFF09" }, numInput(rule.probability, String(gcfg.probability ?? 0), 0, 100, (v) => saveGroupRule(peer, { ...rule, probability: v }))),
        h(Field, { label: "\u672C\u7FA4\u51B7\u5374\uFF08\u79D2\uFF09" }, numInput(rule.cooldownSec, String(gcfg.cooldownSec ?? 120), 0, 86400, (v) => saveGroupRule(peer, { ...rule, cooldownSec: v }))),
        h(Field, { label: "\u6BCF\u5206\u949F\u4E0A\u9650\uFF080=\u4E0D\u9650\uFF09" }, numInput(rule.maxPerMinute, String(gcfg.maxPerMinute ?? 0), 0, 600, (v) => saveGroupRule(peer, { ...rule, maxPerMinute: v }))),
        h(Field, { label: "\u8FFD\u95EE\u7A97\u53E3\uFF08\u5206\u949F\uFF09" }, numInput(rule.followUpMinutes, String(gcfg.followUpMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, followUpMinutes: v }))),
        h(Field, { label: "\u9759\u9ED8\u65F6\u957F\uFF08\u5206\u949F\uFF0C0=\u5173\uFF09" }, numInput(rule.silenceMinutes, String(gcfg.silenceMinutes ?? 0), 0, 1440, (v) => saveGroupRule(peer, { ...rule, silenceMinutes: v })))
      ),
      h(SettingRow, {
        title: "\u672C\u7FA4\u9632\u62A2\u7B54",
        desc: "\u522B\u4EBA\u6B63\u5728\u5BF9\u8BDD\u65F6\u4E0D\u968F\u673A\u63D2\u8BDD\uFF08\u70B9\u540D/\u5F15\u7528\u4E0D\u53D7\u5F71\u54CD\uFF09",
        checked: rule.antiInterrupt ?? gcfg.antiInterrupt ?? true,
        onChange: (v) => saveGroupRule(peer, { ...rule, antiInterrupt: v })
      }),
      h(SettingRow, {
        title: "\u672C\u7FA4\u51B7\u573A\u5F00\u8BDD\u9898",
        desc: "\u8BE5\u7FA4\u5B89\u9759\u591F\u4E45\u540E\u8BA9\u6A21\u578B\u6309\u4EBA\u8BBE\u81EA\u7136\u5F00\u4E2A\u8BDD\u9898\uFF08\u9700\u5728\u6B64\u5355\u72EC\u5F00\u542F\uFF09",
        checked: Boolean(rule.coldStart?.enabled),
        onChange: (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, enabled: v } })
      }),
      rule.coldStart?.enabled ? h(
        "div",
        { className: "wc-grid" },
        h(Field, { label: "\u5B89\u9759\u591A\u4E45\u540E\uFF08\u5206\u949F\uFF09" }, numInput(cs.idleMinutes, String(gDefaults.idleMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, idleMinutes: v } }))),
        h(
          Field,
          { label: "\u65F6\u95F4\u7A97" },
          h("input", {
            className: "wc-input",
            type: "text",
            placeholder: gDefaults.window,
            spellCheck: false,
            value: rule.coldStart?.window ?? "",
            onChange: (e) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, window: e.target.value } })
          })
        ),
        h(Field, { label: "\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09" }, numInput(cs.minGapMinutes, String(gDefaults.minGapMinutes), 1, 1440, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, minGapMinutes: v } }))),
        h(Field, { label: "\u6BCF\u65E5\u4E0A\u9650" }, numInput(cs.maxPerDay, String(gDefaults.maxPerDay), 0, 50, (v) => saveGroupRule(peer, { ...rule, coldStart: { ...rule.coldStart ?? {}, maxPerDay: v } })))
      ) : null,
      h("div", { className: "wc-divider" }),
      h("span", { className: "wc-label" }, "\u6210\u5458\u7EA7\u8986\u76D6"),
      groupMembersLoading ? h("p", { className: "wc-hint" }, "\u6B63\u5728\u8BFB\u53D6\u7FA4\u6210\u5458\u2026") : null,
      groupMembersError ? h("p", { className: "wc-error" }, `\u8BFB\u53D6\u7FA4\u6210\u5458\u5931\u8D25\uFF1A${groupMembersError}`) : null,
      merged.length === 0 ? h("p", { className: "wc-hint" }, "\u6682\u65E0\u6210\u5458\u540D\u5355\uFF08\u6865\u63A5\u672A\u8FD0\u884C\u6216\u8BE5\u7FA4\u6CA1\u6709\u6210\u5458\u7F13\u5B58\uFF09\u3002") : merged.map((m) => {
        const mo = ruleMembers[m.username];
        const mode = mo?.mode ?? "follow";
        return h(
          "div",
          { className: "wc-item-row", key: m.username },
          h(
            "span",
            { className: "wc-inline" },
            h("span", { className: "wc-item-title" }, m.name),
            m.name !== m.username ? h("span", { className: "wc-mono" }, m.username) : null
          ),
          h(
            "span",
            { className: "wc-inline" },
            h(
              "select",
              {
                className: "wc-select",
                style: { width: "160px" },
                value: mode,
                onChange: (e) => {
                  const v = e.target.value;
                  if (v === "follow" && mo?.probability === void 0) setMemberOverride(peer, m.username, null);
                  else setMemberOverride(peer, m.username, { mode: v, ...mo?.probability !== void 0 ? { probability: mo.probability } : {} });
                }
              },
              h("option", { value: "follow" }, "\u8DDF\u968F\u672C\u7FA4"),
              h("option", { value: "always" }, "\u666E\u901A\u53D1\u8A00\u5FC5\u56DE"),
              h("option", { value: "at_only" }, "\u4EC5\u88AB @ / \u5F15\u7528\u65F6\u56DE\u590D"),
              h("option", { value: "never" }, "\u4E0D\u56DE\u590D\u6B64\u6210\u5458")
            ),
            h(
              "div",
              { style: { width: "110px" } },
              numInput(mo?.probability, "\u5355\u72EC\u6982\u7387%", 0, 100, (v) => {
                if (v === void 0 && mode === "follow") setMemberOverride(peer, m.username, null);
                else setMemberOverride(peer, m.username, { mode, ...v !== void 0 ? { probability: v } : {} });
              })
            )
          )
        );
      }),
      h(
        "div",
        { className: "wc-actions" },
        h("button", { className: "wc-btn wc-btn-danger", onClick: () => clearGroupRule(peer) }, "\u6E05\u9664\u8BE5\u7FA4\u5355\u72EC\u8BBE\u7F6E")
      )
    );
  };
  const groupRulesFold = h(
    Fold,
    { title: "\u7FA4\u804A\u89C4\u5219\uFF08\u63D2\u8BDD\u6982\u7387 / \u9759\u9ED8\u6307\u4EE4 / \u51B7\u573A\u5F00\u8BDD\u9898 / \u6309\u7FA4\u8BBE\u7F6E\uFF09", desc: "\u9ED8\u8BA4\u5168\u90E8\u5173\u95ED\uFF1B\u6309\u7FA4\u8986\u76D6\u4F18\u5148\u4E8E\u5168\u5C40\uFF0C\u6210\u5458\u8986\u76D6\u4F18\u5148\u4E8E\u672C\u7FA4\u3002\u6982\u7387\u63D2\u8BDD\u53EA\u4F5C\u7528\u4E8E\u975E\u70B9\u540D/\u975E\u8FFD\u95EE\u7684\u666E\u901A\u95F2\u804A\uFF0C\u70B9\u540D\u4E0E\u5F15\u7528\u6C38\u8FDC\u56DE\u590D\u3002" },
    h(
      "div",
      { className: "wc-grid" },
      h(Field, { label: "\u63D2\u8BDD\u6982\u7387\uFF080-100\uFF09" }, numInput(gcfg.probability ?? 0, "0", 0, 100, (v) => setGroupDefaults({ probability: v ?? 0 }))),
      h(Field, { label: "\u63D2\u8BDD\u51B7\u5374\uFF08\u79D2\uFF09" }, numInput(gcfg.cooldownSec ?? 120, "120", 0, 86400, (v) => setGroupDefaults({ cooldownSec: v ?? 120 }))),
      h(Field, { label: "\u6BCF\u5206\u949F\u4E0A\u9650\uFF080=\u4E0D\u9650\uFF09" }, numInput(gcfg.maxPerMinute ?? 0, "0", 0, 600, (v) => setGroupDefaults({ maxPerMinute: v ?? 0 }))),
      h(Field, { label: "\u8FFD\u95EE\u7A97\u53E3\uFF08\u5206\u949F\uFF09" }, numInput(gcfg.followUpMinutes ?? 0, "0", 0, 1440, (v) => setGroupDefaults({ followUpMinutes: v ?? 0 })))
    ),
    h(SettingRow, {
      title: "\u9632\u62A2\u7B54",
      desc: "\u522B\u4EBA\u6B63\u5728\u5BF9\u8BDD\u65F6\u4E0D\u968F\u673A\u63D2\u8BDD\uFF08\u70B9\u540D/\u5F15\u7528\u4E0D\u53D7\u5F71\u54CD\uFF09",
      checked: gcfg.antiInterrupt ?? true,
      onChange: (v) => setGroupDefaults({ antiInterrupt: v })
    }),
    h(SettingRow, {
      title: "\u9759\u9ED8\u6307\u4EE4\uFF08\u4EC5\u4E3B\u4EBA\u53EF\u89E6\u53D1\uFF09",
      desc: "\u5F00\u542F\u540E\uFF0C\u4E3B\u4EBA\u5728\u7FA4\u91CC @\u673A\u5668\u4EBA \u8BF4\u300C\u95ED\u5634 / \u5B89\u9759\u70B9\u300D\u4F1A\u9759\u9ED8\u4E00\u6BB5\u65F6\u95F4\uFF1B\u4E3B\u4EBA\u518D @ \u6216\u5F15\u7528\u673A\u5668\u4EBA\u53EF\u63D0\u524D\u5524\u56DE",
      checked: (gcfg.silenceMinutes ?? 0) > 0,
      onChange: (v) => setGroupDefaults({ silenceMinutes: v ? 10 : 0 })
    }),
    (gcfg.silenceMinutes ?? 0) > 0 ? h(
      "div",
      { className: "wc-grid" },
      h(Field, { label: "\u9759\u9ED8\u65F6\u957F\uFF08\u5206\u949F\uFF09" }, numInput(gcfg.silenceMinutes ?? 10, "10", 0, 1440, (v) => setGroupDefaults({ silenceMinutes: v ?? 10 })))
    ) : null,
    h(SettingRow, {
      title: "\u51B7\u573A\u5F00\u8BDD\u9898\uFF08\u5168\u5C40\u9ED8\u8BA4\uFF09",
      desc: "\u7FA4\u91CC\u5B89\u9759\u591F\u4E45\u540E\u8BA9\u6A21\u578B\u6309\u4EBA\u8BBE\u81EA\u7136\u5F00\u4E2A\u8BDD\u9898\uFF1B\u5EFA\u8BAE\u6309\u7FA4\u5355\u72EC\u5F00\u542F",
      checked: gDefaults.enabled,
      onChange: (v) => setGroupDefaults({ coldStart: { ...gDefaults, enabled: v } })
    }),
    gDefaults.enabled ? h(
      "div",
      { className: "wc-grid" },
      h(Field, { label: "\u5B89\u9759\u591A\u4E45\u540E\uFF08\u5206\u949F\uFF09" }, numInput(gDefaults.idleMinutes, "60", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, idleMinutes: v ?? 60 } }))),
      h(
        Field,
        { label: "\u65F6\u95F4\u7A97" },
        h("input", {
          className: "wc-input",
          type: "text",
          placeholder: "09:00-23:00",
          spellCheck: false,
          value: gDefaults.window,
          onChange: (e) => setGroupDefaults({ coldStart: { ...gDefaults, window: e.target.value } })
        })
      ),
      h(Field, { label: "\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09" }, numInput(gDefaults.minGapMinutes, "120", 1, 1440, (v) => setGroupDefaults({ coldStart: { ...gDefaults, minGapMinutes: v ?? 120 } }))),
      h(Field, { label: "\u6BCF\u65E5\u4E0A\u9650" }, numInput(gDefaults.maxPerDay, "2", 0, 50, (v) => setGroupDefaults({ coldStart: { ...gDefaults, maxPerDay: v ?? 2 } })))
    ) : null,
    h("div", { className: "wc-divider" }),
    h("span", { className: "wc-label" }, `\u6309\u7FA4\u8BBE\u7F6E\uFF08${groupPeers.length}\uFF09`),
    groupPeers.length === 0 ? h("p", { className: "wc-hint" }, "\u8FD8\u6CA1\u6709\u7FA4\u804A\u7ED1\u5B9A\u5230\u4F1A\u8BDD\u3002\u6536\u5230\u7FA4\u6D88\u606F\u540E\u4F1A\u81EA\u52A8\u51FA\u73B0\u5728\u8FD9\u91CC\u3002") : h(
      "div",
      { className: "wc-list" },
      groupPeers.map((x) => {
        const rule = gPerGroup[x.peer] ?? {};
        const opened = groupEditPeer === x.peer;
        const overridden = Object.keys(rule).length > 0;
        return h(
          "div",
          { key: x.peer, className: "wc-item" },
          h(
            "div",
            { className: "wc-item-row" },
            h(
              "span",
              { className: "wc-inline" },
              h("span", { className: "wc-item-title" }, x.binding.displayName || x.peer),
              overridden ? h("span", { className: "wc-badge wc-badge-info" }, "\u5DF2\u8986\u76D6") : null
            ),
            h("button", { className: "wc-btn wc-btn-sm", onClick: () => toggleGroupEditor(x.peer) }, opened ? "\u6536\u8D77" : "\u8BBE\u7F6E")
          ),
          opened ? renderGroupEditor(x.peer, rule) : null
        );
      })
    ),
    groupNotice ? h(Notice, { kind: groupNotice.kind }, groupNotice.text) : null
  );
  const applyWorkspace = () => {
    s.setWorkspaceNotice(null);
    s.api.setWorkspace(s.workspaceInput).then((info) => {
      s.setWorkspaceInfo(info);
      s.setWorkspaceInput(info.custom);
      s.setWorkspaceNotice({ kind: "success", text: `\u5DF2\u5E94\u7528\uFF1A${info.effective}` });
      void s.refreshStatus();
    }).catch((e) => s.setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const resetWorkspace = () => {
    s.setWorkspaceNotice(null);
    s.api.setWorkspace("").then((info) => {
      s.setWorkspaceInfo(info);
      s.setWorkspaceInput("");
      s.setWorkspaceNotice({ kind: "success", text: "\u5DF2\u6062\u590D\u9ED8\u8BA4\u5DE5\u4F5C\u533A" });
      void s.refreshStatus();
    }).catch((e) => s.setWorkspaceNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  return h(
    "div",
    { className: "wc-pane" },
    // -- 基础与模型 --
    h(
      Card,
      { icon: "chat", title: "\u5BF9\u8BDD\u57FA\u7840", desc: "\u673A\u5668\u4EBA\u8EAB\u4EFD\u3001\u6A21\u578B\u8DEF\u7531\u3001\u53D1\u9001\u901A\u9053\u4E0E\u56FE\u7247/\u5B9A\u65F6\u6295\u9012\u5F00\u5173\u3002" },
      h(
        Field,
        { label: "\u673A\u5668\u4EBA\u6635\u79F0\uFF08\u7528\u4E8E\u5224\u65AD @ / \u70B9\u540D\uFF09" },
        h(
          "div",
          { className: "wc-input-group" },
          h("input", {
            className: "wc-input",
            value: cfg.botName,
            placeholder: "\u5C0F\u9CB8\uFF08\u586B\u7535\u8111\u5FAE\u4FE1\u767B\u5F55\u8D26\u53F7\u7684\u6635\u79F0\uFF09",
            onChange: (e) => {
              setBotNameNotice(null);
              void s.patch({ botName: e.target.value });
            }
          }),
          h("button", {
            className: "wc-btn",
            disabled: s.status !== "running",
            title: s.status !== "running" ? "\u6865\u63A5\u8FD0\u884C\u4E2D\u624D\u80FD\u8BFB\u53D6\u5FAE\u4FE1\u6635\u79F0" : "\u8BFB\u53D6\u7535\u8111\u5FAE\u4FE1\u767B\u5F55\u8D26\u53F7\u7684\u6635\u79F0\u5E76\u586B\u5165",
            onClick: useWechatNickname
          }, "\u4F7F\u7528\u5FAE\u4FE1\u6635\u79F0")
        ),
        botNameNotice ? h("p", { className: "wc-hint" }, botNameNotice) : null,
        !cfg.botName ? h("p", { className: "wc-hint" }, "\u7559\u7A7A\u4F1A\u964D\u4F4E\u7FA4\u804A @ \u5224\u5B9A\u51C6\u786E\u5EA6\uFF0C\u5EFA\u8BAE\u586B\u5199\u6216\u70B9\u300C\u4F7F\u7528\u5FAE\u4FE1\u6635\u79F0\u300D\u3002") : null
      ),
      h(
        "div",
        { className: "wc-grid" },
        h(
          Field,
          { label: "\u6A21\u578B" },
          h(
            "select",
            { className: "wc-select", value: modelValue, onChange: (e) => onModelChange(e.target.value) },
            h("option", { value: "" }, followLabel),
            ...(s.models?.groups ?? []).map(
              (g) => h(
                "optgroup",
                { label: g.name, key: g.id },
                ...g.models.map((m) => h("option", { value: `${g.id}/${m.id}`, key: m.id }, m.name))
              )
            )
          )
        ),
        h(
          Field,
          { label: "\u53D1\u9001\u901A\u9053" },
          h(
            "select",
            { className: "wc-select", value: cfg.sendMode, onChange: (e) => {
              void s.patch({ sendMode: e.target.value });
            } },
            h("option", { value: "auto" }, "\u81EA\u52A8\uFF08\u540E\u53F0\u5931\u8D25\u56DE\u9000\u524D\u53F0\uFF09"),
            h("option", { value: "front" }, "\u524D\u53F0 UIA"),
            h("option", { value: "bg" }, "\u540E\u53F0 PostMessage")
          )
        )
      ),
      h(SettingRow, { title: "\u542F\u52A8 DSH \u81EA\u52A8\u542F\u52A8\u6865\u63A5", desc: "\u6253\u5F00 DSH \u540E\u81EA\u52A8\u62C9\u8D77 Python \u6865\u63A5\u8FDB\u7A0B", checked: cfg.autoStart, onChange: (v) => {
        void s.patch({ autoStart: v });
      } }),
      h(SettingRow, { title: "\u5B9A\u65F6\u4EFB\u52A1\u6295\u9012", desc: "\u5B9A\u65F6/\u8BA1\u5212\u4EFB\u52A1\u5728\u7ED1\u5B9A\u4F1A\u8BDD\u91CC\u7684\u56DE\u590D\u4E5F\u53D1\u5230\u5FAE\u4FE1", checked: cfg.scheduledDelivery, onChange: (v) => {
        void s.patch({ scheduledDelivery: v });
      } }),
      h(SettingRow, {
        title: "\u628A\u56FE\u7247\u53D1\u7ED9\u6A21\u578B\u770B",
        desc: "\u6536\u5230\u56FE\u7247\u65F6\u4E0B\u8F7D\u5E76\u4FDD\u7559\u6E90\u6587\u4EF6\uFF0C\u4F5C\u4E3A\u56FE\u7247\u76F4\u63A5\u6295\u7ED9\u591A\u6A21\u6001\u6A21\u578B\u5206\u6790\uFF08\u9700\u8981\u89C6\u89C9\u6A21\u578B\uFF1B\u5931\u8D25\u81EA\u52A8\u9000\u56DE\u300C[\u56FE\u7247]\u300D\u6587\u5B57\uFF09",
        checked: cfg.media?.sendImages ?? true,
        onChange: (v) => {
          void s.patch({ media: { ...cfg.media ?? { sendImages: true }, sendImages: v } });
        }
      }),
      h(
        Fold,
        { title: "\u5DE5\u4F5C\u533A\uFF08\u65B0\u5EFA\u4F1A\u8BDD\u7684\u8FD0\u884C\u76EE\u5F55\uFF09", desc: "\u5FAE\u4FE1\u5BF9\u7AEF\u65B0\u5EFA\u4F1A\u8BDD\u4F1A\u5728\u6B64\u76EE\u5F55\u4E0B\u8FD0\u884C\uFF1B\u4FEE\u6539\u53EA\u5F71\u54CD\u4E4B\u540E\u65B0\u5EFA\u7684\u4F1A\u8BDD\uFF0C\u5DF2\u6709\u4F1A\u8BDD\u4FDD\u6301\u539F\u76EE\u5F55\u3002" },
        h(
          Field,
          { label: "\u81EA\u5B9A\u4E49\u5DE5\u4F5C\u533A\u76EE\u5F55\uFF08\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u7559\u7A7A = \u9ED8\u8BA4\uFF09" },
          h("input", {
            className: "wc-input",
            value: s.workspaceInput,
            placeholder: s.workspaceInfo?.default ?? "",
            spellCheck: false,
            onChange: (e) => s.setWorkspaceInput(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter") applyWorkspace();
            }
          })
        ),
        h(
          "div",
          { className: "wc-actions" },
          h("button", { className: "wc-btn wc-btn-primary", onClick: applyWorkspace }, "\u5E94\u7528"),
          h("button", { className: "wc-btn", onClick: resetWorkspace }, "\u6062\u590D\u9ED8\u8BA4"),
          s.workspaceNotice ? h("span", { className: s.workspaceNotice.kind === "error" ? "wc-error" : "wc-success" }, s.workspaceNotice.text) : null
        ),
        s.workspaceInfo?.fallback ? h(
          Notice,
          { kind: "warn" },
          `\u914D\u7F6E\u7684\u76EE\u5F55\u65E0\u6548\uFF08${s.workspaceInfo.reason === "not-absolute" ? "\u4E0D\u662F\u7EDD\u5BF9\u8DEF\u5F84" : "\u4E0D\u5B58\u5728\u6216\u4E0D\u662F\u76EE\u5F55"}\uFF09\uFF0C\u5DF2\u56DE\u9000\u9ED8\u8BA4\u5DE5\u4F5C\u533A\uFF1A${s.workspaceInfo.effective}\u3002\u8BF7\u4FEE\u6B63\u8DEF\u5F84\u6216\u70B9\u300C\u6062\u590D\u9ED8\u8BA4\u300D\u3002`
        ) : null,
        h(
          "p",
          { className: "wc-hint" },
          `\u5F53\u524D\u751F\u6548\uFF1A${s.workspaceInfo?.effective ?? "\u2026"}` + (s.workspaceInfo?.custom ? s.workspaceInfo?.configuredValid === false ? "\uFF08\u914D\u7F6E\u65E0\u6548\uFF0C\u5DF2\u56DE\u9000\u9ED8\u8BA4\uFF09" : "\uFF08\u81EA\u5B9A\u4E49\uFF09" : "\uFF08\u9ED8\u8BA4\uFF09")
        )
      )
    ),
    // -- 私聊与群聊 --
    h(
      Card,
      { icon: "zap", title: "\u89E6\u53D1\u89C4\u5219", desc: "\u4EC0\u4E48\u65F6\u5019\u56DE\u590D\u3001\u7FA4\u804A\u600E\u4E48\u53C2\u4E0E\u3002" },
      h(
        "div",
        { className: "wc-section" },
        h("span", { className: "wc-label" }, "\u79C1\u804A"),
        h(SettingRow, { title: "\u79C1\u804A\u56DE\u590D", checked: cfg.private.enabled, onChange: (v) => setPrivate({ enabled: v }) }),
        h(SettingRow, { title: "\u79C1\u804A\u6D88\u606F\u5E26\u65F6\u95F4\u6233", desc: "\u6BCF\u6761\u6D88\u606F\u524D\u52A0\u53D1\u9001\u65F6\u95F4\uFF0C\u907F\u514D\u6A21\u578B\u628A\u4E0D\u540C\u65F6\u6BB5\u7684\u6D88\u606F\u6DF7\u4E3A\u4E00\u65F6", checked: cfg.private.timestamp ?? true, onChange: (v) => setPrivate({ timestamp: v }) }),
        h(
          Field,
          { label: "\u79C1\u804A\u56DE\u590D\u7B56\u7565" },
          h(
            "select",
            { className: "wc-select", value: cfg.private.replyStrategy, onChange: (e) => setPrivate({ replyStrategy: e.target.value }) },
            h("option", { value: "always" }, "\u59CB\u7EC8\u56DE\u590D"),
            h("option", { value: "mention" }, "\u4EC5\u70B9\u540D / \u89E6\u53D1\u8BCD\u65F6\u56DE\u590D")
          )
        )
      ),
      h(
        "div",
        { className: "wc-section" },
        h("span", { className: "wc-label" }, "\u7FA4\u804A"),
        h(SettingRow, { title: "\u7FA4\u804A\u56DE\u590D", checked: cfg.group.enabled, onChange: (v) => setGroup({ enabled: v }) }),
        h(SettingRow, { title: "\u7FA4\u804A\u9700 @ / \u70B9\u540D\u624D\u56DE\u590D", checked: cfg.group.requireAt, onChange: (v) => setGroup({ requireAt: v }) }),
        h(
          Field,
          { label: "\u7FA4\u804A\u5408\u5E76\u6700\u5927\u7B49\u5F85\uFF08\u6BEB\u79D2\uFF09", style: { maxWidth: "220px" } },
          h("input", {
            className: "wc-input",
            type: "number",
            min: 0,
            step: 100,
            value: cfg.group.batchMaxWaitMs ?? 5e3,
            onChange: (e) => setGroup({ batchMaxWaitMs: Math.max(0, Number(e.target.value) || 0) })
          })
        ),
        groupRulesFold
      )
    ),
    // -- 拟人化 --
    h(
      Card,
      { icon: "smile", title: "\u62DF\u4EBA\u5316", desc: "\u628A\u957F\u56DE\u590D\u62C6\u6210\u77ED\u6C14\u6CE1\uFF0C\u6309\u771F\u4EBA\u8282\u594F\u53D1\u9001\u3002" },
      h(SettingRow, { title: "\u957F\u56DE\u590D\u62C6\u6210\u591A\u6761\u77ED\u6C14\u6CE1", desc: "\u50CF\u771F\u4EBA\u53D1\u5FAE\u4FE1\u4E00\u6837\u5206\u6BB5", checked: cfg.humanize.splitLongReply, onChange: (v) => setHumanize({ splitLongReply: v }) }),
      h(SettingRow, { title: "\u4EC5\u53BB\u6389\u53E5\u5C3E\u53E5\u53F7", desc: "\u5176\u4ED6\u6807\u70B9\u4FDD\u7559", checked: cfg.humanize.stripTrailingPunct, onChange: (v) => setHumanize({ stripTrailingPunct: v }) }),
      h(SettingRow, { title: "\u53CD\u9E66\u9E49\u5B66\u820C\u53BB\u91CD", desc: "\u4E0D\u91CD\u590D\u5BF9\u65B9\u539F\u8BDD", checked: cfg.humanize.dedupeRepeat, onChange: (v) => setHumanize({ dedupeRepeat: v }) }),
      h(SettingRow, { title: "\u6A21\u62DF\u771F\u4EBA\u6253\u5B57\u5EF6\u8FDF", desc: "\u53D1\u9001\u524D\u6309\u5B57\u6570\u505C\u987F\uFF0C\u6A21\u62DF\u771F\u4EBA\u9010\u5B57\u8F93\u5165", checked: cfg.humanize.typingDelay, onChange: (v) => setHumanize({ typingDelay: v }) }),
      cfg.humanize.typingDelay ? h(
        "div",
        { className: "wc-grid" },
        h(
          Field,
          { label: "\u6BCF\u5B57\u5EF6\u8FDF\uFF08\u6BEB\u79D2\uFF09" },
          h("input", { className: "wc-input", type: "number", min: 0, step: 10, value: cfg.humanize.typingDelayPerCharMs, onChange: (e) => setHumanize({ typingDelayPerCharMs: Math.max(0, Number(e.target.value) || 0) }) })
        ),
        h(
          Field,
          { label: "\u5355\u6761\u4E0A\u9650\uFF08\u6BEB\u79D2\uFF09" },
          h("input", { className: "wc-input", type: "number", min: 0, step: 500, value: cfg.humanize.typingDelayMaxMs, onChange: (e) => setHumanize({ typingDelayMaxMs: Math.max(0, Number(e.target.value) || 0) }) })
        )
      ) : null,
      cfg.humanize.typingDelay ? h("p", { className: "wc-hint" }, `\u4F8B\uFF1A100 \u5B57 \u2248 ${Math.min(100 * cfg.humanize.typingDelayPerCharMs, cfg.humanize.typingDelayMaxMs) / 1e3}s \u540E\u53D1\u51FA`) : null,
      h(
        Fold,
        { title: "\u6C14\u6CE1\u4E0E\u5408\u5E76\u7EC6\u8282" },
        h(
          "div",
          { className: "wc-grid" },
          h(
            Field,
            { label: "\u5355\u6761\u6C14\u6CE1\u4E0A\u9650\uFF08\u5B57\uFF09" },
            h("input", { className: "wc-input", type: "number", min: 20, step: 10, value: cfg.humanize.maxBubbleChars ?? 120, onChange: (e) => setHumanize({ maxBubbleChars: Math.max(20, Number(e.target.value) || 120) }) })
          ),
          h(
            Field,
            { label: "\u79C1\u804A\u5408\u5E76\u7A97\u53E3\uFF08\u6BEB\u79D2\uFF0C0=\u5173\u95ED\uFF09" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 100, value: cfg.humanize.mergeWindowMs ?? 1500, onChange: (e) => setHumanize({ mergeWindowMs: Math.max(0, Number(e.target.value) || 0) }) })
          ),
          h(
            Field,
            { label: "\u6C14\u6CE1\u95F4\u9694\uFF08\u6BEB\u79D2\uFF09" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 50, value: cfg.humanize.bubbleGapMs ?? 400, onChange: (e) => setHumanize({ bubbleGapMs: Math.max(0, Number(e.target.value) || 0) }) })
          )
        ),
        h("p", { className: "wc-hint" }, "\u5BF9\u65B9\u8FDE\u53D1\u591A\u6761\u65F6\uFF0C\u7B49\u5B89\u9759\u7A97\u53E3\u7ED3\u675F\u518D\u5408\u5E76\u6210\u4E00\u6B21\u56DE\u590D\uFF1B\u8BED\u97F3/\u56FE\u7247/\u94FE\u63A5\u4E0D\u5408\u5E76\uFF0C\u7ACB\u5373\u56DE\u590D\u3002")
      )
    ),
    // -- 语音 --
    h(
      Card,
      { icon: "mic", title: "\u8BED\u97F3\u8F6C\u6587\u5B57", desc: "\u5BF9\u65B9\u53D1\u7684\u8BED\u97F3\u81EA\u52A8\u8BC6\u522B\u6210\u6587\u5B57\uFF08\u4E91\u7AEF ASR\uFF09\uFF0C\u53D1\u7ED9\u6A21\u578B\u65F6\u5E26 [\u8BED\u97F3\u6D88\u606F] \u6807\u8BC6\u3002" },
      h(SettingRow, {
        title: "\u8BED\u97F3\u8F6C\u6587\u5B57",
        desc: s.voiceCred.source === "manual" ? "\u5DF2\u586B\u5199 API Key\uFF0C\u5BF9\u65B9\u53D1\u7684\u8BED\u97F3\u4F1A\u8BC6\u522B\u6210\u6587\u5B57" : s.voiceCred.source === "dsh-file" ? "\u5C1A\u672A\u586B\u5199 API Key" : "\u5FC5\u987B\u5148\u586B\u5199 API Key \u624D\u80FD\u5F00\u542F\u8BED\u97F3\u8BC6\u522B",
        checked: Boolean(cfg.voiceRecognition),
        disabled: !s.voiceCred.available && !cfg.voiceRecognition,
        onChange: (v) => {
          if (v && !s.voiceCred.available) {
            setVoiceNotice("\u65E0\u6CD5\u5F00\u542F\uFF1A\u8BF7\u5148\u5728\u4E0B\u65B9\u586B\u5199 API Key");
            return;
          }
          s.patch({ voiceRecognition: v }).catch((err) => setVoiceNotice(String(err?.message ?? err ?? "\u5F00\u542F\u5931\u8D25")));
        }
      }),
      cfg.voiceRecognition && !s.voiceCred.available ? h(Notice, { kind: "error" }, "\u8BED\u97F3\u8BC6\u522B\u5DF2\u5F00\u542F\u4F46\u7F3A\u5C11 API Key\uFF0C\u8BC6\u522B\u4F1A\u5931\u8D25\u3002\u8BF7\u586B\u5199\u6216\u5173\u95ED\u8BE5\u5F00\u5173\u3002") : null,
      voiceNotice ? h(Notice, { kind: "info" }, voiceNotice) : null,
      cfg.voiceRecognition || !s.voiceCred.available ? h(
        Fold,
        { title: "\u8BED\u97F3\u670D\u52A1\u914D\u7F6E\uFF08API Key / \u670D\u52A1\u5546 / \u63A5\u53E3\u5730\u5740\uFF09", defaultOpen: !s.voiceCred.available },
        h(
          "div",
          { className: "wc-grid" },
          h(
            Field,
            { label: "\u670D\u52A1\u5546" },
            h(
              "select",
              { className: "wc-select", value: cfg.voice?.provider ?? "deepseek", onChange: (e) => {
                void s.patch({ voice: { ...cfg.voice, provider: e.target.value } });
              } },
              h("option", { value: "deepseek" }, "DeepSeek"),
              h("option", { value: "openai" }, "OpenAI \u517C\u5BB9")
            )
          ),
          h(
            Field,
            { label: "API Key", hint: cfg.voiceApiKeySet ? `\u5DF2\u914D\u7F6E ${cfg.voiceApiKeyMask ?? ""}` : void 0 },
            h(
              "div",
              { className: "wc-input-group" },
              h("input", {
                className: "wc-input",
                type: "password",
                autoComplete: "new-password",
                placeholder: cfg.voiceApiKeySet ? "\u7559\u7A7A\u5219\u4FDD\u6301\u73B0\u6709 Key" : "sk-\u2026",
                value: voiceKeyInput,
                onChange: (e) => {
                  setVoiceNotice(null);
                  setVoiceKeyInput(e.target.value);
                },
                onKeyDown: (e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                },
                onBlur: saveVoiceKey
              }),
              cfg.voiceApiKeySet ? h("button", { className: "wc-btn wc-btn-danger", onClick: clearVoiceKey }, "\u6E05\u9664") : null
            )
          ),
          h(
            Field,
            { label: "\u63A5\u53E3\u5730\u5740\uFF08\u7559\u7A7A = \u5B98\u65B9\uFF09" },
            h("input", {
              className: "wc-input",
              type: "text",
              placeholder: (cfg.voice?.provider ?? "deepseek") === "deepseek" ? "https://api.deepseek.com/v1/tools/asr" : "OpenAI \u517C\u5BB9 ASR \u5730\u5740",
              value: cfg.voice?.baseUrl ?? "",
              onChange: (e) => {
                void s.patch({ voice: { ...cfg.voice, baseUrl: e.target.value } });
              }
            })
          )
        ),
        h("p", { className: "wc-hint" }, "\u5BC6\u94A5\u5B58\u653E\u5728 secrets.json\uFF08\u4EC5\u5F53\u524D\u7528\u6237\u53EF\u8BFB\uFF09\uFF0C\u4E0D\u56DE\u663E\u660E\u6587\uFF1B\u6BCF\u6761\u8BED\u97F3\u90FD\u4F1A\u8C03\u7528\u4E91\u7AEF\u63A5\u53E3\u3002\u6539\u5B8C\u9700\u91CD\u542F\u6865\u63A5\u751F\u6548\u3002")
      ) : null
    )
  );
}

// plugin-src/client/tabs/PersonaTab.tsx
var React5 = __toESM(require("react"), 1);
function PersonaTab() {
  const s = useWechat();
  const cfg = s.config;
  const [kind, setKind] = React5.useState("persona");
  const [name, setName] = React5.useState("");
  const [content, setContent] = React5.useState("");
  const [editing, setEditing] = React5.useState(null);
  const [notice, setNotice] = React5.useState(null);
  const [error, setError] = React5.useState(null);
  const [memesNotice, setMemesNotice] = React5.useState(null);
  const fileRef = React5.useRef(null);
  const editorRef = React5.useRef(null);
  const { refreshLore, refreshPresets } = s;
  React5.useEffect(() => {
    refreshLore();
    refreshPresets();
  }, [refreshLore, refreshPresets]);
  const label = kind === "persona" ? "\u4EBA\u8BBE" : "\u4E16\u754C\u4E66";
  const items = kind === "persona" ? s.loreList?.personas ?? [] : s.loreList?.worldbooks ?? [];
  const switchKind = (k) => {
    setKind(k);
    setEditing(null);
    setName("");
    setContent("");
    setNotice(null);
    setError(null);
  };
  const startEdit = (n) => {
    setEditing(n);
    setName(n);
    setNotice(null);
    setError(null);
    if (editorRef.current) editorRef.current.open = true;
    s.api.loreRead(kind, n).then((r) => setContent(r.content ?? "")).catch(() => setContent(""));
  };
  const resetEditor = () => {
    setEditing(null);
    setName("");
    setContent("");
    setError(null);
  };
  const saveLore = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("\u540D\u5B57\u4E0D\u80FD\u4E3A\u7A7A");
      return;
    }
    if (!content.trim()) {
      setError("\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
      return;
    }
    setError(null);
    s.api.loreSave(kind, trimmed, content).then(() => {
      setNotice(`\u5DF2\u4FDD\u5B58\u300C${trimmed}\u300D\u5230 ${kind === "persona" ? "personas" : "worldbooks"}/`);
      resetEditor();
      refreshLore();
    }).catch((err) => setError(String(err?.message ?? err ?? "\u4FDD\u5B58\u5931\u8D25")));
  };
  const importFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      if (!text.trim()) {
        setError("\u6587\u4EF6\u662F\u7A7A\u7684");
        return;
      }
      setContent(text);
      const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const base = file.name.replace(/\.(md|markdown|txt)$/i, "");
      if (!name.trim()) setName((heading || base).slice(0, 40));
      setError(null);
      setNotice(`\u5DF2\u5BFC\u5165 ${file.name}\uFF08${text.length} \u5B57\u7B26\uFF09\uFF0C\u786E\u8BA4\u65E0\u8BEF\u540E\u70B9\u300C\u4FDD\u5B58\u300D`);
      if (editorRef.current) editorRef.current.open = true;
    };
    reader.onerror = () => setError("\u8BFB\u53D6\u6587\u4EF6\u5931\u8D25");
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
        title: "\u89D2\u8272\u8BBE\u5B9A",
        desc: kind === "persona" ? "\u4EBA\u8BBE\u4F5C\u4E3A\u7CFB\u7EDF\u63D0\u793A\u8BCD\u6CE8\u5165\u5FAE\u4FE1\u4F1A\u8BDD\uFF08\u6700\u9AD8\u4F18\u5148\u7EA7\uFF09\uFF0C\u6B63\u6587\u5B58\u4E3A\u72EC\u7ACB .md \u6587\u4EF6\uFF0C\u53EF\u76F4\u63A5\u7F16\u8F91\u3001\u5907\u4EFD\u3001\u5206\u4EAB\u3002\u5207\u6362\u540E\u5BF9\u65B0\u4F1A\u8BDD\u751F\u6548\uFF0C\u5DF2\u6709\u4F1A\u8BDD\u91CD\u542F\u540E\u751F\u6548\u3002" : "\u4E16\u754C\u4E66\u662F\u4E16\u754C\u89C2 / \u5730\u540D / \u4EBA\u7269\u5173\u7CFB\u7684\u8BBE\u5B9A\u96C6\uFF0C\u6309\u5173\u952E\u8BCD\u89E6\u53D1\u6CE8\u5165\u3002\u5199\u6CD5\uFF1A\u6BCF\u4E2A # \u6807\u9898\u5F00\u4E00\u4E2A\u6761\u76EE\uFF0C\u6807\u9898\u4E0B\u5199\u300C\u5173\u952E\u8BCD: \u661F\u6D77, \u5B66\u9662\u300D\uFF1B\u4E0D\u5199\u5173\u952E\u8BCD\u7684\u6761\u76EE\u6BCF\u8F6E\u5E38\u9A7B\u3002",
        actions: h(Segmented, {
          options: [["persona", "\u4EBA\u8BBE"], ["worldbook", "\u4E16\u754C\u4E66"]],
          value: kind,
          onChange: switchKind
        })
      },
      items.length === 0 ? h("p", { className: "wc-hint" }, kind === "persona" ? "\u8FD8\u6CA1\u6709\u4EBA\u8BBE\u6587\u4EF6\uFF0C\u5C55\u5F00\u4E0B\u65B9\u300C\u65B0\u5EFA / \u7F16\u8F91\u300D\u521B\u5EFA\u6216\u5BFC\u5165 .md\u3002" : "\u8FD8\u6CA1\u6709\u4E16\u754C\u4E66\uFF0C\u5C55\u5F00\u4E0B\u65B9\u300C\u65B0\u5EFA / \u7F16\u8F91\u300D\u521B\u5EFA\u3002") : h(
        "div",
        { className: "wc-list" },
        items.map(
          (item) => h(
            "div",
            { className: "wc-item", key: item.name },
            h(
              "div",
              { className: "wc-item-row" },
              h(
                "span",
                { className: "wc-inline" },
                h("span", { className: "wc-item-title" }, item.name),
                item.active ? h(Badge, { tone: "running" }, "\u5F53\u524D") : null,
                h(
                  "span",
                  { className: "wc-mono" },
                  kind === "persona" ? `${(item.size / 1024).toFixed(1)} KB` : `${item.entries ?? 0} \u6761\u76EE \xB7 ${item.keys ?? 0} \u5173\u952E\u8BCD`
                )
              ),
              h(
                "span",
                { className: "wc-actions" },
                item.active ? h("button", { className: "wc-btn wc-btn-sm", onClick: () => {
                  void s.api.loreSetActive(kind, "").then(refreshLore);
                } }, "\u505C\u7528") : h("button", { className: "wc-btn wc-btn-sm", onClick: () => {
                  void s.api.loreSetActive(kind, item.name).then(refreshLore);
                } }, "\u542F\u7528"),
                h("button", { className: "wc-btn wc-btn-sm", onClick: () => startEdit(item.name) }, "\u7F16\u8F91"),
                h("button", {
                  className: "wc-btn wc-btn-sm wc-btn-danger",
                  onClick: () => {
                    if (window.confirm(`\u5220\u9664${label}\u300C${item.name}\u300D\uFF1F`)) void s.api.loreDelete(kind, item.name).then(refreshLore);
                  }
                }, "\u5220\u9664")
              )
            ),
            h("div", { className: "wc-item-preview" }, item.preview || "\uFF08\u7A7A\uFF09")
          )
        )
      ),
      h(
        "details",
        { className: "wc-fold", ref: editorRef, open: editing ? true : void 0 },
        h("summary", null, editing ? `\u7F16\u8F91${label}\u300C${editing}\u300D` : `\u65B0\u5EFA / \u7F16\u8F91${label}`),
        h(
          "div",
          { className: "wc-fold-body" },
          h(
            Field,
            { label: `\u540D\u79F0` },
            h("input", {
              className: "wc-input",
              value: name,
              placeholder: kind === "persona" ? "\u5C0F\u9CB8" : "\u661F\u6D77\u5B66\u9662",
              onChange: (e) => setName(e.target.value)
            })
          ),
          h(
            Field,
            { label: "\u5185\u5BB9\uFF08Markdown\uFF09" },
            h("textarea", {
              className: "wc-textarea",
              style: { minHeight: kind === "worldbook" ? 180 : 260 },
              value: content,
              onChange: (e) => setContent(e.target.value)
            })
          ),
          h(
            "div",
            { className: "wc-actions" },
            h("button", { className: "wc-btn wc-btn-primary", onClick: saveLore }, `\u4FDD\u5B58${label}`),
            h("button", { className: "wc-btn", onClick: () => fileRef.current?.click() }, "\u5BFC\u5165 .md"),
            h("input", { ref: fileRef, type: "file", accept: ".md,.markdown,.txt,text/markdown,text/plain", style: { display: "none" }, onChange: importFile }),
            editing ? h("button", { className: "wc-btn", onClick: resetEditor }, "\u53D6\u6D88\u7F16\u8F91") : null,
            notice ? h("span", { className: "wc-success" }, notice) : null,
            error ? h("span", { className: "wc-error" }, error) : null
          )
        )
      )
    ),
    // -- 梗库 --
    h(
      Card,
      { icon: "tag", title: "\u81EA\u52A8\u61C2\u6897\uFF08\u79BB\u7EBF\u8BCD\u5E93\uFF09", desc: "\u6536\u5230\u6D88\u606F\u65F6\u5148\u67E5\u672C\u5730\u8BCD\u5E93\uFF0C\u547D\u4E2D\u7684\u6897\u628A\u91CA\u4E49\u62FC\u8FDB\u672C\u8F6E\u4E0A\u4E0B\u6587\uFF0C\u6A21\u578B\u65E0\u9700\u4E3B\u52A8\u63D0\u95EE\u3002" },
      h(SettingRow, {
        title: "\u542F\u7528\u81EA\u52A8\u61C2\u6897",
        desc: s.loreList ? `\u5F53\u524D\u8BCD\u5E93 ${s.loreList.memesCount} \u6761` : "\u8BCD\u5E93\u72B6\u6001\u52A0\u8F7D\u4E2D\u2026",
        checked: cfg.memes?.enabled !== false,
        onChange: (v) => {
          void s.patch({ memes: { ...cfg.memes, enabled: v } });
        }
      }),
      h(
        "div",
        { className: "wc-actions" },
        h("button", {
          className: "wc-btn",
          disabled: s.memesStatus.downloading,
          onClick: () => {
            setMemesNotice(null);
            s.api.downloadMemes().then((r) => {
              setMemesNotice(r.message);
              void s.refreshStatus();
            }).catch((err) => setMemesNotice(String(err?.message ?? err ?? "\u4E0B\u8F7D\u5931\u8D25")));
          }
        }, s.memesStatus.downloading ? "\u4E0B\u8F7D\u4E2D\u2026" : "\u8054\u7F51\u4E0B\u8F7D\u79BB\u7EBF\u8BCD\u5E93"),
        h("span", { className: "wc-hint" }, "\u4ECE\u9879\u76EE release \u62C9\u5B8C\u6574\u8BCD\u5E93\uFF1B\u624B\u5DE5\u6539\u8FC7\u6216\u81EA\u5EFA\u7684\u8BCD\u6761\u4F1A\u4FDD\u7559\uFF0C\u53EA\u8865\u7F3A\u7684\u3002")
      ),
      s.memesStatus.progress ? h(ProgressBar, {
        percent: s.memesStatus.progress.percent,
        phase: s.memesStatus.progress.phase,
        line: s.memesStatus.progress.line,
        done: s.memesStatus.progress.done,
        bad: s.memesStatus.progress.phase === "\u5931\u8D25"
      }) : null,
      memesNotice ? h(Notice, { kind: "info" }, memesNotice) : null,
      h(
        Fold,
        { title: "\u8BCD\u5E93\u6587\u4EF6\u4E0E\u683C\u5F0F" },
        h("p", { className: "wc-hint" }, "\u8BCD\u5E93\u6587\u4EF6\uFF1A", h("code", { className: "wc-graph-path" }, s.loreList?.dirs?.memes ?? "memes.json")),
        h("p", { className: "wc-hint" }, "\u952E\u662F\u6897\u540D\uFF0C\u503C\u91CC\u5199 summary\uFF08\u91CA\u4E49\uFF09/ aliases\uFF08\u522B\u540D\uFF09/ usage\uFF08\u600E\u4E48\u63A5\uFF09/ origin\uFF08\u51FA\u5904\uFF09\u3002\u8BCD\u6761\u540D\u5EFA\u8BAE \u22652 \u5B57\uFF0C\u5355\u5B57\u6897\u8BF7\u8865\u522B\u540D\uFF08\u5982\u300C\u5178\u300D\u52A0\u300C\u5178\u4E2D\u5178 / \u592A\u5178\u4E86\u300D\uFF09\uFF0C\u5426\u5219\u5BB9\u6613\u8BEF\u4E2D\u300C\u5B57\u5178\u300D\u8FD9\u7C7B\u8BCD\u3002\u6539\u5B8C\u4E0B\u4E00\u8F6E\u751F\u6548\u3002")
      )
    ),
    // -- Agent 预设 --
    h(
      Card,
      { icon: "sliders", title: "\u65B0\u5EFA\u4F1A\u8BDD\u7684 Agent \u9884\u8BBE", desc: "\u63D2\u4EF6\u81EA\u52A8\u65B0\u5EFA\u4F1A\u8BDD\u65F6\u6302\u8F7D\u8FD9\u4E2A Agent \u9884\u8BBE\uFF08\u5982\u300C\u804A\u5929\u6A21\u5F0F\u300D\uFF09\u3002\u53EA\u5F71\u54CD\u4E4B\u540E\u65B0\u5EFA\u7684\u4F1A\u8BDD\uFF1B\u9009\u300C\u4E0D\u6307\u5B9A\u300D\u5219\u4E0D\u6302\u4EFB\u4F55\u9884\u8BBE\u3002" },
      s.presetInfo && !s.presetInfo.available ? h(Notice, { kind: "info" }, "\u5F53\u524D DSH \u6CA1\u6709 agentPresets \u670D\u52A1\uFF08\u9700\u8981 0.3.0+\uFF09\uFF0C\u6B64\u9879\u4E0D\u751F\u6548\u3002") : h(
        Field,
        { label: "Agent \u9884\u8BBE" },
        h(
          "select",
          {
            className: "wc-select",
            value: cfg.agentPreset ?? "",
            onChange: (e) => {
              void s.patch({ agentPreset: e.target.value });
            }
          },
          h("option", { value: "" }, "\u4E0D\u6307\u5B9A\uFF08\u9ED8\u8BA4\uFF09"),
          (s.presetInfo?.presets ?? []).map(
            (p) => h(
              "option",
              { key: p.id, value: p.id, disabled: p.broken },
              `${p.name && p.name !== p.id ? `${p.name}\uFF08${p.id}\uFF09` : p.id}${p.broken ? " [\u4E0D\u53EF\u7528]" : ""}`
            )
          )
        )
      )
    )
  );
}

// plugin-src/client/tabs/MemoryTab.tsx
var React7 = __toESM(require("react"), 1);

// plugin-src/client/graph3d.tsx
var React6 = __toESM(require("react"), 1);
var h2 = React6.createElement;
var GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
var MIN_H = 520;
var PERSPECTIVE = 4;
function spherePositions(nodes, radius) {
  const sorted = [...nodes].sort((a, b) => {
    const byType = String(a.type).localeCompare(String(b.type));
    return byType !== 0 ? byType : String(a.id).localeCompare(String(b.id));
  });
  const n = Math.max(1, sorted.length);
  return sorted.map((node, i) => {
    const y = 1 - (i + 0.5) * 2 / n;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = i * GOLDEN_ANGLE;
    return {
      id: node.id,
      x: Math.cos(angle) * ring * radius,
      y: y * radius,
      z: Math.sin(angle) * ring * radius
    };
  });
}
function rotate(p, yaw, pitch) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  return { id: p.id, x: x1, y: p.y * cp - z1 * sp, z: p.y * sp + z1 * cp };
}
function project(p, yaw, pitch, zoom, w, hgt, radius) {
  const r = rotate(p, yaw, pitch);
  const k = radius * PERSPECTIVE;
  const scale = k / Math.max(k * 0.35, k + r.z) * zoom;
  const depth = Math.max(0, Math.min(1, (radius - r.z) / (2 * radius)));
  return {
    id: p.id,
    x: r.x,
    y: r.y,
    z: r.z,
    sx: w / 2 + r.x * scale,
    sy: hgt / 2 + r.y * scale,
    scale,
    depth
  };
}
var TYPE_COLORS = {
  scope: "#4c8bf5",
  core: "#f5a623",
  topic: "#30a46c"
};
var EDGE_STYLES = {
  "scope-core": { color: "rgba(245,166,35,.26)", width: 1, label: "\u6838\u5FC3\u5F52\u5C5E" },
  "scope-topic": { color: "rgba(48,164,108,.22)", width: 1, label: "\u4E3B\u9898\u5F52\u5C5E" },
  link: { color: "rgba(90,162,255,.72)", width: 1.6, label: "\u663E\u5F0F\u94FE\u63A5" },
  tag: { color: "rgba(180,140,245,.55)", width: 1.2, label: "\u5171\u4EAB\u6807\u7B7E" }
};
var EDGE_ORDER = ["link", "tag", "scope-core", "scope-topic"];
function MemoryGraph3D(props) {
  const { nodes, edges } = props;
  const wrapRef = React6.useRef(null);
  const [size, setSize] = React6.useState({ w: 720, h: props.height ?? MIN_H });
  const [yaw, setYaw] = React6.useState(0.4);
  const [pitch, setPitch] = React6.useState(-0.22);
  const [zoom, setZoom] = React6.useState(1);
  const [hover, setHover] = React6.useState(null);
  const [selected, setSelected] = React6.useState(null);
  const [query, setQuery] = React6.useState("");
  const [hiddenKinds, setHiddenKinds] = React6.useState(/* @__PURE__ */ new Set());
  const drag = React6.useRef(null);
  const [dragging, setDragging] = React6.useState(false);
  React6.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize({ w: Math.max(300, Math.round(rect.width)), h: Math.max(320, Math.round(props.height ?? MIN_H)) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [props.height]);
  const W = size.w;
  const H = size.h;
  const radius = Math.min(W, H) * 0.32;
  const base = React6.useMemo(() => spherePositions(nodes, radius), [nodes, radius]);
  const projected = React6.useMemo(
    () => base.map((p) => project(p, yaw, pitch, zoom, W, H, radius)).sort((a, b) => a.z - b.z),
    [base, yaw, pitch, zoom, W, H, radius]
  );
  const byId = React6.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const posById = React6.useMemo(() => new Map(projected.map((p) => [p.id, p])), [projected]);
  const visibleEdges = React6.useMemo(
    () => edges.filter((e) => !hiddenKinds.has(e.kind)),
    [edges, hiddenKinds]
  );
  const focus = hover ?? selected;
  const neighbors = React6.useMemo(() => {
    if (!focus) return null;
    const s = /* @__PURE__ */ new Set([focus]);
    for (const e of visibleEdges) {
      if (e.source === focus) s.add(e.target);
      if (e.target === focus) s.add(e.source);
    }
    return s;
  }, [focus, visibleEdges]);
  const matched = React6.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const s = /* @__PURE__ */ new Set();
    for (const n of nodes) {
      if (n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)) s.add(n.id);
    }
    return s;
  }, [nodes, query]);
  React6.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setZoom((z) => Math.max(0.45, Math.min(3, z * (e.deltaY > 0 ? 0.9 : 1.1))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const flyTo = (id) => {
    const p = base.find((b) => b.id === id);
    if (!p) return;
    const r = Math.hypot(p.x, p.z);
    setYaw(Math.atan2(p.x, p.z));
    setPitch(Math.max(-1.3, Math.min(1.3, r > 1 ? Math.atan2(-p.y, r) : 0)));
    setSelected(id);
  };
  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setYaw(drag.current.yaw + dx * 7e-3);
    setPitch(Math.max(-1.3, Math.min(1.3, drag.current.pitch + dy * 7e-3)));
  };
  const onUp = () => {
    drag.current = null;
    setDragging(false);
  };
  if (nodes.length === 0) {
    return h2("p", { className: "wc-hint" }, "\u8BB0\u5FC6\u4E3A\u7A7A\uFF0C\u6682\u65E0\u53EF\u89C6\u5316\u5185\u5BB9\u3002Agent \u5199\u5165\u8BB0\u5FC6\u540E\u8FD9\u91CC\u4F1A\u751F\u6210 3D \u56FE\u8C31\u3002");
  }
  const labelFont = 12;
  const stats = {
    files: nodes.filter((n) => n.type !== "scope").length,
    links: edges.filter((e) => e.kind === "link").length,
    tags: edges.filter((e) => e.kind === "tag").length
  };
  const selectedNode = selected ? byId.get(selected) : null;
  const toggleKind = (kind) => {
    setHiddenKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };
  return h2(
    "div",
    { className: "wc-graph-wrap" },
    // ---- 工具条 ----
    h2(
      "div",
      { className: "wc-graph-tools" },
      h2("input", {
        className: "wc-graph-search",
        placeholder: "\u641C\u7D22\u8BB0\u5FC6\uFF0C\u56DE\u8F66\u5B9A\u4F4D\u2026",
        value: query,
        onChange: (e) => setQuery(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter") {
            const first = nodes.find((n) => matched?.has(n.id));
            if (first) flyTo(first.id);
          }
        }
      }),
      h2("button", {
        className: "wc-btn",
        onClick: () => {
          setYaw(0.4);
          setPitch(-0.22);
          setZoom(1);
          setSelected(null);
          setQuery("");
        },
        title: "\u91CD\u7F6E\u65CB\u8F6C\u4E0E\u7F29\u653E"
      }, "\u91CD\u7F6E\u89C6\u89D2"),
      h2("span", { className: "wc-graph-stats" }, `${stats.files} \u7BC7 \xB7 ${stats.links} \u94FE\u63A5 \xB7 ${stats.tags} \u6807\u7B7E`)
    ),
    // ---- 画布 ----
    h2(
      "div",
      { className: "wc-graph", ref: wrapRef, style: { minHeight: H } },
      h2(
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
          onClick: (e) => {
            if (e.target?.tagName === "svg") setSelected(null);
          }
        },
        // 球体轮廓：主圆 + 随俯仰压扁的赤道椭圆
        h2(
          "g",
          { opacity: 0.5 },
          h2("circle", {
            cx: W / 2,
            cy: H / 2,
            r: radius * zoom,
            fill: "none",
            stroke: "rgba(120,150,210,.16)",
            strokeWidth: 1,
            strokeDasharray: "4 6"
          }),
          h2("ellipse", {
            cx: W / 2,
            cy: H / 2,
            rx: radius * zoom,
            ry: Math.max(2, radius * zoom * Math.abs(Math.sin(pitch))),
            fill: "none",
            stroke: "rgba(120,150,210,.12)",
            strokeWidth: 1
          })
        ),
        // 连线
        h2(
          "g",
          null,
          visibleEdges.map((e, i) => {
            const a = posById.get(e.source);
            const b = posById.get(e.target);
            if (!a || !b) return null;
            const active = focus && (e.source === focus || e.target === focus);
            const dim = focus && !active;
            const style = EDGE_STYLES[e.kind] ?? { color: "rgba(150,160,180,.28)", width: 1, label: e.kind };
            return h2("line", {
              key: `e${i}`,
              x1: a.sx,
              y1: a.sy,
              x2: b.sx,
              y2: b.sy,
              stroke: active ? "#7cb8ff" : style.color,
              strokeWidth: active ? style.width + 0.8 : style.width,
              opacity: dim ? 0.12 : 1
            });
          })
        ),
        // 节点
        h2(
          "g",
          null,
          projected.map((p) => {
            const node = byId.get(p.id);
            if (!node) return null;
            const typeBase = node.type === "scope" ? 8.5 : 5.5;
            const degreeBoost = Math.min(7, Math.log2(1 + (node.degree ?? 0)) * 2.2);
            const r = Math.max(3, (typeBase + degreeBoost) * p.scale);
            const dim = neighbors && !neighbors.has(p.id) || matched && !matched.has(p.id);
            const showLabel = p.depth > 0.42 || focus === p.id || selected === p.id || Boolean(matched?.has(p.id));
            const label = node.label.length > 16 ? node.label.slice(0, 16) + "\u2026" : node.label;
            const ringed = selected === p.id || hover === p.id;
            return h2(
              "g",
              {
                key: p.id,
                onMouseEnter: () => {
                  if (!dragging) setHover(p.id);
                },
                onMouseLeave: () => setHover(null),
                onClick: (e) => {
                  e.stopPropagation();
                  setSelected(p.id);
                },
                style: { cursor: "pointer" }
              },
              h2("circle", {
                cx: p.sx,
                cy: p.sy,
                r,
                fill: TYPE_COLORS[node.type] ?? "#8b8f96",
                opacity: dim ? 0.16 : 0.45 + p.depth * 0.55,
                stroke: ringed ? "#fff" : "rgba(255,255,255,.22)",
                strokeWidth: ringed ? 2 : 0.8
              }),
              showLabel ? h2("text", {
                x: p.sx + r + 4,
                y: p.sy + labelFont * 0.35,
                fontSize: labelFont,
                fontWeight: ringed ? 600 : 400,
                fill: selected === p.id ? "#fff" : "rgba(228,232,240,.92)",
                opacity: dim ? 0.14 : 1,
                stroke: "rgba(0,0,0,.55)",
                strokeWidth: 3,
                paintOrder: "stroke",
                strokeLinejoin: "round",
                style: { pointerEvents: "none" }
              }, label) : null
            );
          })
        )
      ),
      // 图例（可点：切换该种类边的显隐）
      h2(
        "div",
        { className: "wc-graph-legend" },
        EDGE_ORDER.map((kind) => {
          const style = EDGE_STYLES[kind];
          const off = hiddenKinds.has(kind);
          return h2(
            "button",
            {
              key: kind,
              className: `wc-legend-item${off ? " wc-legend-off" : ""}`,
              onClick: () => toggleKind(kind),
              title: off ? "\u70B9\u51FB\u663E\u793A" : "\u70B9\u51FB\u9690\u85CF"
            },
            h2("i", { style: { background: style.color.replace(/[\d.]+\)$/, "1)") } }),
            style.label
          );
        }),
        h2(
          "span",
          { className: "wc-hint", style: { marginLeft: "auto" } },
          `\u62D6\u62FD\u65CB\u8F6C / \u6EDA\u8F6E\u7F29\u653E \xB7 ${Math.round(zoom * 100)}%`
        )
      )
    ),
    // ---- 详情卡 ----
    selectedNode ? h2(
      "div",
      { className: "wc-graph-detail" },
      h2(
        "div",
        { className: "wc-graph-detail-head" },
        h2("span", { className: "wc-graph-dot", style: { background: TYPE_COLORS[selectedNode.type] ?? "#8b8f96" } }),
        h2("strong", null, selectedNode.label),
        h2(
          "span",
          { className: "wc-graph-detail-kind" },
          selectedNode.type === "scope" ? "\u4F5C\u7528\u57DF" : selectedNode.type === "core" ? "\u6838\u5FC3\u8BB0\u5FC6" : "\u4E3B\u9898\u8BB0\u5FC6"
        ),
        h2("button", { className: "wc-btn", style: { marginLeft: "auto", padding: "2px 8px" }, onClick: () => setSelected(null) }, "\u5173\u95ED")
      ),
      h2(
        "div",
        { className: "wc-graph-detail-body" },
        h2("code", { className: "wc-graph-path" }, selectedNode.id),
        h2("span", null, `${(selectedNode.size / 1024).toFixed(1)} KB \xB7 ${selectedNode.degree} \u6761\u5173\u8054`),
        selectedNode.tags?.length ? h2("span", null, `\u6807\u7B7E\uFF1A${selectedNode.tags.join(" ")}`) : null
      )
    ) : null
  );
}

// plugin-src/client/tabs/MemoryTab.tsx
function MemoryTab() {
  const s = useWechat();
  const cfg = s.config;
  const [peerEditPeer, setPeerEditPeer] = React7.useState("");
  const [notice, setNotice] = React7.useState(null);
  const { refreshGraph } = s;
  React7.useEffect(() => {
    refreshGraph();
  }, [refreshGraph]);
  const mem = cfg.memory ?? {};
  const setMemory = (p) => {
    void s.patch({ memory: { ...mem, ...p } });
  };
  const setOwnerPeer = (peer) => {
    setNotice(null);
    s.api.setOwner(peer).then((r) => {
      if (r?.config) s.setConfig(r.config);
      setNotice({ kind: "success", text: r.ownerPeerId ? `\u5DF2\u8BBE\u4E3A\u4E3B\u4EBA\uFF1A${r.ownerPeerId}` : "\u5DF2\u53D6\u6D88\u4E3B\u4EBA" });
      void s.refreshStatus();
    }).catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const peersCfg = cfg.peers ?? {};
  const savePeerOverride = (peer, next) => {
    const all = { ...peersCfg };
    const cleaned = {};
    for (const [k, v] of Object.entries(next)) {
      if (v !== void 0) cleaned[k] = v;
    }
    if (Object.keys(cleaned).length) all[peer] = cleaned;
    else delete all[peer];
    setNotice(null);
    s.patch({ peers: all }).then(() => setNotice({ kind: "success", text: `\u5DF2\u66F4\u65B0\u5BF9\u7AEF\u8BBE\u7F6E\uFF1A${peer}` })).catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) }));
  };
  const triBool = (value, globalValue, onChange) => h(
    "select",
    {
      className: "wc-select",
      value: value === void 0 ? "" : value ? "on" : "off",
      onChange: (e) => {
        const v = e.target.value;
        onChange(v === "" ? void 0 : v === "on");
      }
    },
    h("option", { value: "" }, `\u8DDF\u968F\u5168\u5C40\uFF08${globalValue ? "\u5F00" : "\u5173"}\uFF09`),
    h("option", { value: "on" }, "\u5F00\u542F"),
    h("option", { value: "off" }, "\u5173\u95ED")
  );
  const renderPeerEditor = (b) => {
    const peer = b.peer;
    const o = peersCfg[peer] ?? {};
    return h(
      "div",
      { className: "wc-section", style: { marginTop: "2px" } },
      h(SettingRow, {
        title: "\u6682\u505C\u8BE5\u5BF9\u7AEF",
        desc: "\u6682\u505C\u540E\u8BE5\u804A\u5929\u53D1\u6765\u7684\u6D88\u606F\u76F4\u63A5\u5FFD\u7565\uFF08\u4E0D\u5EFA\u4F1A\u8BDD\u3001\u4E0D\u8C03\u6A21\u578B\u3001\u4E0D\u56DE\u590D\uFF09\uFF0C\u7ED1\u5B9A\u4E0E\u5386\u53F2\u4FDD\u7559\uFF1B\u6062\u590D\u540E\u53EA\u5904\u7406\u65B0\u6D88\u606F",
        checked: Boolean(o.paused),
        onChange: (v) => savePeerOverride(peer, { ...o, paused: v ? true : void 0 })
      }),
      h(
        "div",
        { className: "wc-grid" },
        h(Field, { label: "\u628A\u56FE\u7247\u53D1\u7ED9\u6A21\u578B" }, triBool(o.sendImages, cfg.media?.sendImages !== false, (v) => savePeerOverride(peer, { ...o, sendImages: v }))),
        h(Field, { label: "\u957F\u671F\u8BB0\u5FC6" }, triBool(o.memoryEnabled, cfg.memory?.enabled !== false, (v) => savePeerOverride(peer, { ...o, memoryEnabled: v }))),
        h(Field, { label: "\u670B\u53CB\u5708\u5DE5\u5177" }, triBool(o.momentsEnabled, cfg.moments?.enabled !== false, (v) => savePeerOverride(peer, { ...o, momentsEnabled: v }))),
        b.binding.peerType === "contact" ? h(
          Field,
          { label: "\u79C1\u804A\u56DE\u590D\u7B56\u7565" },
          h(
            "select",
            {
              className: "wc-select",
              value: o.replyStrategy ?? "",
              onChange: (e) => savePeerOverride(peer, { ...o, replyStrategy: e.target.value === "" ? void 0 : e.target.value })
            },
            h("option", { value: "" }, `\u8DDF\u968F\u5168\u5C40\uFF08${cfg.private.replyStrategy === "mention" ? "\u4EC5\u70B9\u540D" : "\u59CB\u7EC8\u56DE\u590D"}\uFF09`),
            h("option", { value: "always" }, "\u59CB\u7EC8\u56DE\u590D"),
            h("option", { value: "mention" }, "\u4EC5\u70B9\u540D/\u89E6\u53D1\u8BCD\u65F6\u56DE\u590D")
          )
        ) : null
      ),
      Object.keys(o).length > 0 ? h(
        "div",
        { className: "wc-actions" },
        h("button", {
          className: "wc-btn wc-btn-sm wc-btn-danger",
          onClick: () => {
            setNotice(null);
            const all = { ...peersCfg };
            delete all[peer];
            s.patch({ peers: all }).then(() => setNotice({ kind: "success", text: "\u5DF2\u6E05\u9664\u8BE5\u5BF9\u7AEF\u8986\u76D6" })).catch((e) => setNotice({ kind: "error", text: String(e?.message ?? e) }));
          }
        }, "\u6E05\u9664\u8BE5\u5BF9\u7AEF\u8986\u76D6")
      ) : null
    );
  };
  return h(
    "div",
    { className: "wc-pane" },
    // -- 记忆设置 --
    h(
      Card,
      { icon: "database", title: "\u957F\u671F\u8BB0\u5FC6", desc: "\u6587\u4EF6\u5F0F\u957F\u671F\u8BB0\u5FC6\uFF1AAgent \u7528 memory_read / memory_append / memory_rewrite \u81EA\u4E3B\u8BFB\u5199\uFF0C\u5E76\u81EA\u52A8\u6CE8\u5165\u63D0\u793A\u8BCD\u3002" },
      h(SettingRow, {
        title: "\u542F\u7528\u6587\u4EF6\u5F0F\u957F\u671F\u8BB0\u5FC6",
        checked: mem.enabled ?? true,
        onChange: (v) => setMemory({ enabled: v })
      }),
      h(
        "div",
        { className: "wc-grid" },
        h(
          Field,
          { label: "\u8BB0\u5FC6\u4F5C\u7528\u57DF", hint: (mem.scopeMode ?? "conversation") === "global" ? "\u5168\u5C40\u8BB0\u5FC6\uFF1A\u6240\u6709\u5BF9\u8BDD\u5171\u7528\u540C\u4E00\u4EFD\uFF0C\u8DE8\u5BF9\u7AEF\u79EF\u7D2F\u3002" : "\u5BF9\u8BDD\u8BB0\u5FC6\uFF1A\u6BCF\u4E2A\u5FAE\u4FE1\u5BF9\u7AEF\u5404\u81EA\u4E00\u4EFD\uFF0C\u4E92\u4E0D\u5E72\u6270\u3002" },
          h(Segmented, {
            options: [["conversation", "\u5BF9\u8BDD\u8BB0\u5FC6"], ["global", "\u5168\u5C40\u8BB0\u5FC6"]],
            value: mem.scopeMode ?? "conversation",
            onChange: (v) => setMemory({ scopeMode: v })
          })
        )
      ),
      h(SettingRow, { title: "\u81EA\u52A8\u6CE8\u5165\u63D0\u793A\u8BCD", desc: "\u6BCF\u6B21\u88C5\u914D\u63D0\u793A\u8BCD\u65F6\u6CE8\u5165\u5DF2\u542F\u7528\u8BB0\u5FC6\uFF1B\u5173\u95ED\u5219\u53EA\u4FDD\u7559\u5DE5\u5177\uFF0C\u4E0D\u81EA\u52A8\u6CE8\u5165", checked: mem.inject ?? true, onChange: (v) => setMemory({ inject: v }) }),
      h(SettingRow, { title: "\u5206\u5C42\u5B58\u50A8", desc: "core.md \u5B58\u6838\u5FC3 + topics/*.md \u5B58\u4E3B\u9898\uFF0C\u9644\u5E26\u4E3B\u9898\u7D22\u5F15", checked: mem.layered ?? true, onChange: (v) => setMemory({ layered: v }) }),
      h(
        Fold,
        { title: "\u9884\u7B97\u4E0E\u4E0A\u9650" },
        h(
          "div",
          { className: "wc-grid" },
          h(
            Field,
            { label: "\u6CE8\u5165\u4E0A\u9650\uFF08\u5B57\u7B26\uFF09" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 500, value: mem.injectMaxChars ?? 8e3, onChange: (e) => setMemory({ injectMaxChars: Math.max(0, Number(e.target.value) || 0) }) })
          ),
          h(
            Field,
            { label: "\u5355\u6587\u4EF6\u4E0A\u9650\uFF08\u5B57\u8282\uFF09" },
            h("input", { className: "wc-input", type: "number", min: 0, step: 1024, value: mem.maxBytes ?? 1048576, onChange: (e) => setMemory({ maxBytes: Math.max(0, Number(e.target.value) || 0) }) })
          )
        )
      )
    ),
    // -- 记忆图谱 --
    h(
      Card,
      {
        icon: "share2",
        title: "\u8BB0\u5FC6\u56FE\u8C31",
        desc: "\u84DD\u8272=\u4F5C\u7528\u57DF\u3001\u6A59\u8272=\u6838\u5FC3\u8BB0\u5FC6\u3001\u7EFF\u8272=\u4E3B\u9898\u8BB0\u5FC6\uFF1B\u8282\u70B9\u8D8A\u5927\u5173\u8054\u8D8A\u591A\u3002\u4EAE\u84DD\u7EBF\u662F\u6B63\u6587\u663E\u5F0F\u94FE\u63A5\uFF0C\u7D2B\u7EBF\u662F\u5171\u4EAB\u6807\u7B7E\uFF0C\u6DE1\u7EBF\u662F\u5F52\u5C5E\u5173\u7CFB\u3002",
        actions: h("button", { className: "wc-btn wc-btn-sm", disabled: s.graphLoading, onClick: s.refreshGraph }, s.graphLoading ? "\u52A0\u8F7D\u4E2D\u2026" : "\u5237\u65B0")
      },
      s.graphData ? h(MemoryGraph3D, { nodes: s.graphData.nodes, edges: s.graphData.edges }) : h("p", { className: "wc-hint" }, s.graphLoading ? "\u6B63\u5728\u8BFB\u53D6\u8BB0\u5FC6\u2026" : "\u6682\u65E0\u6570\u636E\u3002")
    ),
    // -- 已绑定会话 --
    h(
      Card,
      { icon: "messageSquare", title: `\u5DF2\u7ED1\u5B9A\u4F1A\u8BDD \xB7 ${s.sessions.length}`, desc: "\u6BCF\u4E2A\u5FAE\u4FE1\u5BF9\u7AEF\u5BF9\u5E94\u4E00\u4E2A DSH \u4F1A\u8BDD\u3002\u79C1\u804A\u5BF9\u7AEF\u53EF\u300C\u8BBE\u4E3A\u4E3B\u4EBA\u300D\uFF08\u9759\u9ED8\u6307\u4EE4\u53EA\u8BA4\u4E3B\u4EBA\uFF09\uFF1B\u4E5F\u53EF\u6309\u5BF9\u7AEF\u6682\u505C\u6216\u8986\u76D6\u53D1\u56FE/\u8BB0\u5FC6/\u670B\u53CB\u5708/\u79C1\u804A\u7B56\u7565\u3002" },
      s.sessions.length === 0 ? h("p", { className: "wc-hint" }, "\u8FD8\u6CA1\u6709\u5FAE\u4FE1\u5BF9\u7AEF\u7ED1\u5B9A\u5230 DSH \u4F1A\u8BDD\u3002\u6536\u5230\u6D88\u606F\u540E\u4F1A\u81EA\u52A8\u5EFA\u7ACB\u7ED1\u5B9A\u3002") : h(
        "div",
        { className: "wc-list" },
        s.sessions.map((b) => {
          const po = peersCfg[b.peer] ?? {};
          const opened = peerEditPeer === b.peer;
          const overridden = Object.keys(po).length > 0;
          return h(
            "div",
            { className: "wc-item", key: b.peer },
            h(
              "div",
              { className: "wc-item-row" },
              h(
                "span",
                { className: "wc-inline" },
                h("span", { className: "wc-item-title" }, b.binding.displayName || b.peer),
                b.binding.displayName ? h("span", { className: "wc-mono" }, b.peer) : null,
                cfg.ownerPeerId === b.peer ? h(Badge, { tone: "info" }, "\u4E3B\u4EBA") : null,
                po.paused ? h(Badge, { tone: "stopped" }, "\u5DF2\u6682\u505C") : null,
                overridden && !po.paused ? h(Badge, { tone: "plain" }, "\u5DF2\u8986\u76D6") : null
              ),
              h(
                "span",
                { className: "wc-actions" },
                b.binding.peerType === "contact" ? cfg.ownerPeerId === b.peer ? h("button", { className: "wc-btn wc-btn-sm", onClick: () => setOwnerPeer("") }, "\u53D6\u6D88\u4E3B\u4EBA") : h("button", { className: "wc-btn wc-btn-sm", title: "\u8BBE\u4E3A\u300C\u4E3B\u4EBA\u300D\uFF1A\u9759\u9ED8\u6307\u4EE4\u4E0E\u540E\u7EED\u6587\u4EF6\u56DE\u4F20\u53EA\u8BA4\u4E3B\u4EBA", onClick: () => setOwnerPeer(b.peer) }, "\u8BBE\u4E3A\u4E3B\u4EBA") : null,
                h("button", { className: "wc-btn wc-btn-sm", onClick: () => setPeerEditPeer(opened ? "" : b.peer) }, opened ? "\u6536\u8D77" : "\u6309\u5BF9\u7AEF\u8BBE\u7F6E"),
                h("button", {
                  className: "wc-btn wc-btn-sm wc-btn-danger",
                  title: "\u6E05\u7A7A\u540E\uFF0C\u4E0B\u6B21\u8BE5\u5BF9\u7AEF\u53D1\u6D88\u606F\u4F1A\u7528\u5168\u65B0\u4F1A\u8BDD\uFF0C\u4E4B\u524D\u7684\u804A\u5929\u8BB0\u5FC6\u4E0D\u518D\u4FDD\u7559",
                  onClick: () => {
                    if (window.confirm(`\u6E05\u7A7A\u4E0E\u300C${b.peer}\u300D\u7684\u5BF9\u8BDD\u8BB0\u5FC6\uFF1F

\u8BE5\u5BF9\u7AEF\u4E0B\u6B21\u53D1\u6D88\u606F\u4F1A\u5F00\u542F\u5168\u65B0\u4F1A\u8BDD\uFF0C\u4E4B\u524D\u7684\u4E0A\u4E0B\u6587\u5C06\u4E0D\u518D\u4FDD\u7559\u3002`)) {
                      s.api.clearMemory(b.peer).then((list) => {
                        s.setSessions(list);
                        void s.refreshStatus();
                      }).catch((e) => window.alert(String(e?.message ?? e)));
                    }
                  }
                }, "\u6E05\u7A7A\u8BB0\u5FC6"),
                h("button", { className: "wc-btn wc-btn-sm wc-btn-danger", onClick: () => {
                  void s.api.unbindSession(b.peer).then(s.setSessions);
                } }, "\u89E3\u7ED1")
              )
            ),
            h("div", { className: "wc-item-meta" }, `session ${b.binding.sessionId}`),
            opened ? renderPeerEditor(b) : null
          );
        })
      ),
      notice ? h(Notice, { kind: notice.kind }, notice.text) : null
    )
  );
}

// plugin-src/client/tabs/AutomationTab.tsx
var React8 = __toESM(require("react"), 1);
function AutomationTab() {
  const s = useWechat();
  const cfg = s.config;
  const care = cfg.care;
  const moments = cfg.moments;
  const [careTestPeer, setCareTestPeer] = React8.useState("");
  const [preview, setPreview] = React8.useState(null);
  const [previewLoading, setPreviewLoading] = React8.useState(false);
  const [previewError, setPreviewError] = React8.useState(null);
  const setCare = (p) => {
    void s.patch({ care: { ...care, ...p } });
  };
  const setMoments = (p) => {
    void s.patch({ moments: { ...moments, ...p } });
  };
  const loadPreview = () => {
    setPreviewError(null);
    setPreviewLoading(true);
    s.api.momentsPreview(10).then((r) => setPreview(r)).catch((err) => setPreviewError(String(err?.message ?? err ?? "\u8BFB\u53D6\u5931\u8D25"))).finally(() => setPreviewLoading(false));
  };
  return h(
    "div",
    { className: "wc-pane" },
    // -- 主动关心 --
    h(
      Card,
      { icon: "heart", title: "\u4E3B\u52A8\u5173\u5FC3", desc: "\u6CA1\u4E8B\u65F6\u8BA9\u6A21\u578B\u4E3B\u52A8\u627E\u5BF9\u65B9\u8BF4\u53E5\u8BDD\uFF1A\u65F6\u673A\u7531\u89C4\u5219\u5224\u5B9A\uFF0C\u5185\u5BB9\u7531\u6A21\u578B\u81EA\u4E3B\u51B3\u5B9A\uFF08\u56DE\u590D\u300C(\u8DF3\u8FC7)\u300D\u5219\u4E0D\u53D1\uFF09\u3002" },
      h(SettingRow, { title: "\u542F\u7528\u4E3B\u52A8\u5173\u5FC3", checked: care?.enabled ?? false, onChange: (v) => setCare({ enabled: v }) }),
      h(SettingRow, {
        title: "\u642D\u8BDD\u524D\u770B\u4E00\u773C\u670B\u53CB\u5708",
        desc: "\u89E6\u53D1\u65F6\u8BFB\u6700\u65B0\u4E00\u6761\u670B\u53CB\u5708\uFF0C\u5E26\u53D1\u5E03\u65F6\u95F4\uFF1B\u6709\u914D\u56FE\u4F1A\u4E00\u8D77\u53D1\u7ED9\u6A21\u578B\u3002\u8BFB\u4E0D\u5230\u5C31\u6309\u539F\u6837\u6253\u62DB\u547C",
        checked: care?.readMoments !== false,
        onChange: (v) => setCare({ readMoments: v })
      }),
      h(
        "div",
        { className: "wc-grid" },
        h(
          Field,
          { label: "\u65F6\u95F4\u7A97\uFF08\u9017\u53F7\u5206\u9694\uFF0C\u5982 09:00-23:00\uFF09", style: { gridColumn: "span 2" } },
          h("input", {
            className: "wc-input",
            value: (care?.windows ?? ["09:00-23:00"]).join(","),
            onChange: (e) => setCare({ windows: e.target.value.split(/[,，]/).map((x) => x.trim()).filter(Boolean) })
          })
        ),
        h(
          Field,
          { label: "\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09" },
          h("input", { className: "wc-input", type: "number", min: 1, value: care?.everyMinutes ?? 90, onChange: (e) => setCare({ everyMinutes: Math.max(1, Number(e.target.value) || 1) }) })
        ),
        h(
          Field,
          { label: "\u6BCF\u65E5\u4E0A\u9650" },
          h("input", { className: "wc-input", type: "number", min: 0, value: care?.maxPerDay ?? 6, onChange: (e) => setCare({ maxPerDay: Math.max(0, Number(e.target.value) || 0) }) })
        ),
        h(
          Field,
          { label: "\u5BF9\u65B9\u6D3B\u8DC3\u9759\u9ED8\uFF08\u5206\u949F\uFF09" },
          h("input", { className: "wc-input", type: "number", min: 0, value: care?.quietAfterMinutes ?? 20, onChange: (e) => setCare({ quietAfterMinutes: Math.max(0, Number(e.target.value) || 0) }) })
        ),
        h(
          Field,
          { label: "\u8F6E\u8BE2\u95F4\u9694\uFF08\u5206\u949F\uFF09" },
          h("input", { className: "wc-input", type: "number", min: 1, max: 1440, value: care?.pollMinutes ?? 10, onChange: (e) => setCare({ pollMinutes: Math.max(1, Math.min(1440, Number(e.target.value) || 1)) }) })
        ),
        h(
          Field,
          { label: "\u767D\u540D\u5355\u5BF9\u7AEF\uFF08wxid \u6216\u540D\u5B57\uFF0C\u9017\u53F7\u5206\u9694\uFF1B\u7A7A = \u6240\u6709\u5DF2\u7ED1\u5B9A\u5BF9\u7AEF\uFF09", style: { gridColumn: "span 2" } },
          h("input", {
            className: "wc-input",
            value: (care?.targets ?? []).join(","),
            onChange: (e) => setCare({ targets: e.target.value.split(/[,，]/).map((x) => x.trim()).filter(Boolean) })
          })
        )
      ),
      h("p", { className: "wc-hint" }, `\u6BCF ${care?.pollMinutes ?? 10} \u5206\u949F\u8F6E\u8BE2\u4E00\u6B21\uFF1A\u65F6\u95F4\u7A97\u5185\u3001\u8DDD\u4E0A\u6B21\u8D85\u8FC7\u95F4\u9694\u3001\u672A\u8D85\u6BCF\u65E5\u4E0A\u9650\u3001\u5BF9\u65B9\u4E0D\u5728\u9759\u9ED8\u671F\u65F6\u624D\u4F1A\u89E6\u53D1\u4E00\u6B21\u3002`),
      h("div", { className: "wc-divider" }),
      h(
        "div",
        { className: "wc-row", style: { alignItems: "flex-end" } },
        h(
          Field,
          { label: "\u6D4B\u8BD5\u4E00\u6B21\uFF08\u7ED5\u8FC7\u9891\u7387/\u65F6\u95F4\u7A97\uFF0C\u4E0D\u8BA1\u5165\u4E0A\u9650\uFF09", style: { flex: "1 1 260px" } },
          h("input", {
            className: "wc-input",
            placeholder: "\u6D4B\u8BD5\u5BF9\u7AEF wxid\uFF08\u7559\u7A7A = \u7B2C\u4E00\u4E2A\u7ED1\u5B9A\u5BF9\u7AEF\uFF09",
            value: careTestPeer,
            spellCheck: false,
            onChange: (e) => setCareTestPeer(e.target.value)
          })
        ),
        h("button", { className: "wc-btn wc-btn-primary", disabled: s.busy, onClick: () => s.run(() => s.api.careTest(careTestPeer.trim())) }, "\u6D4B\u8BD5\u4E00\u6B21")
      ),
      s.notice ? h(Notice, { kind: s.notice.kind }, s.notice.text) : null
    ),
    // -- 朋友圈 --
    h(
      Card,
      { icon: "camera", title: "\u670B\u53CB\u5708", desc: "\u8BFB\u53D6\u672C\u5730\u7F13\u5B58\u7684\u65F6\u95F4\u7EBF\uFF1B\u63D0\u4F9B wechat_moments_read / wechat_moments_comment \u4E24\u4E2A\u5DE5\u5177\uFF0C\u6A21\u578B\u53EF\u5728\u5BF9\u8BDD\u91CC\u6309\u9700\u8C03\u7528\u3002" },
      h(SettingRow, { title: "\u542F\u7528\u670B\u53CB\u5708\u529F\u80FD", desc: "\u603B\u5F00\u5173\uFF1A\u5173\u95ED\u540E\u670B\u53CB\u5708\u5DE5\u5177\u4E0E\u81EA\u52A8\u5FAA\u73AF\u90FD\u4E0D\u751F\u6548", checked: moments?.enabled ?? true, onChange: (v) => setMoments({ enabled: v }) }),
      h(SettingRow, { title: "\u81EA\u52A8\u8BFB\u53D6", desc: "\u5B9A\u65F6\u8BFB\u670B\u53CB\u5708\uFF0C\u628A\u65B0\u52A8\u6001\u5582\u7ED9\u6A21\u578B\uFF0C\u7531\u5176\u81EA\u4E3B\u51B3\u5B9A\u8981\u4E0D\u8981\u8BC4\u8BBA", checked: moments?.autoRead ?? false, onChange: (v) => setMoments({ autoRead: v }) }),
      h(
        "div",
        { className: "wc-grid" },
        h(
          Field,
          { label: "\u81EA\u52A8\u8BFB\u53D6\u95F4\u9694\uFF08\u5206\u949F\uFF09" },
          h("input", { className: "wc-input", type: "number", min: 5, value: moments?.readIntervalMin ?? 30, onChange: (e) => setMoments({ readIntervalMin: Math.max(5, Number(e.target.value) || 5) }) })
        )
      ),
      h(
        Fold,
        { title: "\u7F13\u5B58\u9884\u89C8\uFF08\u8BCA\u65AD\uFF09", desc: "\u770B\u770B\u63D2\u4EF6\u4ECE\u5FAE\u4FE1\u672C\u5730\u5E93\u91CC\u8BFB\u5230\u4E86\u4EC0\u4E48\uFF1B\u6392\u67E5\u300C\u7EAF\u56FE/\u7EAF\u89C6\u9891\u8BC6\u522B\u4E0D\u51FA\u6765\u300D\u65F6\u5148\u770B\u8FD9\u91CC\u2014\u2014\u82E5\u539F\u59CB\u5B57\u6BB5\u91CC\u6CA1\u6709 images/videos\uFF0C\u8BF4\u660E\u8FD9\u4E2A wechatauto \u7248\u672C\u6362\u4E86\u5B57\u6BB5\u540D\u3002" },
        h(
          "div",
          { className: "wc-actions" },
          h("button", { className: "wc-btn wc-btn-sm", disabled: previewLoading, onClick: loadPreview }, previewLoading ? "\u8BFB\u53D6\u4E2D\u2026" : "\u8BFB\u53D6\u7F13\u5B58"),
          previewError ? h("span", { className: "wc-error" }, previewError) : null
        ),
        preview ? h(
          "div",
          { className: "wc-list" },
          h(
            "p",
            { className: "wc-hint" },
            `\u672C\u5730\u5E93\u5171 ${preview.total} \u6761\uFF0C\u4E0B\u9762\u662F\u6700\u65B0 ${preview.items.length} \u6761\u3002` + (preview.fields.length ? `\u539F\u59CB\u5B57\u6BB5\uFF1A${preview.fields.join(", ")}` : "")
          ),
          preview.items.length === 0 ? h("p", { className: "wc-hint" }, "\u6CA1\u8BFB\u5230\u4EFB\u4F55\u52A8\u6001\uFF08\u672C\u5730\u7F13\u5B58\u4E3A\u7A7A\uFF0C\u6216\u5728\u5FAE\u4FE1\u91CC\u8FD8\u6CA1\u52A0\u8F7D\u8FC7\u670B\u53CB\u5708\uFF09\u3002") : preview.items.map(
            (m) => h(
              "div",
              { className: "wc-item", key: m.id || m.nickname + m.create_time },
              h(
                "div",
                { className: "wc-item-row" },
                h(
                  "span",
                  { className: "wc-inline" },
                  h("span", { className: "wc-item-title" }, m.nickname || "\uFF08\u65E0\u6635\u79F0\uFF09"),
                  m.own ? h("span", { className: "wc-badge wc-badge-info" }, "\u81EA\u5DF1") : null,
                  h("span", { className: "wc-mono" }, formatMomentTime(m.create_time))
                )
              ),
              h(
                "div",
                { className: "wc-item-preview" },
                (m.text || "").trim() ? (m.text || "").replace(/\s+/g, " ").slice(0, 90) : m.mediaHint ? `[${m.mediaHint}]` : "\uFF08\u65E0\u6B63\u6587\uFF09"
              ),
              h("div", { className: "wc-mono" }, `id:${m.id || "\u2014"} \xB7 \u56FE ${m.imageCount} \xB7 \u89C6\u9891 ${m.videoCount}${m.mediaHint ? ` \xB7 ${m.mediaHint}` : ""}`)
            )
          )
        ) : null
      )
    )
  );
}

// plugin-src/client/panels.tsx
injectCss();
var TABS = [
  { key: "connection", label: "\u8FDE\u63A5", icon: "link" },
  { key: "chat", label: "\u5BF9\u8BDD", icon: "chat" },
  { key: "persona", label: "\u89D2\u8272", icon: "user" },
  { key: "memory", label: "\u8BB0\u5FC6", icon: "database" },
  { key: "automation", label: "\u81EA\u52A8\u5316", icon: "zap" }
];
function WechatPanel(props) {
  const store = useWechatStore(props.api);
  const [tab, setTab] = React9.useState("connection");
  const theme = useWcTheme();
  const cfg = store.config;
  if (!cfg) {
    return h("div", { className: "wc-root", "data-wc-theme": theme }, h("p", { className: "wc-hint" }, "\u52A0\u8F7D\u4E2D\u2026"));
  }
  const badge = store.status === "running" ? h(Badge, { tone: "running" }, "\u8FD0\u884C\u4E2D") : store.status === "starting" ? h(Badge, { tone: "starting" }, "\u542F\u52A8\u4E2D") : store.status === "error" ? h(Badge, { tone: "error" }, "\u9519\u8BEF") : h(Badge, { tone: "stopped" }, "\u5DF2\u505C\u6B62");
  const running = store.status === "running" || store.status === "starting";
  const toggleBridge = () => {
    void store.run(() => running ? store.api.stop() : store.api.start());
  };
  return h(
    StoreContext.Provider,
    { value: store },
    h(
      "div",
      { className: "wc-root", "data-wc-theme": theme },
      h(
        "header",
        { className: "wc-header" },
        h(
          "div",
          { className: "wc-brand" },
          h("span", { className: "wc-brand-mark" }, h(Icon, { name: "chat", size: 20 })),
          h(
            "div",
            { className: "wc-brand-title-wrap" },
            h("div", { className: "wc-brand-title" }, "\u5FAE\u4FE1\u8FDE\u63A5\u5668"),
            h("div", { className: "wc-brand-sub" }, "\u628A\u5FAE\u4FE1\u63A5\u5165 DeepSeek Harness \xB7 \u6BCF\u4E2A\u5BF9\u7AEF\u4E00\u4E2A\u4F1A\u8BDD")
          )
        ),
        h(
          "div",
          { className: "wc-header-side" },
          badge,
          h("button", {
            className: "wc-btn" + (running ? "" : " wc-btn-primary"),
            disabled: store.busy || store.status === "starting",
            onClick: toggleBridge
          }, store.status === "starting" ? "\u542F\u52A8\u4E2D\u2026" : running ? "\u505C\u6B62\u6865\u63A5" : "\u542F\u52A8\u6865\u63A5")
        )
      ),
      h(
        "nav",
        { className: "wc-nav", role: "tablist" },
        ...TABS.map(
          (t) => h(
            "button",
            {
              key: t.key,
              type: "button",
              role: "tab",
              "aria-selected": tab === t.key,
              className: "wc-nav-item" + (tab === t.key ? " wc-nav-item-active" : ""),
              onClick: () => setTab(t.key)
            },
            h(Icon, { name: t.icon, size: 15 }),
            t.label
          )
        )
      ),
      tab === "connection" ? h(ConnectionTab) : null,
      tab === "chat" ? h(ChatTab) : null,
      tab === "persona" ? h(PersonaTab) : null,
      tab === "memory" ? h(MemoryTab) : null,
      tab === "automation" ? h(AutomationTab) : null
    )
  );
}

// plugin-src/client/index.tsx
var h3 = React10.createElement;
var PANEL_ID = "wechat-connecter";
var LOCALE_NS = "dshWechatConnecter";
var inject = ["slots", "connection", "locale"];
function WechatSidebarIcon(props) {
  const size = typeof props?.size === "number" ? props.size : 16;
  return h3(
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
      "aria-hidden": "true"
    },
    h3("path", { d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" }),
    h3("circle", { cx: 8.5, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
    h3("circle", { cx: 12, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" }),
    h3("circle", { cx: 15.5, cy: 11.5, r: 1, fill: "currentColor", stroke: "none" })
  );
}
function apply(ctx) {
  const api = new Api(ctx.connection);
  try {
    ctx.locale?.register?.(LOCALE_NS, {
      zh: { title: "wechat-connecter", panel: "\u5FAE\u4FE1\u8FDE\u63A5\u5668" },
      en: { title: "wechat-connecter", panel: "WeChat Connecter" }
    });
  } catch {
  }
  const t = (key, fallback) => {
    try {
      return ctx.locale?.bind?.(LOCALE_NS)?.(key) || fallback;
    } catch {
      return fallback;
    }
  };
  ctx.slots.inject("settings.section", () => {
    const unregister = ctx.slots.register(
      {
        name: "settings.section",
        id: "dsh-wechat-connecter",
        order: 30,
        label: () => "wechat-connecter",
        locale: LOCALE_NS
      },
      () => h3(WechatPanel, { api })
    );
    return () => unregister();
  });
  ctx.slots.inject("main", () => {
    const unregister = ctx.slots.register(
      {
        name: "main",
        key: PANEL_ID,
        locale: LOCALE_NS
      },
      () => h3("div", { className: "wc-mainPanel" }, h3(WechatPanel, { api }))
    );
    return () => unregister();
  });
  ctx.slots.inject("sidebar.panellist", () => {
    const unregister = ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL_ID,
        order: 20,
        label: () => t("panel", "\u5FAE\u4FE1\u8FDE\u63A5\u5668"),
        locale: LOCALE_NS
      },
      WechatSidebarIcon
    );
    return () => unregister();
  });
}

    return module.exports;
  }
});
