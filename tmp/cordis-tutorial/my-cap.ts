import {Service, type Context} from '@deepseek-ai/cordis'
declare module '@deepseek-ai/cordis' {
    interface Context {
        myCap: MyCapService
      }
    }

export abstract class MyCapService extends Service  {
    constructor(ctx: Context) {
        super(ctx, "myCap")
    }
    abstract execute(request: MyCapRequest): Promise<MyCapResult>
}

export interface MyCapRequest {
    input: string
}

  export interface MyCapResult {
    output: string
}



