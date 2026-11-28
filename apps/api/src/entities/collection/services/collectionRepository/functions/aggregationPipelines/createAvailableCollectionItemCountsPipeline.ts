import type { Types } from "mongoose"

import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

import { createAvailableCollectionMembershipLookup } from "./createAvailableCollectionMembershipLookup"

const createAvailableCollectionItemCountsPipeline = (ids: Types.ObjectId[]) => {
  return new AggregationBuilder()
    .match({ _id: { $in: ids }, deletedAt: null })
    .project({ _id: 1, blocks: 1 })
    .use(createAvailableCollectionMembershipLookup({ isCountRequested: true }))
    .project({
      _id: 1,
      itemCount: {
        $ifNull: [{ $first: "$availableMembership.itemCount" }, 0],
      },
    })
    .build()
}

export { createAvailableCollectionItemCountsPipeline }
