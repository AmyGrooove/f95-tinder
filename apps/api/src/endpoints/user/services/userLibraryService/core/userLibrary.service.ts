import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common"
import { Types } from "mongoose"

import { AuthService } from "@endpoints/auth/services/authService"
import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import { EItemType } from "@entities/item/schemas/EItemType"
import { calculateItemRatingScore } from "@entities/itemStats/functions/calculateItemRatingScore"
import { filterSingleValues } from "@entities/shared/functions/filterSingleValues"
import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { ESort } from "@entities/shared/types/ESort"
import { ESortDirection } from "@entities/shared/types/ESortDirection"
import { SiteRatingsStatsRepository } from "@entities/siteStats/services/siteRatingsStatsRepository"
import { UserRepository } from "@entities/user/services/userRepository"
import { UserItemRepository } from "@entities/userItem/services/userItemRepository"
import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { isArray } from "@shared/functions/checks/isArray"
import { isDate } from "@shared/functions/checks/isDate"
import { isInt } from "@shared/functions/checks/isInt"
import { isNil } from "@shared/functions/checks/isNil"
import { isNonNegativeSafe } from "@shared/functions/checks/isNonNegativeSafe"
import { isString } from "@shared/functions/checks/isString"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { requestContext } from "@shared/functions/context/requestContext"
import { REGEX } from "@shared/static/REGEX"

import type { UserLibraryBodyDto } from "../dto/userLibrary.body"
import type { UserLibraryResponseDto } from "../dto/userLibrary.response"

interface IReadUserLibraryProps {
  id: Types.ObjectId
  body: UserLibraryBodyDto
  accessToken: unknown
}

@Injectable()
class UserLibraryService {
  constructor(
    private readonly authService: AuthService,
    private readonly userRepository: UserRepository,
    private readonly userItemRepository: UserItemRepository,
    private readonly cursorService: CursorService,
    private readonly storageService: StorageService,
    private readonly siteRatingsStatsRepository: SiteRatingsStatsRepository,
  ) {}

