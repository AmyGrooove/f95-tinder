import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  getSchemaPath,
} from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { ECollectionType } from "@entities/collection/schemas/ECollectionType"

import { LanguageTextResponseDto } from "@entities/shared/dto/response/languageText.response"
import { GroupBlockResponseDto } from "./groupBlock.response"
import { TextBlockResponseDto } from "./textBlock.response"

class CollectionAuthorResponseDto {
  @ApiProperty({ type: String })
  userId: string

  @ApiProperty({ type: String })
  username: string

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

class CollectionDetailsSummaryResponseDto {
  @ApiProperty({ type: "integer", minimum: 0 })
  itemCount: number

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: 10,
    description: SWAGGER_DICTIONARY.collection.ratingAverage,
  })
  ratingAverage: number | null

  @ApiProperty({ type: "integer", minimum: 0 })
  ratingsCount: number

  @ApiProperty({ type: "integer", minimum: 0 })
  favoritesCount: number
}

class CollectionViewerResponseDto {
  @ApiProperty({ type: Boolean })
  isFavorite: boolean

  @ApiProperty({
    type: Boolean,
    description: SWAGGER_DICTIONARY.collection.isFollowed,
  })
  isFollowed: boolean

  @ApiProperty({ type: "integer", minimum: 1, maximum: 10, nullable: true })
  rating: number | null

  @ApiProperty({ type: Boolean })
  isHidden: boolean

  @ApiProperty({
    type: "integer",
    minimum: 0,
    description: SWAGGER_DICTIONARY.collection.userProgress,
  })
  progress: number
}

class CollectionResponseFieldsDto {
  @ApiProperty({ type: CollectionAuthorResponseDto, nullable: true })
  author: CollectionAuthorResponseDto | null

  @ApiProperty({
    type: Boolean,
    description: SWAGGER_DICTIONARY.collection.isSiteCollection,
  })
  isSiteCollection: boolean

  @ApiProperty({ enum: ECollectionType })
  type: ECollectionType

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.collection.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({ type: String, format: "date-time" })
  createdAt: string

  @ApiProperty({ type: String, format: "date-time" })
  updatedAt: string

  @ApiProperty({ type: CollectionDetailsSummaryResponseDto })
  summary: CollectionDetailsSummaryResponseDto

  @ApiPropertyOptional({
    type: CollectionViewerResponseDto,
    description: SWAGGER_DICTIONARY.collection.viewer,
  })
  viewer?: CollectionViewerResponseDto
}

@ApiExtraModels(CollectionGroupBlockResponseDto, CollectionTextBlockResponseDto)
class CollectionEditorResponseDto extends CollectionResponseFieldsDto {
  @ApiProperty({ type: LanguageTextResponseDto })
  title: LanguageTextResponseDto

  @ApiProperty({ type: LanguageTextResponseDto })
  description: LanguageTextResponseDto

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
}

class LocalizedCollectionGroupBlockResponseDto extends OmitType(
  CollectionGroupBlockResponseDto,
  ["title", "description"] as const,
) {
  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  title: string | null

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  description: string | null
}

class LocalizedCollectionTextBlockResponseDto extends OmitType(
  CollectionTextBlockResponseDto,
  ["content"] as const,
) {
  @ApiProperty({ type: String })
  content: string
}

@ApiExtraModels(
  LocalizedCollectionGroupBlockResponseDto,
  LocalizedCollectionTextBlockResponseDto,
)
class CollectionResponseDto extends CollectionResponseFieldsDto {
  @ApiProperty({ type: String })
  title: string

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  description: string | null

  @ApiProperty({
    type: "array",
    items: {
      oneOf: [
        { $ref: getSchemaPath(LocalizedCollectionGroupBlockResponseDto) },
        { $ref: getSchemaPath(LocalizedCollectionTextBlockResponseDto) },
      ],
      discriminator: {
        propertyName: "type",
        mapping: {
          group: getSchemaPath(LocalizedCollectionGroupBlockResponseDto),
          text: getSchemaPath(LocalizedCollectionTextBlockResponseDto),
        },
      },
    },
  })
  blocks: (
    | LocalizedCollectionGroupBlockResponseDto
    | LocalizedCollectionTextBlockResponseDto
  )[]
}

export {
  CollectionEditorResponseDto,
  CollectionResponseDto,
  LocalizedCollectionGroupBlockResponseDto,
  LocalizedCollectionTextBlockResponseDto,
}
