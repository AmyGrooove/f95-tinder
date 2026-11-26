import { Module } from "@nestjs/common"

import { AuthModule } from "@endpoints/auth/auth.module"
import { SiteStatsModule } from "@entities/siteStats/siteStats.module"
import { UserModule } from "@entities/user/user.module"
import { UserItemModule } from "@entities/userItem/userItem.module"
import { CacheModule } from "@infrastructure/cache/cache.module"
import { StorageModule } from "@infrastructure/storage/storage.module"

import { UserProfileController } from "./controllers/userProfileController"
import { UserReadController } from "./controllers/userReadController"
import { UserLibraryService } from "./services/userLibraryService"
import { UserProfileService } from "./services/userProfileService"

@Module({
  imports: [
    AuthModule,
    SiteStatsModule,
    UserModule,
    UserItemModule,
    CacheModule,
    StorageModule,
  ],
  controllers: [UserReadController, UserProfileController],
  providers: [UserLibraryService, UserProfileService],
})
class UserEndpointModule {}

export { UserEndpointModule }
