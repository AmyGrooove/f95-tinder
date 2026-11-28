import type { Types } from "mongoose"

import type { EItemType } from "@entities/item/schemas/EItemType"
import { LIBRARY_CONTINUE_STATUSES } from "@entities/userItem/static/LIBRARY_CONTINUE_STATUSES"
import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { createLibraryPageItemLookup } from "./createLibraryPageItemLookup"

const createLibraryContinueStatusPipeline = (
  userId: Types.ObjectId,
  types?: readonly EItemType[],
) => {
  const itemFilter = isUndefined(types) ? {} : { type: { $in: types } }

  return new AggregationBuilder()
    .match({ user: userId, status: { $in: LIBRARY_CONTINUE_STATUSES } })
    .project({ _id: 0, item: 1, status: 1 })
    .use(createLibraryPageItemLookup(itemFilter, { _id: 1 }))
    .match({ "visibleItem.0": { $exists: true } })
    .project({
      status: 1,
      priority: { $indexOfArray: [LIBRARY_CONTINUE_STATUSES, "$status"] },
    })
    .sort({ priority: 1 })
    .limit(1)
    .project({ status: 1 })
    .build()
}

export { createLibraryContinueStatusPipeline }
