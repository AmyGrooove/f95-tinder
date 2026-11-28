import type { PipelineStage } from "mongoose"

import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import type { IReadEligibleRecommendationItemsProps } from "../../types/IRecommendationEligibilityProps"

const createEligibleRecommendationItemsPipeline = (
  props: Pick<IReadEligibleRecommendationItemsProps, "ids" | "types">,
  eligibility: PipelineStage[],
) => {
  const { ids, types } = props

  return new AggregationBuilder()
    .match({
      _id: { $in: ids },
      deletedAt: null,
      ...(isUndefined(types) ? {} : { type: { $in: types } }),
    })
    .use(...eligibility)
    .project({ _id: 1, type: 1 })
    .build()
}

export { createEligibleRecommendationItemsPipeline }
