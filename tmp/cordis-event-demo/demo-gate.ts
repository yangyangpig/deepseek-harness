import { Service, type Context } from '@deepseek-ai/cordis'

declare module '@deepseek-ai/cordis' {
  interface Context {
    demoGate: DemoGateService
  }
}

/** Sequences the teaching sections so console output stays in lesson order. */
export class DemoGateService extends Service {
  private resolveWorkflow!: () => void
  private resolveIsolates!: () => void
  private isolatesLeft = 2
  readonly workflowDone: Promise<void>
  readonly isolatesDone: Promise<void>

  constructor(ctx: Context) {
    super(ctx, 'demoGate')
    this.workflowDone = new Promise((resolve) => {
      this.resolveWorkflow = resolve
    })
    this.isolatesDone = new Promise((resolve) => {
      this.resolveIsolates = resolve
    })
  }

  finishWorkflow() {
    this.resolveWorkflow()
  }

  finishIsolate() {
    this.isolatesLeft -= 1
    if (this.isolatesLeft === 0) this.resolveIsolates()
  }
}

export const name = 'demo-gate'

export function apply(ctx: Context) {
  ctx.plugin(DemoGateService)
}
