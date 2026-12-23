import type { Context } from '@deepseek-ai/cordis'
import type {} from './lab-greeter.ts'
import type {} from './lab-metrics.ts'

export const name = 'consumer'
export const inject = ['labGreeter', 'labMetrics']

export function apply(ctx: Context) {
  // inject guarantees both services exist before apply runs.
  console.log(`[required] ${ctx.labGreeter.greet('Ada')}`)
  const recorded = ctx.labMetrics.record()
  const initialValue = ctx.labMetrics.initialValue()
  console.log(`[required] initialValue=${initialValue}`)
  ctx.labMetrics.record()
  console.log(`[required] recorded=${recorded} ${ctx.labMetrics.snapshot()}`)
}
