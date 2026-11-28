import type { Types } from "mongoose"

import type { EItemType } from "@entities/item/schemas/EItemType"

interface IRecommendationTagPreference {
  id: Types.ObjectId
  weight: number
  itemTypes: readonly EItemType[]
  ancestorIds: readonly string[]
}

export type { IRecommendationTagPreference }
