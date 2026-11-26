import { Module } from "@nestjs/common"

import { FactModule } from "@entities/fact/fact.module"
import { UserModule } from "@entities/user/user.module"
import { StorageModule } from "@infrastructure/storage/storage.module"

import { FactController } from "./controllers/factController"
import { FactService } from "./services/factService"

@Module({
  imports: [FactModule, UserModule, StorageModule],
  controllers: [FactController],
  providers: [FactService],
})
class FactEndpointModule {}

export { FactEndpointModule }
