import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

import { COLLECTION_TYPES } from "../../../../schemas/ECollectionType"
import { createCollectionRatingsLookup } from "./createCollectionRatingsLookup"

const createCollectionRatingTotalsPipeline = () => {
  return new AggregationBuilder()
    .match({ deletedAt: null, type: { $in: COLLECTION_TYPES } })
    .project({ _id: 1 })
    .use(createCollectionRatingsLookup(), {
      $group: {
        _id: null,
        sum: { $sum: { $first: "$ratings.sum" } },
        count: { $sum: { $first: "$ratings.count" } },
      },
    })
    .build()
}

export { createCollectionRatingTotalsPipeline }
