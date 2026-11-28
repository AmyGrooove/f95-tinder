import { Injectable } from "@nestjs/common"
import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common"

import { CollectionActivityEventsService } from "@endpoints/collection/services/collectionActivityEventsService"
import { UserActivityRepository } from "@entities/userActivity/services/userActivityRepository"

@Injectable()
class CollectionActivityService implements OnModuleInit, OnModuleDestroy {
  private unsubscribe?: () => void

  constructor(
    private readonly activityEvents: CollectionActivityEventsService,
    private readonly activityRepository: UserActivityRepository,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.activityEvents.subscribe(
      ({ userId, events }, session) =>
        this.activityRepository.append(userId, events, session),
    )
  }

  onModuleDestroy() {
    this.unsubscribe?.()
  }
}

export { CollectionActivityService }
