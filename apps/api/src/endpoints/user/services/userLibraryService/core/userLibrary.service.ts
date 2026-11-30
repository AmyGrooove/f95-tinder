import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common"
import { Types } from "mongoose"

import { AuthService } from "@endpoints/auth/services/authService"
import { mapMediaSources } from "@endpoints/shared/functions/mapMediaSources"
import { EItemType } from "@entities/item/schemas/EItemType"
import { filterSingleValues } from "@entities/shared/functions/filterSingleValues"
import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { ESort } from "@entities/shared/types/ESort"
import { ESortDirection } from "@entities/shared/types/ESortDirection"
import { UserRepository } from "@entities/user/services/userRepository"
import { UserItemRepository } from "@entities/userItem/services/userItemRepository"
import { USER_ITEM_LIBRARY_STATUSES } from "@entities/userItem/static/USER_ITEM_LIBRARY_STATUSES"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import { isNonNegativeSafeInteger } from "@shared/functions/checks/isNonNegativeSafeInteger"
import { isNil } from "@shared/functions/checks/isNil"
import { isUndefined } from "@shared/functions/checks/isUndefined"
import { requestContext } from "@shared/functions/context/requestContext"

import type { UserLibraryBodyDto } from "../dto/userLibrary.body"
import type { UserLibraryResponseDto } from "../dto/userLibrary.response"

const LIBRARY_PAGE_SIZE = 20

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
  ) {}

  async readPage(
    props: IReadUserLibraryProps,
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<UserLibraryResponseDto> {
    const { id, body, accessToken } = props
    const { cursor, search, sorting } = body
    const limit = LIBRARY_PAGE_SIZE
    const isFavorite = body.isFavorite === true
    const sort = sorting?.sort ?? ESort.UPDATED_AT
    const isTitleSort = sort === ESort.TITLE

    if (!isTitleSort && !isUndefined(sorting?.language)) {
      throw new BadRequestException(DICTIONARY.user.library.sortLanguage)
    }

    const isAscending = isUndefined(sorting?.direction)
      ? isTitleSort
      : sorting.direction === ESortDirection.ASC
    const direction = isAscending ? 1 : -1
    const language = sorting?.language ?? ELanguage.RUSSIAN
    const statuses = filterSingleValues(
      USER_ITEM_LIBRARY_STATUSES,
      body.statuses,
    ).sort()
    const types = filterSingleValues(
      Object.values(EItemType),
      body.types,
    ).sort()
    const ownerId = id.toHexString()
    const owner = await this.userRepository.read.findById(ownerId, { _id: 1 })

    if (isNil(owner)) {
      throw new NotFoundException(DICTIONARY.user.library.notFound)
    }

    const viewerId = await this.resolveViewerId(accessToken)
    const isOwner = viewerId?.equals(owner._id) === true

    if (!isNil(viewerId)) {
      requestContext.set("userId", viewerId.toHexString())
    }

    const scope = [
      "userLibrary",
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
    const offset = isUndefined(cursor)
      ? 0
      : this.cursorService.read({
          cursor,
          scope,
          invalidCursorMessage: DICTIONARY.user.library.invalidCursor,
          isPosition: (value): value is number =>
            isNonNegativeSafeInteger(value) &&
            value >= limit &&
            value <= Number.MAX_SAFE_INTEGER - limit &&
            value % limit === 0,
        })
    const entries = await this.userItemRepository.readLibraryPage({
      userId: owner._id,
      statuses,
      types,
      isFavorite: isFavorite || undefined,
      search,
      sort,
      direction,
      language,
      offset,
      limit,
      isProgressVisible: true,
    })
    const page = entries.slice(0, limit)
    const viewerEntries =
      !isNil(viewerId) && !isOwner && page.length > 0
        ? await this.userItemRepository.readCurrentReactions(
            viewerId,
            page.map((entry) => entry.item._id),
          )
        : []
    const viewerByItemId = new Map(
      viewerEntries.map(({ item, status, rating }) => [
        item.toHexString(),
        { status, rating: rating ?? null },
      ]),
    )
    const items = page.map((entry) => ({
      itemId: entry.item._id.toHexString(),
      type: entry.item.type,
      title: mapLanguageText(entry.item.title, responseLanguage) ?? "",
      posterUrl:
        mapMediaSources(entry.item.media, this.storageService)[0]?.src ?? null,
      owner: {
        status: entry.status,
        isFavorite: entry.isFavorite,
        rating: entry.rating ?? null,
        userItemId: entry._id.toHexString(),
        progress: entry.progress,
      },
      details: {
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
      },
      viewer: viewerByItemId.get(entry.item._id.toHexString()) ?? null,
    }))
    const nextCursor =
      entries.length > limit
        ? this.cursorService.create({
            scope,
            position: offset + limit,
          })
        : null

    return { items, nextCursor }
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
