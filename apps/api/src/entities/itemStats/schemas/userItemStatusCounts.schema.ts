import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose"

@Schema({
  _id: false,
  id: false,
  timestamps: false,
})
class UserItemStatusCounts {
  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  planned: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  inProgress: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  onHold: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  completed: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  dropped: number
}

type TCreateUserItemStatusCounts = Partial<UserItemStatusCounts>

const UserItemStatusCountsSchema =
  SchemaFactory.createForClass(UserItemStatusCounts)

export { UserItemStatusCounts, UserItemStatusCountsSchema }
export type { TCreateUserItemStatusCounts }
