import { ApiExtraModels, ApiProperty, getSchemaPath } from "@nestjs/swagger"

import { REGEX } from "@shared/static/REGEX"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

class FactAuthorResponseDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  userId: string

  @ApiProperty({ type: String })
  username: string

  @ApiProperty({ type: String })
  displayName: string

  @ApiProperty({ oneOf: [{ type: "string" }, { type: "null" }] })
  avatarUrl: string | null
}

@ApiExtraModels(FactAuthorResponseDto)
class FactResponseDto {
  @ApiProperty({ type: String, pattern: REGEX.MONGO_OBJECT_ID.source })
  factId: string

  @ApiProperty({ type: String })
  text: string

  @ApiProperty({
    oneOf: [{ $ref: getSchemaPath(FactAuthorResponseDto) }, { type: "null" }],
    description: SWAGGER_DICTIONARY.fact.author,
  })
  author: FactAuthorResponseDto | null
}

export { FactResponseDto }
