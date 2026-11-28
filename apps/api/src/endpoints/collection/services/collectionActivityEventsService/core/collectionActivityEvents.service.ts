import { Injectable } from "@nestjs/common"
import type { ClientSession, Types } from "mongoose"

import type { TUserActivityEvent } from "@entities/userActivity/schemas/userActivity.schema"

interface ICollectionActivity {
  userId: Types.ObjectId
  events: TUserActivityEvent[]
}

type TCollectionActivityListener = (
  activity: ICollectionActivity,
  session: ClientSession,
) => Promise<void>

@Injectable()
class CollectionActivityEventsService {
  private readonly listeners = new Set<TCollectionActivityListener>()

  subscribe(listener: TCollectionActivityListener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async append(
    userId: Types.ObjectId,
    events: TUserActivityEvent[],
    session: ClientSession,
  ) {
    if (events.length === 0) {
      return
    }

    for (const listener of this.listeners) {
      await listener({ userId, events }, session)
    }
  }
}

export { CollectionActivityEventsService }
