# dsh-wechat-connecter

把微信变成 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的聊天客户端。

安装一个 DSH 插件，即可把微信消息接入 DSH 的 agent 会话：AI 以你设定的人设自动回复，思考过程和聊天记录在 DSH 会话内可见；同时提供内置管理页，所有配置集中管理。

## 功能

### 微信 ↔ DSH 会话桥接
- **本地 Python 桥接**：增量轮询微信本地 SQLCipher 数据库读消息（无需窗口焦点），发送支持「前台 UIA / 后台 PostMessage / 自动回退」三种通道。
- **一对一对端会话**：每个微信对端（私聊联系人 / 群）对应一个 DSH 会话，入站消息经 `agent.followup()` 喂给 agent 循环，思考过程与聊天记录自动出现在 DSH 会话里。
- **会话跨重启恢复**：peer → sessionId 映射持久化到磁盘，重启后 `ctx.agents.resume()` 恢复历史会话，不新建。
- **自定义工作区**：可指定 agent 会话的 cwd 为任意绝对路径目录，agent 的文件读写和命令都在该目录执行（空 = 默认 `~/.dsh/dsh-wechat-connecter/workspace`）。

### 回复与人设
- **人设卡**：人设作为系统提示词注入微信会话（最高优先级），正文存为独立的 `personas/<名字>.md`，可直接编辑、备份、分享；支持从本地 `.md` 导入。
- **世界书**：`worldbooks/<名字>.md`，用 `#` 分条目、`关键词: 星海, 学院` 声明触发词。常驻条目（不写关键词）跟人设一起注入；关键词条目只在本轮消息命中时拼进上下文。
- **自动懂梗**：收到消息先查本地 `memes.json`，命中的梗把释义拼进本轮上下文，模型不用主动提问（预查注入，参考 dsh-memewiki 的思路：只认词库、宁可不注入、全程不联网）。

### 语音与记忆
- **触发判定**：群聊需 @/点名、私聊回复策略、话题延续、适时沉默。
- **人设注入（第一优先级）**：人设卡通过 DSH 官方 `deployment:persona-prefix`（order=0）槽位注入系统提示词最顶端，全程异常隔离，不被其它功能干扰。
- **拟人化表达**：长回复拆多条短气泡、仅去掉句尾句号（其他标点保留）、反鹦鹉学舌去重。
- **拟人打字延迟**：每条气泡按字数停顿（默认 60ms/字，单条最多 10s），延迟参数可调。
- **会话自动命名**：新会话标题自动设为「微信 · 对端名字」（备注/昵称优先），带渠道标识，且不会被 DSH 自动标题覆盖。

### 群聊规则
- **按群覆盖**：全局群聊配置之上，可为每个群（`config.group.perGroup[群 wxid]`）单独覆盖插话概率、冷却、每分钟上限、追问窗口、防抢答、静默时长、冷场开话题等；未覆盖项跟随全局。
- **成员级覆盖**：指定群成员的回复方式——跟随本群 / 普通发言必回 / 仅被 @ 或引用时回复 / 不回复此成员，可单独设该成员的插话概率（成员名单从微信数据库读取）。
- **概率插话**：非点名普通闲聊按 `probability`（0-100）接话；掷骰用「群 id + 消息 id」的确定性哈希，同一条消息结果可复现。配冷却、单群每分钟上限（含点名）与防抢答（别人正在对话时不随机插话）。
- **追问窗口**：被点名后，同一成员在 `followUpMinutes` 内继续发言视为追问，无需重复 @（默认 0 = 关闭）。
- **引用触发**：引用机器人发过的消息即算点名（桥接解析 `refermsg` 的 `fromusr` 判定）。
- **静默指令（仅主人）**：主人在群里 @机器人 说「闭嘴 / 安静点 / 别说了」等，静默 `silenceMinutes` 分钟；主人再 @ 或引用机器人可提前唤回。主人通过「已绑定会话」里的「设为主人」指定（`config.ownerPeerId`）。
- **冷场开话题**：逐群开启（默认关）；群里安静够久、在时间窗内且未超每日上限/最小间隔时，让模型按人设自然开个话题（可回复「(跳过)」拒绝）。
- 以上开关默认全部关闭或为 0，不配置时行为与旧版一致；每条未回复的群消息都会在日志里打出一条原因（`no-trigger` / `cooldown` / `anti-interrupt` / `silenced` 等）。

### 按对端覆盖与工作区健壮性
- **按对端覆盖**（`config.peers[对端 wxid]`，管理页「已绑定会话」→「按对端设置」）：
  - `paused`：暂停该对端，消息直接忽略（不建会话、不调模型、不回复），绑定与历史保留；恢复后只处理新消息；
  - `sendImages` / `memoryEnabled` / `momentsEnabled`：分别覆盖全局「把图片发给模型」「长期记忆」「朋友圈工具」；
  - `replyStrategy`（仅私聊）：覆盖全局私聊回复策略（始终回复 / 仅点名）。
  未设置项跟随全局；全部为宿主侧生效，不改桥接。
