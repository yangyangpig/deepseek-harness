/**
 * Shared factories and assertions for the session demo.
 * Declaration merging here extends SessionEventMap, PluginRecordMap,
 * MessageSourceMap, and SessionProjectionMap the same way a plugin would.
 */
import assert from 'node:assert/strict'
import { brandString } from '@deepseek-ai/dsh-brand'
import {
  createAssistantMessage,
  createDeveloperMessage,
  createSystemMessage,
  createToolResultMessage,
  createUserMessage,
  type ContextFormed,
  type ToolCallId,
  type ToolSchema,
} from '@deepseek-ai/dsh-llm'
import {
  Session,
  type SessionId,
  SessionSeq,
} from '@deepseek-ai/dsh-session'
import type { SessionMessageProjection } from '@deepseek-ai/dsh-session'

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'session-demo': { kind: 'session-demo' } & ContextFormed
  }
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Log-only plugin event: never a SurfaceEventType. */
    'demo/note': { text: string }
    /**
     * Plugin-owned content rewrite. Live stores register a projection
     * interpreter before this event is appended.
     */
    'demo/rewrite': { seq: SessionSeq; text: string }
  }

  interface PluginRecordMap {
    'plugin:session-demo/state': { note: string }
  }
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    'session-demo/turns': { turns: number }
  }
}

export const PROVIDER = { provider: 'mock', model: 'mock' } as const

export const ECHO_TOOL: ToolSchema = {
  name: 'echo',
  description: 'echo',
  parameters: { type: 'object' },
}

export function sid(id: string): SessionId {
  return brandString<SessionId>(id)
}

export function callId(id: string): ToolCallId {
  return brandString<ToolCallId>(id)
}

export function userText(text: string) {
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'user' },
  })
}

export function injectedText(text: string) {
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'session-demo', form: 'notice', summary: text },
  })
}

export function assistantText(text: string) {
  return createAssistantMessage({
    content: [{ type: 'text', text }],
    source: PROVIDER,
  })
}

export function emptyAssistant() {
  return createAssistantMessage({
    content: [],
    source: PROVIDER,
  })
}

export function assistantToolCall(id: ToolCallId, name: string, args: string, preface?: string) {
  return createAssistantMessage({
    content: [
      ...preface === undefined ? [] : [{ type: 'text' as const, text: preface }],
      { type: 'tool-call' as const, id, name, arguments: args },
    ],
    source: PROVIDER,
  })
}

export function toolOk(id: ToolCallId, text: string) {
  return createToolResultMessage({
    callId: id,
    content: [{ type: 'text', text }],
    isError: false,
  })
}

export function toolErr(id: ToolCallId, text: string) {
  return createToolResultMessage({
    callId: id,
    content: [{ type: 'text', text }],
    isError: true,
  })
}

export function systemText(text: string) {
  return createSystemMessage(text)
}

export function developerUpdate(content: Parameters<typeof createDeveloperMessage>[0]['content']) {
  return createDeveloperMessage({
    source: { kind: 'session-demo' },
    content,
  })
}

export function heading(title: string): void {
  console.log(`\n== ${title} ==`)
}

export function show(label: string, value: unknown): void {
  console.log(`${label}:`, typeof value === 'string' ? value : JSON.stringify(value, replacer, 2))
}

function replacer(_key: string, value: unknown): unknown {
  return typeof value === 'bigint' ? String(value) : value
}

export function expectThrow(label: string, run: () => unknown, pattern: RegExp): void {
  try {
    run()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    assert.match(message, pattern, `${label} threw the wrong error: ${message}`)
    console.log(`${label}: ${message}`)
    return
  }
  throw new Error(`${label} was expected to throw`)
}

export function roles(session: Session): string[] {
  return session.deriveMessages().map(message => message.role)
}

export function textOf(session: Session): string[] {
  return session.deriveMessages().map((message) => {
    const parts = message.content.filter(block => block.type === 'text').map(block => block.text)
    return `${message.role}:${parts.join('')}`
  })
}

export const rewriteProjection: SessionMessageProjection<'demo/rewrite'> = {
  type: 'demo/rewrite',
  project(event, context) {
    const source = context.events[event.data.seq - context.baseSeq]
    if (source === undefined) throw new Error('rewrite target is outside the committed window')
    const original = source.type === 'user/message' ? source.data : undefined
    if (original === undefined) throw new Error('rewrite target is not a user message')
    return new Map([[
      source.seq,
      { ...original, content: [{ type: 'text', text: event.data.text }] },
    ]])
  },
}

export function describeEvent(event: { type: string }): string {
  switch (event.type) {
    case 'turn/start':
    case 'turn/end':
    case 'step/start':
    case 'step/end':
    case 'user/message':
    case 'developer/message':
    case 'system/message':
    case 'assistant/message':
    case 'assistant/attempt':
    case 'tool/call':
    case 'tool/result':
    case 'request/header':
    case 'request/context':
    case 'session/end-seed':
      return event.type
    default:
      // SessionEventMap is merge-extensible, so this switch must not use assertNever.
      return `plugin-or-record:${event.type}`
  }
}
