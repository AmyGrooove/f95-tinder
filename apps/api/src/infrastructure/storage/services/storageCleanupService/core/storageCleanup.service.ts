import { Injectable } from "@nestjs/common"

import { JobHandler } from "@infrastructure/jobs/decorators/JobHandler"
import { defineJob } from "@infrastructure/jobs/functions/defineJob"
import { JobService } from "@infrastructure/jobs/services/jobService"
import type { IJobContext } from "@infrastructure/jobs/types/IJobContext"
import type { IJobHandler } from "@infrastructure/jobs/types/IJobHandler"
import { StorageService } from "@infrastructure/storage/services/storageService"

const DELETE_STORAGE_OBJECTS_JOB = defineJob<string[]>(
  "storage.deleteObjects",
  { retryDelays: [1_000, 5_000, 30_000] },
)

@Injectable()
@JobHandler(DELETE_STORAGE_OBJECTS_JOB)
class StorageCleanupService implements IJobHandler<string[]> {
  constructor(
    private readonly jobs: JobService,
    private readonly storage: StorageService,
  ) {}

  async enqueue(paths: string[]) {
    if (paths.length === 0) {
      return
    }

    try {
      await this.jobs.add(DELETE_STORAGE_OBJECTS_JOB, paths)
    } catch {
      await this.storage.deleteMany(paths)
    }
  }

  async handle(paths: string[], context: IJobContext) {
    await context.throwIfCancelled()
    await this.storage.deleteMany(paths)
  }
}

export { StorageCleanupService }
