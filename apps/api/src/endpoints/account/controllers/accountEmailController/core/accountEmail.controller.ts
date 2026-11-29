import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  Patch,
  Post,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiCookieAuth } from "@nestjs/swagger"
import { Throttle } from "@nestjs/throttler"

import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import { AccountMailJobResponseDto } from "@endpoints/account/dto/accountMailJob.response"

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
  @HttpCode(202)
  @Header("Cache-Control", "no-store")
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
      status: 202,
      description: SWAGGER_DICTIONARY.common.mailQueued,
      type: AccountMailJobResponseDto,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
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
  ): Promise<AccountMailJobResponseDto> {
    const jobId = await this.accountEmailService.requestEmail(accessToken, body)
    return { jobId }
  }
}

export { AccountEmailController }
