# 会话日志是模型上下文的来源

对应文档：

- [Sessions](../../docs/subsystems/session.md)
- [Architecture](../../docs/architecture.md)（事件域、turn 流程、Session log、Model-visible means logged、Projection seam）

`Session` 是只追加的 `SessionEvent` 日志。模型看到的 `Message[]` 由 `deriveMessages()` 从 surface 事件派生，从不另存一份。`turn/*`、`step/*`、`assistant/attempt`、`request/header`、`request/context` 和插件仅日志事件会留在日志里，但不会进入模型历史。

## 无密钥运行

在仓库根目录：

```sh
node --import tsx/esm tmp/cordis-session/run-demo.ts
```

脚本会：

1. 用 `Session.create()` 写出一轮含工具调用的持久事件，并打印派生消息。
2. 演示 surface `append` / `replace`、空 assistant 消息、JSON 拒绝、header 折叠、回放与 `session/end-seed`。
3. 挂载 `ctx.sessions` 与 `ctx.sessionProjections`，走 create/get/list/fork/flush、`prepare`/`enter`/`announce`，以及 `session/created`、`session/event`、`session/disposed`。
4. 按 architecture 的 turn 流程核对持久事件；`agent/*`、`llm/stream`、`tools/*` 仍是进程内实时事件。

本树没有挂完整 Host，因此 `ctx.sessionController`、工作区打开、会话日志上传排除这些远程 API 只会被探测为未安装。持久化后端见 [persistence.md](../../docs/subsystems/persistence.md)。完整产品启动仍用：

```sh
pnpm dsh --profile web --dump-config
pnpm dsh web
```

## 文件

- `run-demo.ts`：入口
- `detached-log.ts`：独立 Session 日志、surface、派生历史
- `store.ts`：内存 store、fork、消息投影、session-projection
- `architecture.ts`：architecture.md 中与会话日志相关的对照
- `helpers.ts`：消息工厂与本示例的声明合并
