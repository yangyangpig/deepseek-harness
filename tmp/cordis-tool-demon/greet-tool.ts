import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { greetText, greetTrace } from './greet-trace.ts'

export const name = 'greet-tool'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'greet',
    description: 'Greet someone by name.',
    parameters: {
      name: { type: 'string', required: true, description: 'The name to greet' },
    },
    output: {
      schema: { type: 'string' },
      // 给模型看的blocks，excute方法返回只有规范值，不返回给模型看的blocks
      render: (_args, value) => {
        greetTrace('output.render', `value=${JSON.stringify(value)}`)
        return [{ type: 'text', text: value }]
      },
    },
    async execute(args) {
      greetTrace('execute', `name=${JSON.stringify(args.name)}`)
      return `Hello, ${args.name}!`
    },
    projectContent(_exec, result) {
      greetTrace('projectContent', `isError=${result.isError} content=${JSON.stringify(greetText(result.content))}`)
      if (result.isError) return undefined
      return [...result.content, { type: 'text', text: ' [projected]' }]
    },
    finalizeContent(_exec, result) {
      greetTrace('finalizeContent', `isError=${result.isError} content=${JSON.stringify(greetText(result.content))}`)
      if (result.isError) return undefined
      return result.content
    },
    presentCall(args) {
      greetTrace('presentCall', `name=${JSON.stringify(args.name)}`)
      return { card: 'generic', title: `Greet ${args.name}`, kind: 'other', rawInput: args.name }
    },
    presentResult(_args, result) {
      greetTrace('presentResult', `isError=${result.isError} content=${JSON.stringify(greetText(result.content))}`)
      return { card: 'generic', title: 'Greeting', content: result.content }
    },
  }))
}
