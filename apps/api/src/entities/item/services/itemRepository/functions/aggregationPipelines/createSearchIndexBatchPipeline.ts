import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { createSearchIndexMetricsLookup } from "./createSearchIndexMetricsLookup"
import { createSearchIndexProjection } from "./createSearchIndexProjection"
import { createSearchIndexTagsLookup } from "./createSearchIndexTagsLookup"
import type { IReadSearchIndexBatchProps } from "../../types/IReadSearchIndexBatchProps"

const createSearchIndexBatchPipeline = (props: IReadSearchIndexBatchProps) => {
  const { limit, afterId } = props

  return new AggregationBuilder()
    .match(!isUndefined(afterId) ? { _id: { $gt: afterId } } : {})
    .sort({ _id: 1 })
    .limit(limit)
    .use(createSearchIndexTagsLookup(), createSearchIndexMetricsLookup())
    .project(createSearchIndexProjection())
    .build()
}

export { createSearchIndexBatchPipeline }
