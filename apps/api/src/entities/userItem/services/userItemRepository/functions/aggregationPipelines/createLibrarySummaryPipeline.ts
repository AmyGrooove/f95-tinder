import type { Types } from "mongoose"

import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

import { createLibraryPageItemLookup } from "./createLibraryPageItemLookup"

const createLibrarySummaryPipeline = (userId: Types.ObjectId) => {
  return new AggregationBuilder()
    .match({ user: userId, status: { $in: USER_ITEM_LIBRARY_STATUSES } })
    .project({ _id: 0, item: 1, status: 1, rating: 1, isFavorite: 1 })
    .use(createLibraryPageItemLookup({}, { _id: 1 }))
    .match({ "visibleItem.0": { $exists: true } })
    .use({
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        ratingsCount: {
          $sum: {
            $cond: [{ $ne: [{ $ifNull: ["$rating", null] }, null] }, 1, 0],
          },
        },
        favoritesCount: {
          $sum: { $cond: [{ $eq: ["$isFavorite", true] }, 1, 0] },
        },
      },
    })
    .build()
}

export { createLibrarySummaryPipeline }
