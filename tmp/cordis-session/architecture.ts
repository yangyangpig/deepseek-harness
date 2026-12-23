/**
 * Architecture map for this demo: Cordis plugin composition, event domains,
 * turn flow as durable log facts, and the session log as model context.
 */
import assert from 'node:assert/strict'
import type { Context } from '@deepseek-ai/cordis'
import { deriveEventMessage, type Session } from '@deepseek-ai/dsh-session'
import { heading, show, textOf } from './helpers.ts'

const ARCHITECTURE = {
  cordis: 'plugins contribute services, typed events, and reversible effects; the session log is a plugin',
  profiles: 'a running dsh is a profile of ordered bundles; inspect with `pnpm dsh --profile web --dump-config`',
  launch: 'supported Node apps launch through dsh profiles; this tmp runner is in-process learning material',
  desktop: 'Electron Desktop Host invokes the same profile runner; this demo does not boot Desktop',
  events: {
    session: 'durable facts appended to the log and broadcast through session/event',
    agent: 'live Agent inbox/step/status/request; not stored as a second message list',
    capability: 'seam events such as tools/* and fs/*',
  },
  durableTurnEvents: [
    'turn/start',
    'step/start',
    'system/message',
    'user/message',
    'request/header',
    'request/context',
    'assistant/attempt',
    'assistant/message',
    'tool/call',
    'tool/result',
    'step/end',
    'turn/end',
  ],
  liveOnly: [
    'agent/pre-step',
    'agent/request',
    'llm/stream',
    'agent/assistant-stream',
    'tools/pre-execute',
    'tools/execute',
    'tools/post-execute',
    'agent/turn-stopping',
  ],
  sessionLog: 'deriveMessages() projects model history; assistant/attempt stays log-only; model-visible means logged',
  format: 'current writer SESSION_FORMAT_VERSION; JSONL v0 session.jsonl, later session.vN.jsonl; generations are never overwritten',
  projectionSeam: 'ctx.sessionProjections folds committed events into client views',
  seams: 'a capability seam is Service Definition + Provider + Consumer; persistence is the sibling of the in-memory store',
  extensions: 'add durable session state by extending SessionEventMap and replaying from the log',
} as const

export function demoArchitecture(ctx: Context, session: Session): void {
  heading('architecture: Cordis, events, turn flow, session log')
  show('mounted services', {
    sessions: ctx.sessions !== undefined,
    sessionProjections: ctx.sessionProjections !== undefined,
    agents: ctx.get('agents') ?? null,
    llm: ctx.get('llm') ?? null,
    tools: ctx.get('tools') ?? null,
  })
  show('architecture map', ARCHITECTURE)

  const durable = session.snapshotEvents().map(event => event.type)
  for (const type of ARCHITECTURE.durableTurnEvents) {
    assert.ok(durable.includes(type as typeof durable[number]), `missing durable turn event ${type}`)
  }
  show('durable events in the live log', durable)

  const derived = session.deriveMessages()
  const fromSurface = session.surface.nodes
    .map(seq => session.eventAt(seq))
    .filter((event): event is NonNullable<typeof event> => event !== undefined)
    .map(event => deriveEventMessage(event))
    .filter((message): message is NonNullable<typeof message> => message !== null)
  assert.deepEqual(derived, fromSurface)
  show('model context from the log', textOf(session))

  const attempts = session.snapshotEvents().filter(event => event.type === 'assistant/attempt')
  assert.ok(attempts.length > 0)
  assert.equal(derived.some(message => message.content.some(block => block.type === 'text' && block.text === 'retry me')), false)
  show('failed attempt kept out of model history', attempts.map(event => event.type))

  heading('where new behavior goes')
  show('durable session state', 'extend SessionEventMap; this demo added demo/note and demo/rewrite')
  show('model-facing context', 'agent.inject() lands as user/message; here it is the injected session-demo source')
}
