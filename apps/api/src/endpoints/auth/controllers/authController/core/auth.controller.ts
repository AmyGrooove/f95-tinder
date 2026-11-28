import {
  Body,
  Controller,
  Cookies,
  Header,
  Headers,
  HttpCode,
  Post,
  Res,
} from "@nestjs/common"
import { ApiHeader, ApiConsumes, ApiBody, ApiCookieAuth } from "@nestjs/swagger"
import { Throttle } from "@nestjs/throttler"

import {
  ApiEndpoint,
  createSwaggerErrorExample,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SecurityCookieService } from "@infrastructure/security/services/cookieService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"

import {
  LoginCodeBodyDto,
  LoginBodyDto,
  AuthService,
  RegisterResponseDto,
} from "@endpoints/auth/services/authService"

@Controller("auth")
class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly securityCookieService: SecurityCookieService,
  ) {}

  @Post("login/password")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBody({
    type: LoginBodyDto,
    required: true,
    examples: {
      passwordLogin: {
        summary: "Пример запроса",
        value: {
          username: SWAGGER_DICTIONARY.examples.username,
          password: "Example-password-42",
        },
      },
    },
  })
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiHeader({
    name: "User-Agent",
    required: false,
    description: SWAGGER_DICTIONARY.common.userAgent,
  })
  @ApiEndpoint({
    operationId: "AuthController_login",
    tags: [SWAGGER_DICTIONARY.tags.login],
    summary: SWAGGER_DICTIONARY.auth.login.summary,
    description: SWAGGER_DICTIONARY.auth.login.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.common.sessionCreated,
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
        description: SWAGGER_DICTIONARY.auth.login.errors.status401,
        examples: {
          invalidCredentials: createSwaggerErrorExample({
            status: 401,
            summary: "Неверный логин или пароль",
            message: DICTIONARY.auth.invalidLoginCredentials,
          }),
        },
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 429,
        description: SWAGGER_DICTIONARY.common.loginRateLimitExceeded,
      },
    ],
  })
  async login(
    @Body() body: LoginBodyDto,
    @Headers("user-agent") userAgent: string | undefined,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const tokens = await this.authService.login(body, userAgent)

    this.securityCookieService.setAuthCookies(reply, tokens)
  }

  @Post("login/code")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBody({
    type: LoginCodeBodyDto,
    required: true,
    examples: {
      codeLogin: {
        summary: "Пример запроса",
        value: { accessCode: "0123456789abcdef0123456789abcdef" },
      },
    },
  })
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiHeader({
    name: "User-Agent",
    required: false,
    description: SWAGGER_DICTIONARY.common.userAgent,
  })
  @ApiEndpoint({
    operationId: "AuthController_loginByCode",
    tags: [SWAGGER_DICTIONARY.tags.login],
    summary: SWAGGER_DICTIONARY.auth.loginByCode.summary,
    description: SWAGGER_DICTIONARY.auth.loginByCode.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.common.sessionCreated,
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
        description: SWAGGER_DICTIONARY.auth.loginByCode.errors.status401,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 429,
        description: SWAGGER_DICTIONARY.common.loginRateLimitExceeded,
      },
    ],
  })
  async loginByCode(
    @Body() body: LoginCodeBodyDto,
    @Headers("user-agent") userAgent: string | undefined,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const tokens = await this.authService.loginByCode(body, userAgent)

    this.securityCookieService.setAuthCookies(reply, tokens)
  }

  @Post("logout")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiEndpoint({
    operationId: "AuthController_logout",
    tags: [SWAGGER_DICTIONARY.tags.logout],
    summary: SWAGGER_DICTIONARY.auth.logout.summary,
    description: SWAGGER_DICTIONARY.auth.logout.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.auth.logout.response,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        "Set-Cookie": {
          description: SWAGGER_DICTIONARY.common.clearAuthCookies,
          schema: { type: "string" },
        },
      },
    },
    errors: [
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.unauthorized,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  async logout(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    await this.authService.logout(accessToken)

    this.securityCookieService.clearAuthCookies(reply)
  }

  @Post("register")
  @HttpCode(201)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  @ApiHeader({
    name: "User-Agent",
    required: false,
    description: SWAGGER_DICTIONARY.common.userAgent,
  })
  @ApiEndpoint({
    operationId: "AuthController_register",
    tags: [SWAGGER_DICTIONARY.tags.registration],
    summary: SWAGGER_DICTIONARY.auth.register.summary,
    description: SWAGGER_DICTIONARY.auth.register.description,
    response: {
      status: 201,
      description: SWAGGER_DICTIONARY.auth.register.response,
      type: RegisterResponseDto,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        "Set-Cookie": {
          description: SWAGGER_DICTIONARY.common.authCookies,
          schema: { type: "string" },
        },
      },
      examples: {
        newAccount: {
          summary: "Пример ответа",
          value: {
            username: SWAGGER_DICTIONARY.examples.username,
            accessCode: "0123456789abcdef0123456789abcdef",
          },
        },
      },
    },
    errors: [
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 429,
        description: SWAGGER_DICTIONARY.auth.register.errors.status429,
      },
      {
        status: 503,
        description: SWAGGER_DICTIONARY.auth.register.errors.status503,
      },
    ],
  })
  async register(
    @Headers("user-agent") userAgent: string | undefined,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const { tokens, response } = await this.authService.register(userAgent)

    this.securityCookieService.setAuthCookies(reply, tokens)

    return response
  }
}

export { AuthController }
