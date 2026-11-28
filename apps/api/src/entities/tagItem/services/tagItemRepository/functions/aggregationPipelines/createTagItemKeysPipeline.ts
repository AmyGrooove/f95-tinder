import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

import { createMatchedTagKeysLookup } from "./createMatchedTagKeysLookup"
import type { ICheckTagItemKeysProps } from "../../types/ICheckTagItemKeysProps"

const createTagItemKeysPipeline = (props: ICheckTagItemKeysProps) => {
  const { itemId, group, keys } = props

  return new AggregationBuilder()
    .match({ item: itemId })
    .use(createMatchedTagKeysLookup(group, keys))
    .match({ "matchedTag.0": { $exists: true } })
    .limit(1)
    .project({ _id: 1 })
    .build()
}

export { createTagItemKeysPipeline }
