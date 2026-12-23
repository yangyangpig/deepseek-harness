import { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'

export const name = 'config-demo'


// 1. TypeScript 配置类型
export interface Config {
    greeting: string
    targets: string[]
    maxRetries: number
  }


  // 2. 运行时配置校验规则
export const Config: Schema<Config> = Schema.object({
    greeting: Schema.string().default('Hello'),

    targets: Schema.array(String).default([
      'Flutter',
      'Figma',
    ]),

    maxRetries: Schema.number().default(3),
  })

  // 3. 插件运行逻辑
export function apply(ctx: Context, config: Config) {
    console.log('[config-demo] started')

    console.log('[greeting]', config.greeting)

    console.log('[targets]', config.targets)

    console.log('[maxRetries]', config.maxRetries)

    for (const target of config.targets) {
      console.log(`${config.greeting}, ${target}!`)
    }
  }
