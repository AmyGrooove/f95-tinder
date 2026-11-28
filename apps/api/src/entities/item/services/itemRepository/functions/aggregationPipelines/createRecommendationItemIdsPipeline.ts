import { ITEM_RATING_SCORE_SETTINGS } from "@entities/itemStats/static/ITEM_RATING_SCORE_SETTINGS"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { createRecommendationScoreProjection } from "./createRecommendationScoreProjection"
import type {
  IReadNewItemIdsProps,
  IReadPopularItemIdsProps,
} from "../../types/IReadPopularItemIdsProps"
import type { IRecommendationItemIdsPipelineOptions } from "../../types/IRecommendationItemIdsPipelineOptions"

const createRecommendationItemIdsPipeline = (
  props: IReadPopularItemIdsProps,
  options: IRecommendationItemIdsPipelineOptions,
) => {
  const { type, limit, siteRatingAverage } = props
  const { eligibility, releaseWindow } = options
  const isNew = !isUndefined(releaseWindow)
  const { priorWeight, defaultSiteRatingAverage } = ITEM_RATING_SCORE_SETTINGS
  const baseline = siteRatingAverage ?? defaultSiteRatingAverage

  return new AggregationBuilder()
    .match({
      type,
      deletedAt: null,
      ...(isNew
        ? {
            releaseDate: {
              $gte: releaseWindow.from,
              $lte: releaseWindow.through,
            },
          }
        : {}),
    })
    .use(...eligibility)
    .project(createRecommendationScoreProjection(priorWeight, baseline))
    .sort(
      isNew
        ? { releaseDate: -1, ratingScore: -1, _id: 1 }
        : { ratingScore: -1, ratingsCount: -1, _id: 1 },
    )
    .limit(limit)
    .project({ _id: 1 })
    .build()
}

const createRecommendationFallbackItemIdsPipeline = (
  props: IReadNewItemIdsProps,
  eligibility: IRecommendationItemIdsPipelineOptions["eligibility"],
) => {
  const { type, limit, siteRatingAverage, releaseWindow } = props
  const { priorWeight, defaultSiteRatingAverage } = ITEM_RATING_SCORE_SETTINGS
  const baseline = siteRatingAverage ?? defaultSiteRatingAverage

  return new AggregationBuilder()
    .match({ type, deletedAt: null })
    .use(...eligibility)
    .project({
      ...createRecommendationScoreProjection(priorWeight, baseline),
      metrics: 1,
    })
    .use({
      $facet: {
        popular: [
          { $match: { metrics: { $exists: true } } },
          { $sort: { ratingScore: -1, ratingsCount: -1, _id: 1 } },
          { $limit: limit },
          { $project: { _id: 1 } },
        ],
        newReleases: [
          {
            $match: {
              releaseDate: {
                $gte: releaseWindow.from,
                $lte: releaseWindow.through,
              },
            },
          },
          { $sort: { releaseDate: -1, ratingScore: -1, _id: 1 } },
          { $limit: limit },
          { $project: { _id: 1 } },
        ],
      },
    })
    .build()
}

export {
  createRecommendationFallbackItemIdsPipeline,
  createRecommendationItemIdsPipeline,
}
