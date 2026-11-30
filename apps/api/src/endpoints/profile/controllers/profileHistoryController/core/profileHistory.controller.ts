import { resolveResponseLanguage } from "@endpoints/shared/functions/resolveResponseLanguage"
import {
  Body,
  Controller,
  Header,
  HttpCode,
  Param,
  QueryMethod,
  UseInterceptors,
  Headers,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiParam, ApiHeader } from "@nestjs/swagger"
import { Types } from "mongoose"

import {
  EProfileHistoryEvent,
  ProfileHistoryBodyDto,
  ProfileHistoryResponseDto,
  ProfileHistoryService,
} from "@endpoints/profile/services/profileHistoryService"
import { LibraryQueryRequestInterceptor } from "@endpoints/shared/interceptors/libraryQueryRequestInterceptor"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import {
  ApiEndpoint,
  createSwaggerErrorExample,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { REGEX } from "@shared/static/REGEX"

const {
  common,
  tags,
  profile: { history },
  user,
} = SWAGGER_DICTIONARY

const ITEM_EVENT_EXAMPLE = {
  item: {
    itemId: "000000000000000000000002",
    title: "Орбита",
    posterUrl: "https://cdn.example.com/posters/orbit.webp",
  },
  createdAt: "2026-11-26T12:00:00Z",
}

const COLLECTION_EVENT_EXAMPLE = {
  collection: {
    collectionId: "000000000000000000000010",
    title: "Космос в кино",
    data: {},
    posterUrl: null,
  },
  createdAt: "2026-11-26T11:00:00Z",
}

@Controller("users/:userId")
class ProfileHistoryController {
  constructor(private readonly profileHistoryService: ProfileHistoryService) {}

  @QueryMethod("activity")
  @UseInterceptors(LibraryQueryRequestInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiConsumes("application/json")
  @ApiParam({
    name: "userId",
    type: String,
    required: true,
    description: history.userId,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiBody({
    type: ProfileHistoryBodyDto,
    required: true,
    examples: {
      nextPage: {
        summary: "Пример запроса",
        value: { cursor: "cursorFromPreviousPage" },
      },
    },
  })
  @ApiEndpoint({
    operationId: "ProfileHistoryController_readPage",
    tags: [tags.profileHistory],
    summary: history.summary,
    description: history.description,
    response: {
      status: 200,
      type: ProfileHistoryResponseDto,
      description: history.response,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        history: {
          summary: "Пример ответа",
          value: {
            items: [
              {
                ...ITEM_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.ITEM_FAVORITE,
                item: {
                  ...ITEM_EVENT_EXAMPLE.item,
                  data: { isFavorite: true },
                },
              },
              {
                ...ITEM_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.ITEM_RATING,
                item: { ...ITEM_EVENT_EXAMPLE.item, data: { rating: 8 } },
              },
              {
                ...ITEM_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.ITEM_STATUS,
                item: {
                  ...ITEM_EVENT_EXAMPLE.item,
                  data: { status: EUserItemStatus.COMPLETED },
                },
              },
              {
                ...COLLECTION_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.COLLECTION_FOLLOW,
                collection: {
                  ...COLLECTION_EVENT_EXAMPLE.collection,
                  data: { isFollowed: true },
                },
              },
              {
                ...COLLECTION_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.COLLECTION_RATING,
                collection: {
                  ...COLLECTION_EVENT_EXAMPLE.collection,
                  data: { rating: null },
                },
              },
              {
                ...COLLECTION_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.COLLECTION_FAVORITE,
                collection: {
                  ...COLLECTION_EVENT_EXAMPLE.collection,
                  data: { isFavorite: false },
                },
              },
              {
                ...COLLECTION_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.COLLECTION_UPDATED,
                createdAt: "2026-11-26T10:00:00Z",
              },
              {
                ...COLLECTION_EVENT_EXAMPLE,
                type: EProfileHistoryEvent.COLLECTION_CREATED,
                createdAt: "2026-11-26T09:00:00Z",
              },
            ],
            nextCursor: null,
          } satisfies ProfileHistoryResponseDto,
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: common.invalidRequest },
      { status: 403, description: common.csrfFailed },
      {
        status: 404,
        description: user.library.notFound,
        examples: {
          profileNotFound: createSwaggerErrorExample({
            status: 404,
            summary: "Профиль не найден",
            message: DICTIONARY.user.library.notFound,
          }),
        },
      },
      { status: 429, description: common.rateLimitExceeded },
    ],
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  readPage(
    @Param("userId", MongoObjectIdHandler) profileUserId: Types.ObjectId,
    @Body() body: ProfileHistoryBodyDto,
    @Headers("accept-language") acceptLanguage?: string,
  ) {
    return this.profileHistoryService.readPage(
      {
        profileUserId,
        body,
      },
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { ProfileHistoryController }
