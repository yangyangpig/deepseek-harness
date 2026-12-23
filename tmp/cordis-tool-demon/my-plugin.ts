import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'dsh-rnd-planner'

export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'plan_flutter_skin_change',

    description:
      'Create a structured software development plan for a Flutter UI redesign while preserving existing APIs, data logic and interactions.',

    parameters: {
      projectName: {
        type: 'string',
        required: true,
        description: 'The Flutter project name',
      },

      oldDesignSummary: {
        type: 'string',
        required: true,
        description: 'Summary of the old UI design',
      },

      newDesignSummary: {
        type: 'string',
        required: true,
        description: 'Summary of the new UI design',
      },

      invariants: {
        type: 'string',
        required: true,
        description: 'Requirements that must not change',
      },
    },

    output: {
      schema: { type: 'string' },

      render: (_args, value) => [
        {
          type: 'text',
          text: value,
        },
      ],
    },

    async execute(args) {
      return [
        `# Flutter UI Redesign Plan`,

        `Project: ${args.projectName}`,

        ``,

        `## 1. Requirement Analysis`,

        `- Identify redesign scope`,
        `- Extract constraints`,
        `- Define acceptance criteria`,

        ``,

        `## 2. Design Analysis`,

        `Old design: ${args.oldDesignSummary}`,

        `New design: ${args.newDesignSummary}`,

        `- Compare layout and component changes`,
        `- Compare dimensions and spacing`,
        `- Identify assets and typography changes`,

        ``,

        `## 3. Code Analysis`,

        `- Locate target page and widgets`,
        `- Identify state management`,
        `- Identify API and data dependencies`,
        `- Record existing interactions`,

        ``,

        `## 4. Technical Design`,

        `- List files to change`,
        `- Define widget structure`,
        `- Define responsive layout strategy`,
        `- Confirm no data-layer changes`,

        ``,

        `## 5. Implementation`,

        `- Implement UI changes only`,
        `- Preserve existing APIs`,
        `- Preserve existing interactions`,
        `- Avoid unrelated changes`,

        ``,

        `## 6. Testing`,

        `- Run relevant Flutter tests`,
        `- Verify dimensions and overflow`,
        `- Verify interactions`,
        `- Verify unchanged API/data logic`,

        ``,

        `## 7. Code Review`,

        `- Review modified files`,
        `- Check for unrelated changes`,
        `- Check data-layer modifications`,
        `- Report unresolved issues`,

        ``,

        `## Constraints`,

        args.invariants,
      ].join('\n')
    },
  }))
}
