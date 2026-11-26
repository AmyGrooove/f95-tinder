import {
  ApiExtraModels,
  ApiProperty,
  OmitType,
  getSchemaPath,
} from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ECollectionType } from "@entities/collection/schemas/ECollectionType"

import { LanguageTextResponseDto } from "@entities/shared/dto/response/languageText.response"
import { MediaResponseDto } from "@entities/shared/dto/response/media.response"
import { GroupBlockResponseDto } from "./groupBlock.response"
import { TextBlockResponseDto } from "./textBlock.response"

class CollectionAuthorResponseDto {
  @ApiProperty({ type: String })
  userId: string

  @ApiProperty({ type: String, nullable: true })
  avatarUrl: string | null

  @ApiProperty({ type: String })
  displayName: string
}

class CollectionGroupBlockResponseDto extends OmitType(GroupBlockResponseDto, [
  "id",
] as const) {
  @ApiProperty({ type: String })
  blockId: string
}

class CollectionTextBlockResponseDto extends OmitType(TextBlockResponseDto, [
  "id",
] as const) {
  @ApiProperty({ type: String })
  blockId: string
}

@ApiExtraModels(CollectionGroupBlockResponseDto, CollectionTextBlockResponseDto)
class CollectionResponseDto {
  @ApiProperty({ type: Number, minimum: 0, maximum: Number.MAX_SAFE_INTEGER })
  version: number

  @ApiProperty({ type: String })
  collectionId: string

  @ApiProperty({ type: CollectionAuthorResponseDto, nullable: true })
  author: CollectionAuthorResponseDto | null

  @ApiProperty({ enum: ECollectionType })
  type: ECollectionType

  @ApiProperty({ type: LanguageTextResponseDto })
  title: LanguageTextResponseDto

  @ApiProperty({ type: LanguageTextResponseDto })
  description: LanguageTextResponseDto

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.collection.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({ type: [MediaResponseDto] })
  media: MediaResponseDto[]

  @ApiProperty({
    type: "array",
    items: {
      oneOf: [
        { $ref: getSchemaPath(CollectionGroupBlockResponseDto) },
        { $ref: getSchemaPath(CollectionTextBlockResponseDto) },
      ],
      discriminator: {
        propertyName: "type",
        mapping: {
          group: getSchemaPath(CollectionGroupBlockResponseDto),
          text: getSchemaPath(CollectionTextBlockResponseDto),
        },
      },
    },
  })
  blocks: (CollectionGroupBlockResponseDto | CollectionTextBlockResponseDto)[]

  @ApiProperty({ type: String, format: "date-time" })
  createdAt: string

  @ApiProperty({ type: String, format: "date-time" })
  updatedAt: string

  @ApiProperty({ type: "integer", minimum: 0 })
  itemCount: number

  @ApiProperty({ type: Number, nullable: true, minimum: 1, maximum: 10 })
  ratingAverage: number | null

  @ApiProperty({ type: "integer", minimum: 0 })
  ratingsCount: number

  @ApiProperty({ type: "integer", minimum: 0 })
  favoritesCount: number
}

export { CollectionResponseDto }
