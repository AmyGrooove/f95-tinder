import { resolveResponseLanguage } from "@endpoints/shared/functions/resolveResponseLanguage"
import {
  Body,
  Controller,
  Header,
  HttpCode,
  QueryMethod,
  UseInterceptors,
  Headers,
} from "@nestjs/common"
import { ApiConsumes, ApiBody, ApiHeader } from "@nestjs/swagger"

import { SearchBodyInterceptor } from "@endpoints/search/services/searchBodyInterceptor"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"

import {
  TagSearchService,
  TagsBodyDto,
  TagsResponseDto,
} from "../../../services/tagSearchService"

@Controller("tags")
class TagController {
  constructor(private readonly tagSearchService: TagSearchService) {}

  @QueryMethod()
  @UseInterceptors(SearchBodyInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiConsumes("application/json")
  @ApiBody({
    type: TagsBodyDto,
    required: true,
    examples: {
      filteredPage: {
        summary: "Пример запроса",
        value: {
          search: "космос",
          groups: [
            { allOf: ["genre"], anyOf: ["genre", "subgenre"], noneOf: [null] },
          ],
          cursor: "cursorFromPreviousPage",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "TagController_search",
    tags: [SWAGGER_DICTIONARY.tags.tag],
    summary: SWAGGER_DICTIONARY.tag.query,
    description: SWAGGER_DICTIONARY.tag.description,
    response: {
      status: 200,
      type: TagsResponseDto,
      description: SWAGGER_DICTIONARY.tag.response,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        matches: {
          summary: "Пример ответа",
          value: {
            items: [
              {
                tagId: "655f2ab09e1c427b40f604a2",
                key: "spaceOpera",
                group: "genre",
                name: "Космическая опера",
              },
            ],
            nextCursor: null,
          },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
      { status: 503, description: SWAGGER_DICTIONARY.tag.unavailable },
    ],
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  search(
    @Body() body: TagsBodyDto,
    @Headers("accept-language") acceptLanguage?: string,
  ) {
    return this.tagSearchService.search(
      body,
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { TagController }
