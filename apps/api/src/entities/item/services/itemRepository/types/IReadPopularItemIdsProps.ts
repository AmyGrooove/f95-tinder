import type { Types } from "mongoose"

import type { EItemType } from "../../../schemas/EItemType"
import type { IRecommendationEligibilityProps } from "./IRecommendationEligibilityProps"

interface IReadPopularItemIdsProps extends IRecommendationEligibilityProps {
  type: EItemType
  limit: number
  siteRatingAverage: number | null
}

interface IItemReleaseWindow {
  from: Date
  through: Date
}

interface IReadNewItemIdsProps extends IReadPopularItemIdsProps {
  releaseWindow: IItemReleaseWindow
}

interface IReadManualRecommendationItemIdsProps extends IReadPopularItemIdsProps {
  tagIds: readonly Types.ObjectId[]
  isRatingRequired: boolean
}

export type {
  IItemReleaseWindow,
  IReadNewItemIdsProps,
  IReadPopularItemIdsProps,
  IReadManualRecommendationItemIdsProps,
}
