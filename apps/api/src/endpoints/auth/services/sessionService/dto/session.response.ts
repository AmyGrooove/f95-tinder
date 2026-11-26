import { ApiProperty } from "@nestjs/swagger"
import { ECountry } from "@entities/shared/schemas/ECountry"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

class SessionResponseDto {
  @ApiProperty({
    description: SWAGGER_DICTIONARY.auth.dto.sessionResponse.sessionId,
  })
  sessionId: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.auth.dto.sessionResponse.userAgent,
    type: String,
    nullable: true,
  })
  userAgent: string | null

  @ApiProperty({
    description: SWAGGER_DICTIONARY.common.sessionCountry,
    enum: ECountry,
    enumName: "ECountry",
  })
  country: ECountry

  @ApiProperty({
    description: SWAGGER_DICTIONARY.auth.dto.sessionResponse.createdAt,
    format: "date-time",
  })
  createdAt: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.common.sessionExpiration,
    format: "date-time",
  })
  expiresAt: string

  @ApiProperty({
    description: SWAGGER_DICTIONARY.auth.dto.sessionResponse.lastRefreshedAt,
    type: String,
    format: "date-time",
    nullable: true,
  })
  lastRefreshedAt: string | null

  @ApiProperty({ description: SWAGGER_DICTIONARY.common.currentSession })
  isCurrent: boolean
}

export { SessionResponseDto }
