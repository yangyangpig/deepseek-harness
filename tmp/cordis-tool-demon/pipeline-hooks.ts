import type { Context } from '@deepseek-ai/cordis'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { PostToolDecision, PreToolDecision, ToolExecution } from '@deepseek-ai/dsh-tools'
import '@deepseek-ai/dsh-tools'
import { greetText, greetTrace } from './greet-trace.ts'
import './notify-tool.ts'

export const name = 'pipeline-hooks'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.on('tools/pre-execute', async (exec, next): Promise<PreToolDecision> => {
    const args = exec.arguments as { name?: string; path?: string }
    if (exec.name === 'greet') greetTrace('tools/pre-execute', `name=${JSON.stringify(args.name)}`)
    if (exec.name === 'greet' && args.name === 'blocked') {
      return { kind: 'deny', reason: 'greet blocked by pre-execute', info: { name: 'DemoDeny', code: 'DEMO_DENY' } }
    }
    if (exec.name === 'write_note' && args.path === 'ask-me') {
      return { kind: 'ask', reason: 'demo ask path' }
    }
    return next()
  })

  ctx.tools.guard((exec: ToolExecution) => {
    const args = exec.arguments as { name?: string }
    if (exec.name === 'greet') greetTrace('guard', `name=${JSON.stringify(args.name)}`)
    if (exec.name === 'greet' && args.name === 'forbidden') {
      return { reason: 'greet forbidden by monotonic guard', info: { name: 'DemoGuard', code: 'DEMO_GUARD' } }
    }
    return undefined
  })

  ctx.on('tools/execute', async (exec, next) => {
    const started = Date.now()
    if (exec.name === 'greet') greetTrace('tools/execute enter')
    const result = await next()
    if (exec.name === 'greet') greetTrace('tools/execute leave', `isError=${result.isError} content=${JSON.stringify(greetText(result.content))}`)
    console.log(`[tools/execute] ${exec.name} ${Date.now() - started}ms`)
    return result
  })

  ctx.on('tools/post-execute', async (exec, result, next): Promise<PostToolDecision> => {
    if (exec.name === 'greet') greetTrace('tools/post-execute', `isError=${result.isError} content=${JSON.stringify(greetText(result.content))}`)
    if (exec.name === 'greet' && !result.isError) {
      const text = result.content.map(block => block.type === 'text' ? block.text : '').join('')
      if (text.includes('SECRET')) {
        return { kind: 'block', feedback: [{ type: 'text', text: 'secret greeting blocked' }], info: { name: 'DemoBlock', code: 'DEMO_BLOCK' } }
      }
      return {
        kind: 'accept',
        content: [...result.content, { type: 'text', text: ' [post]' }],
        additionalContexts: [createUserMessage({
          content: [{ type: 'text', text: 'greet completed' }],
          source: { kind: 'tool-demo' },
        })],
      }
    }
    return next()
  })

  ctx.on('tools/result', (exec, result) => {
    if (exec.name === 'greet') greetTrace('tools/result', `isError=${result.isError} content=${JSON.stringify(greetText(result.content))}`)
    console.log(`[tools/result] ${exec.name} isError=${result.isError}`)
  })
}
