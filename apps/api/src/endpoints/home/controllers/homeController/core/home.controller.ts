import { resolveResponseLanguage } from "@endpoints/shared/functions/resolveResponseLanguage"
import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  QueryMethod,
  UseInterceptors,
  Headers,
} from "@nestjs/common"
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiSecurity,
  ApiHeader,
} from "@nestjs/swagger"

import {
  HomeFeedBodyDto,
  HomeFeedResponseDto,
  HomeFeedService,
} from "@endpoints/home/services/homeFeedService"
import { LibraryQueryRequestInterceptor } from "@endpoints/shared/interceptors/libraryQueryRequestInterceptor"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"

const DAILY_FEED_EXAMPLE = {
  dailyFeedDate: "2026-11-26",
  blocks: [
    {
      type: "fact",
      factId: "507f1f77bcf86cd799439011",
      text: "У фильма есть два монтажа",
      author: {
        userId: "507f1f77bcf86cd799439013",
        displayName: "Киноклуб",
        avatarUrl: null,
      },
    },
    {
      type: "collection",
      collectionId: "507f1f77bcf86cd799439012",
    },
  ],
}

@Controller("home")
class HomeController {
  constructor(private readonly homeFeedService: HomeFeedService) {}

  @QueryMethod("feed")
  @UseInterceptors(LibraryQueryRequestInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiCookieAuth("accessCookie")
  @ApiSecurity({})
  @ApiConsumes("application/json")
  @ApiBody({
    type: HomeFeedBodyDto,
    required: true,
    examples: {
      matchingTypes: {
        summary: "Пример запроса",
        value: {
          types: {
            allOf: ["movie"],
            anyOf: ["movie", "game"],
            noneOf: ["series"],
          },
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "HomeController_getFeed",
    tags: [SWAGGER_DICTIONARY.tags.homeFeed],
    summary: SWAGGER_DICTIONARY.home.getFeed,
    description: SWAGGER_DICTIONARY.home.feedDescription,
    response: {
      status: 200,
      type: HomeFeedResponseDto,
      description: SWAGGER_DICTIONARY.home.feedResponse,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        guest: {
          summary: "Пример ответа (гость)",
          value: { ...DAILY_FEED_EXAMPLE, libraryContinueStatus: null },
        },
        authenticated: {
          summary: "Пример ответа (авторизованный пользователь)",
          value: { ...DAILY_FEED_EXAMPLE, libraryContinueStatus: "inProgress" },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
      { status: 500, description: SWAGGER_DICTIONARY.home.feedInternalError },
    ],
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  getFeed(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: HomeFeedBodyDto,
    @Headers("accept-language") acceptLanguage?: string,
  ) {
    return this.homeFeedService.getFeed(
      accessToken,
      body,
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { HomeController }
