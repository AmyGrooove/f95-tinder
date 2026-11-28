import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common"

import { AccountAvatarEventsService } from "@endpoints/account/services/accountAvatarEventsService"
import { EMediaSource } from "@entities/shared/schemas/EMediaSource"
import { StorageCleanupService } from "@infrastructure/storage/services/storageCleanupService"

@Injectable()
class AccountAvatarCleanupService implements OnModuleInit, OnModuleDestroy {
  private unsubscribe?: () => void

  constructor(
    private readonly avatarEvents: AccountAvatarEventsService,
    private readonly storageCleanup: StorageCleanupService,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.avatarEvents.subscribe(
      async (previous, current) => {
        if (
          previous?.source === EMediaSource.STORAGE_KEY &&
          (current?.source !== EMediaSource.STORAGE_KEY ||
            previous.src !== current.src)
        ) {
          await this.storageCleanup.enqueue([previous.src])
        }
      },
    )
  }

  onModuleDestroy() {
    this.unsubscribe?.()
  }
}

export { AccountAvatarCleanupService }