- **工作区有效性校验**：配置的自定义工作区不存在 / 不是目录 / 非绝对路径时，自动回退默认目录 `$DSH_HOME/dsh-wechat-connecter/workspace`（自动创建）并打 warn 日志；「工作区」页红字提示无效原因并给「恢复默认」按钮，新建会话不会因此失败。
- **配置保存校验**：写 `config.json` 后立即回读校验，成功才切换内存配置；写盘或凭据保存失败会报错并保留旧设置（不再先改内存假装成功）。
- **机器人昵称核对**：「回复」页 `botName` 支持「使用微信昵称」按钮（经桥接读取本机微信账号昵称填入），留空时提示，降低群聊 @ 判定失误。

### 语音与记忆
- **语音转文字**：对方发的语音自动识别成文字（云端 ASR：DeepSeek `/v1/tools/asr` 或 OpenAI 兼容接口），发给模型时带 `[语音消息]` 标识。API Key 优先复用 DSH 已配置的凭据，也可在设置页手填；不下载本地模型。
- **文件式长期记忆**（移植自 dsh-soul-md）：`core.md` + `topics/*.md` 分层存储，动态注入系统提示词，agent 可用 `memory_read` / `memory_append` / `memory_rewrite` 工具自主读写。
- **清空指定对话记忆**：会话绑定列表里一键清空某个对端的记忆（解绑 + 释放 agent，下次消息用全新会话），正在生成回复时禁止清空。

### 朋友圈
- **读**：`wechat_moments_read` 直接读本地缓存的时间线，不用打开微信；纯图片/视频动态会带 `[包含3张图片]`、`[视频]` 这类标记。
- **评论**：`wechat_moments_comment` 对指定动态评论（按 id 或昵称+正文片段定位）。
- **自动读取**：按间隔读新动态喂给模型，由它决定要不要评论。
- **搭话前看朋友圈**：触发主动关心时先读最近几条动态，让问候能落在具体的事上（可在「主动」页关）。
- 点赞功能已移除。

### 定时任务与其它
- **定时任务投递**：监听 DSH 会话事件，把定时/计划任务在绑定会话里产生的回复投递到微信（需把定时任务目标设为该对端已绑定的会话）。
- **`/update` 指令**：微信里直接发 `/update`（兼容旧写法 `/updata`）。**不经过模型**——插件直接执行「立即更新」，并把进度结果回发到微信。群聊需 @ 机器人。
- **GitHub 更新检查**：内置版本检查与更新。
- **管理页**：顶栏常驻桥接状态与启停主按钮，5 个合并后的页签（连接 / 对话 / 角色 / 记忆 / 自动化）；高级规则收进折叠区，一键启停、依赖安装（实时进度条）、实时日志。
- **发送回执与发送记录**：每条回复都有结构化回执——`confirmed`（微信库核到自身发出记录）/ `sent`（提交完成但未见 DB 记录）/ `unconfirmed`（提交后结果不明，需先看微信原会话）/ `failed`（前置核验失败）；「桥接」页展示最近 40 条发送记录（状态 / 阶段 / 耗时 / 预览），`unconfirmed` 与 `failed` **绝不自动重发**。
- **测试发送与诊断包**：一键向「文件传输助手」发带随机编号的测试消息验证整条链路；「导出诊断包」默认生成脱敏包（版本 / 依赖 / 发送记录摘要 / 配置脱敏副本，不含日志原文与消息预览、wxid 打码），勾选「包含日志原文」才附带最近日志。

## 环境要求

- **Windows**（微信 4.x 的 UIA 自动化仅 Windows）
- **微信 4.x**（实测 4.2.0.53；微信 4.x 用 Qt 自绘渲染，`wxauto` 已停更且不支持 4.x）
- **DeepSeek Harness** desktop / web profile（兼容 `0.2.2-rc.5`，范围 `>=0.2.1-0 <0.3.0-0`）
- **Node.js** ≥ 22.19（ESM）
- **Python 3.12**（优先使用 DSH 自带的 Python；无则用 WorkBuddy Python 3.13 兜底）

## 安装

在 DSH 内置终端执行：

```bash
dsh plugin --profile desktop add dsh-wechat-connecter
```

Web 端把 `desktop` 改为 `web`。安装后**彻底退出并重开 DSH**（宿主半代码需重启才加载）。

