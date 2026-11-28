import type { Types } from "mongoose"

import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

const createLastOnlineAtPipeline = (userId: Types.ObjectId) => {
  return new AggregationBuilder()
    .match({ user: userId })
    .use({
      $group: {
        _id: null,
        lastOnlineAt: {
          $max: { $ifNull: ["$lastRefreshedAt", "$createdAt"] },
        },
      },
    })
    .build()
}

export { createLastOnlineAtPipeline }
