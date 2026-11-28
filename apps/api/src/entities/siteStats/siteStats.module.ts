import { Module } from "@nestjs/common"
import { MongooseModule } from "@nestjs/mongoose"

import { ESiteStatsKey } from "./schemas/ESiteStatsKey"
import { SiteStats, SiteStatsSchema } from "./schemas/siteStats.schema"
import {
  SiteRatingsStats,
  SiteRatingsStatsSchema,
} from "./schemas/siteRatingsStats.schema"
import { SiteRatingsStatsRepository } from "@entities/siteStats/services/siteRatingsStatsRepository"
import {
  SiteCollectionRatingsStats,
  SiteCollectionRatingsStatsSchema,
} from "./schemas/siteCollectionRatingsStats.schema"
import { SiteCollectionRatingsStatsRepository } from "./services/siteCollectionRatingsStatsRepository"

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: SiteStats.name,
        schema: SiteStatsSchema,
        discriminators: [
          {
            name: SiteRatingsStats.name,
            schema: SiteRatingsStatsSchema,
            value: ESiteStatsKey.RATINGS,
          },
          {
            name: SiteCollectionRatingsStats.name,
            schema: SiteCollectionRatingsStatsSchema,
            value: ESiteStatsKey.COLLECTION_RATINGS,
          },
        ],
      },
    ]),
  ],
  providers: [SiteRatingsStatsRepository, SiteCollectionRatingsStatsRepository],
  exports: [SiteRatingsStatsRepository, SiteCollectionRatingsStatsRepository],
})
class SiteStatsModule {}

export { SiteStatsModule }
