import type { Context } from '@deepseek-ai/cordis'
import type {} from './daily-tasks.ts'

export const name = 'task-policy'

export function apply(ctx: Context) {
  // bail: first non-null/false/undefined return wins; later listeners skip.
  ctx.on('daily-task/check', (title) => {
    if (!title.trim()) return 'empty title'
  })
  // 当第一个on监听器返回值不为空时，后续的on监听器都不会被执行，这个是bail模式
  ctx.on('daily-task/check', (title) => {
    if (title.includes('rm -rf')) return 'forbidden command'
  })

  // serial: awaited in registration order; first decisive assignee wins.
  ctx.on('daily-task/assign', async (taskId) => {
    console.log(`[policy] serial try alice for ${taskId}`)
    if (taskId.endsWith('-1')) return 'alice'
  })
  ctx.on('daily-task/assign', async (taskId) => {
    console.log(`[policy] serial try bob for ${taskId}`)
    return 'bob'
  })

  // waterfall: registration order is outer → inner. Observing listeners must call next().
  ctx.on('daily-task/normalize', async (_title, next) => {
    const downstream = await next()
    return `[normalized] ${downstream}`
  })
  ctx.on('daily-task/normalize', async (title, next) => {
    // Returning without next() short-circuits the rest of the chain.
    if (title.includes('blocked')) return '** blocked **'
    return next()
  })
  ctx.on('daily-task/normalize', async (_title, next) => {
    const downstream = await next()
    return downstream.trim()
  })
}
