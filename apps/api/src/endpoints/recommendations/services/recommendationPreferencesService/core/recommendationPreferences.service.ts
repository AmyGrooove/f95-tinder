import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common"
import { Types } from "mongoose"

import { RecommendationCandidatesService } from "@endpoints/recommendations/services/recommendationCandidatesService"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { TagRepository } from "@entities/tag/services/tagRepository"
import { TAG_GROUP_RULES } from "@entities/tag/static/TAG_GROUP_RULES"
import { UserRepository } from "@entities/user/services/userRepository"

import type { RecommendationTagPreferenceDto } from "../dto/recommendationPreferences.dto"
import type { IRecommendationTagPreference } from "../types/IRecommendationTagPreference"

const toResponse = (weights: Record<string, number>) =>
  Object.keys(weights)
    .sort()
    .map((tagId) => ({
      tagId,
      weight: weights[tagId],
    }))

@Injectable()
class RecommendationPreferencesService {
  constructor(
    private readonly candidatesService: RecommendationCandidatesService,
    private readonly userRepository: UserRepository,
    private readonly tagRepository: TagRepository,
  ) {}

  async read(accessToken: unknown) {
    const { userId } = await this.candidatesService.prepareViewer(accessToken)

    return toResponse(
      await this.userRepository.readRecommendationTagWeights(userId),
    )
  }

  async update(
    accessToken: unknown,
    preferences: readonly RecommendationTagPreferenceDto[],
  ) {
    const { userId } = await this.candidatesService.prepareViewer(accessToken)
    const weights = new Map(
      preferences.map(({ tagId, weight }) => [tagId.toLowerCase(), weight]),
    )
    if (weights.size !== preferences.length) {
      throw new BadRequestException(
        DICTIONARY.recommendation.duplicateTagPreference,
      )
    }

    const changedTags = [...weights].flatMap(([tagId, weight]) =>
      weight === 0 ? [] : [new Types.ObjectId(tagId)],
    )
    if (
      changedTags.length > 0 &&
      (await this.tagRepository.readTasteTags(changedTags)).length !==
        changedTags.length
    ) {
      throw new BadRequestException(
        DICTIONARY.recommendation.invalidPreferenceTag,
      )
    }

    const result = await this.userRepository.updateRecommendationTagWeights(
      userId,
      weights,
    )
    if (result === null) {
      if (!(await this.userRepository.read.checkIsExists({ _id: userId }))) {
        throw new UnauthorizedException(DICTIONARY.auth.unauthorized)
      }

      throw new BadRequestException(
        DICTIONARY.recommendation.tooManyTagPreferences,
      )
    }

    return toResponse(result)
  }

  async readProfile(
    userId: Types.ObjectId,
  ): Promise<IRecommendationTagPreference[]> {
    const weights =
      await this.userRepository.readRecommendationTagWeights(userId)
    const ids = Object.keys(weights).map((tagId) => new Types.ObjectId(tagId))
    if (ids.length === 0) {
      return []
    }

    const tags = await this.tagRepository.readTasteTagHierarchy(ids)

    return tags.flatMap(({ _id, group, ancestorIds }) =>
      group === null
        ? []
        : [
            {
              id: _id,
              weight: weights[_id.toHexString()],
              itemTypes: TAG_GROUP_RULES[group].itemTypes,
              ancestorIds: ancestorIds.map((id) => id.toHexString()),
            },
          ],
    )
  }
}

export { RecommendationPreferencesService }
