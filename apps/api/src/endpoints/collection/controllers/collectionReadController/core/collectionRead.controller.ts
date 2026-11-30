import { resolveResponseLanguage } from "@endpoints/shared/functions/resolveResponseLanguage"
import { REGEX } from "@shared/static/REGEX"
import {
  Body,
  Controller,
  Cookies,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  ParseEnumPipe,
  Query,
  QueryMethod,
  Res,
  UseInterceptors,
} from "@nestjs/common"
import {
  ApiConsumes,
  ApiBody,
  ApiCookieAuth,
  ApiExtraModels,
  ApiHeader,
  ApiQuery,
  ApiParam,
  ApiSecurity,
  getSchemaPath,
} from "@nestjs/swagger"
import type { FastifyReply } from "fastify"
import { Types } from "mongoose"

import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"

import {
  CollectionEditorResponseDto,
  CollectionResponseDto,
  CollectionService,
} from "@endpoints/collection/services/collectionService"
import {
  ItemCollectionsBodyDto,
  ItemCollectionsResponseDto,
  CollectionContentService,
} from "@endpoints/collection/services/collectionContentService"
import { CollectionQueryBodyInterceptor } from "@endpoints/collection/services/collectionQueryBodyInterceptor"

const COLLECTION_VIEW = { EDITOR: "editor" } as const
const COLLECTION_VERSION_HEADER = "Collection-Version"

const COLLECTION_ITEM_EXAMPLE = {
  type: "movie",
  title: "Орбита",
  itemId: "000000000000000000000002",
  posterUrl: "https://cdn.example.com/posters/orbit.webp",
  note: "Первый фильм цикла",
  ratingAverage: 8.1,
}
const COLLECTION_GUEST_ITEM_EXAMPLE = {
  ...COLLECTION_ITEM_EXAMPLE,
  viewer: null,
}
const COLLECTION_VIEWER_ITEM_EXAMPLE = {
  ...COLLECTION_ITEM_EXAMPLE,
  viewer: {
    status: "inProgress",
    rating: 8,
  },
}
const COLLECTION_TEXT_EXAMPLE = {
  type: "text",
  content: "Начните с первого фильма",
}
const COLLECTION_GROUP_EXAMPLE = {
  type: "group",
  title: "Фильмы",
  description: "Научная фантастика",
  blockId: "000000000000000000000011",
}
const COLLECTION_EXAMPLE = {
  author: {
    userId: "000000000000000000000001",
    username: "orbitfan",
    displayName: "Анна",
    avatarUrl: "https://cdn.example.com/avatars/anna.webp",
  },
  isSiteCollection: false,
  type: "custom",
  title: "Орбита",
  description: "Истории о космосе",
  posterUrl: "https://cdn.example.com/posters/orbit.webp",
  blocks: [
    { ...COLLECTION_TEXT_EXAMPLE, blockId: "000000000000000000000012" },
    COLLECTION_GROUP_EXAMPLE,
  ],
  createdAt: "2026-11-25T12:00:00Z",
  updatedAt: "2026-11-26T12:00:00Z",
  summary: {
    itemCount: 12,
    ratingAverage: 8.3,
    ratingsCount: 6,
    favoritesCount: 4,
  },
}
const COLLECTION_ITEMS_PAGE_EXAMPLE = {
  nextCursor: null,
  metadata: {
    label: "Орбита",
    description: "Истории о космосе",
  },
}

const COLLECTION_VIEWER_EXAMPLE = {
  isFavorite: true,
  isFollowed: true,
  rating: 8,
  isHidden: false,
  progress: 2,
}

const COLLECTION_EDITOR_EXAMPLE = {
  ...COLLECTION_EXAMPLE,
  viewer: COLLECTION_VIEWER_EXAMPLE,
  title: { ru: "Орбита", en: "Orbit" },
  description: { ru: "Истории о космосе", en: "Stories about space" },
  blocks: [
    {
      blockId: "000000000000000000000012",
      type: "text",
      content: {
        ru: "Начните с первого фильма",
        en: "Start with the first film",
      },
    },
    {
      ...COLLECTION_GROUP_EXAMPLE,
      title: { ru: "Фильмы", en: "Films" },
      description: { ru: "Научная фантастика", en: "Science fiction" },
    },
  ],
}

@Controller("collections")
class CollectionReadController {
  constructor(
    private readonly collectionService: CollectionService,
    private readonly collectionContentService: CollectionContentService,
  ) {}

