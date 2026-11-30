import { ApiHeader } from "@nestjs/swagger"
import { resolveResponseLanguage } from "@endpoints/shared/functions/resolveResponseLanguage"
import { Controller, Get, Header, HttpCode, Headers } from "@nestjs/common"

import {
  ApiEndpoint,
  createSwaggerErrorExample,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"

import {
  FactResponseDto,
  FactService,
} from "@endpoints/fact/services/factService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

@Controller("facts")
class FactController {
  constructor(private readonly factService: FactService) {}

  @Get("random")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiEndpoint({
    operationId: "FactController_getRandom",
    tags: [SWAGGER_DICTIONARY.tags.facts],
    summary: SWAGGER_DICTIONARY.fact.getRandom,
    description: SWAGGER_DICTIONARY.fact.description,
    response: {
      status: 200,
      type: FactResponseDto,
      description: SWAGGER_DICTIONARY.fact.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      examples: {
        withAuthor: {
          summary: "Пример ответа",
          value: {
            factId: "507f1f77bcf86cd799439011",
            text: "Первый показ прошёл в Париже",
            author: {
              userId: "507f1f77bcf86cd799439012",
              username: "orbitfan",
              displayName: "Анна",
              avatarUrl: "https://cdn.example.com/avatars/anna.webp",
            },
          },
        },
      },
    },
    errors: [
      {
        status: 404,
        description: SWAGGER_DICTIONARY.fact.notFound,
        headers: SWAGGER_RESPONSE_HEADERS.noStore,
        examples: {
          emptySource: createSwaggerErrorExample({
            status: 404,
            summary: SWAGGER_DICTIONARY.fact.notFound,
            message: DICTIONARY.fact.notFound,
          }),
        },
      },
      {
        status: 429,
        description: SWAGGER_DICTIONARY.common.rateLimitExceeded,
      },
      { status: 500, description: SWAGGER_DICTIONARY.fact.internalError },
    ],
  })
  @ApiHeader({
    name: "Accept-Language",
    required: false,
    description: SWAGGER_DICTIONARY.common.responseLanguage,
  })
  getRandom(@Headers("accept-language") acceptLanguage?: string) {
    return this.factService.getRandom(resolveResponseLanguage(acceptLanguage))
  }
}

export { FactController }
