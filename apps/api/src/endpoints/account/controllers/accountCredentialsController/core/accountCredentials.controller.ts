import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  Patch,
  Res,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiCookieAuth } from "@nestjs/swagger"
import { Throttle } from "@nestjs/throttler"

import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SecurityCookieService } from "@infrastructure/security/services/cookieService"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"

import {
  AccountService,
  PasswordBodyDto,
} from "@endpoints/account/services/accountService"
import {
  AuthService,
  LoginCodeBodyDto,
  LoginCodeResponseDto,
} from "@endpoints/auth/services/authService"

@Controller()
class AccountCredentialsController {
  constructor(
    private readonly accountService: AccountService,
    private readonly authService: AuthService,
    private readonly securityCookieService: SecurityCookieService,
  ) {}

  @Patch("account/password")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: PasswordBodyDto,
    examples: {
      change: {
        summary: "Пример запроса",
        value: {
          currentPassword: "ExamplePassword42!",
          newPassword: "DifferentPassword57!",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_updatePassword",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.account.updatePassword.summary,
    description: SWAGGER_DICTIONARY.account.updatePassword.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.updatePassword.response,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        "Set-Cookie": {
          description: SWAGGER_DICTIONARY.common.authCookies,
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
        description: SWAGGER_DICTIONARY.account.updatePassword.errors.status409,
      },
      {
        status: 429,
        description: SWAGGER_DICTIONARY.account.updatePassword.errors.status429,
      },
    ],
  })
  async updatePassword(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: PasswordBodyDto,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const tokens = await this.accountService.updatePassword(accessToken, body)

    this.securityCookieService.setAuthCookies(reply, tokens)
  }

  @Patch("account/accessCode")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: LoginCodeBodyDto,
    examples: {
      reissue: {
        summary: "Пример запроса",
        value: { accessCode: "0123456789abcdef0123456789abcdef" },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AuthController_reissueCode",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.auth.reissueCode.summary,
    description: SWAGGER_DICTIONARY.auth.reissueCode.description,
    response: {
      status: 200,
      description: SWAGGER_DICTIONARY.auth.reissueCode.response,
      type: LoginCodeResponseDto,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        "Set-Cookie": {
          description: SWAGGER_DICTIONARY.common.authCookies,
          schema: { type: "string" },
        },
      },
      examples: {
        reissued: {
          summary: "Пример ответа",
          value: { accessCode: "fedcba9876543210fedcba9876543210" },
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
        status: 429,
        description: SWAGGER_DICTIONARY.auth.reissueCode.errors.status429,
      },
    ],
  })
  async reissueCode(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: LoginCodeBodyDto,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const { tokens, response } = await this.authService.reissueCode(
      accessToken,
      body,
    )

    this.securityCookieService.setAuthCookies(reply, tokens)

    return response
  }
}

export { AccountCredentialsController }
