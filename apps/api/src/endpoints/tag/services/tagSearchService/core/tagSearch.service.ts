import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import { Injectable, ServiceUnavailableException } from "@nestjs/common"

import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { CacheService } from "@infrastructure/cache/services/cacheService"
import { CursorService } from "@infrastructure/cache/services/cursorService"
import { SearchService } from "@infrastructure/search/services/searchService"
import { ESortDirection } from "@entities/shared/types/ESortDirection"
import type { ETagGroup } from "@entities/tag/schemas/ETagGroup"
import { isNil } from "@shared/functions/checks/isNil"
import { isInt } from "@shared/functions/checks/isInt"
import { isUndefined } from "@shared/functions/checks/isUndefined"

import { TAG_SEARCH_SETTINGS } from "../../../static/TAG_SEARCH_SETTINGS"
import type { ITagSearchDocument } from "../../../types/ITagSearchDocument"
import type { TagsBodyDto } from "../dto/tags.body"
import type { TagsResponseDto } from "../dto/tags.response"
import type { ISearchIndexProps } from "../types/ISearchIndexProps"

@Injectable()
class TagSearchService {
  constructor(
    private readonly searchService: SearchService,
    private readonly cacheService: CacheService,
    private readonly cursorService: CursorService,
  ) {}

  async search(
    props: TagsBodyDto,
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<TagsResponseDto> {
    const { search = "", groups = [], cursor } = props
    const limit = 30

    const { maxTotalHits, ungrouped } = TAG_SEARCH_SETTINGS
    const toIndexGroup = (value: ETagGroup | null) => value ?? ungrouped
    const allOf = [
      ...new Set(
        groups.flatMap((group) => (group.allOf ?? []).map(toIndexGroup)),
      ),
    ]
    const clauses = groups.flatMap(({ anyOf = [], noneOf = [] }) => [
      ...(anyOf.length === 0
        ? []
        : [`group IN ${JSON.stringify(anyOf.map(toIndexGroup).sort())}`]),
      ...(noneOf.length === 0
        ? []
        : [`group NOT IN ${JSON.stringify(noneOf.map(toIndexGroup).sort())}`]),
    ])
    const filter = [
      ...new Set([
        ...allOf.map((value) => `group = ${JSON.stringify(value)}`),
        ...clauses,
      ]),
    ].sort()
    const scope = [search, filter, limit]
    const offset = isUndefined(cursor)
      ? 0
      : this.cursorService.read({
          cursor,
          scope,
          invalidCursorMessage: DICTIONARY.tag.invalidCursor,
          isPosition: (value): value is number =>
            isInt(value) &&
            value >= limit &&
            value < maxTotalHits &&
            value % limit === 0,
        })

    if (allOf.length > 1) {
      return { items: [], nextCursor: null }
    }

    const hits = await this.searchIndex({
      search,
      filter,
      offset,
      limit: Math.min(limit + 1, maxTotalHits - offset),
    })
    const items = hits.slice(0, limit).map((props) => {
      const { id, key, group, name } = props

      return {
        tagId: id,
        key,
        group: group === ungrouped ? null : group,
        name: mapLanguageText(name, responseLanguage),
      }
    })
    const nextCursor =
      hits.length > limit
        ? this.cursorService.create({ scope, position: offset + limit })
        : null

    return { items, nextCursor }
  }

  private async searchIndex(props: ISearchIndexProps) {
    const { search, filter, offset, limit } = props

    try {
      const checkpoint = await this.cacheService.get<number>(
        TAG_SEARCH_SETTINGS.checkpointKey,
      )

      if (!isNil(checkpoint)) {
        const result = await this.searchService.search<ITagSearchDocument>(
          TAG_SEARCH_SETTINGS.index,
          search,
          {
            filter,
            sort: [`id:${ESortDirection.ASC}`],
            offset,
            limit,
          },
        )

        return result.hits
      }
    } catch (error) {
      throw new ServiceUnavailableException(DICTIONARY.tag.searchUnavailable, {
        cause: error,
      })
    }

    throw new ServiceUnavailableException(DICTIONARY.tag.searchUnavailable)
  }
}

export { TagSearchService }
