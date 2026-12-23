/**
 * Live SessionStore: ctx.sessions create/get/list/fork/flush, prepare/enter/
 * announce, session/* events, and the session-projection seam.
 */
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import { z } from 'zod'
import SessionStore, {
  SessionSeq,
  type Session,
  type SessionEvent,
} from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import {
  expectThrow,
  heading,
  rewriteProjection,
  show,
  sid,
  textOf,
  userText,
} from './helpers.ts'
import { appendCompletedTurn } from './detached-log.ts'

export async function mountStore(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(SessionProjectionRegistry)
  return ctx
}

export async function demoStore(ctx: Context): Promise<Session> {
  heading('ctx.sessions create / get / list')
  const created: string[] = []
  const events: string[] = []
  ctx.on('session/created', (session) => {
    created.push(session.id)
  })
  ctx.on('session/event', (_session, event) => {
    events.push(event.type)
  })
  ctx.on('session/created', (session) => {
    if (session.id !== sid('live')) return
    expectThrow('append during session/created', () => session.append('turn/start', { turn: 1 }), /session\/created|read-only|before/)
  })

  expectThrow('relative cwd', () => {
    ctx.sessions.create(sid('bad-cwd'), { meta: { cwd: 'relative' } })
  }, /cwd|absolute/)

  const session = ctx.sessions.create(sid('live'), { meta: { cwd: '/tmp/session-demo' } })
  assert.equal(ctx.sessions.get(session.id), session)
  assert.deepEqual(ctx.sessions.list().map(item => item.id), [session.id])
  show('store ids', ctx.sessions.list().map(item => item.id))
  assert.deepEqual(created, [session.id])

  heading('array append publishes after the full batch')
  const batch = ctx.sessions.create(sid('batch'))
  const batchSeen: { seq: number; logLength: number; surface: readonly number[] }[] = []
  const stop = ctx.on('session/event', (current, event) => {
    if (current !== batch) return
    batchSeen.push({
      seq: event.seq,
      logLength: current.seq,
      surface: [...current.surface.nodes],
    })
    assert.equal(current.currentBatchPublication, event)
  })
  batch.append([
    ['turn/start', { turn: 1 }],
    ['user/message', userText('batch'), { surfaceOp: 'append' }],
  ])
  stop()
  assert.equal(batchSeen[0]?.logLength, 2)
  assert.deepEqual(batchSeen[0]?.surface, [1])
  show('batch publication', batchSeen)

  heading('session/flush without a persistence plugin')
  const flushed = await ctx.sessions.flush(session)
  show('flush participated', flushed)
  assert.equal(flushed, false)

  appendCompletedTurn(session, 1, 'live turn')
  show('live derived', textOf(session))

  heading('prepare / enter / announce')
  const prepared = ctx.sessions.prepare(sid('prepared'), { meta: { cwd: '/tmp/session-demo' } })
  expectThrow('append before enter', () => prepared.append('turn/start', { turn: 1 }), /outside a SessionStore|cannot append/)
  const leave = ctx.effect(() => ctx.sessions.enter(prepared))
  expectThrow('append before announce', () => prepared.append('turn/start', { turn: 1 }), /session\/created|cannot append/)
  ctx.sessions.announce(prepared)
  prepared.append('turn/start', { turn: 1 })
  prepared.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  show('prepared seq', prepared.seq)
  await leave()
  expectThrow('append after removal', () => prepared.append('turn/start', { turn: 2 }), /outside a SessionStore|cannot append/)

  heading('fork closed prefix and open tail')
  const parent = ctx.sessions.create(sid('parent'), { meta: { cwd: '/tmp/session-demo' } })
  appendCompletedTurn(parent, 1, 'fork me')
  parent.append('turn/start', { turn: 2 })
  const closed = ctx.sessions.fork(parent, SessionSeq(parent.snapshotEvents().findLast(event => event.type === 'turn/end')!.seq), sid('closed-child'))
  show('closed fork end-seed', closed.snapshotEvents().find(event => event.type === 'session/end-seed'))
  assert.equal(closed.header.isSeeded, true)
  assert.equal(closed.header.cwd, '/tmp/session-demo')
  assert.ok(closed.inheritedEventCount > 0)
  show('closed child derived', textOf(closed))

  const openChild = ctx.sessions.fork(parent, undefined, sid('open-child'))
  const closers = openChild.snapshotEvents().slice(parent.snapshotEvents().length + 1).map(event => event.type)
  show('open fork closers', closers)
  assert.ok(closers.includes('turn/end'))
  const openEnd = openChild.snapshotEvents().findLast(event => event.type === 'turn/end')
  assert.equal(openEnd?.type === 'turn/end' && openEnd.data.reason.kind, 'forked')

  const earlier = ctx.sessions.fork(
    parent,
    SessionSeq(parent.snapshotEvents().findLast(event => event.type === 'turn/end')!.seq),
    sid('earlier-child'),
  )
  show('fork earlier closed turn while parent tail is open', textOf(earlier))
  expectThrow('fork missing boundary', () => {
    ctx.sessions.fork(parent, SessionSeq(parent.seq), sid('bad-boundary'))
  }, /does not exist|INVALID_BOUNDARY/)
  expectThrow('duplicate child id', () => {
    ctx.sessions.fork(parent, undefined, sid('open-child'))
  }, /already exists|SESSION_ALREADY_EXISTS/)

  heading('plugin-owned message projection on the live store')
  const disposeProjection = ctx.sessions.registerMessageProjection(rewriteProjection)
  const projected = ctx.sessions.create(sid('live-projection'))
  const source = projected.append('user/message', userText('original'), { surfaceOp: 'append' })
  projected.append('demo/rewrite', { seq: source.seq, text: 'rewritten' })
  show('projected live history', textOf(projected))
  assert.equal(textOf(projected)[0], 'user:rewritten')
  await disposeProjection()
  expectThrow('derive after interpreter unload', () => projected.deriveMessages(), /projection|interpreter|unloaded|disposed/)

  heading('session-projection seam')
  const handle = await ctx.sessionProjections.register({
    key: 'session-demo/turns',
    stateSchema: z.object({ turns: z.number().int().nonnegative() }),
    init: () => ({ turns: 0 }),
    apply: (state: { turns: number }, event: SessionEvent) => event.type === 'turn/start'
      ? { turns: state.turns + 1 }
      : state,
    wire: {
      viewSchema: z.object({ turns: z.number().int().nonnegative() }),
      view: state => state,
    },
    stateVersion: 1,
  })
  show('projection state', handle.stateOf(session))
  show('projection snapshot', ctx.sessionProjections.snapshot(session))
  assert.ok(handle.stateOf(session).turns >= 1)
  await handle.dispose()

  heading('Host remotes are absent from this keyless tree')
  show('sessionController', ctx.get('sessionController') ?? null)
  show('sessionLogDeepSeek', ctx.get('sessionLogDeepSeek') ?? null)
  assert.equal(ctx.get('sessionController'), undefined)
  assert.equal(ctx.get('sessionLogDeepSeek'), undefined)

  show('session/event types', [...new Set(events)])
  return session
}

export async function demoDisposed(ctx: Context): Promise<void> {
  heading('session/disposed on fiber unload')
  const disposed: string[] = []
  const listener = ctx.on('session/disposed', session => { disposed.push(session.id) })
  const fiber = await ctx.plugin({
    inject: ['sessions'],
    apply(owner: Context) {
      owner.sessions.create(sid('fiber-owned'))
    },
  })
  assert.ok(ctx.sessions.get(sid('fiber-owned')))
  await fiber.dispose()
  listener()
  assert.deepEqual(disposed, [sid('fiber-owned')])
  assert.equal(ctx.sessions.get(sid('fiber-owned')), undefined)
  show('disposed', disposed)
}
