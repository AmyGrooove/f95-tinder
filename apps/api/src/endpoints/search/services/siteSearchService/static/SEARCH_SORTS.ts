import { ESort } from "@entities/shared/types/ESort"

const SEARCH_SORTS = [
  ESort.RELEVANCE,
  ESort.TITLE,
  ESort.RELEASE_DATE,
  ESort.LATEST_RELEASE_DATE,
  ESort.RATING,
  ESort.UPDATED_AT,
  ESort.DISPLAY_NAME,
] as const

export { SEARCH_SORTS }
