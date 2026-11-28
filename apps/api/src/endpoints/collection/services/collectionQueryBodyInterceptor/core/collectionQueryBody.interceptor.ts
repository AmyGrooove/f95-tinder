import { isRecord } from "@shared/functions/checks/isRecord"
import { BadRequestException, Injectable } from "@nestjs/common"
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from "@nestjs/common"

import { DICTIONARY } from "@entities/shared/static/DICTIONARY"

@Injectable()
class CollectionQueryBodyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<unknown>) {
    const { body } = context.switchToHttp().getRequest<{ body: unknown }>()

    if (!isRecord(body)) {
      throw new BadRequestException(DICTIONARY.collection.queryBodyRequired)
    }

    return next.handle()
  }
}

export { CollectionQueryBodyInterceptor }
