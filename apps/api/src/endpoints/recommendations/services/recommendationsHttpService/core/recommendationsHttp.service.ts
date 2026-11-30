import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { GoneException, Injectable } from "@nestjs/common"
import { Types } from "mongoose"

import { RecommendationFeedService } from "@endpoints/recommendations/services/recommendationFeedService"
import { RecommendationCursorExpiredError } from "@endpoints/recommendations/services/recommendationsService"
import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import { EItemType } from "@entities/item/schemas/EItemType"
import { filterSingleValues } from "@entities/shared/functions/filterSingleValues"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import { isNil } from "@shared/functions/checks/isNil"

import type { RecommendationsBodyDto } from "../dto/recommendations.body"
import type { RecommendationsResponseDto } from "../dto/recommendations.response"

@Injectable()
class RecommendationsHttpService {
  constructor(
    private readonly feedService: RecommendationFeedService,
    private readonly storageService: StorageService,
  ) {}

  async readPage(
    accessToken: unknown,
    body: RecommendationsBodyDto,
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<RecommendationsResponseDto> {
    const { cursor, types, statuses, tags } = body
    const { allOf, anyOf, noneOf } = tags ?? {}

    try {
      const { items, nextCursor } = await this.feedService.readPage(
        accessToken,
        {
          cursor,
          limit: 20,
          filter: {
            types: filterSingleValues(Object.values(EItemType), types),
            library: statuses,
            tags: isNil(tags)
              ? tags
              : [
                  {
                    allOf: allOf?.map((id) => new Types.ObjectId(id)),
                    anyOf: anyOf?.map((id) => new Types.ObjectId(id)),
                    noneOf: noneOf?.map((id) => new Types.ObjectId(id)),
                  },
                ],
          },
        },
      )

      return {
        items: items.map((item) => {
          const {
            _id,
            type,
            title,
            media,
            ratingAverage,
            userRating,
            userStatus,
          } = item

          return {
            itemId: _id.toHexString(),
            type,
            title: mapLanguageText(title, responseLanguage) ?? "",
            posterUrl:
              mapMediaSources(media, this.storageService)[0]?.src ?? null,
            ratingAverage,
            viewer: { status: userStatus, rating: userRating },
          }
        }),
        nextCursor,
      }
    } catch (error) {
      if (error instanceof RecommendationCursorExpiredError) {
        throw new GoneException(error.message, { cause: error })
      }

      throw error
    }
  }
}

export { RecommendationsHttpService }
