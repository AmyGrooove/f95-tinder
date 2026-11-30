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
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiHeader } from "@nestjs/swagger"

import {
  RecommendationsBodyDto,
  RecommendationsHttpService,
  RecommendationsResponseDto,
} from "@endpoints/recommendations/services/recommendationsHttpService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import {
  ApiEndpoint,
  createSwaggerErrorExample,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"

import { RecommendationsBodyInterceptor } from "../services/recommendationsBodyInterceptor"

const { common, recommendations, tags } = SWAGGER_DICTIONARY

@ApiCookieAuth("accessCookie")
@Controller("item/recommendations")
class RecommendationsController {
  constructor(
    private readonly recommendationsHttpService: RecommendationsHttpService,
  ) {}

  @QueryMethod()
  @UseInterceptors(RecommendationsBodyInterceptor)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Accept-Query", "application/json")
  @ApiConsumes("application/json")
  @ApiBody({
    type: RecommendationsBodyDto,
    required: true,
    examples: {
      filteredPage: {
        summary: "Пример запроса",
        value: {
          cursor: "cursorFromPreviousPage",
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
          tags: {
            allOf: ["000000000000000000000007"],
            anyOf: ["000000000000000000000008", "000000000000000000000009"],
            noneOf: ["00000000000000000000000a"],
          },
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "RecommendationsController_readPage",
    tags: [tags.recommendations],
    summary: recommendations.query,
    description: recommendations.description,
    response: {
      status: 200,
      description: recommendations.response,
      type: RecommendationsResponseDto,
      headers: SWAGGER_RESPONSE_HEADERS.jsonQuery,
      examples: {
        lastPage: {
          summary: "Пример ответа",
          value: {
            items: [
              {
                itemId: "507f1f77bcf86cd799439011",
                type: "movie",
                title: "Орбита",
                posterUrl: null,
                ratingAverage: 8.4,
                viewer: { status: "completed", rating: 8 },
              },
            ],
            nextCursor: null,
          },
        },
      },
    },
    errors: [
      { status: 400, description: common.invalidRequest },
      { status: 401, description: common.unauthorized },
      { status: 403, description: common.csrfFailed },
      {
        status: 410,
        description: recommendations.cursorExpired,
        examples: {
          expiredCursor: createSwaggerErrorExample({
            status: 410,
            summary: "Истёк курсор списка рекомендаций",
            message: DICTIONARY.recommendation.cursorExpired,
          }),
        },
      },
      { status: 413, description: recommendations.bodyTooLarge },
      { status: 415, description: recommendations.invalidContentType },
      { status: 429, description: common.rateLimitExceeded },
      { status: 500, description: recommendations.internalError },
    ],
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  readPage(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body() body: RecommendationsBodyDto,
    @Headers("accept-language") acceptLanguage?: string,
  ) {
    return this.recommendationsHttpService.readPage(
      accessToken,
      body,
      resolveResponseLanguage(acceptLanguage),
    )
  }
}

export { RecommendationsController }
