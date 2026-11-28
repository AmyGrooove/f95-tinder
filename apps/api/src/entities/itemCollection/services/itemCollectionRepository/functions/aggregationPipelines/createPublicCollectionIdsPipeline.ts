import type { Types } from "mongoose"

import { Collection } from "@entities/collection/schemas/collection.schema"
import { ECollectionBlockType } from "@entities/collection/schemas/ECollectionBlockType"
import { COLLECTION_TYPES } from "@entities/collection/schemas/ECollectionType"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

const createPublicCollectionIdsPipeline = (item: Types.ObjectId) => {
  return new AggregationBuilder()
    .match({ item })
    .project({ _id: 0, collectionId: 1, groupId: 1 })
    .use({
      $lookup: {
        from: Collection.name,
        localField: "collectionId",
        foreignField: "_id",
        let: { groupId: "$groupId" },
        pipeline: AggregationBuilder.forLookup()
          .match({ deletedAt: null, type: { $in: COLLECTION_TYPES } })
          .use({ $unwind: "$blocks" })
          .match({
            "blocks.type": ECollectionBlockType.GROUP,
            $expr: { $eq: ["$blocks.id", "$$groupId"] },
          })
          .project({ _id: 1 })
          .build(),
        as: "publicCollection",
      },
    })
    .match({ "publicCollection.0": { $exists: true } })
    .project({ _id: 0, collectionId: 1 })
    .build()
}

export { createPublicCollectionIdsPipeline }
