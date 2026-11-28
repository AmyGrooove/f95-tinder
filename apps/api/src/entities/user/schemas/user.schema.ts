import { REGEX } from "@shared/static/REGEX"
import { normalizeEmptyStringToNull } from "@entities/shared/functions/setters/normalizeEmptyStringToNull"
import type { TCreateEntity } from "@infrastructure/database/types/TCreateEntity"
import { MongoEntity } from "@infrastructure/database/types/MongoEntity"
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose"
import { isArray } from "@shared/functions/checks/isArray"
import { isNil } from "@shared/functions/checks/isNil"
import { EMediaType } from "@entities/shared/schemas/EMediaType"
import type { MediaSrc } from "@entities/shared/schemas/mediaSrc.schema"
import { MediaSrcSchema } from "@entities/shared/schemas/mediaSrc.schema"
import { EUserRole } from "./EUserRole"
import type { LinkedAccount } from "./linkedAccount.schema"
import { LinkedAccountSchema } from "./linkedAccount.schema"

@Schema({ collection: "User" })
class User extends MongoEntity {
  @Prop({
    type: String,
    default: null,
    trim: true,
    lowercase: true,
    set: normalizeEmptyStringToNull,
  })
  email: string | null

  @Prop({
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: REGEX.USERNAME,
  })
  username: string

  @Prop({ type: String, required: true, trim: true })
  displayName: string

  @Prop({
    type: MediaSrcSchema,
    default: null,
    select: false,
    validate: (value: MediaSrc | null) =>
      isNil(value) || value.type === EMediaType.AVATAR,
  })
  avatar: MediaSrc | null

  @Prop({ type: String, default: null, select: false })
  passwordHash: string | null

  @Prop({ type: String, default: null, select: false })
  accessCodeHash: string | null

  @Prop({
    required: true,
    type: String,
    enum: Object.values(EUserRole),
    default: EUserRole.USER,
  })
  role: EUserRole

  @Prop({
    required: true,
    type: [LinkedAccountSchema],
    default: [],
    validate: (value: LinkedAccount[]) =>
      isArray(value) &&
      value.every((entry) => !isNil(entry)) &&
      new Set(value.map((entry) => entry.provider)).size === value.length,
  })
  linkedAccounts: LinkedAccount[]

  @Prop({
    type: Map,
    of: { type: Number, min: -1, max: 1 },
    default: undefined,
    select: false,
  })
  recommendationTagWeights?: Map<string, number>
}

type TCreateUser = TCreateEntity<
  User,
  | "email"
  | "avatar"
  | "passwordHash"
  | "accessCodeHash"
  | "role"
  | "linkedAccounts"
  | "recommendationTagWeights"
> &
  Partial<Pick<User, "_id">>

const UserSchema = SchemaFactory.createForClass(User)

UserSchema.set("toJSON", {
  transform: (_document, returnedObject: Partial<User>) => {
    delete returnedObject.avatar
    delete returnedObject.passwordHash
    delete returnedObject.accessCodeHash
    delete returnedObject.recommendationTagWeights

    return returnedObject
  },
})

UserSchema.index({ username: 1 }, { name: "userUsernameUnique", unique: true })
UserSchema.index(
  { accessCodeHash: 1 },
  {
    name: "userAccessCodeHashUnique",
    unique: true,
    partialFilterExpression: { accessCodeHash: { $type: "string" } },
  },
)
UserSchema.index(
  { email: 1 },
  {
    name: "userEmailUnique",
    unique: true,
    partialFilterExpression: { email: { $type: "string" } },
  },
)
UserSchema.index(
  { "linkedAccounts.provider": 1, "linkedAccounts.externalId": 1 },
  {
    name: "userLinkedAccountUnique",
    unique: true,
    partialFilterExpression: {
      "linkedAccounts.provider": { $type: "string" },
      "linkedAccounts.externalId": { $type: "string" },
    },
  },
)

export { User, UserSchema }
export type { TCreateUser }