也可从 [Releases](https://github.com/SunshnX/dsh-wechat-connecter/releases) 下载 `.tgz` 本地安装：

```bash
dsh plugin --profile desktop add ./dsh-wechat-connecter-0.1.23.tgz
```

## 使用

1. 打开「设置 → 微信连接」。
2. 点击「安装依赖」自动安装 `wechatauto-replica==1.3.0.2`（有实时进度条）。
3. 确认微信已登录，点击「启动桥接」。
4. 在「角色」页选择或编辑人设；在「对话」页按需开关语音转文字、打字延迟、群聊规则等。
5. 用另一个微信给机器人发消息（群聊默认需 @ 才回复），即可在 DSH 会话里看到思考与回复过程。

### 管理页页签说明（v0.6.0 起合并为 5 个）

| 页签 | 内容 |
| --- | --- |
| 连接 | 桥接状态/启停、依赖检查安装、wechatauto 版本与回退、发送记录与诊断导出、实时日志、固定账号、插件更新 |
| 对话 | 机器人昵称、模型与发送通道、私聊/群聊触发开关、群聊高级规则（概率插话/静默/冷场/按群与成员覆盖）、拟人化、语音转文字、工作区 |
| 角色 | 人设 / 世界书（列表 + 编辑）、离线梗库、新建会话的 Agent 预设 |
| 记忆 | 长期记忆设置、3D 记忆图谱、已绑定会话（设为主人 / 按对端设置 / 清空记忆 / 解绑） |
| 自动化 | 主动关心（care）、朋友圈（自动读取 / 缓存预览诊断） |

说明：旧版的「回复」「人设」「会话」「工作区」「主动」「朋友圈」「更新」已分别并入以上页签；低频选项（气泡细节、预算上限、wechatauto 回退、词库格式等）收进「展开」折叠区。

## 目录结构

```
├─ package.json            # DSH 插件清单（dsh 字段、peerDependencies、导出）
├─ cordis.patch.yml        # Cordis loader 条目
├─ locale/                 # 设置页 meta 文案（zh / en）
├─ plugin-src/
│  ├─ host/                # 宿主半（Node/TS，tsup 打包为 lib/index.js）
│  │  ├─ index.ts          # 插件入口：name / inject / apply / RPC
│  │  ├─ config.ts         # 配置 schema + 默认值 + 磁盘持久化
│  │  ├─ session-map.ts    # peer→sessionId 映射持久化
│  │  ├─ persona.ts        # 人设解析与高优先级注入
│  │  ├─ reply.ts          # 触发判定 + 拟人化文本处理
│  │  ├─ group-rules.ts    # 群聊规则（按群/成员覆盖、概率插话、静默、冷场）
│  │  ├─ diagnostics.ts    # 诊断包组装与脱敏（纯函数）
│  │  ├─ peer-policy.ts    # 按对端覆盖策略 + 工作区有效性判定
│  │  ├─ memory.ts         # 文件式记忆注入 + 读写工具
│  │  ├─ memory-layout.js  # 记忆文件分层布局（移植自 soul-md）
│  │  ├─ bridge.ts         # Python 桥接进程托管
│  │  └─ deps.ts           # Python 探测（DSH 优先）与依赖安装
│  └─ client/              # 浏览器半（React，esbuild 打包为 lib/client.js）
│     ├─ index.tsx         # 设置分区 + 侧边栏入口注册
│     ├─ panels.tsx        # 管理页外壳（顶栏 + 5 个页签导航）
│     ├─ ui.tsx            # 设计系统：CSS 变量 + Card/Fold/Switch/Field 等基础组件
│     ├─ store.tsx         # 全局状态、轮询与配置保存（RPC 动作集中在这里）
│     ├─ tabs/             # 5 个页签：Connection / Chat / Persona / Memory / Automation
│     ├─ graph3d.tsx       # 3D 记忆图谱
│     └─ api.ts            # RPC 客户端与类型
├─ bridge/                 # Python sidecar
│  ├─ main.py              # 入口：DB 监听 + 发送 + stdin/stdout 协议
│  ├─ voice.py             # 语音转文字（云端 ASR）
│  ├─ bg_send.py / bg_send_v2.py  # 后台发送通道
│  └─ requirements.txt
├─ lib/                    # 构建产物
└─ test/                   # node --test 测试
```

## 开发

```bash
npm install
npm run build      # tsup 打包 host + esbuild 打包 client
npm run typecheck  # tsc --noEmit
npm test           # node --test
```

## 协议

微信消息通过 `wechatauto-replica`（Apache-2.0）读取本地数据库并发送，插件不篡改、不注入微信客户端代码。语音识别使用云端 ASR 接口，Key 仅保存在本机配置/进程内存。自动化收发可能违反微信用户协议，请自行评估风险，谨慎使用。

## 参考

- [whale_girl](https://github.com/Banan1cee/whale_girl) — 微信连接与收发、回复触发、拟人化、云端 ASR
- [dsh-im](https://github.com/xmanrui/dsh-im) — DSH IM 桥接、标题前缀、deferred delivery
- [dsh-soul-md](https://github.com/Scorp1o117/dsh-soul-md) — 文件式分层记忆系统
