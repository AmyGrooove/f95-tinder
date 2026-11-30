import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
  PickType,
} from "@nestjs/swagger"
import { EUserItemStatus } from "@entities/userItem/schemas/EUserItemStatus"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import {
  LocalizedCollectionGroupBlockResponseDto,
  LocalizedCollectionTextBlockResponseDto,
} from "@endpoints/collection/services/collectionService"
import { ItemCollectionResponseDto } from "./itemCollection.response"

class CollectionItemViewerResponseDto {
  @ApiProperty({ enum: EUserItemStatus })
  status: EUserItemStatus

  @ApiProperty({
    oneOf: [{ type: "integer", minimum: 1, maximum: 10 }, { type: "null" }],
  })
  rating: number | null
}

@ApiExtraModels(CollectionItemViewerResponseDto)
class CollectionGroupItemResponseDto extends PickType(
  ItemCollectionResponseDto,
  ["type"] as const,
) {
  @ApiProperty({ type: String })
  itemId: string

  @ApiProperty({ type: String })
  title: string

  @ApiProperty({
    type: String,
    nullable: true,
    description: SWAGGER_DICTIONARY.item.posterUrl,
  })
  posterUrl: string | null

  @ApiProperty({ type: String, nullable: true })
  note: string | null

  @ApiProperty({
    type: Number,
    nullable: true,
    description: SWAGGER_DICTIONARY.item.rating,
  })
  ratingAverage: number | null

  @ApiProperty({
    oneOf: [
      { $ref: getSchemaPath(CollectionItemViewerResponseDto) },
      { type: "null" },
    ],
    description: SWAGGER_DICTIONARY.collection.itemsViewer,
  })
  viewer: CollectionItemViewerResponseDto | null
}

class CollectionItemsMetadataResponseDto {
  @ApiProperty({ type: String })
  label: string

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  description: string | null
}

class CollectionItemsGroupResponseDto extends PickType(
  LocalizedCollectionGroupBlockResponseDto,
  ["type", "title", "description"] as const,
) {
  @ApiProperty({ type: String })
  blockId: string

  @ApiProperty({ type: [CollectionGroupItemResponseDto], maxItems: 20 })
  items: CollectionGroupItemResponseDto[]
}

class CollectionItemsTextResponseDto extends PickType(
  LocalizedCollectionTextBlockResponseDto,
  ["type", "content"] as const,
) {}

@ApiExtraModels(CollectionItemsGroupResponseDto, CollectionItemsTextResponseDto)
class ItemCollectionsResponseDto {
  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null

  @ApiProperty({
    type: "array",
    items: {
      oneOf: [
        { $ref: getSchemaPath(CollectionItemsGroupResponseDto) },
        { $ref: getSchemaPath(CollectionItemsTextResponseDto) },
      ],
    },
  })
  blocks: (CollectionItemsGroupResponseDto | CollectionItemsTextResponseDto)[]

  @ApiPropertyOptional({ type: [CollectionGroupItemResponseDto], maxItems: 20 })
  items?: CollectionGroupItemResponseDto[]

  @ApiPropertyOptional({
    type: CollectionItemsMetadataResponseDto,
    description: SWAGGER_DICTIONARY.collection.itemsMetadata,
  })
  metadata?: CollectionItemsMetadataResponseDto
}

export { CollectionGroupItemResponseDto, ItemCollectionsResponseDto }
