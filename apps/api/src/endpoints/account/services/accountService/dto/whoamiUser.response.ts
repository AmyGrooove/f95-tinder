import { ApiProperty } from "@nestjs/swagger"

import { EUserRole } from "@entities/user/schemas/EUserRole"
import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

class WhoamiUserResponseDto {
  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.whoamiUserResponse.userId,
  })
  userId: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.whoamiUserResponse.username,
    example: SWAGGER_DICTIONARY.examples.username,
  })
  username: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.whoamiUserResponse.displayName,
    example: SWAGGER_DICTIONARY.examples.displayUsername,
  })
  displayName: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.whoamiUserResponse.avatarUrl,
    type: String,
    nullable: true,
  })
  avatarUrl: string | null

  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.whoamiUserResponse.role,
    enum: EUserRole,
  })
  role: EUserRole

  @ApiProperty({
    description: SWAGGER_DICTIONARY.account.dto.whoamiUserResponse.language,
    enum: ELanguage,
    example: ELanguage.RUSSIAN,
  })
  language: ELanguage
}

export { WhoamiUserResponseDto }
