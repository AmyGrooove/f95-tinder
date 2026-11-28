import { isNil } from "@shared/functions/checks/isNil"
import { Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import { Types } from "mongoose"
import type { ClientSession, Model } from "mongoose"

import { ESiteStatsKey } from "../../../schemas/ESiteStatsKey"
import { SiteCollectionRatingsStats } from "../../../schemas/siteCollectionRatingsStats.schema"
import { createSiteRatingsStatsUpdatePipeline } from "../../../functions/aggregationPipelines/createSiteRatingsStatsUpdatePipeline"

const FILTER = { key: ESiteStatsKey.COLLECTION_RATINGS } as const
const COLLECTION_RATINGS_ID = new Types.ObjectId("000000000000000000000001")

@Injectable()
class SiteCollectionRatingsStatsRepository {
  constructor(
    @InjectModel(SiteCollectionRatingsStats.name)
    private readonly model: Model<SiteCollectionRatingsStats>,
  ) {}

  async isInitialized() {
    const metric = await this.model.exists(FILTER).exec()

    return !isNil(metric)
  }

  async initialize(totals: { sum: number; count: number }) {
    const { sum, count } = totals

    await this.model.create({
      _id: COLLECTION_RATINGS_ID,
      ...FILTER,
      sum,
      count,
      average: count === 0 ? null : sum / count,
    })
  }

  async applyChanges(
    changes: { sum: number; count: number },
    session: ClientSession,
  ) {
    const { sum, count } = changes
    const metric = await this.model
      .findOneAndUpdate(
        FILTER,
        createSiteRatingsStatsUpdatePipeline({
          sum,
          count,
          isRevisionIncremented: true,
        }),
        { session, returnDocument: "after", updatePipeline: true },
      )
      .orFail()
      .exec()

    await metric.validate()
  }
}

export { SiteCollectionRatingsStatsRepository }
