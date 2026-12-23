/**
 * Keyless session demo: the append-only log is the only source of model context.
 *
 * From the repository root:
 *   node --import tsx/esm tmp/session/run-demo.ts
 */
import { demoArchitecture } from './architecture.ts'
import { demoDetachedLog, demoTurnEndReasons } from './detached-log.ts'
import { demoDisposed, demoStore, mountStore } from './store.ts'

const detached = demoDetachedLog()
demoTurnEndReasons()

const ctx = await mountStore()
try {
  const live = await demoStore(ctx)
  await demoDisposed(ctx)
  demoArchitecture(ctx, live)
  console.log('\nAll session demo sections passed.')
  console.log(`Detached log seq=${String(detached.seq)}; live log seq=${String(live.seq)}.`)
} finally {
  await ctx.fiber.dispose()
}
