import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose"

@Schema({
  _id: false,
  id: false,
  timestamps: false,
})
class RatingDistribution {
  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  one: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  two: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  three: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  four: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  five: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  six: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  seven: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  eight: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  nine: number

  @Prop({
    required: true,
    type: Number,
    default: 0,
    validate: isNonNegativeSafeInteger,
  })
  ten: number
}

type TCreateRatingDistribution = Partial<RatingDistribution>

const RatingDistributionSchema =
  SchemaFactory.createForClass(RatingDistribution)

export { RatingDistribution, RatingDistributionSchema }
export type { TCreateRatingDistribution }
