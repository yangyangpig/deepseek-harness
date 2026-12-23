# 一次 Web 提问到回答的完整链路

[English](web-question-flow.md) | 中文

Web 中的问题不会直接调用模型。浏览器通过 Conversation 服务和远程 Session API 提交；Host 接纳消息并交给 Agent；Agent Loop 构造请求、消费模型流并执行工具；Session 事件和临时 Assistant 流帧再返回浏览器显示。

```mermaid
flowchart LR
    A[浏览器输入并提交] --> B[Conversation 服务 sendSession]
    B --> C[客户端 Session prompt]
    C --> D[Host SessionController prompt]
    D --> E[校验并接纳附件]
    E --> F[Agent followup 或 steer]
    F --> G[Agent Loop Turn 与 Step]
    G --> H[组装提示词、工具与 Session 历史]
    H --> I[准备 LLM 调用并流式生成]
    I --> J{是否有工具调用}
    J -->|有| K[执行工具并追加结果]
    K --> G
    J -->|没有| L[提交 assistant/message]
    I -. 临时 Assistant 流帧 .-> M[Session follow 流]
    L --> M
    M --> N[客户端将事件折叠到 Conversation]
    N --> O[Chat 视图渲染回答]
```

这条链路传递两类输出：用于快速显示的临时流帧，以及用于历史、重连和恢复的持久 Session 事件。成功的模型调用以 `assistant/message` 结算；失败的调用使用 `assistant/attempt`。工具调用和结果是持久事件，并进入下一次派生请求。

## 按链路拆解知识点

| 环节 | 需要理解的知识 | 对应文档 | 源码入口 | 可以怎么练习 |
| --- | --- | --- | --- | --- |
| **1. Web 输入与提交** | 草稿状态、键盘和按钮提交、队列与 steer 的区别、附件上传和顺序，以及草稿何时清空。 | [Conversation 包](../packages/client/ui-conversation/README.zh.md)、[Session Controller](../packages/api/session-controller/README.zh.md) | `packages/client/ui-conversation/src/client/input/editor/keymap.ts`、`src/client/input/editor/view-binding.ts`、`src/client/service.ts`（`sendSession`） | 追踪一次纯文本提交，记录选择的模式、请求 id、接纳信号和草稿何时退出。 |
| **2. 客户端 Session 与远程调用** | 客户端创建本地提交回显，通过生成的远程 Session 方法发起调用，并用请求 id 关联接纳与失败。 | [Session Controller](../packages/api/session-controller/README.zh.md) | `packages/api/session-controller/src/client/sessions/session.ts`（`beginSubmission`、`prompt`）、`src/client/sessions/remotes.ts`、`src/client/transport.ts` | 从 `Session.prompt()` 追到远程请求，记录 Session id、内容块、模式、时区和请求 id。 |
| **3. Host 校验与接纳输入** | Host 校验提示词内容和时区，解析活动 Agent、文件回执和图像策略，接纳附件内容，再通过队列或 steer 把消息发给 Agent。 | [Session Controller](../packages/api/session-controller/README.zh.md)、[防御性模式](defensive-patterns/README.zh.md) | `packages/api/session-controller/src/index.ts`（Remote `prompt`）、`src/commands.ts`（`prompt`）、`src/agent.ts` | 追踪重复请求恢复、附件接纳，以及 `agent.followup()` 和 `agent.steer()` 的分支。 |
| **4. Turn 与 Step 生命周期** | 一个 Turn 可以包含多个 Step。一个 Step 是一次模型请求及其触发的工具工作；Inbox 决定是否还需要下一 Step。取消和失败会明确结算 Turn。 | [Agent 生命周期](agent-lifecycle.zh.md)、[Agent Loop](../packages/core/agent-loop/README.zh.md) | `packages/core/agent-loop/src/agent.ts`（`preStep`、`turn`、`step`） | 跟踪 `turn/start`、`step/start`、`step/end` 和 `turn/end`，找出循环继续的条件。 |
| **5. 上下文和请求组装** | 提示词组装会组合所选模型、Session 历史、系统提示、已接纳的工具 schema、运行时上下文和用户输入。模型可见输入必须能从 Session 事件重建。 | [Agent Loop](../packages/core/agent-loop/README.zh.md)、[Session](../packages/core/session/README.zh.md)、[LLM 子系统](subsystems/llm-streaming.zh.md) | `packages/core/agent-loop/src/agent.ts`（`preStep`、请求构造、`deriveMessages`）；`packages/core/session/src/` | 找到 `system/message`、`user/message`、`request/header` 和 `request/context`，说明它们分别保存哪些请求信息。 |
| **6. 模型调用与流式输出** | `prepareCall()` 在接纳输入前绑定 provider 行为和能力；`llm/stream` 返回有类型的流块；Loop 组装流并处理错误、重试和取消。 | [LLM Streaming](subsystems/llm-streaming.zh.md)、[DeepSeek 适配器](../packages/llm/llm-deepseek/README.zh.md) | `packages/core/agent-loop/src/agent.ts`；`packages/llm/llm-deepseek/src/adapter.ts`、`serialize.ts`、`translate.ts` | 分别追踪一个文本块和一个工具调用块，从 provider 解码到 Agent Loop 处理。 |
| **7. 工具调用与多步循环** | Assistant 工具调用经过工具策略和执行。结果按模型顺序追加；下一 Step 派生的历史包含调用和结果。 | [工具执行流水线](tool-execution-pipeline.zh.md)、[Tools 子系统](subsystems/tools.zh.md)、[Agent Loop](../packages/core/agent-loop/README.zh.md) | `packages/core/agent-loop/src/agent.ts`（`tools.execute`）；`packages/` 下已注册的实现 | 追踪一个 `tool-call` 块经过 `tool/call`、执行、`tool/result`，然后进入下一模型请求。 |
| **8. Assistant 结算与 Session** | 临时流块不是持久对话历史。成功输出以 `assistant/message` 结算，并包含紧凑流和用量；失败或取消的调用结算为 `assistant/attempt` 或中断消息。 | [Session](../packages/core/session/README.zh.md)、[Session 持久化](../packages/session/session-persistence/README.zh.md) | `packages/core/agent-loop/src/agent.ts`、`src/assistant-stream.ts`、`packages/core/session/src/` | 对比临时帧和已提交结算，检查取消时已输出前缀如何保留。 |
| **9. Web 回传与渲染** | Host follow 流组合持久 Session 事件与临时 Assistant 帧。客户端将帧与对应结算折叠，更新 Session 状态、组装 Conversation 节点，再渲染 Chat 节点。 | [Session Controller](../packages/api/session-controller/README.zh.md)、[Conversation 节点](../packages/client/ui-chat/src/client/conversation-nodes/README.zh.md) | Host：`packages/api/session-controller/src/index.ts`（`follow`）、`src/history/`；客户端：`src/client/sessions/assistant-stream.ts`、`packages/client/ui-conversation/src/client/conversation/assembler.ts`、`packages/client/ui-chat/src/client/chat/` | 追踪流块到实时界面的路径和结算到持久历史的路径；说明重连基线如何恢复活动流。 |

