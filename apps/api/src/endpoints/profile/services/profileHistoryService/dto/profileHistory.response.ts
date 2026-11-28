import { ApiExtraModels, ApiProperty, getSchemaPath } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { LanguageTextResponseDto } from "@entities/shared/dto/response/languageText.response"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import { REGEX } from "@shared/static/REGEX"

const { event, nextCursor } = SWAGGER_DICTIONARY.profile.history

enum EProfileHistoryEvent {
  COLLECTION_FOLLOW = "collectionFollow",
  COLLECTION_RATING = "collectionRating",
  COLLECTION_FAVORITE = "collectionFavorite",
  COLLECTION_CREATED = "collectionCreated",
  COLLECTION_UPDATED = "collectionUpdated",
  ITEM_STATUS = "itemStatus",
  ITEM_RATING = "itemRating",
  ITEM_FAVORITE = "itemFavorite",
}

class ProfileHistoryCardDto {
  @ApiProperty({ type: LanguageTextResponseDto, nullable: true })
  title: LanguageTextResponseDto | null

  @ApiProperty({ type: String, nullable: true, description: event.posterUrl })
  posterUrl: string | null
}

class ProfileHistoryItemCardDto extends ProfileHistoryCardDto {
  @ApiProperty({
    type: String,
    pattern: REGEX.MONGO_OBJECT_ID.source,
    description: event.itemId,
  })
  itemId: string
}

class ProfileHistoryCollectionCardDto extends ProfileHistoryCardDto {
  @ApiProperty({
    type: String,
    pattern: REGEX.MONGO_OBJECT_ID.source,
    description: event.collectionId,
  })
  collectionId: string
}

class ProfileHistoryEventDto {
  @ApiProperty({ type: String, format: "date-time" })
  createdAt: string
}

class ProfileHistoryStatusDataDto {
  @ApiProperty({ enum: EUserItemStatus, description: event.status })
  status: EUserItemStatus
}

class ProfileHistoryRatingDataDto {
  @ApiProperty({
    type: "integer",
    minimum: 1,
    maximum: 10,
    nullable: true,
    description: event.rating,
  })
  rating: number | null
}

class ProfileHistoryFavoriteDataDto {
  @ApiProperty({ type: Boolean, description: event.isFavorite })
  isFavorite: boolean
}

class ProfileHistoryFollowDataDto {
  @ApiProperty({ type: Boolean, description: event.isFollowed })
  isFollowed: boolean
}

class ProfileHistoryItemStatusCardDto extends ProfileHistoryItemCardDto {
  @ApiProperty({ type: ProfileHistoryStatusDataDto })
  data: ProfileHistoryStatusDataDto
}

class ProfileHistoryItemStatusEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.ITEM_STATUS] })
  type: EProfileHistoryEvent.ITEM_STATUS

  @ApiProperty({ type: ProfileHistoryItemStatusCardDto })
  item: ProfileHistoryItemStatusCardDto
}

class ProfileHistoryItemRatingCardDto extends ProfileHistoryItemCardDto {
  @ApiProperty({ type: ProfileHistoryRatingDataDto })
  data: ProfileHistoryRatingDataDto
}

class ProfileHistoryItemRatingEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.ITEM_RATING] })
  type: EProfileHistoryEvent.ITEM_RATING

  @ApiProperty({ type: ProfileHistoryItemRatingCardDto })
  item: ProfileHistoryItemRatingCardDto
}

class ProfileHistoryItemFavoriteCardDto extends ProfileHistoryItemCardDto {
  @ApiProperty({ type: ProfileHistoryFavoriteDataDto })
  data: ProfileHistoryFavoriteDataDto
}

class ProfileHistoryItemFavoriteEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.ITEM_FAVORITE] })
  type: EProfileHistoryEvent.ITEM_FAVORITE

  @ApiProperty({ type: ProfileHistoryItemFavoriteCardDto })
  item: ProfileHistoryItemFavoriteCardDto
}

class ProfileHistoryCollectionRatingCardDto extends ProfileHistoryCollectionCardDto {
  @ApiProperty({ type: ProfileHistoryRatingDataDto })
  data: ProfileHistoryRatingDataDto
}

class ProfileHistoryCollectionRatingEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.COLLECTION_RATING] })
  type: EProfileHistoryEvent.COLLECTION_RATING

  @ApiProperty({ type: ProfileHistoryCollectionRatingCardDto })
  collection: ProfileHistoryCollectionRatingCardDto
}

class ProfileHistoryCollectionFavoriteCardDto extends ProfileHistoryCollectionCardDto {
  @ApiProperty({ type: ProfileHistoryFavoriteDataDto })
  data: ProfileHistoryFavoriteDataDto
}

class ProfileHistoryCollectionFavoriteEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.COLLECTION_FAVORITE] })
  type: EProfileHistoryEvent.COLLECTION_FAVORITE

  @ApiProperty({ type: ProfileHistoryCollectionFavoriteCardDto })
  collection: ProfileHistoryCollectionFavoriteCardDto
}

class ProfileHistoryCollectionFollowCardDto extends ProfileHistoryCollectionCardDto {
  @ApiProperty({ type: ProfileHistoryFollowDataDto })
  data: ProfileHistoryFollowDataDto
}

class ProfileHistoryCollectionFollowEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.COLLECTION_FOLLOW] })
  type: EProfileHistoryEvent.COLLECTION_FOLLOW

  @ApiProperty({ type: ProfileHistoryCollectionFollowCardDto })
  collection: ProfileHistoryCollectionFollowCardDto
}

class ProfileHistoryCollectionEditCardDto extends ProfileHistoryCollectionCardDto {
  @ApiProperty({ type: "object", additionalProperties: false })
  data: Record<string, never>
}

class ProfileHistoryCollectionCreatedEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.COLLECTION_CREATED] })
  type: EProfileHistoryEvent.COLLECTION_CREATED

  @ApiProperty({ type: ProfileHistoryCollectionEditCardDto })
  collection: ProfileHistoryCollectionEditCardDto
}

class ProfileHistoryCollectionUpdatedEventDto extends ProfileHistoryEventDto {
  @ApiProperty({ enum: [EProfileHistoryEvent.COLLECTION_UPDATED] })
  type: EProfileHistoryEvent.COLLECTION_UPDATED

  @ApiProperty({ type: ProfileHistoryCollectionEditCardDto })
  collection: ProfileHistoryCollectionEditCardDto
}

@ApiExtraModels(
  ProfileHistoryItemStatusEventDto,
  ProfileHistoryItemRatingEventDto,
  ProfileHistoryItemFavoriteEventDto,
  ProfileHistoryCollectionRatingEventDto,
  ProfileHistoryCollectionFavoriteEventDto,
  ProfileHistoryCollectionFollowEventDto,
  ProfileHistoryCollectionCreatedEventDto,
  ProfileHistoryCollectionUpdatedEventDto,
)
class ProfileHistoryResponseDto {
  @ApiProperty({
    type: "array",
    items: {
      oneOf: [
        { $ref: getSchemaPath(ProfileHistoryItemStatusEventDto) },
        { $ref: getSchemaPath(ProfileHistoryItemRatingEventDto) },
        { $ref: getSchemaPath(ProfileHistoryItemFavoriteEventDto) },
        { $ref: getSchemaPath(ProfileHistoryCollectionRatingEventDto) },
        { $ref: getSchemaPath(ProfileHistoryCollectionFavoriteEventDto) },
        { $ref: getSchemaPath(ProfileHistoryCollectionFollowEventDto) },
        { $ref: getSchemaPath(ProfileHistoryCollectionCreatedEventDto) },
        { $ref: getSchemaPath(ProfileHistoryCollectionUpdatedEventDto) },
      ],
    },
  })
  items: (
    | ProfileHistoryItemStatusEventDto
    | ProfileHistoryItemRatingEventDto
    | ProfileHistoryItemFavoriteEventDto
    | ProfileHistoryCollectionRatingEventDto
    | ProfileHistoryCollectionFavoriteEventDto
    | ProfileHistoryCollectionFollowEventDto
    | ProfileHistoryCollectionCreatedEventDto
    | ProfileHistoryCollectionUpdatedEventDto
  )[]

  @ApiProperty({ type: String, nullable: true, description: nextCursor })
  nextCursor: string | null
}

export { EProfileHistoryEvent, ProfileHistoryResponseDto }
