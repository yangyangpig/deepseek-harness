import type { Context } from '@deepseek-ai/cordis'
import type { DailyTaskCompleted } from './daily-tasks.ts'
import type {} from './demo-gate.ts'

export const name = 'task-workflow'
export const inject = ['dailyTasks', 'demoGate']

export async function apply(ctx: Context) {
  console.log('[workflow] started; dailyTasks is ready because of inject')

  // emit listeners are effects: they disappear if this plugin unloads.
  ctx.on('daily-task/completed', (task: DailyTaskCompleted) => {
    console.log(`[notification] ${task.desk} completed: ${task.title}`)
  })
  ctx.on('daily-task/completed', (task: DailyTaskCompleted) => {
    console.log(`[audit-log] completion recorded: ${task.id}`)
  })

  await run(ctx)
  ctx.demoGate.finishWorkflow()
}

async function run(ctx: Context) {
  console.log('\n== bail: empty title is rejected ==')
  await ctx.dailyTasks.addTask('   ')

  console.log('\n== waterfall: trim / wrap title ==')
  const task = await ctx.dailyTasks.addTask('  完成 Flutter 页面换皮  ')
  if (!task) return

  console.log('\n== serial: first decisive assignee wins ==')
  const assignee = await ctx.dailyTasks.assignTask(task.id)
  console.log(`[workflow] assignee = ${assignee}`)

  console.log('\n== emit: complete broadcasts to every listener ==')
  ctx.dailyTasks.completeTask(task.id)

  console.log('\n== waterfall short-circuit: blocked title never reaches later listeners ==')
  await ctx.dailyTasks.addTask('blocked secret')
}
