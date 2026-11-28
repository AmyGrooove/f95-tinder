import { Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import type {
  HydratedDocument,
  InsertManyOptions,
  Model,
  MongooseBulkWriteOptions,
  Types,
} from "mongoose"

import { ESort } from "@entities/shared/types/ESort"
import { normalizeEmptyStringToNull } from "@entities/shared/functions/setters/normalizeEmptyStringToNull"
import { UserItem } from "@entities/userItem/schemas/userItem.schema"
import { MongoAggregationRepository } from "@infrastructure/database/services/mongoAggregationRepository"
import { MongoBulkRepository } from "@infrastructure/database/services/mongoBulkRepository"
import { MongoPaginationRepository } from "@infrastructure/database/services/mongoPaginationRepository"
import { MongoReadRepository } from "@infrastructure/database/services/mongoReadRepository"
import { MongoWriteRepository } from "@infrastructure/database/services/mongoWriteRepository"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { ItemCollection } from "../../../schemas/itemCollection.schema"
import type { TCreateItemCollection } from "../../../schemas/itemCollection.schema"
import type { ICollectionContentSelectionProps } from "../types/ICollectionContentSelectionProps"
import type { ICreateItemCollectionsProps } from "../types/ICreateItemCollectionsProps"
import type { IItemCollectionCard } from "../types/IItemCollectionCard"
import type { IItemCollectionsSelectionProps } from "../types/IItemCollectionsSelectionProps"
import type { IReadCollectionContentSliceProps } from "../types/IReadCollectionContentSliceProps"
import type { IRemoveItemCollectionsProps } from "../types/IRemoveItemCollectionsProps"
import { createPublicCollectionIdsPipeline } from "../functions/aggregationPipelines/createPublicCollectionIdsPipeline"
import { createAvailableCollectionItemsCountPipeline } from "../functions/aggregationPipelines/createAvailableCollectionItemsCountPipeline"
import { createCollectionContentSlicePipeline } from "../functions/aggregationPipelines/createCollectionContentSlicePipeline"

@Injectable()
class ItemCollectionRepository {
  readonly read
  readonly write
  readonly pagination
  readonly bulk
  readonly aggregation

  constructor(
    @InjectModel(ItemCollection.name)
    model: Model<HydratedDocument<ItemCollection>>,
  ) {
    this.read = new MongoReadRepository<
      ItemCollection,
      HydratedDocument<ItemCollection>
    >(model)
    this.write = new MongoWriteRepository<
      ItemCollection,
      HydratedDocument<ItemCollection>,
      TCreateItemCollection
    >(model)
    this.pagination = new MongoPaginationRepository<
      ItemCollection,
      HydratedDocument<ItemCollection>
    >(model)
    this.bulk = new MongoBulkRepository<
      ItemCollection,
      HydratedDocument<ItemCollection>,
      TCreateItemCollection
    >(model)
    this.aggregation = new MongoAggregationRepository<
      HydratedDocument<ItemCollection>
    >(model)
  }

  findByCollectionAndItems(
    props: IItemCollectionsSelectionProps,
    options?: Pick<MongooseBulkWriteOptions, "session">,
  ) {
    const { collectionId, itemIds } = props

    return this.read.findMany(
      { collectionId, item: { $in: itemIds } },
      { _id: 1, item: 1 },
      options,
    )
  }

  async readPublicCollectionIdsByItem(item: Types.ObjectId) {
    const memberships = await this.aggregation.aggregate<
      Pick<ItemCollection, "collectionId">
    >(createPublicCollectionIdsPipeline(item))

    return memberships.map((membership) => {
      const { collectionId } = membership

      return collectionId.toHexString()
    })
  }

  readAvailableCount(props: ICollectionContentSelectionProps) {
    return this.countAvailableItems(props)
  }

  readProgressCount(
    props: ICollectionContentSelectionProps,
    userId: UserItem["user"],
  ) {
    return this.countAvailableItems(props, userId)
  }

  readContentSlice(props: IReadCollectionContentSliceProps) {
    const { sort } = props

    return this.aggregation.aggregate<IItemCollectionCard>(
      createCollectionContentSlicePipeline(props),
      sort?.field === ESort.TITLE
        ? { collation: { locale: sort.language, strength: 2 } }
        : undefined,
    )
  }

  createForCollection(
    props: ICreateItemCollectionsProps,
    options?: Pick<InsertManyOptions, "session">,
  ) {
    const { items, collectionId } = props

    return this.bulk.createMany(
      items.map((item) => ({
        ...item,
        collectionId,
      })),
      options ?? {},
    )
  }

  upsertForCollection(
    props: ICreateItemCollectionsProps,
    options?: Pick<MongooseBulkWriteOptions, "session">,
  ) {
    const { items, collectionId } = props

    return this.bulk.bulkWrite(
      items.map((item) => ({
        updateOne: {
          filter: { collectionId, item: item.item },
          update: {
            $set: {
              groupId: item.groupId,
              position: item.position,
              ...(!isUndefined(item.relevanceScore)
                ? { relevanceScore: item.relevanceScore }
                : {}),
              ...(!isUndefined(item.note)
                ? {
                    note: normalizeEmptyStringToNull(item.note?.trim() ?? null),
                  }
                : {}),
            },
            $setOnInsert: {
              collectionId,
              item: item.item,
            },
          },
          upsert: true,
        },
      })),
      options,
    )
  }

  removeForCollection(
    props: IRemoveItemCollectionsProps,
    options?: Pick<MongooseBulkWriteOptions, "session">,
  ) {
    const { collectionId, itemIds, groupIds } = props

    return this.bulk.deleteMany(
      {
        collectionId,
        $or: [{ item: { $in: itemIds } }, { groupId: { $in: groupIds } }],
      },
      options,
    )
  }

  private async countAvailableItems(
    props: ICollectionContentSelectionProps,
    userId?: UserItem["user"],
  ) {
    const [result] = await this.aggregation.aggregate<{ count: number }>(
      createAvailableCollectionItemsCountPipeline(props, userId),
    )

    return result?.count ?? 0
  }
}

export { ItemCollectionRepository }