  async readPage(
    props: IReadUserLibraryProps,
  ): Promise<UserLibraryResponseDto> {
    const { id, body, accessToken } = props
    const { cursor, limit = 20, search } = body
    const isFavorite = body.isFavorite === true
    const isUnrated = body.isUnrated === true
    if (
      isUnrated &&
      (!isUndefined(body.sort) || body.direction === ESortDirection.ASC)
    ) {
      throw new BadRequestException(DICTIONARY.user.library.unratedSort)
    }

    const sort = isUnrated ? ESort.CREATED_AT : (body.sort ?? ESort.UPDATED_AT)
    const isTitleSort = sort === ESort.TITLE

    if (!isTitleSort && !isUndefined(body.language)) {
      throw new BadRequestException(DICTIONARY.user.library.sortLanguage)
    }

    const isAscending = isUndefined(body.direction)
      ? isTitleSort
      : body.direction === ESortDirection.ASC
    const direction = isAscending ? 1 : -1
    const language = body.language ?? ELanguage.RUSSIAN
    const statuses = filterSingleValues(
      USER_ITEM_LIBRARY_STATUSES,
      body.statuses,
    ).sort()
    const types = [...(body.types ?? Object.values(EItemType))].sort()
    const ownerId = id.toHexString()
    const owner = await this.userRepository.read.findById(ownerId, { _id: 1 })

    if (isNil(owner)) {
      throw new NotFoundException(DICTIONARY.user.library.notFound)
    }

    const viewerId = await this.resolveViewerId(accessToken)
    const isOwner = viewerId?.equals(owner._id) === true

    if (isUnrated && !isOwner) {
      throw new ForbiddenException(DICTIONARY.user.library.unratedForbidden)
    }

    if (!isNil(viewerId)) {
      requestContext.set("userId", viewerId.toHexString())
    }

    const scope = [
      isUnrated ? "userLibraryUnrated" : "userLibrary",
      ownerId,
      isOwner,
      statuses,
      types,
      search ?? null,
      isFavorite,
      sort,
      direction,
      language,
      limit,
    ]
    const offset =
      isUnrated || isUndefined(cursor)
        ? 0
        : this.cursorService.read({
            cursor,
            scope,
            invalidCursorMessage: DICTIONARY.user.library.invalidCursor,
            isPosition: (value): value is number =>
              isInt(value) &&
              isNonNegativeSafe(value) &&
              value >= limit &&
              value <= Number.MAX_SAFE_INTEGER - limit &&
              value % limit === 0,
          })
    const after = isUnrated
      ? this.readUnratedPosition(cursor, scope)
      : undefined

    const entries = await this.userItemRepository.readLibraryPage({
      userId: owner._id,
      statuses,
      types,
      isFavorite: isFavorite || undefined,
      ...(isUnrated && { isUnrated, after }),
      search,
      sort,
      direction,
      language,
      offset,
      limit,
      isProgressVisible: true,
    })
    const page = entries.slice(0, limit)
    const [viewerEntries, siteRatingAverage] = await Promise.all([
      !isNil(viewerId) && !isOwner && page.length > 0
        ? this.userItemRepository.readCurrentReactions(
            viewerId,
            page.map((entry) => entry.item._id),
          )
        : [],
      page.length === 0 ? null : this.siteRatingsStatsRepository.readAverage(),
    ])
    const viewerByItemId = new Map(
      viewerEntries.map(({ item, status, rating, isFavorite }) => [
        item.toHexString(),
        { status, rating: rating ?? null, isFavorite: isFavorite ?? false },
      ]),
    )
    const items = page.map((entry) => ({
      itemId: entry.item._id.toHexString(),
      type: entry.item.type,
      title: {
        ru: entry.item.title.ru ?? null,
        en: entry.item.title.en ?? null,
      },
      posterUrl:
        mapMediaSources(entry.item.media, this.storageService)[0]?.src ?? null,
      status: entry.status,
      isFavorite: entry.isFavorite,
      rating: entry.rating ?? null,
      ratingAverage: calculateItemRatingScore({
        ratingAverage: entry.ratingAverage,
        ratingsCount: entry.ratingsCount,
        siteRatingAverage,
      }),
      movie: isNil(entry.movieDuration)
        ? null
        : { duration: entry.movieDuration },
      series: isNil(entry.episodeCount)
        ? null
        : { episodeCount: entry.episodeCount },
      game:
        isNil(entry.mainStoryDuration) && isNil(entry.fullCompletionDuration)
          ? null
          : {
              mainStoryDuration: entry.mainStoryDuration ?? null,
              fullCompletionDuration: entry.fullCompletionDuration ?? null,
            },
      userItemId: entry._id.toHexString(),
      progress: entry.progress,
      viewer: viewerByItemId.get(entry.item._id.toHexString()) ?? null,
    }))
    const lastEntry = page[page.length - 1]
    const nextCursor =
      entries.length > limit
        ? this.cursorService.create({
            scope,
            position: isUnrated
              ? [lastEntry.createdAt.getTime(), lastEntry._id.toHexString()]
              : offset + limit,
          })
        : null

    return { items, nextCursor }
  }

  private readUnratedPosition(
    cursor: string | undefined,
    scope: readonly unknown[],
  ) {
    if (isUndefined(cursor)) {
      return undefined
    }

    const [createdAt, id] = this.cursorService.read({
      cursor,
      scope,
      invalidCursorMessage: DICTIONARY.user.library.invalidCursor,
      isPosition: (value): value is [number, string] =>
        isArray(value) &&
        value.length === 2 &&
        isInt(value[0]) &&
        isDate(new Date(value[0])) &&
        isString(value[1]) &&
        REGEX.MONGO_OBJECT_ID.test(value[1]),
    })

    return { createdAt: new Date(createdAt), id: new Types.ObjectId(id) }
  }

  private async resolveViewerId(accessToken: unknown) {
    if (isUndefined(accessToken)) {
      return null
    }

    try {
      const payload = await this.authService.verifyAccessToken(accessToken)

      const session = await this.authService.getSession(payload)

      return isNil(session) ? null : new Types.ObjectId(payload.sub)
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        return null
      }

      throw error
    }
  }
}

export { UserLibraryService }
