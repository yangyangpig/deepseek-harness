import type { Context } from '@deepseek-ai/cordis'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'

class DemoToolError extends HarnessError {
  constructor(message: string) {
    super(message, 'DEMO_TOOL_FAILED')
  }
}

export const name = 'error-tools'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'fail_demo',
    description: 'Throw a HarnessError so the result keeps name and code.',
    parameters: {
      reason: { type: 'string', required: true },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      throw new DemoToolError(args.reason)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'slow_wait',
    description: 'Wait until timeout or cancellation; honors exec.signal.',
    parameters: {
      ms: { type: 'integer', required: true, description: 'Wait duration in milliseconds' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      if (args.ms < 0) throw new ToolArgsError(['ms must be >= 0'])
      await wait(args.ms, exec.signal)
      return `waited ${args.ms}ms`
    },
  }))
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? abortError())
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason ?? abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

function abortError(): Error {
  const error = new Error('aborted')
  error.name = 'AbortError'
  return error
}
