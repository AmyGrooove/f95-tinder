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
  AccountSetupService,
  SetupBodyDto,
  ConfirmSetupBodyDto,
} from "@endpoints/account/services/accountSetupService"

@Controller("account/credentialSetup")
class AccountSetupController {
  constructor(private readonly accountSetupService: AccountSetupService) {}

  @Patch()
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: ConfirmSetupBodyDto,
    examples: {
      confirm: {
        summary: "Пример запроса",
        value: { code: "042731" },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_confirmSetup",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.account.confirmSetup.summary,
    description: SWAGGER_DICTIONARY.account.confirmSetup.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.confirmSetup.response,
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
        description: SWAGGER_DICTIONARY.common.setupUnavailableOrEmailTaken,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  confirmSetup(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: ConfirmSetupBodyDto,
  ) {
    return this.accountSetupService.confirmSetup(accessToken, body)
  }

  @Post()
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Header("Access-Control-Expose-Headers", ACCOUNT_MAIL_JOB_ID_HEADER)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: SetupBodyDto,
    examples: {
      setup: {
        summary: "Пример запроса",
        value: {
          email: "anna@example.com",
          password: "ExamplePassword42!",
          accessCode: "0123456789abcdef0123456789abcdef",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_requestSetup",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.account.requestSetup.summary,
    description: SWAGGER_DICTIONARY.account.requestSetup.description,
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
        description: SWAGGER_DICTIONARY.common.invalidSessionOrLoginCode,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 409,
        description: SWAGGER_DICTIONARY.common.setupUnavailableOrEmailTaken,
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
  async requestSetup(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: SetupBodyDto,
    @Res({ passthrough: true }) reply: Pick<FastifyReply, "header">,
  ) {
    const jobId = await this.accountSetupService.requestSetup(accessToken, body)
    reply.header(ACCOUNT_MAIL_JOB_ID_HEADER, jobId)
  }
}

export { AccountSetupController }
