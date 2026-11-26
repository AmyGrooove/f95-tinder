import {
  Body,
  Controller,
  Cookies,
  Header,
  HttpCode,
  QueryMethod,
  UseInterceptors,
} from "@nestjs/common"
import { ApiConsumes, ApiBody, ApiOperation, ApiTags } from "@nestjs/swagger"

import { ECollectionType } from "@entities/collection/schemas/ECollectionType"
import { EItemType } from "@entities/item/schemas/EItemType"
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
import { ESearchGroup } from "@endpoints/search/services/siteSearchService/types/ESearchGroup"

@ApiTags(SWAGGER_DICTIONARY.tags.search)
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
      byTitle: {
        summary: "Поиск по названию",
        value: { search: "Orbit", limit: 10 },
      },
      byTags: {
        summary: "Поиск произведений по нескольким группам тегов",
        value: {
          items: {
            entities: { anyOf: [ESearchGroup.ITEMS] },
            tags: [
              {
                anyOf: ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012"],
              },
              { allOf: ["507f1f77bcf86cd799439013"] },
            ],
          },
        } satisfies SearchBodyDto,
      },
      collectionsOnly: {
        summary: "Поиск только пользовательских коллекций",
        value: {
          items: { entities: { anyOf: [ESearchGroup.COLLECTIONS] } },
          collections: { source: "user" },
        } satisfies SearchBodyDto,
      },
    },
  })
  @ApiEndpoint({
    operationId: "SearchController_search",
    summary: SWAGGER_DICTIONARY.search.query,
    description: SWAGGER_DICTIONARY.search.description,
    response: {
      status: 200,
      type: SearchResponseDto,
      description: SWAGGER_DICTIONARY.search.response,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        matches: {
          summary: "Найдены произведение и коллекция",
          value: {
            items: [
              {
                itemId: "655f2ab09e1c427b40f604a1",
                type: EItemType.MOVIE,
                title: { ru: "Космос", en: null },
                posterUrl: "https://media.example.com/items/cosmos.webp",
                rating: 8.5,
                viewer: null,
              },
            ],
            collections: [
              {
                collectionId: "655f2ab09e1c427b40f604a2",
                type: ECollectionType.CUSTOM,
                title: { ru: "Фильмы о космосе", en: null },
                posterUrl: null,
                author: {
                  userId: "655f2ab09e1c427b40f604a3",
                  displayName: "Алекс",
                  avatarUrl: null,
                },
                isSiteCollection: false,
                itemCount: 12,
                ratingAverage: null,
              },
            ],
            users: [],
            nextCursor: null,
          } satisfies SearchResponseDto,
        },
        noMatches: {
          summary: "Совпадений нет",
          value: { items: [], collections: [], users: [], nextCursor: null },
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
  search(
    @Body() body: SearchBodyDto,
    @Cookies("__Host-accessToken") accessToken: unknown,
  ) {
    return this.siteSearchService.search(body, accessToken)
  }
}

export { SearchController }
