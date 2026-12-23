import { Service, type Context } from '@deepseek-ai/cordis'

declare module '@deepseek-ai/cordis' {
  interface Context {
    labGreeter: LabGreeterService
  }
}

/**
 * Named capability mounted as `ctx.labGreeter`.
 * `super(ctx, 'labGreeter')` registers the instance; unloading this plugin removes it.
 */
export class LabGreeterService extends Service {
  constructor(ctx: Context) {
    super(ctx, 'labGreeter')
  }

  greet(who: string): string {
    return `Hello, ${who}!`
  }
}

export const name = 'lab-greeter'

export function apply(ctx: Context) {
  ctx.plugin(LabGreeterService)
}
