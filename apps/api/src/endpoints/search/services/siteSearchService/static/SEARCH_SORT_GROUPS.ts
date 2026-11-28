import { ESort } from "@entities/shared/types/ESort"

import { ESearchGroup } from "../types/ESearchGroup"
import type { SEARCH_SORTS } from "./SEARCH_SORTS"

const SEARCH_SORT_GROUPS: Record<
  (typeof SEARCH_SORTS)[number],
  readonly ESearchGroup[]
> = {
  [ESort.RELEVANCE]: [
    ESearchGroup.ITEMS,
    ESearchGroup.COLLECTIONS,
    ESearchGroup.USERS,
  ],
  [ESort.TITLE]: [ESearchGroup.ITEMS, ESearchGroup.COLLECTIONS],
  [ESort.RELEASE_DATE]: [ESearchGroup.ITEMS],
  [ESort.LATEST_RELEASE_DATE]: [ESearchGroup.ITEMS],
  [ESort.RATING]: [ESearchGroup.ITEMS, ESearchGroup.COLLECTIONS],
  [ESort.UPDATED_AT]: [ESearchGroup.ITEMS, ESearchGroup.COLLECTIONS],
  [ESort.DISPLAY_NAME]: [ESearchGroup.USERS],
}

export { SEARCH_SORT_GROUPS }
