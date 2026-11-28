import type { Types } from "mongoose"

import { ESiteStatsKey } from "@entities/siteStats/schemas/ESiteStatsKey"
import { SiteStats } from "@entities/siteStats/schemas/siteStats.schema"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

import { COLLECTION_TYPES } from "../../../../schemas/ECollectionType"
import { createCollectionRatingsLookup } from "./createCollectionRatingsLookup"

const createCollectionRatingSummariesPipeline = (ids: Types.ObjectId[]) => {
  return new AggregationBuilder()
    .match({
      _id: { $in: ids },
      deletedAt: null,
      type: { $in: COLLECTION_TYPES },
    })
    .project({ _id: 1 })
    .use(createCollectionRatingsLookup())
    .use({
      $lookup: {
        from: SiteStats.name,
        pipeline: AggregationBuilder.forLookup()
          .match({ key: ESiteStatsKey.COLLECTION_RATINGS })
          .project({ _id: 0, average: 1 })
          .build(),
        as: "site",
      },
    })
    .project({
      _id: 1,
      sum: { $ifNull: [{ $first: "$ratings.sum" }, 0] },
      ratingsCount: { $ifNull: [{ $first: "$ratings.count" }, 0] },
      favoritesCount: {
        $ifNull: [{ $first: "$ratings.favoritesCount" }, 0],
      },
      siteRatingAverage: {
        $ifNull: [{ $first: "$site.average" }, null],
      },
    })
    .build()
}

export { createCollectionRatingSummariesPipeline }
