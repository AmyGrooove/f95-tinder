import { Item } from "@entities/item/schemas/item.schema"
import { UserItem } from "@entities/userItem/schemas/userItem.schema"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { COLLECTION_PROGRESS_STATUSES } from "../../static/COLLECTION_PROGRESS_STATUSES"
import type { ICollectionContentSelectionProps } from "../../types/ICollectionContentSelectionProps"

const createAvailableCollectionItemsCountPipeline = (
  props: ICollectionContentSelectionProps,
  userId?: UserItem["user"],
) => {
  const { collectionId, groupIds } = props
  const builder = new AggregationBuilder()
    .match({ collectionId, groupId: { $in: groupIds } })
    .use({
      $lookup: {
        from: Item.name,
        localField: "item",
        foreignField: "_id",
        as: "availableItem",
        pipeline: AggregationBuilder.forLookup()
          .match({ deletedAt: null })
          .project({ _id: 1 })
          .build(),
      },
    })
    .match({ "availableItem.0": { $exists: true } })

  if (!isUndefined(userId)) {
    builder.use({
      $lookup: {
        from: UserItem.name,
        localField: "item",
        foreignField: "item",
        as: "progressItem",
        pipeline: AggregationBuilder.forLookup()
          .match({
            user: userId,
            status: { $in: COLLECTION_PROGRESS_STATUSES },
          })
          .limit(1)
          .project({ _id: 1 })
          .build(),
      },
    })
    builder.match({ "progressItem.0": { $exists: true } })
  }

  return builder.use({ $count: "count" }).build()
}

export { createAvailableCollectionItemsCountPipeline }
