import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose"

import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { MongoEntity } from "@infrastructure/database/types/MongoEntity"
import { isFiniteNumber } from "@shared/functions/checks/isFiniteNumber"
import { isNil } from "@shared/functions/checks/isNil"

import type { ESiteStatsKey } from "./ESiteStatsKey"

@Schema()
class SiteRatingTotals extends MongoEntity {
  @Prop({ type: Number, required: true, min: 0, validate: isFiniteNumber })
  sum: number

  @Prop({
    type: Number,
    required: true,
    validate: isNonNegativeSafeInteger,
  })
  count: number

  @Prop({
    type: Number,
    default: null,
    validate: (value: unknown) =>
      isNil(value) || (isFiniteNumber(value) && value >= 1 && value <= 10),
  })
  average: number | null
}

@Schema()
class SiteRatingsStats extends SiteRatingTotals {
  declare key: ESiteStatsKey.RATINGS
}

const SiteRatingsStatsSchema = SchemaFactory.createForClass(SiteRatingsStats)

export { SiteRatingsStats, SiteRatingsStatsSchema, SiteRatingTotals }
