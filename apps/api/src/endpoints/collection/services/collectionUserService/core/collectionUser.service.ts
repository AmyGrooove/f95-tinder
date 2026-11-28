import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common"
import { mongo } from "mongoose"
import type { Types } from "mongoose"

import { EUserActivityType } from "@entities/userActivity/schemas/EUserActivityType"
import type { TUserActivityEvent } from "@entities/userActivity/schemas/userActivity.schema"
import { CollectionActivityEventsService } from "@endpoints/collection/services/collectionActivityEventsService"
import { CollectionRepository } from "@entities/collection/services/collectionRepository"
import { SiteCollectionRatingsStatsRepository } from "@entities/siteStats/services/siteCollectionRatingsStatsRepository"
import { UserCollectionRepository } from "@entities/userCollection/services/userCollectionRepository"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { MongoTransactionService } from "@infrastructure/database/services/mongoTransactionService"
import { isNil } from "@shared/functions/checks/isNil"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import type { IUpdateCollectionReactionProps } from "../types/IUpdateCollectionReactionProps"
import { CollectionAuthService } from "@endpoints/collection/services/collectionAuthService"

@Injectable()
class CollectionUserService {
  constructor(
    private readonly collectionAuthService: CollectionAuthService,
    private readonly collectionRepository: CollectionRepository,
    private readonly userCollectionRepository: UserCollectionRepository,
    private readonly transactionService: MongoTransactionService,
    @Inject(CollectionActivityEventsService)
    private readonly activityEvents: Pick<
      CollectionActivityEventsService,
      "append"
    >,
    private readonly siteCollectionRatingsStatsRepository: SiteCollectionRatingsStatsRepository,
  ) {}

  updateReaction(accessToken: unknown, props: IUpdateCollectionReactionProps) {
    return this.mutateReaction(accessToken, props)
  }

  resetReaction(accessToken: unknown, id: Types.ObjectId) {
    return this.mutateReaction(accessToken, { id, reaction: null })
  }

  private async mutateReaction(
    accessToken: unknown,
    props: {
      id: Types.ObjectId
      reaction: IUpdateCollectionReactionProps["reaction"] | null
    },
  ) {
    const { id, reaction } = props
    const userId = await this.collectionAuthService.authenticate(accessToken)
    const { isFollowed, isFavorite, rating } = reaction ?? {
      isFollowed: false,
      isFavorite: false,
      rating: null,
    }

    for (let attempt = 0; ; attempt += 1) {
      try {
        await this.transactionService.run(
          async (session) => {
            const collection =
              await this.collectionRepository.findNotDeletedAuthorById(id, {
                session,
              })

            if (isNil(collection)) {
              throw new NotFoundException(DICTIONARY.collection.notFound)
            }

            if (!isNil(rating) && collection.author?.equals(userId) === true) {
              throw new ConflictException(
                DICTIONARY.collection.ownRatingForbidden,
              )
            }

            const before =
              reaction === null
                ? await this.userCollectionRepository.write.deleteByFilter(
                    { user: userId, collectionId: id },
                    { session },
                  )
                : await this.userCollectionRepository.upsertReaction(
                    { userId, collectionId: id, reaction },
                    { session, returnDocument: "before" },
                  )
            const events: TUserActivityEvent[] = []

            if (
              !isUndefined(isFollowed) &&
              isFollowed !== (before?.isFollowed ?? false)
            ) {
              events.push({
                type: EUserActivityType.COLLECTION_FOLLOW,
                payload: { collection: id, isFollowed },
              })
            }

            const previousRating = before?.rating ?? null

            if (!isUndefined(rating) && rating !== previousRating) {
              await this.siteCollectionRatingsStatsRepository.applyChanges(
                {
                  sum: (rating ?? 0) - (previousRating ?? 0),
                  count:
                    Number(!isNil(rating)) - Number(!isNil(previousRating)),
                },
                session,
              )
              events.push({
                type: EUserActivityType.COLLECTION_RATING,
                payload: { collection: id, rating },
              })
            }

            if (
              !isUndefined(isFavorite) &&
              isFavorite !== (before?.isFavorite ?? false)
            ) {
              events.push({
                type: EUserActivityType.COLLECTION_FAVORITE,
                payload: { collection: id, isFavorite },
              })
            }

            await this.activityEvents.append(userId, events, session)
          },
          { readConcern: { level: "snapshot" } },
        )
        return
      } catch (error) {
        const isReactionCreationConflict =
          error instanceof mongo.MongoServerError &&
          error.code === 11000 &&
          error.keyPattern?.user === 1 &&
          error.keyPattern?.collectionId === 1

        if (!isReactionCreationConflict || attempt >= 2) {
          throw error
        }
      }
    }
  }
}

export { CollectionUserService }
