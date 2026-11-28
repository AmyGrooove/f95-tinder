import { Injectable } from "@nestjs/common"
import type { OnModuleInit } from "@nestjs/common"
import { mongo } from "mongoose"

import { CollectionRepository } from "@entities/collection/services/collectionRepository"
import { SiteCollectionRatingsStatsRepository } from "@entities/siteStats/services/siteCollectionRatingsStatsRepository"

@Injectable()
class CollectionRatingsInitializationService implements OnModuleInit {
  constructor(
    private readonly collectionRepository: CollectionRepository,
    private readonly siteCollectionRatingsStatsRepository: SiteCollectionRatingsStatsRepository,
  ) {}

  async onModuleInit() {
    const repository = this.siteCollectionRatingsStatsRepository

    if (await repository.isInitialized()) {
      return
    }

    try {
      const totals = await this.collectionRepository.readRatingTotals()
      await repository.initialize(totals)
    } catch (error) {
      if (
        !(error instanceof mongo.MongoServerError) ||
        error.code !== 11000 ||
        !(await repository.isInitialized())
      ) {
        throw error
      }
    }
  }
}

export { CollectionRatingsInitializationService }
