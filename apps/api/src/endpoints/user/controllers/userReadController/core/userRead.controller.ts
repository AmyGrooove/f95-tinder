import { resolveResponseLanguage } from "@endpoints/shared/functions/resolveResponseLanguage"
import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  Param,
  QueryMethod,
  UseInterceptors,
  Headers,
} from "@nestjs/common"
import {
  ApiConsumes,
  ApiBody,
  ApiCookieAuth,
  ApiParam,
  ApiSecurity,
  ApiHeader,
} from "@nestjs/swagger"
import { Types } from "mongoose"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import {
  UserLibraryBodyDto,
  UserLibraryResponseDto,
  UserLibraryService,
} from "@endpoints/user/services/userLibraryService"
import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { REGEX } from "@shared/static/REGEX"

import { UserLibraryRequestInterceptor } from "../interceptors/userLibraryRequest.interceptor"

const LIBRARY_ITEMS_EXAMPLE = [
  {
    itemId: "507f1f77bcf86cd799439012",
    type: "movie",
    title: "Орбита",
    posterUrl: null,
    owner: {
      status: "completed",
      isFavorite: true,
      rating: 8,
      userItemId: "507f1f77bcf86cd799439013",
      progress: { value: 104, unit: "minute" },
    },
    details: { movie: { duration: 104 }, series: null, game: null },
    viewer: { status: "completed", rating: 9 },
  },
  {
    itemId: "507f1f77bcf86cd799439014",
    type: "animeSeries",
    title: "Орбита",
    posterUrl: null,
    owner: {
      status: "completed",
      isFavorite: true,
      rating: 8,
      userItemId: "507f1f77bcf86cd799439015",
      progress: { value: 24, unit: "episode" },
    },
    details: { movie: null, series: { episodeCount: 24 }, game: null },
    viewer: { status: "planned", rating: null },
  },
  {
    itemId: "000000000000000000000005",
    type: "game",
    title: "Рубеж",
    posterUrl: "https://cdn.example.com/posters/orbit.webp",
    owner: {
      status: "inProgress",
      isFavorite: false,
      rating: null,
      userItemId: "000000000000000000000006",
      progress: { value: 240, unit: "minute" },
    },
    details: {
      movie: null,
      series: null,
      game: { mainStoryDuration: 720, fullCompletionDuration: 960 },
    },
    viewer: { status: "inProgress", rating: 8 },
  },
]

@Controller("users")
class UserReadController {
  constructor(private readonly userLibraryService: UserLibraryService) {}

  @QueryMethod(":userId/library/items")
  @UseInterceptors(UserLibraryRequestInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiCookieAuth("accessCookie")
  @ApiSecurity({})
  @ApiParam({
    name: "userId",
    type: String,
    required: true,
    description: SWAGGER_DICTIONARY.user.library.ownerId,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiConsumes("application/json")
  @ApiBody({
    type: UserLibraryBodyDto,
    required: true,
    examples: {
      filteredPage: {
        summary: "Пример запроса",
        value: {
          search: "Орбита",
          types: {
            allOf: ["movie"],
            anyOf: ["movie", "series"],
            noneOf: ["game"],
          },
          statuses: {
            allOf: ["completed"],
            anyOf: ["completed", "onHold"],
            noneOf: ["dropped"],
          },
          isFavorite: true,
          sorting: { sort: "title", direction: "asc", language: "ru" },
          cursor: "cursorFromPreviousPage",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "UserReadController_readLibrary",
    tags: [SWAGGER_DICTIONARY.tags.profileLibrary],
    summary: SWAGGER_DICTIONARY.user.library.summary,
    description: SWAGGER_DICTIONARY.user.library.description,
    response: {
      status: 200,
      type: UserLibraryResponseDto,
      description: SWAGGER_DICTIONARY.user.library.response,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        guest: {
          summary: "Пример ответа (гость)",
          value: {
            items: LIBRARY_ITEMS_EXAMPLE.map((item) => ({
              ...item,
              viewer: null,
            })),
            nextCursor: null,
          },
        },
        authenticated: {
          summary: "Пример ответа (авторизованный пользователь)",
          value: { items: LIBRARY_ITEMS_EXAMPLE, nextCursor: null },
        },
      },
    },
    errors: [
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 404, description: SWAGGER_DICTIONARY.user.library.notFound },
      {
        status: 413,
        description: SWAGGER_DICTIONARY.user.library.bodyTooLarge,
      },
      {
        status: 415,
        description: SWAGGER_DICTIONARY.user.library.unsupportedMediaType,
      },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
      {
        status: 500,
        description: SWAGGER_DICTIONARY.user.library.internalError,
      },
    ],
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  readLibrary(
    @Param("userId", MongoObjectIdHandler) userId: Types.ObjectId,
    @Body() body: UserLibraryBodyDto,
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Headers("accept-language") acceptLanguage?: string,
  ) {
    return this.userLibraryService.readPage(
      { id: userId, body, accessToken },
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { UserReadController }
