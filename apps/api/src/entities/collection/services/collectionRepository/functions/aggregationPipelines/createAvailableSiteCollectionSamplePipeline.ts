import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

import { ECollectionType } from "../../../../schemas/ECollectionType"
import { createAvailableCollectionMembershipLookup } from "./createAvailableCollectionMembershipLookup"

const createAvailableSiteCollectionSamplePipeline = (limit: number) => {
  return new AggregationBuilder()
    .match({
      author: null,
      deletedAt: null,
      type: ECollectionType.TAG,
    })
    .project({ _id: 1, blocks: 1 })
    .use(createAvailableCollectionMembershipLookup())
    .match({ "availableMembership.0": { $exists: true } })
    .project({ _id: 1 })
    .use({ $sample: { size: limit } })
    .build()
}

export { createAvailableSiteCollectionSamplePipeline }
