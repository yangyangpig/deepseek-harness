import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import type {} from './daily-tasks.ts'
import type {} from './demo-gate.ts'

export const name = 'isolate-consumer'
export const inject = ['dailyTasks', 'demoGate']

export interface Config {
  who: string
}

export const Config: Schema<Config> = Schema.object({
  who: Schema.string().required(),
})

export async function apply(ctx: Context, config: Config) {
  await ctx.demoGate.workflowDone
  if (config.who === 'plugin-a') {
    console.log('\n== isolate: same service name, different instance ==')
  }
  // Inside an isolate group this is that group's dailyTasks, not the global one.
  console.log(
    `[isolate] ${config.who} sees desk=${ctx.dailyTasks.desk} tasks=${ctx.dailyTasks.list().length}`,
  )
  await ctx.dailyTasks.addTask(`${config.who} private task`)
  ctx.demoGate.finishIsolate()
}
