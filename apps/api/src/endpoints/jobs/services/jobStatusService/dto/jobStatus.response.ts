import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { JOB_STATES } from "@infrastructure/jobs/services/jobService"
import type { TJobState } from "@infrastructure/jobs/services/jobService"

class JobStatusResponseDto {
  @ApiProperty({ description: SWAGGER_DICTIONARY.jobs.jobId, example: "42" })
  jobId: string

  @ApiProperty({ description: SWAGGER_DICTIONARY.jobs.state, enum: JOB_STATES })
  state: TJobState

  @ApiProperty({
    description: SWAGGER_DICTIONARY.jobs.progress,
    type: "integer",
    minimum: 0,
    maximum: 100,
  })
  progress: number

  @ApiProperty({
    description: SWAGGER_DICTIONARY.jobs.attempt,
    type: "integer",
    minimum: 0,
  })
  attempt: number

  @ApiProperty({
    description: SWAGGER_DICTIONARY.jobs.createdAt,
    type: String,
    format: "date-time",
  })
  createdAt: string

  @ApiPropertyOptional({
    description: SWAGGER_DICTIONARY.jobs.startedAt,
    type: String,
    format: "date-time",
  })
  startedAt?: string

  @ApiPropertyOptional({
    description: SWAGGER_DICTIONARY.jobs.finishedAt,
    type: String,
    format: "date-time",
  })
  finishedAt?: string

  @ApiPropertyOptional({
    description: SWAGGER_DICTIONARY.jobs.errorCode,
    enum: ["JOB_FAILED"],
  })
  errorCode?: "JOB_FAILED"
}

export { JobStatusResponseDto }
