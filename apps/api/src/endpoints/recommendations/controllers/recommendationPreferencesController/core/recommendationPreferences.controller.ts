import { Body, Controller, Cookies, Get, Header, Patch } from "@nestjs/common"
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiExtraModels,
  getSchemaPath,
} from "@nestjs/swagger"

import {
  RecommendationTagPreferenceDto,
  RecommendationPreferencesService,
} from "@endpoints/recommendations/services/recommendationPreferencesService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import { RECOMMENDATION_TAG_PREFERENCE_LIMIT } from "@entities/user/static/RECOMMENDATION_TAG_PREFERENCE_LIMIT"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"

import { RecommendationPreferencesBodyPipe } from "../pipes/recommendationPreferencesBody.pipe"

const { common, recommendations, tags } = SWAGGER_DICTIONARY
const response = {
  status: 200,
  description: recommendations.preferencesResponse,
  type: RecommendationTagPreferenceDto,
  isArray: true,
  headers: SWAGGER_RESPONSE_HEADERS.noStore,
}
const authErrors = [
  { status: 401, description: common.unauthorized },
  { status: 429, description: common.rateLimitExceeded },
]

@ApiCookieAuth("accessCookie")
@ApiExtraModels(RecommendationTagPreferenceDto)
@Controller("item/recommendations/preferences")
class RecommendationPreferencesController {
  constructor(private readonly service: RecommendationPreferencesService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiEndpoint({
    operationId: "RecommendationPreferencesController_read",
    tags: [tags.recommendations],
    summary: recommendations.readPreferences,
    description: recommendations.readPreferencesDescription,
    response,
    errors: authErrors,
  })
  read(@Cookies("__Host-accessToken") accessToken: unknown) {
    return this.service.read(accessToken)
  }

  @Patch()
  @Header("Cache-Control", "no-store")
  @ApiConsumes("application/json")
  @ApiBody({
    required: true,
    schema: {
      type: "array",
      minItems: 1,
      maxItems: RECOMMENDATION_TAG_PREFERENCE_LIMIT,
      items: { $ref: getSchemaPath(RecommendationTagPreferenceDto) },
    },
  })
  @ApiEndpoint({
    operationId: "RecommendationPreferencesController_update",
    tags: [tags.recommendations],
    summary: recommendations.updatePreferences,
    description: recommendations.updatePreferencesDescription,
    response,
    errors: [
      { status: 400, description: recommendations.invalidPreferences },
      { status: 403, description: common.csrfFailed },
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      ...authErrors,
    ],
  })
  update(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Body(new RecommendationPreferencesBodyPipe())
    preferences: RecommendationTagPreferenceDto[],
  ) {
    return this.service.update(accessToken, preferences)
  }
}

export { RecommendationPreferencesController }
