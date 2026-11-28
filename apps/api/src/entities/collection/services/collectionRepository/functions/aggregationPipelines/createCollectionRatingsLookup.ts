import type { PipelineStage } from "mongoose"

import { UserCollection } from "@entities/userCollection/schemas/userCollection.schema"

const createCollectionRatingsLookup = (): PipelineStage.Lookup => {
  return {
    $lookup: {
      from: UserCollection.name,
      localField: "_id",
      foreignField: "collectionId",
      pipeline: [
        {
          $group: {
            _id: null,
            sum: { $sum: "$rating" },
            count: { $sum: { $cond: [{ $isNumber: "$rating" }, 1, 0] } },
            favoritesCount: {
              $sum: { $cond: [{ $eq: ["$isFavorite", true] }, 1, 0] },
            },
          },
        },
      ],
      as: "ratings",
    },
  }
}

export { createCollectionRatingsLookup }
