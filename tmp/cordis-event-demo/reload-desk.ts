import { Service, type Context } from '@deepseek-ai/cordis'

declare module '@deepseek-ai/cordis' {
  interface Context {
    reloadDesk: ReloadDeskService
  }
}

export class ReloadDeskService extends Service {
  constructor(ctx: Context) {
    super(ctx, 'reloadDesk')
    console.log('[reloadDesk] service appeared')
  }
}

export const name = 'reload-desk'
