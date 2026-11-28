import { isBoolean } from "@shared/functions/checks/isBoolean"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { isObject } from "@shared/functions/checks/isObject"
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose"
import { Schema as MongooseSchema, Types } from "mongoose"

import { checkIsNullableRating } from "@entities/shared/functions/checks/checkIsNullableRating"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"
import { MongoEntity } from "@infrastructure/database/types/MongoEntity"

import { EUserActivityType } from "./EUserActivityType"

type TUserActivityEvent =
  | {
      type:
        | EUserActivityType.LIBRARY_ITEM_ADDED
        | EUserActivityType.LIBRARY_STATUS_CHANGED
      payload: { item: Types.ObjectId; status: EUserItemStatus }
    }
  | {
      type: EUserActivityType.LIBRARY_RATING_CHANGED
      payload: { item: Types.ObjectId; rating: number | null }
    }
  | {
      type: EUserActivityType.LIBRARY_FAVORITE_CHANGED
      payload: { item: Types.ObjectId; isFavorite: boolean }
    }
  | {
      type: EUserActivityType.COLLECTION_FOLLOW
      payload: { collection: Types.ObjectId; isFollowed: boolean }
    }
  | {
      type: EUserActivityType.COLLECTION_RATING
      payload: { collection: Types.ObjectId; rating: number | null }
    }
  | {
      type: EUserActivityType.COLLECTION_FAVORITE
      payload: { collection: Types.ObjectId; isFavorite: boolean }
    }
  | {
      type:
        | EUserActivityType.COLLECTION_CREATED
        | EUserActivityType.COLLECTION_UPDATED
      payload: { collection: Types.ObjectId }
    }

@Schema({ collection: "UserActivity" })
class UserActivity extends MongoEntity {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, ref: "User" })
  user: Types.ObjectId

  @Prop({ type: String, required: true, enum: EUserActivityType })
  type: EUserActivityType

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  payload: TUserActivityEvent["payload"]
}

type TCreateUserActivity = Pick<
  UserActivity,
  "_id" | "user" | "createdAt" | "updatedAt"
> &
  TUserActivityEvent

const UserActivitySchema = SchemaFactory.createForClass(UserActivity)

UserActivitySchema.path("payload").validate(function (
  this: UserActivity,
  value: TUserActivityEvent["payload"],
) {
  if (!isObject(value)) {
    return false
  }

  const isItem = "item" in value && value.item instanceof Types.ObjectId
  const isCollection =
    "collection" in value && value.collection instanceof Types.ObjectId
  const fieldCount = Object.keys(value).length

  switch (this.type) {
    case EUserActivityType.LIBRARY_ITEM_ADDED:
      return (
        isItem &&
        fieldCount === 2 &&
        "status" in value &&
        USER_ITEM_LIBRARY_STATUSES.some((status) => status === value.status)
      )
    case EUserActivityType.LIBRARY_STATUS_CHANGED:
      return (
        isItem &&
        fieldCount === 2 &&
        "status" in value &&
        Object.values(EUserItemStatus).includes(value.status)
      )
    case EUserActivityType.LIBRARY_RATING_CHANGED:
    case EUserActivityType.COLLECTION_RATING:
      return (
        (this.type === EUserActivityType.LIBRARY_RATING_CHANGED
          ? isItem
          : isCollection) &&
        fieldCount === 2 &&
        "rating" in value &&
        !isUndefined(value.rating) &&
        checkIsNullableRating(value.rating)
      )
    case EUserActivityType.LIBRARY_FAVORITE_CHANGED:
    case EUserActivityType.COLLECTION_FAVORITE:
      return (
        (this.type === EUserActivityType.LIBRARY_FAVORITE_CHANGED
          ? isItem
          : isCollection) &&
        fieldCount === 2 &&
        "isFavorite" in value &&
        isBoolean(value.isFavorite)
      )
    case EUserActivityType.COLLECTION_FOLLOW:
      return (
        isCollection &&
        fieldCount === 2 &&
        "isFollowed" in value &&
        isBoolean(value.isFollowed)
      )
    case EUserActivityType.COLLECTION_CREATED:
    case EUserActivityType.COLLECTION_UPDATED:
      return isCollection && fieldCount === 1
    default:
      return false
  }
})

UserActivitySchema.index(
  { user: 1, createdAt: -1, _id: -1 },
  { name: "userActivityOrder" },
)

export { UserActivity, UserActivitySchema }
export type { TCreateUserActivity, TUserActivityEvent }
