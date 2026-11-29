import type { ICollectionItemsBody } from '@entities/collection/api/useQueryCollectionItems'
import type { IHomeFeedBody } from '@entities/homeFeed/api/useQueryHomeFeed'
import type { IRecommendationsBody } from '@entities/recommendation/api/useQueryRecommendations'
import type { ISearchBody } from '@entities/search/api/useQuerySearch'
import type { ITagsBody } from '@entities/tag/api/useQueryTags'
import type { IUserActivityBody } from '@entities/user/api/useQueryUserActivity'
import type { IUserLibraryItemsBody } from '@entities/userItem/api/useQueryUserLibraryItems'

const QUERY_KEYS = {
  account: {
    whoami: ['account', 'whoami'],
  },
  auth: {
    sessions: ['auth', 'sessions'],
  },
  collection: {
    detail: (collectionId: string) =>
      ['collection', 'detail', collectionId.toLowerCase()] as const,
    items: (collectionId: string, ...page: [body?: ICollectionItemsBody]) =>
      ['collection', 'items', collectionId.toLowerCase(), ...page] as const,
  },
  fact: {
    random: ['fact', 'random'],
  },
  homeFeed: {
    feed: (body: IHomeFeedBody) => ['homeFeed', 'feed', body] as const,
  },
  item: {
    detail: (itemId: string) =>
      ['item', 'detail', itemId.toLowerCase()] as const,
  },
  job: {
    status: (jobId: string) => ['job', 'status', jobId] as const,
  },
  recommendation: {
    items: (body: IRecommendationsBody) =>
      ['recommendation', 'items', body] as const,
    preferences: ['recommendation', 'preferences'],
  },
  search: {
    results: (body: ISearchBody) => ['search', 'results', body] as const,
  },
  tag: {
    search: (body: ITagsBody) => ['tag', 'search', body] as const,
  },
  user: {
    activity: (userId: string, body: IUserActivityBody) =>
      ['user', 'activity', userId.toLowerCase(), body] as const,
    profile: (userId: string) => ['user', 'profile', userId] as const,
  },
  userItem: {
    library: (userId: string, body: IUserLibraryItemsBody) =>
      ['userItem', 'library', userId.toLowerCase(), body] as const,
  },
} as const

export { QUERY_KEYS }
