import { ApiProperty } from "@nestjs/swagger"

import { ETagGroup } from "@entities/tag/schemas/ETagGroup"

class TagResponseDto {
  @ApiProperty({ type: String })
  tagId: string

  @ApiProperty({ type: String })
  key: string

  @ApiProperty({ enum: ETagGroup, nullable: true })
  group: ETagGroup | null

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  name: string | null
}

class TagsResponseDto {
  @ApiProperty({ type: [TagResponseDto] })
  items: TagResponseDto[]

  @ApiProperty({ type: String, nullable: true })
  nextCursor: string | null
}

export { TagsResponseDto }
