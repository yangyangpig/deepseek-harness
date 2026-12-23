# Cordis 服务实验（第 2 层 · 2.1）

在仓库根目录执行。这个目录只练习服务：提供、必需依赖、可选依赖、服务依赖服务、缺失提供者、分组隔离。不需要 API key。

```sh
cd tmp/cordis-services
node --import tsx ../../vendor/cordis/bin.js
```

默认 `cordis.yml` 把 `consumer` 写在提供者前面。`optional-probe` 和 `consumer` 谁先打印都可以，关键行是：

```text
[required] Hello, Ada!
[required] recorded=1 counter=2
[optional] labNotes=absent
```

`optional-probe` 用 `inject: ['labCounter']` 等到计数器，再用 `ctx.get('labNotes')` 探测可选服务。默认组合不挂 `labNotes`，所以第二行是 `absent`，进程仍会正常结束。`labCounter` 那一行的数字取决于 probe 和 consumer 谁先跑。

## 再跑三个组合

把对应文件复制成 `cordis.yml` 后再启动：

```sh
cp cordis.notes.yml cordis.yml && node --import tsx ../../vendor/cordis/bin.js
cp cordis.missing.yml cordis.yml && node --import tsx ../../vendor/cordis/bin.js
cp cordis.isolate.yml cordis.yml && node --import tsx ../../vendor/cordis/bin.js
cp cordis.default.yml cordis.yml
```

或一次检查全部组合（脚本会还原默认 `cordis.yml`）：

```sh
node --import tsx check.ts
```

| 文件 | 要观察的行为 |
|---|---|
| `cordis.yml` | `consumer` 的 `inject` 等到 `labGreeter` / `labMetrics`；`labNotes` 用 `ctx.get`，没有提供者也不报错 |
| `cordis.notes.yml` | 挂上 `labNotes` 后，`ctx.get('labNotes')` 能调用 |
| `cordis.missing.yml` | 没有 greeter 时 `consumer` 停在 PENDING，不崩溃 |
| `cordis.isolate.yml` | 两组各自的 `labCounter`，A 和 B 互不影响 |

## 文件

- `lab-greeter.ts` — 函数插件，在 `apply` 里 `ctx.plugin(LabGreeterService)`，注册名 `labGreeter`
- `lab-counter.ts` — 类插件，服务名 `labCounter`，`prefix` 来自配置
- `lab-metrics.ts` — 类插件，`static inject = ['labCounter']`，服务名 `labMetrics`
- `lab-notes.ts` — 可选服务 `labNotes`
- `consumer.ts` — 必需依赖
- `optional-probe.ts` — 对 `labNotes` 使用 `ctx.get`
- `group-reader.ts` — 隔离组里的消费者
- `diagnose.ts` — 打印 PENDING fiber
