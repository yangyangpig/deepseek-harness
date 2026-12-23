import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import { defineTool, ToolArgsError, ToolContextUnavailableError } from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-jobs'

declare module '@deepseek-ai/dsh-jobs' {
  interface JobKindMap {
    demo: 'demo'
  }
}

export const name = 'background-tool'
export const inject = ['tools']

export interface Config {
  enableRunInBackground: boolean
}

export const Config: Schema<Config> = Schema.object({
  enableRunInBackground: Schema.boolean().default(true),
})

export function apply(ctx: Context, config: Config) {
  ctx.tools.register(defineTool({
    name: 'background_sleep',
    description: 'Sleep, optionally as a background job that returns a jobId handle.',
    parameters: {
      ms: { type: 'integer', required: true },
      run_in_background: { type: 'boolean', description: 'When true, return a background job handle' },
    },
    output: {
      schema: {
        oneOf: [
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              kind: { type: 'string', const: 'foreground', required: true },
              waitedMs: { type: 'integer', required: true },
            },
          },
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              kind: { type: 'string', const: 'background', required: true },
              jobId: { type: 'string', required: true },
            },
          },
        ],
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.kind === 'background' ? `started background job ${value.jobId}` : `waited ${value.waitedMs}ms`,
      }],
    },
    async execute(args, exec) {
      if (args.ms < 0) throw new ToolArgsError(['ms must be >= 0'])
      if (args.run_in_background) {
        if (!config.enableRunInBackground) {
          throw new ToolArgsError(['run_in_background is disabled by plugin config'])
        }
        const jobs = ctx.get('jobs')
        if (jobs === undefined) throw new ToolContextUnavailableError('ctx.jobs is not composed')
        if (exec.signal.aborted) throw exec.signal.reason ?? abortError()
        const jobId = jobs.start({
          kind: 'demo',
          label: `sleep ${args.ms}ms`,
          ...exec.agent === undefined ? {} : { owner: exec.agent.session.id },
          run(job) {
            const timer = setTimeout(() => {
              job.append(`slept ${args.ms}ms\n`)
            }, args.ms)
            return {
              cancel() {
                clearTimeout(timer)
              },
              done: new Promise((resolve) => {
                setTimeout(() => resolve({ status: 'completed' as const }), args.ms)
              }),
            }
          },
        })
        return { kind: 'background' as const, jobId }
      }
      await wait(args.ms, exec.signal)
      return { kind: 'foreground' as const, waitedMs: args.ms }
    },
    presentCall(args) {
      return {
        card: 'generic',
        title: args.run_in_background ? 'Start background sleep' : 'Sleep',
        kind: 'execute',
        rawInput: args.ms,
      }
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
