# 工具编写与执行流水线示例

对应文档：

- [开发一个工具](../../docs/user/develop/basic/tool.md)
- [工具编写参考](../../docs/cookbook/adding-a-tool.md)
- [工具执行流水线](../../docs/tool-execution-pipeline.md)

## 无密钥运行（推荐）

在仓库根目录：

```sh
node --import tsx/esm tmp/cordis-tool-demon/run-demo.ts
```

它会挂载 `systemPrompt`、`tools`、native executor、jobs，注册全部示例工具，并直接调用流水线。

## 接到 Web UI

```sh
pnpm dsh web --patch ./tmp/cordis-tool-demon/cordis.patch.yml
```

然后让模型调用 `greet`、`read_note` 等工具。需要已配置模型。

## 知识点对照

| 知识点 | 看哪里 |
|---|---|
| `inject: ['tools']` + `defineTool` 最小形态 | `greet-tool.ts` |
| `parameters` 推导 `args`，`execute` 返回 canonical value，`output.render` 转模型内容 | `greet-tool.ts` |
| 可选参数、嵌套 object、`additionalProperties`、`oneOf` | `schema-tool.ts` |
| DSL 表达不了的约束用 `ToolArgsError` | `schema-tool.ts`、`note-tools.ts` |
| `execute(args, exec)`、`exec.signal` | `error-tools.ts` 的 `slow_wait` |
| 预期失败抛 `HarnessError` 子类，保留 `name`/`code` | `error-tools.ts` 的 `fail_demo` |
| `output.schema` 可用 object / array / scalar 根 | 各工具 |
| `presentationMeta` + 纯函数 `presentCall` / `presentResult` | `note-tools.ts`、`terminal-web-tools.ts` |
| generic / terminal / diff / read / search / web 卡片 | 同上 |
| `run_in_background` + `ctx.jobs.start` 返回 `{ kind, jobId }` | `background-tool.ts` |
| `exec.agent.inject` + `MessageSourceMap` | `notify-tool.ts` |
| `tools/pre-execute` allow/deny/ask | `pipeline-hooks.ts` |
| `ctx.tools.guard()` 单调拒绝 | `pipeline-hooks.ts` |
| `tools/execute` 包裹分发 | `pipeline-hooks.ts` |
| `tools/post-execute` 替换内容、block、additionalContexts | `pipeline-hooks.ts` |
| `projectContent` / `finalizeContent` | `greet-tool.ts` |
| `tools/result` 只观察最终结果 | `pipeline-hooks.ts` |
| PTC 直接拿 canonical value，不解析 render 文本 | `background_sleep` 的 object 输出 |
| Web Client 不消费 Host presenter | 见 cookbook；本示例只声明 Host 侧 card |
| `fs/write-intent` / `fs/edit-intent` 只属于 tool-fs 变更 | 本示例的 `write_note` 写内存，不经过真实文件系统 |
| Session 的 `tool/call` / `tool/result` 需要带 `log` 的 Agent 步 | `run-demo.ts` 是无 Agent 的程序化调用，所以只走共享流水线 |
