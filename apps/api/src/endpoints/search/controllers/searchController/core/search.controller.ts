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
import { ApiConsumes, ApiBody, ApiOperation, ApiHeader } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"

import {
  SearchBodyDto,
  SearchResponseDto,
  SiteSearchService,
} from "@endpoints/search/services/siteSearchService"
import { SearchBodyInterceptor } from "@endpoints/search/services/searchBodyInterceptor"

const SEARCH_ITEM_EXAMPLE = {
  itemId: "655f2ab09e1c427b40f604a1",
  type: "movie",
  title: "Космос",
  posterUrl: "https://media.example.com/items/cosmos.webp",
  ratingAverage: 8.5,
}
const SEARCH_PAGE_EXAMPLE = {
  collections: [
    {
      collectionId: "655f2ab09e1c427b40f604a2",
      type: "custom",
      title: "Фильмы о космосе",
      posterUrl: null,
      author: {
        userId: "655f2ab09e1c427b40f604a3",
        username: "alexorbit",
        displayName: "Алекс",
        avatarUrl: null,
      },
      isSiteCollection: false,
      summary: { itemCount: 12, ratingAverage: 8.2, ratingsCount: 6 },
    },
  ],
  users: [
    {
      userId: "000000000000000000000001",
      displayName: "Анна",
      avatarUrl: "https://cdn.example.com/avatars/anna.webp",
      username: "orbitfan",
    },
  ],
  nextCursor: null,
}

@Controller("search")
class SearchController {
  constructor(private readonly siteSearchService: SiteSearchService) {}

  @QueryMethod()
  @UseInterceptors(SearchBodyInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiConsumes("application/json")
  @ApiBody({
    type: SearchBodyDto,
    required: true,
    examples: {
      filteredPage: {
        summary: "Пример запроса (сортировка по названию)",
        value: {
          search: "Orbit",
          cursor: "cursorFromPreviousPage",
          entities: {
            allOf: ["items"],
            anyOf: ["collections"],
            noneOf: ["users"],
          },
          sorting: { sort: "title", direction: "asc", language: "en" },
          items: {
            types: {
              allOf: ["movie"],
              anyOf: ["movie", "game"],
              noneOf: ["series"],
            },
            rating: { min: 6, max: 10 },
            tags: {
              allOf: ["000000000000000000000007"],
              anyOf: ["000000000000000000000008", "000000000000000000000009"],
              noneOf: ["00000000000000000000000a"],
            },
          },
          collections: {
            source: "user",
            collectionTypes: {
              allOf: ["custom"],
              anyOf: ["tag", "custom"],
              noneOf: ["franchise"],
            },
          },
        },
      },
      byRating: {
        summary: "Пример запроса (сортировка по рейтингу)",
        value: {
          search: "Orbit",
          entities: { anyOf: ["items", "collections", "users"] },
          sorting: { sort: "rating", direction: "desc" },
          items: { types: { anyOf: ["movie", "game"] } },
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "SearchController_search",
    tags: [SWAGGER_DICTIONARY.tags.searchResults],
    summary: SWAGGER_DICTIONARY.search.query,
    description: SWAGGER_DICTIONARY.search.description,
    response: {
      status: 200,
      type: SearchResponseDto,
      description: SWAGGER_DICTIONARY.search.response,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        guest: {
          summary: "Пример ответа (гость)",
          value: {
            items: [{ ...SEARCH_ITEM_EXAMPLE, viewer: null }],
            ...SEARCH_PAGE_EXAMPLE,
          },
        },
        authenticated: {
          summary: "Пример ответа (авторизованный пользователь)",
          value: {
            items: [
              {
                ...SEARCH_ITEM_EXAMPLE,
                viewer: { status: "inProgress", rating: 8 },
              },
            ],
            ...SEARCH_PAGE_EXAMPLE,
          },
        },
        byRating: {
          summary: "Пример ответа (гость, сортировка по рейтингу)",
          value: {
            items: [{ ...SEARCH_ITEM_EXAMPLE, viewer: null }],
            ...SEARCH_PAGE_EXAMPLE,
            users: [],
          },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.search.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
      { status: 503, description: SWAGGER_DICTIONARY.search.unavailable },
    ],
  })
  @ApiOperation({ security: [{}, { accessCookie: [] }] })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  search(
    @Body() body: SearchBodyDto,
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Headers("accept-language") acceptLanguage?: string,
  ) {
    return this.siteSearchService.search(
      body,
      accessToken,
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { SearchController }
