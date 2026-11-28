import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose"

import type { ESiteStatsKey } from "./ESiteStatsKey"
import { SiteRatingTotals } from "./siteRatingsStats.schema"

@Schema()
class SiteCollectionRatingsStats extends SiteRatingTotals {
  declare key: ESiteStatsKey.COLLECTION_RATINGS

  @Prop({ type: Number, required: true, default: 0 })
  revision: number
}

const SiteCollectionRatingsStatsSchema = SchemaFactory.createForClass(
  SiteCollectionRatingsStats,
)

export { SiteCollectionRatingsStats, SiteCollectionRatingsStatsSchema }