  @ApiExtraModels(CollectionResponseDto, CollectionEditorResponseDto)
  @ApiQuery({
    name: "view",
    enum: COLLECTION_VIEW,
    required: false,
    description:
      "editor возвращает оба перевода автору подборки. По умолчанию возвращается локализованный текст",
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  @Get(":collectionId")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiSecurity({})
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "CollectionController_getById",
    tags: [SWAGGER_DICTIONARY.tags.collectionPage],
    summary: SWAGGER_DICTIONARY.collection.get,
    description: SWAGGER_DICTIONARY.collection.description,
    response: {
      status: 200,
      schema: {
        oneOf: [
          { $ref: getSchemaPath(CollectionResponseDto) },
          { $ref: getSchemaPath(CollectionEditorResponseDto) },
        ],
      },
      description: SWAGGER_DICTIONARY.collection.response,
      headers: {
        ...SWAGGER_RESPONSE_HEADERS.noStore,
        [COLLECTION_VERSION_HEADER]: {
          required: true,
          description: SWAGGER_DICTIONARY.collection.versionHeader,
          schema: {
            type: "integer",
            minimum: 0,
            maximum: Number.MAX_SAFE_INTEGER,
          },
        },
      },
      examples: {
        editor: {
          summary: "Пример ответа для автора в режиме editor",
          value: COLLECTION_EDITOR_EXAMPLE,
        },
        guest: {
          summary: "Пример ответа (гость)",
          value: COLLECTION_EXAMPLE,
        },
        authenticated: {
          summary: "Пример ответа (авторизованный пользователь)",
          value: {
            ...COLLECTION_EXAMPLE,
            viewer: COLLECTION_VIEWER_EXAMPLE,
          },
        },
      },
    },
    errors: [
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 404, description: SWAGGER_DICTIONARY.collection.notFound },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  async getById(
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Headers("accept-language") acceptLanguage?: string,
    @Query("view", new ParseEnumPipe(COLLECTION_VIEW, { optional: true }))
    view?: "editor",
    @Cookies("__Host-accessToken") accessToken?: unknown,
  ) {
    const { body, version } = await this.collectionService.getById(
      collectionId,
      accessToken,
      resolveResponseLanguage(acceptLanguage),
      view === COLLECTION_VIEW.EDITOR,
    )
    reply.header(COLLECTION_VERSION_HEADER, String(version))
    reply.header("Access-Control-Expose-Headers", COLLECTION_VERSION_HEADER)

    return body
  }

  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  @QueryMethod(":collectionId/items")
  @UseInterceptors(CollectionQueryBodyInterceptor)
  @Header("Accept-Query", "application/json")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiSecurity({})
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiBody({
    type: ItemCollectionsBodyDto,
    required: true,
    examples: {
      filteredPage: {
        summary: "Пример запроса",
        value: {
          mode: "grouped",
          types: ["movie"],
          sorting: { sort: "title", direction: "asc", language: "ru" },
          cursor: "cursorFromPreviousPage",
          isItemStatusFilteringEnabled: true,
          isMetadataIncluded: true,
        },
      },
    },
  })
  @ApiConsumes("application/json")
  @ApiEndpoint({
    operationId: "CollectionReadController_getItems",
    tags: [SWAGGER_DICTIONARY.tags.collectionItems],
    summary: SWAGGER_DICTIONARY.collection.getItems,
    description: SWAGGER_DICTIONARY.collection.itemsDescription,
    response: {
      status: 200,
      type: ItemCollectionsResponseDto,
      description: SWAGGER_DICTIONARY.collection.itemsResponse,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        guestGrouped: {
          summary: "Пример ответа (гость, блоки подборки)",
          value: {
            ...COLLECTION_ITEMS_PAGE_EXAMPLE,
            blocks: [
              COLLECTION_TEXT_EXAMPLE,
              {
                ...COLLECTION_GROUP_EXAMPLE,
                items: [COLLECTION_GUEST_ITEM_EXAMPLE],
              },
            ],
          },
        },
        authenticatedGrouped: {
          summary:
            "Пример ответа (авторизованный пользователь, блоки подборки)",
          value: {
            ...COLLECTION_ITEMS_PAGE_EXAMPLE,
            blocks: [
              COLLECTION_TEXT_EXAMPLE,
              {
                ...COLLECTION_GROUP_EXAMPLE,
                items: [COLLECTION_VIEWER_ITEM_EXAMPLE],
              },
            ],
          },
        },
        guestFlat: {
          summary: "Пример ответа (гость, плоский список)",
          value: {
            ...COLLECTION_ITEMS_PAGE_EXAMPLE,
            blocks: [],
            items: [COLLECTION_GUEST_ITEM_EXAMPLE],
          },
        },
        authenticatedFlat: {
          summary:
            "Пример ответа (авторизованный пользователь, плоский список)",
          value: {
            ...COLLECTION_ITEMS_PAGE_EXAMPLE,
            blocks: [],
            items: [COLLECTION_VIEWER_ITEM_EXAMPLE],
          },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 404, description: SWAGGER_DICTIONARY.collection.notFound },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  getItems(
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
    @Body() query: ItemCollectionsBodyDto,
    @Headers("accept-language") acceptLanguage?: string,
    @Cookies("__Host-accessToken") accessToken?: unknown,
  ) {
    return this.collectionContentService.getItems(
      {
        id: collectionId,
        query,
        accessToken,
      },
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { CollectionReadController }
