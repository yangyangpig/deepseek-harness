import type { Context } from '@deepseek-ai/cordis'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'

export const name = 'schema-tool'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'shape_demo',
    description: 'Demonstrate nested objects, optional fields, oneOf, and extra argument checks.',
    parameters: {
      title: { type: 'string', required: true, description: 'Non-empty title' },
      limit: { type: 'integer', description: 'Optional positive integer' },
      tags: { type: 'array', items: { type: 'string' } },
      meta: {
        type: 'object',
        additionalProperties: false,
        properties: {
          source: { type: 'string' },
        },
      },
      target: {
        required: true,
        oneOf: [
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              kind: { type: 'string', const: 'id', required: true },
              id: { type: 'string', required: true },
            },
          },
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              kind: { type: 'string', const: 'query', required: true },
              query: { type: 'string', required: true },
            },
          },
        ],
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string', required: true },
          resolved: { type: 'string', required: true },
          limit: { type: 'integer' },
        },
      },
      render: (_args, value) => [{ type: 'text', text: `${value.title} -> ${value.resolved}` }],
    },
    async execute(args) {
      // Schema DSL cannot express non-empty / positive; reject with ToolArgsError.
      if (!args.title.trim()) throw new ToolArgsError(['title must be a non-empty string'])
      if (args.limit !== undefined && args.limit <= 0) {
        throw new ToolArgsError(['limit must be a positive integer'])
      }
      const resolved = args.target.kind === 'id' ? args.target.id : args.target.query
      return {
        title: args.title.trim(),
        resolved,
        ...args.limit === undefined ? {} : { limit: args.limit },
      }
    },
  }))
}