## 贯穿全链路的核心概念

- **Session 是持久对话事实的来源。** 用户消息、请求元数据、工具调用和结果、Assistant 结算都以事件记录。模型看到的消息历史由这些事件派生。
- **Agent Loop 拥有模型与工具循环。** 如果模型请求工具或收到新的 steering，一条用户问题可能经过多个模型 Step。
- **模型可见输入必须记录。** 追踪请求时，要确认每个输入在 Session 日志中的来源；这样才能回放和恢复。
- **临时输出和持久结算用途不同。** Assistant 流帧让输出尽快显示；结算事件支持历史与重建。
- **Conversation 组装层把事件含义与界面渲染分开。** Session Controller 传输状态，Conversation 组装节点，Chat 组件负责渲染。
- **Queue 和 steer 是投递语义。** Queue 等待后续 Turn；steer 面向下一 Step，并可中断正在进行的生成。两者都不直接调用模型。

## 建议的源码阅读顺序

1. `packages/client/ui-conversation/src/client/input/editor/keymap.ts` 和 `packages/client/ui-conversation/src/client/service.ts`：从输入手势追到提交编排。
2. `packages/api/session-controller/src/client/sessions/session.ts` 和 `packages/api/session-controller/src/client/transport.ts`：从客户端 Session 追到远程传输。
3. `packages/api/session-controller/src/index.ts` 和 `packages/api/session-controller/src/commands.ts`：Host 入口与提示词接纳。
4. `packages/core/agent-loop/src/agent.ts`：Inbox、Turn/Step、请求、流式处理和工具。
5. `packages/core/session/src/` 和 `packages/session/session-persistence/`：事件投影与持久化。
6. `packages/api/session-controller/src/history/` 和 `src/client/sessions/assistant-stream.ts`：Host follow 与客户端流折叠。
7. `packages/client/ui-conversation/src/client/conversation/` 和 `packages/client/ui-chat/src/client/chat/`：Conversation 组装和界面渲染。

建议练习：对“读取一个文件并总结”这个问题，从 Enter 开始画出直到回答渲染的每一跳，并标注每个持久 Session 事件和临时流帧。再确认当前 profile 选择了哪个工具 provider 来读取文件。
