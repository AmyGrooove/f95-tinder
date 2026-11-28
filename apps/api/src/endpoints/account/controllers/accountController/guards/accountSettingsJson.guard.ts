import { isUndefined } from "@shared/functions/checks/isUndefined"
import { Injectable, UnsupportedMediaTypeException } from "@nestjs/common"
import type { CanActivate, ExecutionContext } from "@nestjs/common"
import type { FastifyRequest } from "fastify"

@Injectable()
class AccountSettingsJsonGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest<FastifyRequest>()
    const contentType = headers["content-type"]
      ?.split(";")[0]
      ?.trim()
      .toLowerCase()

    if (!isUndefined(contentType) && contentType !== "application/json") {
      throw new UnsupportedMediaTypeException()
    }

    return true
  }
}

export { AccountSettingsJsonGuard }
