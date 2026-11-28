import { REGEX } from "@shared/static/REGEX"
import {
  Controller,
  Cookies,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Res,
} from "@nestjs/common"
import { ApiCookieAuth, ApiParam } from "@nestjs/swagger"
import { Types } from "mongoose"

import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import { SecurityCookieService } from "@infrastructure/security/services/cookieService"

import {
  SessionResponseDto,
  SessionService,
} from "@endpoints/auth/services/sessionService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

@Controller("auth")
class SessionController {
  constructor(
    private readonly sessionService: SessionService,
    private readonly securityCookieService: SecurityCookieService,
  ) {}

  @Get("sessions")
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiEndpoint({
    operationId: "AuthController_getSessions",
    tags: [SWAGGER_DICTIONARY.tags.sessions],
    summary: SWAGGER_DICTIONARY.auth.getSessions.summary,
    description: SWAGGER_DICTIONARY.auth.getSessions.description,
    response: {
      status: 200,
      type: SessionResponseDto,
      isArray: true,
      description: SWAGGER_DICTIONARY.auth.getSessions.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      examples: {
        current: {
          summary: "Пример ответа",
          value: [
            {
              sessionId: "000000000000000000000016",
              userAgent: "Mozilla/5.0",
              country: "ru",
              createdAt: "2026-11-25T12:00:00Z",
              expiresAt: "2026-12-26T12:00:00Z",
              lastRefreshedAt: "2026-11-26T12:00:00Z",
              isCurrent: true,
            },
          ],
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
  getSessions(
    @Cookies("__Host-accessToken") accessToken: unknown,
  ): Promise<SessionResponseDto[]> {
    return this.sessionService.getSessions(accessToken)
  }

  @Delete("session/others")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiEndpoint({
    operationId: "AuthController_deleteOtherSessions",
    tags: [SWAGGER_DICTIONARY.tags.sessions],
    summary: SWAGGER_DICTIONARY.auth.deleteOtherSessions.summary,
    description: SWAGGER_DICTIONARY.auth.deleteOtherSessions.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.auth.deleteOtherSessions.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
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
  async deleteOtherSessions(
    @Cookies("__Host-accessToken") accessToken: unknown,
  ) {
    await this.sessionService.deleteOtherSessions(accessToken)
  }

  @Delete("session/:sessionId")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "sessionId",
    description: SWAGGER_DICTIONARY.auth.dto.sessionParams.sessionId,
    type: String,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "AuthController_deleteSession",
    tags: [SWAGGER_DICTIONARY.tags.sessions],
    summary: SWAGGER_DICTIONARY.auth.deleteSession.summary,
    description: SWAGGER_DICTIONARY.auth.deleteSession.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.auth.deleteSession.response,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        "Set-Cookie": {
          description: SWAGGER_DICTIONARY.auth.deleteSession.cookies,
          schema: { type: "string" },
        },
      },
    },
    errors: [
      {
        status: 400,
        description: SWAGGER_DICTIONARY.auth.deleteSession.errors.status400,
      },
      {
        status: 401,
        description: SWAGGER_DICTIONARY.common.unauthorized,
      },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      {
        status: 404,
        description: SWAGGER_DICTIONARY.auth.deleteSession.errors.status404,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  async deleteSession(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("sessionId", MongoObjectIdHandler) sessionId: Types.ObjectId,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const isCurrent = await this.sessionService.deleteSession(
      accessToken,
      sessionId,
    )

    if (isCurrent) {
      this.securityCookieService.clearAuthCookies(reply)
    }
  }

  @Patch("session/refresh")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("refreshCookie")
  @ApiEndpoint({
    operationId: "AuthController_refresh",
    tags: [SWAGGER_DICTIONARY.tags.sessions],
    summary: SWAGGER_DICTIONARY.auth.refresh.summary,
    description: SWAGGER_DICTIONARY.auth.refresh.description,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.auth.refresh.response,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        "Set-Cookie": {
          description: SWAGGER_DICTIONARY.common.authCookies,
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
  async refresh(
    @Cookies("__Host-refreshToken") refreshToken: unknown,
    @Res({ passthrough: true }) reply: unknown,
  ) {
    const tokens = await this.sessionService.refresh(refreshToken)

    this.securityCookieService.setAuthCookies(reply, tokens)
  }
}

export { SessionController }
