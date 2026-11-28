import type { PipelineStage } from "mongoose"

import type { EItemType } from "@entities/item/schemas/EItemType"

interface IPosterCardsPipelineOptions {
  types?: readonly EItemType[]
  eligibility?: PipelineStage[]
  details?: PipelineStage.Project["$project"]
}

export type { IPosterCardsPipelineOptions }
