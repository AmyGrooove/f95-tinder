import { ApiProperty } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

class AccountMailJobResponseDto {
  @ApiProperty({
    description: SWAGGER_DICTIONARY.jobs.mailJobId,
    example: "42",
  })
  jobId: string
}

export { AccountMailJobResponseDto }
