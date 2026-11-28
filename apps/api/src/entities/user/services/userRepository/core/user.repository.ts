import { createHash, randomBytes, randomInt } from "node:crypto"

import { Injectable } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import type {
  CreateOptions,
  HydratedDocument,
  Model,
  QueryOptions,
  Types,
} from "mongoose"

import { MongoAggregationRepository } from "@infrastructure/database/services/mongoAggregationRepository"
import { MongoBulkRepository } from "@infrastructure/database/services/mongoBulkRepository"
import { MongoPaginationRepository } from "@infrastructure/database/services/mongoPaginationRepository"
import { MongoReadRepository } from "@infrastructure/database/services/mongoReadRepository"
import { MongoWriteRepository } from "@infrastructure/database/services/mongoWriteRepository"

import { User } from "../../../schemas/user.schema"
import { RECOMMENDATION_TAG_PREFERENCE_LIMIT } from "../../../static/RECOMMENDATION_TAG_PREFERENCE_LIMIT"
import type { TCreateUser } from "../../../schemas/user.schema"
import { USERNAME_ADJECTIVES } from "../static/USERNAME_ADJECTIVES"
import { USERNAME_NOUNS } from "../static/USERNAME_NOUNS"
import type { IReissueAccessCodeProps } from "../types/IReissueAccessCodeProps"
import type { IReplacePasswordProps } from "../types/IReplacePasswordProps"

@Injectable()
class UserRepository {
  readonly read
  readonly write
  readonly pagination
  readonly bulk
  readonly aggregation

  constructor(
    @InjectModel(User.name)
    private readonly model: Model<HydratedDocument<User>>,
  ) {
    this.read = new MongoReadRepository<User, HydratedDocument<User>>(model)
    this.write = new MongoWriteRepository<
      User,
      HydratedDocument<User>,
      TCreateUser
    >(model)
    this.pagination = new MongoPaginationRepository<
      User,
      HydratedDocument<User>
    >(model)
    this.bulk = new MongoBulkRepository<
      User,
      HydratedDocument<User>,
      TCreateUser
    >(model)
    this.aggregation = new MongoAggregationRepository<HydratedDocument<User>>(
      model,
    )
  }

  async readRecommendationTagWeights(userId: Types.ObjectId) {
    const profile = await this.model
      .findById(userId, { recommendationTagWeights: 1 })
      .lean<{ recommendationTagWeights?: Record<string, number> }>()
      .exec()

    return profile?.recommendationTagWeights ?? {}
  }

  async updateRecommendationTagWeights(
    userId: Types.ObjectId,
    changes: ReadonlyMap<string, number>,
  ) {
    const set: Record<string, number> = {}
    const unset: Record<string, 1> = {}
    for (const [tagId, weight] of changes) {
      const path = `recommendationTagWeights.${tagId}`
      if (weight === 0) {
        unset[path] = 1
      } else {
        set[path] = weight
      }
    }

    const profile = await this.model
      .findOneAndUpdate(
        {
          _id: userId,
          $expr: {
            $lte: [
              {
                $size: {
                  $filter: {
                    input: {
                      $objectToArray: {
                        $ifNull: ["$recommendationTagWeights", {}],
                      },
                    },
                    cond: {
                      $not: [{ $in: ["$$this.k", [...changes.keys()]] }],
                    },
                  },
                },
              },
              RECOMMENDATION_TAG_PREFERENCE_LIMIT - Object.keys(set).length,
            ],
          },
        },
        { $set: set, $unset: unset },
        {
          returnDocument: "after",
          runValidators: true,
          projection: { recommendationTagWeights: 1 },
        },
      )
      .lean<{ recommendationTagWeights?: Record<string, number> }>()
      .exec()

    return profile === null ? null : (profile.recommendationTagWeights ?? {})
  }

  findByAccessCode(accessCode: string) {
    return this.read.findOne(
      {
        accessCodeHash: createHash("sha256").update(accessCode).digest("hex"),
        passwordHash: null,
      },
      { _id: 1, role: 1 },
    )
  }

  async createNew(options?: CreateOptions) {
    const accessCode = randomBytes(24).toString("base64url")
    const accessCodeHash = createHash("sha256").update(accessCode).digest("hex")

    const adjective = USERNAME_ADJECTIVES[randomInt(USERNAME_ADJECTIVES.length)]
    const noun = USERNAME_NOUNS[randomInt(USERNAME_NOUNS.length)]
    const digits = randomInt(1000).toString().padStart(3, "0")
    const displayName = `${adjective}${noun.charAt(0).toUpperCase()}${noun.slice(1)}${digits}`
    const username = displayName.toLowerCase()

    const user = await this.write.create(
      {
        username,
        displayName,
        accessCodeHash,
      },
      options,
    )

    return { user, accessCode }
  }

  async reissueAccessCode(
    props: IReissueAccessCodeProps,
    options?: Pick<QueryOptions<User>, "session">,
  ) {
    const { userId, accessCode: currentAccessCode } = props

    const accessCode = randomBytes(24).toString("base64url")
    const user = await this.write.updateByFilter(
      {
        _id: userId,
        accessCodeHash: createHash("sha256")
          .update(currentAccessCode)
          .digest("hex"),
        passwordHash: null,
      },
      {
        $set: {
          accessCodeHash: createHash("sha256").update(accessCode).digest("hex"),
        },
      },
      { ...options, projection: { _id: 1, role: 1 } },
    )

    return { user, accessCode }
  }

  replacePassword(
    props: IReplacePasswordProps,
    options?: Pick<QueryOptions<User>, "session">,
  ) {
    const { userId, email, currentPasswordHash, passwordHash } = props

    return this.write.updateByFilter(
      {
        _id: userId,
        email,
        passwordHash: currentPasswordHash,
      },
      { $set: { passwordHash } },
      { ...options, projection: { _id: 1 } },
    )
  }
}

export { UserRepository }
