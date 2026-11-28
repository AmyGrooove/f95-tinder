import { Inject, Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import type { HydratedDocument, Model, QueryOptions, Types } from "mongoose"

import { MongoAggregationRepository } from "@infrastructure/database/services/mongoAggregationRepository"
import { MongoBulkRepository } from "@infrastructure/database/services/mongoBulkRepository"
import { MongoPaginationRepository } from "@infrastructure/database/services/mongoPaginationRepository"
import { MongoReadRepository } from "@infrastructure/database/services/mongoReadRepository"
import { MongoWriteRepository } from "@infrastructure/database/services/mongoWriteRepository"
import { isNil } from "@shared/functions/checks/isNil"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { TagItemRepository } from "@entities/tagItem/services/tagItemRepository"

import { Item } from "../../../schemas/item.schema"
import type { TCreateItem } from "../../../schemas/item.schema"
import { createPosterCardsPipeline } from "../functions/aggregationPipelines/createPosterCardsPipeline"
import {
  createRecommendationFallbackItemIdsPipeline,
  createRecommendationItemIdsPipeline,
} from "../functions/aggregationPipelines/createRecommendationItemIdsPipeline"
import { createEligibleRecommendationItemsPipeline } from "../functions/aggregationPipelines/createEligibleRecommendationItemsPipeline"
import { createSearchIndexBatchPipeline } from "../functions/aggregationPipelines/createSearchIndexBatchPipeline"
import { createRecommendationEligibilityPipeline } from "../functions/aggregationPipelines/createRecommendationEligibilityPipeline"
import { createManualRecommendationItemIdsPipeline } from "../functions/aggregationPipelines/createManualRecommendationItemIdsPipeline"
import type { IPosterCardsPipelineOptions } from "../types/IPosterCardsPipelineOptions"
import type { IItemPosterCard } from "../types/IItemPosterCard"
import type { IItemSearchIndexEntry } from "../types/IItemSearchIndexEntry"
import type {
  IItemReleaseWindow,
  IReadManualRecommendationItemIdsProps,
  IReadNewItemIdsProps,
  IReadPopularItemIdsProps,
} from "../types/IReadPopularItemIdsProps"
import type { IReadSearchIndexBatchProps } from "../types/IReadSearchIndexBatchProps"
import type { IRecommendationCard } from "../types/IRecommendationCard"
import type { IReadEligibleRecommendationItemsProps } from "../types/IRecommendationEligibilityProps"

@Injectable()
class ItemRepository {
  @Inject(TagItemRepository)
  private readonly tagItemRepository: TagItemRepository

  readonly read
  readonly write
  readonly pagination
  readonly bulk
  readonly aggregation

  constructor(@InjectModel(Item.name) model: Model<HydratedDocument<Item>>) {
    this.read = new MongoReadRepository<Item, HydratedDocument<Item>>(model)
    this.write = new MongoWriteRepository<
      Item,
      HydratedDocument<Item>,
      TCreateItem
    >(model)
    this.pagination = new MongoPaginationRepository<
      Item,
      HydratedDocument<Item>
    >(model)
    this.bulk = new MongoBulkRepository<
      Item,
      HydratedDocument<Item>,
      TCreateItem
    >(model)
    this.aggregation = new MongoAggregationRepository<HydratedDocument<Item>>(
      model,
    )
  }

  findNotDeletedByIds(
    ids: Types.ObjectId[],
    options?: Pick<QueryOptions<Item>, "session">,
  ) {
    return this.read.findMany(
      { _id: { $in: ids }, deletedAt: null },
      { _id: 1 },
      options,
    )
  }

  readPosterCardsByIds(ids: readonly Types.ObjectId[]) {
    return this.readOrderedPosterCards(ids)
  }

  readSearchIndexBatch(props: IReadSearchIndexBatchProps) {
    return this.aggregation.aggregate<IItemSearchIndexEntry>(
      createSearchIndexBatchPipeline(props),
    )
  }

  readPopularItemIds(props: IReadPopularItemIdsProps) {
    return this.readRecommendationItemIds(props)
  }

  readNewItemIds(props: IReadNewItemIdsProps) {
    return this.readRecommendationItemIds(props, props.releaseWindow)
  }

  async readFallbackItemSources(props: IReadNewItemIdsProps) {
    const eligibility = createRecommendationEligibilityPipeline(props, {
      ratingMode: "optional",
      unratedReleaseWindow: props.releaseWindow,
    })
    if (isNil(eligibility)) {
      return { popular: [], newReleases: [] }
    }

    const [sources] = await this.aggregation.aggregate<{
      popular: Pick<Item, "_id">[]
      newReleases: Pick<Item, "_id">[]
    }>(createRecommendationFallbackItemIdsPipeline(props, eligibility))

    return {
      popular: sources.popular.map(({ _id }) => _id),
      newReleases: sources.newReleases.map(({ _id }) => _id),
    }
  }

  async readManualRecommendationItemIds(
    props: IReadManualRecommendationItemIdsProps,
  ) {
    const { tagIds, isRatingRequired } = props
    const eligibility = createRecommendationEligibilityPipeline(props, {
      ratingMode: isRatingRequired ? "required" : "optional",
    })
    if (tagIds.length === 0 || isNil(eligibility)) {
      return {}
    }

    const [sources] = await this.tagItemRepository.aggregation.aggregate<
      Record<string, Pick<Item, "_id">[]>
    >(createManualRecommendationItemIdsPipeline(props, eligibility), {
      allowDiskUse: true,
    })

    return sources ?? {}
  }

  async readEligibleRecommendationItems(
    props: IReadEligibleRecommendationItemsProps,
  ) {
    const { ids } = props
    const eligibility = createRecommendationEligibilityPipeline(props)

    if (ids.length === 0 || isNil(eligibility)) {
      return []
    }

    return this.aggregation.aggregate<Pick<Item, "_id" | "type">>(
      createEligibleRecommendationItemsPipeline(props, eligibility),
    )
  }

  async readRecommendationPosterCards(
    props: IReadEligibleRecommendationItemsProps,
  ) {
    const { ids, types } = props
    const eligibility = createRecommendationEligibilityPipeline(props)

    if (isNil(eligibility)) {
      return []
    }

    return this.readOrderedPosterCards(ids, { types, eligibility })
  }

  async readRecommendationCards(props: IReadEligibleRecommendationItemsProps) {
    const { ids, types } = props
    const eligibility = createRecommendationEligibilityPipeline(props, {
      ratingMode: "optional",
      isUserRatingIncluded: true,
    })

    if (isNil(eligibility)) {
      return []
    }

    return this.readOrderedPosterCards<IRecommendationCard>(ids, {
      types,
      eligibility,
      details: {
        ratingAverage: { $ifNull: ["$metrics.ratingAverage", null] },
        ratingsCount: { $ifNull: ["$metrics.ratingsCount", 0] },
        userRating: {
          $ifNull: [{ $arrayElemAt: ["$libraryEntry.rating", 0] }, null],
        },
        userStatus: {
          $ifNull: [{ $arrayElemAt: ["$libraryEntry.status", 0] }, null],
        },
      },
    })
  }

  private async readRecommendationItemIds(
    props: IReadPopularItemIdsProps,
    releaseWindow?: IItemReleaseWindow,
  ) {
    const eligibility = createRecommendationEligibilityPipeline(props, {
      ratingMode: isUndefined(releaseWindow) ? "required" : "optional",
    })

    if (isNil(eligibility)) {
      return []
    }

    const items = await this.aggregation.aggregate<Pick<Item, "_id">>(
      createRecommendationItemIdsPipeline(props, {
        eligibility,
        releaseWindow,
      }),
    )

    return items.map((item) => item._id)
  }

  private async readOrderedPosterCards<
    TCard extends IItemPosterCard = IItemPosterCard,
  >(ids: readonly Types.ObjectId[], options: IPosterCardsPipelineOptions = {}) {
    if (ids.length === 0) {
      return []
    }

    const cards = await this.aggregation.aggregate<TCard>(
      createPosterCardsPipeline(ids, options),
    )
    const cardsById = new Map(
      cards.map((card) => [card._id.toHexString(), card]),
    )

    return ids.flatMap((id) => {
      const card = cardsById.get(id.toHexString())

      return isUndefined(card) ? [] : [card]
    })
  }
}

export { ItemRepository }
