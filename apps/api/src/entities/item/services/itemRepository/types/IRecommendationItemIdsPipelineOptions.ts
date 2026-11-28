import type { PipelineStage } from "mongoose"

import type { IItemReleaseWindow } from "./IReadPopularItemIdsProps"

interface IRecommendationItemIdsPipelineOptions {
  eligibility: PipelineStage[]

  releaseWindow?: IItemReleaseWindow
}

export type { IRecommendationItemIdsPipelineOptions }
