import { Service, type Context } from '@deepseek-ai/cordis'

declare module '@deepseek-ai/cordis' {
  interface Context {
    demoAudit: DemoAuditService
  }
}

/** In-memory counter used as a named capability other plugins can call. */
export class DemoAuditService extends Service {
  private counts = new Map<string, number>()

  constructor(ctx: Context) {
    super(ctx, 'demoAudit')
  }

  record(event: string, value = 1) {
    const next = (this.counts.get(event) ?? 0) + value
    this.counts.set(event, next)
    console.log(`[demoAudit] ${event} -> ${next}`)
  }

  snapshot() {
    return Object.fromEntries(this.counts)
  }
}

export const name = 'demo-audit'

export function apply(ctx: Context) {
  ctx.plugin(DemoAuditService)
}
