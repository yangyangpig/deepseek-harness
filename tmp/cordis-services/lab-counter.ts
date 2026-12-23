import { Service, type Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'

export interface Config {
  prefix: string
  initialValue: number
}
// 参数安全声明
export const Config: Schema<Config> = Schema.object({
  prefix: Schema.string().default('lab'),
  initialValue: Schema.number().default(0),
})

declare module '@deepseek-ai/cordis' {
  interface Context {
    labCounter: LabCounterService
  }
}

/**
 * Class-form service plugin. Loader passes validated config into the constructor.
 * The same service name can be isolated per group, so each group owns its counter.
 */
export default class LabCounterService extends Service {
  static Config = Config

  private count = 0

  constructor(ctx: Context, readonly config: Config) {
    super(ctx, 'labCounter')
  }

  increment(): number {
    this.count += 1
    return this.count
  }

  value(): number {
    return this.count
  }

  label(): string {
    return `${this.config.prefix}:${this.count}`
  }
  initialValue(): number {
    return this.config.initialValue
  }
}
