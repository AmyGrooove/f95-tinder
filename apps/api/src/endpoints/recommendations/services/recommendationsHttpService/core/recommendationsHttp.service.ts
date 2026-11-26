import { GoneException, Injectable } from "@nestjs/common"
import { Types } from "mongoose"

import { RecommendationFeedService } from "@endpoints/recommendations/services/recommendationFeedService"
import { RecommendationCursorExpiredError } from "@endpoints/recommendations/services/recommendationsService"
import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import { StorageService } from "@infrastructure/storage/services/storageService"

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
  ): Promise<RecommendationsResponseDto> {
    const { cursor, limit = 20, filter } = body
    const { types, statuses, tags } = filter ?? {}

    try {
      const { items, count, nextCursor } = await this.feedService.readPage(
        accessToken,
        {
          cursor,
          limit,
          filter: {
            types,
            library: statuses,
            tags: tags?.map((group) => {
              const { allOf, anyOf, noneOf } = group

              return {
                allOf: allOf?.map((id) => new Types.ObjectId(id)),
                anyOf: anyOf?.map((id) => new Types.ObjectId(id)),
                noneOf: noneOf?.map((id) => new Types.ObjectId(id)),
              }
            }),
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
            title: { ru: title?.ru ?? null, en: title?.en ?? null },
            posterUrl:
              mapMediaSources(media, this.storageService)[0]?.src ?? null,
            ratingAverage,
            userRating,
            userStatus,
          }
        }),
        count,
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
