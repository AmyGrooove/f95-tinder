import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  Patch,
  Get,
  UseGuards,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiCookieAuth } from "@nestjs/swagger"

import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"

import {
  AccountSettingsBodyDto,
  DisplayNameBodyDto,
  UsernameBodyDto,
  WhoamiResponseDto,
  AccountService,
} from "@endpoints/account/services/accountService"
import { ELanguage } from "@entities/shared/schemas/ELanguage"

import { AccountSettingsJsonGuard } from "../guards/accountSettingsJson.guard"

@Controller("account")
class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Patch("displayName")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: DisplayNameBodyDto,
    examples: {
      change: {
        summary: "Пример запроса",
        value: { displayName: "Анна" },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_updateDisplayName",
    tags: [SWAGGER_DICTIONARY.tags.settingsProfile],
    summary: SWAGGER_DICTIONARY.account.updateDisplayName.summary,
    description: SWAGGER_DICTIONARY.account.updateDisplayName.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.updateDisplayName.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.unauthorized,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  updateDisplayName(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: DisplayNameBodyDto,
  ) {
    return this.accountService.updateDisplayName(accessToken, body)
  }

  @Patch("username")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json", "application/x-www-form-urlencoded")
  @ApiBody({
    type: UsernameBodyDto,
    examples: {
      change: { summary: "Пример запроса", value: { username: "orbitfan" } },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_updateUsername",
    tags: [SWAGGER_DICTIONARY.tags.settingsSecurity],
    summary: SWAGGER_DICTIONARY.account.updateUsername.summary,
    description: SWAGGER_DICTIONARY.account.updateUsername.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.updateUsername.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.unauthorized,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 409,
        description: SWAGGER_DICTIONARY.account.updateUsername.errors.status409,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  updateUsername(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: UsernameBodyDto,
  ) {
    return this.accountService.updateUsername(accessToken, body)
  }

  @Patch("settings")
  @UseGuards(AccountSettingsJsonGuard)
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiConsumes("application/json")
  @ApiBody({
    type: AccountSettingsBodyDto,
    required: true,
    examples: {
      change: {
        summary: "Пример запроса",
        value: { language: ELanguage.ENGLISH },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountController_updateSettings",
    tags: [SWAGGER_DICTIONARY.tags.settingsAccount],
    summary: SWAGGER_DICTIONARY.account.updateSettings.summary,
    description: SWAGGER_DICTIONARY.account.updateSettings.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.updateSettings.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  updateSettings(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: AccountSettingsBodyDto,
  ) {
    return this.accountService.updateSettings(accessToken, body)
  }

  @Get("whoami")
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiEndpoint({
    operationId: "AccountController_whoami",
    tags: [SWAGGER_DICTIONARY.tags.currentUser],
    summary: SWAGGER_DICTIONARY.account.whoami.summary,
    description: SWAGGER_DICTIONARY.account.whoami.description,
    response: {
      status: 200,
      type: WhoamiResponseDto,
      description: SWAGGER_DICTIONARY.account.whoami.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      examples: {
        authenticated: {
          summary: "Пример ответа",
          value: {
            user: {
              userId: "000000000000000000000001",
              displayName: "Анна",
              avatarUrl: "https://cdn.example.com/avatars/anna.webp",
              username: "orbitfan",
              role: "user",
              language: ELanguage.RUSSIAN,
            },
            session: {
              sessionId: "000000000000000000000016",
              country: "ru",
              expiresAt: "2026-12-26T12:00:00Z",
            },
          },
        },
      },
    },
    errors: [
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.unauthorized,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  whoami(@Cookies("__Host-accessToken") accessToken: unknown) {
    return this.accountService.whoami(accessToken)
  }
}

export { AccountController }
