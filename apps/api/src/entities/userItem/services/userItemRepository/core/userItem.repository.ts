import { Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import type { HydratedDocument, Model, Types } from "mongoose"

import type { EItemType } from "@entities/item/schemas/EItemType"
import { ESort } from "@entities/shared/types/ESort"
import { createCurrentUserItemFilter } from "@entities/userItem/functions/createCurrentUserItemFilter"
import { MongoAggregationRepository } from "@infrastructure/database/services/mongoAggregationRepository"
import { MongoBulkRepository } from "@infrastructure/database/services/mongoBulkRepository"
import { MongoPaginationRepository } from "@infrastructure/database/services/mongoPaginationRepository"
import { MongoReadRepository } from "@infrastructure/database/services/mongoReadRepository"
import { MongoWriteRepository } from "@infrastructure/database/services/mongoWriteRepository"

import { EUserItemStatus } from "../../../schemas/EUserItemStatus"
import { UserItem } from "../../../schemas/userItem.schema"
import type { TCreateUserItem } from "../../../schemas/userItem.schema"
import { LIBRARY_CONTINUE_STATUSES } from "../../../static/LIBRARY_CONTINUE_STATUSES"
import type { TLibraryStatus } from "../../../types/TLibraryStatus"
import type {
  ILibraryEntry,
  IReadLibraryPageProps,
} from "../types/ILibraryPage"
import { createLibraryContinueStatusPipeline } from "../functions/aggregationPipelines/createLibraryContinueStatusPipeline"
import { createLibrarySummaryPipeline } from "../functions/aggregationPipelines/createLibrarySummaryPipeline"
import { createLibraryPagePipeline } from "../functions/aggregationPipelines/createLibraryPagePipeline"

@Injectable()
class UserItemRepository {
  readonly read
  readonly write
  readonly pagination
  readonly bulk
  readonly aggregation

  constructor(
    @InjectModel(UserItem.name) model: Model<HydratedDocument<UserItem>>,
  ) {
    this.read = new MongoReadRepository<UserItem, HydratedDocument<UserItem>>(
      model,
    )
    this.write = new MongoWriteRepository<
      UserItem,
      HydratedDocument<UserItem>,
      TCreateUserItem
    >(model)
    this.pagination = new MongoPaginationRepository<
      UserItem,
      HydratedDocument<UserItem>
    >(model)
    this.bulk = new MongoBulkRepository<
      UserItem,
      HydratedDocument<UserItem>,
      TCreateUserItem
    >(model)
    this.aggregation = new MongoAggregationRepository<
      HydratedDocument<UserItem>
    >(model)
  }

  async readLibraryContinueStatus(
    userId: Types.ObjectId,
    types?: readonly EItemType[],
  ) {
    if (types?.length === 0) {
      return null
    }

    const [record] = await this.aggregation.aggregate<{
      status: (typeof LIBRARY_CONTINUE_STATUSES)[number]
    }>(createLibraryContinueStatusPipeline(userId, types))

    return record?.status ?? null
  }

  async readLibrarySummary(userId: Types.ObjectId) {
    const groups = await this.aggregation.aggregate<{
      _id: TLibraryStatus
      count: number
      ratingsCount: number
      favoritesCount: number
    }>(createLibrarySummaryPipeline(userId))
    const summary = {
      statusCounts: {
        planned: 0,
        inProgress: 0,
        onHold: 0,
        completed: 0,
        dropped: 0,
      } satisfies Record<TLibraryStatus, number>,
      ratingsCount: 0,
      favoritesCount: 0,
    }

    for (const group of groups) {
      summary.statusCounts[group._id] = group.count
      summary.ratingsCount += group.ratingsCount
      summary.favoritesCount += group.favoritesCount
    }

    return summary
  }

  readLibraryPage(props: IReadLibraryPageProps) {
    const { sort, language } = props

    return this.aggregation.aggregate<ILibraryEntry>(
      createLibraryPagePipeline(props),
      sort === ESort.TITLE
        ? { collation: { locale: language, strength: 2 } }
        : undefined,
    )
  }

  readCurrentReactions(userId: Types.ObjectId, itemIds: Types.ObjectId[]) {
    return this.read.findMany(
      {
        user: userId,
        item: { $in: itemIds },
        ...createCurrentUserItemFilter(),
      },
      { _id: 0, item: 1, status: 1, rating: 1, isFavorite: 1 },
      { lean: true },
    )
  }

  async readPositiveRecommendationItemIds(userId: Types.ObjectId) {
    const records = await this.read.findMany(
      {
        user: userId,
        status: { $ne: EUserItemStatus.SKIPPED },
        $or: [
          { rating: { $gte: 8, $lte: 10 } },
          { isFavorite: true, rating: null },
          { isFavorite: true, rating: { $gte: 5, $lte: 10 } },
        ],
      },
      { _id: 0, item: 1 },
      { lean: true },
    )

    return records.map((userItem) => {
      const { item } = userItem

      return item
    })
  }

  async readPlannedItemIds(userId: Types.ObjectId) {
    const records = await this.read.findMany(
      { user: userId, status: EUserItemStatus.PLANNED },
      { _id: 0, item: 1 },
      { lean: true },
    )

    return records.map((userItem) => {
      const { item } = userItem

      return item
    })
  }
}

export { UserItemRepository }
