import { Service, type Context } from '@deepseek-ai/cordis'

declare module '@deepseek-ai/cordis' {
  interface Context {
    labNotes: LabNotesService
  }
}

/** Optional capability. Default composition does not load this provider. */
export default class LabNotesService extends Service {
  constructor(ctx: Context) {
    super(ctx, 'labNotes')
  }

  note(): string {
    return 'notes provider is loaded'
  }
}
