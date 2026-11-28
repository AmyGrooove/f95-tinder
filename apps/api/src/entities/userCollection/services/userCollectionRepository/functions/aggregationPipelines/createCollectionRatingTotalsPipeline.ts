import type { Types } from "mongoose"

import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

const createCollectionRatingTotalsPipeline = (collectionId: Types.ObjectId) => {
  return new AggregationBuilder()
    .match({ collectionId, rating: { $type: "number" } })
    .use({
      $group: {
        _id: null,
        sum: { $sum: "$rating" },
        count: { $sum: 1 },
      },
    })
    .project({ _id: 0, sum: 1, count: 1 })
    .build()
}

export { createCollectionRatingTotalsPipeline }
