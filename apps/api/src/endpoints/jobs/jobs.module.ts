import { Module } from "@nestjs/common"

import { AuthModule } from "@endpoints/auth/auth.module"
import { UserModule } from "@entities/user/user.module"
import { JobsModule } from "@infrastructure/jobs/jobs.module"

import { JobStatusController } from "./controllers/jobStatusController"
import { JobStatusService } from "./services/jobStatusService"

@Module({
  imports: [AuthModule, UserModule, JobsModule],
  controllers: [JobStatusController],
  providers: [JobStatusService],
})
class JobsEndpointModule {}

export { JobsEndpointModule }
