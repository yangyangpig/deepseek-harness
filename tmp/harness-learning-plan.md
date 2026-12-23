# DeepSeek Harness 学习资料与学习计划

> 适用读者：想系统学习 DeepSeek Harness（dsh）的开发者。
> 前置要求：了解 TypeScript 基本语法、会使用命令行（Git + Node.js）。不需要预先了解 Cordis。
> 本文件是个人学习材料，放在 `tmp/`（gitignored），不会进入版本库。

---

## 1. 一分钟认识 Harness

DeepSeek Harness（`dsh`）是 DeepSeek 开源的 agent harness，核心设计只有一句话：

> **Everything is a plugin（一切都是插件）。**

- 底层基于 [Cordis](https://github.com/cordiverse/cordis)（一个插件运行时，已 vendored 到 `vendor/cordis/`）。
- 工具（tools）、LLM 适配器、文件访问、会话日志、乃至 **agent 主循环本身** 都是插件，挂在共享 `ctx`（context）上。
- 因此没有"特权核心"需要打补丁：扩展 dsh = 在旁边挂一个新插件；注册都是可逆的 effect，插件卸载时自动撤销。
- 当前处于 **developer preview**，迭代很快，会有破坏性变更 —— 学习时以仓库内最新文档为准。

**一条主心骨**：先学 Cordis（插件机制），再看架构（事件/循环/能力缝隙），然后动手写插件，最后按贡献者规范参与开发。本计划按这条主线展开。

---

## 2. 学习资源地图（仓库内文档索引）

仓库 `docs/` 下文档是**双语**的（`*.md` 英文 + `*.zh.md` 中文，多数页面顶部有语言切换链接）。以下按主题分类，路径均可直接打开。

### A. 产品使用（用户视角）

| 材料 | 路径 | 说明 |
|---|---|---|
| 用户指南 | `docs/user/guide/index.md`（`index.zh.md`） | 跑起 Web UI、配模型、选工作区、跑任务 |
| 模型配置 | `docs/user/guide/providers.md`（`providers.zh.md`） | 各 provider 与自定义 OpenAI 兼容端点 |
| Python SDK | `docs/user/guide/python-sdk.md`（`python-sdk.zh.md`） | 非 TypeScript 用户的使用入口 |
| 根 README | `README.md`（`README.zh.md`） | 安装、运行、社区入口 |

### B. Cordis 框架（必须先学）

| 材料 | 路径 | 说明 |
|---|---|---|
| Cordis 入门教程 | `docs/cordis-tutorial/index.md`（`index.zh.md`），共 7 章：`01-first-plugin` → `07-into-the-harness`（均有 `.zh.md`） | **动手路线**：每个章节是可运行示例，无需 API key |
| Cordis 概念速览 | `docs/cordis-primer.md`（`cordis-primer.zh.md`） | 概念浓缩版：五大思想 + 分发模式 + waterfall 语义 |
| Cordis API 参考 | `docs/cordis-api/context.md`、`service.md`、`events.md`、`registry.md`、`fiber.md` | 生成式 API 参考（查 API 用） |

### C. 架构总览（理解"为什么"）

| 材料 | 路径 | 说明 |
|---|---|---|
| 架构文档 | `docs/architecture.md`（`architecture.zh.md`） | **必读**：组合机制、核心包、事件、turn 流程、能力缝隙、扩展点地图 |
| 术语表 | `docs/glossary.md`（`glossary.zh.md`） | 全部领域术语的唯一规范解释（seam / scope / turn / step / goal…） |
| 事件生产-消费矩阵 | `docs/event-producer-consumer.md` | 每个事件由谁派发、谁监听（生成式） |
| Agent 生命周期图 | `docs/agent-lifecycle.md` | turn / step 时序图（人工维护） |
| 工具执行流水线 | `docs/tool-execution-pipeline.md` | 工具调用的守卫/执行/结果链路 |
| 能力缝隙图 | `docs/capability-seams.md` | Service Definition / Provider / Consumer 三角色关系图 |
| 模块依赖图 | `docs/module-graph.md` | 包依赖关系（生成式） |
| API 网关 | `docs/api-gateway.md`（`api-gateway.zh.md`） | Host/Client 远程调用（Typert） |

### D. 子系统参考（查字典用，不按顺序读）

| 材料 | 路径 | 说明 |
|---|---|---|
| 子系统目录 | `docs/subsystems/README.md`（`README.zh.md`） | 50+ 个页面索引，每页 = 一个子系统的类型定义 + 生成式 Cordis API 区 |
| 重点子系统 | `docs/subsystems/core.md`、`session.md`、`tools.md`、`system-prompt.md`、`llm-streaming.md`、`persistence.md`、`subagent.md`、`sandbox.md` | 学习阶段建议先读这几个 |
| 生成式目录 | `docs/tool-catalog.md`（模型可见工具全集）、`docs/config-catalog.md`（配置字段全集）、`docs/persistence-catalog.md` | 查表用 |

### E. 动手开发（写插件）

| 材料 | 路径 | 说明 |
|---|---|---|
| 扩展 Cookbook | `docs/cookbook/extension-cookbook.md`（`extension-cookbook.zh.md`） | 工具插件 / 钩子插件 / UI 插件 / 协议驱动 + 功能→机制对照表 |
| 写一个工具 | `docs/cookbook/adding-a-tool.md`（`.zh.md`） | 分步教程 + 验证步骤 |
| 写一个包 | `docs/cookbook/adding-a-package.md`（`.zh.md`） | 包结构、README 规范 |
| LLM 适配器 | `docs/cookbook/adding-an-llm-adapter.md`（`.zh.md`） | 接入新模型 provider |
| 对话节点 | `docs/cookbook/adding-a-conversation-node.md`（`.zh.md`） | Web 客户端 UI 节点 |
| 插件开发用户手册 | `docs/user/develop/basic/`（config / tool / publish）、`docs/user/develop/framework/`（service / events）、`docs/user/develop/practice/llm-adapter.md` | 从 Harness 用户角度写插件的完整路线 |

### F. 贡献者指南（进阶）

| 材料 | 路径 | 说明 |
|---|---|---|
| 开发指南 | `docs/development.md`（`development.zh.md`） | 环境搭建、TypeScript 工程布局、日常命令、CI |
| 测试规范 | `docs/testing.md`（`testing.zh.md`） | 测试策略与快照规范 |
| 防御性编程 | `docs/defensive-patterns.md`（`defensive-patterns.zh.md`） | 生命周期/并发/子进程/teardown 的既定模式 |
| 根约定 | `AGENTS.md`（及 `packages/AGENTS.md`、`docs/AGENTS.md`） | 仓库硬性约定（注册即 effect、事件即扩展点…） |
| 包地图 | `packages/README.md`（`README.zh.md`） | 40+ 个包的职责与 release 预期 |
| 技能库 | `.agents/skills/` | 仓库维护者的可复用工作流（代码评审、文档标准等） |

### G. 可运行示例（最好的"活教材"）

| 材料 | 路径 | 说明 |
|---|---|---|
| 示例叶子 | `examples/headless-agent/`、`examples/acp-agent/`、`examples/jsonrpc-agent/`、`examples/web-cordis/`、`examples/mcp-memory/`、`examples/web-schedule/` | 每个都是可加载的 `cordis.yml` 插件树 |
| 自指 demo | `pnpm run demo:cordis` | agent 修改自己的插件运行时（需 API key） |

---

## 3. 分阶段学习计划

总时长约 **4~6 周**（每天 2~3 小时）；可按你的节奏压缩或拉长。每阶段有明确产出，做完再进下一阶段。

### Phase 0：环境准备（0.5~1 天）

**目标**：本机能跑起 dsh 与整套开发命令。

- 前置：Node.js ≥ 22.19、Corepack 版 pnpm、Git 2.26+。
- 操作：
  ```sh
  git clone https://github.com/deepseek-ai/deepseek-harness.git
  cd deepseek-harness
  pnpm install
  pnpm run typecheck   # 首次完整类型检查，成功即环境就绪
  ```
- 可选：根目录放 `.env`（`DEEPSEEK_API_KEY=sk-...`），供后续 demo 使用；不放也能完成大部分学习（Cordis 教程完全无需 key）。
- **产出**：`pnpm run typecheck` 通过；能解释 `tsconfig.host.json` / `tsconfig.client.json` 两个聚合的含义（读 `docs/development.md` 的 TypeScript project layout 一节）。

### Phase 1：产品体验（1 天）

**目标**：作为用户把产品跑起来，建立"它到底能干什么"的直觉。

- 读：`docs/user/guide/index.md`（中文 `index.zh.md`）+ `providers.md`。
- 做：
  ```sh
  pnpm dsh web          # 启动 Web UI，浏览器打开 http://127.0.0.1:3080
  ```
  配好模型后，新建会话，让它总结这个仓库（正好复习了仓库结构）。
- 可选：有 key 的话跑 `pnpm dsh --profile headless "summarize this workspace"` 体验一次性 headless 模式。
- **产出**：能用 Web UI 完成一次真实任务；理解"会话/工作区/审批"三个基本概念。

### Phase 2：Cordis 框架（2~3 天）⭐ 最重要的地基

**目标**：掌握插件机制的五块基石，能独立写一个挂到 ctx 上的插件。

- 读：`docs/cordis-primer.md`（五大思想 + 四种分发模式 + waterfall 语义），对照 `docs/cordis-api/context.md` 查 API。
- 做：`docs/cordis-tutorial/` 七章**逐章照做**（在 `tmp/cordis-tutorial/` 里建练习目录，用 `node --import tsx ../../vendor/cordis/bin.js` 启动，无需 key）：
  1. 第一个插件（插件就是函数）
  2. 生命周期与 effect（注册可逆）
  3. Service（`ctx.<key>` + `inject` 依赖）
  4. 事件（emit / waterfall / parallel / serial）
  5. 配置（Schema 校验，配错 loud fail）
  6. 组合与 HMR（cordis.yml 即插件树）
  7. 进入 Harness（对真实 harness service 注册工具）
- **检验**：不看文档能默写出：一个带 `inject` 的插件、一个 `ctx.effect()` 注册、一个 waterfall 监听器（记得 `next()`）。

### Phase 3：架构地图（2~3 天）

**目标**：理解"事件是扩展点、一切皆插件"如何落地，能讲清一次对话的完整生命周期。

- 读（按顺序，均可用中文版）：
  1. `docs/architecture.md` —— 核心包表、事件三分法（session / agent / capability）、turn 流程、能力缝隙、扩展点地图；
  2. `docs/glossary.md` —— 边读边查术语（seam、scope、turn、step、round…）；
  3. `docs/agent-lifecycle.md` + `docs/tool-execution-pipeline.md` —— 对照时序图；
  4. `docs/capability-seams.md` + `docs/event-producer-consumer.md` —— 看"缝隙"和"事件"两个横切面。
- **检验**：能画出一次完整 turn 的流程图（claim → pre-step → request → stream → tool/call → 结果 → turn/end），并说出至少 5 个扩展点各对应哪个 `ctx` 事件/服务。

### Phase 4：深入一个子系统（3~5 天）

**目标**：选一个缝隙，读源码 + 读子系统页，把"定义/提供者/消费者"三角色吃透。

- 建议按兴趣选：
  - 想理解核心循环 → `docs/subsystems/core.md` + `packages/core/`；
  - 想理解数据/持久化 → `docs/subsystems/session.md` + `persistence.md` + `packages/session/`；
  - 想理解工具链 → `docs/subsystems/tools.md` + `packages/fs/` 或 `packages/shell/`；
  - 想理解模型侧 → `docs/subsystems/llm-streaming.md` + `packages/llm/`；
  - 想理解子代理 → `docs/subsystems/subagent.md` + `packages/subagent/`。
- 方法：先读对应子系统页（类型 + 生成式 Cordis API 区）→ 再读该包 README → 最后读 `src/` 源码，用 `docs/module-graph.md` 看它依赖谁。
- **产出**：用 200~300 字向别人讲清该缝隙的三角色与两个典型事件；给该包画一张依赖草图。

### Phase 5：写第一个插件（3~5 天）⭐ 从读到写

**目标**：产出至少一个能跑的工具插件或钩子插件。

- 读：`docs/cookbook/extension-cookbook.md`（先看总览与对照表）→ 选一条路：
  - 工具插件：`docs/cookbook/adding-a-tool.md` + `docs/user/develop/basic/tool.md`；
  - LLM 适配器：`docs/cookbook/adding-an-llm-adapter.md`；
  - 钩子/权限：按 `extension-cookbook.md` 的 permission-gate 示例做 `tools/pre-execute` 拦截；
  - 新包：`docs/cookbook/adding-a-package.md`（含包结构、README、JSDoc 规范）。
- 做：参考 `examples/` 里现成的 `cordis.yml` 叶子，把自己的插件挂进一棵可加载的树；用 `pnpm run test` 和 `pnpm run lint` 让质量门通过。
- **检验**：插件能在 `pnpm dsh web` 里被模型调用（或钩子生效），并有对应单测。

### Phase 6：贡献者模式（持续，可选）

**目标**：按仓库规范提交第一个 PR。

- 读：`docs/development.md`（CI 门、lefthook、环境变量）、`docs/testing.md`（快照规范）、根 `AGENTS.md`（约定清单）、`docs/defensive-patterns.md`。
- 做：挑一个 `good first issue` 或自己发现的小改进；遵守"注册即 effect""事件即扩展点""非平凡改动须带 Agent Note"等约定；提交前跑 `pnpm run typecheck && pnpm run lint` 及与改动面匹配的测试（见 `.agents/skills/dsh-pre-push-checks/`）。
- **产出**：一个通过本地检查的 PR。

---

## 4. 路线图总览

| 阶段 | 主题 | 时间 | 核心材料 | 产出 |
|---|---|---|---|---|
| 0 | 环境准备 | 0.5~1 天 | `docs/development.md` 前半 | typecheck 通过 |
| 1 | 产品体验 | 1 天 | `docs/user/guide/` | 跑通一次真实任务 |
| 2 | Cordis 框架 | 2~3 天 | primer + tutorial 7 章 | 会写基础插件 |
| 3 | 架构地图 | 2~3 天 | architecture + glossary + 时序图 | 画出 turn 流程 |
| 4 | 子系统深入 | 3~5 天 | subsystems 页 + 包源码 | 讲清一个缝隙 |
| 5 | 写第一个插件 | 3~5 天 | cookbook 系列 | 可运行插件 |
| 6 | 贡献者模式 | 持续 | development + AGENTS.md | 第一个 PR |

**最短路径**（只想快速上手写插件）：Phase 0 → 2 → 5，约 1.5 周。

---

## 5. 常用命令速查

```sh
pnpm install                  # 安装依赖（workspaces）
pnpm run typecheck            # 全量类型检查（环境就绪标志）
pnpm run test                 # 单元测试（vitest）
pnpm run test:coverage        # CI 覆盖率门（每文件 100%）
pnpm run lint                 # Oxlint
pnpm run build                # tsc 发 lib + tsdown 打包 + Web 构建
pnpm run doc-sync             # 文档相关全部门
pnpm run hygiene              # knip + publint + workspace 约束
pnpm run check:all            # 本地全套门（慢，CI 场景用）

pnpm dsh web                  # 启动 Web UI（http://127.0.0.1:3080）
pnpm dsh --profile headless "task"   # 一次性 headless 任务（需 key）
pnpm run demo:cordis          # 自指 demo：agent 修改自身运行时（需 key）
pnpm run demo:acp             # ACP 自动化服务器（需 key）

# Cordis 教程启动器（在 tmp/cordis-tutorial/ 下）
node --import tsx ../../vendor/cordis/bin.js
```

---

## 6. 学习建议

1. **中文文档优先，英文为准**：`*.zh.md` 适合快速理解；遇到细节歧义回英文原文或源码确认（中文是配对翻译）。
2. **生成的目录不要背**：`tool-catalog`、`config-catalog`、`module-graph`、事件矩阵都是生成式的，用 `pnpm run gen-*` 可重新生成，当字典查即可。
3. **先跑起来再读源码**：Phase 2 教程全程手敲一遍，比读十遍概念都管用；教程 `tmp/` 目录已被 gitignore，可放心折腾。
4. **以"讲得清"为检验标准**：每阶段产出不是"读完了"，而是"能向别人讲清楚 + 能默写关键代码"。
5. **善用 Agent**：架构文档开头就建议"用 agent 探索代码库"；学习中遇到不懂的模块，可以直接让仓库里的 dsh 帮你分析（这就是最好的实战）。
6. **加入社区**：GitHub Discussions、Discord（见根 README），`dsh-plugin` 话题下的第三方插件也是很好的参考源码。

---

## 7. 学习进度自检表

- [ ] Phase 0：`pnpm run typecheck` 通过
- [ ] Phase 1：Web UI 里完成一次任务
- [ ] Phase 2：完成教程 7 章；能默写插件 + effect + waterfall 监听器
- [ ] Phase 3：能画出 turn 生命周期；说出 5+ 扩展点
- [ ] Phase 4：讲清一个能力缝隙的三角色
- [ ] Phase 5：一个可运行的插件 + 单测
- [ ] Phase 6：（可选）一个通过本地检查的 PR
