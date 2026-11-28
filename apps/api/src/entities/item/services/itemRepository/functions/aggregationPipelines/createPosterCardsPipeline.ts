import type { Types } from "mongoose"

import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { createPosterCardProjection } from "./createPosterCardProjection"
import type { IPosterCardsPipelineOptions } from "../../types/IPosterCardsPipelineOptions"

const createPosterCardsPipeline = (
  ids: readonly Types.ObjectId[],
  options: IPosterCardsPipelineOptions,
) => {
  const { types, eligibility = [], details = {} } = options
  const builder = new AggregationBuilder().match({
    _id: { $in: ids },
    deletedAt: null,
  })

  if (!isUndefined(types)) {
    builder.match({ type: { $in: types } })
  }

  return builder
    .use(...eligibility)
    .project(createPosterCardProjection(details))
    .build()
}

export { createPosterCardsPipeline }
