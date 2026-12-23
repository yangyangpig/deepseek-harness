import type { Context } from '@deepseek-ai/cordis'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import { listNotes, readNote, searchNotes, writeNote } from './notes-store.ts'

export const name = 'note-tools'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'read_note',
    description: 'Read an in-memory note.',
    parameters: {
      path: { type: 'string', required: true, description: 'Note path' },
      limit: { type: 'integer', description: 'Optional max lines' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', required: true },
          offset: { type: 'integer', required: true },
          lines: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                lineNumber: { type: 'integer', required: true },
                text: { type: 'string', required: true },
              },
            },
          },
          totalLines: { type: 'integer', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.lines.map(line => `${line.lineNumber}|${line.text}`).join('\n'),
      }],
      presentationMeta: (_args, value) => value,
    },
    async execute(args, exec) {
      if (!args.path.trim()) throw new ToolArgsError(['path must be a non-empty string'])
      if (exec.signal.aborted) throw exec.signal.reason ?? abortError()
      const note = readNote(args.path)
      if (!note) throw new ToolArgsError([`note not found: ${args.path}`])
      const all = note.content.replace(/\n$/, '').split('\n')
      const window = args.limit === undefined ? all : all.slice(0, args.limit)
      return {
        path: note.path,
        offset: 1,
        lines: window.map((text, index) => ({ lineNumber: index + 1, text })),
        totalLines: all.length,
      }
    },
    presentCall(args) {
      return {
        card: 'generic',
        title: `Read ${args.path}`,
        kind: 'read',
        locations: [{ path: args.path, line: 1 }],
      }
    },
    presentResult(args, result) {
      if (result.isError || !isReadMeta(result.meta)) return undefined
      return {
        card: 'read',
        path: result.meta.path,
        offset: result.meta.offset,
        lines: result.meta.lines,
        totalLines: result.meta.totalLines,
        lang: args.path.endsWith('.md') ? 'md' : undefined,
        content: result.content,
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'write_note',
    description: 'Create or overwrite an in-memory note.',
    parameters: {
      path: { type: 'string', required: true },
      content: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', required: true },
          oldText: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
          newText: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: `wrote ${value.path}` }],
      presentationMeta: (_args, value) => value,
    },
    async execute(args) {
      if (!args.path.trim()) throw new ToolArgsError(['path must be a non-empty string'])
      return writeNote(args.path, args.content)
    },
    presentCall(args) {
      return {
        card: 'diff',
        title: `Write ${args.path}`,
        diffs: [{ path: args.path, oldText: null, newText: args.content }],
        locations: [{ path: args.path }],
      }
    },
    presentResult(_args, result) {
      if (result.isError || !isWriteMeta(result.meta)) return undefined
      return {
        card: 'diff',
        title: `Write ${result.meta.path}`,
        diffs: [{ path: result.meta.path, oldText: result.meta.oldText, newText: result.meta.newText }],
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'search_notes',
    description: 'Search note contents.',
    parameters: {
      query: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          files: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                path: { type: 'string', required: true },
                matches: {
                  type: 'array',
                  required: true,
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      lineNumber: { type: 'integer', required: true },
                      line: { type: 'string', required: true },
                    },
                  },
                },
              },
            },
          },
          truncated: { type: 'boolean', required: true },
          total: { type: 'integer', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.files.flatMap(file => file.matches.map(match => `${file.path}:${match.lineNumber}:${match.line}`)).join('\n') || 'no matches',
      }],
      presentationMeta: (_args, value) => value,
    },
    async execute(args) {
      if (!args.query.trim()) throw new ToolArgsError(['query must be a non-empty string'])
      const hits = searchNotes(args.query)
      const files = new Map<string, { path: string; matches: { lineNumber: number; line: string }[] }>()
      for (const hit of hits) {
        const group = files.get(hit.path) ?? { path: hit.path, matches: [] }
        group.matches.push({ lineNumber: hit.lineNumber, line: hit.line })
        files.set(hit.path, group)
      }
      return { files: [...files.values()], truncated: false, total: hits.length }
    },
    presentCall(args) {
      return { card: 'generic', title: `Search ${args.query}`, kind: 'search' }
    },
    presentResult(_args, result) {
      if (result.isError || !isSearchMeta(result.meta)) return undefined
      return {
        card: 'search',
        shape: 'matches',
        files: result.meta.files,
        truncated: result.meta.truncated,
        total: result.meta.total,
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'list_notes',
    description: 'List note paths.',
    parameters: {},
    output: {
      schema: { type: 'array', items: { type: 'string' } },
      render: (_args, value) => [{ type: 'text', text: value.join('\n') }],
      presentationMeta: (_args, value) => ({ paths: value, truncated: false, total: value.length }),
    },
    async execute() {
      return listNotes().map(note => note.path)
    },
    presentCall() {
      return { card: 'generic', title: 'List notes', kind: 'search' }
    },
    presentResult(_args, result) {
      if (result.isError || !isPathMeta(result.meta)) return undefined
      return {
        card: 'search',
        shape: 'paths',
        paths: result.meta.paths,
        truncated: result.meta.truncated,
        total: result.meta.total,
      }
    },
  }))
}

function abortError(): Error {
  const error = new Error('aborted')
  error.name = 'AbortError'
  return error
}

function isReadMeta(meta: unknown): meta is {
  path: string
  offset: number
  lines: { lineNumber: number; text: string }[]
  totalLines: number
} {
  return typeof meta === 'object' && meta !== null && 'path' in meta && 'lines' in meta
}

function isWriteMeta(meta: unknown): meta is { path: string; oldText: string | null; newText: string } {
  return typeof meta === 'object' && meta !== null && 'newText' in meta && 'path' in meta
}

function isSearchMeta(meta: unknown): meta is {
  files: { path: string; matches: { lineNumber: number; line: string }[] }[]
  truncated: boolean
  total: number
} {
  return typeof meta === 'object' && meta !== null && 'files' in meta && 'total' in meta
}

function isPathMeta(meta: unknown): meta is { paths: string[]; truncated: boolean; total: number } {
  return typeof meta === 'object' && meta !== null && 'paths' in meta && 'total' in meta
}
