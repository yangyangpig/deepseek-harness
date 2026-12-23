/**
 * Detached Session.create path: the append-only log is the source of model
 * history. Covers SessionEventMap, surface ops, deriveMessages, headers,
 * JSON admission, replay, and plugin records.
 */
import assert from 'node:assert/strict'
import {
  Session,
  SESSION_FORMAT_VERSION,
  SessionLogOffset,
  SessionSeq,
  appendPluginRecord,
  buildForkSeed,
  deriveEventMessage,
  foldRequestHeader,
  foldSurface,
  isAppendSurfaceEvent,
  isReplacementSurfaceEvent,
  isSurfaceEligibleType,
  pluginRecordOf,
} from '@deepseek-ai/dsh-session'
import { SurfaceManager } from '@deepseek-ai/dsh-session/surface'
import {
  ECHO_TOOL,
  PROVIDER,
  assistantText,
  assistantToolCall,
  callId,
  describeEvent,
  developerUpdate,
  emptyAssistant,
  expectThrow,
  heading,
  injectedText,
  rewriteProjection,
  roles,
  show,
  sid,
  systemText,
  textOf,
  toolErr,
  toolOk,
  userText,
} from './helpers.ts'

/** Reconstruct the durable events of one completed tool-using turn. */
export function appendCompletedTurn(session: Session, turn: number, prompt: string): void {
  const echo = callId(`echo-${String(turn)}`)
  session.append('turn/start', { turn })
  session.append('step/start', { turn, step: 1 })
  session.append('system/message', {
    turn, step: 1, message: systemText('You are a session demo.'),
  }, { surfaceOp: 'append' })
  session.append('user/message', userText(prompt), { surfaceOp: 'append' })
  session.append('request/header', {
    reason: turn === 1 ? 'initial' : 'change',
    startsSeries: true,
    header: { config: PROVIDER, tools: [ECHO_TOOL] },
  })
  session.append('request/context', {
    provider: PROVIDER.provider,
    model: PROVIDER.model,
    contextWindow: 128_000,
  })
  session.append('assistant/attempt', {
    turn, step: 1,
    stream: [{ type: 'text-chunks', time0: 1, index: 0, dt: [], texts: ['retry me'] }],
  })
  session.append('assistant/message', {
    turn, step: 1,
    stream: [{ type: 'text-chunks', time0: 2, index: 0, dt: [], texts: ['checking'] }],
    message: assistantToolCall(echo, 'echo', '{"text":"hi"}', 'checking'),
    usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
  }, { surfaceOp: 'append' })
  session.append('tool/call', {
    turn, step: 1, callId: echo, name: 'echo', arguments: '{"text":"hi"}',
  })
  session.append('tool/result', {
    turn, step: 1,
    message: toolOk(echo, 'hi'),
    meta: { card: 'echo' },
  }, { surfaceOp: 'append' })
  session.append('step/end', { turn, step: 1 })
  session.append('step/start', { turn, step: 2 })
  session.append('assistant/message', {
    turn, step: 2,
    stream: [],
    message: assistantText('done'),
  }, { surfaceOp: 'append' })
  session.append('step/end', { turn, step: 2 })
  session.append('turn/end', { turn, reason: { kind: 'completed' } })
}

