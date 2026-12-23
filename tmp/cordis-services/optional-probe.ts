import type { Context } from '@deepseek-ai/cordis'
import type {} from './lab-counter.ts'
import type {} from './lab-notes.ts'

export const name = 'optional-probe'
// labCounter is required so the printed label is stable. labNotes stays optional.
export const inject = ['labCounter']

export function apply(ctx: Context) {
  // Optional services are looked up at the use site. Missing ones stay undefined.
  const notes = ctx.get('labNotes')
  console.log(`[optional] labCounter=${ctx.labCounter.label()}`)
  console.log(`[optional] labNotes=${notes?.note() ?? 'absent'}`)
}
