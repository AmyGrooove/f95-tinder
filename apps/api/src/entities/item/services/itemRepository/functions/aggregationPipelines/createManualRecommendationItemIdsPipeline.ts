import type { PipelineStage, Types } from "mongoose"

import { ITEM_RATING_SCORE_SETTINGS } from "@entities/itemStats/static/ITEM_RATING_SCORE_SETTINGS"
import { Item } from "../../../../schemas/item.schema"

import type { IReadManualRecommendationItemIdsProps } from "../../types/IReadPopularItemIdsProps"
import { createRecommendationScoreProjection } from "./createRecommendationScoreProjection"

const createManualRecommendationItemIdsPipeline = (
  props: IReadManualRecommendationItemIdsProps,
  eligibility: NonNullable<PipelineStage.Lookup["$lookup"]["pipeline"]>,
): PipelineStage[] => {
  const { type, tagIds, limit, siteRatingAverage } = props
  const { priorWeight, defaultSiteRatingAverage } = ITEM_RATING_SCORE_SETTINGS
  const facets: PipelineStage.Facet["$facet"] = {}
  const positiveTagStages = (
    tagId: Types.ObjectId,
  ): PipelineStage.FacetPipelineStage[] => [
    { $match: { tags: tagId } },
    {
      $sort: {
        "candidate.ratingScore": -1,
        "candidate.ratingsCount": -1,
        _id: 1,
      },
    },
    { $limit: limit },
    { $project: { _id: 1 } },
  ]

  for (const tagId of tagIds) {
    facets[tagId.toHexString()] = positiveTagStages(tagId)
  }

  return [
    { $match: { tag: { $in: tagIds }, relevanceScore: { $gt: 0 } } },
    { $group: { _id: "$item", tags: { $addToSet: "$tag" } } },
    {
      $lookup: {
        from: Item.name,
        localField: "_id",
        foreignField: "_id",
        pipeline: [
          { $match: { type, deletedAt: null } },
          ...eligibility,
          {
            $project: createRecommendationScoreProjection(
              priorWeight,
              siteRatingAverage ?? defaultSiteRatingAverage,
            ),
          },
        ],
        as: "candidate",
      },
    },
    { $unwind: "$candidate" },
    { $facet: facets },
  ]
}

export { createManualRecommendationItemIdsPipeline }
