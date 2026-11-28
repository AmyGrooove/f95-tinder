import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common"

import { AuthService } from "@endpoints/auth/services/authService"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { EUserRole } from "@entities/user/schemas/EUserRole"
import { UserRepository } from "@entities/user/services/userRepository"
import { JobService } from "@infrastructure/jobs/services/jobService"
import { SEND_MAIL_JOB } from "@infrastructure/mail/static/SEND_MAIL_JOB"
import { isNil } from "@shared/functions/checks/isNil"
import { requestContext } from "@shared/functions/context/requestContext"

import type { JobStatusResponseDto } from "../dto/jobStatus.response"

@Injectable()
class JobStatusService {
  constructor(
    private readonly authService: AuthService,
    private readonly userRepository: UserRepository,
    private readonly jobService: JobService,
  ) {}

  async readStatus(accessToken: unknown, jobId: string) {
    const payload = await this.authService.verifyAccessToken(accessToken)
    const [session, user] = await Promise.all([
      this.authService.getSession(payload),
      this.userRepository.read.findById(payload.sub, { _id: 1, role: 1 }),
    ])

    if (isNil(session) || isNil(user)) {
      throw new UnauthorizedException(DICTIONARY.auth.unauthorized)
    }

    requestContext.set("userId", payload.sub)

    const job = await this.jobService.get(jobId)

    if (
      isNil(job) ||
      (user.role !== EUserRole.ADMIN &&
        (job.name !== SEND_MAIL_JOB.name || job.ownerUserId !== payload.sub))
    ) {
      throw new NotFoundException(DICTIONARY.jobs.notFound)
    }

    return {
      jobId: job.id,
      state: job.state,
      progress: job.progress,
      attempt: job.attempt,
      createdAt: job.createdAt.toISOString(),
      startedAt: job.startedAt?.toISOString(),
      finishedAt: job.finishedAt?.toISOString(),
      errorCode: job.state === "failed" ? "JOB_FAILED" : undefined,
    } satisfies JobStatusResponseDto
  }
}

export { JobStatusService }
