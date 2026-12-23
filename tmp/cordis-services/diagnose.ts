import { FiberState, type Context } from '@deepseek-ai/cordis'

export const name = 'diagnose'

export function apply(ctx: Context) {
  setTimeout(() => {
    let pending = 0
    for (const runtime of ctx.registry.values()) {
      for (const fiber of runtime.fibers) {
        if (fiber.state === FiberState.PENDING) {
          pending += 1
          console.log(`[diagnose] ${fiber.name} is PENDING — a required service is missing`)
        }
      }
    }
    if (pending === 0) console.log('[diagnose] no PENDING fibers')
    process.exit(pending === 0 ? 1 : 0)
  }, 300)
}
