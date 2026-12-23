import type { Context } from '@deepseek-ai/cordis'
import '@deepseek-ai/dsh-tools'

export const name = 'tool-logger'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.on('tools/result', (exec) => {
    console.log(`[tool-logger] ${exec.name}`)
  })
  ctx.on('tools/pre-execute', async (exec, next) => {
    const args = exec.arguments as { command?: string } | undefined
    const command = args?.command ?? ''
    console.log(`[tool-logger] pre-execute: ${exec.name}`, command || args)
    if (exec.name === 'bash' && command.includes('rm -rf')) {
      console.log(`[tool-logger] DENY: ${command}`)
      return { kind: 'deny', reason: 'You are not allowed to delete files' }
    }
    return next()
  })
}
