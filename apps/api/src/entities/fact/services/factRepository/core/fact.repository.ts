import { Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import type { HydratedDocument, Model } from "mongoose"

import { MongoAggregationRepository } from "@infrastructure/database/services/mongoAggregationRepository"
import { MongoBulkRepository } from "@infrastructure/database/services/mongoBulkRepository"
import { MongoPaginationRepository } from "@infrastructure/database/services/mongoPaginationRepository"
import { MongoReadRepository } from "@infrastructure/database/services/mongoReadRepository"
import { MongoWriteRepository } from "@infrastructure/database/services/mongoWriteRepository"

import { Fact } from "../../../schemas/fact.schema"
import type { TCreateFact } from "../../../schemas/fact.schema"
import { createFactSamplePipeline } from "../functions/aggregationPipelines/createFactSamplePipeline"

@Injectable()
class FactRepository {
  readonly read
  readonly write
  readonly pagination
  readonly bulk
  readonly aggregation

  constructor(@InjectModel(Fact.name) model: Model<HydratedDocument<Fact>>) {
    this.read = new MongoReadRepository<Fact, HydratedDocument<Fact>>(model)
    this.write = new MongoWriteRepository<
      Fact,
      HydratedDocument<Fact>,
      TCreateFact
    >(model)
    this.pagination = new MongoPaginationRepository<
      Fact,
      HydratedDocument<Fact>
    >(model)
    this.bulk = new MongoBulkRepository<
      Fact,
      HydratedDocument<Fact>,
      TCreateFact
    >(model)
    this.aggregation = new MongoAggregationRepository<HydratedDocument<Fact>>(
      model,
    )
  }

  sampleIds(limit: number) {
    return this.aggregation.aggregate<Pick<Fact, "_id">>(
      createFactSamplePipeline(limit, { _id: 1 }),
    )
  }

  async sampleOne() {
    const [fact] = await this.aggregation.aggregate<
      Pick<Fact, "_id" | "text" | "author">
    >(createFactSamplePipeline(1, { _id: 1, text: 1, author: 1 }))

    return fact
  }
}

export { FactRepository }
