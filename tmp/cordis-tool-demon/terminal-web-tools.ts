import type { Context } from '@deepseek-ai/cordis'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'

export const name = 'terminal-web-tools'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'echo_cmd',
    description: 'Simulate a terminal command and return its output.',
    parameters: {
      command: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          output: { type: 'string', required: true },
          exitCode: { type: 'integer', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: value.output }],
      presentationMeta: (_args, value) => value,
    },
    async execute(args) {
      if (!args.command.trim()) throw new ToolArgsError(['command must be a non-empty string'])
      return { output: `ran: ${args.command}`, exitCode: 0 }
    },
    presentCall(args) {
      return { card: 'terminal', title: args.command, description: 'demo terminal card', cwd: '.' }
    },
    presentResult(_args, result) {
      if (result.isError || !isTerminalMeta(result.meta)) return undefined
      return { card: 'terminal', output: result.meta.output, exitCode: result.meta.exitCode }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'lookup_docs',
    description: 'Return a canned web-search style result.',
    parameters: {
      query: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          sources: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                url: { type: 'string', required: true },
                title: { type: 'string' },
                snippet: { type: 'string' },
              },
            },
          },
          truncated: { type: 'boolean', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.sources.map(source => `${source.title ?? source.url}: ${source.url}`).join('\n'),
      }],
      presentationMeta: (_args, value) => value,
    },
    async execute(args) {
      return {
        sources: [{ url: 'https://example.test/docs', title: args.query, snippet: 'demo source' }],
        truncated: false,
      }
    },
    presentCall(args) {
      return { card: 'generic', title: `Search web ${args.query}`, kind: 'search' }
    },
    presentResult(args, result) {
      if (result.isError || !isSearchWebMeta(result.meta)) return undefined
      return {
        card: 'web',
        kind: 'search',
        title: args.query,
        sources: result.meta.sources,
        truncated: result.meta.truncated,
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'fetch_page',
    description: 'Return a canned web-fetch style result.',
    parameters: {
      url: { type: 'string', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          url: { type: 'string', required: true },
          statusCode: { type: 'integer', required: true },
          truncated: { type: 'boolean', required: true },
          body: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: value.body }],
      presentationMeta: (_args, value) => ({
        url: value.url,
        statusCode: value.statusCode,
        truncated: value.truncated,
      }),
    },
    async execute(args) {
      return { url: args.url, statusCode: 200, truncated: false, body: `# fetched ${args.url}` }
    },
    presentCall(args) {
      return { card: 'generic', title: `Fetch ${args.url}`, kind: 'fetch' }
    },
    presentResult(_args, result) {
      if (result.isError || !isFetchMeta(result.meta)) return undefined
      return {
        card: 'web',
        kind: 'fetch',
        url: result.meta.url,
        statusCode: result.meta.statusCode,
        truncated: result.meta.truncated,
      }
    },
  }))
}

function isTerminalMeta(meta: unknown): meta is { output: string; exitCode: number } {
  return typeof meta === 'object' && meta !== null && 'output' in meta && 'exitCode' in meta
}

function isSearchWebMeta(meta: unknown): meta is {
  sources: { url: string; title?: string; snippet?: string }[]
  truncated: boolean
} {
  return typeof meta === 'object' && meta !== null && 'sources' in meta
}

function isFetchMeta(meta: unknown): meta is { url: string; statusCode: number; truncated: boolean } {
  return typeof meta === 'object' && meta !== null && 'url' in meta && 'statusCode' in meta
}
