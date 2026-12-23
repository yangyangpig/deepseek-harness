import type { Context } from '@deepseek-ai/cordis'
import type {} from './reload-desk.ts'

export const name = 'reload-watcher'
export const inject = ['reloadDesk']

export function apply(ctx: Context) {
  console.log('[reload-watcher] apply: required service is present')
  ctx.effect(() => {
    return () => {
      console.log('[reload-watcher] disposed: required service disappeared')
    }
  })
}
