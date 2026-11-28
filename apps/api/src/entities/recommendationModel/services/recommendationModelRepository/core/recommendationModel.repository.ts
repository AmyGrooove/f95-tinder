import { Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import type { Model, Types } from "mongoose"

import { RecommendationModel } from "../../../schemas/RecommendationModel.schema"

@Injectable()
class RecommendationModelRepository {
  constructor(
    @InjectModel(RecommendationModel.name)
    private readonly model: Model<RecommendationModel>,
  ) {}

  readLatest() {
    return this.model
      .findOne()
      .sort({ createdAt: -1, _id: -1 })
      .setOptions({ promoteBuffers: true })
      .lean<Record<string, unknown> | null>()
      .exec()
  }

  async *readVersionIds() {
    const versions = this.model
      .find({}, { _id: 1 })
      .sort({ createdAt: -1, _id: -1 })
      .readConcern("majority")
      .batchSize(1)
      .lean()
      .cursor()

    for await (const { _id } of versions) {
      yield _id
    }
  }

  readVersion(id: Types.ObjectId) {
    return this.model
      .findById(id)
      .readConcern("majority")
      .setOptions({ promoteBuffers: true })
      .lean<Record<string, unknown> | null>()
      .exec()
  }
}

export { RecommendationModelRepository }
