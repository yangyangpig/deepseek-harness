import { Service, type Context } from '@deepseek-ai/cordis'
import type {} from './lab-counter.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    labMetrics: LabMetricsService
  }
}

/**
 * A service may depend on another service.
 * `static inject` keeps this plugin PENDING until `labCounter` exists.
 */
export default class LabMetricsService extends Service {
  static inject = ['labCounter']

  constructor(ctx: Context) {
    super(ctx, 'labMetrics')
  }

  record(): number {
    return this.ctx.labCounter.increment()
  }

  snapshot(): string {
    return `counter=${this.ctx.labCounter.value()}`
  }
  initialValue(): number {
    return this.ctx.labCounter.initialValue()
  }
}
