import { Module } from "@nestjs/common"

import { AuthModule } from "@endpoints/auth/auth.module"
import { UserModule } from "@entities/user/user.module"
import { UserItemModule } from "@entities/userItem/userItem.module"
import { UserSessionModule } from "@entities/userSession/userSession.module"
import { CacheModule } from "@infrastructure/cache/cache.module"
import { StorageModule } from "@infrastructure/storage/storage.module"

import { UserProfileController } from "./controllers/userProfileController"
import { UserReadController } from "./controllers/userReadController"
import { UserLibraryService } from "./services/userLibraryService"
import { UserProfileService } from "./services/userProfileService"

@Module({
  imports: [
    AuthModule,
    UserModule,
    UserItemModule,
    UserSessionModule,
    CacheModule,
    StorageModule,
  ],
  controllers: [UserReadController, UserProfileController],
  providers: [UserLibraryService, UserProfileService],
})
class UserEndpointModule {}

export { UserEndpointModule }
