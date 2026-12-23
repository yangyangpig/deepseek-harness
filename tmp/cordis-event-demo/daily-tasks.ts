import { Service, type Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import type {} from './audit.ts'

/** Payload for the emit-mode `daily-task/completed` event. */
export type DailyTaskCompleted = {
  id: string
  title: string
  desk: string
}

export interface Config {
  desk: string
}

export const Config: Schema<Config> = Schema.object({
  desk: Schema.string().default('global'),
})

declare module '@deepseek-ai/cordis' {
  interface Context {
    dailyTasks: DailyTaskService
  }

  interface Events {
    'daily-task/completed'(task: DailyTaskCompleted): void
    'daily-task/check'(title: string): string | undefined
    'daily-task/assign'(taskId: string): Promise<string | undefined> | string | undefined
    'daily-task/normalize'(title: string, next: () => Promise<string>): Promise<string>
  }
}

type Task = {
  id: string
  title: string
  completed: boolean
}

/**
 * Task board service. It depends on `demoAudit`, so Cordis waits for that
 * provider before constructing this instance.
 */
export class DailyTaskService extends Service {
  static inject = ['demoAudit']

  readonly desk: string
  private tasks = new Map<string, Task>()
  private nextId = 1

  constructor(ctx: Context, config: Config) {
    super(ctx, 'dailyTasks')
    this.desk = config.desk
    console.log(`[dailyTasks] mounted desk=${this.desk}`)
  }

  async addTask(title: string): Promise<Task | undefined> {
    const denied = this.ctx.bail('daily-task/check', title)
    if (denied) {
      console.log(`[dailyTasks] bail rejected "${title}": ${denied}`)
      return undefined
    }

    const normalized = await this.ctx.waterfall(
      'daily-task/normalize',
      title,
      async () => title,
    )

    const task = {
      id: `${this.desk}-${this.nextId++}`,
      title: normalized,
      completed: false,
    }
    this.tasks.set(task.id, task)
    this.ctx.demoAudit.record('task_created')
    console.log(`[dailyTasks] created ${task.id}: ${task.title}`)
    return task
  }

  async assignTask(id: string): Promise<string | undefined> {
    return await this.ctx.serial('daily-task/assign', id)
  }

  completeTask(id: string): boolean {
    const task = this.tasks.get(id)
    if (!task || task.completed) return false

    task.completed = true
    this.ctx.demoAudit.record('task_completed')
    this.ctx.emit('daily-task/completed', {
      id: task.id,
      title: task.title,
      desk: this.desk,
    })
    return true
  }

  list() {
    return [...this.tasks.values()]
  }
}

export const name = 'daily-tasks'

export function apply(ctx: Context, config: Config) {
  ctx.plugin(DailyTaskService, config)
}
