import { Injectable } from "@nestjs/common"
import type { OnModuleInit } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import { mongo, Types } from "mongoose"
import type { HydratedDocument, Model, QueryOptions } from "mongoose"

import type { LanguageText } from "@entities/shared/schemas/languageText.schema"
import { calculateItemRatingScore } from "@entities/itemStats/functions/calculateItemRatingScore"
import { MongoAggregationRepository } from "@infrastructure/database/services/mongoAggregationRepository"
import { MongoBulkRepository } from "@infrastructure/database/services/mongoBulkRepository"
import { MongoPaginationRepository } from "@infrastructure/database/services/mongoPaginationRepository"
import { MongoReadRepository } from "@infrastructure/database/services/mongoReadRepository"
import { MongoWriteRepository } from "@infrastructure/database/services/mongoWriteRepository"
import { isNil } from "@shared/functions/checks/isNil"

import { Collection } from "../../../schemas/collection.schema"
import type { TCreateCollection } from "../../../schemas/collection.schema"
import { ECollectionBlockType } from "../../../schemas/ECollectionBlockType"
import {
  COLLECTION_TYPES,
  ECollectionType,
} from "../../../schemas/ECollectionType"
import { createAvailableCollectionItemCountsPipeline } from "../functions/aggregationPipelines/createAvailableCollectionItemCountsPipeline"
import { createAvailableSiteCollectionSamplePipeline } from "../functions/aggregationPipelines/createAvailableSiteCollectionSamplePipeline"
import type { IUpdateCollectionProps } from "../types/IUpdateCollectionProps"
import { createCollectionRatingSummariesPipeline } from "../functions/aggregationPipelines/createCollectionRatingSummariesPipeline"
import { createCollectionRatingTotalsPipeline } from "../functions/aggregationPipelines/createCollectionRatingTotalsPipeline"

@Injectable()
class CollectionRepository implements OnModuleInit {
  readonly read
  readonly write
  readonly pagination
  readonly bulk
  readonly aggregation

  constructor(
    @InjectModel(Collection.name)
    private readonly model: Model<HydratedDocument<Collection>>,
  ) {
    this.read = new MongoReadRepository<
      Collection,
      HydratedDocument<Collection>
    >(model)
    this.write = new MongoWriteRepository<
      Collection,
      HydratedDocument<Collection>,
      TCreateCollection
    >(model)
    this.pagination = new MongoPaginationRepository<
      Collection,
      HydratedDocument<Collection>
    >(model)
    this.bulk = new MongoBulkRepository<
      Collection,
      HydratedDocument<Collection>,
      TCreateCollection
    >(model)
    this.aggregation = new MongoAggregationRepository<
      HydratedDocument<Collection>
    >(model)
  }

  async onModuleInit() {
    await this.model.init()
  }

  findNotDeletedById(
    id: Types.ObjectId,
    options?: Pick<QueryOptions<Collection>, "session">,
  ) {
    return this.read.findOne(
      { _id: id, deletedAt: null, type: { $in: COLLECTION_TYPES } },
      {
        _id: 1,
        version: 1,
        title: 1,
        description: 1,
        media: 1,
        author: 1,
        type: 1,
        blocks: 1,
        createdAt: 1,
        updatedAt: 1,
      },
      options,
    )
  }

  findNotDeletedAuthorById(
    id: Types.ObjectId,
    options?: Pick<QueryOptions<Collection>, "session">,
  ) {
    return this.read.findOne(
      { _id: id, deletedAt: null, type: { $in: COLLECTION_TYPES } },
      { _id: 1, author: 1 },
      options,
    )
  }

  readPosterCardsByIds(ids: Types.ObjectId[]) {
    return this.read.findMany(
      { _id: { $in: ids }, deletedAt: null, type: { $in: COLLECTION_TYPES } },
      { _id: 1, title: 1, media: 1 },
      { lean: true },
    )
  }

  checkIsNotDeleted(id: Types.ObjectId) {
    return this.read.checkIsExists({
      _id: id,
      deletedAt: null,
      type: { $in: COLLECTION_TYPES },
    })
  }

  sampleAvailableSiteCollectionIds(limit: number) {
    return this.aggregation.aggregate<Pick<Collection, "_id">>(
      createAvailableSiteCollectionSamplePipeline(limit),
    )
  }

  readAvailableItemCountsByIds(ids: Types.ObjectId[]) {
    return this.aggregation.aggregate<{
      _id: Types.ObjectId
      itemCount: number
    }>(createAvailableCollectionItemCountsPipeline(ids))
  }

  async readRatingSummariesByIds(ids: Types.ObjectId[]) {
    const rows =
      ids.length === 0
        ? []
        : await this.aggregation.aggregate<{
            _id: Types.ObjectId
            sum: number
            ratingsCount: number
            favoritesCount: number
            siteRatingAverage: number | null
          }>(createCollectionRatingSummariesPipeline(ids))

    return new Map(
      rows.map(
        ({ _id, sum, ratingsCount, favoritesCount, siteRatingAverage }) => [
          String(_id),
          {
            ratingAverage: calculateItemRatingScore({
              ratingAverage: ratingsCount === 0 ? null : sum / ratingsCount,
              ratingsCount,
              siteRatingAverage,
            }),
            ratingsCount,
            favoritesCount,
          },
        ],
      ),
    )
  }

  async readRatingTotals() {
    const [totals] = await this.aggregation.aggregate<{
      sum: number
      count: number
    }>(createCollectionRatingTotalsPipeline())

    return { sum: totals?.sum ?? 0, count: totals?.count ?? 0 }
  }

  async ensureForTag(tag: Types.ObjectId, title: LanguageText) {
    const filter = { tag, type: ECollectionType.TAG, author: null }
    const now = new Date()

    try {
      return await this.write.updateByFilter(
        filter,
        {
          $setOnInsert: {
            ...filter,
            title,
            createdAt: now,
            updatedAt: now,
            blocks: [
              { id: new Types.ObjectId(), type: ECollectionBlockType.GROUP },
            ],
          },
        },
        { upsert: true, timestamps: false },
      )
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.tag === 1
      ) {
        const existing = await this.read.findOne(filter)

        if (!isNil(existing)) {
          return existing
        }
      }

      throw error
    }
  }

  updateVersioned(
    props: IUpdateCollectionProps,
    options?: Pick<QueryOptions<Collection>, "session">,
  ) {
    const { id, authorId, version, changes } = props

    return this.write.updateByFilter(
      {
        _id: id,
        author: authorId,
        deletedAt: null,
        type: { $in: COLLECTION_TYPES },
        ...(version === 0
          ? { $or: [{ version: 0 }, { version: { $exists: false } }] }
          : { version }),
      },
      { $set: { ...changes, version: version + 1 } },
      options,
    )
  }

  softDeleteByAuthor(
    id: Types.ObjectId,
    authorId: Types.ObjectId,
    options: Pick<QueryOptions<Collection>, "session">,
  ) {
    return this.write.updateByFilter(
      {
        _id: id,
        author: authorId,
        deletedAt: null,
        type: { $in: COLLECTION_TYPES },
      },
      { $set: { deletedAt: new Date() } },
      { projection: { _id: 1 }, ...options },
    )
  }
}

export { CollectionRepository }
