import { Module } from "@nestjs/common"
import { StorageModule } from "@infrastructure/storage/storage.module"

import { CollectionModule } from "@entities/collection/collection.module"
import { ItemCollectionModule } from "@entities/itemCollection/itemCollection.module"
import { ItemModule } from "@entities/item/item.module"
import { UserModule } from "@entities/user/user.module"
import { SiteStatsModule } from "@entities/siteStats/siteStats.module"
import { UserCollectionModule } from "@entities/userCollection/userCollection.module"
import { UserActivityModule } from "@entities/userActivity/userActivity.module"
import { AuthModule } from "@endpoints/auth/auth.module"
import { DatabaseModule } from "@infrastructure/database/database.module"
import { CacheModule } from "@infrastructure/cache/cache.module"
import { JobsModule } from "@infrastructure/jobs/jobs.module"
import { TagModule } from "@entities/tag/tag.module"
import { TagItemModule } from "@entities/tagItem/tagItem.module"

import { CollectionController } from "@endpoints/collection/controllers/collectionController"
import { CollectionUserController } from "@endpoints/collection/controllers/collectionUserController"
import { CollectionReadController } from "@endpoints/collection/controllers/collectionReadController"
import { CollectionService } from "@endpoints/collection/services/collectionService"
import { CollectionPosterEventsService } from "@endpoints/collection/services/collectionPosterEventsService"
import { CollectionPosterCleanupService } from "@endpoints/collection/services/collectionPosterCleanupService"
import { CollectionRatingsInitializationService } from "@endpoints/collection/services/collectionRatingsInitializationService"
import { CollectionUserService } from "@endpoints/collection/services/collectionUserService"
import { CollectionContentService } from "@endpoints/collection/services/collectionContentService"
import { CollectionAuthService } from "@endpoints/collection/services/collectionAuthService"
import { CollectionActivityEventsService } from "@endpoints/collection/services/collectionActivityEventsService"
import { CollectionActivityService } from "@endpoints/collection/services/collectionActivityService"
import { TagCollectionsInitializationService } from "@endpoints/collection/services/tagCollectionsInitializationService"
import { TagCollectionsSynchronizationService } from "@endpoints/collection/services/tagCollectionsSynchronizationService"
import { SynchronizeTagCollectionsJobHandler } from "@endpoints/collection/services/synchronizeTagCollectionsJobHandler"

@Module({
  imports: [
    CollectionModule,
    StorageModule,
    ItemCollectionModule,
    ItemModule,
    UserModule,
    SiteStatsModule,
    UserCollectionModule,
    UserActivityModule,
    AuthModule,
    DatabaseModule,
    CacheModule,
    JobsModule,
    TagModule,
    TagItemModule,
  ],
  controllers: [
    CollectionController,
    CollectionUserController,
    CollectionReadController,
  ],
  providers: [
    CollectionAuthService,
    CollectionActivityEventsService,
    CollectionActivityService,
    CollectionService,
    CollectionPosterEventsService,
    CollectionPosterCleanupService,
    CollectionRatingsInitializationService,
    CollectionUserService,
    CollectionContentService,
    TagCollectionsInitializationService,
    TagCollectionsSynchronizationService,
    SynchronizeTagCollectionsJobHandler,
  ],
})
class CollectionEndpointModule {}

export { CollectionEndpointModule }
