/**
 * Keyless runner: mounts the tool registry, native executor, jobs, and demo
 * plugins, then drives the execution pipeline without a model.
 *
 * From the repository root:
 *   node --import tsx/esm tmp/cordis-tool-demon/run-demo.ts
 */
import { Context } from '@deepseek-ai/cordis'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as NativeToolExecutor from '@deepseek-ai/dsh-tool-executor-native'
import LocalJobRegistry from '@deepseek-ai/dsh-jobs-local'
import * as ToolJobs from '@deepseek-ai/dsh-tool-jobs'

import * as greetTool from './greet-tool.ts'
import * as schemaTool from './schema-tool.ts'
import * as noteTools from './note-tools.ts'
import * as terminalWebTools from './terminal-web-tools.ts'
import * as errorTools from './error-tools.ts'
import * as backgroundTool from './background-tool.ts'
import * as notifyTool from './notify-tool.ts'
import * as pipelineHooks from './pipeline-hooks.ts'

const ctx = new Context()
await ctx.plugin(SystemPrompt)
await ctx.plugin(ToolRuntime)
await ctx.plugin(NativeToolExecutor)
await ctx.plugin(LocalJobRegistry)
await ctx.plugin(ToolJobs)
await ctx.plugin(greetTool)
await ctx.plugin(schemaTool)
await ctx.plugin(noteTools)
await ctx.plugin(terminalWebTools)
await ctx.plugin(errorTools)
await ctx.plugin(backgroundTool)
await ctx.plugin(notifyTool)
await ctx.plugin(pipelineHooks)

let callCounter = 0

async function call(name: string, args: unknown, signal = new AbortController().signal) {
  const batch = await ctx.tools.execute({
    calls: [{
      type: 'tool-call',
      id: brandString<ToolCallId>(`demo-${++callCounter}`),
      name,
      arguments: JSON.stringify(args),
    }],
    signal,
  })
  const result = batch.results[0]?.result
  if (result === undefined) throw new Error(`missing result for ${name}`)
  return result
}

function text(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text ?? '').join('')
}

function show(title: string, result: { isError: boolean; content: { type: string; text?: string }[]; error?: { info?: { name: string; code: string } }; value?: unknown }) {
  console.log(`\n== ${title} ==`)
  console.log(`isError=${result.isError} text=${JSON.stringify(text(result))}`)
  if (result.error?.info) console.log(`error=${result.error.info.name}/${result.error.info.code}`)
  if (result.value !== undefined) console.log(`value=${JSON.stringify(result.value)}`)
}

console.log('registered:', ctx.tools.schemas().map(schema => schema.name).sort().join(', '))

const greet = ctx.tools.get('greet')
console.log('\n== greet method order (Ada) ==')
console.log('presentCall(greet Ada)=', JSON.stringify(greet?.presentCall?.({ name: 'Ada' })))
const greetAda = await call('greet', { name: 'Ada' })
console.log('presentResult(greet Ada)=', JSON.stringify(greet?.presentResult?.({ name: 'Ada' }, {
  content: greetAda.content,
  isError: greetAda.isError,
  meta: greetAda.meta,
})))
show('tutorial greet', greetAda)

// show('schema oneOf + nested object', await call('shape_demo', {
//   title: 'demo',
//   limit: 2,
//   tags: ['a'],
//   meta: { source: 'runner' },
//   target: { kind: 'id', id: 'n1' },
// }))
// show('ToolArgsError empty title', await call('shape_demo', {
//   title: '  ',
//   target: { kind: 'query', query: 'x' },
// }))
// show('read_note + read card', await call('read_note', { path: 'readme.md', limit: 2 }))
// const read = ctx.tools.get('read_note')
// const readResult = await call('read_note', { path: 'readme.md' })
// console.log('presentResult(read)=', JSON.stringify(read?.presentResult?.({ path: 'readme.md' }, {
//   content: readResult.content,
//   isError: readResult.isError,
//   meta: readResult.meta,
// })))
// show('write_note + diff card', await call('write_note', { path: 'todo.md', content: 'ship demo\n' }))
// show('search_notes', await call('search_notes', { query: 'grep-me' }))
// show('list_notes', await call('list_notes', {}))
// show('echo_cmd terminal card', await call('echo_cmd', { command: 'echo hi' }))
// show('lookup_docs web search card', await call('lookup_docs', { query: 'tools' }))
// show('fetch_page web fetch card', await call('fetch_page', { url: 'https://example.test' }))
// show('HarnessError fail_demo', await call('fail_demo', { reason: 'expected failure' }))
// show('notify_next without agent', await call('notify_next', { note: 'hello next turn' }))
show('pre-execute deny', await call('greet', { name: 'blocked' }))
show('guard deny', await call('greet', { name: 'forbidden' }))
// show('ask without approval becomes deny', await call('write_note', { path: 'ask-me', content: 'nope' }))
show('post-execute block SECRET', await call('greet', { name: 'SECRET' }))
show('invalid args', await call('greet', { name: 1 }))
// show('background job handle', await call('background_sleep', { ms: 20, run_in_background: true }))
// show('foreground sleep', await call('background_sleep', { ms: 10 }))

// const abort = new AbortController()
// const pending = call('slow_wait', { ms: 500 }, abort.signal)
// setTimeout(() => abort.abort(), 20)
// show('honor exec.signal', await pending)

await ctx.fiber.dispose()
