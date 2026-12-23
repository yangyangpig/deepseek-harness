# Cordis 服务与事件示例

对应文档：

- [服务与依赖](../../docs/user/develop/framework/service.zh.md)
- [事件系统](../../docs/user/develop/framework/events.zh.md)

在本目录运行：

```sh
node --import tsx ../../vendor/cordis/bin.js
```

## 知识点对照

| 知识点 | 看哪里 |
|---|---|
| 服务是 `ctx` 上的命名能力 | `audit.ts` 的 `demoAudit`，`daily-tasks.ts` 的 `dailyTasks` |
| `Service` 基类 + `super(ctx, name)` | `DemoAuditService` / `DailyTaskService` |
| `Context` 声明合并 | 两个服务文件里的 `declare module '@deepseek-ai/cordis'` |
| 消费方 `inject`，未就绪则等待 | `task-workflow.ts`、`isolate-consumer.ts`、`reload-watcher.ts` |
| 服务依赖其他服务 | `DailyTaskService.static inject = ['demoAudit']` |
| 可选依赖 `ctx.get()` | `optional-audit.ts`（不写 `inject`） |
| 必需服务消失则依赖方 dispose，回来再加载 | `reload-driver.ts` + `reload-watcher.ts`（等 workflow 跑完再演示） |
| `cordis.yml` 的 `isolate` 让同名服务多实例 | `group-a` / `group-b` |
| 事件 `namespace/action` 命名 | `daily-task/completed` 等 |
| `Events` 声明合并 | `daily-tasks.ts` |
| `emit` 广播，返回值忽略 | `completeTask` + workflow 的两个监听器 |
| `bail` 同步短路 | `daily-task/check` |
| `serial` 按序等待，第一个有效返回值胜出 | `daily-task/assign` |
| `waterfall` 必须调用 `next()`，否则短路 | `daily-task/normalize` |
| `ctx.on()` 是 effect，插件卸载时自动移除 | 所有监听器，无需手动 `off` |
| （示例编排，非文档知识点） | `demo-gate.ts` 只负责让控制台按章节顺序打印 |

`turn/*`、`tool/call` 这类是会话日志事件，不是 Cordis 事件；要观察它们应监听 `session/event`。本示例只演示 Cordis 事件。

# 启动测试命令

node --import tsx ../../vendor/cordis/bin.js
