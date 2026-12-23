import type { Context } from '@deepseek-ai/cordis'
import type {} from './audit.ts'
import type { DailyTaskCompleted } from './daily-tasks.ts'

export const name = 'optional-audit'

// No inject: this plugin still loads when demoAudit is absent.
export function apply(ctx: Context) {
  ctx.on('daily-task/completed', (task: DailyTaskCompleted) => {
    const audit = ctx.get('demoAudit')
    if (!audit) {
      console.log('[optional] demoAudit missing; skip extra record')
      return
    }
    audit.record(`optional:${task.desk}`)
  })
}
