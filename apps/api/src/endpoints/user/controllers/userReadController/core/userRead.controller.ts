import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  Param,
  QueryMethod,
  UseInterceptors,
} from "@nestjs/common"
import {
  ApiConsumes,
  ApiBody,
  ApiCookieAuth,
  ApiParam,
  ApiSecurity,
  ApiTags,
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

@ApiTags(SWAGGER_DICTIONARY.tags.profile)
@Controller("users")
class UserReadController {
  constructor(private readonly userLibraryService: UserLibraryService) {}

  @QueryMethod(":id/library")
  @UseInterceptors(UserLibraryRequestInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiCookieAuth("accessCookie")
  @ApiSecurity({})
  @ApiParam({
    name: "id",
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
      favorites: {
        summary: "Только избранные произведения",
        value: { isFavorite: true, limit: 10 },
      },
      unrated: {
        summary: "Завершённые произведения без оценки",
        value: { isUnrated: true, statuses: { anyOf: ["completed"] } },
      },
    },
  })
  @ApiEndpoint({
    operationId: "UserReadController_readLibrary",
    summary: SWAGGER_DICTIONARY.user.library.summary,
    description: SWAGGER_DICTIONARY.user.library.description,
    response: {
      status: 200,
      type: UserLibraryResponseDto,
      description: SWAGGER_DICTIONARY.user.library.response,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        publicPage: {
          summary: "Страница библиотеки для гостя",
          value: {
            items: [
              {
                itemId: "507f1f77bcf86cd799439012",
                type: "movie",
                title: { ru: "Орбита", en: "Orbit" },
                posterUrl: null,
                status: "completed",
                isFavorite: true,
                rating: 8,
                ratingAverage: 7.5,
                movie: { duration: 104 },
                series: null,
                game: null,
                userItemId: "507f1f77bcf86cd799439013",
                progress: { value: 104, unit: "minute" },
                viewer: null,
              },
            ],
            nextCursor: null,
          },
        },
        pageWithViewer: {
          summary: "Чужая библиотека с данными зрителя",
          value: {
            items: [
              {
                itemId: "507f1f77bcf86cd799439012",
                type: "animeSeries",
                title: { ru: "Орбита", en: "Orbit" },
                posterUrl: null,
                status: "completed",
                isFavorite: true,
                rating: 8,
                ratingAverage: 7.5,
                movie: null,
                series: { episodeCount: 24 },
                game: null,
                userItemId: "507f1f77bcf86cd799439013",
                progress: { value: 24, unit: "episode" },
                viewer: { status: "planned", rating: null, isFavorite: false },
              },
            ],
            nextCursor: null,
          },
        },
        noMatches: {
          summary: "В библиотеке нет записей по фильтру",
          value: { items: [], nextCursor: null },
        },
      },
    },
    errors: [
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 403, description: SWAGGER_DICTIONARY.user.library.forbidden },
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
  readLibrary(
    @Param("id", MongoObjectIdHandler) id: Types.ObjectId,
    @Body() body: UserLibraryBodyDto,
    @Cookies("__Host-accessToken") accessToken: unknown,
  ) {
    return this.userLibraryService.readPage({ id, body, accessToken })
  }
}

export { UserReadController }
