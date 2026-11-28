import type { PipelineStage } from "mongoose"

import { AggregationBuilder } from "@infrastructure/database/services/aggregationBuilder"

const createFactSamplePipeline = (
  limit: number,
  fields: PipelineStage.Project["$project"],
) => {
  return new AggregationBuilder()
    .use({ $sample: { size: limit } })
    .project(fields)
    .build()
}

export { createFactSamplePipeline }
