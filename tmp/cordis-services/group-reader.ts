import type { Context } from '@deepseek-ai/cordis'
import type {} from './lab-counter.ts'

export const name = 'group-reader'
export const inject = ['labCounter']

export function apply(ctx: Context) {
  const first = ctx.labCounter.increment()
  console.log(`[isolate] ${ctx.labCounter.config.prefix} saw ${ctx.labCounter.label()} after increment=${first}`)
}
