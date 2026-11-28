import { BadRequestException, ParseArrayPipe } from "@nestjs/common"
import type { ArgumentMetadata } from "@nestjs/common"

import { RecommendationTagPreferenceDto } from "@endpoints/recommendations/services/recommendationPreferencesService"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { RECOMMENDATION_TAG_PREFERENCE_LIMIT } from "@entities/user/static/RECOMMENDATION_TAG_PREFERENCE_LIMIT"
import { isRecord } from "@shared/functions/checks/isRecord"

class RecommendationPreferencesBodyPipe extends ParseArrayPipe {
  constructor() {
    super({
      items: RecommendationTagPreferenceDto,
      whitelist: true,
      forbidNonWhitelisted: true,
    })
  }

  override async transform(value: unknown, metadata: ArgumentMetadata) {
    if (
      !Array.isArray(value) ||
      value.length === 0 ||
      value.length > RECOMMENDATION_TAG_PREFERENCE_LIMIT ||
      !value.every(isRecord)
    ) {
      throw new BadRequestException(
        DICTIONARY.recommendation.invalidPreferencesBody,
      )
    }

    return super.transform(value, metadata)
  }
}

export { RecommendationPreferencesBodyPipe }
