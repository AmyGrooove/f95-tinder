import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  Patch,
  Post,
  Res,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiCookieAuth } from "@nestjs/swagger"
import { Throttle } from "@nestjs/throttler"
import type { FastifyReply } from "fastify"

import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import { ACCOUNT_MAIL_JOB_ID_HEADER } from "@endpoints/account/static/ACCOUNT_MAIL_JOB_ID_HEADER"

import {
  EmailBodyDto,
  ConfirmEmailBodyDto,
  AccountEmailService,
} from "@endpoints/account/services/accountEmailService"

@Controller("account/emailChange")
class AccountEmailController {
  constructor(private readonly accountEmailService: AccountEmailService) {}

  @Patch()
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: ConfirmEmailBodyDto,
    examples: {
      confirm: {
        summary: "Пример запроса",
        value: { code: "042731" },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_confirmEmail",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.account.confirmEmail.summary,
    description: SWAGGER_DICTIONARY.account.confirmEmail.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.confirmEmail.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      {
        status: 400,
        description: SWAGGER_DICTIONARY.common.invalidConfirmation,
      },
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.unauthorized,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 409,
        description: SWAGGER_DICTIONARY.common.setupIncompleteOrEmailTaken,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  confirmEmail(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: ConfirmEmailBodyDto,
  ) {
    return this.accountEmailService.confirmEmail(accessToken, body)
  }

  @Post()
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Header("Access-Control-Expose-Headers", ACCOUNT_MAIL_JOB_ID_HEADER)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: EmailBodyDto,
    examples: {
      change: {
        summary: "Пример запроса",
        value: {
          email: "anna@example.com",
          currentPassword: "ExamplePassword42!",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_requestEmail",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.account.requestEmail.summary,
    description: SWAGGER_DICTIONARY.account.requestEmail.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.common.mailQueued,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        [ACCOUNT_MAIL_JOB_ID_HEADER]: {
          description: SWAGGER_DICTIONARY.jobs.mailJobId,
          schema: { type: "string" },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.invalidSessionOrPassword,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 409,
        description: SWAGGER_DICTIONARY.common.setupIncompleteOrEmailTaken,
      },
      {
        status: 429,
        description: SWAGGER_DICTIONARY.common.retryLater,
      },
      {
        status: 503,
        description: SWAGGER_DICTIONARY.common.mailQueueUnavailable,
      },
    ],
  })
  async requestEmail(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: EmailBodyDto,
    @Res({ passthrough: true }) reply: Pick<FastifyReply, "header">,
  ) {
    const jobId = await this.accountEmailService.requestEmail(accessToken, body)
    reply.header(ACCOUNT_MAIL_JOB_ID_HEADER, jobId)
  }
}

export { AccountEmailController }
