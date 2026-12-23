import type { Context } from '@deepseek-ai/cordis'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'tool-demo': { kind: 'tool-demo' }
  }
}

export const name = 'notify-tool'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'notify_next',
    description: 'Append durable context for the NEXT model request; does not wake an idle agent.',
    parameters: {
      note: { type: 'string', required: true },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const agent = exec.agent
      if (agent !== undefined) {
        try {
          agent.inject(createUserMessage({
            content: [{ type: 'text', text: args.note }],
            source: { kind: 'tool-demo' },
          }))
        } catch (_disposed) {
          // A disposed agent cannot accept inject; the tool result still succeeds.
        }
      }
      return `queued notice: ${args.note}`
    },
  }))
}
