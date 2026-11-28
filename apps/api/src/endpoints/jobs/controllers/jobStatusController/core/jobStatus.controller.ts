import { Controller, Cookies, Get, Header, Param } from "@nestjs/common"
import { ApiCookieAuth, ApiParam } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import {
  JobStatusResponseDto,
  JobStatusService,
} from "@endpoints/jobs/services/jobStatusService"

@Controller("jobs")
class JobStatusController {
  constructor(private readonly jobStatusService: JobStatusService) {}

  @Get(":jobId")
  @Header("Cache-Control", "no-store")
  @ApiCookieAuth("accessCookie")
  @ApiParam({
    name: "jobId",
    type: String,
    description: SWAGGER_DICTIONARY.jobs.jobId,
    example: "42",
  })
  @ApiEndpoint({
    operationId: "JobStatusController_readStatus",
    tags: [SWAGGER_DICTIONARY.tags.jobs],
    summary: SWAGGER_DICTIONARY.jobs.summary,
    description: SWAGGER_DICTIONARY.jobs.description,
    response: {
      status: 200,
      type: JobStatusResponseDto,
      description: SWAGGER_DICTIONARY.jobs.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      example: {
        jobId: "42",
        state: "failed",
        progress: 0,
        attempt: 4,
        createdAt: "2026-11-29T09:00:00.000Z",
        startedAt: "2026-11-29T09:00:36.000Z",
        finishedAt: "2026-11-29T09:00:37.000Z",
        errorCode: "JOB_FAILED",
      } satisfies JobStatusResponseDto,
    },
    errors: [
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 404, description: SWAGGER_DICTIONARY.jobs.notFound },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  readStatus(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("jobId") jobId: string,
  ) {
    return this.jobStatusService.readStatus(accessToken, jobId)
  }
}

export { JobStatusController }