export function demoDetachedLog(): Session {
  heading('SessionEventMap, surface, and deriveMessages')
  assert.equal(SESSION_FORMAT_VERSION, 4)
  show('SESSION_FORMAT_VERSION', SESSION_FORMAT_VERSION)
  show('SessionSeq(0)', SessionSeq(0))
  show('SessionLogOffset(0)', SessionLogOffset(0))
  expectThrow('SessionSeq(-0)', () => SessionSeq(-0), /non-negative safe integer/)

  const session = Session.create(sid('detached'))
  assert.equal(session.header.version, SESSION_FORMAT_VERSION)
  show('header', session.header)
  appendCompletedTurn(session, 1, 'please echo')

  session.append('user/message', injectedText('file changed: a.ts'), { surfaceOp: 'append' })
  session.append('demo/note', { text: 'plugin log-only note' })
  appendPluginRecord(session, 'plugin:session-demo/state', { note: 'experimental' })

  const headerSeq = session.snapshotEvents().find(event => event.type === 'request/header')?.seq
  assert.ok(headerSeq !== undefined)
  session.append('developer/message', {
    turn: 1,
    step: 2,
    headerSeq,
    message: developerUpdate([{ type: 'tool-addition', toolName: 'echo' }]),
  }, { surfaceOp: 'append' })

  show('seq', session.seq)
  show('surface.nodes', session.surface.nodes)
  show('derived roles', roles(session))
  show('derived text', textOf(session))
  assert.deepEqual(roles(session), ['system', 'user', 'assistant', 'tool', 'assistant', 'user', 'developer'])
  assert.ok(session.deriveMessages().every(message => Object.isFrozen(message)))

  const firstUser = session.snapshotEvents().find(event => event.type === 'user/message')
  assert.ok(firstUser !== undefined)
  assert.equal(deriveEventMessage(firstUser)?.role, 'user')
  assert.equal(session.deriveEventMessage(firstUser)?.role, 'user')
  const attempt = session.snapshotEvents().find(event => event.type === 'assistant/attempt')
  assert.ok(attempt !== undefined)
  assert.equal(deriveEventMessage(attempt), null)
  assert.equal(deriveEventMessage(session.snapshotEvents()[0]!), null)

  const logTypes = session.snapshotEvents().map(describeEvent)
  show('log types', logTypes)
  assert.ok(logTypes.includes('assistant/attempt'))
  assert.ok(logTypes.includes('plugin-or-record:demo/note'))
  assert.ok(logTypes.includes('plugin-or-record:plugin:session-demo/state'))

  const recordEvent = session.snapshotEvents().find(event => pluginRecordOf(event) !== undefined)
  assert.ok(recordEvent !== undefined)
  const record = pluginRecordOf(recordEvent)
  assert.equal(record?.type, 'plugin:session-demo/state')
  show('plugin record', record)
  assert.equal(session.deriveMessages().some(message => message.role === 'user' && message.content.some(block => block.type === 'text' && block.text === 'experimental')), false)

  heading('request/header, request/context, toolHistory')
  const folded = foldRequestHeader(session.snapshotEvents())
  assert.deepEqual(session.requestHeader(), folded)
  show('requestHeader', session.requestHeader())
  show('requestContext', session.requestContext())
  show('toolHistory', session.toolHistory())
  assert.equal(session.requestContext()?.contextWindow, 128_000)

  heading('surface replace, transcript vs model history')
  const userNode = session.surface.nodes.find((seq) => {
    const event = session.eventAt(seq)
    return event?.type === 'user/message' && event.data.source.kind === 'user'
  })
  assert.ok(userNode !== undefined)
  const replace = session.append('user/message', userText('please echo (compacted)'), {
    surfaceOp: { op: 'replace', startSeq: userNode, endSeq: userNode },
    sourceEventSeqs: [userNode],
  })
  assert.equal(isReplacementSurfaceEvent(replace), true)
  assert.equal(isAppendSurfaceEvent(firstUser), true)
  assert.equal(isSurfaceEligibleType('user/message'), true)
  assert.equal(isSurfaceEligibleType('turn/start'), false)
  show('after replace', textOf(session))
  const fold = foldSurface(session.snapshotEvents())
  show('fold replacements', fold.replacements)
  assert.ok(fold.replacements.length >= 1)
  const transcript = session.snapshotEvents().filter(isAppendSurfaceEvent).map(event => event.type)
  show('append-origin transcript types', transcript)
  assert.ok(transcript.includes('user/message'))

  heading('system prompt as surface node 0')
  const systemNode = session.surface.nodes[0]
  assert.ok(systemNode !== undefined)
  session.append('system/message', {
    turn: 1, step: 2, message: systemText(''),
  }, {
    surfaceOp: { op: 'replace', startSeq: systemNode, endSeq: systemNode },
    sourceEventSeqs: [systemNode],
  })
  show('after clearing system prompt', roles(session))
  assert.equal(session.deriveMessages()[0]?.role, 'user')

  heading('empty assistant and failed tool result stay distinct')
  const empty = Session.create(sid('empty-assistant'))
  empty.append('turn/start', { turn: 1 })
  empty.append('step/start', { turn: 1, step: 1 })
  empty.append('assistant/message', {
    turn: 1, step: 1, stream: [], message: emptyAssistant(),
    usage: { inputTokens: 3, outputTokens: 0 },
  }, { surfaceOp: 'append' })
  empty.append('step/end', { turn: 1, step: 1 })
  empty.append('turn/end', { turn: 1, reason: { kind: 'max-tokens' } })
  assert.equal(empty.surface.nodes.length, 1)
  assert.deepEqual(empty.deriveMessages(), [])
  show('empty assistant derived', empty.deriveMessages())

  const failed = Session.create(sid('failed-tool'))
  const failedId = callId('fail-1')
  failed.append('turn/start', { turn: 1 })
  failed.append('tool/result', {
    turn: 1, step: 1,
    message: toolErr(failedId, 'boom'),
    error: { name: 'Error', code: 'UNKNOWN', reason: 'boom' },
  }, { surfaceOp: 'append' })
  show('failed tool derived', failed.deriveMessages()[0])
  expectThrow('tool error on success', () => {
    failed.append('tool/result', {
      turn: 1, step: 1,
      message: toolOk(callId('ok-1'), 'ok'),
      error: { name: 'Error', code: 'UNKNOWN' },
    }, { surfaceOp: 'append' })
  }, /error/)

  heading('JSON admission and canonical headers')
  const json = Session.create(sid('json'))
  expectThrow('BigInt payload', () => {
    json.append('user/message', { ...userText('x'), extra: 1n } as never, { surfaceOp: 'append' })
  }, /JSON/)
  expectThrow('missing surfaceOp', () => {
    json.append('user/message' as 'user/message', userText('x'))
  }, /surfaceOp/)
  expectThrow('noncanonical tools: []', () => {
    json.append('request/header', {
      reason: 'initial',
      header: { config: PROVIDER, tools: [] },
    })
  }, /tools|canonical|omit/)
  expectThrow('header.system forbidden', () => {
    json.append('request/header', {
      reason: 'initial',
      header: { config: PROVIDER, system: 'nope' } as never,
    })
  }, /system/)
  assert.equal(json.seq, 0)

  heading('replay, restore, SurfaceManager, message projection')
  const snapshot = session.snapshotEvents()
  const replayed = Session.create(sid('replay'), structuredClone(snapshot), { ...session.header, id: sid('replay') })
  assert.deepEqual(replayed.deriveMessages(), session.deriveMessages())
  const restored = Session.fromRestore(
    sid('restore'),
    structuredClone(snapshot),
    { ...session.header, id: sid('restore') },
    SessionLogOffset(0),
    'shared-frozen',
  )
  assert.deepEqual(restored.deriveMessages(), session.deriveMessages())

  const manager = new SurfaceManager(snapshot)
  show('SurfaceManager.nodes', manager.nodes)

  const projected = Session.create(sid('projected'), undefined, undefined, undefined, [rewriteProjection])
  const source = projected.append('user/message', userText('original'), { surfaceOp: 'append' })
  projected.append('demo/rewrite', { seq: source.seq, text: 'projected' })
  assert.equal(textOf(projected)[0], 'user:projected')
  assert.equal(source.data.content[0]?.type === 'text' ? source.data.content[0].text : '', 'original')
  const detachedFold = foldSurface(projected.snapshotEvents(), [rewriteProjection])
  assert.equal(
    deriveEventMessage(source, detachedFold.projectedMessages)?.content[0]?.type === 'text'
      ? deriveEventMessage(source, detachedFold.projectedMessages)?.content[0]?.text
      : '',
    'projected',
  )
  expectThrow('image/offload without interpreter', () => {
    const bare = Session.create(sid('bare-projection'))
    bare.append('user/message', userText('original'), { surfaceOp: 'append' })
    bare.append('image/offload', { targets: [{ seq: SessionSeq(0), imageIndexes: [0] }] })
  }, /requires a message projection/)

  heading('end-seed marker via constructor seed')
  const inherited = session.snapshotEvents()
  const seeded = Session.create(
    sid('seeded-child'),
    inherited,
    { ...session.header, id: sid('seeded-child'), isSeeded: true },
    SessionLogOffset(inherited.length),
  )
  const marker = seeded.snapshotEvents().find(event => event.type === 'session/end-seed')
  show('seeded end-seed', marker)
  assert.equal(marker?.type === 'session/end-seed' && marker.data.inherited, true)
  show('buildForkSeed last types', buildForkSeed(inherited, SessionSeq(inherited.length - 1)).slice(-3).map(event => event.type))

  return session
}

export function demoTurnEndReasons(): void {
  heading('TurnEndReasonMap')
  const reasons = [
    { kind: 'completed' as const },
    { kind: 'aborted' as const, reason: { kind: 'user' as const } },
    { kind: 'blocked' as const },
    { kind: 'error' as const, error: { message: 'adapter failed', code: 'UNKNOWN' } },
    { kind: 'max-tokens' as const },
    { kind: 'interrupted' as const },
    { kind: 'forked' as const },
  ]
  for (const reason of reasons) {
    const session = Session.create(sid(`reason-${reason.kind}`))
    session.append('turn/start', { turn: 1 })
    session.append('turn/end', { turn: 1, reason })
    const end = session.snapshotEvents().at(-1)
    assert.equal(end?.type, 'turn/end')
    show(`turn/end ${reason.kind}`, end?.type === 'turn/end' ? end.data.reason : undefined)
  }
}
