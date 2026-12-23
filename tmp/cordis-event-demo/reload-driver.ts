import type { Context } from '@deepseek-ai/cordis'
import { ReloadDeskService } from './reload-desk.ts'
import type {} from './demo-gate.ts'

export const name = 'reload-driver'
export const inject = ['demoGate']

export async function apply(ctx: Context) {
  await ctx.demoGate.isolatesDone
  console.log('\n== required service disappears, then returns ==')

  const first = ctx.plugin(ReloadDeskService)
  await first
  await Promise.resolve()

  await first.dispose()
  await Promise.resolve()

  const second = ctx.plugin(ReloadDeskService)
  await second
  await Promise.resolve()
}
