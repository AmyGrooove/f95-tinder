interface ISearchGroupOptions {
  filter: string[]
  isAscendingRelevance: boolean

  isImpossible?: boolean
  isReadingIndexedCollectionRatings?: boolean
  sort?: string[]
}

export type { ISearchGroupOptions }
